// Defensores do Castelo de Areia — Codec e validador de #exercito=... (JS puro, sem DOM/Phaser).
// Etapa 2.

const MAX_HASH_LENGTH = 160
const PREFIX = 'v1:'
const TOKEN_REGEX = /^[sgp]\.[1-3]\.(1[01]|[0-9])$/
const FAMILY_BY_LETTER = { s: 'siri', g: 'gaivota', p: 'polvo' }

export function encodeSharedArmy(board) {
  if (!board || board.length === 0) return '#exercito=v1:'
  const tokens = board.map((u) => {
    const letter = Object.entries(FAMILY_BY_LETTER).find(([, f]) => f === u.familyId)
    return `${letter[0]}.${u.level}.${u.cell}`
  })
  return `#exercito=${PREFIX}${tokens.join(',')}`
}

export function parseSharedArmy(hash) {
  if (typeof hash !== 'string') return { ok: false, reason: 'not_string' }
  // Remover prefixo #exercito= se presente
  const body = hash.startsWith('#exercito=') ? hash.slice('#exercito='.length) : hash

  if (body.length > MAX_HASH_LENGTH) return { ok: false, reason: 'too_long' }
  if (!body.startsWith(PREFIX)) return { ok: false, reason: 'bad_prefix' }

  const payload = body.slice(PREFIX.length)
  if (payload.length === 0) return { ok: false, reason: 'empty' }

  const tokens = payload.split(',')
  if (tokens.length < 1 || tokens.length > 12) return { ok: false, reason: 'token_count' }

  const board = []
  const seenCells = new Set()

  for (const token of tokens) {
    if (!TOKEN_REGEX.test(token)) return { ok: false, reason: 'bad_token' }
    const [familyLetter, levelStr, cellStr] = token.split('.')
    const familyId = FAMILY_BY_LETTER[familyLetter]
    const level = parseInt(levelStr, 10)
    const cell = parseInt(cellStr, 10)

    if (seenCells.has(cell)) return { ok: false, reason: 'duplicate_cell' }
    seenCells.add(cell)

    board.push({ cell, familyId, level })
  }

  return { ok: true, board }
}
