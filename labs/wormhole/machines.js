// THREE WORMHOLE MACHINES to pick from (the game's maker has not said what it looks like), each a kit piece in the kit's
// look, its working middle at the sphere's middle, 3.5 m up in the 7 m room:
//   A  the ring: a hoop a person can walk through, on a cradle with steps up both sides
//   B  the ball: a dark ball of plates held between four arms, a spike above and one below
//   C  the column: two stacks of coils, one from the floor and one from the ceiling, with a gap between them
import * as THREE from 'three';
import { circle, line, rrect, sweep } from '../../pi-nebula/kit/geo.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), Y0 = 3.5;
const COPPER = { c: '#c98a56', r: 0.3, m: 0.9, w: 0.3 }, CERAMIC = { c: '#d8d3c4', r: 0.35, m: 0, w: 0.3 }, NIGHT = { c: '#1c2026', r: 0.22, m: 0.7, w: 0.3 };
// a hoop standing in the x-y plane round (0, y, z), radius r (a sweep's path; the profile's x points out from its middle)
const hoop = (r, y = Y0, z = 0, n = 64) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a); o.push({ p: V(c * r, y + s * r, z), x: V(c, s, 0), y: V(0, 0, 1) }); } return o; };
// the same lying flat
const flatRing = (r, y, n = 48) => { const o = []; for (let i = 0; i < n; i++) { const a = i / n * PI * 2, c = Math.cos(a), s = Math.sin(a); o.push({ p: V(c * r, y, s * r), x: V(c, 0, s), y: V(0, 1, 0) }); } return o; };
const glowRing = (p, name, prof, path) => p.add('glow', sweep(prof, path, { closed: true }), name);
// a path with the profile's own y along `up`, square to the way it runs
function pathOf(pts, up) { return pts.map((q, i) => { const t = pts[Math.min(i + 1, pts.length - 1)].clone().sub(pts[Math.max(i - 1, 0)]).normalize(), y = up.clone().addScaledVector(t, -up.dot(t)).normalize(); return { p: q, x: new THREE.Vector3().crossVectors(y, t), y }; }); }

