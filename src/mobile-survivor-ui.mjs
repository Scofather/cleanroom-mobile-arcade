// Mobile APK UI & Canvas Controller for Outbreak Protocol (bundled into assets/app.js)

const SURV_SAVE_KEY = 'outbreakprotocol_save_v1';
const PX_PER_UNIT = 18;
const FIXED_DT = 1 / 60;
const MAX_SUBSTEPS = 4;

let survHapticsEnabled = true;
function survHaptic(style) {
  if (!survHapticsEnabled) return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
      window.AndroidBridge.haptic(style);
    }
  } catch {}
}

function loadSavedSurvivorMeta() {
  let raw = '';
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadState === 'function') {
      raw = window.AndroidBridge.loadState() || '';
    }
  } catch {}
  if (!raw) {
    try { raw = localStorage.getItem(SURV_SAVE_KEY) || ''; } catch {}
  }
  return hydrateSurvivorSave(raw);
}

function persistSurvivorMeta(metaObj) {
  const json = serializeSurvivorSave(metaObj);
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveState === 'function') {
      window.AndroidBridge.saveState(json);
    }
  } catch {}
  try { localStorage.setItem(SURV_SAVE_KEY, json); } catch {}
}

const survAudio = {
  enabled: true,
  pausedByLifecycle: false,
  ctx: null,
  ensure() {
    if (!this.enabled || this.pausedByLifecycle) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  },
  playTone(freq = 320, endFreq = 120, dur = 0.06, type = 'triangle', vol = 0.04) {
    if (!this.ensure()) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + dur);
  },
  playChime() {
    if (!this.ensure()) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, f * 1.02, 0.14, 'triangle', 0.045), idx * 45);
    });
  }
};

// Load illustrated assets (relative paths work offline inside WebView & dist inline script replaces/preloads)
const SURV_IMGS = {};
if (typeof Image !== 'undefined') {
  const imgNames = {
    street: 'img/street_tile.jpg',
    survivor: 'img/survivor.png',
    walker: 'img/walker.png',
    spitter: 'img/spitter.png',
    boss: 'img/boss.png'
  };
  for (const [k, src] of Object.entries(imgNames)) {
    const im = new Image();
    im.src = (window.__SURV_IMG_OVERRIDES && window.__SURV_IMG_OVERRIDES[k]) || src;
    SURV_IMGS[k] = im;
  }
}

function getReadyImg(key) {
  const im = SURV_IMGS[key];
  return im && im.complete && im.naturalWidth > 0 ? im : null;
}

let meta = loadSavedSurvivorMeta();
let currentChapter = meta.highestChapterUnlocked || 1;
let run = createSurvivorRunState({ meta, chapter: currentChapter, seed: Date.now() & 0xffff });
let summaryRecordedForRun = false;
let toastText = '';
let toastTimer = 0;

window.__OUTBREAK_STATE__ = () => ({ meta, run, currentChapter });

// Floating 1-thumb stick & keyboard fallback
let floatingStick = null;
const keysDown = new Set();

const canvas = document.getElementById('survivor-canvas');
const touchHint = document.getElementById('touch-hint');
const canvasCtx = canvas ? canvas.getContext('2d', { alpha: false }) : null;

let canvasMetrics = { left: 0, top: 0, width: 390, height: 680, dpr: 1 };
let vignetteCanvas = null;
let vignetteKey = '';

function refreshCanvasMetrics() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(260, Math.round(rect.height));
  canvasMetrics = { left: rect.left, top: rect.top, width: w, height: h, dpr };
  const targetW = Math.round(w * dpr);
  const targetH = Math.round(h * dpr);
  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

if (canvas) {
  refreshCanvasMetrics();
  if (typeof ResizeObserver !== 'undefined') {
    const ro = new ResizeObserver(() => refreshCanvasMetrics());
    ro.observe(canvas);
  }
  window.addEventListener('resize', refreshCanvasMetrics);
  window.addEventListener('orientationchange', () => setTimeout(refreshCanvasMetrics, 120));

  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    survAudio.ensure();
    if (touchHint) touchHint.classList.add('is-faded');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    refreshCanvasMetrics();
    const lx = e.clientX - canvasMetrics.left;
    const ly = e.clientY - canvasMetrics.top;
    floatingStick = { id: e.pointerId, originX: lx, originY: ly, curX: lx, curY: ly, maxR: 52 };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!floatingStick || e.pointerId !== floatingStick.id) return;
    const lx = e.clientX - canvasMetrics.left;
    const ly = e.clientY - canvasMetrics.top;
    const dx = lx - floatingStick.originX;
    const dy = ly - floatingStick.originY;
    const dist = Math.hypot(dx, dy);
    if (dist > floatingStick.maxR) {
      const pull = dist - floatingStick.maxR;
      floatingStick.originX += (dx / dist) * pull;
      floatingStick.originY += (dy / dist) * pull;
    }
    floatingStick.curX = lx;
    floatingStick.curY = ly;
  });

  const endPointer = (e) => {
    if (floatingStick && e.pointerId === floatingStick.id) {
      floatingStick = null;
    }
  };
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
}

window.addEventListener('keydown', (e) => keysDown.add(e.code));
window.addEventListener('keyup', (e) => keysDown.delete(e.code));

function computeInputVector() {
  if (floatingStick) {
    const dx = floatingStick.curX - floatingStick.originX;
    const dy = floatingStick.curY - floatingStick.originY;
    const d = Math.hypot(dx, dy);
    if (d < 4) return { moveX: 0, moveY: 0 };
    const ratio = Math.min(1, d / floatingStick.maxR);
    return { moveX: (dx / d) * ratio, moveY: (dy / d) * ratio };
  }
  let kx = 0;
  let ky = 0;
  if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) kx -= 1;
  if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) kx += 1;
  if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) ky -= 1;
  if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) ky += 1;
  const km = Math.hypot(kx, ky);
  return km > 0 ? { moveX: kx / km, moveY: ky / km } : { moveX: 0, moveY: 0 };
}

function showEventToast(text, duration = 2.2) {
  toastText = text;
  toastTimer = duration;
  const el = document.getElementById('event-toast');
  if (el) {
    el.textContent = text;
    el.classList.remove('is-hidden');
  }
}

