// THE STORE ROOM: what the lab runs on. Three shelves, each its own (gloves and filters, cable, spare coil sections in copper),
// gas bottles chained to the wall, drums, a packing bench under its list, a hand trolley. (A room's file: README.md.)

const TOP = 0.92;                                         // (how high the packing bench is)
export function furnish({ P, on, N, W, S, E, BOX }) {
  return [
    // (the ball's edge comes down through the coil sections and through the row of bottles)
    P('storeShelf', 7.4, 6.72, N, 'gloves'), P('storeShelf', 9.13, 6.72, N, 'cable'), P('storeShelf', 10.86, 6.72, N, 'coils'), P('storeBracket', 10.86, 6, N, 'steel'), P('cabinet', 12.34, 6.42, N, 'double'),
    P('storeBench', 6.24, 8.05, W, 'packing'), P('storeList', 6.25, 8.05, W, 'list'), on(TOP, 'storeThing', 6.62, 8.55, W, 'carton 4'), on(TOP, 'labThing', 6.72, 8.02, W, 'microscope 24'), on(TOP, 'labThing', 6.72, 7.74, W, 'tubes 12'), on(TOP, 'storeThing', 6.7, 7.5, W, 'tape -20'), on(TOP, 'storeThing', 6.55, 7.3, W, 'roll'),
    P('storeDrum', 6.63, 9.36, W, 'blue'), P('crate', 7.27, 9.3, S, 'small'), on(BOX, 'crate', 7.27, 9.3, E, 'small'), P('storeGas', 8.3, 9.78, S, 'four'),
    P('cabinet', 11.33, 9.58, S, 'double'), P('storeDrum', 12.3, 9.28, S, 'orange'), P('cabinet', 13.58, 7.72, E, 'double'), P('cabinet', 13.58, 8.96, E, 'double'),
    P('storeTrolley', 11.95, 8.05, W, 'loaded 28'),
  ];
}
// (no rib behind the packing list, nor behind the bottles)
export const shell = { bare: { 1: [[7.5, 8.5]], 2: [[7.5, 8.5]] } };
export const views = { store: { label: 'Store room', tip: 'Coil sections, cable, gloves and gas bottles, and the packing bench.', from: (after) => (after ? [[13.4, 1.75, 9.6], [9.2, 1.1, 7.6], 62] : [[11.35, 1.65, 8.6], [7.4, 1.0, 7.5], 72]) } };

// ── the parts only this room has ──
const CARD = { c: '#a5814f', r: 0.9, m: 0, w: 0.3 }, CARD2 = { c: '#8a6a40', r: 0.9, m: 0, w: 0.3 }, PAPER = { c: '#e4e2da', r: 0.9, m: 0, w: 0.05 }, INK = { c: '#1b1e24', r: 0.9, m: 0, w: 0 }, BLUE = { c: '#2c5f86', r: 0.6, m: 0, w: 0.2 }, BRASS = { c: '#b08a3c', r: 0.35, m: 0.8, w: 0.3 }, WOOD = { c: '#7d6445', r: 0.85, m: 0, w: 0.4 };
function spin(p, deg, { THREE, PI }) { if (!+deg) return; const m = new THREE.Matrix4().makeRotationY(+deg * PI / 180); for (const part of p.parts) part.geo.applyMatrix4(m); }
// PRINTED LABELS: capitals as flat strokes on the plane z, their middle at x, their foot at y, h high (the kit's stencils have
// only the words on its own sheet). Each letter on a grid 4 wide and 6 high, two digits a point, a space between strokes
export const LETTERS = { A: '002640 1232', B: '0333424130000636453433', C: '4536160501103041', D: '00062644422000', E: '46060040 0333', F: '460600 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '0006', K: '0006 460340', L: '060040', M: '0006234640', N: '00064046', O: '103041453616050110', P: '00063645443303', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620', U: '060110304146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320',
  1: '051610', 2: '05163645440040', 3: '05163645443313 334241301001', 4: '30360242', 5: '460604344341301001', 6: '4536160501103041423303', 7: '064610', 8: '13334241301001021304051636454433', 9: '0110304145361605041343', 0: '103041453616050110', '-': '1333' };
