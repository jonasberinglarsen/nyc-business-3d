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

/* ------------------------------ state --------------------------------- */
function freshState() {
  const owned = {}, staff = {}, roster = {}, stock = {};
  for (const b of BIZ) {
    owned[b.id] = b.id === 'lemonade'; staff[b.id] = {}; roster[b.id] = [];
    stock[b.id] = DATA3D.stockDefaults(b); stock[b.id].orders = []; stock[b.id].history = [];
  }
  return {
    bank: DATA3D.START_BANK, totalMinutes: DATA3D.START_MINUTES, owned, staff, roster, stock,
    unlocked: false, won: false, muted: false, playTime: 0, manualClicks: 0, totalEarned: 0, lemonadeSales: 0,
    stats: { invPurchases: 0, cogsTotal: 0, autoOrders: 0, ordersPlaced: 0 },
    milestones: {}, lastSeen: Date.now(), px: SPAWN.x, pz: SPAWN.z, yaw: SPAWN.yaw, pitch: SPAWN.pitch
  };
}
const GAME = {
  state: freshState(), started: false, phoneOpen: false, modalOpen: false, startedOnce: false,
  app: 'biz', selected: null, savedAtBoot: false, awayInfo: null, forcePlay: false, lastHour: null, hourLedger: null, rainAllowed: true,
  empSeq: 1, orderSeq: 1, staffBiz: null, stockBiz: null, stockStatus: {}, lastStockAlertAt: 0, lastAutoToastAt: 0, simQuiet: false, stockVisAt: 0
};
let keys = {}, vel = { x: 0, z: 0 }, onGround = true, vy = 0, locked = false, currentInteract = null, currentTalk = null, textTimer = 0;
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
  horn(vol) { const now = performance.now(); if (now - lastHornSnd < 900) return; lastHornSnd = now; const v = 0.028 * Math.max(0.25, Math.min(1, vol)); this.tone(415, 0.16, 'square', v, 0); this.tone(523, 0.16, 'square', v * 0.8, 0); this.tone(415, 0.22, 'square', v, 0.24); this.tone(523, 0.22, 'square', v * 0.8, 0.24); },
  ambHorn() { const f = 360 + Math.random() * 160; this.tone(f, 0.14, 'square', 0.018, 0); this.tone(f * 1.25, 0.14, 'square', 0.014, 0); this.tone(f, 0.2, 'square', 0.018, 0.2); this.tone(f * 1.25, 0.2, 'square', 0.014, 0.2); },
  clank() { this.tone(1180 + Math.random() * 500, 0.07, 'square', 0.02, 0); this.tone(420, 0.12, 'triangle', 0.03, 0.02, 300); },
  subway() { this.noiseBurst(1.2, 0.05, 90, 'lowpass', 0); this.tone(55, 1.0, 'sine', 0.04, 0, 40); },
  toggleMute() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.55; }
};

/* ------------------------------ toasts / floaters / modal ------------- */
function toast(html, kind) {
  const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.innerHTML = html;
  const c = $('toasts'); c.appendChild(el); while (c.children.length > 4) c.firstElementChild.remove();
  setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 320); }, 4300);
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

/* ------------------------------ staff / roster ------------------------ */
const LEVEL_MULT = [1, 1.12, 1.25];
const LEVEL_EFFORT = [0, 0.06, 0.12];
const LEVEL_NAMES = ['Ny', 'Erfaren', 'Leder'];
const SHIFT_KEYS = ['full', 'early', 'late'];
const SHIFT_LABELS = { full: 'Hele åbningstiden', early: 'Tidlig vagt', late: 'Sen vagt' };
const TASK_LABELS = { counter: 'Kasse / disk', cook: 'Køkken / produktion', oven: 'Ovn', sink: 'Opvask', clean: 'Rengøring', carry: 'Lager / påfyldning', patrol: 'Rundtur / drift', serve: 'Servering / salg', type: 'Kontor / computer', guard: 'Sikkerhed', manage: 'Ledelse', lift: 'Tunge løft / montering', spark: 'Vedligehold / værksted', spray: 'Vask / sprøjt' };
function rosterOf(bizId) { const S = GAME.state; if (!S.roster[bizId]) S.roster[bizId] = []; return S.roster[bizId]; }
function roleOf(def, roleId) { return def.roles.find((r) => r.id === roleId); }
function empLevel(e) { return e.level || 0; }
function empEffort(e) { return (e.effort || 0.95) + LEVEL_EFFORT[empLevel(e)]; }
function empWage(e, role) { return role.mgr ? role.wage : role.wage * LEVEL_MULT[empLevel(e)]; }
function empShiftRange(e, def) { return DATA3D.shiftRange(def, e.shift || 'full'); }
function empOnShift(e, def, hour) { const r = empShiftRange(e, def); return hour >= r.s && hour < r.e; }
function activeEmployees(bizId, hour) { const def = DATA3D.byId[bizId]; const h = (hour == null) ? dayInfo(GAME.state.totalMinutes).hour : hour; return rosterOf(bizId).filter((e) => empOnShift(e, def, h)); }
function syncHiredCounts() {
  const S = GAME.state;
  for (const def of BIZ) {
    const counts = {}; for (const r of def.roles) counts[r.id] = 0;
    for (const e of rosterOf(def.id)) if (counts[e.roleId] != null) counts[e.roleId]++;
    S.staff[def.id] = counts;
  }
}
function staffCountAll() { let n = 0; for (const def of BIZ) n += rosterOf(def.id).length; return n; }
function makeEmployee(def, role) {
  const S = GAME.state; const level = role.mgr ? 2 : 0;
  const names = (typeof NPC_NAMES !== 'undefined') ? NPC_NAMES : ['Maya', 'Oliver', 'Sofia', 'Noah', 'Emilie', 'Lucas'];
  const used = new Set(rosterOf(def.id).map((e) => e.name));
  let name = names[Math.floor(Math.random() * names.length)];
  for (let i = 0; i < 8 && used.has(name); i++) name = names[Math.floor(Math.random() * names.length)];
  return { id: 'e' + (GAME.empSeq++), name, roleId: role.id, level, task: role.uni.ws, shift: 'full', effort: Math.round((0.86 + Math.random() * 0.2) * 100) / 100, xp: role.mgr ? 600 : 0, hiredAt: S.totalMinutes };
}
function promoteInfo(e, def) {
  const role = roleOf(def, e.roleId);
  if (!role) return { can: false, text: 'Ukendt rolle' };
  if (role.mgr) return { can: false, text: 'Lederrolle', max: true };
  const lvl = empLevel(e);
  if (lvl >= 2) return { can: false, text: 'Allerede Leder', max: true };
  const needXp = lvl === 0 ? 120 : 360;
  const xp = Math.floor(e.xp || 0);
  if (lvl === 1) { const leaders = rosterOf(def.id).filter((x) => x.roleId === role.id && (x.level || 0) >= 2).length; if (leaders >= 1) return { can: false, text: 'Der er allerede en Leder i rollen', xp, needXp }; }
  return { can: xp >= needXp, text: 'Forfrem til ' + LEVEL_NAMES[lvl + 1], xp, needXp };
}
function promoteEmployee(bizId, empId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.unlocked) return false;
  const e = rosterOf(bizId).find((x) => x.id === empId); if (!e) return false;
  const info = promoteInfo(e, def); if (!info.can) { sfx.deny(); return false; }
  e.level = empLevel(e) + 1;
  sfx.milestone();
  toast(`<div class="toast-ico">🎖️</div><div><b>${htmlEsc(e.name)} er forfremmet til ${LEVEL_NAMES[e.level]}</b><span>Løn: ${fmtMoney(empWage(e, roleOf(def, e.roleId)))}/time · produktivitet: ${Math.round(empEffort(e) * 100)} %.</span></div>`, 'mint');
  HUD.dirty = true; save(); return true;
}
function availableTasks(def) {
  const keys = ['counter', 'serve', 'cook', 'oven', 'sink', 'carry', 'clean', 'patrol', 'type', 'guard', 'manage', 'lift', 'spark', 'spray'];
  const ws = new Set((def.roles || []).map((r) => r.uni.ws));
  return keys.filter((k) => ws.has(k) || ['counter', 'clean', 'carry', 'manage'].includes(k));
}

