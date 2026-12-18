# Defensores do Castelo de Areia — instruções para agentes

Jogo web 2D (merge auto-battler), **JS vanilla, módulos ES** (`"type": "module"`), **Vite 8** e **Phaser 4.3.0** (apenas na arena). Hospedagem estática, sem backend, sem login, sem analytics.

## Comandos (exatos)

| Comando | O que faz |
|---|---|
| `npm install` | Instala dependências (Node >= 20; CI usa Node 22) |
| `npm run dev` | Servidor Vite em dev (raiz local, apesar de `base` no build) |
| `npm run build` | Build de produção em `dist/` |
| `npm run preview` | Pré-visualiza o build de produção localmente |
| `npm test` | Todos os testes unitários: `node --test tests/*.test.mjs` (node:test) |
| `node --test tests/sim.test.mjs` | Um único arquivo de teste |
| `npm run balance` | `node scripts/balance.mjs` — simula 100 formações/fase com seed fixa (`mulberry32(20261214)`); sai com código 1 se estiver fora das metas de win rate/duração |
| `node tests/smoke-runner.mjs` | Teste de fumaça no navegador: builda `dist/`, serve em `127.0.0.1:8765` e abre Chrome headless em `C:\Program Files\Google\Chrome\Application\chrome.exe` (caminho fixo no Windows). **Não** faz parte do `npm test`. |
| `node scripts/generate-assets.mjs` | Gera sprites WebP placeholders (cor sólida) em `public/assets/sprites` |

Ordem sugerida quando mudar lógica de combate: `lint` não existe no repo → `npm test` → `npm run build`. Não há typecheck, linter nem formatador configurados.

## Arquitetura e entrypoints (o que não é óbvio pelos nomes)

- `index.html` carrega `/src/style.css` e `/src/main.js` (módulo). Monta `#hud-top`, `#arena-host`, `#hud-bottom`.
- `src/main.js` — bootstrap: carrega save (`dca_save_v1`), cria `GameStore`, monta HUD/álbum/modal compartilhado/barra de debug e cria a arena Phaser. Expõe `window._dcaStore` e `window._dcaLog` para depuração no console (útil em mobile).
- `src/core/store.js` — estado puro, sem DOM/Phaser. Modos: `PREP`, `BATTLE`, `RESULT`, `VIEW_SHARED`. `useStageGenerator` inicia `true` por padrão; `MAX_STAGE = 10` (`javali` na Fase 5 e `javali_rei` na Fase 10). Salva no localStorage apenas em eventos `BATTLE_END`, `PREP`, `BUY`, `MERGE`, `MOVE`, `SWAP`, `SELL`, `MUTE`, `VOLUME`, `RESET` (nunca em `VIEW_SHARED`, `PAUSE` ou `BATTLE_TIME`).
- `src/core/sim.js` — motor de batalha determinístico: `TICK_MS = 50`, `MAX_BATTLE_MS = 45000`, sem aleatoriedade nem relógio. Tabuleiro 4×6; células 0..11 mapeiam para `col = cell % 4`, `row = 3 + Math.floor(cell / 4)` (aliados nas linhas 3–5). `runBattleToEnd(board, stageId, stageComposition)`.
- `src/core/storage.js` — chave `dca_save_v1`, `schemaVersion: 2`, validação cirúrgica com fallback em memória (modo privado/cota esgotada); persiste também `musicVolume`, `sfxVolume` e `childNickname`.
- `src/arena/createArena.js` — `new Phaser.Game({ width: 720, height: 960, scale: Scale.FIT, autoCenter: CENTER_BOTH, physics: undefined, scenes: [BootScene, ArenaScene] })`, montado em `<div id="arena-host">`. Store injetada via `callbacks.preBoot` (`game.registry.set('store', store)`). `ResizeObserver` chama `game.scale.refresh()`; em HMR do Vite (`import.meta.hot.dispose`) chama `game.destroy(true)`. `src/arena/attackEffects.js` concentra os efeitos visuais procedurais de ataque/AoE/impacto (compatíveis com WebGL e Canvas).
- `src/ui/hud.js`, `src/ui/album.js`, `src/ui/debugBar.js`, `src/ui/sharedArmyModal.js` — controladores de UI (DOM). `src/data/units.js` concentra o catálogo único (`DEFENDER_CATALOG`, `ENEMY_CATALOG`) com stats, sprites, falas, badges, `world`, `targeting`, `attackFx` e regras de geração; `src/core/{board,economy,share,stageGenerator,matchLog}.js` — camada de domínio. Planejamento inicial da V2 em `docs/designs/v2-praia-a-noite.md`.

## Regras do Phaser 4 (ver `src/arena/createArena.js` e skill `phaser4-core`)

Não usar: `preFX`, `postFX`, `setPipeline`, `setTintFill`, `Geom.Point`, `Math.PI2`, `tweens.timeline`. Escala: `Scale.FIT` (zoom ignorado pelo FIT), sem física. Ver `.agents/skills/` para as 11 skills oficiais do Phaser 4, travadas por `skills-lock.json` (fonte `phaser.io`, well-known digests).

## Parâmetros de URL (tratados em `src/main.js`)

- `?vitrine=1` — abre o Álbum da Praia como overlay no boot.
- `?debug=1` — barra de debug, velocidade 2× e comandos `debugAddShells` / `debugSkipStage` (só funcionam quando `debugEnabled`).
- `#exercito=...` — modo somente visualização (`VIEW_SHARED`); payload inválido é descartado com `history.replaceState` + toast.
- `hashchange` é ignorado durante `BATTLE`; caso contrário recarrega a página (a menos que o álbum esteja aberto).

## Testes

- `tests/*.test.mjs` usam `node:test` (`describe`, `it`, `node:assert/strict`).
- Simulação é determinística: mesma entrada deve gerar mesmo `outcome`, `elapsedMs` e número de eventos — não introduza `Math.random()`/`Date.now()` no `sim.js`.
- Pastas com fixtures não existem; não há serviços externos nem snapshots.

## CI / deploy

- `.github/workflows/deploy.yml`: push em `master` → `npm ci` (Node 22) → `npm test` → `npm run balance` → `npm run build` → GitHub Pages (`dist/`). `workflow_dispatch` também disponível.
- `vite.config.js` define `base: '/defensores-castelo-areia/'` (subpath do GitHub Pages). Em dev o Vite serve na raiz.

## O que não existe neste repo (não inventar)

- Nenhum `CLAUDE.md`, `.cursor/rules`, `opencode.json`, linter, typecheck ou formatador.
- Nenhuma API, banco, autenticação, cookie ou analytics.
