// THE EROSION LAB'S WORK ON THE PROCESSOR (plain JavaScript, no graphics card; tested under node in tests/):
//   rng(seed)                        a repeatable random number source
//   rockBands(o)                     the rock layers by height: how hard each band is and its colour (a table the
//                                    graphics card reads, LUT_N rows from zLo to zHi)
//   formTallShare(S), formStands(w, S)   how tall a scattered form of a given width may stand
//   spikeReach, softSpike, limitSpikes   the "Tallest spike" limit of stage 1 (when a spike width is set)
//   spikeRule, noSpikes              "Limit spikes" on the finished land: no needle, lone blade or tower
//   jointAxis(u, rnd)                the straight joints the cap rock is cut along: the block and part a place is in
//   fillAndDrain(h, n, o)            the hollows filled to their spill level (a priority flood), and the water that
//                                    runs across that filled surface added up downstream (drainage area, m²), with the
//                                    sediment each cell sends on; what the rivers stage starts each size from, and
//                                    what the lakes are
export const LUT_N = 4096;

// (mulberry32: small and repeatable)
export function rng(seed) {
  let a = (seed >>> 0) || 1;
  return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const hexRGB = (hex) => { const v = parseInt(hex.slice(1), 16); return [(v >> 16) & 255, (v >> 8) & 255, v & 255].map((c) => c / 255); };
const mix = (a, b, t) => a + (b - a) * t;

// THE ROCK LAYERS: from the bottom of the table up, bands of random thickness (about `band` metres), each hard or soft
// (`contrast` how far apart: 0 every band alike), each a colour: hard bands the pale "hard" colour, soft ones between
// the "soft" and "stripe" colours; above `capZ` (metres) one hard cap rock (`capHard`) the cap colour. A band's edges
// are sharp (a fraction of a metre), so a hard band stands as a step. `trueBands`: see the note in the loop.
//   returns { zLo, zHi, hard: Float32Array(LUT_N), colour: Uint8Array(LUT_N * 4) }
export function rockBands({ seed = 1, zLo = -200, zHi = 1200, band = 20, contrast = 0.7, hardShare = 0.45, capZ = 500, capHard = 5, capOn = true,
  hardColour = '#e6d2b5', softColour = '#b4553a', stripeColour = '#d89a8a', capColour = '#d8c8a8', layersOn = true, trueBands = false } = {}) {
  const R = rng(seed * 7919 + 13), hard = new Float32Array(LUT_N), colour = new Uint8Array(LUT_N * 4);
  const cH = hexRGB(hardColour), cS = hexRGB(softColour), cT = hexRGB(stripeColour), cC = hexRGB(capColour);
  const bands = [];
  let z = zLo;
  while (z < zHi) {
    const t = band * (0.25 + 2.1 * R() * R());   // (uneven: many thin units and a few thick ones)
    const isHard = R() < hardShare, k = R(), lit = 0.9 + 0.2 * R();
    const hd = isHard ? 1 + contrast * (2.5 + 2.5 * k) : 1 / (1 + contrast * (1 + k));
    // (as first written each of red, green and blue took its own random share of the stripe colour, so a band could come out
    // a hue that is neither colour picked: olive, lilac. TRUE BAND COLOURS: one share for all three, so every band lies
    // between the two colours picked. The same randoms are drawn either way, so the bands themselves do not move.)
    const share = [R(), R(), R()], one = trueBands ? [share[0], share[0], share[0]] : share;
    const col = isHard ? cH.map((c, i) => mix(c, cT[i], 0.15 * one[i]) * lit) : cS.map((c, i) => mix(c, cT[i], Math.pow(one[i], 1.5)) * lit);
    bands.push({ z0: z, z1: z + t, hd, col });
    z += t;
  }
  let b = 0;
  for (let i = 0; i < LUT_N; i++) {
    const zz = zLo + (i + 0.5) / LUT_N * (zHi - zLo);
    while (b < bands.length - 1 && bands[b].z1 <= zz) b++;
    let hd = layersOn ? bands[b].hd : 1, col = layersOn ? bands[b].col : cS.map((c, j) => mix(c, cH[j], 0.35));
    if (capOn && zz >= capZ) { hd = layersOn ? capHard : 1; col = cC; }
    hard[i] = hd;
    for (let c = 0; c < 3; c++) colour[i * 4 + c] = Math.max(0, Math.min(255, Math.round(col[c] * 255)));
    colour[i * 4 + 3] = 255;
  }
  return { zLo, zHi, hard, colour, bands };
}

// FORMS NO TALLER THAN THEY CAN STAND (the scattered forms of stage 1, "Forms by width"): a form may stand `formTall`
// times its own width, and no higher than the forms' full height (from the floor between them to the top of the land).
//   formTallShare(S)          the share of the full height a form one metre wide may stand (what the graphics card is given)
//   formStands(width, S)      how tall a form `width` metres wide stands, in metres
export function formTallShare(S) {
  const full = Math.max(1, (1 - (S.shapes.formFloor ?? 0.08)) * S.height);
  return Math.max(0, S.shapes.formTall ?? 4) / full;
}
export function formStands(width, S) {
  const full = Math.max(1, (1 - (S.shapes.formFloor ?? 0.08)) * S.height);
  return full * Math.min(1, width * formTallShare(S));
}

// THE TALLEST SPIKE (stage 1, "Tallest spike"): nothing narrower than a width may stand more than a limit above the
// ground round it. The ground round a point is the land with everything narrower than the width taken off (an
// "opening": the lowest ground within reach, then the highest of that within the same reach; done with a square and
// with a square turned 45°, the higher of the two kept, so a thin ridge counts the same whichever way it runs). What
// stands above that ground is the spike: left alone up to half the limit, then eased off so it never passes the limit.
// Wide ground (a mesa, a broad hill, a slope) is its own "ground round it" and is not touched; nothing is ever raised.
//   spikeReach(S, n)                 the reach in cells at a size n (what the graphics card is given): { r, d }
//   softSpike(t, limit)              how much of a spike t metres tall is left
//   limitSpikes(h, n, { limit, r, d })   the same passes as the graphics card's, on the processor (the tests, and the
//                                    rig's check that the card agrees)
export function spikeReach(S, n) {
  const cells = (S.shapes.spikeWidth ?? 100) / 2 / (S.world / n), r = Math.max(1, Math.round(cells));
  return { r, d: Math.max(1, Math.round(r / Math.SQRT2)) };
}
export function softSpike(t, limit) {
  const half = Math.max(1e-6, limit / 2);
  return t <= half ? Math.max(0, t) : half + half * (1 - Math.exp(-(t - half) / half));
}
// (the lowest, or highest, within k steps each way along a direction; a cell off the land counts for nothing)
function reachLine(a, n, dx, dy, k, lo) {
  const o = new Float32Array(n * n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    let v = a[y * n + x];
    for (let i = -k; i <= k; i++) { const xx = x + dx * i, yy = y + dy * i; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = a[yy * n + xx]; v = lo ? Math.min(v, q) : Math.max(v, q); }
    o[y * n + x] = v;
  }
  return o;
}
// (the land with everything narrower than the reach taken off: with a square, and with a square turned 45 degrees)
const openSquare = (h, n, r) => reachLine(reachLine(reachLine(reachLine(h, n, 1, 0, r, true), n, 0, 1, r, true), n, 1, 0, r, false), n, 0, 1, r, false);
const openDiamond = (h, n, d) => reachLine(reachLine(reachLine(reachLine(reachLine(reachLine(h, n, 1, 0, 1, true), n, 1, 1, d, true), n, 1, -1, d, true), n, 1, 0, 1, false), n, 1, 1, d, false), n, 1, -1, d, false);
export function limitSpikes(h, n, { limit = 60, r = 4, d = 3 } = {}) {
  const sq = openSquare(h, n, r), di = openDiamond(h, n, d), out = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { const g = Math.min(h[i], Math.max(sq[i], di[i])); out[i] = g + softSpike(h[i] - g, limit); }
  return out;
}

// NO SPIKES ON THE FINISHED LAND ("Limit spikes", on for every land unless switched off): nothing thin stands tall and
// alone. Three steps, each a few passes:
//   1 the gaps narrower than a reach R are filled (the highest within R, then the lowest of that): rocks standing in a
//     crowd become one mass, a groove in a wall is the wall. A thing standing alone is left as it is.
//   2 from that filled land, everything narrower than the spike width is taken off (as limitSpikes does).
//   3 what stood above step 2 is the spike. Up to the limit it is not a needle and is left exactly as it is; from the
//     limit to twice the limit it is cut more and more; beyond, it is left half the limit tall: a low stub (spikeLeft).
//     The land is lowered to that where it stands higher; it is never raised.
// So a needle, a lone thin blade or a tower shot to the sky comes down to a low stub, while a stout rock however
// pointed (its tip is only a little above the wide rock under it), a pinnacle among others, a rib on a cliff, a mesa
// and a slope are not touched at all. By default the width is three cells (a needle is a thing of one or two cells
// across) and the limit twice that width; "Spike width" and "Tallest spike" set them in metres instead.
//   spikeRule(S, n)                  { r, d, R, limit, wide }: the reaches in cells and the limit in metres, at a size n
//   spikeLeft(t, limit)              how much of a thin thing t metres tall is left
//   noSpikes(h, n, rule)             the rule on the processor (the tests, and the rig's check that the card agrees)
export function spikeRule(S, n) {
  const cell = S.world / n, wide = (S.shapes.spikeWidth || 0) > 0;
  const r = wide ? Math.max(1, Math.round(S.shapes.spikeWidth / 2 / cell)) : 1, d = Math.max(1, Math.round(r / Math.SQRT2));
  return { r, d, R: 3 * r + 3, limit: (S.shapes.spike || 0) > 0 ? S.shapes.spike : 2 * (2 * r + 1) * cell, wide };
}
export function spikeLeft(t, limit) {
  if (t <= limit) return Math.max(0, t);
  const u = Math.min(1, (t - limit) / limit);
  return limit - 0.5 * limit * u * u * (3 - 2 * u);
}
export function noSpikes(h, n, { r = 1, d = 1, R = 6, limit = 12 } = {}) {
  const filled = reachLine(reachLine(reachLine(reachLine(h, n, 1, 0, R, false), n, 0, 1, R, false), n, 1, 0, R, true), n, 0, 1, R, true);
  const sq = openSquare(filled, n, r), di = openDiamond(filled, n, d), out = new Float32Array(n * n);
  for (let i = 0; i < n * n; i++) { const g = Math.min(filled[i], Math.max(sq[i], di[i])); out[i] = Math.min(h[i], g + spikeLeft(filled[i] - g, limit)); }
  return out;
}

// THE JOINTS ALONG ONE DIRECTION ("Cliffs break along joints"; the rule the CUT pass runs on the graphics card, written
// here for the tests). In units of the block width: line i lies at i + 0.2 to i + 0.8 (its own random place), so the
// blocks between the lines are 0.4 to 1.6 wide; a block under 0.75 wide is one part, under 1.25 two, wider three, each
// split a little off the even place. `rnd(i, q)` is a random number 0..1 for a line (q 0) or a split (q 1, 2).
//   jointAxis(u, rnd) -> { block: [lo, hi], part: [lo, hi], i, k }   the block and the part of it a place u lies in
export function jointAxis(u, rnd) {
  const line = (i) => i + 0.2 + 0.6 * rnd(i, 0);
  let i = Math.floor(u - 0.5); if (u < line(i)) i--; else if (u >= line(i + 1)) i++;
  const lo = line(i), hi = line(i + 1), wd = hi - lo, ns = wd < 0.75 ? 1 : wd < 1.25 ? 2 : 3; let a = lo, b = hi, k = 0;
  for (let q = 1; q < ns; q++) { const at = lo + wd * (q + 0.3 * (rnd(i, q) - 0.5)) / ns; if (u >= at) { a = at; k = q; } else { b = at; break; } }
  return { block: [lo, hi], part: [a, b], i, k };
}

// A small binary heap of cell indices by level (typed arrays, written out by hand: it is the slow part)
function makeHeap(cap) {
  const key = new Float64Array(cap), val = new Int32Array(cap);
  let n = 0;
  return {
    get size() { return n; },
    push(k, v) {
      let i = n++;
      while (i > 0) { const p = (i - 1) >> 1; if (key[p] <= k) break; key[i] = key[p]; val[i] = val[p]; i = p; }
      key[i] = k; val[i] = v;
    },
    pop() {
      const v = val[0]; n--;
      if (n > 0) {
        const k = key[n], x = val[n]; let i = 0;
        for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && key[c + 1] < key[c]) c++; if (key[c] >= k) break; key[i] = key[c]; val[i] = val[c]; i = c; }
        key[i] = k; val[i] = x;
      }
      return v;
    },
  };
}
const DX = [1, -1, 0, 0, 1, -1, 1, -1], DY = [0, 0, 1, -1, 1, 1, -1, -1], DD = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2];

