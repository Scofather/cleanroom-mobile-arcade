export const QUARTER_MILE_M = 402.336;
export const HALF_MILE_M = 804.672;
export const MPS_TO_MPH = 2.2369362920544;
export const MPH_60_IN_MPS = 26.8224;
export const GRAVITY_MPS2 = 9.80665;
export const AIR_DENSITY_KG_M3 = 1.225;

export const UPGRADE_SUBSYSTEMS = [
  'engine',
  'turbo',
  'intake',
  'nitrous',
  'body',
  'tires',
  'transmission'
];

export const CAR_ROSTER = [
  {
    id: 'vortex-gt4',
    name: 'Vortex GT-4',
    maker: 'Kestrel Motors',
    tier: 1,
    drivetrain: 'FWD',
    price: 16000,
    baseMassKg: 1290,
    dragCoeff: 0.31,
    frontalAreaM2: 2.15,
    wheelRadiusM: 0.315,
    idleRpm: 950,
    redlineRpm: 7600,
    peakTorqueNm: 315,
    peakTorqueRpm: 5400,
    launchBand: [4100, 4900],
    shiftBand: [6650, 7250],
    baseGripMu: 1.08,
    drivetrainEff: 0.9,
    gearRatios: [3.38, 2.12, 1.48, 1.12, 0.89, 0.74],
    defaultTuning: { n2oRatio: 0.5, finalDrive: 3.92, tirePsi: 28 },
    style: { bodyType: 'coupe', paint: '#d97706', rim: '#cbd5e1', caliper: '#ef4444' }
  },
  {
    id: 'kurogane-rz34',
    name: 'Kurogane RZ-34',
    maker: 'Kurogane Works',
    tier: 2,
    drivetrain: 'RWD',
    price: 42000,
    baseMassKg: 1410,
    dragCoeff: 0.29,
    frontalAreaM2: 2.18,
    wheelRadiusM: 0.328,
    idleRpm: 900,
    redlineRpm: 8000,
    peakTorqueNm: 485,
    peakTorqueRpm: 5800,
    launchBand: [4500, 5300],
    shiftBand: [7100, 7650],
    baseGripMu: 1.16,
    drivetrainEff: 0.88,
    gearRatios: [3.62, 2.28, 1.56, 1.18, 0.94, 0.77],
    defaultTuning: { n2oRatio: 0.52, finalDrive: 3.72, tirePsi: 26 },
    style: { bodyType: 'fastback', paint: '#0284c7', rim: '#f8fafc', caliper: '#f59e0b' }
  },
  {
    id: 'monarch-rs8',
    name: 'Monarch RS-8',
    maker: 'Albion Forge',
    tier: 3,
    drivetrain: 'AWD',
    price: 96000,
    baseMassKg: 1520,
    dragCoeff: 0.28,
    frontalAreaM2: 2.24,
    wheelRadiusM: 0.335,
    idleRpm: 880,
    redlineRpm: 8400,
    peakTorqueNm: 690,
    peakTorqueRpm: 6100,
    launchBand: [4900, 5700],
    shiftBand: [7500, 8050],
    baseGripMu: 1.32,
    drivetrainEff: 0.86,
    gearRatios: [3.82, 2.41, 1.66, 1.24, 0.97, 0.79, 0.67],
    defaultTuning: { n2oRatio: 0.55, finalDrive: 3.58, tirePsi: 26 },
    style: { bodyType: 'muscle', paint: '#15803d', rim: '#e2e8f0', caliper: '#f97316' }
  },
  {
    id: 'valkyrie-680',
    name: 'Valkyrie 680',
    maker: 'Nordic Aero',
    tier: 4,
    drivetrain: 'RWD',
    price: 185000,
    baseMassKg: 1360,
    dragCoeff: 0.26,
    frontalAreaM2: 2.04,
    wheelRadiusM: 0.34,
    idleRpm: 1000,
    redlineRpm: 8900,
    peakTorqueNm: 840,
    peakTorqueRpm: 6600,
    launchBand: [5200, 6100],
    shiftBand: [7950, 8550],
    baseGripMu: 1.34,
    drivetrainEff: 0.9,
    gearRatios: [3.55, 2.34, 1.68, 1.28, 1.01, 0.83, 0.7],
    defaultTuning: { n2oRatio: 0.58, finalDrive: 3.45, tirePsi: 24 },
    style: { bodyType: 'supercar', paint: '#dc2626', rim: '#1e293b', caliper: '#fbbf24' }
  },
  {
    id: 'aether-v12',
    name: 'Aether V12',
    maker: 'Helios Division',
    tier: 5,
    drivetrain: 'AWD',
    price: 390000,
    baseMassKg: 1280,
    dragCoeff: 0.24,
    frontalAreaM2: 1.98,
    wheelRadiusM: 0.345,
    idleRpm: 1100,
    redlineRpm: 9500,
    peakTorqueNm: 1080,
    peakTorqueRpm: 7200,
    launchBand: [5800, 6800],
    shiftBand: [8600, 9150],
    baseGripMu: 1.52,
    drivetrainEff: 0.89,
    gearRatios: [3.68, 2.48, 1.78, 1.34, 1.05, 0.86, 0.72],
    defaultTuning: { n2oRatio: 0.6, finalDrive: 3.35, tirePsi: 23 },
    style: { bodyType: 'hypercar', paint: '#e2e8f0', rim: '#0f172a', caliper: '#06b6d4' }
  }
];

