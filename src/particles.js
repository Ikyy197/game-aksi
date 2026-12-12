// Procedural neon particles, afterimages, lightning arcs, floating damage text & screen juice

export class ParticleSystem {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.arcs = [];
    this.afterimages = [];
    this.texts = [];
    this.shakeTimer = 0;
    this.shakePower = 0;
    this.hitStopTimer = 0;
  }

  reset() {
    this.particles.length = 0;
    this.rings.length = 0;
    this.arcs.length = 0;
    this.afterimages.length = 0;
    this.texts.length = 0;
    this.shakeTimer = 0;
    this.shakePower = 0;
    this.hitStopTimer = 0;
  }

  triggerShake(power = 6, duration = 0.16) {
    if (power >= this.shakePower || this.shakeTimer <= 0) {
      this.shakePower = power;
      this.shakeTimer = Math.max(this.shakeTimer, duration);
    }
  }

  triggerHitStop(duration = 0.035) {
    this.hitStopTimer = Math.max(this.hitStopTimer, duration);
  }

  spawnBurst(x, y, color = '#00f0ff', count = 10, speed = 150, size = 3, life = 0.35) {
    if (this.particles.length > 420) return;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.85);
      this.particles.push({
        x, y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        size: size * (0.7 + Math.random() * 0.6),
        color,
        life,
        maxLife: life,
      });
    }
  }

  spawnRing(x, y, color = '#00f0ff', maxRadius = 80, life = 0.28, lineWidth = 3) {
    if (this.rings.length > 50) return;
    this.rings.push({ x, y, color, maxRadius, life, maxLife: life, lineWidth });
  }

  spawnLightningArc(points, color = '#7de8ff', life = 0.16) {
    if (points.length < 2) return;
    this.arcs.push({ points, color, life, maxLife: life });
  }

  spawnAfterimage(x, y, radius, color, angle) {
    this.afterimages.push({ x, y, radius, color, angle, life: 0.22, maxLife: 0.22 });
  }

  spawnFloatingText(x, y, text, color = '#ffffff', isCrit = false, isHeal = false) {
    if (this.texts.length > 140) this.texts.shift();
    this.texts.push({
      x: x + (Math.random() - 0.5) * 16,
      y: y - 10,
      vy: isCrit ? -68 : -48,
      text: isCrit ? `${text}!` : `${text}`,
      color: isHeal ? '#39ff9e' : isCrit ? '#ffd147' : color,
      scale: isCrit ? 1.28 : isHeal ? 1.05 : 0.92,
      life: isCrit ? 0.72 : 0.55,
      maxLife: isCrit ? 0.72 : 0.55,
      isCrit,
    });
  }

  update(dt) {
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
      if (this.shakeTimer <= 0) this.shakePower = 0;
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.92;
      p.vy *= 0.92;
      p.life -= dt;
      if (p.life <= 0) this.particles.splice(i, 1);
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life -= dt;
      if (this.rings[i].life <= 0) this.rings.splice(i, 1);
    }

    for (let i = this.arcs.length - 1; i >= 0; i--) {
      this.arcs[i].life -= dt;
      if (this.arcs[i].life <= 0) this.arcs.splice(i, 1);
    }

    for (let i = this.afterimages.length - 1; i >= 0; i--) {
      this.afterimages[i].life -= dt;
      if (this.afterimages[i].life <= 0) this.afterimages.splice(i, 1);
    }

    for (let i = this.texts.length - 1; i >= 0; i--) {
      const t = this.texts[i];
      t.y += t.vy * dt;
      t.vy *= 0.94;
      t.life -= dt;
      if (t.life <= 0) this.texts.splice(i, 1);
    }
  }

  getShakeOffset() {
    if (this.shakeTimer <= 0) return { x: 0, y: 0 };
    const mag = this.shakePower * (this.shakeTimer > 0.05 ? 1 : 0.5);
    return {
      x: (Math.random() * 2 - 1) * mag,
      y: (Math.random() * 2 - 1) * mag,
    };
  }

  render(ctx, camX, camY, viewW, viewH) {
    // Afterimages
    for (const a of this.afterimages) {
      const sx = a.x - camX;
      const sy = a.y - camY;
      ctx.save();
      ctx.globalAlpha = (a.life / a.maxLife) * 0.45;
      ctx.translate(sx, sy);
      ctx.rotate(a.angle);
      ctx.fillStyle = a.color;
      ctx.beginPath();
      ctx.arc(0, 0, a.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Shockwave rings
    for (const r of this.rings) {
      const progress = 1 - r.life / r.maxLife;
      const rad = Math.max(2, r.maxRadius * progress);
      ctx.save();
      ctx.globalAlpha = 1 - progress;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = r.lineWidth;
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(r.x - camX, r.y - camY, rad, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Sparks
    for (const p of this.particles) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      if (sx < -30 || sy < -30 || sx > viewW + 30 || sy > viewH + 30) continue;
      ctx.save();
      ctx.globalAlpha = p.life / p.maxLife;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(sx, sy, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Lightning arcs
    for (const arc of this.arcs) {
      ctx.save();
      ctx.globalAlpha = arc.life / arc.maxLife;
      ctx.strokeStyle = arc.color;
      ctx.lineWidth = 2.6;
      ctx.shadowColor = arc.color;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      arc.points.forEach((pt, idx) => {
        const sx = pt.x - camX;
        const sy = pt.y - camY;
        if (idx === 0) ctx.moveTo(sx, sy);
        else {
          const prev = arc.points[idx - 1];
          const midX = (prev.x + pt.x) * 0.5 - camX + (Math.random() - 0.5) * 18;
          const midY = (prev.y + pt.y) * 0.5 - camY + (Math.random() - 0.5) * 18;
          ctx.lineTo(midX, midY);
          ctx.lineTo(sx, sy);
        }
      });
      ctx.stroke();
      ctx.restore();
    }

    // Floating damage numbers
    ctx.save();
    ctx.textAlign = 'center';
    for (const t of this.texts) {
      const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
      ctx.globalAlpha = alpha;
      ctx.font = `${t.isCrit ? 900 : 700} ${Math.round(14 * t.scale)}px "Segoe UI", sans-serif`;
      ctx.fillStyle = '#050814';
      ctx.fillText(t.text, t.x - camX + 1.5, t.y - camY + 1.5);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x - camX, t.y - camY);
    }
    ctx.restore();
  }
}
