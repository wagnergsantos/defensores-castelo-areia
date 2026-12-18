# Defensores do Castelo de Areia

* **Author:** wagnergsantos
* **Date:** 2026-12-12

> **Nota histórica:** este documento registra a especificação inicial consolidada da V1 (pré-implementação). O projeto evoluiu após a entrega da Etapa 1 (expansão para **10 fases** até o **Javali Rei**, renomeação para **Caranguejo Abissal**, deploy no **GitHub Pages**, `schemaVersion: 2` e assets de áudio/OG reais). Consulte [`README.md`](../../README.md), [`docs/guia-do-jogo.md`](../guia-do-jogo.md) e [`docs/designs/defensores-do-castelo-de-areia-design.md`](./defensores-do-castelo-de-areia-design.md) para o estado atual do código.

## Overview

**Defensores do Castelo de Areia** é um jogo web 2D no gênero *merge auto-battler*, com visual cartoon fofinho, criado por pai e filho. O jogador compra defensores com conchas, funde pares iguais no tabuleiro **4×6 (4×3 por equipe)**, aperta **Lutar** e assiste à batalha na praia ao longo de **5 fases**, culminando no chefão **Javali Colossal**. O projeto é independente (repositório próprio, sem ligação com o Animatch).

**Prioridades (nesta ordem):**
1. Ver as criaturas ganhando vida.
2. Entender a batalha.
3. Mostrar as criações aos amigos.

**Stack e distribuição:** Vite + **Phaser 4.3** (patch mais recente fixado no `package.json`, **somente na arena**, `Scale.FIT`, sem física) + interface em HTML/CSS, retrato 9:16 (centralizado no desktop com moldura de praia), hospedagem estática no Cloudflare Pages sem login, analytics ou cookies. Antes de escrever código, carregar as skills oficiais do Phaser (`github.com/phaserjs/skills`: `phaser4-core` e módulos de cenas, carregamento, tweens e entrada), proibindo APIs do Phaser 3.

## Analysis

Consolidação das 7 revisões paralelas Goldfish (`egm-design`, `egm-codebase-details`, `egm-zoom-out`, `egm-comprehension`, `egm-implementation-readiness`, `egm-structural`, `egm-inventive-catalyst`), atualizada com a especificação de referência da V1 e o complemento final de resolução do stress-test.

### 1. Arquitetura, layout e entrega em duas etapas

* **Phaser 4.3 só na arena + UI HTML/CSS:** elimina 3–5h de atrito de layout responsivo, HiDPI e hitboxes touch em canvas, aproveitando o fallback WebGL → Canvas da 4.3. CSS obrigatório no container: `touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none`, `height: 100dvh`, `env(safe-area-inset-*)`.
* **Ordem de entrega e prazo:** prazo flexível (intenção nas férias, sem sacrificar a qualidade da batalha por data). **Etapa 1 (obrigatória):** tabuleiro, compra, fusão, batalha, vitória/derrota, 5 fases fixas (já persistidas em `stageCompositions`), Recomeçar em 2 toques, salvamento e publicação (primeira versão jogável no Dia 1, sem importar `share.js`/`album.js`/`debugBar.js` nem exibir botões Álbum/Compartilhar). **Etapa 2:** álbum, compartilhamento, onboarding, sons, castelo em 3 estados, efeitos e fases variadas por nível de poder. Corte de contingência: remover Tatu-bola e manter Javali Colossal.
* **Tabuleiro 4×6 (4×3 por equipe, 12 casas por lado):** qualquer defensor pode ocupar qualquer casa do seu lado. Compra por 3 botões fixos (Siri, Gaivota, Lula; preço 10; início 40) coloca na primeira casa livre priorizando a linha do papel (Siri frente, Gaivota meio, Lula atrás). Drag com offset `-36` a `-48 px` no touch ou tap-to-select + tap-to-move/merge; pares fundíveis brilham; swap automático sobre diferente; nível máximo 3; venda devolve 50% do total investido.