export const RACE_EVENTS = [
  {
    id: 'reg-t1-quarter',
    kind: 'regulation',
    title: 'Harbor Docks Qualifier',
    distanceType: 'quarter',
    tier: 1,
    rewardCash: 4200,
    rivalName: 'Kaito — Clubman Hatch',
    rivalCarId: 'vortex-gt4',
    rivalStage: 1,
    targetEt: 13.95
  },
  {
    id: 'ladder-t1',
    kind: 'ladder',
    title: 'District Sprint Ladder',
    distanceType: 'quarter',
    tier: 1,
    rewardCash: 6800,
    rivalName: 'Elena — Track Spec GT-4',
    rivalCarId: 'vortex-gt4',
    rivalStage: 3,
    targetEt: 12.65
  },
  {
    id: 'boss-t1',
    kind: 'boss',
    title: 'Crew Boss: Viper Jax',
    distanceType: 'quarter',
    tier: 1,
    rewardCash: 16500,
    rivalName: 'Jax — Redline GT-4',
    rivalCarId: 'vortex-gt4',
    rivalStage: 4,
    targetEt: 11.95
  },
  {
    id: 'reg-t2-quarter',
    kind: 'regulation',
    title: 'Midnight Express',
    distanceType: 'quarter',
    tier: 2,
    rewardCash: 9500,
    rivalName: 'Sora — Street RZ-34',
    rivalCarId: 'kurogane-rz34',
    rivalStage: 2,
    targetEt: 11.35
  },
  {
    id: 'boss-t3',
    kind: 'boss',
    title: 'Crew Boss: Rook Sterling',
    distanceType: 'half',
    tier: 3,
    rewardCash: 34000,
    rivalName: 'Rook — Monarch Apex',
    rivalCarId: 'monarch-rs8',
    rivalStage: 3,
    targetEt: 15.6
  },
  {
    id: 'boss-t4',
    kind: 'boss',
    title: 'Crew Boss: Astrid Vance',
    distanceType: 'half',
    tier: 4,
    rewardCash: 68000,
    rivalName: 'Astrid — Valkyrie Black',
    rivalCarId: 'valkyrie-680',
    rivalStage: 4,
    targetEt: 13.75
  },
  {
    id: 'boss-t5',
    kind: 'boss',
    title: 'Apex Syndicate Champion',
    distanceType: 'half',
    tier: 5,
    rewardCash: 125000,
    rivalName: 'Darius — Aether Prototype',
    rivalCarId: 'aether-v12',
    rivalStage: 5,
    targetEt: 11.85
  }
];

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function getCarSpec(carId) {
  const found = CAR_ROSTER.find((c) => c.id === carId);
  if (!found) {
    throw new Error(`Unknown car id: ${carId}`);
  }
  return found;
}

export function createInitialGarageState() {
  const starter = getCarSpec('vortex-gt4');
  return {
    cash: 18500,
    selectedCarId: starter.id,
    wins: 0,
    losses: 0,
    defeatedBosses: [],
    ownedCars: {
      [starter.id]: {
        upgrades: {
          engine: 1,
          turbo: 0,
          intake: 0,
          nitrous: 1,
          body: 0,
          tires: 1,
          transmission: 1
        },
        tuning: { ...starter.defaultTuning },
        paint: starter.style.paint,
        rim: starter.style.rim,
        caliper: starter.style.caliper
      }
    }
  };
}

