// Clean-room deterministic Survivor bullet-heaven engine (zero DOM dependencies)

export const CHAPTER_DURATION_SEC = 360;
export const BOSS_SCHEDULE_SEC = [120, 240, 360];
export const HORDE_RUSH_SCHEDULE_SEC = [40, 95, 175, 295];
export const MAX_ENEMIES = 420;
export const MAX_GROUND_GEMS = 260;
const SPATIAL_CELL_SIZE = 1.25;
const MAX_FX_EVENTS_PER_STEP = 48;

// Reusable spatial hash grid buffers to eliminate O(n^2) loops and per-tick GC churn
const _gridBuckets = new Map();
const _gridActiveCells = [];
const _gridPool = [];

function gridKey(cx, cy) {
  return (cx + 4096) * 8192 + (cy + 4096);
}

function clearEnemyGrid() {
  for (let i = 0; i < _gridActiveCells.length; i++) {
    const arr = _gridActiveCells[i];
    arr.length = 0;
    _gridPool.push(arr);
  }
  _gridActiveCells.length = 0;
  _gridBuckets.clear();
}

function buildEnemyGrid(enemies) {
  clearEnemyGrid();
  const inv = 1 / SPATIAL_CELL_SIZE;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (e.hp <= 0) continue;
    const cx = Math.floor(e.x * inv);
    const cy = Math.floor(e.y * inv);
    const key = gridKey(cx, cy);
    let bucket = _gridBuckets.get(key);
    if (!bucket) {
      bucket = _gridPool.length > 0 ? _gridPool.pop() : [];
      _gridBuckets.set(key, bucket);
      _gridActiveCells.push(bucket);
    }
    bucket.push(e);
  }
}

function forEachEnemyInRadius(x, y, radius, fn) {
  const inv = 1 / SPATIAL_CELL_SIZE;
  const minCx = Math.floor((x - radius) * inv);
  const maxCx = Math.floor((x + radius) * inv);
  const minCy = Math.floor((y - radius) * inv);
  const maxCy = Math.floor((y + radius) * inv);
  for (let cx = minCx; cx <= maxCx; cx++) {
    const rowOff = (cx + 4096) * 8192;
    for (let cy = minCy; cy <= maxCy; cy++) {
      const bucket = _gridBuckets.get(rowOff + cy + 4096);
      if (!bucket) continue;
      for (let i = 0; i < bucket.length; i++) {
        fn(bucket[i]);
      }
    }
  }
}


export const PRIMARY_WEAPONS = {
  shotgun: {
    id: 'shotgun',
    name: 'Combat Shotgun',
    shortName: 'Shotgun',
    archetype: 'Cone + Knockback',
    evoId: 'gatling',
    evoName: 'Vulcan Minigun',
    evoPassiveId: 'hi_power_bullet',
    evoPassiveName: 'Hi-Power Rounds',
    baseDamage: 24,
    cooldown: 1.05,
    desc: 'Fires heavy buckshot cones along your facing heading with strong knockback. EVO: nonstop Vulcan tracer stream.'
  },
  revolver: {
    id: 'revolver',
    name: 'Heavy Revolver',
    shortName: 'Revolver',
    archetype: '6-Shot Reload',
    evoId: 'reaper',
    evoName: 'Dual Reaper',
    evoPassiveId: 'hi_power_bullet',
    evoPassiveName: 'Hi-Power Rounds',
    baseDamage: 62,
    cooldown: 0.42,
    desc: 'Precision 6-round cylinder firing high-impact slugs along facing direction, then fast reload. EVO: explosive dual barrels.'
  },
  kunai: {
    id: 'kunai',
    name: 'Shadow Kunai',
    shortName: 'Kunai',
    archetype: 'Auto-Aim Homing',
    evoId: 'shuriken',
    evoName: 'Spirit Shuriken',
    evoPassiveId: 'kineti_scroll',
    evoPassiveName: 'Tactical Scroll',
    baseDamage: 30,
    cooldown: 0.68,
    desc: 'Auto-targets nearest enemy independent of movement facing. EVO: continuous piercing shuriken barrage.'
  },
  void_gun: {
    id: 'void_gun',
    name: 'Singularity Rifle',
    shortName: 'Void Rifle',
    archetype: 'Gravity Vortex',
    evoId: 'gloom_nova',
    evoName: 'Gloom Nova',
    evoPassiveId: 'exo_bracer',
    evoPassiveName: 'Exo-Bracer',
    baseDamage: 36,
    cooldown: 1.65,
    desc: 'Launches gravity black holes that pull swarms inward and crush them. EVO: deploys protective energy domes.'
  }
};

export const ACTIVE_SKILLS = {
  drone_a: {
    id: 'drone_a',
    name: 'Type-A Striker Pod',
    evoId: 'destroyer',
    evoName: 'Destroyer',
    evoPassiveId: 'drone_b',
    evoHint: 'Type-B Cover Pod',
    baseDamage: 22,
    cooldown: 1.4,
    desc: 'Autonomous white-amber pod launching arcing micro-missiles. Fuses with Type-B Pod into Destroyer, freeing 1 slot.'
  },
  drone_b: {
    id: 'drone_b',
    name: 'Type-B Cover Pod',
    evoId: 'destroyer',
    evoName: 'Destroyer',
    evoPassiveId: 'drone_a',
    evoHint: 'Type-A Striker Pod',
    baseDamage: 22,
    cooldown: 1.4,
    desc: 'Autonomous cyan-black pod firing rapid seeker rockets. Fuses with Type-A Pod into Destroyer, freeing 1 slot.'
  },
  guardian: {
    id: 'guardian',
    name: 'Kinetic Spinners',
    evoId: 'defender',
    evoName: 'Sentinel Defender',
    evoPassiveId: 'exo_bracer',
    evoHint: 'Exo-Bracer',
    baseDamage: 26,
    cooldown: 4.0,
    desc: 'Spinning armored blades orbit you, knocking back hordes and slicing enemy bullets.'
  },
  soccer_ball: {
    id: 'soccer_ball',
    name: 'Ricochet Sphere',
    evoId: 'quantum_ball',
    evoName: 'Quantum Core',
    evoPassiveId: 'sports_boots',
    evoHint: 'Kinetic Boots',
    baseDamage: 34,
    cooldown: 2.3,
    desc: 'High-velocity kinetic spheres ricochet repeatedly off screen boundaries.'
  },
  lightning: {
    id: 'lightning',
    name: 'Arc Emitter',
    evoId: 'supercell',
    evoName: 'Supercell Storm',
    evoPassiveId: 'energy_cube',
    evoHint: 'Energy Cube',
    baseDamage: 52,
    cooldown: 2.1,
    desc: 'Calls vertical sky-lightning bolts down onto priority elites and dense packs.'
  },
  rpg: {
    id: 'rpg',
    name: 'Heavy Bazooka',
    evoId: 'sharkmaw',
    evoName: 'Hellfire Salvo',
    evoPassiveId: 'he_fuel',
    evoHint: 'HE Fuel',
    baseDamage: 68,
    cooldown: 2.7,
    desc: 'Fires bunker-buster rockets that detonate in wide shrapnel shockwaves.'
  },
  molotov: {
    id: 'molotov',
    name: 'Thermite Flask',
    evoId: 'fuel_barrel',
    evoName: 'Inferno Barrel',
    evoPassiveId: 'oil_bond',
    evoHint: 'Fuel Bond',
    baseDamage: 18,
    cooldown: 2.5,
    desc: 'Hurls incendiary flasks that leave scorching napalm pools over enemy approach lanes.'
  }
};

export const PASSIVE_SUPPLIES = {
  hi_power_bullet: {
    id: 'hi_power_bullet',
    name: 'Hi-Power Rounds',
    statDesc: '+12% All Attack Damage per rank',
    evoFor: 'Shotgun, Revolver'
  },
  energy_cube: {
    id: 'energy_cube',
    name: 'Energy Cube',
    statDesc: '-8% Skill Cooldown & Reload time per rank',
    evoFor: 'Arc Emitter'
  },
  he_fuel: {
    id: 'he_fuel',
    name: 'HE Fuel',
    statDesc: '+10% Attack Radius & Range per rank',
    evoFor: 'Heavy Bazooka'
  },
  exo_bracer: {
    id: 'exo_bracer',
    name: 'Exo-Bracer',
    statDesc: '+12% Skill Effect Duration per rank',
    evoFor: 'Singularity Rifle, Spinners'
  },
  sports_boots: {
    id: 'sports_boots',
    name: 'Kinetic Boots',
    statDesc: '+8% Move Speed per rank',
    evoFor: 'Ricochet Sphere'
  },
  kineti_scroll: {
    id: 'kineti_scroll',
    name: 'Tactical Scroll',
    statDesc: '+10% Biofuel XP Gain & Proj Speed per rank',
    evoFor: 'Shadow Kunai'
  },
  oil_bond: {
    id: 'oil_bond',
    name: 'Fuel Bond',
    statDesc: '+12% Gold Gain & +6% Damage per rank',
    evoFor: 'Thermite Flask'
  }
};

export const ARMORY_UPGRADES = {
  atk: { id: 'atk', name: 'Ballistic Core', maxRank: 10, baseCost: 120, costStep: 90, bonusDesc: '+10% Base ATK per rank' },
  hp: { id: 'hp', name: 'Kevlar Plating', maxRank: 10, baseCost: 100, costStep: 80, bonusDesc: '+18% Max HP per rank' },
  speed: { id: 'speed', name: 'Servo Striders', maxRank: 8, baseCost: 140, costStep: 110, bonusDesc: '+6% Move Speed per rank' },
  magnet: { id: 'magnet', name: 'Biofuel Coil', maxRank: 8, baseCost: 110, costStep: 85, bonusDesc: '+20% Pickup Magnet per rank' }
};

