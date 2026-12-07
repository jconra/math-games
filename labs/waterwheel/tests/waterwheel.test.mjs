// The water wheel's rules that need no screen (its pictures are checked by the rigs in the notes: every kind from
// several sides, the lab wide and phone-sized).
//   nice -n 10 node --test labs/waterwheel/tests/*.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settle, sizes, turning, bucketLayout, paddleLayout, jet, PRESETS, KINDS, TIERS, RIM_SHARE, water } from '../lib/rules.js';
import { buildAll, fitBudget, flatGround } from '../lib/build.js';
import { makeSim, bucketCells, area, clipBelow } from '../lib/sim.js';

const TAU = Math.PI * 2;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const kinds = Object.keys(KINDS);

test('settle keeps every number in its range and every choice one of its own', () => {
  const S = settle({ diameter: 99, buckets: 3.7, kind: 'sideways', stand: 'clouds', depth: 5 });
  assert.equal(S.diameter, 12); assert.equal(S.buckets, 8); assert.equal(S.kind, 'overshot'); assert.equal(S.stand, 'trestle');
  assert.ok(S.depth <= S.diameter * 0.2 + 1e-9, 'the rim depth stays inside the wheel');
});

test('buckets: the count asked for, evenly spaced round the wheel', () => {
  for (const n of [8, 30, 41, 96]) {
    const S = settle({ buckets: n }), B = bucketLayout(S);
    assert.equal(B.length, n);
    for (let i = 0; i < n; i++) assert.ok(Math.abs(wrap(B[(i + 1) % n].a - B[i].a) - TAU / n) < 1e-9, `even spacing, ${n} buckets`);
    const Z = sizes(S);
    for (const b of B) {
      const rs = Math.hypot(...b.sole), rl = Math.hypot(...b.lip);
      assert.ok(Math.abs(rs - Z.rIn) < 1e-9 && rl <= Z.R + 1e-9 && rl > Z.R - 0.01, 'each bucket runs from the sole to the rim');
    }
  }
  for (const k of ['farm', 'mill', 'breast']) {
    const S = settle(PRESETS[k].s), Z = sizes(S), pitch = TAU * Z.R / S.buckets;
    assert.ok(pitch > 0.25 && pitch < 0.55, `${k}: a bucket about every foot or so of rim (${pitch.toFixed(2)} m)`);
  }
});

test('buckets lean back against the turn, so the mouths face up on the side that goes down full', () => {
  for (const kind of ['overshot', 'breastshot']) for (const lean of [20, 45, 70]) {
    const S = settle({ kind, lean, buckets: 40 }), Z = sizes(S), B = bucketLayout(S, Z), step = TAU / S.buckets;
    for (const b of B) {
      const la = Math.atan2(b.lip[1], b.lip[0]), off = wrap(la - b.a);
      assert.ok(Math.sign(off) === -Z.spin, `${kind}: the lip trails the turn`);
      assert.ok(Math.abs(off) < step, `${kind} lean ${lean}: a lip never reaches past its neighbour's board`);
    }
    // on the side going down, at the level of the axle, the lip is higher than where it leaves the start board
    const down = -Z.spin;          // +1: the +x side goes down when the wheel turns clockwise (overshot)
    const b = B.reduce((best, c) => (Math.abs(wrap(c.a - (down > 0 ? 0 : Math.PI))) < Math.abs(wrap(best.a - (down > 0 ? 0 : Math.PI))) ? c : best));
    assert.ok(b.lip[1] > b.start[1], `${kind}: the bucket at axle height on the down side holds water`);
  }
});

test('the turning rule: rim speed a share of the water\'s, turns a minute from the size; a few to a dozen for real wheels', () => {
  for (const [k, p] of Object.entries(PRESETS)) {
    const S = settle(p.s), T = turning(S);
    assert.ok(Math.abs(T.rim - RIM_SHARE[S.kind] * T.driving) < 1e-9);
    assert.ok(Math.abs(T.rpm - 60 * T.rim / (Math.PI * S.diameter)) < 1e-9);
    assert.ok(T.rpm >= 2 && T.rpm <= 12, `${k}: ${T.rpm.toFixed(1)} turns a minute`);
  }
  // a bigger wheel turns slower; more water turns it faster
  const small = turning(settle({ diameter: 3 })).rpm, big = turning(settle({ diameter: 9 })).rpm;
  assert.ok(big < small, 'bigger is slower');
  for (const kind of kinds) assert.ok(turning(settle({ kind, flow: 1 })).rpm > turning(settle({ kind, flow: 0.1 })).rpm, kind + ': more water, faster');
  // an overshot wheel's water lands faster than it left the trough (it has fallen)
  const S = settle({ kind: 'overshot' }), J = jet(S);
  assert.ok(J.speed > water(S).speed && Math.hypot(J.x, J.y) < sizes(S).R, 'the sheet lands inside the rim');
});

