// THE GROUND'S TILES AS DETAIL (DINO GROUND 1). Plain JavaScript, no three.js (tested headless): pixel arrays in, pixel
// arrays out. Every tile is kept as how much each spot is lighter or darker, redder or greener, than the tile's own average
// (its "ratio", stored as a third of the ratio, RATIO, so 1/3 is the average and a spot up to three times as bright still fits), with a height in the fourth channel (0 low .. 1 high,
// spread evenly so its average is 0.5). The ground's shader multiplies land.js's colours by the ratio, so up close the
// ground has the tile's grain and far off, where the tile is seen averaged, it is exactly the colour it was before.
//   ratioTile(rgba, w, h) -> Uint8Array rgba (rgb = ratio / RATIO, a = height) from a photo tile (sRGB bytes)
//   meadowTile(med, dry, w, seed) -> rgba bytes of a mix of green and dry grass (the three tufts' colours), then ratioTile it
//   paintSand(size, seed), paintStrata(size, seed), paintNoise(size, seed) -> ratio tiles painted in code (they repeat
//   seamlessly: every noise is on a lattice that wraps at the tile's edge)
//   packTiles(a, b, c, d) -> one tile with each tile's brightness in one channel (Potato: one look-up for every kind)
//   tileMean(rgba) -> the tile's average [r, g, b] in 0..1 (a ratio tile's is 1 / RATIO in each)
export const RATIO = 3, MID = 255 / RATIO;

const toLin = new Float32Array(256);
for (let i = 0; i < 256; i++) { const c = i / 255; toLin[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); }
const toSrgb = (v) => { v = Math.max(0, Math.min(1, v)); return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055)); };

// a steady hash of whole numbers to 0..1
export function hash(i, j, s = 0) { let h = (i * 374761393 + j * 668265263 + s * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; }
// smooth value noise on a lattice of `per` cells that wraps (x, y in lattice cells), 0..1
export function wrapNoise(x, y, per, s = 0) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (t) => t * t * (3 - 2 * t), m = (a) => ((a % per) + per) % per;
  const a = hash(m(i), m(j), s), b = hash(m(i + 1), m(j), s), c = hash(m(i), m(j + 1), s), d = hash(m(i + 1), m(j + 1), s);
  return (a * (1 - f(u)) + b * f(u)) * (1 - f(v)) + (c * (1 - f(u)) + d * f(u)) * f(v);
}
// a few octaves of it (tx, ty 0..1 across the tile; `per` lattice cells across the tile for the broadest), 0..1
export function wrapFbm(tx, ty, per, oct = 4, s = 0) {
  let t = 0, w = 0, a = 1;
  for (let o = 0; o < oct; o++) { const p = per << o; t += a * wrapNoise(tx * p, ty * p, p, s + o * 17); w += a; a *= 0.5; }
  return t / w;
}

