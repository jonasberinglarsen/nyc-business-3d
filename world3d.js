/* =========================================================================
   NYC BUSINESS 3D – world3d.js
   New York-verdenen: gader, bygninger, skyline, himmel, vejr, trafik,
   fodgængere, lemonadebod, kollision, interaktioner og NPC-runtime.
   ========================================================================= */

const ROAD_HALF = 8, FRONT_Z = 13, XS0 = 27, XS1 = 39, GROUND = 0.12;
const STAND_X = -49;
const rand = (a, b) => a + Math.random() * (b - a);

const W3D = {
  colliders: [], interactables: [], buildings: {}, buildingList: [], anims: [], lamps: [], hooks: {}, ctx: null,
  clock: 0, env: { night: 0, day: 1, wet: 0, rain: 0, cloud: 0, weather: 'clear', nextWeatherAt: 0 }
};

let scene, camera, renderer, sunLight, hemiLight, moonLight, skyMat, starField, cloudGroup, sunDisc, moonDisc, rainLines, rainPos, puddleMeshes = [], wetMats = [];
let streetLampLights = [];

/* ----------------------------- colliders / interactables ------------- */
function addCollider(minX, maxX, minZ, maxZ, opts) {
  const c = Object.assign({ minX, maxX, minZ, maxZ, off: false }, opts || {});
  W3D.colliders.push(c);
  return c;
}
function localToWorld(b, lx, lz) {
  const c = Math.cos(b.rotY), s = Math.sin(b.rotY);
  return { x: b.cx + lx * c + lz * s, z: b.frontZ - lx * s + lz * c };
}
function addLocalCollider(b, x0, x1, z0, z1, opts) {
  // local rectangle corners → world AABB (rotY is 0 or PI)
  const ax = b.rotY ? [b.cx - x1, b.cx - x0] : [b.cx + x0, b.cx + x1];
  const az = b.rotY ? [b.frontZ - z1, b.frontZ - z0] : [b.frontZ + z0, b.frontZ + z1];
  return addCollider(Math.min(ax[0], ax[1]), Math.max(ax[0], ax[1]), Math.min(az[0], az[1]), Math.max(az[0], az[1]), opts);
}
function addInteractable(obj) {
  if (obj.building && obj.lx != null) {
    const w = localToWorld(obj.building, obj.lx, obj.lz);
    obj.wx = w.x; obj.wz = w.z; obj.wy = GROUND + (obj.ly != null ? obj.ly : 1.2);
  }
  W3D.interactables.push(obj);
  return obj;
}
function groundHeightAt(x, z) {
  if (Math.abs(z) <= ROAD_HALF) return 0;
  if (x >= XS0 && x <= XS1) return 0;
  return GROUND;
}

/* ----------------------------- loading steps -------------------------- */
const sleepFrame = () => new Promise((r) => setTimeout(r, 0));

/* ============================== INIT ================================== */
W3D.init = async function (container, progress) {
  const step = async (pct, label) => { if (progress) progress(pct, label); await sleepFrame(); };
  await step(3, 'Tænder 3D-motoren …');
  initEngine();
  renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);
  scene = new T.Scene();
  scene.fog = new T.Fog(0x9fb4d8, 55, 185);
  camera = new T.PerspectiveCamera(72, window.innerWidth / window.innerHeight, 0.06, 700);
  camera.rotation.order = 'YXZ';

  // lights
  hemiLight = new T.HemisphereLight(0xbdd7ff, 0x4a4438, 0.9);
  scene.add(hemiLight);
  sunLight = new T.DirectionalLight(0xfff1d6, 3.0);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1536, 1536);
  sunLight.shadow.camera.near = 1; sunLight.shadow.camera.far = 140;
  sunLight.shadow.camera.left = -30; sunLight.shadow.camera.right = 30; sunLight.shadow.camera.top = 30; sunLight.shadow.camera.bottom = -30;
  sunLight.shadow.bias = -0.0006; sunLight.shadow.normalBias = 0.04;
  scene.add(sunLight); scene.add(sunLight.target);
  moonLight = new T.DirectionalLight(0x7fa8ff, 0.0);
  scene.add(moonLight);

  await buildSkyAndWeather(step);
  await step(12, 'Støber asfalt og fortove …');
  buildGround();
  await step(20, 'Rejser skyskraberne …');
  buildSkyline();
  await step(36, 'Bygger gader og butikker …');
  buildAmbientCity();
  await step(48, 'Indretter virksomhederne …');
  await buildPlayableBuildings(step);
  await step(80, 'Sætter lys, biler og gangstier op …');
  buildStreetProps();
  buildTraffic();
  buildPedestrians();
  W3D.stand = buildLemonadeStand();
  // serve customers at the lemonade stand with E (behind or in front of the counter)
  addInteractable({
    wx: STAND_X, wy: 1.3, wz: 10.55, radius: 2.9, tag: 'lemonade',
    prompt: function () { return W3D.hooks.getWorkPrompt ? W3D.hooks.getWorkPrompt('lemonade') : null; },
    action: function () { if (W3D.hooks.doManualWork) W3D.hooks.doManualWork('lemonade'); }
  });
  await step(92, 'Tænder for byens lys …');
  buildStreetLamps();
  buildPuddles();
  W3D.ctx = { player: { x: -49, y: GROUND, z: 11.8 }, unlocked: false, owned: {}, open: {}, staff: {}, capacity: {} };
  await step(100, 'Klar!');
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
};

/* ============================== SKY / WEATHER ========================= */
function buildSkyAndWeather(step) {
  // gradient sky dome
  skyMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new T.Color('#2c78dc') }, mid: { value: new T.Color('#6fb6f0') }, low: { value: new T.Color('#dff3ff') },
      sunDir: { value: new T.Vector3(0.2, 0.8, 0.4) }, sunCol: { value: new T.Color('#fff2c8') }, sunAmt: { value: 1.0 }, cloudAmt: { value: 0.0 }
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform vec3 top; uniform vec3 mid; uniform vec3 low; uniform vec3 sunDir; uniform vec3 sunCol; uniform float sunAmt; uniform float cloudAmt; varying vec3 vDir;',
      'void main(){',
      '  float h = clamp(vDir.y * 1.1 + 0.03, 0.0, 1.0);',
      '  vec3 c = mix(low, mid, smoothstep(0.0, 0.30, h));',
      '  c = mix(c, top, smoothstep(0.26, 0.80, h));',
      '  float sd = max(dot(normalize(vDir), normalize(sunDir)), 0.0);',
      '  c += sunCol * (pow(sd, 90.0) * 1.4 + pow(sd, 8.0) * 0.28) * sunAmt;',
      '  c = mix(c, vec3(dot(c, vec3(0.30, 0.59, 0.11))) * vec3(0.9, 0.94, 1.0), cloudAmt * 0.75);',
      '  gl_FragColor = vec4(c, 1.0);',
      '}'
    ].join('\n')
  });
  const skyMesh = new T.Mesh(new T.SphereGeometry(480, 32, 20), skyMat);
  skyMesh.frustumCulled = false; skyMesh.renderOrder = -10;
  scene.add(skyMesh);
  W3D.skyMesh = skyMesh;

  // sun & moon discs
  sunDisc = new T.Mesh(new T.SphereGeometry(9, 16, 12), new T.MeshBasicMaterial({ color: '#fff4cf', fog: false }));
  moonDisc = new T.Mesh(new T.SphereGeometry(6, 16, 12), new T.MeshBasicMaterial({ color: '#e4ecff', fog: false }));
  scene.add(sunDisc); scene.add(moonDisc);

  // stars
  const N = 700, pos = new Float32Array(N * 3);
  const rng = mulberry(4242);
  for (let i = 0; i < N; i++) {
    const az = rng() * Math.PI * 2, el = Math.asin(0.06 + rng() * 0.94), r = 450;
    pos[i * 3] = Math.cos(az) * Math.cos(el) * r; pos[i * 3 + 1] = Math.sin(el) * r; pos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * r;
  }
  const sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(pos, 3));
  starField = new T.Points(sg, new T.PointsMaterial({ color: 0xdfe9ff, size: 1.9, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  starField.frustumCulled = false; scene.add(starField);

  // clouds
  cloudGroup = new T.Group(); scene.add(cloudGroup);
  const crng = mulberry(9191);
  for (let i = 0; i < 12; i++) {
    const cl = new T.Group();
    const cm = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, fog: false, depthWrite: false });
    for (let k = 0; k < 4; k++) {
      const m = new T.Mesh(new T.SphereGeometry(10 + crng() * 9, 10, 7), cm);
      m.position.set((k - 1.5) * 13 + crng() * 6, crng() * 4, crng() * 8 - 4); m.scale.y = 0.42; cl.add(m);
    }
    const ang = crng() * Math.PI * 2, rad = 130 + crng() * 190;
    cl.position.set(Math.cos(ang) * rad, 95 + crng() * 55, -70 - crng() * 210);
    cl.userData = { cm, speed: 0.6 + crng() * 0.9, baseY: 95 + crng() * 55 };
    cloudGroup.add(cl);
  }

  // rain (line segments around the camera)
  const RN = 1500;
  rainPos = new Float32Array(RN * 6);
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.BufferAttribute(rainPos, 3));
  rainLines = new T.LineSegments(rg, new T.LineBasicMaterial({ color: 0xb8d4ff, transparent: true, opacity: 0.0, depthWrite: false, fog: false }));
  rainLines.frustumCulled = false; scene.add(rainLines);
  W3D.rainDrops = [];
  for (let i = 0; i < RN; i++) W3D.rainDrops.push({ x: (Math.random() - 0.5) * 34, y: Math.random() * 16, z: (Math.random() - 0.5) * 34, v: 15 + Math.random() * 7 });
}

function buildPuddles() {
  const pm = () => new T.MeshStandardMaterial({ color: 0x1d2b44, roughness: 0.04, metalness: 0.85, transparent: true, opacity: 0.0, depthWrite: false });
  const spots = [[-46, 12.2, 2.2, 1.0, 0.02], [-21, 10.1, 1.8, 0.9], [-6, 11.6, 2.4, 1.1], [10.5, 9.3, 1.6, 0.8], [-40, 10.8, 1.5, 0.8], [48, 11.4, 2.0, 0.9], [-15, 5.2, 2.6, 1.1, 0.0], [-1, -4.6, 2.2, 0.9, 0.0], [13, 4.0, 1.8, 0.8, 0.0], [-33, -5.0, 2.4, 1.0, 0.0]];
  spots.forEach(([x, z, rx, rz, y]) => {
    const m = new T.Mesh(new T.CircleGeometry(1, 20), pm());
    m.rotation.x = -Math.PI / 2; m.scale.set(rx, rz, 1); m.position.set(x, (y != null ? y : GROUND) + 0.018, z);
    scene.add(m); puddleMeshes.push(m);
  });
}

/* ============================== GROUND ================================ */
function buildGround() {
  const baseM = new T.MeshStandardMaterial({ color: 0x8a9099, map: tile(TEX.asphalt, 42, 42), roughness: 0.92 });
  const base = new T.Mesh(new T.PlaneGeometry(260, 260), baseM);
  base.rotation.x = -Math.PI / 2; base.position.y = 0; base.receiveShadow = true; scene.add(base);
  wetMats.push({ m: baseM, r0: 0.92 });
  // sidewalk slabs (blocks)
  const swM = new T.MeshStandardMaterial({ color: 0xb7b9b6, map: tile(TEX.sidewalk, 1, 1), roughness: 0.9 });
  const blocks = [[-100, 27, -100, -ROAD_HALF], [XS1, 100, -100, -ROAD_HALF], [-100, 27, ROAD_HALF, 100], [XS1, 100, ROAD_HALF, 100]];
  for (const [x0, x1, z0, z1] of blocks) {
    const w = x1 - x0, d = z1 - z0;
    const m = swM.clone(); m.map = tile(TEX.sidewalk, w / 3, d / 3);
    const mesh = new T.Mesh(new T.BoxGeometry(w, GROUND, d), m);
    mesh.position.set((x0 + x1) / 2, GROUND / 2, (z0 + z1) / 2); mesh.receiveShadow = true; scene.add(mesh);
    wetMats.push({ m, r0: 0.9 });
  }
  // curb edge strips along roads (visual accent)
  const curbM = M('#8d8f92', { roughness: 0.8 });
  for (const [x0, x1, z] of [[-100, XS0, -ROAD_HALF], [XS1, 100, -ROAD_HALF], [-100, XS0, ROAD_HALF], [XS1, 100, ROAD_HALF]]) {
    const c = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.14, 0.18), curbM); c.position.set((x0 + x1) / 2, 0.07, z + Math.sign(z) * 0.09); scene.add(c);
  }
  for (const [z0, z1, x] of [[-100, -ROAD_HALF, XS0], [-100, -ROAD_HALF, XS1], [ROAD_HALF, 100, XS0], [ROAD_HALF, 100, XS1]]) {
    const c = new T.Mesh(new T.BoxGeometry(0.18, 0.14, z1 - z0), curbM); c.position.set(x + (x === XS0 ? -0.09 : 0.09), 0.07, (z0 + z1) / 2); scene.add(c);
  }
  // ---- road markings ----
  const white = new T.MeshStandardMaterial({ color: 0xe8eaee, roughness: 0.7, transparent: true, opacity: 0.86 });
  const yellow = new T.MeshStandardMaterial({ color: 0xe8b93a, roughness: 0.7 });
  function paint(w, d, x, z, mat, rot) { const m = new T.Mesh(new T.PlaneGeometry(w, d), mat || white); m.rotation.x = -Math.PI / 2; if (rot) m.rotation.z = rot; m.position.set(x, 0.022, z); scene.add(m); return m; }
  // main avenue: double center line (broken at intersection), lane dashes, edge lines
  for (const [x0, x1] of [[-100, XS0 - 1.6], [XS1 + 1.6, 100]]) {
    paint(x1 - x0, 0.12, (x0 + x1) / 2, -0.14, yellow); paint(x1 - x0, 0.12, (x0 + x1) / 2, 0.14, yellow);
    for (let x = x0 + 1; x < x1 - 2; x += 7) { paint(3.0, 0.11, x + 1.5, 3.65, white); paint(3.0, 0.11, x + 1.5, -3.65, white); }
    paint(x1 - x0, 0.1, (x0 + x1) / 2, 6.08, white); paint(x1 - x0, 0.1, (x0 + x1) / 2, -6.08, white);
  }
  // cross street center line & dashes
  for (const [z0, z1] of [[-100, -ROAD_HALF - 1.6], [ROAD_HALF + 1.6, 100]]) {
    paint(0.12, z1 - z0, 32.86, (z0 + z1) / 2, yellow); paint(0.12, z1 - z0, 33.14, (z0 + z1) / 2, yellow);
    for (let z = z0 + 1; z < z1 - 2; z += 7) { paint(0.11, 3.0, 29.4, z + 1.5, white); paint(0.11, 3.0, 36.6, z + 1.5, white); }
  }
  // zebra crosswalks: across main avenue at west & east sides of intersection; across cross street at south & north
  for (let i = 0; i < 12; i++) { paint(2.4, 0.55, XS0 - 1.3, -7.2 + i * 1.31, white); paint(2.4, 0.55, XS1 + 1.3, -7.2 + i * 1.31, white); }
  for (let i = 0; i < 9; i++) { paint(0.55, 3.2, XS0 + 1.3 + i * 1.3, ROAD_HALF + 1.2, white); paint(0.55, 3.2, XS0 + 1.3 + i * 1.3, -ROAD_HALF - 1.2, white); }
  // stop lines
  paint(0.35, 6.0, XS0 - 2.8, 3.55, white); paint(0.35, 6.0, XS1 + 2.8, -3.55, white);
  // manhole covers
  const mhM = M('#3a3d42', { metalness: 0.5, roughness: 0.55 });
  for (const [x, z] of [[-22, 1.9], [4, -4.6], [52, 2.4], [-52, -2.2], [18, 5.0], [-8, -1.5]]) { const m = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 0.03, 16), mhM); m.position.set(x, 0.022, z); scene.add(m); }
}

/* ============================== CITY TOWERS =========================== */
let facadePool = null;
function getFacadePool() {
  if (facadePool) return facadePool;
  facadePool = [];
  for (let i = 0; i < 10; i++) facadePool.push(facadeTexture(7000 + i * 37, { litProb: 0.2 + (i % 4) * 0.04 }));
  return facadePool;
}
function mkTower(x, z, w, d, h, seed, opts) {
  opts = opts || {};
  const pool = getFacadePool();
  const tex = opts.tex || pool[Math.abs(seed) % pool.length];
  const sideM = new T.MeshStandardMaterial({ map: tex, roughness: 0.75, metalness: 0.08, color: opts.tint || '#ffffff' });
  const roofM = new T.MeshStandardMaterial({ map: TEX.roof, roughness: 0.95, color: opts.roofTint || '#8f97a3' });
  const mats = [sideM, sideM, roofM, roofM, sideM, sideM];
  const m = new T.Mesh(new T.BoxGeometry(w, h, d), mats);
  m.position.set(x, h / 2 + GROUND, z); m.castShadow = !!opts.shadow; m.receiveShadow = false;
  scene.add(m);
  if (opts.detail !== false && h > 22) {
    // parapet + roof extras
    const rng = mulberry(seed * 13 + 7);
    const pm = M('#5b636e', { roughness: 0.8 });
    const par = new T.Mesh(new T.BoxGeometry(w + 0.3, 0.5, d + 0.3), pm); par.position.set(x, h + GROUND + 0.2, z); scene.add(par);
    if (h > 34 && rng() < 0.7) { const wt = mkWaterTower(); const s = 0.8 + rng() * 0.5; wt.scale.setScalar(s); wt.position.set(x + (rng() - 0.5) * w * 0.45, h + GROUND + 0.4, z + (rng() - 0.5) * d * 0.4); scene.add(wt); }
    const nac = 1 + Math.floor(rng() * 2);
    for (let i = 0; i < nac; i++) { const ac = mkACUnit(); ac.scale.setScalar(0.9 + rng() * 0.5); ac.position.set(x + (rng() - 0.5) * w * 0.6, h + GROUND + 0.42, z + (rng() - 0.5) * d * 0.55); scene.add(ac); }
    if (rng() < (opts.antenna != null ? (opts.antenna ? 1 : 0) : 0.45)) {
      const ah = 4 + rng() * 9; const ant = new T.Mesh(new T.CylinderGeometry(0.07, 0.14, ah, 6), pm); ant.position.set(x + (rng() - 0.5) * w * 0.3, h + GROUND + ah / 2 + 0.3, z + (rng() - 0.5) * d * 0.3); scene.add(ant);
      const beacon = new T.Mesh(new T.SphereGeometry(0.18, 8, 6), MB('#ff4040')); beacon.position.set(ant.position.x, h + GROUND + ah + 0.4, ant.position.z); scene.add(beacon);
    }
  }
  return m;
}

