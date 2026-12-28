/* =========================================================================
   NYC BUSINESS 3D – interiors3d.js
   Bygningsskaller (facade, dør, vinduer, skilte) og indendørs indretning
   for alle 12 virksomheder + den detaljerede lemonadebod.
   ========================================================================= */

const INT = {};

function placeProp(b, prop, lx, lz, rotDeg, cw, cd) {
  prop.position.set(lx, 0, lz);
  prop.rotation.y = (rotDeg || 0) * DEG;
  b.interior.add(prop);
  if (cw && cd) {
    const r = ((rotDeg || 0) % 180 + 180) % 180;
    const w = (r === 90) ? cd : cw, d = (r === 90) ? cw : cd;
    addLocalCollider(b, lx - w / 2, lx + w / 2, lz - d / 2, lz + d / 2, { tag: 'prop' });
  }
  return prop;
}
function addCeilLight(b, lx, lz, w, d, color) {
  const c = mkCeilingLight(w || 1.6, d || 0.4, color || '#fff4d8');
  c.position.set(lx, b.H - 0.12, lz);
  b.interior.add(c);
  // hanging rods
  b.interior.add(box(0.02, 0.12, 0.02, M('#9aa3b2', { metalness: 0.6, roughness: 0.4 }), lx - w * 0.35, b.H - 0.06, lz));
  b.interior.add(box(0.02, 0.12, 0.02, M('#9aa3b2', { metalness: 0.6, roughness: 0.4 }), lx + w * 0.35, b.H - 0.06, lz));
  return c;
}
// Axis-aligned interior wall segment with collider. (x0,z0)-(x1,z1) must be horizontal or vertical.
function roomWall(b, x0, z0, x1, z1, h, mat, thick) {
  thick = thick || 0.16; h = h || b.H;
  if (Math.abs(x0 - x1) < 0.001) {
    const len = Math.abs(z1 - z0);
    b.interior.add(box(thick, h, len, mat, x0, h / 2, (z0 + z1) / 2));
    addLocalCollider(b, x0 - thick / 2, x0 + thick / 2, Math.min(z0, z1), Math.max(z0, z1), { tag: 'wall' });
  } else {
    const len = Math.abs(x1 - x0);
    b.interior.add(box(len, h, thick, mat, (x0 + x1) / 2, h / 2, z0));
    addLocalCollider(b, Math.min(x0, x1), Math.max(x0, x1), z0 - thick / 2, z0 + thick / 2, { tag: 'wall' });
  }
}
function wallOnBack(b, prop, x, y) { prop.position.set(x, y, b.D - 0.09); prop.rotation.y = Math.PI; b.interior.add(prop); return prop; }
function wallOnLeft(b, prop, z, y) { prop.position.set(-b.W / 2 + 0.09, y, z); prop.rotation.y = Math.PI / 2; b.interior.add(prop); return prop; }
function wallOnRight(b, prop, z, y) { prop.position.set(b.W / 2 - 0.09, y, z); prop.rotation.y = -Math.PI / 2; b.interior.add(prop); return prop; }

function staffOnlySign(b, lx, lz, rotY) {
  const m = planeMesh(0.9, 0.28, MB('#ffffff', { map: textTexture('STAFF ONLY', { w: 256, h: 80, bg: '#b91c1c', fg: '#ffffff', size: 44, border: '#ffffff' }) }), lx, 2.35, lz);
  m.rotation.y = (rotY || 0) * DEG;
  b.interior.add(m);
}

/* ============================ BUILDING SHELL ========================== */
function buildShell(b, theme) {
  const W = b.W, D = b.D, H = b.H, hw = W / 2;
  const g = b.interior;
  const wallM = theme.wall || M('#dcd6ca', { roughness: 0.9 });
  const wallOut = theme.wallOut || wallM;
  const trimM = M(theme.trim || '#2c3340', { roughness: 0.55, metalness: 0.2 });
  const baseM = M(theme.base || theme.trim || '#2c3340', { roughness: 0.6 });
  const glassM = GLASS();

  // floor & ceiling
  // Gulvet ligger 1,4 cm over fortovsfladen (samme plan gav z-fighting/flimmer i bl.a. pizzeriaet)
  g.add(box(W, 0.08, D, theme.floor || M('#8f9298', { roughness: 0.85 }), 0, -0.026, D / 2, false, true));
  g.add(box(W + 0.2, 0.16, D + 0.2, M(theme.ceil || '#e9e7e1', { roughness: 0.92 }), 0, H + 0.09, D / 2, false, false));
  // interior walls
  g.add(box(0.24, H, D + 0.3, wallM, -hw - 0.12, H / 2, D / 2, false, true));
  g.add(box(0.24, H, D + 0.3, wallM, hw + 0.12, H / 2, D / 2, false, true));
  // bagvæg – evt. med en udkørselsåbning (backOpening, fx bilvaskens gennemkørsel)
  const bo = theme.backOpening;
  const boL = bo ? [(-hw - 0.25), (bo.x - bo.w / 2)] : null, boR = bo ? [(bo.x + bo.w / 2), (hw + 0.25)] : null;
  if (bo) {
    g.add(box(boL[1] - boL[0], H, 0.24, wallM, (boL[0] + boL[1]) / 2, H / 2, D + 0.12, false, true));
    g.add(box(boR[1] - boR[0], H, 0.24, wallM, (boR[0] + boR[1]) / 2, H / 2, D + 0.12, false, true));
    g.add(box(bo.w, H - bo.h, 0.24, wallM, bo.x, bo.h + (H - bo.h) / 2, D + 0.12, false, true));
    g.add(box(0.18, bo.h, 0.36, trimM, bo.x - bo.w / 2 - 0.03, bo.h / 2, D + 0.04, false, false));
    g.add(box(0.18, bo.h, 0.36, trimM, bo.x + bo.w / 2 + 0.03, bo.h / 2, D + 0.04, false, false));
    g.add(box(bo.w + 0.36, 0.18, 0.36, trimM, bo.x, bo.h + 0.03, D + 0.04, false, false));
  } else {
    g.add(box(W + 0.5, H, 0.24, wallM, 0, H / 2, D + 0.12, false, true));
  }
  // wainscot / baseboard
  g.add(box(0.04, 0.16, D, baseM, -hw + 0.02, 0.08, D / 2, false, false));
  g.add(box(0.04, 0.16, D, baseM, hw - 0.02, 0.08, D / 2, false, false));
  if (bo) {
    g.add(box(boL[1] - boL[0], 0.16, 0.04, baseM, (boL[0] + boL[1]) / 2, 0.08, D - 0.02, false, false));
    g.add(box(boR[1] - boR[0], 0.16, 0.04, baseM, (boR[0] + boR[1]) / 2, 0.08, D - 0.02, false, false));
  } else g.add(box(W, 0.16, 0.04, baseM, 0, 0.08, D - 0.02, false, false));
  if (theme.wainscot) {
    const wh = theme.wainscotH || 1.05, wm = M(theme.wainscot, { roughness: 0.75 });
    g.add(box(0.03, wh, D, wm, -hw + 0.035, wh / 2, D / 2, false, false));
    g.add(box(0.03, wh, D, wm, hw - 0.035, wh / 2, D / 2, false, false));
    if (bo) {
      g.add(box(boL[1] - boL[0], wh, 0.03, wm, (boL[0] + boL[1]) / 2, wh / 2, D - 0.035, false, false));
      g.add(box(boR[1] - boR[0], wh, 0.03, wm, (boR[0] + boR[1]) / 2, wh / 2, D - 0.035, false, false));
    } else g.add(box(W, wh, 0.03, wm, 0, wh / 2, D - 0.035, false, false));
  }
  // wall colliders
  addLocalCollider(b, -hw - 0.3, -hw + 0.02, -0.2, D + 0.3, { tag: 'wall' });
  addLocalCollider(b, hw - 0.02, hw + 0.3, -0.2, D + 0.3, { tag: 'wall' });
  if (bo) {
    addLocalCollider(b, -hw - 0.3, bo.x - bo.w / 2, D - 0.02, D + 0.3, { tag: 'wall' });
    addLocalCollider(b, bo.x + bo.w / 2, hw + 0.3, D - 0.02, D + 0.3, { tag: 'wall' });
  } else addLocalCollider(b, -hw - 0.3, hw + 0.3, D - 0.02, D + 0.3, { tag: 'wall' });

  // ---------------- facade ----------------
  const du = theme.doorU || 0, dw = 1.9, dh = 2.65;
  const dp = theme.drivePort; // {x, w, h} – fx bilvaskens garageport
  // Åbninger i facaden: dør + evt. drive-in-port. Resten er faste vægstykker med rudeudsnit.
  const openings = [[du - dw / 2, du + dw / 2]];
  if (dp) openings.push([dp.x - dp.w / 2, dp.x + dp.w / 2]);
  openings.sort((a, c) => a[0] - c[0]);
  const segs = []; let curX = -hw;
  for (const [oa, ob] of openings) { if (oa - curX > 0.05) segs.push([curX, oa]); curX = Math.max(curX, ob); }
  if (hw - curX > 0.05) segs.push([curX, hw]);
  // overliggende væg over garageporten
  if (dp) {
    const pw = dp.w, px = dp.x, ph = dp.h;
    g.add(box(pw + 0.36, H - ph, 0.26, wallOut, px, ph + (H - ph) / 2, -0.05, false, false));
    g.add(box(0.24, ph, 0.36, trimM, px - pw / 2 - 0.03, ph / 2, -0.05, false, false));
    g.add(box(0.24, ph, 0.36, trimM, px + pw / 2 + 0.03, ph / 2, -0.05, false, false));
    g.add(box(pw + 0.48, 0.2, 0.36, trimM, px, ph + 0.04, -0.05, false, false));
  }
  for (const [a1, c1] of segs) {
    if (c1 - a1 < 0.2) continue;
    const cx = (a1 + c1) / 2, len = c1 - a1;
    const gy0 = 0.55, gy1 = 2.82;
    g.add(box(len, 0.55, 0.26, wallOut, cx, 0.275, -0.05, false, false)); // plinth
    g.add(box(len, H - gy1, 0.26, wallOut, cx, gy1 + (H - gy1) / 2, -0.05, false, false)); // header band
    g.add(box(0.18, gy1 - gy0, 0.3, trimM, a1 + 0.09, (gy0 + gy1) / 2, -0.05, false, false));
    g.add(box(0.18, gy1 - gy0, 0.3, trimM, c1 - 0.09, (gy0 + gy1) / 2, -0.05, false, false));
    const mid = (a1 + c1) / 2;
    if (len > 3.8) g.add(box(0.11, gy1 - gy0, 0.28, trimM, mid, (gy0 + gy1) / 2, -0.05, false, false));
    g.add(box(len - 0.34, gy1 - gy0 - 0.04, 0.03, glassM, mid, (gy0 + gy1) / 2, -0.05, false, false));
    g.add(box(len - 0.12, 0.08, 0.36, trimM, mid, gy0, -0.07, false, false));
    g.add(box(len - 0.12, 0.06, 0.32, trimM, mid, gy1, -0.06, false, false));
    addLocalCollider(b, a1, c1, -0.24, 0.14, { tag: 'facade' });
    // for-sale covers
    const cover = new T.Group();
    const saleTex = textTexture('TIL SALG', { w: 256, h: 180, bg: '#f3e3bf', fg: '#a12626', size: 42, sub: 'KØB VIA TELEFON (P)', subColor: '#22305a', border: '#8a6a3a' });
    const saleMat = MB('#ffffff', { map: saleTex });
    cover.add(box(len - 0.36, gy1 - gy0 - 0.08, 0.03, M('#22304a', { roughness: 0.5 }), mid, (gy0 + gy1) / 2, -0.085, false, false));
    const pw = Math.min(1.1, len * 0.27), ph = pw * 0.7;
    const poster = planeMesh(pw, ph, saleMat, mid, (gy0 + gy1) / 2 + 0.05, -0.105);
    poster.rotation.y = Math.PI; cover.add(poster);
    // second poster on the other half of wide shop windows
    if (len > 4.6) { const p2 = planeMesh(pw, ph, saleMat, mid + len * 0.26 * (cx < du ? -1 : 1), (gy0 + gy1) / 2 + 0.05, -0.105); p2.rotation.y = Math.PI; cover.add(p2); }
    cover.visible = false;
    b.forSale.push(cover);
    g.add(cover);
  }
  // door header + frame
  g.add(box(dw + 0.02, H - dh, 0.26, wallOut, du, dh + (H - dh) / 2, -0.05, false, false));
  g.add(box(0.13, dh, 0.32, trimM, du - dw / 2 + 0.035, dh / 2, -0.05, false, false));
  g.add(box(0.13, dh, 0.32, trimM, du + dw / 2 - 0.035, dh / 2, -0.05, false, false));
  g.add(box(dw + 0.14, 0.13, 0.32, trimM, du, dh - 0.03, -0.05, false, false));
  // door (hinged, opens inward with E)
  const pivot = new T.Group();
  pivot.position.set(du - dw / 2 + 0.07, 0, -0.02);
  g.add(pivot);
  const doorW = dw - 0.16, doorH = dh - 0.1;
  const panel = new T.Group(); pivot.add(panel);
  const frameM = theme.doorFrame ? M(theme.doorFrame, { roughness: 0.5, metalness: 0.3 }) : trimM;
  panel.add(box(doorW, 0.1, 0.075, frameM, doorW / 2, 0.05, 0));
  panel.add(box(doorW, 0.1, 0.075, frameM, doorW / 2, doorH - 0.05, 0));
  panel.add(box(0.1, doorH, 0.075, frameM, 0.05, doorH / 2, 0));
  panel.add(box(0.1, doorH, 0.075, frameM, doorW - 0.05, doorH / 2, 0));
  panel.add(box(0.09, doorH, 0.07, frameM, doorW * 0.5, doorH / 2, 0));
  panel.add(box(doorW - 0.2, doorH - 0.2, 0.03, glassM, doorW / 2, doorH / 2, 0));
  // handle
  panel.add(box(0.045, 0.36, 0.05, M('#d9c07a', { metalness: 0.85, roughness: 0.25 }), doorW - 0.16, 1.15, 0.075));
  panel.add(box(0.045, 0.36, 0.05, M('#d9c07a', { metalness: 0.85, roughness: 0.25 }), doorW - 0.16, 1.15, -0.075));
  // opaque cover for for-sale doors
  const doorCover = box(doorW, doorH - 0.02, 0.09, theme.doorMat || M(theme.doorColor || '#2f3a4c', { roughness: 0.55 }), doorW / 2, doorH / 2, 0, false, false);
  panel.add(doorCover);
  const doorPoster = planeMesh(0.8, 0.56, MB('#ffffff', { map: textTexture('TIL SALG', { w: 256, h: 180, bg: '#f3e3bf', fg: '#a12626', size: 42, sub: 'KØB VIA TELEFON (P)', subColor: '#22305a', border: '#8a6a3a' }) }), doorW / 2, 1.55, -0.052);
  doorPoster.rotation.y = Math.PI;
  panel.add(doorPoster);
  b.doorCover = doorCover; b.doorPoster = doorPoster;
  b.doorPivot = pivot; b.doorU = du; b.doorW = dw; b.doorOpen = false; b.doorAngle = 0; b.doorTarget = 0;
  b.doorCollider = addLocalCollider(b, du - dw / 2 + 0.03, du + dw / 2 - 0.03, -0.22, 0.16, { tag: 'door', door: true });

  // sign board above the entrance
  const signY = theme.signY != null ? theme.signY : Math.min(H - 0.62, 4.05);
  const sw = Math.min(W - 1.4, 8.2), sh = 0.92;
  g.add(box(sw + 0.24, sh + 0.22, 0.18, M(theme.signFrame || '#10151f', { roughness: 0.5, metalness: 0.3 }), 0, signY, -0.22, false, false));
  const texSale = textTexture('TIL SALG', { w: 1024, h: 128, bg: '#111827', fg: '#ffcf5c', size: 64, sub: 'KR. ' + (b.def.price >= 1e6 ? (b.def.price / 1e6) + ' MIO. $' : (b.def.price || 0).toLocaleString('da-DK') + ' $') + ' · KØB VIA TELEFON (P)', subColor: '#cbd5e1' });
  const texOwned = textTexture(b.def.name.toUpperCase(), { w: 1024, h: 128, bg: theme.signBg || '#0f172a', fg: theme.signFg || '#ffffff', size: 72, icon: b.def.icon, sub: theme.signSub || b.def.tag, subColor: theme.signSubC || '#ffe29a', border: theme.signBorder || null });
  b.signMat = new T.MeshBasicMaterial({ map: texSale, toneMapped: false });
  b.signOwnedTex = texOwned;
  const signPlane = planeMesh(sw, sh, b.signMat, 0, signY, -0.315);
  signPlane.rotation.y = Math.PI;
  g.add(signPlane);
  // small canopy light strip under the sign (for night glow)
  b.signGlow = box(sw * 0.92, 0.06, 0.1, MB(theme.glow || '#ffd98a'), 0, signY - sh / 2 - 0.16, -0.3, false, false);
  g.add(b.signGlow);
  b.signY = signY;

  // interior point light (enabled when player is near/inside)
  b.light = new T.PointLight(theme.lightColor || '#ffe9c4', 0, 17, 1.7);
  b.light.position.set(0, H - 0.9, D * 0.48);
  g.add(b.light);

  // door interaction
  addInteractable({
    building: b, lx: du, ly: 1.35, lz: -0.1, radius: 2.5, tag: 'door',
    prompt: function () {
      if (!b.owned) return { text: (GAME.state.bank >= b.def.price ? 'Køb ' : 'Låst – til salg: ') + b.def.name + ' · ' + (b.def.price ? fmtMoney(b.def.price) : 'gratis'), enabled: true, act: 'buy' };
      return { text: b.doorOpen ? 'Luk døren' : 'Åbn døren', enabled: true, act: 'door' };
    },
    action: function () {
      if (!b.owned) { W3D.hooks.tryBuy(b.def.id); return; }
      toggleDoor(b);
      sfx.door();
    }
  });
  b.interactDoor = true;
}

function toggleDoor(b) {
  b.doorOpen = !b.doorOpen;
  b.doorTarget = b.doorOpen ? -1.85 : 0;
  if (b.doorCollider) b.doorCollider.off = b.doorOpen;
}

