// THE FIRE LAB (a shared tool, not part of either game): a fire whose logs glow, on bare ground or in a ring of stones,
// at dusk or in daylight. The fire itself is ../../shared/fire/fire.js (makeFire; nothing in it knows about this page):
// charred split logs whose cracks glow, hottest at the heart, a soft glow between them, a few small flames, a spark now
// and then, the warm flicker on the ground. Its states (laid cold, catching, burning, dying down, embers) and its sizes
// (a campfire, a hearth's fire, a big one, and the lays a furnace or a smelter would want) are all settings here.
// The camera (orbit.js): orbit by default (drag turns round the fire, wheel or pinch zooms, right-drag or two fingers
// slide, double-click a spot to orbit it), or fly (WASD, Space up, C down, Shift faster, drag to look).
//   ?size=camp|star|hearth|big|cabin|coals   ?state=cold|catching|burning|dying|embers   ?light=dusk|day   ?ring=0|1
//   ?view=close|three|camp|walk|far|above   ?quality=potato|normal|gaming   ?count=1|6   ?pause (the clock stands still
//   until __fire.advance(seconds): for pictures)   ?closed (no windows open)   any setting by name
import * as THREE from 'three';
import { makeFire, FIRE_SIZES, FIRE_DEFAULTS, FIRE_U, setFireClock, fireLevels, warmTouch, setWarmth } from '../../shared/fire/fire.js?v=1';
import { rockGeometry } from './lib/rock.js?v=1';
import { makeRubbleTexture } from './lib/stonetex.js?v=1';
import { makeMenus } from './windows.js?v=1';
import { makeCamera } from './orbit.js?v=1';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
let paused = Q.has('pause');
if (Q.has('studio')) document.body.classList.add('studio');

// ---- the settings: a ready-made fire, then anything named in the address ----
const LAB = { ring: 1, light: 'dusk', wind: 0.15, windDir: 40, count: 1, state: 'burning' };
let size = FIRE_SIZES[Q.get('size')] ? Q.get('size') : 'camp';
let S = { ...FIRE_DEFAULTS, ...LAB, ...FIRE_SIZES[size].s, seed: 7 };
for (const k of Object.keys(S)) if (Q.get(k) != null) S[k] = isNaN(+Q.get(k)) ? Q.get(k) : +Q.get(k);
if (!Q.get('quality') && phone) S.quality = 'potato';

// ---- the clock: the fires' own (setFireClock), standing still under ?pause ----
let T = 100;
setFireClock(() => T);

// ---- three.js: the renderer, the sky, the light ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;          // (as Mathwood's valley)
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, 1, 0.03, 900);
const SKY = { top: new THREE.Color(), low: new THREE.Color() };
scene.fog = new THREE.Fog(0x000000, 30, 260);
const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY.top }, low: { value: SKY.low } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 low; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(low, top, pow(h, 0.45)), 1.0);\n#include <colorspace_fragment>\n}' }));
dome.renderOrder = -10; scene.add(dome);
const sun = new THREE.DirectionalLight(0xffffff, 1), hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 1);
sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
{ const sc = sun.shadow.camera; sc.left = sc.bottom = -9; sc.right = sc.top = 9; sc.near = 1; sc.far = 80; }
scene.add(sun, sun.target, hemi);
// dusk: the sun just down, a deep blue sky with a warm edge, the land nearly dark; daylight: an afternoon sun
const LIGHTS = {
  dusk: { label: 'Dusk', tip: 'The sun just down: a deep blue sky with a warm band low in the west, the ground nearly dark. The fire is the brightest thing about.',
    top: 0x0d1630, low: 0x6a4a52, fog: 0x2a2630, sun: 0xff9a66, sunI: 0.3, sunDir: [-0.8, 0.12, -0.3], sky: 0x3a4a78, ground: 0x15100c, hemiI: 0.9, exposure: 1.0, bright: 1, patch: 0.14, warm: 1 },
  day: { label: 'Daylight', tip: 'An afternoon sun: the glow has to hold its own against the light, as a fire in a sunny meadow does (fainter, the cracks still showing).',
    top: 0x6a93c4, low: 0xd6d6cc, fog: 0xc8ccc8, sun: 0xfff0d8, sunI: 2.4, sunDir: [0.45, 0.8, 0.55], sky: 0xb4c6dc, ground: 0x5a5040, hemiI: 1.25, exposure: 1.0, bright: 1.8, patch: 0.1, warm: 0.2 },
};
function applyLight() {
  const L = LIGHTS[S.light] || LIGHTS.dusk;
  SKY.top.set(L.top); SKY.low.set(L.low); scene.fog.color.set(L.fog);
  sun.color.set(L.sun); sun.intensity = L.sunI; sun.position.set(...L.sunDir).normalize().multiplyScalar(30); sun.target.position.set(0, 0, 0);
  hemi.color.set(L.sky); hemi.groundColor.set(L.ground); hemi.intensity = L.hemiI;
  renderer.toneMappingExposure = L.exposure; FIRE_U.uBright.value = L.bright; FIRE_U.uPatch.value = L.patch;
  renderer.shadowMap.enabled = S.quality !== 'potato' && S.light === 'day';
}

