// Wave Director (0-10 menit), 6 perilaku AI musuh, Mini-Boss, Final Overlord & Supply Beacon

import { ENEMIES, STAGES, MINI_BOSS_INTERVAL, RUN_DURATION_SEC } from './config.js';
import { audio } from './audio.js';
import { damagePlayer } from './player.js';

export class EnemySystem {
  constructor() {
    this.enemies = [];
    this.bullets = [];
    this.beacons = [];
    this.spawnTimer = 0.5;
    this.beaconTimer = 6;
    this.activeBoss = null;
  }

  reset() {
    this.enemies.length = 0;
    this.bullets.length = 0;
    this.beacons.length = 0;
    this.spawnTimer = 0.5;
    this.beaconTimer = 6;
    this.activeBoss = null;
  }

  // Memilih tipe musuh sesuai kurva waktu permainan (detik)
  pickEnemyType(t) {
    const pool = ['swarmer'];
    if (t >= 35) pool.push('brute');
    if (t >= 75) pool.push('spitter');
    if (t >= 130) pool.push('charger');
    if (t >= 190) pool.push('splitter');
    if (t >= 250) pool.push('shield_bearer');
    return pool[Math.floor(Math.random() * pool.length)];
  }

  // Membuat objek musuh baru di luar tepi layar pemain
  spawnEnemy(type, x, y, timeSec, elite = false) {
    const def = ENEMIES[type];
    const scale = 1 + (timeSec / 60) * 0.24;
    const eliteMult = elite ? 2.8 : 1;
    const e = {
      type, name: def.name, color: def.color,
      x, y, vx: 0, vy: 0,
      radius: def.radius * (elite ? 1.28 : 1),
      hp: Math.round(def.hp * scale * eliteMult),
      maxHp: Math.round(def.hp * scale * eliteMult),
      speed: def.speed * (elite ? 1.12 : 1),
      dmg: Math.round(def.dmg * (1 + (timeSec / 60) * 0.08)),
      xp: def.xp * (elite ? 4 : 1),
      kbRes: def.kbRes,
      elite, isBoss: type === 'mini_boss' || type === 'overlord',
      dead: false, hitFlash: 0, bladeCd: 0,
      slowTimer: 0, slowFactor: 1,
      facingX: 1, facingY: 0,
      aiTimer: Math.random() * 1.5,
      chargeState: 'chase', chargeDirX: 0, chargeDirY: 0,
      phase: 1,
    };
    this.enemies.push(e);
    if (e.isBoss) this.activeBoss = e;
    return e;
  }

  // Mengembalikan posisi acak di luar jangkauan layar kamera
  randomEdgePos(player, viewW, viewH) {
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.max(viewW, viewH) * 0.62 + 80;
    return { x: player.x + Math.cos(ang) * dist, y: player.y + Math.sin(ang) * dist };
  }

  // Memperbarui Wave Director, AI musuh, proyektil musuh & Supply Beacon
  update(dt, player, run, particles, viewW, viewH, onBeaconBreak) {
    const stage = STAGES[run.stageId] || STAGES.neon_grid;
    const mins = run.time / 60;

    // 1. Cek jadwal Mini-Boss setiap 2 menit (2, 4, 6, 8)
    const minuteMark = Math.floor(run.time / MINI_BOSS_INTERVAL) * 2;
    if (minuteMark >= 2 && minuteMark <= 8 && !run.bossSpawnedMins.has(minuteMark)) {
      run.bossSpawnedMins.add(minuteMark);
      const pos = this.randomEdgePos(player, viewW, viewH);
      this.spawnEnemy('mini_boss', pos.x, pos.y, run.time, false);
      audio.playBossSiren();
      run.bannerText = `⚠ MINI-BOSS DETECTED (${minuteMark}:00)`;
      run.bannerTimer = 3.2;
    }

    // 2. Cek kemunculan Final Boss Omega Core Overlord di menit ke-10
    if (run.time >= RUN_DURATION_SEC && !run.overlordSpawned) {
      run.overlordSpawned = true;
      const pos = this.randomEdgePos(player, viewW, viewH);
      this.spawnEnemy('overlord', pos.x, pos.y, run.time, false);
      audio.playBossSiren();
      run.bannerText = '☠ OMEGA CORE OVERLORD HAS ARRIVED';
      run.bannerTimer = 4.0;
    }

    // 3. Wave Director spawn berkala
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < 180) {
      const interval = Math.max(0.22, (1.15 - mins * 0.085) / stage.spawnRateMult);
      this.spawnTimer = interval;
      const count = 1 + Math.floor(mins * 0.65);
      for (let i = 0; i < count; i++) {
        const pos = this.randomEdgePos(player, viewW, viewH);
        const type = this.pickEnemyType(run.time);
        const isElite = run.time > 45 && Math.random() < 0.045 * stage.eliteMult;
        this.spawnEnemy(type, pos.x, pos.y, run.time, isElite);
      }
    }

