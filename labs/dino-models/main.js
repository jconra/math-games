// THE DINO MODELS LAB: every dinosaur and prehistoric animal model of the game's maker in one place (his words,
// 2026-12-11: "Could you make a lab that shows all the dinosaur models?").
//   the gallery: every kind as a tile (a picture made once and saved, tiles/), by group; nothing 3D is loaded for it
//   one animal: the model large on 1 m ground squares at its real size beside a person 1.75 m tall, orbit round it, play
//     any of its clips (plain names), its speed, once or over and over; its length and height, triangles and file size;
//     the other versions of it, where there are any
//   the line-up: all of them (or one group) side by side at their real sizes, each playing its idle from its own start
//     point and at its own pace (never in step: the game's maker's rule, "when 2 animals are going through the same
//     animation at the exact same time. It looks really fake")
//   every model is downloaded only when it is shown; the shrunk copies (models/, meshopt) are read by three's own meshopt
//   decoder (meshopt_decoder.module.js, three r0.158's, kept here); the Dino Lab's sixteen are used from labs/dino/models/
//   the camera: orbit.js (the labs' camera, copied unchanged): orbit by default, fly beside it
//   the swimmers: shown in water, a see-through surface above and the sea floor below (a person standing on it); each
//     hangs where its Surface clip just reaches the top, and none sinks through the floor as it dies
//   the windows: the labs' movable windows (windows.js, as the Real-time lab and the Dino Lab have them): Animal, Clips,
//     Line-up, View
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from './meshopt_decoder.module.js';
import { makeMenus } from '../ecosystem-rt/windows.js?v=14';
import { el, chip, row, group, control, hoverTips } from '../ecosystem-rt/ui.js?v=10';
import { makeCamera } from './orbit.js?v=1';
import { KINDS, GROUPS, CLIP_NAMES, SHARED_CLIPS, SWIM_CLIPS, SWIM_NAMES, allModels } from './kinds.js?v=5';
import { SIZES, scaleFor } from './sizes.js?v=2';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const TILES = Q.get('tiles') === '1';   // (the rig that makes the gallery's pictures: no windows, no gallery)
const canvas = document.getElementById('c'), statusEl = document.getElementById('status'), galleryEl = document.getElementById('gallery');
const say = (t) => { statusEl.textContent = t; };
const INFO = await (await fetch(new URL('models.json?v=10', import.meta.url))).json();
const FILES = new Map(allModels().map((m) => [m.file, m]));
const KIND = new Map(KINDS.map((k) => [k.id, k]));
const groupName = (g) => (GROUPS.find((x) => x[0] === g) || [g, g])[1];
const mb = (b) => (b / 1e6).toFixed(b < 1e6 ? 2 : 1) + ' MB';
const m1 = (v) => (v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2)).replace(/\.?0+$/, '') + ' m';
const clipName = (n, swim) => (swim && SWIM_NAMES[n]) || CLIP_NAMES[n] || [n, ''];
const isSwim = (file) => !!(FILES.get(file) && FILES.get(file).swim);
const sizeWords = (how) => (how === 'span' ? 'wingtip to wingtip' : how === 'tall' ? 'to its head, standing' : 'nose to tail');

// ---- the renderer (three r0.158, as the Dino Lab; WebGL2, else WebGL1, else a plain message) ----
function cannot(why) { const d = document.getElementById('cannot'); d.hidden = false; d.querySelector('p').textContent = why; return new Promise(() => {}); }
let renderer;
try {
  const attrs = { alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: navigator.webdriver === true, powerPreference: 'high-performance' };
  const context = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
  if (!context) await cannot('This browser gives no WebGL (it may be turned off, or the graphics driver blocked), so the models cannot be drawn. The gallery of pictures still works: reload the page and pick nothing.');
  renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, preserveDrawingBuffer: navigator.webdriver === true });
} catch (e) { await cannot('WebGL would not start here (' + (e.message || e) + ').'); }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2)); renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd3e6); scene.fog = new THREE.Fog(0xbfd3e6, 250, 1400);
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.05, 4000);
scene.add(new THREE.HemisphereLight(0xdfeaff, 0x7a6a52, 1.1));
const sun = new THREE.DirectionalLight(0xfff1dc, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
function sunOver(cx, cz, r) {   // (the sun's shadow box made to cover what is shown)
  sun.position.set(cx + r * 0.6, r * 1.6 + 4, cz + r * 0.9); sun.target.position.set(cx, 0, cz);
  const c = sun.shadow.camera; c.left = c.bottom = -r * 1.25; c.right = c.top = r * 1.25; c.near = 0.1; c.far = r * 5 + 20; c.updateProjectionMatrix();
}

// ---- the ground: 1 m squares (every 10 m a stronger line) ----
const groundTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), p = 102.4;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { g.fillStyle = (i + j) % 2 ? '#c4b496' : '#bcab8c'; g.fillRect(i * p, j * p, p + 1, p + 1); }
  g.fillStyle = '#8a7a5e'; for (let i = 0; i < 10; i++) { g.fillRect(i * p - 1, 0, 2, 1024); g.fillRect(0, i * p - 1, 1024, 2); }
  g.fillStyle = '#6e604a'; g.fillRect(0, 0, 4, 1024); g.fillRect(1020, 0, 4, 1024); g.fillRect(0, 0, 1024, 4); g.fillRect(0, 1020, 1024, 4);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.repeat.set(200, 200); return t;
})();
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2000, 2000), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
const plainGround = new THREE.MeshStandardMaterial({ color: 0xbfae8f, roughness: 0.95 });

