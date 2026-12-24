// Defensores do Castelo de Areia — ArenaScene (Phaser 4.3).
// Renderiza praia, grid 4×6, castelo (3 estados), unidades, feedback de combate
// e gestos de preparo (drag/tap, tap-to-select + tap-to-move/merge).
// Zero uso de APIs removidas do Phaser 3.

import Phaser from 'phaser'
import { createBattleState, stepBattle, TICK_MS, MAX_BATTLE_MS } from '../core/sim.js'
import {
  defenderTextureKeyForTier,
  getTierMeta,
  tierToStars,
  tierToSpeciesLevel,
  maxTierForWorld,
  MAX_TIER,
  enemyTextureKey,
  getEnemySkin,
  worldOfStage,
  CASTLE_TEXTURE_KEYS,
  getWorldBackground,
  getEnemyStats,
} from '../data/units.js'
import {
  getAllWorldTextureKeys,
  getMusicAsset,
  getNextWorld,
  getWorldBossCardAssets,
  getWorldLabel,
  getWorldPhaserAssets,
} from '../data/assetManifest.js'
import { ensureFallbackTextures, generateFallbackTexture } from './fallbackTextures.js'
import { STAGE_META } from '../data/stages.js'
import {
  spawnRangedAttack,
  spawnMeleeImpact,
  spawnAoeEffect,
  spawnGaivotaCone,
  spawnHitFlash,
  createBossTelegraph,
  spawnDeathEffect,
  spawnMergeEffect,
  spawnCastleHitEffect,
  spawnVictoryConfetti,
  spawnDamageNumber,
} from './attackEffects.js'

