import test from 'node:test';
import assert from 'node:assert/strict';

import {
  PRIMARY_WEAPONS,
  ACTIVE_SKILLS,
  PASSIVE_SUPPLIES,
  ARMORY_UPGRADES,
  CHAPTER_DURATION_SEC,
  BOSS_SCHEDULE_SEC,
  createInitialSurvivorMeta,
  purchaseArmoryUpgrade,
  selectPrimaryWeapon,
  recordRunSummary,
  createSurvivorRunState,
  stepSurvivorWorld,
  chooseDraftOption,
  claimSupplyChest
} from '../src/survivor-engine.mjs';

test('analog floating stick scales speed smoothly and decouples facing vector on release', () => {
  assert.equal(CHAPTER_DURATION_SEC, 360);
  assert.deepEqual(BOSS_SCHEDULE_SEC, [120, 240, 360]);
  assert.deepEqual(Object.keys(PRIMARY_WEAPONS), ['shotgun', 'revolver', 'kunai', 'void_gun']);
  assert.equal(Object.keys(ACTIVE_SKILLS).length >= 7, true);
  assert.equal(Object.keys(PASSIVE_SUPPLIES).length >= 7, true);
  assert.deepEqual(Object.keys(ARMORY_UPGRADES), ['atk', 'hp', 'speed', 'magnet']);

  const meta = createInitialSurvivorMeta();
  const sHalf = createSurvivorRunState({ meta, chapter: 1, seed: 11 });
  const sFull = createSurvivorRunState({ meta, chapter: 1, seed: 11 });

  // Prevent automatic spawns/weapons from skewing pure movement check by clearing enemies
  sHalf.enemies = [];
  sFull.enemies = [];

  stepSurvivorWorld(sHalf, 0.5, { moveX: 0.5, moveY: 0 });
  stepSurvivorWorld(sFull, 0.5, { moveX: 1.0, moveY: 0 });

  assert.equal(sHalf.player.x > 0, true);
  assert.equal(Math.abs(sFull.player.x - sHalf.player.x * 2) < 0.01, true);

  // Move left to set facingX = -1, then release thumb (0, 0) and confirm facing remains -1
  stepSurvivorWorld(sFull, 0.2, { moveX: -1, moveY: 0 });
  assert.equal(sFull.player.facingX < -0.9, true);
  const frozenX = sFull.player.x;
  const frozenY = sFull.player.y;
  stepSurvivorWorld(sFull, 0.2, { moveX: 0, moveY: 0 });
  assert.equal(sFull.player.x, frozenX);
  assert.equal(sFull.player.y, frozenY);
  assert.equal(sFull.player.facingX < -0.9, true);
});

