// Mobile APK UI controller for Apex Shift (combined into assets/app.js by build-apks.mjs)

const SAVE_KEY = 'apexshift_save_v1';
const SUBSYSTEM_LABELS = {
  engine: { title: 'Engine Block', desc: 'Forged internals & cam lift (+6.8% Torque/stage)' },
  turbo: { title: 'Twin Turbo', desc: 'Higher boost pressure (+7.8% Torque/stage)' },
  intake: { title: 'Carbon Intake', desc: 'Airflow & +90 RPM redline headroom/stage' },
  nitrous: { title: 'Nitrous Oxide', desc: 'Boosts total N2O shot energy (kJ)' },
  body: { title: 'Aero & Chassis', desc: 'Carbon weight reduction (-3.2% mass/stage)' },
  tires: { title: 'Drag Radials', desc: 'Compound launch grip (+0.095 μ/stage)' },
  transmission: { title: 'Sequential Box', desc: 'Cuts shift power-cut delay' }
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

function loadSavedGarage() {
  let raw = '';
  try {
    if (window.AndroidBridge && typeof window.AndroidBridge.loadState === 'function') {
      raw = window.AndroidBridge.loadState() || '';
    }
  } catch {}
  if (!raw) {
    try { raw = localStorage.getItem(SAVE_KEY) || ''; } catch {}
  }
  return hydrateGarageSave(raw);
}

function persistGarage(state) {
  const json = serializeGarageSave(state);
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
  osc1: null,
  osc2: null,
  gain: null,
  filter: null,
  ensureInit() {
    if (!this.enabled || this.pausedByLifecycle) return false;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 340;
      this.gain = this.ctx.createGain();
      this.gain.gain.value = 0.0001;
      this.osc1 = this.ctx.createOscillator();
      this.osc1.type = 'sawtooth';
      this.osc2 = this.ctx.createOscillator();
      this.osc2.type = 'triangle';
      this.osc1.connect(this.filter);
      this.osc2.connect(this.filter);
      this.filter.connect(this.gain);
      this.gain.connect(this.ctx.destination);
      this.osc1.start();
      this.osc2.start();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    return true;
  },
  setEngineSound(rpm, throttle, active, n2o) {
    if (!this.enabled || this.pausedByLifecycle || !this.ctx || !this.gain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.gain.gain.setTargetAtTime(0.0001, now, 0.06);
      return;
    }
    const baseHz = clamp(32 + (rpm / 9500) * 165 + (n2o ? 28 : 0), 30, 260);
    this.osc1.frequency.setTargetAtTime(baseHz, now, 0.03);
    this.osc2.frequency.setTargetAtTime(baseHz * 1.5, now, 0.03);
    this.filter.frequency.setTargetAtTime(240 + throttle * 650 + (n2o ? 500 : 0), now, 0.04);
    this.gain.gain.setTargetAtTime(0.035 + throttle * 0.045, now, 0.04);
  },
  playClick(freq = 540, dur = 0.06) {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(freq * 1.4, now + dur);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + dur);
  },
  playShiftPop(perfect = false) {
    if (!this.ensureInit()) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = 'square';
    o.frequency.setValueAtTime(perfect ? 420 : 210, now);
    o.frequency.exponentialRampToValueAtTime(85, now + 0.09);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    o.connect(g);
    g.connect(this.ctx.destination);
    o.start(now);
    o.stop(now + 0.09);
  }
};

let garage = loadSavedGarage();
let activeTab = 'showroom';
let selectedEventId = RACE_EVENTS[0].id;
let camYaw = 0.42;
let isDraggingCam = false;
let lastDragX = 0;
let dynoSnapshot = null;
let raceState = null;
let lastFrameTs = 0;
let stripParticles = [];
let backfireTimer = 0;
let gasPointerId = null;

window.__APEX_STATE__ = () => ({ garage, activeTab, raceState, dynoSnapshot });

const PAINT_SWATCHES = ['#d97706', '#dc2626', '#15803d', '#0284c7', '#e2e8f0', '#334155'];
const RIM_SWATCHES = ['#f8fafc', '#cbd5e1', '#d97706', '#1e293b'];
const CALIPER_SWATCHES = ['#ef4444', '#f59e0b', '#06b6d4', '#10b981'];

const carImg = typeof Image !== 'undefined' ? new Image() : null;
if (carImg) carImg.src = 'img/car.png';
const tintCache = new Map();
function tintedCar(paint) {
  const key = String(paint);
  if (tintCache.has(key)) return tintCache.get(key);
  const c = document.createElement('canvas');
  c.width = carImg.naturalWidth; c.height = carImg.naturalHeight;
  const g = c.getContext('2d');
  g.drawImage(carImg, 0, 0);
  g.globalCompositeOperation = 'multiply';
  g.fillStyle = paint;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(carImg, 0, 0);
  g.globalCompositeOperation = 'screen';
  g.globalAlpha = 0.18;
  g.drawImage(carImg, 0, 0);
  tintCache.set(key, c);
  return c;
}

function drawCarGraphic(ctx, x, y, scale, spec, paint, rim, caliper, options = {}) {
  if (carImg && carImg.complete && carImg.naturalWidth && typeof paint === 'string') {
    const { pitchRad = 0, yaw = 0, n2o = false, backfire = false, showShadow = true } = options;
    const cw = 262, ch = cw * carImg.naturalHeight / carImg.naturalWidth;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(pitchRad);
    ctx.scale(scale * (1 - Math.abs(yaw) * 0.14), scale);
    if (showShadow) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.beginPath(); ctx.ellipse(0, 31, 140, 12, 0, 0, Math.PI * 2); ctx.fill();
    }
    const t = performance.now();
    if (n2o || backfire) {
      const len = (n2o ? 70 : 38) + Math.sin(t * 0.05) * 10;
      const fg = ctx.createLinearGradient(-128, 0, -128 - len, 0);
      fg.addColorStop(0, '#ffffff');
      fg.addColorStop(0.3, n2o ? '#38bdf8' : '#fbbf24');
      fg.addColorStop(1, 'rgba(14,165,233,0)');
      ctx.fillStyle = fg;
      ctx.beginPath(); ctx.moveTo(-124, 6); ctx.lineTo(-128 - len, 14); ctx.lineTo(-124, 22); ctx.closePath(); ctx.fill();
    }
    ctx.drawImage(tintedCar(paint), -cw / 2, 30 - ch * 0.93, cw, ch);
    ctx.restore();
    return;
  }
  return drawCarVector(ctx, x, y, scale, spec, paint, rim, caliper, options);
}

