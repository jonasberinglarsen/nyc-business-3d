/* =========================================================================
   NYC BUSINESS 3D – engine3d.js
   Teksturer, materialer, møbler/genstande, køretøjer og 3D-mennesker.
   ========================================================================= */
'use strict';
const T = THREE;
const DEG = Math.PI / 180;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (k) => k * k * (3 - 2 * k);

function mulberry(seed) {
  let a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ZERO = new T.Vector3(0, 0, 0);

/* ------------------------------ textures ------------------------------ */
function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const x = c.getContext('2d');
  draw(x, w, h);
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function tile(tex, rx, ry) {
  const t = tex.clone();
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}
function noiseOn(x, w, h, n, alpha, light) {
  for (let i = 0; i < n; i++) {
    const g = Math.floor(Math.random() * 60) + (light ? 150 : 20);
    x.fillStyle = `rgba(${g},${g},${g},${alpha})`;
    const s = 1 + Math.random() * 3;
    x.fillRect(Math.random() * w, Math.random() * h, s, s);
  }
}

const TEX = {};
function buildTextures() {
  TEX.asphalt = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#2e323a'; x.fillRect(0, 0, w, h);
    noiseOn(x, w, h, 1600, 0.16, false); noiseOn(x, w, h, 500, 0.1, true);
    x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 1;
    for (let i = 0; i < 4; i++) { x.beginPath(); x.moveTo(Math.random() * w, Math.random() * h); x.lineTo(Math.random() * w, Math.random() * h); x.stroke(); }
  });
  TEX.sidewalk = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#9a9b98'; x.fillRect(0, 0, w, h);
    noiseOn(x, w, h, 1400, 0.08, false); noiseOn(x, w, h, 700, 0.12, true);
    x.strokeStyle = 'rgba(40,42,46,0.45)'; x.lineWidth = 3;
    for (let i = 0; i <= 2; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); }
    for (let i = 0; i < 5; i++) { x.fillStyle = 'rgba(30,30,30,0.12)'; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, 6 + Math.random() * 12, 0, 7); x.fill(); }
  });
  TEX.concrete = canvasTexture(128, 128, (x, w, h) => {
    x.fillStyle = '#b8b6b0'; x.fillRect(0, 0, w, h); noiseOn(x, w, h, 500, 0.07, false); noiseOn(x, w, h, 250, 0.1, true);
  });
  TEX.brick = (base, mortar) => canvasTexture(128, 128, (x, w, h) => {
    x.fillStyle = base; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '0,0,0' : '255,220,200'},${0.05 + Math.random() * 0.08})`; x.fillRect(Math.random() * w, Math.random() * h, 4, 2); }
    x.strokeStyle = mortar; x.lineWidth = 2;
    for (let r = 0; r < 8; r++) {
      x.beginPath(); x.moveTo(0, r * 16); x.lineTo(w, r * 16); x.stroke();
      for (let c = 0; c < 4; c++) { const ox = (r % 2) * 16; x.beginPath(); x.moveTo(c * 32 + ox, r * 16); x.lineTo(c * 32 + ox, r * 16 + 16); x.stroke(); }
    }
  });
  TEX.wood = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#9a6a3e'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 8; i++) {
      x.fillStyle = i % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,220,170,0.07)'; x.fillRect(0, i * 32, w, 32);
      x.fillStyle = 'rgba(40,20,5,0.5)'; x.fillRect(0, i * 32, w, 2);
      x.fillRect((i % 3) * 90 + 20, i * 32, 2, 32);
    }
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(60,30,10,${0.05 + Math.random() * 0.08})`; x.fillRect(Math.random() * w, Math.random() * h, 20 + Math.random() * 40, 1); }
  });
  TEX.tile = (a, b, n) => canvasTexture(256, 256, (x, w, h) => {
    const s = w / n;
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { x.fillStyle = (r + c) % 2 ? a : b; x.fillRect(c * s, r * s, s, s); }
    x.strokeStyle = 'rgba(0,0,0,0.22)'; x.lineWidth = 2;
    for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * s, 0); x.lineTo(i * s, h); x.stroke(); x.beginPath(); x.moveTo(0, i * s); x.lineTo(w, i * s); x.stroke(); }
  });
  TEX.marble = canvasTexture(256, 256, (x, w, h) => {
    x.fillStyle = '#e8e4dc'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      x.strokeStyle = `rgba(${110 + Math.random() * 40},${110 + Math.random() * 40},${120 + Math.random() * 40},${0.18 + Math.random() * 0.2})`;
      x.lineWidth = 1 + Math.random() * 2; x.beginPath(); let px = Math.random() * w, py = Math.random() * h; x.moveTo(px, py);
      for (let k = 0; k < 5; k++) { px += (Math.random() - 0.5) * 90; py += (Math.random() - 0.5) * 90; x.lineTo(px, py); } x.stroke();
    }
    x.strokeStyle = 'rgba(80,80,90,0.35)'; x.lineWidth = 3;
    x.strokeRect(0, 0, w, h); x.beginPath(); x.moveTo(w / 2, 0); x.lineTo(w / 2, h); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke();
  });
  TEX.roof = canvasTexture(128, 128, (x, w, h) => {
    x.fillStyle = '#4b4e55'; x.fillRect(0, 0, w, h); noiseOn(x, w, h, 500, 0.14, false); noiseOn(x, w, h, 200, 0.1, true);
  });
  TEX.grass = canvasTexture(128, 128, (x, w, h) => {
    x.fillStyle = '#4b7a3f'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 600; i++) { x.fillStyle = `rgba(${30 + Math.random() * 50},${90 + Math.random() * 60},${30 + Math.random() * 40},0.5)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 3); }
  });
  TEX.fence = canvasTexture(128, 64, (x, w, h) => {
    x.fillStyle = '#e8a33d'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b2b2b';
    x.save(); x.translate(0, 0); for (let i = -3; i < 8; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 16, 0); x.lineTo(i * 32 + 40, h); x.lineTo(i * 32 + 24, h); x.closePath(); x.fill(); } x.restore();
  });
}

function facadeTexture(seed, opt) {
  opt = opt || {};
  const rng = mulberry(seed);
  const pals = opt.pal || [['#8c5a4a', '#6f4438'], ['#bdb4a4', '#9a917f'], ['#6c7c95', '#54627a'], ['#c9b998', '#a99878'], ['#7d6c7c', '#5f5563'], ['#9a7452', '#7b5b3d'], ['#58677a', '#414f63'], ['#a55c4a', '#7f4437']];
  const pal = pals[Math.floor(rng() * pals.length)];
  const cols = opt.cols || (4 + Math.floor(rng() * 3));
  const rows = opt.rows || (6 + Math.floor(rng() * 8));
  return canvasTexture(256, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, pal[0]); g.addColorStop(1, pal[1]);
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rng() < 0.5 ? '0,0,0' : '255,240,220'},${0.03 + rng() * 0.05})`; x.fillRect(rng() * w, rng() * h, 2 + rng() * 5, 1 + rng() * 2); }
    // floor bands
    const mT = 16, mB = 14, mS = 12;
    const cw = (w - mS * (cols + 1)) / cols, rh = (h - mT - mB - 10 * (rows - 1)) / rows;
    for (let r = 0; r < rows; r++) {
      const yy = mT + r * (rh + 10);
      x.fillStyle = 'rgba(0,0,0,0.16)'; x.fillRect(0, yy + rh + 2, w, 4);
      for (let c = 0; c < cols; c++) {
        const xx = mS + c * (cw + mS);
        const lit = rng() < (opt.litProb != null ? opt.litProb : 0.24);
        if (lit) {
          const wg = x.createLinearGradient(0, yy, 0, yy + rh); wg.addColorStop(0, '#ffe7ad'); wg.addColorStop(1, '#f0b25c');
          x.fillStyle = wg;
        } else {
          const wg = x.createLinearGradient(0, yy, 0, yy + rh); wg.addColorStop(0, '#7aa2c8'); wg.addColorStop(0.5, '#37557a'); wg.addColorStop(1, '#1f3350');
          x.fillStyle = wg;
        }
        x.fillRect(xx, yy, cw, rh);
        x.strokeStyle = 'rgba(20,22,30,0.75)'; x.lineWidth = 2; x.strokeRect(xx, yy, cw, rh);
        x.fillStyle = 'rgba(20,22,30,0.55)'; x.fillRect(xx + cw / 2 - 1, yy, 2, rh); x.fillRect(xx, yy + rh * 0.55, cw, 2);
        x.fillStyle = 'rgba(255,255,255,0.2)'; x.fillRect(xx + 2, yy + 2, cw * 0.3, 3);
      }
    }
    // cornice
    x.fillStyle = 'rgba(0,0,0,0.35)'; x.fillRect(0, 0, w, 8);
    x.fillStyle = 'rgba(255,255,255,0.12)'; x.fillRect(0, 8, w, 3);
  });
}

function textTexture(text, opt) {
  opt = Object.assign({ w: 512, h: 128, bg: '#101828', fg: '#ffffff', font: 900, size: 72, sub: '', border: null, icon: '', subColor: '#ffe29a', fontFamily: 'system-ui, "Segoe UI", sans-serif' }, opt || {});
  return canvasTexture(opt.w, opt.h, (x, w, h) => {
    if (opt.bg && opt.bg !== 'transparent') { x.fillStyle = opt.bg; x.fillRect(0, 0, w, h); }
    if (opt.border) { x.strokeStyle = opt.border; x.lineWidth = Math.max(4, h * 0.045); x.strokeRect(x.lineWidth / 2, x.lineWidth / 2, w - x.lineWidth, h - x.lineWidth); }
    x.textAlign = 'center'; x.textBaseline = 'middle';
    const txt = opt.icon ? opt.icon + ' ' + text : text;
    let fs = opt.size;
    x.font = `${opt.font} ${fs}px ${opt.fontFamily}`;
    while (x.measureText(txt).width > w * 0.9 && fs > 10) { fs -= 2; x.font = `${opt.font} ${fs}px ${opt.fontFamily}`; }
    x.fillStyle = opt.fg;
    x.fillText(txt, w / 2, opt.sub ? h * 0.40 : h / 2 + 2);
    if (opt.sub) {
      let ss = Math.round(h * 0.2);
      x.font = `700 ${ss}px ${opt.fontFamily}`;
      while (x.measureText(opt.sub).width > w * 0.9 && ss > 8) { ss -= 1; x.font = `700 ${ss}px ${opt.fontFamily}`; }
      x.fillStyle = opt.subColor; x.fillText(opt.sub, w / 2, h * (opt.subY != null ? opt.subY : 0.78));
    }
  });
}

/* ------------------------------ materials ----------------------------- */
const MATS = {};
function M(color, opt) {
  opt = opt || {};
  const key = color + '|' + (opt.roughness != null ? opt.roughness : 0.82) + '|' + (opt.metalness || 0) + '|' + (opt.emissive || '') + '|' + (opt.ei || 0) + '|' + (opt.transparent ? (opt.opacity || 0.5) : '') + '|' + (opt.side || '') + '|' + (opt.map ? opt.map.uuid : '') + '|' + (opt.flat ? 1 : 0);
  if (MATS[key]) return MATS[key];
  const p = { color: new T.Color(color), roughness: opt.roughness != null ? opt.roughness : 0.82, metalness: opt.metalness || 0 };
  if (opt.emissive) { p.emissive = new T.Color(opt.emissive); p.emissiveIntensity = opt.ei != null ? opt.ei : 1; }
  if (opt.transparent) { p.transparent = true; p.opacity = opt.opacity != null ? opt.opacity : 0.5; p.depthWrite = false; }
  if (opt.side) p.side = opt.side;
  if (opt.map) p.map = opt.map;
  if (opt.flat) p.flatShading = true;
  if (opt.envInt != null) p.envMapIntensity = opt.envInt;
  const m = new T.MeshStandardMaterial(p);
  MATS[key] = m;
  return m;
}
function MB(color, opt) { // unlit/basic material cache
  opt = opt || {};
  const key = 'B|' + color + '|' + (opt.map ? opt.map.uuid : '') + '|' + (opt.transparent ? (opt.opacity || 0.5) : '') + '|' + (opt.side || '') + '|' + (opt.opacity || 1);
  if (MATS[key]) return MATS[key];
  const p = { color: new T.Color(color) };
  if (opt.map) p.map = opt.map;
  if (opt.transparent) { p.transparent = true; p.opacity = opt.opacity != null ? opt.opacity : 0.5; p.depthWrite = false; }
  if (opt.side) p.side = opt.side;
  p.toneMapped = false;
  const m = new T.MeshBasicMaterial(p);
  MATS[key] = m;
  return m;
}
const GLASS = () => M('#9cc8e8', { roughness: 0.06, metalness: 0.1, transparent: true, opacity: 0.22, side: T.DoubleSide });
const GLASS_DARK = () => M('#16243a', { roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.55, side: T.DoubleSide });

