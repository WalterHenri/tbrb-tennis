---
name: tbrb-architecture
description: Mapa completo de módulos, contratos globais MT_*, schema de pacotes binários e snapshots, e orçamentos de performance do WalterHenri/tbrb-tennis. Use antes de alterar engine, renderer, áudio, netplay ou servidor.
---

# TBRB Tennis — Arquitetura & Contratos

## 1. Mapa de Diretórios e Módulos

```text
tbrb-tennis/
├── server/
│   ├── index.js               # Express + HTTP + WebSocketServer (noServer, maxPayload 32KB) + relay 0x49 / snap
│   └── rooms.js               # RoomManager, CHARACTERS, VALID_COURTS, readiness, carência 3min, sanitização
├── public/
│   ├── index.html             # Shell HTML + ordem obrigatória de <script> + HUD/Lobby/Dialogs
│   ├── css/
│   │   ├── theme.css          # Tema visual do estádio, HUD in-game, touch controls, breakpoints mobile
│   │   └── lobby.css          # Estilos do lobby, cards de sala, picker de galos/mapas, responsivo
│   ├── vendor/
│   │   └── three.min.js       # Three.js pré-empacotado (cache 30d immutable em /vendor)
│   ├── assets/
│   │   ├── maps/*.jpg         # Backdrops das quadras (1280x720 JPEG < 120 KB) + menu_bg.jpg
│   │   └── sprites/*.png      # Sprites RGBA dos galos (_front, _back, _swing, _portrait) + logo.png
│   └── js/
│       ├── input-codec.js     # MT_InputCodec: protocolo binário 12 bytes (magic 0x49) + BTN bits
│       ├── gamepad.js         # MT_Input: teclado + Gamepad API (PS4/DualSense/Xbox/Switch) + touch merge
│       ├── netplay.js         # MT_Netplay: WebSocket client, backoff, ping/RTT, recreateIfMissing
│       ├── ui.js              # MT_UI: lobby, placar, gauge de saque/poder, callouts, modais, touch
│       ├── app.js             # Orquestrador principal (loop 60Hz, host/guest prediction, replay ring)
│       └── game/
│           ├── data.js        # MT_Data: fonte única de verdade (COURTS, CHARACTERS, SHOT_TYPES, PRESETS)
│           ├── audio.js       # MT_Audio: WebAudio procedural (zero arquivos mp3/wav externos)
│           ├── engine.js      # MT_Engine: física determinística, IA, scoring, hazards, snapshot
│           └── renderer.js    # MT_Renderer: cena Three.js HD-2D, pools VFX, billboards, câmera replay
├── deploy/
│   ├── deploy.py              # Deploy SSH/SFTP para /opt/tbrb (usa args/env DEPLOY_HOST/DEPLOY_PASS)
│   ├── nginx-tbrb.conf        # Snippet Nginx isolado em /tbrb/ e /tbrb/ws
│   └── tbrb.service           # Unit systemd
└── tests/
    ├── engine.test.js         # Contratos MT_Data, física por mapa, poderes, hazards, scoring, snapshot
    ├── input-codec.test.js    # Round-trip binário 12 bytes, clamping e wrap de seq
    └── rooms.test.js          # RoomManager + testes WebSocket E2E (ready gate, relay, late-join, BASE_PATH)
```

---

## 2. Ordem de Carregamento em `public/index.html`

O frontend **não usa bundler**; os scripts registram globais clássicos em `window` (e `module.exports` nos módulos compartilhados com Node.js). A ordem em [`public/index.html`](../../../public/index.html) é contratual:

1. `./vendor/three.min.js` → `window.THREE`
2. `./js/input-codec.js` → `MT_InputCodec` (UMD: browser + Node)
3. `./js/gamepad.js` → `MT_Input` (UMD: browser + Node)
4. `./js/game/data.js` → `MT_Data` (UMD: browser + Node)
5. `./js/game/audio.js` → `MT_Audio`
6. `./js/game/engine.js` → `MT_Engine` (UMD: browser + Node; depende de `MT_Data` e `MT_InputCodec`)
7. `./js/game/renderer.js` → `MT_Renderer` (depende de `THREE` e lê `MT_Data` se disponível)
8. `./js/netplay.js` → `MT_Netplay` (depende de `MT_InputCodec`)
9. `./js/ui.js` → `MT_UI` (depende de `MT_InputCodec` para bits de toque)
10. `./js/app.js` → Loop IIFE que integra todos os módulos acima

