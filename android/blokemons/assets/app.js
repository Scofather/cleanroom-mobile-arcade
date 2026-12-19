(function () {

  'use strict';

// Clean-room deterministic engine for Blokemons (Street-Map Creature Catcher)
// Zero DOM dependencies; exports only `export const` / `export function` for IIFE bundling.

const BLOKEMON_SPECIES = {
  voltbox: {
    id: 'voltbox',
    name: 'Voltbox',
    evolvedName: 'Arcvault',
    element: 'Spark',
    color: '#0ea5e9',
    accent: '#fbbf24',
    sprite: 'voltbox.png',
    baseCp: 320,
    baseHp: 82,
    baseAtk: 18,
    baseCatchRate: 0.48,
    fleeChance: 0.14,
    evolveShards: 15,
    rarity: 'common',
    eggWeight: 3,
    bio: 'A snappy street-corner fox whose cyan ears charge off crosswalk buzzers.'
  },
  mossbrick: {
    id: 'mossbrick',
    name: 'Mossbrick',
    evolvedName: 'Bastionmoss',
    element: 'Brick',
    color: '#10b981',
    accent: '#d97706',
    sprite: 'mossbrick.png',
    baseCp: 360,
    baseHp: 108,
    baseAtk: 15,
    baseCatchRate: 0.45,
    fleeChance: 0.1,
    evolveShards: 15,
    rarity: 'common',
    eggWeight: 3,
    bio: 'A sturdy pocket-park shell guardian warmed by a miniature brass lantern.'
  },
  hydromutt: {
    id: 'hydromutt',
    name: 'Hydromutt',
    evolvedName: 'Turbomutt',
    element: 'Hydro',
    color: '#38bdf8',
    accent: '#14b8a6',
    sprite: 'hydromutt.png',
    baseCp: 345,
    baseHp: 94,
    baseAtk: 17,
    baseCatchRate: 0.46,
    fleeChance: 0.12,
    evolveShards: 15,
    rarity: 'common',
    eggWeight: 3,
    bio: 'A ceramic hydrant hound that splashes coolant mist across summer intersections.'
  },
  kilnowl: {
    id: 'kilnowl',
    name: 'Kilnowl',
    evolvedName: 'Furnaceowl',
    element: 'Ember',
    color: '#f97316',
    accent: '#facc15',
    sprite: 'kilnowl.png',
    baseCp: 410,
    baseHp: 88,
    baseAtk: 21,
    baseCatchRate: 0.36,
    fleeChance: 0.16,
    evolveShards: 15,
    rarity: 'uncommon',
    eggWeight: 2,
    bio: 'A rooftop masonry owl whose glowing belly stove warms twilight alleys.'
  },
  ironcrane: {
    id: 'ironcrane',
    name: 'Ironcrane',
    evolvedName: 'Titanframe',
    element: 'Steel',
    color: '#f59e0b',
    accent: '#22d3ee',
    sprite: 'ironcrane.png',
    baseCp: 690,
    baseHp: 148,
    baseAtk: 28,
    baseCatchRate: 0.24,
    fleeChance: 0.18,
    evolveShards: 25,
    rarity: 'raid',
    eggWeight: 1,
    bio: 'A towering construction-crane colossus guarding the downtown Raid Tower.'
  }
};

const BLOKEMON_SPECIES_LIST = Object.values(BLOKEMON_SPECIES);

const ORB_TYPES = {
  basic: { id: 'basic', name: 'Block Orb', mult: 1.0, color: '#ef4444', rim: '#f8fafc', short: 'BLK' },
  ultra: { id: 'ultra', name: 'Hydro Orb', mult: 1.5, color: '#0ea5e9', rim: '#fde68a', short: 'HYD' },
  apex: { id: 'apex', name: 'Apex Orb', mult: 2.15, color: '#f59e0b', rim: '#22d3ee', short: 'APX' }
};

const BERRY_TYPES = {
  sweet: { id: 'sweet', name: 'Amber Berry', catchMult: 1.45, rewardMult: 1.0, color: '#fb923c', desc: '+45% Catch' },
  gold: { id: 'gold', name: 'Gilded Berry', catchMult: 1.1, rewardMult: 2.0, color: '#facc15', desc: '2x Flux/Shards' }
};

const BLOKEMON_MAP_SPEED = 2.6; // world units/s
const BLOKEMON_METERS_PER_UNIT = 24; // brisk rewarding egg hatching while roaming
const BLOKEMON_INTERACT_RANGE = 4.6;
const BLOKEMON_MAX_WILD = 8;

function blkCreateRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function blkClamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function getTrainerLevelInfo(xp) {
  const safeXp = Math.max(0, Math.floor(Number(xp) || 0));
  let level = 1;
  let remaining = safeXp;
  while (level < 50) {
    const need = 150 + (level - 1) * 90;
    if (remaining < need) {
      return { level, xp: safeXp, progress: remaining / need, intoLevel: remaining, needForNext: need };
    }
    remaining -= need;
    level++;
  }
  return { level: 50, xp: safeXp, progress: 1, intoLevel: 0, needForNext: 1 };
}

function computeBlokemonStats(speciesId, level, iv, evolved) {
  const spec = BLOKEMON_SPECIES[speciesId] || BLOKEMON_SPECIES.voltbox;
  const lv = blkClamp(Math.round(Number(level) || 1), 1, 40);
  const safeIv = blkClamp(Math.round(Number(iv) || 10), 1, 15);
  const evoMult = evolved ? 1.48 : 1.0;
  const scale = 1 + (lv - 1) * 0.11 + safeIv * 0.018;
  const cp = Math.round(spec.baseCp * scale * evoMult);
  const maxHp = Math.round(spec.baseHp * (1 + (lv - 1) * 0.08 + safeIv * 0.012) * (evolved ? 1.28 : 1.0));
  const atk = Math.round(spec.baseAtk * (1 + (lv - 1) * 0.09 + safeIv * 0.015) * (evolved ? 1.32 : 1.0));
  return { cp, maxHp, atk };
}

function blkMakeCreature(state, speciesId, level, iv, evolved = false) {
  const spec = BLOKEMON_SPECIES[speciesId] || BLOKEMON_SPECIES.voltbox;
  const safeLv = blkClamp(Math.round(level), 1, 40);
  const safeIv = blkClamp(Math.round(iv), 1, 15);
  const stats = computeBlokemonStats(spec.id, safeLv, safeIv, evolved);
  const uid = `blk_${state._seq++}`;
  return {
    uid,
    speciesId: spec.id,
    level: safeLv,
    iv: safeIv,
    evolved: Boolean(evolved),
    cp: stats.cp,
    maxHp: stats.maxHp,
    atk: stats.atk,
    caughtAt: Math.round(state.mapTime)
  };
}

function blkRollWildSpecies(rng) {
  const r = rng();
  if (r < 0.28) return 'voltbox';
  if (r < 0.54) return 'mossbrick';
  if (r < 0.78) return 'hydromutt';
  if (r < 0.94) return 'kilnowl';
  return 'ironcrane';
}

function blkSpawnBeacons(state) {
  state.beacons = [];
  const offsets = [
    { x: 1.9, y: -1.7, label: 'Crosswalk Hub' },
    { x: -1.9, y: -1.5, label: 'Pocket Park' },
    { x: 1.8, y: 2.3, label: 'Tram Plaza' },
    { x: -1.9, y: 2.5, label: 'Brick Alley' },
    { x: 6.2, y: 0.4, label: 'Lantern Ave' },
    { x: -6.4, y: -0.6, label: 'Canal Pier' }
  ];
  for (let i = 0; i < offsets.length; i++) {
    state.beacons.push({
      id: `beacon_${i + 1}`,
      x: offsets[i].x,
      y: offsets[i].y,
      label: offsets[i].label,
      cooldownSec: 0,
      maxCooldownSec: 25
    });
  }
}

function blkSpawnOneWild(state, minDist = 1.6, maxDist = 7.2) {
  const ang = state._rng() * Math.PI * 2;
  const dist = minDist + state._rng() * (maxDist - minDist);
  const speciesId = blkRollWildSpecies(state._rng);
  const spec = BLOKEMON_SPECIES[speciesId];
  const trainerLv = getTrainerLevelInfo(state.meta.xp).level;
  const level = blkClamp(1 + Math.floor(state._rng() * (trainerLv + 3)), 1, 20);
  const iv = 5 + Math.floor(state._rng() * 11);
  const stats = computeBlokemonStats(speciesId, level, iv, false);
  const spawn = {
    id: `wild_${state._seq++}`,
    speciesId,
    x: state.trainer.x + Math.cos(ang) * dist,
    y: state.trainer.y + Math.sin(ang) * dist,
    level,
    iv,
    cp: stats.cp,
    ttl: 50 + state._rng() * 35,
    bobPhase: state._rng() * Math.PI * 2,
    rarity: spec.rarity
  };
  state.wildSpawns.push(spawn);
  return spawn;
}

function createBlokemonsState({ seed = 1337 } = {}) {
  const rng = blkCreateRng(seed);
  const state = {
    _rng: rng,
    _seq: 1,
    mapTime: 0,
    trainer: {
      x: 0,
      y: 0,
      prevX: 0,
      prevY: 0,
      vx: 0,
      vy: 0,
      facing: 1,
      walkPhase: 0
    },
    raidTower: {
      x: 0,
      y: -3.35,
      label: 'Crane Tower',
      cooldownSec: 0
    },
    beacons: [],
    wildSpawns: [],
    roster: [],
    eggs: [],
    incubatorEggId: null,
    activeCreatureUid: null,
    encounter: null,
    raid: null,
    lastEvent: null,
    meta: {
      xp: 0,
      flux: 600,
      distanceMeters: 0,
      caughtCount: 1,
      beaconsSpun: 0,
      raidsWon: 0,
      raidTier: 1,
      orbs: { basic: 18, ultra: 5, apex: 2 },
      berries: { sweet: 4, gold: 2 },
      shards: { voltbox: 6, mossbrick: 4, hydromutt: 4, kilnowl: 2, ironcrane: 0 },
      dexSeen: { voltbox: 1, mossbrick: 0, hydromutt: 0, kilnowl: 0, ironcrane: 0 },
      dexCaught: { voltbox: 1, mossbrick: 0, hydromutt: 0, kilnowl: 0, ironcrane: 0 }
    }
  };

  // Starter partner: Voltbox
  const starter = blkMakeCreature(state, 'voltbox', 3, 12, false);
  state.roster.push(starter);
  state.activeCreatureUid = starter.uid;

  // Starter Egg ready to incubate
  const starterEgg = {
    id: `egg_${state._seq++}`,
    targetMeters: 250,
    progressMeters: 0,
    tier: 'block'
  };
  state.eggs.push(starterEgg);
  state.incubatorEggId = starterEgg.id;

  blkSpawnBeacons(state);
  for (let i = 0; i < 6; i++) {
    blkSpawnOneWild(state, 1.8, 6.2);
  }
  return state;
}

function blkHatchEgg(state, egg) {
  const weights = BLOKEMON_SPECIES_LIST.reduce((acc, s) => acc + s.eggWeight, 0);
  let pick = state._rng() * weights;
  let chosen = BLOKEMON_SPECIES_LIST[0];
  for (const s of BLOKEMON_SPECIES_LIST) {
    pick -= s.eggWeight;
    if (pick <= 0) {
      chosen = s;
      break;
    }
  }
  const trainerLv = getTrainerLevelInfo(state.meta.xp).level;
  const iv = 10 + Math.floor(state._rng() * 6); // high-IV hatch
  const creature = blkMakeCreature(state, chosen.id, Math.max(2, trainerLv + 1), iv, false);
  state.roster.push(creature);
  const fluxGain = egg.tier === 'gold' ? 450 : 250;
  const shardGain = egg.tier === 'gold' ? 10 : 6;
  state.meta.flux += fluxGain;
  state.meta.xp += 220;
  state.meta.caughtCount += 1;
  state.meta.shards[chosen.id] = (state.meta.shards[chosen.id] || 0) + shardGain;
  state.meta.dexSeen[chosen.id] = (state.meta.dexSeen[chosen.id] || 0) + 1;
  state.meta.dexCaught[chosen.id] = (state.meta.dexCaught[chosen.id] || 0) + 1;
  state.eggs = state.eggs.filter((e) => e.id !== egg.id);
  if (state.incubatorEggId === egg.id) {
    state.incubatorEggId = state.eggs.length > 0 ? state.eggs[0].id : null;
  }
  state.lastEvent = {
    type: 'egg_hatch',
    speciesId: chosen.id,
    name: chosen.name,
    cp: creature.cp,
    iv: creature.iv,
    fluxGain,
    shardGain,
    at: state.mapTime
  };
}

function stepBlokemonsMap(state, dt, input = {}) {
  const stepDt = Math.max(0, Math.min(35, Number(dt) || 0));
  state.mapTime += stepDt;

  state.trainer.prevX = state.trainer.x;
  state.trainer.prevY = state.trainer.y;

  const rawDx = Number(input.dx) || 0;
  const rawDy = Number(input.dy) || 0;
  const mag = Math.hypot(rawDx, rawDy);

  if (mag > 0.04) {
    const scale = Math.min(1, mag) / mag;
    const nx = rawDx * scale;
    const ny = rawDy * scale;
    const vx = nx * BLOKEMON_MAP_SPEED;
    const vy = ny * BLOKEMON_MAP_SPEED;
    state.trainer.vx = vx;
    state.trainer.vy = vy;
    state.trainer.x += vx * stepDt;
    state.trainer.y += vy * stepDt;
    if (Math.abs(nx) > 0.05) {
      state.trainer.facing = nx >= 0 ? 1 : -1;
    }
    state.trainer.walkPhase += stepDt * 9.5 * Math.min(1, mag);

    const distUnits = Math.hypot(vx * stepDt, vy * stepDt);
    const meters = distUnits * BLOKEMON_METERS_PER_UNIT;
    state.meta.distanceMeters += meters;

    if (state.incubatorEggId) {
      const egg = state.eggs.find((e) => e.id === state.incubatorEggId);
      if (egg) {
        egg.progressMeters += meters;
        if (egg.progressMeters >= egg.targetMeters) {
          blkHatchEgg(state, egg);
        }
      }
    }
  } else {
    state.trainer.vx = 0;
    state.trainer.vy = 0;
  }

  // Cooldowns on Supply Beacons + soft anchor recycling for distant beacons
  for (const b of state.beacons) {
    if (b.cooldownSec > 0) {
      b.cooldownSec = Math.max(0, b.cooldownSec - stepDt);
    }
    const dx = b.x - state.trainer.x;
    const dy = b.y - state.trainer.y;
    if (Math.hypot(dx, dy) > 22) {
      const ang = state._rng() * Math.PI * 2;
      b.x = state.trainer.x + Math.cos(ang) * (8 + state._rng() * 5);
      b.y = state.trainer.y + Math.sin(ang) * (8 + state._rng() * 5);
    }
  }

  // Keep Raid Tower reachable within district bounds
  if (Math.hypot(state.raidTower.x - state.trainer.x, state.raidTower.y - state.trainer.y) > 20) {
    state.raidTower.x = state.trainer.x + 2;
    state.raidTower.y = state.trainer.y - 7.5;
  }
  if (state.raidTower.cooldownSec > 0) {
    state.raidTower.cooldownSec = Math.max(0, state.raidTower.cooldownSec - stepDt);
  }

  // Expire & replenish wild spawns around trainer
  for (let i = state.wildSpawns.length - 1; i >= 0; i--) {
    const sp = state.wildSpawns[i];
    sp.ttl -= stepDt;
    const d = Math.hypot(sp.x - state.trainer.x, sp.y - state.trainer.y);
    if (sp.ttl <= 0 || d > 16) {
      state.wildSpawns.splice(i, 1);
    }
  }
  while (state.wildSpawns.length < BLOKEMON_MAX_WILD) {
    blkSpawnOneWild(state, 2.0, 8.2);
  }
}

function spinSupplyBeacon(state, beaconId) {
  const b = state.beacons.find((x) => x.id === beaconId);
  if (!b) return { ok: false, error: 'Beacon not found.' };
  const dist = Math.hypot(b.x - state.trainer.x, b.y - state.trainer.y);
  if (dist > BLOKEMON_INTERACT_RANGE) {
    return { ok: false, error: 'Walk closer to spin this Beacon.' };
  }
  if (b.cooldownSec > 0) {
    return { ok: false, error: `Recharging (${Math.ceil(b.cooldownSec)}s).` };
  }

  b.cooldownSec = b.maxCooldownSec;
  state.meta.beaconsSpun += 1;
  const r1 = state._rng();
  const basicGain = 3 + Math.floor(r1 * 4);
  const ultraGain = state._rng() < 0.5 ? 1 : 0;
  const apexGain = state._rng() < 0.16 ? 1 : 0;
  const sweetGain = state._rng() < 0.72 ? 1 : 0;
  const goldGain = state._rng() < 0.25 ? 1 : 0;
  const fluxGain = 40 + Math.floor(state._rng() * 45);

  state.meta.orbs.basic += basicGain;
  state.meta.orbs.ultra += ultraGain;
  state.meta.orbs.apex += apexGain;
  state.meta.berries.sweet += sweetGain;
  state.meta.berries.gold += goldGain;
  state.meta.flux += fluxGain;
  state.meta.xp += 55;

  let eggDropped = null;
  if (state.eggs.length < 6 && state._rng() < 0.35) {
    const isGold = state._rng() < 0.28;
    eggDropped = {
      id: `egg_${state._seq++}`,
      targetMeters: isGold ? 500 : 250,
      progressMeters: 0,
      tier: isGold ? 'gold' : 'block'
    };
    state.eggs.push(eggDropped);
    if (!state.incubatorEggId) state.incubatorEggId = eggDropped.id;
  }

  const drop = { basicGain, ultraGain, apexGain, sweetGain, goldGain, fluxGain, eggDropped };
  state.lastEvent = { type: 'beacon_spin', label: b.label, ...drop, at: state.mapTime };
  return { ok: true, drop };
}

function incubateEgg(state, eggId) {
  const egg = state.eggs.find((e) => e.id === eggId);
  if (!egg) return { ok: false, error: 'Egg not found.' };
  state.incubatorEggId = egg.id;
  return { ok: true, egg };
}

function startWildEncounter(state, spawnId, customSpecies = null) {
  let speciesId, level, iv, cp, sourceSpawnId = null;
  if (customSpecies) {
    speciesId = BLOKEMON_SPECIES[customSpecies.speciesId] ? customSpecies.speciesId : 'ironcrane';
    level = customSpecies.level || 5;
    iv = customSpecies.iv || 12;
    cp = computeBlokemonStats(speciesId, level, iv, false).cp;
  } else {
    const sp = state.wildSpawns.find((s) => s.id === spawnId);
    if (!sp) return { ok: false, error: 'Spawn vanished.' };
    const dist = Math.hypot(sp.x - state.trainer.x, sp.y - state.trainer.y);
    if (dist > BLOKEMON_INTERACT_RANGE + 1.0) {
      return { ok: false, error: 'Move closer to engage.' };
    }
    speciesId = sp.speciesId;
    level = sp.level;
    iv = sp.iv;
    cp = sp.cp;
    sourceSpawnId = sp.id;
  }

  const defaultOrb =
    state.meta.orbs.basic > 0 ? 'basic' :
    state.meta.orbs.ultra > 0 ? 'ultra' :
    state.meta.orbs.apex > 0 ? 'apex' : 'basic';

  state.meta.dexSeen[speciesId] = (state.meta.dexSeen[speciesId] || 0) + 1;
  state.encounter = {
    sourceSpawnId,
    isRaidBonus: Boolean(customSpecies),
    speciesId,
    level,
    iv,
    cp,
    selectedOrb: defaultOrb,
    activeBerry: null,
    phase: 'aim', // aim | throwing | wobble | caught | fled
    ringScale: 0.95,
    ringDir: -1,
    bobPhase: 0,
    throwTimer: 0,
    wobbleCount: 0,
    wobbleTarget: 2,
    willCatch: false,
    curveScore: 0,
    ringBonus: 'NORMAL',
    throwCurveSign: 1,
    lastCatchChance: 0,
    lastMessage: '',
    reward: null
  };
  return { ok: true, encounter: state.encounter };
}

function selectEncounterOrb(state, orbId) {
  if (!state.encounter || state.encounter.phase !== 'aim') return { ok: false, error: 'No active aim.' };
  if (!ORB_TYPES[orbId]) return { ok: false, error: 'Unknown Orb.' };
  if ((state.meta.orbs[orbId] || 0) <= 0) return { ok: false, error: 'Out of that Orb.' };
  state.encounter.selectedOrb = orbId;
  return { ok: true, orbId };
}

function useEncounterBerry(state, berryId) {
  if (!state.encounter || state.encounter.phase !== 'aim') return { ok: false, error: 'No active aim.' };
  if (!BERRY_TYPES[berryId]) return { ok: false, error: 'Unknown Berry.' };
  if (state.encounter.activeBerry) return { ok: false, error: 'Berry already active.' };
  if ((state.meta.berries[berryId] || 0) <= 0) return { ok: false, error: 'Out of that Berry.' };
  state.meta.berries[berryId] -= 1;
  state.encounter.activeBerry = berryId;
  return { ok: true, berryId };
}

function throwEncounterOrb(state, { power = 0.85, aimError = 0.08, curveScore = 0, curveSign = 1 } = {}) {
  const enc = state.encounter;
  if (!enc || enc.phase !== 'aim') return { ok: false, error: 'Not ready to throw.' };
  const orbId = enc.selectedOrb;
  if ((state.meta.orbs[orbId] || 0) <= 0) return { ok: false, error: 'No Orbs left!' };

  state.meta.orbs[orbId] -= 1;
  const spec = BLOKEMON_SPECIES[enc.speciesId];
  const orb = ORB_TYPES[orbId];
  const berry = enc.activeBerry ? BERRY_TYPES[enc.activeBerry] : null;

  const isCurveball = Math.abs(curveScore) >= 0.38;
  const miss = Math.abs(aimError) > 0.42 || power < 0.25;

  let ringBonus = 'NORMAL';
  let ringMult = 1.0;
  if (enc.ringScale <= 0.35) {
    ringBonus = 'EXCELLENT';
    ringMult = 1.65;
  } else if (enc.ringScale <= 0.65) {
    ringBonus = 'GREAT';
    ringMult = 1.3;
  }

  const curveMult = isCurveball ? 1.35 : 1.0;
  const berryMult = berry ? berry.catchMult : 1.0;
  const rawChance = spec.baseCatchRate * orb.mult * berryMult * ringMult * curveMult;
  const catchChance = miss ? 0.0 : blkClamp(rawChance, 0.06, 0.98);
  const willCatch = !miss && state._rng() < catchChance;

  enc.phase = 'throwing';
  enc.throwTimer = 0;
  enc.wobbleCount = 0;
  enc.wobbleTarget = willCatch ? 3 : (1 + Math.floor(state._rng() * 2));
  enc.willCatch = willCatch;
  enc.isCurveball = isCurveball;
  enc.curveScore = curveScore;
  enc.throwCurveSign = curveSign >= 0 ? 1 : -1;
  enc.ringBonus = miss ? 'MISS' : ringBonus;
  enc.lastCatchChance = catchChance;
  enc.lastMessage = miss ? 'Wide throw!' : (isCurveball ? `Curve · ${ringBonus}!` : `${ringBonus} throw!`);

  return {
    ok: true,
    orbId,
    miss,
    isCurveball,
    ringBonus: enc.ringBonus,
    catchChance,
    willCatch
  };
}

function stepEncounter(state, dt) {
  const enc = state.encounter;
  if (!enc) return;
  const stepDt = Math.max(0, Math.min(0.1, Number(dt) || 0));
  enc.bobPhase += stepDt * 3.1;

  if (enc.phase === 'aim') {
    enc.ringScale -= stepDt * 0.52;
    if (enc.ringScale < 0.14) enc.ringScale = 0.98;
    return;
  }

  if (enc.phase === 'throwing') {
    enc.throwTimer += stepDt;
    if (enc.throwTimer >= 0.58) {
      if (enc.ringBonus === 'MISS') {
        enc.phase = 'aim';
        enc.activeBerry = enc.activeBerry;
        enc.throwTimer = 0;
        enc.lastMessage = 'Missed! Try again.';
      } else {
        enc.phase = 'wobble';
        enc.throwTimer = 0;
      }
    }
    return;
  }

  if (enc.phase === 'wobble') {
    enc.throwTimer += stepDt;
    if (enc.throwTimer >= 0.52) {
      enc.throwTimer = 0;
      enc.wobbleCount += 1;
      if (enc.wobbleCount >= enc.wobbleTarget) {
        if (enc.willCatch) {
          const spec = BLOKEMON_SPECIES[enc.speciesId];
          const berry = enc.activeBerry ? BERRY_TYPES[enc.activeBerry] : null;
          const mult = berry ? berry.rewardMult : 1.0;
          const fluxGain = Math.round((100 + (enc.level * 12)) * mult);
          const shardGain = Math.round((enc.isRaidBonus ? 5 : 3) * mult);
          const xpGain = 100 + (enc.ringBonus === 'EXCELLENT' ? 100 : enc.ringBonus === 'GREAT' ? 50 : 0) + (enc.isCurveball ? 35 : 0);

          const creature = blkMakeCreature(state, enc.speciesId, enc.level, enc.iv, false);
          state.roster.push(creature);
          state.meta.flux += fluxGain;
          state.meta.xp += xpGain;
          state.meta.caughtCount += 1;
          state.meta.shards[enc.speciesId] = (state.meta.shards[enc.speciesId] || 0) + shardGain;
          state.meta.dexCaught[enc.speciesId] = (state.meta.dexCaught[enc.speciesId] || 0) + 1;

          if (enc.sourceSpawnId) {
            state.wildSpawns = state.wildSpawns.filter((s) => s.id !== enc.sourceSpawnId);
          }

          enc.phase = 'caught';
          enc.reward = { name: spec.name, cp: creature.cp, iv: creature.iv, fluxGain, shardGain, xpGain, uid: creature.uid };
          enc.lastMessage = `Gotcha! ${spec.name} caught!`;
          state.lastEvent = { type: 'catch', speciesId: enc.speciesId, ...enc.reward, at: state.mapTime };
        } else {
          const spec = BLOKEMON_SPECIES[enc.speciesId];
          const fleeRoll = state._rng();
          if (fleeRoll < spec.fleeChance && !enc.isRaidBonus) {
            if (enc.sourceSpawnId) {
              state.wildSpawns = state.wildSpawns.filter((s) => s.id !== enc.sourceSpawnId);
            }
            enc.phase = 'fled';
            enc.lastMessage = `${spec.name} bolted away!`;
          } else {
            enc.phase = 'aim';
            enc.activeBerry = null;
            enc.lastMessage = 'Broke free! Aim again.';
          }
        }
      }
    }
  }
}

function closeEncounter(state) {
  state.encounter = null;
}

function selectActiveChampion(state, uid) {
  const found = state.roster.find((c) => c.uid === uid);
  if (!found) return { ok: false, error: 'Creature not found.' };
  state.activeCreatureUid = found.uid;
  return { ok: true, champion: found };
}

function getPowerUpCost(creature) {
  const flux = 120 + creature.level * 55;
  const shards = creature.level < 10 ? 2 : 3;
  return { flux, shards };
}

function powerUpCreature(state, uid) {
  const c = state.roster.find((x) => x.uid === uid);
  if (!c) return { ok: false, error: 'Creature not found.' };
  if (c.level >= 40) return { ok: false, error: 'Already max level.' };
  const cost = getPowerUpCost(c);
  if (state.meta.flux < cost.flux) return { ok: false, error: `Need ${cost.flux} Flux.` };
  if ((state.meta.shards[c.speciesId] || 0) < cost.shards) return { ok: false, error: `Need ${cost.shards} Shards.` };

  state.meta.flux -= cost.flux;
  state.meta.shards[c.speciesId] -= cost.shards;
  c.level += 1;
  const stats = computeBlokemonStats(c.speciesId, c.level, c.iv, c.evolved);
  c.cp = stats.cp;
  c.maxHp = stats.maxHp;
  c.atk = stats.atk;
  state.meta.xp += 35;
  return { ok: true, creature: c, cost };
}

function evolveCreature(state, uid) {
  const c = state.roster.find((x) => x.uid === uid);
  if (!c) return { ok: false, error: 'Creature not found.' };
  if (c.evolved) return { ok: false, error: 'Already evolved.' };
  const spec = BLOKEMON_SPECIES[c.speciesId];
  const need = spec.evolveShards || 15;
  if ((state.meta.shards[c.speciesId] || 0) < need) return { ok: false, error: `Need ${need} Shards.` };

  state.meta.shards[c.speciesId] -= need;
  c.evolved = true;
  const stats = computeBlokemonStats(c.speciesId, c.level, c.iv, true);
  c.cp = stats.cp;
  c.maxHp = stats.maxHp;
  c.atk = stats.atk;
  state.meta.xp += 250;
  return { ok: true, creature: c, evolvedName: spec.evolvedName };
}

function startRaidBattle(state) {
  const champ = state.roster.find((c) => c.uid === state.activeCreatureUid) || state.roster[0];
  if (!champ) return { ok: false, error: 'Catch a Blokemon first.' };
  const tier = Math.max(1, state.meta.raidTier || 1);
  const bossMaxHp = 520 + (tier - 1) * 260;
  state.raid = {
    bossSpeciesId: 'ironcrane',
    tier,
    bossHp: bossMaxHp,
    bossMaxHp,
    bossAtk: 26 + (tier - 1) * 8,
    champUid: champ.uid,
    champSpeciesId: champ.speciesId,
    champEvolved: champ.evolved,
    champAtk: champ.atk,
    playerHp: champ.maxHp,
    playerMaxHp: champ.maxHp,
    charge: 0,
    attackTimer: 2.0,
    telegraphTimer: 0,
    dodgeTimer: 0,
    dodgedThisSwing: false,
    flashBoss: 0,
    flashPlayer: 0,
    timeLeft: 75,
    status: 'active', // active | victory | defeat
    reward: null,
    lastMsg: 'Tap to strike · Dodge glowing slams!'
  };
  return { ok: true, raid: state.raid };
}

function raidQuickAttack(state) {
  const r = state.raid;
  if (!r || r.status !== 'active') return { ok: false };
  const dmg = Math.max(8, Math.round(r.champAtk * (0.95 + state._rng() * 0.2)));
  r.bossHp = Math.max(0, r.bossHp - dmg);
  r.charge = Math.min(100, r.charge + 18);
  r.flashBoss = 0.14;
  if (r.bossHp <= 0) blkResolveRaidVictory(state);
  return { ok: true, dmg };
}

function raidChargeAttack(state) {
  const r = state.raid;
  if (!r || r.status !== 'active' || r.charge < 100) return { ok: false };
  const dmg = Math.round(r.champAtk * 4.4);
  r.charge = 0;
  r.bossHp = Math.max(0, r.bossHp - dmg);
  r.flashBoss = 0.28;
  r.lastMsg = `OVERCHARGE! -${dmg} HP`;
  if (r.bossHp <= 0) blkResolveRaidVictory(state);
  return { ok: true, dmg };
}

function raidDodge(state) {
  const r = state.raid;
  if (!r || r.status !== 'active') return { ok: false };
  r.dodgeTimer = 0.65;
  if (r.telegraphTimer > 0) {
    r.dodgedThisSwing = true;
    r.lastMsg = 'DODGE READY!';
  }
  return { ok: true };
}

function blkResolveRaidVictory(state) {
  const r = state.raid;
  r.status = 'victory';
  const fluxGain = 420 + (r.tier - 1) * 180;
  const shardGain = 6 + Math.min(6, r.tier);
  const ultraGain = 2;
  const apexGain = 1;
  state.meta.flux += fluxGain;
  state.meta.xp += 350;
  state.meta.raidsWon += 1;
  state.meta.raidTier = Math.min(12, r.tier + 1);
  state.meta.shards.ironcrane = (state.meta.shards.ironcrane || 0) + shardGain;
  state.meta.orbs.ultra += ultraGain;
  state.meta.orbs.apex += apexGain;
  state.raidTower.cooldownSec = 20;
  r.reward = { fluxGain, shardGain, ultraGain, apexGain };
  r.lastMsg = 'Ironcrane defeated! Bonus encounter ready.';
}

function stepRaidBattle(state, dt) {
  const r = state.raid;
  if (!r || r.status !== 'active') return;
  const stepDt = Math.max(0, Math.min(0.25, Number(dt) || 0));

  r.timeLeft = Math.max(0, r.timeLeft - stepDt);
  r.flashBoss = Math.max(0, r.flashBoss - stepDt);
  r.flashPlayer = Math.max(0, r.flashPlayer - stepDt);
  r.dodgeTimer = Math.max(0, r.dodgeTimer - stepDt);

  if (r.telegraphTimer > 0) {
    r.telegraphTimer -= stepDt;
    if (r.telegraphTimer <= 0) {
      const mitigated = r.dodgedThisSwing || r.dodgeTimer > 0;
      const dmg = mitigated ? Math.round(r.bossAtk * 0.2) : r.bossAtk;
      r.playerHp = Math.max(0, r.playerHp - dmg);
      r.flashPlayer = mitigated ? 0.08 : 0.25;
      r.lastMsg = mitigated ? `Dodged! -${dmg} HP` : `Crane Slam! -${dmg} HP`;
      r.dodgedThisSwing = false;
      r.attackTimer = 2.1;
      if (r.playerHp <= 0) {
        r.status = 'defeat';
        r.lastMsg = 'Champion knocked out!';
      }
    }
  } else {
    r.attackTimer -= stepDt;
    if (r.attackTimer <= 0) {
      r.telegraphTimer = 0.78;
      r.dodgedThisSwing = false;
      r.lastMsg = 'SLAM INCOMING — DODGE!';
    }
  }

  if (r.timeLeft <= 0 && r.status === 'active') {
    r.status = 'defeat';
    r.lastMsg = 'Time expired!';
  }
}

function closeRaidBattle(state) {
  state.raid = null;
}

function getDisplayName(creature) {
  const spec = BLOKEMON_SPECIES[creature.speciesId] || BLOKEMON_SPECIES.voltbox;
  return creature.evolved ? spec.evolvedName : spec.name;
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

function parseSurvivorSaveImport(jsonString) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { ok: false, error: 'Paste a valid JSON save payload first.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Save payload must be a JSON object.' };
  }
  if (parsed.version !== undefined && parsed.version !== 1) {
    return { ok: false, error: `Unsupported save version: ${String(parsed.version)}.` };
  }
  const raw = parsed.survivor !== undefined ? parsed.survivor : parsed;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Missing survivor save object.' };
  }
  if (typeof raw.gold !== 'number' || !Number.isFinite(raw.gold) || raw.gold < 0) {
    return { ok: false, error: 'Save field "gold" must be a non-negative number.' };
  }
  const meta = hydrateSurvivorSave(JSON.stringify({ version: 1, survivor: raw }));
  return { ok: true, meta };
}

