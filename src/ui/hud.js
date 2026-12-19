// Defensores do Castelo de Areia — Controlador DOM do HUD, loja, modais (Etapa 1 + Etapa 2).
// Etapa 2: importa share.js para Compartilhar; album.js é controlado via callbacks do main.js.

import { MAX_STAGE, STAGE_META } from '../data/stages.js'
import { BUY_COST, DAY_MAX_STAGE, getUnitSellValue, DEFENDER_SPRITES, defenderTextureKey, getEnemySkin, worldOfStage } from '../data/units.js'
import { encodeSharedArmy } from '../core/share.js'

const FAMILY_LABELS = { siri: 'Siri', gaivota: 'Gaivota', polvo: 'Lula' }

function waveInWorld(stageId) {
  return stageId > DAY_MAX_STAGE ? stageId - DAY_MAX_STAGE : stageId
}

let store
let unsub
let onOpenAlbum
let onCloseAlbum

let elStage, elStageWorldIcon, elShells, elTimerWrap, elTimerNum, elBossLabel, elBossBar, elBossWrap, elBossNum
let elBtnFight, elBtnMenu, elMenuModal, elBtnMenuContinue
let elBtnReset, elResetLabel, elResetHint
let elShopSiri, elShopGaivota, elShopPolvo
let elBtnSell, elSellValue
let elModal, elModalTitle, elModalSub, elModalActions
let elBtnAlbum, elBtnShare, elBtnMute, elMuteIcon, elMuteLabel, elMusicVolume, elSfxVolume
let elNicknameInput, elBtnNicknameConfirm, elBtnNicknameEdit
let elOnboardingEl

let lastRenderedResultRef = null
let resetArmed = false
let resetArmTimer = null
let nicknameEditing = false

function onToastEvent(e) {
  if (e?.detail) showToast(String(e.detail))
}

export function mountHUD(gameStore, { onOpenAlbum: oa, onCloseAlbum: oca } = {}) {
  store = gameStore
  onOpenAlbum = oa
  onCloseAlbum = oca

  buildDOM()
  bindEvents()
  window.addEventListener('dca:toast', onToastEvent)
  render(store.getState())

  unsub = store.subscribe((state, event) => {
    render(state, event)
  })

  render(store.getState(), 'INIT')
}

// Botão da loja com a miniatura do sprite de nível 1 (o que a compra entrega).
// Se a imagem falhar, o nome + custo continuam identificando o botão.
function shopButton(family) {
  const sprite = DEFENDER_SPRITES[defenderTextureKey(family, 1)]
  const icon = sprite
    ? `<img class="shop-icon" src="${import.meta.env.BASE_URL}${sprite}" alt="" aria-hidden="true" loading="lazy" onerror="this.remove()" />`
    : ''
  return `<button id="shop-${family}" class="shop-btn" type="button" aria-label="Comprar ${FAMILY_LABELS[family]} por ${BUY_COST} conchas">${icon}<span class="shop-text"><span class="shop-name">${FAMILY_LABELS[family]}</span><span class="shop-cost">🐚 ${BUY_COST}</span></span></button>`
}

