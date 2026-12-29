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
//   THE ISLAND ITSELF is island.js, one piece the lab and the game both draw (README.md): the ground, the sea, the sky and its light,
//     the plants, the animals, their sounds and the run. Below is only what is the lab's own
//   the windows: the labs' movable windows (windows.js, as the Real-time lab has them): Clock, Animal, Highlight,
//     Numbers, View, Run
import * as THREE from 'three';
import { makeMenus } from '../ecosystem-rt/windows.js?v=34';
import { el, chip, row, group, control, hoverTips } from '../ecosystem-rt/ui.js?v=34';
import { makeChart, PLANT_INK, styleFor } from '../ecosystem-rt/charts.js?v=34';
import { settingsWith, CONTROLS, getPath, setPath } from '../ecosystem-rt/settings.js?v=38';
import { STRIDE, DOING, formCounts, formLine } from '../ecosystem-rt/animals.js?v=40';
import { formName } from '../ecosystem-rt/real.js?v=35';
import { TPD, DPY, TPY, TICK, timeOfDay } from '../ecosystem-rt/world.js?v=37';
import { SPECIES } from '../ecosystem-rt/species.js?v=38';
import { LINK } from '../ecosystem-rt/herds.js?v=37';
import { nameOf } from '../ecosystem-rt/story.js?v=34';
import { HAZE, SHADE } from './air.js?v=3';
import { makeCamera } from './orbit.js?v=1';
import { chooseTier, saveTier, TIERS } from './quality.js?v=1';
import { makeIsland, prepare } from './island.js?v=29';
import { Body, makeMarks } from './bodies.js?v=21';
import { BUDGET } from './lod.js?v=1';
import { KIND_COLOUR } from './models.js?v=4';
import { showCard, groupWord } from './card.js?v=32';
import { LIMITS as SOUND_LIMITS } from './sound.js?v=15';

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
prepare(THREE);             // (DINO VIEW 3: one haze and one shade for everything drawn: before any material is made)
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(50, innerWidth / innerHeight, 0.3, 40000);

// ---- the run's settings, the highlight and the View window's switches, which the island reads as it draws ----
const over = { world: {} };
if (Q.get('seed')) over.seed = +Q.get('seed');
if (Q.get('scale')) over.world.scale = Math.max(0.001, Math.min(1, +Q.get('scale')));
for (const [k, v] of Q) if (k.startsWith('cost.') && isFinite(+v)) { over.costs = over.costs || {}; over.costs[k.slice(5)] = +v; }
for (const [k, v] of Q) if (k.startsWith('kind.') && SPECIES.some((sp) => sp.id === k.slice(5))) { over.species = over.species || {}; over.species[k.slice(5)] = { on: v !== '0' }; }
let S = settingsWith(over);
const VIEW = { plants: Q.get('plants') !== '0', grass: Q.get('grass') !== '0', shadows: renderer.shadowMap.enabled, markers: true, dots: true, steps: false, under: Q.get('under') !== '0' };
const HL = { kinds: new Set(), group: 0, style: 'rings', members: new Set() };
let hlAt = 0, watchId = 0, following = false;
// highlight membership: the herd or pack containing an animal (the run log's own rule: a kind within LINK of one another)
function groupMembers(lead) {
  const b = st.buf, n = st.n, out = new Set(); if (!b || !lead) return out;
  let li = -1; for (let i = 0; i < n; i++) if (b[i * STRIDE + 17] === lead) li = i; if (li < 0) return out;
  const k = b[li * STRIDE + 6], seen = new Uint8Array(n), stack = [li]; seen[li] = 1;
  while (stack.length) { const i = stack.pop(), o = i * STRIDE; out.add(b[o + 17]); for (let j = 0; j < n; j++) { if (seen[j]) continue; const q = j * STRIDE; if (b[q + 6] !== k) continue; if (Math.hypot(b[q] - b[o], b[q + 1] - b[o + 1]) <= LINK) { seen[j] = 1; stack.push(j); } } }
  return out;
}
// (the island hands each animal it draws to these: its colour if it is marked, and then its place, `px` metres to a dot of the screen there)
const M3 = makeMarks(), marks = {
  meshes: [M3.rings, M3.glows], end: () => M3.end(),
  begin(now) { M3.begin(); if (HL.group && now - hlAt > 400) { HL.members = groupMembers(HL.group); hlAt = now; } else if (!HL.group) HL.members.clear(); return HL.kinds.size > 0 || HL.members.size > 0; },
  colourOf: (a) => (HL.kinds.has(a.sp.id) ? KIND_COLOUR[a.sp.id] : HL.members.has(a.id) ? '#ffd23a' : null),
  // (marks never smaller than a few pixels, so a marked animal is found from far off; the glow shows through trees and hills)
  drawn(a, up, px, hl) {
    if (hl && (HL.style === 'rings' || HL.style === 'both')) M3.ring(a.x, up, a.z, Math.max(a.len * 0.6, 11 * px), hl);
    if (hl && (HL.style === 'glow' || HL.style === 'both')) M3.glow(a.x, a.y + a.len * 0.2, a.z, Math.max(a.len * 1.5, 34 * px), hl);
    if (a.id === watchId) M3.ring(a.x, up, a.z, Math.max(a.len * 0.5, 9 * px), '#e8dcc0');
  },
};