---

## 3. Contratos Globais (`window.MT_*`)

| Global | Arquivo | API / Exportações Principais |
|---|---|---|
| `MT_Data` | [`public/js/game/data.js`](../../../public/js/game/data.js) | `COURT_DIMS`, `COURTS`, `CHARACTERS`, `SHOT_TYPES`, `MATCH_PRESETS`, `CREDITS`, `COURT_LIST`, `CHARACTER_LIST`, `SHOT_LIST`, `MATCH_PRESET_LIST` |
| `MT_Engine` | [`public/js/game/engine.js`](../../../public/js/game/engine.js) | `FIXED_DT`, `GRAVITY`, `createMatchState`, `step`, `serializeSnapshot`, `applySnapshot`, `formatScore`, `getServeContext`, `normalizeInput` |
| `MT_Renderer` | [`public/js/game/renderer.js`](../../../public/js/game/renderer.js) | `init`, `setCourt`, `setPerspective`, `setReplayCamera`, `syncRoster`, `handleEvents`, `render`, `resize`, `dispose` |
| `MT_Audio` | [`public/js/game/audio.js`](../../../public/js/game/audio.js) | `unlock`, `setVolume`, `setMuted`, `playHit`, `playBounce`, `playNet`, `playToss`, `playDive`, `playCall`, `playUiClick`, `playPowerReady`, `playPowerShot`, `playDefensiveSave`, `playRallyMilestone`, `playChargePop`, `playHazardSpawn`, `playReplayWhoosh` |
| `MT_Netplay` | [`public/js/netplay.js`](../../../public/js/netplay.js) | `init`, `connect`, `ensureConnected`, `disconnect`, `createRoom`, `joinRoom`, `leaveRoom`, `updateProfile`, `claimSlot`, `toggleReady`, `updateSettings`, `startMatch`, `restartMatch`, `endMatch`, `requestSync`, `sendChat`, `kickPeer`, `sendLocalInput`, `sendSnapshot`, `sendSnapshotImmediate`, `fetchLobbies`, `fetchConfig`, `getPeerId`, `getRoom`, `getMySlot`, `isHost`, `hasOtherHumans`, `getRttMs` |
| `MT_Input` | [`public/js/gamepad.js`](../../../public/js/gamepad.js) | `init`, `destroy`, `getState`, `getPadInfo`, `setPreset`, `setSensitivity`, `setDeadzone`, `setRumbleEnabled`, `pulseRumble`, `getBindings`, `startCaptureKey`, `startCapturePad`, `cancelCapture`, `removeKeyBinding`, `removePadBinding`, `resetDefaults`, `setTouchState`, `setPaused`, `setOnLiveDiagnostic`, `getPadButtonLabel`, `formatKeyCode` |
| `MT_InputCodec` | [`public/js/input-codec.js`](../../../public/js/input-codec.js) | `MAGIC` (`0x49`), `PACKET_SIZE` (`12`), `BTN` (`0..13`), `ACTION_LIST`, `encode`, `decode`, `neutralState` |
| `MT_UI` | [`public/js/ui.js`](../../../public/js/ui.js) | `init`, `setCharacters`, `setCourts`, `setConnectionStatus`, `setProfileForm`, `setSettingsValues`, `setForceTouch`, `setCameraFlipUi`, `renderRoom`, `updateScoreboard`, `updateChargeHud`, `updatePowerHud`, `updateRallyPill`, `updateServeHint`, `setReplayMode`, `resetMatchHud`, `getCharPowerInfo`, `triggerCallout`, `setServeGauge`, `showMatchOver`, `hideMatchOver`, `appendChat`, `showLobby`, `showStageMode`, `showLoading`, `showAudioBanner`, `showToast`, `renderLobbies`, `updatePadInfo`, `updateLiveDiagnostic`, `renderBindingsTable`, `pulseSlotLed`, `openDialog`, `closeAllDialogs`, `isAnyModalOrChatOpen`, `openHudChat`, `closeHudChat`, `toggleHudChat`, `setupTouchControls` |

