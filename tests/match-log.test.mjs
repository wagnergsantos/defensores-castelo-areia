// Defensores do Castelo de Areia — Testes do registrador de partida (matchLog.js).

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createDefaultSave } from '../src/core/storage.js'
import { createGameStore } from '../src/core/store.js'
import { createMatchLogger, MATCH_LOG_KEY } from '../src/core/matchLog.js'

function makeMemoryStorage() {
  let saveData = null
  return {
    load: () => (saveData ? JSON.parse(saveData) : createDefaultSave()),
    save: (s) => {
      saveData = JSON.stringify(s)
    },
    clear: () => {
      saveData = null
    },
  }
}

function makeAdapter() {
  const map = new Map()
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
    _map: map,
  }
}

describe('matchLog.js', () => {
  it('registra BATTLE_START + BATTLE_END com conchas, formação, inimigos e resultado', () => {
    const adapter = makeAdapter()
    const store = createGameStore({ storage: makeMemoryStorage() })
    const logger = createMatchLogger(store, { storageAdapter: adapter })

    store.buyUnit('siri') // -10 → 30
    store.buyUnit('gaivota') // -10 → 20
    store.buyUnit('siri') // -10 → 10
    store.moveOrMergeOrSwap(0, 1) // S2 na cell 1 (custo investido 20)

    store.startBattle()
    store.finishBattle({
      outcome: 'WIN',
      killedSlotIds: ['f1_cobra_1', 'f1_cobra_2'],
      elapsedMs: 4200,
      alliesAlive: 2,
      enemiesAlive: 0,
    })

    const entries = logger.getEntries()
    assert.strictEqual(entries.length, 1)
    const e = entries[0]
    assert.strictEqual(e.type, 'BATTLE')
    assert.strictEqual(e.stageId, 1)
    assert.strictEqual(e.shellsBefore, 10)
    assert.strictEqual(e.shellsAfter, 40) // 10 + 15 + 15
    assert.strictEqual(e.shellsDelta, 30)
    assert.strictEqual(e.unitCount, 2)
    assert.strictEqual(e.boardCost, 30) // S2(20) + G1(10)
    assert.strictEqual(e.outcome, 'WIN')
    assert.strictEqual(e.elapsedMs, 4200)
    assert.strictEqual(e.alliesAlive, 2)
    assert.strictEqual(e.enemiesTotal, 2)
    assert.ok(e.boardSummary.includes('1×S2'))
    assert.ok(e.boardSummary.includes('1×G1'))
    assert.strictEqual(e.enemiesSummary, '2×Cobra Coral')
    assert.strictEqual(e.world, 'dia')
    assert.strictEqual(e.armyHash, '#exercito=v2:g.1.4,s.2.1')

    const text = logger.formatText()
    assert.ok(text.includes('[#1] ☀️ F1'))
    assert.ok(text.includes('Conchas: 10→40 (+30)'))
    assert.ok(text.includes('WIN 4.2s (vivos: 2/2)'))
    assert.ok(adapter._map.has(MATCH_LOG_KEY))

    logger.destroy()
  })

  it('registra RESET, persiste entre instâncias e limpa com clear()', () => {
    const adapter = makeAdapter()
    const store = createGameStore({ storage: makeMemoryStorage() })
    const logger1 = createMatchLogger(store, { storageAdapter: adapter })

    store.buyUnit('polvo')
    store.startBattle()
    store.finishBattle({ outcome: 'LOSS', killedSlotIds: [], elapsedMs: 9100, alliesAlive: 0, enemiesAlive: 2 })
    store.resetProgress()

    logger1.destroy()

    // Nova instância carrega o histórico persistido
    const logger2 = createMatchLogger(store, { storageAdapter: adapter })
    const entries = logger2.getEntries()
    assert.strictEqual(entries.length, 2)
    assert.strictEqual(entries[0].type, 'BATTLE')
    assert.strictEqual(entries[0].outcome, 'LOSS')
    assert.strictEqual(entries[1].type, 'RESET')
    assert.ok(logger2.formatText().includes('RECOMEÇAR'))

    logger2.clear()
    assert.strictEqual(logger2.getEntries().length, 0)
    assert.strictEqual(adapter._map.has(MATCH_LOG_KEY), false)
    logger2.destroy()
  })

  it('registra pele da Noite (Cobra Malandra, Javali Colossal) e ícone 🌙 nas ondas 11–20', () => {
    const adapter = makeAdapter()
    const base = createDefaultSave()
    base.unlockedStage = 15
    base.shells = 200
    base.board = [{ cell: 0, familyId: 'siri', tier: 4 }]
    const store = createGameStore({
      storage: { load: () => JSON.parse(JSON.stringify(base)), save: () => {}, clear: () => {} },
    })
    const logger = createMatchLogger(store, { storageAdapter: adapter })

    store.startBattle()
    store.finishBattle({
      outcome: 'WIN',
      killedSlotIds: ['f15_javali_1'],
      elapsedMs: 18500,
      alliesAlive: 1,
      enemiesAlive: 0,
    })

    const e = logger.getEntries()[0]
    assert.strictEqual(e.world, 'noite')
    assert.ok(e.enemiesSummary.includes('Javali Colossal'))
    assert.ok(e.enemiesSummary.includes('Cobra Malandra'))
    assert.ok(!e.enemiesSummary.includes('Capivara'))
    const text = logger.formatText()
    assert.ok(text.includes('[#1] 🌙 F15'))
    logger.destroy()
  })
})