function formatClock(sec) {
  const s = Math.max(0, Math.floor(sec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

function shortCode(id) {
  const map = {
    shotgun: 'SG',
    revolver: 'RV',
    kunai: 'KN',
    void_gun: 'VG',
    drone_a: 'DA',
    drone_b: 'DB',
    destroyer: 'DY',
    guardian: 'GD',
    soccer_ball: 'SB',
    lightning: 'LT',
    rpg: 'RP',
    molotov: 'ML',
    hi_power_bullet: 'ATK',
    energy_cube: 'CD',
    he_fuel: 'AREA',
    exo_bracer: 'DUR',
    sports_boots: 'SPD',
    kineti_scroll: 'XP',
    oil_bond: 'GOLD'
  };
  return map[id] || id.slice(0, 3).toUpperCase();
}

// Cached DOM refs to eliminate per-frame getElementById churn
const DOM = {
  xpFill: document.getElementById('xp-fill'),
  lv: document.getElementById('hud-lv'),
  clock: document.getElementById('hud-clock'),
  kills: document.getElementById('hud-kills'),
  gold: document.getElementById('hud-gold'),
  hpFill: document.getElementById('hp-fill'),
  hpText: document.getElementById('hp-text'),
  bossBanner: document.getElementById('boss-banner'),
  bossName: document.getElementById('boss-name'),
  bossHpText: document.getElementById('boss-hp-text'),
  bossHpFill: document.getElementById('boss-hp-fill'),
  activeSlots: document.getElementById('active-slots'),
  passiveSlots: document.getElementById('passive-slots'),
  hordePill: document.getElementById('horde-pill'),
  comboHud: document.getElementById('combo-hud'),
  comboCount: document.getElementById('combo-count'),
  comboLabel: document.getElementById('combo-label'),
  comboBarFill: document.getElementById('combo-bar-fill'),
  rushVignette: document.getElementById('rush-vignette'),
  eventToast: document.getElementById('event-toast'),
  draftModal: document.getElementById('draft-modal'),
  draftLvChip: document.getElementById('draft-lv-chip'),
  draftCards: document.getElementById('draft-cards'),
  chestModal: document.getElementById('chest-modal'),
  chestRollsChip: document.getElementById('chest-rolls-chip'),
  chestRewards: document.getElementById('chest-rewards'),
  armoryModal: document.getElementById('armory-modal'),
  summaryModal: document.getElementById('summary-modal'),
  resetModal: document.getElementById('reset-modal')
};

const hudCache = {
  xpPct: '',
  lv: -1,
  clock: '',
  isBoss: false,
  kills: -1,
  gold: -1,
  hpPct: '',
  hpLow: false,
  hpText: '',
  bossHpText: '',
  bossHpPct: '',
  bossName: '',
  actHtml: '',
  pasHtml: '',
  swarmText: '',
  comboVisible: false,
  comboVal: -1,
  comboOverdrive: false,
  comboBarScale: '',
  rushMode: ''
};

let lastDraftRef = null;
let lastChestRef = null;
let lastSummaryKey = '';
let rushEdgeTimer = 0;

function resetHudAndModalCaches() {
  hudCache.xpPct = '';
  hudCache.lv = -1;
  hudCache.clock = '';
  hudCache.kills = -1;
  hudCache.gold = -1;
  hudCache.hpPct = '';
  hudCache.hpText = '';
  hudCache.bossName = '';
  hudCache.actHtml = '';
  hudCache.pasHtml = '';
  hudCache.swarmText = '';
  hudCache.comboVal = -1;
  hudCache.comboBarScale = '';
  hudCache.rushMode = '';
  lastDraftRef = null;
  lastChestRef = null;
  lastSummaryKey = '';
}

function updateHudDom() {
  const p = run.player;
  const xpPct = `${Math.max(0, Math.min(100, (p.xp / Math.max(1, p.xpToNext)) * 100)).toFixed(1)}%`;
  if (xpPct !== hudCache.xpPct) {
    hudCache.xpPct = xpPct;
    DOM.xpFill.style.width = xpPct;
  }
  if (p.level !== hudCache.lv) {
    hudCache.lv = p.level;
    DOM.lv.textContent = `LV ${p.level}`;
  }

  const isBoss = Boolean(run.boss);
  const clockText = isBoss ? 'BOSS' : formatClock(run.chapterTime);
  if (clockText !== hudCache.clock) {
    hudCache.clock = clockText;
    DOM.clock.textContent = clockText;
  }
  if (isBoss !== hudCache.isBoss) {
    hudCache.isBoss = isBoss;
    DOM.clock.classList.toggle('is-boss', isBoss);
    DOM.bossBanner.classList.toggle('is-hidden', !isBoss);
    if (DOM.hordePill) DOM.hordePill.classList.toggle('is-hidden', isBoss);
    if (DOM.comboHud) DOM.comboHud.style.top = isBoss ? '62px' : '10px';
  }

  if (run.kills !== hudCache.kills) {
    hudCache.kills = run.kills;
    DOM.kills.textContent = `${run.kills} KO`;
  }
  const totalGold = (meta.gold || 0) + (run.goldEarned || 0);
  if (totalGold !== hudCache.gold) {
    hudCache.gold = totalGold;
    DOM.gold.textContent = `${totalGold} G`;
  }

  const hpPctNum = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const hpPctStr = `${hpPctNum.toFixed(1)}%`;
  if (hpPctStr !== hudCache.hpPct) {
    hudCache.hpPct = hpPctStr;
    DOM.hpFill.style.width = hpPctStr;
  }
  const hpLow = hpPctNum < 35;
  if (hpLow !== hudCache.hpLow) {
    hudCache.hpLow = hpLow;
    DOM.hpFill.classList.toggle('is-low', hpLow);
  }
  const hpText = `${Math.ceil(p.hp)} / ${p.maxHp}`;
  if (hpText !== hudCache.hpText) {
    hudCache.hpText = hpText;
    DOM.hpText.textContent = hpText;
  }

  if (isBoss) {
    const bName = (run.boss.name || 'SECTOR BOSS').toUpperCase();
    if (bName !== hudCache.bossName) {
      hudCache.bossName = bName;
      DOM.bossName.textContent = bName;
    }
    const bHpText = `${Math.max(0, Math.ceil(run.boss.hp))} / ${run.boss.maxHp}`;
    if (bHpText !== hudCache.bossHpText) {
      hudCache.bossHpText = bHpText;
      DOM.bossHpText.textContent = bHpText;
    }
    const bHpPct = `${Math.max(0, Math.min(100, (run.boss.hp / Math.max(1, run.boss.maxHp)) * 100)).toFixed(1)}%`;
    if (bHpPct !== hudCache.bossHpPct) {
      hudCache.bossHpPct = bHpPct;
      DOM.bossHpFill.style.width = bHpPct;
    }
  } else if (DOM.hordePill) {
    const swarmCount = run.enemies.length;
    const swarmText = `${swarmCount} SWARM`;
    if (swarmText !== hudCache.swarmText) {
      hudCache.swarmText = swarmText;
      DOM.hordePill.textContent = swarmText;
    }
  }

  // Combo & Overdrive indicator
  if (DOM.comboHud) {
    const combo = run.comboCount || 0;
    const showCombo = combo >= 3;
    if (showCombo !== hudCache.comboVisible) {
      hudCache.comboVisible = showCombo;
      DOM.comboHud.classList.toggle('is-hidden', !showCombo);
    }
    if (showCombo) {
      const over = (run.overdriveTimer || 0) > 0;
      if (combo !== hudCache.comboVal) {
        hudCache.comboVal = combo;
        DOM.comboCount.textContent = `${combo}x`;
      }
      if (over !== hudCache.comboOverdrive) {
        hudCache.comboOverdrive = over;
        DOM.comboHud.classList.toggle('is-overdrive', over);
        DOM.comboLabel.textContent = over ? 'OVERDRIVE' : 'COMBO';
      }
      const ratio = over
        ? Math.max(0, Math.min(1, run.overdriveTimer / 7.0))
        : Math.max(0, Math.min(1, (run.comboTimer || 0) / 3.4));
      const scaleStr = `scaleX(${ratio.toFixed(2)})`;
      if (scaleStr !== hudCache.comboBarScale) {
        hudCache.comboBarScale = scaleStr;
        DOM.comboBarFill.style.transform = scaleStr;
      }
    }
  }

  // Edge pulse during Overdrive or Horde Rush
  if (DOM.rushVignette) {
    const rushMode = (run.overdriveTimer || 0) > 0 ? 'overdrive' : (rushEdgeTimer > 0 ? 'rush' : '');
    if (rushMode !== hudCache.rushMode) {
      hudCache.rushMode = rushMode;
      DOM.rushVignette.classList.toggle('is-overdrive', rushMode === 'overdrive');
      DOM.rushVignette.classList.toggle('is-rush', rushMode === 'rush');
    }
  }

  // Dirty-checked slot strip (6 active + 6 passive pips)
  const actEntries = Object.values(run.activeSkills || {});
  let actHtml = '';
  for (let i = 0; i < 6; i++) {
    const sk = actEntries[i];
    if (sk) {
      const starText = sk.isEvo ? 'EVO' : `${sk.stars}★`;
      actHtml += `<div class="slot-pip is-filled ${sk.isEvo ? 'is-evo' : ''}"><span>${shortCode(sk.id)}</span><span class="slot-stars">${starText}</span></div>`;
    } else {
      actHtml += '<div class="slot-pip"><span>-</span></div>';
    }
  }
  if (actHtml !== hudCache.actHtml) {
    hudCache.actHtml = actHtml;
    DOM.activeSlots.innerHTML = actHtml;
  }

  const pasEntries = Object.values(run.passiveSupplies || {});
  let pasHtml = '';
  for (let i = 0; i < 6; i++) {
    const ps = pasEntries[i];
    if (ps) {
      pasHtml += `<div class="slot-pip is-passive"><span>${shortCode(ps.id)}</span><span class="slot-stars">${ps.stars}★</span></div>`;
    } else {
      pasHtml += '<div class="slot-pip"><span>-</span></div>';
    }
  }
  if (pasHtml !== hudCache.pasHtml) {
    hudCache.pasHtml = pasHtml;
    DOM.passiveSlots.innerHTML = pasHtml;
  }
}

function renderDraftModal() {
  const draft = run.pendingDraft;
  if (!draft) {
    if (lastDraftRef !== null) {
      lastDraftRef = null;
      DOM.draftModal.classList.add('is-hidden');
    }
    return;
  }
  if (draft === lastDraftRef) return;
  lastDraftRef = draft;
  DOM.draftModal.classList.remove('is-hidden');
  DOM.draftLvChip.textContent = `LV ${draft.level}`;
  DOM.draftCards.innerHTML = draft.options.map((opt) => {
    const cls = opt.isEvo ? 'is-evo' : opt.slotType === 'passive' ? 'is-passive' : '';
    const tag = opt.isEvo ? '6-STAR EVO' : opt.slotType === 'passive' ? 'SUPPLY' : opt.slotType === 'bonus' ? 'BONUS' : 'WEAPON';
    const stars = opt.isEvo ? '★★★★★★ EVO' : `${'★'.repeat(opt.stars)}${'☆'.repeat(Math.max(0, (opt.maxStars || 5) - opt.stars))}`;
    const hint = opt.evoHint ? `<div class="draft-card-hint">EVO Pair: ${opt.evoHint}</div>` : '';
    return `
      <button type="button" class="draft-card ${cls}" data-draft-id="${opt.id}">
        <div class="draft-card-top">
          <span class="draft-card-title">${opt.name}</span>
          <span class="draft-card-tag">${tag}</span>
        </div>
        <div class="draft-card-stars tabular">${stars}</div>
        <div class="draft-card-desc">${opt.desc}</div>
        ${hint}
      </button>
    `;
  }).join('');

  DOM.draftCards.querySelectorAll('[data-draft-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.getAttribute('data-draft-id');
      chooseDraftOption(run, id);
      survHaptic('light');
      survAudio.playTone(640, 880, 0.08, 'triangle', 0.05);
      renderDraftModal();
      updateHudDom();
    });
  });
}

function renderChestModal() {
  const chest = run.pendingChest;
  if (!chest) {
    if (lastChestRef !== null) {
      lastChestRef = null;
      DOM.chestModal.classList.add('is-hidden');
    }
    return;
  }
  if (chest === lastChestRef) return;
  lastChestRef = chest;
  DOM.chestModal.classList.remove('is-hidden');
  DOM.chestRollsChip.textContent = `x${chest.rolls}`;
  DOM.chestRewards.innerHTML = chest.rewards.map((rw) => {
    const cls = rw.isEvo ? 'is-evo' : rw.slotType === 'passive' ? 'is-passive' : '';
    const tag = rw.isEvo ? 'EVO UNLOCKED' : rw.slotType.toUpperCase();
    return `
      <div class="draft-card ${cls}">
        <div class="draft-card-top">
          <span class="draft-card-title">${rw.name}</span>
          <span class="draft-card-tag">${tag}</span>
        </div>
        <div class="draft-card-desc">${rw.desc}</div>
      </div>
    `;
  }).join('');
}