const adv = (c) => (c === ' ' ? 0.5 : c === 'I' ? 0.3 : c === '1' ? 0.42 : 0.86);
function strokes(p, { THREE }, surf, w, lines, z) {
  const pos = [], nor = [], ix = []; for (const L of lines) for (let i = 1; i < L.length; i++) { const a = L[i - 1], b = L[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1, u = dx / l * w / 2, v = dy / l * w / 2, k = pos.length / 3; for (const [q, s, t] of [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]]) { pos.push(q[0] + u * s * 0.7 - v * t, q[1] + v * s * 0.7 + u * t, z); nor.push(0, 0, 1); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3); }
  const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(pos, 3)); g.setAttribute('normal', new F(nor, 3)); g.setAttribute('uv', new F(pos.filter((_, i) => i % 3 < 2), 2)); g.setIndex(ix); return p.add('solid', g, surf);
}
function print(p, T, text, x, y, h, z, surf = INK, k = 0.13) { const s = h / 6, out = []; let u = x - [...text].reduce((n, c) => n + adv(c), -0.22) * h / 2; for (const c of text) { if (c !== ' ') for (const run of LETTERS[c].split(' ')) { const L = []; for (let i = 0; i < run.length; i += 2) L.push([u + +run[i] * s, y + +run[i + 1] * s]); out.push(L); } u += adv(c) * h; } return strokes(p, T, surf, h * k, out, z); }

