(function () {

  'use strict';

// Clean-room deterministic Survivor bullet-heaven engine (zero DOM dependencies)

const CHAPTER_DURATION_SEC = 360;
const BOSS_SCHEDULE_SEC = [120, 240, 360];

const PRIMARY_WEAPONS = {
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

const ACTIVE_SKILLS = {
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

const PASSIVE_SUPPLIES = {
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

const ARMORY_UPGRADES = {
  atk: { id: 'atk', name: 'Ballistic Core', maxRank: 10, baseCost: 120, costStep: 90, bonusDesc: '+10% Base ATK per rank' },
  hp: { id: 'hp', name: 'Kevlar Plating', maxRank: 10, baseCost: 100, costStep: 80, bonusDesc: '+18% Max HP per rank' },
  speed: { id: 'speed', name: 'Servo Striders', maxRank: 8, baseCost: 140, costStep: 110, bonusDesc: '+6% Move Speed per rank' },
  magnet: { id: 'magnet', name: 'Biofuel Coil', maxRank: 8, baseCost: 110, costStep: 85, bonusDesc: '+20% Pickup Magnet per rank' }
};

const CHAPTER_TITLES = [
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

function createInitialSurvivorMeta() {
  return {
    gold: 400,
    blueprints: 5,
    selectedWeaponId: 'shotgun',
    highestChapterUnlocked: 1,
    armoryRanks: { atk: 0, hp: 0, speed: 0, magnet: 0 },
    victories: 0,
    runsPlayed: 0,
    totalKills: 0,
    bestSurvivalSec: 0
  };
}

function selectPrimaryWeapon(meta, weaponId) {
  if (!PRIMARY_WEAPONS[weaponId]) {
    return { ok: false, reason: 'Unknown primary weapon', meta };
  }
  return {
    ok: true,
    meta: { ...meta, selectedWeaponId: weaponId }
  };
}

function purchaseArmoryUpgrade(meta, key) {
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

function recordRunSummary(meta, runState) {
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
  p.maxHp = Math.round(240 * (1 + (ranks.hp || 0) * 0.18));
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
  p.goldMult = Number((1 + rOil * 0.12).toFixed(3));
  p.magnetRadius = Number((2.4 * (1 + (ranks.magnet || 0) * 0.20)).toFixed(3));
}

function createSurvivorRunState({ meta = createInitialSurvivorMeta(), chapter = 1, seed = 101 } = {}) {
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
    kills: 0,
    goldEarned: 0,
    blueprintsEarned: 0,
    nextBossIndex: 0,
    defeatedBosses: [],
    spawnTimer: 0.4,
    eliteTimer: 32,
    crateTimer: 10,
    player: {
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facingX: 1,
      facingY: 0,
      radius: 0.48,
      hp: 240,
      maxHp: 240,
      baseSpeed: 4.8,
      atkMult: 1,
      cdMult: 1,
      areaMult: 1,
      durMult: 1,
      projSpeedMult: 1,
      xpMult: 1,
      goldMult: 1,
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

  // Seed initial crates & initial scouts so opening frame has action nearby
  for (let i = 0; i < 4; i++) {
    const ang = (i / 4) * Math.PI * 2 + 0.4;
    state.crates.push({
      id: survNextId(state, 'crt'),
      x: Math.cos(ang) * 7.5,
      y: Math.sin(ang) * 7.5,
      hp: 35,
      maxHp: 35
    });
  }
  for (let i = 0; i < 5; i++) {
    const ang = (i / 5) * Math.PI * 2 + 0.25;
    state.enemies.push(makeEnemy(state, 'walker', Math.cos(ang) * 7.8, Math.sin(ang) * 7.8));
  }

  return state;
}

function makeEnemy(state, kind, x, y, waveScale = 1) {
  const chScale = 1 + (state.chapter - 1) * 0.45;
  const scale = chScale * waveScale;
  if (kind === 'spitter') {
    return {
      id: survNextId(state, 'sp'),
      kind: 'spitter',
      x,
      y,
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
    vx: 0,
    vy: 0,
    kbVx: 0,
    kbVy: 0,
    radius: 0.44,
    hp: Math.round(38 * scale),
    maxHp: Math.round(38 * scale),
    speed: 1.95 + Math.min(0.9, state.chapterTime / 300),
    damage: Math.round(11 * chScale),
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
  return {
    id: survNextId(state, 'boss'),
    kind: 'boss',
    name: d.name,
    pattern: d.pattern,
    x: state.player.x,
    y: state.player.y - 6.8,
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

function chooseDraftOption(state, optionId) {
  if (!state.pendingDraft) {
    return { ok: false, reason: 'No active draft' };
  }
  const opt = state.pendingDraft.options.find((o) => o.id === optionId) || state.pendingDraft.options[0];
  applyUpgradeOption(state, opt);
  state.pendingDraft = null;
  return { ok: true, chosen: opt };
}

function buildChestDrop(state) {
  const r = state._rng();
  const rolls = r < 0.55 ? 1 : r < 0.85 ? 3 : 5;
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

function claimSupplyChest(state) {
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

function damageEnemy(state, e, dmg, skillId, kbX = 0, kbY = 0) {
  if (!e || e.hp <= 0) return;
  const amount = Math.max(1, Math.round(dmg));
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
    const sorted = [...state.enemies].sort(
      (a, b) => survDist(p.x, p.y, a.x, a.y) - survDist(p.x, p.y, b.x, b.y)
    );
    for (let i = 0; i < count; i++) {
      const target = sorted[i % Math.max(1, sorted.length)];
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
    const nearby = state.enemies.filter(
      (e) => Math.abs(e.x - p.x) <= viewHalfW + 1 && Math.abs(e.y - p.y) <= viewHalfH + 1
    );
    for (let i = 0; i < strikes; i++) {
      const target = nearby.length > 0 ? nearby[Math.floor(state._rng() * nearby.length)] : null;
      const sx = target ? target.x : p.x + (state._rng() - 0.5) * 10;
      const sy = target ? target.y : p.y + (state._rng() - 0.5) * 12;
      const rad = (sk.isEvo ? 2.1 : 1.5) * p.areaMult;
      for (const e of state.enemies) {
        if (survDist(sx, sy, e.x, e.y) <= rad + e.radius) {
          damageEnemy(state, e, (sk.isEvo ? 96 : 52 * starScale) * atk, 'lightning', 0, 0);
        }
      }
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
    const kind = e.kind === 'spitter' ? 'gem_blue' : (state._rng() < 0.25 ? 'gem_blue' : 'gem_green');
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

function stepSurvivorWorld(state, dt, input = {}) {
  if (!state || state.runStatus !== 'playing' || state.pendingDraft || state.pendingChest) {
    return state;
  }
  const stepDt = Math.max(0.001, Math.min(0.1, Number(dt) || 0.016));
  const viewHalfW = Number(input.viewHalfW) || 8.5;
  const viewHalfH = Number(input.viewHalfH) || 14.5;
  state.events = [];
  state.realTime += stepDt;

  const p = state.player;
  p.hitInvuln = Math.max(0, p.hitInvuln - stepDt);
  if (p.reloadTimer > 0) {
    p.reloadTimer = Math.max(0, p.reloadTimer - stepDt);
    if (p.reloadTimer === 0) {
      p.clipAmmo = p.maxClip;
    }
  }

  // 1. Floating 1-Thumb Analog Movement & Decoupled Facing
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
    p.vx = mx * p.baseSpeed;
    p.vy = my * p.baseSpeed;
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

  // 3. Wave & Crate Spawning (when not fighting a boss)
  if (!state.boss) {
    state.spawnTimer -= stepDt;
    if (state.spawnTimer <= 0 && state.enemies.length < 95) {
      const waveProg = state.chapterTime / CHAPTER_DURATION_SEC;
      const waveScale = 1 + waveProg * 2.1;
      const batch = 2 + Math.floor(waveProg * 5);
      for (let i = 0; i < batch; i++) {
        const ang = state._rng() * Math.PI * 2;
        const r = Math.max(viewHalfW, viewHalfH) + 1.5;
        const sx = p.x + Math.cos(ang) * r;
        const sy = p.y + Math.sin(ang) * r;
        const kind = state.chapterTime > 55 && state._rng() < 0.25 ? 'spitter' : 'walker';
        state.enemies.push(makeEnemy(state, kind, sx, sy, waveScale));
      }
      state.spawnTimer = Math.max(0.55, 1.45 - waveProg * 0.75);
    }

    state.eliteTimer -= stepDt;
    if (state.eliteTimer <= 0) {
      const ang = state._rng() * Math.PI * 2;
      const waveScale = 1 + (state.chapterTime / CHAPTER_DURATION_SEC) * 2.0;
      state.enemies.push(makeEnemy(state, 'elite', p.x + Math.cos(ang) * 11, p.y + Math.sin(ang) * 11, waveScale));
      state.eliteTimer = 38;
    }

    state.crateTimer -= stepDt;
    if (state.crateTimer <= 0 && state.crates.length < 8) {
      const ang = state._rng() * Math.PI * 2;
      state.crates.push({
        id: survNextId(state, 'crt'),
        x: p.x + Math.cos(ang) * 10.5,
        y: p.y + Math.sin(ang) * 10.5,
        hp: 35,
        maxHp: 35
      });
      state.crateTimer = 11;
    }
  }

  // 4. Fire Primary Weapon + Active Skills
  for (const [id, sk] of Object.entries(state.activeSkills)) {
    sk.timer -= stepDt;
    if (sk.timer <= 0) {
      sk.timer = fireWeaponOrSkill(state, id, sk, viewHalfW, viewHalfH);
    }
  }

  // 5. Guardian Spinning Orbiters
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
      for (const e of state.enemies) {
        if (survDist(ox, oy, e.x, e.y) <= e.radius + 0.5) {
          const dx = e.x - p.x;
          const dy = e.y - p.y;
          const d = Math.hypot(dx, dy) || 1;
          damageEnemy(state, e, dmg * stepDt * 6, 'guardian', (dx / d) * 4.0, (dy / d) * 4.0);
        }
      }
      state.enemyProjectiles = state.enemyProjectiles.filter(
        (ep) => survDist(ox, oy, ep.x, ep.y) > 0.65
      );
    }
  }

  // 6. Update Player Projectiles
  const keptProj = [];
  for (const pr of state.projectiles) {
    pr.ttl -= stepDt;
    if (pr.ttl <= 0) continue;

    if (pr.homing && state.enemies.length > 0) {
      const tgt = findNearestEnemy(state, 18);
      if (tgt) {
        const sp = Math.hypot(pr.vx, pr.vy) || 12;
        const tx = tgt.x - pr.x;
        const ty = tgt.y - pr.y;
        const td = Math.hypot(tx, ty) || 1;
        pr.vx = pr.vx * 0.85 + (tx / td) * sp * 0.15;
        pr.vy = pr.vy * 0.85 + (ty / td) * sp * 0.15;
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
    pr._hitIds = pr._hitIds || new Set();
    for (const e of state.enemies) {
      if (pr._hitIds.has(e.id)) continue;
      if (survDist(pr.x, pr.y, e.x, e.y) <= pr.radius + e.radius) {
        pr._hitIds.add(e.id);
        const speed = Math.hypot(pr.vx, pr.vy) || 1;
        const kb = pr.knockback || 0;
        damageEnemy(state, e, pr.damage, pr.skillId, (pr.vx / speed) * kb, (pr.vy / speed) * kb);
        if (pr.explosive) {
          const bRad = pr.blastRadius || 2.2;
          for (const ae of state.enemies) {
            if (ae.id !== e.id && survDist(pr.x, pr.y, ae.x, ae.y) <= bRad + ae.radius) {
              damageEnemy(state, ae, pr.damage * 0.75, pr.skillId, 0, 0);
            }
          }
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
        }
        pr.pierce -= 1;
        if (pr.pierce <= 0) {
          consumed = true;
          break;
        }
      }
    }

    // Damage crates too
    if (!consumed) {
      for (const c of state.crates) {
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

  // 7. Update Zones (Vortex pull, Gloom Nova Shield Dome, Molotov, Lightning visuals)
  p.shieldDome = false;
  const keptZones = [];
  for (const z of state.zones) {
    z.ttl -= stepDt;
    if (z.ttl <= 0) continue;

    if (z.pullStrength > 0) {
      for (const e of state.enemies) {
        if (e.kind === 'boss') continue;
        const d = survDist(z.x, z.y, e.x, e.y);
        if (d > 0.2 && d <= z.radius + 1.4) {
          e.x += ((z.x - e.x) / d) * z.pullStrength * stepDt;
          e.y += ((z.y - e.y) / d) * z.pullStrength * stepDt;
        }
      }
    }

    if (z.shieldDome) {
      if (survDist(p.x, p.y, z.x, z.y) <= z.radius) {
        p.shieldDome = true;
      }
      state.enemyProjectiles = state.enemyProjectiles.filter(
        (ep) => survDist(z.x, z.y, ep.x, ep.y) > z.radius
      );
    }

    if (z.damage > 0) {
      z.tickTimer -= stepDt;
      if (z.tickTimer <= 0) {
        z.tickTimer = 0.35;
        for (const e of state.enemies) {
          if (survDist(z.x, z.y, e.x, e.y) <= z.radius + e.radius) {
            damageEnemy(state, e, z.damage, z.skillId, 0, 0);
          }
        }
      }
    }
    keptZones.push(z);
  }
  state.zones = keptZones;

  // 8. Break Crates -> Utility Pickups
  const keptCrates = [];
  for (const c of state.crates) {
    if (c.hp <= 0) {
      const r = state._rng();
      const kind = r < 0.28 ? 'magnet' : r < 0.56 ? 'meat' : r < 0.80 ? 'bomb' : 'gold';
      state.pickups.push({
        id: survNextId(state, 'pk'),
        kind,
        x: c.x,
        y: c.y,
        value: kind === 'meat' ? 75 : kind === 'gold' ? 40 : 1,
        magnetized: false
      });
    } else {
      keptCrates.push(c);
    }
  }
  state.crates = keptCrates;

  // 9. Update Enemies, Crowd Separation, Boss AI & Contact Damage
  const aliveEnemies = [];
  for (const e of state.enemies) {
    if (e.hp <= 0) {
      handleEnemyDeath(state, e);
      continue;
    }
    aliveEnemies.push(e);
  }
  state.enemies = aliveEnemies;

  // Crowd repulsion pass (fast spatial separation)
  const enLen = state.enemies.length;
  for (let i = 0; i < enLen; i++) {
    const a = state.enemies[i];
    for (let j = i + 1; j < enLen; j++) {
      const b = state.enemies[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const minDist = a.radius + b.radius;
      const dSq = dx * dx + dy * dy;
      if (dSq > 0.0001 && dSq < minDist * minDist) {
        const d = Math.sqrt(dSq);
        const push = (minDist - d) * 0.45;
        const nx = dx / d;
        const ny = dy / d;
        if (a.kind !== 'boss') { a.x -= nx * push; a.y -= ny * push; }
        if (b.kind !== 'boss') { b.x += nx * push; b.y += ny * push; }
      }
    }
  }

  for (const e of state.enemies) {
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
      if (e.kind === 'spitter' && d <= 8.5) {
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

    e.x += (e.kbVx || 0) * stepDt;
    e.y += (e.kbVy || 0) * stepDt;
    e.kbVx *= 0.8;
    e.kbVy *= 0.8;

    if (survDist(p.x, p.y, e.x, e.y) <= p.radius + e.radius && p.hitInvuln <= 0 && !p.shieldDome) {
      p.hp = Math.max(0, p.hp - e.damage);
      p.hitInvuln = 0.45;
      state.events.push({ type: 'playerHit', damage: e.damage });
      if (p.hp <= 0) {
        state.runStatus = 'defeat';
      }
    }
  }

  // 10. Enemy Projectiles
  const keptEp = [];
  for (const ep of state.enemyProjectiles) {
    ep.ttl -= stepDt;
    if (ep.ttl <= 0) continue;
    ep.x += ep.vx * stepDt;
    ep.y += ep.vy * stepDt;
    if (survDist(p.x, p.y, ep.x, ep.y) <= p.radius + ep.radius) {
      if (p.hitInvuln <= 0 && !p.shieldDome) {
        p.hp = Math.max(0, p.hp - ep.damage);
        p.hitInvuln = 0.4;
        if (p.hp <= 0) state.runStatus = 'defeat';
      }
      continue;
    }
    keptEp.push(ep);
  }
  state.enemyProjectiles = keptEp;

  // 11. Pickups, Magnet Pulse & Utility Collectibles
  let magnetTriggered = false;
  let bombTriggered = false;
  const keptPickups = [];

  for (const pk of state.pickups) {
    const d = survDist(p.x, p.y, pk.x, pk.y);
    if (d <= p.magnetRadius || pk.magnetized) {
      if (d > 0.05) {
        const pullSpeed = pk.magnetized ? 19 : 11;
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
    for (const pk of state.pickups) {
      if (pk.kind === 'gem_green' || pk.kind === 'gem_blue' || pk.kind === 'gem_gold') {
        pk.magnetized = true;
      }
    }
    state.events.push({ type: 'magnetPulse' });
  }

  if (bombTriggered) {
    const survivors = [];
    for (const e of state.enemies) {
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

function createStorageRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function serializeGarageSave(garageState) {
  return JSON.stringify({
    version: 1,
    garage: {
      cash: garageState.cash,
      selectedCarId: garageState.selectedCarId,
      wins: garageState.wins || 0,
      losses: garageState.losses || 0,
      defeatedBosses: Array.isArray(garageState.defeatedBosses) ? garageState.defeatedBosses : [],
      ownedCars: garageState.ownedCars
    }
  });
}

function hydrateGarageSave(jsonString) {
  const fallback = createInitialGarageState();
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(jsonString);
    const raw = parsed && typeof parsed === 'object' ? (parsed.garage || parsed) : null;
    if (!raw || typeof raw.cash !== 'number' || !Number.isFinite(raw.cash) || raw.cash < 0) {
      return fallback;
    }
    if (!raw.ownedCars || typeof raw.ownedCars !== 'object') {
      return fallback;
    }

    const validIds = new Set(CAR_ROSTER.map((c) => c.id));
    const ownedCars = {};
    for (const [carId, carProg] of Object.entries(raw.ownedCars)) {
      if (!validIds.has(carId) || !carProg || typeof carProg !== 'object') continue;
      const spec = CAR_ROSTER.find((c) => c.id === carId);
      const upgrades = {};
      for (const sub of UPGRADE_SUBSYSTEMS) {
        const val = Number(carProg.upgrades?.[sub] ?? 0);
        upgrades[sub] = Number.isFinite(val) ? Math.max(0, Math.min(5, Math.round(val))) : 0;
      }
      const rawTune = carProg.tuning || {};
      const tuning = {
        n2oRatio: Number.isFinite(Number(rawTune.n2oRatio)) ? Math.max(0, Math.min(1, Number(rawTune.n2oRatio))) : spec.defaultTuning.n2oRatio,
        finalDrive: Number.isFinite(Number(rawTune.finalDrive)) ? Math.max(2.2, Math.min(5.0, Number(rawTune.finalDrive))) : spec.defaultTuning.finalDrive,
        tirePsi: Number.isFinite(Number(rawTune.tirePsi)) ? Math.max(14, Math.min(52, Math.round(Number(rawTune.tirePsi)))) : spec.defaultTuning.tirePsi
      };
      ownedCars[carId] = {
        upgrades,
        tuning,
        paint: typeof carProg.paint === 'string' ? carProg.paint : spec.style.paint,
        rim: typeof carProg.rim === 'string' ? carProg.rim : spec.style.rim,
        caliper: typeof carProg.caliper === 'string' ? carProg.caliper : spec.style.caliper
      };
    }

    const ownedKeys = Object.keys(ownedCars);
    if (ownedKeys.length === 0) {
      return fallback;
    }

    const selectedCarId = ownedCars[raw.selectedCarId] ? raw.selectedCarId : ownedKeys[0];
    return {
      cash: Math.round(raw.cash),
      selectedCarId,
      wins: Number.isFinite(Number(raw.wins)) ? Math.max(0, Math.round(Number(raw.wins))) : 0,
      losses: Number.isFinite(Number(raw.losses)) ? Math.max(0, Math.round(Number(raw.losses))) : 0,
      defeatedBosses: Array.isArray(raw.defeatedBosses) ? raw.defeatedBosses.filter((x) => typeof x === 'string') : [],
      ownedCars
    };
  } catch {
    return fallback;
  }
}

function serializeArpgSave(profiles, activeClassId) {
  const savedProfiles = {};
  for (const clsId of Object.keys(ARPG_CLASSES)) {
    const st = profiles?.[clsId];
    if (!st || !st.player) continue;
    savedProfiles[clsId] = {
      _seq: st._seq || 100,
      riftTier: st.riftTier || 1,
      bossDefeatedCount: st.bossDefeatedCount || 0,
      kills: st.kills || 0,
      player: {
        classId: clsId,
        level: st.player.level,
        xp: st.player.xp,
        xpToNext: st.player.xpToNext,
        gear: st.player.gear,
        slotRanks: st.player.slotRanks,
        gems: st.player.gems,
        bag: st.player.bag,
        gold: st.player.gold,
        scrap: st.player.scrap,
        essenceDust: st.player.essenceDust,
        gemFragments: st.player.gemFragments
      }
    };
  }
  return JSON.stringify({
    version: 1,
    activeClassId: ARPG_CLASSES[activeClassId] ? activeClassId : 'vanguard',
    profiles: savedProfiles
  });
}

function hydrateArpgSave(jsonString) {
  const defaultProfiles = {
    vanguard: createArpgGameState({ classId: 'vanguard', seed: 101 }),
    arcanist: createArpgGameState({ classId: 'arcanist', seed: 202 }),
    gravewarden: createArpgGameState({ classId: 'gravewarden', seed: 303 })
  };

  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { activeClassId: 'vanguard', profiles: defaultProfiles };
  }

  try {
    const parsed = JSON.parse(jsonString);
    if (!parsed || typeof parsed !== 'object' || !parsed.profiles || typeof parsed.profiles !== 'object') {
      return { activeClassId: 'vanguard', profiles: defaultProfiles };
    }

    const activeClassId = ARPG_CLASSES[parsed.activeClassId] ? parsed.activeClassId : 'vanguard';
    const profiles = {};

    for (const clsId of Object.keys(ARPG_CLASSES)) {
      const saved = parsed.profiles[clsId];
      const base = defaultProfiles[clsId];
      if (!saved || !saved.player || typeof saved.player !== 'object') {
        profiles[clsId] = base;
        continue;
      }

      const sp = saved.player;
      base._seq = Math.max(base._seq, Number(saved._seq) || 100);
      base._rng = createStorageRng((Number(saved.riftTier) || 1) * 7919 + (Number(sp.level) || 1) * 131 + (Number(saved.kills) || 0) + 17);
      base.riftTier = Math.max(1, Number(saved.riftTier) || 1);
      base.bossDefeatedCount = Math.max(0, Number(saved.bossDefeatedCount) || 0);
      base.kills = Math.max(0, Number(saved.kills) || 0);

      base.player.level = Math.max(1, Number(sp.level) || 1);
      base.player.xp = Math.max(0, Number(sp.xp) || 0);
      base.player.xpToNext = Math.max(100, Number(sp.xpToNext) || 120);
      base.player.gold = Math.max(0, Number(sp.gold) || 0);
      base.player.scrap = Math.max(0, Number(sp.scrap) || 0);
      base.player.essenceDust = Math.max(0, Number(sp.essenceDust) || 0);
      base.player.gemFragments = Math.max(0, Number(sp.gemFragments) || 0);

      if (sp.gear && typeof sp.gear === 'object') {
        for (const slot of GEAR_SLOTS) {
          if (sp.gear[slot] && typeof sp.gear[slot] === 'object' && typeof sp.gear[slot].combatRating === 'number') {
            base.player.gear[slot] = sp.gear[slot];
          }
        }
      }
      if (sp.slotRanks && typeof sp.slotRanks === 'object') {
        for (const slot of GEAR_SLOTS) {
          base.player.slotRanks[slot] = Math.max(0, Number(sp.slotRanks[slot]) || 0);
        }
      }
      if (Array.isArray(sp.gems) && sp.gems.length === 3) {
        for (let i = 0; i < 3; i++) {
          if (sp.gems[i] && typeof sp.gems[i].rank === 'number') {
            base.player.gems[i].rank = Math.max(1, Math.min(5, Math.round(sp.gems[i].rank)));
          }
        }
      }
      if (Array.isArray(sp.bag)) {
        base.player.bag = sp.bag.filter((item) => item && typeof item === 'object' && GEAR_SLOTS.includes(item.slot));
      }

      recalculatePlayerStats(base);
      base.player.hp = base.player.maxHp;
      profiles[clsId] = base;
    }

    return { activeClassId, profiles };
  } catch {
    return { activeClassId: 'vanguard', profiles: defaultProfiles };
  }
}

function serializeSurvivorSave(meta) {
  const m = meta && typeof meta === 'object' ? meta : {};
  return JSON.stringify({
    version: 1,
    survivor: {
      gold: Math.max(0, Math.round(Number(m.gold) || 0)),
      blueprints: Math.max(0, Math.round(Number(m.blueprints) || 0)),
      selectedWeaponId: typeof m.selectedWeaponId === 'string' ? m.selectedWeaponId : 'shotgun',
      highestChapterUnlocked: Math.max(1, Math.round(Number(m.highestChapterUnlocked) || 1)),
      armoryRanks: m.armoryRanks && typeof m.armoryRanks === 'object' ? m.armoryRanks : { atk: 0, hp: 0, speed: 0, magnet: 0 },
      victories: Math.max(0, Math.round(Number(m.victories) || 0)),
      runsPlayed: Math.max(0, Math.round(Number(m.runsPlayed) || 0)),
      totalKills: Math.max(0, Math.round(Number(m.totalKills) || 0)),
      bestSurvivalSec: Math.max(0, Math.round(Number(m.bestSurvivalSec) || 0))
    }
  });
}

function hydrateSurvivorSave(jsonString) {
  const fallback = {
    gold: 400,
    blueprints: 5,
    selectedWeaponId: 'shotgun',
    highestChapterUnlocked: 1,
    armoryRanks: { atk: 0, hp: 0, speed: 0, magnet: 0 },
    victories: 0,
    runsPlayed: 0,
    totalKills: 0,
    bestSurvivalSec: 0
  };
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return fallback;
  }
  try {
    const parsed = JSON.parse(jsonString);
    const raw = parsed && typeof parsed === 'object' ? (parsed.survivor || parsed) : null;
    if (!raw || typeof raw.gold !== 'number' || !Number.isFinite(raw.gold) || raw.gold < 0) {
      return fallback;
    }
    const validWeapons = new Set(['shotgun', 'revolver', 'kunai', 'void_gun']);
    const armoryCaps = { atk: 10, hp: 10, speed: 8, magnet: 8 };
    const armoryRanks = {};
    for (const [k, maxR] of Object.entries(armoryCaps)) {
      const val = Number(raw.armoryRanks?.[k] ?? 0);
      armoryRanks[k] = Number.isFinite(val) ? Math.max(0, Math.min(maxR, Math.round(val))) : 0;
    }
    return {
      gold: Math.round(raw.gold),
      blueprints: Number.isFinite(Number(raw.blueprints)) ? Math.max(0, Math.round(Number(raw.blueprints))) : 5,
      selectedWeaponId: validWeapons.has(raw.selectedWeaponId) ? raw.selectedWeaponId : 'shotgun',
      highestChapterUnlocked: Number.isFinite(Number(raw.highestChapterUnlocked))
        ? Math.max(1, Math.min(4, Math.round(Number(raw.highestChapterUnlocked))))
        : 1,
      armoryRanks,
      victories: Number.isFinite(Number(raw.victories)) ? Math.max(0, Math.round(Number(raw.victories))) : 0,
      runsPlayed: Number.isFinite(Number(raw.runsPlayed)) ? Math.max(0, Math.round(Number(raw.runsPlayed))) : 0,
      totalKills: Number.isFinite(Number(raw.totalKills)) ? Math.max(0, Math.round(Number(raw.totalKills))) : 0,
      bestSurvivalSec: Number.isFinite(Number(raw.bestSurvivalSec)) ? Math.max(0, Math.round(Number(raw.bestSurvivalSec))) : 0
    };
  } catch {
    return fallback;
  }
}

// Mobile APK UI & Canvas Controller for Outbreak Protocol (bundled into assets/app.js)

const SURV_SAVE_KEY = 'outbreakprotocol_save_v1';
const PX_PER_UNIT = 24;

let survHapticsEnabled = true;
function survHaptic(style) {
  if (!survHapticsEnabled) return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
      window.AndroidBridge.haptic(style);
    }
  } catch {}
}

function loadSavedSurvivorMeta() {
  let raw = '';
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadState === 'function') {
      raw = window.AndroidBridge.loadState() || '';
    }
  } catch {}
  if (!raw) {
    try { raw = localStorage.getItem(SURV_SAVE_KEY) || ''; } catch {}
  }
  return hydrateSurvivorSave(raw);
}

function persistSurvivorMeta(metaObj) {
  const json = serializeSurvivorSave(metaObj);
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveState === 'function') {
      window.AndroidBridge.saveState(json);
    }
  } catch {}
  try { localStorage.setItem(SURV_SAVE_KEY, json); } catch {}
}

const survAudio = {
  enabled: true,
  pausedByLifecycle: false,
  ctx: null,
  ensure() {
    if (!this.enabled || this.pausedByLifecycle) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  },
  playTone(freq = 320, endFreq = 120, dur = 0.06, type = 'triangle', vol = 0.04) {
    if (!this.ensure()) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + dur);
  },
  playChime() {
    if (!this.ensure()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.14, 'triangle', 0.045), idx * 45);
    });
  }
};

// Load illustrated assets (relative paths work offline inside WebView & dist inline script replaces/preloads)
const SURV_IMGS = {};
if (typeof Image !== 'undefined') {
  const imgNames = {
    street: 'img/street_tile.jpg',
    survivor: 'img/survivor.png',
    walker: 'img/walker.png',
    spitter: 'img/spitter.png',
    boss: 'img/boss.png'
  };
  for (const [k, src] of Object.entries(imgNames)) {
    const im = new Image();
    im.src = (window.__SURV_IMG_OVERRIDES && window.__SURV_IMG_OVERRIDES[k]) || src;
    SURV_IMGS[k] = im;
  }
}

function getReadyImg(key) {
  const im = SURV_IMGS[key];
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

let meta = loadSavedSurvivorMeta();
let currentChapter = meta.highestChapterUnlocked || 1;
let run = createSurvivorRunState({ meta, chapter: currentChapter, seed: Date.now() & 0xffff });
let summaryRecordedForRun = false;
let toastText = '';
let toastTimer = 0;

window.__OUTBREAK_STATE__ = () => ({ meta, run, currentChapter });

// Floating 1-thumb stick & keyboard fallback
let floatingStick = null;
const keysDown = new Set();

const canvas = document.getElementById('survivor-canvas');
const touchHint = document.getElementById('touch-hint');

if (canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    survAudio.ensure();
    if (touchHint) touchHint.classList.add('is-faded');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    floatingStick = { id: e.pointerId, originX: lx, originY: ly, curX: lx, curY: ly, maxR: 52 };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!floatingStick || e.pointerId !== floatingStick.id) return;
    const rect = canvas.getBoundingClientRect();
    floatingStick.curX = e.clientX - rect.left;
    floatingStick.curY = e.clientY - rect.top;
  });

  const endPointer = (e) => {
    if (floatingStick && e.pointerId === floatingStick.id) {
      floatingStick = null;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
}

window.addEventListener('keydown', (e) => keysDown.add(e.code));
window.addEventListener('keyup', (e) => keysDown.delete(e.code));

function computeInputVector() {
  if (floatingStick) {
    const dx = floatingStick.curX - floatingStick.originX;
    const dy = floatingStick.curY - floatingStick.originY;
    const d = Math.hypot(dx, dy);
    if (d < 4) return { moveX: 0, moveY: 0 };
    const ratio = Math.min(1, d / floatingStick.maxR);
    return { moveX: (dx / d) * ratio, moveY: (dy / d) * ratio };
  }
  let kx = 0;
  let ky = 0;
  if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) kx -= 1;
  if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) kx += 1;
  if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) ky -= 1;
  if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) ky += 1;
  const km = Math.hypot(kx, ky);
  return km > 0 ? { moveX: kx / km, moveY: ky / km } : { moveX: 0, moveY: 0 };
}

function showEventToast(text, duration = 2.2) {
  toastText = text;
  toastTimer = duration;
  const el = document.getElementById('event-toast');
  if (el) {
    el.textContent = text;
    el.classList.remove('is-hidden');
  }
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function shortCode(id) {
  const map = {
    shotgun: 'SG',
    revolver: 'RV',
    kunai: 'KN',
    void_gun: 'VG',
    drone_a: 'DA',
    drone_b: 'DB',
    destroyer: 'DY',
    guardian: 'GD',
    soccer_ball: 'SB',
    lightning: 'LT',
    rpg: 'RP',
    molotov: 'ML',
    hi_power_bullet: 'ATK',
    energy_cube: 'CD',
    he_fuel: 'AREA',
    exo_bracer: 'DUR',
    sports_boots: 'SPD',
    kineti_scroll: 'XP',
    oil_bond: 'GOLD'
  };
  return map[id] || id.slice(0, 3).toUpperCase();
}

function updateHudDom() {
  const p = run.player;
  const xpPct = Math.max(0, Math.min(100, (p.xp / Math.max(1, p.xpToNext)) * 100));
  document.getElementById('xp-fill').style.width = `${xpPct.toFixed(1)}%`;
  document.getElementById('hud-lv').textContent = `LV ${p.level}`;

  const clockEl = document.getElementById('hud-clock');
  clockEl.textContent = run.boss ? 'BOSS' : formatClock(run.chapterTime);
  clockEl.classList.toggle('is-boss', Boolean(run.boss));

  document.getElementById('hud-kills').textContent = `${run.kills} KO`;
  document.getElementById('hud-gold').textContent = `${(meta.gold || 0) + (run.goldEarned || 0)} G`;

  const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const hpFill = document.getElementById('hp-fill');
  hpFill.style.width = `${hpPct.toFixed(1)}%`;
  hpFill.classList.toggle('is-low', hpPct < 35);
  document.getElementById('hp-text').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

  const bossBanner = document.getElementById('boss-banner');
  if (run.boss) {
    bossBanner.classList.remove('is-hidden');
    document.getElementById('boss-name').textContent = (run.boss.name || 'SECTOR BOSS').toUpperCase();
    document.getElementById('boss-hp-text').textContent = `${Math.max(0, Math.ceil(run.boss.hp))} / ${run.boss.maxHp}`;
    document.getElementById('boss-hp-fill').style.width = `${Math.max(0, Math.min(100, (run.boss.hp / Math.max(1, run.boss.maxHp)) * 100)).toFixed(1)}%`;
  } else {
    bossBanner.classList.add('is-hidden');
  }

  // Slot strip (6 active + 6 passive pips)
  const actEntries = Object.values(run.activeSkills || {});
  let actHtml = '';
  for (let i = 0; i < 6; i++) {
    const sk = actEntries[i];
    if (sk) {
      const starText = sk.isEvo ? 'EVO' : `${sk.stars}★`;
      actHtml += `<div class="slot-pip is-filled ${sk.isEvo ? 'is-evo' : ''}"><span>${shortCode(sk.id)}</span><span class="slot-stars">${starText}</span></div>`;
    } else {
      actHtml += '<div class="slot-pip"><span>-</span></div>';
    }
  }
  document.getElementById('active-slots').innerHTML = actHtml;

  const pasEntries = Object.values(run.passiveSupplies || {});
  let pasHtml = '';
  for (let i = 0; i < 6; i++) {
    const ps = pasEntries[i];
    if (ps) {
      pasHtml += `<div class="slot-pip is-passive"><span>${shortCode(ps.id)}</span><span class="slot-stars">${ps.stars}★</span></div>`;
    } else {
      pasHtml += '<div class="slot-pip"><span>-</span></div>';
    }
  }
  document.getElementById('passive-slots').innerHTML = pasHtml;
}

function renderDraftModal() {
  const modal = document.getElementById('draft-modal');
  if (!run.pendingDraft) {
    modal.classList.add('is-hidden');
    return;
  }
  modal.classList.remove('is-hidden');
  document.getElementById('draft-lv-chip').textContent = `LV ${run.pendingDraft.level}`;
  const container = document.getElementById('draft-cards');
  container.innerHTML = run.pendingDraft.options.map((opt) => {
    const cls = opt.isEvo ? 'is-evo' : opt.slotType === 'passive' ? 'is-passive' : '';
    const tag = opt.isEvo ? '6-STAR EVO' : opt.slotType === 'passive' ? 'SUPPLY' : opt.slotType === 'bonus' ? 'BONUS' : 'WEAPON';
    const stars = opt.isEvo ? '★★★★★★ EVO' : `${'★'.repeat(opt.stars)}${'☆'.repeat(Math.max(0, (opt.maxStars || 5) - opt.stars))}`;
    const hint = opt.evoHint ? `<div class="draft-card-hint">EVO Pair: ${opt.evoHint}</div>` : '';
    return `
      <button type="button" class="draft-card ${cls}" data-draft-id="${opt.id}">
        <div class="draft-card-top">
          <span class="draft-card-title">${opt.name}</span>
          <span class="draft-card-tag">${tag}</span>
        </div>
        <div class="draft-card-stars tabular">${stars}</div>
        <div class="draft-card-desc">${opt.desc}</div>
        ${hint}
      </button>
    `;
  }).join('');

  container.querySelectorAll('[data-draft-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-draft-id');
      chooseDraftOption(run, id);
      survHaptic('light');
      survAudio.playTone(640, 880, 0.08, 'triangle', 0.05);
      renderDraftModal();
      updateHudDom();
    });
  });
}

function renderChestModal() {
  const modal = document.getElementById('chest-modal');
  if (!run.pendingChest) {
    modal.classList.add('is-hidden');
    return;
  }
  modal.classList.remove('is-hidden');
  document.getElementById('chest-rolls-chip').textContent = `x${run.pendingChest.rolls}`;
  document.getElementById('chest-rewards').innerHTML = run.pendingChest.rewards.map((rw) => {
    const cls = rw.isEvo ? 'is-evo' : rw.slotType === 'passive' ? 'is-passive' : '';
    const tag = rw.isEvo ? 'EVO UNLOCKED' : rw.slotType.toUpperCase();
    return `
      <div class="draft-card ${cls}">
        <div class="draft-card-top">
          <span class="draft-card-title">${rw.name}</span>
          <span class="draft-card-tag">${tag}</span>
        </div>
        <div class="draft-card-desc">${rw.desc}</div>
      </div>
    `;
  }).join('');
}

function renderArmoryModal() {
  const modal = document.getElementById('armory-modal');
  if (modal.classList.contains('is-hidden')) return;

  document.getElementById('armory-meta-sub').textContent =
    `Gold: ${meta.gold} · Blueprints: ${meta.blueprints} · Wins: ${meta.victories}`;

  const wg = document.getElementById('weapon-grid');
  wg.innerHTML = Object.values(PRIMARY_WEAPONS).map((w) => {
    const sel = meta.selectedWeaponId === w.id ? 'is-selected' : '';
    return `
      <button type="button" class="weapon-card ${sel}" data-weapon-id="${w.id}">
        <div class="weapon-name">${w.name}</div>
        <div class="weapon-arch">${w.archetype}</div>
        <div class="weapon-evo">EVO: ${w.evoName}</div>
      </button>
    `;
  }).join('');
  wg.querySelectorAll('[data-weapon-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = selectPrimaryWeapon(meta, btn.getAttribute('data-weapon-id'));
      if (res.ok) {
        meta = res.meta;
        persistSurvivorMeta(meta);
        survHaptic('light');
        renderArmoryModal();
      }
    });
  });

  const cr = document.getElementById('chapter-row');
  cr.innerHTML = CHAPTER_TITLES.map((title, idx) => {
    const chNum = idx + 1;
    const unlocked = chNum <= (meta.highestChapterUnlocked || 1);
    const sel = currentChapter === chNum ? 'is-selected' : '';
    return `<button type="button" class="chapter-btn ${sel}" data-ch="${chNum}" ${unlocked ? '' : 'disabled'}>Ch.${chNum}</button>`;
  }).join('');
  cr.querySelectorAll('[data-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentChapter = Number(btn.getAttribute('data-ch')) || 1;
      survHaptic('light');
      renderArmoryModal();
    });
  });

  const ul = document.getElementById('armory-upgrades');
  ul.innerHTML = Object.values(ARMORY_UPGRADES).map((up) => {
    const rank = meta.armoryRanks?.[up.id] || 0;
    const maxed = rank >= up.maxRank;
    const goldCost = up.baseCost + rank * up.costStep;
    const bpCost = Math.floor(rank / 2);
    const afford = !maxed && meta.gold >= goldCost && meta.blueprints >= bpCost;
    const btnText = maxed ? 'MAX' : `${goldCost}G${bpCost > 0 ? ` + ${bpCost}BP` : ''}`;
    return `
      <div class="upgrade-row">
        <div class="upgrade-info">
          <div class="upgrade-name">${up.name} (${rank}/${up.maxRank})</div>
          <div class="upgrade-desc">${up.bonusDesc}</div>
        </div>
        <button type="button" class="btn-buy tabular" data-up-key="${up.id}" ${afford ? '' : 'disabled'}>${btnText}</button>
      </div>
    `;
  }).join('');
  ul.querySelectorAll('[data-up-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = purchaseArmoryUpgrade(meta, btn.getAttribute('data-up-key'));
      if (res.ok) {
        meta = res.meta;
        persistSurvivorMeta(meta);
        survHaptic('medium');
        survAudio.playTone(540, 760, 0.08, 'triangle', 0.05);
        renderArmoryModal();
        updateHudDom();
      }
    });
  });
}

