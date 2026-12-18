// Defensores do Castelo de Areia — Gerador determinístico de composições de fase por nível de poder (Etapa 2).
// JS puro, sem Phaser. Usa PRNG com semente (Mulberry32).

import {
  MAX_STAGE,
  STAGE_META,
  ENEMY_POWER_RULES,
  BOSS_REWARD_POWER,
  STAGE_GENERATION_RULES,
  STAGE_GENERATION_RULES_NO_TATU,
  FIXED_STAGE_COMPOSITIONS,
} from '../data/stages.js'
import { ENEMIES, isBossEnemy } from '../data/units.js'

const JAVALI_COL = 1
const JAVALI_ROW = 1

// Mulberry32: PRNG simples e determinístico com semente de 32 bits.
export function mulberry32(seed) {
  return function () {
    let t = (seed += 0x6d2b79f5)
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function randInt(rng, min, max) {
  return Math.floor(rng() * (max - min + 1)) + min
}

function satisfiesCompositionConstraints(counts, rules) {
  if (rules.minFrontline && ((counts.arvore || 0) + (counts.tatu || 0)) < rules.minFrontline) {
    return false
  }
  if (rules.minByEnemy) {
    for (const [enemyId, minCount] of Object.entries(rules.minByEnemy)) {
      if ((counts[enemyId] || 0) < minCount) return false
    }
  }
  return true
}

// Enumera multiconjuntos válidos para uma fase, com posicionamento canônico determinístico.
// Retorna array de composições (lista de slots).
export function listAllStageCompositions(stageId, useNoTatu = false) {
  const rules = useNoTatu
    ? (STAGE_GENERATION_RULES_NO_TATU[String(stageId)] || STAGE_GENERATION_RULES[String(stageId)])
    : STAGE_GENERATION_RULES[String(stageId)]
  if (!rules) return []

  const { allowed, required, powerTarget, sumMin, sumMax } = rules
  const compositions = []

  // Gerar multiconjuntos via backtracking simples
  function backtrack(remaining, startIdx, current) {
    if (remaining < 0) return
    if (current.length > 0 && remaining === 0) {
      // Verificar obrigatórios
      const hasRequired = required.every((r) => current.some((c) => c.enemyId === r))
      if (!hasRequired) return
      // Verificar limites máximos por inimigo
      const counts = {}
      for (const c of current) counts[c.enemyId] = (counts[c.enemyId] || 0) + 1
      for (const [enemyId, rule] of Object.entries(ENEMY_POWER_RULES)) {
        if ((counts[enemyId] || 0) > rule.maxPerStage) return
      }
      if (!satisfiesCompositionConstraints(counts, rules)) return
      compositions.push([...current])
      return
    }
    for (let i = startIdx; i < allowed.length; i += 1) {
      const enemyId = allowed[i]
      const power = ENEMY_POWER_RULES[enemyId].power
      current.push({ enemyId, power })
      backtrack(remaining - power, i, current)
      current.pop()
    }
  }

  // Tentar cada soma alvo dentro da faixa aceita
  for (let sum = sumMin; sum <= sumMax; sum += 1) {
    backtrack(sum, 0, [])
  }

  // Converter multiconjuntos em composições com posicionamento canônico
  const bossId = rules.boss || null
  const result = []
  for (const multiset of compositions) {
    const composition = positionComposition(stageId, multiset, bossId)
    if (composition) result.push(composition)
  }

  return result
}

// Posiciona um multiconjunto nas casas inimigas respeitando linha preferida e fallback.
function positionComposition(stageId, multiset, bossId) {
  const occupied = new Set()

  // Em fases com chefe, o chefe fica fixo em (1, 1) — marca ocupado antes da escolta
  if (bossId) {
    occupied.add(`${JAVALI_COL},${JAVALI_ROW}`)
  }

  const slots = []
  let slotIndex = 1

  // Ordenar inimigos por linha preferida para posicionamento determinístico:
  // Frente (row 2) primeiro, depois Meio (row 1), depois Fundo (row 0)
  const sorted = [...multiset].sort(
    (a, b) => ENEMY_POWER_RULES[b.enemyId].row - ENEMY_POWER_RULES[a.enemyId].row
  )

  for (const entry of sorted) {
    const { enemyId } = entry
    const preferredRow = ENEMY_POWER_RULES[enemyId].row
    const placed = tryPlaceEnemy(slots, occupied, enemyId, preferredRow, Boolean(bossId))
    if (!placed) return null // não foi possível posicionar
    slots.push({ ...placed, slotId: `f${stageId}_${enemyId}_${slotIndex}` })
    slotIndex += 1
  }

  // Adicionar chefe fixo (reward definido depois por distributeStageRewards)
  if (bossId) {
    slots.push({
      slotId: `f${stageId}_${bossId}_1`,
      enemyId: bossId,
      col: JAVALI_COL,
      row: JAVALI_ROW,
      reward: 0,
    })
  }

  return slots
}

function tryPlaceEnemy(slots, occupied, enemyId, preferredRow, hasBoss) {
  // Em fases com chefe, prioriza bordas (0, 3) antes do miolo (2, 1) para reduzir sobreposição visual
  const ENEMY_COLS = hasBoss ? [0, 3, 2, 1] : [1, 2, 0, 3]
  // Tentar linha preferida, depois vizinhas
  const rowOrder = [preferredRow]
  if (preferredRow === 2) rowOrder.push(1, 0) // Frente → Meio → Fundo
  else if (preferredRow === 0) rowOrder.push(1, 2) // Fundo → Meio → Frente
  else rowOrder.push(2, 0) // Meio → Frente/Fundo

  for (const row of rowOrder) {
    // Casas livres nessa linha
    const freeCols = ENEMY_COLS.filter(
      (c) => !occupied.has(`${c},${row}`) && !slots.some((s) => s.col === c && s.row === row)
    )
    if (freeCols.length > 0) {
      // Escolher a primeira coluna livre (canônico/determinístico)
      const col = freeCols[0]
      occupied.add(`${col},${row}`)
      return { enemyId, col, row, reward: 0 } // reward definido depois por distributeStageRewards
    }
  }

  return null // não há casa livre
}

function getRewardPower(enemyId) {
  return ENEMY_POWER_RULES[enemyId]?.power ?? BOSS_REWARD_POWER[enemyId] ?? 0
}

// Divide o teto de conchas entre inimigos proporcionalmente ao poder.
export function distributeStageRewards(enemies, shellCap) {
  if (shellCap === 0) {
    return enemies.map((e) => ({ ...e, reward: 0 }))
  }

  const totalPower = enemies.reduce((acc, e) => acc + getRewardPower(e.enemyId), 0)
  if (totalPower === 0) return enemies.map((e) => ({ ...e, reward: 0 }))

  // Calcular recompensas inteiras proporcionais
  const result = enemies.map((e) => {
    const power = getRewardPower(e.enemyId)
    return { ...e, reward: Math.floor((shellCap * power) / totalPower) }
  })

  let assigned = result.reduce((acc, e) => acc + e.reward, 0)
  let remainder = shellCap - assigned

  // Distribuir sobra para o mais forte (desempate: maior power, depois menor índice)
  if (remainder > 0) {
    const sorted = [...result].sort((a, b) => {
      const pa = getRewardPower(a.enemyId)
      const pb = getRewardPower(b.enemyId)
      if (pb !== pa) return pb - pa
      return result.indexOf(a) - result.indexOf(b)
    })
    sorted[0].reward += remainder
  }

  return result
}

// Valida uma composição completa (poder, limites, obrigatórios, chefe, teto de recompensa).
export function isValidStageComposition(stageId, enemies, useNoTatu = false) {
  const rules = useNoTatu
    ? (STAGE_GENERATION_RULES_NO_TATU[String(stageId)] || STAGE_GENERATION_RULES[String(stageId)])
    : STAGE_GENERATION_RULES[String(stageId)]
  const meta = STAGE_META[String(stageId)]
  if (!rules || !meta || !Array.isArray(enemies)) return false

  const { allowed, required, sumMin, sumMax, boss } = rules

  const seenCells = new Set()
  let totalPower = 0
  const counts = {}
  const hasRequired = {}
  let hasBoss = false

  for (const slot of enemies) {
    if (!slot || typeof slot !== 'object') return false
    if (typeof slot.slotId !== 'string' || !slot.slotId) return false
    if (!ENEMIES[slot.enemyId]) return false
    if (!allowed.includes(slot.enemyId) && slot.enemyId !== boss) return false
    if (!Number.isInteger(slot.col) || slot.col < 0 || slot.col > 3) return false
    if (!Number.isInteger(slot.row) || slot.row < 0 || slot.row > 2) return false
    if (!Number.isInteger(slot.reward) || slot.reward < 0) return false

    const cellKey = `${slot.col},${slot.row}`
    if (seenCells.has(cellKey)) return false
    seenCells.add(cellKey)

    if (boss && slot.enemyId === boss) {
      if (slot.col !== JAVALI_COL || slot.row !== JAVALI_ROW) return false
      hasBoss = true
    } else if (isBossEnemy(slot.enemyId)) {
      return false
    }

    const rule = ENEMY_POWER_RULES[slot.enemyId]
    const power = rule ? rule.power : 0 // chefe fica fora da soma de poder da escolta
    totalPower += power
    if (rule) counts[slot.enemyId] = (counts[slot.enemyId] || 0) + 1
    if (required.includes(slot.enemyId)) hasRequired[slot.enemyId] = true
  }

  if (boss && !hasBoss) return false

  // Limites máximos
  for (const [enemyId, rule] of Object.entries(ENEMY_POWER_RULES)) {
    if ((counts[enemyId] || 0) > rule.maxPerStage) return false
  }

  // Obrigatórios
  for (const r of required) {
    if (!hasRequired[r]) return false
  }

  if (!satisfiesCompositionConstraints(counts, rules)) return false

  // Soma de recompensas deve ser shellCap da fase
  const rewardSum = enemies.reduce((acc, e) => acc + e.reward, 0)
  if (rewardSum !== meta.shellCap) return false

  // O total de poder da escolta deve estar dentro de sumMin..sumMax
  if (totalPower < sumMin || totalPower > sumMax) return false

  return true
}

// Gera as fases da campanha a partir de uma semente.
export function generateCampaignStages(seed, useNoTatu = false) {
  const rng = mulberry32(seed)
  const stageCompositions = {}

  for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
    const all = listAllStageCompositions(stageId, useNoTatu)
    if (all.length === 0) {
      // Fallback para fixo
      stageCompositions[String(stageId)] = FIXED_STAGE_COMPOSITIONS[String(stageId)]
        ? FIXED_STAGE_COMPOSITIONS[String(stageId)].map((s) => ({ ...s }))
        : []
      continue
    }

    // Escolher uniformemente entre as composições válidas
    const chosen = all[Math.floor(rng() * all.length)]

    // Distribuir recompensas
    const shellCap = STAGE_META[String(stageId)]?.shellCap ?? 0
    const withRewards = distributeStageRewards(chosen, shellCap)

    // Gerar slotIds determinísticos
    const finalSlots = []
    const enemyCounts = {}
    for (const slot of withRewards) {
      const key = slot.enemyId
      enemyCounts[key] = (enemyCounts[key] || 0) + 1
      finalSlots.push({
        slotId: `f${stageId}_${key}_${enemyCounts[key]}`,
        enemyId: slot.enemyId,
        col: slot.col,
        row: slot.row,
        reward: slot.reward,
      })
    }

    stageCompositions[String(stageId)] = finalSlots
  }

  return stageCompositions
}