function renderArmoryModal() {
  const modal = document.getElementById('armory-modal');
  if (modal.classList.contains('is-hidden')) return;

  document.getElementById('armory-meta-sub').textContent =
    `Gold: ${meta.gold} · Blueprints: ${meta.blueprints} · Wins: ${meta.victories}`;

  const wg = document.getElementById('weapon-grid');
  wg.innerHTML = Object.values(PRIMARY_WEAPONS).map((w) => {
    const sel = meta.selectedWeaponId === w.id ? 'is-selected' : '';
    return `
      <button type="button" class="weapon-card ${sel}" data-weapon-id="${w.id}">
        <div class="weapon-name">${w.name}</div>
        <div class="weapon-arch">${w.archetype}</div>
        <div class="weapon-evo">EVO: ${w.evoName}</div>
      </button>
    `;
  }).join('');
  wg.querySelectorAll('[data-weapon-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = selectPrimaryWeapon(meta, btn.getAttribute('data-weapon-id'));
      if (res.ok) {
        meta = res.meta;
        persistSurvivorMeta(meta);
        survHaptic('light');
        renderArmoryModal();
      }
    });
  });

  const cr = document.getElementById('chapter-row');
  cr.innerHTML = CHAPTER_TITLES.map((title, idx) => {
    const chNum = idx + 1;
    const unlocked = chNum <= (meta.highestChapterUnlocked || 1);
    const sel = currentChapter === chNum ? 'is-selected' : '';
    return `<button type="button" class="chapter-btn ${sel}" data-ch="${chNum}" ${unlocked ? '' : 'disabled'}>Ch.${chNum}</button>`;
  }).join('');
  cr.querySelectorAll('[data-ch]').forEach((btn) => {
    btn.addEventListener('click', () => {
      currentChapter = Number(btn.getAttribute('data-ch')) || 1;
      survHaptic('light');
      renderArmoryModal();
    });
  });

  const ul = document.getElementById('armory-upgrades');
  ul.innerHTML = Object.values(ARMORY_UPGRADES).map((up) => {
    const rank = meta.armoryRanks?.[up.id] || 0;
    const maxed = rank >= up.maxRank;
    const goldCost = up.baseCost + rank * up.costStep;
    const bpCost = Math.floor(rank / 2);
    const afford = !maxed && meta.gold >= goldCost && meta.blueprints >= bpCost;
    const btnText = maxed ? 'MAX' : `${goldCost}G${bpCost > 0 ? ` + ${bpCost}BP` : ''}`;
    return `
      <div class="upgrade-row">
        <div class="upgrade-info">
          <div class="upgrade-name">${up.name} (${rank}/${up.maxRank})</div>
          <div class="upgrade-desc">${up.bonusDesc}</div>
        </div>
        <button type="button" class="btn-buy tabular" data-up-key="${up.id}" ${afford ? '' : 'disabled'}>${btnText}</button>
      </div>
    `;
  }).join('');
  ul.querySelectorAll('[data-up-key]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const res = purchaseArmoryUpgrade(meta, btn.getAttribute('data-up-key'));
      if (res.ok) {
        meta = res.meta;
        persistSurvivorMeta(meta);
        survHaptic('medium');
        survAudio.playTone(540, 760, 0.08, 'triangle', 0.05);
        renderArmoryModal();
        updateHudDom();
      }
    });
  });

  const tl = document.getElementById('talent-upgrades');
  if (tl) {
    tl.innerHTML = Object.values(TALENT_UPGRADES).map((up) => {
      const rank = meta.talentRanks?.[up.id] || 0;
      const maxed = rank >= up.maxRank;
      const goldCost = up.baseCost + rank * up.costStep;
      const afford = !maxed && meta.gold >= goldCost;
      const btnText = maxed ? 'MAX' : `${goldCost}G`;
      return `
        <div class="upgrade-row">
          <div class="upgrade-info">
            <div class="upgrade-name">${up.name} (${rank}/${up.maxRank})</div>
            <div class="upgrade-desc">${up.bonusDesc}</div>
          </div>
          <button type="button" class="btn-buy tabular" data-talent-key="${up.id}" ${afford ? '' : 'disabled'}>${btnText}</button>
        </div>
      `;
    }).join('');
    tl.querySelectorAll('[data-talent-key]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const res = purchaseTalentRank(meta, btn.getAttribute('data-talent-key'));
        if (res.ok) {
          meta = res.meta;
          persistSurvivorMeta(meta);
          survHaptic('medium');
          survAudio.playTone(580, 820, 0.08, 'triangle', 0.05);
          renderArmoryModal();
          updateHudDom();
        }
      });
    });
  }
}

function renderSummaryModal() {
  const modal = DOM.summaryModal;
  if (run.runStatus === 'playing') {
    if (lastSummaryKey !== '') {
      lastSummaryKey = '';
      modal.classList.add('is-hidden');
    }
    return;
  }
  if (!summaryRecordedForRun) {
    meta = recordRunSummary(meta, run);
    persistSurvivorMeta(meta);
    summaryRecordedForRun = true;
  }
  if (!DOM.armoryModal.classList.contains('is-hidden') ||
      !DOM.resetModal.classList.contains('is-hidden')) {
    if (lastSummaryKey !== 'hidden_overlay') {
      lastSummaryKey = 'hidden_overlay';
      modal.classList.add('is-hidden');
    }
    return;
  }
  const key = `${run.runStatus}:${run.kills}:${run.chapter}`;
  if (key === lastSummaryKey) return;
  lastSummaryKey = key;
  modal.classList.remove('is-hidden');
  const won = run.runStatus === 'victory';
  document.getElementById('summary-title').textContent = won ? 'SECTOR CLEARED!' : 'SURVIVOR DOWN';
  document.getElementById('summary-sub').textContent = `${run.chapterTitle} (Ch.${run.chapter})`;
  const badge = document.getElementById('summary-badge');
  badge.textContent = won ? 'VICTORY' : 'DEFEAT';
  badge.classList.toggle('is-defeat', !won);

  const goldBonus = (run.goldEarned || 0) + (won ? 280 * run.chapter : 40);
  const bpBonus = (run.blueprintsEarned || 0) + (won ? 3 + run.chapter : 1);
  document.getElementById('summary-stats').innerHTML = `
    <div class="summary-stat"><div class="summary-stat-label">Survived</div><div class="summary-stat-val tabular">${formatClock(run.chapterTime)}</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Kills</div><div class="summary-stat-val tabular">${run.kills}</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Best Streak</div><div class="summary-stat-val amber-text tabular">${run.bestCombo || 0}x</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Loot</div><div class="summary-stat-val tabular">+${goldBonus}G / +${bpBonus}BP</div></div>
  `;

  const entries = Object.entries(run.damageDealt || {}).sort((a, b) => b[1] - a[1]);
  const topDmg = Math.max(1, entries[0]?.[1] || 1);
  document.getElementById('summary-dmg-bars').innerHTML = entries.slice(0, 6).map(([id, dmg]) => {
    const label = PRIMARY_WEAPONS[id]?.name || ACTIVE_SKILLS[id]?.name || (id === 'destroyer' ? 'Destroyer EVO' : id);
    const pct = Math.min(100, Math.round((dmg / topDmg) * 100));
    return `
      <div class="dmg-row">
        <div class="dmg-row-head"><span>${label}</span><span class="tabular">${dmg.toLocaleString()}</span></div>
        <div class="dmg-bar-track"><div class="dmg-bar-fill" style="width:${pct}%"></div></div>
      </div>
    `;
  }).join('');
}

function startFreshRun() {
  summaryRecordedForRun = false;
  floatingStick = null;
  run = createSurvivorRunState({ meta, chapter: currentChapter, seed: Date.now() & 0xffff });
  DOM.armoryModal.classList.add('is-hidden');
  DOM.summaryModal.classList.add('is-hidden');
  DOM.draftModal.classList.add('is-hidden');
  DOM.chestModal.classList.add('is-hidden');
  resetHudAndModalCaches();
  if (typeof resetVfxAndCamera === 'function') resetVfxAndCamera();
  updateHudDom();
}

// Button handlers
document.getElementById('btn-armory').addEventListener('click', () => {
  document.getElementById('armory-modal').classList.remove('is-hidden');
  renderArmoryModal();
});
document.getElementById('btn-close-armory').addEventListener('click', () => {
  document.getElementById('armory-modal').classList.add('is-hidden');
});
document.getElementById('btn-deploy-run').addEventListener('click', () => {
  survHaptic('medium');
  startFreshRun();
});
document.getElementById('btn-claim-chest').addEventListener('click', () => {
  claimSupplyChest(run);
  survHaptic('light');
  renderChestModal();
  updateHudDom();
});
document.getElementById('btn-summary-replay').addEventListener('click', () => {
  survHaptic('medium');
  startFreshRun();
});
document.getElementById('btn-summary-armory').addEventListener('click', () => {
  document.getElementById('summary-modal').classList.add('is-hidden');
  document.getElementById('armory-modal').classList.remove('is-hidden');
  renderArmoryModal();
});

const audioBtn = document.getElementById('btn-audio');
audioBtn.addEventListener('click', () => {
  survAudio.enabled = !survAudio.enabled;
  audioBtn.classList.toggle('is-off', !survAudio.enabled);
  audioBtn.textContent = survAudio.enabled ? 'SFX' : 'MUTE';
});

const hapBtn = document.getElementById('btn-haptics');
hapBtn.addEventListener('click', () => {
  survHapticsEnabled = !survHapticsEnabled;
  hapBtn.classList.toggle('is-off', !survHapticsEnabled);
});

