import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BLOKEMON_SPECIES,
  ORB_TYPES,
  BERRY_TYPES,
  createBlokemonsState,
  stepBlokemonsMap,
  spinSupplyBeacon,
  startWildEncounter,
  useEncounterBerry,
  selectEncounterOrb,
  throwEncounterOrb,
  stepEncounter,
  powerUpCreature,
  evolveCreature,
  incubateEgg,
  selectActiveChampion,
  startRaidBattle,
  stepRaidBattle,
  raidQuickAttack,
  raidChargeAttack,
  raidDodge,
  getTrainerLevelInfo,
  WEATHER_TYPES,
  cycleWeather,
  transferCreature,
  claimQuestReward,
  getCreatureSprite,
  getTypeMultiplier,
  LEAGUE_RIVALS,
  startLeagueBattle,
  leagueQuickAttack,
  leagueChargeAttack,
  leagueToggleShield,
  leagueSwitchSlot,
  claimDailyCheckin,
  DISTRICT_BIOMES,
  getDistrictAt
} from '../src/blokemons-engine.mjs';
import {
  serializeBlokemonsSave,
  hydrateBlokemonsSave,
  parseBlokemonsSaveImport
} from '../src/save-storage.mjs';

const FORBIDDEN_IP_RE = /(pokemon|pokéball|pokeball|pikachu|bulbasaur|charmander|squirtle|niantic|nintendo|diddle|diddymon|didmon)/i;

test('Blokemons roster uses strictly clean-room original names and zero forbidden IP strings', () => {
  const ids = Object.keys(BLOKEMON_SPECIES);
  assert.ok(ids.length >= 5, 'Should define at least 5 base Blokemon species');
  for (const [id, spec] of Object.entries(BLOKEMON_SPECIES)) {
    assert.equal(FORBIDDEN_IP_RE.test(id), false, `Forbidden token in id: ${id}`);
    assert.equal(FORBIDDEN_IP_RE.test(spec.name), false, `Forbidden token in name: ${spec.name}`);
    assert.equal(FORBIDDEN_IP_RE.test(spec.evolvedName || ''), false, `Forbidden token in evolvedName: ${spec.evolvedName}`);
    assert.equal(FORBIDDEN_IP_RE.test(spec.element), false, `Forbidden token in element: ${spec.element}`);
  }
  assert.equal(BLOKEMON_SPECIES.voltbox.name, 'Voltbox');
  assert.equal(BLOKEMON_SPECIES.mossbrick.name, 'Mossbrick');
  assert.equal(BLOKEMON_SPECIES.hydromutt.name, 'Hydromutt');
  assert.equal(BLOKEMON_SPECIES.kilnowl.name, 'Kilnowl');
  assert.equal(BLOKEMON_SPECIES.ironcrane.name, 'Ironcrane');
  assert.ok(ORB_TYPES.basic && ORB_TYPES.ultra && ORB_TYPES.apex);
  assert.ok(BERRY_TYPES.sweet && BERRY_TYPES.gold);
});

test('Analog roaming accumulates walk distance, hatches active Egg, and spawns nearby wild Blokemons & Beacons', () => {
  const state = createBlokemonsState({ seed: 42 });
  assert.equal(state.trainer.x, 0);
  assert.equal(state.trainer.y, 0);
  assert.ok(state.beacons.length >= 4, 'Should spawn initial Supply Beacons');
  assert.ok(state.wildSpawns.length >= 3, 'Should spawn initial wild Blokemons');
  assert.ok(state.eggs.length >= 1, 'Should start with a starter Egg');

  // Incubate first egg and set short threshold for deterministic hatch test
  const eggId = state.eggs[0].id;
  assert.equal(incubateEgg(state, eggId).ok, true);
  state.eggs[0].targetMeters = 60;
  const beforeCount = state.roster.length;
  const beforeFlux = state.meta.flux;

  for (let i = 0; i < 60; i++) {
    stepBlokemonsMap(state, 1 / 60, { dx: 1, dy: 0 });
  }

  assert.ok(state.trainer.x > 0, 'Trainer should move right');
  assert.ok(state.meta.distanceMeters >= 60, `Expected >=60m walked, got ${state.meta.distanceMeters}`);
  assert.equal(state.roster.length, beforeCount + 1, 'Egg should hatch into a new Blokemon');
  assert.ok(state.meta.flux > beforeFlux, 'Hatching should grant bonus Flux');
  assert.ok(state.lastEvent && state.lastEvent.type === 'egg_hatch', 'Should record egg hatch event');

  // Releasing stick keeps trainer crisp with zero drift
  const stopX = state.trainer.x;
  stepBlokemonsMap(state, 1 / 60, { dx: 0, dy: 0 });
  assert.equal(state.trainer.x, stopX, 'Trainer stops immediately when input is zero');
});

