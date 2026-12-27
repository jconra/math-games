// THE REAL-TIME ECOSYSTEM LAB (a shared tool, not part of either game), from the Ecosystem Lab: a map seen from above where
// species eat, breed and pass on their genes, run on three clocks so it can run inside the dinosaur game: what you see at real
// speed (1x is real time), the day 48 times faster, the life cycle faster again (world.js). It runs on its own.
// The simulation runs in a background worker (engine.js in worker.js); this page draws what it sends and holds the
// controls. Drag to move the map, wheel or pinch to zoom.
import { formName } from './real.js?v=35';
import { makeMenus } from './windows.js?v=34';
import { makeView, drawBody, skin } from './draw.js?v=39';
import { makeChart, PLANT_INK, styleFor, plain } from './charts.js?v=34';
import { el, control, group, row, chip, hoverTips } from './ui.js?v=34';
import { CONTROLS, DEFAULTS, settingsWith, getPath, setPath, clone } from './settings.js?v=37';
import { DOING, STRIDE, CHASE, STALK, FIGHT, kindLen, formCounts, formLine, formShares, formAdult, formLen, formFamily, runK } from './animals.js?v=39';
import { WHY, CAUSES, WHY_TO_COVER, WHY_LIE_LOW, WHY_LIE_UP, WHY_TO_LIE, WHY_SLIP_AWAY, WHY_LEAVE, WHY_SPREAD, WHY_LEAVE_BODY, WHY_WARY, WHY_JOIN, WHY_EDGE, WHY_HERD_GO, WHY_DARE_LEAVE, WHY_DARE_STAY, WHY_HERD_FOLLOW, WHY_GROUP_UP, WHY_PACK_FIRST, WHY_PACK_WATER, WHY_PACK_BODY, WHY_PACK_WAIT, WHY_PACK_DRINK, WHY_FLED_BACK, WHY_PACK_SHOW, WHY_GAVE_PACK, WHY_TURN_PACK, WHY_LEAVE_TWO, WHY_WITH_SIB, WHY_GATHER, WHY_GATHER_JOIN, WHY_DRIVE, WHY_CATCH, WHY_WADE_IN, WHY_IN_WATER, WHY_BY_WATER, WHY_TOO_DEEP, WHY_COME_OUT, packWords } from './behaviour.js?v=39';
// (round ten: running for cover and lying low are shown as such, not by the state they use (keeping with the herd, standing))
// (round eighteen: going to lie up, slipping away from raptors, leaving for good, moving apart from a crowd of its kind)
const DOING18 = { [WHY_LIE_UP]: 'lying up', [WHY_TO_LIE]: 'going to lie up', [WHY_SLIP_AWAY]: 'slipping away', [WHY_LEAVE]: 'leaving for good', [WHY_SPREAD]: 'moving apart', [WHY_LEAVE_BODY]: 'leaving the body', [WHY_WARY]: 'moving away from hunters', [WHY_JOIN]: 'looking for its own', [WHY_EDGE]: 'trying the herd\'s edge', [WHY_HERD_GO]: 'going to a herd with young',
  [WHY_DARE_LEAVE]: 'leaving the body: it dares no more', [WHY_DARE_STAY]: 'eating: it dares to', [WHY_HERD_FOLLOW]: 'following the herd', [WHY_GROUP_UP]: 'going back to its pack',
  [WHY_PACK_FIRST]: 'starving: back to its pack first',
  [WHY_PACK_WATER]: 'going to water with its pack', [WHY_PACK_BODY]: 'going to a body with its pack', [WHY_PACK_WAIT]: 'waiting for a pack mate at a body', [WHY_PACK_DRINK]: 'waiting for a pack mate at the water',
  [WHY_FLED_BACK]: 'going back to its pack', [WHY_PACK_SHOW]: 'making a show with its pack', [WHY_GAVE_PACK]: 'giving way to a raptor pack', [WHY_TURN_PACK]: 'turning on a raptor pack', [WHY_LEAVE_TWO]: 'leaving with a brother or sister', [WHY_WITH_SIB]: 'keeping with its brother or sister', [WHY_GATHER]: 'calling its pack to gather for a hunt', [WHY_GATHER_JOIN]: 'gathering for a hunt', [WHY_DRIVE]: 'running at the herd', [WHY_CATCH]: 'going for the one behind',   // (round twenty-six)
  [WHY_WADE_IN]: 'wading in from a hunter', [WHY_IN_WATER]: 'safe in the water', [WHY_BY_WATER]: 'going back to the water', [WHY_TOO_DEEP]: 'stopping at the deep water', [WHY_COME_OUT]: 'coming out of the water' };   // (round twenty-seven)   // (round twenty-two; round twenty-three; round twenty-five)
const doingOf = (state, why) => why === WHY_TO_COVER ? 'running for cover' : why === WHY_LIE_LOW ? 'lying low' : DOING18[why] || DOING[state];
import { TPD, DPY, TPY, DAY_SECS, TICK, setClock } from './world.js?v=36';
import { logCsv } from './runlog.js?v=37';
import { TABLE, tableWith, bodyOf, familyOf, adultMass, meatShare } from './costs.js?v=36';
import { SPECIES, genesOf, WEAPONS } from './species.js?v=37';
import { TRAITS, LOOKS, KINDS, NT, NG, G } from './traits.js?v=34';
import { nameOf, storyLines } from './story.js?v=34';

const Q = new URLSearchParams(location.search);
const phone = matchMedia('(pointer: coarse)').matches && Math.min(innerWidth, innerHeight) < 820;
const canvas = document.getElementById('c');
const view = makeView(canvas);

// ---- the run's settings: the defaults, a smaller map on a phone, ?seed= ----
const over = { world: {} };
if (Q.get('seed')) over.seed = +Q.get('seed');
if (phone) { over.world.tall = innerHeight > innerWidth; over.world.w = over.world.tall ? 64 : 96; }
if (Q.get('w')) over.world.w = +Q.get('w');
if (Q.get('scale')) over.world.scale = Math.max(0.001, Math.min(1, +Q.get('scale')));
if (Q.get('day')) over.clock = { ...(over.clock || {}), dayMin: Math.max(20, Math.min(40, +Q.get('day'))) };
// (round three: ?cost.trees=1 and the like set a cost-table number from the start of the run, for films and checks)
for (const [k, v] of Q) if (k.startsWith('cost.') && isFinite(+v)) { over.costs = over.costs || {}; over.costs[k.slice(5)] = +v; }
// (round eight: ?kind.scavenger=1 starts the run with that kind, =0 without it, for films and checks: the Species window does the same by hand)
for (const [k, v] of Q) if (k.startsWith('kind.') && SPECIES.some((sp) => sp.id === k.slice(5))) { over.species = over.species || {}; over.species[k.slice(5)] = { on: v !== '0' }; }
let S = settingsWith(over);
const get = (k) => getPath(S, k);
let stale = false;   // (a setting that needs a new run has been changed)

// ---- the engine: in a background worker, or on this page with ?worker=0 ----
let post, engineHere = null;   // (with ?worker=0 the engine runs on this page, and a rig can read the run itself through ECO.sim)
if (Q.get('worker') === '0') {
  const { makeEngine } = await import('./engine.js?v=42');
  const E = makeEngine((m) => onMsg(m), { budget: 8 });
  post = (m) => E.handle(m); engineHere = E;
} else {
  const w = new Worker(new URL('./worker.js?v=42', import.meta.url), { type: 'module' });
  w.onmessage = (e) => onMsg(e.data);
  w.onerror = (e) => window.__oops('The simulation stopped: ' + (e.message || 'could not start'));
  post = (m) => w.postMessage(m);
}

// ---- what the engine has sent ----
const st = { tick: 0, speed: Q.get('speed') ? +Q.get('speed') : 1, paused: false, rate: 0, light: 1, wet: 1, n: 0, at: 0, layers: [], over: [] };
let H = null;   // the charts' samples so far
let T = tableWith();   // the cost table as the engine has it
function onMsg(m) {
  if (m.type === 'world') {
    // (the run's clocks: this page reads them from world.js too)
    if (m.clock) setClock(m.clock.daySecs / 60, m.clock.dpy);
    view.setWorld(m); view.setObstacles(m.obst || null); S = m.settings; T = m.table; card = null; following = false; st.breeding = m.breeding || []; st.bgCounts = null; st.big = []; st.groups = [];
    H = { n: 0, every: TPD / 2, perYear: TPY, plants: [[], [], []], pop: [], lines: [], traits: [], years: 0, log: { cols: [], rows: [] } };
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
    if (m.log) { if (m.log.cols) H.log.cols = m.log.cols; if (m.log.at === H.log.rows.length) for (const r of m.log.add) H.log.rows.push(r); }
    showCharts(); showDeaths(); showAction(); if (menus.isOpen('tree')) showTree(); if (menus.isOpen('traits')) showTraits(); if (menus.isOpen('log')) showLog();
  } else if (m.type === 'groups') { st.big = m.big; st.groups = m.groups; st.bgCounts = m.breeding; if (menus.isOpen('stories')) showStories();
  } else if (m.type === 'bench') { if (benchDone) benchDone(m);
  } else if (m.type === 'frame') {
    if (st.paused !== m.paused || st.speed !== m.speed) { st.paused = m.paused; st.speed = m.speed; syncClock(); }
    st.tick = m.tick; st.speed = m.speed; st.paused = m.paused; st.rate = m.rate; st.light = m.light; st.wet = m.wet; st.n = m.n; st.buf = m.buf; st.dead = m.dead; st.nests = m.nests; st.tps = m.tps; st.at = performance.now();
    // (DINO SOUND 2: the drawing clock hears of each frame; the animals' stretches are kept a few frames back)
    { const tNow = view.simNow(), cr = view.clock.frame(m, st.at); view.tracks.take(m.buf, m.n, m.tick, tNow); if (cr === 'start' || cr === 'jump') view.tracks.forget(); }
    st.grounds = m.grounds; if (m.calls && m.calls.length && mapView.calls) { const now = performance.now(); for (let o = 0; o < m.calls.length; o += 6) rings.push([m.calls[o], m.calls[o + 1], m.calls[o + 2], m.calls[o + 3], m.calls[o + 4], now]); if (rings.length > 160) rings.splice(0, rings.length - 160); }
    if (m.news) for (const e of m.news) tell(e);
    if (m.card) { card = m.card; showCard(); }
    track();
  }
}
function newRun() { stale = false; st.tick = 0; post({ type: 'start', settings: S }); post({ type: 'view', scent: view.colourBy === 'scent' }); post({ type: 'speed', v: st.speed }); post({ type: 'pause', on: st.paused }); syncClock(); }

// ---- the strip along the top: pause, speed, the whole map ----
// (the real-time lab: 1x is real time; every value is the same at any speed, only the run's clock goes faster against the wall's)
const SPEEDS = [[1, '1×', 'Real time: a walk, a chase, a bite and a drink take their real seconds; a day lasts its full length (30 minutes at the defaults).'], [10, '10×', 'Ten times real: a day in 3 minutes.'], [60, '60×', 'Sixty times real: a day in 30 seconds.'],
  [600, '600×', 'Six hundred times real: a day in 3 seconds, a year of 4 days in 12 seconds.'], [0, 'Fastest', 'As fast as this machine can run it.']];
