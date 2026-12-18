// THE PETS LAB: the station's cats and dogs, all 24 of the game's maker's models (src/pets/kinds.js), each at its real
// size beside a crew member (the game's own crew kit, kit/crew.js), playing any of its 22 clips. In step with the game: the
// very files the game loads (assets/pets/, packed small), its sizes (kinds.js sizeOf) and its measures (src/pets/models.js).
//   One pet: the pet large on 1 m squares beside a crew member, orbit round it, play any clip (plain names), its speed,
//     once or over and over; its real shoulder height (with where the figure is from), how big it is drawn, its file
//   Line-up: all of them (or the cats, or the dogs) side by side at their real sizes, a crew member at the start of each
//     row, each standing about from its own start point and at its own pace (never in step: the game's maker's rule)
//   Each model is downloaded only when it is shown. Built from the Dino Models Lab (labs/dino-models/main.js): its
//   page, its windows and controls (windows.js, ui.js, ecosystem.css: the Real-time lab's, copied unchanged; pets.css its
//   dm.css less the gallery) and its camera (orbit.js, copied unchanged: orbit by default, fly beside it).
//   Walk round (PETS 2): one pet walking a tight circle or a figure of eight, its paws held to the floor as in the game
//   (src/pets/legs.js), or not, to compare.
//   PETS ANIM 1: the new clips on the clip buttons, for the pets that have them: Bound (all 24); Paws up (the small dogs:
//     up onto its hind legs, its front paws on the crew member's leg, who then stands facing it; up, a hold, and down, as
//     the game will play it); and, here only (kept out of the game's files: labs/pets/clips/), the trial gaits with longer,
//     real steps (WalkLong, TrotLong), with the present walk or trot beside them to compare. Walk round has a straight
//     way (an oval) too, for the bound.
//   PETS 3: the long steps are now every pet's Walk and Run, in the game's files; the old short ones are the Lab's own
//     (labs/pets/clips/, WalkShort and TrotShort), to see beside them. "Pet it": the game's petting tried with a crew
//     member standing still (src/pets/petlife.js PETTING): a small dog's paws up on the leg; a bigger dog leaning on the
//     legs and rubbing; a cat rubbing along the leg once and walking off.
//   PETS 5: "Pet it" now has the crew member reach down as in the game (src/pets/petreach.js: the hand on a big dog's
//     back, a bow to a small dog up on the leg, a crouch to a cat; "Reach down" off to see it without); and a Sounds
//     group: the pets' sounds as the game plays them (src/pets/petsounds.js: the meows, the purr, the barks, the paws, and
//     the three panting takes made again, the game playing take A)
//   ?pet=<id> one pet; ?mode=lineup&who=all|cat|dog; ?clip=<name>; ?route=circle|eight|oval; ?held=0; ?beside=1; ?pet_it=1
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { MeshoptDecoder } from '../../src/pets/meshopt_decoder.module.js';
import { makeMenus } from './windows.js?v=1';
import { el, chip, row, group, control, hoverTips } from './ui.js?v=1';
import { makeCamera } from './orbit.js?v=1';
import { PETS, PET, sizeOf, petFile } from '../../src/pets/kinds.js';
import { MODELS, PAWSUP } from '../../src/pets/models.js';
import { PETTING, petHow, paceOf } from '../../src/pets/petlife.js';
import { legsOf, plant, bend, BEND, moveClips, STANDS } from '../../src/pets/legs.js';
import { coatLook } from '../../src/pets/coatlook.js';
import { loadCrew, makeCrew } from '../../kit/crew.js';
import { lookRecipe, CLIPS as CREW_CLIPS } from '../../src/life.js';
import { SHORT } from './clips/short.js?v=1';
import { addMoves } from '../../src/moves.js';
import { makeReach } from '../../src/pets/petreach.js';
import { sound } from '../../src/sound.js';
import { PET_CLIPS, PET_PATCHES, PET_LEVEL } from '../../src/pets/petsounds.js';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c'), statusEl = document.getElementById('status');
const say = (t) => { statusEl.textContent = t; };
const cm = (v) => (v < 1 ? Math.round(v * 100) + ' cm' : v.toFixed(2) + ' m');
const mb = (b) => (b / 1e6).toFixed(2) + ' MB';
// the 22 clips' plain names (the Dino Models Lab's, for these four-legged ones)
const CLIPS = ['Idle', 'Walk', 'Run', 'Bound', 'PawsUp', 'PawsUpHold', 'PawsDown', 'WalkShort', 'TrotShort', 'Sniff', 'LookAround', 'Scratch', 'Shake', 'LieDown', 'Sleep', 'Curl', 'Eat', 'Drink', 'RubLeft', 'RubRight', 'Startle', 'Hurt', 'Limp', 'Stalk', 'Threat', 'Roar', 'Attack', 'Death'];
const CLIP_NAMES = {
  Idle: ['Stand', 'Standing about, breathing'], Walk: ['Walk', 'Walking (in place), with long, real steps (since PETS 3)'], Run: ['Trot', 'A trot (in place), with long, real steps (since PETS 3)'], Eat: ['Eat', 'Head down, eating'], Drink: ['Drink', 'Head down, lapping'],
  Attack: ['Attack', 'A lunge and a bite'], Roar: ['Bark', 'Head up, mouth wide'], Hurt: ['Hurt', 'A flinch'], LieDown: ['Lie down', 'From standing to lying (played backwards it stands up)'],
  Sleep: ['Sleep', 'Lying, breathing slowly'], Death: ['Fall over', 'Legs buckle, it rolls onto its side'], Sniff: ['Sniff', 'Nose along the floor, slow steps'], LookAround: ['Look around', 'Quick head turns, holding still between'],
  RubLeft: ['Rub left side', 'Leaning its left flank on something and rubbing'], RubRight: ['Rub right side', 'Leaning its right flank on something and rubbing'], Curl: ['Curl up', 'Lying curled, head round to its tail'],
  Threat: ['Threat', 'Side-on, growling and stamping'], Startle: ['Startle', 'Jerks back, freezes, steps back in'], Limp: ['Limp', 'Favouring its right hind leg'], Stalk: ['Stalk', 'Crouched, slow, head low and steady'],
  Shake: ['Shake', 'A shake from the head down to the tail'], Scratch: ['Scratch', 'Rubbing its head on the floor'],
  Bound: ['Bound', 'A bounding run (in place; Walk round to see it go): both hind feet push off together, the back stretches long, a moment in the air, the front feet land one after the other, the back folds'],
  PawsUp: ['Paws up', 'Up onto its hind legs, its front paws on the crew member\'s leg; it looks up and wags; then down again (as the game will play it)'],
  PawsUpHold: ['Paws up: the hold', 'Only the part up on its hind legs, over and over'], PawsDown: ['Paws down', 'Only the part coming down off the leg'],
  WalkShort: ['Walk, old short steps', 'The walk as it was before the long steps (the Lab only, not in the game)'],
  TrotShort: ['Trot, old short steps', 'The trot as it was before the long steps (the Lab only, not in the game)'],
};
// (a gait, and the other one to see beside it: the long steps with the old short ones, or the other way round)
const TRIALS = { Walk: 'WalkShort', Run: 'TrotShort', WalkShort: 'Walk', TrotShort: 'Run' }, OLD = { WalkShort: 1, TrotShort: 1 }, PAWS = ['PawsUp', 'PawsUpHold', 'PawsDown'];
// (a clip's [seconds, speed]: the game's measures, or for the old short steps the Lab's own)
const clipOf = (id, n) => MODELS[id].clips[n] || (SHORT[id] && SHORT[id][n]);
const clipName = (n) => CLIP_NAMES[n] || [n, ''];

