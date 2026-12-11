// 台北馬賽道立體小模型：可愛低多邊形台北，點位標籤，進去跑一下
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

const C = window.COURSE;
const U = 10; // 1 km = 10 單位
const RED = 0xE8452C;

// ---------- 座標 ----------
const P = ([la, lo]) => { const [x, y] = C.raw([la, lo]); return new THREE.Vector3(x * U, 0, -y * U); };
const RP = C.R.map(P);
const seg = [0];
for (let i = 1; i < RP.length; i++) seg.push(seg[i - 1] + RP[i].distanceTo(RP[i - 1]));
const LEN = seg[seg.length - 1];
const FULL = 42.195;
// 環東高架：大約 21.3K 爬上去，25.6K 下來
const elev = km => km < 21.2 ? 0 : km < 22.2 ? (km - 21.2) * 1.1 : km < 25.3 ? 1.1 : km < 26.1 ? (26.1 - km) / .8 * 1.1 : 0;
function at(km) {
  const d = THREE.MathUtils.clamp(km / FULL, 0, 1) * LEN;
  let i = 1; while (i < seg.length - 1 && seg[i] < d) i++;
  const t = (d - seg[i - 1]) / (seg[i] - seg[i - 1] || 1);
  const p = RP[i - 1].clone().lerp(RP[i], t); p.y = elev(km);
  const dir = RP[i].clone().sub(RP[i - 1]).setY(0).normalize();
  return { p, dir };
}
const SAMPLES = []; for (let k = 0; k <= FULL + 1e-6; k += .05) SAMPLES.push(k);
const RV = C.RIVER.map(P);
const RVS = []; for (let i = 1; i < RV.length; i++) { const n = Math.ceil(RV[i].distanceTo(RV[i - 1]) / .5); for (let j = 0; j < n; j++) RVS.push(RV[i - 1].clone().lerp(RV[i], j / n)); } RVS.push(RV[RV.length - 1]);
const ROUTE2 = SAMPLES.filter((_, i) => i % 3 === 0).map(k => at(k).p);

function minDist(x, z, arr) { let m = 1e9; for (const p of arr) { const d = (p.x - x) ** 2 + (p.z - z) ** 2; if (d < m) m = d; } return Math.sqrt(m); }

// ---------- 場景 ----------
const host = document.getElementById('mapScroll');
host.classList.add('is3d');
const box = document.createElement('div'); box.className = 'c3d'; host.prepend(box);
document.getElementById('mapSvg').hidden = true;
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
box.appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9FD6E4);
scene.fog = new THREE.Fog(0x9FD6E4, 140, 320);
const camera = new THREE.PerspectiveCamera(32, 1, .1, 800);
const controls = new OrbitControls(camera, renderer.domElement);
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_ROTATE };
controls.screenSpacePanning = false; controls.enableDamping = true; controls.dampingFactor = .09;
controls.minDistance = 6; controls.maxDistance = 190; controls.maxPolarAngle = 1.25; controls.minPolarAngle = .35;

scene.add(new THREE.HemisphereLight(0xffffff, 0xd8ccb2, 1.25));
const sun = new THREE.DirectionalLight(0xfff6e8, 1.9);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 1, far: 160 });
sun.shadow.bias = -.0006; sun.shadow.normalBias = .02;
scene.add(sun, sun.target);

const M = c => new THREE.MeshLambertMaterial({ color: c });
const mats = {};
const mat = c => mats[c] || (mats[c] = M(c));
const mesh = (g, c, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(g, mat(c)); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; return m; };

// 底座小島
let minX = 1e9, maxX = -1e9, minZ = 1e9, maxZ = -1e9;
for (const p of ROUTE2.concat(RVS)) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minZ = Math.min(minZ, p.z); maxZ = Math.max(maxZ, p.z); }
minX -= 7; maxX += 7; minZ -= 7; maxZ += 7;
{
  const s = new THREE.Shape(), r = 6;
  s.moveTo(minX + r, -maxZ); s.lineTo(maxX - r, -maxZ); s.quadraticCurveTo(maxX, -maxZ, maxX, -maxZ + r);
  s.lineTo(maxX, -minZ - r); s.quadraticCurveTo(maxX, -minZ, maxX - r, -minZ); s.lineTo(minX + r, -minZ);
  s.quadraticCurveTo(minX, -minZ, minX, -minZ - r); s.lineTo(minX, -maxZ + r); s.quadraticCurveTo(minX, -maxZ, minX + r, -maxZ);
  const g = new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: true, bevelThickness: .5, bevelSize: .6, bevelSegments: 3 });
  g.rotateX(-Math.PI / 2); g.translate(0, -2.9, 0);
  const land = new THREE.Mesh(g, [mat(0xF1E9D8), mat(0xDCCBA8)]); land.receiveShadow = true; scene.add(land);
  const sea = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), mat(0x8ECDDF)); sea.rotation.x = -Math.PI / 2; sea.position.y = -2.2; scene.add(sea);
}

