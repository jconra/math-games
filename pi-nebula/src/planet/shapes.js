// THE GROUND'S BUILDING BLOCKS, used by each kind of planet (src/planet/kinds.js) to shape its land: noise added in,
// craters stamped, a blur, the steepness. Plain numbers, no THREE.
//
// The land is a square grid of heights, `N` samples across `P` metres, that repeats past its edges (so everything
// here wraps round: a crater near one edge carries on at the other). A sample (i, j) stands at x = -P/2 + i * T,
// z = -P/2 + j * T, where T = P / N is the gap between samples. u = i / N and v = j / N run from 0 to 1 across it.
//   ctx = { N, P, T, H (Float32Array N*N, metres), seed, R (random numbers) }
import { rng, hash2, smooth, fbm, subSeed } from './noise.js';

// H += f(u, v) * amp everywhere (f from noise.js: fbm, ridged, ...), times mask(k) when given
export function addField(ctx, f, amp, mask = null) {
  const { N, H } = ctx;
  for (let j = 0, k = 0; j < N; j++) { const v = j / N; for (let i = 0; i < N; i++, k++) H[k] += f(i / N, v) * amp * (mask ? mask[k] : 1); }
}
// a field of numbers worked out once (a mask, say), f(u, v) for each sample. `coarse`: worked out on a grid that many
// times coarser and filled in between (for slow, smooth fields: much quicker, and the same everywhere it is used)
// (filled in smoothly, Catmull-Rom across and then down, so heights made this way have no creases where the coarse
// grid's lines were)
export function field(ctx, f, coarse = 1) {
  const { N } = ctx, out = new Float32Array(N * N), c = Math.max(1, Math.round(coarse)), M = N / c;
  if (c === 1 || M !== Math.floor(M)) { for (let j = 0, k = 0; j < N; j++) { const v = j / N; for (let i = 0; i < N; i++, k++) out[k] = f(i / N, v); } return out; }
  const g = new Float32Array(M * M);
  for (let j = 0, k = 0; j < M; j++) for (let i = 0; i < M; i++, k++) g[k] = f(i / M, j / M);
  // the four weights for each of the c places between two coarse samples
  const W = []; for (let s = 0; s < c; s++) { const t = s / c, t2 = t * t, t3 = t2 * t; W.push([(-t3 + 2 * t2 - t) / 2, (3 * t3 - 5 * t2 + 2) / 2, (-3 * t3 + 4 * t2 + t) / 2, (t3 - t2) / 2]); }
  const rows = new Float32Array(M * N), wr = (a) => ((a % M) + M) % M;
  for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) {
    const i0 = Math.floor(i / c), w = W[i - i0 * c], r = j * M;
    rows[j * N + i] = g[r + wr(i0 - 1)] * w[0] + g[r + i0 % M] * w[1] + g[r + wr(i0 + 1)] * w[2] + g[r + wr(i0 + 2)] * w[3];
  }
  for (let j = 0; j < N; j++) {
    const j0 = Math.floor(j / c), w = W[j - j0 * c], a = wr(j0 - 1) * N, b = (j0 % M) * N, d = wr(j0 + 1) * N, e = wr(j0 + 2) * N;
    for (let i = 0, k = j * N; i < N; i++, k++) out[k] = rows[a + i] * w[0] + rows[b + i] * w[1] + rows[d + i] * w[2] + rows[e + i] * w[3];
  }
  return out;
}
// add a field in (H += F * amp, times the mask when given)
export function addArray(ctx, F, amp = 1, mask = null) { const { H } = ctx; for (let k = 0; k < H.length; k++) H[k] += F[k] * amp * (mask ? mask[k] : 1); }
// a box blur `r` samples wide each way (three passes are close to a soft round blur), wrapping round the edges
export function blur(src, N, r, passes = 2) {
  let a = Float32Array.from(src), b = new Float32Array(N * N);
  const R = Math.max(1, Math.round(r)), w = 1 / (2 * R + 1);
  for (let p = 0; p < passes; p++) {
    for (let j = 0; j < N; j++) {                       // along the rows
      const row = j * N; let s = 0;
      for (let d = -R; d <= R; d++) s += a[row + ((d % N) + N) % N];
      for (let i = 0; i < N; i++) { b[row + i] = s * w; s += a[row + (i + R + 1) % N] - a[row + ((i - R) % N + N) % N]; }
    }
    for (let i = 0; i < N; i++) {                       // down the columns
      let s = 0;
      for (let d = -R; d <= R; d++) s += b[(((d % N) + N) % N) * N + i];
      for (let j = 0; j < N; j++) { a[j * N + i] = s * w; s += b[((j + R + 1) % N) * N + i] - b[(((j - R) % N + N) % N) * N + i]; }
    }
  }
  return a;
}
// the same as blur(src, N, 1, 2), quicker and in place: three samples each way, twice along the rows and down the columns
// (N a power of two), wrapping round
export function blur3(src, N) {
  const m = N - 1, w = 1 / 3, a = src, b = new Float32Array(N * N);     // (in place: src is blurred and handed back)
  for (let p = 0; p < 2; p++) {
    for (let j = 0; j < N; j++) { const r = j * N; for (let i = 0; i < N; i++) b[r + i] = (a[r + ((i - 1) & m)] + a[r + i] + a[r + ((i + 1) & m)]) * w; }
    for (let j = 0; j < N; j++) { const r = j * N, u = ((j - 1) & m) * N, d = ((j + 1) & m) * N; for (let i = 0; i < N; i++) a[r + i] = (b[u + i] + b[r + i] + b[d + i]) * w; }
  }
  return a;
}
// how steep the ground is at each sample: rise over run (0 level, 1 is 45 degrees)
export function steepness(ctx) {
  const { N, H, T } = ctx, out = new Float32Array(N * N), m = N - 1;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const dx = (H[j * N + ((i + 1) & m)] - H[j * N + ((i - 1) & m)]) / (2 * T), dz = (H[((j + 1) & m) * N + i] - H[((j - 1) & m) * N + i]) / (2 * T);
    out[j * N + i] = Math.sqrt(dx * dx + dz * dz);
  }
  return out;
}

