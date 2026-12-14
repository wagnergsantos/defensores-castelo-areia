// Defensores do Castelo de Areia — Controlador DOM do HUD, loja, modais (Etapa 1 + Etapa 2).
// Etapa 2: importa share.js para Compartilhar; album.js é controlado via callbacks do main.js.

import { getStage } from '../data/stages.js'
import { BUY_COST, getUnitSellValue } from '../data/units.js'
import { encodeSharedArmy } from '../core/share.js'

const FAMILY_LABELS = { siri: 'Siri', gaivota: 'Gaivota', polvo: 'Lula' }
const FAMILY_EMOJI = { siri: '🦀', gaivota: '🐦', polvo: '🦑' }

let store
let unsub
let onOpenAlbum
let onCloseAlbum

let elStage, elShells, elBossLabel, elBossBar, elBossWrap, elBossNum
let elBtnFight, elBtnReset, elResetModal, elBtnResetConfirm, elBtnResetCancel
let elShopSiri, elShopGaivota, elShopPolvo
let elSellWrap, elBtnSell, elSellValue
let elModal, elModalTitle, elModalSub, elModalActions
let elCredits
let elBtnAlbum, elBtnShare, elBtnMute
let elOnboardingEl

let lastRenderedResultRef = null

export function mountHUD(gameStore, { onOpenAlbum: oa, onCloseAlbum: oca } = {}) {
  store = gameStore
  onOpenAlbum = oa
  onCloseAlbum = oca

  buildDOM()
  bindEvents()
  render(store.getState())

  unsub = store.subscribe((state, event) => {
    render(state, event)
  })

  render(store.getState(), 'INIT')
}

