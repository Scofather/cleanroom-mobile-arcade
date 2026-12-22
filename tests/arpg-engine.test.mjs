import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ARPG_CLASSES,
  GEAR_SLOTS,
  RIFT_AFFIXES,
  getRiftAffixesForTier,
  getRiftLootMultiplier,
  awardParagonXp,
  createArpgGameState,
  triggerPrimaryAttack,
  castSkill,
  castUltimate,
  useHealthPotion,
  stepArpgWorld,
  pickupFloorDrop,
  equipBagItem,
  salvageUnequippedItems,
  upgradeGemRank,
  upgradeGearSlotRank,
  reviveInRift
} from '../src/arpg-engine.mjs';

test('supports 3 distinct classes with 6 gear slots and 3 socketed gems', () => {
  assert.deepEqual(Object.keys(ARPG_CLASSES), ['vanguard', 'arcanist', 'gravewarden']);
  assert.deepEqual(GEAR_SLOTS, ['weapon', 'armor', 'helm', 'shoulders', 'amulet', 'ring']);

  const vanguard = createArpgGameState({ classId: 'vanguard', seed: 101 });
  const arcanist = createArpgGameState({ classId: 'arcanist', seed: 101 });
  const gravewarden = createArpgGameState({ classId: 'gravewarden', seed: 101 });

  assert.equal(vanguard.player.gems.length, 3);
  assert.equal(vanguard.player.maxHp > arcanist.player.maxHp, true);
  assert.equal(gravewarden.player.combatRating > 0, true);
  assert.equal(vanguard.monsters.length >= 3, true);
});

test('primary attack advances 3-hit combo, deals CR-scaled damage, charges ultimate, and skill cooldowns gate repeat casts', () => {
  const state = createArpgGameState({ classId: 'vanguard', seed: 42 });
  // Place a monster right in melee range
  const target = state.monsters[0];
  target.x = 1.2;
  target.y = 0;
  const startHp = target.hp;

  const hit1 = triggerPrimaryAttack(state, 1, 0);
  assert.equal(hit1.hitCount >= 1, true);
  assert.equal(target.hp < startHp, true);
  assert.equal(state.player.comboStep, 1);
  assert.equal(state.player.ultimateCharge > 0, true);

  triggerPrimaryAttack(state, 1, 0);
  assert.equal(state.player.comboStep, 2);
  triggerPrimaryAttack(state, 1, 0);
  assert.equal(state.player.comboStep, 3);

  // Ultimate cannot fire before 100 charge
  const earlyUlt = castUltimate(state);
  assert.equal(earlyUlt.ok, false);

  state.player.ultimateCharge = 100;
  const okUlt = castUltimate(state);
  assert.equal(okUlt.ok, true);
  assert.equal(state.player.ultimateCharge, 0);
  assert.equal(state.player.ultimateTimer > 0, true);

  // Skill cooldown enforcement
  const cast1 = castSkill(state, 1, 1.2, 0); // Judgment Slam
  assert.equal(cast1.ok, true);
  assert.equal(state.player.cooldowns[1] > 0, true);

  const cast2 = castSkill(state, 1, 1.2, 0);
  assert.equal(cast2.ok, false);

  // Advance world past cooldown
  for (let i = 0; i < 65; i++) {
    stepArpgWorld(state, 0.1);
  }
  assert.equal(state.player.cooldowns[1], 0);
});

test('Arcanist Molten Meteor + Cyclone Wind overlap triggers Firestorm synergy burst and callout', () => {
  const state = createArpgGameState({ classId: 'arcanist', seed: 77 });
  const target = {
    id: 'm-target',
    name: 'Ash Cultist',
    kind: 'normal',
    affix: null,
    x: 3.0,
    y: 0,
    hp: 500,
    maxHp: 500,
    speed: 2.0,
    damage: 12,
    attackCd: 0,
    chillTimer: 0,
    burnTimer: 0,
    shieldHp: 0
  };
  state.monsters = [target];

  // Cast Molten Meteor (slot 0) at (3.0, 0) to create burning_ground hazard
  const meteorRes = castSkill(state, 0, 3.0, 0);
  assert.equal(meteorRes.ok, true);
  assert.equal(state.hazards.some((h) => h.kind === 'burning_ground'), true);

  const hpAfterMeteor = target.hp;
  // Cast Cyclone Wind (slot 3) at (3.0, 0) overlapping burning_ground
  const cycloneRes = castSkill(state, 3, 3.0, 0);
  assert.equal(cycloneRes.ok, true);
  assert.equal(cycloneRes.firestormTriggered, true);
  assert.equal(target.hp < hpAfterMeteor - 30, true);
  assert.equal(
    state.callouts.some((c) => c.text.includes('FIRESTORM')),
    true
  );
});

