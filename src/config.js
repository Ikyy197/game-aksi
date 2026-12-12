// Pusat konfigurasi & data game: konstanta, Hero, Senjata, Pasif, Evolusi, Musuh, Stage & Armory

export const SAVE_KEY = 'neon_swarm_overdrive_v1';
export const MAX_ACTIVE_WEAPONS = 6;
export const MAX_PASSIVES = 6;
export const RUN_DURATION_SEC = 600; // Boss Overlord muncul pada menit ke-10 (600 detik)
export const MINI_BOSS_INTERVAL = 120; // Mini-Boss muncul setiap 2 menit

// Statistik dasar pemain sebelum ditambah bonus Hero, Armory, dan item Pasif
export const BASE_STATS = {
  maxHp: 100, moveSpeed: 210, armor: 0, might: 1.0,
  cooldownMult: 1.0, areaMult: 1.0, pickupRadius: 85,
  critChance: 0.08, critMult: 1.75, dashCooldown: 2.6,
  dashDuration: 0.18, dashSpeedMult: 3.1, xpMult: 1.0, goldMult: 1.0,
};

// 4 Kelas Hero yang dapat dipilih di Main Menu
export const HEROES = {
  vanguard: {
    id: 'vanguard', name: 'Vanguard', cost: 0, color: '#00f0ff', icon: '🛡️',
    weapon: 'plasma_blades',
    desc: 'Cyborg garis depan seimbang. +15% Max HP & +2 Armor.',
    bonuses: { maxHpMult: 1.15, armor: 2 },
  },
  voltweaver: {
    id: 'voltweaver', name: 'Voltweaver', cost: 500, color: '#5ce1ff', icon: '⚡',
    weapon: 'chain_lightning',
    desc: 'High-speed arc runner. +20% Move Speed & +15% Attack Speed.',
    bonuses: { moveSpeedMult: 1.2, cooldownMult: 0.85 },
  },
  pyromancer: {
    id: 'pyromancer', name: 'Pyromancer', cost: 1000, color: '#ff6b3d', icon: '🔥',
    weapon: 'thermal_nova',
    desc: 'Zone control specialist. +25% Area Size & +15% Damage.',
    bonuses: { areaMult: 1.25, mightAdd: 0.15 },
  },
  cyber_ninja: {
    id: 'cyber_ninja', name: 'Cyber-Ninja', cost: 1500, color: '#ff2a85', icon: '🗡️',
    weapon: 'cyber_kunai',
    desc: 'Precision assassin. +20% Crit Chance & -30% Dash Cooldown.',
    bonuses: { critChanceAdd: 0.2, dashCooldownMult: 0.7 },
  },
};