// 帶狀（河、路）
function ribbon(pts, w, y, color, ys) {
  const pos = [], idx = [];
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const t = b.clone().sub(a).setY(0).normalize(); const n = new THREE.Vector3(-t.z, 0, t.x).multiplyScalar(w / 2);
    const yy = y + (ys ? ys[i] : 0);
    pos.push(pts[i].x + n.x, yy, pts[i].z + n.z, pts[i].x - n.x, yy, pts[i].z - n.z);
    if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide })); m.receiveShadow = true; return m;
}
scene.add(ribbon(RVS, 5.2, .012, 0xC9E3AE)); // 河濱公園
scene.add(ribbon(RVS, 2.6, .03, 0x6EC3E3)); // 基隆河
const RS = SAMPLES.map(k => at(k).p), RY = SAMPLES.map(k => elev(k));
scene.add(ribbon(RS, 1.05, .05, 0xFFFFFF, RY));
const routeLine = ribbon(RS, .5, .065, 0xF29A85, RY); scene.add(routeLine);
let doneLine = null;
function setDone(km) {
  if (doneLine) { scene.remove(doneLine); doneLine.geometry.dispose(); }
  const n = Math.max(2, Math.round(km / .05) + 1);
  const pts = RS.slice(0, n), ys = RY.slice(0, n);
  doneLine = ribbon(pts, .52, .075, RED, ys); scene.add(doneLine);
}
// 高架橋墩
for (let k = 21.4; k < 26; k += .35) { const { p } = at(k); if (p.y > .15) scene.add(mesh(new THREE.BoxGeometry(.22, p.y, .22), 0xD8D2C6, p.x, p.y / 2, p.z)); }
{ // 高架橋面
  const ks = SAMPLES.filter(k => k > 21.15 && k < 26.15);
  const g = ribbon(ks.map(k => at(k).p), .95, -.06, 0xBDB5A7, ks.map(k => elev(k))); scene.add(g);
}