const clock = document.getElementById('clock'), clockChips = [];
const pauseB = chip('Pause', 'Stop the clock, or start it again (the space bar does the same).', () => { st.paused = !st.paused; post({ type: 'pause', on: st.paused }); syncClock(); });
clock.append(pauseB);
for (const [v, label, tip] of SPEEDS) { const c = chip(label, tip, () => { st.speed = v; if (st.paused) { st.paused = false; post({ type: 'pause', on: false }); } post({ type: 'speed', v }); syncClock(); }); clock.append(c); clockChips.push([v, c]); }
clock.append(chip('Whole map', 'Fit the whole map on the screen (and stop following an animal).', () => { following = false; view.fit(); }));
// (TRUE SIZE: the game's maker asked "are the icons blown up?" Off, animals far out are drawn bigger so they can be seen; on, every
// animal is drawn at its real length at any zoom. The 1 km bar at the bottom left shows the scale either way)
const trueB = chip('True size', 'Draw every animal at its real length however far out you zoom (a grown tyrant is 12 m: a speck on the whole island). Off: far out they are drawn bigger so they can be seen. The bar at the bottom left is 1 km (or 100 m, 10 m close up).', () => { view.trueSize = !view.trueSize; trueB.classList.toggle('on', view.trueSize); });
if (Q.get('true') === '1') { view.trueSize = true; trueB.classList.add('on'); }
clock.append(trueB);
// how the animals are coloured, and a way straight to the action
const COLOURS = [['skin', 'own skin', 'Each animal in its own skin colour, from its genes: this is what shows a group drifting apart.'], ['species', 'species', 'Each animal in its species\' colour from the charts; the real species inside a kind (a duck-bill herd\'s Parasaurolophus, Corythosaurus, Edmontosaurus and Ouranosaurus) in lighter and darker shades of it.'],
  ['doing', 'what it is doing', 'Green eating, blue drinking, violet resting, yellow fleeing, orange stalking, red chasing or fighting, pink mating, teal with its herd or mother.'],
  ['hunger', 'hunger', 'Green well fed, through yellow, to red starving.'], ['health', 'health', 'Green sound, through yellow, to red badly hurt or sick.'],
  ['scent', 'scent', 'The land goes dark and shows the scent on the ground: pale yellow where plant eaters have passed (brightest where a herd has just been), red where hunters have. Trails fade within a day. Watch a hungry hunter walk up a yellow trail.']];
const colourB = chip('', '', () => { const i = (COLOURS.findIndex((c) => c[0] === view.colourBy) + 1) % COLOURS.length; view.colourBy = COLOURS[i][0]; post({ type: 'view', scent: view.colourBy === 'scent' }); syncColour(); });
function syncColour() { const c = COLOURS.find((x) => x[0] === view.colourBy); colourB.textContent = 'Colours: ' + c[1]; colourB.title = c[2] + ' Press for the next way of colouring.'; }
clock.append(colourB, chip('Watch a hunt', 'Jump to a hunter that is chasing or stalking right now and follow it (if none is, to a hunter).', watchHunt));
view.lineStyle = (lin) => styleFor(lin).colour; syncColour();
function syncClock() { pauseB.textContent = st.paused ? 'Play' : 'Pause'; pauseB.classList.toggle('on', st.paused); clockChips.forEach(([v, c]) => c.classList.toggle('on', v === st.speed)); if (refreshers.clocks) refreshers.clocks(); }

