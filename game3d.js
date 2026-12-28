/* =========================================================================
   NYC BUSINESS 3D – game3d.js
   Spiltilstand, førstepersons-controller, økonomi, interaktion, telefon-UI,
   medarbejderstyring, lyd, milepæle, gemning og main loop.
   ========================================================================= */
'use strict';

const SAVE_KEY = 'nyc-biz-3d-v1';
const EYE = 1.66;
const PLAYER_R = 0.3;
const WALK_SPEED = 3.4, RUN_SPEED = 5.9, GRAVITY = 16, JUMP_V = 5.2;
const UNLOCK_BIZ = DATA3D.EMPLOYEE_UNLOCK_BIZ;
const BIZ = DATA3D.businesses;
const SPAWN = { x: -49, z: 11.8, yaw: 0, pitch: -0.04 };
const $ = (id) => document.getElementById(id);
const SUPPLIER_PRICE = 2000;           // indkøberen (supplier) koster $2.000 at ansætte
// Ingen indkøbsgebyr: indkøberen betaler selv de varer, han bestiller – din konto bliver ikke rørt.
const SUPPLIER_NAMES = ['Sam', 'Alex', 'Charlie', 'Robin', 'Kim', 'Jamie', 'Taylor', 'Casey', 'Milo', 'Nico'];

/* ---- Bilvaskens reparationsstation (værksted): $150 pr. fiks, mange forskellige opgaver ---- */
const CARWASH_PREMIUM_COST = 15000;  // Premium-opgradering af Bilvask (låses op når alle 6 medarbejdere er ansat)
const REPAIR_PAY = 150;              // grundbeløb pr. repareret bil (ganges med salgsbonussen og Premium ×2)
const REPAIR_RAISE_SEC = 1.1;        // sek. at løfte bilen op
const REPAIR_LOWER_SEC = 1.1;        // sek. at sænke bilen ned
const REPAIR_MECH_STEP = 1.6;        // sek. pr. opgave for en ansat Mekaniker
const REPAIR_ARRIVE_MIN = 4.5;       // sek. ventetid før næste bil (rigtig tid)
const REPAIR_ARRIVE_MAX = 8.0;
const REPAIR_FIRST_DELAY = 2.5;      // første bil kommer hurtigt, når værkstedet åbner
const REPAIR_PLAYER_CD = 0.42;       // sek. mellem spillerens E-tryk
const REPAIR_TASKS = {
  oil: { icon: '🛢️', name: 'Skift olie' },
  filter: { icon: '🌬️', name: 'Skift luftfilter' },
  plugs: { icon: '⚡', name: 'Skift tændrør' },
  battery: { icon: '🔋', name: 'Skift batteri' },
  brakes: { icon: '🛑', name: 'Skift bremseklodser' },
  tire: { icon: '🛞', name: 'Skift dæk' },
  suspension: { icon: '🔩', name: 'Skift støddæmper' },
  radiator: { icon: '❄️', name: 'Fiks køler' },
  belts: { icon: '🔗', name: 'Skift rem' },
  exhaust: { icon: '💨', name: 'Fiks udstødning' },
  lights: { icon: '💡', name: 'Fiks lygter' },
  clutch: { icon: '⚙️', name: 'Skift kobling' },
  ac: { icon: '🔥', name: 'Fiks varmeapparat' },
  wipers: { icon: '🌧️', name: 'Skift viskerblade' },
  alternator: { icon: '🔌', name: 'Skift generator' }
};
const REPAIR_JOBS = [
  { id: 'service', icon: '🛢️', name: 'Olie- og filterservice', tasks: ['oil', 'filter', 'plugs'] },
  { id: 'brakes', icon: '🛑', name: 'Bremse- og dækservice', tasks: ['brakes', 'tire', 'suspension'] },
  { id: 'electric', icon: '🔋', name: 'El- og batteriservice', tasks: ['battery', 'alternator', 'lights'] },
  { id: 'cooling', icon: '❄️', name: 'Køler- og varmeservice', tasks: ['radiator', 'ac', 'belts'] },
  { id: 'exhaust', icon: '💨', name: 'Udstødnings- og koblingsservice', tasks: ['exhaust', 'clutch', 'belts'] },
  { id: 'inspection', icon: '💡', name: 'Syn og vedligehold', tasks: ['lights', 'wipers', 'tire'] },
  { id: 'engine', icon: '⚡', name: 'Motor- og tændingsservice', tasks: ['plugs', 'oil', 'filter'] },
  { id: 'gearbox', icon: '⚙️', name: 'Gear- og koblingsservice', tasks: ['clutch', 'oil', 'belts'] }
];
const REPAIR_CAR_COLORS = ['#f2c230', '#d94b3d', '#3b82c4', '#e8e8e8', '#2f9e5b', '#8b5cf6', '#f97316', '#0ea5e9'];
// Forventet antal fikser pr. spiltime med en Mekaniker (bruges til oversigt + offline-beregning)
const REPAIR_EST_PER_HOUR = DATA3D.SECONDS_PER_GAME_HOUR / (3 * REPAIR_MECH_STEP + (REPAIR_ARRIVE_MIN + REPAIR_ARRIVE_MAX) / 2 + REPAIR_RAISE_SEC + REPAIR_LOWER_SEC);
function freshRepairState() { return { state: 'idle', timer: REPAIR_FIRST_DELAY, job: null, step: 0, lift: 0, autoT: 0, playerCd: 0, carId: 0, carColor: '#f2c230', lastJobId: null, lastStepAt: 0, lastByStaff: false }; }

/* ------------------------------ state --------------------------------- */
function freshState() {
  const owned = {}, staff = {}, roster = {}, stock = {}, todayRevenue = {};
  for (const b of BIZ) {
    owned[b.id] = b.id === 'lemonade'; staff[b.id] = {}; roster[b.id] = b.slots.map(() => null);
    stock[b.id] = DATA3D.stockDefaults(b); todayRevenue[b.id] = 0;
  }
  return {
    bank: DATA3D.START_BANK, totalMinutes: DATA3D.START_MINUTES, owned, staff, roster, stock, todayRevenue, kit: kitDef(), special: null,
    supplier: null, todaySupplierFees: 0, todaySupplierSpend: 0, todaySupplierOrders: 0, carwashPremium: false,
    unlocked: false, won: false, muted: false, playTime: 0, manualClicks: 0, totalEarned: 0, lemonadeSales: 0,
    stats: { invPurchases: 0, cogsTotal: 0, ordersPlaced: 0, wagesPaid: 0, bonusIncome: 0, supplierFees: 0, supplierSpend: 0, supplierOrders: 0, carwashRepairs: 0, staffRepairs: 0, repairIncome: 0, playerRepairTasks: 0, staffRepairTasks: 0 },
    milestones: {}, lastSeen: Date.now(), px: SPAWN.x, pz: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch
  };
}
const GAME = {
  state: freshState(), started: false, phoneOpen: false, modalOpen: false, startedOnce: false,
  app: 'biz', selected: null, savedAtBoot: false, awayInfo: null, forcePlay: false, lastHour: null, hourLedger: null, rainAllowed: true,
  empSeq: 1, orderSeq: 1, staffBiz: null, stockBiz: null, stockTab: 'supplies', stockStatus: {}, lastStockAlertAt: 0, simQuiet: false, stockVisAt: 0,
  specialKey: null, specialPreviewKey: null, specialActive: undefined, specialBannerAt: 0,
  staffAI: { maker: { cd: 0, hintCd: 0, spHintCd: 0, specKey: null }, seller: { cd: 0 } },
  supplierAcc: 0, supplierWarnAt: 0, supplierBlockedUntil: 0,
  repair: freshRepairState()
};
let keys = {}, vel = { x: 0, z: 0 }, onGround = true, vy = 0, locked = false, currentInteract = null, currentTalk = null, currentKit = null, textTimer = 0;
let lastStep = 0, workCd = {}, lastHornSnd = 0, ambientT = 0, startCamT = 0;

/* ------------------------------ formatting ---------------------------- */
const NF0 = new Intl.NumberFormat('da-DK', { maximumFractionDigits: 0 });
function trimDec(s) { return s.replace(/(,\d*?[1-9])0+$/, '$1').replace(/,0+$/, ''); }
function fmtPlain(v, f) { return trimDec(v.toLocaleString('da-DK', { maximumFractionDigits: f })); }
function fmtMoney(v) {
  if (!isFinite(v)) return '$∞';
  const neg = v < 0; v = Math.abs(v); let out;
  if (v < 100) out = fmtPlain(v, 2);
  else if (v < 1e7) out = NF0.format(Math.round(v));
  else {
    const units = [[1e15, 'billiard'], [1e12, 'bill.'], [1e9, 'mia.'], [1e6, 'mio.']];
    for (const [div, suf] of units) { if (v >= div) { const q = v / div; out = fmtPlain(q, q < 10 ? 2 : q < 100 ? 1 : 0) + ' ' + suf; break; } }
  }
  return (neg ? '−$' : '$') + out;
}
function fmtSigned(v) { return (v >= 0 ? '+$' : '−$') + fmtMoney(Math.abs(v)).replace(/^\$/, ''); }
function fmtHM(h, m) { return String(((h % 24) + 24) % 24).padStart(2, '0') + ':' + String(Math.floor(m)).padStart(2, '0'); }
function dayInfo(min) { min = ((min % 100000000) + 100000000) % 100000000; const day = Math.floor(min / 1440) + 1; const m = min % 1440; return { day, hour: Math.floor(m / 60), minute: Math.floor(m % 60), hm: m / 60 }; }
function fmtDuration(sec) { sec = Math.max(0, Math.floor(sec)); if (sec < 60) return sec + ' sek'; const m = Math.floor(sec / 60); if (m < 60) return m + ' min'; const h = Math.floor(m / 60); return h + ' t' + (m % 60 ? ' ' + (m % 60) + ' min' : ''); }
function phaseOf(hm) {
  if (hm >= 5 && hm < 7) return { icon: '🌅', name: 'Tidlig morgen' };
  if (hm >= 7 && hm < 10) return { icon: '🚇', name: 'Morgenrush' };
  if (hm >= 10 && hm < 12) return { icon: '☀️', name: 'Formiddag' };
  if (hm >= 12 && hm < 14) return { icon: '🍽️', name: 'Frokosttid' };
  if (hm >= 14 && hm < 17) return { icon: '☀️', name: 'Eftermiddag' };
  if (hm >= 17 && hm < 19.5) return { icon: '🌆', name: 'Aftensrush' };
  if (hm >= 19.5 && hm < 22) return { icon: '🌃', name: 'Aften' };
  return { icon: '🌙', name: 'Nat' };
}

/* ------------------------------ audio --------------------------------- */
const sfx = {
  ctx: null, master: null, muted: false, buffers: {}, loops: {},
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { this.ctx = null; return; }
    this.master = this.ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.55; this.master.connect(this.ctx.destination);
    // noise buffer
    const len = this.ctx.sampleRate * 2; const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate); const d = buf.getChannelData(0);
    let b0 = 0; for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; b0 = 0.985 * b0 + 0.015 * w; d[i] = b0 * 4 + w * 0.2; }
    this.buffers.noise = buf;
    // ambient city loop
    this.makeLoop('city', 'lowpass', 420, 0.10);
    this.makeLoop('rain', 'highpass', 1200, 0.0);
    this.makeLoop('inside', 'lowpass', 160, 0.0);
  },
  makeLoop(name, ftype, freq, gain) {
    const src = this.ctx.createBufferSource(); src.buffer = this.buffers.noise; src.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = ftype; f.frequency.value = freq;
    const g = this.ctx.createGain(); g.gain.value = gain;
    src.connect(f); f.connect(g); g.connect(this.master); src.start();
    this.loops[name] = { src, f, g };
  },
  setLoop(name, gain, freq) { const l = this.loops[name]; if (!l) return; const t = this.ctx.currentTime; l.g.gain.setTargetAtTime(gain, t, 0.35); if (freq != null) l.f.frequency.setTargetAtTime(freq, t, 0.35); },
  update(env, inside) {
    if (!this.ctx) return;
    this.setLoop('city', inside ? 0.02 : (0.07 + env.night * 0.03), inside ? 200 : 420 - env.night * 120);
    this.setLoop('rain', env.rain * (inside ? 0.05 : 0.16), inside ? 700 : 1400);
    this.setLoop('inside', inside ? 0.035 : 0.0, 110);
  },
  tone(freq, dur, type, vol, delay, endFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0); const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(Math.max(20, freq), t0);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol || 0.05), t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.04);
  },
  noiseBurst(dur, vol, freq, type, delay) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + (delay || 0); const s = this.ctx.createBufferSource(); s.buffer = this.buffers.noise; s.loop = true;
    const f = this.ctx.createBiquadFilter(); f.type = type || 'bandpass'; f.frequency.value = freq || 800; f.Q.value = 1.2;
    const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol || 0.08, t0 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t0); s.stop(t0 + dur + 0.05);
  },
  door() { this.tone(210, 0.14, 'triangle', 0.045, 0, 140); this.noiseBurst(0.16, 0.035, 500, 'lowpass', 0.03); this.tone(150, 0.1, 'sine', 0.04, 0.16, 100); },
  cash() { this.tone(1320, 0.07, 'triangle', 0.045, 0); this.tone(1760, 0.11, 'sine', 0.04, 0.06); this.noiseBurst(0.06, 0.03, 3000, 'highpass', 0); },
  purchase() { [660, 880, 1100, 1320].forEach((f, i) => this.tone(f, 0.16, 'triangle', 0.055, i * 0.06)); this.tone(196, 0.25, 'sine', 0.05, 0); },
  unlock() { [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.24, 'triangle', 0.06, i * 0.09)); },
  milestone() { [784, 988, 1175, 1568].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.05, i * 0.07)); },
  win() { [523, 659, 784, 1046, 1318, 1568, 2093].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.06, i * 0.11)); this.tone(261, 1.2, 'sine', 0.05, 0.5); },
  deny() { this.tone(170, 0.14, 'sawtooth', 0.03, 0, 120); },
  step(run) { this.noiseBurst(0.05, run ? 0.045 : 0.032, 240 + Math.random() * 120, 'lowpass', 0); },
  ui() { this.tone(620, 0.05, 'triangle', 0.035, 0, 760); },
  crate(p) { const k = p || 1; this.noiseBurst(0.09, 0.07, 240 * k, 'lowpass', 0); this.tone(115 * k, 0.1, 'triangle', 0.055, 0, 62 * k); },
  clink() { this.tone(1460, 0.06, 'triangle', 0.035, 0); this.tone(2180, 0.09, 'sine', 0.028, 0.03); },
  pop() { this.tone(360, 0.07, 'triangle', 0.045, 0, 760); },
  ding() { this.tone(1046, 0.16, 'triangle', 0.05, 0); this.tone(1568, 0.24, 'sine', 0.045, 0.1); },
  blender(ms) {
    if (!this.ctx || this.muted) return; const dur = Math.max(0.4, (ms || 2000) / 1000); const t0 = this.ctx.currentTime;
    const o = this.ctx.createOscillator(), o2 = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square';
    o.frequency.setValueAtTime(62, t0); o.frequency.linearRampToValueAtTime(122, t0 + 0.22); o.frequency.setValueAtTime(122, t0 + dur - 0.25); o.frequency.linearRampToValueAtTime(58, t0 + dur);
    o2.frequency.setValueAtTime(124, t0); o2.frequency.linearRampToValueAtTime(246, t0 + 0.22); o2.frequency.setValueAtTime(246, t0 + dur - 0.25); o2.frequency.linearRampToValueAtTime(116, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.055, t0 + 0.08); g.gain.setValueAtTime(0.055, t0 + dur - 0.16); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); o2.connect(g); g.connect(this.master); o.start(t0); o.stop(t0 + dur + 0.05); o2.start(t0); o2.stop(t0 + dur + 0.05);
    this.noiseBurst(dur * 0.9, 0.04, 720, 'bandpass', 0.02);
  },
  pour(dur) {
    if (!this.ctx || this.muted) return; const d = Math.max(0.3, dur || 1.1);
    for (let i = 0; i < 6; i++) this.noiseBurst(0.13, 0.032, 430 + i * 46, 'bandpass', 0.12 + i * d / 8);
    this.tone(300, d * 0.8, 'sine', 0.02, 0.2, 520);
  },
  special() { [784, 988, 1175, 1568, 2093].forEach((f, i) => this.tone(f, 0.18, 'triangle', 0.05, i * 0.07)); this.tone(196, 0.35, 'sine', 0.05, 0); this.noiseBurst(0.35, 0.03, 5200, 'highpass', 0.05); },
  horn(vol) { const now = performance.now(); if (now - lastHornSnd < 900) return; lastHornSnd = now; const v = 0.028 * Math.max(0.25, Math.min(1, vol)); this.tone(415, 0.16, 'square', v, 0); this.tone(523, 0.16, 'square', v * 0.8, 0); this.tone(415, 0.22, 'square', v, 0.24); this.tone(523, 0.22, 'square', v * 0.8, 0.24); },
  ambHorn() { const f = 360 + Math.random() * 160; this.tone(f, 0.14, 'square', 0.018, 0); this.tone(f * 1.25, 0.14, 'square', 0.014, 0); this.tone(f, 0.2, 'square', 0.018, 0.2); this.tone(f * 1.25, 0.2, 'square', 0.014, 0.2); },
  clank() { this.tone(1180 + Math.random() * 500, 0.07, 'square', 0.02, 0); this.tone(420, 0.12, 'triangle', 0.03, 0.02, 300); },
  subway() { this.noiseBurst(1.2, 0.05, 90, 'lowpass', 0); this.tone(55, 1.0, 'sine', 0.04, 0, 40); },
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.55; }
};

/* ------------------------------ toasts / floaters / modal ------------- */
function toast(html, kind, ms) {
  const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.innerHTML = html;
  const c = $('toasts'); c.appendChild(el); while (c.children.length > 5) c.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, ms || 4300);
}
function floatText(text, cls, dx) {
  const el = document.createElement('div'); el.className = 'floater ' + (cls || ''); el.textContent = text;
  el.style.setProperty('--dx', (dx != null ? dx : Math.random() * 140 - 70).toFixed(0) + 'px');
  $('floaters').appendChild(el); setTimeout(() => el.remove(), 1200);
}
function showModal(html) {
  $('modalPanel').innerHTML = html; $('modalOverlay').classList.add('open'); GAME.modalOpen = true;
  if (document.pointerLockElement) document.exitPointerLock();
  updatePointerHint();
}
function closeModal() { $('modalOverlay').classList.remove('open'); $('modalPanel').innerHTML = ''; GAME.modalOpen = false; updatePointerHint(); }
function modalActions() { return {
  close: () => closeModal(),
  save: () => { save(); toast('<div class="toast-ico">💾</div><div><b>Spillet er gemt</b><span>Din fremgang ligger i browseren.</span></div>', 'mint'); closeModal(); },
  resetYes: () => { closeModal(); resetGame(); },
  awayOk: () => { closeModal(); if (GAME.awayInfo) { toast('<div class="toast-ico">🌆</div><div><b>Velkommen tilbage til New York!</b><span>Dine virksomheder har passet sig selv, mens du var væk.</span></div>', 'teal'); GAME.awayInfo = null; } lockPointer(); },
  winOk: () => { closeModal(); lockPointer(); }
}; }
$('modalOverlay').addEventListener('click', (e) => {
  if (e.target === $('modalOverlay')) { if ($('modalOverlay').dataset.closable === '1') closeModal(); return; }
  const b = e.target.closest('[data-mact]'); if (!b) return;
  sfx.init(); sfx.ui();
  const fn = modalActions()[b.dataset.mact]; if (fn) fn();
});

/* ------------------------------ milestones ---------------------------- */
function milestoneProg(ms) {
  const g = ms.goal, S = GAME.state;
  switch (g.type) {
    case 'manualClicks': return { cur: S.manualClicks, target: g.n };
    case 'ownedBiz': return { cur: S.owned[g.biz] ? 1 : 0, target: 1 };
    case 'staffAny': return { cur: staffCountAll(), target: g.n };
    case 'bizCount': return { cur: BIZ.filter((b) => S.owned[b.id]).length, target: g.n };
  }
  return { cur: 0, target: 1 };
}
function ownedCount() { return BIZ.filter((b) => GAME.state.owned[b.id]).length; }
function checkMilestones() {
  const S = GAME.state; let any = false;
  for (const ms of DATA3D.MILESTONES) {
    if (S.milestones[ms.id]) continue;
    const p = milestoneProg(ms);
    if (p.cur >= p.target) { S.milestones[ms.id] = true; any = true; toast(`<div class="toast-ico">${ms.icon}</div><div><b>Milepæl klaret: ${ms.title}</b><span>${ms.desc}</span></div>`, 'mint'); sfx.milestone(); }
  }
  return any;
}
function nextMilestone() { return DATA3D.MILESTONES.find((m) => !GAME.state.milestones[m.id]) || null; }

/* ------------------------------ staff / faste pladser ----------------- */
// Hver virksomhed har en fast, nummereret række pladser efter virksomhedens egne roller: nr. 1 = $500, nr. 2 = $1.000, nr. 3 = $1.500 …
// Fastarbejde: ingen opgave-, vagt- eller forfremmelses-knapper. Løn = 2 % af virksomhedens daglige indtjening i ALT (ikke pr. ansat), udbetalt ved midnat.
function roleOf(def, roleId) { return def.roles.find((r) => r.id === roleId); }
function rosterOf(bizId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; const n = def.slots.length;
  let arr = S.roster[bizId];
  if (!Array.isArray(arr)) arr = S.roster[bizId] = [];
  while (arr.length < n) arr.push(null);
  if (arr.length > n) arr.length = n;
  return arr;
}
function slotInfo(bizId, idx) { const def = DATA3D.byId[bizId]; const slot = def.slots[idx]; if (!slot) return null; return { idx, price: slot.price, role: roleOf(def, slot.roleId), slot }; }
function empEffort(e) { return (e && typeof e.effort === 'number') ? e.effort : 0.95; }
function filledCount(bizId) { const r = rosterOf(bizId); let n = 0; for (let i = 0; i < r.length; i++) if (r[i]) n++; return n; }
function syncHiredCounts() {
  const S = GAME.state;
  for (const def of BIZ) {
    const counts = {}; for (const r of def.roles) counts[r.id] = 0;
    const arr = rosterOf(def.id);
    for (let i = 0; i < arr.length; i++) { if (!arr[i]) continue; const rid = def.slots[i].roleId; if (counts[rid] != null) counts[rid]++; }
    S.staff[def.id] = counts;
  }
}
function staffCountAll() { let n = 0; for (const def of BIZ) n += filledCount(def.id); return n; }
function pickEmpName(bizId) {
  const names = (typeof NPC_NAMES !== 'undefined') ? NPC_NAMES : ['Maya', 'Oliver', 'Sofia', 'Noah', 'Emilie', 'Lucas'];
  const used = new Set(rosterOf(bizId).filter(Boolean).map((e) => e.name));
  let nm = names[Math.floor(Math.random() * names.length)];
  for (let i = 0; i < 10 && used.has(nm); i++) nm = names[Math.floor(Math.random() * names.length)];
  return nm;
}
// Alle ansatte har fast arbejdstid = hele åbningstiden (ingen vagter)
function activeEmployees(bizId) {
  const def = DATA3D.byId[bizId]; const arr = rosterOf(bizId); const out = [];
  for (let i = 0; i < arr.length; i++) { const e = arr[i]; if (!e) continue; const role = roleOf(def, def.slots[i].roleId); out.push({ id: bizId + ':' + i, slot: i, name: e.name, roleId: role.id, role, effort: empEffort(e) }); }
  return out;
}
function hiredNow(bizId, idx) { const arr = rosterOf(bizId); return idx >= 0 && idx < arr.length ? arr[idx] : null; }
function hireSlot(bizId, idx) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return false;
  if (!S.unlocked) { sfx.deny(); toast(`<div class="toast-ico">🔒</div><div><b>Medarbejdersystemet er låst</b><span>Du låser Personale op, når du har fået <b>${fmtMoney(STAFF_UNLOCK_MONEY)}</b> – du har <b>${fmtMoney(Math.min(STAFF_UNLOCK_MONEY, staffProgressMoney()))}</b> indtil videre.</span></div>`, 'red'); return false; }
  const arr = rosterOf(bizId); const info = slotInfo(bizId, idx); if (!info || arr[idx]) return false;
  if (S.bank + 1e-6 < info.price) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge</b><span>Plads nr. ${idx + 1} (${info.role.name}) koster ${fmtMoney(info.price)} at ansætte – du mangler ${fmtMoney(info.price - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(info.price, true)) return false;
  S.bank -= info.price;
  arr[idx] = { name: pickEmpName(bizId), roleId: info.role.id, effort: Math.round((0.86 + Math.random() * 0.2) * 100) / 100, hiredAt: S.totalMinutes };
  syncHiredCounts();
  sfx.tone(520, 0.07, 'triangle', 0.035, 0, 760); sfx.tone(780, 0.12, 'triangle', 0.035, 0.07);
  toast(`<div class="toast-ico">🧑‍💼</div><div><b>${htmlEsc(arr[idx].name)} er ansat som ${info.role.name}</b><span>Betalt: ${fmtMoney(info.price)} · fast plads nr. ${idx + 1}. Løn: 2 % af dagens indtjening i ${def.name} i alt (ikke pr. ansat), udbetalt ved midnat.</span></div>`, 'mint');
  checkMilestones(); HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
  return true;
}
function fireSlot(bizId, idx) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.unlocked) return;
  const arr = rosterOf(bizId); if (!arr[idx]) return;
  const info = slotInfo(bizId, idx); const e = arr[idx]; arr[idx] = null; syncHiredCounts();
  sfx.tone(420, 0.07, 'triangle', 0.028, 0, 300);
  toast(`<div class="toast-ico">👋</div><div><b>${htmlEsc(e.name)} er fyret</b><span>Plads nr. ${idx + 1} (${info.role.name}) er ledig igen til ${fmtMoney(info.price)}.</span></div>`, 'teal');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
}

/* ---- Medarbejdersystemet låses op, når du har fået $1.000 ---- */
function staffProgressMoney() { const S = GAME.state; return Math.max(S.bank || 0, S.totalEarned || 0); }
function checkStaffUnlock() {
  const S = GAME.state; if (S.unlocked) return false;
  if (!(S.bank >= STAFF_UNLOCK_MONEY || (S.totalEarned || 0) >= STAFF_UNLOCK_MONEY || S.owned[UNLOCK_BIZ])) return false;
  S.unlocked = true; sfx.unlock(); HUD.dirty = true; save();
  setTimeout(() => staffUnlockReveal('money'), 650);
  return true;
}
function staffUnlockReveal(reason) {
  if (GAME.phoneOpen) closePhone(false);
  const viaBiz = reason === 'carwash';
  showModal(`<div class="badge">🎉 Nyt system låst op</div><h2>Medarbejdersystemet er åbent!</h2><p class="story">${viaBiz ? 'Du ejer nu <b>Bilvask</b> – og dermed' : `Du har fået <b>${fmtMoney(STAFF_UNLOCK_MONEY)}</b> – og nu`} er medarbejdersystemet låst op permanent. Åbn telefonen (<b>P</b>) og vælg <b>👥 Personale</b> for at ansætte faste medarbejdere i <b>alle</b> dine virksomheder.</p><ul class="how"><li><span>👥</span><div><b>Faste pladser i rækkefølge:</b> Plads nr. 1 koster <b>$500</b>, nr. 2 <b>$1.000</b>, nr. 3 <b>$1.500</b> osv. Rækkefølgen følger virksomhedens egne roller (fx Bilvask: Bilvasker, Bilvasker, Indvendig rengøring, Kasse, Mekaniker, Bilvaskechef). Fastarbejde – kun <b>Ansæt</b> og <b>Fyr</b>.</div></li><li><span>💰</span><div><b>Løn:</b> Ingen timeløn. Virksomheden betaler <b>2 % af sin daglige indtjening i alt</b> (ikke pr. ansat) – uanset om der er 1 eller 6 ansatte. Pengene står som "skyldig løn" og udbetales automatisk ved midnat (eller når du bruger "Gem & skip natten").</div></li><li><span>📦</span><div><b>Supplies:</b> Under <b>📦 Lager</b> er der to faner: <b>📦 Supplies</b> (3 faste varer + bonusvarer) og <b>🏗️ Lageropgraderinger</b>. Bestil med den store knap – pengene trækkes straks. <b>Eller ansæt en Indkøber (supplier) til $2.000</b> under Personale – så køber han automatisk de 3 faste varer ind i alle dine virksomheder og betaler selv varerne – ingen gebyr.</div></li></ul><button class="cta" data-mact="close" type="button">Fedt – vis mig telefonen!</button>`);
  sfx.unlock();
}

