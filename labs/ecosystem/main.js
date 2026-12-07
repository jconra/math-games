// THE ECOSYSTEM LAB (a shared tool, not part of either game): a map seen from above where species eat, breed and pass
// on their genes, and the experiment is whether plant eaters and meat eaters can stay in balance. It runs on its own.
// The simulation runs in a background worker (engine.js in worker.js); this page draws what it sends and holds the
// controls. Drag to move the map, wheel or pinch to zoom.
import { makeMenus } from './windows.js';
import { makeView } from './draw.js';
import { makeChart, PLANT_INK } from './charts.js';
import { el, control, group, row, chip, hoverTips } from './ui.js';
import { CONTROLS, settingsWith, getPath, setPath } from './settings.js';
import { TPD, DPY, TPY } from './world.js';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const view = makeView(canvas);

// ---- the run's settings: the defaults, a smaller map on a phone, ?seed= ----
const over = { world: {} };
if (Q.get('seed')) over.seed = +Q.get('seed');
if (phone) { over.world.tall = innerHeight > innerWidth; over.world.w = over.world.tall ? 64 : 96; }
if (Q.get('w')) over.world.w = +Q.get('w');
let S = settingsWith(over);
const get = (k) => getPath(S, k);
let stale = false;   // (a setting that needs a new run has been changed)

// ---- the engine: in a background worker, or on this page with ?worker=0 ----
let post;
if (Q.get('worker') === '0') {
  const { makeEngine } = await import('./engine.js');
  const E = makeEngine((m) => onMsg(m), { budget: 8 });
  post = (m) => E.handle(m);
} else {
  const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  w.onmessage = (e) => onMsg(e.data);
  w.onerror = (e) => window.__oops('The simulation stopped: ' + (e.message || 'could not start'));
  post = (m) => w.postMessage(m);
}

// ---- what the engine has sent ----
const st = { tick: 0, speed: 2, paused: false, rate: 0, light: 1, wet: 1, n: 0, at: 0, layers: [], over: [] };
let H = null;   // the charts' samples so far
function onMsg(m) {
  if (m.type === 'world') {
    view.setWorld(m); S = m.settings;
    H = { n: 0, every: 20, perYear: TPY, plants: [[], [], []] };
    refreshAll();
  } else if (m.type === 'land') {
    view.setLand(m.img);
    const l = document.getElementById('loading'); if (l) l.remove();
  } else if (m.type === 'hist') {
    if (!H || m.from !== H.n) return;
    H.every = m.every; H.perYear = m.perYear; H.n = m.n;
    for (let l = 0; l < 3; l++) for (const v of m.plants[l]) H.plants[l].push(v);
    showCharts();
  } else if (m.type === 'frame') {
    st.tick = m.tick; st.speed = m.speed; st.paused = m.paused; st.rate = m.rate; st.light = m.light; st.wet = m.wet; st.n = m.n; st.at = performance.now();
  }
}
function newRun() { stale = false; st.tick = 0; post({ type: 'start', settings: S }); post({ type: 'speed', v: st.speed }); post({ type: 'pause', on: st.paused }); syncClock(); }

// ---- the strip along the top: pause, speed, the whole map ----
const SPEEDS = [[1, '1×', 'A day in 4 seconds: slow enough to follow one animal.'], [2, '2×', 'A day in 2 seconds, a year in 40.'], [5, '5×', 'A year in 16 seconds.'],
  [20, '20×', 'A year in 4 seconds: 15 years a minute.'], [0, 'Fastest', 'As fast as this machine can run it: many years a minute.']];
const clock = document.getElementById('clock'), clockChips = [];
const pauseB = chip('Pause', 'Stop the clock, or start it again (the space bar does the same).', () => { st.paused = !st.paused; post({ type: 'pause', on: st.paused }); syncClock(); });
clock.append(pauseB);
for (const [v, label, tip] of SPEEDS) { const c = chip(label, tip, () => { st.speed = v; if (st.paused) { st.paused = false; post({ type: 'pause', on: false }); } post({ type: 'speed', v }); syncClock(); }); clock.append(c); clockChips.push([v, c]); }
clock.append(chip('Whole map', 'Fit the whole map on the screen.', () => view.fit()));
function syncClock() { pauseB.textContent = st.paused ? 'Play' : 'Pause'; pauseB.classList.toggle('on', st.paused); clockChips.forEach(([v, c]) => c.classList.toggle('on', v === st.speed)); }

// ---- the windows ----
const MENU = [
  { id: 'pop', label: 'Numbers', title: 'The chart of how many there are of everything, over the years', w: 460 },
  { id: 'run', label: 'Run', title: 'The seed, and starting a new run' },
  { id: 'land', label: 'Land', title: 'The land: plants, water, seasons' },
];
// (the first time: the numbers chart open, bottom left on a wide screen)
try { if (!sessionStorage.getItem('ecosystemlab.windows.v1') && !phone) sessionStorage.setItem('ecosystemlab.windows.v1', JSON.stringify({ open: ['pop'], at: { pop: [8, Math.max(60, innerHeight - 330)] } })); } catch (_) { /* not kept */ }
const menus = makeMenus({ items: MENU, title: 'Ecosystem Lab', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });
const refreshers = {}, builders = {};
function set(k, v) { setPath(S, k, v); }
function changed(k, fresh) { if (fresh) { stale = true; if (refreshers.run) refreshers.run(); } else post({ type: 'set', path: k, value: get(k) }); }
function controls(body, list, open = true) {
  const fns = [];
  for (const it of list) { const [r, s] = control(it, { get, set, changed }); body.append(r); fns.push(s); }
  return () => fns.forEach((f) => f());
}
function build(id) { const body = menus.body(id); if (body.dataset.built) return; body.dataset.built = '1'; builders[id](body); }
function refresh(id) { build(id); if (refreshers[id]) refreshers[id](); }
function refreshAll() { for (const id in refreshers) refreshers[id](); showCharts(); }