// the same with its own lattice counts across and down (px, py): noise stretched one way, still wrapping
export function wrapFbm2(tx, ty, px, py, oct = 4, s = 0) {
  let t = 0, w = 0, a = 1;
  for (let o = 0; o < oct; o++) { const p = px << o, q = py << o; t += a * wrapNoise2(tx * p, ty * q, p, q, s + o * 17); w += a; a *= 0.5; }
  return t / w;
}
function wrapNoise2(x, y, pi, pj, s) {
  const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, f = (t) => t * t * (3 - 2 * t), mi = (a) => ((a % pi) + pi) % pi, mj = (a) => ((a % pj) + pj) % pj;
  const a = hash(mi(i), mj(j), s), b = hash(mi(i + 1), mj(j), s), c = hash(mi(i), mj(j + 1), s), d = hash(mi(i + 1), mj(j + 1), s);
  return (a * (1 - f(u)) + b * f(u)) * (1 - f(v)) + (c * (1 - f(u)) + d * f(u)) * f(v);
}
// a tile's heights spread evenly 0..1 by rank (so the average height is 0.5 and a cavity shading keeps the average colour)
function evenHeights(val, out) {
  const n = val.length, hist = new Uint32Array(1024);
  let lo = Infinity, hi = -Infinity; for (let i = 0; i < n; i++) { if (val[i] < lo) lo = val[i]; if (val[i] > hi) hi = val[i]; }
  const sc = 1023 / Math.max(1e-6, hi - lo); for (let i = 0; i < n; i++) hist[Math.round((val[i] - lo) * sc)]++;
  const cdf = new Float32Array(1024); let run = 0; for (let b = 0; b < 1024; b++) { cdf[b] = (run + hist[b] / 2) / n; run += hist[b]; }
  for (let i = 0; i < n; i++) out[i * 4 + 3] = Math.round(255 * cdf[Math.round((val[i] - lo) * sc)]);
}
// ratio tile from linear colours (Float32 rgb per pixel) and heights (Float32 per pixel)
function fromLinear(lin, hgt, n) {
  const m = [0, 0, 0]; for (let i = 0; i < n; i++) { m[0] += lin[i * 3]; m[1] += lin[i * 3 + 1]; m[2] += lin[i * 3 + 2]; }
  for (let c = 0; c < 3; c++) m[c] = Math.max(1e-6, m[c] / n);
  const out = new Uint8Array(n * 4);
  // (a spot more than twice the average is clipped, which would pull the average down: the scale is set again a few times
  // until the stored average is a half once more)
  for (let c = 0; c < 3; c++) {
    let k = MID / m[c];
    for (let pass = 0; pass < 6; pass++) {
      let t = 0; for (let i = 0; i < n; i++) { const v = Math.max(0, Math.min(255, Math.round(k * lin[i * 3 + c]))); out[i * 4 + c] = v; t += v; }
      const got = t / n; if (Math.abs(got - MID) < 0.3) break; k *= MID / got;
    }
  }
  evenHeights(hgt, out);
  return out;
}
// a wrapping box blur of one channel (radius r pixels), by a summed table
function boxWrap(v, w, h, r) {
  const t = new Float32Array(v.length), o = new Float32Array(v.length);
  for (let y = 0; y < h; y++) { let s = 0; for (let a = -r; a <= r; a++) s += v[y * w + ((a % w) + w) % w]; for (let x = 0; x < w; x++) { t[y * w + x] = s; s += v[y * w + (x + r + 1) % w] - v[y * w + ((x - r) % w + w) % w]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let a = -r; a <= r; a++) s += t[(((a % h) + h) % h) * w + x]; for (let y = 0; y < h; y++) { o[y * w + x] = s / ((2 * r + 1) * (2 * r + 1)); s += t[((y + r + 1) % h) * w + x] - t[(((y - r) % h) + h) % h * w + x]; } }
  return o;
}
// a photo tile (sRGB bytes, rgba) as a ratio tile; its height is its brightness, a little smoothed (light tops, dark gaps).
// `flat`: how much of the tile's own broad light and dark (blotches wider than an eighth of it) is taken out, so that seen
// from high up, where only those show, the tile does not show as a grid of repeats (the broad patches come from the
// shader's noise over the land instead, which never repeats)
export function ratioTile(rgba, w, h, flat = 0.8) {
  const n = w * h, lin = new Float32Array(n * 3), lum = new Float32Array(n), hg = new Float32Array(n);
  for (let i = 0; i < n; i++) { const r = toLin[rgba[i * 4]], g = toLin[rgba[i * 4 + 1]], b = toLin[rgba[i * 4 + 2]]; lin[i * 3] = r; lin[i * 3 + 1] = g; lin[i * 3 + 2] = b; lum[i] = 0.2126 * r + 0.7152 * g + 0.0722 * b; }
  if (flat > 0) {
    const r = Math.max(2, Math.round(w / 16)), ch = new Float32Array(n);
    for (let c = 0; c < 3; c++) {
      let m = 0; for (let i = 0; i < n; i++) { ch[i] = lin[i * 3 + c]; m += ch[i]; } m /= n;
      const bl = boxWrap(boxWrap(ch, w, h, r), w, h, r);    // (twice: a soft blur)
      for (let i = 0; i < n; i++) lin[i * 3 + c] = ch[i] * Math.pow(m / Math.max(1e-5, bl[i]), flat);
    }
  }
  // (a 3x3 blur, wrapping, so the height is the shape of a stone or a clump and not every grain)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) s += lum[((y + b + h) % h) * w + (x + a + w) % w]; hg[y * w + x] = s; }
  return fromLinear(lin, hg, n);
}
// the tile's average colour (0..1 bytes scaled)
export function tileMean(rgba) { const m = [0, 0, 0], n = rgba.length / 4; for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) m[c] += rgba[i * 4 + c]; return m.map((v) => v / n / 255); }

