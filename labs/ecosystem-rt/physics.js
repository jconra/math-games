// BODIES, TREES AND ROCKS (the Real-time Ecosystem Lab, round two; the plan's section 7). Plain JavaScript, nothing else, so the
// game can copy it (or swap it later for a 3D physics engine).
//   - Each animal is a rounded box along its heading (a capsule): its body from hips to chest, a little under half its whole
//     length (tails and necks are drawing only), as wide as its kind's body. Two bodies never stand inside each other: where they
//     meet they are pushed apart, the lighter moved more (each by the other's share of their two weights), so a walker that meets
//     another slides past it or shoves it, by weight.
//   - The island's trees and fallen boulders (the land file) are fixed circles a body cannot pass through; it slides along them.
//     A trunk thin enough for its weight it walks through (saplings are nothing to a tyrant), and a rock small enough it steps over.
//   - The way round: a path found on the land file's fine cells (about 4 m), for three sizes of body, with every cell that a
//     trunk or a boulder leaves too narrow for that size closed (findFine, below: RMRF's path finder's rules, in typed arrays).

// ---- the body ----
// (how wide a kind's body is, against its length: a grown tyrant about 2.5 m, a three-horn 2.4, a raptor 0.5)
export const WIDTH_K = 0.58, BODY_K = 0.45;
// (its capsule: half the straight part `s` and the radius `r`, in metres, from its length and its kind's body shape)
export function capsuleOf(len, shapeBody) { const r = 0.5 * WIDTH_K * shapeBody * len, s = Math.max(0, 0.5 * BODY_K * len - r); return [s, r]; }

// (the closest points of two segments p1-q1 and p2-q2: the squared distance, and where along each (0..1))
let CS = 0, CT = 0;
function segSeg(p1x, p1y, q1x, q1y, p2x, p2y, q2x, q2y) {
  const d1x = q1x - p1x, d1y = q1y - p1y, d2x = q2x - p2x, d2y = q2y - p2y, rx = p1x - p2x, ry = p1y - p2y;
  const a = d1x * d1x + d1y * d1y, e = d2x * d2x + d2y * d2y, f = d2x * rx + d2y * ry;
  let s, t;
  if (a < 1e-9 && e < 1e-9) { s = 0; t = 0; }
  else if (a < 1e-9) { s = 0; t = Math.max(0, Math.min(1, f / e)); }
  else { const c = d1x * rx + d1y * ry;
    if (e < 1e-9) { t = 0; s = Math.max(0, Math.min(1, -c / a)); }
    else { const b = d1x * d2x + d1y * d2y, den = a * e - b * b; s = den > 1e-9 ? Math.max(0, Math.min(1, (b * f - c * e) / den)) : 0; t = (b * s + f) / e;
      if (t < 0) { t = 0; s = Math.max(0, Math.min(1, -c / a)); } else if (t > 1) { t = 1; s = Math.max(0, Math.min(1, (b - c) / a)); } } }
  CS = s; CT = t; const dx = p1x + d1x * s - (p2x + d2x * t), dy = p1y + d1y * s - (p2y + d2y * t); return dx * dx + dy * dy;
}
// (how far two capsules overlap, and the way to push the first out (NX, NY, unit, from the second to the first); 0 if they do not)
export let NX = 0, NY = 0;
export function overlap(ax, ay, ah, as, ar, bx, by, bh, bs, br) {
  const ac = Math.cos(ah) * as, an = Math.sin(ah) * as, bc = Math.cos(bh) * bs, bn = Math.sin(bh) * bs;
  const d2 = segSeg(ax - ac, ay - an, ax + ac, ay + an, bx - bc, by - bn, bx + bc, by + bn), R = ar + br;
  if (d2 >= R * R) return 0;
  const d = Math.sqrt(d2), px = ax - ac + 2 * ac * CS, py = ay - an + 2 * an * CS, qx = bx - bc + 2 * bc * CT, qy = by - bn + 2 * bn * CT;
  if (d > 1e-6) { NX = (px - qx) / d; NY = (py - qy) / d; } else { const dx = ax - bx, dy = ay - by, l = Math.hypot(dx, dy); if (l > 1e-6) { NX = dx / l; NY = dy / l; } else { NX = Math.cos(ah + 1.57); NY = Math.sin(ah + 1.57); } }
  return R - d;
}
// (a capsule against a fixed circle: how deep, and the way out in NX, NY)
export function overlapCircle(ax, ay, ah, as, ar, cx, cy, cr) {
  const ac = Math.cos(ah) * as, an = Math.sin(ah) * as, px = ax - ac, py = ay - an, dx = 2 * ac, dy = 2 * an, L = dx * dx + dy * dy;
  const t = L > 1e-9 ? Math.max(0, Math.min(1, ((cx - px) * dx + (cy - py) * dy) / L)) : 0, qx = px + dx * t, qy = py + dy * t, ex = qx - cx, ey = qy - cy, d2 = ex * ex + ey * ey, R = ar + cr;
  if (d2 >= R * R) return 0;
  const d = Math.sqrt(d2); if (d > 1e-6) { NX = ex / d; NY = ey / d; } else { NX = Math.cos(ah + 1.57); NY = Math.sin(ah + 1.57); }
  return R - d;
}