test('Elder Rift reaches 100% to spawn Rift Guardian Boss and defeating Boss increments riftTier with Legendary drop', () => {
  const state = createArpgGameState({ classId: 'vanguard', seed: 55 });
  state.riftProgress = 92;
  state.monsters = [
    {
      id: 'm-elite',
      name: 'Cinder Brute',
      kind: 'elite',
      affix: 'molten',
      x: 1.0,
      y: 0,
      hp: 20,
      maxHp: 220,
      speed: 2.0,
      damage: 15,
      attackCd: 0,
      chillTimer: 0,
      burnTimer: 0,
      shieldHp: 0
    }
  ];

  // Kill the elite and collect dropped rift orbs
  triggerPrimaryAttack(state, 1, 0);
  stepArpgWorld(state, 0.05);

  // Move player onto orbs / pick them up
  for (const drop of [...state.drops]) {
    if (drop.kind === 'rift_orb') {
      pickupFloorDrop(state, drop.id);
    }
  }
  stepArpgWorld(state, 0.05);

  assert.equal(state.riftProgress >= 100 || state.bossSpawned, true);
  assert.equal(state.bossSpawned, true);
  const boss = state.monsters.find((m) => m.kind === 'boss');
  assert.ok(boss);

  // Defeat boss
  boss.hp = 10;
  boss.x = state.player.x + 1.0;
  boss.y = state.player.y;
  const beforeTier = state.riftTier;
  const beforeFrags = state.player.gemFragments;

  triggerPrimaryAttack(state, boss.x, boss.y);
  stepArpgWorld(state, 0.05);

  assert.equal(state.riftTier, beforeTier + 1);
  assert.equal(state.player.paragonLevel >= 1, true, 'Defeating Rift Guardian must award Paragon XP and level up from Tier 1->2');
  assert.equal(state.bossSpawned, false);
  assert.equal(state.riftProgress, 0);
  assert.equal(state.player.gemFragments > beforeFrags, true);
  assert.equal(
    state.drops.some((d) => d.kind === 'item' && d.item.rarity === 'legendary'),
    true
  );
});

test('equipping gear swaps slot & updates CR, salvaging grants scrap, and gem/slot upgrades raise CR', () => {
  const state = createArpgGameState({ classId: 'gravewarden', seed: 99 });
  const initialCr = state.player.combatRating;
  const prevWeaponId = state.player.gear.weapon.id;

  const legDrop = {
    id: 'drop-leg-1',
    kind: 'item',
    x: 0.5,
    y: 0.5,
    item: {
      id: 'item-leg-weapon',
      name: 'Ossuary Reaver',
      slot: 'weapon',
      rarity: 'legendary',
      combatRating: state.player.gear.weapon.combatRating + 45,
      bonusHp: 80,
      essence: { id: 'risen_legion', name: 'Risen Legion', desc: '+1 Guardian Summon' }
    }
  };
  const weakDrop = {
    id: 'drop-common-1',
    kind: 'item',
    x: 0.5,
    y: 0.5,
    item: {
      id: 'item-common-helm',
      name: 'Rust Cap',
      slot: 'helm',
      rarity: 'common',
      combatRating: 4,
      bonusHp: 10,
      essence: null
    }
  };
  state.drops.push(legDrop, weakDrop);
  pickupFloorDrop(state, legDrop.id);
  pickupFloorDrop(state, weakDrop.id);

  const equipRes = equipBagItem(state, 'item-leg-weapon');
  assert.equal(equipRes.ok, true);
  assert.equal(state.player.gear.weapon.id, 'item-leg-weapon');
  assert.equal(state.player.combatRating, initialCr + 45);
  assert.equal(
    state.player.bag.some((i) => i.id === prevWeaponId),
    true
  );

  // Salvage unequipped items in bag
  const scrapBefore = state.player.scrap;
  const salvageRes = salvageUnequippedItems(state);
  assert.equal(salvageRes.salvagedCount, 2);
  assert.equal(state.player.bag.length, 0);
  assert.equal(state.player.scrap > scrapBefore, true);

  // Upgrade socketed gem rank
  const crBeforeGem = state.player.combatRating;
  const gemRes = upgradeGemRank(state, 0);
  assert.equal(gemRes.ok, true);
  assert.equal(state.player.gems[0].rank, 2);
  assert.equal(state.player.combatRating > crBeforeGem, true);

  // Upgrade gear slot rank with scrap
  const crBeforeSlot = state.player.combatRating;
  const slotRes = upgradeGearSlotRank(state, 'weapon');
  assert.equal(slotRes.ok, true);
  assert.equal(state.player.slotRanks.weapon, 1);
  assert.equal(state.player.combatRating > crBeforeSlot, true);

  // Potion heals missing HP
  state.player.hp = 100;
  const potRes = useHealthPotion(state);
  assert.equal(potRes.ok, true);
  assert.equal(state.player.hp > 100, true);
  assert.equal(state.player.potions, 2);
});