export const WEAPONS = {
  pulse_blaster: {
    id: 'pulse_blaster', name: 'Pulse Blaster', icon: '🔫', color: '#00f0ff',
    passivePair: 'power_core', evoName: 'Hyper-Gatling Barrage',
    evoDesc: 'Twin high-velocity piercing laser streams.',
    desc: 'Fires rapid auto-aimed plasma bolts at the nearest threat.',
    levels: [
      { dmg: 16, cd: 0.65, count: 1, pierce: 1, speed: 560, note: 'Fires 1 pulse bolt' },
      { dmg: 20, cd: 0.58, count: 1, pierce: 2, speed: 600, note: '+1 Pierce, faster fire' },
      { dmg: 24, cd: 0.52, count: 2, pierce: 2, speed: 620, note: '+1 Projectile' },
      { dmg: 30, cd: 0.45, count: 2, pierce: 3, speed: 660, note: '+1 Pierce & Damage' },
      { dmg: 36, cd: 0.38, count: 3, pierce: 3, speed: 700, note: '3 rapid piercing bolts' },
    ],
    evoStats: { dmg: 46, cd: 0.18, count: 4, pierce: 5, speed: 840 },
  },
  plasma_blades: {
    id: 'plasma_blades', name: 'Orbiting Plasma Blades', icon: '🌀', color: '#39ff9e',
    passivePair: 'chrono_coil', evoName: 'Hyper-Saw Vortex',
    evoDesc: '6 razor plasma saws ripping at hyper-velocity.',
    desc: 'Spinning energy blades orbit you, slicing nearby enemies.',
    levels: [
      { dmg: 18, cd: 0.1, count: 2, radius: 74, spin: 2.8, note: '2 orbiting blades' },
      { dmg: 22, cd: 0.1, count: 3, radius: 78, spin: 3.1, note: '+1 Blade & spin speed' },
      { dmg: 26, cd: 0.1, count: 3, radius: 86, spin: 3.5, note: 'Wider orbit & damage' },
      { dmg: 32, cd: 0.1, count: 4, radius: 92, spin: 3.9, note: '+1 Blade' },
      { dmg: 38, cd: 0.1, count: 5, radius: 98, spin: 4.4, note: '5 high-speed blades' },
    ],
    evoStats: { dmg: 52, cd: 0.08, count: 6, radius: 112, spin: 6.2 },
  },
  chain_lightning: {
    id: 'chain_lightning', name: 'Chain Lightning', icon: '⚡', color: '#7de8ff',
    passivePair: 'grav_magnet', evoName: 'Tesla Overlord Storm',
    evoDesc: 'Unleashes continuous 9-arc high-voltage storms.',
    desc: 'Zaps the nearest enemy and arcs across nearby targets.',
    levels: [
      { dmg: 24, cd: 1.5, bounces: 2, range: 260, note: 'Arcs to 2 targets' },
      { dmg: 29, cd: 1.35, bounces: 3, range: 290, note: '+1 Arc & faster cooldown' },
      { dmg: 35, cd: 1.2, bounces: 4, range: 320, note: '+1 Arc & wider range' },
      { dmg: 42, cd: 1.05, bounces: 5, range: 350, note: '+1 Arc & higher shock' },
      { dmg: 50, cd: 0.9, bounces: 6, range: 390, note: '6-target lightning chain' },
    ],
    evoStats: { dmg: 68, cd: 0.52, bounces: 9, range: 460 },
  },
  thermal_nova: {
    id: 'thermal_nova', name: 'Thermal Nova Aura', icon: '🔥', color: '#ff7a33',
    passivePair: 'titanium_plating', evoName: 'Solar Core Singularity',
    evoDesc: 'Massive plasma furnace that scorches & cripples foes.',
    desc: 'Radiates an energy ring that burns and slows enemies.',
    levels: [
      { dmg: 10, cd: 0.55, radius: 95, slow: 0.2, note: 'Burn ring + 20% slow' },
      { dmg: 13, cd: 0.5, radius: 112, slow: 0.25, note: '+Radius & tick rate' },
      { dmg: 17, cd: 0.44, radius: 128, slow: 0.3, note: '+Damage & 30% slow' },
      { dmg: 22, cd: 0.38, radius: 146, slow: 0.35, note: 'Large burn field' },
      { dmg: 28, cd: 0.32, radius: 168, slow: 0.4, note: 'Rapid 40% slow nova' },
    ],
    evoStats: { dmg: 42, cd: 0.22, radius: 215, slow: 0.55 },
  },
  micro_missiles: {
    id: 'micro_missiles', name: 'Homing Micro-Missiles', icon: '🚀', color: '#ffd147',
    passivePair: 'thruster_boots', evoName: 'Cluster Hellfire Swarm',
    evoDesc: 'Launches rapid barrages of heavy AoE cluster rockets.',
    desc: 'Fires tracking rockets that detonate in an explosive blast.',
    levels: [
      { dmg: 28, cd: 1.7, count: 1, blast: 58, speed: 340, note: '1 homing rocket' },
      { dmg: 34, cd: 1.55, count: 2, blast: 66, speed: 370, note: '+1 Rocket & blast size' },
      { dmg: 40, cd: 1.4, count: 2, blast: 76, speed: 400, note: 'Bigger explosions' },
      { dmg: 48, cd: 1.25, count: 3, blast: 84, speed: 430, note: '+1 Rocket & damage' },
      { dmg: 58, cd: 1.05, count: 4, blast: 95, speed: 460, note: '4-missile AoE salvo' },
    ],
    evoStats: { dmg: 74, cd: 0.65, count: 6, blast: 122, speed: 540 },
  },
  cyber_kunai: {
    id: 'cyber_kunai', name: 'Cyber Kunai', icon: '🗡️', color: '#ff2a85',
    passivePair: 'quantum_lens', evoName: 'Phantom Shadow Barrage',
    evoDesc: 'Spectral 6-dagger fan with massive crit amplification.',
    desc: 'Throws high-crit piercing daggers along your aim vector.',
    levels: [
      { dmg: 20, cd: 0.72, count: 1, pierce: 2, critBonus: 0.15, note: 'High-crit dagger' },
      { dmg: 25, cd: 0.65, count: 2, pierce: 2, critBonus: 0.2, note: '+1 Dagger' },
      { dmg: 30, cd: 0.58, count: 2, pierce: 3, critBonus: 0.25, note: '+1 Pierce & Crit' },
      { dmg: 36, cd: 0.5, count: 3, pierce: 4, critBonus: 0.3, note: '3-kunai spread' },
      { dmg: 44, cd: 0.42, count: 4, pierce: 5, critBonus: 0.35, note: '4 piercing blades' },
    ],
    evoStats: { dmg: 56, cd: 0.26, count: 6, pierce: 8, critBonus: 0.5 },
  },
};