function ringMachine(p) {
  const r = 2.78, o = { closed: true };                    // (the way through is 2.5 m from its middle; the outside 3.12)
  p.sweep('white2', rrect(0.44, 0.92, 0.07, 2, 0.02, 0), hoop(r), o);
  p.sweep('black', rrect(0.08, 1.06, 0.02, 2, -0.24, 0), hoop(r), o); p.sweep('black', rrect(0.1, 0.4, 0.02, 2, 0.27, 0), hoop(r), o);
  for (const z of [-0.36, 0.36]) glowRing(p, 'blue', rrect(0.012, 0.05, 0.003, 1, -0.287, z), hoop(r));
  for (const z of [-0.475, 0.475]) { p.sweep('dark', rrect(0.12, 0.03, 0.008, 1, 0.04, z), hoop(r), o); glowRing(p, 'soft', rrect(0.03, 0.012, 0.003, 1, 0.04, z + Math.sign(z) * 0.017), hoop(r)); }
  for (let i = 0; i < 12; i++) {                          // twelve coils round it, each a copper winding between two dark cheeks
    const a = i / 12 * PI * 2 + PI / 12, c = Math.cos(a), s = Math.sin(a), at = (q, z = 0) => [c * q, Y0 + s * q, z];
    for (const t of [-0.2, 0.2]) p.box('black', [0.62, 0.07, 1.16], [c * 2.86 - s * t, Y0 + s * 2.86 + c * t, 0], [0, 0, a], { r: 0.02 });
    p.box(COPPER, [0.54, 0.32, 1.06], at(2.84), [0, 0, a], { r: 0.05, seg: 2 });
    p.box('gun', [0.12, 0.2, 0.5], at(3.17), [0, 0, a], { r: 0.02 }); p.box('orange', [0.05, 0.1, 0.12], at(3.25, 0.1), [0, 0, a], { r: 0.01 });
    p.light(at(2.2), 0.7, [0.45, 0.72, 1], [-c, -s, 0], 5);
  }
  // the cradle: a base, two leaning legs a side, a walkway through the ring with steps up to it back and front
  p.slab('black', -2.9, 2.9, 0, 0.22, -1.1, 1.1, { r: 0.03, cell: 1 }); p.slab('white', -2.5, 2.5, 0.22, 0.42, -0.8, 0.8, { r: 0.03, cell: 1 });
  for (const s of [-1, 1]) for (const z of [-0.78, 0.78]) { p.box('white', [0.34, 2.5, 0.26], [s * 2.62, 1.35, z], [0, 0, s * -0.34], { r: 0.04, seg: 2 }); p.box('black', [0.42, 0.3, 0.34], [s * 3.0, 0.32, z], [0, 0, 0], { r: 0.03 }); p.cyl('gun', 0.13, 0.36, [s * 2.24, 2.42, z], [PI / 2, 0, 0], 20); }
  p.slab('gun', -0.85, 0.85, 1.0, 1.06, -1.35, 1.35, { r: 0.01, cell: 0.6 }); for (const x of [-0.87, 0.87]) { p.slab('yellow', x - 0.03, x + 0.03, 1.0, 1.075, -1.35, 1.35, { r: 0.006, cell: 1 }); }
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) { const z = s * (1.35 + k * 0.28), y = 0.86 - k * 0.2; p.slab('white2', -0.8, 0.8, y - 0.05, y, Math.min(z, z + s * 0.3), Math.max(z, z + s * 0.3), { r: 0.008, cell: 0.8 }); const f = z + s * 0.3; p.glowSlab('white', -0.74, 0.74, y - 0.035, y - 0.02, Math.min(f, f + s * 0.005), Math.max(f, f + s * 0.005)); p.light([0, y + 0.1, f + s * 0.1], 0.15, [0.92, 0.96, 1], [0, 0.3, s], 2); }
    for (const x of [-0.86, 0.86]) { const L = Math.hypot(1.45, 1.0); p.box('black', [0.07, 0.2, L], [x, 0.5, s * 2.05], [s * 0.6, 0, 0], { r: 0.012 }); }
    p.slab('black', -0.7, 0.7, 0.22, 1.0, s > 0 ? 1.2 : -1.3, s > 0 ? 1.3 : -1.2, { r: 0.01 });
  }
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) p.sweep(i === 1 ? 'orange' : 'cable', circle(0.05, 10), pathOf(new THREE.CatmullRomCurve3([V(s * 3.1, 2.2 + i * 0.14, 0.1 - i * 0.14), V(s * 3.55, 1.5, 0.1 - i * 0.16), V(s * 3.75, 0.4, 0.2 - i * 0.18), V(s * 4.2, 0.06, 0.2 - i * 0.16), V(s * 5.0, 0.06, (i - 1) * 0.14)]).getPoints(22), V(0, 0, 1)), { caps: true });
}

