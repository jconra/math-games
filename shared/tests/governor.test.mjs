// THE SHARED GOVERNOR WITH OTHER GAMES' TABLES (shared/governor.js), on a pretend machine (pretend.mjs): a made-up harbour
// game climbs and falls by the same rules as Mathwood, turns its slow lane only behind its own curtains, and keeps a memory of
// its own; the labs' dials become a game's tables; and the worked example in GOVERNOR.md runs as it stands there. Mathwood's
// own dials and climb: mathwood-valley/tests/governor*.test.mjs.
//   node --test shared/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { PRETEND, CARD, renderer, play, muted } from './pretend.mjs';
import { governorFor, dialsFrom, RULES } from '../governor.js';
import { memoryFor, TIERS } from '../quality.js';
import * as MATHWOOD from '../../mathwood-valley/world/governor.js';
import * as MWQUALITY from '../../mathwood-valley/world/quality.js';
import { DIALS as HOLO, ORDER as HOLO_ORDER } from '../../labs/holo-ui/dials.js';

// ── A HARBOUR GAME: lanes, dials and curtains of its own ──
const L = (...names) => names.map((name, i) => ({ name: String(name), v: i }));
const harbour = (more = {}) => ({
  memory: memoryFor({ rungs: 'harbour.governor', choice: 'harbour.quality', lanes: { slow: 'view', fast: 'boats' } }),
  dials: {
    sharp: { label: 'Sharpness', lane: 'view', live: 'live', levels: L('half', 'full', 'double') }, waves: { label: 'Waves', lane: 'view', live: 'live', levels: L('flat', 'low', 'high', 'storm') },
    gulls: { label: 'Gulls', lane: 'view', live: 'live', levels: L('none', 'some', 'many') }, sails: { label: 'Boats', lane: 'boats', live: 'live', levels: L(2, 5, 9, 14, 20) },
  },
  ladders: { view: [['waves', 1], ['sharp', 1], ['gulls', 1], '|normal', ['waves', 2], ['sharp', 2], '|gaming', ['waves', 3], ['gulls', 2]], boats: [['sails', 1], '|normal', ['sails', 2], '|gaming', ['sails', 3], ['sails', 4]] },
  curtains: { quay: { steps: true }, chart: {}, below: {} }, waits: { sharp: ['quay', 'below'] }, handle: 'HARBOURGOV', ...more,
});
function open(K, { tier = 'normal', source = 'detected', search = '', gl2 = true } = {}) {
  location.search = search;
  const G = K.makeGovernor({ renderer: renderer({ gl2 }), quality: { tier, source } }), W = { render() {} };
  G.attach(W); for (const k of Object.keys(K.DIALS)) G.on(k, () => {});
  location.search = ''; return { G, W };
}
const wipe = () => PRETEND.store.clear();
// the slow lane's changes in a run that were made in play
const inPlay = (seen, lane) => seen.filter((x) => x.lane === lane && x.scene === 'play');

test('another game adds over 60 and takes away under 50: the fast lane first, one step at a time, no sooner than the rules say', () => {
  wipe(); const K = governorFor(harbour()), { G, W } = open(K);
  assert.deepEqual([G.view, G.boats], [K.START.view.normal, K.START.boats.normal]);
  const up = play(G, W, 40, { work: () => 5, hz: 144 });
  assert.equal(G.boats, K.TOP.boats, 'smooth: every boat in'); assert.equal(inPlay(up, 'view').length, 0, 'the slow lane never moves in play');
  for (const [i, x] of up.entries()) { assert.equal(x.to - x.from, 1, 'one step up at a time'); assert.ok(x.t - (i ? up[i - 1].t : 0) >= K.GOV.upAfter - 0.1, `${x.t}`); }
  const same = play(G, W, 30, { work: () => 18, hz: 144 }); assert.deepEqual(same, [], 'between 50 and 60 nothing moves');
  const down = play(G, W, 40, { work: () => 25, hz: 144 });   // (40 fps)
  assert.equal(G.boats, 0, 'slow: the boats go first'); assert.equal(inPlay(down, 'view').length, 0);
  for (const [i, x] of down.entries()) { assert.ok(x.from - x.to <= 2, 'at 40 fps two at a time at most'); if (i) assert.ok(x.t - down[i - 1].t >= K.GOV.downAfter - 0.1, `${x.t}`); }
  assert.ok(G.wanted < G.view, 'then the slow lane has a step down waiting for a curtain');
  G.dispose();
});

