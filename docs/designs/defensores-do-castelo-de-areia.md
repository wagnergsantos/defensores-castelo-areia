# Defensores do Castelo de Areia

* **Author:** wagnergsantos
* **Date:** 2026-12-12

## Overview

**Defensores do Castelo de Areia** é um jogo web 2D no gênero *merge auto-battler*, com visual cartoon fofinho, criado por pai e filho. O jogador compra defensores com conchas, funde pares iguais no tabuleiro **4×6 (4×3 por equipe)**, aperta **Lutar** e assiste à batalha na praia ao longo de **5 fases**, culminando no chefão **Tubarão Gigante**. O projeto é independente (repositório próprio, sem ligação com o Animatch).

**Prioridades (nesta ordem):**
1. Ver as criaturas ganhando vida.
2. Entender a batalha.
3. Mostrar as criações aos amigos.

**Stack e distribuição:** Vite + **Phaser 4.3** (patch mais recente fixado no `package.json`, **somente na arena**, `Scale.FIT`, sem física) + interface em HTML/CSS, retrato 9:16 (centralizado no desktop com moldura de praia), hospedagem estática no Cloudflare Pages sem login, analytics ou cookies. Antes de escrever código, carregar as skills oficiais do Phaser (`github.com/phaserjs/skills`: `phaser4-core` e módulos de cenas, carregamento, tweens e entrada), proibindo APIs do Phaser 3.

## Analysis

Consolidação das 7 revisões paralelas Goldfish (`egm-design`, `egm-codebase-details`, `egm-zoom-out`, `egm-comprehension`, `egm-implementation-readiness`, `egm-structural`, `egm-inventive-catalyst`), atualizada com a especificação de referência da V1 e o complemento final de resolução do stress-test.

### 1. Arquitetura, layout e entrega em duas etapas

* **Phaser 4.3 só na arena + UI HTML/CSS:** elimina 3–5h de atrito de layout responsivo, HiDPI e hitboxes touch em canvas, aproveitando o fallback WebGL → Canvas da 4.3. CSS obrigatório no container: `touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none`, `height: 100dvh`, `env(safe-area-inset-*)`.
* **Ordem de entrega e prazo:** prazo flexível (intenção nas férias, sem sacrificar a qualidade da batalha por data). **Etapa 1 (obrigatória):** tabuleiro, compra, fusão, batalha, vitória/derrota, 5 fases, salvamento e publicação (primeira versão jogável no Dia 1). **Etapa 2:** álbum, compartilhamento, onboarding, sons, castelo em 3 estados e efeitos. Corte de contingência: remover Tatu-bola e manter Tubarão.
* **Tabuleiro 4×6 (4×3 por equipe, 12 casas por lado):** qualquer defensor pode ocupar qualquer casa do seu lado. Compra por 3 botões fixos (Siri, Filhote de Gaivota, Brotinho; preço 10; início 40) coloca na primeira casa livre priorizando a linha do papel (Siri frente, Gaivota meio, Brotinho atrás). Drag com offset `-36` a `-48 px` no touch ou tap-to-select + tap-to-move/merge; pares fundíveis brilham; swap automático sobre diferente; nível máximo 3; venda devolve 50% do total investido.

### 2. Combate, simulação pura e ajustes do stress-test

* **Motor puro (`sim.js`):** sem Phaser, tick fixo ≤ 50 ms, determinístico. Alvo = inimigo vivo mais próximo (desempate: menor vida → menor id), mantido até cair. Todo ataque tem indicação visual de quem atacou quem. Timeout duro de derrota aos 45 s com inimigo vivo.
* **Separação com histerese:** separação suave mínima de `0,6 casa` aplicada **apenas a unidades em movimento**; quem para para atacar só volta a andar se o alvo passar de `alcance + 0,2 casa` (elimina oscilação de unidades *ranged*).
* **Funções e inimigos (valores provisórios não testados em `units.js`/`stages.js`):**
  * **Defensores (Nv2 = 2,2×, Nv3 = 4,8× vida e dano):** Siri (`120 HP / 8 dano / 1,0 s / 0,8 alc / 1,2 vel`), Filhote de Gaivota (`60 / 7 / 1,2 / 2,0 / 1,0`, AoE raio `1,2 casa` com anel no chão), Brotinho (`50 / 13 / 1,2 / 5,0 / 0,8`).
  * **Inimigos:** Cobra Malandra (`50 / 6 / 0,8 / 0,8 / 2,0`), Árvore Malvada (`160 / 8 / 1,4 / 0,8 / 0,7`), Coruja Sombria (`70 / 9 / 1,2 / 3,0 / 1,2`, mira o defensor mais distante — se derrubar o Cacto cedo demais nos testes, reduzir dano de `9` para `7`), Tatu-bola (`120 / 10 / 1,2 / 0,8 / 1,0`, armadura `4` com piso `Math.max(1, dano - armadura)`).
  * **Tubarão Gigante (Fase 5 — recalibrado pós stress-test):** `2000 HP`, `60` dano normal (`1,5 s`, alcance `1,2`, vel `0,6`), sprite 2×, barra de vida no topo, **"Onda de Mordida"** no **1º ataque e depois a cada 3** (`40` de dano em área, raio `1,5 casa`). Meta de ajuste: luta de **15 a 25 s**, sempre abaixo de 45 s.
  * **Fases e tetos de conchas:** F1 (`2 Cobras`, teto 30), F2 (`3 Cobras, 1 Árvore`, teto 40), F3 (`2 Cobras, 1 Árvore, 2 Corujas`, teto 50), F4 (`2 Tatus, 2 Árvores, 2 Corujas`, teto 60), F5 (`Tubarão, 2 Cobras`, fim do jogo).
