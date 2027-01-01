---
name: tbrb-code-review
description: Rubrica de auto-review pré-PR e revisão de código para o WalterHenri/tbrb-tennis cobrindo arquitetura client-first, render zero-GC, netplay, HUD minimalista/mobile e segurança CI/CD.
---

# Rubrica de Code Review — TBRB Tennis

Use esta checklist antes de abrir um PR (auto-review) ou ao revisar PRs de contribuidores. Aponte achados de forma objetiva com arquivo, linha e risco concreto.

---

## 1. Fronteiras Arquiteturais & Sincronia
- [ ] **Servidor ultraleve**: `server/index.js` e `server/rooms.js` não contêm física, game loop, `setInterval` de simulação ou dependências novas pesadas.
- [ ] **Fonte Única de Verdade**: qualquer galo/mapa adicionado ou renomeado em `public/js/game/data.js` está refletido em `server/rooms.js` (`CHARACTERS`, `VALID_COURTS`), `public/js/game/renderer.js` (`ROOSTER_IDS`, `COURT_IDS`, `COURT_THEMES`, `buildProceduralSurfaceTextures`, `preloadAllAssets`), `public/js/game/audio.js` (`playBounce` / `playHazardSpawn`) e nos arquivos de `public/assets/`.
- [ ] **Ordem dos scripts**: `public/index.html` preserva a sequência exata `three.min.js` → `input-codec.js` → `gamepad.js` → `data.js` → `audio.js` → `engine.js` → `renderer.js` → `netplay.js` → `ui.js` → `app.js`.
- [ ] `npm run check:arch` e `npm test` passam sem pular ou afrouxar asserções.

---

## 2. Renderização Zero-GC & Performance (`renderer.js`)
- [ ] **Zero `new THREE.*` dentro de `render()`**: nenhuma chamada indireta de `render()` (`updateEnvironmentAmbience`, `updateNetAnimation`, `updateSparks`, `updatePuffs`, `updateHazards`, `updateBallAndMarkers`, `updateRoostersAndCamera`) instancia `Vector3`, `Matrix4`, `Color`, `Quaternion`, geometrias, materiais ou texturas.
- [ ] Texturas procedurais e sprites são cacheados em `init()` / `preloadAllAssets()` / `buildProceduralSurfaceTextures()`.
- [ ] `dispose()` e `disposeObjectTree()` limpam objetos descartados sem vazar texturas cacheadas nem quebrar trocas de quadra/personagem.
- [ ] Limites preservados: `pixelRatio <= 1.5` (mobile) / `2` (desktop), `shadow.mapSize` `512`/`1024`, snapshots `< 460` bytes (base).

---

## 3. Segurança de Multiplayer & Anti-Desync
- [ ] **Gate `allReady`**: nenhuma rota permite iniciar partida com convidado humano em slot ativo sem `ready: true`.
- [ ] **Slot autoritativo**: servidor carimba `stamped[1] = peer.slot` nos pacotes `0x49`; cliente não confia em slot não validado.
- [ ] **Snapshot round-trip**: todo campo novo de `matchState` necessário para o cliente (visual, placar, carga, hazard, evento) é serializado em `serializeSnapshot()` e restaurado em `applySnapshot()` com teste em `tests/engine.test.js`.
- [ ] **Reconexão & Late-Join**: `ROOM_EMPTY_TTL_MS`, `recreateIfMissing`, `sync_requested` e `lastProcessedSnapTick` não foram quebrados.
- [ ] **Input & Replay**: reset de `remoteInputs`, `replayRing` e `lastProcessedSnapTick` acontece em `startClientMatch` / `stopClientMatch` / `restart_match`.

---

## 4. UX Minimalista & Responsividade Mobile
- [ ] **Sem poluição visual no HUD**: não exibe banner central com o nome do Poder Especial nem spam de `call` para pontos normais (`15/30/40`, `ADVANTAGE`, `NICE SERVE`).
- [ ] **Zero sobreposição (bounding boxes)**: elementos de HUD (`#hud-top-bar`, `#power-hud`, `#players-hud`, `#scoreboard-hud`, `#match-topbar`, `#serve-gauge`, `#charge-hud`, `#corner`, `#touch-controls`, `#chat-hud`) e painéis do lobby não se sobrepõem nem cortam texto em:
  - Desktop (`1280×800`)
  - Mobile Portrait (`390×844`)
  - Mobile Landscape (`844×390`)
- [ ] Inputs/atalhos de jogo não interceptam digitação quando foco está em `INPUT` / `TEXTAREA` / `SELECT` ou chat aberto (`isEditableElement` e `setPaused`).

---

## 5. Segurança & CI/CD
- [ ] **Zero segredos**: nenhuma senha, IP privado, token ou chave SSH commitada em código, scripts ou exemplos.
- [ ] **Isolamento `/tbrb/`**: `deploy/nginx-tbrb.conf` e rotas com `BASE_PATH` permanecem isolados sob `/tbrb/` sem redirecionamentos em loop (`/tbrb` → `/tbrb/` 301 único) e sem tocar no bloco `/` do servidor.
- [ ] **Assets leves**: novos mapas `< 120 KB`, sprites RGBA nas dimensões padrão, sem binários desnecessários no repo.