// ---- the windows ----
const MENU = [
  { id: 'clocks', label: 'Clocks', title: 'The three clocks: what you see at real speed, the day, and the life cycle; the speed' },
  { id: 'pop', label: 'Numbers', title: 'The chart of how many there are of everything, over the years', w: 460 },
  { id: 'run', label: 'Run', title: 'The seed, starting a new run, and how genes are passed on' },
  { id: 'animal', label: 'Animal', title: 'The card of the animal you clicked: its name, what it is doing and why, its needs, its injuries, its family, its herd, its life story, its genes' },
  { id: 'stories', label: 'Stories', title: 'The big animals and the herds and packs, each with a name: press one to follow it and read its story', w: 380 },
  { id: 'traits', label: 'Traits', title: 'A chart of any gene\'s average and spread in each species over the years', w: 460 },
  { id: 'tree', label: 'Family', title: 'The family tree: every species there has been in this run, and which split from which', w: 420 },
  { id: 'species', label: 'Species', title: 'Each species: what it is, what it eats, what its body costs it' },
  { id: 'costs', label: 'Costs', title: 'The cost table: what every advantage costs' },
  { id: 'land', label: 'Land', title: 'The land: plants, water, seasons' },
  { id: 'balance', label: 'Balance', title: 'The known steadiers of a food web, each a switch or a slider' },
  { id: 'hand', label: 'Step in', title: 'Stepping in by hand: feed, add, move or remove animals, start a sickness. Never needed: the lab runs on its own' },
  { id: 'runs', label: 'Runs', title: 'Save this run\'s charts and compare two saved runs side by side', w: 520 },
  { id: 'log', label: 'Run log', title: 'Everything the run writes down each year for each kind: chart any of it, or copy the lot', w: 480 },
];
// (the first time: the numbers chart open, bottom left on a wide screen)
// (the first time on a wide screen: the Clocks window open, placed under the strip along the top)
try { if (!sessionStorage.getItem('ecosystemrt.windows.v1') && !phone && innerWidth >= 720) sessionStorage.setItem('ecosystemrt.windows.v1', JSON.stringify({ open: ['clocks'] })); } catch (_) { /* not kept */ }
const menus = makeMenus({ items: MENU, title: 'Real-time Ecosystem Lab', store: 'ecosystemrt.windows.v1', onOpen: (id, on) => { if (on) refresh(id); }, top: () => document.querySelector('.el-top').getBoundingClientRect().bottom });
const refreshers = {}, builders = {};
function set(k, v) { setPath(S, k, v); }
function changed(k, fresh) { if (fresh) { stale = true; if (refreshers.run) refreshers.run(); if (refreshers.clocks) refreshers.clocks(); } else post({ type: 'set', path: k, value: get(k) }); }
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
  // (round three, the game's maker: "The goal is to make it so there is activity like hunting and fighting over territory and mates,
  // but keep the balance": the action, a day, from the run log)
  const act = group('The action, a day', true, 'For each kind, a day of the game on average over the last year and over the whole run so far: hunts begun and hunts that killed (every pack member counted), the kills it made of young, grown and old animals and how much of its meat came from its own kills; contests over ground (a male driving another off his ground) and over a female, settled at the show (the weaker gave way before a blow) or by fighting; and deaths by cause. From the run log (Run log window), written at the end of each year.');
  actionEl = el('div', 'cw-sum'); act.append(actionEl); body.append(act);
  act.addEventListener('toggle', showAction);
  refreshers.pop = () => { showCharts(); showAction(); };
};
let actionEl = null;
const ACTION_DEATHS = [['a_day_deaths_old_age', 'old age'], ['a_day_deaths_hunter', 'a hunter'], ['a_day_deaths_fight', 'a fight'], ['a_day_deaths_bleeding', 'bleeding'], ['a_day_deaths_hunger', 'hunger'], ['a_day_deaths_thirst', 'thirst'], ['a_day_deaths_infected_wound', 'wounds'], ['a_day_deaths_sickness', 'sickness']];
function showAction() {
  if (!actionEl || !H || !actionEl.parentNode.open) return;
  const C = H.log.cols.map((c) => c[0]), R = H.log.rows, ix = (k) => C.indexOf(k); actionEl.replaceChildren();
  if (!R.length || ix('a_day_hunts') < 0) { actionEl.append(el('div', '', 'Written at the end of the first year.')); return; }
  const last = R[R.length - 1][0], f = (v) => (v >= 10 ? Math.round(v) : v >= 1 ? v.toFixed(1) : v > 0 ? v.toFixed(2) : '0');
  for (const id of [...new Set(R.map((r) => r[1]))]) {
    const rows = R.filter((r) => r[1] === id && r[0] > 0), now = rows.filter((r) => r[0] === last), sp = SPECIES.find((x) => x.id === id); if (!rows.length || !sp) continue;
    const avg = (rs, k) => rs.length ? rs.reduce((t, r) => t + (+r[ix(k)] || 0), 0) / rs.length : 0;
    const both = (k) => f(avg(now, k)) + ' (' + f(avg(rows, k)) + ')';
    const parts = [], any = (...ks) => ks.some((k) => avg(rows, k) > 0);
    if (sp.meat) parts.push('hunts ' + both('a_day_hunts') + ', kills ' + both('a_day_hunt_kills'));
    // (round four: whose kills, by the prey's age, and how much of its meat it caught itself)
    if (sp.meat && ix('a_day_kills_of_old') >= 0) { parts.push('kills it made of young ' + both('a_day_kills_of_young') + ', grown ' + both('a_day_kills_of_grown') + ', old ' + both('a_day_kills_of_old') + '; ' + Math.round(100 * avg(rows, 'own_kill_share')) + '% of its meat from its own kills');
      if (any('a_day_big_hunts')) parts.push('after a lone giant ' + both('a_day_big_hunts') + ', brought down ' + both('a_day_big_kills')); }
    if (any('a_day_ground_won_at_show', 'a_day_ground_won_by_fighting')) parts.push('over ground: at the show ' + both('a_day_ground_won_at_show') + ', fighting ' + both('a_day_ground_won_by_fighting'));
    if (any('a_day_mate_won_at_show', 'a_day_mate_won_by_fighting')) parts.push('over a female: at the show ' + both('a_day_mate_won_at_show') + ', fighting ' + both('a_day_mate_won_by_fighting'));
    if (!any('a_day_ground_won_at_show', 'a_day_ground_won_by_fighting', 'a_day_mate_won_at_show', 'a_day_mate_won_by_fighting')) parts.push('no contests');
    const dd = ACTION_DEATHS.map(([k, w]) => [avg(rows, k), w]).filter((p) => p[0] > 0.005).sort((a, b) => b[0] - a[0]).map((p) => p[1] + ' ' + f(p[0]));
    parts.push('deaths ' + (dd.join(', ') || 'none'));
    const d = el('div'); d.append(el('b', '', sp.name + ': '), parts.join('; ')); actionEl.append(d);
  }
  actionEl.append(el('div', 'cw-note', 'A day of the game, year ' + last + ' (the whole run in brackets; deaths over the whole run).'));
}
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
// THE CLOCKS WINDOW (the real-time lab): the speed, the day's length, the year's, and what they make of the life cycle
builders.clocks = (body) => {
  const sp = group('Speed', true, 'How fast the run\'s clock goes against the wall clock. Every value is the same at any speed: a run at 600x is the same run as at 1x, only sooner.');
  const chips = SPEEDS.map(([v, label, tip]) => { const c = chip(label === '1×' ? '1× real time' : label, tip, () => { st.speed = v; if (st.paused) { st.paused = false; post({ type: 'pause', on: false }); } post({ type: 'speed', v }); syncClock(); syncK(); }); return [v, c]; });
  sp.append(row(...chips.map((p) => p[1])));
  const cl = group('The day and the year (need a new run)', true, 'The day clock and the life clock. A change takes effect with a new run.');
  const csync = controls(cl, CONTROLS.clock.items), again = chip('New run with these clocks', 'Start again from year 1 with this day and year.', () => { newRun(); syncK(); });
  cl.append(row(again));
  const what = group('What the three clocks make of it', true, 'Worked out from the settings above and the cost table.'), note = el('div', 'cw-note'); what.append(note);
  body.append(sp, cl, what);
  const syncK = () => {
    chips.forEach(([v, c]) => c.classList.toggle('on', v === st.speed)); csync(); again.classList.toggle('on', stale);
    const dm = S.clock.dayMin, dpy = S.clock.dpy, mult = 1440 / dm, yearH = dm * dpy / 60, hrs = (y) => { const h = y * yearH; return h >= 2 ? h.toFixed(1) + ' hours' : Math.round(h * 60) + ' minutes'; };
    const lines = ['SEEN, real time: walking, running, a strike, a bite and a drink take their real seconds. A tyrant walks about 1.3 m a second (4.6 km/h); at 1x a chase lasts as long as a real one.',
      'DAY: a day lasts ' + dm + ' minutes, so hunger, thirst, tiredness, plants growing back, rot and scent run ' + Math.round(mult) + ' times faster than real. Each mouthful, gulp and metre walked counts ' + Math.round(mult) + ' times, so a grazer still eats for most of its day and a tyrant that walks all day pays what a real one would. In a whole day of walking a tyrant covers about ' + (1.28 * dm * 60 / 1000).toFixed(1) + ' km.',
      'LIFE: a year is ' + dpy + ' days, ' + (yearH >= 1 ? yearH.toFixed(1) + ' hours' : Math.round(yearH * 60) + ' minutes') + ': a wet half and a dry half' + (S.world.seasons > 0 ? '' : ' (in the happy world the dry season is as green as the wet: the Seasons setting in the Land window turns it on)') + '. Breeding is once a year at the rains.'];
    const kinds = ['tyrant', 'horned', 'duckbill', 'domehead', 'raptor', 'runner'].map((id) => SPECIES.find((s) => s.id === id)).filter(Boolean);
    for (const s of kinds) { const b = bodyOf(genesOf(s), T); lines.push('A ' + s.name.toLowerCase() + ' grows up in ' + hrs(b.growYears) + ' and lives about ' + hrs(b.lifeYears) + ' (' + b.lifeYears.toFixed(1) + ' years).'); }
    note.replaceChildren(...lines.map((t) => el('p', '', t)));
  };
  refreshers.clocks = syncK;
};
builders.run = (body) => {
  const sec = el('div', 'cw-sec');
  const seedRow = el('div', 'cw-slider'); seedRow.title = 'The seed decides the land and every roll of the dice: the same seed and settings always give the same run.';
  const seedV = el('input'); seedV.type = 'number'; seedV.min = 1; seedV.step = 1; seedV.setAttribute('aria-label', 'Seed');
  seedV.onchange = () => { S.seed = Math.max(1, Math.floor(+seedV.value || 1)); stale = true; sync(); };
  const dice = chip('New seed', 'Pick another seed at random and start a new run with it.', () => { S.seed = 1 + Math.floor(Math.random() * 99999); newRun(); sync(); });
  seedRow.append(el('span', 'kl-label', 'Seed'), seedV, dice);
  const again = chip('New run', 'Start again from year 1 with this seed and these settings.', () => { newRun(); sync(); });
  const note = el('div', 'cw-note');
  // (THE SCALE, round six: how many animals the land feeds; a quarter is calmer to watch, a twelfth is "a handful of big dinosaurs")
  const scaleSync = controls(sec, CONTROLS.world.items.filter((i) => i[0] === 'world.scale'));
  sec.append(seedRow, row(again), note); body.append(sec);
  // ready-made starts: a few whole sets of settings to begin an experiment from
  const startsG = group('Ready-made starts', true, 'Each starts a new run with its own settings.');
  const STARTS = [['As it comes', 'The six starting species with every steadier on.', {}],
    ['The first four', 'Only round one\'s four: Runner, Three-horn, Raptor, Tyrant. The tyrant seldom lasts on these alone.', { species: { duckbill: { on: false }, domehead: { on: false } } }],
    ['No hunters', 'Only the plant eaters: what the plants alone can hold.', { species: { raptor: { on: false }, tyrant: { on: false } } }],
    ['Cut-off banks', 'No river crossings and bigger random changes: the two banks drift apart and new species come sooner.', { world: { fords: 0 }, genetics: { mutation: 0.045, splitDistance: 0.05 } }],
    ['No steadiers', 'Refuges, resting hunters, herds and seasons all off: watch the swings.', { balance: { refuges: false, fullRest: false, herds: false }, world: { seasons: 0, rainMove: 0 } }],
    ['Everything', 'All fifteen species at once, each a family by its weight.', { species: Object.fromEntries(SPECIES.map((sp) => [sp.id, { on: true, n: 0 }])) }]];
  startsG.append(row(...STARTS.map(([label, tip, over2]) => chip(label, tip, () => { const keep = { seed: S.seed, world: { w: S.world.w, tall: S.world.tall } }; S = settingsWith(keep); S = settingsWith({ ...S, ...{} }); const o = clone(over2); S = settingsWith(mergeOver(keep, o)); T = tableWith(S.costs); newRun(); refreshAll(); }))));
  body.append(startsG);
  const gen = group('Genes', true, 'How the young take after their parents.');
  gen.append(el('div', 'cw-note', 'A young animal takes each of its ' + NG + ' genes as a mix of its two parents\' (anywhere between them) plus a small random change.'));
  const gsync = controls(gen, CONTROLS.genetics.items); body.append(gen);
  const keepG = group('These settings (copy to keep; paste and press Use)', false, 'Every setting of this run as text.'), ta = el('textarea'); ta.spellcheck = false; ta.rows = 5;
  keepG.append(ta, row(chip('Copy', 'Copy this run\'s settings as text.', () => { ta.value = JSON.stringify(S); ta.select(); try { navigator.clipboard.writeText(ta.value); } catch (_) { /* selected for a manual copy */ } }),
    chip('Use', 'Start a new run with the settings pasted above.', () => { try { S = settingsWith(JSON.parse(ta.value)); T = tableWith(S.costs); newRun(); refreshAll(); } catch (e) { ta.value = 'Could not read that: ' + e.message; } })));
  body.append(keepG);
  const sync = () => { seedV.value = S.seed; again.classList.toggle('on', stale); note.textContent = stale ? 'A setting was changed that needs a new run: press New run.' : ''; gsync(); scaleSync(); };
  refreshers.run = sync;
};
builders.land = (body) => {
  const g = group('Plants and seasons'), g2 = group('The map (needs a new run)', false), g3 = group('Grounds and calls on the map', true, 'What the males hold, and who is calling. These only change what is drawn.');
  const a = controls(g, CONTROLS.world.items.filter((i) => !i[7])), b = controls(g2, CONTROLS.world.items.filter((i) => i[7]));
  const vopt = { get: (k) => mapView[k], set: (k, v) => { mapView[k] = v; if (k === 'calls' && !v) rings.length = 0; }, changed: () => {} };
  for (const it of [['grounds', 'Males\' grounds', 'toggle', null, null, 'A ring round each ground a male holds, in his kind\'s colour, with his place marked in the middle: the females that mated with him live in it, and he keeps other grown males of his kind off it. A dashed ring is a ground whose male has died: the next male to come to it takes it.'],
    ['breeding', 'Breeding grounds', 'toggle', null, null, 'Each kind\'s breeding grounds, one on each bank: a ring in the kind\'s colour with its name. They are used with "Breeding grounds" on (Costs, Eggs and young); then the ring shows how many grown males and females are at it and how many nests. Chosen when a run starts: by water that lasts the year, in cover for the small kinds, in the open on good feeding for the big herds and the tyrants, the plant eaters away from the hunters\'.'],
    ['calls', 'Calls', 'toggle', null, null, 'Each call as a ring that spreads out as far as the call carries and fades: amber a male holding his ground, pink a male calling for females, pale a warning call from a herd animal that has noticed a hunter. (No sound here; in the game each could be a real call.)']]) { const [r] = control(it, vopt); g3.append(r); }
  body.append(g3, g, g2); refreshers.land = () => { a(); b(); };
};
// (what the map shows of grounds and calls: drawn under the animals and over them)
const mapView = { grounds: false, calls: true, breeding: false }, rings = [];
// (the watched animal's carcass passed over for danger: a red ring on it, so what it weighed can be seen)
st.over.push((ctx, V) => {
  if (!card || !card.avoid || !card.alive) return; const [sx, sy] = V.toScreen(card.avoid.x, card.avoid.y), r = Math.max(10, 18 * V.cam.s);
  ctx.save(); ctx.strokeStyle = 'rgba(240,80,60,0.95)'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.7)'; ctx.strokeText('passed over: danger by it', sx, sy - r - 6); ctx.fillStyle = '#ffd6cf'; ctx.fillText('passed over: danger by it', sx, sy - r - 6); ctx.restore();
});
// (the breeding grounds: a ring and a name for each, with who is at it when the rule is on)
st.layers.push((ctx, V, s) => {
  const B = s.breeding; if (!mapView.breeding || !B || !B.length) return; const cs = V.cam.s, [vw, vh] = V.size;
  B.forEach((g, i) => {
    const [sx, sy] = V.toScreen(g.x, g.y), r = g.r * cs; if (sx + r < -80 || sy + r < -30 || sx - r > vw + 80 || sy - r > vh + 30) return;
    const ln = H && H.lines ? H.lines.find((l) => l.k === g.k && l.parent < 0) : null, ink = ln ? styleFor(ln.id).colour : '#ddd', c = s.bgCounts ? s.bgCounts[i] : null;
    ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.globalAlpha = 0.12; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 0.95; ctx.lineWidth = 2.5; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    ctx.font = '600 12px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    const t = SPECIES[g.k].name + 's', t2 = c ? c[0] + ' m · ' + c[1] + ' f · ' + c[2] + ' nest' + (c[2] === 1 ? '' : 's') : '';
    ctx.strokeText(t, sx, sy - 4); ctx.fillStyle = '#fff'; ctx.fillText(t, sx, sy - 4);
    if (t2) { ctx.font = '11px system-ui, sans-serif'; ctx.strokeText(t2, sx, sy + 10); ctx.fillText(t2, sx, sy + 10); } ctx.restore();
  });
});
const CALL_INK = ['242,186,80', '243,140,190', '235,235,225'];
st.layers.push((ctx, V, s) => {
  const G = s.grounds; if (!mapView.grounds || !G) return; const cs = V.cam.s, [vw, vh] = V.size;
  for (let o = 0; o < G.length; o += 7) {
    const [sx, sy] = V.toScreen(G[o], G[o + 1]), r = G[o + 2] * cs; if (sx + r < 0 || sy + r < 0 || sx - r > vw || sy - r > vh) continue;
    const ink = styleFor(G[o + 3]).colour; ctx.save(); ctx.strokeStyle = ink; ctx.fillStyle = ink; ctx.globalAlpha = 0.09; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.fill();
    ctx.globalAlpha = 0.85; ctx.lineWidth = 2; if (!G[o + 4]) ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.stroke(); ctx.setLineDash([]);
    ctx.globalAlpha = 0.9; ctx.beginPath(); ctx.arc(sx, sy, 3, 0, 6.283); ctx.fill(); ctx.restore();
  }
});
st.over.push((ctx, V) => {
  if (!rings.length) return; const now = performance.now(), cs = V.cam.s; let k = 0;
  for (const c of rings) {
    const age = (now - c[5]) / 1400; if (age >= 1) continue; rings[k++] = c;
    const [sx, sy] = V.toScreen(c[0], c[1]), r = Math.max(4, c[4] * cs * (0.15 + 0.85 * age));
    ctx.strokeStyle = 'rgba(' + CALL_INK[c[3]] + ',' + ((1 - age) * (c[3] === 2 ? 0.45 : 0.85)).toFixed(3) + ')'; ctx.lineWidth = c[3] === 2 ? 1.2 : 2.2; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 6.283); ctx.stroke();
  }
  rings.length = k;
});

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
// (a span of the life clock, in years, as real time at this run's clocks)
function span(years) { const s = years * DPY * DAY_SECS; return s >= 7200 ? (s / 3600).toFixed(1) + ' hours' : Math.round(s / 60) + ' minutes'; }
// (its length grown, in metres: animals.js's rule)
const lenOf = (sp, kg) => kindLen(sp, kg, T);   // (round eleven: its kind's real length, animals.js)
function sheetOf(sp) {
  const b = bodyOf(genesOf(sp), T, undefined, sp.meat ? meatShare(T, sp) : false), foods = { low: 'low plants', shrub: 'shrubs', high: 'high leaves', insects: 'insects', fish: 'fish', carrion: 'carcasses', meat: 'animals it kills', eggs: 'eggs' };
  const eats = Object.keys(sp.eats).sort((a, c) => sp.eats[c] - sp.eats[a]).map((f) => foods[f]).join(', '), more = Object.keys(sp.stretch).map((f) => foods[f]).join(', ');
  return 'Grown, it weighs ' + num(b.adult) + ' kg and is about ' + num(lenOf(sp, b.adult)) + ' m long (a hatchling ' + num(b.clutch.each) + ' kg). At rest it burns ' + num(b.rest) + ' kcal a day, and ' + num(b.walkDay) + ' more if it walks all day; running flat out it burns '
    + num(1 + b.sprintSec / (b.rest / DAY_SECS)) + ' times what it burns at rest. It walks at ' + b.walk.toFixed(2) + ' m a second (' + (b.walk * 3.6).toFixed(1) + ' km/h); top speed ' + Math.round(b.kmh * runK(T, sp)) + ' km/h. It needs about ' + num(b.litres) + ' litres of water a day. It grows up in ' + b.growYears.toFixed(2) + ' years (' + span(b.growYears) + ') and lives about ' + b.lifeYears.toFixed(1) + ' (' + span(b.lifeYears) + '). It lays ' + b.clutch.n + ' eggs at a time. '
    + 'Full reserves last it ' + num(b.reserves / (b.rest + b.walkDay)) + ' days without food. It keeps ' + Math.round(b.attention * 100) + '% of its feeding time (the rest goes on watching, listening and sniffing). '
    + 'Eats: ' + eats + (more ? '; with a wider diet also ' + more : '') + '. Weapon: ' + WEAPONS[sp.weapon].name + '.' + formsSheet(sp);
}
// (round sixteen: a kind of several species, with "Each species lives by its own weight and speed": each species' own grown numbers)
function formsSheet(sp) {
  const k = SPECIES.indexOf(sp); if (!sp.forms || sp.forms.length < 2 || !formShares(T, k, 0)) return '';
  const g = genesOf(sp), meat = sp.meat ? meatShare(T, sp) : false;
  return ' Its species, each by its own real weight and length: ' + sp.forms.map(([name], f) => { const s = formShares(T, k, f), kg = formAdult(sp, f, T), b = bodyOf(g, T, kg, meat);
    return formName(name) + ' ' + num(kg) + ' kg, ' + num(formLen(sp, f, kg, T)) + ' m, top speed ' + Math.round(b.kmh * s[1] * runK(T, sp)) + ' km/h, ' + num(b.rest) + ' kcal a day at rest'; }).join('; ') + '.';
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
  body.append(el('div', 'cw-note', 'A species is a starting value for each of the ' + NT + ' traits, a diet, a weapon and a look. Every number below comes from those traits through the cost table.'));
  for (const sp of SPECIES) {
    const d = group(sp.name, false, sp.like + '. ' + sp.way); d.dataset.sp = sp.id;
    const sum = d.querySelector('summary'), count = el('span', 'sp-n'); sum.append(count);
    const text = el('div', 'cw-sum');
    const bars = traitBars(sp.g);
    d.append(el('div', 'cw-note', 'Like ' + sp.like + '. ' + sp.way), text);
    const k = SPECIES.indexOf(sp);
    const starts = chip('', 'Whether a new run starts with this species (press New run in the Run window to use it).', () => { S.species[sp.id].on = !S.species[sp.id].on; stale = true; if (refreshers.run) refreshers.run(); refreshers.species(); });
    const nRow = control(['species.' + sp.id + '.n', 'Starts with', 0, 60, 1, 'How many of them a new run starts with, and its usual number for the balancing hands. 0: its family by the family rule (Costs, How many: big kinds have smaller families).', (v) => +v > 0 ? String(Math.round(v)) : 'family (' + familyOf(adultMass(genesOf(sp), T), T) + ')', true], { get, set, changed });
    d.append(row(chip('Add 30 now', 'Put 30 of them into this run now, in a herd or two somewhere on the map. (The Step in window can put them exactly where you click.)', () => post({ type: 'add', k, n: 30 })),
      chip('Remove them all', 'Take every one of them out of this run now.', () => post({ type: 'remove', k })), starts), nRow[0], bars);
    body.append(d); sheets.push([sp, text, count, d, starts, nRow[1]]);
  }
  refreshers.species = () => { for (const [sp, text, count, , starts, syncN] of sheets) {
    text.textContent = sheetOf(sp); const alive = H ? H.lines.filter((l) => SPECIES[l.k] === sp && l.ended < 0).reduce((n, l) => n + l.n, 0) : 0, on = S.species[sp.id].on;
    count.textContent = alive ? alive.toLocaleString('en-US') + ' alive' : 'none in this run'; count.classList.toggle('on', alive > 0);
    starts.textContent = on ? 'A new run starts with it' : 'A new run starts without it'; starts.classList.toggle('on', on); syncN(); } };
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

// ---- an animal's card: who it is, what it needs, what it is doing and WHY, what is wrong with it, its family, its genes ----
let cardEl = null;
builders.animal = (body) => { cardEl = el('div', 'card'); body.append(cardEl); refreshers.animal = showCard; };
const pc = (v) => Math.round(Math.max(0, Math.min(1, v)) * 100);
function meter(name, v, tip, bad) { const r = el('div', 'tb-row'); r.title = tip; const bar = el('span', 'tb-bar' + (bad ? ' bad' : '')), f = el('i'); f.style.width = pc(v) + '%'; bar.append(f); r.append(el('span', 'tb-name', name), bar, el('span', 'tb-v', String(pc(v)))); return r; }
function showCard() {
  if (!cardEl || !menus.isOpen('animal')) return;
  const c = card; cardEl.replaceChildren();
  if (!c) { cardEl.append(el('div', 'cw-note', 'Click an animal on the map to see its card: what it needs, what it is doing and why, what is wrong with it, its family and its genes.')); return; }
  const sp = SPECIES[c.k], yrs = (v) => v.toFixed(v < 1 ? 2 : 1) + ' years (' + span(v) + ')';
  const head = el('div', 'card-head'); head.append(el('b', '', nameOf(c.id) + ', ' + (/^[AEIOU]/.test(c.name) ? 'an ' : 'a ') + c.name + (c.form ? ' (' + formName(c.form) + ')' : '')), ' #' + c.id, ' · ' + (c.sex ? 'female' : 'male') + ' · ' + yrs(c.age) + ' old' + (c.grow < 1 ? ' (' + pc(c.grow) + '% grown)' : '') + ' · ' + (c.kg >= 100 ? Math.round(c.kg).toLocaleString('en-US') : c.kg.toFixed(1)) + ' kg'); cardEl.append(head);
  // (round five, "The very old fail": an animal in its last days, failing; a hunter will usually take it first)
  // (round six, "No death of old age": past its failing days it lives on at its weakest until something kills it)
  if (c.alive && c.fail > 0) cardEl.append(el('div', 'cw-sum', c.never && c.fail >= 1 ? 'Very old: at its weakest. It will not die of old age: it walks, but can hardly run or fight, and lives on until something kills it.' : 'Very old: its body is failing (' + pc(c.fail) + '% of the way to its ' + (c.never ? 'weakest' : 'end') + '). It runs, fights and lasts out a chase less and less, and a hunter will most likely take it ' + (c.never ? 'soon.' : 'before its time runs out.')));
  if (!c.alive) { cardEl.append(el('div', 'cw-sum', 'It has died, of ' + CAUSES[c.cause] + ', at ' + yrs(c.age) + ' old.')); cardEl.append(storyOf(c, true)); return; }
  const doing = el('div', 'cw-sum'); doing.append(el('b', '', (packWords(c) || doingOf(c.state, c.why)).replace(/^./, (m) => m.toUpperCase())), (c.target ? ' (' + (c.target.young ? 'a young ' : 'a ') + (c.target.form ? formName(c.target.form) : c.target.name) + ', ' + Math.round(c.target.kg) + ' kg)' : '') + ', because ' + WHY[c.why] + '.'); cardEl.append(doing);
  if (c.tame && (c.tame.tame || c.tame.trust > 0)) cardEl.append(el('div', 'cw-note', c.tame.tame ? 'Tame: it trusts people.' : 'It has been fed by people, and trusts them a little (' + pc(c.tame.trust) + ' of 100).'));   // (tame.js: only where a page has told of people feeding it)
  const fol = chip(following ? 'Following' : 'Follow', 'Keep the map centred on this animal.', () => { following = !following; showCard(); }); fol.classList.toggle('on', following);
  cardEl.append(row(fol, chip('Zoom in', 'Go close to it.', () => { view.cam.s = Math.max(view.cam.s, 5); following = true; showCard(); }), chip('Let go', 'Stop watching this animal.', () => watchId(0))));
  const needs = group('Needs', true, 'Each from 0 to 100. The pull of each need when it last chose what to do is in brackets: the strongest wins.');
  const pull = (i) => ' (pull ' + Math.round(Math.min(1.5, c.u[i]) * 100) + ')';
  needs.append(meter('Hunger', 1 - c.energy, 'How empty its reserves are. Full reserves would last it ' + (c.reserveDays / Math.max(0.01, c.energy)).toFixed(1) + ' days at rest.' + pull(2), true), meter('Thirst', 1 - c.water, 'How long since it drank.' + pull(1), true),
    meter('Tiredness', c.tired, 'It needs to rest about a third of each day, most of it when it sees worst.' + pull(3), true), meter('Breath', c.wind, 'What it has left for running.'), meter('Health', c.health, 'Blows, hunger, thirst and sickness take it down; rest and food bring it back.'),
    el('div', 'cw-note', 'Fear' + pull(0).replace(/[()]/g, '') + ' · urge to mate' + pull(4).replace(/[()]/g, '') + ' · ' + c.len.toFixed(1) + ' m long · walks ' + c.walkKmh.toFixed(1) + ' km/h, top speed now ' + Math.round(c.kmh) + ' km/h · burns ' + Math.round(c.restDay).toLocaleString('en-US') + ' kcal a day at rest · its step now ' + (c.step >= 1 ? Math.round(c.step) : c.step) + ' s' + (c.herd ? ' · ' + c.herd + ' of its kind near' : ' · alone')));
  cardEl.append(needs);
  // (round sixteen, "Each species lives by its own weight and speed": this animal's own grown weight and top speed against its species' usual)
  if (c.body && c.form) { const b = c.body, kg = (v) => (v >= 100 ? Math.round(v).toLocaleString('en-US') : v.toFixed(v < 10 ? 1 : 0)) + ' kg', d = Math.round((b.adult / b.usual - 1) * 100);
    const o = el('div', 'cw-note', 'Its own body: grown, ' + kg(b.adult) + ' and up to ' + Math.round(b.kmh) + ' km/h; ' + (/^[AEIOU]/.test(formName(c.form)) ? 'an ' : 'a ') + formName(c.form) + ' is usually ' + kg(b.usual) + ' and ' + Math.round(b.usualKmh) + ' km/h' + (d ? ' (this one ' + Math.abs(d) + '% ' + (d > 0 ? 'heavier' : 'lighter') + ', from its genes)' : '') + '.');
    o.title = 'Each species lives by its own real weight and length, and from them its food, strength and speed (Costs, "Species inside a kind"). Each animal is a little different from its species: its genes, from its parents.'; cardEl.append(o); }
  const h = c.hurt, ills = [];
  if (h.bleed) ills.push('a bleeding wound'); if (h.leg > 0) ills.push('a broken leg (about ' + span(h.leg) + ' to mend): it limps'); if (h.jaw > 0) ills.push('a broken jaw (about ' + span(h.jaw) + '): it can hardly eat');
  if (h.ribs > 0) ills.push('broken ribs (about ' + span(h.ribs) + '): short of breath'); if (h.wound > 0) ills.push('an infected wound (' + (h.wound > 0.6 ? 'bad' : h.wound > 0.3 ? 'worsening' : 'mild') + ')');
  if (h.sick > 0) ills.push('the sickness (about ' + span(h.sick) + ' more)'); if (h.limp) ills.push('a limp for life from a leg that mended badly'); if (h.lost) ills.push('a broken ' + (WEAPONS[sp.weapon].one || 'weapon') + ' that will not regrow');
  if (h.worms > 0.15) ills.push('parasites (' + (h.worms > 0.6 ? 'a heavy load' : h.worms > 0.35 ? 'a middling load' : 'a light load') + ')');
  const ill = el('div', 'cw-note'); ill.textContent = (ills.length ? 'Wrong with it: ' + ills.join('; ') + '.' : 'Nothing wrong with it.') + (h.immune ? ' It has had the sickness and cannot catch it again for a while.' : '') + (h.scars ? ' Old injuries: ' + h.scars + '.' : ''); cardEl.append(ill);
  const f = c.fam, fam = el('div', 'cw-note'); fam.textContent = 'Family: ' + (f.gen === 0 ? 'one of the first of this run' : 'generation ' + f.gen + ', mother #' + f.mom + ', father #' + f.dad) + (f.withMom ? '; still at its mother\'s side' : '')
    + (c.sex ? '; ' + f.kids + ' young hatched' + (f.young ? ', ' + f.young + ' still at her side' : '') + (f.eggs ? '; a nest of ' + f.eggs + ' eggs' : '') + (f.gravid ? '; carrying eggs' + (f.mate ? ' by male #' + f.mate.id + (f.mate.form ? ', a ' + formName(f.mate.form) : '') : '') : '') : '') + (sp.meat ? '; ' + f.kills + ' kills' : '') + '.'; cardEl.append(fam);
  if (f.mom && f.gen > 0) cardEl.append(row(chip('Its mother', 'Watch its mother instead, if she is alive.', () => watchId(f.mom, following))));
  // (its group and its place in it)
  const q = c.grp, place = [], go = [], own = f.own && c.form ? formName(c.form) : '';   // (round fourteen: with species keeping to their own, its group is of its species)
  if (q.holds) { place.push((q.lead ? 'The pack\'s top male: he holds its ground' : 'A leading male: he holds a ground') + ' reaching ' + Math.round(q.holds.r) + ' map units from its middle, with ' + q.holds.females + (own ? ' ' + own : '') + ' female' + (q.holds.females === 1 ? '' : 's') + ' and ' + q.holds.young + ' young in it' + (q.lead ? ', fights for it, and has the first claim on its ready females; female #' + q.lead + ', its biggest, leads where the pack goes' : '')); if (q.lead) go.push(['Its leading female', q.lead]); }
  else if (c.grow >= 1 && !c.sex && q.inGround) { place.push('A pack male: born in the ground of ' + (q.inGround.male ? 'male #' + q.inGround.male : 'a male who has died') + ', he lives in it and hunts with it (packs like wolves)'); if (q.inGround.male) go.push([q.lead ? 'Its top male' : 'Its leading male', q.inGround.male]); }
  else if (c.grow >= 1 && !c.sex && q.kindHolds) place.push(q.landless ? 'A male without a ground' : 'A male looking for ground of his own');
  if (q.partner) { place.push('paired with male #' + q.partner + (own ? ', a ' + own : '') + (q.holds ? ', who shares his ground' : ': they keep together and hunt together')); go.push(['Its partner', q.partner]); }
  if (q.lead && q.lead === c.id) place.push('She leads her pack: its biggest grown female, the one the others keep to and follow');   // (round twenty-four, "The biggest female leads a raptor pack")
  else if (q.lead && !q.holds) { place.push('Its pack follows female #' + q.lead + ', its biggest'); go.push(['Its leading female', q.lead]); }
  if (c.sex && c.grow >= 1 && q.inGround) { place.push(q.inGround.male ? 'A female in the group of male #' + q.inGround.male + (own ? ', a ' + own : '') + ' (' + q.inGround.females + ' females in his ground)' : 'A female in a ground whose male has died'); if (q.inGround.male) go.push(['Her male', q.inGround.male]); }
  if (c.grow < 1 && q.fam) place.push('Young of a family group: it stays with ' + (q.fam === f.mom ? 'its mother' : 'a female of the group (#' + q.fam + ')') + ' and feeds where she feeds until ' + pc(q.until) + '% grown');
  else if (c.grow < 1 && q.inGround) place.push('Young of the group of ' + (q.inGround.male ? 'male #' + q.inGround.male : 'a ground whose male has died'));
  if (q.left && c.grow < 1) place.push('A young male that has left his family to find ground of his own');
  if (!place.length) place.push(c.grow < 1 ? 'Young, on its own' : q.kindHolds || c.sex ? 'Not in any male\'s ground' : 'Its kind holds no ground (its Territory is too low): it lives with the herd');
  const calls = (q.calledAgo >= 0 ? ' It last called ' + (q.calledAgo < 1 ? Math.round(q.calledAgo * 24) + ' hours' : q.calledAgo.toFixed(1) + ' days') + ' ago.' : '') + (q.contestAgo >= 0 && q.contestAgo < 5 ? ' It was in a contest ' + (q.contestAgo < 1 ? Math.round(q.contestAgo * 24) + ' hours' : q.contestAgo.toFixed(1) + ' days') + ' ago.' : '');
  const grpEl = el('div', 'cw-note'); grpEl.title = 'Who it lives with. Grown males whose Territory is above 0.3 hold grounds; the females that mate with one settle in his ground. In a kind that hunts, the young stay with their mother till nearly grown; the young males then leave, and males without ground pair up.';
  grpEl.textContent = 'Group: ' + place.join('; ') + '.' + calls; cardEl.append(grpEl);
  if (go.length) cardEl.append(row(...go.map(([t, id]) => chip(t, 'Watch it instead.', () => watchId(id, following)))));
  // (round six: the herd or pack it is in, by name, and its life story)
  if (c.group) { const gp = c.group, kind = SPECIES[gp.k], word = groupWord(gp.k), lead = gp.lead === c.id;
    const hEl = el('div', 'cw-note'); hEl.title = 'A herd or pack is three or more of a kind within reach of one another (or of one another\'s neighbours), as last seen' + (gp.form ? ', all of one species ("Species keep to their own" is on: other species of its kind may be close by, in herds of their own)' : '') + '. It is named after its longest-lived member.';
    hEl.textContent = (lead ? 'It leads ' : 'It is in ') + nameOf(gp.lead) + '\'s ' + word + ': ' + gp.n + ' ' + (gp.form ? formName(gp.form) : kind.name.toLowerCase() + 's') + ', ' + gp.young + ' of them young.'; cardEl.append(hEl);
    if (!lead) cardEl.append(row(chip('Its ' + word + '\'s leader', 'Watch ' + nameOf(gp.lead) + ' instead.', () => watchId(gp.lead, following)))); }
  cardEl.append(storyOf(c, storyOpen));
  // (a hunter: its tally of how its carcass trips have paid, and how hard hunger is driving it)
  if (sp.meat && c.hunt) {
    const hu = c.hunt, hEl = el('div', 'cw-note'); hEl.title = 'Every hunter keeps a tally of how its trips to carcasses paid: the food it got against the walk (1 = each filled half its hunger or more after the walk). With "A hunter learns from carcasses" on, the worse they pay, the more it hunts instead. With "Hunger drives the hunt" on, the hungrier it is the readier it is to hunt and the more it risks. Both are in the Costs window, Hunting and fighting.';
    hEl.textContent = 'Hunting: its carcass trips have paid ' + Math.round(hu.pay * 100) + ' of 100 lately' + (hu.trips ? ' (' + hu.trips + ' trip' + (hu.trips === 1 ? '' : 's') + ')' : ' (no trips yet)') + (hu.onTrip ? '; it is on a trip to a carcass now' : '') + (hu.learn > 0 ? '' : ' (it does not lean on it: the rule is off)')
      + '. ' + (hu.hunger > 0 ? (hu.k > 0.02 ? 'Hunger is driving it at ' + Math.round(hu.k * 100) + ' of 100: it settles for slimmer chances, risks more and chases longer' : 'Hunger is not driving it: it is fed enough to rest or scavenge') : 'Hunger driving the hunt is off')
      + (hu.over ? '. It left a carcass to hunt this one' : '') + (c.grow < 1 && hu.help < 1 ? '. Young help hunt from ' + pc(hu.help) + '% grown' + (c.grow >= hu.help ? ': it goes with its mother on her hunts' : ': it is too young yet, and stays back') : '') + '.';
    // (round seven: what it remembers, its ambush, its nights, its longer reach)
    const s7 = [];
    if (hu.mem) s7.push('it remembers ' + hu.mem.spots + ' place' + (hu.mem.spots === 1 ? '' : 's') + ' where it saw prey' + (hu.mem.water ? ' (' + hu.mem.water + ' by the water)' : '') + ', and has searched ' + hu.mem.searched + ' of the land\'s ' + hu.mem.squares + ' squares in the last 20 days');
    if (hu.ambush) s7.push('it is lying in wait where the plant eaters come to drink');
    if (hu.night) s7.push('it hunts by night, when the plant eaters sleep, and sleeps by day');
    if (hu.reach > 1.01) s7.push('on this smaller land it sees, smells and roams ' + hu.reach.toFixed(1) + ' times as far');
    if (s7.length) { const m7 = el('div', 'cw-note'); m7.title = 'Round seven\'s smarter hunters (Costs, "Smarter hunters"): each is its own number there.'; m7.textContent = s7.join('; ').replace(/^./, (m) => m.toUpperCase()) + '.'; cardEl.append(m7); }
    cardEl.append(hEl);
  }
  // (round seven: a plant eater's alarm, keeping near the three-horns, moving off after a kill)
  if (!sp.meat && c.herd7) { const h7 = c.herd7, s7 = [];
    if (h7.off) s7.push('the herd moves off after a kill, and it goes with them');
    if (h7.cycle > 0) s7.push(h7.alarm > 0.33 ? 'hunters have been about: it is alarmed (' + Math.round(Math.min(1, h7.alarm) * 100) + ' of 100) and keeps close to the herd' : 'it has seen few hunters lately: it is calm (alarm ' + Math.round(h7.alarm * 100) + ' of 100) and feeds spread out');
    if (h7.mingle) s7.push(h7.nearArmed ? 'it keeps near the three-horns, who stand and fight' : 'it keeps near the three-horns when it sees them');
    if (s7.length) { const m7 = el('div', 'cw-note'); m7.title = 'Round seven\'s herds and the hunted (Costs, "Herds and the hunted").'; m7.textContent = s7.join('; ').replace(/^./, (m) => m.toUpperCase()) + '.'; cardEl.append(m7); } }
  const genes = group('Its genes', false, 'Its own ' + NT + ' traits and 7 looks, each from 0 to 100. Hover a name for what the trait gives and costs.');
  genes.append(traitBars(c.genes)); const looks = el('div', 'tb'); looks.append(el('div', 'tb-kind', 'Looks'));
  LOOKS.forEach((t, i) => { const r = el('div', 'tb-row'); r.title = t[1] + ': ' + t[2]; const bar = el('span', 'tb-bar'), fl = el('i'); fl.style.width = pc(c.genes[NT + i]) + '%'; bar.append(fl); r.append(el('span', 'tb-name', t[1]), bar, el('span', 'tb-v', String(pc(c.genes[NT + i])))); looks.append(r); });
  genes.append(looks); genes.open = genesOpen; genes.addEventListener('toggle', () => { genesOpen = genes.open; }); cardEl.append(genes);
}
let genesOpen = false, storyOpen = true;
// (its life story: where it hatched, its mates, young, fights, kills and grounds, newest last)
function storyOf(c, open) {
  const d = group('Its story', open, 'The main things that have happened to it, newest last: hatching, mates, clutches and young, fights with other kinds, contests with its own, kills, grounds, and how it died. Each animal keeps its first line and its latest 27.');
  const ln = H && H.lines ? H.lines : [], kindName = (k) => SPECIES[k] ? SPECIES[k].name.toLowerCase() : 'animal', when = (t) => 'year ' + Math.floor(t / TPY + 1) + ', day ' + (Math.floor(t / TPD) % DPY + 1);
  const lines = storyLines(c.story, { kindName, causes: CAUSES, when });
  if (!lines.length) d.append(el('div', 'cw-note', c.fam && c.fam.gen === 0 ? 'One of the animals the run began with; nothing much has happened to it yet.' : 'Nothing yet.'));
  else { const ul = el('div', 'story'); for (const t of lines) ul.append(el('div', 'story-line', t)); d.append(ul); }
  d.addEventListener('toggle', () => { if (c.alive !== false) storyOpen = d.open; });
  return d;
}
// ---- THE STORIES WINDOW (round six): the big animals and the herds and packs, by name; press one to follow it ----
let storiesEl = null;
const groupWord = (k) => SPECIES[k].meat ? (SPECIES[k].g[G.herding] > 0.4 ? 'pack' : 'group') : 'herd';
builders.stories = (body) => { storiesEl = el('div'); body.append(storiesEl); refreshers.stories = showStories; };
function showStories() {
  if (!storiesEl || !menus.isOpen('stories')) return;
  storiesEl.replaceChildren();
  storiesEl.append(el('div', 'cw-note', st.n + ' animals. Press a name to follow it; its card shows its story.'));
  // (round fourteen: the species inside each kind that has several, how many of each now)
  // (round fifteen: with "A room for each species", each species' room (the kind's usual number) and which species started this run)
  const own = !T || T.ownSpecies > 0, room = own && (!T || T.speciesRoom > 0), four = own && T && T.allSpecies > 0, fc = formCounts(st.buf, st.n), inside = group('Species inside the kinds', true, 'Five kinds are each a mix of real species. ' + (own ? 'With "Species keep to their own" on (Costs), each species has its own herds, packs and grounds and mates only with its own kind of animal; a species with none left is gone for good. '
    + (room ? 'With "A room for each species" on, each species has room for young until it reaches its kind\'s usual number, however many of the kind\'s other species there are, so a kind of two species can grow to about twice its number. ' : 'With "A room for each species" off, the whole kind shares one room. ')
    + (four ? 'With "All four species start" on, the duck-bills and the mid hunters start with a pair of every species.' : 'On the island the duck-bills and the mid hunters start with enough animals for two of their four species' + (room ? ': which two turns from run to run (the run\'s number), so over many runs all four start.' : ': the two most common.')) : 'With "Species keep to their own" off (Costs), a kind\'s species are only looks: they live and mate as one.'));
  // (round sixteen: with "Each species lives by its own weight and speed", each species' own usual number, by the family rule on its own weight)
  for (const k in fc) { const d = el('div', 'cw-note'), sp = SPECIES[+k], base = room && T ? (S && S.species[sp.id] && S.species[sp.id].n > 0 ? Math.round(S.species[sp.id].n) : familyOf(adultMass(genesOf(sp), T), T)) * (T.speciesShare > 0 ? T.speciesShare : 1) : 0, own16 = room && T && formShares(T, +k, 0);
    const u = !room || !T ? '' : own16 ? ' (each species\' usual number, by its own weight: ' + sp.forms.map((f, i) => formName(f[0]) + ' ' + +(base * formFamily(T, +k, i)).toFixed(1)).join(', ') + ')' : ' (each species\' usual number: ' + +base.toFixed(1) + ')';
    d.textContent = formLine(+k, fc[k], formName) + u + '.'; inside.append(d); }
  storiesEl.append(inside);
  const big = group('The big hunters (' + (st.big || []).length + ')', true, 'Every tyrant on the map, grown or growing: its name, sex, age and what it is doing. Press one to follow it.');
  if (!(st.big || []).length) big.append(el('div', 'cw-note', 'None alive.'));
  const bigRow = el('div', 'cw-row'); big.append(bigRow);
  for (const b of st.big || []) {
    const t = nameOf(b.id) + ' · ' + (b.sex ? 'F' : 'M') + ' · ' + (b.grow < 1 ? Math.round(b.grow * 100) + '% grown' : b.age.toFixed(1) + ' yrs') + ' · ' + DOING[b.state] + (b.kills ? ' · ' + b.kills + ' kills' : '') + (b.kids ? ' · ' + b.kids + ' young' : '');
    const c = chip(t, 'Follow ' + nameOf(b.id) + ', a ' + SPECIES[b.k].name.toLowerCase() + ', and open its card.', () => { view.cam.s = Math.max(view.cam.s, 3); watchId(b.id, true); }); c.classList.add('long'); c.classList.toggle('on', !!card && card.id === b.id); bigRow.append(c);
  }
  storiesEl.append(big);
  const byKind = new Map(); for (const g of st.groups || []) { if (!byKind.has(g.k)) byKind.set(g.k, []); byKind.get(g.k).push(g); }
  const herds = group('Herds and packs (' + (st.groups || []).length + ')', true, 'Every group of three or more of a kind, named after its longest-lived member, biggest first. Press one to follow its leader.');
  if (!byKind.size) herds.append(el('div', 'cw-note', 'No herds or packs of three or more just now.'));
  for (const [k, L] of byKind) {
    const sp = SPECIES[k], word = groupWord(k); herds.append(el('div', 'tb-kind', sp.name + ' ' + word + 's'));
    const wrap = el('div', 'cw-row');
    for (const g of L.slice(0, 12)) { const c = chip(nameOf(g.lead) + '\'s ' + word + ' · ' + g.n + (g.form ? ' ' + formName(g.form) : '') + (g.young ? ' (' + g.young + ' young)' : ''), 'Follow the ' + word + '\'s leader, ' + nameOf(g.lead) + '.', () => { view.cam.s = Math.max(view.cam.s, 2.2); watchId(g.lead, true); }); c.classList.toggle('on', !!card && card.group && card.group.lead === g.lead); wrap.append(c); }
    if (L.length > 12) wrap.append(el('span', 'cw-note', ' and ' + (L.length - 12) + ' smaller'));
    herds.append(wrap);
  }
  storiesEl.append(herds);
}

// ---- trait charts: any gene's average (the line) and spread (the band) in each species, year by year ----
let traitChart = null, traitGene = 0, traitNote = null;
builders.traits = (body) => {
  const sec = el('div', 'cw-sec'), pickRow = el('div', 'cw-slider'), sel = el('select'); sel.setAttribute('aria-label', 'Which gene'); sel.style.width = 'auto';
  pickRow.title = 'Which gene to chart. The line is each species\' average, the band its spread (most animals fall inside it). A line that climbs or falls is a species changing; lines that part are groups drifting apart.';
  for (const kind of KINDS) { const og = el('optgroup'); og.label = kind; TRAITS.forEach((t, i) => { if (t[2] === kind) { const o = el('option', '', t[1]); o.value = i; og.append(o); } }); sel.append(og); }
  const og = el('optgroup'); og.label = 'Looks'; LOOKS.forEach((t, i) => { const o = el('option', '', t[1]); o.value = NT + i; og.append(o); }); sel.append(og);
  sel.onchange = () => { traitGene = +sel.value; showTraits(true); };
  pickRow.append(el('span', 'kl-label', 'Gene'), sel); traitNote = el('div', 'cw-note');
  sec.append(pickRow, traitNote);
  traitChart = makeChart(sec, { title: 'Average and spread, year by year (0 to 100)', height: phone ? 170 : 220, fixedMax: 100, alwaysLegend: true, log: false, yFmt: (v) => String(Math.round(v)) });
  body.append(sec); refreshers.traits = showTraits;
};
function showTraits(fresh) {
  if (!traitChart || !H || !menus.isOpen('traits')) return;
  const g = traitGene, t = g < NT ? TRAITS[g] : null; traitNote.textContent = t ? 'Gives: ' + t[3] + ' Costs: ' + t[4] : LOOKS[g - NT][2] + ' Looks cost nothing, so they are free to wander.';
  const series = [];
  for (const l of H.lines) { const tr = H.traits[l.id]; if (!tr || !tr.rows.length) continue;
    const data = tr.rows.map((r) => r[g] * 100), sd = tr.rows.map((r) => r[NG + g] * 100);
    series.push({ id: 't' + l.id, name: l.name, ...styleFor(l.id), data, lo: data.map((v, i) => Math.max(0, v - sd[i])), hi: data.map((v, i) => Math.min(100, v + sd[i])), from: tr.from, ended: l.ended >= 0 }); }
  traitChart.set(series, { every: TPY, perYear: TPY, n: Math.max(2, H.years), fresh: fresh === true });
}

// ---- the run log: one row a year for each kind; any column as a chart, and the whole log to copy ----
let logChart = null, logSel = null, logNote = null, logCol = 'n';
const LOG_GROUPS = [['Numbers', /^(n|young|grown|old|eggs|hatched)$/], ['Deaths, by cause and age', /^died_/], ['Hunting', /^(hunts|hungry_|killed_)/], ['Carcasses, kills taken, young that hunt', /^(carcass_|drove_|driven_|young_joined)/], ['Food, water and where they stand', /^(food_|meat_|going_|days_|plants_|water_|moved_|starving_)/], ['Finding a mate', /^(matings|wait_|ready_|nests_)/], ['Breeding and the young', /^(grown_females|clutches|grew_up|young_food_)/], ['How the young died, by how far grown', /^young_died_/], ['Grounds and contests', /^(contests|grown_males_died|grounds_|females_in|males_|pack_)/],
  ['Calls', /^(calls_|females_went|hunters_went)/], ['Herds on the move', /^(herd_|herds$|set_offs|followed)/], ['Genes: the average', /^avg_/], ['Genes: the spread', /^spread_/]];
const plainCol = (k) => k.replace(/^avg_|^spread_/, '').replace(/_/g, ' ');
builders.log = (body) => {
  const sec = el('div', 'cw-sec'), pickRow = el('div', 'cw-slider'); logSel = el('select'); logSel.setAttribute('aria-label', 'What to chart'); logSel.style.width = 'auto'; logSel.style.maxWidth = '100%';
  pickRow.title = 'What to chart. Every year the run writes down, for each kind it started with: how many there are, what they died of and at what age, how the hunts went, what they ate against what they needed, where they stood, and the average and spread of every gene. One line for each kind.';
  logSel.onchange = () => { logCol = logSel.value; showLog(true); };
  pickRow.append(el('span', 'kl-label', 'Chart'), logSel); logNote = el('div', 'cw-note');
  sec.append(pickRow, logNote);
  logChart = makeChart(sec, { title: 'Year by year, each kind', height: phone ? 170 : 220, alwaysLegend: true });
  const copy = chip('Copy the whole log', 'Copies every row of the log so far as text a spreadsheet can open: the lines at the top that begin with # say what each column means.', () => {
    const text = logCsv(H.log.cols, H.log.rows, 'Seed ' + S.seed + '.'), done = () => { copy.textContent = 'Copied (' + H.log.rows.length + ' rows)'; setTimeout(() => { copy.textContent = 'Copy the whole log'; }, 1600); };
    const old = () => { const t = el('textarea'); t.value = text; document.body.append(t); t.select(); try { document.execCommand('copy'); } catch (_) { /* nothing to do */ } t.remove(); done(); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, old); else old();
  });
  const foot = row(copy); sec.append(foot);
  body.append(sec); refreshers.log = showLog;
};
function showLog(fresh) {
  if (!logChart || !H || !menus.isOpen('log')) return;
  const cols = H.log.cols; if (!cols.length) return;
  if (!logSel.options.length) {
    for (const [name, re] of LOG_GROUPS) { const og = el('optgroup'); og.label = name; cols.forEach((c) => { if (re.test(c[0])) { const o = el('option', '', plainCol(c[0])); o.value = c[0]; og.append(o); } }); logSel.append(og); }
    logSel.value = logCol;
  }
  const ci = cols.findIndex((c) => c[0] === logCol); if (ci < 0) return;
  logNote.textContent = cols[ci][1];
  const series = [], seen = [];
  for (const r of H.log.rows) { let s = series[seen.indexOf(r[1])]; if (!s) { const ln = H.lines.find((l) => l.parent < 0 && SPECIES[l.k].id === r[1]); seen.push(r[1]); s = { id: 'log' + r[1], name: ln ? ln.name : r[1], ...styleFor(ln ? ln.id : seen.length - 1), data: [], from: 1 }; series.push(s); } s.data.push(r[ci]); }
  logChart.set(series, { every: TPY, perYear: TPY, n: Math.max(2, H.years), fresh: fresh === true });
}

// ---- stepping in by hand (never needed: the lab runs on its own) ----
builders.hand = (body) => {
  const sec = el('div', 'cw-sec'); sec.append(el('div', 'cw-note', 'The lab runs on its own; nothing here is needed. Choose a tool, then click the map. "Look" puts clicking back to showing an animal\'s card.'));
  const tools = [['look', 'Look', 'Clicking an animal shows its card.'], ['feed', 'Feed', 'Click the map: the plants within a few cells of the spot are put back to full.'], ['add', 'Add animals', 'Click the map: a herd of the species chosen below is put there.'],
    ['move', 'Move', 'Click an animal, then click where it should go.'], ['remove', 'Remove', 'Click an animal to take it out of the run (it is counted as removed by hand, and leaves no carcass).'], ['sicken', 'Start a sickness', 'Click an animal: it catches the sickness, and may pass it on.']];
  const chips = tools.map(([id, label, tip]) => { const c = chip(label, tip, () => { tool = id; moving = 0; sync(); }); return [id, c]; }), r = el('div', 'cw-row'); chips.forEach(([, c]) => r.append(c));
  const addRow = el('div', 'cw-slider'); addRow.title = 'Which species the Add animals tool puts down, and how many at a click.';
  const sel = el('select'); sel.style.width = 'auto'; sel.setAttribute('aria-label', 'Species to add'); SPECIES.forEach((sp, k) => { const o = el('option', '', sp.name); o.value = k; sel.append(o); }); sel.onchange = () => { toolK = +sel.value; };
  const num = el('input'); num.type = 'number'; num.min = 1; num.max = 500; num.value = toolN; num.setAttribute('aria-label', 'How many'); num.onchange = () => { toolN = Math.max(1, Math.min(500, Math.floor(+num.value || 1))); num.value = toolN; };
  addRow.append(el('span', 'kl-label', 'Add'), num, sel);
  const note = el('div', 'cw-note'); sec.append(r, addRow, note); body.append(sec);
  const sync = () => { chips.forEach(([id, c]) => c.classList.toggle('on', id === tool)); canvas.classList.toggle('pick', tool !== 'look'); note.textContent = tool === 'move' ? (moving ? 'Now click where animal #' + moving + ' should go.' : 'Click the animal to move.') : tools.find((t) => t[0] === tool)[2]; };
  refreshers.hand = sync; sync();
};

// ---- saved runs, compared side by side: one change at a time shows in two charts over the same years ----
const RUNS_KEY = 'ecosystemrt.runs.v1';
const loadRuns = () => { try { return JSON.parse(localStorage.getItem(RUNS_KEY) || '[]') || []; } catch (_) { return []; } };
const storeRuns = (r) => { try { localStorage.setItem(RUNS_KEY, JSON.stringify(r)); return true; } catch (_) { return false; } };
// (every setting of a run as a flat list of [path, value], the cost table's changes among them)
function flat(o, pre = '', out = {}) { for (const k in o) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) flat(v, pre + k + '.', out); else out[pre + k] = v; } return out; }
function wordFor(path) {
  for (const w of Object.values(CONTROLS)) for (const it of w.items) if (it[0] === path) return it[1];
  if (path.startsWith('costs.')) { for (const g of TABLE) for (const it of g.items) if ('costs.' + it[0] === path) return g.label + ': ' + it[5]; }
  const m = path.match(/^species\.(\w+)\.(on|n)$/); if (m) { const sp = SPECIES.find((x) => x.id === m[1]); return (sp ? sp.name : m[1]) + (m[2] === 'on' ? ' in the run' : ' to start with'); }
  return path === 'seed' ? 'Seed' : path;
}
function differences(A, B) {
  const a = flat({ ...A.settings, costs: { ...Object.fromEntries(TABLE.flatMap((g) => g.items.map((it) => [it[0], it[1]]))), ...A.settings.costs } }), b = flat({ ...B.settings, costs: { ...Object.fromEntries(TABLE.flatMap((g) => g.items.map((it) => [it[0], it[1]]))), ...B.settings.costs } }), out = [];
  for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k]) && !/world\.h$/.test(k)) out.push(wordFor(k) + ': ' + show(a[k]) + ' against ' + show(b[k]));
  return out;
}
const show = (v) => v === true ? 'on' : v === false ? 'off' : typeof v === 'number' ? String(Math.round(v * 1000) / 1000) : String(v);
function snapshot() {
  const k = Math.max(1, Math.ceil(H.n / 500)), thin = (a) => a.filter((_, i) => i % k === 0);
  return { name: 'Seed ' + S.seed + ', ' + Math.floor(st.tick / TPY) + ' years', when: Date.now(), years: st.tick / TPY, every: H.every * k, perYear: H.perYear, n: Math.ceil(H.n / k), settings: clone(S),
    lines: H.lines.map((l) => ({ id: l.id, k: l.k, name: l.name, ended: l.ended >= 0, parent: l.parent, from: Math.floor(H.pop[l.id].from / k), data: thin(H.pop[l.id].data), last: l.n })) };
}
let cmpA = -1, cmpB = -1;
builders.runs = (body) => {
  const sec = el('div', 'cw-sec'), list = el('div', 'runs'), cmp = el('div', 'cw-sec');
  sec.append(el('div', 'cw-note', 'Save a run\'s chart, change one thing, run again, save again, then put the two side by side. Saved runs stay in this browser.'));
  sec.append(row(chip('Save this run', 'Keep this run\'s numbers chart and settings as they are now.', () => { const r = loadRuns(); r.push(snapshot()); while (r.length > 12) r.shift(); if (!storeRuns(r)) note.textContent = 'This browser would not keep it (its storage is full or switched off).'; draw(); })));
  const note = el('div', 'cw-note'); sec.append(list, note); body.append(sec, cmp);
  const charts = [makeChart(cmp, { title: 'A', height: 150, alwaysLegend: true }), makeChart(cmp, { title: 'B', height: 150, alwaysLegend: true })], diff = el('div', 'cw-sum'); cmp.append(diff);
  function draw() {
    const R = loadRuns(); list.replaceChildren();
    if (!R.length) list.append(el('div', 'cw-note', 'No runs saved yet.'));
    R.forEach((r, i) => {
      const line = el('div', 'cw-row'), left = r.lines.filter((l) => !l.ended).length;
      const nm = el('span', 'runs-name', r.name + ': ' + left + ' of ' + r.lines.length + ' species left'); nm.title = 'Saved ' + new Date(r.when).toLocaleString();
      const a = chip('A', 'Show this run as chart A.', () => { cmpA = i; draw(); }), b = chip('B', 'Show this run as chart B.', () => { cmpB = i; draw(); });
      a.classList.toggle('on', cmpA === i); b.classList.toggle('on', cmpB === i);
      line.append(nm, a, b, chip('Use its settings', 'Start a new run with this run\'s seed and settings.', () => { S = settingsWith(r.settings); T = tableWith(S.costs); newRun(); refreshAll(); }), chip('Forget', 'Delete this saved run.', () => { const q = loadRuns(); q.splice(i, 1); storeRuns(q); if (cmpA === i) cmpA = -1; if (cmpB === i) cmpB = -1; if (cmpA > i) cmpA--; if (cmpB > i) cmpB--; draw(); }));
      list.append(line);
    });
    const span = Math.max(...[cmpA, cmpB].map((i) => (R[i] ? R[i].years : 0)));
    [cmpA, cmpB].forEach((i, c) => {
      const r = R[i]; charts[c].el.style.display = r ? '' : 'none'; if (!r) return;
      charts[c].el.querySelector('.ch-title').textContent = (c ? 'B: ' : 'A: ') + r.name;
      // (both charts over the same span of years, so they can be read against each other)
      charts[c].set(r.lines.map((l) => ({ id: 'r' + l.id, name: l.name, ...styleFor(l.id), data: l.data, from: l.from, ended: l.ended })), { every: r.every, perYear: r.perYear, n: Math.max(2, Math.round(span * r.perYear / r.every)) });
    });
    const A = R[cmpA], B = R[cmpB];
    diff.style.display = A && B ? '' : 'none';
    if (A && B) { const d = differences(A, B); diff.textContent = d.length ? 'What differs, A against B: ' + d.join('; ') + '.' : 'A and B have the same seed and settings.'; }
    else note.textContent = R.length ? 'Press A on one run and B on another to compare them.' : '';
    if (A && B) note.textContent = '';
  }
  refreshers.runs = draw;
};

