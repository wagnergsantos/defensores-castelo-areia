// Defensores do Castelo de Areia — Gerador de placeholders de audio SFX (Etapa 2).
// Produz placeholders minimos (estrutura reconhecivel) para buy, merge, hit, win, lose
// em .mp3 e .m4a. São placeholders temporarios: substituir por efeitos reais.
// O jogo trata audio ausente graciosamente (this.cache.audio.exists + sound.locked).
// Executar: node scripts/generate-audio.mjs

import { mkdirSync, writeFileSync } from 'node:fs'

const DIR = 'public/assets/audio'
const SFX = ['buy', 'merge', 'hit', 'win', 'lose']

// MP3 frame minimo (silencio, 1 quadro). Cabecalho reconhecível.
function mp3Silence() {
  // sync word 0xFFF, MPEG-1 Layer III, bitrate index, sample rate 44100
  const buf = Buffer.alloc(417)
  // cabecalho do frame (4 bytes)
  buf[0] = 0xff // sync high
  buf[1] = 0xfb // sync low + version/layer/protection
  buf[2] = 0x90 // bitrate + sample rate + padding
  buf[3] = 0x00
  // restante: silencio (zeros)
  return buf
}

// M4A minimo: caixa ftyp (identifica MP4/AAC) + mdat vazio
function m4aMin() {
  const ftyp = Buffer.from([0x00, 0x00, 0x00, 0x14, 0x66, 0x74, 0x79, 0x70, 0x4d, 0x34, 0x61, 0x20])
  const mdat = Buffer.from([0x00, 0x00, 0x00, 0x1c, 0x6d, 0x64, 0x61, 0x74])
  const silence = Buffer.alloc(8)
  return Buffer.concat([ftyp, mdat, silence])
}

function main() {
  mkdirSync(DIR, { recursive: true })
  for (const sfx of SFX) {
    writeFileSync(`${DIR}/${sfx}.mp3`, mp3Silence())
    writeFileSync(`${DIR}/${sfx}.m4a`, m4aMin())
    console.log(`  ${DIR}/${sfx}.mp3, ${DIR}/${sfx}.m4a`)
  }
  console.log('\nPlaceholders de audio gerados em public/assets/audio/')
  console.log('NOTA: sao placeholders. Substituir por SFX reais na Etapa 2.')
}

main()
