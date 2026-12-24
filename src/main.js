// Defensores do Castelo de Areia — Entrypoint de bootstrap (Etapa 1 + Etapa 2).
// Carrega save síncrono, cria o GameStore, monta hud.js, álbum, debug e inicia a arena Phaser.

import './style.css'

import { createStorage, createDefaultSave } from './core/storage.js'
import { createGameStore } from './core/store.js'
import { createMatchLogger } from './core/matchLog.js'
import { parseSharedArmy } from './core/share.js'
import { MAX_STAGE } from './data/stages.js'
import { mountHUD } from './ui/hud.js'
import { mountAlbum } from './ui/album.js'
import { mountDebugBar } from './ui/debugBar.js'
import { mountSharedArmyModal } from './ui/sharedArmyModal.js'
import { mountBossIntroModal } from './ui/bossIntroModal.js'
import { createLoadingOverlay } from './ui/loadingOverlay.js'
import { createArena } from './arena/createArena.js'

const loadingOverlay = createLoadingOverlay()
let userInteracted = false
const markUserInteracted = () => {
  userInteracted = true
  window.removeEventListener('pointerdown', markUserInteracted, true)
  window.removeEventListener('keydown', markUserInteracted, true)
}
window.addEventListener('pointerdown', markUserInteracted, { capture: true, passive: true })
window.addEventListener('keydown', markUserInteracted, { capture: true, passive: true })

const storage = createStorage()

// Precedência de URL: #exercito=... resolve o estado base (VIEW_SHARED ou PREP);
// se ?vitrine=1 coexistir, o Álbum abre como overlay por cima.
const hash = window.location.hash || ''
const params = new URLSearchParams(window.location.search)
const vitrine = params.get('vitrine') === '1'
const debug = params.get('debug') === '1'
const rawStageParam = params.get('fase') ?? params.get('stage')
const parsedStage = rawStageParam !== null ? parseInt(rawStageParam, 10) : NaN
const debugStage =
  debug && Number.isInteger(parsedStage) && parsedStage >= 1 && parsedStage <= MAX_STAGE
    ? parsedStage
    : null

let sharedBoard = null
let debugBoard = null
let initialMode = 'PREP'

const hashMatch = hash.match(/#exercito=([^&]*)/)
let parsedValidHash = false
let sharedNickname = ''
if (hashMatch) {
  const parsed = parseSharedArmy(hashMatch[1])
  if (parsed.ok) {
    parsedValidHash = true
    sharedNickname = parsed.nickname || ''
    if (debug) {
      debugBoard = parsed.board
    } else {
      sharedBoard = parsed.board
      initialMode = 'VIEW_SHARED'
    }
  } else {
    // Payload inválido: descartar a hash com aviso seguro (feito na UI/hud via toast)
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
  }
}

const isDebugSandbox = debug && (debugBoard !== null || debugStage !== null)
const effectiveStorage = isDebugSandbox
  ? (() => {
      const snapshot = createDefaultSave()
      return { load: () => snapshot, save: () => {}, clear: () => {} }
    })()
  : storage

const store = createGameStore({
  storage: effectiveStorage,
  initialMode,
  sharedBoard,
  debugEnabled: debug,
  debugStage,
  debugBoard,
})
const matchLog = createMatchLogger(store)

// Expor store e log globalmente para depuração de console (útil em mobile)
;(window)._dcaStore = store
;(window)._dcaLog = matchLog

// Álbum da Praia (?vitrine=1) e botão Álbum no HUD
let album
function openAlbum() {
  if (!album) album = mountAlbum(store, () => { albumOpen = false })
  album.open()
  albumOpen = true
}
function closeAlbum() {
  if (album) { album.close(); albumOpen = false }
}
let albumOpen = false

// Modal de visualização compartilhada (#exercito=...)
let sharedArmyModal = null
function handleExitSharedView() {
  if (sharedArmyModal) {
    sharedArmyModal.destroy()
    sharedArmyModal = null
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.search)
  store.exitSharedView()
}

// Barra de depuração (?debug=1)
mountDebugBar(store, { matchLog })

mountHUD(store, { onOpenAlbum: openAlbum, onCloseAlbum: closeAlbum })
const bossIntro = mountBossIntroModal(store, { skipInitial: true })

function registerServiceWorker() {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
  const base = import.meta.env.BASE_URL || '/'
  navigator.serviceWorker
    .register(`${base}sw.js`, { scope: base, updateViaCache: 'none' })
    .catch(() => {})
}

function handleArenaReady() {
  if (!vitrine) bossIntro.sync()
  registerServiceWorker()
}

try {
  createArena(store, {
    loadingOverlay,
    onArenaReady: handleArenaReady,
    hasUserInteracted: () => userInteracted,
  })
} catch (err) {
  console.error('[main] falha ao inicializar a arena:', err)
  loadingOverlay.hide()
  throw err
}

// Se VIEW_SHARED, exibir modal somente com a formação compartilhada
if (initialMode === 'VIEW_SHARED' && sharedBoard) {
  sharedArmyModal = mountSharedArmyModal(sharedBoard, { onClose: handleExitSharedView, childNickname: sharedNickname })
  sharedArmyModal.open()
}

store.subscribe((_state, event) => {
  if (event === 'RESET' && sharedArmyModal) {
    sharedArmyModal.destroy()
    sharedArmyModal = null
  }
})

// Se ?vitrine=1 no boot com VIEW_SHARED, abrir álbum por cima; se só ?vitrine=1, abrir álbum em PREP
if (vitrine) {
  // defer para garantir que o HUD esteja montado
  setTimeout(() => openAlbum(), 0)
}

// Payload de hash inválida: aviso discreto (toast) já feito via history.replaceState acima.
// Exibir toast de hash inválida se houver #exercito= mas parsing falhou.
if (hashMatch && !parsedValidHash) {
  setTimeout(() => {
    const t = document.createElement('div')
    t.id = 'dca-toast'
    t.className = 'toast show'
    t.textContent = 'Código de exército inválido. Iniciando normalmente.'
    document.body.appendChild(t)
    setTimeout(() => t.remove(), 2500)
  }, 100)
}

// Listener de hashchange ignorado durante BATTLE
window.addEventListener('hashchange', () => {
  if (store.getState().mode === 'BATTLE') return
  // Reavaliar apenas se não estiver em álbum
  if (!albumOpen) {
    window.location.reload()
  }
})
