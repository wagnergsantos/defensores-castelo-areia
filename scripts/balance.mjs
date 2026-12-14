// Defensores do Castelo de Areia — Runner CLI de balanceamento (Etapa 1 + Etapa 2).
// Importa sim.js, units.js, stages.js, board.js (Economy) e, na Etapa 2, stageGenerator.js.
// Simula 100 formações distintas por fase dentro do orçamento esperado e reporta taxas de vitória,
// durações, timeouts e calibração do Javali Colossal.
// Executar: node scripts/balance.mjs

import { runBattleToEnd } from '../src/core/sim.js'
import { FIXED_STAGE_COMPOSITIONS, STAGE_META } from '../src/data/stages.js'
import {
  mulberry32,
  listAllStageCompositions,
  distributeStageRewards,
} from '../src/core/stageGenerator.js'

const STAGES = [1, 2, 3, 4, 5]
const EXPECTED_BUDGET = { 1: 40, 2: 70, 3: 110, 4: 160, 5: 220 }
const FORMATIONS_PER_STAGE = 100
const WIN_TARGETS = { 1: { min: 0.8 }, 2: { min: 0.6, max: 0.8 }, 3: { min: 0.55, max: 0.75 }, 4: { min: 0.5, max: 0.7 }, 5: { min: 0.4, max: 0.6 } }

const FAMILIES = ['siri', 'gaivota', 'polvo']
const LEVELS = [1, 2, 3]

function randomFormation(rng, budget) {
  const board = []
  let spent = 0
  const cells = []
  for (let cell = 0; cell < 12; cell += 1) cells.push(cell)
  // Embaralhar células para variar posições reais no tabuleiro
  for (let i = cells.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[cells[i], cells[j]] = [cells[j], cells[i]]
  }

  for (const cell of cells) {
    const remaining = budget - spent
    if (remaining < 10) break
    const affordableLevels = LEVELS.filter((lvl) => [10, 20, 40][lvl - 1] <= remaining)
    if (affordableLevels.length === 0) break

    const family = FAMILIES[Math.floor(rng() * FAMILIES.length)]
    const level = affordableLevels[Math.floor(rng() * affordableLevels.length)]
    const cost = [10, 20, 40][level - 1]
    board.push({ cell, familyId: family, level })
    spent += cost
  }
  return board
}

function summarize(events, label) {
  const durations = []
  let wins = 0
  let losses = 0
  let timeouts = 0
  let maxElapsed = 0
  let minElapsed = Infinity

  for (const ev of events) {
    if (ev.type === 'BATTLE_END') {
      const elapsed = ev.elapsedMs
      maxElapsed = Math.max(maxElapsed, elapsed)
      minElapsed = Math.min(minElapsed, elapsed)
      if (ev.outcome === 'WIN') wins += 1
      else losses += 1
      if (elapsed >= 45000) timeouts += 1
    }
  }

  const total = wins + losses
  const winRate = total > 0 ? wins / total : 0
  return { label, wins, losses, total, winRate, maxElapsed, minElapsed, timeouts, events: events.length }
}

