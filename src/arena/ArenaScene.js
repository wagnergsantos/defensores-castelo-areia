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
  BEACH_BG_TEXTURE_KEY,
  NIGHT_BG_TEXTURE_KEY,
  getEnemyStats,
} from '../data/units.js'
import { STAGE_META } from '../data/stages.js'
import {
  spawnRangedAttack,
  spawnMeleeImpact,
  spawnAoeEffect,
  spawnHitFlash,
} from './attackEffects.js'

const GRID_X = 20
const GRID_Y = 24
const CELL_W = 170
const CELL_H = 128
const DRAG_OFFSET_Y = -0.4 * CELL_H // compensação vertical no touch
const DRAG_THRESHOLD = 28 // px lógicos

export class ArenaScene extends Phaser.Scene {
  constructor() {
    super('ArenaScene')
    this.store = null
    this.simState = null
    this.accumulator = 0
    this.speedMultiplier = 1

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

    this.storeUnsub = null
    this.sfxEnabled = true
    this.isPaused = false
    this.currentWorld = 'dia'
    this.currentBattleWorld = 'dia'
  }

  create() {
    this.store = this.game.registry.get('store')
    this.sfxEnabled = this.sys.game.config.inputActivePointers !== 0

    this.storeUnsub = this.store.subscribe((state, event) => this.onStoreEvent(state, event))

    const initialState = this.store.getState()
    this.speedMultiplier = initialState.speedMultiplier
    this.currentWorld = initialState.mode === 'VIEW_SHARED' ? 'dia' : worldOfStage(initialState.unlockedStage)

    // Fundo
    const bgKey = this.currentWorld === 'noite' ? NIGHT_BG_TEXTURE_KEY : BEACH_BG_TEXTURE_KEY
    this.bg = this.add.image(this.scale.width / 2, this.scale.height / 2, bgKey)
    this.bg.setDisplaySize(this.scale.width, this.scale.height)
    this.bg.setDepth(0)

    // Grid 4×6 (linhas 0..5)
    this.gridGraphics = this.add.graphics()
    this.gridGraphics.setDepth(2)
    this.drawGrid(this.currentWorld)

    // Castelo de areia (estado intacto por padrão), 50% maior que a faixa
    // original: base ancorada na linha do mar (y=910) e topo invadindo a
    // última linha do grid, atrás dos defensores (depth 3 < 10).
    this.castleSprite = this.add.image(this.scale.width / 2, 823, CASTLE_TEXTURE_KEYS.intact)
    this.castleSprite.setDisplaySize(276, 174)
    this.castleSprite.setDepth(3)

    this.sound.setMute(this.store.getState().muted)
    this.startMusic()
    this.syncPauseState(this.store.getState().paused)

    // Threshold de drag para separar toque curto de arraste
    this.input.dragDistanceThreshold = DRAG_THRESHOLD

    // Limpeza ao encerrar
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.storeUnsub) {
        this.storeUnsub()
        this.storeUnsub = null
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
  }

  syncWorldVisual(world = 'dia') {
    const resolved = world === 'noite' ? 'noite' : 'dia'
    if (this.currentWorld === resolved) return
    this.currentWorld = resolved
    if (this.bg) {
      const bgKey = resolved === 'noite' ? NIGHT_BG_TEXTURE_KEY : BEACH_BG_TEXTURE_KEY
      this.bg.setTexture(bgKey)
      this.bg.setDisplaySize(this.scale.width, this.scale.height)
    }
    if (this.gridGraphics) {
      this.drawGrid(resolved)
    }
  }

  drawGrid(world = this.currentWorld) {
    this.gridGraphics.clear()

    if (world === 'noite') {
      // Faixa noturna em tons azul-marinho sutis e linhas prateadas
      this.gridGraphics.fillStyle(0x0f1b33, 0.24)
      this.gridGraphics.fillRect(GRID_X, GRID_Y, 4 * CELL_W, 3 * CELL_H)
      this.gridGraphics.fillStyle(0x6b8cc7, 0.14)
      this.gridGraphics.fillRect(GRID_X, GRID_Y + 3 * CELL_H, 4 * CELL_W, 3 * CELL_H)
      this.gridGraphics.lineStyle(2, 0x8ea8d8, 0.45)
    } else {
      // Faixa inimiga (linhas 0..2) e aliada (linhas 3..5) com preenchimento sutil
      this.gridGraphics.fillStyle(0x4a7c59, 0.1)
      this.gridGraphics.fillRect(GRID_X, GRID_Y, 4 * CELL_W, 3 * CELL_H)
      this.gridGraphics.fillStyle(0xffffff, 0.22)
      this.gridGraphics.fillRect(GRID_X, GRID_Y + 3 * CELL_H, 4 * CELL_W, 3 * CELL_H)
      this.gridGraphics.lineStyle(2, 0x8c6d46, 0.65)
    }

    for (let c = 0; c <= 4; c += 1) {
      const x = GRID_X + c * CELL_W
      this.gridGraphics.lineBetween(x, GRID_Y, x, GRID_Y + 6 * CELL_H)
    }
    for (let r = 0; r <= 6; r += 1) {
      const y = GRID_Y + r * CELL_H
      this.gridGraphics.lineBetween(GRID_X, y, GRID_X + 4 * CELL_W, y)
    }

    // Linha divisória central entre o campo inimigo (row 2) e aliado (row 3)
    const midY = GRID_Y + 3 * CELL_H
    if (world === 'noite') {
      this.gridGraphics.lineStyle(3, 0x8ea8d8, 0.85)
    } else {
      this.gridGraphics.lineStyle(3, 0x8c6d46, 0.9)
    }
    this.gridGraphics.lineBetween(GRID_X, midY, GRID_X + 4 * CELL_W, midY)
  }