// ---------- 地標 ----------
const LMK = [];
const L = (la, lo) => P([la, lo]);
function addLM(group, la, lo, rad) { const p = L(la, lo); group.position.copy(p); scene.add(group); LMK.push([p, rad]); return group; }
{ // 台北101
  const g = new THREE.Group(); let y = 0;
  g.add(mesh(new THREE.BoxGeometry(1.5, .9, 1.5), 0xBFD8DC, 0, .45, 0)); y = .9;
  for (let i = 0; i < 8; i++) { const w = 1.15 - i * .015; const m = mesh(new THREE.CylinderGeometry(w * .62, w * .5, .95, 4), i % 2 ? 0xA9CBD2 : 0xB9D6DB, 0, y + .47, 0); m.rotation.y = Math.PI / 4; g.add(m); y += .95; }
  g.add(mesh(new THREE.BoxGeometry(.5, .6, .5), 0xA9CBD2, 0, y + .3, 0)); g.add(mesh(new THREE.CylinderGeometry(.04, .08, 1.4, 6), 0xffffff, 0, y + 1.3, 0));
  addLM(g, 25.0336, 121.5648, 1.6);
}
{ // 市政府
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3.2, 1.1, 1.6), 0xF4EFE6, 0, .55, 0)); g.add(mesh(new THREE.BoxGeometry(1, .5, 1.7), 0xE6DED0, 0, 1.3, 0));
  addLM(g, 25.0381, 121.5622, 2);
}
{ // 中正紀念堂
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3.2, .08, 3.2), 0xF7F3EB, 0, .04, 0, false));
  g.add(mesh(new THREE.BoxGeometry(1.3, .5, 1.3), 0xFFFFFF, 0, .33, 0)); g.add(mesh(new THREE.BoxGeometry(1, .8, 1), 0xFFFFFF, 0, .9, 0));
  const r1 = mesh(new THREE.ConeGeometry(.95, .55, 8), 0x2F6DB5, 0, 1.55, 0); g.add(r1); const r2 = mesh(new THREE.ConeGeometry(.62, .5, 8), 0x2F6DB5, 0, 2.0, 0); g.add(r2);
  g.add(mesh(new THREE.SphereGeometry(.07, 8, 6), 0xE8B84A, 0, 2.3, 0));
  addLM(g, 25.0346, 121.5216, 2);
}
{ // 總統府
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(3, .9, 1.2), 0xC9674C, 0, .45, 0)); g.add(mesh(new THREE.BoxGeometry(3.05, .08, 1.25), 0xF1E7DA, 0, .62, 0));
  g.add(mesh(new THREE.BoxGeometry(.55, 2.2, .55), 0xC9674C, 0, 1.1, .1)); g.add(mesh(new THREE.ConeGeometry(.42, .5, 4), 0xF1E7DA, 0, 2.45, .1));
  addLM(g, 25.0401, 121.5117, 2);
}
{ // 圓山大飯店
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.6, 1, 1), 0xC63B32, 0, .5, 0));
  const roof = mesh(new THREE.CylinderGeometry(.01, 1, .6, 4, 1), 0xE6A93A, 0, 1.3, 0); roof.scale.set(1.9, 1, .75); roof.rotation.y = Math.PI / 4; g.add(roof);
  g.add(mesh(new THREE.BoxGeometry(2.8, .1, 1.2), 0x3E8D5C, 0, 1.02, 0));
  addLM(g, 25.0794, 121.5262, 2);
}
let wheel;
{ // 美麗華
  const g = new THREE.Group(); g.add(mesh(new THREE.BoxGeometry(2.4, .9, 1.6), 0xF4EFE6, 0, .45, 0));
  wheel = new THREE.Group(); wheel.position.set(.4, 2.3, 0);
  wheel.add(mesh(new THREE.TorusGeometry(1.25, .07, 6, 28), RED));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const s = mesh(new THREE.BoxGeometry(.03, 1.25, .03), 0xffffff, Math.cos(a) * .62, Math.sin(a) * .62, 0); s.rotation.z = a - Math.PI / 2; wheel.add(s); const cab = mesh(new THREE.BoxGeometry(.18, .16, .18), [0xF7D046, 0x6EC3E3, 0xffffff][i % 3], Math.cos(a) * 1.28, Math.sin(a) * 1.28, 0); wheel.add(cab); }
  g.add(wheel); g.add(mesh(new THREE.BoxGeometry(.08, 1.4, .08), 0xffffff, .4, 1.4, .1));
  addLM(g, 25.0836, 121.5577, 2);
}
{ // 臺北田徑場
  const g = new THREE.Group();
  const ring = new THREE.Shape(); ring.absellipse(0, 0, 2.3, 1.5, 0, Math.PI * 2); const hole = new THREE.Path(); hole.absellipse(0, 0, 1.8, 1.05, 0, Math.PI * 2); ring.holes.push(hole);
  const tg = new THREE.ExtrudeGeometry(ring, { depth: .06, bevelEnabled: false }); tg.rotateX(-Math.PI / 2);
  const track = new THREE.Mesh(tg, mat(0xD9553C)); track.receiveShadow = true; g.add(track);
  const f = new THREE.Mesh(new THREE.CircleGeometry(1, 32), mat(0x86C96A)); f.scale.set(1.8, 1.05, 1); f.rotation.x = -Math.PI / 2; f.position.y = .05; g.add(f);
  const st = mesh(new THREE.BoxGeometry(3.6, .7, .5), 0xEDE6D8, 0, .35, -1.85); g.add(st); g.add(mesh(new THREE.BoxGeometry(3.6, .08, .7), 0xffffff, 0, .9, -1.85));
  addLM(g, 25.0489, 121.5517, 2.4);
}
{ // 小巨蛋
  const g = new THREE.Group(); const d = mesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0xF7F4EE); d.scale.set(1.3, .7, 1.1); g.add(d);
  addLM(g, 25.0517, 121.5497, 1.6);
}

