// Defensores do Castelo de Areia — Álbum da Praia (Etapa 2).
// Modal HTML com o catálogo visual de criaturas. Não depende de Phaser.
// Exibe todas as criaturas quando ?vitrine=1; no jogo normal reflete discoveredUnits
// por espécie (familyId:speciesLevel, 3 por família) e inimigos de fases <= unlockedStage.

import {
  DEFENDER_FAMILIES,
  DEFENDER_NAMES,
  DEFENDER_QUOTES,
  defenderTextureKey,
  DEFENDER_SPRITES,
  FAMILY_COLORS,
  ENEMY_CATALOG,
  getEnemySkin,
  CASTLE_TEXTURE_KEYS,
  CASTLE_SPRITES,
} from '../data/units.js'
import { getEnemyStages } from '../data/stages.js'

const CASTLE_QUOTES = {
  intact: 'Baldinho caprichado, torres retinhas — orgulho da praia!',
  cracked: 'Opa, abriu uma rachadura! Segura firme, time!',
  collapsed: 'Virou montinho de areia… hora de reconstruir mais forte!',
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
      <p class="credits album-credits" id="album-credits"></p>
    </div>
  `
  document.body.appendChild(modal)

  const elClose = document.getElementById('album-close')
  const elGrid = document.getElementById('album-grid')
  const elCredits = document.getElementById('album-credits')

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

    const sections = []

    // Defensores (descoberta por espécie: espécie 1 no Dia, espécies 2 e 3 evoluem à noite)
    const defenderEntries = []
    for (const family of DEFENDER_FAMILIES) {
      for (let speciesLevel = 1; speciesLevel <= 3; speciesLevel += 1) {
        const key = `${family}:${speciesLevel}`
        const unlocked = vitrine || discovered.has(key)
        const nightLocked = speciesLevel >= 2 && !unlocked
        const tag = speciesLevel === 1
          ? '☀️ Dia · ★ a ★★★'
          : (unlocked
              ? (speciesLevel === 2 ? '🌙 Noite · ★ a ★★' : '🌙 Noite · ★ Final')
              : 'Evolui à noite 🌙')
        defenderEntries.push({
          kind: 'defender',
          key,
          name: DEFENDER_NAMES[family][speciesLevel] || family,
          quote: DEFENDER_QUOTES[family][speciesLevel] || '',
          texture: defenderTextureKey(family, speciesLevel),
          sprite: DEFENDER_SPRITES[defenderTextureKey(family, speciesLevel)] || null,
          color: FAMILY_COLORS[family] || '',
          unlocked,
          stars: 1,
          tag,
          nightLocked,
        })
      }
    }
    sections.push({ title: '🛡️ Defensores', entries: defenderEntries })

    // Inimigos por mundo (☀️ Dia / 🌙 Noite), desbloqueados conforme a fase do papel
    const worlds = [
      { id: 'dia', title: '☀️ Dia', thumbBg: '#e3d4c0' },
      { id: 'noite', title: '🌙 Noite', thumbBg: '#d4d9e8' },
    ]
    for (const world of worlds) {
      const worldEntries = []
      for (const enemy of Object.values(ENEMY_CATALOG)) {
        const stages = getEnemyStages(enemy.id, world.id)
        const unlocked = vitrine || stages.some((s) => s <= state.unlockedStage)
        const enemyStars = enemy.bossStars || 1
        const skin = getEnemySkin(enemy.id, world.id)
        worldEntries.push({
          kind: 'enemy',
          key: `${enemy.id}:${world.id}`,
          name: skin.name,
          quote: skin.quote,
          texture: skin.textureKey,
          sprite: skin.sprite || null,
          color: '',
          thumbBg: world.thumbBg,
          unlocked,
          stars: enemyStars,
        })
      }
      sections.push({ title: world.title, entries: worldEntries })
    }

    // Castelo (3 estados)
    const castleEntries = []
    for (const [stateKey, key] of Object.entries(CASTLE_TEXTURE_KEYS)) {
      castleEntries.push({
        kind: 'castle',
        key: stateKey,
        name: { intact: 'Castelo de Areia', cracked: 'Castelo Rachado', collapsed: 'Castelo Desmoronado' }[stateKey] || stateKey,
        quote: CASTLE_QUOTES[stateKey] || '',
        texture: key,
        sprite: CASTLE_SPRITES[key] || null,
        color: '',
        unlocked: true,
        stars: 0,
      })
    }
    sections.push({ title: '🏰 Castelo', entries: castleEntries })

    // Update credits with childNickname
    if (elCredits) {
      const nickname = store.getState().childNickname || 'Defensor'
      elCredits.textContent = `Criado por pai e filhos • Créditos: ${nickname} • Música: “Winning the Match”, de DontCallMeTwinky (CC0)`
    }

    elGrid.innerHTML = ''
    for (const section of sections) {
      const heading = document.createElement('h3')
      heading.className = 'album-section-title'
      heading.textContent = section.title
      elGrid.appendChild(heading)

      for (const entry of section.entries) {
        const card = document.createElement('div')
        card.className = `album-item${entry.unlocked ? '' : ' album-item-locked'}`
        const bg = entry.color ? colorToCss(entry.color) : (entry.thumbBg || '#e3d4c0')
        card.innerHTML = `
          <div class="album-thumb" style="background:${bg}" title="${escapeHtml(entry.name)}">
            ${entry.sprite && entry.unlocked ? `<img class="album-sprite" src="${import.meta.env.BASE_URL}${entry.sprite}" alt="${escapeHtml(entry.name)}" loading="lazy" decoding="async" onerror="this.remove()" />` : ''}
            ${entry.stars > 0 ? `<div class="album-stars">★${'★'.repeat(entry.stars - 1)}</div>` : ''}
          </div>
          <div class="album-info">
            <div class="album-name">${escapeHtml(entry.name)}</div>
            <div class="album-quote">${escapeHtml(entry.quote)}</div>
            ${entry.tag ? `<div class="album-tag${entry.nightLocked ? ' album-tag-night' : ''}">${escapeHtml(entry.tag)}</div>` : ''}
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
