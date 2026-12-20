// Defensores do Castelo de Areia — GameStore central (JS puro, zero DOM/Phaser).
// Gerencia PREP, BATTLE, RESULT, VIEW_SHARED, ALBUM. Emite eventos para UI e ArenaScene.
// Não chama history.replaceState (fronteira de camada: UI cuida da URL).

import { createStorage } from './storage.js';
import { applyPurchase, applySell, applyFirstTimeKillReward, applyPostBattleOutcome, canBuyUnit, ensurePrepMinimumShells } from './economy.js';
import { moveOrMergeOrSwap as boardMoveOrMergeOrSwap, findBuyCell, placeUnit, removeUnitAt, getMergeableCells } from './board.js';
import { generateCampaignStages } from './stageGenerator.js';
import { FIXED_STAGE_COMPOSITIONS, MAX_STAGE, paidKillKey } from '../data/stages.js';
import { DAY_MAX_STAGE, worldOfStage, tierToSpeciesLevel } from '../data/units.js';
import { MAX_BATTLE_MS } from './sim.js';

export const MODE_PREP = 'PREP';
export const MODE_BATTLE = 'BATTLE';
export const MODE_RESULT = 'RESULT';
export const MODE_VIEW_SHARED = 'VIEW_SHARED';

export const EVENT_INIT = 'INIT';
export const EVENT_BUY = 'BUY';
export const EVENT_MERGE = 'MERGE';
export const EVENT_MOVE = 'MOVE';
export const EVENT_SWAP = 'SWAP';
export const EVENT_SELL = 'SELL';
export const EVENT_SELECT = 'SELECT';
export const EVENT_BATTLE_START = 'BATTLE_START';
export const EVENT_BATTLE_TIME = 'BATTLE_TIME';
export const EVENT_BOSS_HP = 'BOSS_HP';
export const EVENT_BATTLE_END = 'BATTLE_END';
export const EVENT_PREP = 'PREP';
export const EVENT_ALBUM = 'ALBUM';
export const EVENT_SHARED_VIEW = 'SHARED_VIEW';
export const EVENT_MUTE = 'MUTE';
export const EVENT_VOLUME = 'VOLUME';
export const EVENT_PAUSE = 'PAUSE';
export const EVENT_RESET = 'RESET';
export const EVENT_DEBUG = 'DEBUG';

