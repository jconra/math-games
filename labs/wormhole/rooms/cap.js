// THE CAPACITOR ROOM: the capacitors that feed the wormhole machine. The bank against the machine's wall stands in two halves
// behind a wire cage with a locked gate, the machine's heavy copper bars between them, going through the wall where the
// machine room has them; more capacitors by the door; a bench; and the pole that makes the bank safe to touch, on its hooks.
// (A room's file: README.md.)
const CAGE = 8.32;                                        // (x: where the cage stands)
const BANK = [1.3, 2.5, 3.7, 4.9];
// (x: the backs of the capacitors by the door. The ball opens the outer two of each three, and leaves each more than half its foot
// to stand on, and its bolts)
const DOOR = 11.95;

export function furnish({ P, on, N, W, S, E, BENCH, BOX }) {
  return [
    ...[...BANK.map((z) => -z).reverse(), ...BANK].map((z) => P('labCap', 6.39, z, W, 'bank')),
    ...[-4.9, -3.7, -2.5, 2.5, 3.7, 4.9].map((z) => P('labCap', DOOR, z, E, 'free')),
    P('labGland', 6.22, 0, W, 'three'), P('labCage', CAGE, 0, W, 'gate'), P('labWarn', CAGE, -1.21, W, 'volts', { off: [0, 1.52, 0.04] }), P('labWarn', CAGE, 1.21, W, 'volts', { off: [0, 1.52, 0.04] }),
    P('labEarth', 8.72, -6, N, 'pole'), P('labBench', 9.98, -5.58, N, 'drawers'), P('breaker', 11, -6, N, 'switches', { off: [-0.26, 1.15, 0] }), P('jbox', 11, -6, N, 'plain', { off: [-0.68, 1.2, 0] }), on(BENCH, 'labThing', 9.57, -5.3, N, 'supply'), on(BENCH, 'labThing', 10.12, -5.26, N, 'meter -30'), on(BENCH, 'labThing', 10.57, -5.22, N, 'clipboard 14'),
    P('cabinet', 9.1, 5.58, S, 'double'), P('extinguisher', 10.5, 6, S, 'red', { off: [0, 0.85, 0] }), P('crate', 13.4, -2.6, E, 'cart'), P('labWarn', 10.5, 6, S, 'volts', { off: [0, 1.88, 0.22] }), P('crate', 13.42, 2.6, E, 'small'), on(BOX, 'crate', 13.42, 2.6, S, 'small'),
  ];
}
// (no ribs where the machine's copper bars go through the wall)
export const shell = { bare: { 1: [[-0.7, 0.7]] } };