function buildDOM() {
  const hudTop = document.getElementById('hud-top')
  const hudBottom = document.getElementById('hud-bottom')

  // HUD topo
  hudTop.innerHTML = `
    <div class="hud-row">
      <div class="stage-badge" id="stage-badge">Fase <span id="stage-num">1</span>/5</div>
      <div class="shells" id="shells">🐚 <span id="shells-num">40</span></div>
    </div>
    <div class="secondary-actions" id="secondary-actions">
      <button id="btn-reset" class="btn btn-ghost btn-sm">Recomeçar</button>
      <button id="btn-album" class="btn btn-ghost btn-sm" title="Álbum da Praia">📖 Álbum</button>
      <button id="btn-share" class="btn btn-ghost btn-sm" title="Compartilhar exército">🔗 Compartilhar</button>
      <button id="btn-mute" class="btn btn-ghost btn-sm" title="Mudo / Som">🔊 Som</button>
    </div>
  `

  // Barra de HP do chefe como overlay no topo da arena (não empurra o HUD topo)
  const arenaHost = document.getElementById('arena-host')
  const bossOverlay = document.createElement('div')
  bossOverlay.className = 'boss-hp-wrap'
  bossOverlay.id = 'boss-wrap'
  bossOverlay.innerHTML = `
    <div class="boss-hp-header">
      <span class="boss-hp-label" id="boss-label">Javali Colossal</span>
      <span class="boss-hp-num" id="boss-num"></span>
    </div>
    <div class="boss-hp-bar"><div class="boss-hp-fill" id="boss-fill" style="width:100%"></div></div>
  `
  arenaHost.appendChild(bossOverlay)

  elStage = document.getElementById('stage-num')
  elShells = document.getElementById('shells-num')
  elBossWrap = document.getElementById('boss-wrap')
  elBossLabel = document.getElementById('boss-label')
  elBossBar = document.getElementById('boss-fill')
  elBossNum = document.getElementById('boss-num')
  elBtnReset = document.getElementById('btn-reset')
  elBtnAlbum = document.getElementById('btn-album')
  elBtnShare = document.getElementById('btn-share')
  elBtnMute = document.getElementById('btn-mute')

  // Modal de confirmação de Recomeçar (2 toques sobre a tela de jogo)
  const resetModal = document.createElement('div')
  resetModal.className = 'modal'
  resetModal.id = 'reset-modal'
  resetModal.innerHTML = `
    <div class="modal-card">
      <h2 class="modal-title">Recomeçar partida?</h2>
      <p class="modal-sub">Você volta para a Fase 1 com 40 conchas e novas fases sorteadas.</p>
      <div class="modal-actions">
        <button id="btn-reset-confirm" class="btn btn-danger">Confirmar Recomeçar</button>
        <button id="btn-reset-cancel" class="btn btn-ghost">Cancelar</button>
      </div>
    </div>
  `
  document.body.appendChild(resetModal)
  elResetModal = resetModal
  elBtnResetConfirm = document.getElementById('btn-reset-confirm')
  elBtnResetCancel = document.getElementById('btn-reset-cancel')

  // HUD bottom: loja + ação
  hudBottom.innerHTML = `
    <div class="shop-row" id="shop-row">
      <button id="shop-siri" class="shop-btn">${FAMILY_EMOJI.siri} ${FAMILY_LABELS.siri}<span class="shop-cost">10 conchas</span></button>
      <button id="shop-gaivota" class="shop-btn">${FAMILY_EMOJI.gaivota} ${FAMILY_LABELS.gaivota}<span class="shop-cost">10 conchas</span></button>
      <button id="shop-polvo" class="shop-btn">${FAMILY_EMOJI.polvo} ${FAMILY_LABELS.polvo}<span class="shop-cost">10 conchas</span></button>
    </div>
    <div class="fight-row">
      <button id="btn-fight" class="btn btn-fight btn-primary">Lutar</button>
    </div>
    <div class="sell-wrap" id="sell-wrap">
      <button id="btn-sell" class="btn btn-sell btn-danger">Vender (+<span id="sell-value">0</span>)</button>
    </div>
  `

  elShopSiri = document.getElementById('shop-siri')
  elShopGaivota = document.getElementById('shop-gaivota')
  elShopPolvo = document.getElementById('shop-polvo')
  elBtnFight = document.getElementById('btn-fight')
  elSellWrap = document.getElementById('sell-wrap')
  elBtnSell = document.getElementById('btn-sell')
  elSellValue = document.getElementById('sell-value')


  // Modal
  const modal = document.createElement('div')
  modal.className = 'modal'
  modal.id = 'result-modal'
  modal.innerHTML = `
    <div class="modal-card" id="modal-card">
      <h2 id="modal-title" class="modal-title"></h2>
      <p id="modal-sub" class="modal-sub"></p>
      <div id="modal-actions" class="modal-actions"></div>
    </div>
  `
  document.body.appendChild(modal)
  elModal = document.getElementById('result-modal')
  elModalTitle = document.getElementById('modal-title')
  elModalSub = document.getElementById('modal-sub')
  elModalActions = document.getElementById('modal-actions')

  // Créditos rodapé (apenas primeiro nome/apelido da criança — responder Open Question com o apelido real)
  elCredits = document.createElement('div')
  elCredits.className = 'credits'
  elCredits.textContent = 'Criado por pai e filho • Créditos: filho (apenas apelido)'
  hudBottom.appendChild(elCredits)

  // Onboarding sem texto (Etapa 2): mãozinha animada na Fase 1 (só em PREP)
  const elOnboarding = document.createElement('div')
  elOnboarding.className = 'onboarding'
  elOnboarding.id = 'onboarding'
  elOnboarding.innerHTML = `
    <div class="hand">👇</div>
  `
  ;(document.getElementById('arena-host') || document.getElementById('game-area') || document.getElementById('app')).appendChild(elOnboarding)
  elOnboardingEl = elOnboarding
}

