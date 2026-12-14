// Defensores do Castelo de Areia — Logger de batalha compatível com matchLog.js.
// Formato: [#8] F1 | Conchas: 30→30 (+0) | Time(1, 10c): 1×S1 | Inimigos(1): 1×AR | LOSS 7.2s (vivos: 0/1) | #exercito=v1:s.1.0
// Usado pelos scripts de simulação (Node), sem dependência de localStorage/Phaser.

import { encodeSharedArmy } from '../src/core/share.js'
import { getUnitInvestedCost } from '../src/data/units.js'

const ALLY_CODES = {
  siri_1: 'S1',
  siri_2: 'S2',
  siri_3: 'S3',
  gaivota_1: 'G1',
  gaivota_2: 'G2',
  gaivota_3: 'G3',
  polvo_1: 'L1',
  polvo_2: 'P2',
  polvo_3: 'K3',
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
  const codes = board.map((u) => ALLY_CODES[`${u.familyId}_${u.level}`] || `${u.familyId}:${u.level}`)
  return groupSummary(codes)
}

export function summarizeEnemies(composition) {
  if (!Array.isArray(composition) || composition.length === 0) return 'nenhum'
  const codes = composition.map((s) => ENEMY_CODES[s.enemyId] || s.enemyId)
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
  const boardCost = board.reduce((acc, u) => acc + getUnitInvestedCost(u.level), 0)
  const deltaSign = shellsAfter - shellsBefore >= 0 ? `+${shellsAfter - shellsBefore}` : String(shellsAfter - shellsBefore)
  const timeStr = elapsedMs !== null && elapsedMs !== undefined ? ` ${(elapsedMs / 1000).toFixed(1)}s` : ''
  const aliveStr =
    alliesAlive !== null && alliesAlive !== undefined ? ` (vivos: ${alliesAlive}/${unitCount})` : ''

  return (
    `[#${index}] F${stageId} | ` +
    `Conchas: ${shellsBefore}→${shellsAfter} (${deltaSign}) | ` +
    `Time(${unitCount}, ${boardCost}c): ${summarizeBoard(board)} | ` +
    `Inimigos(${composition.length}): ${summarizeEnemies(composition)} | ` +
    `${outcome}${timeStr}${aliveStr} | ` +
    `${encodeSharedArmy(board)}`
  )
}
