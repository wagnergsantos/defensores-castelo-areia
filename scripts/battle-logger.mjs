// Defensores do Castelo de Areia — Logger de batalha compatível com matchLog.js.
// Formato: [#8] F1 | Conchas: 30→30 (+0) | Time(1, 10c): 1×S1 | Inimigos(1): 1×AR | LOSS 7.2s (vivos: 0/1) | #exercito=v1:s.1.0
// Usado pelos scripts de simulação (Node), sem dependência de localStorage/Phaser.

import { encodeSharedArmy } from '../src/core/share.js'
import { getEnemySkin, getUnitInvestedCost, worldOfStage } from '../src/data/units.js'

const ALLY_CODES = {
  siri_1: 'S1',
  siri_2: 'S2',
  siri_3: 'S3',
  siri_4: 'S4',
  siri_5: 'S5',
  siri_6: 'S6',
  gaivota_1: 'G1',
  gaivota_2: 'G2',
  gaivota_3: 'G3',
  gaivota_4: 'G4',
  gaivota_5: 'G5',
  gaivota_6: 'G6',
  polvo_1: 'L1',
  polvo_2: 'L2',
  polvo_3: 'L3',
  polvo_4: 'P4',
  polvo_5: 'P5',
  polvo_6: 'K6',
}

const ENEMY_CODES = {
  cobra: 'CO',
  arvore: 'AR',
  coruja: 'CR',
  tatu: 'TA',
  javali: 'JA',
  javali_rei: 'JR',
}

function groupSummary(codes) {
  if (!codes || codes.length === 0) return 'nenhum'
  const counts = new Map()
  for (const code of codes) {
    counts.set(code, (counts.get(code) || 0) + 1)
  }
  return Array.from(counts.entries())
    .map(([code, qty]) => `${qty}×${code}`)
    .join(', ')
}

export function summarizeBoard(board) {
  if (!Array.isArray(board) || board.length === 0) return 'vazio'
  const codes = board.map((u) => {
    const tier = u.tier ?? u.level ?? 1
    return ALLY_CODES[`${u.familyId}_${tier}`] || `${u.familyId}:${tier}`
  })
  return groupSummary(codes)
}

export function summarizeEnemies(composition, world = 'dia') {
  if (!Array.isArray(composition) || composition.length === 0) return 'nenhum'
  const codes = composition.map(
    (s) => getEnemySkin(s.enemyId, world)?.name || ENEMY_CODES[s.enemyId] || s.enemyId
  )
  return groupSummary(codes)
}

// Formata uma linha de log de batalha no estilo matchLog.js
export function formatBattleLine({
  index,
  stageId,
  shellsBefore,
  shellsAfter,
  board,
  composition,
  outcome,
  elapsedMs,
  alliesAlive,
  unitCount,
}) {
  const world = worldOfStage(stageId)
  const worldIcon = world === 'noite' ? '🌙' : '☀️'
  const boardCost = board.reduce((acc, u) => acc + getUnitInvestedCost(u.tier ?? u.level ?? 1), 0)
  const deltaSign = shellsAfter - shellsBefore >= 0 ? `+${shellsAfter - shellsBefore}` : String(shellsAfter - shellsBefore)
  const timeStr = elapsedMs !== null && elapsedMs !== undefined ? ` ${(elapsedMs / 1000).toFixed(1)}s` : ''
  const aliveStr =
    alliesAlive !== null && alliesAlive !== undefined ? ` (vivos: ${alliesAlive}/${unitCount})` : ''

  return (
    `[#${index}] ${worldIcon} F${stageId} | ` +
    `Conchas: ${shellsBefore}→${shellsAfter} (${deltaSign}) | ` +
    `Time(${unitCount}, ${boardCost}c): ${summarizeBoard(board)} | ` +
    `Inimigos(${composition.length}): ${summarizeEnemies(composition, world)} | ` +
    `${outcome}${timeStr}${aliveStr} | ` +
    `${encodeSharedArmy(board)}`
  )
}