// ---- the renderer (three r0.158, as the game) ----
function cannot(why) { const d = document.getElementById('cannot'); d.hidden = false; d.querySelector('p').textContent = why; return new Promise(() => {}); }
let renderer;
try {
  const attrs = { alpha: false, depth: true, stencil: false, antialias: true, premultipliedAlpha: true, preserveDrawingBuffer: navigator.webdriver === true, powerPreference: 'high-performance' };
  const context = canvas.getContext('webgl2', attrs) || canvas.getContext('webgl', attrs);
  if (!context) await cannot('This browser gives no WebGL (it may be turned off, or the graphics driver blocked), so the pets cannot be drawn.');
  renderer = new THREE.WebGLRenderer({ canvas, context, antialias: true, preserveDrawingBuffer: navigator.webdriver === true });
} catch (e) { await cannot('WebGL would not start here (' + (e.message || e) + ').'); }
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.0;
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.75 : 2)); renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1d2631); scene.fog = new THREE.Fog(0x1d2631, 40, 140);
// (the crew kit's materials are lit by a room's light, as in the station: the Crew Lab's way)
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
const camera = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.03, 600);
scene.add(new THREE.HemisphereLight(0xe6eef8, 0x55504a, 0.9));
const sun = new THREE.DirectionalLight(0xfff4e6, 1.6); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
scene.add(sun, sun.target);
function sunOver(cx, cz, r) { sun.position.set(cx + r * 0.6, r * 1.6 + 3, cz + r * 0.9); sun.target.position.set(cx, 0, cz); const c = sun.shadow.camera; c.left = c.bottom = -r * 1.3; c.right = c.top = r * 1.3; c.near = 0.1; c.far = r * 5 + 20; c.updateProjectionMatrix(); }

// ---- the floor: 1 m squares, a deck's grey ----
const floorTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'), p = 102.4;
  for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) { g.fillStyle = (i + j) % 2 ? '#5d6670' : '#56606a'; g.fillRect(i * p, j * p, p + 1, p + 1); }
  g.fillStyle = '#3b434c'; for (let i = 0; i < 10; i++) { g.fillRect(i * p - 1, 0, 2, 1024); g.fillRect(0, i * p - 1, 1024, 2); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = renderer.capabilities.getMaxAnisotropy(); t.repeat.set(40, 40); return t;
})();
const floorSquares = new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.9 }), floorPlain = new THREE.MeshStandardMaterial({ color: 0x59636d, roughness: 0.9 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), floorSquares); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);

// ---- the measures and the labels ----
const measureMat = new THREE.MeshBasicMaterial({ color: 0x4fb6ff });
function makeMeasure(a, b, w) { const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(new THREE.BoxGeometry(w, w, d.length()), measureMat); m.position.copy(a).addScaledVector(d, 0.5); m.lookAt(b); return m; }
const labelsEl = document.getElementById('labels'), labels = new Set();
function label(text, cls, pos, tip, pri = cls ? 1000 : 0) { const e = el('div', 'dm-label ' + (cls || ''), text); if (tip) e.title = tip; labelsEl.append(e); const L = { e, pos: pos.clone(), pri }; labels.add(L); return L; }
function dropLabels(set) { for (const L of set) { L.e.remove(); labels.delete(L); } set.clear(); }
const pv = new THREE.Vector3();
function placeLabels() {
  const W = innerWidth, H = innerHeight, taken = [];
  for (const L of [...labels].filter((x) => !x.e.hidden && x.e.style.visibility !== 'hidden').sort((a, b) => b.pri - a.pri)) {
    pv.copy(L.pos).project(camera);
    if (pv.z > 1 || pv.z < -1 || Math.abs(pv.x) > 1.3 || Math.abs(pv.y) > 1.3) { L.e.style.display = 'none'; continue; }
    const x = (pv.x + 1) / 2 * W, y = (1 - pv.y) / 2 * H, w = (L.w || (L.w = L.e.textContent.length * 6.8 + 16)) / 2;
    if (taken.some((r) => x + w > r[0] && x - w < r[1] && y > r[2] && y - 19 < r[3])) { L.e.style.display = 'none'; continue; }
    taken.push([x - w, x + w, y - 19, y]); L.e.style.display = ''; L.e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px) translate(-50%,-100%)';
  }
}

// ---- the crew member (the game's crew kit), standing as the station's people stand ----
say('Bringing in a crew member…');
const lib = await loadCrew();
async function crewMember() {
  const c = await makeCrew(lib, lookRecipe('crew1', null, lib) || Object.values(lib.list.recipes)[0]);
  c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  c.play(c.person.actions[CREW_CLIPS.stand] ? CREW_CLIPS.stand : 'Idle', { fade: 0 }); c.update(0);
  c.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(c.root); c.tall = b.max.y - b.min.y;
  return c;
}
const people = [];

// ---- the pets' models: each downloaded the first time it is shown ----
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
function load(id) {
  if (!cache.has(id)) cache.set(id, loader.loadAsync(new URL('../../assets/pets/' + petFile(id), import.meta.url).href).then((g) => {
    g.scene.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; for (const m of [].concat(o.material)) if (m && 'envMapIntensity' in m) { m.envMapIntensity = 0.55; m.roughness = Math.max(m.roughness, 0.85); } } });
    // (the coat seen from further off as the game draws it: src/pets/coatlook.js)
    g.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) coatLook(m); });
    return { id, scene: g.scene, clips: new Map(g.animations.map((a) => [a.name, a])) };
  }).then((M) => (SHORT[id] ? loader.loadAsync(new URL('clips/' + id + '.glb', import.meta.url).href).then((t) => { for (const a of t.animations) M.clips.set(a.name, a); return M; }, () => M) : M)));
  return cache.get(id);
}
// one pet: its copy at the game's size (kinds.js sizeOf: its shoulders at the real height), centred, its own mixer
class Pet {
  constructor(M) {
    this.M = M; this.id = M.id; const m = MODELS[M.id]; this.s = sizeOf(M.id, m);
    this.pivot = new THREE.Group(); this.o = SkeletonUtils.clone(M.scene); this.o.scale.setScalar(this.s); this.pivot.add(this.o);
    this.len = m.whole * this.s; this.body = m.body * this.s; this.wide = m.wide * this.s; this.tall = m.top * this.s; this.withers = m.withers * this.s; this.nose = m.nose * this.s;
    this.mixer = new THREE.AnimationMixer(this.o); this.cur = null;
    // (its legs, for walking round with its paws held as the game holds them: src/pets/legs.js)
    this.legs = legsOf(this.o, this.mixer, M.clips.get('Walk')); this.chest = this.o.getObjectByName('chest'); this.root = this.pivot;
  }
  play(name, { loop = true, fade = 0.25, at = 0, pace = 1 } = {}) {
    const clip = this.M.clips.get(name) || this.M.clips.get('Idle'); if (!clip) return null;
    const a = this.mixer.clipAction(clip); a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = pace; a.time = at * clip.duration;
    if (this.cur && this.cur !== a && fade > 0) { a.play(); this.cur.crossFadeTo(a, fade, false); } else { if (this.cur && this.cur !== a) this.cur.stop(); a.play(); }
    this.cur = a; moveClips(this); return a;
  }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.o); this.pivot.removeFromParent(); }
}

// ---- what is shown ----
const lineup = { who: null, root: new THREE.Group(), items: [], people: [], labels: new Set(), token: 0, box: new THREE.Box3() };
const shown = { pet: null, person: null, measures: null, labels: new Set(), token: 0, beside: null, besideLabels: new Set() };
const view = { mode: Q.get('mode') === 'lineup' ? 'lineup' : 'one', id: PET[Q.get('pet')] ? Q.get('pet') : 'SolidGreyCat', clip: CLIP_NAMES[Q.get('clip')] ? Q.get('clip') : 'Idle', loop: true, speed: 1, paused: false,
  who: ['all', 'cat', 'dog'].includes(Q.get('who')) ? Q.get('who') : 'all', names: Q.get('names') !== '0', squares: true, person: true, measures: true,
  route: ['circle', 'eight', 'oval'].includes(Q.get('route')) ? Q.get('route') : 'none', held: Q.get('held') !== '0', beside: Q.get('beside') === '1' };