// THE SHELVES: 1.7 m wide, 2.0 m high, their middle at z = 0: black posts, grey shelves with an orange lip, a printed label on
// each. What stands on them is a list of its own for each: gloves and filters; cable on reels; copper coil sections
const LEVELS = [0.12, 0.74, 1.34, 1.92], L = 0.85, D = 0.29;
function rack(p, T, words) {
  for (const x of [-L + 0.02, L - 0.02]) for (const z of [-D + 0.02, D - 0.02]) p.slab('black', x - 0.02, x + 0.02, 0, 2.0, z - 0.02, z + 0.02, { r: 0, cell: 1 });
  LEVELS.forEach((y, i) => { p.slab('grey', -L, L, y, y + 0.03, -D, D, { r: 0, cell: 0.8 }); if (i < 3) { p.slab('orange', -L, L, y - 0.025, y + 0.035, D, D + 0.012, { r: 0, cell: 1 }); const w = Math.max(0.3, words[i].length * 0.05 + 0.04); p.slab(PAPER, -w / 2, w / 2, y - 0.03, y + 0.04, D + 0.012, D + 0.015, { r: 0 }); print(p, T, words[i], 0, y - 0.016, 0.042, D + 0.0165); } });
  for (const s of [-1, 1]) p.box('gun', [0.012, 0.8, 0.02], [s * (L - 0.02), 1.0, 0], [0.72 * s, 0, 0], { r: 0 });
  // (a rail on the floor under the lowest shelf, front and back, from end to end)
  for (const s of [-1, 1]) p.slab('black', -L + 0.04, L - 0.04, 0, LEVELS[0], s * (D - 0.02) - 0.02, s * (D - 0.02) + 0.02, { r: 0, cell: 1 });
}
// WHAT HOLDS THE COIL SHELF TO THE WALL (copper is heavy, and the ball takes its far posts): two steel uprights bolted to the wall, an arm
// and a strut from each under every shelf. Its back at z = 0, the wall's line; the shelf's middle is at z = 0.72
function bracket(p, v, { PI }) {
  const F = 0.22, to = 0.72 + D - 0.01;
  for (const x of [-0.28, 0.28]) {
    p.slab('gun', x - 0.03, x + 0.03, 0.42, 2.0, F, F + 0.03, { r: 0, cell: 1 }); for (const y of [0.5, 1.12, 1.72]) p.cyl('chrome', 0.014, 0.02, [x, y, F + 0.038], [PI / 2, 0, 0], 6);
    for (const y of LEVELS.slice(1)) { p.slab('gun', x - 0.018, x + 0.018, y - 0.045, y, F + 0.03, to, { r: 0, cell: 1 }); p.box('gun', [0.024, 0.024, 0.42], [x, y - 0.17, F + 0.17], [-0.72, 0, 0], { r: 0 }); }
  }
}
// a reel of cable standing on its rims, its axle along x: r its rims, w its width, how full, the cable's colour
function reel(p, { PI }, x, y, z, r, w, surf, rim = WOOD) {
  for (const s of [-1, 1]) p.cyl(rim, r, 0.018, [x + s * (w / 2 - 0.009), y + r, z], [0, 0, PI / 2], 16);
  const n = 7, a = w - 0.04, q = []; for (let i = 0; i <= n; i++) { const u = -a / 2 + a * i / n; q.push([r * (i % 2 ? 0.8 : 0.755), u]); } p.lathe(surf, q, 14, [x, y + r, z], [0, 0, PI / 2]); p.cyl('gun', r * 0.16, w + 0.01, [x, y + r, z], [0, 0, PI / 2], 8);
}
// a copper ring, R to its middle, of a bar a wide and b deep, over `turn` of the way round, from angle a0; its axis along z
function hoop(p, T, R, a, b, at, rot, turn = 1, a0 = 0) {
  const { THREE, PI, rrect, COPPER } = T, n = Math.max(4, Math.round(18 * turn)), prof = rrect(a, b, 0.008, 1, 0, 0), path = Array.from({ length: turn < 1 ? n + 1 : n }, (_, i) => { const t = a0 + i / n * turn * PI * 2, x = new THREE.Vector3(Math.cos(t), Math.sin(t), 0); return { p: x.clone().multiplyScalar(R), x, y: new THREE.Vector3(0, 0, 1) }; });
  const g = p.sweep(COPPER, prof, path, { closed: turn >= 1, caps: turn < 1 }); g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), new THREE.Vector3(1, 1, 1))); return g;
}
const carton = (p, x, y, z, w, h, d, surf = CARD) => { p.slab(surf, x - w / 2, x + w / 2, y, y + h, z - d / 2, z + d / 2, { r: 0, cell: 1 }); p.slab(CARD2, x - w / 2 - 0.001, x + w / 2 + 0.001, y + h - 0.0005, y + h + 0.001, z - 0.025, z + 0.025, { r: 0, cell: 1 }); p.slab(CARD2, x - 0.025, x + 0.025, y + h - 0.09, y + h, z + d / 2, z + d / 2 + 0.001, { r: 0 }); };
const STOCK = {
  gloves(p, T) {
    rack(p, T, ['FILTERS', 'GLOVES', 'MASKS']); const [a, b, c, d] = LEVELS.map((y) => y + 0.03);
    // filters: pleated white drums with orange ends, three lying, three standing; and their cartons
    for (let i = 0; i < 4; i++) { const x = -0.66 + i * 0.235; p.lathe('white2', Array.from({ length: 6 }, (_, k) => [k % 2 ? 0.1 : 0.092, a + 0.03 + k * 0.062]), 14, [x, 0, 0.08]); for (const y of [a, a + 0.34]) p.lathe('orange', [[0.001, y], [0.105, y], [0.105, y + 0.03], [0.05, y + 0.032], [0.001, y + 0.032]], 14, [x, 0, 0.08]); }
    carton(p, 0.52, a, 0, 0.5, 0.42, 0.46); print(p, T, 'F 12', 0.52, a + 0.13, 0.09, 0.2315, CARD2);
    // gloves: small boxes with an oval mouth, a finger of glove out of some of them
    const C = [BLUE, 'white2', 'orange', BLUE, 'white2', BLUE, 'orange', 'white2']; for (let i = 0; i < 8; i++) for (let k = 0; k < (i === 5 ? 1 : i % 3 === 1 ? 3 : 2); k++) { const x = -0.7 + i * 0.2, y = b + k * 0.132, s = C[(i + k * 2) % 8]; p.slab(s, x - 0.092, x + 0.092, y, y + 0.128, -0.05, 0.2, { r: 0 }); p.slab(s === 'white2' ? BLUE : PAPER, x - 0.05, x + 0.05, y + 0.045, y + 0.085, 0.2, 0.202, { r: 0 }); if ((i + k) % 3 === 0) p.box({ c: '#7fb0cf', r: 0.6, m: 0, w: 0 }, [0.05, 0.05, 0.03], [x + 0.01, y + 0.06, 0.212], [0.5, 0.2, 0.3], { r: 0 }); }
    for (const [x, w, h, s] of [[-0.55, 0.46, 0.3, CARD], [0.0, 0.4, 0.24, 'white2'], [0.5, 0.52, 0.34, CARD]]) carton(p, x, c, 0, w, h, 0.42, s); print(p, T, 'P3', 0.0, c + 0.08, 0.08, 0.2115); carton(p, -0.3, d, 0, 0.6, 0.26, 0.4); p.slab('dark', 0.25, 0.7, d, d + 0.2, -0.2, 0.2, { r: 0.01, cell: 1 });
  },
  cable(p, T) {
    rack(p, T, ['CABLE 16 MM', 'CABLE 4 MM', 'HOSE']); const [a, b, c, d] = LEVELS.map((y) => y + 0.03), RED = { c: '#a8301f', r: 0.6, m: 0, w: 0.1 }, YEL = { c: '#c9a032', r: 0.6, m: 0, w: 0.1 };
    reel(p, T, -0.52, a, 0.0, 0.26, 0.36, 'cable'); reel(p, T, 0.0, a, 0.02, 0.26, 0.36, 'orange'); reel(p, T, 0.53, a, -0.01, 0.23, 0.4, 'cable');
    [[-0.66, 0.17, 0.22, RED], [-0.36, 0.17, 0.24, 'cable'], [-0.07, 0.15, 0.2, YEL], [0.2, 0.17, 0.22, BLUE], [0.5, 0.18, 0.26, 'white2']].forEach(([x, r, w, s], i) => reel(p, T, x, b, 0.04 - (i % 2) * 0.05, r, w, s, 'dark'));
    // coils of hose lying in a pile, tied
    for (const [x, n, s] of [[-0.48, 4, 'orange'], [0.12, 3, BLUE], [0.6, 2, 'cable']]) for (let i = 0; i < n; i++) { const R = x === 0.6 ? 0.13 : 0.21, y = c + 0.028 + i * 0.05, m = 16; p.sweep(s, T.circle(0.027, 6), Array.from({ length: m }, (_, k) => { const t = k / m * T.PI * 2, u = new T.THREE.Vector3(Math.cos(t), 0, Math.sin(t)); return { p: u.clone().multiplyScalar(R + (i % 2) * 0.012).add(new T.THREE.Vector3(x + (i % 2) * 0.01, y, 0)), x: u, y: new T.THREE.Vector3(0, 1, 0) }; }), { closed: true }); }
    carton(p, -0.4, d, 0, 0.5, 0.24, 0.4); p.slab(BLUE, 0.1, 0.62, d, d + 0.28, -0.2, 0.2, { r: 0.01, cell: 1 });
  },
  coils(p, T) {
    rack(p, T, ['COIL 1-4', 'COIL 5-8', 'SECTIONS']); const [a, b, c, d] = LEVELS.map((y) => y + 0.03);
    // whole rings standing in black cradles, narrower ones lying above, then the loose sections of the great coils
    // (two rows of rings facing out, none where the ball would leave its side without its foot)
    for (const [x, z] of [[-0.59, -0.13], [-0.36, 0.13], [0.24, 0.13], [0.58, -0.13]]) { hoop(p, T, 0.21, 0.075, 0.13, [x, a + 0.28, z], [0, 0, 0]); p.slab('black', x - 0.14, x + 0.14, a, a + 0.075, z - 0.09, z + 0.09, { r: 0 }); }
    for (let i = 0; i < 4; i++) { const x = -0.6 + i * 0.4, n = [4, 3, 4, 2][i]; for (let k = 0; k < n; k++) hoop(p, T, 0.13, 0.055, 0.07, [x, b + 0.05 + k * 0.086, 0], [T.PI / 2, 0, 0]); p.slab(WOOD, x - 0.17, x + 0.17, b, b + 0.014, -0.17, 0.17, { r: 0 }); }
    for (let i = 0; i < 6; i++) { const x = -0.58 + (i % 3) * 0.52, k = Math.floor(i / 3); hoop(p, T, 0.42, 0.09, 0.1, [x + k * 0.03, c + 0.052 + k * 0.104, -0.36], [T.PI / 2, 0, 0], 0.16, T.PI * (0.5 - 0.16)); }
    p.slab(WOOD, -0.7, -0.1, d, d + 0.28, -0.21, 0.21, { r: 0, cell: 1 }); for (const x of [-0.6, -0.2]) p.slab('black', x - 0.02, x + 0.02, d, d + 0.285, -0.215, 0.215, { r: 0, cell: 1 }); print(p, T, 'COIL 10', -0.4, d + 0.1, 0.07, 0.2115); hoop(p, T, 0.16, 0.06, 0.09, [0.4, d + 0.05, 0], [T.PI / 2, 0, 0]);
  },
};