let plantChart = null;
builders.pop = (body) => {
  const sec = el('div', 'cw-sec');
  plantChart = makeChart(sec, { title: 'Plants left (out of 100)', height: phone ? 120 : 150, fixedMax: 100, yFmt: (v) => String(Math.round(v)) });
  body.append(sec);
  refreshers.pop = showCharts;
};
function showCharts() {
  if (!H || !menus.isOpen('pop') || !plantChart) return;
  const names = ['Low plants', 'Shrubs', 'High leaves'];
  plantChart.set(names.map((n, l) => ({ id: 'p' + l, name: n, colour: PLANT_INK[l], data: H.plants[l], from: 0 })), { every: H.every, perYear: H.perYear, n: H.n });
}
builders.run = (body) => {
  const sec = el('div', 'cw-sec');
  const seedRow = el('div', 'cw-slider'); seedRow.title = 'The seed decides the land and every roll of the dice: the same seed and settings always give the same run.';
  const seedV = el('input'); seedV.type = 'number'; seedV.min = 1; seedV.step = 1; seedV.setAttribute('aria-label', 'Seed');
  seedV.onchange = () => { S.seed = Math.max(1, Math.floor(+seedV.value || 1)); stale = true; sync(); };
  const dice = chip('New seed', 'Pick another seed at random and start a new run with it.', () => { S.seed = 1 + Math.floor(Math.random() * 99999); newRun(); sync(); });
  seedRow.append(el('span', 'kl-label', 'Seed'), seedV, dice);
  const again = chip('New run', 'Start again from year 1 with this seed and these settings.', () => { newRun(); sync(); });
  const note = el('div', 'cw-note');
  sec.append(seedRow, row(again), note); body.append(sec);
  const sync = () => { seedV.value = S.seed; again.classList.toggle('on', stale); note.textContent = stale ? 'A setting was changed that needs a new run: press New run.' : ''; };
  refreshers.run = sync;
};
builders.land = (body) => {
  const g = group('Plants and seasons'), g2 = group('The map (needs a new run)', false);
  const a = controls(g, CONTROLS.world.items.filter((i) => !i[7])), b = controls(g2, CONTROLS.world.items.filter((i) => i[7]));
  body.append(g, g2); refreshers.land = () => { a(); b(); };
};

// ---- the status line ----
const statusEl = document.getElementById('status');
function showStatus() {
  const year = Math.floor(st.tick / TPY) + 1, day = Math.floor(st.tick / TPD) % DPY + 1, tod = (st.tick % TPD) / TPD;
  const part = tod < 0.25 ? 'morning' : tod < 0.5 ? 'afternoon' : tod < 0.6 ? 'evening' : tod < 0.92 ? 'night' : 'dawn';
  const ypm = st.rate * 60 / TPY;
  statusEl.textContent = 'Year ' + year + ' · day ' + day + ' of ' + DPY + ' · ' + (st.wet > 0.5 ? 'wet' : 'dry') + ' season · ' + part
    + (st.n ? ' · ' + st.n.toLocaleString('en-US') + ' animals' : '')
    + (st.paused ? ' · paused' : ypm >= 0.5 ? ' · ' + (ypm >= 10 ? Math.round(ypm) : ypm.toFixed(1)) + ' years a minute' : '');
}

// ---- the pointer: drag to move, wheel or pinch to zoom ----
const ptrs = new Map(); let moved = 0, pinch = 0;
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); ptrs.set(e.pointerId, [e.clientX, e.clientY]); if (ptrs.size === 1) moved = 0; pinch = 0; });
canvas.addEventListener('pointermove', (e) => {
  const p = ptrs.get(e.pointerId); if (!p) return;
  const dx = e.clientX - p[0], dy = e.clientY - p[1]; p[0] = e.clientX; p[1] = e.clientY;
  if (ptrs.size === 1) { moved += Math.abs(dx) + Math.abs(dy); if (moved > 4) view.pan(dx, dy); }
  else if (ptrs.size === 2) {
    const [a, b] = [...ptrs.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), cx = (a[0] + b[0]) / 2, cy = (a[1] + b[1]) / 2;
    if (pinch) view.zoomAt(cx, cy, d / pinch); pinch = d; view.pan(dx / 2, dy / 2); moved = 99;
  }
});
const up = (e) => { if (!ptrs.has(e.pointerId)) return; ptrs.delete(e.pointerId); pinch = 0; if (moved <= 4 && e.type === 'pointerup') clicked(e.clientX, e.clientY); };
canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); view.zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
addEventListener('keydown', (e) => { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON')) return; if (e.key === ' ') { e.preventDefault(); pauseB.click(); } });
addEventListener('resize', () => { view.resize(); view.clamp(); });
function clicked() { /* picking an animal comes with the animals */ }

// ---- drawing, every frame ----
let frames = 0, drawMs = 0;
function frame() {
  const t0 = performance.now();
  view.draw(st);
  drawMs += (performance.now() - t0 - drawMs) * 0.05; frames++;
  if (frames % 10 === 0) showStatus();
  requestAnimationFrame(frame);
}
hoverTips(); syncClock(); newRun(); requestAnimationFrame(frame);

// (for the rigs that take the pictures and time the lab)
window.ECO = { view, st, menus, post, get S() { return S; }, get H() { return H; }, get drawMs() { return drawMs; }, newRun, set: (k, v) => { set(k, v); changed(k, false); refreshAll(); } };
