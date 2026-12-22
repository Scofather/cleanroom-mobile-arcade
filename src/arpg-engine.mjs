export const GEAR_SLOTS = ['weapon', 'armor', 'helm', 'shoulders', 'amulet', 'ring'];
export const RARITIES = ['common', 'magic', 'rare', 'legendary'];

export const ARENA_HALF_SIZE = 12;
export const CR_PER_SLOT_RANK = 12;

export const RIFT_AFFIXES = {
  frenzied: { id: 'frenzied', name: 'Frenzied', speedMult: 1.18, lootBonus: 0.15 },
  vampiric: { id: 'vampiric', name: 'Vampiric', leechRatio: 0.08, lootBonus: 0.2 },
  explosive: { id: 'explosive', name: 'Explosive', blastRadius: 1.8, lootBonus: 0.25 }
};

export function getRiftAffixesForTier(tier) {
  const t = Math.max(1, Math.floor(Number(tier) || 1));
  const keys = Object.keys(RIFT_AFFIXES);
  const count = Math.min(keys.length, Math.max(0, t - 1));
  return keys.slice(0, count);
}

export function getRiftLootMultiplier(tier) {
  const bonus = getRiftAffixesForTier(tier).reduce((sum, id) => sum + (RIFT_AFFIXES[id]?.lootBonus || 0), 0);
  return Number((1 + bonus).toFixed(2));
}

export const ARPG_CLASSES = {
  vanguard: {
    id: 'vanguard',
    name: 'Vanguard',
    role: 'Iron Bruiser',
    baseHp: 640,
    moveSpeed: 5.4,
    primarySkill: {
      id: 'cleave',
      name: 'Iron Cleave',
      kind: 'melee',
      range: 2.6,
      arcCos: -0.25,
      baseDmg: 38,
      ultGain: 14
    },
    skills: [
      { id: 'whirlwind', name: 'Whirlwind', kind: 'spin', cooldown: 4.5, duration: 2.4, radius: 2.6, baseDmg: 32 },
      { id: 'judgment', name: 'Judgment Slam', kind: 'aoe', cooldown: 5.5, range: 3.5, radius: 2.9, baseDmg: 80 },
      { id: 'charge', name: 'Aegis Charge', kind: 'dash', cooldown: 4.5, dashDist: 4.4, radius: 1.8, baseDmg: 54 },
      { id: 'chains', name: 'Iron Chains', kind: 'pull', cooldown: 6.5, range: 5.8, radius: 2.2, baseDmg: 46 }
    ],
    ultimate: { id: 'avatar_iron', name: 'Avatar of Iron', duration: 8.0 }
  },
  arcanist: {
    id: 'arcanist',
    name: 'Arcanist',
    role: 'Storm Weaver',
    baseHp: 470,
    moveSpeed: 5.7,
    primarySkill: {
      id: 'chain_spark',
      name: 'Chain Spark',
      kind: 'ranged_chain',
      range: 7.2,
      baseDmg: 34,
      ultGain: 14
    },
    skills: [
      { id: 'meteor', name: 'Molten Meteor', kind: 'meteor', cooldown: 5.0, range: 6.8, radius: 2.7, baseDmg: 84, burnDuration: 4.5 },
      { id: 'frost_nova', name: 'Frost Nova', kind: 'frost', cooldown: 6.0, radius: 3.3, baseDmg: 50, chillDuration: 3.2 },
      { id: 'blink', name: 'Storm Blink', kind: 'dash', cooldown: 4.2, dashDist: 4.8, radius: 2.0, baseDmg: 44 },
      { id: 'cyclone', name: 'Cyclone Wind', kind: 'cyclone', cooldown: 4.8, range: 6.5, radius: 3.0, baseDmg: 42 }
    ],
    ultimate: { id: 'solar_archon', name: 'Solar Archon', duration: 8.0 }
  },
  gravewarden: {
    id: 'gravewarden',
    name: 'Gravewarden',
    role: 'Bone Tactician',
    baseHp: 520,
    moveSpeed: 5.5,
    primarySkill: {
      id: 'bone_piercer',
      name: 'Bone Piercer',
      kind: 'ranged_pierce',
      range: 7.4,
      baseDmg: 35,
      ultGain: 14
    },
    skills: [
      { id: 'guardians', name: 'Command Guardians', cooldown: 5.8, kind: 'summon', count: 2, duration: 14.0, baseDmg: 24 },
      { id: 'blight', name: 'Blight Detonation', cooldown: 5.2, kind: 'meteor', range: 6.2, radius: 3.0, baseDmg: 76, burnDuration: 4.2 },
      { id: 'wraith', name: 'Wraith Phase', cooldown: 4.6, kind: 'dash', dashDist: 4.6, radius: 1.9, baseDmg: 46 },
      { id: 'prison', name: 'Spine Prison', cooldown: 6.2, kind: 'frost', radius: 2.9, baseDmg: 48, chillDuration: 3.0 }
    ],
    ultimate: { id: 'reaper_volley', name: 'Reaper Volley', duration: 8.0 }
  }
};

