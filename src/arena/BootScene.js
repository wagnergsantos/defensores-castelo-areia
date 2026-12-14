// Defensores do Castelo de Areia — BootScene (Phaser 4.3).
// Carrega sprites WebP, verifica existência de cada textura em create() e gera
// textura provisória via Graphics.generateTexture() para qualquer imagem ausente.
// Etapa 1: sem SFX (os 5 áudios são carregados apenas na Etapa 2).

import Phaser from 'phaser'
import {
  defenderTextureKey,
  ENEMY_TEXTURE_KEYS,
  CASTLE_TEXTURE_KEYS,
  BEACH_BG_TEXTURE_KEY,
} from '../data/units.js'

const FAMILIES = ['siri', 'gaivota', 'polvo']
const LEVELS = [1, 2, 3]

// Nomes de arquivo reais dos sprites do castelo (pt-BR), usados na URL de carregamento.
// As chaves de textura (CASTLE_TEXTURE_KEYS) continuam em inglês para o restante do código.
const CASTLE_FILE_NAME = { intact: 'intacto', cracked: 'rachado', collapsed: 'desmoronado' }

export class BootScene extends Phaser.Scene {
  preload() {
    const { width, height } = this.scale

    // Fundo da praia
    this.load.image(BEACH_BG_TEXTURE_KEY, 'assets/sprites/praia-bg.webp')

    // Defensores (9 texturas — 1 por evolução)
    for (const family of FAMILIES) {
      for (const level of LEVELS) {
        const key = defenderTextureKey(family, level)
        this.load.image(key, `assets/sprites/${family}-${level}.webp`)
      }
    }

    // Inimigos (5)
    for (const [enemyId, key] of Object.entries(ENEMY_TEXTURE_KEYS)) {
      this.load.image(key, `assets/sprites/${enemyId}.webp`)
    }

    // Castelo (3 estados)
    for (const [stateKey, key] of Object.entries(CASTLE_TEXTURE_KEYS)) {
      this.load.image(key, `assets/sprites/castelo-${CASTLE_FILE_NAME[stateKey] || stateKey}.webp`)
    }

    // Etapa 2: SFX carregados aqui (sem requests/retries na Etapa 1)
    // this.load.audio('sfx_buy', ['assets/audio/buy.mp3', 'assets/audio/buy.m4a'])
    // this.load.audio('sfx_merge', [...])
    // this.load.audio('sfx_hit', [...])
    // this.load.audio('sfx_win', [...])
    // this.load.audio('sfx_lose', [...])
  }

  create() {
    const expectedKeys = []

    // Fundo
    expectedKeys.push(BEACH_BG_TEXTURE_KEY)

    // Defensores
    for (const family of FAMILIES) {
      for (const level of LEVELS) {
        expectedKeys.push(defenderTextureKey(family, level))
      }
    }

    // Inimigos
    for (const key of Object.values(ENEMY_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Castelo
    for (const key of Object.values(CASTLE_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Verificar cada textura esperada; gerar provisória se ausente
    for (const key of expectedKeys) {
      if (!this.textures.exists(key)) {
        this.generateFallbackTexture(key)
      }
    }

    this.scene.start('ArenaScene')
  }

  generateFallbackTexture(key) {
    const graphics = this.add.graphics()
    const color = this.fallbackColorForKey(key)
    graphics.fillStyle(color, 1)
    graphics.fillRoundedRect(0, 0, 96, 96, 12)
    graphics.fillStyle(0xffffff, 1)
    graphics.fillCircle(48, 48, 20)
    graphics.generateTexture(key, 96, 96)
    graphics.destroy()
  }

  fallbackColorForKey(key) {
    const k = key.toLowerCase()
    if (k.includes('siri')) return 0xe85d5d
    if (k.includes('gaivota')) return 0xffffff
    if (k.includes('polvo')) return 0xb36bff
    if (k.includes('cobra')) return 0x7c3aed
    if (k.includes('arvore')) return 0x65a30d
    if (k.includes('coruja')) return 0x4c1d95
    if (k.includes('tatu')) return 0x92400e
    if (k.includes('javali')) return 0xbe185d
    if (k.includes('castle')) return 0xd9b38c
    if (k.includes('praia') || k.includes('beach')) return 0xe8d3b0
    return 0xcccccc
  }
}
