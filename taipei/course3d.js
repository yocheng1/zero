// 台北馬賽道立體小模型 v2：台北街廓、磁磚公寓、早晨光線、進去跑一下
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const C = window.COURSE;
const U = 10; // 1 km = 10 單位
const RED = 0xE8452C;
const FULL = C.DIST;

// ---------- 座標 ----------
const P = ([la, lo]) => { const [x, y] = C.raw([la, lo]); return new THREE.Vector3(x * U, 0, -y * U); };
const RP = C.R.map(P);
const KM = C.KM;
const elev = km => { for (const [a, b, c, d, h] of C.ELEV) { if (km < a || km > d) continue; if (km < b) return (km - a) / (b - a) * h; if (km <= c) return h; return (d - km) / (d - c) * h; } return 0; };
function seg_(km) { let i = 1; while (i < KM.length - 1 && KM[i] < km) i++; return i; }
function posAtK(km) { const i = seg_(km); const t = (km - KM[i - 1]) / ((KM[i] - KM[i - 1]) || 1); return RP[i - 1].clone().lerp(RP[i], THREE.MathUtils.clamp(t, 0, 1)); }
function at(km) {
  km = THREE.MathUtils.clamp(km, 0, FULL);
  const p = posAtK(km); p.y = elev(km);
  let dir = posAtK(Math.min(FULL, km + .1)).sub(posAtK(Math.max(0, km - .1))).setY(0);
  if (dir.lengthSq() < 1e-4) { const i = seg_(km); dir = RP[i].clone().sub(RP[i - 1]).setY(0); }
  return { p, dir: dir.normalize() };
}
const SAMPLES = []; for (let k = 0; k <= FULL + 1e-6; k += .05) SAMPLES.push(k);
const RV = C.RIVER.map(P);
const RVS = []; for (let i = 1; i < RV.length; i++) { const n = Math.ceil(RV[i].distanceTo(RV[i - 1]) / .5); for (let j = 0; j < n; j++) RVS.push(RV[i - 1].clone().lerp(RV[i], j / n)); } RVS.push(RV[RV.length - 1]);
const ROUTE2 = SAMPLES.filter((_, i) => i % 3 === 0).map(k => at(k).p);
function minDist(x, z, arr) { let m = 1e9; for (const p of arr) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); }
// 地理方向（台北街道大致正南北、正東西）
const EAST = P([25.05, 121.56]).sub(P([25.05, 121.55])).normalize();
const NORTH = P([25.06, 121.55]).sub(P([25.05, 121.55])).normalize();
const GRID_ROT = Math.atan2(EAST.x, EAST.z) - Math.PI / 2;

// ---------- 場景 ----------
const host = document.getElementById('mapScroll');
host.classList.add('is3d');
const box = document.createElement('div'); box.className = 'c3d'; host.prepend(box);
document.getElementById('mapSvg').hidden = true;
const coarse = matchMedia('(pointer:coarse)').matches;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.75 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.08;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
box.appendChild(renderer.domElement);
const scene = new THREE.Scene();
{ // 早晨天空
  const cv = document.createElement('canvas'); cv.width = 4; cv.height = 256; const cx = cv.getContext('2d');
  const g = cx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#6FA6D8'); g.addColorStop(.5, '#BCD8EA'); g.addColorStop(.76, '#FBDDBE'); g.addColorStop(1, '#F9D9BC');
  cx.fillStyle = g; cx.fillRect(0, 0, 4, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; scene.background = t;
}
scene.fog = new THREE.Fog(0xF3DCC8, 320, 760);
const camera = new THREE.PerspectiveCamera(32, 1, .05, 900);
const controls = new OrbitControls(camera, renderer.domElement);
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.screenSpacePanning = false; controls.enableDamping = true; controls.dampingFactor = .09;
controls.minDistance = 5; controls.maxDistance = 260; controls.maxPolarAngle = 1.3; controls.minPolarAngle = .3;

scene.add(new THREE.HemisphereLight(0xE3EEFA, 0xCBB89A, 1.05));
const sun = new THREE.DirectionalLight(0xFFD7AE, 2.6);
sun.castShadow = true; sun.shadow.mapSize.set(coarse ? 1536 : 2048, coarse ? 1536 : 2048);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 200 });
sun.shadow.bias = -.0005; sun.shadow.normalBias = .025;
scene.add(sun, sun.target);
// 12 月早上 7 點：太陽在東南東、很低，影子長
const sunGlow = (() => { const cv = document.createElement('canvas'); cv.width = cv.height = 256; const cx = cv.getContext('2d'); const g = cx.createRadialGradient(128, 128, 0, 128, 128, 128); g.addColorStop(0, 'rgba(255,250,235,1)'); g.addColorStop(.12, 'rgba(255,236,190,1)'); g.addColorStop(.35, 'rgba(255,200,140,.45)'); g.addColorStop(1, 'rgba(255,190,140,0)'); cx.fillStyle = g; cx.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); sp.scale.setScalar(120); sp.renderOrder = -1; scene.add(sp); return sp; })();
const SUN_DIR = EAST.clone().multiplyScalar(.9).add(NORTH.clone().multiplyScalar(-.42)).setY(.5).normalize();

const O = new THREE.Object3D(), CC = new THREE.Color();
const mats = {};
const mat = (c, opt) => { const k = c + (opt ? JSON.stringify(opt) : ''); return mats[k] || (mats[k] = new THREE.MeshLambertMaterial({ color: c, ...(opt || {}) })); };
const mesh = (g, c, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(g, typeof c === 'number' ? mat(c) : c); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };

// ---------- 底座小島 ----------
let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
for (const p of ROUTE2.concat(RVS)) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
minX -= 7; maxX += 7; minZ -= 7; maxZ += 7;
const CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2, RX = (maxX - minX) / 2 * 1.13, RZ = (maxZ - minZ) / 2 * 1.16;
const wob = a => 1 + .035 * Math.sin(a * 3 + .7) + .025 * Math.sin(a * 7 + 2.1) + .015 * Math.sin(a * 13);
const edge = (a, sc = 1) => { const c = Math.cos(a), sn = Math.sin(a); const e = Math.pow(Math.pow(Math.abs(c), 4) + Math.pow(Math.abs(sn), 4), -1 / 4) * wob(a) * sc; return [CX + c * RX * e, CZ + sn * RZ * e]; };
function blob(sc) { const sh = new THREE.Shape(); for (let i = 0; i <= 160; i++) { const [x, z] = edge(i / 160 * Math.PI * 2, sc); i ? sh.lineTo(x, -z) : sh.moveTo(x, -z); } return sh; }
{
  const g = new THREE.ExtrudeGeometry(blob(1), { depth: 2.4, bevelEnabled: true, bevelThickness: .5, bevelSize: .5, bevelSegments: 3, curveSegments: 4 });
  g.rotateX(-Math.PI / 2); g.translate(0, -2.9, 0);
  const land = new THREE.Mesh(g, [mat(0xE9E3D7), mat(0xC9A97E)]); land.receiveShadow = true; scene.add(land);
  const bg = new THREE.ExtrudeGeometry(blob(1.045), { depth: .6, bevelEnabled: true, bevelThickness: .3, bevelSize: .6, bevelSegments: 3 }); bg.rotateX(-Math.PI / 2); bg.translate(0, -2.55, 0);
  const beach = new THREE.Mesh(bg, mat(0xF3E4C2)); beach.receiveShadow = true; scene.add(beach);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(1000, 1000), new THREE.MeshPhongMaterial({ color: 0x86C9DB, shininess: 60, specular: 0x334455 })); sea.rotation.x = -Math.PI / 2; sea.position.y = -2.2; scene.add(sea);
  // 海上小島與帆船
  for (const [a, r, s2] of [[.6, 1.42, 3], [2.4, 1.38, 2.2], [3.9, 1.4, 2.6], [5.3, 1.45, 1.8]]) { const [x, z] = edge(a, r); const isl = mesh(new THREE.SphereGeometry(s2, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0x9CCB7E, x, -2.25, z); isl.scale.y = .45; scene.add(isl); const sd = mesh(new THREE.CylinderGeometry(s2 * 1.15, s2 * 1.2, .2, 18), 0xF3E4C2, x, -2.2, z, false); scene.add(sd); for (let t = 0; t < 3; t++) { const tr = mesh(new THREE.IcosahedronGeometry(.45, 0), 0x6FA95F, x + (t - 1) * .7, -1.2 + t % 2 * .2, z + (t % 2) * .5); scene.add(tr); } }
}
const BOATS = [];
for (const [a, r] of [[1.2, 1.25], [3.2, 1.22], [4.6, 1.28], [5.9, 1.24]]) { const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(.9, .25, .35), 0xffffff, 0, 0, 0)); const sl = mesh(new THREE.ConeGeometry(.35, 1, 3), [0xE8452C, 0xF2C14E, 0x2C63A8, 0xffffff][BOATS.length % 4], 0, .65, 0); sl.scale.z = .15; g.add(sl); const [x, z] = edge(a, r); g.position.set(x, -2.05, z); scene.add(g); BOATS.push({ g, a, r }); }
const CLOUDS = [];
for (let i = 0; i < 6; i++) { const g = new THREE.Group(); for (let j = 0; j < 4; j++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1.4 + (j % 2) * .6, 1), new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: .55, flatShading: true, transparent: true, opacity: .9 })); m.position.set(j * 1.5 - 2, (j % 2) * .5, (j % 3) * .6); g.add(m); } g.position.set(CX + (i / 6 - .5) * RX * 2.4, 26 + (i % 3) * 4, CZ + ((i * 37) % 9 / 9 - .5) * RZ * 2); g.scale.setScalar(.9 + (i % 3) * .3); scene.add(g); CLOUDS.push(g); }
const inIsland = (x, z, m = 1.5) => { const a = Math.atan2(z - CZ, x - CX); const [ex, ez] = edge(a, 1); return Math.hypot(x - CX, z - CZ) < Math.hypot(ex - CX, ez - CZ) - m; };

// 帶狀（河、路）
function ribbon(pts, w, y, material, ys) {
  const pos = [], idx = [], uv = []; let acc = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = b.clone().sub(a).setY(0).normalize(); const n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(w / 2);
    const yy = y + (ys ? ys[i] : 0); if (i) acc += pts[i].distanceTo(pts[i - 1]);
    pos.push(pts[i].x + n.x, yy, pts[i].z + n.z, pts[i].x - n.x, yy, pts[i].z - n.z); uv.push(0, acc, 1, acc);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, typeof material === 'number' ? new THREE.MeshLambertMaterial({ color: material, side: THREE.DoubleSide }) : material); m.receiveShadow = true; return m;
}

// ---------- 街廓（台北棋盤路網） ----------
const LAT0 = 25.006, LAT1 = 25.100, LON0 = 121.488, LON1 = 121.640, DLA = .0031, DLO = .0034;
const roadMat = new THREE.MeshLambertMaterial({ color: 0xCFCAC0 });
const roadMain = new THREE.MeshLambertMaterial({ color: 0xC4BEB3 });
{
  const g = new THREE.BoxGeometry(1, .02, 1);
  const lines = [];
  for (let la = LAT0, i = 0; la <= LAT1; la += DLA, i++) lines.push([P([la, LON0]), P([la, LON1]), i % 3 === 0]);
  for (let lo = LON0, i = 0; lo <= LON1; lo += DLO, i++) lines.push([P([LAT0, lo]), P([LAT1, lo]), i % 3 === 0]);
  // 只畫在島上的部分，切成小段
  const segs = [];
  for (const [a, b, main] of lines) { const n = Math.ceil(a.distanceTo(b) / 2); for (let j = 0; j < n; j++) { const p0 = a.clone().lerp(b, j / n), p1 = a.clone().lerp(b, (j + 1) / n); const m = p0.clone().lerp(p1, .5); if (inIsland(m.x, m.z, 1) && minDist(m.x, m.z, RVS) > 1.5) segs.push([p0, p1, main]); } }
  for (const main of [false, true]) {
    const list = segs.filter(s => s[2] === main); const im = new THREE.InstancedMesh(g, main ? roadMain : roadMat, list.length); const o = new THREE.Object3D();
    list.forEach(([p0, p1], i) => { const d = p1.clone().sub(p0); o.position.copy(p0).lerp(p1, .5).setY(.01); o.rotation.set(0, Math.atan2(d.x, d.z), 0); o.scale.set(main ? .5 : .3, 1, d.length() + (main ? .5 : .3)); o.updateMatrix(); im.setMatrixAt(i, o.matrix); });
    im.receiveShadow = true; scene.add(im);
  }
}
// 街廓地面：粉彩拼布
{
  const PAL = [0xEFE6D8, 0xF3E5DE, 0xE4ECDF, 0xEAE6F0, 0xF4EDD8, 0xE7EEF1];
  const cells = [];
  for (let la = LAT0 + DLA / 2; la < LAT1; la += DLA) for (let lo = LON0 + DLO / 2; lo < LON1; lo += DLO) { const c = P([la, lo]); if (inIsland(c.x, c.z, 1.6) && minDist(c.x, c.z, RVS) > 2.2) cells.push(c); }
  const a = P([LAT0 + DLA, LON0]).sub(P([LAT0, LON0])).length(), b = P([LAT0, LON0 + DLO]).sub(P([LAT0, LON0])).length();
  const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial(), cells.length);
  cells.forEach((c, i) => { O.position.set(c.x, .006, c.z); O.rotation.set(0, GRID_ROT, 0); O.scale.set(b * .9, 1, a * .9); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.setColorAt(i, CC.setHex(PAL[(i * 5 + Math.floor(i / 7)) % PAL.length])); });
  im.receiveShadow = true; scene.add(im);
}
// 公園
const PARK_RECT = [[25.0325, 121.5345, .0046, .0044], [25.0412, 121.5153, .0022, .0016], [25.0355, 121.5215, .0028, .0026]];
const PARK_PTS = [];
for (const [la, lo, dla, dlo] of PARK_RECT) {
  const c = P([la, lo]), a = P([la + dla / 2, lo]).sub(c), b = P([la, lo + dlo / 2]).sub(c);
  const g = new THREE.PlaneGeometry(1, 1); const m = mesh(g, 0xBFD9A4, c.x, .025, c.z, false); m.rotation.x = -Math.PI / 2; m.rotation.z = GRID_ROT + Math.PI / 2; m.scale.set(b.length() * 2, a.length() * 2, 1); scene.add(m);
  PARK_PTS.push([c, Math.max(a.length(), b.length())]);
}
const inPark = (x, z) => PARK_PTS.some(([c, r]) => Math.hypot(c.x - x, c.z - z) < r * .95);

// 河與河濱
scene.add(ribbon(RVS, 5.4, .014, 0xC3DDA6));
scene.add(ribbon(RVS, 3.0, .02, 0xE8E0CF)); // 堤岸步道
scene.add(ribbon(RVS, 2.5, .032, new THREE.MeshPhongMaterial({ color: 0x5FAFCF, shininess: 80, specular: 0x557788, side: THREE.DoubleSide })));

// 賽道
const RS = SAMPLES.map(k => at(k).p), RY = SAMPLES.map(k => elev(k));
scene.add(ribbon(RS, 1.05, .05, 0x5E5E62, RY)); // 柏油
{ // 白色邊線
  const L = [], Rr = []; RS.forEach((p, i) => { const { dir } = at(SAMPLES[i]); const n = new THREE.Vector3(-dir.z, 0, dir.x); L.push(p.clone().addScaledVector(n, .48)); Rr.push(p.clone().addScaledVector(n, -.48)); });
  scene.add(ribbon(L, .04, .062, 0xF4F1EA, RY)); scene.add(ribbon(Rr, .04, .062, 0xF4F1EA, RY));
}
const routeLine = ribbon(RS, .38, .066, 0xEF7A61, RY); scene.add(routeLine);
{ const D = []; for (let k = .02; k < FULL; k += .045) { const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const s of [-1, 1]) D.push([p.x + n.x * .3 * s, p.y + .07, p.z + n.z * .3 * s, Math.atan2(dir.x, dir.z)]); }
  const dm = new THREE.InstancedMesh(new THREE.PlaneGeometry(.028, .16).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xF4F1EA }), D.length); const o = new THREE.Object3D();
  D.forEach(([x, y, z, r], i) => { o.position.set(x, y, z); o.rotation.set(0, r, 0); o.updateMatrix(); dm.setMatrixAt(i, o.matrix); }); dm.receiveShadow = true; scene.add(dm); }
let doneLine = null;
function setDone(km) {
  if (doneLine) { scene.remove(doneLine); doneLine.geometry.dispose(); }
  const n = Math.max(2, Math.round(km / .05) + 1);
  doneLine = ribbon(RS.slice(0, n), .4, .075, 0xC72F1A, RY.slice(0, n)); scene.add(doneLine);
}
for (let k = .2; k < FULL; k += .3) { if (elev(k) < .15) continue; const { p } = at(k); if (p.y > .15) scene.add(mesh(new THREE.BoxGeometry(.24, p.y, .24), 0xCFC8BC, p.x, p.y / 2, p.z)); }
{ const ks = SAMPLES.filter(k => elev(k) > .01); scene.add(ribbon(ks.map(k => at(k).p), 1.25, -.06, 0xB9B1A4, ks.map(k => elev(k)))); }

// ---------- 地標 ----------
const LMK = [];
const L = (la, lo) => P([la, lo]);
function addLM(group, la, lo, rad) { const p = L(la, lo); group.position.copy(p); group.rotation.y = GRID_ROT; scene.add(group); LMK.push([p, rad]); return group; }
const glass = new THREE.MeshPhongMaterial({ color: 0x8FB3BE, shininess: 90, specular: 0x99bbcc });
{ // 台北101
  const g = new THREE.Group(); let y = 0;
  g.add(mesh(new THREE.BoxGeometry(1.6, 1, 1.6), glass, 0, .5, 0)); y = 1;
  for (let i = 0; i < 8; i++) { const m = mesh(new THREE.CylinderGeometry(.74, .56, 1, 4), glass, 0, y + .5, 0); m.rotation.y = Math.PI / 4; g.add(m); g.add(mesh(new THREE.BoxGeometry(1.08, .05, 1.08), 0x6E8F99, 0, y + .02, 0)); y += 1; }
  g.add(mesh(new THREE.BoxGeometry(.55, .7, .55), glass, 0, y + .35, 0)); g.add(mesh(new THREE.CylinderGeometry(.04, .09, 1.6, 6), 0xEDEDED, 0, y + 1.5, 0));
  addLM(g, 25.0336, 121.5648, 1.6);
}
{ // 市政府
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3.2, 1.2, 1.7), 0xE7E1D5, 0, .6, 0)); g.add(mesh(new THREE.BoxGeometry(1.1, .5, 1.8), 0xD8D0C2, 0, 1.45, 0));
  addLM(g, 25.0358, 121.5640, 2);
}
{ // 中正紀念堂
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3.4, .06, 3.4), 0xF3EFE7, 0, .04, 0, false));
  g.add(mesh(new THREE.BoxGeometry(1.4, .5, 1.4), 0xFAFAF7, 0, .33, 0)); g.add(mesh(new THREE.BoxGeometry(1, .85, 1), 0xFAFAF7, 0, .95, 0));
  const r1 = mesh(new THREE.ConeGeometry(.98, .55, 8), 0x2C63A8, 0, 1.6, 0); r1.rotation.y = Math.PI / 8; g.add(r1);
  const r2 = mesh(new THREE.ConeGeometry(.64, .52, 8), 0x2C63A8, 0, 2.05, 0); r2.rotation.y = Math.PI / 8; g.add(r2);
  g.add(mesh(new THREE.SphereGeometry(.07, 8, 6), 0xE2B24A, 0, 2.36, 0));
  addLM(g, 25.0346, 121.5216, 2);
}
{ // 總統府
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3, .9, 1.2), 0xBF5F44, 0, .45, 0)); g.add(mesh(new THREE.BoxGeometry(3.05, .07, 1.25), 0xEFE5D6, 0, .3, 0));
  g.add(mesh(new THREE.BoxGeometry(.55, 2.2, .55), 0xBF5F44, 0, 1.1, .1)); g.add(mesh(new THREE.ConeGeometry(.42, .5, 4), 0xEFE5D6, 0, 2.45, .1));
  addLM(g, 25.0401, 121.5117, 2);
}
{ // 景福門
  const g = new THREE.Group(); g.add(mesh(new THREE.CylinderGeometry(.7, .7, .05, 24), 0xBFD9A4, 0, .03, 0, false));
  g.add(mesh(new THREE.BoxGeometry(.6, .35, .4), 0xD9C7A8, 0, .18, 0)); const rf = mesh(new THREE.CylinderGeometry(.01, .5, .25, 4), 0xC0463A, 0, .48, 0); rf.rotation.y = Math.PI / 4; rf.scale.set(1.3, 1, .9); g.add(rf);
  addLM(g, 25.0397, 121.5190, 1);
}
{ // 圓山大飯店
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.6, 1, 1), 0xC23A31, 0, .5, 0));
  for (let i = 0; i < 6; i++) g.add(mesh(new THREE.BoxGeometry(.08, .9, .02), 0xD8B24A, -1.1 + i * .44, .5, .51, false));
  const roof = mesh(new THREE.CylinderGeometry(.01, 1, .6, 4, 1), 0xE3A635, 0, 1.3, 0); roof.scale.set(1.9, 1, .75); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(2.8, .1, 1.2), 0x2F7A50, 0, 1.02, 0));
  addLM(g, 25.0794, 121.5262, 2);
}
let wheel;
{ // 美麗華
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.4, .9, 1.6), 0xEDE8DF, 0, .45, 0));
  wheel = new THREE.Group(); wheel.position.set(.4, 2.3, 0);
  wheel.add(mesh(new THREE.TorusGeometry(1.25, .06, 6, 32), RED));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const s = mesh(new THREE.BoxGeometry(.025, 1.25, .025), 0xffffff, Math.cos(a) * .62, Math.sin(a) * .62, 0); s.rotation.z = a - Math.PI / 2; wheel.add(s); wheel.add(mesh(new THREE.BoxGeometry(.17, .15, .17), [0xF2C14E, 0x6EC3E3, 0xffffff][i % 3], Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0)); }
  g.add(wheel); g.add(mesh(new THREE.BoxGeometry(.08, 1.4, .08), 0xffffff, .4, 1.4, .1));
  addLM(g, 25.0836, 121.5577, 2);
}
{ // 臺北田徑場
  const g = new THREE.Group();
  const ring = new THREE.Shape(); ring.absellipse(0, 0, 2.3, 1.5, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, 0, 1.8, 1.05, 0, Math.PI * 2); ring.holes.push(hole);
  const tg = new THREE.ExtrudeGeometry(ring, { depth: .06, bevelEnabled: false }); tg.rotateX(-Math.PI / 2);
  const track = new THREE.Mesh(tg, mat(0xC9503A)); track.receiveShadow = true; g.add(track);
  const f = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(0x7FBF63)); f.scale.set(1.8, 1.05, 1); f.rotation.x = -Math.PI / 2; f.position.y = .05; g.add(f);
  g.add(mesh(new THREE.BoxGeometry(3.6, .7, .5), 0xE4DDCF, 0, .35, -1.85)); g.add(mesh(new THREE.BoxGeometry(3.6, .08, .75), 0xffffff, 0, .9, -1.85));
  addLM(g, 25.0489, 121.5517, 2.4);
}
{ // 小巨蛋
  const g = new THREE.Group(); const d = mesh(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), 0xF3F1EC); d.scale.set(1.3, .65, 1.1); g.add(d);
  addLM(g, 25.0517, 121.5497, 1.6);
}
const nearLM = (x, z) => LMK.some(([p, r]) => Math.hypot(p.x - x, p.z - z) < r + .5);

