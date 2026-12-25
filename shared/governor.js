// THE GOVERNOR (shared; written for Mathwood Valley): a game watches how fast it really runs on this machine and turns its
// DIALS up while there is room, and down when there isn't. The rules and the numbers are here; what there is to turn, in
// what order, and which moments hide a change are the game's own tables, handed in. How a game sets one up, step by step,
// with a worked example: shared/GOVERNOR.md. Mathwood's tables: mathwood-valley/world/governor.js.
//
// THE GAME'S MAKER'S RULES (2026-10-27): "start adding things at > 60 and take away things at < 50. Also, things taken away
// should only be behind the player or occluded. And things added should be from a node like a door or the road out of sight."
//   ADD when the frame has clear spare time, held for GOV.addWin seconds:
//     on a screen faster than 60 Hz: over 60 fps;
//     on a 60 Hz screen (vsync holds it at 60, so "over 60" never comes): at the refresh with no frames dropped, and the
//     frame's own work (measured from the start of the game's frame to the end of drawing it) under 70% of the refresh's
//     interval at the 90th percentile; where the browser offers GPU timer queries, the GPU's time for the frame as well.
//   TAKE AWAY when the frame rate stays under 50 for GOV.downWin seconds (on a screen slower than 60 Hz: 83% of its refresh).
//   Anything that would hitch is left out of the count: a frame over 100 ms, the slowest 3% of frames, the second after a
//   change, a hidden tab.
// TWO LANES, each named by the game (Mathwood: 'people' and 'scenery'):
//   THE FAST LANE: turned while playing. Nothing vanishes or pops in view: a new one comes in from out of sight, and one
//     taken away goes only once it is out of sight; until then it waits its turn. THE SYSTEM THAT OWNS THE DIAL KEEPS TO
//     THIS, not the governor: it is told the level, and gets there out of sight in its own time (Mathwood: src/sight.js).
//   THE SLOW LANE: what can't come in out of sight (resolution, shadows, plants). It changes only at a moment that hides the
//     change (a CURTAIN: a menu open with the game paused, a closed room, the title); the game names them. At a curtain the
//     slow lane takes one step from what the last stretch of play showed: up when the frame had spare time and the fast
//     lane is as far along as the slow one; down when it was too slow and the fast lane is already low (the fast lane
//     first). With no curtain for a while, the step it wants is remembered for the next load. A dial that can't change
//     behind every curtain (the resolution, behind a paused screen: it would go blank) waits for one of its own (`waits`).
//   AUTO CLIMBS BACK UP (the game's maker, 2026-10-30: "If auto can move the setting down, then I would think it would be
//     able to move it back up again also, as long as it's not a selected choice"): smooth play raises the slow lane's rung the
//     game is heading for (GOAL) a step every GOV.climbEvery s, with no curtain needed, as far as the start of the band above
//     this load's (one band a load: the load after is what measures that band). The goal is what's remembered, so the band
//     and its reload-only settings follow on the next load; nothing heavy is reloaded in the middle of play. A curtain takes
//     up to GOV.curtainMost of the steps waiting. Too slow again: the steps not yet taken are forgotten at once.
//   NO FLAPPING: a rung that fails soon after it came up is a ceiling for a while (GOV.backoff; for the slow lane, that rung
//     and all above it, GOV.sceneryBackoff), and a band that falls soon
//     after it came up isn't tried again for half an hour, doubling each time, kept with the machine's memory across loads
//     (GOV.bandProbe, bandHold); one that held a good while and then fell (a hot phone) rests GOV.bandRest (a band
//     fallen back into counts from when it, or the band above, came up: passing through it on the way down isn't a try). A choice made by
//     hand or in the address pins it all: no climbing, nothing remembered.
//   (in GOV's names "scenery" is the slow lane, whatever a game calls it)
//
// THE DIALS: everything the governor can turn, each with its levels (lowest first).
// THE LADDERS: one order for each lane. Each step turns one dial up one level; going up the next step is added, going down
// the last one taken away. A tier is a pair of rungs: potato starts at 0, 0 (bare); normal and gaming at the rungs marked
// '|normal' and '|gaming'. Past gaming: more of everything.
// The reload dials (what can only change when the game loads) follow the BAND the slow lane's rung is in (potato, normal,
// gaming), chosen at load from the rungs remembered for this graphics card (shared/quality.js), so the next load starts right.
//
//   const K = governorFor({ memory, dials, ladders, curtains, ... })   a game's governor, from its tables (below); K has
//     makeGovernor, GOV (its own copy of RULES), DIALS, LADDERS, RELOAD, LANES, STEPS, TOP, START, LADDER_V, bandOf(rung),
//     bandPos(lane, rung), levelsAt(slow, fast), rungWords(rung)
//   dialsFrom({ dials, order, lanes })     the tables from the labs' dials ({ name, steps, set(step) }: labs/holo-ui/dials.js)
//
//   const G = K.makeGovernor({ renderer, quality })   (quality: memory.chooseTier(renderer)'s answer)
//   G.attach(W)           W: anything with a render(): only the frames it draws are measured (W.governor is G from then on)
//   G.on(dial, fn)        fn(value, level, dialName) now and whenever that dial's level changes; returns off()
//   G.limit(dial, most, why, reload)   the highest level this machine can have of a dial (reload: until a reload); a step
//                         past it changes nothing, and the governor goes straight past it
//   G.level(dial), G.value(dial)   now
//   G[slow], G[fast]      the two rungs, by the lanes' names (Mathwood: G.scenery, G.people)
//   G.set(slow, fast, why)   (rigs) straight there
//   G.pin(tier | null)    a tier chosen by hand pins the dials at that tier's rungs (saved); null: Auto again (the default)
//   G.scene = () => 'play' | a curtain's name   set by the game: where the curtains are
//   G.work(t0)            the game's frame began at t0 (performance.now()) and is done now: its own work
//   G.state()             for menus, rigs and the ?perf overlay;  G.forget()  this card's memory gone;  G.dispose()
// The address can carry: ?gov=potato|normal|gaming or ?gov=<slow>,<fast> (start there, auto), ?gov=off (pinned at
// the loaded tier), ?auto (with ?q=: start at that tier but let the governor walk), ?govlog (each change in the console),
// ?perf (the overlay: the rate, the rungs, the rules as they stand on this screen, the last change and every dial).
import { TIERS, gpuName } from './quality.js';
import { gpuMemory } from './gpumem.js';
import { onGraphicsRestored } from './gfxrestore.js';

