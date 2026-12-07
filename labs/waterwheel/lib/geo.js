// THE SHAPE MAKER: plain arrays of corners, facings, picture places and two wear numbers per corner (how wet, how
// mossy: the material turns them into darker wood and green patches). No three.js, so the tests can count triangles.
// Every face is flat-shaded (its own corners) except round things, which are smooth round their sides.
//   const g = new Geo(wearFn);  g.box(...); g.arc(...); g.prism(...)  ->  g.pos, g.nor, g.uv, g.wm, g.idx
export const V = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  mul: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
  // a point plus a sum of scaled directions
  at: (c, ...terms) => { const p = [c[0], c[1], c[2]]; for (let i = 0; i < terms.length; i += 2) { p[0] += terms[i][0] * terms[i + 1]; p[1] += terms[i][1] * terms[i + 1]; p[2] += terms[i][2] * terms[i + 1]; } return p; },
};
// any direction at right angles to n
export function perp(n) { const a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]; return V.norm(V.cross(n, a)); }

// a small repeatable random number maker
export function rng(seed) { let s = (seed >>> 0) || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

// where a piece's grain sits on its picture: a random stretch of the slot, the piece's own length along it (squeezed
// if the piece is longer than the slot). s along the grain, t across it, both metres from the piece's corner.
export function mapper(sl, L, W, r) {
  const ks = Math.min(1, sl.len * 0.98 / Math.max(L, 1e-6)), kt = Math.min(1, sl.wid * 0.95 / Math.max(W, 1e-6));
  const os = r() * Math.max(0, sl.len - L * ks), ot = r() * Math.max(0, sl.wid - W * kt);
  const [u0, v0, u1, v1] = sl.uv;
  return (s, t) => [u0 + (u1 - u0) * (os + s * ks) / sl.len, v0 + (v1 - v0) * (ot + t * kt) / sl.wid];
}
// an end-grain face: the rings' middle near the face's middle (s, t from the middle)
export function endMapper(sl, r) {
  const [u0, v0, u1, v1] = sl.uv, cu = 0.5 + (r() - 0.5) * 0.12, cv = 0.5 + (r() - 0.5) * 0.12;
  return (s, t) => [u0 + (u1 - u0) * Math.min(1, Math.max(0, cu + s / sl.len)), v0 + (v1 - v0) * Math.min(1, Math.max(0, cv + t / sl.wid))];
}

export class Geo {
  constructor(wear = () => [0, 0]) { this.pos = []; this.nor = []; this.uv = []; this.wm = []; this.idx = []; this.wear = wear; this.fixed = null; }
  get vertices() { return this.pos.length / 3; }
  get triangles() { return this.idx.length / 3; }
  vert(p, n, uv) {
    const i = this.pos.length / 3, w = this.fixed || this.wear(p);
    this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.uv.push(uv[0], uv[1]); this.wm.push(w[0], w[1]);
    return i;
  }
  // four corners and their picture places; n: the way the face looks (one, or four for a smooth face). The corners are
  // put in the right turning order for n whichever way they came.
  quad(P, n, UV) {
    const N = Array.isArray(n[0]) ? n : [n, n, n, n];
    const g = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), want = Array.isArray(n[0]) ? V.add(V.add(N[0], N[1]), V.add(N[2], N[3])) : n;
    const o = V.dot(g, want) >= 0 ? [0, 1, 2, 3] : [0, 3, 2, 1];
    const i = o.map((k) => this.vert(P[k], N[k], UV[k]));
    this.idx.push(i[0], i[1], i[2], i[0], i[2], i[3]);
  }
  tri(P, n, UV) {
    const g = V.cross(V.sub(P[1], P[0]), V.sub(P[2], P[0])), o = V.dot(g, n) >= 0 ? [0, 1, 2] : [0, 2, 1];
    const i = o.map((k) => this.vert(P[k], n, UV[k]));
    this.idx.push(i[0], i[1], i[2]);
  }

  // A BOARD OR BEAM: middle c, grain along ax (half length hx), across ay (half hy), thickness along az (half hz).
  // o: { slot, end, r, skip: ['+x', '-x', '+y', '-y', '+z', '-z'] (faces left out: hidden ones) }
  box(c, ax, ay, az, hx, hy, hz, o) {
    const skip = o.skip || [], r = o.r;
    const faces = [['+y', ay, hy, ax, hx, az, hz], ['-y', V.mul(ay, -1), hy, ax, hx, az, hz], ['+z', az, hz, ax, hx, ay, hy], ['-z', V.mul(az, -1), hz, ax, hx, ay, hy]];
    for (const [name, n, hn, e1, h1, e2, h2] of faces) {
      if (skip.includes(name)) continue;
      const m = mapper(o.slot, 2 * h1, 2 * h2, r), f = V.at(c, n, hn);
      const P = [V.at(f, e1, -h1, e2, -h2), V.at(f, e1, h1, e2, -h2), V.at(f, e1, h1, e2, h2), V.at(f, e1, -h1, e2, h2)];
      this.quad(P, n, [m(0, 0), m(2 * h1, 0), m(2 * h1, 2 * h2), m(0, 2 * h2)]);
    }
    for (const sg of [1, -1]) {
      const name = sg > 0 ? '+x' : '-x'; if (skip.includes(name)) continue;
      const n = V.mul(ax, sg), f = V.at(c, n, hx), m = (o.end ? endMapper(o.end, r) : endMapper(o.slot, r));
      const P = [V.at(f, ay, -hy, az, -hz), V.at(f, ay, hy, az, -hz), V.at(f, ay, hy, az, hz), V.at(f, ay, -hy, az, hz)];
      this.quad(P, n, [m(-hy, -hz), m(hy, -hz), m(hy, hz), m(-hy, hz)]);
    }
  }
  // a board from point a to point b (its width along that line), grain along `grain` (a unit direction at right
  // angles to a-b), half length along the grain hg, thickness th; `extra` lengthens it past a and b
  plank(a, b, grain, hg, th, o, extra = 0) {
    const d = V.sub(b, a), L = V.len(d), ay = V.mul(d, 1 / L), az = V.norm(V.cross(grain, ay));
    this.box(V.mul(V.add(a, b), 0.5), grain, ay, az, hg, L / 2 + extra, th / 2, o);
  }
  // a beam from a to b, grain along it, square-ish: w across (along `side`, a direction at right angles), t the other way
  beam(a, b, side, w, t, o, extra = 0) {
    const d = V.sub(b, a), L = V.len(d), ax = V.mul(d, 1 / L);
    let ay = V.sub(side, V.mul(ax, V.dot(side, ax))); ay = V.len(ay) < 1e-6 ? perp(ax) : V.norm(ay);
    this.box(V.mul(V.add(a, b), 0.5), ax, ay, V.cross(ax, ay), L / 2 + extra, w / 2, t / 2, o);
  }

  // A CURVED PIECE ROUND THE AXLE (a felloe, a breast board's rib): radii r0..r1, angles a0..a1 (seg pieces), between
  // z0 and z1. Grain round the curve.
  arc(z0, z1, r0, r1, a0, a1, seg, o) {
    const r = o.r, rm = (r0 + r1) / 2, L = (a1 - a0) * rm, skip = o.skip || [];
    const pt = (rr, a, z) => [Math.cos(a) * rr, Math.sin(a) * rr, z];
    const faces = [];
    if (!skip.includes('out')) faces.push(['out', (a) => [Math.cos(a), Math.sin(a), 0], (a, k) => pt(r1, a, k ? z1 : z0), z1 - z0]);
    if (!skip.includes('in')) faces.push(['in', (a) => [-Math.cos(a), -Math.sin(a), 0], (a, k) => pt(r0, a, k ? z1 : z0), z1 - z0]);
    if (!skip.includes('+z')) faces.push(['+z', () => [0, 0, 1], (a, k) => pt(k ? r1 : r0, a, z1), r1 - r0]);
    if (!skip.includes('-z')) faces.push(['-z', () => [0, 0, -1], (a, k) => pt(k ? r1 : r0, a, z0), r1 - r0]);
    for (const [name, nf, p, W] of faces) {
      const m = mapper(o.slot, L, W, r), smooth = name === 'out' || name === 'in';
      for (let i = 0; i < seg; i++) {
        const aa = a0 + (a1 - a0) * i / seg, ab = a0 + (a1 - a0) * (i + 1) / seg, sa = (aa - a0) * rm, sb = (ab - a0) * rm;
        const n = smooth ? [nf(aa), nf(ab), nf(ab), nf(aa)] : nf(aa);
        this.quad([p(aa, 0), p(ab, 0), p(ab, 1), p(aa, 1)], n, [m(sa, 0), m(sb, 0), m(sb, W), m(sa, W)]);
      }
    }
    for (const [a, sg, name] of [[a0, -1, 'a0'], [a1, 1, 'a1']]) {
      if (skip.includes(name)) continue;
      const n = [-Math.sin(a) * sg, Math.cos(a) * sg, 0], m = endMapper(o.end || o.slot, r), zm = (z0 + z1) / 2;
      this.quad([pt(r0, a, z0), pt(r1, a, z0), pt(r1, a, z1), pt(r0, a, z1)], n, [m(r0 - rm, z0 - zm), m(r1 - rm, z0 - zm), m(r1 - rm, z1 - zm), m(r0 - rm, z1 - zm)]);
    }
  }

  // A ROUND OR MANY-SIDED ROD from a to b (an axle, a pole, a bolt, a band): radius ra at a and rb at b, `sides` sides,
  // flat: faceted (a hewn octagon) or smooth (a pole); caps at either end. The picture runs along the rod.
  prism(a, b, ra, rb, sides, o) {
    const d = V.sub(b, a), L = V.len(d), ax = V.mul(d, 1 / L), e1 = o.up ? V.norm(V.sub(o.up, V.mul(ax, V.dot(o.up, ax)))) : perp(ax), e2 = V.cross(ax, e1);
    const turn = o.turn || 0, rm = (ra + rb) / 2, C = 2 * Math.PI * rm, m = mapper(o.slot, L, C, o.r);
    const dirOf = (i) => { const t = turn + i * 2 * Math.PI / sides; return V.add(V.mul(e1, Math.cos(t)), V.mul(e2, Math.sin(t))); };
    const slope = (ra - rb) / L;
    for (let i = 0; i < sides; i++) {
      const da = dirOf(i), db = dirOf(i + 1);
      const P = [V.at(a, da, ra), V.at(b, da, rb), V.at(b, db, rb), V.at(a, db, ra)];
      let N;
      if (o.flat) { const mid = V.norm(V.add(da, db)); N = V.norm(V.add(mid, V.mul(ax, slope))); }
      else { const na = V.norm(V.add(da, V.mul(ax, slope))), nb = V.norm(V.add(db, V.mul(ax, slope))); N = [na, na, nb, nb]; }
      const ta = i * C / sides, tb = (i + 1) * C / sides;
      this.quad(P, N, [m(0, ta), m(L, ta), m(L, tb), m(0, tb)]);
    }
    const caps = o.caps || [true, true];
    for (const [k, c, rr, sg] of [[0, a, ra, -1], [1, b, rb, 1]]) {
      if (!caps[k] || rr <= 0) continue;
      const n = V.mul(ax, sg), em = endMapper(o.end || o.slot, o.r);
      const ring = []; for (let i = 0; i < sides; i++) { const dd = dirOf(i); ring.push([V.at(c, dd, rr), em(V.dot(dd, e1) * rr, V.dot(dd, e2) * rr)]); }
      for (let i = 1; i < sides - 1; i++) this.tri([ring[0][0], ring[i][0], ring[i + 1][0]], n, [ring[0][1], ring[i][1], ring[i + 1][1]]);
    }
  }

  // a flat face cut into pieces no bigger than its picture (a stone wall: the courses carry on across the pieces):
  // corners p00 (s 0, t 0), p10 (s S), p11, p01 (t T); n its facing
  tiled(p00, p10, p11, p01, S, T, n, sl, r) {
    const ns = Math.max(1, Math.ceil(S / (sl.len * 0.98))), nt = Math.max(1, Math.ceil(T / (sl.wid * 0.98)));
    const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    const at = (u, v) => lerp(lerp(p00, p10, u), lerp(p01, p11, u), v);
    const [u0, v0, u1, v1] = sl.uv, cs = S / ns, ct = T / nt, os = Math.floor(r() * 4) * 0.25 * Math.max(0, sl.len - cs);
    const uv = (s, t) => [u0 + (u1 - u0) * Math.min(1, (os + s) / sl.len), v0 + (v1 - v0) * Math.min(1, t / sl.wid)];
    for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) {
      this.quad([at(i / ns, j / nt), at((i + 1) / ns, j / nt), at((i + 1) / ns, (j + 1) / nt), at(i / ns, (j + 1) / nt)], n, [uv(0, 0), uv(cs, 0), uv(cs, ct), uv(0, ct)]);
    }
  }
}
