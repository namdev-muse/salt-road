// The Salt Road v0.4.0 — 3D desert caravan route puzzle.
// Step the camel train across the erg: water is the budget, dunes
// drink double, oases refill, every town must receive its salt
// before the caravanserai. Pure sim lives in physics.js.
import * as THREE from 'three';
import {
  VERSION, W, H, LEVELS, levelById, cellKind, createState, move,
  rankFor, scoreFor, faresFor, key, PRICES, stormClosed,
} from './physics.js?v=0.4.0'; // cache-bust: Pages/CDN must not serve a stale sim

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const unlockAll = params.get('unlock') === '1';

// ---------- save ----------
const SAVE_KEY = 'salt-road-save-v1';
let save = { unlocked: 1, best: {}, fares: 0, banked: {}, owned: {}, settings: { shake: false, flash: false, volume: 80, muted: false } };
try { const raw = localStorage.getItem(SAVE_KEY); if (raw) save = { ...save, ...JSON.parse(raw) }; } catch { /* private mode */ }
const persist = () => { try { localStorage.setItem(SAVE_KEY, JSON.stringify(save)); } catch { /* private mode */ } };

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
$('canvas-wrap').appendChild(renderer.domElement);
let paused = false;
renderer.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); paused = true; });
renderer.domElement.addEventListener('webglcontextrestored', () => { paused = false; });

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0xe8a56b, 26, 70);
function setSky(stops) { // district gradient: zenith to horizon
  const c = document.createElement('canvas'); c.width = 4; c.height = 256;
  const g = c.getContext('2d');
  const grad = g.createLinearGradient(0, 0, 0, 256);
  const at = [0, 0.42, 0.68, 0.85, 1];
  stops.forEach((col, i) => grad.addColorStop(at[i], col));
  g.fillStyle = grad; g.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (scene.background) scene.background.dispose();
  scene.background = tex;
}
const camera = new THREE.PerspectiveCamera(44, innerWidth / innerHeight, 0.1, 160);
const CAM_PLAY = new THREE.Vector3(0, 10.2, 13.2);
const camScale = () => (camera.aspect < 1 ? 1 + (1 - camera.aspect) * 2.2 : 1); // portrait: whole erg fits, never cropped
const CAM_LOOK = new THREE.Vector3(0, 0, -0.6);
camera.position.copy(CAM_PLAY).multiplyScalar(camScale());
camera.lookAt(CAM_LOOK);

const hemi = new THREE.HemisphereLight(0xf2c48d, 0x6e3a4a, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffc98a, 2.4);
sun.position.set(-14, 10, 6);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -16; sun.shadow.camera.right = 16;
sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
scene.add(sun);
const fill = new THREE.PointLight(0x7a5aa8, 18, 40);
fill.position.set(10, 6, 8);
scene.add(fill);
// low sun disc on the horizon
const sunDisc = new THREE.Mesh(
  new THREE.CircleGeometry(2.6, 40),
  new THREE.MeshBasicMaterial({ color: 0xffd9a0, fog: false }));
sunDisc.position.set(-17, 3.4, -34);
scene.add(sunDisc);

// ---------- procedural textures ----------
let texSeed = 424242;
const trnd = () => { texSeed = (texSeed * 1103515245 + 12345) % 2147483648; return texSeed / 2147483648; };
function makeTexture(size, draw, repeat = [1, 1]) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}
const speckle = (g, s, n, cols, rMax = 2.2) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = cols[Math.floor(trnd() * cols.length)];
    g.globalAlpha = 0.25 + trnd() * 0.5;
    g.beginPath(); g.arc(trnd() * s, trnd() * s, 0.6 + trnd() * rMax, 0, 7); g.fill();
  }
  g.globalAlpha = 1;
};
function sandTexture(base, rippleDark, rippleLight, speckles) {
  return makeTexture(256, (g, s) => {
    g.fillStyle = base; g.fillRect(0, 0, s, s);
    for (let i = 0; i < 26; i++) { // wind ripples
      g.strokeStyle = i % 2 ? rippleDark : rippleLight;
      g.lineWidth = 2 + trnd() * 3; g.beginPath();
      const y = trnd() * s;
      g.moveTo(0, y);
      g.bezierCurveTo(s * .3, y + 8 - trnd() * 16, s * .7, y + 8 - trnd() * 16, s, y);
      g.stroke();
    }
    speckle(g, s, 900, speckles);
  }, [10, 7]);
}
// One sand per district: sunset erg, red hamada gravel, white salt pan.
const SAND_TEX = {
  'The Shallow Erg': sandTexture('#e0a05c', 'rgba(180,110,55,.5)', 'rgba(247,196,120,.55)',
    ['#c9853f', '#f2bc78', '#a96a30']),
  'The Red Hamada': sandTexture('#c97e52', 'rgba(156,82,48,.45)', 'rgba(240,176,120,.5)',
    ['#a85e38', '#e09a66', '#8a4c2e']),
  'The White Pan': sandTexture('#efe0c0', 'rgba(196,170,128,.5)', 'rgba(255,250,236,.65)',
    ['#dcc498', '#fdf6e0', '#c8ae7e']),
};
const sandTex = SAND_TEX['The Shallow Erg'];
const rockTex = makeTexture(256, (g, s) => {
  g.fillStyle = '#8a5a48'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 9; i++) { // strata
    g.fillStyle = ['#7a4c3c', '#9a6a50', '#6e4034'][i % 3];
    g.fillRect(0, (s / 9) * i + trnd() * 6, s, s / 11);
  }
  speckle(g, s, 500, ['#5e3428', '#b08264']);
});
const plasterTex = makeTexture(256, (g, s) => {
  g.fillStyle = '#f0dcb2'; g.fillRect(0, 0, s, s);
  speckle(g, s, 420, ['#e2c892', '#f8ecc8', '#cfa870']);
});
const rugTex = makeTexture(128, (g, s) => { // woven saddle blanket
  const bands = ['#a83a2e', '#e8a13c', '#3c4a7a', '#f0dcb2', '#7a2e4a'];
  bands.forEach((col, i) => { g.fillStyle = col; g.fillRect(0, (s / bands.length) * i, s, s / bands.length); });
  g.fillStyle = 'rgba(253,244,218,.85)';
  for (let x = 8; x < s; x += 16) for (let y = 8; y < s; y += 16) {
    g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-3, -3, 6, 6); g.restore();
  }
});
const M = {
  sand: new THREE.MeshStandardMaterial({ map: sandTex, roughness: 1 }),
  dune: new THREE.MeshStandardMaterial({ map: sandTex, color: 0xf7c078, roughness: 1 }),
  sandAlt: new THREE.MeshStandardMaterial({ map: sandTex, color: 0xfdf3e2, roughness: 1 }),
  rock: new THREE.MeshStandardMaterial({ map: rockTex, roughness: .95, flatShading: true }),
  plaster: new THREE.MeshStandardMaterial({ map: plasterTex, roughness: .9 }),
  terracotta: new THREE.MeshStandardMaterial({ color: 0xb44a2a, roughness: .85 }),
  timber: new THREE.MeshStandardMaterial({ color: 0x6e4526, roughness: .9 }),
  palm: new THREE.MeshStandardMaterial({ color: 0x3e7a4a, roughness: .9, flatShading: true }),
  trunk: new THREE.MeshStandardMaterial({ color: 0x8a6a42, roughness: 1 }),
  water: new THREE.MeshStandardMaterial({ color: 0x2a8aa8, roughness: .15, metalness: .1, emissive: 0x0e3a4a }),
  camel: new THREE.MeshStandardMaterial({ color: 0xc99a5e, roughness: .95 }),
  camelDark: new THREE.MeshStandardMaterial({ color: 0xa87c44, roughness: .95 }),
  rug: new THREE.MeshStandardMaterial({ map: rugTex, roughness: .95 }),
  salt: new THREE.MeshStandardMaterial({ color: 0xfdf6e0, roughness: .6 }),
  saltAlt: new THREE.MeshStandardMaterial({ color: 0xf3e4c2, roughness: .85 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xd9a83c, roughness: .35, metalness: .7 }),
  lamp: new THREE.MeshStandardMaterial({ color: 0xffc96a, emissive: 0xff9a2e, emissiveIntensity: 1.6 }),
  mesa: new THREE.MeshStandardMaterial({ color: 0x9a5a52, roughness: 1, flatShading: true }),
};
function box(w, h, d, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true;
  return m;
}
const cellToWorld = (x, y) => new THREE.Vector3(x - (W - 1) / 2, 0, y - (H - 1) / 2);
let dressSeed = 13579;
const dress = () => { dressSeed = (dressSeed * 1103515245 + 12345) % 2147483648; return dressSeed / 2147483648; };

