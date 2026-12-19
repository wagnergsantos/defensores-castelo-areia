// Defensores do Castelo de Areia — Testes de tabuleiro e economia (board.js, economy.js).
// node:test. Valida alocação por linha prioritária, fusão/swap, reembolso, recompensas,
// tetos de fase, piso de 10 conchas, bloqueio de batalha com tabuleiro vazio.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { findBuyCell, placeUnit, moveOrMergeOrSwap, findMergeResult, isMergeBlockedByWorld, gridToCell, cellToGrid, removeUnitAt, getMergeableCells } from '../src/core/board.js'
import {
  applyPurchase,
  applySell,
  applyFirstTimeKillReward,
  applyPostBattleOutcome,
  ensurePrepMinimumShells,
  canBuyUnit,
  BUY_COST,
  INITIAL_SHELLS,
  DEFEAT_FLOOR_SHELLS,
} from '../src/core/economy.js'
import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE, STAGE_META, paidKillKey } from '../src/data/stages.js'

const makeState = (overrides = {}) => ({
  mode: 'PREP',
  unlockedStage: 1,
  board: [],
  shells: INITIAL_SHELLS,
  paidKills: [],
  stageCompositions: JSON.parse(JSON.stringify(FIXED_STAGE_COMPOSITIONS)),
  discoveredUnits: [],
  muted: false,
  ...overrides,
})

