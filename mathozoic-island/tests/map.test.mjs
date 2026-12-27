// The map in the game: the land it is made of, what is marked on it, and where things lie (src/mapland.js, labs/holo-ui/maplogic.js, src/rules.js map).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { landSteps, marked, beasts, makeMarks, makeBeen, pack, unpack, FADE, RUNS, GROWS, SQUARE } from '../src/mapland.js';
import { RULES } from '../src/rules.js';
import { landing } from '../src/place.js';
import { landAt, seenAt, standing, landsAt, northOf, SHORE, WET } from '../../labs/holo-ui/maplogic.js';
import { inClearing } from '../../labs/dino/clearing.js';
import { loadLand } from '../../labs/ecosystem-rt/island.js';

const P = landing(0), L = inClearing(await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), { x: P.x, z: P.z, y: P.y, r: 12.5 }), run = (g) => { let s, n = 0; do { s = g.next(); n++; } while (!s.done); return { ...s.value, n }; }, M = run(landSteps(L));
const kindAt = (x, z) => L.kind[L.cellAt(x, z)], spots = (kind, every) => { const out = []; for (let k = 0; k < L.kind.length; k += 1) if (L.kind[k] === kind && out.length < 1e6) out.push(k); return out.filter((_, i) => i % every === 0).map((k) => [(k % L.n + 0.5) * L.cell - L.world / 2, (Math.floor(k / L.n) + 0.5) * L.cell - L.world / 2, k]); };