// FOUR GAS BOTTLES in two pairs on a low tray, each pair chained twice to a rail on the wall; the back at z = 0. Real walls (tube, and
// a shoulder drawn inside and out), so the ball opens them as hollow steel; it goes through the third, which keeps half its foot and
// its chains, and the gap between the pairs is where it would have left a bottle's top hanging with no foot
export const GAS = [-0.58, -0.345, 0.32, 0.56];
function gas(p, v, T) {
  const { tube, PI } = T; p.slab('black', -0.7, 0.7, 0, 0.03, 0.02, 0.33, { r: 0, cell: 1 }); p.slab('orange', -0.7, 0.7, 0.03, 0.07, 0.318, 0.33, { r: 0, cell: 1 }); for (const y of [0.55, 1.12]) p.slab('gun', -0.7, 0.7, y - 0.02, y + 0.02, 0, 0.035, { r: 0, cell: 1 });
  const K = [['N2', '#2b2e33'], ['AR', '#3f7a4c'], ['HE', '#8a5a33'], ['HE', '#8a5a33']].map(([n, c]) => [n, { c, r: 0.45, m: 0.2, w: 0.5 }]), BODY = { c: '#a9adad', r: 0.42, m: 0.25, w: 0.7 }, r = 0.115, z = 0.165;
  K.forEach(([name, col], i) => {
    const x = GAS[i], h = 1.2 + (i === 0 ? 0.06 : 0); tube(p, BODY, r, 0.009, 'y', 0.05, h, [x, z], 18); p.lathe(BODY, [[0.001, 0.034], [r - 0.01, 0.034], [r, 0.05], [r - 0.01, 0.055], [0.001, 0.048]], 16, [x, 0, z]);
    p.lathe(col, [[r + 0.001, h - 0.02], [r + 0.001, h], [r * 0.9, h + 0.07], [r * 0.55, h + 0.125], [0.032, h + 0.15], [0.032, h + 0.19], [0.02, h + 0.19], [0.02, h + 0.14], [r * 0.5, h + 0.113], [r * 0.82, h + 0.062], [r - 0.009, h], [r - 0.009, h - 0.02]], 16, [x, 0, z]);
    p.cyl(BRASS, 0.016, 0.08, [x, h + 0.225, z], null, 8); p.cyl(BRASS, 0.011, 0.06, [x, h + 0.225, z + 0.03], [PI / 2, 0, 0], 6); p.cyl(i === 2 ? 'orange' : 'black', 0.03, 0.02, [x, h + 0.275, z], null, 8);
    p.slab(PAPER, x - 0.055, x + 0.055, 0.78, 0.92, z + r - 0.014, z + r + 0.002, { r: 0 }); print(p, T, name, x, 0.825, 0.055, z + r + 0.0035);
    if (i === 3) { p.cyl('chrome', 0.03, 0.02, [x + 0.05, h + 0.25, z + 0.075], [PI / 2, 0, 0], 10); p.cyl('chrome', 0.03, 0.02, [x - 0.035, h + 0.25, z + 0.075], [PI / 2, 0, 0], 10); p.cyl(BRASS, 0.018, 0.08, [x, h + 0.225, z + 0.07], [0, 0, PI / 2], 8); }
  });
  // (a chain: links turned each way about, from a hook on the rail, round the pair's fronts, and back to the rail beside it)
  for (const y of [0.55, 1.12]) for (const [a0, b0] of [[-0.69, -0.2], [0.19, 0.69]]) {
    const pts = [[a0, y, 0.03], [a0 + 0.005, y - 0.01, 0.17], [a0 + 0.09, y - 0.02, 0.292], [b0 - 0.09, y - 0.02, 0.292], [b0 - 0.005, y - 0.01, 0.17], [b0, y, 0.03]]; let n = 0; for (const x of [a0, b0]) p.cyl('chrome', 0.012, 0.03, [x, y, 0.045], [PI / 2, 0, 0], 6);
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), m = Math.round(l / 0.036); for (let k = 0; k < m; k++) { const t = (k + 0.5) / m, q = a.map((c, j) => c + (b[j] - c) * t); p.box('chrome', n++ % 2 ? [0.044, 0.022, 0.006] : [0.044, 0.006, 0.022], q, [0, -Math.atan2(b[2] - a[2], b[0] - a[0]), 0], { r: 0 }); } }
  }
}
// A STEEL DRUM, 0.88 m high: a real wall, two rolled ribs, a lid with its bung, a label
function drum(p, v, T) {
  const c = v === 'blue' ? { c: '#2f5f8f', r: 0.42, m: 0.3, w: 0.6 } : { c: '#c4591f', r: 0.42, m: 0.2, w: 0.6 }, R = 0.285; T.tube(p, c, R, 0.008, 'y', 0.01, 0.87, [0, 0], 24); for (const y of [0.3, 0.58]) p.lathe(c, [[R - 0.002, y - 0.02], [R + 0.012, y], [R - 0.002, y + 0.02]], 24);
  for (const y of [0, 0.86]) p.lathe('black', [[R - 0.012, y], [R + 0.006, y], [R + 0.006, y + 0.02], [R - 0.012, y + 0.02]], 24); p.lathe(c, [[R - 0.01, 0.84], [R - 0.01, 0.852], [0.001, 0.852]], 24); p.lathe(c, [[0.001, 0.02], [R - 0.01, 0.02], [R - 0.01, 0.012]], 24);
  p.lathe('chrome', [[0.034, 0.852], [0.034, 0.868], [0.001, 0.87]], 10, [0.16, 0, 0.06]); p.lathe('chrome', [[0.02, 0.852], [0.02, 0.864], [0.001, 0.866]], 8, [-0.17, 0, -0.04]); p.slab(PAPER, -0.09, 0.09, 0.36, 0.52, R - 0.02, R + 0.004, { r: 0 }); print(p, T, v === 'blue' ? 'WATER' : 'OIL', 0, 0.415, v === 'blue' ? 0.036 : 0.055, R + 0.0055);
}