// ---------- district themes (M3) ----------
// Each district re-lights the whole erg: sky, fog, sun, sand, rock.
// The Shallow Erg is sunset; the Red Hamada is deeper dusk over red
// gravel; the White Pan is pale dawn over salt crust.
const THEMES = {
  'The Shallow Erg': {
    sky: ['#2e2456', '#7a3a5e', '#d96f3c', '#f2a95c', '#f7c873'],
    fog: 0xe8a56b, hemiSky: 0xf2c48d, hemiGround: 0x6e3a4a, hemiInt: 1.05,
    sun: 0xffc98a, sunInt: 2.4, sunPos: [-14, 10, 6],
    disc: 0xffd9a0, discPos: [-17, 3.4, -34], discScale: 1,
    dune: 0xf7c078, sandAlt: 0xfdf3e2, mesa: 0x9a5a52, rock: 0xffffff,
    water: 0x2a8aa8, plaster: 0xffffff,
  },
  'The Red Hamada': {
    sky: ['#1e1a3e', '#4a2448', '#8a3444', '#c65a3a', '#e88a4e'],
    fog: 0xd08a62, hemiSky: 0xf0b088, hemiGround: 0x5e3040, hemiInt: 1.0,
    sun: 0xffa868, sunInt: 2.2, sunPos: [-16, 7, 4],
    disc: 0xffb478, discPos: [-19, 2.2, -34], discScale: 1.35,
    dune: 0xf0b078, sandAlt: 0xf5d8b0, mesa: 0x8a463c, rock: 0xe0a078,
    water: 0x1e7a8a, plaster: 0xf0d0b0,
  },
  'The White Pan': {
    sky: ['#243a5e', '#3e6a8a', '#8ab8b0', '#e8c898', '#f7e0b0'],
    fog: 0xe8d8b0, hemiSky: 0xf7e8c8, hemiGround: 0x7a8a8a, hemiInt: 1.15,
    sun: 0xfff0c8, sunInt: 2.5, sunPos: [14, 12, 6],
    disc: 0xfff2cc, discPos: [18, 4.5, -34], discScale: 0.85,
    dune: 0xfffaf0, sandAlt: 0xfdf6e2, mesa: 0xa88a7a, rock: 0xc8b8a8,
    water: 0x2a9ab8, plaster: 0xffffff,
  },
};
let currentDistrict = null;
function applyTheme(district) {
  if (district === currentDistrict) return;
  currentDistrict = district;
  const t = THEMES[district] || THEMES['The Shallow Erg'];
  setSky(t.sky);
  scene.fog.color.setHex(t.fog);
  hemi.color.setHex(t.hemiSky); hemi.groundColor.setHex(t.hemiGround);
  hemi.intensity = t.hemiInt;
  sun.color.setHex(t.sun); sun.intensity = t.sunInt;
  sun.position.set(...t.sunPos);
  sunDisc.material.color.setHex(t.disc);
  sunDisc.position.set(...t.discPos);
  sunDisc.scale.setScalar(t.discScale);
  const tex = SAND_TEX[district] || sandTex;
  for (const m of [M.sand, M.dune, M.sandAlt]) { m.map = tex; m.needsUpdate = true; }
  M.dune.color.setHex(t.dune); M.sandAlt.color.setHex(t.sandAlt);
  M.mesa.color.setHex(t.mesa); M.rock.color.setHex(t.rock);
  M.water.color.setHex(t.water); M.plaster.color.setHex(t.plaster);
}

