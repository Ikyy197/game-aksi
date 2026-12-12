// Game state container, localStorage persistence, and dynamic stat calculation

import {
  SAVE_KEY, BASE_STATS, HEROES, WEAPONS, PASSIVES, STAGES, ARMORY_UPGRADES,
} from './config.js';

export function defaultMeta() {
  return {
    gold: 0,
    unlockedHeroes: ['vanguard'],
    unlockedStages: ['neon_grid', 'reactor_core', 'void_abyss'],
    armory: {},
    bestiary: {},
    highScores: {},
    settings: { volume: 0.7, muted: false },
  };
}

export function loadMeta() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return defaultMeta();
    const parsed = JSON.parse(raw);
    const def = defaultMeta();
    return {
      ...def,
      ...parsed,
      unlockedHeroes: Array.isArray(parsed.unlockedHeroes) ? parsed.unlockedHeroes : def.unlockedHeroes,
      unlockedStages: Array.isArray(parsed.unlockedStages) ? parsed.unlockedStages : def.unlockedStages,
      armory: parsed.armory || {},
      bestiary: parsed.bestiary || {},
      highScores: parsed.highScores || {},
      settings: { ...def.settings, ...(parsed.settings || {}) },
    };
  } catch {
    return defaultMeta();
  }
}

export function saveMeta(meta) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota errors in restricted environments
  }
}

export function xpRequiredForLevel(level) {
  return Math.floor(12 + (level - 1) * 9 + Math.pow(level - 1, 1.35) * 4);
}

export function createRunState(heroId, stageId, meta) {
  const hero = HEROES[heroId] || HEROES.vanguard;
  const run = {
    active: true,
    paused: false,
    over: false,
    victory: false,
    heroId: hero.id,
    stageId: STAGES[stageId] ? stageId : 'neon_grid',
    time: 0,
    level: 1,
    xp: 0,
    xpToNext: xpRequiredForLevel(1),
    goldEarned: 0,
    kills: 0,
    rerollsLeft: 1,
    banishesLeft: 1,
    banishedIds: new Set(),
    weapons: [{ id: hero.weapon, level: 1, evolved: false, cdTimer: 0.2, totalDamage: 0 }],
    passives: [],
    stats: { ...BASE_STATS },
    xpCombo: 0,
    xpComboTimer: 0,
    pendingLevelUps: 0,
    chestQueue: [],
    bannerText: '',
    bannerTimer: 0,
    bossSpawnedMins: new Set(),
    overlordSpawned: false,
  };
  recalcStats(run, meta);
  return run;
}

export function recalcStats(run, meta, player = null) {
  const s = { ...BASE_STATS };
  const hero = HEROES[run.heroId];
  const stage = STAGES[run.stageId];

  // 1. Armory permanent bonuses
  for (const upg of ARMORY_UPGRADES) {
    const rank = meta.armory[upg.id] || 0;
    if (!rank) continue;
    if (upg.id === 'might') s.might += rank * upg.perRank;
    if (upg.id === 'max_hp') s.maxHp += rank * upg.perRank;
    if (upg.id === 'armor') s.armor += rank * upg.perRank;
    if (upg.id === 'move_speed') s.moveSpeed *= 1 + rank * upg.perRank;
    if (upg.id === 'cooldown') s.cooldownMult -= rank * upg.perRank;
    if (upg.id === 'area') s.areaMult += rank * upg.perRank;
    if (upg.id === 'greed') s.goldMult += rank * upg.perRank;
    if (upg.id === 'magnet') s.pickupRadius *= 1 + rank * upg.perRank;
  }

  // 2. Hero bonuses
  const hb = hero?.bonuses || {};
  if (hb.maxHpMult) s.maxHp *= hb.maxHpMult;
  if (hb.armor) s.armor += hb.armor;
  if (hb.moveSpeedMult) s.moveSpeed *= hb.moveSpeedMult;
  if (hb.cooldownMult) s.cooldownMult *= hb.cooldownMult;
  if (hb.areaMult) s.areaMult *= hb.areaMult;
  if (hb.mightAdd) s.might += hb.mightAdd;
  if (hb.critChanceAdd) s.critChance += hb.critChanceAdd;
  if (hb.dashCooldownMult) s.dashCooldown *= hb.dashCooldownMult;

  // 3. In-run passives
  let pickupMult = 1;
  let speedMult = 1;
  for (const p of run.passives) {
    const def = PASSIVES[p.id];
    if (!def) continue;
    const pl = def.perLevel;
    if (pl.mightAdd) s.might += pl.mightAdd * p.level;
    if (pl.cooldownAdd) s.cooldownMult += pl.cooldownAdd * p.level;
    if (pl.pickupMultAdd) pickupMult += pl.pickupMultAdd * p.level;
    if (pl.armor) s.armor += pl.armor * p.level;
    if (pl.maxHpAdd) s.maxHp += pl.maxHpAdd * p.level;
    if (pl.moveSpeedAdd) speedMult += pl.moveSpeedAdd * p.level;
    if (pl.critChanceAdd) s.critChance += pl.critChanceAdd * p.level;
    if (pl.critMultAdd) s.critMult += pl.critMultAdd * p.level;
  }

  // 4. Stage multipliers
  s.xpMult *= stage.xpMult;
  s.goldMult *= stage.goldMult;
  s.pickupRadius = Math.round(s.pickupRadius * pickupMult);
  s.moveSpeed = Math.round(s.moveSpeed * speedMult);
  s.maxHp = Math.round(s.maxHp);
  s.cooldownMult = Math.max(0.32, s.cooldownMult);
  s.critChance = Math.min(0.95, s.critChance);

  const prevMax = player ? player.maxHp : s.maxHp;
  run.stats = s;
  if (player) {
    const diff = s.maxHp - prevMax;
    player.maxHp = s.maxHp;
    if (diff > 0) player.hp = Math.min(player.maxHp, player.hp + diff);
  }
}

export function getWeaponState(run, id) {
  return run.weapons.find((w) => w.id === id) || null;
}

export function getPassiveLevel(run, id) {
  const p = run.passives.find((item) => item.id === id);
  return p ? p.level : 0;
}

export function canEvolveWeapon(run, weaponState) {
  if (!weaponState || weaponState.evolved || weaponState.level < 5) return false;
  const def = WEAPONS[weaponState.id];
  return def && getPassiveLevel(run, def.passivePair) >= 1;
}

export function applyUpgradeSelection(run, meta, player, choice) {
  if (choice.kind === 'weapon') {
    const existing = getWeaponState(run, choice.id);
    if (existing) existing.level = Math.min(5, existing.level + 1);
    else run.weapons.push({ id: choice.id, level: 1, evolved: false, cdTimer: 0.1, totalDamage: 0 });
  } else if (choice.kind === 'passive') {
    const existing = run.passives.find((p) => p.id === choice.id);
    if (existing) existing.level = Math.min(5, existing.level + 1);
    else run.passives.push({ id: choice.id, level: 1 });
    recalcStats(run, meta, player);
  } else if (choice.kind === 'heal') {
    player.hp = Math.min(player.maxHp, player.hp + Math.round(player.maxHp * 0.35));
  } else if (choice.kind === 'gold') {
    run.goldEarned += Math.round(25 * run.stats.goldMult);
  }
}

export function recordWeaponDamage(run, weaponId, dmg) {
  const w = getWeaponState(run, weaponId);
  if (w) w.totalDamage += dmg;
}
