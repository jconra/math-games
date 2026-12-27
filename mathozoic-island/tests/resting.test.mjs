// How the hands of those at the table rest (src/resting.js): each in a way of their own, within reach of their arms, over the seat and under no table; the fingers bend into the palm and never add up.
import test from 'node:test'; import assert from 'node:assert/strict';
import { RESTS, restHold, makeFingers } from '../src/resting.js'; import { CAST, EVERYONE } from '../src/cast.js';
const sitting = EVERYONE.filter((id) => !CAST[id].stand), angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b)))) * 180 / Math.PI;
// (measured on the bodies as they sit there, in their own three ways: the shoulders' joints, and the arm from there to the wrist)
const BODY = { man: { sh: [-0.12, 0.175, 0.6], arm: 0.5425 }, woman: { sh: [-0.155, 0.165, 0.437], arm: 0.4813 } };
test('everybody who sits has their own way: no two alike, and no hand like the other', () => {
  assert.deepEqual(Object.keys(RESTS).sort(), [...sitting].sort()); const all = sitting.flatMap((id) => RESTS[id].hands.map((h, i) => ({ id, i, h })));
  // (mirrored, a left hand is compared with a right one as well)
  const own = ({ i, h }) => { const m = i ? -1 : 1; return { at: [h.at[0], h.at[1] * m, h.at[2]], to: [h.to[0], h.to[1] * m, h.to[2]], palm: [h.palm[0], h.palm[1] * m, h.palm[2]], bend: h.bend }; };
  for (const [n, p] of all.entries()) for (const q of all.slice(n + 1)) { const a = own(p), b = own(q); const far = Math.hypot(...a.at.map((v, k) => v - b.at[k])) / 0.02 + angle(a.to, b.to) / 10 + angle(a.palm, b.palm) / 15 + a.bend.reduce((s, v, k) => s + Math.abs(v - b.bend[k]), 0) / 12; assert.ok(far > 2, `${p.id} ${'LR'[p.i]} is like ${q.id} ${'LR'[q.i]}: ${far.toFixed(2)}`); }
});
test('the fingers are a little bent, the little one most; no arm is held out straight; nothing reaches the table', () => {
  for (const id of sitting) for (const [i, h] of RESTS[id].hands.entries()) {
    assert.equal(h.bend.length, 4); for (const [k, v] of h.bend.entries()) { assert.ok(v >= 5 && v <= 60, `${id}: ${h.bend}`); if (k) assert.ok(v > h.bend[k - 1], `${id}: ${h.bend}`); } for (const v of h.thumb) assert.ok(v >= 0 && v <= 25);
    assert.ok(h.palm[2] < 0, id + ': the palm looks down'); const B = BODY[CAST[id].body], w = RESTS[id].bow, sh = [B.sh[0] + Math.sin(w) * (B.sh[2] - 0.1), B.sh[1] * (i ? -1 : 1), B.sh[2] - (1 - Math.cos(w)) * 0.3], d = Math.hypot(...h.at.map((v, k) => v - sh[k]));
    assert.ok(d < B.arm * 0.96, `${id} ${'LR'[i]}: ${d.toFixed(3)} of ${B.arm}`); assert.ok(h.at[2] > 0.12 && h.at[2] < 0.3, id + ': on the legs'); assert.ok(h.at[0] + 0.19 * h.to[0] / Math.hypot(...h.to) < 0.56, id + ': short of the table');
  }
});
test('the places go round with the chair and over the seat', () => { const o = {}, a = restHold(RESTS.sam, { x: 0, y: 0.5, z: 0 }, [0, 1], o), h = RESTS.sam.hands[0]; assert.equal(a, o); assert.ok(Math.hypot(a.hands[0][0] - h.at[1], a.hands[0][1] - 0.5 - h.at[2], a.hands[0][2] - h.at[0]) < 1e-9); restHold(RESTS.sam, { x: 3, y: 0.5, z: 1 }, [1, 0], o); assert.ok(Math.hypot(o.hands[0][0] - 3 - h.at[0], o.hands[0][2] - 1 + h.at[1]) < 1e-9); assert.ok(Math.abs(o.fingers[0][0] - h.to[0]) < 1e-9); });
// (a hand of sticks: palm down, its fingers along z, the thumb beside them and a little under)
class Q { constructor(x = 0, y = 0, z = 0, w = 1) { this.set(x, y, z, w); } set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } clone() { return new Q(this.x, this.y, this.z, this.w); } copy(q) { return this.set(q.x, q.y, q.z, q.w); } equals(q) { return this.x === q.x && this.y === q.y && this.z === q.z && this.w === q.w; } multiply(b) { const a = this.clone(); return this.set(a.x * b.w + a.w * b.x + a.y * b.z - a.z * b.y, a.y * b.w + a.w * b.y + a.z * b.x - a.x * b.z, a.z * b.w + a.w * b.z + a.x * b.y - a.y * b.x, a.w * b.w - a.x * b.x - a.y * b.y - a.z * b.z); } }
function sticks() { const B = {}, put = (n, x, y, z) => { B[n] = { quaternion: new Q(), matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1] } }; }; for (const [s, m] of [['L', 1], ['R', -1]]) { ['Index', 'Middle', 'Ring', 'Pinky'].forEach((f, j) => [1, 2, 3, 4].forEach((k) => put(f + k + s, m * (0.2 - 0.03 + j * 0.02), 0, k * 0.03))); [1, 2, 3].forEach((k) => put('Thumb' + k + s, m * (0.14 + k * 0.004), -0.012, k * 0.025)); } return B; }
test('the fingers bend down into the palm, both hands alike, and a bend is never laid on the bend before it', () => {
  const B = sticks(), F = makeFingers(B); assert.equal(F.joints.length, 30); const H = RESTS.s3.hands, turn = (n) => { const q = B[n].quaternion; return [q.x, q.y, q.z].map((v) => 2 * Math.asin(v) * 180 / Math.PI); };
  F.bend(H, [1, 1], 0); for (const n of ['Index2L', 'Pinky2L', 'Index3R', 'Pinky3R']) { const t = turn(n); assert.ok(t[0] > 15 && Math.abs(t[1]) < 1 && Math.abs(t[2]) < 1, n + ' ' + t); } const once = turn('Ring3L')[0]; for (let i = 0; i < 200; i++) F.bend(H, [1, 1], 0); assert.ok(Math.abs(turn('Ring3L')[0] - once) < 1e-9);
  // (the clip moves on under it)
  B.Ring3L.quaternion.set(Math.sin(0.1), 0, 0, Math.cos(0.1)); F.bend(H, [1, 1], 0); assert.ok(Math.abs(turn('Ring3L')[0] - once - 0.2 * 180 / Math.PI) < 1e-6); F.bend(H, [0, 0], 0); assert.ok(Math.abs(turn('Ring3L')[0] - 0.2 * 180 / Math.PI) < 1e-6); assert.ok(Math.abs(turn('Index2R')[0]) < 1e-9);
});