test('Supply Beacon spin drops items and enforces cooldown until reset', () => {
  const state = createBlokemonsState({ seed: 7 });
  const beacon = state.beacons[0];
  state.trainer.x = beacon.x;
  state.trainer.y = beacon.y;

  const orbBefore = state.meta.orbs.basic;
  const spin1 = spinSupplyBeacon(state, beacon.id);
  assert.equal(spin1.ok, true);
  assert.ok(state.meta.orbs.basic >= orbBefore, 'Beacon should grant Orbs');
  assert.ok(beacon.cooldownSec > 0, 'Beacon should enter cooldown');

  const spin2 = spinSupplyBeacon(state, beacon.id);
  assert.equal(spin2.ok, false, 'Cannot double-spin beacon during cooldown');

  stepBlokemonsMap(state, 30, { dx: 0, dy: 0 });
  assert.equal(beacon.cooldownSec, 0, 'Beacon cooldown expires after roaming time');
});

test('Encounter throw evaluates curveball + shrinking ring + berry bonus, awards Flux/Shards, and catches reliably with high modifiers', () => {
  const state = createBlokemonsState({ seed: 101 });
  state.meta.orbs.apex = 5;
  state.meta.berries.gold = 3;
  state.meta.berries.sweet = 3;

  const spawn = state.wildSpawns[0];
  state.trainer.x = spawn.x;
  state.trainer.y = spawn.y;

  const started = startWildEncounter(state, spawn.id);
  assert.equal(started.ok, true);
  assert.ok(state.encounter, 'Encounter should be active');

  assert.equal(selectEncounterOrb(state, 'apex').ok, true);
  assert.equal(useEncounterBerry(state, 'sweet').ok, true);
  assert.equal(state.encounter.activeBerry, 'sweet');

  // Force ring to Excellent zone (<0.35) and guaranteed RNG roll
  state.encounter.ringScale = 0.22;
  state._rng = () => 0.05;

  const thrown = throwEncounterOrb(state, { power: 0.9, aimError: 0.02, curveScore: 0.92 });
  assert.equal(thrown.ok, true);
  assert.equal(thrown.ringBonus, 'EXCELLENT');
  assert.equal(thrown.isCurveball, true);
  assert.equal(thrown.willCatch, true);

  const rosterBefore = state.roster.length;
  const speciesId = state.encounter.speciesId;
  const shardsBefore = state.meta.shards[speciesId] || 0;

  // Step through wobble/catch animation
  for (let i = 0; i < 180; i++) {
    stepEncounter(state, 1 / 60);
    if (!state.encounter || state.encounter.phase === 'caught') break;
  }

  assert.equal(state.roster.length, rosterBefore + 1, 'Caught Blokemon added to roster');
  assert.ok((state.meta.shards[speciesId] || 0) > shardsBefore, 'Catching awards species Core Shards');
  assert.ok(state.meta.xp > 0, 'Catching awards Trainer XP');
  assert.ok(getTrainerLevelInfo(state.meta.xp).level >= 1);
});

test('Dual-currency Power Up and Evolve spend Flux + Core Shards and increase CP', () => {
  const state = createBlokemonsState({ seed: 9 });
  const c = state.roster[0];
  const oldCp = c.cp;
  state.meta.flux = 5000;
  state.meta.shards[c.speciesId] = 40;

  const pRes = powerUpCreature(state, c.uid);
  assert.equal(pRes.ok, true);
  assert.ok(c.cp > oldCp, 'Power Up raises CP');
  assert.ok(state.meta.flux < 5000, 'Power Up spends Flux');

  const preEvoCp = c.cp;
  const eRes = evolveCreature(state, c.uid);
  assert.equal(eRes.ok, true);
  assert.equal(c.evolved, true);
  assert.ok(c.cp > preEvoCp + 150, 'Evolution grants major CP jump');

  const eAgain = evolveCreature(state, c.uid);
  assert.equal(eAgain.ok, false, 'Cannot evolve twice');
});