// ---------- 城市方塊與樹 ----------
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const blocks = [], trees = [];
const nearLM = (x, z) => LMK.some(([p, r]) => Math.hypot(p.x - x, p.z - z) < r + .4);
for (let x = minX + 2.5; x < maxX - 2.5; x += 1.25) for (let z = minZ + 2.5; z < maxZ - 2.5; z += 1.25) {
  const jx = x + (rnd() - .5) * .5, jz = z + (rnd() - .5) * .5;
  const dr = minDist(jx, jz, ROUTE2), dv = minDist(jx, jz, RVS);
  if (dv < 2.9) { if (dv > 1.5 && rnd() < .35) trees.push([jx, jz, .8 + rnd() * .5]); continue; }
  if (dr < 1.25 || nearLM(jx, jz)) { if (dr > .9 && rnd() < .25) trees.push([jx, jz, .9]); continue; }
  if (rnd() < .22) { trees.push([jx, jz, .9 + rnd() * .5]); continue; }
  const far = Math.min(1, (dr - 1.25) / 6);
  if (rnd() < .3 + far * .25) blocks.push([jx, jz, .45 + rnd() * .35, .45 + rnd() * .35, .3 + rnd() ** 2.2 * (.6 + far * 1.3)]);
}
// 林蔭大道
for (const [a, b] of [[.6, 5.2], [10.6, 14.4], [15.2, 17.6]]) for (let k = a; k < b; k += .18) { const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const s of [-1, 1]) trees.push([p.x + n.x * .82 * s, p.z + n.z * .82 * s, 1]); }
{
  const pal = [0xFFFFFF, 0xF6EFE2, 0xEFE3CF, 0xE3EDF1, 0xF4DED3, 0xFBF3D9, 0xE9E4F1];
  const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial(), blocks.length);
  const rm = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, .5, 0), new THREE.MeshLambertMaterial(), blocks.length);
  const o = new THREE.Object3D(), c = new THREE.Color();
  blocks.forEach(([x, z, w, d, h], i) => {
    o.position.set(x, 0, z); o.rotation.y = 0; o.scale.set(w, h, d); o.updateMatrix(); bm.setMatrixAt(i, o.matrix); bm.setColorAt(i, c.setHex(pal[i % pal.length]));
    o.position.set(x, h, z); o.scale.set(w * .7, .07, d * .7); o.updateMatrix(); rm.setMatrixAt(i, o.matrix); rm.setColorAt(i, c.setHex(i % 4 ? 0xE2DACB : [0xE8452C, 0x6EC3E3, 0xF2C14E][i % 3]));
  });
  bm.castShadow = bm.receiveShadow = true; rm.receiveShadow = true; scene.add(bm, rm);
  const tg = new THREE.IcosahedronGeometry(.34, 0).translate(0, .62, 0), kg = new THREE.CylinderGeometry(.05, .06, .36, 5).translate(0, .18, 0);
  const tm = new THREE.InstancedMesh(tg, new THREE.MeshLambertMaterial({ flatShading: true }), trees.length);
  const km_ = new THREE.InstancedMesh(kg, mat(0x9C7A55), trees.length);
  const tp = [0x8CC77A, 0x9FD18A, 0x7DBB6E, 0xA9D68F];
  trees.forEach(([x, z, s], i) => { o.position.set(x, 0, z); o.rotation.y = rnd() * 3; o.scale.setScalar(s); o.updateMatrix(); tm.setMatrixAt(i, o.matrix); km_.setMatrixAt(i, o.matrix); tm.setColorAt(i, c.setHex(tp[i % 4])); });
  tm.castShadow = true; km_.castShadow = true; scene.add(tm, km_);
}