/* ------------------------------ geometry helpers ---------------------- */
const GEO = {};
const G = {
  box: () => GEO.box || (GEO.box = new T.BoxGeometry(1, 1, 1)),
  plane: () => GEO.plane || (GEO.plane = new T.PlaneGeometry(1, 1)),
  cyl: (seg = 14) => GEO['cyl' + seg] || (GEO['cyl' + seg] = new T.CylinderGeometry(0.5, 0.5, 1, seg)),
  sph: (seg = 12) => GEO['sph' + seg] || (GEO['sph' + seg] = new T.SphereGeometry(0.5, seg, Math.max(6, Math.floor(seg * 0.75)))),
  cone: (seg = 12) => GEO['cone' + seg] || (GEO['cone' + seg] = new T.ConeGeometry(0.5, 1, seg)),
  torus: () => GEO.torus || (GEO.torus = new T.TorusGeometry(0.5, 0.14, 8, 16))
};
function setSh(m, cast, recv) { m.castShadow = !!cast; m.receiveShadow = !!recv; return m; }
function box(w, h, d, mat, x, y, z, cast, recv) {
  const m = new T.Mesh(G.box(), mat);
  m.scale.set(w, h, d); m.position.set(x || 0, y || 0, z || 0);
  setSh(m, cast !== false, !!recv);
  return m;
}
function cyl(rTop, rBot, h, mat, x, y, z, seg, cast) {
  const m = new T.Mesh(G.cyl(seg || 14), mat);
  if (rTop === rBot) m.scale.set(rTop * 2, h, rTop * 2);
  else { m.geometry = new T.CylinderGeometry(rTop, rBot, 1, seg || 14); m.scale.set(1, h, 1); }
  m.position.set(x || 0, y || 0, z || 0);
  setSh(m, cast !== false, false);
  return m;
}
function sph(r, mat, x, y, z, seg, cast) {
  const m = new T.Mesh(G.sph(seg || 12), mat);
  m.scale.set(r * 2, r * 2, r * 2); m.position.set(x || 0, y || 0, z || 0);
  setSh(m, cast === true, false);
  return m;
}
function planeMesh(w, h, mat, x, y, z) {
  const m = new T.Mesh(G.plane(), mat);
  m.scale.set(w, h, 1); m.position.set(x || 0, y || 0, z || 0);
  return m;
}
function grp(...children) { const g = new T.Group(); children.forEach((c) => c && g.add(c)); return g; }
function blobShadow(w, d, opacity) {
  const m = new T.Mesh(G.plane(), MB('#000000', { transparent: true, opacity: opacity != null ? opacity : 0.22 }));
  m.rotation.x = -Math.PI / 2; m.scale.set(w, d, 1); m.position.y = 0.012;
  return m;
}