/* ============================ 2. CAR WASH ============================= */
INT.carwash = function (b) {
  const W = b.W, D = b.D, H = b.H;
  buildShell(b, {
    floor: M('#9db6c6', { roughness: 0.35, metalness: 0.1, map: tile(TEX.concrete, 5, 5) }),
    wall: M('#d7e6f0', { roughness: 0.85 }), wallOut: M('#2d7fb5', { roughness: 0.5, metalness: 0.2 }),
    trim: '#16456b', ceil: '#e6eef4', doorFrame: '#d7e6f0', doorColor: '#1f6fa8',
    wainscot: '#8fbdd8', wainscotH: 1.1, signBg: '#0b2545', signFg: '#d9f4ff', signSub: 'DRIVE-IN · $120 PR. BIL · POLER +20 %', signBorder: '#38bdf8', glow: '#7dd3fc', lightColor: '#e3f2ff',
    doorU: -4.9, drivePort: { x: -0.65, w: 3.5, h: 3.15 }, backOpening: { x: -0.65, w: 3.25, h: 3.05 }
  });
  // reception desk front-left
  placeProp(b, mkCounter(2.8, 1.05, 0.72, '#1f6fa8', '#e8edf3'), -4.0, 2.2, 0, 2.9, 0.8);
  placeProp(b, mkCashRegister(), -3.5, 2.2, 0);
  placeProp(b, mkOfficeChair('#1e293b'), -4.3, 3.0, 180);
  placeProp(b, mkComputer(false), -4.7, 2.25, 0);
  addCeilLight(b, -4.0, 2.0, 1.8, 0.5, '#fff2d0');
  // waiting chairs (flyttet til højre side, så indgangen og porten er fri)
  for (let i = 0; i < 3; i++) placeProp(b, mkChair('#2b6f9e'), 5.55, 2.45 + i * 0.68, -90, 0.5, 0.5);
  placeProp(b, mkCoffeeMachine(), -5.85, 4.6, 90, 0.4, 0.4);
  placeProp(b, mkPlant(0.9, '#1f6fa8'), 5.5, 0.9, 0, 0.5, 0.5);
  wallOnLeft(b, mkPoster('VASKEPRISER', '#0b2545', '#7dd3fc', 1.0, 1.3, 'AUTOMATVASK $120\nPOLERING +20 %'), 3.5, 2.1);
  wallOnLeft(b, mkPoster('CAR WASH', '#38bdf8', '#06263f', 0.9, 0.6, 'VI VASKER BYEN REN'), 1.2, 2.35);
  addCeilLight(b, 0, 3.2, 2.0, 0.5, '#f4fbff');

  // ---- wash bay (back-center) – den levende drive-in-bås, hvor bilerne kører ind ----
  const wetM = M('#41647a', { roughness: 0.18, metalness: 0.25 });
  {
    const bx = -0.65;
    b.interior.add(box(3.3, 0.03, 6.0, wetM, bx, 0.02, 9.8, false, true));
    // floor drain
    b.interior.add(box(3.0, 0.035, 0.18, M('#1f2b33', { metalness: 0.6, roughness: 0.4 }), bx, 0.025, 7.2, false, false));
    // gantry
    const gm = M('#1d4ed8', { roughness: 0.4, metalness: 0.4 });
    b.interior.add(box(0.16, 3.3, 0.16, gm, bx - 1.35, 1.65, 9.4));
    b.interior.add(box(0.16, 3.3, 0.16, gm, bx + 1.35, 1.65, 9.4));
    b.interior.add(box(3.0, 0.2, 0.2, gm, bx, 3.35, 9.4));
    addLocalCollider(b, bx - 1.45, bx - 1.25, 9.3, 9.5, { tag: 'prop' });
    addLocalCollider(b, bx + 1.25, bx + 1.45, 9.3, 9.5, { tag: 'prop' });
    // rotating brushes
    const brushMat = new T.MeshStandardMaterial({ color: '#e8f6ff', roughness: 0.7, map: canvasTexture(64, 128, (x, w, h) => { x.fillStyle = '#e6f6ff'; x.fillRect(0, 0, w, h); x.fillStyle = '#38bdf8'; for (let i = 0; i < 8; i++) { x.save(); x.translate(0, i * 16); x.beginPath(); x.moveTo(0, 0); x.lineTo(w, 8); x.lineTo(w, 13); x.lineTo(0, 5); x.closePath(); x.fill(); x.restore(); } }) });
    for (const sx of [-0.72, 0.72]) {
      const br = new T.Mesh(new T.CylinderGeometry(0.34, 0.34, 2.5, 14), brushMat);
      br.position.set(bx + sx, 1.5, 9.4); b.interior.add(br);
      b.anim.push({ mesh: br, spin: sx > 0 ? 2.4 : -2.4 });
    }
    const topBrush = new T.Mesh(new T.CylinderGeometry(0.32, 0.32, 2.2, 14), brushMat);
    topBrush.rotation.z = Math.PI / 2; topBrush.position.set(bx, 2.95, 8.85); b.interior.add(topBrush);
    b.anim.push({ mesh: topBrush, spin: 1.8 });
    // high pressure reel on wall
    placeProp(b, mkFurn('hose', '#cbd5e1'), bx - 1.9, 8.0, 0, 0, 0);
    wallOnBack(b, mkPoster('HØJTRYK', '#0b2545', '#7dd3fc', 0.8, 0.5, 'PAS PÅ VANDET'), 0, 3.0);
  }

  // ---- reparationsstation / værksted (back-left): to-søjlet lift, bil med åben motorhjelm, værktøj, dæk og olietønder ----
  const repairX = -4.15, repairZ = 10.55;
  const liftM = M('#1f86c9', { roughness: 0.4, metalness: 0.35 }), liftDark = M('#155e94', { roughness: 0.45, metalness: 0.35 });
  for (const sx of [-1.24, 1.24]) {
    b.interior.add(box(0.2, 3.05, 0.3, liftM, repairX + sx, 1.52, repairZ));       // blå lift-søjle
    b.interior.add(box(0.52, 0.12, 0.58, liftDark, repairX + sx, 0.06, repairZ));  // fod
    b.interior.add(box(0.34, 0.38, 0.4, liftDark, repairX + sx, 0.86, repairZ));   // løftervogn
  }
  b.interior.add(box(2.68, 0.14, 0.22, liftDark, repairX, 3.08, repairZ));         // topbjælke
  const liftGrp = new T.Group(); liftGrp.position.set(repairX, 0, repairZ); b.interior.add(liftGrp);
  for (const sx of [-0.94, 0.94]) for (const sz of [-0.82, 0.82]) liftGrp.add(box(0.72, 0.1, 0.16, M('#f59e0b', { roughness: 0.45, metalness: 0.25 }), sx, 0.33, sz)); // gule løftearme
  // gnister ved motorarbejde (vises kort, når der trykkes E / mekanikeren arbejder)
  const sparkG = new T.Group(); sparkG.position.set(0, 1.4, -0.95); liftGrp.add(sparkG); sparkG.visible = false;
  const sparkCols = ['#ffd23f', '#ff8c1a', '#fff3c4'];
  for (let i = 0; i < 5; i++) { const sp = new T.Mesh(new T.SphereGeometry(0.035, 6, 4), MB(sparkCols[i % 3])); sp.position.set(Math.sin(i * 2.1) * 0.24, (i % 3) * 0.07 - 0.03, Math.cos(i * 1.7) * 0.2); sparkG.add(sp); }
  b.repairLift = { group: liftGrp, x: repairX, z: repairZ, car: null, carId: 0, spark: sparkG };
  b.repairSpot = { x: repairX, z: 7.55 };
  // rødt værktøjsskab til venstre (som på billedet)
  const cab = new T.Group();
  cab.add(box(0.52, 1.12, 1.05, M('#c02626', { roughness: 0.45, metalness: 0.2 }), 0, 0.64, 0));
  for (let i = 0; i < 4; i++) { cab.add(box(0.03, 0.02, 0.98, M('#7f1d1d', { roughness: 0.5 }), 0.27, 0.26 + i * 0.24, 0)); cab.add(box(0.035, 0.035, 0.34, M('#e5e7eb', { metalness: 0.6, roughness: 0.3 }), 0.285, 0.36 + i * 0.24, 0)); }
  cab.add(box(0.54, 0.055, 1.07, M('#1f2937', { roughness: 0.6 }), 0, 1.22, 0));
  cab.add(box(0.06, 0.9, 1.07, M('#9ca3af', { roughness: 0.4, metalness: 0.6 }), -0.28, 0.66, 0));
  placeProp(b, cab, -5.82, 8.35, 0, 0.62, 1.1);
  wallOnLeft(b, mkPoster('VÆRKSTED', '#7f1d1d', '#fff3dc', 0.95, 0.62, 'REPARATION · $150'), 8.2, 2.0);
  wallOnBack(b, mkPoster('MOTOR', '#111827', '#ffd23f', 0.95, 0.55, 'OLIE · DÆK · BREMSER'), repairX, 2.95);
  // dækstakke i venstre hjørne
  const tireM = M('#15181d', { roughness: 0.9 }), hubM = M('#9ca3af', { metalness: 0.6, roughness: 0.35 });
  for (let i = 0; i < 4; i++) { const ty = 0.11 + i * 0.21; b.interior.add(cyl(0.34, 0.34, 0.19, tireM, -5.78, ty, 11.9, 16)); if (i === 3) b.interior.add(cyl(0.16, 0.16, 0.02, hubM, -5.78, ty + 0.105, 11.9, 12)); }
  for (let i = 0; i < 2; i++) b.interior.add(cyl(0.34, 0.34, 0.19, tireM, -5.7, 0.11 + i * 0.21, 12.52, 16));
  addLocalCollider(b, -6.12, -5.42, 11.54, 12.88, { tag: 'prop' });
  // olietønder til højre for liften
  const barrelCols = [['#b91c1c', '#7f1d1d'], ['#334155', '#1e293b']];
  [[-2.72, 8.62], [-2.72, 9.24]].forEach(([bx, bz], i) => {
    const bc = barrelCols[i % 2];
    b.interior.add(cyl(0.27, 0.27, 0.86, M(bc[0], { roughness: 0.55, metalness: 0.25 }), bx, 0.43, bz, 16));
    b.interior.add(cyl(0.275, 0.275, 0.06, M(bc[1], { roughness: 0.5, metalness: 0.3 }), bx, 0.3, bz, 16));
    b.interior.add(cyl(0.275, 0.275, 0.06, M(bc[1], { roughness: 0.5, metalness: 0.3 }), bx, 0.64, bz, 16));
    b.interior.add(cyl(0.06, 0.06, 0.04, M('#9ca3af', { metalness: 0.6, roughness: 0.3 }), bx, 0.87, bz + 0.12, 8));
  });
  addLocalCollider(b, -3.02, -2.42, 8.32, 9.54, { tag: 'prop' });
  // man kan ikke gå ind i bilen/liften – men kan stå lige foran motorhjelmen og trykke E
  addLocalCollider(b, repairX - 1.32, repairX + 1.32, 8.32, 12.82, { tag: 'prop' });
  addCeilLight(b, repairX, 9.6, 1.8, 0.5, '#ffe9c0');
  // soap dispenser shelf between bays
  placeProp(b, mkShelf(0.9, 1.5, 0.35, 3, ['#38bdf8', '#e2e8f0', '#f59e0b', '#38bdf8'], { frame: '#94a3b8' }), -2.4, 11.9, 0, 0.9, 0.4);

  // ---- PREMIUM-opgradering (usynlig indtil købt): guld, neon, rød løber, lysekrone, VIP-hjørne og PREMIUM-skilt ----
  {
    const pg = new T.Group(); pg.visible = false; b.interior.add(pg); b.premiumGroup = pg;
    const goldM = M('#e3b341', { metalness: 0.8, roughness: 0.25 });
    const goldDark = M('#9a7418', { metalness: 0.7, roughness: 0.35 });
    const neonA = new T.MeshBasicMaterial({ color: '#b26bff', toneMapped: false }); // lilla neon
    const neonB = new T.MeshBasicMaterial({ color: '#ffcf5c', toneMapped: false }); // guld neon
    const bulbM = new T.MeshBasicMaterial({ color: '#fff3c4', toneMapped: false });
    b.premiumFx = { neonA, neonB, bulb: bulbM };
    // guld-striber langs væggene (loft + fod)
    pg.add(box(0.07, 0.1, D - 0.3, goldM, -W / 2 + 0.1, 4.84, D / 2, false, false));
    pg.add(box(0.07, 0.1, D - 0.3, goldM, W / 2 - 0.1, 4.84, D / 2, false, false));
    pg.add(box(W - 0.2, 0.1, 0.07, goldM, 0, 4.84, D - 0.16, false, false));
    pg.add(box(W - 0.2, 0.1, 0.07, goldM, 0, 4.84, 0.16, false, false));
    pg.add(box(0.045, 0.06, D - 0.4, goldDark, -W / 2 + 0.06, 1.16, D / 2, false, false));
    pg.add(box(0.045, 0.06, D - 0.4, goldDark, W / 2 - 0.06, 1.16, D / 2, false, false));
    // neonbånd i loftet
    pg.add(box(0.08, 0.06, 11.4, neonA, -5.55, 4.96, 6.5, false, false));
    pg.add(box(0.08, 0.06, 11.4, neonA, 5.55, 4.96, 6.5, false, false));
    pg.add(box(10.6, 0.06, 0.08, neonB, 0, 4.96, 0.5, false, false));
    pg.add(box(10.6, 0.06, 0.08, neonB, 0, 4.96, 12.7, false, false));
    // rød løber ved indgangen + VIP-tæppe i lounge-området (med guldkant)
    const carpetM = M('#8f1d2c', { roughness: 0.92 }), carpetEdge = M('#d9a92a', { roughness: 0.55, metalness: 0.35 });
    pg.add(box(1.9, 0.012, 1.5, carpetM, -4.9, 0.022, 0.98, false, true));
    for (const sx of [-1.0, 1.0]) pg.add(box(0.08, 0.014, 1.56, carpetEdge, -4.9 + sx, 0.023, 0.98, false, false));
    for (const sz of [0.23, 1.73]) pg.add(box(1.92, 0.014, 0.08, carpetEdge, -4.9, 0.023, sz, false, false));
    pg.add(box(2.7, 0.012, 4.2, carpetM, 4.55, 0.022, 3.15, false, true));
    for (const sx of [-1.4, 1.4]) pg.add(box(0.09, 0.014, 4.3, carpetEdge, 4.55 + sx, 0.023, 3.15, false, false));
    for (const sz of [-2.13, 2.13]) pg.add(box(2.74, 0.014, 0.09, carpetEdge, 4.55, 0.023, 3.15 + sz, false, false));
    // VIP-snore (guldstænger med rød snor) ved loungen
    for (const pz of [1.5, 2.9]) {
      pg.add(cyl(0.055, 0.055, 0.96, goldM, 3.35, 0.48, pz, 10));
      pg.add(cyl(0.15, 0.17, 0.05, goldDark, 3.35, 0.025, pz, 12));
      const knob = new T.Mesh(new T.SphereGeometry(0.08, 10, 8), goldM); knob.position.set(3.35, 1.0, pz); pg.add(knob);
    }
    const rope = cyl(0.028, 0.028, 1.42, M('#b91c1c', { roughness: 0.7 }), 3.35, 0.8, 2.2, 8); rope.rotation.x = Math.PI / 2; pg.add(rope);
    // lysekrone i midten
    const chand = new T.Group(); chand.position.set(0, 4.86, 5.35); pg.add(chand);
    chand.add(cyl(0.025, 0.025, 0.5, goldM, 0, -0.25, 0, 8));
    const ring = new T.Mesh(new T.TorusGeometry(0.52, 0.045, 8, 24), goldM); ring.rotation.x = Math.PI / 2; ring.position.y = -0.58; chand.add(ring);
    const ring2 = new T.Mesh(new T.TorusGeometry(0.3, 0.035, 8, 20), goldM); ring2.rotation.x = Math.PI / 2; ring2.position.y = -0.7; chand.add(ring2);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2; const cx = Math.cos(a) * 0.52, cz = Math.sin(a) * 0.52;
      const crystal = new T.Mesh(new T.SphereGeometry(0.06, 6, 5), bulbM); crystal.position.set(cx, -0.69, cz); crystal.scale.set(1, 1.5, 1); chand.add(crystal);
    }
    const core = new T.Mesh(new T.SphereGeometry(0.11, 8, 6), bulbM); core.position.y = -0.72; chand.add(core);
    // PREMIUM-skilt indvendigt (over værkstedet) + VIP LOUNGE på højre væg
    const premTex = textTexture('PREMIUM', { w: 512, h: 96, bg: '#1a0b2e', fg: '#ffd76a', size: 58, icon: '✨', sub: 'LUKSUSVASK · DOBBELT BELØB', subColor: '#ffe9a8', border: '#ffd76a' });
    pg.add(box(2.7, 0.6, 0.06, M('#12081f', { roughness: 0.5, metalness: 0.3 }), -4.1, 3.82, 12.86, false, false));
    const premIn = planeMesh(2.56, 0.48, new T.MeshBasicMaterial({ map: premTex, toneMapped: false }), -4.1, 3.82, 12.82); premIn.rotation.y = Math.PI; pg.add(premIn);
    const vipTex = textTexture('VIP LOUNGE', { w: 512, h: 120, bg: '#1a0b2e', fg: '#ffd76a', size: 54, sub: 'KUN FOR PREMIUM-KUNDER', subColor: '#ffe9a8', border: '#ffd76a' });
    const vip = planeMesh(1.8, 0.5, new T.MeshBasicMaterial({ map: vipTex, toneMapped: false }), W / 2 - 0.13, 3.0, 3.95); vip.rotation.y = -Math.PI / 2; pg.add(vip);
    // udendørs: guldramme + marquee-pærer omkring det nye PREMIUM-skilt + guldkanter på facaden
    const sy = b.signY != null ? b.signY : Math.min(H - 0.62, 4.05); const sw = Math.min(W - 1.4, 8.2);
    pg.add(box(sw + 0.56, 0.1, 0.16, goldM, 0, sy + 0.57, -0.37, false, false));
    pg.add(box(sw + 0.56, 0.1, 0.16, goldM, 0, sy - 0.57, -0.37, false, false));
    pg.add(box(0.1, 1.22, 0.16, goldM, -(sw / 2 + 0.28), sy, -0.37, false, false));
    pg.add(box(0.1, 1.22, 0.16, goldM, (sw / 2 + 0.28), sy, -0.37, false, false));
    for (let i = 0; i < 14; i++) {
      const bx2 = -sw / 2 + 0.15 + i * (sw - 0.3) / 13;
      const b1 = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), bulbM); b1.position.set(bx2, sy + 0.57, -0.46); pg.add(b1);
      const b2 = new T.Mesh(new T.SphereGeometry(0.05, 8, 6), bulbM); b2.position.set(bx2, sy - 0.57, -0.46); pg.add(b2);
    }
    for (const sx of [-(W / 2 - 0.14), W / 2 - 0.14]) pg.add(box(0.16, H - 0.5, 0.12, goldM, sx, (H - 0.5) / 2 + 0.08, -0.22, false, false));
    pg.add(box(W + 0.1, 0.12, 0.14, goldM, 0, H - 0.12, -0.22, false, false));
    // guld på vaskebåsens gantry
    pg.add(box(3.1, 0.08, 0.24, goldM, -0.65, 3.46, 9.4, false, false));
    pg.add(box(3.08, 0.05, 0.1, neonB, -0.65, 3.52, 9.28, false, false));
    // nyt PREMIUM-skilt (tekstur byttes i setOwned/setCarwashPremium)
    b.signPremiumTex = textTexture('PREMIUM CAR WASH', { w: 1024, h: 128, bg: '#1a0b2e', fg: '#ffd76a', size: 66, icon: '✨', sub: 'VIP · LUKSUSVASK · ALLE BELØB ×2', subColor: '#ffe9a8', border: '#ffd76a' });
    b.signMat.userData.texSale = b.signMat.userData.texSale || b.signMat.map; // gem "TIL SALG"-teksturen, så den kan genskabes
  }

  // ---- vacuum + storage area (right) ----
  for (let i = 0; i < 2; i++) {
    const vx = 2.7 + i * 1.0, vz = 2.0;
    const vac = new T.Group();
    vac.add(cyl(0.24, 0.28, 0.55, M('#d92d2d', { roughness: 0.5, metalness: 0.2 }), 0, 0.32, 0, 14));
    vac.add(cyl(0.2, 0.24, 0.12, M('#1f2937', { roughness: 0.5, metalness: 0.4 }), 0, 0.66, 0, 14));
    vac.add(cyl(0.05, 0.05, 0.05, M('#334155'), 0.26, 0.1, -0.2, 8));
    vac.add(cyl(0.05, 0.05, 0.05, M('#334155'), -0.26, 0.1, 0.2, 8));
    const hose = new T.Mesh(new T.TorusGeometry(0.32, 0.035, 6, 14, Math.PI * 1.3), M('#111827', { roughness: 0.7 })); hose.position.set(0.15, 0.62, 0.1); hose.rotation.x = Math.PI / 2; vac.add(hose);
    placeProp(b, vac, vx, vz, 0, 0.6, 0.6);
  }
  wallOnRight(b, mkPoster('STØVSUG', '#f59e0b', '#1f2937', 0.9, 0.55, 'KABINEN SOM NY · $5'), 2.2, 2.3);
  placeProp(b, mkShelf(1.5, 1.9, 0.45, 4, ['#38bdf8', '#e2e8f0', '#94a3b8', '#f59e0b'], { frame: '#64748b', fill: 0.7 }), 5.85, 5.6, 90, 0.5, 1.5);
  placeProp(b, mkCrate('#b08a5a', 0.7, 0.5, 0.5), 5.5, 7.3, 20, 0.7, 0.6);
  placeProp(b, mkTrashCan('#475569'), 5.6, 0.9, 0, 0.45, 0.45);
  addCeilLight(b, 3.9, 2.6, 1.6, 0.45, '#f4fbff');
  addCeilLight(b, 4.0, 6.5, 1.6, 0.45, '#e8f6ff');

  // ---- staff room (back-right) ----
  roomWall(b, 2.0, 8.6, 4.2, 8.6, H, M('#d7e6f0', { roughness: 0.85 }));
  roomWall(b, 5.0, 8.6, 6.2, 8.6, H, M('#d7e6f0', { roughness: 0.85 }));
  staffOnlySign(b, 3.6, 8.5, 180);
  for (let i = 0; i < 2; i++) placeProp(b, mkLocker('#3b6f9e'), 5.95, 9.4 + i * 0.48, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.2, 0.7, 0.74, '#c9ced6'), 3.4, 11.9, 0, 1.2, 0.7);
  placeProp(b, mkChair('#1f6fa8'), 3.0, 11.0, 180, 0.45, 0.45);
  placeProp(b, mkChair('#1f6fa8'), 3.9, 11.0, 180, 0.45, 0.45);
  placeProp(b, mkFridge(0.6, 1.5, 0.6), 2.45, 9.25, 0, 0.62, 0.62);
  placeProp(b, mkMicrowave(), 2.45, 9.25, 0, 0, 0).position.y = 1.52;
  placeProp(b, mkTrashCan('#475569'), 2.5, 12.5, 0, 0.45, 0.45);
  addCeilLight(b, 4.1, 10.8, 1.2, 0.4, '#fff2d0');
  addCeilLight(b, -0.65, 8.6, 1.8, 0.5, '#e8f6ff');

  // ---- drive-in-port (front) + udkørsel (bag) med rullende gitre ----
  const port = { x: -0.65, w: 3.5, h: 3.15 }, rear = { x: -0.65, w: 3.25, h: 3.05 };
  function mkRollGate(o, z, isFront) {
    const grp = new T.Group(); grp.position.set(o.x, 0, z); b.interior.add(grp);
    const metal = M('#5b6b7c', { roughness: 0.45, metalness: 0.55 }), metal2 = M('#6d7f92', { roughness: 0.45, metalness: 0.55 }), darkM = M('#2b3644', { roughness: 0.5, metalness: 0.4 });
    b.interior.add(box(o.w + 0.44, 0.34, 0.44, darkM, o.x, o.h + 0.2, z, false, false)); // motor-kasse over porten
    const panel = new T.Group(); grp.add(panel);
    const nSl = Math.round(o.h / 0.27);
    for (let i = 0; i < nSl; i++) {
      panel.add(box(o.w - 0.12, 0.235, 0.06, i % 2 ? metal : metal2, 0, 0.14 + i * 0.27, 0, false, false));
      panel.add(box(o.w - 0.12, 0.028, 0.085, M('#1f2937', { roughness: 0.6 }), 0, 0.025 + i * 0.27, 0, false, false));
    }
    // gul advarselsstribe nederst på gitteret
    panel.add(box(o.w - 0.22, 0.16, 0.115, M('#f59e0b', { roughness: 0.5 }), 0, 0.1, 0, false, false));
    panel.add(box(o.w - 0.34, 0.06, 0.1, MB('#ffd23f'), 0, 0.22, 0, false, false));
    if (isFront) {
      const saleTex = textTexture('TIL SALG', { w: 256, h: 180, bg: '#f3e3bf', fg: '#a12626', size: 42, sub: 'KØB VIA TELEFON (P)', subColor: '#22305a', border: '#8a6a3a' });
      const saleMat = MB('#ffffff', { map: saleTex });
      const p1 = planeMesh(1.05, 0.74, saleMat, 0, 1.55, -0.056); p1.rotation.y = Math.PI; panel.add(p1); b.forSale.push(p1);
      const p2 = planeMesh(0.85, 0.6, saleMat, 0, 1.4, 0.056); panel.add(p2); b.forSale.push(p2);
    }
    return { group: grp, panel, open: 0, target: 0, lift: o.h - 0.42, x: o.x, w: o.w, h: o.h };
  }
  b.portGate = mkRollGate(port, -0.14, true);
  b.portGate.collider = addLocalCollider(b, port.x - port.w / 2 + 0.06, port.x + port.w / 2 - 0.06, -0.28, 0.14, { tag: 'gate' });
  b.rearGate = mkRollGate(rear, D - 0.16, false);
  b.rearGate.collider = addLocalCollider(b, rear.x - rear.w / 2 + 0.06, rear.x + rear.w / 2 - 0.06, D - 0.3, D + 0.14, { tag: 'gate' });
  // "UDKØRSEL"-skilt over bagporten (indvendigt)
  b.interior.add(box(1.5, 0.34, 0.06, M('#10151f', { roughness: 0.5 }), -0.65, 3.62, D - 0.05, false, false));
  { const us = planeMesh(1.42, 0.28, MB('#ffffff', { map: textTexture('UDKØRSEL', { w: 256, h: 56, bg: '#10151f', fg: '#ffd23f', size: 36, border: '#ffd23f' }) }), -0.65, 3.62, D - 0.085); us.rotation.y = Math.PI; b.interior.add(us); }

  // ---- vaske-effekter i den levende bås (vandstråler + skum) ----
  const fx = new T.Group(); fx.position.set(-0.65, 0, 9.35); fx.visible = false; b.interior.add(fx);
  const sprayM = new T.MeshBasicMaterial({ color: '#dff4ff', transparent: true, opacity: 0.42, depthWrite: false });
  const foamM = new T.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.82, depthWrite: false });
  const jets = [];
  for (const sx of [-0.98, 0.98]) for (const sz of [-1.7, -0.85, 0.35, 1.15]) {
    const jet = new T.Mesh(new T.ConeGeometry(0.17, 1.25, 8, 1, true), sprayM);
    jet.position.set(sx, 1.05, sz); jet.rotation.z = sx > 0 ? Math.PI / 2 : -Math.PI / 2; fx.add(jet); jets.push(jet);
  }
  const bubbles = [];
  for (let i = 0; i < 12; i++) {
    const bb = new T.Mesh(new T.SphereGeometry(0.15 + (i % 3) * 0.06, 8, 6), foamM);
    bb.position.set(((i % 5) - 2) * 0.34, 0.55 + (i % 4) * 0.26, (i % 2 ? -1 : 1) * (0.62 + (i % 3) * 0.16));
    fx.add(bb); bubbles.push(bb);
  }
  b.washFx = { group: fx, jets, bubbles };

  // spots
  b.workSpots = {
    counter: [{ x: -4.0, z: 3.15, rot: 180 }],
    patrol: [{ x: -2.45, z: 8.3, rot: 160, pause: 'spray' }, { x: 1.05, z: 8.3, rot: 200, pause: 'spray' }, { x: 1.0, z: 11.7, rot: 250, pause: 'spray' }, { x: 2.9, z: 6.2, rot: 90, pause: 'spray' }],
    clean: [{ x: -2.6, z: 4.7 }, { x: 2.5, z: 5.2 }, { x: 2.0, z: 1.4 }, { x: 4.2, z: 4.3 }],
    manage: [{ x: -1.6, z: 4.6, rot: 200 }, { x: 2.0, z: 5.4, rot: 90 }, { x: -3.0, z: 1.4, rot: 0 }],
    spark: [{ x: -4.62, z: 7.9, rot: 0 }], // mekanikeren står foran motorhjelmen og arbejder ved liften
    break: { x: 3.4, z: 11.0, rot: 0 },
    customers: [{ x: -2.0, z: 2.8 }, { x: -4.0, z: 1.2 }, { x: 2.2, z: 1.2 }, { x: 0.2, z: 4.2 }],
    counterFront: { x: -4.0, z: 1.4, rot: 0 }
  };
  b.roleSpots = { washer: 'patrol', interior: 'clean', cashier: 'counter', maintenance: 'spark', manager: 'manage' };
  // kørebane for levende biler (interiør-lokale koordinater): udefra og ind i højre bås, ud bagom
  b.carwashLane = { x: -0.65, startZ: -6.6, bayZ: 9.35, exitZ: 22.0 };
};
// Klassisk bil til værkstedet: lang motorhjelm med ÅBEN hjelm, synligt motorrum, krom og hjul.
// Laves med samme simple kasser/cylindre som resten af spillet (modellen er i lokal x-retning med næsen mod +x;
// world3d roterer den og sætter den på liften).
function mkRepairCar(bodyColor) {
  const g = new T.Group();
  const paint = M(bodyColor || '#f2c230', { roughness: 0.32, metalness: 0.35 });
  const dark = M('#1e242c', { roughness: 0.65, metalness: 0.25 });
  const chrome = M('#cbd5e1', { roughness: 0.22, metalness: 0.85 });
  const glassM = M('#16212c', { roughness: 0.18, metalness: 0.35 });
  // chassis / underkasse
  g.add(box(4.15, 0.42, 1.78, paint, 0, 0.62, 0));
  // for- og bagskærme (klassisk løftet form langs motorhjelmen)
  for (const sz of [-0.76, 0.76]) g.add(box(2.25, 0.34, 0.28, paint, 1.0, 0.9, sz));
  // kabine bagest
  g.add(box(1.85, 0.5, 1.7, paint, -0.95, 1.02, 0));
  g.add(box(1.55, 0.36, 1.62, glassM, -0.9, 1.17, 0));
  g.add(box(1.75, 0.1, 1.66, paint, -0.95, 1.38, 0));
  for (const sz of [-0.82, 0.82]) g.add(box(0.08, 0.42, 0.06, paint, -0.18, 1.14, sz));
  // motorrum (åbent)
  g.add(box(1.95, 0.06, 1.6, dark, 1.02, 0.79, 0));
  g.add(box(1.85, 0.26, 1.28, M('#20252d', { roughness: 0.75 }), 1.02, 0.92, 0));
  g.add(box(1.05, 0.28, 0.52, M('#3b4250', { roughness: 0.55, metalness: 0.35 }), 1.0, 1.12, 0)); // motorblok
  g.add(cyl(0.24, 0.24, 0.11, chrome, 1.08, 1.3, 0, 14)); // luftfilter
  for (const sz of [-0.31, 0.31]) g.add(box(0.86, 0.07, 0.16, M('#b91c1c', { roughness: 0.45, metalness: 0.2 }), 1.0, 1.28, sz)); // ventildæksler
  g.add(box(0.34, 0.24, 0.24, M('#1f2937', { roughness: 0.7 }), 0.45, 1.17, 0.46)); // batteri
  g.add(box(0.12, 0.06, 0.12, M('#f59e0b', { roughness: 0.5 }), 0.45, 1.32, 0.46));
  g.add(box(0.2, 0.42, 1.1, M('#8d99a8', { roughness: 0.5, metalness: 0.4 }), 1.86, 0.95, 0)); // køler
  // åben motorhjelm – hængslet ved forruden og løftet op
  const hood = new T.Group(); hood.position.set(0.04, 1.1, 0); hood.rotation.z = 0.98; g.add(hood);
  hood.add(box(2.05, 0.06, 1.56, paint, 0.98, 0, 0));
  hood.add(box(1.85, 0.025, 1.38, dark, 0.98, -0.045, 0));
  // front: kølergrill, kofanger, lygter
  g.add(box(0.1, 0.28, 1.08, chrome, 2.1, 0.82, 0));
  for (let i = 0; i < 6; i++) g.add(box(0.03, 0.24, 0.08, dark, 2.16, 0.82, -0.45 + i * 0.18));
  g.add(box(0.18, 0.17, 1.82, chrome, 2.14, 0.5, 0));
  for (const sz of [-0.68, 0.68]) g.add(box(0.08, 0.2, 0.26, MB('#fff3c4'), 2.11, 0.9, sz));
  // bagende: baglygter + kofanger
  for (const sz of [-0.68, 0.68]) g.add(box(0.08, 0.16, 0.28, MB('#ff3b3b'), -2.09, 0.82, sz));
  g.add(box(0.16, 0.16, 1.82, chrome, -2.12, 0.52, 0));
  // sidespejle
  for (const sz of [-1.0, 1.0]) g.add(box(0.12, 0.08, 0.16, chrome, 0.0, 1.08, sz));
  // hjul
  for (const sx of [-1.32, 1.32]) for (const sz of [-0.86, 0.86]) { const w = mkWheel(0.34, 0.24); w.position.set(sx, 0.34, sz); g.add(w); }
  return g;
}
// miniature helper for a hose reel
function mkFurn(kind, color) {
  const g = new T.Group();
  if (kind === 'hose') { g.add(cyl(0.24, 0.24, 0.14, M('#d92d2d', { roughness: 0.6 }), 0, 1.2, 0, 14)).rotation.x = Math.PI / 2; g.add(cyl(0.3, 0.3, 0.06, M(color || '#cbd5e1', { metalness: 0.6, roughness: 0.4 }), 0, 1.2, 0.06, 14)).rotation.x = Math.PI / 2; g.add(cyl(0.04, 0.04, 0.75, M('#111827', { roughness: 0.7 }), 0, 0.86, 0.14, 8)); }
  return g;
}

