// The rope things' sums (ropesum.js, bridgesum.js): how a rope hangs, how an animal goes along on one and about its post
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeStrand, makeLed, makeTether } from '../src/ropesum.js';
import { inside } from '../../labs/dino/walk.js?v=6';

const lens = (S) => { let l = 0, worst = 0; const seg = S.long / S.hand; for (let i = 0; i < S.hand; i++) { const d = Math.hypot(...[0, 1, 2].map((k) => S.p[i * 3 + 3 + k] - S.p[i * 3 + k])); l += d; worst = Math.max(worst, Math.abs(d - seg) / seg); } return [l, worst]; };
test('a rope hangs in a curve between its two ends, as long as it is, and comes straight when it is pulled', () => {
  const S = makeStrand({ n: 24, long: 3 }), a = [0, 1.4, 0], b = [2, 1, 0]; for (let i = 0; i < 240; i++) S.step(1 / 60, a, b, { ground: () => 0 });
  const [l, worst] = lens(S); assert.ok(Math.abs(l - 3) < 0.08, 'length ' + l); assert.ok(worst < 0.12, 'a piece ' + worst); let low = 9; for (let i = 0; i < 24; i++) low = Math.min(low, S.p[i * 3 + 1]); assert.ok(low < 0.45 && low > 0, 'hangs to ' + low); assert.equal(S.pull, 0);
  let was = 0; for (let i = 0; i < 180; i++) { const c = [Math.min(3.1, 2 + i * 0.01), 1, 0]; S.step(1 / 60, a, c, { ground: () => 0 }); was = S.pull; } assert.ok(was > 0.95); for (let i = 1; i < 23; i++) { const t = i / 23, y = 1.4 - 0.4 * t; assert.ok(Math.abs(S.p[i * 3 + 1] - y) < 0.12, `piece ${i} is ${(S.p[i * 3 + 1] - y).toFixed(2)} off the straight`); }
});
test('it lies on the ground, never in it, goes round what it lies against, and nothing in it flies about when its ends jump', () => {
  const S = makeStrand({ n: 24, long: 4 }), you = { a: [1, 0, 0], b: [1, 1.6, 0], ra: 0.24, rb: 0.24 }; let most = 0; const was = new Float64Array(72);
  for (let i = 0; i < 600; i++) { const t = i / 60, a = [0, 1.2 + 0.05 * Math.sin(t * 9), 0], b = i > 400 ? [30, 1, 4] : [2, 1, 0.4 * Math.sin(t * 2)]; was.set(S.p); S.step(1 / 60, a, i > 400 ? [30 + 0, 1, 4] : b, { ground: (x) => 0.1 * Math.sin(x), clear: [you] }); if (i > 30 && i < 400) for (let k = 0; k < 72; k++) most = Math.max(most, Math.abs(S.p[k] - was[k])); for (let k = 1; k < 23; k++) { const x = S.p[k * 3], y = S.p[k * 3 + 1], z = S.p[k * 3 + 2]; assert.ok(Number.isFinite(x) && y >= 0.1 * Math.sin(x) + 0.01, 'in the ground'); if (i < 400 && i > 30 && y > 0.05 && y < 1.6) assert.ok(Math.hypot(x - 1, z) > 0.2, 'through you'); } }
  assert.ok(most < 0.2, 'a piece moved ' + most.toFixed(2) + ' m in one frame');
});
const jungle = (seed, n = 160) => { let s = seed; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, L = []; while (L.length < n) { const x = r() * 60 - 5, z = r() * 60 - 30, w = 0.12 + 0.3 * r(); if (Math.hypot(x, z) > 5 && L.every((q) => Math.hypot(q.x - x, q.z - z) > q.r + w + 0.9)) L.push({ x, z, r: w }); } return L; };
test('led through a thick jungle at a run, a big one and a small one are never left behind, and stand still when you do', () => {
  for (const A of [{ long: 7, half: 1.6, r: 0.85, walk: 1.2, top: 4, turn: 0.7 }, { long: 2.4, half: 0.4, r: 0.25, walk: 1, top: 9, turn: 3 }]) for (const speed of [1.6, 4.4]) for (const seed of [3, 11, 29]) {
    const T = jungle(seed), W = makeLed({ x: -A.long / 2 - 1.5, z: 0, h: Math.PI / 2, ...A }), you = { x: 0, z: 0, speed }; let worst = 0, step = 0, h = Math.PI / 2, deep = 0, frames = 0;
    for (let i = 0; i < 60 * 24; i++) { const go = i < 60 * 20; you.speed = go ? speed : 0; if (go) { if (i % 90 === 0) h += Math.sin(i * 0.013 + seed) * 0.7; you.x += Math.sin(h) * speed / 60; you.z += Math.cos(h) * speed / 60; for (const s of T) { const [m, ux, uz] = inside(s, you.x, you.z, 0.3); if (m > 0) { you.x += ux * m; you.z += uz * m; } } }
      const x = W.at.x, z = W.at.z; W.step(1 / 60, { you, shapes: T.filter((q) => Math.hypot(q.x - x, q.z - z) < 9) }); worst = Math.max(worst, W.at.gap); step = Math.max(step, Math.hypot(W.at.x - x, W.at.z - z) * 60); frames++; if (T.some((q) => Math.hypot(q.x - W.at.x, q.z - W.at.z) < q.r)) deep++; }
    assert.ok(worst < 3.2, `long ${A.long}, ${speed} m/s, ${seed}: ${worst.toFixed(1)} m behind`); assert.ok(step < speed * 1.35 + 4.5, 'a jump: ' + step.toFixed(1) + ' m/s'); assert.ok(W.at.v < 0.05, 'it stands: ' + W.at.v); assert.ok(deep < frames * 0.03, `with its middle in a trunk ${deep} of ${frames}`);
  }
});
test('tied, it goes about its post, eats, stays on its rope, and pulls away from a hunter', () => {
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647, knot = { x: 0, z: 0, r: 0.3 }, A = { long: 7, half: 1.6, r: 0.85, walk: 1.2 }, K = makeTether({ x: 3, z: 1, h: 1, ...A, knot, reach: 5.6, rand }), T = [{ x: 0, z: 0, r: 0.3 }, { x: 4, z: 4, r: 0.4 }]; let ate = 0, far = 0, places = new Set(), step = 0;
  for (let i = 0; i < 60 * 240; i++) { const x = K.at.x, z = K.at.z; K.step(1 / 60, { shapes: T }); if (K.at.eats) ate++; const nx = K.at.x + Math.sin(K.at.h) * 1.75, nz = K.at.z + Math.cos(K.at.h) * 1.75; far = Math.max(far, Math.hypot(nx, nz) - 0.3); places.add(Math.round(K.at.x) + ',' + Math.round(K.at.z)); step = Math.max(step, Math.hypot(K.at.x - x, K.at.z - z) * 60); }
  assert.ok(ate > 60 * 100, 'it ate for ' + ate / 60 + ' s'); assert.ok(far < 5.6, 'its neck is ' + far.toFixed(2) + ' m off'); assert.ok(places.size > 5, places.size + ' places'); assert.ok(step < 3, step);
  for (let i = 0; i < 60 * 8; i++) K.step(1 / 60, { shapes: T, foe: { x: -12, z: 0 } }); assert.ok(K.at.x > 2.5 && K.at.pulls && Math.hypot(K.at.x + Math.sin(K.at.h) * 1.75, K.at.z + Math.cos(K.at.h) * 1.75) - 0.3 < 5.6);
});

