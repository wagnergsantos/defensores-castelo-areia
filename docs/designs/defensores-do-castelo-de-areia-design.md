# Defensores do Castelo de Areia

*   **Author:** wagnergsantos
*   **Status:** Approved
*   **Date:** 2026-12-14

--------------------------------------------------------------------------------

## Overview

**Defensores do Castelo de Areia** é um jogo web 2D do gênero *merge auto-battler* com visual cartoon fofinho, criado por pai e filho e distribuído como aplicação estática em retrato 9:16 (centralizado com moldura de praia em telas desktop). O jogador gasta conchas para recrutar defensores, combina pares idênticos em um tabuleiro **4×6** (4×3 por equipe) para evoluí-los até o nível 3, aciona **Lutar** e acompanha a batalha automática na praia ao longo de **5 fases**, culminando no chefão **Javali Colossal**.

O projeto é independente (repositório próprio, sem ligação com o Animatch) e prioriza três objetivos de produto, nesta ordem estrita:

1. Ver as criaturas criadas pela criança ganhando vida na arena.
2. Permitir leitura clara do que acontece durante a batalha.
3. Permitir mostrar as criações e o exército montado para amigos por link estático.

A stack usa Vite + **Phaser 4.3** (versão exata fixada no `package.json`, restrito à arena com `Scale.FIT` e sem física) + interface em HTML/CSS, publicada de forma estática no **GitHub Pages** sem login, analytics ou cookies. O prazo é flexível (conclusão nas férias, sem sacrificar a qualidade da batalha por data) e a entrega ocorre em duas etapas: **Etapa 1** fecha o núcleo jogável completo e publicável no Dia 1 (compra, fusão, simulação determinística de combate, 5 fases fixas iniciais em `stageCompositions`, Recomeçar em 2 toques, salvamento cirúrgico e validador Node); **Etapa 2** adiciona fases variadas por nível de poder, Álbum da Praia (`?vitrine=1`), compartilhamento (`#exercito=...`), onboarding sem texto, efeitos sonoros e música com botão de mudo/volumes, castelo em 3 estados, Open Graph (`og-cover-v3.jpg`), apelido nos créditos e modo `?debug=1`. (Pós-Etapa 1, a campanha foi expandida para **10 fases** até o chefão **Javali Rei**.)

## The Problem

Construir um primeiro jogo em conjunto com uma criança e compartilhá-lo pelo WhatsApp esbarra em quatro atritos práticos:

1. **Barreira de acesso e privacidade infantil:** exigir cadastro, login, servidor ou coleta de dados (analytics/cookies) adiciona complexidade operacional e gera riscos legais e de privacidade para público infantil.
2. **Bloqueio de progresso (soft-lock) e perda de estado:** em *auto-battlers* tradicionais, ficar sem moedas após uma derrota ou perder o time ao recarregar a aba do navegador trava o jogador e encerra a sessão.
3. **Combate ilegível em tela vertical pequena:** sem indicação clara de quem atacou quem, sem diferença visual por nível e com controles mal adaptados a toque em retrato, a criança não entende por que venceu ou perdeu.
4. **Conflito entre escopo enxuto e entrega cedo:** produzir spritesheets animados por IA ou manter backend para compartilhar times estoura o prazo e atrasa a primeira versão jogável.

**Proposta:** construir um jogo 100% estático (Vite + Phaser 4.3 restrito à arena + UI em HTML/CSS), com simulação pura separada da renderização para validar o balanceamento em Node antes do polimento, economia sem beco sem saída, persistência local com recuperação seletiva e vitrine/compartilhamento por parâmetros de URL sem servidor.

## Goals

### Etapa 1 (obrigatória — núcleo jogável publicável no Dia 1)

*   **Experiência mobile-first em retrato 9:16:** abrir e jogar em Android e iPhone a partir de um link do WhatsApp, sem scroll acidental, zoom indesejado ou necessidade de girar o aparelho; em desktop, centralizar a área 9:16 dentro de uma moldura de praia.
*   **Loop completo de preparação, fusão e venda:** tabuleiro 4×6 (12 casas por equipe), compra de 3 famílias base (Siri, Gaivota e Lula; preço `10` conchas; saldo inicial `40`), posicionamento prioritário por linha de papel (Siri frente, Gaivota meio, Lula fundo), drag-and-drop com compensação vertical no touch (`-36` a `-48 px` equivalentes no canvas) e alternativa tap-to-select + tap-to-move/merge, destaque visual de pares fundíveis, swap automático sobre unidades diferentes, evolução linear até nível 3, botão **Lutar** desativado quando o tabuleiro está vazio e venda via botão contextual **Vender (+X)** ao selecionar com um toque (devolvendo 50% do total investido).
*   **Combate legível e determinístico:** simulação pura desacoplada da arena (`tick <= 50 ms`), indicação visual de todo ataque (quem atacou quem), separação suave aplicada apenas a unidades em movimento (calculada a partir de snapshot das posições do início do tick) com histerese de alcance (`alcance + 0,2 casa`) e timeout de derrota aos `45 s` com inimigo vivo.
*   **Progressão em 5 fases até o chefe:** 4 inimigos comuns (Cobra Malandra, Árvore Malvada, Coruja Sombria mirando retaguarda, Tatu-bola com armadura) e chefão **Javali Colossal** na Fase 5 (`2000 HP` inicial, calibrável no simulador, `60` dano normal e **Pisada** que levanta areia no 1º ataque e a cada 3 ataques), mirando duração de luta de `15` a `25 s` (sempre `< 45 s`) e encerrando em tela de campeão com **Recomeçar**. Corte de contingência permitido: remover Tatu-bola mantendo o Javali Colossal.
*   **Economia sem soft-lock e persistência confiável:** na derrota, o time retorna inteiro à formação pré-batalha com vida cheia e saldos `< 10` são completados para `10` sem limite de tentativas por fase; em `PREP` com tabuleiro vazio e saldo `< 10`, completa-se para `10`; cada inimigo paga conchas apenas na primeira vez que cai até o teto da fase; o progresso é salvo imediatamente no `BATTLE_END`; `stageCompositions` já persiste as 5 fases fixas desde a Etapa 1; o `load()` descarta apenas itens corrompidos preservando `unlockedStage` e completa `shells` até `40` somente quando o descarte de itens corrompidos deixar o tabuleiro vazio; botão **Recomeçar** protegido em 2 toques (janela de `3 s`) e UI da Etapa 1 sem importar `share.js`/`album.js`/`debugBar.js` nem exibir botões **Álbum** e **Compartilhar**.
*   **Validação automatizada de balanceamento:** script Node executável fora do navegador simulando `100` formações variadas por fase dentro do orçamento esperado.
*   **Publicação estática enxuta:** deploy no **GitHub Pages** com orçamento inicial `< 3 MB` usando WebP transparente (`256×256` comuns, `512×512` chefe/castelo). *(Nota: com os assets da Etapa 2 — `musica.m4a` ~`944 KB` e `og-cover-v3.jpg` ~`230 KB` — o `dist/` atual soma `~3,46 MB`.)*

### Etapa 2 (vitrine, compartilhamento, fases variadas e polimento)

*   **Fases variadas por nível de poder:** sorteio determinístico das 5 fases a partir de uma semente (`campaignSeed`) no início da campanha, em módulo puro sem Phaser; preservado após derrotas ou recargas e regenerado apenas no **Recomeçar** (junto com limpeza de `paidKills`), com varredura exaustiva das composições possíveis no simulador Node.
*   **Álbum da Praia (`?vitrine=1`):** catálogo visual das criaturas descobertas (ou todas desbloqueadas via `?vitrine=1`) com 1 frase engraçada por criatura.
*   **Compartilhamento seguro por URL (`#exercito=...`):** botão **Compartilhar** no HUD e na Tela de Campeão (desativado com tabuleiro vazio); abrir link exibe o exército em modo somente visualização com botão **Jogar** (limpando `#exercito=`), sem nunca sobrescrever o save local; payloads inválidos falham com segurança sem quebrar a página.
*   **Acessibilidade infantil e acabamento:** onboarding sem texto na Fase 1 (mãozinha), 4–5 efeitos sonoros com botão de mudo persistido, castelo de areia visual em 3 estados (inteiro, rachado na metade do time caída, desmoronado na derrota), metadados Open Graph, créditos exibindo apenas primeiro nome/apelido da criança e barra `?debug=1` (`+conchas`, pular fase, `2×`).

## Non-Goals

*   **Mecânicas de V2:** fusão cruzada entre famílias diferentes (mantendo apenas receitas em tabela para expansão futura), fases 6+, Minhoca Gigante e Árvore Ancestral.
*   **Layouts e modos alternativos:** grid 4×8, modo paisagem, combate em 4 faixas fixas ou castelo como entidade atacável com pontos de vida.
*   **Infraestrutura de servidor e rastreamento:** contas de usuário, login, backend/Supabase, analytics, cookies ou anúncios.
*   **Escopo visual/técnico descartado:** gráficos 3D, spritesheets gerados por IA, pathfinding A*, subsistema de imunidades de voo ou escavação, uso de APIs do Phaser 3 e qualquer integração com o repositório Animatch.

## Open Questions

*   **Frases engraçadas do Álbum da Praia, apelido nos créditos e validação final com a criança (Etapa 2):** revisar/ajustar as frases dos inimigos em `album.js` e defensores em `units.js`, confirmar o apelido padrão nos créditos e validar nomes, desenhos e dificuldade em teste real no celular.
    *   *Status:* infraestrutura (`album.js`, modal, renderização, `childNickname` persistido em `storage.js` e codificado em UTF-8 no `#exercito=...`) **pronta no código**; falta validação final de conteúdo com a criança.

## Status de Implementação

A aplicação contém a Etapa 1 concluída e a Etapa 2 quase totalmente implementada (incluindo evolução de escopo para **10 fases**, **Caranguejo Abissal**, **Javali Rei**, **GitHub Pages**, `schemaVersion: 2` e `og-cover-v3.jpg`):

- ✅ **V1 (Etapa 1 — completa e jogável):** todos os itens listados em *Goals > Etapa 1* foram implementados e testados: tabuleiro 4×6, compra/fusão/venda, simulação determinística em `sim.js`, fases fixas em `stageCompositions` (expandidas de 5 para **10 fases**, com Javali Colossal na F5 e Javali Rei na F10), salvamento cirúrgico em `storage.js` (`schemaVersion: 2`), recomeço em 2 toques em `hud.js`, validador Node em `scripts/balance.mjs`, build limpo e deploy estático no **GitHub Pages** (`.github/workflows/deploy.yml`). **Pronto para jogar agora.**

- 🚧 **V2 (Etapa 2 — implementada e calibrada no código, aguardando validação final com a criança):** `stageGenerator.js` (**já ativo** na campanha via `useStageGenerator = true`, calibrado com `31` composições válidas nas 10 fases e `0` fora da meta em `scripts/balance.mjs`), `share.js` + `sharedArmyModal.js` (`#exercito=...` com apelido UTF-8), `album.js` (Álbum da Praia `?vitrine=1`), `debugBar.js` (`?debug=1` + `matchLog.js`), 5 SFX reais (`.mp3`/`.m4a`) + `musica.m4a` em loop + mudo e sliders de volume separados, sprites WebP finais, `og-cover-v3.jpg` e onboarding hand. **Pendências para fechar a Etapa 2:** (1) revisar frases engraçadas no Álbum e validar nomes/desenhos/apelido com a criança; (2) validar E2E em celular real via WhatsApp; (3) opcionalmente recomprimir `musica.m4a` (`944 KB`) caso queira reduzir `dist/` de `3,46 MB` para `< 3 MB`.

- 📝 **Explicitamente fora do escopo (Non-Goals):** fusão cruzada entre famílias, gráficos 3D, backend/Supabase, analytics, contas de usuário, login, cookies ou anúncios. Estes itens não serão implementados na V1/V2, mas `recipes.js` mantém estrutura extensível para evolução futura.

## Critical User Journeys (CUJs)

### CUJ 1: Recrutar, fundir e vencer uma fase no celular

*   **Given**: Jogador abre o link do jogo no celular em orientação retrato (9:16) pela primeira vez, na Fase 1, com `40` conchas e tabuleiro 4×3 aliado vazio.
*   **When**: Toca nos botões fixos de compra (Siri, Gaivota ou Lula), vê pares iguais brilharem no tabuleiro, arrasta um defensor sobre seu par idêntico (ou toca em um e depois no outro) para fundir para Nv2 e pressiona **Lutar**.
*   **Then**: O estado de preparação é salvo no `localStorage`, a simulação roda em tempo real mostrando ataques claros entre aliados e inimigos, cada inimigo abatido pela primeira vez credita conchas até o teto da fase, a vitória desbloqueia a Fase 2 e grava imediatamente no `BATTLE_END` (fase desbloqueada, conchas e `paidKills`), retornando à preparação com o time preservado.

