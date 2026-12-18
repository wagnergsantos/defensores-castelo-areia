// Defensores do Castelo de Areia — Efeitos visuais procedurais de combate (Phaser 4.3).
// Compatível com WebGL e Canvas (sem preFX/postFX/setPipeline/setTint/setTintFill/Geom.Point/Math.PI2/tweens.timeline).
// Todo Game Object criado passa por scene.trackTransient() e é limpo em scene.destroyTransient().

const TAU = Math.PI * 2

function createTrackedGraphics(scene, x, y, depth = 12) {
  const g = scene.trackTransient(scene.add.graphics({ x, y }))
  g.setDepth(depth)
  return g
}

function drawSpiral(g, turns, maxRadius, pointsCount = 34) {
  g.beginPath()
  for (let i = 0; i <= pointsCount; i += 1) {
    const t = i / pointsCount
    const theta = t * TAU * turns
    const r = 4 + (maxRadius - 4) * t
    const px = Math.cos(theta) * r
    const py = Math.sin(theta) * r
    if (i === 0) g.moveTo(px, py)
    else g.lineTo(px, py)
  }
  g.strokePath()
}

function spawnPolvoRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact) {
  const scale = level >= 3 ? 1.45 : level === 2 ? 1.15 : 0.9
  const proj = createTrackedGraphics(scene, fromX, fromY, 13)
  proj.setRotation(angle)
  proj.setScale(scale)

  // Gota de tinta roxa alongada apontada no sentido do voo
  proj.fillStyle(0x7e22ce, 1)
  proj.fillEllipse(-4, 0, 22, 13)
  proj.fillStyle(0xb36bff, 1)
  proj.fillCircle(4, 0, 7)
  proj.fillStyle(0xe9d5ff, 0.95)
  proj.fillCircle(5, -2, 2.5)

  // 2 gotículas rápidas de rastro ao longo do trajeto
  for (let i = 1; i <= 2; i += 1) {
    const t = i * 0.32
    const trail = scene.trackTransient(
      scene.add.circle(fromX + (toX - fromX) * t, fromY + (toY - fromY) * t, 3.5 * scale, 0x9333ea, 0.65)
    )
    trail.setDepth(11)
    scene.tweens.add({
      targets: trail,
      alpha: 0,
      scale: 0.3,
      duration: 110 + i * 35,
      onComplete: () => scene.destroyTransient(trail),
    })
  }

  scene.tweens.add({
    targets: proj,
    x: toX,
    y: toY,
    duration: 130,
    onComplete: () => {
      scene.destroyTransient(proj)
      spawnInkSplat(scene, toX, toY, scale)
      if (onImpact) onImpact()
    },
  })
}

function spawnInkSplat(scene, x, y, scale) {
  const core = scene.trackTransient(scene.add.circle(x, y, 8 * scale, 0x7e22ce, 0.85))
  core.setDepth(12)
  scene.tweens.add({
    targets: core,
    scale: 1.9,
    alpha: 0,
    duration: 200,
    onComplete: () => scene.destroyTransient(core),
  })

  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * TAU + 0.3
    const dist = (14 + (i % 2) * 8) * scale
    const drop = scene.trackTransient(scene.add.circle(x, y, (3 + (i % 2)) * scale, 0xb36bff, 0.9))
    drop.setDepth(12)
    scene.tweens.add({
      targets: drop,
      x: x + Math.cos(a) * dist,
      y: y + Math.sin(a) * dist,
      alpha: 0,
      scale: 0.4,
      duration: 200,
      onComplete: () => scene.destroyTransient(drop),
    })
  }
}

