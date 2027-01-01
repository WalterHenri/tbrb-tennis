---
name: tbrb-add-map
description: Receita passo a passo para adicionar uma nova Quadra/Arena ao TBRB Tennis (backdrop JPEG, curva física em data.js, VALID_COURTS em rooms.js, textura procedural em renderer.js, áudio em audio.js e testes). Use sempre que criar ou editar mapas.
---

# Receita: Adicionar Nova Arena (Mapa) ao TBRB Tennis

Cada arena do TBRB combina **cenário visual único**, **textura procedural de piso pré-assada** e **curva física própria**. Siga todos os passos abaixo para manter `npm run check:arch` e `npm test` verdes.

---

## Passo 1 — Imagem de Backdrop (`public/assets/maps/`)

Adicione o cenário panorâmico da arena em:
- Caminho: `public/assets/maps/<id>.jpg`
- Dimensões recomendadas: **`1280×720`** JPEG
- Orçamento de tamanho: **`< 120 KB`** (garante carregamento instantâneo no mobile/4G)

---

## Passo 2 — Definir Física e Tema em `public/js/game/data.js` (`MT_Data.COURTS`)

Adicione `COURTS.<id>` com curva física distinta dos mapas existentes (`faroeste`, `ceasa`, `shopping`, `fazenda`, `itabaiana`):

```js
<id>: {
  id: '<id>',
  name: '<Nome Completo da Arena>',
  shortName: '<Nome Curto>',
  speedLabel: '<Velocidade · Piso>',
  speedRating: 3,               // 1 (muito lenta) .. 5 (ultra rápida)
  badge: '🏟️ <Etiqueta>',
  backdrop: './assets/maps/<id>.jpg',
  description: 'Descrição temática da arena no universo TBRB.',
  physics: {
    speedMult: 1.04,            // multiplicador horizontal de lançamento da bola
    bounceRestitution: 0.78,    // altura do quique (0.57 grama .. 0.93 saibro)
    spinGrip: 1.10,             // aderência de efeito/curva no quique e ar
    friction: 0.95,             // retenção de velocidade após o quique
    powerChargeMult: 1.05,      // multiplicador de carga do Poder Especial
    airDrag: 0.14,              // arrasto aerodinâmico no voo
  },
  colors: {
    surface: '#1e40af',
    outer: '#38bdf8',
    line: '#f8fafc',
    skyTop: '#0284c7',
    skyBottom: '#7dd3fc',
    accent: '#facc15',
    stadiumWall: '#1e3a8a',
    highlight: '#dc2626',
  },
},
```

*(Opcional recomendado: atualize também os fallbacks `DEFAULT_COURTS` e `COURT_SPEEDS` em `public/js/ui.js`.)*

---

## Passo 3 — Registrar no Servidor (`server/rooms.js`)

Adicione `'<id>'` ao `Set` `VALID_COURTS` em [`server/rooms.js`](../../../server/rooms.js):

```js
const VALID_COURTS = new Set(['shopping', 'faroeste', 'itabaiana', 'ceasa', 'fazenda', '<id>']);
```

---

## Passo 4 — Tema, Textura Procedural e Pré-load (`public/js/game/renderer.js`)

1. Adicione `'<id>'` ao array `COURT_IDS` (usado por `preloadAllAssets()` para cachear o backdrop no `init()`).
2. Adicione a entrada correspondente em `COURT_THEMES.<id>` com `backdrop`, `skyTop`, `skyBottom`, `fog`, `apron`, `inner`, `line`, `standWall`, `standStep`, `railColor`, `canopyColor`, `bannerBg`, `bannerBorder`, `bannerText`, iluminação (`ambientSky`, `ambientGround`, `sunColor`, `sunIntensity`), flags de ambiente (`grassStripes`, `brickWalkways`, `emberRim`, `dustMotes`, `floodlightGlow`) e `bounceSparkColor`.
3. Em `buildProceduralSurfaceTextures(THREE)`, gere as texturas `inner` e `apron` em `<canvas>` 256×256 com `makeSeededRand(...)` + `finalizeProceduralTex(THREE, c, repX, repY)` e salve em:
   ```js
   surfaceTexCache.<id> = { inner: myInnerTex, apron: myApronTex };
   ```
   **Importante**: toda textura procedural é criada **uma única vez** em `init()`, nunca em `setCourt()` ou `render()`.

---

## Passo 5 — Áudio do Quique (`public/js/game/audio.js`)

Adicione um ramo para `s === '<id>'` dentro de `playBounce(surface)` em [`public/js/game/audio.js`](../../../public/js/game/audio.js), ajustando frequências e ruído para combinar com o piso (saibro, grama, concreto, madeira, etc.).

---

## Passo 6 — Testes e Verificação

1. Atualize [`tests/engine.test.js`](../../../tests/engine.test.js):
   - Inclua `'<id>'` na verificação de chaves `Object.keys(Data.COURTS)` e nas asserções de cor/física.
   - Verifique que a velocidade/tempo de voo produzida por `measureBallLaunchSpeed('<id>')` corresponde à proposta da arena.
2. Atualize [`tests/rooms.test.js`](../../../tests/rooms.test.js) na asserção de `Array.from(VALID_COURTS)`.
3. Execute localmente:
   ```bash
   npm run check:arch && npm test
   ```
