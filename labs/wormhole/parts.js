// THE LAB'S OWN PARTS, drawn with the station kit's own tools and surfaces (kit/piece.js, kit/materials.js SURF), for what
// the kit has no piece for, and more than one room uses: a workbench with drawers, shelving, a wall panel a metre wide, the big
// window (what only one room has is in that room's file, rooms/*.js, and joins the catalogue at the end of this one); the building's outside (skin, corner posts, roof) and what is under its floor. Added to the kit's catalogue
// for this page only (as the Kit Lab adds the stasis pod); nothing in pi-nebula/ knows of them.
// How a part looks where the sphere cuts it (cut.js): a box is a shell with a hollow inside; `solid(g)` marks one that is
// solid right through (concrete).
import * as THREE from 'three';
import { apart } from './apart.js?v=1';
import { PIECES } from '../../pi-nebula/kit/catalog.js';
import { Piece } from '../../pi-nebula/kit/piece.js';
import { wallPanel, trim } from '../../pi-nebula/kit/shell.js';
import { filler } from '../../pi-nebula/kit/windows.js';
import { breaker, jbox } from '../../pi-nebula/kit/wallkit.js';
import { circle, line, bend, rrect, rectLoop, MeshData, fixWinding } from '../../pi-nebula/kit/geo.js';
import { SCREEN_RECT } from '../../pi-nebula/kit/tex.js';
import { column, COPPER, CERAMIC } from './machines.js?v=2';
import { sides } from './shapes.js?v=1';
import { SIGNS } from './words.js?v=5';
import { ROOMS } from './rooms/index.js?v=10';
import { TANK, WELL } from './building.js?v=13';
import { lowLamp, highLamp, VARIANT } from './ceilings.js?v=1';

