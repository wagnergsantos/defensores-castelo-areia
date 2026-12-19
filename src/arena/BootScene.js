// Defensores do Castelo de Areia — BootScene (Phaser 4.3).
// Carrega os sprites finais já validados (defensores, inimigos e castelo) e gera
// programaticamente, com Graphics.generateTexture(), as texturas das
// criaturas que ainda não têm sprite (badges placeholder) e o cenário.
// Se um arquivo de sprite falhar ao carregar, o badge entra como fallback.

import Phaser from 'phaser'
import {
  DEFENDER_BADGES,
  DEFENDER_SPRITES,
  defenderTextureKey,
  ENEMY_BADGES,
  ENEMY_TEXTURE_KEYS,
  ENEMY_SPRITES,
  CASTLE_TEXTURE_KEYS,
  CASTLE_SPRITES,
  BEACH_BG_TEXTURE_KEY,
  BEACH_BG_SPRITE,
  NIGHT_BG_TEXTURE_KEY,
  NIGHT_BG_SPRITE,
} from '../data/units.js'

const FAMILIES = ['siri', 'gaivota', 'polvo']
const LEVELS = [1, 2, 3]

const CREATURE_BADGES = {
  // Defensores (borda branca)
  ...Object.fromEntries(
    Object.entries(DEFENDER_BADGES).map(([key, meta]) => [key, { ...meta, isEnemy: false }])
  ),
  // Inimigos (borda escura)
  ...Object.fromEntries(
    Object.entries(ENEMY_BADGES).map(([key, meta]) => [key, { ...meta, isEnemy: true }])
  ),
}

export class BootScene extends Phaser.Scene {
  preload() {
    const base = import.meta.env.BASE_URL || '/'
    for (const [key, path] of Object.entries({ ...DEFENDER_SPRITES, ...ENEMY_SPRITES, ...CASTLE_SPRITES })) {
      this.load.image(key, `${base}${path}`)
    }
    this.load.image(BEACH_BG_TEXTURE_KEY, `${base}${BEACH_BG_SPRITE}`)
    this.load.image(NIGHT_BG_TEXTURE_KEY, `${base}${NIGHT_BG_SPRITE}`)
    // SFX sintetizados (buy, merge, hit, win, lose). O Phaser escolhe o
    // primeiro formato suportado pelo navegador; se falhar, playSfx ignora.
    for (const sfx of ['buy', 'merge', 'hit', 'win', 'lose']) {
      this.load.audio(`sfx_${sfx}`, [`${base}assets/audio/${sfx}.mp3`, `${base}assets/audio/${sfx}.m4a`])
    }
    // Música de fundo em loop ("Winning the Match", DontCallMeTwinky, CC0) — AAC (.m4a)
    this.load.audio('musica', [`${base}assets/audio/musica.m4a`])
    // Falha de carregamento não quebra o jogo: create() gera o badge fallback.
    this.load.on('loaderror', (file) => {
      console.warn(`[BootScene] asset não carregou, usando fallback: ${file.key}`)
    })
  }

  create() {
    const expectedKeys = []

    // Fundos (Dia e Noite)
    expectedKeys.push(BEACH_BG_TEXTURE_KEY, NIGHT_BG_TEXTURE_KEY)

    // Defensores (9 texturas — 1 por evolução)
    for (const family of FAMILIES) {
      for (const level of LEVELS) {
        expectedKeys.push(defenderTextureKey(family, level))
      }
    }

    // Inimigos (6 papéis × 2 peles = 12 texturas)
    for (const key of Object.values(ENEMY_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Castelo (3 estados)
    for (const key of Object.values(CASTLE_TEXTURE_KEYS)) {
      expectedKeys.push(key)
    }

    // Gerar textura para cada chave que ainda não veio de um sprite
    for (const key of expectedKeys) {
      if (!this.textures.exists(key)) {
        this.generateFallbackTexture(key)
      }
    }

    this.scene.start('ArenaScene')
  }

  generateFallbackTexture(key) {
    if (key === BEACH_BG_TEXTURE_KEY) {
      this.generateBeachBgTexture(key)
      return
    }
    if (key === NIGHT_BG_TEXTURE_KEY) {
      this.generateNightBeachBgTexture(key)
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

  generateNightBeachBgTexture(key) {
    const w = 720
    const h = 960
    const graphics = this.add.graphics()

    // Areia da praia sob luar (azul-acinzentada)
    graphics.fillStyle(0x3a4864, 1)
    graphics.fillRect(0, 0, w, h)

    // Floresta noturna no topo
    graphics.fillStyle(0x28374d, 1)
    graphics.fillRect(0, 126, w, 16)
    graphics.fillStyle(0x1b2b3e, 1)
    graphics.fillRect(0, 0, w, 126)
    graphics.fillStyle(0x121d2d, 1)
    graphics.fillRect(0, 0, w, 72)

    for (let x = 20; x <= w; x += 68) {
      graphics.fillStyle(0x101c2b, 1)
      graphics.fillCircle(x, 38, 36)
      graphics.fillStyle(0x1a2d3f, 1)
      graphics.fillCircle(x + 32, 52, 28)
    }

    // Mar noturno abaixo do castelo
    graphics.fillStyle(0x2c3952, 1)
    graphics.fillRect(0, 892, w, 20)
    graphics.fillStyle(0x526b93, 1)
    graphics.fillRect(0, 912, w, 10)
    graphics.fillStyle(0x1b345c, 1)
    graphics.fillRect(0, 922, w, 22)
    graphics.fillStyle(0x102242, 1)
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

  generateNightBeachBgTexture(key) {
    const w = 720
    const h = 960
    const graphics = this.add.graphics()

    // Areia da praia sob luar (azul-acinzentada)
    graphics.fillStyle(0x3a4864, 1)
    graphics.fillRect(0, 0, w, h)

    // Floresta noturna no topo
    graphics.fillStyle(0x28374d, 1)
    graphics.fillRect(0, 126, w, 16)
    graphics.fillStyle(0x1b2b3e, 1)
    graphics.fillRect(0, 0, w, 126)
    graphics.fillStyle(0x121d2d, 1)
    graphics.fillRect(0, 0, w, 72)

    for (let x = 20; x <= w; x += 68) {
      graphics.fillStyle(0x101c2b, 1)
      graphics.fillCircle(x, 38, 36)
      graphics.fillStyle(0x1a2d3f, 1)
      graphics.fillCircle(x + 32, 52, 28)
    }

    // Mar noturno abaixo do castelo
    graphics.fillStyle(0x2c3952, 1)
    graphics.fillRect(0, 892, w, 20)
    graphics.fillStyle(0x526b93, 1)
    graphics.fillRect(0, 912, w, 10)
    graphics.fillStyle(0x1b345c, 1)
    graphics.fillRect(0, 922, w, 22)
    graphics.fillStyle(0x102242, 1)
    graphics.fillRect(0, 944, w, 16)

    graphics.generateTexture(key, w, h)
    graphics.destroy()
  }

}
