const crypto = require('crypto');

const CHARACTERS = [
  { id: 'sniper', name: 'Galo Sniper', color: '#facc15', accent: '#16a34a', emoji: '🎯' },
  { id: 'kalsa', name: 'Galo de Kalça', color: '#06b6d4', accent: '#334155', emoji: '👖' },
  { id: 'bota', name: 'Galo de Bota', color: '#22c55e', accent: '#facc15', emoji: '🥾' },
  { id: 'bruxo', name: 'Galo Bruxo', color: '#9333ea', accent: '#f59e0b', emoji: '🪄' },
  { id: 'peste', name: 'Galo Peste', color: '#dc2626', accent: '#18181b', emoji: '☠️' },
];

const VALID_CHAR_IDS = new Set(CHARACTERS.map((c) => c.id));
const VALID_MODES = new Set(['doubles', 'singles']);
const VALID_COURTS = new Set(['shopping', 'faroeste', 'itabaiana', 'ceasa', 'fazenda']);
const VALID_PRESETS = new Set(['quick', 'short', 'standard', 'tiebreak']);
const VALID_DIFFS = new Set(['normal', 'hard']);
const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const ROOM_EMPTY_TTL_MS = 180000; // Keep empty rooms alive for 3 min so mobile hosts switching to WhatsApp never break invite links
const VALID_CODE_RE = /^[A-Z0-9]{4,10}$/;

function sanitizeName(raw, fallback = 'Galo') {
  const clean = String(raw ?? '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 18);
  return clean || fallback;
}

function sanitizeCharacter(raw) {
  return VALID_CHAR_IDS.has(raw) ? raw : 'sniper';
}

function sanitizeRoomName(raw, hostName) {
  const clean = String(raw ?? '')
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 32);
  return clean || `Arena de ${hostName}`;
}

