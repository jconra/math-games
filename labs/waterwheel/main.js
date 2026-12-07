// THE WATER WHEEL LAB (a shared tool, not part of either game): one wooden water wheel, made in code from its numbers,
// on a creek bank: the kind (overshot, breastshot, undershot), its size, arms, rims, buckets or paddles, its iron, what
// it stands on, the trough, the water, the wood's wear, and the detail (a quality or a triangle budget). The wheel
// itself is lib/ (lib/waterwheel.js makeWaterWheel; nothing in it knows about this page).
// Fly: WASD (Space up, C down, Shift faster), drag to look, wheel forward and back; on a phone one finger looks, two
// pinch and slide.
//   ?preset=farm|mill|breast|survivors   ?view=three|side|buckets|hub|far|front   ?quality=potato|normal|gaming
//   ?tris=4000 (a budget)   ?pause (stands still until __ww.advance(seconds): for pictures)   any setting by name
import * as THREE from 'three';
import { makeWaterWheel, shared, stoneReady } from './lib/waterwheel.js?v=3';
import { settle, sizes, PRESETS, KINDS, RANGES, DEFAULTS } from './lib/rules.js?v=3';
import { makeMenus } from './windows.js';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const paused = Q.has('pause');
if (Q.has('studio')) document.body.classList.add('studio');

// ---- the settings: a ready-made wheel, then anything named in the address ----
let S = settle({ ...DEFAULTS, ...(PRESETS[Q.get('preset')] || PRESETS.farm).s });
for (const k of Object.keys(DEFAULTS)) if (Q.get(k) != null) S[k] = isNaN(+Q.get(k)) ? Q.get(k) : +Q.get(k);
if (Q.get('tris')) S.budget = +Q.get('tris');
if (!Q.get('quality') && phone) S.quality = 'potato';
S = settle(S);
let preset = Q.get('preset') || 'farm';

// ---- three.js: the renderer, the sky, the light ----
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!navigator.webdriver });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
const SKY_TOP = new THREE.Color(0x6a93c4), SKY_LOW = new THREE.Color(0xd6d6cc);
scene.fog = new THREE.Fog(SKY_LOW.clone(), 60, 420);
const camera = new THREE.PerspectiveCamera(42, 1, 0.05, 1500);
const dome = new THREE.Mesh(new THREE.SphereGeometry(1200, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: SKY_TOP }, low: { value: SKY_LOW } },
  vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: 'uniform vec3 top; uniform vec3 low; varying vec3 vP; void main(){ float h = clamp(normalize(vP).y, 0.0, 1.0); gl_FragColor = vec4(mix(low, top, pow(h, 0.5)), 1.0);\n#include <colorspace_fragment>\n}' }));
dome.renderOrder = -10; scene.add(dome);
const sun = new THREE.DirectionalLight(0xfff0d8, 2.4), sunDir = new THREE.Vector3(0.45, 0.8, 0.55).normalize();
sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target, new THREE.HemisphereLight(0xb4c6dc, 0x5a5040, 1.25));