// ---------- world dressing ----------
const erg = new THREE.Group(); scene.add(erg);
{ // sculpted sand sheet under and beyond the grid
  const geo = new THREE.PlaneGeometry(90, 60, 72, 48);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    const d = Math.max(Math.abs(x) - 7.5, Math.abs(y) - 5.5, 0);
    pos.setZ(i, Math.min(d * .22, 3.2) * (0.7 + 0.3 * Math.sin(x * .35 + y * .5))
      + Math.max(0, d - 6) * .12 * Math.sin(x * .22 - y * .3));
  }
  geo.computeVertexNormals();
  const sheet = new THREE.Mesh(geo, M.sand);
  sheet.rotation.x = -Math.PI / 2; sheet.position.y = -0.32;
  sheet.receiveShadow = true;
  erg.add(sheet);
}
// distant mesas + dune ridges
for (const [x, z, w, h] of [[-26, -34, 15, 3.6], [2, -38, 20, 4.6], [27, -32, 13, 3.2], [-34, -20, 11, 2.6], [34, -18, 11, 2.4]]) {
  const mesa = new THREE.Mesh(new THREE.CylinderGeometry(w * .62, w, h, 7), M.mesa);
  mesa.position.set(x, h / 2 - .4, z); mesa.rotation.y = dress() * 3;
  erg.add(mesa);
}
// grid cells: low sand tiles, dune mounds rise, subtle checker of tone
const cellGroup = new THREE.Group(); scene.add(cellGroup);
let townMeshes = new Map(), oasisMeshes = [], stormMeshes = [];
function buildCells(level) {
  applyTheme(level.district);
  cellGroup.clear(); townMeshes = new Map(); oasisMeshes = []; stormMeshes = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const kind = cellKind(level, x, y);
    const p = cellToWorld(x, y);
    const tile = box(0.97, 0.18, 0.97, M.sand, p.x, -0.09, p.z);
    tile.material = (x + y) % 2 ? M.sand : M.sandAlt;
    tile.castShadow = false;
    cellGroup.add(tile);
    if (kind === 'dune') {
      const mound = new THREE.Mesh(new THREE.ConeGeometry(0.62, 0.55, 9), M.dune);
      mound.position.set(p.x, 0.24, p.z); mound.rotation.y = dress() * 3;
      mound.castShadow = mound.receiveShadow = true;
      cellGroup.add(mound);
      const crest = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 6, 14, Math.PI), M.salt);
      crest.position.set(p.x, 0.5, p.z); crest.rotation.set(0, dress() * 3, 0);
      cellGroup.add(crest);
    }
    if (kind === 'rock') {
      const n = 2 + Math.floor(dress() * 2);
      for (let i = 0; i < n; i++) {
        const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.3 + dress() * 0.26, 0), M.rock);
        r.position.set(p.x + (dress() - .5) * .45, 0.22 + i * .16, p.z + (dress() - .5) * .45);
        r.rotation.set(dress() * 3, dress() * 3, dress() * 3);
        r.castShadow = r.receiveShadow = true;
        cellGroup.add(r);
      }
    }
    if (kind === 'oasis') cellGroup.add(buildOasis(p));
    if (kind === 'town') { const t = buildTown(p); townMeshes.set(key(x, y), t); cellGroup.add(t); }
    if (kind === 'goal') cellGroup.add(buildCaravanserai(p));
    if (kind === 'start') cellGroup.add(buildSaltPans(p));
  }
  // marked storm passes: warning posts with amber flags, plus a
  // dust wall that rises when the schedule closes the pass
  if (level.storm) for (const [px, py] of level.storm.passes) {
    const p = cellToWorld(px, py);
    const grp = new THREE.Group(); grp.position.copy(p);
    for (const sx of [-0.42, 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.035, 0.95, 6), M.timber);
      post.position.set(sx, 0.47, -0.42); post.castShadow = true;
      const flag = box(0.3, 0.16, 0.015, M.brass, sx + 0.16, 0.86, -0.42);
      grp.add(post, flag);
    }
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.54, 1.8, 9, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xf2c48d, transparent: true, opacity: 0.12, roughness: 1, depthWrite: false, side: THREE.DoubleSide }));
    wall.position.y = 0.9;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.03, 6, 20), M.brass);
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.04;
    grp.add(wall, ring);
    grp.userData = { wall, ring, x: px, y: py };
    stormMeshes.push(grp);
    cellGroup.add(grp);
  }
  // scattered off-grid dressing, per district: scrub on the erg,
  // rock spires on the hamada, salt discs on the white pan
  for (let i = 0; i < 46; i++) {
    const x = (dress() - .5) * 34, z = (dress() - .5) * 22 - 2;
    if (Math.abs(x) < 6.4 && Math.abs(z) < 4.4) continue;
    if (level.district === 'The Red Hamada' && dress() > 0.45) {
      const spire = new THREE.Mesh(new THREE.ConeGeometry(0.42 + dress() * 0.35, 0.8 + dress() * 1.1, 6), M.rock);
      spire.position.set(x, spire.geometry.parameters.height / 2 - 0.1, z);
      spire.rotation.set((dress() - .5) * .25, dress() * 3, (dress() - .5) * .25);
      spire.castShadow = spire.receiveShadow = true;
      cellGroup.add(spire);
      continue;
    }
    if (level.district === 'The White Pan' && dress() > 0.4) {
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.35 + dress() * 0.6, 18), M.saltAlt || M.salt);
      disc.rotation.x = -Math.PI / 2;
      disc.position.set(x, 0.02, z);
      disc.receiveShadow = true;
      cellGroup.add(disc);
      continue;
    }
    // dry scrub: twiggy branches under flattened olive tufts,
    // never a bare cone (M1 dressing note)
    const shrub = new THREE.Group();
    const tuftMat = dress() > .5 ? M.palm : M.trunk;
    for (let b = 0; b < 4; b++) {
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.42, 5), M.trunk);
      const a = (b / 4) * Math.PI * 2 + dress();
      twig.position.set(Math.cos(a) * .09, 0.18, Math.sin(a) * .09);
      twig.rotation.set(Math.sin(a) * .55, 0, -Math.cos(a) * .55);
      twig.castShadow = true;
      shrub.add(twig);
      const tuft = new THREE.Mesh(new THREE.SphereGeometry(0.13 + dress() * .07, 7, 5), tuftMat);
      tuft.position.set(Math.cos(a) * .2, 0.34 + dress() * .1, Math.sin(a) * .2);
      tuft.scale.y = 0.55; tuft.castShadow = true;
      shrub.add(tuft);
    }
    shrub.position.set(x, 0, z);
    shrub.scale.setScalar(0.8 + dress() * 0.7);
    cellGroup.add(shrub);
  }
}
function palm(x, z, s = 1, lean = 0.16) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.09, 1.25, 7), M.trunk);
  trunk.position.y = 0.62; trunk.rotation.z = lean; trunk.castShadow = true;
  g.add(trunk);
  const top = new THREE.Group(); top.position.set(-Math.sin(lean) * 1.2, 1.28, 0);
  for (let i = 0; i < 7; i++) {
    const frond = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.95, 5), M.palm);
    const a = (i / 7) * Math.PI * 2;
    frond.position.set(Math.cos(a) * .34, 0.1, Math.sin(a) * .34);
    frond.rotation.set(Math.sin(a) * 1.15, 0, -Math.cos(a) * 1.15);
    frond.castShadow = true;
    top.add(frond);
  }
  g.add(top); g.position.set(x, 0, z); g.scale.setScalar(s);
  return g;
}
function buildOasis(p) {
  const g = new THREE.Group(); g.position.copy(p);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.42, 22), M.water);
  pool.rotation.x = -Math.PI / 2; pool.position.y = 0.03; pool.receiveShadow = true;
  g.add(pool);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.05, 7, 22), M.dune);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.02;
  g.add(rim);
  g.add(palm(-0.34, -0.3, 1, 0.2), palm(0.36, -0.26, 0.8, -0.24), palm(0.3, 0.34, 0.62, -0.12));
  oasisMeshes.push(pool);
  return g;
}
function buildTown(p) {
  const g = new THREE.Group(); g.position.copy(p);
  const house = box(0.58, 0.52, 0.52, M.plaster, -0.12, 0.26, -0.14);
  const roof = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.34, 4), M.terracotta);
  roof.position.set(-0.12, 0.69, -0.14); roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  const door = box(0.16, 0.3, 0.03, M.timber, -0.12, 0.15, 0.135);
  const win = box(0.13, 0.13, 0.03, M.lamp, 0.06, 0.36, 0.135);
  const tent = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.44, 8), M.rug);
  tent.position.set(0.3, 0.22, 0.24); tent.castShadow = true;
  const flagPole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.9, 6), M.timber);
  flagPole.position.set(0.34, 0.45, -0.32);
  const flag = box(0.26, 0.15, 0.015, M.terracotta, 0.48, 0.8, -0.32);
  const saltPile = new THREE.Mesh(new THREE.ConeGeometry(0.17, 0.2, 9), M.salt);
  saltPile.position.set(0.28, 0.1, -0.05); saltPile.castShadow = true;
  saltPile.visible = false; // appears once delivered
  g.add(house, roof, door, win, tent, flagPole, flag, saltPile);
  g.userData = { flag, saltPile, win };
  return g;
}
function buildCaravanserai(p) {
  const g = new THREE.Group(); g.position.copy(p);
  const wallL = box(0.2, 0.95, 0.24, M.plaster, -0.34, 0.47, 0);
  const wallR = box(0.2, 0.95, 0.24, M.plaster, 0.34, 0.47, 0);
  const lintel = box(0.95, 0.22, 0.28, M.terracotta, 0, 1.04, 0);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.3, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x2a7a8a, roughness: .4, metalness: .25 }));
  dome.position.y = 1.15; dome.castShadow = true;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), M.brass);
  finial.position.y = 1.5;
  const lampL = box(0.09, 0.13, 0.09, M.lamp, -0.34, 0.72, 0.17);
  const lampR = box(0.09, 0.13, 0.09, M.lamp, 0.34, 0.72, 0.17);
  g.add(wallL, wallR, lintel, dome, finial, lampL, lampR);
  return g;
}
function buildSaltPans(p) {
  const g = new THREE.Group(); g.position.copy(p);
  for (let i = 0; i < 3; i++) {
    const pile = new THREE.Mesh(new THREE.ConeGeometry(0.2 - i * .04, 0.26 - i * .04, 9), M.salt);
    pile.position.set(-0.28 + i * .27, 0.12, -0.3 + (i % 2) * .16);
    pile.castShadow = true;
    g.add(pile);
  }
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.85, 6), M.timber);
  post.position.set(-0.38, 0.42, 0.32);
  const sign = box(0.34, 0.16, 0.03, M.rug, -0.24, 0.72, 0.32);
  g.add(post, sign);
  return g;
}

