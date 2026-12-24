// Defensores do Castelo de Areia — Barra de depuração ?debug=1 (Etapa 2).
// Exposta somente quando a query string ?debug=1 está presente.

import { DEFENDER_CATALOG, ENEMY_CATALOG } from '../data/units.js'
import { AUTO_BOT_PROFILES, createAutoPlayer } from '../core/autoPlayBot.js'

const SPEEDS = [1, 2, 4]
const MAX_CONSECUTIVE_LOSSES = 5

const LEGEND_ALLIES = Object.values(DEFENDER_CATALOG).flatMap((d) =>
  [1, 2, 3].map((lvl) => ({
    code: d.levels[lvl].badge.code,
    name: d.levels[lvl].name,
    fill: d.levels[lvl].badge.fill,
  }))
)

const LEGEND_ENEMIES = Object.values(ENEMY_CATALOG).map((e) => {
  const dia = e.skins.dia.name
  const noite = e.skins.noite.name
  return {
    code: e.badge.code,
    name: dia === noite ? dia : `${dia} / ${noite}`,
    fill: e.badge.fill,
  }
})

function renderChips(items) {
  return items
    .map(
      (i) =>
        `<span class="debug-chip"><span class="debug-swatch" style="background:${i.fill}"></span><strong>${i.code}</strong> ${i.name}</span>`
    )
    .join('')
}

