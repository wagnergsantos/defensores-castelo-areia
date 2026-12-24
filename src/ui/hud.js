// Defensores do Castelo de Areia — Controlador DOM do HUD v9.
// Topo com gradiente suave (mundo + onda + caminhada), fileira única inferior na zona do polegar e zero relógio visível.

import { MAX_STAGE, STAGE_META } from '../data/stages.js'
import {
  BUY_COST,
  DAY_MAX_STAGE,
  DEFENDER_BADGES,
  DEFENDER_SPRITES,
  defenderTextureKey,
  getEnemySkin,
  getUnitSellValue,
  worldOfStage,
} from '../data/units.js'
import { encodeSharedArmy } from '../core/share.js'

const FAMILY_LABELS = { siri: 'Siri', gaivota: 'Gaivota', polvo: 'Lula' }

const WORLD_META = {
  dia: { icon: '☀️', name: 'Praia de Dia' },
  noite: { icon: '🌙', name: 'Praia à Noite' },
}

const BOSS_MID_SVG = `
  <svg class="wave-boss-icon" width="11" height="11" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path fill-rule="evenodd" d="M8 1.5a5 5 0 0 0-5 5c0 1.85.95 3.45 2.3 4.35V13a1 1 0 0 0 1 1h3.4a1 1 0 0 0 1-1v-2.15A5 5 0 0 0 13 6.5a5 5 0 0 0-5-5ZM6.1 7.6a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Zm3.8 0a1.1 1.1 0 1 1 0-2.2 1.1 1.1 0 0 1 0 2.2Z" />
  </svg>
`.trim()

const BOSS_FINAL_SVG = `
  <svg class="wave-boss-icon" width="12" height="12" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
    <path d="M2.2 12.2h11.6v1.8H2.2zM2.2 11L1.4 4.8l3.7 3L8 3l2.9 4.8 3.7-3-.8 6.2H2.2z" />
  </svg>
`.trim()

const ALBUM_BOOK_SVG = `
  <svg class="dock-album-icon" viewBox="0 0 24 24" fill="rgba(255, 255, 255, 0.2)" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M2 6a2.5 2.5 0 0 1 2.5-2.5H10a2 2 0 0 1 2 2v14.5a1.5 1.5 0 0 0-1.5-1.5h-6A2.5 2.5 0 0 0 2 21V6Z" />
    <path d="M22 6a2.5 2.5 0 0 0-2.5-2.5H14a2 2 0 0 0-2 2v14.5a1.5 1.5 0 0 1 1.5-1.5h6A2.5 2.5 0 0 1 22 21V6Z" />
  </svg>
`.trim()

const CROSSED_SWORDS_SVG = `
  <svg class="fight-swords-icon" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M14.5 17.5 3 6V3h3l11.5 11.5" />
    <path d="M13 19l6-6" />
    <path d="M16 16l4 4" />
    <path d="M19 21l2-2" />
    <path d="M14.5 6.5 18 3h3v3l-3.5 3.5" />
    <path d="M5 14l4 4" />
    <path d="M7 17l-3 3" />
    <path d="M3 19l2 2" />
    <path d="M9.5 14.5 6 18" />
    <path d="M11 13l-1.5 1.5" />
  </svg>
`.trim()

function waveInWorld(stageId) {
  return stageId > DAY_MAX_STAGE ? stageId - DAY_MAX_STAGE : stageId
}

function getWorldBossSkin(world, waveInWorldNum) {
  const stageId = (world === 'noite' ? DAY_MAX_STAGE : 0) + waveInWorldNum
  const bossId = STAGE_META[String(stageId)]?.bossId || (waveInWorldNum === 5 ? 'javali' : 'javali_rei')
  return getEnemySkin(bossId, world)
}

let store
let unsub
let onOpenAlbum
let onCloseAlbum