// ---- the water, where swimmers are shown: a see-through surface above them, the sea floor's colour under them ----
// (a region: the whole view for one swimmer, the swimmers' row in the line-up; a person stands on the floor)
const water = new THREE.Group(); water.visible = false; scene.add(water);
const seaFloor = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x6f8f8a, roughness: 1 }));
seaFloor.rotation.x = -Math.PI / 2; seaFloor.position.y = 0.01; seaFloor.receiveShadow = true;
const surfaceMat = new THREE.MeshStandardMaterial({ color: 0x4f93b8, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false });
const seaTop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), surfaceMat); seaTop.rotation.x = -Math.PI / 2; seaTop.renderOrder = 2;
const sideMat = new THREE.MeshBasicMaterial({ color: 0x3f7fa3, transparent: true, opacity: 0.08, side: THREE.DoubleSide, depthWrite: false });
const seaBox = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), sideMat); seaBox.renderOrder = 1;
water.add(seaFloor, seaTop, seaBox);
function showWater(on, cx = 0, cz = 0, w = 1, d = 1, top = 1) {
  water.visible = on; if (!on) return;
  seaFloor.position.set(cx, 0.01, cz); seaFloor.scale.set(w, d, 1);
  seaTop.position.set(cx, top, cz); seaTop.scale.set(w, d, 1);
  seaBox.position.set(cx, top / 2, cz); seaBox.scale.set(w, top, d);
}
// where a swimmer hangs: its Surface clip's water line (models.json water, in its units) just reaches the top, and as it
// dies it sinks no lower than half a metre over the floor. depth(A): how far its rest is under the top.
const swimOf = (file) => INFO[file] && INFO[file].swim;
function swimNeeds(file, s) {   // [the lift over the floor it needs, the water line over its rest] in metres
  const W = swimOf(file); if (!W) return [0, 0];
  return [(W.sink || 0) * s + 0.5, W.water * s];
}

// ---- a person, 1.75 m tall, for scale (simple shapes: the shared labs take nothing from either game) ----
function makePerson() {
  const g = new THREE.Group(), cloth = new THREE.MeshStandardMaterial({ color: 0x4f6681, roughness: 0.85 }), trousers = new THREE.MeshStandardMaterial({ color: 0x3a3f48, roughness: 0.9 }),
    skin = new THREE.MeshStandardMaterial({ color: 0xb98d6c, roughness: 0.7 });
  const add = (geo, mat, x, y, z, sx = 1, sz = 1, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, 1, sz); m.rotation.z = rz; m.castShadow = true; g.add(m); };
  const leg = new THREE.CapsuleGeometry(0.068, 0.74, 4, 10), arm = new THREE.CapsuleGeometry(0.046, 0.58, 4, 8);
  add(leg, trousers, 0.1, 0.443, 0); add(leg, trousers, -0.1, 0.443, 0);
  add(new THREE.CapsuleGeometry(0.165, 0.38, 4, 12), cloth, 0, 1.175, 0, 1.12, 0.66);
  add(arm, cloth, 0.245, 1.15, 0, 1, 1, 0.07); add(arm, cloth, -0.245, 1.15, 0, 1, 1, -0.07);
  add(new THREE.CylinderGeometry(0.05, 0.055, 0.08, 10), skin, 0, 1.55, 0);
  add(new THREE.SphereGeometry(0.105, 16, 12), skin, 0, 1.645, 0, 0.92, 1.05);
  return g;
}

// ---- the measures: a bar along the ground for the length (or the wings), a pole for the height ----
const measureMat = new THREE.MeshBasicMaterial({ color: 0xf5a25c, depthTest: true });
function makeMeasure(a, b, w) {   // a thin bar from a to b
  const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, d.length()), measureMat);
  m.position.copy(a).addScaledVector(d, 0.5); m.lookAt(b); return m;
}

// ---- labels over the 3D view ----
const labelsEl = document.getElementById('labels'), labels = new Set();
function label(text, cls, pos, tip, pri = cls ? 1000 : 0) { const e = el('div', 'dm-label ' + (cls || ''), text); if (tip) e.title = tip; labelsEl.append(e); const L = { e, pos: pos.clone(), pri }; labels.add(L); return L; }
function dropLabels(set) { for (const L of set) { L.e.remove(); labels.delete(L); } set.clear(); }
const pv = new THREE.Vector3();
// (where two labels would lie over each other the more important one is shown: the measures, then the bigger animal;
// zoom in and the smaller ones' names come back)
function placeLabels() {
  const W = innerWidth, H = innerHeight, taken = [];
  const list = [...labels].filter((L) => !L.e.hidden && L.e.style.visibility !== 'hidden').sort((a, b) => b.pri - a.pri);
  for (const L of list) {
    pv.copy(L.pos).project(camera);
    if (pv.z > 1 || pv.z < -1 || Math.abs(pv.x) > 1.3 || Math.abs(pv.y) > 1.3) { L.e.style.display = 'none'; continue; }
    const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H, w = (L.w || (L.w = L.e.textContent.length * 6.8 + 16)) / 2;
    if (taken.some((r) => x + w > r[0] && x - w < r[1] && y > r[2] && y - 19 < r[3])) { L.e.style.display = 'none'; continue; }
    taken.push([x - w, x + w, y - 19, y]);
    L.e.style.display = ''; L.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
  }
}

// ---- the models: each downloaded the first time it is shown, then kept ----
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map();
// (a model re-made since it was first served carries a version on its address, so a returning visitor gets the new file)
const MODEL_VERSION = { Archelon: 2, Ankylosaurus: 4, Gallimimus: 9, GallimimusBaby: 7, 'Tyrannosaurus-Smart': 6, Giganotosaurus: 5, TrexBaby: 5,
  Parasaurolophus: 3, ParasaurolophusBaby: 3, Edmontosaurus: 4, VelociraptorBaby: 4, Repenomamus: 4,
  Therizinosaurus: 3, TherizinosaursBaby: 4, Microraptor: 4, Oviraptor: 4, OviraptorBaby: 5,
  Pachycephalosaurus: 5, PachycephalosaurusBaby: 4, Deinonychus: 5, SpinosaurusBaby: 5, Coelophysis: 5,
  Compsognathus: 5, Spinosaurus: 5, Carnotaurus: 5, Ceratosaurus: 4, Albertosaurus: 5, Troodon: 4,
  Velociraptor: 7, Dilophosaurus: 5, 'Tyrannosaurus-HD3.5': 4, Corythosaurus: 3,
  Triceratops: 3, Brachiosaurus: 2, Stegosaurus: 3, Mammal: 2, Amargasaurus: 2, Diplodocus: 3, Kentrosaurus: 3,
  Ouranosaurus: 3, Protoceratops: 3, Styracosaurus: 3, 'Triceratops-HD3.5': 3, Quetzalcoatlus: 2, TriceratopsBaby: 2,
  LongNeckBaby: 3, StegosaurusBaby: 2, AnkylosaurusBaby: 2,
  Allosaurus: 2, Baryonyx: 2, Psittacosaurus: 2 };
