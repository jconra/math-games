// THE FIRE'S PICTURE, painted once: a tileable 256 x 256 sheet: R how far in from the nearest crack (0 on it, 1 in the middle of a block), G the block's own
// shade, B a soft noise (wood grain, the flames' licks), A finer cracks (half the size). Numbers only, no three.js, so that a worker can paint it (a quarter of
// a second): fire.js makes the texture of it.   crackArt() -> its bytes
import { rngOf } from './life.js';
function cells(G, jitter, seed) {
  const r = rngOf(seed), P = new Float32Array(G * G * 3);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = (j * G + i) * 3; P[k] = i + 0.5 + (r() - 0.5) * jitter; P[k + 1] = j + 0.5 + (r() - 0.5) * jitter; P[k + 2] = r(); }
  // (the edge's distance to the nearest border between two cells: Inigo Quilez's way, exact for straight borders)
  return (x, y) => {
    const ci = Math.floor(x), cj = Math.floor(y); let bd = 1e9, bx = 0, by = 0, bv = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ci + di, jj = cj + dj, wi = ((ii % G) + G) % G, wj = ((jj % G) + G) % G, k = (wj * G + wi) * 3;
      const px = P[k] + (ii - wi), py = P[k + 1] + (jj - wj), d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) { bd = d; bx = px; by = py; bv = P[k + 2]; }
    }
    let e = 1e9;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const ii = ci + di, jj = cj + dj, wi = ((ii % G) + G) % G, wj = ((jj % G) + G) % G, k = (wj * G + wi) * 3;
      const px = P[k] + (ii - wi), py = P[k + 1] + (jj - wj);
      const dx = px - bx, dy = py - by, L = Math.hypot(dx, dy); if (L < 1e-5) continue;
      const d = ((bx + px) / 2 - x) * dx / L + ((by + py) / 2 - y) * dy / L;
      if (d < e) e = d;
    }
    return [e, bv];
  };
}
export function crackArt() {
  const N = 256, G1 = 8, G2 = 16, A = cells(G1, 0.85, 11), B = cells(G2, 0.9, 23), d = new Uint8Array(N * N * 4);
  // a tileable value noise in three octaves
  const vr = rngOf(5), V = [8, 16, 32].map((g) => { const a = new Float32Array(g * g); for (let i = 0; i < a.length; i++) a[i] = vr(); return { g, a }; });
  const vn = (x, y, { g, a }) => { const X = x * g, Y = y * g, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (p, q) => a[(((q % g) + g) % g) * g + (((p % g) + g) % g)]; return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, [e1, s1] = A(u * G1, v * G1), [e2] = B(u * G2, v * G2), k = (y * N + x) * 4;
    d[k] = Math.min(255, Math.round(Math.min(1, e1 / 0.42) * 255));
    d[k + 1] = Math.round(s1 * 255);
    d[k + 2] = Math.round(Math.min(1, Math.max(0, 0.55 * vn(u, v, V[0]) + 0.3 * vn(u, v, V[1]) + 0.15 * vn(u, v, V[2]))) * 255);
    d[k + 3] = Math.min(255, Math.round(Math.min(1, e2 / 0.42) * 255));
  }
  return d;
}