export function getUpgradeCost(carSpec, subsystem, targetStage) {
  if (!UPGRADE_SUBSYSTEMS.includes(subsystem)) {
    throw new Error(`Unknown upgrade subsystem: ${subsystem}`);
  }
  if (targetStage < 1 || targetStage > 5) {
    return 0;
  }
  const tierFactor = 1 + (carSpec.tier - 1) * 0.85;
  const subWeight = subsystem === 'engine' || subsystem === 'turbo' ? 1.2 : 0.95;
  return Math.round(1450 * tierFactor * subWeight * Math.pow(1.68, targetStage - 1));
}

export function purchaseUpgrade(garageState, carId, subsystem) {
  const carProgress = garageState.ownedCars[carId];
  if (!carProgress || !UPGRADE_SUBSYSTEMS.includes(subsystem)) {
    return { ok: false, reason: 'invalid_target', state: garageState };
  }
  const currentStage = carProgress.upgrades[subsystem] ?? 0;
  if (currentStage >= 5) {
    return { ok: false, reason: 'max_stage', state: garageState };
  }
  const spec = getCarSpec(carId);
  const nextStage = currentStage + 1;
  const cost = getUpgradeCost(spec, subsystem, nextStage);
  if (garageState.cash < cost) {
    return { ok: false, reason: 'insufficient_cash', cost, state: garageState };
  }
  const nextState = {
    ...garageState,
    cash: garageState.cash - cost,
    ownedCars: {
      ...garageState.ownedCars,
      [carId]: {
        ...carProgress,
        upgrades: {
          ...carProgress.upgrades,
          [subsystem]: nextStage
        }
      }
    }
  };
  return { ok: true, cost, stage: nextStage, state: nextState };
}

export function purchaseCar(garageState, carId) {
  const spec = getCarSpec(carId);
  if (garageState.ownedCars[carId]) {
    return {
      ok: true,
      cost: 0,
      state: { ...garageState, selectedCarId: carId }
    };
  }
  if (garageState.cash < spec.price) {
    return { ok: false, reason: 'insufficient_cash', cost: spec.price, state: garageState };
  }
  return {
    ok: true,
    cost: spec.price,
    state: {
      ...garageState,
      cash: garageState.cash - spec.price,
      selectedCarId: carId,
      ownedCars: {
        ...garageState.ownedCars,
        [carId]: {
          upgrades: {
            engine: 0,
            turbo: 0,
            intake: 0,
            nitrous: 0,
            body: 0,
            tires: 0,
            transmission: 0
          },
          tuning: { ...spec.defaultTuning },
          paint: spec.style.paint,
          rim: spec.style.rim,
          caliper: spec.style.caliper
        }
      }
    }
  };
}

export function computeNitrousSpec(carSpec, upgrades, n2oRatio = 0.5) {
  const stage = upgrades?.nitrous ?? 0;
  if (stage <= 0) {
    return { powerKw: 0, durationSec: 0, impulseKj: 0 };
  }
  const ratio = clamp(n2oRatio, 0, 1);
  const impulseKj = (120 + carSpec.tier * 65) * (1 + 0.35 * (stage - 1));
  const durationSec = 6.2 - 3.8 * ratio;
  const powerKw = impulseKj / durationSec;
  return {
    powerKw,
    durationSec,
    impulseKj
  };
}

export function getEffectiveRedline(carSpec, upgrades) {
  return Math.round(carSpec.redlineRpm + (upgrades?.intake ?? 0) * 90);
}

export function sampleEngineTorqueNm(carSpec, upgrades, tuning, rpm) {
  const eng = upgrades?.engine ?? 0;
  const turbo = upgrades?.turbo ?? 0;
  const intake = upgrades?.intake ?? 0;
  const peakMul = 1 + eng * 0.068 + turbo * 0.078 + intake * 0.042;
  const peakTorque = carSpec.peakTorqueNm * peakMul;

  const idle = carSpec.idleRpm;
  const redline = getEffectiveRedline(carSpec, upgrades);
  const peakRpm = carSpec.peakTorqueRpm + intake * 60;

  if (rpm <= idle) {
    return peakTorque * 0.62;
  }
  if (rpm > redline) {
    const over = (rpm - redline) / 500;
    return Math.max(peakTorque * 0.12, peakTorque * 0.84 * Math.exp(-2.6 * over));
  }
  if (rpm <= peakRpm) {
    const t = (rpm - idle) / Math.max(1, peakRpm - idle);
    return peakTorque * (0.62 + 0.38 * Math.sin((t * Math.PI) / 2));
  }
  const t = (rpm - peakRpm) / Math.max(1, redline - peakRpm);
  return peakTorque * (1 - 0.16 * t * t);
}