// the meadow: the green grass tile with the dry grass tile through it in small drifts (about a third), as the island's three
// tufts are two green and one dry; sRGB bytes in, sRGB bytes out (same size, both tiles seamless so the mix is too)
export function meadowTile(med, dry, w, seed = 5, share = 0.4) {
  const out = new Uint8Array(w * w * 4);
  // (the green tile is far brighter and more yellow-green than the island's grass: it is toned to the tufts' greens first;
  // only its pattern matters, the ratio takes the colour back to land.js's own)
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, tx = x / w, ty = y / w;
    const d = wrapFbm(tx, ty, 5, 2, seed) * 0.35 + wrapFbm(tx, ty, 18, 2, seed + 3) * 0.4 + wrapFbm(tx, ty, 64, 1, seed + 4) * 0.25, t = Math.max(0, Math.min(1, (d - (0.62 - share * 0.45)) / 0.14));
    for (let c = 0; c < 3; c++) {
      const g = toLin[med[i + c]] * [0.55, 0.42, 0.42][c], q = toLin[dry[i + c]] * [0.72, 0.66, 0.5][c];
      out[i + c] = toSrgb(g + (q - g) * t);
    }
    out[i + 3] = 255;
  }
  return out;
}

// sand painted in code: fine grains, a few dark ones, low ripples across the beach, all within a few per cent of its colour
export function paintSand(size = 256, seed = 11) {
  const n = size * size, lin = new Float32Array(n * 3), hg = new Float32Array(n);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, tx = x / size, ty = y / size;
    const warp = wrapFbm(tx, ty, 3, 3, seed) - 0.5, warp2 = wrapFbm(tx, ty, 5, 2, seed + 2) - 0.5;
    // (two sets of ripples at an angle, each coming and going in patches, their crests bent: whole waves across the tile, seamless)
    const amp = wrapFbm(tx, ty, 2, 2, seed + 3), r1 = Math.sin(2 * Math.PI * (6 * tx + 2 * ty) + warp * 9), r2 = Math.sin(2 * Math.PI * (-3 * tx + 7 * ty) + warp2 * 9);
    const rip = 0.5 + 0.5 * (r1 * amp + r2 * (1 - amp)) * (0.4 + 0.8 * wrapFbm(tx, ty, 4, 2, seed + 4));
    const g1 = hash(x, y, seed), g2 = hash(x >> 1, y >> 1, seed + 1), blot = wrapFbm(tx, ty, 10, 3, seed + 5);
    let v = 1 + (g1 - 0.5) * 0.10 + (g2 - 0.5) * 0.08 + (rip - 0.5) * 0.08 + (blot - 0.5) * 0.12;
    let tint = [1, 1, 1];
    if (g1 > 0.985) { v *= 0.55; tint = [0.9, 0.95, 1.05]; }          // (a dark grain)
    else if (g1 < 0.012) { v *= 1.12; tint = [1.04, 1.0, 0.94]; }     // (a pale shell bit)
    for (let c = 0; c < 3; c++) lin[i * 3 + c] = v * tint[c];
    hg[i] = rip * 0.7 + blot * 0.3 + (g1 - 0.5) * 0.08;
  }
  return fromLinear(lin, hg, n);
}