// ---- the news: the last few things worth telling, bottom left, fading after a few seconds ----
const newsEl = document.getElementById('news');
function tell(e) {
  const d = el('div', '', 'Year ' + (Math.floor(e.tick / TPY) + 1) + ': ' + e.text); newsEl.append(d);
  while (newsEl.childElementCount > 4) newsEl.firstChild.remove();
  setTimeout(() => d.classList.add('old'), 6000); setTimeout(() => d.remove(), 7400);
}

function mergeOver(a, b) { for (const k in b) { if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) a[k] = mergeOver(a[k] && typeof a[k] === 'object' ? a[k] : {}, b[k]); else a[k] = b[k]; } return a; }

// ---- the status line ----
const statusEl = document.getElementById('status');
function showStatus() {
  // (THE TIME OF DAY AND THE SEASON: the day's clock face (sunrise at 6:00, noon at 12:00), the day of the year, wet or dry)
  const t = view.simNow(st), year = Math.floor(t / TPY) + 1, day = Math.floor(t / TPD) % DPY + 1, tod = (t % TPD) / TPD;
  const hm = (tod * 24 + 6) % 24, hh = Math.floor(hm), mm = Math.floor((hm - hh) * 60), part = tod < 0.25 ? 'morning' : tod < 0.5 ? 'afternoon' : tod < 0.6 ? 'evening' : tod < 0.92 ? 'night' : 'dawn';
  const real = st.rate * TICK, sp = st.paused ? 'paused' : st.speed === 0 ? (real >= 1 ? Math.round(real).toLocaleString('en-US') + '× (fastest)' : 'fastest') : st.speed + '×' + (st.speed === 1 ? ' real time' : '');
  statusEl.textContent = (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm + ' ' + part + ' · day ' + day + ' of ' + DPY + ', year ' + year + ' · ' + (st.wet > 0.5 ? 'wet' : 'dry') + ' season'
    + (st.n ? ' · ' + st.n.toLocaleString('en-US') + ' animals' : '') + ' · ' + sp;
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
// (the keys: the space bar pauses; W A S D or the arrows move the map, Q and E zoom out and in, as the labs' fly camera does)
const keys = new Set(); let keyT = 0;
addEventListener('keydown', (e) => { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.tagName === 'BUTTON')) return; if (e.key === ' ') { e.preventDefault(); pauseB.click(); return; } const k = e.key.toLowerCase(); if ('wasdqe'.includes(k) || k.startsWith('arrow')) { keys.add(k); following = false; } });
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase())); addEventListener('blur', () => keys.clear());
function keysPan(now) {
  const dt = Math.min(0.05, (now - (keyT || now)) / 1000); keyT = now; if (!keys.size) return;
  const v = 600 * dt, dx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0), dy = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
  if (dx || dy) view.pan(-dx * v, -dy * v);
  if (keys.has('q')) view.zoomAt(innerWidth / 2, innerHeight / 2, Math.exp(-1.6 * dt)); if (keys.has('e')) view.zoomAt(innerWidth / 2, innerHeight / 2, Math.exp(1.6 * dt));
}
const strip = document.querySelector('.el-top'), padTop = () => { view.topPad = strip.getBoundingClientRect().bottom + 4; };
addEventListener('resize', () => { view.resize(); padTop(); view.clamp(); });
// ---- clicking the map: look at an animal (its card), or use the tool chosen in the Step in window ----
let card = null, following = false, tool = 'look', toolK = 0, toolN = 20, moving = 0;
const idAt = (i) => (i >= 0 && st.buf ? st.buf[i * STRIDE + 17] : 0);
function watchId(id, follow) { post({ type: 'watch', id }); following = !!follow && !!id; if (id) menus.open('animal', true); else { card = null; view.picked = -1; showCard(); } }
function clicked(px, py) {
  const i = view.pick(st, px, py), id = idAt(i), [mx, my] = view.toMap(px, py);
  if (tool === 'feed') post({ type: 'feed', x: mx, y: my });
  else if (tool === 'add') post({ type: 'add', k: toolK, n: toolN, at: [mx, my] });
  else if (tool === 'remove') { if (id) post({ type: 'remove', id }); }
  else if (tool === 'sicken') { if (id) post({ type: 'sicken', id }); }
  else if (tool === 'move') { if (!moving) { if (id) { moving = id; watchId(id, false); } } else { post({ type: 'move', id: moving, x: mx, y: my }); moving = 0; } if (refreshers.hand) refreshers.hand(); }
  else if (id) watchId(id, false); else watchId(0);
}
// (where the watched animal is in what the engine last sent; the view follows it when asked to)
function track() {
  view.picked = -1; if (!card || !st.buf) return;
  const b = st.buf; for (let i = 0, o = 17; i < st.n; i++, o += STRIDE) if (b[o] === card.id) { view.picked = i; break; }
  if (following && view.picked >= 0) { const [x, y] = view.at(b, view.picked * STRIDE, view.simNow(st)); view.cam.x = x; view.cam.y = y; }
}
function watchHunt() {
  const b = st.buf; if (!b) return; let best = -1, rank = 0;
  for (let i = 0, o = 0; i < st.n; i++, o += STRIDE) { const s = b[o + 16], r = s === CHASE ? 4 : s === STALK ? 3 : s === FIGHT ? 2 : SPECIES[b[o + 6]].meat ? 1 : 0; if (r > rank) { rank = r; best = i; } }
  if (best < 0) return; view.cam.s = Math.max(view.cam.s, 6); view.cam.x = b[best * STRIDE]; view.cam.y = b[best * STRIDE + 1]; watchId(idAt(best), true);
}

