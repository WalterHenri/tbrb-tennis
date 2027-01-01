# AGENTS.md — North Star Arquitetural (`WalterHenri/tbrb-tennis`)

Este documento define as invariantes arquiteturais obrigatórias para qualquer contribuidor humano ou agente de IA que trabalhe no **TBRB Tennis** (*The Best Rooster Brazil — Tennis Edition*, Shelby LTDA).

---

## 1. Princípios Inegociáveis

### 1.1 Client-First Engine
- **100% da simulação física, renderização e áudio rodam no navegador**:
  - Simulação determinística (`FIXED_DT = 1/60`): [`public/js/game/engine.js`](public/js/game/engine.js) (`MT_Engine`).
  - Renderização WebGL HD-2D + 3D: [`public/js/game/renderer.js`](public/js/game/renderer.js) (`MT_Renderer`).
  - Síntese procedural WebAudio: [`public/js/game/audio.js`](public/js/game/audio.js) (`MT_Audio`).
- **O servidor é estritamente um relay ultraleve**: [`server/index.js`](server/index.js) e [`server/rooms.js`](server/rooms.js) cuidam apenas de lobby, controle de sala e retransmissão de pacotes binários de input (`12 bytes`, magic `0x49`) e snapshots JSON (`{"t":"snap",...}`).
- **NUNCA** adicione game loop, física, timers de partida ou dependências pesadas no servidor Node.js.

### 1.2 Zero-Allocation Render Loop
- **NUNCA** aloque `new THREE.*`, geometrias, materiais ou texturas dentro de `MT_Renderer.render()` (ou nas funções chamadas por ele a cada frame).
- Reutilize pools pré-alocados (`hazardPool`, `sparkMesh`, `puffMesh`, `trailRing`), temporários matemáticos (`tmpMat4`, `tmpObjPos`, `tmpColor`, etc.) e caches de textura (`spriteTexCache`, `backdropTexCache`, `surfaceTexCache`).
- Mantenha o limite de `pixelRatio`: `Math.min(devicePixelRatio || 1, isMobile ? 1.5 : 2)` e `shadow.mapSize` em `512` (mobile) / `1024` (desktop).

### 1.3 Sincronização da Fonte Única de Verdade (Single Source of Truth)
Qualquer personagem (galo) ou mapa (arena) adicionado em [`public/js/game/data.js`](public/js/game/data.js) (`MT_Data.CHARACTERS` / `MT_Data.COURTS`) **DEVE** ser registrado em sincronia em:
1. [`server/rooms.js`](server/rooms.js) — `CHARACTERS` e `VALID_COURTS`
2. [`public/js/game/renderer.js`](public/js/game/renderer.js) — `ROOSTER_IDS` / `COURT_IDS`, `COURT_THEMES`, textura procedural em `buildProceduralSurfaceTextures()` e pré-carregamento em `preloadAllAssets()`
3. [`public/js/game/engine.js`](public/js/game/engine.js) — comportamento do poder especial e hazard (para galos)
4. [`public/js/game/audio.js`](public/js/game/audio.js) — timbre do quique em `playBounce()` (para mapas)
5. Testes automatizados em [`tests/`](tests/)

Essa consistência é verificada automaticamente via `npm run check:arch`.

### 1.4 Invariantes de Multiplayer
- **Trava de Pronto (`allReady`)**: o Host nunca pode iniciar a partida enquanto algum slot humano ocupado (`slots[1..3]`) estiver com `ready !== true` (`PLAYERS_NOT_READY` em `RoomManager.setMatchStatus()`).
- **Autoridade do Servidor**: o servidor é autoritativo sobre `matchId`, `allReady`, validação de settings do Host e carimbo de slot nos pacotes binários de input (`stamped[1] = peer.slot`, ignorando o byte de slot enviado pelo cliente).
- **Carência Mobile (`ROOM_EMPTY_TTL_MS = 180000`)**: salas vazias por desconexão transitória (ex.: host alternando para o WhatsApp no celular para mandar o link) permanecem vivas no lobby por 3 minutos; reconexão do Host usa `recreateIfMissing` + `clientId` para restaurar o código da sala.
- **Late-Join & Sync**: entrada durante `status === 'playing'` emite `match_started` (`lateJoin: true`) para o cliente e `sync_requested` para o Host enviar um snapshot imediato (`sendSnapshotImmediate`).

### 1.5 UX Minimalista & Mobile Zero-Overlap
- **"Menos é mais" no HUD**: não adicione banners centrais de nome de poder especial nem spam de pontuação rotineira (`15`, `30`, `40`, `ADVANTAGE`, `NICE SERVE`). `callout-banner` reserva-se apenas a eventos maiores (`GAME!`, `SET!`, `GAME, SET & MATCH!`, `DEUCE!`, `TIEBREAK!`, `FAULT!`, `DOUBLE FAULT!`).
- **Mobile Zero-Overlap**: qualquer mudança de HUD ou layout deve manter zero sobreposição de caixas delimitadoras (bounding boxes) em:
  - Desktop (`1280×800`)
  - Mobile Portrait (`390×844`)
  - Mobile Landscape (`844×390`)

### 1.6 Segurança & Produção
- **NUNCA** commite senhas, tokens, chaves SSH ou credenciais em nenhum arquivo (inclui `deploy/deploy.py` e variáveis de ambiente).
- Mantenha a rota `/tbrb/` estritamente isolada no Nginx via [`deploy/nginx-tbrb.conf`](deploy/nginx-tbrb.conf), sem alterar blocos de localização raiz (`/`) do servidor.
- Os scripts em `public/index.html` usam globais clássicos (`window.MT_*`) sem bundler e **devem** manter a ordem exata de carregamento.

---

## 2. Skills Especializadas (`.agents/skills/`)

Antes de executar tarefas nessas frentes, leia a skill correspondente:

| Skill | Caminho | Quando usar |
|---|---|---|
| `tbrb-architecture` | [`.agents/skills/tbrb-architecture/SKILL.md`](.agents/skills/tbrb-architecture/SKILL.md) | Mapear módulos, contratos globais `MT_*`, schema binário/snapshot e orçamentos de performance |
| `tbrb-add-rooster` | [`.agents/skills/tbrb-add-rooster/SKILL.md`](.agents/skills/tbrb-add-rooster/SKILL.md) | Adicionar um novo galo jogável (sprites, stats, poder, hazard, pré-load e testes) |
| `tbrb-add-map` | [`.agents/skills/tbrb-add-map/SKILL.md`](.agents/skills/tbrb-add-map/SKILL.md) | Adicionar uma nova arena/quadra (backdrop, física, textura procedural, áudio e testes) |
| `tbrb-multiplayer-safety` | [`.agents/skills/tbrb-multiplayer-safety/SKILL.md`](.agents/skills/tbrb-multiplayer-safety/SKILL.md) | Alterar lobby, WebSocket, reconexão, `matchId`, snapshots ou relay binário |
| `tbrb-code-review` | [`.agents/skills/tbrb-code-review/SKILL.md`](.agents/skills/tbrb-code-review/SKILL.md) | Auto-review pré-PR e revisão de PRs com a rubrica arquitetural do repositório |
