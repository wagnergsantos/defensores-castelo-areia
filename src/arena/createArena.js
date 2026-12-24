// Defensores do Castelo de Areia — Configuração e bootstrap do Phaser.Game (4.3.0).
// Regras phaser4-core: sem preFX/postFX/setPipeline/setTintFill/Geom.Point/Math.PI2/tweens.timeline.
// Arena restrita a <div id="arena-host">, Scale.EXPAND, sem física.

import Phaser from 'phaser'
import { BootScene } from './BootScene.js'
import { ArenaScene } from './ArenaScene.js'

const LOGICAL_WIDTH = 720
const LOGICAL_HEIGHT = 1280

export function createArena(
  store,
  { loadingOverlay = null, onArenaReady = null, hasUserInteracted = null } = {}
) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'arena-host',
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    scale: {
      mode: Phaser.Scale.EXPAND,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      expandParent: false,
    },
    backgroundColor: '#f3dfb9',
    physics: undefined, // sem motor de física
    loader: {
      maxRetries: 2,
    },
    input: {
      activePointers: 1,
      keyboard: false,
      gamepad: false,
    },
    disableContextMenu: true,
    scene: [BootScene, ArenaScene],
    callbacks: {
      preBoot: (gameInstance) => {
        gameInstance.registry.set('store', store)
        gameInstance.registry.set('loadingOverlay', loadingOverlay)
        gameInstance.registry.set('onArenaReady', onArenaReady)
        gameInstance.registry.set('hasUserInteracted', hasUserInteracted)
      },
    },
  })

  const arenaHost = document.getElementById('arena-host')
  let resizeObserver = null
  if (arenaHost && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (game.scale) game.scale.refresh()
    })
    resizeObserver.observe(arenaHost)
  }

  const cleanupObserver = () => {
    if (resizeObserver) {
      resizeObserver.disconnect()
      resizeObserver = null
    }
  }

  game.events.once(Phaser.Core.Events.DESTROY, cleanupObserver)

  // Limpeza limpa em HMR do Vite
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      cleanupObserver()
      game.destroy(true)
    })
  }

  return game
}
