// Defensores do Castelo de Areia — Codec e validador de #exercito=... (JS puro, sem DOM/Phaser).
// Etapa 2.

const MAX_HASH_LENGTH = 160
const PREFIX = 'v2:'
const TOKEN_REGEX = /^[sgp]\.[1-6]\.(1[01]|[0-9])$/
const FAMILY_BY_LETTER = { s: 'siri', g: 'gaivota', p: 'polvo' }

// Nickname encoding: UTF-8 -> Base64URL, max 20 chars
function encodeNickname(nickname) {
  if (typeof nickname !== 'string' || !nickname.trim()) return ''
  try {
    const clean = nickname.trim().slice(0, 20)
    const bytes = new TextEncoder().encode(clean)
    let binary = ''
    for (const byte of bytes) {
      binary += String.fromCharCode(byte)
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '')
  } catch {
    return ''
  }
}

function decodeNickname(encoded) {
  if (typeof encoded !== 'string' || !encoded) return ''
  if (!/^[A-Za-z0-9_-]+$/.test(encoded)) return ''
  try {
    const base64 = encoded.replace(/-/g, '+').replace(/_/g, '/')
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4)
    const binary = atob(padded)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i)
    }
    return new TextDecoder().decode(bytes).trim().slice(0, 20)
  } catch {
    return ''
  }
}

export function encodeSharedArmy(board, nickname = '') {
  if (!board || board.length === 0) return `#exercito=${PREFIX}`
  const tokens = board.map((u) => {
    const letter = Object.entries(FAMILY_BY_LETTER).find(([, f]) => f === u.familyId)
    const tier = u.tier ?? u.level ?? 1
    return `${letter[0]}.${tier}.${u.cell}`
  })
  const baseBody = `${PREFIX}${tokens.join(',')}`
  const nickEnc = encodeNickname(nickname)
  if (nickEnc) {
    const withNick = `${baseBody}|n.${nickEnc}`
    if (withNick.length <= MAX_HASH_LENGTH) {
      return `#exercito=${withNick}`
    }
  }
  return `#exercito=${baseBody}`
}

export function parseSharedArmy(hash) {
  if (typeof hash !== 'string') return { ok: false, reason: 'not_string' }
  // Remover prefixo #exercito= se presente
  const body = hash.startsWith('#exercito=') ? hash.slice('#exercito='.length) : hash

  if (body.length > MAX_HASH_LENGTH) return { ok: false, reason: 'too_long' }
  if (!body.startsWith(PREFIX)) return { ok: false, reason: 'bad_prefix' }

  const payload = body.slice(PREFIX.length)
  if (payload.length === 0) return { ok: false, reason: 'empty' }

  // Split by | to separate units from nickname
  const [unitsPart, ...nickParts] = payload.split('|')
  const tokens = unitsPart.split(',')
  if (tokens.length < 1 || tokens.length > 12) return { ok: false, reason: 'token_count' }

  const board = []
  const seenCells = new Set()

  for (const token of tokens) {
    if (!TOKEN_REGEX.test(token)) return { ok: false, reason: 'bad_token' }
    const [familyLetter, tierStr, cellStr] = token.split('.')
    const familyId = FAMILY_BY_LETTER[familyLetter]
    const tier = parseInt(tierStr, 10)
    const cell = parseInt(cellStr, 10)

    if (seenCells.has(cell)) return { ok: false, reason: 'duplicate_cell' }
    seenCells.add(cell)

    board.push({ cell, familyId, tier })
  }

  // Parse nickname if present
  let nickname = ''
  if (nickParts.length > 0) {
    const nickToken = nickParts[0]
    if (nickToken.startsWith('n.')) {
      nickname = decodeNickname(nickToken.slice(2))
    }
  }

  return { ok: true, board, nickname }
}
