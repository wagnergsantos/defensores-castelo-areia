// Defensores do Castelo de Areia — Testes de integridade do catálogo único (units.js + stages.js).
// node:test. Valida consistência entre DEFENDER_CATALOG, ENEMY_CATALOG, exports derivados e stages.js.

import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import {
  DEFENDER_CATALOG,
  ENEMY_CATALOG,
  DEFENDER_NAMES,
  DEFENDER_QUOTES,
  DEFENDER_SPRITES,
  DEFENDER_BADGES,
  ENEMIES,
  ENEMY_NAMES,
  ENEMY_QUOTES,
  ENEMY_SPRITES,
  ENEMY_BADGES,
  defenderTextureKey,
  getDefenderStats,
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

  it('ENEMY_CATALOG possui metadados completos e bate com exports derivados', () => {
    for (const enemy of Object.values(ENEMY_CATALOG)) {
      assert.ok(enemy.id && enemy.team === 'enemy')
      assert.ok(enemy.world === 'day' || enemy.world === 'night')
      assert.ok(enemy.name && enemy.quote && enemy.sprite)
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

      assert.strictEqual(ENEMY_NAMES[enemy.id], enemy.name)
      assert.strictEqual(ENEMY_QUOTES[enemy.id], enemy.quote)
      assert.strictEqual(ENEMY_SPRITES[enemy.id], enemy.sprite)
      assert.deepStrictEqual(ENEMY_BADGES[enemy.id], enemy.badge)
      assert.strictEqual(ENEMIES[enemy.id].targeting, enemy.targeting)
      assert.strictEqual(ENEMIES[enemy.id].attackFx, enemy.attackFx)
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

    assert.deepStrictEqual(getEnemyStages('javali'), [5])
    assert.deepStrictEqual(getEnemyStages('javali_rei'), [10])
    assert.ok(getEnemyStages('coruja').includes(3))
  })
})
