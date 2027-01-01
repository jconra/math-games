// WHAT THE WATER KNOWS OF THE LAND (DINO SEA 1), in plain JavaScript, no three.js (tested headless); water.js draws with it.
// The game's maker, 2026-12-21, on a better sea: "Yes: turquoise over the shallows, ripples, and the sky reflected (a large
// job)".
//   throughWater(c, depth, light)  a colour lying `depth` metres down as it looks from above: the same sum as water.js's
//                      shader. Water takes red first, green next, blue last, both on the light's way down and on the way back up, and
//                      gives back a little deep blue of its own: so pale sand goes turquoise in the shallows, then blue, then deep blue.
//   depthMap(L)        a picture of the sea's floor, a pixel a cell: how deep, how rocky, how far off the shore
//   topMap(L, forest)  a picture of what stands on the island (the land with its trees on it) seen from the side: how high and
//                      what colour, for the water to mirror
//   freshAttributes(L, pos)  at each corner of the rivers' and lakes' sheet: how deep the water is there, and which way
//                      and how steeply it runs
//   whiteWater(L, pos, flow), rocksInWater(L, feet), foamSteps(N)     the froth: below steep water and at a bank, on the rocks a river runs at, and its picture
//   shoreGround(L, a, C)     one piece of ground (land.js chunkArrays), its corners under the sea put right: the sea floor's sand was
//                      spread up over the first metres of every cliff, a beige band all round an island that has three beaches
//   rippleTile(N)      the ripples, one small picture that repeats: slopes, height, and the slopes squared (so far off, where a
//                      pixel holds many ripples, the shader still knows how rough they are)
import { drain } from './steps.js?v=2';
import { cellColour, looks, rockTone, noiseOf } from './land.js?v=7';

// THE SEA'S WATER: how much of the red, green and blue it takes a metre; the blue it gives back when deep (a share of the
// light on it, linear); how much longer than the depth the light's way is, down and back; past `gone` metres (from, to)
// nothing of the floor is left; `thin`: the water over the first metre or so counts for less, so sand turns to turquoise slowly
export const SEA_WATER = { k: [0.24, 0.047, 0.028], deep: [0.0035, 0.03, 0.085], way: 2.1, gone: [22, 42], thin: 1.1 };
// THE RIVERS' AND LAKES': green-brown, dark, seen into less than a metre or two
export const FRESH_WATER = { k: [0.8, 0.5, 0.72], deep: [0.028, 0.062, 0.05], way: 2.1 };
// the sea floor: golden sand in the first metre, pale sand further down, rock, and the dark patches (weed and coral) that lie on the sand from a couple of metres down
export const BED = { wet: [0.56, 0.44, 0.27], sand: [0.66, 0.6, 0.46], rock: [0.17, 0.16, 0.125], weed: [0.075, 0.105, 0.07] };
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), step = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export function throughWater(c, depth, light = 1, W = SEA_WATER) {
  const m = Math.max(0, depth), d = m * m / (m + (W.thin ?? 0) + 1e-9), on = W.gone ? 1 - step(W.gone[0], W.gone[1], m) : 1;
  return c.map((v, i) => { const t = Math.exp(-W.k[i] * W.way * d) * on; return v * t + W.deep[i] * light * (1 - t); });
}

// each cell's distance to the nearest cell where on(k), in cells, by two sweeps
function distances(n, on) {
  const d = new Float32Array(n * n).fill(1e9), D = Math.SQRT2; for (let k = 0; k < n * n; k++) if (on(k)) d[k] = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const k = j * n + i; let v = d[k]; if (i > 0) v = Math.min(v, d[k - 1] + 1); if (j > 0) { v = Math.min(v, d[k - n] + 1); if (i > 0) v = Math.min(v, d[k - n - 1] + D); if (i < n - 1) v = Math.min(v, d[k - n + 1] + D); } d[k] = v; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const k = j * n + i; let v = d[k]; if (i < n - 1) v = Math.min(v, d[k + 1] + 1); if (j < n - 1) { v = Math.min(v, d[k + n] + 1); if (i < n - 1) v = Math.min(v, d[k + n + 1] + D); if (i > 0) v = Math.min(v, d[k + n - 1] + D); } d[k] = v; }
  return d;
}
// how rocky the ground is at a cell, 0 sand .. 1 rock: a sea cell by how steep its floor is, a land cell by its kind
export function rockiness(L, k) { const K = L.kind[k]; return K === 1 ? 0 : K === 3 || K === 4 ? 1 : K === 0 ? step(12, 30, L.slope[k]) : 0.6; }