export const CHAPTER_TITLES = [
  'District 9 Lockdown',
  'Metro Rail Yard',
  'Harbor Oil Terminal',
  'Downtown Spire Grid'
];

function survClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function survDist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function createSurvivorRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function survNextId(state, prefix) {
  state._seq = (state._seq || 100) + 1;
  return `${prefix}-${state._seq}`;
}

export const TALENT_UPGRADES = {
  vitality: { id: 'vitality', name: 'Iron Vitality', maxRank: 5, baseCost: 150, costStep: 120, bonusDesc: '+12% Max HP per rank' },
  greed: { id: 'greed', name: 'Scavenger Instinct', maxRank: 5, baseCost: 180, costStep: 140, bonusDesc: '+15% Gold Gain per rank' },
  crit: { id: 'crit', name: 'Precision Optics', maxRank: 5, baseCost: 200, costStep: 160, bonusDesc: '+4% Crit Chance per rank' },
  magnetism: { id: 'magnetism', name: 'Vacuum Core', maxRank: 5, baseCost: 160, costStep: 130, bonusDesc: '+15% XP Magnet per rank' }
};

export function createInitialSurvivorMeta() {
  return {
    gold: 400,
    blueprints: 5,
    selectedWeaponId: 'shotgun',
    highestChapterUnlocked: 1,
    armoryRanks: { atk: 0, hp: 0, speed: 0, magnet: 0 },
    talentRanks: { vitality: 0, greed: 0, crit: 0, magnetism: 0 },
    victories: 0,
    runsPlayed: 0,
    totalKills: 0,
    bestSurvivalSec: 0
  };
}

export function selectPrimaryWeapon(meta, weaponId) {
  if (!PRIMARY_WEAPONS[weaponId]) {
    return { ok: false, reason: 'Unknown primary weapon', meta };
  }
  return {
    ok: true,
    meta: { ...meta, selectedWeaponId: weaponId }
  };
}

export function purchaseArmoryUpgrade(meta, key) {
  const spec = ARMORY_UPGRADES[key];
  if (!spec) {
    return { ok: false, reason: 'Unknown armory upgrade', meta };
  }
  const rank = meta.armoryRanks?.[key] || 0;
  if (rank >= spec.maxRank) {
    return { ok: false, reason: 'Already at max rank', meta };
  }
  const cost = spec.baseCost + rank * spec.costStep;
  const bpCost = Math.floor(rank / 2);
  if ((meta.gold || 0) < cost) {
    return { ok: false, reason: `Need ${cost} Gold`, meta };
  }
  if ((meta.blueprints || 0) < bpCost) {
    return { ok: false, reason: `Need ${bpCost} Blueprints`, meta };
  }
  return {
    ok: true,
    meta: {
      ...meta,
      gold: meta.gold - cost,
      blueprints: meta.blueprints - bpCost,
      armoryRanks: { ...meta.armoryRanks, [key]: rank + 1 }
    }
  };
}

export function purchaseTalentRank(meta, key) {
  const spec = TALENT_UPGRADES[key];
  if (!spec) {
    return { ok: false, reason: 'Unknown talent upgrade', meta };
  }
  const talentRanks = meta.talentRanks || {};
  const rank = talentRanks[key] || 0;
  if (rank >= spec.maxRank) {
    return { ok: false, reason: 'Already at max rank', meta };
  }
  const cost = spec.baseCost + rank * spec.costStep;
  if ((meta.gold || 0) < cost) {
    return { ok: false, reason: `Need ${cost} Gold`, meta };
  }
  return {
    ok: true,
    meta: {
      ...meta,
      gold: meta.gold - cost,
      talentRanks: { ...talentRanks, [key]: rank + 1 }
    }
  };
}

export function rollLuckyChestCount(rng = Math.random) {
  const r = rng();
  if (r >= 0.92) return 5;
  if (r >= 0.65) return 3;
  return 1;
}

export function recordRunSummary(meta, runState) {
  const won = runState?.runStatus === 'victory';
  const ch = Math.max(1, Number(runState?.chapter) || 1);
  const survSec = Math.round(runState?.chapterTime || 0);
  const kills = Math.max(0, Math.round(runState?.kills || 0));
  const goldEarned = Math.max(0, Math.round(runState?.goldEarned || 0)) + (won ? 280 * ch : 40);
  const bpEarned = Math.max(0, Math.round(runState?.blueprintsEarned || 0)) + (won ? 3 + ch : 1);

  return {
    ...meta,
    gold: (meta.gold || 0) + goldEarned,
    blueprints: (meta.blueprints || 0) + bpEarned,
    victories: (meta.victories || 0) + (won ? 1 : 0),
    runsPlayed: (meta.runsPlayed || 0) + 1,
    totalKills: (meta.totalKills || 0) + kills,
    bestSurvivalSec: Math.max(meta.bestSurvivalSec || 0, survSec),
    highestChapterUnlocked: won
      ? Math.max(meta.highestChapterUnlocked || 1, Math.min(CHAPTER_TITLES.length, ch + 1))
      : (meta.highestChapterUnlocked || 1)
  };
}

function recalcPlayerMultipliers(state) {
  const ranks = state.armoryRanks || { atk: 0, hp: 0, speed: 0, magnet: 0 };
  const tr = state.talentRanks || { vitality: 0, greed: 0, crit: 0, magnetism: 0 };
  const ps = state.passiveSupplies || {};
  const rBullet = ps.hi_power_bullet?.stars || 0;
  const rCube = ps.energy_cube?.stars || 0;
  const rFuel = ps.he_fuel?.stars || 0;
  const rBracer = ps.exo_bracer?.stars || 0;
  const rBoots = ps.sports_boots?.stars || 0;
  const rScroll = ps.kineti_scroll?.stars || 0;
  const rOil = ps.oil_bond?.stars || 0;

  const p = state.player;
  const prevMaxHp = p.maxHp || 240;
  p.maxHp = Math.round(240 * (1 + (ranks.hp || 0) * 0.18 + (tr.vitality || 0) * 0.12));
  if (p.maxHp > prevMaxHp) {
    p.hp = Math.min(p.maxHp, p.hp + (p.maxHp - prevMaxHp));
  }
  p.atkMult = Number(((1 + (ranks.atk || 0) * 0.10) * (1 + rBullet * 0.12 + rOil * 0.06)).toFixed(3));
  p.cdMult = Number(Math.max(0.45, 1 - rCube * 0.08).toFixed(3));
  p.areaMult = Number((1 + rFuel * 0.10).toFixed(3));
  p.durMult = Number((1 + rBracer * 0.12).toFixed(3));
  p.baseSpeed = Number((4.8 * (1 + (ranks.speed || 0) * 0.06) * (1 + rBoots * 0.08)).toFixed(3));
  p.projSpeedMult = Number((1 + rScroll * 0.10).toFixed(3));
  p.xpMult = Number((1 + rScroll * 0.10).toFixed(3));
  p.goldMult = Number((1 + rOil * 0.12 + (tr.greed || 0) * 0.15).toFixed(3));
  p.critChance = Number(((tr.crit || 0) * 0.04).toFixed(3));
  p.magnetRadius = Number((2.4 * (1 + (ranks.magnet || 0) * 0.20 + (tr.magnetism || 0) * 0.15)).toFixed(3));
}

export function createSurvivorRunState({ meta = createInitialSurvivorMeta(), chapter = 1, seed = 101 } = {}) {
  const safeWeapon = PRIMARY_WEAPONS[meta?.selectedWeaponId] ? meta.selectedWeaponId : 'shotgun';
  const wSpec = PRIMARY_WEAPONS[safeWeapon];
  const ch = survClamp(Math.round(Number(chapter) || 1), 1, CHAPTER_TITLES.length);
  const rng = createSurvivorRng(seed + ch * 97);

  const state = {
    _seq: 100,
    _rng: rng,
    seed,
    chapter: ch,
    chapterTitle: CHAPTER_TITLES[ch - 1] || `Sector ${ch}`,
    chapterTime: 0,
    realTime: 0,
    runStatus: 'playing',
    armoryRanks: { ...(meta?.armoryRanks || { atk: 0, hp: 0, speed: 0, magnet: 0 }) },
    talentRanks: { vitality: 0, greed: 0, crit: 0, magnetism: 0, ...(meta?.talentRanks || {}) },
    kills: 0,
    goldEarned: 0,
    blueprintsEarned: 0,
    nextBossIndex: 0,
    nextHordeRushIndex: 0,
    defeatedBosses: [],
    comboCount: 0,
    comboTimer: 0,
    bestCombo: 0,
    overdriveTimer: 0,
    overdriveThresholdNext: 50,
    _fxEventCount: 0,
    spawnTimer: 0.25,
    eliteTimer: 28,
    crateTimer: 9,
    player: {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      radius: 0.48,
      hp: 260,
      maxHp: 260,
      baseSpeed: 4.8,
      atkMult: 1,
      cdMult: 1,
      areaMult: 1,
      durMult: 1,
      projSpeedMult: 1,
      xpMult: 1,
      goldMult: 1,
      critChance: 0,
      magnetRadius: 2.4,
      level: 1,
      xp: 0,
      xpToNext: 15,
      hitInvuln: 0,
      primaryWeaponId: safeWeapon,
      clipAmmo: 6,
      maxClip: 6,
      reloadTimer: 0,
      reloadDuration: 1.35,
      shieldDome: false,
      orbiterAngle: 0
    },
    activeSkills: {
      [safeWeapon]: {
        id: safeWeapon,
        name: wSpec.name,
        stars: 1,
        isEvo: false,
        isPrimary: true,
        evoId: wSpec.evoId,
        evoName: wSpec.evoName,
        evoPassiveId: wSpec.evoPassiveId,
        timer: 0.15
      }
    },
    passiveSupplies: {},
    enemies: [],
    boss: null,
    bossCage: null,
    projectiles: [],
    enemyProjectiles: [],
    zones: [],
    orbiters: [],
    pickups: [],
    crates: [],
    damageDealt: { [safeWeapon]: 0 },
    pendingDraft: null,
    pendingChest: null,
    events: []
  };

  recalcPlayerMultipliers(state);
  state.player.hp = state.player.maxHp;

  // Seed initial crates & lively opening encirclement so second 1 already feels like a horde survivor
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.4;
    state.crates.push({
      id: survNextId(state, 'crt'),
      x: Math.cos(ang) * 8.2,
      y: Math.sin(ang) * 8.2,
      hp: 35,
      maxHp: 35
    });
  }
  for (let i = 0; i < 16; i++) {
    const ang = (i / 16) * Math.PI * 2 + 0.18;
    const dist = 7.4 + (i % 3) * 1.4;
    const kind = i % 5 === 0 ? 'runner' : 'walker';
    state.enemies.push(makeEnemy(state, kind, Math.cos(ang) * dist, Math.sin(ang) * dist));
  }

  return state;
}