export function mountDebugBar(store, { matchLog } = {}) {
  if (!window.location.search.includes('debug=1')) return null

  let speed = SPEEDS.includes(store.getState().speedMultiplier) ? store.getState().speedMultiplier : 2
  const initialCount = matchLog ? matchLog.getEntries().filter((e) => e.type === 'BATTLE').length : 0
  const bot = createAutoPlayer('casual')
  let autoEnabled = false
  let autoTimer = null
  let lastStageSeen = store.getState().unlockedStage
  let consecutiveLosses = 0

  const profileOptions = Object.values(AUTO_BOT_PROFILES)
    .map((p) => `<option value="${p.id}">${p.label}</option>`)
    .join('')

  const bar = document.createElement('div')
  bar.className = 'debug-bar visible'
  bar.setAttribute('aria-label', 'Barra de depuração')
  bar.innerHTML = `
    <button id="debug-add-shells" class="btn btn-sm">+50 conchas</button>
    <button id="debug-skip-stage" class="btn btn-sm">Pular Fase</button>
    <button id="debug-speed" class="btn btn-sm">Velocidade: ${speed}×</button>
    <select id="debug-auto-profile" class="debug-select" aria-label="Perfil do jogador automático">${profileOptions}</select>
    <button id="debug-auto-toggle" class="btn btn-sm" type="button">Auto: OFF</button>
    <button id="debug-legend" class="btn btn-sm">Legenda</button>
    ${matchLog ? `<button id="debug-log" class="btn btn-sm">Log (${initialCount})</button>` : ''}
  `

  const legend = document.createElement('div')
  legend.id = 'debug-legend-panel'
  legend.className = 'debug-legend'
  legend.setAttribute('aria-label', 'Legenda de cores das criaturas')
  legend.innerHTML = `
    <div class="debug-legend-group"><span class="debug-legend-title">Defensores:</span> ${renderChips(LEGEND_ALLIES)}</div>
    <div class="debug-legend-group"><span class="debug-legend-title">Inimigos:</span> ${renderChips(LEGEND_ENEMIES)}</div>
  `

  let logPanel = null
  if (matchLog) {
    logPanel = document.createElement('div')
    logPanel.id = 'debug-log-panel'
    logPanel.className = 'debug-log-panel'
    logPanel.setAttribute('aria-label', 'Histórico de batalhas da partida')
    logPanel.innerHTML = `
      <div class="debug-log-actions">
        <button id="debug-log-copy" class="btn btn-sm">Copiar Log</button>
        <button id="debug-log-clear" class="btn btn-sm">Limpar Log</button>
      </div>
      <pre id="debug-log-text" class="debug-log-pre"></pre>
    `
  }

  document.body.insertBefore(bar, document.body.firstChild)
  bar.after(legend)
  if (logPanel) legend.after(logPanel)

  const elAdd = document.getElementById('debug-add-shells')
  const elSkip = document.getElementById('debug-skip-stage')
  const elSpeed = document.getElementById('debug-speed')
  const elAutoProfile = document.getElementById('debug-auto-profile')
  const elAutoToggle = document.getElementById('debug-auto-toggle')
  const elLegend = document.getElementById('debug-legend')

  function notifyToast(message) {
    try {
      window.dispatchEvent(new CustomEvent('dca:toast', { detail: message }))
    } catch (e) { /* ignore */ }
  }

  function clearAutoTimer() {
    if (autoTimer !== null) {
      clearTimeout(autoTimer)
      autoTimer = null
    }
  }

  function setAutoEnabled(next, reasonToast = '') {
    autoEnabled = Boolean(next)
    clearAutoTimer()
    elAutoToggle.textContent = autoEnabled ? 'Auto: ON' : 'Auto: OFF'
    elAutoToggle.classList.toggle('debug-btn-active', autoEnabled)
    if (autoEnabled) {
      consecutiveLosses = 0
      lastStageSeen = store.getState().unlockedStage
      bot.beginPrepRound()
      scheduleAutoStep(120)
    } else if (reasonToast) {
      notifyToast(reasonToast)
    }
  }

  function scheduleAutoStep(delayMs) {
    clearAutoTimer()
    if (!autoEnabled) return
    autoTimer = setTimeout(runAutoStep, delayMs)
  }

  function runAutoStep() {
    autoTimer = null
    if (!autoEnabled) return

    const state = store.getState()
    const albumOpen = Boolean(document.getElementById('album-modal')?.classList.contains('visible'))
    if (state.paused || albumOpen || state.mode === 'VIEW_SHARED') {
      scheduleAutoStep(400)
      return
    }

    if (state.unlockedStage !== lastStageSeen) {
      lastStageSeen = state.unlockedStage
      consecutiveLosses = 0
    }

    if (state.mode === 'BATTLE') {
      return
    }

    if (state.mode === 'RESULT') {
      const res = state.lastResult
      if (res?.isChampion) {
        setAutoEnabled(false, 'Auto concluído: Campeão! 🏆')
        return
      }
      if (res?.outcome === 'LOSS') {
        if (consecutiveLosses >= MAX_CONSECUTIVE_LOSSES) {
          setAutoEnabled(false, `Auto parado: ${MAX_CONSECUTIVE_LOSSES} derrotas seguidas na Fase ${state.unlockedStage}`)
          return
        }
      } else {
        consecutiveLosses = 0
      }

      const resultDelay = Math.max(250, Math.round(1000 / speed))
      autoTimer = setTimeout(() => {
        autoTimer = null
        if (!autoEnabled) return
        if (store.getState().mode === 'RESULT') {
          store.retryOrContinue()
          bot.beginPrepRound()
          scheduleAutoStep(Math.max(80, Math.round(240 / speed)))
        }
      }, resultDelay)
      return
    }

    if (state.mode === 'PREP') {
      const bossModal = document.getElementById('boss-intro-modal')
      if (bossModal && bossModal.classList.contains('visible') && !bossModal.classList.contains('is-exiting')) {
        const cardDelay = Math.max(300, Math.round(1200 / speed))
        autoTimer = setTimeout(() => {
          autoTimer = null
          if (!autoEnabled) return
          bossModal.click()
          scheduleAutoStep(Math.max(80, Math.round(240 / speed)))
        }, cardDelay)
        return
      }

      const action = bot.nextPrepAction(state)
      const stepDelay = Math.max(60, Math.round(240 / speed))
      if (action.type === 'BUY') {
        store.buyUnit(action.familyId)
        scheduleAutoStep(stepDelay)
      } else if (action.type === 'MERGE') {
        store.moveOrMergeOrSwap(action.fromCell, action.toCell)
        scheduleAutoStep(stepDelay)
      } else if (action.type === 'SELL') {
        store.sellUnit(action.cell)
        scheduleAutoStep(stepDelay)
      } else if (action.type === 'FIGHT') {
        store.startBattle()
      } else {
        scheduleAutoStep(300)
      }
    }
  }

  const unsubAuto = store.subscribe((state, event) => {
    if (event === 'DEBUG') {
      speed = state.speedMultiplier
      elSpeed.textContent = `Velocidade: ${speed}×`
    }
    if (event === 'RESET') {
      consecutiveLosses = 0
      lastStageSeen = state.unlockedStage
      bot.beginPrepRound()
    } else if (event === 'BATTLE_END') {
      if (state.lastResult?.outcome === 'WIN') {
        consecutiveLosses = 0
      } else if (state.lastResult?.outcome === 'LOSS') {
        if (state.unlockedStage !== lastStageSeen) {
          lastStageSeen = state.unlockedStage
          consecutiveLosses = 1
        } else {
          consecutiveLosses += 1
        }
      }
    }

    if (!autoEnabled) return
    if (['BATTLE_END', 'PREP', 'PAUSE', 'ALBUM', 'RESET', 'DEBUG'].includes(event)) {
      scheduleAutoStep(120)
    }
  })

  elAdd.addEventListener('click', () => {
    store.debugAddShells(50)
  })
  elSkip.addEventListener('click', () => {
    store.debugSkipStage()
  })
  elSpeed.addEventListener('click', () => {
    const idx = SPEEDS.indexOf(speed)
    speed = SPEEDS[(idx + 1) % SPEEDS.length]
    elSpeed.textContent = `Velocidade: ${speed}×`
    store.setSpeedMultiplier(speed)
  })
  elAutoProfile.addEventListener('change', () => {
    bot.setProfile(elAutoProfile.value)
    consecutiveLosses = 0
    if (autoEnabled) {
      scheduleAutoStep(100)
    }
  })
  elAutoToggle.addEventListener('click', () => {
    setAutoEnabled(!autoEnabled)
  })
  elLegend.addEventListener('click', () => {
    legend.classList.toggle('visible')
  })

  let unsubLog = null
  if (matchLog && logPanel) {
    const elLogBtn = document.getElementById('debug-log')
    const elLogText = document.getElementById('debug-log-text')
    const elLogCopy = document.getElementById('debug-log-copy')
    const elLogClear = document.getElementById('debug-log-clear')

    const syncLogView = (entries) => {
      const battleCount = entries.filter((e) => e.type === 'BATTLE').length
      elLogBtn.textContent = `Log (${battleCount})`
      elLogText.textContent = matchLog.formatText()
    }

    syncLogView(matchLog.getEntries())
    unsubLog = matchLog.subscribe(syncLogView)

    elLogBtn.addEventListener('click', () => {
      logPanel.classList.toggle('visible')
    })

    elLogCopy.addEventListener('click', async () => {
      const text = matchLog.formatText()
      try {
        await navigator.clipboard.writeText(text)
        elLogCopy.textContent = 'Copiado!'
        setTimeout(() => {
          elLogCopy.textContent = 'Copiar Log'
        }, 1500)
      } catch (e) {
        console.info(text)
        elLogCopy.textContent = 'Ver Console'
        setTimeout(() => {
          elLogCopy.textContent = 'Copiar Log'
        }, 1500)
      }
    })

    elLogClear.addEventListener('click', () => {
      matchLog.clear()
    })
  }

  return {
    destroy() {
      clearAutoTimer()
      unsubAuto()
      if (unsubLog) unsubLog()
      bar.remove()
      legend.remove()
      if (logPanel) logPanel.remove()
    },
  }
}
