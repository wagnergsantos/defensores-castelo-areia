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
import { createArena } from './arena/createArena.js'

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
if (hashMatch) {
  const parsed = parseSharedArmy(hashMatch[1])
  if (parsed.ok) {
    parsedValidHash = true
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

// Banner de visualização compartilhada (#exercito=...)
let sharedBanner
function showSharedBanner() {
  if (sharedBanner) return
  const el = document.createElement('div')
  el.className = 'shared-banner visible'
  el.setAttribute('aria-label', 'Exército compartilhado — modo somente visualização')
  el.innerHTML = `
    <span>Exército compartilhado (somente visualização)</span>
    <button id="btn-shared-play" class="btn btn-sm btn-primary">Jogar</button>
  `
  // Inserir logo abaixo do HUD topo
  const hudTop = document.getElementById('hud-top')
  hudTop.parentNode.insertBefore(el, hudTop.nextSibling)
  sharedBanner = el
  document.getElementById('btn-shared-play').addEventListener('click', () => {
    store.exitSharedView()
    window.history.replaceState(null, '', window.location.pathname + window.location.search)
    // Após sair do modo compartilhado, voltar ao PREP normal do próprio save
    window.location.reload()
  })
}
function hideSharedBanner() {
  if (sharedBanner) { sharedBanner.remove(); sharedBanner = null }
}

// Barra de depuração (?debug=1)
mountDebugBar(store, { matchLog })

mountHUD(store, { onOpenAlbum: openAlbum, onCloseAlbum: closeAlbum })
createArena(store)

// Se VIEW_SHARED, exibir banner compartilhado
if (initialMode === 'VIEW_SHARED') {
  showSharedBanner()
}

store.subscribe((_state, event) => {
  if (event === 'RESET') hideSharedBanner()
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