function serializeBlokemonsSave(state) {
  const s = state && typeof state === 'object' ? state : {};
  const m = s.meta && typeof s.meta === 'object' ? s.meta : {};
  return JSON.stringify({
    version: 1,
    blokemons: {
      meta: {
        xp: Math.max(0, Math.round(Number(m.xp) || 0)),
        flux: Math.max(0, Math.round(Number(m.flux) || 0)),
        distanceMeters: Math.max(0, Math.round(Number(m.distanceMeters) || 0)),
        caughtCount: Math.max(0, Math.round(Number(m.caughtCount) || 0)),
        beaconsSpun: Math.max(0, Math.round(Number(m.beaconsSpun) || 0)),
        raidsWon: Math.max(0, Math.round(Number(m.raidsWon) || 0)),
        raidTier: Math.max(1, Math.min(12, Math.round(Number(m.raidTier) || 1))),
        orbs: {
          basic: Math.max(0, Math.round(Number(m.orbs?.basic) || 0)),
          ultra: Math.max(0, Math.round(Number(m.orbs?.ultra) || 0)),
          apex: Math.max(0, Math.round(Number(m.orbs?.apex) || 0))
        },
        berries: {
          sweet: Math.max(0, Math.round(Number(m.berries?.sweet) || 0)),
          gold: Math.max(0, Math.round(Number(m.berries?.gold) || 0))
        },
        shards: m.shards && typeof m.shards === 'object' ? m.shards : {},
        dexSeen: m.dexSeen && typeof m.dexSeen === 'object' ? m.dexSeen : {},
        dexCaught: m.dexCaught && typeof m.dexCaught === 'object' ? m.dexCaught : {}
      },
      activeCreatureUid: typeof s.activeCreatureUid === 'string' ? s.activeCreatureUid : null,
      incubatorEggId: typeof s.incubatorEggId === 'string' ? s.incubatorEggId : null,
      roster: Array.isArray(s.roster) ? s.roster.slice(0, 120) : [],
      eggs: Array.isArray(s.eggs) ? s.eggs.slice(0, 6) : []
    }
  });
}