/* ------------------------------ generic furniture --------------------- */
function mkTable(w, d, h, topColor, legColor) {
  const g = new T.Group(); h = h || 0.76;
  const tm = M(topColor || '#7a4f2a', { roughness: 0.55 }), lm = M(legColor || '#2a2a2e', { roughness: 0.6, metalness: 0.4 });
  g.add(box(w, 0.05, d, tm, 0, h - 0.025, 0));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.06, h - 0.05, 0.06, lm, sx * (w / 2 - 0.06), (h - 0.05) / 2, sz * (d / 2 - 0.06)));
  return g;
}
function mkRoundTable(r, h, topColor) {
  const g = new T.Group(); h = h || 0.75;
  g.add(cyl(r, r, 0.05, M(topColor || '#7a4f2a', { roughness: 0.5 }), 0, h - 0.025, 0, 20));
  g.add(cyl(0.045, 0.045, h - 0.05, M('#26282e', { metalness: 0.6, roughness: 0.4 }), 0, (h - 0.05) / 2, 0, 10));
  g.add(cyl(0.24, 0.28, 0.04, M('#26282e', { metalness: 0.6, roughness: 0.4 }), 0, 0.02, 0, 14));
  return g;
}
function mkChair(color, metal) {
  const g = new T.Group();
  const cm = M(color || '#3a2f2a', { roughness: 0.8 }), lm = M(metal || '#2b2d33', { roughness: 0.5, metalness: 0.5 });
  g.add(box(0.44, 0.05, 0.44, cm, 0, 0.45, 0));
  g.add(box(0.44, 0.46, 0.05, cm, 0, 0.72, -0.2));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.04, 0.45, 0.04, lm, sx * 0.18, 0.225, sz * 0.18));
  return g;
}
function mkBarStool(color) {
  const g = new T.Group();
  g.add(cyl(0.18, 0.18, 0.06, M(color || '#8a2f3c', { roughness: 0.7 }), 0, 0.76, 0, 14));
  g.add(cyl(0.035, 0.035, 0.74, M('#b9c0cc', { metalness: 0.8, roughness: 0.3 }), 0, 0.38, 0, 8));
  g.add(cyl(0.2, 0.22, 0.04, M('#b9c0cc', { metalness: 0.8, roughness: 0.3 }), 0, 0.02, 0, 14));
  g.add(new T.Mesh(new T.TorusGeometry(0.14, 0.015, 6, 14), M('#b9c0cc', { metalness: 0.8, roughness: 0.3 })).translateY(0.28));
  return g;
}
function mkOfficeChair(color) {
  const g = new T.Group();
  const cm = M(color || '#23262e', { roughness: 0.8 });
  g.add(box(0.48, 0.08, 0.46, cm, 0, 0.5, 0));
  g.add(box(0.44, 0.55, 0.07, cm, 0, 0.86, -0.21));
  g.add(cyl(0.04, 0.04, 0.42, M('#111', { metalness: 0.6, roughness: 0.4 }), 0, 0.26, 0, 8));
  g.add(cyl(0.28, 0.3, 0.05, M('#15171c', { metalness: 0.5, roughness: 0.5 }), 0, 0.035, 0, 12));
  for (const sx of [-1, 1]) g.add(box(0.05, 0.05, 0.3, cm, sx * 0.27, 0.68, 0));
  return g;
}
function mkSofa(w, color) {
  const g = new T.Group(); const cm = M(color || '#3b4a6b', { roughness: 0.92 });
  w = w || 2.0;
  g.add(box(w, 0.42, 0.85, cm, 0, 0.21, 0));
  g.add(box(w, 0.52, 0.24, cm, 0, 0.66, -0.31));
  for (const sx of [-1, 1]) g.add(box(0.2, 0.62, 0.85, cm, sx * (w / 2 - 0.1), 0.31, 0));
  for (let i = 0; i < Math.floor(w / 0.8); i++) g.add(box(w / Math.floor(w / 0.8) - 0.06, 0.12, 0.62, cm, -w / 2 + (i + 0.5) * (w / Math.floor(w / 0.8)), 0.48, 0.06));
  return g;
}
function mkArmchair(color) {
  const g = new T.Group(); const cm = M(color || '#4a3b5c', { roughness: 0.92 });
  g.add(box(0.86, 0.42, 0.82, cm, 0, 0.21, 0));
  g.add(box(0.86, 0.56, 0.22, cm, 0, 0.68, -0.3));
  for (const sx of [-1, 1]) g.add(box(0.18, 0.62, 0.82, cm, sx * 0.34, 0.31, 0));
  g.add(box(0.6, 0.12, 0.58, cm, 0, 0.48, 0.05));
  return g;
}
function mkCounter(w, h, d, bodyColor, topColor) {
  const g = new T.Group();
  g.add(box(w, h - 0.05, d, M(bodyColor || '#3b2f2a', { roughness: 0.7 }), 0, (h - 0.05) / 2, 0));
  g.add(box(w + 0.08, 0.06, d + 0.08, M(topColor || '#c9c2b4', { roughness: 0.4 }), 0, h - 0.03, 0));
  return g;
}
function mkCashRegister() {
  const g = new T.Group();
  g.add(box(0.42, 0.12, 0.36, M('#2a2e38', { roughness: 0.5 }), 0, 0.06, 0));
  g.add(box(0.36, 0.05, 0.3, M('#454b59', { roughness: 0.5 }), 0, 0.145, 0.02));
  const scr = box(0.3, 0.2, 0.03, MB('#0f2233'), 0, 0.3, -0.1); scr.rotation.x = 0.25; g.add(scr);
  g.add(box(0.26, 0.16, 0.012, MB('#5ef0c0'), 0, 0.3, -0.082)).rotation.x = 0.25;
  g.add(box(0.12, 0.07, 0.1, M('#d8dde6', { roughness: 0.5 }), 0.24, 0.2, 0.02)).rotation.z = -0.2;
  return g;
}
function mkComputer(dual) {
  const g = new T.Group();
  g.add(box(0.62, 0.035, 0.24, M('#1c1f26', { roughness: 0.6 }), 0, 0, 0.1)); // keyboard base
  g.add(box(0.58, 0.012, 0.18, M('#3a3f4a', { roughness: 0.6 }), 0, 0.024, 0.1));
  g.add(box(0.07, 0.015, 0.11, M('#1c1f26', { roughness: 0.6 }), 0.42, 0.01, 0.1));
  const mon = new T.Group(); mon.position.set(0, 0.0, -0.2); g.add(mon);
  mon.add(box(0.24, 0.02, 0.16, M('#15171c', { roughness: 0.5 }), 0, 0.01, 0));
  mon.add(box(0.05, 0.2, 0.04, M('#15171c', { roughness: 0.5 }), 0, 0.11, -0.02));
  const s1 = box(0.62, 0.38, 0.03, M('#101216', { roughness: 0.4 }), 0, 0.4, -0.02); mon.add(s1);
  mon.add(box(0.56, 0.32, 0.012, MB('#2f7fd6', { map: TEX.scr1 }), 0, 0.4, 0));
  if (dual) {
    const m2 = new T.Group(); m2.position.set(0.38, 0, -0.1); m2.rotation.y = -0.35; mon.add(m2);
    m2.add(box(0.3, 0.2, 0.04, M('#15171c'), 0, 0.12, 0));
    const s2 = box(0.56, 0.34, 0.03, M('#101216'), 0, 0.4, -0.02); m2.add(s2);
    m2.add(box(0.5, 0.28, 0.012, MB('#5b3fd6', { map: TEX.scr2 }), 0, 0.4, 0));
  }
  return g;
}
function mkDesk(w, d, color, topColor) {
  const g = new T.Group(); w = w || 1.6; d = d || 0.8;
  g.add(box(w, 0.05, d, M(topColor || '#6b4a33', { roughness: 0.55 }), 0, 0.74, 0));
  g.add(box(w - 0.1, 0.62, 0.04, M(color || '#2e323c', { roughness: 0.7 }), 0, 0.42, -d / 2 + 0.05));
  g.add(box(0.05, 0.72, d - 0.08, M(color || '#2e323c', { roughness: 0.7 }), -w / 2 + 0.06, 0.36, 0));
  g.add(box(0.05, 0.72, d - 0.08, M(color || '#2e323c', { roughness: 0.7 }), w / 2 - 0.06, 0.36, 0));
  // drawers
  for (let i = 0; i < 3; i++) g.add(box(0.42, 0.16, 0.03, M(color || '#2e323c', { roughness: 0.7 }), w / 2 - 0.3, 0.14 + i * 0.2, d / 2 - 0.02));
  return g;
}
function mkShelf(w, h, d, levels, palette, opts) {
  const g = new T.Group(); opts = opts || {};
  const frame = M(opts.frame || '#5b6474', { roughness: 0.5, metalness: 0.3 });
  const back = opts.back ? box(w, h, 0.02, M(opts.back, { roughness: 0.8 }), 0, h / 2, -d / 2 + 0.01) : null; if (back) g.add(back);
  for (const sx of [-1, 1]) g.add(box(0.05, h, d, frame, sx * (w / 2 - 0.025), h / 2, 0));
  g.add(box(w, 0.05, d, frame, 0, h - 0.025, 0));
  const step = (h - 0.06) / levels;
  const cols = palette || ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#8ab17d', '#c084fc', '#ff8fab', '#f1faee'];
  for (let i = 0; i < levels; i++) {
    const y = 0.06 + i * step;
    g.add(box(w, 0.035, d, frame, 0, y + step - 0.05, 0));
    if (opts.empty) continue;
    const n = Math.max(2, Math.floor(w / (opts.itemW || 0.22)));
    for (let k = 0; k < n; k++) {
      if (Math.random() < (opts.gap != null ? opts.gap : 0.12)) continue;
      const iw = (w - 0.14) / n * (0.72 + Math.random() * 0.22);
      const ih = (step - 0.08) * (opts.fill || 0.72) * (0.72 + Math.random() * 0.3);
      const col = cols[Math.floor(Math.random() * cols.length)];
      const bx = -w / 2 + 0.07 + (k + 0.5) * ((w - 0.14) / n);
      g.add(box(iw, ih, d * (opts.depth || 0.55), M(col, { roughness: 0.7 }), bx, y + step - 0.035 + ih / 2 - 0.02, (Math.random() - 0.5) * d * 0.22));
    }
  }
  return g;
}
function mkFridge(w, h, d, opts) {
  const g = new T.Group(); opts = opts || {};
  const body = M(opts.color || '#dfe6ee', { roughness: 0.35, metalness: 0.25 });
  g.add(box(w, h, d, body, 0, h / 2, 0));
  if (opts.glass) {
    g.add(box(w * 0.84, h - 0.34, 0.02, GLASS(), 0, h / 2 + 0.02, d / 2 + 0.005));
    const cols = opts.cols || ['#e63946', '#2a9d8f', '#f4a261', '#e9c46a', '#457b9d'];
    for (let lv = 0; lv < 4; lv++) {
      g.add(box(w * 0.84, 0.025, d * 0.5, M('#cfd8e3', { metalness: 0.5, roughness: 0.4 }), 0, 0.3 + lv * (h - 0.5) / 4, d * 0.08));
      for (let k = 0; k < 4; k++) g.add(box(w * 0.14, 0.2, 0.08, M(cols[(k + lv) % cols.length], { roughness: 0.5 }), -w * 0.3 + k * w * 0.2, 0.43 + lv * (h - 0.5) / 4, d * 0.16));
    }
  } else {
    g.add(box(0.05, h * 0.4, 0.05, M('#8a94a6', { metalness: 0.7, roughness: 0.3 }), w / 2 - 0.14, h * 0.56, d / 2 + 0.03));
    g.add(box(0.04, 0.02, d * 0.9, M('#8a94a6', { metalness: 0.7, roughness: 0.3 }), -w / 2 + 0.1, h + 0.01, 0)).rotation.x = 0;
  }
  return g;
}
function mkDisplayCase(w, h, d, rows) {
  const g = new T.Group();
  g.add(box(w, h * 0.45, d, M('#3b3f4a', { roughness: 0.5 }), 0, h * 0.225, 0));
  g.add(box(w, 0.04, d, M('#2f6fb0', { roughness: 0.3 }), 0, h * 0.45 + 0.02, 0));
  g.add(box(w, h * 0.55, 0.02, GLASS(), 0, h * 0.45 + h * 0.275, -d / 2 + 0.01));
  g.add(box(w, h * 0.55, 0.02, GLASS(), 0, h * 0.45 + h * 0.275, d / 2 - 0.01));
  for (const sx of [-1, 1]) g.add(box(0.03, h * 0.55, d, GLASS(), sx * (w / 2 - 0.015), h * 0.45 + h * 0.275, 0));
  g.add(box(0.03, h * 0.55, d, GLASS(), 0, h * 0.45 + h * 0.275, 0)).position.x = 0.01;
  const shelfN = rows || 2;
  for (let s = 0; s < shelfN; s++) {
    const y = h * 0.5 + s * (h * 0.45 / shelfN);
    g.add(box(w - 0.06, 0.02, d - 0.06, GLASS(), 0, y, 0));
    const n = Math.max(2, Math.floor(w / 0.34));
    for (let k = 0; k < n; k++) {
      if (Math.random() < 0.2) continue;
      const bxp = -w / 2 + (k + 0.5) * (w / n);
      g.add(cyl(0.1, 0.1, 0.04, M(['#ffb347', '#e63946', '#8ab17d', '#f4d35e', '#c084fc'][Math.floor(Math.random() * 5)], { roughness: 0.6 }), bxp, y + 0.04, (Math.random() - 0.5) * d * 0.3));
    }
  }
  return g;
}
function mkPlant(scale, potColor, leafColor) {
  const g = new T.Group(); scale = scale || 1;
  g.add(cyl(0.2 * scale, 0.15 * scale, 0.34 * scale, M(potColor || '#6b4a3a', { roughness: 0.7 }), 0, 0.17 * scale, 0, 12));
  g.add(cyl(0.22 * scale, 0.22 * scale, 0.04 * scale, M('#3a2a20', { roughness: 0.9 }), 0, 0.34 * scale, 0, 12));
  const lm = M(leafColor || '#2f8a4e', { roughness: 0.85 }), lm2 = M('#3fa862', { roughness: 0.85 });
  const rng = Math.random;
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2 + rng();
    const rr = 0.16 * scale * (0.6 + rng() * 0.7);
    const ll = 0.5 * scale * (0.7 + rng() * 0.6);
    const leaf = new T.Mesh(G.sph(8), i % 2 ? lm : lm2);
    leaf.scale.set(rr * 1.5, ll, rr * 1.5);
    leaf.position.set(Math.cos(a) * 0.14 * scale * (0.5 + rng() * 0.6), 0.36 * scale + ll * 0.42 + rng() * 0.2 * scale, Math.sin(a) * 0.14 * scale);
    leaf.rotation.z = (rng() - 0.5) * 0.5; leaf.rotation.x = (rng() - 0.5) * 0.4;
    g.add(leaf);
  }
  g.add(cyl(0.025 * scale, 0.03 * scale, 0.34 * scale, M('#4a3524', { roughness: 0.9 }), 0, 0.5 * scale, 0, 6));
  return g;
}
function mkTrashCan(color) { const g = new T.Group(); g.add(cyl(0.19, 0.16, 0.62, M(color || '#4a5568', { roughness: 0.5, metalness: 0.4 }), 0, 0.31, 0, 12, true)); g.add(cyl(0.21, 0.21, 0.05, M('#2d3442', { metalness: 0.5, roughness: 0.4 }), 0, 0.63, 0, 12)); g.add(blobShadow(0.5, 0.5, 0.2)); return g; }
function mkPrinter() {
  const g = new T.Group();
  g.add(box(0.5, 0.3, 0.42, M('#d9dee6', { roughness: 0.5 }), 0, 0.15, 0));
  g.add(box(0.42, 0.02, 0.3, M('#f8fafc', { roughness: 0.8 }), 0, 0.315, 0.02));
  g.add(box(0.16, 0.05, 0.02, MB('#5ef0c0'), 0.1, 0.26, 0.215));
  return g;
}
function mkFilingCabinet(color) {
  const g = new T.Group();
  g.add(box(0.46, 1.32, 0.6, M(color || '#6b7280', { metalness: 0.4, roughness: 0.5 }), 0, 0.66, 0));
  for (let i = 0; i < 4; i++) { g.add(box(0.38, 0.26, 0.02, M(color || '#77808f', { metalness: 0.4, roughness: 0.5 }), 0, 0.18 + i * 0.32, 0.305)); g.add(box(0.16, 0.03, 0.03, M('#cbd5e1', { metalness: 0.7, roughness: 0.3 }), 0, 0.18 + i * 0.32, 0.33)); }
  return g;
}
function mkWhiteboard(w, h, text) {
  const g = new T.Group(); w = w || 2.0; h = h || 1.1;
  const tex = canvasTexture(512, Math.round(512 * h / w), (x, W, H) => {
    x.fillStyle = '#f4f6f8'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#5b8def'; x.lineWidth = 3; x.strokeRect(14, 14, W - 28, H - 28);
    x.fillStyle = '#1f3b73'; x.font = '900 ' + Math.round(H * 0.12) + 'px system-ui'; x.fillText(text || 'PLAN', 30, H * 0.24);
    x.strokeStyle = '#3b6fd8'; x.lineWidth = 2;
    for (let i = 0; i < 5; i++) { x.beginPath(); x.moveTo(30, H * (0.36 + i * 0.11)); x.lineTo(W * (0.4 + Math.random() * 0.45), H * (0.36 + i * 0.11)); x.stroke(); }
    x.strokeStyle = '#e05a5a'; x.beginPath(); x.moveTo(W * 0.7, H * 0.5); x.lineTo(W * 0.86, H * 0.8); x.moveTo(W * 0.86, H * 0.5); x.lineTo(W * 0.7, H * 0.8); x.stroke();
  });
  g.add(box(w, h, 0.04, M('#9aa4b2', { metalness: 0.5, roughness: 0.4 }), 0, h / 2 + 0.9, 0));
  g.add(planeMesh(w - 0.08, h - 0.08, MB('#ffffff', { map: tex }), 0, h / 2 + 0.9, 0.025));
  return g;
}
let picN = 0;
function mkPainting(w, h) {
  const g = new T.Group(); w = w || 1.1; h = h || 0.8; picN++;
  const rng = mulberry(picN * 977 + 13);
  const pal = [['#1d3557', '#457b9d', '#f1faee', '#e63946'], ['#2d1e3e', '#7b2cbf', '#ff9e00', '#ffea00'], ['#264653', '#2a9d8f', '#e9c46a', '#f4a261'], ['#3d2b1f', '#b5651d', '#e6c288', '#8c3b2c']][picN % 4];
  const tex = canvasTexture(256, 192, (x, W, H) => {
    x.fillStyle = pal[0]; x.fillRect(0, 0, W, H);
    for (let i = 0; i < 9; i++) { x.fillStyle = pal[Math.floor(rng() * pal.length)]; if (rng() < 0.5) x.fillRect(rng() * W, rng() * H, 30 + rng() * 90, 20 + rng() * 70); else { x.beginPath(); x.arc(rng() * W, rng() * H, 10 + rng() * 40, 0, 7); x.fill(); } }
    x.fillStyle = 'rgba(0,0,0,0.18)'; x.fillRect(0, 0, W, H * 0.12); x.fillRect(0, H * 0.88, W, H * 0.12);
  });
  g.add(box(w + 0.1, h + 0.1, 0.05, M('#3a2c20', { roughness: 0.6 }), 0, 0, 0));
  g.add(planeMesh(w, h, MB('#ffffff', { map: tex }), 0, 0, 0.03));
  return g;
}
function mkPoster(text, bg, fg, w, h, sub) {
  w = w || 0.8; h = h || 1.1;
  const tex = textTexture(text, { w: 256, h: Math.round(256 * h / w), bg: bg || '#143a6b', fg: fg || '#fff', size: 56, sub: sub || '', border: 'rgba(255,255,255,0.35)' });
  const m = planeMesh(w, h, MB('#ffffff', { map: tex }), 0, 0, 0);
  return m;
}
function mkWallClock() {
  const g = new T.Group();
  g.add(cyl(0.26, 0.26, 0.06, M('#1f2937', { roughness: 0.4, metalness: 0.3, side: T.DoubleSide }), 0, 0, 0.03));
  g.add(cyl(0.22, 0.22, 0.03, MB('#f8fafc'), 0, 0, 0.07));
  g.add(box(0.025, 0.16, 0.02, MB('#111827'), 0, 0.06, 0.09));
  g.add(box(0.11, 0.025, 0.02, MB('#111827'), 0.045, 0, 0.09));
  g.rotation.x = Math.PI / 2;
  return g;
}
function mkExtinguisher() {
  const g = new T.Group();
  g.add(cyl(0.075, 0.075, 0.42, M('#d92d2d', { roughness: 0.4, metalness: 0.2 }), 0, 0.25, 0, 10));
  g.add(cyl(0.03, 0.03, 0.1, M('#1f2937'), 0, 0.51, 0, 8));
  g.add(box(0.16, 0.03, 0.04, M('#1f2937'), 0.05, 0.56, 0));
  return g;
}
function mkCeilingLight(w, d, color, intensity) {
  const g = new T.Group();
  g.add(box(w, 0.05, d, M('#d7dde8', { roughness: 0.4 }), 0, 0, 0));
  g.add(box(w * 0.9, 0.02, d * 0.86, MB(color || '#fff6dc'), 0, -0.035, 0));
  return g;
}
function mkLocker(color) {
  const g = new T.Group(); const cm = M(color || '#5a6b82', { roughness: 0.5, metalness: 0.3 });
  g.add(box(0.42, 1.9, 0.5, cm, 0, 0.95, 0));
  g.add(box(0.36, 0.5, 0.02, M(color || '#4a5a70', { metalness: 0.3, roughness: 0.5 }), 0, 1.5, 0.255)).position.z = 0.255;
  g.add(box(0.1, 0.2, 0.025, M(color || '#4a5a70', { metalness: 0.3, roughness: 0.5 }), 0, 1.5, 0.262));
  g.add(box(0.04, 0.12, 0.03, M('#d1d5db', { metalness: 0.7, roughness: 0.3 }), 0.14, 1.05, 0.26));
  g.add(box(0.3, 0.03, 0.02, M('#111827'), 0, 1.75, 0.256)).position.z = 0.256;
  return g;
}
function mkMicrowave() {
  const g = new T.Group();
  g.add(box(0.5, 0.3, 0.38, M('#d4d8de', { roughness: 0.4, metalness: 0.3 }), 0, 0.15, 0));
  g.add(box(0.32, 0.22, 0.02, MB('#0f1a2a'), 0.05, 0.15, 0.195));
  g.add(box(0.1, 0.24, 0.02, M('#2d333d'), -0.16, 0.15, 0.195));
  return g;
}
function mkCoffeeMachine() {
  const g = new T.Group();
  g.add(box(0.34, 0.46, 0.36, M('#2a2d35', { metalness: 0.4, roughness: 0.4 }), 0, 0.23, 0));
  g.add(box(0.26, 0.1, 0.1, M('#b8c0cc', { metalness: 0.7, roughness: 0.3 }), 0, 0.18, 0.19));
  g.add(cyl(0.06, 0.05, 0.12, GLASS_DARK(), 0, 0.06, 0.17, 10));
  g.add(box(0.1, 0.02, 0.02, MB('#5ef0c0'), 0.08, 0.4, 0.185));
  return g;
}
function mkVending() {
  const g = new T.Group();
  g.add(box(1.0, 1.9, 0.8, M('#1d4ed8', { roughness: 0.4, metalness: 0.3 }), 0, 0.95, 0));
  g.add(box(0.62, 1.2, 0.03, MB('#0f1c30'), -0.12, 1.12, 0.41));
  const cols = ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#8ab17d', '#c084fc'];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) g.add(box(0.11, 0.17, 0.05, M(cols[(r + c) % cols.length], { roughness: 0.5 }), -0.36 + c * 0.16, 0.62 + r * 0.25, 0.43));
  g.add(box(0.2, 0.3, 0.03, M('#334155'), 0.32, 1.15, 0.41));
  g.add(box(0.3, 0.1, 0.04, MB('#5ef0c0'), 0.32, 0.85, 0.42));
  return g;
}
function mkMirror(w, h) { const g = new T.Group(); g.add(box(w + 0.08, h + 0.08, 0.04, M('#c9a45c', { metalness: 0.6, roughness: 0.35 }), 0, 0, 0)); g.add(box(w, h, 0.012, M('#cfe6f5', { metalness: 0.95, roughness: 0.05 }), 0, 0, 0.03)); return g; }
function mkMannequin(shirt, pants, dress) {
  const g = new T.Group();
  const skin = M('#e9e2d8', { roughness: 0.5 });
  g.add(cyl(0.26, 0.3, 0.05, M('#2b2e36', { metalness: 0.5, roughness: 0.4 }), 0, 0.025, 0, 14));
  g.add(cyl(0.035, 0.035, 0.62, M('#9aa3b2', { metalness: 0.7, roughness: 0.3 }), 0, 0.36, 0, 8));
  if (dress) {
    g.add(cyl(0.2, 0.34, 0.95, M(dress, { roughness: 0.85 }), 0, 1.1, 0, 14));
  } else {
    g.add(cyl(0.17, 0.2, 0.55, M(pants || '#2b3a5c', { roughness: 0.85 }), 0, 0.95, 0, 12));
  }
  g.add(box(0.42, 0.52, 0.22, M(shirt || '#c084fc', { roughness: 0.85 }), 0, 1.48, 0));
  for (const sx of [-1, 1]) { const a = box(0.1, 0.5, 0.12, M(shirt || '#c084fc', { roughness: 0.85 }), sx * 0.26, 1.45, 0); a.rotation.z = sx * 0.1; g.add(a); }
  g.add(cyl(0.045, 0.045, 0.1, skin, 0, 1.79, 0, 8));
  g.add(sph(0.105, skin, 0, 1.95, 0, 12));
  return g;
}
function mkClothesRack(len, palette) {
  const g = new T.Group(); len = len || 1.8;
  const metal = M('#b8c0cc', { metalness: 0.85, roughness: 0.25 });
  g.add(cyl(0.03, 0.03, 1.55, metal, -len / 2, 0.775, 0, 8)); g.add(cyl(0.03, 0.03, 1.55, metal, len / 2, 0.775, 0, 8));
  const bar = cyl(0.025, 0.025, len, metal, 0, 1.52, 0, 8); bar.rotation.z = Math.PI / 2; g.add(bar);
  g.add(box(len + 0.1, 0.05, 0.5, M('#2a2d35', { metalness: 0.4, roughness: 0.5 }), 0, 0.03, 0));
  const cols = palette || ['#e63946', '#f1faee', '#457b9d', '#e9c46a', '#2a9d8f', '#c084fc', '#ff8fab', '#264653', '#f4a261'];
  const n = Math.floor(len / 0.13);
  for (let i = 0; i < n; i++) {
    const x = -len / 2 + 0.1 + i * ((len - 0.2) / (n - 1));
    const col = cols[Math.floor(Math.random() * cols.length)];
    g.add(box(0.025, 0.1, 0.025, M('#c9ccd4', { metalness: 0.6, roughness: 0.3 }), x, 1.46, 0));
    g.add(box(0.08, 0.72, 0.5, M(col, { roughness: 0.92 }), x, 1.04, 0));
  }
  return g;
}
function mkFittingRoom(doorColor) {
  const g = new T.Group();
  const wall = M('#4a4e5c', { roughness: 0.85 }), cur = M(doorColor || '#7a2f5c', { roughness: 0.92 });
  g.add(box(1.2, 2.3, 0.08, wall, 0, 1.15, -0.7)); g.add(box(0.08, 2.3, 1.4, wall, -0.6, 1.15, 0)); g.add(box(0.08, 2.3, 1.4, wall, 0.6, 1.15, 0));
  g.add(box(1.1, 2.2, 0.05, cur, 0, 1.1, 0.68));
  g.add(box(1.2, 0.02, 0.03, M('#9aa3b2', { metalness: 0.7, roughness: 0.3 }), 0, 2.2, 0.69));
  return g;
}
function mkShoppingCart() {
  const g = new T.Group(); const metal = M('#b9c0cc', { metalness: 0.8, roughness: 0.3 });
  g.add(box(0.56, 0.05, 0.86, metal, 0, 0.48, 0));
  for (let i = 0; i < 2; i++) { g.add(box(0.56, 0.03, 0.03, metal, 0, 0.72 + i * 0.2, -0.43)); g.add(box(0.56, 0.03, 0.03, metal, 0, 0.72 + i * 0.2, 0.43)); }
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) g.add(box(0.025, 0.5, 0.025, metal, sx * 0.28, 0.72, -0.42 + i * 0.28));
  g.add(box(0.56, 0.025, 0.025, metal, 0, 1.0, -0.43));
  const h = new T.Group(); g.add(h);
  h.add(box(0.03, 0.5, 0.03, metal, 0, 0.9, -0.52)); h.add(box(0.5, 0.04, 0.04, M('#d92d2d', { roughness: 0.6 }), 0, 1.14, -0.52));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.05, 0.05, 0.04, M('#15171c'), sx * 0.22, 0.05, sz * 0.34, 8)).rotation.z = Math.PI / 2;
  return g;
}
function mkBasketStack(n) {
  const g = new T.Group(); const c = M('#d92d2d', { roughness: 0.6 });
  for (let i = 0; i < (n || 4); i++) { g.add(box(0.5, 0.05, 0.34, c, 0, 0.18 + i * 0.05, 0)); g.add(box(0.46, 0.16, 0.02, c, 0, 0.26 + i * 0.05, 0.16)); g.add(box(0.46, 0.16, 0.02, c, 0, 0.26 + i * 0.05, -0.16)); }
  return g;
}
function mkCrate(color, w, h, d, boxes) {
  const g = new T.Group(); w = w || 0.6; h = h || 0.4; d = d || 0.45;
  g.add(box(w, h, d, M(color || '#b08a5a', { roughness: 0.85 }), 0, h / 2, 0));
  if (boxes) {
    const cols = boxes === true ? ['#e63946', '#f4a261', '#e9c46a', '#8ab17d', '#a0522d'] : boxes;
    for (let i = 0; i < 4; i++) g.add(box(w * 0.18, h * 0.25, d * 0.7, M(cols[i % cols.length], { roughness: 0.8 }), -w * 0.3 + i * w * 0.2, h + h * 0.12, 0));
  }
  return g;
}
function mkPallet(boxes) {
  const g = new T.Group();
  g.add(box(1.2, 0.14, 0.9, M('#a58155', { roughness: 0.9 }), 0, 0.07, 0));
  for (let i = 0; i < (boxes || 3); i++) g.add(box(0.5, 0.36, 0.4, M(['#c19a6b', '#b08968', '#d4a373'][i % 3], { roughness: 0.9 }), (i % 2) * 0.55 - 0.27, 0.32 + Math.floor(i / 2) * 0.37, (i % 2) * 0.1 - 0.05));
  return g;
}
function mkProduceCrate(colors, w, d) {
  const g = new T.Group(); w = w || 1.0; d = d || 0.6;
  g.add(box(w, 0.32, d, M('#8a623c', { roughness: 0.88 }), 0, 0.16, 0));
  g.add(box(w + 0.03, 0.04, d + 0.03, M('#6f4d2e', { roughness: 0.88 }), 0, 0.33, 0));
  const rng = mulberry(Math.floor(Math.random() * 9999));
  const n = Math.floor(w * 11);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < 3; j++) {
      g.add(sph(0.06 + rng() * 0.02, M(colors[Math.floor(rng() * colors.length)], { roughness: 0.65 }), -w / 2 + 0.08 + (i / (n - 1)) * (w - 0.16), 0.37 + rng() * 0.03, -d / 4 + j * d / 4 + (rng() - 0.5) * 0.04, 8));
    }
  }
  return g;
}
function mkPizzaFlat(scale) {
  const g = new T.Group(); scale = scale || 1;
  g.add(cyl(0.24 * scale, 0.24 * scale, 0.025 * scale, M('#e2b25c', { roughness: 0.8 }), 0, 0.012, 0, 16));
  g.add(cyl(0.2 * scale, 0.2 * scale, 0.028 * scale, M('#e9c46a', { roughness: 0.8 }), 0, 0.016, 0, 16));
  for (let i = 0; i < 7; i++) g.add(cyl(0.03 * scale, 0.03 * scale, 0.012, M('#b53a2c', { roughness: 0.7 }), Math.cos(i * 2.1) * 0.12 * scale, 0.034, Math.sin(i * 2.1) * 0.12 * scale, 8));
  return g;
}
function mkPizzaOven() {
  const g = new T.Group();
  g.add(box(1.7, 1.25, 1.0, M('#4a4f5c', { metalness: 0.55, roughness: 0.45 }), 0, 0.95, 0)); // body on stand
  g.add(box(1.78, 0.18, 1.08, M('#2a2e38', { metalness: 0.5, roughness: 0.5 }), 0, 0.34, 0)); // base
  g.add(box(1.2, 0.55, 0.06, M('#1a1c22', { metalness: 0.4, roughness: 0.5 }), 0, 1.02, 0.52)); // door frame
  g.add(box(0.98, 0.38, 0.04, MB('#ff9c3f'), 0, 1.04, 0.555)); // glowing oven mouth
  g.add(box(0.7, 0.06, 0.05, M('#c9ced6', { metalness: 0.8, roughness: 0.3 }), 0, 1.28, 0.56)); // handle
  g.add(box(1.7, 0.22, 1.0, M('#8a2f2f', { roughness: 0.5, metalness: 0.3 }), 0, 1.68, 0)); // hood
  g.add(box(0.9, 0.5, 0.9, M('#6b7280', { metalness: 0.6, roughness: 0.4 }), 0, 2.03, 0)); // flue
  const inner = mkPizzaFlat(0.8); inner.position.set(0.0, 0.84, 0.56); g.add(inner);
  return g;
}
function mkStove() {
  const g = new T.Group(); const steel = M('#b9c2cf', { metalness: 0.8, roughness: 0.32 });
  g.add(box(1.6, 0.9, 0.85, steel, 0, 0.45, 0));
  g.add(box(1.62, 0.05, 0.87, M('#2c313b', { roughness: 0.5, metalness: 0.4 }), 0, 0.92, 0));
  for (let i = 0; i < 4; i++) { const bx = -0.55 + (i % 2) * 1.1, bz = -0.2 + Math.floor(i / 2) * 0.4; g.add(cyl(0.17, 0.17, 0.03, M('#15171c', { roughness: 0.6 }), bx, 0.95, bz, 14)); }
  g.add(box(1.5, 0.42, 0.03, M('#1f232b', { roughness: 0.5 }), 0, 0.46, 0.43));
  for (let i = 0; i < 4; i++) g.add(cyl(0.03, 0.03, 0.04, M('#d1d5db', { metalness: 0.7, roughness: 0.3 }), -0.54 + i * 0.36, 0.72, 0.45, 8));
  // pot
  g.add(cyl(0.2, 0.19, 0.24, M('#8f98a6', { metalness: 0.8, roughness: 0.3 }), -0.55, 1.07, -0.2, 14));
  g.add(cyl(0.206, 0.206, 0.03, M('#6b7482', { metalness: 0.8, roughness: 0.3 }), -0.55, 1.2, -0.2, 14));
  return g;
}
function mkFryer() {
  const g = new T.Group(); const steel = M('#b9c2cf', { metalness: 0.8, roughness: 0.32 });
  g.add(box(0.7, 1.1, 0.8, steel, 0, 0.55, 0));
  g.add(box(0.56, 0.04, 0.6, MB('#d9a441'), 0, 1.12, 0));
  g.add(box(0.3, 0.06, 0.3, M('#2c313b'), 0, 1.16, 0));
  return g;
}
function mkHood(w) {
  const g = new T.Group(); w = w || 3.0;
  g.add(box(w, 0.5, 1.1, M('#9aa4b2', { metalness: 0.75, roughness: 0.35 }), 0, 0, 0));
  g.add(box(w, 0.05, 1.16, M('#6b7482', { metalness: 0.75, roughness: 0.35 }), 0, -0.26, 0));
  return g;
}
function mkSink() {
  const g = new T.Group(); const steel = M('#b9c2cf', { metalness: 0.8, roughness: 0.3 });
  g.add(box(0.8, 0.85, 0.7, steel, 0, 0.425, 0));
  g.add(box(0.66, 0.06, 0.5, M('#2c313b'), 0, 0.86, 0));
  const f = new T.Group(); f.position.set(0, 0.86, -0.25); g.add(f);
  f.add(cyl(0.025, 0.025, 0.3, steel, 0, 0.15, 0.06, 8)); f.add(cyl(0.022, 0.022, 0.24, steel, 0, 0.3, 0.16, 8)).rotation.x = Math.PI / 2;
  return g;
}
function mkExcavator() {
  const g = new T.Group(); const yellow = M('#f5b301', { roughness: 0.5, metalness: 0.2 }), dark = M('#1f2937', { roughness: 0.6, metalness: 0.4 }), steel = M('#4b5563', { roughness: 0.5, metalness: 0.5 });
  for (const sz of [-1, 1]) { g.add(box(3.6, 0.5, 0.5, dark, 0, 0.25, sz * 0.85)); for (const sx of [-1, 1]) g.add(cyl(0.3, 0.3, 0.42, steel, sx * 1.3, 0.3, sz * 0.85, 12)).rotation.x = Math.PI / 2; }
  g.add(box(2.0, 0.25, 1.6, dark, 0, 0.62, 0));
  const cab = new T.Group(); cab.position.set(-0.4, 1.1, 0); cab.rotation.y = 0.5; g.add(cab);
  cab.add(box(2.4, 1.1, 1.7, yellow, 0, 0, 0));
  cab.add(box(0.95, 1.25, 1.1, yellow, -0.55, 1.1, 0.15));
  cab.add(box(0.8, 0.7, 1.12, MB('#0f1c30'), -0.55, 1.2, 0.16));
  // boom
  const boom = new T.Group(); boom.position.set(0.9, 0.4, 0.2); boom.rotation.z = 0.85; cab.add(boom);
  boom.add(box(2.6, 0.34, 0.34, yellow, 1.3, 0, 0));
  const stick = new T.Group(); stick.position.set(2.5, 0, 0); stick.rotation.z = -1.5; boom.add(stick);
  stick.add(box(2.1, 0.26, 0.28, yellow, 1.05, 0, 0));
  const bucket = new T.Group(); bucket.position.set(2.05, 0, 0); bucket.rotation.z = 0.6; stick.add(bucket);
  bucket.add(box(0.7, 0.7, 0.9, steel, 0, -0.3, 0));
  return g;
}
function mkForklift() {
  const g = new T.Group(); const yellow = M('#f5b301', { roughness: 0.5 }), dark = M('#1f2937', { roughness: 0.7 });
  g.add(box(1.3, 0.7, 2.0, yellow, 0, 0.62, 0));
  g.add(box(0.9, 0.6, 0.8, dark, 0, 1.2, -0.4));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.24, 0.24, 0.2, dark, sx * 0.65, 0.26, sz * 0.68, 12)).rotation.z = Math.PI / 2;
  for (const sx of [-0.35, 0.35]) g.add(box(0.1, 2.0, 0.1, dark, sx, 1.0, 1.0));
  g.add(box(0.9, 0.08, 0.08, dark, 0, 0.25, 1.0));
  for (const sx of [-0.32, 0.32]) g.add(box(0.12, 0.05, 1.1, M('#9aa3b2', { metalness: 0.7, roughness: 0.3 }), sx, 0.12, 1.55));
  return g;
}
function mkBusStop() {
  const g = new T.Group(); const metal = M('#2b303a', { roughness: 0.5, metalness: 0.5 }), glass = GLASS_DARK();
  g.add(box(3.2, 0.08, 1.3, metal, 0, 2.45, 0));
  for (const sx of [-1, 1]) g.add(box(0.08, 2.45, 0.08, metal, sx * 1.56, 1.22, -0.55));
  g.add(box(3.1, 1.9, 0.04, glass, 0, 1.2, -0.6));
  g.add(box(0.04, 1.9, 1.2, glass, 1.56, 1.2, 0.0));
  g.add(box(2.2, 0.07, 0.42, M('#8a6a45', { roughness: 0.7 }), -0.3, 0.46, -0.3));
  g.add(box(2.2, 0.5, 0.06, M('#8a6a45', { roughness: 0.7 }), -0.3, 0.75, -0.52));
  const sign = planeMesh(0.5, 0.5, MB('#1d4ed8', { map: textTexture('BUS', { w: 128, h: 128, bg: '#1d4ed8', fg: '#fff', size: 52, border: '#fff' }) }), -1.5, 2.7, 0);
  g.add(sign);
  g.add(box(0.06, 2.8, 0.06, metal, -1.5, 1.4, -0.4));
  return g;
}
function mkHydrant(color) { const g = new T.Group(); const c = M(color || '#d92d2d', { roughness: 0.5, metalness: 0.2 }); g.add(cyl(0.13, 0.15, 0.55, c, 0, 0.28, 0, 12)); g.add(cyl(0.17, 0.2, 0.08, c, 0, 0.6, 0, 12)); g.add(sph(0.12, c, 0, 0.68, 0, 10)); g.add(cyl(0.07, 0.07, 0.42, c, 0, 0.42, 0, 8)).rotation.z = Math.PI / 2; return g; }
function mkBenchStreet() {
  const g = new T.Group(); const wood = M('#8a5f3a', { roughness: 0.85 }), metal = M('#22262e', { roughness: 0.5, metalness: 0.5 });
  for (let i = 0; i < 3; i++) g.add(box(1.8, 0.04, 0.12, wood, 0, 0.45, -0.14 + i * 0.14));
  for (let i = 0; i < 2; i++) g.add(box(1.8, 0.12, 0.04, wood, 0, 0.62 + i * 0.15, -0.25));
  for (const sx of [-1, 1]) { g.add(box(0.06, 0.45, 0.5, metal, sx * 0.8, 0.225, 0)); g.add(box(0.06, 0.45, 0.05, metal, sx * 0.8, 0.68, -0.26)); }
  return g;
}
function mkNewsBox(color) { const g = new T.Group(); const c = M(color || '#1d4ed8', { roughness: 0.5, metalness: 0.2 }); g.add(box(0.45, 1.05, 0.42, c, 0, 0.56, 0)); g.add(box(0.36, 0.3, 0.02, MB('#0f172a'), 0, 0.82, 0.215)); g.add(box(0.36, 0.2, 0.02, M('#cbd5e1'), 0, 0.5, 0.215)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.04, 0.08, 0.04, M('#1f2937'), sx * 0.17, 0.04, sz * 0.16)); return g; }
function mkMailbox() { const g = new T.Group(); const c = M('#1d4ed8', { roughness: 0.45, metalness: 0.25 }); g.add(box(0.55, 0.8, 0.5, c, 0, 0.85, 0)); const top = new T.Mesh(new T.CylinderGeometry(0.275, 0.275, 0.5, 14, 1, false, 0, Math.PI), c); top.rotation.x = Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.set(0, 1.25, 0); g.add(top); for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(box(0.05, 0.45, 0.05, M('#1f2937'), sx * 0.2, 0.225, sz * 0.18)); return g; }
function mkParkingMeter() { const g = new T.Group(); const c = M('#4b5563', { roughness: 0.5, metalness: 0.5 }); g.add(cyl(0.035, 0.045, 1.15, c, 0, 0.575, 0, 8)); g.add(box(0.2, 0.3, 0.14, c, 0, 1.3, 0)); g.add(box(0.13, 0.08, 0.02, MB('#5ef0c0'), 0, 1.36, 0.075)); return g; }
function mkBike() {
  const g = new T.Group(); const dark = M('#1f2937', { roughness: 0.6 }), frame = M(['#d92d2d', '#2563eb', '#16a34a', '#f59e0b'][Math.floor(Math.random() * 4)], { roughness: 0.5, metalness: 0.3 });
  for (const sz of [-0.52, 0.52]) { const w = new T.Mesh(new T.TorusGeometry(0.32, 0.03, 6, 18), dark); w.position.set(0, 0.35, sz); w.rotation.y = Math.PI / 2; g.add(w); }
  g.add(box(0.03, 0.03, 1.0, frame, 0, 0.55, 0.02)); g.add(box(0.03, 0.42, 0.03, frame, 0, 0.72, -0.32)); g.add(box(0.03, 0.44, 0.03, frame, 0, 0.6, 0.38));
  g.add(box(0.04, 0.04, 0.5, dark, 0, 0.94, -0.36)); g.add(box(0.4, 0.04, 0.04, dark, 0, 0.98, 0.4)); g.add(box(0.16, 0.05, 0.26, dark, 0, 0.94, -0.42));
  return g;
}
function mkTrafficLight() {
  const g = new T.Group(); const pole = M('#1f2937', { roughness: 0.5, metalness: 0.5 });
  g.add(cyl(0.09, 0.12, 5.2, pole, 0, 2.6, 0, 10)); g.add(cyl(0.2, 0.24, 0.3, pole, 0, 0.15, 0, 10));
  g.add(box(0.12, 0.12, 2.4, pole, 0, 5.0, 1.2));
  const head = new T.Group(); head.position.set(0, 4.6, 2.2); g.add(head);
  head.add(box(0.36, 1.0, 0.3, M('#111827', { roughness: 0.6 }), 0, 0, 0));
  const cols = ['#ff3b3b', '#ffd23f', '#3ddc84'];
  const mats = cols.map((c) => MB(c));
  const lamps = [];
  for (let i = 0; i < 3; i++) { const l = sph(0.1, mats[i], 0, 0.3 - i * 0.3, 0.16, 10); head.add(l); lamps.push(l); }
  g.userData.lamps = lamps; g.userData.lampMats = mats;
  return g;
}
function mkStreetLamp() {
  const g = new T.Group(); const metal = M('#232a36', { roughness: 0.5, metalness: 0.55 });
  g.add(cyl(0.08, 0.13, 6.2, metal, 0, 3.1, 0, 10)); g.add(cyl(0.22, 0.28, 0.5, metal, 0, 0.25, 0, 10));
  const arm = new T.Mesh(new T.TorusGeometry(0.7, 0.05, 6, 12, Math.PI / 2), metal); arm.position.set(0, 6.2, 0); arm.rotation.y = Math.PI / 2; arm.rotation.z = 0; g.add(arm);
  // arm ends over street (positive z local)
  const head = new T.Group(); head.position.set(0, 6.9, 0.72); g.add(head);
  head.add(box(0.3, 0.12, 0.66, metal, 0, 0, 0.18));
  const bulb = box(0.22, 0.05, 0.5, MB('#fff1c8'), 0, -0.07, 0.2); head.add(bulb);
  g.userData.bulb = bulb;
  return g;
}
function mkSubwayEntrance() {
  const g = new T.Group(); const green = M('#1f5f46', { roughness: 0.5, metalness: 0.35 }), black = M('#0a0d14', { roughness: 0.9 });
  for (const sx of [-1, 1]) { g.add(box(0.1, 1.0, 3.4, green, sx * 1.05, 0.5, 0)); g.add(cyl(0.06, 0.06, 2.5, green, sx * 1.05, 1.25, 1.5, 8)); }
  g.add(box(2.3, 0.12, 0.12, green, 0, 2.5, 1.5)); g.add(box(2.3, 0.12, 0.12, green, 0, 1.0, -1.5));
  for (const sz of [-1.4, -0.5, 0.4, 1.3]) for (const sx of [-1, 1]) g.add(box(0.06, 0.95, 0.06, green, sx * 1.05, 0.95, sz));
  g.add(box(2.1, 0.08, 3.2, black, 0, 0.05, 0)); // stair hole (visual)
  const steps = new T.Group(); g.add(steps);
  for (let i = 0; i < 6; i++) { const st = box(1.9, 0.1, 0.34, M('#5c626c', { roughness: 0.8 }), 0, 0.15 - i * 0.02, 1.2 - i * 0.38); steps.add(st); }
  const sign = new T.Group(); sign.position.set(0, 2.95, 1.5); g.add(sign);
  sign.add(box(1.5, 0.42, 0.08, green, 0, 0, 0));
  sign.add(planeMesh(1.3, 0.3, MB('#ffffff', { map: textTexture('SUBWAY', { w: 256, h: 64, bg: '#1f5f46', fg: '#ffffff', size: 40 }) }), 0, 0, 0.045));
  const globe = sph(0.15, MB('#3ddc84'), 1.05, 2.68, 1.5, 12); g.add(globe);
  return g;
}
function mkTree(scale) {
  const g = new T.Group(); scale = scale || 1;
  g.add(box(1.5, 0.12, 1.5, M('#3a3d42', { roughness: 0.8 }), 0, 0.06, 0));
  g.add(box(1.2, 0.05, 1.2, M('#3b2c1e', { roughness: 0.95 }), 0, 0.125, 0));
  g.add(cyl(0.1 * scale, 0.15 * scale, 2.6 * scale, M('#5a4632', { roughness: 0.9 }), 0, 1.4 * scale + 0.1, 0, 8));
  const c1 = M('#2f7d43', { roughness: 0.9 }), c2 = M('#3f9a55', { roughness: 0.9 }), c3 = M('#286b3a', { roughness: 0.9 });
  g.add(sph(0.95 * scale, c1, 0, 3.3 * scale, 0, 10)); g.add(sph(0.75 * scale, c2, 0.6 * scale, 3.0 * scale, 0.2 * scale, 10)); g.add(sph(0.7 * scale, c3, -0.55 * scale, 2.9 * scale, -0.25 * scale, 10)); g.add(sph(0.62 * scale, c2, 0.1 * scale, 3.85 * scale, 0.1 * scale, 10));
  g.add(blobShadow(2.2, 2.2, 0.25));
  return g;
}
function mkDumpster() {
  const g = new T.Group(); const c = M('#2f6f4f', { roughness: 0.6, metalness: 0.3 });
  g.add(box(2.2, 1.25, 1.15, c, 0, 0.75, 0));
  g.add(box(2.26, 0.1, 1.2, M('#1f2937', { roughness: 0.5, metalness: 0.4 }), 0, 1.41, 0));
  const lid = box(2.15, 0.06, 1.1, M('#111827', { roughness: 0.6 }), 0, 1.5, 0.06); lid.rotation.x = -0.12; g.add(lid);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) g.add(cyl(0.09, 0.09, 0.08, M('#111'), sx * 0.85, 0.09, sz * 0.45, 10)).rotation.z = Math.PI / 2;
  return g;
}
function mkBillboard(text, sub, w, h, bg, fg) {
  const g = new T.Group(); w = w || 6; h = h || 3;
  const tex = textTexture(text, { w: 512, h: Math.round(512 * h / w), bg: bg || '#7b2dff', fg: fg || '#fff', size: 90, sub: sub || '' });
  g.add(box(w, h, 0.25, M('#1b2130', { roughness: 0.5, metalness: 0.4 }), 0, 0, 0));
  g.add(planeMesh(w - 0.2, h - 0.2, MB('#ffffff', { map: tex }), 0, 0, 0.14));
  return g;
}
function mkCrane() {
  const g = new T.Group(); const yellow = M('#f5b301', { roughness: 0.5, metalness: 0.2 }), grey = M('#3f4756', { roughness: 0.5, metalness: 0.4 });
  // mast
  const mast = new T.Group(); g.add(mast);
  const H = 34;
  for (const sx of [-0.6, 0.6]) for (const sz of [-0.6, 0.6]) mast.add(box(0.14, H, 0.14, yellow, sx, H / 2, sz));
  for (let y = 1; y < H; y += 2) {
    mast.add(box(1.2, 0.09, 0.09, yellow, 0, y, 0.6)); mast.add(box(1.2, 0.09, 0.09, yellow, 0, y, -0.6));
    mast.add(box(0.09, 0.09, 1.2, yellow, 0.6, y, 0)); mast.add(box(0.09, 0.09, 1.2, yellow, -0.6, y, 0));
    const d1 = box(1.7, 0.07, 0.07, yellow, 0, y + 1, 0.6); d1.rotation.z = 0.63; mast.add(d1);
    const d2 = box(0.07, 0.07, 1.7, yellow, 0.6, y + 1, 0); d2.rotation.x = 0.63; mast.add(d2);
  }
  // slewing jib
  const top = new T.Group(); top.position.y = H; g.add(top);
  top.add(box(0.9, 0.5, 0.9, grey, 0, 0.25, 0));
  // peak
  top.add(box(0.35, 4.2, 0.35, yellow, 0, 2.4, 0)); top.add(box(0.2, 0.3, 0.2, MB('#ff3b3b'), 0, 4.65, 0));
  // jib (toward +x)
  top.add(box(30, 0.22, 0.3, yellow, 11, 0.5, 0.45)); top.add(box(30, 0.22, 0.3, yellow, 11, 0.5, -0.45));
  for (let x = -3; x < 25; x += 2) { top.add(box(0.08, 0.08, 0.9, yellow, x, 0.5, 0)); const d = box(2.9, 0.07, 0.07, yellow, x + 1, 0.9, 0); d.rotation.z = Math.sign(1) * 0.3; top.add(d); }
  top.add(box(30, 0.06, 3.0, MB('#ffd23f', { transparent: true, opacity: 0.0 }), 11, 0.5, 0)); // spacer
  // counter jib
  top.add(box(9, 0.25, 1.2, yellow, -7, 0.5, 0)); top.add(box(2.6, 1.5, 1.8, grey, -10.5, 0.1, 0));
  // cabin
  top.add(box(1.6, 1.6, 1.4, yellow, -0.5, -0.6, 1.2)); top.add(box(1.2, 0.8, 0.05, MB('#0f1c30'), -0.5, -0.45, 1.92));
  // tie cables
  const cab1 = box(33, 0.06, 0.06, grey, 5, 2.5, 0); cab1.rotation.z = -0.19; top.add(cab1);
  const cab2 = box(11, 0.06, 0.06, grey, -5.5, 2.5, 0); cab2.rotation.z = 0.44; top.add(cab2);
  // trolley & hook
  const trolley = new T.Group(); trolley.position.set(14, 0.35, 0); top.add(trolley);
  trolley.add(box(1.4, 0.3, 1.2, grey, 0, 0, 0));
  const cable = box(0.06, 12, 0.06, grey, 0, -6, 0); trolley.add(cable);
  const hookBlock = new T.Group(); hookBlock.position.y = -12; trolley.add(hookBlock);
  hookBlock.add(box(0.5, 0.7, 0.5, yellow, 0, 0, 0)); hookBlock.add(box(3.2, 0.16, 0.16, yellow, 0, -0.6, 0));
  g.userData.trolley = trolley; g.userData.hook = hookBlock; g.userData.top = top;
  return g;
}
function mkWaterTower() {
  const g = new T.Group(); const wood = M('#6b4e35', { roughness: 0.9 }), dark = M('#2a2e38', { roughness: 0.6, metalness: 0.4 });
  for (const sx of [-0.7, 0.7]) for (const sz of [-0.7, 0.7]) g.add(box(0.1, 2.4, 0.1, dark, sx, 1.2, sz));
  g.add(cyl(1.25, 1.25, 2.2, wood, 0, 3.5, 0, 14)); g.add(cyl(0.15, 1.35, 0.9, M('#4f3d2c', { roughness: 0.9 }), 0, 5.05, 0, 14));
  return g;
}
function mkACUnit() { const g = new T.Group(); g.add(box(1.2, 0.8, 0.9, M('#9aa3b0', { roughness: 0.5, metalness: 0.4 }), 0, 0.4, 0)); g.add(cyl(0.3, 0.3, 0.05, M('#3a404c'), 0, 0.85, 0, 12)); return g; }