const DRAG_THRESHOLD = 28 // px lógicos

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super('ArenaScene')
    this.store = null
    this.simState = null
    this.accumulator = 0
    this.speedMultiplier = 1
    this.layout = this.computeLayout(720, 1280)

    this.bg = null
    this.gridGraphics = null
    this.castleSprite = null

    this.units = new Map() // cell -> { sprite, hpBg, hpFill, stars, data, displaySize } (PREP/VIEW_SHARED)
    this.enemySprites = new Map() // slotId -> { sprite, hpBg, hpFill, displaySize } (PREP/VIEW_SHARED)
    this.battleEntities = new Map() // simId (e.id) -> { sprite, hpBg, hpFill, stars, displaySize, baseScaleX, baseScaleY, lunge, dying, data }

    this.dragSourceId = null
    this.isDragging = false
    this.didDrag = false

    this.selectionRing = null
    this.mergeRings = new Map() // cell -> circle graphics
    this.transientObjects = new Set() // sprites em fade-out, projéteis e círculos AoE
    this.vfxParticles = new Set() // teto de partículas simultâneas
    this.bossTelegraphs = new Map() // bossId -> { setPosition, destroy }
    this.castleStateKey = 'intact'
    this.damagePopCounter = 0

    this.storeUnsub = null
    this.onSfxEvent = null
    this.sfxEnabled = true
    this.isPaused = false
    this.currentWorld = 'dia'
    this.currentBattleWorld = 'dia'

    this.loadingOverlay = null
    this.loadedWorlds = new Set()
    this.worldLoads = new Map()
    this.loadQueue = Promise.resolve()

    this.music = null
    this.musicLoading = false
    this.musicFailed = false
    this.userInteracted = false
    this.onFirstGesture = null
    this.onSoundUnlocked = null
    this.onMusicDecoded = null
    this.pendingMusicPlay = null

    this.prefetchedUrls = new Set()
    this.prefetchTimer = null
    this.prefetchIdleId = null
    this.musicBootstrapTimer = null
    this.isShuttingDown = false
  }

  create() {
    this.isShuttingDown = false
    this.store = this.game.registry.get('store')
    this.loadingOverlay = this.game.registry.get('loadingOverlay') || null
    const onArenaReady = this.game.registry.get('onArenaReady')
    const hasUserInteracted = this.game.registry.get('hasUserInteracted')
    this.sfxEnabled = this.sys.game.config.inputActivePointers !== 0

    this.storeUnsub = this.store.subscribe((state, event) => this.onStoreEvent(state, event))

    const initialState = this.store.getState()
    this.speedMultiplier = initialState.speedMultiplier
    this.currentWorld = initialState.mode === 'VIEW_SHARED' ? 'dia' : worldOfStage(initialState.unlockedStage)

    const registryWorlds = this.game.registry.get('loadedWorlds')
    this.loadedWorlds = registryWorlds instanceof Set ? registryWorlds : new Set()
    this.loadedWorlds.add(this.currentWorld)
    this.game.registry.set('loadedWorlds', this.loadedWorlds)

    this.layout = this.computeLayout(this.scale.width, this.scale.height)
    this.syncOverlayVars()

    // Fundo em tela cheia
    const bgKey = getWorldBackground(this.currentWorld).key
    ensureFallbackTextures(this, [bgKey])
    this.bg = this.add.image(this.layout.gameW / 2, this.layout.gameH / 2, bgKey)
    this.layoutBackground()
    this.bg.setDepth(0)

    // Grid 4×6 dividido em 2 blocos 4×3 (linhas 0..2 e 3..5) com faixa na divisa
    this.gridGraphics = this.add.graphics()
    this.gridGraphics.setDepth(2)
    this.drawGrid(this.currentWorld)

    // Castelo de areia bem embaixo, parcialmente atrás da loja (depth 3 < loja < defensores 10)
    this.castleSprite = this.add.image(
      this.layout.gameW / 2,
      this.layout.castleY,
      CASTLE_TEXTURE_KEYS.intact
    )
    this.castleSprite.setDisplaySize(this.layout.castleW, this.layout.castleH)
    this.castleSprite.setDepth(3)

    this.sound.setMute(this.store.getState().muted)
    this.setupDeferredMusic(hasUserInteracted)
    this.syncPauseState(this.store.getState().paused)

    this.onSfxEvent = (e) => {
      const key = e?.detail?.key
      if (key) this.playSfx(key)
    }
    window.addEventListener('dca:sfx', this.onSfxEvent)

    // Threshold de drag para separar toque curto de arraste
    this.input.dragDistanceThreshold = DRAG_THRESHOLD

    this.scale.on(Phaser.Scale.Events.RESIZE, this.onResize, this)

    // Limpeza ao encerrar
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.isShuttingDown = true
      this.clearBackgroundTimers()
      this.detachMusicListeners()
      this.scale.off(Phaser.Scale.Events.RESIZE, this.onResize, this)
      if (this.storeUnsub) {
        this.storeUnsub()
        this.storeUnsub = null
      }
      if (this.onSfxEvent) {
        window.removeEventListener('dca:sfx', this.onSfxEvent)
        this.onSfxEvent = null
      }
      this.tweens.killAll()
      if (this.cameras && this.cameras.main) this.cameras.main.resetFX()
    })

    // Listener único para soltar fora da área do canvas durante drag
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, () => {
      if (!this.isDragging) return
      const sourceCell = this.dragSourceId
      this.isDragging = false
      this.dragSourceId = null
      this.restorePrepUnitPosition(sourceCell)
    })

    this.renderBoard(this.store.getState())

    // Input de grid: clique em célula vazia move a unidade selecionada
    this.setupGridInput()

    // Marcador de prontidão para testes de fumaça externos (navegador)
    try {
      window.__dca_arena_ready = true
      window.__dca_arena_error = null
    } catch (e) {
      // sem DOM global (ex.: Node) — ignora
    }

    if (this.loadingOverlay) this.loadingOverlay.hide()
    if (typeof onArenaReady === 'function') onArenaReady()

    this.scheduleBackgroundPrefetch(this.currentWorld)
  }

  computeLayout(gameW = 720, gameH = 1280) {
    const cellW = 170
    const gridW = 4 * cellW // 680
    const gridX = Math.round((gameW - gridW) / 2)

    let measuredTopReserve = 112
    let dockReserve = 184
    try {
      const host = document.getElementById('arena-host')
      const topGrad = document.querySelector('#hud-top .hud-top-gradient')
      const bottomDock = document.getElementById('hud-bottom')
      if (host && host.clientHeight > 0) {
        const logicalPerCss = gameH / host.clientHeight
        if (topGrad) {
          measuredTopReserve = Math.ceil((topGrad.offsetHeight + 4) * logicalPerCss)
        }
        if (bottomDock && bottomDock.offsetHeight > 0) {
          dockReserve = Math.ceil((bottomDock.offsetHeight + 8) * logicalPerCss)
        }
      }
    } catch (e) {
      // ambiente sem DOM — ignora
    }

    const topReserve = Math.max(104, measuredTopReserve) // gradiente suave + nome do mundo/onda + caminhada
    dockReserve = Math.max(168, dockReserve)
    const castleW = 204
    const castleH = 128
    const dockTopY = gameH - dockReserve
    // Castelo inteiro e visível logo acima da loja, no centro (atrás dos defensores e da loja)
    const castleY = Math.round(dockTopY - castleH / 2 + 8)

    const bottomReserve = Math.round(dockReserve + castleH - 18)
    const dividerGap = 78 // faixa dedicada ao botão de lutar na divisa

    const availableForRows = Math.max(540, gameH - topReserve - bottomReserve - dividerGap)
    const cellH = Phaser.Math.Clamp(Math.floor(availableForRows / 6), 96, 128)
    const totalGridH = cellH * 6 + dividerGap
    const extraH = Math.max(0, gameH - topReserve - bottomReserve - totalGridH)

    const enemyGridY = Math.round(topReserve + extraH * 0.42)
    const dividerTopY = enemyGridY + 3 * cellH
    const dividerCenterY = Math.round(dividerTopY + dividerGap / 2)
    const allyGridY = dividerTopY + dividerGap
    const allyBottomY = allyGridY + 3 * cellH

    const dividerYPct = (dividerCenterY / gameH) * 100

    return {
      gameW,
      gameH,
      gridX,
      cellW,
      cellH,
      gridW,
      enemyGridY,
      dividerTopY,
      dividerGap,
      dividerCenterY,
      allyGridY,
      allyBottomY,
      castleW,
      castleH,
      castleY,
      dividerYPct,
      dragOffsetY: -0.4 * cellH,
    }
  }

  syncOverlayVars() {
    try {
      const gameArea = document.getElementById('game-area')
      if (!gameArea) return
      gameArea.style.setProperty('--divider-y', `${this.layout.dividerYPct.toFixed(3)}%`)
    } catch (e) {
      // ambiente sem DOM — ignora
    }
  }

  layoutBackground() {
    if (!this.bg) return
    const { gameW, gameH } = this.layout
    const src = this.bg.texture.getSourceImage()
    const texW = src?.width || 720
    const texH = src?.height || 960
    const scaleX = gameW / texW
    const scaleY = gameH / texH
    if (scaleY >= scaleX) {
      this.bg.setDisplaySize(texW * scaleY, gameH)
    } else {
      this.bg.setDisplaySize(gameW, gameH)
    }
    this.bg.setPosition(gameW / 2, gameH / 2)
  }

  onResize(gameSize) {
    if (!gameSize) return
    if (gameSize.width === this.layout.gameW && gameSize.height === this.layout.gameH) return
    this.layout = this.computeLayout(gameSize.width, gameSize.height)
    this.layoutBackground()
    if (this.gridGraphics) this.drawGrid()
    if (this.castleSprite) {
      this.castleSprite.setPosition(this.layout.gameW / 2, this.layout.castleY)
      this.castleSprite.setDisplaySize(this.layout.castleW, this.layout.castleH)
    }
    this.syncOverlayVars()
    if (this.store && this.store.getState().mode !== 'BATTLE') {
      this.renderBoard(this.store.getState())
    }
  }

  syncWorldVisual(world = 'dia') {
    const resolved = world || 'dia'
    if (this.currentWorld === resolved) return
    this.currentWorld = resolved
    if (this.bg) {
      const bgKey = getWorldBackground(resolved).key
      ensureFallbackTextures(this, [bgKey])
      this.bg.setTexture(bgKey)
      this.layoutBackground()
    }
    if (this.gridGraphics) {
      this.drawGrid(resolved)
    }
  }

  drawGrid(world = this.currentWorld) {
    this.gridGraphics.clear()
    const { gridX, gridW, cellW, cellH, enemyGridY, allyGridY } = this.layout
    const blockH = 3 * cellH

    if (world === 'noite') {
      this.gridGraphics.fillStyle(0x0f1b33, 0.22)
      this.gridGraphics.fillRect(gridX, enemyGridY, gridW, blockH)
      this.gridGraphics.fillStyle(0x6b8cc7, 0.14)
      this.gridGraphics.fillRect(gridX, allyGridY, gridW, blockH)
      this.gridGraphics.lineStyle(2, 0x8ea8d8, 0.45)
    } else {
      this.gridGraphics.fillStyle(0x4a7c59, 0.08)
      this.gridGraphics.fillRect(gridX, enemyGridY, gridW, blockH)
      this.gridGraphics.fillStyle(0xffffff, 0.18)
      this.gridGraphics.fillRect(gridX, allyGridY, gridW, blockH)
      this.gridGraphics.lineStyle(2, 0x8c6d46, 0.55)
    }

    // Bloco inimigo (linhas 0..2) e bloco aliado (linhas 3..5) separados pela faixa da divisa
    for (const blockTop of [enemyGridY, allyGridY]) {
      for (let c = 0; c <= 4; c += 1) {
        const x = gridX + c * cellW
        this.gridGraphics.lineBetween(x, blockTop, x, blockTop + blockH)
      }
      for (let r = 0; r <= 3; r += 1) {
        const y = blockTop + r * cellH
        this.gridGraphics.lineBetween(gridX, y, gridX + gridW, y)
      }
    }

    // Bordas de destaque na divisa (base dos vilões e topo dos defensores)
    if (world === 'noite') {
      this.gridGraphics.lineStyle(3, 0x8ea8d8, 0.78)
    } else {
      this.gridGraphics.lineStyle(3, 0x8c6d46, 0.8)
    }
    this.gridGraphics.lineBetween(gridX, enemyGridY + blockH, gridX + gridW, enemyGridY + blockH)
    this.gridGraphics.lineBetween(gridX, allyGridY, gridX + gridW, allyGridY)
  }

  cellToPos(col, row) {
    const { gridX, cellW, cellH, enemyGridY, allyGridY } = this.layout
    const x = gridX + col * cellW + cellW / 2
    const y =
      row < 3
        ? enemyGridY + row * cellH + cellH / 2
        : allyGridY + (row - 3) * cellH + cellH / 2
    return { x, y }
  }

  // Coordenadas contínuas de sim.js (onde col + 0.5 já representa o centro da célula)
  simToPos(sx, sy) {
    const { gridX, cellW, cellH, enemyGridY, allyGridY } = this.layout
    const x = gridX + sx * cellW
    let y
    if (sy <= 2.5) {
      y = enemyGridY + sy * cellH
    } else if (sy >= 3.5) {
      y = allyGridY + (sy - 3) * cellH
    } else {
      const y0 = enemyGridY + 2.5 * cellH
      const y1 = allyGridY + 0.5 * cellH
      y = y0 + (sy - 2.5) * (y1 - y0)
    }
    return { x, y }
  }

  // ---- Render board (PREP / VIEW_SHARED / RESULT) ----

  renderBoard(state) {
    this.clearUnits()

    if (state.mode === 'VIEW_SHARED') {
      this.syncWorldVisual('dia')
      this.updateCastleVisual(state)
      return
    }

    const board = state.board || []
    const mode = state.mode
    const world = worldOfStage(state.unlockedStage)
    if (!this.loadedWorlds.has(world)) {
      this.transitionToWorld(world)
      return
    }
    this.syncWorldVisual(world)

    // Defensores
    for (const unit of board) {
      const grid = this.cellToGridFromCell(unit.cell)
      if (!grid) continue
      const pos = this.cellToPos(grid.col, grid.row)
      this.addDefenderSprite(unit, pos.x, pos.y, world)
    }

    // Inimigos da fase atual (somente leitura para planejamento, linhas 0..2)
    if (mode === 'PREP' || mode === 'RESULT') {
      const composition = this.getCurrentComposition(state)
      const stageMeta = STAGE_META[String(state.unlockedStage)] || { enemyStars: 1 }
      for (const slot of composition) {
        const pos = this.cellToPos(slot.col, slot.row)
        this.addEnemySprite(slot, pos.x, pos.y, stageMeta.enemyStars || 1, world, stageMeta.bossStars || null)
      }
    }

    this.updateMergeRings(board)
    this.updateCastleVisual(state)
  }

  cellToGridFromCell(cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 11) return null
    return { col: cell % 4, row: 3 + Math.floor(cell / 4) }
  }

  getCurrentComposition(state) {
    const comp = state.stageCompositions && state.stageCompositions[String(state.unlockedStage)]
    return comp || []
  }

  addDefenderSprite(unit, x, y, world = 'dia') {
    const tier = unit.tier ?? unit.level ?? 1
    const key = defenderTextureKeyForTier(unit.familyId, tier)
    const scale = getTierMeta(tier).scale
    const displaySize = 100 * scale

    const sprite = this.add.image(x, y, key)
    sprite.setDisplaySize(displaySize, displaySize)
    sprite.setDepth(10)
    sprite.setData('cell', unit.cell)

    // Barra de HP
    const hpBg = this.add.rectangle(x, y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(x - displaySize / 2, y - displaySize / 2 - 8, displaySize, 6, 0x6abf69)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)

    // Estrelas da escada + indicador de trava noturna no teto do mundo dia
    const starsCount = tierToStars(tier)
    const cappedByWorld = tier >= maxTierForWorld(world) && tier < MAX_TIER
    const starsLabel = '★'.repeat(starsCount) + (cappedByWorld ? ' 🌙' : '')
    const stars = this.add.text(x, y + displaySize / 2 + 8, starsLabel, {
      fontSize: '14px',
      color: '#f4c542',
      stroke: '#000000',
      strokeThickness: 2,
    })
    stars.setOrigin(0.5)
    stars.setDepth(11)

    this.units.set(unit.cell, { sprite, hpBg, hpFill, stars, data: unit, displaySize })

    // Input apenas em PREP
    if (this.store.getState().mode === 'PREP') {
      this.setupUnitInput(sprite, unit.cell)
    }
  }

  addEnemySprite(slot, x, y, enemyStars = 1, world = 'dia', bossStars = null) {
    const key = getEnemySkin(slot.enemyId, world)?.textureKey || enemyTextureKey(slot.enemyId, world)
    const stats = getEnemyStats(slot.enemyId)
    const displaySize = stats?.isBoss ? Math.round(98 * (stats.scale || 2.0)) : 90
    const sprite = this.add.image(x, y, key)
    sprite.setDisplaySize(displaySize, displaySize)
    sprite.setDepth(10)
    sprite.setData('slotId', slot.slotId)

    const hpBg = this.add.rectangle(x, y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(x - displaySize / 2, y - displaySize / 2 - 8, displaySize, 6, 0xd9534f)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)

    const starCount = stats?.isBoss ? (bossStars || stats.bossStars || 2) : enemyStars
    const stars = this.add.text(x, y + displaySize / 2 + 8, '★'.repeat(starCount), {
      fontSize: '14px',
      color: '#f4c542',
      stroke: '#000000',
      strokeThickness: 2,
    })
    stars.setOrigin(0.5)
    stars.setDepth(11)

    this.enemySprites.set(slot.slotId, { sprite, hpBg, hpFill, stars, displaySize })
  }

  positionPrepEntry(entry, x, y) {
    if (!entry || !entry.sprite || !entry.sprite.active) return
    entry.sprite.x = x
    entry.sprite.y = y
    if (entry.hpBg && entry.hpBg.active) {
      entry.hpBg.x = x
      entry.hpBg.y = y - entry.displaySize / 2 - 8
    }
    if (entry.hpFill && entry.hpFill.active) {
      entry.hpFill.x = x - entry.displaySize / 2
      entry.hpFill.y = y - entry.displaySize / 2 - 8
    }
    if (entry.stars && entry.stars.active) {
      entry.stars.x = x
      entry.stars.y = y + entry.displaySize / 2 + 8
    }
  }

  restorePrepUnitPosition(cell) {
    if (cell === null || cell === undefined) return
    const entry = this.units.get(cell)
    const grid = this.cellToGridFromCell(cell)
    if (!entry || !grid) return
    const pos = this.cellToPos(grid.col, grid.row)
    if (entry.sprite && entry.sprite.active) {
      entry.sprite.setDepth(10)
    }
    this.positionPrepEntry(entry, pos.x, pos.y)
  }

  setupUnitInput(sprite, cell) {
    sprite.setInteractive({ cursor: 'pointer', draggable: true })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, () => {
      if (this.isPaused || this.store.getState().mode !== 'PREP') return
      this.didDrag = false
    })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG_START, () => {
      if (this.isPaused || this.store.getState().mode !== 'PREP') return
      this.isDragging = true
      this.didDrag = true
      this.dragSourceId = cell
      sprite.setDepth(100)
    })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer, dragX, dragY) => {
      if (this.isPaused || !this.isDragging || this.dragSourceId !== cell) return
      // Offset vertical para toque (dedo não cobre o sprite)
      const { gridX, cellW, allyGridY, cellH, dragOffsetY } = this.layout
      const targetY = pointer.wasTouch ? dragY + dragOffsetY : dragY
      const nx = Phaser.Math.Clamp(dragX, gridX, gridX + 4 * cellW - 1)
      const ny = Phaser.Math.Clamp(targetY, allyGridY, allyGridY + 3 * cellH - 1)
      const entry = this.units.get(cell)
      this.positionPrepEntry(entry, nx, ny)
    })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () => {
      if (!this.isDragging || this.dragSourceId !== cell) return
      const sourceCell = this.dragSourceId
      this.isDragging = false
      this.dragSourceId = null

      const targetCell = this.posToCell(sprite.x, sprite.y)
      if (targetCell !== -1 && targetCell !== sourceCell) {
        const res = this.store.moveOrMergeOrSwap(sourceCell, targetCell)
        if (res.ok) {
          if (res.mergeBlockedByWorld) {
            try {
              window.dispatchEvent(new CustomEvent('dca:toast', { detail: 'Evolui à noite 🌙' }))
            } catch (e) { /* ignore */ }
          }
          // renderBoard() já recriou todos os sprites — não tocar no sprite destruído
          return
        }
      }
      this.restorePrepUnitPosition(sourceCell)
    })

    // Tap curto (em pointerup para não conflitar com início de drag)
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_UP, () => {
      if (this.isPaused || this.store.getState().mode !== 'PREP') return
      if (this.didDrag) {
        this.didDrag = false
        return
      }
      this.handleTap(cell)
    })
  }

  // Clique em célula vazia do grid aliado: move a unidade selecionada ou limpa seleção
  setupGridInput() {
    this.input.on(Phaser.Input.Events.POINTER_UP, (pointer, currentlyOver) => {
      if (this.isPaused) return
      if (this.isDragging || this.didDrag) {
        this.didDrag = false
        return
      }
      if (currentlyOver && currentlyOver.length > 0) return

      const state = this.store.getState()
      if (state.mode !== 'PREP') return
      if (state.selectedCell === null) return

      const cell = this.posToCell(pointer.worldX, pointer.worldY)
      if (cell === -1) {
        this.store.selectCell(null)
        return
      }
      const unitAt = state.board.find((u) => u.cell === cell)
      if (unitAt) return
      this.store.moveOrMergeOrSwap(state.selectedCell, cell)
    })
  }

  posToCell(x, y) {
    const { gridX, cellW, allyGridY, cellH } = this.layout
    const col = Math.floor((x - gridX) / cellW)
    const allyRow = Math.floor((y - allyGridY) / cellH)
    if (col < 0 || col > 3 || allyRow < 0 || allyRow > 2) return -1
    return allyRow * 4 + col
  }

  handleTap(cell) {
    const state = this.store.getState()
    if (state.mode !== 'PREP') return

    const selected = state.selectedCell
    if (selected === null) {
      this.store.selectCell(cell)
    } else if (selected === cell) {
      this.store.selectCell(null)
    } else {
      const res = this.store.moveOrMergeOrSwap(selected, cell)
      if (res.ok && res.mergeBlockedByWorld) {
        try {
          window.dispatchEvent(new CustomEvent('dca:toast', { detail: 'Evolui à noite 🌙' }))
        } catch (e) { /* ignore */ }
      }
    }
  }

  updateMergeRings(board) {
    if (this.selectionRing) {
      this.selectionRing.destroy()
      this.selectionRing = null
    }
    for (const circle of this.mergeRings.values()) {
      circle.destroy()
    }
    this.mergeRings.clear()

    const state = this.store.getState()
    if (state.mode !== 'PREP') return

    const selected = state.selectedCell
    if (selected === null) return

    const source = board.find((u) => u.cell === selected)
    if (!source) return

    // Anel discreto indicando a célula selecionada
    const srcGrid = this.cellToGridFromCell(selected)
    if (srcGrid) {
      const srcPos = this.cellToPos(srcGrid.col, srcGrid.row)
      this.selectionRing = this.add.circle(srcPos.x, srcPos.y, 50, 0xffffff, 0)
      this.selectionRing.setStrokeStyle(3, 0xffffff, 0.85)
      this.selectionRing.setDepth(5)
    }

    // Teto do mundo atual atingido — não destaca pares fundíveis
    const world = worldOfStage(state.unlockedStage)
    const sourceTier = source.tier ?? source.level ?? 1
    if (sourceTier >= maxTierForWorld(world)) return

    const mergeable = []
    for (const u of board) {
      const uTier = u.tier ?? u.level ?? 1
      if (u.cell !== selected && u.familyId === source.familyId && uTier === sourceTier) {
        mergeable.push(u.cell)
      }
    }

    for (const cell of mergeable) {
      const grid = this.cellToGridFromCell(cell)
      if (!grid) continue
      const pos = this.cellToPos(grid.col, grid.row)
      const circle = this.add.circle(pos.x, pos.y, 32, 0xf4c542, 0)
      circle.setStrokeStyle(4, 0xf4c542, 1)
      circle.setDepth(5)
      this.mergeRings.set(cell, circle)

      this.tweens.add({
        targets: circle,
        scaleX: 1.3,
        scaleY: 1.3,
        alpha: 0.4,
        duration: 800,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      })
    }
  }

  // ---- Castelo ----

  updateCastleVisual(state) {
    const mode = state.mode
    if (mode === 'BATTLE') return // o sim controla via CASTLE_STATE
    let castleState = 'intact'
    if (mode === 'RESULT') {
      const r = state.lastResult
      castleState = (r && r.outcome === 'LOSS') ? 'collapsed' : 'intact'
    }
    this.setCastleState(castleState)
  }

  setCastleState(stateKey) {
    const resolved = stateKey || 'intact'
    this.castleStateKey = resolved
    const keyMap = { intact: CASTLE_TEXTURE_KEYS.intact, cracked: CASTLE_TEXTURE_KEYS.cracked, collapsed: CASTLE_TEXTURE_KEYS.collapsed }
    const key = keyMap[resolved] || CASTLE_TEXTURE_KEYS.intact
    if (this.castleSprite.texture.key === key) return
    this.castleSprite.setTexture(key)
  }

  onCastleState(nextState) {
    const resolved = nextState || 'intact'
    if (resolved === this.castleStateKey) return
    const prev = this.castleStateKey
    this.setCastleState(resolved)
    if (prev === 'intact' && resolved === 'cracked' && this.castleSprite && this.castleSprite.active) {
      spawnCastleHitEffect(this, {
        x: this.layout.gameW / 2,
        y: this.layout.castleY,
        width: this.layout.castleW,
        height: this.layout.castleH,
        side: 'center',
        intensity: 'medium',
      })
      const baseX = this.layout.gameW / 2
      this.tweens.killTweensOf(this.castleSprite)
      this.castleSprite.x = baseX
      this.tweens.chain({
        targets: this.castleSprite,
        tweens: [
          { x: baseX - 6, duration: 45, ease: 'Sine.easeInOut' },
          { x: baseX + 6, duration: 55, ease: 'Sine.easeInOut' },
          { x: baseX - 4, duration: 45, ease: 'Sine.easeInOut' },
          { x: baseX, duration: 45, ease: 'Sine.easeOut' },
        ],
      })
    }
  }

  // ---- Eventos da store ----

  syncPauseState(paused) {
    const next = Boolean(paused)
    if (this.isPaused === next) return
    this.isPaused = next
    if (next) {
      this.tweens.pauseAll()
    } else {
      this.tweens.resumeAll()
    }
  }

  onStoreEvent(state, event) {
    switch (event) {
      case 'BUY':
      case 'MOVE':
      case 'SWAP':
      case 'SELL':
        this.renderBoard(state)
        this.playSfx('sfx_buy')
        break
      case 'MERGE': {
        let mergedInfo = null
        for (const u of state.board) {
          const prev = this.units.get(u.cell)
          const prevTier = prev?.data ? (prev.data.tier ?? prev.data.level ?? 1) : 0
          const newTier = u.tier ?? u.level ?? 1
          if (prev && newTier > prevTier) {
            mergedInfo = {
              cell: u.cell,
              tier: newTier,
              isSpeciesEvolution: tierToSpeciesLevel(newTier) > tierToSpeciesLevel(prevTier),
            }
            break
          }
        }
        this.tweens.timeScale = 1
        this.renderBoard(state)
        this.playSfx('sfx_merge')
        if (mergedInfo) {
          const mergedEntry = this.units.get(mergedInfo.cell)
          if (mergedEntry?.sprite?.active) {
            spawnMergeEffect(this, {
              x: mergedEntry.sprite.x,
              y: mergedEntry.sprite.y,
              tier: mergedInfo.tier,
              isSpeciesEvolution: mergedInfo.isSpeciesEvolution,
            })
            const popFactor = mergedInfo.isSpeciesEvolution ? 1.35 : 1.22
            const baseX = mergedEntry.sprite.scaleX
            const baseY = mergedEntry.sprite.scaleY
            this.tweens.add({
              targets: mergedEntry.sprite,
              scaleX: baseX * popFactor,
              scaleY: baseY * popFactor,
              duration: 140,
              ease: 'Back.easeOut',
              yoyo: true,
            })
          }
        }
        break
      }
      case 'BATTLE_START':
        this.syncPauseState(state.paused)
        this.startBattleVisual()
        break
      case 'BATTLE_END':
        this.handleBattleEnd(state)
        break
      case 'SELECT':
        this.updateMergeRings(state.board)
        break
      case 'PREP':
        this.tweens.timeScale = 1
        this.renderBoard(state)
        break
      case 'MUTE':
        this.sound.setMute(state.muted)
        if (!state.muted) this.ensureMusicLoadedAndPlaying()
        break
      case 'VOLUME':
        if (this.music) this.music.setVolume(state.musicVolume)
        if (state.musicVolume > 0) this.ensureMusicLoadedAndPlaying()
        break
      case 'PAUSE':
        this.syncPauseState(state.paused)
        break
      case 'RESET':
        this.syncPauseState(false)
        this.tweens.timeScale = 1
        this.accumulator = 0
        this.simState = null
        this.renderBoard(state)
        break
      case 'DEBUG':
        this.speedMultiplier = state.speedMultiplier
        if (state.mode === 'PREP') {
          this.renderBoard(state)
        }
        break
    }
  }

  // ---- Batalha visual ----

  startBattleVisual() {
    const state = this.store.getState()
    this.clearUnits()

    const composition = state.stageCompositions && state.stageCompositions[String(state.unlockedStage)]
    const sim = createBattleState(state.board, state.unlockedStage, composition)
    const world = worldOfStage(state.unlockedStage)
    if (!this.loadedWorlds.has(world)) {
      ensureFallbackTextures(this, getAllWorldTextureKeys(world))
      this.loadWorldAssets(world, { showOverlay: false })
    }
    this.syncWorldVisual(world)
    this.currentBattleWorld = world
    this.simState = sim
    this.accumulator = 0

    for (const e of sim.entities) {
      this.addBattleEntity(e, world)
    }

    const boss = sim.entities.find((e) => e.team === 'enemy' && e.isBoss)
    if (boss) {
      const bossName = getEnemySkin(boss.enemyId, world)?.name || getEnemyStats(boss.enemyId)?.name || 'Chefe'
      this.store.setBossHp(boss.hp, boss.maxHp, bossName)
    }

    this.store.setBattleTimeLeft(MAX_BATTLE_MS)
    this.setCastleState('intact')
  }

  addBattleEntity(e, world = 'dia') {
    const pos = this.simToPos(e.x, e.y)
    let key
    let displaySize
    let hpColor
    let starsText = ''

    if (e.team === 'ally') {
      const tier = e.tier ?? e.level ?? 1
      key = defenderTextureKeyForTier(e.familyId, tier)
      const scale = getTierMeta(tier).scale
      displaySize = 100 * scale
      hpColor = 0x6abf69
      starsText = '★'.repeat(e.stars || tierToStars(tier))
    } else {
      key = getEnemySkin(e.enemyId, world)?.textureKey || enemyTextureKey(e.enemyId, world)
      const stats = getEnemyStats(e.enemyId)
      displaySize = stats?.isBoss ? Math.round(98 * (stats.scale || 2.0)) : 90
      hpColor = 0xd9534f
      starsText = '★'.repeat(e.level || 1)
    }

    const sprite = this.add.image(pos.x, pos.y, key)
    sprite.setDisplaySize(displaySize, displaySize)
    sprite.setDepth(10)
    sprite.setData('simId', e.id)

    const hpBg = this.add.rectangle(pos.x, pos.y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(pos.x - displaySize / 2, pos.y - displaySize / 2 - 8, displaySize, 6, hpColor)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)

    let stars = null
    if (starsText) {
      stars = this.add.text(pos.x, pos.y + displaySize / 2 + 8, starsText, {
        fontSize: '14px',
        color: '#f4c542',
        stroke: '#000000',
        strokeThickness: 2,
      })
      stars.setOrigin(0.5)
      stars.setDepth(11)
    }

    this.battleEntities.set(e.id, {
      sprite,
      hpBg,
      hpFill,
      stars,
      displaySize,
      baseScaleX: sprite.scaleX,
      baseScaleY: sprite.scaleY,
      lunge: { x: 0, y: 0 },
      knockback: { x: 0, y: 0 },
      dying: false,
      data: e,
    })
  }

  trackTransient(obj) {
    if (obj) this.transientObjects.add(obj)
    return obj
  }

  destroyTransient(obj) {
    if (!obj) return
    this.transientObjects.delete(obj)
    this.vfxParticles.delete(obj)
    if (obj.active) obj.destroy()
  }

  clearUnits() {
    this.tweens.killAll()
    if (this.cameras && this.cameras.main) this.cameras.main.resetFX()
    this.isDragging = false
    this.didDrag = false
    this.dragSourceId = null

    for (const tg of this.bossTelegraphs.values()) {
      tg.destroy()
    }
    this.bossTelegraphs.clear()

    for (const obj of this.transientObjects) {
      if (obj && obj.active) obj.destroy()
    }
    this.transientObjects.clear()
    this.vfxParticles.clear()

    if (this.selectionRing) {
      this.selectionRing.destroy()
      this.selectionRing = null
    }
    for (const circle of this.mergeRings.values()) {
      circle.destroy()
    }
    this.mergeRings.clear()

    for (const entry of this.units.values()) {
      entry.sprite.destroy()
      entry.hpBg.destroy()
      entry.hpFill.destroy()
      if (entry.stars) entry.stars.destroy()
    }
    this.units.clear()

    for (const entry of this.enemySprites.values()) {
      entry.sprite.destroy()
      entry.hpBg.destroy()
      entry.hpFill.destroy()
      if (entry.stars) entry.stars.destroy()
    }
    this.enemySprites.clear()

    for (const entry of this.battleEntities.values()) {
      if (entry.sprite && entry.sprite.active) entry.sprite.destroy()
      if (entry.hpBg && entry.hpBg.active) entry.hpBg.destroy()
      if (entry.hpFill && entry.hpFill.active) entry.hpFill.destroy()
      if (entry.stars && entry.stars.active) entry.stars.destroy()
    }
    this.battleEntities.clear()

    // Varredura de segurança: destrói qualquer objeto residual além de fundo, grid e castelo
    const keep = new Set([this.bg, this.gridGraphics, this.castleSprite])
    for (const child of [...this.children.list]) {
      if (!keep.has(child) && child && child.active) {
        child.destroy()
      }
    }
  }

  update(time, delta) {
    if (this.isPaused || !this.simState) return

    this.accumulator += Math.min(delta, 250)
    const stepMs = TICK_MS / this.speedMultiplier

    while (this.accumulator >= stepMs && this.simState && !this.simState.outcome) {
      this.accumulator -= stepMs
      const events = stepBattle(this.simState)
      this.processEvents(events)
    }

    // processEvents pode ter encerrado a batalha via BATTLE_END → handleBattleEnd → simState = null
    if (!this.simState) return

    this.syncBossTelegraphs()
    this.store.setBattleTimeLeft(Math.max(0, MAX_BATTLE_MS - this.simState.elapsedMs))

    // Sincronizar posições dos sprites vivos e barras de HP com o simState
    for (const e of this.simState.entities) {
      if (!e.alive) continue
      const entry = this.battleEntities.get(e.id)
      if (!entry || entry.dying || !entry.sprite.active) continue

      const pos = this.simToPos(e.x, e.y)
      const px = pos.x + entry.lunge.x + entry.knockback.x
      const py = pos.y + entry.lunge.y + entry.knockback.y

      entry.sprite.x = px
      entry.sprite.y = py
      if (entry.hpBg && entry.hpBg.active) {
        entry.hpBg.x = px
        entry.hpBg.y = py - entry.displaySize / 2 - 8
      }
      if (entry.hpFill && entry.hpFill.active) {
        entry.hpFill.x = px - entry.displaySize / 2
        entry.hpFill.y = py - entry.displaySize / 2 - 8
      }
      if (entry.stars && entry.stars.active) {
        entry.stars.x = px
        entry.stars.y = py + entry.displaySize / 2 + 8
      }
    }

    // Sincronizar tweens time scale
    this.tweens.timeScale = this.speedMultiplier

    if (this.simState.outcome) {
      this.simState = null
      this.accumulator = 0
    }
  }

  syncBossTelegraphs() {
    if (!this.simState) return
    const activeBossIds = new Set()
    const pxPerCell = (this.layout.cellW + this.layout.cellH) / 2

    for (const e of this.simState.entities) {
      if (!e.alive || !e.isBoss || !e.stomp) continue
      activeBossIds.add(e.id)
      const nextIsSpecial = ((e.attackCount + 1) % e.stomp.everyAttacks) === e.stomp.firstAttack
      const target = e.targetId ? this.simState.entities.find((t) => t.id === e.targetId && t.alive) : null
      let shouldWarn = false
      if (nextIsSpecial && target) {
        if (e.state === 'ATTACKING') {
          shouldWarn = e.attackCooldownMs > 0 && e.attackCooldownMs <= 450
        } else if (e.state === 'MOVING') {
          const d = Math.hypot(target.x - e.x, target.y - e.y)
          shouldWarn = e.attackCooldownMs <= 450 && d <= e.range + 0.75
        }
      }

      const existing = this.bossTelegraphs.get(e.id)
      if (shouldWarn) {
        const targetEntry = this.battleEntities.get(target.id)
        const targetPos = targetEntry?.sprite?.active
          ? { x: targetEntry.sprite.x, y: targetEntry.sprite.y }
          : this.simToPos(target.x, target.y)
        if (existing) {
          existing.setPosition(targetPos.x, targetPos.y)
        } else {
          const tg = createBossTelegraph(this, {
            cx: targetPos.x,
            cy: targetPos.y,
            targetRadius: e.stomp.radius * pxPerCell,
            shape: 'circle',
          })
          this.bossTelegraphs.set(e.id, tg)
        }
      } else if (existing) {
        existing.destroy()
        this.bossTelegraphs.delete(e.id)
      }
    }

    for (const [bossId, tg] of this.bossTelegraphs.entries()) {
      if (!activeBossIds.has(bossId)) {
        tg.destroy()
        this.bossTelegraphs.delete(bossId)
      }
    }
  }

  applyVisualKnockback(targetEntry, fromX, fromY, distancePx = 9) {
    if (!targetEntry || targetEntry.dying || !targetEntry.sprite || !targetEntry.sprite.active) return
    const dx = targetEntry.sprite.x - fromX
    const dy = targetEntry.sprite.y - fromY
    const len = Math.sqrt(dx * dx + dy * dy)
    const dirX = len > 1 ? dx / len : 0
    const dirY = len > 1 ? dy / len : -1
    const dist = targetEntry.data?.isBoss ? Math.min(4, distancePx * 0.45) : distancePx

    this.tweens.killTweensOf(targetEntry.knockback)
    this.tweens.chain({
      targets: targetEntry.knockback,
      tweens: [
        { x: dirX * dist, y: dirY * dist, duration: 55, ease: 'Quad.easeOut' },
        { x: 0, y: 0, duration: 110, ease: 'Quad.easeInOut' },
      ],
    })
  }

  processEvents(events) {
    const damageByTarget = new Map()
    const drawnWindCones = new Set()
    let battleEndEvent = null

    for (const ev of events) {
      switch (ev.type) {
        case 'DAMAGE': {
          this.onDamage(ev)
          const entry = this.battleEntities.get(ev.targetId)
          if (entry && !entry.dying && entry.sprite && entry.sprite.active) {
            const prev = damageByTarget.get(ev.targetId)
            if (prev) {
              prev.amount += ev.amount
            } else {
              damageByTarget.set(ev.targetId, {
                amount: ev.amount,
                x: entry.sprite.x,
                y: entry.sprite.y,
                displaySize: entry.displaySize || 80,
                targetTeam: ev.targetTeam,
                isBoss: Boolean(entry.data?.isBoss),
              })
            }
          }
          if (ev.targetTeam === 'enemy' && ev.attackerTeam === 'ally' && this.simState) {
            const target = this.simState.entities.find((e) => e.id === ev.targetId)
            if (target && target.isBoss) {
              const bossName = getEnemySkin(target.enemyId, this.currentBattleWorld)?.name || getEnemyStats(target.enemyId)?.name || 'Chefe'
              this.store.setBossHp(ev.remainingHp, ev.maxHp, bossName)
            }
          }
          break
        }
        case 'ATTACK':
          this.onAttack(ev, drawnWindCones)
          break
        case 'AOE':
          this.onAOE(ev, events, drawnWindCones)
          break
        case 'KILL':
          this.onKill(ev)
          break
        case 'CASTLE_STATE':
          this.onCastleState(ev.state)
          break
        case 'BATTLE_END':
          battleEndEvent = ev
          break
      }
    }

    if (!battleEndEvent && this.store.getState().showDamageNumbers !== false) {
      for (const agg of damageByTarget.values()) {
        this.damagePopCounter = (this.damagePopCounter + 1) % 5
        const offsetX = (this.damagePopCounter - 2) * 8
        spawnDamageNumber(this, {
          x: agg.x,
          y: agg.y - agg.displaySize * 0.44,
          amount: agg.amount,
          targetTeam: agg.targetTeam,
          isBoss: agg.isBoss,
          offsetX,
        })
      }
    }

    if (battleEndEvent) {
      const alliesAlive = this.simState
        ? this.simState.entities.filter((e) => e.team === 'ally' && e.alive).length
        : null
      const enemiesAlive = this.simState
        ? this.simState.entities.filter((e) => e.team === 'enemy' && e.alive).length
        : null
      this.store.finishBattle({
        outcome: battleEndEvent.outcome,
        killedSlotIds: battleEndEvent.killedSlotIds,
        elapsedMs: battleEndEvent.elapsedMs,
        alliesAlive,
        enemiesAlive,
      })
    }
  }

  pulseTarget(targetEntry, factor = 1.12, duration = 80) {
    if (!targetEntry || targetEntry.dying || !targetEntry.sprite || !targetEntry.sprite.active) return
    this.tweens.killTweensOf(targetEntry.sprite)
    targetEntry.sprite.setScale(targetEntry.baseScaleX, targetEntry.baseScaleY)
    this.tweens.add({
      targets: targetEntry.sprite,
      scaleX: targetEntry.baseScaleX * factor,
      scaleY: targetEntry.baseScaleY * factor,
      duration,
      yoyo: true,
    })
  }

  onAttack(ev, drawnWindCones = new Set()) {
    const attackerEntry = this.battleEntities.get(ev.attackerId)
    const targetEntry = this.battleEntities.get(ev.targetId)
    if (!attackerEntry || !targetEntry) return
    if (!attackerEntry.sprite.active || !targetEntry.sprite.active) return

    const fromX = attackerEntry.sprite.x
    const fromY = attackerEntry.sprite.y
    const toX = targetEntry.sprite.x
    const toY = targetEntry.sprite.y
    const level = attackerEntry.data?.speciesLevel || attackerEntry.data?.level || 1
    const tier = attackerEntry.data?.tier || level
    const attackFx = attackerEntry.data?.attackFx || null

    if (ev.ranged) {
      if (ev.special === 'gaivota_aoe' || attackFx === 'wind') {
        const aoeRadius = (attackerEntry.data?.aoeRadius || 1.2) * ((this.layout.cellW + this.layout.cellH) / 2)
        spawnGaivotaCone(this, {
          level,
          tier,
          fromX,
          fromY,
          cx: toX,
          cy: toY,
          targetRadius: aoeRadius,
        })
        drawnWindCones.add(ev.attackerId)
        this.pulseTarget(attackerEntry, 1.16, 95)
        this.playSfx('sfx_hit')
        this.pulseTarget(targetEntry, 1.12, 90)
        this.applyVisualKnockback(targetEntry, fromX, fromY, 5)
        return
      }
      // Pulso de disparo no atacante para deixar claro o ataque à distância
      this.pulseTarget(attackerEntry, 1.14, 90)
      spawnRangedAttack(this, {
        attackerKind: ev.attackerKind,
        attackFx,
        level,
        tier,
        world: this.currentBattleWorld,
        fromX,
        fromY,
        toX,
        toY,
        onImpact: () => {
          this.playSfx('sfx_hit')
          this.pulseTarget(targetEntry, 1.12, 90)
          this.applyVisualKnockback(targetEntry, fromX, fromY, 5)
        },
      })
    } else {
      const dx = toX - fromX
      const dy = toY - fromY
      const len = Math.sqrt(dx * dx + dy * dy)
      const triggerHit = () => {
        spawnMeleeImpact(this, {
          attackerKind: ev.attackerKind,
          attackFx,
          level,
          tier,
          fromX,
          fromY,
          toX: targetEntry.sprite.active ? targetEntry.sprite.x : toX,
          toY: targetEntry.sprite.active ? targetEntry.sprite.y : toY,
        })
        this.playSfx('sfx_hit')
        this.pulseTarget(targetEntry, 1.12, 85)
        this.applyVisualKnockback(targetEntry, fromX, fromY, attackerEntry.data?.isBoss ? 12 : 9)
      }
      if (len > 1) {
        const dirX = dx / len
        const dirY = dy / len
        const hitDist = Math.min(26, len * 0.45)
        this.tweens.killTweensOf(attackerEntry.lunge)
        this.tweens.killTweensOf(attackerEntry.sprite)
        attackerEntry.sprite.setScale(attackerEntry.baseScaleX, attackerEntry.baseScaleY)

        // Antecipação (~80ms squash + recuo) → avanço rápido → impacto → retorno
        this.tweens.chain({
          targets: attackerEntry.sprite,
          tweens: [
            { scaleX: attackerEntry.baseScaleX * 1.14, scaleY: attackerEntry.baseScaleY * 0.86, duration: 80, ease: 'Quad.easeOut' },
            { scaleX: attackerEntry.baseScaleX * 0.94, scaleY: attackerEntry.baseScaleY * 1.08, duration: 65, ease: 'Cubic.easeIn' },
            { scaleX: attackerEntry.baseScaleX, scaleY: attackerEntry.baseScaleY, duration: 95, ease: 'Quad.easeOut' },
          ],
        })
        this.tweens.chain({
          targets: attackerEntry.lunge,
          tweens: [
            { x: -dirX * 6, y: -dirY * 6, duration: 80, ease: 'Quad.easeOut' },
            {
              x: dirX * hitDist,
              y: dirY * hitDist,
              duration: 65,
              ease: 'Cubic.easeIn',
              onComplete: () => {
                if (!attackerEntry.sprite.active || attackerEntry.dying) return
                triggerHit()
              },
            },
            { x: 0, y: 0, duration: 95, ease: 'Quad.easeOut' },
          ],
        })
      } else {
        triggerHit()
      }
    }
  }

  onAOE(ev, tickEvents = [], drawnWindCones = new Set()) {
    if (ev.special === 'gaivota_aoe' && drawnWindCones.has(ev.attackerId)) {
      return
    }
    if (ev.special === 'javali_stomp') {
      const tg = this.bossTelegraphs.get(ev.attackerId)
      if (tg) {
        tg.destroy()
        this.bossTelegraphs.delete(ev.attackerId)
      }
    }

    const { x: cx, y: cy } = this.simToPos(ev.center.x, ev.center.y)
    const targetRadius = ev.radius * ((this.layout.cellW + this.layout.cellH) / 2)
    const attackerEntry = this.battleEntities.get(ev.attackerId)
    let fromX = cx
    let fromY = cy + 90
    if (attackerEntry?.sprite?.active) {
      fromX = attackerEntry.sprite.x
      fromY = attackerEntry.sprite.y
    } else {
      const attackerEnt = this.simState?.entities?.find((e) => e.id === ev.attackerId)
      if (attackerEnt) {
        const pos = this.simToPos(attackerEnt.x, attackerEnt.y)
        fromX = pos.x
        fromY = pos.y
      }
    }
    const level = attackerEntry?.data?.speciesLevel || tierToSpeciesLevel(ev.attackerLevel || 1)
    const tier = attackerEntry?.data?.tier || level
    const skin = ev.attackerKind ? getEnemySkin(ev.attackerKind, this.currentBattleWorld) : null
    const abilityVfx = skin?.ability?.vfx || null
    const targets = []
    if (ev.special === 'javali_stomp') {
      targets.push({ x: cx, y: cy })
      for (const d of tickEvents) {
        if (d.type !== 'DAMAGE' || d.special !== 'javali_stomp' || d.attackerId !== ev.attackerId) continue
        const entry = this.battleEntities.get(d.targetId)
        if (entry?.sprite?.active) {
          targets.push({ x: entry.sprite.x, y: entry.sprite.y })
        } else {
          const ent = this.simState?.entities?.find((e) => e.id === d.targetId)
          if (ent) targets.push(this.simToPos(ent.x, ent.y))
        }
      }
    }
    spawnAoeEffect(this, {
      special: ev.special,
      attackerKind: ev.attackerKind,
      abilityVfx,
      targets,
      level,
      tier,
      fromX,
      fromY,
      cx,
      cy,
      targetRadius,
    })
  }

  onKill(ev) {
    const tg = this.bossTelegraphs.get(ev.targetId)
    if (tg) {
      tg.destroy()
      this.bossTelegraphs.delete(ev.targetId)
    }

    const entry = this.battleEntities.get(ev.targetId)
    if (!entry) return

    entry.dying = true
    this.battleEntities.delete(ev.targetId)

    if (entry.hpBg && entry.hpBg.active) entry.hpBg.destroy()
    if (entry.hpFill && entry.hpFill.active) entry.hpFill.destroy()
    if (entry.stars && entry.stars.active) entry.stars.destroy()

    if (!entry.sprite || !entry.sprite.active) return
    const { x, y } = entry.sprite
    const displaySize = entry.displaySize || 90
    const isBoss = Boolean(entry.data?.isBoss)

    this.tweens.killTweensOf(entry.sprite)
    this.tweens.killTweensOf(entry.lunge)
    this.tweens.killTweensOf(entry.knockback)
    this.trackTransient(entry.sprite)

    spawnDeathEffect(this, { x, y, displaySize, isBoss })

    if (ev.team === 'ally') {
      let anyAllyLeft = false
      for (const other of this.battleEntities.values()) {
        if (!other.dying && other.data?.team === 'ally') {
          anyAllyLeft = true
          break
        }
      }
      if (anyAllyLeft) {
        const side = x < this.layout.gameW * 0.38 ? 'left' : x > this.layout.gameW * 0.62 ? 'right' : 'center'
        spawnCastleHitEffect(this, {
          x: this.layout.gameW / 2,
          y: this.layout.castleY,
          width: this.layout.castleW,
          height: this.layout.castleH,
          side,
          intensity: 'light',
        })
      }
    }

    this.tweens.add({
      targets: entry.sprite,
      alpha: 0,
      scaleX: entry.baseScaleX * 0.55,
      scaleY: entry.baseScaleY * 0.55,
      duration: 180,
      onComplete: () => {
        this.destroyTransient(entry.sprite)
      },
    })
  }

  onDamage(ev) {
    const entry = this.battleEntities.get(ev.targetId)
    if (!entry || entry.dying || !entry.hpFill || !entry.hpFill.active || !entry.sprite || !entry.sprite.active) return

    const pct = ev.maxHp > 0 ? Math.max(0, ev.remainingHp / ev.maxHp) : 0
    entry.hpFill.width = entry.displaySize * pct
    entry.hpFill.x = entry.sprite.x - entry.displaySize / 2

    if (pct < 0.3) {
      entry.hpFill.setFillStyle(0xd9534f, 1)
    }

    spawnHitFlash(this, entry)
  }

  handleBattleEnd(state) {
    this.simState = null
    this.accumulator = 0
    this.renderBoard(state)
    this.tweens.timeScale = 1
    const isWin = state.lastResult && state.lastResult.outcome === 'WIN'
    const sfxKey = isWin ? 'sfx_win' : 'sfx_lose'
    this.playSfx(sfxKey)
    if (isWin) {
      spawnVictoryConfetti(this, { width: this.layout.gameW, height: this.layout.gameH })
    } else {
      spawnCastleHitEffect(this, {
        x: this.layout.gameW / 2,
        y: this.layout.castleY,
        width: this.layout.castleW,
        height: this.layout.castleH,
        side: 'center',
        intensity: 'heavy',
      })
    }
  }

  playSfx(key) {
    if (!this.sfxEnabled || this.sound.locked) return
    const state = this.store.getState()
    if (state.muted || !(state.sfxVolume > 0)) return
    if (this.cache.audio.exists(key)) {
      this.sound.play(key, { volume: state.sfxVolume })
    }
  }

  clearBackgroundTimers() {
    if (this.musicBootstrapTimer !== null) {
      clearTimeout(this.musicBootstrapTimer)
      this.musicBootstrapTimer = null
    }
    if (this.prefetchTimer !== null) {
      clearTimeout(this.prefetchTimer)
      this.prefetchTimer = null
    }
    if (this.prefetchIdleId !== null) {
      if (typeof cancelIdleCallback === 'function') {
        cancelIdleCallback(this.prefetchIdleId)
      } else {
        clearTimeout(this.prefetchIdleId)
      }
      this.prefetchIdleId = null
    }
  }

  detachMusicListeners() {
    if (this.onFirstGesture) {
      try {
        window.removeEventListener('pointerdown', this.onFirstGesture, true)
        window.removeEventListener('keydown', this.onFirstGesture, true)
      } catch (e) { /* ignore */ }
      this.onFirstGesture = null
    }
    if (this.onSoundUnlocked) {
      this.sound.off(Phaser.Sound.Events.UNLOCKED, this.onSoundUnlocked)
      this.onSoundUnlocked = null
    }
    if (this.onMusicDecoded) {
      this.sound.off(Phaser.Sound.Events.DECODED, this.onMusicDecoded)
      this.onMusicDecoded = null
    }
    if (this.pendingMusicPlay) {
      this.sound.off(Phaser.Sound.Events.UNLOCKED, this.pendingMusicPlay)
      this.pendingMusicPlay = null
    }
  }

  enqueueLoadBatch(runBatch) {
    const next = this.loadQueue.then(async () => {
      if (this.isShuttingDown) return
      if (this.load && this.load.isLoading()) {
        await new Promise((resolve) => {
          this.load.once(Phaser.Loader.Events.COMPLETE, () => resolve())
        })
      }
      if (this.isShuttingDown) return
      await runBatch()
    })
    this.loadQueue = next.catch((err) => {
      console.warn('[ArenaScene] erro em lote de carregamento:', err)
    })
    return next
  }

  loadWorldAssets(world = 'dia', { showOverlay = false } = {}) {
    if (!world || this.loadedWorlds.has(world)) {
      return Promise.resolve()
    }

    const existing = this.worldLoads.get(world)
    if (existing) {
      if (showOverlay && !existing.showOverlay) {
        existing.showOverlay = true
        if (this.loadingOverlay) {
          this.loadingOverlay.show({
            label: `Carregando ${getWorldLabel(world)}...`,
            world,
          })
          this.loadingOverlay.setProgress(existing.lastProgress)
        }
      }
      return existing.promise
    }

    const assets = getWorldPhaserAssets(world)
    const items = [assets.bg, ...assets.enemies]
    const missing = items.filter((item) => !this.textures.exists(item.key))
    if (missing.length === 0) {
      this.loadedWorlds.add(world)
      return Promise.resolve()
    }

    const entry = {
      showOverlay: Boolean(showOverlay),
      lastProgress: 0,
      promise: null,
    }
    if (entry.showOverlay && this.loadingOverlay) {
      this.loadingOverlay.show({
        label: `Carregando ${getWorldLabel(world)}...`,
        world,
      })
    }

    const base = import.meta.env.BASE_URL || '/'
    entry.promise = this.enqueueLoadBatch(
      () =>
        new Promise((resolve) => {
          if (this.isShuttingDown) {
            resolve()
            return
          }

          const onProgress = (value) => {
            entry.lastProgress = value
            if (entry.showOverlay && this.loadingOverlay) {
              this.loadingOverlay.setProgress(value)
            }
          }
          const onError = (file) => {
            console.warn(`[ArenaScene] asset do mundo ${world} não carregou, usando fallback: ${file.key}`)
            generateFallbackTexture(this, file.key)
          }
          const onComplete = () => {
            this.load.off(Phaser.Loader.Events.PROGRESS, onProgress)
            this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
            ensureFallbackTextures(this, items.map((item) => item.key))
            this.loadedWorlds.add(world)
            this.worldLoads.delete(world)
            resolve()
          }

          this.load.on(Phaser.Loader.Events.PROGRESS, onProgress)
          this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
          this.load.once(Phaser.Loader.Events.COMPLETE, onComplete)

          for (const item of missing) {
            this.load.image(item.key, `${base}${item.path}`)
          }
          this.load.start()
        })
    )

    this.worldLoads.set(world, entry)
    return entry.promise
  }

  async transitionToWorld(targetWorld) {
    await this.loadWorldAssets(targetWorld, { showOverlay: true })
    if (this.isShuttingDown) return
    if (this.loadingOverlay) {
      this.loadingOverlay.hide()
    }
    const latestState = this.store.getState()
    if (latestState.mode !== 'BATTLE') {
      this.renderBoard(latestState)
    }
    this.scheduleBackgroundPrefetch(targetWorld)
  }

  prefetchUrls(paths = []) {
    if (typeof fetch !== 'function' || this.isShuttingDown) return
    const base = import.meta.env.BASE_URL || '/'
    for (const relPath of paths) {
      const url = `${base}${relPath}`
      if (this.prefetchedUrls.has(url)) continue
      this.prefetchedUrls.add(url)
      fetch(url, { priority: 'low', credentials: 'same-origin' }).catch(() => {})
    }
  }

  scheduleBackgroundPrefetch(world = this.currentWorld) {
    if (this.prefetchTimer !== null) {
      clearTimeout(this.prefetchTimer)
      this.prefetchTimer = null
    }
    if (this.prefetchIdleId !== null) {
      if (typeof cancelIdleCallback === 'function') {
        cancelIdleCallback(this.prefetchIdleId)
      } else {
        clearTimeout(this.prefetchIdleId)
      }
      this.prefetchIdleId = null
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.connection?.saveData) {
        return
      }
    } catch (e) { /* ignore */ }

    const runPrefetch = async () => {
      this.prefetchIdleId = null
      if (this.isShuttingDown) return

      this.prefetchUrls(getWorldBossCardAssets(world))

      const nextWorld = getNextWorld(world)
      if (!nextWorld) return
      if (!this.loadedWorlds.has(nextWorld)) {
        await this.loadWorldAssets(nextWorld, { showOverlay: false })
      }
      if (this.isShuttingDown) return
      this.prefetchUrls(getWorldBossCardAssets(nextWorld))
    }

    this.prefetchTimer = setTimeout(() => {
      this.prefetchTimer = null
      if (this.isShuttingDown) return
      if (typeof requestIdleCallback === 'function') {
        this.prefetchIdleId = requestIdleCallback(() => {
          runPrefetch()
        }, { timeout: 2000 })
      } else {
        this.prefetchIdleId = setTimeout(() => {
          runPrefetch()
        }, 200)
      }
    }, 2500)
  }

  // Música carregada apenas após primeira interação do usuário (fora do caminho crítico).
  setupDeferredMusic(hasUserInteracted = null) {
    const alreadyInteracted = typeof hasUserInteracted === 'function' ? Boolean(hasUserInteracted()) : false
    if (alreadyInteracted) {
      this.userInteracted = true
      this.musicBootstrapTimer = setTimeout(() => {
        this.musicBootstrapTimer = null
        this.ensureMusicLoadedAndPlaying()
      }, 0)
      return
    }

    const trigger = () => {
      if (this.userInteracted || this.isShuttingDown) return
      this.userInteracted = true
      if (this.onFirstGesture) {
        try {
          window.removeEventListener('pointerdown', this.onFirstGesture, true)
          window.removeEventListener('keydown', this.onFirstGesture, true)
        } catch (e) { /* ignore */ }
        this.onFirstGesture = null
      }
      if (this.onSoundUnlocked) {
        this.sound.off(Phaser.Sound.Events.UNLOCKED, this.onSoundUnlocked)
        this.onSoundUnlocked = null
      }
      this.ensureMusicLoadedAndPlaying()
    }

    this.onFirstGesture = trigger
    this.onSoundUnlocked = trigger
    try {
      window.addEventListener('pointerdown', trigger, { capture: true, passive: true })
      window.addEventListener('keydown', trigger, { capture: true, passive: true })
    } catch (e) { /* ignore */ }
    this.sound.once(Phaser.Sound.Events.UNLOCKED, trigger)
  }

  ensureMusicLoadedAndPlaying() {
    if (!this.userInteracted || this.isShuttingDown || this.music || this.musicLoading || this.musicFailed) {
      return
    }
    const state = this.store.getState()
    if (state.muted || !(state.musicVolume > 0)) return

    if (this.cache.audio.exists('musica')) {
      this.playLoadedMusic()
      return
    }

    const musicAsset = getMusicAsset()
    const base = import.meta.env.BASE_URL || '/'
    const primaryUrl = `${base}${musicAsset.urls[0]}`
    this.musicLoading = true

    if (typeof this.sound.decodeAudio === 'function' && typeof fetch === 'function') {
      const onDecoded = (key) => {
        if (key !== musicAsset.key) return
        this.sound.off(Phaser.Sound.Events.DECODED, onDecoded)
        if (this.onMusicDecoded === onDecoded) this.onMusicDecoded = null
        this.musicLoading = false
        if (!this.isShuttingDown) {
          this.playLoadedMusic()
        }
      }
      this.onMusicDecoded = onDecoded
      this.sound.on(Phaser.Sound.Events.DECODED, onDecoded)

      fetch(primaryUrl, { priority: 'low', credentials: 'same-origin' })
        .then((res) => {
          if (!res.ok) throw new Error(`HTTP ${res.status}`)
          return res.arrayBuffer()
        })
        .then((buf) => {
          if (this.isShuttingDown) {
            this.sound.off(Phaser.Sound.Events.DECODED, onDecoded)
            if (this.onMusicDecoded === onDecoded) this.onMusicDecoded = null
            this.musicLoading = false
            return
          }
          this.sound.decodeAudio(musicAsset.key, buf)
        })
        .catch((err) => {
          console.warn('[ArenaScene] música não carregou:', err)
          this.sound.off(Phaser.Sound.Events.DECODED, onDecoded)
          if (this.onMusicDecoded === onDecoded) this.onMusicDecoded = null
          this.musicLoading = false
          this.musicFailed = true
        })
      return
    }

    // Fallback (HTML5 Audio ou ambiente sem WebAudio decodeAudio)
    this.enqueueLoadBatch(
      () =>
        new Promise((resolve) => {
          if (this.isShuttingDown) {
            this.musicLoading = false
            resolve()
            return
          }
          const onError = (file) => {
            if (file.key === musicAsset.key) {
              console.warn(`[ArenaScene] música não carregou: ${file.key}`)
              this.musicFailed = true
            }
          }
          const onComplete = () => {
            this.load.off(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
            this.musicLoading = false
            if (!this.isShuttingDown && !this.musicFailed) {
              this.playLoadedMusic()
            }
            resolve()
          }
          this.load.on(Phaser.Loader.Events.FILE_LOAD_ERROR, onError)
          this.load.once(Phaser.Loader.Events.COMPLETE, onComplete)
          this.load.audio(
            musicAsset.key,
            musicAsset.urls.map((u) => `${base}${u}`)
          )
          this.load.start()
        })
    )
  }

  playLoadedMusic() {
    if (this.isShuttingDown || this.music || !this.cache.audio.exists('musica')) return
    const play = () => {
      this.pendingMusicPlay = null
      if (this.isShuttingDown || this.music) return
      const state = this.store.getState()
      this.music = this.sound.add('musica', {
        loop: true,
        volume: state.musicVolume,
      })
      this.music.play()
    }
    if (this.sound.locked) {
      if (!this.pendingMusicPlay) {
        this.pendingMusicPlay = play
        this.sound.once(Phaser.Sound.Events.UNLOCKED, play)
      }
    } else {
      play()
    }
  }

  startMusic() {
    this.ensureMusicLoadedAndPlaying()
  }
}
