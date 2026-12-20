// Defensores do Castelo de Areia — Efeitos visuais procedurais de combate (Phaser 4.3).
// Compatível com WebGL e Canvas (sem preFX/postFX/setPipeline/setTint/setTintFill/Geom.Point/Math.PI2/tweens.timeline).
// Todo Game Object criado passa por scene.trackTransient() e é limpo em scene.destroyTransient().

const TAU = Math.PI * 2
const MAX_VFX_PARTICLES = 90
const SHELL_CONFETTI_COLORS = [0xfde047, 0xfb7185, 0x38bdf8, 0xc084fc]

function createTrackedGraphics(scene, x, y, depth = 12) {
  const g = scene.trackTransient(scene.add.graphics({ x, y }))
  g.setDepth(depth)
  return g
}

function getParticleBudget(scene) {
  const activeCount = scene.vfxParticles ? scene.vfxParticles.size : 0
  return Math.max(0, MAX_VFX_PARTICLES - activeCount)
}

function trackParticle(scene, obj) {
  scene.trackTransient(obj)
  if (scene.vfxParticles && obj) {
    scene.vfxParticles.add(obj)
  }
  return obj
}

function getTierFxScale(tier = 1) {
  const t = Math.min(6, Math.max(1, Number(tier) || 1))
  return 0.88 + (t - 1) * 0.134
}

function computeFlightDuration(fromX, fromY, toX, toY) {
  const dist = Math.hypot(toX - fromX, toY - fromY)
  return Math.round(Math.min(240, Math.max(200, 185 + dist * 0.12)))
}

function ensureShellConfettiTextures(scene) {
  if (!scene || !scene.textures || !scene.make) return
  for (let idx = 0; idx < SHELL_CONFETTI_COLORS.length; idx += 1) {
    const key = `vfx_shell_${idx}`
    if (scene.textures.exists(key)) continue
    const color = SHELL_CONFETTI_COLORS[idx]
    const g = scene.make.graphics({ add: false })
    // Conchinha em leque com contorno escuro e ranhuras
    g.fillStyle(color, 1)
    g.lineStyle(2, 0x3b2314, 1)
    g.beginPath()
    g.moveTo(12, 20)
    g.arc(12, 16, 9, Math.PI * 1.12, Math.PI * 1.88)
    g.closePath()
    g.fillPath()
    g.strokePath()
    g.fillStyle(color, 1)
    g.fillRoundedRect(8, 17, 8, 4, 2)
    g.strokeRoundedRect(8, 17, 8, 4, 2)
    g.lineStyle(1.4, 0x3b2314, 0.75)
    g.lineBetween(12, 18, 8, 9)
    g.lineBetween(12, 18, 12, 8)
    g.lineBetween(12, 18, 16, 9)
    g.generateTexture(key, 24, 24)
    g.destroy()
  }
}

