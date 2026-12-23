// THE DINO LAB: the dinosaur island in 3D, the Real-time Ecosystem Lab's simulation running in its own background worker
// (labs/ecosystem-rt/, unchanged: this page only listens to it and asks it the same things its own page does), and the
// game's maker's rigged dinosaurs walking about on the island where the simulation says each animal is, each playing the
// clip that fits what it is doing (driver.js), never in step with its neighbours.
// The game's maker, choosing it (2026-12-11): "A is fine, although it makes me a bit sad that we don't have the nice
// plants ... I'd hope I can get views more similar to B and D just by zooming out. And I think we should develop the tools
// like what it looks like B is showing. Although can we use the normal lab menu system that I prefer. It would be nice to
// have ways to highlight certain dinosaurs and have info boxes that can close and move around like the other menu
// elements. Also a way to pause and have time controls. Graphs and other world statistics."
//   the camera: orbit.js (the labs' camera, copied unchanged): orbit by default, fly beside it; click or tap an animal to
//     follow it; zoom out to the whole island
//   the windows: the labs' movable windows (windows.js, as the Real-time lab has them): Clock, Animal, Highlight,
//     Numbers, View, Run
//   the drawing by distance (lod.js): full rigs near, rigs posed every few frames further, flat pictures, then dots
//   the ground (land.js, terrain.js) in the Erosion Lab's colours; Mathwood's sky and daylight (cloudSky.js, daylight.js,
//   copied unchanged); the Flora Library's plants (plants.js)
import * as THREE from 'three';
import { makeMenus } from '../ecosystem-rt/windows.js?v=33';
import { el, chip, row, group, control, hoverTips } from '../ecosystem-rt/ui.js?v=33';
import { makeChart, PLANT_INK, styleFor } from '../ecosystem-rt/charts.js?v=33';
import { settingsWith, CONTROLS, getPath, setPath } from '../ecosystem-rt/settings.js?v=33';
import { STRIDE, DOING, formLen, formAdult, formCounts, formLine } from '../ecosystem-rt/animals.js?v=33';
import { formName } from '../ecosystem-rt/real.js?v=33';
import { TPD, DPY, TPY, TICK, setClock, timeOfDay } from '../ecosystem-rt/world.js?v=33';
import { SPECIES, genesOf } from '../ecosystem-rt/species.js?v=33';
import { bodyOf, tableWith } from '../ecosystem-rt/costs.js?v=33';
import { G } from '../ecosystem-rt/traits.js?v=33';
import { LINK } from '../ecosystem-rt/herds.js?v=33';
import { nameOf } from '../ecosystem-rt/story.js?v=33';
import { loadLand } from '../ecosystem-rt/island.js?v=33';
import { installAir, setAir, airOn, noLift, HAZE, SHADE } from './air.js?v=1';
import { makeCamera } from './orbit.js?v=1';
import { makeCloudSky } from './cloudSky.js?v=1';
import { sunDirection, elevationOf, moonDirection, daylightAt, newDaylight } from './daylight.js?v=1';
import { chooseTier, saveTier, TIERS } from './quality.js?v=1';
import { makeGround, groundAt, seabedAt } from './terrain.js?v=10';
import { makePlants } from './plants.js?v=45';
import { loadModels, Body, makeFlats, makeDots, makeMarks, standInGeometry } from './bodies.js?v=16';
import { makeCrowd, STILL } from './driver.js?v=6';
import { turnStep, mostTurn, wrap } from './turn.js?v=7';
import { makeLieLow } from './lielow.js?v=1';
import { pickTiers, BUDGET, FULL, MID, FLAT, DOT, OFF, dotRadius } from './lod.js?v=1';
import { MODELS, modelFor, KIND_COLOUR, allModelNames, drawScale, FLYERS, SWIMMERS } from './models.js?v=3';
import { makeSeaLook } from './sea.js?v=3';
import { showCard, groupWord } from './card.js?v=23';
import { makeDinoSound, LIMITS as SOUND_LIMITS, SEA_BREATH } from './sound.js?v=4';
import { measureTop, topNow, topPlace, makeBreaches } from './breath.js?v=2';
import { makeDrawClock, makeTracks } from '../ecosystem-rt/drawclock.js?v=33';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const loading = document.getElementById('loading'), say = (t) => { if (loading) loading.textContent = t; };
const canvas = document.getElementById('c');

// ---- the renderer: WebGL2, else WebGL1 (three r0.158 still draws skinned models on WebGL1), else a plain message ----
// (the plain message, and the page goes no further: a promise that never ends, so nothing after it runs and nothing errs)
function cannot(why) { const d = document.getElementById('cannot'); d.hidden = false; d.querySelector('p').textContent = why; if (loading) loading.remove(); return new Promise(() => {}); }
let renderer;
{
  const tier0 = Q.get('q') === 'potato';
  const noGL = 'This browser gives no WebGL (it may be turned off, or the graphics driver blocked), so the 3D island cannot be drawn here. The Real-time Ecosystem Lab (All labs) shows the same run as a map and needs no WebGL.';
  try {
    // (the page asks for the context itself: WebGL2, else WebGL1, so a browser without WebGL2 starts quietly on WebGL1,
    // and one with neither gets the plain message; ?webgl1=1 skips WebGL2, to see the page as such a computer does)
    const attrs = { alpha: false, depth: true, stencil: true, antialias: !tier0, premultipliedAlpha: true, preserveDrawingBuffer: navigator.webdriver === true, powerPreference: 'high-performance' };
    const context = (Q.get('webgl1') === '1' ? null : canvas.getContext('webgl2', attrs)) || canvas.getContext('webgl', attrs) || canvas.getContext('experimental-webgl', attrs);
    if (!context) await cannot(noGL);
    renderer = new THREE.WebGLRenderer({ canvas, context, antialias: !tier0, powerPreference: 'high-performance', preserveDrawingBuffer: navigator.webdriver === true });
  } catch (e) { await cannot(noGL + ' (' + (e.message || e) + ')'); }
}
const choice = chooseTier(renderer); let tier = choice.tier;
renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping;
const dpr = () => Math.min(devicePixelRatio || 1, tier === 'gaming' ? 2 : tier === 'normal' ? 1.5 : 1);
renderer.setPixelRatio(dpr()); renderer.setSize(innerWidth, innerHeight, false);
renderer.shadowMap.enabled = tier !== 'potato'; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
installAir(THREE);          // (DINO VIEW 3: one haze and one shade for everything drawn: before any material is made)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.3, 40000);
scene.fog = new THREE.Fog(0xa9c8e4, 1500, 9000);
const hemi = new THREE.HemisphereLight(0xcfe3ff, 0x6b5a44, 0.9); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff1dc, 2.4); scene.add(sun, sun.target);
sun.castShadow = renderer.shadowMap.enabled; sun.shadow.mapSize.set(tier === 'gaming' ? 2048 : 1024, tier === 'gaming' ? 2048 : 1024); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
const sky = makeCloudSky({ radius: 30000 }); scene.add(sky.mesh); airOn(sky.uniforms); sky.uniforms.cloudHeight.value = 2200; sky.uniforms.cloudScale.value = 1400;

// ---- the island ----
say('Reading the island…');
const L = await loadLand('dino-island-seed7');
const ground = groundAt(L);
const land = makeGround(L, scene, { tier, shadows: renderer.shadowMap.enabled, renderer, textured: Q.get('ground') !== '0', sky: sky.uniforms });
for (const m of [land.sea, land.abyss, land.fresh]) noLift(m.material);

