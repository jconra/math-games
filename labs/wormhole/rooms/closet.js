// THE CLOSET: the cleaner's cupboard and the safety things. Coats and hard hats on hooks, a mop in its bucket, bottles and
// cloths on a shelf, a first-aid box, a torch on its charger, two lockers. (A room's file: README.md.)

export function furnish({ P, on, N, W, S, E, BOX }) {
  return [
    P('closetShelf', 3.24, 6.7, N, 'cleaning'), P('cabinet', 4.75, 6.42, N, 'double'), P('cabinet', 5.58, 7.78, E, 'double'),
    P('closetHooks', 2.25, 8.05, W, 'coats'), P('closetMop', 2.72, 9.32, S, 'bucket 20'), P('closetSign', 2.75, 8.6, W, 'wet 12'), P('closetTools', 2.95, 9.78, S, 'broom'),
    P('closetAid', 5.78, 8.8, E, 'box'), P('closetTorch', 5.78, 9.3, E, 'charger'), P('crate', 5.3, 8.98, E, 'small'), P('closetStool', 3.75, 7.35, N, 'steps -12'),
  ];
}
// (no rib behind the coats)
export const shell = { floor: () => 'tread', bare: { 1: [[7.5, 8.5]] } };
export const views = { closet: { label: 'Closet', tip: 'The mop and bottles, coats and hard hats, the first-aid box and a torch on its charger.', from: () => [[4.5, 1.65, 9.55], [3.35, 1.05, 6.9], 72] } };

