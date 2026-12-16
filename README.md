# Defensores do Castelo de Areia

Jogo web 2D no gênero *merge auto-battler* com visual cartoon de praia, criado por pai e filho. O jogador compra defensores com conchas, funde pares iguais no tabuleiro **4×6 (4×3 por equipe)** e enfrenta **5 fases** até o chefão **Javali Colossal**.

## Status

- ✅ **V1 (Etapa 1):** núcleo jogável completo e publicável. Inclui: tabuleiro 4×6, compra/fusão/simulação determinística, 5 fases fixas persistidas em `stageCompositions`, salvamento cirúrgico local, recomeço em 2 toques, validador Node com 100 formações balanceadas, balanceamento validado, build `< 3 MB`, deploy estático Cloudflare Pages. **Versão jogável agora.**
- 🚧 **V2 (Etapa 2):** infraestrutura implementada no código (`stageGenerator.js`, `share.js`, `album.js`, `debugBar.js`, SFX framework, `?debug=1`, onboarding hand). Pending: polimento final — frases engraçadas por criatura, validação de apelido nos créditos, ativação/balanceamento das fases sorteadas, assets de áudio.

## Stack

- **Build / Bundler:** Vite 8 (JavaScript vanilla)
- **Arena de combate:** Phaser 4.3.0 (somente na arena, `Scale.FIT`, sem física; versão exata fixada no `package.json`)
- **Interface:** HTML/CSS em retrato 9:16 (centralizado no desktop com moldura de praia)
- **Hospedagem:** estática no Cloudflare Pages (sem login, backend, analytics ou cookies)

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

- [`docs/designs/defensores-do-castelo-de-areia.md`](./docs/designs/defensores-do-castelo-de-areia.md) — documento de design da V1
- `src/data/` — tabelas de balanceamento (units, stages, recipes)
- `src/core/` — camada de domínio (board, economy, sim, storage, store, share, stageGenerator)
- `src/arena/` — renderer Phaser 4.3 (createArena, BootScene, ArenaScene)
- `src/ui/` — controladores de UI (hud, album, debugBar)
- `scripts/` — balance.mjs (runner de balanceamento Node)
- `tests/` — testes unitários (node:test)
- `public/` — arquivos estáticos públicos (sprites WebP, áudio, OG)
- `.agents/skills/` e `skills-lock.json` — skills oficiais do Phaser 4

## Etapas planejadas (V1)

- **Etapa 1 (obrigatória):** tabuleiro 4×6, compra, fusão, simulação pura (`sim.js`), 5 fases fixas (até o Javali Colossal), salvamento cirúrgico local, Recomeçar em 2 toques, validador Node, publicação estática.
- **Etapa 1‑2 (total):** 10 fases (as 5 fixas de Etapa 1 + 5 fases geradas por `stageGenerator.js` com regras de poder/posição/recompensa), desbloqueio progressivo a partir da Fase 1.
- **Etapa 2:** fases variadas por nível de poder (`stageGenerator.js`), Álbum da Praia (`?vitrine=1`), compartilhamento (`#exercito=...`), onboarding sem texto, SFX com botão de mudo, castelo em 3 estados, Open Graph, modo `?debug=1`.

## Testes

```powershell
npm test          # todos os testes unitários
npm run balance   # balanceamento de combate (100 formações por fase)
```

**Cobertura atual:** `sim.js` (combate), `board.js` (tabuleiro/fusão), `economy.js` (conchas/recompensas), `store.js` (máquina de estados), `storage.js` (persistência cirúrgica), `share.js` (codec `#exercito=`), `stageGenerator.js` (sorteio de fases).