test('on a 60 Hz screen it adds only with the frame\'s work under 70% of the interval', () => {
  wipe(); const K = governorFor(harbour()), a = open(K);
  play(a.G, a.W, 40, { work: () => 13, hz: 60 }); assert.equal(a.G.boats, K.START.boats.normal, '13 ms of 16.7: no room');
  play(a.G, a.W, 40, { work: () => 9, hz: 60 }); assert.equal(a.G.boats, K.TOP.boats, '9 ms: room');
  a.G.dispose();
});

test('the slow lane turns only behind this game\'s own curtains, and a dial that waits only behind its own', async () => {
  wipe(); const K = governorFor(harbour()), { G, W } = open(K, { tier: 'potato', source: 'detected' });
  // smooth play with the chart opened (nothing drawn there) for 2 s every 30
  const chart = (t) => (t % 30 > 28 ? 'chart' : 'play'), seen = play(G, W, 150, { scene: chart, draws: (s) => s !== 'chart' });
  const view = seen.filter((x) => x.lane === 'view'); assert.ok(view.length && view.every((x) => x.scene === 'chart'), JSON.stringify(view));
  assert.equal(G.view, K.START.view.normal, 'as far as the start of the band above this load\'s');
  let s = G.state(); assert.equal(s.dials.sharp.level, 0, 'the sharpness is held behind the chart'); assert.equal(s.dials.sharp.waiting, true); assert.equal(s.dials.waves.level, 1);
  assert.ok(s.log.some((x) => /the sharpness waits for the quay or the below/.test(x.why)), JSON.stringify(s.log.map((x) => x.why)));
  play(G, W, 3, { scene: () => 'below' }); s = G.state(); assert.equal(s.dials.sharp.level, 1, 'its turn below'); assert.equal(s.dials.sharp.waiting, false);
  // Mathwood's own names hide nothing here
  G.set(0, 0); const said = await muted(() => play(G, W, 90, { scene: (t) => (t % 30 > 20 ? 'paused' : 'play') }));
  assert.equal(said.filter((x) => x.lane === 'view').length, 0, 'an unknown scene is play'); assert.equal(PRETEND.warned.filter((x) => /no curtain called 'paused'/.test(x)).length, 1, 'said once');
  G.dispose();
});

test('at a curtain that steps the slow lane walks by the frame rate itself, both ways', () => {
  wipe(); const K = governorFor(harbour()), { G, W } = open(K, { tier: 'potato' });
  play(G, W, 120, { scene: () => 'quay' }); assert.equal(G.view, K.TOP.view); assert.equal(G.boats, 0, 'the fast lane still');
  play(G, W, 120, { scene: () => 'quay', work: () => 40 }); assert.equal(G.view, 0);
  G.dispose();
});

