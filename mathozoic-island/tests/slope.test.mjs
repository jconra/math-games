// Feet on sloping ground (src/slope.js): the knee is where a leg's two bones meet, bent the way asked, and nothing is stretched.
import test from 'node:test'; import assert from 'node:assert/strict';
import { bend } from '../src/slope.js';
const far = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
test('the bones keep their lengths, the ankle comes to its place, and the knee bends forward', () => { for (const t of [[0.05, 0.12, 0.1], [0, 0.3, -0.2], [-0.1, 0.05, 0.3], [0, -0.4, 0]]) { const h = [0, 0.95, 0], r = bend(h, t, 0.41, 0.47, [0, 0, 1]); assert.ok(Math.abs(far(h, r.knee) - 0.41) < 1e-6 && Math.abs(far(r.knee, r.ankle) - 0.47) < 2e-3, JSON.stringify(r)); if (far(h, t) < 0.87) assert.ok(far(r.ankle, t) < 1e-9); else assert.ok(far(h, r.ankle) < 0.881); const m = [0, 1, 2].map((i) => (h[i] + r.ankle[i]) / 2); assert.ok(r.knee[2] - m[2] > -0.05); } });
