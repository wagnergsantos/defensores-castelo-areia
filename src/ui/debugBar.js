// Defensores do Castelo de Areia — Barra de depuração ?debug=1 (Etapa 2).
// Exposta somente quando a query string ?debug=1 está presente.

export function mountDebugBar(store) {
  if (!window.location.search.includes('debug=1')) return null

  const bar = document.createElement('div')
  bar.className = 'debug-bar visible'
  bar.setAttribute('aria-label', 'Barra de depuração')
  bar.innerHTML = `
    <button id="debug-add-shells" class="btn btn-sm">+50 conchas</button>
    <button id="debug-skip-stage" class="btn btn-sm">Pular Fase</button>
    <button id="debug-speed" class="btn btn-sm">1× / 2×</button>
  `
  document.body.insertBefore(bar, document.body.firstChild)

  const elAdd = document.getElementById('debug-add-shells')
  const elSkip = document.getElementById('debug-skip-stage')
  const elSpeed = document.getElementById('debug-speed')

  elAdd.addEventListener('click', () => {
    store.debugAddShells(50)
  })
  elSkip.addEventListener('click', () => {
    store.debugSkipStage()
  })
  let speed = store.getState().speedMultiplier || 1
  elSpeed.addEventListener('click', () => {
    speed = speed === 1 ? 2 : 1
    elSpeed.textContent = `${speed}× / ${speed === 1 ? 2 : 1}×`
    store.setSpeedMultiplier(speed)
  })

  return {
    destroy() {
      bar.remove()
    },
  }
}