### CUJ 2: Derrota sem travamento e retomada após recarregar a página

*   **Given**: Jogador está na Fase 3 com `0` conchas e um time insuficiente para vencer a onda inimiga.
*   **When**: Inicia a batalha, perde (todos os defensores caem ou o tempo atinge `45 s` com inimigo vivo) e, em seguida, recarrega a aba do navegador (mesmo antes de sair da tela de resultado).
*   **Then**: O castelo entra no estado visual desmoronado na derrota e o estado pós-batalha (conchas com piso `10` e `paidKills` obtidos) é salvo imediatamente no `BATTLE_END`; ao voltar para `PREP` ou recarregar a página, o time inteiro reaparece na formação pré-batalha com vida cheia e saldo mínimo de `10` conchas.

### CUJ 3: Batalha contra o chefão Javali Colossal (Fase 5)

*   **Given**: Jogador desbloqueou a Fase 5 com um exército evoluído (Nv2/Nv3) distribuído no tabuleiro 4×3.
*   **When**: Pressiona **Lutar** contra o Javali Colossal e sua escolta.
*   **Then**: O Javali Colossal aparece com sprite `2×` e barra de vida fixa no topo da arena, executa **Pisada** no 1º ataque e depois a cada 3 ataques com leitura visual do alcance, e a luta resolve em ritmo dinâmico (meta de `15` a `25 s` com exército típico, sempre abaixo de `45 s`), exibindo a tela de campeão com comemoração e opções de **Recomeçar** (e **Compartilhar** na Etapa 2) quando todos os inimigos caem.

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
|  storage.js (sync)       |  share.js    |  stageGenerator.js      |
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
*   **Core / Domain Layer:** toda regra de tabuleiro, fusão, economia, simulação de combate, sorteio com semente de fases por nível de poder (`stageGenerator.js`), validação cirúrgica de save e codec de URL. Reutilizado sem alteração pelo jogo no navegador e pelo simulador CLI em Node.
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

*   **Interface pública e eventos do `GameStore`:**
    *   `getState()` retorna o snapshot atual: `{ mode, unlockedStage, board, shells, paidKills, stageCompositions, campaignSeed, discoveredUnits, muted, selectedCell, albumOpen, sharedBoard, speedMultiplier, bossHp, lastResult, hasCompletedFirstBattle }`, onde `bossHp` é `{ hp, maxHp } | null` e `hasCompletedFirstBattle` é estado **apenas em sessão** (inicializado como `unlockedStage > 1 || paidKills.length > 0`, sem novo campo no save).
    *   `subscribe(listener)` registra `(state, event)` e retorna função `unsubscribe()`.
    *   Eventos emitidos na mutação: `INIT`, `BUY`, `MERGE`, `MOVE`, `SWAP`, `SELL`, `SELECT`, `BATTLE_START`, `BOSS_HP`, `BATTLE_END`, `PREP`, `ALBUM`, `SHARED_VIEW`, `MUTE`, `RESET`, `DEBUG`. `ArenaScene` usa `BUY` (`sfx_buy`), `MERGE` (`sfx_merge`) e `BATTLE_END` (`sfx_win` / `sfx_lose`) para disparar SFX.
*   **Propriedade do `simState` durante `BATTLE`:** `ArenaScene` instancia e avança `simState` a cada tick de `50 ms`; quando `DAMAGE` atinge o chefe (`javali`), chama `store.setBossHp(remainingHp, maxHp)` para atualizar a barra HTML em `hud.js`; ao receber `BATTLE_END`, chama `store.finishBattle({ outcome, killedSlotIds })` (na derrota, credita primeiro os abates inéditos de `killedSlotIds` e só depois aplica o piso `Math.max(shells, 10)`).
*   **Fronteira de camada e precedência de URL:** `store.js` pertence à camada Core sem DOM e **não** chama `history.replaceState` — a limpeza de `#exercito=` na URL é executada pela camada UI (`hud.js` / `main.js`) ao acionar `store.exitSharedView()` ou descartar hash inválida. Se `?vitrine=1` e `#exercito=...` coexistirem no boot, resolve `#exercito=...` para o estado base (`VIEW_SHARED` ou `PREP`) e abre o overlay `ALBUM` por cima; eventos `hashchange` são ignorados enquanto `mode === 'BATTLE'`.
*   **Persistência controlada:** `storage.save()` é chamado imediatamente ao terminar a batalha (`BATTLE_END` — gravando `unlockedStage`, `shells` e `paidKills` sem esperar a volta para `PREP`), ao entrar em `PREP` e após `buyUnit`, `moveOrMergeOrSwap`, `sellUnit`, `toggleMute` ou `resetProgress`. Derrota ou recarga da página **não mudam** `stageCompositions`; apenas **Recomeçar** (`resetProgress`) gera nova semente (`campaignSeed`), novas `stageCompositions` (composições fixas na Etapa 1; sorteadas por nível de poder na Etapa 2) e zera `paidKills`. Cada defensor (`familyId:level`) é registrado em `discoveredUnits` no momento da compra ou da fusão. O estado `VIEW_SHARED` nunca aciona `storage.save()`.
*   **Progressão linear:** não há seletor de fase; joga-se sempre a fase desbloqueada atual (`unlockedStage`).
*   **Invariantes de `PREP` (tabuleiro vazio e guarda de modo):** `buyUnit`, `moveOrMergeOrSwap` e `sellUnit` funcionam exclusivamente quando `mode === 'PREP'` (ignoradas em `BATTLE`, `RESULT` e `VIEW_SHARED`); quando `board.length === 0`, o botão **Lutar** fica desativado e `startBattle` é bloqueado; sempre que em `PREP` o tabuleiro estiver vazio e `shells < 10`, `shells` é completado automaticamente para `10`.
*   **Snapshot pré-batalha:** ao acionar **Lutar**, o `store` preserva uma cópia imutável do `board` de `PREP`; ao terminar a batalha (vitória ou derrota), a formação aliada volta intacta com vida cheia. Ao vencer a Fase 5, o estado `RESULT` apresenta a **Tela de Campeão** (comemoração com botão **Recomeçar**, e botão **Compartilhar** na Etapa 2, desativado com tabuleiro vazio).

### 3. Modelo de dados canônico (`units.js`, `stages.js`, `recipes.js`)

#### Tabuleiro 4×6 e prioridade de compra

*   Grid lógico com `4` colunas (`col: 0..3`, esquerda → direita) e `6` linhas (`row: 0..5`, topo → base):
    *   Linhas `0..2`: lado inimigo (`12` casas).
    *   Linhas `3..5`: lado aliado (`12` casas, índice `cell = (row - 3) * 4 + col`, `0..11`):
        *   Linha `3` (`cells 0..3`): frente — prioridade de compra do `siri`.
        *   Linha `4` (`cells 4..7`): meio — prioridade de compra da `gaivota`.
        *   Linha `5` (`cells 8..11`): fundo — prioridade de compra do `polvo`.
*   Qualquer defensor pode ser movido livremente para qualquer casa `0..11`. Ao comprar, busca-se a primeira casa livre na linha prioritária do papel; se cheia, usa-se a primeira casa livre restante em `0..11`. Se todas as 12 estiverem cheias, a compra é bloqueada.

#### Defensores, escalonamento e tabela de receitas

*   Unidades aliadas são identificadas pela chave estável `{ familyId, level }`, onde `familyId ∈ {'siri', 'gaivota', 'polvo'}` e `level ∈ {1, 2, 3}`, com os nomes de exibição e cores definidos em `units.js` *(nomes e desenhos ainda podem mudar após validação com a criança)*:

| `familyId` | Nível 1 | Nível 2 | Nível 3 | Cor |
| :--- | :--- | :--- | :--- | :--- |
| `siri` | Siri | Caranguejo-Aranha | Caranguejo Abissal | Vermelho |
| `gaivota` | Gaivota | Albatroz | Pássaro da Tempestade | Branco e azul |
| `polvo` | Lula | Polvo | Kraken | Roxo |

*   Multiplicadores por nível (sobre HP e dano base, arredondados com `Math.round`): `Nv1 = 1,0×`, `Nv2 = 2,2×`, `Nv3 = 4,8×`.
*   Atributos base provisórios (`units.js`):

| `familyId` | Papel / linha | HP Nv1 | Dano Nv1 | Intervalo (s) | Alcance (casas) | Veloc. (casas/s) | Especial |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `siri` | Tanque (frente) | 120 | 8 | 1,0 | 0,8 | 1,2 | — |
| `gaivota` | Área (meio) | 60 | 7 | 1,2 | 2,0 | 1,0 | Voo apenas visual (mesma regra de movimento); AoE em **todo ataque** raio `1,2 casa` centrado em `(target.x, target.y)` causando `100%` do dano uma única vez em cada inimigo vivo no raio, sem somar duas vezes no alvo principal (Nv1 ventinho em espiral, Nv2 redemoinho com areia, Nv3 tornado com nuvens e raios) |
| `polvo` | Atirador (fundo) | 50 | 13 | 1,2 | 5,0 | 0,8 | Projétil longo alcance |

*   **Indicador `ranged` em `units.js`:** cada entrada de defensor e inimigo declara o booleano `ranged` usado no evento `ATTACK` (`true` para `gaivota`, `polvo` e `coruja`; `false` para `siri`, `cobra`, `arvore`, `tatu` e `javali`).

*   **Economia de unidades:** compra fixa `10` conchas (saldo inicial `40`). Total investido por unidade: `Nv1 = 10`, `Nv2 = 20`, `Nv3 = 40`. Venda devolve `50%` do total investido (`5`, `10`, `20`).
*   **Tabela `recipes.js`:** mapeia `"${familyA}:${levelA}+${familyB}:${levelB}" -> { familyId, level }`. Na V1 contém as 6 fusões lineares (Nv1+Nv1→Nv2 e Nv2+Nv2→Nv3 para `siri`, `gaivota` e `polvo`). Arrastar/tocar sobre unidade sem receita correspondente realiza **swap** automático de casas.

#### Inimigos, chefe e composições fixas alinhadas desde a Etapa 1 (`stages.js`)

*   Atributos provisórios dos inimigos (`units.js`):

| `enemyId` | HP | Dano | Intervalo (s) | Alcance | Veloc. | Regra especial |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| `cobra` | 50 | 6 | 0,8 | 0,8 | 2,0 | Rápida corpo-a-corpo |
| `arvore` | 160 | 8 | 1,4 | 0,8 | 0,7 | Tanque lento |
| `coruja` | 70 | 9 *(fallback: 7)* | 1,2 | 3,0 | 1,2 | Mira o defensor vivo **mais distante** |
| `tatu` | 120 | 10 | 1,2 | 0,8 | 1,0 | Armadura `4` (`Math.max(1, dano - 4)`) |
| `javali` | 2000 *(inicial; calibrar 2000–4000)* | 60 | 1,5 | 1,2 | 0,6 | Sprite `2×`, barra no topo; **Pisada** (levanta areia) no 1º ataque e depois a cada 3 (`attackCount % 3 === 1`): `60` de dano no alvo principal e `40` nos demais defensores a até `1,5 casa` do alvo (sem somar no alvo; atinge apenas defensores, no mesmo tick) |

*   **Modelo de recompensas e `FIXED_STAGE_COMPOSITIONS` alinhados às regras de poder/posição/reward desde a Etapa 1:** cada inimigo da fase possui um `slotId` estável (`f{stageId}_{enemyId}_{n}`), coordenadas iniciais no lado inimigo (`col: 0..3`, `row: 0..2`, respeitando a linha preferida de cada espécie) e `reward` calculado pela fórmula inteira proporcional ao poder (`Math.floor(shellCap * power / totalPower)` com sobra no mais forte, desempate por maior `power` e depois menor `slotId`) cuja soma iguala o teto da fase. Cada `slotId` paga apenas na primeira vez em que cai (`!paidKills.includes(slotId)`):

