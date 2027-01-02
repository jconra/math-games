// A WOOD FENCE DRAWN (Mathozoic Island, slice 3): the pieces fence.js says are built, in this island's own wood: round logs with the Flora Library's bark on
// them, pale cut ends, no two alike, mud and damp at the foot, rope where they are lashed. Nothing is made, loaded or drawn until a page first asks
// for a fence (island.js isle.fence).
//
//   const W = makeFencework({ L, land, group, flora, heightAt, ground, fine, full })
//   W.stand(piece, { secs })   it goes up (secs 0: it was there already)        W.fall(piece)   it is taken down
//   W.wear(piece, wait)        claws or weight have taken something of it, or it is mended: it goes over to what it is now (piece.hurt), quickly under a blow, in a second and a half as it is mended (after `wait` seconds): torn bark and pale gashes first, then a log that leans, a top broken off, the pole hanging
//   W.swing(piece)             its leaf goes over to where piece.open says       W.turn(piece)   how far it has swung now, radians
//   W.update(dt, eye)          each frame; W.busy: something is still moving
//   W.strike({ x, z, nx, nz, k, hold, reach, only })   something strikes it there, that way: the logs knock and shake, k metres at their tops; hold: it is leant on for so many seconds and springs back; only: that piece and no other
//
// HOW IT IS DRAWN: two meshes and one material, whatever the looks and however long the fence. The FAR one holds every piece in few corners, and
// throws the sun's shadow for both. The NEAR one holds the pieces round the eye in full (rope, cut ends, rounder logs), in as many places as are in use: a
// piece is laid into it while the eye is still too far off to see it. Between the two the change is by a fixed pattern of dots, over a few metres, so nothing
// ever pops. A piece going up is let down into place, its rope wound on last, all in the shader from the moment written with it.
//
// Taken from Mathwood's fences (mathwood-valley/world/objects/fences.js, B3 in RESOURCES.md): posts plumb in the ground and rails from post to post along the slope,
// each on its own ground, all the wood in one mesh, each piece its own tint and lean, the foot dark with mud. Its boards and its sheet of sawn wood are not used: nobody
// here has a saw. The bark is the Flora Library's strips (labs/flora/lib/paint.js), as the island's trees wear them; the cut ends' rings follow kinds.js fellWood; the
// rope's twist is Mathwood's (labs/buildings/parts.js ropeTexture), worked out in the shader.
import * as THREE from 'three';
import { wetThing } from './wet.js?v=3';
import { LOOKS, GATE, LOGS, logsIn, postOf, lookOf, turnOf, railsFor, strongOf } from './fence.js?v=7';
import { GROUND_STEPS, morphBand } from './land.js?v=7';
import { drawnHeight } from './jungle.js?v=11';
import { barkIndex } from '../flora/lib/cells.js?v=50';

// how finely the near mesh is made, by the dial's step (dials.js fenceFine); and the far one, always the same
const FINE = [
  { sides: 6, rings: 2, rope: 8, across: 2, ends: true, rods: 14 },
  { sides: 8, rings: 3, rope: 12, across: 3, ends: true, rods: 17, stones: true },
  { sides: 11, rings: 4, rope: 16, across: 3, ends: true, rods: 20, stones: true },
], PLAIN = { sides: 5, rings: 1, rope: 0, across: 0, ends: false, rods: 0 };
// (FAR_CAP, NEAR_CAP: how many corners a piece has room for, and how many corners of triangles: that one divides by three, or every piece after the first is drawn torn)
const DEEP = 0.55, FAR_CAP = [600, 1500], NEAR_CAP = [[1400, 5400], [1900, 8100], [2100, 8400]], AHEAD = 3, A_FRAME = 2, DROP = 0.42, UP_SECS = 1.35, DOWN_SECS = 0.7;
// the woods: the island's own trunks (kinds.js WOOD), young ones, their bark a little lighter: [strip, dark, light, how many times the strip goes round: a thin log's plates are small]
const WOODS = [['smooth', '#3a332a', '#7f735f', 1], ['smooth', '#3d392f', '#8b8069', 1], ['plates', '#2b221a', '#6b5743', 2], ['smooth', '#2f2920', '#695c49', 1], ['plates', '#33291e', '#7c6850', 2]].map(([s, a, b, m]) => [barkIndex(s), hex(a), hex(b), m]);
const PALE = [hex('#7a5a42'), hex('#b8966a')], GREYED = hex('#8f8a7e'), RODS = [['#463a29', '#83704f'], ['#3b3425', '#71674a'], ['#4d3e2c', '#8f785a'], ['#37321f', '#66643f'], ['#443a30', '#867864']].map(([a, b]) => [barkIndex('smooth'), hex(a), hex(b), 1]), ROPE = [hex('#54452f'), hex('#a68f66')];
function hex(h) { return [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16)); }
const WEARS = [0.9, 1.6];          // (seconds a whole piece takes to go to pieces under blows, and to be made whole)
const HITS = 3;          // (so many blows are drawn at once: the oldest gives way)
const BARK = 0, SAWN = 1, CORD = 2, HEWN = 3, WOVEN = 4, STONE = 5, IRON = 6;          // (STONE: stonework.js lays it)
const hash = (a, b) => { let h = Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const mix = (a, b, t) => a + (b - a) * t, norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];