// ---------- 小人 ----------
const SHIRTS = [0xE8452C, 0x2F6DB5, 0xF2C14E, 0xFFFFFF, 0x3E8D5C, 0xF08FA8, 0x222222, 0x6EC3E3];
function people(n) {
  const body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(.075, .13, 3, 8).translate(0, .17, 0), new THREE.MeshLambertMaterial(), n);
  const head = new THREE.InstancedMesh(new THREE.SphereGeometry(.075, 10, 8).translate(0, .37, 0), mat(0x5A3A26), n);
  body.castShadow = head.castShadow = true; scene.add(body, head); return { body, head };
}
// 路上的跑者
const CROWD = 170, crowd = people(CROWD), cr = [];
for (let i = 0; i < CROWD; i++) { cr.push({ km: rnd() * FULL, v: .006 + rnd() * .006, lat: (rnd() - .5) * .5, ph: rnd() * 6 }); crowd.body.setColorAt(i, new THREE.Color(SHIRTS[i % SHIRTS.length])); }
// 路邊加油的人
const FANS = [];
for (let k = .3; k < FULL; k += .32) { if (k > 21 && k < 26.3) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); for (const s of [-1, 1]) if (rnd() < .75) for (let j = 0; j < 2; j++) FANS.push({ x: p.x + n.x * (.62 + j * .14) * s, z: p.z + n.z * (.62 + j * .14) * s + (rnd() - .5) * .1, ph: rnd() * 6, face: Math.atan2(-n.x * s, -n.z * s) }); }
const fans = people(FANS.length); FANS.forEach((f, i) => fans.body.setColorAt(i, new THREE.Color(SHIRTS[(i * 3) % SHIRTS.length])));
// 補給站（示意）
const SUP = [];
for (let k = 2.5; k < FULL; k += 2.5) { if (k > 21 && k < 26.3) continue; const { p, dir } = at(k); const n = new THREE.Vector3(-dir.z, 0, dir.x); const s = Math.round(k / 2.5) % 2 ? 1 : -1;
  const t = mesh(new THREE.BoxGeometry(.9, .22, .28), 0x2F6DB5, p.x + n.x * .66 * s, .11, p.z + n.z * .66 * s); t.rotation.y = Math.atan2(dir.x, dir.z); scene.add(t);
  const tt = mesh(new THREE.BoxGeometry(.92, .03, .3), 0xffffff, 0, .125, 0); t.add(tt); for (let j = -3; j <= 3; j++) t.add(mesh(new THREE.CylinderGeometry(.03, .025, .07, 6), 0xffffff, j * .12, .17, 0, false));
  SUP.push(k); }

// ---------- 標籤 ----------
function pill(no, name, on) {
  const cv = document.createElement('canvas'), s = 3, h = 44 * s; const cx = cv.getContext('2d');
  const font = `700 ${18 * s}px -apple-system,"PingFang TC","Noto Sans TC",sans-serif`, nf = `800 ${16 * s}px ui-monospace,Menlo,monospace`;
  cx.font = font; const tw = cx.measureText(name).width; cx.font = nf; const nw = cx.measureText(no).width;
  const w = Math.ceil(nw + tw + 44 * s); cv.width = w + 8 * s; cv.height = h + 10 * s;
  cx.shadowColor = 'rgba(0,0,0,.18)'; cx.shadowBlur = 6 * s; cx.shadowOffsetY = 2 * s;
  cx.fillStyle = on ? '#E8452C' : '#fff'; cx.beginPath(); cx.roundRect(4 * s, 3 * s, w, h, h / 2); cx.fill(); cx.shadowColor = 'transparent';
  cx.textBaseline = 'middle'; cx.font = nf; cx.fillStyle = on ? '#fff' : '#E8452C'; cx.fillText(no, 20 * s, 3 * s + h / 2 + s);
  cx.font = font; cx.fillStyle = on ? '#fff' : '#1c1a17'; cx.fillText(name, 20 * s + nw + 10 * s, 3 * s + h / 2 + s);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return { tex, ratio: cv.width / cv.height };
}
const sticks = [];
const pins = C.PINS.map((p, i) => {
  const no = String(i + 1).padStart(2, '0');
  const a = pill(no, p[1], false), b = pill(no, p[1], true);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: a.tex, depthTest: false, transparent: true, sizeAttenuation: false }));
  sp.center.set(.5, 0); sp.renderOrder = 10; sp.userData = { i, a, b };
  const { p: q } = at(p[0]); sp.position.set(q.x, q.y + 1.15, q.z);
  const stick = mesh(new THREE.CylinderGeometry(.025, .025, 1.1, 5), 0xffffff, q.x, q.y + .55, q.z, false); scene.add(stick); sticks.push(stick);
  scene.add(sp); return sp;
});
function pinScale() { const h = box.clientHeight || 600; const k = 34 / h * 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)); pins.forEach(s => { const r = (s.userData.on ? s.userData.b : s.userData.a).ratio; s.scale.set(k * r, k, 1); }); }
let selPin = -1;
function markPin(i) { pins.forEach(s => { s.userData.on = s.userData.i === i; s.material.map = s.userData.on ? s.userData.b.tex : s.userData.a.tex; s.material.needsUpdate = true; s.renderOrder = s.userData.on ? 12 : 10; }); selPin = i; pinScale(); }

