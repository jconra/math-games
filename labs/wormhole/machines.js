// THE WORMHOLE MACHINE, the one the game's maker picked: a column. Two stacks of big copper coils, one from the floor and
// one from the ceiling, with a gap between them at the ball's middle, 3.5 m up in the 7 m room. A kit piece in the kit's
// look. Its power comes from the capacitor room's side (+x): three copper bars as thick as an arm to each stack, held off
// the floor and the ceiling by white insulators, and fat cables along the floor.
import * as THREE from 'three';
import { circle, line, rrect, sweep } from '../../pi-nebula/kit/geo.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), Y0 = 3.5;
export const COPPER = { c: '#c98a56', r: 0.3, m: 0.9, w: 0.3 }, CERAMIC = { c: '#d8d3c4', r: 0.35, m: 0, w: 0.3 };
// a ring lying flat round the column's middle, radius r (a sweep's path; the profile's x points out)
const flatRing = (r, y, n = 48) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a); o.push({ p: V(c * r, y, s * r), x: V(c, 0, s), y: V(0, 1, 0) }); } return o; };
const glowRing = (p, name, prof, path) => p.add('glow', sweep(prof, path, { closed: true }), name);
// a path with the profile's own y along `up`, square to the way it runs
function pathOf(pts, up) { return pts.map((q, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), y = up.clone().addScaledVector(t, -up.dot(t)).normalize(); return { p: q, x: new THREE.Vector3().crossVectors(y, t), y }; }); }
// a white insulator standing between y0 and y1 (its sheds like a stack of saucers)
export function insulator(p, x, y0, y1, z, r = 0.09) { const n = Math.max(2, Math.round((y1 - y0) / 0.09)), h = (y1 - y0) / n, L = [[0.001, y0]]; for (let k = 0; k < n; k++) L.push([r * 0.6, y0 + k * h], [r, y0 + (k + 0.45) * h], [r * 0.6, y0 + (k + 0.7) * h]); L.push([r * 0.6, y1], [0.001, y1]); p.lathe(CERAMIC, L, 16, [x, 0, z]); }

export function column(p) {
  p.lathe('black', [[0.001, 0], [2.7, 0], [2.7, 0.18], [2.55, 0.28], [0.001, 0.28]], 48); p.lathe('white', [[0.001, 0.28], [1.95, 0.28], [1.95, 0.5], [1.8, 0.62], [0.001, 0.62]], 48);
  p.lathe('black', [[0.001, 6.72], [1.9, 6.72], [2.05, 6.84], [2.05, 7.0], [0.001, 7.0]], 48);
  glowRing(p, 'white', rrect(0.03, 0.02, 0.004, 1), flatRing(2.25, 0.29)); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; p.light([Math.cos(a) * 2.25, 0.45, Math.sin(a) * 2.25], 0.5, [0.95, 0.97, 1], [0, 1, 0], 4); }
  for (const s of [-1, 1]) {
    const y = (q) => Y0 + s * q;                          // (q: how far from the gap's middle)
    const core = [[0.001, y(0.82)], [0.3, y(0.82)], [0.42, y(0.94)], [0.62, y(1.1)], [0.62, y(3.3)], [0.001, y(3.3)]]; p.lathe(CERAMIC, s > 0 ? core : core.reverse(), 32);
    p.lathe('chrome', (s > 0 ? [[0.001, y(0.7)], [0.16, y(0.72)], [0.24, y(0.84)], [0.001, y(0.86)]] : [[0.001, y(0.86)], [0.24, y(0.84)], [0.16, y(0.72)], [0.001, y(0.7)]]), 28);
    for (let k = 0; k < 6; k++) {                        // the coils, wider away from the gap, a dark plate between each
      const q = 1.2 + k * 0.33, r = 0.92 + k * 0.1;
      p.sweep(COPPER, circle(0.15, 12), flatRing(r + 0.05, y(q), 40), { closed: true }); p.sweep('dark', rrect(r * 0.62, 0.035, 0.008, 1, 0, 0), flatRing(r * 0.8, y(q + 0.165)), { closed: true });
      if (k === 0 || k === 3) glowRing(p, 'blue', rrect(0.02, 0.025, 0.004, 1), flatRing(r + 0.02, y(q + 0.165)));
    }
    for (let k = 0; k < 4; k++) { const a = k / 4 * PI * 2; p.light([Math.cos(a) * 1.4, y(1.36), Math.sin(a) * 1.4], 1.0, [0.45, 0.72, 1], [Math.cos(a), 0, Math.sin(a)], 5); }
  }
  // four posts round it from floor to ceiling, with a ring joining them either side of the gap
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * PI * 2 + PI / 4, x = Math.cos(a) * 2.05, z = Math.sin(a) * 2.05;
    p.box('white2', [0.24, 6.5, 0.24], [x, 3.55, z], [0, -a, 0], { r: 0.03, seg: 2 }); p.box('black', [0.34, 0.34, 0.34], [x, 0.44, z], [0, -a, 0], { r: 0.03 }); p.box('black', [0.34, 0.26, 0.34], [x, 6.62, z], [0, -a, 0], { r: 0.03 });
    for (const y of [2.35, 4.65]) p.box('gun', [0.9, 0.14, 0.16], [x * 0.8, y, z * 0.8], [0, -a, 0], { r: 0.02 });
  }
  for (const y of [2.35, 4.65]) {
    // (the two big rings either side of the gap: copper, clamped where the posts pass)
    p.sweep(COPPER, circle(0.17, 16), flatRing(2.05, y), { closed: true }); glowRing(p, 'soft', rrect(0.012, 0.05, 0.003, 1, -0.176, 0), flatRing(2.05, y));
    for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2 + PI / 8; p.box('black', [0.4, 0.4, 0.16], [Math.cos(a) * 2.05, y, Math.sin(a) * 2.05], [0, -a, 0], { r: 0.03 }); }
  }
  power(p);
  // what the gap holds: a small bright bead
  p.add('glow', new THREE.SphereGeometry(0.13, 20, 14), 'blue').translate(0, Y0, 0); p.light([0, Y0, 0], 5, [0.45, 0.72, 1], null, 8);
}

