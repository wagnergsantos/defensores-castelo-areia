# Defensores do Castelo de Areia

*   **Author:** wagnergsantos
*   **Status:** Proposed
*   **Date:** 2026-12-12

--------------------------------------------------------------------------------

## Overview

**Defensores do Castelo de Areia** é um jogo web 2D do gênero *merge auto-battler* com visual cartoon fofinho, criado por pai e filho e distribuído como aplicação estática em retrato 9:16 (centralizado com moldura de praia em telas desktop). O jogador gasta conchas para recrutar defensores, combina pares idênticos em um tabuleiro **4×6** (4×3 por equipe) para evoluí-los até o nível 3, aciona **Lutar** e acompanha a batalha automática na praia ao longo de **5 fases**, culminando no chefão **Tubarão Gigante**.

O projeto é independente (repositório próprio, sem ligação com o Animatch) e prioriza três objetivos de produto, nesta ordem estrita:

1. Ver as criaturas criadas pela criança ganhando vida na arena.
2. Permitir leitura clara do que acontece durante a batalha.
3. Permitir mostrar as criações e o exército montado para amigos por link estático.

O prazo é flexível: a intenção é concluir nas férias, sem obrigatoriedade de data nem sacrifício da qualidade da batalha. A entrega segue duas etapas: **Etapa 1** fecha o núcleo jogável completo e publicável no Cloudflare Pages (compra, fusão, simulação determinística de combate, 5 fases, salvamento local e validador de balanceamento); **Etapa 2** adiciona vitrine, compartilhamento, onboarding sem texto, áudio, estados visuais do castelo e modo de depuração.

## The Problem

Criar um primeiro jogo junto com uma criança e compartilhá-lo com amigos via WhatsApp esbarra em quatro atritos concretos:

1. **Barreira de acesso e privacidade infantil:** exigir cadastro, login, backend ou coleta de dados (analytics/cookies) aumenta a complexidade operacional e traz riscos legais e de privacidade para público infantil.
2. **Frustração por bloqueio de progresso (soft-lock):** em *auto-battlers* tradicionais, ficar sem moedas após uma derrota ou perder o progresso ao recarregar a aba do navegador trava o jogador e encerra a sessão.
3. **Combate ilegível em telas pequenas:** sem separação visual entre quem ataca quem, sem escala clara por nível e com controles mal adaptados a toque vertical, a criança não entende por que venceu ou perdeu.
4. **Conflito entre escopo enxuto e impacto visual:** criar spritesheets animados à mão ou infraestrutura de servidor para compartilhar exércitos estoura o prazo e impede ter uma versão jogável cedo.

**Proposta:** construir um jogo 100% estático (Vite + Phaser 4.3 restrito à arena + UI em HTML/CSS), com simulação pura separada da camada visual para validar balanceamento antes do polimento, economia sem beco sem saída, persistência local com recuperação seletiva de dados e vitrine/compartilhamento por parâmetros de URL sem servidor.

## Goals

### Etapa 1 (obrigatória — núcleo jogável publicável no Dia 1)

*   **Experiência mobile-first em retrato 9:16:** abrir e jogar em Android e iPhone a partir de um link de WhatsApp, sem scroll acidental, zoom indesejado ou necessidade de girar o aparelho; em desktop, centralizar a área 9:16 dentro de uma moldura de praia.
*   **Loop completo de preparação e fusão:** tabuleiro 4×6 (12 casas por equipe), compra de 3 famílias base (Siri, Filhote de Gaivota e Brotinho; custo `10` conchas; saldo inicial `40`), posicionamento prioritário por linha de papel, drag-and-drop com compensação para o dedo (`-36` a `-48 px`) e alternativa tap-to-select + tap-to-move/merge, destaque visual de pares fundíveis, swap automático sobre unidades diferentes, evolução linear até Nv3, botão **Lutar** desativado quando o tabuleiro está vazio e venda via botão contextual **Vender (+X)** ao selecionar uma unidade com um toque (sem arraste para vender; devolve 50% do total investido).
*   **Combate legível e determinístico:** simulação pura desacoplada do renderizador (tick fixo `<= 50 ms`), com indicação visual de todo ataque (quem atacou quem), separação suave apenas em movimento com histerese de alcance (`alcance + 0,2 casa`) e timeout de derrota aos `45 s` com inimigo vivo.
*   **Progressão em 5 fases até o chefe:** 4 inimigos comuns (Cobra Malandra, Árvore Malvada, Coruja Sombria mirando retaguarda, Tatu-bola com armadura) e chefe **Tubarão Gigante** na Fase 5 (`2000 HP` como valor inicial, calibrável entre `2000` e `4000` no simulador, `60` dano normal, Onda de Mordida no 1º ataque e a cada 3 causando `60` no alvo e `40` nos demais defensores a até `1,5 casa` do alvo, sem somar no alvo, apenas defensores, no mesmo tick), com duração-alvo de luta entre `15` e `25 s` com um exército típico da Fase 5 (mediana das formações geradas com o orçamento da fase; sempre `< 45 s`), encerrando em tela de campeão com opção de **Recomeçar** (e **Compartilhar** na Etapa 2). Corte de contingência permitido: remover Tatu-bola mantendo o Tubarão.
*   **Economia sem soft-lock e persistência confiável:** ao perder, o time retorna inteiro à formação pré-batalha e saldos `< 10` são completados para `10` sem limite de tentativas por fase; sempre que em `PREP` o tabuleiro estiver vazio e `shells < 10`, o saldo é completado para `10`; cada inimigo paga conchas apenas na primeira vez que cai até o teto da fase; o progresso (fase desbloqueada, conchas e `paidKills`) é salvo imediatamente no `BATTLE_END`, sem esperar a volta ao preparo; no `load()`, descartam-se apenas itens corrompidos, aplicando o complemento de `shells` até `40` **somente** quando o descarte de itens corrompidos deixar o tabuleiro vazio (um save válido com tabuleiro vazio não recebe esse complemento).
*   **Validação automatizada de balanceamento:** script Node executável fora do navegador simulando `100` formações variadas por fase dentro do orçamento de conchas esperado.
*   **Publicação estática enxuta:** deploy no Cloudflare Pages com build total `< 3 MB` usando WebP transparente (`256×256` comuns, `512×512` chefe/castelo).

### Etapa 2 (vitrine, compartilhamento e polimento)

*   **Álbum da Praia (`?vitrine=1`):** catálogo visual das criaturas descobertas com 1 frase engraçada por criatura.
*   **Compartilhamento seguro por URL (`#exercito=...`):** botão **Compartilhar** (no HUD e na Tela de Campeão, desativado com o tabuleiro vazio); abrir um link exibe o exército compartilhado em modo somente visualização com botão **Jogar** (que limpa `#exercito=` do endereço), sem nunca sobrescrever o save local; payloads inválidos ou manipulados falham com segurança sem quebrar a página.
*   **Acessibilidade infantil e acabamento:** onboarding sem texto na Fase 1 (indicação por mãozinha), 4–5 efeitos sonoros com botão de mudo persistido, castelo de areia visual em 3 estados (inteiro, rachado na metade do time caída, desmoronado na derrota), botão Recomeçar protegido em 2 toques, metadados Open Graph, créditos exibindo apenas primeiro nome/apelido da criança e modo `?debug=1` (+conchas, pular fase, velocidade `2×`).

## Non-Goals

*   **Mecânicas de V2:** fusão cruzada entre famílias diferentes (mantendo apenas estrutura de receitas em tabela para extensibilidade futura), fases 6+, Minhoca Gigante e Árvore Ancestral.
*   **Layouts e modos alternativos:** grid 4×8, modo paisagem, combate em 4 faixas fixas ou castelo como entidade atacável com pontos de vida.
*   **Infraestrutura de servidor e rastreamento:** contas de usuário, login, backend/Supabase, analytics, cookies ou anúncios.
*   **Escopo visual/técnico descartado:** gráficos 3D, spritesheets gerados por IA, pathfinding A*, subsistema de imunidades de voo ou escavação, uso de APIs do Phaser 3 e qualquer integração com o repositório Animatch.

## Open Questions

*   **OQ4 — Frases engraçadas do Álbum da Praia e apelido nos créditos:** textos finais das criaturas (Etapa 2) e primeiro nome/apelido exato da criança para o rodapé de créditos.

## Critical User Journeys (CUJs)

### CUJ 1: Recrutar, fundir e vencer uma fase no celular