// ---- the island (island.js), all at once as this page has always had it; ?worker=0: its run on this page, for films a frame at a time ----
const isle = await makeIsland({ renderer, scene, camera, tier, settings: S, worker: Q.get('worker') !== '0', textured: Q.get('ground') !== '0', view: VIEW, marks, start: false, gather: Q.get('gather') === '1', loose: Q.get('loose') === '1',          // (the berry bushes and the boulders of slice 2: left out here unless the address says ?gather=1)
  onProgress: (_, words) => say(words), onTrouble: (t) => window.__oops(t), onMessage: (m) => heard(m) });
const { L, land, ground, seabed, sound, sun, st, post, simNow, at, drawn, counts, young, nowDoing } = isle;
if (Q.get('speed')) isle.setSpeed(+Q.get('speed'));
if (['cloudy', 'rain', 'storm'].includes(Q.get('weather'))) isle.weather.want(Q.get('weather'), 0);          // (?weather=storm: open in it)

let H = null, card = null, was = [false, st.speed];
function heard(m) {
  if (m.type === 'world') {
    S = m.settings; card = null;
    H = { n: 0, every: TPD / 2, perYear: TPY, plants: [[], [], []], pop: [], lines: [], traits: [], years: 0 };
    refreshAll();
  } else if (m.type === 'hist') {
    if (!H || m.from !== H.n) return;
    H.every = m.every; H.perYear = m.perYear; H.n = m.n;
    for (let l = 0; l < 3; l++) for (const v of m.plants[l]) H.plants[l].push(v);
    for (const p of m.pop) { const mine = H.pop[p.id] || (H.pop[p.id] = { from: p.from, data: [] }); for (const v of p.add) mine.data.push(v); }
    H.lines = m.lines; H.years = m.years;
    if (menus.isOpen('numbers')) showNumbers();
  } else if (m.type === 'groups') { if (menus.isOpen('highlight')) showHighlight(); if (!placed) firstLook();
  } else if (m.type === 'bench') { if (benchDone) benchDone(m);
  } else if (m.type === 'frame') {
    if (was[0] !== m.paused || was[1] !== m.speed) { was = [m.paused, m.speed]; syncClock(); }
    if (fillTo && st.n) { const need = fillTo - st.n; fillTo = 0; if (need > 0) fill(need); }
    if (m.card) { card = m.card; if (menus.isOpen('animal')) showCard(cardEl, card, cardUi()); }
  }
}
// (?fill=200: once the run has begun, animals added by hand (the Real-time lab's own Add) up to that many, in the shares
// each kind starts with: for checking the page with 150 to 200 animals, more than the island's plants keep for long)
let fillTo = Q.get('fill') ? +Q.get('fill') : 0;
function fill(need) {
  const on = SPECIES.map((sp, k) => [k, sp]).filter(([, sp]) => (S.species[sp.id] || sp).on), tot = on.reduce((t, [, sp]) => t + sp.start, 0);
  for (const [k, sp] of on) { const n = Math.round(need * sp.start / tot); if (n > 0) post({ type: 'add', k, n }); }
}
function newRun() { isle.run(S); watchId = 0; following = false; card = null; syncClock(); }

// ---- the strip along the top: pause, the speeds, the whole island ----
const SPEEDS = [[1, '1×', 'Real time: a walk, a chase, a bite and a drink take their real seconds; a day lasts its full length (30 minutes).'], [10, '10×', 'Ten times real: a day in 3 minutes.'], [60, '60×', 'Sixty times real: a day in 30 seconds.'],
  [600, '600×', 'Six hundred times real: a day in 3 seconds, a year of 4 days in 12 seconds. The animals jump about at this speed.'], [0, 'Fastest', 'As fast as this machine can run it.']];