// ---------- 台北公寓（磁磚、窗戶、騎樓、頂樓加蓋、水塔、招牌） ----------
function facadeMat(shiny) {
  const m = shiny ? new THREE.MeshPhongMaterial({ shininess: 70, specular: 0x6688aa }) : new THREE.MeshLambertMaterial();
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n vec4 w4 = modelMatrix * instanceMatrix * vec4(transformed,1.0); vWP = w4.xyz; vWN = normalize(mat3(modelMatrix * instanceMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP; varying vec3 vWN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
 if (abs(vWN.y) < 0.5) {
   vec2 t = normalize(vec2(-vWN.z, vWN.x));
   float u = dot(vWP.xz, t), v = vWP.y;
   float fl = fract(v * ${shiny ? '14.0' : '9.0'}), co = fract(u * ${shiny ? '12.0' : '6.5'});
   float win = step(0.2, fl) * step(fl, ${shiny ? '0.9' : '0.62'}) * step(0.18, co) * step(co, ${shiny ? '0.92' : '0.78'});
   float base = 1.0 - step(0.13, v);
   vec3 gl = mix(vec3(0.36, 0.45, 0.5), vec3(0.72, 0.8, 0.84), smoothstep(0.0, 1.0, fl));
   diffuseColor.rgb = mix(diffuseColor.rgb, gl, win * ${shiny ? '0.5' : '0.62'} * (1.0 - base));
   diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.45, base);
   diffuseColor.rgb *= 0.97 + 0.03 * step(0.5, fract(v * 40.0));
 }`);
  };
  return m;
}
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const blocks = [], trees = [], tanks = [], sheds = [], signs = [];
const TILES = [0xDCCDB4, 0xCFC0A9, 0xE4D9C6, 0xC6C8C4, 0xD8C5B8, 0xEDE8DE, 0xBDB3A4, 0xE1D3BF];
const TOWER = [0x9DB5BF, 0xB4C3C8, 0x8EA7B3, 0xC9D0D2];
const C101 = L(25.0336, 121.5648);
// 每個街廓內排 3x3 棟
for (let la = LAT0 + DLA / 2; la < LAT1; la += DLA) for (let lo = LON0 + DLO / 2; lo < LON1; lo += DLO) {
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const c = P([la + a * DLA * .27, lo + b * DLO * .27]); const x = c.x, z = c.z;
    if (!inIsland(x, z, 2.2)) continue;
    if (Math.hypot(x - RP[0].x, z - RP[0].z) < 4.6) continue;
    const dr = minDist(x, z, ROUTE2), dv = minDist(x, z, RVS);
    if (dv < 3) { if (dv > 1.6 && rnd() < .5) trees.push([x + (rnd() - .5) * .4, z + (rnd() - .5) * .4, .8 + rnd() * .4]); continue; }
    if (inPark(x, z)) { for (let j = 0; j < 3; j++) trees.push([x + (rnd() - .5) * .9, z + (rnd() - .5) * .9, .9 + rnd() * .5]); continue; }
    if (dr < 1.0 || nearLM(x, z)) { if (dr > .8 && rnd() < .3) trees.push([x, z, .9]); continue; }
    if (rnd() < .1) { trees.push([x, z, 1]); continue; }
    const d101 = Math.hypot(x - C101.x, z - C101.z), xinyi = d101 < 11;
    const w = .62 + rnd() * .22, d = .62 + rnd() * .22;
    const far = Math.min(1, (dr - 1) / 5);
    const h = xinyi && rnd() < .45 ? 1.4 + rnd() * 2.6 : .45 + rnd() ** 1.8 * (.7 + far * .9);
    const tower = xinyi && h > 1.4;
    blocks.push({ x, z, w, d, h, tower, c: tower ? TOWER[blocks.length % 4] : TILES[(blocks.length * 7) % TILES.length] });
    if (!tower) {
      if (rnd() < .55) tanks.push([x + (rnd() - .5) * w * .5, h, z + (rnd() - .5) * d * .5]);
      if (rnd() < .4) sheds.push([x + (rnd() - .5) * w * .2, h, z + (rnd() - .5) * d * .2, w * (.45 + rnd() * .3), d * (.45 + rnd() * .3), rnd() < .5 ? 0x8DA2B4 : 0xB9B2A3]);
      if (dr < 2.4 && rnd() < .7) signs.push([x, z, w, d, h]);
    }
  }
}
// 林蔭大道（仁愛路、中山北路、北安路）
for (const [a, b] of [[.6, 5.2], [10.6, 14.4], [15.2, 17.6]]) for (let k = a; k < b; k += .16) { const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const s of [-1, 1]) trees.push([p.x + n.x * .78 * s, p.z + n.z * .78 * s, 1.05]); }
{
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0);
  for (const tw of [false, true]) {
    const list = blocks.filter(b => b.tower === tw); const im = new THREE.InstancedMesh(geo, facadeMat(tw), list.length);
    list.forEach((b, i) => { O.position.set(b.x, 0, b.z); O.rotation.set(0, GRID_ROT, 0); O.scale.set(b.w, b.h, b.d); O.updateMatrix(); im.setMatrixAt(i, O.matrix); im.setColorAt(i, CC.setHex(b.c)); });
    im.castShadow = im.receiveShadow = true; scene.add(im);
  }
  // 女兒牆
  const pm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), mat(0xE9E4DA), blocks.length);
  blocks.forEach((b, i) => { O.position.set(b.x, b.h, b.z); O.rotation.set(0, GRID_ROT, 0); O.scale.set(b.w * 1.02, .04, b.d * 1.02); O.updateMatrix(); pm.setMatrixAt(i, O.matrix); });
  pm.castShadow = true; scene.add(pm);
  // 水塔
  const tk = new THREE.InstancedMesh(new THREE.CylinderGeometry(.07, .07, .14, 10).translate(0, .14, 0), new THREE.MeshPhongMaterial({ color: 0xD4D8DB, shininess: 70 }), tanks.length);
  tanks.forEach(([x, y, z], i) => { O.position.set(x, y, z); O.rotation.set(0, 0, 0); O.scale.set(1, 1, 1); O.updateMatrix(); tk.setMatrixAt(i, O.matrix); }); tk.castShadow = true; scene.add(tk);
  // 頂樓加蓋鐵皮屋
  const sh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial(), sheds.length);
  sheds.forEach(([x, y, z, w, d, c], i) => { O.position.set(x, y, z); O.rotation.set(0, GRID_ROT, 0); O.scale.set(w, .15, d); O.updateMatrix(); sh.setMatrixAt(i, O.matrix); sh.setColorAt(i, CC.setHex(c)); }); sh.castShadow = true; scene.add(sh);
  // 直立招牌
  const SC = [0xE8452C, 0xF2C14E, 0x2C63A8, 0xFFFFFF, 0x2F7A50, 0xF08FA8];
  const sg = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial(), signs.length * 2);
  let n = 0;
  signs.forEach(([x, z, w, d, h]) => {
    const near = ROUTE2.reduce((m, p) => { const dd = (p.x - x) ** 2 + (p.z - z) ** 2; return dd < m[0] ? [dd, p] : m; }, [1e9, null])[1];
    const v = new THREE.Vector3(near.x - x, 0, near.z - z).normalize();
    for (let j = 0; j < 2; j++) { const off = (j - .5) * w * .5; const side = new THREE.Vector3(-v.z, 0, v.x);
      O.position.set(x + v.x * (Math.min(w, d) / 2 + .05) + side.x * off, .2 + Math.min(h - .25, .35) * .5 + .05, z + v.z * (Math.min(w, d) / 2 + .05) + side.z * off);
      O.rotation.set(0, Math.atan2(v.x, v.z), 0); O.scale.set(.03, Math.min(h - .15, .38), .13); O.updateMatrix(); sg.setMatrixAt(n, O.matrix); sg.setColorAt(n, CC.setHex(SC[(n * 5) % SC.length])); n++; }
  });
  sg.count = n; sg.castShadow = true; scene.add(sg);
  // 樹
  const tg = new THREE.IcosahedronGeometry(.33, 1).translate(0, .62, 0), kg = new THREE.CylinderGeometry(.045, .06, .4, 6).translate(0, .2, 0);
  const tm = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ flatShading: true }), trees.length);
  const km_ = new THREE.InstancedMesh(kg, mat(0x8A6A4B), trees.length);
  const tp = [0x7FB86C, 0x93C67C, 0x6FA95F, 0xA1CF87, 0x86BB6A];
  trees.forEach(([x, z, s], i) => { O.position.set(x, 0, z); O.rotation.set(0, rnd() * 3, 0); O.scale.set(s, s * (.9 + rnd() * .3), s); O.updateMatrix(); tm.setMatrixAt(i, O.matrix); km_.setMatrixAt(i, O.matrix); tm.setColorAt(i, CC.setHex(tp[i % 5])); });
  tm.castShadow = true; km_.castShadow = true; scene.add(tm, km_);
}

// ---------- 公里牌、拱門、補給站 ----------
function textTex(lines, w = 256, h = 128, bg = '#fff', fg = '#1c1a17', big = 76) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const cx = cv.getContext('2d');
  cx.fillStyle = bg; cx.fillRect(0, 0, w, h); cx.fillStyle = fg; cx.textAlign = 'center'; cx.textBaseline = 'middle';
  cx.font = `800 ${big}px -apple-system,"PingFang TC","Noto Sans TC",sans-serif`; cx.fillText(lines, w / 2, h / 2 + 4);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
for (let k = 1; k < FULL; k++) {
  const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x);
  const g = new THREE.Group(); g.position.copy(p).addScaledVector(n, .6); g.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI;
  g.add(mesh(new THREE.CylinderGeometry(.015, .015, .42, 6), 0x777777, 0, .21, 0));
  const b = new THREE.Mesh(new THREE.PlaneGeometry(.26, .13), new THREE.MeshBasicMaterial({ map: textTex(`${k}K`, 256, 128, '#E8452C', '#fff'), side: THREE.DoubleSide })); b.position.y = .46; g.add(b);
  scene.add(g);
}
function arch(km, label) {
  const { p, dir } = at(km); const g = new THREE.Group(); g.position.copy(p); g.rotation.y = Math.atan2(dir.x, dir.z);
  const tg = new THREE.TorusGeometry(.66, .055, 10, 28, Math.PI); g.add(mesh(tg, RED, 0, .02, 0));
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(.9, .2), new THREE.MeshBasicMaterial({ map: textTex(label, 512, 112, '#ffffff', '#E8452C', 70), side: THREE.DoubleSide }));
  plate.position.set(0, .74, 0); plate.scale.setScalar(.7); plate.rotation.y = Math.PI; g.add(plate); scene.add(g);
}
arch(.32, 'START'); arch(FULL - .03, 'FINISH');
const SUP = [];
const VOL = [];
for (let k = 2.5; k < FULL; k += 2.5) {
  if (elev(k) > .01 || elev(k - .15) > .01 || k > FULL - .5) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const s = Math.round(k / 2.5) % 2 ? 1 : -1;
  const t = mesh(new THREE.BoxGeometry(.9, .2, .26), 0x2C63A8, p.x + n.x * .7 * s, .1, p.z + n.z * .7 * s); t.rotation.y = Math.atan2(dir.x, dir.z); scene.add(t);
  t.add(mesh(new THREE.BoxGeometry(.92, .03, .28), 0xffffff, 0, .115, 0)); for (let j = -3; j <= 3; j++) t.add(mesh(new THREE.CylinderGeometry(.028, .022, .07, 8), j % 2 ? 0xF2C14E : 0xffffff, j * .12, .165, 0, false));
  for (let j = -1; j <= 1; j += 2) VOL.push({ x: p.x + n.x * .86 * s + dir.x * j * .25, z: p.z + n.z * .86 * s + dir.z * j * .25, face: Math.atan2(-n.x * s, -n.z * s), ph: rnd() * 6, c: 0x2C63A8 });
  SUP.push({ k, s, cups: [] }); t.children.slice(1).forEach(c => SUP[SUP.length - 1].cups.push(c));
}

// ---------- 街景細節 ----------
{
  // 路邊護欄（橘白相間）
  const bar = [], lamp = [], flag = [], scoot = [], stripe = [];
  for (let k = .05; k < FULL; k += .1) { const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const sd of [-1, 1]) bar.push([p.x + n.x * .55 * sd, p.y, p.z + n.z * .55 * sd, Math.atan2(dir.x, dir.z), Math.round(k * 10) % 2]); }
  // 路燈與賽事旗幟
  for (let k = .15; k < FULL; k += .26) { const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const sd = Math.round(k / .26) % 2 ? 1 : -1; lamp.push([p.x + n.x * .9 * sd, p.y, p.z + n.z * .9 * sd, Math.atan2(dir.x, dir.z) + (sd > 0 ? Math.PI : 0)]); }
  // 機車（台北街頭）
  for (let k = .4; k < FULL; k += .22) { if (elev(k) > .01 || rnd() < .45) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const sd = rnd() < .5 ? 1 : -1; for (let j = 0; j < 3; j++) scoot.push([p.x + n.x * 1.12 * sd + dir.x * j * .13, p.z + n.z * 1.12 * sd + dir.z * j * .13, Math.atan2(n.x, n.z), (j + Math.round(k * 7)) % 5]); }
  // 路口斑馬線
  for (let i = 1; i < RP.length - 1; i++) { const k = KM[i]; if (elev(k) > .01) continue; const { p, dir } = at(k); for (const off of [-.55, .55]) for (let j = -2; j <= 2; j++) { const n = new THREE.Vector3(-dir.z, 0, dir.x); stripe.push([p.x + dir.x * off + n.x * j * .19, p.z + dir.z * off + n.z * j * .19, Math.atan2(dir.x, dir.z)]); } }
  const inst = (g, m, list, fn) => { const im = new THREE.InstancedMesh(g, m, list.length); list.forEach((q, i) => { fn(q, i); O.updateMatrix(); im.setMatrixAt(i, O.matrix); }); im.castShadow = true; im.receiveShadow = true; scene.add(im); return im; };
  const bm = inst(new THREE.BoxGeometry(.2, .1, .03).translate(0, .05, 0), new THREE.MeshLambertMaterial(), bar, ([x, y, z, r]) => { O.position.set(x, y, z); O.rotation.set(0, r, 0); O.scale.set(1, 1, 1); });
  bar.forEach((q, i) => bm.setColorAt(i, CC.setHex(q[4] ? 0xF39C4A : 0xffffff)));
  inst(new THREE.CylinderGeometry(.012, .016, .75, 6).translate(0, .375, 0), mat(0x6B6E73), lamp, ([x, y, z]) => { O.position.set(x, y, z); O.rotation.set(0, 0, 0); });
  inst(new THREE.BoxGeometry(.2, .03, .04).translate(.08, .75, 0), mat(0x6B6E73), lamp, ([x, y, z, r]) => { O.position.set(x, y, z); O.rotation.set(0, r + Math.PI / 2, 0); });
  const fm = inst(new THREE.PlaneGeometry(.1, .2).translate(.06, .55, 0), new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), lamp, ([x, y, z, r]) => { O.position.set(x, y, z); O.rotation.set(0, r + Math.PI / 2, 0); });
  lamp.forEach((q, i) => fm.setColorAt(i, CC.setHex(i % 2 ? 0xE8452C : 0xffffff)));
  const SCC = [0xFFFFFF, 0x9FB8C8, 0xE8452C, 0x2A2A2A, 0xF2C14E];
  const sb = inst(new THREE.BoxGeometry(.05, .07, .16).translate(0, .06, 0), new THREE.MeshLambertMaterial(), scoot, ([x, z, r]) => { O.position.set(x, 0, z); O.rotation.set(0, r, 0); });
  scoot.forEach((q, i) => sb.setColorAt(i, CC.setHex(SCC[q[3]])));
  inst(new THREE.BoxGeometry(.045, .02, .08).translate(0, .105, -.02), mat(0x2A2A2A), scoot, ([x, z, r]) => { O.position.set(x, 0, z); O.rotation.set(0, r, 0); });
  inst(new THREE.TorusGeometry(.03, .01, 4, 10).rotateY(Math.PI / 2).translate(0, .03, .06), mat(0x222222), scoot, ([x, z, r]) => { O.position.set(x, 0, z); O.rotation.set(0, r, 0); });
  const sm = inst(new THREE.PlaneGeometry(.09, .3).rotateX(-Math.PI / 2), mat(0xF7F5EF), stripe, ([x, z, r]) => { O.position.set(x, .068, z); O.rotation.set(0, r, 0); }); sm.castShadow = false;
  // 跨河的橋
  const BR = [[25.0770, 121.5480], [25.0652, 121.5700], [25.0607, 121.5760], [25.0579, 121.5920], [25.0566, 121.6180], [25.0750, 121.5300]];
  for (const [la, lo] of BR) {
    const c = P([la, lo]); let j = 0, best = 1e9; RVS.forEach((q, i) => { const d = q.distanceTo(c); if (d < best) { best = d; j = i; } });
    const t = RVS[Math.min(RVS.length - 1, j + 1)].clone().sub(RVS[Math.max(0, j - 1)]).setY(0).normalize(); const pc = RVS[j];
    const g = new THREE.Group(); g.position.set(pc.x, 0, pc.z); g.rotation.y = Math.atan2(t.x, t.z) + Math.PI / 2;
    g.add(mesh(new THREE.BoxGeometry(.7, .08, 3.6), 0xD9D3C7, 0, .32, 0)); g.add(mesh(new THREE.BoxGeometry(.04, .1, 3.6), 0xffffff, .33, .41, 0)); g.add(mesh(new THREE.BoxGeometry(.04, .1, 3.6), 0xffffff, -.33, .41, 0));
    for (const z of [-.8, .8]) g.add(mesh(new THREE.BoxGeometry(.3, .32, .2), 0xC9C2B5, 0, .14, z));
    const a2 = mesh(new THREE.TorusGeometry(1.1, .045, 6, 24, Math.PI), 0xE8452C, 0, .32, 0); a2.rotation.y = Math.PI / 2; a2.scale.set(1, .45, 1); if (lo < 121.55) g.add(a2);
    scene.add(g);
  }
  // 北邊的陽明山
  const na = Math.atan2(NORTH.z, NORTH.x);
  for (const [da, r, sc, h] of [[-.25, 1.32, 13, 5], [.1, 1.38, 16, 7], [.42, 1.3, 11, 4]]) { const [x, z] = edge(na + da, r); const m = mesh(new THREE.IcosahedronGeometry(1, 1), 0x8DBE78, x, -2.2, z); m.scale.set(sc, h, sc * .8); m.material = new THREE.MeshLambertMaterial({ color: 0x8DBE78, flatShading: true }); scene.add(m); }
}

// ---------- 小人 ----------
const PG = {
  torso: new THREE.CapsuleGeometry(.066, .1, 3, 10).translate(0, .265, 0),
  shorts: new THREE.CylinderGeometry(.07, .074, .075, 10).translate(0, .175, 0),
  leg: new THREE.CapsuleGeometry(.026, .12, 2, 6).translate(0, -.085, 0),
  shoe: new THREE.BoxGeometry(.055, .035, .09).translate(0, -.175, .016),
  arm: new THREE.CapsuleGeometry(.02, .1, 2, 6).translate(0, -.065, 0),
  head: new THREE.SphereGeometry(.072, 14, 10).translate(0, .43, 0),
  hair: new THREE.SphereGeometry(.075, 14, 10, 0, Math.PI * 2, 0, Math.PI * .52).translate(0, .438, -.008),
  eyeL: new THREE.SphereGeometry(.011, 6, 4).translate(-.025, .435, .066),
  eyeR: new THREE.SphereGeometry(.011, 6, 4).translate(.025, .435, .066),
  cap: new THREE.CylinderGeometry(.074, .077, .045, 14).translate(0, .478, 0),
  brim: new THREE.BoxGeometry(.11, .012, .075).translate(0, .462, .075),
  bib: new THREE.PlaneGeometry(.075, .055).translate(0, .265, .069),
  sign: new THREE.BoxGeometry(.26, .16, .012).translate(0, .7, .03),
};
const SHIRTS = [0xE8452C, 0x2C63A8, 0xF2C14E, 0xFFFFFF, 0x2F7A50, 0xF08FA8, 0x2A2A2A, 0x6EC3E3, 0xF39C4A, 0x8E6CC9];
const SHORTS = [0x22252B, 0x2F3A55, 0x3A3A3A, 0x1D4E89, 0x555555];
const SKIN = [0xF2C9A5, 0xE6B58E, 0xD9A27A, 0xC68E66];
const HAIRC = [0x2B1D15, 0x1C1410, 0x4A3222, 0x2B1D15];
const SHOES = [0xFFFFFF, 0xF2F25A, 0xFF7A59, 0x6EC3E3, 0x222222];
const CAPS = [0xFFFFFF, 0xE8452C, 0x222222, 0x2C63A8, 0xF2C14E];
const SIGNC = [0xF2C14E, 0xFFFFFF, 0xE8452C, 0x6EC3E3, 0xF08FA8];
function people(n, kind) {
  const parts = ['torso', 'shorts', 'legL', 'legR', 'shoeL', 'shoeR', 'armL', 'armR', 'head', 'hair', 'eyeL', 'eyeR', 'cap', 'brim', 'bib'].concat(kind === 'fan' ? ['sign'] : []);
  const geo = { legL: PG.leg, legR: PG.leg, shoeL: PG.shoe, shoeR: PG.shoe, armL: PG.arm, armR: PG.arm };
  const G = {}; for (const p of parts) { G[p] = new THREE.InstancedMesh(geo[p] || PG[p], new THREE.MeshLambertMaterial(), n); G[p].castShadow = !['eyeL', 'eyeR', 'bib'].includes(p); G[p].frustumCulled = false; scene.add(G[p]); }
  const hasCap = [];
  for (let i = 0; i < n; i++) {
    const sk = SKIN[(i * 3) % 4], c = (m, v) => G[m].setColorAt(i, CC.setHex(v));
    c('torso', kind === 'vol' ? 0x2C63A8 : (kind === 'run' && (i * 7919) % 10 < 6) ? 0xD7262B : SHIRTS[(i * 7) % SHIRTS.length]); c('shorts', SHORTS[(i * 5) % SHORTS.length]);
    c('legL', sk); c('legR', sk); c('armL', sk); c('armR', sk); c('head', sk);
    c('shoeL', SHOES[(i * 3) % 5]); c('shoeR', SHOES[(i * 3) % 5]); c('hair', HAIRC[i % 4]); c('eyeL', 0x1c1c1e); c('eyeR', 0x1c1c1e);
    c('cap', CAPS[(i * 11) % 5]); c('brim', CAPS[(i * 11) % 5]); c('bib', 0xffffff); if (G.sign) c('sign', SIGNC[i % 5]);
    hasCap.push(kind === 'vol' || (i * 7919) % 3 === 0);
  }
  return { G, parts, hasCap, kind, n };
}
const Mb = new THREE.Matrix4(), Ml = new THREE.Matrix4(), Mt = new THREE.Matrix4(), Q = new THREE.Quaternion(), V3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), YAX = new THREE.Vector3(0, 1, 0), EU = new THREE.Euler(), ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);
function loc(x, y, z, rx = 0, rz = 0) { EU.set(rx, 0, rz); Mt.makeRotationFromEuler(EU); Mt.setPosition(x, y, z); return Mt; }
// pose: legs 擺動角, arms 擺動角, up 手舉高 0..1, lean 前傾, sign 舉牌
function place(P_, i, x, y, z, yaw, pose = {}) {
  const G = P_.G; Q.setFromAxisAngle(YAX, yaw); Mb.compose(V3.set(x, y, z), Q, ONE);
  if (pose.lean) { Mt.makeRotationX(pose.lean); Mb.multiply(Mt); }
  const set = (m, L) => { Ml.multiplyMatrices(Mb, L || Mt.identity()); G[m].setMatrixAt(i, Ml); };
  for (const m of ['torso', 'shorts', 'head', 'hair', 'eyeL', 'eyeR']) set(m);
  const lg = pose.legs || 0;
  set('legL', loc(-.033, .17, 0, lg)); set('shoeL', loc(-.033, .17, 0, lg)); set('legR', loc(.033, .17, 0, -lg)); set('shoeR', loc(.033, .17, 0, -lg));
  const up = pose.up || 0, ar = pose.arms || 0;
  set('armL', loc(-.088, .325, 0, -ar * (1 - up), up * 2.7 + .12)); set('armR', loc(.088, .325, 0, ar * (1 - up), -(up * 2.7 + .12)));
  if (P_.hasCap[i]) { set('cap'); set('brim'); } else { G.cap.setMatrixAt(i, ZERO_M); G.brim.setMatrixAt(i, ZERO_M); }
  if (P_.kind === 'run') set('bib'); else G.bib.setMatrixAt(i, ZERO_M);
  if (G.sign) { if (pose.sign) set('sign'); else G.sign.setMatrixAt(i, ZERO_M); }
}
const flush = P_ => P_.parts.forEach(m => P_.G[m].instanceMatrix.needsUpdate = true);
const showP = (P_, v) => P_.parts.forEach(m => P_.G[m].visible = v);
// 路上的跑者（全程散佈）
const CROWD = coarse ? 60 : 90, crowd = people(CROWD, 'run'), cr = [];
for (let i = 0; i < CROWD; i++) cr.push({ km: rnd() * FULL, v: .006 + rnd() * .006, lat: (rnd() - .5) * .7, ph: rnd() * 6 });
// 路邊加油的人
const FANS = [];
for (let k = .25; k < FULL; k += .42) { if (elev(k) > .01) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const s of [-1, 1]) if (rnd() < .5) for (let j = 0; j < (rnd() < .5 ? 1 : 2); j++) FANS.push({ x: p.x + n.x * (.66 + j * .13) * s + dir.x * (rnd() - .5) * .2, z: p.z + n.z * (.66 + j * .13) * s + dir.z * (rnd() - .5) * .2, ph: rnd() * 6, face: Math.atan2(-n.x * s, -n.z * s) }); }
FANS.forEach(f => { f.sign = rnd() < .3; f.wave = rnd() < .6; });
const fans = people(FANS.length, 'run2'), vols = people(Math.max(1, VOL.length), 'vol'); if (!VOL.length) showP(vols, false);
// 跑步模式時，跑在你身邊的一群人
const PACK = 12, pack = people(PACK, 'run'), pk = [];
for (let i = 0; i < PACK; i++) pk.push({ dk: 0, lat: 0, v: 0, ph: rnd() * 6 });
showP(pack, false);

// ---------- 標籤 ----------
function pill(no, name, on) {
  const cv = document.createElement('canvas'), k = 3; const cx = cv.getContext('2d');
  const font = `600 ${15 * k}px -apple-system,"SF Pro Text","PingFang TC","Noto Sans TC",sans-serif`, nf = `700 ${12 * k}px -apple-system,"SF Pro Rounded","PingFang TC",sans-serif`;
  cx.font = font; const tw = cx.measureText(name).width;
  const R = (on ? 17 : 13) * k, pad = 8 * k, h = R * 2 + 10 * k;
  if (on) { const w = R * 2 + pad + tw + 18 * k; cv.width = w + 12 * k; cv.height = h + 14 * k;
    cx.shadowColor = 'rgba(0,0,0,.28)'; cx.shadowBlur = 10 * k; cx.shadowOffsetY = 3 * k; cx.fillStyle = '#E8452C'; cx.beginPath(); cx.roundRect(6 * k, 5 * k, w, h - 6 * k, (h - 6 * k) / 2); cx.fill(); cx.shadowColor = 'transparent';
    cx.fillStyle = '#fff'; cx.beginPath(); cx.arc(6 * k + R + 3 * k, 5 * k + (h - 6 * k) / 2, R - 3 * k, 0, 7); cx.fill();
    cx.fillStyle = '#E8452C'; cx.font = nf; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(no, 6 * k + R + 3 * k, 5 * k + (h - 6 * k) / 2 + k);
    cx.textAlign = 'left'; cx.font = font; cx.fillStyle = '#fff'; cx.fillText(name, 6 * k + R * 2 + pad, 5 * k + (h - 6 * k) / 2 + k);
  } else { const w = R * 2 + pad + tw + 6 * k; cv.width = w + 10 * k; cv.height = h + 6 * k; const cy = cv.height / 2;
    cx.shadowColor = 'rgba(0,0,0,.25)'; cx.shadowBlur = 5 * k; cx.shadowOffsetY = 1.5 * k; cx.fillStyle = '#E8452C'; cx.beginPath(); cx.arc(5 * k + R, cy, R, 0, 7); cx.fill(); cx.shadowColor = 'transparent';
    cx.lineWidth = 2 * k; cx.strokeStyle = '#fff'; cx.stroke();
    cx.fillStyle = '#fff'; cx.font = nf; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(no, 5 * k + R, cy + k);
    cx.textAlign = 'left'; cx.font = font; cx.lineJoin = 'round'; cx.lineWidth = 5 * k; cx.strokeStyle = 'rgba(255,255,255,.95)'; cx.strokeText(name, 5 * k + R * 2 + pad, cy + k); cx.fillStyle = '#1c1c1e'; cx.fillText(name, 5 * k + R * 2 + pad, cy + k);
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, ratio: cv.width / cv.height, h: cv.height / k };
}
const sticks = [];
const pins = C.PINS.map((p, i) => {
  const no = String(i + 1).padStart(2, '0');
  const a = pill(no, p[1], false), b = pill(no, p[1], true);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: a.tex, depthTest: false, transparent: true, sizeAttenuation: false, toneMapped: false }));
  sp.center.set(.12, 0); sp.renderOrder = 10; sp.userData = { i, a, b };
  const { p: q } = at(p[0]); sp.position.set(q.x, q.y + 1.25, q.z);
  const stick = mesh(new THREE.CylinderGeometry(.02, .02, 1.2, 5), 0xffffff, q.x, q.y + .6, q.z, false); scene.add(stick); sticks.push(stick);
  scene.add(sp); return sp;
});
function pinScale() { const h = box.clientHeight || 600; const k = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / h; pins.forEach(s => { const q = s.userData.on ? s.userData.b : s.userData.a; s.scale.set(k * q.h * q.ratio, k * q.h, 1); }); }
function markPin(i) { pins.forEach(s => { s.userData.on = s.userData.i === i; s.material.map = s.userData.on ? s.userData.b.tex : s.userData.a.tex; s.material.needsUpdate = true; s.renderOrder = s.userData.on ? 12 : 10; }); pinScale(); }

const me = new THREE.Group();
{ const c = mesh(new THREE.ConeGeometry(.22, .45, 12), RED, 0, .55, 0); c.rotation.x = Math.PI; me.add(c); me.add(mesh(new THREE.SphereGeometry(.2, 16, 12), RED, 0, .85, 0)); me.add(mesh(new THREE.SphereGeometry(.09, 10, 8), 0xffffff, 0, .87, .14, false)); }
scene.add(me); let meKm = 0;

// ---------- 鏡頭 ----------
let fly = null;
const VIEW = new THREE.Vector3(-.5, 1.05, 1.1);
function flyTo(target, dist, dur = .9, dirv) { const off = (dirv || camera.position.clone().sub(controls.target)).clone().normalize().multiplyScalar(dist); fly = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: target.clone().add(off), t1: target.clone() }; }
{ const c = new THREE.Vector3(CX, 0, CZ - 4); controls.target.copy(c); camera.position.copy(c).add(new THREE.Vector3(-.3, 1, .9).normalize().multiplyScalar(150)); }
function overview() { const c = new THREE.Vector3(CX, 0, CZ - 4); const asp = camera.aspect || 1.4; flyTo(c, fitDist(), 1.1, new THREE.Vector3(-.3, 1, .9)); }

const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || RUN.on) return;
  const r = renderer.domElement.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mv, camera); const hit = ray.intersectObjects(pins)[0]; if (hit) C.pick(hit.object.userData.i);
});

// ---------- 介面 ----------
const ui = document.createElement('div'); ui.className = 'c3ui';
ui.innerHTML = `<div class="c3title"><b>台北馬賽道</b><span>12.20 · ${C.MODE === 'full' ? '全馬 42.195' : '半馬 21.0975'} 公里 · ZERO Running Crew</span><div class="c3seg"><button type="button" data-a="m-full" class="${C.MODE === 'full' ? 'on' : ''}">全馬</button><button type="button" data-a="m-half" class="${C.MODE === 'half' ? 'on' : ''}">半馬</button></div></div>
<div class="c3tools"><div class="grp"><button type="button" data-a="all" title="全景" aria-label="全景"><svg viewBox="0 0 24 24"><path d="M9 4 3.5 6v14L9 18l6 2 5.5-2V4L15 6 9 4Zm0 0v14m6-12v14"/></svg></button><button type="button" data-a="here" title="起點" aria-label="起點"><svg viewBox="0 0 24 24"><path d="M20 4 4 11l7 2 2 7 7-16Z"/></svg></button><button type="button" data-a="list" class="c3list" title="賽道點清單" aria-label="賽道點清單"><svg viewBox="0 0 24 24"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/></svg></button></div><div class="grp"><button type="button" data-a="fs" class="c3fs" title="全螢幕" aria-label="全螢幕"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button></div></div>
<div class="c3hint">拖曳移動 · 雙指縮放 · 點地點看說明</div>
<div class="c3run" hidden>
 <div class="c3hud"><div class="c3ring"><svg viewBox="0 0 64 64"><circle cx="32" cy="32" r="27" class="bg"/><circle cx="32" cy="32" r="27" class="fg" id="c3arc"/></svg></div><div class="c3stat"><span class="c3km">0.0<small>公里</small></span><span class="c3pace"></span><span class="c3next"></span><span class="c3water"></span></div><div class="c3en"><i></i></div></div>
 <div class="c3pc"><button type="button" data-a="slow" aria-label="放慢配速">−</button><span><small>配速</small><b class="c3pv">5'30"</b></span><button type="button" data-a="fast" aria-label="加快配速">+</button></div>
 <button type="button" class="c3grab" hidden>拿水</button>
 <div class="c3msg"></div>
 <div class="c3cd" hidden></div>
 <div class="c3pacer"></div>
 <div class="c3tr grp"><button type="button" data-a="snd" title="聲音" aria-label="聲音開關" class="c3snd"><svg viewBox="0 0 24 24"><path d="M4 9h4l5-4v14l-5-4H4z"/><path class="w" d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg></button><button type="button" data-a="me" title="我的跑者" aria-label="我的跑者"><svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg></button><button type="button" data-a="shot" title="拍照分享" aria-label="拍照分享"><svg viewBox="0 0 24 24"><path d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6"/></svg></button><button type="button" data-a="cam" title="切換視角" aria-label="切換視角"><svg viewBox="0 0 24 24"><path d="M3 8h4l2-3h6l2 3h4v11H3Z"/><circle cx="12" cy="13" r="3.5"/></svg></button><button type="button" data-a="exit" title="結束" aria-label="回到地圖"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
 <div class="c3pad"><button type="button" data-a="l" aria-label="往左"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" class="c3go" data-a="go">按住跑</button><button type="button" data-a="r" aria-label="往右"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button></div>
 <div class="c3av" hidden><div class="c3avh"><b>我的跑者</b><button type="button" data-a="avdone" class="c3done">完成</button></div>
 <h4>名牌</h4>
 <label class="c3f"><span>名字</span><input type="text" id="avName" maxlength="10" placeholder="顯示在頭上和號碼布"></label>
 <label class="c3f"><span>跑團</span><input type="text" id="avCrew" maxlength="8" placeholder="例如 ZERO，接在名字後面"></label>
 <label class="c3f"><span>號碼布</span><input type="text" id="avBib" maxlength="6" placeholder="例如 1220"></label>
 <label class="c3f"><span>背後標語</span><input type="text" id="avBack" maxlength="8" placeholder="印在背後，例如 跑完吃火鍋"></label>
 <h4>外型</h4>
 <div class="c3f"><span>膚色</span><div class="sw" data-k="skin"></div></div>
 <div class="c3f"><span>髮型</span><div class="c3seg2" data-k="hair"></div></div>
 <div class="c3f"><span>髮色</span><div class="sw" data-k="hairc"></div></div>
 <h4>穿搭</h4>
 <div class="c3f"><span>造型</span><div class="c3seg2" data-k="outfit"></div></div>
 <div class="c3f"><span>上衣</span><div class="sw" data-k="shirt"></div></div>
 <div class="c3f"><span>褲子</span><div class="sw" data-k="shorts"></div></div>
 <div class="c3f"><span>鞋子</span><div class="sw" data-k="shoes"></div></div>
 <div class="c3f"><span>帽子</span><div class="c3seg2" data-k="hatT"></div></div>
 <div class="c3f"><span>帽子顏色</span><div class="sw" data-k="capc"></div></div>
 <div class="c3f"><span>配件</span><div class="c3seg2" data-k="acc"></div></div>
 <h4>完賽</h4>
 <div class="c3f"><span>衝線動作</span><div class="c3seg2" data-k="cele"></div></div>
</div>
<div class="c3fin" hidden></div>
<div class="c3shot" hidden><div class="c3shotc"><img alt="分享圖預覽"><p></p><div class="c3shotb"><button type="button" data-a="shotsave" class="c3done">儲存圖片</button><button type="button" data-a="shotx">關閉</button></div></div></div>
 <div class="c3keys">空白鍵跑 · ← → 換位置 · E 拿水 · + − 配速 · V 視角</div>
</div>`;
box.appendChild(ui);
ui.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a === 'all') overview(); if (a === 'here') flyTo(at(0).p, 30, .9, VIEW); if (a === 'exit') stopRun(); if (a === 'cam') toggleCam(); if (a === 'fs') C.full(); if (a === 'list') C.list();
  if (a === 'm-full' && C.MODE !== 'full') C.setMode('full'); if (a === 'm-half' && C.MODE !== 'half') C.setMode('half');
  if (a === 'snd') { AU.init(); AU.set(!AU.on); sndBtn(); } if (a === 'again') { finP.hidden = true; startRun(RUN.startPin || 0); } if (a === 'finshot') snap(); { const ph = e.target.closest('[data-ph]'); if (ph) openPhoto(+ph.dataset.ph); } if (a === 'finx') { finP.hidden = true; stopRun(); }
  if (a === 'me') openAv(); if (a === 'avdone') closeAv(); if (a === 'shot') snap(); if (a === 'shotx') ui.querySelector('.c3shot').hidden = true; if (a === 'shotsave') saveShot();
  if (a === 'fast' || a === 'slow') { RUN.paceSet = 1; RUN.pace = THREE.MathUtils.clamp(RUN.pace + (a === 'fast' ? -5 : 5), 150, 480); pvEl.textContent = fmtPace(RUN.pace); if (RUN.pace === 150) say('最快 2\'30" /公里', 1.4); }
});

// ---------- 進去跑一下 ----------
const RUN = { pace: 330, water: 0, cupT: 0, on: false, km: 0, v: 0, lat: 0, latT: 0, hold: false, ph: 0, last: -1, finished: false, cam: 'third' };
// ---------- 我的跑者（客製化） ----------
const AV_OPT = {
  shirt: [0xD7262B, 0x2C63A8, 0xF2C14E, 0xFFFFFF, 0x2F7A50, 0xF08FA8, 0x1F1F22, 0x8E6CC9],
  shorts: [0x22252B, 0x2F3A55, 0x555555, 0xF4F1EA, 0x1D4E89],
  shoes: [0xFFFFFF, 0xF2F25A, 0xFF7A59, 0x6EC3E3, 0x222222],
  skin: [0xF2C9A5, 0xE6B58E, 0xD9A27A, 0xC68E66],
  hairc: [0x2B1D15, 0x5A3A26, 0xB78A55, 0x8A8F96],
  cap: [null, 0xFFFFFF, 0xE8452C, 0x222222, 0x2C63A8, 0xF2C14E],
  capc: [0xFFFFFF, 0xE8452C, 0x222222, 0x2C63A8, 0xF2C14E, 0xF08FA8],
};
const HATS = ['無', '棒球帽', '遮陽帽', '毛帽', '聖誕帽'], ACCS = ['無', '墨鏡', '頭帶', '耳機'], OUTFITS = ['台北馬背心', '條紋', '聖誕裝', '披風', '紗裙'], CELES = ['舉雙手', '比愛心', '飛機'];
const HAIRS = ['短髮', '馬尾', '包頭', '寸頭'];
const loadAv = () => { let a = {}; try { a = JSON.parse(localStorage.getItem('toybox.avatar')) || {}; } catch (e) {} const g = C.G(); const o = Object.assign({ name: (g.name || '').slice(0, 10), bib: String(1000 + Math.floor(Math.random() * 8999)), shirt: 0, shorts: 0, shoes: 0, skin: 0, hairc: 0, hair: 0, cap: 0, hatT: 0, capc: 0, acc: 0, outfit: 0, back: '加油', crew: '', cele: 0 }, a); if (a.hatT === undefined && a.cap > 0) { o.hatT = 1; o.capc = a.cap - 1; } return o; };
let AV = loadAv();
const AVG = () => AV;
const saveAv = () => { try { localStorage.setItem('toybox.avatar', JSON.stringify(AV)); } catch (e) {} };
function bibTex(no, name) {
  const cv = document.createElement('canvas'); cv.width = 320; cv.height = 240; const cx = cv.getContext('2d');
  cx.fillStyle = '#fff'; cx.fillRect(0, 0, 320, 240); cx.fillStyle = '#E8452C'; cx.fillRect(0, 0, 320, 44);
  cx.fillStyle = '#fff'; cx.font = '700 22px -apple-system,"PingFang TC",sans-serif'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText('TAIPEI 12.20', 160, 23);
  cx.fillStyle = '#111'; let f = 118; cx.font = `800 ${f}px -apple-system,"SF Pro Display",sans-serif`; while (cx.measureText(no).width > 290 && f > 40) { f -= 6; cx.font = `800 ${f}px -apple-system,"SF Pro Display",sans-serif`; } cx.fillText(no || ' ', 160, 132);
  cx.font = '700 30px -apple-system,"PingFang TC",sans-serif'; cx.fillText(name || '', 160, 212);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}

function stripeTex(c) {
  const cv = document.createElement('canvas'); cv.width = 64; cv.height = 64; const cx = cv.getContext('2d');
  cx.fillStyle = '#' + c.toString(16).padStart(6, '0'); cx.fillRect(0, 0, 64, 64); cx.fillStyle = c === 0xFFFFFF ? '#E8452C' : '#ffffff'; for (let y = 4; y < 64; y += 16) cx.fillRect(0, y, 64, 7);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 2); return t;
}
function backTex(no, name, slogan) {
  const W = 390, H = 300, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d');
  const half = (window.COURSE && /half/.test(String(window.COURSE.MODE || ''))), band = half ? '#1F6FD1' : '#D7262B';
  const F = (w, s, f = '-apple-system,"PingFang TC","SF Pro Display",sans-serif') => `${w} ${s}px ${f}`;
  cx.fillStyle = '#FBFAF6'; cx.fillRect(0, 0, W, H);
  cx.fillStyle = band; cx.fillRect(0, 0, W, 58);
  cx.fillStyle = 'rgba(255,255,255,.18)'; for (let k = 0; k < 6; k++) { cx.beginPath(); cx.moveTo(250 + k * 26, 0); cx.lineTo(280 + k * 26, 0); cx.lineTo(250 + k * 26, 58); cx.lineTo(220 + k * 26, 58); cx.fill(); }
  cx.fillStyle = '#fff'; cx.textBaseline = 'middle'; cx.textAlign = 'left'; cx.font = F(800, 22); cx.fillText('2026 台北馬拉松', 16, 22);
  cx.font = F(700, 12); cx.globalAlpha = .9; cx.fillText('TAIPEI MARATHON · 12.20', 17, 44); cx.globalAlpha = 1;
  cx.textAlign = 'right'; cx.font = F(800, 20); cx.fillText(half ? '半馬 21K' : '全馬 42K', W - 16, 30);
  cx.fillStyle = '#111'; cx.textAlign = 'center'; let f = 128; cx.font = F(800, f); while (cx.measureText(no || '').width > 330 && f > 40) { f -= 6; cx.font = F(800, f); } cx.fillText(no || '', W / 2, 140);
  cx.fillStyle = band; cx.fillRect(40, 206, W - 80, 3);
  cx.fillStyle = '#111'; let g = 34; cx.font = F(800, g); while (cx.measureText(name || '').width > 300 && g > 16) { g -= 2; cx.font = F(800, g); } cx.fillText(name || '', W / 2, 232);
  cx.fillStyle = '#E9E8E3'; cx.fillRect(0, 258, W, 42); cx.setLineDash([6, 5]); cx.strokeStyle = '#B9B7B0'; cx.lineWidth = 2; cx.beginPath(); cx.moveTo(0, 258); cx.lineTo(W, 258); cx.stroke(); cx.setLineDash([]);
  cx.fillStyle = '#2b2b2b'; for (let x = 18, k = 0; x < 150; k++) { const w = 1 + ((k * 7 + (no || '').length) % 3); cx.fillRect(x, 266, w, 26); x += w + 2; }
  cx.fillStyle = '#555'; cx.textAlign = 'left'; cx.font = F(700, 12); cx.fillText('CHIP 計時晶片 · 勿撕', 162, 272);
  cx.font = F(600, 11); cx.fillStyle = '#888'; cx.fillText('非官方 · 遊戲用號碼布', 162, 289);
  cx.fillStyle = '#fff'; cx.strokeStyle = '#C9C7C0'; cx.lineWidth = 2; for (const [x, y] of [[14, 72], [W - 14, 72], [14, 244], [W - 14, 244]]) { cx.beginPath(); cx.arc(x, y, 6, 0, 7); cx.fill(); cx.stroke(); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function nameTex(name) {
  const cv = document.createElement('canvas'), k = 3; const cx = cv.getContext('2d'); const font = `700 ${15 * k}px -apple-system,"PingFang TC",sans-serif`;
  cx.font = font; const w = Math.max(40 * k, cx.measureText(name).width + 28 * k); cv.width = w + 8 * k; cv.height = 34 * k;
  cx.font = font; cx.shadowColor = 'rgba(0,0,0,.25)'; cx.shadowBlur = 5 * k; cx.fillStyle = 'rgba(255,255,255,.95)'; cx.beginPath(); cx.roundRect(4 * k, 3 * k, w, 26 * k, 13 * k); cx.fill(); cx.shadowColor = 'transparent';
  cx.fillStyle = '#1c1c1e'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; cx.fillText(name, 4 * k + w / 2, 3 * k + 13 * k + k);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return { t, r: cv.width / cv.height };
}
function makeRunner() {
  const M_ = { shirt: new THREE.MeshLambertMaterial(), shorts: new THREE.MeshLambertMaterial(), shoes: new THREE.MeshLambertMaterial(), skin: new THREE.MeshLambertMaterial(), hair: new THREE.MeshLambertMaterial(), cap: new THREE.MeshLambertMaterial() };
  const mm = (g, m, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };
  const g = new THREE.Group(); const torso = new THREE.Group(); torso.position.y = .25; g.add(torso);
  torso.add(mm(new THREE.CapsuleGeometry(.08, .12, 4, 12), M_.shirt, 0, .1, 0));
  torso.add(mm(new THREE.CylinderGeometry(.083, .086, .07, 14), M_.shorts, 0, -.01, 0));
  const bibM = new THREE.MeshBasicMaterial({ toneMapped: false }); const bib = new THREE.Mesh(new THREE.PlaneGeometry(.11, .082), bibM); bib.position.set(0, .1, .083); torso.add(bib);
  const bibBM = new THREE.MeshBasicMaterial({ toneMapped: false }); const bibB = new THREE.Mesh(new THREE.PlaneGeometry(.13, .1), bibBM); bibB.position.set(0, .1, -.083); bibB.rotation.y = Math.PI; torso.add(bibB);
  const headG = new THREE.Group(); headG.position.y = .28; torso.add(headG);
  headG.add(mm(new THREE.SphereGeometry(.085, 18, 14), M_.skin));
  for (const x of [-.03, .03]) headG.add(mm(new THREE.SphereGeometry(.012, 8, 6), mat(0x1c1c1e), x, .005, .079));
  const hairs = [
    mm(new THREE.SphereGeometry(.09, 18, 12, 0, Math.PI * 2, 0, Math.PI * .5), M_.hair, 0, .012, -.008),
    (() => { const h = new THREE.Group(); h.add(mm(new THREE.SphereGeometry(.09, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), M_.hair, 0, .012, -.008)); const t = mm(new THREE.CapsuleGeometry(.025, .09, 3, 8), M_.hair, 0, -.02, -.1); t.rotation.x = .5; h.add(t); h.userData.tail = t; return h; })(),
    (() => { const h = new THREE.Group(); h.add(mm(new THREE.SphereGeometry(.09, 18, 12, 0, Math.PI * 2, 0, Math.PI * .55), M_.hair, 0, .012, -.008)); h.add(mm(new THREE.SphereGeometry(.042, 12, 10), M_.hair, 0, .08, -.06)); return h; })(),
    mm(new THREE.SphereGeometry(.088, 18, 12, 0, Math.PI * 2, 0, Math.PI * .42), M_.hair, 0, .01, -.004),
  ]; hairs.forEach(h => headG.add(h));
  const capG = new THREE.Group(); capG.add(mm(new THREE.SphereGeometry(.094, 18, 10, 0, Math.PI * 2, 0, Math.PI * .45), M_.cap, 0, .02, 0)); capG.add(mm(new THREE.BoxGeometry(.12, .012, .09), M_.cap, 0, .035, .09)); headG.add(capG);
  const visor = new THREE.Group(); { const b = mm(new THREE.TorusGeometry(.088, .012, 6, 20), M_.cap, 0, .035, 0); b.rotation.x = Math.PI / 2; visor.add(b); visor.add(mm(new THREE.BoxGeometry(.13, .01, .1), M_.cap, 0, .04, .095)); } headG.add(visor);
  const beanie = new THREE.Group(); beanie.add(mm(new THREE.SphereGeometry(.096, 18, 12, 0, Math.PI * 2, 0, Math.PI * .5), M_.cap, 0, .018, -.004)); beanie.add(mm(new THREE.SphereGeometry(.03, 10, 8), mat(0xffffff), 0, .12, -.01)); { const r = mm(new THREE.TorusGeometry(.09, .016, 6, 22), M_.cap, 0, .02, 0); r.rotation.x = Math.PI / 2; beanie.add(r); } headG.add(beanie);
  const santa = new THREE.Group(); { const c = mm(new THREE.ConeGeometry(.088, .2, 16), mat(0xD7262B), 0, .12, -.02); c.rotation.x = -.35; santa.add(c); const r = mm(new THREE.TorusGeometry(.088, .02, 6, 22), mat(0xffffff), 0, .03, 0); r.rotation.x = Math.PI / 2; santa.add(r); santa.add(mm(new THREE.SphereGeometry(.026, 10, 8), mat(0xffffff), 0, .19, -.08)); } headG.add(santa);
  const hats = [null, capG, visor, beanie, santa];
  const glasses = new THREE.Group(); glasses.add(mm(new THREE.BoxGeometry(.13, .032, .02), mat(0x111111), 0, .008, .08)); { const l = mm(new THREE.BoxGeometry(.008, .01, .09), mat(0x111111), -.075, .01, .035); const r2 = l.clone(); r2.position.x = .075; glasses.add(l, r2); } headG.add(glasses);
  const band = new THREE.Group(); { const b = mm(new THREE.TorusGeometry(.086, .013, 6, 22), mat(0xE8452C), 0, .03, 0); b.rotation.x = Math.PI / 2 - .15; band.add(b); } headG.add(band);
  const phones = new THREE.Group(); { const a = mm(new THREE.TorusGeometry(.092, .01, 6, 20, Math.PI), mat(0x222222), 0, .0, 0); a.rotation.y = Math.PI / 2; phones.add(a); for (const x of [-.09, .09]) { const e = mm(new THREE.CylinderGeometry(.03, .03, .025, 14), mat(0x222222), x, -.005, 0); e.rotation.z = Math.PI / 2; phones.add(e); } } headG.add(phones);
  const accs = [null, glasses, band, phones];
  const leg = x => { const p = new THREE.Group(); p.position.set(x, .25, 0); p.add(mm(new THREE.BoxGeometry(.055, .12, .06), M_.skin, 0, -.06, 0)); const kn = new THREE.Group(); kn.position.y = -.12; p.add(kn); kn.add(mm(new THREE.BoxGeometry(.045, .11, .05), M_.skin, 0, -.055, 0)); kn.add(mm(new THREE.BoxGeometry(.065, .04, .11), M_.shoes, 0, -.11, .02)); p.userData.knee = kn; return p; };
  const arm = x => { const p = new THREE.Group(); p.position.set(x, .16, 0); p.add(mm(new THREE.BoxGeometry(.04, .14, .04), M_.skin, 0, -.07, 0)); torso.add(p); return p; };
  const L1 = leg(-.045), L2 = leg(.045); g.add(L1, L2); const A1 = arm(-.105), A2 = arm(.105);
  const cape = new THREE.Mesh(new THREE.PlaneGeometry(.17, .26, 1, 4).translate(0, -.13, 0), new THREE.MeshLambertMaterial({ color: 0xD7262B, side: THREE.DoubleSide })); cape.position.set(0, .2, -.085); cape.castShadow = true; torso.add(cape);
  const tutu = mm(new THREE.ConeGeometry(.15, .08, 18, 1, true), new THREE.MeshLambertMaterial({ color: 0xF6B6CF, side: THREE.DoubleSide }), 0, -.03, 0); tutu.rotation.x = Math.PI; torso.add(tutu);
  const belt = mm(new THREE.CylinderGeometry(.084, .084, .022, 16), mat(0x222222), 0, .03, 0); torso.add(belt);
  const trim = mm(new THREE.CylinderGeometry(.087, .087, .02, 16), mat(0xffffff), 0, -.045, 0); torso.add(trim);
  const neck = mm(new THREE.TorusGeometry(.05, .009, 6, 18), mat(0xffffff), 0, .2, .012); neck.rotation.x = Math.PI / 2 - .25; torso.add(neck);
  const tag = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, transparent: true, toneMapped: false })); tag.center.set(.5, 0); tag.position.y = .72; tag.renderOrder = 20; g.add(tag);
  g.userData = { L1, L2, A1, A2, torso, headG, M_, bibM, bibBM, bib, bibB, hairs, capG, hats, accs, cape, tutu, belt, trim, neck, tag }; g.scale.setScalar(1.25); return g;
}
function applyAv(r, AV = AVG()) {
  const u = r.userData, c = (m, v) => u.M_[m].color.setHex(v ?? 0xffffff);
  c('shirt', AV_OPT.shirt[AV.shirt]); c('shorts', AV_OPT.shorts[AV.shorts]); c('shoes', AV_OPT.shoes[AV.shoes]); c('skin', AV_OPT.skin[AV.skin]); c('hair', AV_OPT.hairc[AV.hairc]);
  u.hairs.forEach((h, i) => h.visible = i === AV.hair);
  u.hats.forEach((h, i) => { if (h) h.visible = i === AV.hatT; }); c('cap', AV_OPT.capc[AV.capc] ?? 0xffffff);
  u.accs.forEach((h, i) => { if (h) h.visible = i === AV.acc; });
  const o = AV.outfit | 0; if (u.M_.shirt.map) { u.M_.shirt.map.dispose(); u.M_.shirt.map = null; }
  if (o === 1) { u.M_.shirt.map = stripeTex(AV_OPT.shirt[AV.shirt] ?? 0xE8452C); u.M_.shirt.color.setHex(0xffffff); }
  if (o === 2) { c('shirt', 0xD7262B); c('shorts', 0xD7262B); }
  u.M_.shirt.needsUpdate = true; u.neck.visible = o === 0; u.belt.visible = o === 2; u.trim.visible = o === 2; u.cape.visible = o === 3; u.tutu.visible = o === 4;
  if (o === 3) u.cape.material.color.setHex(AV.shirt === 0 ? 0x2C63A8 : 0xD7262B);
  if (u.bibM.map) u.bibM.map.dispose(); u.bibM.map = bibTex(AV.bib, AV.name); u.bibM.needsUpdate = true;
  if (u.bibBM.map) u.bibBM.map.dispose(); u.bibBM.map = backTex(AV.bib, AV.name, AV.back); u.bibBM.needsUpdate = true;
  if (u.tag.material.map) u.tag.material.map.dispose();
  const tagTxt = AV.name ? (AV.crew ? `${AV.name} · ${AV.crew}` : AV.name) : '';
  if (tagTxt) { const n = nameTex(tagTxt); u.tag.material.map = n.t; u.tag.material.needsUpdate = true; u.tag.scale.set(.09 * n.r, .09, 1); u.tag.visible = true; } else u.tag.visible = false;
}
const runner = makeRunner(); runner.visible = false; scene.add(runner); applyAv(runner); runner.scale.setScalar(1.75); runner.userData.tag.position.y = .7;
runner.userData.A2.add(new THREE.Object3D());
const enEl = ui.querySelector('.c3en i'), finP = ui.querySelector('.c3fin');
const introEl = document.createElement('div'); introEl.className = 'c3intro'; introEl.hidden = true; introEl.innerHTML = '<span>2026.12.20 · 台北馬拉松賽道</span><b></b><small>點一下略過</small>'; ui.appendChild(introEl);
box.addEventListener('pointerdown', () => { if (RUN.intro) RUN.intro.t0 = Math.min(RUN.intro.t0, performance.now() - (RUN.intro.dur - .9) * 1000); }, true);
const ghostEl = document.createElement('span'); ghostEl.className = 'c3ghost'; ui.querySelector('.c3stat').appendChild(ghostEl);
const scEl = document.createElement('span'); scEl.className = 'c3score'; ui.querySelector('.c3hud').appendChild(scEl);
const chEl = document.createElement('div'); chEl.className = 'c3chal'; chEl.hidden = true; ui.querySelector('.c3run').appendChild(chEl);
const speedEl = document.createElement('div'); speedEl.className = 'c3speed'; ui.prepend(speedEl);
function saveGhost() { try { if (RUN.trace && RUN.trace.length > 20 && RUN.km - RUN.startKm > .8) { const prev = RUN.prev; const better = !prev || (RUN.finished && (!prev.f || RUN.gt < prev.g)) || (!prev.f && RUN.km > prev.k); if (better) localStorage.setItem(ghostKey(), JSON.stringify({ t: RUN.trace, f: RUN.finished ? 1 : 0, g: +RUN.gt.toFixed(1), k: +RUN.km.toFixed(3) })); } } catch (e) {} }
function sndBtn() { const b = ui.querySelector('.c3snd'); if (b) b.classList.toggle('off', !AU.on); }
function showFin() {
  if (!RUN.on) return; const dist = RUN.km - RUN.startKm, full = RUN.startKm < .01;
  finP.replaceChildren(); const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const label = full ? `${C.MODE === 'full' ? '全馬' : '半馬'}完賽` : `跑完 ${dist.toFixed(1)} 公里`;
  const hero = el('div', 'c3hero' + (ALBUM.length ? '' : ' nop'));
  if (ALBUM.length) { const best = ALBUM.filter(a => a.p).pop() || ALBUM[ALBUM.length - 1]; const im = el('img'); im.src = best.u; im.alt = '攝影師拍到的完賽照'; hero.appendChild(im); }
  const ho = el('div', 'c3heroo'); 
  const hb = el('div', 'c3herot'); hb.append(el('span', '', `2026 台北馬拉松 · ${AV.name || '跑者'} #${AV.bib || ''}`), el('b', '', label + '！')); ho.append(hb); hero.appendChild(ho); finP.appendChild(hero);
  const avg = dist > .05 ? RUN.realT / dist : 0;
  const big = el('div', 'c3big'); big.append(el('small', '', '換算完賽時間'), el('b', '', ft(RUN.realT)), el('span', '', `${(full ? FULL : dist).toFixed(C.MODE === 'full' ? 3 : 2)} 公里 · ${scoreOf()} 分`)); finP.appendChild(big);
  const st = el('div', 'c3stats'); [[avg ? fmtPace(avg) : '—', '平均配速'], [RUN.best < 9000 ? fmtPace(RUN.best) : '—', '最快配速'], [RUN.water + RUN.gels, '補給']].forEach(([v, l]) => { const d = el('div'); d.append(el('b', '', v), el('span', '', l)); st.appendChild(d); }); finP.appendChild(st);
  const ch = el('div', 'c3chips'); [['擊掌', RUN.hi], ['抱抱', RUN.hugs], ['完美照', `${RUN.perfect}/${RUN.shots}`], ['ZERO 字母', `${RUN.letters}/4`], ['衝刺挑戰', RUN.chal]].forEach(([l, v]) => { const c = el('span', String(v).startsWith('0') ? 'z' : '', `${l} `); c.appendChild(el('b', '', v)); ch.appendChild(c); }); finP.appendChild(ch);
  if (RUN.splits.length >= 2) { const sec = el('div', 'c3sec'); const hd = el('div', 'c3sech'); const mn = Math.min(...RUN.splits.map(x => x[1])), mx = Math.max(...RUN.splits.map(x => x[1]));
    hd.append(el('b', '', '每公里配速'), el('span', '', `最快 ${fmtPace(mn)} · 最慢 ${fmtPace(mx)}`)); sec.appendChild(hd);
    const sp = el('div', 'c3splits'); RUN.splits.forEach(([k, v]) => { const b = el('i', v === mn ? 'top' : ''); b.style.height = `${28 + (mx === mn ? 60 : (mx - v) / (mx - mn) * 60)}%`; b.title = `${k}K ${fmtPace(v)}`; sp.appendChild(b); }); sec.appendChild(sp);
    const ax = el('div', 'c3axis'); ax.append(el('span', '', '1K'), el('span', '', `${RUN.splits.length}K`)); sec.appendChild(ax);
    if (RUN.splits.length >= 4) { const h2 = Math.floor(RUN.splits.length / 2), a1 = RUN.splits.slice(0, h2).reduce((a, x) => a + x[1], 0) / h2, a2 = RUN.splits.slice(h2).reduce((a, x) => a + x[1], 0) / (RUN.splits.length - h2); const pct = Math.round((a2 - a1) / a1 * 100);
      sec.appendChild(el('p', 'c3adv' + (pct > 4 ? ' warn' : ''), pct <= 0 ? '後半段比前半段快，是漂亮的負分段。正式比賽也可以這樣分配。' : pct <= 4 ? `前後半段很平均（後半慢 ${pct}%），配速控制得不錯。` : `後半段掉速 ${pct}%。正式比賽前段可以再保守一點，把力氣留到後面。`)); }
    finP.appendChild(sec); }
  if (ALBUM.length) { const sec = el('div', 'c3sec'); const hd = el('div', 'c3sech'); hd.append(el('b', '', '賽道攝影師拍到你'), el('span', '', `${ALBUM.length} 張 · 點照片可儲存`)); sec.appendChild(hd);
    const al = el('div', 'c3album'); ALBUM.forEach((a, n) => { const b = el('button'); b.type = 'button'; b.dataset.ph = n; const im = el('img'); im.src = a.u; im.alt = `${a.km.toFixed(1)} 公里的照片`; b.appendChild(im); if (a.p) b.appendChild(el('em', '', '完美')); al.appendChild(b); }); sec.appendChild(al); finP.appendChild(sec); }
  const bt = el('div', 'c3shotb'); [['finshot', '分享限動', 'c3done'], ['again', '再跑一次', ''], ['finx', '回到地圖', '']].forEach(([a, l, c]) => { const b = el('button', c, l); b.type = 'button'; b.dataset.a = a; bt.appendChild(b); }); finP.appendChild(bt);
  finP.scrollTop = 0; ui.classList.add('fin');
  finP.hidden = false; saveGhost();
}
const ft = s2 => { s2 = Math.round(s2); const h = Math.floor(s2 / 3600), m = Math.floor(s2 % 3600 / 60), c = s2 % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(c).padStart(2, '0')}` : `${m}:${String(c).padStart(2, '0')}`; };
const arc = ui.querySelector('#c3arc'), pvEl = ui.querySelector('.c3pv'), grabBtn = ui.querySelector('.c3grab'), hud = { water: ui.querySelector('.c3water') };
function doGrab(st) { RUN.gotAt = st; RUN.wantWater = null; RUN.water++; RUN.cupT = 3.5; RUN.en = Math.min(100, RUN.en + 25); AU.fx('water'); const c = st.cups.find(c => c.visible); if (c) c.visible = false; say('拿到水了！體力 +25', 1.6); grabBtn.hidden = true; }
function grab() {
  const st = RUN.curSup; if (!RUN.on || !st || RUN.gotAt === st) return;
  RUN.wantWater = st; RUN.latT = .3 * st.s; grabBtn.classList.add('ok'); say(`往${st.s > 0 ? '右' : '左'}邊補給桌靠過去`, 1.2);
}
grabBtn.addEventListener('click', grab);
const avP = ui.querySelector('.c3av');
const hex = v => '#' + v.toString(16).padStart(6, '0');
function drawAvUI() {
  avP.querySelector('#avName').value = AV.name; avP.querySelector('#avBib').value = AV.bib;
  avP.querySelector('#avCrew').value = AV.crew || ''; avP.querySelector('#avBack').value = AV.back || '';
  avP.querySelectorAll('.sw').forEach(w => { const k = w.dataset.k; w.innerHTML = AV_OPT[k].map((v, i) => `<button type="button" data-i="${i}" class="${AV[k] === i ? 'on' : ''}" style="background:${hex(v)}" aria-label="${k} ${i + 1}"></button>`).join(''); });
  const SEG = { hair: HAIRS, outfit: OUTFITS, hatT: HATS, acc: ACCS, cele: CELES };
  avP.querySelectorAll('.c3seg2').forEach(w => { const k = w.dataset.k; w.innerHTML = SEG[k].map((n, i) => `<button type="button" data-i="${i}" class="${AV[k] === i ? 'on' : ''}">${n}</button>`).join(''); });
}
avP.addEventListener('click', e => { const b = e.target.closest('button[data-i]'); if (!b) return; const k = b.parentElement.dataset.k; AV[k] = +b.dataset.i; saveAv(); applyAv(runner); drawAvUI(); });
avP.querySelector('#avName').addEventListener('input', e => { AV.name = e.target.value.trim().slice(0, 10); saveAv(); applyAv(runner); });
avP.querySelector('#avBib').addEventListener('input', e => { AV.bib = e.target.value.trim().slice(0, 6); saveAv(); applyAv(runner); });
avP.querySelector('#avCrew').addEventListener('input', e => { AV.crew = e.target.value.trim().slice(0, 8); saveAv(); applyAv(runner); });
avP.querySelector('#avBack').addEventListener('input', e => { AV.back = e.target.value.trim().slice(0, 8); saveAv(); applyAv(runner); });
function openAv() { drawAvUI(); avP.hidden = false; RUN.hold = false; }
function closeAv() { avP.hidden = true; runner.visible = RUN.cam === 'third'; try { localStorage.setItem('toybox.avseen', '1'); } catch (e) {} }
// 拍照：把當下的 3D 畫面做成 1080×1920 限動圖
let shotBlob = null;
function snap() {
  renderer.render(scene, camera); const src = renderer.domElement;
  const W = 1080, H = 1920, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d');
  const sr = src.width / src.height, tr = W / H; let sw = src.width, sh = src.height, sx = 0, sy = 0; if (sr > tr) { sw = sh * tr; sx = (src.width - sw) / 2; } else { sh = sw / tr; sy = (src.height - sh) / 2; }
  if (RUN.finished && HERO && HERO.im.complete) { const im = HERO.im, r = Math.max(W / im.width, H / im.height); cx.drawImage(im, (W - im.width * r) / 2, (H - im.height * r) / 2, im.width * r, im.height * r); } else cx.drawImage(src, sx, sy, sw, sh, 0, 0, W, H);
  const F = (w, s) => `${w} ${s}px -apple-system,"SF Pro Display","PingFang TC","Noto Sans TC",sans-serif`;
  const card = (x, y, w, h, r) => { cx.save(); cx.shadowColor = 'rgba(0,0,0,.18)'; cx.shadowBlur = 30; cx.shadowOffsetY = 8; cx.fillStyle = 'rgba(255,255,255,.88)'; cx.beginPath(); cx.roundRect(x, y, w, h, r); cx.fill(); cx.restore(); };
  card(60, 250, 960, 300, 44);
  cx.fillStyle = '#E8452C'; cx.font = F(700, 34); cx.textBaseline = 'alphabetic'; cx.fillText(`台北馬 ${C.MODE === 'full' ? '全馬' : '半馬'} · 12.20`, 108, 322);
  cx.fillStyle = '#1c1c1e'; cx.font = F(800, 132); cx.fillText(`${RUN.km.toFixed(2)}`, 100, 460); const kw = cx.measureText(`${RUN.km.toFixed(2)}`).width; cx.font = F(600, 44); cx.fillStyle = 'rgba(60,60,67,.6)'; cx.fillText('公里', 112 + kw, 460);
  cx.font = F(600, 36); cx.fillStyle = 'rgba(60,60,67,.75)'; const pc = RUN.v > .01 ? `配速 ${fmtPace(40 / RUN.v)} /公里` : `目標配速 ${fmtPace(RUN.pace)} /公里`; cx.fillText(RUN.finished ? `${C.MODE === 'full' ? '全馬' : '半馬'}完賽 · 換算 ${ft(RUN.realT)}` : pc, 108, 515);
  // 號碼布
  cx.save(); cx.translate(780, 300); cx.rotate(.05); cx.shadowColor = 'rgba(0,0,0,.2)'; cx.shadowBlur = 16; cx.fillStyle = '#fff'; cx.beginPath(); cx.roundRect(0, 0, 200, 150, 14); cx.fill(); cx.shadowColor = 'transparent'; cx.fillStyle = '#E8452C'; cx.beginPath(); cx.roundRect(0, 0, 200, 34, [14, 14, 0, 0]); cx.fill();
  cx.fillStyle = '#fff'; cx.font = F(700, 20); cx.textAlign = 'center'; cx.fillText('TAIPEI 12.20', 100, 24); cx.fillStyle = '#111'; cx.font = F(800, AV.bib.length > 4 ? 52 : 66); cx.fillText(AV.bib || '', 100, 100); cx.font = F(700, 22); cx.fillText(AV.name || '', 100, 136); cx.restore(); cx.textAlign = 'left';
  { const bits = [RUN.hi ? `擊掌 ${RUN.hi}` : '', RUN.hugs ? `抱抱 ${RUN.hugs}` : '', RUN.water ? `補水 ${RUN.water}` : '', RUN.shots ? `被拍 ${RUN.shots}` : ''].filter(Boolean).join('　'); if (bits) { card(60, 1540, 960, 96, 36); cx.fillStyle = '#1c1c1e'; cx.font = F(700, 36); cx.fillText(bits, 104, 1602); } }
  card(60, 1660, 960, 120, 40); cx.fillStyle = '#1c1c1e'; cx.font = F(700, 34); cx.fillText(AV.name ? `${AV.name} 在台北馬賽道上` : '我在台北馬賽道上', 104, 1716); cx.fillStyle = 'rgba(60,60,67,.6)'; cx.font = F(500, 26); cx.fillText('ZERO Running Crew · 台北馬玩具箱 · 非官方', 104, 1756);
  cv.toBlob(b => { shotBlob = b; const box_ = ui.querySelector('.c3shot'); box_.querySelector('img').src = URL.createObjectURL(b); box_.querySelector('p').textContent = matchMedia('(pointer:coarse)').matches ? '按「儲存圖片」，或長按圖片存到相簿，再分享到限動。' : '按「儲存圖片」下載，再分享到限動。'; box_.hidden = false; }, 'image/png');
  RUN.hold = false;
}
async function openPhoto(n) { const a = ALBUM[n]; if (!a) return; shotBlob = await (await fetch(a.u)).blob(); const box_ = ui.querySelector('.c3shot'); box_.querySelector('img').src = a.u; box_.querySelector('p').textContent = `${a.km.toFixed(1)} 公里，攝影師拍到你。按「儲存圖片」或長按存到相簿。`; box_.hidden = false; }
async function saveShot() { if (!shotBlob) return; const ok = await C.save(shotBlob, `台北馬賽道-${(AV.name || 'runner')}.png`); ui.querySelector('.c3shot p').textContent = ok === 'saved' ? '已儲存。' : ok === 'declined' ? '已取消。' : '請長按圖片儲存。'; }
const cup = new THREE.Mesh(new THREE.CylinderGeometry(.032, .024, .07, 10), mat(0xffffff)); cup.position.set(0, -.15, .03); runner.userData.A2.add(cup); cup.visible = false;
const runUI = ui.querySelector('.c3run'), kmEl = ui.querySelector('.c3km'), nextEl = ui.querySelector('.c3next'), msgEl = ui.querySelector('.c3msg'), paceEl = ui.querySelector('.c3pace'), camBtn = ui.querySelector('[data-a=cam]');
let msgT = 0; const say = (t, s = 2.2) => { msgEl.textContent = t; msgEl.classList.add('on'); msgT = s; };
function toggleCam() { RUN.cam = RUN.cam === 'third' ? 'first' : 'third'; camBtn.classList.toggle('on', RUN.cam === 'first'); say(RUN.cam === 'third' ? '背後視角' : '第一人稱', 1.2); runner.visible = RUN.cam === 'third'; }
function startRun(i, opts) {
  { const g = C.G(); if (g.T && Math.abs(g.D - FULL) < 1 && !RUN.paceSet) RUN.pace = THREE.MathUtils.clamp(Math.round(g.avg / 5) * 5, 150, 480); }
  RUN.gotAt = null; RUN.supNear = null;
  RUN.chalDone = {}; LETTERS.forEach(q => q.told = 0);
  RUN.letters = 0; RUN.trips = 0; RUN.perfect = 0; RUN.chal = 0; RUN.chalOn = null; RUN.poseCam = null; RUN.posed = null; RUN.poseT = 0; RUN.tripT = 0; LETTERS.forEach(q => { q.got = false; q.sp.visible = true; q.ring.visible = true; }); OBST.forEach(q => { q.hit = false; });
  RUN.gt = 0; RUN.trace = []; RUN.gels = 0; RUN.splits = []; RUN.lastSplitT = null; RUN.nextGel = 40 * 60; RUN.cutSaid = {}; RUN.wallSaid = 0; RUN.projAt = 0; GELS.forEach(q => { q.taken = false; q.g.visible = true; });
  RUN.startPin = i; RUN.en = 100; RUN.hi = 0; RUN.hugs = 0; RUN.shots = 0; RUN.water = 0; RUN.realT = 0; RUN.best = 9999; RUN.combo = 0; RUN.lastHi = -9; RUN.hugT = 0; RUN.tired = 0; RUN.finT = 0; ALBUM.length = 0; HERO = null; HUGS.forEach(h => h.done = false); CAMS.forEach(c => c.done = false);
  AU.init(); AU.musicOn(true); sndBtn(); if (finP) finP.hidden = true;
  ui.classList.remove('done', 'fin');
  drawBibHud(); PACERS.forEach((q, j) => { q.km = 0; q.r.visible = false; }); MATS.forEach(m => m.done = false); RUN.cd = (opts && opts.cd) ? 3 : 0; RUN.intro = null; if (RUN.cd) { const c0 = new THREE.Vector3(CX, 0, CZ - 4); RUN.intro = { t0: performance.now(), t: 0, dur: 5.2, off: new THREE.Vector3(-.3, 1, .9).normalize().multiplyScalar(fitDist() * .82), l0: c0 }; cdEl.hidden = true; cdEl.textContent = '3'; introEl.hidden = false; ui.classList.add('introing'); introEl.querySelector('b').textContent = `${C.MODE === 'full' ? '全馬 42.195' : '半馬 21.0975'} 公里`; }
  RUN.on = true; RUN.km = C.PINS[i][0] >= FULL ? FULL - .6 : C.PINS[i][0]; RUN.startKm = RUN.km;
  try { RUN.prev = JSON.parse(localStorage.getItem(ghostKey()) || 'null'); } catch (e) { RUN.prev = null; } meGhost.visible = false; applyAv(meGhost); { const n = nameTex('上次的你'); meGhost.userData.tag.material.map = n.t; meGhost.userData.tag.visible = true; }
  RUN.startClock = C.CRS.start + RUN.startKm * tgtPace();
  setTimeout(() => { if (RUN.on) coach(RUN.prev ? '上次的你也在跑，追上他！路上的能量膠可以補體力' : `目標配速 ${fmtPace(tgtPace())}。前段穩住，後段再加速`, 4.5); }, 2600); RUN.v = 0; RUN.lat = RUN.latT = 0; RUN.finished = false; RUN.last = i; RUN.sup = 0; RUN.climb = 0; hud.water.textContent = RUN.water ? `補水 ${RUN.water}` : '';
  runner.visible = RUN.cam === 'third'; me.visible = false; controls.enabled = false; runUI.hidden = false; ui.classList.add('running');
  pins.forEach(p => p.visible = false); sticks.forEach(p => p.visible = false);
  pk.forEach((r, j) => { r.dk = -.15 + rnd() * .9; r.lat = (rnd() - .5) * .8; r.v = .85 + rnd() * .3; }); showP(pack, true);
  camera.fov = 62; camera.updateProjectionMatrix();
  { const { p, dir } = at(RUN.km); runner.position.copy(p); runner.rotation.y = Math.atan2(dir.x, dir.z); camera.position.copy(p).addScaledVector(dir, -3.7).add(new THREE.Vector3(0, 1.95, 0)); controls.target.copy(p).addScaledVector(dir, 3.6).add(new THREE.Vector3(0, .3, 0)); camera.lookAt(controls.target); fly = null; }
  host.scrollIntoView({ block: 'center', behavior: 'smooth' });
  say(`從 ${C.PINS[i][1]} 出發`);
  try { if (!(opts && opts.cd) && !localStorage.getItem('toybox.avseen')) setTimeout(openAv, 400); } catch (e) {}
}
function stopRun() {
  poseBtn.hidden = true; chEl.hidden = true; RUN.chalOn = null;
  saveGhost(); meGhost.visible = false; coachEl.classList.remove('on');
  AU.musicOn(false); if (AU.crowd) AU.crowd.gain.setTargetAtTime(0, AU.ctx.currentTime, .3); if (window.speechSynthesis) speechSynthesis.cancel();
  setTimeout(() => { if (NET.room) drawBoard(); }, 300);
  grabBtn.hidden = true; avP.hidden = true; ui.querySelector('.c3shot').hidden = true; RUN.on = false; runner.visible = false; me.visible = true; controls.enabled = true; runUI.hidden = true; ui.classList.remove('running');
  pins.forEach(p => p.visible = true); sticks.forEach(p => p.visible = true); showP(pack, false);
  camera.fov = 32; camera.updateProjectionMatrix(); pinScale();
  flyTo(at(RUN.km).p, 26, .9, VIEW);
}
const hold = v => { RUN.hold = v; ui.querySelector('.c3go').classList.toggle('on', v); };
const go = ui.querySelector('.c3go');
go.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); go.setPointerCapture(e.pointerId); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => go.addEventListener(t, () => hold(false)));
const nudge = d => RUN.latT = THREE.MathUtils.clamp(RUN.latT + d, -.32, .32);
ui.querySelector('[data-a=l]').addEventListener('pointerdown', () => nudge(-.15));
ui.querySelector('[data-a=r]').addEventListener('pointerdown', () => nudge(.15));
addEventListener('keydown', e => { if (!RUN.on || e.target.closest && e.target.closest('input')) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); hold(true); } if (e.code === 'ArrowLeft') { e.preventDefault(); nudge(-.15); } if (e.code === 'ArrowRight') { e.preventDefault(); nudge(.15); } if (e.code === 'KeyV') toggleCam(); if (e.code === 'KeyE') grab(); if (e.code === 'Equal' || e.code === 'NumpadAdd') ui.querySelector('[data-a=fast]').click(); if (e.code === 'Minus' || e.code === 'NumpadSubtract') ui.querySelector('[data-a=slow]').click(); if (e.code === 'Escape') stopRun(); });
addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp') hold(false); });

// ---------- 聲音：原創配樂、人群、腳步、音效 ----------
const AU = { ctx: null, on: (() => { try { return localStorage.getItem('toybox.mute') !== '1'; } catch (e) { return true; } })(), crowdLv: 0, nextVoice: 0 };
AU.init = () => {
  if (AU.ctx) { if (AU.ctx.state === 'suspended') AU.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = AU.ctx = new AC(); AU.master = c.createGain(); AU.master.gain.value = AU.on ? .9 : 0; AU.master.connect(c.destination);
  AU.music = c.createGain(); AU.music.gain.value = 0; AU.music.connect(AU.master);
  AU.sfx = c.createGain(); AU.sfx.gain.value = .55; AU.sfx.connect(AU.master);
  const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; AU.noise = nb;
  // 人群聲：濾過的噪音，音量跟著附近的人變
  const src = c.createBufferSource(); src.buffer = nb; src.loop = true; const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = .5;
  AU.crowd = c.createGain(); AU.crowd.gain.value = 0; src.connect(bp).connect(AU.crowd).connect(AU.master); src.start();
  // 配樂排程：124 BPM，Am F C G
  const BPM = 124, st = 60 / BPM / 4; let step = 0, t0 = c.currentTime + .1;
  const ROOT = [57, 53, 48, 55], CH = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]], mf = m => 440 * Math.pow(2, (m - 69) / 12);
  const tone = (type, f, t, dur, g, dest, lp) => { const o = c.createOscillator(), a = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(.0008, t + dur); let n = o; if (lp) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; o.connect(f2); n = f2; } n.connect(a).connect(dest); o.start(t); o.stop(t + dur + .05); };
  const nz = (t, dur, g, type, fr, dest) => { const b = c.createBufferSource(); b.buffer = nb; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = fr; const a = c.createGain(); a.gain.setValueAtTime(g, t); a.gain.exponentialRampToValueAtTime(.0008, t + dur); b.connect(f).connect(a).connect(dest); b.start(t, Math.random()); b.stop(t + dur + .02); };
  AU.tone = tone; AU.nz = nz;
  setInterval(() => {
    if (!AU.ctx || AU.music.gain.value < .001) { t0 = c.currentTime + .1; return; }
    while (t0 < c.currentTime + .15) {
      const bar = Math.floor(step / 16) % 4, s16 = step % 16;
      if (s16 % 4 === 0) { const o = c.createOscillator(), a = c.createGain(); o.frequency.setValueAtTime(140, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + .12); a.gain.setValueAtTime(.9, t0); a.gain.exponentialRampToValueAtTime(.001, t0 + .16); o.connect(a).connect(AU.music); o.start(t0); o.stop(t0 + .2); }
      if (s16 % 4 === 2) nz(t0, .04, .25, 'highpass', 7000, AU.music);
      if (s16 === 4 || s16 === 12) nz(t0, .12, .35, 'bandpass', 1600, AU.music);
      if (s16 % 2 === 0) tone('sawtooth', mf(ROOT[bar] - 24 + (s16 % 8 === 6 ? 12 : 0)), t0, .16, .22, AU.music, 520);
      if (s16 % 2 === 0 && Math.floor(step / 64) % 2 === 1) { const ch = CH[bar]; tone('triangle', mf(ch[(s16 / 2) % 3] + 12), t0, .14, .07, AU.music); }
      if (s16 === 0) CH[bar].forEach(m => tone('triangle', mf(m), t0, st * 15, .035, AU.music));
      step++; t0 += st;
    }
  }, 25);
};
AU.set = on => { AU.on = on; try { localStorage.setItem('toybox.mute', on ? '0' : '1'); } catch (e) {} if (AU.master) AU.master.gain.setTargetAtTime(on ? .9 : 0, AU.ctx.currentTime, .05); if (!on && window.speechSynthesis) speechSynthesis.cancel(); };
AU.musicOn = v => { if (AU.music) AU.music.gain.setTargetAtTime(v ? .16 : 0, AU.ctx.currentTime, .4); };
AU.fx = kind => {
  if (!AU.ctx || !AU.on) return; const t = AU.ctx.currentTime, F = AU.sfx;
  if (kind === 'step') AU.nz(t, .05, .18, 'lowpass', 380, F);
  if (kind === 'clap') { AU.nz(t, .09, .9, 'bandpass', 1800, F); AU.nz(t + .02, .07, .5, 'bandpass', 2400, F); }
  if (kind === 'water') { AU.tone('sine', 520, t, .12, .4, F); AU.tone('sine', 780, t + .08, .14, .35, F); }
  if (kind === 'hug') [72, 76, 79, 84].forEach((m, i) => AU.tone('triangle', 440 * Math.pow(2, (m - 69) / 12), t + i * .07, .4, .25, F));
  if (kind === 'shutter') { AU.nz(t, .03, .9, 'highpass', 3000, F); AU.nz(t + .06, .05, .6, 'highpass', 2000, F); }
  if (kind === 'drum') { AU.tone('sine', 90, t, .18, .8, F); AU.nz(t, .08, .3, 'lowpass', 900, F); }
  if (kind === 'finish') [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => AU.tone('square', 440 * Math.pow(2, (m - 69) / 12), t + i * .09, .35, .12, F, 2400));
  if (kind === 'tired') AU.tone('sine', 220, t, .5, .25, F);
  if (kind === 'gun') { AU.nz(t, .35, 1.4, 'lowpass', 2500, F); AU.tone('sine', 70, t, .3, .9, F); }
  if (kind === 'beep') { AU.tone('square', 1760, t, .07, .12, F, 4000); AU.tone('square', 1760, t + .1, .07, .12, F, 4000); }
};
AU.voice = () => {
  if (!AU.on || !window.speechSynthesis || performance.now() < AU.nextVoice) return; AU.nextVoice = performance.now() + 5000 + Math.random() * 7000;
  try { const L = ['加油！', '加油加油！', '衝啊！', '你好棒！', '快到了！', '撐住！']; const u = new SpeechSynthesisUtterance(L[Math.random() * L.length | 0]); u.lang = 'zh-TW'; u.rate = 1.15; u.pitch = 1.3; u.volume = .55; speechSynthesis.speak(u); } catch (e) {}
};

// ---------- 路上的互動：加油牌、FREE HUG、攝影師、鼓隊 ----------
const SLOGANS = ['加油！', '你最棒', '腳痠是變強', '撞牆就撞破', '陌生人加油', '不要停！', '前面有啤酒', '最後衝刺'];
const SIGN_MESH = [];
{
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512; const cx = cv.getContext('2d'); const BG = ['#F2C14E', '#ffffff', '#E8452C', '#6EC3E3', '#ffffff', '#F08FA8', '#F2C14E', '#ffffff'];
  SLOGANS.forEach((t, i) => { const x = (i % 2) * 512, y = Math.floor(i / 2) * 128; cx.fillStyle = BG[i]; cx.fillRect(x + 4, y + 4, 504, 120); cx.fillStyle = BG[i] === '#E8452C' ? '#fff' : '#111'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; let f = 72; cx.font = `900 ${f}px -apple-system,"PingFang TC",sans-serif`; while (cx.measureText(t).width > 470) { f -= 4; cx.font = `900 ${f}px -apple-system,"PingFang TC",sans-serif`; } cx.fillText(t, x + 256, y + 68); });
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const SM = new THREE.MeshLambertMaterial({ map: tx, side: THREE.DoubleSide });
  const byTile = SLOGANS.map(() => []); FANS.forEach((f, i) => { if (f.sign) { f.tile = i % SLOGANS.length; byTile[f.tile].push(i); } });
  SLOGANS.forEach((_, ti) => { const g = new THREE.PlaneGeometry(.32, .08); const uv = g.attributes.uv; const u0 = (ti % 2) * .5, v0 = 1 - (Math.floor(ti / 2) + 1) * .25; for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) * .5, v0 + uv.getY(k) * .25); const m = new THREE.InstancedMesh(g, SM, Math.max(1, byTile[ti].length)); m.count = byTile[ti].length; m.castShadow = true; scene.add(m); SIGN_MESH.push({ m, idx: byTile[ti] }); });
}
// 擊掌用：每個加油的人記住在第幾公里、哪一側
FANS.forEach(f => { let best = 1e9, bk = 0; for (let k = 0; k <= FULL; k += .05) { const p = at(k).p; const d = (p.x - f.x) ** 2 + (p.z - f.z) ** 2; if (d < best) { best = d; bk = k; } } f.k = bk; const { p, dir } = at(bk); f.s = Math.sign((f.x - p.x) * -dir.z + (f.z - p.z) * dir.x) || 1; f.hiT = 0; });
function spotFig(x, z, face, shirt) { const r = makeRunner(); applyAv(r, { name: '', bib: '', shirt, shorts: 0, shoes: 0, skin: (Math.random() * 4) | 0, hairc: 0, hair: (Math.random() * 4) | 0, hatT: 0, capc: 0, acc: 0, outfit: 0, back: '' }); r.userData.tag.visible = false; r.position.set(x, 0, z); r.rotation.y = face; r.scale.setScalar(1); scene.add(r); return r; }
function signPlane(txt, bg, fg) { const t = textTex(txt, 512, 160, bg, fg, 86); const m = new THREE.Mesh(new THREE.PlaneGeometry(.34, .11), new THREE.MeshLambertMaterial({ map: t, side: THREE.DoubleSide })); m.castShadow = true; return m; }
const HUGS = [], CAMS = [], DRUMS = [];
for (let k = 2.0, i = 0; k < FULL - .5; k += 3.1, i++) { if (elev(k) > .01) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const s = i % 2 ? 1 : -1; const face = Math.atan2(-n.x * s, -n.z * s);
  const figs = [0, 1].map(j => spotFig(p.x + n.x * .66 * s + dir.x * (j - .5) * .22, p.z + n.z * .66 * s + dir.z * (j - .5) * .22, face, [0xF08FA8, 0xF2C14E][j]));
  const sg = signPlane('FREE HUG', '#F08FA8', '#fff'); sg.position.set(p.x + n.x * .74 * s, .62, p.z + n.z * .74 * s); sg.rotation.y = face; scene.add(sg);
  HUGS.push({ k, s, figs, done: false }); }
for (let k = 1.2, i = 0; k < FULL - .3; k += 1.9, i++) { if (elev(k) > .01) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const s = i % 2 ? -1 : 1;
  const x = p.x + n.x * .64 * s + dir.x * .15, z = p.z + n.z * .64 * s + dir.z * .15; const face = Math.atan2(-n.x * s - dir.x * .8, -n.z * s - dir.z * .8);
  const f = spotFig(x, z, face, 0x2A2A2A); f.scale.set(1, .82, 1); f.userData.A1.rotation.set(-1.3, 0, .3); f.userData.A2.rotation.set(-1.3, 0, -.3);
  const cam = new THREE.Group(); cam.add(mesh(new THREE.BoxGeometry(.07, .05, .05), 0x1c1c1e)); const lens = mesh(new THREE.CylinderGeometry(.018, .022, .05, 10), 0x333333, 0, 0, .045); lens.rotation.x = Math.PI / 2; cam.add(lens); cam.position.set(0, .44, .09); f.add(cam);
  CAMS.push({ k, f, done: false }); }
{ const ks = C.MODE === 'full' ? [C.PINS[5][0], C.PINS[7][0], C.PINS[14][0]] : [C.PINS[4][0], C.PINS[6][0], C.PINS[8][0]];
  ks.forEach((k, i) => { const { p, dir } = at(k + .15); const n = new THREE.Vector3(-dir.z, 0, dir.x); const s = i % 2 ? 1 : -1; const face = Math.atan2(-n.x * s, -n.z * s); const figs = [];
    for (let j = 0; j < 4; j++) { const x = p.x + n.x * .8 * s + dir.x * (j - 1.5) * .2, z = p.z + n.z * .8 * s + dir.z * (j - 1.5) * .2; const f = spotFig(x, z, face, 0xE8452C); f.userData.hats[1].visible = true; f.userData.M_.cap.color.setHex(0xffffff);
      const drum = mesh(new THREE.CylinderGeometry(.065, .065, .09, 16), 0xffffff, 0, .25, .1); drum.rotation.x = Math.PI / 2 - .4; f.add(drum); const rim = mesh(new THREE.TorusGeometry(.066, .008, 4, 18), 0xE8452C, 0, .25, .1); rim.rotation.x = -.4; f.add(rim); figs.push(f); }
    const sg = signPlane('ZERO 鼓隊', '#1c1c1e', '#fff'); sg.position.set(p.x + n.x * 1.0 * s, .7, p.z + n.z * 1.0 * s); sg.rotation.y = face; scene.add(sg);
    DRUMS.push({ k: k + .15, figs }); }); }
// 愛心與彩帶
const FX = [];
function burst(pos, n, kind) { for (let i = 0; i < n; i++) { const m = kind === 'heart' ? new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex('♥', 64, 64, 'rgba(0,0,0,0)', '#E8452C', 54), transparent: true, depthTest: false })) : new THREE.Mesh(new THREE.PlaneGeometry(.03, .05), new THREE.MeshBasicMaterial({ color: [0xE8452C, 0xF2C14E, 0x2C63A8, 0xF08FA8, 0x6EC3E3, 0xffffff][i % 6], side: THREE.DoubleSide }));
  if (kind === 'heart') m.scale.setScalar(.1); m.position.copy(pos).add(new THREE.Vector3((Math.random() - .5) * .3, kind === 'heart' ? .5 : 1.2 + Math.random() * .6, (Math.random() - .5) * .3)); scene.add(m);
  FX.push({ m, v: new THREE.Vector3((Math.random() - .5) * .6, kind === 'heart' ? .5 + Math.random() * .4 : -.2 - Math.random() * .3, (Math.random() - .5) * .6), life: kind === 'heart' ? 1.4 : 3.5, spin: Math.random() * 6 }); } }
function fxTick(dt) { for (let i = FX.length - 1; i >= 0; i--) { const f = FX[i]; f.life -= dt; f.m.position.addScaledVector(f.v, dt); if (f.m.isMesh) { f.m.rotation.x += f.spin * dt; f.m.rotation.y += f.spin * .7 * dt; } if (f.life <= 0) { scene.remove(f.m); f.m.material.map?.dispose?.(); f.m.material.dispose(); FX.splice(i, 1); } } }
// 閃光與相簿
const flash = document.createElement('div'); flash.className = 'c3flash'; ui.appendChild(flash);
const ALBUM = [];
const PHOTO_CAM = new THREE.PerspectiveCamera(26, .75, .05, 500); let HERO = null;
function grabPhoto() { try {
  const { dir } = at(RUN.km), sd = new THREE.Vector3(-dir.z, 0, dir.x), side = RUN.lat > 0 ? -1 : 1, rp = runner.position;
  PHOTO_CAM.position.copy(rp).addScaledVector(dir, 5.6).addScaledVector(sd, .9 * side).add(new THREE.Vector3(0, .85, 0));
  PHOTO_CAM.lookAt(rp.x + dir.x * .2, rp.y + .78, rp.z + dir.z * .2);
  const src = renderer.domElement, SW = src.width, SH = src.height; PHOTO_CAM.aspect = SW / SH; PHOTO_CAM.updateProjectionMatrix();
  const tag = runner.userData.tag, tv = tag.visible, rv = runner.visible; tag.visible = false; runner.visible = true; const bals = PACERS.map(q => q.r.userData.bal).filter(Boolean); bals.forEach(b => b.visible = false);
  renderer.render(scene, PHOTO_CAM); bals.forEach(b => b.visible = true);
  const OW = 720, OH = 960, cv = document.createElement('canvas'); cv.width = OW; cv.height = OH; const cx = cv.getContext('2d');
  let sw = SW, sh = SH, sx = 0, sy = 0; if (SW / SH > .75) { sw = SH * .75; sx = (SW - sw) / 2; } else { sh = SW / .75; sy = (SH - sh) / 2; }
  try { cx.filter = 'contrast(1.06) saturate(1.12) brightness(1.03)'; } catch (e) {} cx.drawImage(src, sx, sy, sw, sh, 0, 0, OW, OH); cx.filter = 'none';
  tag.visible = tv; runner.visible = rv; renderer.render(scene, camera);
  const vg = cx.createRadialGradient(OW / 2, OH * .45, OH * .3, OW / 2, OH * .5, OH * .78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.28)'); cx.fillStyle = vg; cx.fillRect(0, 0, OW, OH);
  const gb = cx.createLinearGradient(0, OH - 170, 0, OH); gb.addColorStop(0, 'rgba(0,0,0,0)'); gb.addColorStop(1, 'rgba(0,0,0,.5)'); cx.fillStyle = gb; cx.fillRect(0, OH - 170, OW, 170);
  const F = (w, z) => `${w} ${z}px -apple-system,"SF Pro Display","PingFang TC",sans-serif`;
  cx.fillStyle = '#fff'; cx.textBaseline = 'alphabetic'; cx.font = F(800, 30); cx.fillText('ZERO PHOTO', 32, OH - 62); cx.font = F(600, 20); cx.globalAlpha = .85; cx.fillText(`2026.12.20 台北馬拉松 · ${C.MODE === 'full' ? '全馬' : '半馬'}`, 32, OH - 30); cx.globalAlpha = 1;
  cx.textAlign = 'right'; cx.font = F(800, 30); cx.fillText(`${RUN.km.toFixed(1)} K`, OW - 32, OH - 62); cx.font = F(600, 20); cx.globalAlpha = .85; cx.fillText(ft(RUN.realT), OW - 32, OH - 30); cx.globalAlpha = 1;
  cx.font = F(600, 16); cx.fillStyle = 'rgba(255,255,255,.75)'; cx.fillText('非官方 · 遊戲畫面', OW - 24, 36); cx.textAlign = 'left';
  const u = cv.toDataURL('image/jpeg', .85), p = RUN.poseT > 0; ALBUM.push({ u, p, km: RUN.km }); if (ALBUM.length > 10) ALBUM.splice(ALBUM.findIndex(a => !a.p) > -1 ? ALBUM.findIndex(a => !a.p) : 0, 1);
  const im = new Image(); im.src = u; if (p || !HERO || !HERO.p) HERO = { im, p };
} catch (e) {} }

// ---------- 能量膠（撿到體力 +12） ----------
const GELS = [];
{ const gm = [mat(0xF39C4A), mat(0x34C759), mat(0x2C63A8)];
  for (let k = 1.7, i = 0; k < FULL - .5; k += 3.3, i++) { if (elev(k) > .01) continue; const lat = ((i * 37) % 9 / 9 - .5) * .44; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x);
    const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(.09, .13, .02), gm[i % 3]); b.castShadow = true; g.add(b); const c = new THREE.Mesh(new THREE.BoxGeometry(.05, .03, .022), mat(0xffffff)); c.position.y = .075; g.add(c);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.1, .008, 6, 24), new THREE.MeshBasicMaterial({ color: 0xFFE27A, transparent: true, opacity: .7 })); ring.rotation.x = Math.PI / 2; ring.position.y = -.2; g.add(ring);
    g.position.set(p.x + n.x * lat, p.y + .3, p.z + n.z * lat); scene.add(g); GELS.push({ k, lat, g, taken: false }); } }
// ---------- 上次的你（影子對手） ----------
const ghostKey = () => `toybox.ghost.${C.MODE}.${RUN.startPin || 0}`;
const meGhost = makeRunner(); scene.add(meGhost); meGhost.visible = false;
meGhost.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.transparent = true; o.material.opacity = .42; o.material.depthWrite = false; o.castShadow = false; } });
{ const n = nameTex('上次的你'); meGhost.userData.tag.material.map = n.t; meGhost.userData.tag.scale.set(.09 * n.r, .09, 1); }
// ---------- 小遊戲：集 ZERO 字母、路上障礙、拍照擺姿勢、衝刺挑戰 ----------
const LETTERS = [];
['Z', 'E', 'R', 'O'].forEach((ch, i) => { let k = FULL * (.12 + i * .24); while (elev(k) > .01) k += .3; const lat = [.2, -.2, .15, -.15][i]; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: textTex(ch, 128, 128, '#E8452C', '#ffffff', 96), toneMapped: false })); sp.scale.setScalar(.26); sp.position.set(p.x + n.x * lat, p.y + .35, p.z + n.z * lat); scene.add(sp);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(.14, .012, 6, 24), new THREE.MeshBasicMaterial({ color: 0xFFE27A })); ring.rotation.x = Math.PI / 2; ring.position.set(sp.position.x, p.y + .08, sp.position.z); scene.add(ring);
  LETTERS.push({ ch, k, lat, sp, ring, got: false }); });
const OBST = [];
{ const cupG = new THREE.CylinderGeometry(.03, .024, .07, 10), coneG = new THREE.ConeGeometry(.05, .13, 12);
  for (let k = 1.1, i = 0; k < FULL - .4; k += 1.35, i++) { if (elev(k) > .01) continue; const lat = ((i * 53) % 11 / 11 - .5) * .5; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const isCone = i % 3 === 0;
    const m = isCone ? mesh(coneG, 0xF39C4A) : mesh(cupG, 0xffffff); m.position.set(p.x + n.x * lat, p.y + (isCone ? .13 : .04), p.z + n.z * lat); if (!isCone) { m.rotation.z = Math.PI / 2; m.rotation.y = i; } else m.position.y = p.y + .065 + .065; scene.add(m);
    OBST.push({ k, lat, m, cone: isCone, hit: false }); } }
const poseBtn = document.createElement('button'); poseBtn.type = 'button'; poseBtn.className = 'c3pose'; poseBtn.hidden = true; poseBtn.textContent = '擺姿勢！'; ui.querySelector('.c3run').appendChild(poseBtn);
poseBtn.addEventListener('click', () => { if (!RUN.poseCam) return; RUN.posed = RUN.poseCam; RUN.poseT = 1.2; poseBtn.hidden = true; say('比 YA！', .8); });
const scoreOf = () => RUN.hi * 10 + RUN.hugs * 30 + (RUN.perfect || 0) * 50 + RUN.shots * 10 + (RUN.letters || 0) * 40 + (RUN.chal || 0) * 100 + RUN.gels * 20 + RUN.water * 15 - (RUN.trips || 0) * 10;

// ---------- 配速員（氣球＋旗子） ----------
const PACERS = (C.MODE === 'full' ? [['3:30', 3.5], ['4:00', 4], ['4:30', 4.5], ['5:00', 5], ['5:30', 5.5]] : [['1:45', 1.75], ['2:00', 2], ['2:15', 2.25], ['2:30', 2.5]]).map(([lab, hrs], i) => {
  const r = makeRunner(); applyAv(r, { name: '', bib: '', shirt: 0, shorts: 0, shoes: 0, skin: i % 4, hairc: 0, hair: i % 4, hatT: 2, capc: 2, acc: 0, outfit: 0, back: '' }); r.userData.tag.visible = false; r.userData.bib.visible = false; r.userData.bibB.visible = false; scene.add(r); r.visible = false;
  const col = [0xF2C14E, 0x2C63A8, 0x34C759, 0xF08FA8, 0x8E6CC9][i % 5];
  const str = new THREE.Mesh(new THREE.CylinderGeometry(.003, .003, .5, 4), mat(0x888888)); str.position.set(.1, .62, -.04); r.add(str);
  const bcv = document.createElement('canvas'); bcv.width = 512; bcv.height = 256; { const bx = bcv.getContext('2d'); bx.fillStyle = '#' + col.toString(16).padStart(6, '0'); bx.fillRect(0, 0, 512, 256); bx.fillStyle = '#ffffff'; bx.font = '900 64px -apple-system,"SF Pro Display",sans-serif'; bx.textAlign = 'center'; bx.textBaseline = 'middle'; for (const x of [128, 384]) bx.fillText(lab, x, 132); }
  const btx = new THREE.CanvasTexture(bcv); btx.colorSpace = THREE.SRGBColorSpace;
  const bal = new THREE.Mesh(new THREE.SphereGeometry(.13, 24, 16), new THREE.MeshLambertMaterial({ map: btx })); bal.scale.y = 1.15; bal.position.set(.1, 1.0, -.04); r.add(bal); r.userData.bal = bal;
  str.scale.y = 1.2;
  return { lab, pace: hrs * 3600 / FULL, r, km: 0, ph: i };
});
// ---------- 計時地墊、終點計時鐘 ----------
const MATS = [];
{ const mk = []; for (let k = 5; k < FULL; k += 5) mk.push(k); C.PINS.forEach(p => { if (p[5]) mk.push(p[0]); });
  [...new Set(mk.map(k => Math.round(k * 100) / 100))].forEach(k => { if (k >= FULL - .05) return; const { p, dir } = at(k); const m = new THREE.Mesh(new THREE.PlaneGeometry(1.02, .1).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x2C63A8 })); m.position.set(p.x, p.y + .072, p.z); m.rotation.y = Math.atan2(dir.x, dir.z); m.receiveShadow = true; scene.add(m); MATS.push({ k, done: false }); }); }
const clockCv = document.createElement('canvas'); clockCv.width = 512; clockCv.height = 128; const clockTex = new THREE.CanvasTexture(clockCv); clockTex.colorSpace = THREE.SRGBColorSpace;
{ const { p, dir } = at(FULL - .03); const pl = new THREE.Mesh(new THREE.PlaneGeometry(.7, .175), new THREE.MeshBasicMaterial({ map: clockTex, side: THREE.DoubleSide, toneMapped: false })); pl.position.set(p.x, .98, p.z); pl.rotation.y = Math.atan2(dir.x, dir.z) + Math.PI; scene.add(pl); }
function drawClock(t) { const cx = clockCv.getContext('2d'); cx.fillStyle = '#111'; cx.fillRect(0, 0, 512, 128); cx.fillStyle = '#FF3B30'; cx.font = '800 92px ui-monospace,Menlo,monospace'; cx.textAlign = 'center'; cx.textBaseline = 'middle'; const s2 = Math.max(0, Math.round(t)); cx.fillText(`${Math.floor(s2 / 3600)}:${String(Math.floor(s2 % 3600 / 60)).padStart(2, '0')}:${String(s2 % 60).padStart(2, '0')}`, 256, 68); clockTex.needsUpdate = true; }
drawClock(0);
const cdEl = ui.querySelector('.c3cd'), pacerEl = ui.querySelector('.c3pacer');
function drawBibHud() {}

// ---------- 教練：跑者實用提示 ----------
const coachEl = document.createElement('div'); coachEl.className = 'c3coach'; ui.querySelector('.c3run').appendChild(coachEl);
let coachT = 0; const coach = (t, sec = 4) => { coachEl.textContent = `教練｜${t}`; coachEl.classList.add('on'); coachT = sec; };
const clk = s2 => { s2 = Math.round(s2 / 60) * 60; return `${String(Math.floor(s2 / 3600) % 24).padStart(2, '0')}:${String(Math.floor(s2 % 3600 / 60)).padStart(2, '0')}`; };
const tgtPace = () => { const g = C.G(); return g.T && Math.abs(g.D - FULL) < 1 ? g.avg : RUN.pace; };

// ---------- 迴圈 ----------
const clock = new THREE.Clock();
function resize() { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pinScale(); }
new ResizeObserver(resize).observe(box); resize();
const fitDist = () => Math.min(250, Math.max(115, 170 / Math.min(camera.aspect || 1.4, 1.6)));
camera.position.copy(controls.target).add(new THREE.Vector3(-.3, 1, .9).normalize().multiplyScalar(fitDist()));
let tAll = 0;
const fmtPace = s => `${Math.floor(s / 60)}'${String(Math.round(s % 60)).padStart(2, '0')}"`;
function loop() {
  requestAnimationFrame(loop);
  if (!box.offsetParent) return;
  const dt = Math.min(clock.getDelta(), .05); tAll += dt;
  cr.forEach((r, i) => { r.km = (r.km + r.v * dt * 8) % FULL; const { p, dir } = at(r.km); const ph = tAll * 9 + r.ph, sw = Math.sin(ph); place(crowd, i, p.x - dir.z * r.lat, p.y + .05 + Math.abs(Math.cos(ph)) * .02, p.z + dir.x * r.lat, Math.atan2(dir.x, dir.z), { legs: sw * .75, arms: sw * .8, lean: .1 }); });
  flush(crowd);
  FANS.forEach((f, i) => { const j = Math.max(0, Math.sin(tAll * 5 + f.ph)); if (f.hiT > 0) f.hiT -= dt; const hi = f.hiT > 0; place(fans, i, f.x, hi ? .04 : f.wave ? j * .05 : 0, f.z, f.face, { up: hi ? .75 : f.sign ? 1 : f.wave ? .55 + j * .4 : .1, lean: hi ? -.2 : 0 }); }); flush(fans);
  SIGN_MESH.forEach(S => { S.idx.forEach((fi, n) => { const f = FANS[fi]; const j = f.wave ? Math.max(0, Math.sin(tAll * 5 + f.ph)) * .05 : 0; O.position.set(f.x, j + .69, f.z); O.rotation.set(0, f.face, 0); O.scale.set(1, 1, 1); O.translateZ(.075); O.updateMatrix(); S.m.setMatrixAt(n, O.matrix); }); S.m.instanceMatrix.needsUpdate = true; });
  HUGS.forEach(h => h.figs.forEach((f, j) => { const b = Math.abs(Math.sin(tAll * 3 + j)); f.position.y = b * .03; f.userData.A1.rotation.set(-.3, 0, 1.1 + b * .2); f.userData.A2.rotation.set(-.3, 0, -1.1 - b * .2); }));
  DRUMS.forEach(d => d.figs.forEach((f, j) => { const b = Math.sin(tAll * 8.3 + j * .5); f.userData.A1.rotation.set(-1 + Math.max(0, b) * .6, 0, .2); f.userData.A2.rotation.set(-1 + Math.max(0, -b) * .6, 0, -.2); f.position.y = Math.abs(b) * .015; }));
  fxTick(dt);
  VOL.forEach((f, i) => place(vols, i, f.x, 0, f.z, f.face, { up: .25 + Math.max(0, Math.sin(tAll * 3 + f.ph)) * .3 })); flush(vols);
  wheel.rotation.z += dt * .12;
  CLOUDS.forEach((c, i) => { c.position.x += dt * (.4 + i % 3 * .15); if (c.position.x > CX + RX * 1.4) c.position.x = CX - RX * 1.4; });
  BOATS.forEach((b, i) => { b.a += dt * .006 * (i % 2 ? 1 : -1); const [x, z] = edge(b.a, b.r); const dx = x - b.g.position.x, dz = z - b.g.position.z; if (dx || dz) b.g.rotation.y = Math.atan2(dx, dz) - Math.PI / 2; b.g.position.set(x, -2.05 + Math.sin(tAll * 1.5 + i) * .05, z); });
  netTick(dt); netSend(performance.now()); if (RUN.on && NET.room && (tAll * 4 | 0) !== NET.bt) { NET.bt = tAll * 4 | 0; drawBoard(); }
  me.position.copy(at(meKm).p); me.position.y += Math.sin(tAll * 3) * .08 + .05; me.rotation.y += dt;
  if (fly) { fly.t += dt / fly.dur; const e = 1 - Math.pow(1 - Math.min(1, fly.t), 3); camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.t >= 1) fly = null; }
  if (RUN.on) {
    const TS = 40, vmax = TS / RUN.pace; const climb = elev(RUN.km + .05) - elev(RUN.km) > .002; const up = climb ? .82 : 1;
    const fast = THREE.MathUtils.clamp((480 - RUN.pace) / 330, 0, 1);
    if (RUN.intro) RUN.hold = false; else if (RUN.cd > 0) { RUN.cd -= dt; const n = Math.ceil(RUN.cd); if (cdEl.textContent !== String(n) && n > 0) { cdEl.textContent = String(n); cdEl.classList.remove('pop'); void cdEl.offsetWidth; cdEl.classList.add('pop'); AU.fx('drum'); } RUN.hold = false; if (RUN.cd <= 0) { cdEl.textContent = '起跑！'; cdEl.classList.remove('pop'); void cdEl.offsetWidth; cdEl.classList.add('pop'); AU.fx('gun'); setTimeout(() => { cdEl.hidden = true; }, 900); say('按住開始跑，祝你跑出好成績', 2); } }
    const enCap = RUN.en < 15 ? .62 + RUN.en / 15 * .2 : 1; const hugSlow = RUN.hugT > 0 ? .35 : RUN.tripT > 0 ? .4 : 1; if (RUN.tripT > 0) RUN.tripT -= dt; if (RUN.poseT > 0) RUN.poseT -= dt;
    RUN.v += ((RUN.hold && !RUN.finished ? vmax * up * enCap * hugSlow : 0) - RUN.v) * Math.min(1, dt * (RUN.hold ? 2.2 + fast * 1.5 : 2.6));
    // 體力：比舒服配速快越多掉越快；後段（撞牆區）掉更快；慢下來會回
    { const comfort = (C.G().T && Math.abs(C.G().D - FULL) < 1) ? C.G().avg : 360; const cur = RUN.v > .01 ? TS / RUN.v : 9999; const wall = RUN.km > FULL * .71 ? 1.6 : 1;
      if (RUN.v > .01) RUN.en -= dt * .55 * Math.pow(comfort / cur, 3) * wall; if (!RUN.hold || RUN.v < vmax * .4) RUN.en += dt * 3.5; RUN.en = THREE.MathUtils.clamp(RUN.en, 0, 100);
      if (RUN.en < 15 && !RUN.tired) { RUN.tired = 1; say('沒力了！慢一點，或去補給站、找人擊掌', 2.6); AU.fx('tired'); } if (RUN.en > 35) RUN.tired = 0;
      if (RUN.v > .02 && !RUN.finished) { RUN.best = Math.min(RUN.best, cur); } if (!RUN.finished && RUN.km > RUN.startKm + .001) RUN.realT += dt * TS; }
    RUN.km = Math.min(FULL, RUN.km + RUN.v * dt); RUN.lat += (RUN.latT - RUN.lat) * Math.min(1, dt * 7);
    const { p, dir } = at(RUN.km); const n = new THREE.Vector3(-dir.z, 0, dir.x);
    const sp = Math.min(1, RUN.v / .05);
    runner.position.set(p.x + n.x * RUN.lat, p.y + .06, p.z + n.z * RUN.lat);
    const yaw = Math.atan2(dir.x, dir.z); runner.rotation.y += Math.atan2(Math.sin(yaw - runner.rotation.y), Math.cos(yaw - runner.rotation.y)) * Math.min(1, dt * 7);
    const cad = 3.2 + fast * 4.4; const ph0 = RUN.ph; RUN.ph += cad * dt * Math.min(1, RUN.v / (vmax * .5 + 1e-6)) * sp; if (Math.floor(ph0) !== Math.floor(RUN.ph) && RUN.v > .01) AU.fx('step');
    if (RUN.hugT > 0) RUN.hugT -= dt;
    const sw = Math.sin(RUN.ph * Math.PI) * sp; const u = runner.userData;
    const amp = .8 + fast * .55;
    u.L1.rotation.x = sw * amp; u.L2.rotation.x = -sw * amp;
    u.L1.userData.knee.rotation.x = Math.max(0, -Math.sin(RUN.ph * Math.PI - .6)) * (1.1 + fast * .9) * sp; u.L2.userData.knee.rotation.x = Math.max(0, Math.sin(RUN.ph * Math.PI - .6)) * (1.1 + fast * .9) * sp;
    u.A1.rotation.x = -sw * (.9 + fast * .6); u.A2.rotation.x = (RUN.cupT > 0 ? -1.2 : sw * (.9 + fast * .6)); u.A1.rotation.z = .15; u.A2.rotation.z = -.15;
    u.torso.rotation.x = (.12 + fast * .16) * sp; u.headG.rotation.x = -(.08 + fast * .1) * sp;
    const bob = Math.abs(Math.sin(RUN.ph * Math.PI)) * (.03 + fast * .025) * sp; runner.position.y += bob;
    if (RUN.hugT > 0) { u.A1.rotation.set(-1.4, 0, .5); u.A2.rotation.set(-1.4, 0, -.5); }
    if (RUN.poseT > 0) { u.A2.rotation.set(0, 0, -2.6); u.headG.rotation.z = -.15; }
    if (RUN.tripT > 0) { u.torso.rotation.x = .5; u.A1.rotation.set(-1.6, 0, .4); u.A2.rotation.set(-1.6, 0, -.4); }
    if (RUN.hiArm > 0) { RUN.hiArm -= dt; const A = RUN.hiSide > 0 ? u.A2 : u.A1; A.rotation.set(-.6, 0, RUN.hiSide > 0 ? -1.9 : 1.9); }
    if (RUN.finished && RUN.v < .02) { const ce = AV.cele | 0, b = Math.sin(tAll * 6);
      if (ce === 0) { u.A1.rotation.set(0, 0, 2.7 + b * .2); u.A2.rotation.set(0, 0, -2.7 - b * .2); runner.position.y += Math.abs(b) * .05; }
      if (ce === 1) { u.A1.rotation.set(0, 0, 2.3); u.A2.rotation.set(0, 0, -2.3); u.headG.rotation.z = b * .1; }
      if (ce === 2) { u.A1.rotation.set(0, 0, 1.57); u.A2.rotation.set(0, 0, -1.57); runner.rotation.z = b * .25; u.L1.rotation.x = 0; u.L2.rotation.x = 0; }
    } else runner.rotation.z = 0;
    if (u.cape.visible) { const pos = u.cape.geometry.attributes.position; for (let q = 0; q < pos.count; q++) { const yy = pos.getY(q); pos.setZ(q, -Math.max(0, -yy) * (1.2 * sp + .3) * (1 + Math.sin(tAll * 12 + yy * 20) * .15)); } pos.needsUpdate = true; }
    cup.visible = RUN.cupT > 0; if (RUN.cupT > 0) RUN.cupT -= dt;
    const tl = u.hairs[1].userData.tail; if (tl) tl.rotation.z = Math.sin(RUN.ph * Math.PI) * .35 * sp;
    u.tag.visible = !!AV.name && RUN.cam === 'third';
    // 身邊的人群
    pk.forEach((r, j) => { r.dk += (r.v * .12 - RUN.v) * dt; if (r.dk < -.2) r.dk += .95; if (r.dk > .75) r.dk -= .95; if (Math.abs(r.dk) < .03 && Math.abs(r.lat - RUN.lat) < .12) r.lat += r.lat > RUN.lat ? .01 : -.01; let k = RUN.km + r.dk; if (k < .02) k = .02 + (r.dk + .2) * .5; k = Math.min(FULL, k); const a = at(k); const ph = tAll * 9 * r.v + r.ph, sw2 = Math.sin(ph); place(pack, j, a.p.x - a.dir.z * r.lat, a.p.y + .05 + Math.abs(Math.cos(ph)) * .022, a.p.z + a.dir.x * r.lat, Math.atan2(a.dir.x, a.dir.z), { legs: sw2 * .8, arms: sw2 * .85, lean: .1 }); });
    flush(pack);
    let want, look;
    if (!avP.hidden) { const sd = new THREE.Vector3(-dir.z, 0, dir.x); const nar = box.clientWidth < 700; want = runner.position.clone().addScaledVector(dir, nar ? 2.7 : 1.9).addScaledVector(sd, nar ? .75 : .6).add(new THREE.Vector3(0, nar ? 1.3 : .92, 0)); look = runner.position.clone().add(new THREE.Vector3(0, .6, 0)).addScaledVector(sd, .16); if (nar) look.y -= .6; else look.addScaledVector(sd, -.25); runner.visible = true; }
    else if (RUN.cam === 'third') { want = runner.position.clone().addScaledVector(dir, -3.7).add(new THREE.Vector3(0, 1.95, 0)); look = runner.position.clone().addScaledVector(dir, 3.6).add(new THREE.Vector3(0, .3, 0)); }
    else { want = runner.position.clone().add(new THREE.Vector3(0, 1.08 + bob * 1.4, 0)); look = runner.position.clone().addScaledVector(dir, 3).add(new THREE.Vector3(0, .55, 0)); }
    if (RUN.intro) { const I = RUN.intro; I.t = Math.max(I.t, (performance.now() - I.t0) / 1000); const x = Math.min(1, I.t / I.dur), e = x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
      const p0 = I.l0.clone().add(I.off.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), (1 - e) * .9)); camera.position.copy(p0).lerp(want, e); camera.position.y += Math.sin(e * Math.PI) * 6; controls.target.copy(I.l0).lerp(look, Math.min(1, e * 1.15)); camera.lookAt(controls.target);
      if (x >= 1) { RUN.intro = null; introEl.hidden = true; ui.classList.remove('introing'); cdEl.hidden = false; cdEl.classList.remove('pop'); void cdEl.offsetWidth; cdEl.classList.add('pop'); AU.fx('drum'); } }
    else { camera.position.lerp(want, Math.min(1, dt * (RUN.cam === 'first' && avP.hidden ? 12 : 3.2)));
    controls.target.lerp(look, Math.min(1, dt * 5)); camera.lookAt(controls.target); }
    { const sf = THREE.MathUtils.clamp(RUN.v / .16, 0, 1.8); const want2 = 62 + sf * 7; if (Math.abs(camera.fov - want2) > .05) { camera.fov += (want2 - camera.fov) * Math.min(1, dt * 2); camera.updateProjectionMatrix(); } speedEl.style.opacity = Math.max(0, (RUN.v - .17) / .1).toFixed(2); camera.rotation.z += (RUN.latT - RUN.lat) * -.15; }
    kmEl.innerHTML = `${RUN.km.toFixed(2)}<small>公里</small>`; arc.style.strokeDashoffset = (1 - RUN.km / FULL) * 169.6;
        paceEl.textContent = RUN.finished ? '完賽' : RUN.v > .01 ? `${fmtPace(TS / RUN.v)} /公里` : `目標 ${fmtPace(RUN.pace)} · 按住開始跑`; pvEl.textContent = fmtPace(RUN.pace);
    const ni = C.PINS.findIndex(q => q[0] > RUN.km + .01);
    nextEl.textContent = ni >= 0 ? `下一站 ${C.PINS[ni][1]} · 還有 ${(C.PINS[ni][0] - RUN.km).toFixed(1)} K` : '';
    const pi = C.PINS.findIndex(q => Math.abs(q[0] - RUN.km) < .05); if (pi >= 0 && pi !== RUN.last) { RUN.last = pi; say(`${C.PINS[pi][1]}　${C.PINS[pi][2]}`); C.pick(pi, true); }
    const st = SUP.find(q => RUN.km > q.k - .3 && RUN.km < q.k + .06);
    if (st && RUN.supNear !== st) { RUN.supNear = st; say(`前方補給站在${st.s > 0 ? '右' : '左'}邊，靠過去拿水`, 2.4); }
    grabBtn.hidden = !st || RUN.gotAt === st; RUN.curSup = st;
    if (st && RUN.gotAt !== st) {
      const sideOk = RUN.lat * st.s > .16 || RUN.wantWater === st;
      grabBtn.classList.toggle('ok', sideOk);
      if (sideOk && Math.abs(RUN.km - st.k) < .05) { if (RUN.lat * st.s < .16) RUN.lat = .3 * st.s; doGrab(st); }
    }
    if (RUN.wantWater && RUN.km > RUN.wantWater.k + .06 && RUN.gotAt !== RUN.wantWater) { RUN.wantWater = null; say('錯過了，下一站再拿', 1.4); }
    // 擊掌：靠邊經過揮手的加油群眾
    let near = 0;
    for (const f of FANS) { const dk = f.k - RUN.km; if (dk < -.05 || dk > .35) { if (dk < -.3) f.hi5 = false; continue; } near++;
      if (!f.hi5 && f.wave && Math.abs(dk) < .018 && RUN.lat * f.s > .17 && RUN.v > .02) { f.hi5 = true; f.hiT = .6; RUN.hi++; RUN.en = Math.min(100, RUN.en + 5); RUN.combo = tAll - RUN.lastHi < 2 ? RUN.combo + 1 : 1; RUN.lastHi = tAll; RUN.hiArm = .4; RUN.hiSide = f.s; AU.fx('clap'); say(RUN.combo > 1 ? `擊掌 ×${RUN.combo} 連擊！` : '擊掌！體力 +5', 1); } }
    if (AU.crowd) AU.crowd.gain.setTargetAtTime(Math.min(.32, near * .012) * (RUN.v > .01 ? 1 : .6), AU.ctx.currentTime, .3); if (near > 10 && RUN.v > .02) AU.voice();
    for (const h of HUGS) { const dk = h.k - RUN.km; if (dk < -.3) h.done = false; if (!h.done && Math.abs(dk) < .02 && RUN.lat * h.s > .15) { h.done = true; RUN.hugs++; RUN.hugT = .9; RUN.en = Math.min(100, RUN.en + 12); AU.fx('hug'); burst(runner.position, 8, 'heart'); say('FREE HUG！體力 +12', 1.6); } else if (!h.done && dk > 0 && dk < .25 && !h.told) { h.told = 1; say(`前面有 FREE HUG，靠${h.s > 0 ? '右' : '左'}邊`, 1.8); } if (dk < -.3) h.told = 0; }
    for (const c of CAMS) { const dk = c.k - RUN.km; if (dk < -.3) c.done = false; if (!c.done && Math.abs(dk) < .012 && RUN.v > .01) { c.done = true; RUN.shots++; RUN.capNext = true; flash.classList.remove('on'); void flash.offsetWidth; flash.classList.add('on'); AU.fx('shutter'); say('攝影師幫你拍到了！', 1.4); } }
    for (const d of DRUMS) { const dk = Math.abs(d.k - RUN.km); if (dk < .3 && Math.floor(tAll * 4.15) !== RUN.drumB) { RUN.drumB = Math.floor(tAll * 4.15); if (AU.sfx) { AU.sfx.gain.value = .55 * Math.max(.15, 1 - dk / .3); AU.fx('drum'); AU.sfx.gain.value = .55; } } }
    enEl.style.width = `${RUN.en}%`; enEl.style.background = RUN.en > 50 ? '#34C759' : RUN.en > 20 ? '#FFCC00' : '#FF3B30';
    hud.water.textContent = [RUN.hi ? `擊掌 ${RUN.hi}` : '', RUN.hugs ? `抱抱 ${RUN.hugs}` : '', RUN.water ? `補水 ${RUN.water}` : '', RUN.shots ? `照片 ${RUN.shots}` : ''].filter(Boolean).join(' · ');
    // 遊戲時間、影子紀錄
    if (RUN.v > .005 || RUN.gt > 0) { if (!RUN.finished) { RUN.gt += dt; if (RUN.trace.length < RUN.gt * 4) RUN.trace.push(+RUN.km.toFixed(3)); } }
    if (RUN.prev && RUN.gt > 0) { const tr = RUN.prev.t, idx = Math.min(tr.length - 1, Math.floor(RUN.gt * 4)); const gk = tr[idx]; if (gk !== undefined) { const a2 = at(gk); const n2 = new THREE.Vector3(-a2.dir.z, 0, a2.dir.x); meGhost.position.set(a2.p.x - n2.x * .18, a2.p.y + .06, a2.p.z - n2.z * .18); meGhost.rotation.y = Math.atan2(a2.dir.x, a2.dir.z); meGhost.visible = true;
      const gu = meGhost.userData, gs = Math.sin(tAll * 8) * (idx < tr.length - 1 ? 1 : 0); gu.L1.rotation.x = gs * .9; gu.L2.rotation.x = -gs * .9; gu.A1.rotation.x = -gs; gu.A2.rotation.x = gs;
      const diff = (RUN.km - gk) * 1000; ghostEl.textContent = Math.abs(diff) < 5 ? '和上次的你並肩' : diff > 0 ? `領先上次 ${Math.round(diff)} 公尺` : `落後上次 ${Math.round(-diff)} 公尺`; } }
    else ghostEl.textContent = '';
    // 能量膠
    for (const q of GELS) { if (q.taken) continue; q.g.rotation.y += dt * 2; q.g.position.y = elev(q.k) + .3 + Math.sin(tAll * 3 + q.k) * .04; if (Math.abs(RUN.km - q.k) < .014 && Math.abs(RUN.lat - q.lat) < .13) { q.taken = true; q.g.visible = false; RUN.gels++; RUN.en = Math.min(100, RUN.en + 12); AU.fx('water'); burst(runner.position, 10, 'confetti'); say('撿到能量膠！體力 +12', 1.4); } }
    // 小遊戲
    for (const q of LETTERS) { if (q.got) continue; q.sp.position.y = elev(q.k) + .35 + Math.sin(tAll * 3) * .05; q.ring.rotation.z += dt * 2;
      if (Math.abs(RUN.km - q.k) < .015 && Math.abs(RUN.lat - q.lat) < .14) { q.got = true; q.sp.visible = false; q.ring.visible = false; RUN.letters++; AU.fx('hug'); burst(runner.position, 16, 'confetti');
        const got = LETTERS.filter(x => x.got).map(x => x.ch).join(''); say(RUN.letters === 4 ? '集滿 ZERO！體力全滿' : `撿到字母 ${q.ch}（${got}）`, 1.8); if (RUN.letters === 4) RUN.en = 100; }
      else if (!q.told && q.k - RUN.km > 0 && q.k - RUN.km < .3) { q.told = 1; say(`前面有字母 ${q.ch}，靠${q.lat > 0 ? '右' : '左'}邊撿`, 1.6); } }
    for (const q of OBST) { if (q.k < RUN.km - .3) q.hit = false; if (!q.hit && Math.abs(RUN.km - q.k) < .01 && Math.abs(RUN.lat - q.lat) < .09 && RUN.v > .03) { q.hit = true; RUN.trips++; RUN.tripT = .9; RUN.en = Math.max(0, RUN.en - 5); AU.fx('tired'); say(q.cone ? '撞到三角錐了！左右閃開' : '踩到水杯了！小心腳下', 1.3); } }
    { const cam = CAMS.find(c => !c.done && c.k - RUN.km > 0 && c.k - RUN.km < .1); RUN.poseCam = cam || null; poseBtn.hidden = !cam || RUN.posed === cam; }
    for (const c of CAMS) { if (c.done && c.k > RUN.km - .02 && c.k <= RUN.km && RUN.posed === c && !c.perf) { c.perf = 1; RUN.perfect++; say('完美照！+50 分', 1.4); } if (c.k < RUN.km - .3) c.perf = 0; }
    { const CH = C.MODE === 'full' ? [5, 15, 25, 35] : [5, 13]; const tgt = tgtPace();
      if (!RUN.chalOn) { const c0 = CH.find(k => RUN.km > k - .25 && RUN.km < k && !(RUN.chalDone || {})[k]); if (c0) { RUN.chalOn = { k: c0, goal: Math.max(150, tgt - 15), t0: null }; (RUN.chalDone = RUN.chalDone || {})[c0] = 1; coach(`衝刺挑戰：${c0}～${c0 + 1} 公里跑進 ${fmtPace(Math.max(150, tgt - 15))}`, 4); } }
      else { const ch = RUN.chalOn; if (ch.t0 === null && RUN.km >= ch.k) ch.t0 = RUN.realT; if (ch.t0 !== null) { const el = RUN.realT - ch.t0; chEl.textContent = `衝刺 ${Math.min(1, RUN.km - ch.k).toFixed(2)}/1 公里 · ${ft(el)}（目標 ${ft(ch.goal)}）`; chEl.hidden = false;
          if (RUN.km >= ch.k + 1) { const ok = el <= ch.goal; if (ok) { RUN.chal++; RUN.en = Math.min(100, RUN.en + 15); AU.fx('finish'); burst(runner.position, 24, 'confetti'); } say(ok ? `挑戰成功！${ft(el)}，+100 分` : `差一點！${ft(el)}，比目標慢 ${Math.round(el - ch.goal)} 秒`, 2.2); RUN.chalOn = null; chEl.hidden = true; } } } }
    scEl.textContent = `${scoreOf()} 分`;
    // 配速員：從你起跑的位置，用各自的配速跑
    { let best = null; PACERS.forEach(q => { if (RUN.gt <= 0) { q.r.visible = false; return; } q.km = Math.min(FULL, RUN.startKm + RUN.realT / q.pace); const d = q.km - RUN.km; q.r.visible = Math.abs(d) < 1.2;
        if (q.r.visible) { const a2 = at(q.km); const n2 = new THREE.Vector3(-a2.dir.z, 0, a2.dir.x); const lat = ((q.ph % 3) - 1) * .18; q.r.position.set(a2.p.x + n2.x * lat, a2.p.y + .06, a2.p.z + n2.z * lat); q.r.rotation.y = Math.atan2(a2.dir.x, a2.dir.z); const sw2 = Math.sin(tAll * 9 + q.ph) * (q.km < FULL ? 1 : 0); const gu = q.r.userData; gu.L1.rotation.x = sw2 * .9; gu.L2.rotation.x = -sw2 * .9; gu.A1.rotation.x = -sw2; gu.A2.rotation.set(0, 0, -2.6); gu.bal && (gu.bal.rotation.y = q.r.rotation.y * -1 + Math.sin(tAll + q.ph) * .3 - Math.PI / 2); }
        if (!best || Math.abs(d) < Math.abs(best.d)) best = { q, d }; });
      pacerEl.textContent = best && RUN.gt > 2 ? (Math.abs(best.d) < .02 ? `跟著 ${best.q.lab} 配速員` : best.d > 0 ? `${best.q.lab} 配速員在前面 ${Math.round(best.d * 1000)} 公尺` : `領先 ${best.q.lab} 配速員 ${Math.round(-best.d * 1000)} 公尺`) : ''; }
    for (const m of MATS) { if (!m.done && RUN.km >= m.k && RUN.km - m.k < .05 && RUN.km > RUN.startKm + .01) { m.done = true; AU.fx('beep'); } }
    if (Math.floor(RUN.realT) !== RUN.clockS) { RUN.clockS = Math.floor(RUN.realT); if (RUN.km > FULL - 1.5) drawClock(RUN.realT); }
    // 教練：每公里分段、補給時機、關門、撞牆、預估完賽
    { const tgt = tgtPace(); const km1 = Math.floor(RUN.km);
      if (km1 !== RUN.splitKm && RUN.km - km1 < .05) { if (RUN.lastSplitT !== null && km1 > 0) { const sp2 = RUN.realT - RUN.lastSplitT; RUN.splits.push([km1, sp2]); const d = Math.round(sp2 - tgt);
          let tip = `第 ${km1} 公里 ${fmtPace(sp2)}，${Math.abs(d) < 4 ? '剛好在目標上' : d < 0 ? `比目標快 ${-d} 秒` : `比目標慢 ${d} 秒`}`;
          if (d < -15 && km1 < FULL * .3) tip += '。前段太快了，留點力給後面'; coach(tip, 3.6); }
        RUN.splitKm = km1; RUN.lastSplitT = RUN.realT; }
      if (RUN.realT > RUN.nextGel) { RUN.nextGel += 40 * 60; coach(`已經跑了 ${Math.round(RUN.realT / 60)} 分鐘，該補一次能量膠或運動飲料`, 4.5); }
      if (!RUN.wallSaid && RUN.km > FULL * .71) { RUN.wallSaid = 1; coach('進入撞牆區：縮小步伐、維持步頻、穩住呼吸，一公里一公里跑', 5); }
      C.PINS.forEach((p, pi2) => { const m = /(\d\d):(\d\d)$/.exec(p[5] || ''); if (!m || RUN.cutSaid[pi2] || Math.abs(RUN.km - p[0]) > .04 || p[0] < RUN.startKm) return; RUN.cutSaid[pi2] = 1; const cut = (+m[1]) * 3600 + (+m[2]) * 60, now = RUN.startClock + RUN.realT, mg = Math.round((cut - now) / 60);
        coach(mg >= 0 ? `關門 ${m[1]}:${m[2]}，你約 ${clk(now)} 通過，還有 ${mg} 分鐘餘裕` : `已經超過關門時間 ${-mg} 分鐘，真實比賽會被請離賽道`, 4.8); });
      if (RUN.startKm < .01 && RUN.km > 2 && RUN.km - RUN.projAt > 5) { RUN.projAt = Math.floor(RUN.km / 5) * 5; const proj = RUN.realT / RUN.km * FULL; coach(`照目前的速度，預計 ${ft(proj)} 完賽（約 ${clk(C.CRS.start + proj)} 到終點）`, 4.5); } }
    if (coachT > 0) { coachT -= dt; if (coachT <= 0) coachEl.classList.remove('on'); }

    if (RUN.km >= FULL - .001 && !RUN.finished) { RUN.finished = true; RUN.hold = false; ui.classList.add('done'); say('完賽！辛苦了', 3); AU.fx('finish'); burst(runner.position, 70, 'confetti'); setTimeout(showFin, 1800); }
    if (climb && !RUN.climb) { RUN.climb = 1; say(C.MODE === 'full' ? '上環東高架，縮小步伐' : '上麥帥一橋，縮小步伐'); }
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.classList.remove('on'); }
  } else controls.update();
  const tg = controls.target; sun.position.copy(tg).addScaledVector(SUN_DIR, 70); sun.target.position.copy(tg);
  sunGlow.position.copy(camera.position).add(new THREE.Vector3(SUN_DIR.x, .16, SUN_DIR.z).normalize().multiplyScalar(420));
  const r = RUN.on ? 18 : THREE.MathUtils.clamp(camera.position.distanceTo(tg) * .55, 14, 60);
  if (sun.shadow.camera.right !== r) { Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r }); sun.shadow.camera.updateProjectionMatrix(); }
  renderer.render(scene, camera);
  if (RUN.capNext) { RUN.capNext = false; grabPhoto(); }
}