function generateRoomCode(existing) {
  for (let attempt = 0; attempt < 32; attempt++) {
    const bytes = crypto.randomBytes(6);
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

function serializePeer(peer) {
  return {
    id: peer.id,
    name: peer.name,
    character: peer.character,
    slot: peer.slot,
    isHost: peer.isHost,
    ready: peer.ready,
    rttMs: peer.rttMs,
    hasGamepad: peer.hasGamepad,
    gamepadName: peer.gamepadName,
  };
}

class RoomManager {
  constructor(opts = {}) {
    this.rooms = new Map();
    this.peers = new Map();
    this.chatSeq = 1;
    this.emptyRoomTtlMs = typeof opts.emptyRoomTtlMs === 'number' ? opts.emptyRoomTtlMs : ROOM_EMPTY_TTL_MS;
    this.emptyTimers = new Map();
  }

  _cancelEmptyTimer(code) {
    const t = this.emptyTimers.get(code);
    if (t) {
      clearTimeout(t);
      this.emptyTimers.delete(code);
    }
  }

  _scheduleEmptyCleanup(code) {
    this._cancelEmptyTimer(code);
    if (this.emptyRoomTtlMs <= 0) {
      this.rooms.delete(code);
      return;
    }
    const timer = setTimeout(() => {
      this.emptyTimers.delete(code);
      const r = this.rooms.get(code);
      if (r && this.getRoomMemberIds(r).length === 0) {
        this.rooms.delete(code);
      }
    }, this.emptyRoomTtlMs);
    if (typeof timer.unref === 'function') timer.unref();
    this.emptyTimers.set(code, timer);
  }

  destroy() {
    for (const t of this.emptyTimers.values()) clearTimeout(t);
    this.emptyTimers.clear();
  }

  registerPeer(id, ws) {
    const peer = {
      id,
      ws,
      clientId: null,
      roomCode: null,
      slot: -1,
      isHost: false,
      ready: false,
      name: `Galo${Math.floor(10 + Math.random() * 89)}`,
      character: CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)].id,
      rttMs: null,
      hasGamepad: false,
      gamepadName: '',
    };
    this.peers.set(id, peer);
    return peer;
  }

  getPeer(id) {
    return this.peers.get(id) || null;
  }

  getRoom(code) {
    if (!code) return null;
    return this.rooms.get(String(code).trim().toUpperCase()) || null;
  }

  getReadinessStatus(room) {
    if (!room) return { allReady: false, unreadyPeers: [], humanCount: 0 };
    const maxSlots = room.mode === 'singles' ? 2 : 4;
    const unreadyPeers = [];
    let humanCount = 0;
    for (let i = 0; i < maxSlots; i++) {
      const pid = room.slots[i];
      if (!pid) continue;
      const p = this.peers.get(pid);
      if (!p) continue;
      humanCount++;
      if (i > 0 && !p.isHost && p.ready !== true) {
        unreadyPeers.push({ id: p.id, name: p.name, slot: i });
      }
    }
    return {
      allReady: unreadyPeers.length === 0,
      unreadyPeers,
      humanCount,
    };
  }

  serializeRoom(room) {
    const readiness = this.getReadinessStatus(room);
    return {
      code: room.code,
      name: room.name,
      isPublic: room.isPublic,
      status: room.status,
      mode: room.mode,
      court: room.court,
      preset: room.preset,
      difficulty: room.difficulty,
      hostId: room.hostId,
      createdAt: room.createdAt,
      matchId: room.matchId || 0,
      startedAt: room.startedAt || null,
      allReady: readiness.allReady,
      unreadyNames: readiness.unreadyPeers.map((p) => p.name),
      slots: room.slots.map((pid) => {
        if (!pid) return null;
        const p = this.peers.get(pid);
        return p ? serializePeer(p) : null;
      }),
      spectators: Array.from(room.spectators)
        .map((pid) => this.peers.get(pid))
        .filter(Boolean)
        .map(serializePeer),
      chat: room.chat.slice(-40),
    };
  }

  listPublicLobbies() {
    const out = [];
    for (const room of this.rooms.values()) {
      if (!room.isPublic) continue;
      const host = this.peers.get(room.hostId);
      const maxPlayers = room.mode === 'singles' ? 2 : 4;
      const playersCount = room.slots.slice(0, maxPlayers).filter(Boolean).length;
      out.push({
        code: room.code,
        name: room.name,
        hostName: host ? host.name : 'Host',
        mode: room.mode,
        court: room.court,
        preset: room.preset,
        status: room.status,
        playersCount,
        maxPlayers,
        spectatorsCount: room.spectators.size,
        createdAt: room.createdAt,
      });
    }
    out.sort((a, b) => b.playersCount - a.playersCount || b.createdAt - a.createdAt);
    return out;
  }

  createRoom(peerId, opts = {}) {
    const peer = this.peers.get(peerId);
    if (!peer) return { error: 'Peer not registered' };

    if (peer.roomCode) {
      this.leaveRoom(peerId, { explicit: true });
    }

    if (opts.clientId) peer.clientId = String(opts.clientId).slice(0, 48);
    peer.name = sanitizeName(opts.name, peer.name);
    peer.character = sanitizeCharacter(opts.character || peer.character);
    peer.isHost = true;
    peer.slot = 0;
    peer.ready = true;

    const reqCode = opts.requestedCode ? String(opts.requestedCode).trim().toUpperCase() : '';
    const code = (reqCode && VALID_CODE_RE.test(reqCode) && !this.rooms.has(reqCode))
      ? reqCode
      : generateRoomCode(this.rooms);
    this._cancelEmptyTimer(code);
    const room = {
      code,
      name: sanitizeRoomName(opts.roomName, peer.name),
      isPublic: Boolean(opts.isPublic),
      status: 'lobby',
      mode: VALID_MODES.has(opts.mode) ? opts.mode : 'doubles',
      court: VALID_COURTS.has(opts.court) ? opts.court : 'shopping',
      preset: VALID_PRESETS.has(opts.preset) ? opts.preset : 'short',
      difficulty: VALID_DIFFS.has(opts.difficulty) ? opts.difficulty : 'normal',
      hostId: peer.id,
      hostClientId: peer.clientId || null,
      slots: [peer.id, null, null, null],
      spectators: new Set(),
      chat: [],
      createdAt: Date.now(),
      matchId: 0,
      startedAt: null,
    };

    peer.roomCode = code;
    this.rooms.set(code, room);
    return { room };
  }

  joinRoom(peerId, code, opts = {}) {
    const peer = this.peers.get(peerId);
    if (!peer) return { error: 'Peer not registered' };
    if (opts.clientId) peer.clientId = String(opts.clientId).slice(0, 48);

    const normalizedCode = String(code || '').trim().toUpperCase();
    let room = this.getRoom(normalizedCode);

    // If the original Host reconnects after a mobile sleep / server restart, seamlessly restore the same room code!
    if (!room && opts.recreateIfMissing && VALID_CODE_RE.test(normalizedCode)) {
      return this.createRoom(peerId, Object.assign({}, opts, { requestedCode: normalizedCode }));
    }

    if (!room) return { error: 'Sala não encontrada. Verifique o código ou crie uma nova sala.' };

    this._cancelEmptyTimer(room.code);

    if (peer.roomCode === room.code) {
      peer.name = sanitizeName(opts.name, peer.name);
      if (opts.character) peer.character = sanitizeCharacter(opts.character);
      return { room, alreadyInRoom: true };
    }

    if (peer.roomCode) {
      this.leaveRoom(peerId, { explicit: true });
    }

    peer.name = sanitizeName(opts.name, peer.name);
    peer.character = sanitizeCharacter(opts.character || peer.character);
    peer.roomCode = room.code;

    // If room was temporarily empty (e.g. mobile host switched to WhatsApp to share link),
    // promote whoever connects first (or restore returning original Host) into slot 0 cleanly!
    const roomHasHost = Boolean(room.hostId && this.peers.has(room.hostId) && room.slots[0] === room.hostId);
    const isReturningHost = Boolean(peer.clientId && room.hostClientId && peer.clientId === room.hostClientId);
    if (!roomHasHost) {
      room.hostId = peer.id;
      if (peer.clientId && (!room.hostClientId || isReturningHost)) {
        room.hostClientId = peer.clientId;
      }
      room.slots[0] = peer.id;
      peer.isHost = true;
      peer.slot = 0;
      peer.ready = true;
      return { room, peer, reclaimedHost: true };
    }

    peer.isHost = false;
    peer.ready = false;

    const maxSlots = room.mode === 'singles' ? 2 : 4;
    const wantSpectate = Boolean(opts.spectate);
    let assignedSlot = -1;
    if (!wantSpectate) {
      for (let i = 1; i < maxSlots; i++) {
        if (!room.slots[i]) {
          assignedSlot = i;
          room.slots[i] = peer.id;
          break;
        }
      }
    }
    if (assignedSlot === -1) {
      room.spectators.add(peer.id);
    }
    peer.slot = assignedSlot;

    return { room, peer };
  }

  claimSlot(peerId, requestedSlot) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return { error: 'Não está em uma sala' };
    const room = this.rooms.get(peer.roomCode);
    if (!room) return { error: 'Sala inexistente' };
    if (peer.isHost) {
      return { error: 'O Host (P1) permanece no slot P1.' };
    }

    const slot = Number(requestedSlot);
    if (slot === -1) {
      const oldSlot = peer.slot;
      if (oldSlot >= 0 && room.slots[oldSlot] === peer.id) room.slots[oldSlot] = null;
      room.spectators.add(peer.id);
      peer.slot = -1;
      peer.ready = false;
      return { room, oldSlot, newSlot: -1 };
    }

    const maxSlots = room.mode === 'singles' ? 2 : 4;
    if (!Number.isInteger(slot) || slot < 1 || slot >= maxSlots) {
      return { error: room.mode === 'singles' ? 'Em Simples, apenas P2 está disponível.' : 'Slot inválido (P2–P4).' };
    }
    if (room.slots[slot] && room.slots[slot] !== peer.id) {
      return { error: `Slot P${slot + 1} já está ocupado.` };
    }

    const oldSlot = peer.slot;
    if (oldSlot >= 0 && room.slots[oldSlot] === peer.id) room.slots[oldSlot] = null;
    room.spectators.delete(peer.id);
    room.slots[slot] = peer.id;
    peer.slot = slot;
    peer.ready = false;
    return { room, oldSlot, newSlot: slot };
  }

  updateProfile(peerId, patch = {}) {
    const peer = this.peers.get(peerId);
    if (!peer) return null;
    if (patch.name !== undefined) peer.name = sanitizeName(patch.name, peer.name);
    if (patch.character !== undefined) peer.character = sanitizeCharacter(patch.character);
    if (patch.hasGamepad !== undefined) peer.hasGamepad = Boolean(patch.hasGamepad);
    if (patch.gamepadName !== undefined) peer.gamepadName = String(patch.gamepadName || '').slice(0, 64);
    return peer.roomCode ? this.rooms.get(peer.roomCode) : null;
  }

  toggleReady(peerId, ready) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return null;
    if (peer.slot < 0) return this.rooms.get(peer.roomCode);
    peer.ready = peer.isHost ? true : Boolean(ready);
    return this.rooms.get(peer.roomCode);
  }

  updateSettings(peerId, patch = {}) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return { error: 'Sem sala' };
    const room = this.rooms.get(peer.roomCode);
    if (!room || room.hostId !== peerId) return { error: 'Apenas o Host pode alterar configurações' };

    if (patch.isPublic !== undefined) room.isPublic = Boolean(patch.isPublic);
    if (patch.mode !== undefined && VALID_MODES.has(patch.mode)) {
      room.mode = patch.mode;
      if (room.mode === 'singles') {
        for (const s of [2, 3]) {
          const pid = room.slots[s];
          if (pid) {
            const p = this.peers.get(pid);
            if (p) {
              p.slot = -1;
              p.ready = false;
              room.spectators.add(pid);
            }
            room.slots[s] = null;
          }
        }
      }
    }
    if (patch.court !== undefined && VALID_COURTS.has(patch.court)) room.court = patch.court;
    if (patch.preset !== undefined && VALID_PRESETS.has(patch.preset)) room.preset = patch.preset;
    if (patch.difficulty !== undefined && VALID_DIFFS.has(patch.difficulty)) room.difficulty = patch.difficulty;
    if (patch.roomName !== undefined) room.name = sanitizeRoomName(patch.roomName, peer.name);
    return { room };
  }

  setMatchStatus(peerId, status) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return { error: 'Sem sala' };
    const room = this.rooms.get(peer.roomCode);
    if (!room || room.hostId !== peerId) return { error: 'Apenas o Host pode iniciar/encerrar' };

    if (status === 'playing') {
      const readiness = this.getReadinessStatus(room);
      if (!readiness.allReady) {
        const unreadyNames = readiness.unreadyPeers.map((p) => p.name);
        return {
          error: 'Todos os jogadores precisam marcar Pronto antes de iniciar! Faltam: ' + unreadyNames.join(', '),
          code: 'PLAYERS_NOT_READY',
          unreadyNames,
        };
      }
      room.matchId = (room.matchId || 0) + 1;
      room.startedAt = Date.now();
      room.status = 'playing';
      return { room };
    }

    room.status = 'lobby';
    for (let i = 0; i < room.slots.length; i++) {
      const pid = room.slots[i];
      if (!pid || pid === room.hostId) continue;
      const guest = this.peers.get(pid);
      if (guest) guest.ready = false;
    }
    return { room };
  }

  restartMatch(peerId) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return { error: 'Sem sala' };
    const room = this.rooms.get(peer.roomCode);
    if (!room || room.hostId !== peerId) return { error: 'Apenas o Host pode reiniciar a partida' };
    if (room.status !== 'playing') return { error: 'Nenhuma partida em andamento para reiniciar' };
    room.matchId = (room.matchId || 0) + 1;
    room.startedAt = Date.now();
    return { room };
  }

  addChat(peerId, rawText) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return null;
    const room = this.rooms.get(peer.roomCode);
    if (!room) return null;
    const text = String(rawText ?? '').replace(/[\r\n]/g, ' ').trim().slice(0, 200);
    if (!text) return null;
    const msg = {
      id: this.chatSeq++,
      from: peer.id,
      name: peer.name,
      character: peer.character,
      slot: peer.slot,
      text,
      ts: Date.now(),
    };
    room.chat.push(msg);
    if (room.chat.length > 60) room.chat.splice(0, room.chat.length - 60);
    return { room, msg };
  }

  kickPeer(hostId, targetId) {
    const host = this.peers.get(hostId);
    const target = this.peers.get(targetId);
    if (!host || !host.roomCode) return { error: 'Sem sala' };
    const room = this.rooms.get(host.roomCode);
    if (!room || room.hostId !== hostId) return { error: 'Apenas o Host pode expulsar' };
    if (!target || target.roomCode !== room.code || target.id === hostId) return { error: 'Jogador inválido' };
    const left = this.leaveRoom(targetId);
    return { room: left.room, target, oldSlot: left.oldSlot };
  }

  leaveRoom(peerId, opts = {}) {
    const peer = this.peers.get(peerId);
    if (!peer || !peer.roomCode) return { room: null, oldSlot: -1, promotedHostId: null, closed: false };
    const room = this.rooms.get(peer.roomCode);
    const oldSlot = peer.slot;
    peer.roomCode = null;
    peer.slot = -1;
    peer.ready = false;
    const wasHost = peer.isHost;
    peer.isHost = false;

    if (!room) return { room: null, oldSlot, promotedHostId: null, closed: false };

    for (let i = 0; i < 4; i++) {
      if (room.slots[i] === peerId) room.slots[i] = null;
    }
    room.spectators.delete(peerId);

    const remainingIds = this.getRoomMemberIds(room);
    if (remainingIds.length === 0) {
      if (opts.explicit) {
        this._cancelEmptyTimer(room.code);
        this.rooms.delete(room.code);
        return { room: null, oldSlot, promotedHostId: null, closed: true };
      }
      // Transient disconnect (e.g. mobile browser backgrounded while sending WhatsApp invite):
      // keep room alive in lobby for emptyRoomTtlMs so friends & returning host still find it!
      room.hostId = null;
      room.status = 'lobby';
      this._scheduleEmptyCleanup(room.code);
      return { room: null, oldSlot, promotedHostId: null, closed: false, graceKept: true };
    }

    let promotedHostId = null;
    if (wasHost) {
      const wasPlaying = room.status === 'playing';
      let nextHostId = null;
      for (let i = 1; i < 4; i++) {
        if (room.slots[i]) {
          nextHostId = room.slots[i];
          room.slots[i] = null;
          break;
        }
      }
      if (!nextHostId && room.spectators.size > 0) {
        nextHostId = room.spectators.values().next().value;
        room.spectators.delete(nextHostId);
      }
      if (nextHostId) {
        const nextHost = this.peers.get(nextHostId);
        if (nextHost) {
          room.hostId = nextHost.id;
          room.slots[0] = nextHost.id;
          room.status = 'lobby';
          nextHost.isHost = true;
          nextHost.slot = 0;
          nextHost.ready = true;
          promotedHostId = nextHost.id;
        }
      }
      if (wasPlaying) {
        for (let i = 1; i < room.slots.length; i++) {
          const pid = room.slots[i];
          if (!pid) continue;
          const guest = this.peers.get(pid);
          if (guest) guest.ready = false;
        }
      }
    }

    return { room, oldSlot, promotedHostId, closed: false };
  }

  removePeer(peerId) {
    const result = this.leaveRoom(peerId);
    this.peers.delete(peerId);
    return result;
  }

  getRoomMemberIds(room) {
    const ids = [];
    for (const pid of room.slots) if (pid) ids.push(pid);
    for (const pid of room.spectators) ids.push(pid);
    return ids;
  }

  getStats() {
    return { rooms: this.rooms.size, players: this.peers.size };
  }
}

module.exports = {
  RoomManager,
  CHARACTERS,
  VALID_COURTS,
  sanitizeName,
  sanitizeCharacter,
};
