// WHAT THE BALL LEFT, AS REAL SHAPES: the shader only draws the cut (cut.js); what a person can stand on, bump into and be shaded
// by is worked out here from the same triangles and the same ball. Plain numbers, no three.js, so the tests read it as it is.
//   clipPart(S, P, ix, from, count, out)   triangles, cut at the ball S { r, x, y, z }: what is inside it is added to `out`, corner by corner
//   faceOf(S, blocks, out)                 THE CUT FACE ITSELF: a cabinet cut open is a shell, and its open end would let a person walk in
//                                          (or a camera look in). The ball's own surface, wherever something solid meets it, in small squares
// A triangle cut by a ball is that triangle and a flat disc, both without a hollow in them; the disc is taken as a many-sided shape
// that lies within WITHIN of the true round.
import { sideOf } from './plan.js?v=5';

export const WITHIN = 0.004;
const DISC = new Map();
function disc(rho) { const n = Math.min(160, Math.max(8, Math.ceil(Math.PI / Math.acos(1 - Math.min(0.9, WITHIN / rho))))); let D = DISC.get(n); if (!D) { D = []; for (let i = 0; i < n; i++) { const a = (i + 0.5) / n * 2 * Math.PI; D.push(Math.cos(a), Math.sin(a)); } D.in = Math.cos(Math.PI / n); DISC.set(n, D); } return D; }
export function clipTriangle(S, t, out) {
  const [ax, ay, az, bx, by, bz, cx, cy, cz] = t, R2 = S.r * S.r, d2 = (x, y, z) => (x - S.x) ** 2 + (y - S.y) ** 2 + (z - S.z) ** 2;
  if (d2(ax, ay, az) <= R2 && d2(bx, by, bz) <= R2 && d2(cx, cy, cz) <= R2) { out.push(...t); return 1; }
  const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-10) return 0; nx /= l; ny /= l; nz /= l;
  const h = (S.x - ax) * nx + (S.y - ay) * ny + (S.z - az) * nz, rr = R2 - h * h; if (rr <= 1e-8) return 0;
  // (two ways across the triangle's plane, the same for every triangle of that plane, so neighbours meet)
  const m = [Math.abs(nx), Math.abs(ny), Math.abs(nz)], k = m.indexOf(Math.min(...m)), e = [0, 0, 0]; e[k] = 1; const s = e[0] * nx + e[1] * ny + e[2] * nz; let px = e[0] - s * nx, py = e[1] - s * ny, pz = e[2] - s * nz; const pl = Math.hypot(px, py, pz); px /= pl; py /= pl; pz /= pl;
  const qx = ny * pz - nz * py, qy = nz * px - nx * pz, qz = nx * py - ny * px, ox = S.x - h * nx, oy = S.y - h * ny, oz = S.z - h * nz, rho = Math.sqrt(rr), D = disc(rho), lim = rho * D.in;
  let poly = []; for (let i = 0; i < 9; i += 3) { const x = t[i] - ox, y = t[i + 1] - oy, z = t[i + 2] - oz; poly.push(x * px + y * py + z * pz, x * qx + y * qy + z * qz); }
  for (let i = 0; i < D.length && poly.length; i += 2) {
    const c = D[i], g = D[i + 1]; let any = false; for (let j = 0; j < poly.length; j += 2) if (poly[j] * c + poly[j + 1] * g > lim) { any = true; break; } if (!any) continue;
    const next = []; for (let j = 0; j < poly.length; j += 2) { const j2 = (j + 2) % poly.length, x0 = poly[j], y0 = poly[j + 1], x1 = poly[j2], y1 = poly[j2 + 1], a = x0 * c + y0 * g - lim, b = x1 * c + y1 * g - lim; if (a <= 0) next.push(x0, y0); if ((a < 0 && b > 0) || (a > 0 && b < 0)) { const w = a / (a - b); next.push(x0 + (x1 - x0) * w, y0 + (y1 - y0) * w); } }
    poly = next;
  }
  const at = (j) => { const u = poly[j], v = poly[j + 1]; return [ox + px * u + qx * v, oy + py * u + qy * v, oz + pz * u + qz * v]; };
  let n = 0; for (let j = 2; j + 3 < poly.length; j += 2) { out.push(...at(0), ...at(j), ...at(j + 2)); n++; } return n;
}
export function clipPart(S, P, ix, from, count, out) { const t = new Array(9); for (let i = from; i < from + count; i += 3) { for (let k = 0; k < 3; k++) { const v = ix[i + k] * 3; t[k * 3] = P[v]; t[k * 3 + 1] = P[v + 1]; t[k * 3 + 2] = P[v + 2]; } clipTriangle(S, t, out); } }

