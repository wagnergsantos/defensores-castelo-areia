// Defensores do Castelo de Areia — Modal de Exército Compartilhado (#exercito=...).
// Exibe somente a formação 4×3 recebida + castelo e faixa do mar, ocultando o restante do tabuleiro.

import { DEFENDER_BADGES, DEFENDER_NAMES, DEFENDER_SPRITES, defenderTextureKey } from '../data/units.js'

const CELL_COUNT = 12

function createSvgEl(tag, attrs = {}) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v))
  }
  return el
}

function buildCastleSvg() {
  const svg = createSvgEl('svg', {
    class: 'shared-castle-svg',
    viewBox: '0 0 180 120',
    'aria-hidden': 'true',
  })

  const shapes = [
    // Base do castelo de areia
    { tag: 'rect', attrs: { x: 34, y: 42, width: 112, height: 66, rx: 8, fill: '#d9b38c' } },
    // Torres laterais e central
    { tag: 'rect', attrs: { x: 24, y: 24, width: 30, height: 84, rx: 6, fill: '#cfa376' } },
    { tag: 'rect', attrs: { x: 126, y: 24, width: 30, height: 84, rx: 6, fill: '#cfa376' } },
    { tag: 'rect', attrs: { x: 68, y: 14, width: 44, height: 42, rx: 6, fill: '#cfa376' } },
    // Ameias
    { tag: 'rect', attrs: { x: 26, y: 18, width: 10, height: 8, fill: '#e5c49f' } },
    { tag: 'rect', attrs: { x: 42, y: 18, width: 10, height: 8, fill: '#e5c49f' } },
    { tag: 'rect', attrs: { x: 72, y: 8, width: 10, height: 8, fill: '#e5c49f' } },
    { tag: 'rect', attrs: { x: 98, y: 8, width: 10, height: 8, fill: '#e5c49f' } },
    { tag: 'rect', attrs: { x: 128, y: 18, width: 10, height: 8, fill: '#e5c49f' } },
    { tag: 'rect', attrs: { x: 144, y: 18, width: 10, height: 8, fill: '#e5c49f' } },
    // Portão em arco
    {
      tag: 'path',
      attrs: {
        d: 'M76 108 V82 A14 14 0 0 1 104 82 V108 Z',
        fill: '#7a5634',
      },
    },
  ]

  for (const s of shapes) {
    svg.appendChild(createSvgEl(s.tag, s.attrs))
  }

  return svg
}

function buildUnitBadgeSvg(badge, fullName, starsText, level) {
  const svg = createSvgEl('svg', {
    class: 'shared-unit-svg',
    viewBox: '0 0 128 128',
    role: 'img',
    'aria-label': `${fullName}, nível ${level}`,
  })

  const titleEl = createSvgEl('title')
  titleEl.textContent = `${fullName} (${starsText})`
  svg.appendChild(titleEl)

  svg.appendChild(
    createSvgEl('rect', {
      x: 4,
      y: 4,
      width: 120,
      height: 120,
      rx: 18,
      fill: badge.fill,
      stroke: '#ffffff',
      'stroke-width': 6,
    })
  )
  svg.appendChild(createSvgEl('circle', { cx: 64, cy: 52, r: 34, fill: '#ffffff' }))

  const codeText = createSvgEl('text', {
    x: 64,
    y: 54,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    'font-family': "system-ui, 'Segoe UI', Roboto, sans-serif",
    'font-weight': 800,
    'font-size': 34,
    fill: '#1e1e1e',
  })
  codeText.textContent = badge.code
  svg.appendChild(codeText)

  const labelText = createSvgEl('text', {
    x: 64,
    y: 106,
    'text-anchor': 'middle',
    'dominant-baseline': 'central',
    'font-family': "system-ui, 'Segoe UI', Roboto, sans-serif",
    'font-weight': 800,
    'font-size': 18,
    fill: '#ffffff',
    stroke: '#1e1e1e',
    'stroke-width': 4.5,
    'stroke-linejoin': 'round',
    'paint-order': 'stroke',
  })
  labelText.textContent = badge.label
  svg.appendChild(labelText)

  return svg
}

function buildUnitNode(unit) {
  const key = defenderTextureKey(unit.familyId, unit.level)
  const badge = DEFENDER_BADGES[key] || { code: '?', label: unit.familyId, fill: '#cccccc' }
  const fullName = (DEFENDER_NAMES[unit.familyId] && DEFENDER_NAMES[unit.familyId][unit.level]) || badge.label
  const starsText = '★'.repeat(unit.level)

  const unitEl = document.createElement('div')
  unitEl.className = `shared-unit shared-unit-level-${unit.level}`

  const spritePath = DEFENDER_SPRITES[key]
  if (spritePath) {
    const img = document.createElement('img')
    img.className = 'shared-unit-sprite'
    img.src = `${import.meta.env.BASE_URL}${spritePath}`
    img.alt = `${fullName}, nível ${unit.level}`
    img.title = `${fullName} (${starsText})`
    img.loading = 'lazy'
    img.addEventListener(
      'error',
      () => {
        img.replaceWith(buildUnitBadgeSvg(badge, fullName, starsText, unit.level))
      },
      { once: true }
    )
    unitEl.appendChild(img)
  } else {
    unitEl.appendChild(buildUnitBadgeSvg(badge, fullName, starsText, unit.level))
  }

  const starsEl = document.createElement('div')
  starsEl.className = 'shared-unit-stars'
  starsEl.setAttribute('aria-hidden', 'true')
  starsEl.textContent = starsText

  unitEl.appendChild(starsEl)
  return unitEl
}

