// Defensores do Castelo de Areia — Controlador da tarja de loading imediata.
// Opera sobre o HTML/CSS puro já pintado no index.html (sem depender de Phaser).

export function createLoadingOverlay(doc = typeof document !== 'undefined' ? document : null) {
  const overlay = doc ? doc.getElementById('loading-overlay') : null
  const progressEl = doc ? doc.getElementById('loading-progress') : null
  const statusEl = doc ? doc.getElementById('loading-status') : null
  const pctEl = doc ? doc.getElementById('loading-pct') : null

  let hideTimer = null

  function clearHideTimer() {
    if (hideTimer !== null) {
      clearTimeout(hideTimer)
      hideTimer = null
    }
  }

  function isReducedMotion() {
    try {
      return Boolean(
        typeof window !== 'undefined' &&
          window.matchMedia &&
          window.matchMedia('(prefers-reduced-motion: reduce)').matches
      )
    } catch {
      return false
    }
  }

  function setProgress(value) {
    if (!progressEl) return
    const num = Number(value)
    if (!Number.isFinite(num)) return
    const clamped = Math.max(0, Math.min(1, num))
    progressEl.value = clamped
    if (pctEl) {
      pctEl.textContent = `${Math.round(clamped * 100)}%`
    }
  }

  function show({ label = 'Carregando...', world = 'dia', indeterminate = false } = {}) {
    if (!overlay) return
    clearHideTimer()
    overlay.classList.toggle('is-night', world === 'noite')
    if (statusEl) {
      statusEl.textContent = label
    }
    if (indeterminate) {
      if (progressEl) progressEl.removeAttribute('value')
      if (pctEl) pctEl.textContent = ''
    } else {
      setProgress(0)
    }
    overlay.hidden = false
    overlay.classList.remove('is-hidden')
  }

  function hide({ immediate = false } = {}) {
    if (!overlay) return
    clearHideTimer()
    if (progressEl) {
      progressEl.value = 1
    }
    if (pctEl) {
      pctEl.textContent = '100%'
    }
    overlay.classList.add('is-hidden')
    const delayMs = immediate ? 0 : (isReducedMotion() ? 120 : 280)
    if (delayMs === 0) {
      overlay.hidden = true
      return
    }
    hideTimer = setTimeout(() => {
      hideTimer = null
      overlay.hidden = true
    }, delayMs)
  }

  function isVisible() {
    if (!overlay) return false
    return !overlay.hidden && !overlay.classList.contains('is-hidden')
  }

  return {
    show,
    setProgress,
    hide,
    isVisible,
  }
}