### 2. Combate, simulação pura e ajustes do stress-test

* **Motor puro (`sim.js`):** sem Phaser, tick fixo ≤ 50 ms, determinístico. Alvo = inimigo vivo mais próximo (desempate: menor vida → menor id), mantido até cair. Todo ataque tem indicação visual de quem atacou quem. Timeout duro de derrota aos 45 s com inimigo vivo.
* **Separação com histerese:** movimento e separação de todas as unidades são calculados a partir de um snapshot das posições do início do tick; separação suave mínima de `0,6 casa` aplicada **apenas a unidades em movimento**; quem para para atacar só volta a andar se o alvo passar de `alcance + 0,2 casa` (elimina oscilação de unidades *ranged*).
* **Funções e inimigos (valores provisórios não testados em `units.js`/`stages.js`):**
  * **Defensores (Nv2 = 2,2×, Nv3 = 4,8× vida e dano; nomes e desenhos ainda podem mudar após validação com a criança):** Siri → Caranguejo-Aranha → Caranguejo Colossal (vermelho; `120 HP / 8 dano / 1,0 s / 0,8 alc / 1,2 vel`), Gaivota → Albatroz → Pássaro da Tempestade (branco e azul; `60 / 7 / 1,2 / 2,0 / 1,0`, voo apenas visual com sombra na areia e AoE raio `1,2 casa`: ventinho em espiral / redemoinho com areia / tornado com nuvens e raios), Lula → Polvo → Kraken (roxo; `50 / 13 / 1,2 / 5,0 / 0,8`).
  * **Inimigos:** Cobra Malandra (`50 / 6 / 0,8 / 0,8 / 2,0`), Árvore Malvada (`160 / 8 / 1,4 / 0,8 / 0,7`), Coruja Sombria (`70 / 9 / 1,2 / 3,0 / 1,2`, mira o defensor mais distante — se derrubar o Polvo cedo demais nos testes, reduzir dano de `9` para `7`), Tatu-bola (`120 / 10 / 1,2 / 0,8 / 1,0`, armadura `4` com piso `Math.max(1, dano - armadura)`).
  * **Javali Colossal (Fase 5 — recalibrado pós stress-test):** `2000 HP`, `60` dano normal (`1,5 s`, alcance `1,2`, vel `0,6`), sprite 2×, barra de vida no topo, **"Pisada"** (que levanta areia) no **1º ataque e depois a cada 3** (`40` de dano em área, raio `1,5 casa`). Meta de ajuste: luta de **15 a 25 s**, sempre abaixo de 45 s.
  * **Fases e tetos de conchas:** F1 (`2 Cobras`, teto 30), F2 (`3 Cobras, 1 Árvore`, teto 40), F3 (`2 Cobras, 1 Árvore, 2 Corujas`, teto 50), F4 (`2 Tatus, 2 Árvores, 2 Corujas`, teto 60), F5 (`Javali Colossal, 2 Cobras`, fim do jogo).
  * **Fases variadas por nível de poder (Etapa 1 fixo em save; Etapa 2 sorteio em `stageGenerator.js` — valores iniciais a calibrar no simulador):**
    * **Poder / máximo / posição (`Frente` = mais próxima dos defensores; coluna livre aleatória; se cheia, linha vizinha):** Cobra (`2 / máx 3 / Meio`), Coruja (`3 / máx 2 / Fundo`), Árvore (`4 / máx 2 / Frente`), Tatu-bola (`5 / máx 2 / Frente`).
    * **Alvos e soma aceita (margem de 10% inteira):** F1 (`4`, aceita `4`; Cobra, Árvore; obrig. nenhum), F2 (`10`, `9–11`; Cobra, Árvore; obrig. `1 Árvore`), F3 (`14`, `13–15`; Cobra, Árvore, Coruja; obrig. `1 Coruja`), F4 (`24`, `22–26`; todos comuns; obrig. `1 Tatu-bola`), F5 (`4` escolta, aceita `4`; Cobra, Árvore; obrig. `Javali Colossal` fixo fora da soma).