test('each game remembers for itself: the rungs and a tier chosen by hand', () => {
  wipe(); const K = governorFor(harbour()), a = open(K);
  play(a.G, a.W, 60, { work: () => 5 });
  const mine = JSON.parse(PRETEND.store.get('harbour.governor')).cards[CARD];
  assert.equal(mine.boats, K.TOP.boats); assert.equal(mine.v, K.LADDER_V); assert.ok('view' in mine && !('scenery' in mine) && !('people' in mine));
  assert.equal(MWQUALITY.recall(CARD), null); assert.equal(PRETEND.store.has('mathwood.governor'), false);
  a.G.pin('gaming'); assert.equal(K.memory.savedTier(), 'gaming'); assert.equal(MWQUALITY.savedTier(), null, 'Mathwood keeps its Auto');
  a.G.pin(null); assert.equal(K.memory.savedTier(), null); a.G.dispose();
  // and the other way: Mathwood's rungs and choice are nothing to the harbour
  const kept = PRETEND.store.get('harbour.governor');
  MWQUALITY.remember(CARD, { v: MATHWOOD.LADDER_V, scenery: 40, people: 20, band: 'gaming' }); MWQUALITY.saveTier('potato');
  assert.equal(PRETEND.store.get('harbour.governor'), kept); assert.deepEqual(K.memory.recall(CARD), mine);
  const q = K.memory.chooseTier(renderer()); assert.equal(q.source, 'remembered'); assert.equal(q.tier, mine.band); assert.equal(MWQUALITY.chooseTier(renderer()).source, 'saved');
  // the next load carries on from the rungs held
  const b = open(K, { tier: q.tier, source: q.source }); assert.deepEqual([b.G.view, b.G.boats], [mine.view, mine.boats]); b.G.dispose();
  // rungs from other ladders are read by their band instead
  const T = harbour(); T.ladders.boats.push(T.ladders.boats.pop()); T.dials.sails.levels.push({ name: '30', v: 5 }); T.ladders.boats.push(['sails', 5]);
  const K2 = governorFor(T), c = open(K2, { tier: q.tier, source: q.source }); assert.equal(c.G.boats, K2.START.boats[q.tier]); c.G.dispose();
  assert.throws(() => memoryFor({ rungs: 'x', choice: 'x', lanes: { slow: 'a', fast: 'b' } })); assert.throws(() => memoryFor({ rungs: 'x', choice: 'y' }));
});

test('the same rules, step for step: Mathwood\'s tables under other names walk the very same rungs', () => {
  wipe(); const ren = (o, f) => Object.fromEntries(Object.entries(o).map(([k, v]) => [f(k), v])), lane = { scenery: 'land', people: 'crowds' };
  const other = governorFor({
    memory: memoryFor({ rungs: 'other.governor', choice: 'other.quality', lanes: { slow: 'land', fast: 'crowds' } }),
    dials: Object.fromEntries(Object.entries(MATHWOOD.DIALS).map(([k, d]) => ['my ' + k, { ...d, lane: lane[d.lane] }])),
    ladders: ren(Object.fromEntries(Object.entries(MATHWOOD.LADDERS).map(([l, a]) => [l, a.map((s) => (Array.isArray(s) ? ['my ' + s[0], s[1]] : s))])), (l) => lane[l]),
    curtains: { lobby: { steps: true }, menu: {} }, waits: { 'my ratio': ['lobby'] }, handle: 'OTHERGOV',
  });
  // the same half hour for each: smooth, then dear, then smooth, a curtain every 25 s, each frame as dear as the rungs held
  const back = PRETEND.now;
  const walk = (K, tier, names) => {
    const t0 = PRETEND.now, { G, W } = open(K, { tier }), [slow, fast] = K.LANES;
    const seen = play(G, W, 1800, { hz: 75, work: (g) => 3 + g[slow] * 0.12 + g[fast] * 0.2 + ((PRETEND.now - t0) % 600000 > 400000 ? 16 : 0), scene: (t) => names[t < 20 ? 0 : t % 25 > 23 ? 1 : 2], draws: (s) => s !== names[1] });
    const out = { seen: seen.map((x) => [x.t, x.lane === slow ? 'slow' : 'fast', x.from, x.to, names.indexOf(x.scene)].join(' ')), end: [G[slow], G[fast], G.wanted, G.goal], levels: Object.keys(K.DIALS).map((k) => G.level(k)) };
    G.dispose(); return out;
  };
  for (const tier of TIERS) {
    // (each from the same moment of the pretend clock, so its sums round alike)
    PRETEND.now = 1e7; const a = walk(MATHWOOD, tier, ['title', 'paused', 'play']);
    PRETEND.now = 1e7; const b = walk(other, tier, ['lobby', 'menu', 'play']);
    assert.ok(a.seen.length > 20, `${a.seen.length} changes`); assert.deepEqual(b, a, tier); wipe();
  }
  PRETEND.now = back + 1e7;
});