// 「你在這」標記
const me = new THREE.Group();
{ const c = mesh(new THREE.ConeGeometry(.22, .45, 12), RED, 0, .55, 0); c.rotation.x = Math.PI; me.add(c); me.add(mesh(new THREE.SphereGeometry(.2, 14, 10), RED, 0, .85, 0)); me.add(mesh(new THREE.SphereGeometry(.09, 10, 8), 0xffffff, 0, .87, .14, false)); }
scene.add(me); let meKm = 0;

// ---------- 鏡頭 ----------
let fly = null;
function flyTo(target, dist, dur = .9, dirv) { const off = (dirv || camera.position.clone().sub(controls.target)).clone().normalize().multiplyScalar(dist); fly = { t: 0, dur, p0: camera.position.clone(), t0: controls.target.clone(), p1: target.clone().add(off), t1: target.clone() }; }
{ const s = at(0).p; controls.target.copy(s); camera.position.copy(s).add(new THREE.Vector3(-14, 26, 30)); }
function overview() { const c = new THREE.Vector3((minX + maxX) / 2, 0, (minZ + maxZ) / 2 - 4); const asp = camera.aspect || 1.4; flyTo(c, Math.max(120, 175 / Math.min(asp, 1.6)), 1.1, new THREE.Vector3(-.3, 1, .9)); }

// ---------- 點選 ----------
const ray = new THREE.Raycaster(), mv = new THREE.Vector2(); let down = null;
renderer.domElement.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener('pointerup', e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6 || RUN.on) return;
  const r = renderer.domElement.getBoundingClientRect(); mv.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
  ray.setFromCamera(mv, camera); const hit = ray.intersectObjects(pins)[0]; if (hit) C.pick(hit.object.userData.i);
});

// ---------- 介面 ----------
const ui = document.createElement('div'); ui.className = 'c3ui';
ui.innerHTML = `<div class="c3tools"><button type="button" data-a="all">↗ 全景</button><button type="button" data-a="here">◎ 起點</button></div>
<div class="c3hint">拖曳移動 · 雙指或滾輪縮放 · 點標籤看說明</div>
<div class="c3run" hidden>
 <div class="c3hud"><span class="c3km">0.0<small>K</small></span><span class="c3next"></span><span class="c3msg"></span></div>
 <button type="button" class="c3x" data-a="exit">← 回到地圖</button>
 <div class="c3pad"><button type="button" data-a="l" aria-label="往左">←</button><button type="button" class="c3go" data-a="go">按住跑</button><button type="button" data-a="r" aria-label="往右">→</button></div>
 <div class="c3keys">桌機：按住空白鍵或 ↑ 跑，← → 換位置</div>
</div>`;
box.appendChild(ui);
ui.addEventListener('click', e => { const a = e.target.closest('button')?.dataset.a; if (a === 'all') overview(); if (a === 'here') { const s = at(0).p; flyTo(s, 30); } if (a === 'exit') stopRun(); });

