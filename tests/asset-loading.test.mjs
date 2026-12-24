// Defensores do Castelo de Areia — Testes de carregamento rápido, manifesto, tarja e SW.
// node:test. Valida orçamento de assets, isolamento por mundo, tarja de loading e hashes do SW.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { statSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import {
  getEssentialBootAssets,
  getWorldPhaserAssets,
  getWorldBossCardAssets,
  getNextWorld,
  getAllWorldTextureKeys,
  getMusicAsset,
  SFX_KEYS,
} from '../src/data/assetManifest.js'
import { createLoadingOverlay } from '../src/ui/loadingOverlay.js'
import { collectDistAssetHashes, generateServiceWorkerSource, SW_CACHE_NAME } from '../scripts/swPlugin.mjs'

function fileSize(relPublicPath) {
  return statSync(join('public', relPublicPath)).size
}

describe('assetManifest.js — carregamento essencial e mundos futuros', () => {
  it('getEssentialBootAssets(dia) inclui core + apenas mundo dia (sem música, noite ou cards)', () => {
    const essential = getEssentialBootAssets('dia')
    assert.strictEqual(essential.world, 'dia')
    assert.strictEqual(essential.bg.key, 'beach_bg')
    assert.strictEqual(essential.bg.path, 'assets/sprites/fundos/praia-bg.webp')
    assert.strictEqual(essential.defenders.length, 9)
    assert.strictEqual(essential.castle.length, 3)
    assert.strictEqual(essential.enemies.length, 6)
    assert.strictEqual(essential.sfx.length, SFX_KEYS.length)

    const allPaths = [
      essential.bg.path,
      ...essential.defenders.map((d) => d.path),
      ...essential.castle.map((c) => c.path),
      ...essential.enemies.map((e) => e.path),
      ...essential.sfx.flatMap((s) => s.urls),
    ]
    assert.ok(!allPaths.some((p) => p.includes('musica.m4a')), 'música não pode estar no boot')
    assert.ok(!allPaths.some((p) => p.includes('viloes/noite/')), 'vilões da noite não podem estar no boot dia')
    assert.ok(!allPaths.some((p) => p.includes('praia-noite-bg.webp')), 'fundo da noite não pode estar no boot dia')
    assert.ok(!allPaths.some((p) => p.includes('sprites/cards/')), 'cards/splashes não podem estar no boot')
  })

  it('getEssentialBootAssets(noite) inclui core + apenas mundo noite (sem dia, música ou cards)', () => {
    const essential = getEssentialBootAssets('noite')
    assert.strictEqual(essential.world, 'noite')
    assert.strictEqual(essential.bg.key, 'beach_night_bg')
    assert.strictEqual(essential.enemies.length, 6)
    assert.ok(essential.enemies.every((e) => e.path.includes('viloes/noite/')))
    assert.ok(!essential.enemies.some((e) => e.path.includes('viloes/dia/')))
    assert.strictEqual(getAllWorldTextureKeys('noite').length, 7)
  })

  it('getNextWorld e helpers suportam mundos futuros sem alteração de código', () => {
    assert.strictEqual(getNextWorld('dia'), 'noite')
    assert.strictEqual(getNextWorld('noite'), null)
    assert.strictEqual(getNextWorld('dia', ['dia', 'noite', 'vulcao', 'manguezal']), 'noite')
    assert.strictEqual(getNextWorld('noite', ['dia', 'noite', 'vulcao', 'manguezal']), 'vulcao')
    assert.strictEqual(getNextWorld('manguezal', ['dia', 'noite', 'vulcao', 'manguezal']), null)

    const fakeCatalog = {
      javali: {
        id: 'javali',
        isBoss: true,
        skins: {
          vulcao: {
            textureKey: 'javali_vulcao',
            sprite: 'assets/sprites/viloes/vulcao/cabra-montesa.webp',
            splash: 'assets/sprites/cards/splash-cabra-montesa.webp',
          },
        },
      },
      cobra: {
        id: 'cobra',
        isBoss: false,
        skins: {
          vulcao: {
            textureKey: 'cobra_vulcao',
            sprite: 'assets/sprites/viloes/vulcao/salamandra.webp',
          },
        },
      },
    }
    const fakeBgs = {
      vulcao: { key: 'vulcao_bg', sprite: 'assets/sprites/fundos/vulcao-bg.webp' },
    }
    const worldAssets = getWorldPhaserAssets('vulcao', {
      enemyCatalog: fakeCatalog,
      worldBackgrounds: fakeBgs,
      getEnemySkin: (id, w) => {
        const s = fakeCatalog[id]?.skins?.[w]
        return s ? { ...s, world: w } : null
      },
    })
    assert.strictEqual(worldAssets.bg.key, 'vulcao_bg')
    assert.strictEqual(worldAssets.enemies.length, 2)

    const bossCards = getWorldBossCardAssets('vulcao', {
      enemyCatalog: fakeCatalog,
      getEnemySkin: (id, w) => fakeCatalog[id]?.skins?.[w] || null,
    })
    assert.deepStrictEqual(bossCards, ['assets/sprites/cards/splash-cabra-montesa.webp'])
    assert.deepStrictEqual(getMusicAsset(), { key: 'musica', urls: ['assets/audio/musica.m4a'] })
  })

  it('orçamento de bytes: boot essencial < 3 MB e delta por mundo adicional < 700 KB', () => {
    const essentialDia = getEssentialBootAssets('dia')
    const essentialDiaBytes =
      fileSize(essentialDia.bg.path) +
      essentialDia.defenders.reduce((acc, d) => acc + fileSize(d.path), 0) +
      essentialDia.castle.reduce((acc, c) => acc + fileSize(c.path), 0) +
      essentialDia.enemies.reduce((acc, e) => acc + fileSize(e.path), 0) +
      essentialDia.sfx.reduce((acc, s) => acc + fileSize(s.urls[0]), 0)

    assert.ok(essentialDiaBytes < 500 * 1024, `assets essenciais dia acima do esperado: ${essentialDiaBytes}`)

    const noite = getWorldPhaserAssets('noite')
    const noiteSpritesBytes =
      fileSize(noite.bg.path) + noite.enemies.reduce((acc, e) => acc + fileSize(e.path), 0)
    const noiteBossBytes = getWorldBossCardAssets('noite').reduce((acc, p) => acc + fileSize(p), 0)
    assert.ok(
      noiteSpritesBytes + noiteBossBytes < 700 * 1024,
      `mundo adicional acima de 700 KB: ${noiteSpritesBytes + noiteBossBytes}`
    )
  })
})

