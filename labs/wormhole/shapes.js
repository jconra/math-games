// LIGHTER SHAPES, as plain numbers (no three.js, so the tests read it as it is): a box with a flat strip along each edge
// (44 triangles where the station kit's has 108), and which points of an outline or a path may be left out. lean.js puts
// them under the kit's own drawing tools.
export const TOL = 0.0025;                                  // (metres: how far a lighter round may lie from the true one)
export const LONGEST = 1.5;                                // (a straight run still gets a corner this often, to carry the light)
export const sides = (r, most = 64, tol = TOL) => Math.min(most, Math.max(6, Math.ceil(Math.PI / Math.acos(Math.max(0, 1 - tol / Math.max(r, tol * 1.01))))));

const FACES = [['+x', 0, 1, 1, 2], ['-x', 0, -1, 2, 1], ['+y', 1, 1, 2, 0], ['-y', 1, -1, 0, 2], ['+z', 2, 1, 0, 1], ['-z', 2, -1, 1, 0]];
// a box of a size round `at`: r its edges' roundness, cell the longest step across a face, skip the faces left out
// -> { p, n, uv, ix }: corners, the way each faces, its place across its face in metres, triangles
export function boxData(size, at = [0, 0, 0], { r = 0.01, cell = 0.4, skip = [] } = {}) {
  const m = { p: [], n: [], uv: [], ix: [] }, v = (x, y, z, a, b, c, s, t) => { m.p.push(x, y, z); m.n.push(a, b, c); m.uv.push(s, t); };
  const h = size.map((s) => s / 2), small = Math.max(...size) < 0.15; r = Math.min(r, Math.min(...h) * 0.98); if (small || r < 0.004) r = 0;
  const has = (a, s) => !skip.includes((s > 0 ? '+' : '-') + 'xyz'[a]), grid = {};
  // the steps along an axis: to the edge strip where there is one, right to the edge where the next face is left out
  const steps = [0, 1, 2].map((a) => { const lo = -h[a] + (has(a, -1) ? r : 0), hi = h[a] - (has(a, 1) ? r : 0), n = Math.max(1, Math.ceil((hi - lo) / cell - 1e-6)); return Array.from({ length: n + 1 }, (_, i) => lo + (hi - lo) * i / n); });
  for (const [name, a, s, u, w] of FACES) {
    if (skip.includes(name)) continue; const U = steps[u], V = steps[w], base = m.p.length / 3, q = [0, 0, 0], n = [0, 0, 0]; q[a] = s * h[a]; n[a] = s;
    for (const y of V) for (const x of U) { q[u] = x; q[w] = y; v(q[0] + at[0], q[1] + at[1], q[2] + at[2], n[0], n[1], n[2], x + h[u], y + h[w]); }
    for (let j = 0; j < V.length - 1; j++) for (let i = 0; i < U.length - 1; i++) { const k = base + j * U.length + i; m.ix.push(k, k + 1, k + 1 + U.length, k, k + 1 + U.length, k + U.length); }
    // (a face's corners along its edge toward axis b, side t, in order along the third axis)
    grid[name] = (b, t) => (b === u ? V.map((_, j) => base + j * U.length + (t > 0 ? U.length - 1 : 0)) : U.map((_, i) => base + (t > 0 ? V.length - 1 : 0) * U.length + i));
  }
  if (r > 0) {
    const P = (i) => m.p.slice(i * 3, i * 3 + 3), tri = (a, b, c) => {
      const A = P(a), B = P(b), C = P(c), u = B.map((v, i) => v - A[i]), w = C.map((v, i) => v - A[i]), o = A.map((v, i) => (v + B[i] + C[i]) / 3 - at[i]);
      const f = (u[1] * w[2] - u[2] * w[1]) * o[0] / h[0] + (u[2] * w[0] - u[0] * w[2]) * o[1] / h[1] + (u[0] * w[1] - u[1] * w[0]) * o[2] / h[2]; if (f >= 0) m.ix.push(a, b, c); else m.ix.push(a, c, b);
    };
    const nm = (a, s) => (s > 0 ? '+' : '-') + 'xyz'[a];
    for (let a = 0; a < 3; a++) for (let b = a + 1; b < 3; b++) for (const s of [-1, 1]) for (const t of [-1, 1]) {
      if (!has(a, s) || !has(b, t)) continue; const A = grid[nm(a, s)](b, t), B = grid[nm(b, t)](a, s);
      for (let i = 0; i < A.length - 1; i++) { tri(A[i], A[i + 1], B[i + 1]); tri(A[i], B[i + 1], B[i]); }
    }
    for (const s of [-1, 1]) for (const t of [-1, 1]) for (const w of [-1, 1]) if (has(0, s) && has(1, t) && has(2, w)) { const at2 = (g, o) => (o > 0 ? g.at(-1) : g[0]); tri(at2(grid[nm(0, s)](1, t), w), at2(grid[nm(1, t)](0, s), w), at2(grid[nm(2, w)](0, s), t)); }
  }
  return m;
}

const off = (p, a, b) => { const d = b.map((v, i) => v - a[i]), l2 = d.reduce((s, v) => s + v * v, 0), t = l2 ? Math.max(0, Math.min(1, d.reduce((s, v, i) => s + v * (p[i] - a[i]), 0) / l2)) : 0; return Math.hypot(...p.map((v, i) => v - a[i] - d[i] * t)); };
// which of n places in a row to keep: `fits(i, j)` says whether everything between i and j may be left out
export function thin(n, closed, fits) {
  const keep = [0]; let i = 0; const end = closed ? n : n - 1;
  while (i < end) { let j = i + 1; while (j < end && fits(i, j + 1)) j++; if (j < n) keep.push(j); i = j; }
  return keep;
}
export function thinProfile({ pts, nrm }, tol = TOL) {
  const n = pts.length, at = (i) => pts[i % n], N = (i) => nrm[i % n];
  const keep = thin(n, true, (i, j) => { if (N(i)[0] * N(j)[0] + N(i)[1] * N(j)[1] < -0.02) return false; for (let k = i; k < j; k++) if (Math.hypot(at(k)[0] - at(k + 1)[0], at(k)[1] - at(k + 1)[1]) < 1e-7) return false; for (let k = i + 1; k < j; k++) if (off(at(k), at(i), at(j)) > tol) return false; return true; });
  return keep.length < 4 ? { pts, nrm } : { pts: keep.map((k) => pts[k]), nrm: keep.map((k) => nrm[k]) };
}
export function thinPath(path, reach, closed, tol = TOL) {
  const n = path.length, at = (i) => path[i % n], spots = (f) => [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => [f.p.x + (f.x.x * a + f.y.x * b) * reach, f.p.y + (f.x.y * a + f.y.y * b) * reach, f.p.z + (f.x.z * a + f.y.z * b) * reach]);
  const S = path.map(spots), sp = (i) => S[i % n];
  const keep = thin(n, closed, (i, j) => { const A = at(i), B = at(j); if (A.x.dot(B.x) < 0.8 || A.y.dot(B.y) < 0.8 || A.p.distanceTo(B.p) > LONGEST) return false; for (let k = i + 1; k < j; k++) for (let c = 0; c < 4; c++) if (off(sp(k)[c], sp(i)[c], sp(j)[c]) > tol) return false; return true; });
  return keep.map((k) => path[k]);
}