// ---------- camel train (hero) ----------
function buildCamel(scale = 1, blanket = true) {
  const g = new THREE.Group();
  const body = box(0.62, 0.34, 0.3, M.camel, 0, 0.62, 0);
  body.geometry = new THREE.SphereGeometry(0.36, 14, 10);
  body.scale.set(1.05, 0.62, 0.52);
  const hump = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 9), M.camelDark);
  hump.position.set(-0.02, 0.86, 0); hump.scale.set(1, 0.85, 0.8); hump.castShadow = true;
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.11, 0.52, 8), M.camel);
  neck.position.set(0.36, 0.86, 0); neck.rotation.z = -0.62; neck.castShadow = true;
  const head = box(0.3, 0.15, 0.16, M.camel, 0.56, 1.08, 0);
  const muzzle = box(0.16, 0.11, 0.13, M.camelDark, 0.74, 1.03, 0);
  const earL = box(0.05, 0.1, 0.04, M.camelDark, 0.44, 1.2, 0.08);
  const earR = box(0.05, 0.1, 0.04, M.camelDark, 0.44, 1.2, -0.08);
  g.add(body, hump, neck, head, muzzle, earL, earR);
  if (blanket) {
    const rug = box(0.44, 0.05, 0.44, M.rug, -0.02, 0.92, 0);
    const sackL = box(0.24, 0.26, 0.13, M.salt, -0.02, 0.72, 0.24);
    const sackR = box(0.24, 0.26, 0.13, M.salt, -0.02, 0.72, -0.24);
    const skin = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0x7a4a2e, roughness: .8 }));
    skin.position.set(-0.3, 0.7, 0.2); skin.scale.set(1, 1.25, 0.8); skin.castShadow = true;
    g.add(rug, sackL, sackR, skin);
    g.userData.sacks = [sackL, sackR];
  }
  const legs = [];
  for (const [lx, lz] of [[0.24, 0.11], [0.24, -0.11], [-0.26, 0.11], [-0.26, -0.11]]) {
    const leg = new THREE.Group(); leg.position.set(lx, 0.52, lz);
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.035, 0.34, 7), M.camel);
    upper.position.y = -0.17; upper.castShadow = true;
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.026, 0.3, 7), M.camelDark);
    lower.position.set(0.02, -0.44, 0);
    const foot = box(0.13, 0.04, 0.09, M.camelDark, 0.05, -0.58, 0);
    leg.add(upper, lower, foot);
    legs.push(leg); g.add(leg);
  }
  const tail = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.035, 0.42, 6), M.camelDark);
  tail.position.set(-0.42, 0.62, 0); tail.rotation.z = 0.5;
  g.add(tail);
  g.scale.setScalar(scale);
  g.userData = { ...g.userData, legs, head, neck };
  return g;
}
const train = new THREE.Group(); scene.add(train);
const camels = [buildCamel(1.08), buildCamel(0.96), buildCamel(0.84, false), buildCamel(0.9, false)];
camels.forEach((c, i) => { c.position.x = -i * 0.85; train.add(c); });
camels[3].visible = false; // the spare camel, bought with fares
// lead rope
const ropeGeo = new THREE.BufferGeometry().setFromPoints(
  [new THREE.Vector3(0.5, 1.0, 0), new THREE.Vector3(-0.85, 0.95, 0), new THREE.Vector3(-1.7, 0.9, 0)]);
