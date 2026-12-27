// UP INTO THE SADDLE AND DOWN (src/getup.js): nothing jumps, nobody goes through the animal or its tail, no limb is longer than it is
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import { planUp, poseUp, ladderOf, GETUP } from '../src/getup.js?v=1';
const body = { a: 0.41, b: 0.45, hs: 0.93, u: 0.29, f: 0.26, w: 0.09 }, seat = (k) => ({ hips: [0, 0.115 * k + 0.035, 0.03 * k], feet: [[0.4 * k + 0.05, 0.115 * k + 0.09 - 0.53, 0.03 * k + 0.2], [-0.4 * k - 0.05, 0.115 * k + 0.09 - 0.53, 0.03 * k + 0.2]], hands: [[0.1 * k, 0.34 * k + 0.05, 0.4 * k - 0.09], [-0.1 * k, 0.34 * k + 0.05, 0.4 * k - 0.09]], fall: 0.55 });
const deckSeat = (k) => ({ hips: [0, 0.215 * k + 0.1, 0.13 * k], feet: [[0.13, 0.145 * k + 0.09, 0.13 * k + 0.4], [-0.13, 0.145 * k + 0.09, 0.13 * k + 0.4]], hands: [[0.17, 0.215 * k + 0.22, 0.13 * k + 0.32], [-0.17, 0.215 * k + 0.22, 0.13 * k + 0.32]] });
const round = (r) => (d) => Math.max(0.3, Math.sqrt(Math.max(0, r * r - (r - Math.min(r, d)) ** 2))) + 0.07;
export const CASES = [['runner', seat(0.95), -1.45, round(0.4)], ['small', seat(0.95), -1.2, round(0.35)], ['tallrunner', seat(0.95), -2.2, round(0.45)], ['clubtail', seat(1.35), -1.75, round(1.1)], ['horned', seat(1.35), -2.3, round(1.0)], ['tall', seat(1.35), -3.1, round(1.1)], ['longneck', deckSeat(3), -3.9, round(1.3), { wide: 0.8, y: 0.435 }]];
const far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
for (const [name, P, ground, wide, deck = null] of CASES) for (const side of [1, -1]) test(`${name}, from its ${side > 0 ? 'left' : 'right'}: nothing jumps, nothing goes through it, and it ends as you sit`, () => {
  const L = planUp({ P, ground, wide, side, body, deck }), A = poseUp(L, 0), Z = poseUp(L, L.secs); assert.ok(L.secs > 1 && L.secs < 5.2, 'seconds ' + L.secs); assert.ok(Math.abs(A.hips[1] - (ground + body.hs)) < 0.02 && Math.abs(A.hips[0] - L.spot[0]) < 0.02, 'it begins as you stand'); assert.equal(A.wear, 0); assert.ok(Math.abs(wrap(A.turn + side * Math.PI / 2)) < 1e-6, 'turned to it');
  for (const [a, b] of [[Z.hips, P.hips], [Z.feet[0], P.feet[0]], [Z.feet[1], P.feet[1]], [Z.hands[0], P.hands[0]], [Z.hands[1], P.hands[1]]]) assert.ok(far(a, b) < 0.03, 'it ends as you sit ' + a + ' ' + b); assert.ok(Math.abs(Z.turn) < 1e-6 && Z.on === 1);
  // (hanging on by its hands: at the end of every step both have hold of something)
  for (let j = 1; j <= L.n; j++) { const o = poseUp(L, GETUP.first + (j - 1) * L.step - 1e-3), got = o.hands.filter((q) => [0, 1].some((e) => Array.from({ length: 60 }, (_, k) => L.holds(-4 + k * 0.1, !!e)).some((p) => Math.abs(p[0] - q[0]) < 0.2 && Math.abs(p[2] - q[2]) < 0.15))); assert.ok(got.length === 2, `${name} step ${j}: ${JSON.stringify(o.hands)}`); }
  if (name === 'tallrunner') assert.equal(L.rungs.length - 2, 2, 'two loops for its foot'); if (name === 'small') assert.equal(L.n, 1, 'one step up');
  let was = null; const dt = 1 / 120, most = { hips: 0, foot: 0, hand: 0 }; for (let t = 0; t <= L.secs + 1e-9; t += dt) {
    const o = structuredClone(poseUp(L, t)), as = `${name} at ${t.toFixed(2)} of ${L.secs.toFixed(2)}`; if (was) { most.hips = Math.max(most.hips, far(o.hips, was.hips) / dt); for (const i of [0, 1]) { most.foot = Math.max(most.foot, far(o.feet[i], was.feet[i]) / dt); most.hand = Math.max(most.hand, far(o.hands[i], was.hands[i]) / dt); } } was = o;
    if (o.hips[1] < -0.25) assert.ok(Math.abs(o.hips[0]) > wide(-o.hips[1]) - 0.02, as + ': hips in its side ' + o.hips); assert.ok(o.hips[0] * side > -0.02, as + ': on the wrong side');
    for (const i of [0, 1]) { const f = o.feet[i]; assert.ok(f[1] > ground, as + ': a foot in the ground'); if (f[1] < -0.3) assert.ok(Math.abs(f[0]) > wide(-f[1]) - 0.09, as + ': a foot in its side ' + f); if (Math.abs(f[0]) < 0.3 && !deck) assert.ok(f[1] > 0.3, as + ': a leg through the saddle ' + f); assert.ok(f[2] > L.zs - 0.95, as + ': over its tail'); }
  }
  assert.ok(most.hips < 2.9 && most.foot < 7.5 && most.hand < 6, `${name} ${JSON.stringify(most)}`); const D = ladderOf(L); assert.equal(!!D, L.n > 1); if (D) assert.ok(D.ropes.at(-1)[1] > ground + 0.1, 'its ladder ends over the ground');
});
function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
test('the leather takes your weight as you come down the last few centimetres into the saddle, low or tall', () => {
  const lands = +fs.readFileSync(new URL('../src/mount.js', import.meta.url), 'utf8').match(/const LANDS = ([\d.]+);/)[1]; for (const [name, P, ground, wide, deck = null] of CASES) { const L = planUp({ P, ground, wide, side: 1, body, deck }), over = poseUp(L, L.secs - lands + 0.1).hips[1] - P.hips[1]; assert.ok(over > 0.015 && over < 0.035, `${name}: ${(over * 100).toFixed(1)} cm over it`); }
});
