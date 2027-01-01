const http = require('http');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const compression = require('compression');
const { WebSocketServer, WebSocket } = require('ws');
const { RoomManager, CHARACTERS } = require('./rooms');

const PORT = Number(process.env.PORT || 3100);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, '..', 'public');

function resolveBasePath() {
  const raw = (process.env.BASE_PATH || '').trim();
  return raw === '/' ? '' : raw.replace(/\/+$/, '');
}

function sendJson(ws, payload) {
  if (ws && ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function createServerApp() {
  const BASE_PATH = resolveBasePath();
  const app = express();
  const roomManager = new RoomManager();
  const startedAt = Date.now();

  app.disable('x-powered-by');
  app.use(compression());

  const router = express.Router();

  router.get('/api/health', (req, res) => {
    const stats = roomManager.getStats();
    res.json({
      ok: true,
      game: 'tbrb-tennis',
      engine: 'tbrb-hd2d-client',
      rooms: stats.rooms,
      players: stats.players,
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
    });
  });

  router.get('/api/config', (req, res) => {
    res.json({
      game: 'tbrb-tennis',
      engine: 'tbrb-hd2d-client',
      characters: CHARACTERS,
      maxPlayers: 4,
    });
  });

  router.get('/api/lobbies', (req, res) => {
    res.json({ lobbies: roomManager.listPublicLobbies() });
  });

  router.use('/vendor', express.static(path.join(PUBLIC_DIR, 'vendor'), {
    maxAge: '30d',
    immutable: true,
  }));

  router.use(express.static(PUBLIC_DIR, {
    maxAge: 0,
    etag: true,
    index: 'index.html',
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-cache');
    },
  }));

  if (BASE_PATH) {
    app.use((req, res, next) => {
      const qIdx = req.originalUrl.indexOf('?');
      const rawPath = qIdx >= 0 ? req.originalUrl.slice(0, qIdx) : req.originalUrl;
      if (rawPath === BASE_PATH) {
        const qs = qIdx >= 0 ? req.originalUrl.slice(qIdx) : '';
        return res.redirect(301, `${BASE_PATH}/${qs}`);
      }
      return next();
    });
    app.use(BASE_PATH, router);
  }
  app.use('/', router);

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 32 * 1024 });

  server.on('upgrade', (req, socket, head) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const allowedPaths = new Set(['/ws', `${BASE_PATH}/ws`]);
    if (!allowedPaths.has(pathname)) {
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
  });

  function broadcastRoomState(room) {
    if (!room) return;
    const payload = JSON.stringify({ t: 'room_state', room: roomManager.serializeRoom(room) });
    for (const pid of roomManager.getRoomMemberIds(room)) {
      const p = roomManager.getPeer(pid);
      if (p && p.ws && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(payload);
      }
    }
  }

  function broadcastToRoom(room, objOrString, exceptPeerId = null) {
    if (!room) return;
    const payload = typeof objOrString === 'string' ? objOrString : JSON.stringify(objOrString);
    for (const pid of roomManager.getRoomMemberIds(room)) {
      if (pid === exceptPeerId) continue;
      const p = roomManager.getPeer(pid);
      if (p && p.ws && p.ws.readyState === WebSocket.OPEN) {
        p.ws.send(payload);
      }
    }
  }

  wss.on('connection', (ws) => {
    const peerId = crypto.randomBytes(8).toString('hex');
    const peer = roomManager.registerPeer(peerId, ws);
    ws.isAlive = true;
    ws.missedPongs = 0;

    ws.on('pong', () => {
      ws.isAlive = true;
      ws.missedPongs = 0;
    });

    sendJson(ws, { t: 'welcome', peerId });

    ws.on('message', (data, isBinary) => {
      if (isBinary) {
        // Ultra-light 12-byte binary input relay (Guest slot 1..3 -> Host)
        if (!peer.roomCode || peer.isHost || peer.slot < 1 || peer.slot > 3) return;
        const buf = Buffer.isBuffer(data) ? data : Buffer.from(data);
        if (buf.length < 12 || buf[0] !== 0x49) return;
        const room = roomManager.getRoom(peer.roomCode);
        if (!room || room.status !== 'playing') return;
        const host = roomManager.getPeer(room.hostId);
        if (!host || !host.ws || host.ws.readyState !== WebSocket.OPEN) return;
        const stamped = Buffer.from(buf.subarray(0, 12));
        stamped[1] = peer.slot;
        host.ws.send(stamped, { binary: true });
        return;
      }

      const rawStr = data.toString('utf8');
      // Fast-path: relay compact Host court snapshots without re-serializing on server
      if (rawStr.startsWith('{"t":"snap"')) {
        if (!peer.roomCode || !peer.isHost) return;
        const room = roomManager.getRoom(peer.roomCode);
        if (!room || room.status !== 'playing') return;
        broadcastToRoom(room, rawStr, peerId);
        return;
      }

      let msg;
      try {
        msg = JSON.parse(rawStr);
      } catch {
        sendJson(ws, { t: 'error', code: 'BAD_JSON', message: 'Mensagem inválida.' });
        return;
      }

      if (!msg || typeof msg.t !== 'string') return;

      switch (msg.t) {
        case 'ping':
          sendJson(ws, { t: 'pong', c: msg.c, s: Date.now() });
          break;
        case 'rtt': {
          const ms = Number(msg.ms);
          if (Number.isFinite(ms) && ms >= 0 && ms < 10000) {
            peer.rttMs = Math.round(ms);
            const room = peer.roomCode ? roomManager.getRoom(peer.roomCode) : null;
            if (room) {
              const now = Date.now();
              if (room.status !== 'playing' || !room._lastRttBroadcastAt || (now - room._lastRttBroadcastAt) >= 15000) {
                room._lastRttBroadcastAt = now;
                broadcastRoomState(room);
              }
            }
          }
          break;
        }
        case 'create_room': {
          const res = roomManager.createRoom(peerId, msg);
          if (res.error) return sendJson(ws, { t: 'error', code: 'CREATE_FAILED', message: res.error });
          broadcastRoomState(res.room);
          break;
        }
        case 'join_room': {
          const res = roomManager.joinRoom(peerId, msg.code, msg);
          if (res.error) return sendJson(ws, { t: 'error', code: 'ROOM_NOT_FOUND', message: res.error });
          if (!res.alreadyInRoom) {
            broadcastToRoom(res.room, { t: 'peer_joined', peer: { id: peer.id, name: peer.name, slot: peer.slot } }, peerId);
          }
          const serialized = roomManager.serializeRoom(res.room);
          broadcastToRoom(res.room, { t: 'room_state', room: serialized });
          if (res.room.status === 'playing') {
            sendJson(ws, {
              t: 'match_started',
              matchId: res.room.matchId,
              room: serialized,
              lateJoin: true,
            });
            const host = roomManager.getPeer(res.room.hostId);
            if (host && host.id !== peerId) {
              sendJson(host.ws, { t: 'sync_requested', fromPeerId: peerId });
            }
          }
          break;
        }
        case 'leave_room': {
          const left = roomManager.leaveRoom(peerId, { explicit: true });
          if (left.room) {
            broadcastToRoom(left.room, { t: 'peer_left', peerId, slot: left.oldSlot });
            broadcastRoomState(left.room);
          }
          sendJson(ws, { t: 'room_state', room: null });
          break;
        }
        case 'get_room_state': {
          const room = peer.roomCode ? roomManager.getRoom(peer.roomCode) : null;
          sendJson(ws, { t: 'room_state', room: room ? roomManager.serializeRoom(room) : null });
          break;
        }
        case 'update_profile': {
          const room = roomManager.updateProfile(peerId, msg);
          if (room) broadcastRoomState(room);
          break;
        }
        case 'claim_slot': {
          const res = roomManager.claimSlot(peerId, msg.slot);
          if (res.error) return sendJson(ws, { t: 'error', code: 'SLOT_ERROR', message: res.error });
          if (res.oldSlot >= 1 && res.oldSlot <= 3 && res.oldSlot !== res.newSlot) {
            const host = roomManager.getPeer(res.room.hostId);
            if (host) sendJson(host.ws, { t: 'peer_left', peerId, slot: res.oldSlot, slotReleasedOnly: true });
          }
          broadcastRoomState(res.room);
          break;
        }
        case 'toggle_ready': {
          const room = roomManager.toggleReady(peerId, msg.ready);
          if (room) broadcastRoomState(room);
          break;
        }
        case 'update_settings': {
          const res = roomManager.updateSettings(peerId, msg);
          if (res.error) return sendJson(ws, { t: 'error', code: 'SETTINGS_ERROR', message: res.error });
          broadcastRoomState(res.room);
          break;
        }
        case 'start_match': {
          const res = roomManager.setMatchStatus(peerId, 'playing');
          if (res.error) {
            return sendJson(ws, {
              t: 'error',
              code: res.code || 'START_ERROR',
              message: res.error,
              unreadyNames: res.unreadyNames,
            });
          }
          const serialized = roomManager.serializeRoom(res.room);
          broadcastToRoom(res.room, { t: 'room_state', room: serialized });
          broadcastToRoom(res.room, { t: 'match_started', matchId: res.room.matchId, room: serialized });
          break;
        }
        case 'restart_match': {
          const res = roomManager.restartMatch(peerId);
          if (res.error) {
            return sendJson(ws, {
              t: 'error',
              code: res.code || 'RESTART_ERROR',
              message: res.error,
            });
          }
          const serialized = roomManager.serializeRoom(res.room);
          broadcastToRoom(res.room, { t: 'room_state', room: serialized });
          broadcastToRoom(res.room, { t: 'match_started', matchId: res.room.matchId, room: serialized });
          break;
        }
        case 'end_match': {
          const res = roomManager.setMatchStatus(peerId, 'lobby');
          if (res.error) return sendJson(ws, { t: 'error', code: 'END_ERROR', message: res.error });
          broadcastRoomState(res.room);
          break;
        }
        case 'request_sync': {
          if (!peer.roomCode || peer.isHost) break;
          const room = roomManager.getRoom(peer.roomCode);
          if (!room || room.status !== 'playing') break;
          const host = roomManager.getPeer(room.hostId);
          if (host) {
            sendJson(host.ws, { t: 'sync_requested', fromPeerId: peerId });
          }
          break;
        }
        case 'chat': {
          const res = roomManager.addChat(peerId, msg.text);
          if (res) broadcastToRoom(res.room, { t: 'chat', msg: res.msg });
          break;
        }
        case 'kick': {
          const res = roomManager.kickPeer(peerId, msg.targetId);
          if (res.error) return sendJson(ws, { t: 'error', code: 'KICK_ERROR', message: res.error });
          sendJson(res.target.ws, { t: 'kicked', reason: 'Você foi removido da sala pelo Host.' });
          if (res.room) {
            broadcastToRoom(res.room, { t: 'peer_left', peerId: res.target.id, slot: res.oldSlot });
            broadcastRoomState(res.room);
          }
          break;
        }
        default:
          break;
      }
    });

    ws.on('close', () => {
      const left = roomManager.removePeer(peerId);
      if (left.room) {
        broadcastToRoom(left.room, { t: 'peer_left', peerId, slot: left.oldSlot });
        broadcastRoomState(left.room);
      }
    });
  });

  const heartbeatInterval = setInterval(() => {
    for (const ws of wss.clients) {
      if (ws.isAlive === false) {
        ws.missedPongs = (ws.missedPongs || 0) + 1;
        // Allow 2 missed heartbeats (60s+) so mobile Safari/Chrome brief background switches survive cleanly
        if (ws.missedPongs >= 2) {
          ws.terminate();
          continue;
        }
      }
      ws.isAlive = false;
      ws.ping();
    }
  }, 30000);
  heartbeatInterval.unref();

  server.on('close', () => {
    clearInterval(heartbeatInterval);
    roomManager.destroy();
  });

  return { app, server, wss, roomManager };
}

if (require.main === module) {
  const { server } = createServerApp();
  server.listen(PORT, HOST, () => {
    console.log(`[TBRB Tennis] Ultra-light relay listening on http://${HOST}:${PORT}${resolveBasePath() || '/'}`);
  });
}

module.exports = { createServerApp };