train.add(new THREE.Line(ropeGeo, new THREE.LineBasicMaterial({ color: 0x5e3c1c })));
// footprint trail
const trailGroup = new THREE.Group(); scene.add(trailGroup);
function addFootprints(p, dirAngle) {
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.CircleGeometry(0.07, 10),
      new THREE.MeshBasicMaterial({ color: 0xb47a3e, transparent: true, opacity: 0.55 }));
    f.rotation.x = -Math.PI / 2; f.rotation.z = dirAngle;
    f.scale.set(1, 1.7, 1);
    f.position.set(p.x - Math.cos(dirAngle) * i * 0.3 + (i % 2 ? .08 : -.08), 0.015, p.z + Math.sin(dirAngle) * i * 0.3);
    trailGroup.add(f);
  }
  while (trailGroup.children.length > 90) trailGroup.remove(trailGroup.children[0]);
}
// dust particles
const P_N = 360;
const pPos = new Float32Array(P_N * 3), pVel = new Float32Array(P_N * 3), pLife = new Float32Array(P_N);
const pGeo = new THREE.BufferGeometry();
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
  color: 0xf2c48d, size: 0.07, transparent: true, opacity: 0.75, depthWrite: false }));
scene.add(particles);
let pCursor = 0;
function dust(at, n = 18, power = 1) {
  for (let i = 0; i < n; i++) {
    const j = pCursor; pCursor = (pCursor + 1) % P_N;
    pPos.set([at.x, at.y + 0.08, at.z], j * 3);
    pVel.set([(Math.random() - .5) * .9 * power, Math.random() * .8 * power, (Math.random() - .5) * .9 * power], j * 3);
    pLife[j] = 0.7 + Math.random() * 0.7;
  }
}
// drifting dust motes in the sunset air
const moteGeo = new THREE.BufferGeometry();
const motePos = new Float32Array(240 * 3);
for (let i = 0; i < 240; i++) motePos.set([(Math.random() - .5) * 30, Math.random() * 5 + .3, (Math.random() - .5) * 20], i * 3);
moteGeo.setAttribute('position', new THREE.BufferAttribute(motePos, 3));
scene.add(new THREE.Points(moteGeo, new THREE.PointsMaterial({
  color: 0xffd9a0, size: 0.045, transparent: true, opacity: 0.5, depthWrite: false })));

// ---------- audio (Web Audio synth) ----------
let audioCtx = null, masterGain = null, windGain = null;
function ensureAudio() {
  if (audioCtx) { if (audioCtx.state === 'suspended') audioCtx.resume(); return; }
  try {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = save.settings.muted ? 0 : save.settings.volume / 100 * 0.9;
    masterGain.connect(audioCtx.destination);
    const len = audioCtx.sampleRate * 2;
    const buf = audioCtx.createBuffer(1, len, audioCtx.sampleRate);
    const data = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.03 * w) / 1.03; data[i] = last * 3.2; }
    const src = audioCtx.createBufferSource(); src.buffer = buf; src.loop = true;
    const filt = audioCtx.createBiquadFilter(); filt.type = 'bandpass'; filt.frequency.value = 420; filt.Q.value = 0.6;
    windGain = audioCtx.createGain(); windGain.gain.value = 0.05;
    src.connect(filt).connect(windGain).connect(masterGain);
    src.start();
  } catch { audioCtx = null; }
}
function tone(freq, dur, type = 'sine', vol = 0.22, slideTo = null, delay = 0) {
  if (!audioCtx || save.settings.muted) return;
  const t = audioCtx.currentTime + delay;
  const o = audioCtx.createOscillator(), g = audioCtx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(masterGain); o.start(t); o.stop(t + dur + 0.02);
}
const sfx = {
  step: () => tone(96, 0.14, 'sine', 0.16, 64),
  dune: () => { tone(82, 0.22, 'sine', 0.18, 52); },
  denial: () => tone(150, 0.16, 'square', 0.07, 118),
  oasis: () => { tone(660, .3, 'sine', .14); tone(880, .38, 'sine', .12, null, .12); tone(1180, .4, 'sine', .08, null, .24); },
  deliver: () => { tone(523, .35, 'triangle', .2); tone(784, .45, 'triangle', .18, null, .14); },
  bell: () => { tone(1175, .8, 'sine', .16); tone(1568, .7, 'sine', .09, null, .05); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, .55, 'triangle', .2, null, i * .16)),
};