const urlOf = (file) => new URL(INFO[file].where + file + '.glb' + (MODEL_VERSION[file] ? '?v=' + MODEL_VERSION[file] : ''), import.meta.url).href;
function load(file, url) {
  const key = url || file;
  if (!cache.has(key)) cache.set(key, loader.loadAsync(url || urlOf(file)).then((g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; } });
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(g.scene);
    return { file, scene: g.scene, clips: new Map(g.animations.map((a) => [a.name, a])), box };
  }));
  return cache.get(key);
}
// (the model's box as modelled, in its own units: measured by the rig into models.json, else from the loaded model)
const boxOf = (file, M) => (INFO[file].box ? new THREE.Box3(new THREE.Vector3(...INFO[file].box.slice(0, 3)), new THREE.Vector3(...INFO[file].box.slice(3))) : M.box);
// how much to scale a model so it is its real size: sizes.js's rule, from the real animal's figures (its hip and head
// heights, its length; a flying model its wingspan) and the model's own (its box, and its hip and head as the rig measured
// them, models.json). (The models are chunkier than the animals were, so grown to the real length they stood far too
// tall, as the game's maker saw: "The Utah raptor and dilophosaurus look huge"; they are grown by their heights instead.)
function scaleOf(file, box) {
  const F = FILES.get(file), [fig, how] = F.size, s = box.getSize(new THREE.Vector3()), I = INFO[file];
  // (a version measured another way than its kind (the flying Quetzalcoatlus, the standing Archaeopteryx) has its own figure)
  const r = { ...SIZES[F.kind] }; if (how === 'span') r.span = fig; else if (how === 'len') r.len = fig;
  return scaleFor({ len: s.z, span: s.x, tall: s.y, hip: I.hip, head: I.head, depth: I.swim ? I.swim.depth * s.z : 0 }, r, how);
}
// one animal: the model's copy, set on the ground at its real size, centred, with its own mixer
class Animal {
  constructor(M, file) {
    this.M = M; this.file = file; this.box = boxOf(file, M); this.s = scaleOf(file, this.box);
    this.pivot = new THREE.Group(); this.o = SkeletonUtils.clone(M.scene); this.pivot.add(this.o);
    const c = this.box.getCenter(new THREE.Vector3());
    this.o.scale.setScalar(this.s); this.o.position.set(-c.x * this.s, -this.box.min.y * this.s, -c.z * this.s);
    const sz = this.box.getSize(new THREE.Vector3()).multiplyScalar(this.s);
    this.len = sz.z; this.wide = sz.x; this.tall = sz.y;
    this.mixer = new THREE.AnimationMixer(this.o); this.cur = null;
  }
  play(name, { loop = true, fade = 0.25, at = 0, pace = 1 } = {}) {
    const clip = this.M.clips.get(name) || this.M.clips.get('Idle') || [...this.M.clips.values()][0]; if (!clip) return null;
    const a = this.mixer.clipAction(clip);
    a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = pace; a.time = at * clip.duration;
    if (this.cur && this.cur !== a && fade > 0) { a.play(); this.cur.crossFadeTo(a, fade, false); } else { if (this.cur && this.cur !== a) this.cur.stop(); a.play(); }
    this.cur = a; this.mixer.update(0); return a;
  }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.o); this.pivot.removeFromParent(); }
}

// ---- what is shown: the gallery, one animal, or the line-up ----
// (what is shown in One animal; declared first, as the windows and the camera ask about it as they start)
const lineup = { group: null, root: new THREE.Group(), items: [], people: [], labels: new Set(), token: 0, box: new THREE.Box3() };
const shown = { animal: null, person: null, measures: null, labels: new Set(), token: 0 };
const view = { mode: 'gallery', kind: null, file: null, clip: 'Idle', loop: true, speed: 1, paused: false, group: 'all', names: true, squares: true, person: true, measures: true, shadows: true };
if (Q.get('m') && KIND.has(Q.get('m'))) { view.mode = 'one'; view.kind = Q.get('m'); view.file = FILES.has(Q.get('v')) && FILES.get(Q.get('v')).kind === view.kind ? Q.get('v') : KIND.get(view.kind).file; }
if (Q.get('clip')) view.clip = Q.get('clip');
if (Q.get('mode') === 'lineup') { view.mode = 'lineup'; view.group = Q.get('group') && (Q.get('group') === 'all' || GROUPS.some((g) => g[0] === Q.get('group'))) ? Q.get('group') : 'all'; }
if (Q.get('names') === '0') view.names = false;
if (!view.kind) { view.kind = 'Tyrannosaurus'; view.file = KIND.get('Tyrannosaurus').file; }

// ---- the strip along the top: the three ways to look ----
const modesEl = document.getElementById('modes');
const MODES = [['gallery', 'Gallery', 'Every animal as a picture, by group. Pick one to see it in 3D.'], ['one', 'One animal', 'The animal you picked, large, at its real size beside a person, with its clips.'],
  ['lineup', 'Line-up', 'All of them (or one group) side by side at their real sizes, each standing about in its own time.']];
const modeChips = MODES.map(([id, t, tip]) => { const c = chip(t, tip, () => setMode(id)); modesEl.append(c); return [id, c]; });

