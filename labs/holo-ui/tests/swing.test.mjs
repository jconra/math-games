// The axe's swing, its sums: node --test labs/holo-ui/tests/*.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TOOLS, CUT, DEPTH, PACE, plan, progress, secondsFor, standFor, poseAt, onAxe, handleAt, wrapFinger, besideOf, BESIDE, quicken, WAYS } from '../swing.js';
import { swingsFor, chopsFor } from '../logic.js';

const AXES = ['axe', 'ironaxe'], TRUNKS = [0.05, 0.076, 0.145], REACH = [1, 0.93], len = (v) => Math.hypot(...v), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const edgeOf = (T, a) => onAxe(T, a, [T.edge[0] * T.k, T.edge[1] * T.k]);
const each = (f) => { for (const id of AXES) for (const r of TRUNKS) for (const reach of REACH) for (const seed of [1, 2, 3]) f(TOOLS[id], r, reach, plan(4, seed), { tool: TOOLS[id], size: reach, reach, y: CUT }, id + ' r ' + r + ' reach ' + reach + ' seed ' + seed); };

test('at every blow the edge is at the bark, just into the wood, at the notch: thin and thick trunks, short and long arms', () => {
  each((T, r, reach, P, S, say) => { const M = standFor(r, reach); for (const s of P) { const e = edgeOf(T, poseAt(P, s.bite, S)), in_ = r - Math.hypot(e[0] - M[0], e[2] - M[1]); assert.ok(Math.abs(in_ - DEPTH) < 0.003, say + ': ' + in_); assert.ok(Math.abs(e[1] - CUT) < 0.021, say + ' height ' + e[1]); } });
});
test('no part of the axe is ever in the trunk but the edge, and that only at a blow', () => {
  each((T, r, reach, P, S, say) => {
    const M = standFor(r, reach), pts = []; for (let y = -0.5; y < 0.47; y += 0.05) { const m = handleAt(T, y); for (const x of [-0.02, 0.02]) pts.push([m[0] + x, m[1]]); } for (const x of [T.back, 0, 0.12, T.edge[0]]) for (const y of [-0.08, 0, 0.08]) pts.push([x * T.k, (T.edge[1] + y) * T.k]);
    for (let t = 0; t < secondsFor(P) + PACE.stuck; t += 1 / 240) { const a = poseAt(P, t, S), i = P.findIndex((s) => t > s.bite - 0.04 && t < s.bite + PACE.stuck + 0.2); let deep = -1; for (const p of pts) { const q = onAxe(T, a, p); deep = Math.max(deep, r - Math.hypot(q[0] - M[0], q[2] - M[1])); } assert.ok(deep < (i < 0 ? 0 : DEPTH + 0.006), say + ' at ' + t.toFixed(3) + ' s: ' + deep.toFixed(3) + ' m in'); }
  });
});
test('both hands are on the handle at every moment, and the upper one slides, never jumps', () => {
  each((T, r, reach, P, S, say) => {
    let was = null; for (let t = 0; t < secondsFor(P) + PACE.stuck; t += 1 / 240) {
      const a = poseAt(P, t, S), low = onAxe(T, a, handleAt(T, T.low)); assert.ok(len(low.map((v, i) => v - a.at[i])) < 1e-9, say); assert.ok(Math.abs(len(a.h) - 1) < 1e-6 && Math.abs(len(a.e) - 1) < 1e-6 && Math.abs(dot(a.h, a.e)) < 1e-6, say + ' the axe is bent');
      assert.ok(a.right > T.low + 0.1 && a.right <= T.high + 1e-9, say + ' right hand at ' + a.right); if (was) assert.ok(Math.abs(a.right - was.right) < 0.05 && len(a.at.map((v, i) => v - was.at[i])) < 0.04, say + ' a jump at ' + t.toFixed(3)); was = a;
    }
  });
});
test('the times are in order, and no two swings the same', () => {
  for (let seed = 1; seed < 30; seed++) { const P = plan(6, seed); let t = -1; for (const s of P) { for (const v of [s.from, s.top, s.down, s.bite]) { assert.ok(v > t); t = v; } } assert.equal(new Set(P.map((s) => (s.bite - s.from).toFixed(4) + s.high.toFixed(4))).size, 6); }
});
test('a third as many blows as the question counts chops, the last one ending the job, in about four and a half seconds for the usual tree', () => {
  for (const r of [2, 3]) { const n = chopsFor(r) / 3, P = plan(swingsFor(chopsFor(r)), r); assert.equal(P.length, n); assert.equal(progress(P, secondsFor(P)).n, n); assert.equal(progress(P, secondsFor(P) - 0.01).n, n - 1); for (const [i, s] of P.entries()) { assert.equal(progress(P, s.bite - 0.001).n, i); assert.equal(progress(P, s.bite).n, i + 1); } }
  for (let seed = 1; seed < 30; seed++) { const s = secondsFor(plan(swingsFor(chopsFor(2)), seed)); assert.ok(s > 4.1 && s < 5, 'the usual tree takes ' + s); }
  const job = readFileSync(new URL('../chop.js', import.meta.url), 'utf8'); assert.equal(job.split('swings = swingsFor(chops || chopsFor(t.radius))').length, 2); assert.ok(!/A\.people\.chop\([^)]*chops/.test(job), 'the job swings by the question\'s count');
});
test('they stand beside the trunk as the view sees it, their right side to the view, by the shortest way; round to another side if it is taken', () => {
  const off = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  for (let v = -3; v < 3.2; v += 0.4) for (let f = -3; f < 3.2; f += 0.3) { const b = besideOf(v, f), k = off(v, b); assert.ok(k > BESIDE[0] - 1e-9 && k < BESIDE[1] + 1e-9, 'seen from ' + k); if (off(v, f) > BESIDE[0] && off(v, f) < BESIDE[1]) assert.ok(Math.abs(off(b, f)) < 1e-9, 'moved for nothing'); }
  const taken = besideOf(0, 0, (b) => off(0, b) < 0.9); assert.ok(off(0, taken) < 0.9 && off(0, taken) > 0.5); assert.equal(besideOf(0, 0.3, () => false), 0.3);
});
test('a finger closed round a handle: every joint bends inward, and no bone goes through it', () => {
  for (const R of [0.021, 0.025, 0.03]) { const L = [0.045, 0.028, 0.024], c = [0.012, R + 0.012], r = R + 0.006, a = wrapFinger(L, c, r); let y = 0, d = 0, was = 0; a.forEach((v, i) => { assert.ok(v >= was, 'joint ' + i + ' bends back'); was = v; for (let k = 0; k <= 1; k += 0.1) { const q = Math.hypot(y + Math.cos(v) * L[i] * k - c[0], d + Math.sin(v) * L[i] * k - c[1]); assert.ok(q > R - 0.004, 'bone ' + i + ' is ' + q + ' from the middle'); } y += Math.cos(v) * L[i]; d += Math.sin(v) * L[i]; }); assert.ok(a[2] > 1.75, 'not closed: ' + a); }
});
test('the first blow drawn quicker lands within about a second of the tool going up, with an axe and with a pick; the others keep their own time', () => {
  for (const way of [WAYS.axe, WAYS.pick]) for (let seed = 1; seed < 30; seed++) { const a = plan(5, seed, way), b = quicken(plan(5, seed, way)); assert.ok(b[0].bite < 1.1, 'at ' + b[0].bite); assert.ok(b[0].from === 0 && b[0].top < b[0].down && b[0].down < b[0].bite); for (let i = 1; i < 5; i++) { assert.ok(Math.abs((b[i].bite - b[i].from) - (a[i].bite - a[i].from)) < 1e-9); assert.ok(Math.abs((b[i].from - b[i - 1].bite) - (a[i].from - a[i - 1].bite)) < 1e-9); } }
  assert.equal(quicken(plan(1, 3)).length, 1);
});