// red: the ground's height from 6 m under the sea to 4 m over it, even steps of 4 cm (the water's edge and the shallows);
// green: the depth down to 60 m, finer the shallower; blue: rockiness, smoothed; alpha: where it lies by the shore:
// from SHORE at the water's edge up to 1 OPEN metres off it, and down to 0 INLAND metres in on the land (so a lake a hand over the sea
// has none of the sea's foam)
export const NEAR_LO = -6, NEAR_HI = 4, DEEPEST = 60, OPEN = 900, INLAND = 45, SHORE = 0.25;
// (depthSteps, topSteps, rippleSteps: the same a piece at a time, steps.js)
export const depthMap = (L) => drain(depthSteps(L));
export function* depthSteps(L) {
  const n = L.n, out = new Uint8Array(n * n * 4), off = distances(n, (k) => L.kind[k] !== 0); yield; const on = distances(n, (k) => L.kind[k] === 0 && L.height[k] < L.sea); yield;
  for (let j = 0; j < n; j++) { if (j % 64 === 63) yield; for (let i = 0; i < n; i++) {
    const k = j * n + i, h = L.height[k] - L.sea; let r = 0, m = 0;
    if (h > -30 && h < 30) { for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= n || q >= n) continue; r += rockiness(L, q * n + p); m++; } r /= m; } else r = 1;
    out[k * 4] = Math.round(255 * clamp((h - NEAR_LO) / (NEAR_HI - NEAR_LO))); out[k * 4 + 1] = Math.round(255 * Math.sqrt(clamp(-h / DEEPEST)));
    out[k * 4 + 2] = Math.round(255 * r); out[k * 4 + 3] = Math.round(255 * (off[k] > 0 ? SHORE + (1 - SHORE) * clamp(off[k] * L.cell / OPEN) : SHORE * (1 - clamp(on[k] * L.cell / INLAND))));
  } }
  return out;
}
// (the depth the shader reads back out of a pixel of it, the same sum: tests)
export const depthOf = (r, g) => { const near = NEAR_LO + (NEAR_HI - NEAR_LO) * r / 255; return near > NEAR_LO + 0.6 ? -near : Math.max(-near, DEEPEST * (g / 255) * (g / 255)); };

// what stands on the island: alpha the height of the ground or of the trees on it (the root of its share of `most`), the
// colours the ground's own, or a crown's as a wood shows from the side (its lit leaves and the dark between them)
export const CROWN = { palm: [0.1, 0.125, 0.045], other: [0.062, 0.088, 0.045] };
export const topMap = (...a) => drain(topSteps(...a));
export function* topSteps(L, forest, size = 512, C = looks(), rock = undefined) {
  const noise = noiseOf(L);
  const n = L.n, f = n / size, out = new Uint8Array(size * size * 4), top = new Float32Array(size * size), col = new Float32Array(size * size * 3), c = [0, 0, 0];
  for (let j = 0; j < size; j++) { if (j % 32 === 31) yield; for (let i = 0; i < size; i++) {
    let h = L.sea; for (let b = 0; b < f; b++) for (let a = 0; a < f; a++) { const k = (j * f + b) * n + i * f + a; h = Math.max(h, L.height[k], isFinite(L.water[k]) ? L.water[k] : h); }
    const q = j * size + i; top[q] = h; const k = (j * f + (f >> 1)) * n + i * f + (f >> 1), share = cellColour(L, k, C, forest, c, 0);
    if (share > 0) { const t = rockTone(share, noise((i * f + (f >> 1) + 0.5) * L.cell - L.world / 2, (j * f + (f >> 1) + 0.5) * L.cell - L.world / 2, L.height[k]), rock); for (let s = 0; s < 3; s++) c[s] *= t[s]; }
    col.set(c, q * 3);
  } }
  const T = L.trees, kinds = L.header.treeKinds, cell = L.world / size, half = L.world / 2;
  if (T) for (let t = 0; t < T.length; t += 6) {
    if (t % 60000 === 0) yield;
    const H = T[t + 3]; if (H < 2.5) continue;
    const r = Math.max(1.5, H * 0.36), x = (T[t] + half) / cell - 0.5, z = (T[t + 1] + half) / cell - 0.5, R = r / cell, C1 = kinds[T[t + 5]] === 'palm' ? CROWN.palm : CROWN.other;
    for (let j = Math.max(0, Math.round(z - R)); j <= Math.min(size - 1, Math.round(z + R)); j++) for (let i = Math.max(0, Math.round(x - R)); i <= Math.min(size - 1, Math.round(x + R)); i++) {
      const d = Math.min(1, Math.hypot(i - x, j - z) / Math.max(R, 0.5)), y = T[t + 2] + H * (1 - 0.35 * d * d), q = j * size + i; if (y > top[q]) { const m = 0.65 + 0.7 * ((T[t] * 7.31 + T[t + 1] * 3.17) % 1 + 1) % 1; top[q] = y; for (let s = 0; s < 3; s++) col[q * 3 + s] = C1[s] * m; }
    }
  }
  let most = 1; for (const v of top) most = Math.max(most, v - L.sea);
  for (let q = 0; q < size * size; q++) { for (let s = 0; s < 3; s++) out[q * 4 + s] = Math.round(255 * Math.sqrt(clamp(col[q * 3 + s]))); out[q * 4 + 3] = Math.round(255 * Math.sqrt(clamp((top[q] - L.sea) / most))); }
  return { data: out, size, most };
}

