import test from 'node:test';
import assert from 'node:assert/strict';

import {
  CAR_ROSTER,
  UPGRADE_SUBSYSTEMS,
  RACE_EVENTS,
  createInitialGarageState,
  getCarSpec,
  getCarStats,
  getUpgradeCost,
  purchaseUpgrade,
  purchaseCar,
  sampleEngineTorqueNm,
  computeNitrousSpec,
  classifyLaunch,
  classifyShift,
  createRaceVehicle,
  activateNitrous,
  shiftUp,
  stepRaceVehicle,
  runDynoSimulation,
  tuneCar,
  createRivalForEvent,
  stepRivalAI,
  recordRaceOutcome
} from '../src/drag-engine.mjs';

test('roster spans tiers T1 through T5 with 7 upgrade subsystems', () => {
  assert.equal(CAR_ROSTER.length >= 4, true);
  const tiers = new Set(CAR_ROSTER.map((c) => c.tier));
  assert.equal(tiers.has(1), true);
  assert.equal(tiers.has(3), true);
  assert.equal(tiers.has(5), true);
  assert.deepEqual(UPGRADE_SUBSYSTEMS, [
    'engine',
    'turbo',
    'intake',
    'nitrous',
    'body',
    'tires',
    'transmission'
  ]);
  assert.equal(RACE_EVENTS.length >= 6, true);
});

test('purchaseUpgrade increases torque/PP, body reduces mass, and insufficient cash leaves state unchanged', () => {
  const initial = createInitialGarageState();
  const carId = initial.selectedCarId;
  const spec = getCarSpec(carId);
  const beforeStats = getCarStats(spec, initial.ownedCars[carId]);

  const engineCost = getUpgradeCost(spec, 'engine', initial.ownedCars[carId].upgrades.engine + 1);
  const engineRes = purchaseUpgrade(initial, carId, 'engine');
  assert.equal(engineRes.ok, true);
  assert.equal(engineRes.state.cash, initial.cash - engineCost);
  const afterEngineStats = getCarStats(spec, engineRes.state.ownedCars[carId]);
  assert.equal(afterEngineStats.peakTorqueNm > beforeStats.peakTorqueNm, true);
  assert.equal(afterEngineStats.pp > beforeStats.pp, true);

  const bodyRes = purchaseUpgrade(engineRes.state, carId, 'body');
  assert.equal(bodyRes.ok, true);
  const afterBodyStats = getCarStats(spec, bodyRes.state.ownedCars[carId]);
  assert.equal(afterBodyStats.massKg < afterEngineStats.massKg, true);

  const brokeState = { ...bodyRes.state, cash: 5 };
  const denied = purchaseUpgrade(brokeState, carId, 'turbo');
  assert.equal(denied.ok, false);
  assert.equal(denied.state.cash, 5);
  assert.equal(
    denied.state.ownedCars[carId].upgrades.turbo,
    brokeState.ownedCars[carId].upgrades.turbo
  );
});

test('purchaseCar rejects unaffordable T5 car and unlocks when cash is sufficient', () => {
  const initial = createInitialGarageState();
  const t5 = CAR_ROSTER.find((c) => c.tier === 5);
  assert.ok(t5);

  const failBuy = purchaseCar(initial, t5.id);
  assert.equal(failBuy.ok, false);
  assert.equal(Boolean(failBuy.state.ownedCars[t5.id]), false);

  const rich = { ...initial, cash: t5.price + 5000 };
  const okBuy = purchaseCar(rich, t5.id);
  assert.equal(okBuy.ok, true);
  assert.equal(okBuy.state.cash, 5000);
  assert.equal(okBuy.state.selectedCarId, t5.id);
  assert.ok(okBuy.state.ownedCars[t5.id]);
});

test('sampleEngineTorqueNm peaks near peakTorqueRpm and drops past redline', () => {
  const state = createInitialGarageState();
  const spec = getCarSpec('vortex-gt4');
  const progress = state.ownedCars['vortex-gt4'];

  const idleTorque = sampleEngineTorqueNm(spec, progress.upgrades, progress.tuning, spec.idleRpm);
  const peakTorque = sampleEngineTorqueNm(spec, progress.upgrades, progress.tuning, spec.peakTorqueRpm);
  const pastRedline = sampleEngineTorqueNm(spec, progress.upgrades, progress.tuning, spec.redlineRpm + 700);

  assert.equal(peakTorque > idleTorque, true);
  assert.equal(peakTorque > pastRedline, true);
  assert.equal(pastRedline < idleTorque, true);
});

test('computeNitrousSpec trades peak kW inversely against duration while conserving total impulse kJ', () => {
  const spec = getCarSpec('vortex-gt4');
  const upgrades = { engine: 1, turbo: 1, intake: 1, nitrous: 3, body: 0, tires: 1, transmission: 1 };

  const longShot = computeNitrousSpec(spec, upgrades, 0.0);
  const balancedShot = computeNitrousSpec(spec, upgrades, 0.5);
  const shortBurst = computeNitrousSpec(spec, upgrades, 1.0);

  assert.equal(shortBurst.powerKw > balancedShot.powerKw, true);
  assert.equal(balancedShot.powerKw > longShot.powerKw, true);
  assert.equal(longShot.durationSec > balancedShot.durationSec, true);
  assert.equal(balancedShot.durationSec > shortBurst.durationSec, true);

  assert.ok(Math.abs(longShot.impulseKj - shortBurst.impulseKj) < 0.5);
  assert.ok(Math.abs(balancedShot.impulseKj - shortBurst.impulseKj) < 0.5);
});

