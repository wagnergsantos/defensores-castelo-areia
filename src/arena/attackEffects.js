// Defensores do Castelo de Areia — Efeitos visuais procedurais de combate (Phaser 4.3).
// Compatível com WebGL e Canvas (sem preFX/postFX/setPipeline/setTint/setTintFill/Geom.Point/Math.PI2/tweens.timeline).
// Todo Game Object criado passa por scene.trackTransient() e é limpo em scene.destroyTransient().

const TAU = Math.PI * 2

function createTrackedGraphics(scene, x, y, depth = 12) {
  const g = scene.trackTransient(scene.add.graphics({ x, y }))
  g.setDepth(depth)
  return g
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
    if (onImpact) onImpact()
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

function spawnBossStomp(scene, { attackerKind, cx, cy, targetRadius }) {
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
}

function spawnBossMultiBite(scene, { cx, cy, targetRadius, targets }) {
  const pulse = scene.trackTransient(scene.add.circle(cx, cy, 8, 0xb45309, 0.16))
  pulse.setStrokeStyle(3, 0xf59e0b, 0.75)
  pulse.setDepth(8)
  scene.tweens.add({
    targets: pulse,
    radius: targetRadius,
    alpha: 0,
    duration: 320,
    onComplete: () => scene.destroyTransient(pulse),
  })

  const biteTargets = targets && targets.length > 0 ? targets : [{ x: cx, y: cy }]
  biteTargets.forEach((pt, idx) => {
    const delay = idx * 45
    const upper = createTrackedGraphics(scene, pt.x, pt.y - 14, 13)
    upper.lineStyle(3.5, 0xd97706, 0.95)
    upper.beginPath()
    upper.arc(0, 8, 17, Math.PI * 1.15, Math.PI * 1.85)
    upper.strokePath()
    upper.fillStyle(0xfffbeb, 1)
    upper.lineStyle(1.5, 0x78350f, 1)
    upper.fillTriangle(-6, -4, -2, -4, -4, 4)
    upper.strokeTriangle(-6, -4, -2, -4, -4, 4)
    upper.fillTriangle(2, -4, 6, -4, 4, 4)
    upper.strokeTriangle(2, -4, 6, -4, 4, 4)

    const lower = createTrackedGraphics(scene, pt.x, pt.y + 14, 13)
    lower.lineStyle(3.5, 0xd97706, 0.95)
    lower.beginPath()
    lower.arc(0, -8, 17, Math.PI * 0.15, Math.PI * 0.85)
    lower.strokePath()
    lower.fillStyle(0xfffbeb, 1)
    lower.lineStyle(1.5, 0x78350f, 1)
    lower.fillTriangle(-6, 4, -2, 4, -4, -4)
    lower.strokeTriangle(-6, 4, -2, 4, -4, -4)
    lower.fillTriangle(2, 4, 6, 4, 4, -4)
    lower.strokeTriangle(2, 4, 6, 4, 4, -4)

    scene.tweens.add({
      targets: upper,
      y: pt.y - 3,
      alpha: 0,
      duration: 180,
      delay,
      onComplete: () => scene.destroyTransient(upper),
    })
    scene.tweens.add({
      targets: lower,
      y: pt.y + 3,
      alpha: 0,
      duration: 180,
      delay,
      onComplete: () => scene.destroyTransient(lower),
    })

    const snap = scene.trackTransient(scene.add.circle(pt.x, pt.y, 10, 0xfde68a, 0.75))
    snap.setDepth(12)
    scene.tweens.add({
      targets: snap,
      scale: 1.8,
      alpha: 0,
      duration: 160,
      delay: delay + 60,
      onComplete: () => scene.destroyTransient(snap),
    })
  })

  if (scene.cameras && scene.cameras.main) {
    scene.cameras.main.shake(150, 0.004)
  }
}

function spawnBossClawSpin(scene, { cx, cy, targetRadius }) {
  const ring = scene.trackTransient(scene.add.circle(cx, cy, 8, 0xf59e0b, 0.22))
  ring.setStrokeStyle(4, 0xfde047, 0.95)
  ring.setDepth(8)
  scene.tweens.add({
    targets: ring,
    radius: targetRadius,
    alpha: 0,
    duration: 420,
    onComplete: () => scene.destroyTransient(ring),
  })

  const spin = createTrackedGraphics(scene, cx, cy, 13)
  spin.setScale(0.45)
  const radii = [targetRadius * 0.55, targetRadius * 0.75, targetRadius * 0.92]
  const colors = [0xf59e0b, 0xfde047, 0xffffff]
  const widths = [4.5, 3.5, 2.5]

  for (let arm = 0; arm < 3; arm += 1) {
    const baseAngle = (arm / 3) * TAU
    for (let i = 0; i < 3; i += 1) {
      spin.lineStyle(widths[i], colors[i], 0.95)
      spin.beginPath()
      spin.arc(0, 0, radii[i], baseAngle + i * 0.08, baseAngle + Math.PI * 0.45 + i * 0.08)
      spin.strokePath()
    }
  }

  scene.tweens.add({
    targets: spin,
    scale: 1.1,
    rotation: Math.PI * 1.85,
    alpha: 0,
    duration: 380,
    ease: 'Cubic.easeOut',
    onComplete: () => scene.destroyTransient(spin),
  })

  for (let i = 0; i < 6; i += 1) {
    const a = (i / 6) * TAU + 0.25
    const dist = targetRadius * 0.95
    const spark = scene.trackTransient(
      scene.add.circle(cx, cy, 4 + (i % 2), i % 2 === 0 ? 0xfde047 : 0xf97316, 0.95)
    )
    spark.setDepth(12)
    scene.tweens.add({
      targets: spark,
      x: cx + Math.cos(a) * dist,
      y: cy + Math.sin(a) * dist,
      scale: 0.35,
      alpha: 0,
      duration: 340,
      onComplete: () => scene.destroyTransient(spark),
    })
  }

  if (scene.cameras && scene.cameras.main) {
    scene.cameras.main.shake(210, 0.007)
  }
}

function spawnGaivotaCone(scene, { level = 1, fromX, fromY, cx, cy, targetRadius }) {
  const dx = cx - fromX
  const dy = cy - fromY
  const distToTarget = Math.sqrt(dx * dx + dy * dy)
  const angle = distToTarget > 1 ? Math.atan2(dy, dx) : -Math.PI / 2
  const coneLen = Math.max(distToTarget + targetRadius * 0.75, targetRadius * 1.35)
  const halfSpread = level >= 3 ? 0.62 : level === 2 ? 0.56 : 0.50
  const duration = level >= 3 ? 420 : level === 2 ? 380 : 340

  const mainColor = level >= 3 ? 0x2563eb : level === 2 ? 0x38bdf8 : 0x90e0ef
  const accentColor = level >= 3 ? 0x93c5fd : level === 2 ? 0xe0f2fe : 0xffffff

  const fan = createTrackedGraphics(scene, fromX, fromY, 8)
  fan.setRotation(angle)
  fan.setScale(0.25)
  fan.setAlpha(0.95)
  fan.fillStyle(mainColor, level >= 3 ? 0.24 : 0.20)
  fan.beginPath()
  fan.moveTo(0, 0)
  fan.arc(0, 0, coneLen, -halfSpread, halfSpread)
  fan.closePath()
  fan.fillPath()
  fan.lineStyle(2.5, accentColor, 0.85)
  fan.beginPath()
  fan.arc(0, 0, coneLen, -halfSpread, halfSpread)
  fan.strokePath()

  scene.tweens.add({
    targets: fan,
    scale: 1.05,
    alpha: 0,
    duration,
    ease: 'Cubic.easeOut',
    onComplete: () => scene.destroyTransient(fan),
  })

  const gusts = createTrackedGraphics(scene, fromX, fromY, 10)
  gusts.setRotation(angle)
  gusts.setScale(0.3)
  gusts.setAlpha(0.95)

  const arcRadii = [coneLen * 0.42, coneLen * 0.68, coneLen * 0.94]
  for (let i = 0; i < arcRadii.length; i += 1) {
    gusts.lineStyle(i === 1 ? 3 : 2.5, i % 2 === 0 ? accentColor : mainColor, 0.95)
    gusts.beginPath()
    gusts.arc(0, 0, arcRadii[i], -halfSpread * 0.9, halfSpread * 0.9)
    gusts.strokePath()
  }

  for (const rayRatio of [-0.55, 0, 0.55]) {
    const ra = halfSpread * rayRatio
    gusts.lineStyle(2, accentColor, 0.8)
    gusts.lineBetween(
      Math.cos(ra) * coneLen * 0.25,
      Math.sin(ra) * coneLen * 0.25,
      Math.cos(ra) * coneLen * 0.85,
      Math.sin(ra) * coneLen * 0.85
    )
  }

  scene.tweens.add({
    targets: gusts,
    scale: 1.08,
    alpha: 0,
    duration,
    ease: 'Cubic.easeOut',
    onComplete: () => scene.destroyTransient(gusts),
  })

  if (level >= 2) {
    // Albatroz / Tempestade: grãos de areia varridos dentro do leque do vento
    for (let i = 0; i < 7; i += 1) {
      const a = angle + ((i / 6) - 0.5) * halfSpread * 1.8
      const r = coneLen * (0.55 + (i % 3) * 0.2)
      const grain = scene.trackTransient(
        scene.add.circle(fromX, fromY, 3.2 + (i % 2), i % 2 === 0 ? 0xe6be8a : 0xc89b5c, 0.95)
      )
      grain.setDepth(10)
      scene.tweens.add({
        targets: grain,
        x: fromX + Math.cos(a) * r,
        y: fromY + Math.sin(a) * r,
        alpha: 0,
        duration,
        onComplete: () => scene.destroyTransient(grain),
      })
    }
  }

  if (level >= 3) {
    // Pássaro da Tempestade: nuvens na boca do cone e raios dentro da rajada
    const mouthR = coneLen * 0.78
    for (let i = 0; i < 3; i += 1) {
      const ca = angle + (i - 1) * halfSpread * 0.75
      const cloud = scene.trackTransient(
        scene.add.circle(
          fromX + Math.cos(ca) * mouthR * 0.65,
          fromY + Math.sin(ca) * mouthR * 0.65,
          i === 1 ? 15 : 11,
          i === 1 ? 0x64748b : 0xcbd5e1,
          0.85
        )
      )
      cloud.setDepth(10)
      scene.tweens.add({
        targets: cloud,
        x: fromX + Math.cos(ca) * mouthR * 1.05,
        y: fromY + Math.sin(ca) * mouthR * 1.05,
        alpha: 0,
        duration,
        onComplete: () => scene.destroyTransient(cloud),
      })
    }

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1
      const ba = angle + side * halfSpread * 0.45
      const br = coneLen * 0.68
      const bolt = createTrackedGraphics(
        scene,
        fromX + Math.cos(ba) * br,
        fromY + Math.sin(ba) * br,
        11
      )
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
}

export function spawnAoeEffect(scene, { special, attackerKind, abilityVfx, targets, level = 1, fromX, fromY, cx, cy, targetRadius }) {
  if (special === 'javali_stomp') {
    if (abilityVfx === 'multi_bite') {
      spawnBossMultiBite(scene, { cx, cy, targetRadius, targets })
      return
    }
    if (abilityVfx === 'claw_spin') {
      spawnBossClawSpin(scene, { cx, cy, targetRadius })
      return
    }
    spawnBossStomp(scene, { attackerKind, cx, cy, targetRadius })
    return
  }

  // gaivota_aoe: vento das asas em cone (nível 1 = brisa, 2 = rajada c/ areia, 3 = vendaval c/ nuvens e raios)
  spawnGaivotaCone(scene, {
    level,
    fromX: fromX ?? cx,
    fromY: fromY ?? cy + 90,
    cx,
    cy,
    targetRadius,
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