function bindEvents() {
  // Loja
  elShopSiri.addEventListener('click', () => onBuy('siri'))
  elShopGaivota.addEventListener('click', () => onBuy('gaivota'))
  elShopPolvo.addEventListener('click', () => onBuy('polvo'))

  // Lutar
  elBtnFight.addEventListener('click', () => {
    const res = store.startBattle()
    if (!res.ok) return
  })

  // Vender
  elBtnSell.addEventListener('click', () => {
    const sellCell = store.getState().selectedCell
    if (sellCell === null) return
    store.sellUnit(sellCell)
  })

  // Recomeçar (2 toques via modal)
  elBtnReset.addEventListener('click', () => {
    if (store.getState().mode === 'BATTLE') return
    elResetModal.classList.add('visible')
  })
  elBtnResetConfirm.addEventListener('click', () => {
    elResetModal.classList.remove('visible')
    store.resetProgress()
  })
  elBtnResetCancel.addEventListener('click', () => {
    elResetModal.classList.remove('visible')
  })
  elResetModal.addEventListener('click', (e) => {
    if (e.target === elResetModal) {
      elResetModal.classList.remove('visible')
    }
  })

  // Álbum (desativado durante BATTLE)
  elBtnAlbum.addEventListener('click', () => {
    if (store.getState().mode === 'BATTLE') return
    if (onOpenAlbum) onOpenAlbum()
  })

  // Compartilhar (desativado com tabuleiro vazio)
  elBtnShare.addEventListener('click', () => {
    if (store.getState().board.length === 0) return
    onShare()
  })

  // Mudo
  elBtnMute.addEventListener('click', () => {
    store.toggleMute()
    updateMuteIcon()
  })
}

function updateMuteIcon() {
  if (!elBtnMute) return
  elBtnMute.textContent = store.getState().muted ? '🔇 Som' : '🔊 Som'
}

function onShare() {
  const state = store.getState()
  if (state.board.length === 0) return
  const hash = encodeSharedArmy(state.board)
  const url = `${window.location.origin}${window.location.pathname}${hash}`
  const shareData = {
    title: 'Meu exército — Defensores do Castelo de Areia',
    text: 'Confira meu exército montado no jogo Defensores do Castelo de Areia!',
    url,
  }

  async function doShare() {
    try {
      if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
        await navigator.share(shareData)
        return
      }
      // Fallback: copiar para área de transferência
      await navigator.clipboard.writeText(url)
      showToast('Link copiado!')
    } catch (e) {
      try {
        await navigator.clipboard.writeText(url)
        showToast('Link copiado!')
      } catch (e2) {
        showToast('Não foi possível compartilhar.')
      }
    }
  }

  doShare()
}

function showToast(message) {
  let el = document.getElementById('dca-toast')
  if (!el) {
    el = document.createElement('div')
    el.id = 'dca-toast'
    el.className = 'toast'
    document.body.appendChild(el)
  }
  el.textContent = message
  el.classList.add('show')
  setTimeout(() => el.classList.remove('show'), 2000)
}

function onBuy(familyId) {
  store.buyUnit(familyId)
}

