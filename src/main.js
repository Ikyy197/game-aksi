// Titik masuk utama: game loop delta-time, kamera grid tak terbatas, zona bahaya Reactor Core & orkestrasi modul

import { STAGES } from './config.js';
import { audio } from './audio.js';
import { loadMeta, saveMeta, createRunState } from './state.js';
import { ParticleSystem } from './particles.js';
import { createPlayer, InputController, updatePlayer, renderPlayer, damagePlayer } from './player.js';
import { WeaponSystem } from './weapons.js';
import { EnemySystem } from './enemies.js';
import { ItemSystem } from './items.js';
import { UIController } from './ui.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const meta = loadMeta();
audio.setVolume(meta.settings.volume);
audio.setMuted(meta.settings.muted);

const particles = new ParticleSystem();
const input = new InputController();
const weapons = new WeaponSystem();
const enemies = new EnemySystem();
const items = new ItemSystem();

let run = null;
let player = null;
let hazards = [];
let hazardTimer = 5;
let viewW = window.innerWidth;
let viewH = window.innerHeight;
let camX = 0;
let camY = 0;
let lastTime = performance.now();
let ui = null;

// Menyesuaikan resolusi canvas dengan devicePixelRatio agar grafis neon selalu tajam
function resizeCanvas() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.floor(viewW * dpr);
  canvas.height = Math.floor(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Menggambar latar grid cyber tak terbatas sesuai tema Stage
function renderInfiniteGrid(stageId) {
  const stage = STAGES[stageId] || STAGES.neon_grid;
  ctx.fillStyle = stage.bgTint;
  ctx.fillRect(0, 0, viewW, viewH);

  const cell = 64;
  const offX = ((-camX % cell) + cell) % cell;
  const offY = ((-camY % cell) + cell) % cell;

  ctx.save();
  ctx.strokeStyle = stage.gridColor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = offX; x < viewW; x += cell) { ctx.moveTo(x, 0); ctx.lineTo(x, viewH); }
  for (let y = offY; y < viewH; y += cell) { ctx.moveTo(0, y); ctx.lineTo(viewW, y); }
  ctx.stroke();

  const major = cell * 4;
  const mOffX = ((-camX % major) + major) % major;
  const mOffY = ((-camY % major) + major) % major;
  ctx.fillStyle = 'rgba(0, 240, 255, 0.22)';
  for (let x = mOffX; x < viewW; x += major) {
    for (let y = mOffY; y < viewH; y += major) ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
  }
  ctx.restore();
}

// Memperbarui dan menggambar bahaya lingkaran panas berlebih pada Arena Reactor Core
function updateHazards(dt) {
  if (!STAGES[run.stageId]?.hazards) return;
  hazardTimer -= dt;
  if (hazardTimer <= 0) {
    hazardTimer = 4.2;
    const ang = Math.random() * Math.PI * 2;
    const dist = Math.random() * 240;
    hazards.push({
      x: player.x + Math.cos(ang) * dist,
      y: player.y + Math.sin(ang) * dist,
      radius: 82, warnTimer: 1.6, erupted: false,
    });
  }
  for (let i = hazards.length - 1; i >= 0; i--) {
    const h = hazards[i];
    h.warnTimer -= dt;
    if (h.warnTimer <= 0 && !h.erupted) {
      h.erupted = true;
      particles.spawnRing(h.x, h.y, '#ff5522', h.radius, 0.3, 4);
      particles.spawnBurst(h.x, h.y, '#ff6b3d', 14, 160, 3, 0.3);
      if (Math.hypot(player.x - h.x, player.y - h.y) <= h.radius) {
        damagePlayer(22, h.x, h.y, player, run, particles);
      }
      hazards.splice(i, 1);
    }
  }
}

