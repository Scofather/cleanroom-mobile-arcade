// Mobile APK UI controller for Abyssal Rift (combined into assets/app.js by build-apks.mjs)

const SAVE_KEY = 'abyssalrift_save_v1';
const RARITY_STYLES = {
  common: { label: 'Common', color: '#94a3b8' },
  magic: { label: 'Magic', color: '#0ea5e9' },
  rare: { label: 'Rare', color: '#eab308' },
  legendary: { label: 'Legendary', color: '#f59e0b' }
};

let hapticsEnabled = true;
function triggerHaptic(style) {
  if (!hapticsEnabled) return;
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.haptic === 'function') {
      window.AndroidBridge.haptic(style);
    }
  } catch {}
}

function loadSavedArpg() {
  let raw = '';
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadState === 'function') {
      raw = window.AndroidBridge.loadState() || '';
    }
  } catch {}
  if (!raw) {
    try { raw = localStorage.getItem(SAVE_KEY) || ''; } catch {}
  }
  return hydrateArpgSave(raw);
}

function persistArpg(profilesObj, clsId) {
  const json = serializeArpgSave(profilesObj, clsId);
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.saveState === 'function') {
      window.AndroidBridge.saveState(json);
    }
  } catch {}
  try { localStorage.setItem(SAVE_KEY, json); } catch {}
}

const audioSys = {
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
  playImpact(freq = 240, dur = 0.08) {
    if (!this.ensure()) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(55, now + dur);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + dur);
  },
  playBell() {
    if (!this.ensure()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f, now + idx * 0.045);
      g.gain.setValueAtTime(0.05, now + idx * 0.045);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.045 + 0.45);
      o.connect(g);
      g.connect(this.ctx.destination);
      o.start(now + idx * 0.045);
      o.stop(now + idx * 0.045 + 0.45);
    });
  }
};

const loaded = loadSavedArpg();
let profiles = loaded.profiles;
let activeClassId = loaded.activeClassId;
let game = profiles[activeClassId];
let pendingUpgradeToastItem = null;
let lastObservedKills = game.kills;
let lastObservedDrops = game.drops.length;
let lastObservedTier = game.riftTier;
let saveAccumulator = 0;

window.__ABYSSAL_STATE__ = () => ({ activeClassId, game });

const keysDown = new Set();
let vstickMove = { dx: 0, dy: 0 };
let stickPointerId = null;

const TILE_W = 46;
const TILE_H = 23;
function isoProject(wx, wy, camX, camY, w, h) {
  const rx = wx - camX, ry = wy - camY;
  return { sx: w / 2 + (rx - ry) * TILE_W, sy: h / 2 + (rx + ry) * TILE_H };
}
function screenToWorld(sx, sy, camX, camY, w, h) {
  const dx = (sx - w / 2) / TILE_W, dy = (sy - h / 2) / TILE_H;
  return { wx: camX + (dx + dy) / 2, wy: camY + (dy - dx) / 2 };
}

const PILLARS = [{ x: -5, y: -5 }, { x: 5, y: -5 }, { x: -5, y: 5 }, { x: 5, y: 5 }];
const slashVfx = [];

const floorImg = typeof Image !== 'undefined' ? new Image() : null;
if (floorImg) floorImg.src = 'img/floor.jpg';

const SPRITES = {};
if (typeof Image !== 'undefined') {
  for (const n of ['warrior', 'mage', 'necro', 'imp', 'boss']) { const im = new Image(); im.src = `img/${n}.png`; SPRITES[n] = im; }
}
const CLASS_SPRITE = { vanguard: 'warrior', arcanist: 'mage', gravewarden: 'necro' };
function sprite(name) { const im = SPRITES[name]; return im && im.complete && im.naturalWidth ? im : null; }
function drawSprite(ctx, im, cx, baseY, height, tint, flip) {
  const w = height * im.naturalWidth / im.naturalHeight;
  ctx.save();
  ctx.translate(cx, baseY);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(im, -w / 2, -height * 0.96, w, height);
  if (tint) {
    ctx.globalCompositeOperation = 'source-atop';
    ctx.fillStyle = tint;
    ctx.fillRect(-w / 2, -height, w, height);
  }
  ctx.restore();
}