// ---- the corners of one piece, laid by hand ----
class Lay {
  constructor() { const n = 4000; this.P = new Float32Array(n * 3); this.N = new Int8Array(n * 4); this.U = new Float32Array(n * 4); this.K = new Uint8Array(n * 4); this.A = new Uint8Array(n * 4); this.B = new Uint8Array(n * 4); this.D = new Float32Array(n * 4); this.S = new Float32Array(n * 3); this.I = new Uint32Array(n * 6); this.clear(); }
  clear() { this.n = 0; this.i = 0; this.kind = BARK; this.strip = 0; this.times = 1; this.light = 128; this.ao = 255; this.a = PALE[0]; this.b = PALE[1]; this.born = 1; this.wait = 0; this.mid = [0, 0]; this.pale = PALE; this.hurt = null; }
  wear([strip, a, b, times], light = 1) { this.strip = strip; this.times = times; this.a = a; this.b = b; this.light = Math.max(0, Math.min(255, Math.round(light * 128))); return this; }
  // (foot: metres over the ground there)
  at(p, n, u, v, foot, w = 0) {
    const i = this.n++; this.P.set(p, i * 3); this.N[i * 4] = n[0] * 127; this.N[i * 4 + 1] = n[1] * 127; this.N[i * 4 + 2] = n[2] * 127; this.U[i * 4] = u; this.U[i * 4 + 1] = v; this.U[i * 4 + 2] = foot; this.U[i * 4 + 3] = w;
    this.K[i * 4] = this.kind; this.K[i * 4 + 1] = this.strip; this.K[i * 4 + 2] = this.light; this.K[i * 4 + 3] = this.ao; this.A.set(this.a, i * 4); this.B.set(this.b, i * 4);
    // (clawed: how much of it, and how far it faces out, in the two colours' fourth places; bark says where along the wall it is, so that one stroke goes over from log to log)
    const H = this.hurt; this.A[i * 4 + 3] = H ? Math.round(255 * Math.min(1, H.k)) : 0; this.B[i * 4 + 3] = H ? Math.round(127.5 - 127.5 * Math.max(-1, Math.min(1, n[0] * H.n[0] + n[2] * H.n[2]))) : 0; if (H && this.kind === BARK) this.U[i * 4 + 3] = 1 + (p[0] - H.o[0]) * H.t[0] + (p[2] - H.o[1]) * H.t[2];
    this.D[i * 4] = this.mid[0]; this.D[i * 4 + 1] = this.mid[1]; this.D[i * 4 + 2] = this.born; this.D[i * 4 + 3] = this.wait; return i;
  }
  tri(a, b, c) { this.I[this.i++] = a; this.I[this.i++] = b; this.I[this.i++] = c; }
  // A LOG from a to b, r0 and r1 its half widths there: q how finely; seed its own shape; ends: [is the first end seen, the second]; foot(x, y, z) metres over the ground.
  // It tapers, bows a little, and is nowhere quite round
  log(a, b, r0, r1, q, seed, { ends = [true, true], foot = () => 9, bow = 0.012, rings = q.rings, point = 0, shade = null } = {}) {
    const X = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), Y = norm(cross(Math.abs(X[1]) > 0.8 ? [1, 0, 0.3] : [0, 1, 0], X)), Z = cross(X, Y), s = q.sides, roll = hash(seed, 1) * 6.283, ba = hash(seed, 2) * 6.283, bw = bow * long * (0.4 + hash(seed, 3)), v0 = hash(seed, 4), rm = (r0 + r1) / 2, tall = 8 * 6.283 * rm / this.times, round = this.times;
    const kind = this.kind, rim = []; let was = null, rows = rings; const jag = (k) => (point ? (k % 2 ? -1 : 1) * point * 0.13 : 0);
    for (let j = 0; j <= rows; j++) {
      const t = j / rows, bend = Math.sin(t * Math.PI) * bw, r = mix(r0, r1, t), row = [], last = j === rows;
      for (let k = 0; k <= s; k++) {
        const c = roll + (k % s) / s * 6.2832, cy = Math.cos(c), cz = Math.sin(c), w = r * (1 + 0.12 * (hash(seed + 7, (k % s) * 3 + (j === 0 || last ? j : 1)) - 0.5) + 0.06 * Math.sin(2 * c + ba)), ox = last ? jag(k % s) : 0, n = [Y[0] * cy + Z[0] * cz, Y[1] * cy + Z[1] * cz, Y[2] * cy + Z[2] * cz], m = [Y[0] * Math.cos(ba) + Z[0] * Math.sin(ba), Y[1] * Math.cos(ba) + Z[1] * Math.sin(ba), Y[2] * Math.cos(ba) + Z[2] * Math.sin(ba)];
        const p = [0, 1, 2].map((d) => a[d] + (b[d] - a[d]) * t + X[d] * ox + n[d] * w + m[d] * bend); if (shade) this.ao = shade(n); row.push(this.at(p, n, k / s * round, v0 + (t * long + ox) / tall, foot(...p))); if (j === 0 || last) rim.push([last ? 1 : 0, p, c]);
      }
      if (was) for (let k = 0; k < s; k++) { this.tri(was[k], was[k + 1], row[k + 1]); this.tri(was[k], row[k + 1], row[k]); } was = row;
    }
    this.ao = 255;
    // (cut with an axe: a flat end, its rings; or hewn to a point, each face two sides of the log wide)
    const la = this.a, lb = this.b, ls = this.strip, ll = this.light; this.a = this.pale[0]; this.b = this.pale[1]; this.light = Math.round(112 + 34 * hash(seed, 5));
    for (const e of [0, 1]) {
      if (!ends[e]) continue; const R = rim.filter((o) => o[0] === e), end = e ? b : a, n = e ? X : [-X[0], -X[1], -X[2]];
      if (e && point) {
        this.kind = HEWN; const off = [0, 1, 2].map((d) => (Y[d] * (hash(seed, 8) - 0.5) + Z[d] * (hash(seed, 9) - 0.5)) * r1 * 0.5), tip = [0, 1, 2].map((d) => end[d] + X[d] * point + off[d]);
        for (let k = 0; k < s; k += 2) { const F = [R[k], R[(k + 1) % s], R[(k + 2 > s ? s : k + 2) % (s + 1)]].map((o) => o[1]), u = [0, 1, 2].map((d) => F[2][d] - F[0][d]), w = [0, 1, 2].map((d) => tip[d] - F[0][d]); let f = norm(cross(u, w)); const out = [0, 1, 2].map((d) => F[1][d] - end[d]); if (f[0] * out[0] + f[1] * out[1] + f[2] * out[2] < 0) f = f.map((v) => -v);
          const h = hash(seed + 11, k), A = this.at(F[0], f, -1, h * 7, foot(...F[0]), h), M = this.at(F[1], f, 0, h * 7 - 0.05, foot(...F[1]), h), C = this.at(F[2], f, 1, h * 7, foot(...F[2]), h), T = this.at(tip, f, 0, h * 7 + point, foot(...tip), h); this.tri(A, M, T); this.tri(M, C, T); }
      } else {
        this.kind = SAWN; const tilt = 0.12 * (hash(seed, 12 + e) - 0.5), c0 = this.at(end, n, 0, 0, foot(...end), hash(seed, 14 + e)); let one = -1, prev = -1;
        for (let k = 0; k < s; k++) { const c = R[k][2], i = this.at(R[k][1], n, Math.cos(c), Math.sin(c), foot(...R[k][1]), hash(seed, 14 + e) + 0 * tilt); if (k) { if (e) this.tri(c0, prev, i); else this.tri(c0, i, prev); } else one = i; prev = i; } if (e) this.tri(c0, prev, one); else this.tri(c0, one, prev);
      }
    }
    this.kind = kind; this.a = la; this.b = lb; this.strip = ls; this.light = ll;
  }
  // ROPE round two things that cross (rp, rr: their half widths; c the middle of the first; t along the second, n from the first to the second; slant: which way it is wound): one band of three turns, closed
  band(c, t, n, rp, rr, slant, q, foot, wait, wide = 0.026) {
    if (!q.rope) return; const d = [t[0] * slant * 0.72, 0.69, t[2] * slant * 0.72], hn = rp + rr + 0.012, W = Math.max(rp, rr) * 1.12 + 0.008, m = q.rope, kind = this.kind, la = this.a, lb = this.b, w0 = this.wait, l0 = this.light; this.kind = CORD; this.a = ROPE[0]; this.b = ROPE[1]; this.wait = wait; this.light = 118 + Math.round(20 * hash(Math.round(c[0] * 100), Math.round(c[1] * 100)));
    const pow = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.72), at = (f) => { const e = f * 6.2832 + Math.PI, x = pow(Math.cos(e)) * hn, y = pow(Math.sin(e)) * W; return [0, 1, 2].map((k) => c[k] + n[k] * (rr + x) + d[k] * y); }, round = 2 * Math.PI * (hn + W) / 2; let was = null;
    for (let i = 0; i <= m; i++) {
      const f = i / m, p = at(f), p1 = at(f + 0.01), p0 = at(f - 0.01), T = norm([p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]]), mid = [0, 1, 2].map((k) => c[k] + n[k] * rr), o = [0, 1, 2].map((k) => p[k] - mid[k]), dt = o[0] * T[0] + o[1] * T[1] + o[2] * T[2], O = norm([0, 1, 2].map((k) => o[k] - T[k] * dt)), S = cross(T, O), row = [];
      for (let k = 0; k < q.across; k++) { const s = q.across === 3 ? k - 1 : k * 2 - 1, lift = q.across === 3 && s === 0 ? 0.006 : -0.003, x = [0, 1, 2].map((e) => p[e] + S[e] * s * wide + O[e] * lift); row.push(this.at(x, norm([0, 1, 2].map((e) => O[e] + S[e] * s * 0.5)), s, f * round, foot(...x), f)); }
      if (was) for (let k = 0; k + 1 < q.across; k++) { this.tri(was[k], was[k + 1], row[k + 1]); this.tri(was[k], row[k + 1], row[k]); } was = row;
    }
    this.kind = kind; this.a = la; this.b = lb; this.wait = w0; this.light = l0;
  }
  lash(c, t, n, rp, rr, q, foot, wait) { this.band(c, t, n, rp, rr, 1, q, foot, wait); this.band(c, t, n, rp + 0.006, rr + 0.004, -1, q, foot, wait + 0.12); }
}

