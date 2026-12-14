// Defensores do Castelo de Areia — BootScene (Phaser 4.3).
// Gera todas as texturas programaticamente com Graphics.generateTexture(),
// sem depender de arquivos WebP externos. Isso elimina problemas de
// decodificação WebP em navegadores e MIME types no servidor.
// As cores são placeholders sólidos; substituir pelos sprites finais após
// validação com a criança (Open Question do design).

import Phaser from 'phaser'
import {
  defenderTextureKey,
  ENEMY_TEXTURE_KEYS,
  CASTLE_TEXTURE_KEYS,
  BEACH_BG_TEXTURE_KEY,
} from '../data/units.js'

const FAMILIES = ['siri', 'gaivota', 'polvo']
const LEVELS = [1, 2, 3]

export class BootScene extends Phaser.Scene {
  create() {
    const expectedKeys = []

    // Fundo
    expectedKeys.push(BEACH_BG_TEXTURE_KEY)

    // Defensores (9 texturas — 1 por evolução)
    for (const family of FAMILIES) {
      for (const level of LEVELS) {
        expectedKeys.push(defenderTextureKey(family, level))
      }
    }

    // Inimigos (5)
    for (const key of Object.values(ENEMY_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Castelo (3 estados)
    for (const key of Object.values(CASTLE_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Gerar textura sólida para cada chave esperada
    for (const key of expectedKeys) {
      this.generateFallbackTexture(key)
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
    if (k.includes('gaivota')) return 0xa0c4ff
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