function renderHazards(drawCamX, drawCamY) {
  for (const h of hazards) {
    const sx = h.x - drawCamX;
    const sy = h.y - drawCamY;
    const prog = Math.max(0, 1 - h.warnTimer / 1.6);
    ctx.save();
    ctx.strokeStyle = '#ff4422';
    ctx.lineWidth = 2;
    ctx.fillStyle = `rgba(255, 68, 34, ${0.12 + prog * 0.2})`;
    ctx.beginPath();
    ctx.arc(sx, sy, h.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(sx, sy, h.radius * prog, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

// Callback saat musuh dikalahkan: catat Bestiary, Splitter pecah 2, drop item, cek Victory
function onEnemyKill(e) {
  run.kills += 1;
  meta.bestiary[e.type] = (meta.bestiary[e.type] || 0) + 1;
  particles.spawnBurst(e.x, e.y, e.color, e.isBoss ? 28 : 9, e.isBoss ? 240 : 140, 3, 0.3);

  if (e.type === 'splitter' && !e.isMini) {
    for (let k = 0; k < 2; k++) {
      const mini = enemies.spawnEnemy('swarmer', e.x + (k === 0 ? -14 : 14), e.y, run.time, false);
      mini.isMini = true;
      mini.radius = 10;
      mini.speed *= 1.25;
      mini.hp = Math.round(mini.hp * 0.65);
    }
  }

  items.spawnEnemyDrop(e);
  if (e.type === 'overlord') {
    run.victory = true;
    run.over = true;
    particles.triggerHitStop(0.08);
    particles.triggerShake(14, 0.4);
  }
}

// Callback saat Supply Beacon dihancurkan
function onHitBeacon(b, dmg) {
  if (b.dead) return;
  b.hp -= dmg;
  b.hitFlash = 0.08;
  if (b.hp <= 0) b.dead = true;
}

function onBeaconBreak(b) {
  particles.spawnBurst(b.x, b.y, '#ffd147', 14, 170, 3.2, 0.35);
  items.spawnBeaconDrop(b);
}

// Menyimpan hasil akhir ronde ke localStorage dan menampilkan layar ringkasan
function finishRun() {
  run.active = false;
  meta.gold += run.goldEarned;
  const prev = meta.highScores[run.stageId] || { bestTime: 0, wins: 0, bestKills: 0 };
  meta.highScores[run.stageId] = {
    bestTime: Math.max(prev.bestTime, run.time),
    wins: prev.wins + (run.victory ? 1 : 0),
    bestKills: Math.max(prev.bestKills, run.kills),
  };
  saveMeta(meta);
  ui.openSummaryModal(run);
}

// Memproses antrian Level-Up Draft atau Peti Evolusi satu per satu
function processModals() {
  if (!run || !run.active || run.over || run.modalOpen) return;
  if (run.chestQueue.length > 0) {
    run.chestQueue.shift();
    run.modalOpen = true;
    input.clear();
    ui.openChestModal(run, player, () => { run.modalOpen = false; });
    return;
  }
  if (run.pendingLevelUps > 0) {
    run.pendingLevelUps -= 1;
    run.modalOpen = true;
    input.clear();
    ui.openLevelUpDraft(run, player, () => { run.modalOpen = false; });
  }
}

// Memulai atau mengulang ronde permainan
function startRun(heroId, stageId) {
  audio.ensureContext();
  particles.reset();
  weapons.reset();
  enemies.reset();
  items.reset();
  hazards = [];
  hazardTimer = 5;

  run = createRunState(heroId, stageId, meta);
  run.modalOpen = false;
  player = createPlayer(run);
  camX = player.x - viewW / 2;
  camY = player.y - viewH / 2;

  document.getElementById('modalPause').classList.add('hidden');
  document.getElementById('modalSummary').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  document.getElementById('hudStageBadge').textContent = STAGES[stageId]?.name.toUpperCase() || 'SECTOR';
  ui.updateHud(run, player, null);
}

function togglePause() {
  if (!run || !run.active || run.over || run.modalOpen) return;
  run.paused = !run.paused;
  input.clear();
  const pauseModal = document.getElementById('modalPause');
  pauseModal.classList.toggle('hidden', !run.paused);
  if (run.paused) ui.renderPauseModal(run);
}

function quitRun() {
  if (!run) return;
  run.paused = false;
  run.over = true;
  document.getElementById('modalPause').classList.add('hidden');
  finishRun();
}

// Game loop utama delta-time
function loop(now) {
  const rawDt = (now - lastTime) / 1000;
  lastTime = now;
  const dt = Math.min(rawDt, 0.05);

  if (run && run.active && !run.paused && !run.over && !run.modalOpen) {
    if (particles.hitStopTimer > 0) {
      particles.hitStopTimer = Math.max(0, particles.hitStopTimer - dt);
    } else {
      run.time += dt;
      if (run.bannerTimer > 0) run.bannerTimer = Math.max(0, run.bannerTimer - dt);

      updatePlayer(dt, player, run, input, particles);
      updateHazards(dt);
      weapons.update(dt, player, run, enemies.enemies, enemies.beacons, particles, { onEnemyKill, onHitBeacon });
      enemies.update(dt, player, run, particles, viewW, viewH, onBeaconBreak);
      items.update(dt, player, run, enemies.enemies, enemies.bullets, particles, { onEnemyKill });
      particles.update(dt);

      const targetCamX = player.x - viewW / 2;
      const targetCamY = player.y - viewH / 2;
      camX += (targetCamX - camX) * Math.min(1, dt * 14);
      camY += (targetCamY - camY) * Math.min(1, dt * 14);

      ui.updateHud(run, player, enemies.activeBoss);
      processModals();
      if (run.over) finishRun();
    }
  }

  const shake = particles.getShakeOffset();
  const drawCamX = camX + shake.x;
  const drawCamY = camY + shake.y;

  renderInfiniteGrid(run?.stageId || ui?.selectedStage || 'neon_grid');
  if (run && player) {
    renderHazards(drawCamX, drawCamY);
    items.render(ctx, drawCamX, drawCamY, viewW, viewH);
    weapons.render(ctx, player, run, drawCamX, drawCamY, viewW, viewH);
    enemies.render(ctx, drawCamX, drawCamY, viewW, viewH);
    particles.render(ctx, drawCamX, drawCamY, viewW, viewH);
    renderPlayer(ctx, player, run, drawCamX, drawCamY);
  }

  requestAnimationFrame(loop);
}

function init() {
  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);
  input.bind(togglePause);
  ui = new UIController(meta, {
    onStartRun: startRun,
    onTogglePause: togglePause,
    onQuitRun: quitRun,
  });
  window.__NEON_SWARM__ = { getRun: () => run, getPlayer: () => player, getMeta: () => meta };
  requestAnimationFrame(loop);
}

init();
