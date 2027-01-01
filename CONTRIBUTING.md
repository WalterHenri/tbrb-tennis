# Contribuindo com o TBRB Tennis

Obrigado pelo interesse em contribuir com o **TBRB Tennis** (*The Best Rooster Brazil — Tennis Edition*)! Antes de começar, leia [`AGENTS.md`](AGENTS.md) para conhecer os pilares arquiteturais do projeto.

---

## 1. Rodando Localmente

Pré-requisitos: **Node.js 20 LTS** (ou `>= 18`) e `npm`.

```bash
git clone https://github.com/WalterHenri/tbrb-tennis.git
cd tbrb-tennis
npm install
npm run check:arch
npm test
npm start
```

Depois de rodar `npm start`, abra `http://localhost:3100` no navegador.
Para simular partidas locais com controles touch no desktop, ative *"Forçar Controles Touch na Tela"* em **Configurações**.

---

## 2. Fluxo de Branches, PR e Deploy

- Crie sempre uma branch a partir da `main` atualizada:
  - `feat/<nome-curto>` — novas funcionalidades, galos ou quadras
  - `fix/<nome-curto>` — correções de bug
  - `docs/<nome-curto>` — documentação e guias
- A branch `main` é protegida: todo Pull Request exige **CI verde** (`npm run check:arch` e `npm test`) e **aprovação de `@WalterHenri`** (via [`.github/CODEOWNERS`](.github/CODEOWNERS)).
- **Deploy automático**: após o merge na `main`, o pipeline publica automaticamente a nova versão em produção em **`https://rcmanejo.com/tbrb/`**.

---

## 3. Usando as Skills em `.agents/skills/`

O repositório mantém 5 skills práticas em [`.agents/skills/`](.agents/skills/) — úteis tanto para assistentes de IA quanto como guia passo a passo para contribuidores humanos:

- [`tbrb-architecture`](.agents/skills/tbrb-architecture/SKILL.md) — Entenda onde cada peça vive e quais são os contratos globais `MT_*`.
- [`tbrb-add-rooster`](.agents/skills/tbrb-add-rooster/SKILL.md) — Passo a passo completo para adicionar um novo galo.
- [`tbrb-add-map`](.agents/skills/tbrb-add-map/SKILL.md) — Passo a passo completo para adicionar uma nova arena.
- [`tbrb-multiplayer-safety`](.agents/skills/tbrb-multiplayer-safety/SKILL.md) — Regras de ouro para mexer em sala, pronto, reconexão e relay.
- [`tbrb-code-review`](.agents/skills/tbrb-code-review/SKILL.md) — Rubrica de auto-revisão antes de abrir o PR.

---

## 4. Definition of Done (DoD)

Antes de abrir seu PR, garanta que todos os itens abaixo estão atendidos:

- [ ] **Sintaxe & Arquitetura**: `npm run check:arch` passa sem erros (sincronia entre `data.js`, `rooms.js`, `renderer.js` e assets).
- [ ] **Testes Automatizados**: `npm test` passa 100%, incluindo novos testes para qualquer alteração de engine, codec ou sala/WebSocket.
- [ ] **Render Loop Limpo**: nenhuma alocação `new THREE.*`, geometria, material ou textura dentro de `MT_Renderer.render()`.
- [ ] **Responsividade & HUD Minimalista**: zero sobreposição de HUD/botões em Desktop (`1280×800`), Mobile Portrait (`390×844`) e Mobile Landscape (`844×390`), sem spam de callouts no centro da tela.
- [ ] **Segurança**: nenhum segredo, senha, token ou alteração fora do escopo `/tbrb/` em `deploy/nginx-tbrb.conf`.
