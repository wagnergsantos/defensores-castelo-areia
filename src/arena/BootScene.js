// Defensores do Castelo de Areia — BootScene (Phaser 4.3).
// Gera todas as texturas programaticamente com Graphics.generateTexture(),
// sem depender de arquivos WebP externos. Isso elimina problemas de
// decodificação WebP em navegadores e MIME types no servidor.
// As cores/formas são placeholders; substituir pelos sprites finais após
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

const CREATURE_BADGES = {
  // Defensores (borda branca)
  siri_1: { code: 'S1', label: 'Siri', fill: '#e85d5d', isEnemy: false },
  siri_2: { code: 'S2', label: 'Carang.', fill: '#d94848', isEnemy: false },
  siri_3: { code: 'S3', label: 'Colossal', fill: '#b83232', isEnemy: false },
  gaivota_1: { code: 'G1', label: 'Gaivota', fill: '#7ab3ff', isEnemy: false },
  gaivota_2: { code: 'G2', label: 'Albatroz', fill: '#4d94ff', isEnemy: false },
  gaivota_3: { code: 'G3', label: 'Tempest.', fill: '#2563eb', isEnemy: false },
  polvo_1: { code: 'L1', label: 'Lula', fill: '#b36bff', isEnemy: false },
  polvo_2: { code: 'P2', label: 'Polvo', fill: '#9333ea', isEnemy: false },
  polvo_3: { code: 'K3', label: 'Kraken', fill: '#6b21a8', isEnemy: false },
  // Inimigos (borda escura)
  cobra: { code: 'CO', label: 'Cobra', fill: '#7c3aed', isEnemy: true },
  arvore: { code: 'AR', label: 'Árvore', fill: '#65a30d', isEnemy: true },
  coruja: { code: 'CR', label: 'Coruja', fill: '#4c1d95', isEnemy: true },
  tatu: { code: 'TA', label: 'Tatu', fill: '#92400e', isEnemy: true },
  javali: { code: 'JA', label: 'Javali', fill: '#be185d', isEnemy: true },
  javali_rei: { code: 'JR', label: 'Javali Rei', fill: '#881337', isEnemy: true, bossRing: true },
}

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

    // Gerar textura para cada chave esperada
    for (const key of expectedKeys) {
      this.generateFallbackTexture(key)
    }

    this.scene.start('ArenaScene')
  }

  generateFallbackTexture(key) {
    if (key === BEACH_BG_TEXTURE_KEY) {
      this.generateBeachBgTexture(key)
      return
    }
    if (
      key === CASTLE_TEXTURE_KEYS.intact ||
      key === CASTLE_TEXTURE_KEYS.cracked ||
      key === CASTLE_TEXTURE_KEYS.collapsed
    ) {
      this.generateCastleTexture(key)
      return
    }

    const meta = CREATURE_BADGES[key] || { code: '?', label: key, fill: '#cccccc', isEnemy: false }
    if (this.textures.exists(key)) {
      this.textures.remove(key)
    }
    const canvasTex = this.textures.createCanvas(key, 128, 128)
    const ctx = canvasTex.getContext()

    // Retângulo arredondado preenchido + borda (branca para aliados, escura para inimigos)
    const pad = 4
    const size = 120
    const r = 18
    ctx.beginPath()
    ctx.roundRect(pad, pad, size, size, r)
    ctx.fillStyle = meta.fill
    ctx.fill()
    ctx.lineWidth = 6
    ctx.strokeStyle = meta.bossRing ? '#f4c542' : (meta.isEnemy ? '#1f1f1f' : '#ffffff')
    ctx.stroke()

    // Círculo branco central com sigla em negrito
    ctx.beginPath()
    ctx.arc(64, 52, 34, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()

    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.font = 'bold 34px system-ui, sans-serif'
    ctx.fillStyle = '#1e1e1e'
    ctx.fillText(meta.code, 64, 53)

    // Rótulo curto abaixo do círculo
    ctx.font = 'bold 17px system-ui, sans-serif'
    ctx.lineWidth = 4
    ctx.strokeStyle = '#1e1e1e'
    ctx.strokeText(meta.label, 64, 108)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(meta.label, 64, 108)

    canvasTex.refresh()
  }

  generateBeachBgTexture(key) {
    const w = 720
    const h = 960
    const graphics = this.add.graphics()

    // Areia da praia como base
    graphics.fillStyle(0xf3dfb9, 1)
    graphics.fillRect(0, 0, w, h)

    // Floresta no topo (de onde vêm os invasores)
    graphics.fillStyle(0xc9d9a4, 1)
    graphics.fillRect(0, 126, w, 16)
    graphics.fillStyle(0x8ab16b, 1)
    graphics.fillRect(0, 0, w, 126)
    graphics.fillStyle(0x4e7c44, 1)
    graphics.fillRect(0, 0, w, 72)

    // Silhueta de copas e arbustos ao longo da borda da mata
    for (let x = 20; x <= w; x += 68) {
      graphics.fillStyle(0x3f6e3a, 1)
      graphics.fillCircle(x, 38, 36)
      graphics.fillStyle(0x5b8c51, 1)
      graphics.fillCircle(x + 32, 52, 28)
    }

    // Mar abaixo do castelo (areia molhada + espuma + água rasa e funda)
    graphics.fillStyle(0xe2c799, 1)
    graphics.fillRect(0, 892, w, 20)
    graphics.fillStyle(0xeef8fc, 1)
    graphics.fillRect(0, 912, w, 10)
    graphics.fillStyle(0x7ec8e3, 1)
    graphics.fillRect(0, 922, w, 22)
    graphics.fillStyle(0x5ab2d6, 1)
    graphics.fillRect(0, 944, w, 16)

    graphics.generateTexture(key, w, h)
    graphics.destroy()
  }

  generateCastleTexture(key) {
    const w = 180
    const h = 120
    const graphics = this.add.graphics()

    if (key === CASTLE_TEXTURE_KEYS.collapsed) {
      // Castelo desmoronado: montes e blocos caídos
      graphics.fillStyle(0xb99164, 1)
      graphics.fillRoundedRect(24, 72, 132, 36, 12)
      graphics.fillStyle(0x9e744a, 1)
      graphics.fillRoundedRect(36, 58, 36, 28, 6)
      graphics.fillRoundedRect(88, 64, 48, 26, 6)
      graphics.fillStyle(0x7a5634, 1)
      graphics.fillCircle(74, 86, 8)
      graphics.fillCircle(116, 90, 7)
    } else {
      // Base do castelo de areia
      graphics.fillStyle(0xd9b38c, 1)
      graphics.fillRoundedRect(34, 42, 112, 66, 8)
      // Torres laterais e central
      graphics.fillStyle(0xcfa376, 1)
      graphics.fillRoundedRect(24, 24, 30, 84, 6)
      graphics.fillRoundedRect(126, 24, 30, 84, 6)
      graphics.fillRoundedRect(68, 14, 44, 42, 6)
      // Ameias
      graphics.fillStyle(0xe5c49f, 1)
      graphics.fillRect(26, 18, 10, 8)
      graphics.fillRect(42, 18, 10, 8)
      graphics.fillRect(72, 8, 10, 8)
      graphics.fillRect(98, 8, 10, 8)
      graphics.fillRect(128, 18, 10, 8)
      graphics.fillRect(144, 18, 10, 8)
      // Portão
      graphics.fillStyle(0x7a5634, 1)
      graphics.fillRoundedRect(76, 68, 28, 40, { tl: 14, tr: 14, bl: 0, br: 0 })

      if (key === CASTLE_TEXTURE_KEYS.cracked) {
        graphics.lineStyle(4, 0x5c3d24, 0.95)
        graphics.beginPath()
        graphics.moveTo(46, 36)
        graphics.lineTo(62, 58)
        graphics.lineTo(52, 82)
        graphics.moveTo(118, 44)
        graphics.lineTo(104, 66)
        graphics.lineTo(120, 92)
        graphics.strokePath()
      }
    }

    graphics.generateTexture(key, w, h)
    graphics.destroy()
  }

}