// ---------- game state ----------
let mode = 'menu'; // menu | play
let level = LEVELS[0];
let state = createState(level);
let anim = null; // {from:Vector3,to:Vector3,t,angle}
let trainAngle = 0;
let toastTimer = null;
function toast(msg, ms = 2600) {
  $('toast-text').textContent = msg;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), ms);
}
const DENIALS = {
  'edge-of-the-erg': 'The erg ends there — no road that way.',
  'rock-bars-the-way': 'Rock bars the way. The train cannot climb that.',
  'not-enough-water': 'Not enough water in the skins for that step. Find an oasis — or restart the route (⌫).',
  'sandstorm-closes-the-pass': 'The sandstorm closes that pass.',
  'already-arrived': 'The train has arrived. The road is done.',
  'no-direction': 'No road that way.',
};
function showScreen(id) {
  for (const s of document.querySelectorAll('.screen')) s.classList.toggle('open', s.id === id);
}
function refreshMenu() {
  const cards = $('level-cards'); cards.innerHTML = '';
  let district = null;
  for (const l of LEVELS) {
    if (l.district !== district) {
      district = l.district;
      const d = document.createElement('p');
      d.className = 'district-label'; d.textContent = district;
      cards.appendChild(d);
    }
    const unlocked = unlockAll || l.id <= save.unlocked;
    const btn = document.createElement('button');
    btn.className = 'level-card'; btn.type = 'button'; btn.disabled = !unlocked;
    const best = save.best[l.id];
    btn.innerHTML = unlocked
      ? `<span class="lc-name">${l.id}. ${l.name}</span><span class="lc-meta">par ${l.par} steps · ${l.towns.length} town${l.towns.length > 1 ? 's' : ''}</span>${best ? `<span class="lc-rank">${best.rank}</span>` : ''}`
      : `<span class="lc-name">${l.id}. Route closed</span><span class="lc-meta">deliver the previous first</span>`;
    btn.addEventListener('click', () => { ensureAudio(); startLevel(l.id); });
    cards.appendChild(btn);
  }
  const done = Object.keys(save.best).length;
  $('menu-tally').textContent = done
    ? `${done} route${done > 1 ? 's' : ''} delivered · ${save.fares} fares banked. The erg remembers.`
    : 'No route delivered yet. The towns are waiting for salt.';
}
function syncHUD() {
  $('hud-level').textContent = `Route ${level.id} — ${level.name}`;
  $('hud-water-n').textContent = `${state.water} / ${state.capacity}`;
  $('hud-detail').textContent = `${state.steps} steps · par ${level.par}`;
  const left = level.towns.length - state.delivered.length;
  $('hud-towns').textContent = left === 0 ? 'Every town salted — make the gate'
    : `${left} town${left > 1 ? 's' : ''} still waiting`;
  $('hud-bar').style.width = Math.min(100, state.steps / level.budget * 100) + '%';
  $('hud-par-marker').style.left = (level.par / level.budget * 100) + '%';
  const stormRow = !level.storm ? ''
    : state.steps < level.storm.atStep
      ? `<div class="row">Sandstorm <b>pass closes step ${level.storm.atStep}</b></div>`
      : state.steps < level.storm.atStep + level.storm.duration
        ? `<div class="row">Sandstorm <b>closed · ${level.storm.atStep + level.storm.duration - state.steps} steps</b></div>`
        : `<div class="row">Sandstorm <b>passed · open</b></div>`;
  $('card-rows').innerHTML =
    `<div class="row">Steps walked <b>${state.steps} / ${level.budget} (par ${level.par})</b></div>` +
    `<div class="row">Water in skins <b>${state.water} / ${state.capacity}</b></div>` +
    `<div class="row">Towns delivered <b>${state.delivered.length} / ${level.towns.length}</b></div>` +
    (level.laden ? `<div class="row">Salt load <b>${state.load}${state.spareCamel ? ' · spare camel' : state.load ? ' · dunes drink 3' : ' · light'}</b></div>` : '') +
    stormRow +
    `<div class="row">Fares banked <b>${save.fares}</b></div>`;
  // journal trade chips reflect ownership / affordability
  const skinChip = $('chip-skin'), camelChip = $('chip-camel');
  skinChip.textContent = save.owned.extraSkin ? '✓ Bigger water skin (+3)' : `Water skin +3 · ${PRICES.extraSkin} fares`;
  camelChip.textContent = save.owned.spareCamel ? '✓ Spare camel' : `Spare camel · ${PRICES.spareCamel} fares`;
  skinChip.classList.toggle('owned', !!save.owned.extraSkin);
  camelChip.classList.toggle('owned', !!save.owned.spareCamel);
  $('chip-load').textContent = !level.laden ? 'Cargo: light train'
    : state.load ? `Cargo: laden ×${state.load}` : 'Cargo: delivered, light';
  $('chip-storm').textContent = !level.storm ? 'Sandstorm: none due'
    : state.steps < level.storm.atStep ? `Sandstorm: step ${level.storm.atStep}`
    : state.steps < level.storm.atStep + level.storm.duration ? 'Sandstorm: pass closed'
    : 'Sandstorm: passed';
  camels[3].visible = !!save.owned.spareCamel;
  for (const c of camels) for (const sack of c.userData.sacks || []) sack.visible = state.load > 0;
  $('hint').textContent = level.hint;
  for (const [k, t] of townMeshes) {
    const delivered = state.delivered.includes(k);
    t.userData.saltPile.visible = delivered;
    t.userData.flag.material = delivered ? M.brass : M.terracotta;
  }
}
function placeTrain(instant = false) {
  const p = cellToWorld(state.x, state.y);
  if (instant || !anim) train.position.set(p.x, 0, p.z);
  train.rotation.y = -trainAngle;
}
const ownedOpts = () => ({ extraSkin: !!save.owned.extraSkin, spareCamel: !!save.owned.spareCamel });
function startLevel(id) {
  level = levelById(id);
  state = createState(level, ownedOpts());
  anim = null; trainAngle = 0;
  trailGroup.clear();
  buildCells(level);
  placeTrain(true);
  mode = 'play';
  showScreen(null);
  for (const el of ['hud', 'stagecard', 'yard', 'controls-line']) $(el).classList.remove('hidden');
  syncHUD();
  toast(`Route ${level.id} — ${level.name}. ${level.towns.length} town${level.towns.length > 1 ? 's' : ''} waiting for salt.`);
}
function toMenu() {
  mode = 'menu';
  for (const el of ['hud', 'stagecard', 'yard', 'controls-line']) $(el).classList.add('hidden');
  buildCells(level);
  state = createState(level, ownedOpts()); anim = null; placeTrain(true);
  refreshMenu();
  showScreen('screen-menu');
}
function restartRoute() {
  if (mode !== 'play') return;
  state = createState(level, ownedOpts()); anim = null; trainAngle = 0;
  trailGroup.clear(); placeTrain(true); syncHUD();
  toast('Skins refilled at the salt pans. Walk it again.');
}
const DIR_ANGLE = { E: 0, N: Math.PI / 2, W: Math.PI, S: -Math.PI / 2 };
function tryMove(dir) {
  if (mode !== 'play' || paused || anim) return;
  ensureAudio();
  const from = cellToWorld(state.x, state.y);
  const r = move(level, state, dir);
  if (!r.ok) {
    sfx.denial();
    toast(DENIALS[r.reason] || 'No road that way.');
    if (!save.settings.shake) shakeT = 0.25;
    return;
  }
  state = r.state;
  const to = cellToWorld(state.x, state.y);
  trainAngle = DIR_ANGLE[dir];
  anim = { from, to, t: 0, angle: trainAngle };
  addFootprints(to, trainAngle);
  const kind = cellKind(level, state.x, state.y);
  if (kind === 'dune') { sfx.dune(); dust(to, 22, 1.2); } else { sfx.step(); dust(to, 10, 0.7); }
  if (state.lastEvent === 'oasis') { sfx.oasis(); toast('Oasis — the skins are full again.'); }
  if (state.lastEvent === 'delivered') {
    sfx.deliver();
    const left = level.towns.length - state.delivered.length;
    toast(left ? `Salt delivered. ${left} town${left > 1 ? 's' : ''} still waiting.` : 'Every town salted. Now make the caravanserai gate.');
  }
  if (state.lastEvent === 'goal-early') toast('The gate, but salt is still undelivered. The keeper shakes his head.');
  if (level.storm && state.steps === level.storm.atStep)
    toast('The sandstorm rises — the marked pass is closed.', 3400);
  else if (level.storm && state.steps === level.storm.atStep + level.storm.duration)
    toast('The storm blows through. The pass is open again.', 3400);
  else if (level.storm && state.steps === level.storm.atStep - 2)
    toast('Dust on the horizon — the pass closes in 2 steps.', 3400);
  if (state.water === 0 && state.status !== 'won') toast('The skins are dry. ⌫ restarts the route with full water.', 3400);
  syncHUD();
  if (state.status === 'won') setTimeout(onWin, 650);
}
function onWin() {
  const rank = rankFor(level, state.steps);
  const score = scoreFor(level, state.steps, state.water);
  const fares = save.banked[level.id] ? 0 : faresFor(level, state.steps);
  if (fares) { save.fares += fares; save.banked[level.id] = true; }
  const prev = save.best[level.id];
  if (!prev || state.steps < prev.steps) save.best[level.id] = { steps: state.steps, rank, score };
  save.unlocked = Math.max(save.unlocked, Math.min(LEVELS.length, level.id + 1));
  persist();
  sfx.win(); sfx.bell();
  dust(cellToWorld(state.x, state.y), 40, 1.4);
  $('complete-rank').textContent = rank;
  $('complete-title').textContent = `Route ${level.id} delivered`;
  $('complete-detail').textContent =
    `${level.name}: ${state.steps} steps (par ${level.par}), ${state.water} water to spare, ${score} points` +
    (fares ? `, +${fares} fares banked.` : '.');
  $('btn-next').textContent = level.id >= LEVELS.length ? 'Back to the journal' : 'Next route';
  showScreen('screen-complete');
  syncHUD();
}