let elStage, elStageWorldIcon, elWorldName, elShells
let elWaveStepper, elWaveTrackFill, elWaveNodes
let elBossLabel, elBossBar, elBossWrap, elBossNum
let elDividerBar, elShopContainer
let elBtnFight, elBtnAlbumTop, elBattleControls, elBtnBattlePause, elBtnBattleSpeed, elBtnMenu
let elMenuModal, elBtnMenuContinue
let elBtnReset, elResetLabel, elResetHint
let elShopSiri, elShopGaivota, elShopPolvo
let elBtnSell, elSellValue
let elModal, elModalTitle, elModalSub, elModalActions
let elBtnAlbum, elBtnShare, elBtnMute, elMuteIcon, elMuteLabel, elMusicVolume, elSfxVolume
let elBtnDamageNumbers, elDamageNumbersIcon, elDamageNumbersLabel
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

// Botão da loja flutuante: apenas miniatura nível 1 + custo em conchas, borda na cor da família.
// Sem nome visível nos botões; aria-label preserva descrição acessível.
function shopButton(family) {
  const key = defenderTextureKey(family, 1)
  const sprite = DEFENDER_SPRITES[key]
  const fallbackCode = DEFENDER_BADGES[key]?.code || family.slice(0, 2).toUpperCase()
  const icon = sprite
    ? `<img class="shop-icon" src="${import.meta.env.BASE_URL}${sprite}" alt="" aria-hidden="true" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false" /><span class="shop-fallback-code" aria-hidden="true" hidden>${fallbackCode}</span>`
    : `<span class="shop-fallback-code" aria-hidden="true">${fallbackCode}</span>`
  return `<button id="shop-${family}" class="shop-btn shop-btn-${family}" type="button" aria-label="Comprar ${FAMILY_LABELS[family]} por ${BUY_COST} conchas" title="Comprar ${FAMILY_LABELS[family]} (${BUY_COST} conchas)">${icon}<span class="shop-cost-pill" aria-hidden="true"><span class="shop-cost-shell">🐚</span><span class="shop-cost-num">${BUY_COST}</span></span></button>`
}

function buildWaveStepperHTML() {
  const nodes = []
  for (let wave = 1; wave <= DAY_MAX_STAGE; wave += 1) {
    if (wave === 5) {
      nodes.push(
        `<li class="wave-node boss boss-mid upcoming" data-wave="${wave}" aria-label="Onda ${wave}: Chefão">${BOSS_MID_SVG}</li>`
      )
    } else if (wave === DAY_MAX_STAGE) {
      nodes.push(
        `<li class="wave-node boss boss-final upcoming" data-wave="${wave}" aria-label="Onda ${wave}: Chefão Final">${BOSS_FINAL_SVG}</li>`
      )
    } else {
      nodes.push(
        `<li class="wave-node upcoming" data-wave="${wave}" aria-label="Onda ${wave}"></li>`
      )
    }
  }
  return `
    <ol class="wave-stepper" id="wave-stepper" aria-label="Progresso das ondas">
      <li class="wave-track" aria-hidden="true"><span class="wave-track-fill" id="wave-track-fill"></span></li>
      ${nodes.join('')}
    </ol>
  `
}