function buildSkyline() {
  const pal = ['#8c5a4a', '#bdb4a4', '#6c7c95', '#c9b998', '#7d6c7c', '#9a7452', '#58677a', '#a55c4a', '#5f6b7c', '#8a8f98'];
  // --- Landmarks (north skyline) ---
  // One WTC-like tapered glass tower
  {
    const cx = -78, cz = -158, H = 168;
    const tex = facadeTexture(9101, { cols: 8, rows: 26, litProb: 0.25, pal: [['#5a86c8', '#33588f'], ['#2b4a7a', '#1c3358']] });
    const glassM = new T.MeshStandardMaterial({ map: tex, roughness: 0.25, metalness: 0.45, color: '#cfe4ff' });
    const geo = new T.CylinderGeometry(7.2, 10.5, H, 4, 1, false); geo.rotateY(Math.PI / 4);
    // fix UVs for 4-sided wrap
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * 2); uv.needsUpdate = true;
    const m = new T.Mesh(geo, glassM); m.position.set(cx, H / 2 + 6, cz); scene.add(m);
    const base = mkTower(cx, cz, 26, 26, 12, 911, { detail: false }); base.position.y = 6;
    const spire = new T.Mesh(new T.CylinderGeometry(0.25, 0.55, 44, 6), M('#9fb6dd', { metalness: 0.6, roughness: 0.3 })); spire.position.set(cx, H + 6 + 22, cz); scene.add(spire);
  }
  // Empire State-like stepped tower
  {
    const cx = -18, cz = -140; const pal = '#bdb4a4';
    const tex = facadeTexture(9202, { cols: 7, rows: 26, litProb: 0.3, pal: [['#c9bda8', '#9c8f79'], ['#b3a892', '#8a7f6b']] });
    const mats = (rows) => { const t = tex; const sm = new T.MeshStandardMaterial({ map: t, roughness: 0.75 }); return [sm, sm, new T.MeshStandardMaterial({ map: TEX.roof, roughness: 0.9 }), sm, sm, sm]; };
    const b1 = new T.Mesh(new T.BoxGeometry(26, 96, 26), mats()); b1.position.set(cx, 48 + 6, cz); scene.add(b1);
    const b2 = new T.Mesh(new T.BoxGeometry(19, 34, 19), mats()); b2.position.set(cx, 96 + 6 + 17, cz); scene.add(b2);
    const b3 = new T.Mesh(new T.BoxGeometry(12, 24, 12), mats()); b3.position.set(cx, 130 + 6 + 12, cz); scene.add(b3);
    const b4 = new T.Mesh(new T.BoxGeometry(6.5, 14, 6.5), mats()); b4.position.set(cx, 154 + 6 + 7, cz); scene.add(b4);
    const sp = new T.Mesh(new T.CylinderGeometry(0.5, 1.3, 34, 8), M('#c9bfae', { metalness: 0.4, roughness: 0.4 })); sp.position.set(cx, 168 + 6 + 17, cz); scene.add(sp);
  }
  // Chrysler-like tower
  {
    const cx = 50, cz = -146, H = 110;
    const tex = facadeTexture(9303, { cols: 6, rows: 24, litProb: 0.28, pal: [['#a8b4c8', '#6f7d95'], ['#8f9bb0', '#5d6a82']] });
    const sm = new T.MeshStandardMaterial({ map: tex, roughness: 0.6, metalness: 0.2 });
    const shaft = new T.Mesh(new T.BoxGeometry(18, H, 18), [sm, sm, sm, sm, sm, sm]); shaft.position.set(cx, H / 2 + 6, cz); scene.add(shaft);
    const silver = new T.MeshStandardMaterial({ color: '#c9d2df', metalness: 0.75, roughness: 0.25 });
    for (let i = 0; i < 5; i++) { const r = 8.2 - i * 1.5, hh = 7; const c = new T.Mesh(new T.CylinderGeometry(r * 0.86, r, hh, 8), silver); c.position.set(cx, H + 6 + hh / 2 + i * 6.2, cz); scene.add(c); }
    const needle = new T.Mesh(new T.CylinderGeometry(0.16, 0.5, 34, 6), silver); needle.position.set(cx, H + 6 + 31 + 17, cz); scene.add(needle);
  }
  // generic supertalls north backdrop
  const rng = mulberry(60606);
  const superN = [[-48, -168, 26, 130], [-2, -172, 24, 118], [24, -164, 22, 142], [78, -170, 26, 124], [-108, -175, 26, 110], [112, -168, 24, 100], [-136, -150, 26, 96], [140, -140, 30, 86], [86, -120, 20, 104], [-60, -112, 22, 92], [8, -112, 18, 88]];
  superN.forEach(([x, z, w, h], i) => mkTower(x, z, w, w, h, 9400 + i * 31, { detail: true, antenna: true }));

  // --- North background rows behind playable buildings (z front -34, -58, -84) ---
  for (let i = 0; i < 11; i++) {
    const x = -82 + i * 16.2 + (rng() - 0.5) * 3; const w = 12.5 + rng() * 3; const h = 34 + rng() * 34;
    mkTower(x, -34 - 8 - rng() * 3, w, 15, h, 2000 + i * 17, { shadow: Math.abs(x) < 60 });
  }
  for (let i = 0; i < 10; i++) {
    const x = -86 + i * 18.5 + (rng() - 0.5) * 3; const w = 13 + rng() * 4; const h = 56 + rng() * 38;
    mkTower(x, -62 - rng() * 4, w, 17, h, 3000 + i * 19, {});
  }
  for (let i = 0; i < 9; i++) {
    const x = -90 + i * 21 + (rng() - 0.5) * 4; const w = 14 + rng() * 5; const h = 70 + rng() * 40;
    mkTower(x, -92 - rng() * 6, w, 18, h, 3500 + i * 23, {});
  }
  // --- South background rows (z front 32, 58, 86) ---
  for (let i = 0; i < 10; i++) {
    const x = -82 + i * 17.6 + (rng() - 0.5) * 3; const w = 12.5 + rng() * 3.5; const h = 26 + rng() * 26;
    mkTower(x, 34 + 8 + rng() * 3, w, 15, h, 4000 + i * 29, { shadow: Math.abs(x) < 60 });
  }
  for (let i = 0; i < 9; i++) {
    const x = -86 + i * 20 + (rng() - 0.5) * 4; const w = 14 + rng() * 4; const h = 44 + rng() * 36;
    mkTower(x, 64 + rng() * 5, w, 17, h, 4500 + i * 31, {});
  }
  for (let i = 0; i < 8; i++) {
    const x = -88 + i * 23 + (rng() - 0.5) * 5; const w = 15 + rng() * 5; const h = 56 + rng() * 44;
    mkTower(x, 96 + rng() * 8, w, 18, h, 4800 + i * 37, {});
  }
  // --- cross street flanks (north & south along the side street) ---
  for (const [x, z, h, w] of [[15, -46, 40, 14], [51, -50, 48, 14], [14, -72, 62, 16], [52, -78, 56, 16], [15, 48, 34, 14], [51, 52, 40, 14], [14, 76, 50, 16], [52, 80, 46, 16]]) {
    mkTower(x, z, w, 15, h, Math.round(x * 31 + z * 17), {});
  }
  // --- street-end towers (east/west) ---
  for (const [x, z, h] of [[-108, -30, 50], [-116, 30, 44], [-130, -6, 58], [108, -32, 54], [116, 28, 46], [132, 4, 62]]) mkTower(x, z, 22, 22, h, Math.round(x * 7 + z * 3), {});
}

/* ============================== AMBIENT CITY ========================== */
function mkAmbientStorefront(w, sign, signBg, signFg, awn, warm) {
  // ground-floor storefront visuals (non-enterable) in local coords: width w along X, front at z=0.03 facing +z
  const g = new T.Group();
  g.add(box(w - 0.6, 2.65, 0.14, M('#20283a', { roughness: 0.5 }), 0, 1.45, 0.02));
  const wm = warm ? new THREE.MeshBasicMaterial({ map: TEX.shopWin || (TEX.shopWin = canvasTexture(256, 128, (x, W, H) => { const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#fff0c0'); gr.addColorStop(1, '#ffb45c'); x.fillStyle = gr; x.fillRect(0, 0, W, H); x.fillStyle = 'rgba(70,35,20,0.45)'; for (let i = 0; i < 4; i++) x.fillRect(10 + i * 62, H * 0.42, 40, H * 0.58); x.fillStyle = 'rgba(255,255,255,0.22)'; x.fillRect(20, 0, 26, H); })), toneMapped: false }) : null;
  for (const [wx, ww] of [[-w * 0.27, w * 0.36], [w * 0.27, w * 0.36]]) {
    g.add(planeMesh(ww, 1.8, wm, wx, 1.45, 0.1));
    g.add(box(0.1, 2.0, 0.12, M('#20283a'), wx - ww / 2, 1.45, 0.11)); g.add(box(0.1, 2.0, 0.12, M('#20283a'), wx + ww / 2, 1.45, 0.11)); g.add(box(ww + 0.2, 0.12, 0.14, M('#20283a'), wx, 2.45, 0.11)); g.add(box(ww + 0.2, 0.1, 0.16, M('#3a4252'), wx, 0.52, 0.11));
    g.add(box(0.06, 1.8, 0.1, M('#20283a'), wx, 1.45, 0.12));
  }
  // door
  g.add(box(1.25, 2.35, 0.14, M('#1c2434', { roughness: 0.5 }), 0, 1.3, 0.02));
  g.add(planeMesh(0.95, 1.7, wm, 0, 1.4, 0.1));
  // awning
  const awnT = canvasTexture(128, 32, (x, W, H) => { for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? '#ffffff' : awn; x.fillRect(i * W / 8, 0, W / 8 + 1, H); } });
  const aw = new T.Mesh(new T.BoxGeometry(w - 0.5, 0.08, 1.15), [M(awn), M(awn), MB('#ffffff', { map: awnT }), M(awn), M(awn), M(awn)]);
  aw.position.set(0, 2.78, 0.6); aw.rotation.x = 0.2; g.add(aw);
  // sign
  const st = textTexture(sign, { w: 640, h: 100, bg: signBg || '#14352a', fg: signFg || '#ffe9b0', size: 62, border: 'rgba(255,255,255,0.3)' });
  g.add(box(w - 0.8, 0.75, 0.14, M('#101622', { roughness: 0.5 }), 0, 3.5, 0.06));
  g.add(planeMesh(w - 0.95, 0.62, new T.MeshBasicMaterial({ map: st, toneMapped: false }), 0, 3.5, 0.135));
  return g;
}
function mkAmbientBuilding(cx, frontZ, w, d, h, side, seed, store) {
  // Local layout: storefront at local z≈0 facing +z, body extending toward local -z.
  // South-side ambient buildings: rotate π so the shopfront faces the street (-z) and the body extends +z behind the front line.
  // North-side ambient buildings: no rotation → shopfront faces +z (street) and the body extends -z.
  const rotY = side === 'south' ? Math.PI : 0;
  const pal = [['#8c5a4a', '#6f4438'], ['#bdb4a4', '#9a917f'], ['#6c7c95', '#54627a'], ['#c9b998', '#a99878'], ['#7d6c7c', '#5f5563'], ['#9a7452', '#7b5b3d'], ['#a55c4a', '#7f4437']][Math.abs(seed) % 7];
  const tex = facadeTexture(seed, { cols: Math.max(3, Math.round(w / 2.5)), rows: Math.max(3, Math.round(h / 3.1)), litProb: 0.26, pal: [pal, ['#2a3244', '#1a2030']] });
  const wm = [new T.MeshStandardMaterial({ map: tex, roughness: 0.8 }), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 }), new T.MeshStandardMaterial({ map: TEX.roof, roughness: 0.95 }), new T.MeshStandardMaterial({ map: TEX.roof, roughness: 0.95 }), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 }), new T.MeshStandardMaterial({ map: tex, roughness: 0.8 })];
  const g = new T.Group();
  const baseY = 4.4;
  // upper body
  const upper = new T.Mesh(new T.BoxGeometry(w, h - baseY, d), wm); upper.position.set(0, baseY + (h - baseY) / 2, -d / 2); upper.castShadow = true; g.add(upper);
  // ground floor body (sides/back) + front filled by storefront
  const gm = M('#2b3242', { roughness: 0.7 });
  g.add(box(w, baseY, d, gm, 0, baseY / 2, -d / 2));
  const storeGroup = mkAmbientStorefront(w, store.sign, store.bg, store.fg, store.awn, true); storeGroup.position.set(0, 0, 0.08); g.add(storeGroup);
  // cornice
  const par = new T.Mesh(new T.BoxGeometry(w + 0.3, 0.5, d + 0.3), M('#5b636e')); par.position.set(0, h + 0.2, -d / 2); g.add(par);
  const rng = mulberry(seed * 7 + 5);
  if (h > 18 && rng() < 0.75) { const wt = mkWaterTower(); wt.scale.setScalar(0.9 + rng() * 0.4); wt.position.set((rng() - 0.5) * w * 0.4, h + 0.4, -d * (0.35 + rng() * 0.3)); g.add(wt); }
  for (let i = 0; i < 2; i++) { const ac = mkACUnit(); ac.scale.setScalar(0.9 + rng() * 0.4); ac.position.set((rng() - 0.5) * w * 0.6, h + 0.42, -d * (0.3 + rng() * 0.4)); g.add(ac); }
  g.position.set(cx, GROUND, frontZ); g.rotation.y = rotY;
  scene.add(g);
  // collider footprint (façade blocks walking through)
  if (side === 'south') addCollider(cx - w / 2, cx + w / 2, frontZ - 0.3, frontZ + d, { tag: 'ambient' });
  else addCollider(cx - w / 2, cx + w / 2, frontZ - d, frontZ + 0.3, { tag: 'ambient' });
  return g;
}

function buildAmbientCity() {
  // south-west: lemonade backdrop (deli/apartments)
  // Deli-bygningen holder 0,16 m afstand til pizzeriaens ydervæg (ellers lå dens mørke kældervæg præcis i samme plan som pizzeriaets venstre mur → flimren)
  mkAmbientBuilding(-52.4, FRONT_Z, 19.6, 16, 17, 'south', 101, { sign: 'DELI & GROCERY', bg: '#14532d', fg: '#fff3c4', awn: '#1f7a45' });
  // south-east after bank / far east & west corners
  mkAmbientBuilding(-70, FRONT_Z, 12, 16, 22, 'south', 102, { sign: 'PIZZA · BAGELS', bg: '#7f1d1d', fg: '#ffe9b0', awn: '#b91c1c' });
  mkAmbientBuilding(72, FRONT_Z, 11.4, 16, 20, 'south', 103, { sign: 'HARDWARE', bg: '#b45309', fg: '#fff3dc', awn: '#d97706' });
  // north-side ambient buildings
  mkAmbientBuilding(12, -FRONT_Z, 12.4, 14, 26, 'north', 201, { sign: 'GRAND HOTEL', bg: '#1e293b', fg: '#ffd98a', awn: '#7a2f3c' });
  mkAmbientBuilding(47.5, -FRONT_Z, 13.4, 16, 30, 'north', 202, { sign: 'THEATER', bg: '#3b0764', fg: '#ffd6f0', awn: '#7e22ce' });
  mkAmbientBuilding(62.6, -FRONT_Z, 15.4, 16, 24, 'north', 203, { sign: 'BOOKS & COFFEE', bg: '#1f3a2e', fg: '#ffe9b0', awn: '#2f7d5b' });
  mkAmbientBuilding(-72, -FRONT_Z, 14, 16, 30, 'north', 204, { sign: 'PARKING GARAGE', bg: '#111827', fg: '#ffd23f', awn: '#334155' });
  // vending machines & awnings along some walls for street life
}

/* ============================== PLAYABLE BUILDINGS ==================== */
const PLAYABLE_SPEC = [
  { id: 'pizza', side: 'south', cx: -36, D: 13, H: 4.5, towerH: 15, facadePal: [['#b2503f', '#8a3a2e'], ['#7a3b31', '#59251f']], towerCols: 5, towerRows: 4, awning: '#b91c1c', themeFn: 'pizza' },
  { id: 'grocery', side: 'south', cx: -20, D: 13, H: 4.5, towerH: 17, facadePal: [['#b9a98a', '#94825f'], ['#8a7d66', '#665b49']], towerCols: 5, towerRows: 4, awning: '#1f7a45', themeFn: 'grocery' },
  { id: 'clothing', side: 'south', cx: -4, D: 13, H: 4.4, towerH: 19, facadePal: [['#4b4d66', '#2b2d42'], ['#2b2d42', '#191a2b']], towerCols: 5, towerRows: 5, awning: '#7a2f5c', themeFn: 'clothing' },
  { id: 'restaurant', side: 'south', cx: 12, D: 14, H: 4.6, towerH: 21, facadePal: [['#b98a62', '#8a5f3f'], ['#7a4b33', '#55311f']], towerCols: 5, towerRows: 5, awning: '#5a1f2b', themeFn: 'restaurant' },
  { id: 'tech', side: 'south', cx: 47, D: 15, H: 4.6, towerH: 62, facadePal: [['#2a6f9e', '#0d3a5c'], ['#1a4a70', '#0a2a44']], towerCols: 6, towerRows: 18, towerGlass: true, themeFn: 'tech' },
  { id: 'bank', side: 'south', cx: 60, D: 16, H: 6.4, towerH: 26, facadePal: [['#d8d1c2', '#b3ab9a'], ['#c9c0ae', '#9e9584']], towerCols: 5, towerRows: 6, themeFn: 'bank' },
  { id: 'construction', side: 'north', cx: -58, D: 13, H: 4.6, towerH: 15, facadePal: [['#8a8f98', '#5f6672'], ['#6b7280', '#474e5a']], towerCols: 5, towerRows: 4, awning: '#f59e0b', themeFn: 'construction' },
  { id: 'carwash', side: 'north', cx: -44, D: 13, H: 5.2, towerH: 7.4, facadePal: [['#4b90c4', '#2d6a9a'], ['#2d7fb5', '#1c5075']], towerCols: 5, towerRows: 1, awning: '#1f6fa8', themeFn: 'carwash', detailLite: true },
  { id: 'gas', side: 'north', cx: -30, D: 10, H: 4.4, towerH: 6.0, bayOff: 4.6, facadePal: [['#e9e5dc', '#c9c4b8'], ['#d92d2d', '#a51e1e']], towerCols: 5, towerRows: 1, awning: '#b91c1c', themeFn: 'gas', detailLite: true },
  { id: 'factory', side: 'north', cx: -16, D: 20, H: 8.6, towerH: 11.5, bayOff: 4.6, facadePal: [['#6c7c90', '#4b596b'], ['#8a5a4a', '#5f3a2e']], towerCols: 5, towerRows: 2, awning: '#f59e0b', themeFn: 'factory', detailLite: true },
  { id: 'office', side: 'north', cx: -2, D: 16, H: 4.9, towerH: 44, facadePal: [['#8fa3bd', '#5f7592'], ['#6c7f9c', '#41546e']], towerCols: 6, towerRows: 13, themeFn: 'office' }
];

