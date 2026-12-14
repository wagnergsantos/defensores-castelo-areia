// Defensores do Castelo de Areia — Simulador de campanha com variação aleatória.
// Rode 6 campanhas diferentes (estrategias de PREP e sementes de inimigo variadas).
// Executar: node scripts/simular-campanha-aleatorio.mjs

import { runBattleToEnd } from '../src/core/sim.js'
import { FIXED_STAGE_COMPOSITIONS, STAGE_META, MAX_STAGE } from '../src/data/stages.js'
import {
  mulberry32,
  listAllStageCompositions,
  distributeStageRewards,
  generateCampaignStages,
} from '../src/core/stageGenerator.js'
import { applyPostBattleOutcome } from '../src/core/economy.js'
import { moveOrMergeOrSwap, findBuyCell, getMergeableCells } from '../src/core/board.js'
import { findMergeResult } from '../src/data/recipes.js'
import { BUY_COST, INITIAL_SHELLS, DEFEAT_FLOOR_SHELLS, getUnitInvestedCost } from '../src/data/units.js'
import { formatBattleLine } from './battle-logger.mjs'

const STAGES = Array.from({ length: MAX_STAGE }, (_, i) => i + 1)
const FAMILIES = ['siri', 'gaivota', 'polvo']
const CAMPANHAS = 6

// ---------- PRNG simples para ter semente reproduzível ----------
function rng(seed) {
  return mulberry32(seed)
}

// ---------- Estratégia de PREP aleatória ----------

// Decide se compra ou não nesta rodada, com qual família e se para cedo.
function preparAleatorio(rng, state) {
  let famIdx = Math.floor(rng() * FAMILIES.length)

  while (state.shells >= BUY_COST && state.board.length < 12) {
    // 20% de chance de parar de comprar antes do orçamento acabar (sobra dinheiro)
    if (rng() < 0.2) break

    const cell = findBuyCell(state.board, FAMILIES[famIdx])
    if (cell === -1) break

    // Às vezes compra nível 2 direto se tiver grana (simulando ter comprado Nv1 antes e mesclado)
    // Mas para simplificar, compramos Nv1 e mesclamos depois.
    state.shells -= BUY_COST
    state.board.push({ cell, familyId: FAMILIES[famIdx], level: 1 })
    famIdx = (famIdx + 1) % FAMILIES.length
  }

  // 40% de chance de NÃO mesclar (deixa unidades fracas no board)
  if (rng() < 0.4) return

  // Mescla tudo que for possível
  let mudou = true
  while (mudou) {
    mudou = false
    for (let i = 0; i < state.board.length; i += 1) {
      const u = state.board[i]
      if (u.level >= 3) continue

      const alvos = getMergeableCells(state.board, u.cell)
      if (alvos.length === 0) continue

      const res = moveOrMergeOrSwap(state.board, u.cell, alvos[0])
      if (res.action === 'MERGE') {
        state.board = res.board
        mudou = true
        break
      }
    }
  }
}

// ---------- Escolhe composição da fase ----------

function obterComposicao(stageId, rng, useGenerator) {
  if (useGenerator) {
    // Gera composições aleatórias via stageGenerator com a semente da campanha
    const seed = Math.floor(rng() * 1000000)
    const composed = generateCampaignStages(seed, false)
    return composed[String(stageId)] || FIXED_STAGE_COMPOSITIONS[String(stageId)]
  }
  return FIXED_STAGE_COMPOSITIONS[String(stageId)]
}

// ---------- Simula uma campanha completa ----------