// at each corner of the fresh water's sheet (land.js waterArrays: corners at the cells' middles): the water's depth
// (under 0 where the sheet runs on into its bank: the water's edge is where it goes through 0, a smooth line, not the
// cells' steps), and [x, z, steepness] of a river's run (0 on a lake)
export function freshAttributes(L, pos) {
  const n = L.n, V = pos.length / 3, half = L.world / 2, W = L.water, K = L.kind, depth = new Float32Array(V), flow = new Float32Array(V * 3), wet = (k) => (K[k] === 5 || K[k] === 6) && isFinite(W[k]);
  for (let v = 0; v < V; v++) {
    const i = Math.round((pos[v * 3] + half) / L.cell - 0.5), j = Math.round((pos[v * 3 + 2] + half) / L.cell - 0.5), k = j * n + i;
    // (a wet cell is never shallower than a hand and a half and a dry one counts as no higher than a low bank, so a stream one cell wide still shows as water)
    depth[v] = wet(k) ? Math.max(0.45, pos[v * 3 + 1] - L.height[k]) : Math.max(-0.4, Math.min(pos[v * 3 + 1] - L.height[k], 0.3));
    // (a plane laid through the water levels of the river's cells within 3 of it: its slope is the way the river runs)
    let m = 0, sx = 0, sz = 0, sw = 0, sxx = 0, szz = 0, sxz = 0, sxw = 0, szw = 0, river = 0;
    for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) { const p = i + a, q = j + b; if (p < 0 || q < 0 || p >= n || q >= n) continue; const c = q * n + p; if (!wet(c)) continue; m++; if (K[c] === 5) river++; sx += a; sz += b; sw += W[c]; sxx += a * a; szz += b * b; sxz += a * b; sxw += a * W[c]; szw += b * W[c]; }
    if (m < 3 || !river) continue;
    const xx = sxx - sx * sx / m + 0.5, zz = szz - sz * sz / m + 0.5, xz = sxz - sx * sz / m, xw = sxw - sx * sw / m, zw = szw - sz * sw / m, det = xx * zz - xz * xz;
    const gx = -(xw * zz - zw * xz) / det / L.cell, gz = -(zw * xx - xw * xz) / det / L.cell, s = Math.hypot(gx, gz); if (s < 1e-5) continue;
    const share = river / m; flow[v * 3] = gx / s * share; flow[v * 3 + 1] = gz / s * share; flow[v * 3 + 2] = Math.min(2, s) * share;
  }
  return { depth, flow };
}

