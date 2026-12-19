// Clean-room deterministic engine for Blokemons (Street-Map Creature Catcher)
// Zero DOM dependencies; exports only `export const` / `export function` for IIFE bundling.

export const BLOKEMON_SPECIES = {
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

export const BLOKEMON_SPECIES_LIST = Object.values(BLOKEMON_SPECIES);

export const ORB_TYPES = {
  basic: { id: 'basic', name: 'Block Orb', mult: 1.0, color: '#ef4444', rim: '#f8fafc', short: 'BLK' },
  ultra: { id: 'ultra', name: 'Hydro Orb', mult: 1.5, color: '#0ea5e9', rim: '#fde68a', short: 'HYD' },
  apex: { id: 'apex', name: 'Apex Orb', mult: 2.15, color: '#f59e0b', rim: '#22d3ee', short: 'APX' }
};

export const BERRY_TYPES = {
  sweet: { id: 'sweet', name: 'Amber Berry', catchMult: 1.45, rewardMult: 1.0, color: '#fb923c', desc: '+45% Catch' },
  gold: { id: 'gold', name: 'Gilded Berry', catchMult: 1.1, rewardMult: 2.0, color: '#facc15', desc: '2x Flux/Shards' }
};

export const BLOKEMON_MAP_SPEED = 2.6; // world units/s
export const BLOKEMON_METERS_PER_UNIT = 24; // brisk rewarding egg hatching while roaming
export const BLOKEMON_INTERACT_RANGE = 4.6;
export const BLOKEMON_MAX_WILD = 8;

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

export function getTrainerLevelInfo(xp) {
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

export function computeBlokemonStats(speciesId, level, iv, evolved) {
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

export function createBlokemonsState({ seed = 1337 } = {}) {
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

export function stepBlokemonsMap(state, dt, input = {}) {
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

export function spinSupplyBeacon(state, beaconId) {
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

export function incubateEgg(state, eggId) {
  const egg = state.eggs.find((e) => e.id === eggId);
  if (!egg) return { ok: false, error: 'Egg not found.' };
  state.incubatorEggId = egg.id;
  return { ok: true, egg };
}

export function startWildEncounter(state, spawnId, customSpecies = null) {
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

export function selectEncounterOrb(state, orbId) {
  if (!state.encounter || state.encounter.phase !== 'aim') return { ok: false, error: 'No active aim.' };
  if (!ORB_TYPES[orbId]) return { ok: false, error: 'Unknown Orb.' };
  if ((state.meta.orbs[orbId] || 0) <= 0) return { ok: false, error: 'Out of that Orb.' };
  state.encounter.selectedOrb = orbId;
  return { ok: true, orbId };
}

export function useEncounterBerry(state, berryId) {
  if (!state.encounter || state.encounter.phase !== 'aim') return { ok: false, error: 'No active aim.' };
  if (!BERRY_TYPES[berryId]) return { ok: false, error: 'Unknown Berry.' };
  if (state.encounter.activeBerry) return { ok: false, error: 'Berry already active.' };
  if ((state.meta.berries[berryId] || 0) <= 0) return { ok: false, error: 'Out of that Berry.' };
  state.meta.berries[berryId] -= 1;
  state.encounter.activeBerry = berryId;
  return { ok: true, berryId };
}

export function throwEncounterOrb(state, { power = 0.85, aimError = 0.08, curveScore = 0, curveSign = 1 } = {}) {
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

export function stepEncounter(state, dt) {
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

export function closeEncounter(state) {
  state.encounter = null;
}

export function selectActiveChampion(state, uid) {
  const found = state.roster.find((c) => c.uid === uid);
  if (!found) return { ok: false, error: 'Creature not found.' };
  state.activeCreatureUid = found.uid;
  return { ok: true, champion: found };
}

export function getPowerUpCost(creature) {
  const flux = 120 + creature.level * 55;
  const shards = creature.level < 10 ? 2 : 3;
  return { flux, shards };
}

export function powerUpCreature(state, uid) {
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

export function evolveCreature(state, uid) {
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

export function startRaidBattle(state) {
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

export function raidQuickAttack(state) {
  const r = state.raid;
  if (!r || r.status !== 'active') return { ok: false };
  const dmg = Math.max(8, Math.round(r.champAtk * (0.95 + state._rng() * 0.2)));
  r.bossHp = Math.max(0, r.bossHp - dmg);
  r.charge = Math.min(100, r.charge + 18);
  r.flashBoss = 0.14;
  if (r.bossHp <= 0) blkResolveRaidVictory(state);
  return { ok: true, dmg };
}

export function raidChargeAttack(state) {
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

export function raidDodge(state) {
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

export function stepRaidBattle(state, dt) {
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

export function closeRaidBattle(state) {
  state.raid = null;
}

export function getDisplayName(creature) {
  const spec = BLOKEMON_SPECIES[creature.speciesId] || BLOKEMON_SPECIES.voltbox;
  return creature.evolved ? spec.evolvedName : spec.name;
}