function spawnGaivotaRanged(scene, level, fromX, fromY, toX, toY, onImpact) {
  const g = createTrackedGraphics(scene, fromX, fromY, 13)
  const scale = level >= 3 ? 1.25 : level === 2 ? 1.1 : 1.0
  g.setScale(scale)

  // 2 arcos de vento azul-claro/branco girando
  g.lineStyle(3, 0x90e0ef, 0.95)
  g.beginPath()
  g.arc(0, 0, 12, 0, Math.PI * 0.85)
  g.strokePath()

  g.lineStyle(2.5, 0xffffff, 0.95)
  g.beginPath()
  g.arc(0, 0, 8, Math.PI, Math.PI * 1.85)
  g.strokePath()

  if (level >= 2) {
    g.fillStyle(0xe6be8a, 0.95)
    g.fillCircle(9, -6, 2.5)
    g.fillCircle(-9, 6, 2.5)
  }
  if (level >= 3) {
    g.lineStyle(2, 0xfde047, 1)
    g.beginPath()
    g.moveTo(-4, -5)
    g.lineTo(2, 0)
    g.lineTo(-2, 2)
    g.lineTo(5, 6)
    g.strokePath()
  }

  scene.tweens.add({
    targets: g,
    x: toX,
    y: toY,
    rotation: Math.PI * 2.5,
    duration: 120,
    onComplete: () => {
      scene.destroyTransient(g)
      if (onImpact) onImpact()
    },
  })
}

function spawnCorujaRanged(scene, fromX, fromY, toX, toY, angle, onImpact) {
  const g = createTrackedGraphics(scene, fromX, fromY, 13)
  g.setRotation(angle)

  // Pena sombria alongada apontada para o alvo
  g.fillStyle(0x374151, 1)
  g.fillEllipse(0, 0, 24, 9)
  g.lineStyle(2, 0xd1d5db, 0.95)
  g.lineBetween(-11, 0, 11, 0)

  scene.tweens.add({
    targets: g,
    x: toX,
    y: toY,
    duration: 140,
    onComplete: () => {
      scene.destroyTransient(g)
      const flash = scene.trackTransient(scene.add.circle(toX, toY, 8, 0x4b5563, 0.85))
      flash.setStrokeStyle(2.5, 0xa5b4fc, 0.95)
      flash.setDepth(12)
      scene.tweens.add({
        targets: flash,
        scale: 2.1,
        alpha: 0,
        duration: 150,
        onComplete: () => scene.destroyTransient(flash),
      })
      if (onImpact) onImpact()
    },
  })
}

export function spawnRangedAttack(scene, { attackerKind, attackFx, level = 1, fromX, fromY, toX, toY, onImpact }) {
  const angle = Math.atan2(toY - fromY, toX - fromX)
  const fx = attackFx || { polvo: 'ink', gaivota: 'wind', coruja: 'feather' }[attackerKind]

  if (fx === 'ink') {
    spawnPolvoRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact)
    return
  }
  if (fx === 'wind') {
    spawnGaivotaRanged(scene, level, fromX, fromY, toX, toY, onImpact)
    return
  }
  if (fx === 'feather') {
    spawnCorujaRanged(scene, fromX, fromY, toX, toY, angle, onImpact)
    return
  }

  const projectile = scene.trackTransient(scene.add.circle(fromX, fromY, 9, 0xf4c542, 1))
  projectile.setStrokeStyle(2, 0xffffff, 0.95)
  projectile.setDepth(12)
  scene.tweens.add({
    targets: projectile,
    x: toX,
    y: toY,
    duration: 140,
    onComplete: () => {
      scene.destroyTransient(projectile)
      if (onImpact) onImpact()
    },
  })
}

