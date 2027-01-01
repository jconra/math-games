// Berries held out to an animal: from every side of it you come to its head, round its body, and it eats (src/offer.js, with the simulation's own animals: labs/ecosystem-rt/tame.js).
import test from 'node:test'; import assert from 'node:assert/strict'; import { fileURLToPath } from 'node:url';
import { standAt, wayRound, lengthOf, OFFER } from '../src/offer.js?v=1'; import { TAME as GAME } from '../src/rules_tame.js?v=10'; import { inside, BODY } from '../../labs/dino/walk.js?v=6'; import { capsuleOf } from '../../labs/ecosystem-rt/physics.js?v=36';
import { loadLand } from '../../labs/ecosystem-rt/island.js?v=34'; import { makeSim } from '../../labs/ecosystem-rt/sim.js?v=53'; import { SPECIES } from '../../labs/ecosystem-rt/species.js?v=39'; import { TPD, TICK } from '../../labs/ecosystem-rt/world.js?v=38'; import { tellFolk, whyNot, mouthOf } from '../../labs/ecosystem-rt/tame.js?v=10'; import { LANDING } from '../../labs/dino/clearing.js?v=2';
const REACH = 0.65, SIDE = 0.35, PACE = 1.6, KINDS = ['horned', 'duckbill', 'longneck', 'runner'];
const clearOf = (shapes) => (ax, az, bx, bz) => { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.2)); for (let i = 0; i <= n; i++) { const x = ax + (bx - ax) * i / n, z = az + (bz - az) * i / n; if (shapes.some((s) => inside(s, x, z, BODY)[0] > 0.05 && !(i === 0))) return false; } return true; };

test('from anywhere beside it there is a way round its body to a place before its mouth, and it never goes through it', () => {
  for (const [len, body] of [[7.5, 'horned'], [9, 'duckbill'], [23, 'longneck'], [2, 'runner'], [5.6, 'runner']].map(([l, k]) => [l, SPECIES.find((s) => s.id === k)])) for (const heading of [0, 1.1, -2.6]) for (let deg = -180; deg < 180; deg += 15) {
    const [half, r] = capsuleOf(len, body.shape.body), a = { x: 3, z: -4, heading, half, wide: 2 * r }, w = heading + deg * Math.PI / 180, S = { x: a.x, z: a.z, r, heading, half }; let d = 0; while (inside(S, a.x + Math.sin(w) * d, a.z + Math.cos(w) * d, BODY)[0] > -0.05) d += 0.05; const me = { x: a.x + Math.sin(w) * d, z: a.z + Math.cos(w) * d };
    const out = Math.max(0.3 * len, half + r), P = standAt(a, { out, gap: 0.5, reach: REACH, side: SIDE, me }); assert.ok(P); const way = wayRound(a, [me.x, me.z], [P.x, P.z], clearOf([S])), at = `${body.id} ${len} m, ${deg} deg`; assert.ok(way, at); assert.deepEqual(way.at(-1), [P.x, P.z]);
    let p = [me.x, me.z]; for (const q of way) { for (let k = 0; k <= 1; k += 0.05) assert.ok(inside(S, p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k, BODY)[0] <= 0.06, at); p = q; } assert.ok(lengthOf([me.x, me.z], way) < Math.PI * (half + r + 1.6) + 2 * half + out + 2, at);
    // (the palm is before its mouth, and points at it; you stand facing it)
    const palm = [P.x + P.palm.wx * REACH - P.palm.wz * SIDE, P.z + P.palm.wz * REACH + P.palm.wx * SIDE]; assert.ok(Math.hypot(palm[0] - P.palm.x, palm[1] - P.palm.z) < 1e-9); assert.ok(Math.abs(Math.hypot(P.palm.x - a.x, P.palm.z - a.z) - out - 0.5) < 1e-9);
  }
});
test('with something before its nose you stand a little farther round; with something on every side there is no place', () => {
  const a = { x: 0, z: 0, heading: 0, half: 1, wide: 2 }, me = { x: 3, z: 0 }, o = { out: 2.4, me }, P = standAt(a, o); assert.ok(P.x > 0, 'on the side you are on'); const T = { x: P.x, z: P.z, r: 0.5 }, Q = standAt(a, { ...o, ok: (x, z) => inside(T, x, z, BODY)[0] <= 0 }); assert.ok(Q && Math.hypot(Q.x - T.x, Q.z - T.z) > 0.8); assert.equal(standAt(a, { ...o, ok: () => false }), null);
  assert.equal(wayRound(a, [3, 0], [-3, 0], () => false), null); assert.ok(OFFER.sides.every((q) => Math.abs(q) < 1.6), 'never behind its shoulder');
});