// WHITE WATER (the game's maker, 2027-01-01: "some froth (white water) where it is steep and running into rocks"): how churned the water is at each corner of the
// sheet, 0 to 1, beyond what its own slope says: below a steep stretch it stays white for some metres downstream, the steeper the farther; and where it runs
// at a bank. flow: freshAttributes' own
export const CHURN = { from: 0.14, full: 0.9, cells: 7 };
export function whiteWater(L, pos, flow) {
  const n = L.n, V = pos.length / 3, half = L.world / 2, at = new Map(), churn = new Float32Array(V), cell = (x) => Math.round((x + half) / L.cell - 0.5); for (let v = 0; v < V; v++) at.set(cell(pos[v * 3 + 2]) * n + cell(pos[v * 3]), v);
  for (let v = 0; v < V; v++) {
    const k = step(CHURN.from, CHURN.full, flow[v * 3 + 2]); if (k < 0.02) continue; const far = 1.5 + k * (CHURN.cells - 1.5); let x = pos[v * 3], z = pos[v * 3 + 2], dx = flow[v * 3], dz = flow[v * 3 + 1];
    for (let s = 0; s <= far; s++) {
      const i = cell(x), j = cell(z), on = (0.35 + 0.65 * k) * (1 - s / (far + 1)); for (let b = 0; b <= 1; b++) for (let a = 0; a <= 1; a++) { const q = at.get((j + b) * n + i + a); if (q !== undefined) churn[q] = Math.max(churn[q], on * (a || b ? 0.75 : 1)); }
      const q = at.get(j * n + i); if (q !== undefined) { const l = Math.hypot(flow[q * 3], flow[q * 3 + 1]); if (l > 0.2) { dx = flow[q * 3] / l; dz = flow[q * 3 + 1] / l; } } x += dx * L.cell; z += dz * L.cell;
    }
  }
  // (and at a bank: the next cell the way it runs is dry, higher land)
  for (let v = 0; v < V; v++) { const st = flow[v * 3 + 2]; if (st < 0.03) continue; const i = cell(pos[v * 3] + flow[v * 3] * L.cell * 1.3), j = cell(pos[v * 3 + 2] + flow[v * 3 + 1] * L.cell * 1.3), k = j * n + i; if (i >= 0 && j >= 0 && i < n && j < n && L.kind[k] !== 5 && L.kind[k] !== 6 && L.kind[k] !== 0 && L.height[k] > pos[v * 3 + 1] + 0.4) churn[v] = Math.max(churn[v], 0.55 * step(0.03, 0.2, st)); }
  return churn;
}
// THE ROCKS THAT STAND IN A RIVER, for the water to break on. feet: { n (its number in the land file), x, z, rim: its outline at the water, ROCK_WAYS distances from x, z, the first along x
// and round towards z (rock.js rimOf) }. -> { at: two bytes a cell of the land, the numbers (1 on, 0 none) of the nearest two; rows: six rows of ROCKS + 1 times four numbers: x, z, the way
// the water runs there (radians), how hard it runs; the outline; how far the rock reaches across the stream, down it, and its mean radius; no: Map n -> number }
export const ROCKS = 255, ROCK_WAYS = 16, ROCK_ROWS = 6, ROCK_REACH = 4;
export function rocksInWater(L, feet) {
  const n = L.n, half = L.world / 2, W = ROCKS + 1, at = new Uint8Array(n * n * 2), rows = new Float32Array(W * ROCK_ROWS * 4), no = new Map(), best = new Map(), cell = (x) => Math.floor((x + half) / L.cell), river = (x, z) => { const i = cell(x), j = cell(z); return i >= 0 && j >= 0 && i < n && j < n && L.kind[j * n + i] === 5; };
  for (const f of feet) {
    if (no.size >= ROCKS) break; let sx = 0, sz = 0, st = 0, m = 0, mean = 0;
    for (let a = 0; a < ROCK_WAYS; a++) { const c = Math.cos(a * 2 * Math.PI / ROCK_WAYS), s = Math.sin(a * 2 * Math.PI / ROCK_WAYS), x = f.x + c * (f.rim[a] + 0.8), z = f.z + s * (f.rim[a] + 0.8); mean += f.rim[a] / ROCK_WAYS; if (!river(x, z)) continue; const w = freshAttributes(L, [x, 0, z]).flow; sx += w[0]; sz += w[1]; st += w[2]; m++; }
    if (!m || Math.hypot(sx, sz) < 0.1 * m) continue; const hard = step(0.006, 0.1, st / m); if (hard < 0.03) continue;
    const id = no.size + 1, way = Math.atan2(sz, sx), fx = Math.cos(way), fz = Math.sin(way); no.set(f.n, id); let wide = 0, long = 0;
    for (let a = 0; a < ROCK_WAYS; a++) { const t = a * 2 * Math.PI / ROCK_WAYS, x = Math.cos(t) * f.rim[a], z = Math.sin(t) * f.rim[a]; wide = Math.max(wide, Math.abs(z * fx - x * fz)); long = Math.max(long, x * fx + z * fz); rows[(W * (1 + (a >> 2)) + id) * 4 + (a & 3)] = f.rim[a]; }
    rows.set([f.x, f.z, way, hard], id * 4); rows.set([wide, long, mean, 0], (W * 5 + id) * 4);
    const R = Math.max(wide, long) * 1.5 + mean * 1.5 + ROCK_REACH;
    for (let j = Math.max(0, cell(f.z - R)); j <= Math.min(n - 1, cell(f.z + R)); j++) for (let i = Math.max(0, cell(f.x - R)); i <= Math.min(n - 1, cell(f.x + R)); i++) {
      const x = (i + 0.5) * L.cell - half - f.x, z = (j + 0.5) * L.cell - half - f.z, l = Math.hypot(x, z), d = l - f.rim[Math.round((Math.atan2(z, x) / (2 * Math.PI) + 1) * ROCK_WAYS) % ROCK_WAYS], k = j * n + i; if (d > (x * fx + z * fz > 0 ? ROCK_REACH + mean * 1.5 : 2) + L.cell * 0.71) continue;
      const B = best.get(k) || [[1e9, 0], [1e9, 0]]; B.push([d, id]); B.sort((a, b) => a[0] - b[0]); B.length = 2; best.set(k, B); at[k * 2] = B[0][1]; at[k * 2 + 1] = B[1][1];
    }
  }
  return { at, rows, no };
}
// THE FOAM, one small picture that repeats: red lumps of thick froth; green the streaks of a falling sheet, down the picture; blue the lace thin foam breaks into, a net round dark holes
export function* foamSteps(N = 256) {
  const d = new Uint8Array(N * N * 4), hash = (i, j, s) => { let h = Math.imul(i, 374761393) ^ Math.imul(j, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 14)) >>> 0) / 4294967296; };
  const noise = (x, y, px, py, s) => { const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), at = (a, b) => hash(a % px, b % py, s); return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v; };
  // (how near a spot is to the line between its two nearest holes: 1 on it)
  const net = (x, y, p, s) => { const i = Math.floor(x), j = Math.floor(y); let a = 9, b = 9; for (let q = -1; q <= 1; q++) for (let r = -1; r <= 1; r++) { const I = (i + r + p) % p, J = (j + q + p) % p, e = Math.hypot(i + r + hash(I, J, s) - x, j + q + hash(I, J, s + 1) - y); if (e < a) { b = a; a = e; } else if (e < b) b = e; } return 1 - clamp((b - a) * 2.2); };
  for (let y = 0; y < N; y++) { if (y % 24 === 23) yield; for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, k = (y * N + x) * 4, wx = u + 0.05 * (noise(u * 5, v * 5, 5, 5, 11) - 0.5), wy = v + 0.05 * (noise(u * 5, v * 5, 5, 5, 12) - 0.5), lump = 0.5 * noise(u * 6, v * 6, 6, 6, 4) + 0.3 * noise(u * 17, v * 17, 17, 17, 5) + 0.2 * noise(u * 43, v * 43, 43, 43, 6);
    d[k] = 255 * clamp((lump - 0.22) / 0.56); d[k + 1] = 255 * clamp(0.5 * noise(u * 26, v * 3, 26, 3, 1) + 0.32 * noise(u * 61, v * 6, 61, 6, 2) + 0.18 * noise(u * 9, v * 2, 9, 2, 3));
    d[k + 2] = 255 * clamp(0.62 * net((wx + 1) % 1 * 9, (wy + 1) % 1 * 9, 9, 21) + 0.38 * net((wx + 1) % 1 * 23, (wy + 1) % 1 * 23, 23, 31)); d[k + 3] = 255;
  } }
  return d;
}