function renderSummaryModal() {
  const modal = document.getElementById('summary-modal');
  if (run.runStatus === 'playing') {
    modal.classList.add('is-hidden');
    return;
  }
  if (!summaryRecordedForRun) {
    meta = recordRunSummary(meta, run);
    persistSurvivorMeta(meta);
    summaryRecordedForRun = true;
  }
  if (!document.getElementById('armory-modal').classList.contains('is-hidden') ||
      !document.getElementById('reset-modal').classList.contains('is-hidden')) {
    modal.classList.add('is-hidden');
    return;
  }
  modal.classList.remove('is-hidden');
  const won = run.runStatus === 'victory';
  document.getElementById('summary-title').textContent = won ? 'SECTOR CLEARED!' : 'SURVIVOR DOWN';
  document.getElementById('summary-sub').textContent = `${run.chapterTitle} (Ch.${run.chapter})`;
  const badge = document.getElementById('summary-badge');
  badge.textContent = won ? 'VICTORY' : 'DEFEAT';
  badge.classList.toggle('is-defeat', !won);

  const goldBonus = (run.goldEarned || 0) + (won ? 280 * run.chapter : 40);
  const bpBonus = (run.blueprintsEarned || 0) + (won ? 3 + run.chapter : 1);
  document.getElementById('summary-stats').innerHTML = `
    <div class="summary-stat"><div class="summary-stat-label">Survived</div><div class="summary-stat-val tabular">${formatClock(run.chapterTime)}</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Kills</div><div class="summary-stat-val tabular">${run.kills}</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Gold Earned</div><div class="summary-stat-val amber-text tabular">+${goldBonus} G</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Blueprints</div><div class="summary-stat-val tabular">+${bpBonus} BP</div></div>
  `;

  const entries = Object.entries(run.damageDealt || {}).sort((a, b) => b[1] - a[1]);
  const topDmg = Math.max(1, entries[0]?.[1] || 1);
  document.getElementById('summary-dmg-bars').innerHTML = entries.slice(0, 6).map(([id, dmg]) => {
    const label = PRIMARY_WEAPONS[id]?.name || ACTIVE_SKILLS[id]?.name || (id === 'destroyer' ? 'Destroyer EVO' : id);
    const pct = Math.min(100, Math.round((dmg / topDmg) * 100));
    return `
      <div class="dmg-row">
        <div class="dmg-row-head"><span>${label}</span><span class="tabular">${dmg.toLocaleString()}</span></div>
        <div class="dmg-bar-track"><div class="dmg-bar-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');
}

function startFreshRun() {
  summaryRecordedForRun = false;
  floatingStick = null;
  run = createSurvivorRunState({ meta, chapter: currentChapter, seed: Date.now() & 0xffff });
  document.getElementById('armory-modal').classList.add('is-hidden');
  document.getElementById('summary-modal').classList.add('is-hidden');
  document.getElementById('draft-modal').classList.add('is-hidden');
  document.getElementById('chest-modal').classList.add('is-hidden');
  updateHudDom();
}

// Button handlers
document.getElementById('btn-armory').addEventListener('click', () => {
  document.getElementById('armory-modal').classList.remove('is-hidden');
  renderArmoryModal();
});
document.getElementById('btn-close-armory').addEventListener('click', () => {
  document.getElementById('armory-modal').classList.add('is-hidden');
});
document.getElementById('btn-deploy-run').addEventListener('click', () => {
  survHaptic('medium');
  startFreshRun();
});
document.getElementById('btn-claim-chest').addEventListener('click', () => {
  claimSupplyChest(run);
  survHaptic('light');
  renderChestModal();
  updateHudDom();
});
document.getElementById('btn-summary-replay').addEventListener('click', () => {
  survHaptic('medium');
  startFreshRun();
});
document.getElementById('btn-summary-armory').addEventListener('click', () => {
  document.getElementById('summary-modal').classList.add('is-hidden');
  document.getElementById('armory-modal').classList.remove('is-hidden');
  renderArmoryModal();
});

const audioBtn = document.getElementById('btn-audio');
audioBtn.addEventListener('click', () => {
  survAudio.enabled = !survAudio.enabled;
  audioBtn.classList.toggle('is-off', !survAudio.enabled);
  audioBtn.textContent = survAudio.enabled ? 'SFX' : 'MUTE';
});

const hapBtn = document.getElementById('btn-haptics');
hapBtn.addEventListener('click', () => {
  survHapticsEnabled = !survHapticsEnabled;
  hapBtn.classList.toggle('is-off', !survHapticsEnabled);
});

document.getElementById('btn-reset-save').addEventListener('click', () => {
  document.getElementById('reset-modal').classList.remove('is-hidden');
});
document.getElementById('btn-reset-cancel').addEventListener('click', () => {
  document.getElementById('reset-modal').classList.add('is-hidden');
});
document.getElementById('btn-reset-confirm').addEventListener('click', () => {
  meta = createInitialSurvivorMeta();
  currentChapter = 1;
  persistSurvivorMeta(meta);
  document.getElementById('reset-modal').classList.add('is-hidden');
  startFreshRun();
});

window.addEventListener('apk-lifecycle', (e) => {
  if (e.detail === 'pause') {
    survAudio.pausedByLifecycle = true;
    keysDown.clear();
    floatingStick = null;
    persistSurvivorMeta(meta);
  } else if (e.detail === 'resume') {
    survAudio.pausedByLifecycle = false;
  }
});

window.__handleAndroidBack = () => {
  for (const id of ['reset-modal', 'armory-modal']) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('is-hidden')) {
      el.classList.add('is-hidden');
      return 'handled';
    }
  }
  return 'exit';
};

const hitScratch = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const hitScratchCtx = hitScratch ? hitScratch.getContext('2d') : null;

function drawWorldSprite(ctx, img, sx, sy, heightPx, flip, flash) {
  const wPx = heightPx * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  ctx.translate(sx, sy);
  if (flip) ctx.scale(-1, 1);
  if (flash > 0 && hitScratch && hitScratchCtx) {
    const sw = Math.max(1, Math.ceil(wPx));
    const sh = Math.max(1, Math.ceil(heightPx));
    if (hitScratch.width !== sw || hitScratch.height !== sh) {
      hitScratch.width = sw;
      hitScratch.height = sh;
    } else {
      hitScratchCtx.clearRect(0, 0, sw, sh);
    }
    hitScratchCtx.globalCompositeOperation = 'source-over';
    hitScratchCtx.drawImage(img, 0, 0, sw, sh);
    hitScratchCtx.globalCompositeOperation = 'source-atop';
    hitScratchCtx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    hitScratchCtx.fillRect(0, 0, sw, sh);
    hitScratchCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(hitScratch, -wPx / 2, -heightPx * 0.85, wPx, heightPx);
  } else {
    ctx.drawImage(img, -wPx / 2, -heightPx * 0.85, wPx, heightPx);
  }
  ctx.restore();
}

function renderCanvasWorld() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(260, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const p = run.player;
  const camX = p.x;
  const camY = p.y;
  const toScreen = (wx, wy) => ({
    sx: w / 2 + (wx - camX) * PX_PER_UNIT,
    sy: h / 2 + (wy - camY) * PX_PER_UNIT
  });

  // 1. Tiled night city street background
  const streetImg = getReadyImg('street');
  if (streetImg) {
    const tilePx = 280;
    const offX = ((-camX * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    const offY = ((-camY * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    for (let tx = offX - tilePx; tx < w + tilePx; tx += tilePx) {
      for (let ty = offY - tilePx; ty < h + tilePx; ty += tilePx) {
        ctx.drawImage(streetImg, tx, ty, tilePx, tilePx);
      }
    }
    ctx.fillStyle = 'rgba(7, 11, 18, 0.36)';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Boss Cage Electrified Fence & Ground Telegraphs
  if (run.bossCage) {
    const cg = run.bossCage;
    const tl = toScreen(cg.cx - cg.halfW, cg.cy - cg.halfH);
    const br = toScreen(cg.cx + cg.halfW, cg.cy + cg.halfH);
    const cw = br.sx - tl.sx;
    const ch = br.sy - tl.sy;
    ctx.save();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
    ctx.fillRect(0, 0, w, tl.sy);
    ctx.fillRect(0, br.sy, w, h - br.sy);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(tl.sx, tl.sy, cw, ch);
    ctx.setLineDash([]);
    // Hazard corner pylons
    for (const [px, py] of [[tl.sx, tl.sy], [br.sx, tl.sy], [tl.sx, br.sy], [br.sx, br.sy]]) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (run.boss && run.boss.telegraph) {
    const b = run.boss;
    const bp = toScreen(b.x, b.y);
    const tp = toScreen(b.telegraph.tx, b.telegraph.ty);
    ctx.save();
    if (b.telegraph.kind === 'charge') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bp.sx, bp.sy); ctx.lineTo(tp.sx, tp.sy); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bp.sx, bp.sy, 68, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Persistent Zones (Void Vortex, Gloom Nova Shield Dome, Molotov, Lightning, RPG Blast)
  for (const z of run.zones) {
    const zp = toScreen(z.x, z.y);
    const rPx = z.radius * PX_PER_UNIT;
    ctx.save();
    if (z.kind === 'vortex' || z.kind === 'gloom_nova') {
      const grad = ctx.createRadialGradient(zp.sx, zp.sy, 4, zp.sx, zp.sy, rPx);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0.92)');
      grad.addColorStop(0.55, z.shieldDome ? 'rgba(14, 165, 233, 0.45)' : 'rgba(56, 189, 248, 0.25)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
      if (z.shieldDome) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (z.kind === 'molotov' || z.kind === 'fuel_barrel') {
      const fg = ctx.createRadialGradient(zp.sx, zp.sy, 4, zp.sx, zp.sy, rPx);
      fg.addColorStop(0, z.kind === 'fuel_barrel' ? 'rgba(56, 189, 248, 0.5)' : 'rgba(245, 158, 11, 0.5)');
      fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    } else if (z.kind === 'lightning') {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(zp.sx + 6, zp.sy - 140);
      ctx.lineTo(zp.sx - 8, zp.sy - 65);
      ctx.lineTo(zp.sx + 4, zp.sy - 30);
      ctx.lineTo(zp.sx, zp.sy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    } else if (z.kind === 'rpg_blast') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 4. Field Crates & Pickups
  for (const c of run.crates) {
    const cp = toScreen(c.x, c.y);
    ctx.save();
    ctx.translate(cp.sx, cp.sy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-10, -8, 22, 22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -10); ctx.lineTo(10, 10);
    ctx.moveTo(10, -10); ctx.lineTo(-10, 10);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.fillStyle = '#fde68a';
    for (const [rx, ry] of [[-9, -9], [7, -9], [-9, 7], [7, 7]]) ctx.fillRect(rx, ry, 2, 2);
    ctx.restore();
  }

  for (const pk of run.pickups) {
    const pp = toScreen(pk.x, pk.y);
    if (pk.kind.startsWith('gem_')) {
      ctx.fillStyle = pk.kind === 'gem_gold' ? '#fbbf24' : pk.kind === 'gem_blue' ? '#38bdf8' : '#10b981';
      ctx.beginPath();
      ctx.moveTo(pp.sx, pp.sy - 6);
      ctx.lineTo(pp.sx + 5, pp.sy);
      ctx.lineTo(pp.sx, pp.sy + 6);
      ctx.lineTo(pp.sx - 5, pp.sy);
      ctx.closePath();
      ctx.fill();
    } else if (pk.kind === 'magnet') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('M', pp.sx, pp.sy + 3);
    } else if (pk.kind === 'meat') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.font = '900 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('+', pp.sx, pp.sy + 3.5);
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('B', pp.sx, pp.sy + 3);
    } else if (pk.kind === 'gold') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 5. Depth-Sorted Enemies & Player Survivor
  const actors = [];
  const tNow = performance.now();
  for (const e of run.enemies) {
    actors.push({
      y: e.y,
      draw: () => {
        const ep = toScreen(e.x, e.y);
        const key = e.kind === 'boss' ? 'boss' : e.kind === 'spitter' ? 'spitter' : 'walker';
        const img = getReadyImg(key);
        const baseH = e.kind === 'boss' ? 116 : e.kind === 'elite' ? 68 : 48;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(ep.sx, ep.sy + 2, baseH * 0.32, baseH * 0.14, 0, 0, Math.PI * 2); ctx.fill();
        if (img) {
          const bob = Math.sin(tNow / 160 + e.x * 2) * 1.6;
          if (e.kind === 'elite') {
            ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14;
            drawWorldSprite(ctx, img, ep.sx, ep.sy + bob, baseH, p.x > e.x, e.hitFlash);
            ctx.restore();
          } else {
            drawWorldSprite(ctx, img, ep.sx, ep.sy + bob, baseH, p.x > e.x, e.hitFlash);
          }
        } else {
          ctx.fillStyle = e.kind === 'boss' ? '#dc2626' : '#f97316';
          ctx.beginPath(); ctx.arc(ep.sx, ep.sy - baseH * 0.3, baseH * 0.3, 0, Math.PI * 2); ctx.fill();
        }
        if (e.kind !== 'boss' && e.hp < e.maxHp) {
          const bw = e.kind === 'elite' ? 40 : 24;
          const by = ep.sy - baseH * 0.92;
          ctx.fillStyle = '#0f172a'; ctx.fillRect(ep.sx - bw / 2, by, bw, 4);
          ctx.fillStyle = e.kind === 'elite' ? '#fbbf24' : '#ef4444';
          ctx.fillRect(ep.sx - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 4);
        }
      }
    });
  }

  actors.push({
    y: p.y,
    draw: () => {
      const pp = toScreen(p.x, p.y);
      // Directional aim reticle under feet (decoupled facingDir!)
      const ang = Math.atan2(p.facingY, p.facingX);
      ctx.save();
      ctx.translate(pp.sx, pp.sy + 4);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(15, -7);
      ctx.lineTo(18, 0);
      ctx.lineTo(15, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath(); ctx.ellipse(pp.sx, pp.sy + 4, 18, 8, 0, 0, Math.PI * 2); ctx.fill();

      // Survivor sprite
      const heroImg = getReadyImg('survivor');
      if (heroImg) {
        const moveBob = (Math.abs(p.vx) + Math.abs(p.vy)) > 0.2 ? Math.sin(tNow / 110) * 2 : 0;
        ctx.save();
        if (p.hitInvuln > 0) ctx.globalAlpha = 0.65;
        drawWorldSprite(ctx, heroImg, pp.sx, pp.sy + moveBob, 58, p.facingX < -0.1, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(pp.sx, pp.sy - 16, 14, 0, Math.PI * 2); ctx.fill();
      }

      // Autonomous hovering Drones
      const drawPod = (dx, dy, hullCol, coreCol) => {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(7, 5); ctx.moveTo(7, -5); ctx.lineTo(-7, 5); ctx.stroke();
        ctx.fillStyle = hullCol;
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = coreCol;
        ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      if (run.activeSkills.drone_a || run.activeSkills.destroyer) {
        drawPod(pp.sx - 24, pp.sy - 44 + Math.sin(tNow / 180) * 3, run.activeSkills.destroyer ? '#991b1b' : '#cbd5e1', run.activeSkills.destroyer ? '#fbbf24' : '#f59e0b');
      }
      if (run.activeSkills.drone_b || run.activeSkills.destroyer) {
        drawPod(pp.sx + 24, pp.sy - 44 + Math.cos(tNow / 180) * 3, run.activeSkills.destroyer ? '#991b1b' : '#1e293b', run.activeSkills.destroyer ? '#38bdf8' : '#38bdf8');
      }

      // Revolver cylinder / reload HUD bar right above survivor
      if (p.primaryWeaponId === 'revolver') {
        const barY = pp.sy - 62;
        if (p.reloadTimer > 0) {
          const prog = 1 - p.reloadTimer / p.reloadDuration;
          ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(pp.sx - 18, barY, 36, 5);
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(pp.sx - 18, barY, 36 * Math.max(0, prog), 5);
        } else {
          for (let i = 0; i < p.maxClip; i++) {
            ctx.fillStyle = i < p.clipAmmo ? '#fbbf24' : '#334155';
            ctx.fillRect(pp.sx - 16 + i * 6, barY, 4, 4);
          }
        }
      }
    }
  });

  actors.sort((a, b) => a.y - b.y);
  actors.forEach((a) => a.draw());

  // 6. Spinning Orbiters (Guardian Sawblades)
  for (const ob of run.orbiters) {
    const op = toScreen(ob.x, ob.y);
    ctx.save();
    ctx.translate(op.sx, op.sy);
    ctx.rotate(tNow * 0.018);
    const bladeCol = ob.evo ? '#f59e0b' : '#38bdf8';
    ctx.fillStyle = bladeCol;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = i % 2 === 0 ? 13 : 8;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 7. Player Projectiles & Enemy Bullets
  for (const pr of run.projectiles) {
    const pp = toScreen(pr.x, pr.y);
    ctx.save();
    if (pr.kind === 'gatling' || pr.kind === 'slug' || pr.kind === 'reaper_slug') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'reaper_slug' ? '#ef4444' : '#fde047';
      ctx.fillRect(-10, -2, 20, 4);
    } else if (pr.kind === 'kunai' || pr.kind === 'shuriken') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'shuriken' ? '#38bdf8' : '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -4); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
    } else if (pr.kind === 'soccer_ball' || pr.kind === 'quantum_ball') {
      ctx.fillStyle = pr.kind === 'quantum_ball' ? '#22d3ee' : '#f8fafc';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, pr.radius * PX_PER_UNIT, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'destroyer_missile' ? '#ef4444' : '#fbbf24';
      ctx.fillRect(-6, -2.2, 12, 4.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, -1.3, 4, 2.6);
    }
    ctx.restore();
  }

  for (const ep of run.enemyProjectiles) {
    const p2 = toScreen(ep.x, ep.y);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(p2.sx, p2.sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.beginPath(); ctx.arc(p2.sx, p2.sy, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 8. Ambient Vignette & Floating 1-Thumb Virtual Stick Overlay
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(5,8,14,0.58)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  if (floatingStick) {
    const { originX, originY, curX, curY, maxR } = floatingStick;
    const dx = curX - originX;
    const dy = curY - originY;
    const d = Math.hypot(dx, dy);
    const cd = Math.min(maxR, d);
    const kx = d > 1 ? originX + (dx / d) * cd : originX;
    const ky = d > 1 ? originY + (dy / d) * cd : originY;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(originX, originY, maxR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.beginPath(); ctx.arc(kx, ky, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

let lastFrameTs = 0;
function tickFrame(ts) {
  const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
  lastFrameTs = ts;

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      document.getElementById('event-toast').classList.add('is-hidden');
    }
  }

  const armoryOpen = !document.getElementById('armory-modal').classList.contains('is-hidden');
  const resetOpen = !document.getElementById('reset-modal').classList.contains('is-hidden');
  if (!armoryOpen && !resetOpen && run.runStatus === 'playing' && !run.pendingDraft && !run.pendingChest) {
    const rect = canvas ? canvas.getBoundingClientRect() : { width: 390, height: 680 };
    const { moveX, moveY } = computeInputVector();
    stepSurvivorWorld(run, dt, {
      moveX,
      moveY,
      viewHalfW: Math.max(5.5, rect.width / (2 * PX_PER_UNIT)),
      viewHalfH: Math.max(8.5, rect.height / (2 * PX_PER_UNIT))
    });

    for (const ev of run.events || []) {
      if (ev.type === 'levelUp') {
        survAudio.playChime();
        survHaptic('light');
      } else if (ev.type === 'bossSpawn') {
        survAudio.playTone(140, 65, 0.35, 'sawtooth', 0.06);
        survHaptic('double');
        showEventToast(`BOSS LOCKDOWN: ${ev.name}`, 2.6);
      } else if (ev.type === 'bossDefeated') {
        survAudio.playChime();
        survHaptic('double');
      } else if (ev.type === 'magnetPulse') {
        showEventToast('MAGNET SURGE!', 1.5);
      } else if (ev.type === 'bombBlast') {
        survAudio.playTone(120, 40, 0.25, 'sawtooth', 0.07);
        survHaptic('heavy');
        showEventToast('AIRSTRIKE CLEARED!', 1.5);
      } else if (ev.type === 'playerHit') {
        survHaptic('light');
      }
    }
  }

  renderCanvasWorld();
  updateHudDom();
  renderDraftModal();
  renderChestModal();
  renderSummaryModal();

  requestAnimationFrame(tickFrame);
}

// Dismiss splash smoothly on first paint
setTimeout(() => {
  const sp = document.getElementById('boot-splash');
  if (sp) {
    sp.classList.add('is-fading');
    setTimeout(() => { sp.style.display = 'none'; }, 380);
  }
}, 820);

updateHudDom();
requestAnimationFrame(tickFrame);

})();