// ---------- 進去跑一下 ----------
const RUN = { on: false, km: 0, v: 0, lat: 0, latT: 0, hold: false, ph: 0, last: -1, finished: false };
function makeRunner() {
  const g = new THREE.Group();
  const shirt = mesh(new THREE.CapsuleGeometry(.08, .12, 4, 10), RED, 0, .34, 0); g.add(shirt);
  const bib = mesh(new THREE.PlaneGeometry(.1, .07), 0xffffff, 0, .36, .081, false); g.add(bib);
  g.add(mesh(new THREE.SphereGeometry(.085, 14, 10), 0xF2C9A5, 0, .53, 0));
  const hair = mesh(new THREE.SphereGeometry(.09, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), 0x2a1c14, 0, .545, -.01); g.add(hair);
  g.add(mesh(new THREE.BoxGeometry(.19, .025, .05), 0xffffff, 0, .59, .0));
  const leg = () => { const p = new THREE.Group(); p.position.y = .24; const l = mesh(new THREE.BoxGeometry(.055, .2, .06), 0x222222, 0, -.1, 0); p.add(l); p.add(mesh(new THREE.BoxGeometry(.07, .04, .11), 0xffffff, 0, -.2, .02)); return p; };
  const arm = () => { const p = new THREE.Group(); p.position.y = .41; p.add(mesh(new THREE.BoxGeometry(.04, .15, .04), 0xF2C9A5, 0, -.07, 0)); return p; };
  const L1 = leg(), L2 = leg(), A1 = arm(), A2 = arm(); L1.position.x = -.045; L2.position.x = .045; A1.position.x = -.11; A2.position.x = .11; g.add(L1, L2, A1, A2);
  g.userData = { L1, L2, A1, A2 }; g.scale.setScalar(1.25); return g;
}
const runner = makeRunner(); runner.visible = false; scene.add(runner);
const runUI = ui.querySelector('.c3run'), kmEl = ui.querySelector('.c3km'), nextEl = ui.querySelector('.c3next'), msgEl = ui.querySelector('.c3msg');
let msgT = 0; const say = (t, s = 2.2) => { msgEl.textContent = t; msgEl.classList.add('on'); msgT = s; };
function startRun(i) {
  RUN.on = true; RUN.km = C.PINS[i][0] >= FULL ? FULL - .6 : C.PINS[i][0]; RUN.v = 0; RUN.lat = RUN.latT = 0; RUN.finished = false; RUN.last = i;
  runner.visible = true; me.visible = false; pins.forEach(p => p.visible = false); sticks.forEach(p => p.visible = false); controls.enabled = false; runUI.hidden = false; ui.classList.add('running');
  box.classList.add('running'); host.scrollIntoView({ block: 'center', behavior: 'smooth' });
  say(`從 ${C.PINS[i][1]} 出發`); box.focus?.();
}
function stopRun() { RUN.on = false; runner.visible = false; me.visible = true; pins.forEach(p => p.visible = true); sticks.forEach(p => p.visible = true); controls.enabled = true; runUI.hidden = true; ui.classList.remove('running'); box.classList.remove('running'); const { p } = at(RUN.km); flyTo(p, 26, .9, new THREE.Vector3(-.5, 1, 1.1)); }
const hold = v => { RUN.hold = v; ui.querySelector('.c3go').classList.toggle('on', v); };
const go = ui.querySelector('.c3go');
go.addEventListener('pointerdown', e => { e.preventDefault(); hold(true); go.setPointerCapture(e.pointerId); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(t => go.addEventListener(t, () => hold(false)));
ui.querySelector('[data-a=l]').addEventListener('pointerdown', () => RUN.latT = Math.max(-.22, RUN.latT - .22));
ui.querySelector('[data-a=r]').addEventListener('pointerdown', () => RUN.latT = Math.min(.22, RUN.latT + .22));
addEventListener('keydown', e => { if (!RUN.on) return; if (e.code === 'Space' || e.code === 'ArrowUp') { e.preventDefault(); hold(true); } if (e.code === 'ArrowLeft') { e.preventDefault(); RUN.latT = Math.max(-.22, RUN.latT - .22); } if (e.code === 'ArrowRight') { e.preventDefault(); RUN.latT = Math.min(.22, RUN.latT + .22); } if (e.code === 'Escape') stopRun(); });
addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp') hold(false); });

// ---------- 迴圈 ----------
const o = new THREE.Object3D(); const clock = new THREE.Clock();
function place(inst, i, x, y, z, ry, sy = 1) { o.position.set(x, y, z); o.rotation.set(0, ry, 0); o.scale.set(1, sy, 1); o.updateMatrix(); inst.body.setMatrixAt(i, o.matrix); inst.head.setMatrixAt(i, o.matrix); }
function resize() { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); pinScale(); }
new ResizeObserver(resize).observe(box); resize();
let tAll = 0;
function loop() {
  requestAnimationFrame(loop);
  if (!box.offsetParent) return;
  const dt = Math.min(clock.getDelta(), .05); tAll += dt;
  // 跑者群
  cr.forEach((r, i) => { r.km = (r.km + r.v * dt * 8) % FULL; const { p, dir } = at(r.km); const n = new THREE.Vector3(-dir.z, 0, dir.x); place(crowd, i, p.x + n.x * r.lat, p.y + .05 + Math.abs(Math.sin(tAll * 9 + r.ph)) * .03, p.z + n.z * r.lat, Math.atan2(dir.x, dir.z)); });
  crowd.body.instanceMatrix.needsUpdate = crowd.head.instanceMatrix.needsUpdate = true;
  FANS.forEach((f, i) => place(fans, i, f.x, Math.max(0, Math.sin(tAll * 5 + f.ph)) * .08, f.z, f.face, 1));
  fans.body.instanceMatrix.needsUpdate = fans.head.instanceMatrix.needsUpdate = true;
  wheel.rotation.z += dt * .15;
  me.position.copy(at(meKm).p); me.position.y += Math.sin(tAll * 3) * .08 + .05; me.rotation.y += dt;
  if (fly) { fly.t += dt / fly.dur; const e = 1 - Math.pow(1 - Math.min(1, fly.t), 3); camera.position.lerpVectors(fly.p0, fly.p1, e); controls.target.lerpVectors(fly.t0, fly.t1, e); if (fly.t >= 1) fly = null; }
  if (RUN.on) {
    const vmax = .16; RUN.v += ((RUN.hold && !RUN.finished ? vmax : 0) - RUN.v) * Math.min(1, dt * (RUN.hold ? 1.6 : 3));
    RUN.km = Math.min(FULL, RUN.km + RUN.v * dt); RUN.lat += (RUN.latT - RUN.lat) * Math.min(1, dt * 8);
    const { p, dir } = at(RUN.km); const n = new THREE.Vector3(-dir.z, 0, dir.x);
    runner.position.set(p.x + n.x * RUN.lat, p.y + .06, p.z + n.z * RUN.lat);
    const yaw = Math.atan2(dir.x, dir.z); runner.rotation.y += Math.atan2(Math.sin(yaw - runner.rotation.y), Math.cos(yaw - runner.rotation.y)) * Math.min(1, dt * 8);
    RUN.ph += RUN.v * dt * 260; const sw = Math.sin(RUN.ph) * Math.min(1, RUN.v / .05) * .9; const u = runner.userData;
    u.L1.rotation.x = sw; u.L2.rotation.x = -sw; u.A1.rotation.x = -sw * .9; u.A2.rotation.x = sw * .9; runner.position.y += Math.abs(Math.sin(RUN.ph)) * .03 * Math.min(1, RUN.v / .05);
    const want = runner.position.clone().addScaledVector(dir, -2.6).add(new THREE.Vector3(0, 1.75, 0));
    camera.position.lerp(want, Math.min(1, dt * 3.2)); const look = runner.position.clone().addScaledVector(dir, 2.2).add(new THREE.Vector3(0, .2, 0));
    controls.target.lerp(look, Math.min(1, dt * 4)); camera.lookAt(controls.target);
    kmEl.innerHTML = `${RUN.km.toFixed(2)}<small>K</small>`;
    const ni = C.PINS.findIndex(q => q[0] > RUN.km + .01);
    nextEl.textContent = ni >= 0 ? `下一站 ${C.PINS[ni][1]} · 還有 ${(C.PINS[ni][0] - RUN.km).toFixed(1)} K` : '';
    const pi = C.PINS.findIndex(q => Math.abs(q[0] - RUN.km) < .05); if (pi >= 0 && pi !== RUN.last) { RUN.last = pi; say(`${C.PINS[pi][1]}　${C.PINS[pi][2]}`); C.pick(pi, true); }
    const si = SUP.find(k => Math.abs(k - RUN.km) < .03); if (si && RUN.sup !== si) { RUN.sup = si; say('補給站：記得拿水'); }
    if (RUN.km >= FULL - .001 && !RUN.finished) { RUN.finished = true; say('完賽！辛苦了', 6); }
    if (RUN.km > 21.25 && RUN.km < 21.4 && !RUN.climb) { RUN.climb = 1; say('上環東高架，縮小步伐'); }
    if (msgT > 0) { msgT -= dt; if (msgT <= 0) msgEl.classList.remove('on'); }
  } else controls.update();
  const tg = controls.target; sun.position.set(tg.x - 22, 46, tg.z + 18); sun.target.position.copy(tg);
  renderer.render(scene, camera);
}
loop();

window.COURSE3D = {
  focus(i, keep) { markPin(i); if (RUN.on || keep) return; const { p } = at(C.PINS[i][0]); const d = camera.position.distanceTo(controls.target); flyTo(p, Math.min(Math.max(d, 18), 34), .9, new THREE.Vector3(-.5, 1.05, 1.1)); },
  setMe(km) { meKm = km; setDone(km); },
  run: startRun,
};
setDone(0);
document.dispatchEvent(new Event('course3d'));
