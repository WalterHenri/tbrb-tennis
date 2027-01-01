/* global MT_InputCodec */
(function (global) {
  'use strict';

  const RECONNECT_MIN_MS = 500;
  const RECONNECT_MAX_MS = 15000;
  const PING_INTERVAL_MS = 5000;

  let callbacks = {};
  let ws = null;
  let peerId = null;
  let roomState = null;
  let connected = false;
  let intentionalClose = false;
  let kickedOut = false;
  let reconnectTimer = null;
  let reconnectDelay = RECONNECT_MIN_MS;
  let pingTimer = null;
  let lastRttMs = null;
  let localSeq = 0;
  const lastRemoteSeq = new Map();
  let pendingRoomAction = null;
  let wasHostOfCode = null;
  let lastRoomSettings = null;
  const lastProfile = { name: undefined, character: undefined };

  function getClientId() {
    try {
      const key = 'tbrb-client-id';
      let cid = global.sessionStorage && global.sessionStorage.getItem(key);
      if (!cid) {
        cid = 'c_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
        if (global.sessionStorage) global.sessionStorage.setItem(key, cid);
      }
      return cid;
    } catch {
      return 'c_' + Math.random().toString(36).slice(2, 10);
    }
  }
  const clientId = getClientId();

  function saveProfile(src) {
    if (!src) return;
    if (src.name !== undefined) lastProfile.name = src.name;
    if (src.character !== undefined) lastProfile.character = src.character;
  }

  function syncProfileFromRoom(room) {
    if (!room || !peerId) return;
    const allPeers = [...(room.slots || []), ...(room.spectators || [])];
    for (let i = 0; i < allPeers.length; i++) {
      const p = allPeers[i];
      if (p && p.id === peerId) {
        saveProfile(p);
        break;
      }
    }
  }

  function getBaseUrl() {
    const loc = global.location;
    let pathname = loc.pathname || '/';
    if (pathname.endsWith('/index.html')) {
      pathname = pathname.slice(0, -'index.html'.length);
    } else if (!pathname.endsWith('/')) {
      pathname += '/';
    }
    return loc.origin + pathname;
  }

  function resolveHttpUrl(rel) {
    return new URL(rel, getBaseUrl()).toString();
  }

  function resolveWsUrl() {
    const u = new URL('./ws', getBaseUrl());
    u.protocol = u.protocol === 'https:' ? 'wss:' : 'ws:';
    return u.toString();
  }

  function isNewerSeq(seq, prev) {
    if (prev === undefined || prev === null) return true;
    const diff = (seq - prev) & 0xffff;
    return diff > 0 && diff < 0x8000;
  }

  function sendJson(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(obj));
      return true;
    }
    return false;
  }

  function clearTimers() {
    if (pingTimer) { clearInterval(pingTimer); pingTimer = null; }
    if (reconnectTimer) { clearTimeout(reconnectTimer); reconnectTimer = null; }
  }

  function scheduleReconnect() {
    if (intentionalClose || kickedOut || reconnectTimer) return;
    const wait = reconnectDelay;
    reconnectDelay = Math.min(RECONNECT_MAX_MS, reconnectDelay * 2);
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, wait);
  }

  function startPing() {
    if (pingTimer) clearInterval(pingTimer);
    const doPing = () => sendJson({ t: 'ping', c: performance.now() });
    setTimeout(doPing, 150);
    pingTimer = setInterval(doPing, PING_INTERVAL_MS);
  }

  function handleMessage(ev) {
    if (ev.data instanceof ArrayBuffer) {
      if (!isHost()) return;
      const bytes = new Uint8Array(ev.data);
      const decoded = global.MT_InputCodec && global.MT_InputCodec.decode(bytes);
      if (!decoded) return;
      const slot = decoded.slot;
      if (slot < 1 || slot > 3) return;
      const prev = lastRemoteSeq.get(slot);
      if (!isNewerSeq(decoded.seq, prev)) return;
      lastRemoteSeq.set(slot, decoded.seq);
      if (typeof callbacks.onRemoteInput === 'function') {
        callbacks.onRemoteInput(slot, decoded);
      }
      return;
    }

    let msg;
    try {
      msg = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (!msg || typeof msg.t !== 'string') return;

    switch (msg.t) {
      case 'welcome':
        peerId = msg.peerId;
        reconnectDelay = RECONNECT_MIN_MS;
        startPing();
        if (typeof callbacks.onConnect === 'function') callbacks.onConnect(peerId);
        if (pendingRoomAction) {
          const act = pendingRoomAction;
          pendingRoomAction = null;
          sendJson(act);
        } else if (roomState && roomState.code) {
          const rejoin = {
            t: 'join_room',
            code: roomState.code,
            clientId,
            recreateIfMissing: wasHostOfCode === roomState.code,
          };
          if (lastProfile.name !== undefined) rejoin.name = lastProfile.name;
          if (lastProfile.character !== undefined) rejoin.character = lastProfile.character;
          if (rejoin.recreateIfMissing && lastRoomSettings) {
            Object.assign(rejoin, lastRoomSettings);
          }
          sendJson(rejoin);
        }
        break;

      case 'pong':
        if (typeof msg.c === 'number') {
          lastRttMs = Math.max(1, Math.round(performance.now() - msg.c));
          sendJson({ t: 'rtt', ms: lastRttMs });
          if (typeof callbacks.onRtt === 'function') callbacks.onRtt(lastRttMs);
        }
        break;

      case 'room_state':
        roomState = msg.room || null;
        if (roomState && peerId && roomState.hostId === peerId) {
          wasHostOfCode = roomState.code;
          lastRoomSettings = {
            roomName: roomState.name,
            isPublic: roomState.isPublic,
            mode: roomState.mode,
            court: roomState.court,
            preset: roomState.preset,
            difficulty: roomState.difficulty,
          };
        } else if (!roomState) {
          wasHostOfCode = null;
        }
        syncProfileFromRoom(roomState);
        if (typeof callbacks.onRoomState === 'function') callbacks.onRoomState(roomState);
        break;

      case 'match_started':
        if (msg.room) {
          roomState = msg.room;
          syncProfileFromRoom(roomState);
        }
        if (typeof callbacks.onMatchStarted === 'function') {
          callbacks.onMatchStarted(roomState, msg.matchId, Boolean(msg.lateJoin));
        }
        break;

      case 'sync_requested':
        if (isHost() && typeof callbacks.onSyncRequested === 'function') {
          callbacks.onSyncRequested(msg.fromPeerId);
        }
        break;

      case 'snap':
        if (!isHost() && typeof callbacks.onSnapshot === 'function') {
          callbacks.onSnapshot(msg.d);
        }
        break;

      case 'chat':
        if (typeof callbacks.onChat === 'function') callbacks.onChat(msg.msg);
        break;

      case 'peer_left':
        if (msg.slot >= 1 && msg.slot <= 3) lastRemoteSeq.delete(msg.slot);
        if (typeof callbacks.onPeerLeft === 'function') callbacks.onPeerLeft(msg.peerId, msg.slot);
        break;

      case 'kicked':
        kickedOut = true;
        roomState = null;
        if (typeof callbacks.onKicked === 'function') callbacks.onKicked(msg.reason || 'Removido pelo Host.');
        break;

      case 'error':
        if (typeof callbacks.onError === 'function') callbacks.onError(msg);
        break;

      default:
        break;
    }
  }

  function connect() {
    intentionalClose = false;
    kickedOut = false;
    if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) return;

    try {
      ws = new WebSocket(resolveWsUrl());
      ws.binaryType = 'arraybuffer';
    } catch {
      scheduleReconnect();
      return;
    }

    ws.onopen = () => {
      connected = true;
    };

    ws.onmessage = handleMessage;

    ws.onclose = () => {
      const wasConnected = connected;
      connected = false;
      clearTimers();
      ws = null;
      if (wasConnected && typeof callbacks.onDisconnect === 'function') {
        callbacks.onDisconnect();
      }
      scheduleReconnect();
    };

    ws.onerror = () => {
      // onclose handles backoff
    };
  }

  function sendOrQueue(obj) {
    if (!sendJson(obj)) {
      pendingRoomAction = obj;
      connect();
    }
  }

  function isHost() {
    return Boolean(roomState && peerId && roomState.hostId === peerId);
  }

  function getMySlot() {
    if (!roomState || !peerId) return -1;
    for (let i = 0; i < 4; i++) {
      if (roomState.slots[i] && roomState.slots[i].id === peerId) return i;
    }
    return -1;
  }

  function hasOtherHumans() {
    if (!roomState || !peerId) return false;
    for (let i = 0; i < 4; i++) {
      if (roomState.slots[i] && roomState.slots[i].id !== peerId) return true;
    }
    return (roomState.spectators && roomState.spectators.length > 0);
  }

  function sendLocalInput(state) {
    const slot = getMySlot();
    if (slot < 1 || slot > 3) return null;
    if (!ws || ws.readyState !== WebSocket.OPEN) return null;
    if (ws.bufferedAmount > 4096) return null; // drop stale input frames if socket backed up
    localSeq = (localSeq + 1) & 0xffff;
    const frame = global.MT_InputCodec.encode(state, slot, localSeq);
    ws.send(frame);
    return localSeq;
  }

  function sendSnapshot(snapshotObj) {
    if (!isHost() || !hasOtherHumans()) return;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    if (ws.bufferedAmount > 16384) return; // drop stale snapshot instead of building lag queue
    ws.send(JSON.stringify({ t: 'snap', d: snapshotObj }));
  }

  function sendSnapshotImmediate(snapshotObj) {
    if (!isHost() || !hasOtherHumans()) return false;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    ws.send(JSON.stringify({ t: 'snap', d: snapshotObj }));
    return true;
  }

  async function fetchLobbies() {
    const res = await fetch(resolveHttpUrl('./api/lobbies'), { cache: 'no-store' });
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data.lobbies) ? data.lobbies : [];
  }

  async function fetchConfig() {
    const res = await fetch(resolveHttpUrl('./api/config'), { cache: 'no-store' });
    if (!res.ok) return {};
    return res.json();
  }

  function ensureConnected() {
    if (intentionalClose || kickedOut) return;
    if (!ws || ws.readyState === WebSocket.CLOSED || ws.readyState === WebSocket.CLOSING) {
      reconnectDelay = RECONNECT_MIN_MS;
      if (reconnectTimer) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      connect();
    } else if (ws.readyState === WebSocket.OPEN) {
      sendJson({ t: 'ping', c: performance.now() });
      sendJson({ t: 'get_room_state' });
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('online', () => ensureConnected());
    global.addEventListener('pageshow', (e) => {
      if (e && e.persisted) ensureConnected();
    });
  }
  if (typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        ensureConnected();
      }
    });
  }

  global.MT_Netplay = {
    init(cbs = {}) { callbacks = cbs; },
    connect,
    ensureConnected,
    disconnect() {
      intentionalClose = true;
      clearTimers();
      if (ws) { ws.close(); ws = null; }
    },
    createRoom(opts = {}) {
      saveProfile(opts);
      wasHostOfCode = null;
      sendOrQueue(Object.assign({ t: 'create_room', clientId }, opts));
    },
    joinRoom(code, opts = {}) {
      saveProfile(opts);
      sendOrQueue(Object.assign({ t: 'join_room', code, clientId }, opts));
    },
    leaveRoom() { wasHostOfCode = null; sendJson({ t: 'leave_room' }); roomState = null; },
    updateProfile(p = {}) {
      saveProfile(p);
      sendJson(Object.assign({ t: 'update_profile' }, p));
    },
    claimSlot(slot) { sendJson({ t: 'claim_slot', slot }); },
    toggleReady(ready) { sendJson({ t: 'toggle_ready', ready: Boolean(ready) }); },
    updateSettings(s) { sendJson(Object.assign({ t: 'update_settings' }, s)); },
    startMatch() { sendJson({ t: 'start_match' }); },
    restartMatch() { sendJson({ t: 'restart_match' }); },
    endMatch() { sendJson({ t: 'end_match' }); },
    requestSync() { sendJson({ t: 'request_sync' }); },
    sendChat(text) { sendJson({ t: 'chat', text }); },
    kickPeer(targetId) { sendJson({ t: 'kick', targetId }); },
    sendLocalInput,
    sendSnapshot,
    sendSnapshotImmediate,
    fetchLobbies,
    fetchConfig,
    getPeerId() { return peerId; },
    getRoom() { return roomState; },
    getMySlot,
    isHost,
    hasOtherHumans,
    getRttMs() { return lastRttMs; },
  };
})(typeof window !== 'undefined' ? window : globalThis);
