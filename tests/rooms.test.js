const test = require('node:test');
const assert = require('node:assert/strict');
const { WebSocket } = require('ws');
const {
  RoomManager,
  CHARACTERS,
  VALID_COURTS,
  sanitizeName,
  sanitizeCharacter,
} = require('../server/rooms');
const { createServerApp } = require('../server/index');

function createWsConnector(port, basePath = '') {
  return () =>
    new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${port}${basePath}/ws`);
      const queue = [];
      const waiters = [];
      ws.on('message', (data, isBinary) => {
        const item = isBinary ? { binary: Buffer.from(data) } : JSON.parse(data.toString('utf8'));
        if (waiters.length > 0) waiters.shift()(item);
        else queue.push(item);
      });
      ws.nextMsg = (pred = () => true, timeoutMs = 3000) =>
        new Promise((res, rej) => {
          const idx = queue.findIndex(pred);
          if (idx >= 0) return res(queue.splice(idx, 1)[0]);
          const timer = setTimeout(() => rej(new Error('WS timeout')), timeoutMs);
          const check = (item) => {
            if (pred(item)) {
              clearTimeout(timer);
              res(item);
            } else {
              queue.push(item);
              waiters.push(check);
            }
          };
          waiters.push(check);
        });
      ws.on('open', () => resolve(ws));
      ws.on('error', reject);
    });
}

test('TBRB characters, courts, defaults, and sanitization are properly configured', () => {
  assert.deepEqual(
    CHARACTERS.map((c) => c.id),
    ['sniper', 'kalsa', 'bota', 'bruxo', 'peste']
  );
  assert.deepEqual(
    Array.from(VALID_COURTS),
    ['shopping', 'faroeste', 'itabaiana', 'ceasa', 'fazenda']
  );
  assert.equal(sanitizeName(''), 'Galo');
  assert.equal(sanitizeName('  <Walter>\n '), 'Walter');
  assert.equal(sanitizeCharacter('mario'), 'sniper');
  assert.equal(sanitizeCharacter('bruxo'), 'bruxo');

  const rm = new RoomManager();
  const p = rm.registerPeer('p1', null);
  assert.match(p.name, /^Galo\d{2}$/);

  const { room } = rm.createRoom('p1', { name: 'Walter', character: 'invalid', court: 'invalid' });
  assert.equal(room.name, 'Arena de Walter');
  assert.equal(room.court, 'shopping');
  assert.equal(p.character, 'sniper');
});

test('RoomManager supports 4 active players (P1-P4) + spectators, readiness checks, slot switching, and host migration', () => {
  const rm = new RoomManager();
  for (let i = 1; i <= 5; i++) rm.registerPeer(`p${i}`, null);

  const { room } = rm.createRoom('p1', {
    name: 'Walter',
    character: 'sniper',
    isPublic: true,
    mode: 'doubles',
    court: 'faroeste',
    preset: 'short',
  });
  assert.equal(room.slots[0], 'p1');
  assert.equal(room.court, 'faroeste');
  assert.equal(room.preset, 'short');
  assert.equal(rm.listPublicLobbies().length, 1);

  // Solo Host can start match
  const soloCheck = rm.getReadinessStatus(room);
  assert.equal(soloCheck.humanCount, 1);
  assert.equal(soloCheck.allReady, true);

  rm.joinRoom('p2', room.code, { name: 'Ana', character: 'kalsa' });
  rm.joinRoom('p3', room.code, { name: 'Beto', character: 'bota' });
  rm.joinRoom('p4', room.code, { name: 'Cris', character: 'bruxo' });
  rm.joinRoom('p5', room.code, { name: 'Spec', character: 'peste' });

  assert.deepEqual(room.slots, ['p1', 'p2', 'p3', 'p4']);
  assert.equal(room.spectators.has('p5'), true);

  // Unready guests block start_match
  const blocked = rm.setMatchStatus('p1', 'playing');
  assert.equal(blocked.code, 'PLAYERS_NOT_READY');
  assert.deepEqual(blocked.unreadyNames, ['Ana', 'Beto', 'Cris']);
  assert.equal(room.status, 'lobby');

  const serializedBlocked = rm.serializeRoom(room);
  assert.equal(serializedBlocked.allReady, false);
  assert.deepEqual(serializedBlocked.unreadyNames, ['Ana', 'Beto', 'Cris']);

  // Ready up all guests, then switch p4 -> spectator and p5 -> slot 3 (resets p5 ready to false)
  rm.toggleReady('p2', true);
  rm.toggleReady('p3', true);
  rm.toggleReady('p4', true);
  rm.claimSlot('p4', -1);
  assert.equal(room.slots[3], null);

  rm.toggleReady('p5', true); // ignored as spectator
  const claim = rm.claimSlot('p5', 3);
  assert.equal(claim.newSlot, 3);
  assert.equal(rm.getPeer('p5').ready, false);

  const blockedAfterSwitch = rm.setMatchStatus('p1', 'playing');
  assert.equal(blockedAfterSwitch.code, 'PLAYERS_NOT_READY');
  assert.deepEqual(blockedAfterSwitch.unreadyNames, ['Spec']);

  rm.toggleReady('p5', true);
  const started = rm.setMatchStatus('p1', 'playing');
  assert.equal(started.room.status, 'playing');
  assert.equal(started.room.matchId, 1);
  assert.ok(started.room.startedAt > 0);

  // Switching to singles moves P3/P4 to spectators
  rm.updateSettings('p1', { mode: 'singles', court: 'itabaiana' });
  assert.equal(room.court, 'itabaiana');
  assert.equal(room.slots[2], null);
  assert.equal(room.slots[3], null);
  assert.equal(room.spectators.has('p3'), true);
  assert.equal(room.spectators.has('p5'), true);

  // Ending match resets non-host readiness
  rm.setMatchStatus('p1', 'lobby');
  assert.equal(room.status, 'lobby');
  assert.equal(rm.getPeer('p1').ready, true);
  assert.equal(rm.getPeer('p2').ready, false);

  // Host leaves -> p2 promoted to slot 0
  rm.toggleReady('p2', true);
  rm.setMatchStatus('p1', 'playing');
  const left = rm.leaveRoom('p1');
  assert.equal(left.promotedHostId, 'p2');
  assert.equal(room.hostId, 'p2');
  assert.equal(room.slots[0], 'p2');
  assert.equal(room.status, 'lobby');
});

test('Solo Host can start match over WebSocket and receives both room_state and match_started', async () => {
  const { server } = createServerApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const connectClient = createWsConnector(port);

  const hostWs = await connectClient();
  try {
    await hostWs.nextMsg((m) => m.t === 'welcome');
    hostWs.send(JSON.stringify({ t: 'create_room', name: 'SoloHost', character: 'sniper', court: 'ceasa' }));
    const created = await hostWs.nextMsg((m) => m.t === 'room_state');
    assert.equal(created.room.allReady, true);
    assert.equal(created.room.court, 'ceasa');

    hostWs.send(JSON.stringify({ t: 'start_match' }));
    const playingState = await hostWs.nextMsg((m) => m.t === 'room_state' && m.room?.status === 'playing');
    const started = await hostWs.nextMsg((m) => m.t === 'match_started');
    assert.equal(playingState.room.matchId, 1);
    assert.equal(started.matchId, 1);
    assert.equal(started.room.status, 'playing');
  } finally {
    hostWs.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Host is blocked from starting with unready guest, succeeds once ready, resets ready on end_match, and supports restart_match + relay', async () => {
  const { server } = createServerApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const connectClient = createWsConnector(port);

  const hostWs = await connectClient();
  const guestWs = await connectClient();
  try {
    await hostWs.nextMsg((m) => m.t === 'welcome');
    const wGuest = await guestWs.nextMsg((m) => m.t === 'welcome');

    hostWs.send(JSON.stringify({ t: 'create_room', name: 'HostP1', character: 'sniper', isPublic: true }));
    const r1 = await hostWs.nextMsg((m) => m.t === 'room_state');
    const code = r1.room.code;

    guestWs.send(JSON.stringify({ t: 'join_room', code, name: 'GuestP2', character: 'kalsa' }));
    await guestWs.nextMsg((m) => m.t === 'room_state' && m.room?.slots?.[1]?.id === wGuest.peerId);
    await hostWs.nextMsg((m) => m.t === 'room_state' && m.room?.slots?.[1]?.id === wGuest.peerId);

    // Blocked while GuestP2 is not ready
    hostWs.send(JSON.stringify({ t: 'start_match' }));
    const err = await hostWs.nextMsg((m) => m.t === 'error');
    assert.equal(err.code, 'PLAYERS_NOT_READY');
    assert.deepEqual(err.unreadyNames, ['GuestP2']);

    // Guest marks ready
    guestWs.send(JSON.stringify({ t: 'toggle_ready', ready: true }));
    await hostWs.nextMsg((m) => m.t === 'room_state' && m.room?.allReady === true);
    await guestWs.nextMsg((m) => m.t === 'room_state' && m.room?.allReady === true);

    // Now Host starts match -> BOTH room_state & match_started sent to BOTH Host and Guest
    hostWs.send(JSON.stringify({ t: 'start_match' }));
    const [hostState, hostMatch, guestState, guestMatch] = await Promise.all([
      hostWs.nextMsg((m) => m.t === 'room_state' && m.room?.status === 'playing'),
      hostWs.nextMsg((m) => m.t === 'match_started'),
      guestWs.nextMsg((m) => m.t === 'room_state' && m.room?.status === 'playing'),
      guestWs.nextMsg((m) => m.t === 'match_started'),
    ]);
    assert.equal(hostState.room.matchId, 1);
    assert.equal(hostMatch.matchId, 1);
    assert.equal(guestState.room.matchId, 1);
    assert.equal(guestMatch.matchId, 1);

    // Fast-path snapshot Host -> Guest
    hostWs.send(JSON.stringify({ t: 'snap', d: { t: 42, ph: 'rally', b: [0, 1.2, 0] } }));
    const snap = await guestWs.nextMsg((m) => m.t === 'snap');
    assert.equal(snap.d.t, 42);
    assert.equal(snap.d.ph, 'rally');

    // Binary input Guest -> Host with authoritative slot stamping
    const spoofedFrame = Buffer.alloc(12);
    spoofedFrame[0] = 0x49;
    spoofedFrame[1] = 3;
    spoofedFrame.writeUInt16LE(0x0003, 2);
    guestWs.send(spoofedFrame);

    const relayed = await hostWs.nextMsg((m) => Boolean(m.binary));
    assert.equal(relayed.binary[0], 0x49);
    assert.equal(relayed.binary[1], 1);
    assert.equal(relayed.binary.readUInt16LE(2), 0x0003);

    // Restart match increments matchId and broadcasts match_started
    hostWs.send(JSON.stringify({ t: 'restart_match' }));
    const [hostRestart, guestRestart] = await Promise.all([
      hostWs.nextMsg((m) => m.t === 'match_started' && m.matchId === 2),
      guestWs.nextMsg((m) => m.t === 'match_started' && m.matchId === 2),
    ]);
    assert.equal(hostRestart.room.matchId, 2);
    assert.equal(guestRestart.room.matchId, 2);

    // End match resets guest ready to false
    hostWs.send(JSON.stringify({ t: 'end_match' }));
    const endState = await guestWs.nextMsg((m) => m.t === 'room_state' && m.room?.status === 'lobby');
    assert.equal(endState.room.slots[0].ready, true);
    assert.equal(endState.room.slots[1].ready, false);
    assert.equal(endState.room.allReady, false);
  } finally {
    hostWs.close();
    guestWs.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('Late-join during active match receives match_started (lateJoin: true) and Host receives sync_requested', async () => {
  const { server } = createServerApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const connectClient = createWsConnector(port);

  const hostWs = await connectClient();
  const lateWs = await connectClient();
  try {
    await hostWs.nextMsg((m) => m.t === 'welcome');
    const wLate = await lateWs.nextMsg((m) => m.t === 'welcome');

    hostWs.send(JSON.stringify({ t: 'create_room', name: 'HostP1', character: 'bruxo', court: 'fazenda' }));
    const r1 = await hostWs.nextMsg((m) => m.t === 'room_state');
    const code = r1.room.code;

    hostWs.send(JSON.stringify({ t: 'start_match' }));
    await hostWs.nextMsg((m) => m.t === 'match_started');

    lateWs.send(JSON.stringify({ t: 'join_room', code, name: 'LateGalo', character: 'peste' }));

    const [lateState, lateStarted, hostSyncReq] = await Promise.all([
      lateWs.nextMsg((m) => m.t === 'room_state' && m.room?.slots?.[1]?.id === wLate.peerId),
      lateWs.nextMsg((m) => m.t === 'match_started'),
      hostWs.nextMsg((m) => m.t === 'sync_requested'),
    ]);

    assert.equal(lateState.room.status, 'playing');
    assert.equal(lateStarted.lateJoin, true);
    assert.equal(lateStarted.matchId, 1);
    assert.equal(hostSyncReq.fromPeerId, wLate.peerId);

    // Explicit request_sync also notifies Host
    lateWs.send(JSON.stringify({ t: 'request_sync' }));
    const explicitSyncReq = await hostWs.nextMsg((m) => m.t === 'sync_requested');
    assert.equal(explicitSyncReq.fromPeerId, wLate.peerId);
  } finally {
    hostWs.close();
    lateWs.close();
    await new Promise((resolve) => server.close(resolve));
  }
});

test('BASE_PATH=/tbrb redirects /tbrb -> /tbrb/ once without loop and serves /api/health and /api/config', async () => {
  const prev = process.env.BASE_PATH;
  process.env.BASE_PATH = '/tbrb';
  const { createServerApp: createSubpathApp } = require('../server/index');
  const { server } = createSubpathApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  try {
    const rNoSlash = await fetch(`http://127.0.0.1:${port}/tbrb?room=ABC123`, { redirect: 'manual' });
    assert.equal(rNoSlash.status, 301);
    assert.equal(rNoSlash.headers.get('location'), '/tbrb/?room=ABC123');

    const rWithSlash = await fetch(`http://127.0.0.1:${port}/tbrb/?room=ABC123`, { redirect: 'manual' });
    assert.ok(rWithSlash.status < 300 || rWithSlash.status >= 400, `Unexpected redirect on /tbrb/: ${rWithSlash.status}`);

    const rHealth = await fetch(`http://127.0.0.1:${port}/tbrb/api/health`);
    assert.equal(rHealth.status, 200);
    const health = await rHealth.json();
    assert.equal(health.ok, true);
    assert.equal(health.game, 'tbrb-tennis');
    assert.equal(health.engine, 'tbrb-hd2d-client');

    const rConfig = await fetch(`http://127.0.0.1:${port}/tbrb/api/config`);
    assert.equal(rConfig.status, 200);
    const cfg = await rConfig.json();
    assert.equal(cfg.game, 'tbrb-tennis');
    assert.equal(cfg.engine, 'tbrb-hd2d-client');
    assert.equal(cfg.maxPlayers, 4);
    assert.equal(cfg.characters.length, 5);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    if (prev === undefined) delete process.env.BASE_PATH;
    else process.env.BASE_PATH = prev;
  }
});