function ballMachine(p) {
  // the ball: a dark core, eight bands of plates over it with light in the seams, a bright belt
  const R = 1.18;
  const cap = (a0, a1, r) => { const o = []; for (let i = 0; i <= 8; i++) { const a = a0 + (a1 - a0) * i / 8; o.push([Math.cos(a) * r, Y0 + Math.sin(a) * r]); } return o; };
  p.lathe(NIGHT, [[0.001, Y0 - R * 0.95], ...cap(-PI / 2 + 0.02, PI / 2 - 0.02, R * 0.95), [0.001, Y0 + R * 0.95]], 40);
  for (const [a0, a1, sf] of [[0.09, 0.5, 'black'], [0.55, 0.95, 'gun'], [1.0, 1.35, 'black']]) for (const s of [-1, 1]) { const c = cap(s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, R), i = cap(s > 0 ? a0 : -a1, s > 0 ? a1 : -a0, R * 0.94); p.lathe(sf, [i[0], ...c, i[i.length - 1]], 40); }
  { const c = cap(-0.05, 0.05, R * 0.985); p.add('glow', new THREE.LatheGeometry(c.map(([r, y]) => new THREE.Vector2(r, y)), 48), 'blue'); }
  for (const y of [0.525, 0.975]) for (const s of [-1, 1]) { const c = cap(s * y - 0.02, s * y + 0.02, R * 0.962); p.add('glow', new THREE.LatheGeometry(c.map(([r, q]) => new THREE.Vector2(r, q)), 48), 'soft'); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * PI * 2; p.light([Math.cos(a) * 1.5, Y0, Math.sin(a) * 1.5], 1.5, [0.4, 0.7, 1], [Math.cos(a), 0, Math.sin(a)], 6); }
  // the base, and the ring it hangs from overhead
  p.lathe('black', [[0.001, 0], [3.0, 0], [3.0, 0.16], [2.86, 0.24], [0.001, 0.24]], 48); p.lathe('white', [[0.001, 0.24], [2.0, 0.24], [2.0, 0.44], [1.9, 0.52], [0.001, 0.52]], 48);
  glowRing(p, 'white', rrect(0.03, 0.02, 0.004, 1), flatRing(2.45, 0.25)); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; p.light([Math.cos(a) * 2.45, 0.4, Math.sin(a) * 2.45], 0.5, [0.95, 0.97, 1], [0, 1, 0], 4); }
  p.lathe('black', [[0.001, 7.0], [1.5, 7.0], [1.5, 6.8], [1.3, 6.66], [0.001, 6.66]].reverse(), 40);
  // four arms: from the base out and up round the ball, a claw at each end reaching in to it above and below
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * PI * 2 + PI / 4, c = Math.cos(a), s = Math.sin(a), P = (r, y) => V(c * r, y, s * r), side = V(-s, 0, c);
    const arm = new THREE.CatmullRomCurve3([P(2.35, 0.3), P(2.75, 1.4), P(2.85, 2.8), P(2.6, 4.3), P(1.95, 5.6), P(1.15, 6.75)]).getPoints(28);
    p.sweep('white2', rrect(0.34, 0.42, 0.06, 2), pathOf(arm, side), { caps: true }); p.sweep('black', rrect(0.1, 0.5, 0.02, 1, 0.19, 0), pathOf(arm, side), { caps: true });
    glowRibbon(p, arm, side);
    for (const [y, y2, tip] of [[2.1, 2.85, 1.24], [5.05, 4.3, 1.24]]) {
      const claw = new THREE.CatmullRomCurve3([P(y > 3 ? 2.2 : 2.72, y), P(1.95, (y + y2) / 2), P(tip, y2)]).getPoints(12);
      p.sweep('black', rrect(0.18, 0.24, 0.04, 2), pathOf(claw, side), { caps: true }); const e = P(tip, y2); p.cyl(COPPER, 0.12, 0.16, [e.x, e.y, e.z], [0, 0, 0], 16);
    }
    p.box('gun', [0.7, 0.34, 0.7], [c * 2.4, 0.36, s * 2.4], [0, -a, 0], { r: 0.04, seg: 2 });
  }
  // the two spikes: copper rings on a ceramic cone, pointing at the ball
  for (const s of [-1, 1]) {
    const y = (q) => (s > 0 ? Y0 + q : Y0 - q), L = [[0.02, y(1.42)], [0.1, y(1.52)], [0.34, y(2.3)], [0.42, y(3.02)], [0.001, y(3.02)]];
    p.lathe(CERAMIC, s > 0 ? L : L.reverse(), 24); for (let k = 0; k < 5; k++) p.sweep(COPPER, circle(0.055, 10), flatRing(0.26 + k * 0.055, y(1.78 + k * 0.26), 28), { closed: true });
  }
}
function glowRibbon(p, arm, side) { p.add('glow', sweep(rrect(0.012, 0.05, 0.003, 1, -0.176, 0), pathOf(arm, side), {}), 'blue'); }