function buildDOM() {
  const hudTop = document.getElementById('hud-top')
  const hudBottom = document.getElementById('hud-bottom')
  const gameArea = document.getElementById('game-area')
  let arenaDivider = document.getElementById('arena-divider')
  if (!arenaDivider && gameArea) {
    arenaDivider = document.createElement('div')
    arenaDivider.id = 'arena-divider'
    gameArea.insertBefore(arenaDivider, hudBottom)
  }

  // Topo flutuante com gradiente suave: mundo + Onda N/10 + caminhada fina de 10 ondas
  hudTop.innerHTML = `
    <div class="hud-top-gradient">
      <div class="hud-world-line" id="stage-badge">
        <span id="stage-world-icon" class="world-icon" aria-hidden="true">☀️</span>
        <span id="world-name" class="world-heading">Praia de Dia</span>
        <span class="world-sep" aria-hidden="true">·</span>
        <span class="stage-wave-inline">Onda <span id="stage-num">1</span>/${DAY_MAX_STAGE}</span>
      </div>
      ${buildWaveStepperHTML()}
    </div>
    <div class="boss-hp-wrap" id="boss-wrap">
      <div class="boss-hp-header">
        <span class="boss-hp-label" id="boss-label">Chefe</span>
        <span class="boss-hp-num" id="boss-num"></span>
      </div>
      <div class="boss-hp-bar"><div class="boss-hp-fill" id="boss-fill" style="width:100%"></div></div>
    </div>
  `

  elStageWorldIcon = document.getElementById('stage-world-icon')
  elWorldName = document.getElementById('world-name')
  elStage = document.getElementById('stage-num')
  elWaveStepper = document.getElementById('wave-stepper')
  elWaveTrackFill = document.getElementById('wave-track-fill')
  elWaveNodes = Array.from(hudTop.querySelectorAll('.wave-node[data-wave]'))
  elBossWrap = document.getElementById('boss-wrap')
  elBossLabel = document.getElementById('boss-label')
  elBossBar = document.getElementById('boss-fill')
  elBossNum = document.getElementById('boss-num')

  // Divisa central da arena: botão grande vermelho com espadas cruzadas (sem texto) + vender contextual à direita
  arenaDivider.className = 'arena-divider'
  arenaDivider.innerHTML = `
    <button id="btn-fight" class="btn btn-fight-divider" type="button" aria-label="Iniciar batalha" title="Lutar">
      ${CROSSED_SWORDS_SVG}
    </button>
    <button id="btn-sell" class="btn btn-sell-divider" type="button" hidden aria-label="Vender defensor">🗑️ +<span id="sell-value">0</span></button>
  `
  elDividerBar = arenaDivider
  elBtnFight = document.getElementById('btn-fight')
  elBtnSell = document.getElementById('btn-sell')
  elSellValue = document.getElementById('sell-value')

  // Fileira única embaixo (zona do polegar):
  // Esquerda (base): Álbum em PREP / Pausa + Velocidade em BATTLE
  // Centro: Loja (visível em PREP)
  // Direita: Configurações no topo + Conchas na base
  hudBottom.className = 'hud-bottom-dock'
  hudBottom.innerHTML = `
    <div class="dock-left">
      <button id="btn-album-top" class="btn dock-square-btn dock-album-btn" type="button" aria-label="Abrir Álbum da Praia" title="Álbum">${ALBUM_BOOK_SVG}</button>
      <div id="battle-controls" class="dock-battle-controls" hidden>
        <button id="btn-battle-pause" class="btn dock-square-btn dock-battle-btn" type="button" aria-label="Pausar batalha" title="Pausar">⏸️</button>
        <button id="btn-battle-speed" class="btn dock-square-btn dock-battle-btn btn-speed" type="button" aria-label="Velocidade da batalha: 1×" title="Velocidade">1×</button>
      </div>
    </div>
    <div class="dock-center" id="shop-container">
      <div class="onboarding" id="onboarding"><div class="hand">👇</div></div>
      <div class="shop-row" id="shop-row">
        ${shopButton('siri')}
        ${shopButton('gaivota')}
        ${shopButton('polvo')}
      </div>
    </div>
    <div class="dock-right">
      <button id="btn-menu" class="btn dock-square-btn dock-settings-btn" type="button" aria-label="Abrir configurações" aria-haspopup="dialog" aria-controls="menu-modal" title="Configurações">⚙️</button>
      <div class="dock-shells" id="shells" aria-label="Conchas">
        <span class="shells-icon" aria-hidden="true">🐚</span><span id="shells-num">40</span>
      </div>
    </div>
  `
  elBtnAlbumTop = document.getElementById('btn-album-top')
  elBattleControls = document.getElementById('battle-controls')
  elBtnBattlePause = document.getElementById('btn-battle-pause')
  elBtnBattleSpeed = document.getElementById('btn-battle-speed')
  elShopContainer = document.getElementById('shop-container')
  elOnboardingEl = document.getElementById('onboarding')
  elShopSiri = document.getElementById('shop-siri')
  elShopGaivota = document.getElementById('shop-gaivota')
  elShopPolvo = document.getElementById('shop-polvo')
  elBtnMenu = document.getElementById('btn-menu')
  elShells = document.getElementById('shells-num')

  // Menu de configurações / pausa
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
        <button id="btn-damage-numbers" class="btn menu-item" type="button" aria-pressed="true">
          <span id="damage-numbers-icon" class="menu-item-icon" aria-hidden="true">🔢</span>
          <span id="damage-numbers-label" class="menu-item-text">Números de dano: ligado</span>
        </button>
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
  elBtnDamageNumbers = document.getElementById('btn-damage-numbers')
  elDamageNumbersIcon = document.getElementById('damage-numbers-icon')
  elDamageNumbersLabel = document.getElementById('damage-numbers-label')
  syncVolumeSliders()
  elBtnReset = document.getElementById('btn-reset')
  elResetLabel = document.getElementById('reset-label')
  elResetHint = document.getElementById('reset-hint')
  elNicknameInput = document.getElementById('nickname-input')
  elBtnNicknameConfirm = document.getElementById('btn-nickname-confirm')
  elBtnNicknameEdit = document.getElementById('btn-nickname-edit')

  syncNicknameUI()
  updateDamageNumbersUI()

  // Modal de resultado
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
  updateDamageNumbersUI()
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
    store.startBattle()
  })

  // Vender
  elBtnSell.addEventListener('click', () => {
    const sellCell = store.getState().selectedCell
    if (sellCell === null) return
    store.sellUnit(sellCell)
  })

  // Álbum na fileira inferior (1 toque fora de batalha)
  elBtnAlbumTop.addEventListener('click', () => {
    if (store.getState().mode === 'BATTLE') return
    if (onOpenAlbum) onOpenAlbum()
  })

  // Pausa durante a batalha (mesmo canto do Álbum)
  elBtnBattlePause.addEventListener('click', () => {
    openMenu()
  })

  // Velocidade da batalha (1× / 2×)
  elBtnBattleSpeed.addEventListener('click', () => {
    const current = store.getState().speedMultiplier || 1
    const next = current >= 2 ? 1 : 2
    store.setSpeedMultiplier(next)
  })

  // Configurações (sempre disponível)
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

  // Álbum pelo menu (desativado durante BATTLE)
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

  // Liga/desliga números de dano
  elBtnDamageNumbers.addEventListener('click', () => {
    store.toggleDamageNumbers()
    updateDamageNumbersUI()
  })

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