// Impacto padrão de projétil em 2 tempos: anel expande e segura (~120ms) antes de sumir (total ~350ms) + partículas.
function spawnProjectileImpact(
  scene,
  { x, y, ringColor, ringStroke, ringAlpha = 0.52, particleColors, particleStroke, particleCount = 9, scale = 1, leafParticles = false }
) {
  const ringRadius = 17 * scale
  const ring = scene.trackTransient(scene.add.circle(x, y, ringRadius, ringColor, ringAlpha))
  ring.setStrokeStyle(3.5, ringStroke, 0.95)
  ring.setDepth(12)
  ring.setScale(0.3)

  scene.tweens.chain({
    targets: ring,
    tweens: [
      { scale: 1.05, duration: 110, ease: 'Cubic.easeOut' },
      { scale: 1.25, alpha: 0, delay: 120, duration: 120, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(ring),
  })

  const count = Math.min(particleCount, getParticleBudget(scene))
  for (let i = 0; i < count; i += 1) {
    const a = (i / Math.max(1, count)) * TAU + (i % 2) * 0.18
    const dist = (22 + (i % 3) * 10) * scale
    const color = particleColors[i % particleColors.length]
    const useLeaf = leafParticles && i % 3 === 0
    const part = trackParticle(
      scene,
      useLeaf
        ? scene.add.triangle(x, y, 0, -6, 5.5, 5, -5.5, 5, color, 1)
        : scene.add.circle(x, y, (3.8 + (i % 2) * 1.4) * Math.min(1.3, scale), color, 1)
    )
    if (part.setStrokeStyle) {
      part.setStrokeStyle(1.6, particleStroke, 0.95)
    }
    part.setDepth(14)

    const tx = x + Math.cos(a) * dist
    const ty = y + Math.sin(a) * dist
    scene.tweens.chain({
      targets: part,
      tweens: [
        { x: tx, y: ty, rotation: useLeaf ? (i % 2 === 0 ? 1.8 : -1.8) : 0, duration: 170, ease: 'Cubic.easeOut' },
        { alpha: 0, scale: 0.35, duration: 180, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(part),
    })
  }
}

function spawnTrailParticle(scene, { x, y, radius, color, strokeColor, delayMs, depth = 12, duration = 200 }) {
  if (getParticleBudget(scene) <= 0) return
  const dot = trackParticle(scene, scene.add.circle(x, y, radius, color, 0.9))
  dot.setStrokeStyle(1.5, strokeColor, 0.9)
  dot.setDepth(depth)
  dot.setAlpha(0)
  scene.tweens.chain({
    targets: dot,
    delay: delayMs,
    tweens: [
      { alpha: 0.92, scale: 1.05, duration: 45, ease: 'Quad.easeOut' },
      { alpha: 0, scale: 0.35, duration: Math.max(120, duration - 45), ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(dot),
  })
}

function spawnPolvoRanged(scene, level, tier, fromX, fromY, toX, toY, angle, onImpact) {
  const tierScale = getTierFxScale(tier)
  const scale = 1.35 * tierScale
  const flightMs = computeFlightDuration(fromX, fromY, toX, toY)

  const proj = createTrackedGraphics(scene, fromX, fromY, 13)
  proj.setRotation(angle)
  proj.setScale(scale)

  // Gota de tinta roxa saturada com contorno escuro e brilho claro (contraste dia/noite)
  proj.lineStyle(3, 0x2e1065, 1)
  proj.fillStyle(0x7e22ce, 1)
  proj.fillEllipse(-4, 0, 24, 15)
  proj.strokeEllipse(-4, 0, 24, 15)
  proj.fillStyle(0xa855f7, 1)
  proj.fillCircle(5, 0, 7.5)
  proj.strokeCircle(5, 0, 7.5)
  proj.fillStyle(0xf3e8ff, 0.98)
  proj.fillCircle(6, -2.5, 2.8)

  // Rastro de 5 partículas escalonadas ao longo do voo
  const trailCount = 5
  for (let i = 1; i <= trailCount; i += 1) {
    const t = i / (trailCount + 1)
    spawnTrailParticle(scene, {
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t,
      radius: (4.2 - i * 0.35) * Math.min(1.4, tierScale),
      color: i % 2 === 0 ? 0xc084fc : 0x9333ea,
      strokeColor: 0x2e1065,
      delayMs: Math.round(t * flightMs * 0.75),
      depth: 12,
      duration: 190,
    })
  }

  const impactParticles = tier >= 5 ? 12 : tier >= 3 ? 10 : 8
  scene.tweens.add({
    targets: proj,
    x: toX,
    y: toY,
    duration: flightMs,
    ease: 'Quad.easeOut',
    onComplete: () => {
      scene.destroyTransient(proj)
      spawnProjectileImpact(scene, {
        x: toX,
        y: toY,
        ringColor: 0x9333ea,
        ringStroke: 0x2e1065,
        ringAlpha: 0.5,
        particleColors: [0xa855f7, 0x7e22ce, 0xe9d5ff],
        particleStroke: 0x2e1065,
        particleCount: impactParticles,
        scale: Math.max(0.95, scale * 0.8),
      })
      if (onImpact) onImpact()
    },
  })
}

function spawnMonkeyFruitRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact) {
  const scale = 1.35 + Math.max(0, level - 1) * 0.12
  const flightMs = computeFlightDuration(fromX, fromY, toX, toY)

  const g = createTrackedGraphics(scene, fromX, fromY, 13)
  g.setRotation(angle)
  g.setScale(scale)

  // Frutinha tropical vibrante com contorno escuro e folhinha verde
  g.fillStyle(0xf97316, 1)
  g.lineStyle(2.8, 0x451a03, 1)
  g.fillCircle(0, 1, 9)
  g.strokeCircle(0, 1, 9)
  g.fillStyle(0xfacc15, 0.95)
  g.fillCircle(-2.5, -1.5, 4)
  g.fillStyle(0x22c55e, 1)
  g.lineStyle(1.6, 0x14532d, 1)
  g.fillTriangle(0, -7, 7, -12, 5, -5)
  g.strokeTriangle(0, -7, 7, -12, 5, -5)

  for (let i = 1; i <= 5; i += 1) {
    const t = i / 6
    spawnTrailParticle(scene, {
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t,
      radius: 3.6,
      color: i % 2 === 0 ? 0xfacc15 : 0x4ade80,
      strokeColor: 0x451a03,
      delayMs: Math.round(t * flightMs * 0.75),
      depth: 12,
      duration: 185,
    })
  }

  scene.tweens.add({
    targets: g,
    x: toX,
    y: toY,
    rotation: angle + TAU * 1.2,
    duration: flightMs,
    ease: 'Quad.easeOut',
    onComplete: () => {
      scene.destroyTransient(g)
      spawnProjectileImpact(scene, {
        x: toX,
        y: toY,
        ringColor: 0xf97316,
        ringStroke: 0x451a03,
        ringAlpha: 0.5,
        particleColors: [0xfacc15, 0xf97316, 0x22c55e],
        particleStroke: 0x451a03,
        particleCount: 9,
        scale: scale * 0.82,
        leafParticles: true,
      })
      if (onImpact) onImpact()
    },
  })
}

function spawnCorujaRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact) {
  const scale = 1.4 + Math.max(0, level - 1) * 0.12
  const flightMs = computeFlightDuration(fromX, fromY, toX, toY)

  const g = createTrackedGraphics(scene, fromX, fromY, 13)
  g.setRotation(angle)
  g.setScale(scale)

  // Pena sombria contrastante (índigo escuro + contorno claro + haste branca para noite e dia)
  g.fillStyle(0x312e81, 1)
  g.lineStyle(2.5, 0xe0e7ff, 1)
  g.fillEllipse(0, 0, 26, 11)
  g.strokeEllipse(0, 0, 26, 11)
  g.lineStyle(2.4, 0xffffff, 1)
  g.lineBetween(-12, 0, 12, 0)

  for (let i = 1; i <= 5; i += 1) {
    const t = i / 6
    spawnTrailParticle(scene, {
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t,
      radius: 3.5,
      color: i % 2 === 0 ? 0xc7d2fe : 0x818cf8,
      strokeColor: 0x1e1b4b,
      delayMs: Math.round(t * flightMs * 0.75),
      depth: 12,
      duration: 190,
    })
  }

  scene.tweens.add({
    targets: g,
    x: toX,
    y: toY,
    duration: flightMs,
    ease: 'Quad.easeOut',
    onComplete: () => {
      scene.destroyTransient(g)
      spawnProjectileImpact(scene, {
        x: toX,
        y: toY,
        ringColor: 0x6366f1,
        ringStroke: 0xe0e7ff,
        ringAlpha: 0.48,
        particleColors: [0xc7d2fe, 0x818cf8, 0xffffff],
        particleStroke: 0x1e1b4b,
        particleCount: 9,
        scale: scale * 0.82,
      })
      if (onImpact) onImpact()
    },
  })
}

export function spawnRangedAttack(
  scene,
  { attackerKind, attackFx, level = 1, tier = 1, world = 'dia', fromX, fromY, toX, toY, onImpact }
) {
  const angle = Math.atan2(toY - fromY, toX - fromX)
  const fx = attackFx || { polvo: 'ink', gaivota: 'wind', coruja: 'feather' }[attackerKind]

  if (fx === 'ink') {
    spawnPolvoRanged(scene, level, tier, fromX, fromY, toX, toY, angle, onImpact)
    return
  }
  if (fx === 'wind') {
    spawnGaivotaCone(scene, { level, tier, fromX, fromY, cx: toX, cy: toY, targetRadius: 110 })
    if (onImpact) onImpact()
    return
  }
  if (fx === 'feather') {
    if (world === 'dia' && attackerKind === 'coruja') {
      spawnMonkeyFruitRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact)
    } else {
      spawnCorujaRanged(scene, level, fromX, fromY, toX, toY, angle, onImpact)
    }
    return
  }

  const tierScale = getTierFxScale(tier)
  const flightMs = computeFlightDuration(fromX, fromY, toX, toY)
  const projectile = scene.trackTransient(scene.add.circle(fromX, fromY, 12.5 * tierScale, 0xfacc15, 1))
  projectile.setStrokeStyle(3, 0x78350f, 1)
  projectile.setDepth(13)

  for (let i = 1; i <= 4; i += 1) {
    const t = i / 5
    spawnTrailParticle(scene, {
      x: fromX + (toX - fromX) * t,
      y: fromY + (toY - fromY) * t,
      radius: 3.8 * Math.min(1.3, tierScale),
      color: 0xfde047,
      strokeColor: 0x78350f,
      delayMs: Math.round(t * flightMs * 0.75),
      depth: 12,
      duration: 185,
    })
  }

  scene.tweens.add({
    targets: projectile,
    x: toX,
    y: toY,
    duration: flightMs,
    ease: 'Quad.easeOut',
    onComplete: () => {
      scene.destroyTransient(projectile)
      spawnProjectileImpact(scene, {
        x: toX,
        y: toY,
        ringColor: 0xfacc15,
        ringStroke: 0x78350f,
        ringAlpha: 0.48,
        particleColors: [0xfde047, 0xf59e0b, 0xffffff],
        particleStroke: 0x78350f,
        particleCount: 8,
        scale: tierScale,
      })
      if (onImpact) onImpact()
    },
  })
}

function spawnMeleeParticles(scene, { x, y, angle, colors, strokeColor, count, scale, leafParticles = false }) {
  const safeCount = Math.min(count, getParticleBudget(scene))
  for (let i = 0; i < safeCount; i += 1) {
    const spread = safeCount > 1 ? ((i / (safeCount - 1)) - 0.5) * 1.9 : 0
    const a = angle + spread
    const dist = (22 + (i % 3) * 9) * scale
    const color = colors[i % colors.length]
    const useLeaf = leafParticles && i % 2 === 0
    const part = trackParticle(
      scene,
      useLeaf
        ? scene.add.triangle(x, y, 0, -6.5, 6, 5, -6, 5, color, 1)
        : scene.add.circle(x, y, (3.6 + (i % 2) * 1.2) * Math.min(1.25, scale), color, 1)
    )
    if (part.setStrokeStyle) {
      part.setStrokeStyle(1.5, strokeColor, 0.95)
    }
    part.setDepth(14)

    scene.tweens.chain({
      targets: part,
      tweens: [
        {
          x: x + Math.cos(a) * dist,
          y: y + Math.sin(a) * dist - 4,
          rotation: useLeaf ? (i % 2 === 0 ? 2.1 : -2.1) : 0,
          duration: 140,
          ease: 'Cubic.easeOut',
        },
        { alpha: 0, scale: 0.35, duration: 160, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(part),
    })
  }
}

function animateTwoStepSlash(scene, target, startScale, endScale) {
  target.setScale(startScale)
  scene.tweens.chain({
    targets: target,
    tweens: [
      { scale: endScale, duration: 90, ease: 'Cubic.easeOut' },
      { scale: endScale * 1.08, alpha: 0, delay: 110, duration: 130, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(target),
  })
}

export function spawnMeleeImpact(scene, { attackerKind, attackFx, level = 1, tier = 1, fromX, fromY, toX, toY }) {
  const angle = Math.atan2(toY - fromY, toX - fromX)
  const fx =
    attackFx ||
    { siri: 'pincer', cobra: 'bite', arvore: 'leaf_slam', tatu: 'shell_roll', javali: 'boar_charge', javali_rei: 'boar_king_charge' }[
      attackerKind
    ]
  const isAlly = attackerKind === 'siri' || fx === 'pincer'
  const baseScale = isAlly ? getTierFxScale(tier) : 1.0 + Math.max(0, level - 1) * 0.1

  if (fx === 'pincer') {
    if (level >= 3) {
      const bio = scene.trackTransient(scene.add.circle(toX, toY, 18 * baseScale, 0x22d3ee, 0.35))
      bio.setStrokeStyle(3, 0x083344, 0.95)
      bio.setDepth(12)
      animateTwoStepSlash(scene, bio, 0.4, 1.35)
    }

    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    // Contorno escuro + corte vermelho vivo + brilho branco
    g.lineStyle(7.5, 0x7f1d1d, 0.95)
    g.beginPath()
    g.arc(0, 0, 20, -Math.PI * 0.46, Math.PI * 0.46)
    g.strokePath()
    g.beginPath()
    g.arc(0, 0, 20, Math.PI * 0.54, Math.PI * 1.46)
    g.strokePath()

    g.lineStyle(4.5, 0xef4444, 1)
    g.beginPath()
    g.arc(0, 0, 20, -Math.PI * 0.45, Math.PI * 0.45)
    g.strokePath()
    g.beginPath()
    g.arc(0, 0, 20, Math.PI * 0.55, Math.PI * 1.45)
    g.strokePath()

    g.lineStyle(2.5, 0xffffff, 1)
    g.lineBetween(-15, -15, 15, 15)
    g.lineBetween(-15, 15, 15, -15)

    animateTwoStepSlash(scene, g, baseScale * 0.45, baseScale * 1.15)
    spawnMeleeParticles(scene, {
      x: toX,
      y: toY,
      angle,
      colors: level >= 3 ? [0xef4444, 0x22d3ee, 0xfca5a5] : [0xef4444, 0xfca5a5, 0xffffff],
      strokeColor: 0x7f1d1d,
      count: tier >= 4 ? 8 : 6,
      scale: baseScale,
    })
    return
  }

  if (fx === 'bite') {
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    g.lineStyle(6.5, 0x052e16, 0.95)
    g.beginPath()
    g.arc(-4, -12, 18, Math.PI * 0.2, Math.PI * 0.8)
    g.strokePath()
    g.beginPath()
    g.arc(-4, 12, 18, -Math.PI * 0.8, -Math.PI * 0.2)
    g.strokePath()

    g.lineStyle(3.8, 0x22c55e, 1)
    g.beginPath()
    g.arc(-4, -12, 18, Math.PI * 0.2, Math.PI * 0.8)
    g.strokePath()
    g.beginPath()
    g.arc(-4, 12, 18, -Math.PI * 0.8, -Math.PI * 0.2)
    g.strokePath()

    g.lineStyle(2.4, 0xffffff, 1)
    g.lineBetween(4, -8, 12, -2)
    g.lineBetween(4, 8, 12, 2)

    animateTwoStepSlash(scene, g, baseScale * 0.5, baseScale * 1.15)
    spawnMeleeParticles(scene, {
      x: toX,
      y: toY,
      angle,
      colors: [0x22c55e, 0xa3e635, 0xffffff],
      strokeColor: 0x052e16,
      count: 6,
      scale: baseScale,
    })
    return
  }

  if (fx === 'leaf_slam') {
    const burst = scene.trackTransient(scene.add.circle(toX, toY, 18 * baseScale, 0x65a30d, 0.52))
    burst.setStrokeStyle(3.5, 0x14532d, 0.95)
    burst.setDepth(12)
    animateTwoStepSlash(scene, burst, 0.4, 1.35)

    spawnMeleeParticles(scene, {
      x: toX,
      y: toY,
      angle,
      colors: [0x4ade80, 0x84cc16, 0x92400e],
      strokeColor: 0x14532d,
      count: 8,
      scale: baseScale,
      leafParticles: true,
    })
    return
  }

  if (fx === 'shell_roll') {
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)
    g.lineStyle(7, 0x451a03, 0.95)
    g.beginPath()
    g.arc(0, 0, 19, -Math.PI * 0.65, Math.PI * 0.65)
    g.strokePath()

    g.lineStyle(4.2, 0xd97706, 1)
    g.beginPath()
    g.arc(0, 0, 19, -Math.PI * 0.65, Math.PI * 0.65)
    g.strokePath()
    g.lineStyle(2.5, 0xfde047, 1)
    g.beginPath()
    g.arc(0, 0, 13, -Math.PI * 0.45, Math.PI * 0.45)
    g.strokePath()

    g.setScale(baseScale * 0.5)
    scene.tweens.chain({
      targets: g,
      tweens: [
        { scale: baseScale * 1.15, rotation: angle + Math.PI * 0.75, duration: 100, ease: 'Cubic.easeOut' },
        { scale: baseScale * 1.25, rotation: angle + Math.PI * 1.2, alpha: 0, delay: 95, duration: 130, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(g),
    })

    spawnMeleeParticles(scene, {
      x: toX,
      y: toY,
      angle,
      colors: [0xfbbf24, 0xd97706, 0xf3cfa0],
      strokeColor: 0x451a03,
      count: 7,
      scale: baseScale,
    })
    return
  }

  if (fx === 'boar_charge' || fx === 'boar_king_charge') {
    const isKing = fx === 'boar_king_charge'
    const bossScale = isKing ? 1.48 : 1.32
    const g = createTrackedGraphics(scene, toX, toY, 13)
    g.setRotation(angle)

    g.lineStyle(8, 0x3b1704, 0.95)
    g.beginPath()
    g.arc(0, 0, 24, -Math.PI * 0.55, Math.PI * 0.55)
    g.strokePath()

    if (isKing) {
      g.lineStyle(5, 0x312e81, 0.95)
      g.beginPath()
      g.arc(0, 0, 28, -Math.PI * 0.55, Math.PI * 0.55)
      g.strokePath()
    }

    g.lineStyle(5, 0xf97316, 1)
    g.beginPath()
    g.arc(0, 0, 23, -Math.PI * 0.5, Math.PI * 0.5)
    g.strokePath()
    g.lineStyle(2.8, 0xfde047, 1)
    g.beginPath()
    g.arc(0, 0, 16, -Math.PI * 0.4, Math.PI * 0.4)
    g.strokePath()

    animateTwoStepSlash(scene, g, bossScale * 0.5, bossScale * 1.1)
    spawnMeleeParticles(scene, {
      x: toX,
      y: toY,
      angle,
      colors: isKing ? [0xfde047, 0xf97316, 0xf3cfa0] : [0xfbbf24, 0xf3cfa0, 0xd97706],
      strokeColor: 0x451a03,
      count: isKing ? 10 : 8,
      scale: bossScale,
    })
  }
}

export function createBossTelegraph(
  scene,
  { cx, cy, targetRadius, shape = 'circle', angle = Math.PI / 2, halfSpread = 0.58 }
) {
  const base = createTrackedGraphics(scene, cx, cy, 9)
  const charge = createTrackedGraphics(scene, cx, cy, 9)

  if (shape === 'cone') {
    base.setRotation(angle)
    base.fillStyle(0xef4444, 0.24)
    base.beginPath()
    base.moveTo(0, 0)
    base.arc(0, 0, targetRadius, -halfSpread, halfSpread)
    base.closePath()
    base.fillPath()
    base.lineStyle(5, 0x450a0a, 0.92)
    base.strokePath()
    base.lineStyle(2.5, 0xfef08a, 0.95)
    base.strokePath()

    charge.setRotation(angle)
    charge.fillStyle(0xf97316, 0.22)
    charge.beginPath()
    charge.moveTo(0, 0)
    charge.arc(0, 0, targetRadius, -halfSpread, halfSpread)
    charge.closePath()
    charge.fillPath()
  } else {
    base.fillStyle(0xef4444, 0.24)
    base.fillCircle(0, 0, targetRadius)
    base.lineStyle(5.5, 0x450a0a, 0.92)
    base.strokeCircle(0, 0, targetRadius)
    base.lineStyle(3, 0xfef08a, 0.95)
    base.strokeCircle(0, 0, targetRadius)
    base.lineStyle(2.2, 0xf97316, 0.85)
    base.strokeCircle(0, 0, targetRadius * 0.62)

    charge.fillStyle(0xf97316, 0.22)
    charge.fillCircle(0, 0, targetRadius)
    charge.lineStyle(2.5, 0xfde047, 0.9)
    charge.strokeCircle(0, 0, targetRadius)
  }

  charge.setScale(0.2)
  const pulseTween = scene.tweens.add({
    targets: base,
    alpha: { from: 0.65, to: 1 },
    duration: 140,
    yoyo: true,
    repeat: -1,
    ease: 'Sine.easeInOut',
  })
  const chargeTween = scene.tweens.add({
    targets: charge,
    scale: 1,
    duration: 450,
    ease: 'Linear',
  })

  return {
    setPosition(nx, ny) {
      if (base.active) base.setPosition(nx, ny)
      if (charge.active) charge.setPosition(nx, ny)
    },
    destroy() {
      if (pulseTween) pulseTween.stop()
      if (chargeTween) chargeTween.stop()
      scene.destroyTransient(base)
      scene.destroyTransient(charge)
    },
  }
}

function spawnSandBurst(scene, cx, cy, targetRadius, count) {
  const safeCount = Math.min(count, getParticleBudget(scene))
  for (let i = 0; i < safeCount; i += 1) {
    const a = (i / Math.max(1, safeCount)) * TAU + (i % 2) * 0.15
    const dist = targetRadius * (0.45 + (i % 4) * 0.18)
    const sand = trackParticle(
      scene,
      scene.add.circle(cx, cy, 4.5 + (i % 3) * 1.4, i % 2 === 0 ? 0xd99b52 : 0xf3d092, 1)
    )
    sand.setStrokeStyle(1.8, 0x5c3a1a, 0.95)
    sand.setDepth(14)

    scene.tweens.chain({
      targets: sand,
      tweens: [
        {
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist * 0.72 - (26 + (i % 3) * 12),
          duration: 210,
          ease: 'Cubic.easeOut',
        },
        {
          y: cy + Math.sin(a) * dist * 0.72 + 4,
          alpha: 0,
          scale: 0.45,
          duration: 240,
          ease: 'Quad.easeIn',
        },
      ],
      onComplete: () => scene.destroyTransient(sand),
    })
  }
}

function spawnBossStomp(scene, { attackerKind, cx, cy, targetRadius }) {
  const isKing = attackerKind === 'javali_rei'

  const outer = scene.trackTransient(scene.add.circle(cx, cy, targetRadius, 0xe8833a, 0.36))
  outer.setStrokeStyle(5, isKing ? 0x450a0a : 0x5c2d0c, 0.95)
  outer.setDepth(12)
  outer.setScale(0.25)
  scene.tweens.chain({
    targets: outer,
    tweens: [
      { scale: 1.0, duration: 150, ease: 'Cubic.easeOut' },
      { scale: 1.08, alpha: 0, delay: 150, duration: 200, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(outer),
  })

  const inner = scene.trackTransient(scene.add.circle(cx, cy, targetRadius * 0.72, 0xfde047, 0.34))
  inner.setStrokeStyle(3.5, isKing ? 0xf97316 : 0xfbbf24, 0.95)
  inner.setDepth(12)
  inner.setScale(0.25)
  scene.tweens.chain({
    targets: inner,
    tweens: [
      { scale: 1.0, duration: 130, ease: 'Cubic.easeOut' },
      { scale: 1.05, alpha: 0, delay: 120, duration: 180, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(inner),
  })

  spawnSandBurst(scene, cx, cy, targetRadius, isKing ? 18 : 14)

  if (scene.cameras && scene.cameras.main) {
    scene.cameras.main.shake(isKing ? 220 : 160, isKing ? 0.008 : 0.004)
  }
}

function spawnBossMultiBite(scene, { cx, cy, targetRadius, targets }) {
  const pulse = scene.trackTransient(scene.add.circle(cx, cy, targetRadius, 0xd97706, 0.28))
  pulse.setStrokeStyle(4, 0x451a03, 0.92)
  pulse.setDepth(12)
  pulse.setScale(0.25)
  scene.tweens.chain({
    targets: pulse,
    tweens: [
      { scale: 1.0, duration: 140, ease: 'Cubic.easeOut' },
      { scale: 1.05, alpha: 0, delay: 130, duration: 180, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(pulse),
  })

  const biteTargets = targets && targets.length > 0 ? targets : [{ x: cx, y: cy }]
  biteTargets.forEach((pt, idx) => {
    const delay = idx * 45
    const upper = createTrackedGraphics(scene, pt.x, pt.y - 16, 13)
    upper.lineStyle(5.5, 0x451a03, 0.95)
    upper.beginPath()
    upper.arc(0, 8, 19, Math.PI * 1.15, Math.PI * 1.85)
    upper.strokePath()
    upper.lineStyle(3.5, 0xf59e0b, 1)
    upper.beginPath()
    upper.arc(0, 8, 19, Math.PI * 1.15, Math.PI * 1.85)
    upper.strokePath()
    upper.fillStyle(0xfffbeb, 1)
    upper.lineStyle(1.8, 0x451a03, 1)
    upper.fillTriangle(-7, -4, -2, -4, -4.5, 5)
    upper.strokeTriangle(-7, -4, -2, -4, -4.5, 5)
    upper.fillTriangle(2, -4, 7, -4, 4.5, 5)
    upper.strokeTriangle(2, -4, 7, -4, 4.5, 5)

    const lower = createTrackedGraphics(scene, pt.x, pt.y + 16, 13)
    lower.lineStyle(5.5, 0x451a03, 0.95)
    lower.beginPath()
    lower.arc(0, -8, 19, Math.PI * 0.15, Math.PI * 0.85)
    lower.strokePath()
    lower.lineStyle(3.5, 0xf59e0b, 1)
    lower.beginPath()
    lower.arc(0, -8, 19, Math.PI * 0.15, Math.PI * 0.85)
    lower.strokePath()
    lower.fillStyle(0xfffbeb, 1)
    lower.lineStyle(1.8, 0x451a03, 1)
    lower.fillTriangle(-7, 4, -2, 4, -4.5, -5)
    lower.strokeTriangle(-7, 4, -2, 4, -4.5, -5)
    lower.fillTriangle(2, 4, 7, 4, 4.5, -5)
    lower.strokeTriangle(2, 4, 7, 4, 4.5, -5)

    scene.tweens.chain({
      targets: upper,
      delay,
      tweens: [
        { y: pt.y - 3, duration: 110, ease: 'Cubic.easeIn' },
        { alpha: 0, delay: 90, duration: 130, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(upper),
    })
    scene.tweens.chain({
      targets: lower,
      delay,
      tweens: [
        { y: pt.y + 3, duration: 110, ease: 'Cubic.easeIn' },
        { alpha: 0, delay: 90, duration: 130, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(lower),
    })

    const snap = scene.trackTransient(scene.add.circle(pt.x, pt.y, 16, 0xfde047, 0.72))
    snap.setStrokeStyle(2.5, 0x78350f, 0.9)
    snap.setDepth(12)
    snap.setScale(0.3)
    scene.tweens.chain({
      targets: snap,
      delay: delay + 60,
      tweens: [
        { scale: 1.15, duration: 90, ease: 'Cubic.easeOut' },
        { scale: 1.3, alpha: 0, delay: 80, duration: 120, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(snap),
    })
  })

  spawnSandBurst(scene, cx, cy, targetRadius, 14)

  if (scene.cameras && scene.cameras.main) {
    scene.cameras.main.shake(150, 0.004)
  }
}

function spawnBossClawSpin(scene, { cx, cy, targetRadius }) {
  const ring = scene.trackTransient(scene.add.circle(cx, cy, targetRadius, 0xf59e0b, 0.28))
  ring.setStrokeStyle(5, 0x451a03, 0.95)
  ring.setDepth(12)
  ring.setScale(0.25)
  scene.tweens.chain({
    targets: ring,
    tweens: [
      { scale: 1.0, duration: 150, ease: 'Cubic.easeOut' },
      { scale: 1.08, alpha: 0, delay: 140, duration: 180, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(ring),
  })

  const spin = createTrackedGraphics(scene, cx, cy, 13)
  spin.setScale(0.35)
  const radii = [targetRadius * 0.52, targetRadius * 0.72, targetRadius * 0.9]
  const colors = [0xf59e0b, 0xfde047, 0xffffff]
  const widths = [5.5, 4, 2.8]

  for (let arm = 0; arm < 3; arm += 1) {
    const baseAngle = (arm / 3) * TAU
    spin.lineStyle(8, 0x451a03, 0.9)
    spin.beginPath()
    spin.arc(0, 0, radii[1], baseAngle, baseAngle + Math.PI * 0.48)
    spin.strokePath()
    for (let i = 0; i < 3; i += 1) {
      spin.lineStyle(widths[i], colors[i], 0.98)
      spin.beginPath()
      spin.arc(0, 0, radii[i], baseAngle + i * 0.08, baseAngle + Math.PI * 0.45 + i * 0.08)
      spin.strokePath()
    }
  }

  scene.tweens.chain({
    targets: spin,
    tweens: [
      { scale: 1.05, rotation: Math.PI * 1.15, duration: 160, ease: 'Cubic.easeOut' },
      { scale: 1.12, rotation: Math.PI * 1.9, alpha: 0, delay: 110, duration: 170, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(spin),
  })

  spawnSandBurst(scene, cx, cy, targetRadius, 18)

  if (scene.cameras && scene.cameras.main) {
    scene.cameras.main.shake(210, 0.007)
  }
}

export function spawnGaivotaCone(scene, { level = 1, tier = 1, fromX, fromY, cx, cy, targetRadius }) {
  const clampTier = Math.min(6, Math.max(1, Number(tier) || 1))
  const tierBoost = 0.92 + (clampTier - 1) * 0.045
  const dx = cx - fromX
  const dy = cy - fromY
  const distToTarget = Math.sqrt(dx * dx + dy * dy)
  const angle = distToTarget > 1 ? Math.atan2(dy, dx) : -Math.PI / 2
  const coneLen = Math.max(distToTarget + targetRadius * 0.72, targetRadius * 1.35) * tierBoost
  const halfSpread = (level >= 3 ? 0.64 : level === 2 ? 0.58 : 0.52) * (0.96 + (clampTier - 1) * 0.016)

  const palettes = {
    1: { fillColor: 0x0284c7, fillAlpha: 0.46, borderColor: 0x0c4a6e, shadowBlue: 0x0369a1, arcWidth: 5 },
    2: { fillColor: 0x0ea5e9, fillAlpha: 0.50, borderColor: 0x082f49, shadowBlue: 0x0284c7, arcWidth: 5.5 },
    3: { fillColor: 0x2563eb, fillAlpha: 0.55, borderColor: 0x0f172a, shadowBlue: 0x1d4ed8, arcWidth: 6 },
  }
  const pal = palettes[level >= 3 ? 3 : level === 2 ? 2 : 1]

  // Leque principal em depth >= 12 (acima dos sprites) com preenchimento saturado + contorno escuro
  const fan = createTrackedGraphics(scene, fromX, fromY, 12)
  fan.setRotation(angle)
  fan.setScale(0.25)
  fan.setAlpha(1)

  fan.fillStyle(pal.fillColor, pal.fillAlpha)
  fan.beginPath()
  fan.moveTo(0, 0)
  fan.arc(0, 0, coneLen, -halfSpread, halfSpread)
  fan.closePath()
  fan.fillPath()

  // Contorno escuro nas 3 bordas do leque
  fan.lineStyle(4, pal.borderColor, 0.95)
  fan.beginPath()
  fan.moveTo(0, 0)
  fan.arc(0, 0, coneLen, -halfSpread, halfSpread)
  fan.closePath()
  fan.strokePath()

  // Borda interna clara para destacar sobre fundo noturno escuro
  fan.lineStyle(2, 0xe0f2fe, 0.9)
  fan.beginPath()
  fan.arc(0, 0, coneLen - 2, -halfSpread, halfSpread)
  fan.strokePath()

  // 3 tempos: abre ~120ms, segura ~200ms, some ~230ms (total 550ms)
  scene.tweens.chain({
    targets: fan,
    tweens: [
      { scale: 1.0, duration: 120, ease: 'Cubic.easeOut' },
      { alpha: 0, scale: 1.06, delay: 200, duration: 230, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(fan),
  })

  // Arcos de vento com linha de 5-6px branca + sombra azul
  const gusts = createTrackedGraphics(scene, fromX, fromY, 13)
  gusts.setRotation(angle)
  gusts.setScale(0.28)
  gusts.setAlpha(1)

  const arcRadii = [coneLen * 0.40, coneLen * 0.66, coneLen * 0.90]
  for (let i = 0; i < arcRadii.length; i += 1) {
    const r = arcRadii[i]
    gusts.lineStyle(pal.arcWidth + 3.5, pal.shadowBlue, 0.92)
    gusts.beginPath()
    gusts.arc(0, 0, Math.max(8, r - 2), -halfSpread * 0.9, halfSpread * 0.9)
    gusts.strokePath()

    gusts.lineStyle(pal.arcWidth, 0xffffff, 1)
    gusts.beginPath()
    gusts.arc(0, 0, r, -halfSpread * 0.9, halfSpread * 0.9)
    gusts.strokePath()
  }

  for (const rayRatio of [-0.55, 0, 0.55]) {
    const ra = halfSpread * rayRatio
    const rStart = coneLen * 0.24
    const rEnd = coneLen * 0.84
    gusts.lineStyle(4.5, pal.shadowBlue, 0.85)
    gusts.lineBetween(Math.cos(ra) * rStart, Math.sin(ra) * rStart + 2, Math.cos(ra) * rEnd, Math.sin(ra) * rEnd + 2)
    gusts.lineStyle(2.5, 0xffffff, 0.98)
    gusts.lineBetween(Math.cos(ra) * rStart, Math.sin(ra) * rStart, Math.cos(ra) * rEnd, Math.sin(ra) * rEnd)
  }

  scene.tweens.chain({
    targets: gusts,
    tweens: [
      { scale: 1.0, duration: 120, ease: 'Cubic.easeOut' },
      { alpha: 0, scale: 1.08, delay: 200, duration: 230, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(gusts),
  })

  // Partículas de areia e folhas em TODOS os níveis (mais densas por nível)
  const wantedParticles =
    level >= 3 ? 14 : level === 2 ? 10 + (clampTier >= 5 ? 2 : 0) : 6 + Math.min(2, clampTier - 1)
  const particleCount = Math.min(wantedParticles, getParticleBudget(scene))

  for (let i = 0; i < particleCount; i += 1) {
    const frac = particleCount > 1 ? i / (particleCount - 1) : 0.5
    const a = angle + (frac - 0.5) * halfSpread * 1.85
    const r = coneLen * (0.48 + (i % 4) * 0.14)
    const isLeaf = i % 3 === 1
    const part = trackParticle(
      scene,
      isLeaf
        ? scene.add.triangle(fromX, fromY, 0, -6.5, 6, 5, -6, 5, i % 2 === 0 ? 0x4ade80 : 0x16a34a, 1)
        : scene.add.circle(fromX, fromY, 3.6 + (i % 2) * 1.3, i % 2 === 0 ? 0xf3d092 : 0xd99b52, 1)
    )
    if (part.setStrokeStyle) {
      part.setStrokeStyle(1.4, isLeaf ? 0x14532d : 0x5c3a1a, 0.92)
    }
    part.setDepth(14)

    scene.tweens.chain({
      targets: part,
      tweens: [
        {
          x: fromX + Math.cos(a) * r,
          y: fromY + Math.sin(a) * r,
          rotation: isLeaf ? (i % 2 === 0 ? 2.6 : -2.6) : 0,
          duration: 260,
          ease: 'Cubic.easeOut',
        },
        { alpha: 0, scale: 0.45, duration: 240, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(part),
    })
  }

  if (level >= 3) {
    // Pássaro da Tempestade: nuvens na boca do cone e raios contrastantes
    const mouthR = coneLen * 0.78
    for (let i = 0; i < 3; i += 1) {
      const ca = angle + (i - 1) * halfSpread * 0.75
      const cloud = scene.trackTransient(
        scene.add.circle(
          fromX + Math.cos(ca) * mouthR * 0.55,
          fromY + Math.sin(ca) * mouthR * 0.55,
          i === 1 ? 18 : 13,
          i === 1 ? 0x475569 : 0xe2e8f0,
          0.92
        )
      )
      cloud.setStrokeStyle(2.5, 0x0f172a, 0.92)
      cloud.setDepth(14)
      cloud.setScale(0.4)
      scene.tweens.chain({
        targets: cloud,
        tweens: [
          { x: fromX + Math.cos(ca) * mouthR * 0.95, y: fromY + Math.sin(ca) * mouthR * 0.95, scale: 1.05, duration: 140, ease: 'Cubic.easeOut' },
          { alpha: 0, scale: 1.15, delay: 180, duration: 230, ease: 'Quad.easeIn' },
        ],
        onComplete: () => scene.destroyTransient(cloud),
      })
    }

    for (let i = 0; i < 2; i += 1) {
      const side = i === 0 ? -1 : 1
      const ba = angle + side * halfSpread * 0.45
      const br = coneLen * 0.66
      const bolt = createTrackedGraphics(scene, fromX + Math.cos(ba) * br, fromY + Math.sin(ba) * br, 15)
      bolt.lineStyle(6, 0x1e293b, 0.92)
      bolt.beginPath()
      bolt.moveTo(0, -18)
      bolt.lineTo(side * 11, -2)
      bolt.lineTo(side * -5, 2)
      bolt.lineTo(side * 9, 22)
      bolt.strokePath()

      bolt.lineStyle(4, 0xfde047, 1)
      bolt.beginPath()
      bolt.moveTo(0, -18)
      bolt.lineTo(side * 11, -2)
      bolt.lineTo(side * -5, 2)
      bolt.lineTo(side * 9, 22)
      bolt.strokePath()

      bolt.lineStyle(1.8, 0xffffff, 1)
      bolt.beginPath()
      bolt.moveTo(0, -15)
      bolt.lineTo(side * 9, -2)
      bolt.lineTo(side * -3, 2)
      bolt.lineTo(side * 7, 19)
      bolt.strokePath()

      scene.tweens.add({
        targets: bolt,
        alpha: 0,
        delay: 160 + i * 40,
        duration: 180,
        ease: 'Quad.easeIn',
        onComplete: () => scene.destroyTransient(bolt),
      })
    }
  }
}

export function spawnAoeEffect(
  scene,
  { special, attackerKind, abilityVfx, targets, level = 1, tier = 1, fromX, fromY, cx, cy, targetRadius }
) {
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

  spawnGaivotaCone(scene, {
    level,
    tier,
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

  const flash = scene.trackTransient(scene.add.circle(x, y, r, 0xffffff, 0.58))
  flash.setStrokeStyle(2.5, 0x1e1b18, 0.55)
  flash.setDepth(13)
  scene.tweens.add({
    targets: flash,
    alpha: 0,
    scale: 1.18,
    duration: 120,
    onComplete: () => scene.destroyTransient(flash),
  })

  if ((targetEntry.data?.armor || 0) > 0) {
    const shield = scene.trackTransient(scene.add.circle(x, y, r * 1.12, 0xfbbf24, 0.14))
    shield.setStrokeStyle(3.5, 0xfbbf24, 0.98)
    shield.setDepth(13)
    scene.tweens.add({
      targets: shield,
      scale: 1.28,
      alpha: 0,
      duration: 175,
      onComplete: () => scene.destroyTransient(shield),
    })
  }
}

export function spawnDeathEffect(scene, { x, y, displaySize = 90, isBoss = false }) {
  const scale = isBoss ? 1.45 : Math.max(0.85, displaySize / 90)
  const puffCount = Math.min(isBoss ? 8 : 5, getParticleBudget(scene))
  for (let i = 0; i < puffCount; i += 1) {
    const a = (i / Math.max(1, puffCount)) * TAU + 0.2
    const dist = (14 + (i % 2) * 10) * scale
    const puff = trackParticle(
      scene,
      scene.add.circle(x, y, (10 + (i % 2) * 4) * scale, i % 2 === 0 ? 0xf5e6cc : 0xdec49b, 0.92)
    )
    puff.setStrokeStyle(1.6, 0x78624a, 0.85)
    puff.setDepth(14)
    puff.setScale(0.45)

    scene.tweens.chain({
      targets: puff,
      tweens: [
        { x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist - 6, scale: 1.1, duration: 140, ease: 'Cubic.easeOut' },
        { alpha: 0, scale: 1.25, delay: 100, duration: 160, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(puff),
    })
  }

  const starCount = Math.min(isBoss ? 8 : 6, getParticleBudget(scene))
  const starColors = [0xfde047, 0xfbbf24, 0xffffff]
  for (let i = 0; i < starCount; i += 1) {
    const a = -Math.PI + (i / Math.max(1, starCount - 1)) * Math.PI * 1.4 - Math.PI * 0.2
    const dist = (28 + (i % 3) * 11) * scale
    const star = trackParticle(
      scene,
      scene.add.star(x, y, 5, 3.5 * scale, 8 * scale, starColors[i % starColors.length], 1)
    )
    star.setStrokeStyle(1.5, 0x78350f, 0.95)
    star.setDepth(15)

    scene.tweens.chain({
      targets: star,
      tweens: [
        { x: x + Math.cos(a) * dist, y: y + Math.sin(a) * dist - 14 * scale, rotation: (i % 2 === 0 ? 1 : -1) * 2.1, duration: 200, ease: 'Cubic.easeOut' },
        { alpha: 0, scale: 0.4, delay: 70, duration: 130, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(star),
    })
  }
}

export function spawnMergeEffect(scene, { x, y, tier = 2, isSpeciesEvolution = false }) {
  const scale = isSpeciesEvolution ? 1.45 : 1.0 + Math.max(0, tier - 2) * 0.08

  const flash = scene.trackTransient(scene.add.circle(x, y, 36 * scale, isSpeciesEvolution ? 0xfef08a : 0xfffbeb, 0.88))
  flash.setStrokeStyle(3, 0xb45309, 0.85)
  flash.setDepth(15)
  flash.setScale(0.25)
  scene.tweens.chain({
    targets: flash,
    tweens: [
      { scale: 1.05, duration: 130, ease: 'Cubic.easeOut' },
      { alpha: 0, scale: 1.2, delay: 160, duration: 290, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(flash),
  })

  const ring = scene.trackTransient(scene.add.circle(x, y, 52 * scale, 0xfacc15, 0.18))
  ring.setStrokeStyle(4.5, 0xfacc15, 0.98)
  ring.setDepth(15)
  ring.setScale(0.25)
  scene.tweens.chain({
    targets: ring,
    tweens: [
      { scale: 1.0, duration: 160, ease: 'Cubic.easeOut' },
      { alpha: 0, scale: 1.22, delay: 180, duration: 260, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(ring),
  })

  if (isSpeciesEvolution) {
    const evoRing = scene.trackTransient(scene.add.circle(x, y, 66 * scale, 0x38bdf8, 0.12))
    evoRing.setStrokeStyle(4, 0x38bdf8, 0.98)
    evoRing.setDepth(15)
    evoRing.setScale(0.2)
    scene.tweens.chain({
      targets: evoRing,
      tweens: [
        { scale: 1.05, duration: 190, ease: 'Cubic.easeOut' },
        { alpha: 0, scale: 1.28, delay: 170, duration: 240, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(evoRing),
    })
  }

  const starCount = Math.min(isSpeciesEvolution ? 11 : 6, getParticleBudget(scene))
  const colors = isSpeciesEvolution ? [0xfde047, 0x38bdf8, 0xffffff] : [0xfde047, 0xfbbf24, 0xffffff]
  for (let i = 0; i < starCount; i += 1) {
    const spreadX = ((i / Math.max(1, starCount - 1)) - 0.5) * 90 * scale
    const rise = (60 + (i % 3) * 20) * scale
    const star = trackParticle(
      scene,
      scene.add.star(x + spreadX * 0.25, y, 5, (isSpeciesEvolution ? 5 : 4) * scale, (isSpeciesEvolution ? 11 : 8.5) * scale, colors[i % colors.length], 1)
    )
    star.setStrokeStyle(1.8, 0x78350f, 0.95)
    star.setDepth(16)

    scene.tweens.chain({
      targets: star,
      tweens: [
        { x: x + spreadX, y: y - rise, rotation: (i % 2 === 0 ? 1 : -1) * 2.8, duration: 320, ease: 'Cubic.easeOut' },
        { y: y - rise - 18, alpha: 0, scale: 0.4, delay: 80, duration: 200, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(star),
    })
  }
}

export function spawnCastleHitEffect(
  scene,
  { x, y, width = 204, height = 128, side = 'center', intensity = 'medium' }
) {
  const originX = side === 'left' ? x - width * 0.3 : side === 'right' ? x + width * 0.3 : x
  const originY = y - height * 0.15

  const wantedSand = intensity === 'heavy' ? 16 : intensity === 'medium' ? 11 : 5
  const sandCount = Math.min(wantedSand, getParticleBudget(scene))
  for (let i = 0; i < sandCount; i += 1) {
    const startX =
      intensity === 'heavy'
        ? x + ((i % 3) - 1) * width * 0.28
        : originX + ((i % 3) - 1) * 10
    const vx = ((i / Math.max(1, sandCount - 1)) - 0.5) * (intensity === 'heavy' ? 140 : 88)
    const peakLift = intensity === 'heavy' ? 42 + (i % 3) * 14 : 26 + (i % 3) * 10
    const sand = trackParticle(
      scene,
      scene.add.circle(startX, originY, 4.2 + (i % 3) * 1.4, i % 3 === 0 ? 0xf5dfb8 : i % 2 === 0 ? 0xe6be8a : 0xc9965b, 1)
    )
    sand.setStrokeStyle(1.6, 0x5c3a1a, 0.95)
    sand.setDepth(14)

    scene.tweens.chain({
      targets: sand,
      tweens: [
        { x: startX + vx * 0.55, y: originY - peakLift, duration: 160, ease: 'Cubic.easeOut' },
        { x: startX + vx, y: originY + 26, alpha: 0, scale: 0.45, duration: 260, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(sand),
    })
  }

  if (intensity === 'medium' || intensity === 'heavy') {
    const puffCount = Math.min(intensity === 'heavy' ? 5 : 3, getParticleBudget(scene))
    for (let i = 0; i < puffCount; i += 1) {
      const px = x + (i - (puffCount - 1) / 2) * (width * 0.2)
      const puff = trackParticle(scene, scene.add.circle(px, y, 16, 0xdec49b, 0.85))
      puff.setStrokeStyle(1.5, 0x78624a, 0.8)
      puff.setDepth(14)
      puff.setScale(0.45)
      scene.tweens.chain({
        targets: puff,
        tweens: [
          { y: y - 16, scale: 1.15, duration: 170, ease: 'Cubic.easeOut' },
          { y: y - 28, alpha: 0, scale: 1.3, delay: 90, duration: 220, ease: 'Quad.easeIn' },
        ],
        onComplete: () => scene.destroyTransient(puff),
      })
    }
  }
}

export function spawnVictoryConfetti(scene, { width = 720, height = 1280 } = {}) {
  ensureShellConfettiTextures(scene)
  const count = Math.min(26, getParticleBudget(scene))
  for (let i = 0; i < count; i += 1) {
    const texKey = `vfx_shell_${i % SHELL_CONFETTI_COLORS.length}`
    if (!scene.textures.exists(texKey)) continue
    const startX = 36 + ((i * 73) % Math.max(80, width - 72))
    const startY = -20 + (i % 5) * 26
    const drift = ((i % 2 === 0 ? 1 : -1) * (24 + (i % 4) * 14))
    const drop = Math.min(height * 0.45, 280 + (i % 5) * 50)
    const spin = (i % 2 === 0 ? 1 : -1) * (180 + (i % 4) * 45)
    const delayMs = (i % 6) * 35

    const shell = trackParticle(scene, scene.add.image(startX, startY, texKey))
    shell.setDepth(20)
    shell.setScale(0.85 + (i % 4) * 0.14)
    shell.setAngle((i * 37) % 360)

    scene.tweens.chain({
      targets: shell,
      delay: delayMs,
      tweens: [
        { x: startX + drift * 0.65, y: startY + drop * 0.68, angle: shell.angle + spin * 0.68, duration: 820, ease: 'Quad.easeInOut' },
        { x: startX + drift, y: startY + drop, angle: shell.angle + spin, alpha: 0, duration: 380, ease: 'Quad.easeIn' },
      ],
      onComplete: () => scene.destroyTransient(shell),
    })
  }
}

export function spawnDamageNumber(scene, { x, y, amount, targetTeam = 'enemy', isBoss = false, offsetX = 0 }) {
  const isAllyHit = targetTeam === 'ally'
  const label = isAllyHit ? `-${amount}` : `${amount}`
  const style = isAllyHit
    ? { fontSize: '19px', color: '#ff6b6b', stroke: '#3b0a0a', strokeThickness: 5 }
    : isBoss
      ? { fontSize: '28px', color: '#fde047', stroke: '#451a03', strokeThickness: 6 }
      : { fontSize: '20px', color: '#fff7cc', stroke: '#1e1b18', strokeThickness: 5 }

  const text = scene.trackTransient(
    scene.add.text(x + offsetX, y, label, {
      ...style,
      fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, sans-serif',
      fontStyle: 'bold',
    })
  )
  text.setOrigin(0.5)
  text.setDepth(18)
  text.setScale(0.7)

  scene.tweens.chain({
    targets: text,
    tweens: [
      { y: y - 12, scale: isBoss ? 1.22 : 1.08, duration: 100, ease: 'Back.easeOut' },
      { y: y - 40, scale: 1.0, duration: 260, ease: 'Quad.easeOut' },
      { y: y - 54, alpha: 0, duration: 240, ease: 'Quad.easeIn' },
    ],
    onComplete: () => scene.destroyTransient(text),
  })
}
