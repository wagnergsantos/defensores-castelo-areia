// Defensores do Castelo de Areia — Splash automático de apresentação de chefão.
// Exibe a arte pronta (splash-*.webp) + HP/dano reais multiplicados por bossMult ao entrar
// no PREP de uma onda de chefão. Dura ~4s e some sozinho; tocar encerra antes.
// Mostra apenas uma vez por entrada na onda (não repete ao voltar do resultado sem trocar de fase).

import { STAGE_META } from '../data/stages.js'
import { ENEMY_CATALOG, getEnemySkin, getEnemyStats, worldOfStage } from '../data/units.js'

export const SPLASH_HOLD_MS = 3700
export const SPLASH_EXIT_MS = 300
export const BOSS_SPLASH_SFX = 'sfx_merge'

export function buildBossSplashData(stageId, deps = {}) {
  const stageMeta = deps.stageMeta || STAGE_META
  const enemyCatalog = deps.enemyCatalog || ENEMY_CATALOG
  const resolveWorld = deps.worldOfStage || worldOfStage
  const resolveSkin = deps.getEnemySkin || getEnemySkin
  const resolveStats = deps.getEnemyStats || getEnemyStats

  const meta = stageMeta[String(stageId)]
  if (!meta?.bossId) return null

  const world = resolveWorld(stageId)
  const skin = resolveSkin(meta.bossId, world)
  const entry = enemyCatalog[meta.bossId]
  const stats = resolveStats(meta.bossId) || entry?.stats
  if (!skin || !stats) return null

  const bossMult = meta.bossMult ?? 1.0
  const hp = Math.round(stats.hp * bossMult)
  const damage = Math.round(stats.damage * bossMult)

  return {
    stageId,
    bossId: meta.bossId,
    world,
    name: skin.name,
    abilityName: skin.ability?.name || '',
    splash: skin.splash || skin.card || skin.sprite,
    splashColor: skin.splashColor || entry?.badge?.fill || '#f4c542',
    hp,
    damage,
    bossMult,
  }
}

export function mountBossIntroModal(
  store,
  { skipInitial = false, holdMs = SPLASH_HOLD_MS, exitMs = SPLASH_EXIT_MS } = {}
) {
  let lastShownBossStage = null
  let holdTimer = null
  let exitTimer = null

  const host = document.getElementById('game-area') || document.body
  const modal = document.createElement('div')
  modal.id = 'boss-intro-modal'
  modal.className = 'boss-splash-overlay'
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')
  modal.hidden = true
  modal.innerHTML = `
    <div class="boss-splash-stage">
      <div class="boss-splash-banner" id="boss-splash-banner">
        <img id="boss-intro-art" class="boss-splash-art" alt="" decoding="async" />
      </div>
      <div class="boss-splash-stats" id="boss-intro-stats">
        <span class="boss-splash-stat">❤️ HP <strong id="boss-splash-hp"></strong></span>
        <span class="boss-splash-stat-sep" aria-hidden="true">·</span>
        <span class="boss-splash-stat">⚔️ Dano <strong id="boss-splash-damage"></strong></span>
      </div>
    </div>
  `
  host.appendChild(modal)

  const elArt = modal.querySelector('#boss-intro-art')
  const elHp = modal.querySelector('#boss-splash-hp')
  const elDamage = modal.querySelector('#boss-splash-damage')

  function clearTimers() {
    if (holdTimer !== null) {
      clearTimeout(holdTimer)
      holdTimer = null
    }
    if (exitTimer !== null) {
      clearTimeout(exitTimer)
      exitTimer = null
    }
  }

  function close({ immediate = false } = {}) {
    if (holdTimer !== null) {
      clearTimeout(holdTimer)
      holdTimer = null
    }

    if (!modal.classList.contains('visible')) {
      if (exitTimer !== null) {
        clearTimeout(exitTimer)
        exitTimer = null
      }
      modal.classList.remove('is-exiting')
      modal.hidden = true
      return
    }

    if (immediate) {
      if (exitTimer !== null) {
        clearTimeout(exitTimer)
        exitTimer = null
      }
      modal.classList.remove('visible', 'is-exiting')
      modal.hidden = true
      return
    }

    if (modal.classList.contains('is-exiting')) return

    modal.classList.add('is-exiting')
    const reduceMotion = Boolean(
      typeof window !== 'undefined' &&
        window.matchMedia &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
    const effectiveExitMs = reduceMotion ? Math.min(exitMs, 160) : exitMs

    exitTimer = setTimeout(() => {
      exitTimer = null
      modal.classList.remove('visible', 'is-exiting')
      modal.hidden = true
    }, effectiveExitMs)
  }

  function open(data) {
    clearTimers()
    const base = import.meta.env?.BASE_URL || '/'

    modal.style.setProperty('--boss-accent', data.splashColor)
    elArt.src = `${base}${data.splash}`
    elArt.alt = data.abilityName ? `${data.name} — ${data.abilityName}` : data.name
    elHp.textContent = String(data.hp)
    elDamage.textContent = String(data.damage)
    modal.setAttribute(
      'aria-label',
      `Chefão ${data.name}${data.abilityName ? `, ${data.abilityName}` : ''}. HP ${data.hp}, Dano ${data.damage}. Toque para pular.`
    )

    modal.classList.remove('visible', 'is-exiting')
    modal.hidden = false
    // Força reflow para reiniciar animações de entrada quando trocar de chefão
    void modal.offsetWidth
    modal.classList.add('visible')

    try {
      window.dispatchEvent(new CustomEvent('dca:sfx', { detail: { key: BOSS_SPLASH_SFX } }))
    } catch (e) {
      // ambiente sem CustomEvent — ignora
    }

    holdTimer = setTimeout(() => {
      holdTimer = null
      close()
    }, holdMs)
  }

  function onPointerDown(e) {
    e.stopPropagation()
  }

  function onClick(e) {
    e.preventDefault()
    e.stopPropagation()
    close()
  }

  function onKeyDown(e) {
    if (!modal.classList.contains('visible') || modal.classList.contains('is-exiting')) return
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      close()
    }
  }

  modal.addEventListener('pointerdown', onPointerDown)
  modal.addEventListener('click', onClick)
  document.addEventListener('keydown', onKeyDown)

  function sync(state) {
    if (!state || state.mode !== 'PREP') return
    const data = buildBossSplashData(state.unlockedStage)
    if (!data) {
      lastShownBossStage = null
      close({ immediate: true })
      return
    }
    if (lastShownBossStage === state.unlockedStage) return

    lastShownBossStage = state.unlockedStage
    open(data)
  }

  const unsub = store.subscribe((state, event) => {
    if (event === 'RESET') {
      lastShownBossStage = null
      sync(state)
      return
    }
    if (event === 'BATTLE_START') {
      close({ immediate: true })
      return
    }
    if (event === 'PREP' || event === 'DEBUG') {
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
      clearTimers()
      unsub()
      modal.removeEventListener('pointerdown', onPointerDown)
      modal.removeEventListener('click', onClick)
      document.removeEventListener('keydown', onKeyDown)
      modal.remove()
    },
  }
}