function updateDamageNumbersUI() {
  if (!elBtnDamageNumbers || !elDamageNumbersLabel) return
  const enabled = store.getState().showDamageNumbers !== false
  elBtnDamageNumbers.setAttribute('aria-pressed', String(enabled))
  if (elDamageNumbersIcon) elDamageNumbersIcon.textContent = enabled ? '🔢' : '🚫'
  elDamageNumbersLabel.textContent = enabled ? 'Números de dano: ligado' : 'Números de dano: desligado'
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

function renderWaveStepper(state, world) {
  if (!elWaveNodes || elWaveNodes.length === 0) return
  const currentWave = waveInWorld(state.unlockedStage)
  const allCleared = Boolean(state.lastResult?.isChampion)

  for (const node of elWaveNodes) {
    const wave = Number(node.dataset.wave)
    const isBoss = wave === 5 || wave === DAY_MAX_STAGE
    const isCompleted = allCleared || wave < currentWave
    const isCurrent = !allCleared && wave === currentWave

    node.classList.toggle('completed', isCompleted)
    node.classList.toggle('current', isCurrent)
    node.classList.toggle('upcoming', !isCompleted && !isCurrent)

    if (isCurrent) {
      node.setAttribute('aria-current', 'step')
    } else {
      node.removeAttribute('aria-current')
    }

    if (isBoss) {
      const skin = getWorldBossSkin(world, wave)
      const bossLabel = skin?.name || `Chefão onda ${wave}`
      const statusText = isCompleted ? 'vencida' : isCurrent ? 'atual' : 'futura'
      node.title = `Onda ${wave} — ${bossLabel}`
      node.setAttribute('aria-label', `Onda ${wave}, chefão ${bossLabel} (${statusText})`)
    } else {
      const statusText = isCompleted ? 'vencida' : isCurrent ? 'atual' : 'futura'
      node.setAttribute('aria-label', `Onda ${wave} (${statusText})`)
    }
  }

  if (elWaveStepper) {
    elWaveStepper.setAttribute('aria-label', `Progresso das ondas — Onda ${currentWave} de ${DAY_MAX_STAGE}`)
  }

  if (elWaveTrackFill) {
    const pct = ((allCleared ? DAY_MAX_STAGE - 1 : currentWave - 1) / (DAY_MAX_STAGE - 1)) * 100
    elWaveTrackFill.style.width = `${Math.max(0, Math.min(100, pct))}%`
  }
}

function render(state) {
  const world = worldOfStage(state.unlockedStage)
  const worldMeta = WORLD_META[world] || WORLD_META.dia

  if (elStageWorldIcon) elStageWorldIcon.textContent = worldMeta.icon
  if (elWorldName) elWorldName.textContent = worldMeta.name
  if (elStage) elStage.textContent = waveInWorld(state.unlockedStage)
  document.body.classList.toggle('theme-night', world === 'noite' && state.mode !== 'VIEW_SHARED')

  // Caminhada de 10 ondas
  renderWaveStepper(state, world)

  // Conchas
  elShells.textContent = state.shells

  const inBattle = state.mode === 'BATTLE'
  const inPrep = state.mode === 'PREP'
  const boardEmpty = state.board.length === 0

  // Esquerda embaixo: Álbum fora de batalha; Pausa + Velocidade no mesmo lugar durante a batalha
  elBtnAlbumTop.hidden = inBattle
  elBattleControls.hidden = !inBattle

  const speed = state.speedMultiplier || 1
  elBtnBattleSpeed.textContent = `${speed}×`
  elBtnBattleSpeed.classList.toggle('active', speed >= 2)
  elBtnBattleSpeed.setAttribute('aria-label', `Velocidade da batalha: ${speed}×`)

  // Divisa central e loja central somem na batalha (loja mantém espaço estrutural para alinhar cantos)
  if (elDividerBar) elDividerBar.hidden = !inPrep
  if (elShopContainer) elShopContainer.classList.toggle('is-hidden', !inPrep)

  elBtnFight.disabled = boardEmpty || !inPrep

  const canBuy = inPrep && state.shells >= BUY_COST && state.board.length < 12
  ;[elShopSiri, elShopGaivota, elShopPolvo].forEach((b) => {
    b.disabled = !canBuy
  })

  // Botão Vender contextual na divisa (usa state.selectedCell)
  const sellCell = state.selectedCell
  if (sellCell !== null && inPrep) {
    const unit = state.board.find((u) => u.cell === sellCell)
    if (unit) {
      const sellValue = getUnitSellValue(unit.tier ?? unit.level ?? 1)
      elSellValue.textContent = sellValue
      elBtnSell.setAttribute('aria-label', `Vender defensor por ${sellValue} conchas`)
      elBtnSell.hidden = false
    } else {
      elBtnSell.hidden = true
    }
  } else {
    elBtnSell.hidden = true
  }

  // Recomeçar e Álbum dentro do menu desativados durante BATTLE
  elBtnReset.disabled = inBattle
  elBtnAlbum.disabled = inBattle
  if (inBattle) {
    disarmReset()
  }

  // Compartilhar desativado com tabuleiro vazio
  elBtnShare.disabled = boardEmpty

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

  // Ícone de mudo e preferência de números de dano
  updateMuteIcon()
  updateDamageNumbersUI()

  // Barra de HP do chefe (abaixo da caminhada durante batalhas de chefe)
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
    inPrep &&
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
