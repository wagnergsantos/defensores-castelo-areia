// Defensores do Castelo de Areia — Catálogo único de unidades e dados canônicos (JS puro, sem DOM/Phaser).
// Fonte única de verdade para defensores, inimigos, chefes, sprites, badges, falas,
// regras de geração e comportamentos declarativos (targeting, attackFx, world).
//
// Padrão de organização dos sprites em public/assets/sprites/:
//   herois/         — defensores (siri-1..3, gaivota-1..3, polvo-1..3)
//   castelo/        — estados do castelo (intacto, rachado, desmoronado)
//   fundos/         — fundos de arena por mundo (ex.: praia-bg.webp, praia-noite-bg.webp)
//   cards/          — cards de apresentação dos chefões (card-*.webp para álbum, splash-*.webp para entrada)
//   viloes/<mundo>/ — inimigos e chefes por mundo (ex.: viloes/dia/, viloes/noite/)
// Regra para expansão: mundo novo nasce em viloes/<mundo>/, fundo em fundos/, card em cards/.

export const MAX_TIER = 6;
export const DAY_MAX_TIER = 3;
export const NIGHT_MAX_TIER = 6;

export const TIER_CONFIG = {
  1: { tier: 1, speciesLevel: 1, stars: 1, multiplier: 1.0, investedCost: 10, scale: 0.85, world: 'dia' },
  2: { tier: 2, speciesLevel: 1, stars: 2, multiplier: 1.7, investedCost: 20, scale: 0.92, world: 'dia' },
  3: { tier: 3, speciesLevel: 1, stars: 3, multiplier: 2.9, investedCost: 40, scale: 1.00, world: 'dia' },
  4: { tier: 4, speciesLevel: 2, stars: 1, multiplier: 4.8, investedCost: 80, scale: 1.08, world: 'noite' },
  5: { tier: 5, speciesLevel: 2, stars: 2, multiplier: 7.0, investedCost: 160, scale: 1.16, world: 'noite' },
  6: { tier: 6, speciesLevel: 3, stars: 1, multiplier: 10.0, investedCost: 320, scale: 1.25, world: 'noite' },
};

export const TIER_MULTIPLIERS = [1.0, 1.7, 2.9, 4.8, 7.0, 10.0]; // índice 0 = tier 1
export const LEVEL_MULTIPLIERS = TIER_MULTIPLIERS;

export const BUY_COST = 10;
export const INITIAL_SHELLS = 40;
export const DEFEAT_FLOOR_SHELLS = 10;
export const PREP_MIN_SHELLS = 10;

// Escala visual por tier (cresce suave do tier 1 ao 6)
export const DEFENDER_SCALE = { 1: 0.85, 2: 0.92, 3: 1.0, 4: 1.08, 5: 1.16, 6: 1.25 };

