// Defensores do Castelo de Areia — Manifesto de carregamento por mundo.
// JS puro, sem DOM/Phaser. Define exatamente o que entra no boot essencial
// (core + 1 mundo) e o que carrega depois (música, próximo mundo, cards/splashes).

import {
  CASTLE_SPRITES,
  DEFENDER_SPRITES,
  ENEMY_CATALOG,
  ENEMY_WORLDS,
  WORLD_BACKGROUNDS,
  getEnemySkin,
  getWorldBackground,
} from './units.js'

export const SFX_KEYS = ['buy', 'merge', 'hit', 'win', 'lose']

export const WORLD_LABELS = {
  dia: 'Praia de Dia',
  noite: 'Praia à Noite',
}

export function getWorldLabel(world = 'dia') {
  return WORLD_LABELS[world] || world
}

export function getNextWorld(currentWorld = 'dia', worlds = ENEMY_WORLDS) {
  const idx = worlds.indexOf(currentWorld)
  if (idx === -1 || idx + 1 >= worlds.length) return null
  return worlds[idx + 1]
}

export function getCorePhaserAssets() {
  return {
    defenders: Object.entries(DEFENDER_SPRITES).map(([key, path]) => ({ key, path })),
    castle: Object.entries(CASTLE_SPRITES).map(([key, path]) => ({ key, path })),
    sfx: SFX_KEYS.map((sfx) => ({
      key: `sfx_${sfx}`,
      urls: [`assets/audio/${sfx}.mp3`, `assets/audio/${sfx}.m4a`],
    })),
  }
}

export function getWorldPhaserAssets(world = 'dia', deps = {}) {
  const enemyCatalog = deps.enemyCatalog || ENEMY_CATALOG
  const resolveWorldBg =
    deps.getWorldBackground ||
    ((w) => (deps.worldBackgrounds && deps.worldBackgrounds[w]) || getWorldBackground(w))
  const resolveSkin = deps.getEnemySkin || getEnemySkin

  const bgEntry = resolveWorldBg(world)
  const bg = { key: bgEntry.key, path: bgEntry.sprite }

  const enemies = []
  const seenKeys = new Set()
  for (const enemy of Object.values(enemyCatalog)) {
    const skin = resolveSkin(enemy.id, world)
    if (!skin || !skin.textureKey || !skin.sprite) continue
    if (seenKeys.has(skin.textureKey)) continue
    seenKeys.add(skin.textureKey)
    enemies.push({ key: skin.textureKey, path: skin.sprite })
  }

  return { world, bg, enemies }
}

export function getEssentialBootAssets(world = 'dia', deps = {}) {
  const core = getCorePhaserAssets()
  const worldAssets = getWorldPhaserAssets(world, deps)
  return {
    world: worldAssets.world,
    bg: worldAssets.bg,
    defenders: core.defenders,
    castle: core.castle,
    enemies: worldAssets.enemies,
    sfx: core.sfx,
  }
}

export function getAllWorldTextureKeys(world = 'dia', deps = {}) {
  const worldAssets = getWorldPhaserAssets(world, deps)
  return [worldAssets.bg.key, ...worldAssets.enemies.map((e) => e.key)]
}

export function getMusicAsset() {
  return {
    key: 'musica',
    urls: ['assets/audio/musica.m4a'],
  }
}

export function getWorldBossCardAssets(world = 'dia', deps = {}) {
  const enemyCatalog = deps.enemyCatalog || ENEMY_CATALOG
  const resolveSkin = deps.getEnemySkin || getEnemySkin

  const paths = []
  const seen = new Set()
  for (const enemy of Object.values(enemyCatalog)) {
    if (!enemy.isBoss) continue
    const skin = resolveSkin(enemy.id, world)
    if (!skin) continue
    const art = skin.splash || skin.card
    if (!art || seen.has(art)) continue
    seen.add(art)
    paths.push(art)
  }
  return paths
}

export { WORLD_BACKGROUNDS }