// ── HOW IT DECIDES ─────────────────────────────────────────────────────────────────────────────────────────────
// (the numbers every game starts from; its own copy is K.GOV, and what the comments below and above call GOV)
export const RULES = {
  addFps: 60,       // a screen faster than 60 Hz: over this, held, is spare time
  spare: 0.7,       // a 60 Hz screen: the frame's own work (and the GPU's, when it can be timed) under this share of the interval ...
  spareAt: 0.9,     // ... at this percentile of the frames
  atCap: 0.97,      // ... and the frame rate at least this share of the refresh (no frames dropped)
  down: 50,         // take away under this many frames a second, held (a screen slower than 60 Hz: downHz of its refresh)
  downHz: 0.83,
  addWin: 4, downWin: 3,   // s each must hold
  settle: 1.0,      // s after a change whose frames aren't counted (things laid again, shaders built)
  upAfter: 5,       // s after any change before adding again ...
  downAfter: 3,     // ... or taking away again
  fall: 6,          // how many steps of the fast lane a much too slow frame rate takes away at once: (down / fps - 1) x fall, 1 to fallMost
  fallMost: 4,
  hitch: 100,       // ms: a frame this long is a hitch (loading, a shader built): left out of the count
  trim: 0.03,       // and the slowest 3% of the frames besides
  probe: 30,        // s: a rung that fails this soon after it was added is a ceiling ...
  backoff: [45, 600],   // ... not tried again for 45 s, doubling each time it fails, up to 10 minutes
  hold: 20,         // s a pair of rungs must hold (while playing) before it is remembered for this machine
  sceneryEvery: 15, // s of play between two steps of the slow lane (so each is measured before the next)
  ahead: 0.35,      // the fast lane may be this far behind the slow one (in bands: bandPos) before the slow one gives way
  climbEvery: 10,   // s of smooth play for each step of the climb back up (Mathwood, from the bottom of the potato band to normal: about 4 minutes)
  curtainMost: 8,   // the most of those steps one curtain takes, so what comes next is measured before the rest (one, after a rung has failed)
  sceneryBackoff: [90, 1200],   // s: a slow-lane rung that failed isn't tried again for this long, doubling each time, up to 20 minutes
  probeScenery: 120,   // s: a slow-lane rung that fails this soon after it was taken is a ceiling (its verdict waits for a curtain, so longer than GOV.probe)
  bandProbe: 300,   // s: a band that falls this soon after it came up has failed on this machine ...
  bandHold: [1800, 172800],   // ... and isn't tried again for half an hour, doubling each time it fails, up to two days
  bandRest: 600,    // s: a band that held longer and then fell (a hot phone, a flat battery) rests this long
};
const HZ = [30, 48, 50, 60, 72, 75, 85, 90, 100, 120, 144, 165, 170, 180, 200, 240];
const pct = (arr, q) => { if (!arr.length) return null; const a = arr.slice().sort((x, y) => x - y); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };

// ── A GAME'S GOVERNOR, FROM ITS TABLES ───────────────────────────────────────────────────────────────────────────
//   memory     memoryFor({ rungs, choice, lanes: { slow, fast } }) (shared/quality.js): where this game keeps its rungs, and
//              the names of its two lanes (read here: lanes, recall, remember, saveTier)
//   dials      { name: { label, lane, live, about, levels: [{ name, v }, ...] } }, the lowest level first
//   ladders    { [slow]: [...], [fast]: [...] }: steps ['dial', level], and the marks '|normal' and '|gaming' where those
//              tiers start
//   curtains   { name: { steps } }: the names G.scene can say besides 'play', each a moment that hides a change of the slow
//              lane. steps: the slow lane walks up and down there by the frame rate, the game being drawn (a title screen)
//   waits      { dial: ['curtain', ...] }   a slow-lane dial that can change only behind these (optional)
//   reload     the dials fixed at load by the band, for the game's own reading (optional)
//   place      (said, W, GOV) => name   the game's own look at where the player is, after G.scene's word (optional)
//   heardFirst the dial that must have a listener before anything is remembered from play: until the game's own systems are
//              in, the frame is lighter than the game really is (optional: any dial)
//   rules      numbers of RULES this game changes, or adds (optional)
//   handle     the name on window for rigs and the console (optional: GOVERNOR)
//   words      { playing: 'riding' }   overlay: { className, short: { dial: 'word' } }   how it is written (optional)
// Tables that couldn't work are refused here, by name, as the game starts.
export function governorFor(game) {
  const { memory, dials: DIALS, ladders: LADDERS, reload: RELOAD = {}, curtains, waits = {}, place = null, rules = {}, heardFirst = null, handle = 'GOVERNOR', words = {}, overlay = {} } = game;
  checkTables({ memory, dials: DIALS, ladders: LADDERS, curtains, waits, heardFirst });
  const { slow: SLOW, fast: FAST } = memory.lanes, LANES = [SLOW, FAST];
  // (a game's own copy of the numbers: one game's never move another's)
  const GOV = Object.fromEntries(Object.entries({ ...RULES, ...rules }).map(([k, v]) => [k, Array.isArray(v) ? v.slice() : v]));
  const STEPS = Object.fromEntries(LANES.map((l) => [l, LADDERS[l].filter((s) => Array.isArray(s))]));
  const TOP = Object.fromEntries(LANES.map((l) => [l, STEPS[l].length]));
  const START = Object.fromEntries(LANES.map((l) => [l, { potato: 0, normal: LADDERS[l].indexOf('|normal'), gaming: LADDERS[l].indexOf('|gaming') - 1 }]));
  // (the version of the ladders: rungs remembered from other ladders are read by their band instead)
  const LADDER_V = (() => { let h = 0; for (const c of JSON.stringify(LADDERS)) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); })();
  // the band a slow-lane rung is in (what a reload would choose)
  const bandOf = (s) => (s >= START[SLOW].gaming ? 'gaming' : s >= START[SLOW].normal ? 'normal' : 'potato');
  // where a rung sits, counted in bands: potato's start 0, normal's 1, gaming's 2, the top 3 (so the two ladders, of
  // different lengths, can be compared: at a tier's start both lanes sit at the same place; a lane with nothing on it is
  // always at its top)
  function bandPos(lane, r) {
    const A = [START[lane].potato, START[lane].normal, START[lane].gaming, TOP[lane]];
    let i = 3; while (i > 0 && r < A[i]) i--;
    return i === 3 ? 3 : i + (r - A[i]) / (A[i + 1] - A[i]);
  }
  // every dial's level at a pair of rungs
  function levelsAt(s, p) {
    const out = {}; for (const k of Object.keys(DIALS)) out[k] = 0;
    for (const [lane, r] of [[SLOW, s], [FAST, p]]) for (let i = 0; i < Math.min(r, STEPS[lane].length); i++) { const [k, l] = STEPS[lane][i]; out[k] = Math.max(out[k], l); }
    return out;
  }
  // the plain-word name of where a slow-lane rung sits (for the menu)
  function rungWords(s) {
    const b = bandOf(s), st = START[SLOW][b];
    return s === st ? b : s > START[SLOW].gaming ? `past gaming (+${s - START[SLOW].gaming})` : `${b} +${s - st}`;
  }
  const K = { memory, GOV, DIALS, LADDERS, RELOAD, LANES, SLOW, FAST, STEPS, TOP, START, LADDER_V, bandOf, bandPos, levelsAt, rungWords,
    game: { curtains, waits, place, heardFirst, handle, words: { playing: 'playing', ...words }, overlay: { className: 'gov-perf', short: {}, ...overlay } } };
  K.makeGovernor = (o) => make(K, o);
  return K;
}

