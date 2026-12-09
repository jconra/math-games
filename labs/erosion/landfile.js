// THE LAND FILE: one island (or any land) of the Erosion Lab baked into a single file that a page without WebGL2 can
// read (the Real-time Ecosystem Lab draws it on a 2D canvas). Plain JavaScript, no graphics card: the lab's bake button
// and the headless bake script fill it from a finished run; the reader below is all another page needs.
// The format, in words, is in ~/pw/space-math/ISLAND_BAKE.md (and summed up here):
//   "LAND" (4 bytes), the header's length in bytes (uint32, little-endian), the header (JSON, UTF-8, padded with spaces
//   to a multiple of 4), then the blocks, each at the byte offset the header gives (from the file's start).
//   Cells: n x n, row by row; cell (i, j) is index j * n + i, its middle at x = (i + 0.5) * cell - world / 2,
//   z = (j + 0.5) * cell - world / 2 (metres from the land's middle; the same x and z as the trees and boulders).
//   height  uint16 a cell   metres = hMin + v * hStep
//   kind    uint8 a cell    KINDS[v]: 0 sea, 1 sand, 2 soil, 3 rock, 4 cliff, 5 river, 6 lake (pond or lake)
//   slope   uint8 a cell    the ground's slope in whole degrees (0 to 90)
//   walk    uint8 a cell    1: a big body can walk here (not sea or lake, slope at most walkDeg); 0: it cannot
//   water   uint16 a cell   fresh water's surface (same as height: hMin + v * hStep) on river and lake cells, 0 elsewhere
//   drink   uint16 a cell   metres to walk to fresh water (rivers, ponds, lakes; not the sea), on walkable ground;
//                           65535: a cell that is not walkable, or from which no water can be reached on foot
//   trees   float32 x 6     x, z, ground height, height m, trunk radius m, kind (index into header.treeKinds)
//   boulders float32 x 5    x, z, ground height, size m (across), a random number 0..1 (its shape)
// The same file may be gzipped (`.land.gz`); readLand reads both (PACKED, below).
export const MAGIC = 'LAND';
export const FORMAT = 1;
export const KINDS = ['sea', 'sand', 'soil', 'rock', 'cliff', 'river', 'lake'];
export const K_SEA = 0, K_SAND = 1, K_SOIL = 2, K_ROCK = 3, K_CLIFF = 4, K_RIVER = 5, K_LAKE = 6;
export const NO_DRINK = 65535;

// THE RULES that sort the cells (kept in the header as used, so a bake says how it was sorted)
export const RULES = {
  walkDeg: 30,        // a big body (a tyrant, a three-horn) walks ground up to this steep
  cliffDeg: 50,       // steeper than this: cliff
  rockDeg: 35,        // steeper than this (or bare rock under a thin skin of loose ground): rock
  bareLoose: 0.25,    // m of loose ground under which a gentle place is bare rock ...
  bareGrow: 0.15,     // ... unless the lab's colour stage has things growing there at least this much (0..1)
  riverArea: 250000,  // m2 of land draining through a cell for it to be a river (0.25 km2)
  sandTop: 4,         // sand: no higher than this over the sea (m) ...
  sandDeg: 14,        // ... no steeper ...
  sandReach: 60,      // ... and within this far of the sea (m), along the shore
};

// a tree's trunk radius (m) from its kind and height: the share of its height a trunk is across at the foot, halved
// (an oak 20 m tall: 0.4 m; a palm 12 m: 0.17 m; ferns, bracken and tufts have none to bump into)
export const TRUNK = { oak: 0.02, beech: 0.018, poplar: 0.016, birch: 0.014, aspen: 0.014, hazel: 0.02, spruce: 0.017, scotsPine: 0.017, ponderosa: 0.02, juniper: 0.04,
  cycad: 0.1, groundFern: 0, bracken: 0, horsetail: 0.015, palm: 0.014, treeFern: 0.025, sagebrush: 0, tuftDry: 0, tuftShort: 0, tree: 0.018 };
export const trunkRadius = (kind, h) => (TRUNK[kind] ?? 0.018) * h;