test('Raid Tower Ironcrane battle supports quick attack, charge special, telegraph dodge, and victory rewards', () => {
  const state = createBlokemonsState({ seed: 55 });
  const champ = state.roster[0];
  champ.level = 12;
  champ.cp = 1450;
  champ.maxHp = 260;
  selectActiveChampion(state, champ.uid);

  const started = startRaidBattle(state);
  assert.equal(started.ok, true);
  assert.equal(state.raid.bossSpeciesId, 'ironcrane');

  // Force boss telegraph and verify dodge mitigation
  state.raid.telegraphTimer = 0.6;
  const hpBeforeDodge = state.raid.playerHp;
  assert.equal(raidDodge(state).ok, true);
  stepRaidBattle(state, 0.7);
  assert.ok(state.raid.playerHp >= hpBeforeDodge - 20, 'Dodging mitigates boss slam');

  // Build charge and defeat boss
  const bossBefore = state.raid.bossHp;
  for (let i = 0; i < 6; i++) raidQuickAttack(state);
  assert.ok(state.raid.bossHp < bossBefore, 'Quick strikes damage Ironcrane');
  assert.ok(state.raid.charge > 0, 'Quick strikes build Overcharge');
  state.raid.charge = 100;
  assert.equal(raidChargeAttack(state).ok, true);

  // Finish off boss
  state.raid.bossHp = 5;
  raidQuickAttack(state);
  assert.equal(state.raid.status, 'victory');
  assert.ok((state.meta.shards.ironcrane || 0) >= 6, 'Defeating Ironcrane awards Ironcrane shards');
});

test('Blokemons save serialization round-trips roster, eggs, currencies, and rejects corrupt imports safely', () => {
  const state = createBlokemonsState({ seed: 77 });
  state.meta.flux = 2450;
  state.meta.xp = 980;
  state.meta.distanceMeters = 412;
  state.meta.orbs.ultra = 11;
  state.meta.shards.voltbox = 22;
  state.meta.raidTier = 3;
  state.meta.caughtCount = 9;

  const json = serializeBlokemonsSave(state);
  const restored = hydrateBlokemonsSave(json);
  assert.equal(restored.meta.flux, 2450);
  assert.equal(restored.meta.xp, 980);
  assert.equal(restored.meta.orbs.ultra, 11);
  assert.equal(restored.meta.shards.voltbox, 22);
  assert.equal(restored.meta.raidTier, 3);
  assert.equal(restored.meta.caughtCount, 9);
  assert.equal(restored.roster.length, state.roster.length);

  const okImport = parseBlokemonsSaveImport(json);
  assert.equal(okImport.ok, true);
  assert.equal(okImport.meta.flux, 2450);

  for (const bad of ['', '   ', '{broken', '[]', '123', '{}', '{"version":9,"blokemons":{"meta":{"flux":100}}}', '{"version":1,"blokemons":{"meta":{"flux":-5}}}']) {
    const res = parseBlokemonsSaveImport(bad);
    assert.equal(res.ok, false, `Expected strict rejection for: ${bad}`);
    assert.equal(typeof res.error, 'string');
  }
});

test('v1.6.0 adds 3 new illustrated species (8 total) with clean-room names', () => {
  assert.equal(Object.keys(BLOKEMON_SPECIES).length, 8);
  assert.equal(BLOKEMON_SPECIES.signalfin.name, 'Signalfin');
  assert.equal(BLOKEMON_SPECIES.signalfin.evolvedName, 'Beacondrift');
  assert.equal(BLOKEMON_SPECIES.pigeonbolt.name, 'Pigeonbolt');
  assert.equal(BLOKEMON_SPECIES.pigeonbolt.evolvedName, 'Stormwing');
  assert.equal(BLOKEMON_SPECIES.subwaymole.name, 'Subwaymole');
  assert.equal(BLOKEMON_SPECIES.subwaymole.evolvedName, 'Tunnelbore');
  for (const id of ['signalfin', 'pigeonbolt', 'subwaymole']) {
    assert.equal(FORBIDDEN_IP_RE.test(BLOKEMON_SPECIES[id].name), false);
    assert.equal(FORBIDDEN_IP_RE.test(BLOKEMON_SPECIES[id].evolvedName), false);
  }
});

