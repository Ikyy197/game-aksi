// Kontrol pemain: gerak WASD/Panah + joystick sentuh, Dash (Spasi) dengan i-frames, efek hit-flash & indikator serangan

import { HEROES } from './config.js';
import { audio } from './audio.js';

// Membuat objek pemain baru di titik awal dunia (0, 0)
export function createPlayer(run) {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 16,
    angle: 0,
    facingX: 1,
    facingY: 0,
    hp: run.stats.maxHp,
    maxHp: run.stats.maxHp,
    dashTimer: 0,
    dashCooldownTimer: 0,
    dashDirX: 1,
    dashDirY: 0,
    afterimageTimer: 0,
    invulnTimer: 0,
    hitFlashTimer: 0,
    dmgIndicatorTimer: 0,
    dmgIndicatorAngle: 0,
  };
}

// Pengelola input keyboard dan joystick layar sentuh
export class InputController {
  constructor() {
    this.keys = new Set();
    this.joyVec = { x: 0, y: 0 };
    this.dashQueued = false;
    this.joyActive = false;
    this.joyOrigin = { x: 0, y: 0 };
    this.bound = false;
  }

  // Menghubungkan event listener keyboard, blur, dan joystick sentuh
  bind(onPauseToggle) {
    if (this.bound) return;
    this.bound = true;

    window.addEventListener('keydown', (e) => {
      const code = e.code;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
        if (document.activeElement?.tagName !== 'INPUT') e.preventDefault();
      }
      if (code === 'Escape' || code === 'KeyP') {
        onPauseToggle?.();
        return;
      }
      if (code === 'Space' && !e.repeat) this.dashQueued = true;
      this.keys.add(code);
    });

    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.clear());
    this.bindTouch();
  }

  // Membersihkan input tertahan saat jendela kehilangan fokus atau pause
  clear() {
    this.keys.clear();
    this.joyVec.x = 0;
    this.joyVec.y = 0;
    this.dashQueued = false;
  }

  // Mengatur joystick virtual dan tombol Dash untuk perangkat layar sentuh
  bindTouch() {
    const joy = document.getElementById('touchJoystick');
    const knob = document.getElementById('joystickKnob');
    const dashBtn = document.getElementById('btnTouchDash');
    if (!joy || !knob || !dashBtn) return;

    const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    if (isTouch) {
      joy.classList.remove('hidden');
      dashBtn.classList.remove('hidden');
    }

    const maxR = 38;
    const updateKnob = (dx, dy) => {
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(dist, maxR);
      const ang = Math.atan2(dy, dx);
      const kx = Math.cos(ang) * clamped;
      const ky = Math.sin(ang) * clamped;
      knob.style.transform = `translate(${kx}px, ${ky}px)`;
      // Deadzone radial 0.15 sesuai standar skill ga-input-controls
      const norm = clamped / maxR;
      if (norm < 0.15) {
        this.joyVec.x = 0;
        this.joyVec.y = 0;
      } else {
        this.joyVec.x = Math.cos(ang) * norm;
        this.joyVec.y = Math.sin(ang) * norm;
      }
    };

    joy.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      joy.setPointerCapture(e.pointerId);
      const rect = joy.getBoundingClientRect();
      this.joyActive = true;
      this.joyOrigin = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      updateKnob(e.clientX - this.joyOrigin.x, e.clientY - this.joyOrigin.y);
    });

    joy.addEventListener('pointermove', (e) => {
      if (!this.joyActive) return;
      updateKnob(e.clientX - this.joyOrigin.x, e.clientY - this.joyOrigin.y);
    });

    const endJoy = () => {
      this.joyActive = false;
      this.joyVec.x = 0;
      this.joyVec.y = 0;
      knob.style.transform = 'translate(0px, 0px)';
    };
    joy.addEventListener('pointerup', endJoy);
    joy.addEventListener('pointercancel', endJoy);

    dashBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.dashQueued = true;
    });
  }

  // Mengembalikan vektor arah gerak ternormalisasi (-1..1)
  getMoveVector() {
    let x = this.joyVec.x;
    let y = this.joyVec.y;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    return { x, y };
  }

  consumeDash() {
    if (!this.dashQueued) return false;
    this.dashQueued = false;
    return true;
  }
}