// a stream one cell wide runs from corner to corner of the land's squares. A square folded along its two dry corners is a little dam across
// it (the stream showed as a row of tiles): such a square is folded along its two wet ones, in the ground and in the water's sheet
// alike. Only how the corners are joined changes, never the land. `a`: { pos, index }, six indices a square, the first its corner
export function joinStreams(L, a, squares = a.index.length / 6) {
  const n = L.n, half = L.world / 2, X = a.index, P = a.pos, near = nearWater(L), at = (v) => Math.round((P[v * 3 + 2] + half) / L.cell - 0.5) * n + Math.round((P[v * 3] + half) / L.cell - 0.5);
  let turned = 0;
  for (let o = 0; o < squares * 6; o += 6) {
    // (land.js folds a square one of two ways: 00 01 11, 00 11 10 or 00 01 10, 10 01 11)
    const p00 = X[o], k00 = at(p00); if (near[k00] < 0) continue;
    const p01 = X[o + 1], one = X[o + 3] === p00, p10 = one ? X[o + 5] : X[o + 2], p11 = one ? X[o + 2] : X[o + 5];
    const k10 = at(p10), k01 = at(p01), k11 = at(p11), w00 = near[k00] === k00, w10 = near[k10] === k10, w01 = near[k01] === k01, w11 = near[k11] === k11;
    if (w00 && w11 && !w10 && !w01) { X[o + 2] = p11; X[o + 3] = p00; X[o + 4] = p11; X[o + 5] = p10; }
    else if (w10 && w01 && !w00 && !w11) { X[o + 2] = p10; X[o + 3] = p10; X[o + 4] = p01; X[o + 5] = p11; }
    else continue;
    turned++;
  }
  return turned;
}
// each cell's nearest river or lake cell, itself if it is one, -1 with none within 8 or so cells: worked out once for a land
const NEAR = new WeakMap();
function nearWater(L) {
  let N = NEAR.get(L); if (N) return N;
  const n = L.n; N = new Int32Array(n * n).fill(-1); const D = new Float32Array(n * n).fill(1e9), Q = [];
  for (let k = 0; k < n * n; k++) if ((L.kind[k] === 5 || L.kind[k] === 6) && isFinite(L.water[k])) { N[k] = k; D[k] = 0; Q.push(k); }
  for (let q = 0; q < Q.length; q++) {
    const k = Q[q], w = N[k], i = k % n, j = (k - i) / n, wi = w % n, wj = (w - wi) / n;
    for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const x = i + c, y = j + b; if (x < 0 || y < 0 || x >= n || y >= n) continue; const t = y * n + x, d = (x - wi) ** 2 + (y - wj) ** 2; if (d <= 128 && d < D[t]) { D[t] = d; N[t] = w; Q.push(t); } }
  }
  NEAR.set(L, N); return N;
}