async function buildPlayableBuildings(step) {
  for (const spec of PLAYABLE_SPEC) {
    const def = DATA3D.byId[spec.id];
    const W = 12.4, D = spec.D, H = spec.H;
    const side = spec.side, cx = spec.cx, frontZ = side === 'south' ? FRONT_Z : -FRONT_Z;
    const rotY = side === 'north' ? Math.PI : 0;
    const b = {
      id: def.id, def, side, cx, frontZ, rotY, W, D, H, owned: false,
      interior: new T.Group(), forSale: [], anim: [], lineCars: null, robots: null,
      empNpcs: [], empSig: '', custNpcs: [], custTimer: rand(0, 3), far: true, doorU: 0, tube: null
    };
    b.interior.position.set(cx, GROUND, frontZ);
    b.interior.rotation.y = rotY;
    scene.add(b.interior);
    // interior + facade shell + furnishing
    INT[spec.themeFn](b);
    // ---- Bilvask: reparationsstation / værksted (E ved den orange ring foran motoren) ----
    if (b.repairSpot) {
      const rp = b.repairSpot; const wr = new T.Group(); const ringM = MB('#ffb347', { transparent: true, opacity: 0.85 }); const ring = new T.Mesh(new T.TorusGeometry(0.55, 0.035, 6, 24), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.035; wr.add(ring); wr.position.set(rp.x, 0, rp.z); b.interior.add(wr);
      b.repairRing = { group: wr, mat: ringM, x: rp.x, z: rp.z };
      b.repairInteract = addInteractable({
        building: b, lx: rp.x, ly: 1.2, lz: rp.z, radius: 3.0, tag: 'repair',
        prompt: function () { return W3D.hooks.getRepairPrompt ? W3D.hooks.getRepairPrompt() : null; },
        action: function () { if (W3D.hooks.doRepair) W3D.hooks.doRepair(); }
      });
    }
    // ---- personalerum (kun for medarbejdere) + fysisk lagerområde med hylder/paller ----
    const bp = b.workSpots && b.workSpots.break;
    b.staffZones = bp ? [{ x0: bp.x - 1.6, x1: bp.x + 1.6, z0: bp.z - 1.6, z1: bp.z + 1.6, label: 'Personalerum' }] : [];
    buildStockBay(b, spec.bayOff != null ? spec.bayOff : -4.6);
    // ---- tower above ground floor (exterior upper storeys) ----
    const towerY0 = H + 0.25, towerH = Math.max(towerY0 + 0.5, spec.towerH);
    const upH = towerH - towerY0;
    if (upH > 0.4) {
      const rows = Math.max(1, Math.round(upH / 3.1));
      const cols = spec.towerCols;
      let pal = spec.facadePal;
      let tint = '#ffffff';
      if (spec.towerGlass) { pal = [['#3c7fb5', '#15395c'], ['#255f8f', '#0e2c4a']]; tint = '#dff2ff'; }
      const tex = facadeTexture(Math.round(def.price % 99991) + 31, { cols, rows, litProb: spec.towerGlass ? 0.34 : 0.26, pal });
      const sm = new T.MeshStandardMaterial({ map: tex, roughness: spec.towerGlass ? 0.25 : 0.8, metalness: spec.towerGlass ? 0.45 : 0.05, color: tint });
      const rm = new T.MeshStandardMaterial({ map: TEX.roof, roughness: 0.95 });
      const boxM = new T.Mesh(new T.BoxGeometry(W, upH, D), [sm, sm, rm, rm, sm, sm]);
      // place tower in world coords aligned with interior footprint
      const c = localToWorld(b, 0, D / 2);
      boxM.position.set(c.x, towerY0 + upH / 2 + GROUND, c.z);
      boxM.rotation.y = rotY; boxM.castShadow = true;
      scene.add(boxM); b.towerMesh = boxM;
      // roof parapet & props
      const par = new T.Mesh(new T.BoxGeometry(W + 0.3, 0.5, D + 0.3), M('#5b636e')); par.position.set(c.x, towerH + GROUND + 0.2, c.z); par.rotation.y = rotY; scene.add(par);
      const rng = mulberry(Math.round(def.price % 7919) + 11);
      if (spec.id !== 'bank' && spec.id !== 'carwash' && spec.id !== 'gas' && spec.id !== 'factory') { const wt = mkWaterTower(); wt.position.set(c.x - 2 + rng() * 4, towerH + GROUND + 0.4, c.z + (rng() - 0.5) * 4); wt.rotation.y = rotY; scene.add(wt); }
      for (let i = 0; i < 2; i++) { const ac = mkACUnit(); ac.scale.setScalar(1 + i * 0.3); ac.position.set(c.x + (rng() - 0.5) * 5, towerH + GROUND + 0.42, c.z + (rng() - 0.5) * 5); ac.rotation.y = rotY; scene.add(ac); }
      if (spec.id === 'tech' || spec.id === 'office' || spec.id === 'bank') { const ah = spec.id === 'tech' ? 12 : 7; const ant = new T.Mesh(new T.CylinderGeometry(0.1, 0.22, ah, 6), M('#5b636e')); ant.position.set(c.x, towerH + GROUND + ah / 2 + 0.4, c.z); scene.add(ant); const bc = new T.Mesh(new T.SphereGeometry(0.22, 8, 6), MB('#ff4040')); bc.position.set(c.x, towerH + GROUND + ah + 0.5, c.z); scene.add(bc); }
    }
    // roof slab closing top of interior (visible from above only) - skip
    // work station interactable at counterFront (ikke for Bilvask – der tjener man penge pr. bil, ikke ved at trykke på en knap)
    if (!def.noManual) {
      const wi = b.workSpots && b.workSpots.counterFront ? b.workSpots.counterFront : { x: 0, z: 2.2, rot: 0 };
      const wr = new T.Group(); const ringM = MB('#ffd45e', { transparent: true, opacity: 0.85 }); const ring = new T.Mesh(new T.TorusGeometry(0.55, 0.035, 6, 24), ringM); ring.rotation.x = Math.PI / 2; ring.position.y = 0.035; wr.add(ring); wr.position.set(wi.x, 0, wi.z); b.interior.add(wr);
      b.workRing = { group: wr, mat: ringM, x: wi.x, z: wi.z };
      b.workInteract = addInteractable({
        building: b, lx: wi.x, ly: 1.15, lz: wi.z, radius: 2.7, tag: 'work',
        prompt: function () { return W3D.hooks.getWorkPrompt ? W3D.hooks.getWorkPrompt(b.def.id) : null; },
        action: function () { if (W3D.hooks.doManualWork) W3D.hooks.doManualWork(b.def.id); }
      });
    } else { b.workRing = null; b.workInteract = null; }
    W3D.buildings[def.id] = b; W3D.buildingList.push(b);
    await step(48 + W3D.buildingList.length * 2.7, 'Indretter ' + def.name + ' …');
  }
  // set ownership visuals after creation (from game state later)
}

// Apply owned/unowned look (called on purchase and at boot)
W3D.setOwned = function (id, owned) {
  const b = W3D.buildings[id]; if (!b) return;
  b.owned = !!owned;
  b.forSale.forEach((c) => { c.visible = !owned; });
  if (b.doorCover) b.doorCover.visible = !owned;
  if (b.doorPoster) b.doorPoster.visible = !owned;
  if (b.signMat) {
    b.signMat.map = owned ? ((b.premium && b.signPremiumTex) ? b.signPremiumTex : b.signOwnedTex) : (b.signMat.userData.texSale || (b.signMat.userData.texSale = b.signMat.map));
    b.signMat.needsUpdate = true;
  }
  if (!owned) { /* ensure closed */ }
};
// Premium-opgradering af Bilvask: guld/neon-interiør, rød løber, lysekrone, VIP-hjørne og PREMIUM-skilt (usynligt som standard)
W3D.setCarwashPremium = function (on) {
  const b = W3D.buildings.carwash; if (!b) return;
  b.premium = !!on;
  if (b.premiumGroup) b.premiumGroup.visible = !!on;
  if (b.signMat) {
    b.signMat.map = b.owned ? ((b.premium && b.signPremiumTex) ? b.signPremiumTex : b.signOwnedTex) : (b.signMat.userData.texSale || b.signMat.map);
    b.signMat.needsUpdate = true;
  }
};

/* ============================== STREET PROPS ========================== */
function buildStreetProps() {
  function put(obj, x, y, z, ry, s) { obj.position.set(x, y != null ? y : GROUND, z); if (ry) obj.rotation.y = ry; if (s) obj.scale.setScalar(s); scene.add(obj); return obj; }
  // Trees
  for (const [x, z] of [[-58.5, 9.3], [4.0, 9.2], [21.0, 9.1], [41.5, 9.2], [-36.4, -9.4], [20.6, -9.3], [41.2, -9.3], [-52.6, -9.4]]) {
    put(mkTree(0.95 + (Math.abs(x) % 5) * 0.05), x, GROUND, z, 0, 1);
    addCollider(x - 0.35, x + 0.35, z - 0.35, z + 0.35, { tag: 'prop' });
  }
  // Hydrants
  for (const [x, z] of [[-43.2, 8.5], [8.7, 8.5], [55.5, 8.5], [-26.6, -8.5], [13.6, -8.5], [64.8, -8.5]]) { put(mkHydrant(), x, GROUND, z, 0, 1); addCollider(x - 0.22, x + 0.22, z - 0.22, z + 0.22, { tag: 'prop' }); }
  // Trash cans
  for (const [x, z] of [[-46.0, 12.4], [-17.5, 12.3], [-1.5, 12.3], [15.5, 12.3], [51.5, 12.3], [-33.5, -12.3], [-20.5, -12.2], [9.5, -12.3], [18.5, -12.3], [58.5, -12.3]]) { put(mkTrashCan('#3f4a5a'), x, GROUND, z, 0, 1); addCollider(x - 0.24, x + 0.24, z - 0.24, z + 0.24, { tag: 'prop' }); }
  // Benches
  for (const [x, z, ry] of [[-60.2, 12.35, Math.PI], [-11.8, 12.45, Math.PI], [27.5 + 1.7, 12.4, Math.PI], [18.5, -12.45, 0], [55.0, -12.4, 0], [-27.5, 12.2, Math.PI]]) { put(mkBenchStreet(), x, GROUND, z, ry, 1); addCollider(x - 0.95, x + 0.95, z - 0.35, z + 0.35, { tag: 'prop' }); }
  // Bus stop shelter on south sidewalk between pizza & grocery (x≈-28)
  put(mkBusStop(), -28.2, GROUND, 12.15, Math.PI, 0.95);
  addCollider(-30.2, -26.2, 11.6, 12.6, { tag: 'prop' });
  // Subway entrance (north sidewalk near corner)
  const sub = mkSubwayEntrance(); put(sub, 22.3, GROUND, -10.9, 0, 1); addCollider(21.1, 23.5, -12.6, -9.3, { tag: 'prop' });
  // News boxes & mailbox
  put(mkNewsBox('#b91c1c'), -12.6, GROUND, 8.45, Math.PI, 1); addCollider(-12.9, -12.3, 8.15, 8.75, { tag: 'prop' });
  put(mkNewsBox('#1d4ed8'), -12.0, GROUND, 8.45, Math.PI, 1); addCollider(-12.3, -11.7, 8.15, 8.75, { tag: 'prop' });
  put(mkNewsBox('#f59e0b'), 23.4, GROUND, 8.5, Math.PI, 1); addCollider(23.1, 23.7, 8.2, 8.8, { tag: 'prop' });
  put(mkMailbox(), 18.6, GROUND, -12.2, 0, 1); addCollider(18.3, 18.9, -12.5, -11.9, { tag: 'prop' });
  // Parking meters along curbs
  for (const x of [-64, -55, -41, -32.5, -23, -14.5, -7, 1, 8, 16, 19.5, 43, 52, 58, 66]) { put(mkParkingMeter(), x, GROUND, 8.38, 0, 1); addCollider(x - 0.1, x + 0.1, 8.28, 8.48, { tag: 'prop', small: true }); }
  for (const x of [-62, -49.5, -39.5, -34, -21, -11.5, -5.5, 2.5, 9.5, 16.5, 43.5, 51, 57.5, 65]) { put(mkParkingMeter(), x, GROUND, -8.38, Math.PI, 1); addCollider(x - 0.1, x + 0.1, -8.48, -8.28, { tag: 'prop', small: true }); }
  // Bikes near poles
  for (const [x, z, ry] of [[-15.5, 12.2, 0.2], [-15.0, 12.25, -0.1], [3.2, -12.2, 0.1], [50.5, 12.2, 0.3]]) { put(mkBike(), x, GROUND, z, Math.PI / 2 + ry, 1); }
  // Dumpsters in the alleys between buildings
  for (const [x, z, ry] of [[-26.2, 12.3, 0.06], [3.9, 12.2, -0.05], [19.4, 12.3, 0.04], [-50.8, -12.4, 0.04], [19.6, -12.3, -0.04]]) { put(mkDumpster(), x, GROUND, z, ry, 0.95); addCollider(x - 1.05, x + 1.05, z - 0.6, z + 0.6, { tag: 'prop' }); }
  // Construction company: crane + unfinished tower behind the building, fenced material yard visual
  {
    const crane = mkCrane(); put(crane, -60.5, GROUND, -30.5, 0.5, 1); W3D.crane = crane;
    const ut = mkTower(-52.5, -31.5, 12, 12, 22, 888, { detail: false, tex: facadeTexture(888, { cols: 3, rows: 9, litProb: 0.05, pal: [['#9a9d9f', '#7a7d80']] }) });
    // scaffolding poles on construction building upper facade
    for (let i = 0; i < 4; i++) { const p = new T.Mesh(new T.CylinderGeometry(0.05, 0.05, 6.4, 6), M('#f59e0b', { roughness: 0.5, metalness: 0.4 })); p.position.set(-62.5 + i * 3.1, 3.4, -12.55); scene.add(p); }
    for (const y of [4.6, 6.2]) { const pl = new T.Mesh(new T.BoxGeometry(10.2, 0.08, 0.7), M('#b08a5a', { roughness: 0.9 })); pl.position.set(-57.9, y, -12.55); scene.add(pl); }
  }
  // Gas station forecourt: canopy, pumps, price totem, air station in front of kiosk (on sidewalk zone x -36.2..-23.8)
  {
    const gx = -30;
    // forecourt slab on sidewalk
    const slab = new T.Mesh(new T.BoxGeometry(11.6, 0.03, 4.4), M('#6f7680', { roughness: 0.6 })); slab.position.set(gx, GROUND + 0.016, -10.6); slab.receiveShadow = true; scene.add(slab);
    // canopy
    const can = new T.Group();
    can.add(box(11.0, 0.34, 4.2, M('#f1f3f6', { roughness: 0.5 }), 0, 0, 0)); can.add(box(11.05, 0.18, 4.25, M('#d92d2d', { roughness: 0.5 }), 0, -0.12, 0));
    for (let i = 0; i < 4; i++) for (const sz of [-1.5, 1.5]) can.add(box(1.6, 0.04, 0.32, MB('#f4fbff'), -3.9 + i * 2.6, -0.26, sz));
    const cs = planeMesh(3.6, 0.34, MB('#ffffff', { map: textTexture('GAS · 24 HOURS', { w: 512, h: 64, bg: '#d92d2d', fg: '#ffffff', size: 40 }) }), 0, 0.0, 2.14); can.add(cs);
    can.position.set(gx, GROUND + 4.5, -10.6); scene.add(can);
    for (const px of [gx - 4.8, gx + 4.8]) { const col = new T.Mesh(new T.BoxGeometry(0.34, 4.4, 0.34), M('#f1f3f6', { roughness: 0.5 })); col.position.set(px, GROUND + 2.2, -10.6); scene.add(col); addCollider(px - 0.25, px + 0.25, -10.85, -10.35, { tag: 'prop' }); }
    // pump islands
    for (const px of [gx - 2.4, gx + 0.4]) {
      const isl = new T.Mesh(new T.BoxGeometry(3.0, 0.16, 1.0), M('#9aa1aa', { roughness: 0.7 })); isl.position.set(px, GROUND + 0.08, -10.6); scene.add(isl);
      for (const dx of [-0.7, 0.7]) {
        const pump = new T.Group(); pump.add(box(0.5, 1.5, 0.42, M('#f1f3f6', { roughness: 0.4, metalness: 0.2 }), 0, 0.75 + 0.16, 0)); pump.add(box(0.36, 0.3, 0.44, M('#1f2937'), 0, 1.42, 0)); pump.add(box(0.3, 0.16, 0.03, MB('#5ef0c0'), 0, 1.25, 0.22)); pump.add(box(0.5, 0.2, 0.44, M('#d92d2d', { roughness: 0.5 }), 0, 0.92, 0));
        pump.position.set(px + dx, GROUND, -10.6); scene.add(pump);
      }
      addCollider(px - 1.5, px + 1.5, -11.15, -10.05, { tag: 'prop' });
    }
    // price totem
    const pole = new T.Mesh(new T.BoxGeometry(0.24, 4.2, 0.24), M('#c3ccd8', { metalness: 0.5, roughness: 0.4 })); pole.position.set(gx - 5.4, GROUND + 2.1, -8.75); scene.add(pole);
    const board = new T.Group(); board.add(box(1.3, 1.7, 0.22, M('#111827', { roughness: 0.5 }), 0, 0, 0)); board.add(planeMesh(1.2, 1.55, MB('#ffffff', { map: textTexture('GAS', { w: 256, h: 320, bg: '#111827', fg: '#ffd23f', size: 60, sub: 'REG  $3.49\nPLUS $3.79\nDIESEL $4.19\n★ 24 HOURS ★', subColor: '#ff6b6b', border: '#d92d2d' }) }), 0, 0, 0.12));
    board.position.set(gx - 5.4, GROUND + 4.2, -8.75); scene.add(board); addCollider(gx - 5.55, gx - 5.25, -8.9, -8.6, { tag: 'prop' });
    // air & water station
    const air = new T.Group(); air.add(box(0.6, 1.2, 0.5, M('#1d4ed8', { roughness: 0.5 }), 0, 0.6, 0)); air.add(cyl(0.06, 0.06, 0.5, M('#111827'), 0.2, 1.2, 0, 6)); air.position.set(gx + 5.3, GROUND, -10.6); scene.add(air); addCollider(gx + 4.95, gx + 5.65, -10.9, -10.3, { tag: 'prop' });
    // trash can & bucket
    put(mkTrashCan('#475569'), gx - 4.3, GROUND, -12.3, 0, 1); addCollider(gx - 4.55, gx - 4.05, -12.55, -12.05, { tag: 'prop' });
  }
  // Car wash exterior: vacuum stations, puddles outside, bollards, price sign
  {
    const gx = -44;
    for (const vx of [gx + 4.0, gx + 5.2]) {
      const v = new T.Group(); v.add(cyl(0.24, 0.28, 0.6, M('#d92d2d', { roughness: 0.5 }), 0, 0.46, 0, 14)); v.add(cyl(0.2, 0.24, 0.14, M('#1f2937'), 0, 0.84, 0, 14)); v.add(box(0.5, 0.05, 0.05, M('#111827'), 0.5, 1.0, 0));
      v.position.set(vx, GROUND, -8.9); scene.add(v); addCollider(vx - 0.35, vx + 0.35, -9.25, -8.55, { tag: 'prop' });
      const sign = planeMesh(0.6, 0.3, MB('#ffffff', { map: textTexture('STØVSUG $5', { w: 256, h: 64, bg: '#f59e0b', fg: '#111827', size: 34 }) }), vx, GROUND + 1.9, -8.9); scene.add(sign);
    }
    const puddleM = new T.MeshStandardMaterial({ color: '#3f7ea8', roughness: 0.1, metalness: 0.5, transparent: true, opacity: 0.45 });
    for (const [px, pz, r] of [[gx - 3, -10.5, 1.8], [gx + 1, -9.8, 1.3], [gx + 3.5, -11.4, 1.6]]) { const pd = new T.Mesh(new T.CircleGeometry(1, 18), puddleM); pd.rotation.x = -Math.PI / 2; pd.scale.set(r, r * 0.55, 1); pd.position.set(px, GROUND + 0.022, pz); scene.add(pd); }
    // bollards in front of garage
    // pullerter placeret uden for kørebanen ind til porten (banen ligger omkring gx+0,65)
    for (const bx of [gx - 5.0, gx - 2.5, gx + 3.5, gx + 5.2]) { const bo = new T.Mesh(new T.CylinderGeometry(0.12, 0.14, 0.75, 10), M('#f59e0b', { roughness: 0.5 })); bo.position.set(bx, GROUND + 0.375, -9.6); scene.add(bo); addCollider(bx - 0.16, bx + 0.16, -9.76, -9.44, { tag: 'prop' }); }
  }
  // Factory exterior: loading dock edge / bollards / barrels near door
  for (const bx of [-21.2, -18.6, -13.4, -10.8]) { const bo = new T.Mesh(new T.CylinderGeometry(0.13, 0.15, 0.8, 10), M('#f59e0b', { roughness: 0.5 })); bo.position.set(bx, GROUND + 0.4, -9.75); scene.add(bo); addCollider(bx - 0.18, bx + 0.18, -9.93, -9.57, { tag: 'prop' }); }
}

/* ============================== LAMPS ================================= */
function buildStreetLamps() {
  const southX = [-64, -37.5, -21.5, -10.5, 6.2, 22.5, 45.5, 66];
  const northX = [-64.5, -38.2, -24.5, -9.2, 4.8, 18.8, 44.6, 65.5];
  for (const x of southX) { const l = mkStreetLamp(); l.position.set(x, GROUND, 7.55); l.rotation.y = Math.PI; scene.add(l); W3D.lamps.push({ x, z: 7.55 - 0.9, bulb: l.userData.bulb, head: l }); addCollider(x - 0.16, x + 0.16, 7.38, 7.72, { tag: 'prop', small: true }); }
  for (const x of northX) { const l = mkStreetLamp(); l.position.set(x, GROUND, -7.55); l.rotation.y = 0; scene.add(l); W3D.lamps.push({ x, z: -7.55 + 0.9, bulb: l.userData.bulb, head: l }); addCollider(x - 0.16, x + 0.16, -7.72, -7.38, { tag: 'prop', small: true }); }
  // pool of 5 real point lights repositioned to nearest lamps
  for (let i = 0; i < 6; i++) { const pl = new T.PointLight(0xffd9a0, 0, 26, 1.6); scene.add(pl); streetLampLights.push(pl); }
  // warm fairy-light glow over the lemonade stand at night
  W3D.standLight = new T.PointLight(0xffdca0, 0, 11, 1.5);
  W3D.standLight.position.set(STAND_X, 2.35, 10.9); scene.add(W3D.standLight);
  // traffic signal posts
  W3D.signals = [];
  function signalPost(x, z, faceRotY) {
    const g = new T.Group();
    const pole = new T.Mesh(new T.CylinderGeometry(0.09, 0.12, 4.8, 8), M('#1f2937', { roughness: 0.5, metalness: 0.5 })); pole.position.y = 2.4; g.add(pole);
    const head = new T.Group(); head.position.set(0, 4.2, 0.25); g.add(head);
    head.add(box(0.42, 1.15, 0.3, M('#111827', { roughness: 0.55 }), 0, 0, 0));
    const cols = ['#ff3b3b', '#ffd23f', '#3ddc84']; const lamps = [];
    for (let i = 0; i < 3; i++) { const mat = new T.MeshBasicMaterial({ color: cols[i], toneMapped: false }); const l = sph(0.11, mat, 0, 0.36 - i * 0.36, 0.17, 10); head.add(l); lamps.push({ mesh: l, mat, on: cols[i] }); }
    g.position.set(x, GROUND, z); g.rotation.y = faceRotY; scene.add(g);
    addCollider(x - 0.18, x + 0.18, z - 0.18, z + 0.18, { tag: 'prop', small: true });
    return lamps;
  }
  // eastbound signal (faces west, toward +x moving cars) at far side of intersection: at x=39.9, z=7.6, facing −x → rotation.y = -PI/2? Head at local +z (0.25) → faces +z. rotate so +z → −x: rotY = -π/2 (since +z rotated by -90° → -x ✓)
  for (const [x, z] of [[40.0, 7.3], [40.0, 5.0]]) W3D.signals.push(...signalPost(x, z, -Math.PI / 2)); // eastbound heads (share state)
  for (const [x, z] of [[26.0, -7.3], [26.0, -5.0]]) W3D.signals.push(...signalPost(x, z, Math.PI / 2)); // westbound heads (facing +x)
  // pedestrian poles at corners (visual)
  for (const [x, z] of [[25.6, 8.6], [40.4, 8.6], [25.6, -8.6], [40.4, -8.6]]) { const p = new T.Mesh(new T.CylinderGeometry(0.07, 0.09, 3.0, 8), M('#1f2937', { metalness: 0.5, roughness: 0.5 })); p.position.set(x, GROUND + 1.5, z); scene.add(p); addCollider(x - 0.14, x + 0.14, z - 0.14, z + 0.14, { tag: 'prop', small: true }); }
  W3D.ewHeads = W3D.signals.slice(0, 6); // eastbound signals
  W3D.wbHeads = W3D.signals.slice(6, 12);
}

/* ============================== TRAFFIC =============================== */
const LANES = [
  { z: 2.05, dir: 1 },   // eastbound inner
  { z: 5.0, dir: 1 },    // eastbound outer
  { z: -2.05, dir: -1 }, // westbound inner
  { z: -5.0, dir: -1 }   // westbound outer
];
function buildTraffic() {
  W3D.cars = [];
  const rng = mulberry(5150);
  const span = 170;
  const types = [['taxi', '#ffd23f'], ['taxi', '#ffd23f'], ['sedan', '#c9ced8'], ['sedan', '#b91c1c'], ['sedan', '#1d4ed8'], ['suv', '#334155'], ['suv', '#0f766e'], ['van', '#e2e8f0'], ['truck', '#c2410c'], ['bus', '#2f6fb5'], ['taxi', '#ffd23f'], ['sedan', '#475569']];
  LANES.forEach((lane, li) => {
    const count = li === 3 || li === 1 ? 4 : 3;
    for (let i = 0; i < count; i++) {
      let pool = types.slice();
      if (i === 0 && (li === 0 || li === 2)) pool.unshift(['bus', '#2f6fb5']);
      const [type, col] = pool[Math.floor(rng() * pool.length)];
      const mesh = type === 'taxi' ? mkVehicle('taxi', '#ffd23f') : mkVehicle(type, col);
      mesh.rotation.y = lane.dir > 0 ? 0 : Math.PI;
      scene.add(mesh);
      const len = mesh.userData.len;
      W3D.cars.push({
        mesh, lane: li, z: lane.z, dir: lane.dir, type, len,
        x: -span / 2 + (i + rng() * 0.5) * (span / count), speed: (type === 'bus' || type === 'truck' ? 7.5 : 9.5) + rng() * 2.2, cur: 8
      });
    }
  });
  // parked cars
  W3D.parked = [];
  const pk = [[-63, 1, 'sedan', '#334155'], [-55.5, 1, 'taxi', '#ffd23f'], [-33, 1, 'suv', '#7c2d3a'], [-24.2, 1, 'sedan', '#e2e8f0'], [-17.2, 1, 'van', '#cbd5e1'], [-10.2, 1, 'sedan', '#1e3a8a'], [-2.4, 1, 'suv', '#1f2937'], [15.2, 1, 'sedan', '#b45309'], [50.2, 1, 'van', '#334155'], [57.2, 1, 'sedan', '#e5e7eb'], [64.4, 1, 'suv', '#0f766e'], [-64, -1, 'sedan', '#e5e7eb'], [-50.6, -1, 'van', '#f1f5f9'], [-39.8, -1, 'taxi', '#ffd23f'], [-23, -1, 'sedan', '#475569'], [-10.4, -1, 'suv', '#1f2937'], [-3.4, -1, 'sedan', '#1565a0'], [4.2, -1, 'truck', '#475569'], [16.2, -1, 'sedan', '#9a3412'], [46.8, -1, 'suv', '#334155'], [54.4, -1, 'sedan', '#b91c1c'], [61.8, -1, 'taxi', '#ffd23f']];
  for (const [x, side, type, col] of pk) {
    if (Math.abs(x - 30) < 6) continue;
    const mesh = type === 'truck' ? mkVehicle('truck', col) : (type === 'taxi' ? mkVehicle('taxi', '#ffd23f') : mkVehicle(type, col));
    const z = side > 0 ? 7.02 : -7.02;
    mesh.position.set(x, 0.0, z); mesh.rotation.y = side > 0 ? 0 : Math.PI; scene.add(mesh);
    const hw = mesh.userData.width / 2 + 0.08, hl = mesh.userData.len / 2 + 0.1;
    addCollider(x - hl, x + hl, z - hw, z + hw, { tag: 'car' });
    W3D.parked.push(mesh);
  }
  // signal state: EW green 16s, yellow 3s, red (cross) 12s
  W3D.signalCycle = 31;
}

W3D.signalState = function (t) {
  const c = t % W3D.signalCycle;
  if (c < 16) return 'green';
  if (c < 19) return 'yellow';
  return 'red';
};
W3D.updateTraffic = function (dt, t) {
  const state = W3D.signalState(t);
  const stopLines = { 1: XS0 - 3.3, '-1': XS1 + 3.3 };
  // signals lamps: upper red, middle yellow, lower green
  const apply = (lamps, st) => lamps.forEach((h, i) => { const on = (st === 'red' && i === 0) || (st === 'yellow' && i === 1) || (st === 'green' && i === 2); h.mat.color.set(on ? h.on : '#1a1d24'); });
  if (W3D.ewHeads) apply(W3D.ewHeads, state);
  if (W3D.wbHeads) apply(W3D.wbHeads, state);
  // group cars by lane to keep distance
  const lanes = [[], [], [], []];
  for (const c of W3D.cars) lanes[c.lane].push(c);
  for (let li = 0; li < 4; li++) {
    const dir = LANES[li].dir, arr = lanes[li];
    arr.sort((a, b) => (a.x - b.x) * dir);
    for (let i = 0; i < arr.length; i++) {
      const c = arr[i];
      let target = c.speed;
      // car ahead
      const ahead = arr[(i + 1) % arr.length];
      let gap = (ahead.x - c.x) * dir; if (gap <= 0) gap += 170;
      const safe = (c.len + ahead.len) / 2 + 3.0 + c.cur * 0.45;
      if (gap < safe) target = Math.min(target, Math.max(0, ahead.cur * 0.92 + (gap - ((c.len + ahead.len) / 2 + 1.6)) * 0.7));
      // traffic light
      if (state !== 'green') {
        const sl = stopLines[dir];
        const dStop = (sl - c.x) * dir; // positive when approaching stop line
        if (dStop > -0.5 && dStop < 26) {
          const brakeDist = (c.cur * c.cur) / (2 * 7.2) + 0.6;
          const mustStop = state === 'red' ? dStop > -0.5 : dStop > brakeDist * 1.5; // on yellow, stop only if can
          if (mustStop) {
            const v = Math.sqrt(Math.max(0, 2 * 6.5 * Math.max(0, dStop - 0.6)));
            target = Math.min(target, v);
          }
        }
      }
      // player in lane ahead → brake & honk
      if (W3D.ctx && W3D.ctx.player) {
        const p = W3D.ctx.player;
        const dz = Math.abs(p.z - LANES[li].z);
        if (dz < 1.5 && p.y < 1.5) {
          const dP = (p.x - c.x) * dir;
          if (dP > 0 && dP < 14) {
            target = Math.min(target, Math.max(0, (dP - 3.0) * 0.9));
            if (dP < 7 && c.cur < 1 && !c.honked) { c.honked = true; W3D.hooks.horn && W3D.hooks.horn(Math.max(0, 1 - dP / 12)); setTimeout(() => { c.honked = false; }, 2500); }
          }
        }
      }
      // accelerate / brake smoothly
      const acc = target > c.cur ? 3.2 : 9.0;
      c.cur += Math.sign(target - c.cur) * Math.min(Math.abs(target - c.cur), acc * dt);
      c.x += dir * c.cur * dt;
      // wrap
      if (c.x > 85) c.x -= 170; else if (c.x < -85) c.x += 170;
      c.mesh.position.set(c.x, 0.0, LANES[li].z);
    }
  }
};

/* ============================== PEDESTRIANS =========================== */
function buildPedestrians() {
  W3D.peds = [];
  const rng = mulberry(7373);
  for (let i = 0; i < 28; i++) {
    const p = makePerson(randomLook());
    p.group.position.set(0, GROUND, 0);
    scene.add(p.group);
    const lane = i % 4; // 0: south curb lane, 1: south inner, 2: north curb, 3: north inner
    const z = lane === 0 ? 8.65 : lane === 1 ? 9.7 : lane === 2 ? -8.65 : -9.7;
    const dir = rng() < 0.5 ? 1 : -1;
    W3D.peds.push({ p, lane, z, dir, speed: 1.1 + rng() * 0.7, x: -72 + rng() * 144, y: GROUND, pause: 0 });
  }
  // static people (bus stop, subway, shop fronts, benches area)
  W3D.statics = [];
  const spots = [[-28.8, 11.85, 0.4], [-27.6, 11.85, -0.3], [21.9, -10.1, Math.PI], [22.9, -10.2, Math.PI * 0.9], [-51.7, 9.35, 0.6], [-9.2, 12.1, Math.PI * 0.9], [51.0, 12.1, 0.2], [17.2, -12.0, 0.3], [59.4, -12.0, -0.4]];
  for (const [x, z, ry] of spots) { const p = makePerson(randomLook()); p.group.position.set(x, GROUND, z); p.group.rotation.y = ry; scene.add(p.group); W3D.statics.push({ p, phase: Math.random() * 6.28 }); }
}

W3D.updatePeds = function (dt, t, ctx) {
  const night = W3D.env.night;
  const rain = W3D.env.rain;
  for (const q of W3D.peds) {
    q.x += q.dir * q.speed * dt * (rain > 0.5 ? 1.15 : 1);
    if (q.x > 78) q.x = -78; else if (q.x < -78) q.x = 78;
    q.y = groundHeightAt(q.x, q.z);
    // avoid walking through the lemonade queue area? small sidestep: skip
    q.p.group.position.set(q.x, q.y, q.z);
    q.p.group.rotation.y = q.dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    posePerson(q.p, dt, q.speed, 'stand', t);
  }
  for (const s of W3D.statics) posePerson(s.p, dt, 0, 'stand', t + s.phase);
};

/* ============================== LEMONADE RUNTIME ====================== */
W3D.initLemonade = function () {
  const old = W3D.lemonade;
  if (old) {
    for (const c of old.customers || []) if (c.p && c.p.group && c.p.group.parent) scene.remove(c.p.group);
    if (old.seller && old.seller.group && old.seller.group.parent) scene.remove(old.seller.group);
    if (old.maker && old.maker.p && old.maker.p.group && old.maker.p.group.parent) scene.remove(old.maker.p.group);
    if (old.cleaner && old.cleaner.p && old.cleaner.p.group && old.cleaner.p.group.parent) scene.remove(old.cleaner.p.group);
  }
  W3D.lemonade = { customers: [], seller: null, maker: null, cleaner: null, sigSeller: false, sigMaker: false, sigCleaner: false, spawnTimer: 0.5, autoTimer: 0 };
  W3D.resetKit();
};
W3D.spawnLemonadeCustomer = function () {
  const st = W3D.stand; const L = W3D.lemonade;
  if (L.customers.length >= 3) return;
  const person = makePerson(randomLook());
  const fromLeft = Math.random() < 0.5;
  const sp = fromLeft ? st.spawnLeft : st.spawnRight;
  person.group.position.set(sp.x, GROUND, sp.z); scene.add(person.group);
  L.customers.push({ p: person, name: pickName(), x: sp.x, z: sp.z, state: 'arrive', idx: L.customers.length, side: fromLeft ? 1 : -1, wait: 0, served: false, rot: Math.PI / 2 });
};
W3D.serveLemonadeCustomer = function () {
  const L = W3D.lemonade;
  const c = L.customers.find((q) => q.state === 'queue' && q.idx === 0);
  if (!c) return false;
  c.state = 'leave-served'; c.wait = 0;
  return true;
};
W3D.updateLemonade = function (dt, t, ctx) {
  const st = W3D.stand, L = W3D.lemonade; if (!st || !L) return;
  const open = !!ctx.lemonadeOpen;
  const sellerHired = ctx.unlocked && ctx.lemonadeStaff && ctx.lemonadeStaff.seller > 0;
  const makerHired = ctx.unlocked && ctx.lemonadeStaff && ctx.lemonadeStaff.maker > 0;
  const cleanerHired = ctx.unlocked && ctx.lemonadeStaff && ctx.lemonadeStaff.cleaner > 0;
  // rengøringsmedarbejder (fast plads nr. 1) – går rundt om boden og gør rent
  if (cleanerHired !== L.sigCleaner) {
    L.sigCleaner = cleanerHired;
    if (cleanerHired) {
      const p = makePerson({ shirt: '#2f6f8f', pants: '#1e293b', hat: 'cap', accent: '#9adcff', hatColor: '#2f6f8f', scale: 0.98 });
      const pts = st.cleanerPoints || [{ x: st.x - 2.6, z: 10.6 }]; const cp = pts[0];
      p.group.position.set(cp.x, groundHeightAt(cp.x, cp.z), cp.z); scene.add(p.group);
      L.cleaner = { p, seg: 1, wait: 0 }; L.cleanerName = pickName();
    } else { if (L.cleaner) scene.remove(L.cleaner.p.group); L.cleaner = null; }
  }
  if (L.cleaner) {
    const cl = L.cleaner; const pts = st.cleanerPoints || [{ x: st.x - 2.6, z: 10.6 }, { x: st.x + 2.6, z: 10.6 }];
    const tgt = pts[cl.seg % pts.length]; const gp = cl.p.group;
    const dx = tgt.x - gp.position.x, dz = tgt.z - gp.position.z; const d = Math.hypot(dx, dz);
    if (open) {
      if (d > 0.14) { const sp = 0.8; gp.position.x += (dx / d) * sp * dt; gp.position.z += (dz / d) * sp * dt; gp.position.y = groundHeightAt(gp.position.x, gp.position.z); gp.rotation.y = Math.atan2(dx, dz); posePerson(cl.p, dt, sp, 'clean', t); }
      else { cl.wait -= dt; gp.rotation.y = Math.atan2(dx, dz); posePerson(cl.p, dt, 0, 'clean', t); if (cl.wait <= 0) { cl.seg = (cl.seg + 1) % pts.length; cl.wait = 2.6; } }
    } else posePerson(cl.p, dt, 0, 'stand', t);
  }
  // seller & maker persons
  if (sellerHired !== L.sigSeller) {
    L.sigSeller = sellerHired;
    if (sellerHired) { const p = makePerson({ shirt: '#ffd23f', pants: '#3b4252', hat: 'visor', accent: '#ffffff', hairLong: Math.random() < 0.5, hatColor: '#ffd23f', scale: 1.02 }); p.group.position.set(st.sellerSpot.x, GROUND, st.sellerSpot.z); p.group.rotation.y = Math.PI; scene.add(p.group); L.seller = p; L.sellerName = pickName(); }
    else { if (L.seller) scene.remove(L.seller.group); L.seller = null; }
  }
  if (makerHired !== L.sigMaker) {
    L.sigMaker = makerHired;
    if (makerHired) { const p = makePerson({ shirt: '#fff3d6', pants: '#3b4252', hat: 'cap', accent: '#ffd23f', hatColor: '#ffd23f', scale: 1.0 }); p.group.position.set(st.makerPoints[0].x, GROUND, st.makerPoints[0].z); scene.add(p.group); L.maker = { p, seg: 1, wait: 0 }; L.makerName = pickName(); }
    else { if (L.maker) scene.remove(L.maker.p.group); L.maker = null; }
  }
  if (L.seller) {
    L.sellerServeT = Math.max(0, (L.sellerServeT || 0) - dt); // kort "rækker glasset videre"-bevægelse, når sælgeren har solgt
    L.seller.group.position.set(st.sellerSpot.x, GROUND, st.sellerSpot.z); L.seller.group.rotation.y = Math.PI;
    posePerson(L.seller, dt, 0, open ? (L.sellerServeT > 0 ? 'lift' : 'counter') : 'stand', t);
  }
  if (L.maker) {
    // Produktionsmedarbejderen står bag disken ved den blender, der er i brug (blender/blænding/hæld op) og arbejder
    const mk = L.maker; const gp = mk.p.group;
    const vbl = (W3D.kit && W3D.kit.view && W3D.kit.view.blenders) || [];
    let act = -1;
    for (let i = 0; i < vbl.length; i++) { const vb = vbl[i]; if (vb.state === 'blending' || vb.pour) { act = i; break; } }
    if (act < 0) for (let i = 0; i < vbl.length; i++) { if (vbl[i].state === 'ready') { act = i; break; } }
    if (act < 0) act = 0;
    const blm = st.blenders && st.blenders[Math.min(act, st.blenders.length - 1)];
    const tx = blm ? blm.x : (st.makerPoints ? st.makerPoints[0].x : st.x - 1);
    const tz = 11.46; // lige bag disken ud for blenderen
    const dx = tx - gp.position.x, dz = tz - gp.position.z; const d = Math.hypot(dx, dz);
    if (open) {
      if (d > 0.12) { const sp = 1.3; gp.position.x += (dx / d) * sp * dt; gp.position.z += (dz / d) * sp * dt; gp.position.y = groundHeightAt(gp.position.x, gp.position.z); gp.rotation.y = Math.atan2(dx, dz); posePerson(mk.p, dt, sp, 'carry', t); }
      else {
        gp.rotation.y = Math.PI; // vendt mod disken/blenderen
        const vb = act >= 0 ? vbl[act] : null; const working = !!(vb && (vb.state === 'blending' || vb.pour || vb.state === 'ready'));
        posePerson(mk.p, dt, 0, working ? 'carry' : 'stand', t);
      }
    } else posePerson(mk.p, dt, 0, 'stand', t);
  }
  // spawn customers when open
  if (open) {
    L.spawnTimer -= dt;
    if (L.spawnTimer <= 0) {
      L.spawnTimer = (2.0 + Math.random() * 2.8) / Math.max(0.4, Math.min(1.7, ctx.lemonadeDemand || 1));
      W3D.spawnLemonadeCustomer();
    }
  }
  // customer movement
  for (let i = L.customers.length - 1; i >= 0; i--) {
    const c = L.customers[i]; const pos = c.p.group.position;
    if (c.state === 'arrive') {
      const slot = st.queueSpots[Math.min(2, c.idx)];
      const dx = slot.x - c.x, dz = slot.z - c.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const sp = 1.55; c.x += (dx / d) * sp * dt; c.z += (dz / d) * sp * dt; c.p.group.rotation.y = Math.atan2(dx, dz); posePerson(c.p, dt, sp, 'stand', t); }
      else { c.state = 'queue'; c.wait = 0; c.p.group.rotation.y = 0; }
      pos.set(c.x, groundHeightAt(c.x, c.z), c.z);
    } else if (c.state === 'queue') {
      const slot = st.queueSpots[Math.min(2, c.idx)];
      const dx = slot.x - c.x, dz = slot.z - c.z, d = Math.hypot(dx, dz);
      if (d > 0.08) { const sp = 1.0; c.x += (dx / d) * sp * dt; c.z += (dz / d) * sp * dt; posePerson(c.p, dt, sp, 'stand', t); }
      else { posePerson(c.p, dt, 0, c.idx === 0 ? 'counter' : 'stand', t); c.p.group.rotation.y = 0; }
      if (c.idx === 0) { c.wait += dt; if (c.wait > (sellerHired ? 34 : 20)) { c.state = 'leave-angry'; c.side = Math.random() < 0.5 ? 1 : -1; } }
      pos.set(c.x, groundHeightAt(c.x, c.z), c.z);
    } else if (c.state === 'leave-served' || c.state === 'leave-angry') {
      c.p.group.rotation.y = c.side > 0 ? Math.PI / 2 : -Math.PI / 2;
      c.x += c.side * 1.5 * dt; c.z += (8.75 - c.z) * Math.min(1, dt * 3);
      posePerson(c.p, dt, 1.5, 'stand', t);
      pos.set(c.x, groundHeightAt(c.x, c.z), c.z);
      if (Math.abs(c.x - st.x) > 30) { scene.remove(c.p.group); L.customers.splice(i, 1); }
    }
  }
  // reindex queue after removals
  let qi = 0;
  for (const c of L.customers) if (c.state === 'queue') c.idx = qi++;
  // (Salgsmedarbejderen betjener ikke længere kunderne gratis: game3d.js sælger kun et færdigt glas fra bakken til kunden, når der er et – og fører pengene ind.)
  // bulbs glow at night
  const glow = 0.35 + W3D.env.night * 0.65;
  st.bulbs.forEach((b, i) => { b.material.color.setRGB(glow, glow * 0.92, glow * 0.68); });
};

