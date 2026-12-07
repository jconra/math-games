// THE WATER IN THE BUCKETS: each bucket is the space between two bucket boards, the sole under it and the rim's mouth
// over it (its outline, in the wheel's own frame). The falling sheet pours into whichever bucket's mouth is under it;
// as the wheel turns, a bucket holds what lies below the lowest point of its mouth and the rest pours out, so the
// buckets fill at the top and empty near the bottom by their own shape. (A breast wheel's breast holds the water in
// until the bottom.) Amounts are cross-section areas, square metres for each metre of the wheel's width.
//   const B = makeSim(S, Z); B.settle(); each frame B.step(dt); B.surfaces() -> [[x0, x1, y]] (from the axle)
//   B.spill -> { rate, x, y, vx, vy } where the spilled water leaves (the axle's frame) and how fast
import { bucketLayout, sizes, water, jet, turning } from './rules.js';

const TAU = Math.PI * 2;
// the part of an outline below the line y = h (an outline of [x, y] corners)
export function clipBelow(poly, h) {
  const out = [];
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], ain = a[1] <= h, bin = b[1] <= h;
    if (ain) out.push(a);
    if (ain !== bin) { const t = (h - a[1]) / (b[1] - a[1]); out.push([a[0] + (b[0] - a[0]) * t, h]); }
  }
  return out;
}
export function area(poly) { let s = 0; for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; s += a[0] * b[1] - b[0] * a[1]; } return Math.abs(s) / 2; }
const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

// each bucket's outline and its mouth (the corners along the rim's opening), in the wheel's frame
export function bucketCells(S, Z = sizes(S)) {
  const B = bucketLayout(S, Z), n = B.length, rLip = Z.R - 0.006, cells = [];
  for (let i = 0; i < n; i++) {
    const p = B[i], q = B[(i + 1) % n], aq = p.a + TAU / n;
    let l0 = Math.atan2(p.lip[1], p.lip[0]), l1 = Math.atan2(q.lip[1], q.lip[0]);
    while (l1 < l0) l1 += TAU;
    const mouth = [p.lip];
    for (let k = 1; k <= 3; k++) { const a = l0 + (l1 - l0) * k / 4; mouth.push([Math.cos(a) * rLip, Math.sin(a) * rLip]); }
    mouth.push(q.lip);
    const sole = [];
    for (let k = 1; k <= 2; k++) { const a = aq - (aq - p.a) * k / 3; sole.push([Math.cos(a) * Z.rIn, Math.sin(a) * Z.rIn]); }
    const poly = [p.sole, p.start, ...mouth, q.start, [Math.cos(aq) * Z.rIn, Math.sin(aq) * Z.rIn], ...sole];
    cells.push({ poly, mouthAt: [2, 2 + mouth.length], full: area(poly), m0: l0, m1: l1, mid: (p.a + aq) / 2 });
  }
  return cells;
}

export function makeSim(S, Z = sizes(S)) {
  const T = turning(S, Z), W = water(S), on = Z.K.buckets;
  const cells = on ? bucketCells(S, Z) : [], n = cells.length;
  const held = new Float64Array(n), world = cells.map((c) => c.poly.map(() => [0, 0]));
  const J = on && Z.flumeOn ? jet(S, Z) : null, land = J ? Math.atan2(J.y, J.x) : 0;
  const Q = J ? W.speed * W.depth : 0;                                  // what pours in, each second
  const breast = S.kind === 'breastshot' ? [land, 1.5 * Math.PI + 0.12] : null;
  const w = Z.spin * T.omega;                                           // turning, radians a second (+ anticlockwise)
  const spill = { rate: 0, x: 0, y: -Z.R, vx: 0, vy: 0 };
  let psi = 0;
  const inBreast = (a) => { if (!breast) return false; let t = a; while (t < breast[0]) t += TAU; while (t > breast[0] + TAU) t -= TAU; return t <= breast[1]; };
  function place() {
    const c = Math.cos(psi), s = Math.sin(psi);
    for (let i = 0; i < n; i++) { const P = cells[i].poly, Wd = world[i]; for (let k = 0; k < P.length; k++) { Wd[k][0] = P[k][0] * c - P[k][1] * s; Wd[k][1] = P[k][0] * s + P[k][1] * c; } }
  }
  function step(dt) {
    psi = (psi + w * dt) % TAU;
    if (!n) return;
    place();
    // pour into the bucket whose mouth is under the falling sheet
    if (Q > 0) for (let i = 0; i < n; i++) { const c = cells[i]; if (angDiff(land, c.m0 + psi) >= 0 && angDiff(c.m1 + psi, land) >= 0) { held[i] += Q * dt; break; } }
    let out = 0, sx = 0, sy = 0;
    for (let i = 0; i < n; i++) {
      if (held[i] <= 0) continue;
      const c = cells[i], Wd = world[i];
      let cap;
      if (inBreast(c.mid + psi)) cap = c.full;
      else { let hm = Infinity, lo = 0; for (let k = c.mouthAt[0]; k < c.mouthAt[1]; k++) if (Wd[k][1] < hm) { hm = Wd[k][1]; lo = k; } cap = area(clipBelow(Wd, hm)); void lo; }
      if (held[i] > cap) {
        const e = held[i] - cap; held[i] = cap; out += e;
        let lx = 0, ly = Infinity; for (let k = c.mouthAt[0]; k < c.mouthAt[1]; k++) if (Wd[k][1] < ly) { ly = Wd[k][1]; lx = Wd[k][0]; }
        sx += lx * e; sy += ly * e;
      }
    }
    const k = 1 - Math.exp(-dt * 3);
    spill.rate += (out / Math.max(dt, 1e-4) - spill.rate) * k;
    if (out > 0) { const x = sx / out, y = sy / out; spill.x += (x - spill.x) * k * 2; spill.y += (y - spill.y) * k * 2; spill.vx = -w * spill.y; spill.vy = w * spill.x; }
  }
  // the level of the water in bucket i (world frame, from the axle) and where it meets the bucket's sides
  function surface(i) {
    const Wd = world[i]; let lo = Infinity, hi = -Infinity;
    for (const p of Wd) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    let a = lo, b = hi;
    for (let it = 0; it < 18; it++) { const m = (a + b) / 2; if (area(clipBelow(Wd, m)) < held[i]) a = m; else b = m; }
    const h = (a + b) / 2, cut = clipBelow(Wd, h);
    let x0 = Infinity, x1 = -Infinity; for (const p of cut) if (Math.abs(p[1] - h) < 1e-6) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); }
    return x1 > x0 ? [x0, x1, h] : null;
  }
  return {
    cells, held, spill, inflow: Q, omega: w, get angle() { return psi; }, set angle(v) { psi = v; },
    step,
    settle(turns = 1.25) { const dt = 1 / 30, steps = Math.min(5000, Math.ceil(turns * TAU / Math.max(1e-3, Math.abs(w)) / dt)); for (let i = 0; i < steps; i++) step(dt); },
    surfaces() { const out = []; if (!n) return out; place(); for (let i = 0; i < n; i++) if (held[i] > 1e-5) { const s = surface(i); if (s) out.push(s); } return out; },
    // where each bucket is (its middle's angle in the world, from +x anticlockwise) and how full (0..1)
    buckets() { return cells.map((c, i) => ({ angle: Math.atan2(Math.sin(c.mid + psi), Math.cos(c.mid + psi)), fill: held[i] / c.full })); },
  };
}