/* ---- løn: 2 % af dagens indtjening i ALT pr. virksomhed (ikke pr. ansat) – reserveret og udbetalt ved midnat ---- */
function todayRevenueOf(bizId) { return Math.max(0, (GAME.state.todayRevenue && GAME.state.todayRevenue[bizId]) || 0); }
function addTodayRevenue(bizId, amount) {
  const S = GAME.state; if (!S.todayRevenue) S.todayRevenue = {}; if (!(amount > 0)) return;
  S.todayRevenue[bizId] = (S.todayRevenue[bizId] || 0) + amount;
}
// Lønprocent for en virksomhed: 2 % hvis den har mindst én ansat – ellers 0. Uanset antallet af ansatte er det 2 % i alt.
function wageRateFor(bizId) { return filledCount(bizId) > 0 ? DATA3D.EMPLOYEE_PROFIT_SHARE : 0; }
function owedWagesBiz(bizId) { return Math.round(wageRateFor(bizId) * todayRevenueOf(bizId) * 100) / 100; }
function owedWagesNow() { let t = 0; for (const def of BIZ) t += owedWagesBiz(def.id); return Math.round(t * 100) / 100; }
function settleDailyWages() {
  const S = GAME.state; let total = 0, count = 0; const per = [];
  for (const def of BIZ) {
    const n = filledCount(def.id); if (!n) continue;
    const pay = owedWagesBiz(def.id); count += n;
    if (pay > 0) { total += pay; per.push({ id: def.id, pay, n }); }
  }
  total = Math.round(total * 100) / 100;
  const paid = Math.min(total, Math.max(0, S.bank));
  S.bank -= paid; S.stats.wagesPaid = (S.stats.wagesPaid || 0) + paid;
  if (!S.todayRevenue) S.todayRevenue = {};
  for (const def of BIZ) S.todayRevenue[def.id] = 0;
  S.todaySupplierFees = 0; S.todaySupplierSpend = 0; S.todaySupplierOrders = 0; // dagens tal for indkøberen nulstilles ved midnat
  if (total > 0 && !GAME.simQuiet) {
    toast(`<div class="toast-ico">💼</div><div><b>Dagens løn er udbetalt: ${fmtMoney(paid)}</b><span>2 % af dagens indtjening i virksomheder med ansatte (i alt – ikke pr. medarbejder, ${count} ansat${count === 1 ? '' : 'e'}).${paid + 0.005 < total ? ' (Kontoen kunne ikke dække hele beløbet.)' : ''}</span></div>`, 'teal');
  }
  HUD.dirty = true;
  return { total, paid, count, per };
}
// Kan man bruge `cost` kr., uden at kontoen kommer under den skyldige løn?
function spendBlocked(cost, showToast) {
  const S = GAME.state; const owed = owedWagesNow(); const free = S.bank - owed;
  if (cost <= free + 1e-6) return false;
  if (showToast && !GAME.simQuiet) {
    sfx.deny();
    toast(`<div class="toast-ico">💼</div><div><b>Du skylder ${fmtMoney(owed)} i løn i dag</b><span>Du kan ikke bruge penge, så kontoen kommer under det beløb, du skal betale medarbejderne. Ledigt til køb: ${fmtMoney(Math.max(0, free))}.</span></div>`, 'red');
  }
  return true;
}
/* ------------------------------ Indkøber (supplier) ------------------- */
// Global hjælper, der køber de 3 faste varer ind i ALLE dine virksomheder, når lageret er ved at løbe tør.
// Han koster $2.000 at ansætte – derefter er der INGEN gebyr og ingen timeløn: han betaler selv de varer, han bestiller.
// Bonusvarer køber han ikke – dem bestiller du selv.
function supplierActive() { const S = GAME.state; return !!S.supplier; }
// Ingen indkøbsgebyr – indkøberen betaler selv varerne, så hverken salg, tid eller reparationer bliver beskattet.
function supplierProfitFee(profit) { return 0; }
// Estimeret lønandel (2 % i alt pr. virksomhed med ansatte) i et lille tidsrum.
function wagesShareFor(bizId, rev) { return wageRateFor(bizId) * Math.max(0, rev); }
// Anslået vareforbrug for ét glas lemonade: 1/4 af en omgang (1 citron + 1 vand + evt. bonusvarer) + 1 glas.
function lemonGlassCogs(glass) {
  let raw = 0; const c = lemonItem('i0'), w = lemonItem('i1'); if (c) raw += c.cost; if (w) raw += w.cost;
  for (const b of ((glass && glass.bonuses) || [])) { const it = lemonItem(b); if (it) raw += it.cost; }
  const g = lemonItem('i2');
  return raw / 4 + (g ? g.cost : 0.05);
}
function addSupplierFee(fee) { if (!(fee > 0)) return; const S = GAME.state; S.stats.supplierFees = (S.stats.supplierFees || 0) + fee; S.todaySupplierFees = (S.todaySupplierFees || 0) + fee; }
function hireSupplier() {
  const S = GAME.state;
  if (S.supplier) return false;
  if (!S.unlocked) { sfx.deny(); toast(`<div class="toast-ico">🔒</div><div><b>Medarbejdersystemet er låst</b><span>Du låser Personale op, når du har fået <b>${fmtMoney(STAFF_UNLOCK_MONEY)}</b> – du har <b>${fmtMoney(Math.min(STAFF_UNLOCK_MONEY, staffProgressMoney()))}</b> indtil videre.</span></div>`, 'red'); return false; }
  if (S.bank + 1e-6 < SUPPLIER_PRICE) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge</b><span>Indkøberen (supplier) koster ${fmtMoney(SUPPLIER_PRICE)} at ansætte – du mangler ${fmtMoney(SUPPLIER_PRICE - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(SUPPLIER_PRICE, true)) return false;
  S.bank -= SUPPLIER_PRICE;
  const nm = SUPPLIER_NAMES[Math.floor(Math.random() * SUPPLIER_NAMES.length)];
  S.supplier = { name: nm, hiredAt: S.totalMinutes };
  GAME.supplierAcc = 0; GAME.supplierWarnAt = 0; GAME.supplierBlockedUntil = 0;
  sfx.tone(520, 0.07, 'triangle', 0.035, 0, 760); sfx.tone(780, 0.12, 'triangle', 0.035, 0.07);
  toast(`<div class="toast-ico">📦</div><div><b>${nm} er ansat som Indkøber (supplier)</b><span>Betalt: ${fmtMoney(SUPPLIER_PRICE)}. Han køber automatisk de 3 faste varer ind i alle dine virksomheder, når lageret er ved at løbe tør – og <b>betaler selv varerne</b>. Ingen gebyr, ingen timeløn.</span></div>`, 'mint');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
  supplierTick(false); // tjek lageret med det samme, så man ser ham gå i gang
  if (GAME.phoneOpen && GAME.app === 'staff') renderPhone();
  return true;
}
function fireSupplier() {
  const S = GAME.state; if (!S.supplier) return;
  const nm = S.supplier.name; S.supplier = null; GAME.supplierBlockedUntil = 0; GAME.supplierAcc = 0;
  sfx.tone(420, 0.07, 'triangle', 0.028, 0, 300);
  toast(`<div class="toast-ico">👋</div><div><b>${htmlEsc(nm)} er fyret som Indkøber</b><span>Han køber ikke længere varer for dig – og du bestiller selv igen. Bestillinger, der allerede er på vej, kommer stadig.</span></div>`, 'teal');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
}
// Hvor meget skal indkøberen holde på lageret af hver fast vare?
// Almindelige virksomheder: op til startbeholdningen, når lageret falder til reorder-grænsen.
// Lemonadeboden (fysisk bod med hurtigt salg og lang leveringstid): op til lagerkapaciteten (dog højst 21 kasser på hylden, så der er plads til bonusvarer), og han bestiller allerede ved 80 %.
function supplierPlan(def) {
  const req = def.requiredItems || [];
  if (!req.length) return [];
  if (def.id === 'lemonade') {
    const sumStart = req.reduce((a, it) => a + it.start, 0) || 1;
    const cap = stockCapacityOf('lemonade'); let room = Math.max(sumStart, cap - 4);
    const calc = (r) => req.map((it) => Math.max(it.start, Math.floor(r * it.start / sumStart)));
    let targets = calc(room); let guard = 0;
    while (guard++ < 220) {
      const crates = req.reduce((a, it, i) => a + Math.ceil(targets[i] / (it.crateUnits || 8)), 0);
      if (crates <= 21 || room <= sumStart) break;
      room -= 1; targets = calc(room);
    }
    return req.map((it, i) => ({ it, target: targets[i], trigger: Math.max(it.reorder, Math.ceil(targets[i] * 0.8)) }));
  }
  return req.map((it) => ({ it, target: it.start, trigger: it.reorder }));
}
let supplierTickBusy = false;
function supplierTick(quiet) {
  const S = GAME.state; if (!supplierActive() || supplierTickBusy) return 0;
  supplierTickBusy = true;
  let totalCost = 0, totalOrders = 0; const lines = [];
  try {
    for (const def of BIZ) {
      if (!S.owned[def.id]) continue;
      const st = stockOf(def.id); const plan = supplierPlan(def); if (!plan.length) continue;
      const ordered = [];
      for (const p of plan) {
        const it = p.it; const have = st.items[it.id] || 0; const pend = pendingQty(def.id, it.id); const avail = have + pend;
        if (avail > p.trigger) continue;
        let qty = Math.ceil(p.target - avail); if (qty < 1) continue;
        const free = Math.floor(stockFree(def.id)); qty = Math.min(qty, free); if (qty < 1) continue;
        const cost = Math.round(it.cost * qty * 100) / 100;
        // Indkøberen betaler selv varerne – din konto og din lønreserve bliver ikke rørt.
        S.stats.supplierOrders = (S.stats.supplierOrders || 0) + 1;
        S.stats.supplierSpend = (S.stats.supplierSpend || 0) + cost;
        S.todaySupplierOrders = (S.todaySupplierOrders || 0) + 1;
        S.todaySupplierSpend = (S.todaySupplierSpend || 0) + cost;
        const eta = S.totalMinutes + DATA3D.STOCK_DELIVERY_MINUTES;
        st.orders.push({ id: 'o' + (GAME.orderSeq++), itemId: it.id, qty, cost, placedAt: S.totalMinutes, eta, status: 'pending' });
        ordered.push({ name: it.name, qty, cost });
        totalCost += cost; totalOrders++;
      }
      if (ordered.length) lines.push(`${def.icon} ${def.name}: ` + ordered.map((o) => `${fmtQty(o.qty)} × ${o.name}`).join(', '));
    }
  } finally { supplierTickBusy = false; }
  totalCost = Math.round(totalCost * 100) / 100;
  if (totalOrders > 0) {
    if (!quiet && !GAME.simQuiet) {
      toast(`<div class="toast-ico">📦</div><div><b>Indkøberen har bestilt nye varer – ${fmtMoney(totalCost)}</b><span>${lines.slice(0, 4).join('<br>')}${lines.length > 4 ? '<br>…' : ''}<br>Leveres om ${DATA3D.STOCK_DELIVERY_MINUTES} min – <b>indkøberen betaler selv</b>, så det koster dig $0.</span></div>`, 'teal');
    }
    HUD.dirty = true; save();
  }
  return totalOrders;
}
function updateSupplier(dt) {
  if (!supplierActive()) return;
  GAME.supplierAcc = (GAME.supplierAcc || 0) + dt;
  if (GAME.supplierAcc < 1.5) return;
  GAME.supplierAcc = 0;
  supplierTick(false);
}
/* ------------------------------ stock / orders ------------------------ */
function stockOf(bizId) {
  const S = GAME.state;
  if (!S.stock[bizId]) S.stock[bizId] = DATA3D.stockDefaults(DATA3D.byId[bizId]);
  const st = S.stock[bizId]; if (!st.orders) st.orders = []; if (!st.history) st.history = []; if (!st.items) st.items = {}; delete st.auto;
  return st;
}
function pendingQty(bizId, itemId) { let n = 0; for (const o of stockOf(bizId).orders) if (o.itemId === itemId) n += Math.max(0, o.qty - (o.delivered || 0)); return n; }
function stockTotalQty(bizId) { const def = DATA3D.byId[bizId]; const st = stockOf(bizId); let n = 0; for (const it of def.items) n += Math.max(0, st.items[it.id] || 0); return n; }
function stockUsed(bizId) { const st = stockOf(bizId); let n = 0; for (const o of st.orders) n += Math.max(0, o.qty - (o.delivered || 0)); return stockTotalQty(bizId) + n; }
function stockCapacityOf(bizId) { return DATA3D.stockCapacity(DATA3D.byId[bizId], stockOf(bizId).level || 0); }
function stockFree(bizId) { return stockCapacityOf(bizId) - stockUsed(bizId); }
function stockFill(bizId) { return Math.min(1, stockTotalQty(bizId) / Math.max(1, stockCapacityOf(bizId))); }
function itemStatusOf(it, qty) { if (qty <= 0.0001) return 'out'; if (qty <= it.red) return 'red'; if (qty <= it.reorder) return 'yellow'; return 'green'; }
function stockSupply(bizId) {
  const def = DATA3D.byId[bizId]; const st = stockOf(bizId); const crit = def.requiredItems || def.items.filter((it) => it.critical);
  if (!crit.length) return 1;
  let ok = 0; for (const it of crit) if ((st.items[it.id] || 0) > 0.0001) ok++;
  return ok / crit.length;
}
function missingCritical(bizId) { const def = DATA3D.byId[bizId]; const st = stockOf(bizId); return (def.requiredItems || def.items.filter((it) => it.critical)).filter((it) => (st.items[it.id] || 0) <= 0.0001); }
function stockWarnSummary() {
  let red = 0, yellow = 0;
  for (const def of BIZ) {
    if (!GAME.state.owned[def.id]) continue;
    const st = stockOf(def.id);
    for (const it of (def.requiredItems || [])) { const s = itemStatusOf(it, st.items[it.id] || 0); if (s === 'out' || s === 'red') red++; else if (s === 'yellow') yellow++; }
  }
  return { red, yellow };
}
// Stor Bestil-knap: pengene trækkes STRAKS, når bestillingen sendes (lagerkøb = beholdning, ikke udgift)
function buyStock(bizId, itemId, qty) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return false;
  const it = def.items.find((i) => i.id === itemId); qty = Math.floor(Number(qty) || 0);
  if (!it || qty <= 0) { sfx.deny(); return false; }
  const free = stockFree(bizId);
  if (qty > free) { sfx.deny(); toast(`<div class="toast-ico">📦</div><div><b>Lageret er fuldt</b><span>Der er kun plads til ${free} enheder mere af ${it.name}. Opgrader lageret eller bestil færre.</span></div>`, 'red'); return false; }
  const cost = Math.round(it.cost * qty * 100) / 100;
  if (S.bank + 1e-6 < cost) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge på kontoen</b><span>${qty} × ${it.name} koster ${fmtMoney(cost)} – du mangler ${fmtMoney(cost - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(cost, true)) return false; // kontoen må ikke komme under skyldig løn
  S.bank -= cost;
  S.stats.invPurchases = (S.stats.invPurchases || 0) + cost;
  const st = stockOf(bizId);
  const eta = S.totalMinutes + DATA3D.STOCK_DELIVERY_MINUTES;
  st.orders.push({ id: 'o' + (GAME.orderSeq++), itemId, qty, cost, placedAt: S.totalMinutes, eta, status: 'pending' });
  S.stats.ordersPlaced = (S.stats.ordersPlaced || 0) + 1; sfx.cash();
  toast(`<div class="toast-ico">🚚</div><div><b>Bestilt: ${qty} × ${it.name} – ${fmtMoney(cost)}</b><span>Pengene er trukket. Forventet levering om ${DATA3D.STOCK_DELIVERY_MINUTES} min (kl. ${fmtHM(Math.floor(eta / 60) % 24, Math.floor(eta % 60))}).</span></div>`, 'teal');
  HUD.dirty = true; save();
  return true;
}
function completeOrder(bizId, orderId, deliveredAt) {
  const S = GAME.state; const st = stockOf(bizId); const def = DATA3D.byId[bizId];
  const idx = st.orders.findIndex((o) => o.id === orderId); if (idx < 0) return null;
  const o = st.orders.splice(idx, 1)[0]; const it = def.items.find((i) => i.id === o.itemId);
  const addQty = Math.max(0, o.qty - (o.delivered || 0)); // lemonadebod: kasserne er allerede båret op på hylden undervejs
  st.items[o.itemId] = Math.min(stockCapacityOf(bizId), (st.items[o.itemId] || 0) + addQty);
  st.history.unshift({ id: o.id, itemId: o.itemId, name: it ? it.name : '?', qty: o.qty, cost: o.cost, placedAt: o.placedAt, deliveredAt: deliveredAt != null ? deliveredAt : S.totalMinutes });
  if (st.history.length > 18) st.history.length = 18;
  if (typeof W3D !== 'undefined' && W3D.refreshStockVisual) W3D.refreshStockVisual(bizId);
  if (bizId === 'lemonade' && typeof W3D !== 'undefined' && W3D.refreshKit) W3D.refreshKit();
  return o;
}
function checkLiveDeliveries() {
  const S = GAME.state;
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    const st = stockOf(def.id);
    for (const o of st.orders) {
      if (o.status === 'pending' && S.totalMinutes >= o.eta) {
        if ((def.id === 'lemonade' || W3D.buildings[def.id]) && W3D.startDelivery) { o.status = 'truck'; W3D.startDelivery(def.id, o); }
        else completeOrder(def.id, o.id);
      }
    }
  }
}
function finalizeOrdersUntil(nowMin) {
  let guard = 0;
  for (const def of BIZ) {
    if (!GAME.state.owned[def.id]) continue;
    let progressed = true;
    while (progressed && guard++ < 600) {
      progressed = false;
      for (const o of stockOf(def.id).orders.slice()) {
        if (o.status === 'pending' && o.eta <= nowMin) { o.status = 'done'; completeOrder(def.id, o.id, o.eta); progressed = true; }
      }
    }
  }
}
// Advarsel i højre hjørne i 10 sekunder, når en fast vare er ved at løbe tør → næsten tom → udsolgt
function checkStockAlerts() {
  const S = GAME.state; const now = performance.now(); if (now - GAME.lastStockAlertAt < 1300) return;
  const msgs = [];
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    const st = stockOf(def.id);
    for (const it of (def.requiredItems || [])) {
      const q = Math.max(0, st.items[it.id] || 0);
      const status = itemStatusOf(it, q);
      const prev = GAME.stockStatus[def.id + '|' + it.id];
      GAME.stockStatus[def.id + '|' + it.id] = status;
      const rank = { green: 0, yellow: 1, red: 2, out: 3 };
      // Har du en indkøber, holder han lageret – så skal du ikke forstyrres med "bestil mere"-advarsler
      if (prev != null && rank[status] > rank[prev] && !supplierActive()) msgs.push({ def, it, status, q });
    }
  }
  if (msgs.length) {
    GAME.lastStockAlertAt = now;
    // Alle nye grænseoverskridelser vises (op til 3 ad gangen) – de stabler øverst til højre i 10 sekunder
    for (const msg of msgs.slice(0, 3)) {
      const qLeft = Math.max(1, Math.floor(msg.q));
      let html, kind, ic;
      if (msg.status === 'out') {
        ic = '🚨'; kind = 'red';
        html = `<b>${msg.def.icon} ${msg.def.name}: ${msg.it.name} er udsolgt!</b><span>${msg.def.perCar ? 'Bilvasken holder pause' : (msg.def.id === 'lemonade' ? 'Salget går i stå' : 'Driften begrænses eller stopper')}, indtil du bestiller mere. Åbn telefonen (P) → 📦 Lager → Supplies.</span>`;
      } else if (msg.status === 'red') {
        ic = '🔴'; kind = 'red';
        html = `<b>${msg.def.icon} ${msg.def.name}: ${msg.it.name} er næsten tom – kun ${qLeft} tilbage!</b><span>Bestil mere nu: telefonen (P) → 📦 Lager → Supplies.</span>`;
      } else {
        ic = '⚠️'; kind = 'warn';
        html = `<b>${msg.def.icon} ${msg.def.name}: ${msg.it.name} er ved at løbe tør – kun ${qLeft} tilbage</b><span>Bestil mere i telefonen (P) → 📦 Lager → Supplies.</span>`;
      }
      toast(`<div class="toast-ico">${ic}</div><div>${html}</div>`, kind, 10000);
    }
  }
}

/* ------------------------------ economy ------------------------------- */
// Salgsbonus: hvert manuelt solgte lemonade øger AL indkomst permanent med 2 % (lægges sammen).
const LEMON_SALE_BONUS = 0.02;
function incomeBonus() { return 1 + LEMON_SALE_BONUS * Math.max(0, GAME.state.lemonadeSales || 0); }
function bonusPct() { return Math.max(0, GAME.state.lemonadeSales || 0) * LEMON_SALE_BONUS * 100; }
function fmtPct(v) { return trimDec(v.toLocaleString('da-DK', { maximumFractionDigits: 2 })); }
// Bemanding: kun ansatte i faste pladser tæller (alle arbejder hele åbningstiden). Ingen timeløn – lønnen er 2 % af dagens indtjening.
function capacityOf(id) {
  const S = GAME.state; const def = DATA3D.byId[id];
  if (!S.unlocked || !S.owned[id]) return 0;
  const active = activeEmployees(id); if (!active.length) return 0;
  let cap = 0;
  for (const r of def.roles) {
    let units = 0; for (const e of active) if (e.roleId === r.id) units += e.effort;
    if (units > 0) cap += r.share * Math.min(units / r.need, 2);
  }
  return cap;
}
// Estimeret løn til visning (2 % af indtægten i alt pr. virksomhed med ansatte) – den trækkes først ved midnat
function estWagesFor(id, rev) { return Math.round(wageRateFor(id) * Math.max(0, rev) * 100) / 100; }

