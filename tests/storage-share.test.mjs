// Defensores do Castelo de Areia — Testes de persistência e compartilhamento (storage.js, share.js).
// node:test. Valida sanitização campo a campo, recuperação cirúrgica, anti-soft-lock, codec #exercito=.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { createStorage, sanitizeSave, STORAGE_KEY, SCHEMA_VERSION } from '../src/core/storage.js'
import { createGameStore } from '../src/core/store.js'
import { parseSharedArmy, encodeSharedArmy } from '../src/core/share.js'
import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE } from '../src/data/stages.js'
import { DEFENDER_FAMILIES, DEFENDER_BADGES, defenderTextureKey } from '../src/data/units.js'

describe('storage.js sanitização', () => {
  it('JSON inválido → estado padrão limpo', () => {
    const storage = createStorage()
    // Simular localStorage com lixo
    const adapter = { getItem: () => 'não é json', setItem: () => {}, removeItem: () => {} }
    const s = createStorage(adapter)
    const state = s.load()
    assert.strictEqual(state.schemaVersion, SCHEMA_VERSION)
    assert.strictEqual(state.unlockedStage, 1)
    assert.strictEqual(state.shells, 40)
    assert.deepStrictEqual(state.board, [])
  })

  it(`schemaVersion !== ${SCHEMA_VERSION} (ex.: v1 antigo) → estado padrão limpo`, () => {
    const adapter = { getItem: () => JSON.stringify({ schemaVersion: 1, unlockedStage: 4 }), setItem: () => {}, removeItem: () => {} }
    const state = createStorage(adapter).load()
    assert.strictEqual(state.schemaVersion, SCHEMA_VERSION)
    assert.strictEqual(state.unlockedStage, 1)
  })

  it('unlockedStage preservado mesmo se board descartado', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 8,
          shells: 0,
          board: [{ cell: 99, familyId: 'siri', tier: 1 }], // inválido
          paidKills: [],
          stageCompositions: { '1': [] },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.strictEqual(state.unlockedStage, 8) // preservado
    assert.deepStrictEqual(state.board, []) // entrada inválida descartada
  })

  it('campaignSeed inválido → gera nova semente', () => {
    const adapter = {
      getItem: () => JSON.stringify({ schemaVersion: SCHEMA_VERSION, campaignSeed: 'abc' }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.ok(Number.isInteger(state.campaignSeed) && state.campaignSeed >= 0)
  })

  it('fase inválida em stageCompositions → substituída pela fixa', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 1,
          shells: 40,
          board: [],
          paidKills: [],
          stageCompositions: { '1': [{ slotId: 'x', enemyId: 'cobra', col: 99, row: 99, reward: 999 }] },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.ok(Array.isArray(state.stageCompositions['1']))
    assert.strictEqual(state.stageCompositions['1'].length, 2) // F1 fixa: 2 cobras
  })

  it('fase com poder obsoleto (ex.: F10 poder 22 > 18) → substituída pela fixa atual', () => {
    const f10Obsoleta = [
      { slotId: 'f10_javali_rei_1', enemyId: 'javali_rei', col: 1, row: 1, reward: 0 },
      { slotId: 'f10_arvore_1', enemyId: 'arvore', col: 0, row: 2, reward: 0 },
      { slotId: 'f10_arvore_2', enemyId: 'arvore', col: 3, row: 2, reward: 0 },
      { slotId: 'f10_tatu_1', enemyId: 'tatu', col: 2, row: 2, reward: 0 },
      { slotId: 'f10_coruja_1', enemyId: 'coruja', col: 0, row: 0, reward: 0 },
      { slotId: 'f10_coruja_2', enemyId: 'coruja', col: 3, row: 0, reward: 0 },
    ]
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 10,
          shells: 0,
          board: [{ cell: 0, familyId: 'siri', tier: 3 }],
          paidKills: [],
          stageCompositions: { '10': f10Obsoleta },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.deepStrictEqual(state.stageCompositions['10'], FIXED_STAGE_COMPOSITIONS[10])
    assert.strictEqual(state.unlockedStage, 10)
  })

  it('board: mantém apenas entradas válidas, sem duplicata', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 1,
          shells: 40,
          board: [
            { cell: 0, familyId: 'siri', tier: 1 }, // válido
            { cell: 0, familyId: 'gaivota', tier: 1 }, // duplicata de célula
            { cell: 12, familyId: 'siri', tier: 1 }, // fora de intervalo
            { cell: 1, familyId: 'invalida', tier: 1 }, // família inválida
            { cell: 2, familyId: 'siri', tier: 9 }, // tier inválido (> 6)
            { cell: 3, familyId: 'siri', tier: 0 }, // tier inválido (< 1)
            { cell: 4, familyId: 'polvo', tier: 6 }, // válido (tier 6 noite)
          ],
          paidKills: [],
          stageCompositions: { '1': [] },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.deepStrictEqual(state.board, [
      { cell: 0, familyId: 'siri', tier: 1 },
      { cell: 4, familyId: 'polvo', tier: 6 },
    ])
  })

  it('paidKills: mantém apenas chaves "<mundo>:<slotId>" existentes nas stageCompositions efetivas', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 11,
          shells: 40,
          board: [],
          paidKills: ['dia:f1_cobra_1', 'noite:f11_cobra_1', 'f1_cobra_1', 'noite:slot_orfão'],
          stageCompositions: {
            '1': [{ slotId: 'f1_cobra_1', enemyId: 'cobra', col: 1, row: 1, reward: 30 }],
            '11': [{ slotId: 'f11_cobra_1', enemyId: 'cobra', col: 1, row: 1, reward: 60 }],
          },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.deepStrictEqual(state.paidKills, ['dia:f1_cobra_1', 'noite:f11_cobra_1']) // legado sem prefixo e órfão removidos
  })

  it('discoveredUnits: mantém apenas chaves válidas', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 1,
          shells: 40,
          board: [],
          paidKills: [],
          stageCompositions: { '1': [] },
          discoveredUnits: ['siri:1', 'invalida:9', 'gaivota:2'],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.deepStrictEqual(state.discoveredUnits, ['siri:1', 'gaivota:2'])
  })

  it('shells: inteiro >= 0, muted: booleano', () => {
    const adapter = {
      getItem: () => JSON.stringify({ schemaVersion: SCHEMA_VERSION, shells: -5, muted: 'true', board: [{ cell: 0, familyId: 'siri', tier: 1 }] }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    // shells -5 inválido → fallback 0; board não vazio → anti-soft-lock não dispara
    assert.strictEqual(state.shells, 0)
    assert.strictEqual(state.muted, true)
  })

  it('anti-soft-lock: corrupção + board vazio + shells < 40 → shells = 40', () => {
    const adapter = {
      getItem: () =>
        JSON.stringify({
          schemaVersion: SCHEMA_VERSION,
          unlockedStage: 1,
          shells: 5,
          board: [{ cell: 99, familyId: 'siri', tier: 1 }], // corrompido → descartado
          paidKills: [],
          stageCompositions: { '1': [] },
          discoveredUnits: [],
          muted: false,
        }),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.strictEqual(state.shells, 40) // recuperado para 40
  })

  it('save válido com board vazio NÃO recebe complemento até 40', () => {
    const defaultSave = {
      schemaVersion: SCHEMA_VERSION,
      unlockedStage: 1,
      shells: 40,
      board: [],
      paidKills: [],
      stageCompositions: { '1': [{ slotId: 'f1_cobra_1', enemyId: 'cobra', col: 1, row: 1, reward: 15 }] },
      discoveredUnits: [],
      muted: false,
    }
    const adapter = {
      getItem: () => JSON.stringify(defaultSave),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.strictEqual(state.shells, 40)
  })

  it('salvo com tudo válido e board vazio + shells 3 mantém shells 3', () => {
    const allComps = {}
    for (let s = 1; s <= MAX_STAGE; s += 1) {
      allComps[String(s)] = FIXED_STAGE_COMPOSITIONS[s]
    }
    const valido = {
      schemaVersion: SCHEMA_VERSION,
      unlockedStage: 1,
      campaignSeed: 12345,
      shells: 3,
      board: [],
      paidKills: [],
      stageCompositions: JSON.parse(JSON.stringify(allComps)),
      discoveredUnits: [],
      muted: false,
    }
    const adapter = {
      getItem: () => JSON.stringify(valido),
      setItem: () => {},
      removeItem: () => {},
    }
    const state = createStorage(adapter).load()
    assert.strictEqual(state.shells, 3) // sem corrupção, não completa para 40
  })

  it('salvo imediatamente no BATTLE_END é capturado pelo save', () => {
    const storage = createStorage()
    let saved = null
    const adapter = {
      getItem: () => null,
      setItem: (k, v) => {
        saved = v
      },
      removeItem: () => {},
    }
    const s = createStorage(adapter)
    const state = s.load()
    s.save(state)
    assert.ok(saved)
    const parsed = JSON.parse(saved)
    assert.strictEqual(parsed.schemaVersion, SCHEMA_VERSION)
  })

  it('round-trip completo store → createStorage → reload preserva board, shells, unlockedStage e discoveredUnits', () => {
    const storeMap = new Map()
    const adapter = {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, v),
      removeItem: (k) => storeMap.delete(k),
    }

    const storage1 = createStorage(adapter)
    const game1 = createGameStore({ storage: storage1 })
    game1.buyUnit('siri')
    game1.buyUnit('gaivota')

    const rawSaved = JSON.parse(storeMap.get(STORAGE_KEY))
    assert.strictEqual(rawSaved.schemaVersion, SCHEMA_VERSION)

    const storage2 = createStorage(adapter)
    const game2 = createGameStore({ storage: storage2 })
    const s2 = game2.getState()
    assert.strictEqual(s2.unlockedStage, 1)
    assert.strictEqual(s2.shells, 20)
    assert.strictEqual(s2.board.length, 2)
    assert.ok(s2.discoveredUnits.includes('siri:1'))
    assert.ok(s2.discoveredUnits.includes('gaivota:1'))
  })

  it('round-trip de childNickname preserva apelido no save e reload', () => {
    const storeMap = new Map()
    const adapter = {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, v),
      removeItem: (k) => storeMap.delete(k),
    }

    const game1 = createGameStore({ storage: createStorage(adapter) })
    game1.setChildNickname('Léo')

    const game2 = createGameStore({ storage: createStorage(adapter) })
    assert.strictEqual(game2.getState().childNickname, 'Léo')
  })

  it('sanitizeSave descarta childNickname > 20 chars ou não-string', () => {
    const { state: tooLong } = sanitizeSave({
      schemaVersion: SCHEMA_VERSION,
      childNickname: 'A'.repeat(21),
    })
    assert.strictEqual(tooLong.childNickname, '')

    const { state: notString } = sanitizeSave({
      schemaVersion: SCHEMA_VERSION,
      childNickname: 123,
    })
    assert.strictEqual(notString.childNickname, '')
  })

  it('showDamageNumbers: padrão true, sanitiza false/"false" e round-trip preserva preferência', () => {
    const { state: defaultState } = sanitizeSave({ schemaVersion: SCHEMA_VERSION })
    assert.strictEqual(defaultState.showDamageNumbers, true)

    const { state: offBool } = sanitizeSave({ schemaVersion: SCHEMA_VERSION, showDamageNumbers: false })
    assert.strictEqual(offBool.showDamageNumbers, false)

    const { state: offStr } = sanitizeSave({ schemaVersion: SCHEMA_VERSION, showDamageNumbers: 'false' })
    assert.strictEqual(offStr.showDamageNumbers, false)

    const { state: invalidVal } = sanitizeSave({ schemaVersion: SCHEMA_VERSION, showDamageNumbers: 'sim' })
    assert.strictEqual(invalidVal.showDamageNumbers, true)

    const storeMap = new Map()
    const adapter = {
      getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
      setItem: (k, v) => storeMap.set(k, v),
      removeItem: (k) => storeMap.delete(k),
    }

    const game1 = createGameStore({ storage: createStorage(adapter) })
    assert.strictEqual(game1.getState().showDamageNumbers, true)
    game1.toggleDamageNumbers()
    assert.strictEqual(game1.getState().showDamageNumbers, false)

    const game2 = createGameStore({ storage: createStorage(adapter) })
    assert.strictEqual(game2.getState().showDamageNumbers, false)
  })
})