function columnMachine(p) {
  p.lathe('black', [[0.001, 0], [2.7, 0], [2.7, 0.18], [2.55, 0.28], [0.001, 0.28]], 48); p.lathe('white', [[0.001, 0.28], [1.95, 0.28], [1.95, 0.5], [1.8, 0.62], [0.001, 0.62]], 48);
  p.lathe('black', [[0.001, 6.72], [1.9, 6.72], [2.05, 6.84], [2.05, 7.0], [0.001, 7.0]], 48);
  glowRing(p, 'white', rrect(0.03, 0.02, 0.004, 1), flatRing(2.25, 0.29)); for (let k = 0; k < 8; k++) { const a = k / 8 * PI * 2; p.light([Math.cos(a) * 2.25, 0.45, Math.sin(a) * 2.25], 0.5, [0.95, 0.97, 1], [0, 1, 0], 4); }
  for (const s of [-1, 1]) {
    const y = (q) => Y0 + s * q;                          // (q: how far from the gap's middle)
    const core = [[0.001, y(0.82)], [0.3, y(0.82)], [0.42, y(0.94)], [0.62, y(1.1)], [0.62, y(3.3)], [0.001, y(3.3)]]; p.lathe(CERAMIC, s > 0 ? core : core.reverse(), 32);
    p.lathe('chrome', (s > 0 ? [[0.001, y(0.7)], [0.16, y(0.72)], [0.24, y(0.84)], [0.001, y(0.86)]] : [[0.001, y(0.86)], [0.24, y(0.84)], [0.16, y(0.72)], [0.001, y(0.7)]]), 28);
    for (let k = 0; k < 6; k++) {                        // the coils, wider away from the gap, a dark plate between each
      const q = 1.2 + k * 0.33, r = 0.92 + k * 0.1;
      p.sweep(COPPER, circle(0.135, 14), flatRing(r, y(q)), { closed: true }); p.sweep('dark', rrect(r * 0.62, 0.035, 0.008, 1, 0, 0), flatRing(r * 0.8, y(q + 0.165)), { closed: true });
      if (k === 0 || k === 3) glowRing(p, 'blue', rrect(0.02, 0.025, 0.004, 1), flatRing(r + 0.02, y(q + 0.165)));
    }
    for (let k = 0; k < 4; k++) { const a = k / 4 * PI * 2; p.light([Math.cos(a) * 1.4, y(1.36), Math.sin(a) * 1.4], 1.0, [0.45, 0.72, 1], [Math.cos(a), 0, Math.sin(a)], 5); }
  }
  // four posts round it from floor to ceiling, with a ring joining them either side of the gap
  for (let k = 0; k < 4; k++) {
    const a = k / 4 * PI * 2 + PI / 4, x = Math.cos(a) * 2.05, z = Math.sin(a) * 2.05;
    p.box('white2', [0.24, 6.5, 0.24], [x, 3.55, z], [0, -a, 0], { r: 0.03, seg: 2 }); p.box('black', [0.34, 0.34, 0.34], [x, 0.44, z], [0, -a, 0], { r: 0.03 }); p.box('black', [0.34, 0.26, 0.34], [x, 6.62, z], [0, -a, 0], { r: 0.03 });
    for (const y of [2.35, 4.65]) p.box('gun', [0.9, 0.1, 0.12], [x * 0.8, y, z * 0.8], [0, -a, 0], { r: 0.02 });
  }
  for (const y of [2.35, 4.65]) { p.sweep('black', rrect(0.16, 0.22, 0.03, 2), flatRing(2.05, y), { closed: true }); glowRing(p, 'soft', rrect(0.012, 0.05, 0.003, 1, -0.086, 0), flatRing(2.05, y)); }
  // what the gap holds: a small bright bead
  p.add('glow', new THREE.SphereGeometry(0.13, 20, 14), 'blue').translate(0, Y0, 0); p.light([0, Y0, 0], 5, [0.45, 0.72, 1], null, 8);
}

export const MACHINES = {
  A: { name: 'The ring', about: 'A hoop you could walk through, with steps up both sides.', build: ringMachine },
  B: { name: 'The ball', about: 'A dark ball held between four arms.', build: ballMachine },
  C: { name: 'The column', about: 'Two stacks of coils with a gap in the middle.', build: columnMachine },
};