* **Simulador Node de 100 batalhas por fase:** como a simulação é determinística, o script **varia as formações** (unidades, níveis e posições dentro do orçamento de conchas de cada fase) em vez de repetir a mesma formação, além de avaliar **todas as composições possíveis** de cada fase contra várias formações e apontar as que fogem das metas de vitória.
* **Castelo de Areia:** apenas visual em 3 estados (inteiro → rachado na metade do time caída → desmoronado na derrota).

### 3. Economia, salvamento cirúrgico e vitrine segura

* **Regra de derrota (`saldo < 10 → completar até 10`):** mantida **sem limite por fase de propósito**. Um limite poderia travar uma criança de 8 anos (ferindo o critério "nunca ficar sem poder continuar"), e o ganho é lento (1 unidade por derrota) e limitado pelas 12 casas e pelo nível 3. O time sempre volta à formação anterior com vida cheia; cada inimigo paga conchas só na 1ª vez que cai, até o teto da fase.
* **Salvamento e recuperação cirúrgica:** `localStorage` com `try/catch` e reserva em memória via interface síncrona `load/save`, gravando `{ schemaVersion: 1, updatedAt, campaignSeed, unlockedStage, board, shells, paidKills, stageCompositions, discoveredUnits, muted }` ao entrar em `PREP` e após compra, venda, fusão ou movimento. As 5 fases são geradas uma vez no início da campanha a partir de uma semente em módulo puro (sem Phaser), preservadas em derrota ou recarga, e regeneradas só no **Recomeçar** (com nova semente e `paidKills` zerado). O teto de conchas divide-se em inteiros proporcionais ao poder (sobra para o mais forte). No `load()`, validar cada campo (`schemaVersion`, fase, semente, `stageCompositions` substituindo fase inválida pela composição fixa, conchas, casas, ids, níveis e `paidKills`), descartar **apenas** o item com problema, preservar `unlockedStage` e, se não sobrar nenhuma unidade por corrupção descartada, completar `shells` até `40`.
* **Vitrine, privacidade e assets:** Álbum da Praia (`?vitrine=1`, frase engraçada por criatura), `#exercito=...` em modo visualização com botão "Jogar" (validação rígida de tamanho, máx. 12 unidades, ids conhecidos, níveis 1–3, sem repetição de casas; nunca sobrescreve o save de quem abriu), Open Graph, créditos só com primeiro nome/apelido da criança, onboarding sem texto na Fase 1 (mãozinha), Recomeçar em 2 toques (já na Etapa 1), `?debug=1` (+conchas, pular fase, `2×`), WebP transparente (`256×256` comuns, `512×512` chefe/castelo, build < 3 MB), tweens procedurais e 4–5 SFX com botão de mudo.

### 4. Contradições inventivas resolvidas (TRIZ / IFR)

| Contradição | Padrão | Solução fechada na V1 | Ideal Final Result |
| :--- | :--- | :--- | :--- |
| Mostrar exército pelo link vs. zero backend | **Inversion** | Álbum da Praia (`?vitrine=1`) + `#exercito=...` em modo visualização validado sem sobrescrever save. | O link estático exibe o castelo do filho sem servidor. |
| Fantasia da Coruja Sombria vs. corte de imunidade aérea | **Inversion** | Coruja mira o defensor mais distante (retaguarda) no mesmo seletor de alvo. | 4 inimigos distintos sem subsistema de voo. |
| 1 WebP estático por criatura vs. criaturas vivas | **Dynamics** | Tweens Phaser 4.3, escala `0,85 / 1,0 / 1,25`, estrelas, indicação visual de ataque. | Arte IA consistente com leitura clara em combate. |
| Chefe Javali Colossal marcante vs. escopo enxuto | **Reuse** | Sprite 2× + barra no topo + Pisada que levanta areia (`40` dano, raio `1,5`) no 1º ataque e a cada 3 usando o mesmo sistema de AoE. | Clímax de 15–25 s na Fase 5 reutilizando o mesmo código. |
| Balancear determinístico sem testar tudo na mão | **Extraction** | `sim.js` puro + `units.js`/`stages.js` + script Node variando 100 formações por fase + `?debug=1`. | Balanceamento validado em segundos antes do polimento. |

