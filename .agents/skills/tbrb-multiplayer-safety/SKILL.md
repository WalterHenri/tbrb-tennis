---
name: tbrb-multiplayer-safety
description: Guia de segurança para qualquer mudança em netplay, lobby, WebSocket, reconexão mobile, controle de slots, matchId ou codec binário no WalterHenri/tbrb-tennis.
---

# Guia de Segurança de Multiplayer (Netplay)

O multiplayer do TBRB Tennis segue o modelo **Host-Authoritative Client Simulation** com relay ultraleve em Node.js (`server/index.js` + `server/rooms.js`). Quebrar qualquer invariante abaixo causa dessincronização silenciosa, sala fantasma ou trava de entrada na quadra.

---

## 1. Gate Obrigatório de "Pronto" (`allReady`)

- O Host (`slot 0`, `isHost: true`) tem `ready = true` por definição.
- Convidados humanos nos slots `1..3` iniciam com `ready = false`.
- `RoomManager.getReadinessStatus(room)` valida apenas os slots ativos do modo (`2` em `singles`, `4` em `doubles`).
- `RoomManager.setMatchStatus(peerId, 'playing')` **bloqueia** o início quando `allReady === false`, retornando `code: 'PLAYERS_NOT_READY'` e `unreadyNames`.
- O status de `ready` dos convidados **deve voltar para `false`** sempre que:
  - o convidado troca de slot (`claimSlot()`) ou vira espectador (`slot = -1`);
  - a partida volta para o lobby (`setMatchStatus(..., 'lobby')` / `end_match`);
  - o Host cai durante uma partida ativa e outro jogador é promovido (`leaveRoom()`).

---

## 2. Entrada em Lockstep via `matchId`

- Nunca faça o cliente entrar em quadra apenas pelo clique local do Host: `app.js` chama `net.startMatch()` e aguarda `match_started` / `room_state` do servidor.
- Tanto `start_match` quanto `restart_match` incrementam `room.matchId` no servidor e transmitem **`room_state` + `match_started`** para todos os membros da sala.
- No cliente (`app.js` → `enterMatchIfNeeded`), o reset da partida (`startClientMatch`) só ocorre quando `forceRestart === true`, `!matchState` ou `nextMatchId !== activeMatchId`, evitando resets repetidos em atualizações rotineiras de `room_state` (como RTT ou chat).

---

## 3. Late-Join e Sincronização Imediata (`request_sync` / `sync_requested`)

- Quando um jogador entra ou reconecta enquanto `room.status === 'playing'`:
  1. O servidor envia `{ t: 'match_started', matchId, room, lateJoin: true }` ao cliente que entrou.
  2. O servidor envia `{ t: 'sync_requested', fromPeerId }` ao Host.
  3. O Host (`app.js`) responde imediatamente com `net.sendSnapshotImmediate(MT_Engine.serializeSnapshot(matchState))`.
  4. Além disso, convidados recém-inicializados em `enterMatchIfNeeded()` disparam `net.requestSync()` para garantir o primeiro keyframe mesmo em corridas de timing.
- Em `app.js` (`onSnapshot`), snapshots fora de ordem com `snap.t <= lastProcessedSnapTick` são descartados (resetando `lastProcessedSnapTick = -1` em `startClientMatch` / `stopClientMatch`).

---

## 4. Carência Mobile (WhatsApp Grace Period) & Reconexão

- Em celulares (iOS Safari / Android Chrome), alternar para o WhatsApp para colar o link da sala suspende o WebSocket por alguns segundos.
- **Heartbeat tolerante**: `server/index.js` usa ping a cada `30s` e só encerra o socket após **2 pongs perdidos consecutivos (`60s+`)**.
- **Carência de sala vazia (`ROOM_EMPTY_TTL_MS = 180000`)**:
  - Desconexão abrupta (`ws.on('close')` → `leaveRoom(peerId)` sem `opts.explicit`) que esvazia a sala **NÃO** apaga a sala imediatamente: define `room.hostId = null`, `room.status = 'lobby'` e agenda limpeza para `3 minutos`.
  - Saída explícita (`leave_room` → `opts.explicit: true`) apaga a sala vazia imediatamente.
- **Reclaim & `recreateIfMissing`**:
  - `MT_Netplay` persiste um `clientId` em `sessionStorage` e rastreia `wasHostOfCode` + `lastRoomSettings`.
  - Ao reconectar (`welcome` com `roomState.code` ativo), envia `join_room` com `clientId` e `recreateIfMissing: wasHostOfCode === roomState.code`.
  - Em `RoomManager.joinRoom()`, se a sala expirou ou o processo reiniciou, `recreateIfMissing` recria a sala preservando o **mesmo código** (`requestedCode`) do link compartilhado; se a sala estava sem Host (`!roomHasHost`), o primeiro a conectar (ou o Host original retornando) assume `slot 0` com `isHost: true`.

---

## 5. Relay Binário `0x49` e Anti-Spoofing de Slot

- `MT_Netplay.sendLocalInput()` envia frames de 12 bytes apenas para slots `1..3` e descarta se `ws.bufferedAmount > 4096`.
- O servidor em [`server/index.js`](../../../server/index.js) valida:
  - `peer.roomCode && !peer.isHost && peer.slot >= 1 && peer.slot <= 3`
  - `buf.length >= 12 && buf[0] === 0x49`
  - `room && room.status === 'playing'`
  - **Carimbo autoritativo**: copia os 12 bytes e sobrescreve `stamped[1] = peer.slot` antes de enviar ao Host. Nunca confie no byte de slot vindo do cliente!
- O Host (`MT_Netplay`) descarta pacotes com `seq` antigo usando `isNewerSeq(seq, prev)` com aritmética modular 16-bit (`0xffff`), e `app.js` ignora inputs remotos com mais de `REMOTE_INPUT_STALE_MS` (`900 ms`).

---

## 6. Testes Obrigatórios

Toda alteração em `server/rooms.js`, `server/index.js`, `public/js/netplay.js` ou `public/js/input-codec.js` **exige** atualização/adição de testes em:
- [`tests/rooms.test.js`](../../../tests/rooms.test.js) (fluxo WebSocket real: pronto gate, `PLAYERS_NOT_READY`, `match_started`, relay binário com slot spoofado, `snap`, `lateJoin` + `sync_requested`, carência mobile + `recreateIfMissing`, `BASE_PATH`)
- [`tests/input-codec.test.js`](../../../tests/input-codec.test.js) (se mexer no layout binário ou `BTN`)

Execute sempre `npm run check:arch && npm test`.
