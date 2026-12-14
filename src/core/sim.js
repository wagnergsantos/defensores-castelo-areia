// Defensores do Castelo de Areia — Motor de batalha determinístico (JS puro, zero DOM/Phaser).
// Sem geração aleatória nem relógio. Passo fixo TICK_MS = 50 ms, limite duro MAX_BATTLE_MS = 45000.

import { ENEMIES, getEnemyStats, DEFENDER_BASE_STATS, LEVEL_MULTIPLIERS, BUY_COST } from '../data/units.js';
import { FIXED_STAGE_COMPOSITIONS } from '../data/stages.js';

export const TICK_MS = 50;
export const MAX_BATTLE_MS = 45000;
export const GRID_W = 4; // colunas 0..3
export const GRID_H = 6; // linhas 0..5
export const SEPARATION_RADIUS = 0.6; // casas
export const RANGE_HYSTERESIS = 0.2; // casas
export const CLAMP_MIN = 0.35;
export const CLAMP_MAX_X = 3.65;
export const CLAMP_MAX_Y = 5.65;

const EPS = 1e-6;

export function dist(x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  return Math.sqrt(dx * dx + dy * dy);
}

export function normalize(vx, vy) {
  const d = Math.sqrt(vx * vx + vy * vy);
  if (d < EPS) return { x: 0, y: 0 };
  return { x: vx / d, y: vy / d };
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function levelMultiplier(level) {
  return LEVEL_MULTIPLIERS[level - 1] || 1.0;
}

// Cria o estado inicial da batalha.
// IDs em ordem row-major (row 0..5, col 0..3): inimigos primeiro (id 1..E), aliados depois (E+1..E+A).
// Cada unidade nasce no centro da célula (col + 0.5, row + 0.5).
// attackCooldownMs = 0 para todos; estado inicial avaliado contra o alvo do tick 0.
export function createBattleState(allyBoard, stageId, stageComposition, overrides = {}) {
  const composition = stageComposition || FIXED_STAGE_COMPOSITIONS[String(stageId)] || [];
  const enemyHpOverride = overrides.enemyHp;
  const enemyDamageOverride = overrides.enemyDamage;

  const enemies = [];
  let id = 1;
  for (const slot of composition) {
    const base = getEnemyStats(slot.enemyId);
    if (!base) continue;
    const hp = enemyHpOverride !== undefined ? enemyHpOverride : base.hp;
    const damage = enemyDamageOverride !== undefined ? enemyDamageOverride : base.damage;
    enemies.push({
      id,
      team: 'enemy',
      enemyId: slot.enemyId,
      slotId: slot.slotId,
      level: 1,
      x: slot.col + 0.5,
      y: slot.row + 0.5,
      hp,
      maxHp: hp,
      damage,
      range: base.range,
      speed: base.speed,
      attackIntervalMs: base.attackIntervalMs,
      attackCooldownMs: 0,
      attackCount: 0,
      ranged: base.ranged,
      armor: base.armor || 0,
      alive: true,
      targetId: null,
      state: 'MOVING', // será ajustado abaixo
    });
    id += 1;
  }

  const allies = [];
  for (const unit of allyBoard) {
    const grid = cellToGrid(unit.cell);
    if (!grid) continue;
    const stats = getDefenderStatsForSim(unit.familyId, unit.level);
    allies.push({
      id,
      team: 'ally',
      familyId: unit.familyId,
      level: unit.level,
      cell: unit.cell,
      x: grid.col + 0.5,
      y: grid.row + 0.5,
      hp: stats.hp,
      maxHp: stats.hp,
      damage: stats.damage,
      range: stats.range,
      speed: stats.speed,
      attackIntervalMs: stats.attackIntervalMs,
      attackCooldownMs: 0,
      attackCount: 0,
      ranged: stats.ranged,
      armor: 0,
      alive: true,
      targetId: null,
      state: 'MOVING',
    });
    id += 1;
  }

  const entities = [...enemies, ...allies];

  // Resolver alvo inicial e estado (ATTACKING se dist <= range, senão MOVING)
  for (const u of entities) {
    const target = selectTarget(u, entities);
    u.targetId = target ? target.id : null;
    if (target && dist(u.x, u.y, target.x, target.y) <= u.range + EPS) {
      u.state = 'ATTACKING';
    } else {
      u.state = 'MOVING';
    }
  }

  return {
    tick: 0,
    elapsedMs: 0,
    stageId,
    entities,
    outcome: null,
    killedSlotIds: [],
    events: [],
  };
}

function cellToGrid(cell) {
  if (!Number.isInteger(cell) || cell < 0 || cell > 11) return null;
  return { col: cell % 4, row: 3 + Math.floor(cell / 4) };
}

function getDefenderStatsForSim(familyId, level) {
  const base = DEFENDER_BASE_STATS[familyId];
  if (!base) return { hp: 50, damage: 5, range: 1, speed: 1, attackIntervalMs: 1000, ranged: false };
  const mult = levelMultiplier(level);
  return {
    hp: Math.round(base.hp * mult),
    damage: Math.round(base.damage * mult),
    range: base.range,
    speed: base.speed,
    attackIntervalMs: base.attackIntervalMs,
    ranged: base.ranged,
  };
}

// Seleção de alvo (sticky). O alvo só troca quando morre.
// Padrão: inimigo vivo mais próximo; desempate menor HP atual → menor id.
// Coruja: defensor vivo mais distante; mesmo desempate.
export function selectTarget(unit, entities) {
  const alive = entities.filter((e) => e.alive && e.team !== unit.team);
  if (alive.length === 0) return null;

  if (unit.enemyId === 'coruja') {
    // Mais distante
    let best = null;
    for (const c of alive) {
      const d = dist(unit.x, unit.y, c.x, c.y);
      if (
        best === null ||
        d > best.dist ||
        (d === best.dist && (c.hp < best.hp || (c.hp === best.hp && c.id < best.id)))
      ) {
        best = { ...c, dist: d };
      }
    }
    return best;
  }

  // Padrão: mais próximo
  let best = null;
  for (const c of alive) {
    const d = dist(unit.x, unit.y, c.x, c.y);
    if (
      best === null ||
      d < best.dist ||
      (d === best.dist && (c.hp < best.hp || (c.hp === best.hp && c.id < best.id)))
    ) {
      best = { ...c, dist: d };
    }
  }
  return best;
}

// Avança 1 tick (50 ms) e retorna array de eventos determinísticos.
export function stepBattle(simState) {
  const events = [];
  simState.tick += 1;
  simState.elapsedMs += TICK_MS;

  const entities = simState.entities;
  const alive = entities.filter((e) => e.alive);

  // 1. snapshot das posições do início do tick (antes de atualizar qualquer coordenada)
  const snapshot = new Map();
  for (const u of alive) {
    snapshot.set(u.id, { x: u.x, y: u.y });
  }

  // 2. Atualiza alvos (ordem crescente de id) para unidades cujo alvo morreu ou está indefinido
  const ordered = [...alive].sort((a, b) => a.id - b.id);
  for (const u of ordered) {
    if (!u.targetId) {
      const t = selectTarget(u, alive);
      u.targetId = t ? t.id : null;
      continue;
    }
    const target = alive.find((e) => e.id === u.targetId);
    if (!target) {
      const t = selectTarget(u, alive);
      u.targetId = t ? t.id : null;
    }
  }

  // 3. Decrementa attackCooldownMs para toda unidade viva (MOVING ou ATTACKING)
  for (const u of alive) {
    u.attackCooldownMs = Math.max(0, u.attackCooldownMs - TICK_MS);
  }

  // 4. Movimento, separação e histerese (calculados a partir do snapshot)
  const newPositions = new Map();
  const nextState = new Map();
  const nextTargetId = new Map();

  for (const u of alive) {
    const startPos = snapshot.get(u.id);
    const target = u.targetId ? alive.find((e) => e.id === u.targetId) : null;

    // Histerese: ATTACKING → MOVING se alvo morreu (já tratado), próximo alvo fora de alcance, ou dist > range + 0.2 (snapshot)
    if (u.state === 'ATTACKING' && target) {
      const d = dist(startPos.x, startPos.y, target.x, target.y);
      if (d > u.range + RANGE_HYSTERESIS) {
        u.state = 'MOVING';
      }
    }

    if (u.state === 'MOVING' && target) {
      const tx = target.x;
      const ty = target.y;
      let dirX = tx - startPos.x;
      let dirY = ty - startPos.y;
      const d = Math.sqrt(dirX * dirX + dirY * dirY);

      // Separação suave apenas contra outras unidades vivas da mesma equipe também em MOVING
      let sepX = 0;
      let sepY = 0;
      let sepCount = 0;
      for (const other of alive) {
        if (other.id === u.id) continue;
        if (other.team !== u.team) continue;
        if (other.state !== 'MOVING') continue;
        const opos = snapshot.get(other.id);
        const od = dist(startPos.x, startPos.y, opos.x, opos.y);
        if (od < SEPARATION_RADIUS && od > EPS) {
          const weight = (SEPARATION_RADIUS - od) / SEPARATION_RADIUS;
          sepX += ((startPos.x - opos.x) / od) * weight;
          sepY += ((startPos.y - opos.y) / od) * weight;
          sepCount += 1;
        }
      }

      if (sepCount > 0) {
        sepX /= sepCount;
        sepY /= sepCount;
        const sepMag = Math.sqrt(sepX * sepX + sepY * sepY);
        if (sepMag > 1.0) {
          sepX = (sepX / sepMag) * 1.0;
          sepY = (sepY / sepMag) * 1.0;
        }
      }

      // Fallback dist === 0: (-1,0) para menor id, (+1,0) para maior id (conforme outros na mesma situação)
      if (d < EPS) {
        // Se houver outro com id menor na mesma posição, empurra para esquerda; senão direita
        const samePosOthers = alive.filter(
          (o) => o.id !== u.id && o.team === u.team && o.state === 'MOVING' && dist(startPos.x, startPos.y, snapshot.get(o.id).x, snapshot.get(o.id).y) < EPS
        );
        const hasLower = samePosOthers.some((o) => o.id < u.id);
        dirX = hasLower ? -1 : 1;
        dirY = 0;
      } else {
        dirX /= d;
        dirY /= d;
      }

      const mixX = dirX + 0.5 * sepX;
      const mixY = dirY + 0.5 * sepY;
      const mixMag = Math.sqrt(mixX * mixX + mixY * mixY);
      let finalX, finalY;
      if (mixMag < EPS) {
        // Vetor nulo: usa dir (direção ao alvo) se disponível
        finalX = dirX;
        finalY = dirY;
      } else {
        finalX = mixX / mixMag;
        finalY = mixY / mixMag;
      }

      // Sem deslocamento se dist < EPS (alvo em cima)
      let moveX = 0;
      let moveY = 0;
      if (d >= EPS) {
        const step = u.speed * (TICK_MS / 1000);
        moveX = finalX * step;
        moveY = finalY * step;
      }

      let nx = startPos.x + moveX;
      let ny = startPos.y + moveY;
      nx = clamp(nx, CLAMP_MIN, CLAMP_MAX_X);
      ny = clamp(ny, CLAMP_MIN, CLAMP_MAX_Y);

      newPositions.set(u.id, { x: nx, y: ny });

      // Verificar alcance com posições finais para transição MOVING → ATTACKING
      if (target && dist(nx, ny, target.x, target.y) <= u.range + EPS) {
        nextState.set(u.id, 'ATTACKING');
      } else {
        nextState.set(u.id, 'MOVING');
      }
      nextTargetId.set(u.id, u.targetId);
    } else {
      // ATTACKING: permanece na posição (não se move)
      newPositions.set(u.id, { x: startPos.x, y: startPos.y });
      nextState.set(u.id, u.state);
      nextTargetId.set(u.id, u.targetId);
    }
  }

  // Aplicar novas posições simultaneamente
  for (const u of alive) {
    const np = newPositions.get(u.id);
    if (np) {
      u.x = np.x;
      u.y = np.y;
    }
    u.state = nextState.get(u.id);
    u.targetId = nextTargetId.get(u.id);
  }

  // 5. Ataques e resolução simultânea (snapshot dos vivos no início do passo)
  const aliveAtStart = [...alive]; // cópia das referências do início do tick
  const attackers = aliveAtStart.filter((u) => u.state === 'ATTACKING' && u.attackCooldownMs === 0);

  for (const attacker of attackers) {
    const target = aliveAtStart.find((e) => e.id === attacker.targetId);
    if (!target || !target.alive) continue;

    attacker.attackCount += 1;
    attacker.attackCooldownMs = attacker.attackIntervalMs;

    let special = null;
    let aoeCenter = null;
    let aoeRadius = 0;
    let aoeSpecial = null;

    // Verificar habilidades especiais
    if (attacker.enemyId === 'javali' && attacker.attackCount % 3 === 1) {
      special = 'javali_stomp';
    } else if (attacker.familyId === 'gaivota') {
      special = 'gaivota_aoe';
    }

    // Dano no alvo principal com armadura
    let rawDamage = attacker.damage;
    const armor = target.armor || 0;
    const amount = Math.max(1, rawDamage - armor);
    target.hp = Math.max(0, target.hp - amount);

    events.push({
      type: 'DAMAGE',
      tick: simState.tick,
      attackerId: attacker.id,
      targetId: target.id,
      amount,
      remainingHp: target.hp,
      maxHp: target.maxHp,
      attackerTeam: attacker.team,
      targetTeam: target.team,
    });

    if (special === 'javali_stomp') {
      // Pisada: 60 no alvo principal (já aplicado acima como dano normal? não — javali dano normal é 60, stomp adiciona)
      // Conforme brief: Pisada = 60 no alvo principal e 40 nos demais defensores a <= 1,5 casa (sem somar no alvo)
      // Aqui aplicamos o dano de stomp no alvo (substituindo ou somando?). Brief: "60 de dano no alvo principal e 40 nos demais"
      // Como o ataque normal já causou amount, o stomp adiciona dano de área nos demais. No alvo principal, o ataque normal já é 60.
      // Para evitar duplicar, aplicamos splash nos demais defensores apenas.
      const stompCenterX = target.x;
      const stompCenterY = target.y;
      for (const other of aliveAtStart) {
        if (other.team !== 'ally') continue;
        if (other.id === target.id) continue;
        if (!other.alive) continue;
        const d = dist(stompCenterX, stompCenterY, other.x, other.y);
        if (d <= 1.5 + EPS) {
          const splashAmount = 40;
          other.hp = Math.max(0, other.hp - splashAmount);
          events.push({
            type: 'DAMAGE',
            tick: simState.tick,
            attackerId: attacker.id,
            targetId: other.id,
            amount: splashAmount,
            remainingHp: other.hp,
            maxHp: other.maxHp,
            attackerTeam: attacker.team,
            targetTeam: other.team,
            special: 'javali_stomp',
          });
        }
      }
      // Evento de área da pisada para feedback visual
      events.push({
        type: 'AOE',
        tick: simState.tick,
        attackerId: attacker.id,
        attackerKind: attacker.enemyId,
        attackerLevel: attacker.level,
        center: { x: stompCenterX, y: stompCenterY },
        radius: 1.5,
        special: 'javali_stomp',
      });

      events.push({
        type: 'ATTACK',
        tick: simState.tick,
        attackerId: attacker.id,
        attackerTeam: attacker.team,
        attackerKind: attacker.enemyId || attacker.familyId,
        targetId: target.id,
        from: { x: attacker.x, y: attacker.y },
        to: { x: target.x, y: target.y },
        ranged: attacker.ranged,
        special: 'javali_stomp',
      });
    } else if (special === 'gaivota_aoe') {
      aoeCenter = { x: target.x, y: target.y };
      aoeRadius = 1.2;
      aoeSpecial = 'gaivota_aoe';

      // AoE: 100% do dano uma única vez em cada inimigo vivo a <= 1,2 de (target.x, target.y), sem duplicar no alvo principal
      for (const other of aliveAtStart) {
        if (other.team !== 'enemy') continue;
        if (other.id === target.id) continue;
        if (!other.alive) continue;
        const d = dist(target.x, target.y, other.x, other.y);
        if (d <= aoeRadius + EPS) {
          const aoeAmount = amount; // 100% do dano
          other.hp = Math.max(0, other.hp - aoeAmount);
          events.push({
            type: 'DAMAGE',
            tick: simState.tick,
            attackerId: attacker.id,
            targetId: other.id,
            amount: aoeAmount,
            remainingHp: other.hp,
            maxHp: other.maxHp,
            attackerTeam: attacker.team,
            targetTeam: other.team,
            special: 'gaivota_aoe',
          });
        }
      }

      events.push({
        type: 'ATTACK',
        tick: simState.tick,
        attackerId: attacker.id,
        attackerTeam: attacker.team,
        attackerKind: attacker.familyId,
        targetId: target.id,
        from: { x: attacker.x, y: attacker.y },
        to: { x: target.x, y: target.y },
        ranged: attacker.ranged,
        special: 'gaivota_aoe',
      });

      events.push({
        type: 'AOE',
        tick: simState.tick,
        attackerId: attacker.id,
        attackerKind: attacker.familyId,
        attackerLevel: attacker.level,
        center: aoeCenter,
        radius: aoeRadius,
        special: aoeSpecial,
      });
    } else {
      events.push({
        type: 'ATTACK',
        tick: simState.tick,
        attackerId: attacker.id,
        attackerTeam: attacker.team,
        attackerKind: attacker.enemyId || attacker.familyId,
        targetId: target.id,
        from: { x: attacker.x, y: attacker.y },
        to: { x: target.x, y: target.y },
        ranged: attacker.ranged,
        special: null,
      });
    }

    // Se o alvo morreu por este ataque, processar KILL (no máximo um por unidade abatida)
    if (target.hp <= 0 && target.alive) {
      target.alive = false;
      events.push({
        type: 'KILL',
        tick: simState.tick,
        targetId: target.id,
        team: target.team,
        slotId: target.slotId || null,
        enemyId: target.enemyId || null,
      });
      if (target.team === 'enemy') {
        simState.killedSlotIds.push(target.slotId);
      }
    }
  }

  // Processar mortes por dano acumulado neste tick (AoE splash) que não foram o alvo principal de nenhum ataque
  for (const u of aliveAtStart) {
    if (u.alive && u.hp <= 0) {
      u.alive = false;
      events.push({
        type: 'KILL',
        tick: simState.tick,
        targetId: u.id,
        team: u.team,
        slotId: u.slotId || null,
        enemyId: u.enemyId || null,
      });
      if (u.team === 'enemy') {
        simState.killedSlotIds.push(u.slotId);
      }
    }
  }

  // Checar condições de fim de batalha
  const enemiesAlive = aliveAtStart.filter((e) => e.team === 'enemy' && e.alive);
  const alliesAlive = aliveAtStart.filter((e) => e.team === 'ally' && e.alive);

  // Estado do castelo
  const allyRatio = alliesAlive.length / Math.max(1, simState.entities.filter((e) => e.team === 'ally').length);
  let castleState = 'intact';
  if (allyRatio <= 0.5) castleState = 'cracked';
  if (alliesAlive.length === 0) castleState = 'collapsed';
  events.push({ type: 'CASTLE_STATE', tick: simState.tick, state: castleState });

  // Condição de fim
  if (enemiesAlive.length === 0 && alliesAlive.length > 0) {
    simState.outcome = 'WIN';
    events.push({
      type: 'BATTLE_END',
      tick: simState.tick,
      outcome: 'WIN',
      elapsedMs: simState.elapsedMs,
      killedSlotIds: [...simState.killedSlotIds],
    });
    return events;
  }

  if (alliesAlive.length === 0) {
    simState.outcome = 'LOSS';
    events.push({
      type: 'BATTLE_END',
      tick: simState.tick,
      outcome: 'LOSS',
      elapsedMs: simState.elapsedMs,
      killedSlotIds: [...simState.killedSlotIds],
    });
    return events;
  }

  if (simState.elapsedMs >= MAX_BATTLE_MS && enemiesAlive.length > 0) {
    simState.outcome = 'LOSS';
    events.push({
      type: 'BATTLE_END',
      tick: simState.tick,
      outcome: 'LOSS',
      elapsedMs: simState.elapsedMs,
      killedSlotIds: [...simState.killedSlotIds],
    });
    return events;
  }

  return events;
}

// Executa a batalha até o fim (determinístico).
export function runBattleToEnd(allyBoard, stageId, stageComposition, overrides = {}) {
  const state = createBattleState(allyBoard, stageId, stageComposition, overrides);
  let events = [];
  while (!state.outcome && state.elapsedMs < MAX_BATTLE_MS + TICK_MS) {
    const stepEvents = stepBattle(state);
    events = events.concat(stepEvents);
    if (state.outcome) break;
  }
  return { state, events };
}