// ---------- 線上一起跑（room：同時打開這頁的人） ----------
const NET = { room: null, peers: [], ghosts: new Map(), last: 0, lastSent: '' };
const ghostPool = [];
const lb = document.createElement('div'); lb.className = 'c3lb'; lb.hidden = true; ui.appendChild(lb);
const onl = document.createElement('div'); onl.className = 'c3onl'; onl.hidden = true; ui.querySelector('.c3title').appendChild(onl);
const clampI = (v, n) => Number.isInteger(v) && v >= 0 && v < n ? v : 0;
function peerAv(p) { const a = Array.isArray(p.a) ? p.a : []; return { name: String(p.n || '').slice(0, 10), bib: String(p.b || '').slice(0, 6), shirt: clampI(a[0], 8), shorts: clampI(a[1], 5), shoes: clampI(a[2], 5), skin: clampI(a[3], 4), hairc: clampI(a[4], 4), hair: clampI(a[5], 4), hatT: clampI(a[7], 5), capc: clampI(a[8], 6), acc: clampI(a[9], 4), outfit: clampI(a[10], 5), crew: String(p.c || '').slice(0, 8), back: '' }; }
function getGhost(id) {
  let g = NET.ghosts.get(id); if (g) return g;
  const r = ghostPool.pop() || (() => { const m = makeRunner(); scene.add(m); return m; })();
  g = { r, k: null, lat: 0, ph: Math.random() * 6, key: '' }; NET.ghosts.set(id, g); return g;
}
function dropGhost(id) { const g = NET.ghosts.get(id); if (!g) return; g.r.visible = false; ghostPool.push(g.r); NET.ghosts.delete(id); }
function netPeers() {
  const others = NET.peers.filter(p => p.kind === 'viewer' && !p.isMe && p.presence && p.presence.v === 1 && p.presence.m === C.MODE);
  const seen = new Set();
  others.slice(0, 16).forEach(p => {
    seen.add(p.peer); const pr = p.presence; const g = getGhost(p.peer);
    const av = peerAv(pr); const key = JSON.stringify(av); if (key !== g.key) { applyAv(g.r, av); g.key = key; }
    g.target = Math.min(FULL, Math.max(0, +pr.k || 0)); g.tlat = THREE.MathUtils.clamp(+pr.l || 0, -.32, .32); g.run = !!pr.r; g.sp = Math.max(0, +pr.s || 0); if (g.k === null) g.k = g.target;
  });
  [...NET.ghosts.keys()].forEach(id => { if (!seen.has(id)) dropGhost(id); });
  drawBoard();
}
function drawBoard() {
  const all = NET.peers.filter(p => p.kind === 'viewer' && p.presence && p.presence.v === 1);
  const n = all.length;
  onl.hidden = !NET.room; onl.textContent = n > 1 ? `● 線上 ${n} 人` : '● 線上，只有你';
  const racers = all.filter(p => p.presence.m === C.MODE && p.presence.r).map(p => ({ me: p.isMe && p.sameTab, n: String(p.presence.n || '跑者').slice(0, 10), k: Math.min(FULL, Math.max(0, +p.presence.k || 0)) }));
  if (RUN.on && !racers.some(x => x.me)) racers.push({ me: true, n: AV.name || '你', k: RUN.km });
  racers.sort((a, b) => b.k - a.k);
  lb.hidden = !NET.room || racers.length < 1 || (!RUN.on && racers.length < 1);
  lb.replaceChildren();
  const h = document.createElement('b'); h.textContent = `即時排行 · ${C.MODE === 'full' ? '全馬' : '半馬'}`; lb.appendChild(h);
  racers.slice(0, 6).forEach((x, i) => { const row = document.createElement('div'); row.className = x.me ? 'me' : ''; const a = document.createElement('span'); a.textContent = `${i + 1}`; const b = document.createElement('span'); b.textContent = x.me ? `${x.n}（你）` : x.n; const c = document.createElement('span'); c.textContent = x.k >= FULL - .001 ? '完賽' : `${x.k.toFixed(1)}K`; row.append(a, b, c); lb.appendChild(row); });
  if (racers.length > 6) { const m = document.createElement('i'); m.textContent = `還有 ${racers.length - 6} 人在跑`; lb.appendChild(m); }
}
function netSend(now) {
  if (!NET.room || now - NET.last < 180) return; NET.last = now;
  const pr = { v: 1, m: C.MODE, n: AV.name, b: AV.bib, a: [AV.shirt, AV.shorts, AV.shoes, AV.skin, AV.hairc, AV.hair, 0, AV.hatT, AV.capc, AV.acc, AV.outfit], c: AV.crew, r: RUN.on ? 1 : 0, k: RUN.on ? +RUN.km.toFixed(3) : 0, l: RUN.on ? +RUN.lat.toFixed(2) : 0, s: RUN.on ? +RUN.v.toFixed(3) : 0 };
  const key = JSON.stringify(pr); if (key === NET.lastSent) return; NET.lastSent = key; NET.room.presence(pr).catch(() => {});
}
function netTick(dt) {
  NET.ghosts.forEach(g => {
    if (!g.run) { g.r.visible = false; return; }
    g.k += (g.target - g.k) * Math.min(1, dt * 3) + g.sp * dt * .6; if (g.k > g.target + .05) g.k = g.target + .05; g.lat += (g.tlat - g.lat) * Math.min(1, dt * 5);
    const { p, dir } = at(g.k); const n = new THREE.Vector3(-dir.z, 0, dir.x);
    g.r.position.set(p.x + n.x * g.lat, p.y + .06, p.z + n.z * g.lat); g.r.rotation.y = Math.atan2(dir.x, dir.z); g.r.visible = true;
    const u = g.r.userData, sp = Math.min(1, g.sp / .05); g.ph += (3.2 + Math.min(1, g.sp / .27) * 4.4) * dt * sp;
    const sw = Math.sin(g.ph * Math.PI) * sp; u.L1.rotation.x = sw * .9; u.L2.rotation.x = -sw * .9; u.A1.rotation.x = -sw; u.A2.rotation.x = sw; u.torso.rotation.x = .15 * sp;
    u.L1.userData.knee.rotation.x = Math.max(0, -Math.sin(g.ph * Math.PI - .6)) * 1.2 * sp; u.L2.userData.knee.rotation.x = Math.max(0, Math.sin(g.ph * Math.PI - .6)) * 1.2 * sp;
    u.tag.visible = !!u.tag.material.map;
    if (!RUN.on) g.r.scale.setScalar(Math.min(6, Math.max(1.25, camera.position.distanceTo(g.r.position) * .05))); else g.r.scale.setScalar(1.25);
  });
}
(async () => {
  try { if (!window.claude || !window.claude.use) return; const room = await window.claude.use('room'); if (!room) return;
    NET.room = room; drawBoard();
    room.onPeers(ch => { NET.peers = ch.peers; netPeers(); }, () => { NET.room = null; onl.hidden = true; lb.hidden = true; NET.ghosts.forEach((g, id) => dropGhost(id)); });
  } catch (e) {}
})();

loop();

window.COURSE3D = { shot: () => { if (RUN.on) RUN.capNext = true; }, jump: k => { if (RUN.on) RUN.km = Math.min(FULL - .002, k); },
  focus(i, keep) { markPin(i); if (RUN.on || keep) return; const { p } = at(C.PINS[i][0]); const d = camera.position.distanceTo(controls.target); flyTo(p, Math.min(Math.max(d, 18), 34), .9, VIEW); },
  setMe(km) { meKm = km; setDone(km); },
  run: startRun,
  refreshAv() { AV = loadAv(); applyAv(runner); drawBibHud(); },
  welcome(url) { try { const a = new Audio(url); a.volume = .9; return a.play().catch(() => {}); } catch (e) {} },
};
setDone(0);
document.dispatchEvent(new Event('course3d'));