// Catálogo único dos defensores (chaves = familyId)
export const DEFENDER_CATALOG = {
  siri: {
    id: 'siri',
    team: 'ally',
    color: 'vermelho',
    priorityRow: 0, // frente (row 3)
    targeting: 'nearest',
    attackFx: 'pincer',
    baseStats: { hp: 120, damage: 8, attackIntervalMs: 1000, range: 0.8, speed: 1.2, aoeRadius: 0, ranged: false },
    levels: {
      1: {
        name: 'Siri',
        quote: 'Pinças afiadas, coração de concha.',
        sprite: 'assets/sprites/herois/siri-1.webp',
        badge: { code: 'S1', label: 'Siri', fill: '#e85d5d' },
      },
      2: {
        name: 'Caranguejo-Aranha',
        quote: 'Pernas bem compridas para alcançar e espantar quem tentar passar!',
        sprite: 'assets/sprites/herois/siri-2.webp',
        badge: { code: 'S2', label: 'Carang.', fill: '#d94848' },
      },
      3: {
        name: 'Caranguejo Abissal',
        quote: 'As luzinhas do fundo do mar vieram defender a praia.',
        sprite: 'assets/sprites/herois/siri-3.webp',
        badge: { code: 'S3', label: 'Abissal', fill: '#b83232' },
      },
    },
  },
  gaivota: {
    id: 'gaivota',
    team: 'ally',
    color: 'branco e azul',
    priorityRow: 1, // meio (row 4)
    targeting: 'nearest',
    attackFx: 'wind',
    baseStats: { hp: 60, damage: 7, attackIntervalMs: 1200, range: 2.0, speed: 1.0, aoeRadius: 1.2, ranged: true },
    levels: {
      1: {
        name: 'Gaivota',
        quote: 'Bico afiado e olho vivo! A minha praia, ninguém invade!',
        sprite: 'assets/sprites/herois/gaivota-1.webp',
        badge: { code: 'G1', label: 'Gaivota', fill: '#7ab3ff' },
      },
      2: {
        name: 'Albatroz',
        quote: 'Quando bate as asas, até o guarda-sol sai voando!',
        sprite: 'assets/sprites/herois/gaivota-2.webp',
        badge: { code: 'G2', label: 'Albatroz', fill: '#4d94ff' },
      },
      3: {
        name: 'Pássaro da Tempestade',
        quote: 'Trouxe nuvem, raio e vento forte... mas só para lavar a areia e espantar a bagunça!',
        sprite: 'assets/sprites/herois/gaivota-3.webp',
        badge: { code: 'G3', label: 'Tempest.', fill: '#2563eb' },
      },
    },
  },
  polvo: {
    id: 'polvo',
    team: 'ally',
    color: 'roxo',
    priorityRow: 2, // fundo (row 5)
    targeting: 'nearest',
    attackFx: 'ink',
    baseStats: { hp: 50, damage: 13, attackIntervalMs: 1200, range: 5.0, speed: 0.8, aoeRadius: 0, ranged: true },
    levels: {
      1: {
        name: 'Lula',
        quote: 'Tinta na areia, mistério no mar... sumo de fininho, sem rastro deixar!',
        sprite: 'assets/sprites/herois/polvo-1.webp',
        badge: { code: 'L1', label: 'Lula', fill: '#b36bff' },
      },
      2: {
        name: 'Polvo',
        quote: 'Oito braços: quatro pra defender e quatro pra fazer castelinho!',
        sprite: 'assets/sprites/herois/polvo-2.webp',
        badge: { code: 'P2', label: 'Polvo', fill: '#9333ea' },
      },
      3: {
        name: 'Kraken',
        quote: 'Nas profundezas do mar, eu acordo pra areia guardar.',
        sprite: 'assets/sprites/herois/polvo-3.webp',
        badge: { code: 'K3', label: 'Kraken', fill: '#6b21a8' },
      },
    },
  },
};

// Mundos suportados pelas peles de inimigos (V2: Dia 1..10, Noite 11..20)
export const DAY_MAX_STAGE = 10;
export const ENEMY_WORLDS = ['dia', 'noite'];

export function worldOfStage(stageId) {
  return Number(stageId) >= 11 ? 'noite' : 'dia';
}

export function enemyTextureKey(enemyId, world = 'dia') {
  const resolvedWorld = typeof world === 'string' && world.length > 0 ? world : 'dia';
  return `${enemyId}_${resolvedWorld}`;
}

export function getEnemySkin(enemyId, world = 'dia') {
  const entry = ENEMY_CATALOG[enemyId];
  if (!entry) return null;
  const resolvedWorld = entry.skins[world] ? world : (world === 'noite' ? 'noite' : 'dia');
  const skin = entry.skins[resolvedWorld] || entry.skins.dia;
  return {
    ...skin,
    world: resolvedWorld,
    textureKey: enemyTextureKey(enemyId, resolvedWorld),
  };
}

