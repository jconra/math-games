// THE LAB'S OWN PARTS, drawn with the station kit's own tools and surfaces (kit/piece.js, kit/materials.js SURF), for what
// the kit has no piece for: a capacitor, a fabricator, a pump, a low console, a big wall screen, shelving, a wall panel a
// metre wide; the building's outside (skin, corner posts, roof) and what is under its floor. Added to the kit's catalogue
// for this page only (as the Kit Lab adds the stasis pod); nothing in pi-nebula/ knows of them.
// How a part looks where the sphere cuts it (cut.js): a box is a shell with a hollow inside; `solid(g)` marks one that is
// solid right through (concrete).
import * as THREE from 'three';
import { PIECES } from '../../pi-nebula/kit/catalog.js';
import { wallPanel, trim } from '../../pi-nebula/kit/shell.js';
import { circle, line, bend, rrect, rectLoop, MeshData, fixWinding } from '../../pi-nebula/kit/geo.js';
import { SCREEN_RECT } from '../../pi-nebula/kit/tex.js';
import { column, COPPER, CERAMIC } from './machines.js?v=2';
import { sides } from './shapes.js?v=1';
import { SIGNS } from './words.js?v=1';

const PI = Math.PI;
export const CONCRETE = { c: '#86847e', r: 0.95, m: 0, w: 0.9 };
const STEEL = { c: '#6d7278', r: 0.45, m: 0.6, w: 0.7 }, SKIN = { c: '#a9abaa', r: 0.62, m: 0.05, w: 0.25 }, SKIN2 = { c: '#8b8f93', r: 0.6, m: 0.1, w: 0.25 }, ROOFING = { c: '#74777a', r: 0.85, m: 0, w: 0.2 };
const WADDING = { c: '#8f8266', r: 0.95, m: 0, w: 0.3 }, PIPE_A = { c: '#b9632c', r: 0.45, m: 0.2, w: 0.6 }, PIPE_B = { c: '#4d7f96', r: 0.45, m: 0.2, w: 0.6 };
const BIG = { r: 0, cell: 9, loops: [] };
export const solid = (g) => { g.userData.cut = 'solid'; return g; };

// a pipe with a real wall: outside, inside and (at both ends) the ring between, along x or z or y from a to b
export function tube(p, surf, r, t, axis, a, b, at, seg = 16) {
  seg = sides(r, seg);
  const m = new MeshData(), put3 = (u, c, s, rr) => (axis === 'x' ? [u, at[0] + c * rr, at[1] + s * rr] : axis === 'z' ? [at[0] + c * rr, at[1] + s * rr, u] : [at[0] + c * rr, u, at[1] + s * rr]);
  const n3 = (c, s, k) => (axis === 'x' ? [0, c * k, s * k] : axis === 'z' ? [c * k, s * k, 0] : [c * k, 0, s * k]), n = Math.max(1, Math.ceil((b - a) / 1));
  for (const [rr, k] of [[r, 1], [r - t, -1]]) {
    const base = m.count;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= seg; i++) { const q = i / seg * PI * 2, c = Math.cos(q), s = Math.sin(q); m.v(...put3(a + (b - a) * j / n, c, s, rr), ...n3(c, s, k)); }
    const cross = axis === 'x' ? 1 : -1;
    for (let j = 0; j < n; j++) for (let i = 0; i < seg; i++) { const v = base + j * (seg + 1) + i, w = v + seg + 1; if (k * cross > 0) m.quad(v, v + 1, w + 1, w); else m.quad(v, w, w + 1, v + 1); }
  }
  // (each side wound to face the way its normals point, one side at a time: fixWinding takes a vote over the whole)
  const g = m.geometry(), ix = g.index.array, P = g.attributes.position, N = g.attributes.normal, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), V = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) { A.fromBufferAttribute(P, ix[i]); B.fromBufferAttribute(P, ix[i + 1]).sub(A); C.fromBufferAttribute(P, ix[i + 2]).sub(A); V.fromBufferAttribute(N, ix[i]); if (B.cross(C).dot(V) < 0) { const q = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = q; } }
  g.userData.cut = 'pipe'; return p.add('solid', g, surf);
}

