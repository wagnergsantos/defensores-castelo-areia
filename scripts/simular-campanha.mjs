// Defensores do Castelo de Areia — Simulador de campanha encadeada com retries.
// Testa dificuldade real de F1..F5: economia acumulada, paidKills, piso de 10c,
// retries até N tentativas/fase, seed fixa e perfis de bot.
// Executar: node scripts/simular-campanha.mjs [--seed 42] [--campaigns 100] [--profile casual|aleatorio|focado|todos] [--verbose]

import { runBattleToEnd } from '../src/core/sim.js'
import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE, paidKillKey } from '../src/data/stages.js'
import { generateCampaignStages } from '../src/core/stageGenerator.js'
import { applyPostBattleOutcome, applySell } from '../src/core/economy.js'
import { moveOrMergeOrSwap, findBuyCell, getMergeableCells } from '../src/core/board.js'
import { formatBattleLine } from './battle-logger.mjs'
import { BUY_COST, INITIAL_SHELLS, getUnitInvestedCost, maxTierForWorld, worldOfStage } from '../src/data/units.js'

const STAGES = Array.from({ length: MAX_STAGE }, (_, i) => i + 1)
const MAX_RETRIES_PER_STAGE = 5
const DEFAULT_SEED = 42
const DEFAULT_CAMPAIGNS = 100
const FAMILIES = ['siri', 'gaivota', 'polvo']
const MAX_BOARD_UNITS = 12

let VERBOSE = false

// ---------- Perfis de bot ----------
const PROFILES = {
  casual: {
    label: 'casual',
    buyChanceStop: 0.0,       // nunca para antes de gastar tudo
    skipMergeChance: 0.0,     // sempre funde
    familyRoundRobin: true,   // ciclo siri → gaivota → polvo, início sorteado por campanha
    favoritePool: null,
  },
  aleatorio: {
    label: 'aleatorio',
    buyChanceStop: 0.15,      // 15% de parar a cada compra (sobra dinheiro)
    skipMergeChance: 0.25,    // 25% de não fundir
    familyRoundRobin: false,  // sorteia família livremente
    favoritePool: null,
  },
  focado: {
    label: 'focado',
    buyChanceStop: 0.05,      // quase nunca para
    skipMergeChance: 0.0,     // sempre funde
    familyRoundRobin: false,
    mergeOnlyWhenFull: false,
    // Dupla favorita sorteada por campanha
    favoritePool: [
      ['siri', 'gaivota'],
      ['siri', 'polvo'],
      ['gaivota', 'polvo'],
    ],
  },
  espaco: {
    label: 'espaco',
    buyChanceStop: 0.0,
    skipMergeChance: 0.0,
    familyRoundRobin: true,
    mergeOnlyWhenFull: true,  // só funde quando tabuleiro enche (12/12) e há saldo
    favoritePool: null,
  },
}

// ---------- PRNG reproduzível ----------
function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5) | 0
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// ---------- Estado inicial da campanha ----------
function estadoInicial(useGenerated, seed) {
  const stageCompositions = useGenerated
    ? generateCampaignStages(seed, false)
    : JSON.parse(JSON.stringify(FIXED_STAGE_COMPOSITIONS))

  return {
    mode: 'PREP',
    unlockedStage: 1,
    board: [],
    shells: INITIAL_SHELLS,
    paidKills: [],
    stageCompositions,
  }
}

// ---------- Bot (persistente durante a campanha) ----------
function criarBot(profile, rng) {
  const favoritas = profile.favoritePool
    ? profile.favoritePool[Math.floor(rng() * profile.favoritePool.length)]
    : null
  // Ordem do round-robin embaralhada por campanha (Fisher-Yates)
  const ordem = FAMILIES.slice()
  for (let i = ordem.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[ordem[i], ordem[j]] = [ordem[j], ordem[i]]
  }
  return { profile, ordem, famIdx: 0, favoritas }
}