scene.add(lineup.root);

const modesEl = document.getElementById('modes');
const MODES = [['one', 'One pet', 'The pet you picked, large, at its real size beside a crew member, with its clips.'], ['lineup', 'Line-up', 'All 24 (or the cats, or the dogs) side by side at their real sizes, each standing about in its own time, a crew member at the start of each row.']];
const modeChips = MODES.map(([id, t, tip]) => { const c = chip(t, tip, () => setMode(id)); modesEl.append(c); return [id, c]; });

// ---- the windows ----
const MENU = [
  { id: 'pet', label: 'Pet', title: 'The pet shown: which of the 24, its real size and where the figure is from, how big it is drawn, its file' },
  { id: 'clips', label: 'Clips', title: 'Play any of its clips: plain names, the speed, once or over and over' },
  { id: 'lineup', label: 'Line-up', title: 'Which pets stand in the line-up, and their names' },
  { id: 'view', label: 'View', title: 'The floor squares, the crew member and the measures' },
];
try { if (!sessionStorage.getItem('petslab.windows.v1')) sessionStorage.setItem('petslab.windows.v1', JSON.stringify({ open: phone || innerWidth < 720 ? [] : ['pet', 'clips'] })); } catch (_) { /* not kept */ }
const menus = makeMenus({ items: MENU, title: 'Pets', store: 'petslab.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });
const builders = {}, refreshers = {};
function refresh(id) { const body = menus.body(id); if (!body.dataset.built) { body.dataset.built = '1'; builders[id](body); } if (refreshers[id]) refreshers[id](); }
const refreshOpen = () => { for (const it of MENU) if (menus.isOpen(it.id)) refresh(it.id); };
const dd = (dl, k, v, tip) => { const t = el('dt', null, k); if (tip) t.title = tip; dl.append(t, el('dd', null, v)); };

builders.pet = (body) => {
  const head = el('div', 'dm-big'), about = el('div', 'cw-note');
  const pick = group('Which', true, 'All 24: the twelve cats (one model, twelve coats) and the twelve dogs.'), cats = el('div', 'cw-row'), dogs = el('div', 'cw-row');
  pick.append(el('div', 'cw-note', 'Cats'), cats, el('div', 'cw-note', 'Dogs'), dogs);
  const sz = group('Size', true, 'Its real size, with where the figure is from (hover it). It is drawn so the top of its shoulders stands at the real height, as in the game; its length is what its shape then gives.'), facts = el('dl', 'dm-facts'); sz.append(facts);
  const file = group('The file', false, 'The model as the game downloads it.'), ff = el('dl', 'dm-facts'); file.append(ff);
  body.append(head, about, pick, sz, file);
  const chips = PETS.map((p) => { const c = chip(p.name, p.name + ': ' + cm(p.shoulder) + ' at the shoulder.', () => { view.id = p.id; setMode('one'); showOne(p.id); }); (p.kind === 'cat' ? cats : dogs).append(c); return [p.id, c]; });
  refreshers.pet = () => {
    const P = PET[view.id], A = shown.pet && shown.pet.id === view.id ? shown.pet : null, m = MODELS[view.id];
    head.textContent = P.name; about.textContent = P.kind === 'cat' ? 'A house cat. The twelve cats are one model in twelve coats.' + (view.id === 'SolidGreyCat' ? ' The galley\'s own: the small grey cat of the station\'s announcement.' : '') : 'A dog: ' + P.name + '.';
    for (const [id, c] of chips) c.classList.toggle('on', id === view.id);
    facts.replaceChildren();
    dd(facts, 'Shoulder', cm(P.shoulder) + ' (the real ' + (P.kind === 'cat' ? 'cat' : 'breed') + ')', 'Where the figure is from: ' + P.src + '.');
    if (P.len) dd(facts, 'Length', cm(P.len) + (P.kind === 'cat' ? ' nose to tail root (real)' : ' chest to rump (real)'), 'Where the figure is from: ' + P.src + '.');
    if (A) {
      dd(facts, 'As drawn', cm(A.body) + ' nose to tail root, ' + cm(A.len) + ' to the tail tip', 'The model drawn at its real shoulder height. ' + (P.len && P.kind === 'cat' && A.body < P.len * 0.9 ? 'A little shorter than a real cat: the model is chunkier, so grown to the real height it comes out shorter.' : ''));
      dd(facts, 'Beside a person', Math.round(A.withers / 1.75 * 100) + '% of a 1.75 m person\'s height at the shoulder');
    }
    ff.replaceChildren(); dd(ff, 'File size', mb(m.bytes), 'Packed small (meshopt, as the Dino Models Lab packs its models); the picture on its coat kept as made.'); dd(ff, 'Clips', Object.keys(m.clips).length + ': the 22 all of them share, Bound' + (m.clips.PawsUp ? ', and Paws up (its rise, hold and coming down)' : ''), 'Its Walk and Run are the long steps. The old short ones are not in the game\'s file: the Lab loads them on their own.'); dd(ff, 'File', 'assets/pets/' + view.id + '.glb');
  };
};
let clipChips = [];
builders.clips = (body) => {
  const list = group('Clip', true, 'Every clip. Hold the pointer on one for what it is.'), lrow = el('div', 'cw-row'); list.append(lrow);
  const play = group('Playing', true, 'Pause, how fast, and whether it plays once or over and over.');
  const pause = chip('Pause', 'Stop the clip where it is, or go on.', () => { view.paused = !view.paused; sync(); });
  const loopC = chip('Over and over', 'On: the clip plays over and over. Off: it plays once and holds its last pose.', () => { view.loop = !view.loop; replay(); sync(); });
  const again = chip('From the start', 'Play the clip again from its start.', () => replay());
  const [spRow, spSync] = control(['speed', 'Speed', 0.1, 2, 0.05, 'How fast the clip plays: 1 is its own speed.', (v) => v.toFixed(2) + '×'], { get: () => view.speed, set: (k, v) => { view.speed = v; }, changed: () => {} });
  // (walking round: the clips play in place, so a turn cannot be seen; here it walks a circle or a figure of eight, its
  // paws held to the floor as in the game, or not, to see the difference)
  const walkG = group('Walk round', true, 'The pet going round a tight circle, a figure of eight, or straight and back, at its clip\'s own pace (walk, trot, bound, or the long steps), as it turns in the game. Its paws are held to the floor while they are down (as in the game); turn that off to see them slide.');
  const rChips = [['none', 'In place', 'The clip plays where it stands (as before).'], ['circle', 'A circle', 'It walks round a tight circle, about its own length across.'], ['eight', 'A figure of eight', 'It walks a figure of eight: turning one way, then the other.'], ['oval', 'Straight and back', 'Along a straight way of 5 m and round a wide turn at each end: for the bound and the long steps.']].map(([k, n, d]) => { const c = chip(n, d, () => { setRoute(k); syncW(); }); c.dataset.r = k; return c; });
  const heldC = chip('Paws held', 'On: a paw that is down stays where it was put down, the leg bending to reach it (as in the game). Off: the clip as it is, so the paws slide in a turn.', () => { view.held = !view.held; syncW(); });
  const syncW = () => { for (const c of rChips) c.classList.toggle('on', c.dataset.r === view.route); heldC.classList.toggle('on', view.held); };
  walkG.append(row(...rChips), row(heldC)); syncW();
  play.append(row(pause, loopC, again), spRow); body.append(list, play, walkG);
  const sync = () => { pause.textContent = view.paused ? 'Play' : 'Pause'; pause.classList.toggle('on', view.paused); loopC.classList.toggle('on', view.loop); spSync(); };
  clipChips = CLIPS.map((n) => { const [p, d] = clipName(n); const c = chip(p, d, () => pickClip(n)); c.dataset.clip = n; lrow.append(c); return c; });
  // (beside: the long steps with the old short ones beside them, or the other way round)
  const besideC = chip('The other steps beside it', 'For the walk and the trot: a second copy beside it with the old short steps (or, for those, the long ones the game now has), to compare.', () => { view.beside = !view.beside; placeBeside(); syncB(); });
  const syncB = () => { besideC.classList.toggle('on', view.beside); besideC.hidden = !TRIALS[view.clip]; };
  list.append(row(besideC));
  // (PETS 3: the game's petting, the crew member standing still)
  const petG = group('Pet it', true, 'What the game\'s "Pet" button does with this pet, the crew member standing still: a small dog puts its paws up on the leg, a bigger dog leans on the legs and rubs, a cat rubs along the leg once and walks off.');
  const petC = chip('Pet', 'Pet it as in the game, once.', () => petIt());
  const reachC = chip('Reach down', 'The crew member bends down so the hand rests on the pet, as in the game: on a big dog\'s back, on a small dog\'s head, along a cat\'s back. Off: they stand still, as before.', () => { reachView.on = !reachView.on; reachC.classList.toggle('on', reachView.on); if (!reachView.on && petReach.on) petReach.stop(false); });
  reachC.classList.toggle('on', reachView.on);
  petG.append(row(petC, reachC), el('div', 'cw-note', 'In the game: stand next to a pet and press Pet. Walk away and it lets go. A cat lets you once, then not again for a while.'));
  // (PETS 5: the pets' sounds, as the game plays them: src/pets/petsounds.js; PETS 7: the panting slower, as the game
  // plays it now: the small dogs' and the big dogs'. The older takes stay in the Sound Lab; PETS 8: the panting made again,
  // breathier, take H in the game, with F, G and the one before, E, beside it to compare)
  const sndG = group('Sounds', false, 'The pets\' sounds as the game plays them, at the game\'s levels: the two meows, the purr, the small and the big dog\'s bark, the paws, and the panting, slower now: a small dog\'s and a big dog\'s.');
  const sv = (n) => PET_LEVEL[n] * 1.0;
  for (const [n, f] of [['meow_B', 'meow'], ['meow_C', 'meow'], ['bark_small_A', 'barkSmall'], ['bark_big_E', 'barkBig']]) sound.load('pet:' + n, new URL('../../assets/sound/pets/' + n + '.mp3', import.meta.url).href);
  const held = {};
  const once = (name, f) => chip(name, 'Play it once.', () => sound.play('pet:' + f, { volume: sv(f.startsWith('meow') ? 'meow' : f === 'bark_small_A' ? 'barkSmall' : 'barkBig'), group: 'effects' }));
  const drone = (name, patch, lvl, tip) => { const c = chip(name, tip, () => { if (held[name]) { held[name].stop(0.5); held[name] = null; c.classList.remove('on'); return; } held[name] = sound.patch(patch, { volume: lvl, fade: 0.3, most: 20 }); if (held[name]) c.classList.add('on'); }); return c; };
  const pawsC = (name, patch, lvl) => chip(name, 'Eight paw steps at a trot.', () => { for (let i = 0; i < 8; i++) setTimeout(() => sound.patch(patch, { volume: lvl * (0.8 + Math.random() * 0.25), values: { tone: (Math.random() * 2 - 1) * 0.5 } }), i * 190 + Math.random() * 30); });
  sndG.append(row(once('Meow B', 'meow_B'), once('Meow C', 'meow_C')), row(drone('Purr', PET_PATCHES.purr, PET_LEVEL.purr, 'The purr, over and over: press again to stop.')),
    row(once('Bark (small dog)', 'bark_small_A'), once('Bark (big dog)', 'bark_big_E')), row(pawsC('Paws (small)', PET_PATCHES.pawSmall, PET_LEVEL.pawSmall), pawsC('Paws (big)', PET_PATCHES.pawBig, PET_LEVEL.pawBig)),
    row(drone('Panting (small dog)', PET_PATCHES.pantSmall, PET_LEVEL.pant * 3, 'A small dog panting after a run, as the game plays it (take H): 3 breaths in and out a second, over and over: press again to stop. Louder here than in the game.'),
      drone('Panting (big dog)', PET_PATCHES.pant, PET_LEVEL.pant * 3, 'A big dog panting after a run, as the game plays it (take H): 2.5 breaths in and out a second, over and over: press again to stop. Louder here than in the game.')),
    el('div', 'cw-note', 'The panting\'s other takes, to compare (big dogs\' speed; press again to stop): F smooth and dark, G airy, H between (the game\'s); and D and E, the ones before.'),
    row(drone('Panting F', 'PET — PANT F BIG', PET_LEVEL.pant * 3, 'Take F: smooth and dark, held under 1 kHz, no air above.'), drone('Panting G', 'PET — PANT G BIG', PET_LEVEL.pant * 3, 'Take G: airy, with soft air above 2 kHz.')),
    row(drone('Panting H', 'PET — PANT H BIG', PET_LEVEL.pant * 3, 'Take H: between F and G. The game plays this one.'), drone('Panting E (before)', 'PET — PANT E', PET_LEVEL.pant * 3, 'Take E, the big dogs\' panting before (PETS 7): the same speed, the sound found scratchy.')),
    row(drone('Panting D (before)', 'PET — PANT D', PET_LEVEL.pant * 3, 'Take D, the small dogs\' panting before (PETS 7), at their 3 a second.')),
    el('div', 'cw-note', 'In the game each comes from the pet, softer with distance: a cat near you meows now and then and purrs while petted; a dog barks once, rarely; paws as the feet land; panting for a few seconds after a run.'));
  body.append(petG, sndG);
  refreshers.clips = () => { markClip(); sync(); syncB(); petG.hidden = view.mode !== 'one'; };
};
const has = (n) => view.mode === 'lineup' || !!clipOf(view.id, n);
const markClip = () => { for (const c of clipChips) { c.classList.toggle('on', c.dataset.clip === view.clip); c.hidden = !has(c.dataset.clip); } };
function replay() { if (view.mode === 'lineup') playLineup(); else if (shown.pet) { paws.t = 0; shown.pet.play(view.clip, { loop: loops(view.clip), fade: 0 }); } placeBeside(); }
function pickClip(n) {
  if (!(petTry.on && petTry.how === 'paws' && n === 'PawsUp')) petStop();
  view.clip = n; paws.t = 0;
  if (view.route !== 'none' && !(n in GOES)) setRoute('none');
  if (view.mode === 'lineup') playLineup(); else if (shown.pet) shown.pet.play(n, { loop: loops(n) });
  placePerson(); placeBeside(); applyView(); markClip(); if (!PAWS.includes(n)) status(); refreshOpen();
}
// (Paws up plays once, then the hold over and over, then down: its own sequence, below; the rest as asked)
const loops = (n) => (n === 'PawsUp' ? false : view.loop);
function playLineup() { for (const it of lineup.items) if (it.A) it.A.play(view.clip, { at: Math.random(), pace: it.pace, loop: view.loop }); }

// ---- PAWS UP (PETS ANIM 1): the crew member facing the dog, her leg where its front paws come to; the sequence as the
// game will play it: up (PawsUp, once), the hold over and over (PawsUpHold, `hold` s), down (PawsDown), standing a moment
// (Idle, `rest` s), and again if Over and over is on ----
const paws = { t: 0, seg: -1, hold: 3.2, rest: 1.5 };
const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _r = new THREE.Raycaster();
function pawsAt(A) {
  // (where its front paws come to, held up: the hold's first pose; the toe joints and a little on, along the paw)
  const a = A.mixer.clipAction(A.M.clips.get('PawsUpHold')), was = A.cur; a.reset(); a.play(); if (was && was !== a) was.stop(); moveClips(A); A.o.updateMatrixWorld(true);
  const out = ['LF', 'RF'].map((k) => { const f = A.o.getObjectByName(k + '_foot'), t = A.o.getObjectByName(k + '_toes'); f.getWorldPosition(_p); t.getWorldPosition(_q); return _q.clone().addScaledVector(_q.clone().sub(_p), 0.6); });
  a.stop(); if (was) { was.reset(); was.play(); } moveClips(A);
  return out;
}
function placePerson() {
  const P = shown.person, A = shown.pet; if (!P || !A || view.mode !== 'one') return;
  if (petTry.on && petTry.how !== 'paws') return;
  if (!PAWS.includes(view.clip) || !A.M.clips.get('PawsUpHold')) { P.root.position.set(-0.15, 0, -0.55 - A.wide / 2); P.root.rotation.y = 0.25; P.update && P.update(0); return; }
  const [l, r] = pawsAt(A), mid = l.clone().add(r).multiplyScalar(0.5);
  // (facing the dog, one leg before it: moved in until the leg is at the paws)
  P.root.rotation.y = -Math.PI / 2; let best = null;
  for (const dz of [0.09, -0.09, 0.06, -0.06, 0]) {
    P.root.position.set(mid.x + 0.6, 0, mid.z + dz); P.root.updateMatrixWorld(true);
    let d = Infinity, n = 0; for (const q of [l, r]) { _r.set(q, new THREE.Vector3(1, 0, 0)); const h = _r.intersectObject(P.root, true)[0]; if (h && h.distance < 0.6) { d = Math.min(d, h.distance); n++; } }
    if (n && (!best || n > best.n)) best = { dz, d, n };
    if (n === 2) break;
  }
  if (best) P.root.position.set(mid.x + 0.6 - best.d + 0.005, 0, mid.z + best.dz); else P.root.position.set(mid.x + 0.12, 0, mid.z + 0.09);
  const pu = PAWSUP[A.id];
  say(PET[A.id].name + ': paws up on the crew member\'s leg at ' + cm(mid.y) + (pu ? ' (the rig put them at ' + cm(pu.paw_h_m) + ')' : '') + ' · ' + clipName(view.clip)[0]);
}
function pawsStep(A, k) {
  if (view.clip !== 'PawsUp' || !A.M.clips.get('PawsUpHold')) return;
  const up = A.M.clips.get('PawsUp').duration, down = A.M.clips.get('PawsDown').duration, ends = [up, up + paws.hold, up + paws.hold + down, up + paws.hold + down + paws.rest];
  paws.t += k; if (paws.t >= ends[3]) { if (!view.loop || petTry.on) { paws.t = ends[3]; return; } paws.t = 0; paws.seg = -1; }
  const seg = ends.findIndex((e) => paws.t < e);
  if (seg !== paws.seg) { const was = paws.seg; paws.seg = seg; if (was >= 0 || seg > 0) A.play(['PawsUp', 'PawsUpHold', 'PawsDown', 'Idle'][seg], { loop: seg === 1 || seg === 3, fade: seg === 3 ? 0.3 : 0.08 }); }
}
// ---- PET IT (PETS 3): the game's petting (src/pets/pets.js), the crew member standing still: a small dog's Paws up (the
// sequence above, once); a bigger dog alongside the legs, its flank to them, rubbing (RubLeft or RubRight, once); a cat
// the same along one leg, then walking off at its stroll (PETTING.catOff m) ----
const petTry = { on: false, how: null, t: 0, phase: null, rub: 'RubLeft', off: 0 };
function petIt() {
  const A = shown.pet, P = shown.person; if (!A || !P || view.mode !== 'one') return;
  if (view.route !== 'none') setRoute('none');
  const how = petHow(PET[A.id].kind, !!A.M.clips.get('PawsUp'));
  petTry.on = true; petTry.how = how; petTry.t = 0; petTry.off = 0;
  A.pivot.position.set(0, 0, 0); A.pivot.rotation.y = Math.PI / 2;
  reachFor.pet = null;
  if (how === 'paws') { petTry.phase = 'paws'; pickClip('PawsUp'); return; }
  // (the crew member beside it, facing the way it faces, at its left: its left flank to their legs (a cat by one leg, a
  // dog against both), as the game puts it)
  const d = PETTING.legs * (how === 'cat' ? 1 : 0.5) + PETTING.shin + A.wide * 0.5 + PETTING.rubGap;
  P.root.position.set(-A.body * 0.1, 0, -d); P.root.rotation.y = Math.PI / 2; P.update && P.update(0);
  petTry.phase = 'rub'; view.clip = petTry.rub; A.play(petTry.rub, { loop: false, fade: 0.2 }); applyView(); markClip();
  say(PET[A.id].name + ': ' + (how === 'cat' ? 'rubs along the crew member\'s leg once, then walks off' : 'leans on the crew member\'s legs and rubs') + ' · as the game\'s Pet button');
}
function petStep(A, k) {
  if (!petTry.on || petTry.how === 'paws' || k <= 0) return;
  petTry.t += k;
  const rub = A.M.clips.get(petTry.rub).duration;
  if (petTry.phase === 'rub' && petTry.t >= rub) {
    if (petTry.how === 'cat') { petTry.phase = 'off'; A.play('Walk', { loop: true, fade: 0.3 }); }
    else { petTry.phase = 'done'; A.play('Idle', { loop: true, fade: 0.3 }); }
  }
  if (petTry.phase === 'off') {
    const v = paceOf('cat', MODELS[A.id].clips, A.s), w = MODELS[A.id].clips.Walk;
    A.cur.timeScale = v / (w[1] * A.s); petTry.off += v * k; A.pivot.position.x = petTry.off;
    if (petTry.off >= PETTING.catOff) { petTry.phase = 'done'; A.play('Idle', { loop: true, fade: 0.3 }); }
  }
}
// ---- REACHING DOWN (PETS 5): the game's own (src/pets/petreach.js), the crew member's moves (src/moves.js) ----
const petReach = makeReach(), reachView = { on: true };
function reachFor(k) {
  const P = shown.person, A = shown.pet; if (!P || !A || view.mode !== 'one') return;
  if (!P.moves) P.moves = addMoves(P);
  // (where they stand, as the game's player is put each frame before their moves are laid on: the crouch moves the
  // whole person, so it starts from here every frame)
  if (!petReach.on || !reachFor.base || reachFor.base.c !== P) reachFor.base = { c: P, pos: P.root.position.clone(), q: P.root.quaternion.clone(), h: P.root.rotation.y };
  const B0 = reachFor.base; if (petReach.on) { P.root.position.copy(B0.pos); P.root.quaternion.copy(B0.q); }
  const me = { c: P, moves: P.moves, pos: B0.pos, heading: B0.h, speed: 0 };
  const want = reachView.on && petTry.on && (petTry.how === 'paws' ? paws.seg === 1 || paws.seg === 0 && paws.t > A.M.clips.get('PawsUp').duration * 0.6 : petTry.phase === 'rub');
  if (want && !petReach.on) { reachFor.pet = { id: A.id + ':lab', body: { o: A.o, root: A.pivot }, M: { wide: MODELS[A.id].wide }, s: A.s, pos: A.pivot.position, kind: PET[A.id].kind, tall: A.withers, shown: true }; petReach.start(me, reachFor.pet, petTry.how); }
  else if (!want && petReach.on) petReach.stop(false);
  if (petReach.on) { petReach.update(k, me, reachFor.pet, want); P.update(k); if (!petReach.on) { P.root.position.copy(B0.pos); P.root.quaternion.copy(B0.q); P.update(0); } }
}
function petStop() { if (!petTry.on) return; petTry.on = false; const A = shown.pet; if (A) { A.pivot.position.set(0, 0, 0); A.pivot.rotation.y = Math.PI / 2; } }
// ---- THE OLD STEPS BESIDE: the long-stepped walk or trot with the old short one beside it ----
function placeBeside() {
  const A = shown.pet, on = view.mode === 'one' && view.beside && TRIALS[view.clip] && A;
  if (shown.beside && (!on || shown.beside.id !== A.id)) { shown.beside.dispose(); dropLabels(shown.besideLabels); shown.beside = null; }
  if (!on) return;
  if (!shown.beside) { shown.beside = new Pet(A.M); scene.add(shown.beside.pivot); }
  // (in place: behind it in a row, both seen side-on; walking round: on a way alongside)
  const B = shown.beside, bx = -(A.len + 0.2); B.pivot.rotation.y = Math.PI / 2; B.pivot.position.set(bx, 0, 0); besideW.u = 0;
  B.play(TRIALS[view.clip], { loop: true, fade: 0 });
  dropLabels(shown.besideLabels);
  // (how fast each goes over the floor at its clip's own pace: the old walk clips hold several steps, so not a stride)
  const c = clipOf(A.id, view.clip), o = clipOf(A.id, TRIALS[view.clip]), st = (x) => (x[1] * A.s).toFixed(2) + ' m a second', old = !!OLD[view.clip];
  shown.besideLabels.add(label((old ? 'old short steps: ' : 'long steps: ') + st(c), 'measure', new THREE.Vector3(0, A.tall + 0.1, 0), ''));
  shown.besideLabels.add(label((old ? 'long steps: ' : 'old short steps: ') + st(o), 'measure', new THREE.Vector3(bx, A.tall + 0.1, 0), ''));
}
builders.lineup = (body) => {
  const g = group('Who', true, 'Which pets stand in the line-up: a row of cats and a row of dogs, the smallest on the left.'), grow = el('div', 'cw-row'); g.append(grow);
  const chips = [['all', 'All 24'], ['cat', 'The cats'], ['dog', 'The dogs']].map(([id, t]) => { const c = chip(t, t + ', side by side at their real sizes.', () => { view.who = id; setMode('lineup', true); sync(); }); grow.append(c); return [id, c]; });
  const names = chip('Names', 'Show each pet\'s name over it.', () => { view.names = !view.names; for (const L of lineup.labels) if (!L.e.classList.contains('person')) L.e.hidden = !view.names; sync(); });
  body.append(g, row(names, chip('Show it all', 'Bring the whole line-up into view.', () => frameLineup())), el('div', 'cw-note', 'Each stands about in its own time: its own start point in the clip and its own pace, so no two are ever in step.'));
  const sync = () => { chips.forEach(([id, c]) => c.classList.toggle('on', id === view.who)); names.classList.toggle('on', view.names); };
  refreshers.lineup = sync;
};
builders.view = (body) => {
  const tog = (key, text, tip) => { const c = chip(text, tip, () => { view[key] = !view[key]; applyView(); sync(); }); return [key, c]; };
  const ts = [tog('squares', '1 m squares', 'The floor in squares a metre across. Off: a plain floor.'), tog('person', 'Crew member', 'A crew member beside the pet (at the start of each row in the line-up).'), tog('measures', 'Measures', 'A bar along the floor as long as the pet, and a pole at its shoulder height.')];
  body.append(row(...ts.map((t) => t[1])));
  const sync = () => ts.forEach(([k, c]) => c.classList.toggle('on', view[k]));
  refreshers.view = sync;
};
function applyView() {
  floor.material = view.squares ? floorSquares : floorPlain;
  const one = view.mode === 'one';
  if (shown.person) shown.person.root.visible = one && view.person; for (const p of lineup.people) p.root.visible = view.person;
  if (shown.measures) shown.measures.visible = one && view.measures && !PAWS.includes(view.clip);   // (paws up: the crew member stands where they were)
  for (const L of shown.labels) { if (L.e.classList.contains('measure')) L.e.hidden = !view.measures || PAWS.includes(view.clip); if (L.e.classList.contains('person')) L.e.hidden = !view.person; }
  for (const L of lineup.labels) if (L.e.classList.contains('person')) L.e.hidden = !view.person;
}

// ---- the picture moved over when windows cover the left of the screen, so the pet stands in the free part (the Dino
// Models Lab's way) ----
const shift = { now: 0, want: 0 };
function measureShift() {
  let cover = 0; if (innerWidth >= 720) for (const w of document.querySelectorAll('.cw')) { if (w.hidden) continue; const r = w.getBoundingClientRect(); if (r.left < innerWidth * 0.4) cover = Math.max(cover, r.right); }
  shift.want = cover > innerWidth * 0.62 ? 0 : cover / 2;
}
function applyShift(dt) {
  shift.now += (shift.want - shift.now) * Math.min(1, dt * 6); if (Math.abs(shift.now - shift.want) < 0.5) shift.now = shift.want;
  if (shift.now < 0.5) { if (camera.view && camera.view.enabled) camera.clearViewOffset(); } else camera.setViewOffset(innerWidth, innerHeight, -shift.now, 0, innerWidth, innerHeight);
}

// ---- the camera: orbit by default, fly beside it ----
const cam = { pos: new THREE.Vector3(3, 1.6, 3), yaw: 0, pitch: -0.3 };
const placeCamera = () => { camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); camera.updateMatrixWorld(); };
let reach = 4;
const rc = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(cx, cy) { const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); rc.setFromCamera(ndc, camera); const hit = rc.intersectObjects([floor, lineup.root, ...(shown.pet ? [shown.pet.pivot] : [])], true)[0]; return hit ? hit.point.toArray() : null; }
const C = makeCamera({ canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: () => 0, pick: (cx, cy) => pickAt(cx, cy), clear: 0.05, store: 'petslab.camera', menus, hint: document.querySelector('.el-hint'),
  near: () => 0.3, far: () => 120, reach: () => reach, speed: () => Math.max(1, reach * 0.25),
  fly: { fast: 4, wheel: () => Math.max(0.02, cam.pos.y * 0.004), pinch: () => 0.02, slide: () => 0.02, look: 0.004, lookY: -1, level: true, floor: true } });