*   **Given**: Jogador abre o link do jogo no celular em orientação retrato (9:16) pela primeira vez, na Fase 1, com `40` conchas e tabuleiro 4×3 aliado vazio.
*   **When**: Toca nos botões fixos de compra (Siri, Filhote de Gaivota ou Brotinho), vê pares iguais brilharem no tabuleiro, arrasta um defensor sobre seu par idêntico (ou toca em um e depois no outro) para fundir para Nv2 e pressiona **Lutar**.
*   **Then**: O estado de preparação é salvo no `localStorage`, a simulação roda em tempo real mostrando ataques claros entre aliados e inimigos, cada inimigo abatido pela primeira vez credita conchas até o teto da fase, a vitória desbloqueia a Fase 2 e grava imediatamente no `BATTLE_END` (fase desbloqueada, conchas e `paidKills`), retornando à preparação com o time preservado.

### CUJ 2: Derrota sem travamento e retomada após recarregar a página

*   **Given**: Jogador está na Fase 3 com `0` conchas e um time insuficiente para vencer a onda inimiga.
*   **When**: Inicia a batalha, perde (todos os defensores caem ou o tempo atinge `45 s` com inimigo vivo) e, em seguida, recarrega a aba do navegador (mesmo antes de sair da tela de resultado).
*   **Then**: O castelo entra no estado visual desmoronado na derrota e o estado pós-batalha (conchas com piso `10` e `paidKills` obtidos) é salvo imediatamente no `BATTLE_END`; ao voltar para `PREP` ou recarregar a página, o time inteiro reaparece na formação pré-batalha com vida cheia e saldo mínimo de `10` conchas (permitindo comprar ao menos 1 novo defensor).

### CUJ 3: Batalha contra o chefão Tubarão Gigante (Fase 5)

*   **Given**: Jogador desbloqueou a Fase 5 com um exército evoluído (Nv2/Nv3) distribuído no tabuleiro 4×3.
*   **When**: Pressiona **Lutar** contra o Tubarão Gigante e suas 2 Cobras acompanhantes.
*   **Then**: O Tubarão aparece com sprite `2×` e barra de vida fixa no topo da arena, executa **Onda de Mordida** (`60` no alvo e `40` nos demais defensores a até `1,5 casa` do alvo) no 1º ataque e depois a cada 3 ataques com leitura visual do alcance, e a luta resolve em ritmo dinâmico (meta de `15` a `25 s` com exército típico, sempre abaixo de `45 s`), exibindo a tela de campeão com comemoração e opções de **Recomeçar** (e **Compartilhar** na Etapa 2) quando todos os inimigos caem.

### CUJ 4: Abrir link compartilhado de exército (`#exercito=...`) e Álbum (`?vitrine=1`)

*   **Given**: Um amigo já tem progresso próprio salvo localmente e recebe pelo WhatsApp um link contendo `#exercito=...` (válido ou corrompido) ou `?vitrine=1`.
*   **When**: Abre o link no navegador móvel.
*   **Then**: Para `#exercito=...` válido, o jogo abre em modo somente visualização exibindo o exército compartilhado (máximo 12 unidades válidas, Nv1–3, casas sem repetição) e um botão **Jogar** que limpa `#exercito=` do endereço e retorna ao próprio jogo sem alterar o save local; para payload inválido, o jogo descarta a hash com aviso seguro e inicia normalmente; para `?vitrine=1`, abre o Álbum da Praia exibindo criaturas e frases sem exigir progresso prévio.

## Technical Plan (Architecture)

### 1. Arquitetura em camadas e fronteiras

A aplicação usa JavaScript puro (ES Modules, `"type": "module"`), Vite `^8.4.0` e Phaser `4.3.0` fixado no `package.json`, dividida em quatro camadas com dependência unidirecional (camadas internas não importam DOM nem Phaser):

```text
+-------------------------------------------------------------------+
|  UI Shell (HTML/CSS)                  Arena Renderer (Phaser 4.3) |
|  index.html, style.css                createArena, BootScene,     |
|  hud.js, album.js, debugBar.js        ArenaScene (Scale.FIT, SFX) |
+--------------------------+-----------------------+----------------+
                           | actions / subscribe   | actions / ticks
                           v                       v
+-------------------------------------------------------------------+
|  Core / Domain Layer (JS puro, sem DOM e sem Phaser)              |
|  store.js  ->  board.js  |  economy.js  |  sim.js                 |
|                storage.js (async)       |  share.js               |
+-------------------------------------+-----------------------------+
                                      | lê tabelas estáticas
                                      v
+-------------------------------------------------------------------+
|  Data Layer (tabelas de balanceamento e configuração)             |
|  units.js  |  stages.js  |  recipes.js                            |
+-------------------------------------------------------------------+
                 ^
                 | importa direto via ESM (sem navegador)
+-------------------------------------------------------------------+
|  CLI Balance Runner (Node.js)                                     |
|  scripts/balance.mjs (100 formações variadas por fase)            |
+-------------------------------------------------------------------+
```

*   **Data Layer:** tabelas puras de atributos provisórios (`units.js`), formações de fase (`stages.js`) e receitas de fusão (`recipes.js`).
*   **Core / Domain Layer:** toda regra de tabuleiro, fusão, economia, simulação de combate, validação cirúrgica de save e codec de URL. Reutilizado sem alteração pelo jogo no navegador e pelo simulador CLI em Node.
*   **Arena Renderer (Phaser 4.3):** restrito à área de combate (`<div id="arena-host">`), exibindo grid 4×6, sprites, tweens, indicadores de ataque, castelo em 3 estados, gestos de drag/tap no tabuleiro e SFX.
*   **UI Shell (HTML/CSS):** moldura de praia desktop, contêiner 9:16 retrato, HUD superior, loja inferior, telas de vitória/derrota, Álbum da Praia (`?vitrine=1`), banner de visualização compartilhada (`#exercito=...`) e barra `?debug=1`.

### 2. Máquina de estados e fluxo de dados (`store.js`)

O `GameStore` centraliza o estado da sessão e emite eventos para UI HTML e `ArenaScene`:

```text
                    +----(?vitrine=1 / botão Álbum)----> [ ALBUM (overlay) ]
                    |
[ BOOT ] --(hash válida)--> [ VIEW_SHARED ] --(botão Jogar)--> [ PREP ]
    |                                                            ^  |
    +--(sem hash / hash inválida)--------------------------------+  | (Lutar)
                                                                 |  v
                          [ RESULT ] <---(WIN / LOSS / 45s)--- [ BATTLE ]
                             |
                             +--(Continuar / Tentar novamente)---> [ PREP ]
```

*   **Persistência controlada:** `storage.save()` é chamado imediatamente ao terminar a batalha (`BATTLE_END` — gravando `unlockedStage`, `shells` e `paidKills` sem esperar a volta para `PREP`), ao entrar em `PREP` e após `buyUnit`, `moveOrMergeOrSwap`, `sellUnit`, `toggleMute` ou `resetProgress`. Cada defensor (`familyId:level`) é registrado em `discoveredUnits` no momento da compra ou da fusão. O estado `VIEW_SHARED` nunca aciona `storage.save()`.
*   **Progressão linear:** não há seletor de fase; joga-se sempre a fase desbloqueada atual (`unlockedStage`).
*   **Invariantes de `PREP` (tabuleiro vazio):** quando `board.length === 0`, o botão **Lutar** fica desativado e `startBattle` é bloqueado; sempre que em `PREP` o tabuleiro estiver vazio e `shells < 10`, `shells` é completado automaticamente para `10`.
*   **Snapshot pré-batalha:** ao acionar **Lutar**, o `store` preserva uma cópia imutável do `board` de `PREP`; ao terminar a batalha (vitória ou derrota), a formação aliada volta intacta com vida cheia. Ao vencer a Fase 5, o estado `RESULT` apresenta a **Tela de Campeão** (comemoração com botão **Recomeçar**, e botão **Compartilhar** na Etapa 2, desativado com tabuleiro vazio).

### 3. Modelo de dados canônico (`units.js`, `stages.js`, `recipes.js`)

#### Tabuleiro 4×6 e prioridade de compra

*   Grid lógico com `4` colunas (`col: 0..3`, esquerda → direita) e `6` linhas (`row: 0..5`, topo → base):
    *   Linhas `0..2`: lado inimigo (`12` casas).
    *   Linhas `3..5`: lado aliado (`12` casas, índice `cell = (row - 3) * 4 + col`, `0..11`):
        *   Linha `3` (`cells 0..3`): frente — prioridade de compra do `siri`.
        *   Linha `4` (`cells 4..7`): meio — prioridade de compra da `gaivota`.
        *   Linha `5` (`cells 8..11`): fundo — prioridade de compra do `brotinho`.
*   Qualquer defensor pode ser movido livremente para qualquer casa `0..11`. Ao comprar, busca-se a primeira casa livre na linha prioritária do papel; se cheia, usa-se a primeira casa livre restante em `0..11`. Se todas as 12 estiverem cheias, a compra é bloqueada.

#### Defensores, escalonamento e tabela de receitas