// ── the parts only this room has ──
// one capacitor of the bank: a tall can on a plinth, two ceramic posts with copper rings on it, a copper bar joining it to
// the next (1.2 m apart), a charge light and a gauge strip on its front. Its back at z = 0
function capacitor(p, v, { COPPER, CERAMIC }) {
  p.slab('black', -0.52, 0.52, 0, 0.16, 0.02, 0.98, { r: 0.012 });
  // (standing free, by the door: bolted down, a steel foot along its front and its back, four bolts in each)
  if (v === 'free') for (const [a, b] of [[-0.06, 0.03], [0.97, 1.06]]) { p.slab('rail', -0.52, 0.52, 0, 0.02, a, b, { r: 0, cell: 1 }); for (const x of [-0.42, -0.14, 0.14, 0.42]) p.cyl('chrome', 0.016, 0.022, [x, 0.03, (a + b) / 2], null, 6); }
  p.slab('white', -0.48, 0.48, 0.16, 1.62, 0.06, 0.94, { r: 0.03, seg: 2, cell: 0.6 });
  // (two straps round it, each four thin bars: one box through the middle would show as a shelf where the ball cuts it)
  for (const y of [0.42, 1.36]) { for (const s of [-1, 1]) p.slab('black', s > 0 ? 0.475 : -0.5, s > 0 ? 0.5 : -0.475, y - 0.035, y + 0.035, 0.04, 0.96, { r: 0.006, cell: 1 }); for (const [a, b] of [[0.04, 0.065], [0.935, 0.96]]) p.slab('black', -0.475, 0.475, y - 0.035, y + 0.035, a, b, { r: 0.006, cell: 1 }); }
  p.slab('dark', -0.2, 0.2, 0.55, 1.24, 0.94, 0.96, { r: 0.006 });
  for (let i = 0; i < 7; i++) p.glowSlab(i < 6 ? 'blue' : 'soft', -0.13, 0.13, 0.61 + i * 0.09, 0.66 + i * 0.09, 0.96, 0.966);
  p.slab('yellow', -0.48, 0.48, 0.2, 0.3, 0.94, 0.946, { r: 0.002, cell: 1 });
  p.slab('gun', -0.42, 0.42, 1.62, 1.7, 0.12, 0.88, { r: 0.012 });
  const N = v === 'free' ? 18 : 14; for (const x of [-0.2, 0.2]) for (const z of [0.3, 0.7]) { p.cyl(COPPER, 0.15, 1.16, [x, 0.84, z], null, N); p.cyl('black', 0.16, 0.08, [x, 0.27, z], null, N); p.cyl('black', 0.16, 0.08, [x, 1.42, z], null, N); }   // (wound inside: seen only where the ball cuts one open, as it does those by the door)
  for (const z of [0.3, 0.7]) {
    p.lathe(CERAMIC, [[0.001, 1.7], [0.1, 1.7], [0.1, 1.73], [0.06, 1.75], [0.1, 1.79], [0.06, 1.82], [0.1, 1.86], [0.06, 1.89], [0.09, 1.93], [0.05, 1.97], [0.05, 2.0], [0.001, 2.0]], 18, [0, 0, z]);
    p.cyl(COPPER, 0.07, 0.05, [0, 2.02, z], null, 18);
    p.slab(COPPER, -0.6, 0.6, 2.045, 2.075, z - 0.045, z + 0.045, { r: 0.004, cell: 1 });
  }
  p.light([0, 0.95, 1.15], 0.35, [0.35, 0.65, 1], [0, 0, 1], 3);
}
// the machine's power, this side of the wall: the bank's two bars run on across the gap between its halves, held off the
// floor by white insulators on a dark frame. From the back one three bars as thick as an arm go down and out through the wall
// exactly where the machine room's lower three come in (machines.js `power`: x = 0, +-0.24, 1.62 m up, the same section, the
// same plate); from the front one three more go up through the ceiling, for the upper three, which come in over this room's roof.
// Its back at z = 0 (the panel's face), the bank's bars at z = 0.47 and 0.87 and 2.06 m up
export const BARS = { x: [-0.24, 0, 0.24], y: 1.62, high: 0.18, wide: 0.06, plate: [0.62, 0.36] };
function gland(p, v, { COPPER, CERAMIC, PI }) {
  const { x: X, y: Y, high: h, wide: w, plate: [pw, ph] } = BARS, o = { r: 0.008, cell: 1.5 };
  p.slab('black', -pw, pw, Y - ph, Y + ph, 0, 0.08, { r: 0.02 }); for (const s of [-1, 1]) p.slab('yellow', -0.58, 0.58, Y + s * 0.295 - 0.025, Y + s * 0.295 + 0.025, 0.08, 0.086, { r: 0.002 });
  for (const z of [0.47, 0.87]) p.slab(COPPER, -0.72, 0.72, 2.03, 2.09, z - 0.05, z + 0.05, o);
  for (const x of X) {
    p.cyl(CERAMIC, 0.11, 0.12, [x, Y, 0.14], [PI / 2, 0, 0], 16);
    p.slab(COPPER, x - w / 2, x + w / 2, Y - h / 2, Y + h / 2, 0.06, 0.56, o); p.slab(COPPER, x - w / 2, x + w / 2, Y + h / 2, 2.14, 0.38, 0.56, o);
    p.slab(COPPER, x - w / 2, x + w / 2, 1.97, 2.97, 0.78, 0.96, o); p.cyl(CERAMIC, 0.13, 0.1, [x, 2.86, 0.87], null, 16); for (const [y, z] of [[2.06, 0.965], [2.62, 0.965]]) p.cyl('chrome', 0.022, 0.02, [x, y, z], [PI / 2, 0, 0], 8);
  }
  p.slab('black', -0.44, 0.44, 2.9, 3.0, 0.66, 1.08, { r: 0.02 }); p.slab('yellow', -0.4, 0.4, 2.93, 2.96, 1.08, 1.086, { r: 0.002 });
  // the frame: two legs, a cross bar low down, an insulator on each leg under the front bar; and a pair under the back one
  for (const s of [-1, 1]) {
    p.slab('gun', s * 0.56 - 0.04, s * 0.56 + 0.04, 0, 1.6, 0.83, 0.91, { r: 0.01 }); p.slab('black', s * 0.56 - 0.1, s * 0.56 + 0.1, 0, 0.04, 0.42, 0.97, { r: 0.008 }); p.slab('gun', s * 0.56 - 0.04, s * 0.56 + 0.04, 0, 1.6, 0.43, 0.51, { r: 0.01 });
    for (const z of [0.47, 0.87]) { const L = [[0.001, 1.6]]; for (let k = 0; k < 4; k++) { const y = 1.6 + k * 0.1075; L.push([0.045, y], [0.08, y + 0.055]); } L.push([0.045, 2.03], [0.001, 2.03]); p.lathe(CERAMIC, L, 11, [s * 0.56, 0, z]); }
  }
  for (const y of [0.35, 1.1]) p.slab('gun', -0.52, 0.52, y - 0.03, y + 0.03, 0.85, 0.89, { r: 0 });
}
// flat shapes of paint (decals: no shade of their own in the light, nothing to see from behind): a list of outlines [x, y, z]
function flat(p, { THREE }, polys, c, normal = [0, 0, 1]) {
  const sw = p.decal('solid', 1, 1, [0, 0, 0]).attributes.uv; p.parts.pop(); const u = (sw.getX(0) + sw.getX(1) + sw.getX(2)) / 3, v = (sw.getY(0) + sw.getY(1) + sw.getY(2)) / 3, P = [], N = [], UV = [], ix = [];
  polys.forEach((q, i) => { const b = P.length / 3, n = Array.isArray(normal[0]) ? normal[i] : normal; for (const c3 of q) { P.push(...c3); N.push(...n); UV.push(u, v); } for (let k = 1; k < q.length - 1; k++) ix.push(b, b + k, b + k + 1); });
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', P, 3], ['normal', N, 3], ['uv', UV, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); g.setIndex(ix); return p.add('decal', g, c);
}
// THE CAGE: from wall to wall across the room, 2.15 m high: posts, a rail top and bottom, welded wire 10 cm apart between them
// (painted on as decals are, so the saved light passes through it), and a gate in the middle with a lock. Its middle at z = 0
const HALF = 5.67, HIGH = 2.15, GATE = 0.54;
function wire(p, T, x0, x1, y0, y1) {
  const Q = [], N = [], w = 0.0045, q = Math.SQRT1_2, f = [[q, q], [q, -q], [-q, -q], [-q, q]];   // (set cornerwise, so no side of a wire is ever seen edge on)
  const nx = Math.round((x1 - x0) / 0.1), ny = Math.round((y1 - y0) / 0.1);
  for (let i = 1; i < nx; i++) { const x = x0 + (x1 - x0) * i / nx; for (const [a, b] of f) { const c = (s, y) => [x + a * w + s * b * w, y, b * w - s * a * w]; Q.push([c(1, y0), c(-1, y0), c(-1, y1), c(1, y1)]); N.push([a, 0, b]); } }
  for (let j = 1; j < ny; j++) { const y = y0 + (y1 - y0) * j / ny, z = 0.009; for (const [a, b] of f) { const c = (s, x) => [x, y + a * w + s * b * w, z + b * w - s * a * w]; Q.push([c(1, x0), c(1, x1), c(-1, x1), c(-1, x0)]); N.push([0, a, b]); } }
  // (each wound the way it faces, whichever way it was written)
  Q.forEach((q, i) => { const [A, B, C] = q, u = B.map((v, k) => v - A[k]), v = C.map((v2, k) => v2 - A[k]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; if (n[0] * N[i][0] + n[1] * N[i][1] + n[2] * N[i][2] < 0) q.reverse(); });
  flat(p, T, Q, '#7d8186', N);
}
function cage(p, v, T) {
  const post = (x, w = 0.03) => p.slab('black', x - w, x + w, 0, HIGH + 0.02, -w, w, { r: 0 }), bays = 4, step = (HALF - GATE) / bays;
  for (const s of [-1, 1]) {
    const a = s > 0 ? GATE : -HALF, b = s > 0 ? HALF : -GATE; for (let i = 0; i <= bays; i++) { const x = s * (GATE + i * step); post(x, i ? 0.03 : 0.04); p.slab('black', x - 0.09, x + 0.09, 0, 0.015, -0.09, 0.09, { r: 0 }); }
    for (const [y, h] of [[HIGH - 0.02, 0.05], [0.12, 0.05], [1.12, 0.03]]) p.slab('black', a, b, y - h / 2, y + h / 2, -0.02, 0.0, { r: 0 }); p.slab('yellow', a, b, 0.02, 0.085, -0.012, 0.0, { r: 0 }); wire(p, T, a, b, 0.14, HIGH - 0.04);
  }
  // the gate: a frame of its own, hinges, a lock box with a red lamp (it is locked: the bank is charged), a pull
  const g = GATE - 0.055; p.slab('black', -GATE, GATE, HIGH - 0.045, HIGH + 0.005, -0.02, 0.02, { r: 0 }); for (const s of [-1, 1]) p.slab('gun', s * g - 0.022, s * g + 0.022, 0.05, HIGH - 0.06, -0.022, 0.022, { r: 0 }); for (const y of [0.072, 1.12, HIGH - 0.082]) p.slab('gun', -g + 0.022, g - 0.022, y - 0.022, y + 0.022, -0.022, 0.022, { r: 0 }); wire(p, T, -g, g, 0.09, HIGH - 0.1);
  for (const y of [0.4, 1.75]) p.cyl('chrome', 0.022, 0.13, [-GATE + 0.03, y, 0.035], null, 8);
  p.slab('black', g - 0.2, g + 0.07, 1.0, 1.24, 0.02, 0.075, { r: 0.01 }); p.slab('orange', g - 0.17, g - 0.05, 1.03, 1.07, 0.075, 0.12, { r: 0.006 }); p.glowSlab([1.9, 0.22, 0.08], g - 0.02, g + 0.03, 1.17, 1.2, 0.075, 0.079); p.light([g, 1.18, 0.16], 0.1, [1, 0.2, 0.1], [0, 0, 1], 1.2); p.slab('chrome', g - 0.03, g + 0.045, 1.04, 1.12, 0.075, 0.095, { r: 0.004 });
}
// a warning plate: white, a yellow triangle edged black, a bolt in it, HIGH VOLTAGE under. Its back at z = 0, its middle at y = 0
function warn(p, v, T) {
  const t = (r, y = 0.05, z = 0) => [[0, 1], [-0.866, -0.5], [0.866, -0.5]].map(([a, b]) => [a * r, y + b * r, 0.0125 + z]);
  p.slab('white2', -0.25, 0.25, -0.27, 0.32, 0, 0.012, { r: 0.004 }); flat(p, T, [t(0.23)], '#17181a'); flat(p, T, [t(0.185, 0.05, 0.001)], '#dba521');
  const B = (L) => L.map(([x, y]) => [x * 0.0029, 0.045 + y * 0.0021, 0.0145]); flat(p, T, [B([[8, 48], [-18, 0], [-2, 0], [2, 10]]), B([[-2, 0], [-10, -44], [18, 10], [2, 10]])], '#17181a');
  p.decal('label:HIGH VOLTAGE', 0.46, 0.115, [0, -0.17, 0.0135], null, '#17181a');
}
// THE EARTHING POLE on two hooks: a long insulated pole with a brass hook at its end, hung upright on a white board, its
// earth cable coiled on a peg beside it and clamped to a copper strip. Its back at z = 0 (the wall's line)
function earth(p, v, T) {
  const { THREE, circle, COPPER, PI } = T, z0 = 0.245, z = 0.355, GREEN = { c: '#5f7d2e', r: 0.55, m: 0, w: 0.2 }, V = (a) => new THREE.Vector3(...a);
  p.slab('white2', -0.34, 0.34, 0.45, 2.3, z0, z0 + 0.03, { r: 0.008 }); p.slab('yellow', -0.34, 0.34, 2.24, 2.3, z0 + 0.03, z0 + 0.034, { r: 0 }); p.slab('yellow', -0.34, 0.34, 0.45, 0.51, z0 + 0.03, z0 + 0.034, { r: 0 });
  const x = -0.16; p.cyl('orange', 0.021, 0.72, [x, 0.95, z], null, 10); p.cyl('yellow', 0.017, 0.72, [x, 1.66, z], null, 10); p.cyl('black', 0.055, 0.02, [x, 1.31, z], null, 14); p.cyl('rubber', 0.026, 0.06, [x, 0.58, z], null, 10);
  p.cyl(COPPER, 0.02, 0.08, [x, 2.04, z], null, 10); const C = Array.from({ length: 9 }, (_, i) => { const a = PI - i / 8 * PI * 1.25; return { p: V([x + 0.06 + Math.cos(a) * 0.06, 2.08 + Math.sin(a) * 0.06, z]), x: V([Math.cos(a), Math.sin(a), 0]), y: V([0, 0, 1]) }; }); p.sweep(COPPER, circle(0.011, 6), C, { caps: true });
  for (const y of [0.86, 1.78]) { p.slab('black', x - 0.05, x + 0.05, y - 0.02, y + 0.02, z0 + 0.03, z - 0.02, { r: 0 }); for (const s of [-1, 1]) p.slab('black', x + s * 0.04 - 0.008, x + s * 0.04 + 0.008, y - 0.02, y + 0.02, z - 0.03, z + 0.035, { r: 0 }); }
  p.cyl('black', 0.02, 0.14, [0.13, 1.42, 0.335], [PI / 2, 0, 0], 8); p.cyl('black', 0.034, 0.012, [0.13, 1.42, 0.405], [PI / 2, 0, 0], 10);
  for (let k = 0; k < 3; k++) { const rx = 0.125 + k * 0.006, ry = 0.2 + k * 0.009, zz = 0.29 + k * 0.024; p.sweep(GREEN, circle(0.012, 5), Array.from({ length: 15 }, (_, i) => { const a = i / 15 * PI * 2, q = V([Math.cos(a), Math.sin(a), 0]); return { p: V([0.13 + Math.cos(a) * rx, 1.43 - ry + Math.sin(a) * ry, zz]), x: q, y: V([0, 0, 1]) }; }), { closed: true }); }
  const hang = (pts) => { const q = new THREE.CatmullRomCurve3(pts.map(V)).getPoints(14); p.sweep(GREEN, circle(0.011, 6), q.map((s, i) => { const t = q[Math.min(i + 1, 14)].clone().sub(q[Math.max(i - 1, 0)]).normalize(), y = V([0, 0, 1]).addScaledVector(t, -t.z).normalize(); return { p: s, x: new THREE.Vector3().crossVectors(y, t), y }; }), { caps: true }); };
  hang([[x, 2.02, z + 0.02], [x + 0.09, 1.86, z + 0.03], [0.05, 1.6, 0.345], [0.05, 1.3, 0.335]]); hang([[0.2, 1.05, 0.33], [0.22, 0.85, 0.32], [0.2, 0.7, 0.305], [0.16, 0.62, 0.295]]); p.slab(COPPER, 0.02, 0.28, 0.57, 0.63, z0 + 0.03, z0 + 0.045, { r: 0 }); p.slab('chrome', 0.13, 0.19, 0.58, 0.65, z0 + 0.045, z0 + 0.08, { r: 0 });
}
export const parts = {
  labCap: { name: 'Capacitor', variants: ['bank', 'free'], foot: [1.2, 2.1, 1], sizes: { bank: [-0.6, 0.6, 0.02, 0.98, 0, 2.08], free: [-0.6, 0.6, -0.06, 1.06, 0, 2.08] }, build: capacitor },
  labGland: { name: 'Copper bars through the wall', variants: ['three'], foot: [1.3, 3, 1.1], hung: true, build: gland },
  labCage: { name: 'Wire cage', variants: ['gate'], foot: [11.5, 2.2, 0.2], sizes: { gate: [-5.76, 5.76, -0.09, 0.12, 0, 2.17] }, build: cage },
  labWarn: { name: 'Warning plate', variants: ['volts'], foot: [0.5, 0.6, 0.02], hung: true, build: warn },
  labEarth: { name: 'Earthing pole', variants: ['pole'], foot: [0.7, 2.3, 0.4], hung: 0.34, build: earth },
};