/* ============================ 3. PIZZA ================================ */
INT.pizza = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallCream = M('#efe1c8', { roughness: 0.9 });
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.6, map: tile(TEX.tile('#f3ead8', '#8f2f2a', 4), 6, 7) }),
    wall: M('#b2503f', { roughness: 0.88, map: tile(TEX.brickRed, 6, 2) }), wallOut: M('#ffffff', { map: tile(TEX.brickRed, 4, 2.2) }),
    trim: '#3a2a20', ceil: '#e9e2d4', doorColor: '#28553f', wainscot: '#efe1c8', wainscotH: 1.15,
    signBg: '#14352a', signFg: '#ffe9d6', signSub: 'NY STENOVNSPIZZA · HELE DAGEN', signBorder: '#d63b3b', glow: '#ffb347', lightColor: '#ffe2b0'
  });
  // customer area z 0..6.2 : tables & chairs
  const tables = [[-4.3, 2.1], [-4.5, 4.9], [4.1, 4.4], [1.4, 2.0]];
  tables.forEach(([tx, tz], i) => {
    placeProp(b, mkRoundTable(0.46, 0.75, i % 2 ? '#7a4a2a' : '#8a5632'), tx, tz, 0, 0.9, 0.9);
    for (let k = 0; k < 2; k++) {
      const a = (k * Math.PI + (i % 2) * 1.57) + (i ? 0.6 : 0);
      placeProp(b, mkChair('#7a2f2c'), tx + Math.cos(a) * 0.72, tz + Math.sin(a) * 0.72, (-a * 180 / Math.PI) + 90, 0.44, 0.44);
    }
    // table setting
    placeProp(b, mkPizzaFlat(0.5), tx + 0.05, tz + 0.02, 0, 0, 0);
    b.interior.add(box(0.12, 0.14, 0.12, M('#d9c9a8', { roughness: 0.8 }), tx - 0.22, 0.82, tz + 0.16));
  });
  // wall bench right side
  b.interior.add(box(0.55, 0.45, 2.6, M('#7a2f2c', { roughness: 0.85 }), 5.85, 0.23, 2.6));
  b.interior.add(box(0.18, 0.6, 2.6, M('#7a2f2c', { roughness: 0.85 }), 6.05, 0.75, 2.6));
  addLocalCollider(b, 5.55, 6.2, 1.25, 3.95, { tag: 'prop' });
  // drinks fridge + display + menu
  placeProp(b, mkFridge(0.95, 1.95, 0.7, { glass: true, cols: ['#d92d2d', '#2a9d8f', '#f4a261', '#e9c46a', '#38bdf8'] }), 5.7, 0.6, -90, 0.8, 1.0);
  wallOnRight(b, mkPoster('PIZZA', '#8f1f1a', '#fff3dc', 1.0, 0.7, '2 FOR 1 · HVER TIRSDAG'), 4.7, 2.1);
  wallOnLeft(b, mkPainting(1.1, 0.8), 3.4, 2.2);
  wallOnLeft(b, mkPainting(0.8, 0.6), 1.4, 2.2);
  placeProp(b, mkPlant(1.0, '#7a2f2c'), -5.6, 5.6, 0, 0.5, 0.5);
  placeProp(b, mkTrashCan('#474c54'), 5.6, 5.4, 0, 0.45, 0.45);
  // counter & partition
  placeProp(b, mkCounter(4.6, 1.05, 0.72, '#7a3b2a', '#efe6d2'), 3.0, 6.2, 0, 4.6, 0.8);
  placeProp(b, mkCashRegister(), 1.1, 6.2, 0);
  placeProp(b, mkDisplayCase(1.8, 1.0, 0.7, 2), 3.7, 6.2, 0);
  placeProp(b, mkPizzaFlat(0.9), 3.3, 6.95, 0, 0, 0).position.y = 0.14; // display pizza visual
  // napkin + order shelf on counter front
  placeProp(b, mkTrashCan('#474c54'), 0.35, 5.55, 0, 0, 0);
  roomWall(b, -6.2, 6.45, -2.4, 6.45, H, wallCream);
  roomWall(b, 5.35, 6.45, 6.2, 6.45, H, wallCream);
  // menu board above counter on wall
  const menu = planeMesh(3.8, 1.15, MB('#ffffff', { map: textTexture('MENU', { w: 512, h: 160, bg: '#14352a', fg: '#ffe9a8', size: 40, sub: 'MARGHERITA $12 · PEPPERONI $14 · FAMILIE $24 · DRIKKE $4', subColor: '#fff3dc', border: '#ffcf5c' }) }), 1.4, 2.95, 6.34);
  menu.rotation.y = Math.PI;
  b.interior.add(menu);
  addCeilLight(b, -4.2, 3.3, 1.8, 0.5, '#fff0d0');
  addCeilLight(b, 3.6, 3.3, 1.8, 0.5, '#fff0d0');
  addCeilLight(b, 0.3, 1.3, 1.4, 0.4, '#fff6e0');

  // ---- kitchen (back, z 6.7..13) ----
  // pizza oven (back-left)
  placeProp(b, mkPizzaOven(), -4.3, 11.75, 0, 1.8, 1.1);
  addCeilLight(b, -4.3, 10.4, 1.6, 0.5, '#ffd9a0');
  // dough prep table (center-left)
  const steelTable = (w, d) => { const t = new T.Group(); t.add(box(w, 0.06, d, M('#c3ccd8', { metalness: 0.85, roughness: 0.25 }), 0, 0.86, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(box(0.06, 0.86, 0.06, M('#8f99a8', { metalness: 0.8, roughness: 0.3 }), sx * (w / 2 - 0.06), 0.43, sz * (d / 2 - 0.06))); t.add(box(w - 0.1, 0.05, d - 0.1, M('#aab4c2', { metalness: 0.7, roughness: 0.4 }), 0, 0.2, 0)); return t; };
  placeProp(b, steelTable(2.4, 0.9), -1.2, 10.5, 0, 2.4, 0.95);
  // dough balls, rolling pins, flour
  for (let i = 0; i < 4; i++) placeProp(b, sph(0.09, M('#f1e2c4', { roughness: 0.9 }), 0, 0, 0, 10), -2.0 + i * 0.34, 10.45 + (i % 2) * 0.14, 0, 0, 0).position.y = 0.95;
  placeProp(b, cyl(0.06, 0.06, 0.5, M('#c49a6c', { roughness: 0.8 }), 0, 0, 0, 10), -0.4, 10.6, 0, 0, 0).rotation.z = Math.PI / 2;
  placeProp(b, box(0.5, 0.14, 0.36, M('#f8f4ea', { roughness: 0.9 }), 0, 0, 0), -0.6, 10.3, 15, 0, 0);
  // center prep table with ingredients
  placeProp(b, steelTable(2.2, 0.9), 1.5, 9.4, 0, 2.2, 0.95);
  // cutting boards + tomatoes + cheese + pizzas
  placeProp(b, box(0.6, 0.04, 0.42, M('#c49a6c', { roughness: 0.8 }), 0, 0, 0), 0.85, 9.35, 0, 0, 0).position.y = 0.91;
  for (let i = 0; i < 5; i++) placeProp(b, sph(0.06, M('#d92d2d', { roughness: 0.6 }), 0, 0, 0, 8), 0.68 + i * 0.09, 9.3 + (i % 2) * 0.1, 0, 0, 0).position.y = 0.98;
  placeProp(b, box(0.44, 0.12, 0.3, M('#f4d35e', { roughness: 0.7 }), 0, 0, 0), 1.6, 9.3, 0, 0, 0).position.y = 0.95;
  placeProp(b, mkPizzaFlat(0.85), 2.2, 9.45, 0, 0, 0).position.y = 0.89;
  placeProp(b, mkPizzaFlat(0.75), 2.2, 9.45, 0, 0, 0).position.y = 0.94;
  // pizza boxes stack near counter
  for (let i = 0; i < 5; i++) placeProp(b, box(0.5, 0.05, 0.5, M('#c9a26b', { roughness: 0.85 }), 0, 0, 0), 4.9, 7.2, 8 * i, 0, 0).position.y = 0.2 + i * 0.055;
  // fridge (back center) + freezer
  placeProp(b, mkFridge(1.1, 2.1, 0.75), 0.2, 12.45, 180, 1.15, 0.8);
  placeProp(b, mkFridge(0.9, 2.1, 0.75, { color: '#cfd8e3' }), 1.45, 12.45, 180, 0.95, 0.8);
  // shelves right wall (flour, sauce, cheese)
  placeProp(b, mkShelf(2.4, 2.3, 0.45, 4, ['#f1e2c4', '#d92d2d', '#f4d35e', '#e8d5b7', '#c49a6c'], { frame: '#8f99a8', fill: 0.75 }), 5.9, 9.2, -90, 0.5, 2.4);
  // small desk office in back-right corner
  placeProp(b, mkDesk(1.3, 0.65, '#2e323c'), 4.6, 12.15, 0, 1.3, 0.7);
  placeProp(b, mkComputer(false), 4.45, 12.2, 0, 0, 0).position.y = 0.79;
  placeProp(b, mkOfficeChair('#7a2f2c'), 4.7, 11.35, 180, 0.5, 0.5);
  placeProp(b, mkFilingCabinet('#6b7280'), 5.9, 12.3, -90, 0.55, 0.5);
  // sink & dishwasher
  placeProp(b, mkSink(), 3.4, 12.45, 180, 0.85, 0.75);
  placeProp(b, box(0.65, 0.86, 0.65, M('#b9c2cf', { metalness: 0.8, roughness: 0.3 }), 0, 0, 0), -5.75, 8.4, 90, 0, 0);
  placeProp(b, mkHood(2.6), -4.3, 12.0, 0, 0, 0).position.y = 3.05;
  wallOnBack(b, mkHangingFork(), -1.5, 3.2);
  // kitchen extras
  placeProp(b, mkTrashCan('#474c54'), -5.5, 12.4, 0, 0.45, 0.45);
  placeProp(b, mkCrate('#b08a5a', 0.6, 0.42, 0.45, ['#d92d2d', '#f4d35e']), -5.6, 7.4, 10, 0.6, 0.5);
  wallOnLeft(b, mkPoster('KØKKENREGLER', '#14352a', '#fff3dc', 0.8, 1.0, 'RENLIGHED · ORDEN · SMIL'), 8.4, 2.2);
  addCeilLight(b, -1.2, 9.0, 1.6, 0.45, '#eef6ff');
  addCeilLight(b, 2.8, 11.0, 1.6, 0.45, '#eef6ff');

  b.workSpots = {
    cook: [{ x: -1.2, z: 9.5, rot: 0 }],
    oven: [{ x: -4.3, z: 10.55, rot: 0 }],
    counter: [{ x: 1.1, z: 7.05, rot: 180 }],
    seat: [{ x: 3.4, z: 7.05, rot: 180 }],
    clean: [{ x: -2.4, z: 3.5 }, { x: 2.2, z: 4.6 }, { x: 0.2, z: 1.6 }, { x: 3.6, z: 9.0 }],
    manage: [{ x: 0.2, z: 8.9, rot: 0 }, { x: -2.6, z: 7.4, rot: 0 }, { x: 2.6, z: 5.0, rot: 200 }],
    carry: [{ x: 5.0, z: 8.6, rot: -90 }, { x: 4.6, z: 10.2, rot: 0 }],
    patrol: [{ x: 2.4, z: 5.6, rot: 180, pause: 'lift' }, { x: 0.2, z: 4.2, rot: 0, pause: 'lift' }, { x: 1.1, z: 6.9, rot: 180, pause: 'lift' }],
    break: { x: 4.7, z: 11.2, rot: 180 },
    customers: [{ x: -4.3, z: 3.0 }, { x: 4.1, z: 3.3 }, { x: 1.4, z: 3.0 }, { x: 1.1, z: 5.2 }],
    counterFront: { x: 1.1, z: 5.1, rot: 0 }
  };
  b.roleSpots = { pizzaiolo: 'cook', baker: 'oven', cashier: 'counter', helper: 'carry', cleaner: 'clean' };
};
function mkHangingFork() {
  const g = new T.Group(); g.add(box(0.9, 0.08, 0.06, M('#8f99a8', { metalness: 0.8, roughness: 0.3 }), 0, 0, 0));
  for (let i = 0; i < 4; i++) g.add(box(0.03, 0.42, 0.03, M('#c3ccd8', { metalness: 0.85, roughness: 0.25 }), -0.3 + i * 0.2, -0.21, 0));
  return g;
}

/* ============================ 4. GROCERY ============================== */
INT.grocery = function (b) {
  const W = b.W, D = b.D, H = b.H;
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.45, map: tile(TEX.tile('#e9e6dd', '#cfcabe', 4), 7, 7) }),
    wall: M('#f1ede2', { roughness: 0.9 }), wallOut: M('#ffffff', { map: tile(TEX.brickTan, 5, 2.2) }),
    trim: '#1f7a45', ceil: '#f2f0ea', doorColor: '#2a9d8f', wainscot: '#2f9e5b', wainscotH: 0.9,
    signBg: '#1f7a45', signFg: '#fff8e6', signSub: 'FRISKVARER · BLOMSTER · DØGNÅBENT?', signBorder: '#ffd23f', glow: '#9ff2c0', lightColor: '#fff8e6'
  });
  // produce crates along left wall (front)
  const produce = [['#ff9f1c', '#ffbf47'], ['#e63946', '#b5172a'], ['#52b788', '#74c69d'], ['#ffe066', '#f4d35e']];
  for (let i = 0; i < 4; i++) placeProp(b, mkProduceCrate(produce[i], 1.5, 0.72), -5.35, 1.1 + i * 0.86, 90, 0.8, 1.55);
  // bread shelf along left wall
  placeProp(b, mkShelf(2.0, 1.9, 0.5, 4, ['#c9a26b', '#e3b778', '#b5834a', '#f1d7a8'], { frame: '#8a6a45', fill: 0.72 }), -5.85, 5.2, 90, 0.55, 2.0);
  wallOnLeft(b, mkPoster('FRISK FRUGT', '#2f9e5b', '#ffffff', 0.95, 0.7, 'DIREKTE FRA MARKEDET'), 3.95, 2.3);
  // aisles: shelves parallel to X, customer walks in aisles
  placeProp(b, mkShelf(3.0, 1.9, 0.55, 5, ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#8ab17d', '#c084fc', '#ff8fab'], { frame: '#7b8794', fill: 0.78 }), -1.4, 4.4, 0, 3.0, 0.6);
  placeProp(b, mkShelf(3.0, 1.9, 0.55, 5, ['#f4d35e', '#e63946', '#38bdf8', '#8ab17d', '#c084fc', '#f97316', '#f1faee'], { frame: '#7b8794', fill: 0.78 }), -1.4, 6.6, 0, 3.0, 0.6);
  placeProp(b, mkShelf(3.0, 1.9, 0.55, 5, ['#457b9d', '#f1faee', '#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#ff8fab'], { frame: '#7b8794', fill: 0.75 }), 2.3, 4.4, 0, 3.0, 0.6);
  placeProp(b, mkShelf(3.0, 1.9, 0.55, 5, ['#2a9d8f', '#e9c46a', '#c084fc', '#e63946', '#8ab17d', '#457b9d', '#f4a261'], { frame: '#7b8794', fill: 0.75 }), 2.3, 6.6, 0, 3.0, 0.6);
  // end cap promo
  placeProp(b, mkShelf(1.0, 1.5, 0.5, 3, ['#ffd23f', '#e63946', '#fff3dc'], { frame: '#d92d2d', fill: 0.8 }), 4.35, 5.5, 0, 1.0, 0.55);
  // hanging aisle signs
  [['1 · SNACKS', -1.4, 4.0], ['2 · MORGENMAD', -1.4, 7.0], ['3 · DRIKKE', 2.3, 4.0], ['4 · HUSHOLDNING', 2.3, 7.0]].forEach(([t, x, z]) => {
    const gm = MB('#ffffff', { map: textTexture(t, { w: 256, h: 64, bg: '#1f7a45', fg: '#ffffff', size: 34 }) });
    const p = planeMesh(1.4, 0.34, gm, x, 2.95, z + 0.03);
    const p2 = planeMesh(1.4, 0.34, gm, x, 2.95, z - 0.03); p2.rotation.y = Math.PI;
    b.interior.add(p); b.interior.add(p2); b.interior.add(box(1.45, 0.4, 0.04, M('#1f7a45'), x, 2.95, z));
  });
  // cold display cases along right wall (dairy & drinks)
  placeProp(b, mkFridge(2.6, 2.15, 0.85, { glass: true, cols: ['#f1faee', '#38bdf8', '#ffd23f', '#e63946', '#8ab17d'] }), 5.75, 9.2, -90, 0.9, 2.6);
  placeProp(b, mkFridge(2.2, 2.15, 0.85, { glass: true, cols: ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a'] }), 5.75, 11.7, -90, 0.9, 2.2);
  wallOnRight(b, mkPoster('TILBUD', '#d92d2d', '#fff', 0.9, 0.6, '2 FOR $5 · KUN I DENNE UGE'), 3.9, 2.3);
  // checkout area front-right: 2 lanes
  for (let i = 0; i < 2; i++) {
    const lx = 4.6, lz = 1.2 + i * 1.9;
    placeProp(b, mkCounter(0.9, 0.95, 2.0, '#2f9e5b', '#e9e6dd'), lx, lz + 0.35, 0, 0.95, 2.1);
    placeProp(b, mkCashRegister(), lx, lz + 0.5, 90);
    placeProp(b, box(0.34, 0.12, 0.6, M('#1f2937'), 0, 0, 0), lx - 0.12, lz - 0.5, 0, 0, 0).position.y = 1.0; // conveyor
    placeProp(b, box(0.16, 0.3, 0.06, M('#1f2937'), 0, 0, 0), lx - 0.28, lz + 1.0, 0, 0, 0).position.y = 1.25; // screen
    addLocalCollider(b, lx - 0.55, lx + 0.55, lz - 0.75, lz + 1.45, { tag: 'prop' });
  }
  // queue markers
  for (let i = 0; i < 3; i++) b.interior.add(box(0.06, 0.02, 0.8, M('#ffd23f', { roughness: 0.7 }), 3.2, 0.015, 1.5 + i * 0.75));
  // carts & baskets near door
  for (let i = 0; i < 3; i++) { const c = mkShoppingCart(); c.rotation.y = Math.PI / 2 + (i - 1) * 0.12; c.position.set(-1.55, 0, 1.0 + i * 0.32); b.interior.add(c); }
  addLocalCollider(b, -2.1, -1.0, 0.7, 2.0, { tag: 'prop' });
  placeProp(b, mkBasketStack(5), -2.3, 0.55, 0, 0.5, 0.4);
  placeProp(b, mkPoster('KURVE', '#2f9e5b', '#fff', 0.5, 0.3, ''), -2.3, 0.55, 0, 0, 0).position.y = 1.15;
  addCeilLight(b, -1.4, 3.0, 2.4, 0.5, '#fffbe8'); addCeilLight(b, -1.4, 5.4, 2.4, 0.5, '#fffbe8'); addCeilLight(b, -1.4, 7.9, 2.4, 0.5, '#fffbe8');
  addCeilLight(b, 2.4, 3.0, 2.4, 0.5, '#fffbe8'); addCeilLight(b, 2.4, 5.4, 2.4, 0.5, '#fffbe8'); addCeilLight(b, 2.4, 7.9, 2.4, 0.5, '#fffbe8');
  // ---- back room: storage + office + staff (z 8.9..13) ----
  roomWall(b, -6.2, 8.85, -2.0, 8.85, H, M('#e9e4d6', { roughness: 0.9 }));
  roomWall(b, -0.7, 8.85, 2.2, 8.85, H, M('#e9e4d6', { roughness: 0.9 }));
  staffOnlySign(b, -1.35, 8.76, 180);
  // storage racks
  placeProp(b, mkShelf(2.6, 2.4, 0.7, 4, ['#c19a6b', '#b08968', '#d4a373', '#a47148'], { frame: '#64748b', fill: 0.9, itemW: 0.34 }), -4.9, 9.55, 0, 2.6, 0.75);
  placeProp(b, mkShelf(2.0, 2.4, 0.7, 4, ['#c19a6b', '#d4a373', '#a47148'], { frame: '#64748b', fill: 0.9, itemW: 0.34 }), -5.8, 11.9, 90, 0.75, 2.0);
  for (let i = 0; i < 3; i++) placeProp(b, mkPallet(3), -3.4 + i * 0.2, 11.6 + (i % 2) * 0.9, i * 7, 1.1, 0.9).position.y = i === 1 ? 0.0 : 0;
  // back office (x -0.5..2.3, z 9.0..11.2)
  placeProp(b, mkDesk(1.5, 0.7, '#2e323c'), 0.9, 10.0, 0, 1.5, 0.75);
  placeProp(b, mkComputer(true), 0.75, 10.05, 0, 0, 0).position.y = 0.79;
  placeProp(b, mkOfficeChair('#2f9e5b'), 1.0, 9.2, 180, 0.5, 0.5);
  placeProp(b, mkFilingCabinet('#6b7280'), 2.1, 10.4, -90, 0.55, 0.5);
  placeProp(b, mkPrinter(), 2.1, 9.6, -90, 0, 0).position.y = 1.3;
  wallOnBack(b, mkPoster('KAMERAOVERVÅGNING', '#111827', '#ffd23f', 1.0, 0.4, 'OMRÅDET OVERVÅGES'), 1.0, 2.5);
  // staff room right-back corner (x 2.4..6.2, z 9.6..13)
  b.interior.add(box(3.8, 0.14, 0.16, M('#e9e4d6'), 4.3, H / 2, 9.7));
  addLocalCollider(b, 2.4, 4.6, 9.62, 9.78, { tag: 'wall' });
  addLocalCollider(b, 5.5, 6.2, 9.62, 9.78, { tag: 'wall' });
  staffOnlySign(b, 5.05, 9.62, 180);
  for (let i = 0; i < 3; i++) placeProp(b, mkLocker('#3b6f9e'), 6.0, 10.2 + i * 0.46, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.2, 0.7, 0.74, '#c9ced6'), 3.6, 11.9, 0, 1.2, 0.7);
  placeProp(b, mkChair('#2f9e5b'), 3.2, 11.0, 180, 0.45, 0.45); placeProp(b, mkChair('#2f9e5b'), 4.0, 11.0, 180, 0.45, 0.45);
  placeProp(b, mkFridge(0.6, 1.5, 0.6), 2.9, 10.2, 0, 0.64, 0.64);
  placeProp(b, mkMicrowave(), 2.9, 10.2, 0, 0, 0).position.y = 1.52;
  placeProp(b, mkCoffeeMachine(), 4.6, 12.3, 0, 0, 0).position.y = 0.0;
  addCeilLight(b, -3.6, 10.6, 1.6, 0.45, '#eef6ff'); addCeilLight(b, 1.0, 10.6, 1.4, 0.45, '#eef6ff'); addCeilLight(b, 4.2, 11.6, 1.4, 0.45, '#fff2d0');

  b.workSpots = {
    counter: [{ x: 5.45, z: 1.65, rot: -90 }, { x: 5.45, z: 3.55, rot: -90 }],
    carry: [{ x: -4.0, z: 8.2, rot: 0 }, { x: -3.4, z: 5.9, rot: 0 }, { x: 3.4, z: 3.6, rot: 180 }, { x: 3.4, z: 5.9, rot: 180 }],
    clean: [{ x: 0.4, z: 2.4 }, { x: 0.4, z: 5.5 }, { x: 3.5, z: 7.5 }, { x: -4.2, z: 4.9 }],
    patrol: [{ x: 0.3, z: 3.2, rot: 0 }, { x: 0.3, z: 6.0, rot: 180 }, { x: 3.3, z: 2.2, rot: 200 }],
    manage: [{ x: 3.2, z: 2.2, rot: 200 }, { x: 0.0, z: 6.4, rot: 0 }, { x: 1.0, z: 9.0, rot: 0 }],
    break: { x: 3.6, z: 11.0, rot: 0 },
    customers: [{ x: 3.9, z: 1.6 }, { x: 0.8, z: 4.3 }, { x: 0.8, z: 6.5 }, { x: 3.6, z: 4.9 }, { x: -3.6, z: 2.6 }],
    counterFront: { x: 3.85, z: 1.6, rot: 90 }
  };
  b.roleSpots = { cashier: 'counter', stocker: 'carry', warehouse: 'carry', floor: 'patrol', cleaner: 'clean', manager: 'manage' };
};

/* ============================ 5. GAS STATION ========================== */
INT.gas = function (b) {
  const W = b.W, D = b.D, H = b.H;
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.4, map: tile(TEX.tile('#eceae4', '#c9c6bd', 4), 7, 5) }),
    wall: M('#f3efe6', { roughness: 0.9 }), wallOut: M('#f3efe6', { roughness: 0.8 }),
    trim: '#b91c1c', ceil: '#f2f0ea', doorColor: '#b91c1c', wainscot: '#d92d2d', wainscotH: 1.0,
    signBg: '#b91c1c', signFg: '#ffffff', signSub: '★ 24 HOURS · SNACKS · KAFFE ★', signBorder: '#ffd23f', glow: '#ff8a8a', lightColor: '#fff6e0', signY: 3.75
  });
  // shelving aisles (kiosk store)
  placeProp(b, mkShelf(2.8, 1.8, 0.55, 5, ['#e63946', '#f4a261', '#2a9d8f', '#e9c46a', '#457b9d', '#8ab17d', '#c084fc'], { frame: '#64748b', fill: 0.78 }), -3.6, 3.2, 0, 2.8, 0.6);
  placeProp(b, mkShelf(2.8, 1.8, 0.55, 5, ['#ffd23f', '#e63946', '#38bdf8', '#8ab17d', '#c084fc', '#f97316'], { frame: '#64748b', fill: 0.78 }), -3.6, 5.2, 0, 2.8, 0.6);
  placeProp(b, mkShelf(1.6, 1.8, 0.5, 4, ['#c19a6b', '#e63946', '#f4d35e'], { frame: '#64748b', fill: 0.75 }), -5.85, 4.2, 90, 0.55, 1.6);
  // cold drinks fridges along back
  placeProp(b, mkFridge(2.0, 2.15, 0.85, { glass: true, cols: ['#e63946', '#38bdf8', '#8ab17d', '#ffd23f', '#f4a261'] }), -1.6, 9.35, 180, 2.0, 0.9);
  placeProp(b, mkFridge(1.6, 2.15, 0.85, { glass: true, cols: ['#38bdf8', '#f1faee', '#e63946', '#2a9d8f'] }), 0.4, 9.35, 180, 1.6, 0.9);
  // coffee & slushie machines on right counter
  placeProp(b, mkCounter(2.6, 1.0, 0.7, '#b91c1c', '#efe9df'), 3.6, 8.9, 0, 2.6, 0.75);
  placeProp(b, mkCoffeeMachine(), 3.1, 8.9, 0, 0, 0).position.y = 1.01;
  placeProp(b, mkCoffeeMachine(), 3.65, 8.9, 0, 0, 0).position.y = 1.01;
  const slush = new T.Group(); slush.add(box(0.55, 0.7, 0.45, M('#e2e8f0', { roughness: 0.4 }), 0, 0.35, 0)); slush.add(cyl(0.16, 0.14, 0.5, M('#e63946', { roughness: 0.2, transparent: true, opacity: 0.8 }), -0.14, 0.85, 0.1, 10)); slush.add(cyl(0.16, 0.14, 0.5, M('#38bdf8', { roughness: 0.2, transparent: true, opacity: 0.8 }), 0.14, 0.85, 0.1, 10));
  placeProp(b, slush, 4.3, 8.9, 0, 0, 0).position.y = 1.01;
  // checkout counter front-right with register
  placeProp(b, mkCounter(2.2, 1.05, 0.85, '#b91c1c', '#2b2f36'), 4.2, 1.9, 90, 0.9, 2.4);
  placeProp(b, mkCashRegister(), 4.2, 1.5, 90);
  placeProp(b, mkDisplayCase(1.4, 0.9, 0.6, 2), 4.2, 2.7, 90, 0, 0);
  // hot dog roller / snacks
  placeProp(b, box(0.5, 0.36, 0.4, M('#cbd5e1', { metalness: 0.7, roughness: 0.3 }), 0, 0, 0), 4.2, 1.15, 0, 0, 0).position.y = 1.05;
  for (let i = 0; i < 4; i++) placeProp(b, cyl(0.035, 0.035, 0.3, M('#b5651d', { roughness: 0.7 }), 0, 0, 0, 8), 4.2, 1.15 + (i - 1.5) * 0.02, 0, 0, 0).position.set(4.2, 1.26, 1.0 + i * 0.08);
  // magazine rack & window posters
  placeProp(b, mkShelf(2.2, 1.5, 0.4, 3, ['#e63946', '#38bdf8', '#ffd23f', '#c084fc', '#8ab17d'], { frame: '#475569', fill: 0.8, depth: 0.4 }), -5.85, 1.6, 90, 0.45, 2.2);
  wallOnBack(b, mkPoster('KAFFE', '#111827', '#ffd23f', 0.9, 0.6, 'Friskbrygget hele døgnet · fra $1,99'), 4.1, 2.6);
  wallOnBack(b, mkPoster('SNACKS', '#b91c1c', '#fff', 0.8, 0.5, 'Chips · slik · is'), 5.2, 2.6);
  placeProp(b, mkTrashCan('#475569'), 2.25, 1.0, 0, 0.45, 0.45);
  addCeilLight(b, -2.8, 2.5, 2.2, 0.5, '#fffbe8'); addCeilLight(b, -2.8, 5.6, 2.2, 0.5, '#fffbe8'); addCeilLight(b, 1.2, 4.5, 2.0, 0.5, '#fffbe8'); addCeilLight(b, 1.2, 7.6, 2.0, 0.5, '#fffbe8');
  // staff nook back-left? add small locked storage door visual
  b.interior.add(box(0.08, 2.2, 0.95, M('#475569', { roughness: 0.5, metalness: 0.3 }), -3.05, 1.1, 9.4));
  staffOnlySign(b, -3.05, 9.28, 0);
  // back storage: visual shelves behind counter left of fridges? place rack
  placeProp(b, mkShelf(1.2, 2.0, 0.5, 4, ['#c19a6b', '#b08968', '#d4a373'], { frame: '#64748b', fill: 0.85 }), 5.85, 5.4, -90, 0.55, 1.2);
  placeProp(b, mkShelf(1.2, 2.0, 0.5, 4, ['#c19a6b', '#e63946', '#f4d35e'], { frame: '#64748b', fill: 0.85 }), 5.85, 6.8, -90, 0.55, 1.2);
  placeProp(b, mkBasketStack(4), -5.55, 8.0, 0, 0.5, 0.4);
  wallOnLeft(b, mkPoster('24 HOURS', '#111827', '#ffd23f', 0.9, 0.5, 'ALTID ÅBENT'), 3.2, 2.45);
  b.workSpots = {
    counter: [{ x: 3.35, z: 1.9, rot: 90 }],
    carry: [{ x: -2.6, z: 8.6, rot: 0 }, { x: -2.0, z: 6.4, rot: 180 }, { x: 1.0, z: 4.5, rot: 0 }],
    patrol: [{ x: 0.6, z: 2.6, rot: 0, pause: 'stand' }, { x: 1.4, z: 6.2, rot: 180, pause: 'stand' }, { x: -1.6, z: 7.9, rot: 0, pause: 'stand' }, { x: 2.4, z: 8.0, rot: 0, pause: 'stand' }],
    clean: [{ x: 0.4, z: 1.6 }, { x: 0.4, z: 6.2 }, { x: 2.6, z: 5.0 }, { x: -4.4, z: 7.6 }],
    manage: [{ x: 2.0, z: 3.6, rot: 0 }, { x: 1.0, z: 7.4, rot: 180 }, { x: 2.4, z: 5.8, rot: 0 }],
    break: { x: 5.4, z: 8.2, rot: 180 },
    customers: [{ x: 0.4, z: 2.6 }, { x: 0.4, z: 5.8 }, { x: 2.9, z: 1.9 }, { x: -0.4, z: 7.6 }, { x: 1.8, z: 8.4 }],
    counterFront: { x: 2.8, z: 1.9, rot: 90 }
  };
  b.roleSpots = { cashier: 'counter', stocker: 'carry', service: 'patrol', cleaner: 'clean', manager: 'manage' };
};

