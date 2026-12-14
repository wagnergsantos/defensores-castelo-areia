// Defensores do Castelo de Areia — Barra de depuração ?debug=1 (Etapa 2).
// Exposta somente quando a query string ?debug=1 está presente.

const LEGEND_ALLIES = [
  { code: 'S1', name: 'Siri', fill: '#e85d5d' },
  { code: 'S2', name: 'Caranguejo-Aranha', fill: '#d94848' },
  { code: 'S3', name: 'Caranguejo Colossal', fill: '#b83232' },
  { code: 'G1', name: 'Gaivota', fill: '#7ab3ff' },
  { code: 'G2', name: 'Albatroz', fill: '#4d94ff' },
  { code: 'G3', name: 'Pássaro da Tempestade', fill: '#2563eb' },
  { code: 'L1', name: 'Lula', fill: '#b36bff' },
  { code: 'P2', name: 'Polvo', fill: '#9333ea' },
  { code: 'K3', name: 'Kraken', fill: '#6b21a8' },
]

const LEGEND_ENEMIES = [
  { code: 'CO', name: 'Cobra Malandra', fill: '#7c3aed' },
  { code: 'AR', name: 'Árvore Malvada', fill: '#65a30d' },
  { code: 'CR', name: 'Coruja Sombria', fill: '#4c1d95' },
  { code: 'TA', name: 'Tatu-bola', fill: '#92400e' },
  { code: 'JA', name: 'Javali Colossal', fill: '#be185d' },
  { code: 'JR', name: 'Javali Rei', fill: '#881337' },
]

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

  let speed = store.getState().speedMultiplier || 1
  const initialCount = matchLog ? matchLog.getEntries().filter((e) => e.type === 'BATTLE').length : 0

  const bar = document.createElement('div')
  bar.className = 'debug-bar visible'
  bar.setAttribute('aria-label', 'Barra de depuração')
  bar.innerHTML = `
    <button id="debug-add-shells" class="btn btn-sm">+50 conchas</button>
    <button id="debug-skip-stage" class="btn btn-sm">Pular Fase</button>
    <button id="debug-speed" class="btn btn-sm">Velocidade: ${speed}×</button>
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
  const elLegend = document.getElementById('debug-legend')

  elAdd.addEventListener('click', () => {
    store.debugAddShells(50)
  })
  elSkip.addEventListener('click', () => {
    store.debugSkipStage()
  })
  elSpeed.addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1
    elSpeed.textContent = `Velocidade: ${speed}×`
    store.setSpeedMultiplier(speed)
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
      if (unsubLog) unsubLog()
      bar.remove()
      legend.remove()
      if (logPanel) logPanel.remove()
    },
  }
}