document.getElementById('btn-reset-save').addEventListener('click', () => {
  document.getElementById('reset-modal').classList.remove('is-hidden');
});
document.getElementById('btn-reset-cancel').addEventListener('click', () => {
  document.getElementById('reset-modal').classList.add('is-hidden');
});
document.getElementById('btn-reset-confirm').addEventListener('click', () => {
  meta = createInitialSurvivorMeta();
  currentChapter = 1;
  persistSurvivorMeta(meta);
  document.getElementById('reset-modal').classList.add('is-hidden');
  startFreshRun();
});

// Save Backup (Export / Import JSON)
const backupModal = document.getElementById('backup-modal');
const backupTitle = document.getElementById('backup-title');
const backupSub = document.getElementById('backup-sub');
const backupTextarea = document.getElementById('backup-textarea');
const backupStatus = document.getElementById('backup-status');
const backupExportActions = document.getElementById('backup-export-actions');
const backupImportActions = document.getElementById('backup-import-actions');
const backupFileInput = document.getElementById('backup-file-input');

function setBackupStatus(msg, isError = false) {
  if (!backupStatus) return;
  if (!msg) {
    backupStatus.classList.add('is-hidden');
    backupStatus.textContent = '';
    return;
  }
  backupStatus.textContent = msg;
  backupStatus.classList.toggle('is-error', isError);
  backupStatus.classList.remove('is-hidden');
}

function openBackupModal(mode) {
  if (!backupModal) return;
  setBackupStatus('');
  const isExport = mode === 'export';
  backupTitle.textContent = isExport ? 'EXPORT SAVE' : 'IMPORT SAVE';
  backupSub.textContent = isExport
    ? 'Copy, share, or download your offline JSON progress.'
    : 'Paste exported JSON or load a .json backup file.';
  backupExportActions.classList.toggle('is-hidden', !isExport);
  backupImportActions.classList.toggle('is-hidden', isExport);
  backupTextarea.readOnly = isExport;
  if (isExport) {
    try {
      backupTextarea.value = JSON.stringify(JSON.parse(serializeSurvivorSave(meta)), null, 2);
    } catch {
      backupTextarea.value = serializeSurvivorSave(meta);
    }
  } else {
    backupTextarea.value = '';
  }
  backupModal.classList.remove('is-hidden');
}

document.getElementById('btn-export-save').addEventListener('click', () => {
  survHaptic('light');
  openBackupModal('export');
});

document.getElementById('btn-import-save').addEventListener('click', () => {
  survHaptic('light');
  openBackupModal('import');
});

document.getElementById('btn-close-backup').addEventListener('click', () => {
  backupModal.classList.add('is-hidden');
});

document.getElementById('btn-backup-copy').addEventListener('click', async () => {
  const payload = backupTextarea.value;
  let copied = false;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.copyText === 'function') {
      copied = Boolean(window.AndroidBridge.copyText(payload));
    }
  } catch {}
  if (!copied && navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
    try {
      await navigator.clipboard.writeText(payload);
      copied = true;
    } catch {}
  }
  if (!copied) {
    try {
      backupTextarea.focus();
      backupTextarea.select();
      copied = document.execCommand('copy');
    } catch {}
  }
  if (copied) {
    survHaptic('light');
    setBackupStatus('Save JSON copied to clipboard.');
  } else {
    setBackupStatus('Select all and copy manually from the box above.', true);
  }
});

document.getElementById('btn-backup-share').addEventListener('click', () => {
  const payload = backupTextarea.value;
  let shared = false;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.shareText === 'function') {
      shared = Boolean(window.AndroidBridge.shareText('Outbreak Protocol Save Backup', payload));
    }
  } catch {}
  if (shared) {
    survHaptic('light');
    setBackupStatus('Opened Android share sheet.');
    return;
  }
  try {
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'outbreak-protocol-save.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setBackupStatus('Downloaded outbreak-protocol-save.json.');
  } catch {
    setBackupStatus('Share/download unavailable; use Copy JSON instead.', true);
  }
});

document.getElementById('btn-backup-file').addEventListener('click', () => {
  backupFileInput.value = '';
  backupFileInput.click();
});

backupFileInput.addEventListener('change', () => {
  const file = backupFileInput.files && backupFileInput.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    backupTextarea.value = String(reader.result || '');
    setBackupStatus(`Loaded ${file.name}. Tap Import Save to apply.`);
  };
  reader.onerror = () => {
    setBackupStatus('Could not read the selected file.', true);
  };
  reader.readAsText(file);
});

document.getElementById('btn-backup-apply').addEventListener('click', () => {
  const res = parseSurvivorSaveImport(backupTextarea.value);
  if (!res.ok) {
    survHaptic('light');
    setBackupStatus(res.error, true);
    return;
  }
  meta = res.meta;
  currentChapter = Math.min(currentChapter, meta.highestChapterUnlocked || 1);
  persistSurvivorMeta(meta);
  survHaptic('medium');
  survAudio.playChime();
  renderArmoryModal();
  updateHudDom();
  setBackupStatus(`Imported! Gold: ${meta.gold} · BP: ${meta.blueprints} · Wins: ${meta.victories}`);
});

window.addEventListener('apk-lifecycle', (e) => {
  if (e.detail === 'pause') {
    survAudio.pausedByLifecycle = true;
    keysDown.clear();
    floatingStick = null;
    persistSurvivorMeta(meta);
  } else if (e.detail === 'resume') {
    survAudio.pausedByLifecycle = false;
  }
});

window.__handleAndroidBack = () => {
  for (const id of ['backup-modal', 'reset-modal', 'armory-modal']) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains('is-hidden')) {
      el.classList.add('is-hidden');
      return 'handled';
    }
  }
  return 'exit';
};

const hitScratch = typeof document !== 'undefined' ? document.createElement('canvas') : null;
const hitScratchCtx = hitScratch ? hitScratch.getContext('2d') : null;

// Pre-baked offscreen radial glow stamps (eliminates createRadialGradient during gameplay)
function makeGlowStamp(size, stops) {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const gctx = c.getContext('2d');
  const half = size / 2;
  const grad = gctx.createRadialGradient(half, half, size * 0.04, half, half, half);
  for (let i = 0; i < stops.length; i++) {
    grad.addColorStop(stops[i][0], stops[i][1]);
  }
  gctx.fillStyle = grad;
  gctx.fillRect(0, 0, size, size);
  return c;
}

const STAMP_VORTEX = makeGlowStamp(128, [
  [0, 'rgba(2, 6, 23, 0.94)'],
  [0.55, 'rgba(56, 189, 248, 0.28)'],
  [1, 'rgba(14, 165, 233, 0)']
]);
const STAMP_DOME = makeGlowStamp(128, [
  [0, 'rgba(2, 6, 23, 0.88)'],
  [0.55, 'rgba(14, 165, 233, 0.45)'],
  [1, 'rgba(14, 165, 233, 0)']
]);
const STAMP_MOLOTOV = makeGlowStamp(128, [
  [0, 'rgba(245, 158, 11, 0.52)'],
  [0.65, 'rgba(234, 88, 12, 0.22)'],
  [1, 'rgba(220, 38, 38, 0)']
]);
const STAMP_FUEL = makeGlowStamp(128, [
  [0, 'rgba(56, 189, 248, 0.54)'],
  [0.65, 'rgba(14, 165, 233, 0.24)'],
  [1, 'rgba(2, 132, 199, 0)']
]);
const STAMP_ELITE_HALO = makeGlowStamp(96, [
  [0, 'rgba(251, 191, 36, 0.55)'],
  [0.55, 'rgba(245, 158, 11, 0.20)'],
  [1, 'rgba(245, 158, 11, 0)']
]);
const STAMP_OVERDRIVE_AURA = makeGlowStamp(128, [
  [0, 'rgba(253, 224, 71, 0.48)'],
  [0.55, 'rgba(245, 158, 11, 0.22)'],
  [1, 'rgba(245, 158, 11, 0)']
]);
const STAMP_BLAST = makeGlowStamp(128, [
  [0, 'rgba(254, 249, 195, 0.78)'],
  [0.45, 'rgba(249, 115, 22, 0.48)'],
  [1, 'rgba(220, 38, 38, 0)']
]);

let streetPattern = null;
let streetTileReady = false;
function ensureStreetPattern(ctx) {
  if (streetTileReady) return streetPattern;
  const img = getReadyImg('street');
  if (!img) return null;
  const tilePx = 280;
  const off = document.createElement('canvas');
  off.width = tilePx;
  off.height = tilePx;
  const octx = off.getContext('2d');
  octx.drawImage(img, 0, 0, tilePx, tilePx);
  // Bake subtle night street tint directly into tile so we skip a full-screen fillRect every frame
  octx.fillStyle = 'rgba(7, 11, 18, 0.38)';
  octx.fillRect(0, 0, tilePx, tilePx);
  streetPattern = ctx.createPattern(off, 'repeat');
  streetTileReady = Boolean(streetPattern);
  return streetPattern;
}

function ensureVignetteCanvas(w, h) {
  const key = `${w}x${h}`;
  if (vignetteCanvas && vignetteKey === key) return vignetteCanvas;
  vignetteKey = key;
  vignetteCanvas = document.createElement('canvas');
  vignetteCanvas.width = w;
  vignetteCanvas.height = h;
  const vctx = vignetteCanvas.getContext('2d');
  const vg = vctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.36, w / 2, h / 2, Math.max(w, h) * 0.74);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(5,8,14,0.56)');
  vctx.fillStyle = vg;
  vctx.fillRect(0, 0, w, h);
  return vignetteCanvas;
}

