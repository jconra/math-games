// THE WATER WHEEL'S SHAPES, from the numbers: the turning wheel (one mesh), what it stands on with its trough (one mesh),
// and the water's painted cards (one mesh; the water in the buckets and the spill under them are sim.js, one more).
// Plain arrays (geo.js), no three.js. Every piece is a board, a beam, a curved felloe, a pole or an iron part, laid
// where a millwright would put it; the picture places point into the one atlas (atlas.js).
//   buildAll(settings, { ground, detail })  ->  { S, Z, k, wheel, stand, water, triangles }
//   fitBudget(settings, triangles, { ground }) -> the detail (0..1) whose triangles come nearest under the budget
import { Geo, V, rng } from './geo.js';
import { settle, sizes, knobs, bucketLayout, paddleLayout, jet, water, TIERS } from './rules.js';
import { BOARDS, BOARD_SETS, ENDS, IRON, ROPE, BARK, STONE } from './atlas.js';

const TAU = Math.PI * 2, X = [1, 0, 0], Y = [0, 1, 0], Z3 = [0, 0, 1];
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const pick = (r, set) => () => BOARDS[BOARD_SETS[set][Math.floor(r() * BOARD_SETS[set].length)]];
const endOf = (r) => ENDS[Math.floor(r() * 4)];

// the ground a game stands the wheel on, if it gives none: banks either side of a channel under the wheel
export function flatGround(Z) { return (x, z) => (Math.abs(z) > Z.hw + 0.7 ? 0.35 : -0.7); }