// ---- ONE PET ----
function clearOne() { if (shown.beside) { shown.beside.dispose(); shown.beside = null; dropLabels(shown.besideLabels); } if (shown.pet) shown.pet.dispose(); shown.pet = null; if (shown.measures) shown.measures.removeFromParent(); shown.measures = null; dropLabels(shown.labels); }
async function showOne(id, { frame = true } = {}) {
  view.id = id; const me = ++shown.token; say('Bringing in the ' + PET[id].name.toLowerCase() + ' (' + mb(MODELS[id].bytes) + ')…'); refreshOpen();
  const [M] = await Promise.all([load(id), shown.person ? null : crewMember().then((c) => { shown.person = c; scene.add(c.root); })]);
  if (me !== shown.token || view.mode !== 'one') return;
  clearOne(); petTry.on = false;
  const A = new Pet(M); shown.pet = A; scene.add(A.pivot); A.pivot.rotation.y = Math.PI / 2;
  if (!clipOf(id, view.clip)) view.clip = 'Idle';
  if (view.route !== 'none' && !(view.clip in GOES)) view.clip = 'Walk';
  paws.t = 0; paws.seg = -1; A.play(view.clip, { loop: loops(view.clip), fade: 0 });
  // the crew member beside it, a little behind; the measures along its near side
  const P = shown.person; P.root.position.set(-0.15, 0, -0.55 - A.wide / 2); P.root.rotation.y = 0.25;
  const w = 0.006, g = new THREE.Group(), z = A.wide / 2 + 0.08;
  g.add(makeMeasure(new THREE.Vector3(-A.len / 2, w, z), new THREE.Vector3(A.len / 2, w, z), w));
  const xs = A.nose - (MODELS[id].body - MODELS[id].nose) * 0 - A.body * 0.72;     // (over its front legs)
  g.add(makeMeasure(new THREE.Vector3(xs, 0, z), new THREE.Vector3(xs, A.withers, z), w), makeMeasure(new THREE.Vector3(xs - 0.03, A.withers, z), new THREE.Vector3(xs + 0.03, A.withers, z), w));
  shown.labels.add(label(cm(A.len) + ' nose to tail tip', 'measure', new THREE.Vector3(0, w * 2, z + 0.02), 'Its length as it stands, nose to the tip of its tail.'));
  shown.labels.add(label(cm(A.withers) + ' at the shoulder', 'measure', new THREE.Vector3(xs, A.withers + 0.03, z), 'The top of its shoulders: drawn at the real ' + (PET[id].kind === 'cat' ? 'cat\'s' : 'breed\'s') + ' height.'));
  shown.labels.add(label('crew member, ' + P.tall.toFixed(2) + ' m', 'person', new THREE.Vector3(P.root.position.x, P.tall + 0.12, P.root.position.z), '', 900));
  scene.add(g); shown.measures = g;
  applyView(); sunOver(0, 0, 2.5); if (frame) frameOne(); status(); placePerson(); placeBeside(); refreshOpen();
}
function frameOne() {
  // (the pet and the crew member both in the picture: the height of a person, and the pet's length and a little, whatever
  // the screen's shape)
  const A = shown.pet; if (!A) return; measureShift();
  const t = Math.tan(camera.fov * Math.PI / 360), free = Math.max(0.5, 1 - 2 * shift.want / innerWidth), d = Math.max(1.05 / t, (A.len / 2 + 0.7) / (t * camera.aspect * free)) * 1.1;
  reach = d; const k = d / Math.hypot(0.55, 0.25, 0.8);
  C.lookFrom([0.55 * k, 0.8 + 0.25 * k, 0.8 * k], [0, 0.8, -0.25]);
}