const BLK_SPECIES_FALLBACK = {
  voltbox: { baseCp: 320, baseHp: 82, baseAtk: 18 },
  mossbrick: { baseCp: 360, baseHp: 108, baseAtk: 15 },
  hydromutt: { baseCp: 345, baseHp: 94, baseAtk: 17 },
  kilnowl: { baseCp: 410, baseHp: 88, baseAtk: 21 },
  ironcrane: { baseCp: 690, baseHp: 148, baseAtk: 28 }
};

function blkSanitizeCreature(item, idx) {
  if (!item || typeof item !== 'object') return null;
  const speciesId = BLK_SPECIES_FALLBACK[item.speciesId] ? item.speciesId : null;
  if (!speciesId) return null;
  const spec = BLK_SPECIES_FALLBACK[speciesId];
  const level = Math.max(1, Math.min(40, Math.round(Number(item.level) || 1)));
  const iv = Math.max(1, Math.min(15, Math.round(Number(item.iv) || 10)));
  const evolved = Boolean(item.evolved);
  const evoMult = evolved ? 1.48 : 1.0;
  const scale = 1 + (level - 1) * 0.11 + iv * 0.018;
  return {
    uid: typeof item.uid === 'string' && item.uid ? item.uid : `blk_restored_${idx}`,
    speciesId,
    level,
    iv,
    evolved,
    cp: Math.round(spec.baseCp * scale * evoMult),
    maxHp: Math.round(spec.baseHp * (1 + (level - 1) * 0.08 + iv * 0.012) * (evolved ? 1.28 : 1.0)),
    atk: Math.round(spec.baseAtk * (1 + (level - 1) * 0.09 + iv * 0.015) * (evolved ? 1.32 : 1.0)),
    caughtAt: Math.max(0, Math.round(Number(item.caughtAt) || 0))
  };
}