// ── THE WHEEL (its own frame: the axle's middle at 0, 0, 0; it turns about z) ─────────────────────────────────────────
export function buildWheel(S, Z, k, r) {
  const R = Z.R;
  // wet toward the rim; moss and weed on the rim's outer edge (the wheel turns through the water all round)
  const g = new Geo((p) => { const rr = Math.hypot(p[0], p[1]) / R; return [ss(0.25, 0.92, rr), ss(0.82, 1.0, rr) * (0.55 + 0.45 * Math.min(1, Math.abs(p[2]) / Z.hw))]; });
  const wood = pick(r, Z.rough ? 'rough' : 'sawn'), timber = pick(r, Z.rough ? 'rough' : 'timber');
  const bolts = [];                      // [priority, middle, facing, along]
  const sides = [-1, 1], n = S.arms;
  const at2 = (a, rr, z) => [Math.cos(a) * rr, Math.sin(a) * rr, z];
  const ur = (a) => [Math.cos(a), Math.sin(a), 0], ut = (a) => [-Math.sin(a), Math.cos(a), 0];
  const ironOn = !Z.rough && S.iron !== 'none';

  if (!Z.rough) {
    // the rims (shrouds): each a ring of curved felloes, in two layers with the joints staggered
    const nf = S.felloes, L = S.layers === 2 && k.layers2 ? 2 : 1, lt = Z.ts / L, per = Math.max(2, Math.ceil(k.around / nf));
    const gap = 0.004 / R, step = TAU / nf;
    for (const sg of sides) for (let l = 0; l < L; l++) {
      const zo = Z.hw - l * lt, zi = zo - lt, z0 = sg > 0 ? zi : -zo, z1 = sg > 0 ? zo : -zi;
      // (the faces where the two layers touch are left out: through a joint you see a dark slit)
      const skip = L === 2 ? [l === 0 ? (sg > 0 ? '-z' : '+z') : (sg > 0 ? '+z' : '-z')] : [];
      for (let f = 0; f < nf; f++) g.arc(z0, z1, Z.rIn, R, l * step / 2 + f * step + gap / 2, l * step / 2 + (f + 1) * step - gap / 2, per, { slot: timber(), end: endOf(r), r, skip });
    }
    const zIn = Z.hw - Z.ts - 0.002;     // the inside faces of the rims, where the buckets end
    if (Z.K.buckets) {
      // the sole (the inner ring of boards across the wheel) and the buckets, two boards each
      const B = bucketLayout(S, Z), nb = B.length, bt = Z.boardT, half = Math.PI / nb;
      for (let i = 0; i < nb; i++) {
        const am = B[i].a + half, rc = Z.rIn * Math.cos(half) - bt / 2;
        g.box(at2(am, rc, 0), Z3, ut(am), ur(am), Z.hw, Z.rIn * Math.sin(half) - 0.0015, bt / 2, { slot: wood(), end: endOf(r), r });
        const s0 = [...B[i].sole.map((v) => v * (Z.rIn - bt * 0.5) / Z.rIn), 0], s1 = [...B[i].start, 0], s2 = [...B[i].lip, 0];
        g.plank(s0, s1, Z3, zIn, bt, { slot: wood(), r, skip: ['+x', '-x'] }, bt * 0.5);
        g.plank(s1, s2, Z3, zIn, bt, { slot: wood(), r, skip: ['+x', '-x'] }, bt * 0.5);
      }
    } else {
      // the paddles (floats): straight boards between the rims, standing out past them
      const lean = S.lean * Math.PI / 180 * -Z.spin;
      for (const p of paddleLayout(S, Z)) {
        const a0 = at2(p.a, p.r0, 0), d = ur(p.a + lean);
        g.plank(a0, V.at(a0, d, p.r1 - p.r0), Z3, zIn, 0.045, { slot: wood(), r, skip: ['+x', '-x'] });
      }
    }
    // the arms, on the outside faces of the rims: compass arms from a hub, or clasp arms (pairs of beams gripping the
    // axle in a square, the old way with a wooden axle)
    const rEnd = Z.rIn + Z.dR * 0.62, clasp = S.armStyle === 'clasp' && n >= 6 && n % 2 === 0;
    for (const sg of sides) {
      const zc = sg * (Z.hw + Z.armT / 2 + 0.001), zf = sg * (Z.hw + Z.armT + 0.001);
      if (!clasp) {
        for (let j = 0; j < n; j++) {
          const a = j * TAU / n, r0 = Z.hubR * 0.8;
          g.box(at2(a, (r0 + rEnd) / 2, zc), ur(a), ut(a), Z3, (rEnd - r0) / 2, Z.armW / 2, Z.armT / 2, { slot: timber(), end: endOf(r), r, skip: ['-x'] });
          bolts.push([0, at2(a, rEnd - Z.armW * 0.55, zf), [0, 0, sg], ur(a)], [0, at2(a, Z.rIn + Z.dR * 0.12, zf), [0, 0, sg], ur(a)]);
        }
      } else {
        const kb = n / 2, ap = Z.axleR * Math.cos(Math.PI / 8) + Z.armW / 2, half = Math.sqrt(rEnd * rEnd - ap * ap);
        for (let m = 0; m < kb; m++) {
          const b = m * TAU / kb, nrm = ur(b), dir = ut(b), lift = m % 2 ? 0.016 * sg : 0;
          g.box([nrm[0] * ap, nrm[1] * ap, zc + lift], dir, nrm, Z3, half, Z.armW / 2, Z.armT / 2, { slot: timber(), end: endOf(r), r });
          for (const e of [-1, 1]) { const tip = V.at([nrm[0] * ap, nrm[1] * ap, zf + lift], dir, e * (half - Z.armW * 0.55)); bolts.push([0, tip, [0, 0, sg], dir]); bolts.push([0, V.at(tip, dir, -e * Z.dR * 0.5), [0, 0, sg], dir]); }
        }
      }
      // the hub (compass arms): an eight-sided block on the axle with iron bands, or an iron boss on an iron axle
      if (!clasp) {
        const z0 = sg * (Z.hw - 0.05), z1 = sg * (Z.hw + Z.armT + 0.07);
        if (S.axle === 'wood') {
          g.prism([0, 0, z0], [0, 0, z1], Z.hubR, Z.hubR, 8, { slot: timber(), end: endOf(r), r, flat: true, up: X, turn: Math.PI / 8 });
          if (ironOn) for (const t of [0.12, 0.88]) { const zc2 = z0 + (z1 - z0) * t; g.prism([0, 0, zc2 - 0.02], [0, 0, zc2 + 0.02], Z.hubR * 1.035, Z.hubR * 1.035, 8, { slot: IRON, r, flat: true, up: X, turn: Math.PI / 8 }); }
          for (let j = 0; j < n; j++) { const a = (j + 0.5) * TAU / n; bolts.push([1, at2(a, Z.hubR * 0.62, z1), [0, 0, sg], ur(a)]); }
        } else {
          g.prism([0, 0, z0], [0, 0, z1], Z.hubR, Z.hubR * 0.92, k.sides + 4, { slot: IRON, r, up: X });
          for (let j = 0; j < n; j++) { const a = (j + 0.5) * TAU / n; bolts.push([1, at2(a, Z.hubR * 0.7, z1), [0, 0, sg], ur(a)]); }
        }
      }
    }
    // iron on the rim joints the arms don't cover: a strap and its bolts, or just bolts
    if (ironOn) {
      const covered = (a) => !clasp && [...Array(n).keys()].some((j) => Math.abs(Math.atan2(Math.sin(a - j * TAU / n), Math.cos(a - j * TAU / n))) < 0.03);
      for (const sg of sides) for (let f = 0; f < nf; f++) {
        const a = f * step; if (covered(a)) continue;
        const rm = Z.rIn + Z.dR / 2;
        if (S.iron === 'straps' && k.straps) {
          g.box(at2(a, rm, sg * (Z.hw + 0.004)), ut(a), ur(a), Z3, Math.min(0.17, Z.dR * 0.6), Z.dR * 0.2, 0.004, { slot: IRON, r });
          for (const e of [-1, 1]) bolts.push([2, V.at(at2(a, rm, sg * (Z.hw + 0.008)), ut(a), e * Math.min(0.11, Z.dR * 0.4)), [0, 0, sg], ut(a)]);
        } else for (const e of [-1, 1]) for (const q of [0.3, 0.7]) bolts.push([2, V.at(at2(a, Z.rIn + Z.dR * q, sg * (Z.hw + 0.001)), ut(a), e * 0.06), [0, 0, sg], ut(a)]);
      }
    }
    // the axle: a hewn eight-sided timber with iron bands and iron gudgeons in its ends turning in the bearings, or an
    // iron shaft right through
    const zj = Z.zb + Z.bearingLen / 2 + 0.06;
    if (S.axle === 'wood') {
      const zs = Z.zb - Z.bearingLen / 2 - 0.05;
      g.prism([0, 0, -zs], [0, 0, zs], Z.axleR, Z.axleR, 8, { slot: timber(), end: endOf(r), r, flat: true, up: X, turn: -Math.PI / 8 });
      if (S.iron !== 'none') for (const sg of sides) for (const zz of [zs - 0.05, zs - 0.2]) g.prism([0, 0, sg * (zz - 0.025)], [0, 0, sg * (zz + 0.025)], Z.axleR * 1.045, Z.axleR * 1.045, 8, { slot: IRON, r, flat: true, up: X, turn: -Math.PI / 8 });
      for (const sg of sides) g.prism([0, 0, sg * (zs - 0.12)], [0, 0, sg * zj], Z.journalR, Z.journalR, k.sides, { slot: IRON, r, up: X, caps: [false, true] });
    } else {
      g.prism([0, 0, -zj], [0, 0, zj], Z.axleR, Z.axleR, k.sides + 2, { slot: IRON, r, up: X });
    }
  } else {
    // ── a rough wheel: poles with the bark on, split planks, rope at every joint ──
    const nf = n, rm = R - Z.dR * 0.5, pr = Z.poleR, ar = Z.armW * 0.45, step = TAU / nf, sRim = k.sidesAt(-2.4), sArm = k.sidesAt(-1.6), sRope = k.sidesAt(-2.8), sHub = k.sidesAt(0.3);
    const polyR = (a) => { const t = ((a % step) + step) % step - step / 2; return rm * Math.cos(step / 2) / Math.cos(t); };
    for (const sg of sides) {
      const zr = sg * (Z.hw - pr), za = sg * (Z.hw + ar * 0.8);
      for (let j = 0; j < nf; j++) {
        const A = at2(j * step, rm, 0), B = at2((j + 1) * step, rm, 0), d = V.sub(B, A), zz = zr + (j % 2 ? 0.35 : -0.35) * pr;
        g.prism(V.at([A[0], A[1], zz], d, -0.09), V.at([B[0], B[1], zz], d, 0.09), pr, pr * 0.88, sRim, { slot: BARK, end: endOf(r), r, up: Z3, turn: r() * 6 });
        const a = j * step;
        g.prism(at2(a, Z.hubR * 0.85, za), at2(a, rm + pr * 1.8, za), ar, ar * 0.8, sArm, { slot: BARK, end: endOf(r), r, up: Z3, turn: r() * 6 });
        // the lashing round the arm and the rim where they cross
        g.prism(at2(a, rm, zr - sg * pr * 1.25), at2(a, rm, za + sg * ar * 1.1), (pr + ar) * 0.72, (pr + ar) * 0.72, sRope, { slot: ROPE, r, up: X, turn: a });
      }
      g.prism([0, 0, sg * (Z.hw - 0.05)], [0, 0, sg * (Z.hw + 2 * ar + 0.05)], Z.hubR, Z.hubR, sHub, { slot: BARK, end: endOf(r), r, up: X });
    }
    const lean = S.lean * Math.PI / 180 * -Z.spin;
    for (const p of paddleLayout(S, Z)) {
      const a0 = at2(p.a, polyR(p.a) - pr * 0.4, 0);
      g.plank(a0, V.at(a0, ur(p.a + lean), Z.R + Z.reach - polyR(p.a) + pr * 0.4), Z3, Z.hw - pr, 0.05, { slot: wood(), end: endOf(r), r });
    }
    const zl = Z.zb + Z.bearingLen / 2 + 0.3;
    g.prism([0, 0, -zl], [0, 0, zl], Z.axleR, Z.axleR, k.sidesAt(0.8), { slot: BARK, end: endOf(r), r, up: X });
  }

  // the bolt heads: square, as they were; the most-seen first, as many as the detail allows
  bolts.sort((a, b) => a[0] - b[0]);
  const nbolt = Math.round(bolts.length * k.bolts);
  for (let i = 0; i < nbolt; i++) {
    const [, c, nrm, along] = bolts[i], s = 0.017 + 0.0015 * Z.D;
    g.box(V.at(c, nrm, 0.007), along, V.cross(nrm, along), nrm, s, s, 0.007, { slot: IRON, r, skip: ['-z'] });
  }
  return g;
}