*   Unidades aliadas são identificadas pela chave estável `{ familyId, level }`, onde `familyId ∈ {'siri', 'gaivota', 'brotinho'}` e `level ∈ {1, 2, 3}`, com os nomes de exibição já fechados em `units.js`:

| `familyId` | Nível 1 | Nível 2 | Nível 3 |
| :--- | :--- | :--- | :--- |
| `siri` | Siri | Caranguejo | Rei Caranguejo |
| `gaivota` | Filhote de Gaivota | Gaivota | Gaivotão |
| `brotinho` | Brotinho | Cacto | Cacto-guerreiro |

*   Multiplicadores por nível (sobre HP e dano base, arredondados com `Math.round`): `Nv1 = 1,0×`, `Nv2 = 2,2×`, `Nv3 = 4,8×`.
*   Atributos base provisórios (`units.js`):

| `familyId` | Papel / linha | HP Nv1 | Dano Nv1 | Intervalo (s) | Alcance (casas) | Veloc. (casas/s) | Especial |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `siri` | Tanque (frente) | 120 | 8 | 1,0 | 0,8 | 1,2 | — |
| `gaivota` | Área (meio) | 60 | 7 | 1,2 | 2,0 | 1,0 | AoE raio `1,2 casa` no alvo (anel no chão) |
| `brotinho` | Atirador (fundo) | 50 | 13 | 1,2 | 5,0 | 0,8 | Projétil longo alcance |

*   **Economia de unidades:** compra fixa `10` conchas (saldo inicial `40`). Total investido por unidade: `Nv1 = 10`, `Nv2 = 20`, `Nv3 = 40`. Venda devolve `50%` do total investido (`5`, `10`, `20`).
*   **Tabela `recipes.js`:** mapeia `"${familyA}:${levelA}+${familyB}:${levelB}" -> { familyId, level }`. Na V1 contém as 6 fusões lineares (Nv1+Nv1→Nv2 e Nv2+Nv2→Nv3 de cada família). Arrastar/tocar sobre unidade sem receita correspondente realiza **swap** automático de casas.

#### Inimigos, chefe e fases com recompensa por slot nomeado (`stages.js`)

*   Atributos provisórios dos inimigos (`units.js`):

| `enemyId` | HP | Dano | Intervalo (s) | Alcance | Veloc. | Regra especial |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `cobra` | 50 | 6 | 0,8 | 0,8 | 2,0 | Rápida corpo-a-corpo |
| `arvore` | 160 | 8 | 1,4 | 0,8 | 0,7 | Tanque lento |
| `coruja` | 70 | 9 *(fallback: 7)* | 1,2 | 3,0 | 1,2 | Mira o defensor vivo **mais distante** |
| `tatu` | 120 | 10 | 1,2 | 0,8 | 1,0 | Armadura `4` (`Math.max(1, dano - 4)`) |
| `tubarao` | 2000 *(inicial; calibrar 2000–4000)* | 60 | 1,5 | 1,2 | 0,6 | Sprite `2×`, barra no topo; **Onda de Mordida** no 1º ataque e depois a cada 3 (`attackCount % 3 === 1`): `60` de dano no alvo e `40` nos demais defensores a até `1,5 casa` do alvo (sem somar no alvo; atinge apenas defensores, no mesmo tick) |

*   **Modelo de recompensas e formação inicial por fase (Opção 1 — posições `col`/`row` propostas para aprovação):** cada inimigo da fase possui um `slotId` estável, coordenadas iniciais no lado inimigo (`col: 0..3`, `row: 0..2`, sendo `row: 2` a linha de frente inimiga) e `reward` cuja soma iguala o teto da fase. Cada `slotId` paga apenas na primeira vez em que cai (`!paidKills.includes(slotId)`):

| Fase (teto) | `slotId` | `enemyId` | `col` | `row` | `reward` |
| :--- | :--- | :--- | :---: | :---: | :---: |
| Fase 1 (`30`) | `f1_cobra_1` | `cobra` | 1 | 2 | 15 |
| Fase 1 (`30`) | `f1_cobra_2` | `cobra` | 2 | 2 | 15 |
| Fase 2 (`40`) | `f2_arvore_1` | `arvore` | 1 | 2 | 16 |
| Fase 2 (`40`) | `f2_cobra_1` | `cobra` | 2 | 2 | 8 |
| Fase 2 (`40`) | `f2_cobra_2` | `cobra` | 0 | 1 | 8 |
| Fase 2 (`40`) | `f2_cobra_3` | `cobra` | 3 | 1 | 8 |
| Fase 3 (`50`) | `f3_cobra_1` | `cobra` | 0 | 2 | 6 |
| Fase 3 (`50`) | `f3_arvore_1` | `arvore` | 1 | 2 | 12 |
| Fase 3 (`50`) | `f3_cobra_2` | `cobra` | 2 | 2 | 6 |
| Fase 3 (`50`) | `f3_coruja_1` | `coruja` | 0 | 0 | 13 |
| Fase 3 (`50`) | `f3_coruja_2` | `coruja` | 3 | 0 | 13 |
| Fase 4 (`60`) | `f4_tatu_1` | `tatu` | 0 | 2 | 10 |
| Fase 4 (`60`) | `f4_arvore_1` | `arvore` | 1 | 2 | 10 |
| Fase 4 (`60`) | `f4_arvore_2` | `arvore` | 2 | 2 | 10 |
| Fase 4 (`60`) | `f4_tatu_2` | `tatu` | 3 | 2 | 10 |
| Fase 4 (`60`) | `f4_coruja_1` | `coruja` | 1 | 0 | 10 |
| Fase 4 (`60`) | `f4_coruja_2` | `coruja` | 2 | 0 | 10 |
| Fase 5 (`0`) | `f5_tubarao_1` | `tubarao` | 1 | 1 | 0 |
| Fase 5 (`0`) | `f5_cobra_1` | `cobra` | 0 | 2 | 0 |
| Fase 5 (`0`) | `f5_cobra_2` | `cobra` | 3 | 2 | 0 |

*(Corte de contingência na Fase 4: se Tatu-bola for removido, manter `f4_arvore_1`, `f4_arvore_2`, `f4_coruja_1` e `f4_coruja_2` nas mesmas coordenadas com `reward: 15` cada = `60`.)*

### 4. Motor de simulação determinística (`sim.js`) e balanceamento CLI

*   **Determinismo absoluto:** sem `Math.random()`, sem `Date.now()`, sem dependências de DOM ou Phaser. Passo fixo `TICK_MS = 50` (`dt = 0.05 s`) e limite duro `MAX_BATTLE_MS = 45000`.
*   **Coordenadas contínuas e IDs:** espaço `[0..4] × [0..6]` em unidades de casa; cada unidade nasce no centro `(col + 0.5, row + 0.5)` com `id` numérico atribuído em ordem fixa (casa por linha e coluna).
*   **Seleção de alvo (sticky):**
    *   Padrão: inimigo vivo de menor distância euclidiana; desempate `menor HP atual → menor id numérico`.
    *   `coruja`: defensor vivo de maior distância euclidiana; mesmo desempate `menor HP atual → menor id numérico`.
    *   O alvo só troca quando morre.
*   **Movimento, separação e histerese:**
    *   Cada unidade opera em estado `MOVING` ou `ATTACKING`.
    *   `MOVING → ATTACKING`: quando `dist(u, target) <= u.range`.
    *   `ATTACKING → MOVING`: apenas se o alvo morrer (e o próximo alvo estiver fora de alcance) ou se `dist(u, target) > u.range + 0.2` (histerese que impede oscilação de unidades à distância).
    *   Separação suave (raio mínimo `0,6 casa` entre unidades vivas) é aplicada **somente** às unidades em `MOVING`, somada ao vetor em direção ao alvo e limitada à caixa `[0.35, 3.65] × [0.35, 5.65]`, com desempate determinístico quando duas unidades ocupam o mesmo ponto (sem divisão por zero).
*   **Primeiro ataque e resolução simultânea de dano:** cada unidade inicia com `attackCooldownMs = 0`, executando seu primeiro ataque no mesmo tick em que entra em `ATTACKING` (assim que alcança o alvo), iniciando então a recarga de `attackIntervalMs`. Todos os ataques disparados no mesmo tick leem o estado vivo do início da fase de ataque e acumulam seus danos para aplicação simultânea antes de processar mortes.
*   **Contrato de passo (`stepBattle(simState)`):** avança 1 tick (`50 ms`) e retorna um array de eventos determinísticos (`ATTACK`, `AOE`, `DAMAGE`, `KILL`, `CASTLE_STATE`, `BATTLE_END`) consumidos diretamente pelo `ArenaScene` para animações/SFX e ignorados ou agregados pelo runner Node.
*   **Condição de fim, empate e economia pós-batalha:**
    *   Todos os inimigos mortos **e** ao menos `1` defensor vivo → `WIN` (desbloqueia `Math.min(5, unlockedStage + 1)`).
    *   Todos os defensores mortos (inclusive empate quando os dois lados caem no mesmo tick) ou `elapsedMs >= 45000` com inimigo vivo → `LOSS`; `shells` é ajustado para `Math.max(shells, 10)` sem limite de vezes por fase.
    *   O resultado (`unlockedStage`, `shells`, `paidKills`) é persistido imediatamente no `BATTLE_END`.