// ---------- input ----------
const KEY_DIRS = {
  ArrowUp: 'N', KeyW: 'N', ArrowDown: 'S', KeyS: 'S',
  ArrowRight: 'E', KeyD: 'E', ArrowLeft: 'W', KeyA: 'W',
};
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { toggleMute(); return; }
  if (mode !== 'play') return;
  if (KEY_DIRS[e.code]) { e.preventDefault(); tryMove(KEY_DIRS[e.code]); }
  else if (e.code === 'Backspace') { e.preventDefault(); restartRoute(); }
  else if (e.code === 'KeyP' || e.code === 'Escape') {
    if ($('screen-pause').classList.contains('open')) { showScreen(null); paused = false; }
    else if (!$('screen-complete').classList.contains('open')) { showScreen('screen-pause'); paused = true; }
  }
});
for (const btn of document.querySelectorAll('.step-btn')) {
  btn.addEventListener('click', () => tryMove(btn.dataset.dir));
}
const raycaster = new THREE.Raycaster();
const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
renderer.domElement.addEventListener('pointerdown', (e) => {
  if (mode !== 'play' || paused) return;
  const ndc = new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  raycaster.setFromCamera(ndc, camera);
  const hit = new THREE.Vector3();
  if (!raycaster.ray.intersectPlane(groundPlane, hit)) return;
  const cx = Math.round(hit.x + (W - 1) / 2), cy = Math.round(hit.z + (H - 1) / 2);
  const dx = cx - state.x, dy = cy - state.y;
  if (Math.abs(dx) + Math.abs(dy) !== 1) return;
  tryMove(dx === 1 ? 'E' : dx === -1 ? 'W' : dy === 1 ? 'S' : 'N');
});
function toggleMute() {
  save.settings.muted = !save.settings.muted; persist();
  if (masterGain) masterGain.gain.value = save.settings.muted ? 0 : save.settings.volume / 100 * 0.9;
  toast(save.settings.muted ? 'Sound off. Only the wind.' : 'Sound on.');
}
$('btn-play').addEventListener('click', () => { ensureAudio(); startLevel(Math.min(save.unlocked, LEVELS.length)); });
$('btn-how').addEventListener('click', () => showScreen('screen-how'));
$('btn-how-back').addEventListener('click', () => showScreen('screen-menu'));
$('btn-settings').addEventListener('click', () => showScreen('screen-settings'));
$('btn-settings-back').addEventListener('click', () => showScreen(mode === 'play' ? null : 'screen-menu'));
$('btn-pause').addEventListener('click', () => { showScreen('screen-pause'); paused = true; });
$('btn-resume').addEventListener('click', () => { showScreen(null); paused = false; });
$('btn-quit').addEventListener('click', () => { paused = false; toMenu(); });
$('btn-restart').addEventListener('click', restartRoute);
$('btn-pause-restart').addEventListener('click', () => { showScreen(null); paused = false; restartRoute(); });
$('btn-mute-hud').addEventListener('click', toggleMute);
$('btn-next').addEventListener('click', () => {
  if (level.id >= LEVELS.length) toMenu(); else startLevel(level.id + 1);
});
$('btn-replay').addEventListener('click', () => startLevel(level.id));
$('btn-complete-menu').addEventListener('click', toMenu);
$('chip-load').addEventListener('click', () => toast(!level.laden
  ? 'Cargo: this road runs light. From Route 4 the train walks laden and dunes drink 3 until the salt is delivered.'
  : state.load ? `Cargo: ${state.load} salt load${state.load > 1 ? 's' : ''} aboard — dunes drink 3${state.spareCamel ? ', but the spare camel carries the weight' : ''}. Each delivery lightens the train.`
  : 'Cargo: every load delivered. The train walks light and dunes drink 2 again.'));
$('chip-storm').addEventListener('click', () => toast(!level.storm
  ? 'Sandstorm: none due on this road. Storms close marked passes on Routes 7, 9 and 12.'
  : `Sandstorm: the marked pass closes at step ${level.storm.atStep} for ${level.storm.duration} steps. You are at step ${state.steps}.`));