// ── WHAT IT STANDS ON (the group's frame: the axle at 0, axleY, 0; the tail water's surface at y = 0) ────────────────
export function buildStand(S, Z, k, r, ground) {
  const R = Z.R, D = Z.D;
  const g = new Geo((p) => {
    const y = p[1], near = Math.abs(p[0]) < R + 0.5 && y < Z.axleY + R * 0.3 ? 0.35 : 0;
    return [Math.max(ss(1.7, -0.05, y), near), ss(1.0, -0.1, y) * 0.9];
  });
  const timber = pick(r, Z.rough ? 'rough' : 'timber'), wood = pick(r, Z.rough ? 'rough' : 'sawn');
  const sides = [-1, 1], capTop = Z.axleY - Z.journalR - 0.1;
  const bolts = [];
  let outer = Z.zb + 0.25;                // how far out along the axle the stand reaches (the trough's head frame stands past it)

  const bearing = (zc) => {
    g.box([0, (capTop + Z.axleY + 0.01) / 2, zc], X, Y, Z3, 0.2 + Z.journalR, (Z.axleY + 0.01 - capTop) / 2, Z.bearingLen / 2, { slot: timber(), end: endOf(r), r });
    if (S.iron !== 'none') {
      const h = Z.journalR + 0.035;
      g.box([0, Z.axleY + 0.01 + h / 2, zc], X, Y, Z3, Z.journalR + 0.07, h / 2, Z.bearingLen * 0.3, { slot: IRON, r, skip: ['-y'] });
      for (const e of [-1, 1]) bolts.push([V.at([0, Z.axleY + 0.01 + h, zc], X, e * (Z.journalR + 0.04)), Y, X]);
    }
  };

  if (S.stand === 'trestle') {
    const T = 0.12 + 0.012 * D, capH = 0.15 + 0.012 * D, capHalf = 0.42 + 0.03 * D, spread = 0.3 * capTop + 0.45;
    for (const sg of sides) {
      const zc = sg * Z.zb, gl = ground(-spread, zc), gr = ground(spread, zc), gm = ground(0, zc);
      const sillTop = Math.max(gl, gr) + T * 0.7, sillBot = Math.min(gl, gr, gm) - 0.12;
      g.box([0, (sillTop + sillBot) / 2, zc], X, Y, Z3, spread + 0.35, (sillTop - sillBot) / 2, T * 0.6, { slot: timber(), end: endOf(r), r });
      const topY = capTop - capH, lean = capHalf * 0.45;
      for (const sx of [-1, 1]) g.beam([sx * spread, sillTop - 0.03, zc], [sx * lean, topY + 0.03, zc], Z3, T, T, { slot: timber(), end: endOf(r), r }, T * 0.35);
      g.box([0, capTop - capH / 2, zc], X, Y, Z3, capHalf, capH / 2, T * 0.65, { slot: timber(), end: endOf(r), r });
      // a tie across the legs on the outside, and two struts out along the axle's line against the wheel's sway
      const ym = sillTop + (topY - sillTop) * 0.45, xm = spread + (lean - spread) * 0.45;
      g.box([0, ym, zc + sg * (T / 2 + 0.03)], X, Y, Z3, xm + 0.14, 0.08, 0.03, { slot: wood(), end: endOf(r), r });
      const sfoot = [0, ground(0, zc + sg * (0.9 + 0.12 * D)) - 0.05, zc + sg * (0.9 + 0.12 * D)];
      g.beam(sfoot, [0, topY - 0.25, zc + sg * T * 0.5], X, T * 0.8, T * 0.8, { slot: timber(), end: endOf(r), r }, 0.03);
      g.box([0, sfoot[1], sfoot[2]], Z3, Y, X, 0.3, 0.1, 0.25, { slot: timber(), end: endOf(r), r });
      outer = Math.max(outer, Z.zb + 1.2 + 0.12 * D);
      bearing(zc);
    }
  } else if (S.stand === 'stone') {
    const hz = 0.36 + 0.02 * D, hzb = hz + 0.06, bx = 0.55 + 0.12 * D, tx = 0.45 + 0.09 * D, topY = capTop - 0.16;
    for (const sg of sides) {
      const zc = sg * (Z.sideOut + 0.08 + hzb);
      let by = Infinity; for (const x of [-bx, 0, bx]) for (const z of [zc - hzb, zc + hzb]) by = Math.min(by, ground(x, z));
      by -= 0.5;
      const c = (sx, top, sz) => [sx * (top ? tx : bx), top ? topY : by, zc + sz * (top ? hz : hzb)];
      const H = topY - by;
      // four battered faces and the top, laid in courses
      g.tiled(c(-1, 0, 1), c(1, 0, 1), c(1, 1, 1), c(-1, 1, 1), 2 * bx, H, [0, 0.03, 1], STONE, r);
      g.tiled(c(1, 0, -1), c(-1, 0, -1), c(-1, 1, -1), c(1, 1, -1), 2 * bx, H, [0, 0.03, -1], STONE, r);
      g.tiled(c(1, 0, 1), c(1, 0, -1), c(1, 1, -1), c(1, 1, 1), 2 * hzb, H, [1, 0.05, 0], STONE, r);
      g.tiled(c(-1, 0, -1), c(-1, 0, 1), c(-1, 1, 1), c(-1, 1, -1), 2 * hzb, H, [-1, 0.05, 0], STONE, r);
      g.tiled(c(-1, 1, -1), c(1, 1, -1), c(1, 1, 1), c(-1, 1, 1), 2 * tx, 2 * hz, Y, STONE, r);
      g.box([0, topY + 0.08, zc], X, Y, Z3, tx * 0.85, 0.08, hz, { slot: timber(), end: endOf(r), r });
      outer = Math.max(outer, Math.abs(zc) + hzb);
      bearing(sg * Z.zb);
    }
  } else {
    // forked logs: two poles crossed under each end of the axle, lashed, and a third raking out along the axle's line
    const pr = 0.07 + 0.01 * D, sidesN = k.sidesAt(-1.2), sTie = k.sidesAt(-2.2);
    for (const sg of sides) {
      const zc = sg * Z.zb, spread = 0.45 * Z.axleY + 0.4, gy = ground(0, zc);
      let h = 0.3;
      for (let it = 0; it < 4; it++) { const beta = Math.atan(spread / Math.max(0.2, Z.axleY - h - gy)); h = (Z.axleR + pr) / Math.sin(beta); }
      const C = [0, Z.axleY - h, zc];
      for (const sx of [-1, 1]) {
        const off = sx * pr * 0.95, F = [sx * spread, ground(sx * spread, zc) - 0.15, zc + off], Cz = [C[0], C[1], zc + off];
        const d = V.norm(V.sub(Cz, F));
        g.prism(F, V.at(Cz, d, 0.4 + Z.axleR), pr * 1.08, pr * 0.85, sidesN, { slot: BARK, end: endOf(r), r, up: Z3, turn: r() * 6 });
      }
      g.prism(V.at(C, Z3, -2.4 * pr), V.at(C, Z3, 2.4 * pr), pr * 1.45, pr * 1.45, sTie, { slot: ROPE, r, up: X });
      const foot = [0, ground(0, zc + sg * (0.9 + 0.15 * D)) - 0.15, zc + sg * (0.9 + 0.15 * D)];
      g.prism(foot, V.at(C, Z3, sg * pr * 2), pr, pr * 0.85, sidesN, { slot: BARK, end: endOf(r), r, up: X, turn: r() * 6 });
      outer = Math.max(outer, Math.abs(foot[2]) + 0.2);
    }
  }

  // the trough (flume) on its trestles, bringing the water to an overshot or breast wheel
  if (Z.flumeOn) {
    const x1 = Z.xEnd, x0 = x1 - S.flumeLength, yF = Z.yFloor, ft = 0.05, wh = 0.38, wt = 0.05, fw = Z.fw;
    const lengths = (xa, xb, shift) => { const out = []; let x = xa; let first = true; while (x < xb - 0.01) { const L = first && shift ? shift : 3.6; out.push([x, Math.min(xb, x + L)]); x += L; first = false; } return out; };
    g.fixed = [0.75, 0.4];
    const across = 3, bw = (fw + 2 * wt) / across;
    for (let i = 0; i < across; i++) {
      const zc = -(fw / 2 + wt) + bw * (i + 0.5);
      for (const [xa, xb] of lengths(x0, x1, [0, 1.3, 2.4][i])) g.box([(xa + xb) / 2, yF - ft / 2, zc], X, Z3, Y, (xb - xa) / 2 - 0.003, bw / 2 - 0.002, ft / 2, { slot: wood(), end: endOf(r), r });
    }
    for (const sz of [-1, 1]) for (let j = 0; j < 2; j++) {
      for (const [xa, xb] of lengths(x0, x1, j ? 1.8 : (sz > 0 ? 0.9 : 0))) g.box([(xa + xb) / 2, yF + (j + 0.5) * wh / 2, sz * (fw / 2 + wt / 2)], X, Y, Z3, (xb - xa) / 2 - 0.003, wh / 4 - 0.002, wt / 2, { slot: wood(), end: endOf(r), r });
    }
    g.fixed = null;
    const yb = yF - ft - 0.1;
    if (k.yokes) for (let x = x0 + 0.5; x < x1 - 0.15; x += 1.2) {
      g.box([x, yF - ft - 0.05, 0], Z3, X, Y, fw / 2 + wt + 0.1, 0.045, 0.05, { slot: timber(), end: endOf(r), r });
      for (const sz of [-1, 1]) g.box([x, yb + (wh + ft + 0.17) / 2, sz * (fw / 2 + wt + 0.04)], Y, X, Z3, (wh + ft + 0.17) / 2, 0.045, 0.035, { slot: timber(), end: endOf(r), r });
    }
    // the trestle bents under it, upstream of the wheel
    const firstBent = S.kind === 'overshot' ? -R - 0.75 : x1 - 0.45;
    for (let x = firstBent; x > x0 + 0.3; x -= 2.6) {
      const pz = fw / 2 + wt + 0.14;
      g.box([x, yb - 0.07, 0], Z3, Y, X, pz + 0.12, 0.07, 0.075, { slot: timber(), end: endOf(r), r });
      const gy = Math.min(ground(x, -pz), ground(x, pz));
      if (yb - 0.14 - gy < 0.2) continue;
      for (const sz of [-1, 1]) g.beam([x, ground(x, sz * pz) - 0.15, sz * pz], [x, yb - 0.14, sz * pz], X, 0.13, 0.13, { slot: timber(), end: endOf(r), r }, 0.02);
      if (yb - gy > 1.5) g.beam([x + 0.1, gy + 0.35, -pz], [x + 0.1, yb - 0.3, pz], X, 0.05, 0.11, { slot: wood(), end: endOf(r), r }, 0.05);
    }
    // over an overshot wheel the trough reaches out past the last bent: a head frame either side of the wheel holds it
    if (S.kind === 'overshot') {
      const hx = -0.62 * R, zH = outer + 0.3;
      g.box([hx, yb - 0.11, 0], Z3, Y, X, zH + 0.12, 0.11, 0.1, { slot: timber(), end: endOf(r), r });
      for (const sz of [-1, 1]) {
        g.beam([hx, ground(hx, sz * zH) - 0.15, sz * zH], [hx, yb - 0.22, sz * zH], X, 0.17, 0.17, { slot: timber(), end: endOf(r), r }, 0.02);
        g.beam([hx, yb - 0.85, sz * zH], [hx, yb - 0.22, sz * (zH - 0.63)], X, 0.08, 0.1, { slot: timber(), end: endOf(r), r }, 0.03);
      }
    }
  }
  // the breast: curved planks close under a breast wheel's water side, holding the water in the buckets
  if (S.kind === 'breastshot') {
    const rb = R + 0.05, bt = 0.045, J = jet(S, Z), a0 = Math.atan2(J.y, J.x) + (J.y < 0 ? TAU : 0) + 0.06, a1 = 1.5 * Math.PI + 0.12;
    const nb = Math.max(4, Math.ceil((a1 - a0) * rb / 0.22)), da = (a1 - a0) / nb;
    g.fixed = [0.8, 0.5];
    for (let i = 0; i < nb; i++) {
      const am = a0 + (i + 0.5) * da, c = [Math.cos(am) * (rb * Math.cos(da / 2) + bt / 2), Z.axleY + Math.sin(am) * (rb * Math.cos(da / 2) + bt / 2), 0];
      g.box(c, Z3, [-Math.sin(am), Math.cos(am), 0], [Math.cos(am), Math.sin(am), 0], Z.hw + 0.06, rb * Math.sin(da / 2) - 0.002, bt / 2, { slot: wood(), end: endOf(r), r });
    }
    g.fixed = null;
    const before = g.pos.length;          // (the ribs are made round the axle, then lifted to it)
    for (const sz of [-1, 1]) g.arc(sz > 0 ? Z.hw + 0.06 : -(Z.hw + 0.15), sz > 0 ? Z.hw + 0.15 : -(Z.hw + 0.06), rb + bt, rb + 0.32, a0, a1, Math.max(3, Math.round(k.around / 8)), { slot: timber(), end: endOf(r), r });
    for (let i = before; i < g.pos.length; i += 3) g.pos[i + 1] += Z.axleY;
  }
  for (const [c, nrm, along] of bolts.slice(0, Math.round(bolts.length * Math.min(1, k.bolts * 2)))) { const s = 0.02 + 0.0015 * D; g.box(V.at(c, nrm, 0.008), along, V.cross(nrm, along), nrm, s, s, 0.008, { slot: IRON, r, skip: ['-z'] }); }
  g.outer = outer;
  return g;
}

