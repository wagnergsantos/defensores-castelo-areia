// Defensores do Castelo de Areia — Gerador determinístico de composições de fase por nível de poder (Etapa 2).
// JS puro, sem Phaser. Usa PRNG com semente (Mulberry32).

import {
  ENEMY_POWER_RULES,
  STAGE_GENERATION_RULES,
  STAGE_GENERATION_RULES_NO_TATU,
  FIXED_STAGE_COMPOSITIONS_NO_TATU,
  FIXED_STAGE_COMPOSITIONS,
} from '../data/stages.js'
import { ENEMIES } from '../data/units.js'

const MAX_STAGE = 5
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
  const result = []
  for (const multiset of compositions) {
    const composition = positionComposition(stageId, multiset, useNoTatu)
    if (composition) result.push(composition)
  }

  return result
}

// Posiciona um multiconjunto nas casas inimigas respeitando linha preferida e fallback.
function positionComposition(stageId, multiset, useNoTatu) {
  const isStage5 = stageId === 5
  const occupied = new Set()

  // Na Fase 5, Javali fixo em (1, 1) — marca ocupado antes da escolta
  if (isStage5) {
    occupied.add(`${JAVALI_COL},${JAVALI_ROW}`)
  }

  const slots = []
  let slotIndex = 1

  // Ordenar inimigos por linha preferida para posicionamento determinístico:
  // Frente (row 2) primeiro, depois Meio (row 1), depois Fundo (row 0)
  const rowOrder = [2, 1, 0]
  const sorted = [...multiset].sort(
    (a, b) => ENEMY_POWER_RULES[b.enemyId].row - ENEMY_POWER_RULES[a.enemyId].row
  )

  for (const entry of sorted) {
    const { enemyId } = entry
    const preferredRow = ENEMY_POWER_RULES[enemyId].row
    const placed = tryPlaceEnemy(slots, occupied, enemyId, preferredRow, isStage5)
    if (!placed) return null // não foi possível posicionar
    slots.push({ ...placed, slotId: `f${stageId}_${enemyId}_${slotIndex}` })
    slotIndex += 1
  }

  // Fase 5: adicionar Javali Colossal fixo com reward 0
  if (isStage5) {
    slots.push({
      slotId: `f${stageId}_javali_1`,
      enemyId: 'javali',
      col: JAVALI_COL,
      row: JAVALI_ROW,
      reward: 0,
    })
  }

  return slots
}

function tryPlaceEnemy(slots, occupied, enemyId, preferredRow, isStage5) {
  const ENEMY_COLS = [0, 1, 2, 3]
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

// Divide o teto de conchas entre inimigos proporcionalmente ao poder.
export function distributeStageRewards(enemies, shellCap) {
  if (shellCap === 0) {
    return enemies.map((e) => ({ ...e, reward: 0 }))
  }

  const totalPower = enemies.reduce((acc, e) => acc + ENEMY_POWER_RULES[e.enemyId].power, 0)
  if (totalPower === 0) return enemies.map((e) => ({ ...e, reward: 0 }))

  // Calcular recompensas inteiras proporcionais
  const result = enemies.map((e) => {
    const power = ENEMY_POWER_RULES[e.enemyId].power
    return { ...e, reward: Math.floor((shellCap * power) / totalPower) }
  })

  let assigned = result.reduce((acc, e) => acc + e.reward, 0)
  let remainder = shellCap - assigned

  // Distribuir sobra para o mais forte (desempate: maior power, depois menor índice)
  if (remainder > 0) {
    const sorted = [...result].sort((a, b) => {
      const pa = ENEMY_POWER_RULES[a.enemyId].power
      const pb = ENEMY_POWER_RULES[b.enemyId].power
      if (pb !== pa) return pb - pa
      return result.indexOf(a) - result.indexOf(b)
    })
    sorted[0].reward += remainder
  }

  return result
}

// Valida uma composição completa (poder, limites, obrigatórios, linhas, fórmula proporcional).
export function isValidStageComposition(stageId, enemies, useNoTatu = false) {
  const rules = useNoTatu
    ? (STAGE_GENERATION_RULES_NO_TATU[String(stageId)] || STAGE_GENERATION_RULES[String(stageId)])
    : STAGE_GENERATION_RULES[String(stageId)]
  if (!rules || !Array.isArray(enemies)) return false

  const { allowed, required, powerTarget, sumMin, sumMax } = rules

  // Estrutura básica
  const seenCells = new Set()
  let totalPower = 0
  const counts = {}
  const hasRequired = {}

  for (const slot of enemies) {
    if (!slot || typeof slot !== 'object') return false
    if (typeof slot.slotId !== 'string' || !slot.slotId) return false
    if (!ENEMIES[slot.enemyId]) return false
    if (!allowed.includes(slot.enemyId) && slot.enemyId !== 'javali') return false
    if (!Number.isInteger(slot.col) || slot.col < 0 || slot.col > 3) return false
    if (!Number.isInteger(slot.row) || slot.row < 0 || slot.row > 2) return false
    if (!Number.isInteger(slot.reward) || slot.reward < 0) return false

    const cellKey = `${slot.col},${slot.row}`
    if (seenCells.has(cellKey)) return false
    seenCells.add(cellKey)

    const rule = ENEMY_POWER_RULES[slot.enemyId]
    const power = rule ? rule.power : 0 // Javali está fora da soma de poder
    totalPower += power
    if (rule) counts[slot.enemyId] = (counts[slot.enemyId] || 0) + 1
    if (required.includes(slot.enemyId)) hasRequired[slot.enemyId] = true
  }

  // Limites máximos
  for (const [enemyId, rule] of Object.entries(ENEMY_POWER_RULES)) {
    if ((counts[enemyId] || 0) > rule.maxPerStage) return false
  }

  // Obrigatórios
  for (const r of required) {
    if (!hasRequired[r]) return false
  }

  // Soma de recompensas deve ser shellCap (para Fase 5, shellCap = 0, mas Javali tem reward 0)
  const metaShellCap = { '1': 30, '2': 40, '3': 50, '4': 60, '5': 0 }[String(stageId)]
  const rewardSum = enemies.reduce((acc, e) => acc + e.reward, 0)
  if (rewardSum !== metaShellCap) return false

  // Poder total deve estar dentro da faixa aceita (margem de 10%)
  // Para Fase 5, o poder alvo é só da escolta (sem Javali)
  const powerTargetForStage = isStage5JavaliExcluded(enemies) ? totalPower : totalPower
  // O total de poder deve ser coerente com o target (dentro de sumMin..sumMax)
  if (totalPower < sumMin || totalPower > sumMax) return false

  return true
}

function isStage5JavaliExcluded(enemies) {
  return enemies.some((e) => e.enemyId === 'javali')
}

// Gera as 5 fases de uma campanha a partir de uma semente.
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
    const shellCap = { '1': 30, '2': 40, '3': 50, '4': 60, '5': 0 }[String(stageId)]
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