// slope (degrees) of every cell from the heights (the same central steps the lab uses for its trees)
export function slopes(H, n, cell) {
  const out = new Float32Array(n * n);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const l = H[j * n + Math.max(0, i - 1)], r = H[j * n + Math.min(n - 1, i + 1)], u = H[Math.max(0, j - 1) * n + i], d = H[Math.min(n - 1, j + 1) * n + i];
    const gx = (r - l) / ((Math.min(n - 1, i + 1) - Math.max(0, i - 1)) * cell), gz = (d - u) / ((Math.min(n - 1, j + 1) - Math.max(0, j - 1)) * cell);
    out[j * n + i] = Math.atan(Math.hypot(gx, gz)) * 180 / Math.PI;
  }
  return out;
}

// SORTING THE CELLS. H heights (m), loose (m of loose ground, or null), lake (a water level, or under -1e5 for none),
// grow (where things grow, 0..1, the lab's colour stage; or null), area (m2 draining through; or river, the lab's own river
// cells, with riverLvl their water's level), sea (the sea's level, or null for a land with no sea), sand (an optional mask: 1 where the
// lab laid sand; without it the rule above). Returns { kind, slope (degrees), walk, water (level m or NaN) }.
export function classify({ H, loose = null, grow = null, lake = null, area = null, river = null, riverLvl = null, sand = null, n, cell, sea = null, rules = {} }) {
  const R = { ...RULES, ...rules }, N = n * n, kind = new Uint8Array(N), walk = new Uint8Array(N), water = new Float32Array(N).fill(NaN);
  const slope = slopes(H, n, cell);
  // the sea: below its level and joined to the map's edge (a hollow under sea level inland is a lake, if one at all)
  const isSea = new Uint8Array(N);
  if (sea != null) {
    const st = new Int32Array(N); let sp = 0;
    for (let i = 0; i < n; i++) for (const c of [i, (n - 1) * n + i, i * n, i * n + n - 1]) if (!isSea[c] && H[c] < sea) { isSea[c] = 1; st[sp++] = c; }
    while (sp) { const c = st[--sp], x = c % n, y = (c / n) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const xx = x + dx, yy = y + dy; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue; const q = yy * n + xx; if (!isSea[q] && H[q] < sea) { isSea[q] = 1; st[sp++] = q; } } }
  }
  // how far each land cell is from the sea along the ground (m, straight; for the sand rule)
  const seaDist = sea != null && !sand ? distanceTo(isSea, n, cell) : null;
  for (let c = 0; c < N; c++) {
    if (isSea[c]) { kind[c] = K_SEA; continue; }
    const s = slope[c], h = H[c];
    if (lake && lake[c] > -1e5 && lake[c] > h + 1e-3) { kind[c] = K_LAKE; water[c] = lake[c]; continue; }
    if (river ? river[c] : area && area[c] >= R.riverArea) { kind[c] = K_RIVER; water[c] = riverLvl && riverLvl[c] > h ? riverLvl[c] : h; walk[c] = 1; continue; }
    if (s > R.cliffDeg) kind[c] = K_CLIFF;
    else if (sand ? sand[c] > 0.5 : seaDist && h < sea + R.sandTop && s < R.sandDeg && seaDist[c] <= R.sandReach) kind[c] = K_SAND;
    else if (s > R.rockDeg || (loose && loose[c] < R.bareLoose && !(grow && grow[c] >= R.bareGrow))) kind[c] = K_ROCK;
    else kind[c] = K_SOIL;
    walk[c] = s <= R.walkDeg ? 1 : 0;
  }
  return { kind, slope, walk, water, rules: R };
}

// straight-line distance (m) from every cell to the nearest cell where `mask` is set (two passes of a chamfer: within a
// few per cent of the true distance; 1e9 when the mask is empty)
export function distanceTo(mask, n, cell) {
  const D = new Float32Array(n * n), a = cell, b = cell * Math.SQRT2;
  for (let c = 0; c < n * n; c++) D[c] = mask[c] ? 0 : 1e9;
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const c = j * n + i; let d = D[c];
    if (i > 0) d = Math.min(d, D[c - 1] + a); if (j > 0) { d = Math.min(d, D[c - n] + a); if (i > 0) d = Math.min(d, D[c - n - 1] + b); if (i < n - 1) d = Math.min(d, D[c - n + 1] + b); } D[c] = d; }
  for (let j = n - 1; j >= 0; j--) for (let i = n - 1; i >= 0; i--) { const c = j * n + i; let d = D[c];
    if (i < n - 1) d = Math.min(d, D[c + 1] + a); if (j < n - 1) { d = Math.min(d, D[c + n] + a); if (i < n - 1) d = Math.min(d, D[c + n + 1] + b); if (i > 0) d = Math.min(d, D[c + n - 1] + b); } D[c] = d; }
  return D;
}