function renderDungeon() {
  const canvas = document.getElementById('arpg-canvas');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(280, Math.round(rect.width));
  const h = Math.max(250, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const camX = game.player.x, camY = game.player.y;
  ctx.fillStyle = '#07090e';
  ctx.fillRect(0, 0, w, h);

  const minX = Math.max(-ARENA_HALF_SIZE, Math.floor(camX - 10));
  const maxX = Math.min(ARENA_HALF_SIZE - 1, Math.ceil(camX + 10));
  const minY = Math.max(-ARENA_HALF_SIZE, Math.floor(camY - 10));
  const maxY = Math.min(ARENA_HALF_SIZE - 1, Math.ceil(camY + 10));

  const floorReady = floorImg && floorImg.complete && floorImg.naturalWidth;
  let floorPat = null;
  if (floorReady) {
    floorPat = ctx.createPattern(floorImg, 'repeat');
    const o = isoProject(0, 0, camX, camY, w, h);
    if (floorPat.setTransform) floorPat.setTransform(new DOMMatrix().translate(o.sx, o.sy).scale(0.35));
  }
  for (let gx = minX; gx <= maxX; gx++) {
    for (let gy = minY; gy <= maxY; gy++) {
      const p0 = isoProject(gx, gy, camX, camY, w, h);
      const p1 = isoProject(gx + 1, gy, camX, camY, w, h);
      const p2 = isoProject(gx + 1, gy + 1, camX, camY, w, h);
      const p3 = isoProject(gx, gy + 1, camX, camY, w, h);
      ctx.beginPath();
      ctx.moveTo(p0.sx, p0.sy); ctx.lineTo(p1.sx, p1.sy); ctx.lineTo(p2.sx, p2.sy); ctx.lineTo(p3.sx, p3.sy);
      ctx.closePath();
      ctx.fillStyle = floorPat || (Math.abs(gx + gy) % 2 === 0 ? '#151b26' : '#111620');
      ctx.fill();
      if (floorPat) { ctx.fillStyle = Math.abs(gx + gy) % 2 === 0 ? 'rgba(0,0,0,0.42)' : 'rgba(0,0,0,0.58)'; ctx.fill(); }
      ctx.strokeStyle = 'rgba(148,163,184,0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  const c0 = isoProject(-ARENA_HALF_SIZE, -ARENA_HALF_SIZE, camX, camY, w, h);
  const c1 = isoProject(ARENA_HALF_SIZE, -ARENA_HALF_SIZE, camX, camY, w, h);
  const c2 = isoProject(ARENA_HALF_SIZE, ARENA_HALF_SIZE, camX, camY, w, h);
  const c3 = isoProject(-ARENA_HALF_SIZE, ARENA_HALF_SIZE, camX, camY, w, h);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(c0.sx, c0.sy); ctx.lineTo(c1.sx, c1.sy); ctx.lineTo(c2.sx, c2.sy); ctx.lineTo(c3.sx, c3.sy);
  ctx.closePath();
  ctx.stroke();

  for (const haz of game.hazards) {
    const pt = isoProject(haz.x, haz.y, camX, camY, w, h);
    const rx = haz.radius * TILE_W * 0.9, ry = haz.radius * TILE_H * 0.9;
    ctx.beginPath();
    ctx.ellipse(pt.sx, pt.sy, rx, ry, 0, 0, Math.PI * 2);
    if (haz.kind === 'burning_ground') {
      ctx.fillStyle = 'rgba(249,115,22,0.34)'; ctx.fill();
      ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2; ctx.stroke();
    } else if (haz.kind === 'frost_zone') {
      ctx.fillStyle = 'rgba(14,165,233,0.28)'; ctx.fill();
      ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.stroke();
    } else if (haz.kind === 'firestorm_ring') {
      ctx.fillStyle = 'rgba(245,158,11,0.36)'; ctx.fill();
      ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 3; ctx.stroke();
    } else {
      const prog = 1 - haz.ttl / (haz.maxTtl || 1.35);
      ctx.fillStyle = 'rgba(239,68,68,0.26)'; ctx.fill();
      ctx.strokeStyle = '#ef4444'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(pt.sx, pt.sy, rx * clamp(prog, 0.05, 1), ry * clamp(prog, 0.05, 1), 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(239,68,68,0.42)'; ctx.fill();
    }
  }

  if (game.player.whirlwindTimer > 0) {
    const pIso = isoProject(game.player.x, game.player.y, camX, camY, w, h);
    ctx.strokeStyle = '#f59e0b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(pIso.sx, pIso.sy, 86, 43, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  const drawables = [];
  for (const p of PILLARS) {
    drawables.push({ depth: p.x + p.y, draw: () => {
      const pt = isoProject(p.x, p.y, camX, camY, w, h);
      ctx.fillStyle = '#334155';
      ctx.fillRect(pt.sx - 12, pt.sy - 60, 24, 60);
      ctx.fillStyle = '#475569';
      ctx.fillRect(pt.sx - 15, pt.sy - 64, 30, 8);
      const fl = Math.sin(game.time * 9 + p.x) * 3;
      const gr = ctx.createRadialGradient(pt.sx, pt.sy - 70, 2, pt.sx, pt.sy - 70, 32);
      gr.addColorStop(0, 'rgba(251,191,36,0.92)');
      gr.addColorStop(0.5, 'rgba(249,115,22,0.42)');
      gr.addColorStop(1, 'rgba(249,115,22,0)');
      ctx.fillStyle = gr;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy - 70 + fl * 0.4, 32, 0, Math.PI * 2);
      ctx.fill();
    }});
  }

  for (const d of game.drops) {
    drawables.push({ depth: d.x + d.y, draw: () => {
      const pt = isoProject(d.x, d.y, camX, camY, w, h);
      if (d.kind === 'gold') { ctx.fillStyle = '#f59e0b'; ctx.beginPath(); ctx.arc(pt.sx, pt.sy - 4, 6, 0, Math.PI * 2); ctx.fill(); }
      else if (d.kind === 'health_globe') { ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(pt.sx, pt.sy - 6, 8, 0, Math.PI * 2); ctx.fill(); }
      else if (d.kind === 'rift_orb') { ctx.fillStyle = '#0ea5e9'; ctx.beginPath(); ctx.arc(pt.sx, pt.sy - 7, 8, 0, Math.PI * 2); ctx.fill(); }
      else if (d.kind === 'item') {
        const col = RARITY_STYLES[d.item.rarity].color;
        if (d.item.rarity === 'legendary') {
          const beam = ctx.createLinearGradient(pt.sx, pt.sy, pt.sx, pt.sy - 130);
          beam.addColorStop(0, 'rgba(245,158,11,0.88)');
          beam.addColorStop(1, 'rgba(245,158,11,0)');
          ctx.fillStyle = beam;
          ctx.fillRect(pt.sx - 6, pt.sy - 130, 12, 130);
        }
        ctx.fillStyle = col;
        ctx.fillRect(pt.sx - 9, pt.sy - 12, 18, 12);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(pt.sx - 9, pt.sy - 12, 18, 12);
      }
    }});
  }

  for (const s of game.summons) {
    drawables.push({ depth: s.x + s.y, draw: () => {
      const pt = isoProject(s.x, s.y, camX, camY, w, h);
      ctx.fillStyle = '#10b981';
      ctx.beginPath(); ctx.arc(pt.sx, pt.sy - 16, 11, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d1fae5'; ctx.lineWidth = 2; ctx.stroke();
    }});
  }

  for (const m of game.monsters) {
    drawables.push({ depth: m.x + m.y, draw: () => {
      const pt = isoProject(m.x, m.y, camX, camY, w, h);
      const isBoss = m.kind === 'boss', isElite = m.kind === 'elite';
      const r = isBoss ? 22 : isElite ? 16 : 12;
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(pt.sx, pt.sy, r + 4, (r + 4) * 0.5, 0, 0, Math.PI * 2); ctx.fill();
      const mim = sprite(isBoss ? 'boss' : 'imp');
      if (mim) {
        const bob = Math.sin(performance.now() / 180 + m.x * 3) * 1.5;
        const hgt = isBoss ? 128 : isElite ? 80 : 62;
        if (isElite) { ctx.save(); ctx.shadowColor = '#fbbf24'; ctx.shadowBlur = 14; drawSprite(ctx, mim, pt.sx, pt.sy + bob, hgt, m.chillTimer > 0 ? 'rgba(56,189,248,0.45)' : null, game.player.x > m.x); ctx.restore(); }
        else drawSprite(ctx, mim, pt.sx, pt.sy + bob, hgt, m.chillTimer > 0 ? 'rgba(56,189,248,0.45)' : (m.burnTimer > 0 ? 'rgba(255,120,20,0.35)' : null), game.player.x > m.x);
      } else {
      ctx.fillStyle = isBoss ? '#b91c1c' : isElite ? '#d97706' : (m.chillTimer > 0 ? '#38bdf8' : '#64748b');
      ctx.beginPath(); ctx.ellipse(pt.sx, pt.sy - r, r, r * 1.25, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = isBoss ? '#fca5a5' : isElite ? '#fde68a' : '#cbd5e1';
      ctx.lineWidth = isBoss || isElite ? 2.4 : 1.2;
      ctx.stroke();
      }

      const bw = isBoss ? 68 : 34, pct = clamp(m.hp / m.maxHp, 0, 1);
      const hy = mim ? pt.sy - (isBoss ? 112 : isElite ? 72 : 58) + r * 2.5 : pt.sy;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(pt.sx - bw / 2, hy - r * 2.5 - 8, bw, 5);
      ctx.fillStyle = isBoss || isElite ? '#f59e0b' : '#ef4444';
      ctx.fillRect(pt.sx - bw / 2, hy - r * 2.5 - 8, bw * pct, 5);
      if (isElite && m.affix) {
        ctx.fillStyle = '#fde68a';
        ctx.font = '700 12px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(m.affix.toUpperCase(), pt.sx, hy - r * 2.5 - 12);
      }
    }});
  }

  const classColorMap = { vanguard: '#ef4444', arcanist: '#0ea5e9', gravewarden: '#10b981' };
  drawables.push({ depth: game.player.x + game.player.y, draw: () => {
    const pt = isoProject(game.player.x, game.player.y, camX, camY, w, h);
    if (game.player.ultimateTimer > 0) {
      ctx.strokeStyle = '#f59e0b'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(pt.sx, pt.sy, 32, 16, 0, 0, Math.PI * 2); ctx.stroke();
    }
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.beginPath(); ctx.ellipse(pt.sx, pt.sy, 17, 9, 0, 0, Math.PI * 2); ctx.fill();
    const pim = sprite(CLASS_SPRITE[game.player.classId] || 'warrior');
    if (pim) {
      ctx.save(); ctx.shadowColor = classColorMap[game.player.classId] || '#ef4444'; ctx.shadowBlur = 12;
      drawSprite(ctx, pim, pt.sx, pt.sy + Math.sin(performance.now() / 220) * 1.2, 92, null, game.player.aimX < 0);
      ctx.restore();
    } else {
    ctx.fillStyle = classColorMap[game.player.classId] || '#ef4444';
    ctx.beginPath(); ctx.ellipse(pt.sx, pt.sy - 18, 14, 20, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.stroke();
    }

    const aimPt = isoProject(game.player.x + game.player.aimX * 1.1, game.player.y + game.player.aimY * 1.1, camX, camY, w, h);
    ctx.fillStyle = '#fef08a';
    ctx.beginPath(); ctx.arc(aimPt.sx, aimPt.sy - 14, 4, 0, Math.PI * 2); ctx.fill();
  }});

  drawables.sort((a, b) => a.depth - b.depth);
  drawables.forEach((d) => d.draw());

  const et = performance.now() / 1000;
  for (let i = 0; i < 26; i++) {
    const ex = ((i * 97 + et * (14 + (i % 4) * 6)) % (w + 20)) - 10;
    const ey = h - (((i * 53) + et * (22 + (i % 5) * 8)) % (h + 20)) + 10;
    ctx.fillStyle = `rgba(255,${120 + (i % 4) * 25},40,${(0.25 + (i % 3) * 0.15).toFixed(2)})`;
    ctx.fillRect(ex + Math.sin(et * 2 + i) * 6, ey, 2, 2);
  }
  const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
  vg.addColorStop(0, 'rgba(0,0,0,0)');
  vg.addColorStop(1, 'rgba(0,0,0,0.62)');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, w, h);

  for (const s of slashVfx) {
    const pt = isoProject(s.x + s.ax * 1.2, s.y + s.ay * 1.2, camX, camY, w, h);
    ctx.strokeStyle = s.color;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(pt.sx, pt.sy - 16, 28, -0.8, 1.1);
    ctx.stroke();
  }

  for (const p of game.projectiles) {
    const pt = isoProject(p.x, p.y, camX, camY, w, h);
    ctx.fillStyle = p.kind === 'ranged_chain' ? '#38bdf8' : '#10b981';
    ctx.beginPath(); ctx.arc(pt.sx, pt.sy - 16, 6, 0, Math.PI * 2); ctx.fill();
  }

  ctx.font = '700 13px sans-serif';
  ctx.textAlign = 'center';
  for (const c of game.callouts) {
    const pt = isoProject(c.x, c.y, camX, camY, w, h);
    ctx.fillStyle = c.kind === 'crit' || c.kind === 'synergy' ? '#f59e0b'
      : c.kind === 'heal' ? '#10b981'
        : c.kind === 'dmg_taken' ? '#ef4444'
          : c.kind === 'boss' ? '#fef08a' : '#f8fafc';
    ctx.fillText(c.text, pt.sx, pt.sy - 26);
  }
}

function renderHud() {
  const cls = ARPG_CLASSES[game.player.classId];
  const pLvl = Math.max(0, Number(game.player.paragonLevel) || 0);
  const pTag = pLvl > 0 ? ` · P${pLvl}` : '';
  document.getElementById('hud-hero-sub').textContent = `Lv.${game.player.level}${pTag} ${cls.name} · CR ${game.player.combatRating}`;
  document.getElementById('hud-cr').textContent = String(game.player.combatRating);
  document.getElementById('hud-tier').textContent = `Tier ${game.riftTier}`;
  document.getElementById('hud-gold').textContent = String(game.player.gold);
  document.getElementById('hud-scrap').textContent = String(game.player.scrap);
  document.getElementById('hud-bag-cnt').textContent = String(game.player.bag.length);

  document.getElementById('hud-hp-txt').textContent = `${Math.max(0, Math.round(game.player.hp))} / ${game.player.maxHp}`;
  document.getElementById('hud-hp-bar').style.width = `${clamp((game.player.hp / game.player.maxHp) * 100, 0, 100)}%`;
  document.getElementById('hud-lvl-txt').textContent = `Lv.${game.player.level} (${Math.round((game.player.xp / game.player.xpToNext) * 100)}%)`;
  document.getElementById('hud-ult-txt').textContent = game.player.ultimateTimer > 0
    ? `ARCHON ${game.player.ultimateTimer.toFixed(1)}s`
    : `Ult ${Math.round(game.player.ultimateCharge)}%`;

  const affixes = typeof getRiftAffixesForTier === 'function' ? getRiftAffixesForTier(game.riftTier) : [];
  const affixLabel = affixes.length ? ` · ${affixes.map((id) => RIFT_AFFIXES[id]?.name || id).join(', ')}` : '';
  document.getElementById('hud-rift-label').textContent = game.bossSpawned
    ? `RIFT GUARDIAN ACTIVE!${affixLabel}`
    : `Elder Rift Tier ${game.riftTier}${affixLabel}`;
  document.getElementById('hud-rift-pct').textContent = game.bossSpawned ? 'BOSS' : `${Math.round(game.riftProgress)}%`;
  document.getElementById('hud-rift-bar').style.width = `${game.bossSpawned ? 100 : clamp(game.riftProgress, 0, 100)}%`;

  const boss = game.monsters.find((m) => m.kind === 'boss');
  const bossBanner = document.getElementById('boss-banner');
  if (boss) {
    bossBanner.classList.remove('is-hidden');
    document.getElementById('boss-name').textContent = boss.name;
    document.getElementById('boss-hp-txt').textContent = `${Math.max(0, Math.round(boss.hp))} / ${boss.maxHp}`;
    document.getElementById('boss-fill').style.width = `${clamp((boss.hp / boss.maxHp) * 100, 0, 100)}%`;
  } else {
    bossBanner.classList.add('is-hidden');
  }

  document.querySelectorAll('.cls-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.cls === activeClassId);
  });

  document.getElementById('lbl-primary-name').textContent = cls.primarySkill.name;
  document.getElementById('lbl-potions').textContent = String(game.player.potions);
  const ultBtn = document.getElementById('btn-ult');
  ultBtn.classList.toggle('is-ready', game.player.ultimateCharge >= 100);

  const SHORT_MAP = {
    whirlwind: 'Spin', judgment: 'Slam', charge: 'Dash', chains: 'Chain',
    meteor: 'Meteor', frost_nova: 'Frost', blink: 'Blink', cyclone: 'Wind',
    guardians: 'Guards', blight: 'Blight', wraith: 'Phase', prison: 'Spine'
  };
  const CIRC = 138.2;
  document.querySelectorAll('.skill-btn').forEach((btn) => {
    const idx = Number(btn.dataset.skill);
    const skill = cls.skills[idx];
    const cd = game.player.cooldowns[idx];
    const frac = cd > 0 ? clamp(cd / skill.cooldown, 0, 1) : 0;
    const dashOffset = (CIRC * (1 - frac)).toFixed(1);
    btn.innerHTML = `
      <svg class="skill-ring" viewBox="0 0 52 52"><circle class="skill-ring-bg" cx="26" cy="26" r="22"></circle><circle class="skill-ring-fg" cx="26" cy="26" r="22" stroke-dasharray="${CIRC}" stroke-dashoffset="${dashOffset}"></circle></svg>
      <span class="skill-lbl">${SHORT_MAP[skill.id] || skill.name.slice(0, 5)}</span>
      ${cd > 0 ? `<span class="skill-cd">${cd.toFixed(1)}</span>` : ''}
    `;
  });

  const nearbyItem = game.drops.find((d) => d.kind === 'item' && dist(game.player.x, game.player.y, d.x, d.y) <= 2.8);
  document.getElementById('btn-pickup').classList.toggle('is-hidden', !nearbyItem);
  document.getElementById('gameover-overlay').classList.toggle('is-hidden', !game.gameOver);
}

function renderDrawer() {
  const cls = ARPG_CLASSES[game.player.classId];
  const essNames = game.player.activeEssences.map((e) => e.name).join(', ') || 'None yet (Drop Legendaries)';
  document.getElementById('modal-stats-sub').textContent = `${cls.name} Lv.${game.player.level} · CR ${game.player.combatRating} · Essences: ${essNames}`;
  document.getElementById('modal-scrap-lbl').textContent = `Scrap: ${game.player.scrap} · Dust: ${game.player.essenceDust}`;
  document.getElementById('modal-frags-lbl').textContent = `Fragments: ${game.player.gemFragments}`;

  const eqGrid = document.getElementById('equipped-grid');
  eqGrid.innerHTML = '';
  GEAR_SLOTS.forEach((slot) => {
    const item = game.player.gear[slot];
    const rank = game.player.slotRanks[slot] || 0;
    const cost = (rank + 1) * 15;
    const rStyle = RARITY_STYLES[item.rarity];
    const card = document.createElement('div');
    card.className = 'slot-card';
    card.innerHTML = `
      <div class="section-head"><span class="pill-muted">${slot.toUpperCase()}</span><span class="tabular">Rank +${rank}</span></div>
      <div class="slot-title" style="color:${rStyle.color}">${item.name}</div>
      <div class="pill-muted">CR ${item.combatRating} (+${rank * CR_PER_SLOT_RANK} rank) · +${item.bonusHp} HP</div>
      ${item.essence ? `<div class="pill-amber">${item.essence.name}: ${item.essence.desc}</div>` : ''}
    `;
    const upgBtn = document.createElement('button');
    upgBtn.type = 'button';
    upgBtn.disabled = game.player.scrap < cost;
    upgBtn.className = game.player.scrap >= cost ? 'btn-primary' : 'btn-secondary is-disabled';
    upgBtn.textContent = `Forge Rank +1 (${cost} Scrap)`;
    upgBtn.onclick = () => {
      if (upgradeGearSlotRank(game, slot).ok) {
        persistArpg(profiles, activeClassId);
        triggerHaptic('medium');
        audioSys.playImpact(520, 0.08);
        renderDrawer();
        renderHud();
      }
    };
    card.appendChild(upgBtn);
    eqGrid.appendChild(card);
  });

  const gemsGrid = document.getElementById('gems-grid');
  gemsGrid.innerHTML = '';
  game.player.gems.forEach((gem, idx) => {
    const cost = gem.rank * 3;
    const row = document.createElement('div');
    row.className = 'gem-row';
    row.innerHTML = `
      <div>
        <div class="pill-amber">${gem.name} (Rank ${gem.rank}/5)</div>
        <div class="pill-muted">+${gem.rank * gem.crPerRank} Combat Rating</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = gem.rank >= 5 || game.player.gemFragments < cost;
    btn.className = gem.rank >= 5 ? 'btn-secondary pill-green' : (game.player.gemFragments >= cost ? 'btn-sky' : 'btn-secondary is-disabled');
    btn.textContent = gem.rank >= 5 ? 'MAX' : `Upgrade (${cost} Frags)`;
    btn.onclick = () => {
      if (upgradeGemRank(game, idx).ok) {
        persistArpg(profiles, activeClassId);
        triggerHaptic('double');
        audioSys.playBell();
        renderDrawer();
        renderHud();
      }
    };
    row.appendChild(btn);
    gemsGrid.appendChild(row);
  });

  document.getElementById('modal-bag-count').textContent = String(game.player.bag.length);
  const bagGrid = document.getElementById('bag-grid');
  bagGrid.innerHTML = '';
  if (game.player.bag.length === 0) {
    bagGrid.innerHTML = '<div class="empty-bag">Bag empty — slay monsters &amp; elites for gear drops.</div>';
  } else {
    game.player.bag.forEach((item) => {
      const eq = game.player.gear[item.slot];
      const delta = item.combatRating - (eq ? eq.combatRating : 0);
      const rStyle = RARITY_STYLES[item.rarity];
      const card = document.createElement('div');
      card.className = 'bag-card';
      card.innerHTML = `
        <div class="slot-title" style="color:${rStyle.color}">${item.name}</div>
        <div class="section-head"><span class="pill-muted">${item.slot.toUpperCase()}</span><span class="${delta > 0 ? 'pill-green' : 'pill-muted'}">${delta >= 0 ? '+' : ''}${delta} CR</span></div>
      `;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn-primary';
      btn.textContent = 'Equip';
      btn.onclick = () => {
        equipBagItem(game, item.id);
        persistArpg(profiles, activeClassId);
        triggerHaptic('medium');
        audioSys.playImpact(600, 0.06);
        renderDrawer();
        renderHud();
      };
      card.appendChild(btn);
      bagGrid.appendChild(card);
    });
  }
}

function tryPickupNearby() {
  const nearby = game.drops.filter((d) => d.kind === 'item' && dist(game.player.x, game.player.y, d.x, d.y) <= 2.8);
  for (const d of nearby) {
    const res = pickupFloorDrop(game, d.id);
    if (res.picked) {
      persistArpg(profiles, activeClassId);
      triggerHaptic('light');
      if (res.isCrUpgrade) {
        pendingUpgradeToastItem = res.item;
        document.getElementById('toast-text').textContent = `${res.item.name} (+CR Upgrade!)`;
        document.getElementById('upgrade-toast').classList.remove('is-hidden');
      }
    }
  }
  renderHud();
}

function firePrimary(tx, ty) {
  const res = triggerPrimaryAttack(game, tx, ty);
  const accentMap = { vanguard: '#ef4444', arcanist: '#0ea5e9', gravewarden: '#10b981' };
  slashVfx.push({ x: game.player.x, y: game.player.y, ax: game.player.aimX, ay: game.player.aimY, ttl: 0.2, color: accentMap[game.player.classId] || '#f59e0b' });
  audioSys.playImpact(game.player.classId === 'vanguard' ? 220 : 540, 0.07);
  if (res.comboStep === 3) triggerHaptic('medium');
  else if (res.hitCount > 0) triggerHaptic('light');
}

function fireSkill(slotIndex) {
  const res = castSkill(game, slotIndex);
  if (res.ok) {
    audioSys.playImpact(res.firestormTriggered ? 140 : 420, 0.12);
    triggerHaptic(res.firestormTriggered ? 'double' : 'medium');
    renderHud();
  }
}

// ===== Wire Events =====
document.querySelectorAll('.cls-btn').forEach((btn) => {
  btn.onclick = () => {
    activeClassId = btn.dataset.cls;
    game = profiles[activeClassId];
    pendingUpgradeToastItem = null;
    document.getElementById('upgrade-toast').classList.add('is-hidden');
    persistArpg(profiles, activeClassId);
    triggerHaptic('light');
    renderHud();
  };
});

document.getElementById('btn-audio').onclick = () => {
  audioSys.enabled = !audioSys.enabled;
  document.getElementById('btn-audio').textContent = audioSys.enabled ? 'Audio: ON' : 'Audio: OFF';
  if (audioSys.enabled) audioSys.playImpact(540, 0.06);
};

document.getElementById('btn-haptics').onclick = () => {
  hapticsEnabled = !hapticsEnabled;
  document.getElementById('btn-haptics').textContent = hapticsEnabled ? 'Haptics: ON' : 'Haptics: OFF';
  if (hapticsEnabled) triggerHaptic('light');
};

document.getElementById('btn-reset-save').onclick = () => document.getElementById('reset-modal').classList.remove('is-hidden');
document.getElementById('btn-reset-cancel').onclick = () => document.getElementById('reset-modal').classList.add('is-hidden');
document.getElementById('btn-reset-confirm').onclick = () => {
  profiles = {
    vanguard: createArpgGameState({ classId: 'vanguard', seed: 101 }),
    arcanist: createArpgGameState({ classId: 'arcanist', seed: 202 }),
    gravewarden: createArpgGameState({ classId: 'gravewarden', seed: 303 })
  };
  activeClassId = 'vanguard';
  game = profiles[activeClassId];
  persistArpg(profiles, activeClassId);
  document.getElementById('reset-modal').classList.add('is-hidden');
  triggerHaptic('heavy');
  renderHud();
};

document.getElementById('btn-drawer').onclick = () => { renderDrawer(); document.getElementById('gear-modal').classList.remove('is-hidden'); };
document.getElementById('btn-close-drawer').onclick = () => document.getElementById('gear-modal').classList.add('is-hidden');
document.getElementById('btn-salvage-all').onclick = () => {
  const res = salvageUnequippedItems(game);
  if (res.salvagedCount > 0) {
    persistArpg(profiles, activeClassId);
    triggerHaptic('medium');
    audioSys.playImpact(380, 0.1);
    renderDrawer();
    renderHud();
  }
};

document.getElementById('btn-toast-equip').onclick = () => {
  if (pendingUpgradeToastItem) {
    equipBagItem(game, pendingUpgradeToastItem.id);
    pendingUpgradeToastItem = null;
    document.getElementById('upgrade-toast').classList.add('is-hidden');
    persistArpg(profiles, activeClassId);
    triggerHaptic('double');
    audioSys.playBell();
    renderHud();
  }
};
document.getElementById('btn-toast-dismiss').onclick = () => document.getElementById('upgrade-toast').classList.add('is-hidden');

document.getElementById('btn-primary').addEventListener('pointerdown', (e) => { e.preventDefault(); firePrimary(); });
document.querySelectorAll('.skill-btn').forEach((btn) => {
  btn.addEventListener('pointerdown', (e) => { e.preventDefault(); fireSkill(Number(btn.dataset.skill)); });
});
document.getElementById('btn-ult').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (castUltimate(game).ok) { triggerHaptic('double'); audioSys.playBell(); renderHud(); }
});
document.getElementById('btn-potion').addEventListener('pointerdown', (e) => {
  e.preventDefault();
  if (useHealthPotion(game).ok) { triggerHaptic('light'); audioSys.playImpact(780, 0.08); renderHud(); }
});
document.getElementById('btn-pickup').addEventListener('pointerdown', (e) => { e.preventDefault(); tryPickupNearby(); });
document.getElementById('btn-revive').onclick = () => { reviveInRift(game); triggerHaptic('medium'); renderHud(); };

const canvasEl = document.getElementById('arpg-canvas');
canvasEl.addEventListener('pointerdown', (e) => {
  const rect = canvasEl.getBoundingClientRect();
  const wPos = screenToWorld(e.clientX - rect.left, e.clientY - rect.top, game.player.x, game.player.y, rect.width, rect.height);
  const clickedDrop = game.drops.find((d) => d.kind === 'item' && dist(wPos.wx, wPos.wy, d.x, d.y) <= 1.25);
  if (clickedDrop) {
    const res = pickupFloorDrop(game, clickedDrop.id);
    if (res.picked) {
      persistArpg(profiles, activeClassId);
      triggerHaptic('light');
      if (res.isCrUpgrade) {
        pendingUpgradeToastItem = res.item;
        document.getElementById('toast-text').textContent = `${res.item.name} (+CR Upgrade!)`;
        document.getElementById('upgrade-toast').classList.remove('is-hidden');
      }
    }
    renderHud();
    return;
  }
  firePrimary(wPos.wx, wPos.wy);
  renderHud();
});

const vzone = document.getElementById('vstick-zone');
const vknob = document.getElementById('vstick-knob');
const updateStick = (clientX, clientY) => {
  const r = vzone.getBoundingClientRect();
  const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  const dx = clientX - cx, dy = clientY - cy;
  const maxR = r.width / 2 - 14;
  const d = Math.hypot(dx, dy);
  const clampedD = Math.min(maxR, d);
  const nx = d > 1 ? dx / d : 0, ny = d > 1 ? dy / d : 0;
  vknob.style.transform = `translate(${nx * clampedD}px, ${ny * clampedD}px)`;
  vstickMove = { dx: nx + ny, dy: ny - nx };
};
vzone.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  stickPointerId = e.pointerId;
  try { vzone.setPointerCapture(e.pointerId); } catch {}
  updateStick(e.clientX, e.clientY);
});
vzone.addEventListener('pointermove', (e) => {
  if (e.pointerId === stickPointerId) updateStick(e.clientX, e.clientY);
});
const endStick = (e) => {
  if (e.pointerId === stickPointerId) {
    stickPointerId = null;
    vstickMove = { dx: 0, dy: 0 };
    vknob.style.transform = '';
  }
};
vzone.addEventListener('pointerup', endStick);
vzone.addEventListener('pointercancel', endStick);

window.addEventListener('keydown', (e) => {
  keysDown.add(e.code);
  if (e.code === 'KeyJ') firePrimary();
  else if (e.code === 'Digit1' || e.code === 'KeyQ') fireSkill(0);
  else if (e.code === 'Digit2' || e.code === 'KeyE') {
    if (e.code === 'KeyE' && game.drops.some((d) => d.kind === 'item' && dist(game.player.x, game.player.y, d.x, d.y) <= 2.8)) {
      tryPickupNearby();
    } else {
      fireSkill(1);
    }
  }
  else if (e.code === 'Digit3' || e.code === 'KeyR') fireSkill(2);
  else if (e.code === 'Digit4' || e.code === 'KeyT') fireSkill(3);
  else if (e.code === 'Space' || e.code === 'KeyF') { e.preventDefault(); if (castUltimate(game).ok) { triggerHaptic('double'); audioSys.playBell(); } }
  else if (e.code === 'KeyH') { if (useHealthPotion(game).ok) triggerHaptic('light'); }
});
window.addEventListener('keyup', (e) => keysDown.delete(e.code));

window.addEventListener('apk-lifecycle', (e) => {
  if (e.detail === 'pause') {
    audioSys.pausedByLifecycle = true;
    keysDown.clear();
    vstickMove = { dx: 0, dy: 0 };
    persistArpg(profiles, activeClassId);
  } else if (e.detail === 'resume') {
    audioSys.pausedByLifecycle = false;
  }
});

window.__handleAndroidBack = () => {
  if (!document.getElementById('reset-modal').classList.contains('is-hidden')) {
    document.getElementById('reset-modal').classList.add('is-hidden');
    return 'handled';
  }
  if (!document.getElementById('gear-modal').classList.contains('is-hidden')) {
    document.getElementById('gear-modal').classList.add('is-hidden');
    return 'handled';
  }
  if (!document.getElementById('upgrade-toast').classList.contains('is-hidden')) {
    document.getElementById('upgrade-toast').classList.add('is-hidden');
    return 'handled';
  }
  return 'exit';
};

let lastTs = 0;
function loop(ts) {
  const dt = lastTs ? Math.min(0.05, (ts - lastTs) / 1000) : 0.016;
  lastTs = ts;

  let sx = 0, sy = 0;
  if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) sx -= 1;
  if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) sx += 1;
  if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) sy -= 1;
  if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) sy += 1;
  const move = sx !== 0 || sy !== 0 ? { dx: sx + sy, dy: sy - sx } : vstickMove;

  if (document.getElementById('gear-modal').classList.contains('is-hidden')) {
    stepArpgWorld(game, dt, move);
    if (game.riftTier > lastObservedTier) {
      lastObservedTier = game.riftTier;
      if (typeof awardParagonXp === 'function') {
        awardParagonXp(game, 220);
      }
      audioSys.playBell();
      triggerHaptic('double');
      persistArpg(profiles, activeClassId);
    } else if (game.kills > lastObservedKills) {
      lastObservedKills = game.kills;
      saveAccumulator += 1;
      if (saveAccumulator >= 3) {
        saveAccumulator = 0;
        persistArpg(profiles, activeClassId);
      }
    }
    if (game.drops.length > lastObservedDrops) {
      const newest = game.drops[game.drops.length - 1];
      if (newest?.kind === 'item' && newest.item?.rarity === 'legendary') {
        audioSys.playBell();
        triggerHaptic('double');
      }
    }
    lastObservedDrops = game.drops.length;
  }

  for (let i = slashVfx.length - 1; i >= 0; i--) {
    slashVfx[i].ttl -= dt;
    if (slashVfx[i].ttl <= 0) slashVfx.splice(i, 1);
  }

  renderDungeon();
  renderHud();
  requestAnimationFrame(loop);
}

renderHud();
requestAnimationFrame(loop);
setTimeout(() => {
  const sp = document.getElementById('boot-splash');
  if (sp) {
    sp.style.opacity = '0';
    setTimeout(() => sp.classList.add('is-hidden'), 360);
  }
}, 280);