// Catálogo único dos inimigos e chefes (chaves = papel / enemyId)
export const ENEMY_CATALOG = {
  cobra: {
    id: 'cobra',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Cobra Coral',
        sprite: 'assets/sprites/viloes/dia/cobra-coral.webp',
        quote: 'Anéis de aviso: vermelho, amarelo... chegou perto, levou bote!',
      },
      noite: {
        name: 'Cobra Malandra',
        sprite: 'assets/sprites/viloes/noite/cobra-noite.webp',
        quote: 'Super rápida e esperta, desliza pela areia antes que você possa piscar!',
      },
    },
    badge: { code: 'CO', label: 'Cobra', fill: '#1e7a46' },
    targeting: 'nearest',
    attackFx: 'bite',
    stats: { hp: 85, damage: 12, attackIntervalMs: 800, range: 0.8, speed: 2.0, ranged: false, armor: 0 },
    generator: { power: 1, maxPerStage: 3, row: 1 }, // Meio
  },
  arvore: {
    id: 'arvore',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Árvore Malvada',
        sprite: 'assets/sprites/viloes/dia/arvore.webp',
        quote: 'Anda devagarinho, mas é mais teimosa que raiz presa no balde!',
      },
      noite: {
        name: 'Árvore Malvada',
        sprite: 'assets/sprites/viloes/noite/arvore-noite.webp',
        quote: 'Anda devagarinho, mas é mais teimosa que raiz presa no balde!',
      },
    },
    badge: { code: 'AR', label: 'Árvore', fill: '#65a30d' },
    targeting: 'nearest',
    attackFx: 'leaf_slam',
    stats: { hp: 420, damage: 20, attackIntervalMs: 1400, range: 0.8, speed: 0.7, ranged: false, armor: 0 },
    generator: { power: 4, maxPerStage: 3, row: 2 }, // Frente
  },
  coruja: {
    id: 'coruja',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Macaco-prego',
        sprite: 'assets/sprites/viloes/dia/macaco.webp',
        quote: 'De longe, jogando frutinha! Nem adianta esconder o lanche!',
      },
      noite: {
        name: 'Coruja Sombria',
        sprite: 'assets/sprites/viloes/noite/coruja.webp',
        quote: 'Fica acordada a noite toda, de olhinho bem aberto lá no fundão!',
      },
    },
    badge: { code: 'CR', label: 'Coruja', fill: '#2b2f36' },
    targeting: 'farthest',
    attackFx: 'feather',
    stats: { hp: 260, damage: 34, attackIntervalMs: 1200, range: 3.0, speed: 1.2, ranged: true, armor: 0, fallbackDamage: 26 },
    generator: { power: 4, maxPerStage: 2, row: 0 }, // Fundo
  },
  tatu: {
    id: 'tatu',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Jabuti',
        sprite: 'assets/sprites/viloes/dia/jabuti.webp',
        quote: 'Casco duro, passo lento e paciência zero com castelo alheio!',
      },
      noite: {
        name: 'Tatu-bola',
        sprite: 'assets/sprites/viloes/noite/tatu.webp',
        quote: 'Armadura natural, bola perfeita! Tenta me derrubar que vai cansar!',
      },
    },
    badge: { code: 'TA', label: 'Tatu', fill: '#92400e' },
    targeting: 'nearest',
    attackFx: 'shell_roll',
    stats: { hp: 280, damage: 19, attackIntervalMs: 1200, range: 0.8, speed: 1.0, ranged: false, armor: 4 },
    generator: { power: 4, maxPerStage: 3, row: 2 }, // Frente
  },
  javali: {
    id: 'javali',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Capivara Colossal',
        sprite: 'assets/sprites/viloes/dia/capivara.webp',
        card: 'assets/sprites/cards/card-capivara.webp',
        splash: 'assets/sprites/cards/splash-capivara.webp',
        splashColor: '#259656',
        quote: 'Pisada de capivara levanta areia até o outro lado da praia!',
        ability: { name: 'Mordida Múltipla', vfx: 'multi_bite' },
      },
      noite: {
        name: 'Javali Colossal',
        sprite: 'assets/sprites/viloes/noite/javali.webp',
        card: 'assets/sprites/cards/card-javali.webp',
        splash: 'assets/sprites/cards/splash-javali.webp',
        splashColor: '#7c4dff',
        quote: 'Quando dá uma pisada, voa areia até dentro do lanche!',
        ability: { name: 'Pisada', vfx: 'stomp' },
      },
    },
    badge: { code: 'JA', label: 'Javali', fill: '#be185d' },
    targeting: 'nearest',
    attackFx: 'boar_charge',
    isBoss: true,
    bossStars: 2,
    rewardPower: 8,
    scale: 2.0,
    stomp: { primaryDamage: 85, splashDamage: 40, radius: 1.5, firstAttack: 1, everyAttacks: 3 },
    stats: { hp: 3400, damage: 85, attackIntervalMs: 1500, range: 1.2, speed: 0.6, ranged: false, armor: 0 },
  },
  javali_rei: {
    id: 'javali_rei',
    team: 'enemy',
    skins: {
      dia: {
        name: 'Onça Rainha',
        sprite: 'assets/sprites/viloes/dia/onca-rainha.webp',
        card: 'assets/sprites/cards/card-onca-rainha.webp',
        splash: 'assets/sprites/cards/splash-onca-rainha.webp',
        splashColor: '#e07a0b',
        quote: 'Rainha da floresta de coroa dourada — rugiu, todo mundo treme!',
        ability: { name: 'Garra Giratória', vfx: 'claw_spin' },
      },
      noite: {
        name: 'Javali Rei',
        sprite: 'assets/sprites/viloes/noite/javali-rei.webp',
        card: 'assets/sprites/cards/card-javali-rei.webp',
        splash: 'assets/sprites/cards/splash-javali-rei.webp',
        splashColor: '#c81e1e',
        quote: 'Chegou de jaqueta de espinhos achando que é dono da praia toda!',
        ability: { name: 'Pisada Real', vfx: 'stomp' },
      },
    },
    badge: { code: 'JR', label: 'Javali Rei', fill: '#1f2937', bossRing: true },
    targeting: 'nearest',
    attackFx: 'boar_king_charge',
    isBoss: true,
    bossStars: 3,
    rewardPower: 12,
    scale: 2.2,
    stomp: { primaryDamage: 122, splashDamage: 70, radius: 1.7, firstAttack: 1, everyAttacks: 3 },
    stats: { hp: 5100, damage: 122, attackIntervalMs: 1500, range: 1.2, speed: 0.6, ranged: false, armor: 0 },
  },
};