// ---- the windows ----
const MENU = [
  { id: 'animal', label: 'Animal', title: 'The animal shown: what it was, its versions, its real length and height, triangles and file size' },
  { id: 'clips', label: 'Clips', title: 'Play any of its clips: plain names, the speed, once or over and over' },
  { id: 'lineup', label: 'Line-up', title: 'Which animals stand in the line-up, and their names' },
  { id: 'view', label: 'View', title: 'The ground squares, the person, the measures and shadows' },
];
try { if (!sessionStorage.getItem('dinomodels.windows.v1')) sessionStorage.setItem('dinomodels.windows.v1', JSON.stringify({ open: phone || innerWidth < 720 ? [] : ['animal', 'clips'] })); } catch (_) { /* not kept */ }
const menus = TILES ? null : makeMenus({ items: MENU, title: 'Dino Models', store: 'dinomodels.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });
const builders = {}, refreshers = {};
function refresh(id) { if (!menus) return; const body = menus.body(id); if (!body.dataset.built) { body.dataset.built = '1'; builders[id](body); } if (refreshers[id]) refreshers[id](); }
const refreshOpen = () => { if (menus) for (const it of MENU) if (menus.isOpen(it.id)) refresh(it.id); };

// THE ANIMAL
builders.animal = (body) => {
  const head = el('div', 'dm-big'), about = el('div', 'cw-note'), vers = group('Version', true, 'Other models of the same animal: the newest is shown first; the older ones are kept so they can be compared.'), vrow = el('div', 'cw-row');
  vers.append(vrow);
  const sz = group('Size', true, 'Its real size: the real animal\'s length, hip and head heights (with where each figure is from: hover it). The model is grown by its heights, so it stands as tall as the animal beside the person; its length is what its shape then gives.'), facts = el('dl', 'dm-facts'); sz.append(facts);
  const file = group('The file', true, 'The model as the page downloads it.'), ff = el('dl', 'dm-facts'); file.append(ff);
  const nav = row(chip('◀ Previous', 'The animal before this one in the gallery.', () => step(-1)), chip('Next ▶', 'The next animal in the gallery.', () => step(1)), chip('Gallery', 'Back to all the pictures.', () => setMode('gallery')));
  body.append(head, about, vers, sz, file, nav);
  const dd = (dl, k, v, tip) => { const t = el('dt', null, k); if (tip) t.title = tip; dl.append(t, el('dd', null, v)); };
  refreshers.animal = () => {
    const K = KIND.get(view.kind), F = FILES.get(view.file), I = INFO[view.file], A = shown.animal && shown.animal.file === view.file ? shown.animal : null;
    head.textContent = K.name; about.textContent = K.about + ' (' + groupName(K.group) + ')';
    const all = [K.file, ...(K.versions || []).map((v) => v[0])];
    vers.hidden = all.length < 2;
    vrow.replaceChildren(...all.map((f) => { const c = chip(FILES.get(f).label.replace(/ \(.*\)$/, ''), FILES.get(f).label + '. File: ' + f + '.glb.', () => showOne(view.kind, f)); c.classList.toggle('on', f === view.file); return c; }));
    facts.replaceChildren();
    const [m, how] = F.size;
    const R = SIZES[K.id] || {};
    dd(facts, how === 'span' ? 'Wings' : how === 'tall' ? 'Standing' : 'Length', m1(m) + ' ' + sizeWords(how) + (K.baby ? ' (' + (R.young && R.young !== 'picked' ? R.young : 'a young one; size picked') + ')' : ''), R.src ? 'Where the figure is from: ' + R.src + '.' : '');
    if (R.hip && how === 'len') dd(facts, 'Hip height', m1(R.hip) + ' (the real animal)', 'How high its hips were, standing.' + (R.src ? ' From: ' + R.src + '.' : ''));
    if (R.depth) dd(facts, 'Body depth', m1(R.depth) + ' back to belly (the real animal, worked out)', 'How deep its body was, back to belly, fins and flippers left out. No one has published this: it is worked out from the animal\'s shape (' + R.src + '). A swimmer is grown by the middle way between making its length right and making its body depth right.');
    if (R.head && how === 'len') dd(facts, 'Head height', m1(R.head) + ' (the real animal)', 'How high its head was, standing as it usually did. The model is drawn chunkier than the real animal, so it is grown by its heights: the middle way between making its hips right and making its head right. Its length is what its shape then gives: the bar and pole round it show what the model comes to.');
    if (A) {
      if (how !== 'len' || Math.abs(A.len / m - 1) > 0.05) dd(facts, how === 'len' ? 'As drawn' : 'Length', m1(A.len) + ' nose to tail, as it stands', 'Front to back as the model stands.' + (how === 'len' && A.len < m * 0.9 ? (swimOf(view.file) ? ' Shorter than the real animal: the model is deeper-bodied than it was, and it is grown by the middle way between its length and its body depth.' : ' Shorter than the real animal: the model is chunkier than it was (a shorter tail, a bigger head), and it is grown so its hips and head stand as high as the real animal\'s.') : ''));
      if (swimOf(view.file)) dd(facts, 'Height', m1(A.tall) + ' as it swims, fins and flippers too', 'From the lowest flipper tip to the top of its back or fin in the model\'s resting pose. It hangs in the water so its Surface clip just reaches the top and it never sinks through the floor as it dies.');
      else dd(facts, 'Height', m1(A.tall) + ' as it stands in the model', 'From the ground to its highest point (head, back, crest or wing tip) in the model\'s own standing pose.');
      dd(facts, 'Beside a person', (A.len / 1.75 >= 1 ? (A.len / 1.75).toFixed(1) + ' people long' : Math.round(A.len / 1.75 * 100) + '% of a person\'s height long') + ', ' + (A.tall / 1.75 >= 1 ? (A.tall / 1.75).toFixed(1) + ' people tall' : Math.round(A.tall / 1.75 * 100) + '% of a person\'s height tall'), 'Against a person 1.75 m tall.');
    } else dd(facts, 'Height', 'loading…');
    ff.replaceChildren();
    dd(ff, 'Triangles', I.tris.toLocaleString('en'));
    dd(ff, 'File size', mb(I.bytes) + (I.where.startsWith('../dino/') ? ' (the Dino Lab\'s own copy, as rigged)' : ' (shrunk from ' + mb(I.orig) + ', the same to the eye)'), 'Shrunk: the shape and animation numbers packed tighter (meshopt) and still clip keys dropped; the picture on the skin is kept as it was.');
    const names = I.clips.map((c) => c[0]), missing = SHARED_CLIPS.filter((c) => !names.includes(c));
    dd(ff, 'Clips', names.length + (missing.length === 0 ? ': all 22' : missing.length === 1 && missing[0] === 'Stalk' ? ': all 21 a plant eater has (Stalk is for meat eaters)' : names.includes('Swim') ? ': a swimmer\'s own' : names.includes('Fly') ? ': a flyer\'s own' : ': ' + missing.length + ' of the shared 22 missing'));
    dd(ff, 'File', view.file + '.glb', 'Where it came from: ' + I.src);
  };
};
// THE CLIPS
let clipChips = [];
builders.clips = (body) => {
  const list = group('Clip', true, 'Every clip this model has. Hold the pointer on one for what it is.'), lrow = el('div', 'cw-row'); list.append(lrow);
  const play = group('Playing', true, 'Pause, how fast, and whether it plays once or over and over.');
  const pause = chip('Pause', 'Stop the clip where it is, or go on.', () => { view.paused = !view.paused; sync(); });
  const loopC = chip('Over and over', 'On: the clip plays over and over. Off: it plays once and holds its last pose (press the clip again to replay it).', () => { view.loop = !view.loop; if (shown.animal) shown.animal.play(view.clip, { loop: view.loop, fade: 0 }); sync(); });
  const again = chip('From the start', 'Play the clip again from its start.', () => { if (shown.animal) shown.animal.play(view.clip, { loop: view.loop, fade: 0 }); });
  const [spRow, spSync] = control(['speed', 'Speed', 0.1, 2, 0.05, 'How fast the clip plays: 1 is its real speed.', (v) => v.toFixed(2) + '×'], { get: () => view.speed, set: (k, v) => { view.speed = v; }, changed: () => {} });
  const tnow = el('div', 'cw-sum');
  play.append(row(pause, loopC, again), spRow, tnow);
  body.append(list, play);
  const sync = () => { pause.textContent = view.paused ? 'Play' : 'Pause'; pause.classList.toggle('on', view.paused); loopC.classList.toggle('on', view.loop); spSync(); };
  refreshers.clips = () => {
    const lu = view.mode === 'lineup' || !view.file, sw = lu ? view.group === 'swim' : isSwim(view.file), base = sw ? SWIM_CLIPS : SHARED_CLIPS;
    const names = lu ? base.slice() : INFO[view.file].clips.map((c) => c[0]), order = [...base.filter((c) => names.includes(c)), ...names.filter((c) => !base.includes(c))];
    clipChips = order.map((n) => { const [p, d] = clipName(n, sw); const f = view.mode === 'lineup' || !view.file ? null : INFO[view.file].clips.find((c) => c[0] === n), len = f ? f[1] : null; const c = chip(p, d + (d ? '. ' : '') + (len != null ? len.toFixed(1) + ' s long.' : 'Every animal in the line-up that has it.'), () => pickClip(n)); c.dataset.clip = n; return c; });
    lrow.replaceChildren(...clipChips); markClip(); sync();
  };
  refreshers.clipsTime = () => { const a = shown.animal && shown.animal.cur; if (!a) { tnow.textContent = '–'; return; } const d = a.getClip().duration; tnow.textContent = clipName(a.getClip().name, isSwim(view.file))[0] + ': ' + (a.time % (d + 1e-6)).toFixed(1) + ' of ' + d.toFixed(1) + ' s'; };
};
const markClip = () => { for (const c of clipChips) c.classList.toggle('on', c.dataset.clip === view.clip); };
function pickClip(n) {
  view.clip = n;
  if (view.mode === 'lineup') playLineup(); else if (shown.animal) shown.animal.play(n, { loop: view.loop });
  markClip(); status();
}
// (the line-up plays the picked clip too, each animal from its own start point at its own pace, so none are ever in step;
// one without that clip keeps to its idle)
const idleOf = (M) => (M.clips.has('Swim') ? 'Swim' : 'Idle');   // (a swimmer without the picked clip swims; a land animal stands)
function playLineup() {
  for (const it of lineup.items) if (it.A) it.A.play(it.A.M.clips.has(view.clip) ? view.clip : idleOf(it.A.M), { at: Math.random(), pace: it.pace || (it.pace = 0.9 + Math.random() * 0.2), loop: view.loop });
}
// THE LINE-UP
builders.lineup = (body) => {
  const g = group('Who', true, 'Which animals stand in the line-up. All: one row a group, the smallest at the front.'), grow = el('div', 'cw-row'); g.append(grow);
  const chips = [['all', 'All'], ...GROUPS.map((x) => [x[0], x[1]])].map(([id, t]) => { const c = chip(t, id === 'all' ? 'Every animal, a row for each group.' : GROUPS.find((x) => x[0] === id)[2], () => { view.group = id; setMode('lineup', true); sync(); }); grow.append(c); return [id, c]; });
  const names = chip('Names', 'Show each animal\'s name over it.', () => { view.names = !view.names; for (const L of lineup.labels) L.e.hidden = !view.names; sync(); });
  const note = el('div', 'cw-note', 'Each stands about in its own time: its own start point in the clip and its own pace, so no two are ever in step. Pictures and models load only when shown.');
  body.append(g, row(names, chip('Show it all', 'Bring the whole line-up into view.', () => frameLineup())), note);
  const sync = () => { chips.forEach(([id, c]) => c.classList.toggle('on', id === view.group)); names.classList.toggle('on', view.names); };
  refreshers.lineup = sync;
};
// THE VIEW
builders.view = (body) => {
  const tog = (key, text, tip, on) => { const c = chip(text, tip, () => { view[key] = !view[key]; on(); sync(); }); return [key, c]; };
  const ts = [tog('squares', '1 m squares', 'The ground in squares a metre across, a stronger line every 10 m. Off: plain ground.', applyView), tog('person', 'Person', 'A person 1.75 m tall beside the animal (at the start of each row in the line-up).', applyView),
    tog('measures', 'Measures', 'A bar along the ground as long as the animal (or its wings), and a pole as tall as it, with their lengths.', applyView), tog('shadows', 'Shadows', 'The sun\'s shadows.', applyView)];
  body.append(row(...ts.map((t) => t[1])));
  const sync = () => ts.forEach(([k, c]) => c.classList.toggle('on', view[k]));
  refreshers.view = sync;
};
function applyView() {
  ground.material = view.squares ? groundMatSquares : plainGround;
  renderer.shadowMap.enabled = view.shadows; sun.castShadow = view.shadows; scene.traverse((o) => { if (o.material) o.material.needsUpdate = true; });
  const one = view.mode === 'one';
  if (shown.person) shown.person.visible = one && view.person; for (const p of lineup.people) p.visible = view.person;
  if (shown.measures) shown.measures.visible = one && view.measures; for (const L of shown.labels) if (L.e.classList.contains('measure')) L.e.hidden = !view.measures;
  for (const L of shown.labels) if (L.e.classList.contains('person')) L.e.hidden = !view.person;
}
const groundMatSquares = ground.material;

// ---- the picture moved over when windows cover the left of the screen, so the animal stands in the free part ----
const shift = { now: 0, want: 0, at: 0 };
function measureShift() {
  let cover = 0; if (menus && view.mode !== 'gallery' && innerWidth >= 720) for (const w of document.querySelectorAll('.cw')) { if (w.hidden) continue; const r = w.getBoundingClientRect(); if (r.left < innerWidth * 0.4) cover = Math.max(cover, r.right); }
  shift.want = cover > innerWidth * 0.62 ? 0 : cover / 2;
}
function applyShift(dt) {
  shift.now += (shift.want - shift.now) * Math.min(1, dt * 6); if (Math.abs(shift.now - shift.want) < 0.5) shift.now = shift.want;
  if (shift.now < 0.5) { if (camera.view && camera.view.enabled) camera.clearViewOffset(); } else camera.setViewOffset(innerWidth, innerHeight, -shift.now, 0, innerWidth, innerHeight);
}
// (what is under the pointer, for a double-click: the camera's own ray, which knows the picture is moved over)
const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); rc.setFromCamera(ndc, camera);
  const what = [ground]; if (view.mode === 'one' && shown.animal) what.push(shown.animal.pivot); if (view.mode === 'lineup') what.push(lineup.root);
  const hit = rc.intersectObjects(what, true)[0]; return hit ? hit.point.toArray() : null;
}