export function spawnMeleeImpact(scene, { attackerKind, attackFx, level = 1, fromX, fromY, toX, toY }) {
  const angle = Math.atan2(toY - fromY, toX - fromX)
  const fx =
    attackFx ||
    { siri: 'pincer', cobra: 'bite', arvore: 'leaf_slam', tatu: 'shell_roll', javali: 'boar_charge', javali_rei: 'boar_king_charge' }[
      attackerKind
    ]

  if (fx === 'pincer') {
    const scale = level >= 3 ? 1.3 : level === 2 ? 1.12 : 0.95
    if (level >= 3) {
      const bio = scene.trackTransient(scene.add.circle(toX, toY, 14, 0x38f6ff, 0.35))
      bio.setStrokeStyle(2.5, 0x38f6ff, 0.9)
      bio.setDepth(12)
      scene.tweens.add({
        targets: bio,
        scale: 1.8,
        alpha: 0,
        duration: 210,
        onComplete: () => scene.destroyTransient(bio),
      })
    }
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    g.setScale(scale * 0.7)
    // Corte duplo de pinça em X (arcos opostos)
    g.lineStyle(4, 0xe85d5d, 0.95)
    g.beginPath()
    g.arc(0, 0, 18, -Math.PI * 0.45, Math.PI * 0.45)
    g.strokePath()
    g.beginPath()
    g.arc(0, 0, 18, Math.PI * 0.55, Math.PI * 1.45)
    g.strokePath()
    g.lineStyle(2, 0xffffff, 0.95)
    g.lineBetween(-14, -14, 14, 14)
    g.lineBetween(-14, 14, 14, -14)

    scene.tweens.add({
      targets: g,
      scale: scale * 1.25,
      alpha: 0,
      duration: 180,
      onComplete: () => scene.destroyTransient(g),
    })
    return
  }

  if (fx === 'bite') {
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    g.lineStyle(3.5, 0x4ade80, 1)
    g.beginPath()
    g.arc(-4, -12, 16, Math.PI * 0.2, Math.PI * 0.8)
    g.strokePath()
    g.beginPath()
    g.arc(-4, 12, 16, -Math.PI * 0.8, -Math.PI * 0.2)
    g.strokePath()
    g.lineStyle(2, 0xffffff, 0.9)
    g.lineBetween(4, -7, 10, -2)
    g.lineBetween(4, 7, 10, 2)

    scene.tweens.add({
      targets: g,
      scale: 1.2,
      alpha: 0,
      duration: 170,
      onComplete: () => scene.destroyTransient(g),
    })
    return
  }

  if (fx === 'leaf_slam') {
    const burst = scene.trackTransient(scene.add.circle(toX, toY, 12, 0x65a30d, 0.55))
    burst.setStrokeStyle(2.5, 0x84cc16, 0.9)
    burst.setDepth(12)
    scene.tweens.add({
      targets: burst,
      scale: 1.7,
      alpha: 0,
      duration: 210,
      onComplete: () => scene.destroyTransient(burst),
    })

    for (let i = 0; i < 3; i += 1) {
      const a = angle + (i - 1) * 0.75
      const leaf = scene.trackTransient(
        scene.add.triangle(toX, toY, 0, -6, 6, 5, -6, 5, i % 2 === 0 ? 0x65a30d : 0x84cc16, 0.95)
      )
      leaf.setDepth(13)
      scene.tweens.add({
        targets: leaf,
        x: toX + Math.cos(a) * 24,
        y: toY + Math.sin(a) * 24 - 6,
        rotation: (i - 1) * 2.4,
        alpha: 0,
        duration: 240,
        onComplete: () => scene.destroyTransient(leaf),
      })
    }
    return
  }

  if (fx === 'shell_roll') {
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    g.lineStyle(4, 0xb45309, 0.95)
    g.beginPath()
    g.arc(0, 0, 17, -Math.PI * 0.65, Math.PI * 0.65)
    g.strokePath()
    g.lineStyle(2.5, 0xfbbf24, 0.95)
    g.beginPath()
    g.arc(0, 0, 12, -Math.PI * 0.45, Math.PI * 0.45)
    g.strokePath()

    scene.tweens.add({
      targets: g,
      rotation: angle + Math.PI * 1.1,
      scale: 1.25,
      alpha: 0,
      duration: 190,
      onComplete: () => scene.destroyTransient(g),
    })
    return
  }

  if (fx === 'boar_charge' || fx === 'boar_king_charge') {
    const isKing = fx === 'boar_king_charge'
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    if (isKing) {
      g.lineStyle(5, 0x312e81, 0.95)
      g.beginPath()
      g.arc(0, 0, 26, -Math.PI * 0.55, Math.PI * 0.55)
      g.strokePath()
    }
    g.lineStyle(4.5, 0xf97316, 0.95)
    g.beginPath()
    g.arc(0, 0, 22, -Math.PI * 0.5, Math.PI * 0.5)
    g.strokePath()
    g.lineStyle(2.5, 0xfde047, 0.95)
    g.beginPath()
    g.arc(0, 0, 15, -Math.PI * 0.4, Math.PI * 0.4)
    g.strokePath()

    scene.tweens.add({
      targets: g,
      scale: isKing ? 1.45 : 1.3,
      alpha: 0,
      duration: 210,
      onComplete: () => scene.destroyTransient(g),
    })

    if (isKing) {
      for (let i = 0; i < 4; i += 1) {
        const a = angle + (i - 1.5) * 0.55
        const spark = scene.trackTransient(scene.add.circle(toX, toY, 3.5, 0xfde047, 1))
        spark.setDepth(13)
        scene.tweens.add({
          targets: spark,
          x: toX + Math.cos(a) * 28,
          y: toY + Math.sin(a) * 28,
          alpha: 0,
          scale: 0.3,
          duration: 200,
          onComplete: () => scene.destroyTransient(spark),
        })
      }
    }
  }
}