// Chaves de textura: uma por evolução (9 defensores)
export function defenderTextureKey(familyId, level) {
  return `${familyId}_${level}`;
}

// Exports legados derivados automaticamente dos catálogos (retrocompatibilidade V1)
export const DEFENDER_FAMILIES = Object.keys(DEFENDER_CATALOG);

export const FAMILY_COLORS = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).map((d) => [d.id, d.color])
);

export const PRIORITY_ALLY_ROW = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).map((d) => [d.id, d.priorityRow])
);

export const DEFENDER_NAMES = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).map((d) => [
    d.id,
    Object.fromEntries([1, 2, 3].map((lvl) => [lvl, d.levels[lvl].name])),
  ])
);

export const DEFENDER_QUOTES = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).map((d) => [
    d.id,
    Object.fromEntries([1, 2, 3].map((lvl) => [lvl, d.levels[lvl].quote])),
  ])
);

export const DEFENDER_BASE_STATS = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).map((d) => [d.id, d.baseStats])
);

export const DEFENDER_BADGES = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).flatMap((d) =>
    [1, 2, 3].map((lvl) => [defenderTextureKey(d.id, lvl), d.levels[lvl].badge])
  )
);

export const DEFENDER_SPRITES = Object.fromEntries(
  Object.values(DEFENDER_CATALOG).flatMap((d) =>
    [1, 2, 3].map((lvl) => [defenderTextureKey(d.id, lvl), d.levels[lvl].sprite])
  )
);

export function maxTierForWorld(world = 'dia') {
  return world === 'noite' ? NIGHT_MAX_TIER : DAY_MAX_TIER;
}

export function getTierMeta(tier) {
  return TIER_CONFIG[tier] || TIER_CONFIG[1];
}

export function tierToSpeciesLevel(tier) {
  return getTierMeta(tier).speciesLevel;
}

export function tierToStars(tier) {
  return getTierMeta(tier).stars;
}

export function defenderTextureKeyForTier(familyId, tier) {
  return defenderTextureKey(familyId, tierToSpeciesLevel(tier));
}

const INVESTED_COST_BY_TIER = [10, 20, 40, 80, 160, 320]; // tiers 1..6

export function getUnitInvestedCost(tier) {
  return INVESTED_COST_BY_TIER[tier - 1] || BUY_COST;
}

export function getUnitSellValue(tier) {
  return Math.round(getUnitInvestedCost(tier) * 0.5);
}

export function getDefenderStats(familyId, tier) {
  const def = DEFENDER_CATALOG[familyId];
  const base = def?.baseStats;
  const meta = getTierMeta(tier);
  const speciesLevel = meta.speciesLevel;
  const species = def?.levels?.[speciesLevel];
  return {
    familyId,
    tier: meta.tier,
    level: meta.tier,
    speciesLevel,
    stars: meta.stars,
    hp: Math.round(base.hp * meta.multiplier),
    damage: Math.round(base.damage * meta.multiplier),
    attackIntervalMs: base.attackIntervalMs,
    range: base.range,
    speed: base.speed,
    aoeRadius: base.aoeRadius,
    ranged: base.ranged,
    targeting: def.targeting || 'nearest',
    attackFx: def.attackFx || null,
    name: species?.name || familyId,
    quote: species?.quote || '',
    color: def.color,
    textureKey: defenderTextureKey(familyId, speciesLevel),
    scale: meta.scale,
    investedCost: meta.investedCost,
    sellValue: getUnitSellValue(meta.tier),
  };
}

export const ENEMIES = Object.fromEntries(
  Object.values(ENEMY_CATALOG).map((e) => [
    e.id,
    {
      ...e.stats,
      name: e.skins.dia.name,
      targeting: e.targeting,
      attackFx: e.attackFx,
      ...(e.isBoss ? { isBoss: true, bossStars: e.bossStars, scale: e.scale, stomp: e.stomp } : {}),
    },
  ])
);

export const ENEMY_NAMES = Object.fromEntries(
  Object.values(ENEMY_CATALOG).map((e) => [e.id, e.skins.dia.name])
);

