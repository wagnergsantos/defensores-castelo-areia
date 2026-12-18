// Defensores do Castelo de Areia — Tabela de dados de unidades (JS puro, sem DOM/Phaser)
// Etapa 1: valores provisórios, calibrar no simulador Node.

export const LEVEL_MULTIPLIERS = [1.0, 2.2, 4.8]; // índice 0 = nível 1

export const BUY_COST = 10;
export const INITIAL_SHELLS = 40;
export const DEFEAT_FLOOR_SHELLS = 10;
export const PREP_MIN_SHELLS = 10;

export const DEFENDER_FAMILIES = ['siri', 'gaivota', 'polvo'];

export const FAMILY_COLORS = {
  siri: 'vermelho',
  gaivota: 'branco e azul',
  polvo: 'roxo',
};

// Linha prioritária relativa ao lado aliado (0 = frente/row 3, 1 = meio/row 4, 2 = fundo/row 5)
export const PRIORITY_ALLY_ROW = {
  siri: 0,
  gaivota: 1,
  polvo: 2,
};

// Nomes de exibição por nível (valores iniciais, podem mudar após validação com a criança)
export const DEFENDER_NAMES = {
  siri: { 1: 'Siri', 2: 'Caranguejo-Aranha', 3: 'Caranguejo Abissal' },
  gaivota: { 1: 'Gaivota', 2: 'Albatroz', 3: 'Pássaro da Tempestade' },
  polvo: { 1: 'Lula', 2: 'Polvo', 3: 'Kraken' },
};

// Frases engraçadas para o Álbum da Praia (Etapa 2)
export const DEFENDER_QUOTES = {
  siri: {
    1: 'Pinças afiadas, coração de concha.',
    2: 'Pernas bem compridas para alcançar e espantar quem tentar passar!',
    3: 'As luzinhas do fundo do mar vieram defender a praia.',
  },
  gaivota: {
    1: 'Bico afiado e olho vivo! A minha praia, ninguém invade!',
    2: 'Quando bate as asas, até o guarda-sol sai voando!',
    3: 'Trouxe nuvem, raio e vento forte... mas só para lavar a areia e espantar a bagunça!',
  },
  polvo: {
    1: 'Tinta na areia, mistério no mar... sumo de fininho, sem rastro deixar!',
    2: 'Oito braços: quatro pra defender e quatro pra fazer castelinho!',
    3: 'Nas profundezas do mar, eu acordo pra areia guardar.',
  },
};

// Atributos base por família (Nv1). HP e dano escalam por nível com LEVEL_MULTIPLIERS.
export const DEFENDER_BASE_STATS = {
  siri: { hp: 120, damage: 8, attackIntervalMs: 1000, range: 0.8, speed: 1.2, aoeRadius: 0, ranged: false },
  gaivota: { hp: 60, damage: 7, attackIntervalMs: 1200, range: 2.0, speed: 1.0, aoeRadius: 1.2, ranged: true },
  polvo: { hp: 50, damage: 13, attackIntervalMs: 1200, range: 5.0, speed: 0.8, aoeRadius: 0, ranged: true },
};

// Escala visual por nível (multiplicador sobre o tamanho base ~92 px em Nv2)
export const DEFENDER_SCALE = { 1: 0.85, 2: 1.0, 3: 1.25 };

// Metadados visuais dos badges de defensores (BootScene + modal de exército compartilhado)
export const DEFENDER_BADGES = {
  siri_1: { code: 'S1', label: 'Siri', fill: '#e85d5d' },
  siri_2: { code: 'S2', label: 'Carang.', fill: '#d94848' },
  siri_3: { code: 'S3', label: 'Abissal', fill: '#b83232' },
  gaivota_1: { code: 'G1', label: 'Gaivota', fill: '#7ab3ff' },
  gaivota_2: { code: 'G2', label: 'Albatroz', fill: '#4d94ff' },
  gaivota_3: { code: 'G3', label: 'Tempest.', fill: '#2563eb' },
  polvo_1: { code: 'L1', label: 'Lula', fill: '#b36bff' },
  polvo_2: { code: 'P2', label: 'Polvo', fill: '#9333ea' },
  polvo_3: { code: 'K3', label: 'Kraken', fill: '#6b21a8' },
};

// Sprites finais já validados (famílias siri, gaivota e polvo). Chave de textura ->
// caminho em public/. Criaturas fora deste mapa usam o badge programático
// do BootScene como fallback.
export const DEFENDER_SPRITES = {
  siri_1: 'assets/sprites/siri-1.webp',
  siri_2: 'assets/sprites/siri-2.webp',
  siri_3: 'assets/sprites/siri-3.webp',
  gaivota_1: 'assets/sprites/gaivota-1.webp',
  gaivota_2: 'assets/sprites/gaivota-2.webp',
  gaivota_3: 'assets/sprites/gaivota-3.webp',
  polvo_1: 'assets/sprites/polvo-1.webp',
  polvo_2: 'assets/sprites/polvo-2.webp',
  polvo_3: 'assets/sprites/polvo-3.webp',
};

// Chaves de textura: uma por evolução (9 defensores)
export function defenderTextureKey(familyId, level) {
  return `${familyId}_${level}`;
}