export function createGameStore({
  storage,
  initialMode = MODE_PREP,
  sharedBoard = null,
  debugEnabled = false,
  debugStage = null,
  debugBoard = null,
  useStageGenerator = true,
} = {}) {
  const store = storage || createStorage();
  const saved = store.load();

  const initialStage =
    debugEnabled && Number.isInteger(debugStage) && debugStage >= 1 && debugStage <= MAX_STAGE
      ? debugStage
      : saved.unlockedStage;
  const initialBoard =
    debugEnabled && Array.isArray(debugBoard) && debugBoard.length > 0
      ? debugBoard.map((u) => ({ ...u }))
      : saved.board.map((u) => ({ ...u }));

  // hasCompletedFirstBattle: apenas em sessão (não gravado no save)
  const hasCompletedFirstBattle = initialStage > 1 || (saved.paidKills && saved.paidKills.length > 0);

  // Etapas: quando useStageGenerator está ativo (Etapa 2), o resetProgress sorteia
  // composições via stageGenerator.generateCampaignStages. Caso contrário, usa as
  // composições fixas de FIXED_STAGE_COMPOSITIONS_DEFAULT (Etapa 1).
  const useStageGen = useStageGenerator;

  let state = {
    mode: initialMode,
    unlockedStage: initialStage,
    board: initialBoard,
    shells: saved.shells,
    paidKills: saved.paidKills ? [...saved.paidKills] : [],
    stageCompositions: JSON.parse(JSON.stringify(saved.stageCompositions || {})),
    campaignSeed: saved.campaignSeed,
    discoveredUnits: saved.discoveredUnits ? [...saved.discoveredUnits] : [],
    muted: saved.muted === true,
    musicVolume: saved.musicVolume ?? 0.35,
    sfxVolume: saved.sfxVolume ?? 1,
    showDamageNumbers: saved.showDamageNumbers !== false,
    childNickname: saved.childNickname || '',
    paused: false,
    selectedCell: null,
    albumOpen: false,
    sharedBoard: sharedBoard || null,
    speedMultiplier: debugEnabled ? 2 : 1,
    bossHp: null,
    battleTimeLeftMs: null,
    lastResult: null,
    hasCompletedFirstBattle,
    snapshotPreBattle: null, // cópia imutável do board de PREP
  };

  const listeners = new Set();

  function emit(event, nextState) {
    const snap = getState();
    for (const fn of listeners) {
      try {
        fn(snap, event);
      } catch (e) {
        // listener não derruba o store
      }
    }
    // Persistência controlada: salvar imediatamente em BATTLE_END, PREP e após ações de preparo
    const persistEvents = [EVENT_BATTLE_END, EVENT_PREP, EVENT_BUY, EVENT_MERGE, EVENT_MOVE, EVENT_SWAP, EVENT_SELL, EVENT_MUTE, EVENT_VOLUME, EVENT_RESET];
    if (persistEvents.includes(event) && state.mode !== MODE_VIEW_SHARED) {
      store.save(getState());
    }
  }

  function getState() {
    return {
      mode: state.mode,
      unlockedStage: state.unlockedStage,
      board: state.board.map((u) => ({ ...u })),
      shells: state.shells,
      paidKills: [...state.paidKills],
      stageCompositions: JSON.parse(JSON.stringify(state.stageCompositions)),
      campaignSeed: state.campaignSeed,
      discoveredUnits: [...state.discoveredUnits],
      muted: state.muted,
      musicVolume: state.musicVolume,
      sfxVolume: state.sfxVolume,
      showDamageNumbers: state.showDamageNumbers,
      childNickname: state.childNickname,
      paused: state.paused,
      selectedCell: state.selectedCell,
      albumOpen: state.albumOpen,
      sharedBoard: state.sharedBoard ? [...state.sharedBoard] : null,
      speedMultiplier: state.speedMultiplier,
      bossHp: state.bossHp ? { ...state.bossHp } : null,
      battleTimeLeftMs: state.battleTimeLeftMs,
      lastResult: state.lastResult,
      hasCompletedFirstBattle: state.hasCompletedFirstBattle,
    };
  }

  function subscribe(listener) {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  }

  // ---- Ações de preparo (exclusivamente em PREP) ----

  function buyUnit(familyId) {
    if (state.paused) return { ok: false, reason: 'paused' };
    if (state.mode !== MODE_PREP) return { ok: false, reason: 'not_prep' };
    const check = canBuyUnit(getState());
    if (!check.ok) return { ok: false, reason: check.reason };

    const cell = findBuyCell(state.board, familyId);
    if (cell === -1) return { ok: false, reason: 'board_full' };

    const next = {
      ...state,
      shells: state.shells - 10,
      board: placeUnit(state.board, cell, familyId, 1),
      selectedCell: cell,
      discoveredUnits: addDiscovered(state.discoveredUnits, `${familyId}:1`),
    };
    state = ensurePrepMinimumShells(next);
    emit(EVENT_BUY, state);
    return { ok: true, placedCell: cell };
  }

  function moveOrMergeOrSwap(fromCell, toCell) {
    if (state.paused) return { ok: false, reason: 'paused' };
    if (state.mode !== MODE_PREP) return { ok: false, reason: 'not_prep' };
    const world = worldOfStage(state.unlockedStage);
    const result = boardMoveOrMergeOrSwap(state.board, fromCell, toCell, { world });
    if (result.action === 'NOOP') return { ok: false, reason: 'noop' };

    const next = {
      ...state,
      board: result.board,
      selectedCell: null,
    };

    if (result.action === 'MERGE') {
      const speciesLvl = tierToSpeciesLevel(result.mergedUnit.tier);
      next.discoveredUnits = addDiscovered(
        state.discoveredUnits,
        `${result.mergedUnit.familyId}:${speciesLvl}`
      );
      state = ensurePrepMinimumShells(next);
      emit(EVENT_MERGE, state);
      return { ok: true, action: 'MERGE', mergedUnit: result.mergedUnit };
    }
    if (result.action === 'SWAP') {
      state = ensurePrepMinimumShells(next);
      emit(EVENT_SWAP, state);
      return {
        ok: true,
        action: 'SWAP',
        ...(result.mergeBlockedByWorld ? { mergeBlockedByWorld: true } : {}),
      };
    }
    state = ensurePrepMinimumShells(next);
    emit(EVENT_MOVE, state);
    return { ok: true, action: 'MOVE' };
  }

  function selectCell(cell) {
    if (state.paused) return { ok: false, reason: 'paused' };
    if (state.mode !== MODE_PREP) return { ok: false, reason: 'not_prep' };
    const unit = getUnitAt(state.board, cell);
    state = { ...state, selectedCell: unit ? cell : null };
    emit(EVENT_SELECT, state);
    return { ok: true, selectedCell: state.selectedCell };
  }

  function sellUnit(cell) {
    if (state.paused) return { ok: false, reason: 'paused' };
    if (state.mode !== MODE_PREP) return { ok: false, reason: 'not_prep' };
    const result = applySell(state, cell);
    if (!result.ok) return { ok: false, reason: result.reason };
    state = ensurePrepMinimumShells(result.state);
    emit(EVENT_SELL, state);
    return { ok: true, sellValue: result.sellValue };
  }

  // ---- Batalha ----

  function startBattle() {
    if (state.paused) return { ok: false, reason: 'paused' };
    if (state.mode !== MODE_PREP) return { ok: false, reason: 'not_prep' };
    if (state.board.length === 0) return { ok: false, reason: 'empty_board' };

    // Snapshot imutável do board pré-batalha
    state = {
      ...state,
      mode: MODE_BATTLE,
      battleTimeLeftMs: MAX_BATTLE_MS,
      snapshotPreBattle: state.board.map((u) => ({ ...u })),
      selectedCell: null,
    };
    emit(EVENT_BATTLE_START, state);
    return { ok: true };
  }

  function setBossHp(hp, maxHp, name = 'Chefe') {
    state = { ...state, bossHp: { hp: Math.max(0, hp), maxHp, name } };
    emit(EVENT_BOSS_HP, state);
  }

  function setBattleTimeLeft(ms) {
    const nextMs = Math.max(0, Math.round(ms));
    if (
      state.battleTimeLeftMs !== null &&
      Math.ceil(nextMs / 1000) === Math.ceil(state.battleTimeLeftMs / 1000)
    ) {
      return;
    }
    state = { ...state, battleTimeLeftMs: nextMs };
    emit(EVENT_BATTLE_TIME, state);
  }

  // Chama ArenaScene ao receber BATTLE_END. Credita abates inéditos em qualquer resultado,
  // depois aplica piso de 10 em derrota e desbloqueia próxima fase em vitória.
  function finishBattle({ outcome, killedSlotIds, elapsedMs = null, alliesAlive = null, enemiesAlive = null }) {
    if (state.mode !== MODE_BATTLE) return { ok: false, reason: 'not_battle' };

    let next = { ...state, mode: MODE_RESULT, bossHp: null, battleTimeLeftMs: null, paused: false };

    // Creditar abates inéditos de killedSlotIds (vitória ou derrota), antes de aplicar outcome
    if (killedSlotIds && killedSlotIds.length > 0) {
      for (const slotId of killedSlotIds) {
        // Buscar reward da composição da fase atual (antes de desbloquear próxima)
        const composition = next.stageCompositions[String(next.unlockedStage)] || [];
        const slot = composition.find((s) => s.slotId === slotId);
        const killKey = paidKillKey(next.unlockedStage, slotId);
        if (slot && !next.paidKills.includes(killKey)) {
          next.shells += slot.reward;
          next.paidKills.push(killKey);
        }
      }
    }

    // Aplicar resultado pós-batalha (WIN desbloqueia fase; LOSS garante piso de 10)
    const stageIdWon = next.unlockedStage; // fase que foi disputada (antes de possível desbloqueio)
    next = applyPostBattleOutcome(next, outcome);

    next.lastResult = {
      outcome,
      stageId: stageIdWon,
      shells: next.shells,
      isDayChampion: outcome === 'WIN' && stageIdWon === DAY_MAX_STAGE,
      isChampion: outcome === 'WIN' && stageIdWon === MAX_STAGE,
      killedSlotIds: killedSlotIds || [],
      elapsedMs,
      alliesAlive,
      enemiesAlive,
    };
    next.hasCompletedFirstBattle = true;

    // Restaurar board pré-batalha intacto com vida cheia (sim é desacoplado; board representa formação)
    next.board = next.snapshotPreBattle ? [...next.snapshotPreBattle] : next.board;
    delete next.snapshotPreBattle;

    state = next;
    emit(EVENT_BATTLE_END, state);
    return { ok: true, outcome, lastResult: next.lastResult };
  }

  function retryOrContinue() {
    if (state.mode !== MODE_RESULT) return { ok: false, reason: 'not_result' };
    state = { ...state, mode: MODE_PREP, lastResult: null, selectedCell: null };
    state = ensurePrepMinimumShells(state);
    emit(EVENT_PREP, state);
    return { ok: true };
  }

  function toggleMute() {
    state = { ...state, muted: !state.muted };
    emit(EVENT_MUTE, state);
    return { ok: true, muted: state.muted };
  }

  function setVolume(kind, value) {
    if (kind !== 'music' && kind !== 'sfx') return { ok: false, reason: 'invalid_kind' };
    const volume = Math.min(1, Math.max(0, Number(value) || 0));
    state = kind === 'music' ? { ...state, musicVolume: volume } : { ...state, sfxVolume: volume };
    emit(EVENT_VOLUME, state);
    return { ok: true, kind, volume };
  }

  function setChildNickname(nickname) {
    const name = String(nickname || '').slice(0, 20);
    state = { ...state, childNickname: name };
    emit(EVENT_VOLUME, state); // reutiliza persistência de volume/mute
    return { ok: true, childNickname: name };
  }

  function toggleDamageNumbers() {
    state = { ...state, showDamageNumbers: !state.showDamageNumbers };
    emit(EVENT_VOLUME, state); // reutiliza persistência de preferências (igual a setChildNickname)
    return { ok: true, showDamageNumbers: state.showDamageNumbers };
  }

  function setPaused(paused) {
    const next = Boolean(paused);
    if (state.paused === next) return { ok: true, paused: state.paused };
    state = { ...state, paused: next };
    emit(EVENT_PAUSE, state);
    return { ok: true, paused: state.paused };
  }

  // Recomeçar: bloqueado durante BATTLE. Gera nova campaignSeed, novas stageCompositions, zera paidKills.
  // Quando useStageGen está ativo (Etapa 2), sorteia composições por nível de poder a partir da nova semente.
  function resetProgress() {
    if (state.mode === MODE_BATTLE) return { ok: false, reason: 'battle_in_progress' };
    const campaignSeed = Date.now() % 1000000;
    const stageCompositions = useStageGen
      ? generateCampaignStages(campaignSeed)
      : JSON.parse(JSON.stringify(FIXED_STAGE_COMPOSITIONS));
    state = {
      mode: MODE_PREP,
      unlockedStage: 1,
      board: [],
      shells: 40,
      paidKills: [],
      stageCompositions,
      campaignSeed,
      discoveredUnits: [],
      muted: state.muted,
      musicVolume: state.musicVolume,
      sfxVolume: state.sfxVolume,
      showDamageNumbers: state.showDamageNumbers,
      childNickname: state.childNickname,
      paused: false,
      selectedCell: null,
      albumOpen: false,
      sharedBoard: null,
      speedMultiplier: state.speedMultiplier,
      bossHp: null,
      battleTimeLeftMs: null,
      lastResult: null,
      hasCompletedFirstBattle: false,
      snapshotPreBattle: null,
    };
    emit(EVENT_RESET, state);
    return { ok: true };
  }

  function openAlbum() {
    state = { ...state, albumOpen: true };
    emit(EVENT_ALBUM, state);
  }

  function closeAlbum() {
    state = { ...state, albumOpen: false };
    emit(EVENT_ALBUM, state);
  }

  function enterSharedView(sharedBoard) {
    state = { ...state, mode: MODE_VIEW_SHARED, sharedBoard: sharedBoard ? [...sharedBoard] : null, selectedCell: null };
    emit(EVENT_SHARED_VIEW, state);
  }

  function exitSharedView() {
    // Apenas transição de estado. A limpeza da URL é feita pela camada UI (hud.js/main.js).
    state = { ...state, mode: MODE_PREP, sharedBoard: null, selectedCell: null };
    emit(EVENT_PREP, state);
  }

  function setSpeedMultiplier(multiplier) {
    state = { ...state, speedMultiplier: multiplier };
    emit(EVENT_DEBUG, state);
  }

  function debugAddShells(amount = 50) {
    if (!debugEnabled) return { ok: false, reason: 'debug_not_enabled' };
    state = { ...state, shells: state.shells + amount };
    emit(EVENT_DEBUG, state);
    return { ok: true };
  }

  function debugSkipStage() {
    if (!debugEnabled) return { ok: false, reason: 'debug_not_enabled' };
    state = { ...state, unlockedStage: Math.min(MAX_STAGE, state.unlockedStage + 1) };
    emit(EVENT_DEBUG, state);
    return { ok: true };
  }

  return {
    getState,
    subscribe,
    buyUnit,
    moveOrMergeOrSwap,
    selectCell,
    sellUnit,
    startBattle,
    setBossHp,
    setBattleTimeLeft,
    finishBattle,
    retryOrContinue,
    toggleMute,
    setVolume,
    setChildNickname,
    toggleDamageNumbers,
    setPaused,
    resetProgress,
    openAlbum,
    closeAlbum,
    enterSharedView,
    exitSharedView,
    setSpeedMultiplier,
    debugAddShells,
    debugSkipStage,
  };
}

function getUnitAt(board, cell) {
  return board.find((u) => u.cell === cell);
}

function addDiscovered(discovered, key) {
  if (!discovered) return [key];
  if (discovered.includes(key)) return discovered;
  return [...discovered, key];
}