// HOW FAR TO WALK TO A DRINK: from every walkable cell, the shortest walk (m, eight ways, over walkable cells only) to a
// river, pond or lake cell. Infinity where no water can be reached on foot, or the cell is not walkable.
export function drinkDistance(kind, walk, n, cell) {
  const N = n * n, D = new Float64Array(N).fill(Infinity), heap = new MinHeap(N);
  for (let c = 0; c < N; c++) if (kind[c] === K_RIVER || kind[c] === K_LAKE) { D[c] = 0; heap.push(0, c); }
  const DX = [1, -1, 0, 0, 1, 1, -1, -1], DY = [0, 0, 1, -1, 1, -1, 1, -1], DL = [1, 1, 1, 1, Math.SQRT2, Math.SQRT2, Math.SQRT2, Math.SQRT2].map((v) => v * cell);
  while (heap.size) {
    const [d, c] = heap.pop(); if (d > D[c]) continue;
    const x = c % n, y = (c / n) | 0;
    for (let k = 0; k < 8; k++) { const xx = x + DX[k], yy = y + DY[k]; if (xx < 0 || yy < 0 || xx >= n || yy >= n) continue;
      const q = yy * n + xx; if (!walk[q] || kind[q] === K_LAKE) continue;
      const nd = d + DL[k]; if (nd < D[q]) { D[q] = nd; heap.push(nd, q); } }
  }
  for (let c = 0; c < N; c++) if (!walk[c] && kind[c] !== K_RIVER && kind[c] !== K_LAKE) D[c] = Infinity;
  return D;
}
class MinHeap {
  constructor(cap) { this.k = new Float64Array(cap * 2 + 16); this.v = new Int32Array(cap * 2 + 16); this.size = 0; }
  push(key, val) { if (this.size >= this.k.length) { const k = new Float64Array(this.k.length * 2), v = new Int32Array(this.v.length * 2); k.set(this.k); v.set(this.v); this.k = k; this.v = v; }
    let i = this.size++; const K = this.k, V = this.v; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= key) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = key; V[i] = val; }
  pop() { const K = this.k, V = this.v, top = [K[0], V[0]], key = K[--this.size], val = V[this.size]; let i = 0;
    for (;;) { let l = 2 * i + 1; if (l >= this.size) break; if (l + 1 < this.size && K[l + 1] < K[l]) l++; if (K[l] >= key) break; K[i] = K[l]; V[i] = V[l]; i = l; }
    K[i] = key; V[i] = val; return top; }
}

