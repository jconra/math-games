// THE HILLS' OWN SLOPES (DINO VIEW 3: "trees on a slope facing the sun bright, those facing away in shade"): the land's
// broad slope at each spot, a hillside's and not a rock's, for the Flora Library to light each tree by the land it stands
// on (labs/flora/lib/landlight.js). Plain JavaScript: hands back bytes; plants.js makes the texture.
//   broadSlopes(L) -> { size, data }   size x size, RGBA: r, g the land's normal across (x, z) as 0.5 + 0.5 n; b, a full
//   slopeAt(B, L, x, z) -> [nx, nz]    the same read back, smoothly between cells, as the shader reads it
export const SMOOTH = 30;          // (metres: how wide a stretch of land one tree's light is taken from)
export function broadSlopes(L, size = 256) {
  const n = L.n, by = n / size, H = new Float32Array(size * size), cell = L.world / size;
  // (the mean height of each square, the sea's surface over the sea floor)
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let s = 0; for (let b = 0; b < by; b++) for (let a = 0; a < by; a++) s += Math.max(L.sea, L.height[(j * by + b) * n + i * by + a]); H[j * size + i] = s / (by * by); }
  // (smoothed by a bell SMOOTH metres wide, across then down)
  const sg = SMOOTH / cell, R = Math.ceil(sg * 2.5), W = []; let sum = 0; for (let d = -R; d <= R; d++) { const w = Math.exp(-d * d / (2 * sg * sg)); W.push(w); sum += w; }
  const at = (v) => Math.max(0, Math.min(size - 1, v)), T = new Float32Array(size * size), S = new Float32Array(size * size);
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let s = 0; for (let d = -R; d <= R; d++) s += W[d + R] * H[j * size + at(i + d)]; T[j * size + i] = s / sum; }
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) { let s = 0; for (let d = -R; d <= R; d++) s += W[d + R] * T[at(j + d) * size + i]; S[j * size + i] = s / sum; }
  const data = new Uint8Array(size * size * 4), byte = (v) => Math.max(0, Math.min(255, Math.round((v * 0.5 + 0.5) * 255)));
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) {
    const gx = (S[j * size + at(i + 1)] - S[j * size + at(i - 1)]) / (2 * cell), gz = (S[at(j + 1) * size + i] - S[at(j - 1) * size + i]) / (2 * cell), l = Math.hypot(gx, 1, gz), o = (j * size + i) * 4;
    data[o] = byte(-gx / l); data[o + 1] = byte(-gz / l); data[o + 2] = data[o + 3] = 255;
  }
  return { size, data };
}
export function slopeAt(B, L, x, z) {
  const n = B.size, u = (x / L.world + 0.5) * n - 0.5, v = (z / L.world + 0.5) * n - 0.5, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, at = (q) => Math.max(0, Math.min(n - 1, q));
  const rd = (c) => { const g = (p, q) => B.data[(at(q) * n + at(p)) * 4 + c] / 255 * 2 - 1; return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  return [rd(0), rd(1)];
}