/* ------------------------------ stock / orders ------------------------ */
function stockOf(bizId) {
  const S = GAME.state;
  if (!S.stock[bizId]) { const st = DATA3D.stockDefaults(DATA3D.byId[bizId]); st.orders = []; st.history = []; S.stock[bizId] = st; }
  const st = S.stock[bizId]; if (!st.orders) st.orders = []; if (!st.history) st.history = []; if (!st.items) st.items = {}; if (!st.auto) st.auto = {};
  return st;
}
function pendingQty(bizId, itemId) { let n = 0; for (const o of stockOf(bizId).orders) if (o.itemId === itemId) n += o.qty; return n; }
function stockTotalQty(bizId) { const def = DATA3D.byId[bizId]; const st = stockOf(bizId); let n = 0; for (const it of def.items) n += Math.max(0, st.items[it.id] || 0); return n; }
function stockUsed(bizId) { const st = stockOf(bizId); let n = 0; for (const o of st.orders) n += o.qty; return stockTotalQty(bizId) + n; }
function stockCapacityOf(bizId) { return DATA3D.stockCapacity(DATA3D.byId[bizId], stockOf(bizId).level || 0); }
function stockFree(bizId) { return stockCapacityOf(bizId) - stockUsed(bizId); }
function stockFill(bizId) { return Math.min(1, stockTotalQty(bizId) / Math.max(1, stockCapacityOf(bizId))); }
function itemStatusOf(it, qty) { if (qty <= 0.0001) return 'out'; if (qty <= it.red) return 'red'; if (qty <= it.reorder) return 'yellow'; return 'green'; }
function stockSupply(bizId) {
  const def = DATA3D.byId[bizId]; const st = stockOf(bizId); const crit = def.items.filter((it) => it.critical);
  if (!crit.length) return 1;
  let ok = 0; for (const it of crit) if ((st.items[it.id] || 0) > 0.0001) ok++;
  return ok / crit.length;
}
function missingCritical(bizId) { const def = DATA3D.byId[bizId]; const st = stockOf(bizId); return def.items.filter((it) => it.critical && (st.items[it.id] || 0) <= 0.0001); }
function stockWarnSummary() {
  let red = 0, yellow = 0;
  for (const def of BIZ) {
    if (!GAME.state.owned[def.id]) continue;
    const st = stockOf(def.id);
    for (const it of def.items) { if (!it.critical) continue; const s = itemStatusOf(it, st.items[it.id] || 0); if (s === 'out' || s === 'red') red++; else if (s === 'yellow') yellow++; }
  }
  return { red, yellow };
}
function buyStock(bizId, itemId, qty, isAuto) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return false;
  const it = def.items.find((i) => i.id === itemId); qty = Math.floor(Number(qty) || 0);
  if (!it || qty <= 0) return false;
  const free = stockFree(bizId);
  if (qty > free) {
    if (!isAuto && !GAME.simQuiet) { sfx.deny(); toast(`<div class="toast-ico">📦</div><div><b>Lageret er fuldt</b><span>Der er kun plads til ${free} enheder mere af ${it.name}. Opgrader lageret eller bestil færre.</span></div>`, 'red'); }
    return false;
  }
  const cost = Math.round(it.cost * qty * 100) / 100;
  if (S.bank + 1e-6 < cost) {
    if (!isAuto && !GAME.simQuiet) { sfx.deny(); toast(`<div class="toast-ico">💳</div><div><b>Ikke nok penge på kontoen</b><span>${qty} × ${it.name} koster ${fmtMoney(cost)} – du mangler ${fmtMoney(cost - S.bank)}.</span></div>`, 'red'); }
    return false;
  }
  S.bank -= cost; // lagerkøb = penge bundet i beholdning (registreres IKKE som udgift her)
  S.stats.invPurchases = (S.stats.invPurchases || 0) + cost;
  const st = stockOf(bizId);
  const eta = S.totalMinutes + DATA3D.STOCK_DELIVERY_MINUTES;
  st.orders.push({ id: 'o' + (GAME.orderSeq++), itemId, qty, cost, placedAt: S.totalMinutes, eta, auto: !!isAuto, status: 'pending' });
  if (isAuto) S.stats.autoOrders = (S.stats.autoOrders || 0) + 1;
  else {
    S.stats.ordersPlaced = (S.stats.ordersPlaced || 0) + 1; sfx.cash();
    if (!GAME.simQuiet) toast(`<div class="toast-ico">🚚</div><div><b>Bestilling sendt: ${qty} × ${it.name}</b><span>Pris ${fmtMoney(cost)} · forventet levering om ${DATA3D.STOCK_DELIVERY_MINUTES} min (kl. ${fmtHM(Math.floor(eta / 60) % 24, Math.floor(eta % 60))}).</span></div>`, 'teal');
  }
  HUD.dirty = true;
  return true;
}
function autoRestockBiz(bizId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return;
  const st = stockOf(bizId);
  for (const it of def.items) {
    if (!st.auto[it.id]) continue;
    const q = Math.max(0, st.items[it.id] || 0);
    if (q > it.reorder) continue;
    if (pendingQty(bizId, it.id) > 0) continue;
    let want = Math.max(it.autoQty, Math.ceil(it.start * 1.15 - q));
    want = Math.min(want, stockFree(bizId));
    if (want < 1) continue;
    const cost = Math.round(it.cost * want * 100) / 100;
    if (S.bank + 1e-6 < cost) continue;
    if (buyStock(bizId, it.id, want, true)) {
      if (!GAME.simQuiet && (GAME.lastAutoToastAt == null || performance.now() - GAME.lastAutoToastAt > 7000)) {
        GAME.lastAutoToastAt = performance.now();
        toast(`<div class="toast-ico">🔄</div><div><b>Auto-genbestilling</b><span>${def.name} bestilte ${want} × ${it.name} (${fmtMoney(cost)}).</span></div>`, 'teal');
      }
    }
  }
}
function autoRestockAll() { for (const def of BIZ) if (GAME.state.owned[def.id]) autoRestockBiz(def.id); }
function completeOrder(bizId, orderId, deliveredAt) {
  const S = GAME.state; const st = stockOf(bizId); const def = DATA3D.byId[bizId];
  const idx = st.orders.findIndex((o) => o.id === orderId); if (idx < 0) return null;
  const o = st.orders.splice(idx, 1)[0]; const it = def.items.find((i) => i.id === o.itemId);
  st.items[o.itemId] = Math.min(stockCapacityOf(bizId), (st.items[o.itemId] || 0) + o.qty);
  st.history.unshift({ id: o.id, itemId: o.itemId, name: it ? it.name : '?', qty: o.qty, cost: o.cost, auto: !!o.auto, placedAt: o.placedAt, deliveredAt: deliveredAt != null ? deliveredAt : S.totalMinutes });
  if (st.history.length > 18) st.history.length = 18;
  if (typeof W3D !== 'undefined' && W3D.refreshStockVisual) W3D.refreshStockVisual(bizId);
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
function checkStockAlerts() {
  // advarer når en vare bliver lav / næsten tom / udsolgt (grøn → gul → rød → grå)
  const S = GAME.state; const now = performance.now(); if (now - GAME.lastStockAlertAt < 2500) return;
  let msg = null;
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    const st = stockOf(def.id);
    for (const it of def.items) {
      const status = itemStatusOf(it, st.items[it.id] || 0);
      const prev = GAME.stockStatus[def.id + '|' + it.id];
      GAME.stockStatus[def.id + '|' + it.id] = status;
      if (!it.critical) continue; // valgfrie varer (fx Polermiddel) udløser ikke mangel-advarsler
      const rank = { green: 0, yellow: 1, red: 2, out: 3 };
      if (prev != null && rank[status] > rank[prev] && !msg) {
        const txt = status === 'out' ? 'er <b>udsolgt</b> – aktiviteten stoppes, indtil du bestiller mere!' : status === 'red' ? 'er <b>næsten tom</b>' : 'er ved at være <b>lav</b>';
        msg = { def, it, status, txt };
      }
    }
  }
  if (msg) {
    GAME.lastStockAlertAt = now;
    const ic = msg.status === 'out' ? '🚨' : '⚠️';
    toast(`<div class="toast-ico">${ic}</div><div><b>${msg.def.icon} ${msg.def.name}: ${msg.it.name} ${msg.txt}</b><span>Åbn telefonen (P) → 📦 Lager for at bestille mere${st_auto(msg.def.id, msg.it.id) ? ' – auto-genbestilling er slået til.' : ' – eller slå auto-genbestilling til.'}</span></div>`, msg.status === 'out' || msg.status === 'red' ? 'red' : 'teal');
  }
}
function st_auto(bizId, itemId) { return !!stockOf(bizId).auto[itemId]; }

/* ------------------------------ economy ------------------------------- */
// Salgsbonus: hvert manuelt solgte lemonade øger AL indkomst permanent med 2 % (lægges sammen).
const LEMON_SALE_BONUS = 0.02;
function incomeBonus() { return 1 + LEMON_SALE_BONUS * Math.max(0, GAME.state.lemonadeSales || 0); }
function bonusPct() { return Math.max(0, GAME.state.lemonadeSales || 0) * LEMON_SALE_BONUS * 100; }
function fmtPct(v) { return trimDec(v.toLocaleString('da-DK', { maximumFractionDigits: 2 })); }
function capacityOf(id, hour) {
  const S = GAME.state; const def = DATA3D.byId[id];
  if (!S.unlocked || !S.owned[id]) return 0;
  const h = (hour == null) ? dayInfo(S.totalMinutes).hour : hour;
  let cap = 0;
  for (const r of def.roles) {
    let units = 0;
    for (const e of rosterOf(id)) if (e.roleId === r.id && empOnShift(e, def, h)) units += empEffort(e);
    if (units > 0) cap += r.share * Math.min(units / r.need, 2);
  }
  return cap;
}
function wagesOf(id, hour) {
  const S = GAME.state; const def = DATA3D.byId[id];
  if (!S.unlocked || !S.owned[id]) return 0;
  const h = (hour == null) ? dayInfo(S.totalMinutes).hour : hour;
  let w = 0;
  for (const e of rosterOf(id)) { const role = roleOf(def, e.roleId); if (role && empOnShift(e, def, h)) w += empWage(e, role); }
  return w;
}
/* ------------------------------ Bilvask: per-bil model ---------------- */
// Hver bil, der kører ind gennem porten og bliver vasket, giver $120.
// Forbrug pr. bil: 1 Bilshampoo, 2 Vand, 1 Glasrens (alle $10/enhed = $40).
// Polermiddel er valgfrit: 1 stk. pr. bil → +20 % ($24 ekstra), så længe der er polermiddel på lager.
function carwashStaffFactor(cap) { return Math.min(1.5, 0.35 + 0.65 * Math.min(1, Math.max(0, cap) / 0.95) + 0.30 * Math.max(0, Math.min(2, cap) - 1)); }
function carwashCanWash() {
  const st = stockOf('carwash'); const needs = DATA3D.byId.carwash.perCar.needs;
  for (const iid in needs) if ((st.items[iid] || 0) + 1e-9 < needs[iid]) return false;
  return true;
}
function carwashPolishAvailable() { const st = stockOf('carwash'); const pc = DATA3D.byId.carwash.perCar; return (st.items[pc.polish.itemId] || 0) + 1e-9 >= pc.polish.qty; }
// Forventet antal biler pr. time og indtjening (bruges til visning, offline-beregning og skip nat)
function carwashExpected(hour, limitByStock) {
  const def = DATA3D.byId.carwash; const pc = def.perCar; const d = def.dNorm[hour];
  const cap = capacityOf('carwash', hour); const factor = carwashStaffFactor(cap);
  if (d <= 0) return { open: false, cars: 0, rev: 0, cogs: 0, polishCars: 0, cap, factor };
  let cars = def.baseCarsPerHour * d * factor;
  const st = stockOf('carwash'); const needs = pc.needs;
  if (limitByStock) for (const iid in needs) cars = Math.min(cars, Math.max(0, st.items[iid] || 0) / needs[iid]);
  const polishQty = pc.polish.qty; const polishStock = Math.max(0, st.items[pc.polish.itemId] || 0);
  const polishCars = Math.min(cars, polishStock / polishQty);
  const base = incomeBonus();
  const rev = cars * pc.revenue * base + polishCars * pc.revenue * pc.bonus * base;
  let cogs = 0;
  for (const iid in needs) { const it = def.items.find((x) => x.id === iid); cogs += cars * needs[iid] * it.cost; }
  if (polishCars > 0) { const pit = def.items.find((x) => x.id === pc.polish.itemId); cogs += polishCars * polishQty * pit.cost; }
  return { open: true, cars, rev, cogs, polishCars, cap, factor };
}
function ratesFor(id, hour) {
  const S = GAME.state; const def = DATA3D.byId[id]; if (!S.owned[id]) return null;
  const open = DATA3D.isOpenAt(def, hour); const d = def.dNorm[hour];
  if (def.perCar) {
    // Bilvask: indtægten kommer pr. bil (ikke som en fast timeomsætning)
    const cap = capacityOf(id, hour); const wages = open ? wagesOf(id, hour) : 0;
    const canDo = carwashCanWash(); const e = carwashExpected(hour, false);
    const cars = (open && canDo) ? e.cars : 0; const rev = (open && canDo) ? e.rev : 0; const cogs = (open && canDo) ? e.cogs : 0;
    const expenses = wages + cogs + def.fixed; const net = rev - expenses;
    return { open, d, cap, rev, trickle: 0, bonus: incomeBonus(), supply: canDo ? 1 : 0, flow: cars, cars, polishCars: (open && canDo) ? e.polishCars : 0, wages, cogs, variable: cogs, fixed: def.fixed, expenses, net, autoRev: rev, perCar: true };
  }
  const cap = capacityOf(id, hour); const wages = open ? wagesOf(id, hour) : 0;
  const supply = stockSupply(id); const bonus = incomeBonus();
  const flow = open ? (cap > 0.001 ? cap : DATA3D.PASSIVE_MANUAL_FACTOR) : 0;
  let rev = 0, trickle = 0, autoRev = 0;
  if (open) {
    if (cap > 0.001) { autoRev = def.revenue * d * cap; rev = autoRev * bonus * supply; }
    else { trickle = def.revenue * d * DATA3D.PASSIVE_MANUAL_FACTOR * bonus * supply; rev = trickle; }
  }
  const cogs = def.cogsRef * d * flow * supply;
  const expenses = wages + cogs + def.fixed; const net = rev - expenses;
  return { open, d, cap, rev, trickle, bonus, supply, flow, wages, cogs, variable: cogs, fixed: def.fixed, expenses, net, autoRev };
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
    owned[def.id] = !!S.owned[def.id]; capacity[def.id] = capacityOf(def.id, hour); open[def.id] = DATA3D.isOpenAt(def, hour);
    const active = activeEmployees(def.id, hour); hired[def.id] = rosterOf(def.id).length;
    const cnt = {}; const list = [];
    for (const e of active) {
      cnt[e.roleId] = (cnt[e.roleId] || 0) + 1;
      const role = roleOf(def, e.roleId); if (!role) continue;
      list.push({ id: e.id, name: e.name, roleId: e.roleId, task: e.task || role.uni.ws, level: empLevel(e) });
    }
    staff[def.id] = cnt; activeStaff[def.id] = list;
  }
  // Bilvask: levende biler i 3D (ankomstinterval, vasketid, polermiddel-status)
  const cwDef = DATA3D.byId.carwash; const cwCap = capacityOf('carwash', hour); const cwFactor = carwashStaffFactor(cwCap); const cwD = cwDef.dNorm[hour];
  const cwCarsPerHour = cwDef.baseCarsPerHour * cwD * cwFactor;
  const cwWashers = activeEmployees('carwash', hour).filter((e) => e.roleId === 'washer').length;
  const carwash = {
    owned: !!S.owned.carwash, open: DATA3D.isOpenAt(cwDef, hour), canWash: !!S.owned.carwash && carwashCanWash(),
    interval: cwCarsPerHour > 0.05 ? DATA3D.SECONDS_PER_GAME_HOUR / cwCarsPerHour : 999, // sekunder mellem biler
    washTime: Math.max(4.0, 7.2 - 1.1 * Math.min(2, cwWashers)), carsPerHour: cwCarsPerHour, polish: carwashPolishAvailable(), dNorm: cwD
  };
  return {
    player, unlocked: S.unlocked, owned, open, staff, hired, activeStaff, capacity, carwash,
    lemonadeOpen: open.lemonade, lemonadeStaff: staff.lemonade || {}, lemonadeDemand: DATA3D.byId.lemonade.dNorm[hour]
  };
}