  cellToPos(col, row) {
    return { x: GRID_X + col * CELL_W + CELL_W / 2, y: GRID_Y + row * CELL_H + CELL_H / 2 }
  }

  // Coordenadas contínuas de sim.js (onde col + 0.5 já representa o centro da célula)
  simToPos(sx, sy) {
    return { x: GRID_X + sx * CELL_W, y: GRID_Y + sy * CELL_H }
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
      const targetY = pointer.wasTouch ? dragY + DRAG_OFFSET_Y : dragY
      const nx = Phaser.Math.Clamp(dragX, GRID_X, GRID_X + 4 * CELL_W - 1)
      const ny = Phaser.Math.Clamp(targetY, GRID_Y + 3 * CELL_H, GRID_Y + 6 * CELL_H - 1)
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
    const col = Math.floor((x - GRID_X) / CELL_W)
    const row = Math.floor((y - GRID_Y) / CELL_H)
    if (col < 0 || col > 3 || row < 3 || row > 5) return -1
    return (row - 3) * 4 + col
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
    const keyMap = { intact: CASTLE_TEXTURE_KEYS.intact, cracked: CASTLE_TEXTURE_KEYS.cracked, collapsed: CASTLE_TEXTURE_KEYS.collapsed }
    const key = keyMap[stateKey] || CASTLE_TEXTURE_KEYS.intact
    if (this.castleSprite.texture.key === key) return
    this.castleSprite.setTexture(key)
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
      case 'MERGE':
      case 'MOVE':
      case 'SWAP':
      case 'SELL':
        this.renderBoard(state)
        this.playSfx(event === 'MERGE' ? 'sfx_merge' : 'sfx_buy')
        break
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
        this.renderBoard(state)
        break
      case 'MUTE':
        this.sound.setMute(state.muted)
        break
      case 'VOLUME':
        if (this.music) this.music.setVolume(state.musicVolume)
        break
      case 'PAUSE':
        this.syncPauseState(state.paused)
        break
      case 'RESET':
        this.syncPauseState(false)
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
    if (obj.active) obj.destroy()
  }

