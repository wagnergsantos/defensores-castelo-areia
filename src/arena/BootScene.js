// Defensores do Castelo de Areia — BootScene (Phaser 4.3).
// Carrega apenas o essencial para a primeira tela: defensores, castelo,
// SFX, fundo e vilões do mundo atual. Música, outros mundos e cards de
// chefão entram depois (sob demanda ou em segundo plano) via ArenaScene.
// Se um arquivo de sprite falhar ao carregar, o fallback é gerado apenas
// para as chaves essenciais deste mundo (sem bloquear mundos futuros).

import Phaser from 'phaser'
import { worldOfStage } from '../data/units.js'
import { getEssentialBootAssets } from '../data/assetManifest.js'
import { ensureFallbackTextures, generateFallbackTexture } from './fallbackTextures.js'

export class BootScene extends Phaser.Scene {
  constructor() {
    super('BootScene')
    this.initialWorld = 'dia'
    this.essentialAssets = null
  }

  preload() {
    const base = import.meta.env.BASE_URL || '/'
    const store = this.game.registry.get('store')
    const loadingOverlay = this.game.registry.get('loadingOverlay')
    const state = store ? store.getState() : { mode: 'PREP', unlockedStage: 1 }

    this.initialWorld = state.mode === 'VIEW_SHARED' ? 'dia' : worldOfStage(state.unlockedStage)
    const essential = getEssentialBootAssets(this.initialWorld)
    this.essentialAssets = essential

    for (const item of essential.defenders) {
      this.load.image(item.key, `${base}${item.path}`)
    }
    for (const item of essential.enemies) {
      this.load.image(item.key, `${base}${item.path}`)
    }
    for (const item of essential.castle) {
      this.load.image(item.key, `${base}${item.path}`)
    }
    this.load.image(essential.bg.key, `${base}${essential.bg.path}`)

    // SFX sintetizados (buy, merge, hit, win, lose). O Phaser escolhe o
    // primeiro formato suportado pelo navegador; se falhar, playSfx ignora.
    for (const sfx of essential.sfx) {
      this.load.audio(sfx.key, sfx.urls.map((u) => `${base}${u}`))
    }

    if (loadingOverlay) {
      loadingOverlay.setProgress(0)
    }
    this.load.on(Phaser.Loader.Events.PROGRESS, (value) => {
      if (loadingOverlay) loadingOverlay.setProgress(value)
    })
    // Falha de carregamento não quebra o jogo: create() gera o badge fallback.
    this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, (file) => {
      console.warn(`[BootScene] asset não carregou, usando fallback: ${file.key}`)
    })
  }

  create() {
    const essential = this.essentialAssets || getEssentialBootAssets(this.initialWorld)
    const expectedKeys = [
      essential.bg.key,
      ...essential.defenders.map((d) => d.key),
      ...essential.enemies.map((e) => e.key),
      ...essential.castle.map((c) => c.key),
    ]

    // Gerar textura fallback APENAS para o mundo inicial (mundos futuros serão carregados sob demanda)
    ensureFallbackTextures(this, expectedKeys)

    this.game.registry.set('loadedWorlds', new Set([this.initialWorld]))
    this.scene.start('ArenaScene')
  }

  generateFallbackTexture(key) {
    generateFallbackTexture(this, key)
  }
}
