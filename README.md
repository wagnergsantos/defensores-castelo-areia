# Defensores do Castelo de Areia

Jogo web 2D no gênero *merge auto-battler* com visual cartoon de praia, criado por pai e filho. O jogador compra defensores com conchas, funde pares iguais no tabuleiro **4×6 (4×3 por equipe)** e enfrenta **5 fases** até o chefão **Javali Colossal**.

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
```

## Estrutura do repositório

- [`docs/designs/defensores-do-castelo-de-areia.md`](./docs/designs/defensores-do-castelo-de-areia.md) — documento de design da V1
- `src/` — código-fonte da aplicação
- `public/` — arquivos estáticos públicos
- `.agents/skills/` e `skills-lock.json` — skills oficiais do Phaser 4 (`phaser.io`) configuradas para desenvolvimento assistido

## Etapas planejadas (V1)

- **Etapa 1:** tabuleiro 4×6, compra, fusão, simulação pura (`sim.js`), 5 fases (até o Javali Colossal), salvamento local e publicação.
- **Etapa 2:** fases variadas por nível de poder, Álbum da Praia (`?vitrine=1`), compartilhamento (`#exercito=...`), onboarding sem texto, SFX com botão de mudo e castelo em 3 estados.