function pickBestChainFamily(board, world) {
  const maxTier = maxTierForWorld(world)
  let best = FAMILIES[0]
  let bestScore = -1
  for (const fam of FAMILIES) {
    if (findBuyCell(board, fam) === -1) continue
    let chain = 0
    let tier = 1
    while (tier < maxTier && board.some((u) => u.familyId === fam && u.tier === tier)) {
      chain += 1
      tier += 1
    }
    if (chain > bestScore) {
      bestScore = chain
      best = fam
    }
  }
  return bestScore > 0 ? best : null
}

function escolherFamilia(bot, rng, board = [], world = 'dia') {
  if (board.length >= MAX_BOARD_UNITS - 2 && !bot.profile.favoritePool) {
    const chainFam = pickBestChainFamily(board, world)
    if (chainFam) return chainFam
  }
  if (bot.profile.familyRoundRobin) {
    const family = bot.ordem[bot.famIdx]
    bot.famIdx = (bot.famIdx + 1) % bot.ordem.length
    return family
  }
  const pool = bot.favoritas ?? FAMILIES
  return pool[Math.floor(rng() * pool.length)]
}

// ---------- PREP do bot ----------
// Ciclo comprar → fundir até não haver mais compra possível ou o perfil decidir parar.
function prepararBot(state, bot, rng) {
  const { profile } = bot
  const fundir = rng() >= profile.skipMergeChance
  const world = worldOfStage(state.unlockedStage)
  const maxTier = maxTierForWorld(world)
  let sellsThisPrep = 0
  let preferredBuyFamily = null

  while (true) {
    let parouPorEscolha = false

    while (state.shells >= BUY_COST && state.board.length < MAX_BOARD_UNITS) {
      // Só pode desistir de comprar depois de ter ao menos 1 unidade
      if (state.board.length > 0 && rng() < profile.buyChanceStop) {
        parouPorEscolha = true
        break
      }

      let family = null
      if (preferredBuyFamily && findBuyCell(state.board, preferredBuyFamily) !== -1) {
        family = preferredBuyFamily
        preferredBuyFamily = null
      } else {
        family = escolherFamilia(bot, rng, state.board, world)
      }
      const cell = findBuyCell(state.board, family)
      if (cell === -1) break

      state.shells -= BUY_COST
      state.board.push({ cell, familyId: family, tier: 1 })
    }

    if (fundir) {
      const podeFundirAgora = profile.mergeOnlyWhenFull
        ? state.board.length >= MAX_BOARD_UNITS && state.shells >= BUY_COST
        : true
      if (podeFundirAgora) {
        const antes = state.board.length
        mesclarTudoPossivel(state, world, profile.mergeOnlyWhenFull)
        if (state.board.length < antes && state.shells >= BUY_COST && !parouPorEscolha) {
          continue
        }
      }
    }

    // Anti-deadlock: tabuleiro 12/12 lotado sem pares fundíveis, mas ainda há conchas
    if (
      state.board.length >= MAX_BOARD_UNITS &&
      state.shells >= BUY_COST &&
      sellsThisPrep < 4
    ) {
      const nonMax = state.board
        .filter((u) => (u.tier ?? 1) < maxTier)
        .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1))
      if (nonMax.length >= 2) {
        const victim = nonMax[0]
        const remainingBoard = state.board.filter((u) => u.cell !== victim.cell)
        const chainPartnerFam = pickBestChainFamily(remainingBoard, world)
        const partner = nonMax.find((u) => u.cell !== victim.cell && (u.tier ?? 1) === 1)
        const sold = applySell(state, victim.cell)
        if (sold.ok) {
          state.board = sold.state.board
          state.shells = sold.state.shells
          sellsThisPrep += 1
          if (chainPartnerFam) {
            preferredBuyFamily = chainPartnerFam
          } else if (partner) {
            preferredBuyFamily = partner.familyId
          } else if (state.shells >= BUY_COST * 3 && sellsThisPrep < 4) {
            // Sem nenhum T1 no grid: vender mais 1 menor de outra família para abrir 2 vagas e fechar 1+1->2+...
            const targetFam = FAMILIES.find((f) => state.board.some((u) => u.familyId === f && u.tier < maxTier))
            const secondVictim = state.board
              .filter((u) => (u.tier ?? 1) < maxTier && (u.familyId !== targetFam || u.tier === 1))
              .sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1))[0]
            if (secondVictim) {
              const sold2 = applySell(state, secondVictim.cell)
              if (sold2.ok) {
                state.board = sold2.state.board
                state.shells = sold2.state.shells
                sellsThisPrep += 1
                if (targetFam) preferredBuyFamily = targetFam
              }
            }
          }
          continue
        }
      }
    }

    break
  }

  return state.board.length >= MAX_BOARD_UNITS && state.shells >= BUY_COST
}