/* ============================== NPC DIALOG ============================ */
const NPC_NAMES = ['Maya', 'Oliver', 'Sofia', 'Noah', 'Emilie', 'Lucas', 'Alma', 'Victor', 'Clara', 'Malthe', 'Ida', 'Oscar', 'Freja', 'William', 'Ella', 'Carl', 'Anna', 'Liam', 'Josefine', 'Elias'];
const TALK = {
  counter: ['Velkommen! Hvad kan jeg hjælpe med?', 'God dag! Sig til, hvis du mangler noget.', 'Jeg passer disken – alt kører som det skal.'],
  cook: ['Maden er næsten klar – duften er fantastisk!', 'Vi laver alt fra bunden her i køkkenet.', 'Friske råvarer gør hele forskellen.'],
  oven: ['Hold øje med ovnen – det går stærkt i dag!', 'Denne opskrift har været i familien i generationer.'],
  sink: ['Jeg sørger for, at alt er skinnende rent!', 'Opvasken hobler sig op, men jeg er ved at være der.'],
  clean: ['Undskyld rodet – jeg er lige ved at være færdig!', 'Rent skal der være, når kunderne kommer.', 'En moppe og lidt god musik, så kører det!'],
  carry: ['Jeg sørger for, at hylderne aldrig er tomme.', 'Der er nok at se til i dag!', 'Friske varer hele dagen – det er opskriften.'],
  serve: ['Velbekomme! Sig til, hvis du mangler noget.', 'Jeg har travlt med at betjene gæsterne – nyd aftenen!', 'Dagens ret er virkelig værd at prøve.'],
  type: ['Koden er næsten klar – jeg tester lige!', 'Vi bygger fremtidens produkter her.', 'En mere kop kaffe, så er releasen klar.'],
  patrol: ['Jeg holder øje med, at alt er, som det skal være.', 'Alt er under kontrol her.', 'Rundturen går fint – maskinerne kører!'],
  guard: ['Jeg holder øje med, at alt er, som det skal være.', 'Alt er under kontrol her.', 'Ingen adgang uden aftale – men dig lukker jeg da ind!'],
  manage: ['Som leder sørger jeg for, at holdet arbejder godt sammen.', 'Vi rammer vores mål – hold øje med omsætningen!', 'Et godt team er hele hemmeligheden.'],
  spark: ['Vi får det hele til at køre – bogstaveligt talt!', 'Maskinerne kører, som de skal.', 'Lige et par svejsninger mere, så er den færdig.'],
  spray: ['Vi får det hele til at køre – bogstaveligt talt!', 'Bilen bliver skinnende ren om lidt.', 'Højtryk og sæbe – så er den klaret!'],
  lift: ['Tunge løft – men det er sjovt arbejde!', 'Vi får det hele til at køre – bogstaveligt talt!'],
  stand: ['Hej! God dag til dig.', 'Dejligt vejr i dag, hva?', 'Velkommen – vi er klar til at hjælpe!']
};
const CUST_LINES = ['Det ser lækkert ud – jeg glæder mig!', 'Jeg har hørt meget godt om dette sted.', 'Kan du anbefale noget godt?', 'Wow, hvor er der flot herinde!', 'Jeg kommer her fast – det er altid godt.'];
const LEMON_LINES = ['En iskold lemonade, tak!', 'Mmm, friskpresset – perfekt i dag!', 'Jeg tager en stor, tak!', 'Det dufter skønt af citron!'];
function pickName() { return NPC_NAMES[Math.floor(Math.random() * NPC_NAMES.length)]; }
function talkLines(ws) { return TALK[ws] || TALK.stand; }
W3D.findNpcTalk = function (px, py, pz, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let best = null, bestScore = 0.25;
  function consider(name, sub, wx, wz, wy, lines) {
    const dx = wx - px, dz = wz - pz, d = Math.hypot(dx, dz);
    if (d > 2.6) return;
    if (Math.abs((wy + 1.5) - py) > 2.3) return;
    const dot = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
    if (dot < 0.3) return;
    const score = dot * 2.2 - d * 0.5;
    if (score > bestScore) { bestScore = score; best = { kind: 'npc', name, sub, lines, score }; }
  }
  const inside = W3D.env.inside;
  if (inside) {
    for (const e of inside.empNpcs) { const w = localToWorld(inside, e.p.group.position.x, e.p.group.position.z); consider(e.name, e.role.name, w.x, w.z, GROUND, talkLines(e.ws)); }
    for (const c of inside.custNpcs) { if (c.state === 'leave') continue; const w = localToWorld(inside, c.p.group.position.x, c.p.group.position.z); consider(c.name, 'Kunde', w.x, w.z, GROUND, CUST_LINES); }
  }
  const L = W3D.lemonade;
  if (L) {
    if (L.seller) consider(L.sellerName, 'Salgsmedarbejder', L.seller.group.position.x, L.seller.group.position.z, GROUND, talkLines('counter'));
    if (L.maker) consider(L.makerName, 'Produktionsmedarbejder', L.maker.p.group.position.x, L.maker.p.group.position.z, GROUND, talkLines('carry'));
    for (const c of L.customers) { if (c.state === 'leave-served' || c.state === 'leave-angry') continue; consider(c.name, 'Kunde', c.x, c.z, GROUND, LEMON_LINES); }
  }
  return best;
};

