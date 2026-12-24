// how deep in the solid of each of the maker's models every point is, on a coarse 3D grid, for the ball's cut face:
// models/solid.bake, made by `node labs/wormhole/tools/remake.mjs solid` (README.md). By hand:
// node solid.mjs [OUT.bake] [cells along the longest side of the fabricators, and of the bench things]
// His models are many open shells pushed into one another, so "inside" is asked of all the surfaces together: how many times
// they wrap round the point (wind.mjs); more than half a time is inside. Near a surface the true distance to it, so the cut's
// outline comes out smooth between the grid's points. A byte a point: 128 the surface, less inside, more outside, REACH cells to 0 or 255.
// It reads the files the models came in (not in this repo: the folder is MODELS, or pw/space-math/tripo/ in the home folder).
import { winding } from './wind.mjs'; import fs from 'fs'; import os from 'os'; import zlib from 'zlib'; import { fileURLToPath } from 'url';
const T = process.env.MODELS || os.homedir() + '/pw/space-math/tripo/', OUT = process.argv[2] || fileURLToPath(new URL('../models/solid.bake', import.meta.url)), N1 = +(process.argv[3] || 112), N2 = +(process.argv[4] || 56), REACH = 2;
// GAPS counted as inside, by the model's own height (its longest side 1): the slot between the Fabricator's bed and its base,
// open at its ends, through which a slice showed the blurred inside of his picture
const GAPS = { Fabricator: [0.04, 0.175] };
const JOBS = [['Fabricator', 'his-2026-12-06/Fabricator', N1], ['LargeFabricator', 'his-2026-12-06/LargeFabricator', N1 * 1.15], ...['Centrifuge', 'ComputerConsole', 'Freezer', 'Microscope', 'PipetteStation', 'RobotArm', 'SpecimenTank'].map((n) => [n, 'his-2026-12-05/lab/' + n, N2])];
const head = {}, runs = []; let off = 0;
for (const [name, f, N] of JOBS) {
  const b = fs.readFileSync(T + f + '.glb'), n = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + n)), B = b.subarray(28 + n), p = J.meshes[0].primitives[0];
  const acc = (i) => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], o = (v.byteOffset || 0) + (a.byteOffset || 0), c = { SCALAR: 1, VEC3: 3 }[a.type], K = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array }[a.componentType]; return new K(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + a.count * c * K.BYTES_PER_ELEMENT)); };
  const P = acc(p.attributes.POSITION), I = acc(p.indices), lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); }
  const s = Math.max(...hi.map((v, i) => v - lo[i])) / N, pad = REACH + 1, D = hi.map((v, i) => Math.ceil((v - lo[i]) / s) + 2 * pad + 1), O = lo.map((v) => v - pad * s), n3 = D[0] * D[1] * D[2], at = (i, j, k) => (k * D[1] + j) * D[0] + i;
  const dist = new Float32Array(n3).fill(1e9), side = new Int8Array(n3), wall = new Uint8Array(n3);
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], V = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], add = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
  const near = (q, a, b, c) => { const ab = sub(b, a), ac = sub(c, a), ap = sub(q, a), d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a; const bp = sub(q, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b; const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, ab, d1 / (d1 - d3)); const cp = sub(q, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c; const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, ac, d2 / (d2 - d6)); const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, sub(c, b), (d4 - d3) / (d4 - d3 + d5 - d6)); const k = 1 / (va + vb + vc); return add(add(a, ab, vb * k), ac, vc * k); };
  for (let t = 0; t < I.length; t += 3) {
    const [a, b2, c] = [V(I[t]), V(I[t + 1]), V(I[t + 2])], nn = cross(sub(b2, a), sub(c, a)); if (dot(nn, nn) < 1e-16) continue;
    const L = [0, 1, 2].map((q) => Math.max(0, Math.floor((Math.min(a[q], b2[q], c[q]) - O[q]) / s) - REACH)), H = [0, 1, 2].map((q) => Math.min(D[q] - 1, Math.ceil((Math.max(a[q], b2[q], c[q]) - O[q]) / s) + REACH));
    for (let k = L[2]; k <= H[2]; k++) for (let j = L[1]; j <= H[1]; j++) for (let i = L[0]; i <= H[0]; i++) { const q = [O[0] + i * s, O[1] + j * s, O[2] + k * s], m = near(q, a, b2, c), v = sub(q, m), d = Math.sqrt(dot(v, v)), w = at(i, j, k); if (d < dist[w] - 1e-7) { dist[w] = d; side[w] = dot(v, nn) >= 0 ? 1 : -1; } if (d < s * 0.55) wall[w] = 1; }
  }
  // (some have no underside, as they stand on a floor: a mirrored copy under the floor closes them)
  const n9 = I.length * 3, tri = new Float64Array(n9 * 2); for (let i = 0; i < I.length; i++) for (let c = 0; c < 3; c++) { const v = P[I[i] * 3 + c], j = i % 3 ? i - i % 3 + 3 - i % 3 : i; tri[i * 3 + c] = v; tri[n9 + j * 3 + c] = c === 1 ? 2 * lo[1] - v : v; }
  const W = await winding(tri, D, O, s), out = new Uint8Array(n3); let solid = 0;
  for (let w = 0; w < n3; w++) { const ins = W[w] > 0.5 && O[1] + (Math.floor(w / D[0]) % D[1]) * s >= lo[1] - 1e-6; const d = Math.min(1, dist[w] / s / REACH) * (ins ? -1 : 1); out[w] = Math.round(127.5 + d * 127.5); if (ins) solid++; }
  if (GAPS[name]) {
    // every open point there with solid straight over it and straight under it, within the gap or just past it
    const [y0, y1] = GAPS[name].map((y) => Math.round((lo[1] + y - O[1]) / s)), ins = (i, j, k) => out[at(i, j, k)] < 128, gap = [];
    for (let k = 0; k < D[2]; k++) for (let i = 0; i < D[0]; i++) for (let j = y0; j <= y1; j++) { if (ins(i, j, k)) continue; let up = false, down = false; for (let q = j + 1; q <= y1 + 2; q++) up ||= ins(i, q, k); for (let q = j - 1; q >= y0 - 2; q--) down ||= ins(i, q, k); if (up && down) gap.push([i, j, k]); }
    const G = new Set(gap.map((q) => at(...q))), edge = (i, j, k, want) => { let d = 9; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) for (let c = -3; c <= 3; c++) { const w = at(i + a, j + b, k + c), open = out[w] >= 128 && !G.has(w); if (open === want) d = Math.min(d, Math.hypot(a, b, c) - 0.5); } return Math.min(1, d / REACH); }, put = [];
    // (how deep it is in the gap is measured from the open air at its ends, never from the bed or the base)
    for (const [i, j, k] of gap) { put.push([at(i, j, k), Math.round(127.5 - 127.5 * edge(i, j, k, true))]); for (const [a, b, c] of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) for (let n = 1; n <= REACH; n++) { const w = at(i + a * n, j + b * n, k + c * n); if (out[w] >= 128 && !G.has(w)) put.push([w, Math.min(out[w], Math.round(127.5 + 127.5 * Math.min(1, (n - 0.5) / REACH)))]); } }
    for (const [w, v] of put) out[w] = G.has(w) ? v : Math.min(out[w], v); solid += gap.length; console.log(name, gap.length, 'points of gap filled');
  }
  if (process.argv[5]) fs.writeFileSync(process.argv[5] + name + '.raw', Buffer.concat([Buffer.from(Int32Array.from(D).buffer), Buffer.from(W.buffer.slice ? new Uint8Array(W.buffer) : W.buffer)]));
  // (packed: each the difference from the one before it, eight steps to a cell are plenty)
  const z = Buffer.alloc(n3); let was = 0; for (let w = 0; w < n3; w++) { const v = Math.round(out[w] / 255 * 30); z[w] = (v - was) & 255; was = v; }
  head[name] = { d: D, o: O.map((v) => +v.toFixed(5)), s: +s.toFixed(6), off, reach: REACH }; runs.push(z); off += n3; console.log(name, D.join('x'), 'cell', (s * 100).toFixed(2), 'of 100; solid', (solid / n3 * 100).toFixed(1) + '%', 'packed', Math.round(zlib.gzipSync(z, { level: 9 }).length / 1024), 'KB');
}
const hj = Buffer.from(JSON.stringify(head)), len = Buffer.alloc(4); len.writeUInt32LE(hj.length); const all = zlib.gzipSync(Buffer.concat([len, hj, ...runs]), { level: 9 }); fs.writeFileSync(OUT, all); console.log('saved', Math.round(all.length / 1024), 'KB', off, 'points');