function makeEnemy(state, kind, x, y, waveScale = 1) {
  const chScale = 1 + (state.chapter - 1) * 0.45;
  const scale = chScale * waveScale;
  if (kind === 'runner') {
    return {
      id: survNextId(state, 'rn'),
      kind: 'runner',
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      kbVx: 0,
      kbVy: 0,
      radius: 0.36,
      hp: Math.round(24 * scale),
      maxHp: Math.round(24 * scale),
      speed: 2.95 + Math.min(1.0, state.chapterTime / 260),
      damage: Math.round(9 * chScale),
      hitFlash: 0
    };
  }
  if (kind === 'spitter') {
    return {
      id: survNextId(state, 'sp'),
      kind: 'spitter',
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      kbVx: 0,
      kbVy: 0,
      radius: 0.44,
      hp: Math.round(46 * scale),
      maxHp: Math.round(46 * scale),
      speed: 2.35,
      damage: Math.round(14 * chScale),
      hitFlash: 0,
      shootTimer: 2.2
    };
  }
  if (kind === 'elite') {
    return {
      id: survNextId(state, 'el'),
      kind: 'elite',
      name: 'Armored Ravager',
      x,
      y,
      prevX: x,
      prevY: y,
      vx: 0,
      vy: 0,
      kbVx: 0,
      kbVy: 0,
      radius: 0.68,
      hp: Math.round(280 * scale),
      maxHp: Math.round(280 * scale),
      speed: 2.25,
      damage: Math.round(22 * chScale),
      hitFlash: 0
    };
  }
  return {
    id: survNextId(state, 'wk'),
    kind: 'walker',
    x,
    y,
    prevX: x,
    prevY: y,
    vx: 0,
    vy: 0,
    kbVx: 0,
    kbVy: 0,
    radius: 0.44,
    hp: Math.round(36 * scale),
    maxHp: Math.round(36 * scale),
    speed: 1.95 + Math.min(0.95, state.chapterTime / 300),
    damage: Math.round(10 * chScale),
    hitFlash: 0
  };
}

function makeBoss(state, idx) {
  const chScale = 1 + (state.chapter - 1) * 0.5;
  const defs = [
    { name: 'Ironclad Juggernaut', hp: 1650, speed: 2.5, damage: 28, pattern: 'charge' },
    { name: 'Plague Broodmother', hp: 2900, speed: 2.65, damage: 34, pattern: 'barrage' },
    { name: 'Omega Mech-Titan', hp: 4600, speed: 2.75, damage: 42, pattern: 'hybrid' }
  ];
  const d = defs[survClamp(idx, 0, defs.length - 1)];
  const bx = state.player.x;
  const by = state.player.y - 6.8;
  return {
    id: survNextId(state, 'boss'),
    kind: 'boss',
    name: d.name,
    pattern: d.pattern,
    x: bx,
    y: by,
    prevX: bx,
    prevY: by,
    vx: 0,
    vy: 0,
    kbVx: 0,
    kbVy: 0,
    radius: 0.96,
    hp: Math.round(d.hp * chScale),
    maxHp: Math.round(d.hp * chScale),
    speed: d.speed,
    damage: Math.round(d.damage * chScale),
    hitFlash: 0,
    actionTimer: 2.4,
    telegraph: null,
    dashVx: 0,
    dashVy: 0,
    dashTimer: 0
  };
}

function getQualifiedEvoOptions(state) {
  const evos = [];
  for (const [id, sk] of Object.entries(state.activeSkills)) {
    if (sk.isEvo || sk.stars < 5) continue;
    if (id === 'drone_a' || id === 'drone_b') continue;
    const spec = sk.isPrimary ? PRIMARY_WEAPONS[id] : ACTIVE_SKILLS[id];
    if (!spec) continue;
    const needPassive = spec.evoPassiveId;
    if ((state.passiveSupplies[needPassive]?.stars || 0) >= 1) {
      evos.push({
        id,
        slotType: 'evo',
        name: spec.evoName,
        desc: `EVO Breakthrough! Upgrades ${spec.name} into ${spec.evoName}.`,
        stars: 6,
        maxStars: 6,
        isEvo: true,
        evoHint: PASSIVE_SUPPLIES[needPassive]?.name || ''
      });
    }
  }
  const da = state.activeSkills.drone_a;
  const db = state.activeSkills.drone_b;
  if (da && db && !da.isEvo && !db.isEvo && da.stars >= 5 && db.stars >= 5) {
    evos.push({
      id: 'destroyer',
      slotType: 'evo',
      name: 'Destroyer',
      desc: 'Fuses Type-A & Type-B Pods into Destroyer, freeing 1 active weapon slot!',
      stars: 6,
      maxStars: 6,
      isEvo: true,
      consumesSkills: ['drone_a', 'drone_b'],
      evoHint: 'Fuses Pod A + Pod B'
    });
  }
  return evos;
}

function buildDraftOptions(state) {
  const pool = [];
  const evos = getQualifiedEvoOptions(state);
  const activeCount = Object.keys(state.activeSkills).length;
  const passiveCount = Object.keys(state.passiveSupplies).length;

  for (const [id, sk] of Object.entries(state.activeSkills)) {
    if (!sk.isEvo && sk.stars < 5) {
      const spec = sk.isPrimary ? PRIMARY_WEAPONS[id] : ACTIVE_SKILLS[id];
      pool.push({
        id,
        slotType: 'active',
        name: spec.name,
        desc: `Star ${sk.stars + 1}: +25% output & multi-shot scaling.`,
        stars: sk.stars + 1,
        maxStars: 5,
        isEvo: false,
        evoHint: spec.evoHint || spec.evoPassiveName || ''
      });
    }
  }

  if (activeCount < 6) {
    for (const [id, spec] of Object.entries(ACTIVE_SKILLS)) {
      if (state.activeSkills[id]) continue;
      if ((id === 'drone_a' || id === 'drone_b') && state.activeSkills.destroyer) continue;
      pool.push({
        id,
        slotType: 'active',
        name: spec.name,
        desc: spec.desc,
        stars: 1,
        maxStars: 5,
        isEvo: false,
        evoHint: spec.evoHint
      });
    }
  }

  for (const [id, sup] of Object.entries(state.passiveSupplies)) {
    if (sup.stars < 5) {
      const spec = PASSIVE_SUPPLIES[id];
      pool.push({
        id,
        slotType: 'passive',
        name: spec.name,
        desc: spec.statDesc,
        stars: sup.stars + 1,
        maxStars: 5,
        isEvo: false,
        evoHint: spec.evoFor
      });
    }
  }

  if (passiveCount < 6) {
    for (const [id, spec] of Object.entries(PASSIVE_SUPPLIES)) {
      if (state.passiveSupplies[id]) continue;
      pool.push({
        id,
        slotType: 'passive',
        name: spec.name,
        desc: spec.statDesc,
        stars: 1,
        maxStars: 5,
        isEvo: false,
        evoHint: spec.evoFor
      });
    }
  }

  // Shuffle remaining candidates deterministically
  const shuffled = [...pool];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(state._rng() * (i + 1));
    const tmp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = tmp;
  }

  const picked = [];
  for (const e of evos) {
    if (picked.length < 3) picked.push(e);
  }
  for (const item of shuffled) {
    if (picked.length >= 3) break;
    if (!picked.some((p) => p.id === item.id && p.slotType === item.slotType)) {
      picked.push(item);
    }
  }
  while (picked.length < 3) {
    if (!picked.some((p) => p.id === 'bonus_heal')) {
      picked.push({
        id: 'bonus_heal',
        slotType: 'bonus',
        name: 'Emergency Medkit',
        desc: 'Restore 40% Max HP immediately.',
        stars: 1,
        maxStars: 1,
        isEvo: false
      });
    } else {
      picked.push({
        id: 'bonus_gold',
        slotType: 'bonus',
        name: 'Supply Cache (+120 Gold)',
        desc: 'Receive +120 Gold for Armory upgrades.',
        stars: 1,
        maxStars: 1,
        isEvo: false
      });
    }
  }
  return picked;
}