function mesclarTudoPossivel(state, world, mergeLeastOnly = false) {
  let mudou = true
  const maxTier = maxTierForWorld(world)
  while (mudou) {
    mudou = false
    const list = mergeLeastOnly
      ? [...state.board].sort((a, b) => (a.tier ?? 1) - (b.tier ?? 1))
      : state.board
    for (let i = 0; i < list.length; i += 1) {
      const u = list[i]
      const tier = u.tier ?? 1
      if (tier >= maxTier) continue

      const alvos = getMergeableCells(state.board, u.cell, { world })
      if (alvos.length === 0) continue

      const res = moveOrMergeOrSwap(state.board, u.cell, alvos[0], { world })
      if (res.action === 'MERGE') {
        state.board = res.board
        if (mergeLeastOnly) return
        mudou = true
        break
      }
    }
  }
}

// ---------- Simula uma campanha completa ----------
function simularCampanha(id, profile, rng, useGenerated) {
  const seedCampaign = Math.floor(rng() * 1000000)
  let state = estadoInicial(useGenerated, seedCampaign)
  const bot = criarBot(profile, rng)

  const resultados = [] // uma entrada por batalha travada

  for (const stageId of STAGES) {
    if (stageId > state.unlockedStage) break

    let venceuFase = false
    let tentativasFase = 0

    while (tentativasFase < MAX_RETRIES_PER_STAGE && !venceuFase) {
      tentativasFase += 1

      // PREP com as conchas atuais (piso de 10c já aplicado em derrotas prévias)
      const deadlocked = prepararBot(state, bot, rng)
      const boardCost = state.board.reduce((acc, u) => acc + getUnitInvestedCost(u.tier ?? 1), 0)
      const maxTierInBoard = state.board.reduce((acc, u) => Math.max(acc, u.tier ?? 1), 0)

      // Salvaguarda: só ocorre se não houver conchas para a 1ª compra.
      // elapsedMs null → não entra nas métricas de duração.
      if (state.board.length === 0) {
        const composition = state.stageCompositions[String(stageId)]
        const shellsBefore = state.shells

        state = applyPostBattleOutcome(state, 'LOSS')

        resultados.push({
          stageId,
          tentativa: tentativasFase,
          outcome: 'LOSS',
          shellsBefore,
          shellsAfter: state.shells,
          board: [],
          composition,
          alliesAlive: 0,
          elapsedMs: null,
          boardVazio: true,
        })
        continue
      }

      const composition = state.stageCompositions[String(stageId)]
      const shellsBefore = state.shells

      // BATTLE
      const { state: battleState, events } = runBattleToEnd(
        state.board,
        stageId,
        composition
      )

      const outcome = battleState.outcome
      const killedSlotIds = battleState.killedSlotIds

      // Conta aliados vivos
      const alliesAlive = battleState.entities.filter(
        (e) => e.team === 'ally' && e.alive
      ).length

      const endEvent = events.find((e) => e.type === 'BATTLE_END')
      const elapsedMs = endEvent ? endEvent.elapsedMs : null

      // Recompensas de abates inéditos (igual finishBattle faz no store)
      for (const slotId of killedSlotIds) {
        const slot = composition.find((s) => s.slotId === slotId)
        const key = paidKillKey(stageId, slotId)
        if (slot && !state.paidKills.includes(key)) {
          state.shells += slot.reward
          state.paidKills.push(key)
        }
      }

      // Aplica pós-batalha: WIN desbloqueia próxima fase; LOSS aplica piso 10c
      state = applyPostBattleOutcome(state, outcome)

      // LOG depois de applyPostBattleOutcome → shellsAfter correto
      if (VERBOSE) {
        console.info(
          '[DCA LOG] ' +
            formatBattleLine({
              index: resultados.length + 1,
              stageId,
              shellsBefore,
              shellsAfter: state.shells,
              board: state.board,
              composition,
              outcome,
              elapsedMs,
              alliesAlive,
              unitCount: state.board.length,
            })
        )
      }

      resultados.push({
        stageId,
        tentativa: tentativasFase,
        outcome,
        shellsBefore,
        shellsAfter: state.shells,
        board: state.board.map((u) => ({ ...u })), // snapshot: o board segue mutando no PREP seguinte
        boardCost,
        maxTierInBoard,
        deadlocked,
        composition,
        alliesAlive,
        elapsedMs,
        boardVazio: false,
      })

      if (outcome === 'WIN') {
        venceuFase = true
        break
      }
      // LOSS: tenta de novo na mesma fase se houver tentativas restantes
      // state.board permanece intacto (não mexemos nele durante a batalha)
    }

    if (!venceuFase) break // esgotou retries, campanha acaba aqui
  }

  const completo = resultados.some(
    (r) => r.outcome === 'WIN' && r.stageId === MAX_STAGE
  )
  return {
    id,
    completo,
    resultados,
    profile: profile.label,
    favoritas: bot.favoritas ? bot.favoritas.join('+') : null,
    useGenerated,
  }
}