test('Weather cycle rotates deterministically and grants boosted elements', () => {
  const state = createBlokemonsState({ seed: 12 });
  assert.ok(WEATHER_TYPES[state.weather.id], 'Initial weather must be valid');
  const startId = state.weather.id;
  const next = cycleWeather(state);
  assert.notEqual(next.id, startId, 'Weather should rotate to a new condition');
  assert.ok(Array.isArray(next.boostedElements) && next.boostedElements.length >= 1);
});

test('Buddy walk earns Core Shards after 180m walked and tracks trail smoothly', () => {
  const state = createBlokemonsState({ seed: 88 });
  const champ = state.roster.find((c) => c.uid === state.activeCreatureUid);
  const shardsBefore = state.meta.shards[champ.speciesId] || 0;
  state.meta.buddyMeters = 150;
  for (let i = 0; i < 60; i++) {
    stepBlokemonsMap(state, 1 / 60, { dx: 1, dy: 0 });
  }
  assert.ok((state.meta.shards[champ.speciesId] || 0) >= shardsBefore + 1, 'Walking buddy should award a Core Shard');
  assert.ok(state.buddy.x !== 0 || state.buddy.y !== 0, 'Buddy position should trail trainer');
});

test('Transferring a duplicate grants Flux + Core Shards and protects the last remaining Blokemon', () => {
  const state = createBlokemonsState({ seed: 31 });
  assert.equal(transferCreature(state, state.roster[0].uid).ok, false, 'Cannot transfer final Blokemon');

  // Catch a second creature by hatching starter egg quickly
  state.eggs[0].targetMeters = 1;
  stepBlokemonsMap(state, 0.2, { dx: 1, dy: 0 });
  assert.ok(state.roster.length >= 2);

  const victim = state.roster[1];
  const sp = victim.speciesId;
  const fluxBefore = state.meta.flux;
  const shardsBefore = state.meta.shards[sp] || 0;
  const res = transferCreature(state, victim.uid);
  assert.equal(res.ok, true);
  assert.equal(state.meta.flux, fluxBefore + 50);
  assert.equal(state.meta.shards[sp], shardsBefore + 3);
});

test('Field Research Quests track progress, award rewards on claim, and migrate v1.5.0 saves cleanly', () => {
  const state = createBlokemonsState({ seed: 64 });
  assert.equal(state.meta.quests.length, 3, 'Should initialize 3 field contracts');

  const q = state.meta.quests[0];
  q.progress = q.target;
  const fluxBefore = state.meta.flux;
  const claim = claimQuestReward(state, q.id);
  assert.equal(claim.ok, true);
  assert.ok(state.meta.flux > fluxBefore || state.meta.orbs.apex > 2 || state.meta.berries.gold > 2);

  // Shiny / Gilded creature persistence & v1.5.0 backward compat
  state.roster[0].shiny = true;
  state.meta.dexGilded = { voltbox: 1 };
  const json = serializeBlokemonsSave(state);
  const restored = hydrateBlokemonsSave(json);
  assert.equal(restored.roster[0].shiny, true);
  assert.equal(restored.meta.dexGilded.voltbox, 1);

  // Legacy v1.5.0 payload missing shiny/quests/buddyMeters hydrates cleanly
  const legacy = JSON.stringify({
    version: 1,
    blokemons: {
      meta: { xp: 100, flux: 777, distanceMeters: 50, caughtCount: 1, beaconsSpun: 1, raidsWon: 0, raidTier: 1, orbs: { basic: 10, ultra: 2, apex: 0 }, berries: { sweet: 1, gold: 0 }, shards: { voltbox: 5 }, dexSeen: { voltbox: 1 }, dexCaught: { voltbox: 1 } },
      roster: [{ uid: 'old_1', speciesId: 'voltbox', level: 2, iv: 10, evolved: false }],
      eggs: []
    }
  });
  const migrated = hydrateBlokemonsSave(legacy);
  assert.equal(migrated.meta.flux, 777);
  assert.equal(migrated.roster[0].shiny, false);
  assert.equal(migrated.meta.shards.signalfin, 0);
  assert.equal(migrated.meta.buddyMeters, 0);
});