export function getEffectiveGripMu(carSpec, upgrades, tuning) {
  const tireStage = upgrades?.tires ?? 0;
  const psi = clamp(tuning?.tirePsi ?? 26, 14, 52);
  const psiBonus = 0.065 - 0.0024 * Math.abs(psi - 24);
  return carSpec.baseGripMu + tireStage * 0.095 + psiBonus;
}

export function getEffectiveMassKg(carSpec, upgrades) {
  const bodyStage = upgrades?.body ?? 0;
  return Math.round(carSpec.baseMassKg * (1 - 0.032 * bodyStage));
}

export function getShiftDelaySec(upgrades) {
  const transStage = upgrades?.transmission ?? 0;
  return Math.max(0.045, 0.24 - 0.034 * transStage);
}

export function getCarStats(carSpec, carProgress) {
  const upgrades = carProgress?.upgrades ?? {};
  const tuning = carProgress?.tuning ?? carSpec.defaultTuning;
  const redline = getEffectiveRedline(carSpec, upgrades);

  let peakTorqueNm = 0;
  let peakPowerKw = 0;
  for (let rpm = carSpec.idleRpm; rpm <= redline; rpm += 100) {
    const tq = sampleEngineTorqueNm(carSpec, upgrades, tuning, rpm);
    const kw = (tq * rpm * 2 * Math.PI) / 60000;
    if (tq > peakTorqueNm) peakTorqueNm = tq;
    if (kw > peakPowerKw) peakPowerKw = kw;
  }

  const totalStages = UPGRADE_SUBSYSTEMS.reduce((sum, key) => sum + (upgrades[key] ?? 0), 0);
  const basePp = 180 + (carSpec.tier - 1) * 140;
  const pp = Math.round(basePp + totalStages * 6.5);
  const massKg = getEffectiveMassKg(carSpec, upgrades);
  const gripMu = getEffectiveGripMu(carSpec, upgrades, tuning);
  const n2o = computeNitrousSpec(carSpec, upgrades, tuning.n2oRatio);

  const defaultRun = runDynoSimulationCore(carSpec, {
    upgrades,
    tuning: carSpec.defaultTuning
  });
  const currentRun = runDynoSimulationCore(carSpec, { upgrades, tuning });
  const evoPoints = Math.max(
    0,
    Math.round((defaultRun.quarterMileEt - currentRun.quarterMileEt) * 280 + totalStages * 8)
  );

  return {
    massKg,
    peakTorqueNm: Math.round(peakTorqueNm),
    peakPowerHp: Math.round(peakPowerKw * 1.341022),
    pp,
    evoPoints,
    gripMu: Number(gripMu.toFixed(3)),
    shiftDelaySec: Number(getShiftDelaySec(upgrades).toFixed(3)),
    n2oPowerKw: Math.round(n2o.powerKw),
    n2oDurationSec: Number(n2o.durationSec.toFixed(2)),
    n2oImpulseKj: Math.round(n2o.impulseKj)
  };
}

export function classifyLaunch(carSpec, rpm) {
  const [lMin, lMax] = carSpec.launchBand;
  if (rpm < lMin - 450) return 'bog';
  if (rpm < lMin) return 'good';
  if (rpm <= lMax) return 'perfect';
  if (rpm <= lMax + 550) return 'good';
  return 'wheelspin';
}

export function classifyShift(carSpec, rpm) {
  const [sMin, sMax] = carSpec.shiftBand;
  if (rpm < sMin) return 'early';
  if (rpm <= sMax) return 'perfect';
  if (rpm <= carSpec.redlineRpm) return 'good';
  return 'overrev';
}