/* ============================ 6. RESTAURANT =========================== */
INT.restaurant = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#e9d8bc', { roughness: 0.9 });
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.5, map: tile(TEX.wood, 4, 7) }),
    wall: M('#e7d3b3', { roughness: 0.9 }), wallOut: M('#ffffff', { map: tile(TEX.brickBrown, 5, 2.4) }),
    trim: '#5a1f2b', ceil: '#f0e6d6', doorColor: '#5a1f2b', doorFrame: '#d9b45c', wainscot: '#6a2634', wainscotH: 1.15,
    signBg: '#4a1723', signFg: '#ffe6a8', signSub: 'FINE DINING · COCKTAILS · ÅBENT TIL MIDNAT', signBorder: '#ffcf5c', glow: '#ffcf8a', lightColor: '#ffd9a4'
  });
  // marble/wood kitchen floor overlay
  b.interior.add(box(8.2, 0.02, 5.1, M('#b9b4aa', { roughness: 0.5, map: tile(TEX.tile('#cfcac0', '#aeaaa0', 4), 4, 3) }), -2.1, 0.012, 11.2, false, true));
  const chairC = '#3b241d';
  function diningSet(tx, tz, seats) {
    placeProp(b, mkRoundTable(0.56, 0.76, '#7a4a2a'), tx, tz, 0, 1.05, 1.05);
    // tablecloth + setting
    placeProp(b, cyl(0.6, 0.6, 0.025, M('#f4efe4', { roughness: 0.85 }), 0, 0, 0, 20), tx, tz, 0, 0, 0).position.y = 0.765;
    for (let k = 0; k < seats; k++) {
      const a = (k / seats) * Math.PI * 2 + 0.6 + (tx > 0 ? 1.2 : 0);
      placeProp(b, mkChair(chairC), tx + Math.cos(a) * 0.86, tz + Math.sin(a) * 0.86, -a * 180 / Math.PI + 90, 0.44, 0.44);
      placeProp(b, cyl(0.11, 0.09, 0.02, M('#f8fafc', { roughness: 0.4 }), 0, 0, 0, 14), tx + Math.cos(a) * 0.34, tz + Math.sin(a) * 0.34, 0, 0, 0).position.y = 0.79;
    }
    placeProp(b, cyl(0.035, 0.05, 0.16, M('#f1e7d0', { roughness: 0.5 }), 0, 0, 0, 8), tx, tz, 0, 0, 0).position.y = 0.86;
    placeProp(b, sph(0.035, MB('#ffd27a'), 0, 0, 0, 8), tx, tz, 0, 0, 0).position.y = 0.96;
    placeProp(b, cyl(0.03, 0.03, 0.12, M('#d9c07a', { metalness: 0.8, roughness: 0.3 }), 0, 0, 0, 6), tx + 0.2, tz - 0.12, 0, 0, 0).position.y = 0.85;
  }
  diningSet(-4.2, 2.1, 2); diningSet(-4.1, 4.6, 2); diningSet(-4.2, 7.1, 2); diningSet(2.2, 4.5, 3); diningSet(2.1, 7.0, 2); diningSet(2.6, 1.9, 2);
  // host stand
  placeProp(b, mkCounter(1.2, 1.06, 0.6, '#4a1723', '#e8dcc4'), 0, 0, 0, 0, 0).position.set(2.2, 0, 1.1);
  placeProp(b, mkCounter(1.2, 1.06, 0.6, '#4a1723', '#e8dcc4'), 2.6, 1.15, 0, 1.2, 0.62);
  placeProp(b, box(0.32, 0.04, 0.24, M('#f4efe4', { roughness: 0.8 }), 0, 0, 0), 2.5, 1.15, 15, 0, 0).position.y = 1.09;
  // waiting sofa front-left
  placeProp(b, mkSofa(1.9, '#6a2634'), -6.0, 1.6, 90, 0.95, 2.0);
  // bar along the right wall
  placeProp(b, mkCounter(5.4, 1.1, 0.75, '#3b1e29', '#e8dcc4'), 5.45, 5.4, 90, 0.8, 5.4);
  for (let i = 0; i < 5; i++) placeProp(b, mkBarStool('#8a2f3c'), 4.5, 3.2 + i * 1.05, 0, 0.4, 0.4);
  // back bar shelves + bottles
  placeProp(b, mkShelf(3.6, 2.2, 0.45, 4, ['#7a3b1e', '#3b6b3a', '#c9a227', '#8a1c2e', '#cfe6f5', '#d97706'], { frame: '#2b1a12', fill: 0.6, itemW: 0.16, depth: 0.5 }), 6.0, 5.4, -90, 0.5, 3.6);
  placeProp(b, mkCoffeeMachine(), 5.45, 3.0, -90, 0, 0).position.y = 1.11;
  placeProp(b, cyl(0.14, 0.14, 0.5, M('#e2e8f0', { metalness: 0.6, roughness: 0.3 }), 0, 0, 0, 12), 5.45, 7.4, 0, 0, 0).position.y = 1.36;
  wallOnRight(b, mkPainting(1.2, 0.8), 1.5, 2.5); wallOnRight(b, mkPainting(1.0, 0.7), 8.3, 2.5);
  wallOnLeft(b, mkPainting(1.2, 0.85), 3.4, 2.35); wallOnLeft(b, mkPainting(1.0, 0.7), 6.8, 2.35);
  wallOnLeft(b, mkMirror(1.3, 1.7), 9.6, 2.2);
  placeProp(b, mkPlant(1.35, '#3b241d'), -5.55, 9.0, 0, 0.55, 0.55);
  placeProp(b, mkPlant(1.1, '#3b241d'), 3.05, 8.55, 0, 0.5, 0.5);
  placeProp(b, mkPlant(1.35, '#3b241d'), -5.6, 0.75, 0, 0.55, 0.55);
  // warm sconces on walls
  for (const z of [2.0, 4.6, 7.2]) { const s = sph(0.11, MB('#ffd9a0'), -6.12, 2.35, z, 10); b.interior.add(s); }
  addCeilLight(b, -4.1, 2.6, 1.6, 0.45, '#ffe0b0'); addCeilLight(b, -4.1, 6.4, 1.6, 0.45, '#ffe0b0'); addCeilLight(b, 2.1, 3.2, 1.6, 0.45, '#ffe0b0'); addCeilLight(b, 2.1, 6.8, 1.6, 0.45, '#ffe0b0'); addCeilLight(b, 0.2, 1.2, 1.4, 0.45, '#ffe8c4');

  // ---- kitchen (back-left, z 8.9..14) ----
  roomWall(b, -6.2, 8.65, -1.6, 8.65, H, wallM);
  roomWall(b, -0.2, 8.65, 2.0, 8.65, H, wallM);
  b.interior.add(box(1.45, 0.08, 0.36, M('#cfd6de', { metalness: 0.8, roughness: 0.3 }), -0.9, 1.05, 8.65));
  // stoves along back wall (facing -z)
  placeProp(b, mkStove(), -4.9, 13.45, 180, 1.65, 0.9);
  placeProp(b, mkStove(), -3.05, 13.45, 180, 1.65, 0.9);
  placeProp(b, mkFryer(), -1.75, 13.45, 180, 0.75, 0.85);
  placeProp(b, mkHood(5.2), -3.6, 13.2, 0, 0, 0).position.y = 2.55;
  placeProp(b, mkFridge(1.1, 2.15, 0.8), 0.65, 13.42, 180, 1.15, 0.85);
  // prep island
  const steel = (w, d) => { const t = new T.Group(); t.add(box(w, 0.06, d, M('#c3ccd8', { metalness: 0.85, roughness: 0.25 }), 0, 0.88, 0)); for (const sx of [-1, 1]) for (const sz of [-1, 1]) t.add(box(0.06, 0.88, 0.06, M('#8f99a8', { metalness: 0.8, roughness: 0.3 }), sx * (w / 2 - 0.06), 0.44, sz * (d / 2 - 0.06))); t.add(box(w - 0.1, 0.05, d - 0.1, M('#aab4c2', { metalness: 0.7, roughness: 0.4 }), 0, 0.22, 0)); return t; };
  placeProp(b, steel(3.0, 1.05), -2.6, 11.3, 0, 3.0, 1.1);
  placeProp(b, box(0.62, 0.04, 0.42, M('#c49a6c', { roughness: 0.8 }), 0, 0, 0), -3.5, 11.3, 0, 0, 0).position.y = 0.93;
  for (let i = 0; i < 4; i++) placeProp(b, sph(0.07, M(['#d92d2d', '#52b788', '#f4d35e'][i % 3], { roughness: 0.6 }), 0, 0, 0, 8), -3.7 + i * 0.14, 11.22 + (i % 2) * 0.14, 0, 0, 0).position.y = 1.0;
  for (let i = 0; i < 3; i++) { placeProp(b, cyl(0.2, 0.18, 0.16, M('#8f98a6', { metalness: 0.8, roughness: 0.3 }), 0, 0, 0, 14), -1.9 + i * 0.5, 11.35, 0, 0, 0).position.y = 1.0; }
  placeProp(b, cyl(0.22, 0.2, 0.3, M('#b03a2e', { roughness: 0.6 }), 0, 0, 0, 14), -0.55, 9.1, 0, 0, 0).position.y = 1.04;
  placeProp(b, mkFridge(1.2, 1.45, 0.8, { color: '#cfd8e3' }), -0.55, 9.1, 0, 0, 0).position.set(-0.55, 0, 9.1);
  // sink + dish area on left wall
  placeProp(b, mkSink(), -5.6, 11.4, 90, 0.75, 0.85);
  placeProp(b, steel(1.5, 0.7), -5.7, 9.6, 90, 0.75, 1.5);
  for (let i = 0; i < 4; i++) placeProp(b, cyl(0.12, 0.1, 0.08, M('#f8fafc', { roughness: 0.4 }), 0, 0, 0, 12), -5.7, 9.2 + i * 0.26, 0, 0, 0).position.y = 1.0 + (i % 2) * 0.08;
  placeProp(b, mkShelf(0.9, 1.9, 0.4, 4, ['#8f98a6', '#b9c2cf', '#3a3f4a', '#c49a6c'], { frame: '#8f99a8', fill: 0.7, itemW: 0.2 }), -1.1, 9.05, 0, 0.9, 0.42);
  // plates & pans on wall hooks
  wallOnBack(b, mkHangingPans(), -5.8, 2.2);
  addCeilLight(b, -3.0, 10.2, 2.4, 0.5, '#eef6ff'); addCeilLight(b, -3.0, 12.3, 2.4, 0.5, '#eef6ff'); addCeilLight(b, 0.2, 11.0, 1.6, 0.45, '#eef6ff');

  // ---- office & staff room (back-right) ----
  roomWall(b, 2.0, 8.65, 2.6, 8.65, H, wallM);
  roomWall(b, 3.8, 8.65, 6.2, 8.65, H, wallM);
  staffOnlySign(b, 3.2, 8.55, 180);
  placeProp(b, mkDesk(1.5, 0.7, '#3b241d', '#6b4a33'), 4.2, 13.3, 0, 1.5, 0.75);
  placeProp(b, mkComputer(false), 4.05, 13.32, 0, 0, 0).position.y = 0.79;
  placeProp(b, mkOfficeChair('#5a1f2b'), 4.2, 12.45, 180, 0.5, 0.5);
  placeProp(b, mkFilingCabinet('#4b372a'), 5.9, 12.9, -90, 0.55, 0.5);
  placeProp(b, mkLocker('#4b372a'), 5.95, 10.0, -90, 0.5, 0.46); placeProp(b, mkLocker('#4b372a'), 5.95, 10.48, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.2, 0.7, 0.74, '#c9ced6'), 3.6, 10.2, 0, 1.2, 0.7);
  placeProp(b, mkChair('#5a1f2b'), 3.2, 9.5, 180, 0.45, 0.45); placeProp(b, mkChair('#5a1f2b'), 4.0, 9.5, 180, 0.45, 0.45);
  placeProp(b, mkFridge(0.6, 1.5, 0.6), 2.55, 10.2, 0, 0.64, 0.64);
  placeProp(b, mkMicrowave(), 2.55, 10.2, 0, 0, 0).position.y = 1.52;
  wallOnRight(b, mkPoster('SERVICEFRADAG', '#4a1723', '#ffe6a8', 0.8, 0.5, 'HUSK 15 % TIL PERSONALET'), 11.8, 2.1);
  addCeilLight(b, 4.1, 11.2, 1.4, 0.42, '#fff2d0');

  b.workSpots = {
    cook: [{ x: -4.9, z: 12.45, rot: 0 }, { x: -3.05, z: 12.45, rot: 0 }, { x: -2.6, z: 10.2, rot: 0 }],
    sink: [{ x: -4.75, z: 11.4, rot: 90 }],
    counter: [{ x: 3.0, z: 1.9, rot: 180 }],
    serve: [{ x: -0.9, z: 8.0, rot: 180 }, { x: -3.2, z: 4.0, rot: 0 }, { x: 1.2, z: 4.0, rot: 0 }, { x: -3.2, z: 6.6, rot: 0 }, { x: 1.2, z: 6.4, rot: 0 }],
    clean: [{ x: -2.2, z: 2.4 }, { x: 0.2, z: 5.6 }, { x: 3.4, z: 4.0 }, { x: 2.8, z: 7.8 }, { x: -0.9, z: 9.4 }],
    manage: [{ x: -0.9, z: 9.6, rot: 180 }, { x: 2.6, z: 6.0, rot: 90 }, { x: -1.6, z: 2.0, rot: 200 }, { x: 3.2, z: 12.4, rot: 0 }],
    break: { x: 3.6, z: 9.2, rot: 0 },
    customers: [{ x: -4.2, z: 3.4 }, { x: -4.1, z: 5.9 }, { x: 2.2, z: 5.8 }, { x: 2.6, z: 3.0 }, { x: 4.2, z: 5.4 }, { x: 2.9, z: 1.9 }],
    counterFront: { x: 3.2, z: 1.9, rot: 0 }
  };
  b.roleSpots = { waiter: 'serve', cook: 'cook', souschef: 'manage', dishwasher: 'sink', cashier: 'counter', cleaner: 'clean', manager: 'manage' };
};
function mkHangingPans() {
  const g = new T.Group(); g.add(box(1.0, 0.07, 0.05, M('#8f99a8', { metalness: 0.8, roughness: 0.3 }), 0, 0, 0));
  for (let i = 0; i < 3; i++) { const p = cyl(0.17, 0.15, 0.05, M('#2f333c', { roughness: 0.5, metalness: 0.4 }), 0.3, 0.24, 0, 14); p.rotation.x = Math.PI / 2; p.position.set(-0.3 + i * 0.3, -0.26 - (i % 2) * 0.12, 0.03); g.add(p); g.add(box(0.035, 0.2, 0.03, M('#111827'), -0.3 + i * 0.3, -0.1 - (i % 2) * 0.12, 0)); }
  return g;
}

