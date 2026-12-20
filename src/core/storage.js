// Defensores do Castelo de Areia — Persistência síncrona e validação cirúrgica (JS puro, sem DOM/Phaser).
// Interface: load(): SaveState, save(state): void, clear(): void sobre localStorage (chave dca_save_v1).
// Encapsulado em try/catch com fallback em memória para modo privado/cota esgotada.

import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE, STAGE_META, paidKillKey } from '../data/stages.js';
import { DEFENDER_FAMILIES, MAX_TIER, VALID_DISCOVERED_KEYS } from '../data/units.js';
import { isValidStageComposition } from './stageGenerator.js';

export const STORAGE_KEY = 'dca_save_v1';
export const SCHEMA_VERSION = 4;
export const INITIAL_SHELLS = 40;
export const INITIAL_UNLOCKED_STAGE = 1;
export { MAX_STAGE };

export function createDefaultSave() {
  const stageCompositions = {};
  for (let s = 1; s <= MAX_STAGE; s += 1) {
    const key = String(s);
    stageCompositions[key] = FIXED_STAGE_COMPOSITIONS[key]
      ? [...FIXED_STAGE_COMPOSITIONS[key]]
      : [];
  }
  return {
    schemaVersion: SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    campaignSeed: Date.now() % 1000000,
    unlockedStage: INITIAL_UNLOCKED_STAGE,
    board: [],
    shells: INITIAL_SHELLS,
    paidKills: [],
    stageCompositions,
    discoveredUnits: [],
    muted: false,
    musicVolume: 0.35,
    sfxVolume: 1,
    showDamageNumbers: true,
    childNickname: '',
  };
}

function isIntegerIn(value, min, max) {
  return Number.isInteger(value) && value >= min && value <= max;
}

function isValidEnemySlot(slot) {
  return (
    slot &&
    typeof slot.slotId === 'string' &&
    slot.slotId.length > 0 &&
    typeof slot.enemyId === 'string' &&
    isIntegerIn(slot.col, 0, 3) &&
    isIntegerIn(slot.row, 0, 2) &&
    isIntegerIn(slot.reward, 0, 1000)
  );
}

function sanitizeStageCompositions(raw) {
  const result = {};
  let anyDiscarded = false;

  for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
    const key = String(stageId);
    const rawStage = raw && raw[key];
    const fixed = FIXED_STAGE_COMPOSITIONS[key];

    if (!Array.isArray(rawStage) || rawStage.length === 0) {
      result[key] = fixed ? [...fixed] : [];
      anyDiscarded = true;
      continue;
    }

    const seenCells = new Set();
    let rewardSum = 0;
    let valid = true;

    for (const slot of rawStage) {
      if (!isValidEnemySlot(slot)) {
        valid = false;
        break;
      }
      const cellKey = `${slot.col},${slot.row}`;
      if (seenCells.has(cellKey)) {
        valid = false;
        break;
      }
      seenCells.add(cellKey);
      rewardSum += slot.reward;
    }

    const metaShellCap = STAGE_META[key]?.shellCap;
    if (valid && rewardSum !== metaShellCap) valid = false;
    if (valid && !isValidStageComposition(stageId, rawStage)) valid = false;

    if (valid) {
      result[key] = rawStage.map((s) => ({ ...s }));
    } else {
      result[key] = fixed ? [...fixed] : [];
      anyDiscarded = true;
    }
  }

  return { result, anyDiscarded };
}