// ---------- Estatísticas agregadas ----------
function agregarPorFase(campanhas) {
  const stats = {}
  for (const stageId of STAGES) {
    stats[stageId] = {
      campanhasQueChegaram: 0,
      tentativasTotal: 0,
      vitoriasPrimeiraTentativa: 0,
      vitoriasTotal: 0,
      derrotasTotal: 0,
      tentativasAteVencer: [], // quantas tentativas cada campanha precisou para vencer a fase
      duracoes: [],
      timeouts: 0,
      boardCosts: [],
      boardSizes: [],
      maxTiers: [],
      t6Count: 0,
      deadlocks: 0,
    }
  }

  for (const c of campanhas) {
    // Agrupa resultados por fase, pegando só a batalha vencedora (ou a última se perdeu)
    const porFase = {}
    for (const r of c.resultados) {
      if (!porFase[r.stageId]) porFase[r.stageId] = []
      porFase[r.stageId].push(r)
    }

    for (const stageId of STAGES) {
      const batalhas = porFase[String(stageId)]
      if (!batalhas || batalhas.length === 0) continue

      stats[stageId].campanhasQueChegaram += 1
      stats[stageId].tentativasTotal += batalhas.length

      const vitorias = batalhas.filter((b) => b.outcome === 'WIN')
      const primeira = batalhas[0]

      if (primeira.outcome === 'WIN') {
        stats[stageId].vitoriasPrimeiraTentativa += 1
      }

      if (vitorias.length > 0) {
        stats[stageId].vitoriasTotal += 1
        // Tentativas até vencer: posição da primeira vitória
        const primeiraVitoriaIdx = batalhas.findIndex((b) => b.outcome === 'WIN') + 1
        stats[stageId].tentativasAteVencer.push(primeiraVitoriaIdx)
      } else {
        stats[stageId].derrotasTotal += 1
      }

      for (const b of batalhas) {
        if (b.elapsedMs !== null && b.elapsedMs !== undefined) {
          stats[stageId].duracoes.push(b.elapsedMs)
        }
        if (b.elapsedMs >= 45000) stats[stageId].timeouts += 1
        if (b.boardCost !== undefined) stats[stageId].boardCosts.push(b.boardCost)
        if (Array.isArray(b.board)) stats[stageId].boardSizes.push(b.board.length)
        if (b.maxTierInBoard !== undefined) stats[stageId].maxTiers.push(b.maxTierInBoard)
        if (b.maxTierInBoard >= 6) stats[stageId].t6Count += 1
        if (b.deadlocked) stats[stageId].deadlocks += 1
      }
    }
  }

  // Medianas
  for (const stageId of STAGES) {
    const s = stats[stageId]
    const dur = s.duracoes.slice().sort((a, b) => a - b)
    s.duracaoMediana = dur.length > 0 ? dur[Math.floor(dur.length / 2)] : 0
    s.duracaoMax = dur.length > 0 ? dur[dur.length - 1] : 0
    s.custoMedio = s.boardCosts.length > 0
      ? Math.round(s.boardCosts.reduce((a, b) => a + b, 0) / s.boardCosts.length)
      : 0
    s.ocupacaoMedia = s.boardSizes.length > 0
      ? (s.boardSizes.reduce((a, b) => a + b, 0) / s.boardSizes.length).toFixed(1)
      : '0.0'
    s.tierMaxMedio = s.maxTiers.length > 0
      ? (s.maxTiers.reduce((a, b) => a + b, 0) / s.maxTiers.length).toFixed(1)
      : '0.0'
    s.t6Pct = s.maxTiers.length > 0 ? Math.round((s.t6Count / s.maxTiers.length) * 100) : 0
    const attSorted = s.tentativasAteVencer.slice().sort((a, b) => a - b)
    s.tentativasMedianaVencer =
      attSorted.length > 0 ? attSorted[Math.floor(attSorted.length / 2)] : 0
    s.tentativasMediaVencer =
      s.tentativasAteVencer.length > 0
        ? s.tentativasAteVencer.reduce((a, b) => a + b, 0) / s.tentativasAteVencer.length
        : 0
    s.winRatePorTentativa =
      s.tentativasTotal > 0 ? s.vitoriasTotal / s.tentativasTotal : 0
    s.winRatePrimeiraTentativa =
      s.campanhasQueChegaram > 0
        ? s.vitoriasPrimeiraTentativa / s.campanhasQueChegaram
        : 0
    s.winRateGeral =
      s.campanhasQueChegaram > 0
        ? s.vitoriasTotal / s.campanhasQueChegaram
        : 0
  }

  return stats
}