/* ------------------------------ vehicles ------------------------------ */
function mkWheel(r, w) {
  const g = new T.Group(); const tire = M('#111317', { roughness: 0.9 }), hub = M('#aab2c0', { metalness: 0.7, roughness: 0.3 });
  const t = cyl(r, r, w, tire, 0, 0, 0, 16); t.rotation.x = Math.PI / 2; g.add(t);
  const h = cyl(r * 0.55, r * 0.55, w + 0.02, hub, 0, 0, 0, 10); h.rotation.x = Math.PI / 2; g.add(h);
  return g;
}
function mkVehicle(type, color) {
  const g = new T.Group();
  const bodyM = M(color || '#c9ced8', { roughness: 0.35, metalness: 0.35 });
  const dark = M('#15171c', { roughness: 0.7 });
  const glass = GLASS_DARK();
  let L = 4.5, Wd = 1.86, wheelR = 0.34;
  if (type === 'bus') {
    L = 11.2; Wd = 2.5; wheelR = 0.5;
    g.add(box(L, 2.5, Wd, bodyM, 0, 1.75, 0));
    g.add(box(L, 0.5, Wd + 0.02, M('#e8eef8', { roughness: 0.5 }), 0, 0.72, 0));
    g.add(box(L * 0.96, 1.05, Wd + 0.03, glass, 0, 2.08, 0));
    for (let i = 0; i < 10; i++) g.add(box(0.12, 1.1, Wd + 0.06, bodyM, -L / 2 + 0.8 + i * (L - 1.6) / 9, 2.08, 0));
    g.add(box(L, 0.14, Wd, M('#1d4ed8', { roughness: 0.5 }), 0, 1.38, 0));
    const sign = planeMesh(2.4, 0.4, MB('#111', { map: textTexture('M15 · DOWNTOWN', { w: 256, h: 48, bg: '#0b1220', fg: '#ffb547', size: 24 }) }), 0, 2.74, Wd / 2 + 0.02); g.add(sign);
    g.add(box(0.1, 0.3, Wd - 0.4, MB('#fff6c8'), L / 2 + 0.01, 1.1, 0));
    g.add(box(0.1, 0.3, Wd - 0.4, MB('#ff4b4b'), -L / 2 - 0.01, 1.1, 0));
    for (const sx of [-L * 0.32, L * 0.32]) for (const sz of [-1, 1]) { const w = mkWheel(wheelR, 0.32); w.position.set(sx, wheelR, sz * (Wd / 2 - 0.05)); g.add(w); }
    g.add(blobShadow(L + 0.8, Wd + 0.7, 0.32));
    g.userData = { len: L, width: Wd, type };
    return g;
  }
  if (type === 'truck') {
    L = 6.6;
    g.add(box(4.4, 2.5, 2.2, M('#eef1f6', { roughness: 0.6 }), -1.0, 1.85, 0)); // cargo box
    g.add(box(2.0, 2.0, 2.05, bodyM, 2.2, 1.5, 0)); // cab
    g.add(box(0.08, 0.8, 1.7, glass, 3.22, 1.95, 0));
    g.add(box(1.2, 0.7, 2.06, glass, 2.45, 1.95, 0));
    g.add(box(6.6, 0.3, 1.9, dark, 0, 0.6, 0));
    g.add(box(0.1, 0.25, 1.6, MB('#fff6c8'), 3.23, 0.9, 0));
    g.add(box(0.1, 0.25, 1.6, MB('#ff4b4b'), -3.22, 0.9, 0));
    for (const sx of [-2.2, 2.1]) for (const sz of [-1, 1]) { const w = mkWheel(0.42, 0.32); w.position.set(sx, 0.42, sz * 0.95); g.add(w); }
    g.add(blobShadow(7.2, 2.8, 0.32));
    g.userData = { len: L, width: 2.3, type };
    return g;
  }
  // car family
  const isVan = type === 'van', isSUV = type === 'suv', isTaxi = type === 'taxi';
  L = isVan ? 5.0 : 4.5; Wd = isVan ? 2.0 : 1.86;
  const hBody = isVan ? 1.2 : (isSUV ? 0.85 : 0.7);
  const yBase = isSUV || isVan ? 0.55 : 0.46;
  g.add(box(L, hBody, Wd, bodyM, 0, yBase + hBody / 2, 0));
  // cabin
  const cabL = isVan ? L * 0.72 : (isSUV ? L * 0.56 : L * 0.48);
  const cabH = isVan ? 0.82 : (isSUV ? 0.72 : 0.58);
  const cabX = isVan ? -L * 0.09 : -L * 0.04;
  g.add(box(cabL, cabH, Wd - 0.14, bodyM, cabX, yBase + hBody + cabH / 2 - 0.02, 0));
  // windows
  g.add(box(cabL * 0.86, cabH * 0.62, Wd - 0.1, glass, cabX, yBase + hBody + cabH * 0.5, 0));
  g.add(box(cabL * 0.86, cabH * 0.62, Wd - 0.12, glass, cabX, yBase + hBody + cabH * 0.5, 0));
  g.add(box(0.07, cabH * 0.74, Wd - 0.14, bodyM, cabX + 0.02, yBase + hBody + cabH / 2, 0)); // B-pillar
  // bumpers
  g.add(box(0.16, 0.22, Wd - 0.06, dark, L / 2 + 0.02, yBase + 0.16, 0)); g.add(box(0.16, 0.22, Wd - 0.06, dark, -L / 2 - 0.02, yBase + 0.16, 0));
  // lights
  g.add(box(0.08, 0.16, 0.34, MB('#fff3c4'), L / 2 + 0.04, yBase + hBody * 0.62, Wd / 2 - 0.32)); g.add(box(0.08, 0.16, 0.34, MB('#fff3c4'), L / 2 + 0.04, yBase + hBody * 0.62, -Wd / 2 + 0.32));
  g.add(box(0.08, 0.16, 0.34, MB('#ff3b3b'), -L / 2 - 0.04, yBase + hBody * 0.62, Wd / 2 - 0.32)); g.add(box(0.08, 0.16, 0.34, MB('#ff3b3b'), -L / 2 - 0.04, yBase + hBody * 0.62, -Wd / 2 + 0.32));
  // grille
  g.add(box(0.06, 0.2, 0.7, dark, L / 2 + 0.03, yBase + hBody * 0.3, 0));
  // wheels
  for (const sx of [-L * 0.31, L * 0.31]) for (const sz of [-1, 1]) { const w = mkWheel(wheelR, 0.24); w.position.set(sx, wheelR, sz * (Wd / 2 - 0.04)); g.add(w); }
  if (isTaxi) {
    // checker stripe + roof sign + medallion
    g.add(box(L * 0.9, 0.09, Wd + 0.015, M('#111827', { roughness: 0.5 }), 0, yBase + hBody * 0.55, 0));
    for (let i = 0; i < 16; i++) g.add(box(0.18, 0.09, Wd + 0.02, M('#f8fafc', { roughness: 0.5 }), -L * 0.42 + i * L * 0.84 / 15, yBase + hBody * 0.55, 0));
    const sign = new T.Group(); sign.position.set(cabX, yBase + hBody + cabH + 0.13, 0); g.add(sign);
    sign.add(box(0.9, 0.28, 0.42, M('#fff3b0', { emissive: '#ffcf5c', ei: 0.6 }), 0, 0, 0));
    sign.add(planeMesh(0.8, 0.2, MB('#111', { map: textTexture('TAXI', { w: 128, h: 32, bg: '#ffe27a', fg: '#111', size: 24 }) }), 0, 0, 0.215)); sign.children[sign.children.length - 1].rotation.y = 0;
    g.add(box(0.5, 0.3, 0.02, MB('#ffd23f'), -L / 2 - 0.07, yBase + hBody + 0.2, 0.5));
  }
  if (isVan) g.add(box(0.09, 0.55, Wd + 0.014, glass, cabX + L * 0.36, yBase + hBody + 0.12, 0));
  g.add(blobShadow(L + 0.4, Wd + 0.5, 0.3));
  g.userData = { len: L, width: Wd, type: isTaxi ? 'taxi' : type };
  return g;
}