// what G already means by a name, so no lane can be called that
const TAKEN = ['any', 'wanted', 'goal', 'top', 'auto', 'pinned', 'loadBand', 'gpu', 'level', 'value', 'scene', 'on', 'limit', 'listening', 'set', 'pin', 'drew', 'work', 'forget', 'dev', 'held', 'state', 'dispose', 'attach',
  'want', 'nextBand', 'holds', 'start', 'band', 'wantBand', 'mobile', 'fps', 'hz', 'gpuMs', 'timer', 'hitches', 'add', 'takeAway', 'signal', 'dials', 'last', 'log', 'ceilings', 'remembered', 'memory', 'kind', 'lane', 'why', 'moved', 'at', 'v', 'hold'];
function checkTables({ memory, dials, ladders, curtains, waits, heardFirst }) {
  const no = (what) => { throw new Error('governor: ' + what); };
  if (!memory || !memory.lanes || !memory.recall || !memory.remember || !memory.saveTier) no('no memory: memoryFor({ rungs, choice, lanes }) from shared/quality.js');
  const { slow, fast } = memory.lanes;
  for (const l of [slow, fast]) { if (TAKEN.includes(l)) no(`a lane can't be called '${l}': the governor uses that name itself`); if (!ladders || !Array.isArray(ladders[l])) no(`no ladder for the lane '${l}'`); }
  for (const [k, d] of Object.entries(dials)) {
    if (d.lane !== slow && d.lane !== fast) no(`the dial '${k}' is in the lane '${d.lane}', which is neither '${slow}' nor '${fast}'`);
    if (!d.levels || !d.levels.length) no(`the dial '${k}' has no levels`);
  }
  for (const l of [slow, fast]) {
    const at = {}, marks = [];
    ladders[l].forEach((s, i) => {
      if (!Array.isArray(s)) { marks.push(s); return; }
      const [k, n] = s, d = dials[k];
      if (!d) no(`the ladder '${l}' turns '${k}', which is not a dial`);
      if (d.lane !== l) no(`the ladder '${l}' turns '${k}', which is in the lane '${d.lane}'`);
      if (n !== (at[k] || 0) + 1 || n >= d.levels.length) no(`the ladder '${l}' turns '${k}' to ${n} from ${at[k] || 0} (step ${i}): one level at a time, up to ${d.levels.length - 1}`);
      at[k] = n;
    });
    if (marks.join() !== '|normal,|gaming') no(`the ladder '${l}' needs the marks '|normal' and '|gaming', once each and in that order`);
    for (const [k, d] of Object.entries(dials)) if (d.lane === l && (at[k] || 0) !== d.levels.length - 1) no(`the dial '${k}' never reaches its top: the ladder '${l}' stops at ${at[k] || 0} of ${d.levels.length - 1}`);
  }
  const S = ladders[slow], n = S.indexOf('|normal'), g = S.indexOf('|gaming');
  if (n < 1 || g < n + 2) no(`the ladder '${slow}' decides the band, so it needs a step before '|normal' and one between '|normal' and '|gaming'`);
  if (!curtains || curtains.play) no("name the curtains, { name: {} }: every scene but 'play' that hides a change");
  for (const [k, names] of Object.entries(waits)) {
    if (!dials[k] || dials[k].lane !== slow) no(`'${k}' waits for a curtain, but is not a dial of the lane '${slow}'`);
    if (!names.length || names.some((c) => !curtains[c])) no(`'${k}' waits for a curtain that isn't one: ${names.join(', ') || 'none named'}`);
  }
  if (heardFirst && !dials[heardFirst]) no(`heardFirst names '${heardFirst}', which is not a dial`);
}

// ── THE LABS' DIALS AS A GAME'S TABLES ───────────────────────────────────────────────────────────────────────────
// The labs hang each costly effect on a dial { name, steps, set(step) } (labs/holo-ui/dials.js), lowest step first, with
// `values` beside the steps and `tiers` [potato, normal, gaming] where the lab says them, and an ORDER to give them up in.
//   dialsFrom({ dials: DIALS, order: ORDER, lanes: { scenery: ['shadows', ...], animals: ['drawn', ...] } })
//     -> { dials, ladders, follow(G) }   the tables governorFor takes, and follow(G) to have the governor turn the lab's own
//        dials (each set(step) as its level changes; returns off())
// order: the first given up first. Coming down from gaming each dial in turn goes back to its normal step, in that order;
// from normal each in turn goes to its lowest. Steps past a dial's gaming one are the first of all to go.
// Tiers not said: potato the lowest step, gaming the highest, normal the middle one (the upper of two).
// Several labs' dials: one table and one order of all of them, { ...HOLO, ...ISLAND } (their names must differ).
export function dialsFrom({ dials, order, lanes }) {
  const no = (what) => { throw new Error('dialsFrom: ' + what); };
  const laneOf = {}; for (const [l, names] of Object.entries(lanes)) for (const k of names) { if (laneOf[k]) no(`'${k}' is in two lanes`); laneOf[k] = l; }
  for (const k of Object.keys(dials)) { if (order.filter((x) => x === k).length !== 1) no(`'${k}' must be in the order once`); if (!laneOf[k]) no(`'${k}' is in no lane`); }
  for (const k of [...order, ...Object.keys(laneOf)]) if (!dials[k]) no(`'${k}' is not a dial`);
  const out = {}, at = {};
  for (const [k, d] of Object.entries(dials)) {
    const most = d.steps.length - 1, [potato, normal, gaming] = at[k] = d.tiers || [0, Math.ceil(most / 2), most];
    if (potato !== 0) no(`'${k}' is at step ${potato} on potato: the governor's potato is every dial at its lowest step (take the steps under it out, or put it at 0)`);
    if (!(normal >= 0 && gaming >= normal && most >= gaming)) no(`'${k}' has tiers ${at[k]} of ${most + 1} steps`);
    out[k] = { label: d.label || d.name || k, lane: laneOf[k], live: 'live', about: d.about || '', levels: d.steps.map((name, i) => ({ name: String(name), v: d.values ? d.values[i] : i })) };
  }
  const up = [...order].reverse(), ladders = {};
  for (const l of Object.keys(lanes)) {
    const mine = up.filter((k) => laneOf[k] === l), band = (from, to) => mine.flatMap((k) => { const s = []; for (let n = from(k) + 1; n <= to(k); n++) s.push([k, n]); return s; });
    ladders[l] = [...band(() => 0, (k) => at[k][1]), '|normal', ...band((k) => at[k][1], (k) => at[k][2]), '|gaming', ...band((k) => at[k][2], (k) => dials[k].steps.length - 1)];
  }
  const follow = (G) => { const offs = order.map((k) => G.on(k, (v, step) => dials[k].set(step))); return () => { for (const f of offs) f(); }; };
  return { dials: out, ladders, follow };
}

const oneOf = (names) => names.map((c) => 'the ' + c).join(' or ');