function render(state, event) {
  // Fase
  elStage.textContent = state.unlockedStage

  // Conchas
  elShells.textContent = state.shells

  // Botão Lutar: desabilitado se tabuleiro vazio ou não em PREP
  const boardEmpty = state.board.length === 0
  const inPrep = state.mode === 'PREP'
  elBtnFight.disabled = boardEmpty || state.mode !== 'PREP'

  // Loja ativa apenas em PREP, conchas >= 10 e tabuleiro não cheio
  const canBuy = inPrep && state.shells >= BUY_COST && state.board.length < 12
  ;[elShopSiri, elShopGaivota, elShopPolvo].forEach((b) => {
    b.disabled = !(inPrep && state.shells >= BUY_COST && state.board.length < 12)
  })

  // Botão Vender contextual (usa state.selectedCell, a fonte da verdade)
  const sellCell = state.selectedCell
  if (sellCell !== null && inPrep) {
    const unit = state.board.find((u) => u.cell === sellCell)
    if (unit) {
      const sellValue = getUnitSellValue(unit.level)
      elSellValue.textContent = sellValue
      elSellWrap.classList.add('visible')
    } else {
      elSellWrap.classList.remove('visible')
    }
  } else {
    elSellWrap.classList.remove('visible')
  }

  // Recomeçar desabilitado durante BATTLE
  elBtnReset.disabled = state.mode === 'BATTLE'
  if (state.mode === 'BATTLE' && elResetModal) {
    elResetModal.classList.remove('visible')
  }

  // Álbum desativado durante batalha
  elBtnAlbum.disabled = state.mode === 'BATTLE'

  // Compartilhar desativado com tabuleiro vazio
  elBtnShare.disabled = state.board.length === 0

  // Ícone de mudo
  updateMuteIcon()

  // Barra de HP do chefe (somente Fase 5 durante batalha)
  if (state.bossHp) {
    elBossWrap.classList.add('visible')
    const pct = Math.max(0, Math.min(100, Math.round((state.bossHp.hp / state.bossHp.maxHp) * 100)))
    elBossBar.style.width = `${pct}%`
    elBossNum.textContent = `${state.bossHp.hp} / ${state.bossHp.maxHp}`
  } else {
    elBossWrap.classList.remove('visible')
  }

  // Resultado / Tela de Campeão
  if (state.lastResult) {
    if (lastRenderedResultRef !== state.lastResult) {
      lastRenderedResultRef = state.lastResult
      showResult(state.lastResult)
    }
  } else {
    lastRenderedResultRef = null
    elModal.classList.remove('visible')
  }

  // Onboarding sem texto (Fase 1): mãozinha apenas em PREP até concluir o 1º combate da sessão
  const showOnboarding =
    state.mode === 'PREP' &&
    !state.hasCompletedFirstBattle &&
    state.unlockedStage === 1 &&
    state.paidKills.length === 0
  if (elOnboardingEl) {
    if (showOnboarding) elOnboardingEl.classList.add('visible')
    else elOnboardingEl.classList.remove('visible')
  }
}

function showResult(result) {
  elModal.classList.add('visible')
  elModalCard().className = result.isChampion ? 'modal-card champion' : 'modal-card'

  if (result.isChampion) {
    elModalTitle.textContent = 'Campeão da Praia!'
    elModalSub.textContent = `Você derrotou o Javali Colossal na Fase 5! Conchas: ${result.shells}`
  } else if (result.outcome === 'WIN') {
    elModalTitle.textContent = 'Vitória!'
    elModalSub.textContent = `Fase ${result.stageId} vencida. Conchas: ${result.shells}`
  } else {
    elModalTitle.textContent = 'Derrota'
    elModalSub.textContent = `O castelo foi abalado. Conchas: ${result.shells} (mínimo 10).`
  }

  elModalActions.innerHTML = ''
  const btnContinue = document.createElement('button')
  btnContinue.className = 'btn btn-primary btn-fight'
  btnContinue.textContent = result.isChampion ? 'Jogar Novamente' : 'Continuar'
  btnContinue.addEventListener('click', () => {
    elModal.classList.remove('visible')
    store.retryOrContinue()
  })
  elModalActions.appendChild(btnContinue)

  if (result.isChampion) {
    const btnReset = document.createElement('button')
    btnReset.className = 'btn btn-ghost'
    btnReset.textContent = 'Recomeçar do Zero'
    btnReset.addEventListener('click', () => {
      elModal.classList.remove('visible')
      store.resetProgress()
    })
    elModalActions.appendChild(btnReset)

    const btnShareChampion = document.createElement('button')
    btnShareChampion.className = 'btn btn-ghost btn-sm'
    btnShareChampion.textContent = 'Compartilhar exército'
    btnShareChampion.disabled = store.getState().board.length === 0
    btnShareChampion.addEventListener('click', () => onShare())
    elModalActions.appendChild(btnShareChampion)
  }
}

function elModalCard() {
  return document.getElementById('modal-card')
}

export function unmountHUD() {
  if (unsub) unsub()
}
