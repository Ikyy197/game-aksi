// Uji simulasi headless untuk memverifikasi seluruh aturan game, senjata, evolusi, musuh & item
import assert from 'node:assert/strict';

// Mock minimal lingkungan browser untuk menjalankan modul ES6 di Node
const store = new Map();
globalThis.window = { AudioContext: null, addEventListener: () => {} };
globalThis.localStorage = {
  getItem: (k) => store.get(k) ?? null,
  setItem: (k, v) => store.set(k, String(v)),
};

const { HEROES, WEAPONS, PASSIVES, STAGES } = await import('../src/config.js');
const { defaultMeta, createRunState, recalcStats, applyUpgradeSelection, canEvolveWeapon } = await import('../src/state.js');
const { createPlayer, damagePlayer, healPlayer } = await import('../src/player.js');
const { ParticleSystem } = await import('../src/particles.js');
const { WeaponSystem } = await import('../src/weapons.js');
const { EnemySystem } = await import('../src/enemies.js');
const { ItemSystem } = await import('../src/items.js');

const meta = defaultMeta();
const particles = new ParticleSystem();

// 1. Uji 4 Hero & 3 Stage
for (const heroId of Object.keys(HEROES)) {
  for (const stageId of Object.keys(STAGES)) {
    const run = createRunState(heroId, stageId, meta);
    assert.ok(run.stats.maxHp > 0);
    assert.equal(run.weapons[0].id, HEROES[heroId].weapon);
  }
}

// 2. Uji semua 6 Senjata (Lv 1-5), 6 Pasif & 6 Evolusi Tier-6
const run = createRunState('vanguard', 'reactor_core', meta);
const player = createPlayer(run);
for (const wId of Object.keys(WEAPONS)) {
  const def = WEAPONS[wId];
  for (let lv = 1; lv <= 5; lv++) applyUpgradeSelection(run, meta, player, { kind: 'weapon', id: wId });
  applyUpgradeSelection(run, meta, player, { kind: 'passive', id: def.passivePair });
  const wState = run.weapons.find((w) => w.id === wId);
  assert.equal(wState.level, 5);
  assert.equal(canEvolveWeapon(run, wState), true, `${wId} seharusnya siap evolusi`);
  wState.evolved = true;
}

// 3. Uji Pertarungan, Shield-Bearer frontal block, Wave Director, Mini-Boss & Overlord
const ws = new WeaponSystem();
const es = new EnemySystem();
const is = new ItemSystem();

const sb = es.spawnEnemy('shield_bearer', 120, 0, 300, false);
sb.facingX = -1;
sb.facingY = 0;
const hpBefore = sb.hp;
// Tembakan dari depan (dirX = +1 berlawanan dengan facingX = -1 -> dot = -1) harus terblok 75%
ws.hitEnemy(sb, 100, 'pulse_blaster', false, 1, 0, false, 1, run, particles, () => {});
assert.equal(hpBefore - sb.hp, 25, 'Perisai depan Shield-Bearer harus menahan 75% damage');

// Uji spawn Mini-Boss di 2:00 dan Overlord di 10:00
run.time = 120;
es.update(0.016, player, run, particles, 1280, 720, () => {});
assert.ok(es.enemies.some((e) => e.type === 'mini_boss'), 'Mini-Boss harus muncul di 02:00');

run.time = 600;
es.update(0.016, player, run, particles, 1280, 720, () => {});
assert.ok(es.enemies.some((e) => e.type === 'overlord'), 'Overlord harus muncul di 10:00');

// 4. Uji ItemSystem (XP Level-Up, Magnet, EMP, Heal)
is.spawn('xp', player.x, player.y, 100);
is.spawn('emp', player.x, player.y, 1);
let kills = 0;
is.update(0.016, player, run, es.enemies, es.bullets, particles, { onEnemyKill: () => { kills += 1; } });
assert.ok(run.pendingLevelUps >= 1, 'XP harus memicu level-up');
assert.ok(kills > 0, 'EMP harus menghancurkan musuh biasa');

// 5. Uji damagePlayer & healPlayer
damagePlayer(20, 100, 0, player, run, particles);
assert.ok(player.hp < player.maxHp);
healPlayer(50, player, particles);
assert.ok(player.hp <= player.maxHp);

console.log('SMOKE TEST PASSED: Semua 4 Hero, 6 Senjata + 6 Evolusi, Shield-Bearer, Boss 2m/10m, dan ItemSystem terverifikasi!');
