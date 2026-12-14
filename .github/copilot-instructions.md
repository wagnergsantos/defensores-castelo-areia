# Copilot Instructions for Defensores do Castelo de Areia

## Project Overview

2D web merge auto-battler game (portrait 9:16). Vanilla JS (ES modules), Vite 8, Phaser 4.3.0 (arena only). Static hosting on Cloudflare Pages — no backend, auth, analytics, or cookies.

## Commands

| Command | Purpose |
|---------|---------|
| `npm install` | Install deps (Node ≥ 20; CI uses Node 22) |
| `npm run dev` | Vite dev server (serves at root despite `base` config) |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build locally |
| `npm test` | All unit tests: `node --test tests/*.test.mjs` |
| `node --test tests/sim.test.mjs` | Run single test file |
| `npm run balance` | Balance simulation: 100 formations/stage with fixed seed (`mulberry32(20261214)`); exits code 1 if outside win-rate/duration targets |
| `node tests/smoke-runner.mjs` | Smoke test: builds `dist/`, serves on `127.0.0.1:8765`, opens Chrome headless (fixed Windows path). Not part of `npm test`. |
| `node scripts/generate-assets.mjs` | Generates placeholder WebP sprites in `public/assets/sprites` |

**Suggested order when changing combat logic:** `npm test` → `npm run build` (no linter/typecheck exists).

## Architecture

### Entry Points
- `index.html` — loads `/src/style.css` and `/src/main.js`; mounts `#hud-top`, `#arena-host`, `#hud-bottom`
- `src/main.js` — bootstrap: loads save (`dca_save_v1`), creates `GameStore`, mounts HUD/album/debug bar, creates Phaser arena. Exposes `window._dcaStore` and `window._dcaLog` for console debugging

### Core Domain (`src/core/`)
- `store.js` — pure state (no DOM/Phaser). Modes: `PREP`, `BATTLE`, `RESULT`, `VIEW_SHARED`. Persists to localStorage **only** on events: `BATTLE_END`, `PREP`, `BUY`, `MERGE`, `MOVE`, `SWAP`, `SELL`, `MUTE`, `RESET` (never on `VIEW_SHARED`)
- `sim.js` — deterministic battle engine: `TICK_MS = 50`, `MAX_BATTLE_MS = 45000`, no RNG/clock. 4×6 board; cells 0..11 map to `col = cell % 4`, `row = 3 + Math.floor(cell / 4)` (allies rows 3–5). `runBattleToEnd(board, stageId, stageComposition)`
- `storage.js` — key `dca_save_v1`, `schemaVersion: 1`, surgical validation with in-memory fallback (private mode/quota exceeded)
- `board.js`, `economy.js`, `share.js`, `stageGenerator.js`, `matchLog.js` — domain logic

### Arena (`src/arena/`)
- `createArena.js` — `new Phaser.Game({ width: 720, height: 960, scale: Scale.FIT, autoCenter: CENTER_BOTH, physics: undefined, scenes: [BootScene, ArenaScene] })` mounted in `#arena-host`. Store injected via `callbacks.preBoot` (`game.registry.set('store', store)`). `ResizeObserver` calls `game.scale.refresh()`; Vite HMR (`import.meta.hot.dispose`) calls `game.destroy(true)`
- `BootScene.js`, `ArenaScene.js` — Phaser scenes

### UI (`src/ui/`)
- `hud.js`, `album.js`, `debugBar.js` — DOM controllers

### Data (`src/data/`)
- `units.js`, `stages.js`, `recipes.js` — balance tables

## Phaser 4 Rules

**Do not use:** `preFX`, `postFX`, `setPipeline`, `setTintFill`, `Geom.Point`, `Math.PI2`, `tweens.timeline` (use chains or `this.add.timeline`). Scale: `Scale.FIT` (zoom ignored), no physics. See `.agents/skills/` for 11 official Phaser 4 skills (locked via `skills-lock.json`).

## URL Parameters (handled in `src/main.js`)

- `?vitrine=1` — opens Beach Album overlay on boot
- `?debug=1` — debug bar, 2× speed, `debugAddShells` / `debugSkipStage` commands (only when `debugEnabled`)
- `#exercito=...` — view-only mode (`VIEW_SHARED`); invalid payload discarded with `history.replaceState` + toast
- `hashchange` ignored during `BATTLE`; otherwise reloads page (unless album open)

## Tests

- `tests/*.test.mjs` use `node:test` (`describe`, `it`, `node:assert/strict`)
- Simulation is deterministic: same input → same `outcome`, `elapsedMs`, event count. **Never introduce `Math.random()` or `Date.now()` in `sim.js`**
- No fixture folders, external services, or snapshots

## CI / Deploy

- `.github/workflows/deploy.yml`: push to `master` → `npm ci` (Node 22) → `npm run build` → GitHub Pages (`dist/`). `workflow_dispatch` also available
- `vite.config.js` sets `base: '/defensores-castelo-areia/'` (GitHub Pages subpath). Dev serves at root

## What Does NOT Exist (Don't Invent)

- No `AGENTS.md`, `CLAUDE.md`, `.cursor/rules`, `opencode.json`, linter, typecheck, formatter
- No API, database, auth, cookies, analytics

## Key Conventions

- **Determinism first**: Combat logic must remain pure and reproducible
- **Surgical persistence**: Only save on explicit state-changing events, never on every tick/frame
- **Phaser isolation**: Phaser used only in `src/arena/`; core domain has zero Phaser dependencies
- **No RNG in sim**: All randomness resolved before `runBattleToEnd` (via `stageGenerator.js`)
- **ES modules**: `"type": "module"` in `package.json`; use `.js` extensions in imports