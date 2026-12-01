// A STEEP STAIR WALKED AS IT LOOKS (src/stair.js: the Medic's crew-door airstair), tried by numbers on a stair made as
// the kit makes the Medic's (kit/ships/medic-built.js crewPanel: 60 degrees, treads 0.25 apart, each a wedge whose top
// runs 0.92 of the way to the next, a yellow nosing strip 2 mm over its front, two side rails, the panel under them),
// standing down along +x from a doorway's sill at x 0, 1.74 m up (the sill's frame standing out to x 0.12, as
// the Medic's stands 12 cm proud of its skin), its foot on
// the floor at x 1.03.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STAIR, stairPlates, stairMeets, stairEase, treadReach, overTreads, stepOff } from '../src/stair.js';

const DECK = 1.74, L = 2.02, ang = Math.asin(DECK / L), rise = 0.25, ds = rise / Math.sin(ang), run = rise / Math.tan(ang), Z0 = -0.4, Z1 = 0.4;
// (a point of the panel's inside face, u along it from the sill, w out of it, where it stands down)
const T0 = 0.06, at = (u, w) => [u * Math.cos(ang) + (w + T0) * Math.sin(ang), DECK - u * Math.sin(ang) + (w + T0) * Math.cos(ang)];   // (the panel 6 cm thick)
function medicStair() {
  const T = [], quad = (a, b, c, d) => T.push(...a, ...c, ...b, ...a, ...d, ...c);   // (wound to face up, as the kit winds them)
  const P = (u, w, z) => { const [x, y] = at(u, w); return [x, y, z]; };
  const tops = [];
  for (let u = ds * 0.5; u + ds < L - 0.02; u += ds) {
    const b = [u + Math.cos(ang) * run * 0.92, Math.sin(ang) * run * 0.92];
    // (its top, level: from the panel to its nosing; its front down to the next; the nosing's strip 2 mm over it)
    quad(P(u, 0, Z0), P(b[0], b[1], Z0), P(b[0], b[1], Z1), P(u, 0, Z1));
    quad(P(b[0], b[1], Z0), P(u + ds, 0, Z0), P(u + ds, 0, Z1), P(b[0], b[1], Z1));
    const n = [b[0] - Math.cos(ang) * 0.06, b[1] - Math.sin(ang) * 0.06];
    quad(P(n[0], n[1] + 0.002, Z0), P(b[0], b[1] + 0.002, Z0), P(b[0], b[1] + 0.002, Z1), P(n[0], n[1] + 0.002, Z1));
    tops.push(P(u, 0, 0)[1]);
  }
  // (the panel's inside face and the rails along its sides: slopes, no tread)
  quad(P(0, 0, Z0 - 0.05), P(L, 0, Z0 - 0.05), P(L, 0, Z1 + 0.05), P(0, 0, Z1 + 0.05));
  for (const z of [Z0 - 0.03, Z1 + 0.03]) quad(P(0, 0.07, z - 0.025), P(L, 0.07, z - 0.025), P(L, 0.07, z + 0.025), P(0, 0.07, z + 0.025));
  return { tris: T, tops };
}
const M = medicStair(), S = stairPlates(M.tris);
// (the floor under a point: the stair's laid plates, else the floor at 0)
const plateAt = (x, z) => { for (const t of S.treads) { const a = x * S.down[0] + z * S.down[1], c = x * -S.down[1] + z * S.down[0]; if (a >= t.from && a <= t.to && c >= t.c0 && c <= t.c1) return t.y; } return null; };

