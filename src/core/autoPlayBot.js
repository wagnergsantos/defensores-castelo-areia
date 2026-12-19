// Defensores do Castelo de Areia — Motor puro do jogador automático (?debug=1).
// JS puro, sem DOM/Phaser. Alinhado aos perfis de scripts/simular-campanha.mjs + modo 'espaco'.

import { BUY_COST, DEFENDER_FAMILIES, maxTierForWorld, worldOfStage } from '../data/units.js'
import { findBuyCell, getMergeableCells } from './board.js'

const MAX_BOARD_UNITS = 12

export const AUTO_BOT_PROFILES = {
  casual: {
    id: 'casual',
    label: 'Casual',
    buyChanceStop: 0,
    skipMergeChance: 0,
    familyRoundRobin: true,
    mergeOnlyWhenFull: false,
    favoritePool: null,
  },
  aleatorio: {
    id: 'aleatorio',
    label: 'Aleatório',
    buyChanceStop: 0.15,
    skipMergeChance: 0.25,
    familyRoundRobin: false,
    mergeOnlyWhenFull: false,
    favoritePool: null,
  },
  focado: {
    id: 'focado',
    label: 'Focado',
    buyChanceStop: 0.05,
    skipMergeChance: 0,
    familyRoundRobin: false,
    mergeOnlyWhenFull: false,
    favoritePool: [
      ['siri', 'gaivota'],
      ['siri', 'polvo'],
      ['gaivota', 'polvo'],
    ],
  },
  espaco: {
    id: 'espaco',
    label: 'Só funde cheio',
    buyChanceStop: 0,
    skipMergeChance: 0,
    familyRoundRobin: true,
    mergeOnlyWhenFull: true,
    favoritePool: null,
  },
}

function shuffledFamilies(rng) {
  const order = DEFENDER_FAMILIES.slice()
  for (let i = order.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1))
    ;[order[i], order[j]] = [order[j], order[i]]
  }
  return order
}

export function createAutoPlayer(initialProfileId = 'casual', rng = Math.random) {
  let profile = AUTO_BOT_PROFILES[initialProfileId] || AUTO_BOT_PROFILES.casual
  let order = shuffledFamilies(rng)
  let famIdx = 0
  let favorites = profile.favoritePool
    ? profile.favoritePool[Math.floor(rng() * profile.favoritePool.length)]
    : null
  let stoppedBuying = false
  let shouldMerge = true
  let sellsThisPrep = 0
  let preferredBuyFamily = null

  function resetBotForProfile(nextProfileId) {
    profile = AUTO_BOT_PROFILES[nextProfileId] || AUTO_BOT_PROFILES.casual
    order = shuffledFamilies(rng)
    famIdx = 0
    favorites = profile.favoritePool
      ? profile.favoritePool[Math.floor(rng() * profile.favoritePool.length)]
      : null
    beginPrepRound()
  }

  function beginPrepRound() {
    stoppedBuying = false
    shouldMerge = rng() >= profile.skipMergeChance
    sellsThisPrep = 0
    preferredBuyFamily = null
  }

  function pickFamily(board) {
    if (preferredBuyFamily && findBuyCell(board, preferredBuyFamily) !== -1) {
      const fam = preferredBuyFamily
      preferredBuyFamily = null
      return fam
    }
    if (profile.familyRoundRobin) {
      for (let i = 0; i < order.length; i += 1) {
        const fam = order[famIdx]
        famIdx = (famIdx + 1) % order.length
        if (findBuyCell(board, fam) !== -1) return fam
      }
      return null
    }
    const pool = favorites || DEFENDER_FAMILIES
    const chosen = pool[Math.floor(rng() * pool.length)]
    if (findBuyCell(board, chosen) !== -1) return chosen
    return DEFENDER_FAMILIES.find((f) => findBuyCell(board, f) !== -1) || null
  }

  function findNextMerge(board, world) {
    const candidates = profile.mergeOnlyWhenFull
      ? [...board].sort((a, b) => (a.tier ?? a.level ?? 1) - (b.tier ?? b.level ?? 1))
      : board
    for (const u of candidates) {
      const targets = getMergeableCells(board, u.cell, { world })
      if (targets.length > 0) {
        return { type: 'MERGE', fromCell: u.cell, toCell: targets[0] }
      }
    }
    return null
  }

  function nextPrepAction(state) {
    if (!state || state.mode !== 'PREP') return { type: 'WAIT' }
    const board = state.board || []
    const world = worldOfStage(state.unlockedStage)

    // 1. Tentar comprar enquanto tiver conchas e espaço (salvo se o perfil decidiu parar)
    if (!stoppedBuying && state.shells >= BUY_COST && board.length < MAX_BOARD_UNITS) {
      if (board.length > 0 && profile.buyChanceStop > 0 && rng() < profile.buyChanceStop) {
        stoppedBuying = true
      } else {
        const familyId = pickFamily(board)
        if (familyId) return { type: 'BUY', familyId }
      }
    }

    // 2. Tentar fundir conforme perfil (sempre ou só quando o tabuleiro enche e ainda há saldo)
    const canTryMerge = profile.mergeOnlyWhenFull
      ? shouldMerge && board.length >= MAX_BOARD_UNITS && state.shells >= BUY_COST
      : shouldMerge

    if (canTryMerge) {
      const mergeAction = findNextMerge(board, world)
      if (mergeAction) {
        if (profile.mergeOnlyWhenFull) {
          // Abriu espaço no tabuleiro: permite retomar compra
          stoppedBuying = false
        }
        return mergeAction
      }
    }

    // 3. Anti-deadlock: tabuleiro 12/12 lotado sem pares fundíveis mas ainda há conchas
    if (board.length >= MAX_BOARD_UNITS && state.shells >= BUY_COST && sellsThisPrep < 2) {
      const maxTier = maxTierForWorld(world)
      const nonMax = board
        .filter((u) => (u.tier ?? u.level ?? 1) < maxTier)
        .sort((a, b) => (a.tier ?? a.level ?? 1) - (b.tier ?? b.level ?? 1))
      if (nonMax.length >= 2) {
        const victim = nonMax[0]
        const partner = nonMax.find((u) => u.cell !== victim.cell && (u.tier ?? u.level ?? 1) === 1)
        if (partner) preferredBuyFamily = partner.familyId
        sellsThisPrep += 1
        stoppedBuying = false
        return { type: 'SELL', cell: victim.cell }
      }
    }

    // 4. Pronto para lutar
    if (board.length > 0) return { type: 'FIGHT' }
    return { type: 'WAIT' }
  }

  beginPrepRound()

  return {
    getProfileId: () => profile.id,
    setProfile: resetBotForProfile,
    beginPrepRound,
    nextPrepAction,
  }
}
