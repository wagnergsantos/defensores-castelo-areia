// Defensores do Castelo de Areia — Lógica pura do tabuleiro 4×6 (JS puro, sem DOM/Phaser).
// Grid: 4 colunas (col 0..3) × 6 linhas (row 0..5). Linhas 0..2 = inimigo, linhas 3..5 = aliado.
// Índice aliado: cell = (row - 3) * 4 + col, 0..11. Linha 3 (cells 0..3) = frente, 4 (4..7) = meio, 5 (8..11) = fundo.

import { PRIORITY_ALLY_ROW } from '../data/units.js';
import { findMergeResult, isMergeBlockedByWorld } from '../data/recipes.js';

export { findMergeResult, isMergeBlockedByWorld };

export const BOARD_COLS = 4;
export const BOARD_ROWS = 6;
export const ALLY_CELLS = 12; // cells 0..11
export const ENEMY_CELLS = 12; // logical rows 0..2

export function cellToGrid(cell) {
  if (!Number.isInteger(cell) || cell < 0 || cell > 11) return null;
  return { col: cell % 4, row: 3 + Math.floor(cell / 4) };
}

export function gridToCell(col, row) {
  if (!Number.isInteger(col) || col < 0 || col > 3) return -1;
  if (!Number.isInteger(row) || row < 3 || row > 5) return -1;
  return (row - 3) * 4 + col;
}

// Primeira célula livre na linha prioritária da família; se cheia, primeira livre em 0..11. Retorna -1 se lotado.
export function findBuyCell(board, familyId) {
  const priorityRow = PRIORITY_ALLY_ROW[familyId];
  if (priorityRow === undefined) return -1;

  const occupied = new Set(board.map((u) => u.cell));

  // Linha prioritária primeiro (células daquela linha)
  const startCell = priorityRow * 4;
  for (let i = 0; i < 4; i += 1) {
    const cell = startCell + i;
    if (!occupied.has(cell)) return cell;
  }

  // Demais células 0..11
  for (let cell = 0; cell < 12; cell += 1) {
    if (!occupied.has(cell)) return cell;
  }

  return -1;
}

// Coloca uma unidade numa célula (retorna novo board). Não valida ocupação — chamador garante.
export function placeUnit(board, cell, familyId, tier = 1) {
  return [...board, { cell, familyId, tier }];
}

export function removeUnitAt(board, cell) {
  return board.filter((u) => u.cell !== cell);
}

export function getUnitAt(board, cell) {
  return board.find((u) => u.cell === cell);
}

// moveOrMergeOrSwap: retorna { board, action, mergedUnit?, mergeBlockedByWorld? }
// action: 'NOOP' | 'MOVE' | 'MERGE' | 'SWAP'
export function moveOrMergeOrSwap(board, fromCell, toCell, { world = 'dia' } = {}) {
  if (
    !Number.isInteger(fromCell) || fromCell < 0 || fromCell > 11 ||
    !Number.isInteger(toCell) || toCell < 0 || toCell > 11 ||
    fromCell === toCell
  ) {
    return { board, action: 'NOOP' };
  }

  const fromUnit = getUnitAt(board, fromCell);
  const toUnit = getUnitAt(board, toCell);

  if (!fromUnit) return { board, action: 'NOOP' };

  if (!toUnit) {
    // Mover para célula vazia
    return {
      board: board.map((u) => (u.cell === fromCell ? { ...u, cell: toCell } : u)),
      action: 'MOVE',
    };
  }

  // Célula ocupada: tentar fusão respeitando a trava do mundo
  const merged = findMergeResult(fromUnit, toUnit, { world });
  if (merged) {
    // Remove a unidade de origem e evolui a de destino
    const next = board
      .filter((u) => u.cell !== fromCell)
      .map((u) => (u.cell === toCell ? { ...u, familyId: merged.familyId, tier: merged.tier } : u));
    return { board: next, action: 'MERGE', mergedUnit: { ...merged, cell: toCell } };
  }

  const mergeBlockedByWorld = isMergeBlockedByWorld(fromUnit, toUnit, world);

  // Sem fusão: swap automático de casas
  return {
    board: board.map((u) => {
      if (u.cell === fromCell) return { ...u, cell: toCell };
      if (u.cell === toCell) return { ...u, cell: fromCell };
      return u;
    }),
    action: 'SWAP',
    ...(mergeBlockedByWorld ? { mergeBlockedByWorld: true } : {}),
  };
}

// Células fundíveis com a célula de origem no mundo atual (destaque visual)
export function getMergeableCells(board, sourceCell, { world = 'dia' } = {}) {
  const source = getUnitAt(board, sourceCell);
  if (!source) return [];
  return board
    .filter((u) => u.cell !== sourceCell && findMergeResult(source, u, { world }) !== null)
    .map((u) => u.cell);
}