/* ============================== INTERIOR NPC RUNTIME ================== */
function removePersonFromInterior(b, person) { b.interior.remove(person.group); }
function makeUniformLook(role) {
  const u = role.uni || {};
  const r = Math.random;
  return {
    skin: SKIN_TONES[Math.floor(r() * SKIN_TONES.length)], hair: HAIR_COLS[Math.floor(r() * HAIR_COLS.length)],
    shirt: u.shirt || '#3b6ea5', pants: u.pants || '#1f2937', shoes: r() < 0.5 ? '#111827' : '#2b2b2b',
    accent: u.accent || null, hat: u.hat || null, hatColor: u.accent || u.shirt || '#222831', hairLong: r() < 0.35, scale: 0.95 + r() * 0.1
  };
}
function pickSpot(b, ws, role, idx) {
  const wsSpots = b.workSpots || {};
  const arr = wsSpots[ws] || wsSpots[role.id] || b.workSpots.manage || b.workSpots.clean || [{ x: 0, z: 3, rot: 0 }];
  const s = arr[idx % arr.length];
  return { x: s.x, z: s.z, rot: s.rot != null ? s.rot : 0, pause: s.pause };
}
function buildEmployee(b, role, idx, rec) {
  const uni = role.uni || {};
  const wanted = (rec && rec.task) || uni.ws || 'stand';
  const ws = (b.workSpots && b.workSpots[wanted]) ? wanted : (uni.ws || 'stand');
  const p = makePerson(makeUniformLook(role));
  b.interior.add(p.group);
  const emp = { id: rec ? rec.id : '', name: (rec && rec.name) || pickName(), role, ws, p, behavior: 'stay', action: 'stand', pts: [], seg: 0, mode: 'work', timer: 0, breakTimer: 12 + Math.random() * 16, pos: { x: 0, z: 2 } };
  if (ws === 'carry' || ws === 'serve' || ws === 'clean' || ws === 'patrol' || ws === 'guard' || ws === 'manage') {
    let arr = b.workSpots[ws];
    if (ws === 'manage' && (!arr || !arr.length)) arr = b.workSpots.patrol;
    if (!arr || !arr.length) arr = [pickSpot(b, ws, role, idx)];
    emp.behavior = 'loop'; emp.pts = arr.map((s) => ({ x: s.x, z: s.z, rot: s.rot != null ? s.rot : 0, pause: s.pause }));
    emp.seg = idx % emp.pts.length;
    emp.action = ws === 'carry' ? 'carry' : ws === 'serve' ? 'serve' : ws === 'clean' ? 'clean' : ws === 'guard' ? 'guard' : ws === 'manage' ? 'manage' : (ws === 'patrol' ? (uni.walk || 'stand') : 'stand');
    emp.pauseAction = ws === 'manage' ? 'manage' : ws === 'guard' ? 'guard' : ws === 'patrol' ? (uni.pause || 'cook') : emp.action;
    emp.speed = ws === 'clean' ? 0.6 : ws === 'carry' ? 0.95 : ws === 'serve' ? 1.2 : 1.05;
  } else {
    const s = pickSpot(b, ws, role, idx);
    emp.pos = { x: s.x, z: s.z }; emp.rot = s.rot * DEG;
    emp.action = (ws === 'stand' ? 'stand' : ws);
    emp.pauseAction = emp.action;
  }
  p.group.position.set(emp.pos.x, 0, emp.pos.z); p.group.rotation.y = emp.rot || 0;
  return emp;
}
function syncEmployees(b, ctx) {
  const want = [];
  if (b.owned && ctx.unlocked && ctx.open[b.id]) {
    const list = (ctx.activeStaff && ctx.activeStaff[b.id]) || [];
    if (list.length) {
      for (const e of list) { const role = b.def.roles.find((r) => r.id === e.roleId); if (role) want.push({ rec: e, role }); }
    } else if (!ctx.activeStaff) {
      const st = ctx.staff[b.id] || {};
      for (const r of b.def.roles) { const n = Math.min(st[r.id] || 0, 2); for (let i = 0; i < n; i++) want.push({ rec: { id: r.id + ':' + i, roleId: r.id, task: r.uni.ws }, role: r }); }
    }
  }
  const capped = want.slice(0, 14);
  const sig = capped.map((w) => (w.rec.id || '') + '|' + w.role.id + '|' + (w.rec.task || '') + '|' + (w.rec.name || '')).join(',');
  if (sig === b.empSig) return;
  b.empSig = sig;
  for (const e of b.empNpcs) b.interior.remove(e.p.group);
  b.empNpcs = [];
  if (!capped.length) return;
  const counts = {};
  for (const w of capped) {
    const rid = w.role.id; counts[rid] = (counts[rid] || 0) + 1;
    const emp = buildEmployee(b, w.role, counts[rid] - 1, w.rec);
    if (emp.behavior === 'stay' && counts[rid] > 1) { emp.pos.x += (counts[rid] - 1) * 0.55 * -1; emp.rot += 0.25 * (counts[rid] - 1); emp.p.group.position.set(emp.pos.x, 0, emp.pos.z); emp.p.group.rotation.y = emp.rot; }
    b.empNpcs.push(emp);
  }
}
function inStaffZone(b, x, z) {
  if (!b.staffZones) return false;
  for (const zn of b.staffZones) if (x > zn.x0 && x < zn.x1 && z > zn.z0 && z < zn.z1) return true;
  return false;
}
function updateEmployee(b, e, dt, t) {
  const g = e.p.group;
  posePerson(e.p, dt, 0, e.action, t);
  if (e.behavior === 'stay') {
    // occasional short walk down the counter line & breaks
    e.breakTimer -= dt;
    if (e.mode === 'work') {
      e.p.group.rotation.y = e.rot;
      posePerson(e.p, dt, 0, e.pauseAction, t);
      if (e.breakTimer <= 0 && b.workSpots.break && !(e.role && e.role.id === 'maintenance')) { // mekanikeren bliver ved liften
        e.mode = 'tobreak'; e.bp = b.workSpots.break;
        if (e.variant == null) { e.variant = Math.random() * 0.8 - 0.4; e.vz = Math.random() * 0.6 - 0.3; }
      }
    } else if (e.mode === 'tobreak') {
      const tx = e.bp.x + e.variant, tz = e.bp.z + e.vz; const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const sp = 1.15; g.position.x += dx / d * sp * dt; g.position.z += dz / d * sp * dt; g.rotation.y = Math.atan2(dx, dz); posePerson(e.p, dt, sp, 'stand', t); }
      else { e.mode = 'break'; e.timer = 5 + Math.random() * 4; e.rotB = Math.atan2(e.bp.x - tx, e.bp.z - tz); g.rotation.y = e.rotB || 0; }
    } else if (e.mode === 'break') {
      g.rotation.y = e.rotB || 0; posePerson(e.p, dt, 0, 'stand', t);
      e.timer -= dt;
      if (e.timer <= 0) { e.mode = 'back'; }
    } else if (e.mode === 'back') {
      const dx = e.pos.x - g.position.x, dz = e.pos.z - g.position.z, d = Math.hypot(dx, dz);
      if (d > 0.1) { const sp = 1.15; g.position.x += dx / d * sp * dt; g.position.z += dz / d * sp * dt; g.rotation.y = Math.atan2(dx, dz); posePerson(e.p, dt, sp, 'stand', t); }
      else { e.mode = 'work'; e.breakTimer = 16 + Math.random() * 18; g.rotation.y = e.rot; }
    }
    return;
  }
  // loop behavior: walk to pts[seg], pause, next
  const tgt = e.pts[e.seg];
  const dx = tgt.x - g.position.x, dz = tgt.z - g.position.z, d = Math.hypot(dx, dz);
  if (e.timer > 0) {
    e.timer -= dt;
    if (e.behavior === 'loop' && e.ws === 'patrol') posePerson(e.p, dt, 0, e.pauseAction, t);
    else if (e.ws === 'guard' || e.ws === 'manage') posePerson(e.p, dt, 0, e.ws, t);
    else if (e.ws === 'serve') posePerson(e.p, dt, 0, 'counter', t);
    else posePerson(e.p, dt, 0, e.action, t);
    if (e.timer <= 0) { e.seg = (e.seg + 1) % e.pts.length; }
    return;
  }
  if (d > 0.12) {
    g.position.x += (dx / d) * e.speed * dt; g.position.z += (dz / d) * e.speed * dt;
    const wantY = Math.atan2(dx, dz); let dy = wantY - g.rotation.y; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2; g.rotation.y += dy * Math.min(1, dt * 8);
    posePerson(e.p, dt, e.speed, e.action, t);
  } else {
    if (e.ws === 'clean') posePerson(e.p, dt, 0, 'clean', t);
    else if (e.ws === 'serve') posePerson(e.p, dt, 0, 'counter', t);
    else if (e.ws === 'carry') posePerson(e.p, dt, 0, 'lift', t);
    else if (e.ws === 'patrol') posePerson(e.p, dt, 0, e.pauseAction, t);
    else posePerson(e.p, dt, 0, e.ws, t);
    if (e.pts.length > 1) { e.timer = e.ws === 'clean' ? 0.6 + Math.random() * 0.8 : (e.ws === 'carry' ? 1.4 + Math.random() * 1.2 : 2.6 + Math.random() * 2.6); if (e.ws === 'carry') e.carryBreak = true; }
    else e.timer = 0;
  }
}
function spawnInteriorCustomer(b, capacity) {
  // Kunder får kun adgang til offentlige områder – aldrig personalerum, lager eller chefkontor
  const all = (b.workSpots && b.workSpots.customers) || [{ x: 0.5, z: 2.6 }];
  const spots = all.filter((s) => !inStaffZone(b, s.x, s.z));
  if (!spots.length) spots.push({ x: 0.5, z: 2.6 });
  const p = makePerson(randomLook());
  p.group.position.set(b.doorU, 0, 0.7); b.interior.add(p.group);
  const n = 1 + Math.floor(Math.random() * 2);
  const order = []; for (let i = 0; i < n; i++) order.push(spots[Math.floor(Math.random() * spots.length)]);
  const cf = b.workSpots && b.workSpots.counterFront;
  if (cf && !inStaffZone(b, cf.x, cf.z)) order.push(cf);
  b.custNpcs.push({ p, name: pickName(), order, seg: 0, state: 'walk', timer: 0, x: b.doorU, z: 0.7, rot: 0 });
}
function updateCustomer(b, c, dt, t, idx) {
  const g = c.p.group; const tgt = c.order[c.seg];
  if (c.state === 'walk') {
    const dx = tgt.x - g.position.x, dz = tgt.z - g.position.z, d = Math.hypot(dx, dz);
    if (d > 0.12) {
      if (idx > 0) { const off = idx * 0.5; /* simple spacing handled by random spots */ }
      const sp = 1.05; g.position.x += dx / d * sp * dt; g.position.z += dz / d * sp * dt; g.rotation.y = Math.atan2(dx, dz); posePerson(c.p, dt, sp, 'stand', t);
    } else { c.state = 'wait'; c.timer = 1.6 + Math.random() * 2.6; if (c.seg === c.order.length - 1) { c.timer = 1.4; g.rotation.y = (tgt.rot != null ? tgt.rot : 0) * DEG; } }
  } else {
    c.timer -= dt; g.rotation.y = (tgt.rot != null ? tgt.rot : g.rotation.y);
    if (c.seg === c.order.length - 1) posePerson(c.p, dt, 0, 'counter', t); else posePerson(c.p, dt, 0, 'stand', t);
    if (c.timer <= 0) {
      if (c.seg < c.order.length - 1) { c.seg++; c.state = 'walk'; }
      else { c.state = 'leave'; c.order = [{ x: b.doorU, z: 0.3 }]; c.seg = 0; }
    }
  }
  return c.state === 'leave' && g.position.z < 0.4;
}

W3D.updateInteriors = function (dt, t, ctx) {
  for (const b of W3D.buildingList) {
    // distance from camera to building front
    const c = localToWorld(b, 0, 1.5);
    const dx = ctx.player.x - c.x, dz = ctx.player.z - c.z; const dist = Math.hypot(dx, dz);
    const near = dist < 34;
    b.interior.visible = near;
    if (b.light) {
      const inside = dist < 9 && ctx.player.y < b.H + 0.5 && W3D.env.inside === b;
      const target = near ? (inside ? 42 : Math.max(0, (30 - dist) * 1.4)) * (0.85 + W3D.env.night * 0.35) : 0;
      b.light.intensity += (target - b.light.intensity) * Math.min(1, dt * 4);
    }
    // door animation
    if (b.doorPivot) {
      b.doorAngle += (b.doorTarget - b.doorAngle) * Math.min(1, dt * 7);
      b.doorPivot.rotation.y = b.doorAngle;
    }
    // sign glow pulse
    if (b.signGlow) { const n = W3D.env.night; b.signGlow.material.color.setRGB(0.35 + n * 0.65, 0.3 + n * 0.6, 0.24 + n * 0.45); }
    // Premium Bilvask: pulserende guld/lilla neon og marquee-pærer
    if (b.premium && b.premiumFx) {
      const fx = b.premiumFx; const k = 0.5 + 0.5 * Math.sin(t * 2.4);
      fx.neonA.color.setRGB(0.62 + 0.2 * k, 0.3 + 0.16 * k, 1.0);
      fx.neonB.color.setRGB(1.0, 0.68 + 0.24 * k, 0.22 + 0.16 * k);
      const bk = Math.abs(Math.sin(t * 4.5)); fx.bulb.color.setRGB(1.0, 0.82 + 0.18 * bk, 0.48 + 0.35 * bk);
    }
    if (!near) continue;
    // station ring spin/pulse
    if (b.workRing) {
      const active = ctx.owned[b.id] && ctx.open[b.id];
      b.workRing.group.visible = active;
      if (active) { b.workRing.group.rotation.y += dt * 1.2; b.workRing.mat.opacity = 0.55 + 0.35 * Math.sin(t * 3 + b.cx); b.workRing.group.position.y = 0.03 + 0.02 * Math.sin(t * 2.5); }
    }
    // Bilvaskens værksted: orange ring foran motoren lyser, når stationen er åben
    if (b.repairRing) {
      const rv = ctx.repair || {}; const active = !!(rv.owned && rv.open);
      b.repairRing.group.visible = active;
      if (active) {
        const ready = rv.state === 'ready';
        b.repairRing.group.rotation.y += dt * (ready ? 2.2 : 1.2);
        b.repairRing.mat.opacity = 0.55 + 0.35 * Math.sin(t * (ready ? 5 : 2.2) + b.cx);
        b.repairRing.group.scale.setScalar((ready ? 1.08 : 0.92) + 0.05 * Math.sin(t * 2.5));
        b.repairRing.group.position.y = 0.03 + 0.02 * Math.sin(t * 2.5);
      }
    }
    // animations
    for (const a of b.anim) { if (a.spin) a.mesh.rotation.y += a.spin * dt; }
    if (b.lineCars) {
      for (const lc of b.lineCars) { lc.off = (lc.off + dt * 0.55) % 10.6; lc.g.position.set(-5.4 + lc.off, 0, 0); lc.g.position.x = -5.6 + lc.off - 0.1; }
    }
    if (b.robots) {
      for (const r of b.robots) { r.phase += dt; r.arm1.rotation.x = -0.35 + Math.sin(r.phase * 1.3) * 0.28; r.arm1.rotation.y = Math.sin(r.phase * 0.6) * 0.35; r.arm2.rotation.x = 0.5 + Math.sin(r.phase * 1.7 + 1) * 0.3; r.tip.material.color.setRGB(1, 0.75 + 0.25 * Math.sin(r.phase * 14), 0.3); }
    }
    // employees
    syncEmployees(b, ctx);
    for (const e of b.empNpcs) updateEmployee(b, e, dt, t);
    // ambient customers
    const cap = ctx.capacity[b.id] || 0;
    const wantCust = (b.owned && ctx.open[b.id] && cap > 0.15) ? Math.min(4, Math.max(1, Math.round(cap * 2 + 0.6))) : 0;
    if (wantCust > 0) {
      b.custTimer -= dt;
      if (b.custTimer <= 0 && b.custNpcs.length < wantCust) { b.custTimer = 2.2 + Math.random() * 3; spawnInteriorCustomer(b, cap); }
    } else b.custTimer = 0.5;
    for (let i = b.custNpcs.length - 1; i >= 0; i--) {
      if (updateCustomer(b, b.custNpcs[i], dt, t, i)) { b.interior.remove(b.custNpcs[i].p.group); b.custNpcs.splice(i, 1); continue; }
    }
  }
};