*   **Runner Node (`scripts/balance.mjs`):** importa `sim.js`, `units.js`, `stages.js` e `board.js`; para cada fase `1..5`, gera `100` formações distintas dentro do orçamento esperado da fase (`40 / 70 / 110 / 160 / 220` conchas) usando PRNG seeded determinístico (Mulberry32), variando famílias, níveis de fusão e posições, e imprime taxa de vitória (meta: `> 80%` na Fase 1 e entre `40%` e `60%` na Fase 5), duração mín/média/máx, timeouts, sobrevivência da retaguarda contra Coruja na F3 e contagem de Ondas de Mordida + tempo da luta na Fase 5 — suportando varredura da vida inicial do Tubarão entre `2000` e `4000 HP` até atingir `15–25 s` com um exército típico da Fase 5 (mediana das formações geradas com o orçamento da fase; sempre `< 45 s`).

### 5. Camada de renderização da arena (Phaser 4.3)

Todas as integrações seguem as regras do `phaser4-core` (Phaser `4.3.0`), proibindo APIs removidas do Phaser 3 (`preFX`, `postFX`, `setPipeline`, `setTintFill`, `Phaser.Geom.Point`, `Math.PI2`, `tweens.timeline`):

*   **Configuração do `Phaser.Game` (`createArena.js`):**
    *   `type: Phaser.AUTO` (WebGL com fallback automático para Canvas na 4.3).
    *   `physics` omitido (sem motor de física).
    *   `scale: { parent: 'arena-host', mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 840 }` — a resolução lógica maior que o tamanho CSS em celulares entrega renderização nítida em telas HiDPI 2×/3× sem `resolution` (removido no v4). O `#arena-host` não recebe padding CSS nem override de tamanho no `<canvas>`.
    *   `input: { activePointers: 1, keyboard: false, gamepad: false }`, `disableContextMenu: true`.
    *   Destruição limpa em HMR do Vite (`import.meta.hot.dispose(() => game.destroy(true))`).
*   **Cenas (`BootScene` → `ArenaScene`):**
    *   `BootScene` carrega as 9 imagens WebP de defensores (1 por evolução), 5 inimigos, 3 estados do Castelo, fundo da praia e 5 SFX em `.mp3`/`.m4a` (compatível com Safari iOS). Sem depender apenas de `Phaser.Loader.Events.FILE_LOAD_ERROR`, verifica em `create()` se cada textura esperada existe (`!this.textures.exists(key)`) e gera uma textura provisória em memória via `Graphics.generateTexture()` para qualquer imagem ausente.
    *   `ArenaScene` renderiza fundo da praia, grid 4×6, Castelo de Areia na borda inferior (3 estados visuais: `intact`, `cracked` quando aliados vivos `<= 50%`, `collapsed` na derrota) e os sprites das unidades (`Nv1 = 0,85×`, `Nv2 = 1,0×`, `Nv3 = 1,25×` + indicador de estrelas; `Tubarão = 2,0×`).
*   **Entrada de preparação (`PREP`):**
    *   `this.input.dragDistanceThreshold = 8` distingue toque curto (tap-to-select + tap-to-move/merge) de arraste (`Phaser.Input.Events.GAMEOBJECT_DRAG_*`).
    *   Durante drag por toque (`pointer.wasTouch`), o sprite segue o dedo com deslocamento vertical `-42 px` (faixa `-36` a `-48 px` definida no brief).
    *   Destaque de pares fundíveis: quando `this.renderer.type === Phaser.WEBGL`, usa `enableFilters()` + `filters.internal.addGlow()`; em fallback Canvas, desenha anel dourado pulsante com `this.add.circle` + `this.tweens.add`.
*   **Feedback visual de combate (`BATTLE`):**
    *   Loop de `update(time, delta)` avança o acumulador de `sim.js` em passos fixos de `50 ms` multiplicados por `speedMultiplier` (`1` ou `2` em `?debug=1`), sincronizando também `this.tweens.timeScale = speedMultiplier` (tweens têm relógio próprio no Phaser 4).
    *   Todo evento `ATTACK` gera leitura explícita de quem atacou quem: golpe curto (`this.tweens.chain`) no corpo-a-corpo, projétil rápido (linha/esfera) da origem ao alvo no ataque à distância, anel expansivo no chão no raio exato da AoE (`1,2` Gaivota / `1,5` Tubarão) e flash de impacto com `setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)`.
*   **Áudio (Etapa 2) e limpeza:**
    *   Efeitos one-shot via `this.sound.play(key)` somente se o áudio existir no cache (`this.cache.audio.exists(key)`); disparos também são ignorados enquanto `this.sound.locked === true` para evitar rajada acumulada no primeiro toque. `this.sound.setMute(muted)` sincronizado com o `store`.
    *   Todos os listeners externos (`this.scale`, `this.game.events`, `this.sound`, `store`) são removidos em `Phaser.Scenes.Events.SHUTDOWN`.

### 6. UI HTML/CSS, layout 9:16 e controles mobile

*   **Contêiner responsivo:** viewport raiz com `height: 100dvh`, `overflow: hidden` e fundo de moldura de praia no desktop; coluna central do jogo travada em `aspect-ratio: 9 / 16` com safe areas (`env(safe-area-inset-*)`).
*   **CSS obrigatório anti-gesto:** `touch-action: none`, `overscroll-behavior: none`, `user-select: none` e `-webkit-touch-callout: none` no contêiner do jogo.
*   **Divisão da tela 9:16:**
    *   **HUD topo:** fase atual (`Fase X/5`, sempre a fase desbloqueada, sem seletor de fase), saldo de conchas, barra de vida do Tubarão (exibida somente durante batalha na Fase 5) e ações secundárias (Álbum e Recomeçar desativados durante `BATTLE`; **Compartilhar** somente na Etapa 2 e desativado com o tabuleiro vazio; Mudo; Recomeçar em 2 toques com janela de confirmação de `3 s`).
    *   **Arena centro:** `<div id="arena-host">` dedicado exclusivamente ao canvas Phaser.
    *   **Loja e ação base:** 3 botões fixos de compra (`Siri`, `Filhote de Gaivota`, `Brotinho`, custo `10`, desabilitados se conchas `< 10` ou tabuleiro cheio), botão **Lutar** (desativado quando o tabuleiro está vazio), botão contextual **Vender (+X)** exibido ao selecionar uma unidade com um toque (sem arraste para vender), modal de resultado (`Vitória` / `Derrota` e **Tela de Campeão** ao vencer a Fase 5 com comemoração, botão **Recomeçar** e botão **Compartilhar** na Etapa 2) e rodapé de créditos (somente primeiro nome/apelido da criança).
*   **Etapa 2 na UI:**
    *   Onboarding sem texto na Fase 1: ícone de mãozinha animada via CSS indicando comprar → fundir → Lutar na primeira sessão até o primeiro combate concluído.
    *   `?debug=1`: barra compacta no topo com `+50 conchas`, `Pular Fase` e alternância `1× / 2×`.

### 7. Persistência cirúrgica (`storage.js`) e compartilhamento seguro (`share.js`)

#### Schema de persistência e recuperação cirúrgica

*   Interface assíncrona `load(): Promise<SaveState>` e `save(state): Promise<void>` sobre `localStorage` (chave `dca_save_v1`) encapsulada em `try/catch` com fallback transparente para objeto em memória.
*   Formato gravado (`schemaVersion: 1`):

```json
{
  "schemaVersion": 1,
  "updatedAt": "2026-12-12T22:00:00.000Z",
  "unlockedStage": 1,
  "board": [
    { "cell": 0, "familyId": "siri", "level": 1 }
  ],
  "shells": 40,
  "paidKills": ["f1_cobra_1"],
  "discoveredUnits": ["siri:1", "gaivota:1"],
  "muted": false
}
```

