// Defensores do Castelo de Areia — Configuração e bootstrap do Phaser.Game (4.3.0).
// Regras phaser4-core: sem preFX/postFX/setPipeline/setTintFill/Geom.Point/Math.PI2/tweens.timeline.
// Arena restrita a <div id="arena-host">, Scale.FIT, sem física.

import Phaser from 'phaser'
import { BootScene } from './BootScene.js'
import { ArenaScene } from './ArenaScene.js'

const LOGICAL_WIDTH = 720
const LOGICAL_HEIGHT = 840

export function createArena(store) {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'arena-host',
    width: LOGICAL_WIDTH,
    height: LOGICAL_HEIGHT,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
      expandParent: false,
    },
    backgroundColor: '#e8d3b0',
    physics: undefined, // sem motor de física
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
      },
    },
  })

  // Limpeza limpa em HMR do Vite
  if (import.meta.hot) {
    import.meta.hot.dispose(() => {
      game.destroy(true)
    })
  }

  return game
}