// ---- the ground: packed bare earth round the fire, short dry grass beyond (one mesh, colours in its corners) ----
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const groundH = (x, z) => (Math.sin(x * 0.21 + z * 0.13) + Math.sin(z * 0.17 - x * 0.07)) * 0.06 * ss(3, 12, Math.hypot(x, z));
const groundMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97 });   // (the fire's own glow lies on it)
let groundMesh = null;
function buildGround() {
  if (groundMesh) { scene.remove(groundMesh); groundMesh.geometry.dispose(); }
  const xs = [], step = (v) => (Math.abs(v) < 4 ? (phone ? 0.25 : 0.16) : Math.abs(v) < 20 ? 1 : 4);
  for (let v = -120; v <= 120.01; v += step(v)) xs.push(+v.toFixed(3));
  const n = xs.length, pa = new Float32Array(n * n * 3), col = new Float32Array(n * n * 3), gi = [];
  const dirt = new THREE.Color(0.2, 0.15, 0.11), dark = new THREE.Color(0.13, 0.12, 0.11), grass = new THREE.Color(0.2, 0.22, 0.09), dry = new THREE.Color(0.36, 0.32, 0.17), c = new THREE.Color();
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = xs[i], z = xs[j], k = (j * n + i) * 3, r = Math.hypot(x, z) + (Math.sin(x * 2.3) + Math.sin(z * 1.9)) * 0.12;
    pa.set([x, groundH(x, z), z], k);
    const nz = (Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.7 - x * 0.3) * 0.5 + 0.5) * 0.7 + (Math.sin(x * 3.1 + z * 2.3) * 0.5 + 0.5) * 0.3;
    c.copy(grass).lerp(dry, nz * 0.7).lerp(dirt, 1 - ss(1.3, 2.8, r)).lerp(dark, (1 - ss(0.1, S.width * 1.1, r)) * 0.7);   // (ash and soot trodden into the ground round the fire)
    col.set([c.r, c.g, c.b], k);
  }
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; gi.push(a, a + n, a + n + 1, a, a + n + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pa, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.setIndex(gi); geo.computeVertexNormals();
  groundMesh = new THREE.Mesh(geo, groundMat); groundMesh.receiveShadow = true; scene.add(groundMesh);
}