/* ------------------------------ people -------------------------------- */
function addHat(head, hat, color) {
  const cm = M(color || '#222831', { roughness: 0.7 });
  if (hat === 'cap') { const c = new T.Mesh(G.sph(10), cm); c.scale.set(0.27, 0.15, 0.27); c.position.set(0, 0.235, -0.005); head.add(c); head.add(box(0.2, 0.03, 0.16, cm, 0, 0.19, 0.17)); }
  else if (hat === 'visor') { head.add(box(0.22, 0.035, 0.2, cm, 0, 0.21, 0.15)); head.add(box(0.26, 0.05, 0.05, cm, 0, 0.22, 0.0)); }
  else if (hat === 'chef') { const c = cyl(0.135, 0.12, 0.17, M('#ffffff', { roughness: 0.85 }), 0, 0.34, 0, 14); head.add(c); const p = new T.Mesh(G.sph(12), M('#ffffff', { roughness: 0.85 })); p.scale.set(0.33, 0.2, 0.33); p.position.set(0, 0.44, 0); head.add(p); }
  else if (hat === 'hardhat') { const c = new T.Mesh(G.sph(12), M(color || '#ffd23f', { roughness: 0.4 })); c.scale.set(0.31, 0.19, 0.31); c.position.set(0, 0.245, 0); head.add(c); head.add(box(0.32, 0.035, 0.34, M(color || '#ffd23f', { roughness: 0.4 }), 0, 0.22, 0.06)); }
  else if (hat === 'welder') { head.add(box(0.25, 0.17, 0.1, M('#1f2937', { roughness: 0.4, metalness: 0.4 }), 0, 0.19, 0.12)); head.add(box(0.2, 0.07, 0.02, MB('#1e3a5f'), 0, 0.2, 0.175)); }
  else if (hat === 'mask') { head.add(box(0.22, 0.11, 0.06, M('#dbeafe', { roughness: 0.6 }), 0, 0.13, 0.125)); }
}
function makePerson(look) {
  const L = Object.assign({ skin: '#e8b48f', hair: '#2a1d16', shirt: '#3b6ea5', pants: '#1f2937', shoes: '#111827', hat: null, hatColor: null, accent: null, scale: 1.0, hairLong: false, dress: false }, look || {});
  const g = new T.Group(); g.scale.setScalar(L.scale || 1);
  const skinM = M(L.skin, { roughness: 0.8 }), pantsM = M(L.pants, { roughness: 0.9 }), shirtM = M(L.shirt, { roughness: 0.86 }), shoeM = M(L.shoes, { roughness: 0.6 }), hairM = M(L.hair, { roughness: 0.92 });
  const hips = new T.Group(); hips.position.y = 0.94; g.add(hips);
  const torso = new T.Group(); hips.add(torso);
  torso.add(box(0.42, 0.50, 0.23, shirtM, 0, 0.27, 0));
  torso.add(box(0.43, 0.055, 0.24, M('#161a22', { roughness: 0.6 }), 0, 0.035, 0));
  if (L.accent) torso.add(box(0.34, 0.34, 0.02, M(L.accent, { roughness: 0.85 }), 0, 0.27, 0.121));
  if (L.dress) torso.add(box(0.44, 0.26, 0.26, shirtM, 0, -0.08, 0));
  const head = new T.Group(); head.position.set(0, 0.53, 0); torso.add(head);
  head.add(box(0.12, 0.1, 0.12, skinM, 0, 0.03, 0));
  const skull = new T.Mesh(G.sph(12), skinM); skull.scale.set(0.25, 0.295, 0.255); skull.position.set(0, 0.175, 0); head.add(skull);
  const hair = new T.Mesh(G.sph(12), hairM); hair.scale.set(0.262, 0.28, 0.265); hair.position.set(0, 0.188, -0.014); head.add(hair);
  if (L.hairLong) head.add(box(0.2, 0.22, 0.08, hairM, 0, 0.07, -0.11));
  const eyeM = M('#1a1412', { roughness: 0.5 });
  head.add(box(0.03, 0.02, 0.012, eyeM, -0.048, 0.19, 0.118)); head.add(box(0.03, 0.02, 0.012, eyeM, 0.048, 0.19, 0.118));
  head.add(box(0.06, 0.012, 0.01, M('#a25b52', { roughness: 0.7 }), 0, 0.115, 0.118));
  if (L.hat) addHat(head, L.hat, L.hatColor || L.accent);
  const mkArm = (side) => {
    const sh = new T.Group(); sh.position.set(side * 0.27, 0.44, 0); torso.add(sh);
    sh.add(box(0.115, 0.32, 0.13, shirtM, 0, -0.16, 0));
    const el = new T.Group(); el.position.set(0, -0.32, 0); sh.add(el);
    el.add(box(0.10, 0.29, 0.115, shirtM, 0, -0.145, 0));
    el.add(box(0.085, 0.095, 0.09, skinM, 0, -0.31, 0));
    return { sh, el };
  };
  const armL = mkArm(-1), armR = mkArm(1);
  const mkLeg = (side) => {
    const hip = new T.Group(); hip.position.set(side * 0.11, 0, 0); hips.add(hip);
    hip.add(box(0.15, 0.44, 0.17, pantsM, 0, -0.22, 0));
    const knee = new T.Group(); knee.position.set(0, -0.44, 0); hip.add(knee);
    knee.add(box(0.13, 0.42, 0.15, pantsM, 0, -0.21, 0));
    knee.add(box(0.14, 0.09, 0.27, shoeM, 0, -0.435, 0.05));
    return { hip, knee };
  };
  const legL = mkLeg(-1), legR = mkLeg(1);
  return { group: g, hips, torso, head, armL, armR, legL, legR, phase: Math.random() * 6.28, carry: null, carryKind: null, look: L, curSpeed: 0 };
}
function setPersonCarry(p, kind) {
  if (p.carryKind === kind) return;
  if (p.carry) { p.carry.parent && p.carry.parent.remove(p.carry); p.carry = null; }
  p.carryKind = kind || null;
  if (!kind) return;
  const c = new T.Group();
  if (kind === 'box') { c.add(box(0.42, 0.32, 0.34, M('#b98a52', { roughness: 0.9 }), 0, 0, 0)); c.add(box(0.43, 0.06, 0.35, M('#7a5a34', { roughness: 0.5 }), 0, 0.12, 0)); c.position.set(0, 0.2, 0.38); p.torso.add(c); }
  else if (kind === 'tray') { c.add(cyl(0.24, 0.24, 0.025, M('#c9ced6', { metalness: 0.7, roughness: 0.3 }), 0, 0, 0, 16)); c.add(cyl(0.1, 0.1, 0.035, M('#f8fafc', { roughness: 0.5 }), 0.05, 0.03, 0.04, 12)); c.position.set(0, -0.36, 0.07); p.armR.el.add(c); }
  else if (kind === 'mop') { c.add(cyl(0.02, 0.02, 1.25, M('#a58155', { roughness: 0.8 }), 0, -0.2, 0, 6)); const hd = box(0.34, 0.08, 0.16, M('#cbd5e1', { roughness: 0.8 }), 0, -0.83, 0); c.add(hd); c.position.set(0.12, 0.36, 0.34); c.rotation.x = 0.35; p.torso.add(c); }
  else if (kind === 'tool') { c.add(box(0.08, 0.34, 0.08, M('#1f2937', { roughness: 0.5, metalness: 0.4 }), 0, 0, 0)); c.position.set(0, -0.36, 0.08); c.rotation.x = 0.6; p.armR.el.add(c); }
  p.carry = c;
}
function posePerson(p, dt, speed, action, t) {
  p.curSpeed = speed;
  const walking = speed > 0.15;
  if (walking) p.phase += dt * (4.2 + speed * 2.0);
  const k = Math.min(1, dt * 10);
  const a = action || 'stand';
  const ph = p.phase;
  const sw = walking ? Math.sin(ph) * clamp(speed / 2.4, 0.45, 1) * 0.58 : 0;
  // defaults
  let lHip = sw, rHip = -sw, lKnee = walking ? Math.max(0, -Math.sin(ph)) * 0.85 : 0, rKnee = walking ? Math.max(0, Math.sin(ph)) * 0.85 : 0;
  let lSh = -sw * 0.8, rSh = sw * 0.8, lEl = -0.18, rEl = -0.18, torsoX = 0, torsoZ = 0, torsoY = 0, headY = 0, headX = 0;
  let bob = walking ? Math.abs(Math.sin(ph)) * 0.03 : Math.sin(t * 1.4 + p.phase) * 0.008;
  let carry = null;
  switch (a) {
    case 'counter': lSh = -0.62; lEl = -0.72; rSh = -0.95 + Math.sin(t * 7 + p.phase) * 0.09; rEl = -0.8 + Math.sin(t * 7 + p.phase * 2) * 0.14; torsoX = 0.06; headX = 0.18; if (walking) { lHip = sw; rHip = -sw; } break;
    case 'type': lSh = -1.02 + Math.sin(t * 15 + p.phase) * 0.03; rSh = -1.02 + Math.sin(t * 15 + p.phase + 1.3) * 0.03; lEl = -0.92; rEl = -0.92; torsoX = 0.1; headX = 0.12; if (walking) { lHip = sw; rHip = -sw; } break;
    case 'cook': lSh = -0.95 + Math.sin(t * 9 + p.phase) * 0.16; lEl = -0.88 + Math.sin(t * 9 + p.phase) * 0.22; rSh = -0.82; rEl = -0.8; torsoX = 0.12; headX = 0.22; if (walking) { lHip = sw; rHip = -sw; } break;
    case 'oven': lSh = -1.18 + Math.sin(t * 2.2 + p.phase) * 0.2; rSh = -1.18 + Math.sin(t * 2.2 + p.phase) * 0.2; lEl = -0.45; rEl = -0.45; torsoX = 0.08 + Math.sin(t * 2.2 + p.phase) * 0.06; headX = 0.15; break;
    case 'carry': lSh = -0.95; rSh = -0.95; lEl = -0.88; rEl = -0.88; carry = 'box'; torsoX = 0.04; break;
    case 'serve': rSh = -0.95 + (walking ? Math.sin(ph) * 0.04 : 0); rEl = -1.05; lSh = walking ? -sw * 0.8 : -0.25; lEl = walking ? -0.3 : -0.5; carry = 'tray'; break;
    case 'clean': lSh = -0.55; rSh = -0.72; lEl = -0.35; rEl = -0.55; torsoX = 0.16; torsoZ = Math.sin(t * 2.2 + p.phase) * 0.08; carry = 'mop'; headX = 0.18; break;
    case 'sink': lSh = -0.9 + Math.sin(t * 6 + p.phase) * 0.08; rSh = -0.9 + Math.cos(t * 6 + p.phase) * 0.08; lEl = -0.8; rEl = -0.8; torsoX = 0.14; headX = 0.2; break;
    case 'lift': lSh = -0.75 + Math.sin(t * 2 + p.phase) * 0.55; rSh = -0.75 + Math.sin(t * 2 + p.phase) * 0.55; lEl = -0.75; rEl = -0.75; torsoX = 0.06; break;
    case 'spark': lSh = -1.02 + Math.sin(t * 22 + p.phase) * 0.04; rSh = -1.02 + Math.sin(t * 22 + p.phase + 1) * 0.04; lEl = -0.7; rEl = -0.7; torsoX = 0.12; headX = 0.18; carry = 'tool'; break;
    case 'spray': rSh = -0.95 + Math.sin(t * 3.2 + p.phase) * 0.45; rEl = -0.55; lSh = -0.6; lEl = -0.7; torsoX = 0.05; break;
    case 'guard': headY = Math.sin(t * 0.7 + p.phase) * 0.55; torsoY = Math.sin(t * 0.35 + p.phase) * 0.18; break;
    case 'manage': headY = Math.sin(t * 0.9 + p.phase) * 0.45; lSh = walking ? lSh : -0.25; lEl = walking ? lEl : -0.6; rSh = walking ? rSh : -0.2; rEl = walking ? rEl : -0.5; break;
    default: headY = Math.sin(t * 0.5 + p.phase) * 0.25; break;
  }
  if (a === 'manage' && !walking) { lHip = 0; rHip = 0; lKnee = 0; rKnee = 0; }
  setPersonCarry(p, carry);
  p.hips.position.y = 0.94 + bob;
  p.hips.rotation.y = walking ? Math.sin(ph) * 0.06 : 0;
  p.torso.rotation.x = lerp(p.torso.rotation.x || 0, torsoX, k);
  p.torso.rotation.z = lerp(p.torso.rotation.z || 0, torsoZ, k);
  p.torso.rotation.y = lerp(p.torso.rotation.y || 0, torsoY, k);
  p.head.rotation.y = lerp(p.head.rotation.y || 0, headY, k);
  p.head.rotation.x = lerp(p.head.rotation.x || 0, headX, k);
  p.legL.hip.rotation.x = lerp(p.legL.hip.rotation.x, lHip, k);
  p.legR.hip.rotation.x = lerp(p.legR.hip.rotation.x, rHip, k);
  p.legL.knee.rotation.x = lerp(p.legL.knee.rotation.x, lKnee, k);
  p.legR.knee.rotation.x = lerp(p.legR.knee.rotation.x, rKnee, k);
  p.armL.sh.rotation.x = lerp(p.armL.sh.rotation.x, lSh, k);
  p.armR.sh.rotation.x = lerp(p.armR.sh.rotation.x, rSh, k);
  p.armL.el.rotation.x = lerp(p.armL.el.rotation.x, lEl, k);
  p.armR.el.rotation.x = lerp(p.armR.el.rotation.x, rEl, k);
  p.armL.sh.rotation.z = lerp(p.armL.sh.rotation.z, -0.06, k);
  p.armR.sh.rotation.z = lerp(p.armR.sh.rotation.z, 0.06, k);
}