/* ------------------------------ Bilvask: per-bil model ---------------- */
// Hver bil, der kører ind gennem porten og bliver vasket, giver $120 (+ salgsbonus).
// Faste varer pr. bil: 1 Bilshampoo, 2 Vand, 1 Glasrens ($10/enhed). Bonusvarer (valgfrie) sælges også pr. bil og giver et fast bonusbeløb.
function carwashStaffFactor(cap) { return Math.min(1.5, 0.35 + 0.65 * Math.min(1, Math.max(0, cap) / 0.95) + 0.30 * Math.max(0, Math.min(2, cap) - 1)); }
function carwashReqItems() { return DATA3D.byId.carwash.requiredItems; }
function carwashBonusItems() { return DATA3D.byId.carwash.bonusItems; }
function carwashCanWash() {
  const st = stockOf('carwash');
  for (const it of carwashReqItems()) if ((st.items[it.id] || 0) + 1e-9 < it.perCarQty) return false;
  return true;
}
function carwashPolishAvailable() { const st = stockOf('carwash'); return carwashBonusItems().some((it) => (st.items[it.id] || 0) + 1e-9 >= it.perCarQty); }
// Forventet antal biler, indtægt (basis + bonusvarer) og vareforbrug for en periode (m = antal timer, standard 1)
function carwashExpected(hour, limitByStock, m) {
  const def = DATA3D.byId.carwash; const d = def.dNorm[hour]; m = (m == null ? 1 : m);
  const cap = capacityOf('carwash'); const factor = carwashStaffFactor(cap);
  if (d <= 0 || m <= 0) return { open: false, cars: 0, rev: 0, baseRev: 0, bonusRev: 0, cogs: 0, cap, factor, repairs: 0, repairRev: 0 };
  let cars = def.baseCarsPerHour * d * factor * m;
  const st = stockOf('carwash');
  if (limitByStock) for (const it of carwashReqItems()) cars = Math.min(cars, Math.max(0, st.items[it.id] || 0) / it.perCarQty);
  const base = cars * def.perCar.revenue * incomeBonus() * carwashMult(); // Premium-opgradering fordobler bilens betaling
  let bonusRev = 0, cogs = 0;
  for (const it of carwashReqItems()) cogs += cars * it.perCarQty * it.cost;
  for (const it of carwashBonusItems()) {
    const stockQ = Math.max(0, st.items[it.id] || 0);
    const bCars = limitByStock ? Math.min(cars, stockQ / it.perCarQty) : (stockQ + 1e-9 >= it.perCarQty ? cars : 0);
    if (bCars > 0) { bonusRev += bCars * it.bonus * carwashMult(); cogs += bCars * it.perCarQty * it.cost; }
  }
  // En ansat Mekaniker reparerer biler ved værkstedet hele åbningstiden (uafhængigt af vareforbrug) – også offline / når natten skippes
  const repairs = repairMechanicCount() > 0 ? REPAIR_EST_PER_HOUR * m : 0;
  const repairRev = repairs * repairPay();
  return { open: true, cars, rev: base + bonusRev + repairRev, baseRev: base, bonusRev, cogs, cap, factor, repairs, repairRev };
}
/* ------------------------------ Bilvask: reparationsstation (værksted) ------------------------------ */
// Tilstanden ligger i GAME.repair (runtime – bilerne er levende og gemmes ikke). 3D-visualet styres via ctx.repair.
// Spilleren reparerer selv bilen ved at gå hen til den orange ring foran motoren og trykke E (én opgave pr. tryk);
// en ansat Mekaniker (rolle-id 'maintenance') klarer opgaverne automatisk med fast interval.
/* ---- Bilvask: Premium-opgradering (låses op når alle 6 medarbejdere er ansat) ---- */
function carwashMult() { const S = GAME.state; return (S && S.carwashPremium) ? 2 : 1; }
function carwashPremiumUnlocked() { const S = GAME.state; const def = DATA3D.byId.carwash; if (!S.owned.carwash) return false; const arr = rosterOf('carwash'); return arr.length === def.slots.length && arr.every((e) => !!e); }
function carwashCarPay() { return Math.round(DATA3D.byId.carwash.perCar.revenue * incomeBonus() * carwashMult() * 100) / 100; }
function buyCarwashPremium() {
  const S = GAME.state; const def = DATA3D.byId.carwash;
  if (!S.owned.carwash) return false;
  if (S.carwashPremium) { sfx.deny(); return false; }
  if (!carwashPremiumUnlocked()) { sfx.deny(); const n = rosterOf('carwash').filter(Boolean).length; toast(`<div class="toast-ico">🔒</div><div><b>Premium-opgraderingen er låst</b><span>Ansæt alle ${def.slots.length} medarbejdere i Bilvask først (${n}/${def.slots.length} ansat) – så kan du opgradere firmaet.</span></div>`, 'red'); return false; }
  if (S.bank + 1e-6 < CARWASH_PREMIUM_COST) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge</b><span>Premium-opgraderingen koster ${fmtMoney(CARWASH_PREMIUM_COST)} – du mangler ${fmtMoney(CARWASH_PREMIUM_COST - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(CARWASH_PREMIUM_COST, true)) return false;
  S.bank -= CARWASH_PREMIUM_COST; S.carwashPremium = true;
  if (typeof W3D !== 'undefined' && W3D.setCarwashPremium) W3D.setCarwashPremium(true);
  sfx.purchase();
  toast(`<div class="toast-ico">✨</div><div><b>Bilvask opgraderet til PREMIUM!</b><span>Betalt: ${fmtMoney(CARWASH_PREMIUM_COST)}. Vaskehallen er nu luksuriøs med guld, neon, rød løber og lysekrone – og <b>alle beløb i Bilvask er fordoblet</b>: biler ${fmtMoney(carwashCarPay())}/bil, reparationer ${fmtMoney(repairPay())}/fiks og alle bonusvarer ×2.</span></div>`, 'mint', 6000);
  floatText('✨ PREMIUM BILVASK · alle beløb ×2!', 'big', 0);
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
  return true;
}
function repairMechanicCount() { const c = (GAME.state.staff && GAME.state.staff.carwash) || {}; return c.maintenance || 0; }
function repairPay() { return Math.round(REPAIR_PAY * incomeBonus() * carwashMult() * 100) / 100; }
function resetRepairStation() { GAME.repair = freshRepairState(); }
function repairEase(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
function startRepairJob() {
  const R = GAME.repair;
  const pool = REPAIR_JOBS.filter((j) => j.id !== R.lastJobId);
  const job = pool.length ? pool[Math.floor(Math.random() * pool.length)] : REPAIR_JOBS[0];
  R.job = job; R.lastJobId = job.id; R.step = 0; R.state = 'raising'; R.timer = 0; R.autoT = 0; R.playerCd = 0; R.lift = 0; R.lastStepAt = 0; R.lastByStaff = false;
  R.carId = (R.carId || 0) + 1;
  let col = R.carColor; for (let i = 0; i < 8 && col === R.carColor; i++) col = REPAIR_CAR_COLORS[Math.floor(Math.random() * REPAIR_CAR_COLORS.length)];
  R.carColor = col;
}
function doRepairStep(byStaff) {
  const S = GAME.state; const R = GAME.repair; if (R.state !== 'ready' || !R.job) return false;
  const tasks = R.job.tasks; const task = REPAIR_TASKS[tasks[R.step]]; if (!task) return false;
  R.step++; R.lastStepAt = performance.now(); R.lastByStaff = !!byStaff;
  if (byStaff) S.stats.staffRepairTasks = (S.stats.staffRepairTasks || 0) + 1; else S.stats.playerRepairTasks = (S.stats.playerRepairTasks || 0) + 1;
  sfx.tone(byStaff ? 300 + R.step * 70 : 380 + R.step * 90, 0.07, 'triangle', 0.028, 0, 620);
  floatText(`${task.icon} ${task.name} ✓ (${R.step}/${tasks.length})`, 'green', 0);
  if (R.step >= tasks.length) completeRepair(byStaff);
  HUD.dirty = true;
  return true;
}
function completeRepair(byStaff) {
  const S = GAME.state; const R = GAME.repair; const job = R.job;
  const gross = repairPay(); const fee = supplierProfitFee(gross); const net = Math.round((gross - fee) * 100) / 100; // reparation har ingen vareforbrug → overskud = hele beløbet
  S.bank += gross - fee; S.totalEarned += gross;
  addSupplierFee(fee);
  S.stats.carwashRepairs = (S.stats.carwashRepairs || 0) + 1;
  S.stats.repairIncome = (S.stats.repairIncome || 0) + gross;
  if (byStaff) S.stats.staffRepairs = (S.stats.staffRepairs || 0) + 1;
  addTodayRevenue('carwash', gross);
  const hl = GAME.hourLedger.carwash || (GAME.hourLedger.carwash = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
  hl.rev += gross; hl.exp += fee; hl.supplier = (hl.supplier || 0) + fee; hl.net += gross - fee;
  floatText('+' + fmtMoney(net) + ' 🔧 ' + (job ? job.name : 'Bil repareret') + ' ✓' + (byStaff ? ' · mekaniker' : ''), 'big', 0);
  if (fee > 0) floatText('📦 Indkøber −15 %: −' + fmtMoney(fee), 'red', 0);
  sfx.cash();
  R.state = 'lowering'; R.timer = 0; R.autoT = 0; R.playerCd = 0;
  HUD.dirty = true; updateHUD();
  if (GAME.phoneOpen && (GAME.app === 'overview' || GAME.app === 'biz' || GAME.app === 'stock')) renderPhone();
}
function updateRepairStation(dt) {
  if (!(dt > 0)) return;
  const S = GAME.state; const R = GAME.repair; if (!R) return;
  R.playerCd = Math.max(0, (R.playerCd || 0) - dt);
  if (!S.owned.carwash) { if (R.state !== 'idle' || R.job || R.lift) resetRepairStation(); return; }
  const hour = dayInfo(S.totalMinutes).hour; const open = DATA3D.isOpenAt(DATA3D.byId.carwash, hour);
  if (R.state === 'raising') {
    R.timer += dt; R.lift = repairEase(Math.min(1, R.timer / REPAIR_RAISE_SEC));
    if (R.timer >= REPAIR_RAISE_SEC) { R.state = 'ready'; R.timer = 0; R.autoT = 0; R.playerCd = 0; R.lift = 1; }
    return;
  }
  if (R.state === 'lowering') {
    R.timer += dt; R.lift = 1 - repairEase(Math.min(1, R.timer / REPAIR_LOWER_SEC));
    if (R.timer >= REPAIR_LOWER_SEC) {
      R.state = 'idle'; R.job = null; R.autoT = 0; R.lift = 0; R.timer = REPAIR_ARRIVE_MIN + Math.random() * (REPAIR_ARRIVE_MAX - REPAIR_ARRIVE_MIN);
    }
    return;
  }
  if (!open) { if (R.state === 'ready') R.lift = 1; return; } // lukket: bilen bliver stående, til værkstedet åbner igen
  if (R.state === 'idle') {
    R.lift = 0; R.timer -= dt;
    if (R.timer <= 0) startRepairJob();
    return;
  }
  if (R.state === 'ready' && R.job) {
    R.lift = 1;
    if (repairMechanicCount() > 0) {
      R.autoT = (R.autoT || 0) + dt; let guard = 0;
      while (R.state === 'ready' && R.autoT >= REPAIR_MECH_STEP && guard++ < 4) { R.autoT -= REPAIR_MECH_STEP; doRepairStep(true); }
    }
  }
}
function repairPrompt() {
  const S = GAME.state; const R = GAME.repair;
  if (!S.owned.carwash) return null;
  const hour = dayInfo(S.totalMinutes).hour;
  if (!DATA3D.isOpenAt(DATA3D.byId.carwash, hour)) { const w = DATA3D.nextOpenHours(DATA3D.byId.carwash, hour); return { text: `🔧 Værkstedet har lukket – åbner om ${w} time${w === 1 ? '' : 'r'} (kl. ${fmtHM((hour + w) % 24, 0)})`, enabled: false }; }
  if (R.state === 'idle') return { text: '🔧 Værkstedet er klar – venter på næste bil …', enabled: false };
  if (R.state === 'raising') return { text: R.job ? `🔧 ${R.job.icon} ${R.job.name} – liften hæver bilen …` : '🔧 Liften hæver bilen …', enabled: false };
  if (R.state === 'lowering') return { text: '🔧 Bilen er repareret ✓ – liften sænkes …', enabled: false };
  if (R.state === 'ready' && R.job) {
    const tasks = R.job.tasks; const idx = Math.min(R.step, tasks.length - 1); const task = REPAIR_TASKS[tasks[idx]] || { icon: '🔧', name: 'Reparer bil' };
    return { text: `🔧 ${task.icon} ${task.name} (${Math.min(R.step + 1, tasks.length)}/${tasks.length}) – ${R.job.name} · +${fmtMoney(repairPay())}`, enabled: true };
  }
  return { text: '🔧 Værkstedet …', enabled: false };
}
function doRepair() {
  const S = GAME.state; const R = GAME.repair;
  if (!S.owned.carwash || R.state !== 'ready' || !R.job) return false;
  if (R.playerCd > 0) { sfx.deny(); return false; }
  const hour = dayInfo(S.totalMinutes).hour;
  if (!DATA3D.isOpenAt(DATA3D.byId.carwash, hour)) { sfx.deny(); return false; }
  R.playerCd = REPAIR_PLAYER_CD;
  return doRepairStep(false);
}
function ratesFor(id, hour) {
  const S = GAME.state; const def = DATA3D.byId[id]; if (!S.owned[id]) return null;
  const open = DATA3D.isOpenAt(def, hour); const d = def.dNorm[hour]; const cap = capacityOf(id); const nEmp = filledCount(id);
  // Lemonadeboden er fysisk: pengene kommer kun fra glas, der faktisk bliver solgt (af dig eller Salgsmedarbejderen),
  // og råvarerne bruges kun, når der faktisk blandes. Ingen abstrakt omsætning/timeindtjening eller skjult vareforbrug.
  if (def.id === 'lemonade') {
    return { open, d, cap, rev: 0, baseRev: 0, bonusRev: 0, trickle: 0, bonus: incomeBonus(), supply: 1, flow: 0, wages: 0, cogs: 0, variable: 0, fixed: def.fixed, expenses: def.fixed, net: -def.fixed, autoRev: 0, physical: true, supplier: 0 };
  }
  if (def.perCar) {
    const canDo = carwashCanWash();
    // Uden vaskeprodukter kan bilvasken ikke vaske biler – men en ansat Mekaniker reparerer stadig biler ved værkstedet
    let e;
    if (!open) e = { cars: 0, rev: 0, baseRev: 0, bonusRev: 0, cogs: 0, repairs: 0, repairRev: 0 };
    else if (canDo) e = carwashExpected(hour, false, 1);
    else { e = carwashExpected(hour, true, 1); e.cars = 0; e.baseRev = 0; e.bonusRev = 0; e.cogs = 0; e.rev = e.repairRev || 0; }
    const wages = Math.round(wageRateFor(id) * e.rev * 100) / 100; // 2 % i alt hvis bilvasken har ansatte (ikke pr. ansat)
    const profit = e.rev - e.cogs - wages - def.fixed; // overskud før indkøberens gebyr
    const supplier = supplierProfitFee(profit); // indkøberens 15 % af overskuddet – kun hvis der er overskud
    const expenses = wages + e.cogs + supplier + def.fixed; const net = e.rev - expenses;
    return { open, d, cap, rev: e.rev, baseRev: e.baseRev, bonusRev: e.bonusRev, repairRev: e.repairRev || 0, repairs: e.repairs || 0, trickle: 0, bonus: incomeBonus(), supply: canDo ? 1 : 0, flow: e.cars, cars: e.cars, wages, cogs: e.cogs, supplier, variable: e.cogs, fixed: def.fixed, expenses, net, autoRev: e.rev, perCar: true };
  }
  const supply = stockSupply(id); const bonus = incomeBonus();
  const flow = open ? (cap > 0.001 ? cap : DATA3D.PASSIVE_MANUAL_FACTOR) : 0;
  let baseRev = 0, trickle = 0, autoRev = 0;
  if (open) {
    if (cap > 0.001) { autoRev = def.revenue * d * cap; baseRev = autoRev * bonus * supply; }
    else { trickle = def.revenue * d * DATA3D.PASSIVE_MANUAL_FACTOR * bonus * supply; baseRev = trickle; }
  }
  const reqCogs = def.cogsRef * d * flow * supply;
  let bonusRev = 0, bonusCogs = 0;
  if (open && flow > 0) {
    const st = stockOf(id);
    for (const it of def.bonusItems) { const q = Math.max(0, st.items[it.id] || 0); if (q <= 0.0001) continue; const sold = Math.min(q, it.use * d * flow * supply); bonusRev += sold * it.bonus; bonusCogs += sold * it.cost; }
  }
  const rev = baseRev + bonusRev; const cogs = reqCogs + bonusCogs;
  const wages = Math.round(wageRateFor(id) * rev * 100) / 100; // 2 % i alt hvis virksomheden har ansatte (ikke pr. ansat)
  const profit = rev - cogs - wages - def.fixed; // overskud før indkøberens gebyr
  const supplier = supplierProfitFee(profit); // indkøberens 15 % af overskuddet – kun hvis der er overskud
  const expenses = wages + cogs + supplier + def.fixed; const net = rev - expenses;
  return { open, d, cap, rev, baseRev, bonusRev, trickle, bonus, supply, flow, wages, cogs, supplier, variable: cogs, fixed: def.fixed, expenses, net, autoRev };
}
function avgNetAll() {
  let tot = 0;
  for (const def of BIZ) {
    if (!GAME.state.owned[def.id]) continue;
    for (let h = 0; h < 24; h++) tot += ratesFor(def.id, h).net;
  }
  return tot / 24;
}
function currentCtx() {
  const S = GAME.state; const di = dayInfo(S.totalMinutes); const hour = di.hour;
  const owned = {}, open = {}, capacity = {}, staff = {}, activeStaff = {}, hired = {};
  const player = camera ? { x: camera.position.x, y: camera.position.y - EYE, z: camera.position.z } : { x: SPAWN.x, y: GROUND, z: SPAWN.z };
  for (const def of BIZ) {
    owned[def.id] = !!S.owned[def.id]; capacity[def.id] = capacityOf(def.id); open[def.id] = DATA3D.isOpenAt(def, hour);
    const active = activeEmployees(def.id); hired[def.id] = filledCount(def.id);
    const cnt = {}; const list = [];
    for (const e of active) { cnt[e.roleId] = (cnt[e.roleId] || 0) + 1; list.push({ id: e.id, name: e.name, roleId: e.roleId, task: e.role.uni.ws }); }
    staff[def.id] = cnt; activeStaff[def.id] = list;
  }
  // Bilvask: levende biler i 3D (ankomstinterval, vasketid, bonusvare-status)
  const cwDef = DATA3D.byId.carwash; const cwCap = capacityOf('carwash'); const cwFactor = carwashStaffFactor(cwCap); const cwD = cwDef.dNorm[hour];
  const cwCarsPerHour = cwDef.baseCarsPerHour * cwD * cwFactor;
  const cwWashers = activeEmployees('carwash').filter((e) => e.roleId === 'washer').length;
  const carwash = {
    owned: !!S.owned.carwash, open: DATA3D.isOpenAt(cwDef, hour), canWash: !!S.owned.carwash && carwashCanWash(),
    interval: cwCarsPerHour > 0.05 ? DATA3D.SECONDS_PER_GAME_HOUR / cwCarsPerHour : 999,
    washTime: Math.max(4.0, 7.2 - 1.1 * Math.min(2, cwWashers)), carsPerHour: cwCarsPerHour, polish: carwashPolishAvailable(), dNorm: cwD
  };
  // Bilvaskens værksted: 3D-visualet (bil, lift, gnister) følger denne visning
  const RP = GAME.repair || freshRepairState();
  const repair = {
    owned: !!S.owned.carwash, open: carwash.open, state: RP.state, carId: RP.carId || 0, carColor: RP.carColor || '#f2c230', lift: RP.lift || 0,
    spark: RP.state === 'ready' && (performance.now() - (RP.lastStepAt || 0) < 380), job: RP.job ? RP.job.id : null, step: RP.step || 0
  };
  return {
    player, unlocked: S.unlocked, owned, open, staff, hired, activeStaff, capacity, carwash, repair,
    lemonadeOpen: open.lemonade, lemonadeStaff: staff.lemonade || {}, lemonadeDemand: DATA3D.byId.lemonade.dNorm[hour]
  };
}

function applyNet(amount, hour, id) {
  GAME.state.bank += amount; GAME.state.totalEarned += Math.max(0, amount);
  if (GAME.hourLedger && id) { const l = GAME.hourLedger[id] || (GAME.hourLedger[id] = { rev: 0, exp: 0, net: 0, cogs: 0, wages: 0, purchases: 0 }); l.net += amount; }
}
function accrueHour(hour, dHours, offlineSim) {
  const S = GAME.state; if (!(dHours > 0)) return;
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    const r = ratesFor(def.id, hour); const st = stockOf(def.id);
    if (def.perCar) {
      // Bilvask: i live-drift kommer indtægterne fra de rigtige biler gennem porten (W3D.hooks.carwashComplete).
      // Her i live-drift trækkes kun faste udgifter. Ved offline-beregning / skip nat simuleres de forventede biler.
      let rev = 0, cogs = 0, bonusRev = 0;
      if (offlineSim && r.open) {
        const e = carwashExpected(hour, true, dHours); const cars = e.cars; const repairs = e.repairs || 0;
        if (cars > 0) {
          for (const it of carwashReqItems()) st.items[it.id] = Math.max(0, (st.items[it.id] || 0) - cars * it.perCarQty);
          for (const it of carwashBonusItems()) { const have = Math.max(0, st.items[it.id] || 0); const bCars = Math.min(cars, have / it.perCarQty); if (bCars > 0) st.items[it.id] = Math.max(0, have - bCars * it.perCarQty); }
        }
        rev = e.rev; cogs = e.cogs; bonusRev = e.bonusRev;
        if (cars > 0) { S.stats.carwashCars = (S.stats.carwashCars || 0) + cars; S.stats.bonusIncome = (S.stats.bonusIncome || 0) + bonusRev; }
        if (repairs > 0) { S.stats.carwashRepairs = (S.stats.carwashRepairs || 0) + repairs; S.stats.staffRepairs = (S.stats.staffRepairs || 0) + repairs; S.stats.repairIncome = (S.stats.repairIncome || 0) + e.repairRev; }
      }
      const wagesPeriod = wagesShareFor(def.id, rev); // estimeret lønandel i perioden
      const fee = supplierProfitFee(rev - cogs - r.fixed * dHours - wagesPeriod); // 15 % af overskuddet, kun hvis positivt
      const net = rev - fee - r.fixed * dHours - cogs;
      S.bank += net; if (net > 0) S.totalEarned += net;
      addSupplierFee(fee);
      const lcw = GAME.hourLedger[def.id] || (GAME.hourLedger[def.id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
      lcw.rev += rev; lcw.exp += r.fixed * dHours + cogs + fee; lcw.net += net; if (r.open) lcw.openHours += dHours; lcw.cogs = (lcw.cogs || 0) + cogs; lcw.supplier = (lcw.supplier || 0) + fee;
      S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogs;
      addTodayRevenue(def.id, rev);
      continue;
    }
    let actualCogs = 0, bonusIncome = 0;
    if (r.open && r.flow > 0) {
      for (const it of def.items) {
        const want = it.use * r.d * r.flow * r.supply * dHours; if (want <= 0) continue;
        const q = Math.max(0, st.items[it.id] || 0); const used = Math.min(q, want);
        st.items[it.id] = Math.max(0, q - used); actualCogs += used * it.cost;
        if (it.bonus > 0) bonusIncome += used * it.bonus;
      }
    }
    const revPeriod = r.baseRev * dHours + bonusIncome;
    const wagesPeriod = wagesShareFor(def.id, revPeriod); // estimeret lønandel i perioden (den udbetales først ved midnat)
    const fee = supplierProfitFee(revPeriod - actualCogs - r.fixed * dHours - wagesPeriod); // 15 % af overskuddet, kun hvis positivt
    const net = revPeriod - fee - r.fixed * dHours - actualCogs; // lønnen (2 % i alt pr. virksomhed med ansatte) afregnes først ved midnat
    S.bank += net; if (net > 0) S.totalEarned += net;
    addSupplierFee(fee);
    const l = GAME.hourLedger[def.id] || (GAME.hourLedger[def.id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
    l.rev += revPeriod; l.exp += r.fixed * dHours + actualCogs + fee; l.net += net; if (r.open) l.openHours += dHours;
    l.cogs = (l.cogs || 0) + actualCogs; l.supplier = (l.supplier || 0) + fee;
    S.stats.cogsTotal = (S.stats.cogsTotal || 0) + actualCogs;
    S.stats.bonusIncome = (S.stats.bonusIncome || 0) + bonusIncome;
    addTodayRevenue(def.id, revPeriod);
  }
  // lemonadeboden: hyldens kasser følger lageret (også når ansatte bruger varer automatisk)
  if (S.owned.lemonade && typeof W3D !== 'undefined' && W3D.refreshKit) W3D.refreshKit();
}
function finishHourReport(boundaryMin) {
  const S = GAME.state; const L = GAME.hourLedger; let total = 0, rev = 0, cogs = 0, sup = 0;
  for (const id in L) { total += L[id].net; rev += L[id].rev; cogs += L[id].cogs || 0; sup += L[id].supplier || 0; }
  S.hourLedger = {};
  const hh = Math.floor(boundaryMin / 60) % 24;
  if (Object.keys(L).length && GAME.started && !GAME.simQuiet) {
    const pos = total >= 0;
    toast(`<div class="toast-ico">${pos ? '🏦' : '⚠️'}</div><div><b>Timeafregning kl. ${String(hh).padStart(2, '0')}:00</b><span>Omsætning ${fmtMoney(rev)} · vareforbrug ${fmtMoney(cogs)}${sup > 0.005 ? ' · indkøber −' + fmtMoney(sup) : ''} · netto <b>${fmtSigned(total)}</b> ført på kontoen</span></div>`, pos ? 'teal' : 'red');
  }
}
function advanceClock(dt, offline) {
  const S = GAME.state;
  let remainingMin = dt * (60 / DATA3D.SECONDS_PER_GAME_HOUR); // game minutes
  let guard = 0;
  while (remainingMin > 1e-6 && guard++ < 12) {
    const cur = S.totalMinutes; const nextB = (Math.floor(cur / 60 + 1e-9) + 1) * 60; const step = Math.min(remainingMin, nextB - cur);
    const hour = Math.floor(cur / 60) % 24;
    accrueHour(hour, step / 60);
    S.totalMinutes = cur + step; remainingMin -= step;
    if (offline) finalizeOrdersUntil(S.totalMinutes); else checkLiveDeliveries();
    if (S.totalMinutes >= nextB - 1e-7) {
      S.totalMinutes = nextB; finishHourReport(nextB);
      // Midnat: dagens løn (2 % af dagens indtjening i alt pr. virksomhed med ansatte) udbetales automatisk
      if (Math.round(nextB) % 1440 === 0) settleDailyWages();
    }
  }
}
function weatherForBlock(blockIdx) {
  // first 2 hours of game: guaranteed clear
  if (blockIdx === 0) return 'clear';
  const r = mulberry(blockIdx * 7919 + 13)();
  return r < 0.52 ? 'clear' : r < 0.8 ? 'cloudy' : 'rain';
}
function updateWeather() {
  const S = GAME.state; const block = Math.floor(S.totalMinutes / 180);
  if (GAME.weatherBlock !== block) {
    GAME.weatherBlock = block;
    const w = weatherForBlock(block);
    if (w !== W3D.env.weather) { W3D.setWeather(w); if (GAME.started && S.totalMinutes > 600) { if (w === 'rain') toast('<div class="toast-ico">🌧️</div><div><b>Det begynder at regne i New York</b><span>Gaderne bliver våde – og byen skifter stemning.</span></div>', 'teal'); } }
  }
}
function simulateOffline(elapsedMs) {
  const S = GAME.state;
  const deltaMin = Math.min((elapsedMs / 1000) * (60 / DATA3D.SECONDS_PER_GAME_HOUR), DATA3D.OFFLINE_CAP_HOURS * 60);
  if (!(deltaMin > 0.5)) return { gain: 0, gameMinutes: 0, realSeconds: elapsedMs / 1000, wagesPaid: 0, supplierSpend: 0 };
  const before = S.bank; let cur = S.totalMinutes; const end = cur + deltaMin; let guard = 0;
  const wasQuiet = GAME.simQuiet; GAME.simQuiet = true;
  const sp0 = S.stats.supplierSpend || 0;
  let wagesPaid = 0;
  while (cur < end - 1e-6 && guard++ < 260) {
    const nextB = (Math.floor(cur / 60 + 1e-9) + 1) * 60; const step = Math.min(end, nextB) - cur; const hour = Math.floor(cur / 60) % 24;
    const prevDay = Math.floor((cur + 1e-7) / 1440);
    accrueHour(hour, step / 60, true); cur += step; S.totalMinutes = cur;
    if (supplierActive()) supplierTick(true); // indkøberen holder lageret fyldt, også mens du er væk (hans 15 % er trukket i accrueHour)
    finalizeOrdersUntil(cur); // leverancer, der var bestilt før eller under offline-perioden, gennemføres
    if (Math.floor((cur + 1e-6) / 1440) > prevDay) { const ws = settleDailyWages(); wagesPaid += ws.paid; }
  }
  GAME.simQuiet = wasQuiet;
  // leverancer, der stadig var på vej i 3D-verdenen, gøres færdige uden for skærmen
  for (const def of BIZ) { if (!S.owned[def.id]) continue; for (const o of stockOf(def.id).orders.slice()) { if (o.status === 'truck' || o.status === 'unloading') completeOrder(def.id, o.id, Math.max(o.eta, end)); } }
  S.totalMinutes = end; GAME.hourLedger = {}; GAME.lastHour = null;
  resetRepairStation(); // værkstedet starter friskt med tom lift efter offline-beregningen
  refreshAllStockVisuals();
  if (typeof W3D !== 'undefined' && W3D.resetCarwash) W3D.resetCarwash();
  const supplierSpend = Math.round(((S.stats.supplierSpend || 0) - sp0) * 100) / 100;
  return { gain: S.bank - before, gameMinutes: deltaMin, realSeconds: elapsedMs / 1000, capped: (elapsedMs / 1000) * 1.2 > DATA3D.OFFLINE_CAP_HOURS * 60, wagesPaid, supplierSpend };
}

/* ------------------------------ skip natten --------------------------- */
// Knappen vises kun om natten / når butikkerne har lukket (kl. 20:00–06:59) – og er helt valgfri.
// Den gemmer spillet og regner natten igennem til næste morgen kl. 08:00 (inkl. lønudbetaling ved midnat, vareforbrug, faste udgifter og leverancer).
function canSkipNight() {
  if (!GAME.started) return false;
  const h = dayInfo(GAME.state.totalMinutes).hour;
  return h >= 20 || h < 7;
}
function skipNightTarget() {
  const S = GAME.state; const di = dayInfo(S.totalMinutes);
  const dayStart = Math.floor(S.totalMinutes / 1440) * 1440;
  if (di.hour < 7) return dayStart + 8 * 60;             // tidlig morgen → samme dag kl. 08:00
  return dayStart + 1440 + 8 * 60;                        // aften/nat → næste dag kl. 08:00
}
function skipNight() {
  const S = GAME.state;
  if (!GAME.started || GAME.modalOpen || GAME.phoneOpen) return false;
  if (!canSkipNight()) { sfx.deny(); return false; }
  const startMin = S.totalMinutes; const target = skipNightTarget();
  if (!(target > startMin + 1)) return false;
  const before = S.bank; const sp0 = S.stats.supplierSpend || 0;
  // ---- regn natten igennem (samme motor som offline-beregningen), uden toast-spam ----
  const wasQuiet = GAME.simQuiet; GAME.simQuiet = true;
  let cur = startMin, guard = 0, wagesPaid = 0;
  while (cur < target - 1e-6 && guard++ < 80) {
    const nextB = (Math.floor(cur / 60 + 1e-9) + 1) * 60; const step = Math.min(target, nextB) - cur; const hour = Math.floor(cur / 60) % 24;
    const prevDay = Math.floor((cur + 1e-7) / 1440);
    accrueHour(hour, step / 60, true); cur += step; S.totalMinutes = cur;
    if (supplierActive()) supplierTick(true); // indkøberen sørger for varer til næste dag
    finalizeOrdersUntil(cur);
    if (Math.floor((cur + 1e-6) / 1440) > prevDay) { const ws = settleDailyWages(); wagesPaid += ws.paid; }
  }
  GAME.simQuiet = wasQuiet;
  // Leverancer, der var på vej i 3D-verdenen, gøres færdige uden for skærmen
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    for (const o of stockOf(def.id).orders.slice()) {
      if (o.status === 'truck' || o.status === 'unloading') completeOrder(def.id, o.id, Math.max(o.eta, target));
    }
  }
  S.totalMinutes = target; GAME.hourLedger = {}; GAME.lastHour = null;
  resetRepairStation(); // værkstedet starter friskt om morgenen
  if (W3D.clearDeliveries) W3D.clearDeliveries();
  if (W3D.resetCarwash) W3D.resetCarwash();
  // Ryd lemonadekøen fra i nat, så morgenen starter friskt
  if (W3D.lemonade) { for (const c of W3D.lemonade.customers) scene.remove(c.p.group); W3D.lemonade.customers = []; W3D.lemonade.spawnTimer = 1.0; }
  refreshAllStockVisuals();
  updateWeather();
  try { W3D.updateEnvironment(0.016, performance.now() / 1000, dayInfo(S.totalMinutes).hm, { x: player.x, y: player.y, z: player.z }); } catch (e) {}
  const gain = S.bank - before; const nd = dayInfo(S.totalMinutes); const hours = (target - startMin) / 60;
  save(); // gem spillet med det samme
  updateHUD();
  sfx.tone(659, 0.22, 'triangle', 0.045, 0); sfx.tone(880, 0.34, 'triangle', 0.045, 0.15);
  const wageTxt = wagesPaid > 0 ? ` Heraf gik ${fmtMoney(wagesPaid)} til løn (2 % af dagens indtjening i alt pr. virksomhed med ansatte – ikke pr. medarbejder).` : '';
  const supSpend = Math.round(((S.stats.supplierSpend || 0) - sp0) * 100) / 100;
  const supTxt = supSpend > 0.005 ? ` Indkøberen bestilte nye varer for ${fmtMoney(supSpend)} – han betaler selv.` : '';
  toast(`<div class="toast-ico">🌅</div><div><b>Godmorgen – natten er sprunget over! Dag ${nd.day} kl. ${fmtHM(nd.hour, nd.minute)}</b><span>Spillet blev gemt. Byen har regnet vareforbrug, faste udgifter og leverancer for ${fmtPlain(hours, 1)} timer: netto <b>${fmtSigned(gain)}</b>.${wageTxt}${supTxt} Butikkerne åbner igen – god fornøjelse!</span></div>`, gain >= 0 ? 'teal' : 'red');
  return true;
}

/* ------------------------------ player -------------------------------- */
const player = { x: SPAWN.x, y: GROUND, z: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch };
function collidesAt(x, z, r) {
  for (const c of W3D.colliders) {
    if (c.off) continue;
    if (x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r) return c;
  }
  return null;
}
function movePlayer(dt) {
  if (!GAME.started || GAME.phoneOpen || GAME.modalOpen) { vel.x = 0; vel.z = 0; return; }
  const active = locked || GAME.forcePlay || !!window.__forcePlay;
  if (!active) { vel.x = 0; vel.z = 0; }
  let ix = 0, iz = 0;
  if (active) {
    if (keys.KeyW || keys.ArrowUp) iz += 1;
    if (keys.KeyS || keys.ArrowDown) iz -= 1;
    if (keys.KeyD || keys.ArrowRight) ix += 1;
    if (keys.KeyA || keys.ArrowLeft) ix -= 1;
  }
  const len = Math.hypot(ix, iz); if (len > 0) { ix /= len; iz /= len; }
  const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), rx = Math.cos(player.yaw), rz = -Math.sin(player.yaw);
  const run = active && (keys.ShiftLeft || keys.ShiftRight);
  const sp = run ? RUN_SPEED : WALK_SPEED;
  const wantX = (fx * iz + rx * ix) * sp, wantZ = (fz * iz + rz * ix) * sp;
  const k = Math.min(1, dt * 11);
  vel.x += (wantX - vel.x) * k; vel.z += (wantZ - vel.z) * k;
  // X axis
  let nx = player.x + vel.x * dt;
  let hit = collidesAt(nx, player.z, PLAYER_R);
  if (hit) { nx = vel.x > 0 ? hit.minX - PLAYER_R - 0.002 : hit.maxX + PLAYER_R + 0.002; vel.x = 0; const h2 = collidesAt(nx, player.z, PLAYER_R); if (h2) nx = player.x; }
  nx = clamp(nx, -74, 74); player.x = nx;
  // Z axis
  let nz = player.z + vel.z * dt;
  hit = collidesAt(player.x, nz, PLAYER_R);
  if (hit) { nz = vel.z > 0 ? hit.minZ - PLAYER_R - 0.002 : hit.maxZ + PLAYER_R + 0.002; vel.z = 0; const h2 = collidesAt(player.x, nz, PLAYER_R); if (h2) nz = player.z; }
  nz = clamp(nz, -40, 40); player.z = nz;
  // vertical
  const gy = groundHeightAt(player.x, player.z);
  if (onGround) {
    if (keys.Space && active) { vy = JUMP_V; onGround = false; }
    else { player.y += (gy - player.y) * Math.min(1, dt * 14); if (Math.abs(gy - player.y) < 0.002) player.y = gy; }
  }
  if (!onGround) {
    vy -= GRAVITY * dt; player.y += vy * dt;
    if (player.y <= gy) { player.y = gy; vy = 0; onGround = true; }
  }
  // footsteps
  const speedNow = Math.hypot(vel.x, vel.z);
  if (onGround && speedNow > 0.6) {
    const now = performance.now(); const interval = run ? 300 : 430;
    if (now - lastStep > interval) { lastStep = now; sfx.step(run); }
  }
  // camera
  camera.position.set(player.x, player.y + EYE, player.z);
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  const insideB = buildingAt(player.x, player.z, player.y);
  W3D.env.inside = insideB || null;
  W3D.ctx.player = { x: player.x, y: player.y, z: player.z };
}
function buildingAt(x, z, y) {
  for (const b of W3D.buildingList) {
    const dx = x - b.cx, dz = z - b.frontZ;
    const lx = b.rotY ? -dx : dx, lz = b.rotY ? -dz : dz;
    if (Math.abs(lx) < b.W / 2 && lz > 0.05 && lz < b.D && (y == null || y < b.H - 0.2)) return b;
  }
  return null;
}

/* ------------------------------ interaction --------------------------- */
function updateInteraction(dt) {
  const promptEl = $('interactPrompt'), txtEl = $('interactText'), cross = $('crosshair'), keyEl = promptEl.querySelector('kbd');
  if (!GAME.started || GAME.phoneOpen || GAME.modalOpen) { promptEl.classList.add('hidden'); currentInteract = null; currentTalk = null; currentKit = null; cross.classList.remove('hot'); return; }
  // Fysisk lemonadebod: venstre museklik (kasser, blender, glas)
  currentKit = W3D.kitPick ? W3D.kitPick(camera.position, player.yaw, player.pitch) : null;
  let kp = null;
  if (currentKit && W3D.hooks.kitPrompt) kp = W3D.hooks.kitPrompt(currentKit);
  if (kp && kp.text) {
    currentInteract = null; currentTalk = null;
    if (keyEl) keyEl.textContent = '🖱️';
    const html = htmlEsc(kp.text) + (kp.hint ? ` <small class="prompt-hint">${htmlEsc(kp.hint)}</small>` : '');
    if (txtEl.__html !== html) { txtEl.innerHTML = html; txtEl.__html = html; }
    promptEl.classList.remove('hidden'); promptEl.style.opacity = kp.enabled === false ? '0.7' : '1';
    cross.classList.toggle('hot', kp.enabled !== false);
    return;
  }
  currentKit = null; if (keyEl) keyEl.textContent = 'E'; txtEl.__html = '';
  currentInteract = W3D.findInteractable(camera.position.x, camera.position.y, camera.position.z, player.yaw);
  const usable = currentInteract && currentInteract.prompt && currentInteract.prompt.text && currentInteract.prompt.enabled !== false;
  currentTalk = usable ? null : W3D.findNpcTalk(camera.position.x, camera.position.y, camera.position.z, player.yaw);
  if (currentTalk) {
    txtEl.textContent = '💬 Tal med ' + currentTalk.name + ' · ' + currentTalk.sub;
    promptEl.classList.remove('hidden'); promptEl.style.opacity = '1'; cross.classList.add('hot');
    currentInteract = null;
  } else if (currentInteract && currentInteract.prompt && currentInteract.prompt.text) {
    const p = currentInteract.prompt;
    txtEl.textContent = p.text; promptEl.classList.remove('hidden');
    promptEl.style.opacity = p.enabled === false ? '0.7' : '1';
    cross.classList.toggle('hot', p.enabled !== false);
  } else { promptEl.classList.add('hidden'); cross.classList.remove('hot'); }
}
function doInteract() {
  if (currentTalk) {
    sfx.init(); sfx.ui();
    const t = currentTalk; const line = t.lines[Math.floor(Math.random() * t.lines.length)];
    toast(`<div class="toast-ico">💬</div><div><b>${htmlEsc(t.name)} · ${htmlEsc(t.sub)}</b><span>“${htmlEsc(line)}”</span></div>`, 'teal');
    return;
  }
  if (!currentInteract) return;
  const p = currentInteract.prompt; if (!p || p.enabled === false) { if (p && p.text) sfx.deny(); return; }
  sfx.init(); currentInteract.it.action();
}
// Venstre museklik: alt det fysiske ved lemonadeboden (kun når musen er låst og der peges på noget i boden)
function kitClick() {
  if (!GAME.started || GAME.phoneOpen || GAME.modalOpen) return false;
  if (!currentKit) return false;
  const p = W3D.hooks.kitPrompt ? W3D.hooks.kitPrompt(currentKit) : null;
  if (!p || p.enabled === false) { if (p && p.text) sfx.deny(); return false; }
  sfx.init(); W3D.hooks.kitAct(currentKit);
  updateHUD();
  return true;
}
// Højre museklik på en kasse på lagerhylden: åbn/luk kassen direkte på hylden (så man kan tage varer ud med venstre klik uden at flytte kassen)
function kitRightClick() {
  if (!GAME.started || GAME.phoneOpen || GAME.modalOpen) return false;
  if (!currentKit || currentKit.t !== 'shelfCrate') return false;
  sfx.init(); W3D.hooks.kitActRight(currentKit);
  updateHUD();
  return true;
}

/* ------------------------------ specialminut ---------------------------- */
// Hvert 10. minut (rigtig tid) kommer der et specialminut på 1 minut, hvor én kombination af to bonusvarer giver 2× pris pr. glas.
// Det starter aldrig om natten eller tæt på lukketid (hele specialminuttet + en buffer skal ligge inden for lemonadebodens åbningstid) –
// ellers udskydes det til næste tidspunkt, hvor boden har åbent. Kombinationen afsløres 30 sekunder før.
const SPECIAL_CYCLE_MS = 10 * 60000;   // specialminut hvert 10. minut (rigtig tid)
const SPECIAL_LEN_MS = 60000;          // … og selve specialminuttet varer 1 minut
const SPECIAL_PREVIEW_MS = 30000;      // kombinationen afsløres 30 sek. før
const SPECIAL_FIRST_DELAY_MS = 90000;  // første specialminut 1½ minut efter, man starter (eller begynder et nyt spil)
const SPECIAL_CLOSE_MARGIN = 10;       // spilminutter: specialminuttet skal slutte mindst så mange minutter før lukketid
const SPECIAL_PAIRS = [['i3', 'i4'], ['i3', 'i5'], ['i3', 'i6'], ['i3', 'i7'], ['i3', 'i8'], ['i4', 'i5'], ['i4', 'i6'], ['i4', 'i7'], ['i4', 'i8'], ['i5', 'i6'], ['i5', 'i7'], ['i5', 'i8'], ['i6', 'i7'], ['i6', 'i8'], ['i7', 'i8']];
const SPECIAL_ICON = { i3: '🌿', i4: '🍓', i5: '🍋', i6: '🍯', i7: '🫚', i8: '🍊' };
const SPECIAL_NAME = { i3: 'Mynte', i4: 'Jordbær', i5: 'Lime', i6: 'Honning', i7: 'Ingefær', i8: 'Appelsin' };
function fmtCount(ms) { const s = Math.max(0, Math.ceil((ms || 0) / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); }
function specialPairNames(a, b) { return `${SPECIAL_ICON[a] || ''} ${SPECIAL_NAME[a] || ''} + ${SPECIAL_ICON[b] || ''} ${SPECIAL_NAME[b] || ''}`; }
function specialNames(sp) { return specialPairNames(sp.a, sp.b); }
// Hvor mange spilminutter varer et specialminut? (60 rigtige sek. × 1,2 spilminut/sek. = 72 spilminutter)
function specialGameMinutes() { return 60 * (60 / DATA3D.SECONDS_PER_GAME_HOUR); }
function specialPairForK(k) { const len = SPECIAL_PAIRS.length; return SPECIAL_PAIRS[((k % len) + len) % len]; }
// Må et specialminut starte på dette spil-tidspunkt? Hele specialminuttet + buffer skal ligge i åbningstiden (ikke nat / tæt på lukketid)
function specialAllowedAt(totalMinutes) {
  const def = DATA3D.byId.lemonade; const span = Math.round(specialGameMinutes() + SPECIAL_CLOSE_MARGIN);
  const m = ((totalMinutes % 1440) + 1440) % 1440;
  for (let k = 0; k <= span; k++) { const mm = ((Math.floor(m + k) % 1440) + 1440) % 1440; if (!DATA3D.isOpenAt(def, Math.floor(mm / 60) % 24)) return false; }
  return true;
}
// Spilminutter fra spil-tidspunktet g, til det næste tilladte starttidspunkt (0 hvis det er tilladt nu)
function nextAllowedGameDelta(g) {
  const def = DATA3D.byId.lemonade; const r = DATA3D.openRange(def); const span = specialGameMinutes() + SPECIAL_CLOSE_MARGIN;
  const m = ((g % 1440) + 1440) % 1440; const wStart = r.s * 60, wEnd = r.e * 60 - span; // tilladt startvindue i spilminutter efter midnat
  if (m >= wStart && m < wEnd) return 0;
  if (m < wStart) return wStart - m;
  return 1440 - m + wStart;
}
// ---- planlægning (S.special = { nextAt: tidspunkt i rigtig tid, k: nr. på specialminuttet) ----
function specialEnsureSchedule(now) {
  const S = GAME.state; if (now == null) now = Date.now();
  if (!S.special || typeof S.special !== 'object' || !(S.special.nextAt > 0)) { S.special = { nextAt: now + SPECIAL_FIRST_DELAY_MS, k: Math.floor(now / SPECIAL_CYCLE_MS) }; return true; }
  if (!(S.special.k >= 0)) S.special.k = 0; return false;
}
// Ur-visning af specialminuttet (ren læsning – selve planlægningen opdateres i updateLemonadeSpecial)
function lemonSpecialState(now) {
  if (now == null) now = Date.now();
  const S = (typeof GAME !== 'undefined' && GAME.state) ? GAME.state : null; const sc = S && S.special;
  if (!sc || !(sc.nextAt > 0)) return { active: false, preview: false, a: null, b: null, key: 'none', msLeft: 0, nextStartMs: 0, nextKey: null, nextA: null, nextB: null };
  const startAt = sc.nextAt, endAt = startAt + SPECIAL_LEN_MS;
  if (now >= startAt && now < endAt) { const p = specialPairForK(sc.k); return { active: true, preview: false, a: p[0], b: p[1], key: 'k' + sc.k, msLeft: endAt - now, nextStartMs: 0, nextKey: null, nextA: null, nextB: null }; }
  let ns = startAt, k = sc.k;
  if (now >= endAt) { ns = startAt + SPECIAL_CYCLE_MS; k = sc.k + 1; } // (bliver straks rettet af updateLemonadeSpecial)
  const p = specialPairForK(k); const inMs = Math.max(0, ns - now);
  return { active: false, preview: inMs <= SPECIAL_PREVIEW_MS, a: null, b: null, key: 'w' + k, msLeft: 0, nextStartMs: inMs, nextKey: 'k' + k, nextA: p[0], nextB: p[1] };
}
function glassHasSpecial(bonuses, sp) { return !!(sp && sp.active && bonuses && bonuses.indexOf(sp.a) >= 0 && bonuses.indexOf(sp.b) >= 0); }
// Stort banner ved starten af specialminuttet – det bliver mindre og bliver i toppen af skærmen, indtil minuttet er slut
function showSpecialBanner(sp) {
  const b = $('specialBanner'); if (!b) return;
  $('sbIcoA').textContent = SPECIAL_ICON[sp.a] || '⭐'; $('sbIcoB').textContent = SPECIAL_ICON[sp.b] || '⭐';
  $('sbTitle').textContent = '⚡ SPECIALMINUT · 2× PRIS';
  $('sbText').innerHTML = `<b>${htmlEsc(SPECIAL_NAME[sp.a] || '')} + ${htmlEsc(SPECIAL_NAME[sp.b] || '')}</b> · <em id="sbTime">${fmtCount(sp.msLeft)}</em> tilbage`;
  b.classList.remove('hidden', 'mini', 'preview'); GAME.specialKey = sp.key; GAME.specialBannerAt = performance.now();
  b.style.animation = 'none'; void b.offsetWidth; b.style.animation = ''; // genstart pop-ind-animationen
}
// 30 sek. før: lille banner i toppen afslører kombinationen
function showPreviewBanner(sp) {
  const b = $('specialBanner'); if (!b) return;
  $('sbIcoA').textContent = SPECIAL_ICON[sp.nextA] || '⭐'; $('sbIcoB').textContent = SPECIAL_ICON[sp.nextB] || '⭐';
  $('sbTitle').textContent = `⚡ OM ${fmtCount(sp.nextStartMs)} · SPECIALMINUT`;
  $('sbText').innerHTML = `<b>${htmlEsc(SPECIAL_NAME[sp.nextA] || '')} + ${htmlEsc(SPECIAL_NAME[sp.nextB] || '')}</b> · gør dig klar!`;
  b.classList.remove('hidden', 'mini'); b.classList.add('preview'); GAME.specialPreviewKey = sp.nextKey; GAME.specialKey = null;
}
function updateSpecialBanner(sp) {
  const b = $('specialBanner'); if (!b || b.classList.contains('hidden')) return;
  if (!b.classList.contains('mini') && !b.classList.contains('preview') && performance.now() - (GAME.specialBannerAt || 0) > 4000) b.classList.add('mini'); // bliver lille efter 4 sek. og bliver i toppen
  const t = $('sbTime'); if (t) t.textContent = fmtCount(sp.msLeft);
}
function hideSpecialBanner() { const b = $('specialBanner'); if (b) { b.classList.add('hidden'); b.classList.remove('mini', 'preview'); } GAME.specialKey = null; GAME.specialPreviewKey = null; }
// Kaldes hvert frame: holder styr på planen (hvert 10. minut, aldrig nat / tæt på lukketid) og styrer banner (preview/stort/lille), toast og lyd
function updateLemonadeSpecial() {
  const S = GAME.state; if (!S.owned || !S.owned.lemonade) return;
  const now = Date.now(); specialEnsureSchedule(now);
  const sc = S.special; const gmPerMs = (60 / DATA3D.SECONDS_PER_GAME_HOUR) / 1000; // spilminutter pr. ms
  // 1) er specialminuttet slut? → næste forsøg er 10 minutter efter det forrige
  let guard = 0; while (now >= sc.nextAt + SPECIAL_LEN_MS && guard++ < 400) { sc.nextAt += SPECIAL_CYCLE_MS; sc.k += 1; }
  // 2) må det starte på det planlagte tidspunkt? Ellers udskyd til næste tidspunkt, hvor boden har åbent (og ikke er tæt på lukketid)
  const inWin = now >= sc.nextAt && now < sc.nextAt + SPECIAL_LEN_MS;
  const gAt = inWin ? S.totalMinutes : S.totalMinutes + (sc.nextAt - now) * gmPerMs;
  if (!specialAllowedAt(gAt)) {
    const d = nextAllowedGameDelta(gAt); const base = Math.max(sc.nextAt, now);
    sc.nextAt = base + Math.ceil(d / gmPerMs);
  }
  // 3) banner, toast og lyd
  const sp = lemonSpecialState(now); const first = GAME.specialActive === undefined;
  if (sp.active && GAME.specialActive !== true) {
    GAME.specialActive = true;
    if (!first) {
      sfx.special();
      toast(`<div class="toast-ico">⚡</div><div><b>SPECIALMINUT! ${specialNames(sp)} giver 2× pris i 60 sekunder</b><span>Blend ${SPECIAL_NAME[sp.a]} + ${SPECIAL_NAME[sp.b]} sammen med 1 citron + 1 vand, og sælg så mange glas, du kan, mens uret tæller!</span></div>`, 'mint', 8000);
    }
  } else if (!sp.active && GAME.specialActive === true) {
    GAME.specialActive = false;
    const nxt = sp.nextKey && sp.nextStartMs > 0 ? ` Næste specialminut er om ${fmtCount(sp.nextStartMs)}.` : '';
    toast(`<div class="toast-ico">⏱️</div><div><b>Specialminuttet er slut</b><span>Normal pris igen.${nxt}</span></div>`, 'teal');
  } else if (!sp.active) { GAME.specialActive = false; }
  if (sp.active) {
    if (GAME.specialKey !== sp.key) showSpecialBanner(sp);
    GAME.specialPreviewKey = null;
    updateSpecialBanner(sp);
  } else if (sp.preview) {
    if (GAME.specialPreviewKey !== sp.nextKey) {
      showPreviewBanner(sp);
      if (!first) {
        sfx.ding();
        toast(`<div class="toast-ico">⚡</div><div><b>Om 30 sekunder: SPECIALMINUT med ${specialPairNames(sp.nextA, sp.nextB)}</b><span>Kombinationen er afsløret nu – skaf bonusvarerne og gør glassene klar. Så giver den 2× pris pr. glas i 60 sekunder.</span></div>`, 'teal', 7000);
      }
    } else {
      const tb = $('sbTitle'); if (tb) tb.textContent = `⚡ OM ${fmtCount(sp.nextStartMs)} · SPECIALMINUT`;
    }
  } else if (GAME.specialKey || GAME.specialPreviewKey) { hideSpecialBanner(); }
}

/* ------------------------------ lemonade kit (fysisk bod) ------------ */
// Hylden bag boden ER lageret. Kasserne på hylden afledes af lagerbeholdningen:
// 10 citroner, 6 vand, 8 glas og 8 bonusvarer pr. kasse.
// Alt fysisk styres med venstre museklik; E bruges til at sælge et færdigt glas til kunden.
const KIT_NAMES = { i0: 'en citron', i1: 'en vandflaske', i2: 'et glas', i3: 'mynte', i4: 'jordbær', i5: 'lime', i6: 'honning', i7: 'ingefær', i8: 'appelsin' };
const KIT_PICK = { i0: 'citroner', i1: 'vand', i2: 'glas', i3: 'mynte', i4: 'jordbær', i5: 'lime', i6: 'honning', i7: 'ingefær', i8: 'appelsin' };
const KIT_BLEND_MS = 2000;
const KIT_TRAY_SLOTS = 8;          // glasbakken: 2 rækker × 4 fysiske pladser i alt
const KIT_TRAY_START = 4;          // pladser låst op fra start (resten kan købes)
const KIT_TRAY_COST = 50;          // pris pr. ekstra glasplads
const KIT_BLENDER_MAX = 2;         // 1 blender fra start – nr. 2 kan købes
const KIT_BLENDER_COST = 500;      // pris for en ekstra blender
const KIT_PORTIONS = 4;            // én omgang i blenderen giver 4 glas lemonade
const STAFF_UNLOCK_MONEY = DATA3D.EMPLOYEE_UNLOCK_MONEY || 1000;   // medarbejdersystemet låses op, når du har fået $1.000
function kitEmptyTray() { return [null, null, null, null, null, null, null, null]; } // 8 pladser (KIT_TRAY_SLOTS) – bogstavelig, da freshState kaldes før konstanterne
function kitBlenderDef() { return { state: 'idle', items: {}, portions: 0, pour: null }; }
function kitDef() { return { seq: 1, crates: [], tray: kitEmptyTray(), traySlots: 4, blenders: [kitBlenderDef()], held: null, openShelf: {} }; } // 4 pladser fra start (KIT_TRAY_START) – bogstavelig, da freshState kaldes før konstanterne
function kitState() {
  const S = GAME.state; if (!S.kit || typeof S.kit !== 'object') S.kit = kitDef();
  const k = S.kit; if (!Array.isArray(k.crates)) k.crates = [];
  // migration fra det gamle enkelt-blender-format ({ blender, pour })
  if (!Array.isArray(k.blenders)) {
    const old = (k.blender && typeof k.blender === 'object') ? k.blender : null; const b0 = kitBlenderDef();
    if (old) { b0.state = old.state === 'ready' || old.state === 'blending' ? 'ready' : 'idle'; b0.items = (old.items && typeof old.items === 'object') ? old.items : {}; b0.portions = old.portions || 0; b0.pour = k.pour || null; }
    k.blenders = [b0]; delete k.blender; delete k.pour;
  }
  if (k.blenders.length < 1) k.blenders.push(kitBlenderDef()); if (k.blenders.length > KIT_BLENDER_MAX) k.blenders.length = KIT_BLENDER_MAX;
  for (const b of k.blenders) {
    if (!b || typeof b !== 'object') continue;
    if (!b.items || typeof b.items !== 'object') b.items = {};
    if (b.state !== 'blending' && b.state !== 'ready') b.state = 'idle';
    b.portions = Math.max(0, Math.min(KIT_PORTIONS, Math.round(Number(b.portions) || 0)));
    if (b.state !== 'idle' && b.portions < 1) b.portions = KIT_PORTIONS; // gamle gemninger uden portions
    if (b.pour === undefined) b.pour = null;
  }
  k.traySlots = Math.max(KIT_TRAY_START, Math.min(KIT_TRAY_SLOTS, Math.round(Number(k.traySlots) || KIT_TRAY_START)));
  if (!Array.isArray(k.tray)) k.tray = kitEmptyTray(); while (k.tray.length < KIT_TRAY_SLOTS) k.tray.push(null); if (k.tray.length > KIT_TRAY_SLOTS) k.tray.length = KIT_TRAY_SLOTS;
  if (!(k.seq >= 1)) k.seq = 1; if (k.held === undefined) k.held = null;
  if (!k.openShelf || typeof k.openShelf !== 'object') k.openShelf = {}; // hvilke kasser på hylden der er åbne (pr. varetype)
  return k;
}
function lemonItem(itemId) { return DATA3D.byId.lemonade.items.find((it) => it.id === itemId); }
function kitHeldCount(itemId) { const h = kitState().held; return (h && h.kind === 'item' && h.itemId === itemId) ? 1 : 0; }
// Hvor mange enheder af en vare står der fysisk på hylden lige nu?
// (lager total − løse kasser − blendere − hånd − glas på bakken)
function kitShelfUnits(itemId) {
  const st = stockOf('lemonade'); const kit = kitState();
  let out = Math.max(0, st.items[itemId] || 0);
  for (const c of kit.crates) if (c.itemId === itemId) out -= c.units;
  for (const b of kit.blenders) out -= (b.items[itemId] || 0);
  out -= kitHeldCount(itemId);
  if (itemId === 'i2') for (const g of kit.tray) if (g) out -= 1;
  return Math.max(0, out);
}
function kitShelfCrates() {
  const out = [];
  for (const it of DATA3D.byId.lemonade.items) {
    const size = it.crateUnits || 8; let left = Math.floor(kitShelfUnits(it.id) + 0.001);
    while (left >= 1 && out.length < 24) { const u = Math.min(size, left); out.push({ itemId: it.id, units: u }); left -= u; }
  }
  return out;
}
function kitBlenderBonuses(b) { const out = []; for (const it of DATA3D.byId.lemonade.items) if (it.bonus > 0 && (b.items[it.id] || 0) > 0) out.push(it.id); return out; }
function kitHasEmptyGlass(kit) { return kit.tray.some((g, i) => i < kit.traySlots && g && !g.full); }
function kitFirstEmptyGlass(kit) { return kit.tray.findIndex((g, i) => i < kit.traySlots && g && !g.full); }
function kitFirstFreeSlot(kit) { return kit.tray.findIndex((g, i) => i < kit.traySlots && !g); }
function kitView() {
  const kit = kitState(); const held = kit.held; const heldCrate = held && held.kind === 'crate' ? held.id : null;
  // kasserne på hylden: den sidste (delvist fyldte) kasse af hver type vises åben, når typen er åbnet med højre klik
  const shelf = kitShelfCrates(); const lastOf = {}; shelf.forEach((c, i) => { lastOf[c.itemId] = i; });
  const shelfView = shelf.map((c, i) => ({ itemId: c.itemId, units: c.units, open: !!kit.openShelf[c.itemId] && lastOf[c.itemId] === i }));
  return {
    shelf: shelfView,
    crates: kit.crates.map((c) => ({ id: c.id, itemId: c.itemId, units: c.units, x: c.x, y: c.y, z: c.z, rotY: c.rotY, open: !!c.open, placed: !!c.placed, carried: c.id === heldCrate })),
    held, tray: kit.tray.map((g) => g ? { full: !!g.full, bonuses: g.bonuses || [] } : null), traySlots: kit.traySlots,
    blenders: kit.blenders.map((b) => ({ state: b.state, items: b.items, portions: b.portions || 0, pour: b.pour }))
  };
}
function kitChanged(saveNow) { HUD.dirty = true; if (typeof W3D !== 'undefined' && W3D.refreshKit) W3D.refreshKit(); if (saveNow) save(); }
function kitBlLabel(bi) { return (bi | 0) === 0 ? 'blenderen' : 'blender ' + ((bi | 0) + 1); }
function kitPrompt(t) {
  const kit = kitState(); const held = kit.held;
  if (!t) return null;
  if (t.t === 'place') {
    if (t.where === 'shelf') return { text: 'Sæt kassen tilbage på hylden', enabled: true };
    if (t.where === 'counter') return { text: 'Sæt kassen på disken', enabled: true };
    if (t.where === 'counterFull') return { text: 'Pladsen på disken er fuld', enabled: false };
    if (t.where === 'floor') return { text: 'Sæt kassen på fortovet', enabled: true };
    if (t.where === 'blocked') return { text: 'Der står allerede en kasse', enabled: false };
    return { text: 'Kig mod disken, fortovet eller hylden for at sætte kassen ned', enabled: false };
  }
  if (t.t === 'shelfCrate') {
    const nm = KIT_PICK[t.itemId] || 'varer'; const open = !!kit.openShelf[t.itemId];
    if (held && held.kind === 'item') {
      if (held.itemId === t.itemId) return { text: `Sæt ${KIT_NAMES[t.itemId]} tilbage på lageret`, enabled: true };
      return { text: `Kassen indeholder ${nm}`, enabled: false };
    }
    if (held) return { text: 'Du holder allerede noget', enabled: false };
    if (open) {
      const mine = kitShelfCrates().filter((c) => c.itemId === t.itemId); const last = mine.length ? mine[mine.length - 1] : null;
      if (!last || last.units < 1) return { text: 'Kassen er tom', enabled: false, hint: 'højre klik: luk kassen' };
      return { text: `Tag ${KIT_NAMES[t.itemId]} fra den åbne kasse (${Math.round(last.units)} tilbage)`, enabled: true, hint: 'højre klik: luk kassen' };
    }
    return { text: `Tag kassen · ${nm} (${Math.round(t.units)} stk.)`, enabled: true, hint: 'højre klik: åbn kassen på hylden' };
  }
  if (t.t === 'crate') {
    const c = kit.crates.find((x) => x.id === t.id); if (!c) return null;
    const nm = KIT_PICK[c.itemId] || 'varer'; const left = Math.max(0, Math.round(c.units));
    if (held && held.kind === 'item') { if (held.itemId === c.itemId) return { text: `Læg ${KIT_NAMES[c.itemId]} tilbage i kassen`, enabled: true }; return { text: `Kassen indeholder ${nm}`, enabled: false }; }
    if (held) return { text: 'Du holder allerede en kasse', enabled: false };
    if (!c.open) return { text: `Åbn kassen · ${nm} (${left} stk.)`, enabled: true };
    if (left < 1) return { text: 'Kassen er tom', enabled: false };
    return { text: `Tag ${KIT_NAMES[c.itemId] || 'en vare'} (${left} tilbage)`, enabled: true };
  }
  if (t.t === 'blender') {
    const bi = t.b | 0; const b = kit.blenders[bi]; if (!b) return null; const it = b.items; const lbl = kitBlLabel(bi); const L = lbl === 'blenderen' ? 'Blenderen' : 'Blender 2';
    if (b.state === 'blending') return { text: `${L} kører …`, enabled: false };
    if (b.state === 'ready') {
      const left = b.portions || 0;
      if (held) return { text: 'Læg det, du holder, ned først', enabled: false };
      if (b.pour) return { text: 'Hælder lemonade op …', enabled: false };
      if (kitHasEmptyGlass(kit)) return { text: `Hæld lemonade op i glas fra ${lbl} (${left} portion${left === 1 ? '' : 'er'} tilbage)`, enabled: true };
      return { text: `Sæt et tomt glas på bakken først (${left} portion${left === 1 ? '' : 'er'} tilbage)`, enabled: false };
    }
    if (held && held.kind === 'item') {
      const id = held.itemId; const nm = KIT_NAMES[id] || 'varen';
      if (id === 'i2') return { text: 'Glas skal sættes på bakken (til højre)', enabled: false };
      if ((it[id] || 0) >= 1) return { text: `Der er allerede ${nm} i ${lbl}`, enabled: false };
      return { text: `Læg ${nm} i ${lbl}`, enabled: true };
    }
    if (held) return { text: 'Læg kassen ned først', enabled: false };
    if ((it.i0 || 0) >= 1 && (it.i1 || 0) >= 1) {
      const spB = lemonSpecialState(); const isSp = spB.active && (it[spB.a] || 0) > 0 && (it[spB.b] || 0) > 0;
      return { text: isSp ? `Blend lemonade i ${lbl} · ⚡ SPECIAL 2× pris (${fmtCount(spB.msLeft)})` : `Blend lemonade i ${lbl}`, enabled: true };
    }
    if ((it.i0 || 0) >= 1) return { text: `${L} mangler vand – læg en vandflaske i`, enabled: false };
    if ((it.i1 || 0) >= 1) return { text: `${L} mangler citron – læg en citron i`, enabled: false };
    return { text: `${L} er tom – læg 1 citron + 1 vand i`, enabled: false };
  }
  if (t.t === 'trayPut') {
    if (kitFirstFreeSlot(kit) < 0) {
      const extra = kit.traySlots < KIT_TRAY_SLOTS ? ` – køb flere i telefonen (P → 📦 Lager → 🏗️ Lageropgraderinger, ${fmtMoney(KIT_TRAY_COST)} pr. plads)` : '';
      return { text: `Bakken er fuld (${kit.traySlots} pladser)${extra || ' – sælg eller hæld op først'}`, enabled: false };
    }
    return { text: `Sæt glasset på bakken (${kit.tray.filter((g, i) => i < kit.traySlots && g).length + 1} / ${kit.traySlots})`, enabled: true };
  }
  if (t.t === 'trayGlass') {
    const g = kit.tray[t.idx]; if (!g) return null;
    if (g.full) return { text: 'Færdigt glas – sælg det til en kunde (E)', enabled: false };
    return { text: 'Tag glasset fra bakken', enabled: true };
  }
  return null;
}
function kitAct(t) {
  const kit = kitState(); const held = kit.held;
  if (!t) return;
  if (t.t === 'place') {
    if (!held || held.kind !== 'crate') return;
    const c = kit.crates.find((x) => x.id === held.id); if (!c) return;
    if (t.where === 'shelf') { kit.crates = kit.crates.filter((x) => x.id !== c.id); kit.held = null; c.open = false; sfx.crate(0.9); kitChanged(true); return; }
    if (t.where === 'counter' || t.where === 'floor') {
      c.placed = true; c.x = t.x; c.y = t.y; c.z = t.z; c.rotY = Math.atan2(player.x - t.x, player.z - t.z); c.open = false;
      kit.held = null; sfx.crate(); kitChanged(true); return;
    }
    sfx.deny(); return;
  }
  if (t.t === 'shelfCrate') {
    if (held && held.kind === 'item') { if (held.itemId === t.itemId) { kit.held = null; sfx.clink(); kitChanged(true); } else sfx.deny(); return; }
    if (held) { sfx.deny(); return; }
    if (kit.openShelf[t.itemId]) {
      // kassen er åbnet direkte på hylden (højre klik): venstre klik tager én vare ud i hånden
      const mine = kitShelfCrates().filter((c) => c.itemId === t.itemId); if (!mine.length) { delete kit.openShelf[t.itemId]; kitChanged(true); return; }
      kit.held = { kind: 'item', itemId: t.itemId }; sfx.clink();
      if (kitShelfUnits(t.itemId) < 1) delete kit.openShelf[t.itemId]; // sidste vare taget → kassen er tom og lukkes
      kitChanged(true); return;
    }
    const c = { id: 'k' + (kit.seq++), itemId: t.itemId, units: Math.max(1, Math.round(t.units)), x: 0, y: 0, z: 0, rotY: 0, open: false, placed: false };
    kit.crates.push(c); kit.held = { kind: 'crate', id: c.id }; sfx.crate(1.15); kitChanged(true); return;
  }
  if (t.t === 'crate') {
    const c = kit.crates.find((x) => x.id === t.id); if (!c) return;
    if (held && held.kind === 'item') { if (held.itemId === c.itemId) { c.units = Math.round(c.units) + 1; kit.held = null; sfx.clink(); kitChanged(true); } else sfx.deny(); return; }
    if (held) { sfx.deny(); return; }
    if (!c.open) { c.open = true; c.units = Math.max(1, Math.round(c.units)); sfx.pop(); kitChanged(true); return; }
    const units = Math.round(c.units);
    if (units < 1) { sfx.deny(); return; }
    kit.held = { kind: 'item', itemId: c.itemId }; sfx.clink();
    if (units - 1 < 1) kit.crates = kit.crates.filter((x) => x.id !== c.id); else c.units = units - 1;
    kitChanged(true); return;
  }
  if (t.t === 'blender') {
    const bi = t.b | 0; const b = kit.blenders[bi]; if (!b) return; const it = b.items;
    if (b.state === 'ready') {
      if (held) { sfx.deny(); return; }
      if (!b.pour) {
        const idx = kitFirstEmptyGlass(kit); if (idx < 0) { sfx.deny(); return; }
        b.pour = { idx }; b.byStaff = false; sfx.pour(1.1); kitChanged(false); save();
      } else sfx.deny();
      return;
    }
    if (b.state === 'blending') { sfx.deny(); return; }
    if (held && held.kind === 'item') {
      const id = held.itemId; if (id === 'i2' || (it[id] || 0) >= 1) { sfx.deny(); return; }
      it[id] = 1; kit.held = null; sfx.pop(); if (typeof W3D !== 'undefined' && W3D.kitLidPop) W3D.kitLidPop(bi); kitChanged(true); return;
    }
    if (held) { sfx.deny(); return; }
    if (!kitStartBlend(bi, false)) sfx.deny();
    return;
  }
  if (t.t === 'trayPut') {
    if (!held || held.kind !== 'item' || held.itemId !== 'i2') return;
    const idx = kitFirstFreeSlot(kit); if (idx < 0) { sfx.deny(); return; }
    kit.tray[idx] = { full: false, bonuses: [] }; kit.held = null; sfx.clink(); kitChanged(true); return;
  }
  if (t.t === 'trayGlass') {
    const g = kit.tray[t.idx]; if (!g || g.full || held || t.idx >= kit.traySlots) { sfx.deny(); return; }
    kit.tray[t.idx] = null; kit.held = { kind: 'item', itemId: 'i2' }; sfx.clink(); kitChanged(true); return;
  }
}
// Højre klik på en kasse på hylden: åbn den (eller luk den igen) direkte på hylden
function kitActRight(t) {
  if (!t || t.t !== 'shelfCrate') return;
  const kit = kitState();
  if (kit.openShelf[t.itemId]) { delete kit.openShelf[t.itemId]; sfx.crate(0.8); kitChanged(true); return; }
  const mine = kitShelfCrates().filter((c) => c.itemId === t.itemId); if (!mine.length) { sfx.deny(); return; }
  kit.openShelf[t.itemId] = true; sfx.pop(); kitChanged(true);
}
// Start en blanding i blender bi (bruges både af spilleren og Produktionsmedarbejderen):
// forbruger 1 citron + 1 vand + evt. bonusvarer fra lageret, bogfører råvarerne som vareforbrug og sætter KIT_PORTIONS portioner i gang.
function kitStartBlend(bi, byStaff) {
  const kit = kitState(); const b = kit.blenders[bi | 0]; if (!b || b.state !== 'idle') return false; const it = b.items;
  if ((it.i0 || 0) < 1 || (it.i1 || 0) < 1) return false;
  const st = stockOf('lemonade'); let cogs = 0;
  for (const id in it) { const n = Math.min(2, Math.round(it[id] || 0)); if (n > 0) { st.items[id] = Math.max(0, (st.items[id] || 0) - n); const li = lemonItem(id); if (li) cogs += n * li.cost; } }
  cogs = Math.round(cogs * 100) / 100;
  if (cogs > 0) {
    const S = GAME.state; S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogs;
    const hl = GAME.hourLedger.lemonade || (GAME.hourLedger.lemonade = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
    hl.cogs = (hl.cogs || 0) + cogs; hl.exp += cogs; hl.net -= cogs;
  }
  b.byStaff = !!byStaff; b.portions = KIT_PORTIONS; b.state = 'blending'; sfx.blender(KIT_BLEND_MS); kitChanged(true); save(); return true;
}
function kitBlendDone(bi) {
  const kit = kitState(); const b = kit.blenders[bi | 0]; if (!b || b.state !== 'blending') return;
  b.state = 'ready';
  if (!b.byStaff) { sfx.ding(); floatText('🍋 Lemonade klar i ' + kitBlLabel(bi) + ' – hæld op i et glas', 'green', 0); }
  kitChanged(true);
}
function kitPourDone(bi) {
  const kit = kitState(); const b = kit.blenders[bi | 0]; if (!b || !b.pour || b.state !== 'ready') { if (b) b.pour = null; kitChanged(false); return; }
  const idx = b.pour.idx; const byStaff = !!b.byStaff;
  if (kit.tray[idx] && !kit.tray[idx].full) kit.tray[idx] = { full: true, bonuses: kitBlenderBonuses(b) };
  b.portions = Math.max(0, (b.portions || 0) - 1);
  if (b.portions < 1) { b.state = 'idle'; b.items = {}; b.portions = 0; b.byStaff = false; }
  b.pour = null;
  if (!byStaff) { sfx.clink(); floatText('🥤 Glas fyldt med lemonade' + (b.state === 'ready' ? ' · ' + b.portions + ' portioner tilbage' : ''), 'blue', 0); }
  kitChanged(true);
}
/* ---- Køb flere glaspladser (+1 for $50) og en ekstra blender ($500) ---- */
function buyTraySlot() {
  const S = GAME.state; const kit = kitState(); if (!S.owned.lemonade) return false;
  if (kit.traySlots >= KIT_TRAY_SLOTS) { sfx.deny(); return false; }
  if (S.bank + 1e-6 < KIT_TRAY_COST) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge</b><span>En ny glasplads koster ${fmtMoney(KIT_TRAY_COST)} – du mangler ${fmtMoney(KIT_TRAY_COST - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(KIT_TRAY_COST, true)) return false;
  S.bank -= KIT_TRAY_COST; kit.traySlots += 1; sfx.purchase();
  toast(`<div class="toast-ico">🥤</div><div><b>Ny glasplads købt (${kit.traySlots} / ${KIT_TRAY_SLOTS})</b><span>Betalt: ${fmtMoney(KIT_TRAY_COST)}. Glasbakken har nu plads til ${kit.traySlots} glas.</span></div>`, 'mint');
  HUD.dirty = true; kitChanged(true); if (GAME.phoneOpen) renderPhone(); return true;
}
function buyBlender() {
  const S = GAME.state; const kit = kitState(); if (!S.owned.lemonade) return false;
  if (kit.blenders.length >= KIT_BLENDER_MAX) { sfx.deny(); return false; }
  if (S.bank + 1e-6 < KIT_BLENDER_COST) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge</b><span>En ekstra blender koster ${fmtMoney(KIT_BLENDER_COST)} – du mangler ${fmtMoney(KIT_BLENDER_COST - S.bank)}.</span></div>`, 'red'); return false; }
  if (spendBlocked(KIT_BLENDER_COST, true)) return false;
  S.bank -= KIT_BLENDER_COST; kit.blenders.push(kitBlenderDef()); sfx.purchase();
  toast(`<div class="toast-ico">🧃</div><div><b>Ekstra blender købt!</b><span>Betalt: ${fmtMoney(KIT_BLENDER_COST)}. Den står på disken lige til højre for den første blender – nu kan du blende to omgange (fx med hver sin smag) på samme tid.</span></div>`, 'mint');
  HUD.dirty = true; kitChanged(true); if (GAME.phoneOpen) renderPhone(); return true;
}
function lemonadeUpgradesHTML() {
  const S = GAME.state; const kit = kitState();
  const canT = kit.traySlots < KIT_TRAY_SLOTS && S.bank + 1e-6 >= KIT_TRAY_COST;
  const canB = kit.blenders.length < KIT_BLENDER_MAX && S.bank + 1e-6 >= KIT_BLENDER_COST;
  return `<div class="staff-biz"><div class="staff-biz-head"><span class="sb-ico">🍋</span><div><h4>Lemonadebod · Udstyr</h4><small>Udvid boden, så du kan lave flere glas ad gangen</small></div></div>
    <div class="upg-next">
      <span>🥤 <b>Glasbakke:</b> ${kit.traySlots} af ${KIT_TRAY_SLOTS} pladser låst op${kit.traySlots >= KIT_TRAY_SLOTS ? '' : ` · næste plads koster <b>${fmtMoney(KIT_TRAY_COST)}</b>`}</span>
      ${kit.traySlots >= KIT_TRAY_SLOTS ? '<div class="upg-done">✅ Alle 8 glaspladser er låst op!</div>' : `<button type="button" class="btn btn-buy upg-btn" data-kitbuy="tray" ${canT ? '' : 'disabled'}>🥤 Køb glasplads (+1) · ${fmtMoney(KIT_TRAY_COST)}</button>`}
    </div>
    <div class="upg-next">
      <span>🧃 <b>Blendere:</b> ${kit.blenders.length} af ${KIT_BLENDER_MAX}${kit.blenders.length >= KIT_BLENDER_MAX ? '' : ` · en ekstra blender koster <b>${fmtMoney(KIT_BLENDER_COST)}</b> og spawner på disken lige til højre for den første`}</span>
      ${kit.blenders.length >= KIT_BLENDER_MAX ? '<div class="upg-done">✅ Du har to blendere – blende to omgange på samme tid!</div>' : `<button type="button" class="btn btn-gold upg-btn" data-kitbuy="blender" ${canB ? '' : 'disabled'}>🧃 Køb ekstra blender · ${fmtMoney(KIT_BLENDER_COST)}</button>`}
    </div>
  </div>`;
}
function lemonadeFrontCustomer() { return (typeof W3D !== 'undefined' && W3D.lemonade) ? W3D.lemonade.customers.find((c) => c.state === 'queue' && c.idx === 0) : null; }
function lemonadeFullIdx() {
  // I ⚡ specialminuttet sælges et special-glas (begge bonusvarer) først, så det ikke når at blive for gammelt
  const kit = kitState(); const sp = lemonSpecialState();
  if (sp.active) for (let i = 0; i < kit.tray.length; i++) { const g = kit.tray[i]; if (g && g.full && glassHasSpecial(g.bonuses, sp)) return i; }
  for (let i = 0; i < kit.tray.length; i++) if (kit.tray[i] && kit.tray[i].full) return i;
  return -1;
}
function lemonadeSellPrompt() {
  const kit = kitState(); let n = 0; for (let i = 0; i < kit.tray.length; i++) if (kit.tray[i] && kit.tray[i].full) n++;
  const first = lemonadeFullIdx(); // i specialminuttet vælges et special-glas først (samme som når E sælger)
  const front = lemonadeFrontCustomer();
  if (first < 0) return { text: front ? 'Ingen færdige glas – lav lemonade i blenderen (🖱️)' : 'Lav lemonade: 1 citron + 1 vand i blenderen → hæld op i glas', enabled: false };
  let bonus = 0; for (const b of (kit.tray[first].bonuses || [])) { const it = lemonItem(b); if (it) bonus += it.bonus; }
  if (!front) { const note = kitSpecialNote(kit.tray[first]); return { text: `Klar med ${n} glas – vent på en kunde ved disken …${note ? ' ' + note : ''}`, enabled: false }; }
  const doubled = glassHasSpecial(kit.tray[first].bonuses, lemonSpecialState());
  const price = (manualValueFor('lemonade') + bonus) * (doubled ? 2 : 1);
  return { text: `Sælg håndlavet lemonade${n > 1 ? ' (' + n + ' glas klar)' : ''} · +${fmtMoney(price)}${doubled ? ' ⚡ 2× pris' : ''}`, enabled: true };
}
// Kort note til et glas, hvis det matcher specialminuttets kombination
function kitSpecialNote(glass) { const sp = lemonSpecialState(); if (!glass || !glassHasSpecial(glass.bonuses, sp)) return ''; return `⚡ 2× pris i ${fmtCount(sp.msLeft)}`; }
// Statuslinje om specialminuttet i telefonen (📦 Lager → Lemonadebod)
function lemonSpecialPhoneText() {
  const sp = lemonSpecialState();
  if (sp.active) return `⚡ <b>SPECIALMINUT lige nu:</b> ${specialNames(sp)} giver <b>2× pris</b> pr. glas – ${fmtCount(sp.msLeft)} tilbage! Blend dem med 1 citron + 1 vand og sælg glassene med E – eller lad dine ansatte i boden klare det: Produktionsmedarbejderen bruger automatisk kombinationen, hvis bonusvarerne er på lager, og Salgsmedarbejderen sælger specialglassene først.`;
  if (sp.preview) return `⚡ <b>Om ${fmtCount(sp.nextStartMs)}:</b> SPECIALMINUT med ${specialPairNames(sp.nextA, sp.nextB)} – gør dig klar! Så giver de <b>2× pris</b> pr. glas i 60 sekunder. Dine ansatte i boden bruger automatisk kombinationen, hvis begge bonusvarer er på lager – tjek at du har nok!`;
  if (sp.nextKey && sp.nextStartMs > 0) return `⚡ Næste specialminut om <b>${fmtCount(sp.nextStartMs)}</b> (varer 1 minut): så giver én kombination af to bonusvarer <b>2× pris</b> pr. glas. Kombinationen afsløres 30 sek. før – og specialminutter starter ikke om natten eller tæt på lukketid.`;
  return '⚡ Specialminutter starter ikke om natten eller tæt på lukketid – kig igen senere.';
}
// Sælg et færdigt glas (lavet fysisk i blenderen og hældt op på bakken) til kunden ved disken – spilleren (E)
function sellCraftedLemonade() {
  const S = GAME.state; const def = DATA3D.byId.lemonade; const now = performance.now();
  if (!S.owned.lemonade || !DATA3D.isOpenAt(def, dayInfo(S.totalMinutes).hour)) {
    if (now - (workCd.lemonade || 0) > 900) { workCd.lemonade = now; sfx.deny(); toast(`<div class="toast-ico">🌙</div><div><b>Lemonadeboden har lukket</b><span>Åbningstid: ${DATA3D.hoursText(def)}</span></div>`, 'red'); }
    return;
  }
  const gi = lemonadeFullIdx();
  if (gi < 0) {
    if (now - (workCd.lemonade || 0) > 1400) { workCd.lemonade = now; sfx.deny(); toast(`<div class="toast-ico">🥤</div><div><b>Ingen færdige glas</b><span>Lav lemonade bag boden: venstre klik for at tage en citron og en vandflaske fra kasserne og lægge dem i blenderen, blend, og hæld op i et glas på bakken.</span></div>`, 'teal'); }
    return;
  }
  if (!lemonadeFrontCustomer()) { if (now - (workCd.lemonade || 0) > 900) { workCd.lemonade = now; sfx.deny(); } return; }
  if (now - (workCd.lemonade || 0) < 420) return;
  workCd.lemonade = now;
  completeLemonadeSale(gi, false);
}
// Gennemfør salget af glas nr. gi: kunden får glasset, pengene føres ind (byStaff = Salgsmedarbejderen solgte det)
function completeLemonadeSale(gi, byStaff) {
  const S = GAME.state; const kit = kitState(); const glass = kit.tray[gi]; if (!glass || !glass.full) return 0;
  kit.tray[gi] = null;
  if (typeof W3D !== 'undefined' && W3D.serveLemonadeCustomer) W3D.serveLemonadeCustomer();
  // Pris: normal manuel lemonadepris + bonus fra de bonusvarer, der blev blendet i kanden (gælder alle glas fra omgangen)
  // Råvarerne (citron, vand, bonusser) er allerede bogført som vareforbrug ved blend; her bogføres kun glasset.
  let bonusEarn = 0;
  for (const b of (glass.bonuses || [])) { const it = lemonItem(b); if (it) bonusEarn += it.bonus; }
  const glassIt = lemonItem('i2'); const cogsCost = glassIt ? glassIt.cost : 0.05;
  const val = manualValueFor('lemonade');
  // ⚡ Specialminut: glas med specialkombinationen giver 2× prisen (hele beløbet: grundpris + bonus)
  const spNow = lemonSpecialState(); const doubled = glassHasSpecial(glass.bonuses, spNow);
  const totalRev = doubled ? Math.round((val + bonusEarn) * 2 * 100) / 100 : val + bonusEarn;
  const glassCogs = lemonGlassCogs(glass); // anslået vareforbrug for glasset (råvarer fra omgangen + glas)
  const fee = supplierProfitFee(totalRev - glassCogs); // indkøberens 15 % af avancen – kun hvis der er overskud
  const netPay = Math.round((totalRev - fee) * 100) / 100;
  S.bank += totalRev - fee - cogsCost; S.totalEarned += totalRev;
  addSupplierFee(fee);
  if (!byStaff) S.manualClicks++;
  S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogsCost; S.stats.bonusIncome = (S.stats.bonusIncome || 0) + bonusEarn;
  addTodayRevenue('lemonade', totalRev);
  const st = stockOf('lemonade'); st.items.i2 = Math.max(0, (st.items.i2 || 0) - 1); // glasset er solgt og væk fra lageret
  const hl = GAME.hourLedger.lemonade || (GAME.hourLedger.lemonade = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
  hl.rev += totalRev; hl.cogs = (hl.cogs || 0) + cogsCost; hl.exp += cogsCost + fee; hl.supplier = (hl.supplier || 0) + fee; hl.net += totalRev - fee - cogsCost;
  if (byStaff) {
    // Solgt af Salgsmedarbejderen: pengene og bonussen tæller med, men den permanente +2 %-salgsbonus er forbeholdt dine egne salg
    S.stats.staffSales = (S.stats.staffSales || 0) + 1;
    if (typeof W3D !== 'undefined' && W3D.lemonade) W3D.lemonade.sellerServeT = 0.8;
    floatText('+' + fmtMoney(netPay) + (doubled ? ' ⚡ 2×' : '') + ' · solgt af sælger', 'blue');
    if (fee > 0) floatText('📦 Indkøber −15 %: −' + fmtMoney(fee), 'red', 0);
  } else {
    floatText('+' + fmtMoney(netPay) + (doubled ? ' ⚡ 2×' : ''));
    if (fee > 0) floatText('📦 Indkøber −15 %: −' + fmtMoney(fee), 'red', 0);
    if (doubled) floatText(`⚡ SPECIALMINUT · 2× pris (${specialNames(spNow)})`, 'big', 0);
    if (bonusEarn > 0.005) floatText('⭐ Bonusvarer +' + fmtMoney(doubled ? bonusEarn * 2 : bonusEarn), 'green', 0);
    S.lemonadeSales = (S.lemonadeSales || 0) + 1;
    floatText('🍋 +2 % indkomst · nu +' + fmtPct(bonusPct()) + ' %', 'green', 0);
    if (S.manualClicks >= 1 && (S.lemonadeSales === 1 || S.lemonadeSales % 10 === 0)) {
      toast(`<div class="toast-ico">🍋</div><div><b>Salgsbonus: +${fmtPct(bonusPct())} % indkomst</b><span>${S.lemonadeSales}. lemonade solgt – al din indkomst (salg, automatisk omsætning og manuelt arbejde) er nu ${fmtPlain(incomeBonus(), 2)}× større. Bonussen fortsætter med +2 % for hvert lemonade, du sælger.</span></div>`, 'mint');
    }
  }
  sfx.cash(); HUD.dirty = true;
  kitChanged(true);
  if (checkMilestones()) { if (GAME.phoneOpen) renderPhone(); }
  updateHUD();
  return totalRev;
}

/* ------------------------------ lemonadebodens ansatte (fysisk arbejde) ------------------------------ */
// Salgsmedarbejderen: sælger færdige glas fra bakken til kunderne ved disken (samme pris, som når du selv sælger med E).
// Produktionsmedarbejderen: sætter tomme glas på bakken, lægger 1 citron + 1 vand i en ledig blender, blender og hælder op i glassene.
function updateLemonadeSeller(dt) {
  const a = GAME.staffAI.seller; a.cd = Math.max(0, a.cd - dt); if (a.cd > 0) return;
  const S = GAME.state; if (!S.owned.lemonade) return;
  if (!(S.staff.lemonade && S.staff.lemonade.seller > 0)) return;
  if (!DATA3D.isOpenAt(DATA3D.byId.lemonade, dayInfo(S.totalMinutes).hour)) return;
  const gi = lemonadeFullIdx(); if (gi < 0) return;
  if (!lemonadeFrontCustomer()) return;
  a.cd = 1.15; // sælgeren skal lige nå at række glasset videre
  completeLemonadeSale(gi, true);
}
function updateLemonadeMaker(dt) {
  const a = GAME.staffAI.maker; a.cd = Math.max(0, a.cd - dt); a.hintCd = Math.max(0, (a.hintCd || 0) - dt); a.spHintCd = Math.max(0, (a.spHintCd || 0) - dt); if (a.cd > 0) return;
  const S = GAME.state; if (!S.owned.lemonade) return;
  if (!(S.staff.lemonade && S.staff.lemonade.maker > 0)) return;
  if (!DATA3D.isOpenAt(DATA3D.byId.lemonade, dayInfo(S.totalMinutes).hour)) return;
  const kit = kitState(); const st = stockOf('lemonade');
  // 1) hæld færdig lemonade op i et tomt glas på bakken
  for (let bi = 0; bi < kit.blenders.length; bi++) {
    const b = kit.blenders[bi];
    if (b.state === 'ready' && !b.pour) {
      const gi = kitFirstEmptyGlass(kit);
      if (gi >= 0) { b.pour = { idx: gi }; b.byStaff = true; sfx.pour(1.1); kitChanged(false); save(); a.cd = 0.35; return; }
    }
  }
  // 2) sæt tomme glas klar på bakken, hvis der er ledige pladser (og ingen tomme glas står der)
  const emptyGlass = kitHasEmptyGlass(kit); const freeSlot = kitFirstFreeSlot(kit);
  if (!emptyGlass && freeSlot >= 0 && kitShelfUnits('i2') >= 0.999) { kit.tray[freeSlot] = { full: false, bonuses: [] }; kitChanged(true); a.cd = 0.55; return; }
  // 3) fyld en ledig blender med 1 citron + 1 vand og blend.
  //    I ⚡ specialminuttet kommer specialkombinationens to bonusvarer også i blenderen (hvis de er på lager),
  //    så de 4 glas giver 2× pris – og Salgsmedarbejderen sælger specialglassene først.
  let idleB = -1; for (let bi = 0; bi < kit.blenders.length; bi++) { const b = kit.blenders[bi]; if (b.state === 'idle' && Object.keys(b.items).length === 0) { idleB = bi; break; } }
  if (idleB < 0) return; // begge blendere er i brug
  const hasC = (st.items.i0 || 0) >= 0.999, hasW = (st.items.i1 || 0) >= 0.999;
  const canGlass = emptyGlass || (freeSlot >= 0 && kitShelfUnits('i2') >= 0.999);
  if (hasC && hasW && canGlass) {
    const b = kit.blenders[idleB]; const sp = lemonSpecialState();
    const items = { i0: 1, i1: 1 }; const spAdded = []; let spMissing = '';
    if (sp.active) {
      for (const id of [sp.a, sp.b]) {
        const bit = lemonItem(id); if (!bit) continue;
        if ((st.items[id] || 0) >= 0.999) { items[id] = 1; spAdded.push(bit.name); }
        else spMissing += (spMissing ? ' og ' : '') + bit.name;
      }
    }
    b.items = items;
    if (kitStartBlend(idleB, true)) {
      if (sp.active) {
        const skey = sp.key || ('k' + sp.a + sp.b);
        if (spAdded.length === 2) {
          if (a.specKey !== skey) { a.specKey = skey; floatText('⚡ ' + spAdded[0] + ' + ' + spAdded[1] + ' i blenderen – 2× pris!', 'green', 0); }
        } else if (spMissing && (a.spHintCd || 0) <= 0) {
          a.spHintCd = 15;
          const na = lemonItem(sp.a), nb = lemonItem(sp.b);
          toast(`<div class="toast-ico">⚡</div><div><b>Specialminut: Produktionsmedarbejderen mangler ${htmlEsc(spMissing)}</b><span>For at lave 2×-lemonade skal begge bonusvarer (${htmlEsc(na ? na.name : '')} + ${htmlEsc(nb ? nb.name : '')}) være på lager. Han blander alligevel – bestil bonusvarer i telefonen (P → 📦 Lager → Supplies), så er de klar til næste specialminut.</span></div>`, 'teal', 6000);
        }
      }
      a.cd = 0.3; return;
    }
  }
  // 4) kan maskineriet ikke komme videre? Giv et lille vink om, hvad der mangler (højst hvert 25. sek.)
  let missing = '';
  if (!hasC) missing += ' citroner'; if (!hasW) missing += ' vand';
  if (hasC && hasW && !canGlass) { if (freeSlot < 0) missing += ' en ledig plads på glasbakken (sælg nogle glas eller køb flere pladser i telefonen)'; else missing += ' glas (Plastikkopper)'; }
  if (missing && a.hintCd <= 0) {
    a.hintCd = 25;
    toast(`<div class="toast-ico">🧑‍💼</div><div><b>Produktionsmedarbejderen venter på varer</b><span>Der mangler${missing} på lageret – bestil mere i telefonen (P → 📦 Lager → Supplies), så går arbejdet i gang igen.</span></div>`, 'teal', 6000);
  }
}
function updateLemonadeStaffAI(dt) { if (!(dt > 0)) return; const st = GAME.state.staff; if (!st || !st.lemonade) return; updateLemonadeMaker(dt); updateLemonadeSeller(dt); }

/* ------------------------------ player actions ------------------------ */
function manualValueFor(id) { const def = DATA3D.byId[id]; return Math.max(1, DATA3D.manualValue(def, dayInfo(GAME.state.totalMinutes).hour) * incomeBonus()); }
function manualWork(id) {
  const S = GAME.state; const def = DATA3D.byId[id];
  if (!S.owned[id] || def.noManual) return; // Bilvask tjener penge pr. bil – ikke ved at trykke på en knap
  if (id === 'lemonade') { sellCraftedLemonade(); return; } // fysisk lemonadebod: kun færdige glas kan sælges
  const now = performance.now(); if (now - (workCd[id] || 0) < 420) return;
  const hour = dayInfo(S.totalMinutes).hour;
  if (!DATA3D.isOpenAt(def, hour)) { toast(`<div class="toast-ico">🌙</div><div><b>${def.name} har lukket</b><span>Åbningstid: ${DATA3D.hoursText(def)}</span></div>`, 'red'); sfx.deny(); return; }
  // Udsolgte faste varer stopper det manuelle arbejde
  const missing = missingCritical(id);
  if (missing.length) {
    if (now - (workCd[id] || 0) > 900) {
      const nm = missing.slice(0, 3).map((it) => it.name).join(', ') + (missing.length > 3 ? ' m.fl.' : '');
      const supOn = supplierActive();
      toast(`<div class="toast-ico">📦</div><div><b>${def.name} mangler varer: ${nm}</b><span>${supOn ? 'Indkøberen er på vej med mere lager – prøv igen om lidt.' : 'Udsolgt af de faste varer – aktiviteten er stoppet. Bestil mere i telefonen (P → 📦 Lager → Supplies).'}</span></div>`, 'red');
      sfx.deny();
    }
    return;
  }
  if (id === 'lemonade') {
    if (!W3D.serveLemonadeCustomer()) { if (now - (workCd[id] || 0) > 900) { sfx.deny(); } return; }
  }
  workCd[id] = now;
  const val = manualValueFor(id);
  // Forbrug af varer til den manuelle opgave (ca. 24 aktive minutter) – registreres som vareforbrug. Bonusvarer giver bonus ved salg.
  const st = stockOf(id); let cogsCost = 0, bonusEarn = 0;
  for (const it of def.items) {
    const want = it.use * 0.4; if (want <= 0) continue;
    const q = Math.max(0, st.items[it.id] || 0); const used = Math.min(q, want);
    st.items[it.id] = Math.max(0, q - used); cogsCost += used * it.cost;
    if (it.bonus > 0) bonusEarn += used * it.bonus;
  }
  const totalRev = val + bonusEarn;
  const fee = supplierProfitFee(totalRev - cogsCost); // indkøberens 15 % af avancen (salg minus vareforbrug) – kun hvis overskud
  const netPay = Math.round((totalRev - fee) * 100) / 100;
  S.bank += totalRev - fee - cogsCost; S.totalEarned += totalRev; S.manualClicks++;
  addSupplierFee(fee);
  S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogsCost;
  S.stats.bonusIncome = (S.stats.bonusIncome || 0) + bonusEarn;
  addTodayRevenue(id, totalRev);
  const hl = GAME.hourLedger[id] || (GAME.hourLedger[id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
  hl.rev += totalRev; hl.cogs = (hl.cogs || 0) + cogsCost; hl.exp += cogsCost + fee; hl.supplier = (hl.supplier || 0) + fee; hl.net += totalRev - fee - cogsCost;
  floatText('+' + fmtMoney(netPay), id === 'lemonade' ? '' : 'blue');
  if (fee > 0) floatText('📦 Indkøber −15 %: −' + fmtMoney(fee), 'red', 0);
  if (bonusEarn > 0.005) floatText('⭐ Bonusvarer +' + fmtMoney(bonusEarn), 'green', 0);
  if (id === 'lemonade') {
    // Hvert solgt lemonade hæver indkomsten med 2 % fra og med næste salg
    S.lemonadeSales = (S.lemonadeSales || 0) + 1;
    floatText('🍋 +2 % indkomst · nu +' + fmtPct(bonusPct()) + ' %', 'green', 0);
    if (S.manualClicks >= 1 && (S.lemonadeSales === 1 || S.lemonadeSales % 10 === 0)) {
      toast(`<div class="toast-ico">🍋</div><div><b>Salgsbonus: +${fmtPct(bonusPct())} % indkomst</b><span>${S.lemonadeSales}. lemonade solgt – al din indkomst (salg, automatisk omsætning og manuelt arbejde) er nu ${fmtPlain(incomeBonus(), 2)}× større. Bonussen fortsætter med +2 % for hvert lemonade, du sælger.</span></div>`, 'mint');
    }
  } else if (bonusEarn <= 0.005) floatText(def.manualName + ' ✓', 'green', 0);
  sfx.cash();
  HUD.dirty = true;
  if (W3D.refreshStockVisual) W3D.refreshStockVisual(id);
  if (checkMilestones()) { if (GAME.phoneOpen) renderPhone(); }
  updateHUD();
}
function buyBusiness(id) {
  const S = GAME.state; const def = DATA3D.byId[id]; if (!def) return false;
  if (S.owned[id]) return false;
  if (S.bank + 1e-6 < def.price) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok på kontoen</b><span>Du mangler ${fmtMoney(def.price - S.bank)} til ${def.name}.</span></div>`, 'red'); return false; }
  if (spendBlocked(def.price, true)) return false; // kontoen må ikke komme under skyldig løn
  S.bank -= def.price;
  S.owned[id] = true; if (!S.staff[id]) S.staff[id] = {}; S.roster[id] = def.slots.map(() => null);
  if (!S.todayRevenue) S.todayRevenue = {}; S.todayRevenue[id] = 0;
  stockOf(id);
  W3D.setOwned(id, true);
  if (id === 'carwash' && W3D.setCarwashPremium) W3D.setCarwashPremium(!!S.carwashPremium);
  if (W3D.refreshStockVisual) W3D.refreshStockVisual(id);
  sfx.purchase();
  toast(`<div class="toast-ico">${def.icon}</div><div><b>${def.name} er din!</b><span>Betalt: ${fmtMoney(def.price)}. Kig forbi i telefonen (P) under Personale og Lager.</span></div>`, 'mint');
  floatText('🎉 ' + def.name + ' åbnet!', 'big', 0);
  checkMilestones();
  if (id === UNLOCK_BIZ && !S.unlocked) { S.unlocked = true; setTimeout(() => staffUnlockReveal('carwash'), 900); }
  else checkStaffUnlock();
  if (ownedCount() === BIZ.length && !S.won) {
    S.won = true;
    setTimeout(() => { if (GAME.phoneOpen) closePhone(false); showWinModal(); }, 1300);
  }
  if (GAME.phoneOpen) renderPhone();
  save();
  return true;
}
function save() { const S = GAME.state; S.lastSeen = Date.now(); S.px = player.x; S.pz = player.z; S.yaw = player.yaw; S.pitch = player.pitch; S.muted = sfx.muted; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch (e) {} }
function loadSaved() {
  try {
    const raw = localStorage.getItem(SAVE_KEY); if (!raw) return null;
    const p = JSON.parse(raw); if (!p || typeof p !== 'object') return null;
    const S = freshState();
    const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
    S.bank = num(p.bank, 25); S.totalMinutes = Math.max(0, num(p.totalMinutes, 480)); S.won = !!p.won; S.muted = !!p.muted;
    S.playTime = num(p.playTime, 0); S.manualClicks = num(p.manualClicks, 0); S.totalEarned = num(p.totalEarned, 0);
    S.lemonadeSales = Math.max(0, Math.floor(num(p.lemonadeSales, 0)));
    if (p.owned) for (const b of BIZ) S.owned[b.id] = b.id === 'lemonade' ? true : !!p.owned[b.id];
    S.unlocked = !!p.unlocked || !!S.owned[UNLOCK_BIZ]; // gamle gemninger med unlock bevarer den
    GAME.state = S;
    // ---- medarbejdere: nyt format = fast array pr. plads (null eller {name, effort, hiredAt}); gamle lister/slutninger mappes over på pladserne ----
    for (const def of BIZ) {
      const arr = def.slots.map(() => null);
      const rawRoster = p.roster && p.roster[def.id];
      const isNewRoster = Array.isArray(rawRoster) && rawRoster.some((e) => e && typeof e === 'object' && !('roleId' in e) && !('role' in e) && !('level' in e) && !('task' in e) && !('shift' in e));
      if (isNewRoster) {
        // gamle gemninger fra versionen med Rengøringsmedarbejder på plads 0 havde én plads mere – den første plads (rengøring) springes over
        const offset = rawRoster.length === def.slots.length + 1 ? 1 : 0;
        for (let i = 0; i < def.slots.length; i++) {
          const e = rawRoster[i + offset]; if (!e || typeof e !== 'object') continue;
          arr[i] = { name: String(e.name || 'Medarbejder').slice(0, 24), roleId: def.slots[i].roleId, effort: clamp(num(e.effort, 0.95), 0.6, 1.3), hiredAt: num(e.hiredAt, 0) };
        }
      } else if (Array.isArray(rawRoster) && rawRoster.length) {
        for (const rawE of rawRoster) {
          if (!rawE || typeof rawE !== 'object') continue;
          const rid = rawE.roleId || rawE.role; let idx = -1;
          for (let i = 0; i < def.slots.length; i++) if (def.slots[i].roleId === rid && !arr[i]) { idx = i; break; }
          if (idx < 0) continue;
          arr[idx] = { name: String(rawE.name || 'Medarbejder').slice(0, 24), roleId: rid, effort: clamp(num(rawE.effort, 0.95), 0.6, 1.3), hiredAt: num(rawE.hiredAt, 0) };
        }
      } else if (p.staff && typeof p.staff === 'object') {
        for (const role of def.roles) {
          let n = clamp(Math.floor(num(p.staff[def.id] && p.staff[def.id][role.id], 0)), 0, role.max || 2);
          if (!n) continue;
          for (let i = 0; i < def.slots.length && n > 0; i++) if (def.slots[i].roleId === role.id && !arr[i]) { arr[i] = { name: pickEmpName(def.id), effort: Math.round((0.86 + Math.random() * 0.2) * 100) / 100, hiredAt: 0 }; n--; }
        }
      }
      S.roster[def.id] = arr;
    }
    // ---- lager: kun beholdninger med samme varelayout (3 faste + 6 bonusvarer) gendannes – ellers nulstilles varerne til standard, mens lager-niveauet beholdes ----
    let maxOrder = 0;
    if (p.stock && typeof p.stock === 'object') {
      for (const def of BIZ) {
        const ps = p.stock[def.id]; if (!ps || typeof ps !== 'object') continue;
        const st = S.stock[def.id];
        if (ps.level != null) st.level = clamp(Math.floor(num(ps.level, 0)), 0, def.stockUpgradeMax);
        const psItems = ps.items && typeof ps.items === 'object' ? ps.items : {};
        const psKeys = Object.keys(psItems);
        const sameLayout = psKeys.length === def.items.length && def.items.every((it) => typeof psItems[it.id] === 'number') && psKeys.every((k) => def.items.some((it) => it.id === k));
        if (!sameLayout) continue;
        for (const it of def.items) st.items[it.id] = Math.max(0, num(psItems[it.id], it.start));
        if (Array.isArray(ps.orders)) for (const o of ps.orders) {
          if (!o || !def.items.some((i) => i.id === o.itemId)) continue;
          const id = String(o.id || 'o0'); const m = /^o(\d+)$/.exec(id); if (m) maxOrder = Math.max(maxOrder, Number(m[1]));
          st.orders.push({ id, itemId: o.itemId, qty: Math.max(1, Math.floor(num(o.qty, 1))), cost: Math.max(0, num(o.cost, 0)), placedAt: num(o.placedAt, S.totalMinutes), eta: num(o.eta, S.totalMinutes + 10), status: 'pending' });
        }
        if (Array.isArray(ps.history)) st.history = ps.history.filter((h) => h && typeof h === 'object').slice(0, 18).map((h) => ({ id: String(h.id || ''), itemId: h.itemId, name: String(h.name || ''), qty: num(h.qty, 0), cost: num(h.cost, 0), placedAt: num(h.placedAt, 0), deliveredAt: num(h.deliveredAt, 0) }));
      }
    }
    if (p.todayRevenue && typeof p.todayRevenue === 'object') {
      for (const def of BIZ) S.todayRevenue[def.id] = Math.max(0, num(p.todayRevenue[def.id], 0));
    }
    // ---- indkøber (supplier): ansat eller ej + dagens tal ----
    S.supplier = (p.supplier && typeof p.supplier === 'object' && p.supplier.name) ? { name: String(p.supplier.name).slice(0, 24), hiredAt: Math.max(0, num(p.supplier.hiredAt, 0)) } : null;
    S.carwashPremium = !!p.carwashPremium;
    S.todaySupplierFees = Math.max(0, num(p.todaySupplierFees, 0));
    S.todaySupplierSpend = Math.max(0, num(p.todaySupplierSpend, 0));
    S.todaySupplierOrders = Math.max(0, Math.floor(num(p.todaySupplierOrders, 0)));
    // ---- fysisk lemonadebod: kasser, blender og glas ----
    if (p.kit && typeof p.kit === 'object') {
      const k = S.kit; const validIds = new Set(DATA3D.byId.lemonade.items.map((it) => it.id));
      if (Array.isArray(p.kit.crates)) for (const c of p.kit.crates) {
        if (!c || !validIds.has(c.itemId)) continue; const units = Math.max(0, num(c.units, 0)); if (units < 0.5) continue;
        k.crates.push({ id: String(c.id || ('k' + (k.seq++))), itemId: c.itemId, units, x: num(c.x, 0), y: num(c.y, 0.12), z: num(c.z, 0), rotY: num(c.rotY, 0), open: !!c.open, placed: !!c.placed });
      }
      // blendere: nyt format er en liste (1–2), gammelt format var én blender (+ pour på toppen)
      const rawBl = Array.isArray(p.kit.blenders) ? p.kit.blenders : ((p.kit.blender && typeof p.kit.blender === 'object') ? [p.kit.blender] : []);
      k.blenders = [];
      const nBl = Math.max(1, Math.min(KIT_BLENDER_MAX, rawBl.length));
      for (let bi = 0; bi < nBl; bi++) {
        const rb = rawBl[bi] && typeof rawBl[bi] === 'object' ? rawBl[bi] : {}; const nb = kitBlenderDef();
        for (const id in (rb.items || {})) { const n = Math.round(num(rb.items[id], 0)); if (validIds.has(id) && n > 0) nb.items[id] = Math.min(2, n); }
        const bst = rb.state; nb.state = (bst === 'ready' || bst === 'blending') ? 'ready' : 'idle'; // gemt midt i et blend → gør klar
        nb.portions = nb.state === 'idle' ? 0 : (rb.portions == null ? KIT_PORTIONS : Math.max(1, Math.min(KIT_PORTIONS, Math.round(num(rb.portions, KIT_PORTIONS)))));
        k.blenders.push(nb); // et afbrudt hæld (rb.pour) gemmes som "klar til at hælde op"
      }
      if (!k.blenders.length) k.blenders.push(kitBlenderDef());
      k.traySlots = Math.max(KIT_TRAY_START, Math.min(KIT_TRAY_SLOTS, Math.round(num(p.kit.traySlots, KIT_TRAY_START))));
      if (Array.isArray(p.kit.tray)) for (let i = 0; i < k.traySlots; i++) { const g = p.kit.tray[i]; if (!g) continue; k.tray[i] = { full: !!g.full, bonuses: Array.isArray(g.bonuses) ? g.bonuses.filter((b) => validIds.has(b)) : [] }; }
      k.seq = Math.max(k.seq, Math.floor(num(p.kit.seq, 1)));
      // en båret kasse/genstand gemmes ikke midt i et greb: en kasse, der aldrig blev sat ned, lægges tilbage på hylden
      const ph = p.kit.held; if (ph && ph.kind === 'crate') k.crates = k.crates.filter((c) => !(c.id === ph.id && !c.placed));
      k.held = null;
      // hvilke kasser på hylden der var åbnet med højre klik
      if (p.kit.openShelf && typeof p.kit.openShelf === 'object') for (const id in p.kit.openShelf) if (validIds.has(id) && p.kit.openShelf[id]) k.openShelf[id] = true;
    }
    // ---- specialminut: næste planlagte tidspunkt og nr. (tidspunkt i rigtig tid) ----
    if (p.special && typeof p.special === 'object' && num(p.special.nextAt, 0) > 0) S.special = { nextAt: num(p.special.nextAt, 0), k: Math.max(0, Math.floor(num(p.special.k, 0))) };
    if (p.stats && typeof p.stats === 'object') {
      S.stats.invPurchases = num(p.stats.invPurchases, 0); S.stats.cogsTotal = num(p.stats.cogsTotal, 0);
      S.stats.ordersPlaced = num(p.stats.ordersPlaced, 0); S.stats.wagesPaid = num(p.stats.wagesPaid, 0); S.stats.bonusIncome = num(p.stats.bonusIncome, 0);
      S.stats.supplierFees = num(p.stats.supplierFees, 0); S.stats.supplierSpend = num(p.stats.supplierSpend, 0); S.stats.supplierOrders = num(p.stats.supplierOrders, 0);
      S.stats.carwashRepairs = num(p.stats.carwashRepairs, 0); S.stats.staffRepairs = num(p.stats.staffRepairs, 0); S.stats.repairIncome = num(p.stats.repairIncome, 0);
      S.stats.playerRepairTasks = num(p.stats.playerRepairTasks, 0); S.stats.staffRepairTasks = num(p.stats.staffRepairTasks, 0);
    }
    GAME.orderSeq = Math.max(1, maxOrder + 1);
    if (p.milestones) for (const m of DATA3D.MILESTONES) if (p.milestones[m.id]) S.milestones[m.id] = true;
    S.px = num(p.px, SPAWN.x); S.pz = num(p.pz, SPAWN.z); S.yaw = num(p.yaw, SPAWN.yaw); S.pitch = num(p.pitch, SPAWN.pitch);
    syncHiredCounts();
    // Enhver gemning, der kan læses, kan fortsættes – også gamle gemninger uden "started"-feltet
    return { state: S, lastSeen: num(p.lastSeen, Date.now()), started: p.started !== false };
  } catch (e) {
    // Kunne gemningen ikke læses, gemmes en sikkerhedskopi, før den evt. overskrives
    try { const raw = localStorage.getItem(SAVE_KEY); if (raw && !localStorage.getItem(SAVE_KEY + '-backup')) localStorage.setItem(SAVE_KEY + '-backup', raw); } catch (e2) {}
    return null;
  }
}
function resetGame() {
  GAME.state = freshState(); sfx.muted = false; if (sfx.master) sfx.master.gain.value = 0.55;
  GAME.orderSeq = 1; GAME.staffBiz = null; GAME.stockBiz = null; GAME.stockTab = 'supplies'; GAME.stockStatus = {};
  GAME.specialKey = null; GAME.specialActive = undefined; GAME.specialPreviewKey = null; hideSpecialBanner();
  GAME.staffAI = { maker: { cd: 0, hintCd: 0, spHintCd: 0, specKey: null }, seller: { cd: 0 } };
  GAME.supplierAcc = 0; GAME.supplierWarnAt = 0; GAME.supplierBlockedUntil = 0;
  GAME.repair = freshRepairState();
  for (const b of BIZ) W3D.setOwned(b.id, false);
  if (W3D.setCarwashPremium) W3D.setCarwashPremium(false);
  for (const b of W3D.buildingList) { b.empSig = ''; for (const e of b.empNpcs) b.interior.remove(e.p.group); b.empNpcs = []; for (const c of b.custNpcs) b.interior.remove(c.p.group); b.custNpcs = []; if (b.doorOpen) toggleDoor(b); }
  if (W3D.initLemonade) W3D.initLemonade(); // rydder kunder, ansatte-NPC'er og den fysiske bod (kasser/blender/glas)
  if (W3D.clearDeliveries) W3D.clearDeliveries();
  if (W3D.resetCarwash) W3D.resetCarwash();
  refreshAllStockVisuals();
  player.x = SPAWN.x; player.z = SPAWN.z; player.y = GROUND; player.yaw = SPAWN.yaw; player.pitch = SPAWN.pitch; vy = 0; onGround = true;
  GAME.hourLedger = {}; GAME.lastHour = null; GAME.weatherBlock = null; W3D.setWeather('clear');
  GAME.awayInfo = null;
  beginNewGame(true);
}
function refreshAllStockVisuals() {
  if (typeof W3D === 'undefined' || !W3D.refreshStockVisual) return;
  for (const def of BIZ) if (GAME.state.owned[def.id]) W3D.refreshStockVisual(def.id);
  if (W3D.refreshKit) W3D.refreshKit();
}

/* ------------------------------ phone UI ------------------------------ */
function openPhone() {
  if (!GAME.started || GAME.modalOpen) return;
  GAME.phoneOpen = true; $('phoneOverlay').classList.add('open'); if (document.pointerLockElement) document.exitPointerLock();
  keys = {}; vel.x = 0; vel.z = 0; sfx.init(); sfx.ui(); renderPhone(); updatePointerHint();
}
function closePhone(relock) {
  GAME.phoneOpen = false; $('phoneOverlay').classList.remove('open'); updatePointerHint();
  if (relock !== false) lockPointer();
}
function togglePhone() { if (GAME.phoneOpen) closePhone(); else openPhone(); }
function htmlEsc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function fmtQty(v) { v = Math.max(0, Number(v) || 0); return v >= 100 ? NF0.format(Math.round(v)) : trimDec(v.toLocaleString('da-DK', { maximumFractionDigits: 1 })); }
function stockStatusCounts(def) {
  const st = stockOf(def.id); let red = 0, yellow = 0;
  for (const it of (def.requiredItems || [])) { const s = itemStatusOf(it, st.items[it.id] || 0); if (s === 'out' || s === 'red') red++; else if (s === 'yellow') yellow++; }
  return { red, yellow };
}
function staffChosenBiz() {
  const S = GAME.state; const owned = BIZ.filter((d) => S.owned[d.id]);
  if (!GAME.staffBiz || !S.owned[GAME.staffBiz]) GAME.staffBiz = (owned.find((d) => d.id === 'carwash') || owned[0] || BIZ[0]).id;
  return GAME.staffBiz;
}
function stockChosenBiz() {
  const S = GAME.state; const owned = BIZ.filter((d) => S.owned[d.id]);
  if (!GAME.stockBiz || !S.owned[GAME.stockBiz]) GAME.stockBiz = (owned.find((d) => d.id === 'carwash') || owned[0] || BIZ[0]).id;
  return GAME.stockBiz;
}
function bizChipsHTML(attr, activeId, warnFn) {
  return '<div class="chip-row">' + BIZ.filter((d) => GAME.state.owned[d.id]).map((d) => {
    const w = warnFn ? (warnFn(d) || '') : '';
    return `<button type="button" class="chip ${d.id === activeId ? 'active' : ''}" ${attr}="${d.id}">${d.icon} ${htmlEsc(d.short)}${w}</button>`;
  }).join('') + '</div>';
}
function renderPhone() {
  const S = GAME.state; if (!GAME.phoneOpen) return;
  const di = dayInfo(S.totalMinutes);
  $('phoneClock').textContent = 'Dag ' + di.day + ' · ' + fmtHM(di.hour, di.minute);
  $('phoneBank').textContent = fmtMoney(S.bank);
  document.querySelectorAll('.phone-apps button').forEach((b) => { b.classList.toggle('active', b.dataset.app === GAME.app); if (b.dataset.app === 'staff') b.classList.toggle('locked', !S.unlocked); });
  const body = $('phoneBody'); const prevScroll = body.scrollTop;
  if (GAME.app === 'biz') body.innerHTML = phoneBizHTML();
  else if (GAME.app === 'staff') body.innerHTML = phoneStaffHTML();
  else if (GAME.app === 'stock') body.innerHTML = phoneStockHTML();
  else body.innerHTML = phoneOverviewHTML();
  body.scrollTop = prevScroll;
}
/* ---- 🏢 Virksomheder (enkel liste) ---- */
function phoneBizHTML() {
  const S = GAME.state, hour = dayInfo(S.totalMinutes).hour, next = nextMilestone();
  let html = `<div class="ph-card ph-slim"><h3>🏢 Virksomheder</h3><p>Køb med ét klik – eller gå hen til bygningen og tryk <b>E</b> ved døren. Personale låses op, når du har fået <b>${fmtMoney(STAFF_UNLOCK_MONEY)}</b>.</p></div><div class="ph-list">`;
  for (const def of BIZ) {
    if (S.owned[def.id]) {
      const on = DATA3D.isOpenAt(def, hour); const cap = capacityOf(def.id); const emp = filledCount(def.id);
      let avg = 0; for (let h = 0; h < 24; h++) avg += ratesFor(def.id, h).net; avg /= 24;
      const sc = stockStatusCounts(def);
      const statusTxt = on ? (cap > 0.001 ? `Åben · ${emp} ansat` : 'Åben · ingen ansatte') : 'Lukket nu';
      const stBadge = sc.red ? `<span class="pill red">📦 ${sc.red} mangler</span>` : sc.yellow ? `<span class="pill yellow">📦 ${sc.yellow} lave</span>` : `<span class="pill green">📦 OK</span>`;
      const extra = def.id === 'lemonade' ? ` · 🍋 +${fmtPct(bonusPct())} %` : def.id === 'carwash' ? ` · 🚗 ${fmtMoney(carwashCarPay())}/bil · 🔧 ${fmtMoney(repairPay())}/fiks${S.carwashPremium ? ' · ✨ Premium (×2)' : ''}` : '';
      html += `<div class="biz-row owned">
        <span class="bi-ico" style="background:${def.color}22;border-color:${def.color}66">${def.icon}</span>
        <div class="bi-main"><b>${def.name}</b><small><span class="dot ${on ? 'dot-open' : 'dot-closed'}"></span>${statusTxt} · ${DATA3D.hoursText(def)} ${stBadge}</small><small>${def.id === 'lemonade' ? '<b style="color:#8ff0b5">sælges som glas</b> – prisen pr. glas følger efterspørgslen' : `<b style="color:${avg >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(avg)}/time</b> i snit`}${extra}${next && next.goal.biz === def.id ? ' · 🎯 næste mål' : ''}</small></div>
        <div class="bi-side"><b style="color:#8ff0b5">EJET</b></div>
      </div>`;
      continue;
    }
    const priceTxt = fmtMoney(def.price);
    const can = S.bank + 1e-6 >= def.price;
    html += `<div class="biz-row">
      <span class="bi-ico" style="background:${def.color}18;border-color:${def.color}55;filter:grayscale(0.4)">${def.icon}</span>
      <div class="bi-main"><b>${def.name}</b><small>🕒 ${DATA3D.hoursText(def)}</small><small><b style="color:#ffcf5c;font-size:12px">${priceTxt}</b></small></div>
      <div class="bi-side"><button class="btn btn-buy" type="button" data-buy="${def.id}" ${can ? '' : 'disabled'}>💳 Køb</button></div>
    </div>`;
  }
  html += `</div><div class="staff-total"><span>Portefølje: ${ownedCount()} / ${BIZ.length}</span><span>Konto: ${fmtMoney(S.bank)}</span></div>`;
  return html;
}
/* ---- 🏗️ Lageropgradering ---- */
function upgradeStock(bizId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return;
  const st = stockOf(bizId); const level = st.level || 0;
  const cost = DATA3D.stockUpgradeCost(def, level);
  if (cost == null) { sfx.deny(); return; }
  if (S.bank + 1e-6 < cost) { sfx.deny(); toast(`<div class="toast-ico">🏗️</div><div><b>Ikke nok penge til lageropgradering</b><span>Det koster ${fmtMoney(cost)} – du mangler ${fmtMoney(cost - S.bank)}.</span></div>`, 'red'); return; }
  if (spendBlocked(cost, true)) return;
  S.bank -= cost; S.stats.invPurchases = (S.stats.invPurchases || 0) + cost;
  st.level = level + 1; sfx.purchase();
  toast(`<div class="toast-ico">🏗️</div><div><b>${def.name}: lageret er nu niveau ${st.level} / ${def.stockUpgradeMax}</b><span>Ny kapacitet: ${NF0.format(stockCapacityOf(bizId))} enheder (+25 %).</span></div>`, 'mint');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
}
/* ---- 👥 Personale: indkøber (supplier) + nummererede faste pladser, Ansæt / Fyr ---- */
function supplierPhoneHTML() {
  const S = GAME.state; const sup = S.supplier;
  if (sup) {
    const spend = Math.max(0, S.todaySupplierSpend || 0), ords = S.todaySupplierOrders || 0;
    return `<div class="staff-biz supplier-card"><div class="staff-biz-head">
      <span class="sb-ico">📦</span>
      <div><h4>Indkøber (supplier) · ${htmlEsc(sup.name)}</h4><small>Ansat · køber automatisk de 3 faste varer ind i alle dine virksomheder · <b>betaler selv varerne</b> – ingen gebyr</small></div>
    </div>
    <div class="pay-line"><span>🚚 Indkøb i dag: <b>${fmtMoney(spend)}</b></span><span class="pay-note">${ords} bestilling${ords === 1 ? '' : 'er'} lagt automatisk · <b>betalt af indkøberen selv</b> – koster dig $0 · ingen timeløn</span></div>
    <div class="slot-list"><div class="slot-row filled"><span class="slot-num">📦</span><div class="slot-main"><b>Indkøber</b><small>${htmlEsc(sup.name)} · <em class="rr-status work">På arbejde</em> · køber kun de 3 faste varer (ikke bonusvarer)</small></div><button type="button" class="mini-btn danger" data-supplier="fire">Fyr</button></div></div>
  </div>`;
  }
  const canPay = S.bank + 1e-6 >= SUPPLIER_PRICE;
  return `<div class="staff-biz supplier-card"><div class="staff-biz-head">
      <span class="sb-ico">📦</span>
      <div><h4>Indkøber (supplier)</h4><small>Én fast hjælper til alle dine virksomheder · koster ${fmtMoney(SUPPLIER_PRICE)} at ansætte</small></div>
    </div>
    <div class="pay-line"><span>📦 Køber automatisk de 3 faste varer ind, når lageret er ved at løbe tør</span><span class="pay-note">i alle dine virksomheder – bonusvarer køber han ikke</span></div>
    <div class="slot-list"><div class="slot-row"><span class="slot-num">📦</span><div class="slot-main"><b>Indkøber</b><small>Køber de 3 faste varer for <b>sine egne penge</b> – ingen gebyr, ingen timeløn. Du betaler kun de ${fmtMoney(SUPPLIER_PRICE)} at ansætte ham</small></div><button type="button" class="btn btn-buy hire-btn" data-supplier="hire" ${canPay ? '' : 'disabled'}>Ansæt · ${fmtMoney(SUPPLIER_PRICE)}</button></div></div>
  </div>`;
}
function phoneStaffHTML() {
  const S = GAME.state, hour = dayInfo(S.totalMinutes).hour;
  if (!S.unlocked) {
    const have = Math.min(STAFF_UNLOCK_MONEY, staffProgressMoney()); const pct = Math.min(100, have / STAFF_UNLOCK_MONEY * 100);
    return `<div class="lock-box"><div class="lk">🔒</div><b>Medarbejdersystemet er låst</b><span>Du låser Personale op til <b>alle</b> dine virksomheder, når du har fået <b>${fmtMoney(STAFF_UNLOCK_MONEY)}</b> – du har <b>${fmtMoney(have)}</b> indtil videre.</span><div class="sr-bar big" style="width:100%;max-width:320px"><i style="width:${pct.toFixed(1)}%"></i></div><span class="tiny-note">Tjen penge i lemonadeboden: lav lemonade bag boden og sælg glassene med E – eller køb Bilvask og få biler til at vaske sig selv.</span></div>`;
  }
  const bizId = staffChosenBiz(); const def = DATA3D.byId[bizId]; const arr = rosterOf(bizId);
  const openNow = DATA3D.isOpenAt(def, hour); const owedBiz = owedWagesBiz(bizId); const todayRev = todayRevenueOf(bizId); const nEmp = filledCount(bizId);
  const owedAll = owedWagesNow();
  let html = `<div class="ph-card ph-slim"><h3>👥 Personale</h3><p>Faste pladser i rækkefølge: nr. 1 koster <b>$500</b>, nr. 2 <b>$1.000</b>, nr. 3 <b>$1.500</b> … Fastarbejde – kun Ansæt / Fyr.</p>${bizChipsHTML('data-sbiz', bizId, () => '')}</div>`;
  html += supplierPhoneHTML();
  html += `<div class="staff-biz"><div class="staff-biz-head">
      <span class="sb-ico">${def.icon}</span>
      <div><h4>${def.name}</h4><small>${nEmp} ansat${nEmp === 1 ? '' : 'e'} · ${openNow ? 'åbent nu' : 'lukket nu'} · dagens indtjening ${fmtMoney(todayRev)}</small></div>
    </div>
    <div class="pay-line"><span>💼 Skyldig løn i dag: <b>${fmtMoney(owedBiz)}</b></span><span class="pay-note">2 % af dagens indtjening i alt (ikke pr. ansat) · udbetales ved midnat</span></div>
    <div class="slot-list">`;
  for (let i = 0; i < def.slots.length; i++) {
    const info = slotInfo(bizId, i); const emp = arr[i]; const role = info.role; const price = info.price;
    if (emp) {
      html += `<div class="slot-row filled"><span class="slot-num">${i + 1}</span><div class="slot-main"><b>${role.name}</b><small>${htmlEsc(emp.name)} · <em class="rr-status ${openNow ? 'work' : 'off'}">${openNow ? 'På arbejde' : 'Fri (lukket)'}</em></small></div><button type="button" class="mini-btn danger" data-fire="${bizId}|${i}">Fyr</button></div>`;
    } else {
      const canPay = S.bank + 1e-6 >= price;
      html += `<div class="slot-row"><span class="slot-num">${i + 1}</span><div class="slot-main"><b>${role.name}</b><small>Ledig plads</small></div><button type="button" class="btn btn-buy hire-btn" data-hire="${bizId}|${i}" ${canPay ? '' : 'disabled'}>Ansæt · ${fmtMoney(price)}</button></div>`;
    }
  }
  html += `</div></div>`;
  if (bizId === 'carwash') html += carwashPremiumHTML();
  if (owedAll > 0) html += `<div class="ph-card ph-slim"><p style="margin:0">💼 Du skylder i alt <b>${fmtMoney(owedAll)}</b> i løn i dag. Pengene reserveres og udbetales automatisk ved midnat – du kan ikke bruge penge under dette beløb.</p></div>`;
  return html;
}
/* ---- 📦 Lager: to underfaner – Supplies og Lageropgraderinger ---- */
function stockItemRowHTML(bizId, def, st, it, required) {
  const q = Math.max(0, st.items[it.id] || 0); const pq = pendingQty(bizId, it.id); const status = itemStatusOf(it, q);
  const label = required ? { green: 'God beholdning', yellow: 'Lavt lager', red: 'Næsten tom', out: 'Udsolgt' }[status] : (q > 0.0001 ? 'På lager' : 'Ikke købt');
  const ref = Math.max(1, it.start > 0 ? it.start * 1.3 : (it.reorder || 5) * 2.5);
  const fillPct = Math.min(100, Math.round(q / ref * 100));
  const defQty = 1; // standard-antalt i Bestil-feltet for alle varer i alle virksomheder (før 25) – skriv selv et større tal for at købe flere
  const costDef = Math.round(it.cost * defQty * 100) / 100;
  const usage = def.perCar ? `${fmtQty(it.perCarQty)} pr. bil` : `${fmtQty(it.use)}/time`;
  const bonusMult = bizId === 'carwash' ? carwashMult() : 1; // Premium-opgradering fordobler bilvaskens bonusvarer
  const badge = it.bonus > 0 ? `<em class="bonus-badge" title="Fast bonus hver gang varen bliver solgt">+${fmtMoney(it.bonus * bonusMult)} ${def.perCar ? 'pr. bil' : 'pr. stk.'}${bonusMult > 1 ? ' ✨×2' : ''}</em>` : '';
  const badge2 = (bizId === 'carwash' && it.name === 'Polermiddel') ? `<em class="bonus-badge soft">+20 %</em>`
    : ((bizId === 'lemonade' && it.crateUnits) ? `<em class="bonus-badge soft">📦 ${it.crateUnits} pr. kasse</em>` : '');
  const spRow = bizId === 'lemonade' ? lemonSpecialState() : null;
  const spA = spRow ? (spRow.active ? spRow.a : (spRow.preview ? spRow.nextA : null)) : null; const spB = spRow ? (spRow.active ? spRow.b : (spRow.preview ? spRow.nextB : null)) : null;
  const badge3 = (spA && (it.id === spA || it.id === spB)) ? '<em class="bonus-badge special">⚡ SPECIAL 2×</em>' : '';
  return `<div class="sup-row st-${status} ${required ? '' : 'bonus'}">
    <div class="sup-head"><span class="stock-dot"></span><b>${htmlEsc(it.name)}</b>${badge}${badge2}${badge3}<span class="sup-status">${label}</span></div>
    <div class="sr-bar"><i style="width:${fillPct}%"></i></div>
    <div class="sup-meta"><span>Beholdning <b>${fmtQty(q)}</b>${pq > 0 ? ` <em>(+${fmtQty(pq)} på vej)</em>` : ''}</span><span>Pris <b>${fmtMoney(it.cost)}</b></span><span>Forbrug <b>${usage}</b></span>${required ? `<span>Bestil ved <b>${fmtQty(it.reorder)}</b></span>` : ''}</div>
    <div class="sup-order">
      <input type="number" min="1" max="999" step="1" value="${defQty}" data-qty="${bizId}|${it.id}" aria-label="Antal ${htmlEsc(it.name)}">
      <button type="button" class="btn btn-buy order-btn" data-order2="${bizId}|${it.id}">Bestil</button>
      <span class="order-cost" data-cost="${it.cost}">= ${fmtMoney(costDef)}</span>
    </div>
  </div>`;
}
/* ---- ✨ Bilvask: Premium-opgradering (kræver alle 6 medarbejdere ansat) ---- */
function carwashPremiumHTML() {
  const S = GAME.state; const def = DATA3D.byId.carwash; if (!S.owned.carwash) return '';
  const total = def.slots.length; const hired = filledCount('carwash'); const unlocked = carwashPremiumUnlocked();
  const baseCar = def.perCar.revenue; const baseRep = REPAIR_PAY;
  const carNow = Math.round(baseCar * incomeBonus() * 100) / 100, car2 = Math.round(baseCar * incomeBonus() * 2 * 100) / 100;
  const repNow = Math.round(baseRep * incomeBonus() * 100) / 100, rep2 = Math.round(baseRep * incomeBonus() * 2 * 100) / 100;
  if (S.carwashPremium) {
    return `<div class="staff-biz premium-card"><div class="staff-biz-head"><span class="sb-ico">✨</span><div><h4>Premium-opgradering · AKTIV</h4><small>Luksuriøs vaskehal med guld, neon, rød løber og lysekrone · <b>alle beløb i Bilvask er ×2</b> (biler, bonusvarer og reparationer)</small></div></div>
      <div class="upg-done">✨ Aktiv: bilvask ${fmtMoney(carwashCarPay())}/bil (før ${fmtMoney(carNow)}) · reparation ${fmtMoney(repairPay())}/fiks (før ${fmtMoney(repNow)}) · bonusvarer ×2</div></div>`;
  }
  const canPay = S.bank + 1e-6 >= CARWASH_PREMIUM_COST;
  return `<div class="staff-biz premium-card"><div class="staff-biz-head"><span class="sb-ico">✨</span><div><h4>Premium-opgradering af Bilvask</h4><small>Lås op, når alle ${total} medarbejdere er ansat (${hired}/${total})</small></div></div>
    <p class="tiny-note">Gør hele Bilvask mere premium at se på – guld, neon, rød løber, lysekrone, VIP-hjørne og nyt <b>PREMIUM CAR WASH</b>-skilt udenpå. Og <b>fordobler alle beløb</b> i Bilvask: biler ${fmtMoney(carNow)} → <b>${fmtMoney(car2)}</b> pr. bil, reparationer ${fmtMoney(repNow)} → <b>${fmtMoney(rep2)}</b> pr. fiks og alle bonusvarer ×2.</p>
    ${unlocked ? `<div class="upg-next"><span>Alle medarbejdere er ansat – klar til opgradering!</span><button type="button" class="btn btn-gold upg-btn" data-premium="carwash" ${canPay ? '' : 'disabled'}>✨ Køb Premium-opgradering · ${fmtMoney(CARWASH_PREMIUM_COST)}</button></div>` : `<div class="upg-done">🔒 Ansæt alle medarbejdere i Bilvask først (${hired}/${total} ansat)</div>`}
  </div>`;
}
function stockUpgradesHTML(bizId, def, st) {
  const level = st.level || 0; const cap = stockCapacityOf(bizId); const usedQty = stockTotalQty(bizId);
  const upCost = DATA3D.stockUpgradeCost(def, level); const nextCap = upCost == null ? null : DATA3D.stockCapacity(def, level + 1);
  const canPay = upCost != null && GAME.state.bank + 1e-6 >= upCost;
  return (bizId === 'lemonade' ? lemonadeUpgradesHTML() : '') + (bizId === 'carwash' ? carwashPremiumHTML() : '') + `<div class="staff-biz"><div class="staff-biz-head"><span class="sb-ico">🏗️</span><div><h4>${def.name} · Lageropgradering</h4><small>Niveau ${level} af ${def.stockUpgradeMax} · Kapacitet ${NF0.format(cap)} enheder (${NF0.format(Math.round(usedQty))} brugt)</small></div></div>
    <div class="sr-bar big"><i style="width:${Math.min(100, usedQty / cap * 100).toFixed(1)}%"></i></div>
    <p class="tiny-note">Hvert niveau giver <b>+25 % lagerplads</b>, så du kan opbevare flere varer. Prisen stiger for hvert niveau.</p>
    ${upCost == null ? '<div class="upg-done">✅ Maksimalt lager-niveau nået!</div>' : `<div class="upg-next"><span>Næste niveau: <b>${NF0.format(nextCap)} enheder</b></span><button type="button" class="btn btn-gold upg-btn" data-upgrade="${bizId}" ${canPay ? '' : 'disabled'}>🏗️ Opgrader lager (+25 %) · ${fmtMoney(upCost)}</button></div>`}
  </div>`;
}
function phoneStockHTML() {
  const S = GAME.state;
  const bizId = stockChosenBiz(); const def = DATA3D.byId[bizId]; const st = stockOf(bizId);
  const tab = GAME.stockTab || 'supplies';
  let html = `<div class="ph-card ph-slim"><h3>📦 Lager</h3>${bizChipsHTML('data-sbiz-stock', bizId, (d) => { const c = stockStatusCounts(d); return c.red ? ' 🔴' + c.red : (c.yellow ? ' 🟡' + c.yellow : ''); })}<div class="sub-tabs"><button type="button" class="sub-tab ${tab === 'supplies' ? 'active' : ''}" data-stocktab="supplies">📦 Supplies</button><button type="button" class="sub-tab ${tab === 'upgrades' ? 'active' : ''}" data-stocktab="upgrades">🏗️ Lageropgraderinger</button></div></div>`;
  if (tab === 'upgrades') return html + stockUpgradesHTML(bizId, def, st);
  const cap = stockCapacityOf(bizId); const usedQty = stockTotalQty(bizId); const free = stockFree(bizId);
  if (def.perCar) html += `<div class="ph-card cw-info"><p style="margin:0">🚗 <b>Bilvask:</b> hver bil giver <b>${fmtMoney(carwashCarPay())}</b>, når den er vasket. De 3 faste varer bruges pr. bil – og bonusvarer (valgfrie) sælges også pr. bil og giver deres bonus med det samme${S.carwashPremium ? ' (alle beløb er <b>fordoblet</b> af Premium-opgraderingen ✨)' : ' – med <b>✨ Premium-opgraderingen</b> fordobles både biler, bonusvarer og reparationer'}. <b>🔧 Værksted:</b> Gå hen til reparationsstationen (den blå lift med bilen og den orange ring foran motoren) og reparer biler for <b>${fmtMoney(repairPay())} pr. fiks</b> – tryk <b>E</b> for hver opgave (olie, dæk, batteri, bremser, tændrør, køler m.m.). En ansat <b>Mekaniker</b> klarer reparationerne automatisk – også når du er væk eller sover.</p></div>`;
  if (bizId === 'lemonade') html += `<div class="ph-card cw-info"><p style="margin:0">🍋 <b>Lemonadebod:</b> <b>hylden bag boden er dit lager</b> – 10 citroner, 6 vand og 8 glas pr. kasse (bonusvarer: 8 pr. kasse). Leveringsfyren sætter nye kasser direkte på hylden. Lav selv lemonaden bag boden: <b>højre klik</b> på en kasse på hylden åbner den direkte på hylden (venstre klik tager en vare ud), eller tag hele kassen med venstre klik. Læg 1 citron + 1 vand (+ bonusser) i en blender, blend → <b>4 portioner</b> lemonade, hæld op i glassene på bakken og sælg glasset med <b>E</b> til kunden. Bonusvarer i kanden gælder alle 4 glas. Under <b>🏗️ Lageropgraderinger</b> kan du købe flere glaspladser (${fmtMoney(KIT_TRAY_COST)} pr. stk.) og en ekstra blender (${fmtMoney(KIT_BLENDER_COST)}). <b>Ansatte:</b> Produktionsmedarbejderen sætter glas klar, blander 1 citron + 1 vand og hælder op i glassene, og Salgsmedarbejderen sælger de færdige glas til kunderne (samme pris, som når du selv sælger med E – men din +2 %-salgsbonus er kun for dine egne salg). I <b>⚡ specialminuttet</b> blander Produktionsmedarbejderen automatisk specialkombinationens <b>to bonusvarer</b> i blenderen (hvis de er på lager), så glassene giver 2× pris – og Salgsmedarbejderen sælger specialglassene først. Mangler en bonusvare, siger han til.</p><p style="margin:6px 0 0">${lemonSpecialPhoneText()}</p></div>`;
  html += `<div class="stock-line"><span>Kapacitet <b>${NF0.format(Math.round(usedQty))} / ${NF0.format(cap)}</b></span><span>Ledig plads <b>${NF0.format(Math.max(0, Math.floor(free)))}</b></span></div><div class="sr-bar big"><i style="width:${Math.min(100, usedQty / cap * 100).toFixed(1)}%"></i></div>`;
  html += `<div class="sect-title">Skal have · 3 faste varer</div>`;
  for (const it of def.requiredItems) html += stockItemRowHTML(bizId, def, st, it, true);
  html += `<div class="sect-title">⭐ Bonusvarer · valgfrie</div><p class="tiny-note">Sælges automatisk med virksomhedens salg – hver solgt enhed giver <b>ekstra bonus</b> ind på kontoen med det samme. Er en bonusvare udsolgt, kører driften videre uden bonus.</p>`;
  for (const it of def.bonusItems) html += stockItemRowHTML(bizId, def, st, it, false);
  if (st.orders.length) {
    html += `<div class="sect-title">🚚 Aktive bestillinger</div>`;
    for (const o of st.orders) { const it = def.items.find((x) => x.id === o.itemId); const etaMin = Math.max(0, o.eta - S.totalMinutes); const statusTxt = (o.status === 'truck' || o.status === 'unloading') ? '🚛 Lastbil aflæsser nu' : `kommer om ${fmtQty(Math.ceil(etaMin))} min (kl. ${fmtHM(Math.floor(o.eta / 60) % 24, Math.floor(o.eta % 60))})`; html += `<div class="order-row"><span><b>${fmtQty(o.qty)} × ${it ? htmlEsc(it.name) : '?'}</b></span><span>${fmtMoney(o.cost)}</span><small>${statusTxt}</small></div>`; }
  }
  if (st.history.length) {
    html += `<details class="more"><summary>🧾 Tidligere leverancer (${st.history.length})</summary>`;
    for (const h of st.history.slice(0, 10)) html += `<div class="order-row done"><span><b>${fmtQty(h.qty)} × ${htmlEsc(h.name)}</b></span><span>${fmtMoney(h.cost)}</span><small>Leveret kl. ${fmtHM(Math.floor(h.deliveredAt / 60) % 24, Math.floor(h.deliveredAt % 60))} (bestilt kl. ${fmtHM(Math.floor(h.placedAt / 60) % 24, Math.floor(h.placedAt % 60))})</small></div>`;
    html += `</details>`;
  }
  return html;
}
/* ---- 📊 Oversigt (kun det vigtigste) ---- */
function phoneOverviewHTML() {
  const S = GAME.state, hour = dayInfo(S.totalMinutes).hour;
  const owned = ownedCount(); const avg = avgNetAll(); const weather = W3D.env.weather; const owed = owedWagesNow();
  let todayRevAll = 0; for (const d of BIZ) todayRevAll += todayRevenueOf(d.id);
  const icons = BIZ.map((b) => `<div class="ei ${S.owned[b.id] ? 'on' : ''}" title="${b.name}">${b.icon}</div>`).join('');
  let mss = '';
  for (const ms of DATA3D.MILESTONES) { const done = !!S.milestones[ms.id]; const p = milestoneProg(ms); mss += `<div class="ms-row ${done ? 'done' : ''}"><div class="ms-ico">${ms.icon}</div><div class="ms-main"><b>${ms.title}</b><span>${ms.desc}</span></div>${done ? '<span class="ms-ok">✓</span>' : `<span class="ms-prog">${Math.min(Math.floor(p.cur), p.target)}/${p.target}</span>`}</div>`; }
  const doneMs = DATA3D.MILESTONES.filter((m) => S.milestones[m.id]).length;
  return `
    <div class="ph-card"><h3>📊 Dit imperium</h3>
      <div class="empire-icons">${icons}</div>
      <div class="empire-progress"><i style="width:${(owned / BIZ.length * 100).toFixed(1)}%"></i></div>
      <div class="ov-stats" style="margin-top:9px">
        <div class="ov-stat"><span>Forretningskonto</span><b style="color:#ffcf5c">${fmtMoney(S.bank)}</b></div>
        <div class="ov-stat"><span>Dagens indtjening</span><b>${fmtMoney(todayRevAll)}</b></div>
        <div class="ov-stat"><span>Skyldig løn i dag</span><b style="color:${owed > 0 ? '#ffd08a' : '#8ff0b5'}">${fmtMoney(owed)}</b></div>
        <div class="ov-stat"><span>Netto pr. time (gns.)</span><b style="color:${avg >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(avg)}</b></div>
        <div class="ov-stat"><span>Virksomheder</span><b>${owned} / ${BIZ.length}</b></div>
        <div class="ov-stat"><span>Ansatte</span><b>${S.unlocked ? staffCountAll() : 'Låst'}</b></div>
        <div class="ov-stat"><span>Indkøber (supplier)</span><b style="color:${S.supplier ? '#ffcf5c' : '#9fb0c9'}">${S.supplier ? '📦 ' + htmlEsc(S.supplier.name) + ' · gratis' : 'Ikke ansat'}</b></div>
        <div class="ov-stat"><span>Vejr</span><b>${weather === 'rain' ? '🌧️ Regn' : weather === 'cloudy' ? '⛅ Overskyet' : '☀️ Klart'}</b></div>
        <div class="ov-stat"><span>Lemonade-bonus</span><b style="color:#ffe08a">+${fmtPct(bonusPct())} %</b></div>
      </div>
    </div>
    <div class="ph-card ph-slim"><h3>🎮 Styr spillet</h3>
      <p><b>WASD</b> gå · <b>Skift</b> løb · <b>Mellemrum</b> hop · <b>E</b> interager · <b>P</b> telefon · <b>N</b> gem & skip nat · <b>M</b> lyd.</p>
    </div>
    <details class="more"><summary>🎯 Milepæle (${doneMs} / ${DATA3D.MILESTONES.length})</summary><div class="ph-list">${mss}</div></details>`;
}

/* ------------------------------ HUD ----------------------------------- */
const HUD = { dirty: true, acc: 0, lastLoc: null, locUntil: 0 };
function weatherInfo() {
  const w = W3D.env.weather; const di = dayInfo(GAME.state.totalMinutes); const hm = di.hm;
  const base = 13 + 7 * Math.sin(((hm - 9) / 24) * Math.PI * 2) + 2;
  const temp = Math.round(base - (w === 'rain' ? 4 : w === 'cloudy' ? 1.5 : 0));
  return { icon: w === 'rain' ? '🌧️' : w === 'cloudy' ? '⛅' : '☀️', name: w === 'rain' ? 'Regn' : w === 'cloudy' ? 'Overskyet' : 'Klart', temp };
}
function objectiveInfo() {
  const S = GAME.state; const ms = nextMilestone(); if (!ms) return { text: S.won ? '👑 Du ejer hele New York – nyd det!' : 'Alle milepæle klaret!', sub: 'Bliv ved med at opgradere dit personale og nyde byen.' };
  const g = ms.goal; let sub = ms.desc;
  if (g.type === 'ownedBiz') { const def = DATA3D.byId[g.biz]; const miss = def.price - S.bank; sub = miss > 0 ? `Køb ${def.name} for ${fmtMoney(def.price)} – mangler ${fmtMoney(miss)} (telefon: P)` : `Du har råd! Åbn telefonen (P) og køb ${def.name}.`; }
  else if (g.type === 'manualClicks') sub = 'Lav lemonade bag boden (venstre klik: citron + vand i blenderen → blend → hæld op i glas) og sælg glasset med E til kunden.';
  else if (g.type === 'staffAny') sub = 'Åbn telefonen (P) → 👥 Personale → ansæt din første medarbejder.';
  else if (g.type === 'bizCount') sub = 'Køb de sidste virksomheder via telefonen (P).';
  return { text: ms.icon + ' ' + ms.title, sub };
}
function updateHUD() {
  const S = GAME.state; const di = dayInfo(S.totalMinutes); const ph = phaseOf(di.hm); const w = weatherInfo();
  $('hudBank').textContent = fmtMoney(S.bank);
  const avg = avgNetAll(); $('hudRate').textContent = fmtSigned(avg) + '/time';
  $('hudRate').style.color = avg >= 0 ? '#8ff0b5' : '#ff9aa8';
  const hb = $('hudBonus');
  if (hb) {
    const pct = bonusPct();
    hb.textContent = '🍋 Salgsbonus +' + fmtPct(pct) + ' %' + (pct > 0 ? ' · ' + fmtPlain(incomeBonus(), 2) + '× indkomst' : ' indkomst');
    hb.classList.toggle('on', pct > 0);
  }
  const hsp = $('hudSpecial');
  if (hsp) {
    if (S.owned && S.owned.lemonade) {
      const sp = lemonSpecialState();
      if (sp.active) { hsp.textContent = `⚡ 2× pris nu · ${fmtCount(sp.msLeft)}`; hsp.className = 'hud-bonus special-pill active'; }
      else if (sp.preview) { hsp.textContent = `⚡ Om ${fmtCount(sp.nextStartMs)}: ${specialPairNames(sp.nextA, sp.nextB)} · 2× pris`; hsp.className = 'hud-bonus special-pill preview'; }
      else if (sp.nextKey && sp.nextStartMs > 0) { hsp.textContent = `⚡ Specialminut om ${fmtCount(sp.nextStartMs)}`; hsp.className = 'hud-bonus special-pill'; }
      else { hsp.textContent = '⚡ Specialminut …'; hsp.className = 'hud-bonus special-pill'; }
      hsp.style.display = '';
    } else hsp.style.display = 'none';
  }
  $('hudDay').textContent = 'Dag ' + di.day + ' · New York';
  $('hudClock').textContent = fmtHM(di.hour, di.minute);
  $('hudPhase').textContent = ph.icon + ' ' + ph.name;
  $('hudHourFill').style.width = ((S.totalMinutes % 1) * 100).toFixed(1) + '%';
  $('hudWeather').textContent = w.icon + ' ' + w.name; $('hudTemp').textContent = w.temp + '°';
  const obj = objectiveInfo(); $('objectiveText').textContent = obj.text; $('objectiveSub').textContent = obj.sub;
  const staffEl = $('staffText');
  if (!S.unlocked) { staffEl.textContent = `🔒 Lås op ved ${fmtMoney(STAFF_UNLOCK_MONEY)} (du har ${fmtMoney(Math.min(STAFF_UNLOCK_MONEY, staffProgressMoney()))})`; staffEl.className = 'locked'; }
  else {
    const n = staffCountAll(); const owed = owedWagesNow(); const supTxt = S.supplier ? ` · 📦 Indkøber (gratis)` : '';
    staffEl.textContent = (n > 0 ? `${n} ansat${n === 1 ? '' : 'e'} · skyldig løn ${fmtMoney(owed)}` : (S.supplier ? 'Ingen firmamedarbejdere endnu' : 'Låst op! Ansæt via telefon (P) → Personale')) + supTxt; staffEl.className = 'unlocked';
  }
  const skipBtn = $('skipNightBtn');
  if (skipBtn) skipBtn.classList.toggle('hidden', !(GAME.started && !GAME.modalOpen && !GAME.phoneOpen && canSkipNight()));
  const hsEl = $('hudStock');
  if (hsEl) {
    const sw = stockWarnSummary();
    if (supplierActive()) {
      // Indkøberen holder øje med lageret – vis hans status i stedet for "bestil mere"-advarsler
      hsEl.textContent = '📦 Indkøber holder lageret'; hsEl.className = 'hud-bonus stock-pill ok';
    }
    else if (sw.red > 0) { hsEl.textContent = '📦 ' + sw.red + ' vare' + (sw.red === 1 ? '' : 'r') + ' mangler'; hsEl.className = 'hud-bonus stock-pill bad'; }
    else if (sw.yellow > 0) { hsEl.textContent = '📦 ' + sw.yellow + ' vare' + (sw.yellow === 1 ? '' : 'r') + ' lave'; hsEl.className = 'hud-bonus stock-pill warn'; }
    else { hsEl.textContent = '📦 Lager OK'; hsEl.className = 'hud-bonus stock-pill ok'; }
  }
  $('phoneBank') && ($('phoneBank').textContent = fmtMoney(S.bank));
  $('phoneClock') && ($('phoneClock').textContent = 'Dag ' + di.day + ' · ' + fmtHM(di.hour, di.minute));
  $('muteBtn').textContent = sfx.muted ? '🔇' : '🔊';
  // location tag
  const b = buildingAt(player.x, player.z, player.y);
  let loc = '';
  if (b) { const on = DATA3D.isOpenAt(b.def, di.hour); loc = `${b.def.icon} ${b.def.name} · ${!S.owned[b.id] ? 'Til salg' : (on ? 'Åbent' : 'Lukket')}`; }
  else if (Math.abs(player.z) <= ROAD_HALF || (player.x >= XS0 && player.x <= XS1)) loc = '🚕 New York · gaden';
  else if (player.z > 0) loc = player.x > XS0 ? '🌆 South Side · East' : '🌉 South Side · Brooklyn-hjørnet';
  else loc = player.x > XS0 ? '🏦 North Side · East' : '🏙️ North Side · Midtown-hjørnet';
  if (loc !== HUD.lastLoc) { HUD.lastLoc = loc; const el = $('locationTag'); el.textContent = loc; el.classList.add('on'); HUD.locUntil = performance.now() + 2600; }
  else if (HUD.locUntil && performance.now() > HUD.locUntil) { $('locationTag').classList.remove('on'); HUD.locUntil = 0; }
  if (GAME.phoneOpen && GAME.app === 'overview') { /* keep live bank */ }
}
function updatePointerHint() {
  const show = GAME.started && !locked && !GAME.phoneOpen && !GAME.modalOpen && !GAME.forcePlay && !window.__forcePlay;
  $('pointerHint').classList.toggle('hidden', !show);
}

/* ------------------------------ pointer lock / input ------------------ */
function lockPointer() {
  if (!renderer) return;
  const el = renderer.domElement;
  if (document.pointerLockElement === el) return;
  try { const p = el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {}
}
function bindEvents() {
  const canvas = renderer.domElement;
  canvas.addEventListener('click', () => { if (GAME.started && !GAME.phoneOpen && !GAME.modalOpen && !locked) { sfx.init(); lockPointer(); } });
  // venstre museklik = alt det fysiske ved lemonadeboden; højre museklik = åbn/luk en kasse direkte på hylden (når musen er låst)
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  document.addEventListener('mousedown', (e) => {
    if (!locked || !GAME.started || GAME.phoneOpen || GAME.modalOpen) return;
    if (e.button === 0) { if (!currentKit) return; e.preventDefault(); kitClick(); }
    else if (e.button === 2) { if (currentKit && currentKit.t === 'shelfCrate') { e.preventDefault(); kitRightClick(); } }
  });
  document.addEventListener('pointerlockchange', () => { locked = document.pointerLockElement === canvas; updatePointerHint(); if (!locked) { keys = {}; } });
  document.addEventListener('mousemove', (e) => {
    if (!GAME.started || !locked || GAME.phoneOpen || GAME.modalOpen) return;
    player.yaw -= e.movementX * 0.0022; player.pitch -= e.movementY * 0.0022; player.pitch = clamp(player.pitch, -1.45, 1.45);
  });
  window.addEventListener('keydown', (e) => {
    const tag = document.activeElement && document.activeElement.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA') return;
    if (e.code === 'KeyM' && !e.ctrlKey && !e.metaKey) { toggleMute(); return; }
    if (e.code === 'KeyN' && GAME.started && !GAME.phoneOpen && !GAME.modalOpen) { e.preventDefault(); sfx.init(); skipNight(); return; }
    if (e.code === 'KeyP' || e.code === 'Tab') {
      if (GAME.started && !GAME.modalOpen) { e.preventDefault(); sfx.init(); togglePhone(); }
      return;
    }
    if (e.code === 'Escape') { if (GAME.phoneOpen) { e.preventDefault(); closePhone(false); } else if (GAME.modalOpen && $('modalOverlay').dataset.closable === '1') closeModal(); return; }
    if (!GAME.started) {
      if (e.code === 'Enter') { const b = $('btnContinue'); if (b && !b.hidden) b.click(); else if ($('startOverlay').classList.contains('open')) $('btnNewGame').click(); }
      return;
    }
    if (GAME.phoneOpen || GAME.modalOpen) return;
    if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'Space'].includes(e.code)) { e.preventDefault(); keys[e.code] = true; }
    if (e.code === 'KeyE') { e.preventDefault(); doInteract(); }
    if (e.code === 'KeyH') showHelpModal();
  });
  window.addEventListener('keyup', (e) => { keys[e.code] = false; });
  window.addEventListener('blur', () => { keys = {}; });
  // phone
  $('phoneBtn').addEventListener('click', () => { sfx.init(); togglePhone(); });
  $('phoneClose').addEventListener('click', () => closePhone());
  $('phoneOverlay').addEventListener('click', (e) => { if (e.target === $('phoneOverlay')) closePhone(false); });
  document.querySelectorAll('.phone-apps button').forEach((b) => b.addEventListener('click', () => { GAME.app = b.dataset.app; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; }));
  $('phoneBody').addEventListener('click', (e) => {
    const btn = e.target.closest('button'); if (!btn || btn.disabled) return;
    const ds = btn.dataset;
    if (ds.buy) { sfx.init(); buyBusiness(ds.buy); return; }
    if (ds.hire) { const [biz, i] = ds.hire.split('|'); sfx.init(); hireSlot(biz, Number(i)); return; }
    if (ds.fire) { const [biz, i] = ds.fire.split('|'); sfx.init(); fireSlot(biz, Number(i)); return; }
    if (ds.supplier) { sfx.init(); if (ds.supplier === 'hire') hireSupplier(); else if (ds.supplier === 'fire') fireSupplier(); return; }
    if (ds.gotoApp) { GAME.app = ds.gotoApp; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.gotoStock) { GAME.stockBiz = ds.gotoStock; GAME.app = 'stock'; GAME.stockTab = 'supplies'; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.sbiz) { GAME.staffBiz = ds.sbiz; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.sbizStock) { GAME.stockBiz = ds.sbizStock; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.stocktab) { GAME.stockTab = ds.stocktab; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.order2) {
      const [biz, item] = ds.order2.split('|'); const inp = $('phoneBody').querySelector('input[data-qty="' + biz + '|' + item + '"]');
      const q = inp ? Math.floor(Number(inp.value)) : 0; sfx.init();
      if (!(q > 0)) { sfx.deny(); return; }
      if (buyStock(biz, item, q)) { save(); renderPhone(); }
      return;
    }
    if (ds.upgrade) { sfx.init(); upgradeStock(ds.upgrade); return; }
    if (ds.kitbuy) { sfx.init(); if (ds.kitbuy === 'tray') buyTraySlot(); else if (ds.kitbuy === 'blender') buyBlender(); return; }
    if (ds.premium) { sfx.init(); if (ds.premium === 'carwash') buyCarwashPremium(); return; }
  });
  $('phoneBody').addEventListener('input', (e) => {
    const el = e.target; if (!el || !el.dataset || !el.dataset.qty) return;
    const row = el.closest('.sup-order'); if (!row) return;
    const hint = row.querySelector('.order-cost'); if (!hint) return;
    const cost = Number(hint.dataset.cost) || 0; const q = Math.max(0, Math.floor(Number(el.value) || 0));
    hint.textContent = '= ' + fmtMoney(Math.round(cost * q * 100) / 100);
  });
  $('phoneBody').addEventListener('focusin', (e) => { const el = e.target; if (el && el.matches && el.matches('input[data-qty]')) el.select(); }); // markér standard-antallet, så man bare kan skrive et nyt tal
  // top buttons
  $('muteBtn').addEventListener('click', () => { sfx.init(); toggleMute(); });
  $('helpBtn').addEventListener('click', () => { sfx.init(); showHelpModal(); });
  $('skipNightBtn').addEventListener('click', () => { sfx.init(); skipNight(); });
  // start overlay
  $('btnContinue').addEventListener('click', () => { sfx.init(); startFromOverlay(false); });
  $('btnNewGame').addEventListener('click', () => { sfx.init(); startFromOverlay(true); });
  $('btnResetSave').addEventListener('click', () => { sfx.init(); resetGame(); });
  // periodic save
  window.addEventListener('beforeunload', () => { if (GAME.started) save(); });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (GAME.started) { save(); GAME.hiddenAt = Date.now(); } return; }
    if (GAME.hiddenAt && GAME.started && !GAME.modalOpen) {
      const el = Date.now() - GAME.hiddenAt; GAME.hiddenAt = 0;
      if (el > 2000) {
        const res = simulateOffline(el);
        if (res.gain !== 0 || res.gameMinutes > 30) {
          const hrs = res.gameMinutes / 60; const pos = res.gain >= 0;
          toast(`<div class="toast-ico">🌙</div><div><b>Velkommen tilbage!</b><span>Byen kørte videre i ${hrs >= 1 ? fmtPlain(hrs, 1) + ' timer' : Math.max(1, Math.round(hrs * 60)) + ' min'} – dine virksomheder indsatte ${fmtSigned(res.gain)}.</span></div>`, pos ? 'teal' : 'red');
          HUD.dirty = true; if (GAME.phoneOpen) renderPhone();
        }
      }
      lastNow = performance.now();
    }
  });
  window.addEventListener('resize', () => { if (renderer) { renderer.setSize(window.innerWidth, window.innerHeight); } });
}
function toggleMute() { sfx.init(); sfx.toggleMute(); GAME.state.muted = sfx.muted; updateHUD(); save(); }
function showHelpModal() {
  if (!GAME.started) return;
  $('modalOverlay').dataset.closable = '1';
  showModal(`<div class="badge">Guide</div><h2>Sådan spiller du</h2>
    <ul class="how">
      <li><span>🎮</span><div><b>Bevæg dig:</b> <b>WASD</b> for at gå, <b>Skift</b> for at løbe, <b>Mellemrum</b> for at hoppe, og brug <b>musen</b> til at kigge rundt. Klik i spillet for at låse musen igen, hvis du har trykket Esc.</div></li>
      <li><span>🚪</span><div><b>Interager med E:</b> Åbn og luk døre, køb virksomheder ved døren, betjen kassen/computeren/maskinen ved den gyldne ring, og tal med medarbejdere og kunder.</div></li>
      <li><span>🍋</span><div><b>Lemonadeboden – lav din egen lemonade:</b> Hylden bag boden er dit <b>lager</b> (10 citroner, 6 vand og 8 glas pr. kasse; bonusvarer 8 pr. kasse). <b>Venstre museklik</b> bruges til alt fysisk: tag en kasse fra hylden → sæt den ned (på disken eller fortovet) → åbn den → tag en citron, en vandflaske eller et glas. <b>Højre klik</b> på en kasse på hylden åbner den direkte på hylden – så kan du tage varer ud med venstre klik uden at flytte kassen (højre klik igen lukker den). Sæt glasset på <b>bakken</b> ved blenderen (4 pladser fra start), læg <b>1 citron + 1 vand</b> (og gerne bonusvarer) i blenderen → <b>Blend</b> → <b>4 portioner</b> lemonade → <b>Hæld op i glas</b> (ét glas pr. klik). Bonusvarer i kanden gælder alle 4 glas. I telefonen under <b>📦 Lager → 🏗️ Lageropgraderinger</b> kan du købe flere glaspladser ($50 pr. stk., op til 8) og en <b>ekstra blender</b> til $500, som spawner på disken ved siden af den første. <b>⚡ Specialminut:</b> Hvert 10. minut (rigtig tid) kommer et specialminut på 1 minut, hvor én kombination af to bonusvarer giver <b>2× pris</b> pr. glas. Kombinationen afsløres allerede <b>30 sekunder før</b> med et lille banner i toppen og en toast – og når minuttet starter, vises den stort på skærmen og bliver så mindre og bliver i toppen, indtil minuttet er slut. Specialminutter starter <b>ikke om natten eller tæt på lukketid</b> – de udskydes til næste gang, boden har åbent. <b>Ansatte i boden:</b> Produktionsmedarbejderen sætter tomme glas på bakken, blander 1 citron + 1 vand og hælder op i glassene – og Salgsmedarbejderen sælger de færdige glas til kunderne ved disken (samme pris som dit eget E-salg, men +2 %-salgsbonussen er kun for dine egne salg). I <b>⚡ specialminuttet</b> bruger Produktionsmedarbejderen automatisk specialkombinationens <b>to bonusvarer</b> i blenderen (hvis de er på lager), så glassene giver 2× pris – og Salgsmedarbejderen sælger specialglassene først. De bruger kun råvarer, der faktisk er på lager – mangler der noget, siger de til. Når et glas er fyldt, sælger du det med <b>E</b>, når en kunde står ved disken. Leveringsfyren bærer nye kasser fra lastbilen direkte op på hylden.<br>I dine andre virksomheder kan du stadig arbejde selv ved den gyldne ring med <b>E</b>.<br><b>Salgsbonus:</b> Hvert lemonade, du selv sælger, øger din indkomst med <b>+2 %</b> – for altid! Bonussen lægges sammen (10 salg = +20 %, 50 salg = +100 %) og gælder både salg, automatisk omsætning og manuelt arbejde i alle virksomheder.</div></li>
      <li><span>📱</span><div><b>Telefonen (P):</b> Køb nye virksomheder, administrer medarbejdere og lager, se milepæle og overblik.</div></li>
      <li><span>🚗</span><div><b>Bilvask (drive-in):</b> Biler kører selv ind gennem <b>porten</b> i facaden, vaskes i hallen og kører ud bagom. <b>Hver bil giver $120</b> (med Premium-opgradering <b>$240</b>) – du skal ikke trykke på nogen knap. Der bruges 1 Bilshampoo, 2 Vand og 1 Glasrens pr. bil (alle $10/enhed). <b>Bonusvarer</b> (valgfrie, f.eks. Polermiddel +$24) sælges også pr. bil og giver deres bonus med det samme, så længe der er nok på lager. Flere bilvaskere gør bilen færdig hurtigere, og mere personale giver flere biler i timen.<br><b>🔧 Værksted / reparationsstation:</b> I venstre side af vaskehallen står en blå to-søjlet lift med en bil med åben motorhjelm. Gå hen til den <b>orange ring</b> foran motoren og tryk <b>E</b>: hver bil har en tilfældig reparationsopgave med <b>3 forskellige ting</b> (fx Skift olie, Skift luftfilter, Skift tændrør · Skift bremseklodser, Skift dæk, Skift støddæmper · Skift batteri, Skift generator, Fiks lygter · Fiks køler, Fiks varmeapparat, Skift rem · Fiks udstødning, Skift kobling, Skift rem · Fiks lygter, Skift viskerblade, Skift dæk m.fl.). Hvert E-tryk klarer én opgave, og når bilen er færdig, får du <b>${fmtMoney(REPAIR_PAY)}</b> (× salgsbonus). En ansat <b>Mekaniker</b> (plads 5, $2.500) klarer selv opgaverne automatisk – også i offline-beregningen og når du skipper natten. Indkøberen tager ikke noget af reparationerne – han betaler selv varerne.<br><b>✨ Premium-opgradering:</b> Når alle 6 medarbejdere i Bilvask er ansat, kan du købe Premium-opgraderingen i telefonen (📦 Lager → 🏗️ Lageropgraderinger eller 👥 Personale → Bilvask) for ${fmtMoney(CARWASH_PREMIUM_COST)}. Så bliver hele vaskehallen luksuriøs (guld, neon, rød løber, lysekrone, VIP-hjørne og PREMIUM-skilt), og <b>alle beløb i Bilvask fordobles</b>: biler $120→$240, bonusvarer ×2 og reparationer $150→$300.</div></li>
      <li><span>👥</span><div><b>Medarbejdere (låses op, når du har fået $1.000):</b> Hver virksomhed har en fast række <b>nummererede pladser</b> efter virksomhedens egne roller: nr. 1 koster <b>$500</b>, nr. 2 $1.000, nr. 3 $1.500 osv. Der er kun to knapper: <b>Ansæt</b> og <b>Fyr</b> (gratis – pladsen kan genansættes til samme pris). Alle arbejder hele åbningstiden. <b>Løn:</b> Ingen timeløn – en virksomhed med ansatte betaler <b>2 % af sin daglige indtjening i alt</b> (ikke pr. ansat, uanset om der er 1 eller 6 ansatte – og alt, hvad virksomheden tjener i dag, også bonusvarer, tæller med). Beløbet vises som <b>"Skyldig løn"</b>, og du kan ikke bruge penge, så kontoen kommer under det. Lønnen udbetales automatisk ved midnat (eller når du bruger "Gem & skip natten").</div></li>
      <li><span>📦</span><div><b>Lager & indkøb:</b> Under <b>📦 Lager</b> er der to faner: <b>📦 Supplies</b> og <b>🏗️ Lageropgraderinger</b>. Hver virksomhed har <b>3 faste varer</b>, som driften kræver, plus <b>6 bonusvarer</b> (valgfrie), der sælges automatisk med virksomhedens salg og giver et fast bonusbeløb pr. solgt enhed. Vælg antal i det lille felt og tryk den store <b>Bestil</b>-knap – pengene trækkes straks, og lastbilen leverer efter ${DATA3D.STOCK_DELIVERY_MINUTES} spilminutter ved <b>LAGER</b>-området. Der er <b>ingen auto-genbestilling</b> som standard – du bestiller selv, medmindre du ansætter en <b>Indkøber</b> (se nedenfor). Grøn = god, gul = lavt lager, rød = næsten tom, grå = udsolgt. Ved lave faste varer vises en advarsel øverst til højre i 10 sekunder. Lageropgraderinger giver +25 % kapacitet pr. niveau (4 niveauer).</div></li>
      <li><span>📦</span><div><b>Indkøber (supplier) – til hele imperiet:</b> Under <b>👥 Personale</b> kan du ansætte en indkøber for <b>$2.000</b>. Han køber automatisk de <b>3 faste varer</b> ind i alle dine virksomheder, når lageret er ved at løbe tør (bonusvarer køber han ikke – dem bestiller du selv). Der er <b>ingen gebyr og ingen timeløn</b>: han betaler selv varerne med sine egne penge, så din konto, din lønreserve og din +$/time bliver slet ikke rørt. Du betaler kun de <b>$2.000</b> at ansætte ham og kan se under Personale, hvor meget han har købt ind for i dag. Du kan fyre ham igen med ét klik – allerede bestilte varer kommer stadig.</div></li>
      <li><span>🕗</span><div><b>Tid:</b> 1 spilledag = 20 min, 1 spiltime = 50 sek. Forretningerne har åbningstider og svingende efterspørgsel – natten er stille, men faste udgifter løber stadig. Ved midnat afregnes dagens løn.</div></li>
      <li><span>🌙</span><div><b>Valgfri "Gem & skip natten":</b> Når klokken bliver 20:00 og butikkerne lukker (til kl. 07:00), dukker en knap op nederst på skærmen: <b>🌙 Gem spillet & skip natten</b> (genvej <b>N</b>). Den er helt valgfri – du kan også bare lade tiden gå eller gøre noget andet om natten. Trykker du på den, gemmer spillet med det samme og regner natten igennem til næste morgen kl. 08:00 (løn, vareforbrug, faste udgifter og leverancer), så du vågner til en ny dag med åbne butikker.</div></li>
      <li><span>💾</span><div><b>Gemning:</b> Spillet gemmer automatisk. Er du væk, kører byen videre i op til 72 spiltimer.</div></li>
    </ul>
    <button class="cta" type="button" data-mact="close">Fortsæt</button>`);
}
function showWinModal() {
  const S = GAME.state; const di = dayInfo(S.totalMinutes);
  $('modalOverlay').dataset.closable = '0';
  sfx.win();
  showModal(`<div class="badge">🏆 Sejren er din</div><h2>Du ejer hele New Yorks forretningsliv!</h2>
    <p class="story">Fra en lille lemonadebod på fortovet til banken på Wall Street – alle 12 virksomheder er dine, og du har bygget et helt imperium op fra $25.</p>
    <div class="ov-stats" style="width:100%;grid-template-columns:repeat(3,minmax(0,1fr))">
      <div class="ov-stat"><span>Dage i byen</span><b>Dag ${di.day}</b></div>
      <div class="ov-stat"><span>Spilletid</span><b>${fmtDuration(S.playTime)}</b></div>
      <div class="ov-stat"><span>Samlet indtjening</span><b>${fmtMoney(S.totalEarned)}</b></div>
      <div class="ov-stat"><span>Manuelle salg</span><b>${NF0.format(S.manualClicks)}</b></div>
      <div class="ov-stat"><span>Ansatte</span><b>${staffCountAll()}</b></div>
      <div class="ov-stat"><span>Milepæle</span><b>${DATA3D.MILESTONES.filter((m) => S.milestones[m.id]).length} / ${DATA3D.MILESTONES.length}</b></div>
    </div>
    <button class="cta" type="button" data-mact="winOk">Fortsæt som byens legende</button>`);
}

/* ------------------------------ start / reset ------------------------- */
function startFromOverlay(isNew) {
  const S = GAME.state;
  if (isNew) { resetGame(); return; }
  // continue saved game: apply offline gains
  $('startOverlay').classList.remove('open'); $('loading').classList.remove('open');
  GAME.started = true; GAME.startedOnce = true; S.started = true; resetPerf();
  const elapsed = Date.now() - (GAME.lastSeen || Date.now());
  let res = null;
  if (elapsed > 20000) res = simulateOffline(elapsed);
  GAME.hourLedger = {}; GAME.lastHour = Math.floor(S.totalMinutes / 60);
  player.x = S.px; player.z = S.pz; player.yaw = S.yaw; player.pitch = S.pitch; player.y = groundHeightAt(player.x, player.z);
  camera.position.set(player.x, player.y + EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  $('hud').classList.remove('hidden');
  updateWeather(); updateHUD(); save();
  if (res && (res.gain !== 0 || res.gameMinutes > 30)) {
    const hrs = res.gameMinutes / 60;
    $('modalOverlay').dataset.closable = '1';
    const supAwayTxt = res.supplierSpend > 0.005 ? ` Indkøberen købte nye varer for <b>${fmtMoney(res.supplierSpend)}</b> (han betaler selv), som nu ligger på lageret.` : '';
    showModal(`<div class="badge">Velkommen tilbage</div><h2>Byen har kørt videre</h2><p class="story">Du var væk i <b>${fmtDuration(res.realSeconds)}</b>. Byens ur gik <b>${hrs >= 1 ? fmtPlain(hrs, 1) + ' timer' : Math.round(hrs * 60) + ' min'}</b> frem, og dine virksomheder har i den tid givet et nettoresultat på <b class="${res.gain >= 0 ? 'pos' : 'neg'}" style="color:${res.gain >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(res.gain)}</b>.${supAwayTxt}${res.capped ? ' (Der regnes højst 72 spiltimer med, mens du er væk.)' : ''}</p><button class="cta" type="button" data-mact="awayOk">Tag imod byen</button>`);
  } else { lockPointer(); }
}
function beginNewGame(fromContinueState) {
  const S = GAME.state;
  S.started = true; $('startOverlay').classList.remove('open'); $('loading').classList.remove('open');
  GAME.started = true; GAME.startedOnce = true; resetPerf(); GAME.phoneOpen = false; $('phoneOverlay').classList.remove('open');
  $('hud').classList.remove('hidden'); GAME.weatherBlock = null; updateWeather();
  player.x = SPAWN.x; player.z = SPAWN.z; player.y = groundHeightAt(player.x, player.z); player.yaw = SPAWN.yaw; player.pitch = SPAWN.pitch; vy = 0; onGround = true;
  camera.position.set(player.x, player.y + EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  GAME.hourLedger = {}; GAME.lastHour = Math.floor(S.totalMinutes / 60);
  updateHUD(); save();
  toast('<div class="toast-ico">🍋</div><div><b>Velkommen til New York!</b><span>Du står bag din lemonadebod. Tag en kasse fra hylden bag dig med <b>venstre klik</b>, lav lemonade i blenderen og sælg glasset med <b>E</b> til en kunde. Telefonen åbnes med <b>P</b>.</span></div>', 'teal');
  lockPointer();
}

/* ------------------------------ hooks for world3d --------------------- */
W3D.hooks = {
  horn: (v) => sfx.horn(v),
  getWorkPrompt: (id) => {
    const S = GAME.state; const def = DATA3D.byId[id]; if (!S.owned[id] || def.noManual) return null;
    const hour = dayInfo(S.totalMinutes).hour;
    if (!DATA3D.isOpenAt(def, hour)) { const w = DATA3D.nextOpenHours(def, hour); return { text: `Lukket – åbner om ${w} time${w === 1 ? '' : 'r'} (kl. ${fmtHM((hour + w) % 24, 0)})`, enabled: false }; }
    if (id === 'lemonade') return lemonadeSellPrompt(); // fysisk bod: sælg et færdigt glas (E)
    const missing = missingCritical(id);
    if (missing.length) return { text: supplierActive() ? `Udsolgt af ${missing[0].name} – indkøberen er på vej med mere` : `Udsolgt af ${missing[0].name} – bestil mere (P → 📦 Lager)`, enabled: false };
    const val = manualValueFor(id);
    return { text: `${def.manualName} · +${fmtMoney(val)}`, enabled: true };
  },
  doManualWork: (id) => manualWork(id),
  // ---- Bilvaskens reparationsstation: E ved den orange ring foran motoren ----
  getRepairPrompt: () => repairPrompt(),
  doRepair: () => doRepair(),
  // ---- Lemonadebod: fysisk lager, kasser, blender og glas (venstre klik) ----
  kitView: () => kitView(),
  kitPrompt: (t) => kitPrompt(t),
  kitAct: (t) => kitAct(t),
  kitActRight: (t) => kitActRight(t),
  kitBlendDone: (bi) => kitBlendDone(bi),
  kitPourDone: (bi) => kitPourDone(bi),
  lemonadeDeliveryCrate: (orderId, units) => {
    const st = stockOf('lemonade'); const o = st.orders.find((x) => x.id === orderId); if (!o) return 0;
    const n = Math.max(0, Math.min(Math.round(units), o.qty - (o.delivered || 0))); if (!n) return 0;
    o.delivered = (o.delivered || 0) + n;
    st.items[o.itemId] = Math.min(stockCapacityOf('lemonade'), (st.items[o.itemId] || 0) + n);
    kitChanged(false); save();
    return n;
  },
  onDeliveryComplete: (bizId, orderId) => { if (completeOrder(bizId, orderId)) { updateHUD(); if (GAME.phoneOpen && GAME.app === 'stock') renderPhone(); } },
  getStockFill: (bizId) => stockFill(bizId),
  // ---- Bilvask: en bil er kørt ind i hallen og starter vasken (varer trækkes, beløb beregnes) ----
  carwashStart: () => {
    const S = GAME.state; const def = DATA3D.byId.carwash; const pc = def.perCar; const st = stockOf('carwash');
    if (!S.owned.carwash) return { ok: false };
    for (const it of carwashReqItems()) if ((st.items[it.id] || 0) + 1e-9 < it.perCarQty) return { ok: false };
    let cogs = 0;
    for (const it of carwashReqItems()) { st.items[it.id] = Math.max(0, (st.items[it.id] || 0) - it.perCarQty); cogs += it.perCarQty * it.cost; }
    // Bonusvarer (valgfrie): bruges 1 pr. bil, så længe der er nok – giver fast bonus med det samme
    let bonusAmt = 0; const usedBonuses = [];
    for (const it of carwashBonusItems()) {
      if ((st.items[it.id] || 0) + 1e-9 < it.perCarQty) continue;
      st.items[it.id] = Math.max(0, st.items[it.id] - it.perCarQty); cogs += it.perCarQty * it.cost;
      bonusAmt += it.bonus * it.perCarQty * carwashMult(); usedBonuses.push(it.name);
    }
    const base = Math.round(pc.revenue * incomeBonus() * carwashMult() * 100) / 100;
    bonusAmt = Math.round(bonusAmt * 100) / 100;
    const payout = Math.round((base + bonusAmt) * 100) / 100;
    if (W3D.refreshStockVisual) W3D.refreshStockVisual('carwash');
    return { ok: true, payout, cogs: Math.round(cogs * 100) / 100, base, bonusAmt, usedBonuses };
  },
  // ---- Bilvask: bilen er færdigvasket og kører ud – pengene føres ind ----
  carwashComplete: (info) => {
    const S = GAME.state; if (!info || !info.ok) return;
    const payout = info.payout, cogs = info.cogs, bonusAmt = info.bonusAmt || 0;
    const fee = supplierProfitFee(payout - cogs); // indkøberens 15 % af bilens avance (betaling minus vareforbrug) – kun hvis overskud
    S.bank += payout - fee - cogs; S.totalEarned += payout;
    addSupplierFee(fee);
    S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogs;
    S.stats.carwashCars = (S.stats.carwashCars || 0) + 1;
    S.stats.bonusIncome = (S.stats.bonusIncome || 0) + bonusAmt;
    addTodayRevenue('carwash', payout);
    const hl = GAME.hourLedger.carwash || (GAME.hourLedger.carwash = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
    hl.rev += payout; hl.cogs = (hl.cogs || 0) + cogs; hl.exp += cogs + fee; hl.supplier = (hl.supplier || 0) + fee; hl.net += payout - fee - cogs;
    floatText('+' + fmtMoney(payout - fee), 'blue', 0);
    if (fee > 0) floatText('📦 Indkøber −15 %: −' + fmtMoney(fee), 'red', 0);
    const bonusTxt = bonusAmt > 0.005 ? `⭐ Bonusvarer +${fmtMoney(bonusAmt)} · bil nr. ${S.stats.carwashCars}` : `Bilvask betalt · bil nr. ${S.stats.carwashCars}`;
    floatText(bonusTxt, 'green', 0);
    sfx.cash();
    HUD.dirty = true; updateHUD();
    if (GAME.phoneOpen && GAME.app === 'stock') renderPhone();
  },
  tryBuy: (id) => {
    const S = GAME.state; const def = DATA3D.byId[id];
    if (S.owned[id]) return;
    if (S.bank + 1e-6 >= def.price) buyBusiness(id);
    else { sfx.deny(); toast(`<div class="toast-ico">🔒</div><div><b>${def.name} er til salg for ${fmtMoney(def.price)}</b><span>Du mangler ${fmtMoney(def.price - S.bank)}. Tjen penge – eller åbn telefonen (P) for at se dine muligheder.</span></div>`, 'red'); }
  }
};

/* ------------------------------ main loop ----------------------------- */
let lastNow = performance.now(); let saveAcc = 0; let hudAcc = 0; let envAcc = 0; let stockAcc = 0;
function update(dt, t, clockDt) {
  const S = GAME.state;
  if (clockDt == null) clockDt = dt;
  // start screen camera (cinematic look at the street)
  if (!GAME.started) {
    startCamT += dt;
    const a = 1.95 + Math.sin(startCamT * 0.12) * 0.14;
    camera.position.set(-37.5 + Math.sin(startCamT * 0.1) * 0.8, 3.0 + Math.sin(startCamT * 0.17) * 0.15, 6.6);
    camera.rotation.set(-0.13, a, 0, 'YXZ');
    updateWeather();
    W3D.ctx = Object.assign(currentCtx(), { player: { x: camera.position.x, y: camera.position.y - EYE, z: camera.position.z } });
    W3D.update(dt, t, dayInfo(S.totalMinutes).hm);
    sfx.update(W3D.env, false);
    return;
  }
  // economy & clock run whenever started (also behind phone; paused behind modal? keep running behind non-start modals)
  if (!GAME.modalOpen) {
    const before = S.totalMinutes;
    advanceClock(clockDt, false);
    S.playTime += clockDt;
    updateWeather();
    checkStaffUnlock(); // medarbejdersystemet låses op, når du har fået $1.000
  }
  if (!GAME.modalOpen) updateLemonadeStaffAI(clockDt); // Salgs- og Produktionsmedarbejderen arbejder fysisk bag boden
  if (!GAME.modalOpen) updateSupplier(clockDt); // Indkøberen (supplier) holder lageret fyldt i alle dine virksomheder
  if (!GAME.modalOpen) updateRepairStation(clockDt); // Bilvaskens værksted: biler, lift og Mekaniker-reparationer
  updateLemonadeSpecial(); // specialminut hvert 10. minut (banner, toast, lyd)
  W3D.ctx = currentCtx();
  // player controls only when no overlay
  if (!GAME.phoneOpen && !GAME.modalOpen) {
    movePlayer(dt);
    updateInteraction(dt);
  } else { camera.position.set(player.x, player.y + EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ'); W3D.env.inside = buildingAt(player.x, player.z, player.y); }
  W3D.ctx = currentCtx();
  W3D.update(dt, t, dayInfo(S.totalMinutes).hm);
  sfx.update(W3D.env, !!W3D.env.inside);
  // periodic ambient events
  ambientT -= dt;
  if (ambientT <= 0) {
    ambientT = 4 + Math.random() * 8;
    const outside = !W3D.env.inside;
    if (outside) {
      const dCon = Math.hypot(player.x + 58, player.z + 18);
      if (dCon < 36) sfx.clank();
      const dSub = Math.hypot(player.x - 22.3, player.z + 10.9);
      if (dSub < 14 && Math.random() < 0.5) sfx.subway();
      if (Math.random() < 0.5) sfx.ambHorn();
    }
  }
  hudAcc += dt; if (hudAcc > 0.15) { hudAcc = 0; updateHUD(); }
  stockAcc += dt; if (stockAcc > 0.8) { stockAcc = 0; checkStockAlerts(); refreshAllStockVisuals(); }
  saveAcc += dt; if (saveAcc > 5) { saveAcc = 0; save(); }
}
const perf = { acc: 0, n: 0, pr: 1, min: 0.62, max: 1.5, skip: 2 };
function resetPerf() { perf.acc = 0; perf.n = 0; perf.skip = 2; perf.pr = renderer.getPixelRatio(); }
function tunePerformance(raw) {
  if (window.__lockRes || !GAME.started) return;
  if (raw <= 0 || raw > 0.2) return;
  perf.acc += raw; perf.n++;
  if (perf.acc < 2.5) return;
  const fps = perf.n / perf.acc; perf.acc = 0; perf.n = 0;
  if (perf.skip > 0) { perf.skip--; return; }
  if (fps < 25 && perf.pr > perf.min + 0.01) {
    perf.pr = Math.max(perf.min, perf.pr - 0.18);
    renderer.setPixelRatio(perf.pr); renderer.setSize(window.innerWidth, window.innerHeight);
  }
}
function animate(now) {
  requestAnimationFrame(animate);
  let raw = (now - lastNow) / 1000; lastNow = now; if (!isFinite(raw) || raw < 0) raw = 0; if (raw > 0.25) raw = 0.25;
  const dt = Math.min(raw, 0.05); // fysik/Animationer; uret følger den reelle tid, også ved lav FPS
  const t = now / 1000;
  try { update(dt, t, raw); } catch (err) { if (!animate.errShown) { animate.errShown = true; console.error('update error', err); } }
  tunePerformance(raw);
  renderer.render(scene, camera);
}

/* ------------------------------ boot ---------------------------------- */
async function boot() {
  if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches && !window.matchMedia('(pointer: fine)').matches) { $('touchWarn').classList.remove('hidden'); }
  const loadBar = $('loadBar'), loadStep = $('loadStep');
  const progress = (pct, label) => { loadBar.style.width = pct + '%'; if (label) loadStep.textContent = label; };
  try {
    await W3D.init($('viewport'), progress);
  } catch (err) {
    console.error(err);
    loadStep.innerHTML = 'Kunne ikke starte 3D-grafikken i denne browser.<br><small>' + htmlEsc(String(err && err.message || err)) + '</small><br><small>Prøv Chrome eller Edge med hardwareacceleration slået til.</small>';
    return;
  }
  // load save
  const saved = loadSaved();
  if (saved) {
    GAME.state = saved.state; GAME.lastSeen = saved.lastSeen; GAME.savedAtBoot = saved.started;
    if (saved.started) { player.x = saved.state.px; player.z = saved.state.pz; player.yaw = saved.state.yaw; player.pitch = saved.state.pitch; player.y = groundHeightAt(player.x, player.z); }
    sfx.muted = GAME.state.muted;
  }
  // apply ownership visuals
  syncHiredCounts();
  for (const b of BIZ) if (GAME.state.owned[b.id]) W3D.setOwned(b.id, true);
  if (W3D.setCarwashPremium) W3D.setCarwashPremium(!!GAME.state.carwashPremium);
  W3D.initLemonade();
  refreshAllStockVisuals();
  camera.position.set(player.x, player.y + EYE, player.z); camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ');
  bindEvents();
  updateHUD();
  // start overlay buttons
  if (GAME.savedAtBoot) {
    $('btnContinue').hidden = false; $('btnNewGame').hidden = true; $('btnResetSave').hidden = false;
  } else {
    $('btnContinue').hidden = true; $('btnNewGame').hidden = false; $('btnResetSave').hidden = true;
  }
  $('loading').classList.remove('open');
  $('startOverlay').classList.add('open');
  lastNow = performance.now();
  requestAnimationFrame(animate);
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