// ---- trees and boulders ----
// (the land file's trees [x, z, y, height, trunk radius, kind] and boulders [x, z, y, size across, shape] as fixed circles on the
// lab's map (metres from its corner), filed in squares of OB metres; a boulder's circle is a little inside its size across)
export const OB = 8;
export function makeObstacles(L) {
  const half = L.world / 2, T = L.trees, B = L.boulders, nt = T.length / 6, nb = B.length / 5, n = nt + nb;
  const x = new Float32Array(n), y = new Float32Array(n), r = new Float32Array(n), kind = new Uint8Array(n), tall = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < nt; i++) { if (T[i * 6 + 4] < 0.02) continue; x[k] = T[i * 6] + half; y[k] = T[i * 6 + 1] + half; r[k] = T[i * 6 + 4]; tall[k] = T[i * 6 + 3]; kind[k] = 0; k++; }
  for (let i = 0; i < nb; i++) { x[k] = B[i * 5] + half; y[k] = B[i * 5 + 1] + half; r[k] = B[i * 5 + 3] * 0.42; tall[k] = B[i * 5 + 3]; kind[k] = 1; k++; }
  const gw = Math.ceil(L.world / OB), cnt = new Int32Array(gw * gw + 1);
  const at = (i) => Math.max(0, Math.min(gw - 1, (y[i] / OB) | 0)) * gw + Math.max(0, Math.min(gw - 1, (x[i] / OB) | 0));
  for (let i = 0; i < k; i++) cnt[at(i) + 1]++;
  for (let c = 0; c < gw * gw; c++) cnt[c + 1] += cnt[c];
  const list = new Int32Array(k), fill = cnt.slice(0, gw * gw);
  for (let i = 0; i < k; i++) list[fill[at(i)]++] = i;
  return { n: k, x, y, r, kind, tall, gw, start: cnt, list, trees: nt, boulders: nb };
}
// (the thickest trunk a body of `kg` walks straight through, in metres of radius: "Thin trunks" for a tonne, by weight to the third)
export const trunkPass = (kg, T) => T.trunkPass * Math.cbrt(Math.max(0.05, kg) / 1000);
// (the biggest rock, across, a body of `kg` steps over: "Rocks it steps over" for a tonne, by weight to the third)
export const rockPass = (kg, T) => T.rockStep * Math.cbrt(Math.max(0.05, kg) / 1000);
// (does this obstacle stop a body of `kg`: a boulder too big to step over; a trunk thicker than it can walk through)
export const blocks = (O, i, kg, T) => O.kind[i] === 1 ? O.tall[i] > rockPass(kg, T) : O.r[i] > trunkPass(kg, T);
// (would a body standing at x, y facing h overlap a trunk or boulder it cannot pass: the start of a run uses it, so no animal is
// placed inside one)
export function inObstacle(O, T, x, y, h, s, r, kg) {
  const R = s + r + 10, i0 = Math.max(0, ((x - R) / OB) | 0), i1 = Math.min(O.gw - 1, ((x + R) / OB) | 0), j0 = Math.max(0, ((y - R) / OB) | 0), j1 = Math.min(O.gw - 1, ((y + R) / OB) | 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if (blocks(O, o, kg, T) && overlapCircle(x, y, h, s, r, O.x[o], O.y[o], O.r[o]) > 0) return true; } }
  return false;
}

