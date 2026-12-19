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
  getTrainerLevelInfo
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