test('Mobile WhatsApp grace period: room survives host disconnect so friends & returning host never hit ROOM_NOT_FOUND', async () => {
  const { server } = createServerApp();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  const connectClient = createWsConnector(port);

  const hostWs1 = await connectClient();
  let friendWs = null;
  let hostWs2 = null;
  try {
    await hostWs1.nextMsg((m) => m.t === 'welcome');
    hostWs1.send(JSON.stringify({ t: 'create_room', name: 'Walter', character: 'sniper', court: 'itabaiana', clientId: 'cid-walter' }));
    const created = await hostWs1.nextMsg((m) => m.t === 'room_state');
    const code = created.room.code;

    // Host switches to WhatsApp on iPhone -> WS drops before friend clicks invite link
    hostWs1.close();
    await new Promise((r) => setTimeout(r, 80));

    // Friend clicks link while host is away -> room MUST still exist!
    friendWs = await connectClient();
    await friendWs.nextMsg((m) => m.t === 'welcome');
    friendWs.send(JSON.stringify({ t: 'join_room', code, name: 'Amigo', character: 'bruxo', clientId: 'cid-amigo' }));
    const friendJoined = await friendWs.nextMsg((m) => m.t === 'room_state' || m.t === 'error');
    assert.equal(friendJoined.t, 'room_state');
    assert.equal(friendJoined.room.code, code);
    assert.equal(friendJoined.room.court, 'itabaiana');

    // Host returns from WhatsApp and reconnects to the SAME room code
    hostWs2 = await connectClient();
    await hostWs2.nextMsg((m) => m.t === 'welcome');
    hostWs2.send(JSON.stringify({ t: 'join_room', code, name: 'Walter', character: 'sniper', clientId: 'cid-walter', recreateIfMissing: true }));
    const hostBack = await hostWs2.nextMsg((m) => m.t === 'room_state');
    assert.equal(hostBack.room.code, code);
    assert.equal(hostBack.room.slots.filter(Boolean).length, 2);

    // Host recreating missing code keeps exact code from shared invite link
    const hostWs3 = await connectClient();
    await hostWs3.nextMsg((m) => m.t === 'welcome');
    hostWs3.send(JSON.stringify({ t: 'join_room', code: 'KM9CEY', name: 'Walter', character: 'sniper', clientId: 'cid-walter', recreateIfMissing: true }));
    const recreated = await hostWs3.nextMsg((m) => m.t === 'room_state');
    assert.equal(recreated.room.code, 'KM9CEY');
    assert.equal(recreated.room.slots[0].isHost, true);
    hostWs3.close();
  } finally {
    if (friendWs) friendWs.close();
    if (hostWs2) hostWs2.close();
    await new Promise((resolve) => server.close(resolve));
  }
});