* **Simulador Node de 100 batalhas por fase:** como a simulação é determinística, o script **varia as formações** (unidades, níveis e posições dentro do orçamento de conchas de cada fase) em vez de repetir a mesma formação.
* **Castelo de Areia:** apenas visual em 3 estados (inteiro → rachado na metade do time caída → desmoronado na derrota).

### 3. Economia, salvamento cirúrgico e vitrine segura

* **Regra de derrota (`saldo < 10 → completar até 10`):** mantida **sem limite por fase de propósito**. Um limite poderia travar uma criança de 8 anos (ferindo o critério "nunca ficar sem poder continuar"), e o ganho é lento (1 unidade por derrota) e limitado pelas 12 casas e pelo nível 3. O time sempre volta à formação anterior com vida cheia; cada inimigo paga conchas só na 1ª vez que cai, até o teto da fase.
* **Salvamento e recuperação cirúrgica:** `localStorage` com `try/catch` e reserva em memória via interface `async load/save`, gravando `{ schemaVersion: 1, updatedAt, unlockedStage, board, shells, paidKills, discoveredUnits, muted }` ao entrar em `PREP` e após compra, venda, fusão ou movimento. No `load()`, validar cada campo (`schemaVersion`, fase, conchas, casas, ids, níveis e `paidKills`), descartar **apenas** o item com problema, preservar `unlockedStage` e, se não sobrar nenhuma unidade, completar `shells` até `40`.
* **Vitrine, privacidade e assets:** Álbum da Praia (`?vitrine=1`, frase engraçada por criatura), `#exercito=...` em modo visualização com botão "Jogar" (validação rígida de tamanho, máx. 12 unidades, ids conhecidos, níveis 1–3, sem repetição de casas; nunca sobrescreve o save de quem abriu), Open Graph, créditos só com primeiro nome/apelido da criança, onboarding sem texto na Fase 1 (mãozinha), Recomeçar em 2 toques, `?debug=1` (+conchas, pular fase, `2×`), WebP transparente (`256×256` comuns, `512×512` chefe/castelo, build < 3 MB), tweens procedurais e 4–5 SFX com botão de mudo.

### 4. Contradições inventivas resolvidas (TRIZ / IFR)

| Contradição | Padrão | Solução fechada na V1 | Ideal Final Result |
| :--- | :--- | :--- | :--- |
| Mostrar exército pelo link vs. zero backend | **Inversion** | Álbum da Praia (`?vitrine=1`) + `#exercito=...` em modo visualização validado sem sobrescrever save. | O link estático exibe o castelo do filho sem servidor. |
| Fantasia da Coruja Sombria vs. corte de imunidade aérea | **Inversion** | Coruja mira o defensor mais distante (retaguarda) no mesmo seletor de alvo. | 4 inimigos distintos sem subsistema de voo. |
| 1 WebP estático por criatura vs. criaturas vivas | **Dynamics** | Tweens Phaser 4.3, escala `0,85 / 1,0 / 1,25`, estrelas, indicação visual de ataque. | Arte IA consistente com leitura clara em combate. |
| Chefe Tubarão marcante vs. escopo enxuto | **Reuse** | Sprite 2× + barra no topo + Onda de Mordida (`40` dano, raio `1,5`) no 1º ataque e a cada 3 usando o AoE da Gaivota. | Clímax de 15–25 s na Fase 5 reutilizando o mesmo código. |
| Balancear determinístico sem testar tudo na mão | **Extraction** | `sim.js` puro + `units.js`/`stages.js` + script Node variando 100 formações por fase + `?debug=1`. | Balanceamento validado em segundos antes do polimento. |