// ── THE WATER'S PAINTED CARDS (that do not move with the wheel) ──────────────────────────────────────────────────────
// Each corner: where it is, its place on the water picture (uv, repeating), which picture (tile: 0 falling sheet, 1 foam,
// 2 ripples, 3 drips), which way the picture runs and how fast (flow, pictures a second), and how solid (alpha).
export const TILE = { fall: 0, foam: 1, ripple: 2, drip: 3 };
export class WGeo {
  constructor() { this.pos = []; this.uv = []; this.tile = []; this.flow = []; this.alpha = []; this.idx = []; }
  get triangles() { return this.idx.length / 3; }
  vert(p, uv, tile, flow, a) { const i = this.pos.length / 3; this.pos.push(...p); this.uv.push(...uv); this.tile.push(tile); this.flow.push(...flow); this.alpha.push(a); return i; }
  quad(P, UV, tile, flow, A) { const i = P.map((p, k) => this.vert(p, UV[k], tile, flow, Array.isArray(A) ? A[k] : A)); this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]); }
  // a strip: rows of corners (each row the same count), uv and alpha per corner from fn(row, col)
  grid(rows, fn, tile, flow) {
    const nr = rows.length, nc = rows[0].length, base = this.pos.length / 3;
    for (let i = 0; i < nr; i++) for (let j = 0; j < nc; j++) { const [uv, a] = fn(i, j); this.vert(rows[i][j], uv, tile, flow, a); }
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc - 1; j++) { const a = base + i * nc + j, b = a + 1, c = a + nc + 1, d = a + nc; this.idx.push(a, b, c, a, c, d); }
  }
}

