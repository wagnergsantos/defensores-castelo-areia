// Defensores do Castelo de Areia — Registrador leve de partida (JS puro, zero DOM/Phaser).
// Registra estado pré-luta e resultado ao concluir cada combate para calibração de balanceamento.

import { encodeSharedArmy } from './share.js'
import { getEnemySkin, getUnitInvestedCost, worldOfStage } from '../data/units.js'

export const MATCH_LOG_KEY = 'dca_match_log_v1'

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

export function createMatchLogger(store, { storageAdapter = globalThis.localStorage, maxEntries = 200 } = {}) {
  let entries = loadEntries()
  let pendingBattle = null
  const listeners = new Set()

  function loadEntries() {
    try {
      if (!storageAdapter || typeof storageAdapter.getItem !== 'function') return []
      const raw = storageAdapter.getItem(MATCH_LOG_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch (e) {
      return []
    }
  }

  function saveEntries() {
    try {
      if (storageAdapter && typeof storageAdapter.setItem === 'function') {
        storageAdapter.setItem(MATCH_LOG_KEY, JSON.stringify(entries))
      }
    } catch (e) {
      // ignora erro de cota/modo privado
    }
  }

  function notify() {
    const snapshot = getEntries()
    for (const fn of listeners) {
      try {
        fn(snapshot)
      } catch (e) {
        // listener não derruba o logger
      }
    }
  }

  function pushEntry(entry) {
    entries.push(entry)
    if (entries.length > maxEntries) {
      entries = entries.slice(entries.length - maxEntries)
    }
    saveEntries()
    notify()
  }

  const unsub = store.subscribe((state, event) => {
    if (event === 'BATTLE_START') {
      const board = Array.isArray(state.board) ? state.board.map((u) => ({ ...u })) : []
      const stageId = state.unlockedStage
      const world = worldOfStage(stageId)
      const composition =
        (state.stageCompositions && state.stageCompositions[String(stageId)]) || []
      const boardCost = board.reduce((acc, u) => acc + getUnitInvestedCost(u.tier ?? u.level ?? 1), 0)

      pendingBattle = {
        type: 'BATTLE',
        at: new Date().toISOString(),
        stageId,
        world,
        shellsBefore: state.shells,
        unitCount: board.length,
        boardCost,
        board,
        boardSummary: summarizeBoard(board),
        armyHash: encodeSharedArmy(board),
        enemiesTotal: composition.length,
        enemiesSummary: summarizeEnemies(composition, world),
      }
      return
    }

    if (event === 'BATTLE_END') {
      const res = state.lastResult || {}
      const fallbackStage = res.stageId || state.unlockedStage
      const base = pendingBattle || {
        type: 'BATTLE',
        at: new Date().toISOString(),
        stageId: fallbackStage,
        world: worldOfStage(fallbackStage),
        shellsBefore: state.shells,
        unitCount: Array.isArray(state.board) ? state.board.length : 0,
        boardCost: Array.isArray(state.board)
          ? state.board.reduce((acc, u) => acc + getUnitInvestedCost(u.tier ?? u.level ?? 1), 0)
          : 0,
        board: Array.isArray(state.board) ? state.board.map((u) => ({ ...u })) : [],
        boardSummary: summarizeBoard(state.board),
        armyHash: encodeSharedArmy(state.board),
        enemiesTotal: 0,
        enemiesSummary: '?',
      }
      pendingBattle = null

      const completed = {
        ...base,
        outcome: res.outcome || 'LOSS',
        elapsedMs: res.elapsedMs ?? null,
        alliesAlive: res.alliesAlive ?? null,
        enemiesAlive: res.enemiesAlive ?? null,
        killedCount: Array.isArray(res.killedSlotIds) ? res.killedSlotIds.length : 0,
        shellsAfter: state.shells,
        shellsDelta: state.shells - base.shellsBefore,
        isDayChampion: Boolean(res.isDayChampion),
        isChampion: Boolean(res.isChampion),
      }

      pushEntry(completed)
      try {
        console.info(`[DCA LOG] ${formatBattleLine(completed, entries.length)}`)
      } catch (e) {
        // ignora se console indisponível
      }
      return
    }

    if (event === 'RESET') {
      pendingBattle = null
      pushEntry({
        type: 'RESET',
        at: new Date().toISOString(),
        campaignSeed: state.campaignSeed,
      })
    }
  })

  function getEntries() {
    return entries.map((e) => ({ ...e }))
  }

  function formatText() {
    if (entries.length === 0) return 'Nenhuma batalha registrada ainda.'
    const lines = []
    let battleIdx = 0
    for (const entry of entries) {
      if (entry.type === 'RESET') {
        lines.push(`--- RECOMEÇAR (seed ${entry.campaignSeed}) ---`)
      } else {
        battleIdx += 1
        lines.push(formatBattleLine(entry, battleIdx))
      }
    }
    return lines.join('\n')
  }

  function clear() {
    entries = []
    pendingBattle = null
    try {
      if (storageAdapter && typeof storageAdapter.removeItem === 'function') {
        storageAdapter.removeItem(MATCH_LOG_KEY)
      }
    } catch (e) {
      // ignora
    }
    notify()
  }

  function subscribe(fn) {
    listeners.add(fn)
    return () => listeners.delete(fn)
  }

  function destroy() {
    unsub()
    listeners.clear()
  }

  return {
    getEntries,
    formatText,
    clear,
    subscribe,
    destroy,
  }
}

function formatBattleLine(entry, index) {
  const world = entry.world || worldOfStage(entry.stageId)
  const worldIcon = world === 'noite' ? '🌙' : '☀️'
  const deltaSign = entry.shellsDelta >= 0 ? `+${entry.shellsDelta}` : String(entry.shellsDelta)
  const timeStr = entry.elapsedMs !== null && entry.elapsedMs !== undefined
    ? ` ${(entry.elapsedMs / 1000).toFixed(1)}s`
    : ''
  const aliveStr = entry.alliesAlive !== null && entry.alliesAlive !== undefined
    ? ` (vivos: ${entry.alliesAlive}/${entry.unitCount})`
    : ''
  const champStr = entry.isChampion
    ? ' [CAMPEÃO]'
    : (entry.isDayChampion ? ' [DIA VENCIDO]' : '')

  return (
    `[#${index}] ${worldIcon} F${entry.stageId} | ` +
    `Conchas: ${entry.shellsBefore}→${entry.shellsAfter} (${deltaSign}) | ` +
    `Time(${entry.unitCount}, ${entry.boardCost}c): ${entry.boardSummary} | ` +
    `Inimigos(${entry.enemiesTotal}): ${entry.enemiesSummary} | ` +
    `${entry.outcome}${timeStr}${aliveStr}${champStr} | ` +
    `${entry.armyHash}`
  )
}