/* ============================ 7. CLOTHING ============================= */
INT.clothing = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#33344a', { roughness: 0.85 });
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.45, map: tile(TEX.wood, 5, 6) }),
    wall: M('#34354c', { roughness: 0.85 }), wallOut: M('#262738', { roughness: 0.6, metalness: 0.15 }),
    trim: '#f0a3c0', ceil: '#2b2c3e', doorColor: '#1f2033', doorFrame: '#f0a3c0', wainscot: '#262738', wainscotH: 0.9,
    signBg: '#1f2033', signFg: '#ffe3f0', signSub: 'NEW SEASON · 5TH AVENUE STYLE', signBorder: '#f0a3c0', glow: '#ff8fc8', lightColor: '#ffe6f0'
  });
  const pal = ['#e63946', '#f1faee', '#457b9d', '#e9c46a', '#2a9d8f', '#c084fc', '#ff8fab', '#264653', '#f4a261', '#1f2937'];
  // window display plinths + mannequins
  for (const [mx, mz, sh, pa, dr] of [[-4.7, 1.15, '#c084fc', '#2b3a5c', null], [-3.2, 1.15, '#f1faee', '#1f2937', '#e63946'], [3.1, 1.15, '#38bdf8', '#1f2937', null], [4.65, 1.15, '#ffd23f', null, '#c084fc']]) {
    placeProp(b, box(1.0, 0.22, 0.8, M('#f0e9df', { roughness: 0.5 }), 0, 0.11, 0), mx, mz, 0, 1.0, 0.8);
    const m = mkMannequin(sh, pa, dr); m.position.y = 0.22; m.rotation.y = mx < 0 ? 0.25 : -0.25;
    const wrap = new T.Group(); wrap.add(m); wrap.position.set(mx, 0, mz); b.interior.add(wrap);
  }
  addCeilLight(b, -4.0, 1.6, 1.2, 0.35, '#ffe6f2'); addCeilLight(b, 4.0, 1.6, 1.2, 0.35, '#ffe6f2');
  // racks
  placeProp(b, mkClothesRack(2.4, pal), -5.5, 3.9, 90, 0.55, 2.4);
  placeProp(b, mkClothesRack(2.2, pal), -2.5, 4.2, 0, 2.2, 0.55);
  placeProp(b, mkClothesRack(2.2, pal), 0.9, 6.4, 0, 2.2, 0.55);
  placeProp(b, mkClothesRack(2.2, pal), 3.6, 4.6, 90, 0.55, 2.2);
  placeProp(b, mkClothesRack(2.0, pal), -5.5, 6.8, 90, 0.55, 2.0);
  placeProp(b, mkClothesRack(1.8, ['#f1faee', '#ffd23f', '#1f2937', '#f0a3c0']), -3.4, 9.6, 0, 1.8, 0.55).position.y = 0.0;
  // wall shelves (folded clothes + shoes)
  placeProp(b, mkShelf(2.4, 2.0, 0.45, 5, ['#f1faee', '#e9c46a', '#457b9d', '#f0a3c0', '#2a9d8f', '#c084fc', '#1f2937'], { frame: '#1f2033', fill: 0.5, itemW: 0.26, depth: 0.5 }), 5.95, 3.3, -90, 0.48, 2.4);
  placeProp(b, mkShelf(1.8, 2.0, 0.45, 5, ['#e63946', '#f4a261', '#f1faee', '#264653', '#c084fc'], { frame: '#1f2033', fill: 0.5, itemW: 0.26, depth: 0.5 }), 5.95, 6.2, -90, 0.48, 1.8);
  // center display table
  placeProp(b, mkTable(1.8, 0.85, 0.72, '#f0e9df', '#c9a45c'), -2.4, 7.5, 0, 1.8, 0.9);
  for (let i = 0; i < 6; i++) placeProp(b, box(0.34, 0.12, 0.4, M(pal[i % pal.length], { roughness: 0.9 }), 0, 0, 0), -3.1 + (i % 3) * 0.62, 7.35 + Math.floor(i / 3) * 0.32, (i % 2) * 8, 0, 0).position.y = 0.78;
  // checkout counter front-right
  placeProp(b, mkCounter(2.2, 1.05, 0.8, '#262738', '#f0a3c0'), 4.35, 2.7, 90, 0.85, 2.2);
  placeProp(b, mkCashRegister(), 4.35, 2.2, 90);
  for (let i = 0; i < 3; i++) placeProp(b, box(0.26, 0.34, 0.1, M(['#f0a3c0', '#1f2033', '#f1faee'][i], { roughness: 0.8 }), 0, 0, 0), 4.35, 3.5 + i * 0.12, 20, 0, 0).position.y = 0.2 + (i === 1 ? 0.05 : 0);
  // mirrors
  const mir = mkMirror(0.9, 1.9); mir.position.set(-5.95, 1.35, 8.6); mir.rotation.y = Math.PI / 2; b.interior.add(mir);
  // fitting rooms right side
  const fr1 = mkFittingRoom('#7a2f5c'); fr1.position.set(5.55, 0, 8.8); fr1.rotation.y = -Math.PI / 2; b.interior.add(fr1); addLocalCollider(b, 5.2, 5.95, 8.0, 9.5, { tag: 'prop' });
  const fr2 = mkFittingRoom('#2f5c7a'); fr2.position.set(5.55, 0, 10.3); fr2.rotation.y = -Math.PI / 2; b.interior.add(fr2); addLocalCollider(b, 5.2, 5.95, 9.6, 11.0, { tag: 'prop' });
  wallOnRight(b, mkPoster('PRØVERUM', '#f0a3c0', '#1f2033', 0.8, 0.35, 'MAX 3 STK'), 9.55, 2.55);
  placeProp(b, mkTable(1.4, 0.45, 0.48, '#f0a3c0', '#9c6b3c'), 4.55, 9.55, 90, 0.5, 1.4);
  placeProp(b, mkPlant(1.25, '#f0a3c0'), -5.55, 0.75, 0, 0.5, 0.5);
  placeProp(b, mkPlant(1.1, '#262738'), 1.35, 7.75, 0, 0.5, 0.5);
  // decorative spotlights
  for (const [x, z] of [[-2.4, 7.5], [-2.5, 4.2], [0.9, 6.4], [3.6, 4.6]]) { const s = sph(0.09, MB('#ffd9ec'), x, 3.75, z, 8); b.interior.add(s); }
  addCeilLight(b, -3.0, 5.4, 2.2, 0.4, '#ffe9f4'); addCeilLight(b, 2.4, 6.0, 2.2, 0.4, '#ffe9f4'); addCeilLight(b, 0.2, 9.4, 1.8, 0.4, '#fff0d8');
  // ---- back: storage (left) + staff (right) ----
  roomWall(b, -6.2, 10.55, -3.3, 10.55, H, wallM);
  roomWall(b, -2.2, 10.55, 1.6, 10.55, H, wallM);
  staffOnlySign(b, -2.75, 10.45, 180);
  placeProp(b, mkShelf(2.6, 2.2, 0.6, 4, ['#c19a6b', '#b08968', '#d4a373', '#a47148'], { frame: '#64748b', fill: 0.85, itemW: 0.32 }), -4.8, 11.3, 0, 2.6, 0.65);
  placeProp(b, mkShelf(1.9, 2.2, 0.6, 4, ['#c19a6b', '#d4a373', '#e9c46a', '#f0a3c0'], { frame: '#64748b', fill: 0.8, itemW: 0.3 }), -5.85, 12.4, 90, 0.65, 1.9);
  placeProp(b, mkCrate('#b08a5a', 0.7, 0.45, 0.5), -3.9, 12.5, 15, 0.7, 0.55);
  // staff room back-right (z 11.5..13)
  b.interior.add(box(0.16, H, 0.7, wallM, 1.7, H / 2, 10.9)); addLocalCollider(b, 1.62, 1.78, 10.55, 11.25, { tag: 'wall' });
  roomWall(b, 1.7, 11.3, 2.9, 11.3, H, wallM);
  roomWall(b, 4.1, 11.3, 6.2, 11.3, H, wallM);
  staffOnlySign(b, 3.5, 11.2, 180);
  for (let i = 0; i < 3; i++) placeProp(b, mkLocker('#3b3552'), 6.0, 11.9 + i * 0.46, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.1, 0.65, 0.74, '#c9ced6'), 3.7, 12.5, 0, 1.1, 0.65);
  placeProp(b, mkChair('#f0a3c0'), 5.0, 12.2, -90, 0.45, 0.45);
  placeProp(b, mkFridge(0.55, 1.45, 0.55), 2.2, 12.55, 0, 0.6, 0.6);
  placeProp(b, mkMicrowave(), 2.2, 12.55, 0, 0, 0).position.y = 1.47;
  addCeilLight(b, -4.0, 11.8, 1.5, 0.4, '#eef2ff'); addCeilLight(b, 3.9, 12.2, 1.3, 0.4, '#fff2d0');

  b.workSpots = {
    counter: [{ x: 5.15, z: 2.7, rot: -90 }],
    serve: [{ x: 2.9, z: 3.4, rot: 20 }, { x: -3.4, z: 5.6, rot: 0 }, { x: 3.8, z: 7.2, rot: 120 }, { x: -1.0, z: 8.6, rot: 200 }],
    carry: [{ x: -3.8, z: 11.6, rot: 0 }, { x: -3.6, z: 9.0, rot: 180 }, { x: 4.1, z: 3.4, rot: 90 }, { x: -5.2, z: 5.4, rot: 90 }],
    clean: [{ x: -1.2, z: 2.4 }, { x: 0.0, z: 5.4 }, { x: -3.4, z: 8.6 }, { x: 3.9, z: 8.2 }],
    manage: [{ x: 3.6, z: 3.6, rot: 90 }, { x: 0.2, z: 6.8, rot: 0 }, { x: -1.0, z: 9.0, rot: 180 }],
    break: { x: 4.8, z: 12.2, rot: 180 },
    customers: [{ x: -3.0, z: 3.4 }, { x: 1.6, z: 5.2 }, { x: 2.9, z: 2.6 }, { x: -1.4, z: 8.2 }, { x: 4.4, z: 9.55 }],
    counterFront: { x: 3.3, z: 2.7, rot: 90 }
  };
  b.roleSpots = { cashier: 'counter', assistant: 'serve', stocker: 'carry', warehouse: 'carry', cleaner: 'clean', manager: 'manage' };
};

/* ============================ 8. OFFICE =============================== */
INT.office = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#dfe4ea', { roughness: 0.9 });
  buildShell(b, {
    floor: M('#ffffff', { roughness: 0.8, map: tile(TEX.tile('#6f8196', '#5f7288', 4), 7, 5) }),
    wall: M('#e3e8ee', { roughness: 0.9 }), wallOut: M('#7c93b5', { roughness: 0.35, metalness: 0.3 }),
    trim: '#2b3a52', ceil: '#eef1f5', doorColor: '#2b3a52', doorFrame: '#c9ced6', wainscot: '#b7c2d0', wainscotH: 1.0,
    signBg: '#122340', signFg: '#d9ecff', signSub: 'KONTORER · MØDELOKALER · UDLEJNING', signBorder: '#60a5fa', glow: '#9adcff', lightColor: '#f0f6ff', signY: 4.15
  });
  // lobby marble overlay
  b.interior.add(box(W - 0.3, 0.025, 5.5, M('#e9e6de', { roughness: 0.25, metalness: 0.1, map: tile(TEX.marble, 6, 3) }), 0, 0.013, 2.75, false, true));
  // reception desk (center-right)
  placeProp(b, mkCounter(3.2, 1.08, 0.8, '#243356', '#e9edf2'), 2.9, 2.5, 0, 3.2, 0.85);
  placeProp(b, mkCashRegister(), 2.1, 2.5, 0);
  placeProp(b, mkComputer(false), 3.1, 2.55, 0, 0, 0).position.y = 1.08;
  placeProp(b, mkOfficeChair('#243356'), 2.9, 3.3, 0, 0.5, 0.5);
  placeProp(b, mkPlant(1.5, '#2b3a52'), 4.95, 3.45, 0, 0.55, 0.55);
  wallOnBack(b, mkTextPlane('OFFICE', '#122340', '#d9ecff'), 2.0, 2.7);
  // waiting area left
  placeProp(b, mkSofa(2.0, '#3b4a6b'), -5.95, 2.4, 90, 0.95, 2.05);
  placeProp(b, mkArmchair('#5a6b8c'), -4.2, 1.05, 200, 0.9, 0.9);
  placeProp(b, mkArmchair('#5a6b8c'), -4.2, 3.75, 160, 0.9, 0.9);
  placeProp(b, mkRoundTable(0.42, 0.45, '#c9ced6'), -4.3, 2.4, 0, 0.8, 0.8);
  placeProp(b, mkPlant(1.4, '#2b3a52'), -5.6, 0.8, 0, 0.55, 0.55);
  wallOnLeft(b, mkPainting(1.4, 0.9), 2.4, 2.35);
  wallOnLeft(b, mkPainting(1.0, 0.75), 4.6, 2.3);
  // mailboxes on left wall near back
  const mb = new T.Group(); for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) mb.add(box(0.18, 0.16, 0.04, M('#9aa3b2', { metalness: 0.5, roughness: 0.4 }), c * 0.19, r * 0.18, 0)); mb.position.set(-5.92, 1.3, 5.15); mb.rotation.y = Math.PI / 2; b.interior.add(mb);
  // elevator doors (decor) on right wall
  for (const ez of [1.2, 2.5]) {
    const ed = new T.Group(); ed.add(box(0.1, 2.5, 1.3, M('#9aa3b2', { metalness: 0.8, roughness: 0.25 }), 0, 1.25, 0)); ed.add(box(0.12, 2.5, 0.04, M('#2b303a'), 0, 1.25, 0)); ed.add(box(0.14, 0.12, 0.14, M('#ffcf5c', { emissive: '#ffcf5c', ei: 0.6 }), 0, 2.62, 0.82));
    ed.position.set(6.05, 0, ez); b.interior.add(ed);
  }
  const esign = planeMesh(0.8, 0.26, MB('#ffffff', { map: textTexture('ELEVATOR', { w: 256, h: 64, bg: '#1f2937', fg: '#ffcf5c', size: 34 }) }), 6.1, 3.05, 1.85); esign.rotation.y = -Math.PI / 2; b.interior.add(esign);
  // info screen
  const info = planeMesh(1.4, 0.8, MB('#ffffff', { map: textTexture('VELKOMMEN', { w: 512, h: 288, bg: '#0f2440', fg: '#9adcff', size: 58, sub: 'BRYANT PARK OFFICES · ETAGE 1', subColor: '#e2e8f0', border: '#38bdf8' }) }), 3.4, 2.0, 0.45);
  info.rotation.y = Math.PI; b.interior.add(info); b.interior.add(box(1.5, 0.9, 0.08, M('#111827'), 3.4, 2.0, 0.5));
  addCeilLight(b, -4.0, 2.8, 2.2, 0.5, '#f4f8ff'); addCeilLight(b, 0, 2.6, 2.2, 0.5, '#f4f8ff'); addCeilLight(b, 4.0, 2.8, 2.2, 0.5, '#f4f8ff');

  // partition at z=5.6 with wide opening
  roomWall(b, -6.2, 5.6, -2.2, 5.6, H, wallM); roomWall(b, 2.2, 5.6, 6.2, 5.6, H, wallM);
  b.interior.add(box(1.6, 0.4, 0.14, M('#243356'), -1.1, 3.0, 5.6)); b.interior.add(box(1.6, 0.4, 0.14, M('#243356'), 1.1, 3.0, 5.6));
  const kontorSign = planeMesh(2.6, 0.5, MB('#ffffff', { map: textTexture('KONTORER →', { w: 256, h: 50, bg: '#122340', fg: '#d9ecff', size: 32 }) }), -2.0, 3.1, 5.5); kontorSign.rotation.y = Math.PI; b.interior.add(kontorSign);

  // ---- open office (z 5.9..11.4) ----
  const deskPositions = [[-4.6, 7.3, 0], [-1.6, 7.3, 0], [2.3, 7.3, 0], [4.9, 7.3, 0], [-4.6, 9.8, 0], [-1.6, 9.8, 0], [2.3, 9.8, 0], [4.9, 9.8, 0]];
  deskPositions.forEach(([dx, dz], i) => {
    placeProp(b, mkDesk(1.55, 0.75, '#2e323c', '#c9b79a'), dx, dz, 0, 1.55, 0.8);
    placeProp(b, mkComputer(i % 3 === 0), dx, dz - 0.08, 0, 0, 0).position.y = 0.78;
    placeProp(b, mkOfficeChair(['#243356', '#3b4a6b', '#5a3b52'][i % 3]), dx + 0.05, dz - 0.68, 0, 0.5, 0.5);
    placeProp(b, box(0.5, 0.03, 0.36, M(['#f1faee', '#ffe9a8', '#cfe4ff'][i % 3], { roughness: 0.8 }), 0, 0, 0), dx + 0.45, dz + 0.15, 8 * (i % 3), 0, 0).position.y = 0.78;
  });
  placeProp(b, mkPlant(1.2, '#2b3a52'), 0.3, 6.2, 0, 0.5, 0.5);
  placeProp(b, mkPlant(1.25, '#2b3a52'), 0.3, 10.9, 0, 0.5, 0.5);
  wallOnLeft(b, mkWhiteboard(2.2, 1.15, 'SALGSTAL'), 8.6, 2.3);
  wallOnLeft(b, mkPainting(0.9, 0.7), 6.8, 2.3);
  placeProp(b, mkPrinter(), 5.9, 8.55, -90, 0, 0).position.set(5.8, 0.0, 8.55);
  placeProp(b, box(0.55, 0.72, 0.55, M('#6b7280', { roughness: 0.5, metalness: 0.3 }), 0, 0.36, 0), 5.85, 8.55, 0, 0.6, 0.6);
  placeProp(b, mkShelf(1.6, 2.0, 0.45, 4, ['#e63946', '#457b9d', '#e9c46a', '#8ab17d', '#f1faee'], { frame: '#475569', fill: 0.55, itemW: 0.24 }), 5.95, 6.3, -90, 0.48, 1.6);
  placeProp(b, mkFilingCabinet('#6b7280'), 5.9, 10.9, -90, 0.55, 0.5);
  addCeilLight(b, -3.4, 8.5, 2.4, 0.5, '#f4f8ff'); addCeilLight(b, 3.0, 8.5, 2.4, 0.5, '#f4f8ff');

  // ---- meeting room back-left (x -6.2..-1.2, z 11.7..16) ----
  roomWall(b, -6.2, 11.65, -4.4, 11.65, H, wallM); roomWall(b, -3.0, 11.65, -1.0, 11.65, H, wallM);
  roomWall(b, -1.1, 11.65, -1.1, 16, H, wallM);
  staffOnlySign(b, -3.7, 11.55, 180);
  placeProp(b, mkTable(3.0, 1.3, 0.76, '#7a5a3a', '#3b4048'), -3.6, 13.9, 0, 3.0, 1.35);
  for (let i = 0; i < 4; i++) { placeProp(b, mkOfficeChair('#243356'), -4.75 + i * 0.78, 13.05, 180, 0.48, 0.48); placeProp(b, mkOfficeChair('#243356'), -4.75 + i * 0.78, 14.75, 0, 0.48, 0.48); }
  wallOnBack(b, planeMesh(2.2, 1.25, MB('#ffffff', { map: textTexture('Q3 MÅL', { w: 448, h: 256, bg: '#10243e', fg: '#9adcff', size: 44, sub: 'KPI · BUDGET · VÆKSTPLAN', subColor: '#e2e8f0', border: '#38bdf8' }) })), -3.5, 2.35);
  wallOnLeft(b, mkWhiteboard(2.0, 1.1, 'MØDEAGENDA'), 13.9, 2.3);
  for (let i = 0; i < 3; i++) placeProp(b, cyl(0.045, 0.05, 0.24, M('#bfe6ff', { roughness: 0.2, transparent: true, opacity: 0.7 }), 0, 0, 0, 8), -4.3 + i * 0.6, 13.9, 0, 0, 0).position.y = 0.88;
  addCeilLight(b, -3.6, 13.9, 2.0, 0.5, '#f4f8ff');

  // ---- break / kitchen back-right (x 0.4..6.2, z 11.7..16) ----
  roomWall(b, 0.2, 11.65, 1.6, 11.65, H, wallM); roomWall(b, 2.8, 11.65, 6.2, 11.65, H, wallM);
  roomWall(b, 0.3, 11.65, 0.3, 16, H, wallM);
  staffOnlySign(b, 2.2, 11.55, 180);
  placeProp(b, mkCounter(2.6, 0.95, 0.65, '#3b4a6b', '#e2e8f0'), 2.2, 15.55, 0, 2.6, 0.7);
  placeProp(b, mkFridge(0.8, 1.95, 0.7), 4.3, 15.6, 0, 0.85, 0.75);
  placeProp(b, mkCoffeeMachine(), 1.5, 15.55, 0, 0, 0).position.y = 0.96;
  placeProp(b, mkMicrowave(), 2.7, 15.55, 0, 0, 0).position.y = 0.96;
  placeProp(b, mkSofa(1.8, '#5a6b8c'), 5.9, 14.2, -90, 0.95, 1.85);
  placeProp(b, mkTable(1.3, 0.8, 0.74, '#c9b79a', '#3b4048'), 3.1, 13.2, 0, 1.3, 0.85);
  placeProp(b, mkChair('#243356'), 2.4, 13.2, 90, 0.45, 0.45); placeProp(b, mkChair('#243356'), 3.8, 13.2, -90, 0.45, 0.45);
  placeProp(b, mkTrashCan('#475569'), 5.75, 15.6, 0, 0.45, 0.45);
  placeProp(b, mkPlant(1.1, '#2b3a52'), 0.9, 12.2, 0, 0.5, 0.5);
  addCeilLight(b, 3.0, 13.9, 1.8, 0.45, '#fff2d0');

  b.workSpots = {
    counter: [{ x: 2.9, z: 1.55, rot: 180 }],
    clean: [{ x: -3.2, z: 1.6 }, { x: 0.2, z: 3.6 }, { x: -2.0, z: 6.6 }, { x: 2.4, z: 8.6 }, { x: 0.2, z: 10.2 }],
    patrol: [{ x: -2.6, z: 2.2, rot: 0, pause: 'cook' }, { x: 2.8, z: 6.2, rot: 0, pause: 'cook' }, { x: 0.4, z: 10.6, rot: 180, pause: 'cook' }, { x: 3.4, z: 12.6, rot: 0, pause: 'cook' }],
    guard: [{ x: 0.6, z: 4.6, rot: 0 }, { x: -2.0, z: 1.2, rot: 200 }, { x: 2.2, z: 5.0, rot: 0 }],
    manage: [{ x: 4.3, z: 6.4, rot: 180 }, { x: -4.6, z: 6.4, rot: 0 }, { x: -3.4, z: 12.4, rot: 0 }, { x: 2.9, z: 2.2, rot: 0 }],
    type: [{ x: -1.6, z: 8.4, rot: 0 }, { x: 2.3, z: 8.4, rot: 0 }],
    break: { x: 3.1, z: 12.6, rot: 180 },
    customers: [{ x: -4.2, z: 2.4 }, { x: 2.9, z: 1.5 }, { x: -5.6, z: 4.4 }, { x: 4.4, z: 4.4 }, { x: -0.2, z: 4.8 }],
    counterFront: { x: 2.9, z: 1.5, rot: 0 }
  };
  b.roleSpots = { receptionist: 'counter', cleaner: 'clean', facility: 'patrol', guard: 'guard', admin: 'manage' };
};
function mkTextPlane(text, bg, fg) {
  return planeMesh(2.2, 0.6, MB('#ffffff', { map: textTexture(text, { w: 512, h: 140, bg, fg, size: 90, border: 'rgba(255,255,255,0.25)' }) }), 0, 0, 0);
}

/* ============================ 9. CONSTRUCTION ========================= */
INT.construction = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#e6e0d2', { roughness: 0.9 });
  buildShell(b, {
    floor: M('#9a9d9f', { roughness: 0.8, map: tile(TEX.concrete, 5, 5) }),
    wall: M('#e6e0d2', { roughness: 0.9 }), wallOut: M('#ffffff', { map: tile(TEX.brickGrey, 5, 2.4) }),
    trim: '#3a4048', ceil: '#dfe2e4', doorColor: '#f59e0b', doorFrame: '#3a4048', wainscot: '#f59e0b', wainscotH: 1.0,
    signBg: '#1f2937', signFg: '#ffd23f', signSub: 'BYGGERI · ANLÆG · KONSTRUKTION', signBorder: '#fb923c', glow: '#ffb347', lightColor: '#fff0d4'
  });
  // lobby / office overlay floor
  b.interior.add(box(6.0, 0.02, 6.6, M('#ffffff', { roughness: 0.65, map: tile(TEX.tile('#c9c2b2', '#b3ab9a', 4), 4, 4) }), -3.1, 0.012, 3.4, false, true));
  // reception desk
  placeProp(b, mkCounter(2.4, 1.05, 0.75, '#3a4048', '#d9c9a8'), -3.9, 2.5, 0, 2.4, 0.8);
  placeProp(b, mkCashRegister(), -3.3, 2.5, 0);
  placeProp(b, mkComputer(false), -4.3, 2.55, 0, 0, 0).position.y = 1.05;
  placeProp(b, mkOfficeChair('#f59e0b'), -3.9, 3.3, 0, 0.5, 0.5);
  // office desks
  placeProp(b, mkDesk(1.7, 0.8, '#3a4048', '#c9a26b'), -1.9, 5.9, 0, 1.7, 0.85);
  placeProp(b, mkComputer(true), -2.1, 5.85, 0, 0, 0).position.y = 0.79;
  placeProp(b, mkOfficeChair('#374151'), -1.9, 5.05, 180, 0.5, 0.5);
  placeProp(b, mkFilingCabinet('#6b7280'), -0.55, 6.4, 0, 0.55, 0.5);
  placeProp(b, mkPlant(1.2, '#3a4048'), -5.7, 0.8, 0, 0.5, 0.5);
  const bp = planeMesh(2.8, 1.2, MB('#ffffff', { map: textTexture('BYGGEPLAN', { w: 448, h: 192, bg: '#f4f1e8', fg: '#1f3b73', size: 46, sub: 'PROJEKT NR. 14 · FÆRDIG UGE 32', subColor: '#b91c1c', border: '#3b6fd8' }) }), -0.3, 2.35, 6.04); bp.rotation.y = Math.PI; b.interior.add(bp);
  b.interior.add(box(2.9, 1.3, 0.06, M('#8a6a40', { roughness: 0.6 }), -0.3, 2.35, 6.08));
  // whiteboard & posters
  wallOnLeft(b, mkWhiteboard(2.0, 1.1, 'TIDSPLAN'), 4.2, 2.25);
  wallOnLeft(b, mkPoster('SIKKERHED', '#f59e0b', '#1f2937', 0.9, 0.6, 'HUSK HJELEM OG VEST'), 1.6, 2.3);
  placeProp(b, mkTrashCan('#475569'), -5.6, 5.9, 0, 0.45, 0.45);
  addCeilLight(b, -3.4, 2.4, 1.8, 0.45, '#fff6e6'); addCeilLight(b, -3.4, 5.0, 1.8, 0.45, '#fff6e6');

  // vertical partition x=0.6 between office (left) and garage (right); gaps z 1.8..3.2
  roomWall(b, 0.6, -0.1, 0.6, 1.8, H, wallM); roomWall(b, 0.6, 3.2, 0.6, 8.25, H, wallM);
  b.interior.add(box(0.5, 0.45, 1.4, M('#1f2937'), 0.6, 3.15, 2.5));
  b.interior.add(box(6.6, 0.02, 8.2, M('#7f8a94', { roughness: 0.35, metalness: 0.15 }), 3.1, 0.016, 4.1, false, true)); // garage floor

  // ---- garage (right front) ----
  const truck = mkVehicle('suv', '#f59e0b'); truck.scale.setScalar(0.86); truck.position.set(3.9, 0, 3.2); truck.rotation.y = Math.PI / 2; b.interior.add(truck); addLocalCollider(b, 2.4, 5.3, 2.2, 4.2, { tag: 'prop' });
  const fl = mkForklift(); fl.position.set(3.4, 0, 6.7); fl.rotation.y = -1.8; b.interior.add(fl); addLocalCollider(b, 2.5, 4.3, 5.7, 7.6, { tag: 'prop' });
  // workbench + tools along right wall
  placeProp(b, mkTable(2.6, 0.7, 0.9, '#8a8f98', '#3a4048'), 5.75, 6.2, 90, 0.75, 2.6);
  for (let i = 0; i < 4; i++) placeProp(b, box(0.3, 0.16, 0.22, M(['#d92d2d', '#1f2937', '#f59e0b', '#64748b'][i], { roughness: 0.5, metalness: 0.3 }), 0, 0, 0), 5.7, 5.2 + i * 0.55, 10, 0, 0).position.y = 1.0;
  wallOnRight(b, mkPoster('VÆRKSTED', '#374151', '#ffd23f', 0.9, 0.5, 'RENT VÆRKTØJ = GODT HÅNDVÆRK'), 4.8, 2.35);
  // tires & oil drums
  for (let i = 0; i < 4; i++) { const t = cyl(0.32, 0.32, 0.22, M('#15171c', { roughness: 0.9 }), 0, 0, 0, 14); placeProp(b, t, 1.7, 5.4 + 0, 0, 0, 0); t.position.y = 0.11 + i * 0.23; }
  addLocalCollider(b, 1.3, 2.1, 5.0, 5.8, { tag: 'prop' });
  for (let i = 0; i < 2; i++) placeProp(b, cyl(0.28, 0.28, 0.85, M(['#1d4ed8', '#b91c1c'][i], { roughness: 0.5, metalness: 0.3 }), 0, 0, 0, 14), 1.4 + i * 0.6, 7.5, 0, 0.58, 0.58);
  addCeilLight(b, 3.3, 3.0, 2.2, 0.5, '#eef4ff'); addCeilLight(b, 3.3, 6.6, 2.2, 0.5, '#eef4ff');

  // partition z=8.25 across, gaps x -4.6..-3.4 (office to storage) and x 1.5..2.7 (garage to storage)
  roomWall(b, -6.2, 8.25, -4.6, 8.25, H, wallM); roomWall(b, -3.4, 8.25, 1.5, 8.25, H, wallM); roomWall(b, 2.7, 8.25, 6.2, 8.25, H, wallM);
  // ---- material storage (z 8.4..10.95) ----
  for (let i = 0; i < 3; i++) placeProp(b, mkPallet(3), -5.0 + i * 1.3, 8.85, 0, 1.25, 0.95);
  // brick & cement pallets
  for (let i = 0; i < 3; i++) placeProp(b, box(0.9, 0.5 + (i % 2) * 0.25, 0.6, M('#a14a35', { roughness: 0.9 }), 0, 0.25, 0), 2.5 + i * 1.1, 9.0, 0, 0.95, 0.65);
  for (let i = 0; i < 4; i++) placeProp(b, box(0.5, 0.22, 0.36, M('#9aa3ad', { roughness: 0.9 }), 0, 0, 0), -1.6 + (i % 2) * 0.55, 9.1 + Math.floor(i / 2) * 0.42, 0, 0, 0).position.y = 0.11 + Math.floor(i / 2) * 0.23;
  placeProp(b, mkShelf(2.4, 2.6, 0.7, 4, ['#a14a35', '#c19a6b', '#9aa3ad', '#f59e0b', '#64748b'], { frame: '#64748b', fill: 0.85, itemW: 0.34 }), 0.2, 9.9, 180, 2.4, 0.75);
  // steel beams & pipes on left side
  for (let i = 0; i < 3; i++) placeProp(b, box(2.6, 0.14, 0.16, M('#7a8492', { metalness: 0.7, roughness: 0.35 }), 0, 0.07 + i * 0.15, 0), -5.0 + 0, 10.4, 0, 0, 0);
  b.interior.add(box(2.6, 0.5, 0.5, M('#7a8492', { metalness: 0.7, roughness: 0.35 }), -3.1, 0.25, 10.65)); addLocalCollider(b, -4.45, -1.75, 10.35, 10.95, { tag: 'prop' });
  for (let i = 0; i < 4; i++) placeProp(b, cyl(0.09, 0.09, 2.0, M(['#94a3b8', '#64748b', '#f59e0b'][i % 3], { metalness: 0.5, roughness: 0.4 }), 0, 0, 0, 10), 0.6 + i * 0.24, 10.55, 0, 0, 0).rotation.z = Math.PI / 2;
  addLocalCollider(b, -0.5, 1.6, 10.3, 10.95, { tag: 'prop' });

  // wall z=11.05 with gap x 2.2..3.4 leading to staff room (right-back)
  roomWall(b, 1.1, 11.05, 2.2, 11.05, H, wallM); roomWall(b, 3.4, 11.05, 6.2, 11.05, H, wallM);
  staffOnlySign(b, 2.8, 10.95, 180);
  for (let i = 0; i < 4; i++) placeProp(b, mkLocker('#6b7280'), 6.0, 11.6 + i * 0.46, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.4, 0.8, 0.74, '#c9ced6'), 3.6, 12.25, 0, 1.4, 0.85);
  placeProp(b, mkChair('#f59e0b'), 3.0, 11.6, 180, 0.45, 0.45); placeProp(b, mkChair('#f59e0b'), 4.2, 11.6, 180, 0.45, 0.45);
  placeProp(b, mkFridge(0.55, 1.5, 0.55), 1.55, 12.55, 0, 0.6, 0.6);
  placeProp(b, mkMicrowave(), 1.55, 12.55, 0, 0, 0).position.y = 1.52;
  // safety gear shelf on divider (backs)
  placeProp(b, mkShelf(1.0, 1.9, 0.35, 3, ['#ffd23f', '#f97316', '#e5e7eb'], { frame: '#64748b', fill: 0.7 }), 1.2, 11.3, 180, 0, 0);
  addCeilLight(b, -2.6, 9.7, 2.2, 0.5, '#fff2d8'); addCeilLight(b, 2.8, 9.7, 2.2, 0.5, '#fff2d8'); addCeilLight(b, 3.8, 12.1, 1.3, 0.4, '#fff6e6');

  b.workSpots = {
    type: [{ x: -1.9, z: 4.95, rot: 0 }, { x: -2.2, z: 5.1, rot: 0 }],
    lift: [{ x: -2.6, z: 9.9, rot: 0 }, { x: 3.4, z: 8.0, rot: 0 }, { x: 1.2, z: 10.0, rot: 0 }],
    cook: [{ x: 4.85, z: 6.2, rot: 90 }, { x: 2.8, z: 6.0, rot: 180 }],
    patrol: [{ x: 3.2, z: 2.2, rot: 0, pause: 'lift' }, { x: 3.4, z: 8.9, rot: 0, pause: 'lift' }, { x: 5.0, z: 4.2, rot: 0, pause: 'lift' }],
    carry: [{ x: -0.6, z: 9.7, rot: 180 }, { x: 2.4, z: 9.7, rot: 180 }, { x: 3.2, z: 7.6, rot: 0 }, { x: 1.0, z: 7.6, rot: 0 }],
    manage: [{ x: -1.2, z: 2.0, rot: 0 }, { x: 2.0, z: 2.4, rot: 0 }, { x: 2.0, z: 9.6, rot: 0 }, { x: 3.0, z: 12.4, rot: 0 }],
    clean: [{ x: -2.0, z: 1.6 }, { x: -3.5, z: 4.2 }, { x: 2.4, z: 5.0 }, { x: -3.2, z: 9.6 }],
    break: { x: 3.6, z: 11.7, rot: 0 },
    customers: [{ x: -3.9, z: 1.5 }, { x: -1.6, z: 3.0 }, { x: -4.8, z: 4.4 }, { x: 0.0, z: 4.6 }],
    counterFront: { x: -3.9, z: 1.35, rot: 0 }
  };
  b.roleSpots = { worker: 'lift', carpenter: 'cook', electrician: 'cook', operator: 'patrol', trucker: 'carry', project: 'type', sitelead: 'manage', warehouse: 'carry' };
};