function applyNet(amount, hour, id) {
  GAME.state.bank += amount; GAME.state.totalEarned += Math.max(0, amount);
  if (GAME.hourLedger && id) { const l = GAME.hourLedger[id] || (GAME.hourLedger[id] = { rev: 0, exp: 0, net: 0, cogs: 0, wages: 0, purchases: 0 }); l.net += amount; }
}
function accrueHour(hour, dHours, offlineSim) {
  const S = GAME.state;
  for (const def of BIZ) {
    if (!S.owned[def.id]) continue;
    const r = ratesFor(def.id, hour);
    const st = stockOf(def.id);
    if (def.perCar) {
      // Bilvask: i live-drift kommer indtægterne fra de rigtige biler, der kører gennem porten (W3D.hooks.carwashComplete).
      // Her i live-drift trækkes kun løn og faste udgifter. Ved offline-beregning / skip nat simuleres de forventede biler.
      let rev = 0, cogs = 0;
      if (offlineSim && r.open && dHours > 0) {
        const e = carwashExpected(hour, true); const pc = def.perCar; const needs = pc.needs;
        const cars = e.cars * dHours;
        if (cars > 0) {
          for (const iid in needs) st.items[iid] = Math.max(0, (st.items[iid] || 0) - cars * needs[iid]);
          const polishQty = pc.polish.qty; const polishStock = Math.max(0, st.items[pc.polish.itemId] || 0);
          const polishCars = Math.min(cars, polishStock / polishQty);
          st.items[pc.polish.itemId] = Math.max(0, polishStock - polishCars * polishQty);
          let c = 0; for (const iid in needs) c += cars * needs[iid] * def.items.find((x) => x.id === iid).cost;
          if (polishCars > 0) c += polishCars * polishQty * def.items.find((x) => x.id === pc.polish.itemId).cost;
          cogs = c; rev = cars * pc.revenue * incomeBonus() + polishCars * pc.revenue * pc.bonus * incomeBonus();
          S.stats.carwashCars = (S.stats.carwashCars || 0) + cars;
        }
      }
      const net = rev - (r.wages + r.fixed) * dHours - cogs;
      S.bank += net; if (net > 0) S.totalEarned += net;
      const lcw = GAME.hourLedger[def.id] || (GAME.hourLedger[def.id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
      lcw.rev += rev; lcw.exp += (r.wages + r.fixed) * dHours + cogs; lcw.net += net; if (r.open) lcw.openHours += dHours;
      lcw.cogs = (lcw.cogs || 0) + cogs; lcw.wages = (lcw.wages || 0) + r.wages * dHours;
      S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogs;
      continue;
    }
    let actualCogs = 0;
    if (r.open && dHours > 0 && r.flow > 0) {
      for (const it of def.items) {
        const want = it.use * r.d * r.flow * r.supply * dHours;
        if (want <= 0) continue;
        const q = Math.max(0, st.items[it.id] || 0); const used = Math.min(q, want);
        st.items[it.id] = Math.max(0, q - used); actualCogs += used * it.cost;
      }
    }
    const net = (r.rev - r.wages - r.fixed) * dHours - actualCogs;
    S.bank += net; if (net > 0) S.totalEarned += net;
    const l = GAME.hourLedger[def.id] || (GAME.hourLedger[def.id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
    l.rev += r.rev * dHours; l.exp += (r.wages + r.fixed) * dHours + actualCogs; l.net += net; if (r.open) l.openHours += dHours;
    l.cogs = (l.cogs || 0) + actualCogs; l.wages = (l.wages || 0) + r.wages * dHours;
    S.stats.cogsTotal = (S.stats.cogsTotal || 0) + actualCogs;
  }
  // Erfaring til medarbejdere på vagt, mens virksomheden har åbent
  if (dHours > 0 && S.unlocked) {
    for (const def of BIZ) {
      if (!S.owned[def.id] || !DATA3D.isOpenAt(def, hour)) continue;
      for (const e of rosterOf(def.id)) if (empOnShift(e, def, hour)) e.xp = (e.xp || 0) + dHours * 60;
    }
  }
}
function finishHourReport(boundaryMin) {
  const S = GAME.state; const L = GAME.hourLedger; let total = 0, rev = 0, cogs = 0;
  for (const id in L) { total += L[id].net; rev += L[id].rev; cogs += L[id].cogs || 0; }
  S.hourLedger = {};
  const hh = Math.floor(boundaryMin / 60) % 24;
  if (Object.keys(L).length && GAME.started && !GAME.simQuiet) {
    const pos = total >= 0;
    toast(`<div class="toast-ico">${pos ? '🏦' : '⚠️'}</div><div><b>Timeafregning kl. ${String(hh).padStart(2, '0')}:00</b><span>Omsætning ${fmtMoney(rev)} · vareforbrug ${fmtMoney(cogs)} · netto <b>${fmtSigned(total)}</b> ført på kontoen</span></div>`, pos ? 'teal' : 'red');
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
    autoRestockAll();
    if (offline) finalizeOrdersUntil(S.totalMinutes); else checkLiveDeliveries();
    if (S.totalMinutes >= nextB - 1e-7) { S.totalMinutes = nextB; finishHourReport(nextB); }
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
    if (w !== W3D.env.weather) { W3D.setWeather(w); if (GAME.started && S.totalMinutes > 600) { /* subtle weather toast */ if (w === 'rain') toast('<div class="toast-ico">🌧️</div><div><b>Det begynder at regne i New York</b><span>Gaderne bliver våde – og byen skifter stemning.</span></div>', 'teal'); } }
  }
}
function simulateOffline(elapsedMs) {
  const S = GAME.state;
  const deltaMin = Math.min((elapsedMs / 1000) * (60 / DATA3D.SECONDS_PER_GAME_HOUR), DATA3D.OFFLINE_CAP_HOURS * 60);
  if (!(deltaMin > 0.5)) return { gain: 0, gameMinutes: 0, realSeconds: elapsedMs / 1000 };
  const before = S.bank; let cur = S.totalMinutes; const end = cur + deltaMin; let guard = 0;
  const wasQuiet = GAME.simQuiet; GAME.simQuiet = true;
  while (cur < end - 1e-6 && guard++ < 260) {
    const nextB = (Math.floor(cur / 60 + 1e-9) + 1) * 60; const step = Math.min(end, nextB) - cur; const hour = Math.floor(cur / 60) % 24;
    accrueHour(hour, step / 60, true); cur += step; S.totalMinutes = cur;
    autoRestockAll(); finalizeOrdersUntil(cur);
  }
  GAME.simQuiet = wasQuiet;
  // leverancer, der stadig var på vej i 3D-verdenen, gøres færdige uden for skærmen
  for (const def of BIZ) { if (!S.owned[def.id]) continue; for (const o of stockOf(def.id).orders.slice()) { if (o.status === 'truck' || o.status === 'unloading') completeOrder(def.id, o.id, Math.max(o.eta, end)); } }
  S.totalMinutes = end; GAME.hourLedger = {}; GAME.lastHour = null;
  refreshAllStockVisuals();
  if (typeof W3D !== 'undefined' && W3D.resetCarwash) W3D.resetCarwash(); // undgå dobbeltbetaling for en bil, der stod midt i vasken
  return { gain: S.bank - before, gameMinutes: deltaMin, realSeconds: elapsedMs / 1000, capped: (elapsedMs / 1000) * 1.2 > DATA3D.OFFLINE_CAP_HOURS * 60 };
}

/* ------------------------------ skip natten --------------------------- */
// Knappen vises kun om natten / når butikkerne har lukket (kl. 20:00–06:59) – og er helt valgfri.
// Den gemmer spillet og regner natten igennem til næste morgen kl. 08:00 (løn, vareforbrug, faste udgifter, auto-indkøb og leverancer).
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
  const before = S.bank;
  // ---- regn natten igennem (samme motor som offline-beregningen), uden toast-spam ----
  const wasQuiet = GAME.simQuiet; GAME.simQuiet = true;
  let cur = startMin, guard = 0;
  while (cur < target - 1e-6 && guard++ < 80) {
    const nextB = (Math.floor(cur / 60 + 1e-9) + 1) * 60; const step = Math.min(target, nextB) - cur; const hour = Math.floor(cur / 60) % 24;
    accrueHour(hour, step / 60, true); cur += step; S.totalMinutes = cur;
    autoRestockAll(); finalizeOrdersUntil(cur);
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
  toast(`<div class="toast-ico">🌅</div><div><b>Godmorgen – natten er sprunget over! Dag ${nd.day} kl. ${fmtHM(nd.hour, nd.minute)}</b><span>Spillet blev gemt. Byen har regnet løn, vareforbrug, faste udgifter, auto-indkøb og leverancer for ${fmtPlain(hours, 1)} timer: netto <b>${fmtSigned(gain)}</b>. Butikkerne åbner igen – god fornøjelse!</span></div>`, gain >= 0 ? 'teal' : 'red');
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
  const promptEl = $('interactPrompt'), txtEl = $('interactText'), cross = $('crosshair');
  if (!GAME.started || GAME.phoneOpen || GAME.modalOpen) { promptEl.classList.add('hidden'); currentInteract = null; currentTalk = null; cross.classList.remove('hot'); return; }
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

/* ------------------------------ player actions ------------------------ */
function manualValueFor(id) { const def = DATA3D.byId[id]; return Math.max(1, DATA3D.manualValue(def, dayInfo(GAME.state.totalMinutes).hour) * incomeBonus()); }
function manualWork(id) {
  const S = GAME.state; const def = DATA3D.byId[id];
  if (!S.owned[id] || def.noManual) return; // Bilvask tjener penge pr. bil – ikke ved at trykke på en knap
  const now = performance.now(); if (now - (workCd[id] || 0) < 420) return;
  const hour = dayInfo(S.totalMinutes).hour;
  if (!DATA3D.isOpenAt(def, hour)) { toast(`<div class="toast-ico">🌙</div><div><b>${def.name} har lukket</b><span>Åbningstid: ${DATA3D.hoursText(def)}</span></div>`, 'red'); sfx.deny(); return; }
  // Udsolgte nødvendige varer stopper det manuelle arbejde
  const missing = missingCritical(id);
  if (missing.length) {
    if (now - (workCd[id] || 0) > 900) {
      const nm = missing.slice(0, 3).map((it) => it.name).join(', ') + (missing.length > 3 ? ' m.fl.' : '');
      toast(`<div class="toast-ico">📦</div><div><b>${def.name} mangler varer: ${nm}</b><span>Udsolgt af nødvendige varer – aktiviteten er stoppet. Bestil mere på lageret (P → 📦 Lager).</span></div>`, 'red');
      sfx.deny();
    }
    return;
  }
  if (id === 'lemonade') {
    if (!W3D.serveLemonadeCustomer()) { if (now - (workCd[id] || 0) > 900) { sfx.deny(); } return; }
  }
  workCd[id] = now;
  const val = manualValueFor(id);
  // Forbrug af varer til den manuelle opgave (ca. 24 aktive minutter) – registreres som vareforbrug
  const st = stockOf(id); let cogsCost = 0;
  for (const it of def.items) {
    const want = it.use * 0.4; if (want <= 0) continue;
    const q = Math.max(0, st.items[it.id] || 0); const used = Math.min(q, want);
    st.items[it.id] = Math.max(0, q - used); cogsCost += used * it.cost;
  }
  S.bank += val - cogsCost; S.totalEarned += val; S.manualClicks++;
  S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogsCost;
  const hl = GAME.hourLedger[id] || (GAME.hourLedger[id] = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
  hl.rev += val; hl.cogs = (hl.cogs || 0) + cogsCost; hl.exp += cogsCost; hl.net += val - cogsCost;
  floatText('+' + fmtMoney(val), id === 'lemonade' ? '' : 'blue');
  if (id === 'lemonade') {
    // Hvert solgt lemonade hæver indkomsten med 2 % fra og med næste salg
    S.lemonadeSales = (S.lemonadeSales || 0) + 1;
    floatText('🍋 +2 % indkomst · nu +' + fmtPct(bonusPct()) + ' %', 'green', 0);
    if (S.manualClicks >= 1 && (S.lemonadeSales === 1 || S.lemonadeSales % 10 === 0)) {
      toast(`<div class="toast-ico">🍋</div><div><b>Salgsbonus: +${fmtPct(bonusPct())} % indkomst</b><span>${S.lemonadeSales}. lemonade solgt – al din indkomst (salg, automatisk omsætning og manuelt arbejde) er nu ${fmtPlain(incomeBonus(), 2)}× større. Bonussen fortsætter med +2 % for hvert lemonade, du sælger.</span></div>`, 'mint');
    }
  } else floatText(def.manualName + ' ✓', 'green', 0);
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
  S.bank -= def.price;
  S.owned[id] = true; if (!S.staff[id]) S.staff[id] = {}; if (!S.roster[id]) S.roster[id] = [];
  stockOf(id); // sikr at lageret har startbeholdning, auto-genbestilling og ordrelister
  W3D.setOwned(id, true);
  if (W3D.refreshStockVisual) W3D.refreshStockVisual(id);
  sfx.purchase();
  toast(`<div class="toast-ico">${def.icon}</div><div><b>${def.name} er din!</b><span>Betalt med forretningskortet: ${fmtMoney(def.price)}. Gå ind og se den – eller åbn telefonen (P) for personale og lager.</span></div>`, 'mint');
  floatText('🎉 ' + def.name + ' åbnet!', 'big', 0);
  checkMilestones();
  if (id === UNLOCK_BIZ && !S.unlocked) {
    S.unlocked = true;
    setTimeout(() => {
      if (GAME.phoneOpen) closePhone(false);
      showModal(`<div class="badge">🎉 Nyt system låst op</div><h2>Medarbejdersystemet er åbent!</h2><p class="story">Du ejer nu <b>Bilvask</b> – og dermed er hele personalesystemet låst op permanent. Åbn telefonen (<b>P</b>) og vælg appen <b>👥 Personale</b> for at ansætte, forfremme og administrere medarbejdere i <b>alle</b> virksomheder, du ejer – fra lemonadeboden til banken.</p><ul class="how"><li><span>👥</span><div><b>Administration:</b> Tryk <b>P</b> → <b>Personale</b> → vælg virksomhed. Ansæt nye medarbejdere, se løn, produktivitet og erfaring, tildel opgaver og vagter, forfrem til Leder eller fyr dem.</div></li><li><span>📦</span><div><b>Lager & indkøb:</b> Under <b>📦 Lager</b> bestiller du varer (10, 25, 50, 100 eller selvvalgt antal). Leverancer ankommer med lastbil til virksomheden, og medarbejderne aflæsser dem. Hvert salg bruger varer – udsolgte varer stopper driften.</div></li></ul><button class="cta" data-mact="close" type="button">Fedt – vis mig telefonen!</button>`);
      sfx.unlock();
    }, 900);
  }
  if (ownedCount() === BIZ.length && !S.won) {
    S.won = true;
    setTimeout(() => { if (GAME.phoneOpen) closePhone(false); showWinModal(); }, 1300);
  }
  if (GAME.phoneOpen) renderPhone();
  save();
  return true;
}
function changeStaff(bizId, roleId, delta) {
  // Ansæt (+1) eller fyr (−1) én medarbejder i en rolle – opretter/fjerner en konkret person i rostret
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return;
  if (!S.unlocked) { sfx.deny(); toast(`<div class="toast-ico">🔒</div><div><b>Medarbejdersystemet er låst</b><span>Køb <b>Bilvask</b> for at låse medarbejdersystemet op.</span></div>`, 'red'); return; }
  const role = roleOf(def, roleId); if (!role) return;
  const roster = rosterOf(bizId);
  if (delta > 0) {
    const count = roster.filter((e) => e.roleId === roleId).length;
    if (count >= role.max) return;
    const e = makeEmployee(def, role); roster.push(e); syncHiredCounts();
    sfx.tone(520, 0.06, 'triangle', 0.03, 0, 700);
    toast(`<div class="toast-ico">🧑‍💼</div><div><b>${htmlEsc(e.name)} er ansat som ${role.name}</b><span>Løn ${fmtMoney(empWage(e, role))}/time · vagt: Hele åbningstiden. Ret opgaver, vagter og forfremmelser under Medarbejdere.</span></div>`, 'mint');
  } else {
    const idx = roster.map((e) => e.roleId).lastIndexOf(roleId); if (idx < 0) return;
    const e = roster.splice(idx, 1)[0]; syncHiredCounts();
    sfx.tone(420, 0.07, 'triangle', 0.028, 0, 300);
    toast(`<div class="toast-ico">👋</div><div><b>${htmlEsc(e.name)} er fyret fra rollen som ${role.name}</b><span>Stillingen er ledig.</span></div>`, 'teal');
  }
  checkMilestones(); HUD.dirty = true; save();
  if (GAME.phoneOpen) renderPhone();
}
function fireEmployee(bizId, empId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.unlocked) return;
  const roster = rosterOf(bizId); const idx = roster.findIndex((e) => e.id === empId); if (idx < 0) return;
  const e = roster.splice(idx, 1)[0]; const role = roleOf(def, e.roleId); syncHiredCounts();
  sfx.tone(420, 0.07, 'triangle', 0.028, 0, 300);
  toast(`<div class="toast-ico">👋</div><div><b>${htmlEsc(e.name)} er fyret</b><span>${role ? role.name : 'Stillingen'} er ledig igen.</span></div>`, 'teal');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
}
function setEmployeeTask(bizId, empId, task) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.unlocked || !TASK_LABELS[task]) return;
  const e = rosterOf(bizId).find((x) => x.id === empId); if (!e) return;
  e.task = task; sfx.ui();
  toast(`<div class="toast-ico">📋</div><div><b>${htmlEsc(e.name)} · ny opgave: ${TASK_LABELS[task]}</b><span>Medarbejderen skifter arbejdsstation, næste gang virksomheden er åben.</span></div>`, 'teal');
  save(); if (GAME.phoneOpen) renderPhone();
}
function setEmployeeShift(bizId, empId, shift) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.unlocked || !SHIFT_KEYS.includes(shift)) return;
  const e = rosterOf(bizId).find((x) => x.id === empId); if (!e) return;
  e.shift = shift; const r = empShiftRange(e, def);
  sfx.ui();
  toast(`<div class="toast-ico">🕒</div><div><b>${htmlEsc(e.name)} · ny arbejdstid: ${SHIFT_LABELS[shift]}</b><span>Arbejder kl. ${String(r.s).padStart(2, '0')}:00–${String(r.e % 24 === 0 && r.e === 24 ? 24 : r.e).padStart(2, '0')}:00. Løn og bemanding følger vagten.</span></div>`, 'teal');
  save(); if (GAME.phoneOpen) renderPhone();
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
    // Medarbejdersystemet låses op ved Bilvask; gamle gemninger med unlocked bevarer unlock
    S.unlocked = !!p.unlocked || !!S.owned[UNLOCK_BIZ];
    GAME.state = S; // så makeEmployee/sync kan bruge den nye tilstand under migreringen
    // ---- medarbejdere / roster ----
    let maxEmp = 0;
    if (p.roster && typeof p.roster === 'object') {
      for (const def of BIZ) {
        const arr = Array.isArray(p.roster[def.id]) ? p.roster[def.id] : [];
        const list = [];
        for (const rawE of arr) {
          if (!rawE || typeof rawE !== 'object') continue;
          const role = roleOf(def, rawE.roleId); if (!role) continue;
          const id = String(rawE.id || ('e' + (++maxEmp)));
          const m = /^e(\d+)$/.exec(id); if (m) maxEmp = Math.max(maxEmp, Number(m[1]));
          const effort = clamp(num(rawE.effort, 0.95), 0.6, 1.3);
          const lvl = clamp(Math.floor(num(rawE.level, role.mgr ? 2 : 0)), 0, 2);
          const task = (typeof rawE.task === 'string' && TASK_LABELS[rawE.task]) ? rawE.task : role.uni.ws;
          const shift = SHIFT_KEYS.includes(rawE.shift) ? rawE.shift : 'full';
          list.push({ id, name: String(rawE.name || 'Medarbejder').slice(0, 24), roleId: role.id, level: role.mgr ? 2 : lvl, task, shift, effort, xp: Math.max(0, num(rawE.xp, 0)), hiredAt: num(rawE.hiredAt, 0) });
        }
        S.roster[def.id] = list.slice(0, def.roles.reduce((a, r) => a + r.max, 0));
      }
    } else if (p.staff) {
      // migrering fra ældre gemning (kun antal pr. rolle)
      for (const def of BIZ) {
        for (const role of def.roles) {
          const n = clamp(Math.floor(num(p.staff[def.id] && p.staff[def.id][role.id], 0)), 0, role.max);
          for (let i = 0; i < n; i++) { const e = makeEmployee(def, role); e.xp = role.mgr ? 600 : 60; S.roster[def.id].push(e); }
        }
      }
    }
    // ---- lager / indkøb ----
    let maxOrder = 0;
    if (p.stock && typeof p.stock === 'object') {
      for (const def of BIZ) {
        const ps = p.stock[def.id]; if (!ps || typeof ps !== 'object') continue;
        // Har varelisten ændret sig (fx Bilvask før ombygningen til 3 varer + polermiddel), så start med de nye standardbeholdninger
        const psItems = ps.items && typeof ps.items === 'object' ? ps.items : {};
        const psKeys = Object.keys(psItems);
        if (!def.items.every((it) => typeof psItems[it.id] === 'number') || !psKeys.every((k) => def.items.some((it) => it.id === k))) continue;
        const st = S.stock[def.id];
        st.level = clamp(Math.floor(num(ps.level, 0)), 0, def.stockUpgradeMax);
        for (const it of def.items) {
          st.items[it.id] = Math.max(0, num(ps.items && ps.items[it.id], it.start));
          st.auto[it.id] = (ps.auto && typeof ps.auto[it.id] === 'boolean') ? ps.auto[it.id] : (it.autoDefault !== false);
        }
        if (Array.isArray(ps.orders)) for (const o of ps.orders) {
          if (!o || !def.items.some((i) => i.id === o.itemId)) continue;
          const id = String(o.id || 'o0'); const m = /^o(\d+)$/.exec(id); if (m) maxOrder = Math.max(maxOrder, Number(m[1]));
          st.orders.push({ id, itemId: o.itemId, qty: Math.max(1, Math.floor(num(o.qty, 1))), cost: Math.max(0, num(o.cost, 0)), placedAt: num(o.placedAt, S.totalMinutes), eta: num(o.eta, S.totalMinutes + 10), auto: !!o.auto, status: 'pending' });
        }
        if (Array.isArray(ps.history)) st.history = ps.history.filter((h) => h && typeof h === 'object').slice(0, 18).map((h) => ({ id: String(h.id || ''), itemId: h.itemId, name: String(h.name || ''), qty: num(h.qty, 0), cost: num(h.cost, 0), auto: !!h.auto, placedAt: num(h.placedAt, 0), deliveredAt: num(h.deliveredAt, 0) }));
      }
    }
    if (p.stats && typeof p.stats === 'object') {
      S.stats.invPurchases = num(p.stats.invPurchases, 0); S.stats.cogsTotal = num(p.stats.cogsTotal, 0);
      S.stats.autoOrders = num(p.stats.autoOrders, 0); S.stats.ordersPlaced = num(p.stats.ordersPlaced, 0);
    }
    GAME.empSeq = Math.max(1, maxEmp + 1); GAME.orderSeq = Math.max(1, maxOrder + 1);
    if (p.milestones) for (const m of DATA3D.MILESTONES) if (p.milestones[m.id]) S.milestones[m.id] = true;
    S.px = num(p.px, SPAWN.x); S.pz = num(p.pz, SPAWN.z); S.yaw = num(p.yaw, SPAWN.yaw); S.pitch = num(p.pitch, SPAWN.pitch);
    syncHiredCounts();
    return { state: S, lastSeen: num(p.lastSeen, Date.now()), started: !!p.started };
  } catch (e) { return null; }
}
function resetGame() {
  GAME.state = freshState(); sfx.muted = false; if (sfx.master) sfx.master.gain.value = 0.55;
  GAME.empSeq = 1; GAME.orderSeq = 1; GAME.staffBiz = null; GAME.stockBiz = null; GAME.stockStatus = {};
  for (const b of BIZ) W3D.setOwned(b.id, false);
  // clear any interior NPCs
  for (const b of W3D.buildingList) { b.empSig = ''; for (const e of b.empNpcs) b.interior.remove(e.p.group); b.empNpcs = []; for (const c of b.custNpcs) b.interior.remove(c.p.group); b.custNpcs = []; if (b.doorOpen) toggleDoor(b); }
  if (W3D.lemonade) { for (const c of W3D.lemonade.customers) scene.remove(c.p.group); W3D.lemonade.customers = []; }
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
function renderPhone() {
  const S = GAME.state; if (!GAME.phoneOpen) return;
  const di = dayInfo(S.totalMinutes); const p = di.hour;
  $('phoneClock').textContent = 'Dag ' + di.day + ' · ' + fmtHM(di.hour, di.minute);
  $('phoneBank').textContent = fmtMoney(S.bank);
  document.querySelectorAll('.phone-apps button').forEach((b) => {
    b.classList.toggle('active', b.dataset.app === GAME.app);
    if (b.dataset.app === 'staff') b.classList.toggle('locked', !S.unlocked);
  });
  const body = $('phoneBody');
  const prevScroll = body.scrollTop;
  if (GAME.app === 'biz') body.innerHTML = phoneBizHTML();
  else if (GAME.app === 'staff') body.innerHTML = phoneStaffHTML();
  else if (GAME.app === 'stock') body.innerHTML = phoneStockHTML();
  else body.innerHTML = phoneOverviewHTML();
  body.scrollTop = prevScroll;
  // disable buy buttons dynamically
  body.querySelectorAll('button[data-buy]').forEach((b) => { const def = DATA3D.byId[b.dataset.buy]; b.disabled = S.bank + 1e-6 < def.price; });
}
function phoneBizHTML() {
  const S = GAME.state, di = dayInfo(S.totalMinutes), hour = di.hour, next = nextMilestone();
  let html = `<div class="ph-card"><h3>🏢 Dine virksomheder</h3><p>Køb nye forretninger med forretningskortet – eller gå hen til bygningen og tryk <b>E</b> ved døren. <b>Medarbejdersystemet</b> låses op permanent, når du køber <b>Bilvask</b> (virksomhed nr. 2).</p></div><div class="ph-list">`;
  let totalNet = 0;
  const rows = BIZ.map((def) => {
    const owned = !!S.owned[def.id]; const st = S.staff[def.id];
    if (owned) {
      const r = ratesFor(def.id, hour); const open = r.open; const cap = r.cap; const on = DATA3D.isOpenAt(def, hour);
      let avg = 0; for (let h = 0; h < 24; h++) avg += ratesFor(def.id, h).net; avg /= 24; totalNet += avg;
      const status = owned && on ? (cap > 0.001 ? 'Åben · bemanding ' + Math.round(cap * 100) + ' %' : 'Åben · ' + (S.unlocked ? 'ingen på vagt – du arbejder selv' : 'du arbejder selv')) : 'Lukket';
      const sc = stockStatusCounts(def);
      const stBadge = sc.red ? `<span class="pill red">📦 ${sc.red} mangler</span>` : sc.yellow ? `<span class="pill yellow">📦 ${sc.yellow} lave</span>` : `<span class="pill green">📦 Lager OK</span>`;
      return `<div class="biz-row owned">
        <span class="bi-ico" style="background:${def.color}22;border-color:${def.color}66">${def.icon}</span>
        <div class="bi-main"><b>${def.name}</b><small><span class="dot ${on ? 'dot-open' : 'dot-closed'}"></span>${status} · ${DATA3D.hoursText(def)}</small><small>Netto (gns.): <b style="color:${avg >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(avg)}/time</b>${def.id === 'lemonade' ? ` · 🍋 Salgsbonus <b style="color:#ffe08a">+${fmtPct(bonusPct())} %</b>` : ''}${def.id === 'carwash' ? ` · 🚗 <b style="color:#9adcff">$120 pr. bil</b>${carwashPolishAvailable() ? ' · 🧴 +20 % aktiv' : ''}` : ''}</small><small>${stBadge}</small></div>
        <div class="bi-side"><b style="color:#8ff0b5">EJET</b><small style="font-size:10px;color:#8fa3c8">${next && next.goal.biz === def.id ? 'Næste mål ✓' : ''}</small></div>
      </div>`;
    }
    const can = S.bank + 1e-6 >= def.price;
    return `<div class="biz-row">
      <span class="bi-ico" style="background:${def.color}18;border-color:${def.color}55;filter:grayscale(0.4)">${def.icon}</span>
      <div class="bi-main"><b>${def.name}</b><small>${def.tag} · 🕒 ${DATA3D.hoursText(def)}</small><small>${def.desc}</small></div>
      <div class="bi-side"><b style="color:#ffcf5c">${fmtMoney(def.price)}</b><button class="btn btn-buy" type="button" data-buy="${def.id}" ${can ? '' : 'disabled'}>💳 Køb</button></div>
    </div>`;
  }).join('');
  html += rows + '</div>';
  html += `<div class="staff-total"><span>Portefølje: ${ownedCount()} / ${BIZ.length} virksomheder</span><span>Netto i alt (gns.): ${fmtSigned(totalNet)}/time</span></div>`;
  return html;
}
function stockStatusCounts(def) {
  const st = stockOf(def.id); let red = 0, yellow = 0;
  for (const it of def.items) { const s = itemStatusOf(it, st.items[it.id] || 0); if (s === 'out' || s === 'red') red++; else if (s === 'yellow') yellow++; }
  return { red, yellow };
}
function fmtQty(v) { v = Math.max(0, Number(v) || 0); return v >= 100 ? NF0.format(Math.round(v)) : trimDec(v.toLocaleString('da-DK', { maximumFractionDigits: 1 })); }
function availableTasksFor(bizId, def) {
  if (bizId === 'lemonade') return ['counter', 'carry'];
  const b = W3D.buildings[bizId]; const keys = b && b.workSpots ? Object.keys(b.workSpots) : [];
  const banned = { break: 1, customers: 1, counterFront: 1, seat: 1 };
  const list = keys.filter((k) => !banned[k] && TASK_LABELS[k]);
  for (const r of def.roles) if (!list.includes(r.uni.ws) && TASK_LABELS[r.uni.ws]) list.push(r.uni.ws);
  return list;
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
  return `<div class="chip-row">` + BIZ.filter((d) => GAME.state.owned[d.id]).map((d) => {
    const w = warnFn ? (warnFn(d) || '') : '';
    return `<button type="button" class="chip ${d.id === activeId ? 'active' : ''}" ${attr}="${d.id}">${d.icon} ${htmlEsc(d.short)}${w}</button>`;
  }).join('') + `</div>`;
}
function upgradeStock(bizId) {
  const S = GAME.state; const def = DATA3D.byId[bizId]; if (!def || !S.owned[bizId]) return;
  const st = stockOf(bizId); const level = st.level || 0;
  const cost = DATA3D.stockUpgradeCost(def, level);
  if (cost == null) { sfx.deny(); return; }
  if (S.bank + 1e-6 < cost) { sfx.deny(); toast(`<div class="toast-ico">🏗️</div><div><b>Ikke nok penge til lageropgradering</b><span>Opgraderingen koster ${fmtMoney(cost)} – du mangler ${fmtMoney(cost - S.bank)}.</span></div>`, 'red'); return; }
  S.bank -= cost; S.stats.invPurchases = (S.stats.invPurchases || 0) + cost;
  st.level = level + 1; sfx.purchase();
  toast(`<div class="toast-ico">🏗️</div><div><b>${def.name}: lageret er opgraderet til niveau ${st.level} / ${def.stockUpgradeMax}</b><span>Ny kapacitet: ${NF0.format(stockCapacityOf(bizId))} enheder (+25 % lagerplads).</span></div>`, 'mint');
  HUD.dirty = true; save(); if (GAME.phoneOpen) renderPhone();
}
function phoneStaffHTML() {
  const S = GAME.state, hour = dayInfo(S.totalMinutes).hour;
  if (!S.unlocked) {
    const rc = DATA3D.byId[UNLOCK_BIZ];
    return `<div class="lock-box"><div class="lk">🔒</div><b>Medarbejdersystemet er låst</b><span>Indtil du ejer <b>Bilvask</b>, driver du selv dine virksomheder: gå ind i dem, find den gyldne ring ved disken og tryk <b>E</b> for at arbejde – eller sælg lemonader bag boden.<br><br>Køb <b>Bilvask</b> for <b>${fmtMoney(rc.price)}</b> under Virksomheder – så låses medarbejdersystemet op til <b>alle</b> dine virksomheder, permanent.</span><button class="btn btn-gold" type="button" data-goto-app="biz">🏢 Gå til Virksomheder</button></div>`;
  }
  const bizId = staffChosenBiz(); const def = DATA3D.byId[bizId]; const roster = rosterOf(bizId);
  const openNow = DATA3D.isOpenAt(def, hour); const cap = capacityOf(bizId, hour);
  let avg = 0; for (let h = 0; h < 24; h++) avg += ratesFor(bizId, h).net; avg /= 24;
  const activeNow = roster.filter((e) => empOnShift(e, def, hour));
  const wageNow = openNow ? wagesOf(bizId, hour) : 0;
  const sc = stockStatusCounts(def);
  let html = `<div class="ph-card"><h3>👥 Personaleledelse</h3><p>Administrer medarbejderne i hver virksomhed: ansæt og fyr, tildel <b>opgaver</b> og <b>arbejdstider</b>, forfrem til <b>Leder</b>, og følg løn, produktivitet og erfaring. Lønnen trækkes kun for medarbejdere på vagt, mens virksomheden har åbent.</p>${bizChipsHTML('data-sbiz', bizId, (d) => { const open = DATA3D.isOpenAt(d, hour); return (open && capacityOf(d.id, hour) < 0.72) ? ' ⚠' : ''; })}</div>`;
  html += `<div class="staff-biz"><div class="staff-biz-head">
      <span class="sb-ico">${def.icon}</span>
      <div><h4>${def.name}</h4><small>🕒 ${DATA3D.hoursText(def)} · ${openNow ? 'åbent nu' : 'lukket nu'} · ${roster.length} ansat${roster.length === 1 ? '' : 'e'} (${activeNow.length} på vagt nu)</small></div>
      <div class="staff-biz-stats"><span class="${cap >= 0.95 ? 'good' : 'warn'}">Bemanding ${Math.round(cap * 100)} %</span><span>Løn på vagt ${fmtMoney(wageNow)}/time</span><span>Netto gns. ${fmtSigned(avg)}/time</span></div>
    </div>
    <div class="emp-quick"><button type="button" class="mini-btn" data-goto-stock="${bizId}">📦 Gå til lager</button><span class="pill ${sc.red ? 'red' : sc.yellow ? 'yellow' : 'green'}">${sc.red ? '📦 ' + sc.red + ' vare(r) mangler' : sc.yellow ? '📦 ' + sc.yellow + ' vare(r) lave' : '📦 Lager OK'}</span></div>`;
  // ---- ansæt / fyr pr. rolle ----
  html += `<div class="sect-title">Ansæt medarbejdere</div>`;
  for (const r of def.roles) {
    const list = roster.filter((e) => e.roleId === r.id); const c = list.length;
    const act = list.filter((e) => empOnShift(e, def, hour)).length;
    const wAct = list.filter((e) => empOnShift(e, def, hour)).reduce((a, e) => a + empWage(e, r), 0);
    const short = c < r.need ? ` (mangler ${r.need - c})` : (c > r.need ? ` (+${c - r.need})` : '');
    html += `<div class="role-row">
      <div class="rr-main"><b>${r.name}<em class="rr-status ${act > 0 && openNow ? 'work' : 'off'}">${act > 0 && openNow ? 'På arbejde' : (c > 0 ? 'Fri / lukket' : 'Ikke ansat')}</em>${r.mgr ? '<em class="rr-status work">Lederrolle</em>' : ''}</b><span>${htmlEsc(r.task)} Grundløn ${fmtMoney(r.wage)}/time${r.mgr ? '' : ' (×1,12 som Erfaren, ×1,25 som Leder)'} · behov ${r.need} · max ${r.max}.</span></div>
      <div class="rr-meta"><b>${c} ansat${short}</b>${wAct > 0 ? fmtMoney(wAct) + '/time nu' : '–'}</div>
      <div class="stepper">
        <button type="button" data-staff="${bizId}|${r.id}|-1" ${c <= 0 ? 'disabled' : ''} aria-label="Fyr én ${r.name}">−</button>
        <b>${c}</b>
        <button type="button" data-staff="${bizId}|${r.id}|1" ${c >= r.max ? 'disabled' : ''} aria-label="Ansæt én ${r.name}">+</button>
      </div>
    </div>`;
  }
  html += `</div>`;
  // ---- individuelle medarbejdere ----
  const tasks = availableTasksFor(bizId, def);
  html += `<div class="ph-card"><h3>🧑‍💼 Medarbejdere (${roster.length})</h3>`;
  if (!roster.length) html += `<p style="margin:0">Ingen medarbejdere endnu – brug <b>+</b> under "Ansæt medarbejdere" for at hyre din første medarbejder.</p>`;
  for (const e of roster) {
    const role = roleOf(def, e.roleId); if (!role) continue;
    const onShift = empOnShift(e, def, hour); const working = onShift && openNow;
    const rng = empShiftRange(e, def);
    const status = working ? '🟢 På arbejde' : (onShift ? '🟡 På vagt (lukket)' : '⚪ Fri');
    const pr = promoteInfo(e, def); const eff = Math.round(empEffort(e) * 100); const w = empWage(e, role);
    const lvl = empLevel(e); const curTask = (e.task && tasks.includes(e.task)) ? e.task : role.uni.ws;
    const prLabel = pr.max ? ('🎖️ ' + pr.text) : (pr.can ? ('🎖️ ' + pr.text) : ('🎖️ ' + pr.text + ' (' + pr.xp + '/' + pr.needXp + ' min)'));
    const prTitle = pr.can ? 'Forfrem – højere løn og produktivitet' : pr.text + (pr.needXp && !pr.max ? ' – kræver ' + pr.needXp + ' arbejdsminutter (har ' + pr.xp + ')' : '');
    html += `<div class="emp-card">
      <div class="emp-head"><b>${htmlEsc(e.name)}</b><span class="emp-role">${role.name}</span><em class="rr-status ${working ? 'work' : 'off'}">${status}</em><span class="emp-level lv${lvl}">${LEVEL_NAMES[lvl]}</span></div>
      <div class="emp-stats"><span>💰 <b>${fmtMoney(w)}</b>/time</span><span>⚡ Produktivitet <b>${eff} %</b></span><span>📈 Erfaring <b>${Math.floor(e.xp || 0)}</b> min</span><span>🕒 <b>${String(rng.s).padStart(2, '0')}–${String(rng.e).padStart(2, '0')}</b></span></div>
      <div class="emp-controls">
        <label>Opgave<select data-emp-task="${e.id}" data-biz="${bizId}">${tasks.map((t) => `<option value="${t}" ${t === curTask ? 'selected' : ''}>${TASK_LABELS[t] || t}</option>`).join('')}</select></label>
        <label>Arbejdstid<select data-emp-shift="${e.id}" data-biz="${bizId}">${SHIFT_KEYS.map((sk) => `<option value="${sk}" ${sk === (e.shift || 'full') ? 'selected' : ''}>${SHIFT_LABELS[sk]}</option>`).join('')}</select></label>
      </div>
      <div class="emp-actions">
        <button type="button" class="mini-btn promote" data-emp-promote="${e.id}" data-biz="${bizId}" ${pr.can ? '' : 'disabled'} title="${htmlEsc(prTitle)}">${prLabel}</button>
        <button type="button" class="mini-btn danger" data-emp-fire="${e.id}" data-biz="${bizId}">👋 Fyr</button>
      </div>
    </div>`;
  }
  html += `</div>`;
  return html;
}
function phoneStockHTML() {
  const S = GAME.state, hour = dayInfo(S.totalMinutes).hour;
  const bizId = stockChosenBiz(); const def = DATA3D.byId[bizId]; const st = stockOf(bizId);
  const cap = stockCapacityOf(bizId); const usedQty = stockTotalQty(bizId); const usedAll = stockUsed(bizId); const level = st.level || 0;
  const upCost = DATA3D.stockUpgradeCost(def, level);
  const supply = stockSupply(bizId); const critOut = missingCritical(bizId);
  const allAuto = def.items.every((it) => st.auto[it.id]); const anyAuto = def.items.some((it) => st.auto[it.id]);
  const pcPolishId = def.perCar ? def.perCar.polish.itemId : '';
  let html = `<div class="ph-card"><h3>📦 Lager & indkøb</h3><p>Køb varer og forsyninger til hver virksomhed. Lagerkøb trækker penge fra kontoen med det samme, men tælles først som <b>vareforbrug</b>, når varerne bruges eller sælges. Levering sker med lastbil efter ${DATA3D.STOCK_DELIVERY_MINUTES} spilminutter – følg den i 3D-verdenen ved virksomhedens lagerområde.</p>${bizChipsHTML('data-sbiz-stock', bizId, (d) => { const c = stockStatusCounts(d); return c.red ? ' 🔴' + c.red : (c.yellow ? ' 🟡' + c.yellow : ''); })}</div>`;
  if (def.perCar) {
    const pc = def.perCar; const base = Math.round(pc.revenue * incomeBonus() * 100) / 100; const withP = Math.round(base * (1 + pc.bonus) * 100) / 100;
    html += `<div class="ph-card cw-info"><h3>🚗 Sådan tjener bilvasken penge</h3><p>Biler kører selv ind gennem <b>porten</b> i facaden, bliver vasket i hallen og kører ud bagom. <b>Hver bil giver ${fmtMoney(base)}</b> – du skal ikke trykke på nogen knap.<br><b>Forbrug pr. bil:</b> 1 × Bilshampoo, 2 × Vand og 1 × Glasrens (alle $10/enhed = <b>${fmtMoney(40)}</b>).<br><b>Valgfrit polermiddel:</b> Har du Polermiddel på lager, bruges 1 stk. pr. bil, og bilen giver <b>+20 %</b> (${fmtMoney(withP)}). Polermiddel har auto-genbestilling slået fra fra start, så du selv vælger, om du vil købe det.<br><b>Medarbejdere:</b> Flere bilvaskere på vagt gør hver bil færdig hurtigere, og mere personale på vagt giver flere biler i timen.</p></div>`;
  }
  // oversigt
  html += `<div class="staff-biz"><div class="staff-biz-head">
      <span class="sb-ico">${def.icon}</span>
      <div><h4>${def.name} · Lager</h4><small>${DATA3D.hoursText(def)} · ${hour >= 0 && DATA3D.isOpenAt(def, hour) ? 'åbent nu' : 'lukket nu'} · ${def.items.length} varetyper</small></div>
      <div class="staff-biz-stats"><span class="${supply >= 0.999 ? 'good' : 'warn'}">Leveringsgrad ${Math.round(supply * 100)} %</span><span>Lagerstatus ${critOut.length ? '🚨 varekrise' : (stockStatusCounts(def).red ? '⚠️ lavt' : '✅ ok')}</span></div>
    </div>
    <div class="stock-summary">
      <div class="ss-box"><span>Kapacitet</span><b>${NF0.format(usedQty)} / ${NF0.format(cap)} enh.</b><div class="sr-bar"><i style="width:${Math.min(100, usedQty / cap * 100).toFixed(1)}%"></i></div><small>${NF0.format(st.orders.reduce((a, o) => a + o.qty, 0))} enheder på vej · ${NF0.format(Math.max(0, stockFree(bizId)))} ledige</small></div>
      <div class="ss-box"><span>Lagerudgifter (købt ind)</span><b>${fmtMoney(S.stats.invPurchases || 0)}</b><small>heraf auto-bestillinger: ${S.stats.autoOrders || 0} · manuelle: ${S.stats.ordersPlaced || 0}</small></div>
      <div class="ss-box"><span>Vareforbrug (brugt/solgt)</span><b>${fmtMoney(S.stats.cogsTotal || 0)}</b><small>registreres som udgift, når varerne bruges – ikke ved køb</small></div>
    </div>`;
  if (critOut.length) html += `<div class="stock-alert red">🚨 <b>Udsolgt af nødvendige varer:</b> ${critOut.map((it) => htmlEsc(it.name)).join(', ')}. ${def.perCar ? 'Bilvasken holder pause og tager ikke imod biler, før du bestiller mere.' : (supply <= 0 ? 'Driften og manuelt arbejde er <b>stoppet</b>, indtil du bestiller mere.' : 'Driften kører kun på ' + Math.round(supply * 100) + ' % kapacitet.')}</div>`;
  else if (supply < 0.999) html += `<div class="stock-alert yellow">⚠️ Nogle nødvendige varer er udsolgt – ${def.perCar ? 'bilvasken venter på nye leverancer.' : 'driften kører på ' + Math.round(supply * 100) + ' % kapacitet.'}</div>`;
  html += `<div class="emp-quick" style="margin-top:8px">
      <button type="button" class="mini-btn promote" data-upgrade="${bizId}" ${upCost == null ? 'disabled' : ''} title="${upCost == null ? 'Maksimal lagerkapacitet nået' : 'Øg lagerkapaciteten med 25 %'}">${upCost == null ? '🏗️ Lager: maks. niveau ' + level + '/' + def.stockUpgradeMax : '🏗️ Opgrader lager (+25 %) – ' + fmtMoney(upCost)}</button>
      <span style="font-size:10.5px;color:#9aabd0">Niveau ${level}/${def.stockUpgradeMax} · +25 % kapacitet pr. niveau</span>
    </div>
    <div class="emp-quick" style="margin-top:6px">
      <button type="button" class="mini-btn" data-autoall="${bizId}|1" ${allAuto ? 'disabled' : ''}>🔄 Aktivér auto på alle</button>
      <button type="button" class="mini-btn" data-autoall="${bizId}|0" ${anyAuto ? '' : 'disabled'}>⏸ Slå auto fra på alle</button>
      <span style="font-size:10.5px;color:#9aabd0">Auto-genbestilling bestiller automatisk, når en vare når genbestillingsgrænsen.</span>
    </div></div>`;
  // aktive bestillinger
  if (st.orders.length) {
    html += `<div class="ph-card" style="margin-top:8px"><h3>🚚 Aktive bestillinger (${st.orders.length})</h3>`;
    for (const o of st.orders) {
      const it = def.items.find((i) => i.id === o.itemId); const etaMin = Math.max(0, o.eta - S.totalMinutes);
      const statusTxt = (o.status === 'truck' || o.status === 'unloading') ? '🚛 Lastbil ankommet / aflæsses nu' : `⏳ Forventet om ${fmtQty(Math.ceil(etaMin))} min (kl. ${fmtHM(Math.floor(o.eta / 60) % 24, Math.floor(o.eta % 60))})`;
      html += `<div class="order-row"><span>${o.auto ? '🔄' : '🛒'} <b>${fmtQty(o.qty)} × ${it ? htmlEsc(it.name) : '?'}</b></span><span>${fmtMoney(o.cost)}</span><small>${statusTxt}</small></div>`;
    }
    html += `</div>`;
  }
  // varer
  html += `<div class="ph-card" style="margin-top:8px"><h3>📋 Varer på lageret</h3><p style="margin:0 0 6px">${def.perCar ? 'Forbrug er angivet <b>pr. bil</b>, der kører gennem porten. Vælg antal (10, 25, 50, 100 eller selvvalgt) for at bestille.' : 'Forbrug er angivet pr. aktiv time ved efterspørgsel 1,0 og fuld bemanding – det varierer med tidspunkt, bemanding og salgsbonus. Vælg antal (10, 25, 50, 100 eller selvvalgt) for at bestille.'}</p>`;
  let lastStatus = '';
  for (const it of def.items) {
    const q = Math.max(0, st.items[it.id] || 0); const pq = pendingQty(bizId, it.id); const status = itemStatusOf(it, q);
    const label = { green: 'God beholdning', yellow: 'Lavt lager', red: 'Næsten tom', out: 'Ikke på lager' }[status];
    const fillPct = Math.min(100, Math.round(q / Math.max(1, it.start > 0 ? it.start * 1.3 : it.reorder * 2.5) * 100));
    const auto = !!st.auto[it.id]; const free = stockFree(bizId);
    const btns = [10, 25, 50, 100].map((n) => {
      const costN = Math.round(it.cost * n * 100) / 100;
      const noRoom = n > free, noCash = S.bank + 1e-6 < costN;
      const why = noRoom ? ' – ikke plads på lageret' : (noCash ? ' – ikke nok penge' : '');
      return `<button type="button" class="qty-btn" data-order="${bizId}|${it.id}|${n}" ${(noRoom || noCash) ? 'disabled' : ''} title="Bestil ${n} × ${htmlEsc(it.name)} – ${fmtMoney(costN)}${why}">${n}</button>`;
    }).join('');
    html += `<div class="stock-row st-${status}">
      <div class="sr-head"><span class="stock-dot"></span><b>${htmlEsc(it.name)}</b>${it.critical ? '<em class="crit-badge" title="Nødvendig vare – udsolgt stopper bilvasken">⭐ nødvendig</em>' : ''}${(def.perCar && it.id === pcPolishId) ? '<em class="crit-badge" style="background:rgba(74,222,128,.14);color:#8ff0b5;border-color:rgba(74,222,128,.35)" title="Valgfri: giver +20 % pr. bil, så længe beholdningen rækker">🧴 +20 % pr. bil · valgfri</em>' : ''}<span class="sr-status">${label}</span></div>
      <div class="sr-bar"><i style="width:${fillPct}%"></i></div>
      <div class="sr-info"><span>Beholdning <b>${fmtQty(q)}</b>${pq > 0 ? ' <em style="color:#ffcf5c">(+' + fmtQty(pq) + ' på vej)</em>' : ''}</span><span>Pris <b>${fmtMoney(it.cost)}</b>/enh.</span>${def.perCar ? (it.id === pcPolishId ? '<span>Forbrug <b>1</b> pr. bil (kun når på lager)</span>' : `<span>Forbrug <b>${def.perCar.needs[it.id] || 0}</b> pr. bil</span>`) : `<span>Forbrug <b>${fmtQty(it.use)}</b>/time</span>`}<span>Genbestil ved <b>${fmtQty(it.reorder)}</b></span></div>
      <div class="sr-actions">
        <button type="button" class="auto-btn ${auto ? 'on' : ''}" data-auto="${bizId}|${it.id}" title="Auto-genbestilling: bestiller automatisk ${it.autoQty} stk., når beholdningen er ≤ ${it.reorder}">${auto ? '🔄 Auto: TIL' : '⏸ Auto: FRA'}</button>
        <span class="qty-label">Bestil:</span>${btns}
        <input type="number" min="1" max="999" step="1" value="25" data-qty="${bizId}|${it.id}" aria-label="Selvvalgt antal ${htmlEsc(it.name)}">
        <button type="button" class="qty-btn custom" data-ordercustom="${bizId}|${it.id}" title="Bestil det selvvalgte antal">Bestil</button>
      </div>
    </div>`;
  }
  html += `</div>`;
  // historik
  if (st.history.length) {
    html += `<div class="ph-card" style="margin-top:8px"><h3>🧾 Tidligere bestillinger & leverancer</h3>`;
    for (const h of st.history) {
      html += `<div class="order-row done"><span>${h.auto ? '🔄' : '🛒'} <b>${fmtQty(h.qty)} × ${htmlEsc(h.name)}</b></span><span>${fmtMoney(h.cost)}</span><small>Bestilt kl. ${fmtHM(Math.floor(h.placedAt / 60) % 24, Math.floor(h.placedAt % 60))} · Leveret kl. ${fmtHM(Math.floor(h.deliveredAt / 60) % 24, Math.floor(h.deliveredAt % 60))}${h.auto ? ' · auto' : ''}</small></div>`;
    }
    html += `</div>`;
  }
  return html;
}
function phoneOverviewHTML() {
  const S = GAME.state, di = dayInfo(S.totalMinutes), hour = di.hour;
  const owned = ownedCount(); const avg = avgNetAll(); const weather = W3D.env.weather;
  const icons = BIZ.map((b) => `<div class="ei ${S.owned[b.id] ? 'on' : ''}" title="${b.name}">${b.icon}</div>`).join('');
  let mss = '';
  for (const ms of DATA3D.MILESTONES) {
    const done = !!S.milestones[ms.id]; const p = milestoneProg(ms);
    mss += `<div class="ms-row ${done ? 'done' : ''}"><div class="ms-ico">${ms.icon}</div><div class="ms-main"><b>${ms.title}</b><span>${ms.desc}</span></div>${done ? '<span class="ms-ok">✓</span>' : `<span style="font-size:10.5px;color:#9aabd0;white-space:nowrap">${Math.min(p.cur, p.target)}/${p.target}</span>`}</div>`;
  }
  return `
    <div class="ph-card"><h3>📊 Dit imperium</h3>
      <div class="empire-icons">${icons}</div>
      <div class="empire-progress"><i style="width:${(owned / BIZ.length * 100).toFixed(1)}%"></i></div>
      <div class="ov-stats" style="margin-top:9px">
        <div class="ov-stat"><span>Forretningskonto</span><b style="color:#ffcf5c">${fmtMoney(S.bank)}</b></div>
        <div class="ov-stat"><span>Netto pr. time (gns.)</span><b style="color:${avg >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(avg)}</b></div>
        <div class="ov-stat"><span>Virksomheder</span><b>${owned} / ${BIZ.length}</b></div>
        <div class="ov-stat"><span>Ansatte (i alt)</span><b>${S.unlocked ? staffCountAll() : 'Låst'}</b></div>
        <div class="ov-stat"><span>🍋 Lemonader solgt</span><b>${NF0.format(S.lemonadeSales || 0)}</b></div>
        <div class="ov-stat"><span>🍋 Salgsbonus (indkomst)</span><b style="color:#ffe08a">+${fmtPct(bonusPct())} % · ${fmtPlain(incomeBonus(), 2)}×</b></div>
        <div class="ov-stat"><span>Medarbejdersystem</span><b>${S.unlocked ? '✅ Låst op' : '🔒 Ved Bilvask'}</b></div>
        <div class="ov-stat"><span>📦 Lagerudgifter (købt ind)</span><b>${fmtMoney(S.stats.invPurchases || 0)}</b></div>
        <div class="ov-stat"><span>📦 Vareforbrug (brugt/solgt)</span><b>${fmtMoney(S.stats.cogsTotal || 0)}</b></div>
        <div class="ov-stat"><span>Vejr</span><b>${weather === 'rain' ? '🌧️ Regn' : weather === 'cloudy' ? '⛅ Overskyet' : '☀️ Klart'}</b></div>
      </div>
    </div>
    <div class="ph-card"><h3>🎮 Styr spillet</h3>
      <p><b>WASD</b> gå · <b>Skift</b> løb · <b>Mellemrum</b> hop · <b>E</b> interager (døre, køb, arbejdsstationer, samtaler) · <b>P</b> telefon · <b>Esc</b> frigør musen · <b>M</b> lyd.<br><br>Gå hen til en bygning og tryk <b>E</b> ved døren for at åbne den (eller købe, hvis den er til salg). Inde i bygningerne kan du tale med personalet og kunderne med <b>E</b>, og den gyldne ring viser hvor du selv kan arbejde ved disken.</p>
    </div>
    <div class="ph-card"><h3>🎯 Milepæle</h3><div class="ph-list">${mss}</div></div>`;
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
  else if (g.type === 'manualClicks') sub = 'Stil dig bag lemonadeboden og tryk E, når en kunde står ved disken.';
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
  $('hudDay').textContent = 'Dag ' + di.day + ' · New York';
  $('hudClock').textContent = fmtHM(di.hour, di.minute);
  $('hudPhase').textContent = ph.icon + ' ' + ph.name;
  $('hudHourFill').style.width = ((S.totalMinutes % 1) * 100).toFixed(1) + '%';
  $('hudWeather').textContent = w.icon + ' ' + w.name; $('hudTemp').textContent = w.temp + '°';
  const obj = objectiveInfo(); $('objectiveText').textContent = obj.text; $('objectiveSub').textContent = obj.sub;
  const staffEl = $('staffText');
  if (!S.unlocked) { staffEl.textContent = 'Lås op ved at købe Bilvask'; staffEl.className = 'locked'; }
  else { const n = staffCountAll(); staffEl.textContent = n > 0 ? n + ' ansat' + (n === 1 ? '' : 'e') + ' · administrer via telefon (P)' : 'Låst op! Ansæt via telefon (P) → Personale'; staffEl.className = 'unlocked'; }
  const skipBtn = $('skipNightBtn');
  if (skipBtn) skipBtn.classList.toggle('hidden', !(GAME.started && !GAME.modalOpen && !GAME.phoneOpen && canSkipNight()));
  const hsEl = $('hudStock');
  if (hsEl) {
    const sw = stockWarnSummary();
    if (sw.red > 0) { hsEl.textContent = '📦 ' + sw.red + ' vare' + (sw.red === 1 ? '' : 'r') + ' mangler'; hsEl.className = 'hud-bonus stock-pill bad'; }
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
    if (ds.staff) { const [biz, role, d] = ds.staff.split('|'); changeStaff(biz, role, Number(d)); return; }
    if (ds.gotoApp) { GAME.app = ds.gotoApp; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.gotoStock) { GAME.stockBiz = ds.gotoStock; GAME.app = 'stock'; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.sbiz) { GAME.staffBiz = ds.sbiz; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.sbizStock) { GAME.stockBiz = ds.sbizStock; sfx.ui(); renderPhone(); $('phoneBody').scrollTop = 0; return; }
    if (ds.order) { const [biz, item, q] = ds.order.split('|'); sfx.init(); if (buyStock(biz, item, Number(q), false)) { save(); renderPhone(); } return; }
    if (ds.ordercustom) {
      const [biz, item] = ds.ordercustom.split('|'); const inp = $('phoneBody').querySelector('input[data-qty="' + biz + '|' + item + '"]');
      const q = inp ? Math.floor(Number(inp.value)) : 0; sfx.init();
      if (!(q > 0)) { sfx.deny(); return; }
      if (buyStock(biz, item, q, false)) { save(); renderPhone(); }
      return;
    }
    if (ds.auto) { const [biz, item] = ds.auto.split('|'); const st = stockOf(biz); st.auto[item] = !st.auto[item]; sfx.ui(); save(); renderPhone(); return; }
    if (ds.autoall) {
      const [biz, v] = ds.autoall.split('|'); const st = stockOf(biz); const on = v === '1';
      for (const it of DATA3D.byId[biz].items) st.auto[it.id] = on;
      sfx.ui(); toast(`<div class="toast-ico">🔄</div><div><b>Auto-genbestilling ${on ? 'slået til' : 'slået fra'} for alle varer</b><span>${DATA3D.byId[biz].name}.</span></div>`, 'teal');
      save(); renderPhone(); return;
    }
    if (ds.upgrade) { sfx.init(); upgradeStock(ds.upgrade); return; }
    if (ds.empPromote) { promoteEmployee(ds.biz, ds.empPromote); renderPhone(); return; }
    if (ds.empFire) { sfx.init(); fireEmployee(ds.biz, ds.empFire); return; }
  });
  $('phoneBody').addEventListener('change', (e) => {
    const el = e.target; if (!el || !el.dataset) return;
    if (el.dataset.empTask) { setEmployeeTask(el.dataset.biz, el.dataset.empTask, el.value); return; }
    if (el.dataset.empShift) { setEmployeeShift(el.dataset.biz, el.dataset.empShift, el.value); return; }
  });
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
      <li><span>🍋</span><div><b>Lemonadeboden:</b> Stil dig bag disken og tryk <b>E</b>, når en kunde står foran – eller gå rundt og find den gyldne ring i dine andre virksomheder og arbejd selv, indtil du har personale.<br><b>Salgsbonus:</b> Hvert lemonade, du selv sælger, øger din indkomst med <b>+2 %</b> – for altid! Bonussen lægges sammen (10 salg = +20 %, 50 salg = +100 %) og gælder både salg, automatisk omsætning og manuelt arbejde i alle virksomheder.</div></li>
      <li><span>📱</span><div><b>Telefonen (P):</b> Køb nye virksomheder, administrer medarbejdere og lager, se milepæle og overblik.</div></li>
      <li><span>🚗</span><div><b>Bilvask (drive-in):</b> Biler kører selv ind gennem <b>porten</b> i facaden, vaskes i hallen og kører ud bagom. <b>Hver bil giver $120</b> – du skal ikke trykke på nogen knap. Der bruges 1 Bilshampoo, 2 Vand og 1 Glasrens pr. bil (alle $10/enhed). Køber du <b>Polermiddel</b> (valgfrit), bruges 1 pr. bil, og bilen giver <b>+20 %</b> ($144), så længe der er polermiddel på lager. Flere bilvaskere på vagt gør bilen færdig hurtigere, og mere personale på vagt giver flere biler i timen.</div></li>
      <li><span>👥</span><div><b>Medarbejdere (låses op ved køb af Bilvask):</b> Under <b>Personale</b> ansætter og fyrer du medarbejdere pr. virksomhed. Hver medarbejder har navn, rolle, løn, produktivitet, erfaring, opgave og arbejdstid. Du kan forfremme til <b>Erfaren</b> og <b>Leder</b>. Lønnen trækkes kun for medarbejdere på vagt, mens virksomheden har åbent – og kun medarbejdere på vagt tæller med i bemandingen.</div></li>
      <li><span>📦</span><div><b>Lager & indkøb:</b> Hver virksomhed har sit eget lager med varer, kapacitet, indkøbspriser og forbrug. Bestil 10, 25, 50, 100 eller et selvvalgt antal under <b>📦 Lager</b>. Leverancer ankommer med lastbil efter ${DATA3D.STOCK_DELIVERY_MINUTES} spilminutter og aflæsses ved virksomhedens <b>LAGER</b>-område. Grøn = god beholdning, gul = lavt lager, rød = næsten tom, grå = udsolgt. Udsolgte nødvendige varer (⭐) stopper eller begrænser driften. Slå <b>auto-genbestilling</b> til/fra pr. vare, og opgrader lageret for +25 % kapacitet. Lagerkøb er penge bundet i beholdning – først når varerne bruges/sælges, registreres de som <b>vareforbrug</b> (udgift).</div></li>
      <li><span>🕗</span><div><b>Tid:</b> 1 spilledag = 20 min, 1 spiltime = 50 sek. Forretningerne har åbningstider og svingende efterspørgsel – natten er stille, men faste udgifter løber stadig.</div></li>
      <li><span>🌙</span><div><b>Valgfri "Gem & skip natten":</b> Når klokken bliver 20:00 og butikkerne lukker (til kl. 07:00), dukker en knap op nederst på skærmen: <b>🌙 Gem spillet & skip natten</b> (genvej <b>N</b>). Den er helt valgfri – du kan også bare lade tiden gå eller gøre noget andet om natten. Trykker du på den, gemmer spillet med det samme og regner natten igennem til næste morgen kl. 08:00 (løn, vareforbrug, faste udgifter, auto-indkøb og leverancer), så du vågner til en ny dag med åbne butikker.</div></li>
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
  GAME.started = true; GAME.startedOnce = true; resetPerf();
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
    showModal(`<div class="badge">Velkommen tilbage</div><h2>Byen har kørt videre</h2><p class="story">Du var væk i <b>${fmtDuration(res.realSeconds)}</b>. Byens ur gik <b>${hrs >= 1 ? fmtPlain(hrs, 1) + ' timer' : Math.round(hrs * 60) + ' min'}</b> frem, og dine virksomheder har i den tid givet et nettoresultat på <b class="${res.gain >= 0 ? 'pos' : 'neg'}" style="color:${res.gain >= 0 ? '#8ff0b5' : '#ff9aa8'}">${fmtSigned(res.gain)}</b>.${res.capped ? ' (Der regnes højst 72 spiltimer med, mens du er væk.)' : ''}</p><button class="cta" type="button" data-mact="awayOk">Tag imod byen</button>`);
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
  toast('<div class="toast-ico">🍋</div><div><b>Velkommen til New York!</b><span>Du står bag din lemonadebod. Vent på en kunde og tryk <b>E</b> – eller gå rundt i byen og åbn telefonen med <b>P</b>.</span></div>', 'teal');
  lockPointer();
}