function simularCampanha(idCampanha, rng, useGenerator) {
  let state = {
    mode: 'PREP',
    unlockedStage: 1,
    board: [],
    shells: INITIAL_SHELLS,
    paidKills: [],
    stageCompositions: JSON.parse(JSON.stringify(FIXED_STAGE_COMPOSITIONS)),
  }

  const resultados = []

  for (const stageId of STAGES) {
    if (stageId > state.unlockedStage) break

    // PREP aleatório
    preparAleatorio(rng, state)

    const composition = obterComposicao(stageId, rng, useGenerator)

    // BATTLE
    const shellsBeforeBattle = state.shells

    const { state: battleState, events } = runBattleToEnd(
      state.board,
      stageId,
      composition
    )

    const outcome = battleState.outcome
    const killedSlotIds = battleState.killedSlotIds

    // Conta aliados vivos ao fim da batalha
    const alliesAlive = battleState.entities.filter(
      (e) => e.team === 'ally' && e.alive
    ).length

    // Log no estilo matchLog.js: [DCA LOG] [#n] F1 | Conchas: ... | Time(...) | ...
    const endEvent = events.find((e) => e.type === 'BATTLE_END')
    console.info(
      '[DCA LOG] ' +
        formatBattleLine({
          index: resultados.length + 1,
          stageId,
          shellsBefore: shellsBeforeBattle,
          shellsAfter: state.shells,
          board: state.board,
          composition,
          outcome,
          elapsedMs: endEvent ? endEvent.elapsedMs : null,
          alliesAlive,
          unitCount: state.board.length,
        })
    )

    // Recompensas de abates inéditos
    for (const slotId of killedSlotIds) {
      const slot = composition.find((s) => s.slotId === slotId)
      if (slot && !state.paidKills.includes(slotId)) {
        state.shells += slot.reward
        state.paidKills.push(slotId)
      }
    }

    state = applyPostBattleOutcome(state, outcome)

    resultados.push({
      stageId,
      outcome,
      elapsedMs: endEvent ? endEvent.elapsedMs : null,
      shells: state.shells,
      unidades: state.board.length,
    })

    if (outcome === 'LOSS') break
  }

  const vitorias = resultados.filter((r) => r.outcome === 'WIN').length
  const completo = resultados.some((r) => r.outcome === 'WIN' && r.stageId === MAX_STAGE)
  const ultimo = resultados[resultados.length - 1]

  return {
    id: idCampanha,
    completou: completo,
    fasesDisputadas: resultados.length,
    vitorias,
    derrotas: resultados.length - vitorias,
    ultimaFase: ultimo ? ultimo.stageId : 0,
    ultimaFaseResultado: ultimo ? ultimo.outcome : null,
    conchasFinais: state.shells,
    tempoMedio:
      resultados.length > 0
        ? resultados.reduce((acc, r) => acc + (r.elapsedMs || 0), 0) /
          resultados.length
        : 0,
    detalhes: resultados,
  }
}

async function main() {
  console.log(
    `=== Defensores do Castelo de Areia — ${CAMPANHAS} Campanhas Aleatórias ===\n`
  )

  const relatorios = []

  for (let i = 1; i <= CAMPANHAS; i += 1) {
    // Semente diferente por campanha → inimigos e PREP diferentes
    const campanhaRng = rng(Date.now() % 1000000 + i * 7919)
    const useGenerator = i % 2 === 0 // campanhas pares usam stageGenerator aleatório

    const rel = simularCampanha(i, campanhaRng, useGenerator)
    relatorios.push(rel)

    console.log(
      `Campanha ${i} | ${rel.completou ? 'CAMPEÃO' : 'INCOMPLETA'} | ` +
        `Fases: ${rel.fasesDisputadas}/${MAX_STAGE} | Vitórias: ${rel.vitorias}/${rel.fasesDisputadas} | ` +
        `Última: F${rel.ultimaFase} (${rel.ultimaFaseResultado}) | ` +
        `Conchas finais: ${rel.conchasFinais} | Tempo médio: ${rel.tempoMedio.toFixed(0)}ms | ` +
        `Inimigos gerados: ${useGenerator ? 'sim' : 'fixo'}`
    )

    for (const d of rel.detalhes) {
      console.log(
        `   F${d.stageId}: ${d.outcome} | ${d.elapsedMs}ms | unidades: ${d.unidades} | conchas: ${d.shells}`
      )
    }
    console.log('')
  }

  // Resumo agregado
  const campeoes = relatorios.filter((r) => r.completou).length
  const mediaFases =
    relatorios.reduce((acc, r) => acc + r.fasesDisputadas, 0) / relatorios.length
  const mediaConchas =
    relatorios.reduce((acc, r) => acc + r.conchasFinais, 0) / relatorios.length
  const mediaTempo =
    relatorios.reduce((acc, r) => acc + r.tempoMedio, 0) / relatorios.length

  console.log('=== Resumo Agregado ===')
  console.log(
    `Campanhas: ${CAMPANHAS} | Campeões: ${campeoes}/${CAMPANHAS} | ` +
      `Fases médias disputadas: ${mediaFases.toFixed(1)}/5 | ` +
      `Conchas médias finais: ${mediaConchas.toFixed(0)} | ` +
      `Tempo médio por batalha: ${mediaTempo.toFixed(0)}ms`
  )

  if (campeoes === 0) {
    console.log('\nNenhuma campanha completou a Fase 5.')
  } else if (campeoes === CAMPANHAS) {
    console.log('\nTodas as campanhas completaram a Fase 5!')
  } else {
    console.log(`\n${campeoes} de ${CAMPANHAS} campanhas completaram a Fase 5.`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
