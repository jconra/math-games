// OVER A RIVER WITH YOU (ford.js, tame.js `waters`, tamerules.js `river`): "your small animals come over behind you, the big ones wait"; "Big ones could ford the river".
//   node --test labs/ecosystem-rt/tests/ford.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { loadLand } from '../island.js?v=34'; import { makeSim } from '../sim.js?v=53'; import { SPECIES } from '../species.js?v=39'; import { TICK } from '../world.js?v=38'; import { tellFolk, folkNow, TAME } from '../tame.js?v=10'; import { wadeOf } from '../sea.js?v=45'; import { changeFence } from '../fence.js?v=1'; import { LANDING } from '../../dino/clearing.js?v=2';
const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../lands', import.meta.url))), begin = () => { const s = makeSim({ seed: 1, world: { clearing: { x: LANDING[0].x, z: LANDING[0].z, r: 12.5 } } }, { land: L }); tellFolk(s, { people: [null] }); return s; };
// (two places on this island's rivers: from the first bank to the second, some 40 m apart. At FORD a grown Triceratops finds shallow water near by; at DEEP there is none within a long walk)
const FORD = [998.3, 2509.6, 980.7, 2467.1], DEEP = [2212.9, 3029.4, 2205.1, 2990.1], legs = (a) => TAME.river.legs * wadeOf(a) / 0.7;
function mine(sim, kind, [x, y]) { const a = sim.animals.filter((q) => SPECIES[q.k].id === kind && q.grow >= 1)[0]; tellFolk(sim, { own: a.id }); tellFolk(sim, { runs: { id: a.id, v: 4.6 } }); tellFolk(sim, { bring: { id: a.id, x, y } }); assert.ok(Math.hypot(a.x - x, a.y - y) < 0.1, 'it could not be set down there'); tellFolk(sim, { people: [[x + 5, y, 0]] }); tellFolk(sim, { order: { id: a.id, what: 'follow', who: 0 } }); return a; }
function goes(sim, a, [x, y], secs, each = () => {}) { const W = sim.world.ford(); let deepest = 0; for (let i = 0; i < secs / TICK; i++) { tellFolk(sim, { people: [[x, y, 0]] }); a.water = 1; a.energy = a.eMax; sim.runTo(sim.tick + 1); deepest = Math.max(deepest, W.depth(a.x, a.y)); each(folkNow(sim).mine.find((m) => m.id === a.id)); if (Math.hypot(a.x - x, a.y - y) < a.len / 2 + 5) return { there: i * TICK, deepest }; } return { there: null, deepest }; }