// ---- the looks ----
// B: { Y the lay, q how finely, g(x, z) the ground, piece, own: which of its two end posts it draws, turn: how far its leaf has swung }
const seedOf = (p, k) => p.run.no * 7919 + p.n * 211 + k, postSeed = (p, end) => p.run.no * 7919 + 100003 + (end ? p.pb : p.pa) * 37;
const frameOf = ({ a, b }) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, t = [(b[0] - a[0]) / l, 0, (b[1] - a[1]) / l]; return { l, t, n: [-t[2], 0, t[0]] }; };
// (which side of a run is its inside: for a closed one the middle, for an open one its right hand)
const insideOf = (run) => { if (run.inner) return run.inner; let s = 0; if (run.closed) for (let i = 0, P = run.points; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; s += a[0] * b[1] - b[0] * a[1]; } return (run.inner = s < 0 ? -1 : 1); };
const footOf = (B) => (x, y, z) => y - B.g(x, z);
const woodFor = (seed) => WOODS[Math.floor(hash(seed, 21) * WOODS.length)], lightOf = (seed) => 0.84 + 0.34 * hash(seed, 22);
function post(B, [x, z], seed, r, tall, point = 0) { const { Y, q } = B, g = B.g(x, z), top = g + tall; Y.wear(woodFor(seed), lightOf(seed)); Y.log([x, g - DEEP, z], [x + (hash(seed, 31) - 0.5) * 0.03, top - point, z + (hash(seed, 32) - 0.5) * 0.03], r * 1.06, r * 0.94, q, seed, { ends: [false, true], foot: footOf(B), bow: 0.006, point: point && q.sides > 5 ? point : point * 0.999 }); }
// (how high the two posts of a piece stand over the ground, as they are drawn: something hung on one sits on its point)
export const postTops = (p, look, tall) => [0, 1].map((e) => (look === 'palisade' ? tall + 0.24 + 0.24 * (hash(postSeed(p, e), 51) - 0.5) : tall));
const own = (B, f) => { const Y = B.Y; for (const e of [0, 1]) if (B.own[e]) { Y.born = B.own[e]; Y.wait = 0; f(e ? B.piece.b : B.piece.a, postSeed(B.piece, e), e); } Y.born = B.born; };
// (iron: how far apart the bars are, how high the flat ones; near black, warm where rust has begun and paler where the hammer fell. `wood`: back to what the rest is)
const IRONS = { apart: 0.165, rails: [0.34, 1.78], dark: hex('#33322f'), pale: hex('#6d6a64'), tip: [hex('#55534e'), hex('#8d8a83')] };
function iron(Y, s) { Y.wear([0, IRONS.dark, IRONS.pale, 1], 0.9 + 0.24 * hash(s, 22)); Y.kind = IRON; Y.pale = IRONS.tip; } function wood(Y) { Y.kind = BARK; Y.pale = PALE; }
function ironPost(B, [x, z], s, r, tall) { const { Y, q } = B, g = B.g(x, z), foot = footOf(B), f = { ...q, sides: q.sides > 5 ? 8 : 5, rings: 1 }; iron(Y, s); Y.log([x, g - DEEP, z], [x, g + tall - 0.09, z], r, r, f, s, { ends: [false, true], foot, bow: 0, point: 0.09 }); if (q.rope) for (const y of [0.04, tall - 0.2]) Y.log([x, g + y, z], [x, g + y + 0.07, z], r * 1.34, r * 1.34, f, s + 1, { ends: [false, false], foot, bow: 0 }); wood(Y); }
const LOOK = {
  // posts, and three rails lashed on, the pieces turn about on the two sides of their posts, so each rail runs on past its post beside the next one's
  rails(B) {
    const { Y, q, piece: p } = B, { l, t, n } = frameOf(p), R = 0.082, run = p.run, last = run.closed && run.pieces.length % 2 === 1 && p.n === run.pieces.length - 1, side = p.n % 2 ? -1 : 1, N = n.map((v) => v * side), foot = footOf(B), ga = B.g(...p.a), gb = B.g(...p.b);
    own(B, (at, s) => post(B, at, s, R * (0.93 + 0.16 * hash(s, 1)), LOOKS.rails.tall + 0.1 * (hash(s, 2) - 0.25)));
    railsFor(LOOKS.rails.tall).forEach((h, i, all) => { const up1 = i / (all.length - 1); // (the topmost of them comes last, however many there are)
      const s = seedOf(p, i * 13), r = 0.047 + 0.013 * hash(s, 41), flip = (p.n + i) % 2, y = h + (hash(s, 42) - 0.5) * 0.05 + (last ? (up1 === 1 ? -0.13 : 0.13) : 0), e0 = 0.13 + 0.17 * hash(s, 43), e1 = 0.13 + 0.17 * hash(s, 44), up = (gb - ga) / l, off = R + r - 0.008, hangs = Y.hurt ? Math.max(0, Y.hurt.k - 0.25 - 0.3 * hash(s, 77)) * h : 0, at = (d) => [p.a[0] + t[0] * d + N[0] * off, ga + up * d + y - hangs * Math.max(0, d / l), p.a[1] + t[2] * d + N[2] * off];
      Y.wait = 0.3 + up1 * 0.28; Y.wear(woodFor(s), lightOf(s)); Y.log(at(-e0), at(l + e1), flip ? r * 1.12 : r * 0.86, flip ? r * 0.86 : r * 1.12, q, s, { ends: [q.ends, q.ends], foot, bow: 0.015 });
      for (const [P, g, k] of [[p.a, ga, 0], [p.b, gb, 1]]) Y.lash([P[0], g + y, P[1]], t, N, R, r, q, foot, 0.72 + up1 * 0.2 + k * 0.05);
    });
  },
  // whole logs side by side, cut to points, tied to one long pole along the inside: a stouter, taller one where two pieces meet (they are what is counted, and what a corner turns on), and between two of them as
  // many as fill the length with none too thick to carry: each as thick as it grew and touching the next, each on its own ground, so that the wall goes up a slope log by log
  palisade(B) {
    const { Y, q, piece: p } = B, { l, t, n } = frameOf(p), foot = footOf(B), tall = LOOKS.palisade.tall, R = 0.15, inner = insideOf(p.run), N = n.map((v) => v * inner), up = 1.52, gy = (d) => mix(B.g(...p.a), B.g(...p.b), d / l), side = (v) => 255 - Math.round(125 * Math.max(0, Math.abs(v[0] * t[0] + v[2] * t[2]) - 0.35));
    // (its tip: pale where the axe has just been, grey on another that has stood a while)
    // (clawed, `d` metres along: where they were at it is torn first, and it spreads; a log that is nearly through leans out, dragged at its top, and now and then its top is broken off, the wood pale there)
    const H = Y.hurt, all1 = H ? H.k : 0, mid1 = 0.32 + 0.36 * hash(seedOf(p, 3), 71), tornAt = (d, s) => (H ? Math.max(0, Math.min(1, (1.5 * all1 + 0.2 - 0.85 * Math.abs(d / l - mid1) - 0.1 * hash(s, 72)) / 0.9)) : 0);
    const one = (x, z, s, r, high, d) => { const w = tornAt(d, s), far1 = Math.max(0, (w * all1 - 0.36) / 0.64), out = far1 * (0.1 + 0.34 * hash(s, 73) ** 2), side1 = far1 * 0.5 * (hash(s, 75) - 0.5), broke = hash(s, 74) < 0.3 ? Math.max(0, Math.min(1, (far1 - 0.1) / 0.08)) : 0, snap = broke * (0.35 + 0.5 * hash(s, 76)); if (H) H.k = w;
      const h = high - snap + 0.24 * (hash(s, 51) - 0.5), k = r * (1.7 + 0.8 * hash(s, 52)) * (1 - 0.45 * broke), g = B.g(x, z), old = (1 - broke) * hash(s, 57); Y.pale = PALE.map((c) => c.map((v, i) => mix(v, GREYED[i] * (c === PALE[0] ? 0.55 : 1), old * old))); Y.wear(woodFor(s), lightOf(s)); Y.log([x, g - DEEP, z], [x + (hash(s, 53) - 0.5) * 0.07 - N[0] * out + t[0] * side1, g + h - k, z + (hash(s, 54) - 0.5) * 0.07 - N[2] * out + t[2] * side1], r * 1.05, r * 0.93, q, s, { ends: [false, true], foot, bow: 0.006, point: k, shade: side }); Y.pale = PALE; if (H) H.k = all1; };
    own(B, (at, s, e) => one(at[0], at[1], s, R * (0.94 + 0.12 * hash(s, 58)), tall + 0.24, e ? l : 0));
    const room = Math.max(0.1, l - 2 * R * 0.94), m = logsIn(l) - 1, W = Array.from({ length: m }, (_, i) => 0.8 + 0.4 * hash(seedOf(p, i * 17 + 17), 56)), all = W.reduce((x, v) => x + v, 0); let d = R * 0.94;
    W.forEach((v, i) => { const s = seedOf(p, i * 17 + 17), wide = room * v / all, off = (hash(s, 55) - 0.5) * 0.05; d += wide / 2; Y.wait = LOGS.first + (LOGS.last - LOGS.first) * (i + 1) / m; one(p.a[0] + t[0] * d + n[0] * off, p.a[1] + t[2] * d + n[2] * off, s, wide / 2 * 1.05, tall, d); d += wide / 2; });
    const s = seedOf(p, 7), r = 0.05, w = R, y = up + (p.n % 2 ? 0.055 : -0.055), hangs = Math.max(0, all1 - 0.55) * (hash(s, 77) < 0.5 ? 1 : -1), at = (d) => [p.a[0] + t[0] * d + N[0] * (w + r + 0.012), gy(d) + y - Math.max(0, hangs * (d - l / 2)) * 0.9, p.a[1] + t[2] * d + N[2] * (w + r + 0.012)]; Y.wait = LOGS.pole; Y.wear(woodFor(s), lightOf(s)); Y.log(at(-0.16), at(l + 0.16), r, r * 0.9, q, s, { ends: [q.ends, q.ends], foot, bow: 0.004 });
    for (const [i, k] of [[0, 0.02], [1, 0.36], [2, 0.68]]) { const d = l * k + 0.02; Y.lash([p.a[0] + t[0] * d, gy(d) + y, p.a[1] + t[2] * d], t, N, w * 0.96, r, q, foot, LOGS.rope + 0.1 * i); }
  },
  // big stones laid dry, course on course, wider at the foot, with a taller one stood on end where two pieces meet (stonework.js; until that is there, nothing)
  stone(B) {
    if (!B.stones) return; const { piece: p } = B, { t } = frameOf(p), corner = (o) => { if (!o) return false; const f = frameOf(o).t; return Math.abs(f[0] * t[0] + f[2] * t[2]) < 0.94; };
    own(B, (at, s, e) => B.stones.standing(B, at, s, corner(B.sides[e]) ? { hx: 0.46, hz: 0.46 } : {})); B.stones.wall(B);
  },
  // iron: square-shouldered posts, two flat bars from post to post, and upright bars drawn out to a point, each with its own hammer marks; the bars go through the flat ones, a collar beaten on where they cross
  iron(B) {
    const { Y, q, piece: p } = B, { l, t } = frameOf(p), foot = footOf(B), tall = LOOKS.iron.tall, ga = B.g(...p.a), gb = B.g(...p.b), at = (d, y) => [p.a[0] + t[0] * d, mix(ga, gb, d / l) + y, p.a[1] + t[2] * d];
    own(B, (at0, s) => ironPost(B, at0, s, LOOKS.iron.post * 0.72, tall + 0.2)); const m = Math.max(2, Math.round(l / IRONS.apart)), bars = { ...q, sides: q.sides > 5 ? 6 : 4, rings: 1 };
    // (leant on and clawed: its bars are bent aside where they were at it, in at the top; now and then one is broken off at the upper rail)
    const H = Y.hurt, N = H ? H.n : [0, 0, 0], mid1 = 0.32 + 0.36 * hash(seedOf(p, 3), 71), bent = (d) => (H ? Math.max(0, Math.min(1, 1.5 * H.k - 0.1 - 0.8 * Math.abs(d / l - mid1))) : 0);
    for (let i = 1; i < m; i++) { const s = seedOf(p, i * 17 + 5), d = l * i / m, w = bent(d), g = B.g(p.a[0] + t[0] * d, p.a[1] + t[2] * d), broke = w > 0.45 && hash(s, 74) < 0.3 ? Math.min(1, (w - 0.45) / 0.1) : 0, h = tall - 0.16 + 0.02 * (hash(s, 2) - 0.5) - broke * (0.3 + 0.5 * hash(s, 76)), out = w * (0.1 + 0.4 * hash(s, 73)), side = w * 0.62 * (hash(s, 75) - 0.5); Y.wait = 0.1 + 0.55 * i / m; iron(Y, s); Y.log([p.a[0] + t[0] * d, g - 0.3, p.a[1] + t[2] * d], [p.a[0] + t[0] * (d + side) + N[0] * out, g + h - 0.3 * (out * out + side * side), p.a[1] + t[2] * (d + side) + N[2] * out], 0.0175, 0.016, bars, s, { ends: [false, true], foot, bow: 0.003 + 0.055 * w * hash(s, 77), point: broke ? 0.05 : 0.15, ...(w > 0 ? { rings: 3 } : {}) }); wood(Y); }
    for (const [k, y] of IRONS.rails.entries()) { const s = seedOf(p, 3 + k); Y.wait = 0.75 + 0.12 * k; iron(Y, s); Y.log(at(0, y), at(l, y), 0.027, 0.027, bars, s, { ends: [false, false], foot, bow: 0.002 }); if (q.rope) for (let i = 1; i < m; i++) { const d = l * i / m; Y.log(at(d, y - 0.035), at(d, y + 0.035), 0.034, 0.034, bars, s, { ends: [false, false], foot, bow: 0 }); } wood(Y); }
  },
  // thin branches woven in and out of stakes, row on row
  wattle(B) {
    const { Y, q, piece: p } = B, { l, t, n } = frameOf(p), foot = footOf(B), tall = LOOKS.wattle.tall, m = Math.max(2, Math.round(l / 0.4)), g = Array.from({ length: m + 1 }, (_, j) => B.g(p.a[0] + t[0] * l * j / m, p.a[1] + t[2] * l * j / m));
    own(B, (at, s) => post(B, at, s, 0.055, tall + 0.16 + 0.1 * hash(s, 61), 0.11));
    for (let j = 1; j < m; j++) { const s = seedOf(p, 300 + j), d = l * j / m, x = p.a[0] + t[0] * d, z = p.a[1] + t[2] * d; Y.wait = 0.08 + 0.03 * j; Y.wear(woodFor(s), lightOf(s)); Y.log([x, g[j] - 0.4, z], [x + (hash(s, 62) - 0.5) * 0.05, g[j] + tall + 0.06 + 0.16 * hash(s, 63), z + (hash(s, 64) - 0.5) * 0.05], 0.031, 0.024, { ...q, sides: Math.min(q.sides, 6) }, s, { ends: [false, q.ends], foot, bow: 0.01, rings: 1 }); }
    weave(B, m, tall - 0.06, 0.05, (j, off) => { const d = l * j / m, k = Math.min(m, Math.max(0, j)), a = Math.floor(k), b = Math.min(m, a + 1); return [p.a[0] + t[0] * d + n[0] * off, mix(g[a], g[b], k - a), p.a[1] + t[2] * d + n[2] * off]; }, n, 0.2, 0.07);
  },
};
// (the rods of a woven piece: `m` spans, from `low` to `high` over the ground; at(span, off): the place and its ground's height; pad: how far a rod runs past the last stake, in spans)
function weave(B, m, high, low, at, n, wait, pad) {
  const { Y, q, piece: p } = B, foot = footOf(B), rows = q.rods;
  if (!rows) {          // (far off: one sheet, its weave worked out in the shader)
    Y.kind = WOVEN; Y.wear(RODS[0], 1); Y.wait = wait; for (const s of [1, -1]) { let was = null; for (let j = 0; j <= m; j++) { const a = at(j, s * 0.02), N = n.map((v) => v * s), lo = Y.at([a[0], a[1] + low - 0.03, a[2]], N, j, 0, low), hi = Y.at([a[0], a[1] + high, a[2]], N, j, 18, high); if (was) { if (s > 0) { Y.tri(was[0], hi, was[1]); Y.tri(was[0], lo, hi); } else { Y.tri(was[0], was[1], hi); Y.tri(was[0], hi, lo); } } was = [lo, hi]; } } Y.kind = BARK; return;
  }
  const step = (high - low) / rows, r = step * 0.56, sides = q.sides > 8 ? 5 : 4;
  for (let k = 0; k < rows; k++) {
    const s = seedOf(p, 500 + k * 7), wood = RODS[Math.floor(hash(s, 1) * RODS.length)], v0 = hash(s, 2), fat = r * (0.86 + 0.3 * hash(s, 3)), N0 = Y.n, cols = m * 2, tall = 8 * 6.283 * r; Y.wear(wood, 0.8 + 0.42 * hash(s, 4)); Y.wait = wait + 0.75 * k / rows;
    for (let j = 0; j <= cols; j++) {
      const e = j === 0 ? -pad * (0.6 + hash(s, 5)) : j === cols ? m + pad * (0.6 + hash(s, 6)) : j / 2, w = (Math.round(j / 2) + k) % 2 ? 1 : -1, off = j % 2 ? 0 : w * (0.026 + r * 0.5), c = at(e, off), y = c[1] + low + step * (k + 0.5) + 0.018 * (hash(s, 10 + j) - 0.5) + 0.02 * Math.sin(e * 1.3 + k * 2.1);
      for (let i = 0; i <= sides; i++) { const a = i / sides * 6.2832 + 0.4, N = [n[0] * Math.cos(a), Math.sin(a), n[2] * Math.cos(a)]; Y.ao = Math.round(255 * (0.72 + 0.28 * Math.min(1, Math.abs(Math.cos(a)) * 1.3)) * (j % 2 ? 0.9 : w * Math.cos(a) > 0 ? 1 : 0.62)); Y.at([c[0] + N[0] * fat, y + N[1] * fat, c[2] + N[2] * fat], N, i / sides, v0 + e * 0.4 / tall, y - c[1]); }
      if (j) for (let i = 0; i < sides; i++) { const a = N0 + (j - 1) * (sides + 1) + i, b = a + sides + 1; Y.tri(a, b + 1, a + 1); Y.tri(a, b, b + 1); }
    }
  }
  Y.ao = 255;
}
// A GATE: two stouter posts, taller, and a leaf of the same work hung on the first with rope, its foot riding over the ground as it swings. A WIDE one (two bays: fence.js) has two leaves that meet in
// the middle, the second hung on the second post. It is laid in two halves, a post and its leaf each (B.half 0 or 1), each in a place of its own in the mesh, for both would not go into one.
// (run.how, to be looked at only, not walked through: 'one' long leaf on the first post, or one that 'slides' along the wall)
function gate(B) {
  const { Y, piece: p } = B, how = (p.bays > 1 && p.run.how) || 'two', q = how === 'two' || B.q.rings === 1 ? B.q : FINE[0], look = LOOKS[B.look].gate || B.look, tall = LOOKS[look].tall, foot = footOf(B), { l: whole } = frameOf(p), rp = postOf(p), two = p.bays > 1, pair = two && how === 'two', h = two ? B.half : 0, A = h ? p.b : p.a, l = pair ? whole / 2 : whole, slid = how === 'slides' ? Math.abs(B.turn) / GATE.wide * (whole - 0.5) : 0, turned = how === 'slides' ? 0 : h ? -B.turn : B.turn, side = h ? -1 : 1;
  own(B, (at, s, e) => { if (two && e !== h) return; if (B.look === 'iron') ironPost(B, at, s, rp, tall + 0.34); else if (LOOKS[B.look].tier === 'wood') post(B, at, s, rp, tall + 0.34 + 0.06 * hash(s, 3), look === 'rails' ? 0 : 0.24); else if (B.stones) B.stones.standing(B, at, s, { hx: 0.25, hz: 0.29, tall: tall + 0.3 }); });
  const c = Math.cos(turned), s = Math.sin(turned), f = frameOf(p).t.map((v) => v * side), t = [f[0] * c - f[2] * s, 0, f[0] * s + f[2] * c], n = [-t[2] * side, 0, t[0] * side], from = rp + 0.05, to = pair ? l - 0.015 : l - rp - 0.05, long = to - from, ga = B.g(...A), end = [A[0] + t[0] * l, A[1] + t[2] * l], gb = Math.max(B.g(...end), ga - 0.5), clear = 0.09, at = (d, y, off = 0) => { d -= slid; if (how === 'slides') off += 0.36; return [A[0] + t[0] * d + n[0] * off, mix(ga, gb, d / l) + y, A[1] + t[2] * d + n[2] * off]; }, S = (k) => seedOf(p, 900 + h * 60 + k);
  if (h && !pair) return;
  const bar = (a, b, r, k, wait, pt = 0) => { Y.wait = wait; Y.wear(woodFor(S(k)), lightOf(S(k))); Y.log(a, b, r, r * 0.9, q, S(k), { ends: [q.ends, q.ends || !!pt], foot, bow: 0.004, point: pt }); };
  // (iron: a frame, its upright bars, one flat bar from corner to corner; hung on two rings beaten round the post)
  if (look === 'iron') {
    const f = { ...q, sides: q.sides > 5 ? 6 : 4, rings: 1 }, rod = (a, b, r, k, wait, pt = 0) => { Y.wait = wait; iron(Y, S(k)); Y.log(a, b, r, r, f, S(k), { ends: [false, !!pt], foot, bow: 0.001, point: pt }); wood(Y); }, m = Math.max(3, Math.round(long / (pair || q.rings > 1 ? IRONS.apart : 0.3))), hi = tall - 0.2;
    for (const [i, y] of [clear + 0.06, 1.0, hi - 0.08].entries()) rod(at(from, y), at(to, y), 0.026, 10 + i, 0.7); for (const [i, d] of [from, to].entries()) rod(at(d, clear), at(d, hi), 0.03, 20 + i, 0.35); for (let i = 1; i < m; i++) rod(at(from + long * i / m, clear + 0.05), at(from + long * i / m, hi), 0.016, 30 + i, 0.4 + 0.25 * i / m, 0.13); rod(at(from, clear + 0.08, 0.03), at(to, hi - 0.1, 0.03), 0.02, 60, 0.8); for (const y of [0.42, tall - 0.42]) rod([A[0], ga + y - 0.05, A[1]], [A[0], ga + y + 0.05, A[1]], rp * 1.3, 70, 0.9); return;
  }
  if (look === 'palisade') {
    const m = Math.max(3, Math.round(long / (pair || q.rings > 1 ? 0.19 : 0.36))), r = long / m / 2; for (let i = 0; i < m; i++) { const d = from + r + i * 2 * r, k = 0.15 + 0.05 * hash(S(i), 8); bar(at(d, clear + 0.03 * hash(S(i), 7)), at(d, tall - 0.12 - k + 0.12 * hash(S(i), 9)), r * 1.03, i, 0.25 + 0.4 * i / m, k); }
    for (const [i, y] of [[0, 0.5], [1, 1.6]]) { bar(at(from - 0.02, y, r + 0.045), at(to - 0.01, y, r + 0.045), 0.05, 40 + i, 0.7); for (let k = 0; k < m; k += 2) Y.band(at(from + r + k * 2 * r, y), t, n, r, 0.05, k % 4 ? 1 : -1, q, foot, 0.9 + 0.03 * k, 0.018); }
    bar(at(from + 0.05, 0.56, r + 0.12), at(to - 0.05, 1.54, r + 0.12), 0.045, 44, 0.8);
  } else {
    const r = 0.042, hi = tall - 0.04, rails = look === 'rails' ? railsFor(tall) : [0.2, hi - 0.1]; bar(at(from + r, clear), at(from + r, hi + 0.05), r * 1.1, 0, 0.25); bar(at(to - r, clear), at(to - r, hi + 0.05), r * 1.1, 1, 0.3);
    rails.forEach((y, i, all) => { const late = 0.1 * i * Math.min(1, 2 / (all.length - 1)); bar(at(from - 0.02, y, r * 1.8), at(to + 0.02, y, r * 1.8), r * 0.95, 10 + i, 0.42 + late); for (const d of [from + r, to - r]) Y.lash(at(d, y), t, n, r, r * 0.95, q, foot, 0.8 + late); });
    if (look === 'rails') bar(at(from + 0.06, rails[0] + 0.03, -r * 1.7), at(to - 0.06, rails.at(-1) - 0.03, -r * 1.7), r * 0.85, 20, 0.7); else { for (const k of [1, 2]) bar(at(from + long * k / 3, clear + 0.04), at(from + long * k / 3, hi), 0.024, 30 + k, 0.4); weave(B, 3, hi - 0.03, clear + 0.06, (j, off) => { const e = Math.max(0.04, Math.min(2.96, j)), x = at(from + long * e / 3, 0, off); return x; }, n, 0.45, 0); }
  }
  // (its hinges: rope round the post and the leaf's first upright; the two that hold it when it is shut are on the other side of the post)
  const u = look === 'palisade' ? 0.09 : 0.046; for (const y of [0.42, tall - 0.28]) { Y.band([A[0], ga + y, A[1]], [0, 1, 0], t, rp, u, 0, { ...q }, foot, 0.95, 0.03); }
}