---

## 4. Wire Schemas

### 4.1 Pacote Binário de Input (`MT_InputCodec`, 12 bytes Little-Endian)
| Offset | Tipo | Campo | Observações |
|---|---|---|---|
| `0` | `Uint8` | `MAGIC` | Sempre `0x49` (`'I'`) |
| `1` | `Uint8` | `slot` | `0..3`; **sobrescrito pelo servidor** (`stamped[1] = peer.slot`) |
| `2..3` | `Uint16` | `buttons` | Bits `0..13` (`0x3fff`) para `BTN.*`; bit `15` (`0x8000`) usado em `app.js` como `CAMERA_FLIP_WIRE_BIT` |
| `4..5` | `Int16` | `stickX` | `-32767..32767` |
| `6..7` | `Int16` | `stickY` | `-32767..32767` |
| `8..9` | `Uint16` | `seq` | Sequência cíclica `0..65535` |
| `10..11` | `Uint16` | `reserved` | `0` |

### 4.2 Snapshot Compacto do Host (`serializeSnapshot` / `applySnapshot`)
Enviado em fast-path JSON `{ t: 'snap', d: <snapshot> }` sem re-serialização no servidor:
- `t`: `state.tick`
- `ph`: `state.phase` (`serve_ready` | `serve_toss` | `rally` | `point_over` | `match_over`)
- `pt`, `sv`, `fc`, `sg`, `rc`, `hs`, `sm`: `phaseTimer`, `serverSlot`, `faultCount`, `serveGauge`, `rallyCount`, `hitstopT`, `slowMoT`
- `b` (19 itens): `[x, y, z, vx, vy, vz, spinX, spinY, shot, bounces, targetX, targetZ, lastHitTeam, isServe, flightProgress, vanishAlpha, powerId, powerColor, speedKmh]`
- `p` (4 slots × 12 itens): `[x, z, facing, charge, swingT, swingType, diveT, anim, power, status, statusT, holdingShot]`
- `sc`: `{ p: [p0, p1], g: [g0, g1], s: [s0, s1], tb: 0|1, w: winnerTeam|null }`
- `sp`: `null` ou `[x, z, team]` (`starPoint`)
- `hz`: array de `[x, z, radius, hazardCode, ttl, team]` (`0=crater, 1=ice, 2=mud, 3=fire, 4=poison`)
- `ev`: eventos discretos do tick (`hit`, `bounce`, `net`, `dive`, `charge_ready`, `call`, `power_ready`, `power_shot`, `power_impact`, `hazard_spawn`, `power_point_replay`, `defensive_save`, `rally`)

---

## 5. Orçamentos de Performance

- **Simulação**: `FIXED_DT = 1/60`s, máximo de `4` steps por frame em `app.js`.
- **Rede**: Host envia snapshots a `25 Hz` (`SNAPSHOT_INTERVAL_MS = 40`); Guest envia keepalive a `15 Hz` (`INPUT_KEEPALIVE_MS = 66`); backpressure descarta frames quando `ws.bufferedAmount > 4096` (input) ou `> 16384` (snapshot). Payload JSON do snapshot base deve ficar `< 460` bytes (validado em `tests/engine.test.js`).
- **Render WebGL**:
  - `pixelRatio` limitado a `1.5` (mobile) e `2` (desktop).
  - `antialias: !isMobile`; sombras `512×512` (mobile) / `1024×1024` (desktop).
  - Pools fixos pré-alocados no `init()`: `SPARK_POOL_SIZE = 96`, `PUFF_POOL_SIZE = 18`, `HAZARD_POOL_SIZE = 4`, `TRAIL_LEN = 18`.
  - **Zero `new THREE.*` dentro de `render()`**.
- **Replay**: `REPLAY_BUF_SIZE = 96` frames em ring buffer (`app.js`), reproduzindo os últimos 60 frames a `0.36×` em pontos de Poder Especial.
