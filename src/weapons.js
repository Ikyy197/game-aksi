// Logika 6 senjata aktif (Lv 1-5), 6 evolusi Tier-6, fisika proyektil, aura, petir berantai & tabrakan

import { WEAPONS } from './config.js';
import { audio } from './audio.js';
import { recordWeaponDamage } from './state.js';

export class WeaponSystem {
  constructor() {
    this.projectiles = [];
    this.bladeAngle = 0;
    this.novaPulse = 0;
  }

  reset() {
    this.projectiles.length = 0;
    this.bladeAngle = 0;
    this.novaPulse = 0;
  }

  // Mengambil statistik senjata sesuai level atau versi evolusi Tier-6
  getSpec(weaponState) {
    const def = WEAPONS[weaponState.id];
    return weaponState.evolved ? def.evoStats : def.levels[weaponState.level - 1];
  }

  // Mencari musuh terdekat dari titik (x, y) dalam jarak maksimum tertentu
  findNearestEnemy(x, y, enemies, maxDist = 900, excludeSet = null) {
    let best = null;
    let bestD2 = maxDist * maxDist;
    for (const e of enemies) {
      if (e.dead || (excludeSet && excludeSet.has(e))) continue;
      const dx = e.x - x;
      const dy = e.y - y;
      const d2 = dx * dx + dy * dy;
      if (d2 < bestD2) {
        bestD2 = d2;
        best = e;
      }
    }
    return best;
  }

  // Menghitung damage akhir dengan peluang kritikal
  rollDamage(baseDmg, run, extraCrit = 0) {
    const isCrit = Math.random() < Math.min(0.95, run.stats.critChance + extraCrit);
    const mult = isCrit ? run.stats.critMult : 1;
    return { dmg: Math.max(1, Math.round(baseDmg * run.stats.might * mult)), isCrit };
  }

  // Menerapkan damage ke musuh termasuk cek perisai depan Shield-Bearer
  hitEnemy(enemy, rawDmg, weaponId, isCrit, dirX, dirY, isAoE, pierce, run, particles, onKill) {
    if (enemy.dead) return;
    let dmg = rawDmg;
    let blocked = false;
    if (enemy.type === 'shield_bearer' && !isAoE && pierce <= 2) {
      const dot = dirX * enemy.facingX + dirY * enemy.facingY;
      if (dot < -0.25) {
        dmg = Math.max(1, Math.round(dmg * 0.25));
        blocked = true;
      }
    }

    enemy.hp -= dmg;
    enemy.hitFlash = 0.1;
    recordWeaponDamage(run, weaponId, dmg);

    if (!blocked && enemy.kbRes < 1) {
      const push = (1 - enemy.kbRes) * 85;
      enemy.vx += dirX * push;
      enemy.vy += dirY * push;
    }

    particles.spawnFloatingText(
      enemy.x,
      enemy.y - enemy.radius,
      blocked ? `${dmg}🛡` : dmg,
      blocked ? '#66aaff' : '#e6f2ff',
      isCrit && !blocked
    );

    if (enemy.hp <= 0 && !enemy.dead) {
      enemy.dead = true;
      onKill(enemy);
    }
  }

  // Update seluruh senjata aktif, orbit bilah, proyektil & deteksi tabrakan
  update(dt, player, run, enemies, beacons, particles, callbacks) {
    this.novaPulse += dt * 4;
    const bladeWpn = run.weapons.find((w) => w.id === 'plasma_blades');
    if (bladeWpn) {
      const spec = this.getSpec(bladeWpn);
      this.bladeAngle += spec.spin * dt;
      this.updateBlades(dt, bladeWpn, spec, player, run, enemies, beacons, particles, callbacks);
    }

    for (const w of run.weapons) {
      if (w.id === 'plasma_blades') continue;
      w.cdTimer -= dt;
      if (w.cdTimer > 0) continue;

      const spec = this.getSpec(w);
      w.cdTimer = spec.cd * run.stats.cooldownMult;

      if (w.id === 'pulse_blaster') this.firePulse(w, spec, player, enemies);
      else if (w.id === 'chain_lightning') this.fireLightning(w, spec, player, run, enemies, particles, callbacks);
      else if (w.id === 'thermal_nova') this.fireThermalNova(w, spec, player, run, enemies, beacons, particles, callbacks);
      else if (w.id === 'micro_missiles') this.fireMissiles(w, spec, player, enemies);
      else if (w.id === 'cyber_kunai') this.fireKunai(w, spec, player);
    }

    this.updateProjectiles(dt, run, enemies, beacons, particles, callbacks);
  }