| Fase (teto) | `slotId` | `enemyId` | `col` | `row` | `reward` |
| :--- | :--- | :--- | :---: | :---: | :---: |
| Fase 1 (`30`) | `f1_cobra_1` | `cobra` | 1 | 1 | 15 |
| Fase 1 (`30`) | `f1_cobra_2` | `cobra` | 2 | 1 | 15 |
| Fase 2 (`40`) | `f2_arvore_1` | `arvore` | 1 | 2 | 16 |
| Fase 2 (`40`) | `f2_cobra_1` | `cobra` | 0 | 1 | 8 |
| Fase 2 (`40`) | `f2_cobra_2` | `cobra` | 2 | 1 | 8 |
| Fase 2 (`40`) | `f2_cobra_3` | `cobra` | 3 | 1 | 8 |
| Fase 3 (`50`) | `f3_arvore_1` | `arvore` | 1 | 2 | 16 |
| Fase 3 (`50`) | `f3_coruja_1` | `coruja` | 0 | 0 | 10 |
| Fase 3 (`50`) | `f3_coruja_2` | `coruja` | 3 | 0 | 10 |
| Fase 3 (`50`) | `f3_cobra_1` | `cobra` | 0 | 1 | 7 |
| Fase 3 (`50`) | `f3_cobra_2` | `cobra` | 2 | 1 | 7 |
| Fase 4 (`60`) | `f4_tatu_1` | `tatu` | 0 | 2 | 14 |
| Fase 4 (`60`) | `f4_tatu_2` | `tatu` | 3 | 2 | 12 |
| Fase 4 (`60`) | `f4_arvore_1` | `arvore` | 1 | 2 | 10 |
| Fase 4 (`60`) | `f4_arvore_2` | `arvore` | 2 | 2 | 10 |
| Fase 4 (`60`) | `f4_coruja_1` | `coruja` | 1 | 0 | 7 |
| Fase 4 (`60`) | `f4_coruja_2` | `coruja` | 2 | 0 | 7 |
| Fase 5 (`0`) | `f5_javali_1` | `javali` | 1 | 1 | 0 |
| Fase 5 (`0`) | `f5_cobra_1` | `cobra` | 0 | 1 | 0 |
| Fase 5 (`0`) | `f5_cobra_2` | `cobra` | 3 | 1 | 0 |

*(Corte de contingência na Fase 4: se `tatu` for removido do escopo em `units.js`/`stages.js`, manter `f4_arvore_1` em `(1, 2, reward: 12)`, `f4_arvore_2` em `(2, 2, reward: 12)`, `f4_coruja_1` em `(1, 0, reward: 9)`, `f4_coruja_2` em `(2, 0, reward: 9)`, `f4_cobra_1` em `(0, 1, reward: 6)`, `f4_cobra_2` em `(2, 1, reward: 6)` e `f4_cobra_3` em `(3, 1, reward: 6)` — poder total `20`, dentro de `[18..22]`, e soma `60` pela mesma fórmula proporcional.)*

#### Fases variadas por nível de poder (Etapa 1 fixo em `stageCompositions`; Etapa 2 sorteio em `stageGenerator.js`)

*   **Entrega e calibração:** na **Etapa 1 (primeira versão)**, usam-se as composições fixas acima (`FIXED_STAGE_COMPOSITIONS`), **já guardadas no salvamento** no campo `stageCompositions`; na **Etapa 2**, ativa-se o sorteio conforme as regras abaixo. Todos os valores de poder, limites e alvos abaixo são **valores iniciais, a calibrar no simulador**.
*   **Poder e limites por inimigo (`ENEMY_POWER_RULES`):**

| Inimigo (`enemyId`) | Poder | Máximo por fase | Posição (`row` em `0..2`) |
| :--- | :---: | :---: | :--- |
| Cobra Malandra (`cobra`) | 2 | 3 | Meio (`row: 1`) |
| Coruja Sombria (`coruja`) | 3 | 2 | Fundo (`row: 0`) |
| Árvore Malvada (`arvore`) | 4 | 2 | Frente (`row: 2`) |
| Tatu-bola (`tatu`) | 5 | 2 | Frente (`row: 2`) |

*   **Posicionamento:** `"Frente"` é a linha mais próxima dos defensores (`row: 2`). A coluna (`0..3`) é sorteada entre as casas livres da linha preferida; se a linha estiver cheia, usa-se a linha vizinha livre (`Frente → Meio → Fundo`; `Fundo → Meio → Frente`; `Meio → Frente/Fundo`). Na Fase 5, o **Javali Colossal** permanece fixo em `(col: 1, row: 1)` com `reward: 0` fora da soma, e essa casa é marcada ocupada antes de posicionar a escolta.
*   **Fases (`STAGE_GENERATION_RULES`, margem de 10% sobre o alvo, apenas somas inteiras):**

| Fase | Poder alvo | Soma aceita | Inimigos permitidos | Obrigatório |
| :---: | :---: | :---: | :--- | :--- |
| 1 | 4 | 4 | Cobra, Árvore | nenhum *(produz 2 multiconjuntos: `2 Cobras` ou `1 Árvore`, calibráveis no simulador)* |
| 2 | 10 | 9 a 11 | Cobra, Árvore | 1 Árvore |
| 3 | 14 | 13 a 15 | Cobra, Árvore, Coruja | 1 Coruja |
| 4 | 24 | 22 a 26 | Todos os comuns | 1 Tatu-bola |
| 5 | 4 (escolta) | 4 | Cobra, Árvore | Javali Colossal fixo, fora da soma |

*(Regra de corte de contingência na Fase 4: se `tatu` for removido do escopo em `units.js`/`stages.js`, ajustar `STAGE_GENERATION_RULES` da Fase 4 para `permitidos: Cobra, Árvore, Coruja`, `obrigatório: 1 Árvore + 1 Coruja` e `alvo: 20 [18..22]`.)*

*   **Regras de geração, persistência e recompensas:**
    1. Sortear as 5 fases **uma vez, no início da campanha**, a partir de uma semente (`campaignSeed`), e salvar em `stageCompositions` (sorteio uniforme via Mulberry32 sobre os multiconjuntos válidos de cada fase, gerando `slotId` único no formato `f{stageId}_{enemyId}_{n}` a partir de `n = 1`; `listAllStageCompositions(stageId)` enumera multiconjuntos válidos com posicionamento canônico determinístico).
    2. Derrota ou recarga da página **não mudam** a composição salva.
    3. **Recomeçar** gera nova semente, novas composições e zera `paidKills`.
    4. O teto de conchas (`shellCap`: `30 / 40 / 50 / 60 / 0`) de cada fase é dividido entre os inimigos conforme o poder, em números inteiros (`Math.floor(shellCap * power / totalPower)`). A sobra vai para o mais forte (desempate determinístico: maior `power`, depois menor índice/`slotId`). Na Fase 5 (`shellCap = 0`), o Javali Colossal fica fora da soma com `reward: 0`.
    5. Composição salva inválida (ou ausente) é substituída pela composição fixa da fase (`FIXED_STAGE_COMPOSITIONS[stageId]`).
    6. O sorteio fica em módulo puro (`src/core/stageGenerator.js`), sem Phaser, usando gerador com semente (Mulberry32).

### 4. Motor de simulação determinística (`sim.js`) e balanceamento CLI

*   **Determinismo absoluto:** sem `Math.random()`, sem `Date.now()`, sem dependências de DOM ou Phaser. Passo fixo `TICK_MS = 50` (`dt = 0.05 s`) e limite duro `MAX_BATTLE_MS = 45000`.
*   **Coordenadas contínuas, estado inicial e IDs:** espaço `[0..4] × [0..6]` em unidades de casa; cada unidade nasce no centro `(col + 0.5, row + 0.5)` com `id` numérico atribuído em ordem **row-major** (`row 0..5`, `col 0..3`): inimigos primeiro (`id = 1..E`) e aliados depois (`id = E+1..E+A`). Em `createBattleState`, toda unidade inicia com `attackCooldownMs = 0` e com seu alvo inicial resolvido para definir o estado inicial (`ATTACKING` se `dist(u, target) <= u.range`, caso contrário `MOVING`).
*   **Seleção de alvo (sticky):**
    *   Padrão: inimigo vivo de menor distância euclidiana; desempate `menor HP atual → menor id numérico`.
    *   `coruja`: defensor vivo de maior distância euclidiana; mesmo desempate `menor HP atual → menor id numérico`.
    *   O alvo só troca quando morre, **sem resetar** `attackCooldownMs`.
*   **Ordem intra-tick em `stepBattle(simState)`:**
    1. Avança `elapsedMs += 50` e `tick += 1`.
    2. Atualiza alvos (em ordem crescente de `id`) para unidades cujo alvo morreu ou está indefinido.
    3. Decrementa `attackCooldownMs = Math.max(0, attackCooldownMs - 50)` para toda unidade viva (em `MOVING` ou `ATTACKING`).
    4. **Movimento, separação e histerese:** captura um **snapshot das posições `(x, y)` de todas as unidades vivas do início do tick** antes de atualizar qualquer coordenada. Cada unidade opera em `MOVING` ou `ATTACKING` (`ATTACKING → MOVING` apenas se o alvo morrer com próximo alvo fora de alcance ou se `dist(u, target) > u.range + 0.2`, medida sobre o snapshot). Para toda unidade em `MOVING`, a direção ao alvo (`dir`), a separação suave (raio mínimo **`0,6 casa`**, aplicada **somente** contra **outras unidades vivas da mesma equipe também em `MOVING`**, ignorando unidades paradas em `ATTACKING` para evitar deadlock corpo-a-corpo, com peso linear `(0.6 - d) / 0.6`, limite de magnitude `<= 1,0` em `sep` antes do fator de mistura `0.5` sobre `dir` em `normalize(dir + 0.5 * sep)`, fallback `dist === 0` usando `(-1, 0)` para o menor `id` e `(+1, 0)` para o maior `id`, e proteção contra vetor nulo usando `dir` se `|dir + 0.5 * sep| < 1e-6` e sem deslocamento se `dist(u, target) < 1e-6`, evitando `NaN`) e o deslocamento são calculados **exclusivamente a partir desse snapshot das posições do início do tick** (sem ler coordenadas parcialmente atualizadas durante o tick). As novas posições (com clamp na caixa `[0.35, 3.65] × [0.35, 5.65]`) são aplicadas **simultaneamente** ao final do passo; só então verifica-se `dist(u, target) <= u.range` com as posições finais do passo 4 para transicionar `MOVING → ATTACKING`, permitindo ataque imediato no passo seguinte caso `attackCooldownMs === 0`.
    5. **Ataques e resolução simultânea:** lê snapshot dos vivos no início do passo; toda unidade em `ATTACKING` com `attackCooldownMs === 0` executa ataque (`attackCount += 1`, `attackCooldownMs = attackIntervalMs`), aplicando armadura (`Math.max(1, danoBruto - armadura)`) por golpe antes de atualizar `hp = Math.max(0, hp - dano)` (garantindo `remainingHp >= 0`), e processando mortes ao fim do tick com emissão de no máximo **um único evento `KILL`** por unidade abatida (na transição `alive: true → false`, sem duplicar `slotId` em `killedSlotIds`) e `CASTLE_STATE` / `BATTLE_END`. `gaivota` aplica AoE em todo ataque (`100%` do dano uma única vez por inimigo vivo a `<= 1,2` de `(target.x, target.y)`, sem duplicar no alvo); `javali` aplica **Pisada** quando `attackCount % 3 === 1` (`60` no alvo principal e `40` nos demais defensores a `<= 1,5` de `(target.x, target.y)`, sem somar no alvo).
*   **Contrato de passo (`stepBattle(simState)`):** avança 1 tick (`50 ms`) e retorna um array de eventos determinísticos consumidos por `ArenaScene` e agregados pelo runner Node:
    *   `ATTACK`: `{ type: 'ATTACK', tick, attackerId, attackerTeam, attackerKind, targetId, from: { x, y }, to: { x, y }, ranged, special }` (`special: null | 'gaivota_aoe' | 'javali_stomp'`)
    *   `AOE`: `{ type: 'AOE', tick, attackerId, attackerKind, attackerLevel, center: { x, y }, radius, special }`
    *   `DAMAGE`: `{ type: 'DAMAGE', tick, attackerId, targetId, amount, remainingHp, maxHp }`
    *   `KILL`: `{ type: 'KILL', tick, targetId, team, slotId, enemyId }`
    *   `CASTLE_STATE`: `{ type: 'CASTLE_STATE', tick, state }` (`'intact' | 'cracked' | 'collapsed'`)
    *   `BATTLE_END`: `{ type: 'BATTLE_END', tick, outcome, elapsedMs, killedSlotIds }`
*   **Condição de fim, empate e economia pós-batalha:**
    *   Todos os inimigos mortos **e** ao menos `1` defensor vivo → `WIN` (desbloqueia `Math.min(5, unlockedStage + 1)`).
    *   Todos os defensores mortos (inclusive empate quando os dois lados caem no mesmo tick) ou `elapsedMs >= 45000` com inimigo vivo → `LOSS`; após creditar primeiro os abates inéditos (`killedSlotIds`), `shells` é ajustado para `Math.max(shells, 10)` sem limite de vezes por fase.
    *   O resultado (`unlockedStage`, `shells`, `paidKills`) é persistido imediatamente no `BATTLE_END`.