// Memperbarui posisi, status Dash, i-frames, dan animasi pemain setiap frame
export function updatePlayer(dt, player, run, input, particles) {
  const heroColor = HEROES[run.heroId]?.color || '#00f0ff';

  if (player.invulnTimer > 0) player.invulnTimer = Math.max(0, player.invulnTimer - dt);
  if (player.hitFlashTimer > 0) player.hitFlashTimer = Math.max(0, player.hitFlashTimer - dt);
  if (player.dmgIndicatorTimer > 0) player.dmgIndicatorTimer = Math.max(0, player.dmgIndicatorTimer - dt);
  if (player.dashCooldownTimer > 0) player.dashCooldownTimer = Math.max(0, player.dashCooldownTimer - dt);

  const move = input.getMoveVector();
  if (Math.hypot(move.x, move.y) > 0.05) {
    player.facingX = move.x;
    player.facingY = move.y;
    player.angle = Math.atan2(move.y, move.x);
  }

  // Eksekusi Dash jika cooldown siap
  if (input.consumeDash() && player.dashCooldownTimer <= 0 && player.dashTimer <= 0) {
    player.dashTimer = run.stats.dashDuration;
    player.dashCooldownTimer = run.stats.dashCooldown;
    player.invulnTimer = Math.max(player.invulnTimer, run.stats.dashDuration + 0.08);
    player.dashDirX = Math.hypot(move.x, move.y) > 0.05 ? move.x : player.facingX;
    player.dashDirY = Math.hypot(move.x, move.y) > 0.05 ? move.y : player.facingY;
    player.afterimageTimer = 0;
    audio.playDash();
    particles.spawnBurst(player.x, player.y, heroColor, 10, 180, 3, 0.25);
  }

  if (player.dashTimer > 0) {
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    const dashSpd = run.stats.moveSpeed * run.stats.dashSpeedMult;
    player.vx = player.dashDirX * dashSpd;
    player.vy = player.dashDirY * dashSpd;
    player.afterimageTimer -= dt;
    if (player.afterimageTimer <= 0) {
      player.afterimageTimer = 0.032;
      particles.spawnAfterimage(player.x, player.y, player.radius, heroColor, player.angle);
    }
  } else {
    player.vx = move.x * run.stats.moveSpeed;
    player.vy = move.y * run.stats.moveSpeed;
  }

  player.x += player.vx * dt;
  player.y += player.vy * dt;
}

// Memberikan damage ke pemain dengan pengurangan Armor & i-frames
export function damagePlayer(rawAmount, srcX, srcY, player, run, particles) {
  if (player.invulnTimer > 0 || run.over) return false;
  const reduced = Math.max(1, Math.round(rawAmount - run.stats.armor));
  player.hp = Math.max(0, player.hp - reduced);
  player.invulnTimer = 0.42;
  player.hitFlashTimer = 0.16;
  player.dmgIndicatorTimer = 0.55;
  player.dmgIndicatorAngle = Math.atan2(srcY - player.y, srcX - player.x);

  audio.playHit();
  particles.triggerShake(8, 0.2);
  particles.spawnFloatingText(player.x, player.y - 16, `-${reduced}`, '#ff4455', false, false);
  particles.spawnBurst(player.x, player.y, '#ff4455', 8, 130, 3, 0.25);

  if (player.hp <= 0) run.over = true;
  return true;
}

// Memulihkan HP pemain dengan efek angka hijau
export function healPlayer(amount, player, particles) {
  const before = player.hp;
  player.hp = Math.min(player.maxHp, player.hp + amount);
  const gained = Math.round(player.hp - before);
  if (gained > 0) {
    particles.spawnFloatingText(player.x, player.y - 18, `+${gained}`, '#39ff9e', false, true);
  }
}

// Menggambar avatar neon pemain, radius magnet samar, perisai dash & indikator arah serangan
export function renderPlayer(ctx, player, run, camX, camY) {
  const sx = player.x - camX;
  const sy = player.y - camY;
  const heroColor = HEROES[run.heroId]?.color || '#00f0ff';

  // Lingkaran indikator radius magnet
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 240, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(sx, sy, run.stats.pickupRadius, 0, Math.PI * 2);
  ctx.stroke();

  // Indikator arah damage jika baru terkena hit
  if (player.dmgIndicatorTimer > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, player.dmgIndicatorTimer * 1.8);
    ctx.strokeStyle = '#ff3355';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(sx, sy, player.radius + 14, player.dmgIndicatorAngle - 0.55, player.dmgIndicatorAngle + 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // Kedip saat invulnerable (selain dash)
  if (player.invulnTimer > 0 && player.dashTimer <= 0 && Math.floor(player.invulnTimer * 25) % 2 === 0) {
    ctx.globalAlpha = 0.5;
  }

  ctx.translate(sx, sy);
  ctx.rotate(player.angle);

  // Cahaya neon inti pemain
  ctx.shadowColor = player.hitFlashTimer > 0 ? '#ffffff' : heroColor;
  ctx.shadowBlur = player.dashTimer > 0 ? 24 : 15;
  ctx.fillStyle = player.hitFlashTimer > 0 ? '#ffffff' : '#0c162d';
  ctx.strokeStyle = player.hitFlashTimer > 0 ? '#ffffff' : heroColor;
  ctx.lineWidth = 3;

  // Bentuk pesawat/operatif cyber berbentuk panah heksagonal
  ctx.beginPath();
  ctx.moveTo(player.radius + 4, 0);
  ctx.lineTo(-player.radius * 0.7, -player.radius * 0.88);
  ctx.lineTo(-player.radius * 0.35, 0);
  ctx.lineTo(-player.radius * 0.7, player.radius * 0.88);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Visor inti bercahaya
  ctx.fillStyle = heroColor;
  ctx.beginPath();
  ctx.arc(3, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
