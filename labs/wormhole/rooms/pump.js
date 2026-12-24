// THE PUMP ROOM: it keeps the wormhole machine cold. The coolant's way round is drawn whole, and can be followed on foot: out
// of the white tank, along the low main behind the pumps, through one of the three pump pairs, up into the main overhead, and
// (the blue rings) through the wall into the machine room, to the foot of the column; back from there (the orange rings) by a
// second pipe through the wall, into the top of the tank. Both sides of the wall are the one part `labMain`, 'pump' here and
// 'machine' placed by machine.js, so the two ends cannot miss each other. (A room's file: README.md.)

// where the two pipes go through the wall z = 6 that the two rooms share (x), how high (y); and the plan's place the mains are
// drawn from. The machine room's end: straight in at 45 degrees to a block at the column's foot, `out` from its middle
export const MAINS = { cold: -5, warm: -3, y: 2.2, from: { pump: [-8, 6], machine: [-4, 6] }, foot: { out: 2.95, apart: 0.35, y: 0.17 } };
const PUMPS = [-5.95, -9.55, -12.45], RISER = 0.55;          // (each pair's middle, and its two risers either side of it)

export function furnish({ P, N, W, S, E }) {
  return [
    ...PUMPS.map((x) => P('labPump', x, 6.95, N, 'pair')), P('labMain', ...MAINS.from.pump, N, 'pump'),
    P('labCollar', MAINS.cold, 6, N, 'cold', { off: [0, MAINS.y, 0] }), P('labCollar', MAINS.warm, 6, N, 'warm', { off: [0, MAINS.y, 0] }),
    P('labTank', MAINS.warm, 7.4, N, 'coolant'), P('labGauges', -7.75, 7.0, N, 'three'), P('labDrain', -5.7, 8.36, N, 'long'), P('labDrain', -9.7, 8.36, N, 'long'),
    P('jbox', -14, 9, W, 'plain', { off: [0, 1.2, 0] }), P('breaker', -3, 10, S, 'switches', { off: [0, 1.15, 0] }),
    P('labPipeRack', -11.4, 9.25, S, 'spares'), P('cabinet', -5.2, 9.58, S, 'double'), P('crate', -6.5, 9.25, S, 'cart'), P('labDrum', -4.28, 9.27, S, 'white'), P('labDrum', -3.4, 9.2, S, 'grey 25'), P('labDrum', -9.4, 9.3, S, 'grey'),
  ];
}
export const shell = { floor: () => 'tread' };
export const views = { pumps: { label: 'Pumps', tip: 'The pump room: the coolant\'s way from the tank through the pumps to the machine.', from: () => [[-9.6, 1.7, 9.3], [-5.2, 1.35, 6.6], 74] } };

// ── the parts only this room has ──
const JACKET = 'white2', BLUE = { c: '#456b7c', r: 0.45, m: 0.2, w: 0.6 }, WARM = { c: '#b9632c', r: 0.45, m: 0.2, w: 0.6 };
const Z = [0, 0, 1], TURN = { x: [0, 0, Math.PI / 2], y: null, z: [Math.PI / 2, 0, 0] };

