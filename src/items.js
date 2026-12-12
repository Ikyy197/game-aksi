// Sistem Item Drop: Kristal XP bertingkat, Koin Emas, Nano-Heal, Magnet Vakum, Bom EMP & Peti Evolusi

import { audio } from './audio.js';
import { healPlayer } from './player.js';
import { xpRequiredForLevel } from './state.js';

export class ItemSystem {
  constructor() {
    this.items = [];
  }

  reset() {
    this.items.length = 0;
  }

  // Menjatuhkan item di koordinat (x, y)
  spawn(kind, x, y, value = 1) {
    if (this.items.length > 420 && kind === 'xp') {
      // Gabungkan ke kristal XP terdekat agar performa tetap 60 FPS saat swarm padat
      const target = this.items.find((it) => it.kind === 'xp');
      if (target) { target.value += value; return; }
    }
    this.items.push({ kind, x, y, value, magnetized: false, pulse: Math.random() * 6 });
  }

  // Menjatuhkan drop standar saat musuh mati
  spawnEnemyDrop(enemy) {
    if (enemy.type === 'mini_boss') {
      this.spawn('chest', enemy.x, enemy.y, 1);
      this.spawn('gold', enemy.x + 18, enemy.y, 35);
      return;
    }
    if (enemy.elite) {
      this.spawn('chest', enemy.x, enemy.y, 1);
      this.spawn('xp', enemy.x - 12, enemy.y, enemy.xp);
      return;
    }
    this.spawn('xp', enemy.x, enemy.y, enemy.xp);
    if (Math.random() < 0.14) this.spawn('gold', enemy.x + 10, enemy.y + 6, 8);
  }

  // Menjatuhkan suplai spesial dari Supply Beacon yang hancur
  spawnBeaconDrop(beacon) {
    const roll = Math.random();
    if (roll < 0.25) this.spawn('magnet', beacon.x, beacon.y, 1);
    else if (roll < 0.48) this.spawn('emp', beacon.x, beacon.y, 1);
    else if (roll < 0.74) this.spawn('heal', beacon.x, beacon.y, 30);
    else this.spawn('gold', beacon.x, beacon.y, 28);
  }

  // Memperbarui tarikan magnet, pengambilan item & efek khusus (EMP, Magnet Vakum, Chest)
  update(dt, player, run, enemies, bullets, particles, callbacks) {
    if (run.xpComboTimer > 0) {
      run.xpComboTimer -= dt;
      if (run.xpComboTimer <= 0) run.xpCombo = 0;
    }

    const r = run.stats.pickupRadius;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i];
      it.pulse += dt * 4;
      const dx = player.x - it.x;
      const dy = player.y - it.y;
      const dist = Math.hypot(dx, dy) || 1;

      if (it.kind !== 'chest' && dist <= r) it.magnetized = true;
      if (it.magnetized) {
        const pullSpd = 540;
        it.x += (dx / dist) * pullSpd * dt;
        it.y += (dy / dist) * pullSpd * dt;
      }

      if (dist <= player.radius + 14) {
        this.collect(it, player, run, enemies, bullets, particles, callbacks);
        this.items.splice(i, 1);
      }
    }
  }

  // Mengeksekusi efek saat item disentuh pemain
  collect(it, player, run, enemies, bullets, particles, cb) {
    if (it.kind === 'xp') {
      const gained = Math.round(it.value * run.stats.xpMult);
      run.xp += gained;
      run.xpCombo += 1;
      run.xpComboTimer = 0.8;
      audio.playXp(run.xpCombo);
      while (run.xp >= run.xpToNext) {
        run.xp -= run.xpToNext;
        run.level += 1;
        run.xpToNext = xpRequiredForLevel(run.level);
        run.pendingLevelUps += 1;
      }
    } else if (it.kind === 'gold') {
      const g = Math.round(it.value * run.stats.goldMult);
      run.goldEarned += g;
      audio.playCoin();
      particles.spawnFloatingText(player.x, player.y - 16, `+${g}G`, '#ffd147');
    } else if (it.kind === 'heal') {
      healPlayer(it.value, player, particles);
      audio.playCoin();
    } else if (it.kind === 'magnet') {
      audio.playMagnet();
      particles.spawnRing(player.x, player.y, '#00f0ff', 280, 0.35, 3);
      for (const other of this.items) {
        if (other.kind === 'xp' || other.kind === 'gold') other.magnetized = true;
      }
      run.bannerText = '🧲 VACUUM MAGNET ACTIVATED';
      run.bannerTimer = 2.0;
    } else if (it.kind === 'emp') {
      audio.playEmp();
      particles.triggerShake(12, 0.35);
      particles.spawnRing(player.x, player.y, '#00f0ff', 620, 0.45, 5);
      bullets.length = 0;
      for (const e of enemies) {
        if (e.dead) continue;
        const dmg = e.isBoss ? 320 : 9999;
        e.hp -= dmg;
        e.hitFlash = 0.15;
        if (e.hp <= 0 && !e.dead) {
          e.dead = true;
          cb.onEnemyKill(e);
        }
      }
      run.bannerText = '⚡ EMP SCREEN-CLEAR DETONATED';
      run.bannerTimer = 2.2;
    } else if (it.kind === 'chest') {
      run.chestQueue.push(1);
    }
  }

  // Menggambar seluruh item drop di arena dengan warna neon bertingkat
  render(ctx, camX, camY, viewW, viewH) {
    for (const it of this.items) {
      const sx = it.x - camX;
      const sy = it.y - camY;
      if (sx < -30 || sy < -30 || sx > viewW + 30 || sy > viewH + 30) continue;

      ctx.save();
      if (it.kind === 'xp') {
        const col = it.value >= 20 ? '#ff2a85' : it.value >= 8 ? '#00f0ff' : '#4da6ff';
        ctx.fillStyle = col;
        ctx.shadowColor = col;
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.moveTo(sx, sy - 6);
        ctx.lineTo(sx + 5, sy);
        ctx.lineTo(sx, sy + 6);
        ctx.lineTo(sx - 5, sy);
        ctx.closePath();
        ctx.fill();
      } else if (it.kind === 'gold') {
        ctx.fillStyle = '#ffd147';
        ctx.shadowColor = '#ffd147';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(sx, sy, 6, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'heal') {
        ctx.fillStyle = '#39ff9e';
        ctx.shadowColor = '#39ff9e';
        ctx.shadowBlur = 10;
        ctx.fillRect(sx - 7, sy - 2.5, 14, 5);
        ctx.fillRect(sx - 2.5, sy - 7, 5, 14);
      } else if (it.kind === 'magnet') {
        ctx.strokeStyle = '#00f0ff';
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#00f0ff';
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(sx, sy, 8, Math.PI, 0);
        ctx.stroke();
      } else if (it.kind === 'emp') {
        ctx.fillStyle = '#b84dff';
        ctx.shadowColor = '#b84dff';
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(sx, sy, 9 + Math.sin(it.pulse) * 1.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (it.kind === 'chest') {
        ctx.fillStyle = '#2a1805';
        ctx.strokeStyle = '#ffd147';
        ctx.lineWidth = 3;
        ctx.shadowColor = '#ffd147';
        ctx.shadowBlur = 18;
        ctx.fillRect(sx - 12, sy - 10, 24, 20);
        ctx.strokeRect(sx - 12, sy - 10, 24, 20);
      }
      ctx.restore();
    }
  }
}
