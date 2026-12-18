// Defensores do Castelo de Areia — Runner CLI de balanceamento (Etapa 1 + Etapa 2).
// Importa sim.js, units.js, stages.js, board.js (Economy) e, na Etapa 2, stageGenerator.js.
// Simula 100 formações distintas por fase dentro do orçamento esperado e reporta taxas de vitória,
// durações, timeouts e calibração do Javali Colossal.
// Executar: node scripts/balance.mjs

import { runBattleToEnd } from '../src/core/sim.js'
import { FIXED_STAGE_COMPOSITIONS, STAGE_META, MAX_STAGE } from '../src/data/stages.js'
import {
  mulberry32,
  listAllStageCompositions,
  distributeStageRewards,
} from '../src/core/stageGenerator.js'

const STAGES = Array.from({ length: MAX_STAGE }, (_, i) => i + 1)
const WIN_TARGETS = {
  1: { min: 0.8 },
  2: { min: 0.6, max: 0.85 },
  3: { min: 0.55, max: 0.8 },
  4: { min: 0.5, max: 0.75 },
  5: { min: 0.4, max: 0.65 },
  6: { min: 0.5, max: 0.75 },
  7: { min: 0.45, max: 0.7 },
  8: { min: 0.45, max: 0.7 },
  9: { min: 0.4, max: 0.65 },
  10: { min: 0.25, max: 0.5 },
}

const FORMATIONS_PER_STAGE = 100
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

  // Em orçamentos altos (260..400c), evoluir unidades aleatórias com o saldo restante
  let guard = 0
  while (budget - spent >= 10 && guard < 60) {
    guard += 1
    const rem = budget - spent
    const upgradable = board.filter((u) => (u.level === 1 && rem >= 10) || (u.level === 2 && rem >= 20))
    if (upgradable.length === 0) break
    const pick = upgradable[Math.floor(rng() * upgradable.length)]
    pick.level += 1
    spent += pick.level === 2 ? 10 : 20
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
  const budgets = Object.fromEntries(STAGES.map((s) => [s, STAGE_META[s].expectedBudget]))
  console.log(`Orçamentos esperados: ${JSON.stringify(budgets)}\n`)

  let allOk = true
  const boardsByStage = {}

  for (const stageId of STAGES) {
    const budget = STAGE_META[stageId].expectedBudget
    const formationResults = []
    const stageBoards = []

    for (let i = 0; i < FORMATIONS_PER_STAGE; i += 1) {
      const board = randomFormation(rng, budget)
      stageBoards.push(board)
      const { state, events } = runBattleToEnd(board, stageId, FIXED_STAGE_COMPOSITIONS[String(stageId)])
      formationResults.push({ state, events, board })
    }
    boardsByStage[stageId] = stageBoards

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

    // Calibração dos chefes (F5 Javali Colossal e F10 Javali Rei)
    if (stageId === 5 || stageId === 10) {
      const bossWins = formationResults.filter((f) => f.state.outcome === 'WIN')
      if (bossWins.length > 0) {
        const durations = bossWins.map((f) => {
          const end = f.events.find((e) => e.type === 'BATTLE_END')
          return end ? end.elapsedMs : 0
        })
        const medDur = durations.sort((a, b) => a - b)[Math.floor(durations.length / 2)]
        const bossLabel = stageId === 5 ? 'Javali Colossal F5' : 'Javali Rei F10'
        console.log(
          `  ${bossLabel} — duração mediana das vitórias: ${medDur}ms (meta 15000-25000ms)` +
            (medDur < 15000 || medDur > 25000 ? ' FORA DA META' : ' dentro da meta')
        )
        if (medDur < 15000 || medDur > 25000) allOk = false
      }
    }
  }

  // Cenário de teto na Fase 10 (10×Nv3 alcançável sem banco + 12×Nv3 máximo)
  console.log('\n=== Cenário de teto (Fase 10, 10×Nv3 e 12×Nv3) ===')
  const board10Nv3 = [
    { cell: 0, familyId: 'siri', level: 3 },
    { cell: 1, familyId: 'siri', level: 3 },
    { cell: 2, familyId: 'siri', level: 3 },
    { cell: 3, familyId: 'siri', level: 3 },
    { cell: 4, familyId: 'gaivota', level: 3 },
    { cell: 5, familyId: 'gaivota', level: 3 },
    { cell: 6, familyId: 'gaivota', level: 3 },
    { cell: 8, familyId: 'polvo', level: 3 },
    { cell: 9, familyId: 'polvo', level: 3 },
    { cell: 10, familyId: 'polvo', level: 3 },
  ]
  const { state: c10State, events: c10Events } = runBattleToEnd(board10Nv3, 10, FIXED_STAGE_COMPOSITIONS['10'])
  const c10End = c10Events.find((e) => e.type === 'BATTLE_END')
  console.log(
    `10×Nv3 (400c): ${c10End.outcome}, duração: ${c10End.elapsedMs}ms, timeouts: ${c10End.elapsedMs >= 45000 ? 1 : 0}`
  )
  if (c10State.outcome === 'LOSS' || c10End.elapsedMs >= 45000) {
    console.log('  AVISO: 10×Nv3 falhou ou deu timeout na F10')
    allOk = false
  }

  const fullBoard = []
  for (let cell = 0; cell < 12; cell += 1) {
    fullBoard.push({ cell, familyId: FAMILIES[cell % 3], level: 3 })
  }
  const { state: ceilingState, events: ceilingEvents } = runBattleToEnd(fullBoard, 10, FIXED_STAGE_COMPOSITIONS['10'])
  const ceilingEnd = ceilingEvents.find((e) => e.type === 'BATTLE_END')
  console.log(
    `12×Nv3 (480c): ${ceilingEnd.outcome}, duração: ${ceilingEnd.elapsedMs}ms, timeouts: ${ceilingEnd.elapsedMs >= 45000 ? 1 : 0}`
  )
  if (ceilingState.outcome === 'LOSS' && ceilingEnd.elapsedMs >= 45000) {
    console.log('  AVISO: timeout no cenário de teto — considerar reduzir HP do Javali Rei')
    allOk = false
  }

  // Avaliação das composições geradas por stageGenerator.js
  console.log('\n=== Composições geradas (stageGenerator.js) ===')
  for (const stageId of STAGES) {
    const stageBoards = boardsByStage[stageId]
    const target = WIN_TARGETS[stageId]
    const shellCap = STAGE_META[stageId].shellCap
    const rawComps = listAllStageCompositions(stageId)
    let outliers = 0

    for (const comp of rawComps) {
      const compWithRewards = distributeStageRewards(comp, shellCap)
      const compEvents = []
      for (const board of stageBoards) {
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

    if (outliers > 0) allOk = false

    console.log(
      `Fase ${stageId}: ${rawComps.length} composições válidas, ` +
        `${outliers} fora da meta (${FORMATIONS_PER_STAGE} formações cada)`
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