export function spawnAoeEffect(scene, { special, attackerKind, level = 1, cx, cy, targetRadius }) {
  if (special === 'javali_stomp') {
    const isKing = attackerKind === 'javali_rei'

    const outer = scene.trackTransient(scene.add.circle(cx, cy, 8, 0xe8833a, 0.42))
    outer.setStrokeStyle(4, isKing ? 0xf97316 : 0xe8833a, 0.95)
    outer.setDepth(8)
    scene.tweens.add({
      targets: outer,
      radius: targetRadius,
      alpha: 0,
      duration: 440,
      onComplete: () => scene.destroyTransient(outer),
    })

    const inner = scene.trackTransient(scene.add.circle(cx, cy, 6, 0xf3cfa0, 0.45))
    inner.setStrokeStyle(3, 0xf3cfa0, 0.95)
    inner.setDepth(8)
    scene.tweens.add({
      targets: inner,
      radius: targetRadius * 0.72,
      alpha: 0,
      duration: 340,
      onComplete: () => scene.destroyTransient(inner),
    })

    // 8 partículas de areia levantando em arco
    for (let i = 0; i < 8; i += 1) {
      const a = (i / 8) * TAU + 0.15
      const dist = targetRadius * (0.45 + (i % 3) * 0.2)
      const sand = scene.trackTransient(
        scene.add.circle(cx, cy, 4 + (i % 2) * 2, i % 2 === 0 ? 0xd9a066 : 0xf3cfa0, 0.92)
      )
      sand.setDepth(12)
      scene.tweens.add({
        targets: sand,
        x: cx + Math.cos(a) * dist,
        y: cy + Math.sin(a) * dist * 0.7 - (24 + (i % 3) * 11),
        alpha: 0,
        scale: 0.45,
        duration: 420,
        onComplete: () => scene.destroyTransient(sand),
      })
    }

    if (scene.cameras && scene.cameras.main) {
      scene.cameras.main.shake(isKing ? 220 : 160, isKing ? 0.008 : 0.004)
    }
    return
  }

  // gaivota_aoe: escala por nível (1 = ventinho espiral, 2 = redemoinho c/ areia, 3 = tornado c/ nuvens e raios)
  const duration = level >= 3 ? 480 : level === 2 ? 450 : 420
  const ringColor = level >= 3 ? 0x2563eb : level === 2 ? 0x38bdf8 : 0x90e0ef

  const ring = scene.trackTransient(scene.add.circle(cx, cy, 6, ringColor, 0.22))
  ring.setStrokeStyle(2.5, ringColor, 0.85)
  ring.setDepth(8)
  scene.tweens.add({
    targets: ring,
    radius: targetRadius,
    alpha: 0,
    duration,
    onComplete: () => scene.destroyTransient(ring),
  })

  const spiral = createTrackedGraphics(scene, cx, cy, 9)
  spiral.setScale(0.25)
  spiral.setAlpha(0.9)

  if (level === 1) {
    spiral.lineStyle(3, 0x90e0ef, 0.95)
    drawSpiral(spiral, 2, targetRadius * 0.85)
    spiral.lineStyle(2, 0xffffff, 0.9)
    drawSpiral(spiral, 1.5, targetRadius * 0.55)
  } else if (level === 2) {
    spiral.lineStyle(3.5, 0x38bdf8, 0.95)
    drawSpiral(spiral, 2.2, targetRadius * 0.92)
    spiral.lineStyle(2.5, 0xe0f2fe, 0.95)
    drawSpiral(spiral, 1.8, targetRadius * 0.68)

    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * TAU
      const r = targetRadius * (0.45 + (i % 3) * 0.2)
      const grain = scene.trackTransient(
        scene.add.circle(cx, cy, 3.2 + (i % 2), i % 2 === 0 ? 0xe6be8a : 0xc89b5c, 0.95)
      )
      grain.setDepth(10)
      scene.tweens.add({
        targets: grain,
        x: cx + Math.cos(a) * r,
        y: cy + Math.sin(a) * r,
        alpha: 0,
        duration,
        onComplete: () => scene.destroyTransient(grain),
      })
    }
  } else {
    spiral.lineStyle(4, 0x2563eb, 0.95)
    drawSpiral(spiral, 2.4, targetRadius * 0.95)
    spiral.lineStyle(2.5, 0x93c5fd, 0.95)
    drawSpiral(spiral, 2.0, targetRadius * 0.72)

    // 3 nuvenzinhas no topo do vórtice
    for (let i = 0; i < 3; i += 1) {
      const ox = (i - 1) * 18
      const oy = -targetRadius * 0.35 - (i === 1 ? 8 : 0)
      const cloud = scene.trackTransient(
        scene.add.circle(cx + ox, cy + oy, i === 1 ? 16 : 12, i === 1 ? 0x64748b : 0xcbd5e1, 0.85)
      )
      cloud.setDepth(10)
      scene.tweens.add({
        targets: cloud,
        x: cx + ox * 1.4,
        y: cy + oy - 10,
        alpha: 0,
        duration,
        onComplete: () => scene.destroyTransient(cloud),
      })
    }

    // 2 raios amarelos dentro do raio
    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1
      const bolt = createTrackedGraphics(scene, cx + side * targetRadius * 0.3, cy - targetRadius * 0.2, 11)
      bolt.lineStyle(3.5, 0xfde047, 1)
      bolt.beginPath()
      bolt.moveTo(0, -16)
      bolt.lineTo(side * 10, -2)
      bolt.lineTo(side * -4, 2)
      bolt.lineTo(side * 8, 20)
      bolt.strokePath()
      bolt.lineStyle(1.5, 0xffffff, 1)
      bolt.beginPath()
      bolt.moveTo(0, -14)
      bolt.lineTo(side * 9, -2)
      bolt.lineTo(side * -3, 2)
      bolt.lineTo(side * 7, 18)
      bolt.strokePath()

      scene.tweens.add({
        targets: bolt,
        alpha: 0,
        duration: 240 + i * 90,
        onComplete: () => scene.destroyTransient(bolt),
      })
    }
  }

  scene.tweens.add({
    targets: spiral,
    scale: 1.0,
    rotation: level >= 2 ? Math.PI * 3 : Math.PI * 2.2,
    alpha: 0,
    duration,
    onComplete: () => scene.destroyTransient(spiral),
  })
}

export function spawnHitFlash(scene, targetEntry) {
  if (!targetEntry || targetEntry.dying || !targetEntry.sprite || !targetEntry.sprite.active) return

  const { x, y } = targetEntry.sprite
  const r = Math.max(18, (targetEntry.displaySize || 64) * 0.36)

  const flash = scene.trackTransient(scene.add.circle(x, y, r, 0xffffff, 0.55))
  flash.setDepth(13)
  scene.tweens.add({
    targets: flash,
    alpha: 0,
    scale: 1.15,
    duration: 110,
    onComplete: () => scene.destroyTransient(flash),
  })

  if ((targetEntry.data?.armor || 0) > 0) {
    const shield = scene.trackTransient(scene.add.circle(x, y, r * 1.1, 0xfbbf24, 0))
    shield.setStrokeStyle(3, 0xfbbf24, 0.95)
    shield.setDepth(13)
    scene.tweens.add({
      targets: shield,
      scale: 1.25,
      alpha: 0,
      duration: 160,
      onComplete: () => scene.destroyTransient(shield),
    })
  }
}