// ---- drawing, every frame ----
let frames = 0, drawMs = 0;
function frame() {
  const t0 = performance.now();
  if (following && card) track();   // (a followed animal moves smoothly: the view keeps up with it every frame)
  keysPan(t0);
  view.draw(st);
  drawMs += (performance.now() - t0 - drawMs) * 0.05; frames++;
  if (frames % 10 === 0) showStatus();
  requestAnimationFrame(frame);
}
hoverTips(); syncClock(); showStatus(); padTop(); newRun(); requestAnimationFrame(frame);

// (for the rigs that take the pictures and time the lab)
// (for the rig that times the lab: fill the map to n animals and count steps a second, then time the drawing of what is there)
let benchDone = null;
const bench = (n, ms) => new Promise((res) => { benchDone = (m) => { benchDone = null; res(m); }; post({ type: 'bench', n, ms }); });
const frameTime = (frames = 60) => new Promise((res) => {
  let k = 0, sum = 0, t0 = performance.now(), last = t0, worst = 0;
  const tick = () => { const a = performance.now(); view.draw(st); const b = performance.now(); sum += b - a; worst = Math.max(worst, a - last); last = a; if (++k < frames) requestAnimationFrame(tick); else res({ drawMs: sum / frames, frameMs: (performance.now() - t0) / frames, worstMs: worst, animals: st.n, drawn: view.drawn }); };
  requestAnimationFrame(tick);
});
// (ECO.focus(i, s): put the i-th animal in the middle of the screen at s pixels a map unit)
const focus = (i, s) => { const b = st.buf; if (!b || i >= st.n) return false; view.cam.s = s; const [x, y] = view.at(b, i * STRIDE, view.simNow(st)); view.cam.x = x; view.cam.y = y; return true; };
window.ECO = { view, st, menus, post, focus, watchId, watchHunt, bench, frameTime, get sim() { return engineHere ? engineHere.sim : null; }, get card() { return card; }, set tool(v) { tool = v; }, click: (x, y) => clicked(x, y), get S() { return S; }, get H() { return H; }, get drawMs() { return drawMs; }, newRun, set: (k, v) => { set(k, v); changed(k, false); refreshAll(); } };