    // 4. Spawn Supply Beacon di sekitar peta
    this.beaconTimer -= dt;
    if (this.beaconTimer <= 0 && this.beacons.length < 5) {
      this.beaconTimer = 16;
      const ang = Math.random() * Math.PI * 2;
      const d = 320 + Math.random() * 280;
      this.beacons.push({
        x: player.x + Math.cos(ang) * d,
        y: player.y + Math.sin(ang) * d,
        radius: 18, hp: 35, maxHp: 35, dead: false, hitFlash: 0,
      });
    }

    // 5. Update semua musuh
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (e.dead) { this.enemies.splice(i, 1); continue; }
      this.updateSingleEnemy(e, dt, player, run, particles);
    }
    this.activeBoss = this.enemies.find((e) => e.isBoss && !e.dead) || null;

    // 6. Update proyektil musuh
    for (let i = this.bullets.length - 1; i >= 0; i--) {
      const b = this.bullets[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (b.life <= 0) { this.bullets.splice(i, 1); continue; }
      if (Math.hypot(b.x - player.x, b.y - player.y) <= b.radius + player.radius) {
        damagePlayer(b.dmg, b.x, b.y, player, run, particles);
        this.bullets.splice(i, 1);
      }
    }

    // 7. Update Supply Beacons
    for (let i = this.beacons.length - 1; i >= 0; i--) {
      const b = this.beacons[i];
      if (b.hitFlash > 0) b.hitFlash -= dt;
      if (b.dead) {
        onBeaconBreak(b);
        this.beacons.splice(i, 1);
      }
    }
  }

  // Perilaku AI individu masing-masing tipe musuh & Boss
  updateSingleEnemy(e, dt, player, run, particles) {
    if (e.hitFlash > 0) e.hitFlash = Math.max(0, e.hitFlash - dt);
    if (e.slowTimer > 0) e.slowTimer = Math.max(0, e.slowTimer - dt);
    const spdMult = e.slowTimer > 0 ? e.slowFactor : 1;

    const dx = player.x - e.x;
    const dy = player.y - e.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;

    if (e.type !== 'charger' || e.chargeState === 'chase') {
      e.facingX = nx;
      e.facingY = ny;
    }

    if (e.type === 'spitter') {
      if (dist > 260) {
        e.x += nx * e.speed * spdMult * dt;
        e.y += ny * e.speed * spdMult * dt;
      } else {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.aiTimer = 2.3;
          this.bullets.push({ x: e.x, y: e.y, vx: nx * 240, vy: ny * 240, radius: 6, dmg: e.dmg, life: 2.8, color: '#d870ff' });
        }
      }
    } else if (e.type === 'charger') {
      if (e.chargeState === 'chase') {
        e.x += nx * e.speed * spdMult * dt;
        e.y += ny * e.speed * spdMult * dt;
        if (dist < 330) {
          e.chargeState = 'aim';
          e.aiTimer = 0.8;
          e.chargeDirX = nx;
          e.chargeDirY = ny;
        }
      } else if (e.chargeState === 'aim') {
        e.aiTimer -= dt;
        if (e.aiTimer <= 0) {
          e.chargeState = 'dash';
          e.aiTimer = 0.42;
        }
      } else if (e.chargeState === 'dash') {
        e.aiTimer -= dt;
        e.x += e.chargeDirX * 480 * dt;
        e.y += e.chargeDirY * 480 * dt;
        if (e.aiTimer <= 0) { e.chargeState = 'chase'; e.aiTimer = 1.2; }
      }
    } else if (e.type === 'overlord') {
      e.phase = e.hp < e.maxHp * 0.6 ? 2 : 1;
      const moveSpd = e.speed * (e.phase === 2 ? 1.25 : 1) * spdMult;
      e.x += nx * moveSpd * dt;
      e.y += ny * moveSpd * dt;
      e.aiTimer -= dt;
      if (e.aiTimer <= 0) {
        e.aiTimer = e.phase === 2 ? 1.5 : 2.2;
        const shots = e.phase === 2 ? 14 : 9;
        const offset = run.time * 1.4;
        for (let s = 0; s < shots; s++) {
          const ang = offset + (s * Math.PI * 2) / shots;
          this.bullets.push({
            x: e.x, y: e.y, vx: Math.cos(ang) * 230, vy: Math.sin(ang) * 230,
            radius: 7, dmg: 18, life: 3.4, color: '#ffd147',
          });
        }
      }
    } else {
      e.x += nx * e.speed * spdMult * dt;
      e.y += ny * e.speed * spdMult * dt;
    }

    // Terapkan sisa dorongan knockback lalu redam
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    e.vx *= 0.84;
    e.vy *= 0.84;

    // Tabrakan badan musuh dengan pemain
    if (Math.hypot(e.x - player.x, e.y - player.y) <= e.radius + player.radius - 2) {
      damagePlayer(e.dmg, e.x, e.y, player, run, particles);
    }
  }

  // Menggambar Supply Beacons, garis laser Charger, musuh, perisai & peluru musuh
  render(ctx, camX, camY, viewW, viewH) {
    // Supply Beacons
    for (const b of this.beacons) {
      const sx = b.x - camX;
      const sy = b.y - camY;
      ctx.save();
      ctx.fillStyle = b.hitFlash > 0 ? '#fff' : '#12223d';
      ctx.strokeStyle = '#ffd147';
      ctx.lineWidth = 2.5;
      ctx.shadowColor = '#ffd147';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = (k * Math.PI) / 3;
        const px = sx + Math.cos(a) * b.radius;
        const py = sy + Math.sin(a) * b.radius;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Musuh
    for (const e of this.enemies) {
      const sx = e.x - camX;
      const sy = e.y - camY;
      if (sx < -80 || sy < -80 || sx > viewW + 80 || sy > viewH + 80) continue;

      // Garis peringatan laser merah milik Charger sebelum menerjang
      if (e.type === 'charger' && e.chargeState === 'aim') {
        ctx.save();
        ctx.strokeStyle = 'rgba(255, 30, 66, 0.78)';
        ctx.setLineDash([8, 6]);
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.moveTo(sx, sy);
        ctx.lineTo(sx + e.chargeDirX * 360, sy + e.chargeDirY * 360);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = e.hitFlash > 0 ? '#ffffff' : e.color;
      ctx.shadowColor = e.elite ? '#ffd147' : e.color;
      ctx.shadowBlur = e.isBoss ? 22 : e.elite ? 16 : 9;
      ctx.beginPath();
      ctx.arc(sx, sy, e.radius, 0, Math.PI * 2);
      ctx.fill();

      if (e.elite || e.isBoss) {
        ctx.strokeStyle = '#ffd147';
        ctx.lineWidth = e.isBoss ? 3.5 : 2.2;
        ctx.stroke();
      }

      // Perisai energi depan untuk Shield-Bearer
      if (e.type === 'shield_bearer') {
        const ang = Math.atan2(e.facingY, e.facingX);
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(sx, sy, e.radius + 5, ang - 0.95, ang + 0.95);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Peluru musuh
    for (const b of this.bullets) {
      const sx = b.x - camX;
      const sy = b.y - camY;
      ctx.save();
      ctx.fillStyle = b.color;
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(sx, sy, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