export function sanitizeSave(raw) {
  let discardedAnything = false;

  // 1. JSON inválido ou schemaVersion !== SCHEMA_VERSION → estado padrão limpo
  if (!raw || typeof raw !== 'object' || raw.schemaVersion !== SCHEMA_VERSION) {
    return { state: createDefaultSave(), discardedAnything: true };
  }

  const state = { ...createDefaultSave() };

  // 2. unlockedStage: inteiro clamped 1..MAX_STAGE (preservado mesmo se board for descartado)
  if (isIntegerIn(raw.unlockedStage, 1, MAX_STAGE)) {
    state.unlockedStage = raw.unlockedStage;
  } else {
    discardedAnything = true;
  }

  // 3. campaignSeed: inteiro não negativo válido
  if (isIntegerIn(raw.campaignSeed, 0, Number.MAX_SAFE_INTEGER)) {
    state.campaignSeed = raw.campaignSeed;
  } else {
    state.campaignSeed = Date.now() % 1000000;
    discardedAnything = true;
  }

  // 4. stageCompositions: validação campo a campo; fase inválida → composição fixa correspondente
  const compResult = sanitizeStageCompositions(raw.stageCompositions);
  state.stageCompositions = compResult.result;
  if (compResult.anyDiscarded) discardedAnything = true;

  // 5. board: mantém apenas entradas válidas (cell 0..11 sem duplicata, familyId válido, tier 1..MAX_TIER)
  const validBoard = [];
  const seenCells = new Set();
  if (Array.isArray(raw.board)) {
    for (const entry of raw.board) {
      if (
        entry &&
        isIntegerIn(entry.cell, 0, 11) &&
        !seenCells.has(entry.cell) &&
        DEFENDER_FAMILIES.includes(entry.familyId) &&
        isIntegerIn(entry.tier, 1, MAX_TIER)
      ) {
        seenCells.add(entry.cell);
        validBoard.push({ cell: entry.cell, familyId: entry.familyId, tier: entry.tier });
      } else {
        discardedAnything = true;
      }
    }
  } else {
    discardedAnything = true;
  }
  state.board = validBoard;

  // 6. paidKills: apenas chaves "<mundo>:<slotId>" correspondentes às stageCompositions efetivas
  const allSlotIds = new Set();
  for (const key of Object.keys(state.stageCompositions)) {
    const stageId = Number(key);
    for (const slot of state.stageCompositions[key]) {
      allSlotIds.add(paidKillKey(stageId, slot.slotId));
    }
  }
  if (Array.isArray(raw.paidKills)) {
    state.paidKills = raw.paidKills.filter((k) => typeof k === 'string' && allSlotIds.has(k));
  } else {
    state.paidKills = [];
    discardedAnything = true;
  }

  // 7. discoveredUnits: apenas chaves válidas "familyId:level"
  if (Array.isArray(raw.discoveredUnits)) {
    state.discoveredUnits = raw.discoveredUnits.filter((k) => typeof k === 'string' && VALID_DISCOVERED_KEYS.includes(k));
  } else {
    state.discoveredUnits = [];
    discardedAnything = true;
  }

  // 8. shells: inteiro >= 0 (fallback 0); muted: booleano (fallback false)
  state.shells = isIntegerIn(raw.shells, 0, Number.MAX_SAFE_INTEGER) ? raw.shells : 0;
  if (!(isIntegerIn(raw.shells, 0, Number.MAX_SAFE_INTEGER))) discardedAnything = true;
  state.muted = raw.muted === true || raw.muted === 'true' ? true : false;
  // Volumes 0..1 (fallback: música 0.35, efeitos 1)
  const clampVolume = (v, fallback) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
  state.musicVolume = clampVolume(raw.musicVolume, 0.35);
  state.sfxVolume = clampVolume(raw.sfxVolume, 1);
  state.showDamageNumbers =
    raw.showDamageNumbers === false || raw.showDamageNumbers === 'false' ? false : true;
  // childNickname: string, max 20 chars (fallback '')
  state.childNickname =
    typeof raw.childNickname === 'string' && raw.childNickname.length <= 20
      ? raw.childNickname
      : '';

  // 9. Trava anti-soft-lock: somente se descartou algo corrompido E board vazio E shells < 40 → shells = 40.
  // Save válido com tabuleiro vazio NÃO recebe complemento.
  if (discardedAnything && state.board.length === 0 && state.shells < INITIAL_SHELLS) {
    state.shells = INITIAL_SHELLS;
  }

  state.updatedAt = new Date().toISOString();
  return { state, discardedAnything };
}

export function createStorage(adapter = globalThis.localStorage) {
  let memoryStore = {};
  let memoryFailed = false;

  function tryAdapter(fn) {
    try {
      return fn();
    } catch (e) {
      memoryFailed = true;
      return null;
    }
  }

  return {
    load() {
      if (memoryFailed) {
        const memRaw = memoryStore[STORAGE_KEY];
        if (memRaw) {
          try {
            return sanitizeSave(JSON.parse(memRaw)).state;
          } catch (e) {
            return createDefaultSave();
          }
        }
        return createDefaultSave();
      }
      const raw = tryAdapter(() => adapter.getItem(STORAGE_KEY));
      if (raw === null) {
        if (memoryFailed && memoryStore[STORAGE_KEY]) {
          try {
            return sanitizeSave(JSON.parse(memoryStore[STORAGE_KEY])).state;
          } catch (e) {
            return createDefaultSave();
          }
        }
        return createDefaultSave();
      }
      try {
        const parsed = JSON.parse(raw);
        return sanitizeSave(parsed).state;
      } catch (e) {
        return createDefaultSave();
      }
    },
    save(state) {
      const toSave = {
        schemaVersion: SCHEMA_VERSION,
        updatedAt: new Date().toISOString(),
        campaignSeed: state.campaignSeed,
        unlockedStage: state.unlockedStage,
        board: Array.isArray(state.board)
          ? state.board.map((u) => ({ cell: u.cell, familyId: u.familyId, tier: u.tier ?? u.level ?? 1 }))
          : [],
        shells: state.shells,
        paidKills: Array.isArray(state.paidKills) ? [...state.paidKills] : [],
        stageCompositions: state.stageCompositions,
        discoveredUnits: Array.isArray(state.discoveredUnits) ? [...state.discoveredUnits] : [],
        muted: state.muted === true,
        musicVolume: state.musicVolume,
        sfxVolume: state.sfxVolume,
        showDamageNumbers: state.showDamageNumbers !== false,
        childNickname:
          typeof state.childNickname === 'string'
            ? state.childNickname.slice(0, 20)
            : '',
      };
      if (memoryFailed) {
        memoryStore[STORAGE_KEY] = JSON.stringify(toSave);
        return;
      }
      tryAdapter(() => adapter.setItem(STORAGE_KEY, JSON.stringify(toSave)));
      if (memoryFailed) {
        memoryStore[STORAGE_KEY] = JSON.stringify(toSave);
      }
    },
    clear() {
      if (memoryFailed) {
        memoryStore = {};
        return;
      }
      tryAdapter(() => adapter.removeItem(STORAGE_KEY));
    },
  };
}
