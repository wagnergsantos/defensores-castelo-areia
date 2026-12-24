// Defensores do Castelo de Areia — Testes do splash automático de apresentação do chefão.
// node:test. Valida buildBossSplashData para ondas atuais, paridade com sim.js e mundos futuros.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { buildBossSplashData } from '../src/ui/bossIntroModal.js'
import { createBattleState } from '../src/core/sim.js'
import { STAGE_META } from '../src/data/stages.js'

describe('bossIntroModal.js — buildBossSplashData', () => {
  it('retorna dados exatos (nome, habilidade, splash, HP e dano com bossMult) para as ondas 5/10/15/20', () => {
    const cases = [
      {
        stageId: 5,
        bossId: 'javali',
        world: 'dia',
        name: 'Capivara Colossal',
        abilityName: 'Mordida Múltipla',
        splash: 'assets/sprites/cards/splash-capivara.webp',
        hp: 2414,
        damage: 60,
      },
      {
        stageId: 10,
        bossId: 'javali_rei',
        world: 'dia',
        name: 'Onça Rainha',
        abilityName: 'Garra Giratória',
        splash: 'assets/sprites/cards/splash-onca-rainha.webp',
        hp: 3366,
        damage: 81,
      },
      {
        stageId: 15,
        bossId: 'javali',
        world: 'noite',
        name: 'Javali Colossal',
        abilityName: 'Pisada',
        splash: 'assets/sprites/cards/splash-javali.webp',
        hp: 4930,
        damage: 123,
      },
      {
        stageId: 20,
        bossId: 'javali_rei',
        world: 'noite',
        name: 'Javali Rei',
        abilityName: 'Pisada Real',
        splash: 'assets/sprites/cards/splash-javali-rei.webp',
        hp: 5508,
        damage: 132,
      },
    ]

    for (const c of cases) {
      const data = buildBossSplashData(c.stageId)
      assert.ok(data, `Splash esperado na onda ${c.stageId}`)
      assert.strictEqual(data.stageId, c.stageId)
      assert.strictEqual(data.bossId, c.bossId)
      assert.strictEqual(data.world, c.world)
      assert.strictEqual(data.name, c.name)
      assert.strictEqual(data.abilityName, c.abilityName)
      assert.strictEqual(data.splash, c.splash)
      assert.match(data.splashColor, /^#[0-9a-f]{6}$/i)
      assert.strictEqual(data.hp, c.hp)
      assert.strictEqual(data.damage, c.damage)
      assert.strictEqual(data.bossMult, STAGE_META[String(c.stageId)].bossMult)

      // Paridade exata com sim.js
      const simState = createBattleState([], c.stageId)
      const bossEntity = simState.entities.find((e) => e.team === 'enemy' && e.isBoss)
      assert.ok(bossEntity, `Boss ausente na simulação da onda ${c.stageId}`)
      assert.strictEqual(data.hp, bossEntity.maxHp)
      assert.strictEqual(data.damage, bossEntity.damage)
    }
  })

  it('retorna null para ondas sem chefão', () => {
    for (const stageId of [1, 4, 6, 11, 19]) {
      assert.strictEqual(buildBossSplashData(stageId), null)
    }
  })

  it('suporta os 4 chefões futuros (Vulcão e Manguezal) sem código novo por chefão', () => {
    const fakeCatalog = {
      javali: {
        id: 'javali',
        badge: { fill: '#be185d' },
        stats: { hp: 3400, damage: 85 },
        skins: {
          vulcao: {
            name: 'Cabra Montesa',
            sprite: 'assets/sprites/viloes/vulcao/cabra-montesa.webp',
            splash: 'assets/sprites/cards/splash-cabra-montesa.webp',
            splashColor: '#d9480f',
            ability: { name: 'Cabeçada de Pedra', vfx: 'ram' },
          },
          manguezal: {
            name: 'Soberana-do-lodo',
            sprite: 'assets/sprites/viloes/manguezal/soberana-do-lodo.webp',
            splash: 'assets/sprites/cards/splash-soberana-do-lodo.webp',
            splashColor: '#2b8a3e',
            ability: { name: 'Cura do Mangue', vfx: 'heal' },
          },
        },
      },
      javali_rei: {
        id: 'javali_rei',
        badge: { fill: '#1f2937' },
        stats: { hp: 5100, damage: 122 },
        skins: {
          vulcao: {
            name: 'Javali de Magma Rei',
            sprite: 'assets/sprites/viloes/vulcao/javali-magma-rei.webp',
            splash: 'assets/sprites/cards/splash-javali-magma-rei.webp',
            splashColor: '#b91c1c',
            ability: { name: 'Bufada de Magma', vfx: 'magma_breath' },
          },
          manguezal: {
            name: 'Rei do Apicum',
            sprite: 'assets/sprites/viloes/manguezal/rei-do-apicum.webp',
            splash: 'assets/sprites/cards/splash-rei-do-apicum.webp',
            splashColor: '#8d5524',
            ability: { name: 'Lamaçal Real', vfx: 'mud_slam' },
          },
        },
      },
    }
    const fakeStageMeta = {
      25: { stageId: 25, bossId: 'javali', bossMult: 1.5 },
      30: { stageId: 30, bossId: 'javali_rei', bossMult: 2.0 },
      35: { stageId: 35, bossId: 'javali', bossMult: 2.2 },
      40: { stageId: 40, bossId: 'javali_rei', bossMult: 2.5 },
    }
    const deps = {
      stageMeta: fakeStageMeta,
      enemyCatalog: fakeCatalog,
      worldOfStage: (s) => (s >= 31 ? 'manguezal' : 'vulcao'),
      getEnemySkin: (id, world) => {
        const skin = fakeCatalog[id]?.skins[world]
        return skin ? { ...skin, world, textureKey: `${id}_${world}` } : null
      },
      getEnemyStats: (id) => fakeCatalog[id]?.stats || null,
    }

    const cabra = buildBossSplashData(25, deps)
    assert.strictEqual(cabra.name, 'Cabra Montesa')
    assert.strictEqual(cabra.abilityName, 'Cabeçada de Pedra')
    assert.strictEqual(cabra.splash, 'assets/sprites/cards/splash-cabra-montesa.webp')
    assert.strictEqual(cabra.hp, 5100)
    assert.strictEqual(cabra.damage, 128)

    const magma = buildBossSplashData(30, deps)
    assert.strictEqual(magma.name, 'Javali de Magma Rei')
    assert.strictEqual(magma.abilityName, 'Bufada de Magma')
    assert.strictEqual(magma.hp, 10200)
    assert.strictEqual(magma.damage, 244)

    const soberana = buildBossSplashData(35, deps)
    assert.strictEqual(soberana.name, 'Soberana-do-lodo')
    assert.strictEqual(soberana.abilityName, 'Cura do Mangue')
    assert.strictEqual(soberana.hp, 7480)
    assert.strictEqual(soberana.damage, 187)

    const apicum = buildBossSplashData(40, deps)
    assert.strictEqual(apicum.name, 'Rei do Apicum')
    assert.strictEqual(apicum.abilityName, 'Lamaçal Real')
    assert.strictEqual(apicum.hp, 12750)
    assert.strictEqual(apicum.damage, 305)
  })
})