export function getDefenderStats(familyId, level) {
  const base = DEFENDER_BASE_STATS[familyId];
  const mult = LEVEL_MULTIPLIERS[level - 1] || 1.0;
  return {
    familyId,
    level,
    hp: Math.round(base.hp * mult),
    damage: Math.round(base.damage * mult),
    attackIntervalMs: base.attackIntervalMs,
    range: base.range,
    speed: base.speed,
    aoeRadius: base.aoeRadius,
    ranged: base.ranged,
    name: DEFENDER_NAMES[familyId][level] || familyId,
    color: FAMILY_COLORS[familyId],
    textureKey: defenderTextureKey(familyId, level),
    scale: DEFENDER_SCALE[level] || 1.0,
    investedCost: getUnitInvestedCost(level),
    sellValue: getUnitSellValue(level),
  };
}

const INVESTED_COST_BY_LEVEL = [10, 20, 40]; // Nv1, Nv2, Nv3 (design fixo)

export function getUnitInvestedCost(level) {
  return INVESTED_COST_BY_LEVEL[level - 1] || BUY_COST;
}

export function getUnitSellValue(level) {
  return Math.round(getUnitInvestedCost(level) * 0.5);
}

// Inimigos (calibrados no simulador Node)
// ranged: gaivota, polvo e coruja são true; siri, cobra, arvore, tatu e javali são false.
export const ENEMIES = {
  cobra: { hp: 85, damage: 12, attackIntervalMs: 800, range: 0.8, speed: 2.0, ranged: false, armor: 0 },
  arvore: { hp: 420, damage: 20, attackIntervalMs: 1400, range: 0.8, speed: 0.7, ranged: false, armor: 0 },
  coruja: { hp: 260, damage: 34, attackIntervalMs: 1200, range: 3.0, speed: 1.2, ranged: true, armor: 0, fallbackDamage: 26 },
  tatu: { hp: 280, damage: 19, attackIntervalMs: 1200, range: 0.8, speed: 1.0, ranged: false, armor: 4 },
  javali: { hp: 3400, damage: 85, attackIntervalMs: 1500, range: 1.2, speed: 0.6, ranged: false, armor: 0, scale: 2.0, isBoss: true, name: 'Javali Colossal',
    stomp: { primaryDamage: 85, splashDamage: 40, radius: 1.5, firstAttack: 1, everyAttacks: 3 } },
  javali_rei: { hp: 5100, damage: 122, attackIntervalMs: 1500, range: 1.2, speed: 0.6, ranged: false, armor: 0, scale: 2.2, isBoss: true, name: 'Javali Rei',
    stomp: { primaryDamage: 122, splashDamage: 70, radius: 1.7, firstAttack: 1, everyAttacks: 3 } },
};

export function isBossEnemy(enemyId) {
  return Boolean(ENEMIES[enemyId]?.isBoss);
}

export function getEnemyStats(enemyId, overrides = {}) {
  const base = ENEMIES[enemyId];
  if (!base) return null;
  return { ...base, ...overrides };
}

export const VALID_DISCOVERED_KEYS = (() => {
  const keys = [];
  for (const familyId of DEFENDER_FAMILIES) {
    for (let level = 1; level <= 3; level += 1) {
      keys.push(`${familyId}:${level}`);
    }
  }
  return keys;
})();

// Chaves de textura dos inimigos e do castelo (para referência no BootScene)
export const ENEMY_TEXTURE_KEYS = { cobra: 'cobra', arvore: 'arvore', coruja: 'coruja', tatu: 'tatu', javali: 'javali', javali_rei: 'javali_rei' };

// Sprites finais já validados dos inimigos. Chave de textura -> caminho em
// public/. Inimigo fora deste mapa usa o badge programático do BootScene
// como fallback. Comuns em 256x256; bosses (javali e javali_rei) em 512x512.
export const ENEMY_SPRITES = {
  cobra: 'assets/sprites/cobra.webp',
  arvore: 'assets/sprites/arvore.webp',
  coruja: 'assets/sprites/coruja.webp',
  tatu: 'assets/sprites/tatu.webp',
  javali: 'assets/sprites/javali.webp',
  javali_rei: 'assets/sprites/javali-rei.webp',
};
export const CASTLE_TEXTURE_KEYS = { intact: 'castle_intact', cracked: 'castle_cracked', collapsed: 'castle_collapsed' };

// Sprites finais do castelo nos 3 estados (512x340 transparentes, proporção do
// display 276x174 na arena, alinhados pela base). Chave de textura -> caminho
// em public/. Se um arquivo falhar, o BootScene desenha o castelo programático.
export const CASTLE_SPRITES = {
  castle_intact: 'assets/sprites/castelo-intacto.webp',
  castle_cracked: 'assets/sprites/castelo-rachado.webp',
  castle_collapsed: 'assets/sprites/castelo-desmoronado.webp',
};
export const BEACH_BG_TEXTURE_KEY = 'beach_bg';

// Fundo da praia da arena (720x960, medidas lógicas do canvas): floresta no
// topo, areia limpa no centro para o grid, mar na faixa de baixo. Se o
// arquivo falhar, o BootScene desenha o fundo programático como fallback.
export const BEACH_BG_SPRITE = 'assets/sprites/praia-bg.webp';