test('classifyLaunch and classifyShift return exact expected grades around bands', () => {
  const spec = getCarSpec('vortex-gt4');
  const [lMin, lMax] = spec.launchBand;
  const [sMin, sMax] = spec.shiftBand;

  assert.equal(classifyLaunch(spec, lMin - 900), 'bog');
  assert.equal(classifyLaunch(spec, lMin - 200), 'good');
  assert.equal(classifyLaunch(spec, Math.round((lMin + lMax) / 2)), 'perfect');
  assert.equal(classifyLaunch(spec, lMax + 900), 'wheelspin');

  assert.equal(classifyShift(spec, sMin - 500), 'early');
  assert.equal(classifyShift(spec, Math.round((sMin + sMax) / 2)), 'perfect');
  assert.equal(classifyShift(spec, Math.min(spec.redlineRpm - 20, sMax + 150)), 'good');
  assert.equal(classifyShift(spec, spec.redlineRpm + 100), 'overrev');
});

test('stepRaceVehicle clamps traction with slipRatio > 0 on high-torque launch, enforces shift delay, and drains N2O', () => {
  const spec = getCarSpec('valkyrie-680');
  const progress = {
    upgrades: { engine: 5, turbo: 5, intake: 5, nitrous: 4, body: 3, tires: 0, transmission: 2 },
    tuning: { n2oRatio: 0.9, finalDrive: 4.5, tirePsi: 50 }
  };

  const vehicle = createRaceVehicle(spec, progress);
  vehicle.throttle = 1;
  vehicle.rpm = spec.redlineRpm - 200;

  // High torque on stage-0 high-PSI tires must trigger wheelspin traction clamp
  stepRaceVehicle(vehicle, spec, progress, 0.05);
  assert.equal(vehicle.slipRatio > 0, true);
  assert.equal(vehicle.speedMps > 0, true);

  // Shift up triggers shift delay power cut
  const shiftResult = shiftUp(vehicle, spec, progress);
  assert.equal(shiftResult.shifted, true);
  assert.equal(vehicle.gear, 2);
  assert.equal(vehicle.shiftTimer > 0, true);

  // Activate N2O and verify timer drains across steps
  const n2oStart = vehicle.n2oRemainingSec;
  assert.equal(activateNitrous(vehicle), true);
  assert.equal(vehicle.n2oActive, true);
  stepRaceVehicle(vehicle, spec, progress, 0.25);
  assert.equal(vehicle.n2oRemainingSec < n2oStart, true);
});

test('runDynoSimulation produces deterministic quarter & half mile times responsive to tuning and upgrades', () => {
  const state = createInitialGarageState();
  const spec = getCarSpec('vortex-gt4');
  const baseProgress = state.ownedCars['vortex-gt4'];

  const dynoA = runDynoSimulation(spec, baseProgress);
  const dynoB = runDynoSimulation(spec, baseProgress);
  assert.deepEqual(dynoA, dynoB);

  assert.equal(dynoA.curve.length >= 10, true);
  assert.equal(dynoA.quarterMileEt > 7 && dynoA.quarterMileEt < 22, true);
  assert.equal(dynoA.halfMileEt > dynoA.quarterMileEt, true);
  assert.equal(dynoA.quarterMileTrapMph > 50, true);

  const upgraded = purchaseUpgrade(
    purchaseUpgrade(state, 'vortex-gt4', 'turbo').state,
    'vortex-gt4',
    'engine'
  ).state;
  const dynoUpgraded = runDynoSimulation(spec, upgraded.ownedCars['vortex-gt4']);
  assert.equal(dynoUpgraded.quarterMileEt < dynoA.quarterMileEt, true);

  const tunedDiffDrive = {
    ...upgraded.ownedCars['vortex-gt4'],
    tuning: { ...upgraded.ownedCars['vortex-gt4'].tuning, finalDrive: 2.35 }
  };
  const dynoLowDrive = runDynoSimulation(spec, tunedDiffDrive);
  assert.notEqual(dynoLowDrive.quarterMileEt, dynoUpgraded.quarterMileEt);
});

test('tuneCar clamps tuning parameters and recordRaceOutcome awards cash and tracks boss wins', () => {
  const state = createInitialGarageState();
  const tuned = tuneCar(state, 'vortex-gt4', { n2oRatio: 2.5, finalDrive: 1.0, tirePsi: 99 });
  assert.deepEqual(tuned.ownedCars['vortex-gt4'].tuning, {
    n2oRatio: 1,
    finalDrive: 2.2,
    tirePsi: 52
  });

  const bossEvent = RACE_EVENTS.find((e) => e.kind === 'boss');
  assert.ok(bossEvent);
  const afterWin = recordRaceOutcome(tuned, true, bossEvent);
  assert.equal(afterWin.cash, tuned.cash + bossEvent.rewardCash);
  assert.equal(afterWin.wins, 1);
  assert.equal(afterWin.defeatedBosses.includes(bossEvent.id), true);

  const afterLoss = recordRaceOutcome(afterWin, false, bossEvent);
  assert.equal(afterLoss.cash, afterWin.cash + Math.round(bossEvent.rewardCash * 0.25));
  assert.equal(afterLoss.losses, 1);
});

test('createRivalForEvent and stepRivalAI launch, shift, and finish the event distance', () => {
  const regEvent = RACE_EVENTS[0];
  const rival = createRivalForEvent(regEvent);
  assert.equal(rival.vehicle.gear, 1);
  assert.equal(rival.vehicle.distanceM, 0);

  for (let i = 0; i < 2000; i++) {
    stepRivalAI(rival.vehicle, rival.spec, rival.progress, 0.01);
    if (rival.vehicle.distanceM >= 402.336) {
      break;
    }
  }
  assert.equal(rival.vehicle.distanceM >= 402.336, true);
  assert.equal(rival.vehicle.gear > 1, true);
});
