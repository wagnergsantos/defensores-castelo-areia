// Defensores do Castelo de Areia — ArenaScene (Phaser 4.3).
// Renderiza praia, grid 4×6, castelo (3 estados), unidades, feedback de combate
// e gestos de preparo (drag/tap, tap-to-select + tap-to-move/merge).
// Zero uso de APIs removidas do Phaser 3.

import Phaser from 'phaser'
import { createBattleState, stepBattle, TICK_MS } from '../core/sim.js'
import { defenderTextureKey, ENEMY_TEXTURE_KEYS, CASTLE_TEXTURE_KEYS, BEACH_BG_TEXTURE_KEY } from '../data/units.js'

const GRID_X = 48
const GRID_Y = 24
const CELL_W = 156
const CELL_H = 116
const ALLY_ROWS = [3, 4, 5] // linhas aliadas no espaço contínuo [0..6]
const ENEMY_ROWS = [0, 1, 2]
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

    this.units = new Map() // id -> { sprite, hpBar, hpBg, data }
    this.enemySprites = new Map()
    this.enemyHpBars = new Map() // slotId -> { hpBg, hpFill, sprite, displaySize }

    this.dragSourceId = null
    this.dragOffset = { x: 0, y: 0 }
    this.isDragging = false
    this.tapSelectCell = null

    this.mergeRings = new Map() // cell -> circle graphics

    this.storeUnsub = null
    this.sfxEnabled = true
  }

  create() {
    this.store = this.game.registry.get('store')
    this.sfxEnabled = this.sys.game.config.inputActivePointers !== 0

    this.storeUnsub = this.store.subscribe((state, event) => this.onStoreEvent(state, event))

    this.speedMultiplier = this.store.getState().speedMultiplier

    // Fundo
    this.bg = this.add.image(this.scale.width / 2, this.scale.height / 2, BEACH_BG_TEXTURE_KEY)
    this.bg.setDisplaySize(this.scale.width, this.scale.height)

    // Grid 4×6 (linhas 0..5)
    this.gridGraphics = this.add.graphics()
    this.drawGrid()

    // Castelo de areia (estado intacto por padrão)
    this.castleSprite = this.add.image(this.scale.width / 2, this.scale.height - 60, CASTLE_TEXTURE_KEYS.intact)
    this.castleSprite.setDisplaySize(220, 160)
    // Estado inicial do castelo definido por renderBoard() → updateCastleVisualByState()

    // Subscribe a eventos de áudio da store (BUY, MERGE, BATTLE_END)
    // (SFX só na Etapa 2; aqui a estrutura está preparada)
    this.sound.setMute(this.store.getState().muted)

    // Limpeza ao encerrar
    this.events.on(Phaser.Scenes.Events.SHUTDOWN, () => {
      if (this.storeUnsub) this.storeUnsub()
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

  drawGrid() {
    this.gridGraphics.clear()
    this.gridGraphics.lineStyle(2, 0xe3d4c0, 0.6)
    // Linhas verticais
    for (let c = 0; c <= 4; c += 1) {
      const x = GRID_X + c * CELL_W
      this.gridGraphics.lineBetween(x, GRID_Y, x, GRID_Y + 6 * CELL_H)
    }
    // Linhas horizontais
    for (let r = 0; r <= 6; r += 1) {
      const y = GRID_Y + r * CELL_H
      this.gridGraphics.lineBetween(GRID_X, y, GRID_X + 4 * CELL_W, y)
    }
    // Faixa aliada (linhas 3..5) com fundo suave
    this.gridGraphics.fillStyle(0xffffff, 0.06)
    this.gridGraphics.fillRect(GRID_X, GRID_Y + 3 * CELL_H, 4 * CELL_W, 3 * CELL_H)
  }

  cellToPos(col, row) {
    return { x: GRID_X + col * CELL_W + CELL_W / 2, y: GRID_Y + row * CELL_H + CELL_H / 2 }
  }

  // ---- Render board (PREP / VIEW_SHARED) ----

  renderBoard(state) {
    this.clearUnits()

    const board = (state.mode === 'VIEW_SHARED' && state.sharedBoard)
      ? state.sharedBoard
      : (state.board || [])
    const mode = state.mode

    // Defensores
    for (const unit of board) {
      const grid = this.cellToGridFromCell(unit.cell)
      if (!grid) continue
      const pos = this.cellToPos(grid.col, grid.row)
      this.addDefenderSprite(unit, pos.x, pos.y)
    }

    // Inimigos da fase atual (somente leitura para planejamento, linhas 0..2)
    if (mode === 'PREP' || mode === 'VIEW_SHARED') {
      const composition = this.getCurrentComposition(state)
      for (const slot of composition) {
        const pos = this.cellToPos(slot.col, slot.row)
        this.addEnemySprite(slot, pos.x, pos.y)
      }
    }

    this.updateMergeRings(board)
    this.updateCastleVisualByState(state)
  }

  cellToGridFromCell(cell) {
    if (!Number.isInteger(cell) || cell < 0 || cell > 11) return null
    return { col: cell % 4, row: 3 + Math.floor(cell / 4) }
  }

  getCurrentComposition(state) {
    const comp = state.stageCompositions && state.stageCompositions[String(state.unlockedStage)]
    return comp || []
  }

  addDefenderSprite(unit, x, y) {
    const key = defenderTextureKey(unit.familyId, unit.level)
    const scale = [0.85, 1.0, 1.25][unit.level - 1] || 1.0
    const baseSize = 92
    const displaySize = baseSize * scale

    const sprite = this.add.image(x, y, key)
    sprite.setDisplaySize(displaySize, displaySize)
    sprite.setDepth(10)
    sprite.setData('unitId', `ally-${unit.cell}`)
    sprite.setData('cell', unit.cell)

    // Barra de HP
    const hpBg = this.add.rectangle(x, y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(x - displaySize / 2, y - displaySize / 2 - 8, displaySize, 6, 0x6abf69)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)

    // Estrelas (nível)
    const stars = this.add.text(x, y + displaySize / 2 + 6, '★'.repeat(unit.level), {
      fontSize: '12px',
      color: '#f4c542',
      stroke: '#000000',
      strokeThickness: 2,
    })
    stars.setOrigin(0.5)
    stars.setDepth(11)

    this.units.set(unit.cell, { sprite, hpBg, hpFill, stars, data: unit })

    // Input apenas em PREP
    if (this.store.getState().mode === 'PREP') {
      this.setupUnitInput(sprite, unit.cell)
    }
  }

  addEnemySprite(slot, x, y) {
    const key = ENEMY_TEXTURE_KEYS[slot.enemyId]
    const sprite = this.add.image(x, y, key)
    if (slot.enemyId === 'javali') {
      sprite.setDisplaySize(184, 184) // 2×
    } else {
      sprite.setDisplaySize(80, 80)
    }
    sprite.setDepth(10)
    sprite.setData('slotId', slot.slotId)
    this.enemySprites.set(slot.slotId, sprite)

    // Barra de HP do inimigo
    const displaySize = slot.enemyId === 'javali' ? 184 : 80
    const hpBg = this.add.rectangle(x, y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(x - displaySize / 2, y - displaySize / 2 - 8, displaySize, 6, 0xd9534f)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)
    this.enemyHpBars.set(slot.slotId, { hpBg, hpFill, sprite, displaySize })
  }

  // Busca uma unidade renderizada por id (aliado) ou slotId (inimigo)
  getUnitEntry(targetId) {
    // Aliados: this.units keyado por id (simId) ou cell
    const byId = this.units.get(targetId)
    if (byId) return { entry: byId, kind: 'ally' }
    // Aliados também podem estar keyados por cell
    for (const entry of this.units.values()) {
      if (entry.data && entry.data.cell === targetId) return { entry, kind: 'ally' }
    }
    // Inimigos
    const enemyEntry = this.enemyHpBars.get(targetId)
    if (enemyEntry) return { entry: enemyEntry, kind: 'enemy' }
    return null
  }

  setupUnitInput(sprite, cell) {
    sprite.setInteractive({ cursor: 'pointer' })

    // Drag
    this.input.setDraggable(sprite)

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG_START, (pointer) => {
      if (this.store.getState().mode !== 'PREP') return
      this.isDragging = true
      this.dragSourceId = cell
      this.dragOffset = { x: pointer.x - sprite.x, y: pointer.y - sprite.y }
      sprite.setDepth(100)
    })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG, (pointer, _gameObject, dragX, dragY) => {
      if (!this.isDragging) return
      // Offset vertical para toque (dedo não cobre o sprite)
      const targetY = pointer.wasTouch ? dragY + DRAG_OFFSET_Y : dragY
      const nx = Phaser.Math.Clamp(dragX, GRID_X, GRID_X + 4 * CELL_W - 1)
      const ny = Phaser.Math.Clamp(targetY, GRID_Y + 3 * CELL_H, GRID_Y + 6 * CELL_H - 1)
      sprite.x = nx
      sprite.y = ny
    })

    sprite.on(Phaser.Input.Events.GAMEOBJECT_DRAG_END, () => {
      if (!this.isDragging) return
      this.isDragging = false
      const targetCell = this.posToCell(sprite.x, sprite.y)
      this.store.moveOrMergeOrSwap(this.dragSourceId, targetCell)
      sprite.setDepth(10)
      const grid = this.cellToGridFromCell(this.dragSourceId)
      const pos = this.cellToPos(grid.col, grid.row)
      sprite.x = pos.x
      sprite.y = pos.y
      this.dragSourceId = null
    })

    // Tap curto: seleção / mover / fundir
    sprite.on(Phaser.Input.Events.GAMEOBJECT_POINTER_DOWN, (pointer) => {
      if (this.store.getState().mode !== 'PREP') return
      if (this.isDragging) return
      this.handleTap(cell)
    })

    // Fora da área do canvas ao levantar o dedo
    this.input.on(Phaser.Input.Events.POINTER_UP_OUTSIDE, () => {
      if (this.isDragging) {
        this.isDragging = false
        const sprite = this.getSpriteByCell(this.dragSourceId)
        if (sprite) {
          sprite.setDepth(10)
          const grid = this.cellToGridFromCell(this.dragSourceId)
          const pos = this.cellToPos(grid.col, grid.row)
          sprite.x = pos.x
          sprite.y = pos.y
        }
        this.dragSourceId = null
      }
    })
  }

  // Clique em célula vazia do grid aliado: move a unidade selecionada para lá
  setupGridInput() {
    this.input.on(Phaser.Input.Events.POINTER_DOWN, (pointer) => {
      if (this.store.getState().mode !== 'PREP') return
      if (this.store.getState().selectedCell === null) return
      // Ignorar se clicou em um sprite (já tratado por setupUnitInput)
      const cell = this.posToCell(pointer.x, pointer.y)
      if (cell === -1) return
      const unitAt = this.store.getState().board.find((u) => u.cell === cell)
      if (unitAt) return // célula ocupada: não move
      this.store.moveOrMergeOrSwap(this.store.getState().selectedCell, cell)
    })
  }

  getSpriteByCell(cell) {
    const entry = this.units.get(cell)
    return entry ? entry.sprite : null
  }

  posToCell(x, y) {
    // Posição lógica final do sprite (incluindo offset), nunca posição bruta do dedo
    const col = Math.floor((x - GRID_X) / CELL_W)
    const row = Math.floor((y - GRID_Y) / CELL_H)
    if (col < 0 || col > 3 || row < 3 || row > 5) return -1
    return (row - 3) * 4 + col
  }

  handleTap(cell) {
    const state = this.store.getState()
    if (state.mode !== 'PREP') return

    if (this.tapSelectCell === null) {
      // Primeira toque: selecionar
      this.store.selectCell(cell)
      this.tapSelectCell = cell
    } else if (this.tapSelectCell === cell) {
      // Tocar na mesma: deselecionar
      this.store.selectCell(null)
      this.tapSelectCell = null
    } else {
      // Segundo toque em outra célula: mover/fundir/swap
      this.store.moveOrMergeOrSwap(this.tapSelectCell, cell)
      this.tapSelectCell = null
    }
  }

  updateMergeRings(board) {
    // Remover anéis anteriores
    for (const [cell, circle] of this.mergeRings) {
      circle.destroy()
    }
    this.mergeRings.clear()

    if (this.store.getState().mode !== 'PREP') return

    const selected = this.store.getState().selectedCell
    if (selected === null) return

    const source = board.find((u) => u.cell === selected)
    if (!source) return

    const mergeable = []
    for (const u of board) {
      if (u.cell !== selected && u.familyId === source.familyId && u.level === source.level) {
        mergeable.push(u.cell)
      }
    }

    for (const cell of mergeable) {
      const grid = this.cellToGridFromCell(cell)
      if (!grid) continue
      const pos = this.cellToPos(grid.col, grid.row)
      const circle = this.add.circle(pos.x, pos.y, 26, 0xf4c542, 0)
      circle.setStrokeStyle(4, 0xf4c542, 1)
      circle.setDepth(5)
      this.mergeRings.set(cell, circle)

      // Anel pulsante (compatível WebGL e Canvas — sem setTint)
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
        this.startBattleVisual()
        break
      case 'BATTLE_END':
        this.handleBattleEnd(state)
        break
      case 'SELECT':
        this.updateMergeRings(state)
        break
      case 'PREP':
        this.renderBoard(state)
        this.tapSelectCell = null
        break
      case 'MUTE':
        this.sound.setMute(state.muted)
        break
      case 'RESET':
        this.renderBoard(state)
        this.tapSelectCell = null
        this.accumulator = 0
        this.simState = null
        break
      case 'DEBUG':
        this.speedMultiplier = state.speedMultiplier
        break
    }
  }

  // ---- Batalha visual ----

  startBattleVisual() {
    const state = this.store.getState()
    this.clearUnits()
    this.enemySprites.clear()

    const composition = state.stageCompositions && state.stageCompositions[String(state.unlockedStage)]
    const sim = createBattleState(state.board, state.unlockedStage, composition)
    this.simState = sim
    this.accumulator = 0

    // Renderizar inimigos
    for (const e of sim.entities) {
      if (e.team === 'enemy') {
        const pos = this.cellToPos(Math.floor(e.x - 0.5), Math.floor(e.y - 0.5))
        this.addEnemySprite({ enemyId: e.enemyId, slotId: e.slotId }, pos.x, pos.y)
      }
    }

    // Renderizar aliados
    for (const e of sim.entities) {
      if (e.team === 'ally') {
        const grid = this.cellToGridFromCell(e.cell)
        const pos = this.cellToPos(grid.col, grid.row)
        this.addDefenderSpriteFromSim(e, pos.x, pos.y)
      }
    }

    this.updateCastleVisual(state)
  }

  addDefenderSpriteFromSim(data, x, y) {
    const key = defenderTextureKey(data.familyId, data.level)
    const scale = [0.85, 1.0, 1.25][data.level - 1] || 1.0
    const displaySize = 92 * scale

    const sprite = this.add.image(x, y, key)
    sprite.setDisplaySize(displaySize, displaySize)
    sprite.setDepth(10)
    sprite.setData('simId', data.id)

    const hpBg = this.add.rectangle(x, y - displaySize / 2 - 8, displaySize, 6, 0x000000, 0.4)
    hpBg.setDepth(11)
    const hpFill = this.add.rectangle(x - displaySize / 2, y - displaySize / 2 - 8, displaySize, 6, 0x6abf69)
    hpFill.setOrigin(0, 0.5)
    hpFill.setDepth(11)

    this.units.set(data.id, { sprite, hpBg, hpFill, stars: null, data })
  }

  clearUnits() {
    for (const entry of this.units.values()) {
      entry.sprite.destroy()
      entry.hpBg.destroy()
      entry.hpFill.destroy()
      if (entry.stars) entry.stars.destroy()
    }
    this.units.clear()
    for (const sprite of this.enemySprites.values()) {
      sprite.destroy()
    }
    this.enemySprites.clear()
    for (const bar of this.enemyHpBars.values()) {
      bar.hpBg.destroy()
      bar.hpFill.destroy()
    }
    this.enemyHpBars.clear()
  }

  update(time, delta) {
    if (!this.simState) return

    this.accumulator += delta
    const stepMs = TICK_MS / this.speedMultiplier

    while (this.accumulator >= stepMs && !this.simState.outcome) {
      this.accumulator -= stepMs
      const events = stepBattle(this.simState)
      this.processEvents(events)
    }

    // Sincronizar posições dos sprites e barras de HP com o simState (aliados e inimigos)
    for (const e of this.simState.entities) {
      if (e.team === 'ally') {
        const entry = this.units.get(e.id)
        if (entry && entry.sprite) {
          const px = e.x * CELL_W + GRID_X + CELL_W / 2
          const py = e.y * CELL_H + GRID_Y + CELL_H / 2
          entry.sprite.x = px
          entry.sprite.y = py
          if (entry.hpBg) {
            entry.hpBg.x = px
            entry.hpBg.y = py - entry.sprite.displayHeight / 2 - 8
          }
          if (entry.hpFill) {
            entry.hpFill.x = px - entry.sprite.displayWidth / 2
            entry.hpFill.y = py - entry.sprite.displayHeight / 2 - 8
          }
          if (entry.stars) {
            entry.stars.x = px
            entry.stars.y = py + entry.sprite.displayHeight / 2 + 6
          }
        }
      } else {
        const bar = this.enemyHpBars.get(e.slotId)
        if (bar) {
          const px = e.x * CELL_W + GRID_X + CELL_W / 2
          const py = e.y * CELL_H + GRID_Y + CELL_H / 2
          bar.sprite.x = px
          bar.sprite.y = py
          bar.hpBg.x = px
          bar.hpBg.y = py - bar.displaySize / 2 - 8
          bar.hpFill.x = px - bar.displaySize / 2
          bar.hpFill.y = py - bar.displaySize / 2 - 8
        }
      }
    }

    // Sincronizar tweens time scale
    this.tweens.timeScale = this.speedMultiplier

    if (this.simState.outcome) {
      // Batalha terminou
      this.simState = null
      this.accumulator = 0
    }
  }

  processEvents(events) {
    const state = this.store.getState()
    for (const ev of events) {
      switch (ev.type) {
        case 'DAMAGE':
          this.onDamage(ev)
          if (ev.targetTeam === 'enemy' && ev.attackerTeam === 'ally' && this.simState) {
            // Atualizar barra do chefe se for o javali
            const target = this.simState.entities.find((e) => e.id === ev.targetId)
            if (target && target.enemyId === 'javali') {
              this.store.setBossHp(ev.remainingHp, ev.maxHp)
            }
          }
          break
        case 'ATTACK':
          this.onAttack(ev)
          break
        case 'AOE':
          this.onAOE(ev)
          break
        case 'KILL':
          this.onKill(ev)
          break
        case 'CASTLE_STATE':
          this.setCastleState(ev.state)
          break
        case 'BATTLE_END':
          this.store.finishBattle({ outcome: ev.outcome, killedSlotIds: ev.killedSlotIds })
          break
      }
    }
  }

  onAttack(ev) {
    const attackerEntry = this.getUnitEntry(ev.attackerId)
    const targetEntry = this.getUnitEntry(ev.targetId)
    if (!attackerEntry || !targetEntry) return

    const fromX = attackerEntry.sprite.x
    const fromY = attackerEntry.sprite.y
    const toX = targetEntry.sprite.x
    const toY = targetEntry.sprite.y

    if (ev.ranged) {
      // Projétil rápido (<= 100ms)
      const projectile = this.add.circle(fromX, fromY, 6, 0xf4c542, 1)
      projectile.setDepth(12)
      this.tweens.add({
        targets: projectile,
        x: toX,
        y: toY,
        duration: 80,
        onComplete: () => {
          projectile.destroy()
          this.playSfx('sfx_hit')
          // Flash de impacto no alvo (compatível WebGL/Canvas — alpha pulse + escala)
          this.tweens.add({
            targets: targetEntry.sprite,
            scaleX: 1.15,
            scaleY: 1.15,
            duration: 100,
            yoyo: true,
          })
        },
      })
    } else {
      // Corpo-a-corpo: golpe curto (tween chain)
      const dx = toX - fromX
      const dy = toY - fromY
      const len = Math.sqrt(dx * dx + dy * dy)
      const dirX = dx / len
      const dirY = dy / len
      const hitDist = len > 20 ? 20 : len
      const hitX = fromX + dirX * hitDist
      const hitY = fromY + dirY * hitDist

      this.tweens.chain({
        targets: attackerEntry.sprite,
        tweens: [
          { x: hitX, y: hitY, duration: 60 },
          { x: fromX, y: fromY, duration: 60 },
        ],
        onComplete: () => {
          this.playSfx('sfx_hit')
          this.tweens.add({
            targets: targetEntry.sprite,
            scaleX: 1.1,
            scaleY: 1.1,
            duration: 80,
            yoyo: true,
          })
        },
      })
    }
  }

  onAOE(ev) {
    // ev.center vem em coordenadas de grid (0..4, 0..6); converter para pixels
    const cx = ev.center.x * CELL_W + GRID_X + CELL_W / 2
    const cy = ev.center.y * CELL_H + GRID_Y + CELL_H / 2
    // Efeito expansivo no chão no raio da AoE
    const circle = this.add.circle(cx, cy, 2, 0xffffff, 0.6)
    circle.setDepth(8)
    this.tweens.add({
      targets: circle,
      radius: ev.radius * CELL_W, // casas → px
      alpha: 0,
      duration: 400,
      onComplete: () => circle.destroy(),
    })
  }

  onKill(ev) {
    const found = this.getUnitEntry(ev.targetId)
    if (!found) return
    const entry = found.entry

    // Tween curto de morte/fade-out (~120ms) antes de destroy
    this.tweens.add({
      targets: entry.sprite,
      alpha: 0,
      scaleX: 0.6,
      scaleY: 0.6,
      duration: 120,
      onComplete: () => {
        entry.sprite.destroy()
        entry.hpBg.destroy()
        entry.hpFill.destroy()
        if (found.kind === 'ally') {
          this.units.delete(ev.targetId)
        } else {
          this.enemyHpBars.delete(ev.targetId)
          this.enemySprites.delete(ev.targetId)
        }
      },
    })
  }

  onDamage(ev) {
    // Atualizar barra de HP da unidade alvo (aliado ou inimigo)
    const found = this.getUnitEntry(ev.targetId)
    if (!found) return
    const entry = found.entry

    const pct = ev.maxHp > 0 ? Math.max(0, ev.remainingHp / ev.maxHp) : 0
    entry.hpFill.width = entry.sprite.displayWidth * pct
    entry.hpFill.x = entry.sprite.x - entry.sprite.displayWidth / 2

    // Mudar cor da barra se crítico
    if (pct < 0.3) {
      entry.hpFill.setFillStyle(0xd9534f, 1)
    }
  }

  handleBattleEnd(state) {
    // Restaurar board pré-batalha já feito pela store; apenas renderizar
    this.simState = null
    this.accumulator = 0
    this.renderBoard(state)
  }

  playSfx(key) {
    // Etapa 2: SFX só se existir no cache, não estiver locked e não mutado
    if (!this.sfxEnabled || this.sound.locked) return
    if (this.cache.audio.exists(key)) {
      this.sound.play(key)
    }
  }
}
