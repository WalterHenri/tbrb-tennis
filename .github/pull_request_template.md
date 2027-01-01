## Resumo da Mudança

<!-- Descreva de forma objetiva o que foi alterado e o porquê. -->

## Tipo de Mudança

- [ ] Feature (`feat`)
- [ ] Correção de Bug (`fix`)
- [ ] Novo Mapa / Arena
- [ ] Novo Galo
- [ ] UI / HUD / Mobile
- [ ] Documentação / CI / Deploy

## Evidências (Obrigatório para mudanças de UI, HUD ou Quadra)

<!-- Anexe screenshots ou gravações em Desktop (1280×800) e Mobile (390×844 / 844×390) mostrando ausência de sobreposição. -->

| Viewport | Evidência |
|---|---|
| Desktop (`1280×800`) | _N/A ou anexar imagem_ |
| Mobile Portrait (`390×844`) | _N/A ou anexar imagem_ |
| Mobile Landscape (`844×390`) | _N/A ou anexar imagem_ |

## Checklist Arquitetural

- [ ] `npm run check:arch` passou localmente sem erros
- [ ] `npm test` passou 100% (com novos testes cobrindo a mudança, quando aplicável)
- [ ] Zero alocações `new THREE.*`, geometrias, materiais ou texturas dentro de `MT_Renderer.render()`
- [ ] Layout validado sem sobreposição de HUD no Desktop e no Mobile (Portrait + Landscape) e respeitando o HUD minimalista
- [ ] Nenhum segredo, senha, token ou alteração fora do escopo `/tbrb/` foi incluído no diff