// ── the parts only this room has ──
const HIVIS = { c: '#e8651a', r: 0.85, m: 0, w: 0.15 }, LABCOAT = { c: '#d3d4d0', r: 0.9, m: 0, w: 0.1 }, RAIN = { c: '#2a3542', r: 0.6, m: 0, w: 0.15 }, SILVER = { c: '#c9d0c4', r: 0.25, m: 0.3, w: 0 }, YELLOW = { c: '#d8ad22', r: 0.5, m: 0, w: 0.3 }, BLUE = { c: '#2c6f9e', r: 0.4, m: 0, w: 0.1 }, GREEN = { c: '#2f8a4b', r: 0.45, m: 0, w: 0.1 }, WOOD = { c: '#a27b4c', r: 0.7, m: 0, w: 0.3 }, STRING = { c: '#c8c3b4', r: 1, m: 0, w: 0.1 }, PAPER = { c: '#e4e2da', r: 0.9, m: 0, w: 0.05 };
function spin(p, deg, { THREE, PI }) { if (!+deg) return; const m = new THREE.Matrix4().makeRotationY(+deg * PI / 180); for (const part of p.parts) part.geo.applyMatrix4(m); }
// a tube along some points, thick r[i] at each
function limb(p, T, surf, pts, r, sides = 7) { const { THREE } = T, q = pts.map((a) => new THREE.Vector3(...a)), c = T.circle(1, sides); return p.sweep(surf, { pts: c.pts.map(([a, b]) => [a * r, b * r * 0.75]), nrm: c.nrm }, q.map((a, i) => { const t = q[Math.min(q.length - 1, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(), y = new THREE.Vector3(0, 0, 1); y.addScaledVector(t, -y.dot(t)).normalize(); return { p: a, x: new THREE.Vector3().crossVectors(y, t), y }; }), { caps: true }); }
// cloth hanging round: rings from the top down, each [y, half width, half depth], n corners round, folds deeper toward the hem
function drape(p, T, surf, x, z, rows, n = 16, fold = 0.012, out = 0) {
  const pos = [], nor = [], ix = [], P = (j, i) => { const [y, w, d] = rows[j], t = i / n * Math.PI * 2, k = 1 + fold * (j / (rows.length - 1)) * Math.sin(t * 5 + j * 0.4) / 0.1; return new T.THREE.Vector3(x + Math.cos(t) * (w * k + out), y, z + Math.sin(t) * (d * k + out)); };
  for (let j = 0; j < rows.length; j++) for (let i = 0; i <= n; i++) { const a = P(j, i), u = P(j, i + 1).sub(P(j, i - 1)), v = P(Math.min(rows.length - 1, j + 1), i).sub(P(Math.max(0, j - 1), i)), m = u.cross(v).normalize(); if (m.x * Math.cos(i / n * Math.PI * 2) + m.z * Math.sin(i / n * Math.PI * 2) < 0) m.negate(); pos.push(a.x, a.y, a.z); nor.push(m.x, m.y, m.z); }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; ix.push(a, b, c, b, d, c); }
  const g = new T.THREE.BufferGeometry(), F = T.THREE.Float32BufferAttribute; g.setAttribute('position', new F(pos, 3)); g.setAttribute('normal', new F(nor, 3)); g.setAttribute('uv', new F(pos.filter((_, i) => i % 3 < 2), 2)); g.setIndex(ix); return p.add('solid', g, surf);
}

// COATS AND HARD HATS on a black board of hooks, 1.9 m long, its back at z = 0: two bright work coats with silver bands, a lab
// coat, a rain coat; four hats on the pegs above
function hooks(p, v, T) {
  const { PI } = T; p.slab('black', -0.95, 0.95, 1.62, 1.74, 0, 0.03, { r: 0.004, cell: 0.8 }); p.slab('black', -0.95, 0.95, 1.98, 2.06, 0, 0.03, { r: 0.004, cell: 0.8 });
  for (const x of [-0.72, -0.24, 0.24, 0.72]) { p.cyl('chrome', 0.008, 0.09, [x, 1.68, 0.07], [PI / 2, 0, 0], 6); p.cyl('chrome', 0.014, 0.014, [x, 1.683, 0.118], [PI / 2, 0, 0], 8); p.cyl('chrome', 0.008, 0.12, [x, 2.0, 0.08], [PI / 2 - 0.3, 0, 0], 6); }
  [[-0.72, HIVIS, 0.86, 1], [-0.24, LABCOAT, 0.72, 0], [0.24, RAIN, 0.66, 0], [0.72, HIVIS, 0.92, 1]].forEach(([x, c, hem, bands], i) => {
    const z = 0.125, at = (y) => { const t = (1.6 - y) / (1.6 - hem); return [0.185 + 0.035 * t, 0.07 + 0.012 * t]; };
    drape(p, T, c, x, z, [[1.68, 0.03, 0.02], [1.645, 0.075, 0.045], [1.585, 0.165, 0.062], ...[0.2, 0.45, 0.7, 1].map((t) => { const y = 1.6 - t * (1.6 - hem); return [y, ...at(y)]; })]);
    if (bands) for (const y of [1.18, 1.03]) drape(p, T, SILVER, x, z, [[y + 0.028, ...at(y)], [y - 0.028, ...at(y)]], 16, 0.006, 0.005);
    for (const s of [-1, 1]) { limb(p, T, c, [[x + s * 0.15, 1.585, z], [x + s * 0.2, 1.5, z + 0.005], [x + s * 0.218, 1.28, z + 0.012], [x + s * 0.205, 1.02 + i * 0.012, z + 0.02]], 0.048); if (bands) limb(p, T, SILVER, [[x + s * 0.215, 1.2, z + 0.014], [x + s * 0.212, 1.15, z + 0.016]], 0.0505); }
    if (c === LABCOAT || c === RAIN) { p.slab('dark', x - 0.002, x + 0.002, hem + 0.02, 1.5, z + 0.074, z + 0.0765, { r: 0 }); for (let k = 0; k < 4; k++) p.cyl(c === RAIN ? 'chrome' : 'grey', 0.008, 0.006, [x + 0.018, 1.42 - k * 0.13, z + 0.076], [PI / 2, 0, 0], 6); }
  });
  // (a hat: its dome, the ridge along it, the peak; hung by its band, tipped a little, its peak out into the room)
  [[-0.72, 'white2'], [-0.24, 'orange'], [0.24, YELLOW], [0.72, 'orange']].forEach(([x, c], i) => {
    const q = new (p.constructor)(); q.lathe(c, [[0.118, 0], [0.135, 0], [0.128, 0.03], [0.118, 0.075], [0.09, 0.118], [0.045, 0.142], [0.001, 0.148]], 14); q.lathe(c, [[0.13, 0.002], [0.152, -0.004], [0.152, 0.004], [0.13, 0.012]], 14); q.box(c, [0.028, 0.02, 0.19], [0, 0.138, 0], null, { r: 0 }); q.box(c, [0.2, 0.008, 0.07], [0, 0.0, 0.165], [0.2, 0, 0], { r: 0 }); q.cyl('dark', 0.118, 0.004, [0, 0.004, 0], null, 12);
    const m = new T.THREE.Matrix4().compose(new T.THREE.Vector3(x, 1.905, 0.17), new T.THREE.Quaternion().setFromEuler(new T.THREE.Euler(0.42, 0, (i % 2 ? 1 : -1) * 0.08)), new T.THREE.Vector3(1, 1, 1)); for (const part of q.parts) { part.geo.applyMatrix4(m); p.parts.push(part); }
  });
}

// A MOP IN ITS BUCKET: a yellow tub on castors, the wringer on its rim, the mop leaning in it
function mop(p, v, T) {
  const { PI } = T; p.lathe(YELLOW, [[0.001, 0.07], [0.15, 0.07], [0.19, 0.37], [0.2, 0.37], [0.2, 0.39], [0.178, 0.39], [0.142, 0.085], [0.001, 0.085]], 14).scale(1.2, 1, 0.9); p.lathe({ c: '#55656a', r: 0.15, m: 0, w: 0 }, [[0.17, 0.25], [0.001, 0.25]], 14).scale(1.2, 1, 0.9);
  for (const s of [-1, 1]) for (const t of [-1, 1]) { p.cyl('rubber', 0.03, 0.025, [s * 0.15, 0.03, t * 0.1], [0, 0, PI / 2], 8); p.slab('gun', s * 0.15 - 0.012, s * 0.15 + 0.012, 0.04, 0.08, t * 0.1 - 0.012, t * 0.1 + 0.012, { r: 0 }); }
  p.slab('dark', 0.03, 0.2, 0.3, 0.47, -0.12, 0.12, { r: 0.01 }); p.slab('black', 0.05, 0.18, 0.465, 0.475, -0.1, 0.1, { r: 0 }); p.box('gun', [0.02, 0.3, 0.02], [0.2, 0.58, 0.1], [0.3, 0, -0.15], { r: 0 }); p.box('orange', [0.03, 0.1, 0.03], [0.222, 0.72, 0.142], [0.3, 0, -0.15], { r: 0 });
  limb(p, T, WOOD, [[-0.08, 0.3, 0.0], [-0.1, 0.9, -0.05], [-0.12, 1.45, -0.1]], 0.0135, 8); p.box('orange', [0.13, 0.05, 0.05], [-0.079, 0.33, 0], [0, 0.3, 0.04], { r: 0 }); for (let i = 0; i < 11; i++) { const a = i / 11 * PI * 2; limb(p, T, STRING, [[-0.079 + Math.cos(a) * 0.045, 0.325, Math.sin(a) * 0.02], [-0.079 + Math.cos(a) * 0.075, 0.27, Math.sin(a) * 0.06], [-0.079 + Math.cos(a) * 0.07, 0.17, Math.sin(a) * 0.07]], 0.013, 5); }
  spin(p, v.split(' ')[1], T);
}
// A FOLDING SIGN for a wet floor: two yellow boards leaning together, a black mark on each
function sign(p, v, T) { const { PI } = T; for (const s of [-1, 1]) { const t = s * 0.2; p.box(YELLOW, [0.28, 0.6, 0.014], [0, 0.302, s * 0.065], [-t, 0, 0], { r: 0 }); const at = (y, z) => [0, 0.302 + y * Math.cos(t), s * (0.065 - y * Math.sin(0.2) + z)]; p.box('black', [0.018, 0.16, 0.004], at(0.08, 0.009), [-t, 0, 0], { r: 0 }); p.box('black', [0.02, 0.022, 0.004], at(-0.04, 0.009), [-t, 0, 0], { r: 0 }); for (const k of [-1, 1]) p.box('black', [0.2, 0.012, 0.004], [k * 0.049, ...at(0.045, 0.0085).slice(1)], [-t, 0, k * -1.05], { r: 0 }); p.box('black', [0.21, 0.012, 0.004], at(-0.075, 0.0085), [-t, 0, 0], { r: 0 }); } p.cyl('black', 0.012, 0.2, [0, 0.597, 0], [0, 0, PI / 2], 6); spin(p, v.split(' ')[1], T); }
// A BROOM, A SQUEEGEE AND A DUSTPAN on clips on the wall; the back at z = 0
function tools(p, v, { PI }) {
  p.slab('black', -0.32, 0.32, 1.38, 1.43, 0, 0.025, { r: 0 }); for (const x of [-0.2, 0.05]) p.slab('grey', x - 0.022, x + 0.022, 1.385, 1.425, 0.025, 0.07, { r: 0 });
  p.cyl(WOOD, 0.012, 1.2, [-0.2, 1.05, 0.05], null, 8); p.slab('red', -0.34, -0.06, 0.4, 0.46, 0.03, 0.08, { r: 0.008 }); for (let i = 0; i < 9; i++) p.box({ c: '#2f343a', r: 1, m: 0, w: 0.1 }, [0.03, 0.09, 0.045], [-0.32 + i * 0.03, 0.36, 0.055], [0, 0, (i - 4) * -0.04], { r: 0 });
  p.cyl('chrome', 0.011, 1.15, [0.05, 1.05, 0.05], null, 8); p.slab('gun', -0.04, 0.14, 0.44, 0.475, 0.035, 0.065, { r: 0 }); p.slab('rubber', -0.045, 0.145, 0.41, 0.44, 0.045, 0.054, { r: 0 });
  p.cyl('chrome', 0.006, 0.05, [0.25, 1.4, 0.05], [PI / 2, 0, 0], 6); p.slab('orange', 0.235, 0.265, 1.2, 1.41, 0.045, 0.06, { r: 0 }); p.slab('orange', 0.14, 0.36, 0.98, 1.2, 0.03, 0.036, { r: 0 }); for (const x of [0.14, 0.36]) p.slab('orange', x - 0.004, x + 0.004, 0.98, 1.2, 0.036, 0.08, { r: 0 }); p.slab('orange', 0.14, 0.36, 1.19, 1.2, 0.036, 0.08, { r: 0 });
}
// THE SHELF, 1.6 m wide with white ends, its middle at z = 0: big cans of cleaner, spray bottles, paper towels, cloths, a bucket
function shelf(p, v, T) {
  const X = 0.8, D = 0.24, Y = [0.1, 0.68, 1.22, 1.74]; for (const s of [-1, 1]) p.slab('white', s * (X - 0.012) - 0.012, s * (X - 0.012) + 0.012, 0, 1.95, -D, D, { r: 0, cell: 0.8 }); for (const y of Y) p.slab('white2', -X + 0.024, X - 0.024, y, y + 0.025, -D, D, { r: 0, cell: 0.7 }); p.slab('dark', -X, X, 0.1, 1.95, -D - 0.008, -D, { r: 0, cell: 1 });
  const [a, b, c, d] = Y.map((y) => y + 0.025);
  // cans with a handle and a cap; a stack of buckets
  for (const [x, s, k] of [[-0.64, BLUE, 'white2'], [-0.4, BLUE, 'white2'], [-0.16, 'white2', 'orange']]) { p.slab(s, x - 0.1, x + 0.1, a, a + 0.27, -0.08, 0.1, { r: 0.012 }); p.slab(s, x - 0.09, x - 0.02, a + 0.27, a + 0.33, -0.03, 0.05, { r: 0 }); p.slab(s, x - 0.02, x + 0.08, a + 0.31, a + 0.335, -0.012, 0.03, { r: 0 }); p.slab(s, x + 0.06, x + 0.09, a + 0.27, a + 0.335, -0.012, 0.03, { r: 0 }); p.cyl(k, 0.024, 0.035, [x - 0.055, a + 0.347, 0.01], null, 8); p.slab(PAPER, x - 0.07, x + 0.07, a + 0.06, a + 0.19, 0.1, 0.102, { r: 0 }); p.slab(s === BLUE ? BLUE : 'orange', x - 0.05, x + 0.05, a + 0.13, a + 0.17, 0.102, 0.103, { r: 0 }); }
  for (let i = 0; i < 3; i++) p.lathe(i === 1 ? 'grey' : 'red', [[0.001, 0.0], [0.1, 0.0], [0.14, 0.26], [0.15, 0.26], [0.15, 0.275], [0.13, 0.275], [0.095, 0.02], [0.001, 0.02]], 14, [0.42, a + i * 0.045, 0.02]);
  // spray bottles in a row, no two neighbours alike, and a box of sponges
  const spray = (x, y, z, s) => { p.lathe(s, [[0.001, 0], [0.036, 0], [0.038, 0.02], [0.037, 0.12], [0.016, 0.165], [0.014, 0.18], [0.001, 0.18]], 10, [x, y, z]); p.slab('white2', x - 0.014, x + 0.014, y + 0.18, y + 0.215, z - 0.025, z + 0.045, { r: 0 }); p.box('red', [0.01, 0.045, 0.01], [x, y + 0.17, z + 0.038], [-0.4, 0, 0], { r: 0 }); p.slab(PAPER, x - 0.02, x + 0.02, y + 0.04, y + 0.1, z + 0.0355, z + 0.0385, { r: 0 }); };
  [[-0.7, BLUE], [-0.59, GREEN], [-0.48, BLUE], [-0.36, 'orange'], [-0.25, BLUE], [-0.13, GREEN]].forEach(([x, s], i) => spray(x, b, 0.08 - (i % 2) * 0.05, s)); p.slab('dark', 0.05, 0.36, b, b + 0.13, -0.12, 0.14, { r: 0 }); for (let i = 0; i < 4; i++) p.box(i % 2 ? YELLOW : GREEN, [0.06, 0.05, 0.12], [0.095 + i * 0.073, b + 0.13, 0.02], [0, i * 0.3, 0.1 * (i - 1)], { r: 0 }); for (const [x, y] of [[0.5, 0], [0.63, 0], [0.565, 0.115]]) p.cyl(PAPER, 0.06, 0.1, [x, b + 0.06 + y, 0.05], [T.PI / 2, 0, 0], 12);
  // folded cloths in three stacks, paper towels standing
  for (const [x, n, C] of [[-0.6, 6, [BLUE, 'white2']], [-0.3, 4, ['orange', 'orange']], [0.0, 7, ['white2', 'grey']]]) for (let i = 0; i < n; i++) p.box(C[i % 2], [0.24, 0.032, 0.28], [x + (i % 3 - 1) * 0.006, c + 0.017 + i * 0.034, 0.02], [0, (i % 3 - 1) * 0.04, 0], { r: 0.012 }); for (const x of [0.24, 0.41, 0.58]) { p.cyl(PAPER, 0.072, 0.24, [x, c + 0.12, 0.04], null, 14); p.cyl({ c: '#8a6a40', r: 0.9, m: 0, w: 0 }, 0.02, 0.242, [x, c + 0.12, 0.04], null, 8); }
  // the top: a case, a box of rags
  p.slab('orange', -0.68, -0.2, d, d + 0.2, -0.18, 0.18, { r: 0.012 }); p.slab('black', -0.5, -0.38, d + 0.09, d + 0.12, 0.18, 0.19, { r: 0 }); p.slab({ c: '#a5814f', r: 0.9, m: 0, w: 0.3 }, 0.08, 0.62, d, d + 0.24, -0.19, 0.19, { r: 0 });
}
// THE FIRST-AID BOX: a white case, a green square with a white cross; its back at z = 0
function aid(p) { p.slab('white2', -0.2, 0.2, 1.36, 1.68, 0, 0.13, { r: 0.012 }); p.slab('grey', -0.202, 0.202, 1.515, 1.523, 0.01, 0.131, { r: 0 }); p.slab(GREEN, -0.1, 0.1, 1.42, 1.62, 0.13, 0.133, { r: 0 }); p.slab(PAPER, -0.075, 0.075, 1.497, 1.543, 0.133, 0.1345, { r: 0 }); p.slab(PAPER, -0.023, 0.023, 1.445, 1.595, 0.133, 0.1345, { r: 0 }); for (const x of [-0.14, 0.14]) p.slab('chrome', x - 0.015, x + 0.015, 1.5, 1.54, 0.13, 0.138, { r: 0 }); p.slab('grey', -0.05, 0.05, 1.68, 1.7, 0.05, 0.08, { r: 0 }); }
// A TORCH ON ITS CHARGER: an orange hand lamp lying in a black cradle on the wall, a small green light under it (the kit's own
// glow: it goes out with the power). The back at z = 0
function torch(p, v, { PI }) {
  p.slab('black', -0.15, 0.15, 1.38, 1.6, 0, 0.025, { r: 0.006 }); for (const x of [-0.07, 0.09]) { p.slab('black', x - 0.015, x + 0.015, 1.42, 1.45, 0.025, 0.13, { r: 0 }); p.slab('black', x - 0.015, x + 0.015, 1.45, 1.5, 0.118, 0.13, { r: 0 }); }
  p.lathe('orange', [[0.001, 0], [0.028, 0], [0.03, 0.02], [0.028, 0.17], [0.045, 0.2], [0.05, 0.25], [0.044, 0.25], [0.02, 0.235], [0.001, 0.235]], 14, [0.12, 1.485, 0.072], [0, 0, PI / 2]); p.lathe('black', [[0.031, 0.03], [0.0315, 0.13]], 14, [0.12, 1.485, 0.072], [0, 0, PI / 2]); p.lathe('chrome', [[0.0505, 0.235], [0.053, 0.24], [0.053, 0.256], [0.044, 0.256]], 14, [0.12, 1.485, 0.072], [0, 0, PI / 2]); p.slab('red', 0.02, 0.04, 1.514, 1.522, 0.062, 0.082, { r: 0 });
  p.glowSlab('green', 0.1, 0.118, 1.4, 1.412, 0.025, 0.028); p.light([0.1, 1.4, 0.08], 0.05, [0.2, 1, 0.4], [0, 0, 1], 0.9); p.slab('cable', -0.006, 0.006, 1.16, 1.38, 0.002, 0.014, { r: 0 }); p.slab('grey', -0.04, 0.04, 1.09, 1.17, 0, 0.02, { r: 0 });
}
// A FOLDING STEP of two treads
function stool(p, v, T) { for (const s of [-1, 1]) { p.box('orange', [0.022, 0.5, 0.04], [s * 0.19, 0.245, 0.12], [-0.32, 0, 0], { r: 0 }); p.box('gun', [0.022, 0.47, 0.03], [s * 0.17, 0.233, -0.08], [0.25, 0, 0], { r: 0 }); } p.slab('black', -0.2, 0.2, 0.44, 0.465, -0.09, 0.11, { r: 0.006 }); p.slab('black', -0.18, 0.18, 0.2, 0.225, 0.04, 0.24, { r: 0.006 }); spin(p, v.split(' ')[1], T); }

const def = (name, sizes, build, more) => ({ name, variants: Object.keys(sizes), accepts: (v) => v.split(' ')[0] in sizes, sizes, build, ...more });
export const parts = {
  closetShelf: def('Cleaning shelf', { cleaning: [-0.8, 0.8, -0.25, 0.24, 0, 2.0] }, shelf, { foot: [1.6, 2, 0.5] }), closetHooks: def('Coats and hard hats', { coats: [-0.98, 0.99, 0, 0.35, 0.66, 2.08] }, hooks, { foot: [2, 2.2, 0.3], hung: 0.99 }),
  closetMop: def('Mop and bucket', { bucket: [-0.23, 0.24, -0.18, 0.18, 0, 1.45] }, mop), closetSign: def('Wet floor sign', { wet: [-0.14, 0.14, -0.13, 0.13, 0.01, 0.61] }, sign), closetTools: def('Broom, squeegee, dustpan', { broom: [-0.34, 0.36, 0, 0.08, 0.31, 1.65] }, tools, { hung: 0.36 }),
  closetAid: def('First-aid box', { box: [-0.2, 0.2, 0, 0.14, 1.36, 1.7] }, aid, { hung: 0.21 }), closetTorch: def('Torch on its charger', { charger: [-0.15, 0.15, 0, 0.13, 1.09, 1.6] }, torch, { hung: 0.15 }), closetStool: def('Folding step', { steps: [-0.2, 0.2, -0.15, 0.24, 0, 0.49] }, stool),
};
