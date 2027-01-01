# CLAUDE.md — Guia Rápido de Sessão (`WalterHenri/tbrb-tennis`)

Leia [`AGENTS.md`](AGENTS.md) como referência arquitetural principal antes de propor ou editar código neste repositório.

## Skills do Repositório
Consulte [`.agents/skills/`](.agents/skills/) conforme a tarefa:
- [`tbrb-architecture`](.agents/skills/tbrb-architecture/SKILL.md) — Mapa de módulos, contratos `MT_*`, wire schema e budgets
- [`tbrb-add-rooster`](.agents/skills/tbrb-add-rooster/SKILL.md) — Receita completa para novo galo
- [`tbrb-add-map`](.agents/skills/tbrb-add-map/SKILL.md) — Receita completa para nova quadra/arena
- [`tbrb-multiplayer-safety`](.agents/skills/tbrb-multiplayer-safety/SKILL.md) — Invariantes de netplay, lobby e testes WebSocket
- [`tbrb-code-review`](.agents/skills/tbrb-code-review/SKILL.md) — Checklist e rubrica de revisão pré-PR

## Comandos Locais
```bash
npm install
npm run check:arch   # Valida sincronia entre data.js, rooms.js, renderer.js e assets
npm test             # Executa a suíte node --test em tests/*.test.js
npm start            # Sobe o servidor local em http://localhost:3100
```