function applyUpgradeOption(state, option) {
  if (!option) return;
  if (option.slotType === 'evo') {
    if (option.id === 'destroyer') {
      delete state.activeSkills.drone_a;
      delete state.activeSkills.drone_b;
      state.activeSkills.destroyer = {
        id: 'destroyer',
        name: 'Destroyer',
        stars: 6,
        isEvo: true,
        isPrimary: false,
        timer: 0.1
      };
      state.damageDealt.destroyer = state.damageDealt.destroyer || 0;
    } else if (state.activeSkills[option.id]) {
      const sk = state.activeSkills[option.id];
      sk.stars = 6;
      sk.isEvo = true;
      sk.name = option.name;
      sk.timer = Math.min(sk.timer || 0, 0.1);
    }
    state.events.push({ type: 'evoUnlocked', name: option.name });
  } else if (option.slotType === 'active') {
    const existing = state.activeSkills[option.id];
    if (existing) {
      existing.stars = Math.min(5, existing.stars + 1);
    } else if (Object.keys(state.activeSkills).length < 6) {
      const spec = ACTIVE_SKILLS[option.id];
      if (spec) {
        state.activeSkills[option.id] = {
          id: option.id,
          name: spec.name,
          stars: 1,
          isEvo: false,
          isPrimary: false,
          evoId: spec.evoId,
          evoName: spec.evoName,
          evoPassiveId: spec.evoPassiveId,
          timer: 0.25
        };
        state.damageDealt[option.id] = state.damageDealt[option.id] || 0;
      }
    }
  } else if (option.slotType === 'passive') {
    const existing = state.passiveSupplies[option.id];
    if (existing) {
      existing.stars = Math.min(5, existing.stars + 1);
    } else if (Object.keys(state.passiveSupplies).length < 6) {
      const spec = PASSIVE_SUPPLIES[option.id];
      if (spec) {
        state.passiveSupplies[option.id] = { id: option.id, name: spec.name, stars: 1 };
      }
    }
  } else if (option.id === 'bonus_heal') {
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + Math.round(state.player.maxHp * 0.4));
  } else if (option.id === 'bonus_gold') {
    state.goldEarned += 120;
  }
  recalcPlayerMultipliers(state);
}

export function chooseDraftOption(state, optionId) {
  if (!state.pendingDraft) {
    return { ok: false, reason: 'No active draft' };
  }
  const opt = state.pendingDraft.options.find((o) => o.id === optionId) || state.pendingDraft.options[0];
  applyUpgradeOption(state, opt);
  state.pendingDraft = null;
  return { ok: true, chosen: opt };
}

function buildChestDrop(state) {
  const rolls = rollLuckyChestCount(state._rng);
  const rewards = [];
  for (let i = 0; i < rolls; i++) {
    const evos = getQualifiedEvoOptions(state).filter(
      (e) => !rewards.some((rw) => rw.id === e.id)
    );
    if (evos.length > 0) {
      rewards.push(evos[0]);
      applyUpgradeOption(state, evos[0]);
      continue;
    }
    const ownedPool = [];
    for (const [id, sk] of Object.entries(state.activeSkills)) {
      if (!sk.isEvo && sk.stars < 5) {
        const spec = sk.isPrimary ? PRIMARY_WEAPONS[id] : ACTIVE_SKILLS[id];
        ownedPool.push({
          id,
          slotType: 'active',
          name: spec.name,
          desc: `Star ${sk.stars + 1}`,
          stars: sk.stars + 1,
          maxStars: 5,
          isEvo: false
        });
      }
    }
    for (const [id, sup] of Object.entries(state.passiveSupplies)) {
      if (sup.stars < 5) {
        const spec = PASSIVE_SUPPLIES[id];
        ownedPool.push({
          id,
          slotType: 'passive',
          name: spec.name,
          desc: `Star ${sup.stars + 1}`,
          stars: sup.stars + 1,
          maxStars: 5,
          isEvo: false
        });
      }
    }
    if (ownedPool.length > 0) {
      const pick = ownedPool[Math.floor(state._rng() * ownedPool.length)];
      rewards.push(pick);
      applyUpgradeOption(state, pick);
    } else {
      const bonus = {
        id: 'bonus_gold',
        slotType: 'bonus',
        name: 'Gold Reserve (+150)',
        desc: '+150 Gold',
        stars: 1,
        maxStars: 1,
        isEvo: false
      };
      rewards.push(bonus);
      state.goldEarned += 150;
    }
  }
  return { rolls, rewards };
}

export function claimSupplyChest(state) {
  if (!state.pendingChest) {
    return { ok: false, reason: 'No active supply chest' };
  }
  const chest = state.pendingChest;
  state.pendingChest = null;
  return { ok: true, chest };
}

function findNearestEnemy(state, maxDist = 18) {
  let best = null;
  let bestD = maxDist;
  for (const e of state.enemies) {
    const d = survDist(state.player.x, state.player.y, e.x, e.y);
    if (d < bestD) {
      bestD = d;
      best = e;
    }
  }
  return best;
}

function pushFxEvent(state, ev) {
  if ((state._fxEventCount || 0) >= MAX_FX_EVENTS_PER_STEP) return;
  state._fxEventCount = (state._fxEventCount || 0) + 1;
  state.events.push(ev);
}

function damageEnemy(state, e, dmg, skillId, kbX = 0, kbY = 0) {
  if (!e || e.hp <= 0) return;
  const critRoll = (state.player?.critChance || 0) > 0 && state._rng() < state.player.critChance;
  const amount = Math.max(1, Math.round(critRoll ? dmg * 1.65 : dmg));
  e.hp -= amount;
  e.hitFlash = 0.11;
  state.damageDealt[skillId] = (state.damageDealt[skillId] || 0) + amount;
  if (e.kind !== 'boss') {
    e.kbVx += kbX;
    e.kbVy += kbY;
  } else {
    e.kbVx += kbX * 0.12;
    e.kbVy += kbY * 0.12;
  }
  pushFxEvent(state, {
    type: 'fxHit',
    x: e.x,
    y: e.y,
    amount,
    crit: critRoll || amount >= 75 || e.kind === 'boss' || e.kind === 'elite'
  });
}