test('a big one goes round by a place low enough for its legs, and comes to you on the other bank', () => {
  const sim = begin(), a = mine(sim, 'horned', FORD), W = sim.world.ford(), to = FORD.slice(2), way = W.way(FORD[0], FORD[1], ...to, a.m, legs(a)); assert.ok(a.m > TAME.river.big); assert.ok(!W.free(FORD[0], FORD[1], ...to, legs(a)), 'the straight way is not deep'); assert.ok(way.pts && way.long < TAME.river.most);
  let fords = false, bank = false; const r = goes(sim, a, to, 200, (m) => { fords ||= !!m.fords; bank ||= !!m.bank; }); assert.ok(r.there !== null, 'it never came'); assert.ok(r.deepest < 1.75 * legs(a) && r.deepest < 2, 'through water ' + r.deepest); assert.ok(fords && !bank); assert.ok(!folkNow(sim).mine[0].bank);
  // (each piece of that way keeps out of the deep, and begins and ends where it should)
  let p = FORD; for (const q of way.pts) { assert.ok(W.free(p[0], p[1], q[0], q[1], legs(a))); p = q; } assert.ok(Math.hypot(p[0] - to[0], p[1] - to[1]) < 6);
});
test('where there is no such place near by it waits on the bank, dry and turned to you, and says so; you come back, and it is with you again', () => {
  const sim = begin(), a = mine(sim, 'horned', DEEP), W = sim.world.ford(), way = W.way(...DEEP, a.m, legs(a)); assert.ok(way === null || way.long > TAME.river.most); let bank = 0, n = 0; const r = goes(sim, a, DEEP.slice(2), 150, (m) => { n++; if (m.bank) bank++; }); assert.equal(r.there, null); assert.ok(bank > n * 0.8, bank + ' of ' + n); assert.equal(r.deepest, 0, 'it stands in the river'); assert.ok(Math.hypot(a.x - DEEP[2], a.y - DEEP[3]) < 45);
  const w = Math.atan2(DEEP[3] - a.y, DEEP[2] - a.x) - a.h; assert.ok(Math.cos(w) > 0.7, 'it looks elsewhere'); const back = goes(sim, a, [DEEP[0] + 2, DEEP[1] + 14], 60); assert.ok(back.there !== null); assert.ok(!folkNow(sim).mine[0].bank);
  tellFolk(sim, { order: { id: a.id, what: 'stay' } }); sim.runTo(sim.tick + 4); assert.ok(!folkNow(sim).mine[0].bank);
});
test('while you are still over the water, up on a bridge or in a boat, it only waits: it does not say it cannot come', () => {
  const sim = begin(), a = mine(sim, 'horned', DEEP); let said = 0; goes(sim, a, [2209, 3009.8], 30, (m) => { if (m.bank) said++; }); assert.equal(said, 0); assert.equal(sim.world.ford().depth(a.x, a.y), 0);
});
test('a tall one walks straight over, and a light one swims as it always did', () => {
  const sim = begin(), W = sim.world.ford(), t = sim.animals.find((q) => SPECIES[q.k].id === 'tyrant' && q.grow >= 1), l = sim.animals.find((q) => SPECIES[q.k].id === 'runner' && q.grow >= 1); assert.ok(W.free(...DEEP, legs(t))); assert.ok(l.m < TAME.river.big); const a = mine(sim, 'runner', DEEP); let fords = false; const r = goes(sim, a, DEEP.slice(2), 60, (m) => { fords ||= !!m.fords; }); assert.ok(r.there !== null && r.there < 40, 'took ' + r.there); assert.ok(!fords); assert.ok(r.deepest > 1);
});
test('one that waded to you comes out of the river before it stops, and does not walk into you', () => {
  const sim = begin(), W = sim.world.ford(), a = mine(sim, 'horned', [2853, 1976]), to = [2833, 1943]; let wet = 0, i = 0; for (; i < 60 / TICK && (wet < 4 || a.tm.on); i++) { tellFolk(sim, { people: [[...to, 0]] }); a.water = 1; a.energy = a.eMax; sim.runTo(sim.tick + 1); if (W.depth(a.x, a.y) > 0.8) wet++; } assert.ok(wet >= 4 && i * TICK < 40, 'it never waded over'); assert.equal(W.depth(a.x, a.y), 0, 'it stopped in the river'); assert.ok(Math.hypot(a.x - to[0], a.y - to[1]) > a.len * 0.4);
  // (you stand so near the river that there is no room: it comes no nearer than it always does)
  const b = mine(sim, 'horned', [2853, 1976]); for (i = 0; i < 24 / TICK; i++) { tellFolk(sim, { people: [[2836.9, 1946.9, 0]] }); b.water = 1; b.energy = b.eMax; sim.runTo(sim.tick + 1); } assert.ok(Math.hypot(b.x - 2836.9, b.y - 1946.9) > b.len * 0.4);
});
test('sent to the foot of a bridge a light one walks there and waits for its turn; let go, it comes to you by itself; and nobody walks through the bridge', () => {
  const sim = begin(), a = mine(sim, 'runner', DEEP), foot = [DEEP[0] + 6, DEEP[1] + 4], far = DEEP.slice(2); tellFolk(sim, { over: { id: a.id, x: foot[0], y: foot[1] } }); goes(sim, a, far, 40); assert.ok(Math.hypot(a.x - foot[0], a.y - foot[1]) < 2.2, 'it is ' + Math.hypot(a.x - foot[0], a.y - foot[1]) + ' m off'); assert.equal(sim.world.ford().depth(a.x, a.y), 0);
  // (a bar from bank to bank, as labs/dino/taming.js `bar` tells it: the way over goes round it)
  const at = (k) => [DEEP[0] + (DEEP[2] - DEEP[0]) * k, DEEP[1] + (DEEP[3] - DEEP[1]) * k]; changeFence(sim, { put: [['bar b1', ...at(0.15), ...at(0.85), 0.55, false]] }); const F = sim.world.fence; tellFolk(sim, { over: { id: a.id, off: true } }); let x = a.x, y = a.y; const r = goes(sim, a, far, 60, () => { assert.ok(!F.crosses(x, y, a.x, a.y), 'through the bridge'); assert.equal(F.hits(a.x, a.y, a.h, a.bodyS, a.bodyR), 0); x = a.x; y = a.y; }); assert.ok(r.there !== null);
});