const clockEl = document.getElementById('clock'), chipsAll = [];
function speedChips() {
  const pause = chip('Pause', 'Stop the clock, or start it again (the P key does the same).', () => setPaused(!st.paused));
  const list = SPEEDS.map(([v, label, tip]) => { const c = chip(label, tip, () => { isle.setSpeed(v); if (st.paused) setPaused(false); syncClock(); }); return [v, c]; });
  chipsAll.push({ pause, list }); return [pause, ...list.map((p) => p[1])];
}
function setPaused(p) { isle.pause(p); syncClock(); }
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
let sunFollows = Q.get('noon') !== '1'; const followSun = () => { isle.fixedHour = sunFollows ? null : 10; }; followSun();
builders.clock = (body) => {
  const sp = group('Speed', true, 'How fast the run\'s clock goes against the wall clock. Every value is the same at any speed: a run at 600× is the same run as at 1×, only sooner.');
  sp.append(row(...speedChips())); syncClock();
  const dials = [], now = el('div', 'cw-sum'), sunB = chip('', '', () => { sunFollows = !sunFollows; followSun(); sync(); });
  const light = group('The light', true, 'The sun and the sky.'); light.append(row(sunB), ...AIR_DIALS.map((d) => { const [r, s] = control(d, { get: (k) => (k === 'haze' ? HAZE.amount : k === 'shade' ? SHADE.depth : land.rock[k]), set: (k, v) => { if (k === 'haze') HAZE.amount = v; else if (k === 'shade') SHADE.depth = v; else land.setRock(k, v); }, changed: () => {} }); dials.push(s); return r; }));
  // (the weather: weather.js; it goes over in a minute and a half, or at once with the one switch)
  let atOnce = false; const wx = group('The weather', true, 'It goes over slowly, as weather does: the sky closes, the wind gets up, the rain comes, and the ground stays wet a while when it is over.'), KIND = { clear: ['Clear', 'The island in fair weather.'], cloudy: ['Cloudy', 'The sky closed over, and dry.'], rain: ['Rain', 'A steady rain, with no thunder in it.'], storm: ['Storm', 'A thunderstorm: hard rain, gusts, lightning, dark.'] };
  const kinds = Object.entries(KIND).map(([k, [t, about]]) => [k, chip(t, about, () => { isle.weather.want(k, atOnce ? 0 : 90); sync(); })]), quick = chip('At once', 'On: the weather is there the moment it is chosen. Off: it goes over in a minute and a half.', () => { atOnce = !atOnce; sync(); }), boltB = chip('Lightning now', 'One bolt, near by. Not oftener than every few seconds.', () => isle.weather.strike(true)); wx.append(row(...kinds.map((k) => k[1])), row(quick, boltB));
  body.append(sp, now, light, wx);
  const sync = () => { for (const [k, b] of kinds) b.classList.toggle('on', isle.weather.kind === k); quick.classList.toggle('on', atOnce); sunB.textContent = sunFollows ? 'The sun follows the run\'s day' : 'Always mid-morning'; sunB.classList.toggle('on', sunFollows); sunB.title = 'On: the sun rises, crosses the sky and sets with the run\'s own day (30 minutes), and nights are dark blue. Off: always mid-morning light, whatever the run\'s hour.'; };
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
let countsEl = null;
builders.view = (body) => {
  const qg = group('Quality', true, 'How much this page asks of the machine. Picked for it at the start (' + choice.why + '); a choice here is kept for this browser. Potato: for a weak computer or phone (fewer full models, no shadows, the simplest plants, no grass). Normal: a phone or an everyday computer. Gaming: a strong graphics card.');
  const qs = TIERS.map((t) => { const c = chip(t[0].toUpperCase() + t.slice(1), 'Draw at ' + t + ' quality.', () => { setTier(t); saveTier(t); sync(); }); return [t, c]; });
  qg.append(row(...qs.map((p) => p[1])));
  const sh = group('What is drawn', true, 'Each on or off, to see what it costs.');
  const tog = (key, label, tip, on) => { const c = chip(label, tip, () => { VIEW[key] = !VIEW[key]; on(VIEW[key]); sync(); }); return [key, c]; };
  const togs = [
    tog('plants', 'Trees and ferns', 'The Flora Library\'s trees, palms, ferns and bushes, each where the island\'s land file has it (the same trunks the animals walk round). Whole near you, then each its own picture (a picture of that very tree, so its shape and colour stay as they were), out to where it stands a few pixels tall, where it sinks into the ground. Nothing switches on or off in view: a plant rises from the ground as it comes into reach.', (v) => isle.plants && isle.plants.setOn(v)),
    tog('grass', 'Grass', 'The Flora Library\'s grass tufts on the soil near you (only when you are low enough to see them).', (v) => isle.plants && isle.plants.setGrass(v)),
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
function setTier(t) { tier = t; isle.setTier(t); renderer.setPixelRatio(dpr()); resize(); }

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

// ---- each frame ----
let last = performance.now(), fpsT = 0, fpsN = 0, fps = 0, ms = 0;
function frame(now = performance.now(), fixedDt = null) {
  const dt = fixedDt ?? Math.min(0.1, (now - last) / 1000); last = now;
  C.update(dt);
  // (following: the camera moves with the animal)
  if (following && watchId) { const p = posOf(watchId); if (p && followAt) { const dx = p[0] - followAt[0], dy = p[1] - followAt[1], dz = p[2] - followAt[2]; if (C.mode === 'orbit') { cam.pos.x += dx; cam.pos.y += dy; cam.pos.z += dz; C.aim([p[0], p[1] + 1, p[2]], false); } else { cam.pos.x += dx; cam.pos.y += dy; cam.pos.z += dz; } followAt = p; } else if (!p) followAt = null; }
  placeCamera();
  camera.near = isle.nearFor(camera.position); camera.far = isle.far; camera.updateProjectionMatrix();
  // (the shadows round where the camera is aimed, as wide as it is far off)
  isle.frame(dt, { now, shade: { at: C.target, wide: Math.max(40, Math.min(260, (C.dist || 100) * 1.1)) } });
  renderer.toneMappingExposure = isle.exposure;
  renderer.render(scene, camera);
  // counts
  fpsN++; fpsT += dt; if (fpsT > 0.5) { fps = fpsN / fpsT; ms = fpsT * 1000 / fpsN; fpsN = 0; fpsT = 0; showStatus(); }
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
    const { stats, landTris, plantStats: pStats } = isle;
    const i = renderer.info.render;
    countsEl.textContent = Math.round(fps) + ' frames a second (' + ms.toFixed(1) + ' ms) · quality ' + tier + ' · ' + (renderer.capabilities.isWebGL2 ? 'WebGL2' : 'WebGL1') + ' · ' + Math.round(i.triangles / 1000) + 'k triangles, ' + i.calls + ' draws. Animals: ' + stats.full + ' full models, ' + stats.mid + ' posed every ' + BUDGET[tier].every + ' frames, ' + stats.flat + ' flat pictures, ' + stats.dot + ' dots, ' + stats.off + ' out of view. Ground ' + Math.round(landTris / 1000) + 'k triangles.' + (pStats ? ' Plants: ' + pStats.trees + ' laid out round you, ' + pStats.whole + ' whole, ' + pStats.simple + ' simple, ' + pStats.standIn + ' cards; ' + pStats.tufts + ' grass tufts; ' + Math.round(pStats.triangles / 1000) + 'k triangles.' : '');
  }
}
let running = true;
function loop(now) { if (running) frame(now); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
isle.loaded.then(() => { if (loading) loading.remove(); }, () => {});
newRun();

// ---- for the test rigs (headless): read the state, step a frame at a time, time the frames ----
let benchDone = null;
window.DINO = {
  isle, st, camera, cam, C, crowd: isle.crowd, bodies: isle.bodies, tierOf: isle.tierOf, get stats() { return { ...isle.stats, fps, ms, landTris: isle.landTris, plants: isle.plantStats && { ...isle.plantStats }, tris: renderer.info.render.triangles, calls: renderer.info.render.calls, webgl2: renderer.capabilities.isWebGL2, tier, models: !!isle.models, flats: !!isle.flats }; },
  L, get engine() { return isle.engine; }, post, sound, watch, setPaused, setTier, HL, VIEW, menus, simNow, posOf, get following() { return following; }, set following(v) { following = v; }, startFollow, wholeIsland,
  pose: () => isle.pose, models: () => isle.models, Body, get plants() { return isle.plants; }, renderer,
  ready: () => isle.ready,
  // (films: stop the wall clock and step the run and the drawing together, dt seconds a frame)
  film(on) { running = !on; isle.film(on); },
  step(dt = 1 / 30) { isle.filmStep(dt); frame(performance.now(), dt); },
  skip: (secs) => isle.skip(secs),
  // (the work of n frames, each waited on to the end of its drawing: what a frame costs this machine, not the screen's 60 a second)
  timeFrames(n = 60, dt = 1 / 30) { const gl = renderer.getContext(), px = new Uint8Array(4), out = []; for (let i = 0; i < n; i++) { const t0 = performance.now(); frame(performance.now(), dt); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); out.push(performance.now() - t0); } return out; },
  frameTimes(n = 120) { return new Promise((res) => { const out = []; let p = performance.now(); const f = (t) => { out.push(t - p); p = t; if (out.length < n) requestAnimationFrame(f); else res(out); }; requestAnimationFrame(f); }); },
  bench: (n, ms) => new Promise((res) => { benchDone = (m) => { benchDone = null; res(m); }; post({ type: 'bench', n, ms }); }),
  lookFrom: (p, t) => C.lookFrom(p, t), ground,
  // (round twelve: for the sea's films)
  air: { HAZE, SHADE }, land, scene, seabed, kindOf: (k) => (SPECIES[k] ? SPECIES[k].id : ''), lenOf: (id) => { for (const d of drawn) if (d.id === id) return d.len; return 0; }, seaLook: isle.seaLook, swimmers: isle.swimmers,
};