// ---- the run: the Real-time lab's engine in its own worker (?worker=0: on this page, for films a frame at a time) ----
const over = { world: {} };
if (Q.get('seed')) over.seed = +Q.get('seed');
if (Q.get('scale')) over.world.scale = Math.max(0.001, Math.min(1, +Q.get('scale')));
for (const [k, v] of Q) if (k.startsWith('cost.') && isFinite(+v)) { over.costs = over.costs || {}; over.costs[k.slice(5)] = +v; }
for (const [k, v] of Q) if (k.startsWith('kind.') && SPECIES.some((sp) => sp.id === k.slice(5))) { over.species = over.species || {}; over.species[k.slice(5)] = { on: v !== '0' }; }
let S = settingsWith(over);
let post, engineHere = null;
if (Q.get('worker') === '0') {
  const { makeEngine } = await import('../ecosystem-rt/engine.js?v=33');
  const E = makeEngine((m) => onMsg(m), { budget: 8 }); post = (m) => E.handle(m); engineHere = E;
} else {
  const w = new Worker(new URL('../ecosystem-rt/worker.js?v=33', import.meta.url), { type: 'module' });
  w.onmessage = (e) => onMsg(e.data); w.onerror = (e) => window.__oops('The simulation stopped: ' + (e.message || 'could not start'));
  post = (m) => w.postMessage(m);
}
const st = { tick: 0, speed: Q.get('speed') ? +Q.get('speed') : 1, paused: false, n: 0, buf: null, at: 0, tps: 2, dead: null, groups: [], big: [] };
let H = null, T = tableWith(), card = null, watchId = 0, following = false, filmT = null;
const adultLen = {}, adultKg = {};
function onMsg(m) {
  if (m.type === 'world') {
    if (m.clock) setClock(m.clock.daySecs / 60, m.clock.dpy);
    S = m.settings; T = m.table; card = null;
    // (round eleven: each kind's grown length the engine's own, from the real sizes: animals.js kindLen)
    // (round sixteen: each species' own, with "Each species lives by its own weight and speed": animals.js formLen, its species' real length)
    for (const sp of SPECIES) adultLen[sp.id] = (sp.forms || [0]).map((_, f) => formLen(sp, f, formAdult(sp, f, T), T));
    for (const sp of SPECIES) adultKg[sp.id] = (sp.forms || [0]).map((_, f) => formAdult(sp, f, T));   // (DINO SOUND 4: for how fast each can turn)
    // (DINO SOUND 2: each species' grown weight, so the sound pitches a call by its caller's weight against its group's middle)
    sound.setSizes(Object.fromEntries(SPECIES.map((sp) => [sp.id, (sp.forms || [0]).map((_, f) => formAdult(sp, f, T))])));
    sound.setReach(T.callReach);   // (DINO SOUND 3: a hurt cry carries as far as the animal's call)
    H = { n: 0, every: TPD / 2, perYear: TPY, plants: [[], [], []], pop: [], lines: [], traits: [], years: 0 };
    refreshAll();
  } else if (m.type === 'hist') {
    if (!H || m.from !== H.n) return;
    H.every = m.every; H.perYear = m.perYear; H.n = m.n;
    for (let l = 0; l < 3; l++) for (const v of m.plants[l]) H.plants[l].push(v);
    for (const p of m.pop) { const mine = H.pop[p.id] || (H.pop[p.id] = { from: p.from, data: [] }); for (const v of p.add) mine.data.push(v); }
    H.lines = m.lines; H.years = m.years;
    if (menus.isOpen('numbers')) showNumbers();
  } else if (m.type === 'groups') { st.big = m.big; st.groups = m.groups; if (menus.isOpen('highlight')) showHighlight(); if (!placed) firstLook();
  } else if (m.type === 'bench') { if (benchDone) benchDone(m);
  } else if (m.type === 'frame') {
    const was = st.paused !== m.paused || st.speed !== m.speed, tick0 = st.tick;
    // (DINO SOUND 1: the calls made since the last frame, for the lab's sound: sound.js decides which are heard)
    if (m.calls && m.calls.length) sound.heard(m.calls, { speed: filmT != null ? 1 : m.speed, jumped: (m.tick - tick0) * TICK, now: soundNow(), place: spotOf });
    // (DINO SOUND 3: an animal struck that lived cries; a sea animal come up for air breathes, heard from the water's surface)
    if (m.hurts && m.hurts.length) sound.moments(m.hurts, 'hurt', { speed: filmT != null ? 1 : m.speed, jumped: (m.tick - tick0) * TICK, now: soundNow(), place: spotOf });
    // (DINO SOUND 4: the run's own `breaths` are no longer heard: the breath is made from the picture, on the frame the drawn body
    // breaks the surface (breath.js, in frame below); the run's moment came up to a second after what was drawn, once a coming up)
    st.tick = m.tick; st.speed = m.speed; st.paused = m.paused; st.n = m.n; st.buf = m.buf; st.dead = m.dead; st.seaDead = m.seaDead || null; st.beach = m.beach || null; st.tps = m.tps; st.at = performance.now();
    // (DINO SOUND 2: the drawing clock hears of each frame, and the animals' stretches are kept a few frames back)
    const tNow = simNow(), cr = clock.frame(m, st.at); tracks.take(m.buf, m.n, m.tick, tNow); if (cr === 'start' || cr === 'jump') tracks.forget();
    if (was) syncClock();
    if (fillTo && st.n) { const need = fillTo - st.n; fillTo = 0; if (need > 0) fill(need); }
    if (m.card) { card = m.card; if (menus.isOpen('animal')) showCard(cardEl, card, cardUi()); }
  }
}
// (the run's time the animals are drawn at: the drawing clock (ecosystem-rt/drawclock.js, DINO SOUND 2), a little behind the
// newest tick so every animal glides along the stretch it is walking; in a film, the film's own time less FILM_LAG ticks, the run
// stepped up to the film's time)
const clock = makeDrawClock(), tracks = makeTracks({ stride: STRIDE, tick: TICK }), FILM_LAG = 1;
const simNow = () => (filmT != null ? filmT - FILM_LAG : clock.now(performance.now()));
// (where the animal at `o` is drawn at time t; tracks.v its speed then and tracks.h its heading, read right after)
const at = (b, o, t) => { const p = tracks.at(b, o, t); return [p[0] - L.world / 2, p[1] - L.world / 2]; };
// (?fill=200: once the run has begun, animals added by hand (the Real-time lab's own Add) up to that many, in the shares
// each kind starts with: for checking the page with 150 to 200 animals, more than the island's plants keep for long)
let fillTo = Q.get('fill') ? +Q.get('fill') : 0;
function fill(need) {
  const on = SPECIES.map((sp, k) => [k, sp]).filter(([, sp]) => (S.species[sp.id] || sp).on), tot = on.reduce((t, [, sp]) => t + sp.start, 0);
  for (const [k, sp] of on) { const n = Math.round(need * sp.start / tot); if (n > 0) post({ type: 'add', k, n }); }
}
function newRun() { post({ type: 'start', settings: S }); post({ type: 'speed', v: st.speed }); post({ type: 'pause', on: st.paused }); watchId = 0; following = false; card = null; syncClock(); }

// ---- the sound (sound.js): every land animal's call and warning, from where it is called, louder the nearer the camera ----
const sound = makeDinoSound({ kinds: SPECIES.map((sp) => sp.id) });
// (a film's sound is on the film's drawn time, so a call is heard as it is seen)
const soundNow = () => (filmT != null ? (filmT - FILM_LAG) * TICK : performance.now() / 1000);
const spotOf = (x, y) => { const X = x - L.world / 2, Z = y - L.world / 2; return { x: X, y: ground(X, Z) + 2, z: Z }; };
const seaSpotOf = (x, y) => ({ x: x - L.world / 2, y: L.sea + 0.5, z: y - L.world / 2 });
const earRight = new THREE.Vector3();

// ---- the strip along the top: pause, the speeds, the whole island ----
const SPEEDS = [[1, '1×', 'Real time: a walk, a chase, a bite and a drink take their real seconds; a day lasts its full length (30 minutes).'], [10, '10×', 'Ten times real: a day in 3 minutes.'], [60, '60×', 'Sixty times real: a day in 30 seconds.'],
  [600, '600×', 'Six hundred times real: a day in 3 seconds, a year of 4 days in 12 seconds. The animals jump about at this speed.'], [0, 'Fastest', 'As fast as this machine can run it.']];
const clockEl = document.getElementById('clock'), chipsAll = [];
function speedChips() {
  const pause = chip('Pause', 'Stop the clock, or start it again (the P key does the same).', () => setPaused(!st.paused));
  const list = SPEEDS.map(([v, label, tip]) => { const c = chip(label, tip, () => { st.speed = v; post({ type: 'speed', v }); if (st.paused) setPaused(false); syncClock(); }); return [v, c]; });
  chipsAll.push({ pause, list }); return [pause, ...list.map((p) => p[1])];
}
function setPaused(p) { st.paused = p; post({ type: 'pause', on: p }); syncClock(); }
function syncClock() { for (const { pause, list } of chipsAll) { pause.textContent = st.paused ? 'Play' : 'Pause'; pause.classList.toggle('on', st.paused); for (const [v, c] of list) c.classList.toggle('on', v === st.speed && !st.paused); } }
clockEl.append(...speedChips(), chip('Whole island', 'Back out to the whole island (and stop following an animal).', () => { following = false; wholeIsland(); }));
addEventListener('keydown', (e) => { if (e.code === 'KeyP' && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) setPaused(!st.paused); });