// ── craters ──────────────────────────────────────────────────────────────────────────────────────────────────────
// smooth minimum and maximum (k: how far round the corner is softened)
const smin = (a, b, k) => { const h = Math.min(1, Math.max(0, 0.5 + 0.5 * (b - a) / k)); return b + (a - b) * h - k * h * (1 - h); };
const smax = (a, b, k) => -smin(-a, -b, k);
// a crater's shape across, in its own radii (x: distance from its middle over its radius): a bowl, a raised rim
// that falls away outside it, a flat floor in the big ones and a peak in the middle of the biggest. In radii, times
// the radius and the crater's depth share it is metres.
export function craterShape(x, c) {
  const cavity = x * x - 1, rx = Math.min(x - 1 - c.rimWidth, 0), rim = c.rimSteep * rx * rx;
  let s = smin(smax(cavity, c.floor, c.soft), rim, c.soft);
  if (c.peak > 0) s += c.peak * Math.exp(-(x * x) / 0.03);
  return s;
}
// a list of craters of many sizes for the whole ground: as many small ones as fit, fewer big ones. Each size band
// (radii r .. 2r) covers about `cover` of the ground. Old ones are worn down: shallower, softer, no bright rays.
//   { min, max (radii, metres), cover, keep(x, z, r) -> 0..1 (the share kept there, say fewer in the dark plains) }
export function craterList(ctx, { min = 3, max = 300, cover = 0.5, seed = 1, keep = null, freshShare = 0.18 }) {
  const R = rng(seed), list = [], A = ctx.P * ctx.P;
  for (let r0 = min; r0 < max; r0 *= 2) {
    let covered = 0;
    const top = Math.min(r0 * 2, max), want = cover * A * (top >= max ? (Math.log(top / r0) / Math.LN2) : 1);
    while (covered < want) {
      const r = r0 * Math.pow(top / r0, R()), x = (R() - 0.5) * ctx.P, z = (R() - 0.5) * ctx.P;
      covered += Math.PI * r * r * 2.6;
      if (keep && R() > keep(x, z, r)) continue;
      const age = R(), fresh = age < freshShare;
      // (the worn ones from a little worn to nearly gone; the fresh ones deep and sharp)
      const wear = fresh ? 1 : 0.22 + 0.62 * Math.pow(R(), 0.7);
      const big = smooth(60, 180, r);
      list.push({
        x, z, r, fresh, wear,
        depth: (0.4 - 0.2 * big) * wear,                    // the bowl's depth in radii (a fifth of the width when fresh and small)
        rimWidth: 0.55 + 0.25 * R(), rimSteep: 0.55 + 0.35 * R(),
        floor: -1 + 0.45 * big - 0.1 * R() * big,           // the big ones have flat floors
        peak: r > 110 && R() < 0.75 ? 0.25 + 0.2 * R() : 0, // and a peak in the middle
        soft: 0.12 + 0.45 * (1 - wear),
        rays: fresh && r > 24 && R() < 0.6 ? 0.5 + 0.5 * R() : 0, spin: R() * 6.283,
      });
    }
  }
  list.sort((a, b) => b.r - a.r);   // the big ones first, so the small ones land in them and on their rims
  return list;
}
// stamp the craters into the heights (wrapping round the edges). `fresh` (optional, Float32Array N*N) gets how much
// fresh, bright crater there is at each sample: the rays round the young craters, and their rims
export function stampCraters(ctx, list, fresh = null) {
  const { N, P, T, H } = ctx, m = N - 1;
  for (const c of list) {
    const reach = c.r * (c.rays ? 4.5 : 1 + c.rimWidth + 0.15), n = Math.ceil(reach / T);
    const ci = (c.x + P / 2) / T, cj = (c.z + P / 2) / T, i0 = Math.round(ci), j0 = Math.round(cj), k = c.r * c.depth;
    const lobes = 11 + Math.floor(c.spin * 3), ray = c.rays, out = 1 + c.rimWidth + 0.15, far2 = (ray ? 4.5 : out) ** 2 * c.r * c.r;
    for (let dj = -n; dj <= n; dj++) {
      const z = (j0 + dj - cj) * T, jj = ((j0 + dj) & m) * N;
      for (let di = -n; di <= n; di++) {
        const xx = (i0 + di - ci) * T, d2 = xx * xx + z * z;
        if (d2 > far2) continue;
        const x = Math.sqrt(d2) / c.r;
        if (x > out && !(ray && fresh)) continue;
        const kk = jj + ((i0 + di) & m);
        if (x <= out) H[kk] += craterShape(x, c) * k;
        if (fresh && c.fresh) {
          // the bright rays: streaks out from the rim, thinning out with distance
          let f = x < 1.25 ? 0.55 + 0.45 * smooth(0.6, 1.05, x) : 0;
          if (ray && x > 0.9 && x < 4.5) {
            const a = Math.atan2(z, xx) + c.spin, s = Math.sin(a * lobes) * 0.5 + Math.sin(a * (lobes * 2.3 + 1) + 1.7) * 0.35 + Math.sin(a * 5 + 0.4) * 0.3;
            f = Math.max(f, ray * smooth(0.25, 0.85, s) * Math.pow(Math.max(0, 1 - (x - 1) / 3.5), 1.6) * smooth(0.9, 1.3, x));
          }
          if (f > fresh[kk]) fresh[kk] = f;
        }
      }
    }
  }
}