test('primary weapons implement distinct gunplay: shotgun cone+knockback, revolver 6-shot reload, kunai auto-aim, and void dome EVO', () => {
  // 1. Shotgun cone & knockback
  let meta = createInitialSurvivorMeta();
  meta = selectPrimaryWeapon(meta, 'shotgun').meta;
  const sg = createSurvivorRunState({ meta, chapter: 1, seed: 22 });
  const walker = {
    id: 'e1', kind: 'walker', x: 3.0, y: 0, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
    radius: 0.45, hp: 500, maxHp: 500, speed: 0, damage: 10, hitFlash: 0
  };
  sg.enemies = [walker];
  for (let i = 0; i < 15; i++) {
    stepSurvivorWorld(sg, 0.1, { moveX: 0, moveY: 0 });
  }
  assert.equal(walker.hp < 500, true, 'Shotgun pellets must hit enemy along facingDir');
  assert.equal(walker.x > 3.0, true, 'Shotgun must apply knockback impulse');

  // 2. Revolver 6-shot cylinder + timed reload
  meta = selectPrimaryWeapon(meta, 'revolver').meta;
  const rv = createSurvivorRunState({ meta, chapter: 1, seed: 33 });
  rv.enemies = [{
    id: 'e2', kind: 'walker', x: 4.5, y: 0, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
    radius: 0.45, hp: 900, maxHp: 900, speed: 0, damage: 10, hitFlash: 0
  }];
  assert.equal(rv.player.clipAmmo, 6);
  let sawReload = false;
  for (let i = 0; i < 90; i++) {
    stepSurvivorWorld(rv, 0.1, { moveX: 0, moveY: 0 });
    if (rv.player.reloadTimer > 0) {
      sawReload = true;
      assert.equal(rv.player.clipAmmo, 0);
      break;
    }
  }
  assert.equal(sawReload, true, 'Revolver must enter reload state after 6 rounds');
  for (let i = 0; i < 25; i++) {
    stepSurvivorWorld(rv, 0.1, { moveX: 0, moveY: 0 });
  }
  assert.equal(rv.player.reloadTimer, 0);
  assert.equal(rv.player.clipAmmo > 0, true);

  // 3. Kunai auto-aims at nearest target opposite facingDir
  meta = selectPrimaryWeapon(meta, 'kunai').meta;
  const kn = createSurvivorRunState({ meta, chapter: 1, seed: 44 });
  stepSurvivorWorld(kn, 0.1, { moveX: -1, moveY: 0 }); // now facing LEFT (-X)
  assert.equal(kn.player.facingX < -0.9, true);
  const behindTarget = {
    id: 'e3', kind: 'walker', x: kn.player.x + 5.0, y: kn.player.y, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
    radius: 0.45, hp: 400, maxHp: 400, speed: 0, damage: 10, hitFlash: 0
  };
  kn.enemies = [behindTarget];
  for (let i = 0; i < 18; i++) {
    stepSurvivorWorld(kn, 0.1, { moveX: 0, moveY: 0 });
  }
  assert.equal(behindTarget.hp < 400, true, 'Kunai must auto-aim behind facing direction');

  // 4. Void gun pulls mobs inward and 6-star Gloom Nova creates protective shield dome blocking enemy bullets
  meta = selectPrimaryWeapon(meta, 'void_gun').meta;
  const vg = createSurvivorRunState({ meta, chapter: 1, seed: 55 });
  const pullMob = {
    id: 'e4', kind: 'walker', x: 4.5, y: 0, vx: 0, vy: 0, kbVx: 0, kbVy: 0,
    radius: 0.45, hp: 800, maxHp: 800, speed: 0, damage: 10, hitFlash: 0
  };
  vg.enemies = [pullMob];
  for (let i = 0; i < 18; i++) {
    stepSurvivorWorld(vg, 0.1, { moveX: 0, moveY: 0 });
  }
  assert.equal(vg.zones.some((z) => z.kind === 'vortex' || z.kind === 'gloom_nova'), true);
  assert.equal(pullMob.x < 4.5, true, 'Void singularity must pull enemies inward');

  // Upgrade void_gun to 6-star Gloom Nova EVO
  vg.activeSkills.void_gun.stars = 6;
  vg.activeSkills.void_gun.isEvo = true;
  vg.activeSkills.void_gun.timer = 0;
  for (let i = 0; i < 20; i++) {
    stepSurvivorWorld(vg, 0.1, { moveX: 0, moveY: 0 });
    if (vg.zones.some((z) => z.shieldDome)) break;
  }
  const dome = vg.zones.find((z) => z.shieldDome);
  assert.ok(dome, '6-star Gloom Nova must spawn a protective shield dome');
  vg.enemyProjectiles.push({ id: 'ep1', x: dome.x + 0.2, y: dome.y, vx: -5, vy: 0, radius: 0.2, damage: 12, ttl: 2 });
  stepSurvivorWorld(vg, 0.05, { moveX: 0, moveY: 0 });
  assert.equal(vg.enemyProjectiles.length, 0, 'Gloom Nova shield dome must neutralize enemy projectiles');
});