// ── the rooms' things ──
// one capacitor of the bank: a tall can on a plinth, two ceramic posts with copper rings on it, a copper bar joining it to
// the next (1.2 m apart), a charge light and a gauge strip on its front. Its back at z = 0
function capacitor(p) {
  p.slab('black', -0.52, 0.52, 0, 0.16, 0.02, 0.98, { r: 0.012 });
  p.slab('white', -0.48, 0.48, 0.16, 1.62, 0.06, 0.94, { r: 0.03, seg: 2, cell: 0.6 });
  // (two straps round it, each four thin bars: one box through the middle would show as a shelf where the ball cuts it)
  for (const y of [0.42, 1.36]) { for (const s of [-1, 1]) p.slab('black', s > 0 ? 0.475 : -0.5, s > 0 ? 0.5 : -0.475, y - 0.035, y + 0.035, 0.04, 0.96, { r: 0.006, cell: 1 }); for (const [a, b] of [[0.04, 0.065], [0.935, 0.96]]) p.slab('black', -0.475, 0.475, y - 0.035, y + 0.035, a, b, { r: 0.006, cell: 1 }); }
  p.slab('dark', -0.2, 0.2, 0.55, 1.24, 0.94, 0.96, { r: 0.006 });
  for (let i = 0; i < 7; i++) p.glowSlab(i < 6 ? 'blue' : 'soft', -0.13, 0.13, 0.61 + i * 0.09, 0.66 + i * 0.09, 0.96, 0.966);
  p.slab('yellow', -0.48, 0.48, 0.2, 0.3, 0.94, 0.946, { r: 0.002, cell: 1 });
  p.slab('gun', -0.42, 0.42, 1.62, 1.7, 0.12, 0.88, { r: 0.012 });
  for (const x of [-0.2, 0.2]) for (const z of [0.3, 0.7]) { p.cyl(COPPER, 0.15, 1.16, [x, 0.84, z], null, 18); p.cyl('black', 0.16, 0.08, [x, 0.27, z], null, 18); p.cyl('black', 0.16, 0.08, [x, 1.42, z], null, 18); }   // (wound inside: seen only where the ball cuts one open)
  for (const z of [0.3, 0.7]) {
    p.lathe(CERAMIC, [[0.001, 1.7], [0.1, 1.7], [0.1, 1.73], [0.06, 1.75], [0.1, 1.79], [0.06, 1.82], [0.1, 1.86], [0.06, 1.89], [0.09, 1.93], [0.05, 1.97], [0.05, 2.0], [0.001, 2.0]], 18, [0, 0, z]);
    p.cyl(COPPER, 0.07, 0.05, [0, 2.02, z], null, 18);
    p.slab(COPPER, -0.6, 0.6, 2.045, 2.075, z - 0.045, z + 0.045, { r: 0.004, cell: 1 });
  }
  p.light([0, 0.95, 1.15], 0.35, [0.35, 0.65, 1], [0, 0, 1], 3);
}
// the capacitor room's end of the machine's power: three copper bars up from the bank's own and through the wall behind it.
// Its back at z = 0 (the panel's face), the bank's bars at z = 0.38 and 2.06 m up
function gland(p) {
  p.slab('black', -0.62, 0.62, 2.28, 2.5, 0, 0.12, { r: 0.02 }); p.slab('yellow', -0.58, 0.58, 2.3, 2.33, 0.12, 0.126, { r: 0.002 });
  for (const x of [-0.24, 0, 0.24]) { p.slab(COPPER, x - 0.03, x + 0.03, 2.07, 2.43, 0.33, 0.43, { r: 0.008 }); p.slab(COPPER, x - 0.03, x + 0.03, 2.35, 2.43, 0.1, 0.43, { r: 0.008 }); p.cyl(CERAMIC, 0.07, 0.1, [x, 2.39, 0.15], [PI / 2, 0, 0], 14); }
}
// a fabricator: a cabinet 2.2 m wide with a glass-fronted chamber; inside, a bed, a head on its rail, and a half-made part
// under a line of light; screens and buttons beside it, a rack of feed drums below. Its back at z = 0
function fabricator(p) {
  const o = { r: 0.014, cell: 0.7 }, D = 1.12;
  p.slab('black', -1.08, 1.08, 0, 0.12, 0.03, D - 0.06, { r: 0.01, cell: 1 });
  p.slab('white', -1.1, 1.1, 0.12, 0.82, 0, D, o);                                          // the base
  p.slab('white2', -1.1, 1.1, 1.98, 2.3, 0, D, o);                                          // the head
  p.slab('white', -1.1, -0.98, 0.82, 1.98, 0, D, o); p.slab('white', 0.5, 1.1, 0.82, 1.98, 0, D, o); p.slab('dark', -0.98, 0.5, 0.82, 1.98, 0, 0.08, o);
  p.slab('gun', -0.94, 0.46, 0.84, 0.9, 0.12, D - 0.12, { r: 0.008, cell: 0.7 });             // the bed
  for (const x of [-0.7, 0.1, 0.75]) { p.cyl('gun', 0.17, 0.5, [x, 0.42, 0.5], [0, 0, PI / 2], 16); p.cyl('orange', 0.175, 0.08, [x, 0.42, 0.5], [0, 0, PI / 2], 16); } p.slab('gun', -0.9, 0.9, 2.06, 2.18, 0.25, 0.7, { r: 0 }); p.cyl(COPPER, 0.03, 1.9, [0, 0.66, 0.3], [0, 0, PI / 2], 8);   // (its works, seen only where the ball cuts one open)
  p.sweep('black', rrect(0.06, 0.08, 0.012, 2, 0.02, 0), rectLoop(1.42, 1.1, 0.08, { cx: -0.24, cy: 1.4, z: D }), { closed: true });
  p.glass(1.42, 1.1, [-0.24, 1.4, D - 0.02]);
  for (const x of [-0.9, 0.42]) p.slab('rail', x - 0.025, x + 0.025, 0.9, 1.94, 0.3, 0.36, { r: 0.006 });   // the head's two posts, its rail, the head
  p.slab('rail', -0.9, 0.42, 1.55, 1.61, 0.29, 0.37, { r: 0.006 }); p.slab('orange', -0.44, -0.16, 1.47, 1.7, 0.36, 0.6, { r: 0.02 }); p.cyl('chrome', 0.03, 0.16, [-0.3, 1.4, 0.5], null, 12);
  p.glowSlab('blue', -0.306, -0.294, 1.12, 1.33, 0.494, 0.506);
  // the part being made: a ribbed collar, more of it done at one side
  p.lathe('chrome', [[0.12, 0.9], [0.27, 0.9], [0.27, 0.96], [0.22, 0.98], [0.22, 1.06], [0.26, 1.08], [0.26, 1.12], [0.12, 1.12]], 26, [-0.3, 0, 0.55]);
  p.glowSlab('soft', -0.9, 0.42, 1.955, 1.965, 0.25, 0.8); p.light([-0.24, 1.8, 0.6], 1.6, [0.95, 0.98, 1], [0, -0.7, 0.7], 5);
  p.slab('black', 0.57, 1.03, 1.44, 1.78, D, D + 0.02, { r: 0.008 }); p.screen(SCREEN_RECT.status, 0.42, 0.25, [0.8, 1.61, D + 0.0215], null, 1.15);
  p.slab('dark', 0.57, 1.03, 1.08, 1.36, D, D + 0.015, { r: 0.006 });
  for (let i = 0; i < 8; i++) p.glowSlab(['green', 'soft', 'amber', 'soft', 'soft', 'blue', 'soft', 'orange'][i], 0.62 + (i % 4) * 0.1, 0.67 + (i % 4) * 0.1, 1.15 + (i >> 2) * 0.1, 1.2 + (i >> 2) * 0.1, D + 0.015, D + 0.021);
  p.slab('dark', -0.98, 0.98, 0.24, 0.72, D - 0.02, D + 0.004, { r: 0.006, cell: 0.8 });
  for (let i = 0; i < 5; i++) { p.cyl(['orange', 'white2', 'grey', 'yellow', 'white2'][i], 0.15, 0.1, [-0.76 + i * 0.38, 0.48, D + 0.03], [PI / 2, 0, 0], 20); p.cyl('black', 0.05, 0.12, [-0.76 + i * 0.38, 0.48, D + 0.03], [PI / 2, 0, 0], 12); }
  p.slab('band', -1.1, 1.1, 2.1, 2.18, D, D + 0.006, { r: 0.003, cell: 1 });
  p.light([0.8, 1.6, D + 0.3], 0.35, [0.4, 0.7, 1], [0, 0, 1], 2.5);
}
// two pumps on a skid, a pipe up from each into a header along the wall. Its back at z = 0
function pump(p) {
  p.slab('gun', -1.1, 1.1, 0, 0.12, 0.05, 1.15, { r: 0.012, cell: 0.8 }); p.slab('yellow', -1.1, 1.1, 0.03, 0.09, 1.15, 1.156, { r: 0.002, cell: 1 });
  for (const x of [-0.55, 0.55]) {
    p.cyl('orange', 0.24, 0.62, [x, 0.42, 0.72], [PI / 2, 0, 0], 24); p.cyl('black', 0.26, 0.06, [x, 0.42, 0.46], [PI / 2, 0, 0], 24); p.cyl('black', 0.2, 0.07, [x, 0.42, 1.05], [PI / 2, 0, 0], 20);
    p.slab('black', x - 0.2, x + 0.2, 0.12, 0.24, 0.5, 0.95, { r: 0.01 }); p.lathe('grey', [[0.001, 0.12], [0.3, 0.12], [0.3, 0.5], [0.2, 0.62], [0.11, 0.66], [0.11, 0.8], [0.001, 0.8]], 24, [x, 0, 0.32]);
    p.sweep('white2', circle(0.085, 16), line([x, 0.78, 0.32], [x, 2.25, 0.32], [0, 0, 1], 0.5)); p.cyl('black', 0.12, 0.05, [x, 0.86, 0.32], null, 18); p.cyl('black', 0.12, 0.05, [x, 1.9, 0.32], null, 18);
    p.cyl('dark', 0.07, 0.05, [x, 1.4, 0.42], [PI / 2, 0, 0], 16); p.cyl('white2', 0.055, 0.052, [x, 1.4, 0.424], [PI / 2, 0, 0], 16);
  }
  p.sweep('white2', circle(0.14, 18), line([-1.4, 2.32, 0.32], [1.4, 2.32, 0.32], [0, 1, 0], 0.6), { caps: true });
  for (const x of [-1.2, 0, 1.2]) p.slab('black', x - 0.03, x + 0.03, 2.14, 2.5, 0.0, 0.48, { r: 0.008 });
}
// a low console under a window: a cabinet, a sloped top of screens and buttons that stays under the glass. Its back at z = 0
function lowConsole(p) {
  const hl = 1.35;
  p.slab('white', -hl, hl, 0.1, 0.66, 0.02, 0.4, { r: 0.012, cell: 0.7 }); p.slab('black', -hl + 0.03, hl - 0.03, 0, 0.1, 0.04, 0.36, { r: 0.01, cell: 1 });
  for (const s of [-1, 1]) p.slab('white2', s * hl - 0.03, s * hl + 0.03, 0, 0.712, 0, 0.62, { r: 0.012 });
  p.slab('black', -hl, hl, 0.66, 0.7, 0.02, 0.66, { r: 0.008, cell: 0.8 });
  const tilt = -1.05, c = Math.cos(tilt), s = Math.sin(tilt), at = (y, z) => [0.8 + y * c - z * s, 0.32 + y * s + z * c];
  p.box('black', [2 * hl - 0.08, 0.56, 0.05], [0, 0.8, 0.32], [tilt, 0, 0], { r: 0.012, cell: 0.8 });
  for (const [x, r] of [[-0.85, 'status'], [0, 'radar'], [0.85, 'terminal']]) { const [y, z] = at(0.07, 0.027); p.screen(SCREEN_RECT[r], 0.66, 0.33, [x, y, z], [tilt, 0, 0], 1.1); }
  for (let i = 0; i < 18; i++) { if (i % 7 === 3) continue; const [y, z] = at(-0.2, 0.03), g = new THREE.BoxGeometry(0.055, 0.035, 0.012); g.rotateX(tilt); g.translate(-1.13 + i * 0.133, y, z); p.add('glow', g, ['soft', 'green', 'soft', 'amber', 'blue', 'soft', 'red'][(i * 5) % 7]); }
  p.light([0, 1.05, 0.6], 0.5, [0.45, 0.72, 1], [0, 0.4, 0.9], 3);
}
// the control room's window, an edge piece 4 m wide, drawn once from each side: the kit's own window is low and narrow for
// looking up at a machine 7 m tall, so this one goes from under the hand to the cornice, in the same dark rounded frame
function bigWindow(p) {
  const X = 1.72, y0 = 0.98, y1 = 2.62, o = { r: 0.014, cell: 0.5 }, z0 = 0.07, z1 = 0.22;
  for (const s of [-1, 1]) { const a = s > 0 ? X : -1.99, b = s > 0 ? 1.99 : -X; p.slab('white', a, b, 0.15, 1.2, z0, z1, o); p.slab('band', a, b, 1.215, 1.585, z0, z1 - 0.012, o); p.slab('white', a, b, 1.6, 3, z0, z1, o); p.slab('dark', s > 0 ? X : -2, s > 0 ? 2 : -X, 0, 3, 0.03, z0, { r: 0, cell: 1 }); }
  for (const x of [-0.86, 0.86]) { p.slab('white', x - 0.85, x + 0.85, 0.15, y0 - 0.02, z0, z1, o); p.slab('white', x - 0.85, x + 0.85, y1 + 0.02, 3, z0, z1, o); }
  p.slab('dark', -X, X, 0, y0, 0.03, z0, { r: 0, cell: 1 }); p.slab('dark', -X, X, y1, 3, 0.03, z0, { r: 0, cell: 1 });
  p.sweep('black', rrect(0.13, 0.3, 0.03, 3, 0, 0), rectLoop(2 * X, y1 - y0, 0.26, { cx: 0, cy: (y0 + y1) / 2, z: 0.13 }), { closed: true });
  p.slab('black', -1.5, 1.5, y0 - 0.12, y0 - 0.05, 0.2, 0.36, { r: 0.02 }); p.glowSlab('strip', -1.4, 1.4, y0 - 0.128, y0 - 0.12, 0.26, 0.3);
  p.glass(2 * X, y1 - y0, [0, (y0 + y1) / 2, 0.02]);
}
// a wall screen 4.2 m wide: the experiment's page in the middle, two readouts either side. Its back at z = 0 (on the panels)
function bigScreen(p) {
  p.slab('black', -2.16, 2.16, 0.92, 2.36, 0, 0.12, { r: 0.02, cell: 0.8 }); p.slab('white2', -2.22, 2.22, 0.86, 0.92, 0, 0.16, { r: 0.012, cell: 0.8 });
  p.screen(SCREEN_RECT.radar, 2.0, 1.32, [0, 1.64, 0.1215], null, 1.25);
  for (const s of [-1, 1]) { p.screen(SCREEN_RECT.status, 1.0, 0.63, [s * 1.56, 1.985, 0.1215], null, 1.15); p.screen(SCREEN_RECT[s < 0 ? 'terminal' : 'math'], 1.0, 0.63, [s * 1.56, 1.295, 0.1215], null, 1.15); }
  for (const x of [-1.4, 0, 1.4]) p.light([x, 1.6, 0.5], 1.0, [0.4, 0.68, 1], [0, 0, 1], 5);
}
// shelving 2.8 m long, 2.3 m high, with cases and totes on it. Its middle at z = 0
function shelf(p) {
  const L = 1.4, D = 0.32;
  for (const x of [-L, 0, L]) for (const z of [-D, D]) p.slab('gun', x - 0.025, x + 0.025, 0, 2.3, z - 0.025, z + 0.025, { r: 0.005, cell: 1 });
  for (const y of [0.18, 0.85, 1.5, 2.12]) p.slab('grey', -L - 0.02, L + 0.02, y, y + 0.045, -D - 0.02, D + 0.02, { r: 0.006, cell: 0.8 });
  const box = [['white2', -1.25, 0.5, 0.4], ['orange', -0.62, 0.45, 0.3], ['dark', 0.12, 0.55, 0.42], ['white2', 0.75, 0.52, 0.34]];
  [0.225, 0.895, 1.545].forEach((y, k) => box.forEach(([sf, x, w, h], i) => { if ((i + k) % 4 === 3) return; const xx = x + (k % 2) * 0.05; p.slab(box[(i + k) % 4][0], xx, xx + w, y, y + h * (k === 2 ? 0.9 : 1), -0.26, 0.24, { r: 0.012, cell: 1 }); p.slab('black', xx + 0.12, xx + w - 0.12, y + 0.1, y + 0.14, 0.24, 0.25, { r: 0.003 }); }));
}
// four fat cables down a wall and out across the floor toward the machine. Its back at z = 0 (the panel's face)
function conduit(p) {
  for (let i = 0; i < 4; i++) {
    const x = -0.36 + i * 0.24, r = 0.055, R = 0.28, z = 0.1;
    const path = [...line([x, 2.9, z], [x, R + r, z], [0, 0, 1], 0.4), ...bend([x, R + r, z + R], R, [0, 0, -1], [0, -1, 0], 0, PI / 2, 8).slice(1), ...line([x, r, z + R], [x, r, 2.0], [0, 1, 0], 0.4).slice(1)];
    let y = null; for (let k = 0; k < path.length; k++) { const a = path[Math.max(0, k - 1)].p, b = path[Math.min(path.length - 1, k + 1)].p, t = b.clone().sub(a).normalize(); y = new THREE.Vector3(1, 0, 0); path[k].y = y; path[k].x = new THREE.Vector3().crossVectors(y, t); }
    p.sweep(i === 1 ? 'orange' : 'cable', circle(r, 12), path, { caps: true });
  }
  for (const y of [0.9, 1.7, 2.5]) p.slab('black', -0.5, 0.5, y - 0.04, y + 0.04, 0, 0.18, { r: 0.01 });
  p.slab('black', -0.5, 0.5, 0, 0.13, 1.1, 1.2, { r: 0.01 });
}