function hydrateBlokemonsSave(jsonString) {
  const validSpecies = Object.keys(BLK_SPECIES_FALLBACK);
  const defaultMeta = {
    xp: 0,
    flux: 600,
    distanceMeters: 0,
    caughtCount: 1,
    beaconsSpun: 0,
    raidsWon: 0,
    raidTier: 1,
    orbs: { basic: 18, ultra: 5, apex: 2 },
    berries: { sweet: 4, gold: 2 },
    shards: { voltbox: 6, mossbrick: 4, hydromutt: 4, kilnowl: 2, ironcrane: 0 },
    dexSeen: { voltbox: 1, mossbrick: 0, hydromutt: 0, kilnowl: 0, ironcrane: 0 },
    dexCaught: { voltbox: 1, mossbrick: 0, hydromutt: 0, kilnowl: 0, ironcrane: 0 }
  };
  const fallback = {
    meta: defaultMeta,
    activeCreatureUid: null,
    incubatorEggId: null,
    roster: [],
    eggs: []
  };
  if (typeof jsonString !== 'string' || !jsonString.trim()) return fallback;
  try {
    const parsed = JSON.parse(jsonString);
    const raw = parsed && typeof parsed === 'object' ? (parsed.blokemons || parsed) : null;
    const m = raw && raw.meta && typeof raw.meta === 'object' ? raw.meta : null;
    if (!m || typeof m.flux !== 'number' || !Number.isFinite(m.flux) || m.flux < 0) {
      return fallback;
    }
    const shards = {};
    const dexSeen = {};
    const dexCaught = {};
    for (const sp of validSpecies) {
      shards[sp] = Math.max(0, Math.round(Number(m.shards?.[sp]) || 0));
      dexSeen[sp] = Math.max(0, Math.round(Number(m.dexSeen?.[sp]) || 0));
      dexCaught[sp] = Math.max(0, Math.round(Number(m.dexCaught?.[sp]) || 0));
    }
    const roster = Array.isArray(raw.roster)
      ? raw.roster.map((c, i) => blkSanitizeCreature(c, i)).filter(Boolean).slice(0, 120)
      : [];
    const eggs = Array.isArray(raw.eggs)
      ? raw.eggs
          .filter((e) => e && typeof e === 'object' && typeof e.id === 'string')
          .slice(0, 6)
          .map((e) => ({
            id: e.id,
            targetMeters: e.tier === 'gold' ? 500 : 250,
            progressMeters: Math.max(0, Math.min(500, Number(e.progressMeters) || 0)),
            tier: e.tier === 'gold' ? 'gold' : 'block'
          }))
      : [];
    return {
      meta: {
        xp: Math.max(0, Math.round(Number(m.xp) || 0)),
        flux: Math.round(m.flux),
        distanceMeters: Math.max(0, Math.round(Number(m.distanceMeters) || 0)),
        caughtCount: Math.max(0, Math.round(Number(m.caughtCount) || 0)),
        beaconsSpun: Math.max(0, Math.round(Number(m.beaconsSpun) || 0)),
        raidsWon: Math.max(0, Math.round(Number(m.raidsWon) || 0)),
        raidTier: Math.max(1, Math.min(12, Math.round(Number(m.raidTier) || 1))),
        orbs: {
          basic: Math.max(0, Math.round(Number(m.orbs?.basic) || 0)),
          ultra: Math.max(0, Math.round(Number(m.orbs?.ultra) || 0)),
          apex: Math.max(0, Math.round(Number(m.orbs?.apex) || 0))
        },
        berries: {
          sweet: Math.max(0, Math.round(Number(m.berries?.sweet) || 0)),
          gold: Math.max(0, Math.round(Number(m.berries?.gold) || 0))
        },
        shards,
        dexSeen,
        dexCaught
      },
      activeCreatureUid: typeof raw.activeCreatureUid === 'string' ? raw.activeCreatureUid : null,
      incubatorEggId: typeof raw.incubatorEggId === 'string' ? raw.incubatorEggId : null,
      roster,
      eggs
    };
  } catch {
    return fallback;
  }
}

function parseBlokemonsSaveImport(jsonString) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { ok: false, error: 'Paste a valid JSON save payload first.' };
  }
  let parsed;
  try {
    parsed = JSON.parse(jsonString);
  } catch {
    return { ok: false, error: 'Invalid JSON syntax.' };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { ok: false, error: 'Save payload must be a JSON object.' };
  }
  if (parsed.version !== undefined && parsed.version !== 1) {
    return { ok: false, error: `Unsupported save version: ${String(parsed.version)}.` };
  }
  const raw = parsed.blokemons !== undefined ? parsed.blokemons : parsed;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ok: false, error: 'Missing blokemons save object.' };
  }
  const m = raw.meta;
  if (!m || typeof m !== 'object' || Array.isArray(m)) {
    return { ok: false, error: 'Missing blokemons meta object.' };
  }
  if (typeof m.flux !== 'number' || !Number.isFinite(m.flux) || m.flux < 0) {
    return { ok: false, error: 'Save field "meta.flux" must be a non-negative number.' };
  }
  const hydrated = hydrateBlokemonsSave(JSON.stringify({ version: 1, blokemons: raw }));
  return { ok: true, ...hydrated };
}

const BLK_STORAGE_KEY = 'cleanroom_blokemons_save_v1';
const BLK_FIXED_DT = 1 / 60;
const BLK_MAX_SUBSTEPS = 4;
const BLK_TILE_PX = 68; // world unit to screen pixels on street map

function blkEl(id) {
  return document.getElementById(id);
}

function blkBridgeHaptic(style) {
  if (!blkAudio.vib) return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
      window.AndroidBridge.haptic(style || 'light');
    } else if (navigator.vibrate) {
      navigator.vibrate(style === 'heavy' ? 40 : style === 'medium' ? 22 : 12);
    }
  } catch {
    // ignore
  }
}

const blkAudio = {
  ctx: null,
  sfx: true,
  vib: true,
  unlock() {
    if (!this.ctx && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  },
  tone(freq, dur, type = 'triangle', gainVal = 0.08, slide = 0) {
    if (!this.sfx) return;
    try {
      this.unlock();
      if (!this.ctx) return;
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), now + dur);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + dur);
    } catch {
      // ignore
    }
  }
};

function blkLoadSave() {
  let raw = '';
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadState === 'function') {
      raw = window.AndroidBridge.loadState() || '';
    }
  } catch {
    // ignore
  }
  if (!raw) {
    try {
      raw = localStorage.getItem(BLK_STORAGE_KEY) || '';
    } catch {
      // ignore
    }
  }
  return raw;
}

function blkPersistSave(state) {
  const json = serializeBlokemonsSave(state);
  try {
    localStorage.setItem(BLK_STORAGE_KEY, json);
  } catch {
    // ignore
  }
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveState === 'function') {
      window.AndroidBridge.saveState(json);
    }
  } catch {
    // ignore
  }
}

function blkApplyHydrated(state, hydrated) {
  if (!hydrated || !hydrated.meta) return;
  state.meta = hydrated.meta;
  if (Array.isArray(hydrated.roster) && hydrated.roster.length > 0) {
    state.roster = hydrated.roster;
    state.activeCreatureUid = hydrated.activeCreatureUid && state.roster.some((c) => c.uid === hydrated.activeCreatureUid)
      ? hydrated.activeCreatureUid
      : state.roster[0].uid;
  }
  if (Array.isArray(hydrated.eggs)) {
    state.eggs = hydrated.eggs;
    state.incubatorEggId = hydrated.incubatorEggId && state.eggs.some((e) => e.id === hydrated.incubatorEggId)
      ? hydrated.incubatorEggId
      : (state.eggs[0]?.id || null);
  }
  state._seq = Math.max(state._seq || 1, state.roster.length + state.eggs.length + 50);
}

function blkPrebakeGlow(colorInner, size = 128) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const g = c.getContext('2d');
  const r = size / 2;
  const grad = g.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, colorInner);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  return c;
}

