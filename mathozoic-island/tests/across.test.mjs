// Whoever you are and whoever goes with you: you hold the key and look at them (or at the door), and you get there. The table with its chairs is one smooth shape to walk along
// (src/chairs.js aroundTable, src/stops.js W.round), and held up on the way you are walked round what holds you (src/guide.js makeWayRound).
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { aroundTable, CHAIR, GETS_UP, TABLE, wayFrom, narrow } from '../src/chairs.js'; import { makeWays, alongside } from '../src/stops.js'; import { makeWay, makeGuide, roundOff, makeWayRound, HELD } from '../src/guide.js';
import { CAST } from '../src/cast.js'; import { RULES } from '../src/rules.js'; import { SEATS, WAY } from '../../labs/wormhole/places.js';
const seats = SEATS.map((s) => ({ at: [s.at[0], s.at[2]], heading: s.heading })), poly = aroundTable(seats), R = 0.28;
// how deep a point is in a shape with no hollows, its corners counterclockwise (under nought: outside it)
const deep = (P, x, z) => Math.min(...P.map((a, i) => { const b = P[(i + 1) % P.length], ex = b[0] - a[0], ez = b[1] - a[1]; return (ex * (z - a[1]) - ez * (x - a[0])) / Math.hypot(ex, ez); }));
const corners = seats.map(({ at, heading: h }) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const a = i * CHAIR.half, b = j < 0 ? -CHAIR.back : CHAIR.front; return [at[0] + Math.cos(h) * a + Math.sin(h) * b, at[1] - Math.sin(h) * a + Math.cos(h) * b]; }));

test('the shape has no hollows, holds the table and every chair a person\'s half width deep, and leaves clear where people get up to, stand and walk', () => {
  for (const [x, z] of [...corners.flat(), [TABLE.x[0], TABLE.z[1]], [TABLE.x[1], TABLE.z[0]]]) assert.ok(deep(poly, x, z) > R, `${x.toFixed(2)}, ${z.toFixed(2)}`);
  for (let i = 0; i < poly.length; i++) { const [a, b, c] = [0, 1, 2].map((k) => poly[(i + k) % poly.length]); assert.ok((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) > -1e-9); }
  for (const id of RULES.who.pick) { const s = CAST[id].seat; for (const p of [GETS_UP[s].stand, ...wayFrom(s).slice(1)]) assert.ok(deep(poly, ...p) < 0.02, id + ' at ' + p); }
});
test('a chair here is as large as the lab\'s largest', () => {
  const [, plain, navy, tan] = /confChair: def\('Meeting chair', \{ plain: \[([^\]]+)\], navy: \[([^\]]+)\], tan: \[([^\]]+)\]/.exec(readFileSync(new URL('../../labs/wormhole/rooms/conf.js', import.meta.url), 'utf8')).map((t) => t.split(',').map(Number)); for (const [x0, x1, z0, z1] of [plain, navy, tan]) assert.ok(CHAIR.half >= x1 && CHAIR.half >= -x0 && CHAIR.back >= -z0 && CHAIR.front >= z1);
});
test('a step into the shape goes along it, at a slant and round its corners; from inside it one is let out', () => {
  const box = [[0, 0], [4, 0], [4, 4], [0, 4]]; assert.deepEqual(alongside(box, -1, 2, 0.05, 0), [0.05, 0]); const [dx, dz] = alongside(box, -0.01, 2, 0.05, 0.05); assert.ok(Math.abs(dx - 0.01) < 1e-9 && Math.abs(dz - 0.05) < 1e-9); let p = [2, -0.5]; for (let i = 0; i < 400; i++) { const d = [6 - p[0], 3 - p[1]], l = Math.hypot(...d) || 1, [a, b] = alongside(box, ...p, d[0] / l * 0.03, d[1] / l * 0.03); p = [p[0] + a, p[1] + b]; assert.ok(deep(box, ...p) < 1e-6); } assert.ok(Math.hypot(p[0] - 6, p[1] - 3) < 0.1, 'round the corner to ' + p);
  let q = [1, 2]; for (let i = 0; i < 200; i++) { const [a, b] = alongside(box, ...q, 0.03, 0); q = [q[0] + a, q[1] + b]; } assert.ok(deep(box, ...q) < 0.05, 'let out: ' + q);
});