// far off, where the ground is drawn from every 2nd, 4th or 8th cell: such a corner by a river or a lake lies just under its water, or the coarse
// ground hides the narrow streams here and there and they show as tiles. (The water's sheet draws its own shore, by its depth.)
export function sinkBanks(L, a, step) {
  const n = L.n, half = L.world / 2, near = nearWater(L); let sunk = 0;
  for (let v = 0; v < a.grid; v++) {
    const i = Math.round((a.pos[v * 3] + half) / L.cell - 0.5), j = Math.round((a.pos[v * 3 + 2] + half) / L.cell - 0.5), w = near[j * n + i]; if (w < 0) continue;
    const wi = w % n, lv = L.water[w]; if (Math.max(Math.abs(wi - i), Math.abs((w - wi) / n - j)) > step) continue;
    if (a.pos[v * 3 + 1] > lv - 0.25 && a.pos[v * 3 + 1] < lv + 1.5) { a.pos[v * 3 + 1] = lv - 0.25; sunk++; }
  }
  return sunk;
}

// a piece of ground's corners under the sea: rock where the floor is steep, sand where it lies gently, so a cliff goes down
// into the water as a cliff (its texture's shares too, land.js groundMix's: [sand, stone, wet, wood])
export function shoreGround(L, a, C) {
  if (a.lo >= L.sea) return a;
  const n = L.n, half = L.world / 2, V = a.pos.length / 3;
  for (let v = 0; v < V; v++) {
    const i = Math.round((a.pos[v * 3] + half) / L.cell - 0.5), j = Math.round((a.pos[v * 3 + 2] + half) / L.cell - 0.5), k = j * n + i; if (L.kind[k] !== 0) continue;
    // (beside the land it takes after the land it touches: a beach's sand runs on down, a cliff's rock too)
    let r = rockiness(L, k), m = 1; if (L.height[k] > L.sea - 25) for (let b = -1; b <= 1; b++) for (let c = -1; c <= 1; c++) { const p = i + c, q = j + b; if (p < 0 || q < 0 || p >= n || q >= n) continue; const o = q * n + p; if (L.kind[o] !== 0) { r += 2 * rockiness(L, o); m += 2; } }
    r /= m; const g = v < a.grid ? 1 : 0.8;
    for (let s = 0; s < 3; s++) a.col[v * 3 + s] = (C.sand[s] + (C.soft[s] * 0.75 - C.sand[s]) * r) * g;
    { const was = v * 3, bare = r * 0.75 * (C.soft[0] * 0.3 + C.soft[1] * 0.59 + C.soft[2] * 0.11) * g; a.tone[v * 2] = Math.min(1, bare / (a.col[was] * 0.3 + a.col[was + 1] * 0.59 + a.col[was + 2] * 0.11)); }
    if (a.mix) { a.mix[v * 4] = 1 - r; a.mix[v * 4 + 1] = r; a.mix[v * 4 + 2] = 0; a.mix[v * 4 + 3] = 0; }
  }
  return a;
}