// ---- the creek bank: a channel for the tail race (and the stream, for an undershot wheel), a hillside the trough
// comes down for an overshot or breast wheel. Its own shape for each wheel (the wheel's supports stand on it).
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
function groundFor(S) {
  // (the bed just wider than the wheel, the banks rising steeply to where the supports stand)
  const Z = sizes(S), cw = Math.max(Z.hw + 0.22, 0.7), slope = Math.max(0.45, Z.zb - 0.28 - cw), bed = -Math.max(0.75, Z.dip + 0.35), bank = 0.45;
  const pit = Z.K.flume ? -Z.R - 0.7 : -1e9;
  const hillH = Z.flumeOn ? Z.yFloor - 0.35 : 0, x0 = Z.xEnd - S.flumeLength;
  const hillEnd = x0 + 1.2, hillStart = Math.max(hillEnd + 2.5, Math.min(-Z.R - 2.4, hillEnd + 2.5 + hillH * 1.2));
  const wig = (x) => (x > Z.R + 4 ? Math.sin((x - Z.R - 4) * 0.08) * 2.2 * ss(Z.R + 4, Z.R + 18, x) : 0);
  const f = (x, z) => {
    const lumps = (Math.sin(x * 0.19 + z * 0.07) + Math.sin(z * 0.23 - x * 0.05)) * 0.12;
    const hill = Z.flumeOn ? hillH * ss(hillStart, hillEnd, x) : 0;
    const dz = Math.abs(z - wig(x)), c = (1 - ss(cw, cw + slope, dz)) * ss(pit - 0.6, pit + 0.2, x);
    return (bank + lumps + hill) * (1 - c) + bed * c;
  };
  f.channel = { cw, pit, wig, bed, slope };
  return f;
}
let ground = groundFor(S), groundMesh = null, creek = null, rocks = null;
function buildGround() {
  for (const m of [groundMesh, creek, rocks]) if (m) { scene.remove(m); m.geometry.dispose(); }
  // (a grid fine across the channel, where the banks are steep, and coarse away from it)
  const xs = [], zs = [];
  for (let x = -52; x <= 88.01; x += phone ? 1 : 0.7) xs.push(x);
  for (let z = -70; z < -6; z += 1.6) zs.push(z);
  for (let z = -6; z < 6; z += phone ? 0.2 : 0.12) zs.push(z);
  for (let z = 6; z <= 70.01; z += 1.6) zs.push(z);
  const geo = new THREE.BufferGeometry(), pa = new Float32Array(xs.length * zs.length * 3), gi = [];
  xs.forEach((x, i) => zs.forEach((z, j) => pa.set([x, 0, z], (i * zs.length + j) * 3)));
  for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const a = i * zs.length + j, b = a + zs.length; gi.push(a, a + 1, b + 1, a, b + 1, b); }
  geo.setAttribute('position', new THREE.BufferAttribute(pa, 3)); geo.setIndex(gi);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3);
  const grass = new THREE.Color(0.17, 0.22, 0.08), dry = new THREE.Color(0.36, 0.33, 0.17), mud = new THREE.Color(0.20, 0.16, 0.11), gravel = new THREE.Color(0.30, 0.28, 0.24), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = ground(x, z); p.setY(i, y);
    const n = (Math.sin(x * 0.9 + z * 0.4) * Math.sin(z * 0.7 - x * 0.3) * 0.5 + 0.5) * 0.7 + (Math.sin(x * 3.1 + z * 2.3) * 0.5 + 0.5) * 0.3;
    c.copy(grass).lerp(dry, n * 0.6);
    c.lerp(mud, ss(0.45, 0.05, y)); c.lerp(gravel, ss(-0.1, -0.5, y) * 0.8);
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  groundMesh = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true })); groundMesh.receiveShadow = true; scene.add(groundMesh);
  // the creek's water: the shared water picture (ripples) running downstream
  const ch = ground.channel, xa = Math.max(-52, ch.pit - 0.5), xb = 88, rows = [];   // (the water reaches up the banks a little; the bank hides its edge)
  for (let x = xa; x <= xb + 0.01; x += 2) rows.push(x);
  const wpos = [], wuv = [], wtile = [], wflow = [], wa = [], widx = [], half = ch.cw + ch.slope * 0.7, speed = (0.4 + 2.0 * S.flow) * 0.55;
  rows.forEach((x, i) => { for (const z of [-half, 0, half]) { wpos.push(x, 0, z + ch.wig(x)); wuv.push(x / 3, (z + half) / 3); wtile.push(2); wflow.push(speed / 3, 0); wa.push(z ? 0.75 : 0.95); } if (i) { const a = (i - 1) * 3; widx.push(a, a + 1, a + 4, a, a + 4, a + 3, a + 1, a + 2, a + 5, a + 1, a + 5, a + 4); } });
  const wg = new THREE.BufferGeometry();
  wg.setAttribute('position', new THREE.Float32BufferAttribute(wpos, 3)); wg.setAttribute('uv', new THREE.Float32BufferAttribute(wuv, 2));
  wg.setAttribute('tile', new THREE.Float32BufferAttribute(wtile, 1)); wg.setAttribute('flow', new THREE.Float32BufferAttribute(wflow, 2)); wg.setAttribute('alpha', new THREE.Float32BufferAttribute(wa, 1)); wg.setIndex(widx);
  creek = new THREE.Mesh(wg, shared().water); creek.renderOrder = 1; scene.add(creek);
  // stones along the banks (one mesh)
  const parts = [], r = mul(7);
  for (let i = 0; i < 46; i++) {
    const x = ch.pit + 1 + r() * 40, side = r() < 0.5 ? -1 : 1, z = side * (ch.cw + 0.1 + r() * (ch.slope + 1.2)) + ch.wig(x), s = 0.12 + r() * 0.4;
    if (Math.abs(x) < sizes(S).R + 1.5 && Math.abs(z) < 3.5) continue;
    const g = new THREE.DodecahedronGeometry(s, 0); g.scale(1, 0.55, 0.8 + r() * 0.4); g.rotateY(r() * 6); g.translate(x, ground(x, z) + s * 0.15, z); parts.push(g);
  }
  rocks = new THREE.Mesh(merge(parts), new THREE.MeshLambertMaterial({ color: 0x8a8478 })); rocks.castShadow = rocks.receiveShadow = true; scene.add(rocks);
}
function mul(seed) { let s = seed >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
function merge(gs) {
  const pos = [], nor = [], idx = []; let base = 0;
  for (const g of gs) { const ng = g.toNonIndexed(); ng.computeVertexNormals(); pos.push(...ng.attributes.position.array); nor.push(...ng.attributes.normal.array); for (let i = 0; i < ng.attributes.position.count; i++) idx.push(base + i); base += ng.attributes.position.count; g.dispose(); ng.dispose(); }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setIndex(idx); return m;
}

// ---- the wheel ----
let W = null, stoneOk = false;
function build() {
  ground = groundFor(S);
  if (W) { scene.remove(W.group); W.dispose(); }
  W = makeWaterWheel(S, { ground, shadows: S.quality !== 'potato' });
  W.look(S);
  scene.add(W.group);
  stoneReady.then(() => { stoneOk = true; });   // (the stone's weathering noise is painted once, the first time a wheel has piers)
  buildGround();
  renderer.shadowMap.enabled = S.quality !== 'potato';
  const R = W.Z.R, span = Math.max(R * 2.6, W.info.outer * 2.4, S.flumeLength * 1.2);
  sun.position.copy(sunDir).multiplyScalar(span * 2).add(new THREE.Vector3(-S.flumeLength * 0.3, 0, 0)); sun.target.position.set(-S.flumeLength * 0.3, W.Z.axleY * 0.5, 0);
  const sc = sun.shadow.camera; sc.left = sc.bottom = -span; sc.right = sc.top = span; sc.near = 0.5; sc.far = span * 5; sc.updateProjectionMatrix();
  refreshNumbers();
}

// ---- the camera: fly, and the ready-made views ----
const cam = { pos: new THREE.Vector3(), yaw: 0, pitch: 0 }, keys = new Set();
function lookFrom(from, at) { cam.pos.copy(from); const to = at.clone().sub(from); cam.yaw = Math.atan2(-to.x, -to.z); cam.pitch = Math.atan2(to.y, Math.hypot(to.x, to.z)); }
const VIEWS = {
  three: ['Three-quarter', 'From downstream and to one side, a little above'],
  side: ['Side-on', 'Square to the wheel, along the axle'],
  front: ['Downstream', 'From downstream, looking up the tail race at the wheel and the trough'],
  buckets: ['Buckets', 'Close on the buckets near the top, where the water pours in'],
  hub: ['Hub', 'Close on the hub, the arms and the bearing'],
  far: ['Walking distance', 'From about thirty paces off, as a player would see it'],
};
let view = Q.get('view') || 'three';
function setView(v) {
  view = v; const Z = W.Z, R = Z.R, c = new THREE.Vector3(0, Z.axleY, 0);
  if (v === 'side') lookFrom(new THREE.Vector3(-0.3, Z.axleY + 0.3, R * 3.4 + 2.5), c.clone().add(new THREE.Vector3(-0.3, 0, 0)));
  else if (v === 'front') lookFrom(new THREE.Vector3(R * 3.2 + 5, Z.axleY * 0.9 + 0.5, 2.0), new THREE.Vector3(-R * 0.4, Z.axleY, 0));
  else if (v === 'buckets') { const a = Z.spin < 0 ? 0.6 : 2.4, p = new THREE.Vector3(Math.cos(a) * R, Z.axleY + Math.sin(a) * R, 0); lookFrom(p.clone().add(new THREE.Vector3(Math.cos(a) * 1.4 + 0.3, 1.3, Z.hw + 1.6)), p); }
  else if (v === 'hub') lookFrom(new THREE.Vector3(R * 0.55 + 0.4, Z.axleY + 0.35, Z.zb + 1.9 + R * 0.15), new THREE.Vector3(0, Z.axleY, Z.sideOut));
  else if (v === 'far') lookFrom(new THREE.Vector3(R + 18, 2.4, 20), new THREE.Vector3(-R * 0.4, Z.axleY * 0.7, 0));
  else lookFrom(new THREE.Vector3(R * 1.9 + 2.5, Z.axleY + R * 0.75 + 1, R * 2.2 + 3.5), new THREE.Vector3(-R * 0.25, Z.axleY * 0.8, 0));
  // (an upright phone sees less across: step back along the view until the same width fits)
  if (camera.aspect < 1.2 && v !== 'far') { const f = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)), d = cam.pos.distanceTo(c); cam.pos.addScaledVector(f, -d * (1.2 / camera.aspect - 1) * 0.55); }
  for (const b of document.querySelectorAll('#views .chip')) b.classList.toggle('on', b.dataset.v === v);
}
{ const bar = document.getElementById('views'); for (const [k, [label, tip]] of Object.entries(VIEWS)) { const b = el('button', 'chip', label); b.dataset.v = k; b.title = tip; b.onclick = () => setView(k); bar.append(b); } }
function placeCamera() { camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); }
addEventListener('keydown', (e) => { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return; if (e.ctrlKey || e.metaKey) return; keys.add(e.code); if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
{ const P = new Map(); let pinch = 0, mid = null;
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); pinch = 0; hideTip(); });
  canvas.addEventListener('pointermove', (e) => {
    const p = P.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
    if (P.size === 1) { cam.yaw -= dx * 0.0042; cam.pitch = Math.max(-1.5, Math.min(1.5, cam.pitch - dy * 0.0042)); }
    else if (P.size === 2) {
      const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], step = speed() * 0.012;
      if (pinch) move((d - pinch) * step, 0, 0);
      if (mid) move(0, -(m[0] - mid[0]) * step * 0.6, (m[1] - mid[1]) * step * 0.6);
      pinch = d; mid = m;
    }
  });
  const up = (e) => { P.delete(e.pointerId); pinch = 0; mid = null; };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); move(-e.deltaY * speed() * 0.004, 0, 0); }, { passive: false });
}
const speed = () => Math.max(2, W ? W.Z.R * 1.4 : 4);
function move(fwd, right, up) {
  const f = new THREE.Vector3(-Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)), r = new THREE.Vector3(Math.cos(cam.yaw), 0, -Math.sin(cam.yaw));
  cam.pos.addScaledVector(f, fwd).addScaledVector(r, right); cam.pos.y = Math.max(0.1, cam.pos.y + up);
}