// ── the outside ──
// a wall panel facing out (an edge piece, 2 m wide): 'low' from the ground to the low roof's edge, 'tall' for the machine
// room's upper half. Its inside is the kit's own wall; between the two is the wall's hollow
function skin(p, v) {
  const y0 = v === 'tall' ? 3.95 : 0, top = v === 'tall' ? 8.12 : 4.12, g = 0.012, o = { r: 0.01, cell: 1, loops: [] }, z0 = 0.05, z1 = 0.19;
  if (v !== 'tall') p.slab(CONCRETE, -1, 1, -0.3, 0.34, 0.03, z1 + 0.02, o);
  const a = v === 'tall' ? y0 : 0.34, rows = v === 'tall' ? [[a, 5.3], [5.3, 6.65], [6.95, top - 0.1]] : [[a, 1.55], [1.85, 3.1], [3.1, top - 0.1]];
  for (const [b0, b1] of rows) p.slab(SKIN, -1 + g, 1 - g, b0 + g, b1 - g, z0, z1, { ...o, skip: ['-z'] });
  const [d0, d1] = v === 'tall' ? [6.65, 6.95] : [1.55, 1.85]; p.slab('band', -1, 1, d0, d1, z0, z1 - 0.03, { ...o, skip: ['-z'] });
  p.slab('dark', -1, 1, a, top - 0.1, 0.02, z0, { r: 0, cell: 1, loops: [] });
  p.slab(SKIN2, -1, 1, top - 0.1, top, -0.12, z1 + 0.05, o);
}
function post(p, v) { const y0 = v === 'tall' ? 3.95 : -0.3, top = v === 'tall' ? 8.14 : 4.14; p.slab(SKIN2, -0.24, 0.24, y0, top, -0.24, 0.24, { r: 0.02, cell: 1, loops: [] }); }
// the middle of an inside wall, between the backs of its two rooms' panels (each room's wall brings its half): wadding, so a
// wall cut through is panel, wadding, panel, with nothing to see between. 'over': only what is above the ceiling, to the roof
function core(p, v) {
  const [kind, wide, tall] = v.split(' '), w = +wide / 2, top = tall ? 7.38 : 3.7;
  solid(p.slab(WADDING, -w, w, kind === 'over' ? 3 : 0, top, -0.001, 0.031, { r: 0, cell: 1.5, loops: [] }));
}
// a cell of roof: over the ceiling a thin lid; a steel joist; the roof itself, a thick shell with a skin on it
function roof(p, v) {
  const h = v === 'tall' ? 4 : 0, lid = v === 'tall' ? 7.36 : 3.13;
  p.slab('dark', -1, 1, lid, lid + 0.025, -1, 1, BIG);
  const y0 = (v === 'tall' ? 7.42 : 3.2), y1 = 3.7 + h, J = -0.4;                // (the joist stands off the middle: a ball 13 m round would lie along it)
  p.slab(STEEL, -1, 1, y0, y0 + 0.03, J - 0.09, J + 0.09, BIG); p.slab(STEEL, -1, 1, y0 + 0.03, y1 - 0.03, J - 0.012, J + 0.012, BIG); p.slab(STEEL, -1, 1, y1 - 0.03, y1, J - 0.09, J + 0.09, BIG);
  p.slab('grey', -1, 1, 3.7 + h, 3.96 + h, -1, 1, BIG);
  p.slab(ROOFING, -0.995, 0.995, 3.96 + h, 4 + h, -0.995, 0.995, { ...BIG, cell: 1 });
  if (v === 'duct') tube(p, 'grey', 0.2, 0.012, 'x', -1, 1, [3.44, 0.55], 20);
}
// THINGS ON THE ROOF: an air unit, a tank on legs, a stair hut, a run of duct, a mast with
// a dish; each stands on the low roof (y = 4) but the mast and the vents, on the tall one (y = 8)
function top(p, v) {
  if (v === 'air') {
    const y = 4.12; p.slab('black', -1.35, 1.35, 4, y, -0.95, 0.95, { r: 0.01, cell: 1 }); p.slab('white2', -1.3, 1.3, y, y + 1.5, -0.9, 0.9, { r: 0.03, cell: 0.8 }); p.slab('grey', -1.32, 1.32, y + 1.02, y + 1.12, 0.9, 0.915, { r: 0.003, cell: 1 });
    for (const x of [-0.62, 0.62]) { tube(p, 'dark', 0.5, 0.03, 'y', y + 1.5, y + 1.72, [x, 0], 28); p.cyl('gun', 0.11, 0.5, [x, y + 1.42, 0], null, 14); for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2; p.box('grey', [0.4, 0.015, 0.13], [x + Math.cos(a) * 0.27, y + 1.6, Math.sin(a) * 0.27], [0.45, -a, 0], { r: 0, cell: 1 }); } }
    for (let i = 0; i < 7; i++) p.slab('dark', -1.15, 1.15, y + 0.16 + i * 0.11, y + 0.21 + i * 0.11, 0.9, 0.93, { r: 0, cell: 1 });
    for (const x of [-0.7, 0.55]) p.cyl(COPPER, 0.2, 0.9, [x, y + 0.6, -0.1], null, 18); tube(p, 'cable', 0.05, 0.01, 'x', -1.1, 1.1, [y + 0.3, 0.45], 10);   // (inside it)
  } else if (v === 'tank') {
    for (const s of [-1, 1]) for (const t of [-1, 1]) p.slab('gun', s * 0.75 - 0.05, s * 0.75 + 0.05, 4, 4.75, t * 0.75 - 0.05, t * 0.75 + 0.05, { r: 0.006, cell: 1 });
    tube(p, 'white2', 1.15, 0.05, 'y', 4.75, 7.1, [0, 0], 40); for (const y of [5.1, 6.7]) tube(p, 'black', 1.17, 0.03, 'y', y, y + 0.09, [0, 0], 40); tube(p, 'band', 1.156, 0.015, 'y', 5.75, 6.05, [0, 0], 40);
    p.lathe('white2', [[0.001, 4.7], [1.15, 4.7], [1.15, 4.76], [0.001, 4.76]], 40); p.lathe('white2', [[0.001, 7.08], [1.15, 7.08], [1.13, 7.14], [0.7, 7.34], [0.001, 7.42]], 40);
    p.lathe({ c: '#2f6f8c', r: 0.12, m: 0, w: 0 }, [[0.001, 4.77], [1.09, 4.77], [1.09, 6.3], [0.001, 6.3]], 40); tube(p, PIPE_B, 0.09, 0.015, 'y', 4, 4.72, [0.35, 0.35], 14);   // (the water in it)
  } else if (v === 'hut') {
    p.slab(SKIN, -1.5, 1.5, 4, 6.6, -1.4, 1.4, { r: 0.02, cell: 1 }); p.slab(SKIN2, -1.62, 1.62, 6.6, 6.76, -1.52, 1.52, { r: 0.015, cell: 1 }); for (const s of [-1, 1]) { p.slab('band', -1.51, 1.51, 5.55, 5.8, s > 0 ? 1.4 : -1.41, s > 0 ? 1.41 : -1.4, { r: 0.002, cell: 1 }); p.slab('band', s > 0 ? 1.5 : -1.51, s > 0 ? 1.51 : -1.5, 5.55, 5.8, -1.4, 1.4, { r: 0.002, cell: 1 }); }
    p.slab('black', -0.55, 0.55, 4.05, 6.2, 1.4, 1.43, { r: 0.006, cell: 1 }); p.slab('white2', -0.47, 0.47, 4.08, 6.12, 1.42, 1.45, { r: 0.006, cell: 1 });
    for (let i = 0; i < 7; i++) p.slab('grey', -1.1 + i * 0.3, -0.8 + i * 0.3, 4.05 + i * 0.3, 4.1 + i * 0.3, -1.1, 0.2, { r: 0, cell: 1 });   // (its stairs)
  } else if (v === 'duct') {
    tube(p, 'grey', 0.36, 0.02, 'x', -2, 2, [4.75, 0], 26); for (const x of [-1.95, -0.65, 0.65, 1.95]) tube(p, 'dark', 0.39, 0.03, 'x', x - 0.03, x + 0.03, [4.75, 0], 26); for (const x of [-1.3, 1.3]) p.slab('gun', x - 0.04, x + 0.04, 4, 4.5, -0.3, 0.3, { r: 0.006, cell: 1 });
  } else {
    for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) tube(p, 'gun', 0.05, 0.01, 'y', 8, 18.4, [s * 0.35, t * 0.35], 10);
    for (let i = 0; i < 13; i++) { const y = 8.3 + i * 0.8; for (const s of [-1, 1]) { p.slab('gun', -0.35, 0.35, y - 0.025, y + 0.025, s * 0.35 - 0.025, s * 0.35 + 0.025, { r: 0, cell: 1 }); p.slab('gun', s * 0.35 - 0.025, s * 0.35 + 0.025, y - 0.025, y + 0.025, -0.35, 0.35, { r: 0, cell: 1 }); if (i < 12) { p.box('gun', [0.035, 1.06, 0.035], [0, y + 0.4, s * 0.35], [0, 0, (i % 2 ? 1 : -1) * 0.72], { r: 0, cell: 1 }); p.box('gun', [0.035, 1.06, 0.035], [s * 0.35, y + 0.4, 0], [(i % 2 ? 1 : -1) * 0.72, 0, 0], { r: 0, cell: 1 }); } } }
    const dish = []; for (let i = 0; i <= 10; i++) dish.push([0.02 + i * 0.13, 0.1 + (i / 10) ** 2 * 0.42]); for (let i = 10; i >= 0; i--) dish.push([0.02 + i * 0.13, 0.05 + (i / 10) ** 2 * 0.42]);
    const q = new (p.constructor)(); q.lathe('white2', dish, 30); q.cyl('gun', 0.05, 0.5, [0, 0.32, 0], null, 10); q.cyl('orange', 0.07, 0.12, [0, 0.6, 0], null, 12);
    for (const part of q.parts) { part.geo.rotateX(1.15); part.geo.translate(0, 12.6, 0.62); p.parts.push(part); }
    p.glowSlab('red', -0.06, 0.06, 18.4, 18.52, -0.06, 0.06);
  }
}
// ── under the floor ──
// 'cell': the plate the floor lies on, a joist, the pipes in the gap, the concrete it all stands on; 'pile': a concrete
// pile; 'drop' and 'main': the big pipes further down (drawing: rigs/wormhole-lab-0, plan B from the side)
function under(p, v) {
  if (v === 'pile') { solid(p.slab(CONCRETE, -0.35, 0.35, -5.2, -1.5, -0.35, 0.35, { ...BIG, cell: 2 })); return; }
  if (v === 'drop') { tube(p, PIPE_B, 0.16, 0.025, 'y', -6.5, -0.6, [0, 0], 18); return; }
  if (v === 'main') { tube(p, PIPE_B, 0.32, 0.04, 'x', -2, 2, [-6.6, 0], 24); return; }
  solid(p.slab(STEEL, -1, 1, -0.055, -0.012, -1, 1, BIG));
  p.slab(STEEL, -1, 1, -0.085, -0.055, -0.08, 0.08, BIG); p.slab(STEEL, -1, 1, -0.31, -0.085, -0.01, 0.01, BIG); p.slab(STEEL, -1, 1, -0.34, -0.31, -0.08, 0.08, BIG);
  tube(p, PIPE_A, 0.1, 0.016, 'x', -1, 1, [-0.47, -0.45], 14); tube(p, PIPE_B, 0.09, 0.016, 'z', -1, 1, [0.4, -0.72], 14); tube(p, 'grey', 0.045, 0.01, 'x', -1, 1, [-0.44, 0.5], 10); tube(p, 'grey', 0.045, 0.01, 'x', -1, 1, [-0.44, 0.62], 10);
  solid(p.slab(CONCRETE, -1, 1, -1.5, -1.0, -1, 1, BIG));
}

