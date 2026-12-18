// Mobile APK UI & Canvas Controller for Outbreak Protocol (bundled into assets/app.js)

const SURV_SAVE_KEY = 'outbreakprotocol_save_v1';
const PX_PER_UNIT = 24;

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

if (canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    survAudio.ensure();
    if (touchHint) touchHint.classList.add('is-faded');
    try { canvas.setPointerCapture(e.pointerId); } catch {}
    const rect = canvas.getBoundingClientRect();
    const lx = e.clientX - rect.left;
    const ly = e.clientY - rect.top;
    floatingStick = { id: e.pointerId, originX: lx, originY: ly, curX: lx, curY: ly, maxR: 52 };
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!floatingStick || e.pointerId !== floatingStick.id) return;
    const rect = canvas.getBoundingClientRect();
    floatingStick.curX = e.clientX - rect.left;
    floatingStick.curY = e.clientY - rect.top;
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

function updateHudDom() {
  const p = run.player;
  const xpPct = Math.max(0, Math.min(100, (p.xp / Math.max(1, p.xpToNext)) * 100));
  document.getElementById('xp-fill').style.width = `${xpPct.toFixed(1)}%`;
  document.getElementById('hud-lv').textContent = `LV ${p.level}`;

  const clockEl = document.getElementById('hud-clock');
  clockEl.textContent = run.boss ? 'BOSS' : formatClock(run.chapterTime);
  clockEl.classList.toggle('is-boss', Boolean(run.boss));

  document.getElementById('hud-kills').textContent = `${run.kills} KO`;
  document.getElementById('hud-gold').textContent = `${(meta.gold || 0) + (run.goldEarned || 0)} G`;

  const hpPct = Math.max(0, Math.min(100, (p.hp / Math.max(1, p.maxHp)) * 100));
  const hpFill = document.getElementById('hp-fill');
  hpFill.style.width = `${hpPct.toFixed(1)}%`;
  hpFill.classList.toggle('is-low', hpPct < 35);
  document.getElementById('hp-text').textContent = `${Math.ceil(p.hp)} / ${p.maxHp}`;

  const bossBanner = document.getElementById('boss-banner');
  if (run.boss) {
    bossBanner.classList.remove('is-hidden');
    document.getElementById('boss-name').textContent = (run.boss.name || 'SECTOR BOSS').toUpperCase();
    document.getElementById('boss-hp-text').textContent = `${Math.max(0, Math.ceil(run.boss.hp))} / ${run.boss.maxHp}`;
    document.getElementById('boss-hp-fill').style.width = `${Math.max(0, Math.min(100, (run.boss.hp / Math.max(1, run.boss.maxHp)) * 100)).toFixed(1)}%`;
  } else {
    bossBanner.classList.add('is-hidden');
  }

  // Slot strip (6 active + 6 passive pips)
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
  document.getElementById('active-slots').innerHTML = actHtml;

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
  document.getElementById('passive-slots').innerHTML = pasHtml;
}