/* ------------------------------ random looks -------------------------- */
const SKIN_TONES = ['#f2c9a5', '#e8b48f', '#d29a6c', '#b97c50', '#8d5a3b', '#6f4a33', '#f5d7bd'];
const HAIR_COLS = ['#1c1917', '#2a1d16', '#3a2a20', '#6b4a2f', '#c9b28a', '#8a8f9c', '#111113', '#a0522d', '#d4a373'];
const COAT_COLS = ['#334155', '#7c2d3a', '#1f4f6b', '#0f766e', '#6b3fa0', '#b04a5a', '#2d4a7a', '#4b5563', '#a16207', '#9a3412', '#be185d', '#1e3a8a', '#3b6b55', '#d1d5db'];
const PANTS_COLS = ['#1f2937', '#111827', '#374151', '#292524', '#1e293b', '#312e81', '#3f3f46', '#475569'];
function randomLook() {
  const r = Math.random;
  return { skin: SKIN_TONES[Math.floor(r() * SKIN_TONES.length)], hair: HAIR_COLS[Math.floor(r() * HAIR_COLS.length)], shirt: COAT_COLS[Math.floor(r() * COAT_COLS.length)], pants: PANTS_COLS[Math.floor(r() * PANTS_COLS.length)], shoes: r() < 0.5 ? '#111827' : '#e5e7eb', hairLong: r() < 0.3, dress: r() < 0.1, scale: 0.93 + r() * 0.12 };
}