// rock in level beds painted in code (the cliffs, seen from the side): beds of uneven thickness, each its own shade, a dark
// parting under each, upright joints at uneven spacing that break each bed into blocks, the block tops a little lighter
// (ledges), grain and faint rain streaks. The tile wraps both ways. Its height: the blocks stand out, the partings and
// joints are deep.
export function paintStrata(size = 256, seed = 23) {
  const n = size * size, lin = new Float32Array(n * 3), hg = new Float32Array(n);
  // (the beds: thicknesses that add up to the tile's height)
  const beds = []; let y0 = 0;
  while (y0 < 1 - 1e-6) { let t = 0.05 + Math.pow(hash(beds.length, 1, seed), 1.6) * 0.3; if (1 - y0 - t < 0.05) t = 1 - y0; beds.push([y0, Math.min(1, y0 + t), 0.8 + hash(beds.length, 2, seed) * 0.4, hash(beds.length, 3, seed)]); y0 += t; }
  // (each bed's joints: a few upright cracks at uneven spacing; the blocks between them each a shade of their own)
  const joints = beds.map((b, k) => { const m = 1 + Math.floor(hash(k, 4, seed) * 3), j = []; for (let q = 0; q < m; q++) j.push(hash(k, 10 + q, seed)); return j.sort((a, c) => a - c); });
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const i = y * size + x, tx = x / size, ty = y / size;
    // (the beds swell and pinch along the face: each boundary wanders by its own noise)
    const wob = (wrapFbm(tx, ty * 0.25, 3, 3, seed + 7) - 0.5) * 0.05, yy = ((ty + wob) % 1 + 1) % 1;
    let k = 0; while (k < beds.length - 1 && yy >= beds[k][1]) k++;
    const [b0, b1, shade, tone] = beds[k], f = (yy - b0) / (b1 - b0), th = (b1 - b0);
    // (the parting under the bed, deep in places and closed in others, and the bed's weathered-back top)
    const open = Math.max(0, wrapFbm(tx, k / beds.length, 5, 2, seed + 3) * 1.6 - 0.45);
    const part = Math.max(0, 1 - f * th / (0.004 + 0.014 * open)) * Math.min(1, open * 2), lip = Math.max(0, 1 - (1 - f) * th / 0.03);
    // (joints: the nearest, wrapping; some run only part way down the bed, each its own depth; which block this is)
    const xw = tx + (wrapFbm(tx, ty, 8, 2, seed + k) - 0.5) * 0.03, J = joints[k];
    let jd = 1, jk = 0, blk = 0;
    for (let q = 0; q < J.length; q++) { if (((xw % 1) + 1) % 1 > J[q]) blk = q + 1; let d = Math.abs(xw - J[q]); d = Math.min(d % 1, 1 - d % 1); const reach = hash(k, 30 + q, seed); if (1 - f > reach + 0.25) continue; if (d < jd) { jd = d; jk = 0.25 + 0.35 * hash(k, 40 + q, seed); } }
    if (blk === J.length) blk = 0;                                    // (the block across the tile's edge is one block)
    const joint = Math.max(0, 1 - jd / 0.005) * jk;
    // (the face: rough, the roughness drawn out along the beds as weathering leaves it; each block only a little its own
    // shade; fine laminae, grain and long upright rain streaks)
    const own = (hash(k, 60 + blk, seed) - 0.5) * 0.08;
    const lump = (wrapFbm2(tx, ty, 3, 12, 4, seed + 17) - 0.5) * 0.45 + (wrapFbm(tx, ty, 10, 3, seed + 19) - 0.5) * 0.2;
    const lam = Math.sin((yy * 23 + wrapFbm(tx, ty, 6, 2, seed + 5) * 3) * 2 * Math.PI) * 0.03;
    const grain = (hash(x, y, seed + 9) - 0.5) * 0.10 + (wrapFbm(tx, ty, 32, 2, seed + 11) - 0.5) * 0.18;
    const streak = (wrapFbm2(tx, ty, 14, 1, 3, seed + 13) - 0.5) * 0.3;
    // (under each bed's lip a band of shade where the softer bed below has weathered back)
    const under = Math.max(0, 1 - f * th / 0.035) * (0.3 + 0.7 * open);
    let v = shade * (1 + own + lump + grain + streak + lam) * (1 - 0.45 * part) * (1 - 0.5 * joint) * (1 + 0.08 * lip) * (1 - 0.25 * under);
    const warm = (tone - 0.5) * 0.10 + streak * 0.15 + own * 0.2;
    lin[i * 3] = v * (1 + warm); lin[i * 3 + 1] = v; lin[i * 3 + 2] = v * (1 - warm);
    hg[i] = 0.5 + lump * 1.2 + grain * 0.6 + lam - 0.6 * part - 0.4 * joint + 0.1 * lip - 0.3 * under;
  }
  return fromLinear(lin, hg, n);
}