// ---- the menus ----
const m2 = (v) => (+v).toFixed(2) + ' m', ft = (v) => `${(+v).toFixed(1)} m (${Math.round(v / 0.3048)} ft)`, whole = (v) => String(Math.round(v)), pct = (v) => Math.round(v * 100) + '%', deg = (v) => Math.round(v) + '°';
const WIN = {
  kind: { label: 'Kind and build', items: [
    ['kind', 'Kind', 'pick', Object.entries(KINDS).map(([k, v]) => [k, v.label]), 'How the water drives it. ' + Object.values(KINDS).map((k) => k.label + ': ' + k.tip).join(' ')],
    ['build', 'Build', 'pick', [['sawn', 'Sawn timber'], ['rough', 'Rough poles']], 'Sawn timber: a millwright\'s wheel of sawn boards, hewn timbers and iron. Rough poles: lashed together from poles with the bark on and split planks, rope at every joint, no iron.'],
    ['armStyle', 'Arms', 'pick', [['compass', 'From a hub'], ['clasp', 'Clasping the axle']], 'From a hub: every arm runs out from a block on the axle. Clasping the axle: pairs of long beams crossing in a square round the axle, each running out to the rim at both ends (the older way, with a wooden axle). Needs an even number of arms, six or more.'],
  ] },
  size: { label: 'Size', items: [
    ['diameter', 'Across', 'Diameter: how far across the wheel is, rim to rim. Farm wheels about 3 to 4 metres, big mill wheels 6 to 10 or more.', ft],
    ['width', 'Wide', 'How wide the wheel is along its axle, from one rim\'s outside to the other\'s.', m2],
    ['depth', 'Rim depth', 'How deep the rims are, from the inner ring of boards to the outer edge: the depth of the buckets (or the paddles\' base).', m2],
    ['arms', 'Arms each side', 'How many arms (spokes) on each side of the wheel.', whole],
    ['felloes', 'Rim pieces', 'How many curved pieces (felloes) make up each ring of the rim. The joints show; where there are two layers, their joints are staggered.', whole],
    ['layers', 'Rim layers', 'One or two layers of curved pieces in each rim. Two, with the joints staggered, is how a big wheel was built so no joint went right through.', whole],
  ] },
  buckets: { label: 'Buckets and paddles', items: [
    ['buckets', 'How many', 'How many buckets (or paddles, on an undershot wheel) all the way round. Old wheels had one about every foot of rim.', whole],
    ['lean', 'Lip lean', 'How far each bucket\'s outer board leans back against the turn, so its mouth faces up on the side that goes down full. On an undershot wheel, how far the paddles tilt (none is usual).', deg],
    ['reach', 'Paddle reach', 'Undershot only: how far the paddles stand out past the rim into the stream.', m2],
  ] },
  iron: { label: 'Axle and iron', items: [
    ['axle', 'Axle', 'pick', [['wood', 'Wood'], ['iron', 'Iron']], 'Wood: a big hewn eight-sided timber with iron bands, and iron pins in its ends that turn in the bearings. Iron: a cast or wrought iron shaft right through, with an iron hub.'],
    ['iron', 'Iron work', 'pick', [['none', 'None'], ['bolts', 'Bolts'], ['straps', 'Bolts and straps']], 'How much iron: none (pegs and wedges), square bolt heads at every joint, or iron straps across the rim joints as well.'],
  ] },
  stand: { label: 'Stand and trough', items: [
    ['stand', 'Stands on', 'pick', [['trestle', 'Timber trestle'], ['stone', 'Stone piers'], ['logs', 'Crossed logs']], 'What holds the axle up either side: a timber A-frame on a sill, laid stone piers with a timber bed, or two logs crossed and lashed with the axle resting in the fork.'],
    ['stone', 'Stone', 'pick', [['mortared', 'Mortared'], ['drystack', 'Dry-stacked'], ['ledgestone', 'Ledgestone']], 'Stone piers only: how the stones are laid, by Mathwood\'s Stone Lab wall maker. Mortared: odd-shaped stones in rough courses with mortar (the mill). Dry-stacked: found stones fitted with no mortar. Ledgestone: thin flat slabs stacked. Each pier wider at the foot, with a course of cap stones under the bearing; moss and damp low down and on the faces toward the wheel and the tail race.'],
    ['flume', 'Trough', 'toggle', 'The wooden trough (flume) on trestles bringing the water to an overshot or breast wheel. Off: the wheel stands dry.'],
    ['flumeLength', 'Trough length', 'How long the trough runs back up the hill from the wheel.', m2],
  ] },
  water: { label: 'Water', items: [
    ['flow', 'Water', 'How much water comes, and how fast: a trickle at the left, a full race at the right. The wheel turns at about half the speed the water lands at (two fifths of the stream\'s, for an undershot wheel); a bigger wheel turns slower.', pct],
    ['water', 'Show water', 'toggle', 'The painted water: the trough\'s water, the falling sheet, the water in the buckets, the spill, foam and drips.'],
  ] },
  wood: { label: 'Wood and wear', items: [
    ['age', 'Weathered', 'How grey and weathered the wood is: fresh-sawn brown at the left, old silver-grey at the right.', pct],
    ['wet', 'Wet', 'How dark the wood is where it is wet: the rim and buckets, and the stand low down by the water.', pct],
    ['moss', 'Moss and weed', 'Green patches where the wood stays wet: on the rim and low on the stand.', pct],
    ['seed', 'Boards', 'Another set of boards: different grain and knots on every piece.', whole],
  ] },
  detail: { label: 'Detail', items: [
    ['quality', 'Quality', 'pick', [['potato', 'Potato'], ['normal', 'Normal'], ['gaming', 'Gaming']], 'How much detail: Potato for weak phones (one rim layer, fewer curve pieces, no bolt heads, no shadows), Gaming for everything.'],
    ['budget', 'Triangle budget', 'Or ask for a number of triangles and the wheel is built to it (0: use the quality above). Bolt heads go first, then the second rim layer, then the curves get coarser.', (v) => (v > 0 ? Math.round(v) + ' triangles' : 'off')],
  ] },
};
const MENU = [
  { id: 'wheels', label: 'Wheels', title: 'Ready-made wheels' }, { id: 'kind', label: 'Kind', title: WIN.kind.label }, { id: 'size', label: 'Size', title: WIN.size.label },
  { id: 'buckets', label: 'Buckets', title: WIN.buckets.label }, { id: 'iron', label: 'Iron', title: WIN.iron.label }, { id: 'stand', label: 'Stand', title: WIN.stand.label },
  { id: 'water', label: 'Water', title: WIN.water.label }, { id: 'wood', label: 'Wood', title: WIN.wood.label }, { id: 'detail', label: 'Detail', title: WIN.detail.label },
  { id: 'numbers', label: 'Counts', title: 'Triangles, draw calls, frame time, turns a minute' },
];
const menus = Q.has('studio') ? null : makeMenus({ items: MENU, title: 'Water Wheel', store: 'waterwheellab.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.getElementById('top').getBoundingClientRect().bottom });
const tipBox = document.getElementById('tip');
let tipTimer = 0;
function showTip(text) { tipBox.textContent = text; tipBox.hidden = false; clearTimeout(tipTimer); tipTimer = setTimeout(hideTip, 9000); }
function hideTip() { tipBox.hidden = true; }
tipBox.onclick = hideTip;
const LOOK = new Set(['age', 'wet', 'moss']);
const built = {};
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
    const chips = b.map(([v, text]) => { const ch = el('button', 'chip', text); ch.title = tip; ch.onclick = () => { S[k] = v; if (k === 'quality') S.budget = 0; changed(k); }; return [v, ch]; });
    const sync = () => { for (const [v, ch] of chips) ch.classList.toggle('on', S[k] === v && !(k === 'quality' && S.budget > 0)); };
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
  if (id === 'wheels') {
    if (!built.wheels) {
      const box = el('div', 'ww-presets');
      built.wheels = Object.entries(PRESETS).map(([k, p]) => { const b = el('button', 'chip', p.label); b.title = p.tip; b.onclick = () => { preset = k; S = settle({ ...DEFAULTS, ...p.s, quality: S.quality, budget: S.budget }); for (const id2 of Object.keys(WIN)) syncWin(id2); changed('preset'); setView(view); showTip(p.label + ': ' + p.tip); }; box.append(b); return [k, b]; });
      body.append(box, el('div', 'cw-note', 'Each is a starting point: every number in the other windows can be changed after. Hover over a name (or tap it) for what it is.'));
    }
    for (const [k, b] of built.wheels) b.classList.toggle('on', k === preset);
  } else if (id === 'numbers') { if (!built.numbers) { built.numbers = el('div', 'cw-sum'); body.append(built.numbers, el('div', 'cw-note', 'The wheel and the stand share one material and one painted sheet; the water is one more, in two meshes (the cards that stand still and the water in the buckets, written each frame). The creek bank, its water and the sky are the lab\'s, not the wheel\'s.')); } refreshNumbers(); }
  else if (WIN[id]) { if (!built[id]) { built[id] = WIN[id].items.map(control); const sec = el('div', 'cw-sec'); for (const c of built[id]) sec.append(c.row); body.append(sec); } syncWin(id); }
}
function syncWin(id) { if (built[id] && WIN[id]) for (const c of built[id]) c.sync(); }
let rebuildAt = 0;
function changed(k, sliding) {
  if (LOOK.has(k)) { W.look(S); return; }
  if (k !== 'preset') preset = null;
  for (const id of Object.keys(WIN)) syncWin(id);
  if (built.wheels) for (const [kk, b] of built.wheels) b.classList.toggle('on', kk === preset);
  // (a slider being dragged rebuilds at most a few times a second; a button at once)
  rebuildAt = performance.now() + (sliding ? 120 : 0);
}
let frameMs = 0, calls = 0, tris = 0, fps = 0;
function refreshNumbers() {
  if (!built.numbers || !W) return;
  const I = W.info, P = I.parts, kind = KINDS[I.S.kind].label;
  built.numbers.innerHTML = `<b>${kind}, ${I.S.diameter.toFixed(1)} m across</b><br>`
    + `wheel ${P.wheel.toLocaleString()} triangles, stand and trough ${P.stand.toLocaleString()}, water cards ${P.water.toLocaleString()} (+ ${I.liveTriangles} in the buckets now)<br>`
    + (P.piers ? `stone piers ${P.piers.toLocaleString()} triangles, ${I.stones} stones, one mesh (laid in ${I.piersMs.toFixed(0)} ms)<br>` : '')
    + `the wheel's own: ${(I.triangles + I.liveTriangles).toLocaleString()} triangles in ${I.draws} draw calls (detail ${I.detail.toFixed(2)})<br>`
    + `whole view: ${tris.toLocaleString()} triangles in ${calls} draw calls (shadows count again)<br>`
    + `frame: ${frameMs.toFixed(1)} ms drawing, ${fps.toFixed(0)} a second<br>`
    + `turns ${I.rpm.toFixed(1)} a minute: rim ${I.rim.toFixed(2)} m/s, the water ${I.driving.toFixed(2)} m/s<br>`
    + `built in ${I.ms.toFixed(0)} ms; pictures painted once in ${I.paintMs.toFixed(0)} ms (wood sheet 1024 × 1024, water 1024 × 256: about 6.6 MB)`;
}

// ---- the loop ----
const status = document.getElementById('status');
let last = performance.now(), shown = 0, frames = 0, fpsT = 0, ready = false;
function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
function tick() {
  requestAnimationFrame(tick);
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (rebuildAt && now >= rebuildAt) { rebuildAt = 0; build(); }
  const sp = (keys.has('ShiftLeft') || keys.has('ShiftRight') ? 3 : 1) * speed() * dt;
  if (keys.has('KeyW')) move(sp, 0, 0); if (keys.has('KeyS')) move(-sp, 0, 0); if (keys.has('KeyA')) move(0, -sp, 0); if (keys.has('KeyD')) move(0, sp, 0);
  if (keys.has('Space')) move(0, 0, sp); if (keys.has('KeyC')) move(0, 0, -sp);
  if (!paused) W.update(dt);
  placeCamera();
  const t0 = performance.now();
  renderer.render(scene, camera);
  frameMs += (performance.now() - t0 - frameMs) * 0.1; calls = renderer.info.render.calls; tris = renderer.info.render.triangles;
  frames++; fpsT += dt; if (fpsT > 0.5) { fps = frames / fpsT; frames = 0; fpsT = 0; }
  if (now - shown > 500) { shown = now; status.textContent = `${(W.info.triangles + W.info.liveTriangles).toLocaleString()} triangles · ${W.info.draws} draw calls (view ${calls}) · ${W.info.rpm.toFixed(1)} turns a minute · ${fps.toFixed(0)} fps`; if (menus && menus.isOpen('numbers')) refreshNumbers(); }
  if (!ready && stoneOk && ++tickFrames > 2) { ready = true; const l = document.getElementById('loading'); if (l) l.remove(); window.__ww.ready = true; }
}
let tickFrames = 0;
resize();
build();
setView(view);
window.__ww = {
  ready: false, get S() { return S; }, get W() { return W; }, renderer, scene, camera, cam, THREE, setView,
  set(k, v) { if (typeof k === 'object') { S = settle({ ...S, ...k }); preset = null; } else { S[k] = v; S = settle(S); } for (const id of Object.keys(WIN)) syncWin(id); if (LOOK.has(k)) W.look(S); else build(); },
  preset(k) { preset = k; S = settle({ ...DEFAULTS, ...PRESETS[k].s, quality: S.quality, budget: S.budget }); build(); setView(view); },
  advance(sec, step = 1 / 30) { for (let t = 0; t < sec; t += step) W.update(step); },
  info: () => ({ ...W.info, liveTriangles: W.info.liveTriangles, calls, tris, frameMs, fps }),
  lookFrom: (a, b) => lookFrom(new THREE.Vector3(...a), new THREE.Vector3(...b)),
};
// (a first visit on a wide screen starts with the ready-made wheels open)
{ let fresh = true; try { fresh = !sessionStorage.getItem('waterwheellab.windows.v1'); } catch (_) { /* not kept */ } if (menus && fresh && !phone && !Q.has('closed')) requestAnimationFrame(() => menus.open('wheels', true)); }
tick();