export const ENEMY_QUOTES = Object.fromEntries(
  Object.values(ENEMY_CATALOG).map((e) => [e.id, e.skins.dia.quote])
);

export const ENEMY_BADGES = Object.fromEntries(
  Object.values(ENEMY_CATALOG).flatMap((e) =>
    ENEMY_WORLDS.map((w) => [
      enemyTextureKey(e.id, w),
      { ...e.badge, label: e.skins[w].name.split(' ')[0] },
    ])
  )
);

export function isBossEnemy(enemyId) {
  return Boolean(ENEMY_CATALOG[enemyId]?.isBoss);
}

export function getEnemyStats(enemyId, overrides = {}) {
  const base = ENEMIES[enemyId];
  if (!base) return null;
  return { ...base, ...overrides };
}

// Descoberta de defensores no Álbum é por espécie (familyId:speciesLevel, 3 por família = 9 chaves).
// No mundo dia, apenas a espécie 1 é alcançável; espécies 2 e 3 desbloqueiam ao evoluir à noite.
export const VALID_DISCOVERED_KEYS = (() => {
  const keys = [];
  for (const familyId of DEFENDER_FAMILIES) {
    for (let speciesLevel = 1; speciesLevel <= 3; speciesLevel += 1) {
      keys.push(`${familyId}:${speciesLevel}`);
    }
  }
  return keys;
})();

export const BOSS_CARD_SPRITES = Object.fromEntries(
  Object.values(ENEMY_CATALOG)
    .filter((e) => e.isBoss)
    .flatMap((e) =>
      ENEMY_WORLDS.filter((w) => e.skins[w]?.card).map((w) => [
        enemyTextureKey(e.id, w),
        e.skins[w].card,
      ])
    )
);

export const BOSS_SPLASH_SPRITES = Object.fromEntries(
  Object.values(ENEMY_CATALOG)
    .filter((e) => e.isBoss)
    .flatMap((e) =>
      ENEMY_WORLDS.filter((w) => e.skins[w]?.splash).map((w) => [
        enemyTextureKey(e.id, w),
        e.skins[w].splash,
      ])
    )
);

// Chaves de textura dos inimigos (6 papéis × 2 peles = 12 texturas) e do castelo (para referência no BootScene)
export const ENEMY_TEXTURE_KEYS = Object.fromEntries(
  Object.values(ENEMY_CATALOG).flatMap((e) =>
    ENEMY_WORLDS.map((w) => {
      const key = enemyTextureKey(e.id, w);
      return [key, key];
    })
  )
);

export const ENEMY_SPRITES = Object.fromEntries(
  Object.values(ENEMY_CATALOG).flatMap((e) =>
    ENEMY_WORLDS.map((w) => [enemyTextureKey(e.id, w), e.skins[w].sprite])
  )
);

export const CASTLE_TEXTURE_KEYS = { intact: 'castle_intact', cracked: 'castle_cracked', collapsed: 'castle_collapsed' };

// Sprites finais do castelo nos 3 estados (512x340 transparentes, proporção do
// display 276x174 na arena, alinhados pela base). Chave de textura -> caminho
// em public/. Se um arquivo falhar, o BootScene desenha o castelo programático.
export const CASTLE_SPRITES = {
  castle_intact: 'assets/sprites/castelo/castelo-intacto.webp',
  castle_cracked: 'assets/sprites/castelo/castelo-rachado.webp',
  castle_collapsed: 'assets/sprites/castelo/castelo-desmoronado.webp',
};
export const BEACH_BG_TEXTURE_KEY = 'beach_bg';

// Fundo da praia da arena (720x960, medidas lógicas do canvas): floresta no
// topo, areia limpa no centro para o grid, mar na faixa de baixo. Se o
// arquivo falhar, o BootScene desenha o fundo programático como fallback.
export const BEACH_BG_SPRITE = 'assets/sprites/fundos/praia-bg.webp';
export const NIGHT_BG_TEXTURE_KEY = 'beach_night_bg';
export const NIGHT_BG_SPRITE = 'assets/sprites/fundos/praia-noite-bg.webp';

export const WORLD_BACKGROUNDS = {
  dia: { key: BEACH_BG_TEXTURE_KEY, sprite: BEACH_BG_SPRITE },
  noite: { key: NIGHT_BG_TEXTURE_KEY, sprite: NIGHT_BG_SPRITE },
};

export function getWorldBackground(world = 'dia') {
  return WORLD_BACKGROUNDS[world] || WORLD_BACKGROUNDS.dia;
}