// ── RAISED LAND: mesas and spires ────────────────────────────────────────────────────────────────────────────────
// The game's maker (2026-11-27, of a meadow): "It's better, but I think it could use more plants. It could also use some
// more elevation features, like some mesas or something. It looks so flat." And of a canyon: "I think the colors are
// fine. But I think some mesa or other geological features, like lava core spires or something would be cool."
// THE MESA: a flat top (its outline ragged, bitten into by side gullies), a sheer cliff down (on some a ledge part way),
// then a slope of fallen rock easing out into the land. THE SPIRE: an old volcano's hard lava core left standing when
// the softer land round it wore away: a steep column, fluted up its sides, a jagged crown, a cone of fallen rock round
// its foot; standing alone or two or three together. Both stamped into the heights AFTER the landing place is chosen,
// never within `keep` metres of it (the ship, the wreck, the pods and the walk between them stay on the land as it was),
// and one of each within sight of it (`show`), so the land round the landing place is not flat.
//   cfg = { mesas: [least, most], mesaR: [top radius, m], mesaH: [height, m], ledge (share with a ledge),
//           spires: [least, most groups], spireR: [foot radius, m], spireH: [height, m],
//           keep (metres from the landing place's middle to a feature's outermost foot), show: [nearest, furthest] }
// Returns the list ({ type: 'mesa' | 'spire', x, z, r, h, reach, ... }); raise() stamps it and marks ctx.raised (0..1:
// how much of a mesa's or spire's rock a sample is) and ctx.lava (0..1: a spire's dark core)
export const RAISED = {
  cliff: 0.2,     // a mesa's cliff: its width over its height (about 70 degrees)
  drop: 0.55,     // how far down the cliff falls before the slope of fallen rock begins (share of the height)
  talus: 0.9,     // the slope of fallen rock: its width over the height
  warp: 0.3,      // a mesa's outline: how far it wanders from a circle (share of its radius)
  taper: 0.35,    // a spire's sides: how much narrower its crown is than its foot
  cone: 0.18,     // the cone of fallen rock round its foot: its height over the spire's
  spireTalus: 0.45, // the cone of fallen rock round a spire: its width over the spire's height
  // HARD ROCK, NOT DOUGH (the game's maker, 2026-12-01: "I'd like to see more hard edges on the mesas and volcano cores.
  // They look pretty soft and I think they should look more like hard rock"; and of a meadow's mesa: "the dirty wall could
  // have a hard edge along the top so it doesn't look all soft and doughy everywhere"): a mesa's cliff steepest at its top,
  // a hard cap rock's edge (its fall down the cliff goes as the square root of (e / w): an even slope was); a spire's flutes
  // sharp-crested ribs (round hollows between), not a soft wave
  steep: 0.65,    // HARD ROCK: how far down the cliff falls before its fallen rock (was `drop`, 0.55: a lower cliff on a high bell of scree)
  scree: 2.6,     // the fallen rock steepest at the cliff's foot, flattening out (its fall goes as (1 - s) to this power: 2 was)
  ribs: 1.6,      // a spire's flutes this much deeper
  crown: 0.09,    // a spire's crown in sharp points round its top (share of its height between point and hollow), not a dome
};
const mesaReach = (r, h) => r * (1 + RAISED.warp + 0.12) + h * (RAISED.cliff + RAISED.talus) + 4;
const spireReach = (r, h) => r * 1.25 + h * RAISED.spireTalus;
export function raisedList(ctx, landing, cfg) {
  const R = rng(subSeed(ctx.seed, 'raised')), P = ctx.P, list = [];
  const span = (a) => a[0] + (a[1] - a[0]) * R();
  const wrap = (d) => d - P * Math.round(d / P);
  const free = (x, z, reach) => {
    if (Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) < cfg.keep + reach) return false;
    for (const f of list) if (Math.hypot(wrap(x - f.x), wrap(z - f.z)) < (reach + f.reach) * 0.62) return false;
    return true;
  };
  // the land under a feature: how even it is (a mesa wants its top level on fairly even land, not across a hill's side)
  const under = (x, z, r) => { let s = 0, lo = Infinity, hi = -Infinity, n = 0; for (let a = 0; a < 12; a++) for (const f of [0, 0.5, 1]) { const h = sampleAt(ctx, x + Math.cos(a * 0.5236) * r * f, z + Math.sin(a * 0.5236) * r * f); s += h; lo = Math.min(lo, h); hi = Math.max(hi, h); n++; } return { mean: s / n, lo, hi }; };
  const tryPlace = (type, near) => {
    for (let t = 0; t < 300; t++) {
      let x, z;
      if (near) { const a = R() * Math.PI * 2, d = cfg.show[0] + (cfg.show[1] - cfg.show[0]) * R(); x = landing.x + Math.cos(a) * d; z = landing.z + Math.sin(a) * d; }
      else { x = (R() - 0.5) * P; z = (R() - 0.5) * P; }
      if (type === 'mesa') {
        const r = span(cfg.mesaR) * (near ? 0.6 : 1), h = span(cfg.mesaH), reach = mesaReach(r, h);
        if (near && Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) < cfg.keep + reach) { const a = Math.atan2(wrap(z - landing.z), wrap(x - landing.x)), d = cfg.keep + reach + 5; x = landing.x + Math.cos(a) * d; z = landing.z + Math.sin(a) * d; }
        if (!free(x, z, reach)) continue;
        const u = under(x, z, r); if (u.hi - u.lo > h * 0.7) continue;
        // (its top: as high over the land under it as it is tall, and over the highest of it by a third of that)
        list.push({ type, x, z, r, h, reach, top: Math.max(u.mean + h, u.hi + h * 0.35), ledge: R() < cfg.ledge ? 0.3 + 0.35 * R() : 0, seed: Math.floor(R() * 1e9) });
        return true;
      }
      // a group of spires: one big, and up to two smaller beside it
      const r = span(cfg.spireR), h = span(cfg.spireH), reach = spireReach(r, h) * 1.8;
      if (near && Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) < cfg.keep + reach) { const a = Math.atan2(wrap(z - landing.z), wrap(x - landing.x)), d = cfg.keep + reach + 5; x = landing.x + Math.cos(a) * d; z = landing.z + Math.sin(a) * d; }
      if (!free(x, z, reach)) continue;
      const n = 1 + Math.floor(R() * 3), group = [];
      for (let k = 0; k < n; k++) {
        const s = k ? 0.45 + 0.35 * R() : 1, a = R() * Math.PI * 2, d = k ? r * (1.3 + 1.2 * R()) : 0;
        group.push({ type, x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: r * (k ? 0.6 + 0.3 * R() : 1), h: h * s, flutes: 7 + Math.floor(R() * 6), flute: 0.06 + 0.06 * R(), turn: R() * 6.283, turn2: R() * 6.283, seed: Math.floor(R() * 1e9) });
      }
      for (const g of group) g.reach = spireReach(g.r, g.h);
      list.push({ type: 'group', x, z, reach, group });
      return true;
    }
    return false;
  };
  if (cfg.mesas) { tryPlace('mesa', true); const n = cfg.mesas[0] + Math.floor(R() * (cfg.mesas[1] - cfg.mesas[0] + 1)); for (let k = 1; k < n; k++) tryPlace('mesa', false); }
  if (cfg.spires) { tryPlace('spire', true); const n = cfg.spires[0] + Math.floor(R() * (cfg.spires[1] - cfg.spires[0] + 1)); for (let k = 1; k < n; k++) tryPlace('spire', false); }
  const out = [];
  for (const f of list) if (f.type === 'group') out.push(...f.group); else out.push(f);
  return out;
}
// (a height between the samples, wrapping round)
function sampleAt(ctx, x, z) {
  const { N, P, T, H } = ctx, fx = (x + P / 2) / T, fz = (z + P / 2) / T, ix = Math.floor(fx), iz = Math.floor(fz), tx = fx - ix, tz = fz - iz, m = N - 1;
  const a = H[(iz & m) * N + (ix & m)], b = H[(iz & m) * N + ((ix + 1) & m)], c = H[((iz + 1) & m) * N + (ix & m)], d = H[((iz + 1) & m) * N + ((ix + 1) & m)];
  return (a + (b - a) * tx) * (1 - tz) + (c + (d - c) * tx) * tz;
}