const L = await loadLand('dino-island-seed7', fileURLToPath(new URL('../../labs/ecosystem-rt/lands', import.meta.url))), H = L.world / 2, C = LANDING[0];
// (one feeding, as tame.js goes about it: the place is told while you walk, `soon`, and your palm once you are there)
function feed(sim, a, deg) {
  const body = () => { const [half, r] = capsuleOf(a.len, SPECIES[a.k].shape.body); return { x: a.x - H, z: a.y - H, heading: Math.atan2(Math.cos(a.h), Math.sin(a.h)), half, wide: 2 * r }; }, B0 = body(), w = B0.heading + deg * Math.PI / 180, shape = (b) => ({ x: b.x, z: b.z, r: b.wide / 2, heading: b.heading, half: b.half });
  let d = 0; while (inside(shape(B0), B0.x + Math.sin(w) * d, B0.z + Math.cos(w) * d, BODY)[0] > -0.1) d += 0.05; const me = { x: B0.x + Math.sin(w) * d, z: B0.z + Math.cos(w) * d }, out = mouthOf(a); let P = null, way = null, from = null, there = 0, v = 0; const t0 = sim.tick, tell = (soon) => tellFolk(sim, { people: [[me.x + H, me.z + H, v]], food: { id: 'hand', kind: 'hand', x: P.palm.x + H, y: P.palm.z + H, n: 6, forId: a.id, wx: P.palm.wx, wy: P.palm.wz, soon } });
  for (let i = 0; i < 60 / TICK; i++) {
    const b = body(); if (!P || (!there && Math.hypot(b.x - from.x, b.z - from.z) > 0.4)) { P = standAt(b, { out, gap: GAME.gap[0], reach: REACH, side: SIDE, me }); from = b; way = wayRound(b, [me.x, me.z], [P.x, P.z], clearOf([shape(b)])); assert.ok(way, 'no way'); tell(true); }
    let left = PACE * TICK; v = way.length ? PACE : 0; while (way.length && left > 0) { const [x, z] = way[0], l = Math.hypot(x - me.x, z - me.z); if (l <= left) { me.x = x; me.z = z; left -= l; way.shift(); } else { me.x += (x - me.x) / l * left; me.z += (z - me.z) / l * left; left = 0; } }
    if (!way.length && !there) { there = (sim.tick - t0) * TICK || 0.01; tell(false); } else tellFolk(sim, { people: [[me.x + H, me.z + H, v]] }); assert.ok(there || !a.tm || !a.tm.ate, 'it ate before you were there');
    sim.runTo(sim.tick + 1); if (a.tm && a.tm.ate) { tellFolk(sim, { gone: 'hand' }); return { secs: (sim.tick - t0) * TICK, there }; }
  }
  return null;
}
test('a Triceratops, a duckbill, a long-neck and a runner eat from your hand whichever side of them you were on when you held it out', () => {
  for (const kind of KINDS) for (const deg of process.env.SAY ? [0, 45, 90, 135, 180, -90] : [90, 180]) {
    const sim = makeSim({ seed: 1, world: { clearing: { x: C.x, z: C.z, r: 12.5 } } }, { land: L }); sim.runTo(sim.tick + Math.round(TPD / 12)); const k = SPECIES.findIndex((s) => s.id === kind), a = sim.animals.filter((q) => q.k === k && q.grow >= 1 && !whyNot(q))[0]; assert.ok(a, kind);
    const r = feed(sim, a, deg); assert.ok(r, `${kind}, ${deg} deg: never`); assert.ok(r.secs - r.there < 9, `${kind}, ${deg} deg: ${(r.secs - r.there).toFixed(1)} s after you were there`); if (process.env.SAY) console.log(kind, a.len.toFixed(1), deg, 'there', r.there.toFixed(1), 'ate', r.secs.toFixed(1));
  }
});