function resumirCampanhasGrupo(label, subset) {
  if (subset.length === 0) return
  const stats = agregarPorFase(subset)
  console.log(`\n-- ${label} (${subset.length} campanhas) --`)
  for (const stageId of STAGES) {
    const s = stats[stageId]
    if (s.campanhasQueChegaram === 0) continue
    console.log(
      `F${String(stageId).padStart(2)} | chegam: ${String(s.campanhasQueChegaram).padStart(3)} | ` +
        `tent: ${String(s.tentativasTotal).padStart(4)} | ` +
        `win/tent: ${(s.winRatePorTentativa * 100).toFixed(1).padStart(5)}% | ` +
        `win 1ª: ${(s.winRatePrimeiraTentativa * 100).toFixed(0).padStart(3)}% | ` +
        `win geral: ${(s.winRateGeral * 100).toFixed(0).padStart(3)}% | ` +
        `med tent: ${s.tentativasMedianaVencer} | ` +
        `ocup: ${s.ocupacaoMedia}/12 | ` +
        `custo méd: ${s.custoMedio}c`
    )
  }

  // Tier máximo por campanha + fase do 1º T6
  const tierDist = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0 }
  const firstT6Stages = []
  const stuckShells = []
  for (const c of subset) {
    let maxT = 0
    let firstT6 = null
    for (const r of c.resultados) {
      if ((r.maxTierInBoard || 0) > maxT) maxT = r.maxTierInBoard
      if (firstT6 === null && (r.maxTierInBoard || 0) >= 6) firstT6 = r.stageId
    }
    if (tierDist[maxT] !== undefined) tierDist[maxT] += 1
    if (firstT6 !== null) firstT6Stages.push(firstT6)
    if (!c.completo) {
      const ultima = c.resultados[c.resultados.length - 1]
      stuckShells.push(ultima ? ultima.shellsAfter : INITIAL_SHELLS)
    }
  }
  const distStr = Object.entries(tierDist)
    .filter(([, q]) => q > 0)
    .map(([t, q]) => `T${t}:${q} (${((q / subset.length) * 100).toFixed(1)}%)`)
    .join(' | ')
  const avgT6Stage = firstT6Stages.length > 0
    ? (firstT6Stages.reduce((a, b) => a + b, 0) / firstT6Stages.length).toFixed(2)
    : '—'
  console.log(`  Tier máx/campanha: ${distStr}`)
  console.log(`  T6 alcançado: ${firstT6Stages.length}/${subset.length} (${((firstT6Stages.length / subset.length) * 100).toFixed(1)}%), fase média do 1º T6: F${avgT6Stage}`)
  if (stuckShells.length > 0) {
    const sorted = stuckShells.slice().sort((a, b) => a - b)
    const mean = (stuckShells.reduce((a, b) => a + b, 0) / stuckShells.length).toFixed(1)
    const med = sorted[Math.floor(sorted.length / 2)]
    const atFloor = stuckShells.filter((v) => v <= 10).length
    console.log(
      `  Conchas finais (travadas=${stuckShells.length}): média ${mean}c | mediana ${med}c | ` +
        `no piso (<=10c): ${atFloor}/${stuckShells.length} (${((atFloor / stuckShells.length) * 100).toFixed(1)}%) | max ${sorted[sorted.length - 1]}c`
    )
  } else {
    console.log('  Conchas finais (travadas=0): nenhuma campanha travou.')
  }
}