// a mesa's height over the land at `e` metres outside its top's edge (0 .. 1 of the way up to its top)
// (hard: a canyon's, all hard rock, its cliff taller and its fallen rock steeper at the foot; a meadow's mesa keeps its
// earth wall and slope as they were but for the hard edge along its top, RAISED.cap: the game's maker of the green world,
// "the dirty wall could have a hard edge along the top")
export function mesaProfile(e, h, ledge = 0, hard = false) {
  if (e <= 0) return 1;
  const w = Math.max(4, h * RAISED.cliff), talus = h * RAISED.talus, drop = hard ? RAISED.steep : RAISED.drop;
  if (e <= w) {
    // the cliff (with a ledge part way down on some: a step a few metres wide at `ledge` of the way down the cliff), each
    // fall steepest at its top (RAISED.cap)
    const cap = (t) => Math.sqrt(Math.min(1, t));
    if (ledge) { const bench = Math.max(3, h * 0.08), at = w * ledge; if (e <= at) return 1 - drop * ledge * cap(e / at); if (e <= at + bench) return 1 - drop * ledge - 0.02 * (e - at) / bench; const t = (e - at - bench) / Math.max(1, w - at); return Math.max(1 - drop, 1 - drop * ledge - 0.02 - drop * (1 - ledge) * cap(t)); }
    return 1 - drop * cap(e / w);
  }
  const s = Math.min(1, (e - w) / talus);
  return (1 - drop) * Math.pow(1 - s, hard ? RAISED.scree : 2);
}
// a spire's height (metres, over the land) at a point `d` metres from its middle, at angle `a`
export function spireHeight(f, d, a) {
  const rib = (x) => 1 - 2 * Math.abs(Math.sin(x / 2));     // (a sharp crest where sin is 0, a round hollow between)
  const rr = f.r * (1 + f.flute * RAISED.ribs * (0.65 * rib(f.flutes * a + f.turn) + 0.35 * rib((f.flutes * 2 + 3) * a + f.turn2))), dn = d / rr;
  // (its crown: a little lower out to its edge, in sharp points with round hollows between, not a dome)
  const crown = f.h * (1 - 0.04 * (dn / (1 - RAISED.taper)) ** 2 - RAISED.crown * (1 - rib(3 * a + f.turn2)) * Math.min(1, dn * 2.5));
  const side = f.h * (1 - dn) / RAISED.taper;
  const column = Math.max(0, Math.min(crown, side));
  const t = f.h * RAISED.spireTalus, e = d - rr * 0.85, cone = e < 0 ? RAISED.cone * f.h : e < t ? RAISED.cone * f.h * (1 - e / t) ** 2 : 0;
  return Math.max(column, cone);
}
// ── SHORT ROCK SPIRES (PLANETS 3, the Stack canyon; the game's maker: "It would be cool if some had some rocks or shorter
// spire type things"): pillars of the world's own rock, 10 to 24 m, a flat cap stone on top, one to three together,
// placed AFTER the mesas and spires from their own random numbers (so those stand where they stood), never within
// `keep` of the landing place nor on a mesa's or a spire's ground, one group in sight of the landing place (`show`).
//   F = { groups: [least, most], r: [foot radius, m], h: [height, m] }; list: the mesas and spires already placed
export const STACK = { show: [150, 320], flute: 0.05, flutes: 5, side: 0.12, cone: 0.1, talus: 0.35, cap: 0.06 };
export function stackList(ctx, landing, cfg, F, placed = []) {
  const R = rng(subSeed(ctx.seed, 'stacks')), P = ctx.P, list = [], span = (a) => a[0] + (a[1] - a[0]) * R(), wrap = (d) => d - P * Math.round(d / P);
  const others = placed.map((f) => ({ x: f.x, z: f.z, reach: f.reach }));
  const free = (x, z, reach) => {
    if (Math.hypot(wrap(x - landing.x), wrap(z - landing.z)) < cfg.keep + reach) return false;
    for (const f of others) if (Math.hypot(wrap(x - f.x), wrap(z - f.z)) < reach + f.reach) return false;
    return true;
  };
  const n = F.groups[0] + Math.floor(R() * (F.groups[1] - F.groups[0] + 1));
  for (let g = 0; g < n; g++) for (let t = 0; t < 200; t++) {
    let x, z;
    if (g === 0) { const a = R() * Math.PI * 2, d = STACK.show[0] + (STACK.show[1] - STACK.show[0]) * R(); x = landing.x + Math.cos(a) * d; z = landing.z + Math.sin(a) * d; }
    else { x = (R() - 0.5) * P; z = (R() - 0.5) * P; }
    const r = span(F.r), h = span(F.h), reach = stackReach(r, h) * 2.4;
    if (!free(x, z, reach)) continue;
    const k = 1 + Math.floor(R() * 3), group = [];
    for (let q = 0; q < k; q++) {
      const s = q ? 0.55 + 0.35 * R() : 1, a = R() * Math.PI * 2, d = q ? r * (2.2 + 1.4 * R()) : 0;
      group.push({ type: 'stack', x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, r: r * (q ? 0.7 + 0.3 * R() : 1), h: h * s, flutes: STACK.flutes + Math.floor(R() * 3), flute: STACK.flute * (0.6 + 0.8 * R()), turn: R() * 6.283, turn2: R() * 6.283, seed: Math.floor(R() * 1e9) });
    }
    for (const q of group) { q.reach = stackReach(q.r, q.h); list.push(q); }
    others.push({ x, z, reach });
    break;
  }
  return list;
}
const stackReach = (r, h) => r * 1.2 + h * STACK.talus;
// a short spire's height (metres, over the land) at `d` metres from its middle, at angle `a`: a column with steep sides
// a little fluted, a flat top with a cap stone's lip, a low skirt of fallen rock round its foot
export function stackHeight(f, d, a) {
  const rr = f.r * (1 + f.flute * Math.cos(f.flutes * a + f.turn) + 0.04 * Math.cos(3 * a + f.turn2)), dn = d / rr;
  const top = f.h * (1 + STACK.cap * smooth(0.55, 0.85, dn) * (1 - smooth(0.85, 1.0, dn)));
  const side = f.h * (1 - dn) / STACK.side;
  const column = Math.max(0, Math.min(top, side));
  const t = f.h * STACK.talus, e = d - rr * 0.9, cone = e < 0 ? STACK.cone * f.h : e < t ? STACK.cone * f.h * (1 - e / t) ** 2 : 0;
  return Math.max(column, cone);
}