/* ============================ 10. FACTORY ============================= */
INT.factory = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#93a3b5', { roughness: 0.8, metalness: 0.15 });
  buildShell(b, {
    floor: M('#5d646d', { roughness: 0.55, metalness: 0.15, map: tile(TEX.concrete, 6, 9) }),
    wall: M('#93a3b5', { roughness: 0.8, metalness: 0.15 }), wallOut: M('#6c7c90', { roughness: 0.6, metalness: 0.25, map: tile(TEX.concrete, 4, 2.5) }),
    trim: '#2b313b', ceil: '#59626e', doorColor: '#f59e0b', doorFrame: '#2b313b', wainscot: '#4a5563', wainscotH: 1.4,
    signBg: '#111827', signFg: '#ffd23f', signSub: 'AUTO WORKS · TRE SKIFT · SINCE 1954', signBorder: '#f59e0b', glow: '#ffb347', lightColor: '#eaf2ff', signY: 4.4
  });
  // yellow safety floor lines
  for (const z of [9.6, 14.5]) b.interior.add(box(11.6, 0.015, 0.14, M('#f5b301', { roughness: 0.7 }), 0, 0.02, z, false, false));
  for (const x of [-5.2, 5.2]) b.interior.add(box(0.14, 0.015, 12.0, M('#f5b301', { roughness: 0.7 }), x, 0.02, 12.0, false, false));

  // ---- production line: conveyor along X at z=12.1 ----
  const conv = new T.Group();
  conv.add(box(10.6, 0.22, 1.7, M('#2b3038', { metalness: 0.5, roughness: 0.45 }), 0, 0.72, 0));
  conv.add(box(10.6, 0.06, 1.5, M('#3d444f', { roughness: 0.6 }), 0, 0.86, 0));
  for (let i = 0; i < 26; i++) conv.add(cyl(0.07, 0.07, 1.45, M('#8f99a8', { metalness: 0.7, roughness: 0.35 }), -5.0 + i * 0.4, 0.9, 0, 8)).rotation.x = Math.PI / 2;
  for (let i = 0; i < 6; i++) conv.add(box(0.14, 0.62, 1.4, M('#1f242c', { metalness: 0.4, roughness: 0.5 }), -4.9 + i * 1.96, 0.31, 0));
  conv.position.set(-0.1, 0, 12.1); b.interior.add(conv);
  addLocalCollider(b, -5.5, 5.3, 11.2, 13.0, { tag: 'prop' });
  b.lineCars = [];
  const carCols = ['#dc2626', '#2563eb', '#e5e7eb', '#f59e0b'];
  for (let i = 0; i < 4; i++) {
    const c = mkVehicle('sedan', carCols[i]); c.scale.setScalar(0.74);
    const wrap = new T.Group(); wrap.add(c); c.rotation.y = Math.PI / 2; c.position.y = -0.02;
    b.interior.add(wrap); b.lineCars.push({ g: wrap, off: i * 2.65 });
  }
  // robotic arms beside the line (back side)
  b.robots = [];
  for (const rx of [-3.4, -0.6, 2.3]) {
    const r = new T.Group();
    r.add(cyl(0.42, 0.5, 0.3, M('#f59e0b', { roughness: 0.5, metalness: 0.2 }), 0, 0.15, 0, 14));
    r.add(cyl(0.26, 0.3, 0.5, M('#2b3038', { roughness: 0.5, metalness: 0.4 }), 0, 0.55, 0, 12));
    const arm1 = new T.Group(); arm1.position.y = 0.85; r.add(arm1);
    arm1.add(box(0.24, 0.24, 1.35, M('#f59e0b', { roughness: 0.5, metalness: 0.2 }), 0, 0, 0.67));
    const joint = new T.Group(); joint.position.set(0, 0, 1.32); arm1.add(joint);
    joint.add(cyl(0.14, 0.14, 0.3, M('#1f242c', { metalness: 0.5, roughness: 0.4 }), 0, 0, 0, 10)).rotation.z = Math.PI / 2;
    const arm2 = new T.Group(); joint.add(arm2);
    arm2.add(box(0.18, 0.18, 1.15, M('#f59e0b', { roughness: 0.5, metalness: 0.2 }), 0, 0, 0.57));
    const tip = sph(0.11, MB('#ffd27a'), 0, 0, 1.16, 10); arm2.add(tip);
    r.position.set(rx, 0, 13.55); r.rotation.y = Math.PI; b.interior.add(r);
    addLocalCollider(b, rx - 0.45, rx + 0.45, 13.15, 13.95, { tag: 'prop' });
    b.robots.push({ arm1, arm2, tip, phase: Math.random() * 6 });
  }
  // back station benches with parts
  for (const sx of [-4.3, 1.2, 4.4]) {
    const st = new T.Group(); st.add(box(1.4, 0.07, 0.7, M('#c3ccd8', { metalness: 0.8, roughness: 0.3 }), 0, 0.9, 0)); for (const dx of [-0.62, 0.62]) st.add(box(0.08, 0.9, 0.6, M('#3d444f', { metalness: 0.4, roughness: 0.5 }), dx, 0.45, 0));
    st.add(box(0.5, 0.25, 0.36, M('#1f2937', { roughness: 0.5, metalness: 0.4 }), -0.32, 1.06, 0)); st.add(cyl(0.22, 0.22, 0.16, M('#111317', { roughness: 0.9 }), 0.35, 1.0, 0, 12));
    st.position.set(sx, 0, 14.95); if (sx < 1.9) { b.interior.add(st); addLocalCollider(b, sx - 0.75, sx + 0.75, 14.55, 15.3, { tag: 'prop' }); }
  }
  // overhead pendant lights
  for (const lx of [-3.6, 0, 3.6]) for (const lz of [3.6, 8.2, 12.2, 17.4]) {
    b.interior.add(box(0.04, H - 6.2, 0.04, M('#2b3038', { metalness: 0.5 }), lx, 6.2 + (H - 6.2) / 2, lz));
    const l = new T.Group(); l.add(box(2.6, 0.18, 0.5, M('#2b3038', { metalness: 0.5, roughness: 0.4 }), 0, 0, 0)); l.add(box(2.4, 0.05, 0.36, MB('#f4f8ff'), 0, -0.11, 0));
    l.position.set(lx, 6.15, lz); b.interior.add(l);
  }
  // roof trusses
  for (let tz = 3.5; tz < 20; tz += 4.1) {
    b.interior.add(box(W, 0.22, 0.22, M('#2b3038', { metalness: 0.5, roughness: 0.45 }), 0, H - 0.55, tz));
    for (const sx of [-3.4, 0, 3.4]) { const d = box(0.14, 1.1, 0.14, M('#2b3038', { metalness: 0.5, roughness: 0.45 }), sx, H - 0.55, tz); d.rotation.z = sx < 0 ? 0.5 : sx > 0 ? -0.5 : 0; b.interior.add(d); }
  }
  // hanging zone signs
  [['MONTERING', -0.2, 10.4], ['LAKERING', -4.4, 16.2], ['KVALITETSKONTROL', 4.0, 16.3]].forEach(([t, x, z]) => {
    const zm = MB('#ffffff', { map: textTexture(t, { w: 256, h: 56, bg: '#f59e0b', fg: '#111827', size: 34, border: '#111827' }) });
    const p = planeMesh(2.4, 0.5, zm, x, 4.6, z + 0.035);
    const p2 = planeMesh(2.4, 0.5, zm, x, 4.6, z - 0.035); p2.rotation.y = Math.PI;
    b.interior.add(p); b.interior.add(p2); b.interior.add(box(2.5, 0.56, 0.05, M('#111827'), x, 4.6, z)); b.interior.add(box(0.03, 1.4, 0.03, M('#2b3038'), x - 1, 5.55, z)); b.interior.add(box(0.03, 1.4, 0.03, M('#2b3038'), x + 1, 5.55, z));
  });

  // ---- office (front-right, glass-walled) ----
  const gM = GLASS(), fM = M('#2b313b', { metalness: 0.5, roughness: 0.4 });
  // walls: glass panels with frame + colliders. x=2.5 (z 0.4..4.6) with door gap z 2.2..3.4; z=4.6 (x 2.5..6.2)
  roomWall(b, 2.5, 0.2, 2.5, 2.2, H, wallM); b.interior.add(box(1.9, 1.5, 0.06, gM, 2.5, 2.3, 1.2, false, false)); addLocalCollider(b, 2.4, 2.6, 0.2, 2.2, { tag: 'wall' });
  roomWall(b, 2.5, 3.4, 2.5, 4.6, H, wallM); b.interior.add(box(1.1, 1.5, 0.06, gM, 2.5, 2.3, 4.0, false, false)); addLocalCollider(b, 2.4, 2.6, 3.4, 4.6, { tag: 'wall' });
  roomWall(b, 2.5, 4.6, 6.2, 4.6, H, wallM); b.interior.add(box(3.5, 1.6, 0.06, gM, 4.35, 2.35, 4.6, false, false)); addLocalCollider(b, 2.5, 6.2, 4.5, 4.7, { tag: 'wall' });
  placeProp(b, mkDesk(1.8, 0.8, '#3a4048', '#c9a26b'), 4.4, 2.0, 0, 1.8, 0.85);
  placeProp(b, mkComputer(true), 4.2, 1.95, 0, 0, 0).position.y = 0.79;
  placeProp(b, mkOfficeChair('#111827'), 4.4, 1.1, 0, 0.5, 0.5);
  placeProp(b, mkChair('#374151'), 3.9, 2.95, 180, 0.45, 0.45); placeProp(b, mkChair('#374151'), 4.9, 2.95, 180, 0.45, 0.45);
  placeProp(b, mkFilingCabinet('#6b7280'), 6.0, 3.2, -90, 0.55, 0.5); placeProp(b, mkFilingCabinet('#6b7280'), 6.0, 3.75, -90, 0.55, 0.5);
  b.interior.add(box(2.6, 1.15, 0.06, M('#101827'), 4.35, 2.85, 4.42));
  { const pm = (planeMesh(2.45, 1.0, MB('#ffffff', { map: textTexture('PRODUKTION', { w: 512, h: 192, bg: '#101c30', fg: '#5eead4', size: 52, sub: 'MÅL: 120 BILER / SKIFT · 98 % KVALITET', subColor: '#ffd23f', border: '#38bdf8' }) }), 4.35, 2.85, 4.38)); pm.rotation.y = Math.PI; b.interior.add(pm); }
  addCeilLight(b, 4.35, 2.4, 1.5, 0.4, '#f4f8ff');
  staffOnlySign(b, 2.5, 2.8, -90);

  // ---- break corner (right, z 5.0..7.6) ----
  for (let i = 0; i < 3; i++) placeProp(b, mkLocker('#475569'), 6.0, 5.2 + i * 0.46, -90, 0.5, 0.46);
  placeProp(b, mkTable(1.2, 0.7, 0.74, '#c9ced6'), 4.3, 6.3, 0, 1.2, 0.75);
  placeProp(b, mkChair('#f59e0b'), 3.6, 6.3, 90, 0.45, 0.45); placeProp(b, mkChair('#f59e0b'), 5.0, 6.3, -90, 0.45, 0.45);
  placeProp(b, mkCoffeeMachine(), 4.7, 6.3, 0, 0, 0).position.y = 0.76;
  placeProp(b, mkFridge(0.75, 1.75, 0.7), 5.9, 7.5, -90, 0.75, 0.78);
  // ---- warehouse racks left wall ----
  const pal = ['#c19a6b', '#b08968', '#d4a373', '#8a8f98', '#f59e0b', '#1f2937'];
  placeProp(b, mkShelf(3.2, 4.2, 0.8, 5, pal, { frame: '#e2711d', fill: 0.85, itemW: 0.38 }), -5.75, 2.6, 90, 0.85, 3.2);
  placeProp(b, mkShelf(3.2, 4.2, 0.8, 5, pal, { frame: '#e2711d', fill: 0.85, itemW: 0.38 }), -5.75, 6.4, 90, 0.85, 3.2);
  placeProp(b, mkForklift(), -4.4, 8.3, 0.9, 1.6, 2.0);
  placeProp(b, mkCrate('#b08a5a', 0.8, 0.55, 0.6, ['#1f2937', '#f59e0b']), -1.8, 1.1, 12, 0.85, 0.65);
  placeProp(b, mkPallet(4), -0.7, 0.95, 0, 1.25, 0.95);
  placeProp(b, mkPallet(3), -2.9, 1.0, 0, 1.25, 0.95);

  // ---- paint area (back-left, x -6.2..-2.4, z 15..20) ----
  roomWall(b, -6.2, 15.1, -4.6, 15.1, H, wallM); roomWall(b, -3.4, 15.1, -2.4, 15.1, H, wallM);
  roomWall(b, -2.4, 15.1, -2.4, 20, H, wallM);
  staffOnlySign(b, -4.0, 15.0, 180);
  for (const [px, pz, col] of [[-4.6, 17.0, '#38bdf8'], [-3.4, 18.6, '#f472b6']]) {
    const booth = new T.Group();
    booth.add(box(1.5, 2.7, 1.5, GLASS(), 0, 1.5, 0));
    const fm = M('#3a414c', { metalness: 0.5, roughness: 0.4 });
    for (const sx of [-0.78, 0.78]) for (const sz of [-0.78, 0.78]) booth.add(box(0.08, 2.8, 0.08, fm, sx, 1.4, sz));
    for (const sy of [0.08, 2.76]) booth.add(box(1.64, 0.08, 1.64, fm, 0, sy, 0));
    booth.add(box(1.3, 0.1, 1.3, MB(col), 0, 2.7, 0));
    booth.add(cyl(0.25, 0.25, 1.2, M('#c3ccd8', { metalness: 0.8, roughness: 0.3 }), 0.1, 0.75, -0.1, 14)); // car part in booth
    booth.position.set(px, 0, pz); b.interior.add(booth); addLocalCollider(b, px - 0.85, px + 0.85, pz - 0.85, pz + 0.85, { tag: 'prop' });
  }
  for (let i = 0; i < 4; i++) placeProp(b, cyl(0.2, 0.2, 0.55, M(['#38bdf8', '#f472b6', '#f59e0b', '#e5e7eb'][i], { roughness: 0.5, metalness: 0.2 }), 0, 0, 0, 14), -5.75, 16.2 + i * 0.46, 0, 0.45, 0.45);
  placeProp(b, mkShelf(1.4, 2.1, 0.5, 3, ['#38bdf8', '#f472b6', '#f59e0b', '#e5e7eb'], { frame: '#64748b', fill: 0.8 }), -5.9, 19.0, 90, 0.55, 1.4);
  // drying rack with painted body
  b.interior.add(box(1.8, 0.1, 0.9, M('#3d444f', { metalness: 0.5, roughness: 0.5 }), -4.2, 0.75, 19.5));
  const pcar = mkVehicle('sedan', '#a855f7'); pcar.scale.setScalar(0.62); pcar.rotation.y = 0; pcar.position.set(-4.2, 0.78, 19.5); b.interior.add(pcar);

  // ---- center-back warehouse ----
  placeProp(b, mkShelf(3.2, 3.8, 0.8, 4, ['#1f2937', '#c19a6b', '#f59e0b', '#8a8f98'], { frame: '#e2711d', fill: 0.85, itemW: 0.4 }), -0.3, 19.5, 180, 3.2, 0.85);
  for (let i = 0; i < 3; i++) { placeProp(b, cyl(0.34, 0.34, 0.22, M('#15171c', { roughness: 0.9 }), 0, 0, 0, 14), -1.9, 17.2, 0, 0, 0).position.y = 0.11 + i * 0.23; }
  addLocalCollider(b, -2.3, -1.5, 16.8, 17.6, { tag: 'prop' });
  placeProp(b, box(0.7, 0.55, 0.6, M('#374151', { metalness: 0.4, roughness: 0.5 }), 0, 0.275, 0), -1.2, 18.6, 12, 0.75, 0.65);
  placeProp(b, box(0.7, 0.55, 0.6, M('#4b5563', { metalness: 0.4, roughness: 0.5 }), 0, 0.275, 0), -0.4, 18.6, -8, 0.75, 0.65);
  placeProp(b, box(0.7, 0.55, 0.6, M('#1f2937', { metalness: 0.4, roughness: 0.5 }), 0, 0.275, 0), -1.2, 18.6, 10, 0, 0).position.y = 0.55 + 0.275;
  placeProp(b, mkPallet(3), 0.8, 16.5, 0, 1.25, 0.95);

  // ---- QC station (back-right, x 1.9..6.2, z 15.1..20) ----
  roomWall(b, 1.9, 15.1, 1.9, 20, H, wallM);
  roomWall(b, 1.9, 15.1, 3.0, 15.1, H, wallM); roomWall(b, 4.3, 15.1, 6.2, 15.1, H, wallM);
  staffOnlySign(b, 3.65, 15.0, 180);
  const qcar = mkVehicle('sedan', '#22c55e'); qcar.scale.setScalar(0.8); qcar.rotation.y = Math.PI / 2; qcar.position.set(4.0, 0.02, 18.0); b.interior.add(qcar);
  addLocalCollider(b, 2.9, 5.2, 16.4, 19.6, { tag: 'prop' });
  for (const sx of [3.0, 5.0]) { const bar = box(0.16, 0.06, 2.6, MB('#f4f8ff'), sx, 3.4, 18.0); b.interior.add(bar); }
  placeProp(b, mkDesk(1.4, 0.65, '#2b313b', '#9aa3b2'), 5.3, 16.0, -90, 1.4, 0.7);
  placeProp(b, mkComputer(true), 5.3, 16.1, -90, 0, 0).position.y = 0.78;
  placeProp(b, mkOfficeChair('#16a34a'), 6.0, 16.0, -90, 0.0, 0.0);
  placeProp(b, mkShelf(1.2, 1.7, 0.45, 3, ['#8a8f98', '#c3ccd8', '#f59e0b'], { frame: '#64748b', fill: 0.6 }), 2.35, 18.8, 90, 0.0, 0.0);
  addCeilLight(b, -4.4, 17.6, 1.8, 0.5, '#e8f6ff'); addCeilLight(b, 4.0, 17.4, 2.0, 0.5, '#f4f8ff');

  b.workSpots = {
    lift: [{ x: -3.5, z: 10.35, rot: 0 }, { x: -0.9, z: 10.35, rot: 0 }, { x: 1.9, z: 10.35, rot: 0 }, { x: 3.9, z: 14.2, rot: 180 }],
    cook: [{ x: 2.4, z: 14.35, rot: 180 }, { x: 4.9, z: 7.0, rot: 0 }, { x: -1.2, z: 16.2, rot: 90 }],
    spark: [{ x: 0.9, z: 13.4, rot: 180 }, { x: -1.9, z: 13.4, rot: 180 }],
    spray: [{ x: -4.6, z: 16.0, rot: 0 }, { x: -3.4, z: 17.6, rot: 0 }],
    type: [{ x: 4.4, z: 1.05, rot: 0 }, { x: 5.9, z: 16.0, rot: -90 }, { x: 1.1, z: 16.9, rot: 0 }],
    carry: [{ x: -4.6, z: 5.8, rot: 90 }, { x: -3.9, z: 11.0, rot: 0 }, { x: -4.6, z: 2.4, rot: 90 }, { x: 4.4, z: 9.0, rot: 0 }],
    patrol: [{ x: 2.4, z: 8.8, rot: 0 }, { x: -2.4, z: 14.0, rot: 0 }, { x: 3.6, z: 4.0, rot: 0 }, { x: 1.0, z: 16.6, rot: 0 }],
    manage: [{ x: 2.2, z: 11.0, rot: 180, pause: 'type' }, { x: -2.4, z: 14.0, rot: 0, pause: 'type' }, { x: 0.2, z: 8.6, rot: 0, pause: 'type' }],
    break: { x: 4.3, z: 5.5, rot: 180 },
    customers: [{ x: 0.5, z: 3.4 }, { x: -3.8, z: 4.4 }, { x: -1.2, z: 8.4 }, { x: 3.2, z: 8.0 }],
    counterFront: { x: 0.4, z: 9.6, rot: 0 }
  };
  b.roleSpots = { worker: 'lift', assembler: 'cook', welder: 'spark', painter: 'spray', qc: 'type', warehouse: 'carry', operator: 'patrol', manager: 'patrol', prodchief: 'type' };
};