// ---- the shader ----
const VERT = `
attribute vec4 fUv, fKind, fA, fB, fPiece; attribute vec3 fSeat; uniform vec3 fEye; uniform vec2 fBand, fSeats[3]; uniform float fClock, fNear, fStruck; uniform vec4 fHit[${HITS}], fPush[${HITS}];
varying vec4 vFU, vFK, vFG; varying vec3 vFA, vFB, vFW; vec3 fAt;
void fenceSet() {
  float far = distance(fPiece.xy, fEye.xz), born = abs(fPiece.z), k = fPiece.z >= 0.0 ? clamp((fClock - born - fPiece.w) / 0.3, 0.0, 1.0) : 1.0 - clamp((fClock - born - 0.35 * max(0.0, 1.1 - fPiece.w)) / 0.28, 0.0, 1.0), cord = fKind.x == ${CORD}.0 ? 1.0 : 0.0;
  float swap = smoothstep(fBand.x, fBand.y, far), gone = fNear > 0.5 ? swap : 1.0 - swap; fAt = position; vFW = position;
  fAt.y += (1.0 - cord) * (1.0 - k * k) * ${DROP} + fSeat.x * smoothstep(fSeats[0].x, fSeats[0].y, far) + fSeat.y * smoothstep(fSeats[1].x, fSeats[1].y, far) + fSeat.z * smoothstep(fSeats[2].x, fSeats[2].y, far);
  // (struck: every log knocks and rings by itself, to and fro and from side to side (that is what is seen of it from straight in front), most at its top, and comes to rest; leant on: pressed over slowly, held trembling, and let go. Stones do not move; a rope goes with its logs)
  if (fStruck > 0.5 && fKind.x != ${STONE}.0) {
    float mine = cord > 0.5 ? 0.5 : fract(fPiece.w * 37.7 + dot(fPiece.xy, vec2(0.31, 0.17))), high = max(0.0, fUv.z) / 2.3, give = (fKind.x == ${IRON}.0 ? 0.35 : 1.0) * high * sqrt(high);
    for (int i = 0; i < ${HITS}; i++) {
      vec4 h = fHit[i], p = fPush[i]; float t = fClock - h.z - (p.z > 0.0 ? 0.0 : 0.05 * mine), s = 0.0; if (h.w <= 0.0 || t < 0.0 || t > p.z + 1.5) continue;
      if (p.z > 0.0) s = t < p.z ? smoothstep(0.0, p.z * 0.52, t) * (0.94 + 0.06 * mine + 0.03 * sin(t * 31.0 + mine * 6.0)) : exp(-4.5 * (t - p.z)) * cos((t - p.z) * (17.0 + 5.0 * mine)); else s = sin(t * (44.0 + 15.0 * mine)) * exp(-4.4 * t) * (0.65 + 0.7 * mine);
      float hard = h.w * give * (p.w < 0.0 ? 1.0 - step(0.05, distance(fPiece.xy, h.xy)) : 1.0 - smoothstep(0.3 * p.w, p.w, distance(position.xz, h.xy))); if (p.z <= 0.0) fAt.xz += vec2(-p.y, p.x) * (1.0 - cord) * hard * (mine > 0.5 ? 0.8 : -0.8) * sin(t * (36.0 + 17.0 * fract(mine * 7.3))) * exp(-4.4 * t); s *= hard; fAt.xz += p.xy * s; fAt.y -= s * s * 0.5 / max(fUv.z, 0.6);
    }
  }
  vFU = fUv; vFK = fKind; vFA = pow(fA.rgb, vec3(2.2)); vFB = pow(fB.rgb, vec3(2.2)); vFG = vec4(gone, k, fA.w, fB.w);
#ifndef FENCE_DEPTH
  if (gone >= 1.0) fAt = vec3(0.0);
#endif
}
`, FRAG = `
varying vec4 vFU, vFK, vFG; varying vec3 vFA, vFB, vFW; uniform float fNear; uniform sampler2D fBark; vec2 fRelief = vec2(0.0);
float fDots(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }
void fenceCut() {
  float d = fDots(gl_FragCoord.xy);
#ifndef FENCE_DEPTH
  if (vFG.x > 0.0 && (fNear > 0.5 ? d < vFG.x : d >= 1.0 - vFG.x)) discard;
#endif
  if (vFK.x > ${CORD}.0 - 0.5 && vFK.x < ${CORD}.0 + 0.5) { if (vFU.w > vFG.y * 1.02) discard; } else if (vFG.y < 1.0 && fDots(gl_FragCoord.xy + 17.0) > vFG.y * 1.8) discard;
}
#ifndef FENCE_DEPTH
float fH(vec2 p) { p = mod(p, 512.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(fH(i), fH(i + vec2(1.0, 0.0)), f.x), mix(fH(i + vec2(0.0, 1.0)), fH(i + 1.0), f.x), f.y); }
vec4 fRead(float s, vec2 q, vec2 gx, vec2 gy) { return textureGrad(fBark, vec2((s + 0.03 + 0.94 * fract(q.x)) / 16.0, q.y), gx, gy); }
vec3 fBump(vec3 pos, vec3 n, vec2 dh, float face) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * face; return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }
// CLAWED: three claws side by side drawn down through the bark, more such strokes the more of it is gone (k), and where it is nearly through its bark torn off in long strips. p: metres along the wall, and over the ground
float fRake(vec2 p, float k) {
  float g = 0.0; for (int i = 0; i < 3; i++) {
    float s = float(i); vec2 c = vec2(p.x * 1.35 + s * 0.37, (p.y - 0.42 - s * 0.17) / 0.62), b = floor(c), f = c - b; float r = fH(b + s * 19.0), a = fH(b + s * 19.0 + 7.0); if (b.y < 0.0 || b.y > 1.0 || r > k * 1.25) continue;
    vec2 m = vec2((f.x - 0.3 - 0.4 * a) / 1.35, (f.y - 0.5) * 0.62); float x = (m.x - (a - 0.5) * 0.9 * m.y) / 0.042, n = floor(x + 0.5), e = 1.0 - pow(abs(m.y + 0.02 * n) / (0.29 - 0.04 * abs(n)), 2.0); if (abs(n) > 1.5 || e <= 0.0) continue; g = max(g, 1.0 - smoothstep(0.34 * sqrt(e) - 0.16, 0.34 * sqrt(e) + 0.02, abs(x - n)));
  } return g;
}
float fTorn(vec2 p, float k) { float band = smoothstep(0.2, 0.6, p.y) * (1.0 - smoothstep(1.45, 2.0, p.y)), n = 0.72 * fN(vec2(p.x * 24.0, p.y * 1.6)) + 0.28 * fN(vec2(p.x * 71.0, p.y * 3.1 + 4.0)); return smoothstep(0.0, 0.07, n * (0.55 + 0.45 * band) - (1.0 - 0.62 * k)); }
vec3 fenceColour() {
  float kind = floor(vFK.x + 0.5), light = vFK.z / 128.0, ao = vFK.w / 255.0; vec3 col; vec2 dx = dFdx(vFU.xy), dy = dFdy(vFU.xy);
  if (kind < 0.5) {          // bark, its furrows dark
    float s = floor(vFK.y + 0.5); vec2 gx = vec2(dx.x / 16.0, dx.y), gy = vec2(dy.x / 16.0, dy.y); vec4 t = fRead(s, vFU.xy, gx, gy); col = mix(vFA, vFB, t.g) * (t.r * 1.25 + 0.22) * (0.55 + 0.9 * t.a);
    // (no log is one tone: weathered here, damp there, a little lichen)
    vec2 w1 = vec2(vFU.x * 4.0, vFU.y * 14.0 + vFK.z * 3.7); float b1 = fN(w1), b2 = fN(w1 * vec2(2.0, 3.1) + 9.0); col *= 0.7 + 0.42 * b1 + 0.2 * b2; col = mix(col, vec3(dot(col, vec3(0.333))) * vec3(1.12, 1.2, 0.98), 0.5 * smoothstep(0.55, 0.85, b2) * smoothstep(0.4, 0.7, b1));
#if FENCE_TIER > 0
    // (its slope from a step across and a step along, each a texel at the least, or close up the picture's own grain would show as steps)
    float ex = max(1.0 / 120.0, max(abs(dx.x), abs(dy.x))), ey = max(1.0 / 1024.0, max(abs(dx.y), abs(dy.y))); vec2 g = vec2((fRead(s, vFU.xy + vec2(ex, 0.0), gx, gy).b - t.b) / ex, (fRead(s, vFU.xy + vec2(0.0, ey), gx, gy).b - t.b) / ey);
    fRelief = vec2(dot(g, dx), dot(g, dy)) * 0.014 * (1.0 - smoothstep(4.0, 22.0, distance(vFW, fEyeF)));
#endif
    if (vFG.z > 0.004) {          // (what the claws laid bare: pale wood, its grain in long threads, the edge of the bark dark round it. Mostly on the side they stand; what is torn off shows on both)
      vec2 p = vec2(vFU.w, vFU.z); float px = fwidth(p.x) / 0.042, fine = 1.0 - smoothstep(0.5, 1.6, px), out1 = smoothstep(0.4, 0.75, vFG.w), rk = mix(0.3 * vFG.z, fRake(p, vFG.z), fine) * out1, tr = fTorn(p, vFG.z) * mix(0.75, 1.0, out1), raw = max(rk, tr), th = fN(vec2(p.x * 210.0, p.y * 7.0));
      col *= 1.0 - 0.5 * fine * smoothstep(0.02, 0.3, raw) * (1.0 - smoothstep(0.3, 0.75, raw)); col = mix(col, mix(vec3(0.27, 0.15, 0.065), vec3(0.58, 0.39, 0.19), 0.3 + 0.7 * th) * (0.8 + 0.3 * b1), smoothstep(0.3, 0.75, raw));
#if FENCE_TIER > 0
      fRelief = mix(fRelief, vec2(dFdx(th), dFdy(th)) * 0.0015, smoothstep(0.3, 0.75, raw)) - vec2(dFdx(raw), dFdy(raw)) * 0.007 * fine;
#endif
    }
  } else if (kind < 1.5) {          // a cut end: heart, rings, a split or two, a rim of bark
    vec2 q = vFU.xy + vFU.w * 31.0; float r = length(vFU.xy), big = fN(q * 2.3), wob = r + 0.1 * (big - 0.5) + 0.03 * (fN(q * 7.0) - 0.5), k = wob * 9.0, w = fwidth(k), ring = smoothstep(0.45, 0.95, fract(k)) * smoothstep(1.0, 0.95, fract(k)); col = mix(vFA, vFB, smoothstep(0.15, 0.5, wob)); col *= 1.0 - 0.34 * ring * (1.0 - smoothstep(0.2, 0.6, w));
    float a = atan(vFU.y, vFU.x), sp = abs(fract(a / 6.2832 * 3.0 + vFU.w * 5.0) - 0.5) * r; col *= 1.0 - 0.5 * (1.0 - smoothstep(0.004, 0.02 + fwidth(r), sp)) * smoothstep(0.9, 0.3, r) * step(0.06, r); col *= 0.86 + 0.28 * fN(vec2(dot(q, vec2(0.8, 0.6)) * 14.0, dot(q, vec2(-0.6, 0.8)) * 2.0)); col = mix(col, vec3(0.055, 0.045, 0.034), smoothstep(0.86, 0.93, r));
  } else if (kind < 2.5) {          // rope: three turns side by side, each twisted
    float a = (vFU.x + 1.0) * 1.5, t = fract(a), n = floor(a), full = sqrt(max(0.0, 1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0))), px = fwidth(a), tw = fract(vFU.y / 0.021 + t * 0.9 + n * 0.37), fade = 1.0 - smoothstep(0.25, 0.7, fwidth(vFU.y / 0.021)); col = mix(vFA, vFB, 0.35 + 0.65 * full) * mix(1.0, 0.3 + 0.7 * full, 1.0 - smoothstep(0.3, 0.9, px)) * (1.0 - 0.45 * fade * smoothstep(0.6, 0.95, tw)) * (0.8 + 0.4 * fN(vec2(vFU.y * 60.0, n * 7.0)));
  } else if (kind < 3.5) {          // hewn with an axe: long pale grain, a chop's edge across it here and there
    vec2 q = vec2(vFU.x * 0.6, vFU.y); float g = fN(vec2(q.x * 26.0 + vFU.w * 90.0, q.y * 7.0)), h = fN(vec2(q.x * 3.0, q.y * 24.0 + vFU.w * 50.0)); col = mix(vFA, vFB, 0.45 + 0.55 * g) * (0.9 + 0.22 * smoothstep(0.4, 0.75, h)); col *= mix(1.0, 0.8, smoothstep(0.75, 1.0, abs(vFU.x)));
  } else if (kind > 5.5) {          // iron from a forge: near black, a paler grain where the hammer fell, rust in its hollows and at its foot
    float a = fN(vFW.xz * 23.0 + vFW.y * vec2(9.0, 13.0)), b = fN(vec2(vFU.x * 9.0, vFU.y * 160.0) + vFW.xz * 3.0), c = fN(vFW.xz * 61.0 + vFW.y * 47.0), near = 1.0 - smoothstep(6.0, 20.0, distance(vFW, fEyeF)); col = mix(vFA, vFB, 0.18 + 0.5 * mix(0.5, a * a, near) + 0.3 * near * smoothstep(0.55, 0.85, b)); col = mix(col, vec3(0.115, 0.045, 0.017) * (0.6 + 0.8 * c), 0.75 * smoothstep(0.6, 0.85, 0.7 * a + 0.3 * c + 0.4 * (1.0 - smoothstep(0.1, 0.7, vFU.z))));
  } else if (kind > 4.5) {          // stone: worn limestone, a bed or two in it, lichen in huddles, its edges dark where the next one lies on it. Its height, for the light on it, out of the same grain
    vec2 q = vFU.xy, w = q * vec2(1.0, 1.25); float a = fN(w * 3.1), b = fN(w * 9.0 + 4.0), c = fN(w * 34.0 + 9.0), wide = max(fwidth(q.x), fwidth(q.y)), fine = 1.0 - smoothstep(0.012, 0.05, wide), bed = smoothstep(0.78, 1.0, abs(sin((q.y * 11.0 + 1.7 * a + 0.5 * b) * 3.14159))) * smoothstep(0.4, 0.75, fN(w * 1.7 + 21.0));
    col = vFA * (0.78 + 0.32 * a + 0.16 * b + 0.2 * (c - 0.5) * fine); col *= 1.0 - 0.22 * bed; col = mix(col, col * vec3(1.16, 0.98, 0.76), 0.55 * smoothstep(0.6, 0.85, fN(w * 2.3 + 33.0)));
    float li = smoothstep(0.62, 0.8, fN(w * 1.9 + 51.0)) * smoothstep(0.5, 0.62, fN(w * 21.0 + 3.0) * 0.8 + 0.2 * b); col = mix(col, mix(vec3(0.33, 0.35, 0.27), vec3(0.42, 0.34, 0.16), step(0.86, fN(w * 1.1 + 70.0))), 0.5 * li);
    float band = max(min(0.045, 0.6 * vFK.y / 200.0), 0.004), e = 1.0 - clamp(vFU.w / band, 0.0, 1.0); col *= 1.0 - 0.45 * e * e; col = mix(col, col * vec3(0.72, 0.86, 0.6), 0.6 * (1.0 - smoothstep(0.1, 0.9, vFU.z + 0.5 * a)));
    // (moss at the foot, and up the joints a little way)
    float wet = 1.0 - smoothstep(0.15, 1.05, vFU.z + 0.5 * (a - 0.5)), mo = smoothstep(0.5, 0.66, 0.62 * fN(w * 4.6 + 80.0) + 0.3 * fN(w * 15.0 + 5.0) + 0.3 * wet + 0.12 * e) * wet; col = mix(col, vec3(0.062, 0.088, 0.028) * (0.65 + 0.7 * c * fine + 0.25 * b), 0.82 * mo);
    // (claws only score it: pale scratches, and the moss off it)
    if (vFG.z > 0.004) col = mix(col, vec3(0.62, 0.6, 0.54) * (0.8 + 0.3 * c), 0.62 * fRake(vec2(q.x * 1.6, vFU.z), vFG.z) * smoothstep(0.4, 0.7, vFG.w) * fine);
#if FENCE_TIER > 0
    float high = (0.55 * b + 0.3 * c * fine + 0.35 * a - 0.3 * bed) * 0.016 * (1.0 - smoothstep(4.0, 22.0, distance(vFW, fEyeF))); fRelief = vec2(dFdx(high), dFdy(high));
#endif
  } else {          // woven, far off
    float y = vFU.y, row = floor(y), t = fract(y), w = 1.0 - smoothstep(0.35, 0.9, fwidth(y)), s = sin((vFU.x + mod(row, 2.0)) * 3.14159 + 1.5708), full = sqrt(max(0.0, 1.0 - (2.0 * t - 1.0) * (2.0 * t - 1.0))); col = mix(vFA, vFB, 0.3 + 0.55 * fH(vec2(row, floor(vFW.x + vFW.z)))) * mix(0.62, (0.3 + 0.7 * full) * (0.72 + 0.28 * s), w);
  }
  col *= light * ao;
  // (the foot: mud dried on it, and dark with damp where it goes in)
  float n1 = fN(vFW.xz * 9.0 + vFW.y * 5.0), n2 = fN(vFW.xz * 31.0 + vFW.y * 23.0), foot = vFU.z, mud = 1.0 - smoothstep(0.04, 0.2 + 0.34 * n1, foot + 0.1 * n2); col = mix(col, vec3(0.062, 0.045, 0.027) * (0.6 + 0.8 * n2), 0.82 * mud); col *= mix(0.45, 1.0, smoothstep(-0.02, 0.36, foot + 0.1 * n1));
  return col;
}
#endif
`;
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('fencework.js: three.js writes its shader another way now (' + a + ')'); return s.replace(a, b); };
function dress(m, U, { depth = false, tier = () => 1 } = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); const D = depth ? '#define FENCE_DEPTH\n' : ''; sh.vertexShader = one(one(one(sh.vertexShader, '#include <common>', '#include <common>\n' + D + VERT), 'void main() {', 'void main() {\nfenceSet();'), '#include <begin_vertex>', 'vec3 transformed = fAt;');
    sh.fragmentShader = one(sh.fragmentShader, '#include <common>', `#include <common>\n${D}#define FENCE_TIER ${tier()}\nuniform vec3 fEyeF;\n` + FRAG);
    if (depth) sh.fragmentShader = one(sh.fragmentShader, '#include <map_fragment>', '#include <map_fragment>\nfenceCut();');
    else sh.fragmentShader = one(one(sh.fragmentShader, '#include <color_fragment>', '#include <color_fragment>\nfenceCut(); diffuseColor.rgb = fenceColour();'), '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#if FENCE_TIER > 0\nnormal = fBump(-vViewPosition, normal, fRelief, faceDirection);\n#endif');
  };
  m.customProgramCacheKey = () => 'fence' + (depth ? 'D' : tier()); return m;
}