// ---- the ring of stones: loose field rocks round the fire (Montana's rock maker, lib/rock.js), each settled into
// the ground, wearing the Stone Lab's rock picture and bumps (lib/stonetex.js); sooty on the side toward the fire,
// lit warm on that side only (warmTouch) and left dark on their backs ----
const RT = makeRubbleTexture();
const stoneMat = warmTouch(new THREE.MeshStandardMaterial({ vertexColors: true, map: RT.map, normalMap: RT.normalMap, roughness: 0.93 }));
let ringMesh = null;
function mul(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function buildRing(cx, cz, w, seed) {
  const r = mul(seed), R = w * 0.58 + 0.16, P = [], C = [], UVs = [], n = Math.max(8, Math.round(R * 2 * Math.PI / 0.25));
  const v = new THREE.Vector3(), M = new THREE.Matrix4(), Qr = new THREE.Quaternion(), Sc = new THREE.Vector3(), E = new THREE.Euler();
  for (let i = 0; i < n; i++) {
    const a = (i + (r() - 0.5) * 0.3) / n * Math.PI * 2, rr = R + (r() - 0.5) * 0.05, sx = cx + Math.cos(a) * rr, sz = cz + Math.sin(a) * rr;
    const rad = 0.095 + r() * 0.04, g = rockGeometry(Math.floor(r() * 1000), 1), p = g.attributes.position, col = g.attributes.color;
    const shade = 0.42 + r() * 0.2, tint = [shade * (1.02 + r() * 0.05), shade, shade * (0.93 + r() * 0.05)];
    Sc.set(rad * (1.05 + r() * 0.25), rad * (0.85 + r() * 0.3), rad * (0.8 + r() * 0.2));
    M.compose(v.set(0, 0, 0), Qr.setFromEuler(E.set((r() - 0.5) * 0.2, -a + r() * 0.6, (r() - 0.5) * 0.2)), Sc);
    for (let k = 0; k < p.count; k++) {
      v.fromBufferAttribute(p, k).applyMatrix4(M);
      const toIn = -(Math.cos(a) * v.x + Math.sin(a) * v.z) / rad, soot = 1 - 0.6 * ss(-0.3, 0.9, toIn) * ss(-0.2, 0.6, v.y / rad + 0.3);
      const x = sx + v.x, z = sz + v.z;
      P.push(x, groundH(x, z) + v.y + Sc.y * 0.25, z);   // (its foot a quarter of its height down into the ground)
      C.push(col.getX(k) * tint[0] * soot, col.getY(k) * tint[1] * soot, col.getZ(k) * tint[2] * soot);
      UVs.push(x / 0.7 + v.y * 0.9, z / 0.7 - v.y * 0.6);
    }
    g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(UVs, 2));
  return g;
}

// ---- the fires: one, or six round a camp for the counts ----
let fires = [], built = 0;
const SPOTS = { 1: [[0, 0]], 6: [[0, 0], [5, 3], [-5, 4], [8, -5], [-7, -6], [1, -9]] };
function build() {
  for (const f of fires) f.dispose();
  fires = [];
  if (ringMesh) { scene.remove(ringMesh); ringMesh.geometry.dispose(); ringMesh = null; }
  const spots = SPOTS[S.count] || SPOTS[1], rings = [];
  spots.forEach(([x, z], i) => {
    const F = makeFire({ ...S, seed: S.seed * 31 + i * 7, ground: (lx, lz) => groundH(x + lx, z + lz) - groundH(x, z), state: 'burning' });
    F.group.position.set(x, groundH(x, z), z);
    scene.add(F.group); fires.push(F);
    if (S.ring) rings.push(buildRing(x, z, S.width, S.seed * 13 + i));
  });
  if (rings.length) {
    const P = [], C = [], U = []; for (const g of rings) { P.push(...g.attributes.position.array); C.push(...g.attributes.color.array); U.push(...g.attributes.uv.array); g.dispose(); }
    let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g = mergeVertices(g, 1e-5); g.computeVertexNormals();   // (rounded: the faces that meet share their corners' normals)
    ringMesh = new THREE.Mesh(g, stoneMat); ringMesh.castShadow = ringMesh.receiveShadow = true; scene.add(ringMesh);
  }
  setState(S.state, true);
  buildGround(); applyLight(); built++;
  refreshNumbers();
}

// ---- the states, and "watch it burn": catching, burning a while, dying down to embers ----
const STATE_TIP = {
  cold: 'Laid and cold: plain split logs, the bark on one face, nothing lit.',
  catching: 'Just lit: the char spreads out from the heart along the logs, the cracks open and begin to glow, the flames flare up.',
  burning: 'Burning well: black char, the cracks glowing yellow-white deep in, orange further out, dull red toward the cold ends; a few small flames.',
  dying: 'Dying down: the flames go, grey ash creeps over the char, the logs sink lower, the glow dims to orange and red.',
  embers: 'Embers: the logs burnt down in grey ash, the cracks alone still glowing, dim.',
};
let story = null;
function setState(st, quiet) {
  S.state = st; story = null;
  for (const F of fires) F.set(st, { catch: 8, die: 30 });
  if (!quiet) syncWin('state');
}
function watch() {
  story = { t0: T, steps: [[0, 'cold'], [1.5, 'catching'], [10, 'burning'], [22, 'dying'], [53, 'embers']], i: 0 };
  syncWin('state');
}
function stepStory() {
  if (!story) return;
  const s = story.steps[story.i];
  if (s && T - story.t0 >= s[0]) {
    for (const F of fires) { if (s[1] === 'burning' || s[1] === 'embers') continue; F.set(s[1], { catch: 8, die: 30, now: story.t0 + s[0] }); }
    S.state = s[1]; story.i++; syncWin('state');
    if (story.i >= story.steps.length) story = null;
  }
}

// ---- the camera: the ready-made views ----
const cam = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 };
let CAM = null;
function lookFrom(from, at) { cam.pos.copy(from); const to = at.clone().sub(from); cam.yaw = Math.atan2(-to.x, -to.z); cam.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z)); if (CAM) CAM.lookFrom(from.toArray(), at.toArray()); }
const VIEWS = {
  close: ['Close up', 'Down close to the logs, a little above them: the cracks and the heart'],
  three: ['Three-quarter', 'Standing by the fire, a step back'],
  camp: ['At camp', 'Where someone sitting at the camp would see it from, about four metres off'],
  walk: ['Walking up', 'From about twelve metres: a player walking up to a camp'],
  far: ['Far off', 'From about thirty metres: a camp seen across the valley'],
  above: ['From above', 'Looking down on the lay of the logs'],
};
let view = Q.get('view') || 'three';
function setView(v) {
  view = v; const w = S.width, h = new THREE.Vector3(0, w * 0.2, 0);
  if (v === 'close') lookFrom(new THREE.Vector3(w * 0.85, w * 0.62, w * 1.05), new THREE.Vector3(0, w * 0.17, 0));
  else if (v === 'camp') lookFrom(new THREE.Vector3(2.6, 1.25, 3.2), h);
  else if (v === 'walk') lookFrom(new THREE.Vector3(7, 1.7, 9.5), h);
  else if (v === 'far') lookFrom(new THREE.Vector3(18, 2.2, 24), h);
  else if (v === 'above') lookFrom(new THREE.Vector3(0.01, w * 2.6 + 0.8, w * 0.4), new THREE.Vector3(0, 0, 0));
  else lookFrom(new THREE.Vector3(w * 1.3 + 0.5, w * 1.0 + 0.5, w * 1.7 + 0.8), h);
  // (an upright phone sees less across: step back along the view until the same width fits)
  if (camera.aspect < 1.2 && v !== 'far' && v !== 'walk') {
    const f = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)), d = cam.pos.distanceTo(h);
    lookFrom(cam.pos.clone().addScaledVector(f, -d * (1.2 / camera.aspect - 1) * 0.5), h);
  }
  for (const b of document.querySelectorAll('#views .chip')) b.classList.toggle('on', b.dataset.v === v);
}
{ const bar = document.getElementById('views'); for (const [k, [label, tip]] of Object.entries(VIEWS)) { const b = el('button', 'chip', label); b.dataset.v = k; b.title = tip; b.onclick = () => setView(k); bar.append(b); } }
function placeCamera() { camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); }
canvas.addEventListener('pointerdown', () => hideTip());