export function mountSharedArmyModal(sharedBoard = [], { onClose } = {}) {
  const board = Array.isArray(sharedBoard) ? sharedBoard : []
  const unitCount = board.length
  const totalStars = board.reduce((acc, u) => acc + u.level, 0)
  const summaryText = `Somente visualização • ${unitCount} ${unitCount === 1 ? 'defensor' : 'defensores'} • ${totalStars} ★`

  const modal = document.createElement('div')
  modal.id = 'shared-army-modal'
  modal.className = 'modal shared-modal'
  modal.setAttribute('role', 'dialog')
  modal.setAttribute('aria-modal', 'true')
  modal.setAttribute('aria-labelledby', 'shared-army-title')

  const card = document.createElement('div')
  card.className = 'shared-modal-card'

  const header = document.createElement('div')
  header.className = 'shared-modal-header'

  const titleGroup = document.createElement('div')
  const title = document.createElement('h2')
  title.id = 'shared-army-title'
  title.className = 'modal-title'
  title.textContent = 'Exército Compartilhado'

  const sub = document.createElement('p')
  sub.className = 'shared-modal-sub'
  sub.textContent = summaryText

  titleGroup.appendChild(title)
  titleGroup.appendChild(sub)

  const btnClose = document.createElement('button')
  btnClose.id = 'btn-shared-close'
  btnClose.className = 'btn btn-icon shared-close-btn'
  btnClose.type = 'button'
  btnClose.setAttribute('aria-label', 'Fechar e ir para o meu jogo')
  btnClose.textContent = '✕'

  header.appendChild(titleGroup)
  header.appendChild(btnClose)

  const scene = document.createElement('div')
  scene.className = 'shared-board-scene'
  scene.setAttribute('role', 'region')
  scene.setAttribute('aria-label', 'Formação compartilhada do exército')

  const grid = document.createElement('div')
  grid.className = 'shared-board-grid'

  const unitByCell = new Map(board.map((u) => [u.cell, u]))
  for (let cell = 0; cell < CELL_COUNT; cell += 1) {
    const cellEl = document.createElement('div')
    cellEl.className = 'shared-cell'
    cellEl.dataset.cell = String(cell)
    const unit = unitByCell.get(cell)
    if (unit) {
      cellEl.appendChild(buildUnitNode(unit))
    }
    grid.appendChild(cellEl)
  }

  const castleStrip = document.createElement('div')
  castleStrip.className = 'shared-castle-strip'
  castleStrip.appendChild(buildCastleSvg())

  const seaStrip = document.createElement('div')
  seaStrip.className = 'shared-sea-strip'
  seaStrip.setAttribute('aria-hidden', 'true')
  for (const bandClass of ['sea-wet', 'sea-foam', 'sea-shallow', 'sea-deep']) {
    const band = document.createElement('div')
    band.className = bandClass
    seaStrip.appendChild(band)
  }

  scene.appendChild(grid)
  scene.appendChild(castleStrip)
  scene.appendChild(seaStrip)

  const actions = document.createElement('div')
  actions.className = 'shared-modal-actions'

  const btnDismiss = document.createElement('button')
  btnDismiss.id = 'btn-shared-dismiss'
  btnDismiss.className = 'btn btn-ghost btn-shared-dismiss'
  btnDismiss.type = 'button'
  btnDismiss.textContent = 'Ir para o meu jogo'
  actions.appendChild(btnDismiss)

  card.appendChild(header)
  card.appendChild(scene)
  card.appendChild(actions)
  modal.appendChild(card)
  document.body.appendChild(modal)

  let closed = false
  let keyListenerAttached = false

  function setGameAreaInert(isInert) {
    const gameArea = document.getElementById('game-area')
    if (!gameArea) return
    gameArea.inert = isInert
    if (isInert) {
      gameArea.setAttribute('aria-hidden', 'true')
    } else {
      gameArea.removeAttribute('aria-hidden')
    }
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modal.classList.contains('visible')) {
      close()
    }
  }

  function detachKeyListener() {
    if (keyListenerAttached) {
      document.removeEventListener('keydown', onKeyDown)
      keyListenerAttached = false
    }
  }

  function open() {
    closed = false
    modal.classList.add('visible')
    setGameAreaInert(true)
    if (!keyListenerAttached) {
      document.addEventListener('keydown', onKeyDown)
      keyListenerAttached = true
    }
    btnDismiss.focus()
  }

  function close() {
    if (closed) return
    closed = true
    modal.classList.remove('visible')
    setGameAreaInert(false)
    detachKeyListener()
    if (onClose) onClose()
  }

  function destroy() {
    setGameAreaInert(false)
    detachKeyListener()
    modal.remove()
  }

  btnDismiss.addEventListener('click', close)
  btnClose.addEventListener('click', close)

  return {
    open,
    close,
    destroy,
  }
}