*   **Validação campo a campo no `load()`:**
    1. Se JSON inválido ou `schemaVersion !== 1`, inicia estado padrão limpo (`unlockedStage: 1`, `shells: 40`, `board: []`).
    2. `unlockedStage`: inteiro clamped em `1..5` (preservado mesmo se itens de `board` forem descartados).
    3. `board`: mantém apenas entradas com `cell` inteiro `0..11` sem duplicata, `familyId` presente em `units.js` e `level ∈ {1, 2, 3}`; descarta apenas entradas inválidas.
    4. `paidKills`: mantém apenas strings que correspondam a um `slotId` existente em `stages.js` (remove automaticamente órfãos, inclusive em corte de contingência).
    5. `discoveredUnits`: mantém apenas chaves `"familyId:level"` válidas.
    6. `shells`: inteiro `>= 0` (fallback `0`); `muted`: booleano (fallback `false`).
    7. **Trava anti-soft-lock pós-recuperação:** **somente** se o `load()` descartou algum item corrompido e após a limpeza `board.length === 0` com `shells < 40`, define `shells = 40`. Um save válido com tabuleiro vazio não recebe esse complemento (aplicando-se apenas a regra de `PREP`: tabuleiro vazio com `shells < 10` completa para `10`).

#### Codec e validação de `#exercito=...` e `?vitrine=1`

*   **Formato de hash compacto:** `#exercito=v1:s.2.0,g.1.5,b.3.10` (`s = siri`, `g = gaivota`, `b = brotinho`, nível `1..3`, casa `0..11`). Formato curto para links de WhatsApp, sem JSON arbitrário.
*   **Regras de validação rígida (`parseSharedArmy(hash)`):**
    *   Comprimento máximo total da hash: `160` caracteres.
    *   Prefixo obrigatório `v1:`, seguido de `1` a `12` tokens separados por `,`.
    *   Cada token validado por regex estrita `/^[sgb]\.[1-3]\.(1[01]|[0-9])$/`.
    *   Rejeição imediata se houver célula repetida.
*   **Comportamento seguro:** payload válido entra em `VIEW_SHARED` (exibe o exército compartilhado na arena com botão **Jogar**, que limpa `#exercito=` do endereço com `history.replaceState` e retorna ao save local sem gravar no `localStorage`). Payload inválido mostra aviso discreto, limpa a hash com `history.replaceState` e segue para `PREP` normalmente.
*   **Álbum da Praia (`?vitrine=1`):** abre o catálogo visual exibindo todas as criaturas e suas frases engraçadas diretamente (sem exigir progresso salvo); ao abrir o Álbum dentro do jogo normal, destaca as criaturas presentes em `discoveredUnits`.

## Alternatives Considered

### Alternativa A: Phaser 3 em vez de Phaser 4.3

*   **Prós:** documentação legada abundante na web e familiaridade maior de exemplos antigos.
*   **Contras:** linha anterior da engine, sem as correções de desbloqueio de HTML5 Audio em dispositivos touch da 4.3 e baseada em APIs removidas na v4 (`preFX`, `setPipeline`, `setTintFill`, `tweens.timeline`).
*   **Motivo da rejeição:** Rejeitado pelo autor: adotar Phaser `4.3.0` fixado com as skills oficiais (`phaser4-core`) evita dívida de migração e alinha o projeto à linha atual.

### Alternativa B: Phaser em tela cheia (full-canvas) ou HTML/CSS puro sem Phaser

*   **Prós:** uma única tecnologia de renderização (full-canvas evita ponte DOM↔Canvas; HTML/CSS puro dispensa dependência de engine).
*   **Contras:** full-canvas adiciona `3–5 h` de atrito em layout responsivo 9:16, texto nítido em HiDPI, safe areas e hitboxes touch de loja/modais; HTML/CSS puro torna tweens de combate, anéis AoE, projeção contínua de unidades e efeitos visuais mais frágeis em mobile.
*   **Motivo da rejeição:** Rejeitado pelo autor: o modelo híbrido (Phaser 4.3 restrito à arena + UI em HTML/CSS) isola cada camada onde ela tem menor atrito.

### Alternativa C: Save apenas macro (somente fase desbloqueada, sem `board`/`shells`)

*   **Prós:** payload mínimo de persistência e validação trivial no `localStorage`.
*   **Contras:** recarregar a página descarta a formação construída e o saldo de conchas, descumprindo o critério de aceite de manter fase, time e conchas após reload.
*   **Motivo da rejeição:** Rejeitado pelo autor: substituído pelo save completo (`schemaVersion: 1`) com validação cirúrgica campo a campo e recuperação até `40` conchas quando o descarte de itens corrompidos deixar `0` unidades.

### Alternativa D: Limite de 2–3 recargas no `saldo < 10` após derrota

*   **Prós:** cria pressão econômica adicional contra derrotas repetidas na mesma fase.
*   **Contras:** pode colocar uma criança em estado de bloqueio (soft-lock), violando o critério de nunca ficar sem poder continuar.
*   **Motivo da rejeição:** Rejeitado pelo autor: o ganho já é naturalmente limitado a `1` unidade por derrota, pelas `12` casas do tabuleiro e pelo teto de nível `3`.

### Alternativa E: Calibragem inicial do Tubarão Gigante (`900 HP`, `25` dano, Onda só no 3º ataque)

*   **Prós:** parâmetros menores e aparentemente menos punitivos à primeira vista.
*   **Contras:** no stress-test numérico, um exército de Fase 5 poderia derrubar o Tubarão antes mesmo da 1ª Onda de Mordida, anulando o clímax da Fase 5.
*   **Motivo da rejeição:** Rejeitado pelo autor após stress-test: substituído por `2000 HP` como valor inicial (calibrável entre `2000` e `4000` no simulador), `60` dano normal e Onda de Mordida no 1º ataque e depois a cada 3 (`60` no alvo e `40` nos demais defensores a até `1,5 casa` do alvo, sem somar no alvo), mirando luta de `15–25 s` com exército típico (sempre `< 45 s`).

### Alternativa F: Recompensa fixa por espécie em `units.js` + recorde por fase/tipo + teto de corte

*   **Prós:** cada espécie pagaria o mesmo valor em qualquer fase e `paidKills` ficaria independente de posição/slot.
*   **Contras:** incompatível com os tetos definidos para F1 (`2 Cobras`, teto `30`) e F2 (`3 Cobras + 1 Árvore`, teto `40`) sem gerar corte parcial no último abate de F2 ou deixar F1 abaixo de `30`.
*   **Motivo da rejeição:** Rejeitado pelo autor durante o draft: adotada a recompensa por `slotId` nomeado na fase, cuja soma iguala exatamente o teto `30/40/50/60`.

### Alternativa G: Outros gêneros, engines, layouts ou backend na V1

*   **Avaliadas:** jogo de plataforma ou Tower Defense em tempo real; visual 3D estilo Minecraft; 4 elementos com fusão cruzada na V1; grid 4×8 em modo paisagem; combate em 4 faixas fixas; castelo como entidade com HP; Godot Web ou KAPLAY; persistência/compartilhamento via Supabase na V1.
*   **Prós:** algumas opções expandem profundidade mecânica (fusão cruzada, 4×8, backend) ou mudam o estilo visual.
*   **Contras:** aumentam escopo acima da janela de entrega, pioram ergonomia em uso vertical no celular (paisagem/4×8), introduzem risco de propriedade intelectual (estilo Minecraft) ou exigem infraestrutura e conformidade de dados infantis (Supabase/contas).
*   **Motivo da rejeição:** Rejeitado pelo autor (ou adiado para V2): V1 prioriza entrega jogável rápida, retrato 9:16 no celular, zero servidor e conformidade de privacidade infantil.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Privacidade infantil e segurança (LGPD / ECA):** zero contas, login, analytics, cookies, anúncios ou chamadas de rede para backend; créditos exibem apenas primeiro nome/apelido da criança; hash `#exercito=...` é estritamente validada por tamanho (`<= 160` chars), regex e allowlist sem `eval`/`JSON.parse` de texto livre, sem inserção via `innerHTML` e sem nunca gravar no `localStorage` do visitante.
*   **Desempenho e orçamento de entrega mobile:** bundle de produção total `< 3 MB` (WebP transparente `256×256` para criaturas comuns e `512×512` para chefe/castelo); simulação em tick fixo de `50 ms` sem física pesada; renderização com fallback automático WebGL → Canvas (`Phaser.AUTO`) e guardas explícitos em filtros WebGL-only.
*   **Ergonomia touch e resiliência de sessão:** CSS defensivo (`touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none`, `height: 100dvh`, `env(safe-area-inset-*)`); persistência encapsulada em `try/catch` com fallback em memória para modo privado/cota esgotada e recuperação cirúrgica que preserva `unlockedStage` e evita soft-lock.

--------------------------------------------------------------------------------

### Additional Resources

*   Brief de brainstorm consolidado: `./defensores-do-castelo-de-areia.md`
*   Skills oficiais Phaser `4.3.0` instaladas no repositório: `phaser4-core`, `game-setup-and-config`, `scale-and-responsive`, `scenes`, `loading-assets`, `input-keyboard-mouse-touch`, `tweens`, `audio-and-sound`.

### Future Improvements