// stamp the list into the heights; ctx.raised and ctx.lava say where
export function raise(ctx, list) {
  const { N, P, T, H } = ctx, m = N - 1;
  ctx.raised = ctx.raised || new Float32Array(N * N); ctx.lava = ctx.lava || new Float32Array(N * N);
  if (!list.length) return;
  // the outlines' wander: slow (a few bays and points round a mesa) and quick (gullies bitten into its edge)
  const wu = fbm({ cells: 22, n: 3, seed: subSeed(ctx.seed, 'mesa wu') }), wv = fbm({ cells: 22, n: 3, seed: subSeed(ctx.seed, 'mesa wv') });
  const bite = fbm({ cells: 90, n: 2, seed: subSeed(ctx.seed, 'mesa bite') }), rough = fbm({ cells: 160, n: 2, seed: subSeed(ctx.seed, 'mesa top') });
  for (const f of list) {
    const n = Math.ceil(f.reach / T), ci = Math.round((f.x + P / 2) / T), cj = Math.round((f.z + P / 2) / T);
    for (let dj = -n; dj <= n; dj++) for (let di = -n; di <= n; di++) {
      const ii = (ci + di) & m, jj = (cj + dj) & m, k = jj * N + ii;
      const x = (ci + di) * T - P / 2 - f.x, z = (cj + dj) * T - P / 2 - f.z, d0 = Math.hypot(x, z);
      if (d0 > f.reach) continue;
      const u = ii / N, v = jj / N;
      if (f.type === 'mesa') {
        const A = f.r * RAISED.warp, d = Math.hypot(x + wu(u, v) * A * 1.6, z + wv(u, v) * A * 1.6), e = d - f.r * (1 + 0.12 * bite(u, v));
        const p = mesaProfile(e, f.h, f.ledge, !!ctx.hardRock); if (p <= 0) continue;
        const top = f.top + rough(u, v) * 0.6;
        if (top > H[k]) H[k] += (top - H[k]) * p;
        ctx.raised[k] = Math.max(ctx.raised[k], Math.min(1, p * 1.6));
      } else if (f.type === 'stack') {
        // (a short spire: the world's own rock, not the lava's dark; ctx.stack: its height there over its own, 0..1)
        const g = stackHeight(f, d0, Math.atan2(z, x)); if (g <= 0) continue;
        H[k] += g;
        ctx.raised[k] = Math.max(ctx.raised[k], Math.min(1, g / (STACK.cone * f.h)));
        if (ctx.stack) ctx.stack[k] = Math.max(ctx.stack[k], Math.min(1, g / f.h));
      } else {
        const g = spireHeight(f, d0, Math.atan2(z, x)); if (g <= 0) continue;
        H[k] += g;
        ctx.raised[k] = Math.max(ctx.raised[k], Math.min(1, g / (RAISED.cone * f.h)));
        ctx.lava[k] = Math.max(ctx.lava[k], smooth(0.2, 0.32, g / f.h));
      }
    }
  }
}

// a seeded pick from a list of [weight, value]
export function pick(R, list) { let t = list.reduce((s, [w]) => s + w, 0) * R(); for (const [w, v] of list) { if ((t -= w) <= 0) return v; } return list[list.length - 1][1]; }
export { hash2 };