function buildDOM() {
  const hudTop = document.getElementById('hud-top')
  const hudBottom = document.getElementById('hud-bottom')

  // HUD topo (1 linha: fase, timer de batalha, conchas e engrenagem)
  hudTop.innerHTML = `
    <div class="hud-row">
      <div class="stage-badge" id="stage-badge"><span id="stage-world-icon">☀️</span> Onda <span id="stage-num">1</span>/${DAY_MAX_STAGE}</div>
      <div class="battle-timer" id="battle-timer" hidden aria-live="off">⏱️ <span id="timer-num">45</span>s</div>
      <div class="hud-right">
        <div class="shells" id="shells">🐚 <span id="shells-num">40</span></div>
        <button id="btn-menu" class="btn btn-icon" type="button" aria-label="Abrir menu" aria-haspopup="dialog" aria-controls="menu-modal" title="Menu">⚙️</button>
      </div>
    </div>
  `

  // Barra de HP do chefe como overlay no topo da arena (não empurra o HUD topo)
  const arenaHost = document.getElementById('arena-host')
  const bossOverlay = document.createElement('div')
  bossOverlay.className = 'boss-hp-wrap'
  bossOverlay.id = 'boss-wrap'
  bossOverlay.innerHTML = `
    <div class="boss-hp-header">
      <span class="boss-hp-label" id="boss-label">Chefe</span>
      <span class="boss-hp-num" id="boss-num"></span>
    </div>
    <div class="boss-hp-bar"><div class="boss-hp-fill" id="boss-fill" style="width:100%"></div></div>
  `
  arenaHost.appendChild(bossOverlay)

  elStage = document.getElementById('stage-num')
  elStageWorldIcon = document.getElementById('stage-world-icon')
  elShells = document.getElementById('shells-num')
  elTimerWrap = document.getElementById('battle-timer')
  elTimerNum = document.getElementById('timer-num')
  elBossWrap = document.getElementById('boss-wrap')
  elBossLabel = document.getElementById('boss-label')
  elBossBar = document.getElementById('boss-fill')
  elBossNum = document.getElementById('boss-num')
  elBtnMenu = document.getElementById('btn-menu')

  // Menu de pausa (engrenagem)
  const menuModal = document.createElement('div')
  menuModal.className = 'modal menu-modal'
  menuModal.id = 'menu-modal'
  menuModal.setAttribute('role', 'dialog')
  menuModal.setAttribute('aria-modal', 'true')
  menuModal.setAttribute('aria-labelledby', 'menu-title')
  menuModal.innerHTML = `
    <div class="modal-card menu-card">
      <div class="menu-header">
        <h2 id="menu-title" class="menu-title">Menu</h2>
        <span class="menu-paused-badge">Jogo pausado</span>
      </div>
      <div class="menu-list">
        <button id="btn-menu-continue" class="btn menu-item menu-item-primary" type="button">
          <span class="menu-item-icon" aria-hidden="true">▶</span>
          <span class="menu-item-text">Continuar</span>
        </button>
        <button id="btn-album" class="btn menu-item" type="button">
          <span class="menu-item-icon" aria-hidden="true">📖</span>
          <span class="menu-item-text">Álbum</span>
        </button>
        <button id="btn-share" class="btn menu-item" type="button">
          <span class="menu-item-icon" aria-hidden="true">🔗</span>
          <span class="menu-item-text">Compartilhar</span>
        </button>
        <button id="btn-mute" class="btn menu-item" type="button">
          <span id="mute-icon" class="menu-item-icon" aria-hidden="true">🔊</span>
          <span id="mute-label" class="menu-item-text">Som: ligado</span>
        </button>
        <label class="menu-volume">
          <span class="menu-item-icon" aria-hidden="true">🎵</span>
          <span class="menu-volume-label">Música</span>
          <input id="music-volume" type="range" min="0" max="100" step="1" aria-label="Volume da música" />
        </label>
        <label class="menu-volume">
          <span class="menu-item-icon" aria-hidden="true">🔔</span>
          <span class="menu-volume-label">Efeitos</span>
          <input id="sfx-volume" type="range" min="0" max="100" step="1" aria-label="Volume dos efeitos" />
        </label>
        <hr class="menu-divider" />
        <div class="menu-nickname">
          <label for="nickname-input" class="menu-item-label">Seu nome no exército:</label>
          <div class="menu-nickname-row">
            <input id="nickname-input" type="text" maxlength="20" placeholder="Ex.: Leo" aria-label="Apelido para o exército" />
            <button id="btn-nickname-confirm" class="btn btn-sm menu-nickname-btn menu-nickname-confirm" type="button" hidden>Confirmar</button>
            <button id="btn-nickname-edit" class="btn btn-sm menu-nickname-btn menu-nickname-edit" type="button" hidden>Editar</button>
          </div>
        </div>
        <hr class="menu-divider" />
        <button id="btn-reset" class="btn menu-item menu-item-danger" type="button">
          <span class="menu-item-icon" aria-hidden="true">↺</span>
          <span class="menu-item-body">
            <span id="reset-label" class="menu-item-text">Recomeçar</span>
            <span id="reset-hint" class="menu-hint">(toque 2x para confirmar)</span>
          </span>
        </button>
      </div>
    </div>
  `
  document.body.appendChild(menuModal)
  elMenuModal = menuModal
  elBtnMenuContinue = document.getElementById('btn-menu-continue')
  elBtnAlbum = document.getElementById('btn-album')
  elBtnShare = document.getElementById('btn-share')
  elBtnMute = document.getElementById('btn-mute')
  elMuteIcon = document.getElementById('mute-icon')
  elMuteLabel = document.getElementById('mute-label')
  elMusicVolume = document.getElementById('music-volume')
  elSfxVolume = document.getElementById('sfx-volume')
  syncVolumeSliders()
  elBtnReset = document.getElementById('btn-reset')
  elResetLabel = document.getElementById('reset-label')
  elResetHint = document.getElementById('reset-hint')
  elNicknameInput = document.getElementById('nickname-input')
  elBtnNicknameConfirm = document.getElementById('btn-nickname-confirm')
  elBtnNicknameEdit = document.getElementById('btn-nickname-edit')

  syncNicknameUI()

  // HUD bottom: loja compacta + ação única (Lutar + Vender lado a lado)
  hudBottom.innerHTML = `
    <div class="shop-row" id="shop-row">
      ${shopButton('siri')}
      ${shopButton('gaivota')}
      ${shopButton('polvo')}
    </div>
    <div class="action-row">
      <button id="btn-fight" class="btn btn-fight btn-primary" type="button">⚔️ Lutar</button>
      <button id="btn-sell" class="btn btn-sell btn-danger" type="button" hidden>Vender (+<span id="sell-value">0</span>)</button>
    </div>
  `

  elShopSiri = document.getElementById('shop-siri')
  elShopGaivota = document.getElementById('shop-gaivota')
  elShopPolvo = document.getElementById('shop-polvo')
  elBtnFight = document.getElementById('btn-fight')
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

function disarmReset() {
  if (resetArmTimer) {
    clearTimeout(resetArmTimer)
    resetArmTimer = null
  }
  resetArmed = false
  if (elBtnReset) elBtnReset.classList.remove('armed')
  if (elResetLabel) elResetLabel.textContent = 'Recomeçar'
  if (elResetHint) elResetHint.textContent = '(toque 2x para confirmar)'
}

function openMenu() {
  disarmReset()
  syncVolumeSliders()
  syncNicknameUI()
  updateMuteIcon()
  if (elMenuModal) elMenuModal.classList.add('visible')
  store.setPaused(true)
}

function closeMenu() {
  disarmReset()
  syncNicknameUI()
  if (elMenuModal) elMenuModal.classList.remove('visible')
  store.setPaused(false)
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

  // Menu (engrenagem) + pausa
  elBtnMenu.addEventListener('click', () => {
    openMenu()
  })
  elBtnMenuContinue.addEventListener('click', () => {
    closeMenu()
  })
  elMenuModal.addEventListener('click', (e) => {
    if (e.target === elMenuModal) {
      closeMenu()
    }
  })
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && elMenuModal && elMenuModal.classList.contains('visible')) {
      closeMenu()
    }
  })

  // Recomeçar (2 toques inline dentro do menu, janela de 3s; desativado em BATTLE)
  elBtnReset.addEventListener('click', () => {
    if (store.getState().mode === 'BATTLE') return
    if (!resetArmed) {
      resetArmed = true
      elBtnReset.classList.add('armed')
      elResetLabel.textContent = 'Confirmar Recomeçar'
      elResetHint.textContent = 'toque novamente agora'
      resetArmTimer = setTimeout(disarmReset, 3000)
      return
    }
    disarmReset()
    closeMenu()
    store.resetProgress()
  })

  // Álbum (desativado durante BATTLE)
  elBtnAlbum.addEventListener('click', () => {
    if (store.getState().mode === 'BATTLE') return
    closeMenu()
    if (onOpenAlbum) onOpenAlbum()
  })

  // Compartilhar (desativado com tabuleiro vazio; mantém menu aberto para preservar pausa)
  elBtnShare.addEventListener('click', () => {
    if (store.getState().board.length === 0) return
    onShare()
  })

  // Mudo
  elBtnMute.addEventListener('click', () => {
    store.toggleMute()
    updateMuteIcon()
  })

  // Volumes separados: música de fundo e efeitos
  elMusicVolume.addEventListener('input', () => store.setVolume('music', elMusicVolume.value / 100))
  elSfxVolume.addEventListener('input', () => store.setVolume('sfx', elSfxVolume.value / 100))

  // Apelido do exército
  elNicknameInput.addEventListener('input', () => {
    if (nicknameEditing) syncNicknameUI({ preserveDraft: true })
  })
  elNicknameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && nicknameEditing && elBtnNicknameConfirm && !elBtnNicknameConfirm.hidden) {
      e.preventDefault()
      confirmNickname()
    }
  })
  elBtnNicknameConfirm.addEventListener('click', () => {
    confirmNickname()
  })
  elBtnNicknameEdit.addEventListener('click', () => {
    nicknameEditing = true
    syncNicknameUI({ preserveDraft: true })
    elNicknameInput.focus()
    elNicknameInput.select()
  })
}