function fireWeaponOrSkill(state, id, sk, viewHalfW, viewHalfH) {
  const p = state.player;
  const atk = p.atkMult;
  const pspeed = p.projSpeedMult;
  const stars = sk.stars || 1;
  const starScale = 1 + (stars - 1) * 0.24;

  if (id === 'shotgun') {
    if (sk.isEvo) {
      // Vulcan Minigun: continuous piercing stream along facingDir
      const spread = (state._rng() - 0.5) * 0.16;
      const baseAng = Math.atan2(p.facingY, p.facingX) + spread;
      state.projectiles.push({
        id: survNextId(state, 'pr'),
        skillId: 'shotgun',
        kind: 'gatling',
        x: p.x + Math.cos(baseAng) * 0.55,
        y: p.y + Math.sin(baseAng) * 0.55,
        vx: Math.cos(baseAng) * 20 * pspeed,
        vy: Math.sin(baseAng) * 20 * pspeed,
        radius: 0.26 * p.areaMult,
        damage: 24 * atk,
        pierce: 4,
        knockback: 2.2,
        ttl: 0.72
      });
      pushFxEvent(state, { type: 'fxShot', x: p.x + Math.cos(baseAng) * 0.65, y: p.y + Math.sin(baseAng) * 0.65, ang: baseAng, heavy: false });
      return 0.11 * p.cdMult;
    }
    const count = 3 + stars;
    const baseAng = Math.atan2(p.facingY, p.facingX);
    for (let i = 0; i < count; i++) {
      const frac = count === 1 ? 0 : (i / (count - 1) - 0.5);
      const ang = baseAng + frac * 0.56;
      state.projectiles.push({
        id: survNextId(state, 'pr'),
        skillId: 'shotgun',
        kind: 'pellet',
        x: p.x + Math.cos(ang) * 0.5,
        y: p.y + Math.sin(ang) * 0.5,
        vx: Math.cos(ang) * 14.5 * pspeed,
        vy: Math.sin(ang) * 14.5 * pspeed,
        radius: 0.24 * p.areaMult,
        damage: 20 * starScale * atk,
        pierce: 2,
        knockback: 5.5,
        ttl: 0.62
      });
    }
    pushFxEvent(state, { type: 'fxShot', x: p.x + Math.cos(baseAng) * 0.6, y: p.y + Math.sin(baseAng) * 0.6, ang: baseAng, heavy: true });
    return 1.0 * p.cdMult;
  }

  if (id === 'revolver') {
    if (p.reloadTimer > 0) return 0.05;
    if (p.clipAmmo <= 0) {
      p.reloadTimer = p.reloadDuration * p.cdMult;
      return 0.05;
    }
    p.clipAmmo -= 1;
    const baseAng = Math.atan2(p.facingY, p.facingX);
    const barrels = sk.isEvo ? 2 : 1;
    for (let b = 0; b < barrels; b++) {
      const ang = baseAng + (barrels === 2 ? (b === 0 ? -0.07 : 0.07) : 0);
      state.projectiles.push({
        id: survNextId(state, 'pr'),
        skillId: 'revolver',
        kind: sk.isEvo ? 'reaper_slug' : 'slug',
        x: p.x + Math.cos(ang) * 0.55,
        y: p.y + Math.sin(ang) * 0.55,
        vx: Math.cos(ang) * 21 * pspeed,
        vy: Math.sin(ang) * 21 * pspeed,
        radius: 0.30 * p.areaMult,
        damage: (sk.isEvo ? 95 : 58 * starScale) * atk,
        pierce: sk.isEvo ? 5 : 3,
        knockback: 4.0,
        explosive: sk.isEvo,
        ttl: 0.85
      });
    }
    pushFxEvent(state, { type: 'fxShot', x: p.x + Math.cos(baseAng) * 0.65, y: p.y + Math.sin(baseAng) * 0.65, ang: baseAng, heavy: true });
    if (p.clipAmmo <= 0) {
      p.reloadTimer = p.reloadDuration * p.cdMult;
    }
    return (sk.isEvo ? 0.20 : 0.36) * p.cdMult;
  }

  if (id === 'kunai') {
    const target = findNearestEnemy(state, 16);
    const baseAng = target
      ? Math.atan2(target.y - p.y, target.x - p.x)
      : Math.atan2(p.facingY, p.facingX);
    const count = sk.isEvo ? 2 : (stars >= 4 ? 3 : stars >= 2 ? 2 : 1);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.14;
      state.projectiles.push({
        id: survNextId(state, 'pr'),
        skillId: 'kunai',
        kind: sk.isEvo ? 'shuriken' : 'kunai',
        x: p.x + Math.cos(ang) * 0.4,
        y: p.y + Math.sin(ang) * 0.4,
        vx: Math.cos(ang) * 16.5 * pspeed,
        vy: Math.sin(ang) * 16.5 * pspeed,
        radius: 0.24 * p.areaMult,
        damage: (sk.isEvo ? 42 : 28 * starScale) * atk,
        pierce: sk.isEvo ? 4 : 1,
        knockback: 1.5,
        homing: true,
        ttl: 1.15
      });
    }
    return (sk.isEvo ? 0.13 : Math.max(0.28, 0.68 - stars * 0.06)) * p.cdMult;
  }

  if (id === 'void_gun') {
    const target = findNearestEnemy(state, 12);
    const baseAng = target
      ? Math.atan2(target.y - p.y, target.x - p.x)
      : Math.atan2(p.facingY, p.facingX);
    const vxDist = target ? Math.min(3.6, survDist(p.x, p.y, target.x, target.y) * 0.8) : 3.6;
    const zx = p.x + Math.cos(baseAng) * vxDist;
    const zy = p.y + Math.sin(baseAng) * vxDist;
    const rad = (sk.isEvo ? 3.1 : 2.35 + stars * 0.12) * p.areaMult;
    state.zones.push({
      id: survNextId(state, 'zn'),
      kind: sk.isEvo ? 'gloom_nova' : 'vortex',
      skillId: 'void_gun',
      x: zx,
      y: zy,
      radius: rad,
      tickTimer: 0.05,
      ttl: (sk.isEvo ? 3.4 : 2.6) * p.durMult,
      damage: (sk.isEvo ? 38 : 22 * starScale) * atk,
      pullStrength: sk.isEvo ? 4.4 : 3.2,
      shieldDome: Boolean(sk.isEvo)
    });
    return (sk.isEvo ? 1.45 : 1.75) * p.cdMult;
  }

  if (id === 'drone_a' || id === 'drone_b' || id === 'destroyer') {
    const count = id === 'destroyer' ? 5 : (1 + Math.ceil(stars / 2));
    const eLen = state.enemies.length;
    const stride = eLen > count ? Math.max(1, Math.floor(eLen / count)) : 1;
    for (let i = 0; i < count; i++) {
      let target = null;
      if (eLen > 0) {
        // Pick closest enemy in a tiny sampled window without allocating/sorting the horde array
        const startIdx = (i * stride) % eLen;
        let bestD = Infinity;
        const checks = Math.min(8, eLen);
        for (let c = 0; c < checks; c++) {
          const cand = state.enemies[(startIdx + c) % eLen];
          const d = (cand.x - p.x) * (cand.x - p.x) + (cand.y - p.y) * (cand.y - p.y);
          if (d < bestD) { bestD = d; target = cand; }
        }
      }
      const ang = target
        ? Math.atan2(target.y - p.y, target.x - p.x) + (state._rng() - 0.5) * 0.3
        : state._rng() * Math.PI * 2;
      state.projectiles.push({
        id: survNextId(state, 'ms'),
        skillId: id,
        kind: id === 'destroyer' ? 'destroyer_missile' : (id === 'drone_a' ? 'missile_a' : 'missile_b'),
        x: p.x + (id === 'drone_a' ? -0.7 : 0.7),
        y: p.y - 0.6,
        vx: Math.cos(ang) * 12.5 * pspeed,
        vy: Math.sin(ang) * 12.5 * pspeed,
        radius: 0.35 * p.areaMult,
        damage: (id === 'destroyer' ? 58 : 24 * starScale) * atk,
        pierce: 1,
        knockback: 2.0,
        homing: true,
        explosive: id === 'destroyer',
        ttl: 1.5
      });
    }
    return (id === 'destroyer' ? 0.32 : Math.max(0.55, 1.35 - stars * 0.12)) * p.cdMult;
  }

  if (id === 'guardian') {
    // Guardian orbiters are maintained continuously in stepSurvivorWorld; this timer manages pulse burst/cd
    return 1.0;
  }

  if (id === 'soccer_ball') {
    const count = sk.isEvo ? 4 : (1 + Math.floor(stars / 2));
    for (let i = 0; i < count; i++) {
      const ang = state._rng() * Math.PI * 2;
      state.projectiles.push({
        id: survNextId(state, 'sb'),
        skillId: 'soccer_ball',
        kind: sk.isEvo ? 'quantum_ball' : 'soccer_ball',
        x: p.x,
        y: p.y,
        vx: Math.cos(ang) * (sk.isEvo ? 13 : 9.5) * pspeed,
        vy: Math.sin(ang) * (sk.isEvo ? 13 : 9.5) * pspeed,
        radius: (sk.isEvo ? 0.42 : 0.34) * p.areaMult,
        damage: (sk.isEvo ? 66 : 32 * starScale) * atk,
        pierce: 99,
        knockback: 2.6,
        bounceViewport: true,
        ttl: 3.4 * p.durMult,
        bouncesLeft: sk.isEvo ? 10 : 6
      });
    }
    return (sk.isEvo ? 1.5 : 2.3) * p.cdMult;
  }

  if (id === 'lightning') {
    const strikes = sk.isEvo ? 6 : (1 + stars);
    const eLen = state.enemies.length;
    for (let i = 0; i < strikes; i++) {
      let target = null;
      if (eLen > 0) {
        for (let tries = 0; tries < 6; tries++) {
          const cand = state.enemies[Math.floor(state._rng() * eLen)];
          if (Math.abs(cand.x - p.x) <= viewHalfW + 1 && Math.abs(cand.y - p.y) <= viewHalfH + 1) {
            target = cand;
            break;
          }
        }
      }
      const sx = target ? target.x : p.x + (state._rng() - 0.5) * 10;
      const sy = target ? target.y : p.y + (state._rng() - 0.5) * 12;
      const rad = (sk.isEvo ? 2.1 : 1.5) * p.areaMult;
      const hitDmg = (sk.isEvo ? 96 : 52 * starScale) * atk;
      forEachEnemyInRadius(sx, sy, rad + 1.0, (e) => {
        if (survDist(sx, sy, e.x, e.y) <= rad + e.radius) {
          damageEnemy(state, e, hitDmg, 'lightning', 0, 0);
        }
      });
      state.zones.push({
        id: survNextId(state, 'lt'),
        kind: 'lightning',
        skillId: 'lightning',
        x: sx,
        y: sy,
        radius: rad,
        tickTimer: 99,
        ttl: 0.32,
        damage: 0,
        pullStrength: 0,
        shieldDome: false
      });
      pushFxEvent(state, { type: 'fxBlast', x: sx, y: sy, radius: rad, kind: 'lightning' });
    }
    return (sk.isEvo ? 1.15 : 2.0) * p.cdMult;
  }

  if (id === 'rpg') {
    const count = sk.isEvo ? 3 : (stars >= 4 ? 2 : 1);
    const target = findNearestEnemy(state, 15);
    const baseAng = target
      ? Math.atan2(target.y - p.y, target.x - p.x)
      : Math.atan2(p.facingY, p.facingX);
    for (let i = 0; i < count; i++) {
      const ang = baseAng + (i - (count - 1) / 2) * 0.25;
      state.projectiles.push({
        id: survNextId(state, 'rk'),
        skillId: 'rpg',
        kind: sk.isEvo ? 'sharkmaw' : 'rpg',
        x: p.x + Math.cos(ang) * 0.5,
        y: p.y + Math.sin(ang) * 0.5,
        vx: Math.cos(ang) * 11 * pspeed,
        vy: Math.sin(ang) * 11 * pspeed,
        radius: 0.36 * p.areaMult,
        damage: (sk.isEvo ? 125 : 68 * starScale) * atk,
        pierce: 1,
        knockback: 4.0,
        explosive: true,
        blastRadius: (sk.isEvo ? 3.2 : 2.3) * p.areaMult,
        ttl: 1.6
      });
    }
    return (sk.isEvo ? 1.6 : 2.6) * p.cdMult;
  }

  if (id === 'molotov') {
    const count = sk.isEvo ? 5 : (1 + Math.ceil(stars / 2));
    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + state._rng() * 0.4;
      const dist = 2.6 + state._rng() * 2.2;
      state.zones.push({
        id: survNextId(state, 'ml'),
        kind: sk.isEvo ? 'fuel_barrel' : 'molotov',
        skillId: 'molotov',
        x: p.x + Math.cos(ang) * dist,
        y: p.y + Math.sin(ang) * dist,
        radius: (sk.isEvo ? 2.5 : 1.75) * p.areaMult,
        tickTimer: 0.1,
        ttl: (sk.isEvo ? 4.2 : 3.2) * p.durMult,
        damage: (sk.isEvo ? 32 : 18 * starScale) * atk,
        pullStrength: 0,
        shieldDome: false
      });
    }
    return (sk.isEvo ? 2.0 : 2.6) * p.cdMult;
  }

  return 1.2;
}