function renderDraftModal() {
  const modal = document.getElementById('draft-modal');
  if (!run.pendingDraft) {
    modal.classList.add('is-hidden');
    return;
  }
  modal.classList.remove('is-hidden');
  document.getElementById('draft-lv-chip').textContent = `LV ${run.pendingDraft.level}`;
  const container = document.getElementById('draft-cards');
  container.innerHTML = run.pendingDraft.options.map((opt) => {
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

  container.querySelectorAll('[data-draft-id]').forEach((btn) => {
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
  const modal = document.getElementById('chest-modal');
  if (!run.pendingChest) {
    modal.classList.add('is-hidden');
    return;
  }
  modal.classList.remove('is-hidden');
  document.getElementById('chest-rolls-chip').textContent = `x${run.pendingChest.rolls}`;
  document.getElementById('chest-rewards').innerHTML = run.pendingChest.rewards.map((rw) => {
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
}

function renderSummaryModal() {
  const modal = document.getElementById('summary-modal');
  if (run.runStatus === 'playing') {
    modal.classList.add('is-hidden');
    return;
  }
  if (!summaryRecordedForRun) {
    meta = recordRunSummary(meta, run);
    persistSurvivorMeta(meta);
    summaryRecordedForRun = true;
  }
  if (!document.getElementById('armory-modal').classList.contains('is-hidden') ||
      !document.getElementById('reset-modal').classList.contains('is-hidden')) {
    modal.classList.add('is-hidden');
    return;
  }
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
    <div class="summary-stat"><div class="summary-stat-label">Gold Earned</div><div class="summary-stat-val amber-text tabular">+${goldBonus} G</div></div>
    <div class="summary-stat"><div class="summary-stat-label">Blueprints</div><div class="summary-stat-val tabular">+${bpBonus} BP</div></div>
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
  document.getElementById('armory-modal').classList.add('is-hidden');
  document.getElementById('summary-modal').classList.add('is-hidden');
  document.getElementById('draft-modal').classList.add('is-hidden');
  document.getElementById('chest-modal').classList.add('is-hidden');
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
  for (const id of ['reset-modal', 'armory-modal']) {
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

function drawWorldSprite(ctx, img, sx, sy, heightPx, flip, flash) {
  const wPx = heightPx * (img.naturalWidth / img.naturalHeight);
  ctx.save();
  ctx.translate(sx, sy);
  if (flip) ctx.scale(-1, 1);
  if (flash > 0 && hitScratch && hitScratchCtx) {
    const sw = Math.max(1, Math.ceil(wPx));
    const sh = Math.max(1, Math.ceil(heightPx));
    if (hitScratch.width !== sw || hitScratch.height !== sh) {
      hitScratch.width = sw;
      hitScratch.height = sh;
    } else {
      hitScratchCtx.clearRect(0, 0, sw, sh);
    }
    hitScratchCtx.globalCompositeOperation = 'source-over';
    hitScratchCtx.drawImage(img, 0, 0, sw, sh);
    hitScratchCtx.globalCompositeOperation = 'source-atop';
    hitScratchCtx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    hitScratchCtx.fillRect(0, 0, sw, sh);
    hitScratchCtx.globalCompositeOperation = 'source-over';
    ctx.drawImage(hitScratch, -wPx / 2, -heightPx * 0.85, wPx, heightPx);
  } else {
    ctx.drawImage(img, -wPx / 2, -heightPx * 0.85, wPx, heightPx);
  }
  ctx.restore();
}

function renderCanvasWorld() {
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(260, Math.round(rect.width));
  const h = Math.max(260, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const p = run.player;
  const camX = p.x;
  const camY = p.y;
  const toScreen = (wx, wy) => ({
    sx: w / 2 + (wx - camX) * PX_PER_UNIT,
    sy: h / 2 + (wy - camY) * PX_PER_UNIT
  });

  // 1. Tiled night city street background
  const streetImg = getReadyImg('street');
  if (streetImg) {
    const tilePx = 280;
    const offX = ((-camX * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    const offY = ((-camY * PX_PER_UNIT) % tilePx + tilePx) % tilePx;
    for (let tx = offX - tilePx; tx < w + tilePx; tx += tilePx) {
      for (let ty = offY - tilePx; ty < h + tilePx; ty += tilePx) {
        ctx.drawImage(streetImg, tx, ty, tilePx, tilePx);
      }
    }
    ctx.fillStyle = 'rgba(7, 11, 18, 0.36)';
    ctx.fillRect(0, 0, w, h);
  } else {
    ctx.fillStyle = '#0e1420';
    ctx.fillRect(0, 0, w, h);
  }

  // 2. Boss Cage Electrified Fence & Ground Telegraphs
  if (run.bossCage) {
    const cg = run.bossCage;
    const tl = toScreen(cg.cx - cg.halfW, cg.cy - cg.halfH);
    const br = toScreen(cg.cx + cg.halfW, cg.cy + cg.halfH);
    const cw = br.sx - tl.sx;
    const ch = br.sy - tl.sy;
    ctx.save();
    ctx.fillStyle = 'rgba(185, 28, 28, 0.14)';
    ctx.fillRect(0, 0, w, tl.sy);
    ctx.fillRect(0, br.sy, w, h - br.sy);
    ctx.strokeStyle = 'rgba(239, 68, 68, 0.9)';
    ctx.lineWidth = 4;
    ctx.setLineDash([12, 6]);
    ctx.strokeRect(tl.sx, tl.sy, cw, ch);
    ctx.setLineDash([]);
    // Hazard corner pylons
    for (const [px, py] of [[tl.sx, tl.sy], [br.sx, tl.sy], [tl.sx, br.sy], [br.sx, br.sy]]) {
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath(); ctx.arc(px, py, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  if (run.boss && run.boss.telegraph) {
    const b = run.boss;
    const bp = toScreen(b.x, b.y);
    const tp = toScreen(b.telegraph.tx, b.telegraph.ty);
    ctx.save();
    if (b.telegraph.kind === 'charge') {
      ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
      ctx.lineWidth = 22;
      ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bp.sx, bp.sy); ctx.lineTo(tp.sx, tp.sy); ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(bp.sx, bp.sy, 68, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Persistent Zones (Void Vortex, Gloom Nova Shield Dome, Molotov, Lightning, RPG Blast)
  for (const z of run.zones) {
    const zp = toScreen(z.x, z.y);
    const rPx = z.radius * PX_PER_UNIT;
    ctx.save();
    if (z.kind === 'vortex' || z.kind === 'gloom_nova') {
      const grad = ctx.createRadialGradient(zp.sx, zp.sy, 4, zp.sx, zp.sy, rPx);
      grad.addColorStop(0, 'rgba(2, 6, 23, 0.92)');
      grad.addColorStop(0.55, z.shieldDome ? 'rgba(14, 165, 233, 0.45)' : 'rgba(56, 189, 248, 0.25)');
      grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
      if (z.shieldDome) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (z.kind === 'molotov' || z.kind === 'fuel_barrel') {
      const fg = ctx.createRadialGradient(zp.sx, zp.sy, 4, zp.sx, zp.sy, rPx);
      fg.addColorStop(0, z.kind === 'fuel_barrel' ? 'rgba(56, 189, 248, 0.5)' : 'rgba(245, 158, 11, 0.5)');
      fg.addColorStop(1, 'rgba(220, 38, 38, 0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    } else if (z.kind === 'lightning') {
      ctx.strokeStyle = '#7dd3fc';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(zp.sx + 6, zp.sy - 140);
      ctx.lineTo(zp.sx - 8, zp.sy - 65);
      ctx.lineTo(zp.sx + 4, zp.sy - 30);
      ctx.lineTo(zp.sx, zp.sy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(125, 211, 252, 0.28)';
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    } else if (z.kind === 'rpg_blast') {
      ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
      ctx.beginPath(); ctx.arc(zp.sx, zp.sy, rPx, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  }

  // 4. Field Crates & Pickups
  for (const c of run.crates) {
    const cp = toScreen(c.x, c.y);
    ctx.save();
    ctx.translate(cp.sx, cp.sy);
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.fillRect(-10, -8, 22, 22);
    ctx.fillStyle = '#78350f';
    ctx.fillRect(-11, -11, 22, 22);
    ctx.strokeStyle = '#b45309';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-10, -10); ctx.lineTo(10, 10);
    ctx.moveTo(10, -10); ctx.lineTo(-10, 10);
    ctx.stroke();
    ctx.strokeStyle = '#fbbf24';
    ctx.lineWidth = 1.8;
    ctx.strokeRect(-11, -11, 22, 22);
    ctx.fillStyle = '#fde68a';
    for (const [rx, ry] of [[-9, -9], [7, -9], [-9, 7], [7, 7]]) ctx.fillRect(rx, ry, 2, 2);
    ctx.restore();
  }

  for (const pk of run.pickups) {
    const pp = toScreen(pk.x, pk.y);
    if (pk.kind.startsWith('gem_')) {
      ctx.fillStyle = pk.kind === 'gem_gold' ? '#fbbf24' : pk.kind === 'gem_blue' ? '#38bdf8' : '#10b981';
      ctx.beginPath();
      ctx.moveTo(pp.sx, pp.sy - 6);
      ctx.lineTo(pp.sx + 5, pp.sy);
      ctx.lineTo(pp.sx, pp.sy + 6);
      ctx.lineTo(pp.sx - 5, pp.sy);
      ctx.closePath();
      ctx.fill();
    } else if (pk.kind === 'magnet') {
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f8fafc';
      ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('M', pp.sx, pp.sy + 3);
    } else if (pk.kind === 'meat') {
      ctx.fillStyle = '#ef4444';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 7, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#fef2f2';
      ctx.font = '900 10px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('+', pp.sx, pp.sy + 3.5);
    } else if (pk.kind === 'bomb') {
      ctx.fillStyle = '#f97316';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#18181b';
      ctx.font = '900 9px sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('B', pp.sx, pp.sy + 3);
    } else if (pk.kind === 'gold') {
      ctx.fillStyle = '#fbbf24';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, 6, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 5. Depth-Sorted Enemies & Player Survivor
  const actors = [];
  const tNow = performance.now();
  for (const e of run.enemies) {
    actors.push({
      y: e.y,
      draw: () => {
        const ep = toScreen(e.x, e.y);
        const key = e.kind === 'boss' ? 'boss' : e.kind === 'spitter' ? 'spitter' : 'walker';
        const img = getReadyImg(key);
        const baseH = e.kind === 'boss' ? 116 : e.kind === 'elite' ? 68 : 48;
        ctx.fillStyle = 'rgba(0,0,0,0.45)';
        ctx.beginPath(); ctx.ellipse(ep.sx, ep.sy + 2, baseH * 0.32, baseH * 0.14, 0, 0, Math.PI * 2); ctx.fill();
        if (img) {
          const bob = Math.sin(tNow / 160 + e.x * 2) * 1.6;
          if (e.kind === 'elite') {
            ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14;
            drawWorldSprite(ctx, img, ep.sx, ep.sy + bob, baseH, p.x > e.x, e.hitFlash);
            ctx.restore();
          } else {
            drawWorldSprite(ctx, img, ep.sx, ep.sy + bob, baseH, p.x > e.x, e.hitFlash);
          }
        } else {
          ctx.fillStyle = e.kind === 'boss' ? '#dc2626' : '#f97316';
          ctx.beginPath(); ctx.arc(ep.sx, ep.sy - baseH * 0.3, baseH * 0.3, 0, Math.PI * 2); ctx.fill();
        }
        if (e.kind !== 'boss' && e.hp < e.maxHp) {
          const bw = e.kind === 'elite' ? 40 : 24;
          const by = ep.sy - baseH * 0.92;
          ctx.fillStyle = '#0f172a'; ctx.fillRect(ep.sx - bw / 2, by, bw, 4);
          ctx.fillStyle = e.kind === 'elite' ? '#fbbf24' : '#ef4444';
          ctx.fillRect(ep.sx - bw / 2, by, bw * Math.max(0, e.hp / e.maxHp), 4);
        }
      }
    });
  }

  actors.push({
    y: p.y,
    draw: () => {
      const pp = toScreen(p.x, p.y);
      // Directional aim reticle under feet (decoupled facingDir!)
      const ang = Math.atan2(p.facingY, p.facingX);
      ctx.save();
      ctx.translate(pp.sx, pp.sy + 4);
      ctx.rotate(ang);
      ctx.fillStyle = 'rgba(245, 158, 11, 0.9)';
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(15, -7);
      ctx.lineTo(18, 0);
      ctx.lineTo(15, 7);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.52)';
      ctx.beginPath(); ctx.ellipse(pp.sx, pp.sy + 4, 18, 8, 0, 0, Math.PI * 2); ctx.fill();

      // Survivor sprite
      const heroImg = getReadyImg('survivor');
      if (heroImg) {
        const moveBob = (Math.abs(p.vx) + Math.abs(p.vy)) > 0.2 ? Math.sin(tNow / 110) * 2 : 0;
        ctx.save();
        if (p.hitInvuln > 0) ctx.globalAlpha = 0.65;
        drawWorldSprite(ctx, heroImg, pp.sx, pp.sy + moveBob, 58, p.facingX < -0.1, 0);
        ctx.restore();
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(pp.sx, pp.sy - 16, 14, 0, Math.PI * 2); ctx.fill();
      }

      // Autonomous hovering Drones
      const drawPod = (dx, dy, hullCol, coreCol) => {
        ctx.save();
        ctx.translate(dx, dy);
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(-7, -5); ctx.lineTo(7, 5); ctx.moveTo(7, -5); ctx.lineTo(-7, 5); ctx.stroke();
        ctx.fillStyle = hullCol;
        ctx.beginPath(); ctx.arc(0, 0, 5.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = coreCol;
        ctx.beginPath(); ctx.arc(0, 0, 2.3, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      if (run.activeSkills.drone_a || run.activeSkills.destroyer) {
        drawPod(pp.sx - 24, pp.sy - 44 + Math.sin(tNow / 180) * 3, run.activeSkills.destroyer ? '#991b1b' : '#cbd5e1', run.activeSkills.destroyer ? '#fbbf24' : '#f59e0b');
      }
      if (run.activeSkills.drone_b || run.activeSkills.destroyer) {
        drawPod(pp.sx + 24, pp.sy - 44 + Math.cos(tNow / 180) * 3, run.activeSkills.destroyer ? '#991b1b' : '#1e293b', run.activeSkills.destroyer ? '#38bdf8' : '#38bdf8');
      }

      // Revolver cylinder / reload HUD bar right above survivor
      if (p.primaryWeaponId === 'revolver') {
        const barY = pp.sy - 62;
        if (p.reloadTimer > 0) {
          const prog = 1 - p.reloadTimer / p.reloadDuration;
          ctx.fillStyle = 'rgba(15,23,42,0.9)'; ctx.fillRect(pp.sx - 18, barY, 36, 5);
          ctx.fillStyle = '#38bdf8'; ctx.fillRect(pp.sx - 18, barY, 36 * Math.max(0, prog), 5);
        } else {
          for (let i = 0; i < p.maxClip; i++) {
            ctx.fillStyle = i < p.clipAmmo ? '#fbbf24' : '#334155';
            ctx.fillRect(pp.sx - 16 + i * 6, barY, 4, 4);
          }
        }
      }
    }
  });

  actors.sort((a, b) => a.y - b.y);
  actors.forEach((a) => a.draw());

  // 6. Spinning Orbiters (Guardian Sawblades)
  for (const ob of run.orbiters) {
    const op = toScreen(ob.x, ob.y);
    ctx.save();
    ctx.translate(op.sx, op.sy);
    ctx.rotate(tNow * 0.018);
    const bladeCol = ob.evo ? '#f59e0b' : '#38bdf8';
    ctx.fillStyle = bladeCol;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const rad = i % 2 === 0 ? 13 : 8;
      if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
      else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.arc(0, 0, 3.8, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }

  // 7. Player Projectiles & Enemy Bullets
  for (const pr of run.projectiles) {
    const pp = toScreen(pr.x, pr.y);
    ctx.save();
    if (pr.kind === 'gatling' || pr.kind === 'slug' || pr.kind === 'reaper_slug') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'reaper_slug' ? '#ef4444' : '#fde047';
      ctx.fillRect(-10, -2, 20, 4);
    } else if (pr.kind === 'kunai' || pr.kind === 'shuriken') {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'shuriken' ? '#38bdf8' : '#e2e8f0';
      ctx.beginPath(); ctx.moveTo(8, 0); ctx.lineTo(-6, -4); ctx.lineTo(-6, 4); ctx.closePath(); ctx.fill();
    } else if (pr.kind === 'soccer_ball' || pr.kind === 'quantum_ball') {
      ctx.fillStyle = pr.kind === 'quantum_ball' ? '#22d3ee' : '#f8fafc';
      ctx.beginPath(); ctx.arc(pp.sx, pp.sy, pr.radius * PX_PER_UNIT, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 2; ctx.stroke();
    } else {
      const ang = Math.atan2(pr.vy, pr.vx);
      ctx.translate(pp.sx, pp.sy);
      ctx.rotate(ang);
      ctx.fillStyle = pr.kind === 'destroyer_missile' ? '#ef4444' : '#fbbf24';
      ctx.fillRect(-6, -2.2, 12, 4.4);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(2, -1.3, 4, 2.6);
    }
    ctx.restore();
  }

  for (const ep of run.enemyProjectiles) {
    const p2 = toScreen(ep.x, ep.y);
    ctx.fillStyle = '#ef4444';
    ctx.beginPath(); ctx.arc(p2.sx, p2.sy, 6, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fecaca';
    ctx.beginPath(); ctx.arc(p2.sx, p2.sy, 2.5, 0, Math.PI * 2); ctx.fill();
  }

  // 8. Ambient Vignette & Floating 1-Thumb Virtual Stick Overlay
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.34, w / 2, h / 2, Math.max(w, h) * 0.72);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(5,8,14,0.58)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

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
    ctx.fillStyle = 'rgba(15, 23, 42, 0.38)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(originX, originY, maxR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(245, 158, 11, 0.85)';
    ctx.beginPath(); ctx.arc(kx, ky, 20, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
}

let lastFrameTs = 0;
function tickFrame(ts) {
  const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
  lastFrameTs = ts;

  if (toastTimer > 0) {
    toastTimer -= dt;
    if (toastTimer <= 0) {
      document.getElementById('event-toast').classList.add('is-hidden');
    }
  }

  const armoryOpen = !document.getElementById('armory-modal').classList.contains('is-hidden');
  const resetOpen = !document.getElementById('reset-modal').classList.contains('is-hidden');
  if (!armoryOpen && !resetOpen && run.runStatus === 'playing' && !run.pendingDraft && !run.pendingChest) {
    const rect = canvas ? canvas.getBoundingClientRect() : { width: 390, height: 680 };
    const { moveX, moveY } = computeInputVector();
    stepSurvivorWorld(run, dt, {
      moveX,
      moveY,
      viewHalfW: Math.max(5.5, rect.width / (2 * PX_PER_UNIT)),
      viewHalfH: Math.max(8.5, rect.height / (2 * PX_PER_UNIT))
    });

    for (const ev of run.events || []) {
      if (ev.type === 'levelUp') {
        survAudio.playChime();
        survHaptic('light');
      } else if (ev.type === 'bossSpawn') {
        survAudio.playTone(140, 65, 0.35, 'sawtooth', 0.06);
        survHaptic('double');
        showEventToast(`BOSS LOCKDOWN: ${ev.name}`, 2.6);
      } else if (ev.type === 'bossDefeated') {
        survAudio.playChime();
        survHaptic('double');
      } else if (ev.type === 'magnetPulse') {
        showEventToast('MAGNET SURGE!', 1.5);
      } else if (ev.type === 'bombBlast') {
        survAudio.playTone(120, 40, 0.25, 'sawtooth', 0.07);
        survHaptic('heavy');
        showEventToast('AIRSTRIKE CLEARED!', 1.5);
      } else if (ev.type === 'playerHit') {
        survHaptic('light');
      }
    }
  }

  renderCanvasWorld();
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