test('the water in the buckets: in at the top, held on the side going down, out near the bottom; none on the side coming up', () => {
  for (const k of ['farm', 'mill']) {
    const S = settle(PRESETS[k].s), Z = sizes(S), sim = makeSim(S, Z);
    sim.settle(1.5);
    const bs = sim.buckets(), full = bs.filter((b) => b.fill > 0.02);
    assert.ok(full.length >= S.buckets / 6, `${k}: a good share of buckets hold water (${full.length})`);
    for (const b of full) assert.ok(Math.cos(b.angle) > -0.05, `${k}: water only on the side going down (bucket at ${(b.angle * 180 / Math.PI).toFixed(0)}°)`);
    const low = Math.min(...full.map((b) => Math.sin(b.angle)));
    assert.ok(low > -0.95 && low < 0, `${k}: the buckets empty before the bottom (lowest full at ${(Math.asin(low) * 180 / Math.PI).toFixed(0)}°)`);
    assert.ok(sim.spill.rate > sim.inflow * 0.5, 'what pours in pours out again at the bottom');
    assert.ok(sim.spill.y < 0 && sim.spill.x > 0, 'the spill leaves on the side going down, below the axle');
    for (const b of bs) assert.ok(b.fill <= 1 + 1e-9);
    // the water's surface in each bucket is level, inside the bucket
    for (const [x0, x1, h] of sim.surfaces()) assert.ok(x1 > x0 && Math.hypot((x0 + x1) / 2, h) < Z.R + 0.01);
  }
  // a breast wheel: the breast holds the water in until the bottom
  const S = settle(PRESETS.breast.s), sim = makeSim(S); sim.settle(1.5);
  const held = sim.buckets().filter((b) => b.fill > 0.02);
  assert.ok(held.length > 4 && held.every((b) => Math.cos(b.angle) < 0.15), 'breast wheel: water on the upstream side');
  assert.ok(Math.min(...held.map((b) => Math.sin(b.angle))) < -0.9, 'breast wheel: held down to the bottom');
  // an undershot wheel has no buckets to fill
  assert.equal(makeSim(settle(PRESETS.survivors.s)).cells.length, 0);
});

test('clipping an outline: the area below a line', () => {
  const sq = [[0, 0], [1, 0], [1, 1], [0, 1]];
  assert.ok(Math.abs(area(clipBelow(sq, 0.25)) - 0.25) < 1e-12 && area(clipBelow(sq, 2)) === 1 && area(clipBelow(sq, -1)) === 0);
  for (const c of bucketCells(settle({}))) assert.ok(c.full > 0.01, 'every bucket has room in it');
});

test('every wheel builds clean: whole numbers, corners on the picture, triangles that point somewhere', () => {
  for (const [k, p] of Object.entries(PRESETS)) for (const quality of Object.keys(TIERS)) {
    const b = buildAll({ ...p.s, quality });
    for (const g of [b.wheel, b.stand]) {
      assert.ok(g.idx.every((i) => i < g.vertices), k + ' index');
      assert.ok(g.pos.every(Number.isFinite) && g.nor.every(Number.isFinite), k + ' numbers');
      assert.ok(g.uv.every((v) => v >= -1e-6 && v <= 1 + 1e-6), k + ' picture places on the sheet');
    }
    assert.ok(b.water.idx.every((i) => i < b.water.pos.length / 3));
  }
  // every kind with every stand and arm style
  for (const kind of kinds) for (const stand of ['trestle', 'stone', 'logs']) for (const armStyle of ['compass', 'clasp']) for (const build of ['sawn', 'rough']) {
    const b = buildAll({ kind, stand, armStyle, build, axle: armStyle === 'clasp' ? 'wood' : 'iron' });
    assert.ok(b.wheel.triangles > 300 && b.stand.triangles > 50, `${kind} ${stand} ${armStyle} ${build}`);
  }
});