*   **Fusão cruzada entre famílias (V2):** expandir `src/data/recipes.js` para receitas híbridas entre `siri`, `gaivota` e `brotinho` sem reescrever `board.js`.
*   **Expansão de campanha (Fases 6+):** novos inimigos e chefes planejados para V2 (`Minhoca Gigante`, `Árvore Ancestral`) adicionados via `units.js` e `stages.js`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Todos os arquivos abaixo compõem a entrega unificada da V1, marcados por etapa (**Etapa 1** obrigatória para versão jogável e publicação no Dia 1; **Etapa 2** para vitrine, compartilhamento, áudio e acabamento).

### Target Files to Create/Modify

#### 1. `package.json` (Modify — Etapa 1)

*   **Type / Scope:** Configuração de projeto e scripts CLI.
*   **Rationale & Proposed Changes:** Manter `"type": "module"` e `"phaser": "4.3.0"` fixado sem acento circunflexo; adicionar scripts `"test": "node --test tests/*.test.mjs"` (usando o runner nativo `node:test`, zero dependências extras) e `"balance": "node scripts/balance.mjs"`.

#### 2. `index.html` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Shell HTML e metadados.
*   **Rationale & Proposed Changes:** Alterar `lang` para `"pt-BR"`, configurar `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">`, título `"Defensores do Castelo de Areia"` e raiz `#app` (Etapa 1). Adicionar metadados Open Graph (`og:title`, `og:description`, `og:type`, `og:image` apontando para `/og-cover.webp`) para prévia em links do WhatsApp (Etapa 2).

#### 3. `src/style.css` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Folha de estilos da UI HTML/CSS e layout 9:16.
*   **Rationale & Proposed Changes:** Substituir o CSS padrão do template Vite pelo layout retrato `9:16` dentro de `height: 100dvh`, centralizado no desktop com moldura visual de praia. Aplicar no contêiner do jogo as regras obrigatórias `touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none` e margens seguras `env(safe-area-inset-*)`. Manter `#arena-host` sem padding interno e sem regras de largura/altura sobrescrevendo o `<canvas>` do `ScaleManager`. Incluir estilos do HUD superior, barra de HP do chefe, loja inferior, botão contextual Vender (+X), modal de vitória/derrota (Etapa 1), overlay do Álbum, banner `#exercito=...`, barra `?debug=1` e keyframes da mãozinha de onboarding (Etapa 2).

#### 4. `src/main.js` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Entrypoint de bootstrap da aplicação.
*   **Rationale & Proposed Changes:** Substituir o contador de exemplo do Vite pela inicialização da aplicação: lê `window.location.search` (`?vitrine=1`, `?debug=1`) e `window.location.hash` (`#exercito=...`), carrega o save via `storage.load()`, instancia `createGameStore`, inicializa `createArena` (Phaser `4.3.0`) e monta `hud.js` (Etapa 1) além de `album.js`, `debugBar.js` e listener de `hashchange` para links compartilhados (Etapa 2).

#### 5. `src/counter.js`, `src/assets/hero.png`, `src/assets/javascript.svg`, `src/assets/vite.svg`, `public/icons.svg` (Delete — Etapa 1)

*   **Type / Scope:** Limpeza de boilerplate do template Vite.
*   **Rationale & Proposed Changes:** Remover arquivos de exemplo não utilizados para manter o repositório limpo e preservar o orçamento de build `< 3 MB`.

#### 6. `src/data/units.js` (Create — Etapa 1; copy final na Etapa 2)

*   **Type / Scope:** Tabela de dados de defensores e inimigos (JS puro).
*   **Rationale & Proposed Changes:** Definir `DEFENDER_FAMILIES` (`siri`, `gaivota`, `brotinho`) com atributos Nv1 (`HP`, `damage`, `attackIntervalMs`, `range`, `speed`, `aoeRadius`), linha prioritária (`0`, `1`, `2`), custo `10`, multiplicadores `[1, 2.2, 4.8]`, escalas visuais `[0.85, 1.0, 1.25]`, 9 chaves de textura (uma por evolução: `siri_1..3`, `gaivota_1..3`, `brotinho_1..3`), nomes de exibição definidos (`Siri / Caranguejo / Rei Caranguejo`, `Filhote de Gaivota / Gaivota / Gaivotão`, `Brotinho / Cacto / Cacto-guerreiro`) e frases engraçadas para o Álbum (Etapa 2). Definir `ENEMIES` (`cobra`, `arvore`, `coruja` com `damage: 9` e parâmetro documentado de fallback para `7`, `tatu` com `armor: 4`, `tubarao` com `2000 HP` inicial calibrável entre `2000` e `4000`, `60` dano, `1500 ms`, alcance `1.2`, vel `0.6`, escala `2.0` e `biteWave: { primaryDamage: 60, splashDamage: 40, radius: 1.5, firstAttack: 1, everyAttacks: 3 }`). Exportar `getDefenderStats(familyId, level)`, `getEnemyStats(enemyId)`, `getUnitInvestedCost(level)`, `getUnitSellValue(level)` e `VALID_DISCOVERED_KEYS`.

#### 7. `src/data/recipes.js` (Create — Etapa 1)

*   **Type / Scope:** Tabela de receitas de fusão (JS puro).
*   **Rationale & Proposed Changes:** Exportar `MERGE_RECIPES` mapeando pares `"familyA:levelA+familyB:levelB"` para `{ familyId, level }` (6 entradas lineares V1: Nv1→Nv2 e Nv2→Nv3 por família; estrutura pronta para fusão cruzada na V2) e funções puras `findMergeResult(unitA, unitB)` e `canMerge(unitA, unitB)`.

#### 8. `src/data/stages.js` (Create — Etapa 1)

*   **Type / Scope:** Tabela das 5 fases, coordenadas iniciais e recompensas por `slotId` (JS puro).
*   **Rationale & Proposed Changes:** Exportar `STAGES` (fases `1..5` com `stageId`, `shellCap`, `expectedBudget` e `enemies: [{ slotId, enemyId, col, row, reward }]` seguindo exatamente a tabela de coordenadas e recompensas do Technical Plan §3: tetos `30 / 40 / 50 / 60 / 0`), `ALL_VALID_SLOT_IDS` (`Set`) e `getStage(stageId)`.

#### 9. `src/core/board.js` (Create — Etapa 1)

*   **Type / Scope:** Lógica pura de tabuleiro 4×6 e fusão/swap.
*   **Rationale & Proposed Changes:** Exportar operações imutáveis sobre `board`: `findBuyCell(board, familyId)` (linha prioritária do papel antes das demais casas `0..11`, retornando `-1` se lotado), `placeUnit(board, cell, familyId, level)`, `moveOrMergeOrSwap(board, fromCell, toCell)` (via `recipes.findMergeResult`), `removeUnitAt(board, cell)`, `getMergeableCells(board, sourceCell)`, `cellToGrid(cell)` e `gridToCell(col, row)`.

#### 10. `src/core/economy.js` (Create — Etapa 1)

*   **Type / Scope:** Regras puras de conchas, recompensas e progressão.
*   **Rationale & Proposed Changes:** Exportar constantes (`INITIAL_SHELLS = 40`, `BUY_COST = 10`, `DEFEAT_FLOOR_SHELLS = 10`) e funções puras: `canBuyUnit(shells, board)`, `ensurePrepMinimumShells(state)` (em `PREP`, se `board.length === 0 && shells < 10`, completa `shells = 10`), `applyPurchase(state, familyId)` (registra o defensor em `discoveredUnits`), `applySell(state, cell)` (`50%` do total investido, aplicando `ensurePrepMinimumShells`), `applyFirstTimeKillReward(state, stageId, slotId)` (paga uma única vez por `slotId` da fase atual) e `applyPostBattleOutcome(state, outcome)` (`WIN` desbloqueia até fase `5`; `LOSS` garante `shells = Math.max(shells, 10)` sem limite por fase).

#### 11. `src/core/sim.js` (Create — Etapa 1)

*   **Type / Scope:** Motor determinístico de batalha (JS puro, zero DOM/Phaser).
*   **Rationale & Proposed Changes:** Exportar `TICK_MS = 50`, `MAX_BATTLE_MS = 45000`, `createBattleState(allyBoard, stageId)` (atribuindo `id`s numéricos em ordem fixa: casa por linha e coluna), `selectTarget(unit, entities)`, `stepBattle(simState)` e `runBattleToEnd(allyBoard, stageId)`. Implementar seleção de alvo sticky (mais próximo com desempate `menor HP → menor id`; `coruja` mirando o defensor mais distante), primeiro ataque imediato ao entrar no alcance (`attackCooldownMs = 0`), máquina de movimento com histerese (`range + 0.2`) e separação suave (`0.6` casa) apenas em `MOVING` com desempate determinístico para duas unidades no mesmo ponto (sem divisão por zero), resolução simultânea dos danos do mesmo tick (empate com os dois lados caindo no mesmo tick resulta em `LOSS`), ataques/AoE (`gaivota` raio `1.2` apenas em inimigos; `tubarao` Onda de Mordida no 1º ataque e a cada 3 causando `60` no alvo e `40` nos demais defensores a até `1,5 casa` do alvo, sem somar os dois no alvo, atingindo apenas defensores no mesmo tick), piso de armadura `Math.max(1, dano - armadura)`, transições do estado visual do castelo (`intact` → `cracked` em `<= 50%` vivos → `collapsed` na derrota), timeout de derrota aos `45 s` e emissão de eventos determinísticos (`ATTACK`, `AOE`, `DAMAGE`, `KILL`, `CASTLE_STATE`, `BATTLE_END`).