  clearUnits() {
    this.tweens.killAll()
    if (this.cameras && this.cameras.main) this.cameras.main.resetFX()
    this.isDragging = false
    this.didDrag = false
    this.dragSourceId = null

    for (const obj of this.transientObjects) {
      if (obj && obj.active) obj.destroy()
    }
    this.transientObjects.clear()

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

    this.store.setBattleTimeLeft(Math.max(0, MAX_BATTLE_MS - this.simState.elapsedMs))

    // Sincronizar posições dos sprites vivos e barras de HP com o simState
    for (const e of this.simState.entities) {
      if (!e.alive) continue
      const entry = this.battleEntities.get(e.id)
      if (!entry || entry.dying || !entry.sprite.active) continue

      const pos = this.simToPos(e.x, e.y)
      const px = pos.x + entry.lunge.x
      const py = pos.y + entry.lunge.y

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

  processEvents(events) {
    for (const ev of events) {
      switch (ev.type) {
        case 'DAMAGE':
          this.onDamage(ev)
          if (ev.targetTeam === 'enemy' && ev.attackerTeam === 'ally' && this.simState) {
            const target = this.simState.entities.find((e) => e.id === ev.targetId)
            if (target && target.isBoss) {
              const bossName = getEnemySkin(target.enemyId, this.currentBattleWorld)?.name || getEnemyStats(target.enemyId)?.name || 'Chefe'
              this.store.setBossHp(ev.remainingHp, ev.maxHp, bossName)
            }
          }
          break
        case 'ATTACK':
          this.onAttack(ev)
          break
        case 'AOE':
          this.onAOE(ev, events)
          break
        case 'KILL':
          this.onKill(ev)
          break
        case 'CASTLE_STATE':
          this.setCastleState(ev.state)
          break
        case 'BATTLE_END': {
          const alliesAlive = this.simState
            ? this.simState.entities.filter((e) => e.team === 'ally' && e.alive).length
            : null
          const enemiesAlive = this.simState
            ? this.simState.entities.filter((e) => e.team === 'enemy' && e.alive).length
            : null
          this.store.finishBattle({
            outcome: ev.outcome,
            killedSlotIds: ev.killedSlotIds,
            elapsedMs: ev.elapsedMs,
            alliesAlive,
            enemiesAlive,
          })
          break
        }
      }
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

  onAttack(ev) {
    const attackerEntry = this.battleEntities.get(ev.attackerId)
    const targetEntry = this.battleEntities.get(ev.targetId)
    if (!attackerEntry || !targetEntry) return
    if (!attackerEntry.sprite.active || !targetEntry.sprite.active) return

    const fromX = attackerEntry.sprite.x
    const fromY = attackerEntry.sprite.y
    const toX = targetEntry.sprite.x
    const toY = targetEntry.sprite.y
    const level = attackerEntry.data?.speciesLevel || attackerEntry.data?.level || 1
    const attackFx = attackerEntry.data?.attackFx || null

    if (ev.ranged) {
      if (ev.special === 'gaivota_aoe' || attackFx === 'wind') {
        // Rajada em cone sai direto das asas (sem projétil); onAOE desenha o leque
        this.pulseTarget(attackerEntry, 1.15, 95)
        this.playSfx('sfx_hit')
        this.pulseTarget(targetEntry, 1.12, 90)
        return
      }
      // Pulso de disparo no atacante para deixar claro o ataque à distância
      this.pulseTarget(attackerEntry, 1.12, 90)
      spawnRangedAttack(this, {
        attackerKind: ev.attackerKind,
        attackFx,
        level,
        fromX,
        fromY,
        toX,
        toY,
        onImpact: () => {
          this.playSfx('sfx_hit')
          this.pulseTarget(targetEntry, 1.12, 90)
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
          fromX,
          fromY,
          toX: targetEntry.sprite.active ? targetEntry.sprite.x : toX,
          toY: targetEntry.sprite.active ? targetEntry.sprite.y : toY,
        })
        this.playSfx('sfx_hit')
        this.pulseTarget(targetEntry, 1.1, 80)
      }
      if (len > 1) {
        const dirX = dx / len
        const dirY = dy / len
        const hitDist = Math.min(20, len)
        this.tweens.killTweensOf(attackerEntry.lunge)
        this.tweens.chain({
          targets: attackerEntry.lunge,
          tweens: [
            { x: dirX * hitDist, y: dirY * hitDist, duration: 60 },
            { x: 0, y: 0, duration: 60 },
          ],
          onComplete: triggerHit,
        })
      } else {
        triggerHit()
      }
    }
  }

  onAOE(ev, tickEvents = []) {
    const { x: cx, y: cy } = this.simToPos(ev.center.x, ev.center.y)
    const targetRadius = ev.radius * ((CELL_W + CELL_H) / 2)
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
      fromX,
      fromY,
      cx,
      cy,
      targetRadius,
    })
  }

  onKill(ev) {
    const entry = this.battleEntities.get(ev.targetId)
    if (!entry) return

    entry.dying = true
    this.battleEntities.delete(ev.targetId)

    if (entry.hpBg && entry.hpBg.active) entry.hpBg.destroy()
    if (entry.hpFill && entry.hpFill.active) entry.hpFill.destroy()
    if (entry.stars && entry.stars.active) entry.stars.destroy()

    if (!entry.sprite || !entry.sprite.active) return
    this.tweens.killTweensOf(entry.sprite)
    this.tweens.killTweensOf(entry.lunge)
    this.trackTransient(entry.sprite)

    this.tweens.add({
      targets: entry.sprite,
      alpha: 0,
      scaleX: entry.baseScaleX * 0.6,
      scaleY: entry.baseScaleY * 0.6,
      duration: 120,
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
    const sfxKey = state.lastResult && state.lastResult.outcome === 'WIN' ? 'sfx_win' : 'sfx_lose'
    this.playSfx(sfxKey)
  }

  playSfx(key) {
    if (!this.sfxEnabled || this.sound.locked) return
    if (this.cache.audio.exists(key)) {
      this.sound.play(key, { volume: this.store.getState().sfxVolume })
    }
  }

  // Música de fundo em loop. Navegadores só liberam áudio após o primeiro
  // toque/clique: se estiver travado, espera o desbloqueio do Phaser.
  startMusic() {
    if (this.music || !this.cache.audio.exists('musica')) return
    const play = () => {
      if (this.music) return
      this.music = this.sound.add('musica', {
        loop: true,
        volume: this.store.getState().musicVolume,
      })
      this.music.play()
    }
    if (this.sound.locked) {
      this.sound.once(Phaser.Sound.Events.UNLOCKED, play)
    } else {
      play()
    }
  }
}