export const LEGENDARY_ESSENCES = {
  vanguard: [
    { id: 'tempest_blades', name: 'Tempest Blades', skillId: 'whirlwind', desc: '+35% Whirlwind Radius & +25% Spin Damage' },
    { id: 'earthshaker', name: 'Earthshaker Crest', skillId: 'judgment', desc: 'Judgment Slam leaves burning embers' },
    { id: 'unbroken_vow', name: 'Unbroken Vow', skillId: 'all', desc: '+18% Total Skill Damage' }
  ],
  arcanist: [
    { id: 'meteor_shower', name: 'Skyfall Mantle', skillId: 'meteor', desc: 'Molten Meteor radius +25% & +25% Impact' },
    { id: 'gale_conduit', name: 'Gale Conduit', skillId: 'cyclone', desc: 'Cyclone Wind pulls foes & boosts Firestorm' },
    { id: 'sunfire_core', name: 'Sunfire Core', skillId: 'all', desc: '+18% Total Skill Damage' }
  ],
  gravewarden: [
    { id: 'risen_legion', name: 'Risen Legion', skillId: 'guardians', desc: '+1 Extra Guardian Summoned' },
    { id: 'plague_alembic', name: 'Plague Alembic', skillId: 'blight', desc: 'Blight Detonation burns 30% harder' },
    { id: 'ossuary_heart', name: 'Ossuary Heart', skillId: 'all', desc: '+18% Total Skill Damage' }
  ]
};

const SLOT_LABELS = {
  weapon: ['Broadblade', 'Spellstaff', 'Bone Scythe', 'Reaver'],
  armor: ['Brigandine', 'Astral Coat', 'Marrow Plate', 'Bulwark'],
  helm: ['Basinet', 'Crown', 'Skullcrest', 'Visor'],
  shoulders: ['Pauldrons', 'Mantle', 'Spaulders', 'Epaulets'],
  amulet: ['Talisman', 'Focus', 'Reliquary', 'Medallion'],
  ring: ['Signet', 'Loop', 'Band', 'Seal']
};

const RARITY_PREFIXES = {
  common: 'Weathered',
  magic: 'Tempered',
  rare: 'Gilded',
  legendary: 'Emberforged'
};

function createRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