const def = (name, at, variants, foot, build, more) => ({ name, group: 'Wormhole lab', at, variants, foot, build, ...more });
export const LAB_PIECES = {
  labWall1: def('Wall panel, a metre wide', 'edge', ['plain'], [1, 3, 0.3], (p) => wallPanel(p, 'plain', { w: 1 })),
  labTrim1: def('Trim, a metre wide', 'edge', ['base', 'cornice'], [1, 0.4, 0.6], (p, v) => trim(p, v, { w: 1 })),
  labCap: def('Capacitor', 'free', ['bank'], [1.2, 2.1, 1], capacitor),
  labFab: def('Fabricator', 'free', ['closed'], [2.2, 2.3, 1.2], fabricator),
  labPump: def('Pumps', 'free', ['pair'], [2.8, 2.5, 1.2], pump),
  labConsole: def('Low console', 'free', ['window'], [2.8, 1, 0.7], lowConsole),
  labWindow: def('Big window', 'edge', ['clear'], [4, 3, 0.4], bigWindow),
  labScreen: def('Big wall screen', 'free', ['wall'], [4.4, 1.5, 0.2], bigScreen),
  labShelf: def('Shelving with cases', 'free', ['three'], [2.9, 2.3, 0.7], shelf),
  labConduit: def('Cables', 'free', ['four'], [1, 2.9, 2], conduit),
  labSkin: def('Outside wall', 'edge', ['low', 'tall'], [2, 4.2, 0.3], skin), labPost: def('Outside corner', 'point', ['low', 'tall'], [0.5, 4.2, 0.5], post),
  labCore: def('Inside a wall', 'edge', ['wall 2', 'wall 1', 'over 2', 'wall 2 tall', 'wall 1 tall', 'over 2 tall'], [2, 3, 0.1], core),
  labRoof: def('Roof', 'cell', ['low', 'tall', 'duct'], [2, 1, 2], roof), labTop: def('On the roof', 'free', ['air', 'tank', 'hut', 'duct', 'mast'], [3, 8, 3], top), labUnder: def('Under the floor', 'cell', ['cell', 'pile', 'drop', 'main'], [2, 1.5, 2], under),
  wormhole: def('Wormhole machine', 'free', ['column'], [11.6, 7, 5.4], column), labGland: def('Copper bars through the wall', 'free', ['three'], [1.3, 2.4, 0.6], gland),
  labSign: def('Room sign', 'wall', SIGNS, [0.7, 0.19, 0.02], (p, v) => { p.slab('black', -0.35, 0.35, -0.095, 0.095, 0, 0.02, { r: 0.006, cell: 1 }); p.decal('label:' + v, 0.64, 0.16, [0, 0, 0.022], null, '#e4e2da'); }),
};
Object.assign(PIECES, LAB_PIECES);
