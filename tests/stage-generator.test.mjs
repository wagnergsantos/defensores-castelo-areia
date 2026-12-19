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
import {
  FIXED_STAGE_COMPOSITIONS,
  FIXED_STAGE_COMPOSITIONS_NO_TATU,
  ENEMY_POWER_RULES,
  STAGE_META,
  MAX_STAGE,
} from '../src/data/stages.js'

const powerOf = (enemyId) => ENEMY_POWER_RULES[enemyId]?.power ?? 0

describe('stageGenerator.js', () => {
  it('Mulberry32 com mesma semente produz mesma sequência', () => {
    const a = mulberry32(42)
    const b = mulberry32(42)
    assert.strictEqual(a(), b())
    assert.strictEqual(a(), b())
  })

  it('listAllStageCompositions F1: poder 2..4', () => {
    const comps = listAllStageCompositions(1)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      assert.ok(totalPower >= 2 && totalPower <= 4)
    }
  })

  it('listAllStageCompositions F2: poder 7-9, obrigatório 1 árvore e 1 cobra', () => {
    const comps = listAllStageCompositions(2)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      assert.ok(totalPower >= 7 && totalPower <= 9, `F2 poder ${totalPower} fora de [7,9]`)
      assert.ok(comp.some((s) => s.enemyId === 'arvore'), 'F2 deve ter 1 árvore')
      assert.ok(comp.some((s) => s.enemyId === 'cobra'), 'F2 deve ter 1 cobra')
    }
  })

  it('listAllStageCompositions F3: poder 14, obrigatório 1 árvore e 1 coruja e sem 2×AR+2×CR', () => {
    const comps = listAllStageCompositions(3)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      assert.strictEqual(totalPower, 14, `F3 poder ${totalPower} !== 14`)
      assert.ok(comp.some((s) => s.enemyId === 'arvore'))
      assert.ok(comp.some((s) => s.enemyId === 'coruja'))
      const arCount = comp.filter((s) => s.enemyId === 'arvore').length
      const crCount = comp.filter((s) => s.enemyId === 'coruja').length
      assert.ok(!(arCount === 2 && crCount === 2), 'F3 não deve gerar outlier 2×AR+2×CR')
    }
  })

  it('listAllStageCompositions F4: poder 24, obrigatórios e minFrontline/arvore/coruja', () => {
    const comps = listAllStageCompositions(4)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const totalPower = comp.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      assert.strictEqual(totalPower, 24, `F4 poder ${totalPower} !== 24`)
      assert.ok(comp.some((s) => s.enemyId === 'arvore'))
      assert.ok(comp.some((s) => s.enemyId === 'tatu'))
      const arvores = comp.filter((s) => s.enemyId === 'arvore').length
      const frontline = comp.filter((s) => s.enemyId === 'arvore' || s.enemyId === 'tatu').length
      const corujas = comp.filter((s) => s.enemyId === 'coruja').length
      assert.ok(frontline >= 4, `F4 frontline ${frontline} < 4`)
      assert.ok(arvores >= 2, `F4 arvores ${arvores} < 2`)
      assert.ok(corujas >= 2, `F4 corujas ${corujas} < 2`)
    }
  })

  it('listAllStageCompositions F5: escolta poder 1..2, Javali fixo (1,1) e paga teto 40', () => {
    const comps = listAllStageCompositions(5)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const javali = comp.find((s) => s.enemyId === 'javali')
      assert.ok(javali, 'F5 deve ter Javali')
      assert.strictEqual(javali.col, 1)
      assert.strictEqual(javali.row, 1)

      const escolta = comp.filter((s) => s.enemyId !== 'javali')
      const escoltaPower = escolta.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      assert.ok(escoltaPower >= 1 && escoltaPower <= 2)

      const withRew = distributeStageRewards(comp, STAGE_META[5].shellCap)
      assert.strictEqual(withRew.reduce((acc, s) => acc + s.reward, 0), 40)
      assert.ok(withRew.find((s) => s.enemyId === 'javali').reward > 0)
    }
  })

  it('listAllStageCompositions F10: escolta poder 13-15, frontline >= 2, Javali Rei fixo (1,1) fora da soma', () => {
    const comps = listAllStageCompositions(10)
    assert.ok(comps.length >= 1)
    for (const comp of comps) {
      const boss = comp.find((s) => s.enemyId === 'javali_rei')
      assert.ok(boss, 'F10 deve ter Javali Rei')
      assert.strictEqual(boss.col, 1)
      assert.strictEqual(boss.row, 1)
      assert.strictEqual(boss.reward, 0)

      const escolta = comp.filter((s) => s.enemyId !== 'javali_rei')
      const escoltaPower = escolta.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
      const frontline = escolta.filter((s) => s.enemyId === 'arvore' || s.enemyId === 'tatu').length
      assert.ok(escoltaPower >= 13 && escoltaPower <= 15, `F10 escolta poder ${escoltaPower} fora de [13,15]`)
      assert.ok(frontline >= 2, `F10 escolta frontline ${frontline} < 2`)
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
    // Árvore (poder 4) deve receber mais que cada cobra (poder 1)
    const arvore = result.find((e) => e.enemyId === 'arvore')
    const cobra = result.find((e) => e.enemyId === 'cobra')
    assert.ok(arvore.reward >= cobra.reward)
  })

  it('distributeStageRewards shellCap 0 → todos reward 0', () => {
    const enemies = [{ enemyId: 'javali', col: 1, row: 1 }]
    const result = distributeStageRewards(enemies, 0)
    assert.strictEqual(result[0].reward, 0)
  })

  it('isValidStageComposition: todas as composições fixas (1..10) são válidas', () => {
    for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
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

  it('isValidStageComposition: F4 sem tatu (corte de contingência) — faixa [18..20]', () => {
    const comp = FIXED_STAGE_COMPOSITIONS_NO_TATU[4]
    assert.ok(comp)
    const totalPower = comp.reduce((acc, s) => acc + powerOf(s.enemyId), 0)
    assert.ok(totalPower >= 18 && totalPower <= 20)
    const sum = comp.reduce((acc, s) => acc + s.reward, 0)
    assert.strictEqual(sum, 60)
    assert.strictEqual(isValidStageComposition(4, comp, true), true)
  })

  it('isValidStageComposition: rejeita F4 se violar minByEnemy (apenas 1 coruja)', () => {
    const onlyOneOwl = distributeStageRewards(
      [
        { slotId: 'a1', enemyId: 'arvore', col: 0, row: 2 },
        { slotId: 'a2', enemyId: 'arvore', col: 1, row: 2 },
        { slotId: 'a3', enemyId: 'arvore', col: 2, row: 2 },
        { slotId: 't1', enemyId: 'tatu', col: 3, row: 2 },
        { slotId: 't2', enemyId: 'tatu', col: 0, row: 1 },
        { slotId: 'o1', enemyId: 'coruja', col: 0, row: 0 },
      ],
      60
    )
    assert.strictEqual(isValidStageComposition(4, onlyOneOwl), false)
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
    for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
      const sa = JSON.stringify(a[String(stageId)])
      const sb = JSON.stringify(b[String(stageId)])
      if (sa !== sb) different = true
    }
    assert.ok(different, 'sementes diferentes devem gerar campanhas diferentes')
  })

  it(`generateCampaignStages: ${MAX_STAGE} fases (Dia + Noite) válidas com recompensas somando tetos`, () => {
    const stages = generateCampaignStages(555)
    for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
      const cap = STAGE_META[stageId].shellCap
      const comp = stages[String(stageId)]
      assert.ok(Array.isArray(comp) && comp.length > 0)
      assert.ok(isValidStageComposition(stageId, comp), `Fase ${stageId} deve ser válida`)
      const sum = comp.reduce((acc, s) => acc + s.reward, 0)
      assert.strictEqual(sum, cap, `Fase ${stageId}: soma ${sum} !== teto ${cap}`)
    }
    assert.strictEqual(STAGE_META[10].shellCap, 60)
    assert.strictEqual(STAGE_META[20].shellCap, 0)
  })
})