#### 12. `src/core/storage.js` (Create — Etapa 1)

*   **Type / Scope:** Persistência assíncrona e validação cirúrgica.
*   **Rationale & Proposed Changes:** Exportar `STORAGE_KEY = 'dca_save_v1'`, `createDefaultSave()`, `sanitizeSave(raw)` e `createStorage(adapter)` com interface `{ load(): Promise<SaveState>, save(state): Promise<void>, clear(): Promise<void> }`. Encapsular `localStorage` em `try/catch` com reserva em memória; validar campo a campo (`schemaVersion: 1`, `unlockedStage` em `1..5`, `board`, `paidKills` contra `ALL_VALID_SLOT_IDS`, `discoveredUnits`, `shells`, `muted`), descartando apenas itens inválidos, preservando `unlockedStage` e completando `shells` até `40` **somente** quando algum item corrompido tiver sido descartado e o `board` resultar vazio (save válido com tabuleiro vazio não recebe o complemento).

#### 13. `src/core/share.js` (Create — Etapa 2)

*   **Type / Scope:** Codec e validador de `#exercito=...` (JS puro).
*   **Rationale & Proposed Changes:** Exportar `encodeSharedArmy(board)` (`#exercito=v1:s.2.0,...`) e `parseSharedArmy(hash)` com validação rígida (tamanho `<= 160`, prefixo `v1:`, `1..12` itens, regex `/^[sgb]\.[1-3]\.(1[01]|[0-9])$/`, sem células duplicadas).

#### 14. `src/core/store.js` (Create — Etapa 1 + hooks Etapa 2)

*   **Type / Scope:** Estado central e máquina de estados da sessão.
*   **Rationale & Proposed Changes:** Exportar `createGameStore({ storage, initialMode, sharedBoard, debugEnabled })` gerenciando `PREP`, `BATTLE`, `RESULT` (incluindo flag `isChampion` ao vencer Fase 5), `VIEW_SHARED`, `selectedCell` e overlay `ALBUM`; joga sempre a fase desbloqueada (`unlockedStage`, sem seletor de fase); ações `buyUnit` (registra defensor em `discoveredUnits`), `moveOrMergeOrSwap` (registra evolução resultante em `discoveredUnits`), `selectCell`, `sellUnit`, `startBattle` (bloqueado se `board.length === 0`), `finishBattle` (persiste imediatamente via `storage.save()` no `BATTLE_END`, gravando `unlockedStage`, `shells` e `paidKills` sem esperar volta ao `PREP`), `retryOrContinue`, `toggleMute`, `resetProgress` (bloqueado durante `BATTLE`), `exitSharedView` (limpa `#exercito=` da URL com `history.replaceState`), `setSpeedMultiplier`, `debugAddShells`, `debugSkipStage`; garante piso de `10` conchas em `PREP` quando `board.length === 0 && shells < 10`, com persistência estritamente bloqueada em `VIEW_SHARED`.

#### 15. `src/arena/createArena.js` (Create — Etapa 1)

*   **Type / Scope:** Configuração e bootstrap do `Phaser.Game` (Phaser `4.3.0`).
*   **Rationale & Proposed Changes:** Instanciar `Phaser.Game` com `type: Phaser.AUTO`, sem `physics`, `scale: { parent: 'arena-host', mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 840 }`, `input: { activePointers: 1, keyboard: false, gamepad: false }`, `disableContextMenu: true`, injeção de `store` em `callbacks.preBoot` (`game.registry.set('store', store)`) e cleanup de HMR via `import.meta.hot.dispose(() => game.destroy(true))`.

#### 16. `src/arena/BootScene.js` (Create — Etapa 1 + assets Etapa 2)

*   **Type / Scope:** Cena Phaser 4.3 de carregamento e fallback de texturas.
*   **Rationale & Proposed Changes:** Pré-carregar os sprites WebP (9 defensores, 5 inimigos, 3 estados do castelo, fundo da praia) e os 5 SFX (`.mp3` + `.m4a`) enumerados no item 21. Sem depender apenas de `Phaser.Loader.Events.FILE_LOAD_ERROR`, verificar em `create()` se cada chave esperada existe (`!this.textures.exists(key)`) e gerar textura provisória via `Graphics.generateTexture()` para qualquer textura ausente (garantindo Dia 1 jogável antes da arte final), iniciando `ArenaScene`.

#### 17. `src/arena/ArenaScene.js` (Create — Etapa 1 + polimento Etapa 2)

*   **Type / Scope:** Cena Phaser 4.3 da arena 4×6, combate visual e gestos.
*   **Rationale & Proposed Changes:** Renderizar praia, grid 4×6, castelo de areia em 3 estados visuais e unidades usando a textura de cada evolução com escala por nível (`0,85 / 1,0 / 1,25`; Tubarão `2,0×`), estrelas e barra de HP. Em `PREP`, suportar drag-and-drop (`dragDistanceThreshold = 8`, offset `-42 px` em `pointer.wasTouch`), tap-to-select (atualizando `selectedCell` no `store` para exibição do botão **Vender (+X)** no HTML, sem arraste para vender) + tap-to-move/merge/swap e destaque de pares fundíveis (`enableFilters()` + `filters.internal.addGlow()` com guarda `this.renderer.type === Phaser.WEBGL`, fallback Canvas com anel pulsante). Em `BATTLE`, rodar acumulador fixo `50 ms × speedMultiplier` com `this.tweens.timeScale = speedMultiplier`, consumindo eventos de `sim.js` para investida (`this.tweens.chain`), projéteis, anel AoE (`1,2` / `1,5`), flash de dano (`setTint(0xffffff).setTintMode(Phaser.TintModes.FILL)`) e SFX via `this.sound.play` somente quando `this.cache.audio.exists(key)` for verdadeiro (além de `!this.sound.locked` e `!muted`). Remover todos os listeners externos em `Phaser.Scenes.Events.SHUTDOWN`.

#### 18. `src/ui/hud.js` (Create — Etapa 1 + Etapa 2)

*   **Type / Scope:** Controlador DOM do HUD, loja, modais e banners.
*   **Rationale & Proposed Changes:** Renderizar e sincronizar com o `store`: topo (fase `X/5` sem seletor de fase, conchas, barra de vida do Tubarão na Fase 5, botões Álbum e Recomeçar desativados durante `BATTLE`, botão **Compartilhar** somente na Etapa 2 e desativado com tabuleiro vazio, Mudo e Recomeçar em 2 toques com janela de `3 s`), loja inferior (3 botões fixos + **Lutar** desativado quando o tabuleiro está vazio + botão contextual **Vender (+X)** exibido quando há unidade selecionada por toque, sem arraste para vender), modal de resultado (`Vitória` / `Derrota` e **Tela de Campeão** após vencer a Fase 5 com comemoração, botão **Recomeçar** e botão **Compartilhar** na Etapa 2 desativado com tabuleiro vazio), banner de modo `VIEW_SHARED` com botão **Jogar** (que limpa `#exercito=` da URL) + toast de hash inválida, mãozinha de onboarding na Fase 1 sem texto e rodapé de créditos com primeiro nome/apelido. Toda escrita textual via `textContent`.

#### 19. `src/ui/album.js` (Create — Etapa 2)

*   **Type / Scope:** Modal HTML do Álbum da Praia (`?vitrine=1` e in-game).
*   **Rationale & Proposed Changes:** Listar criaturas com imagem, nome e 1 frase engraçada por criatura a partir de `units.js`; exibir todas desbloqueadas quando `?vitrine=1` e refletir `discoveredUnits` durante o jogo normal.

#### 20. `src/ui/debugBar.js` (Create — Etapa 2)

*   **Type / Scope:** Barra de depuração condicional (`?debug=1`).
*   **Rationale & Proposed Changes:** Montada somente com `?debug=1`, oferecendo botões `+50 conchas`, `Pular Fase` e alternância `1× / 2×`.

#### 21. `public/assets/sprites/*`, `public/assets/audio/*`, `public/og-cover.webp` (Create — Etapa 1/2)

