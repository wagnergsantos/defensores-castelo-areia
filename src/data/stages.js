// Defensores do Castelo de Areia — Tabela de fases fixas (Etapa 1) e regras de geração (Etapa 2).
// JS puro, sem DOM/Phaser. Alinhado às regras de poder/posição/recompensa desde a Etapa 1.

import { ENEMIES, ENEMY_CATALOG, worldOfStage } from './units.js';

export const MAX_STAGE = 20;

export function paidKillKey(stageId, slotId) {
  return `${worldOfStage(stageId)}:${slotId}`;
}

export const STAGE_META = {
  1: { stageId: 1, shellCap: 30, expectedBudget: 40, enemyMult: 0.74, enemyStars: 1 },
  2: { stageId: 2, shellCap: 40, expectedBudget: 70, enemyMult: 0.78, enemyStars: 1 },
  3: { stageId: 3, shellCap: 50, expectedBudget: 110, enemyMult: 0.76, enemyStars: 1 },
  4: { stageId: 4, shellCap: 60, expectedBudget: 160, enemyMult: 0.72, enemyStars: 1 },
  5: { stageId: 5, shellCap: 40, expectedBudget: 220, enemyMult: 0.74, bossMult: 0.71, enemyStars: 1, bossStars: 2, bossId: 'javali' },
  6: { stageId: 6, shellCap: 30, expectedBudget: 260, enemyMult: 1.14, enemyStars: 2 },
  7: { stageId: 7, shellCap: 30, expectedBudget: 290, enemyMult: 1.18, enemyStars: 2 },
  8: { stageId: 8, shellCap: 40, expectedBudget: 320, enemyMult: 1.24, enemyStars: 2 },
  9: { stageId: 9, shellCap: 40, expectedBudget: 360, enemyMult: 1.36, enemyStars: 2 },
  10: { stageId: 10, shellCap: 60, expectedBudget: 400, enemyMult: 0.93, bossMult: 0.66, enemyStars: 3, bossStars: 3, bossId: 'javali_rei' },
  11: { stageId: 11, shellCap: 60, expectedBudget: 460, enemyMult: 1.85, enemyStars: 2 },
  12: { stageId: 12, shellCap: 70, expectedBudget: 520, enemyMult: 1.90, enemyStars: 2 },
  13: { stageId: 13, shellCap: 70, expectedBudget: 590, enemyMult: 1.85, enemyStars: 2 },
  14: { stageId: 14, shellCap: 80, expectedBudget: 660, enemyMult: 1.88, enemyStars: 2 },
  15: { stageId: 15, shellCap: 90, expectedBudget: 740, enemyMult: 1.45, bossMult: 1.45, enemyStars: 2, bossStars: 3, bossId: 'javali' },
  16: { stageId: 16, shellCap: 100, expectedBudget: 830, enemyMult: 2.08, enemyStars: 3 },
  17: { stageId: 17, shellCap: 110, expectedBudget: 930, enemyMult: 2.15, enemyStars: 3 },
  18: { stageId: 18, shellCap: 90, expectedBudget: 1040, enemyMult: 1.90, enemyStars: 3 },
  19: { stageId: 19, shellCap: 100, expectedBudget: 1130, enemyMult: 1.90, enemyStars: 3 },
  20: { stageId: 20, shellCap: 0, expectedBudget: 1230, enemyMult: 1.45, bossMult: 1.08, enemyStars: 3, bossStars: 3, bossId: 'javali_rei' },
};