// ---- THE LINE-UP: a row of cats and a row of dogs, the smallest on the left, a crew member at the start of each ----
function layout(who) {
  const rows = [['cat', 'The cats'], ['dog', 'The dogs']].filter(([k]) => who === 'all' || who === k), spots = []; let z = 0;
  for (const [kind, name] of rows) {
    const L = PETS.filter((p) => p.kind === kind).sort((a, b) => a.shoulder - b.shoulder);
    const items = L.map((p) => { const m = MODELS[p.id], s = sizeOf(p.id, m); return { p, along: m.whole * s, deep: m.wide * s, tall: m.top * s }; });
    const deep = Math.max(...items.map((i) => i.deep)), gap = 0.35, long = items.reduce((t, i) => t + i.along + gap, 0);
    let x = -long / 2; const x0 = x; z -= deep / 2 + 0.6;
    for (const it of items) { x += it.along / 2; spots.push({ ...it, x, z }); x += it.along / 2 + gap; }
    spots.push({ person: true, x: x0 - 0.7, z, name, end: x });
    z -= deep / 2 + 0.9;
  }
  return spots;
}
function clearLineup() { for (const it of lineup.items) it.A && it.A.dispose(); for (const p of lineup.people) { p.root.removeFromParent(); p.dispose(); } lineup.items = []; lineup.people = []; dropLabels(lineup.labels); lineup.who = null; }
async function buildLineup() {
  if (lineup.who === view.who) { status(); return; }
  clearLineup(); lineup.who = view.who; const me = ++lineup.token; lineup.box.makeEmpty();
  for (const s of layout(view.who)) {
    if (s.person) {
      lineup.box.expandByPoint(new THREE.Vector3(s.x - 0.4, 0, s.z)); lineup.box.expandByPoint(new THREE.Vector3(s.end, 1.8, s.z));
      crewMember().then((c) => { if (me !== lineup.token) { c.dispose(); return; } c.root.position.set(s.x, 0, s.z); c.root.rotation.y = 0.6; c.root.visible = view.person; lineup.root.add(c.root); lineup.people.push(c);
        const L = label(s.name + ' · crew member ' + c.tall.toFixed(2) + ' m', 'person', new THREE.Vector3(s.x, c.tall + 0.15, s.z), 'A crew member of the station, as the game draws them.', 900); L.e.hidden = !view.person; lineup.labels.add(L); });
      continue;
    }
    const it = { ...s, A: null, pace: 0.9 + Math.random() * 0.2 }; lineup.items.push(it);
    const L = label(s.p.name, '', new THREE.Vector3(s.x, s.tall + 0.06, s.z), s.p.name + ': ' + cm(s.p.shoulder) + ' at the shoulder.', s.tall); L.e.hidden = !view.names; lineup.labels.add(L);
    lineup.box.expandByPoint(new THREE.Vector3(s.x, s.tall, s.z - s.deep / 2)); lineup.box.expandByPoint(new THREE.Vector3(s.x, 0, s.z + s.deep / 2));
  }
  const c = lineup.box.getCenter(new THREE.Vector3()), r = lineup.box.getSize(new THREE.Vector3()).length() / 2;
  sunOver(c.x, c.z, Math.max(3, r)); frameLineup();
  let got = 0, next = 0; const n = lineup.items.length;
  const one = async () => {
    while (next < n) {
      const it = lineup.items[next++]; const M = await load(it.p.id); if (me !== lineup.token) return;
      const A = new Pet(M); A.pivot.rotation.y = Math.PI / 2; A.pivot.position.set(it.x, 0, it.z); lineup.root.add(A.pivot); it.A = A;
      A.play(view.clip, { fade: 0, at: Math.random(), pace: it.pace, loop: view.loop });
      got++; if (view.mode === 'lineup') say('Line-up: ' + got + ' of ' + n + ' here' + (got < n ? '…' : ''));
    }
  };
  await Promise.all([one(), one(), one(), one()]);
  applyView(); if (me === lineup.token) status();
}
function frameLineup() {
  const b = lineup.box; if (b.isEmpty()) return; measureShift(); const c = b.getCenter(new THREE.Vector3()), s = b.getSize(new THREE.Vector3());
  const t = Math.tan(camera.fov * Math.PI / 360), free = Math.max(0.4, 1 - 2 * shift.want / innerWidth), fit = Math.max((s.x / 2 + 0.6) / (t * camera.aspect * free), (s.z / 2 + s.y) / t) * 1.08; reach = fit;
  C.lookFrom([c.x, fit * 0.36 + s.y * 0.4, c.z + fit * 0.94], [c.x, s.y * 0.2, c.z]);
}