async function main() {
  const rng = mulberry32(20261214)
  console.log('=== Defensores do Castelo de Areia — Balance Runner ===\n')
  console.log(`Formações por fase: ${FORMATIONS_PER_STAGE}`)
  console.log(`Orçamentos esperados: ${JSON.stringify(EXPECTED_BUDGET)}\n`)

  let allOk = true

  for (const stageId of STAGES) {
    const budget = EXPECTED_BUDGET[stageId]
    const formationResults = []

    for (let i = 0; i < FORMATIONS_PER_STAGE; i += 1) {
      const board = randomFormation(rng, budget)
      const { state, events } = runBattleToEnd(board, stageId, FIXED_STAGE_COMPOSITIONS[String(stageId)])
      formationResults.push({ state, events, board })
    }

    const summary = summarize(formationResults.flatMap((f) => f.events), `Fase ${stageId}`)
    const target = WIN_TARGETS[stageId]
    let status = 'OK'
    if (target.min !== undefined && summary.winRate < target.min) status = 'WIN_RATE_BAIXO'
    if (target.max !== undefined && summary.winRate > target.max) status = 'WIN_RATE_ALTO'
    if (summary.timeouts > 0) status = 'TIMEOUT_DETECTADO'

    if (status !== 'OK') allOk = false

    console.log(
      `Fase ${stageId} (orçamento ${budget}): ` +
        `vitórias=${summary.wins}/${summary.total} (${(summary.winRate * 100).toFixed(1)}%) ` +
        `tempo min=${summary.minElapsed}ms max=${summary.maxElapsed}ms ` +
        `timeouts=${summary.timeouts} → ${status}`
    )

    // Calibração do Javali Colossal na Fase 5
    if (stageId === 5) {
      const javaliEvents = formationResults.filter((f) => f.state.outcome === 'WIN')
      if (javaliEvents.length > 0) {
        const durations = javaliEvents.map((f) => {
          const end = f.events.find((e) => e.type === 'BATTLE_END')
          return end ? end.elapsedMs : 0
        })
        const medDur = durations.sort((a, b) => a - b)[Math.floor(durations.length / 2)]
        console.log(
          `  Javali Colossal F5 — duração mediana das vitórias: ${medDur}ms (meta 15000-25000ms)` +
            (medDur < 15000 || medDur > 25000 ? ' FORA DA META' : ' dentro da meta')
        )
        if (medDur < 15000 || medDur > 25000) allOk = false
      }
    }
  }

  // Cenário de teto pós-farming na Fase 5 (exército completo Nv3)
  console.log('\n=== Cenário de teto pós-farming (Fase 5, exército completo Nv3) ===')
  const fullBoard = []
  for (let cell = 0; cell < 12; cell += 1) {
    fullBoard.push({ cell, familyId: FAMILIES[cell % 3], level: 3 })
  }
  const { state: ceilingState, events: ceilingEvents } = runBattleToEnd(fullBoard, 5, FIXED_STAGE_COMPOSITIONS['5'])
  const ceilingEnd = ceilingEvents.find((e) => e.type === 'BATTLE_END')
  console.log(
    `Resultado: ${ceilingEnd.outcome}, duração: ${ceilingEnd.elapsedMs}ms, ` +
      `timeouts: ${ceilingEnd.elapsedMs >= 45000 ? 1 : 0}`
  )
  if (ceilingState.outcome === 'LOSS' && ceilingEnd.elapsedMs >= 45000) {
    console.log('  AVISO: timeout no cenário de teto — considerar reduzir HP do Javali')
    allOk = false
  }

  // Avaliação das composições geradas por stageGenerator.js
  console.log('\n=== Composições geradas (stageGenerator.js) ===')
  const SAMPLE_FORMATIONS = 25
  for (const stageId of STAGES) {
    const budget = EXPECTED_BUDGET[stageId]
    const target = WIN_TARGETS[stageId]
    const shellCap = STAGE_META[stageId].shellCap
    const rawComps = listAllStageCompositions(stageId)
    let outliers = 0

    for (const comp of rawComps) {
      const compWithRewards = distributeStageRewards(comp, shellCap)
      const compEvents = []
      for (let i = 0; i < SAMPLE_FORMATIONS; i += 1) {
        const board = randomFormation(rng, budget)
        const { events } = runBattleToEnd(board, stageId, compWithRewards)
        compEvents.push(...events)
      }
      const s = summarize(compEvents, `F${stageId}`)
      const outOfRange =
        (target.min !== undefined && s.winRate < target.min) ||
        (target.max !== undefined && s.winRate > target.max) ||
        s.timeouts > 0
      if (outOfRange) outliers += 1
    }

    console.log(
      `Fase ${stageId}: ${rawComps.length} composições válidas, ` +
        `${outliers} fora da meta (${SAMPLE_FORMATIONS} formações cada)`
    )
  }

  console.log('\n=== Resultado ===')
  console.log(allOk ? 'Balanceamento dentro das metas provisórias.' : 'Ajuste necessário — consulte os avisos acima.')
  process.exit(allOk ? 0 : 1)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
