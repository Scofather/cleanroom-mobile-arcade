import {
  BLOKEMON_SPECIES,
  BLOKEMON_SPECIES_LIST,
  ORB_TYPES,
  BERRY_TYPES,
  BLOKEMON_INTERACT_RANGE,
  createBlokemonsState,
  stepBlokemonsMap,
  spinSupplyBeacon,
  startWildEncounter,
  useEncounterBerry,
  selectEncounterOrb,
  throwEncounterOrb,
  stepEncounter,
  closeEncounter,
  powerUpCreature,
  evolveCreature,
  getPowerUpCost,
  incubateEgg,
  selectActiveChampion,
  startRaidBattle,
  stepRaidBattle,
  raidQuickAttack,
  raidChargeAttack,
  raidDodge,
  closeRaidBattle,
  getTrainerLevelInfo,
  getDisplayName,
  BLOKEMON_BUDDY_SHARD_METERS,
  cycleWeather,
  transferCreature,
  claimQuestReward,
  getCreatureSprite,
  LEAGUE_RIVALS,
  startLeagueBattle,
  stepLeagueBattle,
  leagueQuickAttack,
  leagueChargeAttack,
  leagueToggleShield,
  leagueSwitchSlot,
  closeLeagueBattle,
  claimDailyCheckin,
  getDistrictAt
} from './blokemons-engine.mjs';
import {
  serializeBlokemonsSave,
  hydrateBlokemonsSave,
  parseBlokemonsSaveImport
} from './save-storage.mjs';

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
  const keepQuests = Array.isArray(state.meta?.quests) ? state.meta.quests : [];
  state.meta = hydrated.meta;
  if (!Array.isArray(state.meta.quests) || state.meta.quests.length === 0) {
    state.meta.quests = keepQuests;
  }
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

  // Sprite cache (all 8 base + 5 bespoke evolved + trainer)
  const imgs = {};
  for (const key of ['trainer', 'voltbox', 'mossbrick', 'hydromutt', 'kilnowl', 'signalfin', 'pigeonbolt', 'subwaymole', 'ironcrane', 'arcvault', 'bastionmoss', 'turbomutt', 'furnaceowl', 'titanframe']) {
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
  const glowGold = blkPrebakeGlow('rgba(250, 204, 21, 0.85)', 148);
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
    districtPill: blkEl('district-pill'),
    weatherPill: blkEl('weather-pill'),
    questDot: blkEl('quest-dot'),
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
        const streakTxt = enc.reward.streak > 1 ? ` · ${enc.reward.streak}x Streak` : '';
        dom.encResultDetail.textContent = `CP ${enc.reward.cp} · IV ${enc.reward.iv}/15 · +${enc.reward.fluxGain} Flux · +${enc.reward.shardGain} Shards · +${enc.reward.xpGain} XP${streakTxt}`;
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
    dom.raidChampImg.src = `img/${getCreatureSprite({ speciesId: r.champSpeciesId, evolved: r.champEvolved })}`;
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

  // 3v3 Street League Arena
  const lgDom = {
    modal: blkEl('league-modal'),
    title: blkEl('league-title'),
    sub: blkEl('league-sub'),
    rivalName: blkEl('league-rival-name'),
    rivalHpText: blkEl('league-rival-hp-text'),
    rivalHpFill: blkEl('league-rival-hp-fill'),
    rivalPips: blkEl('league-rival-pips'),
    rivalImg: blkEl('league-rival-img'),
    playerName: blkEl('league-player-name'),
    playerHpText: blkEl('league-player-hp-text'),
    playerHpFill: blkEl('league-player-hp-fill'),
    playerImg: blkEl('league-player-img'),
    switchRow: blkEl('league-switch-row'),
    msg: blkEl('league-msg'),
    controls: blkEl('league-controls'),
    shieldBtn: blkEl('btn-league-shield'),
    chargeBtn: blkEl('btn-league-charge'),
    result: blkEl('league-result'),
    resultTitle: blkEl('league-result-title'),
    resultDetail: blkEl('league-result-detail')
  };

  function openLeague(rivalIndex = 0) {
    const res = startLeagueBattle(state, rivalIndex);
    if (!res.ok) {
      showMapToast(res.error);
      return;
    }
    dom.hubModal.classList.add('is-hidden');
    lgDom.modal.classList.remove('is-hidden');
    refreshLeagueUi();
  }

  function refreshLeagueUi() {
    const lg = state.league;
    if (!lg) return;
    const pf = lg.playerTeam[lg.playerActiveIdx];
    const rf = lg.rivalTeam[lg.rivalActiveIdx];
    lgDom.title.textContent = lg.rivalName.toUpperCase();
    lgDom.sub.textContent = `${lg.rivalTitle} · Tier ${lg.rivalTier}`;
    lgDom.rivalName.textContent = `${rf.name.toUpperCase()} · ${rf.element}`;
    lgDom.rivalHpText.textContent = `${Math.max(0, Math.round(rf.hp))} / ${rf.maxHp}`;
    lgDom.rivalHpFill.style.width = `${Math.max(0, Math.min(100, (rf.hp / rf.maxHp) * 100))}%`;
    lgDom.rivalImg.src = `img/${rf.sprite}`;
    lgDom.rivalPips.innerHTML = lg.rivalTeam.map((m) => `<span class="league-pip ${m.hp <= 0 ? 'is-ko' : ''}"></span>`).join('');

    lgDom.playerName.textContent = `${pf.name.toUpperCase()} · ${pf.element}`;
    lgDom.playerHpText.textContent = `${Math.max(0, Math.round(pf.hp))} / ${pf.maxHp}`;
    lgDom.playerHpFill.style.width = `${Math.max(0, Math.min(100, (pf.hp / pf.maxHp) * 100))}%`;
    lgDom.playerImg.src = `img/${pf.sprite}`;
    lgDom.switchRow.innerHTML = lg.playerTeam.map((m, idx) =>
      `<button type="button" class="switch-btn ${idx === lg.playerActiveIdx ? 'is-active' : ''}" data-lslot="${idx}" ${m.hp <= 0 ? 'disabled' : ''}>${m.name}</button>`
    ).join('');

    lgDom.msg.textContent = lg.lastMsg;
    lgDom.shieldBtn.textContent = lg.shieldArmed ? `ARMED (${lg.playerShields})` : `Shield (${lg.playerShields})`;
    lgDom.shieldBtn.classList.toggle('btn-shield-armed', lg.shieldArmed);
    lgDom.shieldBtn.disabled = lg.playerShields <= 0 || lg.status !== 'active';
    lgDom.chargeBtn.disabled = lg.playerCharge < 100 || lg.status !== 'active';
    lgDom.chargeBtn.textContent = lg.playerCharge >= 100 ? 'OVERCHARGE!' : `Charge ${Math.round(lg.playerCharge)}%`;

    if (lg.status === 'victory' || lg.status === 'defeat') {
      lgDom.controls.classList.add('is-hidden');
      lgDom.result.classList.remove('is-hidden');
      if (lg.status === 'victory' && lg.reward) {
        const orbTxt = Object.entries(lg.reward.orbs || {}).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
        lgDom.resultTitle.textContent = 'LEAGUE VICTORY!';
        lgDom.resultDetail.textContent = `+${lg.reward.fluxGain} Flux ${orbTxt} · +1 Trophy`;
      } else {
        lgDom.resultTitle.textContent = 'MATCH LOST';
        lgDom.resultDetail.textContent = 'Evolve your squad or exploit elemental counters!';
      }
    } else {
      lgDom.controls.classList.remove('is-hidden');
      lgDom.result.classList.add('is-hidden');
    }
  }

  function doLeagueStrike() {
    if (!state.league || state.league.status !== 'active') return;
    const r = leagueQuickAttack(state);
    if (r.ok) {
      blkBridgeHaptic('light');
      blkAudio.tone(r.mult > 1.1 ? 360 : 250, 0.08, 'square', 0.05, 60);
      refreshLeagueUi();
    }
  }
  blkEl('league-stage').addEventListener('click', doLeagueStrike);
  blkEl('btn-league-strike').addEventListener('click', doLeagueStrike);
  blkEl('btn-league-shield').addEventListener('click', () => {
    if (leagueToggleShield(state).ok) {
      blkBridgeHaptic('medium');
      refreshLeagueUi();
    }
  });
  blkEl('btn-league-charge').addEventListener('click', () => {
    const r = leagueChargeAttack(state);
    if (r.ok) {
      blkBridgeHaptic('heavy');
      blkAudio.tone(200, 0.24, 'sawtooth', 0.08, 300);
      refreshLeagueUi();
    }
  });
  lgDom.switchRow.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-lslot]');
    if (!b) return;
    if (leagueSwitchSlot(state, Number(b.dataset.lslot)).ok) {
      blkBridgeHaptic('light');
      refreshLeagueUi();
    }
  });
  const closeLeagueUi = () => {
    closeLeagueBattle(state);
    lgDom.modal.classList.add('is-hidden');
    blkPersistSave(state);
    updateHud(true);
    openHub('quests');
  };
  blkEl('btn-league-exit').addEventListener('click', closeLeagueUi);
  blkEl('btn-league-done').addEventListener('click', closeLeagueUi);

  let squadSort = 'cp';

  // Hub modal (Squad, Dex, Eggs, Quests, Bag)
  function openHub(tab) {
    activeHubTab = tab || 'squad';
    dom.hubModal.classList.remove('is-hidden');
    renderHub();
  }

  function renderHub() {
    dom.hubSub.textContent = `Flux: ${state.meta.flux} · Caught: ${state.meta.caughtCount} · Beacons: ${state.meta.beaconsSpun}`;
    for (const t of ['squad', 'dex', 'eggs', 'quests', 'bag']) {
      blkEl(`tab-${t}`).classList.toggle('is-active', activeHubTab === t);
    }

    if (activeHubTab === 'squad') {
      const sorted = [...state.roster].sort((a, b) => {
        if (squadSort === 'level') return b.level - a.level || b.cp - a.cp;
        if (squadSort === 'recent') return (b.caughtAt || 0) - (a.caughtAt || 0);
        return b.cp - a.cp;
      });
      const sortBar = `
        <div class="sort-row">
          <button type="button" class="sort-btn ${squadSort === 'cp' ? 'is-active' : ''}" data-sort="cp">Top CP</button>
          <button type="button" class="sort-btn ${squadSort === 'level' ? 'is-active' : ''}" data-sort="level">Level</button>
          <button type="button" class="sort-btn ${squadSort === 'recent' ? 'is-active' : ''}" data-sort="recent">Recent</button>
        </div>`;
      const buddyM = Math.floor(state.meta.buddyMeters || 0);
      dom.hubContent.innerHTML = sortBar + sorted.map((c) => {
        const spec = BLOKEMON_SPECIES[c.speciesId];
        const name = getDisplayName(c);
        const spriteFile = getCreatureSprite(c);
        const shards = state.meta.shards[c.speciesId] || 0;
        const pCost = getPowerUpCost(c);
        const isChamp = c.uid === state.activeCreatureUid;
        const gildedTag = c.shiny ? '<span class="gilded-badge">★ GILDED</span>' : '';
        const evoTag = c.evolved ? '<span class="evo-chip">EVO</span>' : '';
        const canRelease = state.roster.length > 1;
        return `
          <div class="hub-card ${isChamp ? 'is-active' : ''}">
            <img class="hub-sprite" src="img/${spriteFile}" alt="${name}" />
            <div class="hub-card-body">
              <div class="hub-card-title">${name}${evoTag}${gildedTag} · CP ${c.cp}</div>
              <div class="hub-card-meta">LV ${c.level} · IV ${c.iv}/15 · ${spec.element} · Shards: ${shards}</div>
              ${isChamp ? `<div class="buddy-progress tabular">Buddy walk: ${buddyM} / ${BLOKEMON_BUDDY_SHARD_METERS}m → +1 ${spec.name} Shard</div>` : ''}
              <div class="hub-card-actions">
                <button type="button" class="mini-btn" data-act="champ" data-uid="${c.uid}">${isChamp ? 'Buddy' : 'Set Buddy'}</button>
                <button type="button" class="mini-btn mini-btn-emerald" data-act="power" data-uid="${c.uid}">Power (${pCost.flux}F)</button>
                ${!c.evolved ? `<button type="button" class="mini-btn mini-btn-amber" data-act="evolve" data-uid="${c.uid}">Evolve (${spec.evolveShards}S)</button>` : ''}
                ${canRelease ? `<button type="button" class="mini-btn mini-btn-danger" data-act="release" data-uid="${c.uid}">Release</button>` : ''}
              </div>
            </div>
          </div>`;
      }).join('');
    } else if (activeHubTab === 'dex') {
      const unlocked = BLOKEMON_SPECIES_LIST.filter((s) => (state.meta.dexCaught[s.id] || 0) > 0).length;
      const evolvedCount = BLOKEMON_SPECIES_LIST.filter((s) => (state.meta.dexEvolved?.[s.id] || 0) > 0).length;
      const gildedTotal = BLOKEMON_SPECIES_LIST.reduce((acc, s) => acc + (state.meta.dexGilded?.[s.id] || 0), 0);
      const summary = `<div class="dex-summary tabular">Bloké-Dex: ${unlocked}/8 Caught · ${evolvedCount}/8 Evolved · ★ ${gildedTotal} Gilded</div>`;
      dom.hubContent.innerHTML = summary + BLOKEMON_SPECIES_LIST.map((spec) => {
        const caught = state.meta.dexCaught[spec.id] || 0;
        const evolved = state.meta.dexEvolved?.[spec.id] || 0;
        const seen = state.meta.dexSeen[spec.id] || 0;
        const gilded = state.meta.dexGilded?.[spec.id] || 0;
        const evoFile = spec.evolvedSprite || spec.sprite;
        return `
          <div class="hub-card">
            <div class="dex-pair">
              <img class="hub-sprite-sm ${caught > 0 ? '' : 'is-locked'}" src="img/${spec.sprite}" alt="${spec.name}" />
              <span class="dex-arrow">→</span>
              <img class="hub-sprite-sm ${evolved > 0 ? '' : 'is-locked'}" src="img/${evoFile}" alt="${spec.evolvedName}" />
            </div>
            <div class="hub-card-body">
              <div class="hub-card-title">${caught > 0 ? spec.name : '???'} → ${evolved > 0 ? spec.evolvedName : '???'}${gilded > 0 ? '<span class="gilded-badge">★</span>' : ''}</div>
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
    } else if (activeHubTab === 'quests') {
      const today = new Date().toISOString().slice(0, 10);
      const claimedToday = state.meta.lastCheckinDate === today;
      const streakDay = state.meta.dailyStreak || 0;
      const dailyCard = `
        <div class="checkin-card">
          <div>
            <div class="hub-card-title">Daily Street Streak · Day ${streakDay}/7</div>
            <div class="hub-card-meta">${claimedToday ? 'Claimed today! Return tomorrow.' : 'Claim Flux, Orbs & Day-7 Apex Pack!'}</div>
          </div>
          <button type="button" class="mini-btn mini-btn-amber" data-act="checkin" ${claimedToday ? 'disabled' : ''}>${claimedToday ? 'Done' : 'Claim'}</button>
        </div>`;

      const trophies = state.meta.leagueTrophies || 0;
      const leagueList = `
        <div class="section-label">Street League 3v3 · Trophies: ${trophies}</div>` +
        LEAGUE_RIVALS.map((riv, idx) => `
          <div class="hub-card">
            <div class="hub-card-body">
              <div class="hub-card-title">T${riv.tier}: ${riv.name}</div>
              <div class="hub-card-meta">${riv.title} · Reward: +${riv.rewardFlux}F</div>
            </div>
            <button type="button" class="mini-btn mini-btn-emerald" data-act="league" data-ridx="${idx}">Battle</button>
          </div>`).join('');

      const quests = Array.isArray(state.meta.quests) ? state.meta.quests : [];
      dom.hubContent.innerHTML = dailyCard + '<div class="section-label">Field Research Quests</div>' + quests.map((q) => {
        const pct = Math.min(100, Math.round((q.progress / q.target) * 100));
        const done = q.progress >= q.target;
        const orbReward = Object.entries(q.rewardOrbs || {}).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
        const berryReward = Object.entries(q.rewardBerries || {}).map(([k, v]) => `+${v} ${k.toUpperCase()}`).join(' ');
        return `
          <div class="hub-card ${done ? 'is-active' : ''}">
            <div class="hub-card-body">
              <div class="hub-card-title">${q.label}</div>
              <div class="hub-card-meta tabular">${Math.floor(q.progress)} / ${q.target} · Reward: +${q.rewardFlux}F ${orbReward} ${berryReward}</div>
              <div class="progress-mini"><div class="progress-mini-fill" style="width:${pct}%"></div></div>
              ${done ? `<div class="hub-card-actions"><button type="button" class="mini-btn mini-btn-amber" data-act="claim-quest" data-quest="${q.id}">Claim Reward</button></div>` : ''}
            </div>
          </div>`;
      }).join('') + leagueList;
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
    const sortBtn = e.target.closest('button[data-sort]');
    if (sortBtn) {
      squadSort = sortBtn.dataset.sort;
      blkBridgeHaptic('light');
      renderHub();
      return;
    }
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
    } else if (act === 'release') {
      const r = transferCreature(state, uid);
      if (r.ok) {
        blkBridgeHaptic('light');
        blkAudio.tone(360, 0.12, 'triangle', 0.07, -120);
        showMapToast(`Released: +${r.fluxGain} Flux · +${r.shardGain} Shards`);
        blkPersistSave(state);
        updateHud(true);
        renderHub();
      } else {
        showMapToast(r.error);
      }
    } else if (act === 'claim-quest') {
      const r = claimQuestReward(state, btn.dataset.quest);
      if (r.ok) {
        blkBridgeHaptic('double');
        blkAudio.tone(620, 0.2, 'triangle', 0.09, 260);
        showMapToast(`Claimed! +${r.rewardFlux} Flux · +${r.rewardXp} XP`);
        blkPersistSave(state);
        updateHud(true);
        renderHub();
      } else {
        showMapToast(r.error);
      }
    } else if (act === 'checkin') {
      const r = claimDailyCheckin(state, new Date().toISOString().slice(0, 10));
      if (r.ok) {
        blkBridgeHaptic('double');
        blkAudio.tone(660, 0.22, 'triangle', 0.1, 240);
        showMapToast(`Day ${r.streak} Bonus: +${r.fluxGain} Flux · +${r.basicGain} Orbs!`);
        blkPersistSave(state);
        updateHud(true);
        renderHub();
      } else {
        showMapToast(r.error);
      }
    } else if (act === 'league') {
      openLeague(Number(btn.dataset.ridx) || 0);
    } else if (act === 'incubate') {
      incubateEgg(state, btn.dataset.egg);
      blkBridgeHaptic('light');
      renderHub();
      updateHud(true);
    }
  });

  for (const t of ['squad', 'dex', 'eggs', 'quests', 'bag']) {
    blkEl(`tab-${t}`).addEventListener('click', () => {
      activeHubTab = t;
      renderHub();
    });
  }
  blkEl('btn-open-dex').addEventListener('click', () => openHub('squad'));
  blkEl('btn-open-eggs').addEventListener('click', () => openHub('eggs'));
  blkEl('btn-open-quests').addEventListener('click', () => openHub('quests'));
  blkEl('btn-open-bag').addEventListener('click', () => openHub('bag'));
  blkEl('btn-open-raid').addEventListener('click', openRaid);
  dom.weatherPill.addEventListener('click', () => {
    const w = cycleWeather(state);
    blkBridgeHaptic('light');
    showMapToast(`${w.label}: Boosts ${w.boostedElements.join(' / ')} (+10% CP, +25% Flux)`, 2.8);
    updateHud(true);
  });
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
    if (!lgDom.modal.classList.contains('is-hidden')) {
      closeLeagueBattle(state);
      lgDom.modal.classList.add('is-hidden');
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

  let lastDistrictId = getDistrictAt(state.trainer.x, state.trainer.y).id;

  function updateHud(force = false) {
    const lv = getTrainerLevelInfo(state.meta.xp);
    const activeEgg = state.eggs.find((e) => e.id === state.incubatorEggId);
    const eggTxt = activeEgg ? `EGG ${Math.floor(activeEgg.progressMeters)} / ${activeEgg.targetMeters}m` : 'NO EGG';
    const w = state.weather || { short: 'DUSK', boostedElements: ['Brick', 'Steel'] };
    const weatherTxt = `${w.short} · ${w.boostedElements.join('/')}`;
    const dist = getDistrictAt(state.trainer.x, state.trainer.y);
    const distTxt = `${dist.short} · ${dist.boostedElements.join('/')}`;
    if (dist.id !== lastDistrictId) {
      lastDistrictId = dist.id;
      showMapToast(`Entered ${dist.name}! Boosts ${dist.boostedElements.join(' / ')}`, 2.6);
    }
    const questReady = Array.isArray(state.meta.quests) && state.meta.quests.some((q) => q.progress >= q.target);
    const key = `${lv.level}|${Math.round(lv.progress * 100)}|${state.meta.flux}|${Math.floor(state.meta.distanceMeters)}|${state.meta.caughtCount}|${eggTxt}|${weatherTxt}|${distTxt}|${questReady}`;
    if (!force && key === lastHudKey) return;
    lastHudKey = key;
    dom.xpFill.style.width = `${Math.round(lv.progress * 100)}%`;
    dom.hudLv.textContent = `LV ${lv.level}`;
    dom.hudFlux.textContent = `${state.meta.flux} FLUX`;
    dom.hudDist.textContent = `${Math.floor(state.meta.distanceMeters)}m`;
    dom.hudCaught.textContent = `${state.meta.caughtCount} CAUGHT`;
    dom.eggPill.textContent = eggTxt;
    if (dom.districtPill) {
      dom.districtPill.textContent = distTxt;
      dom.districtPill.style.borderColor = dist.color;
    }
    if (dom.weatherPill) dom.weatherPill.textContent = weatherTxt;
    if (dom.questDot) dom.questDot.classList.toggle('is-hidden', !questReady);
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

    // Ambient District Biome tint wash
    const curDistrict = getDistrictAt(camX, camY);
    mapCtx.fillStyle = curDistrict.tint;
    mapCtx.fillRect(0, 0, w, h);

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
      } else {
        const ang = Math.atan2(ry - h / 2, rx - w / 2);
        const ex = Math.max(24, Math.min(w - 24, w / 2 + Math.cos(ang) * (w * 0.42)));
        const ey = Math.max(76, Math.min(h - 96, h / 2 + Math.sin(ang) * (h * 0.36)));
        mapCtx.save();
        mapCtx.translate(ex, ey);
        mapCtx.rotate(ang);
        mapCtx.fillStyle = '#f59e0b';
        mapCtx.beginPath();
        mapCtx.moveTo(12, 0);
        mapCtx.lineTo(-8, -7);
        mapCtx.lineTo(-8, 7);
        mapCtx.closePath();
        mapCtx.fill();
        mapCtx.restore();
      }
    }

    // Draw Wild Blokemon Spawns
    for (const sp of state.wildSpawns) {
      const sx = toScreenX(sp.x);
      const sy = toScreenY(sp.y);
      if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60) continue;
      const spec = BLOKEMON_SPECIES[sp.speciesId];
      const inRange = Math.hypot(sp.x - tx, sp.y - ty) <= BLOKEMON_INTERACT_RANGE + 1.0;
      const halo = sp.shiny ? glowGold : (inRange ? glowEmerald : glowCool);
      mapCtx.drawImage(halo, sx - 38, sy - 38, 76, 76);
      const im = imgs[sp.speciesId];
      const bob = Math.sin(t * 3.4 + sp.bobPhase) * 3.5;
      if (im && im.complete && im.naturalWidth > 0) {
        const ih = sp.speciesId === 'ironcrane' ? 66 : 56;
        const iw = ih * (im.naturalWidth / im.naturalHeight);
        mapCtx.drawImage(im, sx - iw / 2, sy - ih + 16 + bob, iw, ih);
      }
      const prefix = sp.shiny ? '★ ' : (sp.weatherBoosted ? '⚡' : '');
      const lCol = sp.shiny ? '#fef08a' : (inRange ? '#a7f3d0' : '#cbd5e1');
      const lBor = sp.shiny ? 'rgba(250,204,21,0.85)' : (inRange ? 'rgba(16,185,129,0.55)' : 'rgba(148,163,184,0.3)');
      drawMapLabel(`${prefix}${spec.name} · ${sp.cp}`, sx, sy + 28, lCol, lBor);
    }

    // Draw Buddy Walk Partner trailing behind trainer
    const buddyCreature = state.roster.find((c) => c.uid === state.activeCreatureUid);
    if (buddyCreature && state.buddy) {
      const bKey = getCreatureSprite(buddyCreature).replace('.png', '');
      const bImg = imgs[bKey] || imgs[buddyCreature.speciesId];
      const bsx = toScreenX(state.buddy.x);
      const bsy = toScreenY(state.buddy.y);
      const bbob = Math.sin(state.buddy.bobPhase) * 3;
      if (buddyCreature.shiny) {
        mapCtx.drawImage(glowGold, bsx - 30, bsy - 30, 60, 60);
      }
      mapCtx.fillStyle = 'rgba(0, 0, 0, 0.34)';
      mapCtx.beginPath();
      mapCtx.ellipse(bsx, bsy + 14, 13, 5.5, 0, 0, Math.PI * 2);
      mapCtx.fill();
      if (bImg && bImg.complete && bImg.naturalWidth > 0) {
        const bh = 44;
        const bw = bh * (bImg.naturalWidth / bImg.naturalHeight);
        mapCtx.save();
        mapCtx.translate(bsx, bsy + 14 + bbob);
        mapCtx.scale(state.buddy.facing || 1, 1);
        mapCtx.drawImage(bImg, -bw / 2, -bh, bw, bh);
        mapCtx.restore();
      }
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

    // Lightweight weather atmosphere overlay (rain / storm / heat)
    const wid = state.weather?.id || 'clear';
    if (wid === 'rain' || wid === 'storm') {
      mapCtx.strokeStyle = wid === 'storm' ? 'rgba(34, 211, 238, 0.34)' : 'rgba(56, 189, 248, 0.28)';
      mapCtx.lineWidth = wid === 'storm' ? 1.6 : 1.2;
      mapCtx.beginPath();
      const count = wid === 'storm' ? 32 : 22;
      for (let i = 0; i < count; i++) {
        const px = ((i * 73 + t * 210) % (w + 60)) - 30;
        const py = ((i * 137 + t * 520) % (h + 60)) - 30;
        mapCtx.moveTo(px, py);
        mapCtx.lineTo(px - 8, py + 20);
      }
      mapCtx.stroke();
    } else if (wid === 'heat') {
      mapCtx.fillStyle = 'rgba(251, 146, 60, 0.45)';
      for (let i = 0; i < 18; i++) {
        const px = ((i * 89 + Math.sin(t + i) * 24) % w + w) % w;
        const py = h - (((i * 67 + t * 58) % h + h) % h);
        mapCtx.beginPath();
        mapCtx.arc(px, py, 2.2, 0, Math.PI * 2);
        mapCtx.fill();
      }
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
    if (showCreature && enc.shiny) {
      encCtx.drawImage(glowGold, cx - 108, cy - 108, 216, 216);
    }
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
    buddy: { ...state.buddy },
    weather: state.weather ? { id: state.weather.id, label: state.weather.label, boosted: state.weather.boostedElements } : null,
    meta: { ...state.meta },
    wildCount: state.wildSpawns.length,
    beaconCount: state.beacons.length,
    rosterCount: state.roster.length,
    eggCount: state.eggs.length,
    questReadyCount: Array.isArray(state.meta.quests) ? state.meta.quests.filter((q) => q.progress >= q.target).length : 0,
    hasEncounter: Boolean(state.encounter),
    encounterPhase: state.encounter?.phase || null,
    hasRaid: Boolean(state.raid),
    raidStatus: state.raid?.status || null,
    hasLeague: Boolean(state.league),
    leagueStatus: state.league?.status || null,
    leagueTrophies: state.meta.leagueTrophies || 0,
    dailyStreak: state.meta.dailyStreak || 0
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
      } else if (state.league) {
        stepLeagueBattle(state, BLK_FIXED_DT);
        refreshLeagueUi();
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

    // Notify on Egg hatch or Buddy Shard event
    if (state.lastEvent && state.lastEvent.at !== lastEventSeenAt) {
      if (state.lastEvent.type === 'egg_hatch') {
        lastEventSeenAt = state.lastEvent.at;
        blkBridgeHaptic('double');
        blkAudio.tone(660, 0.22, 'triangle', 0.1, 280);
        emitMapBurst(state.trainer.x, state.trainer.y, state.lastEvent.shiny ? '#facc15' : '#34d399', 20);
        showMapToast(`${state.lastEvent.shiny ? '★ GILDED ' : ''}Egg hatched: ${state.lastEvent.name} (CP ${state.lastEvent.cp})!`, 4.0);
        blkPersistSave(state);
      } else if (state.lastEvent.type === 'buddy_shard') {
        lastEventSeenAt = state.lastEvent.at;
        blkBridgeHaptic('medium');
        blkAudio.tone(580, 0.16, 'sine', 0.08, 220);
        emitMapBurst(state.buddy.x, state.buddy.y, '#38bdf8', 12);
        showMapToast(`Buddy ${state.lastEvent.name} found +1 Core Shard!`, 3.2);
        blkPersistSave(state);
      }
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