test('6x6 EVO breakthrough unlocks 6-star weapons and Drone A+B fuses into Destroyer freeing an active slot', () => {
  const meta = createInitialSurvivorMeta();
  const state = createSurvivorRunState({ meta, chapter: 1, seed: 66 });

  // 1. Primary 5-star + paired passive -> 6-star EVO offer in draft
  state.activeSkills.shotgun.stars = 5;
  state.passiveSupplies.hi_power_bullet = { id: 'hi_power_bullet', name: PASSIVE_SUPPLIES.hi_power_bullet.name, stars: 1 };
  // Fill other 5 active slots so no random unowned active clutters and test 6-slot cap too
  state.activeSkills.drone_a = { id: 'drone_a', name: ACTIVE_SKILLS.drone_a.name, stars: 5, isEvo: false, timer: 0 };
  state.activeSkills.drone_b = { id: 'drone_b', name: ACTIVE_SKILLS.drone_b.name, stars: 5, isEvo: false, timer: 0 };
  state.activeSkills.guardian = { id: 'guardian', name: ACTIVE_SKILLS.guardian.name, stars: 2, isEvo: false, timer: 0 };
  state.activeSkills.lightning = { id: 'lightning', name: ACTIVE_SKILLS.lightning.name, stars: 2, isEvo: false, timer: 0 };
  state.activeSkills.molotov = { id: 'molotov', name: ACTIVE_SKILLS.molotov.name, stars: 2, isEvo: false, timer: 0 };

  assert.equal(Object.keys(state.activeSkills).length, 6);

  // Trigger level-up via biofuel XP pickup
  state.enemies = [];
  state.pickups.push({ id: 'g1', kind: 'gem_gold', x: state.player.x, y: state.player.y, value: 999, magnetized: true });
  stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });

  assert.ok(state.pendingDraft, 'XP threshold must open 3-card level-up draft');
  const evoShotgun = state.pendingDraft.options.find((o) => o.isEvo && o.id === 'shotgun');
  const evoDestroyer = state.pendingDraft.options.find((o) => o.isEvo && o.id === 'destroyer');
  const unownedActive = state.pendingDraft.options.find(
    (o) => o.slotType === 'active' && !state.activeSkills[o.id]
  );

  assert.ok(evoShotgun || evoDestroyer, 'Qualified 5-star EVO must appear in draft options');
  assert.equal(unownedActive, undefined, 'Must not offer unowned active skill when 6 slots are full');

  // If Destroyer appeared, test slot-merging directly; otherwise upgrade shotgun and trigger another level-up for Destroyer
  if (evoDestroyer) {
    chooseDraftOption(state, evoDestroyer.id);
    assert.equal(state.activeSkills.destroyer.stars, 6);
    assert.equal(state.activeSkills.destroyer.isEvo, true);
    assert.equal(state.activeSkills.drone_a, undefined);
    assert.equal(state.activeSkills.drone_b, undefined);
    assert.equal(Object.keys(state.activeSkills).length, 5, 'Destroyer fusion must free 1 active slot');
  } else {
    chooseDraftOption(state, evoShotgun.id);
    assert.equal(state.activeSkills.shotgun.stars, 6);
    assert.equal(state.activeSkills.shotgun.isEvo, true);

    state.pickups.push({ id: 'g2', kind: 'gem_gold', x: state.player.x, y: state.player.y, value: 999, magnetized: true });
    stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });
    const detOpt = state.pendingDraft.options.find((o) => o.isEvo && o.id === 'destroyer');
    assert.ok(detOpt, 'Drone A (5-star) + Drone B (5-star) must unlock Destroyer EVO');
    chooseDraftOption(state, detOpt.id);
    assert.equal(state.activeSkills.destroyer.stars, 6);
    assert.equal(state.activeSkills.drone_a, undefined);
    assert.equal(state.activeSkills.drone_b, undefined);
    assert.equal(Object.keys(state.activeSkills).length, 5);
  }
});

