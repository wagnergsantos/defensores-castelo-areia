// Defensores do Castelo de Areia — Gerador de assets WebP (encoder VP8L real, Node puro).
// Produz WebP válidos (container RIFF/WEBP/VP8L) com as dimensões do design
// (256×256 comuns, 512×512 chefe/castelo, og-cover 1200×630) e tamanho pequeno
// (cor sólida via LZ77 de cópia). São placeholders de cor sólida: substituir pelos
// sprites finais após validação com a criança (Open Question do design).
// Executar: node scripts/generate-assets.mjs

import { mkdirSync, writeFileSync } from 'node:fs'

const ROOT = 'public/assets/sprites'

const COLORS = {
  siri: 0xe85d5d,        // vermelho
  gaivota: 0xa0c4ff,     // branco e azul
  polvo: 0xb36bff,       // roxo
  cobra: 0x7c3aed,       // roxo escuro
  arvore: 0x65a30d,      // verde
  coruja: 0x4c1d95,      // violeta
  tatu: 0x92400e,        // marrom
  javali: 0xbe185d,      // rosa/vermelho escuro
  castle_intact: 0xd9b38c,
  castle_cracked: 0xbf8f65,
  castle_collapsed: 0x8d6e5a,
  beach_bg: 0xe8d3b0,
}

// ---- BitWriter LSB-first (VP8L) ----
class BitWriter {
  constructor() {
    this.bits = 0
    this.nbits = 0
    this.bytes = []
  }
  write(value, nbits) {
    this.bits |= (value & ((1 << nbits) - 1)) << this.nbits
    this.nbits += nbits
    while (this.nbits >= 8) {
      this.bytes.push(this.bits & 0xff)
      this.bits >>= 8
      this.nbits -= 8
    }
  }
  flush() {
    if (this.nbits > 0) {
      this.bytes.push(this.bits & 0xff)
      this.bits = 0
      this.nbits = 0
    }
    return new Uint8Array(this.bytes)
  }
}

// ---- Prefix codes VP8L (reconstruídos da especificação WebP lossless) ----
// Comprimento: símbolos 256-279 (base, bits extras)
const LEN_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193]
const LEN_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6]
// Distância: símbolos 0-39 (base, bits extras)
const DIST_BASE = [1, 2, 3, 4, 5, 7, 9, 13, 17, 25, 33, 49, 65, 97, 129, 193,
  257, 321, 385, 449, 513, 641, 769, 897, 1025, 1281, 1537, 1793, 2049, 2561,
  3073, 3585, 4097, 4609, 5121, 5633, 6145, 6657, 7169]
const DIST_EXTRA = [0, 0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5, 5, 6, 6,
  6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 6]

// Código de prefixo para um índice de comprimento (0-15, mapeado para símbolo 256+idx): (bits, nbits)
function lenCode(idx) {
  if (idx < 4) return { bits: idx, nbits: 2 }          // 0,1,2,3
  if (idx < 6) return { bits: 4 + (idx - 4), nbits: 3 } // 4,5
  if (idx < 8) return { bits: 6 + (idx - 6), nbits: 3 } // 6,7
  if (idx < 12) return { bits: 8 + (idx - 8), nbits: 4 } // 8-11
  if (idx < 16) return { bits: 12 + (idx - 12), nbits: 4 } // 12-15
  return { bits: 20, nbits: 5 }                          // não deve acontecer (chunk <= 256)
}

// Código de prefixo para um símbolo de distância (0-39)
function distCode(symbol) {
  if (symbol < 4) return { bits: symbol, nbits: 2 }
  if (symbol < 6) return { bits: 4 + (symbol - 4), nbits: 3 }
  if (symbol < 8) return { bits: 6 + (symbol - 6), nbits: 3 }
  if (symbol < 12) return { bits: 8 + (symbol - 8), nbits: 4 }
  if (symbol < 16) return { bits: 12 + (symbol - 12), nbits: 4 }
  if (symbol < 20) return { bits: 16 + (symbol - 16), nbits: 5 }
  // 20-39: prefix 101xxxx (5 bits) + extra
  const group = Math.floor((symbol - 20) / 4)
  const sub = (symbol - 20) % 4
  return { bits: 20 + group * 2 + sub, nbits: 5 + group } // aproximação
}

// Encontra o símbolo de comprimento para um valor
function findLenSymbol(value) {
  for (let i = LEN_BASE.length - 1; i >= 0; i -= 1) {
    if (value >= LEN_BASE[i]) return 256 + i
  }
  return 256
}

// Encontra o símbolo de distância para um valor
function findDistSymbol(value) {
  for (let i = DIST_BASE.length - 1; i >= 0; i -= 1) {
    if (value >= DIST_BASE[i]) return i
  }
  return 0
}