/* ------------------------------ hooks for world3d --------------------- */
W3D.hooks = {
  horn: (v) => sfx.horn(v),
  getWorkPrompt: (id) => {
    const S = GAME.state; const def = DATA3D.byId[id]; if (!S.owned[id] || def.noManual) return null;
    const hour = dayInfo(S.totalMinutes).hour;
    if (!DATA3D.isOpenAt(def, hour)) { const w = DATA3D.nextOpenHours(def, hour); return { text: `Lukket – åbner om ${w} time${w === 1 ? '' : 'r'} (kl. ${fmtHM((hour + w) % 24, 0)})`, enabled: false }; }
    const missing = missingCritical(id);
    if (missing.length) return { text: `Udsolgt af ${missing[0].name} – bestil mere (P → 📦 Lager)`, enabled: false };
    const val = manualValueFor(id);
    if (id === 'lemonade') {
      const front = W3D.lemonade && W3D.lemonade.customers.find((c) => c.state === 'queue' && c.idx === 0);
      if (!front) return { text: 'Vent på en kunde ved disken …', enabled: false };
      return { text: `Servér kunde · lemonade +${fmtMoney(val)}`, enabled: true };
    }
    return { text: `${def.manualName} · +${fmtMoney(val)}`, enabled: true };
  },
  doManualWork: (id) => manualWork(id),
  onDeliveryComplete: (bizId, orderId) => { if (completeOrder(bizId, orderId)) { updateHUD(); if (GAME.phoneOpen && GAME.app === 'stock') renderPhone(); } },
  getStockFill: (bizId) => stockFill(bizId),
  // ---- Bilvask: en bil er kørt ind i hallen og starter vasken (varer trækkes, beløb beregnes) ----
  carwashStart: () => {
    const S = GAME.state; const def = DATA3D.byId.carwash; const pc = def.perCar; const st = stockOf('carwash');
    if (!S.owned.carwash) return { ok: false };
    for (const iid in pc.needs) if ((st.items[iid] || 0) + 1e-9 < pc.needs[iid]) return { ok: false };
    let cogs = 0;
    for (const iid in pc.needs) { st.items[iid] = Math.max(0, (st.items[iid] || 0) - pc.needs[iid]); cogs += pc.needs[iid] * def.items.find((it) => it.id === iid).cost; }
    const usePolish = (st.items[pc.polish.itemId] || 0) + 1e-9 >= pc.polish.qty;
    if (usePolish) { st.items[pc.polish.itemId] = Math.max(0, st.items[pc.polish.itemId] - pc.polish.qty); cogs += pc.polish.qty * def.items.find((it) => it.id === pc.polish.itemId).cost; }
    const base = Math.round(pc.revenue * incomeBonus() * 100) / 100;
    const bonusAmt = usePolish ? Math.round(base * pc.bonus * 100) / 100 : 0;
    const payout = Math.round((base + bonusAmt) * 100) / 100;
    if (W3D.refreshStockVisual) W3D.refreshStockVisual('carwash');
    return { ok: true, payout, cogs: Math.round(cogs * 100) / 100, usePolish, base, bonusAmt };
  },
  // ---- Bilvask: bilen er færdigvasket og kører ud – pengene føres ind ----
  carwashComplete: (info) => {
    const S = GAME.state; if (!info || !info.ok) return;
    const payout = info.payout, cogs = info.cogs;
    S.bank += payout - cogs; S.totalEarned += payout;
    S.stats.cogsTotal = (S.stats.cogsTotal || 0) + cogs;
    S.stats.carwashCars = (S.stats.carwashCars || 0) + 1;
    const hl = GAME.hourLedger.carwash || (GAME.hourLedger.carwash = { rev: 0, exp: 0, net: 0, openHours: 0, cogs: 0, wages: 0, purchases: 0 });
    hl.rev += payout; hl.cogs = (hl.cogs || 0) + cogs; hl.exp += cogs; hl.net += payout - cogs;
    floatText('+' + fmtMoney(payout) + (info.usePolish ? ' 🧴 +20 %' : ''), 'blue', 0);
    floatText(info.usePolish ? 'Polermiddel-bonus +' + fmtMoney(info.bonusAmt) + ' · bil nr. ' + S.stats.carwashCars : 'Bilvask betalt · bil nr. ' + S.stats.carwashCars, 'green', 0);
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
  }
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