function syncNicknameUI({ preserveDraft = false } = {}) {
  if (!elNicknameInput || !elBtnNicknameConfirm || !elBtnNicknameEdit) return
  const saved = (store.getState().childNickname || '').trim()
  if (!preserveDraft) {
    elNicknameInput.value = saved
    nicknameEditing = saved.length === 0
  }
  if (nicknameEditing) {
    elNicknameInput.readOnly = false
    const draft = elNicknameInput.value.trim()
    elBtnNicknameConfirm.hidden = !(draft.length > 0 || saved.length > 0)
    elBtnNicknameEdit.hidden = true
  } else {
    elNicknameInput.readOnly = true
    elBtnNicknameConfirm.hidden = true
    elBtnNicknameEdit.hidden = false
  }
}

function confirmNickname() {
  if (!elNicknameInput) return
  const value = elNicknameInput.value.trim().slice(0, 20)
  store.setChildNickname(value)
  elNicknameInput.value = value
  nicknameEditing = value.length === 0
  syncNicknameUI({ preserveDraft: true })
  showToast(value ? `Nome salvo: ${value}` : 'Nome removido')
}

function syncVolumeSliders() {
  if (!elMusicVolume || !elSfxVolume) return
  const state = store.getState()
  elMusicVolume.value = Math.round((state.musicVolume ?? 0.35) * 100)
  elSfxVolume.value = Math.round((state.sfxVolume ?? 1) * 100)
}

