<p align="center">
  <img src="public/assets/sprites/logo.png" alt="TBRB Tennis — The Best Rooster Brazil" width="380" />
</p>

<h1 align="center">TBRB TENNIS — The Best Rooster Brazil</h1>

<p align="center">
  <strong>Shelby LTDA Presents · <em>"A game from the wild Sergipe"</em></strong><br/>
  Jogo de tênis arcade <strong>HD-2D + 3D WebGL online para até 4 jogadores</strong> no navegador, com poderes elementais, replay em câmera lenta, suporte a DualShock 4 e controles multi-touch mobile.
</p>

<p align="center">
  <a href="https://rcmanejo.com/tbrb/"><img src="https://img.shields.io/badge/Jogar%20Agora-rcmanejo.com%2Ftbrb-f5c518?style=for-the-badge&logo=googlechrome&logoColor=000" alt="Jogar Agora" /></a>
  <a href="https://github.com/WalterHenri/tbrb-tennis/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/WalterHenri/tbrb-tennis/ci.yml?branch=main&style=for-the-badge&label=CI" alt="CI Status" /></a>
  <a href="https://github.com/WalterHenri/tbrb-tennis/actions/workflows/cd.yml"><img src="https://img.shields.io/github/actions/workflow/status/WalterHenri/tbrb-tennis/cd.yml?branch=main&style=for-the-badge&label=CD%20Prod" alt="CD Status" /></a>
  <img src="https://img.shields.io/badge/Node.js-20%20LTS-22c55e?style=for-the-badge&logo=nodedotjs&logoColor=fff" alt="Node 20" />
  <img src="https://img.shields.io/badge/Multiplayer-1--4%20Online-06b6d4?style=for-the-badge" alt="1-4 Players Online" />
</p>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/gameplay-desktop.jpg" alt="Gameplay em Quadra — Shopping Peixoto" width="100%" />
  <br/>
  <em>Quadra Shopping Peixoto — sprites HD-2D, cadeira do árbitro, radar de velocidade ao vivo e HUD minimalista.</em>
</p>

<table>
  <tr>
    <td align="center" width="60%">
      <img src="docs/screenshots/lobby-desktop.jpg" alt="Lobby Online TBRB Tennis" width="100%" /><br/>
      <strong>Lobby Online (1–4 Jogadores + CPU)</strong><br/>
      <sub>Salas privadas/públicas com trava de Pronto, seleção de galos e arenas com física distinta.</sub>
    </td>
    <td align="center" width="40%">
      <img src="docs/screenshots/mobile-portrait.jpg" alt="Modo Mobile Retrato" width="220" /><br/>
      <strong>Mobile Retrato (Zero Overlap)</strong><br/>
      <sub>Controles multi-touch ergonômicos e 60 FPS leves no navegador do celular.</sub>
    </td>
  </tr>
</table>

<p align="center">
  <img src="docs/screenshots/mobile-landscape.jpg" alt="Modo Mobile Paisagem" width="75%" />
  <br/>
  <em>Modo Mobile Paisagem — layout limpo estilo console portátil.</em>
</p>

---

## Os 5 Galos Oficiais do TBRB

Cada galo possui sprites HD-2D próprias, atributos distintos e um **Especial Elemental** que transforma a quadra com zonas persistentes (sincronizadas no multiplayer) e dispara **replay automático em câmera lenta com zoom** quando marca ponto:

| Retrato | Galo | Estilo | Especial Elemental | Zona na Quadra |
| :---: | :--- | :---: | :--- | :--- |
| <img src="public/assets/sprites/sniper_portrait.png" width="64" alt="Galo Sniper" /> | **Galo Sniper** | Precisão | 🎯 **Tiro de AWP** — disparo `1.46×` no canto aberto com knockback | Cratera com mira tática (`7.5s`) que trava a velocidade do rival |
| <img src="public/assets/sprites/kalsa_portrait.png" width="64" alt="Galo de Kalça" /> | **Galo de Kalça** | Equilibrado | 👖 **Chicote de Cinto** — curva ciano extrema (`±13.5`) | Poça de gelo gigante (`8.2s`) que faz o rival deslizar sem tração |
| <img src="public/assets/sprites/bota_portrait.png" width="64" alt="Galo de Bota" /> | **Galo de Bota** | Velocidade | 🥾 **Pisão Turbo** — míssil `1.38×` + turbo `1.42×` por `5s` | Onda sísmica explosiva (`7.5s`) com mega knockback |
| <img src="public/assets/sprites/bruxo_portrait.png" width="64" alt="Galo Bruxo" /> | **Galo Bruxo** | Magia & Efeito | 🪄 **Feitiço Fantasma** — bola quase invisível em curva S | Chamas arcanas 3D (`8.0s`) que queimam e desaceleram |
| <img src="public/assets/sprites/peste_portrait.png" width="64" alt="Galo Peste" /> | **Galo Peste** | Potência | ☠️ **Enxame da Peste** — impacto pesado + choque `1.8s` | Nuvem tóxica borbulhante (`8.5s`) que enfraquece devoluções |