// ---- switching ----
function setMode(m, rebuild = false) {
  view.mode = m;
  for (const [id, c] of modeChips) c.classList.toggle('on', id === m);
  if (m === 'one') { lineup.root.visible = false; for (const L of lineup.labels) L.e.style.visibility = 'hidden'; for (const L of shown.labels) L.e.style.visibility = '';
    if (!shown.pet || shown.pet.id !== view.id) showOne(view.id); else { shown.pet.pivot.visible = true; if (shown.measures) shown.measures.visible = view.measures; frameOne(); } }
  if (m === 'lineup') { if (shown.beside) shown.beside.pivot.visible = false; for (const L of shown.besideLabels) L.e.style.visibility = 'hidden'; if (shown.pet) shown.pet.pivot.visible = false; if (shown.person) shown.person.root.visible = false; if (shown.measures) shown.measures.visible = false; for (const L of shown.labels) L.e.style.visibility = 'hidden';
    lineup.root.visible = true; for (const L of lineup.labels) L.e.style.visibility = ''; if (rebuild || lineup.who !== view.who) buildLineup(); else frameLineup(); }
  applyView(); status(); refreshOpen();
}
function status() {
  if (view.mode === 'one') { const A = shown.pet, P = PET[view.id]; say(A ? P.name + ': ' + cm(A.withers) + ' at the shoulder, ' + cm(A.len) + ' nose to tail tip · ' + clipName(view.clip)[0] : 'Bringing in the ' + P.name.toLowerCase() + '…'); }
  else say('Line-up: ' + (view.who === 'all' ? 'all 24' : view.who === 'cat' ? 'the cats' : 'the dogs') + ' at their real sizes, ' + lineup.items.filter((i) => i.A).length + ' of ' + lineup.items.length + ' here');
}
addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