const PI = Math.PI;
export const CONCRETE = { c: '#86847e', r: 0.95, m: 0, w: 0.9 };
const STEEL = { c: '#6d7278', r: 0.45, m: 0.6, w: 0.7 }, SKIN = { c: '#a9abaa', r: 0.62, m: 0.05, w: 0.25 }, SKIN2 = { c: '#8b8f93', r: 0.6, m: 0.1, w: 0.25 }, ROOFING = { c: '#74777a', r: 0.85, m: 0, w: 0.2 };
const WADDING = { c: '#8f8266', r: 0.95, m: 0, w: 0.3 }, PIPE_A = { c: '#b9632c', r: 0.45, m: 0.2, w: 0.6 }, PIPE_B = { c: '#4d7f96', r: 0.45, m: 0.2, w: 0.6 };
const WET = { c: '#5d6d70', r: 0.07, m: 0.05, w: 0.15 }, WETFLOOR = { c: '#4b585a', r: 0.38, m: 0, w: 0.4 }, TIDE = { c: '#7d7452', r: 0.7, m: 0, w: 0.3 };        // (a tank's lining, wet; the tide mark over it)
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
// shelving 2.8 m long, 2.3 m high, with cases and totes on it. Its middle at z = 0
function shelf(p) {
  const L = 1.4, D = 0.32;
  for (const x of [-L, 0, L]) for (const z of [-D, D]) p.slab('gun', x - 0.025, x + 0.025, 0, 2.3, z - 0.025, z + 0.025, { r: 0.005, cell: 1 });
  for (const y of [0.18, 0.85, 1.5, 2.12]) p.slab('grey', -L - 0.02, L + 0.02, y, y + 0.045, -D - 0.02, D + 0.02, { r: 0.006, cell: 0.8 });
  const box = [['white2', -1.25, 0.5, 0.4], ['orange', -0.62, 0.45, 0.3], ['dark', 0.12, 0.55, 0.42], ['white2', 0.75, 0.52, 0.34]];
  [0.225, 0.895, 1.545].forEach((y, k) => box.forEach(([sf, x, w, h], i) => { if ((i + k) % 4 === 3) return; const xx = x + (k % 2) * 0.05; p.slab(box[(i + k) % 4][0], xx, xx + w, y, y + h * (k === 2 ? 0.9 : 1), -0.26, 0.24, { r: 0.012, cell: 1 }); p.slab('black', xx + 0.12, xx + w - 0.12, y + 0.1, y + 0.14, 0.24, 0.25, { r: 0.003 }); }));
}
// a lab workbench 1.8 m long, 0.92 m high: a dark top with a low back, two units of drawers and an open shelf between. Its
// back at z = 0
function workbench(p) {
  const L = 0.9, D = 0.66, h = 0.92;
  p.slab('black', -L, L, h - 0.045, h, 0, D, { r: 0.01, cell: 1 }); p.slab('white2', -L, L, h, h + 0.09, 0, 0.025, { r: 0.004, cell: 1 });
  for (const s of [-1, 1]) {
    const a = s < 0 ? -L + 0.03 : 0.3, b = s < 0 ? -0.3 : L - 0.03; p.slab('white', a, b, 0.09, h - 0.045, 0.02, D - 0.06, { r: 0.01, cell: 0.8 }); p.slab('black', a + 0.02, b - 0.02, 0, 0.09, 0.04, D - 0.1, { r: 0, cell: 1 });
    [[0.11, 0.42], [0.44, 0.64], [0.66, 0.85]].forEach(([y0, y1]) => { p.slab('white2', a + 0.015, b - 0.015, y0, y1, D - 0.06, D - 0.042, { r: 0.004, cell: 1 }); p.slab('black', (a + b) / 2 - 0.09, (a + b) / 2 + 0.09, y1 - 0.055, y1 - 0.035, D - 0.042, D - 0.03, { r: 0 }); });
  }
  p.slab('gun', -0.3, 0.3, 0.3, 0.325, 0.03, D - 0.08, { r: 0.004, cell: 1 }); p.slab('dark', -0.3, 0.3, 0.09, h - 0.045, 0.02, 0.035, { r: 0, cell: 1 });
  p.slab('orange', -0.24, 0.0, 0.325, 0.5, 0.14, 0.5, { r: 0.01, cell: 1 }); p.slab('white2', 0.04, 0.25, 0.325, 0.46, 0.16, 0.5, { r: 0.01, cell: 1 });   // (two totes on the shelf)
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
// a cell of roof: over the ceiling a thin lid; a steel joist; the roof itself, a thick shell with a skin on it. With a hole
// for a stair hut's well (building.js): 'low 0.1 1 -0.6 0.4', where the hole is in the cell: x from, to, z from, to
function roof(p, name) {
  const [v, ...cut] = name.split(' '), O = cut.length ? cut.map(Number) : null, h = v === 'tall' ? 4 : 0, lid = v === 'tall' ? 7.36 : 3.13;
  p.slab('dark', -1, 1, lid, lid + 0.025, -1, 1, BIG);
  const y0 = (v === 'tall' ? 7.42 : 3.2), y1 = 3.7 + h, J = -0.4;                // (the joist stands off the middle: a ball 13 m round would lie along it)
  for (const [a, b] of !O || J + 0.09 < O[2] || J - 0.09 > O[3] ? [[-1, 1]] : [[-1, O[0]], [O[1], 1]]) if (b - a > 0.02) { p.slab(STEEL, a, b, y0, y0 + 0.03, J - 0.09, J + 0.09, BIG); p.slab(STEEL, a, b, y0 + 0.03, y1 - 0.03, J - 0.012, J + 0.012, BIG); p.slab(STEEL, a, b, y1 - 0.03, y1, J - 0.09, J + 0.09, BIG); }
  // (round a hole: a piece before it and a piece behind it, right across, and one at each side)
  for (const [x0, x1, z0, z1] of !O ? [[-1, 1, -1, 1]] : [[-1, 1, -1, O[2]], [-1, 1, O[3], 1], [-1, O[0], O[2], O[3]], [O[1], 1, O[2], O[3]]]) {
    if (x1 - x0 < 0.02 || z1 - z0 < 0.02) continue; const e = (q) => Math.max(-0.995, Math.min(0.995, q));
    p.slab('grey', x0, x1, 3.7 + h, 3.96 + h, z0, z1, BIG); p.slab(ROOFING, e(x0), e(x1), 3.96 + h, 4 + h, e(z0), e(z1), { ...BIG, cell: 1 });
  }
  if (v === 'duct') tube(p, 'grey', 0.2, 0.012, 'x', -1, 1, [3.44, 0.55], 20);
}
// THE STAIR HUT: walls 6 cm thick and a door, and inside it a landing at the roof's height. The stairs go down from there, between
// two steel strings, through a well in the roof (building.js WELL cuts the hole) to a hatch over the ceiling of the room below;
// a rail round the well and a handrail down each side
function hut(p) {
  const X = 1.5, Z = 1.4, t = 0.06, top = 6.6, sheet = { r: 0.004, cell: 1 }, [a, b, c, d] = WELL.at, low = WELL.y, wall = (x0, x1, z0, z1, y0 = 4, y1 = top) => p.slab(SKIN, x0, x1, y0, y1, z0, z1, sheet);
  wall(-X, X, -Z, -Z + t); wall(-X, -X + t, -Z + t / 2, Z - t / 2); wall(X - t, X, -Z + t / 2, Z - t / 2); wall(-X, -0.53, Z - t, Z); wall(0.53, X, Z - t, Z); wall(-0.53, 0.53, Z - t, Z, 6.15, top);
  p.slab(SKIN2, -1.62, 1.62, top, 6.76, -1.52, 1.52, { r: 0.015, cell: 1 });
  p.slab('band', -X - 0.01, X + 0.01, 5.55, 5.8, -Z - 0.01, -Z, { r: 0, cell: 1 }); for (const s of [-1, 1]) { p.slab('band', s > 0 ? X : -X - 0.01, s > 0 ? X + 0.01 : -X, 5.55, 5.8, -Z, Z, { r: 0, cell: 1 }); p.slab('band', s > 0 ? 0.6 : -X - 0.01, s > 0 ? X + 0.01 : -0.6, 5.55, 5.8, Z, Z + 0.01, { r: 0, cell: 1 }); }
  // (the door in its dark frame, a handle outside, a push bar inside)
  for (const s of [-1, 1]) p.slab('black', s > 0 ? 0.48 : -0.6, s > 0 ? 0.6 : -0.48, 4.0, 6.22, Z - t - 0.01, Z + 0.03, { r: 0.006, cell: 1 }); p.slab('black', -0.48, 0.48, 6.1, 6.22, Z - t - 0.01, Z + 0.03, { r: 0.006, cell: 1 });
  p.slab('white2', -0.475, 0.475, 4.05, 6.095, Z - 0.045, Z + 0.01, { r: 0.006, cell: 1 }); p.slab('gun', 0.34, 0.4, 5.0, 5.2, Z + 0.01, Z + 0.05, { r: 0.004 }); p.slab('orange', -0.4, 0.4, 5.02, 5.08, Z - 0.11, Z - 0.05, { r: 0.004 });
  // (the landing: tread plate round the well; the well's lining, its floor and the hatch in it)
  for (const [x0, x1, z0, z1] of [[-X + t, X - t, d, Z - t], [-X + t, a, c, d], [b, X - t, c, d], [-X + t, X - t, -Z + t, c]]) p.slab('grey', x0, x1, 4.0, 4.02, z0, z1, { r: 0, cell: 1 });
  const g = 0.03, down = { r: 0, cell: 1 }; p.slab('grey', a, b, low, 4.02, c, c + g, down); p.slab('grey', a, b, low, 4.02, d - g, d, down); p.slab('grey', a, a + g, low, 4.02, c + g, d - g, down); p.slab('grey', b - g, b, low, 4.02, c + g, d - g, down); p.slab('dark', a, b, low - 0.03, low, c, d, down);
  { const hx = b - 0.5, hz = (c + d) / 2, r = 0.36; p.slab('orange', hx - r - 0.05, hx + r + 0.05, low, low + 0.02, hz - r - 0.05, hz + r + 0.05, { r: 0, cell: 1 }); p.slab('rail', hx - r, hx + r, low + 0.02, low + 0.05, hz - r, hz + r, { r: 0.006, cell: 1 }); p.slab('black', hx - 0.09, hx + 0.09, low + 0.05, low + 0.08, hz + r - 0.12, hz + r - 0.09, { r: 0 }); for (const s of [-1, 1]) p.slab('black', hx + s * 0.22 - 0.05, hx + s * 0.22 + 0.05, low + 0.05, low + 0.075, hz - r - 0.03, hz - r + 0.05, { r: 0 }); }
  // (the flight: each tread a plate with an orange edge, let into a string at each side)
  const n = 5, rise = (4.0 - low) / n, go = WELL.go, tilt = Math.atan2(rise, go), run = go * n, len = Math.hypot(run, rise * n), mid = [a + run / 2, (4.0 + low) / 2];
  for (let i = 1; i < n; i++) { const x = a + (i - 1) * go, y = 4.0 - i * rise; p.slab('grey2', x, x + go + 0.02, y - 0.035, y, c + g + 0.04, d - g - 0.04, { r: 0, cell: 1 }); p.slab('orange', x + go - 0.03, x + go + 0.024, y - 0.036, y + 0.003, c + g + 0.04, d - g - 0.04, { r: 0, cell: 1 }); }
  for (const z of [c + g + 0.02, d - g - 0.02]) p.box('black', [len, 0.24, 0.035], [mid[0] + 0.04, mid[1] - 0.02, z], [0, 0, -tilt], { r: 0.004, cell: 1 });
  // (rails: posts at the well's edge, a rail and a lower one along it, and a handrail down the flight on the wall's side)
  const R = 0.022, rail = (x0, y0, x1, y1, z) => p.cyl('orange', R, Math.hypot(x1 - x0, y1 - y0), [(x0 + x1) / 2, (y0 + y1) / 2, z], [0, 0, PI / 2 + Math.atan2(y1 - y0, x1 - x0)], 8), post = (x, y0, y1, z) => p.cyl('black', R, y1 - y0, [x, (y0 + y1) / 2, z], null, 8);
  const fz = d + 0.04; for (const x of [a, (a + X) / 2, X - t - 0.04]) post(x, 4.02, 5.02, fz); rail(a, 5.02, X - t, 5.02, fz); rail(a, 4.52, X - t, 4.52, fz);
  for (const z of [c + g + 0.02]) { rail(a, 4.94, a + run, low + 0.94, z); post(a, 4.02, 4.94, z); post(a + run, low, low + 0.94, z); post(a + run / 2, mid[1] + 0.05, mid[1] + 0.94, z); }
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
    tube(p, PIPE_B, 0.09, 0.015, 'y', 4, 4.72, [0.35, 0.35], 14);
    // (inside, seen only where the ball opens it: no water is drawn here, main.js lays in what could stay (building.js
    // waterLeft); the lining is wet and stained as high as the water stood, with a tide mark; a ladder and the filling
    // pipe with its float, on the side toward the machine room)
    tube(p, WET, 1.098, 0.004, 'y', TANK.floor, TANK.full, [0, 0], 28); tube(p, TIDE, 1.096, 0.006, 'y', TANK.full, TANK.full + 0.05, [0, 0], 28); p.lathe(WETFLOOR, [[0.001, TANK.floor - 0.008], [1.098, TANK.floor - 0.008], [1.098, TANK.floor], [0.001, TANK.floor]], 28);
    for (const s of [-1, 1]) p.box('rail', [0.03, 2.2, 0.03], [0.32 + s * 0.17, 5.92, -0.94], null, { r: 0, cell: 9 }); for (let k = 0; k < 7; k++) p.box('rail', [0.34, 0.024, 0.024], [0.32, 4.98 + k * 0.29, -0.94], null, { r: 0, cell: 9 });
    p.cyl(PIPE_B, 0.05, 0.62, [-0.35, 6.76, -0.86], null, 12); p.box('rail', [0.02, 0.02, 0.5], [-0.35, 6.3, -0.66], [0.6, 0, 0], { r: 0, cell: 9 }); { const b = []; for (let k = 0; k <= 8; k++) { const a = -PI / 2 + PI * k / 8; b.push([Math.max(0.001, Math.cos(a) * 0.11), Math.sin(a) * 0.11]); } p.lathe('orange', b, 14, [-0.35, 6.14, -0.42]); }
  } else if (v === 'hut') {
    hut(p);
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

// ── WHAT IS IN A CABINET, A CRATE, A BOX, seen only where the ball opens one (cut.js addInsides builds these when it is told of the
// rooms, and draws one only while the ball goes through its box: whole ones cost nothing and show nothing) ──
// contentsOf(piece, variant, seed, boxes): a kit piece drawn in the same frame as the thing it is in, or null. boxes: the thing's own
// hollow boxes, [x0, x1, y0, y1, z0, z1] inside their walls (asked for a box at a time, but for a cabinet and a tool chest). A room's own part can have its boxes filled too: `holds: true` in its file
const CARD = { c: '#a98352', r: 0.9, m: 0, w: 0.3 }, FOAM = { c: '#2c2e31', r: 0.95, m: 0, w: 0 }, CLOTH = [['#c9c8c1'], ['#d9641f'], ['#4f6473'], ['#7d8388'], ['#2f3b46']].map(([c]) => ({ c, r: 0.92, m: 0, w: 0.1 })), BLUE = { c: '#3f6b86', r: 0.6, m: 0, w: 0.2 };
const flatBox = { r: 0, cell: 9 }, dice = (seed) => { let s = (seed * 7919 + 13) % 2147483647 || 1; return (a = 0, b = 1) => { s = (s * 16807) % 2147483647; return a + (b - a) * s / 2147483647; }; };
// a coat on a rail that runs along x: its wide way across the rail (z), from its collar at y down to y - len
function coat(p, surf, x, y, z, len, half) {
  const m = new MeshData(), R = [[0, 0.02, 0.05], [0.045, 0.032, half * 0.62], [0.1, 0.042, half * 0.94], [0.34, 0.048, half * 0.84], [len * 0.7, 0.056, half * 0.95], [len, 0.066, half]], n = 10;
  R.forEach(([down, hx, hz]) => { for (let k = 0; k <= n; k++) { const a = k / n * PI * 2, c = Math.cos(a), s = Math.sin(a), f = (v) => Math.sign(v) * Math.abs(v) ** 0.7; m.v(x + hx * f(c), y - down, z + hz * f(s), c, 0, s * 0.3); } });
  for (let j = 0; j < R.length - 1; j++) for (let k = 0; k < n; k++) { const v = j * (n + 1) + k, w = v + n + 1; m.quad(v, v + 1, w + 1, w); }
  const g = m.geometry(); g.userData.cut = 'whole'; p.add('solid', g, surf); p.box('rail', [0.012, 0.05, 0.012], [x, y + 0.02, z], null, flatBox);
}
// a coil of copper or cable lying flat: a ring of six sides
const coil = (p, surf, x, y, z, r, t) => p.lathe(surf, [0, 1, 2, 3, 4, 5, 6].map((k) => [r + t * Math.cos(-k * PI / 3), t + t * Math.sin(-k * PI / 3)]), 18, [x, y, z]);
// what stands on one shelf: from x0 to x1, z0 to z1, its board at y, `h` clear over it
const SHELF = {
  boxes(p, R, x0, x1, y, z0, z1, h) { let x = x0 + 0.02; while (x < x1 - 0.14) { const w = Math.min(x1 - x - 0.015, R(0.15, 0.27)), t = h * R(0.5, 0.82); p.slab(R() < 0.7 ? CARD : 'white2', x, x + w, y, y + t, z0 + R(0.03, 0.08), z1 - R(0.02, 0.06), flatBox); x += w + 0.02; } },
  cloth(p, R, x0, x1, y, z0, z1, h) { const w = (x1 - x0) / 2 - 0.03; for (const s of [0, 1]) { const x = x0 + 0.02 + s * (w + 0.02), n = 3 + Math.floor(R(0, 2.9)); for (let k = 0; k < n && (k + 1) * 0.05 < h; k++) solid(p.slab(CLOTH[(k + s * 2 + Math.floor(R(0, 1.9))) % CLOTH.length], x + R(0, 0.012), x + w - R(0, 0.012), y + k * 0.05, y + k * 0.05 + 0.046, z0 + 0.05, z1 - R(0.03, 0.06), flatBox)); } },
  folders(p, R, x0, x1, y, z0, z1, h) { const t = Math.min(0.29, h - 0.04); for (let x = x0 + 0.02; x < x1 - 0.2; x += 0.062) solid(p.slab(['white2', BLUE, 'orange', 'dark'][Math.floor(R(0, 3.99))], x, x + 0.056, y, y + t, z0 + 0.1, z1 - 0.05, flatBox)); p.slab(CARD, x1 - 0.17, x1 - 0.02, y, y + 0.14, z0 + 0.08, z1 - 0.05, flatBox); },
  tins(p, R, x0, x1, y, z0, z1, h) { const r = 0.055, t = Math.min(0.17, h - 0.05); for (let x = x0 + 0.08; x < x1 - 0.06; x += 0.128) for (const z of [z0 + 0.12, z1 - 0.1]) p.cyl(R() < 0.6 ? 'rail' : R() < 0.5 ? 'orange' : 'white2', r, t, [x, y + t / 2, z], null, 10); },
  coils(p, R, x0, x1, y, z0, z1, h) { const r = Math.min(0.14, (z1 - z0) / 2 - 0.06), z = (z0 + z1) / 2; for (const [q, s] of [[0.27, COPPER], [0.74, 'cable']]) { const x = x0 + (x1 - x0) * q; for (let k = 0; k < 3 && (k + 1) * 0.06 < h; k++) coil(p, s, x, y + k * 0.052, z, r - 0.02 - R(0, 0.012), 0.026); } },
  totes(p, R, x0, x1, y, z0, z1, h) { const w = (x1 - x0) / 2 - 0.03; for (const s of [0, 1]) { const x = x0 + 0.02 + s * (w + 0.02), t = Math.min(0.22, h - 0.05), a = z0 + 0.05, b = z1 - 0.03, c = s ? 'grey' : 'orange', e = 0.015; for (const q of [[x, x + w, y, y + 0.02, a, b], [x, x + e, y, y + t, a, b], [x + w - e, x + w, y, y + t, a, b], [x, x + w, y, y + t, a, a + e], [x, x + w, y, y + t, b - e, b]]) p.slab(c, ...q, flatBox); for (let k = 0; k < 4; k++) p.cyl(['rail', COPPER][k % 2], 0.024, w - 0.05, [x + w / 2, y + 0.05 + (k > 2 ? 0.045 : 0), a + 0.07 + (k % 3) * 0.1], [0, 0, PI / 2], 8); } },
};
function shelves(p, R, x0, x1, z0, z1, kinds, y0 = 0.15) {
  const step = (1.98 - y0) / kinds.length; kinds.forEach((k, i) => { const y = y0 + i * step; if (i) p.slab('grey', x0, x1, y - 0.022, y, z0, z1, flatBox); SHELF[k](p, R, x0, x1, y, z0, z1, step - 0.03); });
}
function hanging(p, R, x0, x1, z0, z1, first) {
  const y = 1.86, z = (z0 + z1) / 2, half = (z1 - z0) / 2 - 0.02; p.cyl('rail', 0.012, x1 - x0, [(x0 + x1) / 2, y + 0.035, z], [0, 0, PI / 2], 8); p.slab('grey', x0, x1, y + 0.06, y + 0.08, z0, z1, flatBox);
  const n = 4; for (let k = 0; k < n; k++) coat(p, CLOTH[(first + k * 2) % CLOTH.length], x0 + (x1 - x0) * (k + 0.5) / n + R(-0.012, 0.012), y, z, k % 2 ? R(0.72, 0.8) : R(1.0, 1.12), half);
  // (under them a carton and a tool case)
  p.slab(CARD, x0 + 0.03, x0 + 0.27, 0.15, 0.4, z0 + 0.04, z1 - 0.04, flatBox); p.slab('orange', x0 + 0.3, x1 - 0.03, 0.15, 0.36, z0 + 0.05, z1 - 0.05, flatBox); p.slab('black', x0 + 0.34, x1 - 0.07, 0.36, 0.4, z0 + 0.2, z0 + 0.24, flatBox);
}
const ALLSORTS = [[['totes', 'folders', 'boxes', 'cloth', 'tins']], [['boxes', 'coils', 'cloth', 'tins', 'boxes']], [['totes', 'boxes', 'folders', 'coils', 'cloth']]].map((q) => q[0]);
function inCabinet(p, R, seed, w) {
  const z0 = 0.05, z1 = 0.5, X = w - 0.05; if (w < 0.5) { shelves(p, R, -X, X, z0, z1, ALLSORTS[seed % 3]); return; }
  p.slab('grey', -0.012, 0.012, 0.145, 2.0, z0, z1, flatBox); const coats = seed % 2 ? -1 : 1;
  for (const s of [-1, 1]) { const a = s < 0 ? -X : 0.014, b = s < 0 ? -0.014 : X; if (s === coats) hanging(p, R, a, b, z0, z1, seed); else shelves(p, R, a, b, z0, z1, ALLSORTS[seed % 3]); }
}
// a crate packed for the road: a bed of dark foam with parts let into it, smaller boxes on top
function inCrate(p, R, [x0, x1, y0, y1, z0, z1]) {
  const L = x1 - x0, H = y1 - y0, D = z1 - z0, bed = y0 + H * 0.36, zm = (z0 + z1) / 2; solid(p.slab(FOAM, x0, x1, y0, bed, z0, z1, flatBox));
  if (L > 1.4) {                                          // a long one: tubes side by side in their cradles, and a box
    for (const [k, z] of [[0, z0 + D * 0.2], [1, zm], [2, z0 + D * 0.8]]) tube(p, k === 1 ? COPPER : 'rail', D * 0.115, 0.012, 'x', x0 + 0.05, x1 - 0.05, [bed + D * 0.06, z], 14);
    for (const x of [x0 + L * 0.2, x0 + L * 0.5, x0 + L * 0.8]) solid(p.slab(FOAM, x - 0.07, x + 0.07, bed, bed + D * 0.12, z0, z1, flatBox));
    p.slab(CARD, x0 + 0.08, x0 + L * 0.34, bed + D * 0.2, y1 - 0.03, z0 + 0.06, z1 - 0.06, flatBox); p.slab('white2', x0 + L * 0.42, x0 + L * 0.7, bed + D * 0.2, y1 - 0.08, z0 + 0.05, zm + 0.1, flatBox); p.slab('orange', x0 + L * 0.74, x1 - 0.06, bed + D * 0.2, y1 - 0.05, z0 + 0.1, z1 - 0.08, flatBox);
  } else if (L > 0.9) {                                   // a large one: boxes in two layers, a drum among them
    const m = x0 + L * 0.55, q = z0 + D * 0.5, t = (y1 - bed) * 0.48; p.cyl('rail', D * 0.2, t * 1.5, [x0 + L * 0.26, bed + t * 0.75, z0 + D * 0.26], null, 14); p.cyl('orange', D * 0.205, 0.05, [x0 + L * 0.26, bed + t * 1.2, z0 + D * 0.26], null, 14);
    p.slab(CARD, x0 + 0.02, m - 0.02, bed, bed + t, q + 0.02, z1 - 0.02, flatBox); p.slab('white2', x0 + 0.06, m - 0.05, bed + t, bed + t * 1.8, q + 0.04, z1 - 0.05, flatBox); p.slab(CARD, m + 0.02, x1 - 0.02, bed, bed + t * 1.1, z0 + 0.03, q + 0.1, flatBox); p.slab(CARD, m + 0.03, x1 - 0.03, bed, bed + t * 0.9, q + 0.13, z1 - 0.02, flatBox); p.slab('orange', m + 0.04, x1 - 0.05, bed + t * 1.1, bed + t * 1.75, z0 + 0.06, q + 0.06, flatBox);
  } else {                                                // a small one: a copper coil in the foam, a part beside it, a box over them
    const r = Math.min(L * 0.24, D * 0.4); for (let k = 0; k < 3; k++) coil(p, COPPER, x0 + L * 0.32, bed + k * 0.06 * H / 0.5, zm, r * 0.72, r * 0.2);
    p.cyl('rail', L * 0.09, H * 0.42, [x0 + L * 0.74, bed + H * 0.21, z0 + D * 0.3], null, 12); p.cyl('orange', L * 0.07, H * 0.34, [x0 + L * 0.74, bed + H * 0.17, z0 + D * 0.72], null, 12);
    solid(p.slab(FOAM, x0, x1, y1 - H * 0.12, y1, z0, z1, flatBox));
  }
}
// the tool chest's drawers, one over another: spanners and sockets on a tray
function inChest(p, R) { for (let k = 0; k < 5; k++) { const y = 0.22 + k * 0.155; p.slab('grey', -0.37, 0.37, y, y + 0.012, -0.21, 0.21, flatBox); for (let i = 0; i < 6; i++) solid(p.slab(i % 3 ? 'chrome' : 'orange', -0.34 + i * 0.118, -0.31 + i * 0.118 + R(0, 0.03), y + 0.012, y + 0.035, -0.18 + R(0, 0.06), 0.18 - R(0, 0.1), flatBox)); } }
const BOXED = new Set(['labShelf', 'pallet', 'bench']);     // (the kit's and ours whose plain boxes are packed too)
export function contentsOf(piece, variant, seed, boxes) {
  const v = (variant || '').split(' ')[0], own = !!PIECES[piece]?.holds; if (!['cabinet', 'crate'].includes(piece) && !BOXED.has(piece) && !own) return null;
  const p = new Piece(), R = dice(seed);
  if (piece === 'cabinet') inCabinet(p, R, seed, v === 'double' ? 0.6 : 0.3); else if (piece === 'crate' && v === 'cart') inChest(p, R); else for (const b of boxes) inCrate(p, R, b);
  return p.parts.length ? p : null;
}

// the kit's ledge between the machine room's storeys, its light strip and the strip's bed drawn from x0 to x1 only ('lit x0 x1')
function ledge(p, v) {
  const [x0, x1] = v.split(' ').slice(1).map(Number), Y = 3; filler(p, 'ledge'); p.parts.splice(-2); p.lights.splice(-2);
  p.slab('dark', x0 < -0.9 ? -1 : x0 - 0.03, x1 > 0.9 ? 1 : x1 + 0.03, Y - 0.04, Y - 0.02, 0.6, 0.74, { r: 0.004, cell: 0.7 }); p.glowSlab('soft', x0, x1, Y - 0.046, Y - 0.04, 0.63, 0.71);
  for (const k of [0.25, 0.75]) p.light([x0 + (x1 - x0) * k, Y - 0.2, 0.68], 0.45 * (x1 - x0), [1, 0.98, 0.95], [0, -1, 0], 6);
}
const def = (name, at, variants, foot, build, more) => ({ name, group: 'Wormhole lab', at, variants, foot, build, ...more });
export const LAB_PIECES = {
  labWall1: def('Wall panel, a metre wide', 'edge', ['plain'], [1, 3, 0.3], (p) => wallPanel(p, 'plain', { w: 1 })),
  labTrim1: def('Trim, a metre wide', 'edge', ['base', 'cornice'], [1, 0.4, 0.6], (p, v) => trim(p, v, { w: 1 })),
  labCeiling: def('Ceiling with a lamp', 'cell', ['light'], [2, 0.4, 2], (p, v) => lowLamp(p, v, { rrect, rectLoop, PI }), { accepts: (v) => VARIANT.test(v), y: 2.8 }), labCeilbig: def('High ceiling', 'cell', ['light', 'coffer'], [2, 0.4, 2], highLamp, { accepts: (v) => VARIANT.test(v), y: 6.6 }),
  labLedge: def('Ledge with a light under it', 'edge', ['lit -0.98 0.98'], [2, 1.2, 0.8], ledge, { accepts: (v) => /^lit( -?[\d.]+){2}$/.test(v), y: 3.2 }),
  labWindow: def('Big window', 'edge', ['clear'], [4, 3, 0.4], bigWindow),
  labShelf: def('Shelving with cases', 'free', ['three'], [2.9, 2.3, 0.7], shelf),
  labBench: def('Workbench', 'free', ['drawers'], [1.8, 1, 0.7], workbench),
  labSkin: def('Outside wall', 'edge', ['low', 'tall'], [2, 4.2, 0.3], skin), labPost: def('Outside corner', 'point', ['low', 'tall'], [0.5, 4.2, 0.5], post),
  labCore: def('Inside a wall', 'edge', ['wall 2', 'wall 1', 'over 2', 'wall 2 tall', 'wall 1 tall', 'over 2 tall'], [2, 3, 0.1], core),
  labRoof: def('Roof', 'cell', ['low', 'tall', 'duct'], [2, 1, 2], roof, { accepts: (v) => /^(low|duct)( -?[\d.]+){4}$/.test(v) }), labTop: def('On the roof', 'free', ['air', 'tank', 'hut', 'duct', 'mast'], [3, 8, 3], top), labUnder: def('Under the floor', 'cell', ['cell', 'pile', 'drop', 'main'], [2, 1.5, 2], under),
  wormhole: def('Wormhole machine', 'free', ['column'], [11.6, 7, 5.4], column),
  labSign: def('Room sign', 'wall', SIGNS, [0.7, 0.19, 0.02], (p, v) => { p.slab('black', -0.35, 0.35, -0.095, 0.095, 0, 0.02, { r: 0.006, cell: 1 }); p.decal('label:' + v, 0.64, 0.16, [0, 0, 0.022], null, '#e4e2da'); }),
};
Object.assign(PIECES, LAB_PIECES);
// (the kit's switch box and junction box, as they are but for how long the pipe up from them is: 'switches 0.65', building.js)
for (const [k, build] of Object.entries({ breaker, jbox })) { const v0 = PIECES[k].variants[0]; PIECES[k] = { ...PIECES[k], accepts: (v) => v.startsWith(v0 + ' ') && +v.split(' ')[1] > 0, build: (p, v) => build(p, v0, v.includes(' ') ? { conduit: +v.split(' ')[1] } : undefined) }; }
// the parts a room brings itself (rooms/*.js `parts`): their build(p, variant, tools) is handed what it would import here, so
// that a room's file has no three.js in it and the tests can read it
export const TOOLS = { THREE, PI, circle, line, bend, rrect, rectLoop, tube, solid, SCREEN_RECT, COPPER, CERAMIC, CONCRETE, STEEL };
for (const [id, room] of Object.entries(ROOMS)) for (const [key, d] of Object.entries(room.parts || {})) {
  if (PIECES[key]) throw new Error(`wormhole lab: rooms/${id}.js brings a part called ${key}, and there is one already`);
  PIECES[key] = { group: 'Wormhole lab', at: 'free', foot: [1, 1, 1], ...d, build: (p, v) => d.build(p, v, TOOLS) };
}
// (whatever stands or hangs in a room, the kit's as well as ours: no two parts of it in one plane, apart.js. Walls, floors and ceilings are as they are, but for the windows)
for (const d of Object.values(PIECES)) if (d.at === 'free' || d.at === 'wall' || d.loose) { const build = d.build; d.build = (p, v, o) => { const r = build(p, v, o); apart(p); return r; }; }
