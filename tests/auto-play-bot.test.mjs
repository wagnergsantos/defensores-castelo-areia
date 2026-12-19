// Defensores do Castelo de Areia — Testes do jogador automático (autoPlayBot.js).
// node:test. Valida perfis, ciclo compra/fusão, trava do mundo dia no tier 3,
// liberação na noite e modo 'espaco' (só funde quando cheio).

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { AUTO_BOT_PROFILES, createAutoPlayer } from '../src/core/autoPlayBot.js'
import { findBuyCell, moveOrMergeOrSwap, placeUnit, removeUnitAt } from '../src/core/board.js'
import { BUY_COST, getUnitSellValue, worldOfStage } from '../src/data/units.js'

function runPrepWithBot(bot, initialState) {
  let state = {
    mode: 'PREP',
    unlockedStage: 1,
    board: [],
    shells: 40,
    ...initialState,
  }
  bot.beginPrepRound()

  let guard = 0
  while (guard < 100) {
    guard += 1
    const action = bot.nextPrepAction(state)
    if (action.type === 'BUY') {
      state = {
        ...state,
        shells: state.shells - BUY_COST,
        board: placeUnit(state.board, findBuyCell(state.board, action.familyId), action.familyId, 1),
      }
    } else if (action.type === 'MERGE') {
      const res = moveOrMergeOrSwap(state.board, action.fromCell, action.toCell, {
        world: worldOfStage(state.unlockedStage),
      })
      assert.strictEqual(res.action, 'MERGE')
      state = { ...state, board: res.board }
    } else if (action.type === 'SELL') {
      const unit = state.board.find((u) => u.cell === action.cell)
      assert.ok(unit, 'SELL deve apontar para unidade existente')
      state = {
        ...state,
        shells: state.shells + getUnitSellValue(unit.tier ?? unit.level ?? 1),
        board: removeUnitAt(state.board, action.cell),
      }
    } else {
      return { state, finalAction: action }
    }
  }
  throw new Error('Loop infinito no PREP do bot')
}

describe('autoPlayBot.js', () => {
  it('expõe os 4 perfis esperados em AUTO_BOT_PROFILES', () => {
    assert.deepStrictEqual(Object.keys(AUTO_BOT_PROFILES), ['casual', 'aleatorio', 'focado', 'espaco'])
  })

  it('casual: compra até acabar conchas, funde pares no dia e respeita trava no tier 3', () => {
    const bot = createAutoPlayer('casual', () => 0.1)
    const { state, finalAction } = runPrepWithBot(bot, {
      unlockedStage: 5,
      shells: 80,
      board: [],
    })
    assert.strictEqual(finalAction.type, 'FIGHT')
    assert.strictEqual(state.shells, 0)
    assert.ok(state.board.length > 0 && state.board.every((u) => u.tier <= 3))

    // Dois tier 3 iguais no dia não devem gerar ação de MERGE
    const botCap = createAutoPlayer('casual', () => 0.1)
    botCap.beginPrepRound()
    const act = botCap.nextPrepAction({
      mode: 'PREP',
      unlockedStage: 5,
      shells: 0,
      board: [
        { cell: 0, familyId: 'siri', tier: 3 },
        { cell: 1, familyId: 'siri', tier: 3 },
      ],
    })
    assert.strictEqual(act.type, 'FIGHT')
  })

  it('focado: compra apenas famílias da dupla favorita selecionada', () => {
    const bot = createAutoPlayer('focado', () => 0.5) // sem parar cedo e sempre funde
    const { state, finalAction } = runPrepWithBot(bot, {
      unlockedStage: 1,
      shells: 60,
      board: [],
    })
    assert.strictEqual(finalAction.type, 'FIGHT')
    const families = new Set(state.board.map((u) => u.familyId))
    assert.ok(families.size >= 1 && families.size <= 2)
  })

  it('espaco (só funde cheio): não funde com tabuleiro < 12; funde quando cheio e tem conchas', () => {
    const bot = createAutoPlayer('espaco', () => 0.1)
    bot.beginPrepRound()

    // Tabuleiro com 2 siris T1 e 0 conchas: NÃO funde porque não está cheio
    const actNotFull = bot.nextPrepAction({
      mode: 'PREP',
      unlockedStage: 2,
      shells: 0,
      board: [
        { cell: 0, familyId: 'siri', tier: 1 },
        { cell: 1, familyId: 'siri', tier: 1 },
      ],
    })
    assert.strictEqual(actNotFull.type, 'FIGHT')

    // Tabuleiro cheio (12 unidades) + 10 conchas: FUNDE para abrir espaço antes de comprar
    const fullBoard = Array.from({ length: 12 }, (_, cell) => ({
      cell,
      familyId: cell < 4 ? 'siri' : cell < 8 ? 'gaivota' : 'polvo',
      tier: 1,
    }))
    const { state, finalAction } = runPrepWithBot(bot, {
      unlockedStage: 2,
      shells: 10,
      board: fullBoard,
    })
    assert.strictEqual(finalAction.type, 'FIGHT')
    assert.strictEqual(state.shells, 0)
    assert.ok(state.board.some((u) => u.tier === 2))
  })

  it('anti-deadlock: vende menor tier quando grid 12/12 lota sem par e há conchas', () => {
    const bot = createAutoPlayer('casual', () => 0.1)
    const deadlockedBoard = [
      ...Array.from({ length: 9 }, (_, cell) => ({
        cell,
        familyId: ['siri', 'gaivota', 'polvo'][cell % 3],
        tier: 3,
      })),
      { cell: 9, familyId: 'siri', tier: 1 },
      { cell: 10, familyId: 'gaivota', tier: 1 },
      { cell: 11, familyId: 'polvo', tier: 1 },
    ]
    const { state, finalAction } = runPrepWithBot(bot, {
      unlockedStage: 9,
      shells: 30,
      board: deadlockedBoard,
    })
    assert.strictEqual(finalAction.type, 'FIGHT')
    assert.strictEqual(state.shells, 0)
    assert.ok(state.board.filter((u) => u.tier === 3).length > 9, 'deve evoluir além dos 9 T3 iniciais após abrir vaga')
    assert.ok(state.board.length <= 12)
  })

  it('noite (fase 11): libera fusão tier 3 + 3 → tier 4', () => {
    const bot = createAutoPlayer('casual', () => 0.1)
    bot.beginPrepRound()
    const act = bot.nextPrepAction({
      mode: 'PREP',
      unlockedStage: 11,
      shells: 0,
      board: [
        { cell: 0, familyId: 'siri', tier: 3 },
        { cell: 1, familyId: 'siri', tier: 3 },
      ],
    })
    assert.deepStrictEqual(act, { type: 'MERGE', fromCell: 0, toCell: 1 })
  })
})