---

## As 5 Arenas Oficiais do TBRB

Cada mapa traz o cenário original de **The Best Rooster Brazil** e uma curva física própria que muda de verdade o ritmo da partida:

| Cenário | Arena | Velocidade | Quique | Efeito (Spin) | Bônus |
| :---: | :--- | :---: | :---: | :---: | :--- |
| <img src="public/assets/maps/faroeste.jpg" width="120" alt="Faroeste Caboclo" /> | **Faroeste Caboclo** | `0.78×` Lenta | Alto (`0.93`) | `+28%` | Saibro pesado — ideal para efeito e drop shots |
| <img src="public/assets/maps/ceasa.jpg" width="120" alt="CEASA-BA" /> | **CEASA-BA** | `0.94×` Técnica | Médio-Alto (`0.82`) | `+40%` | Concreto de carga — `+15%` carga de especial |
| <img src="public/assets/maps/shopping.jpg" width="120" alt="Shopping Peixoto" /> | **Shopping Peixoto** | `1.00×` Equilibrada | Clássico (`0.76`) | Padrão | Quadra dura azul de torneio |
| <img src="public/assets/maps/fazenda.jpg" width="120" alt="Fazenda Velha" /> | **Fazenda Velha** | `1.18×` Rápida | Alto (`0.88`) | `+6%` | Solo ardente — `+25%` carga de especial |
| <img src="public/assets/maps/itabaiana.jpg" width="120" alt="Praça de Itabaiana" /> | **Praça de Itabaiana** | `1.24×` Ultra Rápida | Baixo (`0.57`) | `-16%` | Gramado do Tremendão — bola desliza rasante |

---

## Controles

> **Dica de jogabilidade (`Hold-to-Power`)**: segure o botão de golpe para carregar força e efeito progressivamente — quanto mais segurar, mais forte a bola sai!

| Ação | Teclado | PS4 DualShock 4 / DualSense | Mobile Touch |
| :--- | :--- | :--- | :--- |
| **Mover / Mirar** | `W A S D` ou `Setas` | Analógico Esquerdo / D-Pad | Joystick Esquerdo |
| **Topspin** *(segure p/ força)* | `H` ou `Espaço` | `✕` | Botão `A` |
| **Slice** *(segure p/ curva)* | `J` | `□` | Botão `B` |
| **Flat / Smash** | `K` | `○` | Botão `★` |
| **⚡ Especial (100%) / Defesa (50%+)** | `L` (ou `E`) | `R1` | Botão `⚡` |
| **Lob / Drop Shot** | `U` / `O` | `△` / `L1` | `↑` / `Drop` |
| **Mergulho** | `Shift` | `L2` ou `R2` | `Mergulho` |

---

## Arquitetura

Toda a simulação de física (60 Hz), renderização 3D/HD-2D (Three.js com zero alocações no loop) e síntese de áudio (WebAudio) rodam **100% no cliente**. O servidor Node.js atua apenas como gerenciador de salas e relay ultra-leve:

```mermaid
flowchart LR
  subgraph ClientHost["Cliente Host (P1 · Autoritativo)"]
    E["MT_Engine (60Hz Física + Hazards)"]
    R["MT_Renderer (Three.js HD-2D + Replay)"]
    A["MT_Audio (WebAudio Procedural)"]
    I["MT_Input (Teclado / PS4 / Touch)"]
  end

  subgraph Server["Node.js + Express + WS (Relay Ultra-Leve)"]
    RM["RoomManager (Salas, Trava de Pronto, Grace 3min)"]
    RL["Relay Fast-Path (12B Input + 25Hz Snapshots)"]
  end

  subgraph ClientGuest["Clientes Guests (P2–P4 + Espectadores)"]
    GI["MT_Input → Pacote Binário 12B (0x49)"]
    GP["Predição Local + Interpolação + Replay"]
  end

  I --> E --> R
  E --> A
  E -- "Snapshots JSON compactos (25 Hz)" --> RL --> GP
  GI -- "12 bytes binário + slot stamp" --> RL --> E
  ClientHost <--> RM
  ClientGuest <--> RM
```

### Estrutura de Pastas