function buy(item) {
  ensureAudio();
  if (save.owned[item]) { toast(item === 'extraSkin' ? 'The bigger skin already hangs on the lead camel.' : 'The spare camel already walks with the train.'); return; }
  const price = PRICES[item];
  if (save.fares < price) {
    sfx.denial();
    toast(`Not enough fares: that costs ${price}, you have ${save.fares}. Spare steps under budget bank as fares on a win.`);
    return;
  }
  save.fares -= price; save.owned[item] = true; persist();
  if (item === 'extraSkin') { state.capacity += 3; state.water += 3; }
  if (item === 'spareCamel') state.spareCamel = true;
  sfx.deliver();
  toast(item === 'extraSkin'
    ? 'A bigger water skin, filled and slung. Capacity +3 from now on.'
    : 'A spare camel joins the train and takes the salt weight. Laden dunes drink 2 again.');
  syncHUD(); refreshMenu();
}
for (const el of document.querySelectorAll('.buy-skin')) el.addEventListener('click', () => buy('extraSkin'));
for (const el of document.querySelectorAll('.buy-camel')) el.addEventListener('click', () => buy('spareCamel'));
// settings wiring
$('set-shake').checked = save.settings.shake;
$('set-flash').checked = save.settings.flash;
$('set-volume').value = save.settings.volume;
$('set-shake').addEventListener('change', (e) => { save.settings.shake = e.target.checked; persist(); });
$('set-flash').addEventListener('change', (e) => { save.settings.flash = e.target.checked; persist(); });
$('set-volume').addEventListener('input', (e) => {
  save.settings.volume = +e.target.value; persist();
  if (masterGain && !save.settings.muted) masterGain.gain.value = save.settings.volume / 100 * 0.9;
});
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  camera.position.copy(CAM_PLAY).multiplyScalar(camScale()); // snap: no cropped board while lerping
});

// ---------- main loop ----------
let shakeT = 0;
let last = performance.now();
let elapsed = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (!paused) {
    elapsed += dt;
    // camel idle: head bob, ear flick, tail sway; legs walk while animating
    camels.forEach((c, i) => {
      const bob = Math.sin(elapsed * 1.7 + i * 1.3) * 0.02;
      c.position.y = bob + (anim ? Math.abs(Math.sin(elapsed * 9 + i)) * 0.03 : 0);
      c.userData.head.position.y = 1.08 + Math.sin(elapsed * 1.3 + i * 2) * 0.025;
      c.userData.legs.forEach((leg, li) => {
        leg.rotation.z = anim ? Math.sin(elapsed * 9 + i * 1.1 + (li % 2) * Math.PI + (li > 1 ? Math.PI : 0)) * 0.42 : 0;
      });
    });
    for (const t of townMeshes.values()) t.userData.flag.rotation.y = Math.sin(elapsed * 3.2) * 0.35;
    for (const pool of oasisMeshes) pool.scale.setScalar(1 + Math.sin(elapsed * 2.1) * 0.03);
    for (const grp of stormMeshes) {
      const closed = stormClosed(level, grp.userData.x, grp.userData.y, state.steps);
      const warning = level.storm && !closed
        && state.steps >= level.storm.atStep - 3 && state.steps < level.storm.atStep;
      const target = closed ? 0.55 : warning ? 0.3 + Math.sin(elapsed * 6) * 0.12 : 0.1;
      grp.userData.wall.material.opacity += (target - grp.userData.wall.material.opacity) * Math.min(1, dt * 5);
      grp.userData.wall.rotation.y += dt * (closed ? 3.2 : 0.7);
      grp.userData.ring.material = closed ? M.terracotta : M.brass;
    }
    // particles
    for (let i = 0; i < P_N; i++) {
      if (pLife[i] <= 0) { pPos[i * 3 + 1] = -10; continue; }
      pLife[i] -= dt;
      pVel[i * 3] += dt * 0.55; // wind carries dust east
      pPos[i * 3] += pVel[i * 3] * dt;
      pPos[i * 3 + 1] += pVel[i * 3 + 1] * dt;
      pPos[i * 3 + 2] += pVel[i * 3 + 2] * dt;
      pVel[i * 3 + 1] -= dt * 0.55;
    }
    pGeo.attributes.position.needsUpdate = true;
    // step animation
    if (anim) {
      anim.t += dt / 0.34;
      const t = Math.min(1, anim.t);
      const ease = t * t * (3 - 2 * t);
      train.position.lerpVectors(anim.from, anim.to, ease);
      train.position.y = Math.sin(t * Math.PI) * 0.05;
      let da = anim.angle - (-train.rotation.y);
      while (da > Math.PI) da -= Math.PI * 2;
      while (da < -Math.PI) da += Math.PI * 2;
      train.rotation.y = -(trainAngle - da * (1 - ease));
      if (t >= 1) { anim = null; train.position.y = 0; placeTrain(); }
    }
    // menu drift / play framing
    const target = CAM_PLAY.clone().multiplyScalar(camScale());
    if (mode === 'menu') {
      target.x += Math.sin(elapsed * 0.11) * 2.4;
      target.y += Math.sin(elapsed * 0.07) * 0.7;
    }
    camera.position.lerp(target, 1 - Math.pow(0.0015, dt));
    if (shakeT > 0) {
      shakeT -= dt;
      camera.position.x += (Math.random() - .5) * 0.08;
      camera.position.y += (Math.random() - .5) * 0.06;
    }
    camera.lookAt(CAM_LOOK);
    if (windGain && !save.settings.muted) windGain.gain.value = 0.04 + Math.sin(elapsed * 0.4) * 0.015;
  }
  renderer.render(scene, camera);
}

// ---------- boot ----------
buildCells(level);
placeTrain(true);
refreshMenu();
const startParam = params.get('level');
if (startParam) startLevel(Math.max(1, Math.min(LEVELS.length, +startParam || 1)));
requestAnimationFrame(frame);

// playtest hook (deep links ?level=N&unlock=1; not in player UI)
window.__saltroad = {
  version: VERSION,
  state: () => ({
    level: level.id, district: level.district, mode, x: state.x, y: state.y, water: state.water,
    steps: state.steps, delivered: state.delivered.length,
    towns: level.towns.length, status: state.status, fares: save.fares,
    load: state.load, capacity: state.capacity, owned: { ...save.owned },
    storm: level.storm ? { atStep: level.storm.atStep, duration: level.storm.duration } : null,
  }),
  animating: () => !!anim,
};