// THE HOLLOWS FILLED, AND THE WATER COUNTED. h: heights (n x n, row by row), the map's edge (and, for an island, the
// sea: every cell below `sea` reached from the edge) where water leaves. Returns
//   W      the filled surface: each hollow filled to the level it spills at, rising `eps` metres a cell across the
//          filled part so water on it still runs one way (the lakes are W - h where that is deeper than a little)
//   A      drainage area (m²): the rain on each cell (cellArea) added up downstream across W, shared between the lower
//          neighbours by slope to the power `p` (high p: each cell sends all its water to its steepest neighbour)
//   sumW, smax   each cell's own sharing (as the graphics card's flow pass works it out, so its first pass agrees)
//   Qs     the sediment each cell carries down (when `rate`, the net amount each cell sends on, is given)
//   order  the cells from the outlets up
export function fillAndDrain(h, n, { eps = 1e-4, p = 4, cellArea = 1, rate = null, sea = null } = {}) {
  const N = n * n, W = new Float32Array(N), done = new Uint8Array(N), order = new Int32Array(N), heap = makeHeap(N + 8);
  let k = 0;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (i && j && i < n - 1 && j < n - 1) continue;
    const c = j * n + i; W[c] = sea != null ? Math.max(h[c], sea) : h[c]; done[c] = 1; heap.push(W[c], c);
  }
  while (heap.size) {
    const c = heap.pop(); order[k++] = c;
    const x = c % n, y = (c / n) | 0;
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d], yy = y + DY[d]; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
      const q = yy * n + xx; if (done[q]) continue;
      done[q] = 1;
      // (the rise across a filled part at least a step of a 32-bit float at this height, so no two cells tie)
      const lvl = sea != null && h[q] < sea && W[c] <= sea ? sea : W[c] + Math.max(eps * DD[d], Math.abs(W[c]) * 3e-7);
      W[q] = Math.max(h[q], lvl);
      heap.push(W[q], q);
    }
  }
  // drainage: from the highest cell down, each cell's water shared among its lower neighbours on W
  const A = new Float32Array(N).fill(cellArea), Qs = new Float32Array(N), sumW = new Float32Array(N), smax = new Float32Array(N);
  const s = new Float64Array(8);
  for (let t = N - 1; t >= 0; t--) {
    const c = order[t], x = c % n, y = (c / n) | 0, w = W[c];
    let mx = 0;
    for (let d = 0; d < 8; d++) {
      const xx = x + DX[d], yy = y + DY[d]; s[d] = 0;
      if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
      const dz = w - W[yy * n + xx]; if (dz > 0) { s[d] = dz / DD[d]; if (s[d] > mx) mx = s[d]; }
    }
    smax[c] = mx;
    if (mx <= 0) continue;
    let sw = 0;
    for (let d = 0; d < 8; d++) if (s[d] > 0) { const r = s[d] / mx; s[d] = p === 4 ? r * r * r * r : p === 2 ? r * r : p === 1 ? r : Math.pow(r, p); sw += s[d]; }
    sumW[c] = sw;
    const out = A[c], sOut = rate ? Math.max(0, Qs[c] + rate[c]) : 0;
    for (let d = 0; d < 8; d++) if (s[d] > 0) { const q = (y + DY[d]) * n + x + DX[d], f = s[d] / sw; A[q] += out * f; if (rate) Qs[q] += sOut * f; }
  }
  return { W, A, Qs, sumW, smax, order };
}