// THE PACKING BENCH: 1.75 m of steel table, a shelf under it with flat cartons and a tote; its back at z = 0
function bench(p, v, { PI }) {
  const X = 0.875, Z = 0.7; p.slab('white2', -X, X, TOP - 0.04, TOP, 0, Z, { r: 0.008, cell: 0.6 }); p.slab('orange', -X, X, TOP - 0.075, TOP - 0.042, Z - 0.04, Z - 0.015, { r: 0, cell: 1 }); for (const x of [-X + 0.03, X - 0.03]) for (const z of [0.03, Z - 0.04]) p.slab('black', x - 0.022, x + 0.022, 0, TOP - 0.04, z - 0.022, z + 0.022, { r: 0, cell: 1 });
  p.slab('gun', -X + 0.03, X - 0.03, 0.2, 0.225, 0.03, Z - 0.04, { r: 0, cell: 0.8 }); for (let i = 0; i < 6; i++) p.box(i % 2 ? CARD : CARD2, [0.7, 0.012, 0.5], [-0.42 + (i % 3) * 0.008, 0.232 + i * 0.0125, 0.33], [0, (i % 4 - 1.5) * 0.02, 0], { r: 0 }); p.slab(BLUE, 0.12, 0.42, 0.225, 0.45, 0.12, 0.54, { r: 0.01 }); p.slab('dark', 0.5, 0.79, 0.225, 0.5, 0.14, 0.52, { r: 0.01 });
}
// what hangs over it: a dark board with the packing list (some lines ticked), rolls of tape on pegs, scissors, and a lamp
function list(p, v, T) {
  const { PI } = T; p.slab('dark', -0.8, 0.8, 1.22, 2.0, 0, 0.02, { r: 0.004, cell: 0.8 }); p.slab(PAPER, -0.27, 0.27, 1.27, 1.95, 0.02, 0.0225, { r: 0, cell: 0.4 }); print(p, T, 'PACKING LIST', 0, 1.875, 0.045, 0.024); const TICK = { c: '#23723a', r: 0.9, m: 0, w: 0 };
  ['MICROSCOPE', 'TUBES 24', 'GLOVES 2', 'FILTERS 4', 'CABLE 4 MM', 'COIL 10', 'LAMPS 6'].forEach((s, i) => { const y = 1.79 - i * 0.072, w = [...s].reduce((n, c) => n + adv(c), 0) * 0.034; print(p, T, s, -0.16 + w / 2, y, 0.034, 0.024); strokes(p, T, INK, 0.003, [[[-0.235, y], [-0.205, y], [-0.205, y + 0.03], [-0.235, y + 0.03], [-0.235, y]]], 0.024); if (i < 3) strokes(p, T, TICK, 0.007, [[[-0.24, y + 0.018], [-0.222, y + 0.002], [-0.19, y + 0.045]]], 0.0245); });
  for (const [x, y, r, c] of [[-0.6, 1.72, 0.06, CARD], [-0.42, 1.78, 0.05, 'white2'], [-0.6, 1.5, 0.05, 'orange']]) { p.lathe(c, [[r * 0.6, 0], [r, 0], [r, 0.05], [r * 0.6, 0.05], [r * 0.6, 0]], 14, [x, y, 0.022], [PI / 2, 0, 0]); p.cyl('chrome', 0.006, 0.09, [x, y + r * 0.55, 0.055], [PI / 2, 0, 0], 6); }
  for (const s of [-1, 1]) { p.box('chrome', [0.012, 0.15, 0.004], [0.5 + s * 0.014, 1.6, 0.03], [0, 0, s * 0.18], { r: 0 }); p.lathe('orange', [[0.014, 0], [0.026, 0], [0.026, 0.008], [0.014, 0.008], [0.014, 0]], 8, [0.5 + s * 0.032, 1.71, 0.028], [PI / 2, 0, 0]); } p.slab('grey', 0.42, 0.68, 1.36, 1.4, 0.02, 0.028, { r: 0 }); for (let i = 0; i < 9; i++) p.slab(INK, 0.435 + i * 0.028, 0.437 + i * 0.028, 1.38 - (i % 2 ? 0 : 0.008), 1.4, 0.028, 0.029, { r: 0 });   // (scissors, a rule)
  p.slab('black', -0.75, 0.75, 2.05, 2.08, 0, 0.26, { r: 0, cell: 1 }); p.glowSlab('soft', -0.7, 0.7, 2.043, 2.05, 0.15, 0.24); for (const x of [-0.45, 0.45]) p.light([x, 2.02, 0.36], 0.6, [1, 0.98, 0.94], [0, -1, -0.1], 3);
}
const THINGS = {
  // an open carton: four walls, its flaps out, crumpled paper in it
  carton(p) {
    const w = 0.21, d = 0.17, h = 0.26, t = 0.005; for (const s of [-1, 1]) { p.slab(CARD, s * w - t, s * w + t, 0, h, -d, d, { r: 0 }); p.slab(CARD, -w, w, 0, h, s * d - t, s * d + t, { r: 0 }); p.box(CARD, [0.14, t, 2 * d], [s * (w + 0.058), h - 0.035, 0], [0, 0, -s * 0.55], { r: 0 }); p.box(CARD, [2 * w, t, 0.12], [0, h - 0.03, s * (d + 0.05)], [s * 0.6, 0, 0], { r: 0 }); }
    p.slab(CARD2, -w, w, 0, 0.01, -d, d, { r: 0 }); for (let i = 0; i < 9; i++) p.lathe(PAPER, [[0.001, -0.05], [0.045 + (i % 3) * 0.006, -0.012], [0.05, 0.02], [0.001, 0.055]], 5, [-0.13 + (i % 3) * 0.13, 0.17 + (i % 2) * 0.03, -0.1 + Math.floor(i / 3) * 0.1], [i, i * 2, i * 3]);
  },
  // a roll of brown paper on its bar
  roll(p, { PI }) { p.cyl(CARD, 0.075, 0.5, [0, 0.13, 0], [PI / 2, 0, 0], 14); for (const z of [-0.27, 0.27]) p.slab('black', -0.02, 0.02, 0, 0.15, z - 0.008, z + 0.008, { r: 0 }); p.cyl('chrome', 0.01, 0.56, [0, 0.13, 0], [PI / 2, 0, 0], 6); p.box(CARD, [0.002, 0.13, 0.5], [-0.078, 0.067, 0], [0, 0, -0.05], { r: 0 }); },
  // a tape gun
  tape(p, { PI }) { p.cyl(CARD2, 0.052, 0.05, [0, 0.06, -0.03], [0, 0, PI / 2], 14); p.cyl('red', 0.024, 0.054, [0, 0.06, -0.03], [0, 0, PI / 2], 8); p.box('red', [0.012, 0.03, 0.17], [0.034, 0.055, 0.02], [0.1, 0, 0], { r: 0 }); p.box('black', [0.03, 0.03, 0.1], [0.03, 0.016, 0.1], [0, 0, 0], { r: 0 }); p.box('chrome', [0.05, 0.02, 0.006], [0, 0.03, 0.055], [0.5, 0, 0], { r: 0 }); },
};
function thing(p, v, T) { const [kind, deg] = v.split(' '); THINGS[kind](p, T); for (const part of p.parts) part.geo.userData.cut = 'whole'; spin(p, deg, T); }
// A HAND TROLLEY standing by itself, facing +z: two bent tubes, rungs, a toe plate, two wheels, a load of three cartons strapped on
function trolley(p, v, T) {
  const { PI, THREE } = T; for (const s of [-1, 1]) { const q = [[s * 0.19, 0.06, -0.02], [s * 0.19, 1.05, -0.02], [s * 0.19, 1.2, -0.06], [s * 0.17, 1.26, -0.16]].map((a) => new THREE.Vector3(...a)); p.sweep('orange', T.circle(0.015, 8), q.map((a, i) => { const t = q[Math.min(3, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(), x = new THREE.Vector3(1, 0, 0); x.addScaledVector(t, -x.dot(t)).normalize(); return { p: a, x, y: new THREE.Vector3().crossVectors(t, x) }; }), { caps: true }); p.cyl('rubber', 0.115, 0.045, [s * 0.245, 0.115, -0.1], [0, 0, PI / 2], 16); p.cyl('grey', 0.06, 0.05, [s * 0.245, 0.115, -0.1], [0, 0, PI / 2], 10); p.box('black', [0.02, 0.14, 0.03], [s * 0.19, 0.12, -0.06], [0.8, 0, 0], { r: 0 }); p.cyl('rubber', 0.02, 0.1, [s * 0.172, 1.262, -0.2], [PI / 2, 0, 0], 8); }
  p.cyl('gun', 0.012, 0.54, [0, 0.115, -0.1], [0, 0, PI / 2], 6); for (const y of [0.3, 0.62, 0.94]) p.slab('orange', -0.18, 0.18, y - 0.014, y + 0.014, -0.03, -0.012, { r: 0 }); p.slab('orange', -0.17, 0.17, 1.245, 1.275, -0.175, -0.145, { r: 0 }); p.slab('gun', -0.22, 0.22, 0.0, 0.012, -0.03, 0.27, { r: 0 }); p.slab('gun', -0.22, 0.22, 0, 0.14, -0.03, -0.018, { r: 0 });
  carton(p, 0, 0.012, 0.18, 0.46, 0.34, 0.36); carton(p, 0.015, 0.353, 0.17, 0.42, 0.28, 0.33); carton(p, -0.04, 0.634, 0.15, 0.3, 0.2, 0.28, 'white2'); print(p, T, 'TEST 41', 0, 0.13, 0.055, 0.3625, CARD2); p.slab('black', -0.2, 0.22, 0.47, 0.5, 0.336, 0.339, { r: 0 }); for (const s of [-1, 1]) p.slab('black', (s > 0 ? 0.226 : -0.197) - 0.0015, (s > 0 ? 0.226 : -0.197) + 0.0015, 0.47, 0.5, -0.02, 0.338, { r: 0 });
  spin(p, v.split(' ')[1], T);
}

const def = (name, sizes, build, more) => ({ name, variants: Object.keys(sizes), accepts: (v) => v.split(' ')[0] in sizes, sizes, build, ...more });
export const parts = {
  storeShelf: def('Store room shelf', { gloves: [-0.85, 0.85, -0.29, 0.31, 0, 2.21], cable: [-0.85, 0.85, -0.29, 0.31, 0, 2.23], coils: [-0.85, 0.85, -0.29, 0.31, 0, 2.23] }, (p, v, T) => STOCK[v](p, T), { foot: [1.7, 2.2, 0.6] }),
  storeGas: def('Gas bottles, chained', { four: [-0.7, 0.7, 0, 0.33, 0, 1.55] }, gas), storeDrum: def('Drum', { blue: [-0.3, 0.3, -0.3, 0.3, 0, 0.88], orange: [-0.3, 0.3, -0.3, 0.3, 0, 0.88] }, drum),
  storeBench: def('Small packing bench', { packing: [-0.88, 0.88, 0, 0.7, 0, 0.92] }, bench, { foot: [1.8, 1.1, 0.7], top: TOP }), storeBracket: { name: 'Shelf brackets on the wall', variants: ['steel'], foot: [0.7, 2, 1], hung: 0.31, build: bracket }, storeList: def('Packing list', { list: [-0.8, 0.8, 0, 0.26, 1.22, 2.08] }, list, { hung: 0.8 }),
  storeThing: def('On the packing bench', { carton: [-0.33, 0.33, -0.27, 0.27, 0, 0.27], roll: [-0.08, 0.07, -0.28, 0.28, 0, 0.2], tape: [-0.03, 0.04, -0.08, 0.15, 0, 0.11] }, thing), storeTrolley: def('Hand trolley', { loaded: [-0.27, 0.27, -0.25, 0.36, 0, 1.28] }, trolley),
};
