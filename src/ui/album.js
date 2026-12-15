// Defensores do Castelo de Areia — Álbum da Praia (Etapa 2).
// Modal HTML com o catálogo visual de criaturas. Não depende de Phaser.
// Exibe todas as criaturas quando ?vitrine=1; no jogo normal reflete discoveredUnits
// para defensores e inimigos de fases <= unlockedStage.

import {
  DEFENDER_FAMILIES,
  DEFENDER_NAMES,
  DEFENDER_QUOTES,
  defenderTextureKey,
  DEFENDER_SPRITES,
  FAMILY_COLORS,
  ENEMY_TEXTURE_KEYS,
  ENEMY_SPRITES,
  CASTLE_TEXTURE_KEYS,
} from '../data/units.js'
import { FIXED_STAGE_COMPOSITIONS } from '../data/stages.js'

const ENEMY_NAMES = {
  cobra: 'Cobra Malandra',
  arvore: 'Árvore Malvada',
  coruja: 'Coruja Sombria',
  tatu: 'Tatu-bola',
  javali: 'Javali Colossal',
  javali_rei: 'Javali Rei',
}

const ENEMY_QUOTES = {
  cobra: 'Rápida e venenosa. Não dê mole.',
  arvore: 'Tanque lento, mas difícil de derrubar.',
  coruja: 'Mira a retaguarda. Cuidado com os atiradores.',
  tatu: 'Armadura pesada reduz o dano recebido.',
  javali: 'Chefão da praia. Pisada levanta areia.',
  javali_rei: 'Rei da floresta de jaqueta de espinhos. Pisada colossal treme a praia toda.',
}

const ENEMY_STAGES = {
  cobra: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
  arvore: [2, 3, 4, 6, 7, 8, 9, 10],
  coruja: [3, 4, 6, 7, 8, 9, 10],
  tatu: [4, 6, 7, 8, 9, 10],
  javali: [5],
  javali_rei: [10],
}

export function mountAlbum(store, onClose) {
  const modal = document.createElement('div')
  modal.className = 'modal album-modal'
  modal.id = 'album-modal'
  modal.setAttribute('aria-label', 'Álbum da Praia')
  modal.innerHTML = `
    <div class="album-card" id="album-card">
      <div class="album-header">
        <h2 id="album-title" class="modal-title">Álbum da Praia</h2>
        <button id="album-close" class="btn btn-icon album-close-btn" type="button" aria-label="Fechar álbum">✕</button>
      </div>
      <p id="album-sub" class="modal-sub" style="margin-bottom:16px">Conheça as criaturas da areia.</p>
      <div id="album-grid" class="album-grid"></div>
      <p class="credits album-credits">Criado por pai e filhos • Créditos: IsaqueTan</p>
    </div>
  `
  document.body.appendChild(modal)

  const elClose = document.getElementById('album-close')
  const elGrid = document.getElementById('album-grid')

  const closeAlbumModal = () => {
    modal.classList.remove('visible')
    if (onClose) onClose()
  }

  elClose.addEventListener('click', closeAlbumModal)
  modal.addEventListener('click', (e) => {
    if (e.target === modal) closeAlbumModal()
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && modal.classList.contains('visible')) {
      closeAlbumModal()
    }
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
          sprite: DEFENDER_SPRITES[defenderTextureKey(family, level)] || null,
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
      const enemyStars = enemyId === 'javali_rei' ? 3 : enemyId === 'javali' ? 2 : 1
      entries.push({
        kind: 'enemy',
        key: enemyId,
        name: ENEMY_NAMES[enemyId] || enemyId,
        quote: ENEMY_QUOTES[enemyId] || '',
        texture: key,
        sprite: ENEMY_SPRITES[key] || null,
        color: '',
        unlocked,
        stars: enemyStars,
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
          ${entry.sprite && entry.unlocked ? `<img class="album-sprite" src="${import.meta.env.BASE_URL}${entry.sprite}" alt="${escapeHtml(entry.name)}" loading="lazy" onerror="this.remove()" />` : entry.kind === 'castle' ? buildCastleThumbSvg(entry.key) : ''}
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

function buildCastleThumbSvg(stateKey) {
  if (stateKey === 'collapsed') {
    return `
      <svg class="album-castle-svg" viewBox="0 0 180 120" aria-hidden="true">
        <rect x="24" y="72" width="132" height="36" rx="12" fill="#b99164" />
        <rect x="36" y="58" width="36" height="28" rx="6" fill="#9e744a" />
        <rect x="88" y="64" width="48" height="26" rx="6" fill="#9e744a" />
        <circle cx="74" cy="86" r="8" fill="#7a5634" />
        <circle cx="116" cy="90" r="7" fill="#7a5634" />
      </svg>
    `
  }

  const cracks = stateKey === 'cracked'
    ? `<path d="M46 36 L62 58 L52 82 M118 44 L104 66 L120 92" fill="none" stroke="#5c3d24" stroke-width="4" stroke-opacity="0.95" stroke-linecap="round" stroke-linejoin="round" />`
    : ''

  return `
    <svg class="album-castle-svg" viewBox="0 0 180 120" aria-hidden="true">
      <rect x="34" y="42" width="112" height="66" rx="8" fill="#d9b38c" />
      <rect x="24" y="24" width="30" height="84" rx="6" fill="#cfa376" />
      <rect x="126" y="24" width="30" height="84" rx="6" fill="#cfa376" />
      <rect x="68" y="14" width="44" height="42" rx="6" fill="#cfa376" />
      <rect x="26" y="18" width="10" height="8" fill="#e5c49f" />
      <rect x="42" y="18" width="10" height="8" fill="#e5c49f" />
      <rect x="72" y="8" width="10" height="8" fill="#e5c49f" />
      <rect x="98" y="8" width="10" height="8" fill="#e5c49f" />
      <rect x="128" y="18" width="10" height="8" fill="#e5c49f" />
      <rect x="144" y="18" width="10" height="8" fill="#e5c49f" />
      <path d="M76 108 V82 A14 14 0 0 1 104 82 V108 Z" fill="#7a5634" />
      ${cracks}
    </svg>
  `
}

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = text
  return div.innerHTML
}