// ---- the windows ----
const MENU = [
  { id: 'clock', label: 'Clock', title: 'Pause and the speeds; the time of day, the day and the year' },
  { id: 'animal', label: 'Animal', title: 'The card of the animal you are following: what it is doing and why, its needs, its injuries, its family, its herd, its story, its genes' },
  { id: 'highlight', label: 'Highlight', title: 'Mark animals so they stand out: by kind, or a herd or pack; with rings on the ground or a glow' },
  { id: 'numbers', label: 'Numbers', title: 'How many of each kind over time, the plants, what they died of, and the island now', w: 460 },
  { id: 'view', label: 'View', title: 'Quality, plants, grass, shadows, the markers far off, and the counts of what is drawn' },
  { id: 'run', label: 'Run', title: 'The seed, a new run, how rich the plants are (how many animals the island feeds), and a hunt to watch' },
  { id: 'sound', label: 'Sound', title: 'The sound on or off, and how loud: the animals\' calls and warnings, heard from where they are called' },
];
try { if (!sessionStorage.getItem('dinolab.windows.v1') && !phone && innerWidth >= 720) sessionStorage.setItem('dinolab.windows.v1', JSON.stringify({ open: ['clock'] })); } catch (_) { /* not kept */ }
const menus = makeMenus({ items: MENU, title: 'Dino Lab', store: 'dinolab.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });
const builders = {}, refreshers = {};
function refresh(id) { const body = menus.body(id); if (!body.dataset.built) { body.dataset.built = '1'; builders[id](body); } if (refreshers[id]) refreshers[id](); }
function refreshAll() { for (const id in refreshers) if (menus.isOpen(id)) refreshers[id](); }

// THE CLOCK
// (DINO VIEW 3: the two dials of the air and the shade, air.js; 100 % is what was measured from photographs of jungle islands)
const PCT = (v) => Math.round(v * 100) + ' %';
const AIR_DIALS = [
  ['haze', 'Haze', 0, 3, 0.05, 'How much blue haze lies over land and sea far off. It grows with distance, blue first and pale after, in the sky\'s own colour, so far peaks fade as they do in photographs of jungle islands. 0: none, every peak as sharp as the near ones. 100 %: as measured from the photographs.', PCT],
  ['shade', 'How deep the shade is', 0, 2, 0.05, 'How dark the darkest places are: under the trees, inside the crowns, on the shaded side of the rock. 0: soft shade you can see right into. 100 %: a deep green, as measured from the photographs. 200 %: nearly black. Sunlit leaves, sand and sky stay as they are.', PCT],
  // (DINO VIEW 4: the rock, one for this lab and the Erosion Lab, labs/erosion/rocklook.js)
  ['tone', 'Rock: dark to pale', 0, 1, 0.01, 'How pale the island\'s bare rock is. 0 %: dark rock, as the Erosion Lab had it. 100 %: pale limestone, as measured from the photographs. Half way: in between.', PCT],
  ['vary', 'Rock variance', 0, 1, 0.01, 'How much the rock changes over the land, in broad stretches hundreds of metres across that run into one another. 0 %: one even rock everywhere. 100 %: with the dial above half way, from the dark rock to the pale.', PCT],
];
let sunFollows = Q.get('noon') !== '1';
builders.clock = (body) => {
  const sp = group('Speed', true, 'How fast the run\'s clock goes against the wall clock. Every value is the same at any speed: a run at 600× is the same run as at 1×, only sooner.');
  sp.append(row(...speedChips())); syncClock();
  const dials = [], now = el('div', 'cw-sum'), sunB = chip('', '', () => { sunFollows = !sunFollows; sync(); });
  const light = group('The light', true, 'The sun and the sky.'); light.append(row(sunB), ...AIR_DIALS.map((d) => { const [r, s] = control(d, { get: (k) => (k === 'haze' ? HAZE.amount : k === 'shade' ? SHADE.depth : land.rock[k]), set: (k, v) => { if (k === 'haze') HAZE.amount = v; else if (k === 'shade') SHADE.depth = v; else land.setRock(k, v); }, changed: () => {} }); dials.push(s); return r; }));
  body.append(sp, now, light);
  const sync = () => { sunB.textContent = sunFollows ? 'The sun follows the run\'s day' : 'Always mid-morning'; sunB.classList.toggle('on', sunFollows); sunB.title = 'On: the sun rises, crosses the sky and sets with the run\'s own day (30 minutes), and nights are dark blue. Off: always mid-morning light, whatever the run\'s hour.'; };
  refreshers.clock = () => { sync(); dials.forEach((s) => s()); const t = simNow(), y = Math.floor(t / TPY) + 1, d = Math.floor(t / TPD) % DPY + 1, h = (6 + timeOfDay(t) * 24) % 24; now.textContent = 'Year ' + y + ', day ' + d + ' of ' + DPY + ', ' + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0') + (st.paused ? ' (paused)' : st.speed ? ' at ' + st.speed + '×' : ' as fast as it will go') + '. A day lasts ' + Math.round(TPD * TICK / 60) + ' minutes at 1×; a year is ' + DPY + ' days.'; };
};

// THE ANIMAL CARD
let cardEl = null;
const cardUi = () => ({ following, follow: () => { following = !following; if (following) startFollow(); showCard(cardEl, card, cardUi()); }, letGo: () => watch(0), zoom: () => { following = true; startFollow(14); showCard(cardEl, card, cardUi()); }, watch: (id) => watch(id, true) });
builders.animal = (body) => { cardEl = el('div', 'card'); body.append(cardEl); refreshers.animal = () => showCard(cardEl, card, cardUi()); };
function watch(id, follow = true) {
  watchId = id; post({ type: 'watch', id }); card = null; following = !!id && follow;
  if (id) { menus.open('animal', true); if (following) startFollow(); } else if (cardEl) showCard(cardEl, null, cardUi());
}

// THE HIGHLIGHT WINDOW
const HL = { kinds: new Set(), group: 0, style: 'rings', members: new Set() };
let hlEl = null;
builders.highlight = (body) => {
  const style = group('How', true, 'How a marked animal stands out: a ring on the ground round it, a glow about it, or both. Far off, marked animals\' dots are drawn bigger and the rest dimmed.');
  const styles = [['rings', 'Rings'], ['glow', 'Glow'], ['both', 'Both']].map(([v, t]) => { const c = chip(t, 'Mark with ' + t.toLowerCase() + '.', () => { HL.style = v; sync(); }); return [v, c]; });
  style.append(row(...styles.map((p) => p[1])));
  const kinds = group('By kind', true, 'Mark every animal of a kind (press again to unmark). Each kind has its own colour.'), kindRow = el('div', 'cw-row'); kinds.append(kindRow);
  const groups = group('A herd or pack', true, 'The herds and packs as the simulation sees them (three or more of a kind within reach of one another), named after their longest-lived member. Mark one to see who is in it; Go takes the camera there.');
  hlEl = el('div'); groups.append(hlEl);
  const clear = chip('Clear', 'Unmark everything.', () => { HL.kinds.clear(); HL.group = 0; sync(); showHighlight(); });
  const mine = chip('Its herd', 'Mark the herd or pack of the animal you are following.', () => { const c = card && card.group; HL.group = c ? c.lead : watchId; sync(); showHighlight(); });
  body.append(style, kinds, groups, row(mine, clear));
  const sync = () => { styles.forEach(([v, c]) => c.classList.toggle('on', HL.style === v)); kindRow.replaceChildren(...SPECIES.filter((sp) => sp.on || counts[sp.id]).map((sp) => { const c = chip((counts[sp.id] || 0) + ' ' + sp.name, 'Mark every ' + sp.name.toLowerCase() + ' (' + sp.like + ').', () => { if (HL.kinds.has(sp.id)) HL.kinds.delete(sp.id); else HL.kinds.add(sp.id); sync(); }); c.classList.toggle('on', HL.kinds.has(sp.id)); c.style.borderColor = KIND_COLOUR[sp.id]; c.style.boxShadow = 'inset 4px 0 0 ' + KIND_COLOUR[sp.id]; return c; })); };
  refreshers.highlight = () => { sync(); showHighlight(); };
};
function showHighlight() {
  if (!hlEl) return; hlEl.replaceChildren();
  const list = (st.groups || []).slice().sort((a, b) => b.n - a.n).slice(0, 14);
  if (!list.length) { hlEl.append(el('div', 'cw-note', 'No herds or packs yet (looked at about once a second).')); return; }
  for (const g of list) {
    const sp = SPECIES[g.k], on = HL.group === g.lead;
    const mark = chip(nameOf(g.lead) + '\'s ' + groupWord(g.k) + ': ' + g.n + ' ' + (g.form ? formName(g.form) : sp.name.toLowerCase() + 's') + (g.young ? ', ' + g.young + ' young' : ''), 'Mark this ' + groupWord(g.k) + ' (press again to unmark).', () => { HL.group = on ? 0 : g.lead; showHighlight(); });
    mark.classList.toggle('on', on); mark.classList.add('long'); mark.style.boxShadow = 'inset 4px 0 0 ' + KIND_COLOUR[sp.id];
    const go = chip('Go', 'Take the camera to this ' + groupWord(g.k) + ' and follow its leader.', () => { HL.group = g.lead; watch(g.lead, true); showHighlight(); });
    hlEl.append(row(mark, go));
  }
}

// THE NUMBERS WINDOW: the Real-time lab's chart of how many of each, the plants, what they died of, and the island now
let popChart = null, plantChart = null, deathsEl = null, nowEl = null;
const CAUSE_WORDS = ['old age', 'hunger', 'thirst', 'a hunter', 'a fight', 'sickness', 'infected wounds', 'bleeding', 'removed by hand'];
builders.numbers = (body) => {
  const now = group('The island now', true, 'Counted from what the simulation sent last: each kind, grown and young, and what they are all doing.'); nowEl = el('div', 'cw-sum'); now.append(nowEl);
  const top = el('div', 'cw-sec'); popChart = makeChart(top, { title: 'How many of each', height: phone ? 150 : 190, alwaysLegend: true });
  const sec = el('div', 'cw-sec'); plantChart = makeChart(sec, { title: 'Plants left (out of 100)', height: phone ? 110 : 140, fixedMax: 100, yFmt: (v) => String(Math.round(v)) });
  const why = group('What they died of', false, 'Every death in this run so far, by cause, for each kind.'); deathsEl = el('div', 'cw-sum'); why.append(deathsEl); why.addEventListener('toggle', showNumbers);
  body.append(now, top, sec, why); refreshers.numbers = showNumbers;
};
function showNumbers() {
  if (!menus.isOpen('numbers') || !popChart) return;
  if (nowEl) {
    const lines = [], doing = new Map();
    for (const sp of SPECIES) { const c = counts[sp.id]; if (!c) continue; lines.push(sp.name + ': ' + c + (young[sp.id] ? ' (' + young[sp.id] + ' young)' : '')); }
    for (const [s, n] of nowDoing) doing.set(s, n);
    const top = [...doing].sort((a, b) => b[1] - a[1]).map(([s, n]) => n + ' ' + DOING[s]);
    // (round fourteen: the species inside each kind that has several)
    const fc = formCounts(st.buf, st.n), inside = el('div', 'cw-note'); inside.title = 'Five kinds are each a mix of real species. With "Species keep to their own" on (the Real-time Ecosystem Lab\'s Costs), each species has its own herds, packs and grounds and mates only with its own; a species with none left is gone for good. With "A room for each species" on, each species has room for young up to its kind\'s usual number, so a kind of two species can grow to about twice its number. On the island the duck-bill and the mid hunter start with enough animals for two of their four species; which two turns from run to run, so over many runs all four start ("All four species start", a trial, starts a pair of each).';
    inside.textContent = 'Species inside the kinds: ' + Object.keys(fc).map((k) => formLine(+k, fc[k], formName)).join(' · ') + '.';
    nowEl.replaceChildren(el('div', '', st.n + ' animals. ' + lines.join(' · ') + '.'), inside, el('div', 'cw-note', 'Doing now: ' + top.join(', ') + '.'));
  }
  if (!H) return;
  plantChart.set(['Low plants', 'Shrubs', 'High leaves'].map((n, l) => ({ id: 'p' + l, name: n, colour: PLANT_INK[l], data: H.plants[l], from: 0 })), { every: H.every, perYear: H.perYear, n: H.n });
  popChart.set(H.lines.filter((l) => H.pop[l.id]).map((l) => ({ id: 'l' + l.id, name: l.name, colour: KIND_COLOUR[SPECIES[l.k].id] || styleFor(l.id).colour, dash: [], data: H.pop[l.id].data, from: H.pop[l.id].from, ended: l.ended >= 0, tip: SPECIES[l.k].like })), { every: H.every, perYear: H.perYear, n: H.n });
  if (deathsEl && deathsEl.parentNode.open) {
    deathsEl.replaceChildren();
    for (const l of H.lines) { const tot = l.deaths.reduce((s, v) => s + v, 0); if (!tot) continue; const parts = l.deaths.map((v, i) => [v, CAUSE_WORDS[i]]).filter((p) => p[0] > 0).sort((a, b) => b[0] - a[0]).map((p) => p[1] + ' ' + Math.round(p[0] / tot * 100) + '%'); const d = el('div'); d.append(el('b', '', l.name + ' (' + tot + '): '), parts.join(', ')); deathsEl.append(d); }
    if (!deathsEl.children.length) deathsEl.append(el('div', 'cw-note', 'No deaths yet.'));
  }
}

// THE VIEW WINDOW
const VIEW = { plants: Q.get('plants') !== '0', grass: Q.get('grass') !== '0', shadows: renderer.shadowMap.enabled, markers: true, steps: false, under: Q.get('under') !== '0' };
let countsEl = null;
builders.view = (body) => {
  const qg = group('Quality', true, 'How much this page asks of the machine. Picked for it at the start (' + choice.why + '); a choice here is kept for this browser. Potato: for a weak computer or phone (fewer full models, no shadows, the simplest plants, no grass). Normal: a phone or an everyday computer. Gaming: a strong graphics card.');
  const qs = TIERS.map((t) => { const c = chip(t[0].toUpperCase() + t.slice(1), 'Draw at ' + t + ' quality.', () => { setTier(t); saveTier(t); sync(); }); return [t, c]; });
  qg.append(row(...qs.map((p) => p[1])));
  const sh = group('What is drawn', true, 'Each on or off, to see what it costs.');
  const tog = (key, label, tip, on) => { const c = chip(label, tip, () => { VIEW[key] = !VIEW[key]; on(VIEW[key]); sync(); }); return [key, c]; };
  const togs = [
    tog('plants', 'Trees and ferns', 'The Flora Library\'s trees, palms, ferns and bushes, each where the island\'s land file has it (the same trunks the animals walk round). Whole near you, then each its own picture (a picture of that very tree, so its shape and colour stay as they were), out to where it stands a few pixels tall, where it sinks into the ground. Nothing switches on or off in view: a plant rises from the ground as it comes into reach.', (v) => plants && plants.setOn(v)),
    tog('grass', 'Grass', 'The Flora Library\'s grass tufts on the soil near you (only when you are low enough to see them).', (v) => plants && plants.setGrass(v)),
    tog('shadows', 'Shadows', 'The sun\'s shadows from the animals near you, on the ground.', (v) => { sun.castShadow = v && renderer.shadowMap.enabled; }),
    tog('markers', 'Big markers far off', 'On: an animal too far off to see is a coloured dot made big enough to see, so the whole island shows where everyone is (the game\'s maker\'s "views like D"). Off: dots at the animal\'s own size.', () => {}),
    tog('under', 'Under the sea', 'On: the camera can go down under the sea\'s surface, to watch the sea\'s animals swim (zoom in on one, or follow one and come down). Under water the light fades and turns blue-green with depth, and you see only a few dozen metres. Off: the camera stays above the water.', () => {}),
    tog('steps', 'Show the steps in colour', 'Tint each animal by how it is drawn: full model (as it is), model posed every few frames (blue), flat picture (orange). For checking the drawing by distance.', () => {}),
  ];
  sh.append(row(...togs.map((p) => p[1])));
  const cn = group('Counts', true, 'What is drawn now and what it costs. Frame time is the time between frames.'); countsEl = el('div', 'cw-note'); cn.append(countsEl);
  body.append(qg, sh, cn);
  const sync = () => { qs.forEach(([t, c]) => c.classList.toggle('on', t === tier)); togs.forEach(([k, c]) => c.classList.toggle('on', !!VIEW[k])); };
  refreshers.view = sync;
};
function setTier(t) { tier = t; land.setTier(t); if (plants) plants.setTier(t); renderer.setPixelRatio(dpr()); resize(); }

// THE RUN WINDOW
builders.run = (body) => {
  const sec = el('div', 'cw-sec');
  const seedRow = el('div', 'cw-slider'); seedRow.title = 'The seed decides every roll of the dice: the same seed and settings always give the same run.';
  const seedV = el('input'); seedV.type = 'number'; seedV.min = 1; seedV.step = 1; seedV.setAttribute('aria-label', 'Seed');
  seedV.onchange = () => { S.seed = Math.max(1, Math.floor(+seedV.value || 1)); };
  seedRow.append(el('span', 'kl-label', 'Seed'), seedV, chip('New seed', 'Pick another seed at random and start a new run with it.', () => { S.seed = 1 + Math.floor(Math.random() * 99999); seedV.value = S.seed; newRun(); }));
  const sc = CONTROLS.world.items.find((i) => i[0] === 'world.scale');
  const [scRow, scSync] = control([sc[0], 'How rich the plants are', sc[2], sc[3], sc[4], sc[5] + ' More plants feed more animals: at 100% the island holds about three times as many as at the usual 30%.', sc[6], true], { get: (k) => getPath(S, k), set: (k, v) => setPath(S, k, v), changed: () => {} });
  sec.append(seedRow, scRow, row(chip('New run', 'Start again from year 1 with this seed and these settings.', newRun), chip('Watch a hunt', 'Follow a hunter that is chasing or stalking right now (if none is, a hunter).', watchHunt)));
  sec.append(el('div', 'cw-note', 'The simulation is the Real-time Ecosystem Lab\'s, unchanged: its other settings (the species, the costs, the land) are in that lab.'));
  body.append(sec);
  refreshers.run = () => { seedV.value = S.seed; scSync(); };
};
// THE SOUND WINDOW
builders.sound = (body) => {
  const sp = SOUND_LIMITS.speeds.map((v) => v + '×').join(' and ');
  const g = group('Sound', true, 'What the island sounds like: every land animal\'s call (a male calling on his ground or for females, a female calling for a male) and its warning when it notices a hunter, one sound for each group of animals. You hear each from where it is called, louder the nearer the camera is, from the left or the right as it is on the screen, and not at all beyond where its call carries. An animal bitten or struck that lives cries out, with its group\'s hurt cry; a mosasaur, plesiosaur or giant turtle coming up for air is heard breathing, quietly, near the water. A young one, or a small kind of its group, sounds higher; the biggest a little lower.');
  const onB = chip('', '', () => { sound.setOn(!sound.on); sync(); });
  const [volRow, volSync] = control(['volume', 'Volume', 0, 1, 0.05, 'How loud the island\'s sounds are (kept in this browser).', (v) => Math.round(v * 100) + '%'], { get: () => sound.volume, set: (k, v) => sound.setVolume(v), changed: () => {} });
  const note = el('div', 'cw-note');
  g.append(row(onB), volRow, note); body.append(g);
  const sync = () => {
    onB.textContent = sound.on ? 'Sound on' : 'Sound off'; onB.classList.toggle('on', sound.on);
    onB.title = 'On: the island\'s sounds play (a browser plays none until the page has been touched once). Calls play only at ' + sp + ': faster, the animals call several times a second and jump about, so the lab keeps quiet. The nearest and the kinds heard least go first; of one herd calling at once only the nearest ' + SOUND_LIMITS.herdMost + ' are heard, the second answering the first; the same kind never twice in a breath, and never more than ' + SOUND_LIMITS.most + ' sounds at a time. Hurt cries and breaths go by the same rules, counted apart from the calls, and one animal\'s cry is not started again while its last one sounds, nor within ' + SOUND_LIMITS.cryEvery + ' s of it. Kept in this browser.';
    const s = sound.state();
    note.textContent = (s.woken ? '' : 'Touch or click the page once to let it play sound. ') + 'Sounds heard so far: ' + s.played + '. Heard only at ' + sp + '.';
    volSync();
  };
  refreshers.sound = sync;
};
function watchHunt() {
  const b = st.buf; if (!b) return; let best = 0, bs = -1;
  for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) { const s = b[o + 16], sp = SPECIES[b[o + 6]]; if (!sp.meat) continue; const score = s === 8 ? 3 : s === 7 ? 2 : 1; if (score > bs) { bs = score; best = b[o + 17]; } }
  if (best) watch(best, true);
}
hoverTips();

// ---- the camera: orbit by default, fly beside it (orbit.js); click or tap an animal to follow it ----
const cam = { pos: new THREE.Vector3(0, 2600, 3400), yaw: 0, pitch: -0.6 };
const placeCamera = () => { camera.position.copy(cam.pos); camera.rotation.set(cam.pitch, cam.yaw, 0, 'YXZ'); camera.updateMatrixWorld(); };
// (round twelve: the camera may go under the sea's surface (View, "Under the sea"): its floor there is the sea floor)
const seabed = seabedAt(L);
// (ECOSYSTEM RT28: an animal in a lake, a river or the sea is drawn in the water, not on it: its feet on the bed where that is shallow,
// and where it is deep, floating with about 0.7 of its hip height under the surface. The surface is read smoothly between the land's
// squares, and a little way up the bank, so a body does not hop as it steps in or out.)
//   waterOver(x, z): the water's level at a point (from the squares round it that hold water), or -1e9 on dry ground
const FLOAT = 0.7;
function waterOver(x, z) {
  const n = L.n, fx = Math.max(0, Math.min(n - 1.001, (x + L.world / 2) / L.cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + L.world / 2) / L.cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i, W = L.water;
  let s = 0, k = 0, w = W[c]; if (w === w) { const q = (1 - u) * (1 - v); s += q; k += q * w; } w = W[c + 1]; if (w === w) { const q = u * (1 - v); s += q; k += q * w; } w = W[c + n]; if (w === w) { const q = (1 - u) * v; s += q; k += q * w; } w = W[c + n + 1]; if (w === w) { const q = u * v; s += q; k += q * w; }
  return Math.max(L.sea, s > 1e-6 ? k / s : -1e9);
}
const standAt = (x, z, hip) => Math.max(L.heightAt(x, z), waterOver(x, z) - FLOAT * hip);
// (an animal that rests where the water is deeper than its body is thick lying down stays on its feet: lying, it would be right under)
// (ECOSYSTEM RT29: one lying low from a hunter is drawn lying down, as one that rests, with its head up: lielow.js)
const LYING = 0.35, RESTING = 5, STANDING = 0, LOW_MARK = 2048;
const poseOf = (state, marks, deep) => (state !== RESTING && !(marks & LOW_MARK) ? state : deep() ? STANDING : RESTING);
const camGround = (x, z) => (VIEW.under ? seabed(x, z) : ground(x, z));
const C = makeCamera({
  canvas, cam, axes: 'three', fov: () => camera.fov * Math.PI / 180, ground: camGround, clear: 0.6, store: 'dinolab.camera', menus, hint: document.querySelector('.el-hint'),
  near: () => 1.5, far: () => 9000, reach: () => Math.max(60, cam.pos.y - camGround(cam.pos.x, cam.pos.z)), speed: () => Math.max(8, (cam.pos.y - camGround(cam.pos.x, cam.pos.z)) * 0.8),
  fly: { fast: 4, wheel: () => Math.max(0.05, (cam.pos.y - camGround(cam.pos.x, cam.pos.z)) * 0.002), pinch: () => 0.05, slide: () => 0.05, look: 0.004, lookY: -1, level: true, floor: true },
});
let placed = false;
function wholeIsland() { C.lookFrom([0, 2700, 3300], [0, 60, 200]); }
function firstLook() {
  // (the first time the herds are known: close to the biggest herd of plant eaters, so the page opens on animals)
  placed = true; if (Q.get('view') === 'island') return;
  const g = (st.groups || []).filter((x) => !SPECIES[x.k].meat).sort((a, b) => b.n - a.n)[0]; if (!g) { placed = false; return; }
  const x = g.x - L.world / 2, z = g.y - L.world / 2, y = ground(x, z);
  C.lookFrom([x + 38, y + 16, z + 46], [x, y + 1.5, z]);
}
wholeIsland();
// following: the camera rides along with the animal, keeping its own turn and distance (drag still orbits round it)
let followAt = null;
function startFollow(dist = 0) {
  const p = posOf(watchId); if (!p) return;
  if (dist) { const yaw = cam.yaw; C.lookFrom([p[0] + Math.sin(yaw) * dist, p[1] + dist * 0.45, p[2] + Math.cos(yaw) * dist], [p[0], p[1] + 1, p[2]]); }
  else { const d = Math.min(C.dist || 60, 120), v = new THREE.Vector3().subVectors(cam.pos, new THREE.Vector3(p[0], p[1], p[2])); if (v.length() > 400 || v.length() < 1) v.set(30, 18, 40); v.setLength(Math.max(12, Math.min(d, 90))); C.lookFrom([p[0] + v.x, p[1] + v.y, p[2] + v.z], [p[0], p[1] + 1, p[2]]); }
  followAt = p;
}
// (round eleven: where it was last drawn, so a flyer in the air is followed up there; else from the run)
function posOf(id) { const b = st.buf; if (!b || !id) return null; for (const d of drawn) if (d.id === id) return [d.x, d.y, d.z]; const t = simNow(); for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) if (b[o + 17] === id) { const [x, z] = at(b, o, t); return [x, ground(x, z), z]; } return null; }
// a click or a tap (not a drag): the animal under it
let down = null;
canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', (e) => { if (!down) return; const moved = Math.hypot(e.clientX - down[0], e.clientY - down[1]), quick = performance.now() - down[2] < 450; down = null; if (moved < 6 && quick) { const id = pickAnimal(e.clientX, e.clientY); if (id) watch(id, true); } });
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmpV = new THREE.Vector3();
function pickAnimal(cx, cy) {
  const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -((cy - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, camera);
  let best = 0, bd = Infinity; const tol = 14 * 2 * Math.tan(camera.fov * Math.PI / 360) / r.height;
  for (const a of drawn) {
    tmpV.set(a.x, a.y + a.len * 0.18, a.z); const along = tmpV.clone().sub(ray.ray.origin).dot(ray.ray.direction); if (along <= 0) continue;
    const rad = Math.max(a.len * 0.45, along * tol), d = ray.ray.distanceSqToPoint(tmpV);
    if (d < rad * rad && along < bd) { bd = along; best = a.id; }
  }
  return best;
}
addEventListener('resize', resize);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }

// ---- the animals ----
const BASE = new URL('./models/', import.meta.url).href;
let models = null, flats = null, clipInfo = null;
const clipsOf = (m) => (clipInfo && clipInfo[m] ? clipInfo[m].clips : { Idle: [4] }), crowd = makeCrowd({ info: clipsOf }), lieLow = makeLieLow({ info: clipsOf });
const dots = makeDots(), marks = makeMarks(); scene.add(dots.mesh, marks.rings, marks.glows);
const standIns = new THREE.InstancedMesh(standInGeometry(), new THREE.MeshLambertMaterial({ color: 0xffffff }), 400); standIns.count = 0; standIns.frustumCulled = false; standIns.castShadow = true; scene.add(standIns);
const bodies = new Map();   // id -> { body, model, used, yaw }
const tierOf = new Map(), drawn = [], counts = {}, young = {}, nowDoing = new Map();
const corpses = [];
// (round twelve, the sea's animals: how the water looks (sea.js), and each swimmer's drawn place and turn (swimAlong, below))
const seaLook = makeSeaLook({ scene, sky: sky.mesh, land, sea: L.sea, tier });
const swimmers = new Map();
// (DINO SOUND 4: the breath on the picture: each model's Surface clip measured (breath.js), and who is above the water now)
const surfTops = {}, breaches = makeBreaches(), BREATHERS = new Set(SEA_BREATH.kinds);
// (a model's own measures, as the Models Lab measured them: clips.json m)
const meas = (name) => (clipInfo && clipInfo[name] ? clipInfo[name].m : null);
(async () => {
  say('Bringing in the dinosaurs…');
  clipInfo = await (await fetch(BASE + 'clips.json')).json();
  const names = allModelNames();
  let got = 0;
  const M = await loadModels(names, BASE, { lambert: tier !== 'gaming', onEach: () => say('Bringing in the dinosaurs… ' + (++got) + ' of ' + names.length) });
  flats = makeFlats(renderer, M); scene.add(flats.mesh); models = M;
  for (const name of SWIMMERS) { const S = M.get(name); if (S) S.scene.traverse((o) => { if (o.isMesh) seaLook.patch(o.material); }); }
  // (DINO SOUND 4: each breathing swimmer's Surface clip measured once, as it is drawn: how high its body's top is at each moment)
  for (const name of SWIMMERS) { const S = M.get(name); if (S && S.clips.Surface) { const bd = new Body(S, 1); surfTops[name] = measureTop(bd, S.clips.Surface); bd.dispose(); } }
  if (loading) loading.remove();
})().catch((e) => window.__oops('The models could not be loaded: ' + (e.message || e)));
let plants = null;
setTimeout(() => { try { plants = makePlants(L, scene, renderer, { tier }); plants.setOn(VIEW.plants); plants.setGrass(VIEW.grass); } catch (e) { window.__oops('The plants could not be made: ' + (e.message || e)); } }, 50);

// highlight membership: the herd or pack containing an animal (the run log's own rule: a kind within LINK of one another)
let hlAt = 0;
function groupMembers(lead) {
  const b = st.buf, n = st.n, out = new Set(); if (!b || !lead) return out;
  let li = -1; for (let i = 0; i < n; i++) if (b[i * STRIDE + 17] === lead) li = i; if (li < 0) return out;
  const k = b[li * STRIDE + 6], seen = new Uint8Array(n), stack = [li]; seen[li] = 1;
  while (stack.length) { const i = stack.pop(), o = i * STRIDE; out.add(b[o + 17]); for (let j = 0; j < n; j++) { if (seen[j]) continue; const q = j * STRIDE; if (b[q + 6] !== k) continue; if (Math.hypot(b[q] - b[o], b[q + 1] - b[o + 1]) <= LINK) { seen[j] = 1; stack.push(j); } } }
  return out;
}

// ---- the light: the sun by the run's own hour (daylight.js), the sky dome by it ----
const DL = newDaylight(), sunWay = new THREE.Vector3(), SUN = new THREE.Vector3(), MOON = new THREE.Vector3(), lightK = new THREE.Color();
// (the sky's light on the plants: DINO VIEW 3 took it from 0.4, so more of it reaches in under the crowns, where it is the only light)
const PLANT_SKY = 0.46;
const NOON = new THREE.Color(0xfff1dc).multiplyScalar(2.4);
function applyLight(t) {
  const hour = sunFollows ? (6 + timeOfDay(t) * 24) % 24 : 10;
  sunDirection(hour, { lat: 16, season: 0.3, turn: 35 }, SUN); const e = elevationOf(SUN); daylightAt(e, DL); moonDirection(SUN, MOON);
  const bySun = e > -3, L0 = bySun ? SUN : MOON;
  sun.color.copy(bySun ? DL.sun : new THREE.Color(0x9fb2e0)); sun.intensity = bySun ? DL.sunI : DL.moonI; hemi.color.copy(DL.hemiSky); hemi.groundColor.copy(DL.hemiGround); hemi.intensity = DL.hemiI;
  renderer.toneMappingExposure = DL.exposure;
  const su = sky.uniforms; su.skyHorizon.value.copy(DL.horizon); su.skyToward.value.copy(DL.toward); su.skyZenith.value.copy(DL.zenith); su.cloudLit.value.copy(DL.cloud); su.cloudLitAway.value.copy(DL.cloudAway);
  su.sunDirSky.value.copy(SUN); su.glowCol.value.copy(DL.sun).multiplyScalar(DL.glow); su.sunDisc.value.copy(DL.sun).multiplyScalar(e > -1.5 ? 8 * Math.min(1, (e + 1.5) / 2) : 0); su.starAmt.value = DL.stars; su.moonDir.value.copy(MOON); su.moonAmt.value = Math.min(1, DL.moonI / 0.4);
  scene.fog.color.copy(DL.horizon);
  const tgt = C.target; sun.target.position.set(tgt[0], tgt[1], tgt[2]); sun.position.set(tgt[0] + L0.x * 600, tgt[1] + L0.y * 600, tgt[2] + L0.z * 600);
  const d = Math.max(40, Math.min(260, (C.dist || 100) * 1.1)), sc = sun.shadow.camera; if (sc.right !== d) { sc.left = -d; sc.right = d; sc.top = d; sc.bottom = -d; sc.near = 1; sc.far = 1400; sc.updateProjectionMatrix(); }
  // (the far pictures and the plants lit to match)
  lightK.copy(sun.color).multiplyScalar(sun.intensity * Math.max(0, L0.y) * 0.45).add(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * 0.75));
  if (flats) flats.setLight(new THREE.Color(Math.min(1.2, lightK.r / 1.6), Math.min(1.2, lightK.g / 1.6), Math.min(1.2, lightK.b / 1.6)));
  if (plants) { plants.flora.setSun(L0, new THREE.Color().copy(sun.color).multiplyScalar(sun.intensity / 2.4)); plants.flora.setSky(new THREE.Color().copy(hemi.color).multiplyScalar(hemi.intensity * PLANT_SKY), new THREE.Color().copy(hemi.groundColor).multiplyScalar(hemi.intensity * PLANT_SKY)); }
}

// ---- a swimmer's drawn place (round twelve) ----
// The engine moves a swimmer in straight steps of a few seconds, turning between them no faster than its body can. Drawn
// along those straight lines it would pivot at each step's end, so it is drawn as a boat is steered: it heads for where the
// engine will have it a second and a half on, turning no faster than its kind turns, and goes at the engine's speed plus a
// pull that closes any gap along its way (so it never slides sideways and never falls behind). Far behind (the clock at 600x,
// or just come into view), it is put where the engine has it. Its depth: the engine's, eased; a reptile breathing at the
// top is drawn where its Surface clip lifts its snout just out of the water; its body tips up or down as it climbs or dives.
const SEA_TURN = { mosasaur: 25, plesio: 40, turtle: 35, shark: 45 };   // (degrees a second: species.js swim.turn)
const wrapA = wrap;   // (DINO SOUND 4: turn.js; the old ((x + 3 pi) % 2 pi) - pi went the long way round below -3 pi)
function swimAlong(a, b, o, t, marks20) {
  const info = clipInfo && clipInfo[a.model], m = info ? info.m : null, sw = info ? info.swim : null, s = a.scale;
  let f = t - b[o + 22], e = b[o + 23] - b[o + 22]; if (f < 0) f = 0; if (f > e) f = e; f *= TICK;
  const zE = Math.max(0, b[o + 25] + b[o + 26] * f), vE = a.v, yawE = Math.PI / 2 - b[o + 4];
  let F = swimmers.get(a.id);
  if (!F || Math.hypot(F.x - a.x, F.z - a.z) > Math.max(25, 4 * a.len) || t - F.t > 40) F = { x: a.x, z: a.z, yaw: yawE, d: zE, t, turn: 0, v: vE, pitch: 0, roll: 0 };
  else {
    const sdt = Math.max(0, (t - F.t) * TICK); F.t = t;
    if (sdt > 0) {
      const [tx, tz] = at(b, o, t + 1.5 / TICK), dx = tx - F.x, dz = tz - F.z, dist = Math.hypot(dx, dz);
      const want = dist > 0.25 + 0.04 * a.len ? Math.atan2(dx, dz) : yawE, rate = (SEA_TURN[a.sp.id] || 30) * Math.PI / 180 * 1.8;
      const turn = Math.max(-rate * sdt, Math.min(rate * sdt, wrapA(want - F.yaw)));
      F.yaw = wrapA(F.yaw + turn); F.turn += (turn / sdt - F.turn) * Math.min(1, sdt * 3);
      const along = dx * Math.sin(F.yaw) + dz * Math.cos(F.yaw), spd = Math.max(0, vE + (along - vE * 1.5) * 0.8);
      F.v += (spd - F.v) * Math.min(1, sdt * 4);
      F.x += Math.sin(F.yaw) * F.v * sdt; F.z += Math.cos(F.yaw) * F.v * sdt;
      F.d += (zE - F.d) * Math.min(1, sdt * 1.5);
      const climb = Math.atan2(b[o + 26], Math.max(0.3, vE)); F.pitch += (Math.max(-0.45, Math.min(0.45, climb)) - F.pitch) * Math.min(1, sdt * 2);
    }
  }
  swimmers.set(a.id, F);
  // (how deep it is drawn: a reptile at the top for air (breathing, or resting there) where its Surface clip starts; any other
  // never shallower than that, nor through the sea floor)
  const tall = (m ? m.tall : 0.4) * s, top = sw && sw.water ? sw.water * s - tall / 2 : tall / 2 + 0.2;
  const surf = !!(sw && sw.water && info.clips.Surface) && (a.state === 23 || a.state === 5) && zE < 1.6;
  const depth = Math.max(F.d, top), floor = seabed(F.x, F.z);
  a.x = F.x; a.z = F.z; a.v = F.v;
  a.y = Math.max(floor + 0.2, L.sea - depth - tall / 2);
  a.swim = { yaw: F.yaw, turn: F.turn, pitch: surf ? 0 : F.pitch, roll: Math.max(-0.35, Math.min(0.35, -F.turn * 0.6)), surf, dive: !surf && F.pitch > 0.3 && b[o + 26] > 0.3, hit: !!(marks20 & 32), bite: !!(marks20 & 64), sink: sw ? (sw.sink || 0) * s : 0 };
}

// ---- each frame ----
const frustum = new THREE.Frustum(), projM = new THREE.Matrix4(), sphere = new THREE.Sphere();
let last = performance.now(), lastT = null, frameNo = 0, fpsT = 0, fpsN = 0, fps = 0, ms = 0, stats = { full: 0, mid: 0, flat: 0, dot: 0, off: 0 }, pStats = null, landTris = 0;
const STEP_TINT = [null, new THREE.Color(0.6, 0.8, 1.6), new THREE.Color(1.6, 1.0, 0.5)];
function frame(now = performance.now(), fixedDt = null) {
  const dt = fixedDt ?? Math.min(0.1, (now - last) / 1000); last = now; frameNo++;
  C.update(dt);
  const t = simNow(), b = st.buf, n = b ? st.n : 0;
  // (DINO SOUND 4: the run's seconds this frame covers, for the drawn turn: none paused, all of a skip or a new run)
  const runDt = lastT === null || t < lastT ? Infinity : (t - lastT) * TICK; lastT = t;
  // (following: the camera moves with the animal)
  if (following && watchId) { const p = posOf(watchId); if (p && followAt) { const dx = p[0] - followAt[0], dy = p[1] - followAt[1], dz = p[2] - followAt[2]; if (C.mode === 'orbit') { cam.pos.x += dx; cam.pos.y += dy; cam.pos.z += dz; C.aim([p[0], p[1] + 1, p[2]], false); } else { cam.pos.x += dx; cam.pos.y += dy; cam.pos.z += dz; } followAt = p; } else if (!p) followAt = null; }
  placeCamera();
  // (the sound's ears: the camera, and which way is right on the screen)
  earRight.setFromMatrixColumn(camera.matrixWorld, 0); sound.update(camera.position, earRight, soundNow());
  const eye = camera.position, alt = Math.max(1, eye.y - ground(eye.x, eye.z));
  camera.near = Math.max(0.1, Math.min(40, alt * 0.02)); camera.far = 40000; camera.updateProjectionMatrix();
  projM.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(projM);
  // the animals: where, how big, which model, in view or not
  drawn.length = 0; for (const k in counts) { counts[k] = 0; young[k] = 0; } nowDoing.clear();
  const list = [], items = [];
  for (let i = 0, o = 0; i < n; i++, o += STRIDE) {
    const k = b[o + 6], sp = SPECIES[k], id = b[o + 17], len = b[o + 5], state = b[o + 16], marks20 = b[o + 20];
    const [x, z] = at(b, o, t), v = tracks.v, hd = tracks.h, y = ground(x, z);   // (DINO SOUND 2: the speed and heading of the stretch it is drawn on)
    counts[sp.id] = (counts[sp.id] || 0) + 1; if (marks20 & 1) young[sp.id] = (young[sp.id] || 0) + 1; nowDoing.set(state, (nowDoing.get(state) || 0) + 1);
    // (round eleven: which species of its kind it is (the engine's slot 24), drawn as itself at its real size times its share of
    // its kind's grown length: models.js drawScale)
    const share = len / ((adultLen[sp.id] && adultLen[sp.id][b[o + 24] | 0]) || len), form = sp.forms ? (sp.forms[b[o + 24] | 0] || sp.forms[0])[0] : '', model = modelFor(sp.id, (marks20 & 1) ? share : 1, form);
    const scale = model ? drawScale(sp.id, form, model, share, meas) : 0, fly = !!model && FLYERS.has(model);
    // (round thirteen: a turtle on the sand, or her hatchling running down it, is drawn on the ground like a land animal (its Crawl and
    // Dig clips); a land animal standing in the sea, the fisher wading, on the sea floor under the water)
    const shore = (marks20 >> 7) & 7;
    const kg = ((adultKg[sp.id] && adultKg[sp.id][b[o + 24] | 0]) || 1000) * Math.min(1, share) ** 3;   // (DINO SOUND 4: its weight, near enough, for how fast it can turn)
    // (ECOSYSTEM RT28: any other land animal in the water stands on its bed or floats low in it (standAt); one that flies stays at the surface)
    const mm = model ? meas(model) : null, hip = mm && mm.hip ? mm.hip * scale : len * 0.25, feet = marks20 & 1024 ? L.heightAt(x, z) : fly || shore || SWIMMERS.has(model) ? y : standAt(x, z, hip);
    const it = { i, o, id, k, sp, len, kg, state, x, y: feet, top: Math.max(feet, y), z, v, model, form, scale, fly, h: hd, hurt: !!(marks20 & 2), shore, low: !!(marks20 & LOW_MARK), pose: fly || shore || SWIMMERS.has(model) ? state : poseOf(state, marks20, () => waterOver(x, z) - feet > LYING * hip) };
    if (model && SWIMMERS.has(model) && !shore) swimAlong(it, b, o, t, marks20);
    sphere.center.set(it.x, it.y + len * 0.2, it.z); sphere.radius = len * 0.7;
    const d = eye.distanceTo(sphere.center), seen = frustum.intersectsSphere(sphere);
    items.push(it);
    list.push({ size: len * 0.6, d, seen });
    drawn.push({ id, x: it.x, y: it.y, z: it.z, len });
  }
  const prev = items.map((a) => tierOf.get(a.id));
  const tiers = pickTiers(list, { fovY: camera.fov * Math.PI / 180, h: renderer.domElement.height, budget: BUDGET[tier], prev: prev.some((p) => p !== undefined) ? prev.map((p) => (p === undefined ? DOT : p)) : null });
  // (the driver: every animal, in view or not, so its clip keeps its own time and comes back in its own place)
  const simDt = filmT != null ? dt : st.paused ? 0 : dt * Math.min(4, Math.max(1, st.speed || 4));
  // (DINO VIEW 4: none till the clips' list is in: an animal first met before it kept a made-up one, Idle alone, for good, and a sea
  // animal so met never played Surface: it came up for air with no breath heard and no ring)
  if (clipInfo) for (const a of items) if (a.model && !a.fly && !a.swim && !a.shore) lieLow.goes(a.id, a.low && a.pose === RESTING, a.v, crowd.drivers.get(a.id));
  const pose = crowd.step(simDt, !clipInfo ? [] : items.filter((a) => a.model).map((a) => (a.shore ? { id: a.id, kind: a.sp.id, model: a.model, state: a.state, v: a.v, x: a.x, z: a.z, s: a.scale, shore: a.shore } : a.swim ? { id: a.id, kind: a.sp.id, model: a.model, state: a.state, v: a.v, x: a.x, z: a.z, s: a.scale, swim: true, turn: a.swim.turn, surf: a.swim.surf, dive: a.swim.dive, hit: a.swim.hit, bite: a.swim.bite }
    : { id: a.id, kind: a.sp.id, model: a.model, state: a.pose, v: a.v, x: a.x, z: a.z, s: a.scale, hurt: a.hurt, fly: a.fly })));
  // (one lying low is down on its belly and awake, where the driver has it asleep)
  for (const a of items) if (a.model && !a.fly && !a.swim && !a.shore) { const p = pose.get(a.id); if (p) pose.set(a.id, lieLow.step(a.id, a.low && a.pose === RESTING, a.model, p, simDt)); }
  if (frameNo % 600 === 0) lieLow.keep(new Set(items.map((a) => a.id)));
  // (a flyer's height in the air from the driver, and the circle it skims as it fishes)
  items.forEach((a, j) => { if (!a.fly) return; const p = pose.get(a.id); if (!p) return; if (p.ox || p.oz) { a.x += p.ox; a.z += p.oz; drawn[j].x = a.x; drawn[j].z = a.z; a.y = ground(a.x, a.z); } if (p.hd != null) a.h = p.hd; if (p.alt) a.y += p.alt; drawn[j].y = a.y; });
  lastPose = pose; lastTiers = tierOf;
  // (DINO SOUND 4: a breath on the frame a breathing swimmer's drawn body goes from under the water to above it, each time it
  // does; heard from where it breaks the surface, at 1x and 10x only, as the other moments)
  let br = null;
  // (DINO VIEW 4: and on that same frame, from that same moment, the water is stirred where the body breaks it: rings, white water round
  // a big one (stir.js); a faint ring now and then while it stays up. Not at the fast speeds, nor over a jump, as the sounds)
  const calm = runDt > 4 || (filmT == null && st.speed > 10);
  for (const a of items) {
    if (!a.swim || !BREATHERS.has(a.sp.id)) continue;
    const curve = surfTops[a.model], p = pose.get(a.id), top = topNow(curve, p, a.y, a.scale, L.sea), up = breaches.step(a.id, top);
    if (up) (br || (br = [])).push(a.x + L.world / 2, a.z + L.world / 2, a.k, a.kg, a.id);
    if (calm || top === null || top <= 0) continue;
    const [x, z] = topPlace(curve, p, a.x, a.z, a.swim.yaw, a.scale), far = Math.hypot(eye.x - x, eye.y - L.sea, eye.z - z);
    if (up) land.water.stirUp(a.id, x, z, a.len, far); else land.water.stirs.at(a.id, x, z, a.len, far);
  }
  if (calm) { land.water.stirs.clear(); land.water.spray.clear(); }
  land.water.stirStep(simDt);
  if (br) sound.moments(Float32Array.from(br), 'breath', { speed: filmT != null ? 1 : st.paused ? 0 : st.speed, jumped: runDt === Infinity ? 1e9 : runDt, now: soundNow(), place: seaSpotOf });
  if (sound.filming) sound.filmFrame(soundNow());
  // highlight sets
  if (HL.group && now - hlAt > 400) { HL.members = groupMembers(HL.group); hlAt = now; } else if (!HL.group) HL.members.clear();
  const anyHL = HL.kinds.size > 0 || HL.members.size > 0;
  stats = { full: 0, mid: 0, flat: 0, dot: 0, off: 0 };
  dots.begin(); marks.begin(); if (flats) flats.begin(); let si = 0; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), yAxis = new THREE.Vector3(0, 1, 0), sc3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  const every = BUDGET[tier].every;
  items.forEach((a, idx) => {
    let tr = tiers[idx]; tierOf.set(a.id, tr);
    const M = models && a.model ? models.get(a.model) : null;
    if (!M && (tr === FULL || tr === MID || tr === FLAT)) tr = a.model ? DOT : tr;   // (models still loading: dots)
    const want = Math.PI / 2 - a.h, hl = HL.kinds.has(a.sp.id) ? KIND_COLOUR[a.sp.id] : HL.members.has(a.id) ? '#ffd23a' : null, me = a.id === watchId;
    let rec = bodies.get(a.id);
    // (the turn: smoothly toward the way it is heading, the short way round, never faster than it can turn: turn.js)
    const yaw0 = rec ? rec.yaw : want, yaw = a.swim ? a.swim.yaw : rec ? turnStep(yaw0, want, dt, runDt, mostTurn(a.kg, T)) : wrap(want);
    if (!a.model && tr !== OFF && tr !== DOT) {
      // (a kind with no model of his yet: a plain stand-in at its size)
      m4.compose(p3.set(a.x, a.y, a.z), q4.setFromAxisAngle(yAxis, yaw), sc3.setScalar(a.len)); standIns.setMatrixAt(si, m4); standIns.setColorAt(si, new THREE.Color(KIND_COLOUR[a.sp.id] || '#ccc')); si++;
      if (!rec) bodies.set(a.id, rec = { body: null, yaw }); rec.yaw = yaw; stats.flat++;
    } else if (tr === FULL || tr === MID) {
      if (!rec || !rec.body || rec.model !== a.model) { if (rec && rec.body) { scene.remove(rec.body.o); rec.body.dispose(); } rec = { body: new Body(M, a.scale), model: a.model, yaw }; bodies.set(a.id, rec); scene.add(rec.body.o); rec.posed = -99; }
      const B = rec.body; rec.used = now; rec.yaw = yaw; B.o.visible = true; if (a.swim) { rec.swim = true; rec.sink = a.swim.sink; }
      B.o.position.set(a.x, a.y, a.z); if (a.swim) { B.o.rotation.order = 'YXZ'; B.o.rotation.set(a.swim.pitch, yaw, a.swim.roll); } else B.o.rotation.set(0, yaw, 0); const sc = a.scale; if (B.s !== sc) { B.s = sc; B.o.scale.setScalar(sc); }
      const p = pose.get(a.id);
      if (p && (tr === FULL || (frameNo + a.id) % every === 0 || frameNo - rec.posed > every)) { B.pose(p); rec.posed = frameNo; }
      B.castShadow(tr === FULL && VIEW.shadows);
      if (VIEW.steps) tintBody(rec, tr); else if (rec.tinted) tintBody(rec, FULL);
      tr === FULL ? stats.full++ : stats.mid++;
    } else {
      if (rec && rec.body) rec.body.o.visible = false;
      if (rec) rec.yaw = yaw; else bodies.set(a.id, { body: null, yaw });
      if (tr === FLAT && flats) { flats.add(a.model, a.x, a.y, a.z, a.scale * M.len, yaw, VIEW.steps ? 1.7 : 1); stats.flat++; }
      else if (tr === DOT) { const r = VIEW.markers ? dotRadius(a.len, list[idx].d, camera.fov * Math.PI / 180, renderer.domElement.height / dpr(), hl ? 9 : 5) : a.len * 0.35; dots.add(a.x, a.swim || a.fly ? a.y : a.top, a.z, r, hl || KIND_COLOUR[a.sp.id] || '#fff', anyHL && !hl ? 0.35 : 1); stats.dot++; }
      else stats.off++;
    }
    // (ECOSYSTEM RT28: marks and dots stay on the water's surface over an animal standing in it, where they are seen)
    const up = a.swim || a.fly ? a.y : a.top;
    if (tr !== OFF) {
      // (marks never smaller than a few pixels, so a marked animal is found from far off; the glow shows through trees and hills)
      const px = 2 * list[idx].d * Math.tan(camera.fov * Math.PI / 360) / (renderer.domElement.height / dpr());
      if (hl && (HL.style === 'rings' || HL.style === 'both')) marks.ring(a.x, up, a.z, Math.max(a.len * 0.6, 11 * px), hl);
      if (hl && (HL.style === 'glow' || HL.style === 'both')) marks.glow(a.x, a.y + a.len * 0.2, a.z, Math.max(a.len * 1.5, 34 * px), hl);
      if (me) marks.ring(a.x, up, a.z, Math.max(a.len * 0.5, 9 * 2 * list[idx].d * Math.tan(camera.fov * Math.PI / 360) / (renderer.domElement.height / dpr())), '#e8dcc0');
    }
  });
  standIns.count = si; standIns.instanceMatrix.needsUpdate = true; if (standIns.instanceColor) standIns.instanceColor.needsUpdate = true;
  // (bodies not drawn for a while are let go; an animal gone near a carcass lies there dead)
  const alive = new Set(items.map((a) => a.id));
  for (const [id, rec] of bodies) {
    if (alive.has(id)) continue;
    if (rec.body && rec.body.o.visible && rec.swim && st.seaDead) { const p = rec.body.o.position; let near = -1; for (let c = 0; c < st.seaDead.length; c += 7) if (Math.hypot(st.seaDead[c] - L.world / 2 - p.x, st.seaDead[c + 1] - L.world / 2 - p.z) < 10) near = c; if (near >= 0) { corpses.push({ rec, from: t, at: [p.x, p.z], sea: true, y0: p.y, floor: seabed(p.x, p.z) + (rec.sink || 0) }); bodies.delete(id); swimmers.delete(id); continue; } }
    if (rec.body && rec.body.o.visible && st.dead) { let near = false; const p = rec.body.o.position; for (let c = 0; c < st.dead.length; c += 4) if (Math.hypot(st.dead[c] - L.world / 2 - p.x, st.dead[c + 1] - L.world / 2 - p.z) < 6) near = true; if (near) { corpses.push({ rec, from: t, at: [p.x, p.z] }); bodies.delete(id); continue; } }
    if (rec.body) { scene.remove(rec.body.o); rec.body.dispose(); } bodies.delete(id); swimmers.delete(id); breaches.forget(id); land.water.stirs.forget(id);
  }
  for (const [id, rec] of bodies) if (rec.body && !rec.body.o.visible && now - (rec.used || 0) > 8000) { scene.remove(rec.body.o); rec.body.dispose(); rec.body = null; }
  for (let i = corpses.length - 1; i >= 0; i--) {
    const c = corpses[i], die = c.sea || !c.rec.body.M.clips.Death ? 'Die' : 'Death', dur = c.rec.body.M.clips[die] ? c.rec.body.M.clips[die].duration : 2; let near = false;
    if (c.sea) { if (st.seaDead) for (let k = 0; k < st.seaDead.length; k += 7) if (st.seaDead[k + 4] > 0 && Math.hypot(st.seaDead[k] - L.world / 2 - c.at[0], st.seaDead[k + 1] - L.world / 2 - c.at[1]) < 10) near = true; }
    else if (st.dead) for (let k = 0; k < st.dead.length; k += 4) if (st.dead[k + 2] > 0 && Math.hypot(st.dead[k] - L.world / 2 - c.at[0], st.dead[k + 1] - L.world / 2 - c.at[1]) < 6) near = true;
    if (!near || corpses.length > 30) { scene.remove(c.rec.body.o); c.rec.body.dispose(); corpses.splice(i, 1); continue; }
    // (a swimmer's body: its Die clip (it rolls over and sinks a little), then down at a slow drift to the sea floor)
    if (c.sea) c.rec.body.o.position.y = Math.max(Math.min(c.y0, c.floor), c.y0 - 0.3 * Math.max(0, (t - c.from) * TICK - dur));
    c.rec.body.pose({ a: { clip: die, t: Math.min(dur - 0.01, (t - c.from) * TICK), w: 1 } });
  }
  dots.end(); marks.end(); if (flats) flats.end();
  drawNests();
  // the light, the sky, the ground, the plants
  applyLight(t); sky.update(camera, dt);
  seaLook.update(eye, Math.min(1, (lightK.r + lightK.g + lightK.b) / 3 / 1.4), scene.fog, { renderer, dt, dir: sunWay.copy(sun.position).sub(sun.target.position).normalize(), sun, hemi });
  setAir({ DL, SUN, eyeY: camera.position.y, sea: L.sea, under: seaLook.under });
  landTris = land.update(eye);
  if (plants) pStats = plants.update(camera, now / 1000, ground);
  renderer.render(scene, camera);
  // counts
  fpsN++; fpsT += dt; if (fpsT > 0.5) { fps = fpsN / fpsT; ms = fpsT * 1000 / fpsN; fpsN = 0; fpsT = 0; showStatus(); }
}
// ---- the turtles' nests on the beach (round thirteen) ----
// A low mound of dug sand where she laid, darker than the beach round it; one an egg eater has just dug into shows its eggs in the
// open pit. The engine's list: [x, y, eggs left, dug into in the last half minute]
const NEST_R = 1.4, NEST_MOST = 60, EGG_SHOW = 10;
const nestMounds = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb59a70 }), NEST_MOST);
const nestEggs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.075, 10, 8), new THREE.MeshLambertMaterial({ color: 0xf1ead8 }), NEST_MOST * EGG_SHOW);
nestMounds.count = 0; nestEggs.count = 0; nestMounds.frustumCulled = false; nestEggs.frustumCulled = false; nestMounds.receiveShadow = true; scene.add(nestMounds, nestEggs);
function drawNests() {
  const N = st.beach, m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3(); let n = 0, e = 0;
  if (N) for (let o = 0; o < N.length && n < NEST_MOST; o += 4) {
    const x = N[o] - L.world / 2, z = N[o + 1] - L.world / 2, y = ground(x, z), open = N[o + 3] > 0;
    // (open: the mound dug down into a pit ringed with thrown sand, the eggs showing in it)
    m4.compose(p3.set(x, y - (open ? 0.12 : 0.02), z), q.identity(), s3.set(NEST_R, open ? 0.12 : 0.34, NEST_R)); nestMounds.setMatrixAt(n++, m4);
    if (open) { const k = Math.min(EGG_SHOW, N[o + 2]); for (let j = 0; j < k; j++) { const a = j * 2.4 + o, r = 0.12 + 0.05 * j; m4.compose(p3.set(x + Math.cos(a) * r, y + 0.04, z + Math.sin(a) * r), q.identity(), s3.set(1, 1.25, 1)); nestEggs.setMatrixAt(e++, m4); } }
  }
  nestMounds.count = n; nestEggs.count = e; nestMounds.instanceMatrix.needsUpdate = true; nestEggs.instanceMatrix.needsUpdate = true;
}
function tintBody(rec, tr) {
  // (Show the steps in colour: a mid rig blue; the materials are shared between copies of a model, so a tinted copy gets its own)
  if (!rec.own) { rec.own = true; rec.body.meshes.forEach((m) => { m.material = m.material.clone(); }); }
  rec.tinted = tr !== FULL; rec.body.meshes.forEach((m) => { m.material.color.set(tr === MID ? STEP_TINT[1] : 0xffffff); });
}
const statusEl = document.getElementById('status'); let hlTick = 0;
function showStatus() {
  const t = simNow(), d = Math.floor(t / TPD) % DPY + 1, y = Math.floor(t / TPY) + 1, h = (6 + timeOfDay(t) * 24) % 24;
  statusEl.textContent = 'Year ' + y + ' day ' + d + ', ' + String(Math.floor(h)).padStart(2, '0') + ':' + String(Math.floor((h % 1) * 60)).padStart(2, '0') + ' · ' + st.n + ' animals · ' + Math.round(fps) + ' fps';
  if (menus.isOpen('clock') && refreshers.clock) refreshers.clock();
  if (menus.isOpen('numbers')) showNumbers();
  if (menus.isOpen('sound') && refreshers.sound) refreshers.sound();
  // (the counts on the Highlight window's kind buttons, every 2 seconds)
  if (menus.isOpen('highlight') && ++hlTick % 4 === 0 && refreshers.highlight) refreshers.highlight();
  if (countsEl && menus.isOpen('view')) {
    const i = renderer.info.render;
    countsEl.textContent = Math.round(fps) + ' frames a second (' + ms.toFixed(1) + ' ms) · quality ' + tier + ' · ' + (renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1') + ' · ' + Math.round(i.triangles / 1000) + 'k triangles, ' + i.calls + ' draws. Animals: ' + stats.full + ' full models, ' + stats.mid + ' posed every ' + BUDGET[tier].every + ' frames, ' + stats.flat + ' flat pictures, ' + stats.dot + ' dots, ' + stats.off + ' out of view. Ground ' + Math.round(landTris / 1000) + 'k triangles.' + (pStats ? ' Plants: ' + pStats.trees + ' laid out round you, ' + pStats.whole + ' whole, ' + pStats.simple + ' simple, ' + pStats.standIn + ' cards; ' + pStats.tufts + ' grass tufts; ' + Math.round(pStats.triangles / 1000) + 'k triangles.' : '');
  }
}
let running = true;
function loop(now) { if (running) frame(now); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
newRun();

// ---- for the test rigs (headless): read the state, step a frame at a time, time the frames ----
let benchDone = null, lastPose = null, lastTiers = null;
window.DINO = {
  st, camera, cam, C, crowd, bodies, tierOf, get stats() { return { ...stats, fps, ms, landTris, plants: pStats && { ...pStats }, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, webgl2: renderer.capabilities.isWebGL2, tier, models: !!models, flats: !!flats }; },
  L, get engine() { return engineHere; }, post, sound, watch, setPaused, setTier, HL, VIEW, menus, simNow, posOf, get following() { return following; }, set following(v) { following = v; }, startFollow, wholeIsland,
  pose: () => lastPose, models: () => models, Body, get plants() { return plants; }, renderer,
  ready: () => !!(models && flats && plants && st.buf),
  // (films: stop the wall clock and step the run and the drawing together, dt seconds a frame)
  film(on) { running = !on; if (on) { filmT = simNow() + FILM_LAG; post({ type: 'pause', on: true }); } else { filmT = null; } },
  step(dt = 1 / 30) {
    if (filmT == null) { frame(performance.now(), dt); return; }
    filmT += dt / TICK; if (engineHere) { const sim = engineHere.sim; if (sim.tick < Math.floor(filmT)) { sim.runTo(Math.floor(filmT)); post({ type: 'pause', on: true }); } }
    frame(performance.now(), dt);
  },
  skip(secs) { if (engineHere) { const sim = engineHere.sim; sim.runTo(sim.tick + Math.round(secs / TICK)); if (filmT != null) filmT = sim.tick; post({ type: 'pause', on: st.paused || filmT != null }); } },
  // (the work of n frames, each waited on to the end of its drawing: what a frame costs this machine, not the screen's 60 a second)
  timeFrames(n = 60, dt = 1 / 30) { const gl = renderer.getContext(), px = new Uint8Array(4), out = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); frame(performance.now(), dt); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(performance.now() - t0); } return out; },
  frameTimes(n = 120) { return new Promise((res) => { const out = []; let p = performance.now(); const f = (t) => { out.push(t - p); p = t; if (out.length < n) requestAnimationFrame(f); else res(out); }; requestAnimationFrame(f); }); },
  bench: (n, ms) => new Promise((res) => { benchDone = (m) => { benchDone = null; res(m); }; post({ type: 'bench', n, ms }); }),
  lookFrom: (p, t) => C.lookFrom(p, t), ground,
  // (round twelve: for the sea's films)
  air: { HAZE, SHADE }, land, scene, seabed, kindOf: (k) => (SPECIES[k] ? SPECIES[k].id : ''), lenOf: (id) => { for (const d of drawn) if (d.id === id) return d.len; return 0; }, seaLook, swimmers,
};