test('the numbers are every game\'s own: one game\'s changed rules move no other\'s', () => {
  const K = governorFor(harbour({ rules: { hold: 5, deep: 3 } })), J = governorFor(harbour());
  assert.equal(K.GOV.hold, 5); assert.equal(K.GOV.deep, 3); assert.equal(J.GOV.hold, RULES.hold);
  K.GOV.bandHold[0] = 1; assert.equal(J.GOV.bandHold[0], 1800); assert.equal(RULES.bandHold[0], 1800); assert.equal(MATHWOOD.GOV.bandHold[0], 1800);
  assert.equal(RULES.mist, undefined, 'Mathwood\'s fog is Mathwood\'s'); assert.equal(MATHWOOD.GOV.mist, 0.85);
});

test('tables that could never work are refused, with the reason', () => {
  const bad = (change, why) => { const T = harbour(); change(T); assert.throws(() => governorFor(T), why); };
  bad((T) => { T.ladders.view.push(['fog', 1]); }, /'fog', which is not a dial/); bad((T) => { T.ladders.view.push(['sails', 1]); }, /in the lane 'boats'/);
  bad((T) => { T.ladders.view.pop(); }, /'gulls' never reaches its top/); bad((T) => { T.ladders.view.shift(); }, /'waves' to 2 from 0/);
  bad((T) => { T.ladders.boats = T.ladders.boats.filter((s) => s !== '|gaming'); }, /marks/); bad((T) => { T.dials.gulls.lane = 'air'; }, /neither 'view' nor 'boats'/);
  bad((T) => { T.waits = { sharp: ['cellar'] }; }, /cellar/); bad((T) => { T.waits = { sails: ['quay'] }; }, /not a dial of the lane 'view'/); bad((T) => { delete T.curtains; }, /curtains/);
  bad((T) => { T.memory = memoryFor({ rungs: 'a', choice: 'b', lanes: { slow: 'view', fast: 'top' } }); }, /'top'/); bad((T) => { delete T.memory; }, /no memory/); bad((T) => { T.heardFirst = 'fog'; }, /heardFirst/);
});

test('the labs\' dials: given up in their own order, each heard through its own on()', () => {
  // (the lab's dials are put back as they were after: they are one table for the whole page)
  const was = Object.fromEntries(Object.entries(HOLO).map(([k, d]) => [k, d.step])), fast = ['beam', 'rays'], slow = HOLO_ORDER.filter((k) => !fast.includes(k));
  const T = dialsFrom({ dials: HOLO, order: HOLO_ORDER, lanes: { view: slow, boats: fast } });
  const K = governorFor(harbour({ dials: T.dials, ladders: T.ladders, waits: { sharpness: ['quay'] } }));
  for (const [i, tier] of TIERS.entries()) { const at = K.levelsAt(K.START.view[tier], K.START.boats[tier]); for (const [k, d] of Object.entries(HOLO)) assert.equal(at[k], d.tiers[i], `${tier} ${k}`); }
  // going down from gaming: in the lab's order, all the way round to normal, then again to potato
  const downs = []; for (let r = K.TOP.view; r > 0; r--) { const [k] = K.STEPS.view[r - 1]; if (downs.at(-1) !== k) downs.push(k); }
  const moves = (i) => slow.filter((k) => HOLO[k].tiers[i] > HOLO[k].tiers[i - 1]); assert.deepEqual(downs, [...moves(2), ...moves(1)]);
  assert.equal(downs[0], 'plants'); assert.equal(downs.at(-1), 'sharpness', 'the picture\'s sharpness last');
  assert.deepEqual(T.dials.sharpness.levels, [{ name: '1x', v: 1 }, { name: '1.5x', v: 1.5 }, { name: '2x', v: 2 }]);
  // the governor turns the lab's own dials
  const { G, W } = open(K, { tier: 'potato' }), off = T.follow(G); for (const d of Object.values(HOLO)) assert.equal(d.step, 0, d.name);
  G.set(K.START.view.gaming, K.START.boats.normal); assert.equal(HOLO.plants.step, 2); assert.equal(HOLO.beam.step, HOLO.beam.tiers[1]);
  play(G, W, 60, { work: () => 40 }); assert.equal(HOLO.beam.step, 0, 'too slow: the fast lane goes'); assert.equal(HOLO.plants.step, 2, 'the plants wait for a curtain');
  play(G, W, 2, { scene: () => 'chart', draws: () => false }); assert.ok(HOLO.plants.step < 2, 'and go behind one');
  off(); G.set(0, 0); assert.notEqual(HOLO.sharpness.step, 0, 'let go of'); G.dispose(); for (const [k, s] of Object.entries(was)) HOLO[k].set(s);
});

