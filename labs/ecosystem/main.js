// THE ECOSYSTEM LAB (a shared tool, not part of either game): a map seen from above where species eat, breed and pass
// on their genes, and the experiment is whether plant eaters and meat eaters can stay in balance. It runs on its own.
// The simulation runs in a background worker (engine.js in worker.js); this page draws what it sends and holds the
// controls. Drag to move the map, wheel or pinch to zoom.
import { makeMenus } from './windows.js';
import { makeView, drawBody, skin } from './draw.js';
import { makeChart, PLANT_INK, styleFor, plain } from './charts.js';
import { el, control, group, row, chip, hoverTips } from './ui.js';
import { CONTROLS, settingsWith, getPath, setPath } from './settings.js';
import { TPD, DPY, TPY } from './world.js';
import { TABLE, tableWith, bodyOf } from './costs.js';
import { SPECIES, genesOf, WEAPONS } from './species.js';
import { TRAITS, LOOKS, KINDS, NT, NG, G } from './traits.js';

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
let T = tableWith();   // the cost table as the engine has it
function onMsg(m) {
  if (m.type === 'world') {
    view.setWorld(m); S = m.settings; T = m.table;
    H = { n: 0, every: 20, perYear: TPY, plants: [[], [], []], pop: [], lines: [], traits: [], years: 0 };
    refreshAll();
  } else if (m.type === 'land') {
    view.setLand(m.img);
    const l = document.getElementById('loading'); if (l) l.remove();
  } else if (m.type === 'hist') {
    if (!H || m.from !== H.n) return;
    H.every = m.every; H.perYear = m.perYear; H.n = m.n;
    for (let l = 0; l < 3; l++) for (const v of m.plants[l]) H.plants[l].push(v);
    for (const p of m.pop) { const mine = H.pop[p.id] || (H.pop[p.id] = { from: p.from, data: [] }); for (const v of p.add) mine.data.push(v); }
    H.lines = m.lines; H.years = m.years;
    for (const t of m.traits) { const mine = H.traits[t.id] || (H.traits[t.id] = { from: t.from, rows: [] }); if (t.at === mine.rows.length) for (const r of t.add) mine.rows.push(r); }
    showCharts(); showDeaths(); if (menus.isOpen('tree')) showTree();
  } else if (m.type === 'frame') {
    st.tick = m.tick; st.speed = m.speed; st.paused = m.paused; st.rate = m.rate; st.light = m.light; st.wet = m.wet; st.n = m.n; st.buf = m.buf; st.dead = m.dead; st.nests = m.nests; st.tps = m.tps; st.at = performance.now();
    if (m.news) for (const e of m.news) tell(e);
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
  { id: 'run', label: 'Run', title: 'The seed, starting a new run, and how genes are passed on' },
  { id: 'tree', label: 'Family', title: 'The family tree: every species there has been in this run, and which split from which', w: 420 },
  { id: 'species', label: 'Species', title: 'Each species: what it is, what it eats, what its body costs it' },
  { id: 'costs', label: 'Costs', title: 'The cost table: what every advantage costs' },
  { id: 'land', label: 'Land', title: 'The land: plants, water, seasons' },
  { id: 'balance', label: 'Balance', title: 'The known steadiers of a food web, each a switch or a slider' },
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

let plantChart = null, popChart = null;
const lineName = (l) => l.name;
builders.pop = (body) => {
  const top = el('div', 'cw-sec');
  popChart = makeChart(top, { title: 'How many of each', height: phone ? 150 : 200, alwaysLegend: true });
  body.append(top);
  const sec = el('div', 'cw-sec');
  plantChart = makeChart(sec, { title: 'Plants left (out of 100)', height: phone ? 120 : 150, fixedMax: 100, yFmt: (v) => String(Math.round(v)) });
  body.append(sec);
  const why = group('What they died of', false, 'Every death in this run so far, by cause, for each species.'); deathsEl = el('div', 'cw-sum'); why.append(deathsEl); body.append(why);
  refreshers.pop = showCharts;
};
let deathsEl = null;
const CAUSE_WORDS = ['old age', 'hunger', 'thirst', 'a hunter', 'a fight', 'sickness', 'infected wounds', 'bleeding', 'removed by hand'];
function showDeaths() {
  if (!deathsEl || !H || !deathsEl.parentNode.open) return;
  deathsEl.replaceChildren();
  for (const l of H.lines) {
    const tot = l.deaths.reduce((s, v) => s + v, 0); if (!tot) continue;
    const parts = l.deaths.map((v, i) => [v, CAUSE_WORDS[i]]).filter((p) => p[0] > 0).sort((a, b) => b[0] - a[0]).map((p) => p[1] + ' ' + Math.round(p[0] / tot * 100) + '%');
    const d = el('div'); d.append(el('b', '', l.name + ' (' + tot.toLocaleString('en-US') + '): '), parts.join(', ') + (l.sick ? ' · ' + l.sick + ' sick now' : '')); deathsEl.append(d);
  }
}
function showCharts() {
  if (!H || !menus.isOpen('pop') || !plantChart) return;
  const names = ['Low plants', 'Shrubs', 'High leaves'];
  plantChart.set(names.map((n, l) => ({ id: 'p' + l, name: n, colour: PLANT_INK[l], data: H.plants[l], from: 0 })), { every: H.every, perYear: H.perYear, n: H.n });
  popChart.set(H.lines.filter((l) => H.pop[l.id]).map((l) => ({ id: 'l' + l.id, name: lineName(l), ...styleFor(l.id), data: H.pop[l.id].data, from: H.pop[l.id].from, ended: l.ended >= 0, tip: SPECIES[l.k].like })), { every: H.every, perYear: H.perYear, n: H.n });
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
  const gen = group('Genes', true, 'How the young take after their parents.');
  gen.append(el('div', 'cw-note', 'A young animal takes each of its 36 genes as a mix of its two parents\' (anywhere between them) plus a small random change.'));
  const gsync = controls(gen, CONTROLS.genetics.items); body.append(gen);
  const sync = () => { seedV.value = S.seed; again.classList.toggle('on', stale); note.textContent = stale ? 'A setting was changed that needs a new run: press New run.' : ''; gsync(); };
  refreshers.run = sync;
};
builders.land = (body) => {
  const g = group('Plants and seasons'), g2 = group('The map (needs a new run)', false);
  const a = controls(g, CONTROLS.world.items.filter((i) => !i[7])), b = controls(g2, CONTROLS.world.items.filter((i) => i[7]));
  body.append(g, g2); refreshers.land = () => { a(); b(); };
};

// the cost table: every number the cost rules use, in groups that fold away
builders.costs = (body) => {
  body.append(el('div', 'cw-note', 'No trait is free. Every cost comes from a few shared rules, and every number those rules use is here. Change one and every animal\'s body is worked out again at once; the Species window shows what it does to each.'));
  const fns = [];
  const getT = (k) => T[k], setT = (k, v) => { T[k] = v; }, changedT = (k) => { S.costs[k] = T[k]; post({ type: 'cost', key: k, value: T[k] }); if (refreshers.species && menus.isOpen('species')) refreshers.species(); };
  for (const g of TABLE) {
    const d = group(g.label, false, g.tip);
    for (const it of g.items) {
      const dec = it[4] >= 1 ? 0 : it[4] >= 0.1 ? 1 : it[4] >= 0.01 ? 2 : 3;
      const [r, sy] = control([it[0], it[5], it[2], it[3], it[4], it[6] + ' (To start with: ' + it[1] + '.)', (v) => (+v).toFixed(dec)], { get: getT, set: setT, changed: changedT });
      d.append(r); fns.push(sy);
    }
    body.append(d);
  }
  const back = chip('Back to the starting numbers', 'Put every number in the table back as it was.', () => { for (const g of TABLE) for (const it of g.items) if (T[it[0]] !== it[1]) { T[it[0]] = it[1]; delete S.costs[it[0]]; post({ type: 'cost', key: it[0], value: it[1] }); } refresh('costs'); if (refreshers.species) refreshers.species(); });
  body.append(row(back));
  refreshers.costs = () => fns.forEach((f) => f());
};
// the species: what each is, and what its body costs it by the table as it stands
const num = (v) => v >= 100 ? Math.round(v).toLocaleString('en-US') : v >= 10 ? v.toFixed(0) : v >= 1 ? v.toFixed(1) : v.toFixed(2);
function sheetOf(sp) {
  const b = bodyOf(genesOf(sp), T), foods = { low: 'low plants', shrub: 'shrubs', high: 'high leaves', insects: 'insects', fish: 'fish', carrion: 'carcasses', meat: 'animals it kills', eggs: 'eggs' };
  const eats = Object.keys(sp.eats).sort((a, c) => sp.eats[c] - sp.eats[a]).map((f) => foods[f]).join(', '), more = Object.keys(sp.stretch).map((f) => foods[f]).join(', ');
  return 'Grown, it weighs ' + num(b.adult) + ' kg (a hatchling ' + num(b.clutch.each) + ' kg). At rest it burns ' + num(b.rest) + ' food a day, and ' + num(b.walkDay) + ' more if it walks all day; flat out it burns '
    + num(b.sprintStep / (b.rest / TPD)) + ' times its resting rate. Top speed ' + Math.round(b.kmh) + ' km/h. It grows up in ' + b.growYears.toFixed(1) + ' years and lives about ' + Math.round(b.lifeYears) + '. It lays ' + b.clutch.n + ' eggs at a time. '
    + 'Full reserves last it ' + num(b.reserves / (b.rest + b.walkDay)) + ' days without food. It keeps ' + Math.round(b.attention * 100) + '% of its feeding time (the rest goes on watching, listening and sniffing). '
    + 'Eats: ' + eats + (more ? '; with a wider diet also ' + more : '') + '. Weapon: ' + WEAPONS[sp.weapon].name + '.';
}
function traitBars(g) {
  const box = el('div', 'tb');
  for (const kind of KINDS) {
    box.append(el('div', 'tb-kind', kind));
    TRAITS.forEach((t, i) => { if (t[2] !== kind) return; const r = el('div', 'tb-row'); r.title = t[1] + '. Gives: ' + t[3] + ' Costs: ' + t[4]; const bar = el('span', 'tb-bar'), fill = el('i'); fill.style.width = Math.round(g[i] * 100) + '%'; bar.append(fill); r.append(el('span', 'tb-name', t[1]), bar, el('span', 'tb-v', String(Math.round(g[i] * 100)))); box.append(r); });
  }
  return box;
}
builders.species = (body) => {
  const sheets = [];
  body.append(el('div', 'cw-note', 'A species is a starting value for each of the 29 traits, a diet, a weapon and a look. Every number below comes from those traits through the cost table.'));
  for (const sp of SPECIES) {
    const d = group(sp.name, false, sp.like + '. ' + sp.way); d.dataset.sp = sp.id;
    const sum = d.querySelector('summary'), count = el('span', 'sp-n'); sum.append(count);
    const text = el('div', 'cw-sum');
    d.append(el('div', 'cw-note', 'Like ' + sp.like.replace(/^an? /, (m) => m) + '. ' + sp.way), text, traitBars(sp.g));
    body.append(d); sheets.push([sp, text, count, d]);
  }
  refreshers.species = () => { for (const [sp, text, count] of sheets) { text.textContent = sheetOf(sp); const on = S.species[sp.id] && S.species[sp.id].on; count.textContent = on ? 'in this run' : 'not in this run'; count.classList.toggle('on', !!on); } };
};

builders.balance = (body) => {
  const sec = el('div', 'cw-sec');
  sec.append(el('div', 'cw-note', 'Left alone, hunters and hunted swing in booms and crashes and often one dies out. These are the known steadiers. Switch one off and watch what the chart does.'));
  const a = controls(sec, CONTROLS.balance.items);
  const more = el('div', 'cw-sec'); more.append(el('div', 'cw-h', 'The other steadiers'));
  const b = controls(more, CONTROLS.world.items.filter((i) => ['world.plants', 'world.seasons', 'world.rainMove'].includes(i[0])));
  more.append(el('div', 'cw-note', 'Plants as the limit, and seasons with moving rains, are also in the Land window. Many species: add more in the Species window.'));
  body.append(sec, more); refreshers.balance = () => { a(); b(); };
};

// the family tree: every species of this run as a row (its average animal drawn from its average genes, its name, how
// many are alive) with a bar for the years it has lived; a species that split off sits under its parent, set in
let treeEl = null, treeKey = '';
builders.tree = (body) => {
  body.append(el('div', 'cw-note', 'Every species there has been in this run. A new one appears when two groups of a species, kept apart by the river, by distance or by day and night, have drifted further apart than the gene gap (Run window). Each picture is the species\' average animal, drawn from its average genes. Press a name to change it.'));
  treeEl = el('div', 'tree'); body.append(treeEl); refreshers.tree = () => { treeKey = ''; showTree(); };
};
function portrait(cv, l) {
  const t = H.traits[l.id], row = t && t.rows.length ? t.rows[t.rows.length - 1] : null, c = cv.getContext('2d'), dpr = Math.min(2, devicePixelRatio || 1);
  cv.width = 76 * dpr; cv.height = 34 * dpr; c.setTransform(dpr, 0, 0, dpr, 38 * dpr, 17 * dpr); if (!row) return;
  const sat = 0.3 + 0.6 * row[G.display] - 0.25 * row[G.camouflage];
  drawBody(c, 66, SPECIES[l.k], Math.max(row[G.neck], row[G.reach] * 0.9), row[G.legs], row[G.tail], row[G.head], 0.5 * row[G.armour] + 0.25 * row[G.fat], row[G.pattern], skin(row[G.hue], row[G.light], sat), skin(row[G.hue], row[G.light], sat, -1), skin(row[G.hue] + 0.06, row[G.light], sat + 0.3, 1), 0, false);
}
function showTree() {
  if (!treeEl || !H) return;
  const yearNow = st.tick / TPY, order = [], walk = (id, depth) => { order.push([H.lines[id], depth]); for (const l of H.lines) if (l.parent === id) walk(l.id, depth + 1); };
  for (const l of H.lines) if (l.parent < 0) walk(l.id, 0);
  const key = order.map(([l]) => l.id + l.name + (l.ended >= 0)).join('|') + '|' + Math.floor(yearNow);
  if (key !== treeKey) {
    treeKey = key; treeEl.replaceChildren();
    for (const [l, depth] of order) {
      const r = el('div', 'tree-row'); r.style.marginLeft = depth * 14 + 'px'; r.dataset.id = l.id;
      const cv = el('canvas', 'tree-pic'), nm = el('button', 'tree-name', l.name), info = el('span', 'tree-n'), bar = el('div', 'tree-bar'), fill = el('i');
      nm.title = (l.parent >= 0 ? 'Split from the ' + H.lines[l.parent].name + ' in year ' + (Math.floor(l.born / TPY) + 1) + (l.why ? ', ' + l.why : '') + '. ' : 'One of the species this run started with. ') + 'Press to rename it.';
      nm.onclick = () => { const v = prompt('A new name for the ' + l.name + ':', l.name); if (v && v.trim()) post({ type: 'rename', id: l.id, name: v.trim() }); };
      const key2 = el('span', 'ch-key'), sty = styleFor(l.id); key2.style.borderTopColor = sty.colour; key2.style.borderTopStyle = sty.dash.length ? (sty.dash[0] < 4 ? 'dotted' : 'dashed') : 'solid';
      bar.append(fill); bar.title = 'From year ' + (Math.floor(l.born / TPY) + 1) + (l.ended >= 0 ? ' to year ' + (Math.floor(l.ended / TPY) + 1) + ', when the last one died.' : ' to now.');
      const top = el('div', 'tree-top'); top.append(cv, key2, nm, info); r.append(top, bar); treeEl.append(r);
      portrait(cv, l);
    }
  }
  // (the numbers and the bars move every time; the rows are rebuilt only when the list changes)
  for (const r of treeEl.children) {
    const l = H.lines[+r.dataset.id], info = r.querySelector('.tree-n'), fill = r.querySelector('.tree-bar i'), span = Math.max(1, yearNow);
    info.textContent = l.ended >= 0 ? 'died out, year ' + (Math.floor(l.ended / TPY) + 1) : l.n.toLocaleString('en-US') + ' alive';
    fill.style.marginLeft = (l.born / TPY / span * 100).toFixed(1) + '%'; fill.style.width = (((l.ended >= 0 ? l.ended : st.tick) - l.born) / TPY / span * 100).toFixed(1) + '%';
    fill.style.background = styleFor(l.id).colour; fill.style.opacity = l.ended >= 0 ? 0.35 : 1;
  }
}

// ---- the news: the last few things worth telling, bottom left, fading after a few seconds ----
const newsEl = document.getElementById('news');
function tell(e) {
  const d = el('div', '', 'Year ' + (Math.floor(e.tick / TPY) + 1) + ': ' + e.text); newsEl.append(d);
  while (newsEl.childElementCount > 4) newsEl.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 6000); setTimeout(() => d.remove(), 7400);
}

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
// (ECO.focus(i, s): put the i-th animal in the middle of the screen at s pixels a map unit)
const focus = (i, s) => { const b = st.buf; if (!b || i >= st.n) return false; view.cam.s = s; view.cam.x = b[i * 22]; view.cam.y = b[i * 22 + 1]; return true; };
window.ECO = { view, st, menus, post, focus, get S() { return S; }, get H() { return H; }, get drawMs() { return drawMs; }, newRun, set: (k, v) => { set(k, v); changed(k, false); refreshAll(); } };
