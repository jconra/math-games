// The map in the game: the land it is made of, what is marked on it, and where things lie (src/mapland.js, labs/holo-ui/maplogic.js, src/rules.js map).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs'; import { fileURLToPath } from 'node:url';
import { landSteps, marked, makeMarks, FADE } from '../src/mapland.js';
import { RULES } from '../src/rules.js';
import { landing } from '../src/place.js';
import { landAt, landsAt, northOf, SHORE, WET } from '../../labs/holo-ui/maplogic.js';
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
  assert.deepEqual(marked(N).map((q) => [q.id, q.kind]), [['t1', 8], ['t2', 0], ['t9', 0], ['stump t7', 0]]); assert.equal(marked(N, true).at(-1).kind, 7); assert.equal(marked({}).length, 0);
});
test('nothing on the map comes or goes at once inside its edge; past the edge it may', () => {
  const S = makeMarks(), at = (id) => S.list.find((q) => q.id === id && q.want > 0), on = (x) => Math.abs(x) < 40; S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }, { id: 'b', x: 2, z: 0, kind: 1 }], on); assert.equal(at('a').on, 1, 'there from the start'); S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }, { id: 'stump b', x: 2, z: 0, kind: 0 }, { id: 'c', x: 50, z: 0, kind: 1 }], on);
  assert.equal(at('stump b').on, 0); assert.equal(at('c').on, 1, 'outside the edge'); let most = 0, was = new Map(); for (let t = 0; t < FADE + 0.2; t += 1 / 60) { S.step(1 / 60); for (const q of S.list) { if (was.has(q)) most = Math.max(most, Math.abs(q.on - was.get(q))); was.set(q, q.on); } } assert.ok(most < 0.05); assert.deepEqual(S.list.map((q) => q.id).sort(), ['a', 'c', 'stump b']); for (const q of S.list) assert.equal(q.on, 1);
  S.seen([{ id: 'a', x: 1, z: 0, kind: 1 }], on); S.step(1 / 60); assert.ok(!S.list.some((q) => q.id === 'c')); S.clear(); assert.equal(S.list.length, 0);
});
test('the map\'s own rules are in the one file; the page hands it the same land, and there is one map, the lab\'s', () => {
  assert.deepEqual(Object.keys(RULES.map), ['small', 'large', 'animals', 'corner']); assert.ok(RULES.map.small >= 13 && RULES.map.small <= 120); assert.ok(RULES.map.large === 'island' || RULES.map.large > RULES.map.small); for (const v of Object.values(RULES.map.corner)) assert.ok(['left', 'right'].includes(v));
  const s = readFileSync(new URL('../src/map.js', import.meta.url), 'utf8'); assert.ok(/labs\/holo-ui\/map\.js\?v=\d/.test(s)); assert.ok(!/heightAt/.test(s.replace(/\/\/.*$/gm, '')), 'the land is read from its grid, never asked for a point at a time'); assert.ok(WET > 1000);
});