/* ============================ 11. TECH ================================ */
INT.tech = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#232c40', { roughness: 0.75 });
  buildShell(b, {
    floor: M('#2a3346', { roughness: 0.3, metalness: 0.2, map: tile(TEX.concrete, 5, 6) }),
    wall: M('#222b3e', { roughness: 0.8 }), wallOut: M('#16324a', { roughness: 0.2, metalness: 0.55 }),
    trim: '#22d3ee', ceil: '#161d2e', doorColor: '#0f2238', doorFrame: '#22d3ee', wainscot: '#1a2233', wainscotH: 0.9,
    signBg: '#07131f', signFg: '#99f6ee', signSub: '‹NOVA› · BUILD THE FUTURE', signBorder: '#22d3ee', glow: '#5eead4', lightColor: '#dff8ff', signY: 4.12
  });
  // glowing floor strips
  const cyanGlow = MB('#22d3ee');
  for (const z of [4.5, 10.7]) b.interior.add(box(10.6, 0.02, 0.06, cyanGlow, 0, 0.022, z, false, false));
  // reception front-left
  placeProp(b, mkCounter(3.0, 1.08, 0.8, '#101a2e', '#dfe9f5'), -3.9, 2.5, 0, 3.0, 0.85);
  b.interior.add(box(2.9, 0.04, 0.05, cyanGlow, -3.9, 0.24, 2.06, false, false));
  placeProp(b, mkComputer(false), -4.4, 2.55, 0, 0, 0).position.y = 1.08;
  placeProp(b, mkOfficeChair('#22d3ee'), -3.9, 3.3, 0, 0.5, 0.5);
  // logo on left wall
  const logo = planeMesh(2.6, 1.1, MB('#ffffff', { map: textTexture('‹NOVA›', { w: 512, h: 200, bg: '#0b1729', fg: '#5eead4', size: 100, sub: 'SOFTWARE · AI · CLOUD', subColor: '#9adcff', border: '#22d3ee' }) }), -6.07, 2.55, 2.3); logo.rotation.y = Math.PI / 2; b.interior.add(logo);
  placeProp(b, mkPlant(1.3, '#0f2238', '#2dd4bf'), -5.5, 0.8, 0, 0.5, 0.5);
  // waiting chairs
  placeProp(b, mkArmchair('#263a5c'), -5.2, 4.1, 150, 0.9, 0.9); placeProp(b, mkArmchair('#263a5c'), -3.4, 4.25, 200, 0.9, 0.9);
  // info screen
  b.interior.add(box(1.5, 0.95, 0.08, M('#0b1220'), 0.0, 2.05, 4.3));
  { const pm = (planeMesh(1.4, 0.85, MB('#ffffff', { map: textTexture('VELKOMMEN', { w: 512, h: 300, bg: '#061524', fg: '#5eead4', size: 58, sub: 'NOVA TECH · ETAGE 1', subColor: '#9adcff', border: '#22d3ee' }) }), 0.0, 2.05, 4.24)); pm.rotation.y = Math.PI; b.interior.add(pm); }
  // break / lounge corner front-right
  placeProp(b, mkSofa(1.9, '#2b3f63'), 5.8, 2.2, -90, 0.95, 1.95);
  placeProp(b, mkRoundTable(0.42, 0.44, '#c9d6e6'), 4.55, 2.3, 0, 0.75, 0.75);
  placeProp(b, mkArmchair('#3b5a86'), 3.4, 1.15, 160, 0.9, 0.9);
  // foosball table
  const foos = new T.Group(); foos.add(box(1.5, 0.16, 0.8, M('#7b2d26', { roughness: 0.6 }), 0, 0.86, 0)); foos.add(box(1.4, 0.08, 0.7, M('#1f8a5c', { roughness: 0.8 }), 0, 0.95, 0));
  for (const sx of [-0.55, 0.55]) for (const sz of [-0.32, 0.32]) foos.add(box(0.08, 0.86, 0.08, M('#3a2a20'), sx, 0.43, sz));
  for (let i = 0; i < 6; i++) { const rod = cyl(0.02, 0.02, 1.0, M('#c3ccd8', { metalness: 0.7, roughness: 0.3 }), -0.55 + i * 0.22, 1.06, 0, 6); rod.rotation.x = Math.PI / 2; foos.add(rod); for (let k = 0; k < 2; k++) foos.add(cyl(0.035, 0.035, 0.08, M(i % 2 ? '#ffd23f' : '#1f2937'), -0.55 + i * 0.22, 1.0, -0.18 + k * 0.36 + (i % 2) * 0.12, 8)); }
  foos.position.set(4.6, 0, 3.75); foos.rotation.y = 0; b.interior.add(foos); addLocalCollider(b, 3.7, 5.5, 3.2, 4.3, { tag: 'prop' });
  placeProp(b, mkFridge(0.75, 1.9, 0.7, { glass: true }), 5.95, 1.1, -90, 0.76, 0.8);
  placeProp(b, mkCounter(1.6, 0.95, 0.5, '#101a2e', '#dfe9f5'), 5.9, 3.3, -90, 0.55, 1.6);
  placeProp(b, mkCoffeeMachine(), 5.9, 3.3, -90, 0, 0).position.y = 0.96;
  placeProp(b, mkTrashCan('#475569'), 3.3, 3.2, 0, 0.45, 0.45);
  addCeilLight(b, -3.9, 2.4, 2.0, 0.4, '#dff8ff'); addCeilLight(b, 0, 2.6, 1.8, 0.4, '#dff8ff'); addCeilLight(b, 4.2, 2.2, 1.8, 0.4, '#e6fbff');

  // ---- open office / dev area (z 4.9..10.5) ----
  const deskRows = [[-4.4, 6.4], [-0.7, 6.4], [3.0, 6.4], [-4.4, 9.2], [-0.7, 9.2], [3.0, 9.2]];
  deskRows.forEach(([dx, dz], r) => {
    placeProp(b, box(3.1, 0.06, 1.0, M('#d9e2ee', { roughness: 0.5 }), 0, 0.76, 0), dx, dz, 0, 3.1, 1.05);
    for (const sx of [-1.45, 1.45]) b.interior.add(box(0.08, 0.76, 0.9, M('#2b3446', { metalness: 0.4, roughness: 0.5 }), dx + sx, 0.38, dz));
    for (let k = 0; k < 2; k++) {
      const stx = dx - 0.78 + k * 1.56, side = (r % 2 === 0) ? (k === 0 ? -1 : 1) : (k === 0 ? 1 : -1);
      placeProp(b, mkComputer(true), stx, dz + side * 0.16, side > 0 ? 0 : 180, 0, 0).position.y = 0.79;
      placeProp(b, mkOfficeChair(k ? '#22d3ee' : '#3b5a86'), stx, dz + side * 0.82, side > 0 ? 0 : 180, 0.5, 0.5);
    }
  });
  addLocalCollider(b, -5.95, -2.85, 5.85, 6.95, { tag: 'prop' }); addLocalCollider(b, -2.25, 0.85, 5.85, 6.95, { tag: 'prop' }); addLocalCollider(b, 1.45, 4.55, 5.85, 6.95, { tag: 'prop' });
  addLocalCollider(b, -5.95, -2.85, 8.65, 9.75, { tag: 'prop' }); addLocalCollider(b, -2.25, 0.85, 8.65, 9.75, { tag: 'prop' }); addLocalCollider(b, 1.45, 4.55, 8.65, 9.75, { tag: 'prop' });
  wallOnLeft(b, mkWhiteboard(2.2, 1.15, 'SPRINT 14'), 8.6, 2.35);
  wallOnRight(b, mkWhiteboard(2.0, 1.1, 'ROADMAP'), 6.4, 2.35);
  placeProp(b, mkPlant(1.3, '#0f2238', '#2dd4bf'), 5.6, 5.2, 0, 0.52, 0.52);
  placeProp(b, mkPlant(1.2, '#0f2238', '#2dd4bf'), -5.6, 10.3, 0, 0.5, 0.5);
  addCeilLight(b, -4.2, 7.8, 2.4, 0.4, '#dff8ff'); addCeilLight(b, 0, 7.8, 2.4, 0.4, '#dff8ff'); addCeilLight(b, 4.0, 7.8, 2.4, 0.4, '#dff8ff');

  // ---- back: corridor + server room (left) + conference room (right) ----
  const floorY = 10.8;
  // wall z=10.8: left part x -6.2..-3.0, right part x -1.2..6.2 (corridor opening x -2.2..-1.2)
  roomWall(b, -6.2, 10.8, -2.2, 10.8, H, wallM); roomWall(b, -1.2, 10.8, 6.2, 10.8, H, wallM);
  // corridor walls: x=-2.2 (gap z 12.3..13.5), x=-1.2 (gap z 12.3..13.5)
  roomWall(b, -2.2, 10.8, -2.2, 12.3, H, wallM); roomWall(b, -2.2, 13.5, -2.2, 15.0, H, wallM);
  roomWall(b, -1.2, 10.8, -1.2, 12.3, H, wallM); roomWall(b, -1.2, 13.5, -1.2, 15.0, H, wallM);
  // glass strips above partitions (decor)
  b.interior.add(box(2.4, 0.06, 0.05, cyanGlow, -4.1, 3.3, 10.68, false, false));
  // server room (x -6.2..-2.2, z 10.8..15)
  for (let i = 0; i < 5; i++) {
    const rx = -5.6 + i * 0.0, rz = 11.4 + i * 0.68;
    const rack = new T.Group();
    rack.add(box(0.9, 2.15, 0.62, M('#0c1322', { roughness: 0.4, metalness: 0.4 }), 0, 1.08, 0));
    for (let k = 0; k < 7; k++) { rack.add(box(0.76, 0.03, 0.02, M('#1e293b'), 0, 0.25 + k * 0.25, 0.32)); rack.add(box(0.05, 0.03, 0.025, MB(['#22d3ee', '#4ade80', '#f59e0b', '#22d3ee'][(i + k) % 4]), -0.3 + ((i * 7 + k * 13) % 5) * 0.1, 0.27 + k * 0.25, 0.34)); }
    rack.position.set(-5.65, 0, 11.3 + i * 0.66); rack.rotation.y = Math.PI / 2; b.interior.add(rack);
  }
  addLocalCollider(b, -6.2, -5.0, 10.9, 14.7, { tag: 'prop' });
  for (let i = 0; i < 2; i++) { const ac = new T.Group(); ac.add(box(0.9, 1.9, 0.5, M('#334155', { roughness: 0.5, metalness: 0.4 }), 0, 0.95, 0)); ac.add(box(0.6, 0.5, 0.04, MB('#9adcff'), 0, 1.4, 0.27)); ac.position.set(-3.0 + i * 0, 0, 14.6); ac.position.x = -3.0 + i * 0.0; b.interior.add(ac); break; }
  addLocalCollider(b, -3.45, -2.55, 14.2, 15.0, { tag: 'prop' });
  const ssign = planeMesh(1.4, 0.38, MB('#ffffff', { map: textTexture('SERVER RUM', { w: 256, h: 64, bg: '#0b1220', fg: '#5eead4', size: 34, border: '#22d3ee' }) }), -3.7, 3.2, 12.9); ssign.rotation.y = Math.PI / 2; b.interior.add(ssign);
  addCeilLight(b, -4.0, 12.9, 1.4, 0.35, '#bff3ff');
  // conference room (x -1.2..6.2, z 10.8..15)
  placeProp(b, mkTable(3.4, 1.4, 0.76, '#dfe9f5', '#1f2937'), 2.4, 13.0, 0, 3.4, 1.45);
  for (let i = 0; i < 4; i++) { placeProp(b, mkOfficeChair('#22d3ee'), 1.1 + i * 0.86, 12.1, 180, 0.48, 0.48); placeProp(b, mkOfficeChair('#3b5a86'), 1.1 + i * 0.86, 13.9, 0, 0.48, 0.48); }
  b.interior.add(box(2.6, 1.35, 0.08, M('#060b14'), 2.4, 2.5, 14.85));
  { const pm = (planeMesh(2.45, 1.2, MB('#ffffff', { map: textTexture('Q4 · RELEASE', { w: 448, h: 224, bg: '#07131f', fg: '#5eead4', size: 46, sub: 'NOVA CLOUD 2.0 · ON TRACK', subColor: '#9adcff', border: '#22d3ee' }) }), 2.4, 2.5, 14.79)); pm.rotation.y = Math.PI; b.interior.add(pm); }
  b.interior.add(box(0.36, 0.12, 0.12, M('#111827'), 2.4, 3.28, 14.7));
  wallOnRight(b, mkWhiteboard(2.0, 1.05, 'IDEER'), 12.9, 2.2);
  for (let i = 0; i < 3; i++) placeProp(b, cyl(0.045, 0.05, 0.24, M('#bfe6ff', { roughness: 0.2, transparent: true, opacity: 0.7 }), 0, 0, 0, 8), 1.4 + i * 0.55, 13.0, 0, 0, 0).position.y = 0.88;
  addCeilLight(b, 2.4, 12.9, 2.2, 0.4, '#dff8ff');
  staffOnlySign(b, -0.9, 12.9, 0);

  b.workSpots = {
    counter: [{ x: -3.9, z: 1.55, rot: 180 }],
    type: [{ x: -4.4, z: 7.3, rot: 180 }, { x: -0.7, z: 7.3, rot: 180 }, { x: 3.0, z: 7.3, rot: 180 }, { x: -4.4, z: 10.1, rot: 0 }, { x: -0.7, z: 10.1, rot: 0 }, { x: 3.0, z: 10.1, rot: 0 }, { x: 2.4, z: 11.2, rot: 0 }, { x: -4.0, z: 13.0, rot: 0 }],
    manage: [{ x: 2.4, z: 11.6, rot: 0 }, { x: -0.4, z: 5.2, rot: 0 }, { x: 3.6, z: 10.3, rot: 0 }, { x: 4.4, z: 2.6, rot: 180 }],
    clean: [{ x: -2.4, z: 2.4 }, { x: 0.2, z: 5.2 }, { x: -2.4, z: 9.9 }, { x: 1.6, z: 8.0 }, { x: 3.6, z: 3.0 }],
    patrol: [{ x: -3.6, z: 13.0, rot: 90, pause: 'spark' }, { x: -4.4, z: 9.2, rot: 0, pause: 'type' }, { x: 0.0, z: 5.8, rot: 0, pause: 'type' }],
    break: { x: 3.5, z: 1.3, rot: 0 },
    customers: [{ x: -3.9, z: 1.6 }, { x: -4.6, z: 3.6 }, { x: 0.2, z: 3.4 }, { x: 4.3, z: 2.6 }],
    counterFront: { x: -3.9, z: 1.5, rot: 0 }
  };
  b.roleSpots = { dev: 'type', programmer: 'type', itsupport: 'type', designer: 'type', project: 'manage', sales: 'type', receptionist: 'counter', cleaner: 'clean', hr: 'type', ceo: 'manage' };
};

/* ============================ 12. BANK ================================ */
INT.bank = function (b) {
  const W = b.W, D = b.D, H = b.H;
  const wallM = M('#e8e1d2', { roughness: 0.85 });
  const marbleFloor = M('#ffffff', { roughness: 0.16, metalness: 0.15, map: tile(TEX.marble, 7, 7) });
  buildShell(b, {
    floor: marbleFloor,
    wall: M('#e8e1d2', { roughness: 0.85 }), wallOut: M('#d8d1c2', { roughness: 0.7 }),
    trim: '#3a3222', ceil: '#f0ebdf', doorColor: '#3a2a12', doorFrame: '#d9b45c', wainscot: '#c9bfa8', wainscotH: 1.25,
    signBg: '#0f1f16', signFg: '#ffe6a8', signSub: 'WALL STREET · TRUST · SIDEN 1892', signBorder: '#ffcf5c', glow: '#ffe2a0', lightColor: '#fff2d6', signY: 4.35
  });
  // pilasters & gold trims on walls
  for (const px of [-4.8, -2.4, 0, 2.4, 4.8]) {
    b.interior.add(box(0.36, H, 0.14, M('#dcd4c2', { roughness: 0.75 }), px, H / 2, D - 0.09));
  }
  b.interior.add(box(W - 0.4, 0.12, 0.08, M('#d9b45c', { metalness: 0.7, roughness: 0.3 }), 0, 3.9, D - 0.06));
  // hanging gold chandeliers
  for (const cz of [2.6, 6.2]) for (const cx of [-3.2, 3.2]) {
    b.interior.add(cyl(0.04, 0.04, 1.4, M('#d9b45c', { metalness: 0.8, roughness: 0.3 }), cx, H - 0.7, cz, 8));
    const ch = new T.Group(); ch.add(cyl(0.55, 0.4, 0.22, M('#e8c56a', { metalness: 0.85, roughness: 0.25, emissive: '#ffcf5c', ei: 0.25 }), 0, 0, 0, 18)); ch.add(sph(0.3, MB('#fff2c4'), 0, -0.12, 0, 14));
    for (let i = 0; i < 6; i++) ch.add(sph(0.07, MB('#ffe9a8'), Math.cos(i * 1.047) * 0.46, 0.14, Math.sin(i * 1.047) * 0.46, 8));
    ch.position.set(cx, H - 1.7, cz); b.interior.add(ch);
  }
  addCeilLight(b, 0, 1.6, 2.4, 0.45, '#fff2d6'); addCeilLight(b, 0, 8.0, 2.4, 0.45, '#fff2d6'); addCeilLight(b, -4.0, 8.0, 1.6, 0.4, '#fff2d6'); addCeilLight(b, 4.0, 8.0, 1.6, 0.4, '#fff2d6');
  addCeilLight(b, -4.0, 14.0, 1.8, 0.4, '#fff6e6'); addCeilLight(b, 4.0, 14.0, 1.8, 0.4, '#fff6e6'); addCeilLight(b, 0, 12.6, 1.4, 0.4, '#fff6e6');

  // ---- lobby z 0..6.2 ----
  // logo on wall: big gold emblem above teller area
  const emblem = planeMesh(3.6, 1.0, MB('#ffffff', { map: textTexture('BANK', { w: 512, h: 140, bg: '#0f1f16', fg: '#ffe6a8', size: 96, icon: '🏦', border: '#ffcf5c' }) }), 0, 5.6, 9.44);
  emblem.rotation.y = Math.PI; b.interior.add(emblem); b.interior.add(box(3.75, 1.1, 0.08, M('#0b1711'), 0, 5.6, 9.48));
  // info desk (right-center)
  placeProp(b, mkCounter(2.2, 1.1, 0.75, '#3a2a18', '#efe6d2'), 3.9, 2.6, 0, 2.2, 0.8);
  b.interior.add(box(2.1, 0.05, 0.04, MB('#ffe2a0'), 3.9, 0.2, 2.2, false, false));
  placeProp(b, mkComputer(false), 3.6, 2.65, 0, 0, 0).position.y = 1.1;
  placeProp(b, mkOfficeChair('#3a2a18'), 3.9, 3.45, 0, 0.5, 0.5);
  // lobby seating (left)
  placeProp(b, mkSofa(2.1, '#3b4a6b'), -5.95, 2.4, 90, 0.95, 2.15);
  placeProp(b, mkArmchair('#4a3b5c'), -4.2, 1.1, 200, 0.9, 0.9); placeProp(b, mkArmchair('#4a3b5c'), -4.2, 3.75, 160, 0.9, 0.9);
  placeProp(b, mkRoundTable(0.45, 0.45, '#d9cfbf'), -4.3, 2.4, 0, 0.8, 0.8);
  placeProp(b, mkPlant(1.6, '#3a2a18'), -5.6, 0.75, 0, 0.6, 0.6);
  placeProp(b, mkPlant(1.6, '#3a2a18'), 5.6, 0.75, 0, 0.6, 0.6);
  placeProp(b, mkPlant(1.5, '#3a2a18'), 5.6, 5.7, 0, 0.6, 0.6);
  placeProp(b, mkPlant(1.5, '#3a2a18'), -5.6, 6.0, 0, 0.6, 0.6);
  // queue stanchions
  for (let i = 0; i < 3; i++) for (const sx of [-1.9, -0.3]) {
    const px = sx, pz = 1.6 + i * 1.1;
    b.interior.add(cyl(0.18, 0.2, 0.04, M('#d9b45c', { metalness: 0.85, roughness: 0.25 }), px, 0.03, pz, 14));
    b.interior.add(cyl(0.035, 0.035, 0.95, M('#d9b45c', { metalness: 0.85, roughness: 0.25 }), px, 0.5, pz, 10));
    b.interior.add(sph(0.06, M('#d9b45c', { metalness: 0.85, roughness: 0.25 }), px, 1.0, pz, 10));
    if (i < 2) b.interior.add(box(0.025, 0.05, 1.0, M('#8a1c2e', { roughness: 0.8 }), px, 0.9, pz + 0.55, false, false));
  }
  // ATMs right wall front
  for (const az of [1.1, 2.0]) {
    const atm = new T.Group(); atm.add(box(0.7, 1.75, 0.65, M('#334155', { metalness: 0.4, roughness: 0.45 }), 0, 0.88, 0));
    atm.add(box(0.5, 0.34, 0.03, MB('#0f2a4a'), 0, 1.32, 0.33)); atm.add(box(0.5, 0.2, 0.04, M('#1f2937'), 0, 1.0, 0.34)); atm.add(box(0.62, 0.1, 0.03, MB('#ffcf5c'), 0, 1.66, 0.33));
    atm.position.set(6.05 - 0.65, 0, az); atm.rotation.y = -Math.PI / 2; b.interior.add(atm);
    const flag = planeMesh(0.6, 0.18, MB('#ffffff', { map: textTexture('ATM', { w: 128, h: 40, bg: '#ffcf5c', fg: '#0f1f16', size: 30 }) }), 6.06, 1.95, az); flag.rotation.y = -Math.PI / 2; b.interior.add(flag);
  }
  addLocalCollider(b, 5.2, 6.2, 0.5, 2.6, { tag: 'prop' });
  wallOnLeft(b, mkPainting(1.5, 1.05), 4.6, 2.6); wallOnLeft(b, mkPainting(1.1, 0.85), 1.0, 2.6);

  // ---- teller counters (z 6.8..9.2) ----
  placeProp(b, mkCounter(8.6, 1.12, 0.82, '#3a2a18', '#efe6d2'), 0, 6.9, 0, 8.6, 0.88);
  b.interior.add(box(8.4, 0.06, 0.04, MB('#ffe2a0'), 0, 0.2, 6.46, false, false));
  for (let i = 0; i < 4; i++) {
    const tx = -3.25 + i * 2.15;
    b.interior.add(box(0.08, 1.25, 0.85, GLASS(), tx - 1.04, 1.75, 6.9, false, false)); // dividers between stations
    placeProp(b, mkComputer(false), tx, 7.0, 180, 0, 0).position.y = 1.13;
    placeProp(b, mkCashRegister(), tx + 0.62, 6.9, 0);
    placeProp(b, box(0.16, 0.26, 0.12, M('#111827'), 0, 0, 0), tx - 0.62, 6.9, 0, 0, 0).position.y = 1.26; // phone small
    // customer stool
    placeProp(b, mkChair('#4a2f2a'), tx, 6.0, 0, 0, 0);
    // teller chair behind
    placeProp(b, mkOfficeChair('#1f2937'), tx, 7.6, 180, 0, 0);
  }
  // back cabinets behind tellers (z 8.9) with drawers/safes
  placeProp(b, mkCounter(8.6, 0.95, 0.55, '#4a3b2a', '#cfc6b2'), 0, 9.05, 0, 8.6, 0.6);
  for (let i = 0; i < 4; i++) placeProp(b, mkCashRegister(), -3.25 + i * 2.15 + 0.2, 9.05, 0, 0, 0).position.y = 0.95;
  // side openings to behind-counter area: at x=±4.8..6.2 corridor
  roomWall(b, 4.75, 7.5, 4.75, 9.2, H, wallM);
  b.interior.add(box(1.4, 0.6, 0.1, M('#0f1f16'), 0, 3.05, 6.9));
  b.interior.add(box(1.44, 0.56, 0.05, MB('#ffcf5c'), 0, 3.05, 6.96, false, false));
  wallOnRight(b, mkPoster('ÅBNINGSTIDER', '#0f1f16', '#ffe6a8', 0.95, 0.65, 'MAN–FRE 08–20 · LØR 09–17'), 5.6, 2.5);

  // ---- back offices z 9.55..16 ----
  // wall z=9.55 with wide center opening x -2.0..2.0
  roomWall(b, -6.2, 9.55, -4.3, 9.55, H, wallM); roomWall(b, -3.2, 9.55, -2.0, 9.55, H, wallM);
  roomWall(b, 2.0, 9.55, 2.6, 9.55, H, wallM); roomWall(b, 3.6, 9.55, 6.2, 9.55, H, wallM);
  // divider between consultation rooms x=-4.25 (z 9.55..12.6)
  roomWall(b, -4.25, 9.55, -4.25, 12.55, H, wallM);
  b.interior.add(box(1.05, 1.9, 0.05, GLASS(), -3.55, 2.35, 9.55, false, false)); // glass beside doors
  // consultation rooms (x -6.2..-4.25 and -4.25..-2.0), depth to z 12.55
  roomWall(b, -6.2, 12.65, -2.0, 12.65, H, wallM);
  for (const [rx, rz] of [[-5.2, 11.3], [-3.1, 11.3]]) {
    placeProp(b, mkDesk(1.35, 0.72, '#3a2a18', '#d9cfbf'), rx, rz, 0, 1.35, 0.78);
    placeProp(b, mkComputer(false), rx + 0.1, rz + 0.1, 180, 0, 0).position.y = 0.78;
    placeProp(b, mkOfficeChair('#3a2a18'), rx, rz + 0.8, 180, 0.5, 0.5);
    placeProp(b, mkChair('#5b4636'), rx, rz - 0.78, 0, 0.45, 0.45);
    placeProp(b, box(0.34, 0.04, 0.26, M(['#b91c1c', '#1d4ed8'][rx < -4 ? 0 : 1], { roughness: 0.7 }), 0, 0, 0), rx - 0.38, rz + 0.15, 15, 0, 0).position.y = 0.79;
    placeProp(b, mkFilingCabinet('#6b5b45'), rx - (rx < -4.5 ? -0 : 0) + (rx < -4.5 ? 0.9 : 0.9), rz + 0.6, 0, 0.0, 0.0);
  }
  staffOnlySign(b, -5.15, 9.46, 180); staffOnlySign(b, -3.1, 9.46, 180);
  addCeilLight(b, -5.2, 11.0, 1.2, 0.36, '#fff6e6'); addCeilLight(b, -3.1, 11.0, 1.2, 0.36, '#fff6e6');

  // director / finance office right (x 2.0..6.2, z 9.55..12.55)
  roomWall(b, 2.0, 9.55, 2.0, 12.65, H, wallM); roomWall(b, 2.0, 12.65, 6.2, 12.65, H, wallM);
  b.interior.add(box(1.3, 1.9, 0.05, GLASS(), 4.9, 2.35, 9.55, false, false));
  placeProp(b, mkDesk(1.6, 0.78, '#3a2a18', '#d9cfbf'), 3.25, 11.2, 0, 1.6, 0.85);
  placeProp(b, mkComputer(true), 3.1, 11.25, 180, 0, 0).position.y = 0.78;
  placeProp(b, mkOfficeChair('#2b1c12'), 3.25, 12.0, 180, 0.5, 0.5);
  placeProp(b, mkChair('#5b4636'), 3.25, 10.25, 0, 0.45, 0.45);
  placeProp(b, mkDesk(1.5, 0.75, '#3a2a18', '#d9cfbf'), 5.25, 10.75, 0, 0, 0).rotation.y = 0;
  placeProp(b, mkDesk(1.3, 0.72, '#3a2a18', '#d9cfbf'), 5.2, 11.9, 90, 1.3, 0.78);
  placeProp(b, mkComputer(false), 5.25, 11.9, 90, 0, 0).position.y = 0.78;
  placeProp(b, mkOfficeChair('#1f2937'), 5.95, 11.9, -90, 0.5, 0.5);
  placeProp(b, mkFilingCabinet('#6b5b45'), 4.5, 12.4, 180, 0.55, 0.5);
  wallOnRight(b, mkPainting(1.3, 0.95), 11.0, 2.5);
  addCeilLight(b, 4.1, 11.0, 1.6, 0.4, '#fff6e6');

  // ---- back zone z 12.75..16: vault & security (left), staff room (right) ----
  roomWall(b, -6.2, 12.78, -4.3, 12.78, H, wallM); roomWall(b, -3.2, 12.78, -2.0, 12.78, H, wallM);
  roomWall(b, -2.0, 12.78, -2.0, 16, H, wallM);
  // vault/security room x -6.2..-2.0, z 12.78..16
  // safe deposit boxes wall
  for (let r = 0; r < 4; r++) for (let c = 0; c < 6; c++) b.interior.add(box(0.24, 0.2, 0.04, M('#c9a45c', { metalness: 0.75, roughness: 0.3 }), -5.7 + c * 0.27, 1.3 + r * 0.23, 15.86));
  b.interior.add(box(1.8, 1.15, 0.08, M('#3a2a18'), -4.95, 1.72, 15.9));
  // vault door
  const vault = new T.Group(); vault.add(cyl(1.05, 1.05, 0.22, M('#8f99a8', { metalness: 0.85, roughness: 0.3 }), 0, 0, 0, 24)); vault.add(cyl(0.3, 0.3, 0.3, M('#d9b45c', { metalness: 0.85, roughness: 0.25 }), 0, 0, 0.16, 16));
  for (let i = 0; i < 3; i++) { const sp = box(0.1, 1.4, 0.1, M('#c3ccd8', { metalness: 0.85, roughness: 0.3 }), 0, 0, 0.24); sp.rotation.z = i * 1.047; vault.add(sp); }
  vault.rotation.x = Math.PI / 2; vault.position.set(-3.0, 1.95, 15.75); b.interior.add(vault);
  const vsign = planeMesh(1.3, 0.34, MB('#ffffff', { map: textTexture('HVÆLVING', { w: 256, h: 64, bg: '#0f1f16', fg: '#ffcf5c', size: 36 }) }), -3.0, 3.35, 15.84); vsign.rotation.y = Math.PI; b.interior.add(vsign);
  // security monitors desk
  placeProp(b, mkDesk(1.7, 0.7, '#2b303a', '#6b7280'), -3.5, 13.7, 0, 1.7, 0.75);
  for (let i = 0; i < 3; i++) { b.interior.add(box(0.5, 0.32, 0.04, M('#111827'), -4.05 + i * 0.55, 1.22, 13.75)); b.interior.add(box(0.44, 0.27, 0.02, MB(['#1d4ed8', '#0f766e', '#334155'][i]), -4.05 + i * 0.55, 1.22, 13.72)); }
  placeProp(b, mkOfficeChair('#111827'), -3.5, 13.05, 0, 0.5, 0.5);
  addCeilLight(b, -4.1, 14.4, 1.6, 0.4, '#e8f0ff');

  // staff / break room back-right (x 2.0..6.2, z 12.9..16): wall z=12.85 segments with gap x 2.7..3.9
  roomWall(b, 2.0, 12.85, 2.7, 12.85, H, wallM); roomWall(b, 3.9, 12.85, 6.2, 12.85, H, wallM);
  staffOnlySign(b, 3.3, 12.75, 180);
  for (let i = 0; i < 4; i++) placeProp(b, mkLocker('#5b4a36'), 6.0, 13.3 + i * 0.46, -90, 0.5, 0.46);
  placeProp(b, mkCounter(2.0, 0.95, 0.6, '#3a2a18', '#d9cfbf'), 4.0, 15.55, 0, 2.0, 0.65);
  placeProp(b, mkCoffeeMachine(), 3.35, 15.55, 0, 0, 0).position.y = 0.96;
  placeProp(b, mkMicrowave(), 4.35, 15.55, 0, 0, 0).position.y = 0.96;
  placeProp(b, mkFridge(0.7, 1.7, 0.65), 2.5, 15.4, 0, 0.75, 0.7);
  placeProp(b, mkTable(1.3, 0.75, 0.74, '#c9b79a', '#3a2a18'), 4.4, 13.9, 0, 1.3, 0.8);
  placeProp(b, mkChair('#3a2a18'), 3.6, 13.9, 90, 0.45, 0.45); placeProp(b, mkChair('#3a2a18'), 5.2, 13.9, -90, 0.45, 0.45);
  addCeilLight(b, 4.2, 14.3, 1.5, 0.4, '#fff2d0');

  b.workSpots = {
    counter: [{ x: -3.25, z: 7.68, rot: 180 }, { x: -1.1, z: 7.68, rot: 180 }, { x: 1.05, z: 7.68, rot: 180 }, { x: 3.2, z: 7.68, rot: 180 }],
    serve: [{ x: -5.2, z: 10.2, rot: 0 }, { x: -3.1, z: 10.2, rot: 0 }, { x: 2.4, z: 2.6, rot: 0 }, { x: 0.4, z: 3.6, rot: 0 }],
    patrol: [{ x: 3.4, z: 2.2, rot: 0 }, { x: 0.2, z: 5.2, rot: 0 }, { x: -2.6, z: 4.4, rot: 0 }, { x: -3.2, z: 13.0, rot: 0 }],
    type: [{ x: 3.25, z: 12.0, rot: 180 }, { x: 5.95, z: 11.9, rot: -90 }, { x: -3.5, z: 13.05, rot: 0 }],
    guard: [{ x: 2.4, z: 4.6, rot: 0 }, { x: -2.2, z: 1.4, rot: 200 }, { x: 0.2, z: 5.6, rot: 0 }, { x: -0.2, z: 11.6, rot: 0 }],
    manage: [{ x: 2.6, z: 10.2, rot: 0 }, { x: 4.6, z: 6.0, rot: 0 }, { x: 0.2, z: 8.2, rot: 0 }, { x: -0.4, z: 14.0, rot: 0 }],
    clean: [{ x: -4.6, z: 4.8 }, { x: 2.4, z: 5.2 }, { x: 0.0, z: 11.4 }, { x: 4.2, z: 8.2 }, { x: -4.0, z: 13.8 }],
    break: { x: 4.4, z: 13.2, rot: 0 },
    customers: [{ x: -1.1, z: 2.6 }, { x: -1.1, z: 4.0 }, { x: -5.2, z: 10.1 }, { x: -3.1, z: 10.1 }, { x: 3.0, z: 2.0 }, { x: -4.8, z: 2.4 }],
    counterFront: { x: 0.0, z: 5.7, rot: 0 }
  };
  b.roleSpots = { advisor: 'serve', teller: 'counter', support: 'serve', finance: 'type', auditor: 'type', it: 'type', guard: 'guard', cleaner: 'clean', head: 'manage', director: 'manage' };
};

