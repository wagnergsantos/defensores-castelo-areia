// Defensores do Castelo de Areia — Testes de integridade do catálogo único (units.js + stages.js).
// node:test. Valida consistência entre DEFENDER_CATALOG, ENEMY_CATALOG, exports derivados e stages.js.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { existsSync } from 'node:fs'
import {
  DEFENDER_CATALOG,
  ENEMY_CATALOG,
  ENEMY_WORLDS,
  DEFENDER_NAMES,
  DEFENDER_QUOTES,
  DEFENDER_SPRITES,
  DEFENDER_BADGES,
  ENEMIES,
  ENEMY_NAMES,
  ENEMY_QUOTES,
  ENEMY_SPRITES,
  ENEMY_BADGES,
  ENEMY_TEXTURE_KEYS,
  CASTLE_SPRITES,
  BEACH_BG_SPRITE,
  NIGHT_BG_SPRITE,
  BOSS_CARD_SPRITES,
  BOSS_SPLASH_SPRITES,
  MAX_TIER,
  DAY_MAX_TIER,
  NIGHT_MAX_TIER,
  TIER_CONFIG,
  TIER_MULTIPLIERS,
  DEFENDER_SCALE,
  maxTierForWorld,
  getTierMeta,
  tierToSpeciesLevel,
  tierToStars,
  defenderTextureKey,
  defenderTextureKeyForTier,
  enemyTextureKey,
  getDefenderStats,
  getUnitInvestedCost,
  getUnitSellValue,
  getEnemySkin,
  getEnemyStats,
  worldOfStage,
} from '../src/data/units.js'
import { ENEMY_POWER_RULES, BOSS_REWARD_POWER, getEnemyStages } from '../src/data/stages.js'