```text
tbrb-tennis/
├── server/                 # Relay Express + WebSocket + RoomManager
├── public/
│   ├── index.html          # Shell minimalista + modais de Lobby/Controles/Créditos
│   ├── css/                # System design TBRB (theme.css + lobby.css)
│   ├── js/
│   │   ├── input-codec.js  # Codec binário de 12 bytes (0x49)
│   │   ├── gamepad.js      # Teclado (H J K L), DualShock 4, remapeamento e vibração
│   │   ├── netplay.js      # Cliente WS, reconexão mobile e sync imediato
│   │   ├── ui.js           # Lobby, trava de Pronto e HUD minimalista
│   │   ├── app.js          # Loop 60Hz, buffer de Replay Slow-Mo e orquestração
│   │   └── game/           # data.js, engine.js, renderer.js, audio.js
│   └── assets/             # Sprites HD-2D dos galos e cenários originais TBRB
├── scripts/                # check-architecture.js (integridade arquitetural no CI)
├── tests/                  # Suite node:test (física, codec, salas, netplay)
├── deploy/                 # deploy.py (SSH Ed25519 + known_hosts), systemd e Nginx
├── .agents/skills/         # Skills reutilizáveis para contribuidores e agentes de IA
├── .github/workflows/      # Esteira segura de CI (PR) e CD (Produção)
├── AGENTS.md               # Invariantes arquiteturais do projeto
└── CONTRIBUTING.md         # Guia de contribuição e fluxo de PR
```

---

## Como Rodar Localmente

```bash
git clone https://github.com/WalterHenri/tbrb-tennis.git
cd tbrb-tennis
npm ci
npm run check:arch
npm test
npm start
# Abra http://localhost:3100
```

---

## Contribuindo & Skills de Arquitetura

Contribuições são muito bem-vindas! Leia [CONTRIBUTING.md](CONTRIBUTING.md) e [AGENTS.md](AGENTS.md) antes de abrir seu PR.

Este repositório inclui **skills prontas em `.agents/skills/`** (compatíveis com Antigravity, Claude Code, Codex e Cursor) para que qualquer pessoa — ou agente de IA — contribua mantendo o padrão de arquitetura, performance 60 FPS e segurança multiplayer:

| Skill | Quando usar |
| :--- | :--- |
| [`tbrb-architecture`](.agents/skills/tbrb-architecture/SKILL.md) | Entender os módulos, contratos globais, schema de snapshots e regras de zero-GC no WebGL |
| [`tbrb-add-rooster`](.agents/skills/tbrb-add-rooster/SKILL.md) | Adicionar um novo Galo TBRB (sprites, stats, especial elemental, hazard e testes) |
| [`tbrb-add-map`](.agents/skills/tbrb-add-map/SKILL.md) | Adicionar uma nova Arena TBRB (backdrop, textura procedural, física e áudio) |
| [`tbrb-multiplayer-safety`](.agents/skills/tbrb-multiplayer-safety/SKILL.md) | Alterar lobby, reconexão, trava de Pronto ou protocolo WebSocket com segurança |
| [`tbrb-code-review`](.agents/skills/tbrb-code-review/SKILL.md) | Fazer auto-review rigoroso antes de abrir o Pull Request |

### Esteira CI/CD & Proteção da `main`

- A branch `main` é **protegida**: push direto de terceiros é bloqueado e todo Pull Request exige:
  1. **CI 100% verde**: `lint-and-syntax` (`npm run check:arch`), `unit-tests` (`npm test`) e `security-audit` (`npm audit` + validação de scripts).
  2. **Review obrigatório aprovado por `@WalterHenri`** (via `.github/CODEOWNERS`, com `dismiss_stale_reviews: true`).
- Assim que o PR aprovado é mergeado na `main`, o workflow **[CD](.github/workflows/cd.yml)** revalida os testes, faz deploy seguro via chave SSH Ed25519 + verificação estrita de `known_hosts` e confirma a saúde de `https://rcmanejo.com/tbrb/api/health` automaticamente.

---

## Créditos Oficiais (TBRB · Shelby LTDA)

- **Studio**: **Shelby LTDA** — *"A game from the wild Sergipe"*
- **Producer**: **Kauã Brocador da Mota**
- **Executive Producer**: **Walter Henrique Doideira**
- **Instagram Oficial**: [@tbrb.c](https://www.instagram.com/tbrb.c/)

> **ATENÇÃO — PL Nº 1037/2020**: *Durante o desenvolvimento da The Best Rooster Brasil nenhum galo sofreu nenhum tipo de dano físico, mental ou maus tratos. A TBRB defende os direitos dos animais. Diga NÃO aos maus tratos aos animais · Diga SIM à PL Nº 1037/2020.*