// a way through some points, its corners rounded to R: a sweep's path, its frame carried along so that nothing twists
function way({ THREE }, pts, R, fine = 0.22) {
  const V = pts.map((q) => new THREE.Vector3(...q)), out = [], put = (p, t) => out.push({ p, t }), step = 0.75;
  const straight = (a, b) => { const n = Math.max(1, Math.ceil(a.distanceTo(b) / step)), t = b.clone().sub(a).normalize(); for (let i = 0; i <= n; i++) put(a.clone().lerp(b, i / n), t); };
  let from = V[0];
  for (let i = 1; i < V.length; i++) {
    if (i === V.length - 1) { straight(from, V[i]); break; }
    const a = V[i].clone().sub(V[i - 1]).normalize(), b = V[i + 1].clone().sub(V[i]).normalize(), ang = Math.acos(a.dot(b)), d = R * Math.tan(ang / 2), n1 = b.clone().addScaledVector(a, -a.dot(b)).normalize(), A = V[i].clone().addScaledVector(a, -d), C = A.clone().addScaledVector(n1, R), n = Math.max(2, Math.round(ang / fine));
    straight(from, A); for (let k = 1; k < n; k++) { const q = ang * k / n, t = a.clone().multiplyScalar(Math.cos(q)).addScaledVector(n1, Math.sin(q)); put(C.clone().addScaledVector(n1, -R * Math.cos(q)).addScaledVector(a, R * Math.sin(q)), t); } from = V[i].clone().addScaledVector(b, d);
  }
  let y = new THREE.Vector3(0.12, 1, 0.07); return out.map(({ p, t }) => { y = y.clone().addScaledVector(t, -y.dot(t)).normalize(); return { p, x: new THREE.Vector3().crossVectors(y, t), y }; });
}
// A PIPE WITH A REAL WALL along such a way: its outside and its inside, both 'whole' for the ball (cut.js: what is
// between the two is filled, however flat the cut runs along the wall), so that it is hollow wherever it is cut, bends and all
function hollow(p, { circle }, surf, r, t, path, seg = 16, inside = path, within = seg) {
  const a = p.sweep(surf, circle(r, seg), path), b = p.sweep(surf, circle(r - t, within), inside); a.userData.cut = b.userData.cut = 'whole';
  const N = b.attributes.normal.array, ix = b.index.array; for (let i = 0; i < N.length; i++) N[i] = -N[i]; for (let i = 0; i < ix.length; i += 3) { const q = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = q; }
}
// a main: a thick white jacket to keep the cold in, a copper pipe inside it: two rings round a hollow where it is cut. (Both
// with the same number of sides, one set in the other; their bends inside coarser: only the ball ever shows them)
function main(p, T, pts, R) { const path = way(T, pts, R), rough = way(T, pts, R, 0.5); hollow(p, T, JACKET, 0.14, 0.02, path, 16, rough); hollow(p, T, T.COPPER, 0.118, 0.016, rough); }
const ring = (p, surf, r, w, at, axis, seg = 20) => p.cyl(surf, r, w, at, TURN[axis], seg);
// a joint: two dark plates face to face
function flange(p, at, axis, r = 0.2) { const k = 'xyz'.indexOf(axis); for (const s of [-1, 1]) { const q = [...at]; q[k] += s * 0.02; ring(p, s < 0 ? 'black' : 'gun', r, 0.034, q, axis); } }
// a round of tube flat to `axis`, for a wheel's rim
function rim(p, { THREE, circle }, surf, r, thick, at, axis, n = r > 0.18 ? 24 : 15) { const E = { x: [[0, 1, 0], [0, 0, 1]], y: [[0, 0, 1], [1, 0, 0]], z: [[1, 0, 0], [0, 1, 0]] }[axis].map((v) => new THREE.Vector3(...v)), o = new THREE.Vector3(...at), up = new THREE.Vector3().crossVectors(E[0], E[1]); return p.sweep(surf, circle(thick, 5), Array.from({ length: n }, (_, i) => { const a = i / n * Math.PI * 2, x = E[0].clone().multiplyScalar(Math.cos(a)).addScaledVector(E[1], Math.sin(a)); return { p: o.clone().addScaledVector(x, r), x, y: up.clone() }; }), { closed: true }); }
// a valve's hand wheel, its stem running back `stem` metres along the axis (s: which way it looks)
function wheel(p, T, at, axis, r, stem, s = 1, surf = 'orange') {
  rim(p, T, surf, r, Math.max(0.011, r * 0.09), at, axis); const k = 'xyz'.indexOf(axis), mid = [...at]; mid[k] -= s * stem / 2; ring(p, 'chrome', 0.014, stem, mid, axis, 6); ring(p, 'black', r * 0.2, 0.03, at, axis, 8);
  for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3 + 0.3, size = [0.02, 0.02, 0.02], rot = [0, 0, 0]; size[(k + 1) % 3] = 2 * r; rot[k] = a; p.box(surf, size, at, rot, { r: 0, cell: 2 }); }
}
// a dial facing +z: a dark rim, a white face, its marks (the last ones red), a needle `v` of the way round
function dial(p, at, r, v) {
  const [x, y, z] = at; p.cyl('black', r, 0.05, [x, y, z], TURN.z, 24); p.cyl('white2', r * 0.86, 0.052, [x, y, z + 0.002], TURN.z, 24);
  const mark = (q, a, w, h, c, up) => { const n = -(q - 0.5) * 4.2; p.decal('solid', w, h, [x + Math.sin(-n) * a, y + Math.cos(n) * a, z + 0.0285 + up], [0, 0, n], c); };
  for (let i = 0; i < 9; i++) mark(i / 8, r * 0.7, r * 0.07, r * (i % 2 ? 0.14 : 0.24), i > 6 ? '#b3261c' : '#1b1d1f', 0); mark(v, r * 0.3, r * 0.08, r * 0.72, '#c4451a', 0.001); p.cyl('black', r * 0.12, 0.012, [x, y, z + 0.032], TURN.z, 10);
}
const arrow = (p, at, rot) => p.decal('arrow', 0.34, 0.085, at, rot, '#26282b');