/* ============================== ENVIRONMENT UPDATE ==================== */
const SKY_KEYS = [
  { h: 0.0, top: '#040817', mid: '#081128', low: '#101a36' },
  { h: 4.6, top: '#050a1b', mid: '#0b1632', low: '#162244' },
  { h: 5.8, top: '#152352', mid: '#4c3a76', low: '#c76a86' },
  { h: 6.8, top: '#2a4f96', mid: '#c0708c', low: '#ffb277' },
  { h: 8.2, top: '#2f78d6', mid: '#77b7ee', low: '#d8efff' },
  { h: 12.5, top: '#2c78dc', mid: '#6fb6f0', low: '#dff3ff' },
  { h: 16.5, top: '#2f76d4', mid: '#79b4ea', low: '#e2efff' },
  { h: 18.0, top: '#3c3f8c', mid: '#b2568a', low: '#ffab68' },
  { h: 19.2, top: '#1d1d63', mid: '#7c327e', low: '#ff7d55' },
  { h: 20.4, top: '#0b1230', mid: '#1d2558', low: '#5f3a6c' },
  { h: 21.6, top: '#050b1e', mid: '#0c1734', low: '#18264e' },
  { h: 24.0, top: '#040817', mid: '#081128', low: '#101a36' }
];
const NIGHT_KEYS = [[0, 1], [4.6, 1], [5.5, 0.84], [6.5, 0.5], [7.5, 0.12], [8.2, 0], [17.3, 0], [18.3, 0.18], [19.3, 0.55], [20.3, 0.88], [21.3, 1], [24, 1]];
function envSky(hm) {
  let a = SKY_KEYS[0], b = SKY_KEYS[SKY_KEYS.length - 1];
  for (let i = 0; i < SKY_KEYS.length - 1; i++) if (hm >= SKY_KEYS[i].h && hm <= SKY_KEYS[i + 1].h) { a = SKY_KEYS[i]; b = SKY_KEYS[i + 1]; break; }
  const k = b.h === a.h ? 0 : (hm - a.h) / (b.h - a.h);
  return { top: new T.Color(a.top).lerp(new T.Color(b.top), k), mid: new T.Color(a.mid).lerp(new T.Color(b.mid), k), low: new T.Color(a.low).lerp(new T.Color(b.low), k) };
}
function envNight(hm) {
  for (let i = 0; i < NIGHT_KEYS.length - 1; i++) { const [h0, v0] = NIGHT_KEYS[i], [h1, v1] = NIGHT_KEYS[i + 1]; if (hm >= h0 && hm <= h1) return v0 + (v1 - v0) * (hm - h0) / (h1 - h0); }
  return 1;
}
W3D.setWeather = function (type) {
  W3D.env.weather = type;
};
W3D.updateEnvironment = function (dt, t, hm, focus) {
  const env = W3D.env;
  const target = { clear: { cloud: 0, rain: 0 }, cloudy: { cloud: 0.8, rain: 0 }, rain: { cloud: 1, rain: 1 } }[env.weather] || { cloud: 0, rain: 0 };
  const k = Math.min(1, dt * 0.5);
  env.cloud += (target.cloud - env.cloud) * k; env.rain += (target.rain - env.rain) * k;
  env.wet += ((env.rain > 0.25 ? Math.min(1, env.rain * 1.15) : 0) - env.wet) * Math.min(1, dt * (env.rain > 0.25 ? 0.25 : 0.08));
  const night = envNight(hm); env.night = night; env.day = 1 - night;
  const sky = envSky(hm);
  const grey = new T.Color('#9aa6b8');
  const cloudDim = env.cloud * (1 - night * 0.65);
  skyMat.uniforms.top.value.copy(sky.top).lerp(grey.clone().multiplyScalar(0.75), cloudDim * 0.6);
  skyMat.uniforms.mid.value.copy(sky.mid).lerp(grey.clone().multiplyScalar(0.85), cloudDim * 0.6);
  skyMat.uniforms.low.value.copy(sky.low).lerp(grey.clone().multiplyScalar(0.95), cloudDim * 0.55);
  // sun/moon direction
  const u = clamp((hm - 5.8) / (19.2 - 5.8), 0, 1);
  const sunDir = new T.Vector3(Math.cos(u * Math.PI) * 0.8, Math.sin(u * Math.PI) * 0.95 + 0.2, 0.36).normalize();
  const dayAmt = clamp(Math.sin(u * Math.PI) * 1.4, 0, 1) * (hm > 5.8 && hm < 19.2 ? 1 : 0);
  skyMat.uniforms.sunDir.value.copy(sunDir);
  skyMat.uniforms.sunAmt.value = dayAmt * (1 - env.cloud * 0.8) + 0.05;
  skyMat.uniforms.sunCol.value.set(dayAmt > 0.35 ? '#fff2c8' : '#ffb27a');
  skyMat.uniforms.cloudAmt.value = env.cloud * 0.55;
  sunDisc.position.copy(sunDir).multiplyScalar(420); sunDisc.visible = hm > 5.6 && hm < 19.4;
  const moonU = hm >= 19 ? (hm - 19) / 11 : (hm < 6 ? (hm + 5) / 11 : 0.5);
  const moonDir = new T.Vector3(-Math.cos(moonU * Math.PI) * 0.6, 0.55 + Math.sin(clamp(moonU, 0, 1) * Math.PI) * 0.3, -0.45).normalize();
  moonDisc.position.copy(moonDir).multiplyScalar(430); moonDisc.visible = night > 0.25 && env.cloud < 0.9;
  starField.material.opacity = clamp((night - 0.25) * 1.3, 0, 1) * (1 - env.cloud * 0.85);
  starField.rotation.y = t * 0.004;
  // clouds
  cloudGroup.children.forEach((cl) => {
    cl.position.x += cl.userData.speed * dt; if (cl.position.x > 330) cl.position.x = -330;
    const cm = cl.userData.cm;
    cm.opacity = 0.08 + env.cloud * 0.5 + 0.16 * env.day;
    cm.color.setRGB(lerp(0.35, 1, env.day), lerp(0.4, 1, env.day), lerp(0.62, 1, env.day));
  });
  // lights
  const sunStrength = dayAmt * (1 - env.cloud * 0.72) * 3.7;
  sunLight.intensity = sunStrength;
  sunLight.color.set(dayAmt > 0.35 ? '#fff1d6' : '#ffb680');
  if (sunStrength > 0.05 && focus) { sunLight.position.set(focus.x + sunDir.x * 60, sunDir.y * 60 + 8, focus.z + sunDir.z * 60); sunLight.target.position.set(focus.x, 0, focus.z); }
  moonLight.intensity = night * 0.6 * (1 - env.cloud * 0.6);
  moonLight.position.set(focus ? focus.x + moonDir.x * 40 : -30, 45, focus ? focus.z + moonDir.z * 40 : 20);
  hemiLight.intensity = lerp(0.4, 1.2, env.day) * (1 - env.cloud * 0.2) + env.cloud * 0.08;
  hemiLight.color.set(lerp(0.35, 0.72, env.day) > 0.5 ? '#bdd7ff' : '#6a7fb5');
  hemiLight.groundColor.set(night > 0.5 ? '#1c1f2c' : '#5b5340');
  renderer.toneMappingExposure = 1.06 - env.cloud * 0.05;
  // fog & background tone
  const fogDay = new T.Color('#b9cbe4').lerp(new T.Color('#8b98ad'), env.cloud * 0.7);
  const fogNight = new T.Color('#0b1226');
  const fogC = fogDay.clone().lerp(fogNight, night).lerp(new T.Color('#4a5568'), env.rain * 0.4);
  scene.fog.color.copy(fogC);
  scene.fog.near = lerp(55, 28, env.rain * 0.8) * (1 - night * 0.25); scene.fog.far = lerp(190, 105, Math.max(env.rain * 0.85, env.cloud * 0.35));
  // street lamp lights pool → nearest 5 lamps
  const lampOn = clamp((night - 0.18) * 2.2, 0, 1);
  if (focus && W3D.lamps.length && streetLampLights.length) {
    const sorted = W3D.lamps.map((l, i) => ({ l, d: (l.x - focus.x) ** 2 + (l.z - focus.z) ** 2 })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < streetLampLights.length; i++) {
      const pl = streetLampLights[i]; const s = sorted[i];
      if (!s || !lampOn) { pl.intensity = 0; continue; }
      pl.position.set(s.l.x, 6.75, s.l.z + (s.l.z > 0 ? -0.8 : 0.8)); pl.intensity = 38 * lampOn;
    }
  }
  if (W3D.standLight) W3D.standLight.intensity = 11 * lampOn;
  // wet ground
  for (const w of wetMats) { w.m.roughness = lerp(w.r0, 0.32, env.wet); }
  puddleMeshes.forEach((m) => { m.material.opacity = env.wet * 0.55; m.visible = env.wet > 0.02; });
  // rain particles
  const rainAmt = env.rain;
  rainLines.material.opacity = rainAmt * 0.55;
  if (rainAmt > 0.02 && focus) {
    const N = W3D.rainDrops.length;
    for (let i = 0; i < N; i++) {
      const d = W3D.rainDrops[i];
      d.y -= d.v * dt; d.x -= 2.2 * dt;
      if (d.y < 0) { d.y += 16; d.x = (Math.random() - 0.5) * 34; d.z = (Math.random() - 0.5) * 34; }
      const wx = focus.x + d.x, wz = focus.z + d.z, wy = d.y + 1.2;
      const j = i * 6;
      rainPos[j] = wx; rainPos[j + 1] = wy; rainPos[j + 2] = wz;
      rainPos[j + 3] = wx + 0.06; rainPos[j + 4] = wy + 0.55; rainPos[j + 5] = wz;
    }
    rainLines.geometry.attributes.position.needsUpdate = true;
  }
  // work-zone crane
  if (W3D.crane) { W3D.crane.userData.top.rotation.y = Math.sin(t * 0.12) * 0.7; W3D.crane.userData.trolley.position.x = 14 + Math.sin(t * 0.25) * 6; }
};

/* ============================== INTERACT QUERY ======================== */
W3D.findInteractable = function (px, py, pz, yaw) {
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  let best = null, bestScore = -Infinity;
  for (const it of W3D.interactables) {
    if (it.building && !it.building.interior.visible && it.tag === 'work') { /* still fine if closed? skip far ones below */ }
    const dx = it.wx - px, dz = it.wz - pz; const d = Math.hypot(dx, dz);
    const rad = it.radius || 2.5;
    if (d > rad) continue;
    if (Math.abs((it.wy || 1.2) - (py - 0.0)) > 2.6) continue;
    let dot = d > 0.001 ? (dx * fx + dz * fz) / d : 1;
    if (d > 0.45 && dot < 0.15) continue; // behind the player
    const score = dot * 2 - d * 0.5;
    if (score > bestScore) {
      let p = null;
      try { p = it.prompt(); } catch (e) { p = null; }
      if (!p || !p.text) continue;
      bestScore = score; best = { it, prompt: p };
    }
  }
  return best;
};

/* ============================== STOCK BAY / DELIVERIES ================ */
function buildStockBay(b, bayOff) {
  const side = b.side; const x = b.cx + bayOff; const z = side === 'south' ? 12.05 : -12.05;
  const g = new T.Group(); g.position.set(x, GROUND, z); scene.add(g);
  const wood = M('#8a6a45', { roughness: 0.85 }), dark = M('#3a4252', { roughness: 0.7 });
  g.add(box(2.1, 0.14, 0.78, wood, 0, 0.07, 0, false, true));
  g.add(box(2.1, 0.05, 0.1, dark, 0, 0.16, -0.3, false, false)); g.add(box(2.1, 0.05, 0.1, dark, 0, 0.16, 0.3, false, false));
  const postM = M('#5b636e', { metalness: 0.5, roughness: 0.4 });
  g.add(box(0.05, 2.3, 0.05, postM, -1.02, 1.15, 0, false, false)); g.add(box(0.05, 2.3, 0.05, postM, 1.02, 1.15, 0, false, false));
  const signTex = textTexture('LAGER', { w: 256, h: 64, bg: '#101827', fg: '#ffcf5c', size: 40, border: '#ffcf5c' });
  g.add(box(1.5, 0.4, 0.06, M('#10151f', { roughness: 0.5 }), 0, 2.25, 0, false, false));
  const sign = planeMesh(1.42, 0.32, MB('#ffffff', { map: signTex }), 0, 2.25, side === 'south' ? -0.04 : 0.04);
  if (side === 'south') sign.rotation.y = Math.PI;
  g.add(sign);
  const slots = [];
  let col = ['#c98b4a', '#b97a3c', '#d6a15c', '#a86b35'];
  if (['factory', 'construction'].includes(b.id)) col = ['#9aa3b2', '#8a6a45', '#b08a5a', '#c3ccd8'];
  else if (['tech', 'bank', 'office'].includes(b.id)) col = ['#3b82c4', '#d9dee6', '#4b5563', '#e2e8f0'];
  else if (['carwash', 'gas'].includes(b.id)) col = ['#2d7fb5', '#38bdf8', '#e2e8f0', '#f59e0b'];
  else if (['pizza', 'restaurant', 'grocery', 'clothing'].includes(b.id)) col = ['#c98b4a', '#b91c1c', '#2f9e5b', '#e9c46a'];
  const rng = mulberry(Math.round(b.def.price % 9973) + 7);
  for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) {
    const sx = -0.78 + c * 0.52, sy = 0.17 + r * 0.52, sz = (r === 0 ? 0 : 0.02) + (rng() - 0.5) * 0.06;
    const colr = col[Math.floor(rng() * col.length)];
    const cm = M(colr, { roughness: 0.75 });
    const bx = new T.Mesh(new T.BoxGeometry(0.46, 0.44, 0.56), [cm, cm, M('#d9c7a8', { roughness: 0.8 }), cm, cm, cm]);
    bx.position.set(sx, sy + 0.22, sz); bx.castShadow = true; g.add(bx);
    const tape = box(0.47, 0.05, 0.57, MB('#f3e3bf'), sx, sy + 0.22, sz, false, false); g.add(tape);
    slots.push({ box: bx, tape });
  }
  g.visible = false;
  b.stockVis = { group: g, slots, x, z };
  addCollider(x - 1.12, x + 1.12, z - 0.5, z + 0.5, { tag: 'prop' });
  b.delivery = { bayX: x, bayZ: z, side, curbsideX: x + 0.4, curbsideZ: side === 'south' ? 8.75 : -8.75, dropX: x, dropZ: side === 'south' ? z - 0.95 : z + 0.95 };
}
W3D.refreshStockVisual = function (bizId) {
  const b = W3D.buildings[bizId]; if (!b || !b.stockVis) return;
  const fill = W3D.hooks.getStockFill ? W3D.hooks.getStockFill(bizId) : 1;
  const n = Math.max(0, Math.min(b.stockVis.slots.length, Math.ceil(fill * b.stockVis.slots.length)));
  b.stockVis.slots.forEach((s, i) => { s.box.visible = i < n; s.tape.visible = i < n; });
  b.stockVis.group.visible = !!b.owned;
};
W3D.deliveries = [];
W3D.clearDeliveries = function () {
  for (const d of W3D.deliveries || []) { scene.remove(d.truck); for (const bx of d.boxes || []) if (bx.mesh.parent) scene.remove(bx.mesh); if (d.worker) scene.remove(d.worker.group); }
  W3D.deliveries = [];
};
const LEMON_BAY = { bayX: -46.4, bayZ: 12.35, side: 'south', curbsideX: -46.4, curbsideZ: 8.8, dropX: -46.4, dropZ: 11.5 };
W3D.startDelivery = function (bizId, order) {
  const b = W3D.buildings[bizId]; const info = b && b.delivery ? b.delivery : LEMON_BAY;
  const dir = info.side === 'south' ? 1 : -1; const laneZ = info.side === 'south' ? 4.75 : -4.75;
  const colors = ['#e2e8f0', '#cbd5e1', '#dbeafe', '#f1f5f9', '#fde68a'];
  const truck = mkVehicle('truck', colors[Math.floor(Math.random() * colors.length)]);
  truck.rotation.y = dir > 0 ? 0 : Math.PI;
  const startX = info.curbsideX - dir * 34;
  truck.position.set(startX, 0, laneZ); scene.add(truck);
  const total = order.qty <= 25 ? 2 : order.qty <= 60 ? 3 : 4;
  const d = { bizId, order, info, dir, laneZ, truck, x: startX, stopX: info.bayX + dir * 0.4, phase: 'drive', total, boxes: [], worker: null, carried: 0, nextBox: 0, wait: 0.5, age: 0, done: false, lemon: bizId === 'lemonade' && info === LEMON_BAY, lk: null };
  W3D.deliveries.push(d);
  if (W3D.hooks.horn && Math.random() < 0.5) W3D.hooks.horn(0.5);
};
function makeDeliveryBox(kind, col) {
  const g = new T.Group();
  if (kind === 'pallet') { g.add(box(0.62, 0.08, 0.55, M('#8a6a45', { roughness: 0.85 }), 0, 0.04, 0)); g.add(box(0.54, 0.36, 0.46, M(col, { roughness: 0.75 }), 0, 0.27, 0)); g.add(box(0.55, 0.05, 0.47, MB('#f3e3bf'), 0, 0.27, 0)); }
  else if (kind === 'crate') { g.add(box(0.58, 0.4, 0.46, M(col, { roughness: 0.8 }), 0, 0.2, 0)); for (let i = 0; i < 2; i++) g.add(box(0.6, 0.04, 0.48, M('#6b4a2a', { roughness: 0.8 }), 0, 0.1 + i * 0.22, 0)); }
  else { g.add(box(0.52, 0.42, 0.44, M(col, { roughness: 0.7 }), 0, 0.21, 0)); g.add(box(0.2, 0.03, 0.45, MB('#3a2a20'), 0, 0.42, 0)); g.add(box(0.53, 0.06, 0.45, MB('#f3e3bf'), 0, 0.24, 0)); }
  return g;
}
function spawnDeliveryBoxes(d) {
  const side = d.info.side; const zBase = side === 'south' ? 8.3 : -8.3;
  const kind = ['factory', 'construction'].includes(d.bizId) ? 'pallet' : (['pizza', 'restaurant', 'grocery', 'clothing', 'lemonade'].includes(d.bizId) ? 'crate' : 'box');
  const cols = { crate: ['#c98b4a', '#b97a3c', '#d6a15c'], pallet: ['#9aa3b2', '#b08a5a', '#c3ccd8'], box: ['#3b82c4', '#d9dee6', '#4b5563', '#f59e0b'] }[kind];
  for (let k = 0; k < d.total; k++) {
    const mesh = makeDeliveryBox(kind, cols[k % cols.length]);
    const bx = d.info.curbsideX + (k % 2) * 0.62 - 0.25, bz = zBase + (k > 1 ? (side === 'south' ? 0.45 : -0.45) : 0);
    mesh.position.set(bx, GROUND, bz); mesh.rotation.y = k * 0.22 - 0.2; scene.add(mesh);
    d.boxes.push({ mesh });
  }
  d.worker = makePerson({ shirt: '#f59e0b', pants: '#1f2937', hat: 'hardhat', hatColor: '#ffcf5c', accent: '#ffffff', hairLong: Math.random() < 0.4, scale: 1.0 });
  d.worker.group.position.set(d.info.dropX, GROUND, d.info.dropZ + (side === 'south' ? 0.5 : -0.5));
  d.worker.group.rotation.y = side === 'south' ? 0 : Math.PI; scene.add(d.worker.group);
  d.worker.carrying = false; d.nextBox = 0;
}
// ---- Lemonadebod: leveringsfyren bærer hver kasse hen til lagerhylden bag boden og sætter den op ----
function spawnLemonDelivery(d) {
  const info = d.info; const st = W3D.stand;
  const itemId = d.order.itemId; const item = DATA3D.byId.lemonade.items.find((it) => it.id === itemId) || DATA3D.byId.lemonade.items[0];
  const per = item.crateUnits || 8; const qty = Math.max(1, Math.round(d.order.qty || 1));
  const trips = Math.max(1, Math.min(5, Math.ceil(qty / per)));
  const parts = []; let rest = qty; for (let k = 0; k < trips; k++) { const n = k === trips - 1 ? rest : Math.ceil(rest / (trips - k)); parts.push(Math.max(1, n)); rest -= n; }
  d.total = trips; d.boxes = [];
  const kindId = item.id;
  for (let k = 0; k < trips; k++) {
    const m = makeKitCrate(kindId, Math.min(per, parts[k]), { open: false });
    m.group.position.set(info.curbsideX - 0.25 + (k % 2) * 0.55, GROUND, 8.3 + Math.floor(k / 2) * 0.42); m.group.rotation.y = (k % 2 ? -0.2 : 0.15); scene.add(m.group);
    d.boxes.push({ mesh: m.group });
  }
  d.worker = makePerson({ shirt: '#f59e0b', pants: '#1f2937', hat: 'hardhat', hatColor: '#ffcf5c', accent: '#ffffff', hairLong: Math.random() < 0.4, scale: 1.0 });
  d.worker.group.position.set(info.curbsideX + 0.5, GROUND, 9.3); d.worker.group.rotation.y = Math.PI; scene.add(d.worker.group);
  d.worker.carrying = false;
  d.lk = { idx: 0, stage: 'toBox', wait: 0, parts, itemId: kindId, per, carry: null, way: 0, shelfX: st.x };
}
function updateLemonDelivery(d, dt, t) {
  const w = d.worker; const lk = d.lk; if (!w || !lk) return;
  const g = w.group; const info = d.info; const st = W3D.stand;
  const doneAll = () => { if (lk.carry) { g.remove(lk.carry); lk.carry = null; } d.phase = 'leave'; d.wait = 0.9; if (!d.done) { d.done = true; if (W3D.hooks.onDeliveryComplete) W3D.hooks.onDeliveryComplete(d.bizId, d.order.id); } };
  if (lk.stage === 'toBox' || lk.stage === 'toShelf') {
    let tg = null, sp = 1.95;
    if (lk.stage === 'toBox') { const bx = d.boxes[lk.idx]; if (bx) tg = { x: bx.mesh.position.x, z: bx.mesh.position.z + 0.05 }; }
    else { const wps = [{ x: info.curbsideX + 0.15, z: 9.95 }, { x: info.curbsideX + 0.25, z: 11.85 }, { x: lk.shelfX, z: 12.02 }]; tg = wps[lk.way] || null; }
    if (!tg) { doneAll(); return; }
    const dx = tg.x - g.position.x, dz = tg.z - g.position.z, dd = Math.hypot(dx, dz);
    if (dd > 0.28) {
      g.position.x += dx / dd * sp * dt; g.position.z += dz / dd * sp * dt; g.position.y = groundHeightAt(g.position.x, g.position.z);
      g.rotation.y = Math.atan2(dx, dz); posePerson(w, dt, sp, w.carrying ? 'carry' : 'stand', t);
    } else if (lk.stage === 'toBox') {
      const bx = d.boxes[lk.idx]; bx.mesh.visible = false; w.carrying = true;
      const cr = makeKitCrate(lk.itemId, Math.min(lk.per, lk.parts[lk.idx]), { open: false }); cr.group.rotation.y = Math.PI;
      const wrap = new T.Group(); wrap.add(cr.group); wrap.position.set(0, 0.92, 0.30); g.add(wrap); lk.carry = wrap;
      posePerson(w, dt, 0, 'carry', t);
      const v = W3D.hooks.kitView ? W3D.hooks.kitView() : null;
      const count = v && v.shelf ? v.shelf.length : 0; const slot = st.shelfSlots[Math.min(st.shelfSlots.length - 1, count)];
      lk.shelfX = slot ? slot.x : st.x + 1.3;
      lk.stage = 'toShelf'; lk.way = 0;
    } else {
      lk.way++;
      if (lk.way >= 3) {
        lk.stage = 'place'; lk.wait = 0.5; posePerson(w, dt, 0, 'lift', t); g.rotation.y = Math.PI;
        const units = lk.parts[lk.idx];
        if (W3D.hooks.lemonadeDeliveryCrate) W3D.hooks.lemonadeDeliveryCrate(d.order.id, units);
        if (lk.carry) { g.remove(lk.carry); lk.carry = null; }
        w.carrying = false;
      }
    }
  } else if (lk.stage === 'place') {
    lk.wait -= dt; posePerson(w, dt, 0, 'lift', t);
    if (lk.wait <= 0) { lk.idx++; if (lk.idx >= lk.parts.length) doneAll(); else lk.stage = 'toBox'; }
  }
}
function updateDeliveries(dt, t) {
  if (!W3D.deliveries || !W3D.deliveries.length) return;
  for (let i = W3D.deliveries.length - 1; i >= 0; i--) {
    const d = W3D.deliveries[i]; const side = d.info.side;
    d.age += dt;
    if (d.phase === 'drive') {
      const dist = Math.abs(d.stopX - d.x);
      const sp = Math.min(8.5, Math.max(0.8, dist * 1.4));
      d.x += d.dir * Math.min(dist, sp * dt); d.truck.position.x = d.x;
      if (dist < 0.25) { d.phase = 'unload'; d.x = d.stopX; d.truck.position.x = d.stopX; if (d.lemon) spawnLemonDelivery(d); else spawnDeliveryBoxes(d); }
    } else if (d.phase === 'unload') {
      if (d.lemon) { updateLemonDelivery(d, dt, t); }
      else if (d.worker) {
        const w = d.worker; const g = w.group;
        const tgt = w.carrying ? { x: d.info.dropX, z: d.info.dropZ } : (d.nextBox < d.boxes.length ? { x: d.boxes[d.nextBox].mesh.position.x, z: d.boxes[d.nextBox].mesh.position.z } : null);
        if (tgt) {
          const ddx = tgt.x - g.position.x, ddz = tgt.z - g.position.z, dd = Math.hypot(ddx, ddz);
          if (dd > 0.3) {
            const sp = 1.85; g.position.x += ddx / dd * sp * dt; g.position.z += ddz / dd * sp * dt; g.position.y = groundHeightAt(g.position.x, g.position.z);
            g.rotation.y = Math.atan2(ddx, ddz); posePerson(w, dt, sp, w.carrying ? 'carry' : 'stand', t);
          } else if (!w.carrying) {
            const bx = d.boxes[d.nextBox]; bx.mesh.visible = false; w.carrying = true; d.nextBox++;
            posePerson(w, dt, 0, 'carry', t);
          } else {
            w.carrying = false; d.carried++;
            d.wait = 0.22; posePerson(w, dt, 0, 'lift', t);
            if (d.carried >= d.total) { d.phase = 'leave'; d.wait = 0.9; if (!d.done) { d.done = true; if (W3D.hooks.onDeliveryComplete) W3D.hooks.onDeliveryComplete(d.bizId, d.order.id); } }
          }
        }
      } else {
        d.wait -= dt;
        if (d.wait <= 0) {
          if (d.nextBox < d.boxes.length) { const bx = d.boxes[d.nextBox]; bx.mesh.visible = false; d.nextBox++; d.wait = 0.55; }
          else if (!d.done) { d.phase = 'leave'; d.wait = 0.9; d.done = true; if (W3D.hooks.onDeliveryComplete) W3D.hooks.onDeliveryComplete(d.bizId, d.order.id); }
        }
      }
    } else if (d.phase === 'leave') {
      d.wait -= dt;
      if (d.worker) {
        if (d.lemon) {
          const wg = d.worker.group; const tx = d.info.curbsideX + 0.5, tz = 9.3; const dx = tx - wg.position.x, dz = tz - wg.position.z, dd = Math.hypot(dx, dz);
          if (dd > 0.15) { wg.position.x += dx / dd * 2.0 * dt; wg.position.z += dz / dd * 2.0 * dt; wg.position.y = groundHeightAt(wg.position.x, wg.position.z); wg.rotation.y = Math.atan2(dx, dz); posePerson(d.worker, dt, 2.0, 'stand', t); }
        } else { d.worker.group.position.z += (side === 'south' ? 1 : -1) * 0.9 * dt; posePerson(d.worker, dt, 0.9, 'stand', t); }
      }
      if (d.wait <= 0) { d.x += d.dir * 7 * dt; d.truck.position.x = d.x; }
      if (d.wait < -3.2 || d.age > 120) {
        if (d.truck.parent) scene.remove(d.truck);
        for (const bx of d.boxes) if (bx.mesh.parent) scene.remove(bx.mesh);
        if (d.worker && d.worker.group.parent) scene.remove(d.worker.group);
        W3D.deliveries.splice(i, 1);
      }
    }
  }
}