// ---- one mesh with a place for each piece ----
class Pool {
  constructor(name, material, [verts, index], group) { this.v = verts; this.k = index; this.room = 0; this.free = []; this.top = 0; this.material = material; this.name = name; this.group = group; this.mesh = null; this.used = new Map(); this.dirty = this.owed = null; }
  grow() {
    const room = Math.max(16, this.room * 2), g = new THREE.BufferGeometry(), old = this.mesh, make = (k, A, n, norm) => { const a = new A(room * this.v * n); if (old) a.set(old.geometry.attributes[k].array); const at = new THREE.BufferAttribute(a, n, norm); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); };
    make('position', Float32Array, 3); make('normal', Int8Array, 4, true); make('fUv', Float32Array, 4); make('fKind', Uint8Array, 4); make('fA', Uint8Array, 4, true); make('fB', Uint8Array, 4, true); make('fPiece', Float32Array, 4); make('fSeat', Float32Array, 3);
    const I = new Uint32Array(room * this.k); if (old) I.set(old.geometry.index.array); const ix = new THREE.BufferAttribute(I, 1); ix.setUsage(THREE.DynamicDrawUsage); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const m = this.mesh = new THREE.Mesh(g, this.material); m.name = this.name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.onAfterRender = () => { this.owed = null; }; this.owed = null; if (this.set) this.set(m); if (old) { m.visible = old.visible; this.group.remove(old); old.geometry.dispose(); } this.group.add(m); for (let s = room - 1; s >= this.room; s--) this.free.push(s); this.room = room; this.dirty = null; this.span();
  }
  span() { this.mesh.geometry.setDrawRange(0, this.top * this.k); }
  put(piece, Y) {
    if (Y.n > this.v || Y.i > this.k) throw new Error(`fencework.js: a piece of ${(piece.p || piece).run.look} has ${Y.n} corners and ${Y.i} of triangles, and its place holds ${this.v} and ${this.k}`);
    let s = this.used.get(piece); if (s === undefined) { if (!this.free.length) this.grow(); s = this.free.pop(); this.used.set(piece, s); } if (s >= this.top) { this.top = s + 1; this.span(); }
    const G = this.mesh.geometry, A = G.attributes, o = s * this.v, put = (a, src, n) => a.array.set(src.subarray(0, Y.n * n), o * n); put(A.position, Y.P, 3); put(A.normal, Y.N, 4); put(A.fUv, Y.U, 4); put(A.fKind, Y.K, 4); put(A.fA, Y.A, 4); put(A.fB, Y.B, 4); put(A.fPiece, Y.D, 4); put(A.fSeat, Y.S, 3);
    const I = G.index.array, b = s * this.k; for (let i = 0; i < Y.i; i++) I[b + i] = Y.I[i] + o; I.fill(0, b + Y.i, b + this.k); this.mark(s);
  }
  drop(piece) { const s = this.used.get(piece); if (s === undefined) return; this.used.delete(piece); this.free.push(s); this.mesh.geometry.index.array.fill(0, s * this.k, (s + 1) * this.k); this.mark(s); if (s === this.top - 1) { const L = new Set(this.used.values()); while (this.top > 0 && !L.has(this.top - 1)) this.top--; this.free.sort((a, b) => b - a); this.span(); } }
  mark(s) { const d = this.dirty; this.dirty = d ? [Math.min(d[0], s), Math.max(d[1], s)] : [s, s]; }
  // (only what changed goes to the graphics card: all of it since this mesh was last in a picture, for an island may be stepped many times with nobody looking at it)
  send() { if (!this.dirty || !this.mesh) return; const w = this.owed, d = this.dirty, [a, b] = this.owed = w ? [Math.min(w[0], d[0]), Math.max(w[1], d[1])] : d, G = this.mesh.geometry, go = (at, n) => { at.updateRange.offset = a * n; at.updateRange.count = (b - a + 1) * n; at.needsUpdate = true; }; for (const k in G.attributes) go(G.attributes[k], this.v * G.attributes[k].itemSize); go(G.index, this.k); this.dirty = null; }
  empty() { if (this.mesh) { this.group.remove(this.mesh); this.mesh.geometry.dispose(); } this.mesh = null; this.room = this.top = 0; this.free = []; this.used.clear(); this.dirty = this.owed = null; }
  get tris() { return this.used.size; }
}

