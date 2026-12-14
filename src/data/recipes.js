// Defensores do Castelo de Areia — Tabela de receitas de fusão (JS puro, sem DOM/Phaser)
// Etapa 1: 6 fusões lineares. Estrutura pronta para fusão cruzada na V2 (não implementada).

export const MERGE_RECIPES = {
  // Nv1 + Nv1 → Nv2
  'siri:1+siri:1': { familyId: 'siri', level: 2 },
  'gaivota:1+gaivota:1': { familyId: 'gaivota', level: 2 },
  'polvo:1+polvo:1': { familyId: 'polvo', level: 2 },
  // Nv2 + Nv2 → Nv3
  'siri:2+siri:2': { familyId: 'siri', level: 3 },
  'gaivota:2+gaivota:2': { familyId: 'gaivota', level: 3 },
  'polvo:2+polvo:2': { familyId: 'polvo', level: 3 },
};

export function recipeKey(unitA, unitB) {
  // Ordem canônica (alfabética por familyId, depois nível) para aceitar pares em qualquer ordem
  const a = `${unitA.familyId}:${unitA.level}`;
  const b = `${unitB.familyId}:${unitB.level}`;
  return a < b ? `${a}+${b}` : `${b}+${a}`;
}

export function findMergeResult(unitA, unitB) {
  return MERGE_RECIPES[recipeKey(unitA, unitB)] || null;
}

export function canMerge(unitA, unitB) {
  return findMergeResult(unitA, unitB) !== null;
}