/* ============================== BILVASK: DRIVE-IN ===================== */
// Biler kører selv ind gennem frontporten, vaskes i båsen (vand + skum) og kører ud bagom.
// Betalingen sker pr. bil via W3D.hooks.carwashStart / carwashComplete (game3d).
W3D.carwashState = { car: null, state: 'idle', timer: 2.2, pending: null, washT: 0 };
function cwSetGate(gate, target, dt) {
  if (!gate) return;
  gate.target = target;
  gate.open += (gate.target - gate.open) * Math.min(1, dt * 7.5);
  if (Math.abs(gate.target - gate.open) < 0.004) gate.open = gate.target;
  gate.panel.position.y = gate.open * gate.lift;
  if (gate.collider) gate.collider.off = gate.open > 0.55;
}
function cwPickCar() {
  const types = [['sedan', '#c9ced8'], ['sedan', '#b91c1c'], ['sedan', '#1d4ed8'], ['suv', '#334155'], ['taxi', '#ffd23f'], ['suv', '#0f766e'], ['sedan', '#e5e7eb'], ['taxi', '#ffd23f'], ['sedan', '#a16207'], ['van', '#cbd5e1']];
  const t = types[Math.floor(Math.random() * types.length)];
  return mkVehicle(t[0], t[1]);
}
W3D.resetCarwash = function () {
  const b = W3D.buildings.carwash; const cw = W3D.carwashState; if (!b) return;
  if (cw.car) { b.interior.remove(cw.car.mesh); cw.car = null; }
  cw.state = 'idle'; cw.timer = 2.2; cw.pending = null; cw.washT = 0;
  if (b.portGate) { b.portGate.target = 0; b.portGate.open = 0; b.portGate.panel.position.y = 0; if (b.portGate.collider) b.portGate.collider.off = false; }
  if (b.rearGate) { b.rearGate.target = 0; b.rearGate.open = 0; b.rearGate.panel.position.y = 0; if (b.rearGate.collider) b.rearGate.collider.off = false; }
  if (b.washFx) b.washFx.group.visible = false;
  resetRepairVisual(b);
};
// ---- værkstedets 3D-visual: bil på lift, løftehøjde og gnister (tilstanden styres af game3d via ctx.repair) ----
const REPAIR_LIFT_Y = 0.8; // hvor højt bilen løftes (meter)
function resetRepairVisual(b) {
  const rp = b && b.repairLift; if (!rp) return;
  if (rp.car) { rp.group.remove(rp.car); rp.car = null; }
  rp.carId = 0; rp.group.position.y = 0; if (rp.spark) rp.spark.visible = false;
}
function updateRepairVisual(dt, t, ctx) {
  const b = W3D.buildings.carwash; if (!b || !b.repairLift) return;
  const rp = b.repairLift; const rv = ctx.repair || { owned: false, state: 'idle', carId: 0, lift: 0 };
  const wantCar = !!(rv.owned && rv.state !== 'idle' && rv.carId > 0);
  if (!wantCar) { resetRepairVisual(b); return; }
  if (!rp.car || rp.carId !== rv.carId) {
    if (rp.car) rp.group.remove(rp.car);
    const car = mkRepairCar(rv.carColor || '#f2c230'); car.rotation.y = Math.PI / 2; car.position.y = 0; rp.group.add(car); rp.car = car; rp.carId = rv.carId;
  }
  rp.group.position.y = Math.max(0, Math.min(1, rv.lift || 0)) * REPAIR_LIFT_Y;
  const sp = rp.spark;
  if (sp) {
    const on = !!(rv.spark && rv.state === 'ready');
    sp.visible = on;
    if (on) { sp.rotation.y += dt * 15; sp.scale.setScalar(0.75 + Math.abs(Math.sin(t * 31)) * 0.55); }
  }
}
W3D.updateCarwash = function (dt, t, ctx) {
  const b = W3D.buildings.carwash; if (!b || !b.portGate) return;
  const cw = W3D.carwashState; const info = ctx.carwash || { owned: false, open: false, canWash: false, interval: 999, washTime: 7, polish: false };
  const lane = b.carwashLane; const fx = b.washFx;
  cwSetGate(b.portGate, b.portGate.target, dt);
  cwSetGate(b.rearGate, b.rearGate.target, dt);
  updateRepairVisual(dt, t, ctx);
  if (!info.owned) {
    if (cw.car) { b.interior.remove(cw.car.mesh); cw.car = null; }
    cw.state = 'idle'; b.portGate.target = 0; b.rearGate.target = 0; if (fx) fx.group.visible = false;
    return;
  }
  cw.timer -= dt;
  const car = cw.car;
  if (cw.state === 'idle' || !car) {
    if (fx) fx.group.visible = false;
    if (!info.open) { if (cw.timer < 1.4) cw.timer = 1.4; return; }        // lukket: vent til åbningstid
    if (!info.canWash) { if (cw.timer < 1.0) cw.timer = 1.0; return; }      // ingen varer → ingen biler
    if (cw.timer > 0) return;
    // åbn frontporten og send en bil ind
    const mesh = cwPickCar(); mesh.rotation.y = -Math.PI / 2; mesh.position.set(lane.x, 0.02, lane.startZ); b.interior.add(mesh);
    cw.car = { mesh, z: lane.startZ, pending: null }; cw.state = 'arriving'; b.portGate.target = 1;
    cw.timer = Math.max(3.5, (info.interval || 12) * (0.85 + Math.random() * 0.3));
    return;
  }
  if (cw.state === 'arriving') {
    b.portGate.target = 1;
    car.z += 5.0 * dt; car.mesh.position.z = car.z; car.mesh.position.y = 0.02 + Math.abs(Math.sin(car.z * 2.6)) * 0.012;
    if (car.z > 2.6) b.portGate.target = 0; // porten lukker bag bilen
    if (car.z >= lane.bayZ) {
      car.z = lane.bayZ; car.mesh.position.z = car.z; car.mesh.position.y = 0.02;
      const res = W3D.hooks.carwashStart ? W3D.hooks.carwashStart() : { ok: false };
      if (!res || !res.ok) {
        // varerne slap op alligevel – bilen kører ud igen uden betaling
        cw.state = 'leave-empty'; b.portGate.target = 1;
        if (W3D.hooks.horn) W3D.hooks.horn(0.35);
      } else {
        cw.state = 'washing'; cw.washT = Math.max(3.5, info.washTime || 6.5); cw.pending = res;
        if (fx) fx.group.visible = true;
      }
    }
    return;
  }
  if (cw.state === 'washing') {
    cw.washT -= dt;
    car.mesh.position.y = 0.02 + Math.sin(t * 26) * 0.012;
    car.mesh.rotation.z = Math.sin(t * 19) * 0.012;
    if (fx) {
      fx.group.visible = true;
      fx.jets.forEach((j, i) => { const k = 0.75 + 0.35 * Math.sin(t * 28 + i * 1.7); j.scale.set(1, k, 1); j.material.opacity = 0.3 + 0.18 * Math.sin(t * 21 + i); });
      fx.bubbles.forEach((bb, i) => { bb.position.y = 0.45 + ((i * 0.23 + t * 0.9) % 1.7); bb.scale.setScalar(0.8 + 0.35 * Math.sin(t * 9 + i)); });
    }
    if (cw.washT <= 0) {
      if (fx) fx.group.visible = false;
      car.mesh.rotation.z = 0; car.mesh.position.y = 0.02;
      if (W3D.hooks.carwashComplete && cw.pending) W3D.hooks.carwashComplete(cw.pending);
      cw.pending = null; cw.state = 'leaving'; b.rearGate.target = 1; b.portGate.target = 0;
    }
    return;
  }
  if (cw.state === 'leave-empty') {
    // bil uden vask (varer slap op): kører ud gennem frontporten igen
    car.z -= 5.0 * dt; car.mesh.position.z = car.z;
    b.portGate.target = car.z > -3.5 ? 1 : 0; b.rearGate.target = 0;
    if (car.z < lane.startZ - 2) { b.interior.remove(car.mesh); cw.car = null; cw.state = 'idle'; }
    return;
  }
  if (cw.state === 'leaving') {
    car.z += 5.2 * dt; car.mesh.position.z = car.z; car.mesh.position.y = 0.02 + Math.abs(Math.sin(car.z * 2.6)) * 0.01;
    b.rearGate.target = 1; b.portGate.target = 0;
    if (car.z > 15.6) b.rearGate.target = 0;
    if (car.z > lane.exitZ) { b.interior.remove(car.mesh); cw.car = null; cw.state = 'idle'; }
  }
};

/* ============================== LEMONADE KIT ========================== */
// Fysisk lager/hylde, kasser, blender og glas bag lemonadeboden.
// Tilstanden ligger i GAME.state.kit (game3d.js); her bygges og animeres 3D-delene.
const KIT_ITEM_COL = { i0: '#ffd23f', i1: '#38bdf8', i2: '#e6f4ff', i3: '#3fae5a', i4: '#e23d5a', i5: '#a4d43a', i6: '#e8a021', i7: '#d9b06a', i8: '#ff9a2e' };
const KIT_CRATE_W = 0.36, KIT_CRATE_H = 0.24, KIT_CRATE_D = 0.30;
const KIT_BLEND_SECONDS = 2.0, KIT_POUR_SECONDS = 1.1, KIT_POUR_TILT = 1.05;
const KIT_LEMON_BASE = [255, 225, 77];
const KIT_TINT = { i3: [110, 205, 110], i4: [255, 105, 135], i5: [190, 235, 80], i6: [255, 176, 46], i7: [240, 198, 110], i8: [255, 154, 46] };
function kitLemonColor(bonuses, mix) {
  let c = KIT_LEMON_BASE.slice(); const m = mix == null ? 0.42 : mix;
  for (const b of (bonuses || [])) { const t = KIT_TINT[b]; if (!t) continue; c = c.map((v, k) => v + (t[k] - v) * m); }
  return 'rgb(' + c.map((v) => Math.round(v)).join(',') + ')';
}

function makeKitItemMesh(itemId, scale) {
  const s = scale || 1; const g = new T.Group();
  if (itemId === 'i0') {
    const le = sph(0.045 * s, M('#ffe14d', { roughness: 0.55 }), 0, 0, 0, 10); le.scale.set(0.112 * s, 0.09 * s, 0.09 * s); g.add(le);
    g.add(box(0.022 * s, 0.012 * s, 0.02 * s, M('#6b8f2e', { roughness: 0.7 }), 0.048 * s, 0.026 * s, 0, false, false));
  } else if (itemId === 'i1') {
    g.add(cyl(0.035 * s, 0.04 * s, 0.17 * s, M('#8fd3ff', { roughness: 0.15, transparent: true, opacity: 0.72 }), 0, 0, 0, 12, false));
    g.add(cyl(0.018 * s, 0.018 * s, 0.03 * s, M('#e8eef5', { roughness: 0.4 }), 0, 0.10 * s, 0, 10, false));
    g.add(cyl(0.041 * s, 0.041 * s, 0.05 * s, M('#2f8fd6', { roughness: 0.6 }), 0, 0.012 * s, 0, 12, false));
  } else if (itemId === 'i2') {
    g.add(cyl(0.042 * s, 0.031 * s, 0.13 * s, GLASS(), 0, 0, 0, 14, false));
    g.add(cyl(0.044 * s, 0.044 * s, 0.014 * s, M('#e6f4ff', { roughness: 0.3, transparent: true, opacity: 0.7 }), 0, 0.066 * s, 0, 14, false));
  } else {
    const col = KIT_ITEM_COL[itemId] || '#a78bfa';
    g.add(sph(0.036 * s, M(col, { roughness: 0.5 }), 0, 0, 0, 10));
    g.add(box(0.034 * s, 0.01 * s, 0.022 * s, M('#3fae5a', { roughness: 0.7 }), 0.022 * s, 0.036 * s, 0, false, false));
  }
  return g;
}

function makeKitCrate(itemId, units, opts) {
  opts = opts || {};
  const W = KIT_CRATE_W, H = KIT_CRATE_H, D = KIT_CRATE_D; // eslint-disable-line no-unused-vars
  const grp = new T.Group();
  const wm = M('#c98b4a', { roughness: 0.85 }), wd = M('#8a5a2c', { roughness: 0.85 });
  grp.add(box(W, 0.03, D, wd, 0, 0.015, 0, true, true));
  grp.add(box(W, 0.15, 0.022, wm, 0, 0.105, D / 2 - 0.011, true, false)); grp.add(box(W, 0.15, 0.022, wm, 0, 0.105, -D / 2 + 0.011, true, false));
  grp.add(box(0.022, 0.15, D, wm, W / 2 - 0.011, 0.105, 0, true, false)); grp.add(box(0.022, 0.15, D, wm, -W / 2 + 0.011, 0.105, 0, true, false));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) grp.add(box(0.032, 0.17, 0.032, wd, sx * (W / 2 - 0.012), 0.1, sz * (D / 2 - 0.012), false, false));
  grp.add(box(0.20, 0.052, 0.012, M(KIT_ITEM_COL[itemId] || '#ffd23f', { roughness: 0.6 }), 0, 0.115, D / 2 + 0.002, false, false));
  const itemsGrp = new T.Group(); grp.add(itemsGrp);
  const lidGrp = new T.Group(); lidGrp.position.set(0, 0.178, -D / 2 + 0.01); grp.add(lidGrp);
  lidGrp.add(box(W + 0.012, 0.026, D + 0.012, wd, 0, 0.012, D / 2 - 0.01, true, false));
  const entry = { group: grp, itemsGrp, lidGrp, itemId: null, units: -1, openTarget: 0, lidAngle: 0 };
  fillKitCrate(entry, itemId, units, !!opts.open, true);
  return entry;
}