// Zero-GC ring buffers for massive-massacre VFX
const DECAL_MAX = 150;
const decals = new Array(DECAL_MAX);
let decalCursor = 0;
let decalActive = 0;
for (let i = 0; i < DECAL_MAX; i++) {
  decals[i] = { active: false, x: 0, y: 0, r: 0, life: 0, maxLife: 1, kind: 0 };
}

function spawnDecal(x, y, r, maxLife, kind) {
  const d = decals[decalCursor];
  decalCursor = (decalCursor + 1) % DECAL_MAX;
  if (!d.active) decalActive++;
  d.active = true;
  d.x = x;
  d.y = y;
  d.r = r;
  d.life = maxLife;
  d.maxLife = maxLife;
  d.kind = kind; // 0=splatter, 1=scorch, 2=acid
}

const PARTICLE_MAX = 420;
const particles = new Array(PARTICLE_MAX);
let particleCursor = 0;
let particleActive = 0;
for (let i = 0; i < PARTICLE_MAX; i++) {
  particles[i] = { active: false, x: 0, y: 0, vx: 0, vy: 0, size: 2, life: 0, maxLife: 0.3, color: '#fde047', kind: 0 };
}

function spawnParticle(x, y, vx, vy, size, maxLife, color, kind = 0) {
  const pt = particles[particleCursor];
  particleCursor = (particleCursor + 1) % PARTICLE_MAX;
  if (!pt.active) particleActive++;
  pt.active = true;
  pt.x = x;
  pt.y = y;
  pt.vx = vx;
  pt.vy = vy;
  pt.size = size;
  pt.life = maxLife;
  pt.maxLife = maxLife;
  pt.color = color;
  pt.kind = kind; // 0=dot, 1=spark, 2=ring
}

const DMG_MAX = 85;
const dmgNums = new Array(DMG_MAX);
let dmgCursor = 0;
let dmgActive = 0;
for (let i = 0; i < DMG_MAX; i++) {
  dmgNums[i] = { active: false, x: 0, y: 0, vy: -1.6, text: '', life: 0, maxLife: 0.55, crit: false };
}

function spawnDmgNum(x, y, amount, crit) {
  const dn = dmgNums[dmgCursor];
  dmgCursor = (dmgCursor + 1) % DMG_MAX;
  if (!dn.active) dmgActive++;
  dn.active = true;
  dn.x = x + (Math.random() - 0.5) * 0.45;
  dn.y = y - 0.9;
  dn.vy = crit ? -2.4 : -1.7;
  dn.text = String(amount);
  dn.life = crit ? 0.62 : 0.46;
  dn.maxLife = dn.life;
  dn.crit = crit;
}

// Smoothed camera, shake trauma, eased sprite facing/lean & fixed-timestep accumulator
let camX = run.player.x;
let camY = run.player.y;
let camInit = false;
let shakeTrauma = 0;
let shakeOffsetX = 0;
let shakeOffsetY = 0;
let heroFlipScale = 1;
let heroLean = 0;
let dustTimer = 0;
let muzzleFlash = null;
let physAccumulator = 0;
let lastFrameTs = 0;
let fpsEma = 60;
const sortedActors = [];
const HERO_SENTINEL = { __isHero: true };

function resetVfxAndCamera() {
  for (let i = 0; i < DECAL_MAX; i++) decals[i].active = false;
  for (let i = 0; i < PARTICLE_MAX; i++) particles[i].active = false;
  for (let i = 0; i < DMG_MAX; i++) dmgNums[i].active = false;
  decalActive = 0;
  particleActive = 0;
  dmgActive = 0;
  camX = run.player.x;
  camY = run.player.y;
  camInit = true;
  shakeTrauma = 0;
  rushEdgeTimer = 0;
  heroFlipScale = 1;
  heroLean = 0;
  muzzleFlash = null;
  physAccumulator = 0;
}

window.__OUTBREAK_FX__ = () => ({
  decals: decalActive,
  particles: particleActive,
  dmgNums: dmgActive,
  enemies: run.enemies.length,
  camX: Number(camX.toFixed(2)),
  camY: Number(camY.toFixed(2)),
  fps: Math.round(fpsEma)
});

function addShake(amount) {
  shakeTrauma = Math.min(1, shakeTrauma + amount);
}

function updateVfx(dt) {
  if (rushEdgeTimer > 0) rushEdgeTimer = Math.max(0, rushEdgeTimer - dt);

  if (muzzleFlash) {
    muzzleFlash.life -= dt;
    if (muzzleFlash.life <= 0) muzzleFlash = null;
  }

  for (let i = 0; i < DECAL_MAX; i++) {
    const d = decals[i];
    if (!d.active) continue;
    d.life -= dt;
    if (d.life <= 0) { d.active = false; decalActive--; }
  }

  const damp = Math.pow(0.88, dt * 60);
  for (let i = 0; i < PARTICLE_MAX; i++) {
    const pt = particles[i];
    if (!pt.active) continue;
    pt.life -= dt;
    if (pt.life <= 0) { pt.active = false; particleActive--; continue; }
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vx *= damp;
    pt.vy *= damp;
  }

  for (let i = 0; i < DMG_MAX; i++) {
    const dn = dmgNums[i];
    if (!dn.active) continue;
    dn.life -= dt;
    if (dn.life <= 0) { dn.active = false; dmgActive--; continue; }
    dn.y += dn.vy * dt;
    dn.vy *= Math.pow(0.92, dt * 60);
  }

  // Smooth footstep dust & Overdrive golden embers
  const p = run.player;
  const speedSq = p.vx * p.vx + p.vy * p.vy;
  if (speedSq > 0.2 || (run.overdriveTimer || 0) > 0) {
    dustTimer -= dt;
    if (dustTimer <= 0) {
      if ((run.overdriveTimer || 0) > 0) {
        const ang = Math.random() * Math.PI * 2;
        spawnParticle(
          p.x + Math.cos(ang) * 0.45,
          p.y + Math.sin(ang) * 0.25,
          Math.cos(ang) * 0.9,
          -1.8 - Math.random() * 1.4,
          2.6 + Math.random() * 1.8,
          0.38,
          Math.random() < 0.5 ? '#fde047' : '#f59e0b',
          0
        );
        dustTimer = 0.045;
      } else {
        spawnParticle(
          p.x + (Math.random() - 0.5) * 0.35,
          p.y + 0.1,
          -p.vx * 0.16 + (Math.random() - 0.5) * 0.7,
          -p.vy * 0.16 - 0.4,
          2.4 + Math.random() * 1.8,
          0.28,
          'rgba(148, 163, 184, 0.55)',
          0
        );
        dustTimer = 0.09;
      }
    }
  }

  // Eased horizontal facing flip & subtle velocity banking tilt
  const targetFlip = p.facingX < -0.1 ? -1 : 1;
  heroFlipScale += (targetFlip - heroFlipScale) * (1 - Math.exp(-16 * dt));
  const targetLean = Math.max(-0.14, Math.min(0.14, p.vx * 0.024));
  heroLean += (targetLean - heroLean) * (1 - Math.exp(-14 * dt));

  // Smooth critically-damped camera with subtle velocity look-ahead
  if (!camInit) {
    camX = p.x;
    camY = p.y;
    camInit = true;
  }
  const leadX = p.vx * 0.18;
  const leadY = p.vy * 0.18;
  const follow = 1 - Math.exp(-9.5 * dt);
  camX += (p.x + leadX - camX) * follow;
  camY += (p.y + leadY - camY) * follow;

  // Decaying screen-shake trauma
  if (shakeTrauma > 0) {
    const mag = shakeTrauma * shakeTrauma * 9.5;
    shakeOffsetX = (Math.random() * 2 - 1) * mag;
    shakeOffsetY = (Math.random() * 2 - 1) * mag;
    shakeTrauma = Math.max(0, shakeTrauma - dt * 2.8);
  } else {
    shakeOffsetX = 0;
    shakeOffsetY = 0;
  }
}