test('v1.7.0 evolved forms resolve distinct sprites for Arcvault, Bastionmoss, Furnaceowl, and Titanframe', () => {
  assert.equal(getCreatureSprite({ speciesId: 'voltbox', evolved: false }), 'voltbox.png');
  assert.equal(getCreatureSprite({ speciesId: 'voltbox', evolved: true }), 'arcvault.png');
  assert.equal(getCreatureSprite({ speciesId: 'mossbrick', evolved: true }), 'bastionmoss.png');
  assert.equal(getCreatureSprite({ speciesId: 'kilnowl', evolved: true }), 'furnaceowl.png');
  assert.equal(getCreatureSprite({ speciesId: 'ironcrane', evolved: true }), 'titanframe.png');
  // Non-bespoke evolutions fall back cleanly to base sprite
  assert.equal(getCreatureSprite({ speciesId: 'signalfin', evolved: true }), 'signalfin.png');
});

test('Element effectiveness matrix boosts counter matchups and resists weak matchups', () => {
  assert.equal(getTypeMultiplier('Spark', 'Hydro'), 1.35);
  assert.equal(getTypeMultiplier('Ember', 'Steel'), 1.35);
  assert.equal(getTypeMultiplier('Hydro', 'Ember'), 1.35);
  assert.equal(getTypeMultiplier('Ember', 'Hydro'), 0.75);
  assert.equal(getTypeMultiplier('Spark', 'Spark'), 1.0);
});

test('3v3 Street League supports shields, switching, super-effective strikes, and rival victory rewards', () => {
  const state = createBlokemonsState({ seed: 99 });
  assert.ok(LEAGUE_RIVALS.length >= 4);
  // Ensure 3 creatures on player roster for 3v3 test
  state.roster.push({ uid: 'p2', speciesId: 'kilnowl', level: 8, iv: 12, evolved: true, shiny: false, cp: 1200, maxHp: 210, atk: 42 });
  state.roster.push({ uid: 'p3', speciesId: 'mossbrick', level: 7, iv: 11, evolved: false, shiny: false, cp: 750, maxHp: 180, atk: 24 });

  const start = startLeagueBattle(state, 0);
  assert.equal(start.ok, true);
  assert.equal(state.league.playerTeam.length, 3);
  assert.equal(state.league.rivalTeam.length, 3);
  assert.equal(state.league.playerShields, 2);

  assert.equal(leagueToggleShield(state).ok, true);
  assert.equal(state.league.shieldArmed, true);

  assert.equal(leagueSwitchSlot(state, 1).ok, true);
  assert.equal(state.league.playerActiveIdx, 1);

  const rHp0 = state.league.rivalTeam[0].hp;
  assert.equal(leagueQuickAttack(state).ok, true);
  assert.ok(state.league.rivalTeam[0].hp < rHp0);

  // Sweep rival team via Overcharge
  for (let i = 0; i < 3; i++) {
    state.league.rivalActiveIdx = i;
    state.league.rivalTeam[i].hp = 10;
    state.league.playerCharge = 100;
    leagueChargeAttack(state);
  }
  assert.equal(state.league.status, 'victory');
  assert.ok(state.meta.leagueTrophies >= 1);
});

test('Daily street check-in claims streak bonus once per date and rejects duplicate same-day claim', () => {
  const state = createBlokemonsState({ seed: 19 });
  const flux0 = state.meta.flux;
  const r1 = claimDailyCheckin(state, '2026-12-18');
  assert.equal(r1.ok, true);
  assert.equal(state.meta.dailyStreak, 1);
  assert.ok(state.meta.flux > flux0);

  const rDup = claimDailyCheckin(state, '2026-12-18');
  assert.equal(rDup.ok, false);

  const rNext = claimDailyCheckin(state, '2026-12-19');
  assert.equal(rNext.ok, true);
  assert.equal(state.meta.dailyStreak, 2);
});

