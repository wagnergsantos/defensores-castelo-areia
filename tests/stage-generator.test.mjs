// Defensores do Castelo de Areia — Testes do gerador de fases por nível de poder (stageGenerator.js).
// Etapa 2. Valida soma aceita, limites, obrigatórios, posicionamento, fórmula proporcional, Javali fixo.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  mulberry32,
  listAllStageCompositions,
  distributeStageRewards,
  isValidStageComposition,
  generateCampaignStages,
} from '../src/core/stageGenerator.js'
import { FIXED_STAGE_COMPOSITIONS, FIXED_STAGE_COMPOSITIONS_NO_TATU } from '../src/data/stages.js'

describe('stageGenerator.js', () => {
  it('Mulberry32 com mesma semente produz mesma sequência', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    assert.strictEqual(a(), b())
    assert.strictEqual(a(), b())
  })

  it('listAllStageCompositions F1: 2 cobras ou 1 árvore (poder 4)', () => {
    const comps = listAllStageCompositions(1)
    assert.ok(comps.length >= 1)
    // Toda composição F1 deve ter poder total 4
    for (const comp of comps) {
      const totalPower = comp.reduce((acc, s) => acc + (s.enemyId === 'cobra' ? 2 : 4), 0)
      assert.strictEqual(totalPower, 4)
    }
  })

  it('listAllStageCompositions F2: poder 9-11, obrigatório 1 árvore', () => {
    const comps = listAllStageCompositions(2)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce(
        (acc, s) => acc + (s.enemyId === 'cobra' ? 2 : 4),
        0
      )
      assert.ok(totalPower >= 9 && totalPower <= 11, `F2 poder ${totalPower} fora de [9,11]`)
      assert.ok(comp.some((s) => s.enemyId === 'arvore'), 'F2 deve ter 1 árvore')
    }
  })

  it('listAllStageCompositions F3: poder 13-15, obrigatório 1 coruja', () => {
    const comps = listAllStageCompositions(3)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce(
        (acc, s) => acc + (s.enemyId === 'cobra' ? 2 : s.enemyId === 'arvore' ? 4 : 3),
        0
      )
      assert.ok(totalPower >= 13 && totalPower <= 15)
      assert.ok(comp.some((s) => s.enemyId === 'coruja'))
    }
  })

  it('listAllStageCompositions F4: poder 22-26, obrigatório 1 tatu', () => {
    const comps = listAllStageCompositions(4)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce(
        (acc, s) =>
          acc +
          (s.enemyId === 'cobra' ? 2 : s.enemyId === 'arvore' ? 4 : s.enemyId === 'coruja' ? 3 : 5),
        0
      )
      assert.ok(totalPower >= 22 && totalPower <= 26)
      assert.ok(comp.some((s) => s.enemyId === 'tatu'))
    }
  })

  it('listAllStageCompositions F5: escolta poder 4, Javali fixo (1,1) fora da soma', () => {
    const comps = listAllStageCompositions(5)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const javali = comp.find((s) => s.enemyId === 'javali')
      assert.ok(javali, 'F5 deve ter Javali')
      assert.strictEqual(javali.col, 1)
      assert.strictEqual(javali.row, 1)
      assert.strictEqual(javali.reward, 0)

      const escolta = comp.filter((s) => s.enemyId !== 'javali')
      const escoltaPower = escolta.reduce(
        (acc, s) => acc + (s.enemyId === 'cobra' ? 2 : 4),
        0
      )
      assert.strictEqual(escoltaPower, 4)
    }
  })

  it('distributeStageRewards: soma iguala o teto, sobra para o mais forte', () => {
    const enemies = [
      { enemyId: 'cobra', col: 0, row: 1 },
      { enemyId: 'cobra', col: 1, row: 1 },
      { enemyId: 'arvore', col: 2, row: 2 },
    ]
    const result = distributeStageRewards(enemies, 30)
    const sum = result.reduce((acc, e) => acc + e.reward, 0)
    assert.strictEqual(sum, 30)
    // Árvore (poder 4) deve receber mais que cada cobra (poder 2)
    const arvore = result.find((e) => e.enemyId === 'arvore')
    const cobra = result.find((e) => e.enemyId === 'cobra')
    assert.ok(arvore.reward >= cobra.reward)
  })

  it('distributeStageRewards shellCap 0 → todos reward 0', () => {
    const enemies = [{ enemyId: 'javali', col: 1, row: 1 }]
    const result = distributeStageRewards(enemies, 0)
    assert.strictEqual(result[0].reward, 0)
  })

  it('isValidStageComposition: composições fixas da Etapa 1 são válidas', () => {
    for (const stageId of [1, 2, 3, 4, 5]) {
      const comp = FIXED_STAGE_COMPOSITIONS[stageId]
      assert.ok(isValidStageComposition(stageId, comp), `Fase ${stageId} fixa deve ser válida`)
    }
  })

  it('isValidStageComposition: recompensa fora do teto invalida', () => {
    const comp = [{ slotId: 'f1_x', enemyId: 'cobra', col: 1, row: 1, reward: 999 }]
    assert.strictEqual(isValidStageComposition(1, comp), false)
  })

  it('isValidStageComposition: célula duplicada invalida', () => {
    const comp = [
      { slotId: 'f1_a', enemyId: 'cobra', col: 1, row: 1, reward: 15 },
      { slotId: 'f1_b', enemyId: 'cobra', col: 1, row: 1, reward: 15 },
    ]
    assert.strictEqual(isValidStageComposition(1, comp), false)
  })

  it('isValidStageComposition: F4 sem tatu (corte de contingência) — alvo 20', () => {
    const comp = FIXED_STAGE_COMPOSITIONS_NO_TATU[4]
    assert.ok(comp)
    const totalPower = comp.reduce(
      (acc, s) => acc + (s.enemyId === 'cobra' ? 2 : s.enemyId === 'arvore' ? 4 : 3),
      0
    )
    assert.ok(totalPower >= 18 && totalPower <= 22)
    const sum = comp.reduce((acc, s) => acc + s.reward, 0)
    assert.strictEqual(sum, 60)
  })

  it('generateCampaignStages: mesma semente → mesma campanha', () => {
    const a = generateCampaignStages(777)
    const b = generateCampaignStages(777)
    assert.deepStrictEqual(a, b)
  })

  it('generateCampaignStages: sementes diferentes → campanhas diferentes (geralmente)', () => {
    const a = generateCampaignStages(1)
    const b = generateCampaignStages(2)
    let different = false
    for (const stageId of [1, 2, 3, 4, 5]) {
      const sa = JSON.stringify(a[String(stageId)])
      const sb = JSON.stringify(b[String(stageId)])
      if (sa !== sb) different = true
    }
    assert.ok(different, 'sementes diferentes devem gerar campanhas diferentes')
  })

  it('generateCampaignStages: 5 fases com recompensas somando tetos', () => {
    const stages = generateCampaignStages(555)
    const caps = { '1': 30, '2': 40, '3': 50, '4': 60, '5': 0 }
    for (const stageId of [1, 2, 3, 4, 5]) {
      const comp = stages[String(stageId)]
      assert.ok(Array.isArray(comp) && comp.length > 0)
      const sum = comp.reduce((acc, s) => acc + s.reward, 0)
      assert.strictEqual(sum, caps[String(stageId)], `Fase ${stageId}: soma ${sum} !== teto ${caps[String(stageId)]}`)
    }
  })
})