// broad, middle and fine wrapping noise in r, g, b (a: another broad one), each spread evenly 0..255; the shader reads it at
// a few hundred metres a tile for patches (bare dirt, where two copies of a tile take turns, the edges between kinds)
export function paintNoise(size = 256, seed = 31) {
  const n = size * size, out = new Uint8Array(n * 4), ch = [[3, 5], [12, 4], [40, 3], [5, 5]];
  for (let c = 0; c < 4; c++) {
    const v = new Float32Array(n);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) v[y * size + x] = wrapFbm(x / size, y / size, ch[c][0], ch[c][1], seed + c * 101);
    const tmp = new Uint8Array(n * 4); evenHeights(v, tmp); for (let i = 0; i < n; i++) out[i * 4 + c] = tmp[i * 4 + 3];
  }
  return out;
}

// Potato: four ratio tiles' brightness in one tile's four channels (each its own average at 0.5), so one look-up gives
// the grain of every kind; tiles of one size
export function packTiles(...tiles) {
  const n = tiles[0].length / 4, out = new Uint8Array(n * 4).fill(Math.round(MID));
  tiles.forEach((t, c) => { if (!t) return; for (let i = 0; i < n; i++) out[i * 4 + c] = Math.min(255, Math.round(0.2126 * t[i * 4] + 0.7152 * t[i * 4 + 1] + 0.0722 * t[i * 4 + 2])); });
  return out;
}

// EVERY TILE THE GROUND WEARS, one after another (a step each: steps.js): from the five photo tiles' pixels, PHOTOS in their order, [{ data, w }] ->
// { tMeadow, tDirt, tLitter, tStone, tSand, tStrata, tNoise, tPack }, by the names the ground's shader knows them by (groundTex.js)
export const PHOTOS = ['grassMed', 'grassDry', 'dirt', 'forest', 'rocks'];
export function* tileSteps([med, dry, dirt, litter, stone]) {
  const w = med.w, mix = meadowTile(med.data, dry.data, w); yield;
  const tMeadow = ratioTile(mix, w, w); yield; const tDirt = ratioTile(dirt.data, w, w); yield; const tLitter = ratioTile(litter.data, w, w); yield; const tStone = ratioTile(stone.data, w, w); yield;
  const tSand = paintSand(256); yield; const tStrata = paintStrata(512); yield; const tNoise = paintNoise(256); yield;
  // (Potato's packed tile: meadow, stones, sand, and the rock's beds, each brightness in its own channel, at the meadow's size)
  const up = (src, from, to) => { const o = new Uint8Array(to * to * 4); for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) { const s = ((y * from / to | 0) * from + (x * from / to | 0)) * 4; o.set(src.subarray(s, s + 4), (y * to + x) * 4); } return o; };
  return { tMeadow, tDirt, tLitter, tStone, tSand, tStrata, tNoise, tPack: packTiles(tMeadow, tStone, up(tSand, 256, w), up(tStrata, 512, w)) };
}