// THE RIPPLES: one square that repeats, a sum of waves with narrow crests and broad troughs that each fit it a whole number of times,
// the long ones going roughly one way (the wind's), the short ones every way. red, green: the slope across and along (0.5 none, SLOPE at the
// ends, in units of the tile's own usual slope); blue: the height, 0..1; alpha: the slope squared, up to SLOPE2
export const SLOPE = 3.6, SLOPE2 = 9;
export const rippleTile = (N, seed) => drain(rippleSteps(N, seed));
export function* rippleSteps(N = 256, seed = 5) {
  let s = seed; const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const waves = []; for (let w = 0; w < 64; w++) {
    const u = Math.pow(rnd(), 0.85), k = 3 * Math.pow(12, u), a = 0.45 + (rnd() + rnd() + rnd() - 1.5) * (1.3 + 2.4 * u), kx = Math.round(k * Math.cos(a)), kz = Math.round(k * Math.sin(a)); if (!kx && !kz) continue;
    waves.push([kx, kz, Math.pow(Math.hypot(kx, kz), -1.18), rnd() * 6.2832]);
  }
  const sx = new Float32Array(N * N), sz = new Float32Array(N * N), h = new Float32Array(N * N), q = 2 * Math.PI / N;
  const CREST = new Float32Array(1025); for (let i = 0; i <= 1024; i++) CREST[i] = Math.exp(1.4 * (i / 512 - 2));   // (e to the sine: narrow crests)
  const S = new Float32Array(N), C = new Float32Array(N); for (let i = 0; i < N; i++) { S[i] = Math.sin(i * q); C[i] = Math.cos(i * q); }
  for (const [kx, kz, amp, ph] of waves) { yield; const sp = Math.sin(ph), cp = Math.cos(ph); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const m = (((kx * x + kz * y) % N) + N) % N, i = y * N + x, si = S[m] * cp + C[m] * sp, e = CREST[Math.round((si + 1) * 512)], co = (C[m] * cp - S[m] * sp) * 1.4 * e; h[i] += amp * (e - 0.47); sx[i] += amp * kx * co; sz[i] += amp * kz * co; } }
  let v = 0, hv = 0; for (let i = 0; i < N * N; i++) { v += sx[i] * sx[i] + sz[i] * sz[i]; hv += h[i] * h[i]; } v = Math.sqrt(v / (N * N)); hv = Math.sqrt(hv / (N * N));
  const out = new Uint8Array(N * N * 4);
  for (let i = 0; i < N * N; i++) { const a = sx[i] / v, b = sz[i] / v; out[i * 4] = Math.round(255 * clamp(0.5 + a / SLOPE / 2)); out[i * 4 + 1] = Math.round(255 * clamp(0.5 + b / SLOPE / 2)); out[i * 4 + 2] = Math.round(255 * clamp(0.5 + h[i] / hv / 6)); out[i * 4 + 3] = Math.round(255 * clamp((a * a + b * b) / SLOPE2)); }
  return out;
}
