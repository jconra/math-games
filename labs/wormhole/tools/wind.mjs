// how many times each grid point is wrapped by a model's surfaces (works on open, overlapping shells): used by solid.mjs
import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
if (!isMainThread && workerData?.wind) {
  const { T, D, O, s, ks, W } = workerData, nt = T.length / 9, atan2 = Math.atan2, sqrt = Math.sqrt;
  for (const k of ks) { const z = O[2] + k * s; for (let j = 0; j < D[1]; j++) { const y = O[1] + j * s; for (let i = 0; i < D[0]; i++) { const x = O[0] + i * s; let w = 0;
    for (let t = 0; t < nt * 9; t += 9) { const ax = T[t] - x, ay = T[t + 1] - y, az = T[t + 2] - z, bx = T[t + 3] - x, by = T[t + 4] - y, bz = T[t + 5] - z, cx = T[t + 6] - x, cy = T[t + 7] - y, cz = T[t + 8] - z;
      const la = sqrt(ax * ax + ay * ay + az * az), lb = sqrt(bx * bx + by * by + bz * bz), lc = sqrt(cx * cx + cy * cy + cz * cz);
      const det = ax * (by * cz - bz * cy) - ay * (bx * cz - bz * cx) + az * (bx * cy - by * cx), den = la * lb * lc + (ax * bx + ay * by + az * bz) * lc + (bx * cx + by * cy + bz * cz) * la + (cx * ax + cy * ay + cz * az) * lb;
      // (far off, the angle is its own tangent)
      w += den > 0 && det * det < 1e-4 * den * den ? det / den : atan2(det, den); }
    W[(k * D[1] + j) * D[0] + i] = w / (2 * Math.PI); } } }
  parentPort.postMessage(1);
}
export async function winding(tri, D, O, s, threads = 6) {
  const T = new Float64Array(new SharedArrayBuffer(tri.length * 8)); T.set(tri); const W = new Float32Array(new SharedArrayBuffer(D[0] * D[1] * D[2] * 4));
  await Promise.all(Array.from({ length: threads }, (_, q) => new Promise((ok, no) => { const w = new Worker(new URL(import.meta.url), { workerData: { wind: 1, T, D, O, s, W, ks: Array.from({ length: D[2] }, (_, k) => k).filter((k) => k % threads === q) } }); w.on('message', ok); w.on('error', no); }))); return W;
}
