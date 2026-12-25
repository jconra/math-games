// The notch an axe leaves (src/bite.js): how deep with each blow, when it heals, and that it is a bite into the trunk, nowhere past its bark (labs/dino/notch.js cuts it).
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeBite, notchAt, barkAt, middleOf } from '../src/bite.js';
import { cutPlant, CUT } from '../../labs/dino/cut.js?v=1'; import { makeNotch } from '../../labs/dino/notch.js?v=1';
import { plantOf, furthest, WOODY } from '../../labs/dino/tests/bark.mjs';
const S = { x: 10, y: 2, z: -4, turn: 0.7, size: 1.2 }, shape = (P) => ({ attributes: { position: P.at.position, aWind: P.at.aWind }, index: { array: P.index } });
// a tree as the island hands it over (felled.js cutOf), its notch cut the same way, with no picture of it
function treeOf(k, q) { const P = plantOf(k, q), up = WOODY[k][1], c = cutPlant(P, up), cuts = []; let closed = 0; const C = { up, face: c.face, above: shape(c.above), stump: { g: shape(c.below) }, open(s, b) { const n = Math.cos(s.turn), m = Math.sin(s.turn), x = Math.sin(b), z = Math.cos(b), N = makeNotch(c.above, { face: c.face, up, way: [x * n - z * m, x * m + z * n], top: 0.36 / s.size }); return { front: N.front * s.size, cut(depth, tall) { cuts.push([depth, tall]); C.N = N; C.used = N.set(depth / s.size, tall / s.size); }, close() { closed++; } }; } }; return { P, C, cuts, get closed() { return closed; } }; }

test('the notch the game cuts is into the trunk at every blow: no part of it past the bark, on the fig\'s ribs, a round trunk and a palm', () => {
  for (const k in WOODY) for (const q of ['potato', 'normal']) for (const b of [0.4, 2.2, 4.9]) {
    const T = treeOf(k, q), N = makeBite(null, { C: T.C, s: S, b }); for (const d of [1 / 3, 2 / 3, 1]) { N.to(d); for (let i = 0; i < 30; i++) N.update(1 / 60); const X = T.C.N.at.position.array, W = T.C.N.at.aWind.array, I = T.C.N.index, F = []; for (let f = 0; f < T.C.used; f += 3) if (W[I[f] * 4 + 3] === CUT && Math.max(X[I[f] * 3 + 1], X[I[f + 1] * 3 + 1], X[I[f + 2] * 3 + 1]) > T.C.up + 1e-6) F.push([I[f], I[f + 1], I[f + 2]]);
      const far = furthest(T.P, X, F) * S.size; assert.ok(F.length > 2 && far < 0.01, k + ' ' + q + ' at ' + d.toFixed(2) + ': ' + (far * 100).toFixed(2) + ' cm past the bark'); }
    // (as deep as the bark there is far from the middle, and a little more; the bark as barkAt has it)
    const r = barkAt(T.C, S, b, middleOf(T.C, S)[1]), [depth, tall] = T.cuts.at(-1); assert.ok(depth > r * 0.95 && depth < r * 2.2, k + ': ' + depth.toFixed(2) + ' deep, the bark at ' + r.toFixed(2)); assert.ok(tall < 0.33 && tall > 0.12);
  }
});
test('the axe meets the trunk\'s own bark, all round it and at the very height of the cut: not a vine that hangs by it, nor a corner of bark that lies another way', () => {
  for (const k in WOODY) { const T = treeOf(k, 'potato'), O = T.C.face.ring, m = T.C.face; for (let b = 0; b < 6.28; b += 0.11) {
    const a = b - S.turn, x = Math.sin(a), z = Math.cos(a); let own = 0; O.forEach((p, i) => { const q = O[(i + 1) % O.length], u = [p[0] - m.x, p[1] - m.z], v = [q[0] - m.x, q[1] - m.z], c = u[0] * z - u[1] * x, d = v[0] * z - v[1] * x; if ((c <= 0) !== (d <= 0)) own = Math.max(own, (u[0] + (v[0] - u[0]) * c / (c - d)) * x + (u[1] + (v[1] - u[1]) * c / (c - d)) * z); });
    const r = barkAt(T.C, S, b, S.y + T.C.up * S.size) / S.size; assert.ok(Math.abs(r - own) < 0.005, k + ' on ' + b.toFixed(1) + ': ' + r.toFixed(3) + ', the trunk ' + own.toFixed(3)); } }
});
test('deeper with each blow, the last one\'s all at once; put away unpaid it heals and is closed; gone over with its tree it is left alone', () => {
  let was = 0; for (let k = 0.05; k <= 1; k += 0.05) { const { depth, tall } = notchAt(k, 0.4, 0.38); assert.ok(depth > was && tall < depth); was = depth; } assert.equal(notchAt(0, 0.4, 0.38).depth, 0);
  const T = treeOf('palm', 'potato'), N = makeBite(null, { C: T.C, s: S, b: 1 }); assert.deepEqual(N.at, middleOf(T.C, S)); N.update(1 / 60); assert.equal(T.cuts.length, 0); N.to(0.5); for (let i = 0; i < 30; i++) N.update(1 / 60); assert.equal(N.now, 0.5); const n = T.cuts.length; N.update(1 / 60); assert.equal(T.cuts.length, n, 'nothing cut anew while nothing changes');
  N.to(0); for (let i = 0; i < 60 && !N.done; i++) N.update(1 / 60); assert.ok(N.done); assert.equal(T.cuts.at(-1)[0], 0); N.dispose(); assert.equal(T.closed, 1);
  const U = treeOf('palm', 'potato'), M = makeBite(null, { C: U.C, s: S, b: 1 }); M.to(2 / 3); M.update(1 / 60); M.to(1); assert.equal(U.cuts.at(-1)[0], notchAt(1, barkFront(U), U.C.face.r * S.size).depth, 'the last blow is there before the tree moves'); M.fall(new Float32Array(16)); const m = U.cuts.length; M.gone(0.5); M.to(0); M.update(1); assert.equal(U.cuts.length, m); assert.ok(!M.done); M.gone(0); assert.ok(M.done); M.dispose(); assert.equal(U.closed, 0);
  // (a tree that is down already has nothing to open)
  const V = treeOf('palm', 'potato'); V.C.open = () => null; const O = makeBite(null, { C: V.C, s: S, b: 1 }); O.to(1); O.update(1); assert.ok(O.done); O.dispose();
});
const barkFront = (T) => T.C.open(S, 1).front;