test('its treads found and laid: one plate each, at its own top, end to end down the stair with no gap', () => {
  assert.ok(S, 'a stair is found');
  assert.equal(S.treads.length, 6, 'six treads (as the Medic\'s)');
  assert.ok(S.down[0] > 0.999, 'down the stair: along +x');
  // (each at its tread's top, not its nosing's strip 2 mm over it; 0.25 apart; the first 0.40 off the floor)
  S.treads.forEach((t, i) => assert.ok(Math.abs(t.y - M.tops[i]) < 1e-4, `tread ${i}: ${t.y} at its top ${M.tops[i]}`));
  for (let i = 1; i < 6; i++) assert.ok(Math.abs(S.treads[i - 1].y - S.treads[i].y - rise) < 1e-4);
  assert.ok(Math.abs(S.treads[5].y - 0.395) < 0.01, 'its first step up off the floor ' + S.treads[5].y.toFixed(3));
  assert.ok(S.treads[5].y > 0.36 && S.treads[5].y < STAIR.up, 'more than anywhere else allows, within the stair\'s own');
  // (end to end: each plate starts where the one above it ends; across, the treads' own width)
  for (let i = 1; i < 6; i++) assert.ok(Math.abs(S.treads[i].from - S.treads[i - 1].to) < 1e-6, `plate ${i} meets plate ${i - 1}`);
  for (const t of S.treads) { assert.ok(Math.abs(t.c0 - Z0) < 1e-4 && Math.abs(t.c1 - Z1) < 1e-4, 'across: its width'); }
  // (the plates face up: two triangles a tread)
  assert.equal(S.plates.length, 6 * 2 * 9);
  for (let o = 0; o < S.plates.length; o += 9) {
    const p = S.plates, ux = p[o + 3] - p[o], uz = p[o + 5] - p[o + 2], vx = p[o + 6] - p[o], vz = p[o + 8] - p[o + 2];
    assert.ok(uz * vx - ux * vz > 0, 'faces up');
  }
  assert.equal(stairPlates([0, 0, 0, 1, 0, 1, 1, 0, 0]), null, 'one level face is no stair');
});

test('walked down its middle a centimetre at a time: the feet always on a tread\'s own top, within a few centimetres of one drawn', () => {
  // (the drawn treads' tops: where one is under the point within 4 cm along, its height)
  const drawn = [];
  for (let o = 0; o < M.tris.length; o += 9) { const T = M.tris; const ny = (T[o + 5] - T[o + 2]) * (T[o + 6] - T[o]) - (T[o + 3] - T[o]) * (T[o + 8] - T[o + 2]); if (Math.abs(T[o + 1] - T[o + 4]) < 1e-6 && Math.abs(T[o + 1] - T[o + 7]) < 1e-6 && ny !== 0) drawn.push([Math.min(T[o], T[o + 3], T[o + 6]), Math.max(T[o], T[o + 3], T[o + 6]), T[o + 1]]); }
  let most = 0, y = 0, steps = 0;
  for (let x = 1.2; x > -0.05; x -= 0.01) {
    const f = plateAt(x, 0) ?? (x > 0.12 ? 0 : DECK);
    if (f > y) { assert.ok(f - y <= STAIR.up, `a step up ${(f - y).toFixed(3)} at x ${x.toFixed(2)}`); steps++; }
    y = f;
    if (y === 0 || x < 0.12) continue;   // (on the floor, or on the sill)
    const near = drawn.filter((d) => x >= d[0] - 0.04 && x <= d[1] + 0.04 && d[2] <= y + 0.01).map((d) => Math.abs(d[2] - y));
    const off = near.length ? Math.min(...near) : Infinity;
    most = Math.max(most, off);
  }
  assert.ok(most < 0.03, 'the feet within 3 cm of a drawn tread: most ' + most.toFixed(4));
  assert.equal(steps, 7, 'seven steps up: its six treads, then the sill');
});

