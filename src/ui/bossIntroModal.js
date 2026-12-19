// Defensores do Castelo de Areia — Modal de apresentação de chefão (V2).
// Exibe arte do card (540x960), nome, frase e stats reais ao entrar no PREP de uma onda com bossId.
// Mostra apenas uma vez por entrada na onda (não repete ao voltar do resultado sem trocar de fase).

import { STAGE_META } from '../data/stages.js'
import { DAY_MAX_STAGE, getEnemySkin, getEnemyStats, worldOfStage } from '../data/units.js'

export function mountBossIntroModal(store, { skipInitial = false } = {}) {
  let lastShownBossStage = null

  const modal = document.createElement('div')
  modal.id = 'boss-intro-modal'
  modal.className = 'modal boss-intro-modal'
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')
  modal.setAttribute('aria-labelledby', 'boss-intro-name')
  modal.innerHTML = `
    <div class="boss-intro-card" id="boss-intro-card">
      <img id="boss-intro-art" class="boss-intro-art" alt="" />
      <div class="boss-intro-top">
        <span id="boss-intro-badge" class="boss-intro-badge">⚠️ CHEFÃO</span>
        <span id="boss-intro-stars" class="boss-intro-stars" aria-hidden="true"></span>
      </div>
      <div class="boss-intro-overlay">
        <h2 id="boss-intro-name" class="boss-intro-name"></h2>
        <p id="boss-intro-quote" class="boss-intro-quote"></p>
        <div class="boss-intro-stats" id="boss-intro-stats"></div>
        <button id="btn-boss-intro-close" class="btn btn-fight boss-intro-btn" type="button">⚔️ Lutar!</button>
      </div>
    </div>
  `
  document.body.appendChild(modal)

  const elCard = document.getElementById('boss-intro-card')
  const elArt = document.getElementById('boss-intro-art')
  const elBadge = document.getElementById('boss-intro-badge')
  const elStars = document.getElementById('boss-intro-stars')
  const elName = document.getElementById('boss-intro-name')
  const elQuote = document.getElementById('boss-intro-quote')
  const elStats = document.getElementById('boss-intro-stats')
  const elClose = document.getElementById('btn-boss-intro-close')

  function close() {
    modal.classList.remove('visible')
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modal.classList.contains('visible')) {
      close()
    }
  }

  elClose.addEventListener('click', (e) => {
    e.stopPropagation()
    close()
  })
  elCard.addEventListener('click', () => close())
  modal.addEventListener('click', (e) => {
    if (e.target === modal) close()
  })
  document.addEventListener('keydown', onKeyDown)

  function renderBoss(stageId, bossId) {
    const world = worldOfStage(stageId)
    const skin = getEnemySkin(bossId, world)
    const stats = getEnemyStats(bossId)
    if (!skin || !stats) return false

    const meta = STAGE_META[String(stageId)] || {}
    const bossMult = meta.bossMult ?? 1.0
    const hp = Math.round(stats.hp * bossMult)
    const damage = Math.round(stats.damage * bossMult)
    const wave = stageId > DAY_MAX_STAGE ? stageId - DAY_MAX_STAGE : stageId
    const worldIcon = world === 'noite' ? '🌙' : '☀️'

    const base = import.meta.env.BASE_URL || '/'
    elArt.src = skin.card ? `${base}${skin.card}` : `${base}${skin.sprite}`
    elArt.alt = skin.name
    elBadge.textContent = `⚠️ CHEFÃO · ${worldIcon} ONDA ${wave}/${DAY_MAX_STAGE}`
    elStars.textContent = '★'.repeat(meta.bossStars || stats.bossStars || 2)
    elName.textContent = skin.name
    elQuote.textContent = `“${skin.quote}”`

    const abilityName = stats.ability?.name || 'Pisada em área'
    const abilityDesc = stats.stomp
      ? `A cada ${stats.stomp.everyAttacks} ataques, causa ${Math.round(stats.stomp.splashDamage * bossMult)} de dano em área ao redor do alvo.`
      : (stats.ability?.description || '')
    elStats.innerHTML = `
      <div class="boss-intro-stat-row">
        <span class="boss-intro-stat">❤️ HP <strong>${hp}</strong></span>
        <span class="boss-intro-stat">⚔️ Dano <strong>${damage}</strong></span>
      </div>
      <div class="boss-intro-ability" title="${escapeAttr(abilityDesc)}">
        💥 <strong>${escapeHtml(abilityName)}</strong>${abilityDesc ? ` — ${escapeHtml(abilityDesc)}` : ''}
      </div>
    `
    return true
  }

  function sync(state) {
    if (!state || state.mode !== 'PREP') return
    const stageId = state.unlockedStage
    const meta = STAGE_META[String(stageId)]
    if (!meta?.bossId) {
      lastShownBossStage = null
      close()
      return
    }
    if (lastShownBossStage === stageId) return

    if (renderBoss(stageId, meta.bossId)) {
      lastShownBossStage = stageId
      modal.classList.add('visible')
      elClose.focus()
    }
  }

  const unsub = store.subscribe((state, event) => {
    if (event === 'RESET') {
      lastShownBossStage = null
    }
    if (event === 'BATTLE_START') {
      close()
      return
    }
    if (event === 'PREP' || event === 'DEBUG' || event === 'RESET') {
      sync(state)
    }
  })

  if (!skipInitial) {
    sync(store.getState())
  }

  return {
    sync: () => sync(store.getState()),
    close,
    destroy() {
      unsub()
      document.removeEventListener('keydown', onKeyDown)
      modal.remove()
    },
  }
}

function escapeHtml(text) {
  const div = document.createElement('div')
  div.textContent = String(text || '')
  return div.innerHTML
}

function escapeAttr(text) {
  return String(text || '').replace(/"/g, '&quot;')
}
