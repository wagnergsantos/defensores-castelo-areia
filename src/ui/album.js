// Defensores do Castelo de Areia — Álbum da Praia (Etapa 2).
// Modal HTML com o catálogo visual de criaturas. Não depende de Phaser.
// Exibe todas as criaturas quando ?vitrine=1; no jogo normal reflete discoveredUnits
// para defensores e inimigos de fases <= unlockedStage.

import {
  DEFENDER_FAMILIES,
  DEFENDER_NAMES,
  DEFENDER_QUOTES,
  defenderTextureKey,
  FAMILY_COLORS,
  ENEMY_TEXTURE_KEYS,
  CASTLE_TEXTURE_KEYS,
} from '../data/units.js'
import { FIXED_STAGE_COMPOSITIONS } from '../data/stages.js'

const ENEMY_NAMES = {
  cobra: 'Cobra Malandra',
  arvore: 'Árvore Malvada',
  coruja: 'Coruja Sombria',
  tatu: 'Tatu-bola',
  javali: 'Javali Colossal',
}

const ENEMY_QUOTES = {
  cobra: 'Rápida e venenosa. Não dê mole.',
  arvore: 'Tanque lento, mas difícil de derrubar.',
  coruja: 'Mira a retaguarda. Cuidado com os atiradores.',
  tatu: 'Armadura pesada reduz o dano recebido.',
  javali: 'Chefão da praia. Pisada levanta areia.',
}

const ENEMY_STAGES = {
  cobra: [1, 2, 3, 4, 5],
  arvore: [2, 3, 4],
  coruja: [3, 4],
  tatu: [4],
  javali: [5],
}

export function mountAlbum(store, onClose) {
  const modal = document.createElement('div')
  modal.className = 'modal album-modal'
  modal.id = 'album-modal'
  modal.setAttribute('aria-label', 'Álbum da Praia')
  modal.innerHTML = `
    <button id="album-close" class="btn btn-ghost" style="position:absolute;top:12px;right:16px;z-index:60">✕</button>
    <div class="album-card" id="album-card">
      <h2 id="album-title" class="modal-title">Álbum da Praia</h2>
      <p id="album-sub" class="modal-sub" style="margin-bottom:16px">Conheça as criaturas da areia.</p>
      <div id="album-grid" class="album-grid"></div>
    </div>
  `
  document.body.appendChild(modal)

  const elClose = document.getElementById('album-close')
  const elGrid = document.getElementById('album-grid')

  elClose.addEventListener('click', () => {
    modal.classList.remove('visible')
    if (onClose) onClose()
  })

  function render() {
    const state = store.getState()
    const vitrine = window.location.search.includes('vitrine=1')
    const discovered = new Set(state.discoveredUnits || [])

    const entries = []

    // Defensores
    for (const family of DEFENDER_FAMILIES) {
      for (let level = 1; level <= 3; level += 1) {
        const key = `${family}:${level}`
        const unlocked = vitrine || discovered.has(key)
        entries.push({
          kind: 'defender',
          key,
          name: DEFENDER_NAMES[family][level] || family,
          quote: DEFENDER_QUOTES[family][level] || '',
          texture: defenderTextureKey(family, level),
          color: FAMILY_COLORS[family] || '',
          unlocked,
          stars: level,
        })
      }
    }

    // Inimigos da floresta (desbloqueados conforme a fase)
    for (const [enemyId, key] of Object.entries(ENEMY_TEXTURE_KEYS)) {
      const stages = ENEMY_STAGES[enemyId] || []
      const unlocked = vitrine || stages.some((s) => s <= state.unlockedStage)
      entries.push({
        kind: 'enemy',
        key: enemyId,
        name: ENEMY_NAMES[enemyId] || enemyId,
        quote: ENEMY_QUOTES[enemyId] || '',
        texture: key,
        color: '',
        unlocked,
        stars: 1,
      })
    }

    // Castelo (3 estados)
    for (const [stateKey, key] of Object.entries(CASTLE_TEXTURE_KEYS)) {
      entries.push({
        kind: 'castle',
        key: stateKey,
        name: { intact: 'Castelo de Areia', cracked: 'Castelo Rachado', collapsed: 'Castelo Desmoronado' }[stateKey] || stateKey,
        quote: 'O castelo reflete o estado da batalha.',
        texture: key,
        color: '',
        unlocked: true,
        stars: 0,
      })
    }

    elGrid.innerHTML = ''
    for (const entry of entries) {
      const card = document.createElement('div')
      card.className = `album-item${entry.unlocked ? '' : ' album-item-locked'}`
      card.innerHTML = `
        <div class="album-thumb" style="background:${entry.color ? colorToCss(entry.color) : '#e3d4c0'}" title="${entry.name}">
          ${entry.stars > 0 ? `<div class="album-stars">★${'★'.repeat(entry.stars - 1)}</div>` : ''}
        </div>
        <div class="album-info">
          <div class="album-name">${escapeHtml(entry.name)}</div>
          <div class="album-quote">${escapeHtml(entry.quote)}</div>
        </div>
      `
      if (!entry.unlocked) {
        const lock = document.createElement('div')
        lock.className = 'album-lock'
        lock.textContent = '???'
        card.appendChild(lock)
      }
      elGrid.appendChild(card)
    }
  }

  render()

  return {
    open() {
      modal.classList.add('visible')
      render()
    },
    close() {
      modal.classList.remove('visible')
      if (onClose) onClose()
    },
    destroy() {
      modal.remove()
    },
  }
}

function colorToCss(color) {
  const map = { vermelho: '#e85d5d', 'branco e azul': '#ffffff', roxo: '#b36bff' }
  return map[color] || '#cccccc'
}

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}