// ---- walking round ----
// (u metres along a circle of radius r, or a figure of eight of two such circles meeting where it starts: where it is and
// the way it faces)
function routeAt(kind, u, r) {
  const C = 2 * Math.PI * r;
  if (kind === 'circle') { const a = u / r; return { x: -r + r * Math.cos(a), z: r * Math.sin(a), h: Math.atan2(-Math.sin(a), Math.cos(a)) }; }
  const w = ((u % (2 * C)) + 2 * C) % (2 * C);
  if (w < C) { const a = w / r; return { x: -r + r * Math.cos(a), z: r * Math.sin(a), h: Math.atan2(-Math.sin(a), Math.cos(a)) }; }
  const b = (w - C) / r; return { x: r - r * Math.cos(b), z: r * Math.sin(b), h: Math.atan2(Math.sin(b), Math.cos(b)) };
}
// (straight and back: two straights of L m joined by half circles of radius r; u metres round it)
function ovalAt(u, r, L) {
  const C = 2 * L + 2 * Math.PI * r, w = ((u % C) + C) % C;
  if (w < L) return { x: -L / 2 + w, z: 0, h: Math.PI / 2 };
  if (w < L + Math.PI * r) { const a = (w - L) / r; return { x: L / 2 + r * Math.sin(a), z: -r + r * Math.cos(a), h: Math.PI / 2 + a }; }
  if (w < 2 * L + Math.PI * r) return { x: L / 2 - (w - L - Math.PI * r), z: -2 * r, h: -Math.PI / 2 };
  const a = (w - 2 * L - Math.PI * r) / r; return { x: -L / 2 - r * Math.sin(a), z: -r - r * Math.cos(a), h: -Math.PI / 2 + a };
}
// (the clips that go somewhere, which Walk round can take round: the walk, the trot, the bound, the old short steps)
const GOES = { Walk: 1, Run: 1, Bound: 1, WalkShort: 1, TrotShort: 1 };
const walking = { u: 0, h: 0, turn: 0, bend: 0 };
function setRoute(k) {
  view.route = k; walking.u = 0; walking.turn = 0; walking.bend = 0;
  const A = shown.pet; if (!A) return;
  if (k !== 'none') { if (!(view.clip in GOES)) pickClip('Walk'); }
  else { A.pivot.position.set(0, 0, 0); A.pivot.rotation.y = Math.PI / 2; plant(A, 0, 0, false); if (shown.beside) placeBeside(); }
}
// (each frame: along its way at the clip's own pace over the ground (times the speed asked for), turned to face along it;
// the present gait beside it at its own pace, on a way alongside)
function walkRound(A, dt, clip = view.clip, W = walking, off = 0) {
  const m = clipOf(A.id, clip), v = m && m[1] ? m[1] * A.s : 0.3, r = Math.max(0.35, A.body * 0.8);
  W.u += v * dt; const p = view.route === 'oval' ? ovalAt(W.u, Math.max(0.6, A.body * 1.2) + off, 5) : routeAt(view.route, W.u, r); p.z += off;
  const dh = Math.atan2(Math.sin(p.h - A.pivot.rotation.y), Math.cos(p.h - A.pivot.rotation.y));
  W.turn += (dh / Math.max(dt, 1e-4) - W.turn) * Math.min(1, dt * 8);
  A.pivot.position.set(p.x, 0, p.z); A.pivot.rotation.y = p.h;
  if (!view.held) return;
  W.bend += (Math.max(-BEND.most, Math.min(BEND.most, W.turn * BEND.k)) - W.bend) * Math.min(1, dt * 6);
  bend(A, W.bend); plant(A, 0, dt, true, A.pivot.rotation.y, W.turn);
}