// ── the room, the hallway behind its door, all twenty pairs ──
const v = ([x, z]) => ({ x, y: 0, z, set(a, b, c) { this.x = a; this.y = b; this.z = c; return this; } });
const inside = (P, x, z) => deep(P, x, z) > -R, free = (x, y, z) => { if (x > TABLE.x[0] - 0.13 - R && x < TABLE.x[1] + 0.13 + R && z > TABLE.z[0] - R && z < TABLE.z[1] + R) return false; if (corners.some((c) => inside(c, x, z))) return false; if (Math.abs(z + 10) < 0.2 + R) return Math.abs(x) < 0.61 - R; if (Math.abs(z + 10) < 0.3 + R && Math.abs(x) > 0.61 - R && Math.abs(x) < 0.75 + R) return false; return z < -10 ? Math.abs(x) < 5 && z > -20 : z < -6.9; };
const clear = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(l / 0.05); for (let i = 1; i <= n; i++) if (!free(a[0] + (b[0] - a[0]) * i / n, 0, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
const walls = { free, floorAt: () => 0, solidAt: () => false, reach: (f, d, l) => l, move(p, dx, dz) { for (const [a, b] of [[dx, dz], [dx, 0], [0, dz]]) if (free(p.x + a, 0, p.z + b)) { p.x += a; p.z += b; return Math.hypot(a, b); } return 0; } };
// (a way over the floor: a search on squares of 15 cm, straightened)
function search(a, b) { const G = 0.15, s = a.map((q) => Math.round(q / G)), e = b.map((q) => Math.round(q / G)), key = (i, j) => i * 1e4 + j, from = new Map([[key(...s), null]]); let edge = [s]; while (edge.length) { const next = []; for (const [i, j] of edge) { if (Math.hypot(i - e[0], j - e[1]) < 1.5) { const w = [b]; let q = [i, j]; while (q) { w.push(q.map((k) => k * G)); q = from.get(key(...q)); } w.reverse(); const o = []; let c = a; for (let n = 0; n < w.length;) { let f = n; for (let h = w.length - 1; h > n; h--) if (clear(c, w[h])) { f = h; break; } o.push(w[f]); c = w[f]; n = f + 1; } return o; } for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(i + x, j + z); if (from.has(k) || !free((i + x) * G, 0, (j + z) * G)) continue; from.set(k, [i, j]); next.push([i + x, j + z]); } } edge = next; } return null; }
function play(me, pa, { at = 'partner', mended = true } = {}) {
  const G = GETS_UP[CAST[pa].seat], you = v(GETS_UP[CAST[me].seat].stand), her = v(G.out[0]), W = makeWays({ walls, land: () => null }), way = makeWay(roundOff([...wayFrom(CAST[pa].seat), ...WAY.slice(2, 5).map((p) => [p[0], p[2]])], 0.9)), guide = makeGuide(way, { on: true, doors: [way.along(0, -10)] }), round = makeWayRound({ plan: (a, b) => ({ step: () => true, way: search(a, b) }) }), dt = 1 / 30; W.bodies = [you, her]; if (mended) W.round = poly; let k = 0, speed = 0;
  for (let t = -1.1; t < 20; t += dt) {
    W.newFrame(); W.tick(dt); if (t > 0) { if (k < G.out.length) { const q = G.out[k], l = Math.hypot(q[0] - her.x, q[1] - her.z); if (l < 0.26) k++; else { her.x += (q[0] - her.x) / l * 1.25 * dt; her.z += (q[1] - her.z) / l * 1.25 * dt; } } else { W.leads = true; W.tight = narrow(her.x, her.z); const g = guide.step(dt, { me: [her.x, her.z], you: [you.x, you.z], sees: (x, z) => (you.z < -10) === (z < -10) || Math.abs(x) < 0.6, pace: speed }), l = Math.hypot(g.to[0] - her.x, g.to[1] - her.z) || 1; if (g.v) W.move(her, (g.to[0] - her.x) / l * g.v * dt, (g.to[1] - her.z) / l * g.v * dt, R); } }
    const d = Math.hypot(her.x - you.x, her.z - you.z); if (at === 'partner' ? you.z > -9.4 || (d < 1.4 && t > 0) : you.z > -9.4) return t + 1.1; if (at === 'partner' && d < 1.4) continue;
    const to = at === 'partner' ? [her.x, her.z] : you.z < -11 || Math.abs(you.x) > 0.3 ? [0, -10] : [0, -8], l = Math.hypot(to[0] - you.x, to[1] - you.z), go = [(to[0] - you.x) / l, (to[1] - you.z) / l], led = mended ? round.step(dt, { p: [you.x, you.z], wish: go, to: [her.x, her.z], goal: way.at(Math.max(way.along(you.x, you.z), way.along(her.x, her.z))), clear }) : null, w = led || go, x = you.x, z = you.z; W.move(you, w[0] * 1.6 * dt, w[1] * 1.6 * dt, R); speed = Math.hypot(you.x - x, you.z - z) / dt;
  }
  return Infinity;
}
const PAIRS = RULES.who.pick.flatMap((a) => RULES.who.pick.filter((b) => b !== a).map((b) => [a, b]));
test('all twenty pairs, the key held and your eyes on your partner: you are beside them in a few seconds, and never held for good', () => {
  assert.equal(PAIRS.length, 20); for (const [a, b] of PAIRS) { const t = play(a, b); assert.ok(t < 8, `${a} to ${b}: ${t}`); } assert.ok(PAIRS.filter(([a, b]) => play(a, b, { mended: false }) === Infinity).length >= 8, 'as it was, they stood between two chairs');
});
test('all twenty pairs, the key held and your eyes on the door: you are through it in a few seconds', () => { for (const [a, b] of PAIRS) { const t = play(a, b, { at: 'door' }); assert.ok(t < 12, `${a} with ${b}: ${t}`); } });
test('nobody is walked who is not held up while pushing toward their partner, and the way is yours again at once', () => {
  const run = (o) => { const N = makeWayRound({ plan: () => ({ step: () => true, way: [[0, 2], [4, 2]] }) }); let led = null; for (let t = 0; t < HELD.after + 0.3; t += 1 / 30) led = N.step(1 / 30, { p: [0, o.moves ? t * 1.5 : 0], wish: o.wish ?? [1, 0], to: o.to || [4, 0] }); return [N, led]; }; const [N, led] = run({}); assert.ok(led && led[1] > 0.99, 'held up: walked round');
  assert.equal(run({ moves: true, wish: [0.7, 0.7], to: [3, 4] })[1], null); assert.equal(run({ wish: [-1, 0] })[1], null); assert.equal(run({ to: [1, 0] })[1], null); assert.equal(N.step(1 / 30, { p: [0, 0], wish: null, to: [4, 0] }), null); assert.equal(N.way, null);
});