test('dials with no tiers said take the middle and the top; what doesn\'t fit is refused', () => {
  const d = (n, tiers) => ({ name: 'd', steps: Array.from({ length: n }, (x, i) => 's' + i), set() {}, ...(tiers ? { tiers } : {}) });
  const T = dialsFrom({ dials: { a: d(2), b: d(3), c: d(4), e: d(5, [0, 1, 2]) }, order: ['e', 'c', 'b', 'a'], lanes: { view: ['a', 'b', 'c', 'e'], boats: [] } });
  assert.deepEqual(T.ladders.view, [['a', 1], ['b', 1], ['c', 1], ['c', 2], ['e', 1], '|normal', ['b', 2], ['c', 3], ['e', 2], '|gaming', ['e', 3], ['e', 4]]);
  assert.deepEqual(T.ladders.boats, ['|normal', '|gaming']); assert.deepEqual(T.dials.c.levels[2], { name: 's2', v: 2 });
  const lanes = { view: ['a'], boats: [] };
  assert.throws(() => dialsFrom({ dials: { a: d(3, [1, 1, 2]) }, order: ['a'], lanes }), /potato/); assert.throws(() => dialsFrom({ dials: { a: d(3, [0, 2, 1]) }, order: ['a'], lanes }), /tiers/);
  assert.throws(() => dialsFrom({ dials: { a: d(3) }, order: [], lanes }), /order/); assert.throws(() => dialsFrom({ dials: { a: d(3) }, order: ['a', 'z'], lanes }), /'z' is not a dial/);
  assert.throws(() => dialsFrom({ dials: { a: d(3), b: d(2) }, order: ['a', 'b'], lanes }), /'b' is in no lane/); assert.throws(() => dialsFrom({ dials: { a: d(3) }, order: ['a'], lanes: { view: ['a'], boats: ['a'] } }), /two lanes/);
});

test('a game with nothing on its fast lane: the slow lane climbs and falls alone', () => {
  wipe(); const T = harbour(); delete T.dials.sails; T.ladders.boats = ['|normal', '|gaming']; const K = governorFor(T), { G, W } = open(K, { tier: 'potato' });
  assert.equal(K.bandPos('boats', 0), 3, 'an empty lane is always at its top');
  const chart = (t) => (t % 30 > 28 ? 'chart' : 'play'), how = { scene: chart, draws: (s) => s !== 'chart' };
  play(G, W, 150, how); assert.equal(G.view, K.START.view.normal); play(G, W, 150, { ...how, work: () => 19 }); assert.equal(G.view, K.START.view.normal, 'no room to add, fast enough: nothing given up to make room for a lane with nothing on it');
  play(G, W, 300, { ...how, work: () => 40 }); assert.equal(G.view, 0); G.dispose();
});