function initBlokemonsApp() {
  const state = createBlokemonsState({ seed: Math.floor(Date.now() % 100000) || 1337 });
  const savedRaw = blkLoadSave();
  if (savedRaw) {
    blkApplyHydrated(state, hydrateBlokemonsSave(savedRaw));
  }
  blkPersistSave(state);

  // Sprite cache
  const imgs = {};
  for (const key of ['trainer', 'voltbox', 'mossbrick', 'hydromutt', 'kilnowl', 'ironcrane']) {
    const im = new Image();
    im.src = `img/${key}.png`;
    imgs[key] = im;
  }
  const mapImg = new Image();
  mapImg.src = 'img/map_tile.jpg';
  let mapPattern = null;
  mapImg.addEventListener('load', () => {
    const off = document.createElement('canvas');
    off.width = 328;
    off.height = 328;
    const og = off.getContext('2d');
    og.drawImage(mapImg, 0, 0, 328, 328);
    og.fillStyle = 'rgba(9, 13, 20, 0.22)';
    og.fillRect(0, 0, 328, 328);
    mapPattern = mapCtx.createPattern(off, 'repeat');
  });

  const glowCyan = blkPrebakeGlow('rgba(56, 189, 248, 0.65)', 128);
  const glowEmerald = blkPrebakeGlow('rgba(16, 185, 129, 0.58)', 128);
  const glowAmber = blkPrebakeGlow('rgba(245, 158, 11, 0.72)', 160);
  const glowCool = blkPrebakeGlow('rgba(148, 163, 184, 0.28)', 112);

  // DOM refs
  const mapCanvas = blkEl('map-canvas');
  const mapCtx = mapCanvas.getContext('2d', { alpha: false });
  const encCanvas = blkEl('encounter-canvas');
  const encCtx = encCanvas.getContext('2d', { alpha: false });

  const dom = {
    xpFill: blkEl('xp-fill'),
    hudLv: blkEl('hud-lv'),
    hudFlux: blkEl('hud-flux'),
    hudDist: blkEl('hud-dist'),
    hudCaught: blkEl('hud-caught'),
    eggPill: blkEl('egg-pill'),
    mapToast: blkEl('map-toast'),
    mapHint: blkEl('map-hint'),
    btnAudio: blkEl('btn-audio'),
    btnVib: blkEl('btn-vib'),
    encModal: blkEl('encounter-modal'),
    encName: blkEl('enc-name'),
    encMeta: blkEl('enc-meta'),
    encBerryBadge: blkEl('enc-berry-badge'),
    encToast: blkEl('enc-toast'),
    encControls: blkEl('enc-controls'),
    encResult: blkEl('enc-result'),
    encResultTitle: blkEl('enc-result-title'),
    encResultDetail: blkEl('enc-result-detail'),
    cntBerrySweet: blkEl('cnt-berry-sweet'),
    cntBerryGold: blkEl('cnt-berry-gold'),
    cntOrbBasic: blkEl('cnt-orb-basic'),
    cntOrbUltra: blkEl('cnt-orb-ultra'),
    cntOrbApex: blkEl('cnt-orb-apex'),
    btnOrbBasic: blkEl('btn-orb-basic'),
    btnOrbUltra: blkEl('btn-orb-ultra'),
    btnOrbApex: blkEl('btn-orb-apex'),
    raidModal: blkEl('raid-modal'),
    raidTitle: blkEl('raid-title'),
    raidSub: blkEl('raid-sub'),
    raidBossHpText: blkEl('raid-boss-hp-text'),
    raidBossHpFill: blkEl('raid-boss-hp-fill'),
    raidBossImg: blkEl('raid-boss-img'),
    raidBossGlow: blkEl('raid-boss-glow'),
    raidChampImg: blkEl('raid-champ-img'),
    raidChampName: blkEl('raid-champ-name'),
    raidPlayerHpText: blkEl('raid-player-hp-text'),
    raidPlayerHpFill: blkEl('raid-player-hp-fill'),
    raidMsg: blkEl('raid-msg'),
    raidControls: blkEl('raid-controls'),
    raidChargeBtn: blkEl('btn-raid-charge'),
    raidResult: blkEl('raid-result'),
    raidResultTitle: blkEl('raid-result-title'),
    raidResultDetail: blkEl('raid-result-detail'),
    hubModal: blkEl('hub-modal'),
    hubTitle: blkEl('hub-title'),
    hubSub: blkEl('hub-sub'),
    hubContent: blkEl('hub-content'),
    backupModal: blkEl('backup-modal'),
    backupTitle: blkEl('backup-title'),
    backupSub: blkEl('backup-sub'),
    backupTextarea: blkEl('backup-textarea'),
    backupFileInput: blkEl('backup-file-input'),
    backupStatus: blkEl('backup-status'),
    backupExportActions: blkEl('backup-export-actions'),
    backupImportActions: blkEl('backup-import-actions')
  };

  let activeHubTab = 'squad';
  let backupMode = 'export';
  let mapToastTimer = 0;
  let lastSavedAt = 0;
  let camX = state.trainer.x;
  let camY = state.trainer.y;
  let mapW = 390;
  let mapH = 700;
  let encW = 360;
  let encH = 420;
  let lastHudKey = '';
  let lastEventSeenAt = -1;

  // Map floating particles (pooled)
  const mapBursts = [];
  for (let i = 0; i < 48; i++) {
    mapBursts.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 0.6, color: '#38bdf8' });
  }
  function emitMapBurst(wx, wy, color, count = 12) {
    let emitted = 0;
    for (let i = 0; i < mapBursts.length && emitted < count; i++) {
      const p = mapBursts[i];
      if (!p.active) {
        const ang = (Math.PI * 2 * emitted) / count + Math.random() * 0.4;
        const spd = 1.2 + Math.random() * 2.2;
        p.active = true;
        p.x = wx;
        p.y = wy;
        p.vx = Math.cos(ang) * spd;
        p.vy = Math.sin(ang) * spd;
        p.life = 0.55;
        p.maxLife = 0.55;
        p.color = color;
        emitted++;
      }
    }
  }

  function showMapToast(text, dur = 2.6) {
    dom.mapToast.textContent = text;
    dom.mapToast.classList.remove('is-hidden');
    mapToastTimer = dur;
  }

  function resizeCanvas(canvas, ctx, onSize) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(rect.width * dpr);
    canvas.height = Math.round(rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    onSize(rect.width, rect.height);
  }

  function syncSizes() {
    resizeCanvas(mapCanvas, mapCtx, (w, h) => { mapW = w; mapH = h; });
    resizeCanvas(encCanvas, encCtx, (w, h) => { encW = w; encH = h; });
  }

  window.addEventListener('resize', syncSizes);
  window.addEventListener('orientationchange', syncSizes);
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(syncSizes);
    ro.observe(mapCanvas);
    ro.observe(encCanvas);
  }

  // Analog stick state on map canvas
  const stick = { active: false, id: null, ox: 0, oy: 0, cx: 0, cy: 0, dx: 0, dy: 0, moved: false, startTime: 0 };

  function handleMapTap(clientX, clientY) {
    const rect = mapCanvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    const wx = camX + (sx - mapW / 2) / BLK_TILE_PX;
    const wy = camY + (sy - mapH / 2) / BLK_TILE_PX;

    // 1. Check Raid Tower tap
    if (Math.hypot(wx - state.raidTower.x, wy - state.raidTower.y) < 1.15) {
      openRaid();
      return;
    }

    // 2. Check Wild Blokemons tap
    let nearest = null;
    let bestD = 1.05;
    for (const sp of state.wildSpawns) {
      const d = Math.hypot(wx - sp.x, wy - sp.y);
      if (d < bestD) {
        bestD = d;
        nearest = sp;
      }
    }
    if (nearest) {
      const res = startWildEncounter(state, nearest.id);
      if (res.ok) {
        blkBridgeHaptic('medium');
        blkAudio.tone(440, 0.14, 'triangle', 0.09, 260);
        openEncounterModal();
      } else {
        showMapToast(res.error);
      }
      return;
    }

    // 3. Check Supply Beacons tap
    for (const b of state.beacons) {
      if (Math.hypot(wx - b.x, wy - b.y) < 1.0) {
        const res = spinSupplyBeacon(state, b.id);
        if (res.ok) {
          emitMapBurst(b.x, b.y, '#38bdf8', 16);
          blkBridgeHaptic('medium');
          blkAudio.tone(520, 0.16, 'sine', 0.09, 340);
          const d = res.drop;
          const eggNote = d.eggDropped ? ' + EGG!' : '';
          showMapToast(`+${d.basicGain} Orbs · +${d.fluxGain} Flux${eggNote}`);
          blkPersistSave(state);
          updateHud(true);
        } else {
          showMapToast(res.error);
        }
        return;
      }
    }
  }

  mapCanvas.addEventListener('pointerdown', (e) => {
    if (state.encounter || state.raid || !dom.hubModal.classList.contains('is-hidden')) return;
    blkAudio.unlock();
    stick.active = true;
    stick.id = e.pointerId;
    stick.ox = e.clientX;
    stick.oy = e.clientY;
    stick.cx = e.clientX;
    stick.cy = e.clientY;
    stick.dx = 0;
    stick.dy = 0;
    stick.moved = false;
    stick.startTime = performance.now();
    try { mapCanvas.setPointerCapture(e.pointerId); } catch {}
  });

  mapCanvas.addEventListener('pointermove', (e) => {
    if (!stick.active || e.pointerId !== stick.id) return;
    const vx = e.clientX - stick.ox;
    const vy = e.clientY - stick.oy;
    const dist = Math.hypot(vx, vy);
    if (dist > 10) stick.moved = true;
    const maxR = 48;
    const clamped = Math.min(maxR, dist);
    if (dist > 4) {
      stick.dx = (vx / dist) * (clamped / maxR);
      stick.dy = (vy / dist) * (clamped / maxR);
      stick.cx = stick.ox + (vx / dist) * clamped;
      stick.cy = stick.oy + (vy / dist) * clamped;
    } else {
      stick.dx = 0;
      stick.dy = 0;
      stick.cx = stick.ox;
      stick.cy = stick.oy;
    }
  });

  function endStick(e) {
    if (!stick.active || e.pointerId !== stick.id) return;
    const wasTap = !stick.moved && (performance.now() - stick.startTime) < 360;
    const tx = e.clientX;
    const ty = e.clientY;
    stick.active = false;
    stick.dx = 0;
    stick.dy = 0;
    if (wasTap) {
      handleMapTap(tx, ty);
    }
  }
  mapCanvas.addEventListener('pointerup', endStick);
  mapCanvas.addEventListener('pointercancel', endStick);

  // Encounter flick / curveball gesture state
  const flick = {
    active: false,
    id: null,
    pts: [],
    startX: 0,
    startY: 0,
    startTime: 0
  };

  function openEncounterModal() {
    if (!state.encounter) return;
    dom.encModal.classList.remove('is-hidden');
    syncSizes();
    refreshEncounterUi();
  }

  function refreshEncounterUi() {
    const enc = state.encounter;
    if (!enc) return;
    const spec = BLOKEMON_SPECIES[enc.speciesId];
    dom.encName.textContent = spec.name.toUpperCase();
    dom.encMeta.textContent = `CP ${enc.cp} · ${spec.element} · LV ${enc.level}${enc.isRaidBonus ? ' · Raid Bonus' : ''}`;
    dom.cntBerrySweet.textContent = String(state.meta.berries.sweet || 0);
    dom.cntBerryGold.textContent = String(state.meta.berries.gold || 0);
    dom.cntOrbBasic.textContent = String(state.meta.orbs.basic || 0);
    dom.cntOrbUltra.textContent = String(state.meta.orbs.ultra || 0);
    dom.cntOrbApex.textContent = String(state.meta.orbs.apex || 0);

    dom.btnOrbBasic.classList.toggle('is-selected', enc.selectedOrb === 'basic');
    dom.btnOrbUltra.classList.toggle('is-selected', enc.selectedOrb === 'ultra');
    dom.btnOrbApex.classList.toggle('is-selected', enc.selectedOrb === 'apex');

    if (enc.activeBerry) {
      dom.encBerryBadge.textContent = `${BERRY_TYPES[enc.activeBerry].name.toUpperCase()} ACTIVE`;
      dom.encBerryBadge.classList.remove('is-hidden');
    } else {
      dom.encBerryBadge.classList.add('is-hidden');
    }

    if (enc.lastMessage) {
      dom.encToast.textContent = enc.lastMessage;
      dom.encToast.classList.remove('is-hidden');
    } else {
      dom.encToast.classList.add('is-hidden');
    }

    if (enc.phase === 'caught' || enc.phase === 'fled') {
      dom.encControls.classList.add('is-hidden');
      dom.encResult.classList.remove('is-hidden');
      if (enc.phase === 'caught' && enc.reward) {
        dom.encResultTitle.textContent = `GOTCHA! ${enc.reward.name.toUpperCase()}`;
        dom.encResultDetail.textContent = `CP ${enc.reward.cp} · IV ${enc.reward.iv}/15 · +${enc.reward.fluxGain} Flux · +${enc.reward.shardGain} Shards · +${enc.reward.xpGain} XP`;
      } else {
        dom.encResultTitle.textContent = 'IT FLED!';
        dom.encResultDetail.textContent = 'Keep roaming city blocks for another spawn.';
      }
    } else {
      dom.encControls.classList.remove('is-hidden');
      dom.encResult.classList.add('is-hidden');
    }
  }

  encCanvas.addEventListener('pointerdown', (e) => {
    if (!state.encounter || state.encounter.phase !== 'aim') return;
    blkAudio.unlock();
    flick.active = true;
    flick.id = e.pointerId;
    flick.startX = e.clientX;
    flick.startY = e.clientY;
    flick.startTime = performance.now();
    flick.pts = [{ x: e.clientX, y: e.clientY, t: flick.startTime }];
    try { encCanvas.setPointerCapture(e.pointerId); } catch {}
  });

  encCanvas.addEventListener('pointermove', (e) => {
    if (!flick.active || e.pointerId !== flick.id) return;
    flick.pts.push({ x: e.clientX, y: e.clientY, t: performance.now() });
    if (flick.pts.length > 24) flick.pts.shift();
  });

  function releaseFlick(e) {
    if (!flick.active || e.pointerId !== flick.id) return;
    flick.active = false;
    const enc = state.encounter;
    if (!enc || enc.phase !== 'aim') return;

    const dy = flick.startY - e.clientY;
    const dx = e.clientX - flick.startX;
    const elapsed = Math.max(80, performance.now() - flick.startTime);
    if (dy < 36) return;

    // Measure lateral deviation for curveball bonus
    let minX = flick.startX;
    let maxX = flick.startX;
    for (const p of flick.pts) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
    }
    const curveRange = maxX - minX;
    const curveScore = Math.min(1, curveRange / 110);
    const curveSign = dx >= 0 ? 1 : -1;
    const speed = dy / elapsed;
    const power = Math.min(1, Math.max(0.2, speed * 0.85 + dy / 280));
    const aimError = Math.abs(dx) / Math.max(180, encW);

    const res = throwEncounterOrb(state, { power, aimError, curveScore, curveSign });
    if (res.ok) {
      blkBridgeHaptic(res.isCurveball ? 'medium' : 'light');
      blkAudio.tone(res.isCurveball ? 620 : 480, 0.16, 'sine', 0.09, 240);
      refreshEncounterUi();
    } else {
      enc.lastMessage = res.error;
      refreshEncounterUi();
    }
    flick.pts = [];
  }
  encCanvas.addEventListener('pointerup', releaseFlick);
  encCanvas.addEventListener('pointercancel', releaseFlick);

  blkEl('btn-enc-flee').addEventListener('click', () => {
    closeEncounter(state);
    dom.encModal.classList.add('is-hidden');
    updateHud(true);
  });
  blkEl('btn-enc-done').addEventListener('click', () => {
    closeEncounter(state);
    dom.encModal.classList.add('is-hidden');
    blkPersistSave(state);
    updateHud(true);
  });
  blkEl('btn-berry-sweet').addEventListener('click', () => {
    const r = useEncounterBerry(state, 'sweet');
    if (r.ok) {
      blkAudio.tone(680, 0.12, 'triangle', 0.08, 120);
      refreshEncounterUi();
    } else if (state.encounter) {
      state.encounter.lastMessage = r.error;
      refreshEncounterUi();
    }
  });
  blkEl('btn-berry-gold').addEventListener('click', () => {
    const r = useEncounterBerry(state, 'gold');
    if (r.ok) {
      blkAudio.tone(760, 0.14, 'triangle', 0.09, 160);
      refreshEncounterUi();
    } else if (state.encounter) {
      state.encounter.lastMessage = r.error;
      refreshEncounterUi();
    }
  });
  for (const [id, orbId] of [['btn-orb-basic', 'basic'], ['btn-orb-ultra', 'ultra'], ['btn-orb-apex', 'apex']]) {
    blkEl(id).addEventListener('click', () => {
      if (selectEncounterOrb(state, orbId).ok) {
        blkBridgeHaptic('light');
        refreshEncounterUi();
      }
    });
  }

  // Raid Tower Arena
  function openRaid() {
    const res = startRaidBattle(state);
    if (!res.ok) {
      showMapToast(res.error);
      return;
    }
    dom.raidModal.classList.remove('is-hidden');
    refreshRaidUi();
  }

  function refreshRaidUi() {
    const r = state.raid;
    if (!r) return;
    const champSpec = BLOKEMON_SPECIES[r.champSpeciesId] || BLOKEMON_SPECIES.voltbox;
    dom.raidTitle.textContent = `IRONCRANE TITAN · T${r.tier}`;
    dom.raidSub.textContent = `Time Left: ${Math.ceil(r.timeLeft)}s`;
    dom.raidBossHpText.textContent = `${Math.max(0, Math.round(r.bossHp))} / ${r.bossMaxHp}`;
    dom.raidBossHpFill.style.width = `${Math.max(0, Math.min(100, (r.bossHp / r.bossMaxHp) * 100))}%`;
    dom.raidChampImg.src = `img/${champSpec.sprite}`;
    dom.raidChampName.textContent = (r.champEvolved ? champSpec.evolvedName : champSpec.name).toUpperCase();
    dom.raidPlayerHpText.textContent = `${Math.max(0, Math.round(r.playerHp))} / ${r.playerMaxHp}`;
    dom.raidPlayerHpFill.style.width = `${Math.max(0, Math.min(100, (r.playerHp / r.playerMaxHp) * 100))}%`;
    dom.raidMsg.textContent = r.lastMsg;

    dom.raidBossGlow.classList.toggle('is-telegraph', r.telegraphTimer > 0);
    dom.raidBossImg.classList.toggle('is-hit', r.flashBoss > 0);
    dom.raidChampImg.classList.toggle('is-dodge', r.dodgeTimer > 0);
    dom.raidChampImg.classList.toggle('is-hit', r.flashPlayer > 0);

    dom.raidChargeBtn.disabled = r.charge < 100 || r.status !== 'active';
    dom.raidChargeBtn.textContent = r.charge >= 100 ? 'OVERCHARGE!' : `Charge ${Math.round(r.charge)}%`;

    if (r.status === 'victory' || r.status === 'defeat') {
      dom.raidControls.classList.add('is-hidden');
      dom.raidResult.classList.remove('is-hidden');
      if (r.status === 'victory' && r.reward) {
        dom.raidResultTitle.textContent = 'TOWER CLEARED!';
        dom.raidResultDetail.textContent = `+${r.reward.fluxGain} Flux · +${r.reward.shardGain} Ironcrane Shards · +${r.reward.apexGain} Apex Orb`;
        blkEl('btn-raid-catch').textContent = 'Catch Ironcrane';
      } else {
        dom.raidResultTitle.textContent = 'RAID DEFEAT';
        dom.raidResultDetail.textContent = 'Power up or evolve your squad and retry!';
        blkEl('btn-raid-catch').textContent = 'Return to Map';
      }
    } else {
      dom.raidControls.classList.remove('is-hidden');
      dom.raidResult.classList.add('is-hidden');
    }
  }

  function doRaidStrike() {
    if (!state.raid || state.raid.status !== 'active') return;
    const res = raidQuickAttack(state);
    if (res.ok) {
      blkBridgeHaptic('light');
      blkAudio.tone(240 + Math.random() * 80, 0.08, 'square', 0.05, -80);
      refreshRaidUi();
    }
  }
  blkEl('raid-stage').addEventListener('click', doRaidStrike);
  blkEl('btn-raid-strike').addEventListener('click', doRaidStrike);
  blkEl('btn-raid-dodge').addEventListener('click', () => {
    if (raidDodge(state).ok) {
      blkBridgeHaptic('medium');
      blkAudio.tone(520, 0.1, 'sine', 0.06, -180);
      refreshRaidUi();
    }
  });
  blkEl('btn-raid-charge').addEventListener('click', () => {
    if (raidChargeAttack(state).ok) {
      blkBridgeHaptic('heavy');
      blkAudio.tone(180, 0.28, 'sawtooth', 0.09, 320);
      refreshRaidUi();
    }
  });
  blkEl('btn-raid-exit').addEventListener('click', () => {
    closeRaidBattle(state);
    dom.raidModal.classList.add('is-hidden');
    updateHud(true);
  });
  blkEl('btn-raid-catch').addEventListener('click', () => {
    const won = state.raid && state.raid.status === 'victory';
    const tier = state.raid ? state.raid.tier : 1;
    closeRaidBattle(state);
    dom.raidModal.classList.add('is-hidden');
    blkPersistSave(state);
    if (won) {
      startWildEncounter(state, null, { speciesId: 'ironcrane', level: 4 + tier, iv: 12 });
      openEncounterModal();
    }
    updateHud(true);
  });

  // Hub modal (Squad, Dex, Eggs, Bag)
  function openHub(tab) {
    activeHubTab = tab || 'squad';
    dom.hubModal.classList.remove('is-hidden');
    renderHub();
  }

  function renderHub() {
    dom.hubSub.textContent = `Flux: ${state.meta.flux} · Caught: ${state.meta.caughtCount} · Beacons: ${state.meta.beaconsSpun}`;
    for (const t of ['squad', 'dex', 'eggs', 'bag']) {
      blkEl(`tab-${t}`).classList.toggle('is-active', activeHubTab === t);
    }

    if (activeHubTab === 'squad') {
      const sorted = [...state.roster].sort((a, b) => b.cp - a.cp);
      dom.hubContent.innerHTML = sorted.map((c) => {
        const spec = BLOKEMON_SPECIES[c.speciesId];
        const name = getDisplayName(c);
        const shards = state.meta.shards[c.speciesId] || 0;
        const pCost = getPowerUpCost(c);
        const isChamp = c.uid === state.activeCreatureUid;
        return `
          <div class="hub-card ${isChamp ? 'is-active' : ''}">
            <img class="hub-sprite" src="img/${spec.sprite}" alt="${name}" />
            <div class="hub-card-body">
              <div class="hub-card-title">${name} · CP ${c.cp}</div>
              <div class="hub-card-meta">LV ${c.level} · IV ${c.iv}/15 · ${spec.element} · Shards: ${shards}</div>
              <div class="hub-card-actions">
                <button type="button" class="mini-btn" data-act="champ" data-uid="${c.uid}">${isChamp ? 'Active' : 'Set Raid'}</button>
                <button type="button" class="mini-btn mini-btn-emerald" data-act="power" data-uid="${c.uid}">Power (${pCost.flux}F)</button>
                ${!c.evolved ? `<button type="button" class="mini-btn mini-btn-amber" data-act="evolve" data-uid="${c.uid}">Evolve (${spec.evolveShards}S)</button>` : ''}
              </div>
            </div>
          </div>`;
      }).join('');
    } else if (activeHubTab === 'dex') {
      dom.hubContent.innerHTML = BLOKEMON_SPECIES_LIST.map((spec) => {
        const caught = state.meta.dexCaught[spec.id] || 0;
        const seen = state.meta.dexSeen[spec.id] || 0;
        return `
          <div class="hub-card">
            <img class="hub-sprite ${caught > 0 ? '' : 'is-locked'}" src="img/${spec.sprite}" alt="${spec.name}" />
            <div class="hub-card-body">
              <div class="hub-card-title">${caught > 0 ? spec.name : '???'} → ${spec.evolvedName}</div>
              <div class="hub-card-meta">${spec.element} · Seen: ${seen} · Caught: ${caught} · Shards: ${state.meta.shards[spec.id] || 0}</div>
              <div class="hub-card-meta">${spec.bio}</div>
            </div>
          </div>`;
      }).join('');
    } else if (activeHubTab === 'eggs') {
      if (state.eggs.length === 0) {
        dom.hubContent.innerHTML = `<div class="hub-card"><div class="hub-card-body"><div class="hub-card-title">No Eggs Yet</div><div class="hub-card-meta">Spin Supply Beacons while roaming city blocks to collect Eggs!</div></div></div>`;
      } else {
        dom.hubContent.innerHTML = state.eggs.map((egg) => {
          const active = egg.id === state.incubatorEggId;
          const pct = Math.min(100, Math.round((egg.progressMeters / egg.targetMeters) * 100));
          return `
            <div class="hub-card ${active ? 'is-active' : ''}">
              <div class="hub-card-body">
                <div class="hub-card-title">${egg.tier === 'gold' ? 'Gold District Egg' : 'Block Egg'} · ${Math.floor(egg.progressMeters)} / ${egg.targetMeters}m</div>
                <div class="progress-mini"><div class="progress-mini-fill" style="width:${pct}%"></div></div>
                <div class="hub-card-actions">
                  <button type="button" class="mini-btn mini-btn-emerald" data-act="incubate" data-egg="${egg.id}">${active ? 'Incubating' : 'Incubate'}</button>
                </div>
              </div>
            </div>`;
        }).join('');
      }
    } else {
      dom.hubContent.innerHTML = `
        <div class="bag-grid">
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.orbs.basic}</div><div class="bag-name">Block Orbs</div></div>
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.orbs.ultra}</div><div class="bag-name">Hydro Orbs</div></div>
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.orbs.apex}</div><div class="bag-name">Apex Orbs</div></div>
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.flux}</div><div class="bag-name">Universal Flux</div></div>
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.berries.sweet}</div><div class="bag-name">Amber Berries</div></div>
          <div class="bag-tile"><div class="bag-val tabular">${state.meta.berries.gold}</div><div class="bag-name">Gilded Berries</div></div>
        </div>
        <div class="section-label">Save Backup (Offline JSON)</div>
        <div class="backup-btn-row">
          <button id="btn-export-save" type="button" class="btn-secondary">Export Save</button>
          <button id="btn-import-save" type="button" class="btn-primary">Import Save</button>
        </div>`;
      const expBtn = blkEl('btn-export-save');
      const impBtn = blkEl('btn-import-save');
      if (expBtn) expBtn.addEventListener('click', () => openBackupModal('export'));
      if (impBtn) impBtn.addEventListener('click', () => openBackupModal('import'));
    }
  }

  dom.hubContent.addEventListener('click', (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    const uid = btn.dataset.uid;
    if (act === 'champ') {
      selectActiveChampion(state, uid);
      blkBridgeHaptic('light');
      renderHub();
    } else if (act === 'power') {
      const r = powerUpCreature(state, uid);
      if (r.ok) {
        blkBridgeHaptic('medium');
        blkAudio.tone(540, 0.14, 'triangle', 0.08, 180);
        blkPersistSave(state);
        updateHud(true);
        renderHub();
      } else {
        showMapToast(r.error);
      }
    } else if (act === 'evolve') {
      const r = evolveCreature(state, uid);
      if (r.ok) {
        blkBridgeHaptic('double');
        blkAudio.tone(420, 0.25, 'sine', 0.1, 460);
        showMapToast(`Evolved into ${r.evolvedName}!`);
        blkPersistSave(state);
        updateHud(true);
        renderHub();
      } else {
        showMapToast(r.error);
      }
    } else if (act === 'incubate') {
      incubateEgg(state, btn.dataset.egg);
      blkBridgeHaptic('light');
      renderHub();
      updateHud(true);
    }
  });

  for (const t of ['squad', 'dex', 'eggs', 'bag']) {
    blkEl(`tab-${t}`).addEventListener('click', () => {
      activeHubTab = t;
      renderHub();
    });
  }
  blkEl('btn-open-dex').addEventListener('click', () => openHub('squad'));
  blkEl('btn-open-eggs').addEventListener('click', () => openHub('eggs'));
  blkEl('btn-open-bag').addEventListener('click', () => openHub('bag'));
  blkEl('btn-open-raid').addEventListener('click', openRaid);
  blkEl('btn-close-hub').addEventListener('click', () => {
    dom.hubModal.classList.add('is-hidden');
    updateHud(true);
  });

  // Save Backup Export / Import modal
  function setBackupStatus(msg, isError = false) {
    dom.backupStatus.textContent = msg;
    dom.backupStatus.classList.toggle('is-error', isError);
    dom.backupStatus.classList.remove('is-hidden');
  }

  function openBackupModal(mode) {
    backupMode = mode;
    dom.backupStatus.classList.add('is-hidden');
    if (mode === 'export') {
      dom.backupTitle.textContent = 'EXPORT SAVE';
      dom.backupSub.textContent = 'Copy, share, or download your offline JSON progress.';
      dom.backupTextarea.value = serializeBlokemonsSave(state);
      dom.backupTextarea.readOnly = true;
      dom.backupExportActions.classList.remove('is-hidden');
      dom.backupImportActions.classList.add('is-hidden');
    } else {
      dom.backupTitle.textContent = 'IMPORT SAVE';
      dom.backupSub.textContent = 'Paste a JSON backup or pick a saved .json file.';
      dom.backupTextarea.value = '';
      dom.backupTextarea.readOnly = false;
      dom.backupExportActions.classList.add('is-hidden');
      dom.backupImportActions.classList.remove('is-hidden');
    }
    dom.backupModal.classList.remove('is-hidden');
  }

  blkEl('btn-close-backup').addEventListener('click', () => dom.backupModal.classList.add('is-hidden'));
  blkEl('btn-backup-copy').addEventListener('click', async () => {
    const text = dom.backupTextarea.value;
    let copied = false;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.copyText === 'function') {
        copied = Boolean(window.AndroidBridge.copyText(text));
      }
    } catch {}
    if (!copied && navigator.clipboard && navigator.clipboard.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {}
    }
    if (!copied) {
      dom.backupTextarea.select();
      try { copied = document.execCommand('copy'); } catch {}
    }
    setBackupStatus(copied ? 'Save JSON copied!' : 'Long-press the text box to copy.', !copied);
  });

  blkEl('btn-backup-share').addEventListener('click', () => {
    const text = dom.backupTextarea.value;
    try {
      if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
        if (window.AndroidBridge.shareText('Blokemons Save JSON', text)) {
          setBackupStatus('Opened share sheet.');
          return;
        }
      }
    } catch {}
    const blob = new Blob([text], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'blokemons-save.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatus('Downloaded blokemons-save.json.');
  });

  blkEl('btn-backup-file').addEventListener('click', () => {
    dom.backupFileInput.value = '';
    dom.backupFileInput.click();
  });
  dom.backupFileInput.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      dom.backupTextarea.value = String(reader.result || '');
      setBackupStatus(`Loaded ${file.name}. Tap Import Save.`);
    };
    reader.readAsText(file);
  });
  blkEl('btn-backup-apply').addEventListener('click', () => {
    const parsed = parseBlokemonsSaveImport(dom.backupTextarea.value);
    if (!parsed.ok) {
      setBackupStatus(parsed.error, true);
      return;
    }
    blkApplyHydrated(state, parsed);
    blkPersistSave(state);
    updateHud(true);
    renderHub();
    setBackupStatus('Save imported cleanly!');
  });

  // Top toggles
  dom.btnAudio.addEventListener('click', () => {
    blkAudio.sfx = !blkAudio.sfx;
    dom.btnAudio.classList.toggle('is-off', !blkAudio.sfx);
  });
  dom.btnVib.addEventListener('click', () => {
    blkAudio.vib = !blkAudio.vib;
    dom.btnVib.classList.toggle('is-off', !blkAudio.vib);
  });

  // Android back button handler (highest z-index modal first!)
  window.__handleAndroidBack = () => {
    if (!dom.backupModal.classList.contains('is-hidden')) {
      dom.backupModal.classList.add('is-hidden');
      return 'handled';
    }
    if (!dom.hubModal.classList.contains('is-hidden')) {
      dom.hubModal.classList.add('is-hidden');
      return 'handled';
    }
    if (!dom.raidModal.classList.contains('is-hidden')) {
      closeRaidBattle(state);
      dom.raidModal.classList.add('is-hidden');
      return 'handled';
    }
    if (!dom.encModal.classList.contains('is-hidden')) {
      closeEncounter(state);
      dom.encModal.classList.add('is-hidden');
      return 'handled';
    }
    return 'exit';
  };

  function updateHud(force = false) {
    const lv = getTrainerLevelInfo(state.meta.xp);
    const activeEgg = state.eggs.find((e) => e.id === state.incubatorEggId);
    const eggTxt = activeEgg ? `EGG ${Math.floor(activeEgg.progressMeters)} / ${activeEgg.targetMeters}m` : 'NO EGG';
    const key = `${lv.level}|${Math.round(lv.progress * 100)}|${state.meta.flux}|${Math.floor(state.meta.distanceMeters)}|${state.meta.caughtCount}|${eggTxt}`;
    if (!force && key === lastHudKey) return;
    lastHudKey = key;
    dom.xpFill.style.width = `${Math.round(lv.progress * 100)}%`;
    dom.hudLv.textContent = `LV ${lv.level}`;
    dom.hudFlux.textContent = `${state.meta.flux} FLUX`;
    dom.hudDist.textContent = `${Math.floor(state.meta.distanceMeters)}m`;
    dom.hudCaught.textContent = `${state.meta.caughtCount} CAUGHT`;
    dom.eggPill.textContent = eggTxt;
  }

  function drawMap(alpha, t) {
    const w = mapW;
    const h = mapH;
    mapCtx.fillStyle = '#0c1420';
    mapCtx.fillRect(0, 0, w, h);

    // Pre-baked seamless city-block pattern
    const ox = (w / 2 - camX * BLK_TILE_PX) % 328;
    const oy = (h / 2 - camY * BLK_TILE_PX) % 328;
    if (mapPattern) {
      mapCtx.save();
      mapCtx.translate(ox, oy);
      mapCtx.fillStyle = mapPattern;
      mapCtx.fillRect(-ox - 328, -oy - 328, w + 656, h + 656);
      mapCtx.restore();
    }

    const toScreenX = (wx) => w / 2 + (wx - camX) * BLK_TILE_PX;
    const toScreenY = (wy) => h / 2 + (wy - camY) * BLK_TILE_PX;

    // Trainer interaction pulse ring
    const tx = state.trainer.prevX + (state.trainer.x - state.trainer.prevX) * alpha;
    const ty = state.trainer.prevY + (state.trainer.y - state.trainer.prevY) * alpha;
    const tsx = toScreenX(tx);
    const tsy = toScreenY(ty);
    const pulse = (t * 0.65) % 1;
    mapCtx.strokeStyle = `rgba(56, 189, 248, ${(1 - pulse) * 0.45})`;
    mapCtx.lineWidth = 2;
    mapCtx.beginPath();
    mapCtx.arc(tsx, tsy + 10, 28 + pulse * 104, 0, Math.PI * 2);
    mapCtx.stroke();

    const drawMapLabel = (text, x, y, color = '#f8fafc', border = 'rgba(148,163,184,0.35)') => {
      mapCtx.font = 'bold 10px system-ui, sans-serif';
      mapCtx.textAlign = 'center';
      const tw = mapCtx.measureText(text).width + 10;
      const th = 16;
      const lx = x - tw / 2;
      const ly = y - 11;
      mapCtx.fillStyle = 'rgba(9, 13, 20, 0.84)';
      mapCtx.strokeStyle = border;
      mapCtx.lineWidth = 1;
      mapCtx.beginPath();
      if (mapCtx.roundRect) mapCtx.roundRect(lx, ly, tw, th, 6);
      else mapCtx.rect(lx, ly, tw, th);
      mapCtx.fill();
      mapCtx.stroke();
      mapCtx.fillStyle = color;
      mapCtx.fillText(text, x, y);
    };

    // Draw Supply Beacons
    for (const b of state.beacons) {
      const bx = toScreenX(b.x);
      const by = toScreenY(b.y);
      if (bx < -80 || bx > w + 80 || by < -80 || by > h + 80) continue;
      const ready = b.cooldownSec <= 0;
      const glow = ready ? glowCyan : glowCool;
      mapCtx.drawImage(glow, bx - 46, by - 46, 92, 92);
      // Pedestal + diamond beacon crystal
      mapCtx.fillStyle = '#1e293b';
      mapCtx.beginPath();
      mapCtx.ellipse(bx, by + 16, 18, 8, 0, 0, Math.PI * 2);
      mapCtx.fill();
      mapCtx.fillStyle = ready ? '#38bdf8' : '#64748b';
      mapCtx.beginPath();
      mapCtx.moveTo(bx, by - 26 + Math.sin(t * 3 + b.x) * 3);
      mapCtx.lineTo(bx + 15, by - 6);
      mapCtx.lineTo(bx, by + 12);
      mapCtx.lineTo(bx - 15, by - 6);
      mapCtx.closePath();
      mapCtx.fill();
      mapCtx.strokeStyle = ready ? '#e0f2fe' : '#94a3b8';
      mapCtx.lineWidth = 2;
      mapCtx.stroke();
      drawMapLabel(ready ? b.label : `${Math.ceil(b.cooldownSec)}s`, bx, by + 32, ready ? '#bae6fd' : '#94a3b8', ready ? 'rgba(56,189,248,0.5)' : 'rgba(148,163,184,0.3)');
    }

    // Draw Raid Tower (Ironcrane landmark)
    {
      const rx = toScreenX(state.raidTower.x);
      const ry = toScreenY(state.raidTower.y);
      if (rx > -110 && rx < w + 110 && ry > -110 && ry < h + 110) {
        mapCtx.drawImage(glowAmber, rx - 78, ry - 78, 156, 156);
        mapCtx.fillStyle = 'rgba(245, 158, 11, 0.25)';
        mapCtx.beginPath();
        mapCtx.ellipse(rx, ry + 26, 36, 14, 0, 0, Math.PI * 2);
        mapCtx.fill();
        if (imgs.ironcrane.complete && imgs.ironcrane.naturalWidth > 0) {
          mapCtx.drawImage(imgs.ironcrane, rx - 46, ry - 64 + Math.sin(t * 2) * 3, 92, 95);
        }
        drawMapLabel(`RAID T${state.meta.raidTier}`, rx, ry + 42, '#fde68a', 'rgba(245,158,11,0.75)');
      }
    }

    // Draw Wild Blokemon Spawns
    for (const sp of state.wildSpawns) {
      const sx = toScreenX(sp.x);
      const sy = toScreenY(sp.y);
      if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;
      const spec = BLOKEMON_SPECIES[sp.speciesId];
      const inRange = Math.hypot(sp.x - tx, sp.y - ty) <= BLOKEMON_INTERACT_RANGE + 1.0;
      mapCtx.drawImage(inRange ? glowEmerald : glowCool, sx - 36, sy - 36, 72, 72);
      const im = imgs[sp.speciesId];
      const bob = Math.sin(t * 3.4 + sp.bobPhase) * 3.5;
      if (im && im.complete && im.naturalWidth > 0) {
        const ih = sp.speciesId === 'ironcrane' ? 66 : 56;
        const iw = ih * (im.naturalWidth / im.naturalHeight);
        mapCtx.drawImage(im, sx - iw / 2, sy - ih + 16 + bob, iw, ih);
      }
      drawMapLabel(`${spec.name} · ${sp.cp}`, sx, sy + 28, inRange ? '#a7f3d0' : '#cbd5e1', inRange ? 'rgba(16,185,129,0.55)' : 'rgba(148,163,184,0.3)');
    }

    // Draw Trainer
    const tr = imgs.trainer;
    const moving = Math.hypot(state.trainer.vx, state.trainer.vy) > 0.1;
    const strideBob = moving ? Math.abs(Math.sin(state.trainer.walkPhase)) * -5 : Math.sin(t * 2.5) * -2;
    mapCtx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    mapCtx.beginPath();
    mapCtx.ellipse(tsx, tsy + 16, 17, 7, 0, 0, Math.PI * 2);
    mapCtx.fill();
    if (tr && tr.complete && tr.naturalWidth > 0) {
      const th = 72;
      const tw = th * (tr.naturalWidth / tr.naturalHeight);
      mapCtx.save();
      mapCtx.translate(tsx, tsy + 16 + strideBob);
      mapCtx.scale(state.trainer.facing, 1);
      mapCtx.drawImage(tr, -tw / 2, -th, tw, th);
      mapCtx.restore();
    }

    // Draw pooled burst particles
    for (const p of mapBursts) {
      if (!p.active) continue;
      mapCtx.globalAlpha = Math.max(0, p.life / p.maxLife);
      mapCtx.fillStyle = p.color;
      mapCtx.beginPath();
      mapCtx.arc(toScreenX(p.x), toScreenY(p.y), 4.5, 0, Math.PI * 2);
      mapCtx.fill();
    }
    mapCtx.globalAlpha = 1;

    // Floating Analog Stick indicator
    if (stick.active) {
      const rect = mapCanvas.getBoundingClientRect();
      const ox = stick.ox - rect.left;
      const oy = stick.oy - rect.top;
      const cx = stick.cx - rect.left;
      const cy = stick.cy - rect.top;
      mapCtx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
      mapCtx.lineWidth = 2;
      mapCtx.beginPath();
      mapCtx.arc(ox, oy, 46, 0, Math.PI * 2);
      mapCtx.stroke();
      mapCtx.fillStyle = 'rgba(56, 189, 248, 0.45)';
      mapCtx.beginPath();
      mapCtx.arc(cx, cy, 19, 0, Math.PI * 2);
      mapCtx.fill();
    }
  }

  function drawEncounter(t) {
    const enc = state.encounter;
    if (!enc) return;
    const w = encW;
    const h = encH;
    encCtx.fillStyle = '#090d14';
    encCtx.fillRect(0, 0, w, h);

    // Subtle twilight gradient backdrop
    const bg = encCtx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(0.55, '#112233');
    bg.addColorStop(1, '#09111a');
    encCtx.fillStyle = bg;
    encCtx.fillRect(0, 0, w, h);

    // City horizon silhouette
    encCtx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    for (let i = 0; i < 8; i++) {
      const bw = w / 7;
      const bh = 55 + ((i * 37) % 68);
      encCtx.fillRect(i * bw - 8, h * 0.58 - bh, bw - 4, bh);
    }

    // Platform
    const cx = w / 2;
    const cy = h * 0.44;
    encCtx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    encCtx.beginPath();
    encCtx.ellipse(cx, cy + 76, 108, 22, 0, 0, Math.PI * 2);
    encCtx.fill();

    // Draw wild Blokemon
    const spec = BLOKEMON_SPECIES[enc.speciesId];
    const im = imgs[enc.speciesId];
    const showCreature = enc.phase === 'aim' || enc.phase === 'throwing';
    if (showCreature && im && im.complete && im.naturalWidth > 0) {
      const bob = Math.sin(enc.bobPhase) * 6;
      const scale = enc.phase === 'throwing' && enc.throwTimer > 0.35 ? Math.max(0.2, 1 - (enc.throwTimer - 0.35) * 3.5) : 1;
      const ih = 158 * scale;
      const iw = ih * (im.naturalWidth / im.naturalHeight);
      encCtx.drawImage(im, cx - iw / 2, cy - ih / 2 + bob, iw, ih);
    }

    // Shrinking Timing Ring (emerald -> amber -> cyan)
    if (enc.phase === 'aim') {
      const outerR = 68;
      encCtx.strokeStyle = 'rgba(248, 250, 252, 0.55)';
      encCtx.lineWidth = 3;
      encCtx.beginPath();
      encCtx.arc(cx, cy, outerR, 0, Math.PI * 2);
      encCtx.stroke();

      const ringR = Math.max(10, outerR * enc.ringScale);
      encCtx.strokeStyle = enc.ringScale <= 0.35 ? '#38bdf8' : enc.ringScale <= 0.65 ? '#fbbf24' : '#34d399';
      encCtx.lineWidth = 5;
      encCtx.beginPath();
      encCtx.arc(cx, cy, ringR, 0, Math.PI * 2);
      encCtx.stroke();
    }

    // Flick curve ribbon preview
    if (flick.active && flick.pts.length > 1) {
      const rect = encCanvas.getBoundingClientRect();
      encCtx.strokeStyle = 'rgba(251, 191, 36, 0.85)';
      encCtx.lineWidth = 4;
      encCtx.lineCap = 'round';
      encCtx.beginPath();
      flick.pts.forEach((p, idx) => {
        const px = p.x - rect.left;
        const py = p.y - rect.top;
        if (idx === 0) encCtx.moveTo(px, py);
        else encCtx.lineTo(px, py);
      });
      encCtx.stroke();
    }

    // Draw Orb (idle, flying curveball arc, or wobbling)
    const orb = ORB_TYPES[enc.selectedOrb] || ORB_TYPES.basic;
    let ox = cx;
    let oy = h - 46;
    let orad = 24;
    let rot = 0;

    if (enc.phase === 'throwing') {
      const u = Math.min(1, enc.throwTimer / 0.58);
      const curveOffset = enc.isCurveball ? Math.sin(u * Math.PI) * 68 * enc.throwCurveSign : 0;
      ox = cx + curveOffset;
      oy = (h - 46) * (1 - u) + cy * u - Math.sin(u * Math.PI) * 52;
      orad = 24 * (1 - u * 0.38);
      rot = u * Math.PI * 5;
    } else if (enc.phase === 'wobble') {
      ox = cx;
      oy = cy + 52;
      orad = 20;
      rot = Math.sin(enc.throwTimer * 18) * 0.42;
    } else if (enc.phase === 'caught') {
      ox = cx;
      oy = cy + 52;
      orad = 20;
      encCtx.drawImage(glowEmerald, ox - 56, oy - 56, 112, 112);
    }

    if (enc.phase !== 'fled') {
      encCtx.save();
      encCtx.translate(ox, oy);
      encCtx.rotate(rot);
      encCtx.fillStyle = orb.color;
      encCtx.beginPath();
      encCtx.arc(0, 0, orad, Math.PI, 0);
      encCtx.closePath();
      encCtx.fill();
      encCtx.fillStyle = orb.rim;
      encCtx.beginPath();
      encCtx.arc(0, 0, orad, 0, Math.PI);
      encCtx.closePath();
      encCtx.fill();
      encCtx.strokeStyle = '#0f172a';
      encCtx.lineWidth = 3;
      encCtx.beginPath();
      encCtx.moveTo(-orad, 0);
      encCtx.lineTo(orad, 0);
      encCtx.stroke();
      encCtx.beginPath();
      encCtx.arc(0, 0, orad, 0, Math.PI * 2);
      encCtx.stroke();
      encCtx.fillStyle = '#f8fafc';
      encCtx.beginPath();
      encCtx.arc(0, 0, orad * 0.28, 0, Math.PI * 2);
      encCtx.fill();
      encCtx.stroke();
      encCtx.restore();
    }
  }

  // Expose debug snapshot for clean automated verification
  window.__BLOKEMONS_STATE__ = () => ({
    mapTime: state.mapTime,
    trainer: { ...state.trainer },
    meta: { ...state.meta },
    wildCount: state.wildSpawns.length,
    beaconCount: state.beacons.length,
    rosterCount: state.roster.length,
    eggCount: state.eggs.length,
    hasEncounter: Boolean(state.encounter),
    encounterPhase: state.encounter?.phase || null,
    hasRaid: Boolean(state.raid),
    raidStatus: state.raid?.status || null
  });

  // Main 60Hz fixed-timestep loop
  let acc = 0;
  let lastTs = performance.now();
  function frame(ts) {
    const dt = Math.min(0.1, Math.max(0, (ts - lastTs) / 1000));
    lastTs = ts;
    acc += dt;

    if (mapToastTimer > 0) {
      mapToastTimer -= dt;
      if (mapToastTimer <= 0) dom.mapToast.classList.add('is-hidden');
    }

    let steps = 0;
    while (acc >= BLK_FIXED_DT && steps < BLK_MAX_SUBSTEPS) {
      if (state.encounter) {
        const prevPhase = state.encounter.phase;
        stepEncounter(state, BLK_FIXED_DT);
        if (state.encounter.phase !== prevPhase) {
          if (state.encounter.phase === 'caught') {
            blkBridgeHaptic('double');
            blkAudio.tone(523, 0.14, 'triangle', 0.1, 260);
            blkPersistSave(state);
          } else if (state.encounter.phase === 'fled') {
            blkBridgeHaptic('heavy');
          }
          refreshEncounterUi();
        }
      } else if (state.raid) {
        stepRaidBattle(state, BLK_FIXED_DT);
        refreshRaidUi();
      } else if (dom.hubModal.classList.contains('is-hidden') && dom.backupModal.classList.contains('is-hidden')) {
        stepBlokemonsMap(state, BLK_FIXED_DT, { dx: stick.dx, dy: stick.dy });
      }
      acc -= BLK_FIXED_DT;
      steps++;
    }

    // Update map particles
    for (const p of mapBursts) {
      if (!p.active) continue;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      if (p.life <= 0) p.active = false;
    }

    // Critically-damped camera follow
    const camLerp = 1 - Math.exp(-8.5 * dt);
    camX += (state.trainer.x - camX) * camLerp;
    camY += (state.trainer.y - camY) * camLerp;

    // Notify on Egg hatch event
    if (state.lastEvent && state.lastEvent.type === 'egg_hatch' && state.lastEvent.at !== lastEventSeenAt) {
      lastEventSeenAt = state.lastEvent.at;
      blkBridgeHaptic('double');
      blkAudio.tone(660, 0.22, 'triangle', 0.1, 280);
      emitMapBurst(state.trainer.x, state.trainer.y, '#34d399', 20);
      showMapToast(`Egg hatched: ${state.lastEvent.name} (CP ${state.lastEvent.cp})!`, 4.0);
      blkPersistSave(state);
    }

    // Periodic autosave while roaming
    if (ts - lastSavedAt > 6000) {
      lastSavedAt = ts;
      blkPersistSave(state);
    }

    const alpha = Math.min(1, acc / BLK_FIXED_DT);
    drawMap(alpha, ts / 1000);
    if (state.encounter) {
      drawEncounter(ts / 1000);
    }
    updateHud(false);
    requestAnimationFrame(frame);
  }

  // Boot splash fade out
  syncSizes();
  updateHud(true);
  setTimeout(() => {
    const splash = blkEl('boot-splash');
    if (splash) {
      splash.classList.add('is-fading');
      setTimeout(() => splash.remove(), 380);
    }
  }, 550);

  requestAnimationFrame(frame);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initBlokemonsApp);
} else {
  initBlokemonsApp();
}

})();