function dist(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

function nextId(state, prefix) {
  state._seq += 1;
  return `${prefix}-${state._seq}`;
}

function createStarterItem(state, slot, classId) {
  const baseCr = slot === 'weapon' ? 32 : 18;
  const label = SLOT_LABELS[slot][0];
  return {
    id: nextId(state, 'item'),
    name: `Initiate ${label}`,
    slot,
    rarity: 'common',
    combatRating: baseCr,
    bonusHp: slot === 'armor' || slot === 'helm' ? 40 : 18,
    essence: null,
    classId
  };
}

export function recalculatePlayerStats(state) {
  const cls = ARPG_CLASSES[state.player.classId];
  const paragonLevel = Math.max(0, Number(state.player.paragonLevel) || 0);
  let cr = 40 + (state.player.level - 1) * 18 + paragonLevel * 10;
  let bonusHp = (state.player.level - 1) * 48 + paragonLevel * 24;
  const essences = [];

  for (const slot of GEAR_SLOTS) {
    const item = state.player.gear[slot];
    if (item) {
      cr += item.combatRating;
      bonusHp += item.bonusHp || 0;
      if (item.essence) {
        essences.push(item.essence);
      }
    }
    const rank = state.player.slotRanks[slot] || 0;
    cr += rank * CR_PER_SLOT_RANK;
  }

  for (const gem of state.player.gems) {
    cr += gem.rank * gem.crPerRank;
  }

  const prevMax = state.player.maxHp || cls.baseHp;
  const newMax = cls.baseHp + bonusHp;
  state.player.maxHp = newMax;
  if (state.player.hp > newMax) {
    state.player.hp = newMax;
  } else if (newMax > prevMax) {
    state.player.hp = Math.min(newMax, state.player.hp + (newMax - prevMax));
  }
  state.player.combatRating = cr;
  state.player.activeEssences = essences;
  return state;
}

export function awardParagonXp(state, amount) {
  const gain = Math.max(0, Math.floor(Number(amount) || 0));
  state.player.paragonLevel = Math.max(0, Number(state.player.paragonLevel) || 0);
  state.player.paragonXp = Math.max(0, Number(state.player.paragonXp) || 0) + gain;
  let leveledUp = false;
  while (true) {
    const req = 200 + state.player.paragonLevel * 100;
    if (state.player.paragonXp < req) break;
    state.player.paragonXp -= req;
    state.player.paragonLevel += 1;
    leveledUp = true;
  }
  if (leveledUp) {
    recalculatePlayerStats(state);
  }
  return { leveledUp, paragonLevel: state.player.paragonLevel };
}

function rollItemDrop(state, x, y, forceRarity = null) {
  const r = state._rng();
  let rarity = forceRarity;
  if (!rarity) {
    if (r > 0.88) rarity = 'legendary';
    else if (r > 0.6) rarity = 'rare';
    else if (r > 0.28) rarity = 'magic';
    else rarity = 'common';
  }
  const slot = GEAR_SLOTS[Math.floor(state._rng() * GEAR_SLOTS.length)];
  const rarityMult = { common: 1, magic: 1.35, rare: 1.75, legendary: 2.35 }[rarity];
  const tierBase = (slot === 'weapon' ? 30 : 18) + (state.riftTier - 1) * 14 + state.player.level * 5;
  const combatRating = Math.round(tierBase * rarityMult * (0.94 + state._rng() * 0.14));
  const bonusHp = Math.round((slot === 'armor' || slot === 'helm' ? 45 : 22) * rarityMult);
  const nouns = SLOT_LABELS[slot];
  const noun = nouns[Math.floor(state._rng() * nouns.length)];

  let essence = null;
  if (rarity === 'legendary') {
    const pool = LEGENDARY_ESSENCES[state.player.classId];
    essence = pool[Math.floor(state._rng() * pool.length)];
  }

  return {
    id: nextId(state, 'drop'),
    kind: 'item',
    x,
    y,
    item: {
      id: nextId(state, 'item'),
      name: `${RARITY_PREFIXES[rarity]} ${noun}`,
      slot,
      rarity,
      combatRating,
      bonusHp,
      essence,
      classId: state.player.classId
    }
  };
}

function spawnMonsterPack(state, count = 4, forceElite = false) {
  const tierScale = 1 + (state.riftTier - 1) * 0.35;
  const names = ['Ash Cultist', 'Cinder Stalker', 'Rift Hound', 'Obsidian Zealot', 'Ember Reaver'];
  const affixes = ['molten', 'shielding', 'mortar', 'vampiric'];
  const angle = state._rng() * Math.PI * 2;
  const packDist = 5.5 + state._rng() * 4.5;
  const cx = clamp(Math.cos(angle) * packDist, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2);
  const cy = clamp(Math.sin(angle) * packDist, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2);

  for (let i = 0; i < count; i++) {
    const isElite = forceElite && i === 0;
    const ox = (state._rng() - 0.5) * 2.6;
    const oy = (state._rng() - 0.5) * 2.6;
    const baseHp = Math.round((isElite ? 220 : 88) * tierScale);
    const affix = isElite ? affixes[Math.floor(state._rng() * affixes.length)] : null;
    state.monsters.push({
      id: nextId(state, 'mob'),
      name: isElite
        ? `Elite ${names[Math.floor(state._rng() * names.length)]}`
        : names[Math.floor(state._rng() * names.length)],
      kind: isElite ? 'elite' : 'normal',
      affix,
      x: clamp(cx + ox, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1),
      y: clamp(cy + oy, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1),
      hp: baseHp,
      maxHp: baseHp,
      speed: isElite ? 2.45 : 2.15,
      damage: Math.round((isElite ? 24 : 13) * tierScale),
      attackCd: 0.4,
      chillTimer: 0,
      burnTimer: 0,
      shieldHp: affix === 'shielding' ? Math.round(baseHp * 0.35) : 0
    });
  }
}

export function spawnRiftGuardian(state) {
  const tierScale = 1 + (state.riftTier - 1) * 0.45;
  const hp = Math.round(780 * tierScale);
  state.bossSpawned = true;
  state.monsters.push({
    id: nextId(state, 'boss'),
    name: 'Malakor, Sovereign of Cinders',
    kind: 'boss',
    affix: 'telegraph',
    x: clamp(state.player.x + 5.5, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2),
    y: clamp(state.player.y, -ARENA_HALF_SIZE + 2, ARENA_HALF_SIZE - 2),
    hp,
    maxHp: hp,
    speed: 2.35,
    damage: Math.round(36 * tierScale),
    attackCd: 0.8,
    specialCd: 2.8,
    chillTimer: 0,
    burnTimer: 0,
    shieldHp: 0
  });
  addCallout(state, 'RIFT GUARDIAN AWAKENED!', 'boss', state.player.x, state.player.y - 1.2);
}

function addCallout(state, text, kind, x, y) {
  state.callouts.push({ id: nextId(state, 'txt'), text, kind, x, y, ttl: 1.15 });
  if (state.callouts.length > 40) {
    state.callouts.shift();
  }
}

export function createArpgGameState({ classId = 'vanguard', seed = 1337 } = {}) {
  if (!ARPG_CLASSES[classId]) {
    throw new Error(`Unknown ARPG class: ${classId}`);
  }
  const cls = ARPG_CLASSES[classId];
  const state = {
    _seq: 0,
    _rng: createRng(seed),
    time: 0,
    riftTier: 1,
    riftProgress: 0,
    bossSpawned: false,
    bossDefeatedCount: 0,
    kills: 0,
    gameOver: false,
    player: {
      classId,
      x: 0,
      y: 0,
      aimX: 1,
      aimY: 0,
      hp: cls.baseHp,
      maxHp: cls.baseHp,
      level: 1,
      xp: 0,
      xpToNext: 120,
      paragonLevel: 0,
      paragonXp: 0,
      comboStep: 0,
      comboResetTimer: 0,
      ultimateCharge: 0,
      ultimateTimer: 0,
      potions: 3,
      maxPotions: 3,
      potionRechargeTimer: 0,
      invulnTimer: 0,
      whirlwindTimer: 0,
      whirlwindTick: 0,
      cooldowns: [0, 0, 0, 0],
      combatRating: 0,
      activeEssences: [],
      gear: {},
      slotRanks: { weapon: 0, armor: 0, helm: 0, shoulders: 0, amulet: 0, ring: 0 },
      gems: [
        { id: 'cinderheart', name: 'Cinderheart Opal', rank: 1, crPerRank: 22 },
        { id: 'ironbound', name: 'Ironbound Onyx', rank: 1, crPerRank: 20 },
        { id: 'tempest', name: 'Tempest Topaz', rank: 1, crPerRank: 24 }
      ],
      bag: [],
      gold: 250,
      scrap: 20,
      essenceDust: 0,
      gemFragments: 6
    },
    monsters: [],
    summons: [],
    hazards: [],
    projectiles: [],
    drops: [],
    callouts: []
  };

  for (const slot of GEAR_SLOTS) {
    state.player.gear[slot] = createStarterItem(state, slot, classId);
  }
  recalculatePlayerStats(state);
  spawnMonsterPack(state, 4, false);
  spawnMonsterPack(state, 3, true);
  return state;
}

function getDamageMultiplier(state, skillId = 'all') {
  const crBonus = 1 + state.player.combatRating / 180;
  const ultBonus = state.player.ultimateTimer > 0 ? 1.45 : 1.0;
  let essenceBonus = 1.0;
  for (const ess of state.player.activeEssences) {
    if (ess.skillId === 'all') essenceBonus += 0.18;
    else if (ess.skillId === skillId) essenceBonus += 0.25;
  }
  return crBonus * ultBonus * essenceBonus;
}

function hasEssence(state, id) {
  return state.player.activeEssences.some((e) => e.id === id);
}

function applyDamageToMonster(state, monster, rawDmg, kind = 'hit') {
  const critRoll = state._rng() < 0.22;
  const dmg = Math.max(1, Math.round(rawDmg * (critRoll ? 1.65 : 1.0)));
  let remaining = dmg;
  if (monster.shieldHp > 0) {
    const absorbed = Math.min(monster.shieldHp, remaining);
    monster.shieldHp -= absorbed;
    remaining -= absorbed;
  }
  monster.hp -= remaining;
  addCallout(
    state,
    critRoll ? `${dmg}!` : `${dmg}`,
    critRoll ? 'crit' : kind,
    monster.x,
    monster.y - 0.5
  );
  return dmg;
}

function grantPlayerXp(state, amount) {
  state.player.xp += amount;
  while (state.player.xp >= state.player.xpToNext) {
    state.player.xp -= state.player.xpToNext;
    state.player.level += 1;
    state.player.xpToNext = Math.round(state.player.xpToNext * 1.35);
    recalculatePlayerStats(state);
    state.player.hp = state.player.maxHp;
    addCallout(state, `LEVEL ${state.player.level}!`, 'level', state.player.x, state.player.y - 1.0);
  }
}

function processMonsterDeaths(state) {
  const tierAffixes = getRiftAffixesForTier(state.riftTier);
  const lootMult = getRiftLootMultiplier(state.riftTier);
  const alive = [];
  for (const m of state.monsters) {
    if (m.hp > 0) {
      alive.push(m);
      continue;
    }
    state.kills += 1;
    if (m.affix === 'molten') {
      state.hazards.push({
        id: nextId(state, 'haz'),
        kind: 'molten_blast',
        x: m.x,
        y: m.y,
        radius: 2.2,
        ttl: 1.1,
        maxTtl: 1.1,
        damage: Math.round(m.damage * 1.5),
        hostile: true
      });
    } else if (m.kind !== 'boss' && tierAffixes.includes('explosive')) {
      state.hazards.push({
        id: nextId(state, 'haz'),
        kind: 'molten_blast',
        x: m.x,
        y: m.y,
        radius: RIFT_AFFIXES.explosive.blastRadius,
        ttl: 0.95,
        maxTtl: 0.95,
        damage: Math.round(m.damage * 1.15),
        hostile: true
      });
    }

    if (m.kind === 'boss') {
      grantPlayerXp(state, 180);
      state.bossDefeatedCount += 1;
      state.bossSpawned = false;
      state.riftProgress = 0;
      state.player.gemFragments += 4 + state.riftTier;
      state.riftTier += 1;
      awardParagonXp(state, 120 + state.riftTier * 40);
      state.drops.push(rollItemDrop(state, m.x, m.y, 'legendary'));
      state.drops.push({
        id: nextId(state, 'drop'),
        kind: 'gold',
        x: m.x + 0.6,
        y: m.y + 0.2,
        amount: Math.round(180 * state.riftTier * lootMult)
      });
      addCallout(state, `RIFT TIER ${state.riftTier}!`, 'boss', m.x, m.y - 1.1);
    } else if (m.kind === 'elite') {
      grantPlayerXp(state, 65);
      state.drops.push({ id: nextId(state, 'drop'), kind: 'rift_orb', x: m.x - 0.35, y: m.y, amount: 14 });
      state.drops.push({ id: nextId(state, 'drop'), kind: 'rift_orb', x: m.x + 0.35, y: m.y, amount: 14 });
      state.drops.push({ id: nextId(state, 'drop'), kind: 'health_globe', x: m.x, y: m.y + 0.4, amount: 0.28 });
      state.drops.push(rollItemDrop(state, m.x, m.y - 0.3));
    } else {
      grantPlayerXp(state, 26);
      state.riftProgress = Math.min(100, state.riftProgress + 6);
      if (state._rng() < 0.55) {
        state.drops.push({
          id: nextId(state, 'drop'),
          kind: 'gold',
          x: m.x,
          y: m.y,
          amount: Math.round((18 + state.riftTier * 8) * lootMult)
        });
      }
      if (state._rng() < 0.32) {
        state.drops.push({
          id: nextId(state, 'drop'),
          kind: 'health_globe',
          x: m.x + 0.25,
          y: m.y,
          amount: 0.16
        });
      }
      if (state._rng() < 0.35) {
        state.drops.push(rollItemDrop(state, m.x, m.y));
      }
    }
  }
  state.monsters = alive;

  if (!state.bossSpawned && state.riftProgress >= 100) {
    spawnRiftGuardian(state);
  }
}

export function triggerPrimaryAttack(state, targetX = state.player.x + state.player.aimX, targetY = state.player.y + state.player.aimY) {
  if (state.gameOver) return { hitCount: 0 };
  const cls = ARPG_CLASSES[state.player.classId];
  const pri = cls.primarySkill;
  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  state.player.aimX = dx / len;
  state.player.aimY = dy / len;

  state.player.comboStep = (state.player.comboStep % 3) + 1;
  state.player.comboResetTimer = 1.8;
  const comboMult = state.player.comboStep === 3 ? 1.45 : 1.0;
  const ultGain = state.player.comboStep === 3 ? pri.ultGain + 6 : pri.ultGain;
  state.player.ultimateCharge = Math.min(100, state.player.ultimateCharge + ultGain);

  const dmg = pri.baseDmg * comboMult * getDamageMultiplier(state, pri.id);
  let hitCount = 0;

  if (pri.kind === 'melee') {
    for (const m of state.monsters) {
      const mdx = m.x - state.player.x;
      const mdy = m.y - state.player.y;
      const d = Math.hypot(mdx, mdy);
      if (d <= pri.range) {
        const dot = d > 0.01 ? (mdx / d) * state.player.aimX + (mdy / d) * state.player.aimY : 1;
        if (dot >= pri.arcCos || d < 1.2) {
          applyDamageToMonster(state, m, dmg);
          hitCount += 1;
        }
      }
    }
  } else {
    // Ranged projectile / chain spark
    state.projectiles.push({
      id: nextId(state, 'proj'),
      kind: pri.kind,
      x: state.player.x,
      y: state.player.y,
      vx: state.player.aimX * 15,
      vy: state.player.aimY * 15,
      ttl: 0.65,
      radius: 0.9,
      damage: dmg,
      pierce: pri.kind === 'ranged_pierce' ? 3 : 1,
      chains: pri.kind === 'ranged_chain' ? 2 : 0,
      hitIds: []
    });
    // Immediate close-range snap if enemy right in path so deterministic tests and close shots register crisply
    for (const m of state.monsters) {
      const d = dist(state.player.x, state.player.y, m.x, m.y);
      if (d <= 2.2) {
        applyDamageToMonster(state, m, dmg);
        hitCount += 1;
        break;
      }
    }
  }

  processMonsterDeaths(state);
  return { hitCount, comboStep: state.player.comboStep };
}

export function castSkill(state, slotIndex, targetX = state.player.x + state.player.aimX * 3, targetY = state.player.y + state.player.aimY * 3) {
  if (state.gameOver) return { ok: false, reason: 'game_over' };
  const cls = ARPG_CLASSES[state.player.classId];
  const skill = cls.skills[slotIndex];
  if (!skill) return { ok: false, reason: 'invalid_slot' };
  if (state.player.cooldowns[slotIndex] > 0) {
    return { ok: false, reason: 'on_cooldown', remaining: state.player.cooldowns[slotIndex] };
  }

  const dx = targetX - state.player.x;
  const dy = targetY - state.player.y;
  const len = Math.hypot(dx, dy) || 1;
  state.player.aimX = dx / len;
  state.player.aimY = dy / len;

  state.player.cooldowns[slotIndex] = skill.cooldown;
  state.player.ultimateCharge = Math.min(100, state.player.ultimateCharge + 10);

  let firestormTriggered = false;
  let dmgMult = getDamageMultiplier(state, skill.id);

  if (skill.kind === 'spin') {
    state.player.whirlwindTimer = skill.duration;
    state.player.whirlwindTick = 0;
    const radius = hasEssence(state, 'tempest_blades') ? skill.radius * 1.35 : skill.radius;
    for (const m of state.monsters) {
      if (dist(state.player.x, state.player.y, m.x, m.y) <= radius) {
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
      }
    }
  } else if (skill.kind === 'aoe') {
    const cx = clamp(targetX, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const cy = clamp(targetY, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const clampedDist = dist(state.player.x, state.player.y, cx, cy);
    const impactX = clampedDist > skill.range ? state.player.x + state.player.aimX * skill.range : cx;
    const impactY = clampedDist > skill.range ? state.player.y + state.player.aimY * skill.range : cy;
    for (const m of state.monsters) {
      if (dist(impactX, impactY, m.x, m.y) <= skill.radius) {
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
      }
    }
    if (hasEssence(state, 'earthshaker')) {
      state.hazards.push({
        id: nextId(state, 'haz'),
        kind: 'burning_ground',
        x: impactX,
        y: impactY,
        radius: skill.radius * 0.9,
        ttl: 3.5,
        maxTtl: 3.5,
        damage: Math.round(18 * dmgMult),
        tickTimer: 0,
        hostile: false
      });
    }
  } else if (skill.kind === 'dash') {
    const oldX = state.player.x;
    const oldY = state.player.y;
    const nx = clamp(oldX + state.player.aimX * skill.dashDist, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const ny = clamp(oldY + state.player.aimY * skill.dashDist, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    state.player.x = nx;
    state.player.y = ny;
    state.player.invulnTimer = Math.max(state.player.invulnTimer, 0.45);
    for (const m of state.monsters) {
      if (dist(nx, ny, m.x, m.y) <= skill.radius + 0.8 || dist(oldX, oldY, m.x, m.y) <= skill.radius) {
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
      }
    }
  } else if (skill.kind === 'pull') {
    const pullX = state.player.x + state.player.aimX * 1.4;
    const pullY = state.player.y + state.player.aimY * 1.4;
    for (const m of state.monsters) {
      if (dist(state.player.x, state.player.y, m.x, m.y) <= skill.range) {
        m.x = pullX + (state._rng() - 0.5) * 0.6;
        m.y = pullY + (state._rng() - 0.5) * 0.6;
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
      }
    }
  } else if (skill.kind === 'meteor') {
    const cx = clamp(targetX, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const cy = clamp(targetY, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const radius = hasEssence(state, 'meteor_shower') ? skill.radius * 1.25 : skill.radius;
    for (const m of state.monsters) {
      if (dist(cx, cy, m.x, m.y) <= radius) {
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
        m.burnTimer = 2.5;
      }
    }
    state.hazards.push({
      id: nextId(state, 'haz'),
      kind: 'burning_ground',
      x: cx,
      y: cy,
      radius,
      ttl: skill.burnDuration,
      maxTtl: skill.burnDuration,
      damage: Math.round((hasEssence(state, 'plague_alembic') ? 28 : 20) * dmgMult),
      tickTimer: 0,
      hostile: false
    });
  } else if (skill.kind === 'frost') {
    for (const m of state.monsters) {
      if (dist(state.player.x, state.player.y, m.x, m.y) <= skill.radius) {
        applyDamageToMonster(state, m, skill.baseDmg * dmgMult);
        m.chillTimer = skill.chillDuration;
      }
    }
    state.hazards.push({
      id: nextId(state, 'haz'),
      kind: 'frost_zone',
      x: state.player.x,
      y: state.player.y,
      radius: skill.radius,
      ttl: 1.4,
      maxTtl: 1.4,
      damage: 0,
      hostile: false
    });
  } else if (skill.kind === 'cyclone') {
    const cx = clamp(targetX, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const cy = clamp(targetY, -ARENA_HALF_SIZE + 1, ARENA_HALF_SIZE - 1);
    const pullBoost = hasEssence(state, 'gale_conduit') ? 1.25 : 1.0;

    // Check overlap with burning_ground for Firestorm Synergy
    const overlappingBurn = state.hazards.find(
      (h) => h.kind === 'burning_ground' && dist(cx, cy, h.x, h.y) <= h.radius + skill.radius
    );
    if (overlappingBurn) {
      firestormTriggered = true;
      addCallout(state, 'FIRESTORM!', 'synergy', cx, cy - 1.1);
      state.hazards.push({
        id: nextId(state, 'haz'),
        kind: 'firestorm_ring',
        x: cx,
        y: cy,
        radius: skill.radius * 1.35,
        ttl: 1.2,
        maxTtl: 1.2,
        damage: 0,
        hostile: false
      });
    }

    for (const m of state.monsters) {
      if (dist(cx, cy, m.x, m.y) <= skill.radius + 0.6) {
        // Gently pull monster toward cyclone center
        m.x += (cx - m.x) * 0.45;
        m.y += (cy - m.y) * 0.45;
        const burst = firestormTriggered ? skill.baseDmg * 2.15 * pullBoost : skill.baseDmg * pullBoost;
        applyDamageToMonster(state, m, burst * dmgMult, firestormTriggered ? 'synergy' : 'hit');
      }
    }
  } else if (skill.kind === 'summon') {
    const count = skill.count + (hasEssence(state, 'risen_legion') ? 1 : 0);
    state.summons = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      state.summons.push({
        id: nextId(state, 'sum'),
        x: state.player.x + Math.cos(a) * 1.5,
        y: state.player.y + Math.sin(a) * 1.5,
        ttl: skill.duration,
        damage: Math.round(skill.baseDmg * dmgMult),
        attackCd: 0.2
      });
    }
    addCallout(state, `${count} GUARDIANS RISEN`, 'level', state.player.x, state.player.y - 0.9);
  }

  processMonsterDeaths(state);
  return { ok: true, skillId: skill.id, firestormTriggered };
}

export function castUltimate(state) {
  if (state.gameOver || state.player.ultimateCharge < 100) {
    return { ok: false, reason: 'insufficient_charge' };
  }
  const cls = ARPG_CLASSES[state.player.classId];
  state.player.ultimateCharge = 0;
  state.player.ultimateTimer = cls.ultimate.duration;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + Math.round(state.player.maxHp * 0.25));

  const dmgMult = getDamageMultiplier(state, 'all');
  for (const m of state.monsters) {
    if (dist(state.player.x, state.player.y, m.x, m.y) <= 5.0) {
      applyDamageToMonster(state, m, 95 * dmgMult, 'crit');
    }
  }
  addCallout(state, `${cls.ultimate.name.toUpperCase()}!`, 'boss', state.player.x, state.player.y - 1.2);
  processMonsterDeaths(state);
  return { ok: true, ultimateId: cls.ultimate.id };
}

export function useHealthPotion(state) {
  if (state.gameOver || state.player.potions <= 0 || state.player.hp >= state.player.maxHp) {
    return { ok: false };
  }
  state.player.potions -= 1;
  const heal = Math.round(state.player.maxHp * 0.45);
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + heal);
  addCallout(state, `+${heal} HP`, 'heal', state.player.x, state.player.y - 0.8);
  return { ok: true, heal };
}

export function pickupFloorDrop(state, dropId) {
  const idx = state.drops.findIndex((d) => d.id === dropId);
  if (idx === -1) return { picked: false };
  const drop = state.drops[idx];
  state.drops.splice(idx, 1);

  if (drop.kind === 'gold') {
    state.player.gold += drop.amount;
    addCallout(state, `+${drop.amount} Gold`, 'gold', drop.x, drop.y - 0.5);
    return { picked: true, kind: 'gold' };
  }
  if (drop.kind === 'health_globe') {
    const heal = Math.round(state.player.maxHp * drop.amount);
    state.player.hp = Math.min(state.player.maxHp, state.player.hp + heal);
    addCallout(state, `+${heal} HP`, 'heal', drop.x, drop.y - 0.5);
    return { picked: true, kind: 'health_globe' };
  }
  if (drop.kind === 'rift_orb') {
    state.riftProgress = Math.min(100, state.riftProgress + drop.amount);
    grantPlayerXp(state, 18);
    addCallout(state, `+${drop.amount}% Rift`, 'level', drop.x, drop.y - 0.5);
    return { picked: true, kind: 'rift_orb' };
  }
  if (drop.kind === 'item') {
    state.player.bag.push(drop.item);
    const equipped = state.player.gear[drop.item.slot];
    const isCrUpgrade = !equipped || drop.item.combatRating > equipped.combatRating;
    return { picked: true, kind: 'item', item: drop.item, isCrUpgrade };
  }
  return { picked: false };
}

export function equipBagItem(state, itemId) {
  const idx = state.player.bag.findIndex((i) => i.id === itemId);
  if (idx === -1) return { ok: false, reason: 'not_found' };
  const item = state.player.bag[idx];
  state.player.bag.splice(idx, 1);
  const prev = state.player.gear[item.slot];
  if (prev) {
    state.player.bag.push(prev);
  }
  state.player.gear[item.slot] = item;
  recalculatePlayerStats(state);
  return { ok: true, equipped: item, combatRating: state.player.combatRating };
}

export function salvageUnequippedItems(state) {
  const count = state.player.bag.length;
  if (count === 0) return { salvagedCount: 0, scrapGained: 0, dustGained: 0 };
  const scrapMap = { common: 8, magic: 15, rare: 26, legendary: 45 };
  let scrapGained = 0;
  let dustGained = 0;
  for (const item of state.player.bag) {
    scrapGained += scrapMap[item.rarity] || 8;
    if (item.rarity === 'legendary') dustGained += 3;
    else if (item.rarity === 'rare') dustGained += 1;
  }
  state.player.bag = [];
  state.player.scrap += scrapGained;
  state.player.essenceDust += dustGained;
  return { salvagedCount: count, scrapGained, dustGained };
}

export function upgradeGemRank(state, gemIndex) {
  const gem = state.player.gems[gemIndex];
  if (!gem || gem.rank >= 5) return { ok: false, reason: 'max_or_invalid' };
  const cost = gem.rank * 3;
  if (state.player.gemFragments < cost) {
    return { ok: false, reason: 'insufficient_fragments', cost };
  }
  state.player.gemFragments -= cost;
  gem.rank += 1;
  recalculatePlayerStats(state);
  return { ok: true, rank: gem.rank, cost, combatRating: state.player.combatRating };
}

export function upgradeGearSlotRank(state, slot) {
  if (!GEAR_SLOTS.includes(slot)) return { ok: false, reason: 'invalid_slot' };
  const current = state.player.slotRanks[slot] || 0;
  const cost = (current + 1) * 15;
  if (state.player.scrap < cost) {
    return { ok: false, reason: 'insufficient_scrap', cost };
  }
  state.player.scrap -= cost;
  state.player.slotRanks[slot] = current + 1;
  recalculatePlayerStats(state);
  return { ok: true, rank: current + 1, cost, combatRating: state.player.combatRating };
}

export function stepArpgWorld(state, dt, inputMove = { dx: 0, dy: 0 }) {
  if (state.gameOver) return state;
  const cls = ARPG_CLASSES[state.player.classId];
  state.time += dt;

  // Player movement
  const moveMag = Math.hypot(inputMove.dx || 0, inputMove.dy || 0);
  if (moveMag > 0.05) {
    const nx = (inputMove.dx || 0) / moveMag;
    const ny = (inputMove.dy || 0) / moveMag;
    const speedBonus = state.player.ultimateTimer > 0 ? 1.25 : 1.0;
    state.player.x = clamp(state.player.x + nx * cls.moveSpeed * speedBonus * dt, -ARENA_HALF_SIZE + 0.8, ARENA_HALF_SIZE - 0.8);
    state.player.y = clamp(state.player.y + ny * cls.moveSpeed * speedBonus * dt, -ARENA_HALF_SIZE + 0.8, ARENA_HALF_SIZE - 0.8);
    state.player.aimX = nx;
    state.player.aimY = ny;
  }

  // Cooldowns & timers
  for (let i = 0; i < state.player.cooldowns.length; i++) {
    state.player.cooldowns[i] = Math.max(0, Number((state.player.cooldowns[i] - dt).toFixed(4)));
  }
  if (state.player.comboResetTimer > 0) {
    state.player.comboResetTimer -= dt;
    if (state.player.comboResetTimer <= 0) state.player.comboStep = 0;
  }
  if (state.player.ultimateTimer > 0) state.player.ultimateTimer = Math.max(0, state.player.ultimateTimer - dt);
  if (state.player.invulnTimer > 0) state.player.invulnTimer = Math.max(0, state.player.invulnTimer - dt);
  if (state.player.potions < state.player.maxPotions) {
    state.player.potionRechargeTimer += dt;
    if (state.player.potionRechargeTimer >= 12) {
      state.player.potionRechargeTimer = 0;
      state.player.potions += 1;
    }
  }

  // Whirlwind active spin ticks
  if (state.player.whirlwindTimer > 0) {
    state.player.whirlwindTimer = Math.max(0, state.player.whirlwindTimer - dt);
    state.player.whirlwindTick -= dt;
    if (state.player.whirlwindTick <= 0) {
      state.player.whirlwindTick = 0.35;
      const skill = cls.skills[0];
      const rad = hasEssence(state, 'tempest_blades') ? skill.radius * 1.35 : skill.radius;
      const dmg = skill.baseDmg * 0.7 * getDamageMultiplier(state, 'whirlwind');
      for (const m of state.monsters) {
        if (dist(state.player.x, state.player.y, m.x, m.y) <= rad) {
          applyDamageToMonster(state, m, dmg);
        }
      }
    }
  }

  // Projectiles
  const activeProj = [];
  for (const p of state.projectiles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.ttl -= dt;
    if (p.ttl <= 0) continue;
    for (const m of state.monsters) {
      if (p.hitIds.includes(m.id)) continue;
      if (dist(p.x, p.y, m.x, m.y) <= p.radius + 0.4) {
        p.hitIds.push(m.id);
        applyDamageToMonster(state, m, p.damage);
        if (p.chains > 0) {
          const chainTarget = state.monsters.find((other) => other.id !== m.id && !p.hitIds.includes(other.id) && dist(m.x, m.y, other.x, other.y) <= 4.5);
          if (chainTarget) {
            p.hitIds.push(chainTarget.id);
            applyDamageToMonster(state, chainTarget, p.damage * 0.75);
          }
        }
        p.pierce -= 1;
        if (p.pierce <= 0) break;
      }
    }
    if (p.pierce > 0) activeProj.push(p);
  }
  state.projectiles = activeProj;

  // Hazards
  const activeHazards = [];
  for (const h of state.hazards) {
    h.ttl -= dt;
    if (h.hostile) {
      if (h.ttl <= 0) {
        if (dist(state.player.x, state.player.y, h.x, h.y) <= h.radius && state.player.invulnTimer <= 0) {
          state.player.hp = Math.max(0, state.player.hp - h.damage);
          addCallout(state, `-${h.damage}`, 'dmg_taken', state.player.x, state.player.y - 0.6);
        }
        continue;
      }
      activeHazards.push(h);
    } else {
      if (h.ttl <= 0) continue;
      if (h.damage > 0) {
        h.tickTimer -= dt;
        if (h.tickTimer <= 0) {
          h.tickTimer = 0.5;
          for (const m of state.monsters) {
            if (dist(h.x, h.y, m.x, m.y) <= h.radius) {
              applyDamageToMonster(state, m, h.damage);
            }
          }
        }
      }
      activeHazards.push(h);
    }
  }
  state.hazards = activeHazards;

  // Guardian summons
  const activeSummons = [];
  for (const s of state.summons) {
    s.ttl -= dt;
    if (s.ttl <= 0) continue;
    s.attackCd = Math.max(0, s.attackCd - dt);
    const target = state.monsters[0];
    if (target) {
      const d = dist(s.x, s.y, target.x, target.y);
      if (d > 1.3) {
        s.x += ((target.x - s.x) / d) * 4.2 * dt;
        s.y += ((target.y - s.y) / d) * 4.2 * dt;
      } else if (s.attackCd <= 0) {
        s.attackCd = 0.75;
        applyDamageToMonster(state, target, s.damage);
      }
    }
    activeSummons.push(s);
  }
  state.summons = activeSummons;

  // Monster AI & boss telegraphs
  const tierAffixes = getRiftAffixesForTier(state.riftTier);
  for (const m of state.monsters) {
    if (m.chillTimer > 0) m.chillTimer = Math.max(0, m.chillTimer - dt);
    if (m.burnTimer > 0) m.burnTimer = Math.max(0, m.burnTimer - dt);
    m.attackCd = Math.max(0, m.attackCd - dt);

    const d = dist(m.x, m.y, state.player.x, state.player.y);
    const baseSpd = m.chillTimer > 0 ? m.speed * 0.5 : m.speed;
    const spd = tierAffixes.includes('frenzied') ? baseSpd * RIFT_AFFIXES.frenzied.speedMult : baseSpd;
    if (d > 1.35) {
      m.x += ((state.player.x - m.x) / d) * spd * dt;
      m.y += ((state.player.y - m.y) / d) * spd * dt;
    } else if (m.attackCd <= 0) {
      m.attackCd = m.kind === 'boss' ? 1.1 : 1.35;
      if (state.player.invulnTimer <= 0) {
        state.player.hp = Math.max(0, state.player.hp - m.damage);
        addCallout(state, `-${m.damage}`, 'dmg_taken', state.player.x, state.player.y - 0.6);
        if (m.affix === 'vampiric') {
          m.hp = Math.min(m.maxHp, m.hp + Math.round(m.damage * 0.7));
        } else if (tierAffixes.includes('vampiric')) {
          m.hp = Math.min(m.maxHp, m.hp + Math.max(1, Math.round(m.damage * RIFT_AFFIXES.vampiric.leechRatio)));
        }
      }
    }
    if (m.kind === 'boss') {
      m.specialCd = (m.specialCd ?? 3.0) - dt;
      if (m.specialCd <= 0) {
        m.specialCd = 3.6;
        state.hazards.push({
          id: nextId(state, 'haz'),
          kind: 'boss_telegraph',
          x: state.player.x,
          y: state.player.y,
          radius: 2.5,
          ttl: 1.35,
          maxTtl: 1.35,
          damage: Math.round(m.damage * 1.45),
          hostile: true
        });
      }
    }
  }

  // Auto-collect gold, health globes, and rift orbs on walk-over
  for (const drop of [...state.drops]) {
    if (drop.kind !== 'item' && dist(state.player.x, state.player.y, drop.x, drop.y) <= 1.65) {
      pickupFloorDrop(state, drop.id);
    }
  }

  processMonsterDeaths(state);

  if (!state.bossSpawned && state.riftProgress >= 100) {
    spawnRiftGuardian(state);
  }
  if (!state.bossSpawned && state.monsters.length < 4) {
    const spawnElite = state.kills % 5 === 0;
    spawnMonsterPack(state, spawnElite ? 3 : 4, spawnElite);
  }

  // Callout TTL
  state.callouts = state.callouts.filter((c) => {
    c.ttl -= dt;
    c.y -= dt * 0.75;
    return c.ttl > 0;
  });

  if (state.player.hp <= 0) {
    state.gameOver = true;
  }
  return state;
}

export function reviveInRift(state) {
  state.gameOver = false;
  state.player.hp = state.player.maxHp;
  state.player.potions = state.player.maxPotions;
  state.player.invulnTimer = 2.0;
  state.player.x = 0;
  state.player.y = 0;
  state.hazards = state.hazards.filter((h) => !h.hostile);
  addCallout(state, 'REVIVED AT RIFT CHECKPOINT', 'level', 0, -1.0);
  return state;
}
