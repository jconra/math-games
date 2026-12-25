// What the control room promises (node --test labs/wormhole/tests/*.test.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import { PLAN } from '../plan.js';
import { building } from '../building.js';
import { boxOf } from '../stands.js';
import { SCREENS } from '../words.js';
import { clockFace } from '../rooms/control.js';
import { readAt } from '../charge.js';
const room = building().rooms.find((r) => r.id === 'control').things;

test('one start control, on the desk; one countdown clock, over the window', () => {
  const s = room.filter((p) => p.piece === 'labStart'), d = room.find((p) => p.piece === 'desk'); assert.equal(s.length, 1); const a = boxOf(s[0]), b = boxOf(d);
  assert.ok(Math.abs(a[4] - 0.76) < 1e-6 && a[0] >= b[0] && a[1] <= b[1] && a[2] >= b[2] && a[3] <= b[3], a.join());
  const c = room.filter((p) => p.piece === 'labClock'); assert.equal(c.length, 1); assert.equal(c[0].cell[1], PLAN.window.z);
});
test('the clock is held at the same time as the conference room\'s screen says, has a stroke for all it can say, and hangs in its case', () => {
  assert.equal(readAt(null), SCREENS.math.clock); const F = clockFace, n = (c) => F.strokes.filter((s) => s.place === 0 && F.lit(c, s.seg)).length; assert.deepEqual([...'0123456789'].map(n), [6, 2, 5, 5, 4, 5, 6, 3, 7, 6]);
  assert.equal(new Set(F.strokes.map((s) => s.place).filter((p) => p != null)).size, 6); assert.equal(F.strokes.filter((s) => s.word).length, 5 + 6 + 3 + 6); for (const s of F.strokes) assert.ok(Math.abs(s.at[0]) < 0.575 && Math.abs(s.at[1]) < 0.575 && Math.max(Math.abs(s.at[2]), Math.abs(s.at[3])) < 0.112); const p = F.put(0, 0); assert.ok(p[2] > PLAN.window.z + 0.45 && p[1] > PLAN.window.y[1]);
});
test('nothing stands between a person and the window, from the door, from the desk, or at the glass', () => {
  const [x0, x1] = PLAN.window.x, eyes = [[0, 1.65, 9.4], [-0.75, 1.65, 8.5], [-0.75, 1.2, 8.5], [0.6, 1.65, 8], [0, 1.65, 7.45]], solid = room.filter((p) => boxOf(p)).flatMap((p) => { const b = boxOf(p); return p.piece === 'desk' ? [[p, [...b.slice(0, 5), 0.76]], [p, [b[0] + 0.1, b[0] + 0.17, p.cell[1] - 0.36, p.cell[1] + 0.4, 0.92, 1.34]]] : [[p, b]]; });   // (a desk is its top and its screen)
  for (const e of eyes) for (let i = 0; i <= 20; i++) for (let j = 0; j <= 10; j++) {
    const g = [x0 + 0.42 + (x1 - x0 - 0.84) * i / 20, 1.12 + 1.36 * j / 10, PLAN.window.z + 0.28];
    for (let k = 0.02; k < 1; k += 0.02) { const q = e.map((v, n) => v + (g[n] - v) * k); for (const [p, b] of solid) assert.ok(!(q[0] > b[0] && q[0] < b[1] && q[1] > b[4] && q[1] < b[5] && q[2] > b[2] && q[2] < b[3]), `${p.piece} in the way from ${e} to ${g}`); }
  }
});
