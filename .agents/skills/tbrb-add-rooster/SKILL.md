---
name: tbrb-add-rooster
description: Receita passo a passo para adicionar um novo Galo jogável no TBRB Tennis (sprites RGBA, data.js, server/rooms.js, engine.js, renderer.js e testes). Use sempre que criar ou alterar personagens.
---

# Receita: Adicionar Novo Galo ao TBRB Tennis

Siga todos os passos na ordem abaixo para manter a **Fonte Única de Verdade** sincronizada e garantir aprovação em `npm run check:arch` e `npm test`.

---

## Passo 1 — Assets de Sprites (`public/assets/sprites/`)

Crie 4 arquivos PNG com fundo transparente (**RGBA**) usando o identificador `<id>` (minúsculo, sem espaços, ex.: `careca`):

| Arquivo | Dimensões | Uso |
|---|---|---|
| `public/assets/sprites/<id>_front.png` | `512×512` RGBA | Galo olhando para frente (lado oposto da câmera) |
| `public/assets/sprites/<id>_back.png` | `512×512` RGBA | Galo de costas (lado próximo da câmera) |
| `public/assets/sprites/<id>_swing.png` | `512×512` RGBA | Pose de golpe / impacto |
| `public/assets/sprites/<id>_portrait.png` | `256×256` RGBA | Avatar no Lobby, seleção de perfil e `#power-hud-portrait` |

---

## Passo 2 — Registrar em `public/js/game/data.js` (`MT_Data.CHARACTERS`)

Adicione a entrada `CHARACTERS.<id>` seguindo o contrato exato esperado pela engine, UI e testes:

```js
<id>: {
  id: '<id>',
  name: 'Galo <Nome>',
  type: 'allround', // 'technique' | 'allround' | 'speed' | 'tricky' | 'power'
  typeLabel: 'Equilibrado',
  color: '#38bdf8',
  accent: '#facc15',
  emoji: '🪶',
  tagline: 'Descrição curta e marcante do estilo do galo.',
  stats: { speed: 7, power: 8, spin: 7, reach: 7, control: 8 }, // valores inteiros 1..10
  power: {
    id: '<power_id>',           // único entre todos os galos
    name: '<Nome do Poder>',
    icon: '🪶',
    color: '#38bdf8',
    kind: '<power_kind>',       // ex.: 'corner_seek', 'mega_curve', 'self_boost', 'vanish', 'mega_knockback' ou novo kind
    hazardKind: '<hazard>',     // 'crater' | 'ice' | 'mud' | 'fire' | 'poison' (ou novo)
    hazardRadius: 3.4,
    hazardDur: 8.0,
    desc: 'Resumo curto do efeito especial.',
  },
  sprites: {
    front: './assets/sprites/<id>_front.png',
    back: './assets/sprites/<id>_back.png',
    swing: './assets/sprites/<id>_swing.png',
    portrait: './assets/sprites/<id>_portrait.png',
  },
  visual: {
    cap: '#38bdf8',
    shirt: '#38bdf8',
    overalls: '#0f172a',
    skin: '#fde68a',
    hair: '#dc2626',
    shoe: '#facc15',
    emblem: '🪶',
    style: 'rooster_<id>',
  },
},
```

*(Opcional recomendado: mantenha os fallbacks em `public/js/ui.js` (`DEFAULT_CHARACTERS`, `CHARACTER_POWERS`) e `public/js/app.js` (`CPU_FALLBACK_ROSTER`) alinhados, embora o runtime carregue `MT_Data.CHARACTERS`.)*

---

## Passo 3 — Registrar no Servidor (`server/rooms.js`)

Adicione o galo ao array `CHARACTERS` no topo de [`server/rooms.js`](../../../server/rooms.js) (mantendo a mesma ordem de `data.js`):

```js
{ id: '<id>', name: 'Galo <Nome>', color: '#38bdf8', accent: '#facc15', emoji: '🪶' },
```

Sem isso, `sanitizeCharacter()` rejeitará o galo e fará fallback para `'sniper'`, além de falhar em `npm run check:arch`.

---

## Passo 4 — Física do Poder & Hazard (`public/js/game/engine.js`)

1. Em `launchOffensivePowerShot()`:
   - Se reutilizar um `pwr.kind` existente, verifique se `speedMultExtra`, `impactEffect`, `impactDuration` e `customSpinX/Y` atendem ao design.
   - Se criar um novo `pwr.kind`, implemente seu ramo em `launchOffensivePowerShot()` e, caso tenha comportamento em voo/quique, em `stepBallPhysics()` / `applyBallImpactToHitter()`.
2. Se introduzir um novo `hazardKind` (além de `crater`, `ice`, `mud`, `fire`, `poison`):
   - Registre em `HAZARD_KINDS`, `HAZARD_CODES` (índice inteiro usado no snapshot `hz[3]`), `HAZARD_COLORS` e `HAZARD_MAX_TTLS`.
   - Implemente o efeito em `getHazardEffectsAt()` / `stepPlayerMovement()`.

---

## Passo 5 — Pré-carregamento e VFX (`public/js/game/renderer.js`)

1. Adicione `'<id>'` ao array `ROOSTER_IDS` em [`public/js/game/renderer.js`](../../../public/js/game/renderer.js). Isso garante que `preloadAllAssets()` carregue `_front`, `_back` e `_swing` no `init()` — nunca dentro de `render()`.
2. Se tiver adicionado um novo `hazardKind`:
   - Pré-aloque seu grupo 3D em `buildHazardPool()` (mantendo zero alocações no loop).
   - Atualize visibilidade/animação em `updateHazards()` e cor de burst em `getHazardBurstColor()`.
   - Adicione o som de spawn correspondente em `playHazardSpawn()` de [`public/js/game/audio.js`](../../../public/js/game/audio.js).

---

## Passo 6 — Testes e Verificação

1. Atualize [`tests/engine.test.js`](../../../tests/engine.test.js):
   - Contagem de `Data.CHARACTER_LIST.length` e chaves de `Object.keys(Data.CHARACTERS)`.
   - Entrada esperada de `hazardKind`, `hazardRadius` e `hazardDur` e `powerIds.size`.
   - Novo bloco no teste de poderes (`BTN.R` com `power = 100`) validando física, status, criação do hazard e ausência de spam de `call`.
2. Atualize [`tests/rooms.test.js`](../../../tests/rooms.test.js) na asserção de `CHARACTERS.map((c) => c.id)`.
3. Execute localmente:
   ```bash
   npm run check:arch && npm test
   ```