// ── the bridge ──
import { spanOf, lineAt, dipAt, place, own, askBridge, costOf, STEPS } from '../src/bridgesum.js';
const river = { ground: (x) => (Math.abs(x) < 6 ? -1.6 : 0.25), over: (x) => (Math.abs(x) < 6 ? 0 : -1e9) };
test('a rope bridge goes from bank to bank, a whole number of times 2 m, clear of the water in its middle; and says why where it cannot', () => {
  const S = spanOf(river, [-6.6, 0], [6.4, 0]); assert.equal(S.say, ''); assert.ok(S.ok); assert.equal(S.long, 14); assert.deepEqual(S.of, { wood: 4, board: 21, rope: 7 }); assert.ok(lineAt(S, 7) >= 0.3 - 1e-9, 'its middle ' + lineAt(S, 7)); assert.ok(S.e <= 0.95); assert.ok(Math.abs(lineAt(S, -STEPS) - 0.25) < 1e-9 && Math.abs(lineAt(S, S.long + STEPS) - 0.25) < 1e-9, 'its steps end on the ground');
  let was = lineAt(S, -STEPS); for (let s = -STEPS; s <= S.long + STEPS; s += 0.05) { const y = lineAt(S, s); assert.ok(Math.abs(y - was) < 0.05, 'a jump at ' + s); was = y; }
  for (const [a, b, say] of [[[-6.6, 0], [-5, 0], /short/], [[-6.6, 0], [40, 0], /24 m/], [[-2, 0], [8, 0], /This end/], [[-6.6, 0], [1, 0], /far end/], [[10, 0], [22, 0], /walk across/]]) { const q = spanOf(river, a, b); assert.ok(!q.ok); assert.match(q.say, say); }
  assert.match(spanOf({ ...river, blocked: (x) => x < -6 }, [-6.6, 0], [6.4, 0]).say, /in the way/); assert.match(spanOf({ ...river, ground: (x) => river.ground(x) + (x > 6 ? 5 : 0) }, [-6.6, 0], [6.4, 0]).say, /higher/);
  for (const [x, z] of [[0, 0.3], [4, -1]]) { const [s, t] = own(S, x, z), p = place(S, s, t); assert.ok(Math.hypot(p[0] - x, p[1] - z) < 1e-9); }
  assert.ok(Math.abs(dipAt(S, 7, 7, 0.16) - 0.16) < 1e-9 && dipAt(S, 0, 7, 0.16) === 0 && dipAt(S, 3, 7, 0.16) < 0.1);
});
test('every question about the bridge has its answer once among four, and what it is told is what is taken', () => {
  let s = 5; const rand = () => (s = (s * 16807) % 2147483647) / 2147483647, kinds = new Set(); for (const grade of [0, 10, 20, 30, 40, 50]) for (let long = 6; long <= 24; long += 2) for (let t = 0; t < 12; t++) { const of = costOf(long), q = askBridge({ long, n: long / 2, of, have: () => (t * 5) % 33 }, { grade, rand }); kinds.add(q.id); assert.equal(q.answers.length, 4); assert.equal(q.answers.filter((a) => a === q.right).length, 1); assert.equal(new Set(q.answers).size, 4); if (['boards', 'length', 'threes'].includes(q.id)) assert.equal(q.right, of.board); if (q.id === 'ropes') assert.equal(q.right, of.rope); if (q.id === 'posts') assert.equal(q.right, of.wood); } assert.equal(kinds.size, 7);
});