// blocks: [{ box: [x0, y0, z0, x1, y1, z1], has(x, y, z) or nothing (the whole box is solid) }]; from, to: between which heights
export function faceOf(S, blocks, out, { step = 0.1, from = -0.1, to = 8.2 } = {}) {
  const lat = (y) => Math.asin(Math.max(-1, Math.min(1, (y - S.y) / S.r))), a0 = lat(from), rows = Math.ceil((lat(to) - a0) * S.r / step), cols = Math.ceil(2 * Math.PI * S.r / step), da = step / S.r, dz = 2 * Math.PI / cols, on = new Uint8Array(rows * cols), at = (a, b) => [S.x + S.r * Math.cos(a) * Math.cos(b), S.y + S.r * Math.sin(a), S.z + S.r * Math.cos(a) * Math.sin(b)];
  for (const { box: B, has } of blocks) {
    if (sideOf(S, ...B) !== 0) continue;
    const r0 = Math.max(0, Math.floor((lat(B[1]) - a0) / da)), r1 = Math.min(rows - 1, Math.ceil((lat(B[4]) - a0) / da)); if (r1 < r0) continue;
    // (the way round it spans: from its middle, the most any of its corners is off to a side; a box round the ball's own upright, all of it)
    const mid = Math.atan2((B[2] + B[5]) / 2 - S.z, (B[0] + B[3]) / 2 - S.x); let off = 0; for (const x of [B[0], B[3]]) for (const z of [B[2], B[5]]) { const q = Math.atan2(z - S.z, x - S.x) - mid; off = Math.max(off, Math.abs(Math.atan2(Math.sin(q), Math.cos(q)))); }
    if (B[0] < S.x && B[3] > S.x && B[2] < S.z && B[5] > S.z) off = Math.PI; const c0 = Math.floor((mid - off) / dz) - 1, c1 = Math.min(c0 + cols - 1, Math.ceil((mid + off) / dz) + 1);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) { const i = r * cols + ((c % cols) + cols) % cols; if (on[i]) continue; const [x, y, z] = at(a0 + (r + 0.5) * da, (c + 0.5) * dz); if (x > B[0] && x < B[3] && y > B[1] && y < B[4] && z > B[2] && z < B[5] && (!has || has(x, y, z))) on[i] = 1; }
  }
  let n = 0; for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (on[r * cols + c]) { const p = at(a0 + r * da, c * dz), q = at(a0 + r * da, (c + 1) * dz), u = at(a0 + (r + 1) * da, (c + 1) * dz), v = at(a0 + (r + 1) * da, c * dz); out.push(...p, ...v, ...u, ...p, ...u, ...q); n++; }
  return n;
}
// is a point inside a closed shape? how often a line from it, off to one side, goes through the shape's triangles (odd: inside)
export function insideOf(P, ix, from, count) {
  const T = []; for (let i = from; i < from + count; i++) { const v = ix[i] * 3; T.push(P[v], P[v + 1], P[v + 2]); }
  return (x, y, z) => { let odd = false; y += 1.3e-5; z += 2.7e-5; for (let i = 0; i < T.length; i += 9) {
    const y0 = T[i + 1] - y, z0 = T[i + 2] - z, y1 = T[i + 4] - y, z1 = T[i + 5] - z, y2 = T[i + 7] - y, z2 = T[i + 8] - z, a = y1 * z2 - y2 * z1, b = y2 * z0 - y0 * z2, c = y0 * z1 - y1 * z0; if (!((a > 0 && b > 0 && c > 0) || (a < 0 && b < 0 && c < 0))) continue;
    if ((T[i] * a + T[i + 3] * b + T[i + 6] * c) / (a + b + c) > x) odd = !odd;
  } return odd; };
}