## Goals vs. Non-Goals

* **In-Scope Goals (V1):**
  * **Etapa 1 (obrigatória):** Vite + Phaser 4.3 (skills `phaser4-core`) na arena + UI HTML/CSS em retrato 9:16; grid 4×6 (4×3 por equipe); 3 famílias × 3 níveis lineares (receitas em tabela para V2); 4 inimigos comuns + Tubarão Gigante (2000 HP, 60 dano, Onda de Mordida 40 dano / raio 1,5 no 1º e a cada 3 ataques); simulação pura `sim.js` com separação em movimento + histerese `alcance + 0,2`; 5 fases; economia com top-up até 10 na derrota sem limite; save completo com validação cirúrgica e recuperação até 40 conchas; script Node variando 100 formações; publicação no Cloudflare Pages no Dia 1.
  * **Etapa 2:** Álbum da Praia (`?vitrine=1`), `#exercito=...` somente visualização + validação, Open Graph, onboarding sem texto, 4–5 SFX + mudo, castelo em 3 estados, créditos com primeiro nome/apelido, Recomeçar em 2 toques e `?debug=1`.
  * **Critérios de aceite:** jogável em Android e iPhone via link do WhatsApp; recarregar mantém fase, time e conchas; nenhuma situação trava o jogador; script Node roda 100 formações variadas por fase; link inválido não quebra o jogo.

* **Out-of-Scope Non-Goals (V1):**
  * Fusão entre famílias diferentes (V2), fases 6+, Minhoca Gigante, Árvore Ancestral.
  * Grid 4×8, modo paisagem, combate em 4 faixas, castelo como entidade com HP.
  * Contas, login, backend/Supabase, analytics, cookies, anúncios.
  * 3D, spritesheets por IA, pathfinding A\*, imunidades de voo/escavação, APIs do Phaser 3 e integração com o repositório Animatch.

## Alternatives Weighed

* **Phaser 3:** Substituído por **Phaser 4.3** (com skills `phaserjs/skills` / `phaser4-core`) para usar a linha atual com fallback WebGL → Canvas.
* **Phaser full-canvas / HTML+CSS sem Phaser:** Rejeitados pelo autor em favor do híbrido (Phaser 4.3 na arena + UI HTML/CSS).
* **Save apenas macro (sem `board`/`shells`):** Substituído por save completo com validação cirúrgica para atender ao critério de recarregar a página mantendo fase, time e conchas.
* **Limite de 2–3 recargas no `saldo < 10` após derrota:** Rejeitado pelo autor — poderia travar a criança; mantido sem limite, limitado pelas 12 casas e nível 3.
* **Tubarão com 900 HP / 25 dano / Onda só no 3º ataque:** Rejeitado após stress-test numérico — poderia cair antes da 1ª Onda; ajustado para 2000 HP, 60 dano e Onda no 1º ataque + a cada 3 (40 dano, raio 1,5).
* **Plataforma / Tower Defense em tempo real / Visual Minecraft 3D / 4 elementos e fusão cruzada na V1 / Grid 4×8 e paisagem / 4 faixas / Castelo com HP / Godot Web / KAPLAY / Supabase na V1:** Rejeitados ou adiados para V2 por escopo, ergonomia mobile ou risco de direitos autorais/LGPD infantil.

## Key Decisions & Staging for Next Steps

Todas as decisões arquiteturais, mecânicas, de dados e de critérios de aceite da V1 estão fechadas sem pontas soltas para entrada direta no `/egm-draft` ou início da validação no papel:

1. **Referência única:** Phaser 4.3 (skills `phaser4-core`) só na arena + UI HTML/CSS, retrato 9:16, grid 4×6, Cloudflare Pages estático.
2. **Simulação e balanceamento:** `sim.js` puro determinístico, separação apenas em movimento com histerese `alcance + 0,2`, `units.js`/`stages.js` com Tubarão 2000 HP (meta 15–25 s), knob de fallback da Coruja (`9 → 7`), script Node variando 100 formações por fase.
3. **Economia e save:** top-up `saldo < 10 → 10` na derrota sem limite por fase; save completo validado campo a campo preservando `unlockedStage` e completando até 40 conchas se restarem 0 unidades.
4. **Vitrine e privacidade:** Álbum da Praia (`?vitrine=1`), `#exercito=...` somente visualização + validação rígida, créditos só com primeiro nome/apelido.
5. **Antes do código (validação no papel):** checar preço/recompensas, força por nível, Coruja vs. Cacto, Gaivota AoE e coletar 1 frase engraçada por criatura.