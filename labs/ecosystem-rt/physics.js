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
// A CLEARING (Mathozoic Island, slice 1): a round of the land, { x, z, r } in the land's own metres from its middle, that no animal
// walks into, because something stands there (the game's cut laboratory). It is kept the way every trunk and boulder is: as fixed
// circles, of the boulder's kind, so tall that nothing steps over them (a boulder is never squeezed past, as a trunk is). Many
// small circles and not one great one, because the squares a body looks through for what is in its way reach only 10 m past it:
// a ring of them with its outer edge at r + CLEAR_WALK, and the inside filled, so the path finder closes that ground too.
// The land's own trunks and boulders within r + CLEAR_PLANT are gone (the page draws no plant there). With no clearing asked for
// nothing here is any different.
export const CLEAR_WALK = 1, CLEAR_PLANT = 1.5, POST_R = 1, POST_TALL = 1000;
export function clearingPosts({ r }) {
  const out = [], R = r + CLEAR_WALK - POST_R; if (R <= 0) return [[0, 0]];
  // (the outer ring half a post apart, so its edge is never more than 4 cm inside the round; the rings within it further apart)
  for (let q = R, gap = POST_R * 0.5; q > 0; q -= POST_R * 1.4, gap = POST_R * 1.2) { const n = Math.max(3, Math.ceil(2 * Math.PI * q / gap)); for (let i = 0; i < n; i++) { const a = i / n * 2 * Math.PI; out.push([Math.cos(a) * q, Math.sin(a) * q]); } }
  out.push([0, 0]); return out;
}
// (`stones`: more of them than the land file has, [[x, z, size across], ...] in the land's own metres: those of a place where ore is dug, labs/dino/ore.js)
export function makeObstacles(L, clearing = null, stones = null) {
  const posts = clearing ? clearingPosts(clearing) : [], gone = (px, pz, pr) => clearing !== null && Math.hypot(px - clearing.x, pz - clearing.z) < clearing.r + CLEAR_PLANT + pr;
  const half = L.world / 2, T = L.trees, B = L.boulders, nt = T.length / 6, nb = B.length / 5, more = stones || [], n = nt + nb + posts.length + more.length;
  const x = new Float32Array(n), y = new Float32Array(n), r = new Float32Array(n), kind = new Uint8Array(n), tall = new Float32Array(n);
  let k = 0;
  for (let i = 0; i < nt; i++) { if (T[i * 6 + 4] < 0.02 || gone(T[i * 6], T[i * 6 + 1], 0)) continue; x[k] = T[i * 6] + half; y[k] = T[i * 6 + 1] + half; r[k] = T[i * 6 + 4]; tall[k] = T[i * 6 + 3]; kind[k] = 0; k++; }
  for (let i = 0; i < nb; i++) { if (gone(B[i * 5], B[i * 5 + 1], B[i * 5 + 3] * 0.42)) continue; x[k] = B[i * 5] + half; y[k] = B[i * 5 + 1] + half; r[k] = B[i * 5 + 3] * 0.42; tall[k] = B[i * 5 + 3]; kind[k] = 1; k++; }
  for (const [px, pz, size] of more) { if (gone(px, pz, size * 0.42)) continue; x[k] = px + half; y[k] = pz + half; r[k] = size * 0.42; tall[k] = size; kind[k] = 1; k++; }
  for (const [px, pz] of posts) { x[k] = clearing.x + px + half; y[k] = clearing.z + pz + half; r[k] = POST_R; tall[k] = POST_TALL; kind[k] = 1; k++; }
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
// (can a body of reach `sr` (its half length and radius) at x, y, facing anywhere, touch this obstacle: far fewer than are near it, and quick to say)
export const mayTouch = (O, o, x, y, sr) => { const dx = O.x[o] - x, dy = O.y[o] - y, R = sr + O.r[o] + 0.01; return dx * dx + dy * dy < R * R; };
// (would a body standing at x, y facing h overlap a trunk or boulder it cannot pass: the start of a run uses it, so no animal is
// placed inside one)
export function inObstacle(O, T, x, y, h, s, r, kg) {
  const tp = trunkPass(kg, T), rp = rockPass(kg, T);
  const R = s + r + 10, i0 = Math.max(0, ((x - R) / OB) | 0), i1 = Math.min(O.gw - 1, ((x + R) / OB) | 0), j0 = Math.max(0, ((y - R) / OB) | 0), j1 = Math.min(O.gw - 1, ((y + R) / OB) | 0);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const c = j * O.gw + i; for (let k = O.start[c]; k < O.start[c + 1]; k++) { const o = O.list[k]; if ((O.kind[o] === 1 ? O.tall[o] > rp : O.r[o] > tp) && mayTouch(O, o, x, y, s + r) && overlapCircle(x, y, h, s, r, O.x[o], O.y[o], O.r[o]) > 0) return true; } }
  return false;
}