*   **Runner Node (`scripts/balance.mjs`):** importa `sim.js`, `units.js`, `stages.js` e `board.js` na **Etapa 1** (usando `FIXED_STAGE_COMPOSITIONS`) e adiciona `stageGenerator.js` na **Etapa 2** para varredura de composições; para cada fase `1..5`, gera `100` formações distintas dentro do orçamento esperado da fase (`40 / 70 / 110 / 160 / 220` conchas) usando PRNG seeded determinístico (Mulberry32), avaliando também um cenário de teto após farming para validar o tempo máximo da luta contra o chefe e suportando `overrides` opcionais em `createBattleState` (`enemyHp`, `enemyDamage`) para calibrar o HP do Javali Colossal (`2000–4000`, meta `15–25 s` na mediana da F5), taxas-alvo de vitória (F1 `> 80%`, F2 `60–80%`, F3 `55–75%`, F4 `50–70%`, F5 `40–60%`) e fallback da Coruja (`9 → 7` caso sobrevivência da retaguarda na F3 `< 50%` nos primeiros `5 s` ou win-rate F3 `< 50%`).

### 5. Camada de renderização da arena (Phaser 4.3)

Todas as integrações seguem as regras do `phaser4-core` (Phaser `4.3.0`), proibindo APIs removidas do Phaser 3 (`preFX`, `postFX`, `setPipeline`, `setTintFill`, `Phaser.Geom.Point`, `Math.PI2`, `tweens.timeline`):

*   **Configuração do `Phaser.Game` (`createArena.js`):**
    *   `type: Phaser.AUTO` (WebGL com fallback automático para Canvas na 4.3).
    *   `physics` omitido (sem motor de física).
    *   `scale: { parent: 'arena-host', mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 840 }` — a resolução lógica maior que o tamanho CSS em celulares entrega renderização nítida em telas HiDPI 2×/3× sem `resolution` (removido no v4). O `#arena-host` possui altura flexível (`flex: 1; min-height: 0; width: 100%` na coluna flex `#app`), sem padding CSS nem override de tamanho no `<canvas>`.
    *   `input: { activePointers: 1, keyboard: false, gamepad: false }`, `disableContextMenu: true`.
    *   Injeção de `store` em `callbacks.preBoot` (`game.registry.set('store', store)`) e destruição limpa em HMR do Vite com guarda (`if (import.meta.hot) { import.meta.hot.dispose(() => game.destroy(true)); }`).
*   **Cenas (`BootScene` → `ArenaScene`):**
    *   `BootScene` carrega as 9 imagens WebP de defensores (1 por evolução), 5 inimigos, 3 estados do Castelo e fundo da praia; na **Etapa 2**, carrega também os 5 SFX em `.mp3`/`.m4a` e a música de fundo `musica.m4a` (AAC, loop) sem disparar requests/retries na Etapa 1. Sem depender apenas de `Phaser.Loader.Events.FILE_LOAD_ERROR`, verifica em `create()` se cada textura esperada existe (`!this.textures.exists(key)`) e gera uma textura provisória em memória via `Graphics.generateTexture()` para qualquer imagem ausente.
    *   `ArenaScene` renderiza fundo da praia, grid 4×6 fixo no canvas `720×840` (`gridX = 48`, `gridY = 24`, `cellW = 156`, `cellH = 116`, área `624×696`), Castelo de Areia ancorado na faixa inferior (`x = 360`, `y: 720..840`, 3 estados visuais: `intact`, `cracked` quando aliados vivos `<= 50%`, `collapsed` na derrota), os defensores e, já durante `PREP`, os inimigos da fase atual posicionados nas linhas `0..2` (somente leitura para planejamento). Os sprites dos defensores são normalizados para `displaySize` base `~92 px` (`<= 0,80 × min(cellW, cellH)` em `Nv2 = 1,0×`, garantindo `Nv1 ~78 px` e `Nv3 ~115 px <= cellH` sem invadir casa vizinha a partir de viewport `320 px`); já o `Javali Colossal` (`2,0× ~184 px`) pode ultrapassar visualmente sua casa, pois a restrição de não sobrepor aplica-se apenas aos defensores. Cada unidade exibe indicador de estrelas e barra de HP.
*   **Diretrizes visuais dos sprites e voo da ave:** *(nomes e desenhos ainda podem mudar após validação com a criança)*
    *   **Caranguejo (`siri`):** pernas grossas e recolhidas, carapaça pesada, pinças grandes e olhos expressivos; sem castelo nas costas e sem aparência de aranha.
    *   **Continuidade:** cada família mantém a mesma cor (`siri` vermelho, `gaivota` branco e azul, `polvo` roxo) e o mesmo rosto nos três níveis.
    *   **Albatroz (`gaivota` Nv2):** silhueta própria, com asas longas e meio erguidas, sem ser uma gaivota ampliada.
    *   **Kraken (`polvo` Nv3):** herói simpático, sem cara de vilão.
    *   **Tela pequena:** nenhum sprite de defensor deve cobrir a casa vizinha (o chefe `Javali Colossal` em `2×` pode ultrapassar visualmente sua casa).
    *   **Voo da ave (`gaivota`):** regra de movimento em `sim.js` idêntica à dos demais; o voo é apenas visual (flutua baixo, com sombra na areia, leve movimento de sobe e desce e asas batendo mesmo parada).
*   **Entrada de preparação (`PREP`):**
    *   `this.input.dragDistanceThreshold` configurado entre `24` e `32` px lógicos (valor a calibrar em teste tátil no celular) distingue toque curto (tap-to-select + tap-to-move/merge) de arraste (`Phaser.Input.Events.GAMEOBJECT_DRAG_*`), operando exclusivamente em `mode === 'PREP'`.
    *   Durante drag por toque (`pointer.wasTouch`), o sprite acompanha o dedo com deslocamento vertical relativo à altura da célula (`-0.4 * cellH` em coordenadas lógicas Phaser), limitado (clamped) à área do grid aliado (`row 3..5`, `col 0..3`) e tratando `Phaser.Input.Events.POINTER_UP_OUTSIDE` caso o dedo saia de `#arena-host`. Ao soltar, a casa de destino é calculada pela posição lógica final do **sprite** (incluindo o offset), nunca pela posição bruta do dedo/ponteiro.
    *   Destaque de pares fundíveis unificado para WebGL e Canvas: anel dourado pulsante com `this.add.circle` + `this.tweens.add` (sem ramificação WebGL-only).
*   **Feedback visual de combate (`BATTLE`):**
    *   Loop de `update(time, delta)` avança o acumulador como `accumulator += delta * speedMultiplier` e consome passos fixos de `50 ms` (`while (accumulator >= 50)`) para `speedMultiplier` (`1` ou `2` em `?debug=1`), sincronizando também `this.tweens.timeScale = speedMultiplier` (tweens têm relógio próprio no Phaser 4).
    *   Todo evento `ATTACK` gera leitura explícita de quem atacou quem: golpe curto (`this.tweens.chain`) no corpo-a-corpo, projétil rápido (`<= 80–100 ms`) da origem ao alvo no ataque à distância com tween curto de morte/fade-out (`~120 ms`) no sprite ao receber `KILL` antes de `destroy()` (mantendo `ArenaScene` sincronizada ao tick sem fila visual paralela), efeito expansivo no chão no raio exato da AoE (`1,2` da `gaivota` por nível: Nv1 ventinho em espiral, Nv2 redemoinho com areia, Nv3 tornado com nuvens e raios; `1,5` do Javali Colossal com **Pisada** levantando areia) e flash de impacto compatível com WebGL e Canvas (pulso curto de `alpha` + escala ou overlay circular claro, sem usar `setTint`/`setTintMode` pois `Tint` é exclusivo WebGL no Phaser 4.3).
*   **Áudio (Etapa 2) e limpeza:**
    *   Efeitos one-shot via `this.sound.play(key)` somente se o áudio existir no cache (`this.cache.audio.exists(key)`); disparos também são ignorados enquanto `this.sound.locked === true` para evitar rajada acumulada no primeiro toque. `this.sound.setMute(muted)` sincronizado com o `store`.
    *   Todos os listeners externos (`this.scale`, `this.game.events`, `this.sound`, `store`) são removidos em `Phaser.Scenes.Events.SHUTDOWN`.

### 6. UI HTML/CSS, layout 9:16 e controles mobile

*   **Contêiner responsivo:** viewport raiz com `height: 100dvh`, `overflow: hidden` e fundo de moldura de praia no desktop; coluna central do jogo travada em `aspect-ratio: 9 / 16` com safe areas (`env(safe-area-inset-*)`).
*   **CSS obrigatório anti-gesto:** `touch-action: none`, `overscroll-behavior: none`, `user-select: none` e `-webkit-touch-callout: none` no contêiner do jogo.
*   **Divisão da tela 9:16:**
    *   **HUD topo:** barra única em 1 linha com fase atual (`Fase X/5`, sempre a fase desbloqueada, sem seletor de fase), saldo de conchas (`🐚`) e botão de engrenagem (`⚙️`); barra de vida do Javali Colossal como overlay no topo da arena (exibida somente durante batalha na Fase 5).
    *   **Menu de pausa (engrenagem `⚙️`):** modal `Menu (jogo pausado)` com `Continuar`, `Álbum` (desativado durante `BATTLE`), `Compartilhar` (desativado com o tabuleiro vazio), `Som: ligado/mudo` (persistido) e, separado ao final, `Recomeçar` (toque 2x para confirmar em janela de `3 s`, desativado durante `BATTLE`). Com o menu aberto, a simulação e os tweens da arena ficam pausados e o tempo pausado não conta para o limite de `45 s`.
    *   **Arena centro:** `<div id="arena-host">` dedicado exclusivamente ao canvas Phaser (`720×960`, `Scale.FIT` com `ResizeObserver`), ocupando toda a largura e altura restantes mantendo a proporção, com altura flexível (`flex: 1; min-height: 0; width: 100%`) em `#app` (`display: flex; flex-direction: column`).
    *   **Loja e ação base:** 3 botões compactos de compra (`Siri`, `Gaivota`, `Lula`, custo `🐚 10`, ativos apenas em `PREP` e desabilitados se conchas `< 10` ou tabuleiro cheio), linha única de altura fixa (`46 px`) onde o botão **Lutar** mantém largura fixa e o botão contextual **Vender (+X)** aparece no espaço ao lado apenas ao selecionar uma unidade com um toque em `PREP` (sem arraste para vender e sem redimensionar a arena), modal de resultado (`Vitória` / `Derrota` e **Tela de Campeão** ao vencer a Fase 5 com título `"Campeão da Praia!"`, banner visual de troféu/estrelas, botão **Recomeçar** e botão **Compartilhar** na Etapa 2 usando `navigator.share` com fallback `navigator.clipboard.writeText` + toast `"Link copiado!"`). Os créditos (somente primeiro nome/apelido da criança) ficam no rodapé do modal **Álbum da Praia**.
*   **Etapa 2 na UI:**
    *   Onboarding sem texto na Fase 1: ícone de mãozinha animada via CSS indicando comprar → fundir → Lutar enquanto `!hasCompletedFirstBattle && unlockedStage === 1 && paidKills.length === 0`, ocultando-se ao concluir o 1º combate na sessão.
    *   `?debug=1`: barra compacta no topo com `+50 conchas`, `Pular Fase` e alternância `1× / 2×`.

### 7. Persistência cirúrgica (`storage.js`) e compartilhamento seguro (`share.js`)

#### Schema de persistência e recuperação cirúrgica

*   Interface síncrona `load(): SaveState`, `save(state): void` e `clear(): void` sobre `localStorage` (chave `dca_save_v1`, `createStorage(adapter = globalThis.localStorage)` esperando `{ getItem, setItem, removeItem }`) encapsulada em `try/catch` com fallback em memória.
*   Formato gravado (`schemaVersion: 2`):

```json
{
  "schemaVersion": 2,
  "updatedAt": "2026-12-12T22:00:00.000Z",
  "campaignSeed": 1,
  "unlockedStage": 1,
  "board": [
    { "cell": 0, "familyId": "siri", "level": 1 }
  ],
  "shells": 40,
  "paidKills": ["f1_cobra_1"],
  "stageCompositions": {
    "1": [
      { "slotId": "f1_cobra_1", "enemyId": "cobra", "col": 1, "row": 1, "reward": 15 },
      { "slotId": "f1_cobra_2", "enemyId": "cobra", "col": 2, "row": 1, "reward": 15 }
    ]
  },
  "discoveredUnits": ["siri:1", "gaivota:1"],
  "muted": false,
  "musicVolume": 0.35,
  "sfxVolume": 1,
  "childNickname": ""
}
```