// ---- the camera: orbit by default, fly beside it ----
const cam = { pos: new THREE.Vector3(8, 4, 10), yaw: 0, pitch: -0.3 };
const placeCamera = () => { camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); camera.updateMatrixWorld(); };
let reach = 20;
const C = TILES ? null : makeCamera({
  canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: () => 0, pick: (cx, cy) => pickAt(cx, cy), clear: 0.05, store: 'dinomodels.camera', menus, hint: document.querySelector('.el-hint'),
  near: () => 0.15, far: () => 900, reach: () => reach, speed: () => Math.max(1.5, reach * 0.25),
  fly: { fast: 4, wheel: () => Math.max(0.02, cam.pos.y * 0.004), pinch: () => 0.02, slide: () => 0.02, look: 0.004, lookY: -1, level: true, floor: true },
});

// ---- ONE ANIMAL ----
function clearOne() { if (shown.animal) shown.animal.dispose(); shown.animal = null; shown.water = null; if (shown.person) shown.person.removeFromParent(); if (shown.measures) shown.measures.removeFromParent(); shown.person = shown.measures = null; dropLabels(shown.labels); }
async function showOne(kind, file, { frame = true } = {}) {
  view.kind = kind; view.file = file || KIND.get(kind).file;
  const me = ++shown.token; say('Bringing in ' + KIND.get(kind).name + ' (' + mb(INFO[view.file].bytes) + ')…'); refreshOpen();
  const M = await load(view.file); if (me !== shown.token || view.mode !== 'one') return;
  clearOne();
  const A = new Animal(M, view.file); shown.animal = A; scene.add(A.pivot);
  // (a swimmer hangs in the water: lifted so it never sinks through the floor, the surface where its Surface clip reaches)
  const [lift, wline] = swimNeeds(view.file, A.s), swim = !!swimOf(view.file); A.lift = lift; A.pivot.position.y = lift;
  if (!M.clips.has(view.clip)) view.clip = M.clips.has(swim ? 'Swim' : 'Idle') ? (swim ? 'Swim' : 'Idle') : [...M.clips.keys()][0];
  A.play(view.clip, { loop: view.loop, fade: 0 });
  // the person beside it, the measures along its near side
  const hw = A.wide / 2, k = Math.max(A.len, A.wide, A.tall), w = Math.max(0.006, k * 0.004);
  const P = makePerson(); P.position.set(hw + 0.55 + Math.max(0.15, k * 0.07), 0, -A.len * 0.12); P.rotation.y = 0.35; scene.add(P); shown.person = P;
  const g = new THREE.Group(), how = FILES.get(view.file).size[1], [m] = FILES.get(view.file).size;
  if (how === 'span') {
    const z = A.len / 2 + Math.max(0.08, k * 0.04); g.add(makeMeasure(new THREE.Vector3(-hw, w, z), new THREE.Vector3(hw, w, z), w));
    shown.labels.add(label(m1(A.wide) + ' wingtip to wingtip', 'measure', new THREE.Vector3(0, w * 2, z), 'Its wingspan: the bar on the ground in front of it.'));
  } else {
    const x = hw + Math.max(0.08, k * 0.03); g.add(makeMeasure(new THREE.Vector3(x, w, -A.len / 2), new THREE.Vector3(x, w, A.len / 2), w));
    for (const z of [-A.len / 2, A.len / 2]) g.add(makeMeasure(new THREE.Vector3(x - w * 3, w, z), new THREE.Vector3(x + w * 3, w, z), w));
    shown.labels.add(label(m1(A.len) + ' long', 'measure', new THREE.Vector3(x, w * 2, A.len * 0.28), 'Its length nose to tail: the bar on the ground beside it.'));
  }
  const zb = -A.len / 2 - Math.max(0.08, k * 0.03); g.add(makeMeasure(new THREE.Vector3(0, 0, zb), new THREE.Vector3(0, A.tall, zb), w));
  g.add(makeMeasure(new THREE.Vector3(-w * 4, A.tall, zb), new THREE.Vector3(w * 4, A.tall, zb), w));
  shown.labels.add(label(m1(A.tall) + ' tall', 'measure', new THREE.Vector3(0, A.tall + w * 3, zb), 'Its height as it stands in the model: the pole behind it.'));
  shown.labels.add(label('1.75 m person', 'person', new THREE.Vector3(P.position.x, 1.85, P.position.z), '', 900));
  scene.add(g); shown.measures = g;
  if (swim) { g.position.y = lift; for (const L of shown.labels) if (L.e.classList.contains('measure')) L.pos.y += lift; }
  const top = lift + wline - A.box.min.y * A.s; shown.water = [swim, 0, 0, Math.max(40, k * 6), Math.max(40, k * 6), top]; showWater(...shown.water);
  applyView(); sunOver(0, 0, Math.max(3, k * 0.8, swim ? top * 0.7 : 0));
  if (frame) frameOne();
  status(); refreshOpen();
}
function frameOne() {
  const A = shown.animal; if (!A) return; measureShift(); const free = 1 - 2 * shift.want / innerWidth, k = Math.max(A.len, A.wide, A.tall * 1.3, 0.6), t = Math.tan(camera.fov * Math.PI / 360),
    d = Math.max(k * 1.2 + 0.5, (Math.max(A.len, A.wide) * 0.62 + 0.9) / (t * camera.aspect), A.tall * 0.8 / t) / Math.max(0.55, Math.min(1, free * 1.25));
  const y = A.lift || 0; reach = d; C && C.lookFrom([d * 0.72, y + A.tall * 0.55 + d * 0.32, d * 0.82], [A.wide * 0.25, y + A.tall * 0.42, 0]);
}
function step(dir) { const i = KINDS.findIndex((k) => k.id === view.kind), K = KINDS[(i + dir + KINDS.length) % KINDS.length]; showOne(K.id, K.file); }