export function createRaceVehicle(carSpec, carProgress) {
  const upgrades = carProgress?.upgrades ?? {};
  const tuning = carProgress?.tuning ?? carSpec.defaultTuning;
  const n2o = computeNitrousSpec(carSpec, upgrades, tuning.n2oRatio);
  return {
    distanceM: 0,
    speedMps: 0,
    rpm: carSpec.idleRpm,
    gear: 1,
    throttle: 0,
    shiftTimer: 0,
    n2oRemainingSec: n2o.durationSec,
    n2oTotalSec: n2o.durationSec,
    n2oActive: false,
    slipRatio: 0,
    launchGrade: null,
    time0to60: null,
    elapsedSec: 0,
    finished: false,
    finishTimeSec: null,
    trapSpeedMps: null,
    perfectShifts: 0,
    goodShifts: 0
  };
}

export function activateNitrous(vehicle) {
  if (vehicle.n2oActive || vehicle.n2oRemainingSec <= 0.01) {
    return false;
  }
  vehicle.n2oActive = true;
  return true;
}

export function shiftUp(vehicle, carSpec, carProgress) {
  if (vehicle.gear >= carSpec.gearRatios.length) {
    return { shifted: false, grade: null };
  }
  const upgrades = carProgress?.upgrades ?? {};
  const grade = classifyShift(carSpec, vehicle.rpm);
  const oldRatio = carSpec.gearRatios[vehicle.gear - 1];
  vehicle.gear += 1;
  const newRatio = carSpec.gearRatios[vehicle.gear - 1];
  vehicle.rpm = Math.max(carSpec.idleRpm, vehicle.rpm * (newRatio / oldRatio));
  vehicle.shiftTimer = getShiftDelaySec(upgrades);
  if (grade === 'perfect') {
    vehicle.perfectShifts += 1;
  } else if (grade === 'good') {
    vehicle.goodShifts += 1;
  }
  return { shifted: true, grade, gear: vehicle.gear };
}

export function shiftDown(vehicle, carSpec) {
  if (vehicle.gear <= 1) {
    return { shifted: false };
  }
  const oldRatio = carSpec.gearRatios[vehicle.gear - 1];
  vehicle.gear -= 1;
  const newRatio = carSpec.gearRatios[vehicle.gear - 1];
  vehicle.rpm = Math.min(carSpec.redlineRpm + 400, vehicle.rpm * (newRatio / oldRatio));
  vehicle.shiftTimer = 0.08;
  return { shifted: true, gear: vehicle.gear };
}