describe('board.js', () => {
  it('aloca na linha prioritária da família (siri = frente, cells 0..3)', () => {
    const cell = findBuyCell([], 'siri')
    assert.strictEqual(cell, 0)
  })

  it('gaivota aloca no meio (cells 4..7), polvo no fundo (8..11)', () => {
    assert.strictEqual(findBuyCell([], 'gaivota'), 4)
    assert.strictEqual(findBuyCell([], 'polvo'), 8)
  })

  it('quando a linha prioritária está cheia, usa a primeira célula livre restante', () => {
    const board = [0, 1, 2, 3].map((c) => ({ cell: c, familyId: 'siri', tier: 1 }))
    assert.strictEqual(findBuyCell(board, 'siri'), 4)
  })

  it('tabuleiro cheio bloqueia compra (retorna -1)', () => {
    const board = Array.from({ length: 12 }, (_, i) => ({ cell: i, familyId: 'siri', tier: 1 }))
    assert.strictEqual(findBuyCell(board, 'siri'), -1)
  })

  it('gridToCell / cellToGrid são inversos', () => {
    for (let cell = 0; cell < 12; cell += 1) {
      const grid = cellToGrid(cell)
      assert.strictEqual(gridToCell(grid.col, grid.row), cell)
    }
  })

  it('placeUnit adiciona unidade na célula', () => {
    const board = placeUnit([], 5, 'gaivota', 1)
    assert.strictEqual(board.length, 1)
    assert.strictEqual(board[0].cell, 5)
    assert.strictEqual(board[0].familyId, 'gaivota')
  })

  it('removeUnitAt remove a unidade da célula', () => {
    let board = placeUnit([], 3, 'siri', 1)
    board = removeUnitAt(board, 3)
    assert.strictEqual(board.length, 0)
  })

  it('moveOrMergeOrSwap: MOVE para célula vazia', () => {
    const board = placeUnit([], 0, 'siri', 1)
    const res = moveOrMergeOrSwap(board, 0, 5)
    assert.strictEqual(res.action, 'MOVE')
    assert.strictEqual(res.board.length, 1)
    assert.strictEqual(res.board[0].cell, 5)
  })

  it('moveOrMergeOrSwap: MERGE para par idêntico (T1+T1→T2)', () => {
    const board = placeUnit([], 0, 'siri', 1)
    const board2 = placeUnit(board, 1, 'siri', 1)
    const res = moveOrMergeOrSwap(board2, 0, 1)
    assert.strictEqual(res.action, 'MERGE')
    assert.strictEqual(res.board.length, 1)
    assert.strictEqual(res.board[0].cell, 1)
    assert.strictEqual(res.board[0].familyId, 'siri')
    assert.strictEqual(res.board[0].tier, 2)
    assert.strictEqual(res.mergedUnit.tier, 2)
  })

  it('moveOrMergeOrSwap: MERGE para T2+T2→T3 no dia', () => {
    const board = placeUnit([], 0, 'siri', 2)
    const board2 = placeUnit(board, 1, 'siri', 2)
    const res = moveOrMergeOrSwap(board2, 0, 1, { world: 'dia' })
    assert.strictEqual(res.action, 'MERGE')
    assert.strictEqual(res.board[0].tier, 3)
  })

  it('trava do mundo dia no tier 3: T3+T3 faz SWAP com mergeBlockedByWorld e getMergeableCells retorna []', () => {
    const board = [
      { cell: 0, familyId: 'siri', tier: 3 },
      { cell: 1, familyId: 'siri', tier: 3 },
    ]
    assert.strictEqual(findMergeResult(board[0], board[1], { world: 'dia' }), null)
    assert.strictEqual(isMergeBlockedByWorld(board[0], board[1], 'dia'), true)
    assert.deepStrictEqual(getMergeableCells(board, 0, { world: 'dia' }), [])

    const res = moveOrMergeOrSwap(board, 0, 1, { world: 'dia' })
    assert.strictEqual(res.action, 'SWAP')
    assert.strictEqual(res.mergeBlockedByWorld, true)
    assert.strictEqual(res.board.length, 2)
  })

  it('mundo noite libera fusão 3→4→5→6 e trava no tier 6 (teto máximo)', () => {
    for (let t = 3; t <= 5; t += 1) {
      const board = [
        { cell: 0, familyId: 'polvo', tier: t },
        { cell: 1, familyId: 'polvo', tier: t },
      ]
      assert.deepStrictEqual(getMergeableCells(board, 0, { world: 'noite' }), [1])
      const res = moveOrMergeOrSwap(board, 0, 1, { world: 'noite' })
      assert.strictEqual(res.action, 'MERGE')
      assert.strictEqual(res.mergedUnit.tier, t + 1)
    }

    const capBoard = [
      { cell: 0, familyId: 'polvo', tier: 6 },
      { cell: 1, familyId: 'polvo', tier: 6 },
    ]
    assert.strictEqual(isMergeBlockedByWorld(capBoard[0], capBoard[1], 'noite'), false)
    assert.deepStrictEqual(getMergeableCells(capBoard, 0, { world: 'noite' }), [])
    const capRes = moveOrMergeOrSwap(capBoard, 0, 1, { world: 'noite' })
    assert.strictEqual(capRes.action, 'SWAP')
    assert.strictEqual(capRes.mergeBlockedByWorld, undefined)
  })

  it('moveOrMergeOrSwap: SWAP para unidades diferentes', () => {
    const board = placeUnit([], 0, 'siri', 1)
    const board2 = placeUnit(board, 1, 'gaivota', 1)
    const res = moveOrMergeOrSwap(board2, 0, 1)
    assert.strictEqual(res.action, 'SWAP')
    assert.strictEqual(res.board.find((u) => u.cell === 0).familyId, 'gaivota')
    assert.strictEqual(res.board.find((u) => u.cell === 1).familyId, 'siri')
  })

  it('moveOrMergeOrSwap: NOOP para mesma célula', () => {
    const board = placeUnit([], 0, 'siri', 1)
    const res = moveOrMergeOrSwap(board, 0, 0)
    assert.strictEqual(res.action, 'NOOP')
  })

  it('moveOrMergeOrSwap: NOOP para toCell fora de 0..11 sem perder unidade', () => {
    const board = placeUnit([], 0, 'siri', 1)
    const resNeg = moveOrMergeOrSwap(board, 0, -1)
    assert.strictEqual(resNeg.action, 'NOOP')
    assert.strictEqual(resNeg.board.length, 1)
    assert.strictEqual(resNeg.board[0].cell, 0)

    const resHigh = moveOrMergeOrSwap(board, 0, 12)
    assert.strictEqual(resHigh.action, 'NOOP')
    assert.strictEqual(resHigh.board.length, 1)
    assert.strictEqual(resHigh.board[0].cell, 0)
  })

  it('getMergeableCells: retorna [] no teto do dia (tier 3)', () => {
    const board = [
      { cell: 0, familyId: 'siri', tier: 3 },
      { cell: 1, familyId: 'siri', tier: 3 },
    ]
    assert.deepStrictEqual(getMergeableCells(board, 0), [])
  })
})