function consumeEngineEvents() {
  const evs = run.events;
  if (!evs || evs.length === 0) return;
  let dmgSpawnedThisTick = 0;
  for (let i = 0; i < evs.length; i++) {
    const ev = evs[i];
    if (ev.type === 'fxHit') {
      if (dmgSpawnedThisTick < 5 && (ev.crit || Math.random() < 0.45)) {
        spawnDmgNum(ev.x, ev.y, ev.amount, ev.crit);
        dmgSpawnedThisTick++;
      }
      if (Math.random() < 0.45) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 3.8;
        spawnParticle(ev.x, ev.y - 0.35, Math.cos(ang) * spd, Math.sin(ang) * spd, ev.crit ? 3.2 : 2.1, 0.22, ev.crit ? '#fde047' : '#fb923c', 1);
      }
    } else if (ev.type === 'fxDeath') {
      const isSpit = ev.kind === 'spitter';
      const isBig = ev.kind === 'boss' || ev.kind === 'elite';
      spawnDecal(ev.x, ev.y, isBig ? 0.95 : 0.48 + Math.random() * 0.2, 6.5, isSpit ? 2 : 0);
      const count = isBig ? 14 : 4;
      const col = isSpit ? '#4ade80' : (isBig ? '#fbbf24' : '#ef4444');
      for (let k = 0; k < count; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (isBig ? 2.5 : 1.5) + Math.random() * (isBig ? 6.5 : 4.2);
        spawnParticle(ev.x, ev.y - 0.25, Math.cos(ang) * spd, Math.sin(ang) * spd, isBig ? 4.2 : 2.6 + Math.random() * 1.4, isBig ? 0.48 : 0.3, k % 2 === 0 ? col : '#991b1b', 0);
      }
      if (isBig) addShake(0.45);
    } else if (ev.type === 'fxShot') {
      muzzleFlash = { x: ev.x, y: ev.y, ang: ev.ang, heavy: ev.heavy, life: 0.065 };
      if (ev.heavy) addShake(0.14);
      // Tiny brass shell casing spark
      const backAng = ev.ang + Math.PI * 0.65 + (Math.random() - 0.5) * 0.4;
      spawnParticle(ev.x, ev.y - 0.2, Math.cos(backAng) * 3.4, Math.sin(backAng) * 3.4, 2.1, 0.26, '#fde047', 1);
    } else if (ev.type === 'fxBlast') {
      spawnDecal(ev.x, ev.y, ev.radius * 0.72, 7.5, 1);
      spawnParticle(ev.x, ev.y, 0, 0, ev.radius * PX_PER_UNIT, 0.26, ev.kind === 'lightning' ? '#7dd3fc' : '#fb923c', 2);
      const count = ev.kind === 'lightning' ? 7 : 11;
      for (let k = 0; k < count; k++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.5 + Math.random() * 6.5;
        spawnParticle(ev.x, ev.y, Math.cos(ang) * spd, Math.sin(ang) * spd, 3.2 + Math.random() * 2.2, 0.36, ev.kind === 'lightning' ? '#bae6fd' : '#f97316', 1);
      }
      addShake(ev.kind === 'lightning' ? 0.22 : 0.38);
    } else if (ev.type === 'hordeRush') {
      rushEdgeTimer = 4.2;
      addShake(0.42);
      survAudio.playTone(170, 82, 0.32, 'sawtooth', 0.06);
      survHaptic('double');
      showEventToast(`${ev.label} (${ev.count}+)`, 2.5);
    } else if (ev.type === 'overdrive') {
      addShake(0.35);
      survAudio.playChime();
      survHaptic('double');
      showEventToast(`OVERDRIVE! ${ev.streak}x STREAK`, 2.2);
    } else if (ev.type === 'levelUp') {
      survAudio.playChime();
      survHaptic('light');
    } else if (ev.type === 'bossSpawn') {
      addShake(0.65);
      survAudio.playTone(140, 65, 0.35, 'sawtooth', 0.06);
      survHaptic('double');
      showEventToast(`BOSS LOCKDOWN: ${ev.name}`, 2.6);
    } else if (ev.type === 'bossDefeated') {
      addShake(0.8);
      survAudio.playChime();
      survHaptic('double');
    } else if (ev.type === 'magnetPulse') {
      showEventToast('MAGNET SURGE!', 1.5);
    } else if (ev.type === 'bombBlast') {
      addShake(0.95);
      spawnParticle(run.player.x, run.player.y, 0, 0, 260, 0.38, '#fde047', 2);
      survAudio.playTone(120, 40, 0.25, 'sawtooth', 0.07);
      survHaptic('heavy');
      showEventToast('AIRSTRIKE CLEARED!', 1.5);
    } else if (ev.type === 'playerHit') {
      addShake(0.45);
      survHaptic('light');
    }
  }
}

// Pre-baked flipped & white hit-flash sprite caches (zero per-enemy hitScratch copies or scale transforms!)
const spriteVariantCache = new Map();
function getSpriteVariant(key, img, heightPx, flip, flash) {
  const hBucket = Math.round(heightPx);
  const ck = `${key}:${hBucket}`;
  let entry = spriteVariantCache.get(ck);
  if (!entry) {
    const wPx = Math.max(1, Math.round(hBucket * (img.naturalWidth / img.naturalHeight)));
    const makeCanvas = (doFlip, doFlash) => {
      const c = document.createElement('canvas');
      c.width = wPx;
      c.height = hBucket;
      const g = c.getContext('2d');
      if (doFlip) {
        g.translate(wPx, 0);
        g.scale(-1, 1);
      }
      g.drawImage(img, 0, 0, wPx, hBucket);
      if (doFlash) {
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = 'source-atop';
        g.fillStyle = 'rgba(255, 255, 255, 0.72)';
        g.fillRect(0, 0, wPx, hBucket);
      }
      return c;
    };
    entry = {
      wPx,
      hPx: hBucket,
      normal: makeCanvas(false, false),
      flipped: makeCanvas(true, false),
      flash: makeCanvas(false, true),
      flippedFlash: makeCanvas(true, true)
    };
    spriteVariantCache.set(ck, entry);
  }
  const c = flash > 0 ? (flip ? entry.flippedFlash : entry.flash) : (flip ? entry.flipped : entry.normal);
  return { c, wPx: entry.wPx, hPx: entry.hPx };
}

function drawWorldSprite(ctx, img, sx, sy, heightPx, flipScaleX, flash, leanRad) {
  const wPx = heightPx * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  ctx.translate(sx, sy);
  if (leanRad) ctx.rotate(leanRad);
  if (flipScaleX !== 1) ctx.scale(flipScaleX, 1);
  ctx.drawImage(img, -wPx / 2, -heightPx * 0.85, wPx, heightPx);
  ctx.restore();
}