export function makeFencework({ L, land, group, flora, fine = 1, full = 26, ground = 'normal', tier = 'normal' }) {
  let T = tier === 'potato' ? 0 : 1, clock = 10, nextHit = 0, still = 0, Yg = [], on = true, eyeWas = null; const holder = new THREE.Group(); holder.name = 'fence'; group.add(holder);
  const U = { fEye: { value: new THREE.Vector3() }, fBand: { value: new THREE.Vector2(full * 0.72, full) }, fSeats: flora._seats || { value: [0, 1, 2].map(() => new THREE.Vector2(1e8, 1e9)) }, fClock: { value: clock }, fStruck: { value: 0 }, fHit: { value: Array.from({ length: HITS }, () => new THREE.Vector4(0, 0, -99, 0)) }, fPush: { value: Array.from({ length: HITS }, () => new THREE.Vector4(1, 0, 0, 1)) }, fBark: flora.uniforms.uBark }; U.fEyeF = U.fEye;
  const lit = (near) => { const m = dress(new THREE.MeshLambertMaterial(), { ...U, fNear: { value: near } }, { tier: () => T }); m.userData.program = 'fence'; wetThing(m, 0.42); land.water.seen(m); return m; }, mats = [lit(1), lit(0)], deep = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { ...U, fNear: { value: 0 } }, { depth: true });
  const near = new Pool('fence near', mats[0], NEAR_CAP[fine], holder), far = new Pool('fence far', mats[1], FAR_CAP, holder), Y = new Lay(), recs = new Map(), moving = new Set();
  near.set = (m) => { m.receiveShadow = true; m.userData.look = 'fence'; }; far.set = (m) => { m.receiveShadow = m.castShadow = true; m.customDepthMaterial = deep; m.userData.look = 'fence'; };
  // (the walls of stone, made when one is first planned or stands: until they are there a piece of one is known and nothing of it is drawn)
  let way = (typeof location !== 'undefined' && new URLSearchParams(location.search).get('stones')) || 'fitted';          // (stonework.js WAYS; ?stones=slabs in the address, or the lab's window, shows another)
  const stones = new Map(), making = new Map(), wayOf = (p) => p.run.way || way; const idle = () => new Promise((ok) => (typeof requestIdleCallback === 'function' ? requestIdleCallback(ok, { timeout: 120 }) : setTimeout(ok, 0)));
  const quarry = (way) => { if (!making.has(way)) making.set(way, import('./stonework.js?v=5').then((m) => m.makeStones({ way, breathe: idle })).then((s) => { stones.set(way, s); for (const [p, r] of recs) if (r.look === 'stone' && wayOf(p) === s.way) draw(p); })); return making.get(way); };
  function setGround(t) { Yg = (GROUND_STEPS[t] || GROUND_STEPS.normal).map((s) => drawnHeight(L, s[1])); } setGround(ground);
  // (one piece laid out: its own things by its own moment, a post it shares by the first of the two)
  function lay(p, q, half = 0) {
    const r = recs.get(p), run = p.run, n = run.pieces.length, side = (k) => { const o = run.closed ? run.pieces[(k + n) % n] : run.pieces[k], w = o && o !== p ? recs.get(o) : null; return w && w.look === r.look ? w : null; }, a = side(p.n - 1), b = side(p.n + 1); Y.clear(); Y.mid = [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]; Y.born = r.born; const hurt = r.hurt ?? p.hurt; if (hurt > 0) { const f = frameOf(p), inner = insideOf(run); Y.hurt = { k: Math.min(1, hurt / strongOf(p)), n: f.n.map((v) => v * inner), t: f.t, o: p.a }; }
    // (who draws a post that two pieces share: the one after it, unless that one is not there or is going. A gate draws both of its own, for they are stouter: each comes down round the slim
    //  one that stood there, which its neighbour lets go of only then, and goes from round it again, so that no post changes its size before the eye)
    const alive = (o) => o && o.born > 0, g = (o) => alive(o) && o.p.gate; let at0 = r.born, at1 = r.born;
    if (p.gate) { if (g(a)) at0 = null; if (r.born < 0 && g(b)) at1 = null; }
    else { if (g(a) ? a.set : r.born < 0 && alive(a)) at0 = null; else if (alive(a) && !g(a)) at0 = Math.min(at0, a.born); if (g(b) ? b.set : alive(b)) at1 = null; }
    const near4 = new Map(), G = (x, z) => { const k = Math.round(x * 8) * 100003 + Math.round(z * 8); let h = near4.get(k); if (h === undefined) near4.set(k, h = Yg[0](Math.round(x * 8) / 8, Math.round(z * 8) / 8)); return h; }, B = { Y, q, g: G, piece: p, own: [at0, at1], born: r.born, turn: r.turn, look: r.look, half, stones: stones.get(wayOf(p)), sides: [run.closed ? run.pieces[(p.n - 1 + n) % n] : run.pieces[p.n - 1], run.closed ? run.pieces[(p.n + 1) % n] : run.pieces[p.n + 1]].map((o) => (o === p ? null : o)), ends: [a, b].map((o) => !alive(o) || !!o.p.gate) };
    if (p.gate) gate(B); else LOOK[r.look](B);
    for (let i = 0; i < Y.n; i++) { const x = Y.P[i * 3], z = Y.P[i * 3 + 2]; if (!i || i % 5 === 0) { let was = Yg[0](x, z); for (let k = 0; k < 3; k++) { const h = k + 1 < Yg.length ? Yg[k + 1](x, z) : was; seatNow[k] = h - was; was = h; } } Y.S.set(seatNow, i * 3); }
    return Y;
  }
  const seatNow = [0, 0, 0], beside = (p) => { const L2 = p.run.pieces, n = L2.length, out = []; for (const d of [-1, 1]) { const o = p.run.closed ? L2[(p.n + d + n) % n] : L2[p.n + d]; if (o && o !== p && recs.has(o)) out.push(o); } return out; };
  // (a wide gate's second half has a place of its own: its key there is this twin of the piece)
  const twin = (p) => (p.gate && p.bays > 1 ? (p.twin ||= { p }) : null), putIn = (pool, p, q) => { pool.put(p, lay(p, q)); const o = twin(p); if (o) pool.put(o, lay(p, q, 1)); }, dropFrom = (pool, p) => { pool.drop(p); if (p.twin) pool.drop(p.twin); };
  function draw(p) { if (recs.get(p).look === 'stone' && !stones.has(wayOf(p))) quarry(wayOf(p)); putIn(far, p, PLAIN); if (near.used.has(p)) putIn(near, p, FINE[fine]); }
  const W = {
    holder, U, get busy() { return moving.size > 0; }, get size() { return recs.size; }, get clock() { return clock; }, recs,
    stand(p, { secs = UP_SECS } = {}) { const was = recs.get(p); if (was && was.born > 0) return; recs.set(p, { p, look: lookOf(p), born: secs > 0 ? clock : 0.001, turn: turnOf(p), v: 0, done: 0, set: !(secs > 0), hurt: p.hurt || 0 }); if (secs > 0) moving.add(p); draw(p); for (const o of beside(p)) draw(o); },
    fall(p) { const r = recs.get(p); if (!r || r.born < 0) return; r.born = -clock; r.done = clock + DOWN_SECS; moving.add(p); draw(p); for (const o of beside(p)) draw(o); },
    // (made of something else where it stands: what it was comes down out of what it is now going up)
    change(p) {
      const r = recs.get(p); if (!r || r.born < 0) return; if (r.look === lookOf(p)) return; const old = { ...p, twin: null, look: r.look }; dropFrom(far, p); dropFrom(near, p); recs.delete(p); moving.delete(p);
      recs.set(old, { ...r, p: old, born: -clock, done: clock + DOWN_SECS }); moving.add(old); draw(old); W.stand(p); recs.get(p).turn = r.turn;
    },
    wear(p, wait = 0) { const r = recs.get(p); if (r && r.born > 0) { r.mends = clock + wait; moving.add(p); } },
    tops: postTops, strike({ x, z, nx = 0, nz = 1, k = 0.05, hold = 0, reach = 1.7, only = false }) { nextHit = (nextHit + 1) % HITS; U.fHit.value[nextHit].set(x, z, clock, k); U.fPush.value[nextHit].set(nx, nz, hold, only ? -1 : reach); U.fStruck.value = 1; still = Math.max(still, clock + hold + 1.6); }, get shaking() { return U.fStruck.value > 0; },
    swing(p) { if (recs.has(p)) moving.add(p); }, turn: (p) => { const r = recs.get(p); return r ? r.turn : turnOf(p); },
    // (`most`: no more than so many pieces laid in full now, for a page still loading; -> how many are waiting)
    update(dt, eye, most) {
      clock += Math.max(0, Math.min(0.1, dt)); U.fClock.value = clock; if (U.fStruck.value && clock > still) U.fStruck.value = 0; U.fEye.value.copy(eye); if (!recs.size) return 0;
      for (const p of [...moving]) {
        const r = recs.get(p); if (!r) { moving.delete(p); continue; } if (r.born < 0) { if (clock > r.done) { moving.delete(p); recs.delete(p); dropFrom(far, p); dropFrom(near, p); } continue; }
        if (!r.set && clock - r.born > 0.4) { r.set = true; if (p.gate) for (const o of beside(p)) draw(o); }
        // (torn a little more, or mended)
        if (r.hurt !== p.hurt) { if (clock < r.mends) continue; const d = p.hurt - r.hurt, m = strongOf(p) * Math.min(0.1, dt) / (d > 0 ? WEARS[0] : WEARS[1]); r.hurt = Math.abs(d) <= m ? p.hurt : r.hurt + Math.sign(d) * m; draw(p); if (r.hurt !== p.hurt) continue; }
        // (the leaf: it gathers way, and slows as it comes to its stop)
        const want = turnOf(p), d = want - r.turn; if (Math.abs(d) > 1e-4) { const most = GATE.wide / GATE.secs * 1.7, go = Math.min(most, Math.sqrt(Math.abs(d)) * 2.6 + 0.12); r.v += (Math.sign(d) * go - r.v) * Math.min(1, dt * 7); const m = r.v * Math.min(0.1, dt); if (W.held && Math.abs(m) > 1e-5 && W.held(p, r.turn, r.turn + m + Math.sign(m) * 0.06)) { r.v = 0; continue; } r.turn = Math.abs(m) >= Math.abs(d) ? want : r.turn + m; if (r.turn === want) r.v = 0; draw(p); continue; }
        if (clock - r.born > UP_SECS + 0.4) moving.delete(p);
      }
      // (which pieces the near mesh holds: laid in a little before they are near enough to show there, a few a frame; all at once when the eye has jumped)
      const R = U.fBand.value.y, jump = !eyeWas || Math.hypot(eye.x - eyeWas.x, eye.z - eyeWas.z) > 6; let left = most ?? (jump ? 1e9 : A_FRAME), laid = 0; eyeWas = { x: eye.x, z: eye.z }; const want = [];
      for (const p of recs.keys()) { const d = Math.hypot((p.a[0] + p.b[0]) / 2 - eye.x, (p.a[1] + p.b[1]) / 2 - eye.z), has = near.used.has(p); if (has && d > R + AHEAD * 2) dropFrom(near, p); else if (!has && d < R + AHEAD) want.push([d, p]); }
      if (want.length) { want.sort((a, b) => a[0] - b[0]); for (const [d, p] of want) { if (left-- <= 0 && (most !== undefined || d > R)) break; putIn(near, p, FINE[fine]); laid++; } }
      near.send(); far.send(); for (const q of [near, far]) if (q.mesh) q.mesh.visible = on && q.used.size > 0; return want.length - laid;
    },
    // (what a look needs made before it can be drawn: asked for as soon as somebody plans one)
    prepare: (look) => (look === 'stone' ? quarry(way) : Promise.resolve()), get way() { return way; }, setWay(w) { way = w; return quarry(w).then(() => { for (const [p, r] of recs) if (r.look === 'stone') draw(p); }); },
    // the dials: how fine, how far in full
    setFine(k) { k = Math.max(0, Math.min(FINE.length - 1, k)); if (k === fine) return; fine = k; const L2 = [...near.used.keys()].filter((p) => recs.has(p)); near.empty(); near.v = NEAR_CAP[fine][0]; near.k = NEAR_CAP[fine][1]; for (const p of L2) putIn(near, p, FINE[fine]); },
    setFull(m) { U.fBand.value.set(m * 0.72, m); eyeWas = null; },
    setTier(t) { const k = t === 'potato' ? 0 : 1; if (k === T) return; T = k; for (const m of mats) m.needsUpdate = true; },
    // (the ground drawn at another fineness: every foot on it anew)
    seat(t) { setGround(t); for (const p of recs.keys()) draw(p); },
    show(v) { on = v; holder.visible = v; },
    // (what it takes to have the shaders ready before the first piece stands: a mesh of one piece nobody sees)
    sample() { if (!far.mesh) far.grow(); if (!near.mesh) near.grow(); return [near.mesh, far.mesh]; },
    get stats() { let nearTris = 0, farTris = 0; for (const [q, add] of [[near, (n) => { nearTris += n; }], [far, (n) => { farTris += n; }]]) if (q.mesh) { const I = q.mesh.geometry.index.array; for (let i = 0; i < q.top * q.k; i += 3) if (I[i] !== I[i + 1]) add(1); } return { pieces: recs.size, near: near.used.size, nearTris, farTris, bytes: [near, far].reduce((s, q) => s + (q.mesh ? Object.values(q.mesh.geometry.attributes).reduce((a, b) => a + b.array.byteLength, q.mesh.geometry.index.array.byteLength) : 0), 0) }; },
    dispose() { near.empty(); far.empty(); group.remove(holder); for (const m of [...mats, deep]) m.dispose(); },
    // (for the tests and the rigs: a piece's corners, laid and not drawn)
    layOut(p, step = 1, born = 0.001, half = 0) { const had = recs.has(p); if (!had) recs.set(p, { p, look: lookOf(p), born, turn: turnOf(p), v: 0 }); const o = lay(p, step < 0 ? PLAIN : FINE[step], half); if (!had) recs.delete(p); return o; },
  };
  return W;
}