describe('economy.js', () => {
  it('canBuyUnit: true em PREP com conchas >= 10 e tabuleiro não cheio', () => {
    const state = makeState()
    assert.strictEqual(canBuyUnit(state).ok, true)
  })

  it('canBuyUnit: false se conchas < 10', () => {
    const state = makeState({ shells: 5 })
    assert.strictEqual(canBuyUnit(state).ok, false)
    assert.strictEqual(canBuyUnit(state).reason, 'not_enough_shells')
  })

  it('canBuyUnit: false se tabuleiro cheio', () => {
    const board = Array.from({ length: 12 }, (_, i) => ({ cell: i, familyId: 'siri', tier: 1 }))
    const state = makeState({ board })
    assert.strictEqual(canBuyUnit(state).ok, false)
    assert.strictEqual(canBuyUnit(state).reason, 'board_full')
  })

  it('applyPurchase: retira 10 conchas, coloca unidade, registra discoveredUnits', () => {
    const state = makeState()
    const res = applyPurchase(state, 'siri')
    assert.strictEqual(res.ok, true)
    assert.strictEqual(res.state.shells, INITIAL_SHELLS - BUY_COST)
    assert.strictEqual(res.state.board.length, 1)
    assert.ok(res.state.discoveredUnits.includes('siri:1'))
  })

  it('applySell: devolve 50% do investido para todos os tiers 1..6 (5, 10, 20, 40, 80, 160)', () => {
    for (const [tier, expected] of [[1, 5], [2, 10], [3, 20], [4, 40], [5, 80], [6, 160]]) {
      const state = makeState({ board: [{ cell: 0, familyId: 'siri', tier }] })
      const res = applySell(state, 0)
      assert.strictEqual(res.ok, true)
      assert.strictEqual(res.sellValue, expected)
      assert.strictEqual(res.state.board.length, 0)
    }
  })

  it('applyFirstTimeKillReward: paga uma única vez por slotId e separa chaves por mundo', () => {
    const state = makeState({ stageId: 1 })
    const comp = FIXED_STAGE_COMPOSITIONS[1]
    const slot = comp[0]
    const r1 = applyFirstTimeKillReward(state, 1, slot.slotId)
    assert.strictEqual(r1.ok, true)
    assert.strictEqual(r1.paid, slot.reward)
    assert.ok(r1.state.paidKills.includes(paidKillKey(1, slot.slotId)))

    const r2 = applyFirstTimeKillReward(r1.state, 1, slot.slotId)
    assert.strictEqual(r2.ok, false)
    assert.strictEqual(r2.state.shells, r1.state.shells) // não paga duas vezes

    // Mesmo se a chave de outro mundo já estiver paga, o mundo noite paga normalmente
    const nightSlot = FIXED_STAGE_COMPOSITIONS[11][0]
    const collidedState = makeState({
      unlockedStage: 11,
      shells: 0,
      paidKills: [`dia:${nightSlot.slotId}`],
    })
    const rNight = applyFirstTimeKillReward(collidedState, 11, nightSlot.slotId)
    assert.strictEqual(rNight.ok, true)
    assert.strictEqual(rNight.paid, nightSlot.reward)
    assert.ok(rNight.state.paidKills.includes(`noite:${nightSlot.slotId}`))
  })

  it('applyFirstTimeKillReward: slotId inexistente não paga', () => {
    const state = makeState()
    const res = applyFirstTimeKillReward(state, 1, 'slot_inexistente')
    assert.strictEqual(res.ok, false)
    assert.strictEqual(res.paid, 0)
  })

  it(`applyPostBattleOutcome WIN desbloqueia próxima fase (máx ${MAX_STAGE})`, () => {
    let state = makeState({ unlockedStage: 3 })
    state = applyPostBattleOutcome(state, 'WIN')
    assert.strictEqual(state.unlockedStage, 4)

    state = makeState({ unlockedStage: MAX_STAGE })
    state = applyPostBattleOutcome(state, 'WIN')
    assert.strictEqual(state.unlockedStage, MAX_STAGE) // mantém MAX_STAGE
  })

  it('applyPostBattleOutcome LOSS garante piso de 10 conchas no Dia e na Noite (F15 e F20)', () => {
    let state = makeState({ shells: 0 })
    state = applyPostBattleOutcome(state, 'LOSS')
    assert.strictEqual(state.shells, DEFEAT_FLOOR_SHELLS)

    // Segunda derrota: piso continua 10
    state = applyPostBattleOutcome(state, 'LOSS')
    assert.strictEqual(state.shells, DEFEAT_FLOOR_SHELLS)

    // Derrota na Noite (F15 e F20) também garante piso de 10
    const night15 = applyPostBattleOutcome(makeState({ unlockedStage: 15, shells: 0 }), 'LOSS')
    assert.strictEqual(night15.shells, DEFEAT_FLOOR_SHELLS)
    const night20 = applyPostBattleOutcome(makeState({ unlockedStage: 20, shells: 4 }), 'LOSS')
    assert.strictEqual(night20.shells, DEFEAT_FLOOR_SHELLS)
  })

  it('ensurePrepMinimumShells: tabuleiro vazio + shells < 10 → completa para 10', () => {
    const state = makeState({ board: [], shells: 3 })
    const next = ensurePrepMinimumShells(state)
    assert.strictEqual(next.shells, 10)
  })

  it('ensurePrepMinimumShells: tabuleiro não vazio não altera shells', () => {
    const state = makeState({ board: [{ cell: 0, familyId: 'siri', tier: 1 }], shells: 3 })
    const next = ensurePrepMinimumShells(state)
    assert.strictEqual(next.shells, 3)
  })

  it('soma dos rewards de cada fase fixa iguala o teto da fase', () => {
    for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
      const cap = STAGE_META[stageId].shellCap
      const comp = FIXED_STAGE_COMPOSITIONS[stageId]
      const sum = comp.reduce((acc, s) => acc + s.reward, 0)
      assert.strictEqual(sum, cap, `Fase ${stageId}: soma ${sum} !== teto ${cap}`)
    }
  })
})