// THE MAINS, drawn in the plan's own places, from the point `from` they stand at
function mains(p, v, T) {
  const [ox, oz] = MAINS.from[v], W = (x, y, z) => [x - ox, y, z - oz], Y = MAINS.y, H = 7.27, F = MAINS.foot;
  if (v === 'pump') {
    // overhead: from the last pump to the wall; and low, from the tank to the last pump
    const L = PUMPS.at(-1) - RISER, low = 6.72; main(p, T, [W(L - 0.3, Y, H), W(MAINS.cold, Y, H), W(MAINS.cold, Y, 6.1)], 0.28); main(p, T, [W(MAINS.warm, 0.42, 6.98), W(MAINS.warm, 0.42, low), W(L - 0.25, 0.42, low)], 0.16);
    main(p, T, [W(MAINS.warm, Y, 6.1), W(MAINS.warm, Y, 7.4), W(MAINS.warm, 1.86, 7.4)], 0.26);
    for (const [x, y, z] of [[L - 0.3, Y, H], [L - 0.25, 0.42, low]]) { ring(p, 'black', 0.2, 0.04, W(x, y, z), 'x'); ring(p, 'gun', 0.17, 0.03, W(x - 0.03, y, z), 'x'); }    // (each main's blind end)
    for (const x of PUMPS) { for (const s of [-1, 1]) { for (const q of [-0.14, 0.14]) ring(p, 'black', 0.165, 0.035, W(x + s * RISER + q, Y, H), 'x'); ring(p, 'black', 0.13, 0.05, W(x + s * RISER, Y - 0.15, H), 'y', 18); } flange(p, W(x + 1.3 * (x > -7 ? -1 : 1), Y, H), 'x'); }
    // what it hangs from: a strap round it on two rods from the ceiling
    for (const x of [-13.35, -10.85, -8.72, -6.9]) { p.slab('black', x - 0.02 - ox, x + 0.02 - ox, Y - 0.16, Y - 0.145, H - 0.16 - oz, H + 0.16 - oz, { r: 0 }); for (const s of [-1, 1]) p.slab('black', x - 0.02 - ox, x + 0.02 - ox, Y - 0.16, 3.0, H + s * 0.152 - 0.008 - oz, H + s * 0.152 + 0.008 - oz, { r: 0 }); }
    for (const x of [-4.2, -7.75, -10.95]) p.slab('black', x - 0.06 - ox, x + 0.06 - ox, 0, 0.29, low - 0.1 - oz, low + 0.1 - oz, { r: 0.006 });
    // the big valve over the gauges, blue and orange rings, which way it runs
    p.box('gun', [0.34, 0.4, 0.4], W(-7.75, Y, H), null, { r: 0.03 }); for (const s of [-1, 1]) flange(p, W(-7.75 + s * 0.2, Y, H), 'x'); wheel(p, T, W(-7.75, Y, H + 0.42), 'z', 0.21, 0.24);
    for (const [x, c] of [[-5.72, BLUE], [-9.35, BLUE]]) ring(p, c, 0.1435, 0.13, W(x, Y, H), 'x', 18); arrow(p, W(-6.0, Y, H + 0.1425)); arrow(p, W(-9.67, Y, H + 0.1425)); arrow(p, W(-6.1, 0.42, low + 0.1425), [0, Math.PI, Math.PI]);
    ring(p, BLUE, 0.1435, 0.13, W(MAINS.cold, Y, 6.62), 'z', 18); ring(p, WARM, 0.1435, 0.13, W(MAINS.warm, Y, 6.7), 'z', 18); flange(p, W(MAINS.warm, 1.9, 7.4), 'y'); return;
  }
  // the machine room's side: out of the wall, down it to the floor, and in to the column's foot (at 45 degrees, side by side)
  const q = Math.SQRT1_2, end = (s) => [-q * F.out + s * F.apart / 2, q * F.out + s * F.apart / 2], down = 5.35;
  for (const [x, s, c, needle] of [[MAINS.cold, -1, BLUE, 0.3], [MAINS.warm, 1, WARM, 0.62]]) {
    const [ex, ez] = end(s), z = ez + (ex - x), path = [W(x, Y, 5.9), W(x, Y, down), W(x, F.y, down), W(x, F.y, z), W(ex, F.y, ez)]; hollow(p, T, JACKET, 0.14, 0.02, way(T, path, 0.26, 0.27), 14, way(T, path, 0.26, 0.6), 8);
    ring(p, c, 0.1435, 0.13, W(x, 1.75, down), 'y', 16); ring(p, c, 0.1435, 0.13, W(x, F.y, (z + down) / 2 - 0.1), 'z', 16); flange(p, W(x, 0.62, down), 'y');
    p.slab('black', x - 0.19 - ox, x + 0.19 - ox, 0.96, 1.26, down - 0.17 - oz, down + 0.17 - oz, { r: 0.03 }); wheel(p, T, W(x, 1.11, down - 0.34), 'z', 0.15, 0.2, -1);    // (a valve at the height of the hand)
    p.slab('black', x - 0.03 - ox, x + 0.03 - ox, 1.42, 1.5, down + 0.1 - oz, 5.8 - oz, { r: 0 }); ring(p, 'black', 0.155, 0.05, W(x, 1.46, down), 'y', 16);
    for (const k of [0.3, 0.75]) p.box('black', [0.36, 0.06, 0.09], [ex + (x - ex) * k - ox, 0.03, ez + (z - ez) * k - oz], [0, Math.PI / 4, 0], { r: 0 });
    arrow(p, W(x, 1.95, down - 0.1425), [0, Math.PI, s * Math.PI / 2]);
  }
  // the block they end in, bolted to the column's foot
  const at = (o, a, y) => W(-q * o + q * a, y, q * o + q * a), R = [0, -Math.PI / 4, 0];
  p.box('black', [1.0, 0.1, 0.56], at(2.68, 0, 0.05), R, { r: 0.01 }); p.box('white', [0.9, 0.38, 0.46], at(2.67, 0, 0.29), R, { r: 0.03 }); p.box('black', [0.78, 0.05, 0.36], at(2.67, 0, 0.49), R, { r: 0.01 });
  for (const s of [-1, 1]) { const g = p.cyl('black', 0.2, 0.05, [0, 0, 0], TURN.z, 18); g.rotateY(-Math.PI / 4).translate(...at(2.925, s * F.apart / 2 * Math.SQRT2, F.y + 0.035)); wheel(p, T, at(2.67, s * 0.22, 0.64), 'y', 0.1, 0.13, 1); }
}
// where a main goes through the wall: a square dark plate, yellow at its top and foot as the copper bars' plate has, and a
// ring of bolts. Its back at z = 0, the pipe's middle at y = 0
function collar(p, v) {
  p.slab('black', -0.31, 0.31, -0.29, 0.29, 0.05, 0.26, { r: 0.02 }); for (const s of [-1, 1]) p.slab('yellow', -0.27, 0.27, s * 0.25 - 0.018, s * 0.25 + 0.018, 0.26, 0.266, { r: 0.002 });
  p.cyl('gun', 0.21, 0.05, [0, 0, 0.285], TURN.z, 20); p.cyl(v === 'cold' ? BLUE : WARM, 0.158, 0.1, [0, 0, 0.33], TURN.z, 18); for (let i = 0; i < 6; i++) { const a = (i + 0.5) / 6 * Math.PI * 2; p.cyl('chrome', 0.014, 0.02, [Math.cos(a) * 0.184, Math.sin(a) * 0.184, 0.318], TURN.z, 5); }
}
// two pumps on a skid: each sucks from the low main behind it and lifts through a valve into the main overhead (labMain, whose
// middle is at z = 0.32, MAINS.y up). The motors are wound inside: seen only where the ball cuts one open
function pump(p, v, T) {
  const { tube, PI, COPPER } = T;
  p.slab('gun', -1.1, 1.1, 0, 0.12, 0.05, 1.15, { r: 0.012, cell: 0.8 }); p.slab('yellow', -1.1, 1.1, 0.03, 0.09, 1.15, 1.156, { r: 0.002, cell: 1 });
  for (const x of [-RISER, RISER]) {
    tube(p, 'orange', 0.24, 0.028, 'z', 0.56, 1.03, [x, 0.42], 24); p.cyl(COPPER, 0.185, 0.46, [x, 0.42, 0.74], [PI / 2, 0, 0], 18); p.cyl('chrome', 0.035, 0.62, [x, 0.42, 0.74], [PI / 2, 0, 0], 10); p.cyl('black', 0.26, 0.05, [x, 0.42, 0.6], [PI / 2, 0, 0], 24); p.cyl('black', 0.255, 0.05, [x, 0.42, 1.02], [PI / 2, 0, 0], 24); p.cyl('gun', 0.17, 0.04, [x, 0.42, 1.06], [PI / 2, 0, 0], 16);
    p.slab('black', x - 0.2, x + 0.2, 0.12, 0.24, 0.5, 0.95, { r: 0.01 }); p.slab('gun', x - 0.09, x + 0.09, 0.64, 0.74, 0.64, 0.84, { r: 0.01 });
    p.lathe('grey', [[0.001, 0.126], [0.3, 0.126], [0.3, 0.5], [0.2, 0.62], [0.11, 0.66], [0.11, 0.8], [0.001, 0.8]], 24, [x, 0, 0.32]);
    tube(p, JACKET, 0.09, 0.014, 'z', -0.23, 0.03, [x, 0.42], 16); p.cyl('black', 0.14, 0.05, [x, 0.42, -0.02], [PI / 2, 0, 0], 18);
    tube(p, JACKET, 0.085, 0.014, 'y', 0.78, MAINS.y - 0.06, [x, 0.32], 16); p.cyl('black', 0.13, 0.05, [x, 0.86, 0.32], null, 18);
    p.cyl('gun', 0.125, 0.22, [x, 1.2, 0.32], null, 18); for (const y of [1.08, 1.32]) p.cyl('black', 0.15, 0.03, [x, y, 0.32], null, 18); wheel(p, T, [x, 1.2, 0.6], 'z', 0.12, 0.2);
    dial(p, [x, 1.62, 0.44], 0.075, 0.45 + 0.1 * x); p.cyl('chrome', 0.012, 0.06, [x, 1.62, 0.41], [PI / 2, 0, 0], 8);
  }
}
// THE COOLING TANK: white, on four legs, a blue band, a glass down its front that shows how full it is, and a drain cock that
// drips over a grate in the floor. Its middle at x = z = 0; the warm pipe comes in at the top, the low main leaves at the back
function tank(p, v, T) {
  const { tube } = T, R = 0.54, a = 0.24, b = 1.62;
  for (const s of [-1, 1]) for (const t of [-1, 1]) { p.slab('black', s * 0.33 - 0.035, s * 0.33 + 0.035, 0, a + 0.06, t * 0.33 - 0.035, t * 0.33 + 0.035, { r: 0.006 }); }
  tube(p, 'white2', R, 0.02, 'y', a, b, [0, 0], 36); p.lathe('white2', [[0.001, a - 0.06], [0.3, a - 0.04], [R + 0.01, a + 0.012], [R + 0.01, a + 0.034], [0.001, a + 0.03]], 32); p.lathe('white2', [[0.001, b - 0.012], [R + 0.01, b - 0.022], [R + 0.01, b + 0.01], [R - 0.02, b + 0.07], [0.36, b + 0.18], [0.001, b + 0.22]], 32);
  for (const y of [a + 0.06, b - 0.05]) tube(p, 'black', R + 0.014, 0.014, 'y', y - 0.025, y + 0.025, [0, 0], 32); tube(p, BLUE, R + 0.006, 0.006, 'y', 1.14, 1.32, [0, 0], 32);
  p.slab('black', -0.05, 0.05, 0.4, 1.06, R - 0.02, R + 0.03, { r: 0.008 }); p.decal('solid', 0.045, 0.56, [0, 0.73, R + 0.0315], null, '#c9d3d6'); p.decal('solid', 0.045, 0.4, [0, 0.65, R + 0.0325], null, '#3f8fb5'); for (let i = 0; i < 5; i++) p.decal('solid', 0.05, 0.008, [0.085, 0.49 + i * 0.12, R + 0.004], [0, 0.12, 0], '#26282b');
  p.decal('label:COOLANT', 0.56, 0.14, [0, 1.47, R + 0.004], null, '#26282b'); dial(p, [-0.24, 0.86, R - 0.02], 0.085, 0.7);
  p.cyl('gun', 0.03, 0.14, [0.27, 0.33, 0.5], TURN.z, 10); p.cyl('gun', 0.028, 0.16, [0.27, 0.27, 0.57], null, 10); wheel(p, T, [0.27, 0.42, 0.57], 'y', 0.05, 0.07, 1, 'red');
  grate(p, 0.27 - 0.17, 0.27 + 0.17, 0.4, 0.74);
}
// a grate in the floor: a dark hollow, a steel edge round it and bars across (x from, to, z from, to)
function grate(p, x0, x1, z0, z1, along = false) {
  p.slab('rubber', x0, x1, 0.001, 0.004, z0, z1, { r: 0, cell: 2 }); const e = 0.022, h = 0.013; for (const s of [0, 1]) { p.slab('rail', x0, x1, 0, h, s ? z1 - e : z0, s ? z1 : z0 + e, { r: 0, cell: 2 }); p.slab('rail', s ? x1 - e : x0, s ? x1 : x0 + e, 0, h, z0 + e, z1 - e, { r: 0, cell: 2 }); }
  const n = Math.round((x1 - x0) / (along ? 0.075 : 0.045)); for (let i = 1; i < n; i++) { const x = x0 + (x1 - x0) * i / n; p.slab('rail', x - 0.009, x + 0.009, 0.004, 0.011, z0 + e, z1 - e, { r: 0, cell: 2, skip: ['-y', '+z', '-z'] }); }
}
// a board of three big dials on two posts, with a row of switches, facing the door. Its back at z = 0
function gauges(p) {
  for (const s of [-1, 1]) { p.slab('black', s * 0.55 - 0.03, s * 0.55 + 0.03, 0, 1.78, 0.06, 0.12, { r: 0.008 }); p.slab('black', s * 0.55 - 0.08, s * 0.55 + 0.08, 0, 0.03, 0, 0.26, { r: 0.006 }); }
  p.slab('white', -0.64, 0.64, 1.0, 1.72, 0.12, 0.2, { r: 0.02 }); p.slab('dark', -0.59, 0.59, 1.2, 1.67, 0.2, 0.206, { r: 0.004 }); p.slab('dark', -0.64, 0.64, 0.32, 0.38, 0.07, 0.11, { r: 0.006 });
  [0.38, 0.55, 0.72].forEach((v, i) => dial(p, [-0.42 + i * 0.42, 1.44, 0.21], 0.17, v));
  for (let i = 0; i < 6; i++) { const x = -0.5 + i * 0.2; p.slab('black', x - 0.03, x + 0.03, 1.06, 1.14, 0.2, 0.208, { r: 0 }); p.box(i === 4 ? 'orange' : 'rail', [0.02, 0.05, 0.03], [x, 1.1, 0.22], [i === 4 ? 0.5 : -0.5, 0, 0], { r: 0 }); p.glowSlab(i === 4 ? [1.7, 0.75, 0.06] : [0.12, 1.5, 0.35], x + 0.045, x + 0.065, 1.09, 1.11, 0.2, 0.205); }
  p.light([0, 1.1, 0.4], 0.1, [0.4, 1, 0.5], Z, 1.5);
}
// a rack of spare pipe: lengths of several widths lying on its arms, open at the ends, and joints and a wheel on the shelf
// under them. Its middle at z = 0
function rack(p, v, T) {
  const { tube, COPPER } = T;
  for (const x of [-0.95, 0.95]) { for (const z of [-0.3, 0.26]) p.slab('black', x - 0.03, x + 0.03, 0, z < 0 ? 1.95 : 0.5, z - 0.03, z + 0.03, { r: 0 }); p.slab('black', x - 0.03, x + 0.03, 0.02, 0.08, -0.27, 0.23, { r: 0 }); for (const y of [0.92, 1.36, 1.78]) { p.slab('orange', x - 0.025, x + 0.025, y, y + 0.05, -0.27, 0.22, { r: 0 }); p.slab('orange', x - 0.025, x + 0.025, y + 0.05, y + 0.12, 0.19, 0.22, { r: 0 }); } }
  p.slab('gun', -0.98, 0.98, 0.46, 0.5, -0.33, 0.29, { r: 0.006 }); p.slab('black', -0.92, 0.92, 1.88, 1.93, -0.32, -0.28, { r: 0 });
  const lay = (y, L) => { let z = -0.255; for (const [s, r, a, b] of L) { z += r; tube(p, s, r, r * 0.12, 'x', a, b, [y + 0.052 + r, z], 16); z += r + 0.006; } };
  lay(0.92, [[JACKET, 0.1, -1.25, 1.2], [JACKET, 0.1, -1.2, 1.3]]); lay(1.36, [['rail', 0.06, -1.3, 1.1], [COPPER, 0.045, -1.1, 1.25], [COPPER, 0.045, -1.15, 1.05], ['rail', 0.06, -1.05, 1.3]]); lay(1.78, [[BLUE, 0.05, -1.2, 1.15], [WARM, 0.05, -1.25, 1.0], ['cable', 0.04, -1.1, 1.2]]);
  for (const [x, n] of [[-0.68, 3], [-0.28, 2]]) for (let i = 0; i < n; i++) p.cyl(i % 2 ? 'gun' : 'black', 0.17, 0.045, [x, 0.525 + i * 0.05, 0.0], null, 20); hollow(p, T, 'rail', 0.085, 0.012, way(T, [[0.06, 0.5, 0.0], [0.06, 0.74, 0.0], [0.34, 0.74, 0.0]], 0.16), 12); ring(p, 'black', 0.12, 0.03, [0.33, 0.74, 0], 'x', 16); ring(p, 'black', 0.12, 0.03, [0.06, 0.52, 0], 'y', 16);
  wheel(p, T, [0.68, 0.53, 0.0], 'y', 0.15, 0.03); p.slab('orange', -0.75, -0.2, 0, 0.26, -0.2, 0.2, { r: 0.012 }); p.slab('white2', 0.0, 0.62, 0, 0.32, -0.22, 0.2, { r: 0.012 });
}
// a drum of coolant, a hoop at a third and two thirds, a band in its colour
function drum(p, v) {
  const R = 0.28, blue = v.startsWith('grey'); p.lathe(blue ? 'grey' : 'white2', [[0.001, 0.02], [R - 0.01, 0.02], [R, 0], [R + 0.006, 0.012], [R - 0.004, 0.03], [R - 0.004, 0.27], [R + 0.01, 0.29], [R - 0.004, 0.31], [R - 0.004, 0.56], [R + 0.01, 0.58], [R - 0.004, 0.6], [R - 0.004, 0.85], [R + 0.006, 0.868], [R, 0.88], [R - 0.012, 0.86], [0.001, 0.86]], 22);
  p.cyl('black', 0.035, 0.025, [0.13, 0.872, 0.08], null, 12); p.cyl('black', 0.02, 0.02, [-0.15, 0.87, -0.06], null, 10); p.slab(blue ? 'white2' : 'orange', -0.13, 0.13, 0.36, 0.52, R - 0.02, R + 0.004, { r: 0 }); p.decal('label:COOLANT', 0.24, 0.06, [0, 0.44, R + 0.0045], null, '#26282b');
  if (+v.split(' ')[1]) for (const part of p.parts) part.geo.rotateY(+v.split(' ')[1] * Math.PI / 180);
}
export const parts = {
  labPump: { name: 'Pumps', variants: ['pair'], foot: [2.2, 2.2, 1.4], sizes: { pair: [-1.1, 1.1, -0.23, 1.16, 0, 2.14] }, build: pump },
  labMain: { name: 'Coolant mains', variants: ['pump', 'machine'], foot: [11, 2.5, 1.5], loose: true, build: mains },
  labCollar: { name: 'Pipe through a wall', variants: ['cold', 'warm'], foot: [0.6, 0.6, 0.3], hung: 0.31, build: collar },
  labTank: { name: 'Cooling tank', variants: ['coolant'], foot: [1.1, 1.9, 1.3], sizes: { coolant: [-0.55, 0.55, -0.55, 0.74, 0, 1.84] }, build: tank },
  labGauges: { name: 'Gauge board', variants: ['three'], foot: [1.4, 1.8, 0.3], sizes: { three: [-0.64, 0.64, 0, 0.26, 0, 1.78] }, build: gauges },
  labDrain: { name: 'Floor drain', variants: ['long'], foot: [4, 0.02, 0.26], sizes: { long: [-1.99, 1.99, -0.13, 0.13, 0, 0.01] }, build: (p) => grate(p, -1.99, 1.99, -0.13, 0.13, true) },
  labPipeRack: { name: 'Spare pipe', variants: ['spares'], foot: [2.6, 2, 0.7], sizes: { spares: [-1.3, 1.3, -0.33, 0.29, 0, 1.95] }, build: rack },
  labDrum: { name: 'Coolant drum', variants: ['white', 'grey'], accepts: (v) => /^(white|grey)( -?\d+)?$/.test(v), foot: [0.6, 0.9, 0.6], sizes: { white: [-0.29, 0.29, -0.29, 0.29, 0, 0.88], grey: [-0.29, 0.29, -0.29, 0.29, 0, 0.88] }, build: drum },
};