*   **Type / Scope:** Assets estáticos servidos pelo Cloudflare Pages (build final `dist/` `< 3 MB`).
*   **Rationale & Proposed Changes:** Inventário nominal de arquivos, chaves de cache no Phaser e eventos de disparo:
    *   **Sprites em `public/assets/sprites/` (WebP transparente — `256×256` comuns, `512×512` chefe/castelo/fundo):**
        *   Defensores (9 arquivos — 1 por evolução): `siri-1.webp` (`siri_1`), `siri-2.webp` (`siri_2`), `siri-3.webp` (`siri_3`), `gaivota-1.webp` (`gaivota_1`), `gaivota-2.webp` (`gaivota_2`), `gaivota-3.webp` (`gaivota_3`), `brotinho-1.webp` (`brotinho_1`), `brotinho-2.webp` (`brotinho_2`), `brotinho-3.webp` (`brotinho_3`).
        *   Inimigos (5 arquivos): `cobra.webp` (`cobra`), `arvore.webp` (`arvore`), `coruja.webp` (`coruja`), `tatu.webp` (`tatu`), `tubarao.webp` (`tubarao`).
        *   Castelo em 3 estados: `castelo-intacto.webp` (`castle_intact`), `castelo-rachado.webp` (`castle_cracked`), `castelo-desmoronado.webp` (`castle_collapsed`).
        *   Fundo da arena: `praia-bg.webp` (`beach_bg`).
    *   **Efeitos sonoros em `public/assets/audio/` (5 SFX em `.mp3` e `.m4a` — Etapa 2):**
        *   `buy.mp3` / `buy.m4a` (`sfx_buy`) → disparo em `buyUnit` (compra de defensor).
        *   `merge.mp3` / `merge.m4a` (`sfx_merge`) → disparo em `MERGE` (`moveOrMergeOrSwap`).
        *   `hit.mp3` / `hit.m4a` (`sfx_hit`) → disparo em `ATTACK` / `AOE` durante a batalha.
        *   `win.mp3` / `win.m4a` (`sfx_win`) → disparo em `BATTLE_END` com `outcome === 'WIN'`.
        *   `lose.mp3` / `lose.m4a` (`sfx_lose`) → disparo em `BATTLE_END` com `outcome === 'LOSS'`.
    *   **Open Graph (Etapa 2):** `public/og-cover.webp`.

#### 22. `scripts/balance.mjs` (Create — Etapa 1)

*   **Type / Scope:** Simulador CLI de balanceamento em Node.js.
*   **Rationale & Proposed Changes:** Importar diretamente `sim.js`, `units.js`, `stages.js` e `board.js`; gerar `100` formações distintas por fase (`1..5`) com PRNG seeded determinístico (Mulberry32) dentro dos orçamentos `40 / 70 / 110 / 160 / 220`, reportando taxa de vitória (meta: `> 80%` na Fase 1 e entre `40%` e `60%` na Fase 5), tempos mín/médio/máx, timeouts (`>= 45 s`), sobrevivência da linha traseira contra Coruja na F3 e duração + contagem de Ondas de Mordida na Fase 5 (permitindo testar vida do Tubarão entre `2000` e `4000 HP` até a mediana das formações da Fase 5 durar `15–25 s`, sempre `< 45 s`).

#### 23. `tests/sim.test.mjs` (Create — Etapa 1)

*   **Type / Scope:** Testes unitários (`node:test`) do motor de combate.
*   **Rationale & Proposed Changes:** Validar determinismo idêntico entre execuções, atribuição de `id` em ordem fixa (linha/coluna), seleção de alvo + desempates (incluindo Coruja mirando o mais distante), primeiro ataque imediato ao entrar no alcance, resolução simultânea dos danos do mesmo tick, empate de eliminação mútua resultando em `LOSS`, separação apenas em `MOVING` + histerese `alcance + 0,2` + desempate sem divisão por zero quando duas unidades estão no mesmo ponto, AoE da Gaivota (`1,2`), armadura do Tatu-bola (`Math.max(1, dano - 4)`), Onda de Mordida do Tubarão (`1, 4, 7...`: `60` no alvo, `40` nos demais defensores a até `1,5 casa` do alvo, sem somar no alvo, apenas defensores, no mesmo tick) e timeout de derrota aos `45 s`.

#### 24. `tests/board-economy.test.mjs` (Create — Etapa 1)

*   **Type / Scope:** Testes unitários (`node:test`) de tabuleiro e economia.
*   **Rationale & Proposed Changes:** Validar alocação por linha prioritária, bloqueio de tabuleiro cheio, fusões lineares Nv1→2→3, swap automático, reembolso de `50%` na venda, pagamento único por `slotId`, soma exata dos tetos (`30/40/50/60`), top-up ilimitado para `10` conchas na derrota, bloqueio de batalha com tabuleiro vazio e piso de `10` conchas em `PREP` quando o tabuleiro está vazio com saldo `< 10`.

#### 25. `tests/storage-share.test.mjs` (Create — Etapa 1 + Etapa 2)

*   **Type / Scope:** Testes unitários (`node:test`) de persistência cirúrgica e `#exercito=...`.
*   **Rationale & Proposed Changes:** Validar recuperação campo a campo (preservação de `unlockedStage`, descarte seletivo de casas/slots corrompidos, top-up até `40` **somente** quando corrupção descartada deixar `board` vazio e verificação de que save válido com `board` vazio **não** recebe complemento até `40`, fallback em memória sob exceção do `localStorage`), persistência imediata no `BATTLE_END` e validação estrita da hash `#exercito=v1:...` (round-trip válido + rejeição de tamanho excessivo, células repetidas, níveis fora de `1..3` e caracteres inválidos).

#### 26. `README.md` (Modify — Etapa 1)

*   **Type / Scope:** Documentação do repositório.
*   **Rationale & Proposed Changes:** Adicionar os comandos `npm test` e `npm run balance` e manter o link atualizado para o documento de design finalizado.

### Verification Plan

*   **Conformidade com Documentação Oficial:** conferir as chamadas da API do Phaser `4.3` e a compatibilidade da versão do Vite (`package.json`) diretamente na documentação oficial antes de encerrar a Etapa 1.
*   **Compilation/Build & Orçamento de Tamanho:** executar `npm run build` (sem erros ou warnings críticos de bundle) e conferir que o diretório `dist/` totaliza `< 3 MB`.
*   **Unit Tests:** executar `npm test` (`node --test tests/*.test.mjs`) com 100% de aprovação cobrindo `sim.js`, `board.js`, `economy.js`, `storage.js`, `store.js` e `share.js`.
*   **Validação de Balanceamento (100 formações/fase):** executar `npm run balance` (`node scripts/balance.mjs`) e verificar: determinismo validado, ausência de vitórias `>= 45 s`, taxas de vitória (`> 80%` na Fase 1 e entre `40%` e `60%` na Fase 5), calibração da vida do Tubarão entre `2000` e `4000 HP` para luta de `15–25 s` na mediana das formações da Fase 5 (exército típico) executando ao menos 1 Onda de Mordida, e sobrevivência da retaguarda contra Coruja na Fase 3 (acionando fallback de dano `9 → 7` se necessário).
*   **Auditoria Estática Phaser 4.3:** varrer `src/` garantindo zero uso de APIs removidas do Phaser 3 (`preFX`, `postFX`, `setPipeline`, `setTintFill`, `Geom.Point`, `Math.PI2`, `tweens.timeline`) e limpeza de listeners em `Phaser.Scenes.Events.SHUTDOWN`.
*   **Verificação Manual E2E (Mobile & Desktop):**
    *   Abrir build servido (`npm run preview` / Cloudflare Pages) em Android Chrome e iPhone Safari (via link) em retrato 9:16 e em desktop (moldura de praia centralizada), validando drag com offset, tap-to-merge, venda via botão **Vender (+X)** ao selecionar unidade com um toque, botão **Lutar** desativado com tabuleiro vazio, Álbum/Recomeçar desativados durante `BATTLE` e ausência de scroll/zoom acidental.
    *   Forçar `window.FORCE_CANVAS = true` antes do boot para confirmar funcionamento do fallback Canvas sem erro de filtro WebGL.
    *   Validar reload imediato após `BATTLE_END` (sem voltar ao preparo) mantendo fase/conchas/`paidKills`, derrota com `0 → 10` conchas, Tela de Campeão na Fase 5 (**Recomeçar**, e **Compartilhar** na Etapa 2 desativado com tabuleiro vazio), `?vitrine=1`, `#exercito=...` válido (limpando a hash ao tocar em **Jogar**) e corrompido sem alterar save local, Recomeçar em 2 toques e `?debug=1`.

--------------------------------------------------------------------------------

<!-- Provenance: Indicates initial structural drafting via EGM. -->

*Drafted with EGM*