test('rift tier affixes scale deterministically and paragon XP levels up player stats safely', () => {
  assert.deepEqual(Object.keys(RIFT_AFFIXES), ['frenzied', 'vampiric', 'explosive']);
  assert.deepEqual(getRiftAffixesForTier(1), []);
  assert.deepEqual(getRiftAffixesForTier(2), ['frenzied']);
  assert.deepEqual(getRiftAffixesForTier(4), ['frenzied', 'vampiric', 'explosive']);
  assert.equal(getRiftLootMultiplier(1), 1);
  assert.equal(getRiftLootMultiplier(4), 1.6);

  const state = createArpgGameState({ classId: 'vanguard', seed: 42 });
  assert.equal(state.player.paragonLevel, 0);
  assert.equal(state.player.paragonXp, 0);
  const crBefore = state.player.combatRating;

  const res = awardParagonXp(state, 250);
  assert.equal(res.leveledUp, true);
  assert.equal(res.paragonLevel >= 1, true);
  assert.equal(Number.isNaN(state.player.combatRating), false);
  assert.equal(state.player.combatRating > crBefore, true);

  // Verify Frenzied increases monster movement speed on Tier 2+
  const t1 = createArpgGameState({ classId: 'vanguard', seed: 88 });
  t1.riftTier = 1;
  t1.monsters = [{ id: 'm1', name: 'A', kind: 'normal', affix: null, x: 6, y: 0, hp: 500, maxHp: 500, speed: 2.0, damage: 10, attackCd: 5, chillTimer: 0, burnTimer: 0, shieldHp: 0 }];
  const t2 = createArpgGameState({ classId: 'vanguard', seed: 88 });
  t2.riftTier = 2;
  t2.monsters = [{ id: 'm1', name: 'A', kind: 'normal', affix: null, x: 6, y: 0, hp: 500, maxHp: 500, speed: 2.0, damage: 10, attackCd: 5, chillTimer: 0, burnTimer: 0, shieldHp: 0 }];
  stepArpgWorld(t1, 0.5, { dx: 0, dy: 0 });
  stepArpgWorld(t2, 0.5, { dx: 0, dy: 0 });
  assert.equal(t2.monsters[0].x < t1.monsters[0].x, true, 'Frenzied Tier 2 monster must move faster than Tier 1');

  // Verify Vampiric heals monster on hit on Tier 3+ and Explosive spawns hostile hazard on Tier 4+
  const t4 = createArpgGameState({ classId: 'vanguard', seed: 91 });
  t4.riftTier = 4;
  t4.monsters = [{ id: 'mv', name: 'Vamp', kind: 'normal', affix: null, x: 0.5, y: 0, hp: 50, maxHp: 200, speed: 2.0, damage: 25, attackCd: 0, chillTimer: 0, burnTimer: 0, shieldHp: 0 }];
  stepArpgWorld(t4, 0.05, { dx: 0, dy: 0 });
  assert.equal(t4.monsters[0].hp > 50, true, 'Vampiric Tier 4 monster must heal on hit');

  t4.monsters[0].hp = 1;
  triggerPrimaryAttack(t4, t4.monsters[0].x, t4.monsters[0].y);
  stepArpgWorld(t4, 0.05, { dx: 0, dy: 0 });
  assert.equal(t4.hazards.some((h) => h.hostile && h.kind === 'molten_blast'), true, 'Explosive Tier 4 monster must spawn hostile death blast');
});


test('reviveInRift restores HP/potions and clears gameOver while preserving gear and tier', () => {
  const state = createArpgGameState({ classId: 'vanguard', seed: 12 });
  state.riftTier = 3;
  state.player.hp = 0;
  state.player.potions = 0;
  state.gameOver = true;
  state.hazards.push({ id: 'h1', kind: 'boss_telegraph', x: 0, y: 0, radius: 2, ttl: 1, damage: 20, hostile: true });

  reviveInRift(state);
  assert.equal(state.gameOver, false);
  assert.equal(state.player.hp, state.player.maxHp);
  assert.equal(state.player.potions, state.player.maxPotions);
  assert.equal(state.riftTier, 3);
  assert.equal(state.hazards.some((h) => h.hostile), false);
});