function fillKitCrate(entry, itemId, units, open, instant) {
  const size = (DATA3D.byId.lemonade.items.find((it) => it.id === itemId) || { crateUnits: 8 }).crateUnits || 8;
  const vis = Math.max(0, Math.min(size, Math.round(units || 0)));
  entry.openTarget = open ? 1 : 0;
  if (entry.itemId === itemId && entry.units === vis) { if (instant) { entry.lidAngle = entry.openTarget; entry.lidGrp.rotation.x = -entry.lidAngle * 2.0; } return; }
  entry.itemId = itemId; entry.units = vis;
  while (entry.itemsGrp.children.length) entry.itemsGrp.remove(entry.itemsGrp.children[0]);
  const cols = Math.min(5, size); const rows = Math.ceil(size / cols);
  for (let k = 0; k < vis; k++) {
    const r = Math.floor(k / cols), c = k % cols; const inRow = Math.min(cols, size - r * cols);
    const x = (c - (inRow - 1) / 2) * (itemId === 'i1' ? 0.086 : 0.068);
    const z = (r - (rows - 1) / 2) * 0.115;
    const m = makeKitItemMesh(itemId, itemId === 'i0' ? 0.92 : itemId === 'i1' ? 0.80 : 0.88);
    m.position.set(x, itemId === 'i1' ? 0.115 : 0.074 + (r % 2) * 0.008, z);
    entry.itemsGrp.add(m);
  }
  if (instant) { entry.lidAngle = entry.openTarget; entry.lidGrp.rotation.x = -entry.lidAngle * 2.0; }
}

function makeKitGlass() {
  const grp = new T.Group();
  grp.add(cyl(0.042, 0.031, 0.13, GLASS(), 0, 0.065, 0, 14, false));
  const rim = new T.Mesh(new T.TorusGeometry(0.042, 0.006, 6, 16), M('#e6f4ff', { roughness: 0.3, transparent: true, opacity: 0.7 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.13; grp.add(rim);
  const liqMat = new T.MeshStandardMaterial({ color: '#ffe14d', roughness: 0.25, transparent: true, opacity: 0.9, depthWrite: false });
  const liq = cyl(0.036, 0.027, 1, liqMat, 0, 0.075, 0, 14, false); liq.visible = false; grp.add(liq);
  const deco = new T.Group(); grp.add(deco);
  return { group: grp, liq, liqMat, deco };
}
function styleKitGlass(entry, cfg) {
  entry.group.visible = !!cfg; if (!cfg) return;
  const full = !!cfg.full;
  entry.liq.visible = full; entry.liq.scale.y = 0.105; entry.liq.position.y = 0.022 + 0.105 / 2;
  entry.liqMat.color.set(kitLemonColor(cfg.bonuses));
  while (entry.deco.children.length) entry.deco.remove(entry.deco.children[0]);
  entry.deco.visible = full;
  if (full) {
    const slice = cyl(0.03, 0.03, 0.012, M('#ffe14d', { roughness: 0.6 }), 0.032, 0.136, 0, 12, false); slice.rotation.z = -0.55; slice.rotation.y = 0.3; entry.deco.add(slice);
    const straw = cyl(0.006, 0.006, 0.2, M('#e63946', { roughness: 0.6 }), 0.012, 0.165, 0, 8, false); straw.rotation.z = 0.2; entry.deco.add(straw);
  }
}

W3D.kit = null;
W3D.resetKit = function () {
  const K = W3D.kit;
  if (K && K.grp && K.grp.parent) scene.remove(K.grp);
  const tn = (W3D.stand && W3D.stand.traySpots) ? W3D.stand.traySpots.length : 8;
  const bn = (W3D.stand && W3D.stand.blenders) ? W3D.stand.blenders.length : 2;
  W3D.kit = { grp: null, view: null, shelfSig: '', shelf: [], crates: new Map(), tray: Array.from({ length: tn }, () => null), held: null, heldSig: '', bl: Array.from({ length: bn }, () => ({ blendT: 0, prevBlend: 'idle', pouring: false, pourT: 0, lidT: 0, sig: '' })) };
};
W3D.kitLidPop = function (bi) { const K = W3D.kit; const R = K && K.bl[bi | 0]; if (R) R.lidT = 0.6; };

function rebuildBlenderPieces(bi, b) {
  const bl = W3D.stand.blenders && W3D.stand.blenders[bi]; if (!bl) return; const pg = bl.pieces;
  while (pg.children.length) pg.remove(pg.children[0]);
  let k = 0; const items = (b && b.items) || {};
  for (const id in items) { const n = Math.min(2, Math.round(items[id] || 0)); for (let i = 0; i < n; i++) { const m = makeKitItemMesh(id, id === 'i0' ? 0.95 : 0.8); m.position.set(Math.cos(k * 1.9) * 0.045, 0.09 + (k % 3) * 0.05, Math.sin(k * 1.9) * 0.045); m.rotation.y = k * 1.3; pg.add(m); k++; } }
}

W3D.refreshKit = function () {
  if (!W3D.kit) W3D.resetKit();
  const K = W3D.kit; const st = W3D.stand; if (!st || !st.shelfSlots || !st.blenders) return;
  const v = W3D.hooks.kitView ? W3D.hooks.kitView() : null; K.view = v; if (!v) return;
  if (!K.grp) { K.grp = new T.Group(); scene.add(K.grp); }
  // ---- kasser på hylden (afledt af lageret; kasser åbnet med højre klik vises med låget slået op) ----
  const sig = v.shelf.map((c) => c.itemId + ':' + Math.round(c.units) + (c.open ? '!' : '')).join(',');
  if (sig !== K.shelfSig) {
    const prevOpen = new Set(K.shelf.filter((m) => m.openTarget > 0.5).map((m) => m.itemId));
    K.shelfSig = sig;
    for (const m of K.shelf) K.grp.remove(m.group);
    K.shelf = [];
    v.shelf.forEach((c, i) => {
      const slot = st.shelfSlots[i]; if (!slot) return;
      const m = makeKitCrate(c.itemId, c.units, { open: !!c.open }); m.group.position.set(slot.x, slot.y, slot.z); m.group.rotation.y = Math.PI; // etiketten vender ud mod spilleren, og låget åbner bagud (væk fra spilleren)
      K.grp.add(m.group); K.shelf.push(m);
      if (c.open && !prevOpen.has(c.itemId)) { m.lidAngle = 0; m.openTarget = 1; m.lidGrp.rotation.x = 0; } // låget åbner sig animeret første gang
    });
  }
  // ---- løse kasser (på disk/gulv eller båret) ----
  const ids = new Set();
  for (const c of v.crates) {
    ids.add(c.id); let e = K.crates.get(c.id);
    if (!e) { e = makeKitCrate(c.itemId, c.units, { open: c.open }); K.grp.add(e.group); K.crates.set(c.id, e); }
    else fillKitCrate(e, c.itemId, c.units, !!c.open);
    if (!c.carried) { e.group.position.set(c.x, c.y, c.z); e.group.rotation.set(0, c.rotY || 0, 0); }
  }
  for (const [id, e] of Array.from(K.crates)) { if (!ids.has(id)) { K.grp.remove(e.group); K.crates.delete(id); } }
  // ---- glas på bakken (kun de pladser, der er låst op) ----
  const slots = Math.max(1, Math.min(st.traySpots.length, v.traySlots || 4));
  for (let i = 0; i < st.traySpots.length; i++) {
    const sp = st.traySpots[i]; let t = K.tray[i];
    if (!t) { t = makeKitGlass(); t.group.position.set(sp.x, sp.y, sp.z); K.grp.add(t.group); K.tray[i] = t; }
    styleKitGlass(t, i < slots ? v.tray[i] : null);
  }
  // ---- genstand i hånden (løs genstand; kasser bruger deres egen kasse-mesh) ----
  const held = v.held; const hs = held ? (held.kind === 'crate' ? 'crate:' + held.id : 'item:' + held.itemId) : '';
  if (hs !== K.heldSig) {
    K.heldSig = hs;
    if (K.held && K.held.parent) K.held.parent.remove(K.held);
    K.held = null;
    if (held && held.kind === 'item') { K.held = makeKitItemMesh(held.itemId, 1.55); K.grp.add(K.held); K.held.position.set(0, -50, 0); }
  }
  // ---- blendere (1 eller 2): synlighed, ingredienser, blend/hæld-tilstand ----
  const vbl = v.blenders || [];
  for (let bi = 0; bi < st.blenders.length; bi++) {
    const blm = st.blenders[bi]; const ownedB = bi < vbl.length;
    if (blm.wrap) blm.wrap.visible = ownedB; else blm.root.visible = ownedB;
    if (blm.collider) blm.collider.off = !ownedB;
    if (!K.bl[bi]) K.bl[bi] = { blendT: 0, prevBlend: 'idle', pouring: false, pourT: 0, lidT: 0, sig: '' };
    const R = K.bl[bi];
    if (!ownedB) { blm.stream.visible = false; continue; }
    const b = vbl[bi]; const items = b.items || {};
    const bsig = b.state + '|' + (b.portions || 0) + '|' + Object.keys(items).sort().map((k) => k + ':' + Math.round(items[k] || 0)).join(',');
    if (bsig !== R.sig) { R.sig = bsig; rebuildBlenderPieces(bi, b); }
    if (b.state === 'blending') { if (R.prevBlend !== 'blending') R.blendT = 0; } else R.blendT = 0;
    R.prevBlend = b.state;
    if (!b.pour) { R.pouring = false; R.pourT = 0; }
    else if (!R.pouring) { R.pouring = true; R.pourT = 0; }
  }
};

W3D.updateKit = function (dt, t) {
  const K = W3D.kit; if (!K) return;
  const st = W3D.stand; const v = K.view;
  if (v && st && st.blenders) {
    const vbl = v.blenders || [];
    for (let bi = 0; bi < st.blenders.length; bi++) {
      const bl = st.blenders[bi]; const b = vbl[bi]; const R = K.bl[bi] || (K.bl[bi] = { blendT: 0, prevBlend: 'idle', pouring: false, pourT: 0, lidT: 0, sig: '' });
      if (!b) { bl.stream.visible = false; continue; }
      const it = b.items || {};
      const hasC = (it.i0 || 0) > 0, hasW = (it.i1 || 0) > 0;
      const bonusList = []; for (const id of ['i3', 'i4', 'i5', 'i6', 'i7', 'i8']) if ((it[id] || 0) > 0) bonusList.push(id);
      const mixed = b.state === 'ready' || b.state === 'blending';
      let h = 0; if (b.state === 'blending' || (b.state === 'idle' && hasC && hasW)) h = 0.19; else if (b.state === 'ready') h = 0.03 + 0.15 * (Math.max(1, Math.min(4, b.portions == null ? 4 : b.portions)) / 4); else if (hasW) h = 0.14; else if (hasC) h = 0.045;
      if (hasW && !hasC && !mixed) bl.liquidMat.color.set('#cfeeff'); else bl.liquidMat.color.set(kitLemonColor(bonusList));
      bl.liquid.visible = h > 0.01; if (h > 0.01) { bl.liquid.scale.y = h; bl.liquid.position.y = 0.035 + h / 2; }
      bl.pieces.visible = (b.state === 'idle' || b.state === 'blending') && bl.pieces.children.length > 0;
      R.lidT = Math.max(0, (R.lidT || 0) - dt);
      const lidTgt = -(R.lidT > 0 ? 1 : 0) * 1.15; bl.lid.rotation.x += (lidTgt - bl.lid.rotation.x) * Math.min(1, dt * 12);
      if (b.state === 'blending') {
        R.blendT += dt; bl.blade.rotation.y += dt * 46; bl.pieces.rotation.y += dt * 16;
        bl.jug.rotation.z = Math.sin(R.blendT * 43) * 0.035; bl.jug.position.x = Math.sin(R.blendT * 57) * 0.007; bl.jug.position.z = Math.sin(R.blendT * 61) * 0.005;
        bl.stream.visible = false;
        if (R.blendT >= KIT_BLEND_SECONDS) { R.blendT = 0; bl.jug.rotation.z = 0; bl.jug.position.x = 0; bl.jug.position.z = 0; bl.blade.rotation.y = 0; if (W3D.hooks.kitBlendDone) W3D.hooks.kitBlendDone(bi); }
      } else if (b.pour) {
        R.pourT += dt; const p = Math.min(1, R.pourT / KIT_POUR_SECONDS); const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const tilt = -e * KIT_POUR_TILT; bl.jug.rotation.z = tilt; bl.blade.rotation.y = 0;
        const gi = Math.min(st.traySpots.length - 1, Math.max(0, b.pour.idx | 0)); const sp = st.traySpots[gi];
        const lx = sp.x - st.x, lz = sp.z;
        const lip = { x: bl.localX + 0.09 + Math.sin(-tilt) * 0.29, y: 1.0 + 0.325 + Math.cos(tilt) * 0.29, z: bl.localZ };
        const tgt = { x: lx, y: 1.0 + 0.02 + 0.125, z: lz };
        bl.stream.visible = p > 0.3 && p < 0.9;
        if (bl.stream.visible) {
          const dx = tgt.x - lip.x, dy = tgt.y - lip.y, dz = tgt.z - lip.z; const len = Math.max(0.02, Math.hypot(dx, dy, dz));
          bl.stream.position.set((lip.x + tgt.x) / 2, (lip.y + tgt.y) / 2, (lip.z + tgt.z) / 2); bl.stream.scale.set(1, len, 1);
          bl.stream.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx / len, dy / len, dz / len));
          bl.streamMat.color.set(kitLemonColor(bonusList));
        }
        const tg = K.tray[gi];
        if (tg && v.tray[gi] && !v.tray[gi].full) {
          const fillAmt = Math.max(0, Math.min(1, (p - 0.3) / 0.55)); tg.liq.scale.y = 0.105 * fillAmt; tg.liq.position.y = 0.022 + tg.liq.scale.y / 2; tg.liq.visible = fillAmt > 0.02;
          if (tg.liq.visible) tg.liqMat.color.set(kitLemonColor(bonusList));
        }
        if (R.pourT >= KIT_POUR_SECONDS) { bl.jug.rotation.z = 0; bl.stream.visible = false; R.pourT = 0; R.pouring = false; if (W3D.hooks.kitPourDone) W3D.hooks.kitPourDone(bi); }
      } else {
        bl.stream.visible = false;
        if (b.state !== 'blending') { bl.jug.rotation.z += (0 - bl.jug.rotation.z) * Math.min(1, dt * 10); bl.jug.position.x = 0; bl.jug.position.z = 0; }
      }
    }
  }
  const animLid = (e) => { e.lidAngle += ((e.openTarget || 0) - e.lidAngle) * Math.min(1, dt * 10); e.lidGrp.rotation.x = -e.lidAngle * 2.0; };
  for (const e of K.shelf) animLid(e);
  for (const [, e] of K.crates) animLid(e);
  if (!v || !camera) return;
  // ---- båret kasse / genstand i hænderne ----
  const yaw = camera.rotation.y, pitch = camera.rotation.x;
  const fx = -Math.sin(yaw) * Math.cos(pitch), fy = Math.sin(pitch), fz = -Math.cos(yaw) * Math.cos(pitch);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  const held = v.held;
  if (held && held.kind === 'crate') {
    const e = K.crates.get(held.id); if (e) { const bob = Math.sin(t * 9) * 0.008; e.group.position.set(camera.position.x + fx * 0.60, camera.position.y + fy * 0.60 - 0.50 + bob, camera.position.z + fz * 0.60); e.group.rotation.set(0.10, yaw + Math.PI, 0); }
  } else if (held && held.kind === 'item' && K.held) {
    const bob = Math.sin(t * 4.5) * 0.006; K.held.position.set(camera.position.x + fx * 0.48 + rx * 0.24, camera.position.y + fy * 0.48 - 0.27 + bob, camera.position.z + fz * 0.48 + rz * 0.24); K.held.rotation.set(0.15, yaw + 0.5 + Math.sin(t * 2.1) * 0.05, 0.1);
  }
};

// Hvad peger spilleren på? Returnerer en "pick" (mål) til game3d's kitPrompt/kitAct.
W3D.kitPick = function (cam, yaw, pitch) {
  const K = W3D.kit; if (!K || !K.view) return null;
  const v = K.view; const st = W3D.stand; if (!st || !st.blenders) return null;
  const cp = Math.cos(pitch);
  const fx = -Math.sin(yaw) * cp, fy = Math.sin(pitch), fz = -Math.cos(yaw) * cp;
  const held = v.held;
  const slots = Math.max(1, Math.min(st.traySpots.length, v.traySlots || 4));
  if (held && held.kind === 'crate') {
    // skal kassen sættes ned? (sigteretning uden højde → 1,0 m frem)
    const ax = cam.x - Math.sin(yaw) * 1.0, az = cam.z - Math.cos(yaw) * 1.0;
    if (az > st.shelfSlots[0].z - 0.36 && az < 15.5 && Math.abs(ax - st.x) < 1.66) return { t: 'place', where: 'shelf' };
    if (ax > st.x - 1.40 && ax < st.x + 1.40 && az > 10.30 && az < 11.20) {
      let best = -1, bd = 9;
      for (let i = 0; i < st.prepSlots.length; i++) { const s = st.prepSlots[i]; if (v.crates.some((c) => c.placed && Math.abs(c.x - s.x) < 0.16 && Math.abs(c.z - s.z) < 0.20)) continue; const d = Math.abs(s.x - ax) + Math.abs(s.z - az) * 0.4; if (d < bd) { bd = d; best = i; } }
      if (best >= 0) { const s = st.prepSlots[best]; return { t: 'place', where: 'counter', x: s.x, y: s.y, z: s.z }; }
      return { t: 'place', where: 'counterFull' };
    }
    if (ax > st.x - 5.0 && ax < st.x + 5.2 && az > 9.0 && az < st.shelfSlots[0].z - 0.36) {
      if (v.crates.some((c) => c.placed && Math.hypot(c.x - ax, c.z - az) < 0.42)) return { t: 'place', where: 'blocked' };
      return { t: 'place', where: 'floor', x: ax, y: GROUND, z: az };
    }
    return { t: 'place', where: 'none' };
  }
  const cands = [];
  const vbl = v.blenders || [];
  for (let bi = 0; bi < vbl.length && bi < st.blenders.length; bi++) { const bl = st.blenders[bi]; cands.push({ t: 'blender', b: bi, x: bl.x, y: bl.y + 0.42, z: bl.z }); }
  if (!held) for (let i = 0; i < slots; i++) { const g = v.tray[i]; if (g) { const sp = st.traySpots[i]; if (sp) cands.push({ t: 'trayGlass', idx: i, x: sp.x, y: sp.y + 0.08, z: sp.z }); } }
  if (held && held.kind === 'item' && held.itemId === 'i2') {
    let mx = 0, my = 0, mz = 0; for (let i = 0; i < slots; i++) { const s = st.traySpots[i]; mx += s.x; my += s.y; mz += s.z; }
    cands.push({ t: 'trayPut', x: mx / slots, y: my / slots + 0.06, z: mz / slots });
  }
  for (const c of v.crates) { if (c.carried || !c.placed) continue; cands.push({ t: 'crate', id: c.id, x: c.x, y: c.y + 0.16, z: c.z }); }
  v.shelf.forEach((c, i) => { const sl = st.shelfSlots[i]; if (sl) cands.push({ t: 'shelfCrate', itemId: c.itemId, units: c.units, slot: i, x: sl.x, y: sl.y + 0.12, z: sl.z }); });
  let best = null, bs = 0.9;
  for (const c of cands) {
    const dx = c.x - cam.x, dy = c.y - cam.y, dz = c.z - cam.z; const d = Math.hypot(dx, dy, dz); if (d > 2.9 || d < 0.05) continue;
    const dot = (dx * fx + dy * fy + dz * fz) / d; if (dot < 0.865) continue;
    const sc = dot - d * 0.025; if (sc > bs) { bs = sc; best = c; }
  }
  return best;
};

/* ============================== WORLD UPDATE ========================== */
W3D.update = function (dt, t, hm) {
  const ctx = W3D.ctx || { player: { x: 0, y: 0, z: 0 }, unlocked: false, owned: {}, open: {}, staff: {}, capacity: {} };
  W3D.updateEnvironment(dt, t, hm, ctx.player);
  W3D.updateTraffic(dt, t);
  W3D.updatePeds(dt, t, ctx);
  W3D.updateLemonade(dt, t, ctx);
  W3D.updateKit(dt, t);
  W3D.updateInteriors(dt, t, ctx);
  W3D.updateCarwash(dt, t, ctx);
  updateDeliveries(dt, t);
};