export const FIXED_STAGE_COMPOSITIONS = {
  1: [
    { slotId: 'f1_cobra_1', enemyId: 'cobra', col: 1, row: 1, reward: 15 },
    { slotId: 'f1_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 15 },
  ],
  2: [
    { slotId: 'f2_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 19 },
    { slotId: 'f2_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 7 },
    { slotId: 'f2_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 7 },
    { slotId: 'f2_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 7 },
  ],
  3: [
    { slotId: 'f3_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 18 },
    { slotId: 'f3_coruja_1', enemyId: 'coruja', col: 0, row: 0, reward: 11 },
    { slotId: 'f3_coruja_2', enemyId: 'coruja', col: 3, row: 0, reward: 11 },
    { slotId: 'f3_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 5 },
    { slotId: 'f3_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 5 },
  ],
  4: [
    { slotId: 'f4_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 9 },
    { slotId: 'f4_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 9 },
    { slotId: 'f4_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 13 },
    { slotId: 'f4_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 11 },
    { slotId: 'f4_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 9 },
    { slotId: 'f4_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 9 },
  ],
  5: [
    { slotId: 'f5_javali_1', enemyId: 'javali', col: 1, row: 1, reward: 28 },
    { slotId: 'f5_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 6 },
    { slotId: 'f5_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 6 },
  ],
  6: [
    { slotId: 'f6_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 4 },
    { slotId: 'f6_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 4 },
    { slotId: 'f6_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 9 },
    { slotId: 'f6_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 5 },
    { slotId: 'f6_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 4 },
    { slotId: 'f6_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 4 },
  ],
  7: [
    { slotId: 'f7_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 4 },
    { slotId: 'f7_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 4 },
    { slotId: 'f7_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 5 },
    { slotId: 'f7_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 5 },
    { slotId: 'f7_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 2 },
    { slotId: 'f7_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 2 },
    { slotId: 'f7_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 4 },
    { slotId: 'f7_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 4 },
  ],
  8: [
    { slotId: 'f8_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 5 },
    { slotId: 'f8_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 5 },
    { slotId: 'f8_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 8 },
    { slotId: 'f8_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 6 },
    { slotId: 'f8_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 2 },
    { slotId: 'f8_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 2 },
    { slotId: 'f8_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 2 },
    { slotId: 'f8_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 5 },
    { slotId: 'f8_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 5 },
  ],
  9: [
    { slotId: 'f9_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 5 },
    { slotId: 'f9_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 5 },
    { slotId: 'f9_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 8 },
    { slotId: 'f9_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 6 },
    { slotId: 'f9_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 2 },
    { slotId: 'f9_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 2 },
    { slotId: 'f9_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 2 },
    { slotId: 'f9_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 5 },
    { slotId: 'f9_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 5 },
  ],
  10: [
    { slotId: 'f10_javali_rei_1', enemyId: 'javali_rei', col: 1, row: 1, reward: 29 },
    { slotId: 'f10_arvore_1', enemyId: 'arvore', col: 0, row: 2, reward: 9 },
    { slotId: 'f10_tatu_1', enemyId: 'tatu', col: 3, row: 2, reward: 9 },
    { slotId: 'f10_coruja_1', enemyId: 'coruja', col: 3, row: 0, reward: 9 },
    { slotId: 'f10_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 2 },
    { slotId: 'f10_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 2 },
  ],
  11: [
    { slotId: 'f11_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 13 },
    { slotId: 'f11_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 13 },
    { slotId: 'f11_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 13 },
    { slotId: 'f11_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 13 },
    { slotId: 'f11_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 4 },
    { slotId: 'f11_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 4 },
  ],
  12: [
    { slotId: 'f12_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 15 },
    { slotId: 'f12_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 13 },
    { slotId: 'f12_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 13 },
    { slotId: 'f12_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 13 },
    { slotId: 'f12_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 13 },
    { slotId: 'f12_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 3 },
  ],
  13: [
    { slotId: 'f13_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 15 },
    { slotId: 'f13_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 11 },
    { slotId: 'f13_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 11 },
    { slotId: 'f13_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 11 },
    { slotId: 'f13_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 11 },
    { slotId: 'f13_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 11 },
  ],
  14: [
    { slotId: 'f14_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 14 },
    { slotId: 'f14_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 12 },
    { slotId: 'f14_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 12 },
    { slotId: 'f14_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 12 },
    { slotId: 'f14_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 3 },
    { slotId: 'f14_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 3 },
    { slotId: 'f14_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 12 },
    { slotId: 'f14_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 12 },
  ],
  15: [
    { slotId: 'f15_javali_1', enemyId: 'javali', col: 1, row: 1, reward: 40 },
    { slotId: 'f15_arvore_1', enemyId: 'arvore', col: 0, row: 2, reward: 20 },
    { slotId: 'f15_coruja_1', enemyId: 'coruja', col: 0, row: 0, reward: 20 },
    { slotId: 'f15_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 5 },
    { slotId: 'f15_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 5 },
  ],
  16: [
    { slotId: 'f16_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 19 },
    { slotId: 'f16_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 15 },
    { slotId: 'f16_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 15 },
    { slotId: 'f16_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 15 },
    { slotId: 'f16_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 3 },
    { slotId: 'f16_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 3 },
    { slotId: 'f16_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 15 },
    { slotId: 'f16_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 15 },
  ],
  17: [
    { slotId: 'f17_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 18 },
    { slotId: 'f17_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 16 },
    { slotId: 'f17_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 16 },
    { slotId: 'f17_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 16 },
    { slotId: 'f17_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 4 },
    { slotId: 'f17_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 4 },
    { slotId: 'f17_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 4 },
    { slotId: 'f17_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 16 },
    { slotId: 'f17_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 16 },
  ],
  18: [
    { slotId: 'f18_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 15 },
    { slotId: 'f18_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 12 },
    { slotId: 'f18_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 12 },
    { slotId: 'f18_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 12 },
    { slotId: 'f18_arvore_3', enemyId: 'arvore', col: 1, row: 1, reward: 12 },
    { slotId: 'f18_cobra_1', enemyId: 'cobra', col: 2, row: 1, reward: 3 },
    { slotId: 'f18_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 12 },
    { slotId: 'f18_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 12 },
  ],
  19: [
    { slotId: 'f19_tatu_1', enemyId: 'tatu', col: 0, row: 2, reward: 19 },
    { slotId: 'f19_tatu_2', enemyId: 'tatu', col: 3, row: 2, reward: 12 },
    { slotId: 'f19_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 12 },
    { slotId: 'f19_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 12 },
    { slotId: 'f19_arvore_3', enemyId: 'arvore', col: 1, row: 1, reward: 12 },
    { slotId: 'f19_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 3 },
    { slotId: 'f19_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 3 },
    { slotId: 'f19_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 3 },
    { slotId: 'f19_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 12 },
    { slotId: 'f19_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 12 },
  ],
  20: [
    { slotId: 'f20_javali_rei_1', enemyId: 'javali_rei', col: 1, row: 1, reward: 0 },
    { slotId: 'f20_arvore_1', enemyId: 'arvore', col: 0, row: 2, reward: 0 },
    { slotId: 'f20_tatu_1', enemyId: 'tatu', col: 3, row: 2, reward: 0 },
    { slotId: 'f20_coruja_1', enemyId: 'coruja', col: 0, row: 0, reward: 0 },
    { slotId: 'f20_coruja_2', enemyId: 'coruja', col: 3, row: 0, reward: 0 },
    { slotId: 'f20_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 0 },
    { slotId: 'f20_cobra_2', enemyId: 'cobra', col: 3, row: 1, reward: 0 },
  ],
};

// Corte de contingência da Fase 4 (sem tatu): poder total 24 (2×5 + 2×4 + 3×2), soma 60 pela fórmula proporcional.
export const FIXED_STAGE_COMPOSITIONS_NO_TATU = {
  4: [
    { slotId: 'f4_arvore_1', enemyId: 'arvore', col: 1, row: 2, reward: 14 },
    { slotId: 'f4_arvore_2', enemyId: 'arvore', col: 2, row: 2, reward: 12 },
    { slotId: 'f4_coruja_1', enemyId: 'coruja', col: 1, row: 0, reward: 10 },
    { slotId: 'f4_coruja_2', enemyId: 'coruja', col: 2, row: 0, reward: 10 },
    { slotId: 'f4_cobra_1', enemyId: 'cobra', col: 0, row: 1, reward: 5 },
    { slotId: 'f4_cobra_2', enemyId: 'cobra', col: 2, row: 1, reward: 5 },
    { slotId: 'f4_cobra_3', enemyId: 'cobra', col: 3, row: 1, reward: 4 },
  ],
};

export function getStage(stageId) {
  return STAGE_META[String(stageId)] || null;
}

export const ENEMY_POWER_RULES = Object.fromEntries(
  Object.values(ENEMY_CATALOG)
    .filter((e) => e.generator)
    .map((e) => [e.id, { ...e.generator }])
);

export const BOSS_REWARD_POWER = Object.fromEntries(
  Object.values(ENEMY_CATALOG)
    .filter((e) => e.isBoss)
    .map((e) => [e.id, e.rewardPower ?? 0])
);

export function getEnemyStages(enemyId, world = null) {
  const stages = [];
  for (let stageId = 1; stageId <= MAX_STAGE; stageId += 1) {
    if (world && worldOfStage(stageId) !== world) continue;
    const key = String(stageId);
    const inFixed = (FIXED_STAGE_COMPOSITIONS[key] || []).some((s) => s.enemyId === enemyId);
    const rule = STAGE_GENERATION_RULES[key];
    const inGen = Boolean(rule && (rule.boss === enemyId || (rule.allowed || []).includes(enemyId)));
    if (inFixed || inGen) stages.push(stageId);
  }
  return stages;
}

// Regras de geração por fase (1..20).
export const STAGE_GENERATION_RULES = {
  1: { powerTarget: 3, sumMin: 2, sumMax: 4, allowed: ['cobra', 'arvore'], required: [] },
  2: { powerTarget: 8, sumMin: 7, sumMax: 9, allowed: ['cobra', 'arvore'], required: ['arvore', 'cobra'] },
  3: { powerTarget: 14, sumMin: 14, sumMax: 14, allowed: ['cobra', 'arvore', 'coruja'], required: ['arvore', 'coruja'] },
  4: { powerTarget: 24, sumMin: 24, sumMax: 24, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { arvore: 2, coruja: 2 } },
  5: { powerTarget: 2, sumMin: 1, sumMax: 2, allowed: ['cobra'], required: ['cobra'], boss: 'javali' },
  6: { powerTarget: 24, sumMin: 24, sumMax: 24, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  7: { powerTarget: 26, sumMin: 26, sumMax: 26, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  8: { powerTarget: 27, sumMin: 27, sumMax: 28, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  9: { powerTarget: 27, sumMin: 27, sumMax: 27, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  10: { powerTarget: 14, sumMin: 13, sumMax: 15, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'coruja'], minFrontline: 2, boss: 'javali_rei' },
  11: { powerTarget: 18, sumMin: 18, sumMax: 19, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'cobra', 'coruja'], minFrontline: 2, minByEnemy: { arvore: 2, coruja: 2 } },
  12: { powerTarget: 21, sumMin: 21, sumMax: 22, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 3, minByEnemy: { coruja: 2 } },
  13: { powerTarget: 24, sumMin: 24, sumMax: 24, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  14: { powerTarget: 26, sumMin: 26, sumMax: 26, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  15: { powerTarget: 10, sumMin: 10, sumMax: 11, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['cobra', 'coruja'], minFrontline: 1, minByEnemy: { coruja: 1 }, boss: 'javali' },
  16: { powerTarget: 26, sumMin: 26, sumMax: 26, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  17: { powerTarget: 27, sumMin: 27, sumMax: 28, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  18: { powerTarget: 29, sumMin: 29, sumMax: 30, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 4, minByEnemy: { coruja: 2 } },
  19: { powerTarget: 31, sumMin: 31, sumMax: 32, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 5, minByEnemy: { coruja: 2 } },
  20: { powerTarget: 18, sumMin: 18, sumMax: 19, allowed: ['cobra', 'arvore', 'coruja', 'tatu'], required: ['arvore', 'tatu', 'coruja'], minFrontline: 2, minByEnemy: { coruja: 2 }, boss: 'javali_rei' },
};

// Corte de contingência Fase 4 sem tatu (Etapa 2)
export const STAGE_GENERATION_RULES_NO_TATU = {
  4: { powerTarget: 19, sumMin: 18, sumMax: 20, allowed: ['cobra', 'arvore', 'coruja'], required: ['arvore', 'coruja'] },
};

export const ROW_LABELS = { 0: 'Fundo', 1: 'Meio', 2: 'Frente' };

// Validação estrutural pura: não importa stageGenerator.js.
// Verifica shape de slots, casas inimigas 0..3 × 0..2 sem colisão, soma de reward === shellCap,
// e presença do chefe quando meta.bossId está definido.
export function isValidStageCompositionShape(stageId, enemies) {
  const meta = STAGE_META[String(stageId)];
  if (!meta || !Array.isArray(enemies)) return false;

  const seenCells = new Set();
  let rewardSum = 0;
  let hasBoss = false;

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
    if (meta.bossId && slot.enemyId === meta.bossId) hasBoss = true;
  }

  if (meta.bossId && !hasBoss) return false;
  if (rewardSum !== meta.shellCap) return false;

  return true;
}

export function getSlotReward(stageId, slotId) {
  const composition = FIXED_STAGE_COMPOSITIONS[String(stageId)];
  if (!composition) return 0;
  const slot = composition.find((s) => s.slotId === slotId);
  return slot ? slot.reward : 0;
}