// (standing in a clip with all four paws down, they are held down as in the game, Paws held on: src/pets/legs.js STANDS)
function standHeld(A, k) {
  if (view.route !== 'none' || k <= 0) return;
  plant(A, 0, k, view.held && STANDS.has(A.cur ? A.cur.getClip().name : ''), A.pivot.rotation.y, 0, true);
}

// ---- the frame ----
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, clock.getDelta()), k = view.paused ? 0 : dt * view.speed;
  if (shown.pet && view.mode === 'one') { pawsStep(shown.pet, k); petStep(shown.pet, k); moveClips(shown.pet, k); standHeld(shown.pet, k); reachFor(k); if (view.route !== 'none' && k > 0) walkRound(shown.pet, k); besideStep(k); }
  if (view.mode === 'lineup') for (const it of lineup.items) if (it.A) moveClips(it.A, k);
  C.update(dt); placeCamera(); applyShift(dt); renderer.render(scene, camera); placeLabels();
  const t = performance.now(); if (t - lastShift > 200) { lastShift = t; measureShift(); }
}
let lastShift = 0;
const besideW = { u: 0, h: 0, turn: 0, bend: 0 };
function besideStep(k) {
  const B = shown.beside; if (!B) return; moveClips(B, k);
  if (view.route !== 'none' && k > 0) { const A = shown.pet; walkRound(B, k, TRIALS[view.clip], besideW, A.wide + 0.35); }
}
// (for the rigs: the page's state, the clock stepped by hand, the camera put somewhere)
// (for the rigs, PETS 5: another crew member in place of the one shown: a crew kit recipe ({ suit, head, hair }))
async function setPerson(recipe) {
  const old = shown.person; const c = await makeCrew(lib, recipe); c.root.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
  c.play(c.person.actions[CREW_CLIPS.stand] ? CREW_CLIPS.stand : 'Idle', { fade: 0 }); c.update(0);
  c.root.updateMatrixWorld(true); const bx = new THREE.Box3().setFromObject(c.root); c.tall = bx.max.y - bx.min.y;
  if (petReach.on) petReach.stop(true);
  if (old) { old.root.removeFromParent(); }
  shown.person = c; scene.add(c.root); placePerson(); return true;
}
window.PL = { view, shown, lineup, paws, setMode, setPerson, showOne, pickClip, frameLineup, frameOne, setRoute, placeBeside, look: (from, at) => C.lookFrom(from, at), petIt, petTry, reach: petReach, reachView, step(dt) { if (shown.pet) { pawsStep(shown.pet, dt); petStep(shown.pet, dt); moveClips(shown.pet, dt); standHeld(shown.pet, dt); reachFor(dt); if (view.route !== 'none') walkRound(shown.pet, dt); besideStep(dt); } for (const it of lineup.items) if (it.A) moveClips(it.A, dt); },
  loaded: () => (view.mode === 'one' ? !!shown.pet : lineup.items.length > 0 && lineup.items.every((i) => i.A) && lineup.people.length > 0) };
hoverTips();
setMode(view.mode);
if (Q.get('pet_it') === '1') { const go = () => (shown.pet ? petIt() : setTimeout(go, 200)); go(); }
requestAnimationFrame(frame);
window.PL.ready = true;