## Goals vs. Non-Goals

* **In-Scope Goals (V1):**
  * **Etapa 1 (obrigatória):** Vite + Phaser 4.3 (skills `phaser4-core`) na arena + UI HTML/CSS em retrato 9:16; grid 4×6 (4×3 por equipe); 3 famílias × 3 níveis lineares (receitas em tabela para V2); 4 inimigos comuns + Javali Colossal (2000 HP, 60 dano, Pisada 40 dano / raio 1,5 no 1º e a cada 3 ataques); simulação pura `sim.js` com movimento/separação calculados a partir das posições do início do tick e histerese `alcance + 0,2`; 5 fases fixas já persistidas em `stageCompositions`; economia com top-up até 10 na derrota sem limite; Recomeçar em 2 toques; sem importar `share.js`/`album.js`/`debugBar.js` e sem botões Álbum/Compartilhar; save completo com validação cirúrgica e recuperação até 40 conchas; script Node variando 100 formações; publicação no Cloudflare Pages no Dia 1.
  * **Etapa 2:** fases variadas por nível de poder (sorteio com semente em módulo puro + avaliação exaustiva no simulador), Álbum da Praia (`?vitrine=1`), `#exercito=...` somente visualização + validação, botões Álbum e Compartilhar, Open Graph, onboarding sem texto, 4–5 SFX + mudo, castelo em 3 estados, créditos com primeiro nome/apelido e `?debug=1`.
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
* **Javali Colossal com 900 HP / 25 dano / Pisada só no 3º ataque:** Rejeitado após stress-test numérico — poderia cair antes da 1ª Pisada; ajustado para 2000 HP, 60 dano e Pisada no 1º ataque + a cada 3 (40 dano, raio 1,5).
* **Plataforma / Tower Defense em tempo real / Visual Minecraft 3D / 4 elementos e fusão cruzada na V1 / Grid 4×8 e paisagem / 4 faixas / Castelo com HP / Godot Web / KAPLAY / Supabase na V1:** Rejeitados ou adiados para V2 por escopo, ergonomia mobile ou risco de direitos autorais/LGPD infantil.

## Key Decisions & Staging for Next Steps

Todas as decisões arquiteturais, mecânicas, de dados e de critérios de aceite da V1 estão fechadas sem pontas soltas para entrada direta no `/egm-draft` ou início da validação no papel:

1. **Referência única:** Phaser 4.3 (skills `phaser4-core`) só na arena + UI HTML/CSS, retrato 9:16, grid 4×6, Cloudflare Pages estático.
2. **Simulação e balanceamento:** `sim.js` puro determinístico, separação apenas em movimento com histerese `alcance + 0,2`, `units.js`/`stages.js` com Javali Colossal 2000 HP (meta 15–25 s), knob de fallback da Coruja (`9 → 7`), script Node variando 100 formações por fase.
3. **Economia e save:** top-up `saldo < 10 → 10` na derrota sem limite por fase; save completo validado campo a campo preservando `unlockedStage` e completando até 40 conchas se restarem 0 unidades.
4. **Vitrine e privacidade:** Álbum da Praia (`?vitrine=1`), `#exercito=...` somente visualização + validação rígida, créditos só com primeiro nome/apelido.
5. **Antes do código (validação no papel) e diretrizes visuais:** checar preço/recompensas, força por nível, Coruja vs. Polvo, Gaivota AoE e coletar 1 frase engraçada por criatura; nos sprites, manter cor e rosto contínuos nos 3 níveis, Caranguejo com pernas recolhidas sem castelo nas costas nem aparência de aranha, Albatroz com silhueta própria, Kraken simpático e nenhum sprite cobrindo casa vizinha em tela pequena (nomes e desenhos sujeitos à validação com a criança).