export function stepRaceVehicle(vehicle, carSpec, carProgress, dt) {
  const upgrades = carProgress?.upgrades ?? {};
  const tuning = carProgress?.tuning ?? carSpec.defaultTuning;
  const massKg = getEffectiveMassKg(carSpec, upgrades);
  const gripMu = getEffectiveGripMu(carSpec, upgrades, tuning);
  const finalDrive = clamp(tuning.finalDrive ?? carSpec.defaultTuning.finalDrive, 2.2, 5.0);
  const redline = getEffectiveRedline(carSpec, upgrades);

  vehicle.elapsedSec += dt;

  // Neutral / staging rev mode (gear === 0)
  if (vehicle.gear === 0) {
    if (vehicle.throttle > 0.05) {
      vehicle.rpm = Math.min(redline + 180, vehicle.rpm + 9500 * vehicle.throttle * dt);
      if (vehicle.rpm > redline) {
        vehicle.rpm = redline - 140;
      }
    } else {
      vehicle.rpm = Math.max(carSpec.idleRpm, vehicle.rpm - 5800 * dt);
    }
    vehicle.slipRatio = 0;
    return vehicle;
  }

  const gearRatio = carSpec.gearRatios[vehicle.gear - 1];
  const wheelRpm =
    (vehicle.speedMps / carSpec.wheelRadiusM) * (60 / (2 * Math.PI)) * gearRatio * finalDrive;

  if (vehicle.gear === 1 && vehicle.speedMps < 14 && vehicle.throttle > 0.1) {
    const blend = clamp(vehicle.speedMps / 14, 0, 1);
    const clutchFloor = Math.max(carSpec.idleRpm + 1800, vehicle.rpm * 0.94);
    vehicle.rpm = Math.min(redline + 250, clutchFloor * (1 - blend) + wheelRpm * blend);
  } else {
    vehicle.rpm = clamp(wheelRpm, carSpec.idleRpm, redline + 450);
  }

  let n2oPowerKw = 0;
  if (vehicle.n2oActive && vehicle.n2oRemainingSec > 0) {
    const n2oSpec = computeNitrousSpec(carSpec, upgrades, tuning.n2oRatio);
    n2oPowerKw = n2oSpec.powerKw;
    vehicle.n2oRemainingSec = Math.max(0, vehicle.n2oRemainingSec - dt);
    if (vehicle.n2oRemainingSec <= 0) {
      vehicle.n2oActive = false;
    }
  }

  let driveForceN = 0;
  if (vehicle.shiftTimer > 0) {
    vehicle.shiftTimer = Math.max(0, vehicle.shiftTimer - dt);
    vehicle.slipRatio = 0;
  } else if (vehicle.throttle > 0.02) {
    const engineTorque = sampleEngineTorqueNm(carSpec, upgrades, tuning, vehicle.rpm);
    const omegaEngine = Math.max((vehicle.rpm * 2 * Math.PI) / 60, 120);
    const n2oTorque = (n2oPowerKw * 1000) / omegaEngine;
    const totalEngineTorque = (engineTorque + n2oTorque) * vehicle.throttle;
    const wheelTorque = totalEngineTorque * gearRatio * finalDrive * carSpec.drivetrainEff;
    const rawDriveForce = wheelTorque / carSpec.wheelRadiusM;
    const maxTractionN = gripMu * massKg * GRAVITY_MPS2;

    if (rawDriveForce > maxTractionN) {
      driveForceN = maxTractionN * 0.92;
      vehicle.slipRatio = (rawDriveForce - maxTractionN) / maxTractionN;
    } else {
      driveForceN = rawDriveForce;
      vehicle.slipRatio = 0;
    }
  } else {
    vehicle.slipRatio = 0;
  }

  const aeroDragN =
    0.5 * AIR_DENSITY_KG_M3 * carSpec.dragCoeff * carSpec.frontalAreaM2 * vehicle.speedMps * vehicle.speedMps;
  const rollingDragN = 0.015 * massKg * GRAVITY_MPS2;
  const netForceN = driveForceN - aeroDragN - (vehicle.speedMps > 0.05 || driveForceN > rollingDragN ? rollingDragN : 0);
  const accelMps2 = netForceN / massKg;

  const prevSpeed = vehicle.speedMps;
  vehicle.speedMps = Math.max(0, prevSpeed + accelMps2 * dt);
  vehicle.distanceM += 0.5 * (prevSpeed + vehicle.speedMps) * dt;

  if (vehicle.time0to60 === null && vehicle.speedMps >= MPH_60_IN_MPS) {
    vehicle.time0to60 = Number(vehicle.elapsedSec.toFixed(3));
  }

  return vehicle;
}

function runDynoSimulationCore(carSpec, carProgress) {
  const vehicle = createRaceVehicle(carSpec, carProgress);
  vehicle.throttle = 1;
  vehicle.gear = 1;
  vehicle.rpm = (carSpec.launchBand[0] + carSpec.launchBand[1]) / 2;

  const optimalShiftRpm = (carSpec.shiftBand[0] + carSpec.shiftBand[1]) / 2;
  const dt = 0.01;
  let quarterEt = null;
  let quarterTrapMph = null;
  let halfEt = null;
  let halfTrapMph = null;

  for (let i = 0; i < 4000; i++) {
    stepRaceVehicle(vehicle, carSpec, carProgress, dt);
    if (vehicle.gear === 2 && !vehicle.n2oActive && vehicle.n2oRemainingSec > 0.01) {
      activateNitrous(vehicle);
    }
    if (
      vehicle.shiftTimer <= 0 &&
      vehicle.gear < carSpec.gearRatios.length &&
      vehicle.rpm >= optimalShiftRpm
    ) {
      shiftUp(vehicle, carSpec, carProgress);
    }
    if (quarterEt === null && vehicle.distanceM >= QUARTER_MILE_M) {
      quarterEt = Number(vehicle.elapsedSec.toFixed(3));
      quarterTrapMph = Number((vehicle.speedMps * MPS_TO_MPH).toFixed(1));
    }
    if (halfEt === null && vehicle.distanceM >= HALF_MILE_M) {
      halfEt = Number(vehicle.elapsedSec.toFixed(3));
      halfTrapMph = Number((vehicle.speedMps * MPS_TO_MPH).toFixed(1));
      break;
    }
  }

  return {
    time0to60: vehicle.time0to60 ?? 9.99,
    quarterMileEt: quarterEt ?? 25.0,
    quarterMileTrapMph: quarterTrapMph ?? 60.0,
    halfMileEt: halfEt ?? 40.0,
    halfMileTrapMph: halfTrapMph ?? 80.0
  };
}