*   **Validação campo a campo no `load()`:**
    1. Se JSON inválido ou `schemaVersion !== 2`, inicia estado padrão limpo (`unlockedStage: 1`, `shells: 40`, `board: []`, `campaignSeed` inicial e `stageCompositions` com composições fixas na Etapa 1 ou sorteadas na Etapa 2).
    2. `unlockedStage`: inteiro clamped em `1..5` (preservado mesmo se itens de `board` forem descartados).
    3. `campaignSeed`: inteiro não negativo válido (se ausente/inválido, gera nova semente inteira).
    4. `stageCompositions`: valida cada fase `"1".."5"` (estrutura de slots `{ slotId, enemyId, col, row, reward }`, casas inimigas `0..3 × 0..2` sem colisão, soma de `reward === shellCap` e Javali Colossal fixo na Fase 5 — usando validação puramente estrutural na Etapa 1 sem importar `stageGenerator.js`, e aplicando regras de poder/limites/obrigatórios/linha preferida/fórmula proporcional na Etapa 2; como `FIXED_STAGE_COMPOSITIONS` já nasce alinhada a essas regras na Etapa 1, saves da Etapa 1 satisfazem integralmente a validação da Etapa 2 sem ramo legado); qualquer fase ausente ou inválida é substituída individualmente pela composição fixa da fase (`FIXED_STAGE_COMPOSITIONS[stageId]`).
    5. `board`: mantém apenas entradas com `cell` inteiro `0..11` sem duplicata, `familyId` presente em `units.js` e `level ∈ {1, 2, 3}`; descarta apenas entradas inválidas.
    6. `paidKills`: mantém apenas strings que correspondam a um `slotId` existente nas `stageCompositions` efetivas (já sanitizadas) da campanha atual (remove automaticamente órfãos, inclusive em fallback ou corte de contingência).
    7. `discoveredUnits`: mantém apenas chaves `"familyId:level"` válidas.
    8. `shells`: inteiro `>= 0` (fallback `0`); `muted`: booleano (fallback `false`).
    9. **Trava anti-soft-lock pós-recuperação:** **somente** se o `load()` descartou algum item corrompido e após a limpeza `board.length === 0` com `shells < 40`, define `shells = 40`. Um save válido com tabuleiro vazio não recebe esse complemento (aplicando-se apenas a regra de `PREP`: tabuleiro vazio com `shells < 10` completa para `10`).

#### Codec e validação de `#exercito=...` e `?vitrine=1`

*   **Formato de hash compacto:** `#exercito=v1:s.2.0,g.1.5,p.3.10` (`s = siri`, `g = gaivota`, `p = polvo`, nível `1..3`, casa `0..11`). Formato curto para links de WhatsApp, sem JSON arbitrário.
*   **Regras de validação rígida (`parseSharedArmy(hash)`):**
    *   Comprimento máximo total da hash: `160` caracteres.
    *   Prefixo obrigatório `v1:`, seguido de `1` a `12` tokens separados por `,`.
    *   Cada token validado por regex estrita `/^[sgp]\.[1-3]\.(1[01]|[0-9])$/`.
    *   Rejeição imediata se houver célula repetida.
*   **Comportamento seguro:** payload válido entra em `VIEW_SHARED` (exibe o exército compartilhado na arena com botão **Jogar**, cuja camada UI limpa `#exercito=` do endereço com `history.replaceState` ao chamar `store.exitSharedView()` e retorna ao save local sem gravar no `localStorage`). Payload inválido mostra aviso discreto, a UI limpa a hash com `history.replaceState` e segue para `PREP` normalmente.
*   **Álbum da Praia (`?vitrine=1`):** abre o catálogo visual exibindo todas as criaturas e suas frases engraçadas diretamente (sem exigir progresso salvo); ao abrir o Álbum dentro do jogo normal, os defensores refletem `discoveredUnits` e os invasores da floresta exibem desbloqueados os que aparecem em fases `<= unlockedStage` (sem expandir `discoveredUnits`).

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
*   **Motivo da rejeição:** Rejeitado pelo autor: substituído pelo save completo (`schemaVersion: 2`) com validação cirúrgica campo a campo e recuperação até `40` conchas quando o descarte de itens corrompidos deixar `0` unidades.

### Alternativa D: Limite de 2–3 recargas no `saldo < 10` após derrota

*   **Prós:** cria pressão econômica adicional contra derrotas repetidas na mesma fase.
*   **Contras:** pode colocar uma criança em estado de bloqueio (soft-lock), violando o critério de nunca ficar sem poder continuar.
*   **Motivo da rejeição:** Rejeitado pelo autor: o ganho já é naturalmente limitado a `1` unidade por derrota, pelas `12` casas do tabuleiro e pelo teto de nível `3`.

### Alternativa E: Calibragem inicial do Javali Colossal (`900 HP`, `25` dano, Pisada só no 3º ataque)

*   **Prós:** parâmetros menores e aparentemente menos punitivos à primeira vista.
*   **Contras:** no stress-test numérico, um exército de Fase 5 poderia derrubar o Javali Colossal antes mesmo da 1ª Pisada, anulando o clímax da Fase 5.
*   **Motivo da rejeição:** Rejeitado pelo autor: substituído por `2000 HP` inicial (calibrável entre `2000` e `4000` no simulador), `60` de dano normal e **Pisada** no 1º ataque e a cada 3 ataques, mirando luta de `15–25 s` com exército típico (sempre `< 45 s`).

### Alternativa F: Recompensa fixa por espécie em `units.js` + teto de corte

*   **Prós:** cada espécie pagaria o mesmo valor em qualquer fase e `paidKills` ficaria independente de posição/slot.
*   **Contras:** incompatível com os tetos definidos para F1 (`2 Cobras`, teto `30`) e F2 (`3 Cobras + 1 Árvore`, teto `40`) sem gerar corte parcial no último abate de F2 ou deixar F1 abaixo de `30`.
*   **Motivo da rejeição:** Rejeitado pelo autor: adotada a recompensa por `slotId` nomeado na fase, cuja soma iguala exatamente o teto `30/40/50/60`.

### Alternativa G: Outros gêneros, engines, layouts ou backend na V1

*   **Prós:** algumas opções expandem profundidade mecânica (plataforma/Tower Defense em tempo real, 4 elementos com fusão cruzada, grid 4×8 em paisagem, 4 faixas, castelo como entidade com HP, Godot Web/KAPLAY, persistência/compartilhamento via Supabase) ou mudam o estilo visual (3D estilo Minecraft).
*   **Contras:** aumentam escopo acima da janela de entrega, pioram ergonomia em uso vertical no celular (paisagem/4×8), introduzem risco de propriedade intelectual (estilo Minecraft) ou exigem infraestrutura e conformidade de dados infantis (Supabase/contas).
*   **Motivo da rejeição:** Rejeitado pelo autor (ou adiado para V2): V1 prioriza entrega jogável rápida, retrato 9:16 no celular, zero servidor e conformidade de privacidade infantil.

### Alternativa H: Manter `FIXED_STAGE_COMPOSITIONS` manuais da Etapa 1 com validador relaxado ou allowlist de legado na Etapa 2

*   **Prós:** preserva os valores manuais de `reward` na F3/F4 e Cobras posicionadas em `row: 2` nas fases iniciais da Etapa 1.
*   **Contras:** mantém duas convenções diferentes entre Etapa 1 e Etapa 2, exige ramo especial de legado ou relaxa a validação de `stageCompositions` no `load()`.
*   **Motivo da rejeição:** Rejeitado pelo autor: alinhar `FIXED_STAGE_COMPOSITIONS` às linhas preferidas e à divisão proporcional de poder desde a Etapa 1 unifica o contrato entre Etapa 1 e Etapa 2 sem ramo legado.

### Alternativa I: Raio de separação suave de `0,45 casa` em `sim.js`

*   **Prós:** gera menos empurrão lateral quando 3–4 unidades corpo-a-corpo cercam 1 único alvo em um grid de 4 colunas.
*   **Contras:** permite maior sobreposição parcial entre sprites grandes (`Nv3`) em movimento em telas pequenas e diverge do valor `0,6 casa` definido no brief.
*   **Motivo da rejeição:** Rejeitado pelo autor: mantido `0,6 casa` alinhado ao brief para preservar legibilidade visual das criaturas em movimento.

### Alternativa J: Pisada do Javali Colossal com `40` uniforme (substituindo `60`) ou `100` (`60 + 40`) no alvo principal

*   **Prós:** valor único em área (`40`) simplifica a leitura da regra; soma (`100`) torna o golpe especial sempre mais forte que o ataque normal contra qualquer alvo.
*   **Contras:** `40` uniforme reduz o dano da Pisada abaixo do ataque normal (`60`) contra um tanque isolado; `100` no alvo principal cria pico excessivo logo no 1º ataque sobre defensores Nv1/Nv2, comprimindo a janela de `15–25 s`.
*   **Motivo da rejeição:** Rejeitado pelo autor: adotado `60` no alvo principal e `40` nos demais defensores a até `1,5 casa` do alvo no mesmo tick (sem somar no alvo).

--------------------------------------------------------------------------------

## Risks & Limits

*   **Exposição de `?debug=1` em produção estática:** qualquer usuário com a query string ativa `+50 conchas`, `Pular Fase` e `2×`. Mitigação aceita: jogo 100% client-side sem backend, ranking ou compras reais; o modo atende testes manuais de balanceamento no celular.
*   **Orçamento de assets (`< 3 MB`) e fallback silencioso:** 18+ imagens WebP e áudios podem exceder `3 MB` ou falhar em rede instável (mascarados por texturas provisórias via `Graphics.generateTexture()`). Mitigação: inspecionar tamanho final de `dist/` no `npm run build` (esperando chunk único do Phaser `~1.5 MB` > `500 kB`) e manter logs de erro de carregamento.
*   **Concorrência entre múltiplas abas:** duas abas abertas sobrescrevem `dca_save_v1` em modelo *last-write-wins*. Limite aceito para jogo infantil local sem sincronização remota.
*   **Atrito de recuperação após venda em massa em fases avançadas:** não existe soft-lock matemático porque `LOSS` devolve o tabuleiro intacto e garante `Math.max(shells, 10)` sem limite por fase, porém vender todo o time na Fase 4 com `50%` de reembolso (sem seletor para voltar às Fases 1–3) exige várias derrotas seguidas para recompor o exército. Mitigação aceita: a venda já exige 2 toques explícitos (selecionar unidade → **Vender (+X)**).
*   **Atraso de aproximação com separação `0,6 casa` ao cercar o chefe em 4 colunas:** melees laterais podem demorar mais para entrar no alcance `0,8` contra 1 único alvo em `4` colunas. Mitigação: verificar a distribuição de duração das lutas da Fase 5 em `scripts/balance.mjs` (tanto no orçamento esperado quanto em cenário de teto após farming) e calibrar o HP do Javali (`2000–4000`) se necessário.

--------------------------------------------------------------------------------

## Non-Functional Requirements

*   **Privacidade infantil e segurança (LGPD / ECA):** zero contas, login, analytics, cookies, anúncios ou chamadas de rede para backend; créditos exibem apenas primeiro nome/apelido da criança; hash `#exercito=...` é estritamente validada por tamanho (`<= 160` chars), regex e allowlist sem `eval`/`JSON.parse` de texto livre, sem inserção via `innerHTML` e sem nunca gravar no `localStorage` do visitante.
*   **Desempenho e orçamento de entrega mobile:** bundle de produção total `< 3 MB` (WebP transparente `256×256` para criaturas comuns e `512×512` para chefe/castelo); simulação em tick fixo de `50 ms` sem física pesada; renderização com fallback automático WebGL → Canvas (`Phaser.AUTO`) e destaque visual compatível com ambos sem caminho exclusivo WebGL.
*   **Ergonomia touch e resiliência de sessão:** CSS defensivo (`touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none`, `height: 100dvh`, `env(safe-area-inset-*)`); persistência encapsulada em `try/catch` com fallback em memória para modo privado/cota esgotada e recuperação cirúrgica que preserva `unlockedStage` e evita soft-lock.

--------------------------------------------------------------------------------

## Additional Resources

*   Brief de brainstorm consolidado: [defensores-do-castelo-de-areia.md](./defensores-do-castelo-de-areia.md)
*   Skills oficiais Phaser `4.3.0` instaladas no repositório: `phaser4-core`, `game-setup-and-config`, `scale-and-responsive`, `scenes`, `loading-assets`, `input-keyboard-mouse-touch`, `tweens`, `audio-and-sound`, `graphics-and-shapes`, `groups-and-containers`, `sprites-and-images`.

## Future Improvements

*   **Fusão cruzada entre famílias (V2):** expandir `src/data/recipes.js` para receitas híbridas entre `siri`, `gaivota` e `polvo` sem reescrever `board.js`.
*   **Expansão de campanha (Fases 6+):** novos inimigos e chefes planejados para V2 (`Minhoca Gigante`, `Árvore Ancestral`) adicionados via `units.js` e `stages.js`.

--------------------------------------------------------------------------------

