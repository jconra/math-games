// the keys move the planning view the way it looks (above.js slide), gently, faster from higher up, and never off from where you stand. above.js needs three.js, so its sums are read out of it and run
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const src = readFileSync(new URL('../src/above.js', import.meta.url), 'utf8'), EYE = { stray: +/stray: (\d+)/.exec(src)[1] }, helper = /  const push = \[0, 0\], near = .*\n/.exec(src)[0], body = /    slide\(right, on, dt\) \{([\s\S]*?)\n    \},/.exec(src)[1];
const make = (yaw, dist) => { const S = { x: 0, z: 0, yaw, dist }; return { S, slide: new Function('S', 'EYE', 'home', `${helper} return function (right, on, dt) { ${body} };`)(S, EYE, () => [0, 0]) }; }, hold = (V, r, o, s) => { for (let t = 0; t < s; t += 1 / 60) V.slide(r, o, 1 / 60); };
test('W goes the way the view looks, S back, D to its right, A to its left, at any turn', () => {
  for (const yaw of [0, 1, 2.5, -2]) { const s = Math.sin(yaw), c = Math.cos(yaw); for (const [r, o, wx, wz] of [[0, 1, s, c], [0, -1, -s, -c], [1, 0, -c, s], [-1, 0, c, -s]]) { const V = make(yaw, 40); hold(V, r, o, 0.5); const l = Math.hypot(V.S.x, V.S.z); assert.ok(l > 4); assert.ok((V.S.x * wx + V.S.z * wz) / l > 0.999); } }
});
test('two keys at once are no faster than one, higher up is faster, and the frame rate changes nothing much', () => {
  const far = (r, o, dist, dt) => { const V = make(0, dist); for (let i = 0; i < Math.round(1 / dt); i++) V.slide(r, o, dt); return Math.hypot(V.S.x, V.S.z); };
  assert.ok(Math.abs(far(1, 1, 40, 1 / 60) / far(0, 1, 40, 1 / 60) - 1) < 0.01); assert.ok(far(0, 1, 78, 1 / 60) > 1.8 * far(0, 1, 40, 1 / 60)); assert.ok(Math.abs(far(0, 1, 40, 1 / 30) / far(0, 1, 40, 1 / 120) - 1) < 0.08);
});
test('let go, it comes to rest in a moment and stays; held for a minute, it stops at the edge', () => {
  const V = make(0.4, 40); hold(V, 0, 1, 1); hold(V, 0, 0, 0.8); const at = [V.S.x, V.S.z]; hold(V, 0, 0, 1); assert.deepEqual([V.S.x, V.S.z], at); hold(V, 0, 1, 60); assert.ok(Math.abs(Math.hypot(V.S.x, V.S.z) - EYE.stray) < 0.01);
});