function drawCarVector(ctx, x, y, scale, spec, paint, rim, caliper, options = {}) {
  const { wheelAngle = 0, pitchRad = 0, yaw = 0, n2o = false, backfire = false, showShadow = true } = options;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(pitchRad);
  ctx.scale(scale * (1 - Math.abs(yaw) * 0.14), scale);

  if (showShadow) {
    const sh = ctx.createRadialGradient(0, 28, 10, 0, 28, 155);
    sh.addColorStop(0, 'rgba(0,0,0,0.62)');
    sh.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sh;
    ctx.beginPath();
    ctx.ellipse(0, 30, 152, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  if (n2o) {
    const flameLen = 42 + Math.sin(performance.now() * 0.05) * 10;
    const fg = ctx.createLinearGradient(-122, 14, -122 - flameLen, 14);
    fg.addColorStop(0, '#ffffff');
    fg.addColorStop(0.35, '#38bdf8');
    fg.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.moveTo(-120, 8);
    ctx.lineTo(-120 - flameLen, 14);
    ctx.lineTo(-120, 20);
    ctx.closePath();
    ctx.fill();
  } else if (backfire) {
    const bg = ctx.createRadialGradient(-124, 15, 2, -130, 15, 22);
    bg.addColorStop(0, '#fef08a');
    bg.addColorStop(0.5, '#f97316');
    bg.addColorStop(1, 'rgba(239,68,68,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(-130, 15, 22, 0, Math.PI * 2);
    ctx.fill();
  }

  const isSuper = spec.style.bodyType === 'supercar' || spec.style.bodyType === 'hypercar';
  const roofTop = isSuper ? -36 : -44;
  const rearDeck = isSuper ? -18 : -22;
  const hoodLine = isSuper ? -11 : -16;

  ctx.beginPath();
  ctx.moveTo(-124, 14);
  ctx.lineTo(-122, -8);
  ctx.lineTo(-104, rearDeck);
  ctx.lineTo(-42, roofTop);
  ctx.lineTo(18, roofTop);
  ctx.lineTo(66, hoodLine);
  ctx.lineTo(122, -4);
  ctx.lineTo(126, 16);
  ctx.lineTo(106, 22);
  ctx.lineTo(-108, 22);
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(0, roofTop, 0, 24);
  bodyGrad.addColorStop(0, paint);
  bodyGrad.addColorStop(0.42, paint);
  bodyGrad.addColorStop(0.55, '#0f172a');
  bodyGrad.addColorStop(0.7, paint);
  bodyGrad.addColorStop(1, '#0b0f17');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  const sweep = ctx.createLinearGradient(-120, roofTop, 120, 18);
  sweep.addColorStop(0, 'rgba(255,255,255,0.03)');
  sweep.addColorStop(0.46, 'rgba(255,255,255,0.34)');
  sweep.addColorStop(0.54, 'rgba(255,255,255,0.05)');
  sweep.addColorStop(1, 'rgba(255,255,255,0.16)');
  ctx.fillStyle = sweep;
  ctx.fill();

  ctx.lineWidth = 1.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.stroke();

  if (spec.tier >= 2) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(-116, rearDeck - 13, 6, 14);
    ctx.fillStyle = paint;
    ctx.beginPath();
    ctx.moveTo(-128, rearDeck - 16);
    ctx.lineTo(-96, rearDeck - 12);
    ctx.lineTo(-98, rearDeck - 8);
    ctx.lineTo(-128, rearDeck - 11);
    ctx.closePath();
    ctx.fill();
  }

  ctx.beginPath();
  ctx.moveTo(-64, rearDeck + 2);
  ctx.lineTo(-36, roofTop + 5);
  ctx.lineTo(15, roofTop + 5);
  ctx.lineTo(52, hoodLine + 2);
  ctx.closePath();
  const glassGrad = ctx.createLinearGradient(-30, roofTop, 40, hoodLine);
  glassGrad.addColorStop(0, '#1e293b');
  glassGrad.addColorStop(0.5, '#334155');
  glassGrad.addColorStop(1, '#0f172a');
  ctx.fillStyle = glassGrad;
  ctx.fill();

  ctx.fillStyle = '#fef3c7';
  ctx.beginPath();
  ctx.ellipse(118, -1, 7, 3, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ef4444';
  ctx.fillRect(-124, -6, 6, 7);

  for (const wx of [-74, 76]) {
    ctx.save();
    ctx.translate(wx, 18);
    ctx.fillStyle = '#090d14';
    ctx.beginPath();
    ctx.arc(0, 0, 23, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#475569';
    ctx.beginPath();
    ctx.arc(0, 0, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = caliper;
    ctx.beginPath();
    ctx.arc(-5, -4, 6, 1.5, 4.2);
    ctx.lineTo(0, 0);
    ctx.fill();
    ctx.rotate(wheelAngle);
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(0, 0, 15.5, 0, Math.PI * 2);
    ctx.stroke();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * 15, Math.sin(a) * 15);
      ctx.stroke();
    }
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

function renderShowroom() {
  const canvas = document.getElementById('showroom-canvas');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(280, Math.round(rect.width));
  const h = Math.max(150, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const spec = getCarSpec(garage.selectedCarId);
  const progress = garage.ownedCars[spec.id];

  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#090d14');
  bgGrad.addColorStop(0.65, '#141c2b');
  bgGrad.addColorStop(1, '#0b0f17');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = 'rgba(248,250,252,0.08)';
  ctx.fillRect(w * 0.14, 14, w * 0.72, 9);
  ctx.fillRect(w * 0.24, 28, w * 0.52, 4);

  const floorY = h * 0.74;
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth) {
    const bh = h * 0.95, bw = bh * backdropImg.naturalWidth / backdropImg.naturalHeight;
    ctx.globalAlpha = 0.75;
    ctx.drawImage(backdropImg, (w - bw) / 2 + Math.sin(camYaw) * 14, 0, bw, bh);
    ctx.globalAlpha = 1;
    const sg = ctx.createLinearGradient(0, h * 0.4, 0, h);
    sg.addColorStop(0, 'rgba(8,10,16,0)');
    sg.addColorStop(0.75, 'rgba(8,10,16,0.82)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, w, h);
  }
  const flGrad = ctx.createRadialGradient(w / 2, floorY, 20, w / 2, floorY, w * 0.45);
  flGrad.addColorStop(0, 'rgba(245,158,11,0.18)');
  flGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = flGrad;
  ctx.beginPath();
  ctx.ellipse(w / 2, floorY, w * 0.44, 30, 0, 0, Math.PI * 2);
  ctx.fill();

  const scale = clamp(Math.min(w / 340, h / 195), 0.72, 1.45);
  ctx.save();
  ctx.globalAlpha = 0.22;
  ctx.translate(0, floorY * 2 + 40 * scale);
  ctx.scale(1, -0.45);
  drawCarGraphic(ctx, w / 2, floorY, scale, spec, progress.paint, progress.rim, progress.caliper, {
    yaw: Math.sin(camYaw) * 0.7,
    showShadow: false
  });
  ctx.restore();

  drawCarGraphic(ctx, w / 2, floorY - 22 * scale, scale, spec, progress.paint, progress.rim, progress.caliper, {
    yaw: Math.sin(camYaw) * 0.7,
    wheelAngle: camYaw * 2
  });

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 12px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`TIER ${spec.tier} · ${spec.maker.toUpperCase()}`, 12, 22);
  ctx.textAlign = 'right';
  ctx.fillText(spec.drivetrain, w - 12, 22);
}

function renderDynoChart() {
  const canvas = document.getElementById('dyno-canvas');
  if (!canvas) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(280, Math.round(rect.width));
  const h = Math.max(180, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const spec = getCarSpec(garage.selectedCarId);
  const progress = garage.ownedCars[spec.id];
  dynoSnapshot = runDynoSimulation(spec, progress);

  ctx.fillStyle = '#0b0f17';
  ctx.fillRect(0, 0, w, h);

  const pad = { l: 46, r: 44, t: 20, b: 28 };
  const plotW = w - pad.l - pad.r;
  const plotH = h - pad.t - pad.b;
  const maxTq = Math.max(300, Math.ceil(dynoSnapshot.peakTorqueNm / 100) * 100);
  const maxHp = Math.max(250, Math.ceil(dynoSnapshot.peakPowerHp / 100) * 100);
  const minRpm = dynoSnapshot.curve[0].rpm;
  const maxRpm = dynoSnapshot.curve[dynoSnapshot.curve.length - 1].rpm;

  ctx.strokeStyle = '#263144';
  ctx.lineWidth = 1;
  ctx.font = '12px sans-serif';
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.l, y);
    ctx.lineTo(w - pad.r, y);
    ctx.stroke();

    ctx.fillStyle = '#f59e0b';
    ctx.textAlign = 'right';
    ctx.fillText(`${Math.round(maxTq * (1 - i / 4))}`, pad.l - 6, y + 4);

    ctx.fillStyle = '#0ea5e9';
    ctx.textAlign = 'left';
    ctx.fillText(`${Math.round(maxHp * (1 - i / 4))}`, w - pad.r + 6, y + 4);
  }

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  dynoSnapshot.curve.forEach((pt, idx) => {
    const px = pad.l + ((pt.rpm - minRpm) / Math.max(1, maxRpm - minRpm)) * plotW;
    const py = pad.t + (1 - pt.torqueNm / maxTq) * plotH;
    if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.strokeStyle = '#0ea5e9';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  dynoSnapshot.curve.forEach((pt, idx) => {
    const px = pad.l + ((pt.rpm - minRpm) / Math.max(1, maxRpm - minRpm)) * plotW;
    const py = pad.t + (1 - pt.powerHp / maxHp) * plotH;
    if (idx === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  });
  ctx.stroke();

  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.fillText(`${minRpm} RPM`, pad.l + 24, h - 7);
  ctx.fillText(`Peak ${dynoSnapshot.peakPowerHp} HP / ${dynoSnapshot.peakTorqueNm} Nm`, w / 2, h - 7);
  ctx.fillText(`${maxRpm} RPM`, w - pad.r - 24, h - 7);

  document.getElementById('dyno-060').textContent = `${dynoSnapshot.time0to60.toFixed(2)}s`;
  document.getElementById('dyno-q-et').textContent = `${dynoSnapshot.quarterMileEt.toFixed(3)}s`;
  document.getElementById('dyno-q-mph').textContent = `${dynoSnapshot.quarterMileTrapMph.toFixed(1)} mph`;
  document.getElementById('dyno-h-et').textContent = `${dynoSnapshot.halfMileEt.toFixed(3)}s`;
  document.getElementById('dyno-h-mph').textContent = `${dynoSnapshot.halfMileTrapMph.toFixed(1)} mph`;
}

function renderTachometer(vehicle, spec, upgrades, phase) {
  const canvas = document.getElementById('tach-canvas');
  if (!canvas) return;
  const dpr = window.devicePixelRatio || 1;
  const w = 216, h = 148;
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);

  const cx = w / 2, cy = 104, r = 74;
  const startAng = Math.PI * 0.85, endAng = Math.PI * 2.15;
  const redline = getEffectiveRedline(spec, upgrades);
  const maxScale = Math.ceil((redline + 800) / 1000) * 1000;
  const rpmToAng = (rpm) => startAng + clamp(rpm / maxScale, 0, 1) * (endAng - startAng);

  ctx.lineWidth = 11;
  ctx.strokeStyle = '#263144';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAng, endAng);
  ctx.stroke();

  const [gMin, gMax] = phase === 'countdown' ? spec.launchBand : spec.shiftBand;
  ctx.strokeStyle = '#10b981';
  ctx.beginPath();
  ctx.arc(cx, cy, r, rpmToAng(gMin), rpmToAng(gMax));
  ctx.stroke();

  ctx.strokeStyle = '#ef4444';
  ctx.beginPath();
  ctx.arc(cx, cy, r, rpmToAng(redline), endAng);
  ctx.stroke();

  ctx.fillStyle = '#f1f5f9';
  ctx.font = '600 12px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let k = 0; k <= maxScale / 1000; k++) {
    const a = rpmToAng(k * 1000);
    if (k % 2 === 0 || k === maxScale / 1000) {
      ctx.fillText(String(k), cx + Math.cos(a) * (r - 20), cy + Math.sin(a) * (r - 20));
    }
  }

  const needleAng = rpmToAng(vehicle.rpm);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAng) * (r - 6), cy + Math.sin(needleAng) * (r - 6));
  ctx.stroke();

  ctx.fillStyle = '#f1f5f9';
  ctx.beginPath();
  ctx.arc(cx, cy, 5, 0, Math.PI * 2);
  ctx.fill();

  ctx.font = '700 12px monospace';
  ctx.fillText(`${Math.round(vehicle.rpm)} RPM`, cx, cy + 24);
}

const backdropImg = typeof Image !== 'undefined' ? new Image() : null;
if (backdropImg) backdropImg.src = 'img/backdrop.jpg';

function renderStripCanvas() {
  const canvas = document.getElementById('strip-canvas');
  if (!canvas || !raceState) return;
  const rect = canvas.getBoundingClientRect();
  const dpr = window.devicePixelRatio || 1;
  const w = Math.max(280, Math.round(rect.width));
  const h = Math.max(150, Math.round(rect.height));
  if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
    canvas.width = w * dpr;
    canvas.height = h * dpr;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const { player, rival, playerSpec, playerProgress, rivalSpec, phase, countdownTimer, targetDistanceM } = raceState;

  const sky = ctx.createLinearGradient(0, 0, 0, h * 0.56);
  sky.addColorStop(0, '#070b14');
  sky.addColorStop(0.65, '#172033');
  sky.addColorStop(1, '#3b2416');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);

  const roadTop = h * 0.5;
  if (backdropImg && backdropImg.complete && backdropImg.naturalWidth) {
    const bh = h * 0.78, bw = bh * (backdropImg.naturalWidth / backdropImg.naturalHeight);
    const par = (-(player.distanceM * 3)) % bw;
    for (let bx = par - bw; bx < w; bx += bw) ctx.drawImage(backdropImg, bx, roadTop - bh * 0.62, bw, bh);
    const fade = ctx.createLinearGradient(0, 0, 0, h);
    fade.addColorStop(0, 'rgba(7,11,20,0.35)');
    fade.addColorStop(1, 'rgba(7,11,20,0.55)');
    ctx.fillStyle = fade;
    ctx.fillRect(0, 0, w, h);
  }
  const road = ctx.createLinearGradient(0, roadTop, 0, h);
  road.addColorStop(0, 'rgba(24,28,36,0.88)');
  road.addColorStop(1, 'rgba(8,10,14,0.96)');
  ctx.fillStyle = road;
  ctx.fillRect(0, roadTop, w, h - roadTop);

  const camMeters = player.distanceM;
  const pxPerMeter = 18;
  const startMarker = Math.floor((camMeters - 10) / 25) * 25;
  for (let m = startMarker; m < camMeters + 60; m += 25) {
    if (m < 0) continue;
    const sx = w * 0.28 + (m - camMeters) * pxPerMeter;
    ctx.fillStyle = '#334155';
    ctx.fillRect(sx, roadTop - 48, 4, 48);
    const lampGlow = ctx.createRadialGradient(sx + 2, roadTop - 46, 2, sx + 2, roadTop - 46, 28);
    lampGlow.addColorStop(0, 'rgba(251,191,36,0.55)');
    lampGlow.addColorStop(1, 'rgba(251,191,36,0)');
    ctx.fillStyle = lampGlow;
    ctx.beginPath();
    ctx.arc(sx + 2, roadTop - 46, 28, 0, Math.PI * 2);
    ctx.fill();

    if (m > 0 && m % 100 === 0) {
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(sx - 20, roadTop - 28, 44, 17);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 12px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${m}m`, sx + 2, roadTop - 15);
    }
  }

  ctx.fillStyle = '#cbd5e1';
  const dashOffset = ((camMeters * pxPerMeter) % 40);
  for (let dx = -dashOffset; dx < w + 40; dx += 40) {
    ctx.fillRect(dx, roadTop + (h - roadTop) * 0.45, 22, 3);
  }

  const finX = w * 0.28 + (targetDistanceM - camMeters) * pxPerMeter;
  if (finX > -40 && finX < w + 40) {
    for (let r = 0; r < 10; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#f8fafc' : '#0f172a';
      ctx.fillRect(finX, roadTop + r * ((h - roadTop) / 10), 10, (h - roadTop) / 10);
    }
  }

  const rivalScreenX = w * 0.28 + (rival.distanceM - camMeters) * pxPerMeter;
  if (rivalScreenX > -160 && rivalScreenX < w + 160) {
    drawCarGraphic(ctx, rivalScreenX, roadTop + (h - roadTop) * 0.24, 0.52, rivalSpec,
      rivalSpec.style.paint, rivalSpec.style.rim, rivalSpec.style.caliper, {
        wheelAngle: rival.distanceM * 3.1,
        pitchRad: rival.shiftTimer > 0 ? 0.015 : -0.018,
        n2o: rival.n2oActive
      });
  }

  for (const p of stripParticles) {
    ctx.fillStyle = `rgba(226,232,240,${p.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }

  if (phase === 'racing' && player.speedMps > 20) {
    const sp = Math.min(1, (player.speedMps - 20) / 60), tt = performance.now() / 16;
    ctx.strokeStyle = `rgba(226,240,255,${(0.10 + sp * 0.28).toFixed(2)})`;
    ctx.lineWidth = 1.4;
    for (let i = 0; i < 16; i++) {
      const ly = roadTop + 6 + ((i * 37) % Math.max(10, h - roadTop - 8));
      const lx = w - ((tt * (6 + (i % 5) * 3) * (0.5 + sp) + i * 91) % (w + 120));
      ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 30 + sp * 70, ly); ctx.stroke();
    }
  }

  const playerPitch = player.shiftTimer > 0 ? 0.018 : (player.throttle > 0.2 && player.speedMps < 25 ? -0.028 : -0.01);
  drawCarGraphic(ctx, w * 0.28, roadTop + (h - roadTop) * 0.68, 0.62, playerSpec,
    playerProgress.paint, playerProgress.rim, playerProgress.caliper, {
      wheelAngle: player.distanceM * 3.1,
      pitchRad: playerPitch,
      n2o: player.n2oActive,
      backfire: backfireTimer > 0
    });

  if (phase === 'countdown') {
    const treeX = w - 66, treeY = 14;
    ctx.fillStyle = 'rgba(15,23,42,0.92)';
    ctx.fillRect(treeX, treeY, 48, 102);
    ctx.strokeStyle = '#334155';
    ctx.strokeRect(treeX, treeY, 48, 102);
    const bulbs = [
      { y: treeY + 18, on: countdownTimer <= 2.4, color: '#f59e0b' },
      { y: treeY + 41, on: countdownTimer <= 1.6, color: '#f59e0b' },
      { y: treeY + 64, on: countdownTimer <= 0.8, color: '#f59e0b' },
      { y: treeY + 87, on: countdownTimer <= 0.05, color: '#10b981' }
    ];
    for (const b of bulbs) {
      ctx.fillStyle = b.on ? b.color : '#1e293b';
      ctx.beginPath();
      ctx.arc(treeX + 24, b.y, 8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function renderAllUI() {
  const spec = getCarSpec(garage.selectedCarId);
  const progress = garage.ownedCars[spec.id];
  const stats = getCarStats(spec, progress);

  document.getElementById('hdr-car-subtitle').textContent = `T${spec.tier} · ${spec.name} · ${spec.drivetrain}`;
  document.getElementById('hdr-pp').textContent = `PP ${stats.pp}`;
  document.getElementById('hdr-ep').textContent = `+${stats.evoPoints} EP`;
  document.getElementById('hdr-cash').textContent = `$${garage.cash.toLocaleString()}`;
  document.getElementById('hdr-record').textContent = `${garage.wins}W-${garage.losses}L`;

  document.getElementById('stat-hp').textContent = `${stats.peakPowerHp} HP`;
  document.getElementById('stat-tq').textContent = `${stats.peakTorqueNm} Nm`;
  document.getElementById('stat-wt').textContent = `${stats.massKg} kg`;
  document.getElementById('stat-grip').textContent = `${stats.gripMu} μ`;

  document.querySelectorAll('.nav-tab').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.tab === activeTab);
  });
  ['showroom', 'upgrades', 'dyno', 'race'].forEach((t) => {
    document.getElementById(`panel-${t}`).classList.toggle('is-hidden', activeTab !== t);
  });

  renderSwatches();
  renderRoster();
  renderUpgrades();
  syncTuningSliders();
  renderEvents();

  if (activeTab === 'showroom') renderShowroom();
  if (activeTab === 'dyno') renderDynoChart();
}

function renderSwatches() {
  const progress = garage.ownedCars[garage.selectedCarId];
  const makeRow = (elId, colors, current, field) => {
    const row = document.getElementById(elId);
    row.innerHTML = '';
    colors.forEach((hex) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-dot${current === hex ? ' is-active' : ''}`;
      btn.style.backgroundColor = hex;
      btn.setAttribute('aria-label', `${field} ${hex}`);
      btn.onclick = () => {
        progress[field] = hex;
        persistGarage(garage);
        triggerHaptic('light');
        audioSys.playClick(620, 0.04);
        renderAllUI();
      };
      row.appendChild(btn);
    });
  };
  makeRow('swatches-paint', PAINT_SWATCHES, progress.paint, 'paint');
  makeRow('swatches-rim', RIM_SWATCHES, progress.rim, 'rim');
  makeRow('swatches-caliper', CALIPER_SWATCHES, progress.caliper, 'caliper');
}

function renderRoster() {
  const grid = document.getElementById('car-roster-grid');
  grid.innerHTML = '';
  CAR_ROSTER.forEach((car) => {
    const owned = Boolean(garage.ownedCars[car.id]);
    const selected = garage.selectedCarId === car.id;
    const card = document.createElement('div');
    card.className = `roster-card${selected ? ' is-active' : ''}`;
    card.innerHTML = `
      <div>
        <div class="card-head"><span class="badge-tag">Tier ${car.tier}</span><span class="card-sub">${car.drivetrain}</span></div>
        <div class="card-title">${car.name}</div>
        <div class="card-sub">${car.peakTorqueNm} Nm · ${car.baseMassKg} kg</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = selected ? 'btn-primary' : owned ? 'btn-secondary' : (garage.cash >= car.price ? 'btn-action btn-emerald' : 'btn-secondary is-disabled');
    btn.textContent = selected ? 'Active Car' : owned ? 'Select Car' : `Buy $${car.price.toLocaleString()}`;
    btn.onclick = () => {
      const res = purchaseCar(garage, car.id);
      if (res.ok) {
        garage = res.state;
        persistGarage(garage);
        triggerHaptic('medium');
        audioSys.playClick(740, 0.07);
        renderAllUI();
      }
    };
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function renderUpgrades() {
  const spec = getCarSpec(garage.selectedCarId);
  const progress = garage.ownedCars[spec.id];
  const stats = getCarStats(spec, progress);
  document.getElementById('upg-summary').textContent = `${spec.name} · ${stats.peakPowerHp} HP · ${stats.massKg} kg · Shift ${stats.shiftDelaySec}s`;

  const grid = document.getElementById('upgrades-grid');
  grid.innerHTML = '';
  UPGRADE_SUBSYSTEMS.forEach((sub) => {
    const stage = progress.upgrades[sub] ?? 0;
    const cost = getUpgradeCost(spec, sub, stage + 1);
    const info = SUBSYSTEM_LABELS[sub];
    const canBuy = stage < 5 && garage.cash >= cost;
    const pips = Array.from({ length: 5 }, (_, idx) => `<span class="pip${idx < stage ? ' pip-on' : ''}"></span>`).join('');

    const card = document.createElement('div');
    card.className = 'upg-card';
    card.innerHTML = `
      <div>
        <div class="card-head"><span class="card-title">${info.title}</span><span class="badge-tag tabular">Stage ${stage}/5</span></div>
        <p class="card-sub">${info.desc}</p>
        <div class="pip-row">${pips}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.disabled = stage >= 5 || !canBuy;
    btn.className = stage >= 5 ? 'btn-secondary pill-green' : (canBuy ? 'btn-primary' : 'btn-secondary is-disabled');
    btn.textContent = stage >= 5 ? 'Max Stage Installed' : `Upgrade Stage ${stage + 1} ($${cost.toLocaleString()})`;
    btn.onclick = () => {
      const res = purchaseUpgrade(garage, spec.id, sub);
      if (res.ok) {
        garage = res.state;
        persistGarage(garage);
        triggerHaptic('medium');
        audioSys.playClick(680, 0.06);
        renderAllUI();
      }
    };
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function syncTuningSliders() {
  const spec = getCarSpec(garage.selectedCarId);
  const progress = garage.ownedCars[spec.id];
  const n2oSpec = computeNitrousSpec(spec, progress.upgrades, progress.tuning.n2oRatio);

  document.getElementById('slider-n2o').value = Math.round(progress.tuning.n2oRatio * 100);
  document.getElementById('slider-fd').value = Math.round(progress.tuning.finalDrive * 100);
  document.getElementById('slider-psi').value = progress.tuning.tirePsi;

  document.getElementById('tune-n2o-val').textContent = n2oSpec.durationSec > 0
    ? `+${Math.round(n2oSpec.powerKw * 1.341)} HP / ${n2oSpec.durationSec.toFixed(1)}s`
    : 'Stage 1 N2O Needed';
  document.getElementById('tune-fd-val').textContent = `${progress.tuning.finalDrive.toFixed(2)}:1`;
  document.getElementById('tune-psi-val').textContent = `${progress.tuning.tirePsi} PSI`;
}

function renderEvents() {
  const grid = document.getElementById('events-grid');
  grid.innerHTML = '';
  const spec = getCarSpec(garage.selectedCarId);
  const curEv = RACE_EVENTS.find((e) => e.id === selectedEventId) || RACE_EVENTS[0];
  document.getElementById('race-selected-info').textContent = `${curEv.title} (${curEv.distanceType === 'half' ? '1/2 mi' : '1/4 mi'})`;

  RACE_EVENTS.forEach((ev) => {
    const defeated = garage.defeatedBosses.includes(ev.id);
    const card = document.createElement('div');
    card.className = `event-card${ev.id === selectedEventId ? ' is-active' : ''}`;
    const badgeText = ev.kind === 'boss' ? (defeated ? 'BOSS DEFEATED' : 'CREW BOSS') : ev.kind.toUpperCase();
    card.innerHTML = `
      <div>
        <div class="card-head">
          <span class="${ev.kind === 'boss' ? 'badge-boss' : 'badge-tag'}">${badgeText} · T${ev.tier}</span>
          <span class="badge-tag">${ev.distanceType === 'half' ? '1/2 MI' : '1/4 MI'}</span>
        </div>
        <div class="card-title">${ev.title}</div>
        <div class="card-sub">${ev.rivalName} (${ev.targetEt.toFixed(2)}s)</div>
        <div class="pill-amber tabular">+$${ev.rewardCash.toLocaleString()}</div>
      </div>
    `;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn-primary';
    btn.textContent = `Race (${spec.name})`;
    btn.onclick = () => startRace(ev);
    card.appendChild(btn);
    grid.appendChild(card);
  });
}

function showCallout(text, colorClass = 'pill-amber') {
  const el = document.getElementById('strip-callout');
  el.textContent = text;
  el.className = `strip-callout ${colorClass}`;
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.add('is-hidden'), 1100);
}

function startRace(event) {
  selectedEventId = event.id;
  const playerSpec = getCarSpec(garage.selectedCarId);
  const playerProgress = garage.ownedCars[playerSpec.id];
  const player = createRaceVehicle(playerSpec, playerProgress);
  player.gear = 0;
  const rivalBundle = createRivalForEvent(event);

  raceState = {
    event,
    playerSpec,
    playerProgress,
    player,
    rivalSpec: rivalBundle.spec,
    rivalProgress: rivalBundle.progress,
    rival: rivalBundle.vehicle,
    phase: 'countdown',
    countdownTimer: 2.6,
    targetDistanceM: event.distanceType === 'half' ? HALF_MILE_M : QUARTER_MILE_M,
    throttleHeld: false
  };
  stripParticles = [];
  backfireTimer = 0;

  document.getElementById('race-lobby').classList.add('is-hidden');
  document.getElementById('race-arena').classList.remove('is-hidden');
  document.getElementById('timeslip-modal').classList.add('is-hidden');
  document.getElementById('strip-event-title').textContent = event.title;
  document.getElementById('strip-distance-badge').textContent = event.distanceType === 'half' ? '1/2 MILE' : '1/4 MILE';
  document.getElementById('strip-finish-label').textContent = `Finish (${Math.round(raceState.targetDistanceM)}m)`;
  showCallout('HOLD GAS TO REV INTO GREEN LAUNCH BAND', 'pill-amber');
  triggerHaptic('light');
  audioSys.ensureInit();
}

function launchPlayerCar() {
  if (!raceState || raceState.player.gear !== 0) return;
  const { player, playerSpec } = raceState;
  const grade = classifyLaunch(playerSpec, player.rpm);
  player.launchGrade = grade;
  player.gear = 1;
  player.throttle = 1;
  if (grade === 'bog') {
    player.rpm = Math.max(playerSpec.idleRpm + 400, player.rpm * 0.72);
    showCallout('BOGGED LAUNCH', 'pill-amber');
    triggerHaptic('light');
  } else if (grade === 'perfect') {
    player.speedMps = 4.2;
    showCallout('PERFECT LAUNCH!', 'pill-green');
    triggerHaptic('double');
  } else if (grade === 'wheelspin') {
    player.slipRatio = 0.45;
    showCallout('WHEELSPIN!', 'pill-red');
    triggerHaptic('heavy');
  } else {
    player.speedMps = 2.1;
    showCallout('GOOD LAUNCH', 'pill-amber');
    triggerHaptic('medium');
  }
  audioSys.playShiftPop(grade === 'perfect');
}

function handleShiftUp() {
  if (!raceState || raceState.phase !== 'racing' || raceState.player.gear < 1) return;
  const res = shiftUp(raceState.player, raceState.playerSpec, raceState.playerProgress);
  if (res.shifted) {
    audioSys.playShiftPop(res.grade === 'perfect');
    triggerHaptic(res.grade === 'perfect' ? 'double' : 'medium');
    if (res.grade === 'perfect') {
      backfireTimer = 0.14;
      showCallout(`PERFECT SHIFT -> GEAR ${res.gear}`, 'pill-green');
    } else if (res.grade === 'overrev') {
      showCallout(`OVER-REV -> GEAR ${res.gear}`, 'pill-red');
    } else if (res.grade === 'early') {
      showCallout(`EARLY SHIFT -> GEAR ${res.gear}`, 'pill-amber');
    } else {
      showCallout(`GOOD SHIFT -> GEAR ${res.gear}`, 'pill-sky');
    }
  }
}

function handleShiftDown() {
  if (!raceState || raceState.phase !== 'racing' || raceState.player.gear <= 1) return;
  const res = shiftDown(raceState.player, raceState.playerSpec);
  if (res.shifted) {
    triggerHaptic('light');
    audioSys.playClick(300, 0.06);
  }
}

function handleFireN2O() {
  if (!raceState || raceState.phase !== 'racing') return;
  if (activateNitrous(raceState.player)) {
    triggerHaptic('heavy');
    audioSys.playClick(880, 0.1);
    showCallout('NITROUS ENGAGED!', 'pill-sky');
  }
}

function finishRace() {
  raceState.phase = 'finished';
  audioSys.setEngineSound(0, 0, false, false);
  const { player, rival, event } = raceState;
  const won = player.finishTimeSec <= rival.finishTimeSec;
  const perfectBonus = player.perfectShifts * 350;
  garage = recordRaceOutcome(garage, won, { ...event, rewardCash: won ? event.rewardCash + perfectBonus : event.rewardCash });
  persistGarage(garage);
  triggerHaptic(won ? 'double' : 'heavy');

  const outEl = document.getElementById('slip-outcome');
  outEl.textContent = won ? 'VICTORY!' : 'DEFEAT';
  outEl.className = `card-title ${won ? 'pill-green' : 'pill-red'}`;
  const payout = won ? event.rewardCash + perfectBonus : Math.round(event.rewardCash * 0.25);
  document.getElementById('slip-reward').textContent = `+$${payout.toLocaleString()}`;
  document.getElementById('slip-p-et').textContent = `${player.finishTimeSec.toFixed(3)}s`;
  document.getElementById('slip-r-et').textContent = `${rival.finishTimeSec.toFixed(3)}s`;
  document.getElementById('slip-p-mph').textContent = `${(player.trapSpeedMps * MPS_TO_MPH).toFixed(1)} mph`;
  document.getElementById('slip-r-mph').textContent = `${(rival.trapSpeedMps * MPS_TO_MPH).toFixed(1)} mph`;
  document.getElementById('slip-p-060').textContent = `${(player.time0to60 ?? 9.99).toFixed(2)}s`;
  document.getElementById('slip-r-060').textContent = `${(rival.time0to60 ?? 9.99).toFixed(2)}s`;
  document.getElementById('slip-p-launch').textContent = player.launchGrade || 'good';
  document.getElementById('slip-p-shifts').textContent = `${player.perfectShifts} (+$${perfectBonus})`;
  document.getElementById('timeslip-modal').classList.remove('is-hidden');
  renderAllUI();
}

function exitStripToLobby() {
  raceState = null;
  gasPointerId = null;
  audioSys.setEngineSound(0, 0, false, false);
  document.getElementById('timeslip-modal').classList.add('is-hidden');
  document.getElementById('race-arena').classList.add('is-hidden');
  document.getElementById('race-lobby').classList.remove('is-hidden');
}

function stepLoop(ts) {
  const dt = lastFrameTs ? Math.min(0.05, (ts - lastFrameTs) / 1000) : 0.016;
  lastFrameTs = ts;

  if (raceState && raceState.phase !== 'finished') {
    const { player, rival, playerSpec, playerProgress, rivalSpec, rivalProgress, targetDistanceM } = raceState;
    if (raceState.phase === 'countdown') {
      player.throttle = raceState.throttleHeld ? 1 : 0;
      stepRaceVehicle(player, playerSpec, playerProgress, dt);
      raceState.countdownTimer -= dt;
      if (raceState.countdownTimer <= 0) {
        raceState.phase = 'racing';
        player.elapsedSec = 0;
        rival.elapsedSec = 0;
        launchPlayerCar();
      }
    } else if (raceState.phase === 'racing') {
      player.throttle = raceState.throttleHeld ? 1 : 0.48;
      if (!player.finished) {
        stepRaceVehicle(player, playerSpec, playerProgress, dt);
        if (player.distanceM >= targetDistanceM) {
          player.finished = true;
          player.finishTimeSec = player.elapsedSec;
          player.trapSpeedMps = player.speedMps;
        }
      }
      if (!rival.finished) {
        stepRivalAI(rival, rivalSpec, rivalProgress, dt);
        if (rival.distanceM >= targetDistanceM) {
          rival.finished = true;
          rival.finishTimeSec = rival.elapsedSec;
          rival.trapSpeedMps = rival.speedMps;
        }
      }
      if (player.slipRatio > 0.05 && Math.random() < 0.65) {
        stripParticles.push({ x: 80, y: 165, r: 5 + Math.random() * 6, alpha: 0.55 });
      }
      if (player.finished && rival.finished) finishRace();
    }

    backfireTimer = Math.max(0, backfireTimer - dt);
    stripParticles = stripParticles.filter((p) => {
      p.x -= 220 * dt; p.y -= 18 * dt; p.r += 16 * dt; p.alpha -= 1.3 * dt;
      return p.alpha > 0.02;
    });

    document.getElementById('strip-timer').textContent = `${(raceState.phase === 'countdown' ? 0 : player.elapsedSec).toFixed(3)}s`;
    document.getElementById('hud-mph').textContent = `${Math.round(player.speedMps * MPS_TO_MPH)} MPH`;
    document.getElementById('hud-gear').textContent = player.gear === 0 ? 'N' : String(player.gear);
    const n2oPct = player.n2oTotalSec > 0 ? Math.round((player.n2oRemainingSec / player.n2oTotalSec) * 100) : 0;
    document.getElementById('hud-n2o-pct').textContent = `${n2oPct}%`;

    const gripEl = document.getElementById('hud-grip-badge');
    if (player.slipRatio > 0.05) {
      gripEl.textContent = 'WHEELSPIN!';
      gripEl.className = 'stat-pill pill-red';
    } else {
      gripEl.textContent = player.n2oActive ? 'N2O BOOST' : 'GRIP OK';
      gripEl.className = `stat-pill ${player.n2oActive ? 'pill-sky' : 'pill-green'}`;
    }

    document.getElementById('minimap-player').style.width = `${clamp((player.distanceM / targetDistanceM) * 100, 0, 100)}%`;
    document.getElementById('minimap-rival').style.width = `${clamp((rival.distanceM / targetDistanceM) * 100, 0, 100)}%`;
    const gap = player.distanceM - rival.distanceM;
    document.getElementById('strip-gap-readout').textContent = raceState.phase === 'countdown'
      ? `Tree: ${Math.max(0, raceState.countdownTimer).toFixed(1)}s`
      : `${gap >= 0 ? '+' : ''}${gap.toFixed(1)}m vs Rival`;

    audioSys.setEngineSound(player.rpm, player.throttle, true, player.n2oActive);
    renderStripCanvas();
    renderTachometer(player, playerSpec, playerProgress.upgrades, raceState.phase);
  }
  requestAnimationFrame(stepLoop);
}

// ===== Wire Mobile & Desktop Controls =====
document.querySelectorAll('.nav-tab').forEach((btn) => {
  btn.onclick = () => {
    activeTab = btn.dataset.tab;
    if (activeTab !== 'race' && raceState) exitStripToLobby();
    triggerHaptic('light');
    renderAllUI();
  };
});

document.getElementById('btn-go-upgrades').onclick = () => { activeTab = 'upgrades'; renderAllUI(); };
document.getElementById('btn-go-race').onclick = () => { activeTab = 'race'; renderAllUI(); };

document.getElementById('btn-audio').onclick = () => {
  audioSys.enabled = !audioSys.enabled;
  document.getElementById('btn-audio').textContent = audioSys.enabled ? 'Audio: ON' : 'Audio: OFF';
  if (audioSys.enabled) audioSys.playClick(660, 0.06);
  else audioSys.setEngineSound(0, 0, false, false);
};

document.getElementById('btn-haptics').onclick = () => {
  hapticsEnabled = !hapticsEnabled;
  document.getElementById('btn-haptics').textContent = hapticsEnabled ? 'Haptics: ON' : 'Haptics: OFF';
  if (hapticsEnabled) triggerHaptic('light');
};

document.getElementById('btn-reset-save').onclick = () => document.getElementById('reset-modal').classList.remove('is-hidden');
document.getElementById('btn-reset-cancel').onclick = () => document.getElementById('reset-modal').classList.add('is-hidden');
document.getElementById('btn-reset-confirm').onclick = () => {
  garage = createInitialGarageState();
  persistGarage(garage);
  document.getElementById('reset-modal').classList.add('is-hidden');
  triggerHaptic('heavy');
  renderAllUI();
};

document.querySelectorAll('.cam-btn').forEach((btn) => {
  btn.onclick = () => {
    camYaw = btn.dataset.cam === 'profile' ? 0 : btn.dataset.cam === 'studio' ? 0.45 : -0.58;
    renderShowroom();
  };
});

const showroomCanvas = document.getElementById('showroom-canvas');
showroomCanvas.addEventListener('pointerdown', (e) => { isDraggingCam = true; lastDragX = e.clientX; });
window.addEventListener('pointermove', (e) => {
  if (!isDraggingCam) return;
  camYaw = clamp(camYaw + (e.clientX - lastDragX) * 0.012, -1.1, 1.1);
  lastDragX = e.clientX;
  renderShowroom();
});
window.addEventListener('pointerup', () => { isDraggingCam = false; });

document.getElementById('slider-n2o').oninput = (e) => {
  garage = tuneCar(garage, garage.selectedCarId, { n2oRatio: Number(e.target.value) / 100 });
  persistGarage(garage);
  syncTuningSliders();
};
document.getElementById('slider-fd').oninput = (e) => {
  garage = tuneCar(garage, garage.selectedCarId, { finalDrive: Number(e.target.value) / 100 });
  persistGarage(garage);
  syncTuningSliders();
};
document.getElementById('slider-psi').oninput = (e) => {
  garage = tuneCar(garage, garage.selectedCarId, { tirePsi: Number(e.target.value) });
  persistGarage(garage);
  syncTuningSliders();
};
document.getElementById('btn-tune-reset').onclick = () => {
  const spec = getCarSpec(garage.selectedCarId);
  garage = tuneCar(garage, garage.selectedCarId, spec.defaultTuning);
  persistGarage(garage);
  renderAllUI();
};
document.getElementById('btn-run-dyno').onclick = () => {
  triggerHaptic('medium');
  audioSys.playClick(520, 0.08);
  renderAllUI();
};

// Multi-touch pointerdown controls for strip pedals
const gasBtn = document.getElementById('btn-gas');
gasBtn.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  gasPointerId = e.pointerId;
  if (raceState) raceState.throttleHeld = true;
});
window.addEventListener('pointerup', (e) => {
  if (e.pointerId === gasPointerId) {
    gasPointerId = null;
    if (raceState) raceState.throttleHeld = false;
  }
});
window.addEventListener('pointercancel', (e) => {
  if (e.pointerId === gasPointerId) {
    gasPointerId = null;
    if (raceState) raceState.throttleHeld = false;
  }
});

document.getElementById('btn-shift-up').addEventListener('pointerdown', (e) => { e.preventDefault(); handleShiftUp(); });
document.getElementById('btn-shift-down').addEventListener('pointerdown', (e) => { e.preventDefault(); handleShiftDown(); });
document.getElementById('btn-n2o').addEventListener('pointerdown', (e) => { e.preventDefault(); handleFireN2O(); });

document.getElementById('btn-abort-race').onclick = exitStripToLobby;
document.getElementById('btn-rematch').onclick = () => { if (raceState) startRace(raceState.event); };
document.getElementById('btn-slip-garage').onclick = () => {
  exitStripToLobby();
  activeTab = 'showroom';
  renderAllUI();
};

window.addEventListener('keydown', (e) => {
  if (activeTab !== 'race' || !raceState || raceState.phase === 'finished') return;
  if (e.code === 'Space') { e.preventDefault(); raceState.throttleHeld = true; }
  else if (e.code === 'ArrowUp' || e.code === 'KeyD' || e.code === 'ShiftRight') { e.preventDefault(); handleShiftUp(); }
  else if (e.code === 'ArrowDown' || e.code === 'KeyA') { e.preventDefault(); handleShiftDown(); }
  else if (e.code === 'KeyW' || e.code === 'KeyN') { e.preventDefault(); handleFireN2O(); }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space' && raceState) raceState.throttleHeld = false;
});

window.addEventListener('apk-lifecycle', (e) => {
  if (e.detail === 'pause') {
    audioSys.pausedByLifecycle = true;
    audioSys.setEngineSound(0, 0, false, false);
    if (raceState) raceState.throttleHeld = false;
  } else if (e.detail === 'resume') {
    audioSys.pausedByLifecycle = false;
  }
});

window.__handleAndroidBack = () => {
  if (!document.getElementById('reset-modal').classList.contains('is-hidden')) {
    document.getElementById('reset-modal').classList.add('is-hidden');
    return 'handled';
  }
  if (!document.getElementById('timeslip-modal').classList.contains('is-hidden')) {
    exitStripToLobby();
    return 'handled';
  }
  if (raceState) {
    exitStripToLobby();
    return 'handled';
  }
  if (activeTab !== 'showroom') {
    activeTab = 'showroom';
    renderAllUI();
    return 'handled';
  }
  return 'exit';
};

window.addEventListener('resize', () => {
  if (activeTab === 'showroom') renderShowroom();
  if (activeTab === 'dyno') renderDynoChart();
});

renderAllUI();
requestAnimationFrame(stepLoop);
setTimeout(() => {
  const sp = document.getElementById('boot-splash');
  if (sp) {
    sp.style.opacity = '0';
    setTimeout(() => sp.classList.add('is-hidden'), 360);
  }
}, 280);