describe('share.js codec #exercito=', () => {
  it('encodeSharedArmy produz hash compacto v2 com tiers 1..6', () => {
    const board = [
      { cell: 0, familyId: 'siri', tier: 2 },
      { cell: 5, familyId: 'gaivota', tier: 1 },
      { cell: 11, familyId: 'polvo', tier: 6 },
    ]
    const hash = encodeSharedArmy(board)
    assert.ok(hash.startsWith('#exercito=v2:'))
    assert.ok(hash.includes('s.2.0'))
    assert.ok(hash.includes('g.1.5'))
    assert.ok(hash.includes('p.6.11'))
  })

  it('parseSharedArmy aceita hash válido com tiers 1..6', () => {
    const res = parseSharedArmy('#exercito=v2:s.2.0,g.1.5,p.6.11')
    assert.ok(res.ok)
    assert.strictEqual(res.board.length, 3)
    assert.strictEqual(res.board[0].cell, 0)
    assert.strictEqual(res.board[0].familyId, 'siri')
    assert.strictEqual(res.board[0].tier, 2)
    assert.strictEqual(res.board[2].tier, 6)
  })

  it('parseSharedArmy rejeita tamanho > 160 chars', () => {
    const long = 'v2:' + 's.1.0,'.repeat(50) // > 160 chars
    const res = parseSharedArmy('#exercito=' + long)
    assert.strictEqual(res.ok, false)
  })

  it('parseSharedArmy rejeita célula repetida', () => {
    const res = parseSharedArmy('#exercito=v2:s.1.0,s.2.0')
    assert.strictEqual(res.ok, false)
  })

  it('parseSharedArmy rejeita tier fora de 1..6', () => {
    const res = parseSharedArmy('#exercito=v2:s.7.0')
    assert.strictEqual(res.ok, false)
    const res2 = parseSharedArmy('#exercito=v2:s.0.0')
    assert.strictEqual(res2.ok, false)
  })

  it('parseSharedArmy rejeita célula fora de 0..11', () => {
    const res = parseSharedArmy('#exercito=v2:s.1.12')
    assert.strictEqual(res.ok, false)
    const res2 = parseSharedArmy('#exercito=v2:s.1.-1')
    assert.strictEqual(res2.ok, false)
  })

  it('parseSharedArmy rejeita prefixo inválido (incluindo v1 legado)', () => {
    const res = parseSharedArmy('#exercito=v1:s.1.0')
    assert.strictEqual(res.ok, false)
    const res2 = parseSharedArmy('#exercito=s.1.0')
    assert.strictEqual(res2.ok, false)
  })

  it('round-trip encode/decode', () => {
    const board = [
      { cell: 0, familyId: 'siri', tier: 1 },
      { cell: 4, familyId: 'gaivota', tier: 4 },
      { cell: 9, familyId: 'polvo', tier: 6 },
    ]
    const hash = encodeSharedArmy(board)
    const res = parseSharedArmy(hash)
    assert.ok(res.ok)
    assert.strictEqual(res.board.length, 3)
    for (const u of res.board) {
      const orig = board.find((b) => b.cell === u.cell)
      assert.ok(orig)
      assert.strictEqual(u.familyId, orig.familyId)
      assert.strictEqual(u.tier, orig.tier)
    }
  })

  it('round-trip encode/decode com apelido ASCII e UTF-8 (acentos)', () => {
    const board = [{ cell: 0, familyId: 'siri', tier: 2 }]
    for (const nickname of ['Leo', 'Léo', 'João Pedro']) {
      const hash = encodeSharedArmy(board, nickname)
      const res = parseSharedArmy(hash)
      assert.strictEqual(res.ok, true)
      assert.strictEqual(res.nickname, nickname)
    }
  })

  it('parseSharedArmy ignora token de apelido base64 inválido sem quebrar', () => {
    const res = parseSharedArmy('#exercito=v2:s.1.0|n.!!!')
    assert.strictEqual(res.ok, true)
    assert.strictEqual(res.board.length, 1)
    assert.strictEqual(res.nickname, '')
  })

  it('DEFENDER_BADGES cobre todas as famílias e níveis 1..3', () => {
    for (const familyId of DEFENDER_FAMILIES) {
      for (let level = 1; level <= 3; level += 1) {
        const key = defenderTextureKey(familyId, level)
        const badge = DEFENDER_BADGES[key]
        assert.ok(badge, `Falta badge para ${key}`)
        assert.ok(typeof badge.code === 'string' && badge.code.length > 0)
        assert.ok(typeof badge.label === 'string' && badge.label.length > 0)
        assert.match(badge.fill, /^#[0-9a-f]{6}$/i)
      }
    }
  })
})