// the power, from the wall on the capacitor room's side in to the two stacks
function power(p) {
  const wall = 5.74, bars = [-0.24, 0, 0.24];
  for (const s of [-1, 1]) {
    const y = s < 0 ? 1.62 : 5.38;                          // (the lower three run waist high to the lower stack, the upper three overhead)
    for (const z of bars) p.slab(COPPER, 1.5, wall, y - 0.09, y + 0.09, z - 0.03, z + 0.03, { r: 0.008, cell: 1.5 });
    // where they meet the coils: a copper plate up the stack's side, bolted through a dark block
    p.slab(COPPER, 1.46, 1.54, s < 0 ? 0.75 : 4.75, s < 0 ? 2.25 : 6.25, -0.34, 0.34, { r: 0.012, cell: 1.5 });
    p.slab('black', 1.54, 1.72, y - 0.2, y + 0.2, -0.42, 0.42, { r: 0.02 });
    for (const q of [-1, 1]) for (const z of [-0.33, 0.33]) p.cyl('chrome', 0.04, 0.05, [1.73, y + q * 0.13, z], [0, 0, PI / 2], 10);
    for (const x of [3.0, 4.6]) {                         // what holds them: a dark cross bar on two insulators and two legs
      p.slab('black', x - 0.06, x + 0.06, y - 0.16, y - 0.09, -0.42, 0.42, { r: 0.01 }); p.slab('black', x - 0.05, x + 0.05, y + 0.09, y + 0.14, -0.36, 0.36, { r: 0.01 });
      for (const z of [-0.34, 0.34]) { if (s < 0) { insulator(p, x, y - 0.5, y - 0.16, z); p.slab('gun', x - 0.05, x + 0.05, 0, y - 0.5, z - 0.05, z + 0.05, { r: 0.01 }); p.slab('black', x - 0.12, x + 0.12, 0, 0.05, z - 0.12, z + 0.12, { r: 0.01 }); } else { insulator(p, x, y + 0.14, y + 0.48, z); p.slab('gun', x - 0.05, x + 0.05, y + 0.48, 7.0, z - 0.05, z + 0.05, { r: 0.01 }); } }
    }
    // the plate they come through the wall by, a yellow edge round it
    p.slab('black', wall - 0.06, wall + 0.06, y - 0.36, y + 0.36, -0.62, 0.62, { r: 0.02 }); p.slab('yellow', wall - 0.075, wall - 0.06, y - 0.32, y - 0.27, -0.58, 0.58, { r: 0.002 }); p.slab('yellow', wall - 0.075, wall - 0.06, y + 0.27, y + 0.32, -0.58, 0.58, { r: 0.002 });
    for (const z of bars) p.cyl(CERAMIC, 0.11, 0.12, [wall - 0.12, y, z], [0, 0, PI / 2], 16);
  }
  // fat cables out of the same wall, down and along the floor to the foot of the column, three a side
  for (const s of [-1, 1]) {
    p.slab('black', wall - 0.05, wall + 0.06, 0.32, 0.72, s * 1.2 - 0.4, s * 1.2 + 0.4, { r: 0.02 });
    for (let i = 0; i < 3; i++) {
      const z = s * (0.95 + i * 0.25), r = 0.085, a = s * (0.3 + i * 0.13), e = [Math.cos(a) * 2.62, Math.sin(a) * 2.62];
      p.sweep(i === 1 ? 'orange' : 'cable', circle(r, 12), pathOf(new THREE.CatmullRomCurve3([V(wall, 0.52, z), V(5.45, 0.47, z), V(5.1, 0.16, z), V(4.6, r, z * 0.98), V(3.5, r, z * 0.85 + e[1] * 0.12), V(e[0] + 0.2, r + 0.02, e[1] * 1.03), V(e[0], 0.12, e[1])]).getPoints(26), V(0, 1, 0)), { caps: true });
    }
  }
}