  // Tembakan otomatis Pulse Blaster ke musuh terdekat
  firePulse(w, spec, player, enemies) {
    const target = this.findNearestEnemy(player.x, player.y, enemies, 750);
    const baseAng = target ? Math.atan2(target.y - player.y, target.x - player.x) : player.angle;
    const color = w.evolved ? '#ffd147' : WEAPONS.pulse_blaster.color;
    audio.playWeapon('pulse_blaster', w.evolved);

    for (let i = 0; i < spec.count; i++) {
      const offset = (i - (spec.count - 1) / 2) * 0.1;
      const ang = baseAng + offset;
      this.projectiles.push({
        kind: 'pulse', weaponId: w.id, evolved: w.evolved,
        x: player.x, y: player.y,
        vx: Math.cos(ang) * spec.speed, vy: Math.sin(ang) * spec.speed,
        radius: w.evolved ? 7 : 5, dmg: spec.dmg, critBonus: 0,
        pierce: spec.pierce, life: 1.4, color, hitSet: new Set(),
      });
    }
  }

  // Update bilah berputar Orbiting Plasma Blades & deteksi iris musuh
  updateBlades(dt, w, spec, player, run, enemies, beacons, particles, cb) {
    const orbitR = spec.radius * run.stats.areaMult;
    for (const e of enemies) {
      if (e.bladeCd > 0) e.bladeCd = Math.max(0, e.bladeCd - dt);
    }
    for (let i = 0; i < spec.count; i++) {
      const ang = this.bladeAngle + (i * Math.PI * 2) / spec.count;
      const bx = player.x + Math.cos(ang) * orbitR;
      const by = player.y + Math.sin(ang) * orbitR;
      const bladeR = w.evolved ? 18 : 13;

      for (const e of enemies) {
        if (e.dead || e.bladeCd > 0) continue;
        if (Math.hypot(e.x - bx, e.y - by) <= e.radius + bladeR) {
          e.bladeCd = w.evolved ? 0.22 : 0.34;
          const { dmg, isCrit } = this.rollDamage(spec.dmg, run);
          const dx = e.x - player.x;
          const dy = e.y - player.y;
          const len = Math.hypot(dx, dy) || 1;
          this.hitEnemy(e, dmg, w.id, isCrit, dx / len, dy / len, true, 9, run, particles, cb.onEnemyKill);
          particles.spawnBurst(bx, by, w.evolved ? '#ffd147' : '#39ff9e', 4, 90, 2.2, 0.18);
          audio.playWeapon('plasma_blades', w.evolved);
        }
      }

      for (const b of beacons) {
        if (b.dead) continue;
        if (Math.hypot(b.x - bx, b.y - by) <= b.radius + bladeR) cb.onHitBeacon(b, spec.dmg * 0.6);
      }
    }
  }

  // Sambaran petir berantai Chain Lightning
  fireLightning(w, spec, player, run, enemies, particles, cb) {
    const range = spec.range * run.stats.areaMult;
    const visited = new Set();
    let curX = player.x;
    let curY = player.y;
    const arcPoints = [{ x: curX, y: curY }];

    for (let i = 0; i < spec.bounces; i++) {
      const next = this.findNearestEnemy(curX, curY, enemies, i === 0 ? range : range * 0.72, visited);
      if (!next) break;
      visited.add(next);
      arcPoints.push({ x: next.x, y: next.y });
      const { dmg, isCrit } = this.rollDamage(spec.dmg, run);
      this.hitEnemy(next, dmg, w.id, isCrit, 0, 0, true, 9, run, particles, cb.onEnemyKill);
      particles.spawnBurst(next.x, next.y, w.evolved ? '#ffd147' : '#7de8ff', 5, 110, 2.5, 0.2);
      curX = next.x;
      curY = next.y;
    }

    if (arcPoints.length > 1) {
      particles.spawnLightningArc(arcPoints, w.evolved ? '#ffd147' : '#7de8ff', 0.18);
      audio.playWeapon('chain_lightning', w.evolved);
    }
  }