test('the address: where to start, pinned, and each game\'s own handle on the page', () => {
  wipe(); const K = governorFor(harbour()), at = (search, quality) => { const { G } = open(K, { search, ...quality }), s = G.state(); G.dispose(); return [s.view, s.boats, s.auto]; };
  assert.deepEqual(at('?gov=gaming'), [K.START.view.gaming, K.START.boats.gaming, true]); assert.deepEqual(at('?gov=2,3'), [2, 3, true]); assert.deepEqual(at('?gov=99,99'), [K.TOP.view, K.TOP.boats, true]);
  assert.deepEqual(at('?gov=off'), [K.START.view.normal, K.START.boats.normal, false]); assert.deepEqual(at('', { source: 'forced' }), [K.START.view.normal, K.START.boats.normal, false]); assert.equal(at('?auto', { source: 'forced' })[2], true);
  window.MVGOV = 'Mathwood\'s'; const { G } = open(K); assert.equal(window.HARBOURGOV, G); assert.equal(window.MVGOV, 'Mathwood\'s'); G.dispose(); delete window.MVGOV;
});

test('GOVERNOR.md\'s worked example, run as it stands there', async () => {
  wipe(); const md = readFileSync(new URL('../GOVERNOR.md', import.meta.url), 'utf8'), dir = mkdtempSync(join(tmpdir(), 'governor-example-')), files = [];
  try {
    mkdirSync(join(dir, 'island')); writeFileSync(join(dir, 'package.json'), '{ "type": "module" }');
    for (const [, code] of md.matchAll(/```js\n([\s\S]*?)```/g)) {
      const name = code.match(/^\/\/ (island\/\w+\.js)/)[1]; files.push(name);
      writeFileSync(join(dir, name), code.replaceAll("'../shared/", `'${new URL('../', import.meta.url).href}`));
    }
    assert.deepEqual(files, ['island/quality.js', 'island/dials.js', 'island/governor.js', 'island/main.js']);
    const get = (f) => import(pathToFileURL(join(dir, 'island', f)).href), { start } = await get('main.js'), { DIALS, on } = await get('dials.js'), { K } = await get('governor.js');
    const herd = { most: 0 }; on('drawn', (most) => { herd.most = most; });
    const island = { onTitle: false, screenOpen: false, mapOpen: false, inControlRoom: false, doorShut: false, updates: 0, ms: 5, update() { this.updates++; }, draw() { PRETEND.now += this.ms; } };
    const { G, quality, world, frame } = start(renderer(), island);
    assert.equal(quality.tier, 'normal'); assert.equal(herd.most, 8); assert.equal(window.ISLANDGOV, G); assert.equal(world.governor, G);
    // (the game's own frames, on a 144 Hz screen)
    const run = (secs) => { const end = PRETEND.now + secs * 1000; while (PRETEND.now < end) { const t = PRETEND.now; frame(); PRETEND.now = Math.max(PRETEND.now, t + 1000 / 144); const q = PRETEND.raf; PRETEND.raf = []; for (const f of q) f(PRETEND.now); } };
    run(120); assert.equal(herd.most, 24, 'smooth: every animal in full'); assert.equal(DIALS.shadows.step, 1, 'the shadows wait for a curtain'); assert.ok(G.goal > G.scenery, 'and are on their way up');
    island.screenOpen = true; run(1); assert.equal(G.state().scene, 'hologram'); assert.equal(DIALS.shadows.step, 2, 'changed behind the hologram'); assert.equal(DIALS.sharpness.step, 1, 'the resolution not'); assert.equal(G.state().dials.sharpness.waiting, true);
    island.screenOpen = false; run(5); island.inControlRoom = true; run(2); assert.equal(G.state().scene, 'play', 'the door open: no curtain'); assert.equal(DIALS.sharpness.step, 1);
    island.doorShut = true; run(1); assert.equal(G.state().scene, 'controlRoom'); assert.equal(DIALS.sharpness.step, 3, 'its turn, the door shut');
    island.inControlRoom = island.doorShut = false; island.ms = 40; const before = G.scenery; run(60); assert.equal(herd.most, 4, 'slow: the animals first'); assert.equal(G.scenery, before);
    island.mapOpen = true; run(1); assert.ok(G.scenery < before, 'then the view, behind the map');
    assert.equal(K.memory.recall(CARD).animals, 0); assert.deepEqual([...PRETEND.store.keys()], ['island.governor']); G.dispose();
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
