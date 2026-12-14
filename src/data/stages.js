// Defensores do Castelo de Areia — Tabela de fases fixas (Etapa 1) e regras de geração (Etapa 2).
// JS puro, sem DOM/Phaser. Alinhado às regras de poder/posição/recompensa desde a Etapa 1.

import { ENEMIES } from './units.js';

export const STAGE_META = {
  1: { stageId: 1, shellCap: 30, expectedBudget: 40 },
  2: { stageId: 2, shellCap: 40, expectedBudget: 70 },
  3: { stageId: 3, shellCap: 50, expectedBudget: 110 },
  4: { stageId: 4, shellCap: 60, expectedBudget: 160 },
  5: { stageId: 5, shellCap: 0, expectedBudget: 220 },
};

export const FIXED_STAGE_COMPOSITIONS = {
  1: [
    { slotId: 'f1_cobra_1', enemyId: 'cobra', col: 1, row: 1, reward: 15 },
    { slotId: 'f1_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 15 },
  ],
  2: [
    { slotId: 'f2_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 16 },
    { slotId: 'f2_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 8 },
    { slotId: 'f2_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 8 },
    { slotId: 'f2_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 8 },
  ],
  3: [
    { slotId: 'f3_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 16 },
    { slotId: 'f3_coruja_1', enemyId: 'coruja', col: 0, row: 0, reward: 10 },
    { slotId: 'f3_coruja_2', enemyId: 'coruja', col: 3, row: 0, reward: 10 },
    { slotId: 'f3_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 7 },
    { slotId: 'f3_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 7 },
  ],
  4: [
    { slotId: 'f4_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 14 },
    { slotId: 'f4_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 12 },
    { slotId: 'f4_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 10 },
    { slotId: 'f4_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 10 },
    { slotId: 'f4_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 7 },
    { slotId: 'f4_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 7 },
  ],
  5: [
    { slotId: 'f5_javali_1', enemyId: 'javali', col: 1, row: 1, reward: 0 },
    { slotId: 'f5_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 0 },
    { slotId: 'f5_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 0 },
  ],
};

// Corte de contingência da Fase 4 (sem tatu): poder total 20, soma 60 pela fórmula proporcional.
export const FIXED_STAGE_COMPOSITIONS_NO_TATU = {
  4: [
    { slotId: 'f4_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 12 },
    { slotId: 'f4_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 12 },
    { slotId: 'f4_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 9 },
    { slotId: 'f4_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 9 },
    { slotId: 'f4_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 6 },
    { slotId: 'f4_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 6 },
    { slotId: 'f4_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 6 },
  ],
};

export function getStage(stageId) {
  return STAGE_META[String(stageId)] || null;
}

export const ENEMY_POWER_RULES = {
  cobra: { power: 2, maxPerStage: 3, row: 1 },      // Meio
  coruja: { power: 3, maxPerStage: 2, row: 0 },      // Fundo
  arvore: { power: 4, maxPerStage: 2, row: 2 },      // Frente
  tatu: { power: 5, maxPerStage: 2, row: 2 },        // Frente
};

// Regras de geração por fase (Etapa 2). Soma aceita com margem de 10% sobre o alvo.
export const STAGE_GENERATION_RULES = {
  1: { powerTarget: 4, sumMin: 4, sumMax: 4, allowed: ['cobra', 'arvore'], required: [] },
  2: { powerTarget: 10, sumMin: 9, sumMax: 11, allowed: ['cobra', 'arvore'], required: ['arvore'] },
  3: { powerTarget: 14, sumMin: 13, sumMax: 15, allowed: ['cobra', 'arvore', 'coruja'], required: ['coruja'] },
  4: { powerTarget: 24, sumMin: 22, sumMax: 26, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['tatu'] },
  5: { powerTarget: 4, sumMin: 4, sumMax: 4, allowed: ['cobra', 'arvore'], required: [] }, // escolta + Javali fixo
};

// Corte de contingência Fase 4 sem tatu (Etapa 2)
export const STAGE_GENERATION_RULES_NO_TATU = {
  4: { powerTarget: 20, sumMin: 18, sumMax: 22, allowed: ['cobra', 'arvore', 'coruja'], required: ['arvore', 'coruja'] },
};

export const ROW_LABELS = { 0: 'Fundo', 1: 'Meio', 2: 'Frente' };

// Validação estrutural pura (Etapa 1): não importa stageGenerator.js.
// Verifica shape de slots, casas inimigas 0..3 × 0..2 sem colisão, soma de reward === shellCap,
// e Javali Colossal fixo na Fase 5.
export function isValidStageCompositionShape(stageId, enemies) {
  const meta = STAGE_META[String(stageId)];
  if (!meta || !Array.isArray(enemies)) return false;

  const seenCells = new Set();
  let rewardSum = 0;
  let hasJavali = false;

  for (const slot of enemies) {
    if (!slot || typeof slot !== 'object') return false;
    if (typeof slot.slotId !== 'string' || !slot.slotId) return false;
    if (typeof slot.enemyId !== 'string' || !ENEMIES[slot.enemyId]) return false;
    if (!Number.isInteger(slot.col) || slot.col < 0 || slot.col > 3) return false;
    if (!Number.isInteger(slot.row) || slot.row < 0 || slot.row > 2) return false;
    if (!Number.isInteger(slot.reward) || slot.reward < 0) return false;

    const cellKey = `${slot.col},${slot.row}`;
    if (seenCells.has(cellKey)) return false;
    seenCells.add(cellKey);

    rewardSum += slot.reward;
    if (slot.enemyId === 'javali') hasJavali = true;
  }

  if (stageId === 5 && !hasJavali) return false;
  if (rewardSum !== meta.shellCap) return false;

  return true;
}

export function getSlotReward(stageId, slotId) {
  const composition = FIXED_STAGE_COMPOSITIONS[String(stageId)];
  if (!composition) return 0;
  const slot = composition.find((s) => s.slotId === slotId);
  return slot ? slot.reward : 0;
}