  // Aura panas Thermal Nova yang membakar dan memperlambat musuh sekitar
  fireThermalNova(w, spec, player, run, enemies, beacons, particles, cb) {
    const rad = spec.radius * run.stats.areaMult;
    let hitAny = false;
    for (const e of enemies) {
      if (e.dead) continue;
      if (Math.hypot(e.x - player.x, e.y - player.y) <= rad + e.radius) {
        hitAny = true;
        e.slowTimer = 0.65;
        e.slowFactor = 1 - spec.slow;
        const { dmg, isCrit } = this.rollDamage(spec.dmg, run);
        this.hitEnemy(e, dmg, w.id, isCrit, 0, 0, true, 9, run, particles, cb.onEnemyKill);
      }
    }
    for (const b of beacons) {
      if (!b.dead && Math.hypot(b.x - player.x, b.y - player.y) <= rad + b.radius) {
        cb.onHitBeacon(b, spec.dmg);
      }
    }
    if (hitAny) audio.playWeapon('thermal_nova', w.evolved);
  }

  // Peluncuran Homing Micro-Missiles yang meledak dalam area
  fireMissiles(w, spec, player, enemies) {
    audio.playWeapon('micro_missiles', w.evolved);
    for (let i = 0; i < spec.count; i++) {
      const ang = player.angle + (i - (spec.count - 1) / 2) * 0.45 + (Math.random() - 0.5) * 0.2;
      const target = enemies.length ? enemies[Math.floor(Math.random() * enemies.length)] : null;
      this.projectiles.push({
        kind: 'missile', weaponId: w.id, evolved: w.evolved,
        x: player.x, y: player.y,
        vx: Math.cos(ang) * spec.speed, vy: Math.sin(ang) * spec.speed,
        speed: spec.speed, blast: spec.blast, target,
        radius: 6, dmg: spec.dmg, critBonus: 0, pierce: 1,
        life: 2.2, color: w.evolved ? '#ff4455' : '#ffd147', hitSet: new Set(),
      });
    }
  }

  // Lemparan Cyber Kunai berkecepatan tinggi dengan bonus kritikal
  fireKunai(w, spec, player) {
    const baseAng = player.angle;
    audio.playWeapon('cyber_kunai', w.evolved);
    for (let i = 0; i < spec.count; i++) {
      const ang = baseAng + (i - (spec.count - 1) / 2) * 0.14;
      const spd = w.evolved ? 820 : 680;
      this.projectiles.push({
        kind: 'kunai', weaponId: w.id, evolved: w.evolved,
        x: player.x, y: player.y,
        vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd,
        radius: 6, dmg: spec.dmg, critBonus: spec.critBonus,
        pierce: spec.pierce, life: 1.1,
        color: w.evolved ? '#ffd147' : '#ff2a85', hitSet: new Set(),
      });
    }
  }

  // Memperbarui posisi proyektil dan mengecek tabrakan dengan musuh / beacon
  updateProjectiles(dt, run, enemies, beacons, particles, cb) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life -= dt;
      if (p.life <= 0) {
        if (p.kind === 'missile') this.detonateMissile(p, run, enemies, beacons, particles, cb);
        this.projectiles.splice(i, 1);
        continue;
      }