describe('loadingOverlay.js — tarja de progresso', () => {
  it('é no-op seguro sem DOM', () => {
    const ov = createLoadingOverlay(null)
    assert.doesNotThrow(() => {
      ov.show({ label: 'Teste', world: 'dia' })
      ov.setProgress(0.5)
      ov.hide()
    })
    assert.strictEqual(ov.isVisible(), false)
  })

  it('atualiza progresso com clamp [0..1], modo indeterminado, tema noturno e fade hide', () => {
    const makeClassList = () => {
      const set = new Set()
      return {
        add: (c) => set.add(c),
        remove: (c) => set.delete(c),
        contains: (c) => set.has(c),
        toggle: (c, force) => {
          const next = force === undefined ? !set.has(c) : Boolean(force)
          if (next) set.add(c)
          else set.delete(c)
        },
      }
    }
    const progressAttrs = new Map()
    const progress = {
      value: 0,
      removeAttribute: (k) => {
        progressAttrs.delete(k)
        if (k === 'value') progress.value = undefined
      },
    }
    const overlay = { hidden: false, classList: makeClassList() }
    const status = { textContent: '' }
    const pct = { textContent: '' }
    const doc = {
      getElementById: (id) =>
        ({
          'loading-overlay': overlay,
          'loading-progress': progress,
          'loading-status': status,
          'loading-pct': pct,
        })[id] || null,
    }

    const ctrl = createLoadingOverlay(doc)
    assert.strictEqual(ctrl.isVisible(), true)

    ctrl.setProgress(-0.5)
    assert.strictEqual(progress.value, 0)
    assert.strictEqual(pct.textContent, '0%')

    ctrl.setProgress(0.426)
    assert.strictEqual(progress.value, 0.426)
    assert.strictEqual(pct.textContent, '43%')

    ctrl.setProgress(1.9)
    assert.strictEqual(progress.value, 1)
    assert.strictEqual(pct.textContent, '100%')

    ctrl.show({ label: 'Carregando Praia à Noite...', world: 'noite', indeterminate: true })
    assert.strictEqual(overlay.hidden, false)
    assert.strictEqual(overlay.classList.contains('is-night'), true)
    assert.strictEqual(status.textContent, 'Carregando Praia à Noite...')
    assert.strictEqual(progress.value, undefined)
    assert.strictEqual(pct.textContent, '')

    ctrl.hide({ immediate: true })
    assert.strictEqual(overlay.hidden, true)
    assert.strictEqual(overlay.classList.contains('is-hidden'), true)
    assert.strictEqual(progress.value, 1)
    assert.strictEqual(pct.textContent, '100%')
  })
})

describe('swPlugin.mjs — manifesto SHA-256 do Service Worker', () => {
  it('coleta apenas dist/assets/**, atualiza hash quando conteúdo muda e exclui index.html/sw.js', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'dca-sw-test-'))
    try {
      mkdirSync(join(dir, 'assets', 'sprites'), { recursive: true })
      writeFileSync(join(dir, 'index.html'), '<html>v1</html>')
      writeFileSync(join(dir, 'sw.js'), '// old')
      writeFileSync(join(dir, 'assets', 'app-abc.js'), 'console.log(1)')
      writeFileSync(join(dir, 'assets', 'sprites', 'siri.webp'), 'img-v1')

      const h1 = await collectDistAssetHashes(dir)
      assert.deepStrictEqual(Object.keys(h1), ['assets/app-abc.js', 'assets/sprites/siri.webp'])
      assert.strictEqual(h1['index.html'], undefined)
      assert.strictEqual(h1['sw.js'], undefined)

      writeFileSync(join(dir, 'assets', 'sprites', 'siri.webp'), 'img-v2')
      const h2 = await collectDistAssetHashes(dir)
      assert.strictEqual(h2['assets/app-abc.js'], h1['assets/app-abc.js'])
      assert.notStrictEqual(h2['assets/sprites/siri.webp'], h1['assets/sprites/siri.webp'])

      const swSrc = generateServiceWorkerSource(h2)
      assert.ok(swSrc.includes(SW_CACHE_NAME))
      assert.ok(swSrc.includes("req.headers.has('range')"))
      assert.ok(swSrc.includes("req.mode === 'navigate'"))
      assert.ok(swSrc.includes("res.status === 200 && res.type === 'basic'"))
      assert.ok(swSrc.includes('assets/sprites/siri.webp'))
    } finally {
      rmSync(dir, { recursive: true, force: true })
    }
  })
})
