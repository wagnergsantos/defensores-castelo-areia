# Defensores do Castelo de Areia

Jogo web 2D no gênero *merge auto-battler* com visual cartoon de praia, criado por pai e filhos. O jogador compra defensores com conchas, funde pares iguais no tabuleiro **4×6 (4×3 por equipe)** e enfrenta **10 fases**, passando pelo **Javali Colossal** (Fase 5) até o chefão **Javali Rei** (Fase 10).

## Status

- ✅ **V1 — Etapa 1 (núcleo mínimo jogável):** concluída. Inclui: tabuleiro 4×6, compra/fusão/venda, simulação determinística, fases fixas persistidas em `stageCompositions` (expandido de 5 para 10 fases), salvamento cirúrgico local (`schemaVersion: 2`), recomeço em 2 toques, testes unitários (`122` testes em `node:test`), balanceamento das fases fixas aprovado e deploy estático no **GitHub Pages**.
- ✅ **V1 — Etapa 2 (melhorias e polimento até V1 100%):** concluída e validada no celular (`stageGenerator.js` ativo na campanha com `31` composições válidas e `0` fora da meta em `balance.mjs`, `share.js` + `sharedArmyModal.js`, `album.js` `?vitrine=1` com frases finais, `debugBar.js` `?debug=1`, 5 SFX reais em `.mp3`/`.m4a` + `musica.m4a` em loop com mudo e volumes separados, sprites WebP finais, efeitos de ataque procedurais por criatura e nível em `attackEffects.js`, `og-cover-v3.jpg`, onboarding com mãozinha, apelido Confirmar/Editar persistido, E2E real via WhatsApp validado e `dist/` em `~2,96 MB` `< 3 MB`).
- 🔮 **V2 (próxima versão — planejada):** capítulo **Praia à Noite** (migração de vilões noturnos evoluídos + novos vilões diurnos usando o catálogo único em `src/data/units.js`), fusão cruzada entre famílias (`src/data/recipes.js`), novos chefes (`Minhoca Gigante`, `Árvore Ancestral`) — ver [`docs/designs/v2-praia-a-noite.md`](./docs/designs/v2-praia-a-noite.md).

## Stack

- **Build / Bundler:** Vite 8 (JavaScript vanilla, módulos ES)
- **Arena de combate:** Phaser 4.3.0 (somente na arena, `Scale.FIT`, sem física; versão exata fixada no `package.json`)
- **Interface:** HTML/CSS em retrato 9:16 (centralizado no desktop com moldura de praia)
- **Hospedagem:** estática no **GitHub Pages** (`.github/workflows/deploy.yml`, sem login, backend, analytics ou cookies)

## Como executar localmente

```powershell
npm install
npm run dev      # servidor de desenvolvimento
npm run build    # build de produção em dist/
npm run preview  # prévia do build de produção
npm test         # testes unitários (node:test)
npm run balance  # runner CLI de balanceamento
```

## Estrutura do repositório

- [`docs/designs/defensores-do-castelo-de-areia-design.md`](./docs/designs/defensores-do-castelo-de-areia-design.md) — documento técnico de design e arquitetura da V1
- [`docs/designs/v2-praia-a-noite.md`](./docs/designs/v2-praia-a-noite.md) — planejamento inicial da V2 (Praia à Noite)
- [`docs/guia-do-jogo.md`](./docs/guia-do-jogo.md) — guia ilustrado do jogo para pai e filhos
- `src/data/` — catálogo único de unidades e tabelas de balanceamento (`units.js` com `DEFENDER_CATALOG`/`ENEMY_CATALOG`, `stages.js`, `recipes.js`)
- `src/core/` — camada de domínio (`board.js`, `economy.js`, `sim.js`, `storage.js`, `store.js`, `share.js`, `stageGenerator.js`, `matchLog.js`)
- `src/arena/` — renderer Phaser 4.3 (`createArena.js`, `BootScene.js`, `ArenaScene.js`, `attackEffects.js`)
- `src/ui/` — controladores de UI DOM (`hud.js`, `album.js`, `debugBar.js`, `sharedArmyModal.js`)
- `scripts/` — `balance.mjs` (runner de balanceamento Node) e utilitários de simulação/assets
- `tests/` — testes unitários (`node:test`) e `smoke-runner.mjs` (fora do `npm test`)
- `public/` — arquivos estáticos públicos (sprites WebP, áudio `.mp3`/`.m4a`, `og-cover-v3.jpg`, `favicon.svg`). Sprites em `public/assets/sprites/` seguem o padrão:
  - `herois/` — defensores (`siri-1..3`, `gaivota-1..3`, `polvo-1..3`)
  - `castelo/` — estados do castelo (`intacto`, `rachado`, `desmoronado`)
  - `fundos/` — fundos de arena por mundo (`praia-bg.webp`, `praia-noite-bg.webp`)
  - `cards/` — cards dos chefões (`card-*.webp`)
  - `viloes/<mundo>/` — inimigos e chefes por mundo (`dia/`, `noite/`)
  - **Regra:** mundo novo nasce em `viloes/<mundo>/`, fundo em `fundos/`, card em `cards/`.
- `docs/assets-futuros/` — rascunhos e sprites de mundos futuros fora do bundle de produção (`manguezal/`, `vulcao/`).
- `.agents/skills/` e `skills-lock.json` — skills oficiais do Phaser 4

## Versões e etapas

- **V1 — Etapa 1 (mínimo jogável — concluída):** tabuleiro 4×6, compra, fusão, venda, simulação pura (`sim.js`), fases fixas (5 iniciais, expandidas para 10 até o Javali Rei), salvamento cirúrgico local, Recomeçar em 2 toques, validador Node, publicação estática.
- **V1 — Etapa 2 (melhorias e polimento — concluída):** fases variadas por nível de poder (`stageGenerator.js`), Álbum da Praia (`?vitrine=1`), compartilhamento (`#exercito=...` com `sharedArmyModal.js`), onboarding sem texto, 5 SFX + `musica.m4a` + mudo/volumes separados, efeitos visuais de ataque por criatura e nível (`attackEffects.js`), castelo em 3 estados, Open Graph (`og-cover-v3.jpg`), apelido nos créditos e modo `?debug=1`.
- **V2 (próxima versão — planejada):** capítulo **Praia à Noite**, fusão cruzada entre famílias (`src/data/recipes.js`), novos inimigos/chefes (`Minhoca Gigante`, `Árvore Ancestral`) — ver [`docs/designs/v2-praia-a-noite.md`](./docs/designs/v2-praia-a-noite.md).

## Testes

```powershell
npm test          # todos os testes unitários
npm run balance   # balanceamento de combate (100 formações por fase)
```

**Cobertura atual:** `sim.js` (combate), `board.js` (tabuleiro/fusão), `economy.js` (conchas/recompensas), `store.js` (máquina de estados), `storage.js` (persistência cirúrgica), `share.js` (codec `#exercito=` e apelido UTF-8), `stageGenerator.js` (sorteio de fases 1..10) e `matchLog.js` (histórico de partidas).