/* ============================ LEMONADE STAND ========================== */
function buildLemonadeStand() {
  const SX = -49, groundY = 0.12;
  const g = new T.Group(); g.position.set(SX, groundY, 0); scene.add(g);
  const wood = M('#a8642a', { roughness: 0.75 }), woodD = M('#7c4618', { roughness: 0.75 }), yellow = M('#ffd23f', { roughness: 0.6 }), cream = M('#fff3d6', { roughness: 0.7 }), white = M('#f4f6f8', { roughness: 0.5 }), steel = M('#c3ccd8', { metalness: 0.8, roughness: 0.3 });
  // ---- counter ----
  const body = box(2.7, 0.94, 0.82, wood, 0, 0.47, 10.76, true, true); g.add(body);
  // slat lines
  for (let i = 0; i < 4; i++) g.add(box(2.7, 0.025, 0.02, woodD, 0, 0.2 + i * 0.2, 10.34, false, false));
  g.add(box(2.8, 0.07, 0.92, M('#e8c890', { roughness: 0.6 }), 0, 0.975, 10.76, true, true));
  // front sign
  const frontTex = canvasTexture(768, 192, (x, w, h) => { x.fillStyle = '#ffd23f'; x.fillRect(0, 0, w, h); x.fillStyle = '#b5651d'; x.fillRect(0, 0, w, 10); x.fillRect(0, h - 10, w, 10); x.fillStyle = '#3a2600'; x.font = '900 96px system-ui, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('🍋 LEMONADE 🍋', w / 2, h / 2 + 4); });
  const front = planeMesh(2.3, 0.58, MB('#ffffff', { map: frontTex }), 0, 0.56, 10.335); front.rotation.y = Math.PI; g.add(front);
  addCollider(SX - 1.42, SX + 1.42, 10.33, 11.2, { tag: 'stand' });

  // ---- canopy on 4 posts ----
  for (const px of [-1.38, 1.38]) for (const pz of [10.4, 11.14]) g.add(cyl(0.035, 0.035, 1.5, white, px, 1.75, pz, 8));
  const roofTex = canvasTexture(512, 128, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#ffd23f'; x.fillRect(i * w / 16, 0, w / 16 + 1, h); } x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, h - 16, w, 16); });
  const roof = new T.Mesh(new T.BoxGeometry(3.05, 0.06, 1.5), [M('#fff6e0'), M('#fff6e0'), MB('#ffffff', { map: roofTex }), M('#fff1cc'), M('#ffd23f'), M('#ffd23f')]);
  roof.position.set(0, 2.52, 10.77); roof.castShadow = true; g.add(roof);
  // scalloped valance along front & sides
  for (let i = 0; i < 16; i++) { const v = box(3.05 / 16 - 0.01, 0.24, 0.03, M(i % 2 ? '#ffffff' : '#ffd23f', { roughness: 0.7 }), -1.525 + (i + 0.5) * 3.05 / 16, 2.4, 10.02, false, false); g.add(v); const tip = cyl(3.05 / 32, 3.05 / 32, 0.03, M(i % 2 ? '#ffffff' : '#ffd23f'), -1.525 + (i + 0.5) * 3.05 / 16, 2.28, 10.02, 10, false); tip.rotation.x = Math.PI / 2; g.add(tip); }
  // top banner sign
  const topSign = planeMesh(2.5, 0.44, MB('#ffffff', { map: textTexture('LEMONADE', { w: 640, h: 110, bg: '#ffd23f', fg: '#3a2600', size: 86, icon: '🍋', border: '#b5651d' }) }), 0, 2.64, 10.3);
  topSign.rotation.y = Math.PI; g.add(topSign); g.add(box(2.56, 0.5, 0.06, woodD, 0, 2.64, 10.34));

  // ---- big yellow & white parasol at the side of the stand (shades the queue side) ----
  const PX = 2.62, PZ = 11.15;
  const pole = cyl(0.045, 0.055, 3.3, M('#e8e8e8', { metalness: 0.5, roughness: 0.4 }), PX, 1.65, PZ, 10); g.add(pole);
  addCollider(SX + PX - 0.14, SX + PX + 0.14, PZ - 0.14, PZ + 0.14, { tag: 'stand', small: true });
  g.add(cyl(0.3, 0.34, 0.1, M('#6b7280', { roughness: 0.6 }), PX, 0.05, PZ, 14));
  const umbTex = canvasTexture(512, 64, (x, w, h) => { for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? '#ffffff' : '#ffd23f'; x.fillRect(i * w / 16, 0, w / 16 + 1, h); } });
  const umb = new T.Mesh(new T.ConeGeometry(1.6, 0.6, 24, 1, true), MB('#ffffff', { map: umbTex, side: T.DoubleSide }));
  umb.position.set(PX, 3.08, PZ); umb.castShadow = true; g.add(umb);
  const finial = sph(0.07, yellow, PX, 3.42, PZ, 10); g.add(finial);

  // ---- items on the counter (top y = 1.0 local) ----
  const top = 1.0;
  function onTop(o, x, z, ry) { o.position.x = x; o.position.z = z; if (ry) o.rotation.y = ry; g.add(o); return o; }

  // ===== BLENDERE (interaktive): motor + kande med låg, kniv, væske og ingredienser =====
  const blDark = M('#232833', { roughness: 0.45, metalness: 0.4 }), blMid = M('#3a4150', { roughness: 0.5, metalness: 0.3 });
  function makeBlenderModel(lx, lz) {
    const root = new T.Group(); root.position.set(lx, top, lz); g.add(root);
    root.add(box(0.26, 0.30, 0.23, blDark, 0, 0.155, 0, true, true));
    root.add(box(0.28, 0.035, 0.25, blMid, 0, 0.018, 0));
    root.add(box(0.27, 0.03, 0.24, blMid, 0, 0.31, 0));
    for (const fx of [-0.07, 0.07]) { const k = cyl(0.024, 0.024, 0.02, M('#111827'), fx, 0.115, 0.118, 12); k.rotation.x = Math.PI / 2; root.add(k); }
    const btn = cyl(0.03, 0.03, 0.022, M('#ffd23f', { roughness: 0.4, emissive: '#ffb300', ei: 0.45 }), 0, 0.225, 0.118, 14); btn.rotation.x = Math.PI / 2; root.add(btn);
    root.add(box(0.12, 0.02, 0.004, M('#ffffff', { roughness: 0.5 }), 0, 0.175, 0.118));
    const jug = new T.Group(); jug.position.set(0, 0.325, 0); root.add(jug);
    jug.add(cyl(0.108, 0.088, 0.30, GLASS(), 0, 0.15, 0, 18, false));
    jug.add(cyl(0.112, 0.112, 0.02, M('#e8eef5', { roughness: 0.3, metalness: 0.6 }), 0, 0.005, 0, 18));
    const jugHandle = new T.Mesh(new T.TorusGeometry(0.075, 0.016, 6, 14), M('#c9d6e6', { roughness: 0.3, metalness: 0.4 })); jugHandle.position.set(0.125, 0.16, 0); jug.add(jugHandle);
    const blade = new T.Group(); blade.position.y = 0.03; jug.add(blade);
    blade.add(box(0.16, 0.01, 0.03, steel, 0, 0, 0)); blade.add(box(0.03, 0.01, 0.16, steel, 0, 0, 0));
    const liquidMat = new T.MeshStandardMaterial({ color: '#ffe14d', roughness: 0.25, metalness: 0.05, transparent: true, opacity: 0.86, depthWrite: false });
    const liquid = cyl(0.086, 0.074, 1, liquidMat, 0, 0.06, 0, 16, false); liquid.visible = false; jug.add(liquid);
    const pieces = new T.Group(); jug.add(pieces);
    const lid = new T.Group(); lid.position.set(0, 0.295, -0.10); jug.add(lid);
    lid.add(cyl(0.112, 0.106, 0.035, M('#1b1f27', { roughness: 0.4 }), 0, 0.0, 0.10, 18));
    lid.add(cyl(0.03, 0.03, 0.022, blMid, 0, 0.028, 0.10, 12));
    const streamMat = new T.MeshStandardMaterial({ color: '#ffe14d', roughness: 0.3, emissive: '#ffcf40', emissiveIntensity: 0.25 });
    const stream = cyl(0.014, 0.011, 1, streamMat, 0, 0, 0, 8, false); stream.visible = false; g.add(stream);
    return { root, jug, lid, blade, liquid, liquidMat, pieces, stream, streamMat, localX: lx, localZ: lz, x: SX + lx, y: groundY + top, z: lz };
  }
  // Blender nr. 1 står på disken til venstre
  const bl1 = makeBlenderModel(-1.10, 10.60); bl1.wrap = null; bl1.collider = null;
  // Blender nr. 2 (kan købes for $500) spawner på den samme disk, lige til højre for den første – skjult indtil den er købt
  const bl2 = makeBlenderModel(-0.70, 10.60); bl2.wrap = null; bl2.collider = null;
  bl2.root.visible = false;

  // ===== GLASBAKKE (8 fysiske pladser: 2 rækker × 4 – de første 4 er låst op fra start, resten kan købes) =====
  const trayGrp = new T.Group(); trayGrp.position.set(-0.09, top, 10.68); g.add(trayGrp);
  trayGrp.add(box(0.74, 0.024, 0.40, wood, 0, 0.012, 0, true, true));
  trayGrp.add(box(0.74, 0.035, 0.02, woodD, 0, 0.03, -0.19)); trayGrp.add(box(0.74, 0.035, 0.02, woodD, 0, 0.03, 0.19));
  for (const tx of [-0.36, 0.36]) trayGrp.add(box(0.02, 0.035, 0.40, woodD, tx, 0.03, 0));
  const traySpots = [];
  for (const tz of [0.095, -0.095]) for (let c = 0; c < 4; c++) { const lx = -0.24 + c * 0.16; trayGrp.add(cyl(0.052, 0.052, 0.008, M('#e8d7a8', { roughness: 0.9 }), lx, 0.028, tz, 16, false)); traySpots.push({ x: SX - 0.09 + lx, y: groundY + top + 0.032, z: 10.68 + tz }); }

  // ===== TRE FASTE KASSEPLADSER PÅ DISKEN (til kasser, der arbejdes ved) =====
  const prepSlots = [0.48, 0.84, 1.20].map((lx) => ({ x: SX + lx, y: groundY + top + 0.012, z: 10.70 }));

  // servietter, pengeskrin og sugerør bagerst på disken
  g.add(box(0.18, 0.11, 0.12, steel, -0.92, top + 0.055, 11.03)); g.add(box(0.15, 0.045, 0.09, white, -0.92, top + 0.135, 11.03));
  const cash = new T.Group(); cash.add(box(0.34, 0.12, 0.22, M('#2a2f3a', { roughness: 0.5, metalness: 0.3 }), 0, 0.06, 0)); cash.add(box(0.30, 0.03, 0.18, M('#1f242c'), 0, 0.125, 0));
  for (let i = 0; i < 4; i++) cash.add(box(0.055, 0.02, 0.15, M(['#4ade80', '#38bdf8', '#ffd23f', '#ff6b8a'][i], { roughness: 0.7 }), -0.105 + i * 0.07, 0.15, 0));
  onTop(cash, 0.86, 11.04, -0.08);
  g.add(cyl(0.05, 0.042, 0.12, M('#d9dee6', { roughness: 0.4, metalness: 0.3 }), -1.29, top + 0.06, 10.98, 12));
  for (let i = 0; i < 4; i++) { const st = cyl(0.008, 0.008, 0.22, M(['#e63946', '#38bdf8', '#4ade80', '#f59e0b'][i], { roughness: 0.6 }), -1.29 + (i - 1.5) * 0.014, top + 0.16, 10.98 + (i % 2) * 0.02, 6, false); st.rotation.z = (i - 1.5) * 0.12; g.add(st); }

  // ===== LAGERHYLDE BAG BODEN (hylden ER lageret: 3 niveauer × 8 pladser = 24 kasser) =====
  const shelfGrp = new T.Group(); g.add(shelfGrp);
  const shWood = M('#9a744a', { roughness: 0.85 }), shDark = M('#6b4a2a', { roughness: 0.85 });
  const SH_Z = 12.62, SH_W = 3.08, SH_D = 0.38, SH_LEVELS = [0.20, 0.78, 1.36], SH_COLS = 8, SH_PITCH = 0.375;
  for (const ux of [-1.53, 1.53]) for (const uz of [SH_Z - 0.17, SH_Z + 0.17]) shelfGrp.add(box(0.05, 1.72, 0.05, shDark, ux, 0.86, uz, true, true));
  for (const by of SH_LEVELS) shelfGrp.add(box(SH_W, 0.04, SH_D, shWood, 0, by, SH_Z, true, true));
  shelfGrp.add(box(SH_W - 0.1, 0.035, 0.03, shDark, 0, 1.68, SH_Z + 0.17));
  for (const ux of [-1.53, 1.53]) shelfGrp.add(box(0.05, 0.05, SH_D, shDark, ux, 0.04, SH_Z));
  shelfGrp.add(box(1.28, 0.26, 0.03, M('#101827', { roughness: 0.5 }), 0, 1.84, SH_Z - 0.18));
  const shTex = textTexture('LAGER', { w: 512, h: 104, bg: '#101827', fg: '#ffcf5c', size: 62, icon: '📦', border: '#ffcf5c' });
  const shSign = planeMesh(1.22, 0.22, MB('#ffffff', { map: shTex }), 0, 1.84, SH_Z - 0.197); shSign.rotation.y = Math.PI; shelfGrp.add(shSign);
  addCollider(SX - 1.60, SX + 1.60, SH_Z - 0.22, SH_Z + 0.22, { tag: 'stand' });
  const shelfSlots = [];
  for (let lvl = 0; lvl < 3; lvl++) for (let col = 0; col < SH_COLS; col++) shelfSlots.push({ lvl, col, x: SX - SH_PITCH * (SH_COLS - 1) / 2 + col * SH_PITCH, y: groundY + SH_LEVELS[lvl] + 0.02, z: SH_Z });

  // menu A-board in front
  const menu = new T.Group();
  const mtex = canvasTexture(256, 384, (x, w, h) => { x.fillStyle = '#1c2a24'; x.fillRect(0, 0, w, h); x.strokeStyle = '#b08a5a'; x.lineWidth = 12; x.strokeRect(6, 6, w - 12, h - 12); x.textAlign = 'center'; x.fillStyle = '#ffd23f'; x.font = '900 40px system-ui'; x.fillText('MENU', w / 2, 58); x.fillStyle = '#fff3d6'; x.font = '800 26px system-ui'; const lines = ['🍋 Klassisk $3', '🍋 Stor $4', '🍋 Iskold $5', '🍋 Med is $5', '', 'Friskpresset', 'hele dagen!']; lines.forEach((t, i) => x.fillText(t, w / 2, 110 + i * 38)); });
  const board = new T.Mesh(new T.BoxGeometry(0.62, 0.92, 0.04), [M('#b08a5a'), M('#b08a5a'), M('#b08a5a'), M('#b08a5a'), MB('#ffffff', { map: mtex }), M('#b08a5a')]);
  board.position.y = 0.72; board.rotation.x = -0.14; menu.add(board); menu.add(box(0.6, 0.04, 0.4, M('#b08a5a'), 0, 0.02, 0.06)); menu.add(box(0.04, 0.5, 0.04, M('#8a6a45'), -0.26, 0.28, -0.12)); menu.add(box(0.04, 0.5, 0.04, M('#8a6a45'), 0.26, 0.28, -0.12));
  menu.position.set(SX + 2.35, 0, 9.55); menu.rotation.y = -0.5; g.add(menu); addCollider(SX + 2.05, SX + 2.65, 9.25, 9.85, { tag: 'stand' });
  // small trash can beside the shelf (out of the walkway behind the stand)
  const bin = mkTrashCan('#cfd6de'); bin.position.set(SX + 1.98, 0, 12.52); g.add(bin); addCollider(SX + 1.75, SX + 2.21, 12.29, 12.75, { tag: 'stand' });
  // string lights at night along canopy front
  const bulbs = [];
  for (let i = 0; i < 9; i++) { const b = sph(0.045, MB('#fff1b8'), -1.45 + i * 0.3625, 2.2 - Math.sin((i / 8) * Math.PI) * 0.12, 10.0, 8); g.add(b); bulbs.push(b); }

  return {
    group: g, x: SX, groundY: groundY, doorCounter: { x: SX, z: 10.22 },
    queueSpots: [{ x: SX - 0.1, z: 9.78 }, { x: SX + 0.25, z: 9.18 }, { x: SX - 0.25, z: 8.6 }],
    spawnLeft: { x: SX - 13.5, z: 8.75 }, spawnRight: { x: SX + 14.5, z: 8.75 },
    sellerSpot: { x: SX + 0.78, z: 11.72, rot: 0 }, makerPoints: [{ x: SX - 1.15, z: 11.9, rot: 170 }, { x: SX - 0.72, z: 11.82, rot: 0 }],
    cleanerPoints: [{ x: SX - 2.6, z: 10.7 }, { x: SX - 2.9, z: 9.35 }, { x: SX + 2.05, z: 9.25 }, { x: SX + 2.9, z: 10.5 }],
    blenders: [bl1, bl2],
    traySpots: traySpots, prepSlots: prepSlots, shelfSlots: shelfSlots,
    bulbs: bulbs
  };
}
