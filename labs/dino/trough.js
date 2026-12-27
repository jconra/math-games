// A STAND-IN TROUGH (Mathozoic Island, slice 5): a hollowed log lying on two short ones, its bark on, the hollow pale. Loaded only when a page first puts one down (taming.js).
// Along x: 1.7 m long, its rim half a metre up; the berries lie 0.12 under the rim (taming.js DRAW.rim). One mesh, one drawing of 256 by 256.
import * as THREE from 'three';
import { hash01 } from './driver.js?v=10';
export const TROUGH = { long: 1.7, r: 0.3, rim: 0.5, wall: 0.055, deep: 0.2 };
function skin() {
  // (left half: bark, its furrows running along the log; right half: hewn wood, the cut of a tool across the grain)
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#4a3b2d'; g.fillRect(0, 0, 128, S); g.fillStyle = '#a3804f'; g.fillRect(128, 0, 128, S);
  for (let i = 0; i < 520; i++) { const x = hash01(i, 1, 1) * 128, y = hash01(i, 2, 1) * S, w = 14 + 40 * hash01(i, 3, 1), v = hash01(i, 4, 1); g.fillStyle = v < 0.55 ? `rgba(24,17,11,${0.18 + 0.3 * v})` : `rgba(140,116,88,${0.1 + 0.2 * v})`; g.fillRect(Math.min(x, 128 - w), y, Math.min(w, 128), 1 + 2.4 * hash01(i, 5, 1)); }
  for (let i = 0; i < 420; i++) { const x = 128 + hash01(i, 6, 1) * 128, y = hash01(i, 7, 1) * S, w = 20 + 60 * hash01(i, 8, 1), v = hash01(i, 9, 1); g.fillStyle = v < 0.5 ? `rgba(92,62,33,${0.12 + 0.2 * v})` : `rgba(214,180,128,${0.1 + 0.16 * v})`; g.fillRect(Math.max(128, Math.min(x, S - w)), y, w, 1 + 1.5 * hash01(i, 10, 1)); }
  for (let i = 0; i < 26; i++) { const x = 130 + hash01(i, 11, 1) * 112, y = hash01(i, 12, 1) * S; g.strokeStyle = 'rgba(80,52,28,0.35)'; g.lineWidth = 2; g.beginPath(); g.arc(x, y, 9, 0.4, 2.2); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
export function makeTrough() {
  const P = [], U = [], C = [], I = [], { long, r, rim, wall, deep } = TROUGH, cy = rim - r * 0.42, n = 16, m = 8;
  const v = (x, y, z, u, w, shade = 1) => { P.push(x, y, z); U.push(u, w); C.push(shade, shade, shade); return P.length / 3 - 1; }, quad = (a, b, c, d) => I.push(a, b, c, a, c, d);
  // (a strip of rows of points, each row the next one along)
  const sheet = (rows, flip) => { for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j + 1 < rows[i].length; j++) { const q = [rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]]; flip ? quad(q[3], q[2], q[1], q[0]) : quad(...q); } };
  const open = Math.asin(0.42), wob = (i, j) => 1 + 0.05 * (hash01(i, j, 21) - 0.5) + 0.05 * Math.sin(i * 0.9 + j * 0.5), at = (i, j, k) => { const a = Math.PI - (-open) + (-Math.PI - 2 * open) * (j / n) * 1, rr = r * wob(i, j) * k; return [Math.cos(a) * rr, -Math.sin(a - Math.PI) * 0 + Math.sin(a) * rr]; };
  // outside: from one rim round underneath to the other (angles from open past the bottom)
  const ang = (j) => open - (Math.PI + 2 * open) * (j / n), out = [], X = (i) => (i / m - 0.5) * long; void at;
  for (let i = 0; i <= m; i++) { const row = []; for (let j = 0; j <= n; j++) { const a = ang(j), rr = r * wob(i, j); row.push(v(X(i) + (i === 0 || i === m ? 0.03 * (hash01(i, j, 5) - 0.5) : 0), cy + Math.sin(a) * rr, Math.cos(a) * rr, 0.02 + 0.46 * (i / m), j / n * 1.6, 0.72 + 0.28 * Math.max(0, Math.sin(a) + 0.6))); } out.push(row); } sheet(out, false);
  // the hollow: shallower than the log, its ends closed
  const inX = (i) => (i / m - 0.5) * (long - 0.34), ins = []; for (let i = 0; i <= m; i++) { const row = []; for (let j = 0; j <= n; j++) { const s = j / n * 2 - 1, d = (1 - s * s) ** 0.6 * deep * Math.min(1, Math.min(i, m - i) * 0.75), w = r * Math.cos(open) - wall; row.push(v(inX(i), rim - 0.004 - d, -s * w, 0.52 + 0.46 * (i / m), j / n, 0.95 - 0.5 * d / deep)); } ins.push(row); } sheet(ins, false);
  // the rim between them, and the two sawn ends
  const top = rim - 0.004, zo = r * Math.cos(open), zi = zo - wall, lx = long / 2, li = (long - 0.34) / 2; for (const s of [1, -1]) { const a = v(-lx, top, s * zo, 0.55, 0), b = v(lx, top, s * zo, 0.95, 0), c = v(lx, top, s * zi, 0.95, 0.06), d = v(-lx, top, s * zi, 0.55, 0.06); s > 0 ? quad(a, b, c, d) : quad(d, c, b, a); const e = v(s * li, top, -zi, 0.55, 0.2), f = v(s * li, top, zi, 0.9, 0.2), g = v(s * lx, top, zi, 0.9, 0.34), h = v(s * lx, top, -zi, 0.55, 0.34); s > 0 ? quad(e, f, g, h) : quad(h, g, f, e); }
  for (const s of [1, -1]) { const mid = v(s * lx, cy - 0.03, 0, 0.75, 0.5, 0.9), ring = []; for (let j = 0; j <= n; j++) { const a = ang(j); ring.push(v(s * lx, cy + Math.sin(a) * r * wob(s > 0 ? m : 0, j), Math.cos(a) * r * wob(s > 0 ? m : 0, j), 0.75 + 0.2 * Math.cos(a), 0.5 + 0.2 * Math.sin(a), 0.62)); } for (let j = 0; j < n; j++) s > 0 ? I.push(mid, ring[j + 1], ring[j]) : I.push(mid, ring[j], ring[j + 1]); I.push(...(s > 0 ? [mid, ring[0], ring[n]] : [mid, ring[n], ring[0]])); }
  // the two logs it lies on, across it, half in the ground
  for (const x of [-0.52, 0.5]) { const R = 0.13, h = 0.42, y = cy - r - 0.02, a0 = [], b0 = []; for (let j = 0; j <= 9; j++) { const a = j / 9 * 2 * Math.PI; a0.push(v(x + Math.cos(a) * R, y + Math.sin(a) * R, -h, 0.02, j / 9, 0.75)); b0.push(v(x + Math.cos(a) * R * 0.94, y + Math.sin(a) * R * 0.94, h, 0.4, j / 9, 0.75)); } for (let j = 0; j < 9; j++) quad(a0[j], a0[j + 1], b0[j + 1], b0[j]); const e = v(x, y, h, 0.75, 0.5, 0.8), f = v(x, y, -h, 0.75, 0.5, 0.8); for (let j = 0; j < 9; j++) { I.push(e, b0[j], b0[j + 1]); I.push(f, a0[j + 1], a0[j]); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: skin(), vertexColors: true, roughness: 0.93, side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; o.name = 'trough'; return o;
}
