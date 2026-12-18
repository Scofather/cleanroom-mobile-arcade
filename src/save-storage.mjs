import {
  CAR_ROSTER,
  UPGRADE_SUBSYSTEMS,
  createInitialGarageState
} from './drag-engine.mjs';
import {
  ARPG_CLASSES,
  GEAR_SLOTS,
  createArpgGameState,
  recalculatePlayerStats
} from './arpg-engine.mjs';

function createStorageRng(seed) {
  let s = (seed >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function serializeGarageSave(garageState) {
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

export function hydrateGarageSave(jsonString) {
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

export function serializeArpgSave(profiles, activeClassId) {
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

export function hydrateArpgSave(jsonString) {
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