// WRITING. land: { n, world, height (the lab's highest ground), sea, seed, start, H (Float32 heights), kind, slope, walk,
// water (levels or NaN), drink (m or Infinity), trees: [{x, z, h, kind (name)}...] or Float32 x,z,h,kindIndex with
// treeKinds, boulders: Float32 x, z, size, ..., rules, made (a note of what made it) }
export function writeLand(L) {
  const n = L.n, N = n * n, cell = L.world / n;
  let lo = Infinity, hi = -Infinity; for (let c = 0; c < N; c++) { lo = Math.min(lo, L.H[c]); hi = Math.max(hi, L.H[c]); }
  for (let c = 0; c < N; c++) if (L.water[c] === L.water[c]) hi = Math.max(hi, L.water[c]);
  lo = Math.floor(lo) - 1; hi = Math.ceil(hi) + 1;
  const step = (hi - lo) / 65535, enc = (h) => Math.max(0, Math.min(65535, Math.round((h - lo) / step)));
  const hgt = new Uint16Array(N), wat = new Uint16Array(N), drink = new Uint16Array(N), slope = new Uint8Array(N);
  for (let c = 0; c < N; c++) {
    hgt[c] = enc(L.H[c]); wat[c] = L.water[c] === L.water[c] ? Math.max(1, enc(L.water[c])) : 0;
    drink[c] = L.drink[c] === Infinity ? NO_DRINK : Math.min(NO_DRINK - 1, Math.round(L.drink[c]));
    slope[c] = Math.min(90, Math.round(L.slope[c]));
  }
  const at = (x, z) => { const i = Math.max(0, Math.min(n - 1, Math.floor((x + L.world / 2) / cell))), j = Math.max(0, Math.min(n - 1, Math.floor((z + L.world / 2) / cell))); return L.H[j * n + i]; };
  const tk = L.treeKinds, T = L.trees, nt = T.length / 4, trees = new Float32Array(nt * 6);
  for (let t = 0; t < nt; t++) { const x = T[t * 4], z = T[t * 4 + 1], h = T[t * 4 + 2], k = T[t * 4 + 3];
    trees.set([x, z, at(x, z), h, trunkRadius(tk[k], h), k], t * 6); }
  const B = L.boulders, nb = Math.floor(B.length / 5), rocks = new Float32Array(nb * 5);
  for (let b = 0; b < nb; b++) { const x = B[b * 5], z = B[b * 5 + 1]; rocks.set([x, z, at(x, z), B[b * 5 + 2], (B[b * 5 + 4] % 1 + 1) % 1], b * 5); }
  const blocks = [['height', 'uint16', hgt], ['kind', 'uint8', L.kind], ['slope', 'uint8', slope], ['walk', 'uint8', L.walk], ['water', 'uint16', wat], ['drink', 'uint16', drink], ['trees', 'float32', trees], ['boulders', 'float32', rocks]];
  const count = { trees: nt, boulders: nb }, per = { trees: 6, boulders: 5 };
  const header = { format: FORMAT, what: 'land', made: L.made || '', start: L.start || '', seed: L.seed, n, world: L.world, cell, highest: L.height, sea: L.sea, hMin: lo, hMax: hi, hStep: step,
    kinds: KINDS, treeKinds: tk, treeFields: ['x', 'z', 'y', 'height', 'trunkRadius', 'kind'], boulderFields: ['x', 'z', 'y', 'size', 'shape'], rules: L.rules, noDrink: NO_DRINK,
    counts: { ...count, cells: Object.fromEntries(KINDS.map((k, i) => [k, 0])) }, notes: L.notes || {}, blocks: {} };
  for (let c = 0; c < N; c++) header.counts.cells[KINDS[L.kind[c]]]++;
  // (offsets worked out with the header's own length in them: twice, as the numbers' widths can change its length)
  let json = '', pre = 0;
  for (let pass = 0; pass < 3; pass++) {
    let off = 8 + pre;
    for (const [name, type, a] of blocks) { off = Math.ceil(off / 4) * 4; header.blocks[name] = { offset: off, bytes: a.byteLength, type, ...(per[name] ? { count: count[name], per: per[name] } : { cells: N }) }; off += a.byteLength; }
    json = JSON.stringify(header); const len = new TextEncoder().encode(json).length; const padded = Math.ceil((8 + len) / 4) * 4 - 8;
    if (padded === pre) break; pre = padded;
  }
  const hb = new TextEncoder().encode(json), total = Object.values(header.blocks).reduce((m, b) => Math.max(m, b.offset + b.bytes), 8 + pre);
  const buf = new ArrayBuffer(total), u8 = new Uint8Array(buf), dv = new DataView(buf);
  u8.set(new TextEncoder().encode(MAGIC), 0); dv.setUint32(4, pre, true); u8.fill(32, 8, 8 + pre); u8.set(hb, 8);
  for (const [name, , a] of blocks) u8.set(new Uint8Array(a.buffer, a.byteOffset, a.byteLength), header.blocks[name].offset);
  return buf;
}

