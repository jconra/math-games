// How far behind you the view stands (src/behind.js): a thin trunk between moves nothing, a broad one or a wall brings it in with no jump.
import test from 'node:test'; import assert from 'node:assert/strict';
import { pastThings, pastWalls, pastGround, pastFence, barTo, riseBy, FENCE, makeEase, BACK } from '../src/behind.js';
const back = { x: 0, y: 0, z: 1 }, head = (x) => ({ x, y: 1.5, z: 0 }), W = 2.6;
// (walking sideways past what stands behind you: the most the view moves in one picture, and the nearest it comes)
function by(shapes, v, { reach = null } = {}) { const E = makeEase(W); let most = 0, least = W, was = W; for (let x = -4; x < 4; x += v / 60) { const h = head(x), to = Math.min(pastThings(shapes, h, back, W), reach ? pastWalls(reach, h, back, W) : W), r = E.step(1 / 60, to); most = Math.max(most, Math.abs(r - was)); least = Math.min(least, r); was = r; } return { most, least }; }
test('a thin trunk passing between you and the view moves nothing', () => { for (const z of [0.6, 1, 1.5]) for (const v of [1.6, 4.7]) assert.ok(by([{ x: 0, z, r: 0.18 }], v).least > W - 0.02, `${z} ${v}: ${by([{ x: 0, z, r: 0.18 }], v).least}`); });
test('a broad trunk brings it in before itself, and never by more than a hand\'s length a picture, walking or running', () => { for (const z of [1.2, 1.6, 2]) for (const v of [1.6, 4.7]) { const r = by([{ x: 0, z, r: 0.5 }], v); assert.ok(r.most < 0.2, `${z} ${v}: ${r.most}`); assert.ok(r.least < z, `${z} ${v}: only in to ${r.least}`); } });
test('the view never stands inside a trunk, nor in a person', () => { for (const s of [{ x: 0, z: 2.6, r: 0.18 }, { x: 0.05, z: 2.5, r: 0.25, thin: true, top: 1.75 }, { x: 0, z: 2.7, r: 0.6 }]) { const r = pastThings([s], head(0), back, W); assert.ok(r < s.z - s.r - 0.2, JSON.stringify(s) + r); } assert.equal(pastThings([{ x: 0, z: -1.5, r: 0.6 }], head(0), back, W), W, 'one in front of you is nothing to it'); });
test('an animal lower than the line is looked over', () => { assert.equal(pastThings([{ x: 0, z: 1.4, r: 0.5, heading: 1.57, half: 1, top: 0.7 }], head(0), back, W), W); assert.ok(pastThings([{ x: 0, z: 1.4, r: 0.5, heading: 1.57, half: 1, top: 3 }], head(0), back, W) < 0.7); });
test('walls: past a corner and turned about in a small room, in and out with no jump', () => {
  // (a wall across the way behind at z = 1, from x = 0 on)
  const corner = (o, d, l) => { if (d.z <= 0.05) return l; const t = (1 - o.z) / d.z; return t > 0 && t < l && o.x + d.x * t > 0 ? t : l; };
  for (const v of [1.6, 4.7]) { const r = by([], v, { reach: corner }); assert.ok(r.most < 0.2, `${v}: ${r.most}`); assert.ok(r.least < 0.8); }
  const room = (o, d, l) => { let t = l; for (const [p, q] of [[o.x, d.x], [o.z, d.z]]) for (const s of [-1.78, 1.78]) { const k = (s - p) / q; if (k > 0) t = Math.min(t, k); } return t; }, E = makeEase(1.5); let was = null, most = 0; for (let a = 0; a < 6.28; a += 2.5 / 60) { const d = { x: Math.sin(a) * 0.97, y: 0.25, z: Math.cos(a) * 0.97 }, r = E.step(1 / 60, pastWalls(room, { x: 0.4, y: 1.5, z: 0.6 }, d, W)); if (was != null && a > 0.5) most = Math.max(most, Math.abs(r - was)); was = r; } assert.ok(most < 0.1, 'turning: ' + most);
});
test('the land rising behind you brings the view in, on a slope as on a bank, evenly, and level land does not', () => {
  const head = { x: 0, y: 1.6, z: 0 }, dir = { x: 0, y: 0.19, z: 0.98 }; assert.equal(pastGround(() => 0, head, dir, 2.6), 2.6); assert.equal(pastGround(() => -Infinity, head, dir, 2.6), 2.6);
  let was = 2.6; for (let g = 0; g < 1.6; g += 0.02) { const h = (x, z) => Math.max(0, z) * g, r = pastGround(h, head, dir, 2.6); assert.ok(r <= was + 1e-9 && was - r < 0.12, `${g}: ${was} ${r}`); if (r > BACK.least) assert.ok(head.y + dir.y * r - h(0, dir.z * r) > BACK.over - 0.02); was = r; } assert.ok(was < 1.3);
});
// (a ring of tall logs, 16 metres across, as pieces of 2 metres; walked along on the inside close to it, turned about beside it)
const ring = (() => { const B = [], c = [[-8, -8], [8, -8], [8, 8], [-8, 8]]; c.forEach((a, i) => { const b = c[(i + 1) % 4], h = Math.atan2(b[0] - a[0], b[1] - a[1]); for (let k = 0; k < 8; k++) B.push({ x: a[0] + (b[0] - a[0]) * (k + 0.5) / 8, z: a[1] + (b[1] - a[1]) * (k + 0.5) / 8, heading: h, half: 1, r: 0.16, top: 2.3, wall: true }); }); return B; })();
test('beside a wall nobody sees over the view stays on your side of it: along the inside of a ring, round its corners, turned any way, and with no jump', () => {
  for (const off of [0.5, 0.9, 1.6]) for (const v of [1.6, 4.7]) {
    const R = 8 - off, E = makeEase(W), P = [[-R, -R], [R, -R], [R, R], [-R, R], [-R, -R]]; let was = null, yaw = Math.PI / 2, most = 0;
    for (let i = 0; i < 4; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], l = Math.hypot(bx - ax, bz - az), to = Math.atan2(bx - ax, bz - az); for (let t = 0; t < l; t += v / 60) {
      const d = Math.atan2(Math.sin(to - yaw), Math.cos(to - yaw)); yaw += Math.sign(d) * Math.min(Math.abs(d), 2.4 / 60); const h = { x: ax + (bx - ax) * t / l, y: 1.5, z: az + (bz - az) * t / l }, dir = { x: -Math.sin(yaw) * 0.97, y: 0.24, z: -Math.cos(yaw) * 0.97 }; if (was == null) E.set(pastFence(ring, h, dir, W)); const r = E.step(1 / 60, pastFence(ring, h, dir, W)), x = h.x + dir.x * r, z = h.z + dir.z * r;
      if (was != null) most = Math.max(most, Math.abs(r - was)); was = r; assert.ok(Math.max(Math.abs(x), Math.abs(z)) < 8 - 0.16, `${off} ${v}: the view stands in the wall at ${x.toFixed(2)}, ${z.toFixed(2)}`); } }
    assert.ok(most < 0.2, `${off} ${v}: jumps ${most}`);
  }
});
test('walking along such a wall and looking along it, the view hardly moves; with your back to it, it goes up instead', () => {
  let least = W; for (let x = -5; x < 5; x += 0.05) least = Math.min(least, pastFence(ring, { x, y: 1.5, z: 7 }, { x: -0.97, y: 0.24, z: 0 }, W)); assert.ok(least > W * 0.7, `along it: in to ${least}`);
  const back = pastFence(ring, { x: 0, y: 1.5, z: 7.4 }, { x: 0, y: 0.24, z: 0.97 }, W); assert.ok(back < 0.4 && back >= FENCE.least, `${back}`); assert.ok(riseBy(back) > 0.99); assert.equal(riseBy(W), 0);
});
test('a line to a rounded bar: before it, past its end, over its top, and none from inside it', () => {
  const s = { x: 0, z: 2, heading: Math.PI / 2, half: 1, r: 0.2, top: 2.3 }, o = { x: 0, y: 1.5, z: 0 }; assert.ok(Math.abs(barTo(s, o, { x: 0, y: 0, z: 1 }, 5) - 1.8) < 1e-9); assert.equal(barTo(s, { x: 1.3, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 5), 5); assert.ok(barTo(s, { x: 1.1, y: 1.5, z: 0 }, { x: 0, y: 0, z: 1 }, 5) < 2);
  assert.equal(barTo(s, o, { x: 0, y: 0.8, z: 0.6 }, 5), 5); assert.equal(barTo(s, { x: 0, y: 1.5, z: 2.1 }, { x: 0, y: 0, z: 1 }, 5), 5); assert.equal(barTo(s, o, { x: 0, y: 0, z: -1 }, 5), 5);
});
test('where nothing solid asks for it the view comes in without a rush, and is there within a second', () => {
  const go = (rate) => { const E = makeEase(3.8); let fast = 0, was = 3.8, t = 0; for (; Math.abs(was - 1.6) > 0.05 && t < 4; t += 1 / 60) { const r = E.step(1 / 60, 1.6, rate); fast = Math.max(fast, (was - r) * 60); was = r; } return [fast, t]; }, [quick] = go(BACK.in), [soft, secs] = go(BACK.soft); assert.ok(quick > 12, String(quick)); assert.ok(soft < 6.5, String(soft)); assert.ok(secs < 1, secs + ' s');
});