export function runDynoSimulation(carSpec, carProgress) {
  const upgrades = carProgress?.upgrades ?? {};
  const tuning = carProgress?.tuning ?? carSpec.defaultTuning;
  const redline = getEffectiveRedline(carSpec, upgrades);
  const curve = [];
  let peakTorqueNm = 0;
  let peakPowerHp = 0;

  const stepRpm = Math.max(250, Math.round((redline - carSpec.idleRpm) / 22));
  for (let rpm = carSpec.idleRpm; rpm <= redline; rpm += stepRpm) {
    const torqueNm = Number(sampleEngineTorqueNm(carSpec, upgrades, tuning, rpm).toFixed(1));
    const powerHp = Number((((torqueNm * rpm * 2 * Math.PI) / 60000) * 1.341022).toFixed(1));
    if (torqueNm > peakTorqueNm) peakTorqueNm = torqueNm;
    if (powerHp > peakPowerHp) peakPowerHp = powerHp;
    curve.push({ rpm, torqueNm, powerHp });
  }

  const run = runDynoSimulationCore(carSpec, carProgress);
  const stats = getCarStats(carSpec, carProgress);

  return {
    curve,
    peakTorqueNm,
    peakPowerHp,
    time0to60: run.time0to60,
    quarterMileEt: run.quarterMileEt,
    quarterMileTrapMph: run.quarterMileTrapMph,
    halfMileEt: run.halfMileEt,
    halfMileTrapMph: run.halfMileTrapMph,
    pp: stats.pp,
    evoPoints: stats.evoPoints
  };
}

export function tuneCar(garageState, carId, partialTuning) {
  const carProgress = garageState.ownedCars[carId];
  if (!carProgress) {
    return garageState;
  }
  const prev = carProgress.tuning;
  const nextTuning = {
    n2oRatio: clamp(partialTuning.n2oRatio ?? prev.n2oRatio, 0, 1),
    finalDrive: Number(clamp(partialTuning.finalDrive ?? prev.finalDrive, 2.2, 5.0).toFixed(2)),
    tirePsi: Math.round(clamp(partialTuning.tirePsi ?? prev.tirePsi, 14, 52))
  };
  return {
    ...garageState,
    ownedCars: {
      ...garageState.ownedCars,
      [carId]: {
        ...carProgress,
        tuning: nextTuning
      }
    }
  };
}

export function createRivalForEvent(event) {
  const spec = getCarSpec(event.rivalCarId);
  const s = event.rivalStage ?? 1;
  const progress = {
    upgrades: {
      engine: s,
      turbo: s,
      intake: Math.max(0, s - 1),
      nitrous: s,
      body: Math.max(0, s - 1),
      tires: s,
      transmission: s
    },
    tuning: { ...spec.defaultTuning }
  };
  const vehicle = createRaceVehicle(spec, progress);
  vehicle.throttle = 1;
  vehicle.gear = 1;
  vehicle.rpm = (spec.launchBand[0] + spec.launchBand[1]) / 2;
  return { spec, progress, vehicle };
}

export function stepRivalAI(vehicle, spec, progress, dt) {
  stepRaceVehicle(vehicle, spec, progress, dt);
  if (vehicle.gear === 2 && !vehicle.n2oActive && vehicle.n2oRemainingSec > 0.01) {
    activateNitrous(vehicle);
  }
  const targetShift = (spec.shiftBand[0] + spec.shiftBand[1]) / 2;
  if (
    vehicle.shiftTimer <= 0 &&
    vehicle.gear < spec.gearRatios.length &&
    vehicle.rpm >= targetShift
  ) {
    shiftUp(vehicle, spec, progress);
  }
  return vehicle;
}

export function recordRaceOutcome(garageState, won, event) {
  if (won) {
    const defeated =
      event.kind === 'boss' && !garageState.defeatedBosses.includes(event.id)
        ? [...garageState.defeatedBosses, event.id]
        : garageState.defeatedBosses;
    return {
      ...garageState,
      cash: garageState.cash + event.rewardCash,
      wins: garageState.wins + 1,
      defeatedBosses: defeated
    };
  }
  return {
    ...garageState,
    cash: garageState.cash + Math.round(event.rewardCash * 0.25),
    losses: garageState.losses + 1
  };
}