test('the arms reach the rim and the paddles stand past it; nothing of the wheel hangs below its stand\'s reach', () => {
  for (const [k, p] of Object.entries(PRESETS)) {
    const b = buildAll({ ...p.s, quality: 'gaming' }), { Z, S } = b;
    let rMax = 0, zMax = 0;
    for (let i = 0; i < b.wheel.pos.length; i += 3) { rMax = Math.max(rMax, Math.hypot(b.wheel.pos[i], b.wheel.pos[i + 1])); zMax = Math.max(zMax, Math.abs(b.wheel.pos[i + 2])); }
    assert.ok(rMax <= Z.R + Z.reach + 0.12, `${k}: nothing sticks out past the rim (${rMax.toFixed(2)} vs ${Z.R})`);
    assert.ok(rMax >= Z.R - 0.01, `${k}: the rim is there`);
    assert.ok(Math.abs(zMax - (Z.zb + Z.bearingLen / 2 + (Z.rough ? 0.3 : 0.06))) < 0.02, `${k}: the axle reaches through the bearings`);
    if (!Z.rough) assert.ok(Z.rIn + Z.dR * 0.62 > Z.rIn && Z.rIn + Z.dR * 0.62 < Z.R, 'the arms end on the rim');
    if (!KINDS[S.kind].buckets) for (const q of paddleLayout(S, Z)) assert.ok(q.r1 > Z.R, 'paddles past the rim');
  }
});

test('the stand reaches the ground; an overshot wheel clears the tail water, an undershot dips in', () => {
  for (const [k, p] of Object.entries(PRESETS)) {
    const S = settle(p.s), Z = sizes(S), ground = flatGround(Z), b = buildAll(S, { ground });
    let low = Infinity; for (let i = 1; i < b.stand.pos.length; i += 3) low = Math.min(low, b.stand.pos[i]);
    // (stone piers are laid in the page by the Stone Lab's wall maker: here, their feet and tops)
    for (const p of b.stand.piers || []) {
      low = Math.min(low, p.by);
      assert.ok(p.bx > p.tx && p.hzb > p.hz, k + ': the piers are wider at the foot');
      assert.ok(Math.abs(p.zc) - p.hzb > Z.sideOut + 0.05, k + ': the piers stand clear of the turning wheel');
      assert.ok(Math.abs(Math.abs(p.zc) - Z.zb) < p.hz, k + ': the bearing sits on its pier');
      assert.ok(p.top < Z.axleY - Z.journalR, k + ': the pier\'s top is under the bearing');
    }
    assert.ok(low <= 0.35, `${k}: the stand goes down to the ground (${low.toFixed(2)})`);
    const bottom = Z.axleY - Z.R - Z.reach;
    if (S.kind === 'overshot') assert.ok(bottom > 0.1, k + ' clears the water');
    if (S.kind === 'undershot') assert.ok(bottom < -0.1, k + ' dips into the stream');
    // the supports stand clear of the turning wheel
    assert.ok(Z.zb - 0.14 > Z.sideOut + 0.1, k + ': bearings outside the wheel');
  }
});

test('quality: potato < normal < gaming, and a triangle budget is met within 10%', () => {
  for (const [k, p] of Object.entries(PRESETS)) {
    const t = Object.keys(TIERS).map((quality) => buildAll({ ...p.s, quality }).triangles);
    assert.ok(t[0] < t[1] && t[1] <= t[2], `${k}: ${t.join(' < ')}`);
    const lo = t[0], hi = t[2];
    for (const f of [0.25, 0.5, 0.8]) {
      const budget = Math.round(lo + (hi - lo) * f), got = buildAll({ ...p.s, budget }).triangles;
      assert.ok(got <= budget && got >= budget * 0.9, `${k}: budget ${budget} gave ${got}`);
    }
  }
  assert.equal(fitBudget(PRESETS.mill.s, 100), 0, 'too small a budget: the fewest it can be');
  assert.equal(fitBudget(PRESETS.mill.s, 1e6), 1, 'a big budget: everything');
});