// ---- the way round, on the fine cells ----
// A* over a grid of `n` by `n` cells, eight ways, as RMRF's astarGrid does (its goalR, maxNodes and partial: the nearest point it
// could reach), but kept in typed arrays and without its turn penalty, so a search over the land file's million fine cells takes
// milliseconds (round one's copy of /home/bitwizard/rmrf/js/astar.js, keyed by strings, took about 47 ms a path of a few hundred
// metres on the fine cells against 2.5 here: rigs/ecosystem-rt2/rt2/astar_time.mjs).
// (round twenty-seven: this was three quarters of a run's whole time. It finds the very same ways as before, cell for cell, but
//   - which of a cell's eight neighbours can be stepped to is worked out once for the whole land (`waysOf`: a byte a cell, a bit a
//     way), not asked cell by cell in every search;
//   - a search whose goal is not joined to its start by the steps it may take used to look through all the ground there is before it
//     gave the nearest point: `least` (the shortest distance left, over the ground joined to the start) says when that nearest
//     point has been found, and it stops there)
// `ways`: waysOf's bytes. `least`: 0 where the goal can be reached.
let CELLF = null, CELLI = null, STAMP = 0, HEAPF = null, HEAPE = null;   // (each cell's cost, side by side with its search's stamp and the way it was stepped to (8: the start); the heap's entries, a key (a float) and its cell)
const HEAP = 1 << 20;
const DI = new Int32Array([1, -1, 0, 0, 1, 1, -1, -1]), DJ = new Int32Array([0, 0, 1, -1, 1, -1, 1, -1]);
// (coming from a cell that could step all eight ways, the cells beside both of them were reached from that one already, and for less: only
// the ways on from here need looking at, three of eight after a straight step, five after a slanting one)
const ONWARD = new Uint8Array(9).fill(255); for (let d = 0; d < 8; d++) for (let e = 0; e < 8; e++) if (Math.abs(DI[d] + DI[e]) <= 1 && Math.abs(DJ[d] + DJ[e]) <= 1) ONWARD[d] &= ~(1 << e);
// (`corners` false: never between two cells that touch only at a corner unless both cells beside it are open. Round three: `corners`
// true lets it step so, as an animal's own walk can (behaviour.js steer walks in pieces of half a cell, so it slips through such a
// pinch): its paths, its stretches of ground (world.js) and its walk then agree. Round two's paths never cut a corner while its
// walk did, and a herd walked through a pinch into a pocket the path finder could never find the way out of)
export function waysOf(n, m, corners) {
  const W = new Uint8Array(n * n);
  for (let j = 0, c = 0; j < n; j++) for (let i = 0; i < n; i++, c++) {
    let b = 0;
    for (let d = 0; d < 8; d++) { const ni = i + DI[d], nj = j + DJ[d]; if (ni < 0 || nj < 0 || ni >= n || nj >= n || m[nj * n + ni] !== 1) continue;
      if (!corners && d > 3 && (m[j * n + ni] !== 1 || m[nj * n + i] !== 1)) continue; b |= 1 << d; }
    W[c] = b;
  }
  return W;
}
const octile = (dx, dy, goalR) => { if (dx < 0) dx = -dx; if (dy < 0) dy = -dy; const v = (dx > dy ? dx + 0.4142 * dy : dy + 0.4142 * dx) - goalR; return v > 0 ? v : 0; };
// (the least distance left, as findFine counts it, over the cells whose number in `comp` is `own`: rings out from the goal)
export function leastTo(n, comp, own, gi, gj, goalR = 1.5) {
  let best = Infinity;
  for (let r = 0; r < n && r - goalR < best; r++) { const j0 = gj - r, j1 = gj + r, i0 = gi - r, i1 = gi + r;
    for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) { const step = j === j0 || j === j1 || r === 0 ? 1 : 2 * r;
      for (let i = i0; i <= i1; i += step) if (i >= 0 && i < n && comp[j * n + i] === own) { const v = octile(i - gi, j - gj, goalR); if (v < best) best = v; } } }
  return best;
}
// (the cell itself: of those that near, the nearest to the start si, sj)
export const octileOf = (dx, dy) => octile(dx, dy, 0);
export function nearestTo(n, comp, own, gi, gj, si, sj) {
  let best = Infinity, bd = Infinity, bc = -1;
  for (let r = 0; r < n && r <= best; r++) { const j0 = gj - r, j1 = gj + r, i0 = gi - r, i1 = gi + r;
    for (let j = Math.max(0, j0); j <= Math.min(n - 1, j1); j++) { const step = j === j0 || j === j1 || r === 0 ? 1 : 2 * r;
      for (let i = i0; i <= i1; i += step) if (i >= 0 && i < n && comp[j * n + i] === own) { const v = octile(i - gi, j - gj, 0), d = octile(i - si, j - sj, 0); if (v < best || (v === best && d < bd)) { best = v; bd = d; bc = j * n + i; } } } }
  return bc;
}
// THE COARSE MAP (round twenty-seven, the game's maker's "like use a navmesh"): the ground cut into squares of BLK cells, each square's ground into pieces joined
// inside it, and which pieces touch which across the squares' sides. A long way is looked for over the pieces first (a few thousand, not a million cells), then
// cell by cell only through those pieces and the ones beside them.
const BLK = 16;
// (`fence`: a built fence's own steps, fence.js: `cut` shuts a step between two squares, `links` join two through a gap)
export function piecesOf(n, m, fence = null) {
  const P = new Int32Array(n * n).fill(-1), st = new Int32Array(BLK * BLK * 4), X = [], Y = []; let np = 0;
  for (let c0 = 0; c0 < n * n; c0++) { if (m[c0] !== 1 || P[c0] >= 0) continue; const bi = ((c0 % n) / BLK) | 0, bj = ((c0 / n) / BLK) | 0; let sp = 0, sx = 0, sy = 0, k = 0; st[sp++] = c0; P[c0] = np;
    while (sp) { const c = st[--sp], x = c % n, y = (c / n) | 0; sx += x; sy += y; k++;
      for (let d = 0; d < 4; d++) { const a = x + DI[d], b = y + DJ[d]; if (a < 0 || b < 0 || a >= n || b >= n || ((a / BLK) | 0) !== bi || ((b / BLK) | 0) !== bj) continue; if (fence !== null && (fence.cut[c] >> d & 1)) continue; const q = b * n + a; if (m[q] === 1 && P[q] < 0) { P[q] = np; st[sp++] = q; } } }
    X.push(sx / k); Y.push(sy / k); np++; }
  const N = Array.from({ length: np }, () => new Set());
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const p = P[y * n + x]; if (p < 0) continue; for (let d = 0; d < 3; d += 2) { const a = x + DI[d], b = y + DJ[d]; if (a >= n || b >= n || (fence !== null && (fence.cut[y * n + x] >> d & 1))) continue; const q = P[b * n + a]; if (q >= 0 && q !== p) { N[p].add(q); N[q].add(p); } } }
  if (fence !== null) for (const [c, L] of fence.links) for (const l of L) { const p = P[c], q = P[l.to]; if (p >= 0 && q >= 0 && p !== q) { N[p].add(q); N[q].add(p); } }
  const start = new Int32Array(np + 1); for (let p = 0; p < np; p++) start[p + 1] = start[p] + N[p].size; const to = new Int32Array(start[np]); for (let p = 0, i = 0; p < np; p++) for (const q of N[p]) to[i++] = q;
  return { n: np, piece: P, x: Float32Array.from(X), y: Float32Array.from(Y), start, to, g: new Float64Array(np), from: new Int32Array(np), seen: new Int32Array(np), shut: new Int32Array(np), allow: new Int32Array(np), tag: 0 };
}
// (marks in `allow` the pieces along the shortest way over the pieces from cell s to cell e, and those touching them; false if they are not joined)
export function alongPieces(C, s, e) {
  const a = C.piece[s], z = C.piece[e], tag = ++C.tag, { g, from, seen, shut, allow, x, y, start, to } = C; if (a < 0 || z < 0) return false;
  const hk = [0], hv = [a], push = (k, v) => { let c = hk.length; hk.push(k); hv.push(v); while (c > 0) { const p = (c - 1) >> 1; if (hk[p] <= k) break; hk[c] = hk[p]; hv[c] = hv[p]; c = p; } hk[c] = k; hv[c] = v; };
  const pop = () => { const v = hv[0], k = hk.pop(), w = hv.pop(), n = hk.length; if (n > 0) { let c = 0; for (;;) { let l = 2 * c + 1; if (l >= n) break; if (l + 1 < n && hk[l + 1] < hk[l]) l++; if (hk[l] >= k) break; hk[c] = hk[l]; hv[c] = hv[l]; c = l; } hk[c] = k; hv[c] = w; } return v; };
  g[a] = 0; from[a] = -1; seen[a] = tag; let ok = false;
  while (hk.length) { const p = pop(); if (p === z) { ok = true; break; } if (shut[p] === tag) continue; shut[p] = tag;
    for (let i = start[p]; i < start[p + 1]; i++) { const q = to[i], ng = g[p] + Math.sqrt((x[q] - x[p]) ** 2 + (y[q] - y[p]) ** 2); if (seen[q] === tag && ng >= g[q]) continue; seen[q] = tag; g[q] = ng; from[q] = p; push(ng + Math.sqrt((x[q] - x[z]) ** 2 + (y[q] - y[z]) ** 2), q); } }
  if (!ok) return false;
  for (let p = z; p >= 0; p = from[p]) { allow[p] = tag; for (let i = start[p]; i < start[p + 1]; i++) allow[to[i]] = tag; }
  return true;
}
// (the most squares looked at for one way. Giving up sooner was tried in rounds twenty-seven and twenty-nine: at 45 and 30 thousand no time was saved, at 15 and under animals got stuck two to five times as often)
const MOST_SQUARES = 60000;
export function findFine(n, ways, si, sj, gi, gj, { goalR = 1.5, maxNodes = MOST_SQUARES, least = 0, piece = null, allow = null, tag = 0, links = null } = {}) {
  const N = n * n, by = links !== null ? new Map() : null, hs = octile(si - gi, sj - gj, goalR);
  if (least >= hs - 0.5 && least > 0) return null;   // (nowhere it can get to is nearer than where it stands)
  if (CELLI === null || CELLI.length !== N * 2 || STAMP > 1e8) { const buf = new ArrayBuffer(N * 8); CELLF = new Float32Array(buf); CELLI = new Int32Array(buf); const hb = new ArrayBuffer(HEAP * 8); HEAPF = new Float32Array(hb); HEAPE = new Int32Array(hb); STAMP = 0; }
  const cf = CELLF, ci = CELLI, hf = HEAPF, he = HEAPE, stamp = ++STAMP; let hn = 1;
  const s0 = sj * n + si; cf[s0 * 2] = 0; ci[s0 * 2 + 1] = stamp << 4 | 8; hf[0] = hs; he[1] = s0;
  let best = s0, bestH = hs, popped = 0, goal = -1, stopK = Infinity;
  const g2 = goalR * goalR;
  while (hn > 0) {
    // (the cheapest off the heap)
    // (the last entry goes in at the top: the hole there moves down the smaller children to the bottom, and the entry climbs back from
    // there: the same heap as sifting it down, for half the comparing. Keys are never below 0, so their bits, read as whole numbers,
    // sort as they do; the smaller child is picked by a shift, with nothing for the machine to guess)
    const c = he[1], popK = hf[0]; hn--;
    { const o = hn << 1, k = he[o], v = he[o + 1]; let p = 0, l = 1;
      while (l + 1 < hn) { const kl = he[l << 1], kr = he[(l << 1) + 2], less = (kr - kl) >> 31; l -= less; he[p << 1] = kl + ((kr - kl) & less); he[(p << 1) + 1] = he[(l << 1) + 1]; p = l; l = 2 * p + 1; }
      if (l < hn) { he[p << 1] = he[l << 1]; he[(p << 1) + 1] = he[(l << 1) + 1]; p = l; }
      while (p > 0) { const u = (p - 1) >> 1, ku = he[u << 1]; if (ku < k) break; he[p << 1] = ku; he[(p << 1) + 1] = he[(u << 1) + 1]; p = u; }
      he[p << 1] = k; he[(p << 1) + 1] = v; }
    // (the nearest point there is has been found, and nothing left on the heap is cheap enough to change the way to it)
    if (popK > stopK) break;
    const j = (c / n) | 0, i = c - j * n, gc = cf[c * 2], hc = octile(i - gi, j - gj, goalR);
    if (popK - hc > gc + 1e-3) continue;   // (an old entry: a cheaper way here was found since)
    if (++popped > maxNodes) break;
    if (hc < bestH) { bestH = hc; best = c; if (hc <= least) stopK = popK + 0.25; }
    if ((i - gi) * (i - gi) + (j - gj) * (j - gj) <= g2) { goal = c; break; }
    const from = ci[c * 2 + 1] & 15; let w = ways[c]; if (from < 8 && ways[c - DJ[from] * n - DI[from]] === 255) w &= ONWARD[from];
    for (; w !== 0; w &= w - 1) {
      const d = 31 - Math.clz32(w & -w), ni = i + DI[d], nj = j + DJ[d], q = nj * n + ni, ng = gc + (d > 3 ? 1.4142 : 1), o = q * 2;
      if (piece !== null && allow[piece[q]] !== tag) continue;   // (only along the way the coarse map gave)
      if (ci[o + 1] >> 4 === stamp && !(ng < cf[o])) continue;
      cf[o] = ng; ci[o + 1] = stamp << 4 | d;
      if (hn >= HEAP) continue;
      let p = hn++; hf[p << 1] = ng + octile(ni - gi, nj - gj, goalR); const k = he[p << 1];
      while (p > 0) { const u = (p - 1) >> 1, ku = he[u << 1]; if (ku <= k) break; he[p << 1] = ku; he[(p << 1) + 1] = he[(u << 1) + 1]; p = u; }
      he[p << 1] = k; he[(p << 1) + 1] = q;
    }
    // (through a gap in a fence, fence.js: marked 9, and `by` says where from)
    if (links !== null && links.has(c)) for (const l of links.get(c)) {
      const q = l.to, ni = q % n, nj = (q / n) | 0, ng = gc + l.steps, o = q * 2; if (piece !== null && allow[piece[q]] !== tag) continue; if ((ci[o + 1] >> 4 === stamp && !(ng < cf[o])) || hn >= HEAP) continue; cf[o] = ng; ci[o + 1] = stamp << 4 | 9; by.set(q, c);
      let p = hn++; hf[p << 1] = ng + octile(ni - gi, nj - gj, goalR); const k = he[p << 1]; while (p > 0) { const u = (p - 1) >> 1, ku = he[u << 1]; if (ku <= k) break; he[p << 1] = ku; he[(p << 1) + 1] = he[(u << 1) + 1]; p = u; } he[p << 1] = k; he[(p << 1) + 1] = q; }
  }
  const end = goal >= 0 ? goal : best; if (goal < 0 && bestH >= hs - 0.5) return null;
  const out = []; for (let c = end; ;) { out.push(c); const d = ci[c * 2 + 1] & 15; if (d === 8) break; c = d === 9 ? by.get(c) : c - (DJ[d] * n + DI[d]); } out.reverse();
  out.reached = goal >= 0; out.nodes = popped; return out;
}
