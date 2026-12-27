// THE PLACES WHERE ORE IS DUG (ore.js): node --test labs/dino/tests/ore.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadLand } from '../../ecosystem-rt/island.js?v=34';
import { makeObstacles } from '../../ecosystem-rt/physics.js?v=36';
import { LANDING, inClearing } from '../clearing.js?v=2';
import { stoneAt, inStone } from '../rock.js?v=3';
import { SITES, HOLDS, SEAM, withSites, roundsOf, seamOf, carve, makeSites } from '../ore.js?v=1';
const L0 = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../ecosystem-rt/lands', import.meta.url))), L = withSites(L0), n = L.n, c = L.cell, half = L.world / 2, seams = L.sites.map((s) => seamOf(L, s));
const cell = (x, z) => Math.floor((z + half) / c) * n + Math.floor((x + half) / c), wet = (k) => (L.kind[k] === 0 ? L.sea - L.height[k] : L.water[k] === L.water[k] ? L.water[k] - L.height[k] : 0), ok = (k) => L.slope[k] <= 40 && wet(k) < 0.8;
function walks(x, z, most = 1100) { const D = new Float32Array(n * n).fill(1e9), b = [[cell(x, z)]]; D[b[0][0]] = 0; for (let d = 0; d < b.length; d++) for (const k of b[d] || []) { if (Math.floor(D[k] / c) !== d) continue; const i = k % n, j = (k / n) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const q = k + v * n + u; if ((!u && !v) || i + u < 0 || i + u >= n || j + v < 0 || j + v >= n || !ok(q)) continue; const e = D[k] + c * Math.hypot(u, v); if (e < D[q] && e < most) { D[q] = e; (b[Math.floor(e / c)] ||= []).push(q); } } } return D; }

test('from every place a new game lands: iron a short walk off, copper further, sulfur further still, and none of it across deep water', () => {
  for (const [i, p] of LANDING.entries()) { if (p.lacks) continue; const D = walks(p.x, p.z), far = (ore) => Math.min(...L.sites.filter((s) => s.ore === ore).map((s) => { const W = seams[s.k], [x, z] = W.spot(0, W.reach + 1); return D[cell(x, z)]; })), a = far('iron'), b = far('copper'), d = far('sulfur');
    assert.ok(a >= 120 && a <= 345, `place ${i}: iron ${a}`); assert.ok(b > a + 40 && b <= (i === 3 ? 900 : 700) /* (place 3 has no stone that will do nearer) */, `place ${i}: iron ${a}, copper ${b}`); assert.ok(d > b && d <= 1000, `place ${i}: copper ${b}, sulfur ${d}`); }
});
test('none stands where a lab comes down, nor its herd, nor its berries', () => { for (const s of L.sites) for (const p of LANDING) assert.ok(Math.hypot(p.x - s.x, p.z - s.z) > 105, s.id); });
test('its middle is one of the land\'s own boulders, and the land\'s own keep their numbers', () => { const B = L0.boulders; assert.equal(L.boulders.length > B.length, true); for (let i = 0; i < B.length; i++) if (L.boulders[i] !== B[i]) assert.fail('boulder ' + i); for (const s of SITES) assert.ok(s.n < B.length / 5); assert.equal(L0.sites, undefined); assert.equal(new Set(SITES.map((s) => s.n)).size, SITES.length); });
test('there is rock behind the whole of every seam, at the height a pick is swung, and level ground before it', () => {
  for (const s of L.sites) { const W = seams[s.k]; for (let a = -s.long / 2; a <= s.long / 2; a += 0.1) { const y = W.mid(a), o = W.rock(a, y), g = L.heightAt(...W.spot(a, W.reach + 0.7)); assert.ok(o > 0.3, `${s.id} at ${a.toFixed(1)}: ${o}`); assert.ok(y - g > 0.35 && y - g < 1.35, `${s.id} at ${a.toFixed(1)}: ${(y - g).toFixed(2)} m up`); } }
});
test('nothing grows before it, nor in its stones', () => { for (const s of L.sites) { const W = seams[s.k]; for (let a = -2.6; a <= 2.6; a += 0.4) assert.ok(inStone(L, ...W.spot(a, s.face + 0.9)), s.id); assert.ok(inStone(L, ...W.spot(1.6, 0.1)) || inStone(L, ...W.spot(1.9, -0.3)), s.id); } });
test('dug, the seam is eaten back from its left end, a little each time, never through the rock', () => {
  const W = seams[0]; let was = 0; for (let k = 0; k <= 10; k++) { let v = 0; for (let a = -3; a < 3; a += 0.1) for (let u = -0.4; u < 0.4; u += 0.1) { const d = carve(a, u, k ? W.end(k / 10) : -9, W.long, 0); assert.ok(d >= 0 && d <= SEAM.deep); v += d; } assert.ok(k ? v > was : v === 0, `${k}: ${v}`); was = v; }
  for (const Q of seams) for (let a = -3; a <= 3; a += 0.25) assert.ok(Q.out(a, Q.mid(a), 1) > 0, 'rock behind it');
});
test('what is dug is counted, never more than there is, kept, and never comes back', () => {
  const S = makeSites(L); assert.equal(S.left('o0'), HOLDS); assert.equal(S.dig('o0', 4), 4); assert.equal(S.dig('o0', 8), 8); assert.equal(S.left('o0'), HOLDS - 12); assert.equal(S.dig('o99', 4), 0); assert.equal(S.dig('t3', 4), 0); assert.equal(S.dig('o1', -2), 0); assert.equal(S.dig('o1', 1e6), HOLDS); assert.equal(S.dig('o1', 4), 0); assert.equal(S.share('o1'), 1);
  const T = makeSites(L, JSON.parse(JSON.stringify(S.saved()))); assert.equal(T.left('o0'), HOLDS - 12); assert.equal(T.left('o1'), 0); assert.equal(T.left('o2'), HOLDS); for (const bad of [null, undefined, 5, {}, ['a', 'b'], [0, -4], [77, 4], [1.5, 3]]) assert.equal(makeSites(L, bad).left('o0'), HOLDS);
});
test('the animals\' run goes round its stones, and knows no others', () => { const a = makeObstacles(L0), b = makeObstacles(L0, null, roundsOf(L)); assert.equal(b.n, a.n + roundsOf(L).length); assert.ok(roundsOf(L).length >= SITES.length * 5); const C = { ...LANDING[0], r: 12.5 }; assert.equal(makeObstacles(L0, C, roundsOf(L)).n, makeObstacles(L0, C).n + roundsOf(L).length); });
test('the land as cleared for a lab has the same places', () => { const p = LANDING[0], M = withSites(inClearing(L0, { x: p.x, z: p.z, y: p.y, r: 12.5 })); assert.deepEqual(M.sites, L.sites); assert.ok(M.clearing); });
