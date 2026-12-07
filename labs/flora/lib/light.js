// HOW MUCH SKY EACH PART OF A PLANT SEES. A leaf card lit by its own facing flickers: the plant reads as a pile of flat
// pictures. Lit by how much sky it sees through the rest of the plant, the top of a crown is bright, its inside and
// underside dark, and the plant reads as one solid thing. (The game's maker's Montana trees are lit this way; this is
// that method on a coarse grid, so it costs a few milliseconds a plant.)
// How: the leaves are smeared into a soft cloud on a grid. From every grid point, rays go out in 14 directions, mostly
// skyward; how much light gets through is how much sky that point sees, and the average of the open directions is the
// way its light comes from. A corner of a card then just looks its answer up.
//   skyField(points [x, y, z, ...], lump) -> { sample(x, y, z, out) }   out = [sky seen 0..1, the light's way x, y, z]
const DIRS = [], WEIGHT = [];
{ const ring = (n, el, off) => { for (let k = 0; k < n; k++) { const a = (k + off) / n * Math.PI * 2; DIRS.push([Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)]); } };
  DIRS.push([0, 1, 0]); ring(5, 1.0, 0); ring(5, 0.35, 0.5); ring(3, -0.3, 0.25);
  for (const d of DIRS) WEIGHT.push(Math.max(0.12, 0.45 + 0.55 * d[1])); }

export function skyField(pts, lump, maxCells = 22) {
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < pts.length; i += 3) for (let c = 0; c < 3; c++) { const v = pts[i + c]; if (v < lo[c]) lo[c] = v; if (v > hi[c]) hi[c] = v; }
  const ext = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], big = Math.max(ext[0], ext[1], ext[2], 1e-3);
  const cell = Math.max(lump / 2, big / (maxCells - 4)), pad = 2;
  const nx = Math.ceil(ext[0] / cell) + 1 + pad * 2, ny = Math.ceil(ext[1] / cell) + 1 + pad * 2, nz = Math.ceil(ext[2] / cell) + 1 + pad * 2;
  const ox = lo[0] - pad * cell, oy = lo[1] - pad * cell, oz = lo[2] - pad * cell, N = nx * ny * nz, id = (i, j, k) => (k * ny + j) * nx + i;
  let D = new Float32Array(N);
  for (let n = 0; n < pts.length; n += 3) {          // each point spread over its 8 nearest grid points
    const gx = (pts[n] - ox) / cell, gy = (pts[n + 1] - oy) / cell, gz = (pts[n + 2] - oz) / cell, i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz), u = gx - i, w = gy - j, s = gz - k;
    for (let c = 0; c < 8; c++) { const di = c & 1, dj = (c >> 1) & 1, dk = c >> 2; D[id(i + di, j + dj, k + dk)] += (di ? u : 1 - u) * (dj ? w : 1 - w) * (dk ? s : 1 - s); }
  }
  // where there are leaves, not how many: each point capped at a 'full' one (the median of those with leaves)
  { const filled = []; for (let q = 0; q < N; q++) if (D[q] > 0.02) filled.push(D[q]);
    filled.sort((a, b) => a - b); const full = Math.max(1e-6, filled[filled.length >> 1] || 1);
    for (let q = 0; q < N; q++) D[q] = Math.min(1, D[q] / full); }
  // softened: one pass of a small blur along each axis
  { const T = new Float32Array(N);
    const blur = (src, dst, stride, len, starts) => { for (const b of starts) for (let t = 0; t < len; t++) { const o = b + t * stride; dst[o] = (src[o] * 2 + (t > 0 ? src[o - stride] : 0) + (t < len - 1 ? src[o + stride] : 0)) / 4; } };
    const sx = [], sy = [], sz = [];
    for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) sx.push(id(0, j, k));
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) sy.push(id(i, 0, k));
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) sz.push(id(i, j, 0));
    blur(D, T, 1, nx, sx); blur(T, D, nx, ny, sy); blur(D, T, nx * ny, nz, sz); D = T; }
  // the rays, from every grid point near any leaves
  const V = new Float32Array(N).fill(1), B = new Float32Array(N * 3), absorb = 1.6 * cell / Math.max(lump, cell), reach = Math.max(nx, ny, nz);
  for (let q = 0; q < N; q++) B[q * 3 + 1] = 1;
  const cx = (nx - 1) / 2, cz = (nz - 1) / 2;
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    let lit = 0, all = 0, bx = 0, by = 0, bz = 0;
    for (let d = 0; d < DIRS.length; d++) {
      const dir = DIRS[d]; let tau = 0;
      for (let s = 1; s < reach && tau < 6; s++) {
        const x = Math.round(i + dir[0] * s), y = Math.round(j + dir[1] * s), z = Math.round(k + dir[2] * s);
        if (x < 0 || y < 0 || z < 0 || x >= nx || y >= ny || z >= nz) break;
        tau += D[(z * ny + y) * nx + x] * absorb * Math.exp(-s * cell / (4 * Math.max(lump, cell)));    // near leaves shade more than far ones
      }
      const T = Math.exp(-tau) * WEIGHT[d];
      lit += T; all += WEIGHT[d]; bx += dir[0] * T; by += dir[1] * T; bz += dir[2] * T;
    }
    const q = id(i, j, k), seen = lit / all;
    let l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    if (seen < 0.05) {          // shut in on every side: more and more straight out from the middle
      const shut = 1 - seen / 0.05, ox2 = i - cx, oz2 = k - cz, ol = Math.hypot(ox2, 0.5, oz2) || 1;
      bx += (ox2 / ol - bx) * shut; by += (0.5 / ol - by) * shut; bz += (oz2 / ol - bz) * shut; l = Math.hypot(bx, by, bz) || 1; bx /= l; by /= l; bz /= l;
    }
    V[q] = seen; B[q * 3] = bx; B[q * 3 + 1] = by; B[q * 3 + 2] = bz;
  }
  return {
    grid: [nx, ny, nz], cell,
    sample(x, y, z, out) {
      const gx = clampTo((x - ox) / cell, nx), gy = clampTo((y - oy) / cell, ny), gz = clampTo((z - oz) / cell, nz), i = Math.floor(gx), j = Math.floor(gy), k = Math.floor(gz), u = gx - i, w = gy - j, s = gz - k;
      let v = 0, bx = 0, by = 0, bz = 0;
      for (let c = 0; c < 8; c++) { const di = c & 1, dj = (c >> 1) & 1, dk = c >> 2, q = id(i + di, j + dj, k + dk), f = (di ? u : 1 - u) * (dj ? w : 1 - w) * (dk ? s : 1 - s); v += V[q] * f; bx += B[q * 3] * f; by += B[q * 3 + 1] * f; bz += B[q * 3 + 2] * f; }
      const l = Math.hypot(bx, by, bz) || 1;
      out[0] = v; out[1] = bx / l; out[2] = by / l; out[3] = bz / l;
      return out;
    },
  };
}
const clampTo = (g, n) => Math.max(0, Math.min(n - 1.001, g));