test('a body meets it as a solid stair, its top the treads, slim along it: on it, in it, beside it, under it, at its foot', () => {
  const r = 0.28, mid = (i) => (S.treads[i].from + S.treads[i].to) / 2, t = S.treads;
  // (on it: feet on a tread, anywhere along its plate and across its width; a body as slim as in a cabin there)
  for (let i = 0; i < 6; i++) assert.equal(stairMeets(S, mid(i), t[i].y, 0, r), 2, 'on tread ' + i);
  assert.equal(stairMeets(S, mid(2), t[2].y, Z1 - 0.01, r), 2, 'on its edge');
  // (its next treads ahead, 0.14 m on and 0.25 up: not in her way, she is slim along it)
  assert.equal(stairMeets(S, t[3].from + 0.01, t[3].y, 0, r), 2, 'at the back of a tread, the next one up a few cm ahead');
  // (in it: feet under its top anywhere over its treads; under its higher treads on the floor; walked into from beside)
  assert.equal(stairMeets(S, mid(2), t[2].y - 0.1, 0, r), 1, 'feet in a tread');
  assert.equal(stairMeets(S, mid(1), 0, 0, r), 1, 'on the floor under it');
  assert.equal(stairMeets(S, mid(1), 0, Z1 + r, r), 1, 'beside it on the floor, her body against its side');
  assert.equal(stairMeets(S, mid(4), 0, Z0 - r + 0.01, r), 1, 'beside its lowest treads, touching');
  // (beside it, clear of it: nothing; over its far side's edge in thin air: nothing to stand on, the floor's business)
  assert.equal(stairMeets(S, mid(1), 0, Z1 + STAIR.side + r + 0.01, r), 0, 'beside it, clear');
  assert.equal(stairMeets(S, mid(2), t[2].y, Z1 + 0.1, 0.15), 0, 'over thin air beside a tread: not on it (no floor there: walls.js)');
  // (at its foot, past its lowest tread, and up at the sill: not its business)
  assert.equal(stairMeets(S, t[5].to + 0.05, 0, 0, r), 0, 'at its foot');
  assert.equal(stairMeets(S, -0.2, DECK, 0, r), 0, 'on the sill');
});

test('walked up at a slant: eased onto it at its foot, only when walking up it and near it', () => {
  const foot = S.treads[5].to + 0.2, up = [-0.05, 0];
  // (past its end at its foot, walking up it: toward its middle; either side)
  assert.deepEqual(stairEase(S, foot, 0, Z1 + 0.2, ...up).map((v) => +v.toFixed(6)), [0, -1]);
  assert.deepEqual(stairEase(S, foot, 0, Z0 - 0.3, ...up).map((v) => +v.toFixed(6)), [0, 1]);
  // (a slant within the cones: stopped by it, 69 degrees; walking on, 32 degrees)
  const slant = (deg) => [-Math.cos(deg * Math.PI / 180) * 0.05, Math.sin(deg * Math.PI / 180) * 0.05];
  assert.ok(stairEase(S, foot, 0, Z1 + 0.2, ...slant(26)));
  assert.equal(stairEase(S, foot, 0, Z1 + 0.2, ...slant(40), STAIR.ease.aim), null, 'walking on at 40 degrees: past it');
  assert.ok(stairEase(S, foot, 0, Z1 + 0.2, ...slant(40), STAIR.ease.up), 'stopped by it at 40 degrees: eased');
  // (not: on its middle already; walking away from it or along its foot; too far beside it or out from its foot; up on it)
  assert.equal(stairEase(S, foot, 0, 0, ...up), null);
  assert.equal(stairEase(S, foot, 0, Z1 + 0.2, 0.05, 0), null, 'walking away');
  assert.equal(stairEase(S, foot, 0, Z1 + 0.2, 0, -0.05), null, 'along its foot');
  assert.equal(stairEase(S, foot, 0, Z1 + STAIR.ease.past + 0.05, ...up), null, 'too far beside it');
  assert.equal(stairEase(S, S.treads[5].to + STAIR.ease.foot + 0.05, 0, Z1 + 0.2, ...up), null, 'too far out from its foot');
  assert.equal(stairEase(S, (S.treads[3].from + S.treads[3].to) / 2, S.treads[3].y, Z1 + 0.05, ...up), null, 'up on it');
});