// a falling ribbon of water through points (x, y) (the group's frame), wide from -hz to hz, thick th at the start;
// both faces drawn, and thin sides so it reads from the side too
export function ribbon(w, pts, hz, th, speed, alpha, fade = 0.35) {
  let s = 0; const S = [0]; for (let i = 1; i < pts.length; i++) { s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); S.push(s); }
  const n = pts.length, A = (i) => alpha * (i === n - 1 ? fade : 1) * (i === 0 ? 0.85 : 1);
  const thick = (i) => th * Math.max(0.35, 1 - S[i] / (S[n - 1] + 1e-6) * 0.6);
  const rows = (dy, zs) => pts.map((p, i) => zs.map((z) => [p[0], p[1] + dy * thick(i) / 2, z]));
  const flow = [0, speed / 1.2];
  for (const dy of [1, -1]) w.grid(rows(dy, [-hz, 0, hz]), (i, j) => [[j * hz / 0.6, S[i] / 1.2], A(i)], TILE.fall, flow);
  for (const z of [-hz, hz]) w.grid(pts.map((p, i) => [[p[0], p[1] + thick(i) / 2, z], [p[0], p[1] - thick(i) / 2, z]]), (i, j) => [[j * 0.1, S[i] / 1.2], A(i) * 0.9], TILE.fall, flow);
}

