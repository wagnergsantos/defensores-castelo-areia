// Defensores do Castelo de Areia — Regras de fusão (JS puro, sem DOM/Phaser)
// Escada V2: fusão genérica por mesma família e mesmo tier (1..6), respeitando trava de mundo (Dia <= 3, Noite <= 6).

import { DEFENDER_CATALOG, MAX_TIER, maxTierForWorld } from './units.js';

function readTier(unit) {
  return unit?.tier ?? unit?.level;
}

export function recipeKey(unitA, unitB) {
  const a = `${unitA.familyId}:${readTier(unitA)}`;
  const b = `${unitB.familyId}:${readTier(unitB)}`;
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

export function isMergeBlockedByWorld(unitA, unitB, world = 'dia') {
  if (!unitA || !unitB) return false;
  if (unitA.familyId !== unitB.familyId || !DEFENDER_CATALOG[unitA.familyId]) return false;
  const tierA = readTier(unitA);
  const tierB = readTier(unitB);
  if (!Number.isInteger(tierA) || tierA !== tierB) return false;
  return tierA >= maxTierForWorld(world) && tierA < MAX_TIER;
}

export function findMergeResult(unitA, unitB, { world = 'dia' } = {}) {
  if (!unitA || !unitB) return null;
  if (unitA.familyId !== unitB.familyId || !DEFENDER_CATALOG[unitA.familyId]) return null;
  const tierA = readTier(unitA);
  const tierB = readTier(unitB);
  if (!Number.isInteger(tierA) || tierA !== tierB) return null;
  const maxTier = maxTierForWorld(world);
  if (tierA < 1 || tierA >= maxTier) return null;
  return { familyId: unitA.familyId, tier: tierA + 1 };
}

export function canMerge(unitA, unitB, options = {}) {
  return findMergeResult(unitA, unitB, options) !== null;
}