function make(K, { renderer, quality, W = null } = {}) {
  const { GOV, DIALS, START, TOP, LADDER_V, SLOW, FAST, levelsAt, bandOf, bandPos } = K, { curtains, waits, place, heardFirst, words, overlay } = K.game, { recall, remember, saveTier } = K.memory;
  const Q = new URLSearchParams(location.search), log = Q.has('govlog');
  const gpu = gpuName(renderer), loadBand = TIERS.includes(quality && quality.tier) ? quality.tier : 'normal';
  const mobile = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && Math.min(screen.width, screen.height) < 900);
  // (phones and tablets climb as high as any machine: the game's maker, "Theres no reason to hold a phone back"; a hot
  // phone's frames fall and the governor steps down, GOV.bandRest)
  const top = { [SLOW]: TOP[SLOW], [FAST]: TOP[FAST] };
  const clampL = (lane, r) => Math.max(0, Math.min(top[lane], Math.round(+r || 0)));
  // pinned: a tier forced in the address or chosen by hand (no governor then)
  let pinned = quality && (quality.source === 'forced' || quality.source === 'saved') ? quality.tier : null;
  if (Q.has('auto')) pinned = null;
  if (Q.get('gov') === 'off') pinned = loadBand;
  const rec = recall(gpu), gq = Q.get('gov');
  let rung = { [SLOW]: START[SLOW][loadBand], [FAST]: START[FAST][loadBand] };
  if (pinned) rung = { [SLOW]: START[SLOW][pinned], [FAST]: START[FAST][pinned] };
  else if (gq && TIERS.includes(gq)) rung = { [SLOW]: START[SLOW][gq], [FAST]: START[FAST][gq] };
  else if (gq && /^\d+,\d+$/.test(gq)) { const [a, b] = gq.split(',').map(Number); rung = { [SLOW]: a, [FAST]: b }; }
  else if (quality && quality.source === 'remembered' && rec && rec.v === LADDER_V) rung = { [SLOW]: rec[SLOW] ?? rung[SLOW], [FAST]: rec[FAST] ?? rung[FAST] };
  rung = { [SLOW]: clampL(SLOW, rung[SLOW]), [FAST]: clampL(FAST, rung[FAST]) };
  // (the slow lane's rung waiting for a curtain; remembered for the next load meanwhile. goal: where smooth play says it could
  // be, want or above; a curtain takes up to GOV.curtainMost of the way there, the next load all of it)
  let want = rung[SLOW], wantWhy = '', goal = rung[SLOW], goalWhy = '', goalAt = -1e9;
  // (the bands not to go back to yet: { normal: { until (Date.now()), n (failures in a row) }, gaming }; kept in the memory)
  const holds = (rec && rec.hold && typeof rec.hold === 'object') ? { ...rec.hold } : {};
  let memBand = bandOf(rung[SLOW]), memBandAt = Date.now();
  // (when each band was last come up to; a band fallen back into counts from then, or from when the band above came up:
  // a machine holding a band above held this one too, so passing through it on the way down isn't trying it)
  const cameUp = { [memBand]: memBandAt };
  const subs = new Map(), limits = {}, journal = [];
  let levels = levelsAt(rung[SLOW], rung[FAST]), last = null, disposed = false;
  const changed = { [SLOW]: performance.now(), [FAST]: performance.now(), any: performance.now() };
  const fails = new Map(), ceiling = new Map(); let upAt = -1e9, upTo = null;
  // (the slow lane's ceiling: nothing from this rung up while it lasts. The climb can come up several rungs at a curtain, so
  // one rung's own ceiling, as the fast lane's have, would let it go round the rungs either side of it; n: failures in a row)
  const sCeil = { at: Infinity, until: 0, n: 0, to: null, upAt: -1e9 };   // (to, upAt: the last rung it came up to, and when)
  const over = {};   // (rigs: a dial held at a level of its own, G.dev.dial)
  const wait = {};   // (a dial waiting at its level for the right curtain, the game's `waits`: Mathwood's resolution, for the title or the mist)
  const eff = (k, l = levels[k]) => (over[k] != null ? over[k] : wait[k] != null ? wait[k] : Math.min(l, limits[k] ? limits[k].most : Infinity));
  const value = (k) => DIALS[k].levels[eff(k)].v;
  const G = {
    get wanted() { return want; }, get goal() { return goal; }, top, get auto() { return !pinned; }, get pinned() { return pinned; }, loadBand, gpu,
    level: (k) => eff(k), value,
    scene: () => 'play',
    on(k, fn) {
      if (!DIALS[k]) throw new Error('governor: no dial ' + k);
      if (!subs.has(k)) subs.set(k, new Set());
      subs.get(k).add(fn);
      try { fn(value(k), eff(k), k); } catch (e) { console.warn('governor: dial ' + k, e); }
      return () => { const s = subs.get(k); if (s) s.delete(fn); };
    },
    limit(k, most, why = '', reload = false) { const was = eff(k); limits[k] = { most, why, reload }; if (eff(k) !== was) tell(k); },
    listening: (k) => !!(subs.get(k) && subs.get(k).size),
  };
  // (the two rungs by the lanes' own names: Mathwood's G.scenery and G.people)
  for (const lane of [SLOW, FAST]) Object.defineProperty(G, lane, { get: () => rung[lane], enumerable: true, configurable: true });
  const heard = () => (heardFirst ? G.listening(heardFirst) : Object.keys(DIALS).some((k) => G.listening(k)));
  function tell(k) { const s = subs.get(k); if (s) for (const fn of [...s]) { try { fn(value(k), eff(k), k); } catch (e) { console.warn('governor: dial ' + k, e); } } }
  const changesAt = (s, p, s2, p2) => { const A = levelsAt(s, p), B = levelsAt(s2, p2); return Object.keys(DIALS).filter((k) => eff(k, A[k]) !== eff(k, B[k])); };
  // to a pair of rungs: every dial whose level changed is told; returns the changes in words
  function set(s, p, why = '', kind = 'set', lane = 'any') {
    s = clampL(SLOW, s); p = clampL(FAST, p);
    const before = levels, after = levelsAt(s, p), moved = [];
    rung = { [SLOW]: s, [FAST]: p }; levels = after;
    for (const k of Object.keys(DIALS)) {
      if (before[k] === after[k]) continue;
      const a = eff(k, before[k]), b = eff(k, after[k]);
      if (a !== b) { moved.push(`${k} ${DIALS[k].levels[a].name} → ${DIALS[k].levels[b].name}`); tell(k); }
    }
    const t = performance.now(); changed.any = t; if (lane !== 'any') changed[lane] = t; else { changed[SLOW] = changed[FAST] = t; }
    last = { kind, lane, [SLOW]: s, [FAST]: p, why, moved, at: Date.now() };
    journal.push(last); if (journal.length > 40) journal.shift();
    if (log) console.log(`governor: ${kind} ${lane} to ${s},${p} (${why})`, moved.join('; '));
    return moved;
  }
  G.set = (s, p = rung[FAST], why = 'asked') => { want = goal = clampL(SLOW, s); const w = Object.keys(wait); for (const k of w) delete wait[k]; const out = set(s, p, why); for (const k of w) tell(k); return out; };
  G.pin = (tier) => {
    // (the fast lane at once; the slow one now too, behind the menu the choice is made in, but for a dial that waits for a
    // curtain of its own)
    if (tier && TIERS.includes(tier)) { pinned = tier; saveTier(tier); want = goal = START[SLOW][tier]; wantWhy = 'chosen by hand'; set(rung[SLOW], START[FAST][tier], 'chosen by hand', 'pin', FAST); applyWanted(sceneNow()); }
    else { pinned = null; saveTier(null); goal = want; last = { kind: 'auto', lane: 'any', [SLOW]: rung[SLOW], [FAST]: rung[FAST], why: 'Auto again', moved: [], at: Date.now() }; journal.push(last); changed.any = performance.now(); }
    return G.state();
  };

  // ── MEASURING ──────────────────────────────────────────────────────────────────────────────────────────────────
  // each frame drawn: [time, ms between frames, the frame's own work (ms, or null), the GPU's (ms, or null)]; a hidden
  // tab, a frame not drawn (the game paused) or one in the moment after a change are left out
  const S = [], keep = 10000;
  let prevT = 0, drewN = 0, hiddenAt = -1e9, hitches = 0, hz = 0, nextLook = 0, workMs = null, gpuMs = null;
  const hzSeen = new Map();
  G.drew = () => { drewN++; };
  G.work = (t0) => { workMs = performance.now() - t0; };
  const onVis = () => { hiddenAt = performance.now(); prevT = 0; };
  document.addEventListener('visibilitychange', onVis);
  // GPU TIMER QUERIES (EXT_disjoint_timer_query_webgl2 / EXT_disjoint_timer_query): the GPU's time for each frame W.render
  // draws, read back a few frames later; none where the browser doesn't offer them (most, for privacy)
  const gl = renderer.getContext(), gl2 = typeof WebGL2RenderingContext !== 'undefined' && gl instanceof WebGL2RenderingContext;
  let tq = null;
  const timer = () => {
    try {
      const ext = gl2 ? gl.getExtension('EXT_disjoint_timer_query_webgl2') : gl.getExtension('EXT_disjoint_timer_query');
      tq = ext ? { ext, open: [], q: null } : null;
    } catch (e) { tq = null; }
  };
  timer();
  // (a context lost takes its queries and the extension with it: asked of the new context they were INVALID_OPERATION
  // and INVALID_ENUM, the Graphics check's error flag; dropped, and the extension fetched again once it is back)
  const onLost = () => { tq = null; }, offRestored = onGraphicsRestored('GPU timer', () => { timer(); return !!tq; });
  renderer.domElement.addEventListener('webglcontextlost', onLost, false);
  function gpuBegin() {
    if (!tq || tq.q || tq.open.length > 4) return;
    try { const { ext } = tq; tq.q = gl2 ? gl.createQuery() : ext.createQueryEXT(); if (gl2) gl.beginQuery(ext.TIME_ELAPSED_EXT, tq.q); else ext.beginQueryEXT(ext.TIME_ELAPSED_EXT, tq.q); } catch (e) { tq = null; }
  }
  function gpuEnd() {
    if (!tq || !tq.q) return;
    try { const { ext } = tq; if (gl2) gl.endQuery(ext.TIME_ELAPSED_EXT); else ext.endQueryEXT(ext.TIME_ELAPSED_EXT); tq.open.push(tq.q); tq.q = null; } catch (e) { tq = null; }
  }
  function gpuRead() {
    if (!tq) return;
    try {
      const { ext } = tq, disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
      while (tq.open.length) {
        const q = tq.open[0];
        const ready = gl2 ? gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE) : ext.getQueryObjectEXT(q, ext.QUERY_RESULT_AVAILABLE_EXT);
        if (!ready) break;
        const ns = gl2 ? gl.getQueryParameter(q, gl.QUERY_RESULT) : ext.getQueryObjectEXT(q, ext.QUERY_RESULT_EXT);
        if (gl2) gl.deleteQuery(q); else ext.deleteQueryEXT(q);
        tq.open.shift();
        if (!disjoint) gpuMs = ns / 1e6;
      }
    } catch (e) { tq = null; }
  }
  // the frames since `from` (and within `sec` seconds): the frame rate with the hitches and the slowest few left out,
  // the middle frame, and the work and GPU times at their 90th percentile
  function window_(sec, now, from) {
    const start = Math.max(now - sec * 1000, from + GOV.settle * 1000, hiddenAt + 1500);
    const d = [], w = [], g = []; let span = 0;
    for (let i = S.length - 1; i >= 0 && S[i][0] >= start; i--) { d.push(S[i][1]); span += S[i][1]; if (S[i][2] != null) w.push(S[i][2]); if (S[i][3] != null) g.push(S[i][3]); }
    if (span < sec * 1000 * 0.7 || d.length < 8) return null;
    d.sort((a, b) => a - b);
    const cut = Math.max(1, Math.floor(d.length * (1 - GOV.trim)));
    let sum = 0, n = 0; for (let i = 0; i < cut; i++) { if (d[i] > GOV.hitch) break; sum += d[i]; n++; }
    if (n < 8) return null;
    return { fps: 1000 * n / sum, med: d[d.length >> 1], work: pct(w, GOV.spareAt), gpu: pct(g, GOV.spareAt), n };
  }
  // the screen's refresh: the frame rate it sits at, when it sits at one of the usual ones
  function lookRefresh(f) {
    if (!f) return;
    const near = HZ.find((h) => Math.abs(f.fps - h) / h < 0.03 && Math.abs(1000 / f.med - h) / h < 0.03);
    if (!near) return;
    hzSeen.set(near, (hzSeen.get(near) || 0) + 1);
    let best = 0; for (const [h, n] of hzSeen) if (n >= 3 && h > best) best = h;
    if (best) hz = best;
  }
  const downAt = () => Math.min(GOV.down, (hz || 60) * GOV.downHz);
  // THE ADD SIGNAL (the game's maker's rule): over 60 fps on a faster screen; on a 60 Hz one, at the refresh with the frame's
  // work (and the GPU's) under 70% of its interval
  function spare(f) {
    if (!f) return { ok: false, why: 'measuring' };
    const H = hz || 60;
    if (H > 65) return f.fps > GOV.addFps ? { ok: true, why: `${f.fps.toFixed(0)} fps > ${GOV.addFps}` } : { ok: false, why: `${f.fps.toFixed(0)} fps, not over ${GOV.addFps}` };
    const budget = GOV.spare * 1000 / H;
    if (f.fps < H * GOV.atCap) return { ok: false, why: `${f.fps.toFixed(0)} fps, under the ${H} Hz refresh` };
    if (f.work == null) return { ok: false, why: 'no frame work measured' };
    if (f.work > budget) return { ok: false, why: `work ${f.work.toFixed(1)} ms > ${budget.toFixed(1)}` };
    if (f.gpu != null && f.gpu > budget) return { ok: false, why: `GPU ${f.gpu.toFixed(1)} ms > ${budget.toFixed(1)}` };
    return { ok: true, why: `at ${H} Hz, work ${f.work.toFixed(1)}${f.gpu != null ? ` / GPU ${f.gpu.toFixed(1)}` : ''} ms < ${budget.toFixed(1)}` };
  }
  let fpsNow = 0, sig = { ok: false, why: 'measuring' }, workNow = null, gpuNow = null;
  // the last stretch of play, for the slow lane's steps at a curtain: [time, spare?, too slow?]
  const ride = [];
  function tick(t) {
    if (disposed) return;
    requestAnimationFrame(tick);
    gpuRead();
    const dt = prevT ? t - prevT : 0; prevT = t;
    const drew = drewN; drewN = 0;
    const work = workMs; workMs = null;
    if (dt && drew && !document.hidden) {
      if (dt > GOV.hitch) hitches++;
      S.push([t, dt, work, gpuMs]); gpuMs = null;
      while (S.length && S[0][0] < t - keep) S.shift();
    }
    if (t < nextLook) return;
    nextLook = t + 250;
    const scene = sceneNow();
    const f2 = window_(2, t, changed.any); lookRefresh(f2);
    if (f2) { fpsNow = f2.fps; workNow = f2.work; gpuNow = f2.gpu; }
    decide(t, scene);
  }
  requestAnimationFrame(tick);
  // where the game is: its own word (G.scene), and the game's own look at where the player is (`place`: Mathwood's deep woods)
  const odd = new Set();
  function sceneNow() {
    let s = 'play'; try { s = G.scene() || 'play'; } catch (e) { /* (the game's word, if it can't say: playing) */ }
    if (place) s = place(s, W, GOV) || s;
    // (a name the game never handed in hides nothing: counted as play, and said out loud once)
    if (s !== 'play' && !curtains[s]) { if (!odd.has(s)) { odd.add(s); console.warn(`governor: no curtain called '${s}': counted as play`); } s = 'play'; }
    return s;
  }
  const curtain = (s) => s !== 'play';   // (the game's curtains: a moment that hides a change)
  // (the waiting dials that may change behind this curtain)
  const due = (scene) => Object.keys(wait).filter((k) => waits[k].includes(scene));
  let curtainWas = false, sceneryAt = -1e9, heldSince = performance.now(), wasScene = 'play';
  function decide(t, scene) {
    if (scene !== wasScene) { changed.any = changed[FAST] = changed[SLOW] = t; wasScene = scene; }   // (a new place's frames aren't the old one's)
    if (G.held) return;
    if (pinned) { if (curtain(scene) && (want !== rung[SLOW] || Object.keys(wait).length)) applyWanted(scene); return; }
    if (scene === 'play') playing(t);
    else if (curtains[scene].steps) stepLane(t, scene);
    if (curtain(scene)) { if (!curtainWas) atCurtain(t, scene); else if (want !== rung[SLOW] || due(scene).length) applyWanted(scene); curtainWas = true; }
    else curtainWas = false;
    if (scene === 'play' && (t - heldSince) / 1000 >= GOV.hold && heard()) { heldSince = t; rememberNow(); }
  }
  // PLAYING: the fast lane, by the game's maker's signals
  function playing(t) {
    const f = window_(GOV.addWin, t, changed[FAST]), fd = window_(GOV.downWin, t, changed[FAST]), lo = downAt();
    sig = spare(f);
    ride.push([t, sig.ok, !!(fd && fd.fps < lo), fd ? fd.fps : 0]); while (ride.length && ride[0][0] < t - 30000) ride.shift();
    const since = (t - changed[FAST]) / 1000;
    // (too slow again: the climb's steps not yet taken are forgotten)
    if (fd && fd.fps < lo && goal > want) { goal = want; rememberNow(); }
    if (since >= GOV.downAfter && fd && fd.fps < lo) {
      if (rung[FAST] > 0) {
        markCeiling(t, FAST);
        const steps = Math.max(1, Math.min(GOV.fallMost, Math.round((lo / fd.fps - 1) * GOV.fall)));
        let p = rung[FAST] - steps; while (p > 0 && !changesAt(rung[SLOW], rung[FAST], rung[SLOW], p).length) p--;
        set(rung[SLOW], p, `${fd.fps.toFixed(0)} fps for ${GOV.downWin} s (under ${lo.toFixed(0)})`, 'down', FAST);
        heldSince = t; rememberNow();
      } else wantDown(`${fd.fps.toFixed(0)} fps with the ${FAST} already at their fewest`, fallBy(fd.fps));
      return;
    }
    if (since >= GOV.upAfter && sig.ok && rung[FAST] < top[FAST]) {
      let p = rung[FAST] + 1; while (p < top[FAST] && !changesAt(rung[SLOW], rung[FAST], rung[SLOW], p).length) p++;
      const c = ceiling.get(FAST + ':' + p); if (c && t < c) return;
      set(rung[SLOW], p, sig.why, 'up', FAST);
      upAt = t; upTo = FAST + ':' + p; heldSince = t;
    }
    // (spare time with the fast lane as far along as the slow one would be, or at its most: the climb goes on)
    if (sig.ok && (rung[FAST] >= top[FAST] || bandPos(FAST, rung[FAST]) >= bandPos(SLOW, goal))) climb(t, `spare time ${words.playing} (${sig.why})`);
  }
  // THE CLIMB: the goal up a step, at most every GOV.climbEvery s; as far as the start of the band above this load's, and
  // short of a band still held back
  function heldLimit() {
    let lim = top[SLOW]; const now = Date.now();
    for (const b of ['normal', 'gaming']) if (holds[b] && now < holds[b].until) lim = Math.min(lim, START[SLOW][b] - 1);
    return lim;
  }
  // (a card with no WebGL 2 stays in the potato band however far it climbs: its live dials just go on)
  const climbLimit = () => Math.min(heldLimit(), !gl2 ? top[SLOW] : loadBand === 'potato' ? START[SLOW].normal : loadBand === 'normal' ? START[SLOW].gaming : TOP[SLOW]);
  function climb(t, why) {
    if ((t - goalAt) / 1000 < GOV.climbEvery) return;
    // (a step down still waiting for a curtain, and the play is smooth now: it isn't wanted any more)
    if (want < rung[SLOW]) { want = goal = rung[SLOW]; goalAt = t; rememberNow(); return; }
    // (the rung that failed has held at last: the machine's better now, so the slow tries are over)
    if (sCeil.n && sCeil.to != null && sCeil.to >= sCeil.at && (t - sCeil.upAt) / 1000 >= GOV.probeScenery) sCeil.n = 0;
    if (goal < want) goal = want;
    const lim = climbLimit(); if (goal >= lim) return;
    let s = goal + 1; while (s < lim && !changesAt(goal, rung[FAST], s, rung[FAST]).length) s++;
    if (t < sCeil.until && s >= sCeil.at) return;
    goal = s; goalAt = t; goalWhy = why;
    if (log) console.log(`governor: the climb to ${s} (${why}), ${bandOf(s)} on the next load`);
    rememberNow();
  }
  // AT A CURTAIN THAT STEPS (its `steps`: Mathwood's title, whose backdrop is the valley without its people): the slow lane
  // moves by the same signals
  function stepLane(t, scene) {
    const f = window_(GOV.addWin, t, changed[SLOW]), fd = window_(GOV.downWin, t, changed[SLOW]), lo = downAt();
    sig = spare(f);
    const since = (t - changed[SLOW]) / 1000;
    if (since >= GOV.downAfter && fd && fd.fps < lo && rung[SLOW] > 0) {
      markCeiling(t, SLOW);
      let s = rung[SLOW] - Math.max(1, Math.min(GOV.fallMost, Math.round((lo / fd.fps - 1) * GOV.fall)));
      while (s > 0 && !changesAt(rung[SLOW], rung[FAST], s, rung[FAST]).length) s--;
      want = s; wantWhy = `${fd.fps.toFixed(0)} fps on the ${scene} (under ${lo.toFixed(0)})`; applyWanted(scene);
      return;
    }
    const most = heldLimit();
    if (since >= GOV.upAfter && sig.ok && rung[SLOW] < most && rung[SLOW] >= want) {
      let s = rung[SLOW] + 1; while (s < most && !changesAt(rung[SLOW], rung[FAST], s, rung[FAST]).length) s++;
      if (t < sCeil.until && s >= sCeil.at) return;
      want = s; wantWhy = `${sig.why} (on the ${scene})`; applyWanted(scene);
    }
  }
  // how many steps a frame rate this far under the line takes away at once
  function fallBy(fps) { const lo = downAt(); return Math.max(1, Math.min(GOV.fallMost, Math.round((lo / Math.max(1, fps) - 1) * GOV.fall))); }
  function markCeiling(t, lane) {
    if (lane === SLOW) {
      if (sCeil.to != null && (t - sCeil.upAt) / 1000 < GOV.probeScenery) { sCeil.at = sCeil.to; sCeil.n++; sCeil.until = t + Math.min(GOV.sceneryBackoff[1], GOV.sceneryBackoff[0] * 2 ** (sCeil.n - 1)) * 1000; }
      sCeil.to = null; return;
    }
    if (upTo && upTo.startsWith(lane) && (t - upAt) / 1000 < GOV.probe) {
      const n = (fails.get(upTo) || 0) + 1; fails.set(upTo, n);
      ceiling.set(upTo, t + Math.min(GOV.backoff[1], GOV.backoff[0] * 2 ** (n - 1)) * 1000);
    }
    upTo = null;
  }
  // the slow lane's next step DOWN, from the last stretch of play (at most every GOV.sceneryEvery s); taken at the next
  // curtain, and remembered for the next load meanwhile (up: the climb)
  function wantDown(why, steps = 1) {
    const t = performance.now();
    if ((t - sceneryAt) / 1000 < GOV.sceneryEvery || want !== rung[SLOW]) return;
    let s = want;
    for (let n = 0; n < steps; n++) { s--; while (s > 0 && !changesAt(want, rung[FAST], s, rung[FAST]).length) s--; }
    s = clampL(SLOW, s); if (s === want) return;
    markCeiling(t, SLOW);
    want = goal = s; sceneryAt = t; wantWhy = why;
    if (log) console.log(`governor: the ${SLOW} wants ${s} (${why}), at the next curtain`);
    rememberNow();
  }
  // A CURTAIN: the slow lane's step taken now, from how the play went
  function atCurtain(t, scene) {
    const recent = ride.filter((r) => r[0] > t - 12000);
    if (recent.length >= 16 && want === rung[SLOW]) {
      const spareShare = recent.filter((r) => r[1]).length / recent.length, slow = recent.filter((r) => r[2]).length / recent.length;
      const pN = bandPos(FAST, rung[FAST]), sN = bandPos(SLOW, want);
      const fr = recent.filter((r) => r[3]).map((r) => r[3]), fpsR = fr.length ? fr.reduce((a, b) => a + b, 0) / fr.length : downAt();
      if (slow > 0.3 && (rung[FAST] === 0 || pN < sN - GOV.ahead)) wantDown(`too slow ${words.playing} (${Math.round(slow * 100)}% of the last stretch, ${fpsR.toFixed(0)} fps) with the ${FAST} lane low`, fallBy(fpsR));
      else if (spareShare > 0.8 && (rung[FAST] === top[FAST] || pN >= sN)) climb(t, `spare time ${words.playing} (${Math.round(spareShare * 100)}% of the last stretch)`);
      else if (spareShare < 0.2 && pN < sN - GOV.ahead * 2) wantDown(`the ${FAST} lane well behind the ${SLOW}: room made for ${FAST}`);
    }
    // (the climb's steps waiting: up to GOV.curtainMost of them now)
    if (want === rung[SLOW] && goal > want) { want = Math.min(goal, want + (sCeil.n ? 1 : GOV.curtainMost)); wantWhy = goalWhy; }
    applyWanted(scene);
  }
  function applyWanted(scene) {
    // (a dial waiting from an earlier curtain: its turn now, at one of its own)
    for (const k of due(scene)) { const a = wait[k]; delete wait[k]; if (eff(k) !== a) { tell(k); note(k, a, scene); } }
    if (want === rung[SLOW]) return;
    // (a dial that can't change behind this curtain (Mathwood's resolution behind a paused screen: it would go blank) is held
    // at its level, to change at one of its own (`waits`); the rest of the step goes now)
    const moving = changesAt(rung[SLOW], rung[FAST], want, rung[FAST]);
    const held = moving.filter((k) => waits[k] && !waits[k].includes(scene));
    for (const k of held) if (wait[k] == null) wait[k] = eff(k);
    const up = want > rung[SLOW];
    set(want, rung[FAST], `${wantWhy || 'asked'} (at a curtain: ${scene}${held.map((k) => `; the ${(DIALS[k].label || k).toLowerCase()} waits for ${oneOf(waits[k])}`).join('')})`, up ? 'up' : 'down', SLOW);
    if (up) { sCeil.to = want; sCeil.upAt = performance.now(); }
    if (!up || goal < want) goal = want;
    rememberNow();
  }
  function note(k, a, scene) {
    last = { kind: eff(k) > a ? 'up' : 'down', lane: SLOW, [SLOW]: rung[SLOW], [FAST]: rung[FAST], why: `its turn (${scene})`, moved: [`${k} ${DIALS[k].levels[a].name} → ${DIALS[k].levels[eff(k)].name}`], at: Date.now() };
    journal.push(last); if (journal.length > 40) journal.shift(); changed.any = changed[SLOW] = performance.now();
  }
  // WHAT THE NEXT LOAD STARTS FROM: the goal and its band (a band falling here is held back: see NO FLAPPING above)
  function rememberNow() {
    if (pinned) return;
    const s = Math.max(want, goal), b = bandOf(s), now = Date.now();
    if (b !== memBand) {
      const fell = TIERS.indexOf(b) < TIERS.indexOf(memBand);
      if (fell) {
        const soon = (now - memBandAt) / 1000 < GOV.bandProbe, n = soon ? ((holds[memBand] && holds[memBand].n) || 0) + 1 : 0;
        holds[memBand] = { n, until: now + (soon ? Math.min(GOV.bandHold[1], GOV.bandHold[0] * 2 ** (n - 1)) : GOV.bandRest) * 1000 };
        if (log) console.log(`governor: the ${memBand} band fell after ${Math.round((now - memBandAt) / 1000)} s: not again for ${Math.round((holds[memBand].until - now) / 60000)} min`);
      }
      memBandAt = fell ? Math.min(cameUp[b] ?? memBandAt, memBandAt) : now;
      if (!fell) cameUp[b] = now;
      memBand = b;
    }
    remember(gpu, { v: LADDER_V, [SLOW]: s, [FAST]: rung[FAST], band: b, hz: hz || null, hold: holds });
  }
  G.forget = () => remember(gpu, null);
  // (rigs: one dial held at a level, whatever the rungs say (null lets it go); the governor itself held still meanwhile)
  G.dev = { samples(sec = 4) { const t = performance.now(), out = S.filter((x) => x[0] > t - sec * 1000); const med = (i) => { const a = out.map((x) => x[i]).filter((v) => v != null).sort((p, q) => p - q); return a.length ? a[a.length >> 1] : null; }; return { n: out.length, dt: med(1), work: med(2), gpu: med(3) }; },
    dial(k, l) { if (l == null) delete over[k]; else over[k] = Math.max(0, Math.min(DIALS[k].levels.length - 1, l)); tell(k); return value(k); }, hold(on = true) { G.held = !!on; } };

  G.state = () => {
    const dials = {};
    for (const k of Object.keys(DIALS)) dials[k] = { lane: DIALS[k].lane, level: eff(k), want: levels[k], waiting: wait[k] != null, name: DIALS[k].levels[eff(k)].name, of: DIALS[k].levels.length, limit: limits[k] ? limits[k].most : null, why: limits[k] ? limits[k].why : '', reload: !!(limits[k] && limits[k].reload), live: DIALS[k].live, heard: G.listening(k) };
    const c = []; for (const [r, until] of ceiling) if (until > performance.now()) c.push({ rung: r, for: Math.round((until - performance.now()) / 1000) });
    if (sCeil.until > performance.now()) c.push({ rung: SLOW + ':' + sCeil.at + ' and up', for: Math.round((sCeil.until - performance.now()) / 1000) });
    const H = hz || 60;
    return { auto: !pinned, pinned, [SLOW]: rung[SLOW], [FAST]: rung[FAST], want, goal, nextBand: bandOf(Math.max(want, goal)), holds: { ...holds }, top: { ...top }, start: { [SLOW]: { ...START[SLOW] }, [FAST]: { ...START[FAST] } }, band: bandOf(rung[SLOW]), wantBand: bandOf(want), loadBand, gpu, mobile,
      scene: sceneNow(), fps: +fpsNow.toFixed(1), hz: hz || null, work: workNow != null ? +workNow.toFixed(2) : null, gpuMs: gpuNow != null ? +gpuNow.toFixed(2) : null, timer: !!tq, hitches,
      add: H > 65 ? `over ${GOV.addFps} fps for ${GOV.addWin} s` : `at ${H} fps with the frame's work${tq ? ' and the GPU\'s' : ''} under ${(GOV.spare * 1000 / H).toFixed(1)} ms (70% of ${(1000 / H).toFixed(1)}) for ${GOV.addWin} s`,
      takeAway: `under ${downAt().toFixed(0)} fps for ${GOV.downWin} s`, signal: sig, dials, last, log: journal.slice(-12), ceilings: c, remembered: recall(gpu),
      memory: gpuMemory(renderer) ? gpuMemory(renderer).total() : null };
  };

  // ── THE ?perf OVERLAY ────────────────────────────────────────────────────────────────────────────────────────────
  let box = null, boxT = 0;
  if (Q.has('perf')) {
    box = document.createElement('div');
    box.className = overlay.className;
    box.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:27;max-width:min(600px,calc(100vw - 16px));font:11px/1.35 ui-monospace,Menlo,monospace;color:#eef3df;background:rgba(0,0,0,.58);padding:6px 8px;border-radius:6px;pointer-events:none;white-space:pre-wrap';
    document.body.appendChild(box);
    const paint = () => {
      if (disposed) return;
      boxT = setTimeout(paint, 500);
      const s = G.state(), d = s.dials, ago = s.last ? Math.round((Date.now() - s.last.at) / 1000) : null;
      const row = (lane) => Object.keys(DIALS).filter((k) => DIALS[k].lane === lane).map((k) => `${overlay.short[k] || k} ${d[k].name}${d[k].reload && d[k].want > d[k].limit ? '*' : ''}${d[k].waiting ? '~' : ''}${d[k].heard ? '' : '°'}`).join(' · ');
      const mem = s.memory ? ` · card memory ~${s.memory.mb} MB (pictures ${s.memory.textures}, screen ${s.memory.screen}, buffers ${s.memory.buffers})` : '';
      box.textContent = `${s.auto ? 'AUTO' : 'pinned ' + s.pinned} · ${s.fps} fps${s.hz ? ` (${s.hz} Hz)` : ''} · work ${s.work ?? '-'} ms${s.timer ? ` · GPU ${s.gpuMs ?? '-'} ms` : ''} · ${s.scene}${mem}\n`
        + `${SLOW} ${s[SLOW]}/${s.top[SLOW]}${s.want !== s[SLOW] ? ` (wants ${s.want} at a curtain)` : ''}${s.goal > s.want ? ` (climbing to ${s.goal}: ${s.nextBand} on the next load)` : ''} · ${FAST} ${s[FAST]}/${s.top[FAST]} · band ${s.band} (loaded ${s.loadBand})\n`
        + `add: ${s.add}  [${s.signal.ok ? 'yes' : 'no'}: ${s.signal.why}]\ntake away: ${s.takeAway}\n`
        + (s.last ? `${s.last.kind === 'up' ? '▲' : s.last.kind === 'down' ? '▼' : '•'} ${s.last.lane} ${s.last.moved.join('; ') || '-'}  (${s.last.why}) ${ago}s ago\n` : '')
        + (s.ceilings.length ? `ceiling: ${s.ceilings.map((c) => `${c.rung} for ${c.for}s`).join(', ')}\n` : '')
        + `${row(FAST)}\n${row(SLOW)}`
        + (Object.values(d).some((x) => x.reload && x.want > x.limit) ? '\n* held back until a reload' : '') + (Object.values(d).some((x) => x.waiting) ? `  ~ waits for ${oneOf([...new Set(Object.keys(wait).flatMap((k) => waits[k]))])}` : '') + (Object.values(d).some((x) => !x.heard) ? '  ° nothing listening yet' : '');
    };
    paint();
  }

  G.dispose = () => { disposed = true; clearTimeout(boxT); if (box) box.remove(); document.removeEventListener('visibilitychange', onVis); renderer.domElement.removeEventListener('webglcontextlost', onLost, false); offRestored(); subs.clear(); };
  // (w: the game's world, anything with a render(); w.governor; only the frames its render draws are measured, and the GPU's time for each)
  G.attach = (w) => { W = w; w.governor = G; const r0 = w.render; w.render = (...a) => { G.drew(); gpuBegin(); try { return r0(...a); } finally { gpuEnd(); } }; return G; };
  if (W) G.attach(W);
  window[K.game.handle] = G;   // (rigs and the console: Mathwood's MVGOV)
  return G;
}