// ---- the menus ----
const m2 = (v) => (+v).toFixed(2) + ' m', whole = (v) => String(Math.round(v)), pct = (v) => Math.round(v * 100) + '%', deg = (v) => Math.round(v) + '°', times = (v) => (+v).toFixed(2) + '×';
const RANGES = { width: [0.3, 2.4, 0.05], logs: [1, 12, 1], lean: [15, 75, 1], sides: [4, 7, 1], hot: [0.3, 1.6, 0.05], flames: [0, 2, 0.05], sparks: [0, 2, 0.05], wind: [0, 1, 0.01], windDir: [0, 360, 5], seed: [1, 60, 1] };
const LAYS = [['tent', 'Leaning in'], ['star', 'Star'], ['cabin', 'Log cabin'], ['across', 'Laid across'], ['heap', 'Heap of coals']];
const WIN = {
  logs: { label: 'The logs', items: [
    ['width', 'Across', 'How far across the fire is, from one log\'s foot to the other side: a small campfire is a little under a metre, a hearth\'s fire about 60 centimetres, a bonfire two metres or more.', m2],
    ['logs', 'Logs', 'How many logs are on the fire.', whole],
    ['lay', 'Laid', 'pick', LAYS, 'How the logs are laid. Leaning in: stood up leaning on each other over the middle. Star: lying flat, their ends pushed together in the middle (pushed in as they burn). Log cabin: crossed in pairs, each pair on the last. Laid across: side by side, as on a hearth\'s andirons. Heap of coals: short pieces in a low pile, as a furnace or a smelter would hold.'],
    ['lean', 'Lean', 'Leaning in only: how steeply the logs stand, from lying nearly flat to nearly upright.', deg],
    ['sides', 'Faces', 'How many flat faces each log has round it: four is a squared log, five or six a split log, seven nearly round. One face keeps its bark.', whole],
    ['seed', 'Another lay', 'The same fire laid again a little differently: each log its own length, lean, thickness and cracks.', whole],
  ] },
  heat: { label: 'Heat', items: [
    ['hot', 'How hot', 'How far in from the heart the cracks glow and how bright: a low fire at the left, a roaring one at the right.', times],
    ['flames', 'Flames', 'How many flames lick up from the heart, and how tall. The logs are the show: at none there are no flames at all, only the glow.', times],
    ['sparks', 'Sparks', 'How often a spark rises from the heart, drifts and winks out.', times],
  ] },
  wind: { label: 'Wind', items: [
    ['wind', 'Wind', 'How hard the wind leans the flames and carries the sparks.', pct],
    ['windDir', 'From', 'Which way the wind leans them, in degrees round the fire.', deg],
  ] },
  scene: { label: 'Scene', items: [
    ['light', 'Light', 'pick', Object.entries(LIGHTS).map(([k, v]) => [k, v.label]), 'Dusk: the sun just down, the fire the brightest thing about. Daylight: an afternoon sun, as most of a game is played.'],
    ['ring', 'Stone ring', 'toggle', 'A ring of loose field stones round the fire, settled into the ground, sooty and lit warm on the side toward the fire, dark on their backs. Off: the fire on bare ground.'],
    ['count', 'Fires', 'pick', [[1, 'One'], [6, 'Six']], 'One fire, or six about the place, to see what many fires cost (all six share the same two materials).'],
  ] },
  detail: { label: 'Detail', items: [
    ['quality', 'Quality', 'pick', [['potato', 'Potato'], ['normal', 'Normal'], ['gaming', 'Gaming']], 'How much detail: Potato for weak phones (logs in fewer pieces, fewer flames and sparks), Gaming for everything (finer cracks in the char, more sparks, the logs\' shadows).'],
  ] },
};
const MENU = [
  { id: 'fires', label: 'Fires', title: 'Ready-made fires' }, { id: 'state', label: 'State', title: 'Lit, burning, dying' }, { id: 'logs', label: 'Logs', title: WIN.logs.label },
  { id: 'heat', label: 'Heat', title: WIN.heat.label }, { id: 'wind', label: 'Wind', title: WIN.wind.label }, { id: 'scene', label: 'Scene', title: WIN.scene.label },
  { id: 'detail', label: 'Detail', title: WIN.detail.label }, { id: 'numbers', label: 'Counts', title: 'Triangles, draw calls, frame time' },
];
const menus = Q.has('studio') ? null : makeMenus({ items: MENU, title: 'Fire', store: 'firelab.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.getElementById('top').getBoundingClientRect().bottom });
const ray3 = new THREE.Raycaster();
CAM = makeCamera({
  canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, clear: 0.08, store: 'firelab.camera', menus, hint: document.querySelector('.sl-hint'),
  ground: (x, z) => (Math.abs(x) > 120 || Math.abs(z) > 120 ? null : groundH(x, z)),
  pick: (cx, cy, R) => { ray3.set(new THREE.Vector3(...R.o), new THREE.Vector3(...R.d)); ray3.far = 300; const hit = ray3.intersectObjects([groundMesh, ringMesh, ...fires.map((f) => f.solid)].filter(Boolean), false)[0]; return hit ? hit.point.toArray() : null; },
  near: 0.3, far: 90, reach: () => Math.max(1.5, cam.pos.length()), speed: () => 3,
  fly: { fast: 3, wheel: () => 0.012, pinch: () => 0.03, slide: () => 0.01, look: 0.0042, lookY: -1, level: false, floor: true },
});
const tipBox = document.getElementById('tip');
let tipTimer = 0;
function showTip(text) { tipBox.textContent = text; tipBox.hidden = false; clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 9000); }
function hideTip() { tipBox.hidden = true; }
tipBox.onclick = hideTip;
const LIVE = new Set(['light', 'wind', 'windDir']);   // (changes that need no new fire)
const made = {};
function control(it) {
  const [k, label, a, b, c] = it, row = el('div', 'cw-slider');
  const tip = a === 'pick' ? c : a === 'toggle' ? b : a;
  row.title = tip;
  const name = el('span', 'kl-label', label); name.onclick = () => showTip(label + ': ' + tip); name.style.cursor = 'help';
  if (a === 'toggle') {
    const ch = el('button', 'chip', S[k] ? 'On' : 'Off'); ch.title = tip;
    const sync = () => { ch.classList.toggle('on', !!S[k]); ch.textContent = S[k] ? 'On' : 'Off'; ch.setAttribute('aria-pressed', String(!!S[k])); };
    ch.onclick = () => { S[k] = S[k] ? 0 : 1; sync(); changed(k); }; sync(); row.append(name, ch); return { row, sync };
  }
  if (a === 'pick') {
    const chips = b.map(([v, text]) => { const ch = el('button', 'chip', text); ch.title = tip; ch.onclick = () => { S[k] = v; changed(k); }; return [v, ch]; });
    const sync = () => { for (const [v, ch] of chips) ch.classList.toggle('on', S[k] === v); };
    sync(); row.append(name, ...chips.map((x) => x[1])); return { row, sync };
  }
  const [lo, hi, step] = RANGES[k], fmt = b || ((v) => String(v));
  const inp = el('input'); inp.type = 'range'; inp.min = lo; inp.max = hi; inp.step = step; inp.title = tip; inp.setAttribute('aria-label', label);
  const val = el('span', 'kl-val');
  const sync = () => { inp.value = S[k]; val.textContent = fmt(S[k]); };
  inp.oninput = () => { S[k] = +inp.value; val.textContent = fmt(S[k]); changed(k, true); };
  sync(); row.append(name, inp, val); return { row, sync };
}
function refresh(id) {
  if (!menus) return;
  const body = menus.body(id);
  if (id === 'fires') {
    if (!made.fires) {
      const box = el('div', 'ww-presets');
      made.fires = Object.entries(FIRE_SIZES).map(([k, p]) => { const b = el('button', 'chip', p.label); b.title = p.tip; b.onclick = () => { size = k; S = { ...S, ...p.s }; for (const id2 of Object.keys(WIN)) syncWin(id2); changed('size'); setView(view); showTip(p.label + ': ' + p.tip); }; box.append(b); return [k, b]; });
      body.append(box, el('div', 'cw-note', 'Each is a starting point: every number in the other windows can be changed after. Hover over a name (or tap it) for what it is.'));
    }
    for (const [k, b] of made.fires) b.classList.toggle('on', k === size);
  } else if (id === 'state') {
    if (!made.state) {
      const sec = el('div', 'cw-sec'), row = el('div', 'cw-row');
      made.state = Object.entries(STATE_TIP).map(([k, tip]) => { const b = el('button', 'chip', { cold: 'Laid cold', catching: 'Catching', burning: 'Burning', dying: 'Dying down', embers: 'Embers' }[k]); b.title = tip; b.onclick = () => { setState(k); showTip(b.textContent + ': ' + tip); }; row.append(b); return [k, b]; });
      const go = el('button', 'chip', 'Watch it burn'); go.title = 'The whole life of the fire in under a minute: laid cold, lit, catching, burning, dying down to embers.'; go.onclick = () => watch();
      const hold = el('button', 'chip', 'Pause'); hold.title = 'Stop the fire\'s clock (the flames, sparks and glow stand still) to look closely; again to go on.'; hold.onclick = () => { paused = !paused; hold.classList.toggle('on', paused); };
      made.stateGo = go; made.hold = hold;
      sec.append(row, el('div', 'cw-row')); sec.lastChild.append(go, hold);
      made.stateNote = el('div', 'cw-note');
      body.append(sec, made.stateNote, el('div', 'cw-note', 'Hover over a state (or tap it) for what it looks like. Changing state writes four numbers into the fire once; nothing else is done each frame.'));
    }
    for (const [k, b] of made.state) b.classList.toggle('on', k === S.state);
    made.stateGo.classList.toggle('on', !!story);
  } else if (id === 'numbers') { if (!made.numbers) { made.numbers = el('div', 'cw-sum'); body.append(made.numbers, el('div', 'cw-note', 'A fire is two draws: the logs with their bed of embers (one mesh), and its glow, flames and sparks (one more). Every fire shares the same two materials. The ground, the stones and the sky are the lab\'s, not the fire\'s.')); } refreshNumbers(); }
  else if (WIN[id]) { if (!made[id]) { made[id] = WIN[id].items.map(control); const sec = el('div', 'cw-sec'); for (const c of made[id]) sec.append(c.row); body.append(sec); } syncWin(id); }
}
function syncWin(id) {
  if (id === 'state' || id === 'fires') { if (menus && menus.isOpen(id)) refresh(id); return; }
  if (made[id] && WIN[id]) for (const c of made[id]) c.sync();
}
let rebuildAt = 0;
function changed(k, sliding) {
  if (k !== 'size' && FIRE_SIZES[size] && k in FIRE_SIZES[size].s) size = null;
  for (const id of Object.keys(WIN)) syncWin(id);
  syncWin('fires');
  if (k === 'light') { applyLight(); return; }
  if (LIVE.has(k)) return;
  rebuildAt = performance.now() + (sliding ? 120 : 0);
}
let frameMs = 0, calls = 0, tris = 0, fps = 0;
function refreshNumbers() {
  if (!made.numbers || !fires.length) return;
  const I = fires[0].info, lv = fires[0].levels();
  made.numbers.innerHTML = `<b>${fires.length === 1 ? 'one fire' : fires.length + ' fires'}: ${fires.length * I.draws} draws, ${(fires.length * I.triangles).toLocaleString()} triangles</b><br>`
    + `each: logs and bed ${I.logTriangles} triangles (${I.logs} logs), glow ${I.glowTriangles} (${I.flames} flames, ${I.sparks} sparks)<br>`
    + `whole view: ${tris.toLocaleString()} triangles in ${calls} draw calls<br>`
    + `frame: ${frameMs.toFixed(2)} ms to hand the frame over, ${fps.toFixed(0)} a second<br>`
    + `now: ${lv.phase}, heat ${pct(lv.heat)}, flames ${pct(Math.max(0, lv.flames))}, ash ${pct(lv.ash)}<br>`
    + `each frame on the processor: the clock (one number); state changes: one small upload`;
}

// ---- the loop ----
const status = document.getElementById('status');
let last = performance.now(), shown = 0, frames = 0, fpsT = 0, ready = false, tickFrames = 0;
const lv = {}, hp = new THREE.Vector3();
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (rebuildAt && now >= rebuildAt) { rebuildAt = 0; build(); }
  if (!paused) T += dt;
  stepStory();
  const a = S.windDir * Math.PI / 180; FIRE_U.uWind.value.set(Math.cos(a) * S.wind, Math.sin(a) * S.wind);
  // (the warm light on the stones and the ground: the nearest four fires, a few numbers each)
  for (let i = 0; i < 4; i++) { const F = fires[i]; if (!F) { setWarmth(i, hp.set(0, -1e4, 0), 0, 0); continue; } F.levels(lv); hp.copy(F.heart).add(F.group.position); setWarmth(i, hp, (LIGHTS[S.light] || LIGHTS.dusk).warm * lv.heat * S.hot * (0.85 + 0.15 * Math.sin(T * 7.3 + i) * Math.sin(T * 3.1)), S.width * 2.2 + 0.6); }
  CAM.update(dt);
  placeCamera();
  const t0 = performance.now();
  renderer.render(scene, camera);
  frameMs += (performance.now() - t0 - frameMs) * 0.1; calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  if (now - shown > 500) { shown = now; const I = fires[0].info; fires[0].levels(lv); status.textContent = `${lv.phase} · ${(fires.length * I.triangles).toLocaleString()} triangles · ${fires.length * I.draws} draws (view ${calls}) · ${fps.toFixed(0)} fps`; if (menus && menus.isOpen('numbers')) refreshNumbers(); if (menus && menus.isOpen('state')) refresh('state'); }
  if (!ready && ++tickFrames > 2) { ready = true; const l = document.getElementById('loading'); if (l) l.remove(); window.__fire.ready = true; }
}
resize();
build();
setView(view);
window.__fire = {
  ready: false, get S() { return S; }, get fires() { return fires; }, renderer, scene, camera, cam, CAM, THREE, setView, FIRE_U, fireLevels,
  set(k, v) { if (typeof k === 'object') Object.assign(S, k); else S[k] = v; for (const id of Object.keys(WIN)) syncWin(id); if (k === 'light') applyLight(); else if (!LIVE.has(k)) build(); },
  size(k) { size = k; S = { ...S, ...FIRE_SIZES[k].s }; build(); setView(view); },
  state: (st) => setState(st), watch, get story() { return story; },
  pause(on = true) { paused = on; }, advance(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) { T += step; stepStory(); } },
  get time() { return T; },
  info: () => ({ ...fires[0].info, fires: fires.length, calls, tris, frameMs, fps }),
  lookFrom: (a, b) => lookFrom(new THREE.Vector3(...a), new THREE.Vector3(...b)),
};
// (a first visit on a wide screen starts with the ready-made fires and the states open)
{ let fresh = true; try { fresh = !sessionStorage.getItem('firelab.windows.v1'); } catch (_) { /* not kept */ } if (menus && fresh && !phone && innerWidth >= 700 && !Q.has('closed')) requestAnimationFrame(() => { menus.open('fires', true); menus.open('state', true); }); }
tick();