export const PASSIVES = {
  power_core: {
    id: 'power_core', name: 'Power Core', icon: '🔋', maxLevel: 5,
    desc: '+10% Weapon Damage per level.',
    perLevel: { mightAdd: 0.10 },
  },
  chrono_coil: {
    id: 'chrono_coil', name: 'Chrono Coil', icon: '⏱️', maxLevel: 5,
    desc: '-8% Weapon Cooldown per level.',
    perLevel: { cooldownAdd: -0.08 },
  },
  grav_magnet: {
    id: 'grav_magnet', name: 'Grav-Magnet', icon: '🧲', maxLevel: 5,
    desc: '+28% Pickup Radius per level.',
    perLevel: { pickupMultAdd: 0.28 },
  },
  titanium_plating: {
    id: 'titanium_plating', name: 'Titanium Plating', icon: '🧱', maxLevel: 5,
    desc: '+1 Armor & +18 Max HP per level.',
    perLevel: { armor: 1, maxHpAdd: 18 },
  },
  thruster_boots: {
    id: 'thruster_boots', name: 'Thruster Boots', icon: '🥾', maxLevel: 5,
    desc: '+9% Move Speed per level.',
    perLevel: { moveSpeedAdd: 0.09 },
  },
  quantum_lens: {
    id: 'quantum_lens', name: 'Quantum Lens', icon: '🎯', maxLevel: 5,
    desc: '+6% Crit Chance & +15% Crit Damage per level.',
    perLevel: { critChanceAdd: 0.06, critMultAdd: 0.15 },
  },
};

export const ENEMIES = {
  swarmer: {
    id: 'swarmer', name: 'Swarmer Drone', color: '#ff3d6e', radius: 13,
    hp: 26, speed: 128, dmg: 9, xp: 4, kbRes: 0,
    lore: 'Lightweight hunter-seeker unit that overwhelms targets in dense packs.',
  },
  brute: {
    id: 'brute', name: 'Heavy Brute', color: '#ff8c24', radius: 24,
    hp: 130, speed: 68, dmg: 18, xp: 14, kbRes: 0.85,
    lore: 'Armored siege chassis engineered to absorb heavy knockback and gunfire.',
  },
  spitter: {
    id: 'spitter', name: 'Plasma Spitter', color: '#b84dff', radius: 16,
    hp: 46, speed: 92, dmg: 11, xp: 9, kbRes: 0.2,
    lore: 'Holds medium range and lobs unstable neon plasma orbs.',
  },
  charger: {
    id: 'charger', name: 'Laser Charger', color: '#ff1e42', radius: 17,
    hp: 65, speed: 95, dmg: 20, xp: 12, kbRes: 0.35,
    lore: 'Locks a crimson laser sight for 0.8s before lunging at supersonic speed.',
  },
  splitter: {
    id: 'splitter', name: 'Fission Splitter', color: '#39ff9e', radius: 19,
    hp: 72, speed: 86, dmg: 13, xp: 11, kbRes: 0.15,
    lore: 'Unstable bio-core fractures into two agile Mini-Swarmers upon destruction.',
  },
  shield_bearer: {
    id: 'shield_bearer', name: 'Aegis Shield-Bearer', color: '#4da6ff', radius: 20,
    hp: 105, speed: 76, dmg: 15, xp: 15, kbRes: 0.65,
    lore: 'Frontal energy barrier deflects 75% of direct frontal hits. Flank or use AoE.',
  },
  mini_boss: {
    id: 'mini_boss', name: 'Enforcer Dreadnought', color: '#ff2a85', radius: 34,
    hp: 1400, speed: 84, dmg: 24, xp: 80, kbRes: 0.92,
    lore: 'Sector enforcer deployed every 2 minutes. Carries an Evolution Cache.',
  },
  overlord: {
    id: 'overlord', name: 'Omega Core Overlord', color: '#ffd147', radius: 48,
    hp: 8500, speed: 72, dmg: 32, xp: 500, kbRes: 0.98,
    lore: 'Apex command AI at 10:00. Cycles spiral barrages and shockwave rings.',
  },
};