## Detailed Implementation Plan

Todos os arquivos abaixo compõem a entrega unificada da V1, marcados por etapa (**Etapa 1** obrigatória para versão jogável e publicação no Dia 1; **Etapa 2** para vitrine, compartilhamento, áudio, fases variadas e acabamento).

### Target Files to Create/Modify

#### 1. `package.json` (Modify — Etapa 1)

*   **Type / Scope:** Configuração de projeto e scripts CLI.
*   **Rationale & Proposed Changes:** Manter `"type": "module"` e `"phaser": "4.3.0"` fixado sem acento circunflexo; adicionar scripts `"test": "node --test tests/*.test.mjs"` (usando o runner nativo `node:test`, zero dependências extras) e `"balance": "node scripts/balance.mjs"`.

#### 2. `index.html` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Shell HTML e metadados.
*   **Rationale & Proposed Changes:** Alterar `lang` para `"pt-BR"`, configurar `<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover">`, título `"Defensores do Castelo de Areia"`, remover `<link rel="icon" ... href="/favicon.svg" />` do template Vite e declarar dentro de `#app` os contêineres `<div id="hud-top"></div>`, `<div id="arena-host"></div>` e `<div id="hud-bottom"></div>` (Etapa 1) garantindo que `#arena-host` exista antes do boot do Phaser. Adicionar metadados Open Graph (`og:title`, `og:description`, `og:type`, `og:image` apontando para `/og-cover.webp`) para prévia em links do WhatsApp (Etapa 2).

#### 3. `src/style.css` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Folha de estilos da UI HTML/CSS e layout 9:16.
*   **Rationale & Proposed Changes:** Substituir o CSS padrão do template Vite pelo layout retrato `9:16` dentro de `height: 100dvh`, centralizado no desktop com moldura visual de praia (`#app` em coluna flex). Aplicar no contêiner do jogo as regras obrigatórias `touch-action: none`, `overscroll-behavior: none`, `user-select: none`, `-webkit-touch-callout: none` e margens seguras `env(safe-area-inset-*)`. Configurar `#arena-host` com altura flexível (`flex: 1; min-height: 0; width: 100%`), sem padding interno e sem regras de largura/altura sobrescrevendo o `<canvas>` do `ScaleManager`, e reservar altura fixa para o botão contextual Vender (+X) (ex.: `visibility: hidden` quando inativo) para impedir redimensionamento da arena ao selecionar unidades. Incluir estilos do HUD superior, barra de HP do chefe, loja inferior, modal de vitória/derrota (Etapa 1), overlay do Álbum, banner `#exercito=...`, barra `?debug=1` e keyframes da mãozinha de onboarding (Etapa 2).

#### 4. `src/main.js` (Modify — Etapa 1 + Etapa 2)

*   **Type / Scope:** Entrypoint de bootstrap da aplicação.
*   **Rationale & Proposed Changes:** Substituir o contador de exemplo do Vite pela inicialização da aplicação. Na **Etapa 1**, **não importar `share.js`, `album.js` nem `debugBar.js`** (e não processar `?vitrine=1`, `?debug=1`, `#exercito=...` nem `hashchange`); apenas carregar o save síncrono via `storage.load()`, instanciar `createGameStore({ storage })` e **montar `hud.js` antes de chamar `createArena(store)`**. Na **Etapa 2**, adicionar os imports de `share.js`, `album.js` e `debugBar.js`, leitura de `window.location.search` (`?vitrine=1`, `?debug=1`) e `window.location.hash` (`#exercito=...`), precedência `#exercito=...` no estado base com `ALBUM` por cima se `?vitrine=1` coexistir, limpeza de hash inválida com `history.replaceState` e listener de `hashchange` (ignorado durante `mode === 'BATTLE'`).

#### 5. `src/counter.js`, `src/assets/hero.png`, `src/assets/javascript.svg`, `src/assets/vite.svg`, `public/icons.svg`, `public/favicon.svg` (Delete — Etapa 1)

*   **Type / Scope:** Limpeza de boilerplate do template Vite.
*   **Rationale & Proposed Changes:** Remover arquivos de exemplo não utilizados para manter o repositório limpo e preservar o orçamento de build `< 3 MB`.

#### 6. `src/data/units.js` (Create — Etapa 1; copy final na Etapa 2)

*   **Type / Scope:** Tabela de dados de defensores e inimigos (JS puro).
*   **Rationale & Proposed Changes:** Definir `DEFENDER_FAMILIES` (`siri`, `gaivota`, `polvo`) com cores por família (`vermelho`, `branco e azul`, `roxo`), atributos Nv1 (`HP`, `damage`, `attackIntervalMs`, `range`, `speed`, `aoeRadius`, `ranged`: `false` para `siri`, `true` para `gaivota` e `polvo`), linha prioritária relativa ao lado aliado `priorityAllyRow` (`0` = frente / `row 3`, `1` = meio / `row 4`, `2` = fundo / `row 5`), custo `10`, multiplicadores `[1, 2.2, 4.8]`, escalas visuais `[0.85, 1.0, 1.25]`, 9 chaves de textura (uma por evolução: `siri_1..3`, `gaivota_1..3`, `polvo_1..3`), nomes de exibição definidos (`Siri / Caranguejo-Aranha / Caranguejo Colossal`, `Gaivota / Albatroz / Pássaro da Tempestade`, `Lula / Polvo / Kraken`) e frases engraçadas para o Álbum (Etapa 2). Definir `ENEMIES` (`cobra` `ranged: false`, `arvore` `ranged: false`, `coruja` `ranged: true` com `damage: 9` e parâmetro documentado de fallback para `7`, `tatu` `ranged: false` com `armor: 4`, `javali` `ranged: false` com `2000 HP` inicial calibrável entre `2000` e `4000`, `60` dano, `1500 ms`, alcance `1.2`, vel `0.6`, escala `2.0` e `stomp: { primaryDamage: 60, splashDamage: 40, radius: 1.5, firstAttack: 1, everyAttacks: 3 }`). Exportar `getDefenderStats(familyId, level)`, `getEnemyStats(enemyId, overrides)`, `getUnitInvestedCost(level)`, `getUnitSellValue(level)` e `VALID_DISCOVERED_KEYS`.

#### 7. `src/data/recipes.js` (Create — Etapa 1)

*   **Type / Scope:** Tabela de receitas de fusão (JS puro).
*   **Rationale & Proposed Changes:** Exportar `MERGE_RECIPES` mapeando pares `"familyA:levelA+familyB:levelB"` para `{ familyId, level }` (6 entradas lineares V1: Nv1→Nv2 e Nv2→Nv3 para `siri`, `gaivota` e `polvo`; estrutura pronta para fusão cruzada na V2) e funções puras `findMergeResult(unitA, unitB)` e `canMerge(unitA, unitB)`.

#### 8. `src/data/stages.js` (Create — Etapa 1; regras de sorteio para Etapa 2)

*   **Type / Scope:** Tabela das 5 fases fixas alinhadas, coordenadas iniciais, regras de poder e recompensas por `slotId` (JS puro).
*   **Rationale & Proposed Changes:** Exportar `FIXED_STAGE_COMPOSITIONS` e `STAGE_META` (fases `1..5` com `stageId`, `shellCap`, `expectedBudget` e `enemies: [{ slotId, enemyId, col, row, reward }]` já alinhados às linhas preferidas e à divisão proporcional de poder desde a Etapa 1: F1 `15/15` em `row 1`; F2 `16/8/8/8` com Cobras em `row 1`; F3 `16/10/10/7/7`; F4 `14/12/10/10/7/7`; F5 Javali em `(1, 1)` + Cobras em `row 1`, e corte de contingência F4 sem `tatu` com `2× arvore` em `row 2` (`12` cada), `2× coruja` em `row 0` (`9` cada) e `3× cobra` em `row 1` (`6` cada) — poder total `20` e soma `60`), `isValidStageCompositionShape(stageId, enemies)` (validação estrutural pura para Etapa 1 sem importar `stageGenerator.js`), `getStage(stageId)`, `ENEMY_POWER_RULES` (`cobra: 2 / max 3 / row 1`, `coruja: 3 / max 2 / row 0`, `arvore: 4 / max 2 / row 2`, `tatu: 5 / max 2 / row 2`) e `STAGE_GENERATION_RULES` (valores iniciais a calibrar no simulador).

#### 9. `src/core/board.js` (Create — Etapa 1)

*   **Type / Scope:** Lógica pura de tabuleiro 4×6 e fusão/swap.
*   **Rationale & Proposed Changes:** Exportar operações imutáveis sobre `board`: `findBuyCell(board, familyId)` (linha prioritária `priorityAllyRow` antes das demais casas `0..11`, retornando `-1` se lotado), `placeUnit(board, cell, familyId, level)`, `moveOrMergeOrSwap(board, fromCell, toCell)` (retornando `{ board, action: 'NOOP' | 'MOVE' | 'MERGE' | 'SWAP', mergedUnit?: { familyId, level, cell } }`, via `recipes.findMergeResult`), `removeUnitAt(board, cell)`, `getMergeableCells(board, sourceCell)`, `cellToGrid(cell)` e `gridToCell(col, row)`.

#### 10. `src/core/economy.js` (Create — Etapa 1)

*   **Type / Scope:** Regras puras de conchas, recompensas e progressão.
*   **Rationale & Proposed Changes:** Exportar constantes (`INITIAL_SHELLS = 40`, `BUY_COST = 10`, `DEFEAT_FLOOR_SHELLS = 10`) e funções puras: `canBuyUnit(shells, board)`, `ensurePrepMinimumShells(state)` (em `PREP`, se `board.length === 0 && shells < 10`, completa `shells = 10`), `applyPurchase(state, familyId)` (retornando `{ ok, state, placedCell?, reason? }` e registrando o defensor em `discoveredUnits`), `applySell(state, cell)` (`50%` do total investido, aplicando `ensurePrepMinimumShells`), `applyFirstTimeKillReward(state, stageId, slotId)` (consulta `state.stageCompositions?.[stageId]` com fallback em `FIXED_STAGE_COMPOSITIONS[stageId]` e paga uma única vez por `slotId` da fase atual) e `applyPostBattleOutcome(state, outcome)` (`WIN` desbloqueia até fase `5`; `LOSS` garante `shells = Math.max(shells, 10)` sem limite por fase).

#### 11. `src/core/sim.js` (Create — Etapa 1)

*   **Type / Scope:** Motor determinístico de batalha (JS puro, zero DOM/Phaser).
*   **Rationale & Proposed Changes:** Exportar `TICK_MS = 50`, `MAX_BATTLE_MS = 45000`, `createBattleState(allyBoard, stageId, stageComposition, overrides)` (atribuindo `id`s em ordem row-major — inimigos `1..E`, aliados `E+1..E+A`; inicializando `attackCooldownMs = 0` e estado inicial avaliado contra o alvo do tick 0 — `ATTACKING` se `dist <= range`, senão `MOVING`; usa `stageComposition` ou `FIXED_STAGE_COMPOSITIONS[stageId]`; aceita `overrides` opcionais `{ enemyHp, enemyDamage }` para `balance.mjs`), `selectTarget(unit, entities)`, `stepBattle(simState)` e `runBattleToEnd(allyBoard, stageId, stageComposition, overrides)`. Implementar exatamente a ordem intra-tick e matemática do Technical Plan §4: seleção sticky sem resetar `attackCooldownMs`, decremento de `attackCooldownMs` também em `MOVING`, movimento e separação de todas as unidades calculados a partir de um snapshot das posições do início do tick antes de aplicar as novas coordenadas simultaneamente ao fim do passo 4, separação `0.6` (`(0.6 - d) / 0.6`, `sep` limitado a magnitude `<= 1,0`, mistura `0.5` sobre `dir`) apenas entre unidades em `MOVING` da mesma equipe, fallback `dist === 0` `(-1, 0)/(+1, 0)` e proteção contra vetor nulo (`dir` quando `|dir + 0.5 * sep| < 1e-6`; sem deslocamento se `dist(u, target) < 1e-6`), histerese `range + 0.2` com `gaivota` seguindo a mesma regra de movimento, ataque imediato ao entrar no alcance, resolução simultânea no snapshot de vivos com HP mínimo `0` (`Math.max(0, hp - dano)`) e emissão única de `KILL` por unidade abatida, AoE da `gaivota` em todo ataque (`100%` uma única vez no alvo e inimigos `<= 1.2` de `(target.x, target.y)`), **Pisada** do `javali` em `1, 4, 7...` (`60` no alvo principal e `40` nos demais defensores a até `1,5 casa` do alvo sem somar no alvo), piso de armadura `Math.max(1, dano - armadura)`, estados do castelo, timeout aos `45 s` e emissão dos 6 eventos com os payloads definidos no §4.