      if (p.kind === 'missile') {
        if (!p.target || p.target.dead) p.target = this.findNearestEnemy(p.x, p.y, enemies, 650);
        if (p.target) {
          const desired = Math.atan2(p.target.y - p.y, p.target.x - p.x);
          const cur = Math.atan2(p.vy, p.vx);
          let diff = desired - cur;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const nextAng = cur + Math.max(-5.5 * dt, Math.min(5.5 * dt, diff));
          p.vx = Math.cos(nextAng) * p.speed;
          p.vy = Math.sin(nextAng) * p.speed;
        }
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;

      let removed = false;
      const spd = Math.hypot(p.vx, p.vy) || 1;
      const dirX = p.vx / spd;
      const dirY = p.vy / spd;

      for (const e of enemies) {
        if (e.dead || p.hitSet.has(e)) continue;
        if (Math.hypot(e.x - p.x, e.y - p.y) <= e.radius + p.radius) {
          if (p.kind === 'missile') {
            this.detonateMissile(p, run, enemies, beacons, particles, cb);
            this.projectiles.splice(i, 1);
            removed = true;
            break;
          }
          p.hitSet.add(e);
          const { dmg, isCrit } = this.rollDamage(p.dmg, run, p.critBonus);
          this.hitEnemy(e, dmg, p.weaponId, isCrit, dirX, dirY, false, p.pierce, run, particles, cb.onEnemyKill);
          particles.spawnBurst(p.x, p.y, p.color, 4, 100, 2.2, 0.16);
          p.pierce -= 1;
          if (p.pierce <= 0) {
            this.projectiles.splice(i, 1);
            removed = true;
            break;
          }
        }
      }

      if (removed) continue;
      for (const b of beacons) {
        if (!b.dead && Math.hypot(b.x - p.x, b.y - p.y) <= b.radius + p.radius) {
          cb.onHitBeacon(b, p.dmg);
          if (p.kind === 'missile') this.detonateMissile(p, run, enemies, beacons, particles, cb);
          this.projectiles.splice(i, 1);
          break;
        }
      }
    }
  }

  // Ledakan area misil saat menyentuh target atau habis masa aktif
  detonateMissile(p, run, enemies, beacons, particles, cb) {
    const blastR = p.blast * run.stats.areaMult;
    audio.playExplosion();
    particles.spawnRing(p.x, p.y, p.color, blastR, 0.24, 3);
    particles.spawnBurst(p.x, p.y, p.color, 12, 180, 3.2, 0.3);
    particles.triggerShake(4, 0.1);

    for (const e of enemies) {
      if (e.dead) continue;
      const d = Math.hypot(e.x - p.x, e.y - p.y);
      if (d <= blastR + e.radius) {
        const { dmg, isCrit } = this.rollDamage(p.dmg, run);
        this.hitEnemy(e, dmg, p.weaponId, isCrit, 0, 0, true, 9, run, particles, cb.onEnemyKill);
      }
    }
    for (const b of beacons) {
      if (!b.dead && Math.hypot(b.x - p.x, b.y - p.y) <= blastR + b.radius) cb.onHitBeacon(b, p.dmg);
    }
  }

  // Menggambar aura Thermal Nova, Orbiting Plasma Blades & seluruh proyektil
  render(ctx, player, run, camX, camY, viewW, viewH) {
    const px = player.x - camX;
    const py = player.y - camY;

    // Aura Thermal Nova
    const nova = run.weapons.find((w) => w.id === 'thermal_nova');
    if (nova) {
      const spec = this.getSpec(nova);
      const rad = spec.radius * run.stats.areaMult;
      const pulse = 0.22 + Math.sin(this.novaPulse) * 0.06;
      ctx.save();
      ctx.fillStyle = nova.evolved ? `rgba(255, 180, 40, ${pulse * 0.55})` : `rgba(255, 110, 40, ${pulse * 0.45})`;
      ctx.strokeStyle = nova.evolved ? '#ffd147' : '#ff6b3d';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = ctx.strokeStyle;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Bilah berputar Orbiting Plasma Blades
    const blade = run.weapons.find((w) => w.id === 'plasma_blades');
    if (blade) {
      const spec = this.getSpec(blade);
      const orbitR = spec.radius * run.stats.areaMult;
      const color = blade.evolved ? '#ffd147' : '#39ff9e';
      for (let i = 0; i < spec.count; i++) {
        const ang = this.bladeAngle + (i * Math.PI * 2) / spec.count;
        const bx = px + Math.cos(ang) * orbitR;
        const by = py + Math.sin(ang) * orbitR;
        ctx.save();
        ctx.translate(bx, by);
        ctx.rotate(ang + this.bladeAngle * 2);
        ctx.fillStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.moveTo(14, 0);
        ctx.lineTo(-8, -7);
        ctx.lineTo(-4, 0);
        ctx.lineTo(-8, 7);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Proyektil (Pulse, Kunai, Missile)
    for (const p of this.projectiles) {
      const sx = p.x - camX;
      const sy = p.y - camY;
      if (sx < -40 || sy < -40 || sx > viewW + 40 || sy > viewH + 40) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.atan2(p.vy, p.vx));
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      if (p.kind === 'kunai') {
        ctx.beginPath();
        ctx.moveTo(12, 0);
        ctx.lineTo(-7, -4);
        ctx.lineTo(-7, 4);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'missile') {
        ctx.fillRect(-8, -3, 14, 6);
        ctx.fillStyle = '#fff';
        ctx.fillRect(3, -2, 4, 4);
      } else {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.radius * 1.9, p.radius * 0.75, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