function handleEnemyDeath(state, e) {
  state.kills += 1;
  state.comboCount = (state.comboCount || 0) + 1;
  state.comboTimer = 3.4;
  if (state.comboCount > (state.bestCombo || 0)) {
    state.bestCombo = state.comboCount;
  }
  const nextThr = state.overdriveThresholdNext || 50;
  if (state.comboCount >= nextThr) {
    state.overdriveTimer = 7.0;
    state.overdriveThresholdNext = nextThr < 150 ? 150 : nextThr < 300 ? 300 : nextThr + 200;
    state.events.push({ type: 'overdrive', streak: state.comboCount });
  }

  pushFxEvent(state, {
    type: 'fxDeath',
    x: e.x,
    y: e.y,
    kind: e.kind
  });

  if (e.kind === 'boss') {
    state.defeatedBosses.push(e.name || `Boss ${state.nextBossIndex + 1}`);
    state.goldEarned += Math.round(180 * state.chapter * (state.player.goldMult || 1));
    state.blueprintsEarned += 1;
    state.boss = null;
    state.bossCage = null;
    state.nextBossIndex += 1;
    state.events.push({ type: 'bossDefeated', name: e.name });
    if (state.nextBossIndex >= BOSS_SCHEDULE_SEC.length) {
      state.runStatus = 'victory';
      state.events.push({ type: 'victory' });
    } else {
      state.pendingChest = buildChestDrop(state);
      state.events.push({ type: 'chestDrop', rolls: state.pendingChest.rolls });
    }
    return;
  }

  if (e.kind === 'elite') {
    state.pickups.push({
      id: survNextId(state, 'pk'),
      kind: 'gem_gold',
      x: e.x,
      y: e.y,
      value: 45,
      magnetized: false
    });
    state.pickups.push({
      id: survNextId(state, 'pk'),
      kind: 'gold',
      x: e.x + 0.35,
      y: e.y,
      value: 35,
      magnetized: false
    });
  } else {
    const kind = e.kind === 'spitter' ? 'gem_blue' : (e.kind === 'runner' ? 'gem_green' : (state._rng() < 0.28 ? 'gem_blue' : 'gem_green'));
    state.pickups.push({
      id: survNextId(state, 'pk'),
      kind,
      x: e.x,
      y: e.y,
      value: kind === 'gem_blue' ? 12 : 4,
      magnetized: false
    });
  }
}

function consolidatePickups(state) {
  if (state.pickups.length <= MAX_GROUND_GEMS) return;
  const keep = [];
  const mergeable = [];
  const px = state.player.x;
  const py = state.player.y;

  for (let i = 0; i < state.pickups.length; i++) {
    const pk = state.pickups[i];
    if (pk.kind === 'gem_green' || pk.kind === 'gem_blue' || pk.kind === 'gem_gold') {
      if (pk.magnetized) {
        keep.push(pk);
      } else {
        mergeable.push(pk);
      }
    } else {
      keep.push(pk);
    }
  }

  const maxGemsAllowed = Math.max(20, MAX_GROUND_GEMS - keep.length);
  if (mergeable.length <= maxGemsAllowed) return;

  // Merge farthest gems first into higher-value gold/blue gems while preserving EXACT total XP
  mergeable.sort((a, b) => {
    const da = (a.x - px) * (a.x - px) + (a.y - py) * (a.y - py);
    const db = (b.x - px) * (b.x - px) + (b.y - py) * (b.y - py);
    return da - db;
  });

  while (mergeable.length > maxGemsAllowed && mergeable.length >= 2) {
    const a = mergeable.pop();
    const b = mergeable.pop();
    const combinedVal = (a.value || 0) + (b.value || 0);
    const nextKind = combinedVal >= 24 ? 'gem_gold' : combinedVal >= 8 ? 'gem_blue' : 'gem_green';
    keep.push({
      id: a.id,
      kind: nextKind,
      x: (a.x + b.x) * 0.5,
      y: (a.y + b.y) * 0.5,
      value: combinedVal,
      magnetized: false
    });
    if (keep.length + mergeable.length <= MAX_GROUND_GEMS) break;
  }

  for (let i = 0; i < mergeable.length; i++) keep.push(mergeable[i]);

  // If still above cap (e.g. huge single flood), fold remaining tail pairs into keep
  while (keep.length > MAX_GROUND_GEMS) {
    let idxA = -1;
    let idxB = -1;
    for (let i = keep.length - 1; i >= 0; i--) {
      if (keep[i].kind.startsWith('gem_')) {
        if (idxA === -1) idxA = i;
        else { idxB = i; break; }
      }
    }
    if (idxA === -1 || idxB === -1) break;
    const gA = keep[idxA];
    const gB = keep[idxB];
    gB.value = (gB.value || 0) + (gA.value || 0);
    gB.kind = gB.value >= 24 ? 'gem_gold' : gB.value >= 8 ? 'gem_blue' : 'gem_green';
    keep.splice(idxA, 1);
  }

  state.pickups = keep;
}