describe('Catálogo único de unidades (units.js + stages.js)', () => {
  it('DEFENDER_CATALOG possui 3 níveis completos e bate com os exports derivados', () => {
    for (const def of Object.values(DEFENDER_CATALOG)) {
      assert.ok(def.id && def.team === 'ally')
      assert.ok(def.baseStats && def.baseStats.hp > 0 && def.baseStats.damage > 0)
      assert.ok(def.targeting === 'nearest' || def.targeting === 'farthest')
      assert.ok(typeof def.attackFx === 'string' && def.attackFx.length > 0)

      for (const lvl of [1, 2, 3]) {
        const entry = def.levels[lvl]
        assert.ok(entry, `Nível ${lvl} ausente em ${def.id}`)
        assert.ok(entry.name && entry.quote && entry.sprite)
        assert.ok(entry.badge && entry.badge.code && entry.badge.label)
        assert.match(entry.badge.fill, /^#[0-9a-f]{6}$/i)

        const texKey = defenderTextureKey(def.id, lvl)
        assert.strictEqual(DEFENDER_NAMES[def.id][lvl], entry.name)
        assert.strictEqual(DEFENDER_QUOTES[def.id][lvl], entry.quote)
        assert.strictEqual(DEFENDER_SPRITES[texKey], entry.sprite)
        assert.deepStrictEqual(DEFENDER_BADGES[texKey], entry.badge)

        const stats = getDefenderStats(def.id, lvl)
        assert.strictEqual(stats.targeting, def.targeting)
        assert.strictEqual(stats.attackFx, def.attackFx)
      }
    }
  })

  it('escada de tiers 1..6 mapeia multiplicadores, investido/venda, espécie, estrelas, escala e trava de mundo', () => {
    assert.strictEqual(MAX_TIER, 6)
    assert.strictEqual(DAY_MAX_TIER, 3)
    assert.strictEqual(NIGHT_MAX_TIER, 6)
    assert.strictEqual(maxTierForWorld('dia'), 3)
    assert.strictEqual(maxTierForWorld('noite'), 6)
    assert.deepStrictEqual(TIER_MULTIPLIERS, [1.0, 1.7, 2.9, 4.8, 7.0, 10.0])

    const expectedSpecies = [1, 1, 1, 2, 2, 3]
    const expectedStars = [1, 2, 3, 1, 2, 1]
    const expectedInvested = [10, 20, 40, 80, 160, 320]
    const expectedSell = [5, 10, 20, 40, 80, 160]
    const expectedScale = [0.85, 0.92, 1.0, 1.08, 1.16, 1.25]

    for (let tier = 1; tier <= 6; tier += 1) {
      const idx = tier - 1
      assert.ok(TIER_CONFIG[tier])
      assert.strictEqual(tierToSpeciesLevel(tier), expectedSpecies[idx])
      assert.strictEqual(tierToStars(tier), expectedStars[idx])
      assert.strictEqual(getUnitInvestedCost(tier), expectedInvested[idx])
      assert.strictEqual(getUnitSellValue(tier), expectedSell[idx])
      assert.strictEqual(DEFENDER_SCALE[tier], expectedScale[idx])
      assert.strictEqual(getTierMeta(tier).multiplier, TIER_MULTIPLIERS[idx])

      const siri = getDefenderStats('siri', tier)
      assert.strictEqual(siri.tier, tier)
      assert.strictEqual(siri.speciesLevel, expectedSpecies[idx])
      assert.strictEqual(siri.stars, expectedStars[idx])
      assert.strictEqual(siri.hp, Math.round(120 * TIER_MULTIPLIERS[idx]))
      assert.strictEqual(siri.damage, Math.round(8 * TIER_MULTIPLIERS[idx]))
      assert.strictEqual(siri.investedCost, expectedInvested[idx])
      assert.strictEqual(siri.sellValue, expectedSell[idx])
      assert.strictEqual(siri.scale, expectedScale[idx])
      assert.strictEqual(siri.textureKey, defenderTextureKeyForTier('siri', tier))
      assert.strictEqual(siri.name, DEFENDER_NAMES.siri[expectedSpecies[idx]])
    }
  })

  it('cards e habilidades de chefões estão registrados em ENEMY_CATALOG e existem em public/', () => {
    const expectedCards = {
      javali_dia: 'assets/sprites/cards/card-capivara.webp',
      javali_noite: 'assets/sprites/cards/card-javali.webp',
      javali_rei_dia: 'assets/sprites/cards/card-onca-rainha.webp',
      javali_rei_noite: 'assets/sprites/cards/card-javali-rei.webp',
    }
    assert.deepStrictEqual(BOSS_CARD_SPRITES, expectedCards)
    for (const [key, cardPath] of Object.entries(BOSS_CARD_SPRITES)) {
      assert.ok(existsSync(`public/${cardPath}`), `Card ausente em public/: ${cardPath} (${key})`)
    }
    assert.strictEqual(getEnemySkin('javali', 'dia').card, expectedCards.javali_dia)
    assert.strictEqual(getEnemySkin('javali', 'noite').card, expectedCards.javali_noite)
    assert.strictEqual(getEnemySkin('javali_rei', 'dia').card, expectedCards.javali_rei_dia)
    assert.strictEqual(getEnemySkin('javali_rei', 'noite').card, expectedCards.javali_rei_noite)
    assert.deepStrictEqual(getEnemySkin('javali', 'dia').ability, { name: 'Mordida Múltipla', vfx: 'multi_bite' })
    assert.deepStrictEqual(getEnemySkin('javali', 'noite').ability, { name: 'Pisada', vfx: 'stomp' })
    assert.deepStrictEqual(getEnemySkin('javali_rei', 'dia').ability, { name: 'Garra Giratória', vfx: 'claw_spin' })
    assert.deepStrictEqual(getEnemySkin('javali_rei', 'noite').ability, { name: 'Pisada Real', vfx: 'stomp' })
    assert.strictEqual(ENEMIES.javali.ability, undefined)
    assert.strictEqual(ENEMIES.javali_rei.ability, undefined)
  })

  it('splashes de chefões estão registrados em ENEMY_CATALOG, existem em public/ e suportam mundos futuros', () => {
    const expectedSplashes = {
      javali_dia: 'assets/sprites/cards/splash-capivara.webp',
      javali_noite: 'assets/sprites/cards/splash-javali.webp',
      javali_rei_dia: 'assets/sprites/cards/splash-onca-rainha.webp',
      javali_rei_noite: 'assets/sprites/cards/splash-javali-rei.webp',
    }
    assert.deepStrictEqual(BOSS_SPLASH_SPRITES, expectedSplashes)
    for (const [key, splashPath] of Object.entries(BOSS_SPLASH_SPRITES)) {
      assert.ok(existsSync(`public/${splashPath}`), `Splash ausente em public/: ${splashPath} (${key})`)
      assert.ok(splashPath.startsWith('assets/sprites/cards/'), `Splash fora de cards/: ${splashPath}`)
    }
    for (const [enemyId, world] of [
      ['javali', 'dia'],
      ['javali', 'noite'],
      ['javali_rei', 'dia'],
      ['javali_rei', 'noite'],
    ]) {
      const skin = getEnemySkin(enemyId, world)
      assert.strictEqual(skin.splash, expectedSplashes[`${enemyId}_${world}`])
      assert.match(skin.splashColor, /^#[0-9a-f]{6}$/i)
    }

    // Fallback de mundo desconhecido continua em dia; enemyTextureKey aceita nome de mundo futuro
    assert.strictEqual(enemyTextureKey('javali', 'vulcao'), 'javali_vulcao')
    assert.strictEqual(getEnemySkin('javali', 'desconhecido').world, 'dia')

    // Se uma pele futura for registrada em ENEMY_CATALOG, getEnemySkin resolve sem código novo
    ENEMY_CATALOG.javali.skins.vulcao_teste = {
      name: 'Cabra Montesa',
      sprite: 'assets/sprites/viloes/vulcao/cabra-montesa.webp',
      splash: 'assets/sprites/cards/splash-cabra-montesa.webp',
      splashColor: '#d9480f',
      quote: 'Teste',
      ability: { name: 'Cabeçada de Pedra', vfx: 'ram' },
    }
    try {
      const resolved = getEnemySkin('javali', 'vulcao_teste')
      assert.strictEqual(resolved.world, 'vulcao_teste')
      assert.strictEqual(resolved.textureKey, 'javali_vulcao_teste')
      assert.strictEqual(resolved.name, 'Cabra Montesa')
      assert.strictEqual(resolved.splash, 'assets/sprites/cards/splash-cabra-montesa.webp')
    } finally {
      delete ENEMY_CATALOG.javali.skins.vulcao_teste
    }
  })

  it('ENEMY_CATALOG possui peles dia/noite completas, mapeamento correto e exports derivados', () => {
    const expectedSkins = {
      cobra: {
        dia: { name: 'Cobra Coral', sprite: 'assets/sprites/viloes/dia/cobra-coral.webp' },
        noite: { name: 'Cobra Malandra', sprite: 'assets/sprites/viloes/noite/cobra-noite.webp' },
      },
      arvore: {
        dia: { name: 'Árvore Malvada', sprite: 'assets/sprites/viloes/dia/arvore.webp' },
        noite: { name: 'Árvore Malvada', sprite: 'assets/sprites/viloes/noite/arvore-noite.webp' },
      },
      coruja: {
        dia: { name: 'Macaco-prego', sprite: 'assets/sprites/viloes/dia/macaco.webp' },
        noite: { name: 'Coruja Sombria', sprite: 'assets/sprites/viloes/noite/coruja.webp' },
      },
      tatu: {
        dia: { name: 'Jabuti', sprite: 'assets/sprites/viloes/dia/jabuti.webp' },
        noite: { name: 'Tatu-bola', sprite: 'assets/sprites/viloes/noite/tatu.webp' },
      },
      javali: {
        dia: { name: 'Capivara Colossal', sprite: 'assets/sprites/viloes/dia/capivara.webp' },
        noite: { name: 'Javali Colossal', sprite: 'assets/sprites/viloes/noite/javali.webp' },
      },
      javali_rei: {
        dia: { name: 'Onça Rainha', sprite: 'assets/sprites/viloes/dia/onca-rainha.webp' },
        noite: { name: 'Javali Rei', sprite: 'assets/sprites/viloes/noite/javali-rei.webp' },
      },
    }

    assert.deepStrictEqual(Object.keys(ENEMY_CATALOG), Object.keys(expectedSkins))
    assert.deepStrictEqual(ENEMY_WORLDS, ['dia', 'noite'])

    for (const enemy of Object.values(ENEMY_CATALOG)) {
      assert.ok(enemy.id && enemy.team === 'enemy')
      assert.ok(enemy.badge && enemy.badge.code && enemy.badge.label)
      assert.match(enemy.badge.fill, /^#[0-9a-f]{6}$/i)
      assert.ok(enemy.targeting === 'nearest' || enemy.targeting === 'farthest')
      assert.ok(typeof enemy.attackFx === 'string' && enemy.attackFx.length > 0)
      assert.ok(enemy.stats && enemy.stats.hp > 0 && enemy.stats.damage > 0)

      if (enemy.isBoss) {
        assert.ok(Number.isInteger(enemy.bossStars) && enemy.bossStars >= 2)
        assert.ok(enemy.stomp && enemy.stomp.radius > 0)
      } else {
        assert.ok(enemy.generator)
        assert.ok(enemy.generator.power > 0 && enemy.generator.maxPerStage > 0)
        assert.ok([0, 1, 2].includes(enemy.generator.row))
      }

      for (const world of ENEMY_WORLDS) {
        const skin = enemy.skins[world]
        assert.ok(skin && skin.name && skin.quote && skin.sprite, `Pele ${world} ausente em ${enemy.id}`)
        if (enemy.isBoss) {
          assert.ok(typeof skin.ability?.name === 'string' && skin.ability.name.length > 0, `Habilidade ausente em ${enemy.id}:${world}`)
          assert.ok(typeof skin.ability?.vfx === 'string' && skin.ability.vfx.length > 0, `VFX ausente em ${enemy.id}:${world}`)
        }
        assert.strictEqual(skin.name, expectedSkins[enemy.id][world].name)
        assert.strictEqual(skin.sprite, expectedSkins[enemy.id][world].sprite)
        assert.ok(existsSync(`public/${skin.sprite}`), `Sprite ausente em public/: ${skin.sprite}`)

        const texKey = enemyTextureKey(enemy.id, world)
        assert.strictEqual(ENEMY_TEXTURE_KEYS[texKey], texKey)
        assert.strictEqual(ENEMY_SPRITES[texKey], skin.sprite)
        assert.strictEqual(ENEMY_BADGES[texKey].code, enemy.badge.code)
        assert.strictEqual(ENEMY_BADGES[texKey].fill, enemy.badge.fill)

        const resolved = getEnemySkin(enemy.id, world)
        assert.deepStrictEqual(resolved, {
          ...skin,
          world,
          textureKey: texKey,
        })
      }

      assert.strictEqual(ENEMY_NAMES[enemy.id], enemy.skins.dia.name)
      assert.strictEqual(ENEMY_QUOTES[enemy.id], enemy.skins.dia.quote)
      assert.strictEqual(ENEMIES[enemy.id].targeting, enemy.targeting)
      assert.strictEqual(ENEMIES[enemy.id].attackFx, enemy.attackFx)
    }

    assert.strictEqual(ENEMIES.javali.bossStars, 2)
    assert.strictEqual(ENEMIES.javali_rei.bossStars, 3)
    assert.strictEqual(getEnemySkin('invalido', 'dia'), null)
    assert.strictEqual(Object.keys(ENEMY_SPRITES).length, 12)
  })

  it('worldOfStage separa ondas 1-10 (dia) e 11-20 (noite) e sprites referenciados existem', () => {
    for (let s = 1; s <= 10; s += 1) {
      assert.strictEqual(worldOfStage(s), 'dia')
    }
    for (let s = 11; s <= 20; s += 1) {
      assert.strictEqual(worldOfStage(s), 'noite')
    }
    for (const path of [
      ...Object.values(DEFENDER_SPRITES),
      ...Object.values(ENEMY_SPRITES),
      ...Object.values(BOSS_CARD_SPRITES),
      ...Object.values(CASTLE_SPRITES),
      BEACH_BG_SPRITE,
      NIGHT_BG_SPRITE,
    ]) {
      assert.ok(existsSync(`public/${path}`), `Asset ausente em public/: ${path}`)
    }

    for (const path of Object.values(DEFENDER_SPRITES)) {
      assert.ok(path.startsWith('assets/sprites/herois/'), `Herói fora de herois/: ${path}`)
    }
    for (const path of Object.values(CASTLE_SPRITES)) {
      assert.ok(path.startsWith('assets/sprites/castelo/'), `Castelo fora de castelo/: ${path}`)
    }
    assert.ok(BEACH_BG_SPRITE.startsWith('assets/sprites/fundos/'), `Fundo dia fora de fundos/: ${BEACH_BG_SPRITE}`)
    assert.ok(NIGHT_BG_SPRITE.startsWith('assets/sprites/fundos/'), `Fundo noite fora de fundos/: ${NIGHT_BG_SPRITE}`)
    for (const path of Object.values(BOSS_CARD_SPRITES)) {
      assert.ok(path.startsWith('assets/sprites/cards/'), `Card fora de cards/: ${path}`)
    }
    for (const enemy of Object.values(ENEMY_CATALOG)) {
      for (const world of ENEMY_WORLDS) {
        const path = enemy.skins[world].sprite
        assert.ok(
          path.startsWith(`assets/sprites/viloes/${world}/`),
          `Vilão ${enemy.id} (${world}) fora de viloes/${world}/: ${path}`
        )
      }
    }
  })

  it('stages.js deriva ENEMY_POWER_RULES, BOSS_REWARD_POWER e getEnemyStages de ENEMY_CATALOG', () => {
    for (const enemy of Object.values(ENEMY_CATALOG)) {
      if (enemy.isBoss) {
        assert.strictEqual(BOSS_REWARD_POWER[enemy.id], enemy.rewardPower ?? 0)
        assert.strictEqual(ENEMY_POWER_RULES[enemy.id], undefined)
      } else {
        assert.deepStrictEqual(ENEMY_POWER_RULES[enemy.id], enemy.generator)
      }

      const stages = getEnemyStages(enemy.id)
      assert.ok(Array.isArray(stages) && stages.length >= 1, `${enemy.id} deve aparecer em ao menos 1 fase`)
    }

    assert.deepStrictEqual(getEnemyStages('javali'), [5, 15])
    assert.deepStrictEqual(getEnemyStages('javali_rei'), [10, 20])
    assert.deepStrictEqual(getEnemyStages('javali', 'dia'), [5])
    assert.deepStrictEqual(getEnemyStages('javali', 'noite'), [15])
    assert.deepStrictEqual(getEnemyStages('javali_rei', 'dia'), [10])
    assert.deepStrictEqual(getEnemyStages('javali_rei', 'noite'), [20])
    assert.ok(getEnemyStages('coruja', 'dia').includes(3))
    assert.ok(!getEnemyStages('coruja', 'dia').includes(11))
    assert.ok(getEnemyStages('coruja', 'noite').includes(11))
  })
})