// ---- THE LINE-UP: rows by group (the smallest at the front), each row the smallest on the left; all at their real sizes ----
scene.add(lineup.root);
function rowsFor(g) {
  const order = ['baby', 'small', 'armour', 'plant', 'meat', 'longneck', 'swim'];
  const by = (gid) => KINDS.filter((k) => k.group === gid).sort((a, b) => a.size[0] - b.size[0]);
  return g === 'all' ? order.map((gid) => [gid, by(gid)]) : [[g, by(g)]];
}
// where each stands, from the boxes the rig measured (so the whole line-up is laid out before any model has come)
function layout(g) {
  const rows = rowsFor(g), spots = []; let z = 0;
  for (const [gid, kinds] of rows) {
    const items = kinds.map((K) => { const box = boxOf(K.file, null), s = scaleOf(K.file, box), sz = box.getSize(new THREE.Vector3()).multiplyScalar(s), [need, wl] = swimNeeds(K.file, s); return { K, along: sz.z, deep: sz.x, tall: sz.y, need, wl: wl - box.min.y * s }; });
    const deep = Math.max(...items.map((i) => i.deep)); z -= deep / 2;
    // (swimmers: one water top for the row, high enough for each; each hangs so its Surface clip just reaches it)
    const top = Math.max(0, ...items.map((i) => (i.wl ? i.need + i.wl : 0)));
    for (const it of items) it.lift = it.wl ? top - it.wl : 0;
    // (each row centred, so the rows line up under one another; the person at the left end of each)
    const gapOf = (it) => 0.6 + Math.min(3, it.along * 0.12), long = items.reduce((t, it) => t + it.along + gapOf(it), 0);
    let x = -long / 2; const x0 = x;
    for (const it of items) { x += it.along / 2; spots.push({ ...it, x, z, gid }); x += it.along / 2 + gapOf(it); }
    spots.push({ person: true, x: x0 - 1.2, z, gid, end: x });
    if (top > 0) spots.push({ water: true, x: (x0 - 2.5 + x) / 2, z, w: x - x0 + 6, d: deep + 4, top });
    z -= deep / 2 + 3;
  }
  return spots;
}
function clearLineup() { for (const it of lineup.items) it.A && it.A.dispose(); for (const p of lineup.people) p.removeFromParent(); lineup.items = []; lineup.people = []; dropLabels(lineup.labels); lineup.group = null; }
async function buildLineup() {
  if (lineup.group === view.group) { status(); return; }
  clearLineup(); lineup.group = view.group; const me = ++lineup.token;
  const spots = layout(view.group); lineup.box.makeEmpty();
  lineup.water = null; showWater(false);
  for (const s of spots) {
    if (s.water) { lineup.water = [true, s.x, s.z, s.w, s.d, s.top]; showWater(...lineup.water); lineup.box.expandByPoint(new THREE.Vector3(s.x, s.top, s.z)); continue; }
    if (s.person) {
      const P = makePerson(); P.position.set(s.x, 0, s.z); P.rotation.y = 0.5; P.visible = view.person; lineup.root.add(P); lineup.people.push(P);
      lineup.labels.add(label(groupName(s.gid), 'person', new THREE.Vector3(s.x, 2.1, s.z), GROUPS.find((x) => x[0] === s.gid)[2] + ' With a person 1.75 m tall.', 900));
      lineup.box.expandByPoint(new THREE.Vector3(s.x - 1, 0, s.z)); lineup.box.expandByPoint(new THREE.Vector3(s.end, 2, s.z));
      continue;
    }
    const it = { ...s, A: null }; lineup.items.push(it);
    const L = label(s.K.name, '', new THREE.Vector3(s.x, s.lift + s.tall + 0.15, s.z), s.K.about + ' ' + m1(s.K.size[0]) + ' ' + sizeWords(s.K.size[1]) + '.', s.tall); L.e.hidden = !view.names; lineup.labels.add(L);
    lineup.box.expandByPoint(new THREE.Vector3(s.x, s.lift + s.tall, s.z - s.deep / 2)); lineup.box.expandByPoint(new THREE.Vector3(s.x, 0, s.z + s.deep / 2));
  }
  const c = lineup.box.getCenter(new THREE.Vector3()), r = lineup.box.getSize(new THREE.Vector3()).length() / 2;
  sunOver(c.x, c.z, Math.max(5, r)); frameLineup();
  // the models, a few at a time, the nearest rows first
  let got = 0, next = 0; const n = lineup.items.length;
  const one = async () => {
    while (next < n) {
      const it = lineup.items[next++];
      const M = await load(it.K.file); if (me !== lineup.token) return;
      const A = new Animal(M, it.K.file); A.pivot.rotation.y = Math.PI / 2; A.pivot.position.set(it.x, it.lift, it.z); A.lift = it.lift; lineup.root.add(A.pivot); it.A = A;
      // (never in step: its own start point in the clip and its own pace)
      it.pace = 0.9 + Math.random() * 0.2; A.play(view.clip && M.clips.has(view.clip) ? view.clip : idleOf(M), { fade: 0, at: Math.random(), pace: it.pace, loop: view.loop });
      got++; if (view.mode === 'lineup') say('Line-up: ' + (view.group === 'all' ? 'every animal' : groupName(view.group).toLowerCase()) + ', ' + got + ' of ' + n + ' here' + (got < n ? '…' : ''));
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  applyView(); if (me === lineup.token) status();
}
function frameLineup() {
  const b = lineup.box; if (b.isEmpty()) return; measureShift(); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const t = Math.tan(camera.fov * Math.PI / 360), free = 1 - shift.want / Math.max(1, innerWidth / 2);
  const fit = Math.max((s.x / 2 + 2) / (t * camera.aspect * Math.max(0.4, free)), (s.z / 2 + s.y) / t) * 1.12; reach = fit;
  C && C.lookFrom([c.x, fit * 0.42 + s.y * 0.3, c.z + fit * 0.92], [c.x, s.y * 0.15, c.z]);
}

// ---- the gallery ----
function buildGallery() {
  const tot = Object.keys(INFO).length;
  const top = el('p', 'dm-say', KINDS.length + ' animals, ' + tot + ' models with the older versions. Pick one to see it in 3D at its real size; nothing is downloaded until you do.');
  galleryEl.replaceChildren(top);
  for (const [gid, name, tip] of GROUPS) {
    const ks = KINDS.filter((k) => k.group === gid);
    const h = el('h2', null, name); h.append(chip('Line them up', 'All the ' + name.toLowerCase() + ' side by side at their real sizes.', () => { view.group = gid; setMode('lineup', true); }));
    const grid = el('div', 'dm-tiles');
    for (const K of ks) {
      const t = el('button', 'dm-tile'); t.title = K.about; t.onclick = () => { view.clip = 'Idle'; setMode('one'); showOne(K.id, K.file); };
      const img = el('img'); img.src = 'tiles/' + K.id + '.jpg?v=2'; img.alt = K.name; img.loading = 'lazy'; img.decoding = 'async';
      const tx = el('div', 't'); tx.append(el('b', null, K.name), el('span', null, m1(K.size[0]) + ' ' + (K.size[1] === 'span' ? 'wings' : K.size[1] === 'tall' ? 'tall' : 'long') + (K.baby ? ' (young)' : '') + (K.versions ? ' · ' + (K.versions.length + 1) + ' versions' : '')));
      t.append(img, tx); grid.append(t);
    }
    galleryEl.append(h, el('p', 'dm-say', tip), grid);
  }
}

// ---- switching ----
function setMode(m, rebuild = false) {
  view.mode = m;
  if (m === 'one') showWater(...(shown.water || [false])); else if (m === 'lineup') showWater(...(lineup.water || [false])); else showWater(false);
  for (const [id, c] of modeChips) c.classList.toggle('on', id === m);
  galleryEl.hidden = m !== 'gallery'; document.body.classList.toggle('in-gallery', m === 'gallery');
  if (m === 'one') { lineup.root.visible = false; for (const L of lineup.labels) L.e.style.visibility = 'hidden'; for (const L of shown.labels) L.e.style.visibility = '';
    if (!shown.animal || shown.animal.file !== view.file) showOne(view.kind, view.file); else { if (shown.animal) shown.animal.pivot.visible = true; frameOne(); } }
  if (m === 'lineup') { if (shown.animal) shown.animal.pivot.visible = false; if (shown.person) shown.person.visible = false; if (shown.measures) shown.measures.visible = false; for (const L of shown.labels) L.e.style.visibility = 'hidden';
    lineup.root.visible = true; for (const L of lineup.labels) L.e.style.visibility = ''; if (rebuild || lineup.group !== view.group) buildLineup(); else frameLineup(); }
  if (m === 'one' && shown.animal) { shown.animal.pivot.visible = true; applyView(); }
  status(); refreshOpen();
}
function status() {
  if (view.mode === 'gallery') say('Pick an animal, or Line-up to see them side by side.');
  else if (view.mode === 'one') { const A = shown.animal, K = KIND.get(view.kind); say(A ? K.name + ': ' + m1(A.len) + ' long, ' + m1(A.tall) + ' tall · ' + clipName(view.clip, isSwim(view.file))[0] : 'Bringing in ' + K.name + '…'); }
  else say('Line-up: ' + (view.group === 'all' ? 'every animal' : groupName(view.group).toLowerCase()) + ' at real size, ' + lineup.items.filter((i) => i.A).length + ' of ' + lineup.items.length + ' here');
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---- the frame ----
const clock = new THREE.Clock(); let last = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, clock.getDelta());
  if (view.mode === 'gallery' || TILES) return;
  if (shown.animal && view.mode === 'one') shown.animal.mixer.update(view.paused ? 0 : dt * view.speed);
  if (view.mode === 'lineup') for (const it of lineup.items) if (it.A) it.A.mixer.update(view.paused ? 0 : dt * view.speed);
  C.update(dt); placeCamera(); applyShift(dt); renderer.render(scene, camera); placeLabels();
  const t = performance.now(); if (t - last > 200) { last = t; measureShift(); if (refreshers.clipsTime && menus.isOpen('clips')) refreshers.clipsTime(); }
}

// ---- for the rigs: pictures for the gallery, checks ----
window.DM = {
  view, INFO, KINDS, load, Animal, renderer, scene, camera,
  // a picture of one model alone on the ground, three-quarter from the front: the gallery's tile
  async tile(file, { w = 480, h = 360, clip = 'Idle', t = 0.35, url = null, squares = false, zoom = 1 } = {}) {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const M = await load(file, url), A = new Animal(M, file); scene.add(A.pivot);
    const keep = ground.material; ground.material = squares ? groundMatSquares : plainGround;
    if (M.clips.has(clip)) { const a = A.play(clip, { fade: 0 }); a.time = t * a.getClip().duration; A.mixer.update(0); }
    const k = Math.max(A.len, A.wide * 0.9), d = (k * 0.66 + A.tall * 0.62) * zoom;
    camera.position.set(d * 0.62, A.tall * 0.5 + d * 0.42, d * 0.78); camera.lookAt(0, A.tall * 0.4, A.len * 0.03); camera.updateMatrixWorld();
    sunOver(0, 0, Math.max(A.len, A.wide, A.tall) * 0.8);
    renderer.render(scene, camera); const png = canvas.toDataURL('image/jpeg', 0.86);
    A.dispose(); ground.material = keep; return png;
  },
  // (a look straight down, to see how a model lies: which way it faces, how its wings are held)
  async top(file, { w = 480, h = 480 } = {}) {
    renderer.setPixelRatio(1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
    const M = await load(file), A = new Animal(M, file); scene.add(A.pivot); const k = Math.max(A.len, A.wide);
    camera.position.set(0, k * 1.6, 0.0001); camera.lookAt(0, 0, 0); camera.updateMatrixWorld(); renderer.render(scene, camera);
    const png = canvas.toDataURL('image/jpeg', 0.86); A.dispose(); return png;
  },
  // every listed model loaded the way the page loads it: its clips, triangles and box as modelled
  async measure(file) {
    const M = await load(file); let tris = 0; M.scene.traverse((o) => { if (o.isMesh) tris += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3; });
    return { file, clips: [...M.clips.keys()], durations: [...M.clips.values()].map((c) => +c.duration.toFixed(3)), tris, box: [...M.box.min.toArray(), ...M.box.max.toArray()].map((v) => +v.toFixed(5)) };
  },
  showOne, setMode, pickClip, frameOne, frameLineup, lineup, shown, look: (from, at) => C && C.lookFrom(from, at),
  // (for films and pictures: step the clock by hand)
  stepAll(dt) { if (shown.animal) shown.animal.mixer.update(dt * view.speed); for (const it of lineup.items) if (it.A) it.A.mixer.update(dt); },
};

if (!TILES) {
  buildGallery(); hoverTips();
  setMode(view.mode);
  if (view.mode === 'lineup') { /* built by setMode */ }
  requestAnimationFrame(frame);
} else { galleryEl.hidden = true; document.querySelector('.el-top').hidden = true; statusEl.hidden = true; document.querySelector('.el-hint').hidden = true; }
window.DM.ready = true;