export function stepSurvivorWorld(state, dt, input = {}) {
  if (!state || state.runStatus !== 'playing' || state.pendingDraft || state.pendingChest) {
    return state;
  }
  const stepDt = Math.max(0.001, Math.min(0.1, Number(dt) || 0.016));
  const viewHalfW = Number(input.viewHalfW) || 10.5;
  const viewHalfH = Number(input.viewHalfH) || 18.0;
  state.events = [];
  state._fxEventCount = 0;
  state.realTime += stepDt;

  const p = state.player;
  p.prevX = p.x;
  p.prevY = p.y;
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    e.prevX = e.x;
    e.prevY = e.y;
  }
  for (let i = 0; i < state.projectiles.length; i++) {
    const pr = state.projectiles[i];
    pr.prevX = pr.x;
    pr.prevY = pr.y;
  }

  // Combo & Overdrive timers
  if (state.comboTimer > 0) {
    state.comboTimer = Math.max(0, state.comboTimer - stepDt);
    if (state.comboTimer === 0) {
      state.comboCount = 0;
      state.overdriveThresholdNext = 50;
    }
  }
  if (state.overdriveTimer > 0) {
    state.overdriveTimer = Math.max(0, state.overdriveTimer - stepDt);
  }
  const inOverdrive = state.overdriveTimer > 0;
  const overdriveCdScale = inOverdrive ? 0.72 : 1.0;
  const overdriveSpdScale = inOverdrive ? 1.18 : 1.0;

  p.hitInvuln = Math.max(0, p.hitInvuln - stepDt);
  if (p.reloadTimer > 0) {
    p.reloadTimer = Math.max(0, p.reloadTimer - stepDt);
    if (p.reloadTimer === 0) {
      p.clipAmmo = p.maxClip;
    }
  }

  // 1. Floating 1-Thumb Analog Movement & Decoupled Facing (crisp stop-on-release for tight dodging)
  let mx = Number(input.moveX) || 0;
  let my = Number(input.moveY) || 0;
  const mag = Math.hypot(mx, my);
  if (mag > 1) {
    mx /= mag;
    my /= mag;
  }
  if (mag > 0.05) {
    p.facingX = mx / Math.min(1, mag);
    p.facingY = my / Math.min(1, mag);
    const fLen = Math.hypot(p.facingX, p.facingY) || 1;
    p.facingX /= fLen;
    p.facingY /= fLen;
    p.vx = mx * p.baseSpeed * overdriveSpdScale;
    p.vy = my * p.baseSpeed * overdriveSpdScale;
    p.x += p.vx * stepDt;
    p.y += p.vy * stepDt;
  } else {
    p.vx = 0;
    p.vy = 0;
  }

  if (state.bossCage) {
    const cg = state.bossCage;
    p.x = survClamp(p.x, cg.cx - cg.halfW + p.radius, cg.cx + cg.halfW - p.radius);
    p.y = survClamp(p.y, cg.cy - cg.halfH + p.radius, cg.cy + cg.halfH - p.radius);
  }

  // 2. Chapter Timeline & Scheduled Boss Cages
  if (!state.boss) {
    state.chapterTime += stepDt;
    const nextBossAt = BOSS_SCHEDULE_SEC[state.nextBossIndex];
    if (nextBossAt !== undefined && state.chapterTime >= nextBossAt) {
      state.chapterTime = nextBossAt;
      state.enemies = [];
      state.enemyProjectiles = [];
      const b = makeBoss(state, state.nextBossIndex);
      state.boss = b;
      state.enemies.push(b);
      state.bossCage = { cx: p.x, cy: p.y, halfW: 7.2, halfH: 9.2 };
      state.events.push({ type: 'bossSpawn', name: b.name, bossIndex: state.nextBossIndex + 1 });
    }
  }

  // 3. Massive Wave Director, Horde Rush Surges & Crates (when not fighting a boss)
  if (!state.boss) {
    const waveProg = state.chapterTime / CHAPTER_DURATION_SEC;
    const waveScale = 1 + waveProg * 2.1;

    // Periodic Horde Rush encirclement waves
    const nextRushIdx = state.nextHordeRushIndex || 0;
    const nextRushAt = HORDE_RUSH_SCHEDULE_SEC[nextRushIdx];
    if (nextRushAt !== undefined && state.chapterTime >= nextRushAt) {
      state.nextHordeRushIndex = nextRushIdx + 1;
      const rushCount = Math.min(MAX_ENEMIES - state.enemies.length, 40 + nextRushIdx * 8);
      if (rushCount > 0) {
        const ringR = Math.max(viewHalfW, viewHalfH) + 1.6;
        for (let i = 0; i < rushCount; i++) {
          const ang = (i / rushCount) * Math.PI * 2 + (state._rng() - 0.5) * 0.08;
          const r = ringR + (i % 3) * 0.9;
          const sx = p.x + Math.cos(ang) * r;
          const sy = p.y + Math.sin(ang) * r;
          const roll = state._rng();
          const kind = roll < 0.34 ? 'runner' : (state.chapterTime > 55 && roll > 0.84 ? 'spitter' : 'walker');
          state.enemies.push(makeEnemy(state, kind, sx, sy, waveScale));
        }
        state.events.push({
          type: 'hordeRush',
          count: rushCount,
          label: nextRushIdx >= 2 ? 'MASSACRE TIDE!' : 'HORDE RUSH!'
        });
      }
    }

    state.spawnTimer -= stepDt;
    if (state.spawnTimer <= 0 && state.enemies.length < MAX_ENEMIES) {
      const batch = Math.min(
        MAX_ENEMIES - state.enemies.length,
        5 + Math.floor(waveProg * 14)
      );
      const rBase = Math.max(viewHalfW, viewHalfH) + 1.4;
      // Cluster some spawns in packs for dramatic flowing streams of enemies
      const packCount = Math.max(2, Math.ceil(batch / 5));
      for (let pk = 0; pk < packCount; pk++) {
        const centerAng = state._rng() * Math.PI * 2;
        const perPack = Math.ceil(batch / packCount);
        for (let i = 0; i < perPack && state.enemies.length < MAX_ENEMIES; i++) {
          const ang = centerAng + (state._rng() - 0.5) * 0.55;
          const r = rBase + state._rng() * 2.2;
          const sx = p.x + Math.cos(ang) * r;
          const sy = p.y + Math.sin(ang) * r;
          const roll = state._rng();
          const kind = state.chapterTime > 45 && roll < 0.16
            ? 'spitter'
            : (roll > 0.70 ? 'runner' : 'walker');
          state.enemies.push(makeEnemy(state, kind, sx, sy, waveScale));
        }
      }
      state.spawnTimer = Math.max(0.42, 0.92 - waveProg * 0.45);
    }

    state.eliteTimer -= stepDt;
    if (state.eliteTimer <= 0 && state.enemies.length < MAX_ENEMIES) {
      const ang = state._rng() * Math.PI * 2;
      state.enemies.push(makeEnemy(state, 'elite', p.x + Math.cos(ang) * 12, p.y + Math.sin(ang) * 12, 1 + waveProg * 2.0));
      state.eliteTimer = 30;
    }

    state.crateTimer -= stepDt;
    if (state.crateTimer <= 0 && state.crates.length < 10) {
      const ang = state._rng() * Math.PI * 2;
      state.crates.push({
        id: survNextId(state, 'crt'),
        x: p.x + Math.cos(ang) * 11.5,
        y: p.y + Math.sin(ang) * 11.5,
        hp: 35,
        maxHp: 35
      });
      state.crateTimer = 10;
    }
  }

  // Build spatial hash grid ONCE per tick for fast separation, projectiles, AoE & orbiters
  buildEnemyGrid(state.enemies);

  // 4. Fire Primary Weapon + Active Skills (accelerated during Overdrive)
  for (const [id, sk] of Object.entries(state.activeSkills)) {
    sk.timer -= stepDt;
    if (sk.timer <= 0) {
      sk.timer = fireWeaponOrSkill(state, id, sk, viewHalfW, viewHalfH) * overdriveCdScale;
    }
  }

  // 5. Guardian Spinning Orbiters (grid-accelerated)
  const gSkill = state.activeSkills.guardian;
  state.orbiters = [];
  if (gSkill) {
    const blades = gSkill.isEvo ? 6 : 1 + gSkill.stars;
    const rad = (gSkill.isEvo ? 2.8 : 2.2) * p.areaMult;
    p.orbiterAngle = (p.orbiterAngle + stepDt * (gSkill.isEvo ? 4.4 : 3.2)) % (Math.PI * 2);
    const dmg = (gSkill.isEvo ? 48 : 22 * (1 + (gSkill.stars - 1) * 0.25)) * p.atkMult;
    for (let i = 0; i < blades; i++) {
      const ang = p.orbiterAngle + (i / blades) * Math.PI * 2;
      const ox = p.x + Math.cos(ang) * rad;
      const oy = p.y + Math.sin(ang) * rad;
      state.orbiters.push({ x: ox, y: oy, radius: 0.45, evo: gSkill.isEvo });
      forEachEnemyInRadius(ox, oy, 1.25, (e) => {
        if (survDist(ox, oy, e.x, e.y) <= e.radius + 0.5) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          damageEnemy(state, e, dmg * stepDt * 6, 'guardian', (dx / d) * 4.0, (dy / d) * 4.0);
        }
      });
    }
    if (state.enemyProjectiles.length > 0) {
      const keptEp = [];
      for (let j = 0; j < state.enemyProjectiles.length; j++) {
        const ep = state.enemyProjectiles[j];
        let blocked = false;
        for (let i = 0; i < state.orbiters.length; i++) {
          const ob = state.orbiters[i];
          if (survDist(ob.x, ob.y, ep.x, ep.y) <= 0.65) { blocked = true; break; }
        }
        if (!blocked) keptEp.push(ep);
      }
      state.enemyProjectiles = keptEp;
    }
  }

  // 6. Update Player Projectiles (grid-accelerated collision & AoE)
  const keptProj = [];
  for (let pi = 0; pi < state.projectiles.length; pi++) {
    const pr = state.projectiles[pi];
    pr.ttl -= stepDt;
    if (pr.ttl <= 0) continue;

    if (pr.homing && state.enemies.length > 0) {
      const tgt = findNearestEnemy(state, 18);
      if (tgt) {
        const sp = Math.hypot(pr.vx, pr.vy) || 12;
        const tx = tgt.x - pr.x;
        const ty = tgt.y - pr.y;
        const td = Math.hypot(tx, ty) || 1;
        const steer = 1 - Math.pow(0.85, stepDt * 60);
        pr.vx = pr.vx * (1 - steer) + (tx / td) * sp * steer;
        pr.vy = pr.vy * (1 - steer) + (ty / td) * sp * steer;
      }
    }

    pr.x += pr.vx * stepDt;
    pr.y += pr.vy * stepDt;

    if (pr.bounceViewport && (pr.bouncesLeft || 0) > 0) {
      if (pr.x < p.x - viewHalfW || pr.x > p.x + viewHalfW) {
        pr.vx *= -1;
        pr.x = survClamp(pr.x, p.x - viewHalfW, p.x + viewHalfW);
        pr.bouncesLeft -= 1;
      }
      if (pr.y < p.y - viewHalfH || pr.y > p.y + viewHalfH) {
        pr.vy *= -1;
        pr.y = survClamp(pr.y, p.y - viewHalfH, p.y + viewHalfH);
        pr.bouncesLeft -= 1;
      }
    }

    let consumed = false;
    const hitSet = pr._hitIds;
    forEachEnemyInRadius(pr.x, pr.y, pr.radius + 1.0, (e) => {
      if (consumed || e.hp <= 0) return;
      if (hitSet && hitSet.has(e.id)) return;
      if (survDist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
        if (pr.pierce > 1) {
          if (!pr._hitIds) pr._hitIds = new Set();
          pr._hitIds.add(e.id);
        }
        const speed = Math.hypot(pr.vx, pr.vy) || 1;
        const kb = pr.knockback || 0;
        damageEnemy(state, e, pr.damage, pr.skillId, (pr.vx / speed) * kb, (pr.vy / speed) * kb);
        if (pr.explosive) {
          const bRad = pr.blastRadius || 2.2;
          const bDmg = pr.damage * 0.75;
          forEachEnemyInRadius(pr.x, pr.y, bRad + 1.0, (ae) => {
            if (ae.id !== e.id && ae.hp > 0 && survDist(pr.x, pr.y, ae.x, ae.y) <= bRad + ae.radius) {
              damageEnemy(state, ae, bDmg, pr.skillId, 0, 0);
            }
          });
          state.zones.push({
            id: survNextId(state, 'bl'),
            kind: 'rpg_blast',
            skillId: pr.skillId,
            x: pr.x,
            y: pr.y,
            radius: bRad,
            tickTimer: 99,
            ttl: 0.28,
            damage: 0,
            pullStrength: 0,
            shieldDome: false
          });
          pushFxEvent(state, { type: 'fxBlast', x: pr.x, y: pr.y, radius: bRad, kind: 'explosion' });
        }
        pr.pierce -= 1;
        if (pr.pierce <= 0) {
          consumed = true;
        }
      }
    });

    if (!consumed) {
      for (let ci = 0; ci < state.crates.length; ci++) {
        const c = state.crates[ci];
        if (survDist(pr.x, pr.y, c.x, c.y) <= pr.radius + 0.55) {
          c.hp -= pr.damage;
          pr.pierce -= 1;
          if (pr.pierce <= 0) { consumed = true; break; }
        }
      }
    }

    if (!consumed) keptProj.push(pr);
  }
  state.projectiles = keptProj;

  // 7. Update Zones (grid-accelerated Vortex pull, Shield Dome, Molotov, Lightning visuals)
  p.shieldDome = false;
  const keptZones = [];
  const shieldDomes = [];
  for (let zi = 0; zi < state.zones.length; zi++) {
    const z = state.zones[zi];
    z.ttl -= stepDt;
    if (z.ttl <= 0) continue;

    if (z.pullStrength > 0) {
      const pullR = z.radius + 1.4;
      forEachEnemyInRadius(z.x, z.y, pullR, (e) => {
        if (e.kind === 'boss') return;
        const d = survDist(z.x, z.y, e.x, e.y);
        if (d > 0.2 && d <= pullR) {
          e.x += ((z.x - e.x) / d) * z.pullStrength * stepDt;
          e.y += ((z.y - e.y) / d) * z.pullStrength * stepDt;
        }
      });
    }

    if (z.shieldDome) {
      if (survDist(p.x, p.y, z.x, z.y) <= z.radius) {
        p.shieldDome = true;
      }
      shieldDomes.push(z);
    }

    if (z.damage > 0) {
      z.tickTimer -= stepDt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.35;
        forEachEnemyInRadius(z.x, z.y, z.radius + 1.0, (e) => {
          if (survDist(z.x, z.y, e.x, e.y) <= z.radius + e.radius) {
            damageEnemy(state, e, z.damage, z.skillId, 0, 0);
          }
        });
      }
    }
    keptZones.push(z);
  }
  state.zones = keptZones;

  if (shieldDomes.length > 0 && state.enemyProjectiles.length > 0) {
    const keptEp = [];
    for (let j = 0; j < state.enemyProjectiles.length; j++) {
      const ep = state.enemyProjectiles[j];
      let blocked = false;
      for (let d = 0; d < shieldDomes.length; d++) {
        const dome = shieldDomes[d];
        if (survDist(dome.x, dome.y, ep.x, ep.y) <= dome.radius) { blocked = true; break; }
      }
      if (!blocked) keptEp.push(ep);
    }
    state.enemyProjectiles = keptEp;
  }

  // 8. Break Crates -> Utility Pickups
  const keptCrates = [];
  for (let i = 0; i < state.crates.length; i++) {
    const c = state.crates[i];
    if (c.hp <= 0) {
      const r = state._rng();
      const kind = r < 0.28 ? 'magnet' : r < 0.56 ? 'meat' : r < 0.80 ? 'bomb' : 'gold';
      state.pickups.push({
        id: survNextId(state, 'pk'),
        kind,
        x: c.x,
        y: c.y,
        value: kind === 'meat' ? 80 : kind === 'gold' ? 40 : 1,
        magnetized: false
      });
    } else {
      keptCrates.push(c);
    }
  }
  state.crates = keptCrates;

  // 9. Purge Dead Enemies -> Rebuild Grid -> O(n) Spatial Hash Crowd Separation
  const aliveEnemies = [];
  for (let i = 0; i < state.enemies.length; i++) {
    const e = state.enemies[i];
    if (e.hp <= 0) {
      handleEnemyDeath(state, e);
      continue;
    }
    aliveEnemies.push(e);
  }
  state.enemies = aliveEnemies;
  buildEnemyGrid(state.enemies);

  const invCell = 1 / SPATIAL_CELL_SIZE;
  const enLen = state.enemies.length;
  for (let i = 0; i < enLen; i++) {
    const a = state.enemies[i];
    const cx = Math.floor(a.x * invCell);
    const cy = Math.floor(a.y * invCell);
    for (let ox = -1; ox <= 1; ox++) {
      const rowOff = (cx + ox + 4096) * 8192;
      for (let oy = -1; oy <= 1; oy++) {
        const bucket = _gridBuckets.get(rowOff + cy + oy + 4096);
        if (!bucket) continue;
        for (let bi = 0; bi < bucket.length; bi++) {
          const b = bucket[bi];
          if (a === b || b.id <= a.id) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minDist = a.radius + b.radius;
          const dSq = dx * dx + dy * dy;
          if (dSq > 0.0001 && dSq < minDist * minDist) {
            const d = Math.sqrt(dSq);
            const push = (minDist - d) * 0.42;
            const nx = dx / d;
            const ny = dy / d;
            if (a.kind !== 'boss') { a.x -= nx * push; a.y -= ny * push; }
            if (b.kind !== 'boss') { b.x += nx * push; b.y += ny * push; }
          }
        }
      }
    }
  }

  // Frame-rate independent knockback decay (matches 0.8 per 60Hz tick)
  const kbDamp = Math.pow(0.8, stepDt * 60);

  for (let i = 0; i < enLen; i++) {
    const e = state.enemies[i];
    e.hitFlash = Math.max(0, (e.hitFlash || 0) - stepDt);
    const dx = p.x - e.x;
    const dy = p.y - e.y;
    const d = Math.hypot(dx, dy) || 1;

    if (e.kind === 'boss') {
      if (e.dashTimer > 0) {
        e.dashTimer -= stepDt;
        e.x += e.dashVx * stepDt;
        e.y += e.dashVy * stepDt;
      } else if (e.telegraph) {
        e.telegraph.timer -= stepDt;
        if (e.telegraph.timer <= 0) {
          if (e.telegraph.kind === 'charge') {
            const tx = e.telegraph.tx - e.x;
            const ty = e.telegraph.ty - e.y;
            const td = Math.hypot(tx, ty) || 1;
            e.dashVx = (tx / td) * 10.5;
            e.dashVy = (ty / td) * 10.5;
            e.dashTimer = 0.55;
          } else {
            const count = e.pattern === 'hybrid' ? 12 : 8;
            for (let k = 0; k < count; k++) {
              const ang = (k / count) * Math.PI * 2;
              state.enemyProjectiles.push({
                id: survNextId(state, 'ep'),
                x: e.x,
                y: e.y,
                vx: Math.cos(ang) * 5.2,
                vy: Math.sin(ang) * 5.2,
                radius: 0.28,
                damage: Math.round(e.damage * 0.7),
                ttl: 3.0
              });
            }
          }
          e.telegraph = null;
          e.actionTimer = 2.6;
        }
      } else {
        e.actionTimer -= stepDt;
        if (e.actionTimer <= 0) {
          const useCharge = e.pattern === 'charge' || (e.pattern === 'hybrid' && state._rng() < 0.5);
          e.telegraph = {
            kind: useCharge ? 'charge' : 'ring',
            tx: p.x,
            ty: p.y,
            timer: 0.75
          };
        } else {
          e.x += (dx / d) * e.speed * stepDt;
          e.y += (dy / d) * e.speed * stepDt;
        }
      }
      if (state.bossCage) {
        const cg = state.bossCage;
        e.x = survClamp(e.x, cg.cx - cg.halfW + e.radius, cg.cx + cg.halfW - e.radius);
        e.y = survClamp(e.y, cg.cy - cg.halfH + e.radius, cg.cy + cg.halfH - e.radius);
      }
    } else {
      if (e.kind === 'spitter' && d <= 9.5) {
        e.shootTimer -= stepDt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 2.8;
          state.enemyProjectiles.push({
            id: survNextId(state, 'ep'),
            x: e.x,
            y: e.y,
            vx: (dx / d) * 4.8,
            vy: (dy / d) * 4.8,
            radius: 0.22,
            damage: e.damage,
            ttl: 2.6
          });
        }
      }
      if (e.kind !== 'spitter' || d > 5.5) {
        e.x += (dx / d) * e.speed * stepDt;
        e.y += (dy / d) * e.speed * stepDt;
      }
    }

    if (e.kbVx || e.kbVy) {
      e.x += e.kbVx * stepDt;
      e.y += e.kbVy * stepDt;
      e.kbVx *= kbDamp;
      e.kbVy *= kbDamp;
      if (Math.abs(e.kbVx) < 0.01) e.kbVx = 0;
      if (Math.abs(e.kbVy) < 0.01) e.kbVy = 0;
    }

    if (survDist(p.x, p.y, e.x, e.y) <= p.radius + e.radius && p.hitInvuln <= 0 && !p.shieldDome) {
      p.hp = Math.max(0, p.hp - e.damage);
      p.hitInvuln = 0.48;
      state.events.push({ type: 'playerHit', damage: e.damage });
      if (p.hp <= 0) {
        state.runStatus = 'defeat';
      }
    }
  }

  // 10. Enemy Projectiles
  const keptEp = [];
  for (let i = 0; i < state.enemyProjectiles.length; i++) {
    const ep = state.enemyProjectiles[i];
    ep.ttl -= stepDt;
    if (ep.ttl <= 0) continue;
    ep.x += ep.vx * stepDt;
    ep.y += ep.vy * stepDt;
    if (survDist(p.x, p.y, ep.x, ep.y) <= p.radius + ep.radius) {
      if (p.hitInvuln <= 0 && !p.shieldDome) {
        p.hp = Math.max(0, p.hp - ep.damage);
        p.hitInvuln = 0.42;
        state.events.push({ type: 'playerHit', damage: ep.damage });
        if (p.hp <= 0) state.runStatus = 'defeat';
      }
      continue;
    }
    keptEp.push(ep);
  }
  state.enemyProjectiles = keptEp;

  // 11. Pickups, Magnet Pulse, Bomb Blast & Gem Consolidation
  let magnetTriggered = false;
  let bombTriggered = false;
  const keptPickups = [];

  for (let i = 0; i < state.pickups.length; i++) {
    const pk = state.pickups[i];
    const d = survDist(p.x, p.y, pk.x, pk.y);
    if (d <= p.magnetRadius || pk.magnetized) {
      if (d > 0.05) {
        const pullSpeed = pk.magnetized ? 21 : 12.5;
        pk.x += ((p.x - pk.x) / d) * pullSpeed * stepDt;
        pk.y += ((p.y - pk.y) / d) * pullSpeed * stepDt;
      }
    }

    if (survDist(p.x, p.y, pk.x, pk.y) <= p.radius + 0.55) {
      if (pk.kind === 'gem_green' || pk.kind === 'gem_blue' || pk.kind === 'gem_gold') {
        p.xp += Math.round(pk.value * (p.xpMult || 1));
      } else if (pk.kind === 'magnet') {
        magnetTriggered = true;
      } else if (pk.kind === 'meat') {
        p.hp = Math.min(p.maxHp, p.hp + pk.value);
      } else if (pk.kind === 'bomb') {
        bombTriggered = true;
      } else if (pk.kind === 'gold') {
        state.goldEarned += Math.round(pk.value * (p.goldMult || 1));
      }
      continue;
    }
    keptPickups.push(pk);
  }
  state.pickups = keptPickups;

  if (magnetTriggered) {
    for (let i = 0; i < state.pickups.length; i++) {
      const pk = state.pickups[i];
      if (pk.kind === 'gem_green' || pk.kind === 'gem_blue' || pk.kind === 'gem_gold') {
        pk.magnetized = true;
      }
    }
    state.events.push({ type: 'magnetPulse' });
  }

  if (bombTriggered) {
    const survivors = [];
    for (let i = 0; i < state.enemies.length; i++) {
      const e = state.enemies[i];
      if (e.kind === 'boss') {
        damageEnemy(state, e, 220 * p.atkMult, 'bomb', 0, 0);
        survivors.push(e);
      } else {
        handleEnemyDeath(state, e);
      }
    }
    state.enemies = survivors;
    state.enemyProjectiles = [];
    state.events.push({ type: 'bombBlast' });
  }

  consolidatePickups(state);

  // 12. XP Level-Up Draft Check
  if (p.xp >= p.xpToNext && state.runStatus === 'playing') {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = Math.round(p.xpToNext * 1.28 + 12);
    state.pendingDraft = {
      level: p.level,
      options: buildDraftOptions(state)
    };
    state.events.push({ type: 'levelUp', level: p.level });
  }

  return state;
}