test('the land of the map is the island\'s own: its heights, the level round the lab stands on, and all of it within the table', () => {
  assert.equal(M.near.n, L.n); assert.equal(M.far.n, L.n / 2); assert.ok(M.n > 8, 'read in pieces'); let worst = 0; for (const [x, z] of spots(2, 997)) { const d = Math.abs(landAt(M.near, x, z)[0] - L.heightAt(x, z)); if (d > worst) worst = d; } assert.ok(worst < 12, 'worst ' + worst);
  assert.ok(Math.abs(landAt(M.near, P.x, P.z)[0] - P.y) < 0.5); for (const kind of [1, 2, 3, 4, 5, 6]) for (const [x, z] of spots(kind, 211)) assert.ok(Math.hypot(x - M.mid.x, z - M.mid.z) <= M.reach + 1e-6); assert.ok(M.reach > 1500 && M.reach < 2000, M.reach);
});
test('water is water on the map where it is on the island, sea and river and lake, and dry land is not', () => {
  const share = (kind, every, wet, G) => { const S = spots(kind, every); return S.filter(([x, z]) => (landAt(G, x, z)[1] > SHORE) === wet).length / S.length; };
  assert.ok(share(0, 3001, true, M.near) > 0.999); assert.ok(share(5, 7, true, M.near) > 0.97, 'rivers ' + share(5, 7, true, M.near)); assert.ok(share(6, 7, true, M.near) > 0.97); assert.ok(share(2, 101, false, M.near) > 0.96, 'dry ' + share(2, 101, false, M.near)); assert.ok(share(5, 7, true, M.far) > 0.98, 'rivers on the large one');
});
test('a river on your left is on the map\'s left', () => {
  // (from the bank of a river, looking along it: the very water the game lets you drink, and the same place on the map's own grid)
  let n = 0; for (const [x, z] of spots(5, 60)) for (const a of [0, 1.3, 2.9, 4.4]) { const you = { x: x + Math.sin(a) * 22, z: z + Math.cos(a) * 22 }; if (kindAt(you.x, you.z) !== 2) continue; const heading = Math.atan2(x - you.x, z - you.z) - Math.PI / 2, q = landsAt(x, z, you, heading + Math.PI); assert.ok(q[0] < -21.9 && Math.abs(q[1]) < 0.1, JSON.stringify(q)); assert.ok(landAt(M.near, x, z)[1] > SHORE * 0.8); n++; } assert.ok(n > 100, n);
  // (heading h looks along sin h, cos h: turned to the west, north is on your right)
  const yaw = -Math.PI / 2 + Math.PI; assert.ok(Math.abs(Math.cos(northOf(yaw)) - 1) < 1e-9);
});
test('what is marked: trees, those you can fell now brighter; a felled one is a dim stump, and a young one on it is one mark, dim', () => {
  const N = { trunks: [{ id: 't1', x: 1, z: 2, wood: true }, { id: 't2', x: 3, z: 4, wood: false }, { id: 't9', x: 5, z: 5, wood: false, young: true }], stumps: [{ id: 't7', x: 6, z: 6 }, { id: 't9', x: 5, z: 5 }], boulders: [{ id: 'r1', x: 0, z: 0 }], bushes: [{ id: 'b1', x: 0, z: 0, berries: true }], animals: [{ id: 4, x: 9, z: 9 }] };
  assert.deepEqual(marked(N).map((q) => [q.id, q.kind]), [['t1', 8], ['t2', 0], ['t9', 0], ['stump t7', 0]]); assert.equal(marked({}).length, 0);
  // (the animals only by themselves: what eats meat another mark; none that swims or is in the air)
  assert.deepEqual(beasts([{ id: 4, x: 9, z: 9 }, { id: 5, x: 1, z: 1, meat: true }, { id: 6, x: 0, z: 0, swims: true }, { id: 7, x: 0, z: 0, air: 12 }]).map((q) => [q.id, q.kind]), [['a4', 7], ['a5', 9]]); assert.deepEqual(beasts(), []);
});
// (a walker's way over the island, a step of 3 m at a time, on ground that can be walked)
const way = (n0, steps, seed) => { let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; const A = landing(n0); let x = A.x, z = A.z, a = A.heading; const out = [[x, z]]; for (let i = 0; i < steps; i++) { a += (R() - 0.5) * 0.4; for (let k = 0; k < 40; k++) { const u = x + Math.sin(a) * 3, v = z + Math.cos(a) * 3, c = L.cellAt(u, v); if (c >= 0 && L.walk[c]) { x = u; z = v; break; } a += 0.4; } out.push([x, z]); } return out; };
const S = RULES.map.seen, walked = (B, path) => { for (const [x, z] of path) { B.look(x, z, landAt(M.near, x, z)[0]); B.step(3); } for (let i = 0; i < 20; i++) B.step(1); return B; };
test('the map is dark until you have been there: all of it close by, less and less out to the round, and what is known stays known', () => {
  const B = makeBeen(M.wide, { round: S.round, high: 1 }); assert.ok(B.data.every((v) => v === 0), 'dark at first'); assert.equal(B.n * B.cell, L.world); assert.ok(Math.abs(B.cell - SQUARE) < 1); const x = P.x, z = P.z, at = (d, a) => seenAt(B, x + Math.sin(a) * d, z + Math.cos(a) * d); walked(B, [[x, z]]);
  for (let a = 0; a < 6.2; a += 0.4) { assert.ok(at(0, a) > 0.85, 'where you stand ' + at(0, a)); assert.ok(at(S.round * 0.6, a) > 0.2 && at(S.round * 0.6, a) < 0.8, 'soft ' + at(S.round * 0.6, a)); assert.ok(at(S.round + 3 * SQUARE, a) === 0, 'nothing past it'); for (let d = 0; d < 140; d += 1) assert.ok(Math.abs(at(d, a) - at(d + 1, a)) < 0.06, 'no edge of a square'); }
  const was = B.want.slice(); walked(B, way(0, 400, 7)); let more = 0; B.want.forEach((v, k) => { assert.ok(v >= was[k]); if (v > was[k]) more++; }); assert.ok(more > 100, 'it fills in as you walk'); assert.ok(standing(0) === 0 && standing(1) === 1, 'unknown land lies flat, so its shape is not told');
});
test('the light runs out from you: the nearest first, never at once', () => {
  const B = makeBeen(M.wide, { round: S.round, high: 1 }), k = (d) => Math.floor((P.z + L.world / 2) / B.cell) * B.n + Math.floor((P.x + d + L.world / 2) / B.cell); B.look(P.x, P.z, P.y); assert.ok(B.data.every((v) => v === 0)); assert.ok(B.coming > 20); let near = 0, far = 0, most = 0, was = B.data.slice(); for (let t = 0; t < 6; t += 1 / 60) { B.step(1 / 60); if (!near && B.data[k(0)] > 100) near = t; if (!far && B.data[k(44)] > B.want[k(44)] / 2) far = t; B.data.forEach((v, i) => { most = Math.max(most, v - was[i]); }); was = B.data.slice(); }
  assert.ok(near > 0.2 && far > near + 0.4, near + ' ' + far); assert.ok(most <= 255 / GROWS / 60 + 2, 'a leap of ' + most); assert.equal(B.coming, 0); assert.deepEqual(B.data, B.want); assert.ok(RUNS > 8, 'faster than you run'); assert.equal(B.step(1), false, 'nothing to draw again once all of it is up');
});
test('from high open ground you see further over what lies lower, and never through a hill', () => {
  // (a table of land 30 m up, a plain below it, a ridge across the plain at 120 m on one side)
  const n = 60, cell = 20, high = new Float32Array(n * n), trees = new Uint16Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) high[j * n + i] = i < 30 ? 30 : i === 36 && j < 30 ? 60 : 0; const see = (o, y = 30) => { const B = makeBeen({ n, cell, high, trees: o }, S); B.look(-10, 0, y); return (x, z) => B.seenOf(x, z); };
  const open = see(trees); assert.ok(open(110, 50) > 0, 'over the plain past the round'); assert.ok(open(170, 50) > 0 && open(170, -50) === 0, 'not behind the ridge'); assert.equal(open(-140, 0), 0, 'level ground: no further than the round'); const woods = see(new Uint16Array(n * n).fill(9)); assert.equal(woods(110, 50), 0, 'nor out of a wood');
});
test('it is in the save, small, the same when it is opened again; anything that is none of ours is a dark map', () => {
  const B = makeBeen(M.wide, S); assert.deepEqual(B.plain(), { n: B.n, runs: '' }); walked(B, way(0, 600, 3)); const text = JSON.stringify(B.plain()); assert.ok(text.length < 1200, 'half an hour of walking: ' + text.length); const C = makeBeen(M.wide, S, JSON.parse(text)); C.want.forEach((v, k) => assert.ok(Math.abs(v - B.want[k]) <= 43)); assert.deepEqual(C.data, C.want, 'there at once'); assert.equal(JSON.stringify(C.plain()), text);
  const whole = makeBeen(M.wide, S); let worst = 0; for (let n = 0; n < 9; n++) { walked(whole, way(n, 2600, 31 + n)); worst = Math.max(worst, JSON.stringify(whole.plain()).length); } let land = 0, known = 0; for (const [x, z] of spots(2, 501)) { land++; if (whole.seenOf(x, z) > 0.3) known++; } assert.ok(known / land > 0.3, 'much of the island walked: ' + known / land); assert.ok(worst < 4096, 'letters ' + worst);
  const all = new Uint8Array(40000).fill(255), back = new Uint8Array(40000); assert.ok(unpack(pack(all), back)); assert.deepEqual(back, all); for (const bad of [null, 7, {}, { n: B.n }, { n: 3, runs: 'AAAA' }, { n: B.n, runs: '!!' }, { n: B.n, runs: '__' }, { n: B.n, runs: '_'.repeat(90) }]) assert.ok(makeBeen(M.wide, S, bad).want.every((v) => v === 0), JSON.stringify(bad));
  const K = makeBeen(M.wide, S); K.known(P.x, P.z, 160); assert.equal(K.seenOf(P.x, P.z), 1); assert.deepEqual(K.data, K.want); assert.equal(K.coming, 0);
});
test('nothing on the map comes or goes at once inside its edge; past the edge it may', () => {
  const S = makeMarks(), at = (id) => S.list.find((q) => q.id === id && q.want > 0), on = (x) => Math.abs(x) < 40; S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }, { id: 'b', x: 2, z: 0, kind: 1 }], on); assert.equal(at('a').on, 1, 'there from the start'); S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }, { id: 'stump b', x: 2, z: 0, kind: 0 }, { id: 'c', x: 50, z: 0, kind: 1 }], on);
  assert.equal(at('stump b').on, 0); assert.equal(at('c').on, 1, 'outside the edge'); let most = 0, was = new Map(); for (let t = 0; t < FADE + 0.2; t += 1 / 60) { S.step(1 / 60); for (const q of S.list) { if (was.has(q)) most = Math.max(most, Math.abs(q.on - was.get(q))); was.set(q, q.on); } } assert.ok(most < 0.05); assert.deepEqual(S.list.map((q) => q.id).sort(), ['a', 'c', 'stump b']); for (const q of S.list) assert.equal(q.on, 1);
  S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }], on); S.step(1 / 60); assert.ok(!S.list.some((q) => q.id === 'c')); S.clear(); assert.equal(S.list.length, 0);
});
test('the map\'s own rules are in the one file; the page hands it the same land, and there is one map, the lab\'s', () => {
  assert.deepEqual(Object.keys(RULES.map), ['small', 'large', 'seen', 'animals', 'corner']); assert.ok(S.round >= 60 && S.round <= 90 && S.high >= 1 && S.high <= 4); assert.equal(RULES.map.animals, false, 'dinosaurs on it are something to be won'); assert.ok(RULES.map.small >= 13 && RULES.map.small <= 120); assert.ok(RULES.map.large === 'island' || RULES.map.large > RULES.map.small); for (const v of Object.values(RULES.map.corner)) assert.ok(['left', 'right'].includes(v));
  const s = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8'); assert.ok(/labs\/holo-ui\/map\.js\?v=\d/.test(s)); assert.ok(!/heightAt/.test(s.replace(/\/\/.*$/gm, '')), 'the land is read from its grid, never asked for a point at a time'); assert.ok(WET > 1000);
});
