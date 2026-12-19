// Defensores do Castelo de Areia — Regras puras de economia (JS puro, sem DOM/Phaser).
// Importa tabelas estáticas via ESM; não depende de navegador.

import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE, paidKillKey } from '../data/stages.js';
import { getUnitSellValue } from '../data/units.js';
import { findBuyCell, placeUnit, getUnitAt } from './board.js';

export const INITIAL_SHELLS = 40;
export const BUY_COST = 10;
export const DEFEAT_FLOOR_SHELLS = 10;
export const PREP_MIN_SHELLS = 10;
export { MAX_STAGE, paidKillKey };

// Pode comprar unidade: modo PREP, conchas >= 10, tabuleiro não cheio.
export function canBuyUnit(state) {
  if (state.mode !== 'PREP') return { ok: false, reason: 'not_prep' };
  if (state.shells < BUY_COST) return { ok: false, reason: 'not_enough_shells' };
  if (state.board.length >= 12) return { ok: false, reason: 'board_full' };
  return { ok: true };
}

// Em PREP: se tabuleiro vazio e shells < 10, completa para 10.
export function ensurePrepMinimumShells(state) {
  const next = { ...state };
  if (next.mode === 'PREP' && next.board.length === 0 && next.shells < PREP_MIN_SHELLS) {
    next.shells = PREP_MIN_SHELLS;
  }
  return next;
}

// Aplica compra: retorna { ok, state, placedCell?, reason? }. Registra defensor em discoveredUnits.
export function applyPurchase(state, familyId) {
  const check = canBuyUnit(state);
  if (!check.ok) return { ok: false, state, reason: check.reason };

  // Importação local para evitar ciclo (board.js duplica receitas; economy pode importar board)
  // board.js não importa economy.js, então import direto é seguro.
  const cell = findBuyCell(state.board, familyId);
  if (cell === -1) return { ok: false, state, reason: 'board_full' };

  const next = {
    ...state,
    shells: state.shells - BUY_COST,
    board: placeUnit(state.board, cell, familyId, 1),
    discoveredUnits: addDiscovered(state.discoveredUnits, `${familyId}:1`),
  };
  return { ok: true, state: next, placedCell: cell };
}

// Aplica venda: devolve 50% do total investido. Retorna { ok, state, sellValue? }.
export function applySell(state, cell) {
  if (state.mode !== 'PREP') return { ok: false, state, reason: 'not_prep' };

  const unit = getUnitAt(state.board, cell);
  if (!unit) return { ok: false, state, reason: 'no_unit' };

  const sellValue = getUnitSellValue(unit.tier ?? unit.level ?? 1);
  const next = {
    ...state,
    shells: state.shells + sellValue,
    board: state.board.filter((u) => u.cell !== cell),
    selectedCell: state.selectedCell === cell ? null : state.selectedCell,
  };
  return { ok: true, state: next, sellValue };
}

// Primeira vez que um slot cai: paga reward se ainda não pago. Consulta stageCompositions do estado (fallback fixo).
export function applyFirstTimeKillReward(state, stageId, slotId) {
  const composition =
    (state.stageCompositions && state.stageCompositions[String(stageId)]) ||
    FIXED_STAGE_COMPOSITIONS[String(stageId)] ||
    [];
  const slot = composition.find((s) => s.slotId === slotId);
  if (!slot) return { ok: false, state, paid: 0 };
  const key = paidKillKey(stageId, slotId);
  if (state.paidKills && state.paidKills.includes(key)) return { ok: false, state, paid: 0 };

  const next = {
    ...state,
    shells: state.shells + slot.reward,
    paidKills: [...(state.paidKills || []), key],
  };
  return { ok: true, state: next, paid: slot.reward };
}

// Resultado pós-batalha.
// WIN: desbloqueia até Math.min(5, unlockedStage + 1).
// LOSS: garante shells = Math.max(shells, DEFEAT_FLOOR_SHELLS) sem limite por fase.
export function applyPostBattleOutcome(state, outcome) {
  const next = { ...state };
  if (outcome === 'WIN') {
    next.unlockedStage = Math.min(MAX_STAGE, next.unlockedStage + 1);
  } else if (outcome === 'LOSS') {
    if (next.shells < DEFEAT_FLOOR_SHELLS) next.shells = DEFEAT_FLOOR_SHELLS;
  }
  return next;
}

function addDiscovered(discovered, key) {
  if (!discovered) return [key];
  if (discovered.includes(key)) return discovered;
  return [...discovered, key];
}