export const STAGES = {
  neon_grid: {
    id: 'neon_grid', name: 'Neon Grid Sector', badge: 'STANDARD',
    gridColor: 'rgba(0, 240, 255, 0.11)', bgTint: '#070b18',
    desc: 'Classic cyber-grid arena with balanced wave escalation.',
    xpMult: 1.0, goldMult: 1.0, spawnRateMult: 1.0, eliteMult: 1.0, hazards: false,
  },
  reactor_core: {
    id: 'reactor_core', name: 'Reactor Core', badge: 'HAZARD +25% XP/GOLD',
    gridColor: 'rgba(255, 115, 45, 0.14)', bgTint: '#14090d',
    desc: 'Periodic thermal overload circles erupt on the floor. +25% XP & Gold.',
    xpMult: 1.25, goldMult: 1.25, spawnRateMult: 1.1, eliteMult: 1.2, hazards: true,
  },
  void_abyss: {
    id: 'void_abyss', name: 'Void Abyss', badge: 'HARDCORE +50% GOLD',
    gridColor: 'rgba(184, 77, 255, 0.14)', bgTint: '#0b0618',
    desc: 'Relentless wave density & high Elite spawn rate. +50% Gold.',
    xpMult: 1.15, goldMult: 1.5, spawnRateMult: 1.35, eliteMult: 1.8, hazards: false,
  },
};

export const ARMORY_UPGRADES = [
  { id: 'might', name: 'Overclocked Core', icon: '💥', max: 5, baseCost: 120, step: 140, desc: '+8% Weapon Damage per rank.', perRank: 0.08 },
  { id: 'max_hp', name: 'Nano-Hull Plating', icon: '❤️', max: 5, baseCost: 100, step: 120, desc: '+15 Max HP per rank.', perRank: 15 },
  { id: 'armor', name: 'Reactive Armor', icon: '🛡️', max: 5, baseCost: 140, step: 160, desc: '+1 Armor per rank.', perRank: 1 },
  { id: 'move_speed', name: 'Cyber Servos', icon: '⚡', max: 5, baseCost: 110, step: 130, desc: '+6% Move Speed per rank.', perRank: 0.06 },
  { id: 'cooldown', name: 'Neural Accelerator', icon: '⏱️', max: 5, baseCost: 150, step: 180, desc: '-5% Weapon Cooldown per rank.', perRank: 0.05 },
  { id: 'area', name: 'Field Amplifier', icon: '💠', max: 5, baseCost: 130, step: 150, desc: '+7% Area Size per rank.', perRank: 0.07 },
  { id: 'greed', name: 'Credit Extractor', icon: '🪙', max: 5, baseCost: 120, step: 150, desc: '+12% Gold Gain per rank.', perRank: 0.12 },
  { id: 'magnet', name: 'Flux Collector', icon: '🧲', max: 5, baseCost: 90, step: 110, desc: '+15% Pickup Radius per rank.', perRank: 0.15 },
];
