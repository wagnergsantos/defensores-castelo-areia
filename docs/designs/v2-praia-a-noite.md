# V2 — Praia à Noite (Planejamento Inicial)

* **Status:** Ideia inicial registrada após fechamento da V1 (a detalhar com `/grill-me` / `/plan` na próxima sessão).
* **Base técnica preparada na V1:** catálogo único de criaturas (`DEFENDER_CATALOG` e `ENEMY_CATALOG`) em [`src/data/units.js`](../../src/data/units.js) com `world`, `targeting`, `attackFx` e `generator` declarativos, eliminando duplicações em `stages.js`, `album.js`, `BootScene.js`, `debugBar.js`, `sim.js` e `attackEffects.js`.

---

## Conceito Central: 2 Capítulos (Praia de Dia → Praia à Noite)

Dividir a campanha e o universo do jogo em dois cenários distintos:

### Capítulo 1 — Praia de Dia (V1 refinada)
- **Cenário:** praia ensolarada atual (`praia-bg.webp`).
- **Vilões diurnos:** manter os arquétipos e estatísticas já calibradas da V1, porém substituindo vilões tipicamente noturnos (como `Coruja Sombria` — e eventualmente o `Javali Rei`, a decidir com as crianças) por novos vilões diurnos com novas sprites, nomes, falas e `attackFx` equivalentes (herdando os mesmos `stats`, `targeting` e `generator` já balanceados).
- **Exemplos de substitutos diurnos:**
  - Slot de *ranged na retaguarda* (`targeting: 'farthest'`): ex. macaco/papagaio/tucano travesso da praia/mata.
  - Chefe final do Capítulo 1: `Javali Colossal` (ou mantendo progressão até um chefe diurno dedicado).

### Capítulo 2 — Praia à Noite (Novo capítulo V2)
- **Cenário:** nova arte de fundo noturna (luar na praia, mar escuro, tochas ou fogueira perto do castelo) + variação de trilha/ambiente.
- **Retorno dos vilões noturnos (`world: 'night'`):**
  - `Coruja Sombria`, `Javali Rei` e novos vilões noturnos entram aqui com **estatísticas evoluídas** (mais HP/dano, habilidades novas ou versões sombrias).
  - Candidatos já citados no design original: **Minhoca Gigante** e **Árvore Ancestral**.

---

## Outras Ideias Candidatas para V2

1. **Fusão cruzada entre famílias (`src/data/recipes.js`):** combinar `siri`, `gaivota` e `polvo` em defensores híbridos surpresa (estrutura de `MERGE_RECIPES` já preparada na V1).
2. **Desafiar exército compartilhado (`#exercito=...`):** além de visualizar o time do amigo no modal, permitir enfrentar aquela formação na arena.
3. **Modo Infinito:** ondas crescentes após fechar os capítulos, com recorde local no `storage.js`.
4. **Seletor de capítulo / fase:** navegar entre Praia de Dia e Praia à Noite após desbloquear.

---

## Próximos Passos (quando iniciar a V2)

1. Decidir com as crianças quais vilões atuais são exclusivamente noturnos e quais novos vilões diurnos entram na Praia de Dia.
2. Rodar `/grill-me` para fechar escopo, curva de progressão/economia entre Capítulo 1 e Capítulo 2, e save (`schemaVersion: 3`).
3. Adicionar as novas entradas no `ENEMY_CATALOG` / `DEFENDER_CATALOG` (e novos `attackFx` em `attackEffects.js` se necessário) e validar no `scripts/balance.mjs`.
