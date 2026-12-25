// THE LAB AS ONE PIECE (lab.js and what it stands on): the rules a game leans on. What a person can walk on after the cut (clip.js),
// the places (places.js), the experiment's steps (experiment.js), the dials (dials.js), the ball's edge on uneven ground (footing.js's
// rows). Plain numbers; what needs a browser is proved by the try page (try.html).
//   node --test labs/wormhole/tests/piece.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PLAN, FLASH, whiteAt, flashAt, walkTimes, radiusAt, kept } from '../plan.js';
import { clipTriangle, faceOf, insideOf, WITHIN } from '../clip.js';
import { makeExperiment, SLOW } from '../experiment.js';
import { SEATS, SEAT, WAY, WINDOW, DOOR, wayOut } from '../places.js';
import { DIALS, ORDER, TIERS, on, setTier } from '../dials.js';

const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8'), S = PLAN.sphere, off = (p) => Math.hypot(p[0] - S.x, p[1] - S.y, p[2] - S.z);
const areaOf = (P) => { let a = 0; for (let i = 0; i < P.length; i += 9) { const u = [0, 1, 2].map((k) => P[i + 3 + k] - P[i + k]), v = [0, 1, 2].map((k) => P[i + 6 + k] - P[i + k]); a += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return a; };

test('a floor, a wall, any triangle ends at the ball: nothing past it, and no more than a hair short of it', () => {
  let seed = 3; const R = (a, b) => { seed = seed * 16807 % 2147483647; return a + (b - a) * seed / 2147483647; }; let cut = 0;
  for (let n = 0; n < 4000; n++) { const c = [R(-14, 14), R(-1, 7), R(-14, 14)], t = Array.from({ length: 9 }, (_, i) => c[i % 3] + R(-1.5, 1.5)), out = []; clipTriangle(S, t, out);
    for (let i = 0; i < out.length; i += 3) assert.ok(off(out.slice(i, i + 3)) < S.r + 1e-6); if (out.length && areaOf(out) < areaOf(t) - 1e-9) cut++; }
  assert.ok(cut > 150, 'some were cut: ' + cut);
  // the hallway's floor, one great square: what is left is the disc, to within WITHIN of its edge
  const r = radiusAt(S, 0), out = []; clipTriangle(S, [-40, 0, -40, 40, 0, -40, 40, 0, 40], out); clipTriangle(S, [-40, 0, -40, 40, 0, 40, -40, 0, 40], out);
  const a = areaOf(out); assert.ok(a <= Math.PI * r * r && a >= Math.PI * (r - WITHIN) ** 2 - 1e-6, `${a} of ${Math.PI * r * r}`);
  // whole inside: as it was; whole outside, a big one that only goes round the ball included: gone
  const t = [0, 1, 0, 1, 1, 0, 0, 2, 0], same = []; clipTriangle(S, t, same); assert.deepEqual(same, t); const none = []; clipTriangle(S, [20, 0, 0, 21, 0, 0, 20, 1, 0], none); clipTriangle(S, [-90, 17, -90, 90, 17, -90, 0, 17, 90], none); assert.equal(none.length, 0);
});
test('a thing cut open has its open end closed at the ball, where it is solid and nowhere else', () => {
  const box = [10, 0, -1, 14, 2, 1], out = []; const n = faceOf(S, [{ box }], out); assert.ok(n > 100); let a = areaOf(out), lo = 9, hi = -9;
  for (let i = 0; i < out.length; i += 3) { const p = out.slice(i, i + 3); assert.ok(Math.abs(off(p) - S.r) < 1e-6); assert.ok(p[1] > -0.11 && p[1] < 2.11 && Math.abs(p[2]) < 1.11); lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
  assert.ok(a > 3.6 && a < 4.8, 'about 2 m by 2 m: ' + a); assert.ok(lo < 0.12 && hi > 1.88);
  assert.equal(faceOf(S, [{ box: [0, 0, 0, 1, 1, 1] }, { box: [20, 0, 0, 21, 1, 1] }], []), 0, 'whole, or gone: no face');
  const half = []; faceOf(S, [{ box, has: (x, y) => y < 1 }], half); assert.ok(areaOf(half) < a * 0.6);
  // (inside a shape: a box's twelve triangles)
  const P = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, 1, 1, 1, 0, 1, 1], ix = [0, 1, 2, 0, 2, 3, 4, 6, 5, 4, 7, 6, 0, 4, 5, 0, 5, 1, 3, 2, 6, 3, 6, 7, 0, 3, 7, 0, 7, 4, 1, 5, 6, 1, 6, 2], has = insideOf(P, ix, 0, 36);
  assert.ok(has(0.5, 0.5, 0.5) && has(0.02, 0.9, 0.1)); assert.ok(!has(1.5, 0.5, 0.5) && !has(-0.5, 0.5, 0.5) && !has(0.5, 1.2, 0.5));
});
test('the experiment: nothing until it is started, the change once, on a wholly white picture, however slow the frames', () => {
  for (const dt of [1 / 144, 1 / 60, 1 / 20, 0.4, 3]) {
    let swaps = 0, E; E = makeExperiment({ swap: () => { swaps++; assert.equal(E.white, 1); } });
    for (let i = 0; i < 50; i++) assert.equal(E.step(dt), 0); assert.equal(E.stage, 'before'); assert.equal(swaps, 0);
    assert.equal(E.start(), true); assert.equal(E.start(), false, 'once'); let after = -1, was = 0; const seen = [];
    for (let i = 0; i < 2000 && E.stage !== 'after'; i++) { const w = E.step(dt); seen.push(w); if (swaps && after < 0) { after = i; assert.equal(w, 1, 'white on the very frame'); } else if (after >= 0) assert.ok(w <= was + 1e-9, 'it only fades'); if (after >= 0 && i === after + 1) assert.ok(w > 0.99, 'and still white on the next, however slow: ' + w); was = w; }
    assert.equal(swaps, 1); assert.equal(E.stage, 'after'); assert.equal(E.step(dt), 0); assert.equal(E.start(), false);
    E.reset(); assert.equal(E.stage, 'before'); E.reset(true); assert.equal(E.stage, 'after'); assert.equal(E.white, 0); assert.equal(swaps, 1);
  }
  assert.ok(SLOW <= FLASH.hold); const { swap } = walkTimes(); for (let d = -0.2; d < 1; d += 0.01) assert.equal(flashAt(swap + d), whiteAt(swap + d - swap), 'the filmed walk\'s flash is the same');
});
test('the places: eight seats at the long table facing it, the way round to the window, the door and the way out over the edge', () => {
  const conf = PLAN.rooms.find((r) => r.id === 'conf'), control = PLAN.rooms.find((r) => r.id === 'control'), inRoom = (r, p) => p[0] > r.x[0] && p[0] < r.x[1] && p[2] > r.z[0] && p[2] < r.z[1];
  assert.equal(SEATS.length, 8); for (const s of SEATS) { assert.ok(inRoom(conf, s.at)); assert.equal(s.at[1], SEAT); assert.ok(Math.sin(s.heading) * (s.side === 'west' ? 1 : -1) > 0.7, 'within 45 degrees of the table (one stands askew): ' + s.heading); assert.ok(s.side === 'west' ? s.at[0] < 0 : s.at[0] > 0); }
  assert.ok(inRoom(conf, WAY[0])); assert.ok(inRoom(control, WAY.at(-1))); assert.deepEqual(WINDOW.at, WAY.at(-1)); assert.ok(Math.abs(Math.sin(WINDOW.heading)) < 1e-6 && Math.cos(WINDOW.heading) < 0, 'facing the machine'); for (const q of WINDOW.beside) assert.ok(inRoom(control, q));
  assert.ok(PLAN.doors.some((d) => d[3] === DOOR.id && d[0] === DOOR.at[0] && d[1] === DOOR.at[2])); const o = wayOut(S); assert.ok(kept(S, DOOR.at[0], 0, DOOR.at[2])); assert.ok(Math.abs(Math.hypot(o.edge[0] - S.x, o.edge[2] - S.z) - radiusAt(S, 0)) < 1e-3); assert.ok(!kept(S, ...o.path.at(-1))); assert.ok(Math.abs(radiusAt(S, 0) - 12.52) < 0.01);
});
test('the dials: holo-ui\'s shape, a step for each tier, whoever listens is told, and none of them touches the walls', () => {
  assert.deepEqual(TIERS, ['potato', 'normal', 'gaming']); assert.deepEqual([...ORDER].sort(), Object.keys(DIALS).sort());
  for (const [name, d] of Object.entries(DIALS)) { assert.equal(d.name, name); assert.ok(d.steps.length >= 2 && d.values.length === d.steps.length && d.about && d.label); assert.equal(d.tiers.length, 3); d.tiers.forEach((t, i) => assert.ok(d.steps[t] !== undefined && (!i || t >= d.tiers[i - 1]))); }
  const heard = []; on('labShade', (v, step) => heard.push([v, step])); DIALS.labShade.set(0); DIALS.labShade.set(0); DIALS.labShade.set(99); assert.deepEqual(heard.slice(1).map((h) => h[1]), [0, 2]); setTier('potato'); for (const d of Object.values(DIALS)) assert.equal(d.step, d.tiers[0]); setTier('normal');
  assert.ok(!/dials/.test(src('walk.js')) && !/dials/.test(src('clip.js')));
});
test('one wiring: the lab\'s own page builds nothing of the lab itself, and the piece takes the page\'s sun, exposure and camera', () => {
  const m = src('main.js'), l = src('lab.js'); assert.match(m, /await makeLab\(/); assert.ok(!/buildRoom\(|makeCutter\(|makeWorld\(|PMREMGenerator/.test(m)); assert.ok(!/new THREE\.WebGLRenderer|toneMappingExposure =/.test(l));
  // (all sums in the plan's metres: no shader of the lab reads the world's)
  for (const f of ['cut.js', 'daylight.js', 'emergency.js', 'world.js', 'footing.js']) assert.ok(!/\bmodelMatrix\b/.test(src(f)) && !/\bcameraPosition\b/.test(src(f)), f);
});