// ---- the way round, on the fine cells ----
// A* over a grid of `n` by `n` cells, eight ways, never cutting a corner, as RMRF's astarGrid does (its goalR, maxNodes and
// partial: the nearest point it could reach), but kept in typed arrays and without its turn penalty, so a search over the
// land file's million fine cells takes milliseconds (round one's copy of /home/bitwizard/rmrf/js/astar.js, keyed by strings, took
// about 47 ms a path of a few hundred metres on the fine cells against 2.5 here: rigs/ecosystem-rt2/rt2/astar_time.mjs).
// `open(c)` says whether a cell can be stood on.
let G = null, F = null, P = null, SEEN = null, STAMP = 0, HK = null, HV = null;
// (round three: `corners` true lets it step between two cells that touch only at a corner, as an animal's own walk can (behaviour.js
// steer walks in pieces of half a cell, so it slips through such a pinch): its paths, its stretches of ground (world.js) and its
// walk then agree. Round two's paths never cut a corner while its walk did, and a herd walked through a pinch into a pocket
// the path finder could never find the way out of)
export function findFine(n, open, si, sj, gi, gj, { goalR = 1.5, maxNodes = 60000, corners = false } = {}) {
  const N = n * n;
  if (!G || G.length !== N) { G = new Float32Array(N); P = new Int32Array(N); SEEN = new Uint32Array(N); HK = new Float32Array(1 << 20); HV = new Int32Array(1 << 20); STAMP = 0; }
  STAMP++; let hn = 0;
  const h = (i, j) => { const dx = Math.abs(i - gi), dy = Math.abs(j - gj); return Math.max(0, (dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx) - goalR); };
  const push = (k, v) => { if (hn >= HK.length) return; let c = hn++; HK[c] = k; HV[c] = v; while (c > 0) { const p = (c - 1) >> 1; if (HK[p] <= HK[c]) break; const tk = HK[p], tv = HV[p]; HK[p] = HK[c]; HV[p] = HV[c]; HK[c] = tk; HV[c] = tv; c = p; } };
  let popK = 0;
  const pop = () => { const v = HV[0]; popK = HK[0]; hn--; HK[0] = HK[hn]; HV[0] = HV[hn]; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < hn && HK[l] < HK[m]) m = l; if (r < hn && HK[r] < HK[m]) m = r; if (m === c) break; const tk = HK[m], tv = HV[m]; HK[m] = HK[c]; HV[m] = HV[c]; HK[c] = tk; HV[c] = tv; c = m; } return v; };
  const s0 = sj * n + si; G[s0] = 0; P[s0] = -1; SEEN[s0] = STAMP; push(h(si, sj), s0);
  let best = s0, bestH = h(si, sj), popped = 0, goal = -1;
  const g2 = goalR * goalR;
  while (hn > 0) {
    const c = pop(), i = c % n, j = (c / n) | 0, gc = G[c];
    if (popK - h(i, j) > gc + 1e-3) continue;   // (an old entry: a cheaper way here was found since)
    if (++popped > maxNodes) break;
    const hc = h(i, j); if (hc < bestH) { bestH = hc; best = c; }
    if ((i - gi) * (i - gi) + (j - gj) * (j - gj) <= g2) { goal = c; break; }
    for (let d = 0; d < 8; d++) {
      const di = d < 4 ? (d === 0 ? 1 : d === 1 ? -1 : 0) : (d === 4 || d === 5 ? 1 : -1), dj = d < 4 ? (d === 2 ? 1 : d === 3 ? -1 : 0) : (d === 4 || d === 6 ? 1 : -1);
      const ni = i + di, nj = j + dj; if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
      const q = nj * n + ni; if (!open(q)) continue;
      if (!corners && di !== 0 && dj !== 0 && (!open(j * n + ni) || !open(nj * n + i))) continue;   // (no corner cutting, unless asked)
      const ng = gc + (di !== 0 && dj !== 0 ? 1.4142 : 1);
      if (SEEN[q] !== STAMP || ng < G[q]) { SEEN[q] = STAMP; G[q] = ng; P[q] = c; push(ng + h(ni, nj), q); }
    }
  }
  const end = goal >= 0 ? goal : best; if (goal < 0 && bestH >= h(si, sj) - 0.5) return null;
  const out = []; for (let c = end; c >= 0; c = P[c]) out.push(c); out.reverse();
  out.reached = goal >= 0; out.nodes = popped; return out;
}