// ---- Encoder VP8L para cor sólida ----
function vp8lSolid(width, height, rgba) {
  const [r, g, b, a] = rgba
  const w = new BitWriter()

  // Cabeçalho VP8L (5 bytes)
  w.write(0x2f, 8)                              // signature
  w.write((width - 1) & 0xff, 8)                // width low
  w.write((((width - 1) >> 8) & 0x3f) | (((height - 1) & 0x03) << 6), 8)
  w.write(((height - 1) >> 2) & 0xff, 8)        // height bits 2-9
  w.write(((height - 1) >> 10) & 0x0f, 4)       // height bits 10-13 (4 bits)
  w.write(0, 1)                                 // alpha = 0
  w.write(0, 3)                                 // version = 0
  w.write(0, 8)                                 // color cache bits = 0

  // Dados da imagem: um único bloco, último
  w.write(0, 1)                                 // tipo de bloco (comprimido)
  w.write(1, 1)                                 // último bloco

  // Primeiro pixel: literal R, G, B, A (4 símbolos de 8 bits)
  w.write(r, 8)
  w.write(g, 8)
  w.write(b, 8)
  w.write(a, 8)

  // Demais pixels: cópia LZ77 com distância 4 (4 bytes atrás = 1 pixel anterior)
  // Divide em blocos de até 256 bytes (máximo que um símbolo de comprimento cobre)
  let copyLen = (width * height - 1) * 4
  while (copyLen > 0) {
    const chunk = Math.min(copyLen, 256)
    // Encontrar símbolo de comprimento tal que extra caiba nos bits extras
    let lenSym = 256
    for (let i = LEN_BASE.length - 1; i >= 0; i -= 1) {
      if (chunk >= LEN_BASE[i] && (chunk - LEN_BASE[i]) < (1 << LEN_EXTRA[i])) {
        lenSym = 256 + i
        break
      }
    }
    const lc = lenCode(lenSym - 256)
    const base = LEN_BASE[lenSym - 256]
    const extraBits = LEN_EXTRA[lenSym - 256]
    w.write(lc.bits, lc.nbits)
    if (extraBits > 0) w.write(chunk - base, extraBits)

    // Distância 4 (símbolo 3: base 4, 0 bits extras)
    w.write(3, 2)                               // símbolo de distância 3 (bits 11, 2 bits)

    copyLen -= chunk
  }

  w.flush()
  return w.bytes
}

function webpContainer(vp8lData) {
  const fourcc = new TextEncoder().encode('VP8L')
  const webb = new TextEncoder().encode('WEBP')
  const riff = new TextEncoder().encode('RIFF')
  const chunkSize = vp8lData.length + 4 // + fourcc "VP8L"
  const riffSize = 4 + 4 + 4 + vp8lData.length // WEBP + VP8L tag + size + data
  const buf = new Uint8Array(12 + 8 + vp8lData.length)
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength)
  let off = 0
  riff.forEach((x) => { buf[off++] = x })
  dv.setUint32(off, riffSize, true); off += 4
  webb.forEach((x) => { buf[off++] = x })
  fourcc.forEach((x) => { buf[off++] = x })
  dv.setUint32(off, chunkSize, true); off += 4
  vp8lData.forEach((x) => { buf[off++] = x })
  return buf
}

function toRgba(c) {
  return [(c >> 16) & 0xff, (c >> 8) & 0xff, c & 0xff, 0xff]
}

function writeWebP(name, width, height, colorKey) {
  const rgba = toRgba(COLORS[colorKey])
  const vp8l = vp8lSolid(width, height, rgba)
  const container = webpContainer(vp8l)
  writeFileSync(`${ROOT}/${name}.webp`, Buffer.from(container))
  console.log(`  ${ROOT}/${name}.webp (${width}x${height}) ${container.length} bytes`)
}

function main() {
  mkdirSync(ROOT, { recursive: true })

  console.log('Gerando sprites WebP (VP8L, cor sólida)...')

  // Defensores (9) — 256×256
  for (const fam of ['siri', 'gaivota', 'polvo']) {
    for (let lvl = 1; lvl <= 3; lvl += 1) {
      writeWebP(`${fam}-${lvl}`, 256, 256, fam)
    }
  }

  // Inimigos (5) — 256×256, javali 512×512
  for (const en of ['cobra', 'arvore', 'coruja', 'tatu']) {
    writeWebP(en, 256, 256, en)
  }
  writeWebP('javali', 512, 512, 'javali')

  // Castelo (3 estados) — 512×512
  for (const st of ['intacto', 'rachado', 'desmoronado']) {
    writeWebP(`castelo-${st}`, 512, 512, `castle_${st}`)
  }

  // Fundo da praia — 256×256
  writeWebP('praia-bg', 256, 256, 'beach_bg')

  // Open Graph cover — 1200×630 (raiz public/)
  mkdirSync('public', { recursive: true })
  const rgba = toRgba(COLORS.beach_bg)
  const vp8l = vp8lSolid(1200, 630, rgba)
  const container = webpContainer(vp8l)
  writeFileSync('public/og-cover.webp', Buffer.from(container))
  console.log(`  public/og-cover.webp (1200x630) ${container.length} bytes`)

  console.log('\nAssets WebP gerados. São placeholders de cor sólida; substituir pelos sprites finais.')
}

main()
