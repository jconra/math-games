// THE WALLS' VOXELS, the sums alone, no three.js: what pi-nebula/kit/bake.js Voxels holds after every triangle handed to it is marked, worked out in a
// worker (voxelworker.js) so the page is free meanwhile. The same numbers in the same places (tests/voxels.test.mjs holds the two against each other).
//   floored([{ p, ix }], fc) -> { tri, keys, from, ids }: the triangles that face up, sorted into squares of fc metres (pi-nebula/src/walls.js floorSteps); floorsFrom(it) -> { at, tris }, the same questions answered from them
//   marked({ size, min: [x, y, z], n: [nx, ny, nz], lists: [{ p: positions, ix: index or null }] }) -> { brick, pool, used }
const BS = 8, BS3 = 512;
export function marked({ size, min: [mx, my, mz], n: [nx, ny, nz], lists }) {
  const bx = Math.ceil(nx / BS), by = Math.ceil(ny / BS), bz = Math.ceil(nz / BS), brick = new Int32Array(bx * by * bz).fill(-1), st = size * 0.5, inv = 1 / size; let pool = new Uint8Array(BS3 * 256), used = 0;
  for (const { p, ix } of lists) {
    const n = ix ? ix.length : p.length / 3;
    for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3;
      const ax = p[a], ay = p[a + 1], az = p[a + 2], ux = p[b] - ax, uy = p[b + 1] - ay, uz = p[b + 2] - az, vx = p[c] - ax, vy = p[c + 1] - ay, vz = p[c + 2] - az;
      const nu = Math.max(1, Math.ceil(Math.hypot(ux, uy, uz) / st)), nv = Math.max(1, Math.ceil(Math.hypot(vx, vy, vz) / st));
      for (let q = 0; q <= nu; q++) for (let r = 0; r <= nv; r++) {
        const fu = q / nu, fv = r / nv; if (fu + fv > 1.0001) continue;
        const i = Math.floor((ax + ux * fu + vx * fv - mx) * inv), j = Math.floor((ay + uy * fu + vy * fv - my) * inv), k = Math.floor((az + uz * fu + vz * fv - mz) * inv); if (i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz) continue;
        const at = ((k >> 3) * by + (j >> 3)) * bx + (i >> 3); let o = brick[at];
        if (o < 0) { if ((used + 1) * BS3 > pool.length) { const np = new Uint8Array(pool.length * 2); np.set(pool); pool = np; } o = brick[at] = used++; }
        pool[o * BS3 + (((k & 7) << 3) + (j & 7)) * BS + (i & 7)] = 1;
      }
    }
  }
  return { brick, pool, used };
}
const keyOf = (i, k) => (i + 8192) * 16384 + (k + 8192);
export function floored(lists, FC = 0.5) {
  const T = [], cells = new Map();
  for (const { p, ix } of lists) {
    const n = ix ? ix.length : p.length / 3;
    for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz); if (len < 1e-9 || ny / len < 0.6) continue;
      const id = T.length / 9; T.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2]);
      const i0 = Math.floor(Math.min(p[a], p[b], p[c]) / FC), i1 = Math.floor(Math.max(p[a], p[b], p[c]) / FC), k0 = Math.floor(Math.min(p[a + 2], p[b + 2], p[c + 2]) / FC), k1 = Math.floor(Math.max(p[a + 2], p[b + 2], p[c + 2]) / FC);
      for (let i = i0; i <= i1; i++) for (let k = k0; k <= k1; k++) { const q = keyOf(i, k); let L = cells.get(q); if (!L) cells.set(q, L = []); L.push(id); }
    }
  }
  const keys = Float64Array.from(cells.keys()), from = new Int32Array(keys.length + 1); let m = 0, s = 0; for (const L of cells.values()) { from[m++] = s; s += L.length; } from[m] = s;
  const ids = new Int32Array(s); s = 0; for (const L of cells.values()) for (const id of L) ids[s++] = id; return { tri: Float32Array.from(T), keys, from, ids };
}
export function floorsFrom({ tri, keys, from, ids }, FC = 0.5) {
  const cells = new Map(); for (let i = 0; i < keys.length; i++) cells.set(keys[i], i);
  function at(x, z, top = Infinity, drop = Infinity) {
    const c = cells.get(keyOf(Math.floor(x / FC), Math.floor(z / FC))); if (c === undefined) return null; let best = null; const low = top - drop;
    for (let n = from[c]; n < from[c + 1]; n++) {
      const o = ids[n] * 9, ax = tri[o], az = tri[o + 2], bx = tri[o + 3], bz = tri[o + 5], cx = tri[o + 6], cz = tri[o + 8], d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(d) < 1e-12) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d, w = 1 - u - v; if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const y = u * tri[o + 1] + v * tri[o + 4] + w * tri[o + 7]; if (y <= top && y >= low && (best === null || y > best)) best = y;
    }
    return best;
  }
  return { at, tris: tri.length / 9 };
}
