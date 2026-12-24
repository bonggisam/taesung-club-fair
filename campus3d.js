// 태성고 3D 전경 — 운동장에서 바라본 캠퍼스. 층을 누르면 위층이 들려 그 층의 교실이 보인다.
// map_template.html의 일반 스크립트가 만든 전역(state, BUILDINGS, CLUBS, CAT, units, short, hasTime, shade, openSheet, goFloor, toast, D, CORR)을 사용한다.
import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { CSS2DRenderer, CSS2DObject } from "three/addons/renderers/CSS2DRenderer.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

const host = document.getElementById("three");
const FH3 = 1.3, LIFT = 6.5, PX = 72;
const WALL = "#f1e4c6", WALL_SIDE = "#e3d2ad", SLAB = "#b9a27a";
// 운동장 가운데(0,0)를 기준으로 한 건물 위치. 건물 정면이 운동장을 바라보도록 자동 회전
const LAYOUT = {
  // 항공사진 기준: 본관(태성관)은 운동장 뒤쪽 긴 변, 신관(정의관)은 왼쪽 짧은 변에서 ㄱ자(사이를 띄움)
  "태성관": { pos: [9.3, -15.6], face: [9.3, 100], stretch: 1.5, fh: 1.6, tower: true, pillSide: 1, pillOff: 2.6, wall: "#f1f0ea", roof: "#6fae8c", wing: "#a8705a" },
  "정의관": { pos: [-14.8, -3.6], basement: 2.4, face: [100, -3.6], stretch: 1.5, turbine: true, wall: "#b0775e", roof: "#8f9d93" },
  "키움관": { pos: [-27.5, -4], hallH: 2.5, face: [0, -4], stretch: 1.25, back: true, wall: "#f3f1ec", roof: "#c3c8cd" },   // 신관 바로 뒤, 신관과 같은 높은 지면
  "중학교": { pos: [5.5, -32.5], extraTop: 3, face: [5.5, 0], stretch: 4.06, back: true, wall: "#ece9e2", roof: "#9fb4a6" },   // 본관 뒤편
};
const HOME_WIDE = { pos: new THREE.Vector3(10, 30, 52), tgt: new THREE.Vector3(-1, -.6, -5.5) };
const HOME_NARROW = { pos: new THREE.Vector3(4, 21, 38), tgt: new THREE.Vector3(-5, 0, -7) };   // 휴대폰 세로: 건물 쪽으로 더 다가감
const home = () => (host.clientWidth && host.clientWidth < 600 ? HOME_NARROW : HOME_WIDE);
const HOME = HOME_WIDE;

/* ---------- 장면 ---------- */
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
host.appendChild(renderer.domElement);
const labels = new CSS2DRenderer();
labels.domElement.className = "b3-labels";
host.appendChild(labels.domElement);

const tm = new THREE.Matrix4(), tq = new THREE.Quaternion(), ts = new THREE.Vector3(), tp = new THREE.Vector3();
const scene = new THREE.Scene();
// 하늘: 위는 맑은 하늘색, 지평선 쪽은 따뜻한 연둣빛
scene.background = (() => { const c = document.createElement("canvas"); c.width = 2; c.height = 256; const g = c.getContext("2d");
  const gr = g.createLinearGradient(0, 0, 0, 256); gr.addColorStop(0, "#8fbde3"); gr.addColorStop(.5, "#cfe3ee"); gr.addColorStop(1, "#edf1de");
  g.fillStyle = gr; g.fillRect(0, 0, 2, 256); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
scene.fog = new THREE.Fog("#e2ebe0", 110, 270);
const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 500);
camera.position.copy(HOME.pos);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(HOME.tgt);
controls.enableDamping = true; controls.dampingFactor = .09;
controls.maxPolarAngle = 1.3; controls.minPolarAngle = .2;   // 땅 밑이나 바로 위에서 내려다보는 각도로는 안 넘어감
controls.minDistance = 6;
controls.maxDistance = 110;
controls.screenSpacePanning = false;
controls.rotateSpeed = .55; controls.zoomSpeed = .8; controls.panSpeed = .9;   // 천천히, 부드럽게
controls.zoomToCursor = true;   // 휠을 굴리면 마우스가 가리키는 곳으로 다가감

scene.add(new THREE.HemisphereLight("#f4f8ff", "#a7b886", 1.35));
const sun = new THREE.DirectionalLight("#fff1d6", 2.2);
sun.position.set(-30, 45, 25);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 1, far: 140 });
sun.shadow.bias = -0.0006;
scene.add(sun);

const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });
function plane(w, h, mat, x, y, z) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); m.receiveShadow = true; scene.add(m); return m;
}
function box(w, h, d, mat, x, y, z, parent = scene, shadow = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z);
  m.castShadow = shadow; m.receiveShadow = true; parent.add(m); return m;
}
function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = Math.round(w * PX); c.height = Math.round(h * PX);
  const g = c.getContext("2d"); draw(g, c);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- 언덕 위 학교 지형 ---------- */
// 학교는 언덕 위 평지(높이 0)에 있고, 오른쪽 아래 교문에서 은행나무 길을 따라 올라온다
const PLAT = { x0: -40, x1: 37, z0: -50, z1: 19.5 };
const ROAD = [[26.5, 2.4, -12], [26.5, 2.4, -7.6], [26.5, 0, -1.4], [26.5, 0, 18], [27.6, -1.4, 22], [29, -3.3, 26.5], [30, -4.4, 30], [30.8, -6.6, 34.5], [31.4, -8, 38.4]];   // x, 높이, z (교문은 오른쪽 앞, 짧은 오르막)
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const outsideDist = (x, z) => Math.hypot(Math.max(PLAT.x0 - x, 0, x - PLAT.x1), Math.max(PLAT.z0 - z, 0, z - PLAT.z1));
// 후문 쪽 길: 백옥대로1043번길이 강당·중학교 쪽 옆을 따라 동네에서 올라옴 (네이버 지도 참고)
// 후문 길: 바깥 큰길(백옥대로)에서 올라와 후문 앞을 지나, 강당 뒤쪽을 돌아 산으로 올라감
// 후문은 강당과 신관 사이 길 남쪽 끝에서 이 길로 나감
const REAR = [[-30.2, -8, 38.6], [-30.4, -5, 30], [-31.2, -1.6, 22], [-32.2, 0, 16], [-32.6, 1.7, 12.2], [-32.6, 2.4, 8.6], [-32.6, 2.4, 6], [-32.6, 2.4, -6], [-32.6, 2.5, -14], [-35, 2.8, -21], [-38, 3.4, -26.5], [-47, 4.4, -31], [-58, 5.6, -35], [-70, 6.8, -40]];
const ROADS = [ROAD, REAR];
function roadInfo(x, z) {
  let best = { d: 1e9, y: 0 };
  for (const RD of ROADS) for (let i = 0; i < RD.length - 1; i++) {
    const [ax, ay, az] = RD[i], [bx, by, bz] = RD[i + 1], vx = bx - ax, vz = bz - az, L2 = vx * vx + vz * vz;
    const t = Math.max(0, Math.min(1, ((x - ax) * vx + (z - az) * vz) / L2)), d = Math.hypot(x - ax - vx * t, z - az - vz * t);
    if (d < best.d) best = { d, y: ay + (by - ay) * t };
  }
  return best;
}
function heightAt(x, z) {
  const d = outsideDist(x, z);
  let h = -8 * ss(0, 18, d) + (d > 22 ? (Math.sin(x * .071) * Math.cos(z * .063) * 2.4 + Math.sin(x * .023 + z * .031) * 3) * ss(22, 45, d) * (1 - ss(14, 28, z)) : 0);   // 앞쪽 동네는 평지
  { const zEdge = 10.9 - 2.6 * ss(-18, -17, x);   // 신관 옆 계단 자리는 신관 끝(8.3)에서, 강당 쪽은 10.9에서 끊김
    const west = (1 - ss(-12.95, -12.6, x)) * (1 - ss(zEdge, zEdge + .4, z)), north = 1 - ss(-6.7, -6.3, z);   // 신관 쪽 + 본관 쪽(운동장 북쪽)
    h += 2.4 * Math.max(west, north); }   // 신관·본관·강당·기숙사·중학교가 같은 높은 지면
  const r = roadInfo(x, z); if (r.d < 7) { const w = 1 - ss(2, 7, r.d); h = h * (1 - w) + r.y * w; }
  return h;
}
const GROUND = { geo: null };
const SNOWY = [], snowy = (m, k = .6) => { SNOWY.push([m, m.color.clone(), k]); return m; };   // 눈 오는 날 하얗게 덮이는 지붕·길
/* ---------- 식물 모양: 나무·덤불·향나무 (밑동이 y=0, 아래는 어둡고 위는 밝게) ---------- */
const FLORA = (() => {
  const paint = (g, lo, hi, y0, y1) => { const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const k = lo + (hi - lo) * Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))); c.push(k, k, k); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; };
  const bare = g => { const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); return n; };
  const merge = a => mergeGeometries(a.map(bare));
  // 울퉁불퉁한 잎 뭉치 (공을 살짝 일그러뜨림)
  const puff = (x, y, z, rad, sy = .86, det = 2, cap = false) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { let a = p.getX(i), b = p.getY(i), c = p.getZ(i); const k = 1 + .07 * Math.sin(a * 5 + x * 9) * Math.sin(b * 6 + y * 5) + .05 * Math.sin(c * 8 + z * 7); if (cap) { b = Math.max(b, .30 + .10 * Math.sin(a * 6 + c * 5 + x * 4)); } const q = cap ? 1.035 : 1; p.setXYZ(i, x + a * k * rad * q, y + b * k * rad * sy * q, z + c * k * rad * q); }
    g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3(p.getX(i) - x, (p.getY(i) - y) / sy, p.getZ(i) - z).normalize(); n.setXYZ(i, v.x, v.y, v.z); } return g; };
  const PUFFS = [[0, 2.25, 0, 1.05], [.68, 1.95, .25, .74], [-.62, 1.9, .34, .76], [.1, 1.86, -.70, .76], [-.12, 2.95, .05, .72], [.42, 2.62, .5, .56]];
  const round = paint(merge(PUFFS.map(a => puff(...a, .86, 1))), .66, 1.1, 1.2, 3.4), roundSnow = merge(PUFFS.map(a => puff(...a, .86, 1, true)));
  // 침엽수: 처진 가지 층
  const tier = (y, rad, h, cap) => { const g = new THREE.ConeGeometry(rad, h, 14, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), yy = p.getY(i), d = Math.hypot(x, z) / rad, a = Math.atan2(z, x), w = 1 + .15 * Math.sin(a * 7 + y * 3) * d; let Y = yy - .16 * d * d * (1 + Math.sin(a * 7 + y * 3)) ; if (cap) { p.setXYZ(i, x * w * .72, Y * .72 + h * .175, z * w * .72); } else p.setXYZ(i, x * w, Y, z * w); }
    g.translate(0, y, 0); g.computeVertexNormals(); return g; };
  const T = [[1.35, 1.35, 1.5], [2.15, 1.08, 1.4], [2.9, .8, 1.25], [3.6, .5, 1.1]];
  const cone = merge(T.map(([y, a, h]) => paint(tier(y, a, h), .62, 1.12, y - h * .55, y + h * .4))), coneSnow = merge(T.map(([y, a, h]) => { const g = tier(y, a, h, true); g.scale(1.04, 1, 1.04); g.translate(0, .035, 0); return g; }));
  // 겨울 나뭇가지: 줄기에서 세 번 갈라짐
  const limbs = [], tips = [], drift = [], up = new THREE.Vector3(0, 1, 0);
  const limb = (o, d, len, w, dep, sd) => { const e = o.clone().addScaledVector(d, len), g = new THREE.CylinderGeometry(w * .62, w, len, 5, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); g.translate((o.x + e.x) / 2, (o.y + e.y) / 2, (o.z + e.z) / 2); limbs.push(g);
    if (dep < 3) { const c = new THREE.CylinderGeometry(w * .5, w * .8, len * .92, 5, 1); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d)); c.translate((o.x + e.x) / 2, (o.y + e.y) / 2 + w * .75, (o.z + e.z) / 2); drift.push(c); }
    if (dep === 0) { tips.push([e, len]); return; }
    const n = dep === 3 ? 4 : 3; for (let i = 0; i < n; i++) { const a = i / n * 6.283 + sd * 2.1, sp = .66 + .26 * Math.sin(sd * 5 + i * 2), v = new THREE.Vector3(Math.cos(a) * sp, .75, Math.sin(a) * sp).addScaledVector(d, .55).normalize(); limb(e, v, len * (.70 + .08 * Math.sin(i * 3 + sd)), w * .6, dep - 1, sd + i + 1); } };
  limb(new THREE.Vector3(0, .85, 0), new THREE.Vector3(.03, 1, .02).normalize(), .6, .12, 3, .4);
  const twig = paint(merge(limbs), .85, 1.1, .8, 3), twigSnow = merge(drift.concat(tips.map(([e, l], i) => { const g = new THREE.IcosahedronGeometry(1, 0); g.scale(.085 + .025 * Math.sin(i * 7), .05, .08 + .025 * Math.cos(i * 5)); g.translate(e.x, e.y + .02, e.z); return g; })));
  const bush = paint(merge([puff(0, .02, 0, .36, .8, 1), puff(.26, -.03, .1, .25, .8, 1), puff(-.22, -.04, .14, .27, .8, 1)]), .7, 1.1, -.2, .3);
  const bushSnow = merge([puff(0, .02, 0, .36, .8, 1, true), puff(.26, -.03, .1, .25, .8, 1, true), puff(-.22, -.04, .14, .27, .8, 1, true)]);
  const JP = [[.22, .7, .05, .55], [-.32, 1.1, -.12, .52], [.2, 1.5, .14, .5], [-.16, 1.9, -.02, .44], [.1, 2.3, -.08, .36], [-.04, 2.65, .02, .26]];
  const juni = paint(merge(JP.map(([x, y, z, q]) => { const g = puff(0, 0, 0, q, .62, 1); g.scale(1.3, 1, 1.15); g.translate(x, y, z); return g; })), .62, 1.14, .4, 2.8), juniSnow = merge(JP.map(([x, y, z, q]) => { const g = puff(0, 0, 0, q, .62, 1, true); g.scale(1.3, 1, 1.15); g.translate(x, y, z); return g; }));
  return { round, roundSnow, cone, coneSnow, twig, twigSnow, bush, bushSnow, juni, juniSnow, paint, merge };
})();
const LEAF = (c = "#ffffff") => lam(c, { vertexColors: true }), SNOW_MAT = lam("#fbfdff", { emissive: "#5b6670", emissiveIntensity: .35 });
const grass = (() => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  g.fillStyle = "#ffffff"; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1300; i++) { const v = 222 + rnd() * 33 | 0; g.fillStyle = `rgba(${v},${v},${v},.22)`; g.beginPath(); g.arc(rnd() * 256, rnd() * 256, 3 + rnd() * 13, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(34, 34); t.colorSpace = THREE.SRGBColorSpace; return t; })();
{
  const geo = new THREE.PlaneGeometry(340, 340, 170, 170); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = [], cLawn = new THREE.Color("#c4dd98"), cSlope = new THREE.Color("#97b86c"), cFar = new THREE.Color("#a9c27f"), tmpC = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), y = heightAt(x, z); pos.setY(i, y);
    const d = outsideDist(x, z);
    tmpC.copy(cLawn).lerp(cSlope, ss(0, 10, d)).lerp(cFar, ss(25, 70, d)); col.push(tmpC.r, tmpC.g, tmpC.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); geo.computeVertexNormals();
  const ground = new THREE.Mesh(geo, lam("#fff", { map: grass, vertexColors: true })); ground.receiveShadow = true; scene.add(ground); GROUND.geo = geo;
}
const PAVE = snowy(lam("#ebe3cf"), .5), CURB = snowy(lam("#d6c9ab"), .5);
// 교문에서 올라오는 오르막길
const roadCurve = new THREE.CatmullRomCurve3(ROAD.map(([x, y, z]) => new THREE.Vector3(x, y, z)).reverse(), false, "centripetal");
{
  const N = 160, W = 1.8, v = [], idx = [];
  for (let i = 0; i <= N; i++) {
    const p = roadCurve.getPointAt(i / N), tg = roadCurve.getTangentAt(i / N), nx = -tg.z, nz = tg.x, nl = Math.hypot(nx, nz);
    [-1, 1].forEach(s => { const x = p.x + nx / nl * W * s, z = p.z + nz / nl * W * s; v.push(x, Math.max(p.y, heightAt(x, z)) + .05, z); });
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
  const road = new THREE.Mesh(g, snowy(lam("#ddd3bd", { side: THREE.DoubleSide }), .5)); road.receiveShadow = true; scene.add(road);
}
function roadRibbon(pts, W, mat) {
  const cv = new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z)), false, "centripetal"), N = 120, v = [], idx = [];
  for (let i = 0; i <= N; i++) { const p = cv.getPointAt(i / N), tg = cv.getTangentAt(i / N), nl = Math.hypot(tg.z, tg.x);
    [-1, 1].forEach(sg => { const x = p.x - tg.z / nl * W * sg, z = p.z + tg.x / nl * W * sg; v.push(x, Math.max(p.y, heightAt(x, z)) + .06, z); });
    if (i < N) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; scene.add(m); return cv;
}
roadRibbon(REAR, 1.5, snowy(lam("#bdb6a4", { side: THREE.DoubleSide }), .45));       // 후문 밖 길 (강당 뒤 → 산)
plane(10.6, 2.4, PAVE, -27.3, 2.43, 9.6);   // 강당·신관 사이 길 → 후문 → 후문 길
{ // 후문: 기둥 두 개 + 작은 간판 (바깥쪽 길을 향함)
  const gx = -27.2, gz = 9.6, gy = heightAt(gx, gz), gate = new THREE.Group(); gate.position.set(gx, gy, gz); gate.rotation.y = -Math.PI / 2; scene.add(gate);   // 바깥(강당 뒤 길)을 향함
  const pm = lam("#9aa0a6"); [-1.9, 1.9].forEach(x => { box(.42, 2.4, .42, pm, x, 1.2, 0, gate); box(.56, .14, .56, lam("#7d8389"), x, 2.47, 0, gate); });
  const st = canvasTex(3.2, .7, (g, c) => { g.fillStyle = "#2f6fd6"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = `700 ${PX * .42}px "IBM Plex Sans KR"`; g.textAlign = "center"; g.fillText("태성고 후문", c.width / 2, c.height * .72); });
  const sm = lam("#2459b3"), tm2 = lam("#fff", { map: st });
  const sg = new THREE.Mesh(new THREE.BoxGeometry(3.4, .7, .2), [sm, sm, sm, sm, tm2, tm2]); sg.position.set(0, 2.1, 0); gate.add(sg);
  for (let k = -1; k <= 1; k += 2) { const bar = box(1.7, .9, .05, lam("#4f5a52", { transparent: true, opacity: .5 }), k * .95, .45, 0, gate, false); }
}
plane(31, 4.4, CURB, 8.5, 2.408, -10.4); plane(30.2, 3.8, PAVE, 8.5, 2.412, -10.4);     // 본관 앞길 (높은 지면)
plane(3, 23.3, PAVE, -22.3, 2.42, -1.25);   // 정의관 뒤 주차장과 강당 사이 길
plane(3.8, 14.6, PAVE, -10.7, .02, 1);   // 정의관 앞 산책로 (운동장 높이)
                                                // 신관과 강당 사이 길 (높은 지면)
plane(2.6, 21, PAVE, 26.5, 2.412, -19.5);                                                 // 길 따라 중학교로