// ---------- CLI ----------
function parseArgs() {
  const args = process.argv.slice(2)
  const opts = {
    seed: DEFAULT_SEED,
    campaigns: DEFAULT_CAMPAIGNS,
    profile: 'todos', // casual | aleatorio | focado | todos
  }
  for (let i = 0; i < args.length; i += 1) {
    if (args[i] === '--seed' && args[i + 1]) {
      opts.seed = parseInt(args[i + 1], 10)
      i += 1
    } else if (args[i] === '--campaigns' && args[i + 1]) {
      opts.campaigns = parseInt(args[i + 1], 10)
      i += 1
    } else if (args[i] === '--profile' && args[i + 1]) {
      opts.profile = args[i + 1]
      i += 1
    } else if (args[i] === '--verbose') {
      opts.verbose = true
    }
  }
  return opts
}

async function main() {
  const opts = parseArgs()
  VERBOSE = Boolean(opts.verbose)

  const perfis =
    opts.profile === 'todos'
      ? [PROFILES.casual, PROFILES.aleatorio, PROFILES.focado, PROFILES.espaco]
      : [PROFILES[opts.profile]]

  if (!perfis.every((p) => p)) {
    console.error(`Perfil inválido: ${opts.profile}. Use: casual, aleatorio, focado, espaco, todos`)
    process.exit(1)
  }

  // Distribui campanhas entre perfis
  const campanhasPorPerfil = Math.ceil(opts.campaigns / perfis.length)

  console.log(
    `=== Defensores do Castelo de Areia — Simulador de Campanha Encadeada ===\n` +
      `Seed: ${opts.seed} | Campanhas: ${opts.campaigns} | Retries/fase: ${MAX_RETRIES_PER_STAGE} | ` +
      `Perfis: ${perfis.map((p) => p.label).join(', ')}\n`
  )

  const todasCampanhas = []

  for (const profile of perfis) {
    for (let i = 1; i <= campanhasPorPerfil && todasCampanhas.length < opts.campaigns; i += 1) {
      // Semente derivada por campanha para reprodutibilidade, mas variada entre campanhas
      const campanhaRng = mulberry32(opts.seed + todasCampanhas.length * 7919 + i)
      const useGenerated = todasCampanhas.length % 2 === 1 // alterna fixo/gerado

      const c = simularCampanha(todasCampanhas.length + 1, profile, campanhaRng, useGenerated)
      todasCampanhas.push(c)

      const completo = c.completo ? 'CAMPEÃO' : 'incompleta'
      const ultima = c.resultados[c.resultados.length - 1]
      const conchasFinais = ultima ? ultima.shellsAfter : INITIAL_SHELLS
      console.log(
        `Campanha ${c.id} [${c.profile}] | ${completo} | ` +
          `Fases: ${c.resultados.filter((r) => r.outcome === 'WIN').length}/${MAX_STAGE} | ` +
          `Última: F${ultima?.stageId ?? 0} (${ultima?.outcome ?? '—'}) | ` +
          `Conchas finais: ${conchasFinais}`
      )
    }
  }

  // Resumo geral
  const campeoes = todasCampanhas.filter((c) => c.completo).length
  console.log('\n=== Resumo Geral ===')
  console.log(
    `Campanhas: ${todasCampanhas.length} | Campeões (F${MAX_STAGE}): ${campeoes}/${todasCampanhas.length} | ` +
      `Taxa de campeão: ${((campeoes / todasCampanhas.length) * 100).toFixed(1)}%`
  )

  // Resumo por perfil
  console.log('\n=== Por Perfil ===')
  for (const profile of perfis) {
    const cp = todasCampanhas.filter((c) => c.profile === profile.label)
    const campeoesP = cp.filter((c) => c.completo).length
    console.log(
      `${profile.label.padEnd(10)} | ${cp.length} campanhas | ${campeoesP}/${cp.length} campeões | ` +
        `taxa ${((campeoesP / cp.length) * 100).toFixed(1)}%`
    )

    // Perfis com dupla favorita: quebra por composição
    if (profile.favoritePool) {
      for (const dupla of profile.favoritePool.map((d) => d.join('+'))) {
        const cd = cp.filter((c) => c.favoritas === dupla)
        if (cd.length === 0) continue
        const campeoesD = cd.filter((c) => c.completo).length
        console.log(
          `  ${dupla.padEnd(16)} | ${cd.length} campanhas | ${campeoesD}/${cd.length} campeões | ` +
            `taxa ${((campeoesD / cd.length) * 100).toFixed(1)}%`
        )
      }
    }
  }

  // Métricas consolidadas por perfil + geral
  console.log('\n=== Métricas Consolidadas por Perfil (F1–F20) ===')
  resumirCampanhasGrupo('GERAL (todos os perfis)', todasCampanhas)
  for (const profile of perfis) {
    const cp = todasCampanhas.filter((c) => c.profile === profile.label)
    resumirCampanhasGrupo(`Perfil: ${profile.label}`, cp)
  }

  // Resumo detalhado por fase, separado por perfil e fixo vs gerado
  console.log('\n=== Por Fase (perfil × fixo/gerado) ===')
  for (const profile of perfis) {
    for (const useGenerated of [false, true]) {
      const label = useGenerated ? 'gerado' : 'fixo'
      const subset = todasCampanhas.filter(
        (c) => c.profile === profile.label && c.useGenerated === useGenerated
      )
      if (subset.length === 0) continue

      const stats = agregarPorFase(subset)
      console.log(`\n-- ${profile.label} / ${label} (${subset.length} campanhas) --`)

      for (const stageId of STAGES) {
        const s = stats[stageId]
        if (s.campanhasQueChegaram === 0) continue

        console.log(
          `F${stageId} | chegam: ${s.campanhasQueChegaram} | ` +
            `win 1ª: ${(s.winRatePrimeiraTentativa * 100).toFixed(0)}% | ` +
            `win geral: ${(s.winRateGeral * 100).toFixed(0)}% | ` +
            `custo méd: ${s.custoMedio}c | maxT méd: ${s.tierMaxMedio} (T6 ${s.t6Pct}%) | ` +
            `trav: ${s.deadlocks} | ` +
            `dur. med: ${s.duracaoMediana}ms | timeouts: ${s.timeouts}`
        )
      }
    }
  }

  // Detalhe das campanhas (primeiras 12 para não poluir demais)
  console.log('\n=== Detalhe das campanhas (primeiras 12) ===')
  for (const c of todasCampanhas.slice(0, 12)) {
    const linhas = c.resultados.map(
      (r) =>
        `  F${r.stageId} (tent.${r.tentativa}): ${r.outcome} | ` +
        `${r.boardVazio ? 'board vazio' : `${r.elapsedMs}ms`} | ` +
        `conchas ${r.shellsBefore}→${r.shellsAfter}`
    )
    const extra = c.favoritas ? ` (${c.favoritas})` : ''
    console.log(`Campanha ${c.id} [${c.profile}${extra}] | ${c.completo ? 'CAMPEÃO' : '—'}`)
    for (const l of linhas) console.log(l)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