function updateMuteIcon() {
  if (!elBtnMute || !elMuteIcon || !elMuteLabel) return
  const muted = store.getState().muted
  elMuteIcon.textContent = muted ? '🔇' : '🔊'
  elMuteLabel.textContent = muted ? 'Som: mudo' : 'Som: ligado'
}

function onShare() {
  const state = store.getState()
  if (state.board.length === 0) return
  const hash = encodeSharedArmy(state.board, state.childNickname)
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
  // Mundo + Onda (☀️/🌙 Onda X/10) + Tema escuro noturno
  const world = worldOfStage(state.unlockedStage)
  if (elStageWorldIcon) elStageWorldIcon.textContent = world === 'noite' ? '🌙' : '☀️'
  elStage.textContent = waveInWorld(state.unlockedStage)
  document.body.classList.toggle('theme-night', world === 'noite' && state.mode !== 'VIEW_SHARED')

  // Conchas
  elShells.textContent = state.shells

  // Timer regressivo durante a batalha (45s → 0s)
  if (state.mode === 'BATTLE' && state.battleTimeLeftMs !== null && state.battleTimeLeftMs !== undefined) {
    const sec = Math.ceil(state.battleTimeLeftMs / 1000)
    elTimerNum.textContent = sec
    elTimerWrap.hidden = false
    elTimerWrap.classList.toggle('urgent', sec <= 10)
  } else {
    elTimerWrap.hidden = true
    elTimerWrap.classList.remove('urgent')
  }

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
      const sellValue = getUnitSellValue(unit.tier ?? unit.level ?? 1)
      elSellValue.textContent = sellValue
      elBtnSell.hidden = false
    } else {
      elBtnSell.hidden = true
    }
  } else {
    elBtnSell.hidden = true
  }

  // Recomeçar e Álbum desativados durante BATTLE
  elBtnReset.disabled = state.mode === 'BATTLE'
  elBtnAlbum.disabled = state.mode === 'BATTLE'
  if (state.mode === 'BATTLE') {
    disarmReset()
  }

  // Compartilhar desativado com tabuleiro vazio
  elBtnShare.disabled = state.board.length === 0

  // Sincronizar visibilidade do menu com estado de pausa / resultado
  if (elMenuModal) {
    if (state.lastResult || !state.paused) {
      if (elMenuModal.classList.contains('visible')) {
        elMenuModal.classList.remove('visible')
        disarmReset()
      }
      if (state.lastResult && state.paused) {
        store.setPaused(false)
      }
    } else if (state.paused && !elMenuModal.classList.contains('visible')) {
      elMenuModal.classList.add('visible')
    }
  }

  // Ícone de mudo
  updateMuteIcon()

  // Barra de HP do chefe (fases de chefe durante batalha)
  if (state.bossHp) {
    elBossWrap.classList.add('visible')
    elBossLabel.textContent = state.bossHp.name || 'Chefe'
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
  elModalCard().className = result.isChampion
    ? 'modal-card champion'
    : (result.isDayChampion ? 'modal-card day-champion' : 'modal-card')

  const world = worldOfStage(result.stageId)
  const worldIcon = world === 'noite' ? '🌙' : '☀️'
  const wave = waveInWorld(result.stageId)

  if (result.isChampion) {
    const finalBossId = STAGE_META[String(MAX_STAGE)]?.bossId || 'javali_rei'
    const finalBossName = getEnemySkin(finalBossId, worldOfStage(MAX_STAGE))?.name || 'Javali Rei'
    elModalTitle.textContent = 'Campeão da Praia!'
    elModalSub.textContent = `Você venceu ${finalBossName} na Onda Final! Conchas: ${result.shells}`
  } else if (result.isDayChampion) {
    elModalTitle.textContent = 'Dia vencido!'
    elModalSub.textContent = `A noite chegou — evoluções liberadas 🌙 (Conchas: ${result.shells})`
  } else if (result.outcome === 'WIN') {
    elModalTitle.textContent = 'Vitória!'
    elModalSub.textContent = `${worldIcon} Onda ${wave}/${DAY_MAX_STAGE} vencida. Conchas: ${result.shells}`
  } else {
    elModalTitle.textContent = 'Derrota'
    elModalSub.textContent = `O castelo foi abalado. Conchas: ${result.shells} (mínimo 10).`
  }

  elModalActions.innerHTML = ''
  const btnContinue = document.createElement('button')
  btnContinue.className = 'btn btn-primary btn-fight'
  btnContinue.textContent = result.isChampion
    ? 'Jogar Novamente'
    : (result.isDayChampion ? 'Entrar na Noite 🌙' : 'Continuar')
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
  window.removeEventListener('dca:toast', onToastEvent)
  if (unsub) unsub()
}