test('6-minute boss schedule spawns fenced boss cages, freezes clock until boss dies, drops lucky chest, and awards chapter victory', () => {
  const meta = createInitialSurvivorMeta();
  const state = createSurvivorRunState({ meta, chapter: 1, seed: 77 });
  state.chapterTime = 119.8;
  state.player.hp = 99999;
  state.player.maxHp = 99999;

  for (let i = 0; i < 4; i++) {
    stepSurvivorWorld(state, 0.1, { moveX: 1, moveY: 0 });
  }
  assert.ok(state.boss, 'Crossing 120s must spawn Boss #1');
  assert.ok(state.bossCage, 'Boss fight must activate fenced cage arena');
  assert.equal(Math.floor(state.chapterTime), 120);

  // Attempt to run far past right fence wall — must clamp inside bossCage
  for (let i = 0; i < 60; i++) {
    stepSurvivorWorld(state, 0.1, { moveX: 1, moveY: 0 });
  }
  assert.equal(state.player.x <= state.bossCage.cx + state.bossCage.halfW, true, 'Player must be clamped inside boss cage');
  assert.equal(Math.floor(state.chapterTime), 120, 'Chapter timer must pause while boss is alive');

  // Kill Boss #1 -> frees cage & drops Lucky Supply Chest
  state.boss.hp = 1;
  state.projectiles.push({
    id: 'finisher', skillId: 'shotgun', x: state.boss.x, y: state.boss.y, vx: 0, vy: 0,
    radius: 1.5, damage: 500, pierce: 1, knockback: 0, ttl: 0.5
  });
  stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });

  assert.equal(state.boss, null);
  assert.equal(state.bossCage, null);
  assert.ok(state.pendingChest, 'Defeating boss must drop Lucky Supply Chest');
  assert.equal([1, 3, 5].includes(state.pendingChest.rolls), true);
  claimSupplyChest(state);
  assert.equal(state.pendingChest, null);

  // Advance to 240s (Boss #2) & kill it, then 360s (Boss #3) & kill it -> victory
  state.chapterTime = 239.9;
  for (let i = 0; i < 3; i++) stepSurvivorWorld(state, 0.1, { moveX: 0, moveY: 0 });
  assert.ok(state.boss);
  state.boss.hp = 0;
  stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });
  if (state.pendingChest) claimSupplyChest(state);
  if (state.pendingDraft) chooseDraftOption(state, state.pendingDraft.options[0].id);

  state.chapterTime = 359.9;
  for (let i = 0; i < 3; i++) stepSurvivorWorld(state, 0.1, { moveX: 0, moveY: 0 });
  assert.ok(state.boss);
  state.boss.hp = 0;
  stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });

  assert.equal(state.runStatus, 'victory');

  const updatedMeta = recordRunSummary(meta, state);
  assert.equal(updatedMeta.victories, 1);
  assert.equal(updatedMeta.highestChapterUnlocked, 2);
  assert.equal(updatedMeta.gold > meta.gold, true);
  assert.equal(updatedMeta.blueprints > meta.blueprints, true);

  // Test Armory upgrade purchase
  const upg = purchaseArmoryUpgrade(updatedMeta, 'atk');
  assert.equal(upg.ok, true);
  assert.equal(upg.meta.armoryRanks.atk, 1);
  assert.equal(upg.meta.gold < updatedMeta.gold, true);
});

test('utility pickups handle global magnet pulse, clamped healing meat, and screen-clearing bomb blast', () => {
  const meta = createInitialSurvivorMeta();
  const state = createSurvivorRunState({ meta, chapter: 1, seed: 88 });
  state.player.hp = state.player.maxHp - 20;

  // Add distant biofuel gem and non-boss mobs
  state.pickups = [
    { id: 'far-gem', kind: 'gem_green', x: 35, y: 0, value: 3, magnetized: false },
    { id: 'mag-1', kind: 'magnet', x: state.player.x, y: state.player.y, value: 1, magnetized: false },
    { id: 'meat-1', kind: 'meat', x: state.player.x, y: state.player.y, value: 999, magnetized: false },
    { id: 'bomb-1', kind: 'bomb', x: state.player.x, y: state.player.y, value: 1, magnetized: false }
  ];
  state.enemies = [
    { id: 'mob-1', kind: 'walker', x: 6, y: 2, vx: 0, vy: 0, kbVx: 0, kbVy: 0, radius: 0.45, hp: 50, maxHp: 50, speed: 0, damage: 5, hitFlash: 0 },
    { id: 'mob-2', kind: 'spitter', x: -5, y: -3, vx: 0, vy: 0, kbVx: 0, kbVy: 0, radius: 0.45, hp: 60, maxHp: 60, speed: 0, damage: 8, hitFlash: 0 }
  ];

  stepSurvivorWorld(state, 0.05, { moveX: 0, moveY: 0 });

  assert.equal(state.player.hp, state.player.maxHp, 'Meat pickup heals HP clamped to maxHp');
  const farGem = state.pickups.find((p) => p.id === 'far-gem');
  assert.ok(farGem);
  assert.equal(farGem.magnetized, true, 'Magnet pickup must magnetize distant gems');
  assert.equal(state.enemies.filter((e) => e.kind !== 'boss').length, 0, 'Bomb must clear non-boss enemies');
  assert.equal(state.kills >= 2, true);
});