export function buildWater(S, Z) {
  const w = new WGeo(), R = Z.R, W = water(S), up = Z.axleY;
  if (!S.water) return w;
  if (Z.flumeOn) {
    const x1 = Z.xEnd, x0 = x1 - S.flumeLength, y = Z.yFloor + W.depth, hz = Z.fw / 2 - 0.003;
    w.grid([[[x0, y, -hz], [x0, y, hz]], [[x1, y, -hz], [x1, y, hz]]], (i, j) => [[(i ? x1 - x0 : 0) / 1.5, j * hz * 2 / 1.5], 0.92], TILE.ripple, [W.speed / 1.5, 0]);
    const J = jet(S, Z), pts = [];
    const m = Math.max(6, Math.min(12, J.points.length));
    for (let i = 0; i < m; i++) { const p = J.points[Math.round(i * (J.points.length - 1) / (m - 1))]; pts.push([p[0], p[1] + up]); }
    ribbon(w, pts, hz, W.depth, J.speed, 0.85);
  }
  // foam on the tail water where the wheel churns it, carried off downstream
  const hz = Z.hw + 0.3, x0 = Z.K.flume ? (S.kind === 'overshot' ? 0.1 * R : -0.4 * R) : -0.7 * R, x1 = R * 1.5 + 1.2;
  const xs = [x0, x0 + 0.25 * (x1 - x0), x0 + 0.6 * (x1 - x0), x1], zs = [-hz, -hz * 0.5, 0, hz * 0.5, hz];
  const strength = 0.35 + 0.65 * S.flow;
  w.grid(xs.map((x) => zs.map((z) => [x, 0.012, z])), (i, j) => [[xs[i] / 2.2, zs[j] / 2.2], strength * (j === 0 || j === 4 ? 0 : 1) * (i === 0 ? 0.2 : i === 3 ? 0 : i === 1 ? 1 : 0.6)], TILE.foam, [W.stream / 2.2 * 0.8, 0]);
  // drips off the rising side, from the rim below the axle down to the water
  const rise = Z.spin, nd = 4;
  for (let i = 0; i < nd; i++) {
    const a = -(0.18 + 0.2 * i), x = rise * Math.cos(a) * (R + Z.reach) + rise * 0.02, y = up + Math.sin(a) * (R + Z.reach), z = (-0.6 + 0.4 * i) * Z.hw;
    if (y <= 0.05) continue;
    for (const [dx, dz] of [[0.05, 0], [0, 0.05]]) w.quad([[x - dx, y, z - dz], [x + dx, y, z + dz], [x + dx, 0, z + dz], [x - dx, 0, z - dz]], [[0, 0], [0.25, 0], [0.25, y / 1.4], [0, y / 1.4]], TILE.drip, [0, 1.6 + i * 0.3], [0.7, 0.7, 0.5, 0.5]);
  }
  // an undershot wheel: a wave where the paddles come up out of the stream, thrown water falling back
  if (!Z.K.flume) {
    const xw = rise * Math.sqrt(Math.max(0.01, (R + Z.reach) ** 2 - up * up));
    for (const [x, hgt, a] of [[xw, 0.35 + 0.4 * S.flow, 0.7], [-xw * 0.9, 0.18 + 0.2 * S.flow, 0.5]]) {
      w.grid([[[x, hgt, -Z.hw], [x, hgt, Z.hw]], [[x + 0.05 * rise, 0, -Z.hw], [x + 0.05 * rise, 0, Z.hw]]], (i, j) => [[j * Z.hw * 2 / 1.2, i * hgt / 0.8], i ? a : 0], TILE.foam, [0, 1.2]);
    }
  }
  return w;
}

// ── EVERYTHING AT ONE DETAIL ─────────────────────────────────────────────────────────────────────────────────────────
export function buildAll(settings, { ground = null, detail = null } = {}) {
  const S = settle(settings), Z = sizes(S), gr = ground || flatGround(Z);
  const d = detail != null ? detail : S.budget > 0 ? fitBudget(S, S.budget, { ground: gr }) : TIERS[S.quality];
  const k = knobs(d), r = rng(S.seed * 7919 + 13);
  const wheel = buildWheel(S, Z, k, r), stand = buildStand(S, Z, k, r, gr), wat = buildWater(S, Z);
  return { S, Z, k, wheel, stand, water: wat, triangles: wheel.triangles + stand.triangles + wat.triangles };
}

// the detail whose triangles come nearest the budget without going over (the fewest it can be, if the budget is
// smaller than that)
export function fitBudget(settings, budget, { ground = null } = {}) {
  const S = settle({ ...settings, budget: 0 }), count = (d) => buildAll(S, { ground, detail: d }).triangles;
  if (count(1) <= budget) return 1;
  if (count(0) >= budget) return 0;
  let lo = 0, hi = 1;
  for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; if (count(m) <= budget) lo = m; else hi = m; }
  return lo;
}
