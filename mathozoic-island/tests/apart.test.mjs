// Two people keep an arm's length (src/stops.js W.bodies), and a chair in the way is stepped round, not stood at.
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeWays, OUT } from '../src/stops.js';
const v = (x, z, y = 0) => ({ x, y, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
// (indoors: a floor, a wall along z = 6, a chair 0.7 m square at (0, 3))
const room = (r = 0.28) => { const free = (x, y, z) => z < 6 - r && !(Math.abs(x) < 0.35 + r && Math.abs(z - 3) < 0.35 + r); return { free, floorAt: () => 0, reach: (f, d, l) => l, solidAt: () => false, move(p, dx, dz) { for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) if (free(p.x + a, 0, p.z + b)) { p.x += a; p.z += b; return Math.hypot(a, b); } return 0; } }; };
const walk = (W, p, dx, dz, n) => { for (let i = 0; i < n; i++) { W.newFrame(); W.tick(1 / 30); W.move(p, dx, dz, 0.28); } return p; };
test('straight at a chair: round it and on, to either side; straight at a wall: held', () => {
  for (const x of [0, 0.3, -0.45, 0.6]) { const W = makeWays({ walls: room(), land: () => null }), p = walk(W, v(x, 0), 0, 0.05, 200); assert.ok(p.z > 5.6, `from ${x} got to ${p.z}`); assert.ok(Math.abs(p.x) < 1.1); }
  const W = makeWays({ walls: room(), land: () => null }), p = walk(W, v(3, 0), 0, 0.05, 200); assert.ok(Math.abs(p.x - 3) < 1e-9 && p.z < 5.75);
});
test('nobody comes nearer another than an arm\'s length, level or on a steep bank, whoever walks at whom', () => {
  for (const k of [0, 0.8]) for (const x of [0, 0.2, -0.5]) {
    const h = (x, z) => z * k, land = k ? { heightAt: h, waterDepthAt: () => 0, near: () => ({ trunks: [], animals: [], boulders: [] }) } : null, walls = { ...room(), free: () => true, floorAt: h, move(p, dx, dz) { p.x += dx; p.z += dz; p.y = h(p.x, p.z); return Math.hypot(dx, dz); } }, W = makeWays({ walls, land: () => land }), a = v(x, 0), b = v(0, 3, 3 * k); W.bodies = [a, b]; let least = 9; for (let i = 0; i < 100; i++) { W.newFrame(); W.tick(1 / 30); W.move(a, 0, 0.05, 0.28); least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)); } assert.ok(least > 0.8, `k ${k} x ${x}: ${least}`); if (x) assert.ok(a.z > 3, 'and went on round them: ' + a.z);
  }
});
test('pushed at long enough, someone who cannot give way is squeezed past, never through', () => { const free = (x) => Math.abs(x) < 0.62, W = makeWays({ walls: { ...room(), free, move(p, dx, dz) { if (free(p.x + dx)) p.x += dx; p.z += dz; return Math.hypot(dx, dz); } }, land: () => null }), a = v(0.1, 0), b = v(0, 3); W.bodies = [a, b]; let least = 9; for (let i = 0; i < 400; i++) { W.newFrame(); W.tick(1 / 30); W.move(a, 0, 0.05, 0.28); least = Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)); } assert.ok(a.z > 3.8, 'let by: ' + a.z); assert.ok(least >= OUT.squeeze - 1e-6, 'nearest ' + least); });
test('a bar at the height of the eyes stops you: along it, never into it', () => { const free = () => true, W = makeWays({ walls: { ...room(), free, solidAt: (x, y, z) => y > 1.5 && y < 1.75 && z > 3 && z < 3.2, move(p, dx, dz) { p.x += dx; p.z += dz; return Math.hypot(dx, dz); } }, land: () => null }), p = walk(W, v(0, 0), 0.02, 0.05, 100); assert.ok(p.z < 3 - 0.13 && p.z > 2.6, 'stopped at ' + p.z); assert.ok(Math.abs(p.x - 2) < 0.1, 'and slid along to ' + p.x); });
test('you stand right before a doorway, your partner in it: in the small room they squeeze past you, elsewhere they wait', () => {
  // (a wall along z = 0 with a doorway half a metre each way of x = 0; you stand still a step inside it, they come in and go to a place behind you)
  for (const tight of [true, false]) for (const x of [-0.05, 0.3, -0.3]) for (const dt of [1 / 30, 1 / 60]) {
    const free = (px, y, z) => Math.abs(z) > 0.3 || Math.abs(px) < 0.24, W = makeWays({ walls: { ...room(), free, move(p, dx, dz) { for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) if (free(p.x + a, 0, p.z + b)) { p.x += a; p.z += b; return Math.hypot(a, b); } return 0; } }, land: () => null }), you = v(x, -0.75), her = v(0, 0.6), side = x > 0 ? -1 : 1, way = [[x + side * 0.42, -0.42], [x + side * 0.55, -0.8], [x + side * 0.5, -2]]; W.bodies = [you, her]; W.tight = tight; let i = 0, least = 9, t = 0;
    for (; t < 8; t += dt) { W.newFrame(); W.tick(dt); const g = way[i], d = Math.hypot(g[0] - her.x, g[1] - her.z); if (d < 0.12) { if (++i === way.length) break; continue; } W.move(her, (g[0] - her.x) / d * 1.2 * dt, (g[1] - her.z) / d * 1.2 * dt, 0.28); least = Math.min(least, Math.hypot(you.x - her.x, you.z - her.z)); }
    if (tight) { assert.ok(i === way.length && t < 5, `x ${x}, dt ${dt}: she is at ${her.x.toFixed(2)}, ${her.z.toFixed(2)} after ${t.toFixed(1)} s`); assert.ok(least >= OUT.slips - 1e-6, 'nearest ' + least); } else assert.ok(least > OUT.apart - 0.01, 'nearest ' + least);
  }
});
test('a little beside the middle of an open door, walking straight on: off the jamb and through, with the land outside there too', () => {
  const free = (x, y, z) => Math.abs(z - 3) > 0.45 || Math.abs(x) < 0.22, land = { heightAt: () => 0, waterDepthAt: () => 0, near: () => ({ trunks: [], animals: [], boulders: [] }) }, walls = { ...room(), free, move(p, dx, dz) { for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) if (free(p.x + a, 0, p.z + b)) { p.x += a; p.z += b; return Math.hypot(a, b); } return 0; } };
  for (const L of [null, land]) for (const x of [0.25, 0.35, -0.5]) { const W = makeWays({ walls, land: () => L }), p = walk(W, v(x, 1.5), 0, 0.04, 100); assert.ok(p.z > 3.6, `${L ? 'land' : 'yard'}, from ${x}: stopped at ${p.x.toFixed(2)}, ${p.z.toFixed(2)}`); }
  const W = makeWays({ walls, land: () => land }), p = walk(W, v(2, 1.5), 0, 0.04, 100); assert.ok(p.z < 2.6 && Math.abs(p.x - 2) < 1e-9, 'a wall is a wall');
});