#### 12. `src/core/storage.js` (Create — Etapa 1)

*   **Type / Scope:** Persistência síncrona e validação campo a campo.
*   **Rationale & Proposed Changes:** Exportar `STORAGE_KEY = 'dca_save_v1'`, `createDefaultSave()`, `sanitizeSave(raw, options)` e `createStorage(adapter = globalThis.localStorage)` (`adapter` com `{ getItem, setItem, removeItem }`) retornando interface síncrona `{ load(): SaveState, save(state): void, clear(): void }` encapsulada em `try/catch` com fallback em memória. Incluir `campaignSeed`, `stageCompositions` e `childNickname` em `createDefaultSave()` (Etapa 1 grava `FIXED_STAGE_COMPOSITIONS`; Etapa 2 usa `generateCampaignStages(campaignSeed)`; `childNickname` padrão `''`, máx. 20 chars); validar campo a campo (`schemaVersion: 2`, `unlockedStage` em `1..5`, `campaignSeed`, `stageCompositions` usando `isValidStageCompositionShape` na Etapa 1 sem importar `stageGenerator.js` e validando poder/limites/obrigatórios/linhas preferidas/fórmula proporcional na Etapa 2 sem ramo de exceção legada, pois `FIXED_STAGE_COMPOSITIONS` já cumpre 100% do contrato desde a Etapa 1; qualquer fase inválida é substituída individualmente pela composição fixa da fase; `board`, `paidKills` contra os `slotId`s das `stageCompositions` efetivas, `discoveredUnits`, `shells`, `muted`, `musicVolume`, `sfxVolume`, `childNickname`), preservando `unlockedStage` e completando `shells` até `40` **somente** quando algum item corrompido descartado deixar `board` vazio.

#### 13. `src/core/share.js` (Create — Etapa 2)

*   **Type / Scope:** Codec e validador de `#exercito=...` (JS puro).
*   **Rationale & Proposed Changes:** Exportar `encodeSharedArmy(board)` (`#exercito=v1:s.2.0,...`) e `parseSharedArmy(hash)` com validação rígida (tamanho `<= 160`, prefixo `v1:`, `1..12` itens, regex `/^[sgp]\.[1-3]\.(1[01]|[0-9])$/`, sem células duplicadas).

#### 14. `src/core/stageGenerator.js` (Create — Etapa 2)

*   **Type / Scope:** Gerador determinístico de composições de fase por nível de poder (JS puro, sem Phaser).
*   **Rationale & Proposed Changes:** Exportar PRNG com semente (`mulberry32`), `listAllStageCompositions(stageId)` (enumeração de multiconjuntos válidos com posicionamento canônico determinístico), `generateCampaignStages(seed)` (sorteia uniformemente via Mulberry32 as 5 fases de uma vez respeitando soma aceita, limites máximos, obrigatórios, posicionamento por linha preferida com fallback para linha vizinha livre, Javali Colossal fixo com `(1, 1)` reservado na Fase 5 e `slotId` determinístico `f{stageId}_{enemyId}_{n}`), `distributeStageRewards(enemies, shellCap)` (divisão inteira proporcional ao poder, sobra para o mais forte com desempate determinístico) e `isValidStageComposition(stageId, enemies)`.

#### 15. `src/core/store.js` (Create — Etapa 1 + hooks Etapa 2)

*   **Type / Scope:** Estado central e máquina de estados da sessão (JS puro, zero DOM).
*   **Rationale & Proposed Changes:** Exportar `createGameStore({ storage, initialMode, sharedBoard, debugEnabled })` com `getState()` e `subscribe(listener)` (retornando `unsubscribe()`) gerenciando `PREP`, `BATTLE`, `RESULT` (`isChampion` na Fase 5, `hasCompletedFirstBattle` apenas em sessão), `VIEW_SHARED`, `selectedCell`, `albumOpen`, `bossHp` e `childNickname`; ações `buyUnit`, `moveOrMergeOrSwap`, `selectCell`, `sellUnit` (com `buyUnit`, `moveOrMergeOrSwap` e `sellUnit` operando exclusivamente quando `mode === 'PREP'`), `startBattle` (bloqueado se `board.length === 0`), `setBossHp(hp, maxHp)`, `finishBattle({ outcome, killedSlotIds })` (na derrota, credita primeiro os abates inéditos de `killedSlotIds` e depois aplica o piso `Math.max(shells, 10)`; grava `storage.save()` síncrono imediatamente no `BATTLE_END`), `retryOrContinue`, `toggleMute`, `setVolume`, `setChildNickname(nickname)` (string até 20 chars, persistida no save), `resetProgress` (bloqueado durante `BATTLE`; gera nova `campaignSeed`, novas `stageCompositions` e zera `paidKills`; preserva `childNickname`), `openAlbum` / `closeAlbum`, `enterSharedView(sharedBoard)`, `exitSharedView()` (apenas transição de estado, sem `history.replaceState` no Core), `setSpeedMultiplier`, `debugAddShells` e `debugSkipStage` (avança fase até `5` sem pagar conchas extras; no estágio `5` permanece em `5`), emitindo os eventos enumerados no §2 (`INIT`, `BUY`, `MERGE`, `BATTLE_END`, `VOLUME`, etc.) e garantindo piso de `10` conchas em `PREP` quando `board.length === 0 && shells < 10`, com persistência bloqueada em `VIEW_SHARED`.

#### 16. `src/arena/createArena.js` (Create — Etapa 1)

*   **Type / Scope:** Configuração e bootstrap do `Phaser.Game` (Phaser `4.3.0`).
*   **Rationale & Proposed Changes:** Instanciar `Phaser.Game` com `type: Phaser.AUTO`, sem `physics`, `scale: { parent: 'arena-host', mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH, width: 720, height: 840 }`, `input: { activePointers: 1, keyboard: false, gamepad: false }`, `disableContextMenu: true`, injeção de `store` em `callbacks.preBoot` (`game.registry.set('store', store)`) e cleanup de HMR protegido (`if (import.meta.hot) { import.meta.hot.dispose(() => game.destroy(true)); }`).

#### 17. `src/arena/BootScene.js` (Create — Etapa 1 + assets Etapa 2)

*   **Type / Scope:** Cena Phaser 4.3 de carregamento e fallback de texturas.
*   **Rationale & Proposed Changes:** Pré-carregar os sprites WebP (9 defensores, 5 inimigos, 3 estados do castelo e fundo da praia enumerados no item 22); na **Etapa 2**, pré-carregar os 5 SFX em `.mp3` / `.m4a` e a música de fundo `musica.m4a` (AAC, loop) (sem disparar requests/retries na Etapa 1). Sem depender apenas de `Phaser.Loader.Events.FILE_LOAD_ERROR`, verificar em `create()` se cada chave esperada existe (`!this.textures.exists(key)`) e gerar textura provisória via `Graphics.generateTexture()` para qualquer textura ausente, iniciando `ArenaScene`.

#### 18. `src/arena/ArenaScene.js` (Create — Etapa 1 + polimento Etapa 2)

*   **Type / Scope:** Cena Phaser 4.3 da arena 4×6, combate visual e gestos.
*   **Rationale & Proposed Changes:** Renderizar praia, grid 4×6 fixo (`gridX = 48, gridY = 24, cellW = 156, cellH = 116`), castelo de areia ancorado em `(360, y: 720..840)` em 3 estados visuais e unidades normalizadas para `displaySize` base `~92 px` em `Nv2 = 1,0×` (`Nv1 = 0,85×`, `Nv3 = 1,25× <= cellH`, garantindo zero sobreposição à casa vizinha para os defensores a partir de viewport `320 px`; `Javali Colossal` em `2,0× ~184 px` pode ultrapassar visualmente sua casa), estrelas, barra de HP e voo apenas visual para `gaivota`. Em `PREP`, renderizar também os inimigos da fase atual nas linhas `0..2` e suportar drag-and-drop (`dragDistanceThreshold` na faixa `24–32` px lógicos a calibrar no touch, offset `-0.4 * cellH` em `pointer.wasTouch`, clamping no grid aliado `row 3..5`, `Phaser.Input.Events.POINTER_UP_OUTSIDE` e cálculo da casa de destino pela posição final do **sprite**, não do dedo/ponteiro), tap-to-select + tap-to-move/merge/swap (com compra/venda/movimento ativos somente em `PREP`) e destaque único de pares fundíveis via anel dourado pulsante (`this.add.circle` + `this.tweens.add`, sem `enableFilters`/`addGlow`). Em `BATTLE`, instanciar `simState` via `createBattleState` e avançar `accumulator += delta * speedMultiplier` em passos fixos de `50 ms` (`this.tweens.timeScale = speedMultiplier`), atualizando `store.setBossHp` quando o chefe sofre `DAMAGE`, chamando `store.finishBattle` no `BATTLE_END`, exibindo investida (`this.tweens.chain`), projéteis rápidos (`<= 80–100 ms`) com tween curto de morte (`~120 ms`) em `KILL`, efeitos AoE (`1,2` da `gaivota` por nível / `1,5` da **Pisada** do Javali Colossal), flash de dano compatível com WebGL e Canvas (pulso de `alpha` + escala ou overlay circular claro, sem `setTint`/`setTintMode` por serem WebGL-only no Phaser 4.3). **Na Etapa 2**, toca música de fundo `musica.m4a` em loop com volume `musicVolume` do `store` e SFX ouvindo eventos `BUY`, `MERGE` e `BATTLE_END` (somente se `this.cache.audio.exists(key) && !this.sound.locked && !muted`). Remover todos os listeners externos em `Phaser.Scenes.Events.SHUTDOWN`.

#### 19. `src/ui/hud.js` (Create — Etapa 1 + Etapa 2)

*   **Type / Scope:** Controlador DOM do HUD, loja, modais e banners.
*   **Rationale & Proposed Changes:** Montar estrutura interna e sincronizar via `store.subscribe`. Na **Etapa 1**: topo com fase `X/5` (sem seletor de fase), conchas, barra de vida do Javali Colossal na Fase 5 alimentada por `bossHp` e **Recomeçar em 2 toques** (janela de confirmação de `3 s`, desativado durante `BATTLE`), **sem exibir os botões Álbum e Compartilhar** (e sem importar `share.js` nem `album.js`); loja inferior (3 botões fixos: `Siri`, `Gaivota`, `Lula` + **Lutar** desativado com tabuleiro vazio + **Vender (+X)** por toque); modal de resultado (`Vitória` / `Derrota` e **Tela de Campeão** com título `"Campeão da Praia!"`, banner visual de troféu/estrelas e **Recomeçar**, sem **Compartilhar** na Etapa 1); e rodapé de créditos. Na **Etapa 2**: adicionar botões **Álbum** (desativado durante `BATTLE`), **Compartilhar** (no HUD e na Tela de Campeão, desativado com tabuleiro vazio, usando `navigator.share` + fallback `navigator.clipboard.writeText` + toast `"Link copiado!"`), **Mudo**, banner `VIEW_SHARED` com **Jogar** (limpando `#exercito=` via `history.replaceState` ao chamar `store.exitSharedView()`), toast de hash inválida e mãozinha de onboarding na Fase 1 (`!hasCompletedFirstBattle && unlockedStage === 1 && paidKills.length === 0`). Toda escrita textual via `textContent`.

#### 20. `src/ui/album.js` (Create — Etapa 2)

*   **Type / Scope:** Modal HTML do Álbum da Praia (`?vitrine=1` e in-game).
*   **Rationale & Proposed Changes:** Listar as criaturas (9 evoluções de defensores + 4 invasores da floresta + chefe `Javali Colossal`) com imagem, nome e 1 frase de perfil por criatura a partir de `units.js`; exibir todas desbloqueadas quando `?vitrine=1` e, no jogo normal, refletir `discoveredUnits` para defensores e exibir desbloqueados os inimigos de fases `<= unlockedStage`. **Rodapé de créditos** exibe o `childNickname` do `store` (primeiro nome/apelido da criança, máx. 20 caracteres) quando definido; caso contrário, exibe "Exército do Defensor".

#### 21. `src/ui/debugBar.js` (Create — Etapa 2)

*   **Type / Scope:** Barra de depuração condicional (`?debug=1`).
*   **Rationale & Proposed Changes:** Montada somente com `?debug=1`, oferecendo botões `+50 conchas`, `Pular Fase` e alternância `1× / 2×`.

#### 22. `public/assets/sprites/*`, `public/assets/audio/*`, `public/og-cover-v3.jpg` (Create — Etapa 1/2)