/* ---------- 운동장 (인조잔디 축구장 + 모래 마당 + 농구장·풋살장) — 항공사진 기준 ---------- */
const FX = 5.5, FZ = 3.3;   // 축구장 중심 (서쪽 끝은 신관 바로 앞)
plane(40.5, 23.5, lam("#dcc497"), 3.75, .015, 6.2);                           // 모래 마당 (앞쪽이 넓음)
const fieldTex = canvasTex(28, 15, (g, c) => {
  const cw = c.width, ch = c.height, m = PX * .5;
  for (let i = 0; i < 14; i++) { g.fillStyle = i % 2 ? "#3fae4a" : "#36a142"; g.fillRect(i * cw / 14, 0, cw / 14 + 1, ch); }
  // 잔디에 길게 새긴 학교 이름 (잔디 깎은 무늬처럼 연하게)
  { const word = "TAESUNG", span = cw * .74, step = span / (word.length - 1), x0 = (cw - span) / 2;
    g.font = `900 ${ch * .34}px "IBM Plex Sans KR", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillStyle = "rgba(255,255,255,.32)"; [...word].forEach((ch2, i) => g.fillText(ch2, x0 + i * step, ch * .52)); }
  g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(m, m, cw - 2 * m, ch - 2 * m);
  g.beginPath(); g.moveTo(cw / 2, m); g.lineTo(cw / 2, ch - m); g.stroke();
  g.beginPath(); g.arc(cw / 2, ch / 2, ch * .16, 0, 7); g.stroke();
  [m, cw - m].forEach((x, s) => { const pw = cw * .15, gw = cw * .055; g.strokeRect(s ? x - pw : x, ch * .22, pw, ch * .56); g.strokeRect(s ? x - gw : x, ch * .36, gw, ch * .28);
    g.beginPath(); g.arc(s ? x - pw : x + pw, ch / 2, ch * .1, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); });
});
plane(28, 15, lam("#fff", { map: fieldTex }), FX, .025, FZ);
[-1, 1].forEach(s => { const gm = lam("#ffffff"); box(.08, .9, .08, gm, FX + s * 13.6, .45, FZ - 1.2); box(.08, .9, .08, gm, FX + s * 13.6, .45, FZ + 1.2); box(.08, .08, 2.5, gm, FX + s * 13.6, .9, FZ); });
// 펜스 (운동장 앞쪽 긴 변)
function fence(x0, z0, x1, z1, h = 1.1, y0 = 0) {
  const L = Math.hypot(x1 - x0, z1 - z0), ang = -Math.atan2(z1 - z0, x1 - x0), n = Math.max(2, Math.round(L / 1.6));
  const net = new THREE.Mesh(new THREE.PlaneGeometry(L, h), new THREE.MeshLambertMaterial({ color: "#3f6b4f", transparent: true, opacity: .38, side: THREE.DoubleSide, depthWrite: false }));
  net.position.set((x0 + x1) / 2, y0 + h / 2, (z0 + z1) / 2); net.rotation.y = ang; scene.add(net);
  for (let i = 0; i <= n; i++) { const t = i / n; box(.07, h + .05, .07, lam("#2f4a3a"), x0 + (x1 - x0) * t, y0 + (h + .05) / 2, z0 + (z1 - z0) * t, scene, false); }
  box(L, .05, .05, lam("#2f4a3a"), (x0 + x1) / 2, y0 + h, (z0 + z1) / 2, scene, false).rotation.y = ang;
}
fence(-8.8, FZ - 7.7, -8.8, 8.3);   // 신관 쪽 (신관 옆 계단 끝은 비움)
fence(-8.8, FZ + 7.6, 19.8, FZ + 7.6, 2.2);   // 족구장 쪽 끝은 운동장 끝에 맞춰 조금 줄임   // 농구장·족구장 쪽 — 본관 길이만큼 길고 높은 공막이 펜스
function courtTex(base, label, kind) {
  return canvasTex(9, 5, (g, c) => {
    g.fillStyle = base; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#fff"; g.lineWidth = 5; g.strokeRect(14, 14, c.width - 28, c.height - 28);
    g.beginPath(); g.moveTo(c.width / 2, 14); g.lineTo(c.width / 2, c.height - 14); g.stroke();
    g.beginPath(); g.arc(c.width / 2, c.height / 2, c.height * .15, 0, 7); g.stroke();
    if (kind === "basket") [14, c.width - 14].forEach((x, s) => { g.beginPath(); g.arc(x, c.height / 2, c.height * .36, s ? Math.PI / 2 : -Math.PI / 2, s ? Math.PI * 1.5 : Math.PI / 2); g.stroke(); });
    g.font = `700 ${PX * .5}px "IBM Plex Sans KR"`; g.fillStyle = "rgba(255,255,255,.9)"; g.textAlign = "center"; g.fillText(label, c.width / 2, c.height * .3);
  });
}
const COURT = { basket: [0, 14.6], foot: [12.5, 14.6] };
const court = plane(9, 5, lam("#fff"), COURT.basket[0], .03, COURT.basket[1]);   // 농구장 (모래 위 라인) — 지능기계제어 자작차 시승
court.userData = { code: "C29", bf: "운동장|1" };
plane(9, 5, lam("#fff", { map: courtTex("#cdb07c", "족구장", "foot") }), COURT.foot[0], .03, COURT.foot[1]);
[-1, 1].forEach(s => { const x = COURT.basket[0] + s * 4.7, z = COURT.basket[1]; box(.1, 1.8, .1, lam("#2f6fd6"), x, .9, z); box(.08, .6, .9, lam("#ffffff"), x - s * .1, 1.7, z); });

/* ---------- 본관 앞 계단식 스탠드 · 나무 줄 · 가운데 단상 · 신조탑 ---------- */
const STONE = lam("#c8c0ae"), STEP = lam("#8f6f62"), STAIR = [lam("#d9d1c0"), lam("#cfc6b3")], RAIL = lam("#7d8389"), NT = 6, TD = .36;
// 관람석 스탠드: 본관 지면(2.4)에서 운동장(0)으로 내려오는 계단식 비탈
[[-7, FX - 1.7], [FX + 1.7, 19.8]].forEach(([a, b]) => { for (let k = 0; k < NT; k++) { const top = 2.4 * (k + 1) / NT; box(b - a, top, TD, STEP, (a + b) / 2, top / 2, -4.55 - k * TD); } });
// 스탠드 가운데 단상
box(3.4, 2.4, 2.16, lam("#e9e6de"), FX, 1.2, -5.63);
// 단상 흰 차양 지붕 (항공사진: 하얀 막 지붕이 단상을 덮음)
{ const cv = box(4.2, .1, 2.9, lam("#f7f7f4"), FX, 3.75, -5.55); cv.rotation.x = -.12; box(4.3, .14, .12, lam("#dfe2e4"), FX, 3.58, -4.1); }
[-1.9, 1.9].forEach(dx => { box(.1, 1.35, .1, lam("#cfd3d6"), FX + dx, 3.07, -4.2); box(.1, 1.6, .1, lam("#cfd3d6"), FX + dx, 3.2, -6.9); });
// 계단 ②: 운동장에서 신관·기숙사 사이 쪽으로 올라가는 계단 (스탠드 서쪽 끝)
for (let k = 0; k < NT; k++) { const top = 2.4 * (k + 1) / NT; box(2.2, top, TD, STAIR[k % 2], -8.1, top / 2, -4.55 - k * TD); }
{ const r = box(.1, .1, 2.4, RAIL, -6.95, 1.9, -5.45, scene, false); r.rotation.x = -Math.atan2(2.4, 2.1); }
plane(2.2, 10.9, PAVE, -8.1, 2.42, -12.45); plane(4.6, 1.6, PAVE, -11.5, 2.42, -17.2);   // 계단 위 → 신관과 기숙사 사이
// 계단 ③: 본관 동쪽 끝 (모래 마당 쪽으로)
for (let k = 0; k < 9; k++) { const top = 2.4 * (k + .5) / 9; box(2.4, top, .48, STAIR[k % 2], 21, top / 2, -2.4 - k * .48); }
{ const r = box(.12, .12, 4.8, RAIL, 22.25, 1.6, -4.3, scene, false); r.rotation.x = -Math.atan2(2.4, 4.3); }
box(2.7, 2.45, .5, STONE, 23.6, 1.22, -6.55);                                        // 본관 쪽 옹벽 (계단 ③ 동쪽)
// 스탠드 위 나무 줄 · 신조탑 (본관 앞, 높은 지면)
// 교목 향나무: 구불구불한 줄기에 납작한 잎 뭉치가 비틀리며 위로 쌓인 모양
const JUNI = [], JUNI_SNOW = [];
function juniper(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.rotation.y = rnd() * 6; g.scale.setScalar(s); scene.add(g);
  const bark = lam("#6d4f36"), mat = LEAF("#46784f"); JUNI.push(mat);
  [[.1, .15, 1.1, 0, .5, 0, .2], [.07, .1, 1, -.12, 1.35, .04, -.3], [.05, .07, .8, .05, 2.1, 0, .25]].forEach(([r1, r2, h, dx, y, dz, rz]) => {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, h, 6), bark); t.position.set(dx, y, dz); t.rotation.z = rz; t.castShadow = true; g.add(t); });
const leaf = new THREE.Mesh(FLORA.juni, mat), sn = new THREE.Mesh(FLORA.juniSnow, SNOW_MAT); leaf.castShadow = true; g.add(leaf, sn); JUNI_SNOW.push(sn);
}
for (let i = 0; i < 9; i++) { const x = FX - 10 + i * 2.5; if (Math.abs(x - FX) < 1.8) continue; juniper(x, -7.4, 1.05 + (i % 3) * .08); }
// 학교 상징탑(신조탑): 받침 + 흰 돌 비석(교훈 '정의 · 사랑 · 근로') + 돌 횃불
function textPlane(w, h, draw, parent = scene) {
  const S = 220, c = document.createElement("canvas"); c.width = Math.round(w * S); c.height = Math.round(h * S);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const run = () => { draw(c.getContext("2d"), c.width, c.height, '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif'); tex.needsUpdate = true; };
  run(); document.fonts?.ready.then(run);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: tex, transparent: true, emissive: 0x222222 })); parent.add(m); return m;
}
// 졸업앨범 항공사진 기준: 단상 바로 뒤(약간 동쪽), 본관 현관 앞. 낮은 받침 + 넓은 흰 돌 비석 + 짧은 기둥 + 돌로 깎은 횃불
const TOWER_Z = -9.7, TX = FX + 1;
const STN = lam("#ebe7de"), STN2 = lam("#d5d0c4"), STN_F = lam("#f1ede4", { flatShading: true });
box(2.7, .22, 1.6, STN2, TX, 2.51, TOWER_Z);                 // 아래 받침
box(2.2, .14, 1.12, STN, TX, 2.69, TOWER_Z);                 // 둘째 받침
box(1.7, 1.45, .5, STN, TX, 3.485, TOWER_Z);                 // 비석 (교훈 새김)
box(1.8, .1, .58, STN2, TX, 4.26, TOWER_Z);                  // 비석 머릿돌
box(.34, .62, .34, STN, TX, 4.62, TOWER_Z);                  // 짧은 기둥
box(.44, .08, .44, STN2, TX, 4.97, TOWER_Z);
// 꼭대기 횃불 (돌 조각): 아래가 좁은 잔 + 테두리 + 둥글게 말려 올라가는 불꽃
const TORCH = new THREE.Group(); TORCH.position.set(TX, 5.01, TOWER_Z); scene.add(TORCH);
{ const cup = new THREE.Mesh(new THREE.CylinderGeometry(.3, .13, .42, 10), STN_F); cup.position.y = .21; cup.castShadow = true; TORCH.add(cup);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(.29, .045, 6, 16), STN_F); rim.rotation.x = Math.PI / 2; rim.position.y = .42; TORCH.add(rim);
  const band = new THREE.Mesh(new THREE.TorusGeometry(.18, .03, 6, 14), STN_F); band.rotation.x = Math.PI / 2; band.position.y = .12; TORCH.add(band);
  const F = new THREE.Group(); F.position.y = .42; F.rotation.y = .5; TORCH.add(F);
  // 불꽃 단면을 돌려 만든 물방울 모양(아래 둥글고 위가 뾰족) — 가운데 큰 불꽃 + 양옆 작은 불꽃
  const FL = new THREE.LatheGeometry([[0, 0], [.2, .03], [.27, .13], [.26, .25], [.2, .38], [.12, .5], [.05, .6], [0, .66]].map(([x, y]) => new THREE.Vector2(x, y)), 9);
  const flame = (k, x, y, z, rz, rx = 0) => { const m = new THREE.Mesh(FL, STN_F); m.scale.setScalar(k); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.castShadow = true; F.add(m); };
  flame(1, 0, -.02, 0, -.08);
  flame(.55, .17, .02, .05, -.42); flame(.55, -.17, .02, -.05, .42); flame(.5, 0, .02, .16, 0, .42); }
{ const pl = textPlane(1.5, 1.2, (g, W, H, F) => {   // 비석 앞면에 새긴 글씨
    g.clearRect(0, 0, W, H); g.textAlign = "center"; g.textBaseline = "middle";
    g.strokeStyle = "rgba(120,112,98,.55)"; g.lineWidth = H * .012; g.strokeRect(W * .04, H * .05, W * .92, H * .9);
    g.fillStyle = "#5b564c"; g.font = `700 ${Math.round(H * .13)}px ${F}`; g.fillText("교  훈", W / 2, H * .3);
    g.fillStyle = "#3d3a34"; g.font = `800 ${Math.round(H * .19)}px ${F}`; g.fillText("정의 · 사랑 · 근로", W / 2, H * .62); });
  pl.position.set(TX, 3.46, TOWER_Z + .255); }
// 태성 3C 안내판: 상징탑 옆에 따로 세운 판 — 세 개의 C(입체)와 정의롭게 창조 · 사랑으로 연결 · 성실하게 도전
{
  const C3 = [["Create", "정의롭게 창조하자", "#2b60ab"], ["Connect", "사랑으로 연결하자", "#e0566b"], ["Challenge", "성실하게 도전하자", "#f0a52e"]];
  const SX = TX + 2.4, PZ = TOWER_Z, BW = 1.5, BH = 1.72, BY = 3.95;
  [-1, 1].forEach(sd => box(.08, BY + BH / 2 - 2.4, .08, lam("#7d8389"), SX + sd * (BW / 2 - .1), 2.4 + (BY + BH / 2 - 2.4) / 2, PZ - .06));
  box(BW + .08, BH + .08, .06, lam("#3b4a63"), SX, BY, PZ - .02);
  const board = textPlane(BW, BH, (g, W, H, F) => {
    g.fillStyle = "#fbfaf6"; g.fillRect(0, 0, W, H); g.textBaseline = "middle";
    C3.forEach(([en, ko, col], i) => { const y = H * (i + .5) / 3;
      g.fillStyle = col; g.font = `800 ${Math.round(H * .1)}px ${F}`; g.textAlign = "left"; g.fillText(en, W * .36, y - H * .045);
      g.fillStyle = "#3a3a3a"; g.font = `600 ${Math.round(H * .062)}px ${F}`; g.fillText(ko, W * .36, y + H * .06); }); });
  board.position.set(SX, BY, PZ + .02);
  C3.forEach(([, , col], i) => {
    const c = new THREE.Mesh(new THREE.TorusGeometry(.18, .055, 10, 28, Math.PI * 1.5), lam(col));
    c.rotation.z = Math.PI * .25; c.position.set(SX - BW / 2 + .3, BY + BH / 2 - BH * (i + .5) / 3, PZ + .09); c.castShadow = true; scene.add(c);
  });
}

/* ---------- 신관·강당 높은 지면: 옹벽 + 신관과 강당 사이에서 운동장으로 내려오는 계단 ---------- */
box(3.4, 2.45, .5, STONE, -10.9, 1.22, -6.45);   // 정의관 앞은 지층 벽면이 곧 옹벽                                    // 신관 앞 옹벽 (운동장과 거의 붙음, 신관 끝까지)
box(4.65, 2.45, .5, STONE, -14.93, 1.22, 8.3);                                        // 신관 남쪽 끝 옹벽 (계단 옆벽)
box(.5, 2.45, 2.6, STONE, -17.25, 1.22, 9.6);                                       // 계단 위쪽 끝벽
box(14.1, 2.45, .5, STONE, -24.25, 1.22, 11.05);                                   // 강당 쪽 남쪽 옹벽 (서쪽 끝은 후문 길이 올라오는 자리)
// 계단: 신관 건물 뒤쪽(강당 쪽)에서 시작해 신관 건물이 끝나는 곳(운동장 쪽)까지, 신관 옆면을 따라 내려감
for (let k = 0; k < 9; k++) { const top = 2.4 * (1 - (k + .5) / 9); box(.58, top, 2.5, lam(k % 2 ? "#d9d1c0" : "#cfc6b3"), -16.73 + k * .57, top / 2, 9.65); }
{ const r = box(5.7, .12, .12, lam("#7d8389"), -14.4, 1.75, 10.85, scene, false); r.rotation.z = -Math.atan2(2.4, 5.1); }
// 정의관 앞 산책로(운동장 높이): 벤치 테이블, 운동장 쪽은 신관 쪽 펜스
for (let i = 0; i < 4; i++) { const z = -4 + i * 3.6, y = .02;
  box(1.5, .07, .8, lam("#a7774c"), -10.7, y + .62, z); box(.08, .6, .08, lam("#6b5a48"), -10.7, y + .31, z);
  [-1, 1].forEach(s2 => { box(1.5, .06, .3, lam("#b5854f"), -10.7 + s2 * .72, y + .38, z); box(.06, .36, .06, lam("#6b5a48"), -10.7 + s2 * .72, y + .19, z); }); }
plane(4.4, 2.6, PAVE, -9.9, .018, 9.65);                                           // 계단 아래 → 운동장

/* ---------- 작은 부속 건물 (항공사진): 스탠드 동쪽 끝 빨간 지붕 건물, 주차장 옆 파란 지붕 창고·컨테이너 ---------- */
function gableHut(x, z, w, h, d, wallC, roofC, rot = 0) {
  const y = heightAt(x, z), g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  box(w, h, d, lam(wallC), 0, h / 2, 0, g);
  [-1, 1].forEach(sd => { const r = box(w + .3, .1, d / 2 / Math.cos(.42) + .2, snowy(lam(roofC), .55), 0, h + Math.tan(.42) * d / 4, sd * d / 4, g); r.rotation.x = sd * .42; });
  const gab = new THREE.Shape(); gab.moveTo(-d / 2, 0); gab.lineTo(d / 2, 0); gab.lineTo(0, Math.tan(.42) * d / 2); gab.closePath();
  [-1, 1].forEach(sd => { const m = new THREE.Mesh(new THREE.ShapeGeometry(gab), lam(wallC, { side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(sd * w / 2, h, 0); g.add(m); });
  for (let k = 0; k < Math.max(1, Math.round(w / 1.4)); k++) box(.6, .45, .04, lam("#b9d4e8"), -w / 2 + .7 + k * 1.4, h * .6, d / 2 + .02, g, false);
  return g;
}
gableHut(24.4, -8.7, 3.2, 1.25, 2, "#f6f4ef", "#c9473c");                 // 스탠드 오른쪽 끝, 본관 벽돌 동 앞
gableHut(34.6, -5.4, 3, 1.15, 2, "#eef0f2", "#3b78c4");                   // 주차장 옆 파란 지붕 창고
{ const x = 29.6, z = -5.8, y = heightAt(x, z); box(1.7, 1, 1, lam("#e9ecee"), x, y + .5, z); box(1.8, .08, 1.1, lam("#b8bec4"), x, y + 1.04, z); box(.4, .7, .04, lam("#8f979e"), x + .4, y + .38, z + .52); }   // 작은 컨테이너

/* ---------- 교문 · 경비실 ---------- */
{
  const p = roadCurve.getPointAt(.13), tg = roadCurve.getTangentAt(.13), ang = Math.atan2(tg.x, tg.z);
  const gate = new THREE.Group(); gate.position.copy(p); gate.rotation.y = ang; scene.add(gate);
  const postM = lam("#9aa0a6");
  [-2.8, 2.8].forEach(x => { box(.55, 3.6, .55, postM, x, 1.8, 0, gate); box(.75, .18, .75, lam("#7d8389"), x, 3.66, 0, gate); });
  const signTex = canvasTex(6.4, 1.05, (g, c) => { g.fillStyle = "#2f6fd6"; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#fff"; g.lineWidth = 6; g.strokeRect(8, 8, c.width - 16, c.height - 16);
    g.fillStyle = "#fff"; g.font = `700 ${PX * .58}px "IBM Plex Sans KR"`; g.textAlign = "center"; g.fillText("태성고등학교", c.width / 2, c.height * .72); });
  const sm = lam("#2459b3"), signM = lam("#fff", { map: signTex });
  const sign = new THREE.Mesh(new THREE.BoxGeometry(6.4, 1.05, .3), [sm, sm, sm, sm, signM, signM]); sign.position.set(0, 3.15, 0); sign.rotation.y = Math.PI; sign.castShadow = true; gate.add(sign);
  // 경비실: 교문 앞 왼쪽(밖에서 볼 때)의 작은 건물
  const gxp = p.x - 4.4, gzp = p.z + 1.6, gyp = heightAt(gxp, gzp), guard = new THREE.Group(); guard.position.set(gxp, gyp, gzp); guard.rotation.y = ang; scene.add(guard);
  box(2.6, .25, 2.2, lam("#c9c2b2"), 0, .12, 0, guard);   // 바닥판(경사 보정)
  box(2, 1.55, 1.7, lam("#f1ece1"), 0, 1.02, 0, guard); box(2.4, .16, 2.1, lam("#56616c"), 0, 1.86, 0, guard);
  box(.95, .55, .05, lam("#bcd9ef"), -.3, 1.15, .86, guard); box(.55, 1.05, .05, lam("#7b8794"), .62, .78, .86, guard);   // 창(교문 쪽)·문
  box(.05, .55, .8, lam("#bcd9ef"), 1.01, 1.15, -.1, guard);
  const gt = canvasTex(1.1, .26, (g, c) => { g.fillStyle = "#2f6fd6"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = `700 ${PX * .18}px "IBM Plex Sans KR"`; g.textAlign = "center"; g.fillText("경비실", c.width / 2, c.height * .76); });
  const gs = new THREE.Mesh(new THREE.PlaneGeometry(1.1, .26), lam("#fff", { map: gt })); gs.position.set(-.3, 1.6, .87); guard.add(gs);
}

/* ---------- 은행나무 길 · 보라 꽃 · 가로등 ---------- */
// 주차장 자리(나무·꽃을 심지 않음)
const PARK_RECTS = [[28, 36, -22.5, -7.5], [-4.5, 20.5, -27.8, -19.8], [-8, 19, -43.6, -35.6], [-25, -17, -25.6, -15.6], [-21, -17, -11, 2]], inPark = (x, z) => PARK_RECTS.some(([a, b, c, d]) => x > a && x < b && z > c && z < d);
const SLED = { x0: 15.6, x1: 21, z0: 23.2, z1: 31.4 };   // 교문 왼쪽 언덕 눈썰매장(겨울·눈 올 때)
const roadSide = [];
for (let i = 0; i <= 26; i++) {
  const u = .04 + i / 26 * .9, p = roadCurve.getPointAt(u), tg = roadCurve.getTangentAt(u), nl = Math.hypot(tg.z, tg.x), nx = -tg.z / nl, nz = tg.x / nl;
  roadSide.push({ p, nx, nz, i });
}
let FLOWER_IM = null; const BUSH_SNOW = [], snowCap = im => { const s = new THREE.InstancedMesh(FLORA.bushSnow, SNOW_MAT, im.count); s.instanceMatrix = im.instanceMatrix; s.frustumCulled = false; scene.add(s); return s; };   // 덤불 위 눈
const flowerPts = [], lampPts = [];
for (let x = -14; x <= 21; x += 1.1) flowerPts.push([x, 20.2 + rnd() * 1.2]);   // 운동장 앞 진달래 비탈
roadSide.forEach(({ p, nx, nz, i }) => {
  [[p.x + nx * 2.6, p.z + nz * 2.6], [p.x + nx * 2.9, p.z + nz * 2.9]].forEach(([x, z]) => { if (!inPark(x, z)) flowerPts.push([x, z]); });
  if (i % 4 === 0) lampPts.push([p.x - nx * 2.5, p.z - nz * 2.5]);
});
{
  const fl = new THREE.InstancedMesh(FLORA.bush, LEAF(), flowerPts.length * 3);
  let n = 0; flowerPts.forEach(([x, z]) => { for (let k = 0; k < 3; k++) { const xx = x + (rnd() - .5) * .9, zz = z + (rnd() - .5) * .9;
    tm.compose(tp.set(xx, heightAt(xx, zz) + .16, zz), tq.setFromEuler(new THREE.Euler(0, n * 1.7, 0)), ts.setScalar(.86 + .22 * Math.sin(n * 2.3))); fl.setMatrixAt(n, tm); fl.setColorAt(n++, new THREE.Color(["#e8588f", "#f28bb0", "#d9467d"][k])); } });
  scene.add(fl); FLOWER_IM = fl; BUSH_SNOW.push(snowCap(fl));
  lampPts.forEach(([x, z]) => { const y = heightAt(x, z); box(.1, 2.6, .1, lam("#4a4f55"), x, y + 1.3, z); const b = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), lam("#fff6d8", { emissive: "#fff1c0" })); b.position.set(x, y + 2.7, z); scene.add(b); });
}

/* ---------- 나무 (언덕 비탈 숲 + 교정 나무 + 은행나무 길) ---------- */
const spots = [];
roadSide.forEach(({ p, nx, nz, i }) => { if (i % 2 === 0) [[p.x + nx * 3.6, p.z + nz * 3.6], [p.x - nx * 3.6, p.z - nz * 3.6]].forEach(([x, z]) => { if (!inPark(x, z)) spots.push([x, z, "ginkgo"]); }); });
for (let i = 0; i < 520; i++) {
  const x = (rnd() - .5) * 300, z = (rnd() - .5) * 300 - 10, d = outsideDist(x, z);
  if (d < 3 || roadInfo(x, z).d < 5.5 || (x > SLED.x0 - 1.5 && x < SLED.x1 + 1.5 && z > SLED.z0 + .8) || Math.hypot(x, z) > 165 || (z > 30 && Math.abs(x) < 110)) continue;
  spots.push([x, z, d < 14 ? (rnd() < .5 ? "round" : "cone") : (rnd() < .6 ? "cone" : "round")]);
}
[[-37, 16], [-38, 6], [37, 12], [37, -4], [-36, -30], [-36, -42], [36, -44], [-16, -46], [12, -46], [-24, 18], [-6, 17], [4, 17.5], [12, -26], [-24, -26]].forEach(([x, z], i) => { if (!inPark(x, z)) spots.push([x, z, i % 3 ? "round" : "ginkgo"]); });
for (let i = 0; i < 12; i++) spots.push([-14 + i * 3.1, 20.6 + (i % 2) * .7, i % 4 === 2 ? "ginkgo" : "round", .84 + (i % 3) * .07]);   // 운동장 앞 큰 나무 줄
const YARD = [[-29.2, -36.8, "round", 1.1], [-25.5, -42.5, "ginkgo", 1.07], [-36.9, -12.7, "round", 1.04], [17.9, -44.7, "round", 1.13], [-37.8, 12.0, "cone", 0.97], [27.1, -50.3, "ginkgo", 1.03], [-19.5, -40.2, "round", 1.06], [35.5, -50.2, "cone", 1.1], [-9.7, -46.7, "round", 0.98], [-7.5, -50.5, "round", 1.13], [22.5, -49.7, "round", 0.86], [2.8, -45.1, "ginkgo", 0.99], [35.1, 2.7, "cone", 0.88], [-28.2, -30.0, "cone", 0.86], [27.6, -45.1, "round", 0.93], [10.2, -49.9, "cone", 1.05], [-0.2, -50.2, "round", 1.1], [-34.9, -35.3, "round", 0.99], [-37.8, -7.4, "round", 1.09], [32.4, 18.0, "ginkgo", 0.93], [30.7, -37.3, "round", 1.09], [-15.3, -39.3, "ginkgo", 0.85], [-4.8, -44.4, "round", 0.95], [33.3, -30.0, "round", 1.14], [-20.4, -49.2, "round", 0.89], [-38.2, -0.0, "cone", 1.05], [-31.7, -32.5, "ginkgo", 1.11], [-12.7, -49.7, "ginkgo", 0.85], [-19.2, 15.1, "round", 1.01], [-24.5, -48.2, "cone", 0.89], [-31.8, -40.3, "round", 1.14], [4.6, -49.8, "cone", 1.05], [32.0, -42.3, "cone", 0.99], [27.7, -40.8, "cone", 0.91], [18.2, -50.2, "cone", 0.85], [-20.3, -44.9, "ginkgo", 0.9], [28.2, -32.2, "round", 0.93], [34.3, -34.2, "cone", 1.06], [31.7, -0.0, "ginkgo", 1.12], [31.8, 5.6, "round", 0.85], [35.3, -39.7, "round", 1.1], [-27.9, 15.7, "cone", 0.83], [-30.2, -22.6, "round", 0.98], [-11.9, -41.7, "ginkgo", 0.84]]; YARD.forEach(([x, z, k, w]) => spots.push([x, z, k, w]));
const kinds = { cone: [], round: [], ginkgo: [] }; spots.forEach(s => kinds[s[2]].push(s));
const trunkGeo = new THREE.CylinderGeometry(.12, .2, 1.3, 8);
const TREE = { cone: { geo: FLORA.cone, snow: FLORA.coneSnow }, round: { geo: FLORA.round, snow: FLORA.roundSnow }, ginkgo: { geo: FLORA.round, snow: FLORA.roundSnow } };
const allTrunks = [], TREE_IMS = {};
Object.entries(kinds).forEach(([k, list]) => {
  const T = TREE[k], im = new THREE.InstancedMesh(T.geo, LEAF(), list.length), sn = new THREE.InstancedMesh(T.snow, SNOW_MAT, list.length); TREE_IMS[k] = { im, sn, items: [] };
  list.forEach(([x, z, , fix]) => { const s = fix || .8 + rnd() * .5, ry = fix ? x : rnd() * 6; TREE_IMS[k].items.push([x, heightAt(x, z), z, s, ry, k === "ginkgo" ? 1.12 : k === "round" ? .95 : 1]); allTrunks.push([x, z, s, heightAt(x, z)]); });
  im.frustumCulled = sn.frustumCulled = false; sn.receiveShadow = true; scene.add(sn);
  im.castShadow = true; scene.add(im);
});
const trunks = new THREE.InstancedMesh(trunkGeo, lam("#77604a"), allTrunks.length);
allTrunks.forEach(([x, z, s, y], i) => { tm.compose(tp.set(x, y + .55 * s, z), tq.identity(), ts.set(s, s, s)); trunks.setMatrixAt(i, tm); });
trunks.castShadow = true; scene.add(trunks);

/* ---------- 언덕 아래 동네: 백옥대로 · 상가 · 아파트 · 하천 (네이버 지도 참고, 단순화) ---------- */
const TOWN_Y = -8, AVE_Z = 44, AVE_W = 10;
{
  // 백옥대로 (왕복 차로, 가운데 노란 선)
  const at = canvasTex(40, AVE_W, (g, c) => { const k = c.height / AVE_W;
    g.fillStyle = "#5d6166"; g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = "#e9c64a"; g.fillRect(0, c.height / 2 - k * .12, c.width, k * .08); g.fillRect(0, c.height / 2 + k * .04, c.width, k * .08);
    g.fillStyle = "#f2f2f2"; [AVE_W * .25, AVE_W * .75].forEach(y => { for (let x = 0; x < c.width; x += k * 4) g.fillRect(x, y * k - k * .05, k * 2, k * .1); });
    g.fillRect(0, k * .3, c.width, k * .08); g.fillRect(0, c.height - k * .38, c.width, k * .08); });
  at.wrapS = THREE.RepeatWrapping; at.repeat.set(5, 1);
  plane(200, AVE_W, lam("#fff", { map: at }), 10, TOWN_Y + .05, AVE_Z);
  plane(200, 2, lam("#cfcfc9"), 10, TOWN_Y + .07, AVE_Z - AVE_W / 2 - 1); plane(200, 2, lam("#cfcfc9"), 10, TOWN_Y + .07, AVE_Z + AVE_W / 2 + 1);
  // 횡단보도
  const cw = canvasTex(4, AVE_W, (g, c) => { for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? "rgba(0,0,0,0)" : "#f4f4f4"; g.fillRect(0, i * c.height / 12, c.width, c.height / 12); } });
  [31.4, -18].forEach(x => plane(3.4, AVE_W, lam("#fff", { map: cw, transparent: true }), x, TOWN_Y + .08, AVE_Z));
  // 길 이름
  const nm = canvasTex(8, 1.6, (g, c) => { g.fillStyle = "rgba(255,255,255,.85)"; g.font = `700 ${PX * 1.1}px "IBM Plex Sans KR"`; g.textAlign = "center"; g.fillText("백옥대로", c.width / 2, c.height * .78); });
  [-30, 55].forEach(x => plane(8, 1.6, lam("#fff", { map: nm, transparent: true }), x, TOWN_Y + .09, AVE_Z - 2.6));
}
// 달리는 차
const cars = [];
{
  const COLS = ["#ffffff", "#2b2d31", "#c8ccd2", "#c9553f", "#2f6fd6", "#e9c64a", "#7a8590"];
  for (let i = 0; i < 14; i++) {
    const g = new THREE.Group(), col = lam(COLS[i % COLS.length]), big = i % 5 === 0;
    box(big ? 4 : 2.2, big ? 1.3 : .55, 1.05, col, 0, big ? .85 : .5, 0, g);
    if (!big) box(1.2, .45, .95, lam("#9fb6c8"), -.1, 1, 0, g, false);
    [-1, 1].forEach(s => [-1, 1].forEach(t => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.22, .22, .15, 10), lam("#222")); w.rotation.x = Math.PI / 2; w.position.set(s * (big ? 1.4 : .7), .22, t * .5); g.add(w); }));
    const dir = i % 2 ? 1 : -1; g.position.set(-90 + i * 14, TOWN_Y + .05, AVE_Z + (dir > 0 ? 2.4 : -2.4) + (i % 3 === 0 ? (dir > 0 ? -1.2 : 1.2) : 0));
    g.rotation.y = dir > 0 ? 0 : Math.PI; scene.add(g); cars.push({ g, dir, v: 7 + (i % 4) * 1.6 });
  }
}
function updateCars(dt) { cars.forEach(c => { c.g.position.x += c.dir * c.v * dt; if (c.g.position.x > 110) c.g.position.x = -90; if (c.g.position.x < -90) c.g.position.x = 110; }); }

/* ---------- 주차장 (사진 참고: 본관 동쪽 끝 길가, 운동장 오른쪽 앞) ---------- */
const CAR_COLS = ["#ffffff", "#2b2d31", "#c8ccd2", "#9aa3ad", "#c9553f", "#2f6fd6", "#e9e6df", "#3d4a5c"];
function parkedCar(x, y, z, rot, col) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = rot; scene.add(g);
  box(2.1, .55, 1.0, lam(col), 0, .48, 0, g); box(1.15, .42, .92, lam("#9fb6c8"), -.08, .95, 0, g, false);
  box(.06, .14, .7, lam("#fff3c4"), 1.05, .55, 0, g, false);
  [-1, 1].forEach(sx => [-1, 1].forEach(sz => { const w = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, .14, 10), lam("#222")); w.rotation.x = Math.PI / 2; w.position.set(sx * .68, .2, sz * .48); g.add(w); }));
}
function parkingLot(cx, cz, w, d, ang = 0, sides = [-1, 1]) {   // 가운데 통로 + 양쪽(또는 한쪽)으로 칸 (차는 통로를 바라봄)
  const y = heightAt(cx, cz) + .03, n = Math.floor(d / 1.35), st = d / n;
  const tex = canvasTex(w, d, (g, c) => { const k = c.width / w; g.fillStyle = "#80848a"; g.fillRect(0, 0, c.width, c.height);
    g.strokeStyle = "#f4f4f4"; g.lineWidth = 3;
    [[0, 2.7], [w - 2.7, w]].filter((_, q) => sides.includes(q ? 1 : -1)).forEach(([a, b]) => { for (let i = 0; i <= n; i++) { g.beginPath(); g.moveTo(a * k, i * st * k); g.lineTo(b * k, i * st * k); g.stroke(); } });
    g.setLineDash([12, 10]); g.beginPath(); g.moveTo(w / 2 * k, 0); g.lineTo(w / 2 * k, c.height); g.stroke(); });
  const grp = new THREE.Group(); grp.position.set(cx, 0, cz); grp.rotation.y = ang; scene.add(grp);
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(w, d), lam("#fff", { map: tex })); pl.rotation.x = -Math.PI / 2; pl.position.y = y; pl.receiveShadow = true; grp.add(pl);
  grp.updateMatrixWorld(true);
  for (let i = 0; i < n; i++) sides.forEach(sd => {
    if (Math.random() < .25) return;   // 빈 칸도 조금
    const lz = -d / 2 + st * (i + .5), lx = sd * (w / 2 - 1.35), v = new THREE.Vector3(lx, 0, lz).applyMatrix4(grp.matrixWorld);
    parkedCar(v.x, y, v.z, ang + (sd > 0 ? Math.PI : 0), CAR_COLS[(i * 3 + (sd > 0 ? 1 : 0)) % CAR_COLS.length]);
  });
}
parkingLot(32, -15, 7.6, 14.5);    // 본관 동쪽 끝, 길 건너 주차장
parkingLot(8, -20, 3.2, 24, Math.PI / 2, [-1]); // 태성관(본관) 뒤쪽, 중학교 건물 사이 — 한 줄
parkingLot(5.5, -37.9, 3.6, 26, Math.PI / 2, [1]);   // 한 줄
//   // 중학교 건물 뒤쪽
parkingLot(-21, -20.6, 7, 9);                 // 기숙사 옆쪽 위로
parkingLot(-19, -4.4, 3.6, 12.6, 0, [1]);   // 정의관 뒤쪽 한 줄 (강당 쪽 없음)
//  // 키움관(강당)과 정의관 사이 (한 줄)

// 상가 건물 (도로 양쪽, 2~4층) — 몇 곳만 간판
function shop(x, z, w, fl, color, face, sign) {
  const d = 5, h = fl * 1.15, g = new THREE.Group(); g.position.set(x, TOWN_Y, z); g.rotation.y = face > 0 ? 0 : Math.PI; scene.add(g);
  const ft = canvasTex(w, h, (c2, c) => { const k = c.height / h;
    c2.fillStyle = color; c2.fillRect(0, 0, c.width, c.height);
    c2.fillStyle = "#cfe3ef"; c2.fillRect(k * .2, c.height - k * 1.05, c.width - k * .4, k * .85);      // 1층 유리
    for (let r = 1; r < fl; r++) for (let k2 = 0; k2 < Math.max(2, Math.round(w / 1.6)); k2++) { const n = Math.max(2, Math.round(w / 1.6)), ww = c.width / n;
      c2.fillStyle = "rgba(200,222,236,.95)"; c2.fillRect(k2 * ww + ww * .18, c.height - (r + 1) * k * 1.15 + k * .3, ww * .64, k * .55); }
    if (sign && sign[3]) {   // 편의점: 유리창 안 진열대 + 문
      for (let q = 0; q < 3; q++) { c2.fillStyle = ["#f2b81f", "#e0413a", "#33a35a"][q]; for (let j = 0; j < 7; j++) c2.fillRect(k * (.5 + j * .62), c.height - k * (.42 + q * .2), k * .44, k * .09); }
      c2.fillStyle = "#7d8a96"; c2.fillRect(c.width / 2 - k * .35, c.height - k * 1.0, k * .7, k * .8); c2.fillStyle = "#dcecf5"; c2.fillRect(c.width / 2 - k * .3, c.height - k * .95, k * .6, k * .72);
      c2.fillStyle = "#fff"; c2.font = `600 ${k * .12}px "IBM Plex Sans KR"`; c2.textAlign = "center"; c2.fillText("24시간", c.width / 2, c.height - k * .75); }
    if (sign) { c2.fillStyle = sign[1]; c2.fillRect(k * .2, c.height - k * 1.45, c.width - k * .4, k * .4); if (sign[2]) { c2.fillStyle = sign[2]; c2.fillRect(k * .2, c.height - k * 1.1, c.width - k * .4, k * .06); }
      c2.fillStyle = "#fff"; c2.font = `${sign[3] ? 800 : 700} ${k * .32}px "IBM Plex Sans KR"`; c2.textAlign = "center"; c2.fillText(sign[0], c.width / 2, c.height - k * 1.15); }
  });
  const side = lam(shade(color, -.1)), m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, side, lam(shade(color, -.25)), side, lam("#fff", { map: ft }), side]);
  m.position.y = h / 2; m.castShadow = m.receiveShadow = true; g.add(m);
}
{
  const PAL = ["#e9e1d3", "#d8c3a5", "#c9d6df", "#efe6cf", "#d5b9a3", "#bfcbd6", "#e3d5c0"];
  const near = [[-58, 6, 3], [-50, 5.5, 2], [-42, 6.5, 4, ["타이어프로", "#d23b32"]], [-34, 5, 3], [-26, 6, 2, ["GS25", "#1f7fd1"]], [-18.5, 5.5, 3], [-10, 6, 4], [-2, 5, 2], [6, 6, 3], [14, 5.5, 2], [38, 6, 3, ["CU", "#652f8d", "#a6ce39", true]], [46, 5.5, 2], [54, 6.5, 4], [63, 6, 3]];
  const far = [[-56, 6, 3], [-47, 7, 2], [-38, 5.5, 4], [-29, 6, 3, ["복가부대찌개", "#c9553f"]], [-20, 6.5, 2], [-11, 5.5, 3], [-2, 6, 4], [7, 7, 3, ["다이소", "#d6262e"]], [17, 6, 2], [26, 5.5, 3, ["GS25", "#1f7fd1"]], [35, 6.5, 2], [44, 6, 3], [53, 6, 2]];
  near.forEach(([x, w, fl, s], i) => shop(x, AVE_Z - AVE_W / 2 - 4.6, w, fl, PAL[i % PAL.length], 1, s));
  far.forEach(([x, w, fl, s], i) => shop(x, AVE_Z + AVE_W / 2 + 4.6, w, fl, PAL[(i + 3) % PAL.length], -1, s));
  // 롯데마트 (북쪽 큰 건물)
  shop(74, AVE_Z + AVE_W / 2 + 6.5, 16, 4, "#f4f1ea", -1, ["롯데마트", "#e2231a"]);
}
// 아파트 단지 (현대아파트) — 흰 벽·초록 지붕 탑상형
{
  const wt = canvasTex(10, 20, (g, c) => { const k = c.width / 10; g.fillStyle = "#f2f0eb"; g.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < 18; r++) for (let q = 0; q < 6; q++) { g.fillStyle = "#c3d6e3"; g.fillRect(q * k * 1.66 + k * .25, r * k * 1.1 + k * .35, k * 1.1, k * .55); } });
  const sideM = lam("#e3e0d8"), roofM = snowy(lam("#6fae8c"), .7);
  [[-36, 66], [-18, 70], [0, 66], [18, 70], [36, 66], [54, 70], [-27, 82], [-9, 84], [9, 82], [27, 84], [45, 82]].forEach(([x, z], i) => {
    const h = 17 + (i % 3) * 2.5, m = new THREE.Mesh(new THREE.BoxGeometry(10, h, 5), [sideM, sideM, roofM, sideM, lam("#fff", { map: wt }), sideM]);
    m.position.set(x, TOWN_Y + h / 2, z); m.castShadow = true; scene.add(m);
    box(10.4, .6, 5.4, roofM, x, TOWN_Y + h + .3, z);
  });
  const so = new CSS2DObject(el("b3-sign", "현대아파트", { style: "--roof:#5b8f74;cursor:default;opacity:.85" })); so.position.set(9, TOWN_Y + 25, 76); scene.add(so);
}
// 하천 (아파트 뒤)
plane(240, 7, lam("#6fb6e0"), 10, TOWN_Y + .02, 96);
plane(240, 1.2, lam("#9cc27a"), 10, TOWN_Y + .03, 91.9); plane(240, 1.2, lam("#9cc27a"), 10, TOWN_Y + .03, 100.1);

/* ---------- 둥근 산 능선 ---------- */
const HILLS = [];
// 능선: 부드럽게 굽이치는 봉우리 + 그 위를 덮는 먼 숲
const hillN = (u, v, i) => 1 + .13 * Math.sin(4.2 * u + i * 1.7) + .08 * Math.sin(7.5 * v + 3 * u + i) + .045 * Math.sin(14 * u - 6 * v + i * 2.3);
const hillY = (u, v, i) => { const q = Math.max(0, 1 - u * u - v * v); return q * q * hillN(u, v, i) * (1 + .10 * Math.sin(9 * u + i) * Math.cos(5 * v)); };
const hillGeo = i => { const g = new THREE.SphereGeometry(1, 56, 26, 0, Math.PI * 2, 0, Math.PI / 2), p = g.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, hillY(p.getX(k), p.getZ(k), i)); g.computeVertexNormals(); return FLORA.paint(g, .84, 1.04, .1, .9); };
const HILL = ["#9db27a", "#a9bc85", "#8fa86c", "#b4c494", "#98ae74"];
for (let i = 0; i < 16; i++) {
  const a = Math.PI * (1.05 + i / 15 * .9 + (rnd() - .5) * .05) , r = 120 + rnd() * 40;
  const m = new THREE.Mesh(hillGeo(i), LEAF(HILL[i % HILL.length]));
  const sx = 28 + rnd() * 26, sy = 14 + rnd() * 18 * (Math.sin(a) < -.6 ? 1.3 : .7);
  m.scale.set(sx * 1.45, sy * .85 + 14, 36); m.position.set(Math.cos(a) * r * 1.2, -14, Math.sin(a) * r - 10); scene.add(m); HILLS.push(m);
}
for (let i = 0; i < 8; i++) {   // 뒤쪽 낮은 언덕
  const a = rnd() * Math.PI * 2, r = 95 + rnd() * 25, m = new THREE.Mesh(hillGeo(i + 16), LEAF(HILL[(i + 2) % HILL.length]));
  m.scale.set((22 + rnd() * 12) * 1.3, 17 + rnd() * 6, 21); m.position.set(Math.cos(a) * r * 1.25, -13, Math.sin(a) * r * .9); scene.add(m); HILLS.push(m);
}

let WOODS = null;
{ let sd = 91; const q = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pts = [];   // 배치용 난수를 따로 써서 다른 물건 자리는 그대로
  HILLS.forEach((m, i) => { const S = m.scale, P = m.position, n = Math.round(S.x * (i < 16 ? 5.4 : 3.6)); for (let k = 0; k < n; k++) { const a = q() * 6.283, d = Math.sqrt(q()) * .85, u = Math.cos(a) * d, v = Math.sin(a) * d, x = P.x + u * S.x, z = P.z + v * S.z, y = P.y + hillY(u, v, i) * S.y;
    if (y < heightAt(x, z) + .3 || outsideDist(x, z) < 14 || roadInfo(x, z).d < 7) continue; pts.push([x, y - .3, z, 1.1 + q() * 1.1, q()]); } });
  const g = FLORA.merge([[.9, 1.0, 1.7], [2.0, .72, 1.5]].map(([y, a, h]) => { const c = new THREE.ConeGeometry(a, h, 6, 1, true); c.translate(0, y, 0); return FLORA.paint(c, .72, 1.12, y - h / 2, y + h / 2); }));
  const gs = FLORA.merge([[1.3, .80, 1.15], [2.32, .52, .98]].map(([y, a, h]) => { const c = new THREE.ConeGeometry(a, h, 6, 1, true); c.translate(0, y, 0); return c; }));
  WOODS = new THREE.InstancedMesh(g, LEAF(), pts.length); const ws = new THREE.InstancedMesh(gs, SNOW_MAT, pts.length); ws.instanceMatrix = WOODS.instanceMatrix; ws.frustumCulled = false; scene.add(ws); BUSH_SNOW.push(ws); WOODS.frustumCulled = false; WOODS.userData.pts = pts; pts.forEach(([x, y, z, w], i) => { tm.compose(tp.set(x, y, z), tq.identity(), ts.set(w, w * 1.15, w)); WOODS.setMatrixAt(i, tm); WOODS.setColorAt(i, new THREE.Color("#789")); }); scene.add(WOODS); }

/* ---------- 건물 ---------- */
function tilesOf(fl, L) {
  if (fl.layout === "hall") return { dep: fl.Dp, tiles: fl.zones.map(z => ({ ...z, x0: z.x0 * L / fl.L, x1: z.x1 * L / fl.L })) };
  let x = 0; const sum = fl.rooms.reduce((a, r) => a + r.w, 0), k = L / sum;
  const tiles = fl.rooms.map(r => { const t = { ...r, x0: x, x1: x + r.w * k, y0: 0, y1: D }; x += r.w * k; return t; });
  tiles.push({ kind: "corridor", label: "복도", x0: 0, x1: L, y0: D, y1: D + CORR });
  return { dep: D + CORR, tiles };
}
const tileColor = t => t.kind === "club" ? CAT[CLUBS[t.code]?.cat] || "#ddd"
  : ({ stairs: "#ddd6c3", corridor: "#f7efdc", photo: "#f6c9a8", entrance: "#e6dcc4", aisle: "#e9dcc0" }[t.kind] || "#e2ddcf");

function drawTop(g, c, f) {
  const sx = x => x * PX, sy = y => (f.dep - y) * PX;   // 캔버스 위쪽 = 건물 뒤쪽
  g.fillStyle = "#efe4c9"; g.fillRect(0, 0, c.width, c.height);
  f.tiles.forEach(t => {
    const sel = t.kind === "club" && state.sel === t.code && state.bldg === f.b && state.floor === f.id;
    const x = sx(t.x0), y = sy(t.y1), w = sx(t.x1) - x, h = sy(t.y0) - y;
    g.fillStyle = sel ? shade(tileColor(t), .3) : tileColor(t); g.fillRect(x, y, w, h);
    if (t.kind === "stairs") { g.strokeStyle = "rgba(80,60,30,.3)"; g.lineWidth = 3; for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(x + 6, y + h * i / 6); g.lineTo(x + w - 6, y + h * i / 6); g.stroke(); } }
    g.strokeStyle = sel ? "#14473b" : "rgba(80,60,30,.55)"; g.lineWidth = sel ? 10 : 4; g.strokeRect(x + 2, y + 2, w - 4, h - 4);
    const cx = x + w / 2, cy = y + h / 2;
    g.textAlign = "center"; g.fillStyle = "rgba(43,42,38,.6)";
    if (t.kind === "club") {
      g.font = `600 ${PX * .26}px "IBM Plex Sans KR"`; g.fillText(t.no, cx, cy + PX * .55);
      if (state.mode === "guide" && hasTime(CLUBS[t.code])) { g.fillStyle = "#f08c2e"; g.beginPath(); g.arc(x + w - 18, y + 18, 9, 0, 7); g.fill(); }
    } else if (t.kind !== "stairs") { g.font = `500 ${PX * .24}px "IBM Plex Sans KR"`; g.fillText(t.label || t.no || "", cx, cy + 8); }
  });
}
function drawFront(g, c, f, H) {
  g.fillStyle = LAYOUT[f.b]?.wall || WALL; g.fillRect(0, 0, c.width, c.height);
  const ao = g.createLinearGradient(0, c.height * .7, 0, c.height); ao.addColorStop(0, "rgba(120,90,50,0)"); ao.addColorStop(1, "rgba(120,90,50,.16)");
  g.fillStyle = ao; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = "#fbf5e8"; g.fillRect(0, 0, c.width, 8);
  if (f.hall) { // 강당·다목적실 정면: 세로로 긴 창 + 기둥
    const n = Math.round(f.L / 1.4);
    for (let i = 0; i < n; i++) { const w = c.width / n, gr = g.createLinearGradient(0, c.height * .14, 0, c.height * .8);
      gr.addColorStop(0, "#e3f0f9"); gr.addColorStop(1, "#9fc3df"); g.fillStyle = gr;
      rr(g, i * w + 16, c.height * .14, w - 32, c.height * .66, 6); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 5; g.stroke();
      g.fillStyle = "#fbf6ea"; g.fillRect(i * w - 4, 0, 8, c.height); }
    return;
  }
  f.tiles.filter(t => t.y0 === 0).forEach(t => {
    const x = t.x0 * PX, w = (t.x1 - t.x0) * PX;
    const sel = t.kind === "club" && state.sel === t.code && state.bldg === f.b && state.floor === f.id;
    g.fillStyle = "#fbf6ea"; g.fillRect(x - 4, 0, 8, c.height);   // 교실 사이 기둥
    if (t.kind === "stairs") { g.fillStyle = "#cfe3f1"; rr(g, x + w * .32, 10, w * .36, c.height - 20, 6); g.fill(); return; }
    if (t.kind === "entrance") { g.fillStyle = "#8f7d5c"; rr(g, x + w * .18, c.height * .2, w * .64, c.height * .8, 6); g.fill(); return; }
    const club = t.kind === "club", col = club ? tileColor(t) : "#bcd9ef";
    const n = Math.max(1, Math.round((t.x1 - t.x0) / 0.85)), ww = w / n;
    for (let i = 0; i < n; i++) {
      const gy = c.height * .16, gr = g.createLinearGradient(0, gy, 0, gy + c.height * .56);
      gr.addColorStop(0, club ? shade(col, .35) : "#e3f0f9"); gr.addColorStop(1, club ? shade(col, -.02) : "#a9cbe4");
      g.fillStyle = gr;
      rr(g, x + i * ww + 9, c.height * .16, ww - 18, c.height * .56, 6); g.fill();
      g.strokeStyle = "#fff"; g.lineWidth = 5; g.stroke();
    }
    if (club) { g.fillStyle = shade(col, -.12); g.fillRect(x + 8, c.height * .78, w - 16, 8); }
    if (sel) { g.strokeStyle = "#14473b"; g.lineWidth = 10; g.strokeRect(x + 4, 6, w - 8, c.height - 12); }
    if (club && state.mode === "guide" && hasTime(CLUBS[t.code])) { g.fillStyle = "#f08c2e"; g.beginPath(); g.arc(x + w - 16, 18, 9, 0, 7); g.fill(); }
  });
}

const pickables = [], turbines = [];
const buildings = {};
const tags = [];
function el(cls, html, attrs = {}) { const d = document.createElement("div"); d.className = cls; d.innerHTML = html; Object.entries(attrs).forEach(([k, v]) => d.setAttribute(k, v)); return d; }

Object.entries(LAYOUT).forEach(([b, lay]) => {
  const B = BUILDINGS[b];
  const L = Math.max(...B.floors.map(f => f.layout === "hall" ? f.L : f.rooms.reduce((a, r) => a + r.w, 0))) * (lay.stretch || 1);   // 실제처럼 길게
  const grp = new THREE.Group();
  grp.position.set(lay.pos[0], lay.basement ? 0 : heightAt(lay.pos[0], lay.pos[1]), lay.pos[1]);   // 정의관: 지층이 운동장 높이
  const WALLc = lay.wall || WALL, SIDEc = shade(WALLc, -.08);
  const fc = lay.face || [0, 0]; grp.rotation.y = Math.atan2(fc[0] - lay.pos[0], fc[1] - lay.pos[1]);
  scene.add(grp);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(L + .9, .16, (B.floors[0].Dp || D + CORR) + .9), lam("#cdbb94")); plinth.position.y = .02; plinth.receiveShadow = true; grp.add(plinth);
  const levels = [];
  let y = 0;
  const addLevel = (f, h, dep) => {
    const lg = new THREE.Group(); lg.position.y = y; grp.add(lg);
    const plate = new THREE.Mesh(new THREE.BoxGeometry(L + .12, .07, dep + .12), lam(SLAB)); plate.position.y = .035; lg.add(plate);
    const winTex = (w, hh, tone) => canvasTex(w, hh, (g, c) => { g.fillStyle = tone; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "rgba(255,255,255,.35)"; g.fillRect(0, 0, c.width, 6);
      const n = Math.max(1, Math.round(w / 1.3)); for (let k = 0; k < n; k++) { g.fillStyle = "#b9d4e8"; rr(g, k * c.width / n + c.width / n * .22, c.height * .2, c.width / n * .56, c.height * .5, 5); g.fill(); g.strokeStyle = "rgba(255,255,255,.8)"; g.lineWidth = 4; g.stroke(); } });
    const side = lam("#fff", { map: winTex(dep, h - .07, SIDEc) }), back = lam("#fff", { map: winTex(L, h - .07, shade(SIDEc, -.05)) });
    const mats = [side, side, lam("#fff"), side, lam("#fff"), back];
    const box = new THREE.Mesh(new THREE.BoxGeometry(L, h - .07, dep), mats);
    box.position.y = .07 + (h - .07) / 2; box.castShadow = box.receiveShadow = true; lg.add(box);
    const lv = { f, h, dep, lg, box, mats, baseY: y, cur: y, op: 1, tgtOp: 1 };
    if (f) { box.userData = { b, f: f.id }; pickables.push(box); }
    levels.push(lv); y += h; return lv;
  };
  B.floors.forEach((fl, fi) => {
    const h = lay.basement && fi === 0 ? lay.basement : fl.layout === "hall" ? FH3 * (lay.hallH || 1.6) : (lay.fh || FH3);
    const { dep, tiles } = tilesOf(fl, L);
    const lv = addLevel({ ...fl, b, id: fl.id, L, dep, tiles, hall: fl.layout === "hall" }, h, dep);
    // 층 번호 표 (누르면 그 층 열기)
    const pill = el("b3-floor", fl.label, { "data-focus3d": `${b}|${fl.id}`, role: "button", tabindex: "0" });
    const po = new CSS2DObject(pill); po.position.set((lay.pillSide || -1) * (L / 2 + .55 + (lay.pillOff || 0)), h / 2, dep / 2); lv.lg.add(po); lv.pill = pill;   // 태성관은 정의관과 맞붙은 왼쪽 대신 오른쪽 끝에
    // 교실 이름표 (그 층을 열었을 때만)
    tiles.filter(t => t.kind === "club").forEach((t, k) => {
      const c = CLUBS[t.code];
      const d = el("b3-tag", `<i style="background:${CAT[c.cat]}"></i>${short(c.name)}`, { "data-code": t.code, "data-bf": `${b}|${fl.id}`, role: "button", tabindex: "0" });
      const o = new CSS2DObject(d); o.position.set((t.x0 + t.x1) / 2 - L / 2, h + .35 + (k % 2) * .7, dep / 2 - (t.y0 + t.y1) / 2);
      o.visible = false; lv.lg.add(o); tags.push({ o, d, b, f: fl.id, code: t.code });
    });
  });
  const dep0 = levels[0].dep;
  for (let i = 0; i < (lay.extraTop || 0); i++) addLevel(null, FH3, dep0).mats[4] = lam("#fff", { map: canvasTex(L, FH3, (g, c) => { g.fillStyle = WALLc; g.fillRect(0, 0, c.width, c.height); const n = Math.round(L / .9); for (let k = 0; k < n; k++) { g.fillStyle = "#cfe3f1"; rr(g, k * c.width / n + 9, c.height * .16, c.width / n - 18, c.height * .56, 6); g.fill(); } }) });
  levels.filter(l => !l.f).forEach(l => l.box.material = [l.mats[0], l.mats[1], lam(lay.roof || B.roof), l.mats[3], l.mats[4], l.mats[5]]);
  // 지붕
  const roofG = new THREE.Group(); roofG.position.y = y; grp.add(roofG);
  const ROOFc = lay.roof || B.roof, roofM = snowy(lam(ROOFc), .72), rimM = lam(shade(ROOFc, .14)), WM = lam(WALLc);
  const roof = box(L + .4, .2, dep0 + .4, roofM, 0, .1, 0, roofG);
  if (lay.hallH) {   // 강당: 둥근 지붕
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(dep0 / 2 + .2, dep0 / 2 + .2, L + .3, 24, 1, false, 0, Math.PI), roofM);
    arch.rotation.z = Math.PI / 2; arch.rotation.y = Math.PI / 2; arch.rotation.x = 0; arch.scale.set(.42, 1, 1); arch.position.y = .2; arch.castShadow = true;
    arch.rotation.set(0, 0, Math.PI / 2); arch.scale.set(.45, 1, 1); roofG.add(arch);
  } else {
    [[0, dep0 / 2 + .13, L + .4, .14], [0, -dep0 / 2 - .13, L + .4, .14]].forEach(([x, z, w, d]) => box(w, .34, d, rimM, x, .37, z, roofG));
    [[-L / 2 - .13, 0], [L / 2 + .13, 0]].forEach(([x, z]) => box(.14, .34, dep0 + .4, rimM, x, .37, z, roofG));
    box(1.8, 1.05, 1.5, WM, -L * .28, .72, -dep0 * .12, roofG); box(2, .14, 1.7, roofM, -L * .28, 1.3, -dep0 * .12, roofG);
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(.48, .48, .8, 14), lam("#e8edf1")); tank.position.set(L * .3, .62, -dep0 * .1); tank.castShadow = true; if (!lay.turbine) roofG.add(tank);
  }
  if (lay.turbine) {   // 신관 옥상(기숙사 쪽 끝) 풍력발전기 2기 — 사진 속 흰 다면체 날개(틀은 생략), 세로축으로 회전
    [L / 2 - 1.7, L / 2 - 4.3].forEach((lx, n) => {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(.08, .12, .55, 8), lam("#d9dde1")); base.position.set(lx, .48, 0); roofG.add(base);
      const rot = new THREE.Group(); rot.position.set(lx, 1.45, 0); rot.rotation.y = n * .6; roofG.add(rot);
      const shell = new THREE.Mesh(new THREE.IcosahedronGeometry(.78, 0), new THREE.MeshLambertMaterial({ color: "#eef1f4", flatShading: true, side: THREE.DoubleSide }));
      shell.scale.set(1, 1.12, 1); shell.castShadow = true; rot.add(shell);
      const inner = new THREE.Mesh(new THREE.IcosahedronGeometry(.5, 0), lam("#c9d0d7", { flatShading: true })); inner.rotation.set(.6, .3, .2); rot.add(inner);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(shell.geometry), new THREE.LineBasicMaterial({ color: "#8f99a3" })); edges.scale.copy(shell.scale); rot.add(edges);
      turbines.push(rot);
    });
  }
  if (lay.tower || lay.turbine) {   // 옥상 실외기 줄 (항공사진: 본관·신관 옥상에 회색 실외기가 줄지어 있음)
    const acM = lam("#d3d7da"), fanM = lam("#9aa1a7"), x1 = lay.turbine ? L / 2 - 6 : L / 2 - 1;
    for (let x = -L / 2 + 1; x < x1; x += 1.5) [-1, 1].forEach(sd => { if (lay.tower && Math.abs(x) < 2.2) return;
      const zc = sd * (dep0 / 2 - .55); box(.8, .5, .5, acM, x, .45, zc, roofG); box(.4, .02, .4, fanM, x, .71, zc, roofG, false); });
  }
  if (lay.turbine) {   // 정의관 남쪽 끝(강당 쪽 뒤 모서리) 유리 계단실
    const gh = y + .9, gm = lam("#9fc3d8", { transparent: true, opacity: .85 });
    box(1.6, gh, 1.1, gm, -L / 2 + 1, gh / 2, -dep0 / 2 - .5, grp);
    for (let k = 1; k < Math.round(gh / FH3); k++) box(1.65, .07, 1.15, lam("#e9ecee"), -L / 2 + 1, k * FH3, -dep0 / 2 - .5, grp, false);
    box(1.8, .14, 1.3, lam("#e9ecee"), -L / 2 + 1, gh + .07, -dep0 / 2 - .5, grp);
  }
  if (lay.hallH) {   // 강당 남쪽 끝 출입구 흰 캐노피
    const cx = -L / 2 - 1.3, cz = dep0 / 2 - 1.4, ch = 1.5;
    box(2.4, .1, 2.2, lam("#f7f7f4"), cx, ch + .05, cz, grp);
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([a, b2]) => box(.08, ch, .08, lam("#cfd3d6"), cx + a * 1.05, ch / 2, cz + b2 * .95, grp));
  }
  if (lay.tower) {   // 본관 옥상 가운데 시계 블록
    const tw = new THREE.Group(); tw.position.set(0, .2, dep0 / 2 - .9); roofG.add(tw);
    box(3.2, 1.3, 1.6, WM, 0, .65, 0, tw); box(3.5, .16, 1.9, roofM, 0, 1.38, 0, tw);
    const clock = new THREE.Mesh(new THREE.CircleGeometry(.48, 28), lam("#ffffff")); clock.position.set(0, .7, .81); tw.add(clock);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.48, .05, 6, 28), lam("#3b3a36")); ring.position.copy(clock.position); tw.add(ring);
  }
  if (lay.tower) {   // 본관 정면 현수막: 발표회 제목·부제 (map_template.html의 FAIR_TITLE·FAIR_SUB)
    const lv = levels[Math.min(2, levels.length - 1)], bw = Math.min(L * .64, 21), bh = lv.h * 1.45, S = 110;   // 두 층에 걸친 큰 현수막
    const c = document.createElement("canvas"); c.width = Math.round(bw * S); c.height = Math.round(bh * S);
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const draw = () => { const g = c.getContext("2d"), W2 = c.width, H2 = c.height, F = '"IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif';
      g.fillStyle = "#ffffff"; g.fillRect(0, 0, W2, H2);
      g.fillStyle = "#2f6fd6"; g.fillRect(0, 0, W2, H2 * .1); g.fillRect(0, H2 * .9, W2, H2 * .1);
      g.fillStyle = "#8cc63f"; g.fillRect(0, H2 * .1, W2, H2 * .025); g.fillRect(0, H2 * .875, W2, H2 * .025);
      g.textAlign = "center"; g.textBaseline = "middle";
      g.fillStyle = "#1d2b4f"; g.font = `800 ${Math.round(H2 * .34)}px ${F}`;
      const fitT = Math.min(1, W2 * .92 / g.measureText(FAIR_TITLE).width); g.save(); g.translate(W2 / 2, H2 * .43); g.scale(fitT, 1); g.fillText(FAIR_TITLE, 0, 0); g.restore();
      g.fillStyle = "#2f6fd6"; g.font = `600 ${Math.round(H2 * .14)}px ${F}`;
      const fitS = Math.min(1, W2 * .92 / g.measureText(FAIR_SUB).width); g.save(); g.translate(W2 / 2, H2 * .72); g.scale(fitS, 1); g.fillText(FAIR_SUB, 0, 0); g.restore();
      tex.needsUpdate = true; };
    draw(); document.fonts?.ready.then(draw);
    const ban = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), new THREE.MeshLambertMaterial({ map: tex, emissive: 0x333333 }));
    ban.position.set(0, lv.h * .95, lv.dep / 2 + .08); lv.lg.add(ban);
    [-1, 1].forEach(sd => box(.06, .06, .12, lam("#8a9096"), sd * bw / 2, lv.h * .95 + bh / 2, lv.dep / 2 + .06, lv.lg, false));   // 끈 고리
  }
  if (lay.wing) {   // 본관 오른쪽 끝 벽돌 동
    const wh = y + .5; box(2.4, wh, dep0 + .8, lam(lay.wing), L / 2 + 1.2, wh / 2, 0, grp); box(2.6, .2, dep0 + 1, rimM, L / 2 + 1.2, wh + .1, 0, grp);
    for (let k = 0; k < Math.round(y / FH3); k++) box(1.4, .45, .04, lam("#b9d4e8"), L / 2 + 1.2, k * FH3 + .7, dep0 / 2 + .41, grp, false);
  }
  // 1층 현관 차양·계단
  if (!lay.hallH) {
    const ent = levels[0].f?.tiles?.find(t => t.kind === "entrance"), ex = ent ? (ent.x0 + ent.x1) / 2 - L / 2 : 0, fz = dep0 / 2;
    box(3.4, .12, .9, lam("#dcd2bd"), ex, .06, fz + .45, grp);
    box(3.2, .12, 1.5, lam(shade(ROOFc, .05)), ex, (lay.fh || FH3) * .92, fz + .75, grp);
    [-1.4, 1.4].forEach(dx => box(.12, (lay.fh || FH3) * .92, .12, lam("#fbf6ea"), ex + dx, (lay.fh || FH3) * .46, fz + 1.35, grp));
  }
  const sign = el("b3-sign", B.full, { "data-focus3d": `${b}|${B.def}`, role: "button", tabindex: "0", style: `--roof:${B.roof}` });
  const so = new CSS2DObject(sign); so.position.set(0, lay.back ? 5.2 : 1.25, 0); roofG.add(so);   // 뒤편 건물 이름판은 앞 건물 이름판과 겹치지 않게 더 높이
  levels.push({ roof: true, lg: roofG, baseY: y, cur: y, op: 1, tgtOp: 1, box: roof });
  buildings[b] = { grp, levels, L };
});
const courtTag = el("b3-tag", `<i style="background:${CAT["과학·공학"]}"></i>농구장 태슬라 시승체험 및 드론 체험`, { "data-code": "C29", "data-bf": "운동장|1", role: "button", tabindex: "0" });
const cto = new CSS2DObject(courtTag); cto.position.set(COURT.basket[0], .9, COURT.basket[1]); scene.add(cto);
// 기숙사 (정의관과 중학교 다목적실 건물 사이 벽돌 건물)
{
  const L = 7, dep = 4.4, fl = 4, H = fl * 1.45, x = -14.8, z = -22.5, g = new THREE.Group(); g.position.set(x, heightAt(x, z), z); g.rotation.y = Math.PI / 2; scene.add(g);   // 정의관과 같은 줄(같은 방향, 앞면 맞춤), 정의관 북쪽 끝 뒤
  const wt = canvasTex(L, H, (c2, c) => { c2.fillStyle = "#8f5e4c"; c2.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < fl; r++) for (let k = 0; k < 4; k++) { c2.fillStyle = "#c7dcea"; rr(c2, k * c.width / 4 + 16, r * c.height / fl + 18, c.width / 4 - 32, c.height / fl - 40, 4); c2.fill(); } });
  const sideM = lam("#86584a"), m = new THREE.Mesh(new THREE.BoxGeometry(L, H, dep), [sideM, sideM, lam("#8c8f8a"), sideM, lam("#fff", { map: wt }), sideM]);
  m.position.y = H / 2; m.castShadow = m.receiveShadow = true; g.add(m); box(L + .3, .25, dep + .3, lam("#7b7f7a"), 0, H + .12, 0, g);
  const so = new CSS2DObject(el("b3-sign", "기숙사", { style: "--roof:#8f5e4c;cursor:default" })); so.position.set(0, H + 1.4, 0); g.add(so);
}
// 식당: 중학교 건물 왼쪽(기숙사 쪽)에 붙은 같은 높이 건물, 1층은 주차장 필로티
{
  const M = buildings["중학교"], top = M.levels.find(l => l.roof).baseY, dep = M.levels[0].dep + .4, W = 9, P = 1.6;
  const x = M.grp.position.x - M.L / 2 - .5 - W / 2, z = M.grp.position.z, y0 = heightAt(x, z), g = new THREE.Group(); g.position.set(x, y0, z); scene.add(g);
  const H = top - P, n = Math.max(1, Math.round(H / 1.45));
  const wt = canvasTex(W, H, (c2, c) => { c2.fillStyle = "#ece9e2"; c2.fillRect(0, 0, c.width, c.height);
    for (let r = 0; r < n; r++) for (let k = 0; k < 6; k++) { c2.fillStyle = "#c7dcea"; rr(c2, k * c.width / 6 + 12, r * c.height / n + 16, c.width / 6 - 24, c.height / n - 36, 5); c2.fill(); } });
  const sm = lam("#dcd8cf"), wm = lam("#fff", { map: wt });
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, dep), [sm, sm, lam("#9fb4a6"), sm, wm, wm]); body.position.y = P + H / 2; body.castShadow = body.receiveShadow = true; g.add(body);
  box(W + .3, .25, dep + .3, lam("#8fa396"), 0, top + .12, 0, g);
  box(W, .12, .2, lam("#2f6fd6"), 0, P + .06, dep / 2 + .02, g);   // 필로티 위 띠
  const cm = lam("#cfcac0"); for (let i = 0; i <= 3; i++) [-1, 1].forEach(sz => box(.32, P, .32, cm, -W / 2 + .2 + i * (W - .4) / 3, P / 2, sz * (dep / 2 - .2), g));
  box(W - .2, P, .12, lam("#bdb8ad"), 0, P / 2, -dep / 2 + .1, g);   // 뒤쪽 벽
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(W, dep), lam("#80848a")); fl.rotation.x = -Math.PI / 2; fl.position.y = .03; g.add(fl);
  for (let i = 0; i < 5; i++) if (i !== 2) parkedCar(x - W / 2 + .9 + i * 1.8, y0 + .03, z + .2, Math.PI / 2, CAR_COLS[(i * 2 + 1) % CAR_COLS.length]);
  const so = new CSS2DObject(el("b3-sign", "식당", { style: "--roof:#9fb4a6;cursor:default" })); so.position.set(0, top + 1.2, 0); g.add(so);
}
/* ---------- 앞마당 태삼씨 입간판 (흰 배경을 지워 세움) ---------- */
let standee = null;
function cutout(src) {
  return new Promise((res, rej) => { const im = new Image(); im.onerror = rej; im.onload = () => {
    const c = document.createElement("canvas"); c.width = im.width; c.height = im.height; const g = c.getContext("2d"); g.drawImage(im, 0, 0);
    const d = g.getImageData(0, 0, c.width, c.height), a = d.data, W = c.width, H = c.height, seen = new Uint8Array(W * H), st = [];
    for (let x = 0; x < W; x++) st.push(x, (H - 1) * W + x); for (let yy = 0; yy < H; yy++) st.push(yy * W, yy * W + W - 1);
    while (st.length) { const i = st.pop(); if (seen[i]) continue; seen[i] = 1; const q = i * 4;
      if (a[q] < 228 || a[q + 1] < 228 || a[q + 2] < 228) continue; a[q + 3] = 0;
      const x = i % W, yy = (i / W) | 0; if (x > 0) st.push(i - 1); if (x < W - 1) st.push(i + 1); if (yy > 0) st.push(i - W); if (yy < H - 1) st.push(i + W); }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; res({ t, ar: W / H }); }; im.src = src; });
}
// (앞마당 큰 태삼씨 입간판은 사용자 요청으로 뺌)

/* ---------- 텍스처(선택·모드가 바뀔 때만 다시 그림) ---------- */
let lastKey = "";
function repaint() {
  const key = [state.mode, state.sel, state.bldg, state.floor].join("|");
  if (key === lastKey) return; lastKey = key;
  Object.values(buildings).forEach(B => B.levels.forEach(lv => {
    if (!lv.f) return;
    [2, 4].forEach(i => lv.mats[i].map?.dispose());
    lv.mats[2].map = canvasTex(lv.f.L, lv.dep, (g, c) => drawTop(g, c, lv.f));
    lv.mats[4].map = canvasTex(lv.f.L, lv.h - .07, (g, c) => drawFront(g, c, lv.f, lv.h));
    lv.mats[2].needsUpdate = lv.mats[4].needsUpdate = true;
  }));
  const sel29 = state.sel === "C29" && state.bldg === "운동장";
  court.material.map?.dispose();
  court.material.map = courtTex(sel29 ? "#9cc8ec" : "#cdb07c", "농구장", "basket"); court.material.needsUpdate = true;
  tags.forEach(t => t.d.classList.toggle("on", state.sel === t.code && state.bldg === t.b && state.floor === t.f));
  courtTag.classList.toggle("on", sel29);
}

/* ---------- 층 열기(위층을 들어 올림) ---------- */
let focus = null, tween = null;
const bar = el("b3-bar", "", {}); host.appendChild(bar);
function flyTo(pos, tgt, ms = 700) { tween = { p0: camera.position.clone(), t0: controls.target.clone(), p1: pos, t1: tgt, s: performance.now(), ms }; }
function setFocus(b, fid) {
  focus = b ? { b, f: fid } : null;
  Object.entries(buildings).forEach(([name, B]) => {
    const idx = focus && name === b ? B.levels.findIndex(l => l.f && l.f.id === fid) : -1;
    B.levels.forEach((lv, i) => {
      const up = idx >= 0 && i > idx;
      lv.tgtY = lv.baseY + (up ? LIFT : 0);
      lv.tgtOp = up ? .05 : (focus && name !== b ? .4 : 1);
    });
  });
  tags.forEach(t => t.o.visible = !!focus && t.b === b && t.f === fid);
  document.querySelectorAll(".b3-floor").forEach(p => p.classList.toggle("on", p.dataset.focus3d === `${b}|${fid}`));
  if (focus) {
    const B = buildings[b], lv = B.levels.find(l => l.f && l.f.id === fid);
    const c = new THREE.Vector3(0, lv.baseY + lv.h, 0); B.grp.localToWorld(c);
    const fwd = new THREE.Vector3(0, 0, 1).applyQuaternion(B.grp.quaternion);
    const span = Math.max(B.L, 9);
    const vf = camera.fov * Math.PI / 180, hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), el = .95;
    const dist = Math.max((B.L / 2 + 1) / Math.tan(hf / 2), (lv.dep + 3) / Math.tan(vf / 2)) * 1.05;
    flyTo(c.clone().add(fwd.multiplyScalar(Math.cos(el) * dist)).add(new THREE.Vector3(0, Math.sin(el) * dist, 0)), c);
    bar.innerHTML = `<b>${b} ${lv.f.name || lv.f.label}</b><button data-plan="${b}|${fid}">평면도로 보기</button><button data-home>전체 보기</button>`;
    bar.classList.add("on");
  } else { flyTo(home().pos.clone(), home().tgt.clone()); bar.classList.remove("on"); }
}
host.addEventListener("click", e => {
  const t = e.target.closest("[data-focus3d],[data-plan],[data-home]"); if (!t) return;
  e.stopPropagation();
  if (t.dataset.home !== undefined) return setFocus(null);
  if (t.dataset.plan) { const [b, f] = t.dataset.plan.split("|"); return goFloor(b, f); }
  const [b, f] = t.dataset.focus3d.split("|");
  if (focus && focus.b === b && focus.f === f) return setFocus(null);
  setFocus(b, f);
});
host.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[data-focus3d],[data-code]")) { e.preventDefault(); e.target.click(); } });

/* ---------- 누르기·가리키기 ---------- */
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
const tip = el("b3-tip", ""); host.appendChild(tip);
function hitAt(cx, cy) {
  const r = renderer.domElement.getBoundingClientRect();
  ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (standee && ray.intersectObject(standee, false).length) return { standee: true };
  const h = ray.intersectObjects([...pickables, court], false)[0];
  if (!h) return null;
  if (h.object === court) return { code: "C29", bf: "운동장|1" };
  const { b, f } = h.object.userData, B = buildings[b], lv = B.levels.find(l => l.f && l.f.id === f);
  if (lv.tgtOp < .5) return null; // 들려 올라간 층은 통과
  const p = h.object.worldToLocal(h.point.clone());
  const x = p.x + B.L / 2, y = lv.dep / 2 - p.z, face = h.face.materialIndex;
  const t = lv.f.tiles.find(t => x >= t.x0 && x <= t.x1 && y >= t.y0 - .01 && y <= t.y1 + .01);
  return { b, f, face, tile: (lv.f.hall && face === 4) ? null : t };
}
let down = null;
renderer.domElement.addEventListener("pointerdown", e => { down = [e.clientX, e.clientY]; });
renderer.domElement.addEventListener("pointerup", e => {
  if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 6) return (down = null);
  down = null;
  const h = hitAt(e.clientX, e.clientY);
  if (!h) return;
  if (h.standee) return toast("안녕! 나는 태삼씨야 · 층을 눌러 동아리를 구경해 봐!");
  if (h.code) return openSheet(h.code, h.bf);
  const isFocused = focus && focus.b === h.b && focus.f === h.f;
  if (h.tile && h.tile.kind === "club" && (isFocused || h.face === 4)) { if (!isFocused) setFocus(h.b, h.f); return openSheet(h.tile.code, `${h.b}|${h.f}`); }
  if (h.tile && h.tile.kind === "photo") return toast("인생네컷 포토부스 · 스탬프 2개 이상이면 무료 촬영!");
  if (h.tile && h.tile.kind === "entrance") return toast("중앙현관 응모함 · 스탬프 6개 이상 모은 리플릿을 넣어요");
  if (!isFocused) setFocus(h.b, h.f);
});
// 층에 마우스를 올리면 그 층의 동아리 목록을 보여 줌
function floorTip(b, fid) {
  const fl = BUILDINGS[b].floors.find(f => f.id === fid), codes = floorClubs(fl);
  const list = codes.length ? `<ul>${codes.map(c => `<li><i style="background:${CAT[CLUBS[c].cat]}"></i><span>${CLUBS[c].name}</span><small>${units(fl).filter(r => r.code === c).map(r => r.no).join("·")}</small></li>`).join("")}</ul>` : `<p>이 층에는 동아리 부스가 없어요</p>`;
  return `<b>${b} ${fl.name || fl.label}</b><span class="n">동아리 ${codes.length}곳</span>${list}<em>눌러서 층 열기</em>`;
}
function showTip(html, x, y, wide) {
  if (!html) return tip.classList.remove("on");
  const r = host.getBoundingClientRect();
  tip.innerHTML = html; tip.classList.toggle("list", !!wide); tip.classList.add("on");
  const tw = tip.offsetWidth, th = tip.offsetHeight;
  let lx = x - r.left + 16, ly = y - r.top + 16;
  if (lx + tw > r.width - 8) lx = x - r.left - tw - 16;
  if (ly + th > r.height - 8) ly = Math.max(8, r.height - th - 8);
  tip.style.left = Math.max(8, lx) + "px"; tip.style.top = ly + "px";
}
renderer.domElement.addEventListener("pointermove", e => {
  if (e.pointerType !== "mouse" || down) { tip.classList.remove("on"); return; }
  const h = hitAt(e.clientX, e.clientY);
  let html = "", wide = false;
  if (h?.standee) html = "태삼씨 · 눌러서 인사하기";
  else if (h?.code) html = "지능기계제어반 GEAR · 농구장";
  else if (h?.b) {
    const opened = focus && focus.b === h.b && focus.f === h.f;
    if (opened) html = h.tile?.kind === "club" ? `${CLUBS[h.tile.code].name} · ${h.tile.no}` : "";
    else { html = floorTip(h.b, h.f); wide = true; }
  }
  renderer.domElement.style.cursor = h ? "pointer" : "grab";
  setHover(h && h.b && !h.standee ? buildings[h.b].levels.find(l => l.f && l.f.id === h.f) : null);
  showTip(html, e.clientX, e.clientY, wide);
});
// 층 번호 표에 올려도 같은 목록
host.addEventListener("mouseover", e => {
  const pl = e.target.closest?.(".b3-floor"); if (!pl) return;
  const [b, f] = pl.dataset.focus3d.split("|"), r = pl.getBoundingClientRect();
  if (focus && focus.b === b && focus.f === f) return;
  setHover(buildings[b].levels.find(l => l.f && l.f.id === f)); showTip(floorTip(b, f), r.right, r.top, true);
});
host.addEventListener("mouseout", e => { if (e.target.closest?.(".b3-floor")) { tip.classList.remove("on"); setHover(null); } });
renderer.domElement.addEventListener("pointerleave", () => { tip.classList.remove("on"); setHover(null); });

/* ---------- 돌아다니는 학생들 (얼굴 없는 저다각형 인형) ---------- */
const people = [];
/* ---------- 태삼씨 학생 (학교 홈페이지 '태성 마을'의 makeTaesam을 그대로 옮김) ---------- */
// 원본: 2등신, 위로 솟은 진한 머리 + 옆·뒤 도트 투블럭, 동그란 안경, 스타디움 점퍼
// 여기서는 같은 모양을 한 번 만들어 재료별로 합친 뒤(가볍게) 복제해서 씀
const TS_M = {}, tmat = c => TS_M[c] || (TS_M[c] = new THREE.MeshLambertMaterial({ color: c, flatShading: true }));
const DOT_TEX = {};
function dotTex(base, dot) {
  const k = base + dot; if (DOT_TEX[k]) return DOT_TEX[k];
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = base; g.fillRect(0, 0, 128, 128); g.fillStyle = dot;
  for (let y = 4; y < 128; y += 10) for (let x = (y / 10 % 2) ? 9 : 4; x < 128; x += 10) { g.beginPath(); g.arc(x, y, 2.6, 0, Math.PI * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2);
  return DOT_TEX[k] = t;
}
function makeTaesamRaw(look = {}) {
  const L = Object.assign({ hair: '#2c4f8f', side: '#6f92c9', dot: '#2c4f8f', jacket: '#1f2c63', shoe: '#3563b5', pants: '#16181d' }, look);
  const g = new THREE.Group(), add = (m, p) => { p.add(m); return m; };
  const skin = tmat('#f4d6bf'), hairM = tmat(L.hair), jk = tmat(L.jacket), white = tmat('#ffffff'), black = tmat('#16181d'), shoeM = tmat(L.shoe), pantsM = tmat(L.pants);
  const legs = [-.24, .24].map(x => {
    const lg = new THREE.Group(); lg.position.set(x, .76, 0); g.add(lg);
    const leg = new THREE.Mesh(new THREE.BoxGeometry(.3, .55, .32), pantsM); leg.position.set(0, -.28, 0); add(leg, lg);
    const sh = new THREE.Mesh(new THREE.BoxGeometry(.38, .2, .56), shoeM); sh.position.set(0, -.56, .08); add(sh, lg);
    const sole = new THREE.Mesh(new THREE.BoxGeometry(.4, .08, .58), white); sole.position.set(0, -.7, .08); lg.add(sole);
    const ln = new THREE.Mesh(new THREE.BoxGeometry(.3, .03, .04), white); ln.position.set(0, -.47, .3); lg.add(ln);
    return lg;
  });
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, .95, .66), jk); body.position.y = 1.2; add(body, g);
  const hem = (y, c) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.03, .06, .69), c); m.position.y = y; g.add(m); };
  hem(.8, white); hem(.88, jk); hem(.94, white);
  [-1, 1].forEach(sd => {
    [0, .07].forEach(o => { const c = new THREE.Mesh(new THREE.BoxGeometry(.05, .42, .02), white); c.position.set(sd * (.14 + o), 1.47, .34); c.rotation.z = sd * .55; g.add(c); });
    const pk = new THREE.Mesh(new THREE.BoxGeometry(.04, .2, .02), white); pk.position.set(sd * .3, 1.05, .34); pk.rotation.z = -sd * .5; g.add(pk);
  });
  [1.42, 1.27, 1.12, .97].forEach(y => { const b = new THREE.Mesh(new THREE.SphereGeometry(.045, 6, 4), white); b.position.set(0, y, .34); g.add(b); });
  const arms = [-1, 1].map(sd => {
    const ag = new THREE.Group(); ag.position.set(sd * .62, 1.52, 0); ag.rotation.z = sd * .1; g.add(ag);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.28, .72, .32), white); arm.position.set(0, -.34, 0); add(arm, ag);
    [-.68, -.74].forEach(y => { const c = new THREE.Mesh(new THREE.BoxGeometry(.3, .04, .34), jk); c.position.set(0, y, 0); ag.add(c); });
    const cw = new THREE.Mesh(new THREE.BoxGeometry(.3, .03, .34), white); cw.position.set(0, -.71, 0); ag.add(cw);
    const hand = new THREE.Mesh(new THREE.IcosahedronGeometry(.17, 0), skin); hand.position.set(.02 * sd, -.84, .02); ag.add(hand);
    return ag;
  });
  const HY = 2.45;
  const head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.35, 1.35, 4, 4, 4), skin);
  { const p = head.geometry.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const n = v.clone().normalize(); v.lerp(n.multiplyScalar(.82), .5); p.setXYZ(i, v.x, v.y, v.z); }
    head.geometry.computeVertexNormals(); }
  head.position.y = HY; add(head, g);
  [-1, 1].forEach(sd => { const ear = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), skin); ear.scale.set(.6, 1, .9); ear.position.set(sd * .78, HY - .05, -.05); g.add(ear); });
  const dotM = new THREE.MeshLambertMaterial({ map: dotTex(L.side, L.dot) });
  const sideH = new THREE.Mesh(new THREE.BoxGeometry(1.5, .8, 1.12, 2, 1, 2), dotM); sideH.position.set(0, HY + .36, -.12); g.add(sideH);
  { const p = sideH.geometry.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getY(i) > 0) p.setX(i, p.getX(i) * .96); } }
  const backGeo = head.geometry.clone();
  { const p = backGeo.attributes.position; for (let i = 0; i < p.count; i++) { if (p.getZ(i) > -.05) p.setZ(i, -.05); if (p.getY(i) < -.38) p.setY(i, -.38); } backGeo.computeVertexNormals(); }
  const nape = new THREE.Mesh(backGeo, dotM); nape.scale.set(1.03, 1.02, 1.05); nape.position.set(0, HY + .01, 0); g.add(nape);
  const top = new THREE.Mesh(new THREE.IcosahedronGeometry(.9, 1), hairM); top.scale.set(1.05, .6, .95); top.position.set(0, HY + .9, -.02); add(top, g);
  [[-.45, .95, .3, .35], [0, 1.02, .38, .38], [.42, .95, .3, .34], [-.25, 1.05, -.2, .36], [.3, 1.05, -.15, .36], [-.6, .82, -.35, .3], [.6, .82, -.35, .3], [0, .92, -.55, .32]].forEach(([x, y, z, r], i) => {
    const t = new THREE.Mesh(new THREE.ConeGeometry(r * .6, r * 1.6, 5), hairM);
    t.position.set(x * 1.05, HY + y + .3, z * 1.05); t.rotation.set(-1.1 + (z < 0 ? .4 : 0), i * .7, x * .7); add(t, g);
  });
  const fringe = new THREE.Mesh(new THREE.ConeGeometry(.08, .45, 4), hairM); fringe.position.set(.12, HY + .48, .62); fringe.rotation.set(.9, 0, -.5); g.add(fringe);
  const FZ0 = .7, cheek = tmat('#efb2aa');
  [-.32, .32].forEach(x => {
    const brow = new THREE.Mesh(new THREE.BoxGeometry(.26, .07, .05), black); brow.position.set(x, HY + .33, FZ0 + .02); g.add(brow);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(.25, .045, 6, 18), black); ring.position.set(x, HY + .02, FZ0 + .08); g.add(ring);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.075, 8, 6), black); eye.scale.set(.85, 1.3, .5); eye.position.set(x, HY + .02, FZ0 + .02); g.add(eye);
    const hl = new THREE.Mesh(new THREE.SphereGeometry(.022, 6, 4), white); hl.position.set(x + .02, HY + .07, FZ0 + .06); g.add(hl);
    const ch = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), cheek); ch.scale.set(1, .6, .2); ch.position.set(x * 1.45, HY - .2, FZ0 - .02); g.add(ch);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(.04, .04, .8), black); arm.position.set(x * 2.3, HY + .05, FZ0 - .3); g.add(arm);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(.16, .04, .04), black); bridge.position.set(0, HY + .05, FZ0 + .08); g.add(bridge);
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(.1, .025, 4, 10, Math.PI), black); mouth.rotation.z = Math.PI; mouth.position.set(.05, HY - .27, FZ0 + .01); g.add(mouth);
  if (L.girl) {   // 여학생: 교복 치마 + 긴 머리(또는 묶은 머리)
    const sk = tmat(L.skirt || '#2b3a63'), skirt = new THREE.Mesh(new THREE.CylinderGeometry(.56, .7, .42, 8), sk); skirt.position.y = .66; g.add(skirt);
    const pl = tmat('#ffffff'); [-.3, 0, .3].forEach(x => { const ln = new THREE.Mesh(new THREE.BoxGeometry(.03, .42, .02), pl); ln.position.set(x, .66, .62); g.add(ln); });
    if (L.pony) { const t = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.1, 6), hairM); t.position.set(0, HY + .15, -.85); t.rotation.x = -.35; g.add(t);
      const tie = new THREE.Mesh(new THREE.TorusGeometry(.14, .05, 5, 10), tmat(L.tie || '#e0413a')); tie.position.set(0, HY + .55, -.72); g.add(tie); }
    else { const back = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, .32), hairM); back.position.set(0, HY - .25, -.62); g.add(back);
      [-1, 1].forEach(sd => { const sh = new THREE.Mesh(new THREE.BoxGeometry(.22, 1.0, .9), hairM); sh.position.set(sd * .74, HY - .1, -.1); g.add(sh); }); }
    if (L.pin) { const pin = new THREE.Mesh(new THREE.BoxGeometry(.3, .08, .06), tmat(L.pin)); pin.position.set(.42, HY + .5, .58); pin.rotation.z = .3; g.add(pin); }
  }
  return { g, legs, arms };
}
// 같은 재료끼리 합치기 (그리기 횟수 줄이기)
function mergeInto(parent, meshes, frame) {
  frame.updateMatrixWorld(true); const inv = frame.matrixWorld.clone().invert(), by = new Map();
  meshes.forEach(m => { m.updateMatrixWorld(true); let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    geo.applyMatrix4(inv.clone().multiply(m.matrixWorld)); Object.keys(geo.attributes).forEach(k => { if (!["position", "normal", "uv"].includes(k)) geo.deleteAttribute(k); });
    if (!by.has(m.material)) by.set(m.material, []); by.get(m.material).push(geo); });
  by.forEach((geos, mat) => parent.add(new THREE.Mesh(mergeGeometries(geos), mat)));
}
const LOOKS = {
  vest: {},   // 파란 머리 (기본 태삼씨)
  varsity: { hair: '#7a1f2b', side: '#c97a86', dot: '#7a1f2b', jacket: '#5e1822', shoe: '#8a2433' },   // 자주 머리 태삼씨
  keeperA: { jacket: '#e2a72e', shoe: '#2f6fd6' },                                                      // 파랑팀 골키퍼 (노란 점퍼)
  keeperB: { hair: '#7a1f2b', side: '#c97a86', dot: '#7a1f2b', jacket: '#2f8f4a', shoe: '#8a2433' },  // 자주팀 골키퍼 (초록 점퍼)
  girl1: { girl: true, hair: '#2a211c', side: '#4a3a30', dot: '#2a211c', jacket: '#1f2c63', pants: '#2a2a33', shoe: '#3a3a44', pin: '#f28bb0' },
  girl2: { girl: true, pony: true, hair: '#3b2a20', side: '#6a5040', dot: '#3b2a20', jacket: '#1f2c63', pants: '#f0d2bd', shoe: '#2f2f38', tie: '#f2b81f' },
  girl3: { girl: true, hair: '#1d1a1a', side: '#3a3434', dot: '#1d1a1a', jacket: '#5e1822', skirt: '#3a2a2e', pants: '#2a2a33', shoe: '#8a2433' },
  girl4: { girl: true, pony: true, hair: '#5a3a28', side: '#8a6450', dot: '#5a3a28', jacket: '#e9e1cf', skirt: '#2b3a63', pants: '#f0d2bd', shoe: '#3563b5', tie: '#2f7be0' },   // 크림색 카디건
};
const PROTO = {};
function protoOf(kind) {
  if (PROTO[kind]) return PROTO[kind];
  const { g, legs, arms } = makeTaesamRaw(LOOKS[kind] || {}), P = new THREE.Group(), up = new THREE.Group(); up.name = "UP"; P.add(up);
  const inLimb = o => { for (let p = o.parent; p; p = p.parent) if (legs.includes(p) || arms.includes(p)) return true; return false; };
  const stat = []; g.traverse(o => { if (o.isMesh && !inLimb(o)) stat.push(o); }); mergeInto(up, stat, g);
  legs.forEach((lg, i) => { const n = new THREE.Group(); n.name = "L" + i; n.position.copy(lg.position); const ms = []; lg.traverse(o => o.isMesh && ms.push(o)); mergeInto(n, ms, lg); P.add(n); });
  arms.forEach((ag, i) => { const n = new THREE.Group(); n.name = "A" + i; n.position.copy(ag.position); n.rotation.copy(ag.rotation); const ms = []; ag.traverse(o => o.isMesh && ms.push(o)); mergeInto(n, ms, ag); up.add(n); });
  return PROTO[kind] = P;
}
const PERSON = .25;   // 사람 크기 (작게)
function makeStudent(kind, scale = PERSON) {
  const g = protoOf(kind).clone();
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.scale.setScalar(scale);
  g.userData = { up: g.getObjectByName("UP"), legs: [g.getObjectByName("L0"), g.getObjectByName("L1")], arms: [g.getObjectByName("A0"), g.getObjectByName("A1")] };
  scene.add(g); return g;
}
function swing(g, sw, amp) { const u = g.userData; u.legs[0].rotation.x = sw * amp; u.legs[1].rotation.x = -sw * amp; u.arms[0].rotation.x = -sw * amp * .8; u.arms[1].rotation.x = sw * amp * .8; }
function moveTo(g, tx, tz, sp, dt) {   // 목표로 걸어가며 그쪽을 바라봄; 움직였으면 true
  const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
  if (d < .05) return false;
  const st = Math.min(d, sp * dt); g.position.x += dx / d * st; g.position.z += dz / d * st;
  const want = Math.atan2(dx, dz); let a = want - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 10);
  return true;
}
const faceTo = (g, x, z, dt) => { let a = Math.atan2(x - g.position.x, z - g.position.z) - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 6); };

/* ---------- 운동장 축구 · 농구장 농구 · 족구장 족구 ---------- */
const ballMat = lam("#ffffff"), ballGeo = new THREE.IcosahedronGeometry(.13, 1);
function mkBall(col) { const b = new THREE.Mesh(ballGeo, col ? lam(col) : ballMat); b.castShadow = true; scene.add(b); return b; }
const rand = (a, b) => a + Math.random() * (b - a);
// 축구: 파랑팀 vs 자주팀 4명씩
const SOC = { ball: mkBall(), from: new THREE.Vector3(FX, .13, FZ), to: new THREE.Vector3(FX, .13, FZ), t: 1, dur: 1, h: 0, players: [] };
[[-9.2, -2.8], [-9.2, 2.8], [-4.6, -4.5], [-3.5, 4.5], [9.2, -2.8], [9.2, 2.8], [4.6, -4.5], [3.5, 4.5]].forEach(([dx, dz], i) => {
  const team = i < 4 ? 0 : 1, g = makeStudent(team ? "varsity" : "vest");
  g.position.set(FX + dx, 0, FZ + dz); SOC.players.push({ g, team, home: [FX + dx, FZ + dz], kick: 0, ph: i });
});
// 골키퍼 한 명씩 (파랑팀은 왼쪽 골대, 자주팀은 오른쪽 골대를 지킴)
[0, 1].forEach(team => { const gx = FX + (team ? 12.9 : -12.9), g = makeStudent(team ? "keeperB" : "keeperA");
  g.position.set(gx, 0, FZ); g.rotation.y = team ? -Math.PI / 2 : Math.PI / 2; SOC.players.push({ g, team, gk: true, home: [gx, FZ], kick: 0, ph: 9 + team }); });
// 농구: 2대2
const BC = COURT.basket, HOOPS = [[BC[0] - 4.35, BC[1]], [BC[0] + 4.35, BC[1]]];
HOOPS.forEach(([x, z], s) => { const r = new THREE.Mesh(new THREE.TorusGeometry(.26, .03, 6, 16), lam("#e5602a")); r.rotation.x = Math.PI / 2; r.position.set(x + (s ? -.18 : .18), 1.55, z); scene.add(r); });
const BAS = { ball: mkBall("#e5762f"), carrier: 0, target: 1, phase: "drib", t: 0, from: new THREE.Vector3(), players: [] };
[[-2, -1], [-1.5, 1.2], [2, -1], [1.5, 1.2]].forEach(([dx, dz], i) => { const g = makeStudent(i % 2 ? "varsity" : "vest"); g.position.set(BC[0] + dx, 0, BC[1] + dz); BAS.players.push({ g, ph: i, aim: [BC[0] + dx, BC[1] + dz] }); });
// 족구: 가운데 네트, 2대2
const JC = COURT.foot;
{ const net = canvasTex(1, 4.6, (g, c) => { g.strokeStyle = "rgba(255,255,255,.9)"; g.lineWidth = 2; for (let y = 0; y < c.height; y += 8) { g.beginPath(); g.moveTo(0, y); g.lineTo(c.width, y); g.stroke(); } for (let x = 0; x < c.width; x += 8) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, c.height); g.stroke(); } g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, 5); });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, .45), new THREE.MeshBasicMaterial({ map: net, transparent: true, side: THREE.DoubleSide })); m.rotation.y = Math.PI / 2; m.position.set(JC[0], .42, JC[1]); scene.add(m);
  [-2.35, 2.35].forEach(dz => box(.06, .7, .06, lam("#e9e9e9"), JC[0], .35, JC[1] + dz)); }
const JOK = { ball: mkBall("#f2d24a"), from: new THREE.Vector3(), to: new THREE.Vector3(JC[0] - 2.5, .13, JC[1]), t: 1, dur: 1.2, side: 0, players: [] };
[[-2.6, -1.1], [-2.6, 1.1], [2.6, -1.1], [2.6, 1.1]].forEach(([dx, dz], i) => { const g = makeStudent(i < 2 ? "vest" : "varsity"); g.position.set(JC[0] + dx, 0, JC[1] + dz); g.rotation.y = i < 2 ? Math.PI / 2 : -Math.PI / 2; JOK.players.push({ g, side: i < 2 ? 0 : 1, home: [JC[0] + dx, JC[1] + dz], kick: 0, ph: i }); });

function updateGames(t, dt) {
  // 축구
  const S = SOC; S.t = Math.min(1, S.t + dt / S.dur);
  const e = 1 - Math.pow(1 - S.t, 2); S.ball.position.lerpVectors(S.from, S.to, e); S.ball.position.y = .13 + Math.sin(Math.PI * S.t) * S.h;
  S.ball.rotation.x += dt * 8 * (1 - S.t);
  const bx = S.ball.position.x, bz = S.ball.position.z;
  const near = [0, 1].map(tm => S.players.filter(p => p.team === tm && (!p.gk || Math.hypot(bx - p.home[0], bz - p.home[1]) < 3.2)).reduce((a, p) => (Math.hypot(p.g.position.x - bx, p.g.position.z - bz) < Math.hypot(a.g.position.x - bx, a.g.position.z - bz) ? p : a)));
  if (S.t >= 1) {   // 공에 가장 가까운 선수가 찬다
    const k = [...near].sort((a, b) => Math.hypot(a.g.position.x - bx, a.g.position.z - bz) - Math.hypot(b.g.position.x - bx, b.g.position.z - bz))[0];
    if (Math.hypot(k.g.position.x - bx, k.g.position.z - bz) < .6) {
      k.kick = .35; const goal = k.team ? FX - 13 : FX + 13, shoot = Math.random() < .2;
      const tx = shoot ? goal : THREE.MathUtils.clamp(bx + (k.team ? -1 : 1) * rand(2, 5.5), FX - 13, FX + 13), tz = shoot ? FZ + rand(-1, 1) : THREE.MathUtils.clamp(bz + rand(-3.5, 3.5), FZ - 6.5, FZ + 6.5);
      S.from.set(bx, .13, bz); S.to.set(tx, .13, tz); S.dur = Math.max(.6, Math.hypot(tx - bx, tz - bz) / 6); S.h = shoot ? .5 : rand(0, .35); S.t = 0;
      if (shoot) setTimeout(() => { S.from.copy(S.ball.position).setY(.13); S.to.set(FX, .13, FZ); S.dur = 1.6; S.h = .6; S.t = 0; }, S.dur * 1000 + 600);   // 골 뒤 다시 가운데로
    }
  }
  S.players.forEach(p => {
    let chase = near[p.team] === p, tx = chase ? bx : p.home[0] * .55 + bx * .45, tz = chase ? bz : p.home[1] * .55 + bz * .45;
    if (p.gk) {   // 골키퍼: 골라인에서 공 따라 좌우로, 공이 골대 가까이 오면 막으러 나감
      const close = Math.hypot(bx - p.home[0], bz - p.home[1]) < 3.2; chase = chase && close;
      tx = chase ? bx : p.home[0]; tz = chase ? bz : THREE.MathUtils.clamp(bz, FZ - 1.3, FZ + 1.3);
      p.g.userData.arms[0].rotation.z = -.75; p.g.userData.arms[1].rotation.z = .75;   // 팔 벌리기
    }
    const mv = moveTo(p.g, tx, tz, chase ? 2.6 : (p.gk ? 2.2 : 1.8), dt); if (!mv) faceTo(p.g, bx, bz, dt);
    p.kick = Math.max(0, p.kick - dt);
    if (p.kick > 0) { const k = Math.sin((1 - p.kick / .35) * Math.PI); p.g.userData.legs[1].rotation.x = -k * 1.3; p.g.userData.legs[0].rotation.x = 0; }
    else swing(p.g, mv ? Math.sin(t * 14 + p.ph) : 0, .8);
  });
  // 농구
  const B = BAS, c = B.players[B.carrier].g; B.t += dt;
  const hoop = HOOPS[B.target];
  if (B.phase === "drib") {
    const sx = hoop[0] + (B.target ? -1.6 : 1.6), sz = hoop[1] + Math.sin(t * .7 + B.carrier) * 1.2;
    const mv = moveTo(c, sx, sz, 1.5, dt); swing(c, mv ? Math.sin(t * 12) : 0, .6);
    const hand = new THREE.Vector3(.3, 0, .3).applyAxisAngle(new THREE.Vector3(0, 1, 0), c.rotation.y).add(c.position);
    B.ball.position.set(hand.x, .13 + Math.abs(Math.sin(t * 7)) * .3, hand.z);
    if (!mv && B.t > 1.2) { B.phase = "shoot"; B.t = 0; B.from.copy(B.ball.position); faceTo(c, hoop[0], hoop[1], 1); c.userData.arms.forEach(a => a.rotation.x = -2.6); }
  } else if (B.phase === "shoot") {
    const k = Math.min(1, B.t / .9), hx = hoop[0] + (B.target ? -.18 : .18);
    B.ball.position.set(B.from.x + (hx - B.from.x) * k, B.from.y + (1.55 - B.from.y) * k + Math.sin(Math.PI * k) * 1.1, B.from.z + (hoop[1] - B.from.z) * k);
    if (k >= 1) { B.phase = "drop"; B.t = 0; c.userData.arms.forEach(a => a.rotation.x = 0); }
  } else {
    const k = Math.min(1, B.t / .5); B.ball.position.y = 1.55 - 1.42 * k * k;
    if (k >= 1) { // 가장 가까운 선수가 잡고 반대편으로
      const bp = B.ball.position; let best = 0, bd = 1e9; B.players.forEach((p, i) => { const d = Math.hypot(p.g.position.x - bp.x, p.g.position.z - bp.z); if (d < bd) { bd = d; best = i; } });
      B.carrier = best; B.target = 1 - B.target; B.phase = "drib"; B.t = 0;
    }
  }
  B.players.forEach((p, i) => { if (i === B.carrier && B.phase === "drib") return;
    const bp = B.ball.position, tx = B.phase === "drop" ? bp.x + (i % 2 ? .4 : -.4) : p.aim[0] * .5 + bp.x * .5, tz = B.phase === "drop" ? bp.z + (i < 2 ? .4 : -.4) : p.aim[1] * .5 + bp.z * .5;
    const mv = moveTo(p.g, tx, tz, 1.6, dt); if (!mv) faceTo(p.g, bp.x, bp.z, dt); if (!(i === B.carrier && B.phase !== "drib")) swing(p.g, mv ? Math.sin(t * 12 + i) : 0, .6); });
  // 족구
  const J = JOK; J.t = Math.min(1, J.t + dt / J.dur);
  J.ball.position.lerpVectors(J.from, J.to, J.t); J.ball.position.y = .13 + Math.sin(Math.PI * J.t) * 1.5;
  const recv = J.players.filter(p => p.side === J.side).reduce((a, p) => (p.g.position.distanceTo(J.to) < a.g.position.distanceTo(J.to) ? p : a));
  J.players.forEach(p => {
    const tx = p === recv ? J.to.x + (p.side ? .25 : -.25) : p.home[0], tz = p === recv ? J.to.z : p.home[1];
    const mv = moveTo(p.g, tx, tz, 2, dt); if (!mv) faceTo(p.g, JC[0], p.g.position.z, dt);
    p.kick = Math.max(0, p.kick - dt);
    if (p.kick > 0) { const k = Math.sin((1 - p.kick / .35) * Math.PI); p.g.userData.legs[1].rotation.x = -k * 1.5; }
    else swing(p.g, mv ? Math.sin(t * 12 + p.ph) : 0, .6);
  });
  if (J.t >= 1) {   // 받은 사람이 발로 차서 네트 너머로
    recv.kick = .35; J.from.copy(J.to); J.side = 1 - J.side;
    J.to.set(JC[0] + (J.side ? rand(1.2, 3.6) : -rand(1.2, 3.6)), .13, JC[1] + rand(-1.8, 1.8)); J.dur = rand(1, 1.4); J.t = 0;
  }
}

const frontOf = (b, off = 1.4) => { // 건물 정문 앞 지점(운동장 쪽)
  const B = buildings[b], v = new THREE.Vector3(0, 0, B.levels[0].dep / 2 + off); B.grp.localToWorld(v); return v;
};
// 경로: 트랙 돌기 / 앞마당 가로지르기 / 건물 ↔ 운동장 / 농구장에서 서성이기
function addRunner(i) {
  const g = makeStudent(i % 3 ? "varsity" : "vest");
  people.push({ g, kind: "track", a: i * 1.3, speed: 0.11 + (i % 3) * 0.025, rx: 13.2 + (i % 2) * .4, rz: 7 + (i % 2) * .3 });
}
function addWalker(from, to, i) {
  const g = makeStudent(i % 3 === 2 ? "varsity" : "vest");
  people.push({ g, kind: "line", from, to, t: (i * 0.37) % 1, dir: i % 2 ? 1 : -1, speed: 0.035 + (i % 4) * 0.008, side: (i % 3 - 1) * 0.5 });
}
function addIdler(x, z, i) {
  const g = makeStudent(i % 2 ? "varsity" : "vest");
  g.position.set(x, heightAt(x, z), z); g.rotation.y = i * 1.7;
  people.push({ g, kind: "idle", base: [x, z], ph: i });
}
const P = (x, z) => new THREE.Vector3(x, 0, z);
[[new THREE.Vector3(-4, 2.4, -10.9), new THREE.Vector3(22, 2.4, -10.9)], [new THREE.Vector3(-3, 2.4, -9.6), new THREE.Vector3(21, 2.4, -9.6)], [new THREE.Vector3(-22.3, 2.4, -12), new THREE.Vector3(-22.3, 2.4, 9.6)], [new THREE.Vector3(-10.7, 0, -5.6), new THREE.Vector3(-10.7, 0, 7.6)]].forEach(([a, b], i) => { addWalker(a, b, i); addWalker(a, b, i + 3); });
const TS = frontOf("태성관"), JU = frontOf("정의관"), CT = P(FX, -3.6);
[[P(-14, 17.7), P(19, 17.7)], [P(-1.6, 11.6), P(-6, 17.7)], [P(26.5, 16), P(26.5, -1.4)], [P(-2, 11.6), P(16, 11.6)], [P(21, 9), P(21, -1.9)], [new THREE.Vector3(21, 0, -2), new THREE.Vector3(21, 2.4, -6.8)], [new THREE.Vector3(-8.1, 0, -4.2), new THREE.Vector3(-8.1, 2.4, -6.8)], [new THREE.Vector3(-8.1, 2.4, -7), new THREE.Vector3(-8.1, 2.4, -16.1)], [new THREE.Vector3(-9, 2.4, -17.2), new THREE.Vector3(-11.05, 2.4, -17.2)], [new THREE.Vector3(-22.3, 2.4, 9.6), new THREE.Vector3(-27, 2.4, 9.6)], [new THREE.Vector3(-27.6, 2.4, 9.6), new THREE.Vector3(-32.6, 2.4, 9.6)], [new THREE.Vector3(-32.6, 2.4, 9.6), new THREE.Vector3(-32.6, 2.4, -12)], [new THREE.Vector3(-30.4, -5, 30), new THREE.Vector3(-32.4, 1.4, 12.6)]].forEach(([a, b], i) => addWalker(a, b, i + 7));
// 정의관 옆 통로로 강당 오가기, 태성관 옆으로 중학교 오가기
addWalker(new THREE.Vector3(-17.2, 2.4, 9.65), new THREE.Vector3(-11.6, 0, 9.65), 14); addWalker(P(-9, 9.65), P(-9, 17.5), 12); addWalker(new THREE.Vector3(26.5, 2.4, -9), new THREE.Vector3(26.5, 2.4, -29.5), 13);
// 교문에서 언덕길을 따라 오르내리는 학생들
for (let i = 0; i < 6; i++) { const g = makeStudent(i % 2 ? "vest" : "varsity"); people.push({ g, kind: "road", u: i / 6, dir: i % 2 ? 1 : -1, speed: .012 + (i % 3) * .003, side: (i % 2 ? .6 : -.6) }); }
[[-10.4, 17.4], [0.8, 17.4], [18.2, 17.6], [7.2, 17.2], [1.6, -9.6], [5.4, -9.4], [-1, -6.6], [9.4, -6.7]].forEach(([x, z], i) => addIdler(x, z, i));

const tmpV = new THREE.Vector3(), tmpV2 = new THREE.Vector3();
/* ---------- 선생님들 (졸업앨범 사진을 한 분씩 보고 얼굴형·머리 모양과 숱·가르마·눈 크기·입·귀걸이·안경테·옷 색을 옮긴 캐릭터, 이름 없음) ---------- */
// 모양은 데이터/선생님_캐릭터.csv → build.py → TEACHERS. 몇 분은 스탠드에 앉고, 몇 분은 서서 이야기, 나머지는 산책하다 멈춰 둘러보거나 손을 흔든다.
const TEACH_MAT = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
const TEACH_SMOOTH = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1f18 });   // 얼굴(매끈하게)
function mergeColored(parent, meshes, frame) {
  frame.updateMatrixWorld(true); const inv = frame.matrixWorld.clone().invert(), by = { f: [], s: [] }, col = new THREE.Color();
  meshes.forEach(m => { m.updateMatrixWorld(true); const geo = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone());
    geo.applyMatrix4(inv.clone().multiply(m.matrixWorld)); Object.keys(geo.attributes).forEach(k => { if (!["position", "normal"].includes(k)) geo.deleteAttribute(k); });
    col.set(m.userData.c); const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3);
    geo.setAttribute("color", new THREE.BufferAttribute(a, 3)); by[m.userData.smooth ? "s" : "f"].push(geo); });
  if (by.f.length) parent.add(new THREE.Mesh(mergeGeometries(by.f), TEACH_MAT));
  if (by.s.length) parent.add(new THREE.Mesh(mergeGeometries(by.s), TEACH_SMOOTH));
}
const NECK = 1.72;
// 얼굴: 화보풍으로 새로 그린 얼굴(실제 얼굴과 무관한 눈·코·입) 그림표(assets/teachers.webp, 한 칸 = 한 분)를 옆선대로 부풀린 머리 앞면에 입힘. 뒷면은 머리색
const FACE_TEX = new THREE.TextureLoader().load("assets/teachers.webp"); FACE_TEX.colorSpace = THREE.SRGBColorSpace; FACE_TEX.anisotropy = 8;
const FACE_MAT = new THREE.MeshLambertMaterial({ map: FACE_TEX, alphaTest: .5, emissive: "#ffffff", emissiveMap: FACE_TEX, emissiveIntensity: .16 });
const HAIR_MAT = TEACH_SMOOTH.clone(); HAIR_MAT.side = THREE.DoubleSide;   // 긴 머리는 목 뒤로도 보임
function teacherHead(T, idx) {
  const K = T.k, S = K.s, R = S.length, N = 20, TOP = 1.9, CH = .06, front = [], uv = [], fi = [], back = [], bc = [], bi = [];
  const hc = new THREE.Color(K.hc).multiplyScalar(.72), sc = new THREE.Color(K.sk).multiplyScalar(.93), cu = idx % 12, cv = Math.floor(idx / 12), long = K.b < CH - .08;
  const sup = (v, p) => Math.pow(Math.max(0, 1 - Math.pow(Math.abs(v), p)), 1 / p);
  for (let r = 0; r < R; r++) {
    const y = TOP + (K.b - TOP) * r / (R - 1), [l, q] = S[r], cx = (l + q) / 2, hw = Math.max(.01, (q - l) / 2);
    const v = (y - .98) / .94, low = y < .4 ? Math.min(1, (.4 - y) / .5) : 0;
    const zf = Math.max(.74 * sup(v, 2.4), low ? .44 + .1 * (1 - low) : 0) * (long || y > .2 ? 1 : 1), zb = Math.max(.7 * sup((y - 1.05) / .9, 2.3), long ? .42 : 0);
    for (let i = 0; i <= N; i++) {
      const a = (i / N - .5) * Math.PI, sx = Math.sin(a), cz = Math.pow(Math.max(0, Math.cos(a)), .8), x = cx + hw * sx;
      const nose = K.z * Math.exp(-((x - K.n[0]) ** 2) / .004 - ((y - K.n[1]) ** 2) / .012);
      front.push(x, y, zf * cz + nose); uv.push((cu + (x + .95) / 1.9) / 12, 1 - (cv + (1.95 - y) / 3.04) / 5);
      back.push(x, y, -zb * cz); const c = !long && "st".includes(T.h) && y < K.e - .42 ? sc : hc; bc.push(c.r, c.g, c.b);
      if (r < R - 1 && i < N) { const p = r * (N + 1) + i, d = p + N + 1; fi.push(p, d, p + 1, p + 1, d, d + 1); bi.push(p, p + 1, d, p + 1, d + 1, d); }
    }
  }
  const mk = (pos, ix, attr, name, size, mat) => { const G = new THREE.BufferGeometry(); G.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute(name, new THREE.Float32BufferAttribute(attr, size)); G.setIndex(ix); G.computeVertexNormals();
    if (mat === FACE_MAT) { const nn = G.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < nn.count; i++) { v.fromBufferAttribute(nn, i); v.z += .9; v.normalize(); nn.setXYZ(i, v.x, v.y, v.z); } }   // 볼·턱 그늘을 부드럽게
    return new THREE.Mesh(G, mat); };
  const out = [mk(front, fi, uv, "uv", 2, FACE_MAT), mk(back, bi, bc, "color", 3, long ? HAIR_MAT : TEACH_SMOOTH)];
  if (T.h === "t") { const pt = new THREE.Mesh(new THREE.SphereGeometry(.24, 10, 8), lam(K.hc)); pt.position.set(0, .55, -.72); pt.scale.set(1, 1.5, .8); out.push(pt); }   // 묶은 머리
  return out;
}
function makeTeacherRaw(T) {
  const g = new THREE.Group(), SKIN = T.k.sk, SHOE = "#3a2e28";
  const M = (geo, c, x, y, z, p = g) => { const m = new THREE.Mesh(geo, null); m.userData.c = c; m.position.set(x, y, z); p.add(m); return m; };
  const B = (w, h, d, c, x, y, z, p) => M(new THREE.BoxGeometry(w, h, d), c, x, y, z, p);
  // 다리·몸·팔
  const legs = [-.22, .22].map(x => { const lg = new THREE.Group(); lg.position.set(x, .76, 0); g.add(lg);
    B(.3, .58, .32, T.p, 0, -.29, 0, lg); B(.34, .16, .5, SHOE, 0, -.66, .08, lg); return lg; });
  B(1.0, .98, .64, T.j, 0, 1.22, 0);
  if (T.i !== T.j) {   // 정장·재킷: 안쪽 셔츠 V + 옷깃
    B(.34, .5, .03, T.i, 0, 1.45, .325);
    [-1, 1].forEach(sd => { const l = B(.12, .5, .04, T.j, sd * .2, 1.45, .335); l.rotation.z = sd * .38; });
    B(.06, .06, .03, "#e9e4da", -.02, 1.02, .335); B(.06, .06, .03, "#e9e4da", -.02, 1.14, .335);
  } else B(.5, .08, .66, T.j, 0, 1.69, 0);   // 니트·티셔츠 목둘레
  if (T.t) { B(.1, .42, .03, T.t, 0, 1.36, .35); B(.12, .08, .035, T.t, 0, 1.6, .35); }
  const arms = [-1, 1].map(sd => { const ag = new THREE.Group(); ag.position.set(sd * .62, 1.55, 0); ag.rotation.z = sd * .08; g.add(ag);
    B(.27, .74, .3, T.j, 0, -.35, 0, ag); M(new THREE.IcosahedronGeometry(.16, 1), SKIN, .02 * sd, -.82, .02, ag); return ag; });
  // 머리(목에서 돌아가도록 따로)
  const hg = new THREE.Group(); hg.position.y = NECK; g.add(hg);
  B(.32, .18, .3, SKIN, 0, .02, 0, hg);   // 목
  hg.userData.face = teacherHead(T, Math.max(0, TEACHERS.indexOf(T)));
  return { g, legs, arms, hg };
}
const TEACH_SCALE = .3;
function makeTeacher(T) {
  const { g, legs, arms, hg } = makeTeacherRaw(T), P = new THREE.Group(), up = new THREE.Group(); up.name = "UP"; P.add(up);
  const inPart = (o, parts) => { for (let p = o.parent; p; p = p.parent) if (parts.includes(p)) return true; return false; };
  const stat = []; g.traverse(o => { if (o.isMesh && !inPart(o, [...legs, ...arms, hg])) stat.push(o); }); mergeColored(up, stat, g);
  const part = (src, parent) => { const n = new THREE.Group(); n.position.copy(src.position); n.rotation.copy(src.rotation); const ms = []; src.traverse(o => o.isMesh && ms.push(o)); mergeColored(n, ms, src); parent.add(n); return n; };
  const L = legs.map(l => part(l, P)), A = arms.map(a => part(a, up)), HD = part(hg, up); HD.add(...hg.userData.face); HD.scale.setScalar(1.06);
  g.traverse(o => o.geometry?.dispose());
  P.traverse(o => { if (o.isMesh) o.castShadow = true; }); P.scale.setScalar(TEACH_SCALE);
  P.userData = { up, legs: L, arms: A, head: HD };
  scene.add(P); return P;
}
const staff = [];
{
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  // 스탠드 자리 (단상 양옆에 몇 분만)
  const SEATS = [[-4.2, 2], [-1.1, 3], [.2, 3], [2.6, 1], [8.6, 2], [9.7, 2], [14.4, 4], [17.2, 1]];
  // 서서 이야기하는 자리 (본관 앞길 가, 정의관 앞 산책로 벤치 옆)
  const TALK = [{ c: [15.2, 2.4, -11.4], n: 3 }, { c: [-9.6, 0, 1.4], n: 2 }];
  const WALKS = [[V(-4, 2.4, -10.3), V(22, 2.4, -10.3)], [V(-3, 2.4, -9.5), V(21, 2.4, -9.5)], [V(-10.7, 0, -5.4), V(-10.7, 0, 7.4)], [V(-13, 0, 18.4), V(19, 0, 18.4)],
    [V(0, 0, 15.2), V(20, 0, 15.2)], [V(-2, 0, 12.2), V(16, 0, 12.2)], [V(-22.3, 2.4, -11), V(-22.3, 2.4, 9)], [V(-27, 2.4, 9.6), V(-32.6, 2.4, 9.6)],
    [V(-32.6, 2.4, 9), V(-32.6, 2.4, -11)], [V(26.5, 0, 15), V(26.5, 0, -1)], [V(26.5, 2.4, -9), V(26.5, 2.4, -28)], [V(-8.1, 2.4, -7.5), V(-8.1, 2.4, -16)],
    [V(-9.4, 0, 9.65), V(-9.4, 0, 17)], [V(21, 0, 9), V(21, 0, -1.9)]];
  let si = 0, wi = 0, ri = 0; const talkers = [];
  TEACHERS.forEach((T, n) => {
    const g = makeTeacher(T), base = { g, ph: n * 1.37, timer: 3 + (n % 7), act: "look" };
    if (T.at === "sit" && si < SEATS.length) {
      const [x, k] = SEATS[si++]; g.position.set(x, 2.4 * (k + 1) / NT - .73 * TEACH_SCALE, -4.55 - k * TD - .02);
      g.userData.legs.forEach(l => l.rotation.x = -1.45); staff.push({ ...base, mode: "sit" });
    } else if (T.at === "talk") talkers.push(g);
    else if (ri < 2) staff.push({ ...base, mode: "road", u: .55, dir: -1, speed: .007, side: ri++ ? .38 : -.38, pair: true, state: "go" });   // 처음 두 분(교장·교감)은 교문 오르막을 나란히
    else { const [a, b] = WALKS[wi % WALKS.length], lap = Math.floor(wi / WALKS.length); wi++;
      staff.push({ ...base, mode: "walk", from: a, to: b, t: (n * .61) % 1, dir: n % 2 ? 1 : -1, speed: .2 + (n % 3) * .04, side: [-.45, .45, 0][lap % 3], state: "go" }); }
  });
  // 이야기 무리: 가운데를 보고 둘러섬
  let k = 0;
  TALK.forEach(({ c, n }, gi) => { for (let i = 0; i < n && k < talkers.length; i++, k++) {
    const a = i / n * Math.PI * 2 + gi, g = talkers[k], x = c[0] + Math.sin(a) * .42, z = c[2] + Math.cos(a) * .42;
    g.position.set(x, c[1], z); g.rotation.y = Math.atan2(c[0] - x, c[2] - z);
    staff.push({ g, mode: "talk", ph: k * 2.1, idx: i, n, gi }); } });
}
const ACTS = ["look", "wave", "look", "stretch", "nod"];
function teacherPose(p, t, dt, moving) {
  const u = p.g.userData, [la, ra] = u.arms, H = u.head, sw = moving ? Math.sin(t * 7 + p.ph) : 0;
  if (p.mode !== "sit") { u.legs[0].rotation.x = sw * .5; u.legs[1].rotation.x = -sw * .5; }
  la.rotation.set(-sw * .4, 0, -.08); ra.rotation.set(sw * .4, 0, .08);
  H.rotation.set(0, 0, 0); u.up.position.y = moving ? Math.abs(sw) * .1 : 0; u.up.rotation.set(0, 0, 0);
  if (moving) { H.rotation.y = Math.sin(t * .5 + p.ph) * .3; return; }
  const a = p.act;
  if (a === "look") { H.rotation.y = Math.sin(t * 1.3 + p.ph) * .75; H.rotation.x = -.08; }
  if (a === "wave") { ra.rotation.z = 2.55 + Math.sin(t * 9) * .3; H.rotation.z = -.1; }
  if (a === "stretch") { la.rotation.z = -2.8; ra.rotation.z = 2.8; u.up.position.y = .06 + Math.sin(t * 2) * .04; }
  if (a === "nod") { H.rotation.x = Math.max(0, Math.sin(t * 4 + p.ph)) * .25; la.rotation.x = -.7; ra.rotation.x = -.7; la.rotation.z = .4; ra.rotation.z = -.4; }   // 손 모으고 끄덕끄덕
  if (a === "clap") { la.rotation.x = ra.rotation.x = -1.1; const c = .35 + Math.max(0, Math.sin(t * 13)) * .3; la.rotation.z = c; ra.rotation.z = -c; }
  if (a === "cheer") { la.rotation.z = -2.6 - Math.sin(t * 6) * .2; ra.rotation.z = 2.6 + Math.sin(t * 6) * .2; u.up.position.y = Math.abs(Math.sin(t * 6)) * .1; }
}
function updateStaff(t, dt) {
  staff.forEach(p => {
    const g = p.g, u = g.userData;
    if (p.mode === "talk") {   // 말하는 사람이 돌아가며 바뀜: 손짓·끄덕임·웃음
      teacherPose(p, t, dt, false);
      const speaker = Math.floor(t / 3.2 + p.gi * .7) % p.n;
      if (p.idx === speaker) { const [la, ra] = u.arms; ra.rotation.x = -.9 + Math.sin(t * 5 + p.ph) * .35; ra.rotation.z = -.25; la.rotation.x = -.4 + Math.sin(t * 3.7) * .2; u.head.rotation.y = Math.sin(t * .9 + p.ph) * .35; }
      else { u.head.rotation.x = Math.max(0, Math.sin(t * 2.5 + p.ph)) * .18; if (Math.sin(t * .37 + p.ph) > .93) u.up.position.y = Math.abs(Math.sin(t * 14)) * .05; }
      return;
    }
    p.timer -= dt;
    if (p.mode === "sit") {
      if (p.timer < 0) { p.act = ["look", "clap", "look", "cheer", "wave", "nod"][Math.floor(Math.random() * 6)]; p.timer = p.act === "look" ? 4 + Math.random() * 4 : 1.8 + Math.random() * 1.5; }
      teacherPose(p, t, dt, false); u.up.rotation.z = Math.sin(t * .7 + p.ph) * .03;
      if (p.act === "look" || p.act === "nod") { u.arms[0].rotation.set(-.55, 0, -.25); u.arms[1].rotation.set(-.55, 0, .25); }   // 무릎에 손
      return;
    }
    if (p.timer < 0) {
      if (p.state === "go") { p.state = "stop"; p.act = ACTS[Math.floor(Math.random() * ACTS.length)]; p.timer = 1.8 + Math.random() * 2.5; }
      else { p.state = "go"; p.timer = 5 + Math.random() * 9; if (!p.pair && Math.random() < .3) p.dir *= -1; }
    }
    const moving = p.state === "go";
    if (p.mode === "road") {
      if (moving) { p.u += p.dir * p.speed * dt; if (p.u > .97 || p.u < .03) { p.dir *= -1; p.u = Math.min(.97, Math.max(.03, p.u)); } }
      const q = roadCurve.getPointAt(p.u), tg = roadCurve.getTangentAt(p.u);
      g.position.set(q.x - tg.z * p.side, q.y + .05, q.z + tg.x * p.side); g.rotation.y = Math.atan2(tg.x * p.dir, tg.z * p.dir);
    } else {
      const len = Math.max(1, p.from.distanceTo(p.to));
      if (moving) { p.t += p.dir * p.speed * dt / len; if (p.t > 1) { p.t = 1; p.dir = -1; } if (p.t < 0) { p.t = 0; p.dir = 1; } }
      tmpV.lerpVectors(p.from, p.to, p.t); const d = tmpV2.subVectors(p.to, p.from).normalize();
      g.position.set(tmpV.x - d.z * p.side, tmpV.y, tmpV.z + d.x * p.side);
      const want = Math.atan2(d.x * p.dir, d.z * p.dir); let a = want - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 5);
    }
    teacherPose(p, t, dt, moving);
  });
}

function updatePeople(t, dt) {
  people.forEach(p => {
    const g = p.g; let moving = true;
    if (p.kind === "track") {
      p.a += p.speed * dt;
      const x = FX + Math.cos(p.a) * p.rx, z = FZ + Math.sin(p.a) * p.rz;
      g.position.set(x, 0, z);
      g.rotation.y = Math.atan2(-Math.sin(p.a) * p.rx, Math.cos(p.a) * p.rz);
    } else if (p.kind === "line") {
      p.t += p.dir * p.speed * dt / Math.max(1, p.from.distanceTo(p.to) / 10);
      if (p.t > 1) { p.t = 1; p.dir = -1; } if (p.t < 0) { p.t = 0; p.dir = 1; }
      tmpV.lerpVectors(p.from, p.to, p.t);
      const d = p.to.clone().sub(p.from).normalize(), side = new THREE.Vector3(-d.z, 0, d.x).multiplyScalar(p.side);
      g.position.copy(tmpV).add(side);
      g.rotation.y = Math.atan2(d.x * p.dir, d.z * p.dir);
    } else if (p.kind === "road") {
      p.u += p.dir * p.speed * dt; if (p.u > .98) { p.u = .98; p.dir = -1; } if (p.u < .02) { p.u = .02; p.dir = 1; }
      const q = roadCurve.getPointAt(p.u), tg = roadCurve.getTangentAt(p.u);
      g.position.set(q.x - tg.z * p.side, q.y + .05, q.z + tg.x * p.side);
      g.rotation.y = Math.atan2(tg.x * p.dir, tg.z * p.dir);
    } else { moving = false; g.rotation.y += Math.sin(t * .6 + p.ph) * .002; }
    const sw = moving ? Math.sin(t * (p.kind === "track" ? 14 : 9) + (p.ph || p.a || 0)) : 0;
    const u = g.userData, amp = p.kind === "track" ? .8 : .55;
    u.legs[0].rotation.x = sw * amp; u.legs[1].rotation.x = -sw * amp;
    u.arms[0].rotation.x = -sw * amp * .8; u.arms[1].rotation.x = sw * amp * .8;
    u.up.position.y = Math.abs(sw) * .15;
    if (!moving) u.up.rotation.z = Math.sin(t * 1.4 + p.ph) * .04;   // 서 있는 학생은 살짝 흔들흔들
  });
}

let hovered = null;
function setHover(lv) {
  if (hovered === lv) return;
  if (hovered) [2, 4].forEach(i => hovered.mats[i].emissive?.setHex(0));
  hovered = lv; if (lv) [2, 4].forEach(i => lv.mats[i].emissive?.setHex(0x26231a));
}
/* ---------- 계절 · 날씨 · 까치 · 개나리 ---------- */
// 중학교 쪽 개나리 울타리 (주차장 가장자리 · 중학교 앞)
const FORSY = [];
{ const row = (x0, z0, x1, z1, st = .9) => { const n = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / st)); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n + (rnd() - .5) * .3, z = z0 + (z1 - z0) * i / n + (rnd() - .5) * .3; if (!inPark(x, z)) FORSY.push([x, z]); } };
  row(-13.5, -28.9, -5.4, -28.9); row(21.4, -28.9, 25, -28.9); row(-5.4, -27.6, -5.4, -20.2); row(21.2, -27.6, 21.2, -20.2);
  row(-4.2, -19.1, 4, -19.1); row(7, -19.1, 20.2, -19.1); row(-14.2, -34.6, 25, -34.6, 1.1); }
const forsyIm = new THREE.InstancedMesh(FLORA.bush, LEAF(), FORSY.length * 2);
const FORSY_ITEMS = []; FORSY.forEach(([x, z]) => { for (let k = 0; k < 2; k++) FORSY_ITEMS.push([x + (k - .5) * .35, heightAt(x, z) + .32 + k * .1, z + (rnd() - .5) * .25, .85 + rnd() * .35, rnd() * 6]); });
forsyIm.castShadow = true; scene.add(forsyIm); BUSH_SNOW.push(snowCap(forsyIm));

// 계절별 색 (나무 · 꽃 · 개나리 · 땅 · 산)
const SEA = {
  spring: { name: "봄", cone: ["#6a9a4c", "#77a553", "#5f8f45"], round: ["#f7a8c6", "#ffc4da", "#9bc96a", "#f590b8", "#ffd2e2"], ginkgo: ["#e8e05a", "#f2d63c", "#dbe468"],   // 벚꽃 분홍 + 은행잎 연노랑
    flower: ["#ff4f98", "#ff86bd", "#f0388a"], forsy: ["#ffd51a", "#ffe23f", "#fbc80c"], ground: ["#cde39a", "#a3bf6c", "#b5c97f"], hill: ["#e7aac4", "#a9bf78", "#ecd76a", "#f0b9cf", "#b3c67f"], juni: "#46784f" },   // 산도 진달래 분홍 · 개나리 노랑
  summer: { name: "여름", cone: ["#4f7f3a", "#5a8a40", "#46733a"], round: ["#5e9a42", "#6aa64b", "#548e3c"], ginkgo: ["#6ea548", "#79ad50", "#64983f"],
    flower: ["#5f9a45", "#6aa64b", "#e8588f"], forsy: ["#6fa24a", "#7aac52", "#66984a"], ground: ["#a6cf74", "#78a552", "#8ab463"], hill: ["#7fa65a", "#8bb066", "#729c50", "#93b56e", "#7ba256"], juni: "#3d6d47" },
  autumn: { name: "가을", cone: ["#5a7f40", "#66884a", "#4f7438"], round: ["#d9562e", "#e98a2e", "#c9402c", "#e3b23c", "#b8552e"], ginkgo: ["#f2cc3e", "#f5d75a", "#e6b92e"],
    flower: ["#a8553a", "#b7683e", "#96503a"], forsy: ["#a8a54a", "#c2a640", "#9c9a48"], ground: ["#d3c98a", "#b59f5f", "#bfa96a"], hill: ["#c79a55", "#b9843f", "#a8853f", "#d0a660", "#b47a42"], juni: "#40694a" },
  winter: { name: "겨울", bare: true, cone: ["#4a6b45", "#56774f", "#43633f"], round: ["#8c7b69", "#7f705f", "#968572"], ginkgo: ["#8c7b69", "#7f705f", "#968572"],
    flower: ["#8a6a52", "#7d604a", "#94735a"], forsy: ["#8b7458", "#7d684f", "#93806a"], ground: ["#cdc5a6", "#aea585", "#b8af90"], hill: ["#a99f86", "#b3a990", "#9c937c", "#bab199", "#a49a82"], juni: "#3e644a" },
};
const WEATHER = {
  clear: { name: "맑음", sky: ["#8fbde3", "#cfe3ee", "#edf1de"], fog: "#e2ebe0", far: 270, hemi: 1.35, sun: 2.2, cloud: "#ffffff", clouds: 5 },
  cloud: { name: "구름", sky: ["#a9b6c1", "#d2d9de", "#e6e8e2"], fog: "#d9ddda", far: 250, hemi: 1.55, sun: 1.0, cloud: "#f3f4f5", clouds: 18 },
  rain: { name: "비", sky: ["#7c8792", "#a9b2b8", "#c8ccca"], fog: "#b7bec0", far: 190, hemi: 1.3, sun: .55, cloud: "#8f989f", clouds: 18 },
  snow: { name: "눈", sky: ["#a5c4da", "#d3e4ee", "#f1f5f6"], fog: "#e6eff3", far: 230, hemi: 1.75, sun: 1.9, gnd: "#c6d6e6", cloud: "#dfe4e8", clouds: 15 },
};
const hemiLight = scene.children.find(o => o.isHemisphereLight);

// 구름
const cloudMat = new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#666", flatShading: true, transparent: true, opacity: .93 });
const CLOUDS = [];
for (let i = 0; i < 18; i++) {
  const g = new THREE.Group(), n = 4 + (rnd() * 3 | 0);
  for (let k = 0; k < n; k++) { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), cloudMat); m.position.set((k - n / 2) * 2.3 + rnd(), rnd() * 1.3, (rnd() - .5) * 2.6); m.scale.setScalar(2.1 + rnd() * 1.7); g.add(m); }
  const a = rnd() * Math.PI * 2, r = 48 + rnd() * 70;
  g.position.set(Math.cos(a) * r, 30 + rnd() * 16, Math.sin(a) * r * .8 - 20); g.scale.y = .7; g.userData.v = .8 + rnd() * 1.2; scene.add(g); CLOUDS.push(g);
}
// 비 (빗줄기) · 눈 (눈송이)
const RAIN_N = 2400, rainPos = new Float32Array(RAIN_N * 6), rainD = [];
for (let i = 0; i < RAIN_N; i++) rainD.push([(rnd() - .5) * 120, rnd() * 55, (rnd() - .5) * 120]);
const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute("position", new THREE.BufferAttribute(rainPos, 3));
const rain = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: "#c9d5df", transparent: true, opacity: .6 })); rain.frustumCulled = false; scene.add(rain);
const SNOW_N = 800, snowPos = new Float32Array(SNOW_N * 3), snowD = [];
for (let i = 0; i < SNOW_N; i++) snowD.push([(rnd() - .5) * 120, rnd() * 50, (rnd() - .5) * 120, rnd() * 6]);
const snowGeo = new THREE.BufferGeometry(); snowGeo.setAttribute("position", new THREE.BufferAttribute(snowPos, 3));
const flake = (() => { const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); const gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(.5, "rgba(255,255,255,.8)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); return new THREE.CanvasTexture(c); })();
const snowPts = new THREE.Points(snowGeo, new THREE.PointsMaterial({ size: .5, map: flake, transparent: true, depthWrite: false })); snowPts.frustumCulled = false; scene.add(snowPts);
// 봄 벚꽃잎 · 가을 낙엽 (빙글빙글 돌며 날림)
const FALL_N = 350, FALL = new THREE.InstancedMesh(new THREE.CircleGeometry(.13, 5), new THREE.MeshLambertMaterial({ color: "#ffffff", side: THREE.DoubleSide }), FALL_N), fallD = [];
for (let i = 0; i < FALL_N; i++) fallD.push({ x: (rnd() - .5) * 90, y: rnd() * 34, z: (rnd() - .5) * 90, a: rnd() * 6, b: rnd() * 6, sp: .6 + rnd() * .8, w: .5 + rnd() });
FALL.frustumCulled = false; FALL.visible = false; scene.add(FALL);
const FALL_COL = { spring: ["#ffb7cf", "#ff9fbf", "#ffc9da", "#f78fb3"], autumn: ["#e07b2e", "#c9472f", "#e9b23a", "#a8553a", "#d9952f"] };
let fallKind = "";
// 여름 무지개 (학교 뒤 하늘)
const RAINBOW = new THREE.Group();
["#ff4d4d", "#ff9f40", "#ffe04d", "#5fd16a", "#4da3ff", "#5a62d6", "#a45ad6"].forEach((c, i) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(34 - i * 1.1, .58, 6, 80, Math.PI), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: .42, depthWrite: false, fog: false }));
  RAINBOW.add(m); });
RAINBOW.position.set(-6, -23, -85); RAINBOW.visible = false; scene.add(RAINBOW);

// 까치: 검은 머리·등, 흰 배·어깨, 길고 푸른빛 꼬리
const MAGPIES = [];
{ const blk = lam("#15181d"), blu = lam("#22385c"), wht = lam("#f6f6f2");
  const mk = () => { const g = new THREE.Group(), b = new THREE.Group(); g.add(b);
    const body = new THREE.Mesh(new THREE.SphereGeometry(.2, 8, 6), blk); body.scale.set(.95, .85, 1.6); b.add(body);
    const belly = new THREE.Mesh(new THREE.SphereGeometry(.17, 8, 6), wht); belly.scale.set(1.05, .75, 1.05); belly.position.set(0, -.06, -.05); b.add(belly);
    const head = new THREE.Mesh(new THREE.SphereGeometry(.13, 8, 6), blk); head.position.set(0, .07, .34); b.add(head);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(.04, .15, 5), blk); beak.rotation.x = Math.PI / 2; beak.position.set(0, .06, .5); b.add(beak);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(.13, .03, .6), blu); tail.position.set(0, .02, -.58); tail.rotation.x = -.08; b.add(tail);
    const wings = [-1, 1].map(sd => { const p = new THREE.Group(); p.position.set(sd * .14, .08, .02); b.add(p);
      const w = new THREE.Mesh(new THREE.BoxGeometry(.52, .03, .3), blk); w.position.x = sd * .26; p.add(w);
      const s = new THREE.Mesh(new THREE.BoxGeometry(.22, .035, .13), wht); s.position.set(sd * .2, .004, .04); p.add(s);
      const tip = new THREE.Mesh(new THREE.BoxGeometry(.2, .032, .24), blu); tip.position.set(sd * .58, 0, -.02); p.add(tip); return p; });
    g.scale.setScalar(1.35); scene.add(g); return { g, b, wings }; };
  // [중심 x, z, 반지름, 높이, 빠르기, 처음 각도, 무리 안 간격]
  [[6, -12, 22, 13, .22, 0, 0], [6, -12, 22, 13, .22, .09, 1], [-18, -20, 14, 10, -.3, 2, 0], [16, -30, 16, 15, .26, 4, 0], [16, -30, 16, 15, .26, 4.1, 1], [-2, 6, 26, 11, -.18, 1, 0]]
    .forEach(([cx, cz, r, h, v, a0, side]) => MAGPIES.push({ ...mk(), cx, cz, r, h, v, a: a0, side, ph: rnd() * 10 })); }
const mp = new THREE.Vector3();
function updateMagpies(t, dt) {
  MAGPIES.forEach(M => { M.a += M.v * dt;
    const at = a => mp.set(M.cx + Math.cos(a) * (M.r + M.side * 1.6), M.h + Math.sin(a * 2 + M.ph) * 1.8 + M.side * .6, M.cz + Math.sin(a) * M.r * .75);
    at(M.a); M.g.position.copy(mp); at(M.a + Math.sign(M.v) * .05); M.g.lookAt(mp);
    const glide = Math.sin(t * .6 + M.ph) > .55, f = glide ? .12 : Math.sin(t * 15 + M.ph) * .75;
    M.wings[0].rotation.z = -f; M.wings[1].rotation.z = f; M.b.rotation.z = -Math.sign(M.v) * .25; M.b.position.y = glide ? 0 : Math.sin(t * 15 + M.ph) * .04; });
}

// 선택 상태 (처음엔 오늘 날짜의 계절, 맑음 · 이 기기에 기억)
const sky = (() => { try { const s = JSON.parse(localStorage.getItem("ts-sky2") || "{}"); return { season: SEA[s.season] ? s.season : "winter", weather: WEATHER[s.weather] ? s.weather : "snow" }; } catch { return { season: "winter", weather: "snow" }; } })();   // 기본: 눈 오는 겨울 (발표회 12월)
const SNOWC = new THREE.Color("#f3f6f8"), tc = new THREE.Color(), eul2 = new THREE.Color(), eul = new THREE.Euler();
function applySky() {
  const S = SEA[sky.season], W = WEATHER[sky.weather], snow = sky.weather === "snow", wet = sky.weather === "rain";
  const tint = (hex, k = .5) => { tc.set(hex); if (snow) tc.lerp(SNOWC, k); else if (wet) tc.multiplyScalar(.9); return tc; };
  // 하늘 · 안개 · 빛
  { const c = scene.background.image, g = c.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256); W.sky.forEach((s, i) => gr.addColorStop(i / 2, s)); g.fillStyle = gr; g.fillRect(0, 0, 2, 256); scene.background.needsUpdate = true; }
  scene.fog.color.set(W.fog); scene.fog.far = W.far; hemiLight.intensity = W.hemi; hemiLight.groundColor.set(W.gnd || "#a7b886"); sun.intensity = W.sun;
  cloudMat.color.set(W.cloud); cloudMat.emissive.set(sky.weather === "rain" ? "#222" : "#666"); CLOUDS.forEach((c, i) => c.visible = i < W.clouds);
  rain.visible = wet; snowPts.visible = snow;
  // 계절 날림: 봄 벚꽃잎 · 가을 낙엽 (비 올 땐 쉼), 여름 무지개 (맑음·구름)
  fallKind = !wet && (sky.season === "spring" || sky.season === "autumn") ? sky.season : ""; FALL.visible = !!fallKind;
  if (fallKind) { const C = FALL_COL[fallKind]; for (let i = 0; i < FALL_N; i++) FALL.setColorAt(i, tc.set(C[i % C.length])); FALL.instanceColor.needsUpdate = true; }
  RAINBOW.visible = sky.season === "summer" && (sky.weather === "clear" || sky.weather === "cloud");
  // 나무
  Object.entries(TREE_IMS).forEach(([k, T]) => { const cols = S[k], bare = S.bare && k !== "cone";
    T.im.geometry = bare ? FLORA.twig : TREE[k].geo; T.sn.geometry = bare ? FLORA.twigSnow : TREE[k].snow; T.sn.visible = snow;
    T.items.forEach(([x, y, z, s, ry, sy], i) => { const w = k === "ginkgo" ? .88 : 1; tm.compose(tp.set(x, y, z), tq.setFromEuler(eul.set(0, ry, 0)), ts.set(s * w, s * sy, s * w));
      T.im.setMatrixAt(i, tm); T.sn.setMatrixAt(i, tm); T.im.setColorAt(i, tint(cols[i % cols.length], bare ? .08 : .14)); });
    T.im.instanceMatrix.needsUpdate = true; T.sn.instanceMatrix.needsUpdate = true; T.im.instanceColor.needsUpdate = true; });
  // 진달래 · 개나리 · 향나무
  BUSH_SNOW.forEach(m => m.visible = snow);
  if (FLOWER_IM) {  for (let i = 0; i < FLOWER_IM.count; i++) FLOWER_IM.setColorAt(i, tint(S.bare ? ['#5c7350', '#526a48', '#667c58'][i % 3] : S.flower[i % 3], .12)); FLOWER_IM.instanceColor.needsUpdate = true; }
  FORSY_ITEMS.forEach(([x, y, z, s, ry], i) => { const f = S.bare ? .75 : 1; tm.compose(tp.set(x, y - (1 - f) * .2, z), tq.setFromEuler(eul.set(0, ry, 0)), ts.set(1.55 * s * f, 1.2 * s * f, 1.3 * s * f)); forsyIm.setMatrixAt(i, tm); forsyIm.setColorAt(i, tint(S.bare ? ['#6f7a55', '#64714c', '#78825e'][i % 3] : S.forsy[i % 3], .12)); });
  forsyIm.instanceMatrix.needsUpdate = true; forsyIm.instanceColor.needsUpdate = true;
  SNOWY.forEach(([m, c, k]) => { m.color.copy(c); if (snow) m.color.lerp(SNOWC, k); });
  JUNI.forEach(m => m.color.copy(tint(S.juni, .12))); JUNI_SNOW.forEach(m => m.visible = snow);
  // 땅 · 산
  { const geo = GROUND.geo, pos = geo.attributes.position, col = geo.attributes.color, G = snow ? ["#f3f5f7", "#e6ebef", "#edf1f4"] : S.ground, a = new THREE.Color(G[0]), b = new THREE.Color(G[1]), c = new THREE.Color(G[2]);
    if (wet) [a, b, c].forEach(x => x.multiplyScalar(.88));
    for (let i = 0; i < pos.count; i++) { const d = outsideDist(pos.getX(i), pos.getZ(i)); tc.copy(a).lerp(b, ss(0, 10, d)).lerp(c, ss(25, 70, d)); { const x = pos.getX(i), z = pos.getZ(i), n = .5 + .5 * Math.sin(x * .19 + 2 * Math.sin(z * .11)) * Math.cos(z * .17 + 1.4 * Math.sin(x * .09)); tc.multiplyScalar(1 + (n - .5) * (snow ? .045 : .13)); const st = 1 - ss(.62, .9, geo.attributes.normal.getY(i)); if (st > 0) tc.lerp(eul2.set(snow ? "#c9d0d3" : S.bare ? "#9a8a6c" : "#9c9a66"), st * .6); }
      col.setXYZ(i, tc.r, tc.g, tc.b); }
    col.needsUpdate = true; }
  { const mix = sky.season === "spring" ? [...S.cone, ...S.hill] : sky.season === "autumn" ? [...S.cone, ...S.round, ...S.hill] : S.cone; WOODS.userData.pts.forEach((p, i) => WOODS.setColorAt(i, tint(mix[p[4] * mix.length | 0], .42))); WOODS.instanceColor.needsUpdate = true; }
  HILLS.forEach((m, i) => m.material.color.set(snow ? ["#f8fbfd", "#f1f6fa", "#fafcfd", "#f4f8fb", "#f6f9fc"][i % 5] : S.hill[i % S.hill.length]).lerp(tc.set(S.ground[1]), snow ? 0 : .5));
  HILLS.forEach(m => m.material.emissive.set(snow ? '#4a5056' : '#101408'));
  SKY_UI.querySelectorAll("button[data-k]").forEach(b => b.classList.toggle("on", b.dataset.v === sky[b.dataset.k]));
}
const SKY_UI = el("b3-sky", `<button class="kart" data-kart>태슬라 타기</button><div role="group" aria-label="계절">${Object.entries(SEA).map(([k, s]) => `<button data-k="season" data-v="${k}">${s.name}</button>`).join("")}</div>`
  + `<div role="group" aria-label="날씨">${Object.entries(WEATHER).map(([k, w]) => `<button data-k="weather" data-v="${k}">${w.name}</button>`).join("")}</div>`);
SKY_UI.addEventListener("click", e => { const b = e.target.closest("button[data-k]"); if (!b) return; sky[b.dataset.k] = b.dataset.v; if (b.dataset.k === "season") sky.weather = b.dataset.v === "winter" ? "snow" : sky.weather === "snow" ? "clear" : sky.weather;   // 겨울은 눈이 기본
  try { localStorage.setItem("ts-sky2", JSON.stringify(sky)); } catch {} applySky(); });
["pointerdown", "wheel", "touchstart"].forEach(ev => SKY_UI.addEventListener(ev, e => e.stopPropagation()));
host.appendChild(SKY_UI);
applySky();
function updateSky(t, dt) {
  CLOUDS.forEach((c, i) => { c.visible = !KART.on && i < WEATHER[sky.weather].clouds && c.position.distanceTo(camera.position) > 28; c.position.x += c.userData.v * dt; if (c.position.x > 150) c.position.x = -150; });   // 카메라 가까운 구름은 숨김
  const T = controls.target;
  if (rain.visible) { for (let i = 0; i < RAIN_N; i++) { const d = rainD[i]; d[1] -= 42 * dt; if (d[1] < 0) d[1] += 55; const x = T.x + d[0], y = T.y - 6 + d[1], z = T.z + d[2], j = i * 6;
    rainPos[j] = x; rainPos[j + 1] = y; rainPos[j + 2] = z; rainPos[j + 3] = x + .12; rainPos[j + 4] = y - 1.1; rainPos[j + 5] = z + .08; } rainGeo.attributes.position.needsUpdate = true; }
  if (snowPts.visible) { for (let i = 0; i < SNOW_N; i++) { const d = snowD[i]; d[1] -= 2.4 * dt; if (d[1] < 0) d[1] += 50; const j = i * 3;
    snowPos[j] = T.x + d[0] + Math.sin(t * .8 + d[3]) * .8; snowPos[j + 1] = T.y - 6 + d[1]; snowPos[j + 2] = T.z + d[2] + Math.cos(t * .6 + d[3]) * .6; } snowGeo.attributes.position.needsUpdate = true; }
  if (FALL.visible) { const leaf = fallKind === "autumn", fs = leaf ? 1.4 : 1.1, sp = leaf ? 1.5 : 1.1;
    for (let i = 0; i < FALL_N; i++) { const d = fallD[i]; d.y -= d.sp * sp * dt; if (d.y < 0) d.y += 34; d.a += dt * d.w * 2.2; d.b += dt * d.w * 1.4;
      tm.compose(tp.set(T.x + d.x + Math.sin(t * .7 + d.a) * 1.4, T.y - 4 + d.y, T.z + d.z + Math.cos(t * .5 + d.b) * 1.1), tq.setFromEuler(eul.set(d.a, d.b, d.a * .5)), ts.set(fs, leaf ? fs * .7 : fs * .8, fs)); FALL.setMatrixAt(i, tm); }
    FALL.instanceMatrix.needsUpdate = true; }
  updateMagpies(t, dt);
}


/* ---------- 쉬운 조작: 버튼(돌리기 · 확대 · 처음으로) · 두 번 눌러 다가가기 · 캠퍼스 밖으로 안 나감 ---------- */
const NAV = el("b3-nav", `<button data-nav="left" aria-label="왼쪽으로 돌리기" title="왼쪽으로 돌리기">↺</button><button data-nav="in" aria-label="가까이" title="가까이">+</button><button data-nav="out" aria-label="멀리" title="멀리">−</button><button data-nav="right" aria-label="오른쪽으로 돌리기" title="오른쪽으로 돌리기">↻</button><button data-nav="home" aria-label="처음 화면" title="처음 화면">⌂</button>`);
host.appendChild(NAV);
let navHold = null;
const navStop = () => { navHold = null; };
NAV.addEventListener("pointerdown", e => { e.stopPropagation(); const b = e.target.closest("button"); if (!b) return; e.preventDefault();
  if (b.dataset.nav === "home") { if (focus) setFocus(null); else flyTo(home().pos.clone(), home().tgt.clone()); return; }
  tween = null; navHold = b.dataset.nav; });
["pointerup", "pointerleave", "pointercancel"].forEach(ev => NAV.addEventListener(ev, navStop)); window.addEventListener("pointerup", navStop);
["wheel", "touchstart", "click"].forEach(ev => NAV.addEventListener(ev, e => e.stopPropagation()));
const navV = new THREE.Vector3();
function updateNav(dt) {
  if (!navHold) return;
  navV.subVectors(camera.position, controls.target);
  if (navHold === "left" || navHold === "right") navV.applyAxisAngle(THREE.Object3D.DEFAULT_UP, (navHold === "left" ? -1 : 1) * dt * .9);
  else navV.setLength(THREE.MathUtils.clamp(navV.length() * (navHold === "in" ? 1 - dt * 1.1 : 1 + dt * 1.1), controls.minDistance, controls.maxDistance));
  camera.position.copy(controls.target).add(navV);
}
// 두 번 누르면 그 자리로 부드럽게 다가감
const dblRay = new THREE.Raycaster();
renderer.domElement.addEventListener("dblclick", e => {
  const r = renderer.domElement.getBoundingClientRect();
  dblRay.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1), camera);
  const h = dblRay.intersectObjects(scene.children, true).find(h => h.object.visible && !h.object.isPoints && !h.object.isLineSegments && h.distance < 200);
  if (!h) return;
  const off = camera.position.clone().sub(controls.target), d = Math.max(controls.minDistance + 2, off.length() * .5);
  flyTo(h.point.clone().add(off.setLength(d)), h.point.clone(), 650);
});
// 화면을 옮기다 캠퍼스 밖으로 멀리 나가지 않게
const BOUND = new THREE.Box3(new THREE.Vector3(-45, -8, -55), new THREE.Vector3(42, 10, 40)), bv = new THREE.Vector3();
function clampTarget() { bv.copy(controls.target); BOUND.clampPoint(controls.target, controls.target); bv.sub(controls.target); if (bv.lengthSq()) camera.position.sub(bv); }
/* ---------- 교문 왼쪽 언덕 눈썰매 (겨울이나 눈 올 때) ---------- */
const SLEDS = { root: new THREE.Group(), kids: [] };
scene.add(SLEDS.root);
{
  // 눈 덮인 썰매 비탈 (가장자리가 흐린 흰 띠)
  const tex = canvasTex(1, 4, (g, c) => { const gr = g.createLinearGradient(0, 0, c.width, 0); gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(.18, "rgba(255,255,255,1)"); gr.addColorStop(.82, "rgba(255,255,255,1)"); gr.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = gr; g.fillRect(0, 0, c.width, c.height); const gv = g.createLinearGradient(0, 0, 0, c.height); gv.addColorStop(0, "rgba(255,255,255,1)"); gv.addColorStop(.06, "rgba(255,255,255,0)"); gv.addColorStop(.94, "rgba(255,255,255,0)"); gv.addColorStop(1, "rgba(255,255,255,1)");
    g.globalCompositeOperation = "destination-out"; g.fillStyle = gv; g.fillRect(0, 0, c.width, c.height); });
  const W = SLED.x1 - SLED.x0 + 2.4, cx = (SLED.x0 + SLED.x1) / 2, NX = 12, NZ = 48, v = [], uv = [], idx = [];
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NX; i++) { const x = cx - W / 2 + W * i / NX, z = SLED.z0 - 1.2 + (SLED.z1 - SLED.z0 + 1.6) * j / NZ; v.push(x, heightAt(x, z) + .06, z); uv.push(i / NX, 1 - j / NZ); }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b = a + NX + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const snowRun = new THREE.Mesh(geo, lam("#eef3f7", { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 })); snowRun.receiveShadow = true; SLEDS.root.add(snowRun);
  // 아이들 + 썰매
  const SC = ["#e0413a", "#2f7be0", "#f2b81f", "#33a35a", "#e0413a"], HATS = ["#2f4fa8", "#e0413a", "#33a35a", "#f28bb0", "#f2b81f"];
  const lanes = [16.2, 17.6, 19, 20.4, 18.3];
  lanes.forEach((lx, i) => {
    const sled = new THREE.Group();
    const sm = lam(SC[i]);
    box(.5, .07, .95, sm, 0, .05, 0, sled);
    const nose = new THREE.Mesh(new THREE.CylinderGeometry(.14, .14, .5, 10, 1, false, 0, Math.PI), sm); nose.rotation.z = Math.PI / 2; nose.rotation.y = Math.PI; nose.position.set(0, .16, .47); sled.add(nose);
    box(.5, .16, .05, sm, 0, .14, -.46, sled);   // 등받이 턱
    const rope = new THREE.Mesh(new THREE.TorusGeometry(.18, .012, 4, 12, Math.PI), lam("#f4f1e8")); rope.position.set(0, .2, .6); rope.rotation.x = Math.PI / 2; sled.add(rope);
    const kid = makeStudent(i % 2 ? "varsity" : "vest"); scene.remove(kid); sled.add(kid);
    // 털모자 + 목도리
    const hat = new THREE.Group(), hm = lam(HATS[i]); kid.add(hat);
    const bb = new THREE.Box3().setFromObject(protoOf(i % 2 ? "varsity" : "vest")); const top = bb.max.y;
    const cap = new THREE.Mesh(new THREE.SphereGeometry(1.05, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm); cap.scale.set(1, .8, 1); cap.position.y = top - .62; hat.add(cap);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(.32, 8, 6), lam("#ffffff")); pom.position.y = top + .15; hat.add(pom);
    SLEDS.root.add(sled);
    const hip = kid.userData.legs[0].position.y * PERSON;
    SLEDS.kids.push({ sled, kid, hip, x: lx, st: ["ride", "climb", "ready", "climb", "ride"][i], u: [.1, .35, 0, .8, .55][i], v: 0, wait: 0, ph: i * 1.7, wz: 0 });
  });
}
function sledPose(k, sit) {
  const u = k.kid.userData;
  if (sit) { u.legs.forEach(l => l.rotation.x = -1.45); u.arms[0].rotation.x = -.6; u.arms[1].rotation.x = -.6; k.kid.position.set(0, .09 - k.hip, -.12); k.kid.rotation.set(0, 0, 0); }
}
function updateSleds(t, dt) {
  const on = sky.season === "winter" || sky.weather === "snow"; SLEDS.root.visible = on; if (!on) return;
  const L = SLED.z1 - SLED.z0;
  SLEDS.kids.forEach(k => {
    const s = k.sled;
    if (k.st === "ride") {   // 비탈 위에서 아래로 미끄러짐
      k.v = Math.min(k.v + dt * .16, .42); k.u += k.v * dt;
      const z = SLED.z0 + k.u * L, wob = Math.sin(t * 2.2 + k.ph) * .25 * k.u;
      const h0 = heightAt(k.x + wob, z), h1 = heightAt(k.x + wob, z + .4);
      s.position.set(k.x + wob, h0 + .02, z); s.rotation.set(Math.atan2(h0 - h1, .4), Math.cos(t * 2.2 + k.ph) * .2 * k.u, Math.sin(t * 2.2 + k.ph) * .06);
      sledPose(k, true); k.kid.userData.arms.forEach((a, j) => a.rotation.x = -2.6 + Math.sin(t * 9 + j) * .15 * (k.u > .3));   // 신나서 두 팔 번쩍
      if (k.u >= 1) { k.st = "stop"; k.wait = 1 + Math.random(); }
    } else if (k.st === "stop") {   // 아래에서 잠깐 멈춤
      s.rotation.x *= .9; k.wait -= dt; sledPose(k, true);
      if (k.wait <= 0) { k.st = "climb"; k.kid.position.set(0, 0, 0); }
    } else if (k.st === "climb") {   // 썰매를 끌고 옆길로 다시 올라감
      k.u -= dt * .07; const z = SLED.z0 + Math.max(k.u, 0) * L, x = k.x + .55;
      const h0 = heightAt(x, z), h1 = heightAt(x, z - .4);
      s.position.set(x, h0 + .02, z + .9); s.rotation.set(Math.atan2(h0 - h1, .4) * .3, Math.PI, 0);
      // 아이는 썰매 앞에서 걸어감 (썰매 기준 좌표)
      const kd = k.kid; kd.position.set(0, (heightAt(x, z - .8) - h0), .8); kd.rotation.set(-Math.atan2(h1 - h0, .4) * .3, 0, 0);
      swing(kd, Math.sin(t * 8 + k.ph), .5); kd.userData.arms[0].rotation.x = -.9;
      if (k.u <= 0) { k.st = "ready"; k.wait = .6 + Math.random() * 1.2; k.u = 0; k.v = 0; }
    } else {   // 맨 위에서 앉아 출발 준비
      k.wait -= dt; const h0 = heightAt(k.x, SLED.z0); s.position.set(k.x, h0 + .02, SLED.z0); s.rotation.set(0, 0, 0); sledPose(k, true);
      if (k.wait <= 0) k.st = "ride";
    }
  });
}

/* ---------- 교문 앞 큰길 버스 승강장 + 여학생 7명 ---------- */
const BUS = { x: 34.8, z: 37.7, girls: [] };   // 교문 길이 큰길과 만나는 곳 바로 옆 (뒤는 CU 편의점)
{
  const y = TOWN_Y + .08, g = new THREE.Group(); g.position.set(BUS.x, y, BUS.z); scene.add(g);   // 앞(+z)이 찻길
  const frame = lam("#3d4a5c"), glass = lam("#cfe6f3", { transparent: true, opacity: .45 }), roofM = lam("#2f6fd6");
  box(3.4, .06, 1.3, lam("#bfb8a8"), 0, .03, .1, g);                       // 바닥
  [-1.6, 1.6].forEach(x => box(.07, 1.25, .07, frame, x, .66, -.45, g));   // 기둥
  [-1.6, 1.6].forEach(x => box(.07, 1.25, .07, frame, x, .66, .55, g));
  box(3.6, .08, 1.35, roofM, 0, 1.32, .05, g);                             // 지붕
  box(3.6, .14, .06, lam("#ffffff"), 0, 1.24, .72, g);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.15, .95, .03), glass); back.position.set(0, .72, -.46); g.add(back);
  [-1.6, 1.6].forEach(x => { const sd = new THREE.Mesh(new THREE.BoxGeometry(.03, .8, .85), glass); sd.position.set(x, .75, .05); g.add(sd); });
  box(1.9, .05, .3, lam("#b5835a"), -.3, .3, -.22, g); [-1.1, .5].forEach(x => box(.05, .28, .26, frame, x, .15, -.22, g));   // 의자
  // 노선 안내판
  const sign = canvasTex(1.5, .5, (gg, cc) => { gg.fillStyle = "#2f6fd6"; gg.fillRect(0, 0, cc.width, cc.height); gg.fillStyle = "#fff"; gg.textAlign = "center";
    gg.font = `700 ${PX * .17}px "IBM Plex Sans KR"`; gg.fillText("태성고등학교 앞", cc.width / 2, cc.height * .45); gg.font = `500 ${PX * .1}px "IBM Plex Sans KR"`; gg.fillText("버스 정류장 · BUS STOP", cc.width / 2, cc.height * .8); });
  const sm = lam("#fff", { map: sign });
  [1, -1].forEach(f => { const pn = new THREE.Mesh(new THREE.PlaneGeometry(1.5, .5), sm); pn.position.set(.6, 1.6, .05 + f * .02); if (f < 0) pn.rotation.y = Math.PI; g.add(pn); });
  box(.06, .32, .06, frame, .6, 1.42, .05, g);
  // 정류장 기둥 표지
  box(.06, 1.7, .06, frame, 2.2, .85, .55, g);
  const bt = canvasTex(.42, .42, (gg, cc) => { gg.fillStyle = "#2f6fd6"; gg.beginPath(); gg.arc(cc.width / 2, cc.height / 2, cc.width / 2 - 2, 0, 7); gg.fill(); gg.fillStyle = "#fff"; gg.textAlign = "center"; gg.font = `800 ${PX * .12}px "IBM Plex Sans KR"`; gg.fillText("BUS", cc.width / 2, cc.height * .62); });
  [1, -1].forEach(f => { const d = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), lam("#fff", { map: bt, transparent: true })); d.position.set(2.2, 1.6, .55 + f * .04); if (f < 0) d.rotation.y = Math.PI; g.add(d); });
  // 여학생 7명: 2명은 의자에 앉고, 5명은 서서 이야기 (1명은 휴대폰)
  const SPOT = [["girl1", -.85, -.2, "sit"], ["girl2", .05, -.2, "sit"], ["girl3", -1.15, .45, "talk"], ["girl4", -.45, .65, "talk"], ["girl1", 1.0, .35, "phone"], ["girl2", 1.55, .95, "talk"], ["girl3", .7, 1.1, "wave"]];
  SPOT.forEach(([kind, dx, dz, act], i) => {
    const st = makeStudent(kind); scene.remove(st); g.add(st); st.position.set(dx, act === "sit" ? .33 - st.userData.legs[0].position.y * PERSON : .06, dz);
    if (act === "phone") { const ph = new THREE.Mesh(new THREE.BoxGeometry(.26, .42, .05), lam("#222a33")); ph.position.set(0, -.95, .18); st.userData.arms[1].add(ph); }
    BUS.girls.push({ g: st, act, ph: i * 1.3, base: st.position.y });
  });
  const cx = .2, cz = 3.2;   // 서 있는 아이들은 찻길(버스 오는 쪽)을 보며 서로 몸을 기울여 이야기
  BUS.girls.forEach(G => { if (G.act === "sit") G.g.rotation.y = 0; else G.g.rotation.y = Math.atan2(cx - G.g.position.x, cz - G.g.position.z) + (G.act === "phone" ? .9 : 0); });
}
function updateBusStop(t) {
  BUS.girls.forEach(G => { const u = G.g.userData, s = Math.sin(t * 2 + G.ph);
    if (G.act === "sit") { u.legs.forEach((l, j) => l.rotation.x = -1.5 + (j ? s : -s) * .12); u.arms.forEach(a => a.rotation.x = -.3); u.up.rotation.z = s * .04; }
    else if (G.act === "phone") { u.arms[1].rotation.x = -1.25; u.arms[0].rotation.x = -.2; u.up.rotation.x = .08; }
    else if (G.act === "wave") { u.arms[0].rotation.x = 0; u.arms[1].rotation.x = Math.sin(t * .7 + G.ph) > .3 ? -2.8 + Math.sin(t * 9) * .25 : 0; }
    else { u.arms[0].rotation.x = Math.max(0, Math.sin(t * 1.3 + G.ph)) * -.7; u.up.rotation.z = Math.sin(t * 1.6 + G.ph) * .05; G.g.position.y = G.base + Math.max(0, Math.sin(t * 5 + G.ph)) * .02 * (Math.sin(t * .5 + G.ph) > .4); }
  });
}

/* ---------- 운동장 태슬라 레이싱: 평소엔 운동장 옆에 세워 두고, '태슬라 타기'를 누르면 축구장이 경기장으로 바뀜 ---------- */
const KART = { on: false, state: "", list: [], keys: {}, t: 0, laps: 5, bat: .4, boost: 0, shake: 0, pads: [], root: new THREE.Group(), ready: false };
const KN = 240, KW = 1.6, KTR = [];   // 코스 표본 수 · 코스 반폭 · 표본(x, z, 방향)
{
  const cv = new THREE.CatmullRomCurve3([[-1, 5.3], [4.5, 5.35], [9, 5.1], [11.7, 2.2], [11.4, -2.6], [8.2, -5.3], [5, -3], [1.4, -.7], [-2.2, -2.8], [-5.2, -5.3], [-10, -4.9], [-11.8, -1.6], [-11.5, 2.6], [-8.4, 5.1]].map(([x, z]) => new THREE.Vector3(FX + x, 0, FZ + z)), true, "centripetal");
  cv.arcLengthDivisions = 800;
  for (let i = 0; i < KN; i++) { const p = cv.getPointAt(i / KN), d = cv.getTangentAt(i / KN); KTR.push({ x: p.x, z: p.z, h: Math.atan2(d.x, d.z), nx: d.z, nz: -d.x }); }
  KART.seg = cv.getLength() / KN;
}
const KRAMP = { i: 221, w: 1.05, L: 1.15, H: .4 };   // 점프대: 출발선 조금 앞 직선
const KFX = { n: 48, m: 220, puffs: [], sk: 0 };
const kmod = i => ((i % KN) + KN) % KN, angD = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const kartAt = (u, lat = 0) => { const i = Math.floor(u), f = u - i, a = KTR[kmod(i)], b = KTR[kmod(i + 1)]; return { x: a.x + (b.x - a.x) * f + a.nx * lat, z: a.z + (b.z - a.z) * f + a.nz * lat, h: a.h + angD(b.h, a.h) * f }; };
const KCOL = [["#2f6fd6", "2"], ["#f2b81f", "3"], ["#2f9c5a", "4"], ["#e0413a", "1"]];   // 마지막(빨강 1번)이 내 카트
KCOL.forEach(([col, no], i) => {
  const g = new THREE.Group(), body = new THREE.Group(), c = lam(col), dark = lam("#23282d"), met = lam("#aeb6bd"); g.add(body);
  const sh = new THREE.Shape([[-.66, .17], [-.68, .34], [-.6, .43], [-.34, .43], [.16, .39], [.46, .33], [.66, .25], [.72, .17], [.66, .11], [-.6, .11]].map(p => new THREE.Vector2(...p)));
  const hg = new THREE.ExtrudeGeometry(sh, { depth: .5, bevelEnabled: true, bevelThickness: .07, bevelSize: .025, bevelSegments: 2, curveSegments: 6 }); hg.translate(0, 0, -.25); hg.rotateY(-Math.PI / 2);
  const hull = new THREE.Mesh(hg, new THREE.MeshPhongMaterial({ color: col, shininess: 90, specular: "#8a8f94" })); hull.castShadow = true; body.add(hull);
  box(.46, .02, .5, dark, 0, .425, -.08, body, false); box(.36, .2, .07, dark, 0, .48, -.36, body);                                   // 운전석 · 머리받침
  { const ws = new THREE.Mesh(new THREE.PlaneGeometry(.5, .2), new THREE.MeshPhongMaterial({ color: "#a9c9dc", transparent: true, opacity: .45, side: THREE.DoubleSide, shininess: 120 })); ws.position.set(0, .48, .23); ws.rotation.x = -.75; body.add(ws); }
  box(.5, .025, .02, new THREE.MeshBasicMaterial({ color: "#f4fbff" }), 0, .235, .735, body, false); box(.56, .035, .02, new THREE.MeshBasicMaterial({ color: "#ff3b30" }), 0, .36, -.715, body, false);   // 앞뒤 가로 등
  box(.6, .02, .14, dark, 0, .52, -.62, body); [-1, 1].forEach(q => box(.02, .1, .08, dark, q * .22, .47, -.62, body, false));   // 뒷날개
  const flame = new THREE.Group(); [-.16, .16].forEach(q => { const f = new THREE.Mesh(new THREE.ConeGeometry(.075, .6, 10, 1, true), new THREE.MeshBasicMaterial({ color: "#1fb4ff", transparent: true, opacity: .9, depthWrite: false, side: THREE.DoubleSide })); f.rotation.x = -Math.PI / 2; f.position.set(q, .22, -1.0); flame.add(f); }); flame.visible = false; body.add(flame);
  const plate = canvasTex(.6, .6, (q, k) => { q.fillStyle = "#fff"; q.fillRect(0, 0, k.width, k.height); q.fillStyle = "#14231f"; q.font = `800 ${k.height * .8}px "IBM Plex Sans KR"`; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText(no, k.width / 2, k.height * .55); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(.17, .17), lam("#fff", { map: plate })); pl.rotation.x = -1.32; pl.position.set(0, .378, .42); body.add(pl);
  const sw = new THREE.Mesh(new THREE.TorusGeometry(.09, .018, 6, 14), dark); sw.position.set(0, .45, .14); sw.rotation.x = -.7; body.add(sw);
  const wg = new THREE.CylinderGeometry(.145, .145, .12, 16); wg.rotateZ(Math.PI / 2);
  const wheels = [[-.3, .43], [.3, .43], [-.31, -.42], [.31, -.42]].map(([x, z], k) => { const h = new THREE.Group(); h.position.set(x, .145, z); const m = new THREE.Mesh(wg, dark); m.castShadow = true; h.add(m); box(.125, .1, .1, met, 0, 0, 0, m, false); g.add(h); return { h, m, front: k < 2 }; });
  const kid = makeStudent(i % 2 ? "varsity" : "vest"); scene.remove(kid); body.add(kid);
  const u = kid.userData; kid.position.set(0, .17 - u.legs[0].position.y * PERSON + .07, -.12); u.legs.forEach(l => l.rotation.x = -1.45); u.arms.forEach(a => a.rotation.x = -1.15);
  const hel = new THREE.Mesh(new THREE.SphereGeometry(1.22, 16, 10, 0, Math.PI * 2, 0, Math.PI * .64), c), top = new THREE.Box3().setFromObject(protoOf(i % 2 ? "varsity" : "vest")).max.y;
  hel.position.y = top - 1.12; hel.castShadow = true; kid.add(hel);
  g.scale.setScalar(1.08); scene.add(g);
  KART.list.push({ g, body, wheels, kid, flame, y: .05, vy: 0, aim: 0, next: 0, nitro: 0, me: i === 3, base: [7.6, 7.9, 8.2][i] || 0, lat: 0, v: 0, u: 0, steer: 0, park: [20.3, 12.3 + i * 1.2] });
});
const KME = KART.list[3];
{ let b = 110, d = 9; for (let i = 100; i < 185; i++) { const q = Math.abs(angD(KTR[kmod(i + 16)].h, KTR[i].h)) + Math.abs(angD(KTR[i].h, KTR[i - 4].h)); if (q < d) { d = q; b = i; } } KART.pads = [16, b]; }   // 부스터 발판: 출발 직후 · 뒤쪽에서 가장 곧은 곳
const kGround = (x, z) => { const p = KTR[KRAMP.i], dx = x - p.x, dz = z - p.z, s = dx * Math.sin(p.h) + dz * Math.cos(p.h), l = dx * Math.cos(p.h) - dz * Math.sin(p.h); return s >= 0 && s <= KRAMP.L && Math.abs(l) < KRAMP.w + .1 ? KRAMP.H * s / KRAMP.L : 0; };
function kFly(k, x, z, dt) {   // 점프대를 타고 떠올랐다가 떨어짐; 공중이면 true
  const gr = .05 + kGround(x, z), was = k.y; k.vy -= 11 * dt; k.y += k.vy * dt;
  if (k.y <= gr) { k.y = gr; const land = k.air && k.vy < -1.4; k.vy = gr > .06 ? Math.min(3.1, Math.max(0, (gr - was) / Math.max(dt, .001))) : 0; k.air = false; if (land && k.me) { KART.shake = .5; kSnd.hit(.5); kPuff(x, z, 6); } } else if (k.y > gr + .06) k.air = true;
  k.body.rotation.x += ((k.air ? -k.vy * .07 : gr > .06 ? -.34 : 0) - k.body.rotation.x) * Math.min(1, dt * 10); return !!k.air; }
function kPuff(x, z, n = 1) { while (n--) KFX.puffs.push({ x: x + rand(-.2, .2), z: z + rand(-.2, .2), y: .1, t: 0, r: rand(.08, .15) }); if (KFX.puffs.length > KFX.n) KFX.puffs.splice(0, KFX.puffs.length - KFX.n); }
function kFx(dt) { if (!KFX.smoke) return; for (let i = 0; i < KFX.n; i++) { const p = KFX.puffs[i]; if (p) { p.t += dt; p.y += dt * .5; const q = p.t > .7 ? 0 : p.r * (1 + p.t * 3.2) * (1 - p.t / .7) ** .5; tm.makeScale(q, q, q).setPosition(p.x, p.y, p.z); } else tm.makeScale(0, 0, 0); KFX.smoke.setMatrixAt(i, tm); } KFX.puffs = KFX.puffs.filter(p => p.t < .7); KFX.smoke.instanceMatrix.needsUpdate = true; }
// 소리: 전기모터 · 바람 · 타이어 (외부 음원 없이 브라우저가 만듦)
const kSnd = { on: (() => { try { return localStorage.getItem("ts-race-snd") !== "0"; } catch { return true; } })(), c: null,
  open() { if (!this.on) return; try { if (!this.c) { const C = this.c = new (window.AudioContext || window.webkitAudioContext)(), out = this.out = C.createGain(); out.gain.value = .5; out.connect(C.destination);
      const os = this.os = C.createOscillator(), o2 = this.o2 = C.createOscillator(), lp = C.createBiquadFilter(); this.mg = C.createGain(); os.type = "sawtooth"; o2.type = "triangle"; lp.frequency.value = 900; this.mg.gain.value = 0; os.connect(lp); o2.connect(lp); lp.connect(this.mg); this.mg.connect(out); os.start(); o2.start();
      const b = C.createBuffer(1, C.sampleRate, C.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.nb = b;
      const nz = (f, q, ty) => { const n = C.createBufferSource(), h = C.createBiquadFilter(), g = C.createGain(); n.buffer = b; n.loop = true; h.type = ty; h.frequency.value = f; h.Q.value = q; g.gain.value = 0; n.connect(h); h.connect(g); g.connect(out); n.start(); return g; }; this.wind = nz(700, .5, "bandpass"); this.tire = nz(1900, 6, "bandpass"); } this.c.resume(); } catch { this.c = null; } },
  set(v, drift, boost) { if (!this.c || !this.on) return; const t = this.c.currentTime, f = 95 + Math.abs(v) * 48 + (boost ? 130 : 0); this.os.frequency.setTargetAtTime(f, t, .05); this.o2.frequency.setTargetAtTime(f * 2.02, t, .05); this.mg.gain.setTargetAtTime(.05 + Math.abs(v) * .006, t, .08); this.wind.gain.setTargetAtTime(Math.min(.3, v * v * .0022) + (boost ? .16 : 0), t, .1); this.tire.gain.setTargetAtTime(drift ? .3 : 0, t, .04); },
  beep(f, d = .14, g = .22) { if (!this.c || !this.on) return; const t = this.c.currentTime, o = this.c.createOscillator(), a = this.c.createGain(); o.type = "square"; o.frequency.value = f; a.gain.setValueAtTime(g * .5, t); a.gain.exponentialRampToValueAtTime(.001, t + d); o.connect(a); a.connect(this.out); o.start(t); o.stop(t + d); },
  hit(g = .4) { if (!this.c || !this.on) return; const t = this.c.currentTime, n = this.c.createBufferSource(), h = this.c.createBiquadFilter(), a = this.c.createGain(); n.buffer = this.nb; h.type = "lowpass"; h.frequency.value = 260; a.gain.setValueAtTime(g * 1.6, t); a.gain.exponentialRampToValueAtTime(.001, t + .22); n.connect(h); h.connect(a); a.connect(this.out); n.start(t); n.stop(t + .24); },
  hush() { this.c?.state === "running" && this.c.suspend(); } };
document.addEventListener("visibilitychange", () => { if (document.hidden) kSnd.hush(); else if (KART.on) kSnd.open(); });
function kartPark() { KART.list.forEach(k => { k.g.position.set(k.park[0], heightAt(...k.park) + .02, k.park[1]); k.g.rotation.y = -Math.PI / 2; k.body.rotation.z = 0; k.wheels.forEach(w => w.h.rotation.y = 0); }); }
kartPark();
const kartTag = new CSS2DObject(el("b3-tag", `<i style="background:#e0413a"></i>태슬라 타기`, { "data-kart": "", role: "button", tabindex: "0" })); kartTag.position.set(20.3, 1.2, 14.1); scene.add(kartTag);
// 경기장(처음 탈 때 한 번만 만듦)
function kartBuild() {
  if (KART.ready) return; KART.ready = true; scene.add(KART.root);
  const tex = canvasTex(28, 15, (g, c) => {
    const k = c.width / 28, path = lat => { g.beginPath(); KTR.forEach((p, i) => { const x = (p.x + p.nx * lat - FX + 14) * k, y = (p.z + p.nz * lat - FZ + 7.5) * k; i ? g.lineTo(x, y) : g.moveTo(x, y); }); g.closePath(); };
    g.lineJoin = "round"; path(0); g.strokeStyle = "#ffffff"; g.lineWidth = (KW * 2 + .34) * k; g.stroke();
    g.strokeStyle = "#d8362f"; g.setLineDash([.55 * k, .55 * k]); g.stroke(); g.setLineDash([]);
    g.strokeStyle = "#4b5157"; g.lineWidth = KW * 2 * k; g.stroke();
    g.strokeStyle = "rgba(255,255,255,.6)"; g.lineWidth = .07 * k; g.setLineDash([.6 * k, .7 * k]); g.stroke(); g.setLineDash([]);
    KART.pads.forEach(i => { const p = KTR[i]; g.save(); g.translate((p.x - FX + 14) * k, (p.z - FZ + 7.5) * k); g.rotate(Math.PI / 2 - p.h); g.fillStyle = "#0b7fae"; g.beginPath(); g.roundRect(-.75 * k, -.62 * k, 1.5 * k, 1.24 * k, .12 * k); g.fill(); g.strokeStyle = "#7fe6ff"; g.lineWidth = .15 * k; for (let a = 0; a < 3; a++) { const x = (-.45 + a * .42) * k; g.beginPath(); g.moveTo(x - .16 * k, -.42 * k); g.lineTo(x + .16 * k, 0); g.lineTo(x - .16 * k, .42 * k); g.stroke(); } g.restore(); });
    const s = KTR[0], q = KW * 2 / 8; g.save(); g.translate((s.x - FX + 14) * k, (s.z - FZ + 7.5) * k); for (let i = 0; i < 8; i++) for (let j = 0; j < 2; j++) { g.fillStyle = (i + j) % 2 ? "#111" : "#fff"; g.fillRect((j - 1) * q * k, (i * q - KW) * k, q * k + 1, q * k + 1); } g.restore();
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(28, 15), lam("#fff", { map: tex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 })); m.rotation.x = -Math.PI / 2; m.position.set(FX, .04, FZ); m.receiveShadow = true; KART.root.add(m);
  // 고깔
  const pts = []; for (let i = 0; i < KN; i += 8) [-1, 1].forEach(s => { const p = KTR[i], x = p.x + p.nx * s * 2, z = p.z + p.nz * s * 2; if (Math.abs(x - FX) < 13.7 && Math.abs(z - FZ) < 7.3 && KTR.every(q => Math.hypot(q.x - x, q.z - z) > 1.9)) pts.push([x, z]); });
  const cone = new THREE.ConeGeometry(.11, .32, 10); cone.translate(0, .19, 0); const ci = new THREE.InstancedMesh(cone, lam("#f0692b"), pts.length); pts.forEach(([x, z], i) => { tm.makeTranslation(x, .02, z); ci.setMatrixAt(i, tm); }); ci.castShadow = true; KART.root.add(ci);
  // 점프대
  { const p = KTR[KRAMP.i], w = KRAMP.w, L = KRAMP.L, H = KRAMP.H, g = new THREE.BufferGeometry(), v = [[-w, 0, 0], [w, 0, 0], [w, H, L], [-w, H, L], [-w, 0, L], [w, 0, L]], f = [0, 3, 2, 0, 2, 1, 3, 4, 5, 3, 5, 2, 0, 4, 3, 1, 2, 5];
    g.setAttribute("position", new THREE.Float32BufferAttribute(f.flatMap(n => v[n]), 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(f.flatMap(n => [(v[n][0] + w) / 2 / w, v[n][2] / L]), 2)); g.computeVertexNormals();
    const t = canvasTex(2.4, 1.4, (c, o) => { c.fillStyle = "#f2b81f"; c.fillRect(0, 0, o.width, o.height); c.fillStyle = "#1d2327"; for (let a = -4; a < 8; a++) { c.beginPath(); c.moveTo(a * 44, o.height); c.lineTo(a * 44 + 22, o.height); c.lineTo(a * 44 + 22 + o.height, 0); c.lineTo(a * 44 + o.height, 0); c.fill(); } });
    const m = new THREE.Mesh(g, lam("#fff", { map: t, side: THREE.DoubleSide })); m.position.set(p.x, .045, p.z); m.rotation.y = p.h; m.castShadow = true; KART.root.add(m); }
  KFX.smoke = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), lam("#eef2f4", { transparent: true, opacity: .55, depthWrite: false }), KFX.n); KFX.skid = new THREE.InstancedMesh(new THREE.PlaneGeometry(.09, .26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#15181b", transparent: true, opacity: .5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), KFX.m);
  [KFX.smoke, KFX.skid].forEach(m => { m.frustumCulled = false; for (let a = 0; a < m.count; a++) m.setMatrixAt(a, tm.makeScale(0, 0, 0)); KART.root.add(m); });
  // 출발 문
  const s = KTR[0], pm = lam("#14473b"); [-1, 1].forEach(d => box(.12, 2.3, .12, pm, s.x, 1.15, s.z + d * 1.95, KART.root));
  const bt = canvasTex(3.7, .55, (g, c) => { g.fillStyle = "#14473b"; g.fillRect(0, 0, c.width, c.height); g.fillStyle = "#fff"; g.font = `800 ${c.height * .62}px "IBM Plex Sans KR"`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("태슬라 그랑프리", c.width / 2, c.height * .54); });
  const tm3 = lam("#fff", { map: bt }); KART.root.add(Object.assign(new THREE.Mesh(new THREE.BoxGeometry(.1, .55, 4), [tm3, tm3, pm, pm, pm, pm]), { castShadow: true })); KART.root.children.at(-1).position.set(s.x, 2.1, s.z);
}
// 화면
const KUI = el("b3-race", `<div class="rush"></div><div class="hud" aria-live="off"><b data-r="rank"></b><span data-r="lap"></span><span data-r="time"></span></div><div class="top"><button data-k="snd" aria-pressed="true">소리 켬</button><button data-k="quit">나가기</button></div><div class="big" role="status"></div><div class="pop"></div><div class="note"></div>
  <div class="dash"><b data-r="spd">0</b><span>km/h</span><div class="bat" role="img" aria-label="부스터 배터리"><i></i></div></div>
  <div class="pad l"><button data-k="left" aria-label="왼쪽">◀</button><button data-k="right" aria-label="오른쪽">▶</button></div><div class="pad r"><button data-k="drift">드리프트</button><button data-k="boost" class="bst">부스터</button></div>
  <div class="end" hidden><b></b><p></p><div><button data-k="again">다시 타기</button><button data-k="quit">나가기</button></div></div>`);
KUI.hidden = true; host.appendChild(KUI);
const kq = s => KUI.querySelector(s), kfmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;
const kTouch = () => matchMedia("(pointer:coarse)").matches || host.clientWidth < 600;
const kBest = v => { try { if (v) localStorage.setItem("ts-race", v); return +localStorage.getItem("ts-race") || 0; } catch { return 0; } };
KUI.addEventListener("pointerdown", e => { const b = e.target.closest("button"); if (!b) return; const k = b.dataset.k; if (["left", "right", "drift", "boost"].includes(k)) { e.preventDefault(); KART.keys[k] = true; try { b.setPointerCapture(e.pointerId); } catch {} } });
["pointerup", "pointercancel", "lostpointercapture"].forEach(ev => KUI.addEventListener(ev, e => { const k = e.target.closest?.("button")?.dataset.k; if (k) KART.keys[k] = false; }));
KUI.addEventListener("contextmenu", e => e.preventDefault());
KUI.addEventListener("click", e => { e.stopPropagation(); const k = e.target.closest("button")?.dataset.k; if (k === "quit") kartStop(); if (k === "again") kartStart(); if (k === "snd") { kSnd.on = !kSnd.on; try { localStorage.setItem("ts-race-snd", kSnd.on ? "1" : "0"); } catch {} kSnd.on ? kSnd.open() : kSnd.hush(); kSndUi(); } });
function kSndUi() { const b = kq("[data-k=snd]"); b.textContent = kSnd.on ? "소리 켬" : "소리 끔"; b.setAttribute("aria-pressed", kSnd.on); } kSndUi();
let popT = 0; const kPop = (t, d = 1) => { const p = kq(".pop"); p.textContent = t; p.classList.remove("go"); void p.offsetWidth; p.classList.add("go"); popT = d; };
const kCalm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const KKEY = { ArrowLeft: "left", KeyA: "left", ArrowRight: "right", KeyD: "right", ArrowUp: "up", KeyW: "up", ArrowDown: "down", KeyS: "down", Space: "boost", ShiftLeft: "drift", ShiftRight: "drift" };
window.addEventListener("keydown", e => { if (!KART.on || host.hidden || !host.offsetParent) return; if (e.code === "Escape") return kartStop(); const k = KKEY[e.code]; if (!k || (e.code === "Space" && e.target.closest?.("button"))) return; e.preventDefault(); KART.keys[k] = true; });
window.addEventListener("keyup", e => { const k = KKEY[e.code]; if (k) KART.keys[k] = false; });
window.addEventListener("blur", () => { KART.keys = {}; });
host.addEventListener("click", e => { if (e.target.closest("[data-kart]")) { e.stopPropagation(); kartStart(); } });
host.addEventListener("keydown", e => { if ((e.key === "Enter" || e.key === " ") && e.target.matches("[role=button][data-kart]")) { e.preventDefault(); kartStart(); } });
{ let d = null; renderer.domElement.addEventListener("pointerdown", e => { d = [e.clientX, e.clientY]; });   // 세워 둔 카트를 눌러도 시작
  renderer.domElement.addEventListener("click", e => { if (KART.on || !d || Math.hypot(e.clientX - d[0], e.clientY - d[1]) > 6) return; const r = renderer.domElement.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); if (ray.intersectObjects(KART.list.map(k => k.g), true).length) kartStart(); }); }
const kcam = new THREE.Vector3(), klook = new THREE.Vector3(), kv = new THREE.Vector3();
function kartStart() {
  kartBuild(); if (focus) setFocus(null); tween = null; controls.enabled = false; KART.on = true; KART.state = "ready"; KART.t = -3; KART.keys = {}; KART.lost = 0; KART.root.visible = true;
  Object.assign(KART, { bat: .4, boost: 0, shake: 0, rank: 4, lap: 1, slow: 0 }); KFX.puffs = [];
  KART.list.forEach((k, i) => { k.u = -6 - i * 5; k.lat = i % 2 ? .7 : -.7; k.aim = k.lat; k.v = 0; k.steer = 0; k.auto = !k.me; k.y = .05; k.vy = 0; k.air = false; k.nitro = 0; k.next = rand(4, 8); k.off = null; const p = kartAt(k.u, k.lat); k.g.position.set(p.x, .05, p.z); k.h = k.d = p.h; k.g.rotation.y = p.h; });
  host.classList.add("driving"); labels.domElement.style.visibility = "hidden"; tip.classList.remove("on"); KUI.hidden = false; kq(".end").hidden = true; kq(".pop").textContent = ""; KUI.classList.toggle("touch", kTouch()); kSnd.open();
  kq(".note").textContent = kTouch() ? "저절로 달려요. 꺾을 때 드리프트하면 부스터가 충전돼요" : "↑ 달리기 · ← → 방향 · Shift 드리프트 · Space 부스터 · ↓ 브레이크"; document.activeElement?.blur?.();
  resize(); kartCam(1, true); host.scrollIntoView?.({ block: "nearest" });
}
function kartStop() {
  KART.on = false; KART.root.visible = false; kSnd.hush(); KART.list.forEach(k => { k.flame.visible = false; k.body.rotation.x = 0; k.y = .05; k.g.visible = true; }); controls.enabled = true; KUI.hidden = true; host.classList.remove("driving"); labels.domElement.style.visibility = ""; kartHide(true); kartPark(); resize();
  controls.target.copy(KME.g.position); flyTo(home().pos.clone(), home().tgt.clone(), 1);
}
function kartHide(show) {   // 경기 중에는 축구하던 학생과 트랙을 뛰던 사람을 잠깐 비켜 둠
  const f = g => { const p = g.position; g.visible = show || !(p.x > -8.9 && p.x < 19.9 && p.z > -4.35 && p.z < 10.95 && p.y < 1); };
  SOC.players.forEach(p => f(p.g)); people.forEach(p => p.g && f(p.g)); staff.forEach(p => p.g && f(p.g)); SOC.ball.visible = show;
}
const kartNear = (x, z) => { let b = 0, d = 1e9; for (let i = 0; i < KN; i++) { const q = (KTR[i].x - x) ** 2 + (KTR[i].z - z) ** 2; if (q < d) { d = q; b = i; } } return [b, Math.sqrt(d)]; };
function updateKart(dt) {
  if (!KART.on) return;
  kartHide(false); const go = KART.t >= 0, K = KART.keys, me = KME, prev = KART.t, last = me.u > (KART.laps - 1) * KN; KART.t += dt;
  const big = kq(".big");
  if (KART.t < 0) { const n = Math.ceil(-KART.t); if (big.textContent !== String(n)) { big.textContent = n; kSnd.beep(440); } } else if (prev < 0) { big.textContent = "출발!"; KART.state = "race"; kSnd.beep(880, .5); if (K.up || K.boost) { KART.boost = .7; kPop("로켓 스타트!"); } } else if (KART.t > 1) big.textContent = "";
  if (KART.t > 5) kq(".note").textContent = "";
  KART.list.forEach(k => {
    let want = 0; const p = k.g.position;
    if (k.auto) {   // 상대 차
      if (!go) return;
      const fi = Math.floor(k.u), a = KTR[kmod(fi)], b = KTR[kmod(fi + 10)], bend = Math.abs(angD(b.h, a.h)), gap = k.u - me.u;
      let tv = (k.me ? 6 : k.base) * (1 - Math.min(.3, bend * .2)); if (!k.me && KART.state === "race") tv *= gap > 45 ? .82 : gap > 20 ? .92 : gap < -60 ? 1.3 : gap < -20 ? 1.16 : gap < -6 ? 1.05 : last ? 1.03 : 1;
      if (!k.me && (k.next -= dt) < 0) { if (bend < .5) k.nitro = .9; k.aim = rand(-1, 1); k.next = rand(2.5, 5.5); } if ((k.nitro -= dt) > 0) tv *= 1.22;
      KART.list.forEach(o => { const f = (o.u - k.u) * KART.seg; if (o !== k && f > 0 && f < 2.2 && Math.abs(o.lat - k.lat) < .75) { k.aim = o.lat > 0 ? o.lat - 1.1 : o.lat + 1.1; if (f < 1.3) tv = Math.min(tv, o.v * .98); } });
      k.lat += THREE.MathUtils.clamp(THREE.MathUtils.clamp(k.aim, -1.05, 1.05) - k.lat, -1.5 * dt, 1.5 * dt);
      k.v += (tv - k.v) * Math.min(1, dt * 1.9); k.u += k.v * dt / KART.seg; const q = kartAt(k.u, k.lat); want = THREE.MathUtils.clamp(angD(b.h, a.h) * .8, -1, 1);
      if (k.off) { k.off.multiplyScalar(Math.exp(-dt * 4)); q.x += k.off.x; q.z += k.off.z; }
      const air = kFly(k, q.x, q.z, dt); k.h += angD(q.h + (air ? 0 : want * .16), k.h) * Math.min(1, dt * 12); p.set(q.x, k.y, q.z); k.flame.visible = k.nitro > 0;
    } else if (go) {   // 내 차
      want = (K.left ? 1 : 0) - (K.right ? 1 : 0);
      const [ni, nd] = kartNear(p.x, p.z), off = nd > KW + .15 && !k.air, gas = K.up || KUI.classList.contains("touch"), slide = K.drift && want && k.v > 3 && !k.air;
      if (K.boost && KART.bat > .02 && !off) { if (KART.boost <= 0) { kPop("부스터!"); KART.shake = .25; } KART.boost = Math.max(KART.boost, .1); KART.bat = Math.max(0, KART.bat - dt * .62); }
      KART.boost = Math.max(0, KART.boost - dt); const bst = KART.boost > 0;
      let draft = false; KART.list.forEach(o => { if (o === k) return; const dx = o.g.position.x - p.x, dz = o.g.position.z - p.z, f = dx * Math.sin(k.h) + dz * Math.cos(k.h), l = Math.abs(dx * Math.cos(k.h) - dz * Math.sin(k.h)); if (f > .8 && f < 3.4 && l < .55) draft = true; });
      const max = off ? 3 : (bst ? 10.8 : slide ? 7.2 : 8.2) + (draft ? .7 : 0);
      if (K.down) k.v -= (k.v > 0 ? 12 : 3) * dt; else if (K.drift && !want && k.v > 4) k.v -= 6 * dt; else if ((gas || bst) && k.v < max) k.v += (k.v < 0 ? 12 : bst ? 13 : 6.6 * (1 - Math.max(0, k.v) / 10)) * dt; else k.v -= Math.sign(k.v) * Math.min(Math.abs(k.v), 2.6 * dt);
      if (k.v > max) k.v -= (k.v - max) * Math.min(1, dt * (off ? 5 : 2.6)); k.v = Math.max(-1.8, k.v);
      if (!k.air) k.h += k.steer * (slide ? 3.5 : 2.75) * THREE.MathUtils.clamp(k.v / 2.6, -1, 1) * dt;
      k.d += angD(k.h, k.d) * Math.min(1, dt * (k.air ? 0 : slide ? 3.6 : 11));   // 차 머리와 실제 진행 방향이 어긋나며 미끄러짐
      const skew = Math.abs(angD(k.h, k.d)); k.slide = slide && skew > .12;
      if (k.slide) { KART.bat = Math.min(1, KART.bat + dt * .5); if (Math.random() < dt * 40) kPuff(p.x - Math.sin(k.h) * .55, p.z - Math.cos(k.h) * .55); [-1, 1].forEach(s => { tm.makeRotationY(k.d).setPosition(p.x - Math.sin(k.h) * .45 + Math.cos(k.h) * .32 * s, .05, p.z - Math.cos(k.h) * .45 - Math.sin(k.h) * .32 * s); KFX.skid.setMatrixAt(KFX.sk++ % KFX.m, tm); }); KFX.skid.instanceMatrix.needsUpdate = true; } else KART.bat = Math.min(1, KART.bat + dt * (draft ? .16 : .025));
      p.x += Math.sin(k.d) * k.v * dt; p.z += Math.cos(k.d) * k.v * dt;
      const cx = THREE.MathUtils.clamp(p.x, FX - 13.3, FX + 13.3), cz = THREE.MathUtils.clamp(p.z, FZ - 6.95, FZ + 6.95); if (cx !== p.x || cz !== p.z) { if (k.v > 4) { KART.shake = .5; kSnd.hit(); } p.x = cx; p.z = cz; k.v *= Math.exp(-dt * 6); }
      KART.pads.forEach(i => { const q = KTR[i]; if (Math.hypot(q.x - p.x, q.z - p.z) < .72 && KART.boost < .5) { KART.boost = .95; KART.shake = .3; kPop("가속 발판!"); kSnd.beep(660, .2); } });
      KART.list.forEach(o => { if (o === k || Math.abs(o.y - k.y) > .4) return; const dx = p.x - o.g.position.x, dz = p.z - o.g.position.z, d = Math.hypot(dx, dz) || .01; if (d < .9) { const q = .9 - d; if (q > .06 && KART.shake < .1) { KART.shake = .32; kSnd.hit(.3); } p.x += dx / d * q * .55; p.z += dz / d * q * .55; (o.off ??= new THREE.Vector3()).x -= dx / d * q * .5; o.off.z -= dz / d * q * .5; k.v *= 1 - dt * .8; } });
      const cur = kmod(Math.floor(k.u)); let d = ni - cur; d = d > KN / 2 ? d - KN : d < -KN / 2 ? d + KN : d;   // 가까운 코스 지점이 이어질 때만 진행으로 인정(질러가기 방지)
      if (Math.abs(d) < 24) { k.u = Math.floor(k.u) + d; KART.lost = 0; } else KART.lost += dt;
      const back = Math.abs(angD(k.h, KTR[ni].h)) > 2 && k.v > 1; if (KART.t > 1) big.textContent = back ? "반대 방향이에요" : "";
      if (KART.lost > 1.6) { const q = kartAt(k.u); p.x = q.x; p.z = q.z; k.h = k.d = q.h; k.v = 2; KART.lost = 0; }   // 코스를 크게 벗어나면 제자리로
      const jump = !k.air; if (kFly(k, p.x, p.z, dt) && jump) kPop("점프!"); p.y = k.y; k.flame.visible = bst;
      const lap = Math.min(KART.laps, Math.max(1, Math.floor(k.u / KN) + 1)); if (lap > KART.lap) { KART.lap = lap; kPop(lap === KART.laps ? "마지막 바퀴!" : `${lap}바퀴째`); kSnd.beep(lap === KART.laps ? 990 : 740, .3); }
      const rk = kartRank(); if (rk < KART.rank && KART.t > 2 && (KART.slow -= dt) < 0) { kPop(rk === 1 ? "선두로 나섰어요!" : `추월! ${rk}위`); KART.slow = .8; } KART.rank = rk;
      if (k.u >= KART.laps * KN) kartFinish();
    }
    k.steer += (want - k.steer) * Math.min(1, dt * 8);
    k.g.rotation.y = k.h; k.body.rotation.z = k.steer * Math.min(1, Math.abs(k.v) / 6) * .1;
    k.wheels.forEach(w => { if (w.front) w.h.rotation.y = k.steer * .42; w.m.rotation.x += k.v * dt / .15; }); if (k.flame.visible) k.flame.scale.set(1, 1, .8 + Math.random() * .6);
  });
  if (popT > 0 && (popT -= dt) <= 0) kq(".pop").textContent = ""; kFx(dt); kSnd.set(me.v, !!me.slide && !me.auto, KART.boost > 0);
  if (KART.state !== "end") { kq("[data-r=rank]").textContent = `${kartRank()}위`; kq("[data-r=lap]").textContent = `${Math.min(KART.laps, Math.max(1, Math.floor(me.u / KN) + 1))} / ${KART.laps}바퀴`; kq("[data-r=time]").textContent = kfmt(Math.max(0, KART.t)); }
  kq("[data-r=spd]").textContent = Math.round(Math.abs(me.v) * 24); const bi = kq(".bat i"); bi.style.transform = `scaleX(${KART.bat.toFixed(3)})`; bi.parentElement.classList.toggle("full", KART.bat > .95);
  kq(".rush").style.opacity = kCalm ? 0 : THREE.MathUtils.clamp((me.v - 7.4) / 3.4, 0, 1) * .8;
}
const kartRank = () => 1 + KART.list.filter(k => k !== KME && k.u > KME.u).length;
function kartFinish() {
  const t = KART.t, r = kartRank(), old = kBest(), rec = !old || t < old; if (rec) kBest(t.toFixed(2));
  KART.state = "end"; KME.auto = true; KME.lat = KME.aim = 0; KME.slide = false; KART.boost = 0; KME.flame.visible = false; kq(".pop").textContent = ""; kSnd.beep(784, .18); setTimeout(() => KART.on && kSnd.beep(1047, .5), 180); KME.off = new THREE.Vector3(KME.g.position.x - kartAt(KME.u).x, 0, KME.g.position.z - kartAt(KME.u).z);
  kq(".big").textContent = ""; kq(".end b").textContent = r === 1 ? "1위로 들어왔어요!" : `${r}위로 들어왔어요`; kq(".end p").textContent = `기록 ${kfmt(t)} · ${rec ? "이 기기 최고 기록" : `최고 기록 ${kfmt(old)}`}`; kq(".end").hidden = false;
}
function kartCam(dt, snap) {
  const p = KME.g.position, a = KME.d ?? KME.h, s = Math.sin(a), c = Math.cos(a), nar = host.clientWidth < 600, v = Math.max(0, KME.v), far = (nar ? 3.7 : 3.2) + (KART.boost > 0 ? .5 : 0);
  kv.set(Math.max(-11.8, p.x - s * far), 1.72 + (p.y - .05) * .5, p.z - c * far); if (kv.z < -4.4 && kv.x > -7.2) kv.y = Math.max(kv.y, 1.9 + (-4.4 - kv.z)); snap ? kcam.copy(kv) : kcam.lerp(kv, 1 - Math.exp(-dt * 7.5));
  kv.set(p.x + s * 2.8, .5 + (p.y - .05) * .6, p.z + c * 2.8); snap ? klook.copy(kv) : klook.lerp(kv, 1 - Math.exp(-dt * 11));
  camera.position.copy(kcam); KART.shake = Math.max(0, KART.shake - dt * 1.3); if (!kCalm) { const q = KART.shake * .16 + Math.max(0, v - 8) * .004; camera.position.x += rand(-q, q); camera.position.y += rand(-q, q); }
  camera.lookAt(klook); if (!kCalm) camera.rotateZ(-KME.steer * Math.min(1, v / 8) * .045);
  const f = (nar ? 62 : 56) + (kCalm ? 0 : v * 1.5 + (KART.boost > 0 ? 7 : 0)); camera.fov += (f - camera.fov) * (snap ? 1 : Math.min(1, dt * 5)); camera.updateProjectionMatrix(); controls.target.copy(p);
  KART.list.forEach(k => { if (k !== KME) k.g.visible = k.g.position.distanceTo(camera.position) > 2.15; });   // 카메라 코앞을 지나는 차는 잠깐 숨김
}

/* ---------- 그리기 ---------- */
function resize() {
  const w = host.clientWidth, h = host.clientHeight; if (!w || !h) return;
  renderer.setSize(w, h); labels.setSize(w, h);
  camera.aspect = w / h;
  camera.fov = KART.on ? 58 : w < 600 ? 50 : 38;   // 휴대폰 세로 화면은 더 넓게
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(host);
const ease = t => 1 - Math.pow(1 - t, 3);
let lastT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  const dt = Math.min(.05, (now - lastT) / 1000 || 0); lastT = now;
  if (host.hidden || !host.offsetParent) { if (KART.on) { kSnd.hush(); KART.away = true; } return; }
  if (KART.away) { KART.away = false; kSnd.open(); }   // 다른 메뉴를 보는 동안은 그리지 않음
  updatePeople(now / 1000, dt); updateStaff(now / 1000, dt); updateCars(dt); updateGames(now / 1000, dt); updateSky(now / 1000, dt); updateSleds(now / 1000, dt); updateBusStop(now / 1000); updateKart(dt); if (!KART.on) updateNav(dt); turbines.forEach(h => h.rotation.y += dt * 1.6);
  if (standee) standee.position.y = standee.userData.base + Math.abs(Math.sin(now / 700)) * .12;   // 통통 튀는 태삼씨
  if (tween) {
    const k = Math.min(1, (now - tween.s) / tween.ms), e = ease(k);
    camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.t0, tween.t1, e);
    if (k >= 1) tween = null;
  }
  const narrow = host.clientWidth < 600;
  Object.values(buildings).forEach(B => B.levels.forEach(lv => {
    const ty = lv.tgtY ?? lv.baseY;
    lv.cur += (ty - lv.cur) * .14; lv.lg.position.y = lv.cur;
    lv.op += (lv.tgtOp - lv.op) * .14;
    const mats = Array.isArray(lv.box.material) ? lv.box.material : [lv.box.material];
    lv.lg.traverse(o => { if (o.isMesh) (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { const tr = lv.op < .99; if (m.transparent !== tr) { m.transparent = tr; m.needsUpdate = true; } m.opacity = lv.op; m.depthWrite = lv.op > .5; }); });
    lv.lg.visible = lv.op > .03;
    if (lv.pill) { // 휴대폰 첫 화면에선 층 번호가 겹치므로 연 건물의 층 번호만 보여 줌
      const hide = lv.op < .3 || (narrow && (!focus || focus.b !== lv.f.b));
      lv.pill.style.opacity = hide ? 0 : 1; lv.pill.style.pointerEvents = hide ? "none" : "auto"; }
    if (lv.roof) lv.lg.children.forEach(o => { if (o.isCSS2DObject) o.element.style.opacity = lv.op < .3 ? 0 : 1; });
  }));
  if (KART.on) kartCam(dt); else { controls.update(); clampTarget(); }
  renderer.render(scene, camera);
  labels.render(scene, camera);
}

await document.fonts.ready;
host.querySelector(".b3-loading")?.remove();
let firstSize = true;
new ResizeObserver(() => { if (firstSize && host.clientWidth) { firstSize = false; const h = home(); camera.position.copy(h.pos); controls.target.copy(h.tgt); } }).observe(host);
window.Campus3D = {
  sync() { resize(); repaint(); },
  focus(...a) { if (KART.on) kartStop(); setFocus(...a); },
};
requestAnimationFrame(loop);
window.dispatchEvent(new Event("campus3d-ready"));