// (MEDIC 1 round three) THE FIRST TREAD IN REACH: a step from the ground at its foot onto it, as walls.js would take one
// (a step's own 0.36, and the stair's lift up to STAIR.up onto its treads), the ground there `g` under where it stands
test('its first tread a step from the ground at its foot: in reach on level ground, out of reach with the ground 6 cm low', () => {
  const first = S.treads[5].y, ground = (g) => ({ first, over: (x, z) => overTreads(S, x, z), stepUp: 0.36, stepDown: 0.5,
    floorAt: (x, z, top, drop, lift) => { const p = plateAt(x, z), k = lift > 0 ? STAIR.up - 0.36 : 0; return p !== null && p <= top + k && p >= top - drop ? p : g <= top && g >= top - drop ? g : null; } });
  // (from the ground just past its foot, the next steps along its middle up it)
  const ahead = [0.05, 0.1, 0.15, 0.2].map((d) => [S.treads[5].to + 0.1 - d, 0]);
  for (const g of [0, -0.02, -0.04, -0.05]) assert.equal(treadReach(ground(g), { y: g }, ahead), true, `ground ${g}: in reach`);
  for (const g of [-0.06, -0.08, -0.2]) assert.equal(treadReach(ground(g), { y: g }, ahead), false, `ground ${g}: out of reach`);
  // (on its treads already; or walking by, not onto it: never held)
  assert.equal(treadReach(ground(-0.2), { y: S.treads[3].y }, ahead), true, 'on its treads');
  assert.equal(treadReach(ground(-0.2), { y: -0.2 }, [[S.treads[5].to + 0.5, 1.5], [S.treads[5].to + 0.5, 1.6]]), true, 'walking by beside it');
  // (only the next step counts: the treads further up are never a step from the ground)
  assert.equal(treadReach(ground(0), { y: 0 }, [[(S.treads[5].from + S.treads[5].to) / 2, 0], [(S.treads[3].from + S.treads[3].to) / 2, 0]]), true, 'the next step onto its first tread, then higher ones');
  // (over a tread a little inside its ends; its very edge is the ground's)
  assert.equal(overTreads(S, S.treads[5].to - 0.001, 0), false); assert.equal(overTreads(S, S.treads[5].to - 0.03, 0), true);
  assert.equal(overTreads(S, (S.treads[5].from + S.treads[5].to) / 2, Z1 + 0.05), false, 'beside it');
});

test('off its patch at an easy pace (the hangar\'s way): out past its nearer side, or past its far end if nearer; never toward the ship', () => {
  // (a patch 0.35 m round the stair: along +x from the hull at x -0.3 to its foot's end at 1.35; z -0.75 .. 0.75)
  const F = [-0.3, -0.75, 1.35, 0.75], out = [1, 0], on = (p) => p.x > F[0] && p.x < F[2] && p.z > F[1] && p.z < F[3];
  const walk = (x, z) => { const p = { x, z }, path = [[x, z]]; for (let i = 0; i < 600 && on(p); i++) { stepOff(F, out, p, 1 / 60); path.push([p.x, p.z]); } return { p, path }; };
  // (under its middle near the hull: out past the nearer side; near its foot: out past its far end)
  let r = walk(0.3, 0.2); assert.ok(!on(r.p) && r.p.z >= 0.75 && Math.abs(r.p.x - 0.3) < 1e-9, 'past its nearer side: ' + JSON.stringify(r.p));
  r = walk(0.3, -0.2); assert.ok(!on(r.p) && r.p.z <= -0.75, 'past its other side');
  r = walk(1.2, 0.05); assert.ok(!on(r.p) && r.p.x >= 1.35 && Math.abs(r.p.z - 0.05) < 1e-9, 'past its far end: ' + JSON.stringify(r.p));
  // (never toward the ship, never faster than the pace)
  for (const [x, z] of [[-0.2, 0], [0.1, 0.7], [1.0, -0.1], [0.6, 0]]) {
    const w = walk(x, z);
    for (let i = 1; i < w.path.length; i++) {
      assert.ok(w.path[i][0] >= w.path[i - 1][0] - 1e-9, `from ${x},${z}: never toward the ship`);
      assert.ok(Math.hypot(w.path[i][0] - w.path[i - 1][0], w.path[i][1] - w.path[i - 1][1]) <= 1.4 / 60 + 1e-9, 'at an easy pace');
    }
    assert.ok(!on(w.p), `from ${x},${z}: off it in ${w.path.length - 1} steps`);
  }
});