*   **Type / Scope:** Assets estáticos servidos pelo **GitHub Pages** (orçamento inicial `< 3 MB`; `dist/` atual `~3,46 MB` incluindo `musica.m4a` e `og-cover-v3.jpg`).
*   **Rationale & Proposed Changes:** Inventário nominal de arquivos, chaves de cache no Phaser e eventos de disparo:
    *   **Sprites em `public/assets/sprites/` (WebP transparente — `256×256` comuns, `512×512` chefe/castelo/fundo; respeitando as diretrizes visuais da §5 — continuidade de cor e rosto por família, Caranguejo sem castelo nas costas nem aparência de aranha, Albatroz com silhueta própria e asas longas meio erguidas, Kraken simpático e defensores sem cobrir casa vizinha em tela pequena, podendo o `Javali Colossal` em `2×` ultrapassar sua casa):**
        *   Defensores (9 arquivos — 1 por evolução): `siri-1.webp` (`siri_1`), `siri-2.webp` (`siri_2`), `siri-3.webp` (`siri_3`), `gaivota-1.webp` (`gaivota_1`), `gaivota-2.webp` (`gaivota_2`), `gaivota-3.webp` (`gaivota_3`), `polvo-1.webp` (`polvo_1`), `polvo-2.webp` (`polvo_2`), `polvo-3.webp` (`polvo_3`).
        *   Inimigos (5 arquivos): `cobra.webp` (`cobra`), `arvore.webp` (`arvore`), `coruja.webp` (`coruja`), `tatu.webp` (`tatu`), `javali.webp` (`javali`).
        *   Castelo em 3 estados: `castelo-intacto.webp` (`castle_intact`), `castelo-rachado.webp` (`castle_cracked`), `castelo-desmoronado.webp` (`castle_collapsed`).
        *   Fundo da arena: `praia-bg.webp` (`beach_bg`).
    *   **Efeitos sonoros em `public/assets/audio/` (5 SFX em `.mp3` e `.m4a` — Etapa 2):**
        *   `buy.mp3` / `buy.m4a` (`sfx_buy`) → disparo em `buyUnit` (compra de defensor).
        *   `merge.mp3` / `merge.m4a` (`sfx_merge`) → disparo em `MERGE` (`moveOrMergeOrSwap`).
        *   `hit.mp3` / `hit.m4a` (`sfx_hit`) → disparo em `ATTACK` / `AOE` durante a batalha.
        *   `win.mp3` / `win.m4a` (`sfx_win`) → disparo em `BATTLE_END` com `outcome === 'WIN'`.
        *   `lose.mp3` / `lose.m4a` (`sfx_lose`) → disparo em `BATTLE_END` com `outcome === 'LOSS'`.
    *   **Música de fundo em `public/assets/audio/` (Etapa 2):**
        *   `musica.m4a` (AAC, loop) → toca na `BootScene` / `ArenaScene` com volume controlado por `musicVolume` do `store` (padrão `0.35`), botão de mudo persistido.
    *   **Open Graph (Etapa 2):** `public/og-cover-v3.jpg`.

#### 23. `scripts/balance.mjs` (Create — Etapa 1; varredura de composições para Etapa 2)

*   **Type / Scope:** Simulador CLI de balanceamento em Node.js.
*   **Rationale & Proposed Changes:** Na **Etapa 1**, importar `sim.js`, `units.js`, `stages.js` e `board.js` (usando `FIXED_STAGE_COMPOSITIONS`); na **Etapa 2**, importar também `stageGenerator.js`. Gerar `100` formações distintas por fase (`1..5`) com PRNG seeded determinístico (Mulberry32) dentro dos orçamentos `40 / 70 / 110 / 160 / 220` — além de avaliar um cenário adicional de teto pós-farming na Fase 5 para validar a duração sob raio de separação `0,6 casa` — reportando taxa de vitória (metas provisórias a calibrar na implementação: F1 `> 80%`, F2 `60–80%`, F3 `55–75%`, F4 `50–70%`, F5 `40–60%`), tempos mín/média/máx, timeouts (`>= 45 s`), sobrevivência da linha traseira contra Coruja na F3 e duração + contagem de **Pisadas** na Fase 5 (passando `overrides` a `createBattleState` para calibrar `javali` entre `2000` e `4000 HP` até a mediana da Fase 5 durar `15–25 s` e testar `coruja` `9 → 7`). Na Etapa 2, avaliar também `listAllStageCompositions(stageId)` contra formações geradas, apontando composições fora das metas.

#### 24. `tests/sim.test.mjs` (Create — Etapa 1)

*   **Type / Scope:** Testes unitários (`node:test`) do motor de combate.
*   **Rationale & Proposed Changes:** Validar determinismo entre execuções, atribuição de `id` row-major (inimigos depois aliados), ordem intra-tick (decremento de `attackCooldownMs` também em `MOVING`, sem reset na troca de alvo, ataque imediato ao entrar no alcance), seleção de alvo + desempates (incluindo Coruja mirando o mais distante), resolução simultânea de danos, empate de eliminação mútua resultando em `LOSS`, movimento e separação simultâneos calculados a partir do snapshot das posições do início do tick (independência da ordem de iteração), separação `0.6` apenas entre `MOVING` da mesma equipe + histerese `alcance + 0,2` + fallback `dist === 0` `(-1, 0)/(+1, 0)`, AoE da `gaivota` em todo ataque (`1,2`, `100%` uma única vez no alvo e inimigos no raio), armadura do Tatu-bola (`Math.max(1, dano - 4)`), **Pisada** do Javali Colossal (`1, 4, 7...`: `60` no alvo, `40` nos demais defensores a até `1,5 casa` do alvo, sem somar no alvo, apenas defensores, no mesmo tick), `overrides` de balanceamento e timeout de derrota aos `45 s`.

#### 25. `tests/board-economy.test.mjs` (Create — Etapa 1)

*   **Type / Scope:** Testes unitários (`node:test`) de tabuleiro e economia.
*   **Rationale & Proposed Changes:** Validar alocação por `priorityAllyRow`, bloqueio de tabuleiro cheio, retornos de `moveOrMergeOrSwap` (`NOOP`, `MOVE`, `MERGE`, `SWAP`) e `applyPurchase`, fusões lineares Nv1→2→3, reembolso de `50%` na venda, pagamento único por `slotId`, soma exata dos tetos (`30/40/50/60`), top-up ilimitado para `10` conchas na derrota, bloqueio de batalha com tabuleiro vazio e piso de `10` conchas em `PREP` quando o tabuleiro está vazio com saldo `< 10`.

#### 26. `tests/store.test.mjs` (Create — Etapa 1)

*   **Type / Scope:** Testes unitários (`node:test`) da máquina de estados do `store.js`.
*   **Rationale & Proposed Changes:** Validar `getState()` / `subscribe()` e emissão de eventos (`INIT`, `BUY`, `MERGE`, `BATTLE_START`, `BOSS_HP`, `BATTLE_END`, `RESET`), bloqueio de `startBattle` com tabuleiro vazio, restauração do `board` pré-batalha após vitória/derrota, piso `10` em `PREP`, `isChampion` ao vencer Fase 5, bloqueio de `resetProgress` durante `BATTLE`, `resetProgress` gerando nova `campaignSeed` / `stageCompositions` e zerando `paidKills`, atualização de `discoveredUnits`, `hasCompletedFirstBattle` apenas em sessão e bloqueio total de `storage.save()` em `VIEW_SHARED`.

#### 27. `tests/storage-share.test.mjs` (Create — Etapa 1 + Etapa 2)

*   **Type / Scope:** Testes unitários (`node:test`) de persistência síncrona, sanitização campo a campo e `#exercito=...`.
*   **Rationale & Proposed Changes:** Validar recuperação campo a campo (preservação de `unlockedStage`, descarte seletivo de casas/slots corrompidos, substituição de fase inválida em `stageCompositions` pela composição fixa correspondente, preservação de `stageCompositions` em derrota/reload, top-up até `40` **somente** quando corrupção descartada deixar `board` vazio e verificação de que save válido com `board` vazio **não** recebe complemento até `40`, `adapter` em memória sob exceção do `localStorage`), persistência imediata síncrona no `BATTLE_END` e validação estrita da hash `#exercito=v1:...` na Etapa 2 (round-trip válido + rejeição de tamanho excessivo, células repetidas, níveis fora de `1..3` e caracteres inválidos).

#### 28. `tests/stage-generator.test.mjs` (Create — Etapa 2)

*   **Type / Scope:** Testes unitários (`node:test`) do gerador de fases por nível de poder.
*   **Rationale & Proposed Changes:** Validar que toda composição gerada respeita soma aceita (margem inteira de 10% sobre o alvo), limites máximos por inimigo e obrigatórios; que todas as 5 fases de `FIXED_STAGE_COMPOSITIONS` (e o corte de contingência da F4) passam em `isValidStageComposition(stageId, enemies)` (blindando a compatibilidade Etapa 1 → Etapa 2); que o posicionamento respeita `Frente/Meio/Fundo` com fallback para linha vizinha livre; que o teto de conchas é dividido em inteiros proporcionais ao poder com sobra no mais forte; que o Javali Colossal permanece fixo em `(1, 1)` fora da soma na Fase 5 sem colisão com a escolta; e que a mesma semente gera exatamente as mesmas 5 fases.

#### 29. `README.md` (Modify — Etapa 1)

*   **Type / Scope:** Documentação do repositório.
*   **Rationale & Proposed Changes:** Adicionar os comandos `npm test` e `npm run balance` e manter o link atualizado para o documento de design finalizado.

### Verification Plan

*   **Conformidade com Documentação Oficial:** conferir as chamadas da API do Phaser `4.3` e a compatibilidade da versão do Vite (`package.json`) diretamente na documentação oficial antes de encerrar a Etapa 1.
*   **Auditoria Estática Phaser 4.3:** buscar em `src/` garantindo zero uso de APIs removidas do Phaser 3 (`preFX`, `postFX`, `setPipeline`, `setTintFill`, `Geom.Point`, `Math.PI2`, `tweens.timeline`), uso estrito de constantes de evento (`Phaser.Input.Events.*`, `Phaser.Scenes.Events.*`, `Phaser.Loader.Events.*`) e limpeza de listeners em `Phaser.Scenes.Events.SHUTDOWN`.
*   **Checkpoint Etapa 1 (Núcleo jogável):**
    *   `npm run build`: build sem erros; diretório `dist/` totaliza `< 3 MB` (nota: aviso padrão do Vite de chunk `> 500 kB` é esperado devido ao bundle único do Phaser `~1.5 MB`).
    *   `npm test` (`node --test tests/*.test.mjs`): 100% de aprovação cobrindo `sim.js`, `board.js`, `economy.js`, `store.js` e `storage.js` (Etapa 1).
    *   `npm run balance`: determinismo validado, ausência de vitórias `>= 45 s`, checagem de duração da Fase 5 sob raio `0,6` (orçamento padrão + teto pós-farming), calibração na implementação da vida do Javali Colossal (`2000–4000 HP`) para mediana `15–25 s` executando ao menos 1 Pisada, taxas-alvo por fase (F1 `> 80%`, F2 `60–80%`, F3 `55–75%`, F4 `50–70%`, F5 `40–60%`) e acionamento do fallback da Coruja (`9 → 7`) se sobrevivência da retaguarda na F3 `< 50%` nos primeiros `5 s` ou win-rate F3 `< 50%`.
    *   E2E Etapa 1 (Mobile 9:16 + Desktop): ausência de imports de `share.js`, `album.js` e `debugBar.js` em `src/`, ausência dos botões **Álbum** e **Compartilhar** no HUD/Tela de Campeão, **Recomeçar em 2 toques** (janela de confirmação de `3 s`, evitando reset acidental em 1 toque e zerando `paidKills` ao confirmar), drag com offset `-0.4 * cellH`, tap-to-merge, venda via **Vender (+X)**, **Lutar** desativado com tabuleiro vazio, reload imediato após `BATTLE_END` mantendo fase/conchas/`paidKills`, derrota com `0 → 10` conchas e Tela de Campeão na Fase 5.
*   **Checkpoint Etapa 2 (Vitrine, áudio, sorteio e polimento):**
    *   `npm test`: aprovação completa incluindo `share.js` e `stageGenerator.js` (`tests/stage-generator.test.mjs` validando também `FIXED_STAGE_COMPOSITIONS`).
    *   `npm run balance`: varredura das composições possíveis por fase apontando eventuais composições fora das metas de vitória para calibração final dos pesos de poder.
    *   E2E Etapa 2: `?vitrine=1`, `#exercito=...` válido (limpando a hash ao tocar em **Jogar**) e corrompido sem alterar save local, **Compartilhar** (`navigator.share` / clipboard), SFX + botão mudo, castelo em 3 estados, onboarding sem texto, Recomeçar gerando nova `campaignSeed` e novas `stageCompositions` sorteadas (além de zerar `paidKills`) e `?debug=1`.

--------------------------------------------------------------------------------

<!-- Provenance: Indicates initial structural drafting via EGM. -->

*Drafted with EGM*