// PACKED (island round three): a land file may also come gzipped, `<name>.land.gz`, about 5 MB instead of 13; the bytes
// inside are the same file. readLand reads either: it looks at the bytes, not the name (a server that unpacks .gz on the
// way hands it the plain file, and that reads too). Plain bytes are read at once, as always. Packed bytes are unpacked
// first: in Node at once (its own zlib), in a browser or worker with the browser's own DecompressionStream, which takes a
// moment, so readLand then returns a promise. `await readLand(buf)` reads both.
//   isPacked(buf)      true for gzipped bytes
//   unpackLand(buf)    a promise of the plain bytes (an ArrayBuffer), packed or not
//   packLand(buf)      a promise of the gzipped bytes (Node: zlib at its best packing; a browser: CompressionStream)
export const isPacked = (buf) => { const u = new Uint8Array(buf, 0, Math.min(2, buf.byteLength)); return u[0] === 0x1f && u[1] === 0x8b; };
const nodeZlib = () => { try { const p = globalThis.process; return p && p.versions && p.versions.node && p.getBuiltinModule ? p.getBuiltinModule('node:zlib') : null; } catch (e) { return null; } };
const own = (b) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
async function viaStream(buf, Kind) { const s = new Blob([buf]).stream().pipeThrough(new Kind('gzip')); return new Response(s).arrayBuffer(); }
export async function unpackLand(buf) {
  if (!isPacked(buf)) return buf;
  const z = nodeZlib(); if (z) return own(z.gunzipSync(new Uint8Array(buf)));
  return viaStream(buf, DecompressionStream);
}
export async function packLand(buf) {
  const z = nodeZlib(); if (z) return own(z.gzipSync(new Uint8Array(buf), { level: 9 }));
  return viaStream(buf, CompressionStream);
}

// READING (all another page needs): give it the file's bytes (an ArrayBuffer, e.g. from fetch(...).arrayBuffer()), plain
// or packed (above). Returns { header, n, cell, world, sea, height (Float32Array, metres), kind, slope, walk, water
// (Float32Array: level m, or NaN), drink (Uint16Array, m; 65535 none), trees (Float32Array, 6 a tree), boulders
// (Float32Array, 5 a boulder), cellAt(x, z) (the cell index under a point, or -1 off the map), heightAt(x, z) (smooth
// between cells) }; for packed bytes in a browser, a promise of it.
export function readLand(buf) {
  if (isPacked(buf)) { const z = nodeZlib(); return z ? readLand(own(z.gunzipSync(new Uint8Array(buf)))) : unpackLand(buf).then(readLand); }
  const u8 = new Uint8Array(buf), dv = new DataView(buf);
  if (new TextDecoder().decode(u8.subarray(0, 4)) !== MAGIC) throw new Error('Not a land file (it does not start with LAND).');
  const len = dv.getUint32(4, true), header = JSON.parse(new TextDecoder().decode(u8.subarray(8, 8 + len)));
  if (header.format > FORMAT) throw new Error('A newer land file (format ' + header.format + ') than this reader knows (' + FORMAT + ').');
  const B = header.blocks, T = { uint8: Uint8Array, uint16: Uint16Array, float32: Float32Array };
  const get = (name) => { const b = B[name]; return b ? new T[b.type](buf, b.offset, b.bytes / T[b.type].BYTES_PER_ELEMENT) : null; };
  const n = header.n, N = n * n, cell = header.cell, world = header.world, raw = get('height'), wraw = get('water');
  const height = new Float32Array(N), water = new Float32Array(N);
  for (let c = 0; c < N; c++) { height[c] = header.hMin + raw[c] * header.hStep; water[c] = wraw && wraw[c] ? header.hMin + wraw[c] * header.hStep : NaN; }
  const cellAt = (x, z) => { const i = Math.floor((x + world / 2) / cell), j = Math.floor((z + world / 2) / cell); return i < 0 || j < 0 || i >= n || j >= n ? -1 : j * n + i; };
  const heightAt = (x, z) => {
    const fx = Math.max(0, Math.min(n - 1.001, (x + world / 2) / cell - 0.5)), fz = Math.max(0, Math.min(n - 1.001, (z + world / 2) / cell - 0.5)), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i;
    return (height[c] * (1 - u) + height[c + 1] * u) * (1 - v) + (height[c + n] * (1 - u) + height[c + n + 1] * u) * v;
  };
  return { header, n, cell, world, sea: header.sea, height, kind: get('kind'), slope: get('slope'), walk: get('walk'), water, drink: get('drink'), trees: get('trees'), boulders: get('boulders'), cellAt, heightAt };
}