function renderCanvasWorld(alpha) {
  if (!canvas || !canvasCtx) return;
  const ctx = canvasCtx;
  const w = canvasMetrics.width;
  const h = canvasMetrics.height;
  const dpr = canvasMetrics.dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const p = run.player;
  const pIx = p.prevX !== undefined ? p.prevX + (p.x - p.prevX) * alpha : p.x;
  const pIy = p.prevY !== undefined ? p.prevY + (p.y - p.prevY) * alpha : p.y;

  const viewCamX = camX + shakeOffsetX / PX_PER_UNIT;
  const viewCamY = camY + shakeOffsetY / PX_PER_UNIT;
  const halfW = w * 0.5;
  const halfH = h * 0.5;
  const cullMarginX = halfW / PX_PER_UNIT + 2.4;
  const cullMarginY = halfH / PX_PER_UNIT + 3.2;

  // 1. Pre-baked night street tile pattern (single fillRect instead of many drawImage calls!)
  const pat = ensureStreetPattern(ctx);
  if (pat) {
    const tilePx = 280;
    const offX = ((-viewCamX * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    const offY = ((-viewCamY * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    ctx.save();
    ctx.translate(offX - tilePx, offY - tilePx);
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w + tilePx * 2, h + tilePx * 2);
    ctx.restore();
  } else {
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, w, h);
  }

  // 1b. Ground decals (fading splatters & blast craters)
  if (decalActive > 0) {
    for (let i = 0; i < DECAL_MAX; i++) {
      const d = decals[i];
      if (!d.active) continue;
      if (Math.abs(d.x - viewCamX) > cullMarginX || Math.abs(d.y - viewCamY) > cullMarginY) continue;
      const sx = halfW + (d.x - viewCamX) * PX_PER_UNIT;
      const sy = halfH + (d.y - viewCamY) * PX_PER_UNIT;
      const rPx = d.r * PX_PER_UNIT;
      const fade = Math.min(1, d.life / Math.max(0.01, d.maxLife * 0.35));
      ctx.globalAlpha = fade * (d.kind === 1 ? 0.55 : 0.42);
      ctx.fillStyle = d.kind === 1 ? '#090d14' : (d.kind === 2 ? '#166534' : '#7f1d1d');
      ctx.beginPath();
      ctx.ellipse(sx, sy, rPx, rPx * 0.62, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // 2. Boss Cage Electrified Fence & Ground Telegraphs
  if (run.bossCage) {
    const cg = run.bossCage;
    const tlx = halfW + (cg.cx - cg.halfW - viewCamX) * PX_PER_UNIT;
    const tly = halfH + (cg.cy - cg.halfH - viewCamY) * PX_PER_UNIT;
    const brx = halfW + (cg.cx + cg.halfW - viewCamX) * PX_PER_UNIT;
    const bry = halfH + (cg.cy + cg.halfH - viewCamY) * PX_PER_UNIT;
    ctx.save();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
    ctx.fillRect(0, 0, w, Math.max(0, tly));
    ctx.fillRect(0, bry, w, Math.max(0, h - bry));
    ctx.fillRect(0, Math.max(0, tly), Math.max(0, tlx), Math.max(0, bry - tly));
    ctx.fillRect(brx, Math.max(0, tly), Math.max(0, w - brx), Math.max(0, bry - tly));
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 3.5;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(tlx, tly, brx - tlx, bry - tly);
    ctx.setLineDash([]);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(tlx - 5, tly - 5, 10, 10);
    ctx.fillRect(brx - 5, tly - 5, 10, 10);
    ctx.fillRect(tlx - 5, bry - 5, 10, 10);
    ctx.fillRect(brx - 5, bry - 5, 10, 10);
    ctx.restore();
  }

  if (run.boss && run.boss.telegraph) {
    const b = run.boss;
    const bx = halfW + (b.x - viewCamX) * PX_PER_UNIT;
    const by = halfH + (b.y - viewCamY) * PX_PER_UNIT;
    const tx = halfW + (b.telegraph.tx - viewCamX) * PX_PER_UNIT;
    const ty = halfH + (b.telegraph.ty - viewCamY) * PX_PER_UNIT;
    ctx.save();
    if (b.telegraph.kind === 'charge') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.72)';
      ctx.lineWidth = 20;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(tx, ty); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.78)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bx, by, 58, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Persistent Zones (using pre-baked radial glow stamps — zero per-frame gradients!)
  for (let i = 0; i < run.zones.length; i++) {
    const z = run.zones[i];
    if (Math.abs(z.x - viewCamX) > cullMarginX + z.radius || Math.abs(z.y - viewCamY) > cullMarginY + z.radius) continue;
    const sx = halfW + (z.x - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (z.y - viewCamY) * PX_PER_UNIT;
    const rPx = z.radius * PX_PER_UNIT;
    const dPx = rPx * 2;
    if (z.kind === 'vortex' || z.kind === 'gloom_nova') {
      const stamp = z.shieldDome ? STAMP_DOME : STAMP_VORTEX;
      if (stamp) ctx.drawImage(stamp, sx - rPx, sy - rPx, dPx, dPx);
      if (z.shieldDome) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.2;
        ctx.beginPath(); ctx.arc(sx, sy, rPx, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (z.kind === 'molotov' || z.kind === 'fuel_barrel') {
      const stamp = z.kind === 'fuel_barrel' ? STAMP_FUEL : STAMP_MOLOTOV;
      if (stamp) ctx.drawImage(stamp, sx - rPx, sy - rPx, dPx, dPx);
    } else if (z.kind === 'lightning') {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy - 125);
      ctx.lineTo(sx - 7, sy - 60);
      ctx.lineTo(sx + 4, sy - 26);
      ctx.lineTo(sx, sy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.beginPath(); ctx.arc(sx, sy, rPx, 0, Math.PI * 2); ctx.fill();
    } else if (z.kind === 'rpg_blast') {
      if (STAMP_BLAST) ctx.drawImage(STAMP_BLAST, sx - rPx, sy - rPx, dPx, dPx);
    }
  }

  // 4. Field Crates & Pickups (culled)
  for (let i = 0; i < run.crates.length; i++) {
    const c = run.crates[i];
    if (Math.abs(c.x - viewCamX) > cullMarginX || Math.abs(c.y - viewCamY) > cullMarginY) continue;
    const sx = halfW + (c.x - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (c.y - viewCamY) * PX_PER_UNIT;
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(sx - 8, sy - 6, 18, 18);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(sx - 9, sy - 9, 18, 18);
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(sx - 9, sy - 9, 18, 18);
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 8); ctx.lineTo(sx + 8, sy + 8);
    ctx.moveTo(sx + 8, sy - 8); ctx.lineTo(sx - 8, sy + 8);
    ctx.stroke();
  }

  // Batch XP gems by color for super low Canvas state switches
  const gemBuckets = { green: [], blue: [], gold: [] };
  for (let i = 0; i < run.pickups.length; i++) {
    const pk = run.pickups[i];
    if (Math.abs(pk.x - viewCamX) > cullMarginX || Math.abs(pk.y - viewCamY) > cullMarginY) continue;
    const sx = halfW + (pk.x - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (pk.y - viewCamY) * PX_PER_UNIT;
    if (pk.kind === 'gem_green') gemBuckets.green.push(sx, sy);
    else if (pk.kind === 'gem_blue') gemBuckets.blue.push(sx, sy);
    else if (pk.kind === 'gem_gold') gemBuckets.gold.push(sx, sy);
    else if (pk.kind === 'magnet') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(sx, sy, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('M', sx, sy + 3);
    } else if (pk.kind === 'meat') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(sx, sy, 6.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('+', sx, sy + 3.2);
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(sx, sy, 7.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.font = '900 8px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('B', sx, sy + 3);
    } else if (pk.kind === 'gold') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  const drawGemBatch = (coords, color, sz) => {
    if (coords.length === 0) return;
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < coords.length; i += 2) {
      const gx = coords[i];
      const gy = coords[i + 1];
      ctx.moveTo(gx, gy - sz);
      ctx.lineTo(gx + sz * 0.8, gy);
      ctx.lineTo(gx, gy + sz);
      ctx.lineTo(gx - sz * 0.8, gy);
      ctx.closePath();
    }
    ctx.fill();
  };
  drawGemBatch(gemBuckets.green, '#10b981', 4.6);
  drawGemBatch(gemBuckets.blue, '#38bdf8', 5.2);
  drawGemBatch(gemBuckets.gold, '#fbbf24', 6.4);

  // 5. Depth-Sorted Enemies & Player Survivor (zero closure allocation!)
  const tNow = performance.now();
  sortedActors.length = 0;
  for (let i = 0; i < run.enemies.length; i++) {
    const e = run.enemies[i];
    if (Math.abs(e.x - viewCamX) > cullMarginX || Math.abs(e.y - viewCamY) > cullMarginY) continue;
    sortedActors.push(e);
  }
  HERO_SENTINEL.y = pIy;
  sortedActors.push(HERO_SENTINEL);
  sortedActors.sort((a, b) => a.y - b.y);

  const imgWalker = getReadyImg('walker');
  const imgSpitter = getReadyImg('spitter');
  const imgBoss = getReadyImg('boss');
  const imgHero = getReadyImg('survivor');
  const heroIsMoving = (Math.abs(p.vx) + Math.abs(p.vy)) > 0.2;

  for (let i = 0; i < sortedActors.length; i++) {
    const a = sortedActors[i];
    if (a === HERO_SENTINEL) {
      const sx = halfW + (pIx - viewCamX) * PX_PER_UNIT;
      const sy = halfH + (pIy - viewCamY) * PX_PER_UNIT;

      // Overdrive blazing golden aura beneath feet
      if ((run.overdriveTimer || 0) > 0 && STAMP_OVERDRIVE_AURA) {
        const pulse = 54 + Math.sin(tNow / 90) * 6;
        ctx.drawImage(STAMP_OVERDRIVE_AURA, sx - pulse, sy - pulse * 0.52, pulse * 2, pulse);
      }

      // Directional aim reticle under feet (decoupled facingDir)
      const ang = Math.atan2(p.facingY, p.facingX);
      ctx.save();
      ctx.translate(sx, sy + 3);
      ctx.rotate(ang);
      ctx.fillStyle = (run.overdriveTimer || 0) > 0 ? '#fde047' : 'rgba(245, 158, 11, 0.9)';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(12, -6);
      ctx.lineTo(15, 0);
      ctx.lineTo(12, 6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.ellipse(sx, sy + 3, 14, 6.5, 0, 0, Math.PI * 2); ctx.fill();

      if (imgHero) {
        const moveBob = heroIsMoving ? Math.sin(tNow / 95) * 2.2 : 0;
        if (p.hitInvuln > 0) ctx.globalAlpha = 0.62;
        drawWorldSprite(ctx, imgHero, sx, sy + moveBob, 46, heroFlipScale, 0, heroLean);
        if (p.hitInvuln > 0) ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(sx, sy - 14, 12, 0, Math.PI * 2); ctx.fill();
      }

      // Hovering autonomous Drones
      if (run.activeSkills.drone_a || run.activeSkills.destroyer) {
        const dx = sx - 20;
        const dy = sy - 36 + Math.sin(tNow / 180) * 2.5;
        ctx.fillStyle = run.activeSkills.destroyer ? '#991b1b' : '#cbd5e1';
        ctx.beginPath(); ctx.arc(dx, dy, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath(); ctx.arc(dx, dy, 2, 0, Math.PI * 2); ctx.fill();
      }
      if (run.activeSkills.drone_b || run.activeSkills.destroyer) {
        const dx = sx + 20;
        const dy = sy - 36 + Math.cos(tNow / 180) * 2.5;
        ctx.fillStyle = run.activeSkills.destroyer ? '#991b1b' : '#1e293b';
        ctx.beginPath(); ctx.arc(dx, dy, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(dx, dy, 2, 0, Math.PI * 2); ctx.fill();
      }

      // Revolver cylinder / reload HUD bar right above survivor
      if (p.primaryWeaponId === 'revolver') {
        const barY = sy - 50;
        if (p.reloadTimer > 0) {
          const prog = 1 - p.reloadTimer / p.reloadDuration;
          ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(sx - 16, barY, 32, 4);
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(sx - 16, barY, 32 * Math.max(0, prog), 4);
        } else {
          for (let ci = 0; ci < p.maxClip; ci++) {
            ctx.fillStyle = ci < p.clipAmmo ? '#fbbf24' : '#334155';
            ctx.fillRect(sx - 14 + ci * 5, barY, 3.5, 3.5);
          }
        }
      }
      continue;
    }

    // Enemy sprite rendering with smooth interpolation & zero shadowBlur
    const ex = a.prevX !== undefined ? a.prevX + (a.x - a.prevX) * alpha : a.x;
    const ey = a.prevY !== undefined ? a.prevY + (a.y - a.prevY) * alpha : a.y;
    const sx = halfW + (ex - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (ey - viewCamY) * PX_PER_UNIT;

    const kind = a.kind;
    const baseH = kind === 'boss' ? 92 : kind === 'elite' ? 54 : kind === 'runner' ? 32 : 38;
    const img = kind === 'boss' ? imgBoss : kind === 'spitter' ? imgSpitter : imgWalker;

    // Ground contact shadow
    ctx.fillStyle = kind === 'runner' ? 'rgba(127, 29, 29, 0.42)' : 'rgba(0,0,0,0.42)';
    ctx.beginPath(); ctx.ellipse(sx, sy + 1.5, baseH * 0.30, baseH * 0.13, 0, 0, Math.PI * 2); ctx.fill();

    // Elite golden aura stamp (10x faster than ctx.shadowBlur!)
    if (kind === 'elite' && STAMP_ELITE_HALO) {
      ctx.drawImage(STAMP_ELITE_HALO, sx - 36, sy - 44, 72, 62);
    }

    if (img) {
      const freq = kind === 'runner' ? 105 : 155;
      const bob = Math.sin(tNow / freq + ex * 2.1) * (kind === 'runner' ? 2.2 : 1.4);
      const vKey = kind === 'boss' ? 'boss' : kind === 'spitter' ? 'spitter' : 'walker';
      const spr = getSpriteVariant(vKey, img, baseH, pIx > ex, a.hitFlash);
      ctx.drawImage(spr.c, sx - spr.wPx * 0.5, sy + bob - spr.hPx * 0.85, spr.wPx, spr.hPx);
    } else {
      ctx.fillStyle = kind === 'boss' ? '#dc2626' : kind === 'runner' ? '#fb7185' : '#f97316';
      ctx.beginPath(); ctx.arc(sx, sy - baseH * 0.3, baseH * 0.3, 0, Math.PI * 2); ctx.fill();
    }

    if (kind === 'elite' && a.hp < a.maxHp) {
      const bw = 38;
      const by = sy - baseH * 0.94;
      ctx.fillStyle = '#0f172a'; ctx.fillRect(sx - bw / 2, by, bw, 4);
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(sx - bw / 2, by, bw * Math.max(0, a.hp / a.maxHp), 4);
    }
  }

  // 6. Spinning Orbiters (Guardian Sawblades)
  for (let i = 0; i < run.orbiters.length; i++) {
    const ob = run.orbiters[i];
    const sx = halfW + (ob.x - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (ob.y - viewCamY) * PX_PER_UNIT;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(tNow * 0.02);
    ctx.fillStyle = ob.evo ? '#f59e0b' : '#38bdf8';
    ctx.beginPath();
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      const rad = k % 2 === 0 ? 11 : 6.8;
      if (k === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.1;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 7. Muzzle Flash Cone
  if (muzzleFlash) {
    const mx = halfW + (muzzleFlash.x - viewCamX) * PX_PER_UNIT;
    const my = halfH + (muzzleFlash.y - viewCamY) * PX_PER_UNIT;
    ctx.save();
    ctx.translate(mx, my - 10);
    ctx.rotate(muzzleFlash.ang);
    ctx.globalAlpha = Math.max(0, muzzleFlash.life / 0.065);
    ctx.fillStyle = muzzleFlash.heavy ? '#fef08a' : '#fde047';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(muzzleFlash.heavy ? 24 : 15, muzzleFlash.heavy ? -10 : -5);
    ctx.lineTo(muzzleFlash.heavy ? 24 : 15, muzzleFlash.heavy ? 10 : 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  // 8. Player Projectiles (interpolated) & Enemy Bullets
  for (let i = 0; i < run.projectiles.length; i++) {
    const pr = run.projectiles[i];
    const px = pr.prevX !== undefined ? pr.prevX + (pr.x - pr.prevX) * alpha : pr.x;
    const py = pr.prevY !== undefined ? pr.prevY + (pr.y - pr.prevY) * alpha : pr.y;
    if (Math.abs(px - viewCamX) > cullMarginX || Math.abs(py - viewCamY) > cullMarginY) continue;
    const sx = halfW + (px - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (py - viewCamY) * PX_PER_UNIT;
    if (pr.kind === 'soccer_ball' || pr.kind === 'quantum_ball') {
      ctx.fillStyle = pr.kind === 'quantum_ball' ? '#22d3ee' : '#f8fafc';
      ctx.beginPath(); ctx.arc(sx, sy, pr.radius * PX_PER_UNIT, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.6; ctx.stroke();
    } else {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(ang);
      if (pr.kind === 'gatling' || pr.kind === 'slug' || pr.kind === 'reaper_slug') {
        ctx.fillStyle = pr.kind === 'reaper_slug' ? '#ef4444' : '#fde047';
        ctx.fillRect(-11, -1.8, 22, 3.6);
      } else if (pr.kind === 'kunai' || pr.kind === 'shuriken') {
        ctx.fillStyle = pr.kind === 'shuriken' ? '#38bdf8' : '#e2e8f0';
        ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-5.5, -3.5); ctx.lineTo(-5.5, 3.5); ctx.closePath(); ctx.fill();
      } else {
        ctx.fillStyle = pr.kind === 'destroyer_missile' ? '#ef4444' : '#fbbf24';
        ctx.fillRect(-5.5, -2, 11, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(1.5, -1.1, 3.5, 2.2);
      }
      ctx.restore();
    }
  }

  for (let i = 0; i < run.enemyProjectiles.length; i++) {
    const ep = run.enemyProjectiles[i];
    if (Math.abs(ep.x - viewCamX) > cullMarginX || Math.abs(ep.y - viewCamY) > cullMarginY) continue;
    const sx = halfW + (ep.x - viewCamX) * PX_PER_UNIT;
    const sy = halfH + (ep.y - viewCamY) * PX_PER_UNIT;
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(sx, sy, 5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.beginPath(); ctx.arc(sx, sy, 2, 0, Math.PI * 2); ctx.fill();
  }

  // 9. Pooled Particles (sparks, death bursts, shockwave rings)
  if (particleActive > 0) {
    for (let i = 0; i < PARTICLE_MAX; i++) {
      const pt = particles[i];
      if (!pt.active) continue;
      if (Math.abs(pt.x - viewCamX) > cullMarginX + 4 || Math.abs(pt.y - viewCamY) > cullMarginY + 4) continue;
      const sx = halfW + (pt.x - viewCamX) * PX_PER_UNIT;
      const sy = halfH + (pt.y - viewCamY) * PX_PER_UNIT;
      const t = pt.life / pt.maxLife;
      ctx.globalAlpha = Math.max(0, t);
      if (pt.kind === 2) {
        ctx.strokeStyle = pt.color;
        ctx.lineWidth = 3.5 * t + 1;
        ctx.beginPath();
        ctx.arc(sx, sy, pt.size * (1.25 - t * 0.9), 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = pt.color;
        const r = Math.max(1, pt.size * (pt.kind === 1 ? 1 : t));
        ctx.fillRect(sx - r * 0.5, sy - r * 0.5, r, r);
      }
    }
    ctx.globalAlpha = 1;
  }

  // 10. Pooled Floating Damage Numbers
  if (dmgActive > 0) {
    ctx.textAlign = 'center';
    for (let i = 0; i < DMG_MAX; i++) {
      const dn = dmgNums[i];
      if (!dn.active) continue;
      if (Math.abs(dn.x - viewCamX) > cullMarginX || Math.abs(dn.y - viewCamY) > cullMarginY) continue;
      const sx = halfW + (dn.x - viewCamX) * PX_PER_UNIT;
      const sy = halfH + (dn.y - viewCamY) * PX_PER_UNIT;
      const t = dn.life / dn.maxLife;
      ctx.globalAlpha = Math.min(1, t * 1.4);
      ctx.font = dn.crit ? '900 13px system-ui, sans-serif' : '800 10px system-ui, sans-serif';
      ctx.fillStyle = '#090d14';
      ctx.fillText(dn.text, sx + 1, sy + 1);
      ctx.fillStyle = dn.crit ? '#fde047' : '#f8fafc';
      ctx.fillText(dn.text, sx, sy);
    }
    ctx.globalAlpha = 1;
  }

  // 11. Cached Ambient Vignette (single drawImage!)
  const vig = ensureVignetteCanvas(w, h);
  if (vig) ctx.drawImage(vig, 0, 0, w, h);

  // 12. Floating 1-Thumb Virtual Stick Overlay
  if (floatingStick) {
    const { originX, originY, curX, curY, maxR } = floatingStick;
    const dx = curX - originX;
    const dy = curY - originY;
    const d = Math.hypot(dx, dy);
    const cd = Math.min(maxR, d);
    const kx = d > 1 ? originX + (dx / d) * cd : originX;
    const ky = d > 1 ? originY + (dy / d) * cd : originY;
    ctx.save();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
    ctx.fillStyle = 'rgba(15, 23, 42, 0.35)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(originX, originY, maxR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.88)';
    ctx.beginPath(); ctx.arc(kx, ky, 18, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

function tickFrame(ts) {
  const rawDt = lastFrameTs ? (ts - lastFrameTs) / 1000 : FIXED_DT;
  const dt = Math.min(0.06, Math.max(0.001, rawDt));
  lastFrameTs = ts;
  fpsEma = fpsEma * 0.92 + (1 / Math.max(0.004, rawDt)) * 0.08;

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0 && DOM.eventToast) {
      DOM.eventToast.classList.add('is-hidden');
    }
  }

  const armoryOpen = !DOM.armoryModal.classList.contains('is-hidden');
  const resetOpen = !DOM.resetModal.classList.contains('is-hidden');
  const playing = !armoryOpen && !resetOpen && run.runStatus === 'playing' && !run.pendingDraft && !run.pendingChest;

  let alpha = 1;
  if (playing) {
    physAccumulator += dt;
    const input = computeInputVector();
    const viewHalfW = Math.max(7.5, canvasMetrics.width / (2 * PX_PER_UNIT));
    const viewHalfH = Math.max(12.0, canvasMetrics.height / (2 * PX_PER_UNIT));
    const stepArg = { moveX: input.moveX, moveY: input.moveY, viewHalfW, viewHalfH };

    let substeps = 0;
    while (physAccumulator >= FIXED_DT && substeps < MAX_SUBSTEPS) {
      stepSurvivorWorld(run, FIXED_DT, stepArg);
      consumeEngineEvents();
      physAccumulator -= FIXED_DT;
      substeps++;
    }
    if (substeps === MAX_SUBSTEPS) physAccumulator = 0;
    alpha = physAccumulator / FIXED_DT;
    updateVfx(dt);
  } else {
    physAccumulator = 0;
  }

  renderCanvasWorld(alpha);
  updateHudDom();
  renderDraftModal();
  renderChestModal();
  renderSummaryModal();

  requestAnimationFrame(tickFrame);
}

// Dismiss splash smoothly on first paint
setTimeout(() => {
  const sp = document.getElementById('boot-splash');
  if (sp) {
    sp.classList.add('is-fading');
    setTimeout(() => { sp.style.display = 'none'; }, 380);
  }
}, 820);

updateHudDom();
requestAnimationFrame(tickFrame);