function initEngine() {
  buildTextures();
  TEX.scr1 = canvasTexture(128, 80, (x, w, h) => {
    x.fillStyle = '#0f2a4a'; x.fillRect(0, 0, w, h); x.fillStyle = '#5eead4'; x.fillRect(8, 8, 44, 6); x.fillStyle = '#e2e8f0';
    for (let i = 0; i < 6; i++) { x.fillRect(8, 22 + i * 9, 30 + Math.random() * 70, 3); } x.fillStyle = '#38bdf8'; x.fillRect(62, 8, 56, 26);
  });
  TEX.scr2 = canvasTexture(128, 80, (x, w, h) => {
    x.fillStyle = '#22124a'; x.fillRect(0, 0, w, h); x.fillStyle = '#c084fc'; x.fillRect(8, 8, 60, 6);
    for (let i = 0; i < 5; i++) { x.fillStyle = ['#38bdf8', '#f472b6', '#fbbf24', '#4ade80'][i % 4]; x.fillRect(8 + (i % 3) * 40, 24 + Math.floor(i / 3) * 26, 32, 18); }
  });
  TEX.brickRed = TEX.brick('#9a4a3a', 'rgba(60,25,20,0.55)');
  TEX.brickBrown = TEX.brick('#7a5540', 'rgba(40,25,18,0.55)');
  TEX.brickTan = TEX.brick('#b08a6a', 'rgba(80,60,45,0.5)');
  TEX.brickGrey = TEX.brick('#77787d', 'rgba(40,42,48,0.55)');
}