test('v1.8.0 resolves Turbomutt bespoke sprite, tracks dexEvolved, maps 4 District Biomes, and awards catchStreak bonus', () => {
  assert.equal(getCreatureSprite({ speciesId: 'hydromutt', evolved: true }), 'turbomutt.png');

  assert.equal(Object.keys(DISTRICT_BIOMES).length, 4);
  assert.equal(getDistrictAt(0, 0).id, 'plaza');
  assert.equal(getDistrictAt(6, 0).id, 'canal');
  assert.equal(getDistrictAt(0, 7).id, 'foundry');
  assert.equal(getDistrictAt(-7, 0).id, 'skyline');

  const state = createBlokemonsState({ seed: 123 });
  // Evolve starter Voltbox -> verify dexEvolved updates & persists
  state.meta.shards.voltbox = 20;
  assert.equal(evolveCreature(state, state.roster[0].uid).ok, true);
  assert.equal(state.meta.dexEvolved.voltbox, 1);

  const saved = serializeBlokemonsSave(state);
  const loaded = hydrateBlokemonsSave(saved);
  assert.equal(loaded.meta.dexEvolved.voltbox, 1);

  // Catch streak increments on catch and boosts Flux
  state.encounter = {
    sourceSpawnId: null,
    isRaidBonus: false,
    speciesId: 'voltbox',
    level: 2,
    iv: 10,
    cp: 360,
    shiny: false,
    weatherBoosted: false,
    selectedOrb: 'basic',
    activeBerry: null,
    phase: 'wobble',
    ringScale: 0.5,
    bobPhase: 0,
    throwTimer: 0.6,
    wobbleCount: 2,
    wobbleTarget: 3,
    willCatch: true,
    isCurveball: false,
    ringBonus: 'GREAT',
    reward: null
  };
  state.meta.catchStreak = 3;
  stepEncounter(state, 0.05);
  assert.equal(state.meta.catchStreak, 4);
  assert.ok(state.encounter.reward.fluxGain > 124, 'Catch streak should boost Flux reward');
});




const HOSTILE = '"><img src=x onerror=alert(1)>';

function importHostileSave(mutate) {
  const save = {
    version: 1,
    blokemons: {
      meta: {
        flux: 100,
        quests: [{ id: 'quest_7', kind: 'catch', label: 'Catch 3 Blokemons', target: 3, rewardOrbs: { ultra: 2 }, rewardBerries: { sweet: 1 } }]
      },
      roster: [{ uid: 'blk_4', speciesId: 'voltbox' }],
      eggs: [{ id: 'egg_9', tier: 'gold' }]
    }
  };
  mutate(save.blokemons);
  return parseBlokemonsSaveImport(JSON.stringify(save));
}

test('save import keeps legitimate ids, labels and rewards', () => {
  const res = importHostileSave(() => {});
  assert.equal(res.roster[0].uid, 'blk_4');
  assert.equal(res.eggs[0].id, 'egg_9');
  assert.equal(res.meta.quests[0].id, 'quest_7');
  assert.equal(res.meta.quests[0].label, 'Catch 3 Blokemons');
  assert.deepEqual(res.meta.quests[0].rewardOrbs, { ultra: 2 });
  assert.deepEqual(res.meta.quests[0].rewardBerries, { sweet: 1 });
});

test('save import replaces a creature uid that could break out of HTML', () => {
  const res = importHostileSave((s) => { s.roster[0].uid = HOSTILE; });
  assert.equal(res.roster[0].uid, 'blk_restored_0');
});

test('save import drops eggs and quests whose ids could break out of HTML', () => {
  const res = importHostileSave((s) => { s.eggs[0].id = HOSTILE; s.meta.quests[0].id = HOSTILE; });
  assert.equal(res.eggs.length, 0);
  assert.equal(res.meta.quests.length, 0);
});

test('save import strips markup characters from quest labels', () => {
  const res = importHostileSave((s) => { s.meta.quests[0].label = HOSTILE; });
  assert.doesNotMatch(res.meta.quests[0].label, /[<>"'&]/);
});

test('save import keeps only known, numeric quest rewards', () => {
  const res = importHostileSave((s) => {
    s.meta.quests[0].rewardOrbs = { ultra: HOSTILE, [HOSTILE]: 1, apex: 2 };
    s.meta.quests[0].rewardBerries = { [HOSTILE]: 3, gold: '4' };
  });
  assert.deepEqual(res.meta.quests[0].rewardOrbs, { apex: 2 });
  assert.deepEqual(res.meta.quests[0].rewardBerries, { gold: 4 });
});
