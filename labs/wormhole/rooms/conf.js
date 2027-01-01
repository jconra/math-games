// THE CONFERENCE ROOM, where the game opens: a meeting just left. The long table with its chairs (some pushed back, jackets on
// two), papers, mugs, a jug; the plan of the test drawn on a whiteboard, straight ahead of where the walk begins; one big
// screen with the countdown; coffee on a side table; binders, a bag or two, office plants. (A room's file: README.md.)

const TOP = 0.75, SIDE = 0.85;                            // (how high the meeting table and the side tables are)
export function furnish({ P, on, N, W, S, E }) {
  return [
    // (the long table runs from near the door to the big screen, so the ball's edge goes straight across it, about a metre
    // in, and clips the first chair on either side; each of those keeps its foot inside the ball)
    P('confRug', 0, -14.7, N, 'grey'), P('confTable', 0, -14.7, N, 'long'),
    P('confChair', -1.24, -12.42, W, 'plain'), P('confChair', -1.3, -13.7, W, 'plain -9'), P('confChair', -1.78, -15.2, W, 'tan -38'), P('confChair', -1.24, -16.5, W, 'plain 3'),
    P('confChair', 1.26, -12.42, E, 'navy'), P('confChair', 1.66, -13.85, E, 'plain 34'), P('confChair', 1.25, -15.1, E, 'plain 5'), P('confChair', 1.36, -16.5, E, 'plain -14'),
    // each place's own mess, from the door's end to the screen's
    on(TOP, 'confThing', -0.5, -12.3, W, 'papers 8'), on(TOP, 'labThing', -0.42, -11.98, W, 'mug 200'), on(TOP, 'confThing', 0.5, -12.3, E, 'folder -10'), on(TOP, 'labThing', 0.46, -12.62, E, 'mug 30'),
    on(TOP, 'labThing', -0.55, -13.6, W, 'tablet 12'), on(TOP, 'confThing', -0.52, -13.95, W, 'glass'), on(TOP, 'confThing', 0.5, -13.75, E, 'papers 28'), on(TOP, 'labThing', 0.52, -14.15, E, 'mug 100'),
    on(TOP, 'confThing', -0.42, -15.05, W, 'plan -4'), on(TOP, 'confThing', 0.5, -15.1, E, 'laptop 6'), on(TOP, 'confThing', 0.42, -15.5, E, 'glass'),
    on(TOP, 'labThing', -0.52, -16.45, W, 'clipboard 7'), on(TOP, 'labThing', -0.5, -16.85, W, 'mug 310'), on(TOP, 'confThing', 0.5, -16.5, E, 'folder 14'), on(TOP, 'labThing', 0.5, -16.95, E, 'tablet -20'), on(TOP, 'labThing', 0.52, -13.05, E, 'clipboard 80'),
    on(TOP, 'confThing', 0, -13.35, N, 'phone 20'), on(TOP, 'confThing', 0.02, -14.35, N, 'jug 60'), on(TOP, 'confThing', -0.18, -14.27, N, 'glass'), on(TOP, 'confThing', 0.16, -14.5, N, 'glass'),
    P('confBag', 1.95, -14.6, E, 'pack 25'), P('confBag', -1.95, -16.35, W, 'case -8'),
    // the wall the walk sets off toward: the plan of the test, the door, the coffee
    P('confBoard', 3.2, -10.22, S, 'plan'), P('confPlant', 5.2, -10.95, S, 'fig'),
    P('confSide', -2.85, -10.42, S, 'doors'), on(SIDE, 'confCoffee', -2.35, -10.68, S, 'maker'), on(SIDE, 'confCoffee', -2.85, -10.68, S, 'cups'), on(SIDE, 'confCoffee', -3.4, -10.67, S, 'bowl'), P('dispenser', -4.75, -10.42, S, 'drinks'),
    // the screen's wall, and the two long ones
    P('labScreen', 0, -19.78, N, 'wall'), P('confProjector', 0, -18.08, N, 'ceiling'), P('confPlant', -4.9, -19.0, N, 'fig 130'), P('confPlant', 4.9, -19.2, N, 'blade'),
    P('confSide', -5.58, -15, W, 'doors'), on(SIDE, 'confModel', -5.32, -15, W, 'column'), P('confFrame', -5.78, -13, W, 'lab'), P('confFrame', -5.78, -17, W, 'column'),
    P('confShelf', 5.58, -15, E, 'binders'), P('chair', 5.3, -12.8, E, 'bench'), P('confFrame', 5.78, -17, E, 'field'),
  ];
}
// (no ribs behind the big screen, nor behind the whiteboard)
export const shell = { bare: { 0: [[-2.3, 2.3]], 2: [[1.5, 4.9]] } };
export const views = {
  table: { label: 'Table', tip: 'What came through of the conference room: the end of its long table and two chairs.', from: () => [[-3.2, 1.7, -16.4], [0.1, 1.0, -11.6], 50] },
  plan: { label: 'Whiteboard', tip: 'The plan of the test, drawn on the conference room\'s whiteboard.', from: () => [[2.5, 1.65, -13.6], [3.05, 1.55, -10.2], 48] },
};

// ── the parts only this room has ──
const TOPPING = { c: '#c9cac6', r: 0.32, m: 0.05, w: 0.4 }, CLOTH = { c: '#5d636b', r: 0.9, m: 0, w: 0.25 }, SHELL = { c: '#c2c3bf', r: 0.45, m: 0, w: 0.4 }, PAPER = { c: '#e4e2da', r: 0.9, m: 0, w: 0.05 }, WATER = { c: '#8fb3bd', r: 0.08, m: 0, w: 0 }, BLACK = { c: '#1d2024', r: 0.5, m: 0.1, w: 0.2 };
const INK = { black: { c: '#1b1e24', r: 0.8, m: 0, w: 0 }, blue: { c: '#1d4fa3', r: 0.8, m: 0, w: 0 }, red: { c: '#b3281a', r: 0.8, m: 0, w: 0 }, green: { c: '#23723a', r: 0.8, m: 0, w: 0 }, pale: { c: '#bcd6e6', r: 0.8, m: 0, w: 0 }, grey: { c: '#8b9097', r: 0.9, m: 0, w: 0 } };
// (each ink of a drawing a hair over the one before it: two lines of different ink that cross in one plane flicker)
const over = (name, z) => z + Object.keys(INK).indexOf(name) * 3e-4;
// a whole piece turned by some degrees on its spot ('papers 8')
function spin(p, deg, { THREE, PI }) { if (!+deg) return; const m = new THREE.Matrix4().makeRotationY(+deg * PI / 180), q = new THREE.Vector3(); for (const part of p.parts) part.geo.applyMatrix4(m); for (const L of p.lights) { L.at = q.set(...L.at).applyMatrix4(m).toArray(); if (L.dir) L.dir = q.set(...L.dir).transformDirection(m).toArray(); } }
// a shape from corners, the way each faces, and triangles
function mesh(p, { THREE }, surf, pos, nor, ix) { const g = new THREE.BufferGeometry(), F = THREE.Float32BufferAttribute; g.setAttribute('position', new F(pos, 3)); g.setAttribute('normal', new F(nor, 3)); g.setAttribute('uv', new F(pos.filter((_, i) => i % 3 < 2), 2)); g.setIndex(ix); return p.add('solid', g, surf); }
// a round thing of clear glass
const clear = (p, { THREE }, pts, n, z = 0) => p.add('glass', new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), n).translate(0, 0, z));

// PEN LINES: strokes w wide lying flat on the plane z = z, each a run of points [x, y]; two triangles a stroke
function pen(p, T, surf, w, lines, z = 0) {
  const pos = [], nor = [], ix = [];
  for (const L of lines) for (let i = 1; i < L.length; i++) {
    const a = L[i - 1], b = L[i], dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); if (l < 1e-6) continue; const ux = dx / l * w / 2, uy = dy / l * w / 2, k = pos.length / 3;
    for (const [q, s, t] of [[a, -1, -1], [b, 1, -1], [b, 1, 1], [a, -1, 1]]) { pos.push(q[0] + ux * s * 0.7 - uy * t, q[1] + uy * s * 0.7 + ux * t, z); nor.push(0, 0, 1); } ix.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  return mesh(p, T, surf, pos, nor, ix);
}
// hand-printed capitals: each letter's strokes on a grid 4 wide and 6 high, two digits a point, a space between strokes
export const LETTERS = { A: '002640 1232', B: '0333424130000636453433', C: '4536160501103041', D: '00062644422000', E: '46060040 0333', F: '460600 0333', G: '45361605011030414323', H: '0006 4046 0343', I: '0006', J: '4641301001', K: '0006 460340', L: '060040', M: '0006234640', N: '00064046', O: '103041453616050110', P: '00063645443303', Q: '103041453616050110 2240', R: '00063645443303 2340', S: '453616050413334241301001', T: '0646 2620', U: '060110304146', V: '062046', W: '0610233046', X: '0046 0640', Y: '062346 2320', Z: '06460040',
  0: '103041453616050110', 1: '051610', 2: '05163645440040', 3: '05163645443313 334241301001', 4: '30360242', 5: '460604344341301001', 6: '4536160501103041423303', 7: '064610', 8: '13334241301001021304051636454433', 9: '0110304145361605041343', '.': '0001', ':': '0102 0405', '-': '1333', '+': '1333 2224', '/': '0046', '?': '05163645442322 2021', '=': '0242 0444' };
// words as lines, h high, from their left end at x, their foot at y; a little unsteady, as a hand is (`shake`)
export function letters(text, x, y, h, shake = 0.02) {
  const out = [], s = h / 6; let n = 0; const r = () => ((Math.sin(++n * 12.9898 + text.length * 3.7) * 43758.5453) % 1) * shake * h;
  for (const c of text) { if (c !== ' ') for (const run of LETTERS[c].split(' ')) { const L = []; for (let i = 0; i < run.length; i += 2) L.push([x + +run[i] * s * 0.9 + r(), y + +run[i + 1] * s + r()]); out.push(L); } x += h * (c === ' ' ? 0.5 : 'I.:'.includes(c) ? 0.28 : c === '1' ? 0.42 : 0.82); }
  return out;
}
const ring = (x, y, r, n = 28, k = 1) => Array.from({ length: n + 1 }, (_, i) => [x + Math.cos(i / n * 6.2832 + 1) * r * (1 + 0.012 * Math.sin(i * 1.7)), y + Math.sin(i / n * 6.2832 + 1) * r * k]);
const arrow = (a, b, h = 0.05) => { const t = Math.atan2(b[1] - a[1], b[0] - a[0]); return [[a, b], [[b[0] - Math.cos(t - 0.5) * h, b[1] - Math.sin(t - 0.5) * h], b, [b[0] - Math.cos(t + 0.5) * h, b[1] - Math.sin(t + 0.5) * h]]]; };
// the machine as anybody draws it: two stacks of coils, narrowing toward the gap between them. Its middle at x, y; k its size
const coils = (x, y, k) => [-1, 1].flatMap((s) => [[[x - 0.3 * k, y + s * k], [x + 0.3 * k, y + s * k]], ...[0.86, 0.7, 0.54, 0.38].map((d, i) => { const w = (0.38 - i * 0.075) * k, q = y + s * d * k; return [[x - w, q - 0.05 * k], [x + w, q - 0.05 * k], [x + w, q + 0.05 * k], [x - w, q + 0.05 * k], [x - w, q - 0.05 * k]]; })]);
// the building seen from above, as in plan.js, k metres of paper to a metre
const above = (x, y, k) => [[-18, -10, 18, 14], [-14, -6, 14, 10], [-6, -6, 6, 6], [-2, 6, 2, 10], [2, 6, 6, 10], [-6, -20, 6, -10]].map(([a, b, c, d]) => [[a, b], [c, b], [c, d], [a, d], [a, b]].map(([u, v]) => [x + u * k, y - (v + 3) * k]));

// THE WHITEBOARD, 2.8 m wide, its back at z = 0: a side view of the machine with the ball round it, what the field does, a few
// numbers, the steps of the test, the field against the time; pens and a cloth on its ledge, a thin lamp over it
function board(p, v, T) {
  const X = 1.4, y0 = 0.95, y1 = 2.25, Z = 0.036, B = (name, w, lines) => pen(p, T, INK[name], w, lines, over(name, Z));
  p.slab({ c: '#eceeed', r: 0.28, m: 0, w: 0.08 }, -X, X, y0, y1, 0, 0.034, { r: 0.004, cell: 0.5 }); for (const y of [y0 - 0.02, y1]) p.slab('rail', -X - 0.02, X + 0.02, y, y + 0.02, 0, 0.045, { r: 0 }); for (const s of [-1, 1]) p.slab('rail', s * (X + 0.01) - 0.01, s * (X + 0.01) + 0.01, y0, y1, 0, 0.045, { r: 0 });
  p.slab('rail', -0.7, 0.7, y0 - 0.05, y0 - 0.035, 0, 0.11, { r: 0 }); for (const [x, c] of [[-0.5, INK.black], [-0.34, INK.blue], [-0.2, INK.red], [0.05, INK.green]]) { p.cyl('white2', 0.009, 0.1, [x, y0 - 0.026, 0.07], [0, 0.12, 1.5708], 6); p.cyl(c, 0.0095, 0.035, [x + 0.066, y0 - 0.026, 0.062], [0, 0.12, 1.5708], 6); } p.slab(BLACK, 0.32, 0.46, y0 - 0.035, y0 - 0.005, 0.04, 0.095, { r: 0 });
  // the machine on its floor, the ball round it, the gap's spark with the field pushing out from it
  const cx = -0.5, cy = 1.53, out = [[1, 0.3], [-1, 0.3], [1, -0.3], [-1, -0.3]].flatMap(([a, b]) => arrow([cx + a * 0.13, cy + b * 0.13], [cx + a * 0.4, cy + b * 0.4]));
  B('black', 0.012, coils(cx, cy, 0.42)); B('black', 0.012, [[[cx - 0.72, 1.06], [cx + 0.72, 1.07]], ...[-0.6, -0.4, -0.2, 0, 0.2, 0.4, 0.6].map((d) => [[cx + d, 1.06], [cx + d - 0.05, 1.01]])]);
  B('blue', 0.015, [ring(cx, cy, 0.53, 34)]); B('red', 0.013, [...out, [[cx - 0.05, cy], [cx + 0.05, cy]], [[cx, cy - 0.05], [cx, cy + 0.05]], [[cx - 0.035, cy - 0.035], [cx + 0.035, cy + 0.035]], [[cx - 0.035, cy + 0.035], [cx + 0.035, cy - 0.035]]]);
  B('black', 0.014, letters('TEST 41', -1.32, 2.09, 0.11)); B('red', 0.013, [[[-1.33, 2.06], [-0.76, 2.07]]]);
  B('blue', 0.011, [...letters('BALL', -0.02, 2.0, 0.08), ...arrow([-0.04, 2.02], [-0.18, 1.98], 0.04)]);
  B('red', 0.011, [...letters('11 T', -1.32, 1.6, 0.08), ...arrow([-1.06, 1.61], [-0.94, 1.63], 0.04)]); B('black', 0.011, [...letters('4 K', -1.32, 1.24, 0.08), ...arrow([-1.1, 1.27], [-0.68, 1.24], 0.04)]);
  // the steps (two of them ticked), and how the field goes up, holds and comes down
  ['CHARGE', 'COOL TO 4 K', 'FIELD UP', 'OPEN', 'HOLD 10 S', 'CLOSE'].forEach((s, i) => { const y = 2.07 - i * 0.108; B('black', 0.01, letters(`${i + 1} ${s}`, 0.42, y, 0.068)); if (i < 2) B('green', 0.013, [[[1.2, y + 0.03], [1.23, y], [1.3, y + 0.08]]]); });
  B('red', 0.011, [ring(0.585, 1.78, 0.2, 20, 0.3)]);
  B('black', 0.011, [...arrow([0.42, 1.06], [0.42, 1.42], 0.04), ...arrow([0.42, 1.06], [1.32, 1.06], 0.04), ...letters('TIME', 1.13, 0.98, 0.05)]); B('blue', 0.014, [Array.from({ length: 19 }, (_, i) => { const t = i / 18, f = t < 0.45 ? (t / 0.45) ** 2 : t < 0.75 ? 1 : 1 - ((t - 0.75) / 0.25) ** 0.7; return [0.44 + t * 0.78, 1.07 + f * 0.24]; })]);
  for (const [x, y, c, a] of [[1.24, 1.42, '#d9a92e', 0.08], [-1.24, 1.9, '#e07a2c', -0.06]]) { p.box({ c, r: 0.9, m: 0, w: 0 }, [0.085, 0.085, 0.003], [x, y, Z], [0.05, 0, a], { r: 0 }); p.cyl(BLACK, 0.011, 0.008, [x, y + 0.03, Z + 0.005], [1.5708, 0, 0], 8); }
  p.slab('black', -1.0, 1.0, y1 + 0.07, y1 + 0.1, 0, 0.2, { r: 0 }); p.glowSlab('soft', -0.96, 0.96, y1 + 0.064, y1 + 0.07, 0.13, 0.19); for (const x of [-0.7, 0, 0.7]) p.light([x, y1 + 0.05, 0.32], 0.34, [1, 0.98, 0.94], [0, -1, -0.45], 2.2);
}
// THE BIG WALL SCREEN shows one thing: the countdown. 3.1 m wide, its back at z = 0 (on the panels)
function bigScreen(p, v, { SCREEN_RECT }) {
  p.slab('black', -1.55, 1.55, 0.86, 2.44, 0, 0.1, { r: 0.02, cell: 0.8 }); p.slab('dark', -1.3, 1.3, 0.8, 0.86, 0, 0.07, { r: 0, cell: 0.8 });
  p.screen(SCREEN_RECT.math, 2.96, 1.48, [0, 1.65, 0.1015], null, 1.2);
  for (const x of [-1.1, 0, 1.1]) p.light([x, 1.6, 0.5], 1.0, [0.4, 0.68, 1], [0, 0, 1], 5);
}

// THE PROJECTOR, hung from the ceiling's beam 1.4 m before the big screen, looking a little down at it. Its light, in the air and on the screen, is ../projector.js (LENS:
// the middle of this lens). x across, z toward the screen is -z
function beamer(p, v, { THREE }) {
  p.slab({ c: '#d6d8d6', r: 0.42, m: 0.05, w: 0.3 }, -0.2, 0.2, 2.42, 2.57, -0.2, 0.17, { r: 0.022 }); p.slab('dark', -0.17, 0.17, 2.445, 2.545, -0.206, -0.2, { r: 0 }); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) p.slab('black', s * 0.2 - 0.002, s * 0.2 + 0.002, 2.452 + i * 0.02, 2.46 + i * 0.02, -0.1, 0.1, { r: 0 });
  p.cyl('black', 0.052, 0.04, [0, 2.5, -0.216], [Math.PI / 2, 0, 0], 20); p.cyl('chrome', 0.045, 0.008, [0, 2.5, -0.236], [Math.PI / 2, 0, 0], 20); p.add('glow', new THREE.CircleGeometry(0.036, 20).rotateY(Math.PI).translate(0, 2.5, -0.2412), [3.4, 4.2, 5.2]);
  p.slab('gun', -0.03, 0.03, 2.57, 2.86, -0.04, 0.02, { r: 0.004 }); p.slab('gun', -0.1, 0.1, 2.57, 2.585, -0.1, 0.08, { r: 0 });
}

// THE TABLE, 6 m long: one top in the shape of a boat, wider in the middle, on three broad feet; a black strip down its middle
// with lids over the sockets. The foot at each end stands well in from it, so the end the ball keeps still has one under it
const wide = (z) => { const a = Math.abs(z); return a > 2.995 ? 0.5 : a > 2.96 ? 0.6 : a > 2.86 ? 0.65 : 0.67 + 0.13 * (1 - (a / 3) ** 2); };
function plank(p, T, surf, y0, y1, less) {
  const zs = [-3, -2.97, -2.88, -2.5, -2, -1.5, -1, -0.5, 0, 0.5, 1, 1.5, 2, 2.5, 2.88, 2.97, 3], n = 4, pos = [], nor = [], ix = [], put = (x, y, z, a, b, c) => { pos.push(x, y, z); nor.push(a, b, c); return pos.length / 3 - 1; };
  const at = zs.map((z) => [z - Math.sign(z) * (Math.abs(z) > 2.8 ? less : 0), wide(z) - less]);
  for (const [y, s] of [[y1, 1], [y0, -1]]) { const k = pos.length / 3; for (const [z, w] of at) for (let i = 0; i <= n; i++) put((i / n * 2 - 1) * w, y, z, 0, s, 0); for (let j = 0; j < at.length - 1; j++) for (let i = 0; i < n; i++) { const a = k + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; if (s > 0) ix.push(a, c, b, b, c, d); else ix.push(a, b, c, b, d, c); } }
  // (its edge, all the way round)
  const round = [...at.map(([z, w]) => [w, z]), ...at.map(([z, w]) => [-w, z]).reverse()], m = round.length;
  for (let i = 0; i < m; i++) { const a = round[i], b = round[(i + 1) % m], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz), u = dz / l, w = -dx / l, k = put(a[0], y0, a[1], u, 0, w); put(b[0], y0, b[1], u, 0, w); put(b[0], y1, b[1], u, 0, w); put(a[0], y1, a[1], u, 0, w); ix.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  mesh(p, T, surf, pos, nor, ix);
}
function table(p, v, T) {
  plank(p, T, TOPPING, 0.722, TOP, 0); plank(p, T, 'black', 0.69, 0.719, 0.035);   // (a hair apart: two faces in one place would flicker where the ball cuts them)
  p.slab(BLACK, -0.085, 0.085, TOP, TOP + 0.0015, -2.2, 2.2, { r: 0, cell: 1 }); for (const z of [-1.7, 0, 1.75]) { p.slab('rail', -0.06, 0.06, TOP + 0.0015, TOP + 0.004, z - 0.14, z + 0.14, { r: 0 }); p.slab('dark', -0.045, 0.045, TOP + 0.004, TOP + 0.005, z - 0.12, z - 0.01, { r: 0 }); }
  for (const z of [-2.6, 0, 2.6]) { p.slab('black', -0.5, 0.5, 0, 0.035, z - 0.26, z + 0.26, { r: 0.01, cell: 1 }); p.slab('white2', -0.38, 0.38, 0.035, 0.69, z - 0.08, z + 0.08, { r: 0.012, cell: 1 }); for (const s of [-1, 1]) p.slab('orange', -0.38, 0.38, 0.5, 0.52, z + s * 0.082 - 0.002, z + s * 0.082 + 0.002, { r: 0 }); }
  p.slab('gun', -0.06, 0.06, 0.6, 0.69, -2.52, 2.52, { r: 0, cell: 1 });
}
function rug(p) { p.slab({ c: '#74777b', r: 0.97, m: 0, w: 0.35 }, -2.3, 2.3, 0, 0.004, -3.75, 3.75, { r: 0, cell: 0.7 }); for (const s of [-1, 1]) { p.slab('orange', s * 2.2 - 0.02, s * 2.2 + 0.02, 0.004, 0.005, -3.67, 3.67, { r: 0, cell: 1 }); p.slab('orange', -2.18, 2.18, 0.004, 0.005, s * 3.65 - 0.02, s * 3.65 + 0.02, { r: 0, cell: 1 }); } }

// a thin bent sheet with two faces and its edges, `t` thick: f(u, v) says where, u and v from 0 to 1 (a chair's back, cloth)
function sheet(p, T, surf, f, nu, nv, t) {
  const pos = [], nor = [], ix = [], V = (u, v) => new T.THREE.Vector3(...f(u, v)), e = 0.01;
  const N = (u, v) => V(Math.min(1, u + e), v).sub(V(Math.max(0, u - e), v)).cross(V(u, Math.min(1, v + e)).sub(V(u, Math.max(0, v - e)))).normalize();
  for (const s of [1, -1]) { const k = pos.length / 3; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, w = j / nv, n = N(u, w), q = V(u, w).addScaledVector(n, s * t / 2); pos.push(q.x, q.y, q.z); nor.push(n.x * s, n.y * s, n.z * s); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = k + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; if (s > 0) ix.push(a, b, d, a, d, c); else ix.push(a, d, b, a, c, d); } }
  const half = (nu + 1) * (nv + 1), id = (i, j) => j * (nu + 1) + i, rim = []; for (let i = 0; i < nu; i++) rim.push(id(i, 0)); for (let j = 0; j < nv; j++) rim.push(id(nu, j)); for (let i = nu; i > 0; i--) rim.push(id(i, nv)); for (let j = nv; j > 0; j--) rim.push(id(0, j));
  const at = (i) => new T.THREE.Vector3(...pos.slice(i * 3, i * 3 + 3));
  for (let q = 0; q < rim.length; q++) { const a = rim[q], b = rim[(q + 1) % rim.length], A = at(a), B = at(b), C = at(b + half), D = at(a + half), n = B.clone().sub(A).cross(D.clone().sub(A)).normalize().negate(), k = pos.length / 3; for (const w of [A, B, C, D]) { pos.push(w.x, w.y, w.z); nor.push(n.x, n.y, n.z); } ix.push(k, k + 2, k + 1, k, k + 3, k + 2); }
  mesh(p, T, surf, pos, nor, ix);
}
const JACKET = { navy: { c: '#26344f', r: 0.92, m: 0, w: 0.2 }, tan: { c: '#8d6f4c', r: 0.92, m: 0, w: 0.2 } };
// A MEETING CHAIR facing +z: five feet on castors, a grey seat, a white shell behind a grey back, arms. 'navy' and 'tan' have a
// jacket hung over the back
function chair(p, v, T) {
  const [kind, deg] = v.split(' '), { PI } = T;
  for (let k = 0; k < 5; k++) { const a = k / 5 * PI * 2 + 0.3; p.box('black', [0.27, 0.035, 0.045], [Math.cos(a) * 0.145, 0.07, Math.sin(a) * 0.145], [0, -a, 0], { r: 0 }); p.cyl('rubber', 0.026, 0.035, [Math.cos(a) * 0.265, 0.026, Math.sin(a) * 0.265], [0, -a, PI / 2], 8); }
  p.cyl('chrome', 0.024, 0.3, [0, 0.26, 0], null, 8); p.cyl('black', 0.045, 0.1, [0, 0.12, 0], null, 8); p.slab('black', -0.13, 0.13, 0.39, 0.42, -0.14, 0.14, { r: 0 });
  const seat = p.slab(CLOTH, -0.235, 0.235, 0.42, 0.5, -0.22, 0.24, { r: 0.03 }); if (!+deg) T.solid(seat);   // (stuffed, where the ball cuts it)
  const back = (g, k = 1) => (u, w) => { const x = (u * 2 - 1) * 0.225 * k * (1 - 0.1 * w * w); return [x, 0.55 + w * 0.47 * k + (1 - k) * 0.23, -0.27 - 0.07 * w + 0.9 * x * x + g]; };
  sheet(p, T, SHELL, back(0), 4, 3, 0.02); sheet(p, T, CLOTH, back(0.028, 0.93), 4, 3, 0.034); p.box('black', [0.09, 0.26, 0.022], [0, 0.52, -0.262], [-0.1, 0, 0], { r: 0 }); p.slab('black', -0.045, 0.045, 0.385, 0.41, -0.27, -0.1, { r: 0 });
  for (const s of [-1, 1]) { p.slab('black', s * 0.27 - 0.022, s * 0.27 + 0.022, 0.655, 0.68, -0.14, 0.14, { r: 0.008 }); p.slab('black', s * 0.262 - 0.01, s * 0.262 + 0.01, 0.44, 0.655, -0.03, 0.03, { r: 0 }); p.slab('black', Math.min(s * 0.1, s * 0.272), Math.max(s * 0.1, s * 0.272), 0.4, 0.42, -0.03, 0.03, { r: 0 }); }
  if (JACKET[kind]) {
    const c = JACKET[kind], dark = { ...c, c: kind === 'navy' ? '#182338' : '#6c5338' }, { THREE } = T;
    // (over the top of the back: a short way down in front, a long way down behind, wider at the shoulders)
    sheet(p, T, c, (u, w) => { const x = u * 2 - 1, q = w * 0.78 - 0.2, over = q < 0 ? [1.04 + q * 0.95, -0.262] : q < 0.09 ? [1.055 - Math.abs(q - 0.045) * 0.3, -0.262 - q * 1.35] : [1.042 - (q - 0.09), -0.384 + 0.05 * (q - 0.09)]; return [x * (0.262 + 0.012 * Math.sin(w * 7)), over[0] + 0.012 - 0.045 * x ** 6, over[1] + 0.05 * x * x + 0.012 * Math.sin(u * 14) * w]; }, 6, 7, 0.022);
    sheet(p, T, dark, (u, w) => { const x = u * 2 - 1; return [x * 0.12, 1.06 + 0.03 * w - 0.03 * x * x, -0.3 - 0.05 * w - 0.02 * x * x]; }, 4, 1, 0.02);
    const round = T.circle(1, 6), arm = { pts: round.pts.map(([a, b]) => [a * 0.035, b * 0.048]), nrm: round.nrm };
    for (const s of [-1, 1]) { const q = [[s * 0.25, 0.985, -0.34], [s * 0.275, 0.84, -0.352], [s * 0.285, 0.66, -0.345], [s * 0.272, 0.49, -0.33]].map((a) => new THREE.Vector3(...a)); p.sweep(c, arm, q.map((a, i) => { const t = q[Math.min(3, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(), y = new THREE.Vector3(0, 0, 1); y.addScaledVector(t, -y.dot(t)).normalize(); return { p: a, x: new THREE.Vector3().crossVectors(y, t), y }; }), { caps: true }); }
  }
  spin(p, deg, T);
}

// WHAT LIES ON THE TABLE, each on y = 0 facing +z (its reader's side)
const lay = (g, x = 0, y = 0, z = 0, turn = 0) => { g.rotateX(-Math.PI / 2); g.rotateY(turn); g.translate(x, y, z); };
const LINES = (n, w, top, step) => Array.from({ length: n }, (_, i) => [[-w, top - i * step], [w - ((i * 37) % 50) / 50 * w * 0.8, top - i * step]]);
const page = (p, x, y, z, a) => p.box(PAPER, [0.21, 0.0016, 0.297], [x, y, z], [0, a, 0], { r: 0 });
const THINGS = {
  papers(p, T) {
    page(p, 0.05, 0.0008, -0.02, 0.35); page(p, -0.04, 0.0024, 0.01, -0.22); page(p, 0.0, 0.004, 0.0, 0.05);
    lay(pen(p, T, INK.black, 0.0032, LINES(7, 0.08, 0.02, 0.018)), 0, 0.0054, 0, 0.05); lay(pen(p, T, INK.black, 0.007, [[[-0.08, 0.125], [0.03, 0.125]]]), 0, 0.0054, 0, 0.05); lay(pen(p, T, INK.blue, 0.004, [ring(0, 0.07, 0.034, 14), ...coils(0, 0.07, 0.026)]), 0, 0.0054, 0, 0.05);
    p.cyl('orange', 0.0045, 0.13, [0.1, 0.0098, 0.05], [T.PI / 2, 0, 0.4], 6);
  },
  folder(p, T) { p.box({ c: '#2b3038', r: 0.7, m: 0, w: 0.2 }, [0.25, 0.003, 0.33], [0, 0.0015, 0], null, { r: 0 }); p.box('orange', [0.25, 0.002, 0.03], [0, 0.0035, -0.149], null, { r: 0 }); page(p, 0.006, 0.005, 0.012, 0.03); lay(pen(p, T, INK.black, 0.0032, LINES(10, 0.08, 0.09, 0.02)), 0.006, 0.0064, 0.012, 0.03); lay(pen(p, T, INK.red, 0.004, [ring(0.03, 0.03, 0.02, 10, 0.6)]), 0.006, 0.0066, 0.012, 0.03); p.cyl(INK.blue, 0.0045, 0.14, [-0.07, 0.011, 0.02], [T.PI / 2, 0, -0.3], 6); },
  // (the building's plan on a big sheet, the ball's ring round the machine room)
  plan(p, T) { p.slab(PAPER, -0.36, 0.36, 0, 0.002, -0.25, 0.25, { r: 0, cell: 0.4 }); lay(pen(p, T, INK.blue, 0.004, above(-0.07, 0, 0.0125)), 0, 0.003, 0); lay(pen(p, T, INK.red, 0.005, [ring(-0.07, -0.0375, 0.1, 24)]), 0, 0.0034, 0); lay(pen(p, T, INK.black, 0.0035, [...letters('TEST 41', 0.18, 0.19, 0.026), ...LINES(5, 0.06, 0.1, 0.02).map((l) => l.map(([x, y]) => [x + 0.26, y])), [[-0.34, 0.23], [0.34, 0.23], [0.34, -0.23], [-0.34, -0.23], [-0.34, 0.23]]]), 0, 0.003, 0); },
  glass(p, T) { p.lathe(WATER, [[0.001, 0.004], [0.028, 0.004], [0.03, 0.036], [0.001, 0.036]], 10); clear(p, T, [[0.03, 0], [0.036, 0.11]], 12); p.lathe(WATER, [[0.0345, 0.107], [0.0365, 0.11], [0.0345, 0.112]], 12); p.lathe(WATER, [[0.001, 0], [0.031, 0], [0.031, 0.004]], 12); },
  jug(p) { p.lathe({ c: '#b4b8bd', r: 0.38, m: 0.55, w: 0.2 }, [[0.001, 0], [0.062, 0], [0.066, 0.01], [0.066, 0.13], [0.045, 0.19], [0.042, 0.215], [0.001, 0.215]], 14); p.lathe(BLACK, [[0.045, 0.21], [0.047, 0.235], [0.03, 0.25], [0.001, 0.252]], 14); p.box(BLACK, [0.05, 0.02, 0.03], [0.045, 0.232, 0], [0, 0, -0.3], { r: 0 }); for (const [w, h, x, y] of [[0.05, 0.018, -0.075, 0.2], [0.018, 0.13, -0.1, 0.135], [0.045, 0.018, -0.08, 0.075]]) p.box(BLACK, [w, h, 0.022], [x, y, 0], null, { r: 0 }); },
  laptop(p, { SCREEN_RECT }) { p.slab('grey', -0.16, 0.16, 0, 0.014, -0.11, 0.11, { r: 0.004 }); p.slab(BLACK, -0.14, 0.14, 0.014, 0.0155, -0.085, 0.02, { r: 0 }); p.slab('dark', -0.045, 0.045, 0.014, 0.0152, 0.04, 0.095, { r: 0 }); p.box('grey', [0.32, 0.21, 0.007], [0, 0.112, -0.143], [-0.3, 0, 0], { r: 0 }); p.screen(SCREEN_RECT.terminal, 0.296, 0.18, [0, 0.114, -0.1385], [-0.3, 0, 0], 0.95); p.light([0, 0.13, -0.02], 0.1, [0.4, 0.7, 1], [0, 0, 1], 1.2); },
  phone(p, { PI }) { for (let k = 0; k < 3; k++) { const a = k / 3 * PI * 2; p.box(BLACK, [0.15, 0.03, 0.075], [Math.cos(a) * 0.075, 0.018, -Math.sin(a) * 0.075], [0, a, 0], { r: 0.008 }); } p.lathe(BLACK, [[0.08, 0.004], [0.078, 0.034], [0.05, 0.048], [0.001, 0.052]], 12); p.lathe('grey', [[0.034, 0.0505], [0.001, 0.0535]], 10); p.glowSlab('green', -0.008, 0.008, 0.047, 0.051, 0.055, 0.06); },
};
const whole = (p) => { for (const part of p.parts) if (part.mat === 'solid') part.geo.userData.cut = 'whole'; };
function thing(p, v, T) { const [kind, deg] = v.split(' '); THINGS[kind](p, T); whole(p); spin(p, deg, T); }

// A SIDE TABLE, a low white cupboard with a dark top, 1.8 m long; its back at z = 0
function side(p) {
  p.slab('black', -0.86, 0.86, 0, 0.08, 0.03, 0.44, { r: 0, cell: 1 }); p.slab('white', -0.9, 0.9, 0.08, SIDE - 0.035, 0, 0.47, { r: 0.008, cell: 0.7 }); p.slab('black', -0.92, 0.92, SIDE - 0.035, SIDE, 0, 0.5, { r: 0.008, cell: 0.7 });
  for (const x of [-0.6, 0, 0.6]) { p.slab('white2', x - 0.29, x + 0.29, 0.1, SIDE - 0.055, 0.47, 0.486, { r: 0.004, cell: 1 }); p.slab('orange', x - 0.05, x + 0.05, SIDE - 0.09, SIDE - 0.075, 0.486, 0.494, { r: 0 }); }
}
const COFFEE = {
  // a filter machine: its foot with the hot plate, the tower at its back, the head over a glass pot half full
  maker(p, T) {
    p.slab(BLACK, -0.13, 0.13, 0, 0.045, -0.17, 0.15, { r: 0.01 }); p.slab(BLACK, -0.13, 0.13, 0.045, 0.3, -0.17, -0.05, { r: 0.01 }); p.slab('chrome', -0.13, 0.13, 0.3, 0.42, -0.17, 0.13, { r: 0.014 }); p.slab(BLACK, -0.125, 0.125, 0.42, 0.435, -0.16, 0.12, { r: 0.005 }); p.lathe(BLACK, [[0.03, 0.25], [0.068, 0.3], [0.001, 0.3]], 12, [0, 0, 0.05]);
    p.cyl('dark', 0.075, 0.006, [0, 0.048, 0.05], null, 14); p.lathe({ c: '#23120a', r: 0.15, m: 0, w: 0 }, [[0.001, 0.054], [0.064, 0.054], [0.071, 0.09], [0.069, 0.125], [0.001, 0.125]], 14, [0, 0, 0.05]); clear(p, T, [[0.066, 0.053], [0.074, 0.09], [0.068, 0.15], [0.05, 0.19], [0.055, 0.21]], 14, 0.05); p.lathe(BLACK, [[0.051, 0.188], [0.056, 0.205], [0.001, 0.212]], 12, [0, 0, 0.05]);
    for (const [y, h, z, d] of [[0.185, 0.018, 0.13, 0.06], [0.13, 0.1, 0.155, 0.018]]) p.slab(BLACK, -0.011, 0.011, y - h / 2, y + h / 2, z - d / 2, z + d / 2, { r: 0 });
    p.glowSlab('orange', 0.07, 0.095, 0.018, 0.03, 0.15, 0.153); p.slab('dark', -0.1, 0.03, 0.33, 0.39, 0.13, 0.133, { r: 0 }); p.glowSlab('blue', -0.085, 0.015, 0.352, 0.368, 0.133, 0.1345);
  },
  // a tray of cups, upside down in twos, a jar of sugar and one of spoons
  cups(p) {
    p.slab('dark', -0.2, 0.2, 0, 0.012, -0.13, 0.13, { r: 0.004 }); const cup = (x, y, z) => { p.lathe('white2', [[0.041, 0], [0.04, 0.05], [0.027, 0.082], [0.001, 0.084]], 10, [x, y, z]); p.lathe('orange', [[0.0415, 0.012], [0.0413, 0.024]], 10, [x, y, z]); };
    for (const x of [-0.145, -0.05, 0.045]) for (const z of [-0.07, 0.03]) { cup(x, 0.012, z); if (z < 0 && x < 0) cup(x, 0.096, z); }
    p.lathe('chrome', [[0.032, 0], [0.032, 0.09], [0.001, 0.09]], 10, [0.145, 0.012, -0.07]); p.lathe(BLACK, [[0.033, 0], [0.033, 0.016], [0.001, 0.02]], 10, [0.145, 0.1, -0.07]); p.lathe('dark', [[0.026, 0], [0.03, 0.08], [0.001, 0.075]], 10, [0.145, 0.012, 0.04]); for (const [a, b] of [[0.2, 0.1], [-0.15, 0.2], [0.05, -0.2]]) p.box('chrome', [0.007, 0.13, 0.003], [0.145 + a * 0.05, 0.12, 0.04 + b * 0.05], [b, 0, -a], { r: 0 });
  },
  // a bowl of oranges
  bowl(p) { p.lathe('white2', [[0.001, 0], [0.06, 0], [0.13, 0.05], [0.155, 0.085], [0.148, 0.086], [0.12, 0.055], [0.001, 0.02]], 16); [[0.07, 0.065, 0, 0], [-0.03, 0.065, 0.065, 1], [-0.045, 0.066, -0.06, 2], [0.0, 0.13, 0.0, 3], [0.045, 0.075, -0.075, 4]].forEach(([x, y, z, i]) => p.lathe({ c: i === 2 ? '#8fa03a' : '#d9731d', r: 0.6, m: 0, w: 0.2 }, [[0.001, -0.042], [0.03, -0.03], [0.042, 0], [0.03, 0.03], [0.001, 0.04]], 9, [x, y, z])); },
};
function coffee(p, v, T) { COFFEE[v](p, T); whole(p); }

// OFFICE PLANTS. A leaf: a midrib with a side of leaf falling away from it on either hand, seen from above and below
function leaf(L, at, dir, len, w, droop, { THREE }) {
  const V = THREE.Vector3, D = new V(...dir).normalize(), A = new V(0, 1, 0).cross(D); if (A.length() < 0.05) A.set(1, 0, 0); A.normalize(); const U = D.clone().cross(A).normalize(), rows = [[0, 0.06], [0.28, 0.9], [0.62, 1], [0.88, 0.55], [1, 0]].map(([t, k]) => { const m = new V(...at).addScaledVector(D, len * t); m.y -= droop * len * t * t; return [m, k * w / 2]; });
  for (const s of [1, -1]) {
    const k = L.pos.length / 3; for (const [m, h] of rows) for (const q of [-1, 0, 1]) { const c = m.clone().addScaledVector(A, q * h).addScaledVector(U, -Math.abs(q) * h * 0.22), n = U.clone().addScaledVector(A, q * 0.35).multiplyScalar(s).normalize(); L.pos.push(c.x, c.y, c.z); L.nor.push(n.x, n.y, n.z); }
    const f = (x, y, z) => { if (s > 0) L.ix.push(x, z, y); else L.ix.push(x, y, z); };
    for (let j = 0; j < rows.length - 1; j++) for (const i of [0, 1]) { const a = k + j * 3 + i, b = a + 1, c = a + 3, d = c + 1; if (j === rows.length - 2) f(a, b, k + 13); else { f(a, b, d); f(a, d, c); } }
  }
}
const GREEN = [{ c: '#38702f', r: 0.4, m: 0, w: 0 }, { c: '#4d8a3e', r: 0.42, m: 0, w: 0 }, { c: '#79a455', r: 0.5, m: 0, w: 0 }], SOIL = { c: '#33261c', r: 1, m: 0, w: 0.3 };
function plant(p, v, T) {
  const [kind, deg] = v.split(' '), shade = [0, 1, 2].map(() => ({ pos: [], nor: [], ix: [] })), { THREE } = T;
  if (kind === 'fig') {
    // a rubber plant: three bent stems out of a round white pot, big oval leaves all the way up them, the young ones paler
    p.lathe('white2', [[0.001, 0], [0.17, 0], [0.22, 0.4], [0.2, 0.4], [0.19, 0.36], [0.001, 0.36]], 20); p.lathe(SOIL, [[0.19, 0.362], [0.001, 0.37]], 14);
    [[0.04, 0.03, 0.08, 0.05, 1.3], [-0.06, 0.02, -0.14, 0.07, 1.02], [0.01, -0.06, 0.05, -0.14, 0.76]].forEach(([x, z, dx, dz, h], s) => {
      const at = (t) => [x + dx * t * t, 0.36 + h * t, z + dz * t * t], n = 5, q = Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...at(i / n)));
      p.sweep({ c: '#5b4a35', r: 0.9, m: 0, w: 0.2 }, T.circle(0.011, 5), q.map((a, i) => { const t = q[Math.min(n, i + 1)].clone().sub(q[Math.max(0, i - 1)]).normalize(), y = new THREE.Vector3(1, 0, 0); y.addScaledVector(t, -y.dot(t)).normalize(); return { p: a, x: new THREE.Vector3().crossVectors(y, t), y }; }));
      const N = Math.round(h * 20); for (let i = 0; i < N; i++) { const t = 0.12 + 0.88 * i / (N - 1), a = i * 2.4 + s * 2, up = 0.15 + t * 0.55 + (i === N - 1 ? 1.2 : 0), len = (0.33 - 0.1 * t) * (0.88 + ((i * 7) % 5) * 0.05); leaf(shade[t > 0.9 ? 2 : (i * 3 + s) % 5 < 3 ? 0 : 1], at(t), [Math.cos(a), up, Math.sin(a)], len, len * 0.56, 0.5, T); }
    });
  } else {
    // a snake plant: stiff upright blades in a long white box
    p.slab('white2', -0.34, 0.34, 0, 0.42, -0.15, 0.15, { r: 0.015 }); p.slab('black', -0.345, 0.345, 0.05, 0.07, -0.155, 0.155, { r: 0 }); p.slab(SOIL, -0.31, 0.31, 0.42, 0.424, -0.12, 0.12, { r: 0 });
    for (let i = 0; i < 24; i++) { const x = -0.27 + (i % 8) * 0.077 + ((i * 5) % 3) * 0.01, z = -0.07 + Math.floor(i / 8) * 0.07, h = 0.5 + ((i * 37) % 11) * 0.036, a = i * 2.1; leaf(shade[i % 3], [x, 0.42, z], [Math.cos(a) * 0.12, 1, Math.sin(a) * 0.12], h, 0.075, 0, T); }
  }
  shade.forEach((L, i) => { if (L.ix.length) mesh(p, T, GREEN[i], L.pos, L.nor, L.ix).userData.cut = 'whole'; }); spin(p, deg, T);
}

// BAGS on the floor: a backpack, a flat case for a laptop
function bag(p, v, T) {
  const [kind, deg] = v.split(' '), c = kind === 'pack' ? { c: '#3a4148', r: 0.9, m: 0, w: 0.3 } : { c: '#5a4030', r: 0.7, m: 0, w: 0.4 };
  if (kind === 'pack') {
    p.lathe(c, [[0.001, 0], [0.153, 0], [0.17, 0.05], [0.167, 0.3], [0.136, 0.42], [0.068, 0.47], [0.001, 0.475]], 10).scale(1, 1, 0.68); p.box(c, [0.22, 0.2, 0.07], [0, 0.13, 0.115], [0.04, 0, 0], { r: 0.02 }); p.box('orange', [0.18, 0.012, 0.004], [0, 0.21, 0.153], [0.04, 0, 0], { r: 0 });
    for (const s of [-1, 1]) { p.box(BLACK, [0.02, 0.36, 0.012], [s * 0.07, 0.22, -0.115], null, { r: 0 }); p.box(BLACK, [0.014, 0.05, 0.014], [s * 0.03, 0.485, -0.02], [0, 0, s * 0.3], { r: 0 }); } p.box(BLACK, [0.05, 0.014, 0.014], [0, 0.505, -0.02], null, { r: 0 });
  } else { p.slab(c, -0.2, 0.2, 0, 0.29, -0.045, 0.045, { r: 0.018 }); p.slab({ ...c, c: '#46301f' }, -0.195, 0.195, 0.12, 0.292, 0.045, 0.056, { r: 0.005 }); for (const x of [-0.12, 0.12]) p.slab('chrome', x - 0.014, x + 0.014, 0.105, 0.135, 0.056, 0.061, { r: 0 }); for (const [a, b, y, q] of [[-0.07, -0.055, 0.29, 0.335], [0.055, 0.07, 0.29, 0.335], [-0.07, 0.07, 0.335, 0.35]]) p.slab(BLACK, a, b, y, q, -0.01, 0.01, { r: 0 }); }
  spin(p, deg, T);
}

// LINE DRAWINGS IN BLACK FRAMES, 0.95 m by 0.7, their middle 1.7 m up; the back at z = 0
function frame(p, v, T) {
  p.slab('black', -0.475, 0.475, 1.35, 2.05, 0, 0.03, { r: 0.005 }); p.slab(v === 'lab' ? { c: '#22445f', r: 0.8, m: 0, w: 0.05 } : PAPER, -0.45, 0.45, 1.375, 2.025, 0.03, 0.032, { r: 0, cell: 0.3 }); const B = (c, w, l) => pen(p, T, INK[c], w, l, over(c, 0.0335));
  if (v === 'lab') { B('pale', 0.006, above(0, 1.7, 0.0145)); B('pale', 0.004, [...letters('LAB', -0.41, 1.41, 0.04, 0), ...arrow([0.38, 1.42], [0.38, 1.5], 0.025)]); }
  else if (v === 'column') { B('black', 0.007, coils(0, 1.71, 0.25)); B('grey', 0.004, [[[-0.35, 1.44], [0.35, 1.44]], [[-0.2, 1.46], [-0.2, 1.96]], [[-0.22, 1.46], [-0.18, 1.46]], [[-0.22, 1.96], [-0.18, 1.96]], ...letters('7 M', -0.33, 1.69, 0.045, 0)]); }
  else for (let k = 1; k < 8; k++) B(k % 2 ? 'blue' : 'grey', 0.005, [-1, 1].map((s) => ring(s * k * 0.026, 1.7, k * 0.026 + 0.004, 18, 1.25)).concat(k === 1 ? coils(0, 1.7, 0.09) : []));
}
// A LOW OPEN BOOKCASE, 1.6 m long, 1.1 m high, with ring binders, books and boxes; its back at z = 0
function shelf(p) {
  p.slab('white', -0.8, 0.8, 0, 0.06, 0, 0.36, { r: 0, cell: 1 }); p.slab('dark', -0.78, 0.78, 0.06, 1.06, 0, 0.015, { r: 0, cell: 1 }); for (const x of [-0.788, -0.265, 0.265, 0.788]) p.slab('white', x - 0.012, x + 0.012, 0.06, 1.06, 0.015, 0.36, { r: 0, cell: 1 }); p.slab('white', -0.8, 0.8, 0.55, 0.575, 0.015, 0.36, { r: 0, cell: 1 }); p.slab('black', -0.82, 0.82, 1.06, 1.1, 0, 0.38, { r: 0.006, cell: 1 });
  const C = ['white2', 'orange', 'dark', 'white2', { c: '#355a73', r: 0.7, m: 0, w: 0.2 }, 'grey', 'white2', 'dark'];
  [[-0.77, 0.06, 6], [-0.25, 0.06, 4], [0.28, 0.06, 7], [-0.77, 0.575, 5], [0.28, 0.575, 3], [-0.25, 0.575, 7]].forEach(([x, y, n], b) => { for (let i = 0; i < n; i++) { const w = 0.062, a = x + 0.008 + i * 0.068; p.slab(C[(i * 3 + b * 5) % 8], a, a + w, y, y + 0.32, 0.05, 0.33, { r: 0 }); p.slab(PAPER, a + 0.012, a + w - 0.012, y + 0.17, y + 0.27, 0.33, 0.3315, { r: 0 }); p.slab(BLACK, a + 0.022, a + w - 0.022, y + 0.05, y + 0.072, 0.33, 0.3315, { r: 0 }); } });
  p.slab('orange', 0.07, 0.24, 0.06, 0.24, 0.06, 0.32, { r: 0.006 }); for (let i = 0; i < 4; i++) p.slab([PAPER, 'grey', PAPER, 'orange'][i], 0.52, 0.75, 0.575 + i * 0.03, 0.602 + i * 0.03, 0.06, 0.31, { r: 0 });
}
// A SMALL MODEL OF THE MACHINE on a black foot: copper rings, narrowing to the gap
function model(p, v, { COPPER }) { p.slab('black', -0.16, 0.16, 0, 0.03, -0.12, 0.12, { r: 0.006 }); p.slab(PAPER, -0.05, 0.05, 0.008, 0.024, 0.12, 0.121, { r: 0 }); for (const s of [-1, 1]) { [0.085, 0.072, 0.06, 0.047, 0.035].forEach((r, i) => p.cyl(COPPER, r, 0.02, [0, 0.245 + s * (0.17 - i * 0.028), 0], null, 14)); p.cyl('black', 0.02, 0.15, [0, 0.245 + s * 0.12, 0], null, 8); } for (const x of [-0.11, 0.11]) p.cyl('chrome', 0.006, 0.42, [x, 0.24, 0], null, 6); p.slab('black', -0.125, 0.125, 0.45, 0.465, -0.05, 0.05, { r: 0 }); }

const def = (name, sizes, build, more) => ({ name, variants: Object.keys(sizes), accepts: (v) => v.split(' ')[0] in sizes, sizes, build, ...more });
export const parts = {
  labScreen: def('Big wall screen', { wall: [-1.55, 1.55, 0, 0.1, 0.8, 2.44] }, bigScreen, { foot: [3.1, 1.6, 0.2], hung: 1.55 }),
  confProjector: def('Projector on the ceiling', { ceiling: [-0.2, 0.2, -0.24, 0.17, 2.42, 2.86] }, beamer, { hung: 0.21 }),
  confBoard: def('Whiteboard with the plan of the test', { plan: [-1.42, 1.42, 0, 0.2, 0.9, 2.35] }, board, { foot: [2.9, 1.5, 0.2], hung: 1.42 }),
  confFrame: def('Framed drawing', { lab: [-0.48, 0.48, 0, 0.03, 1.35, 2.05], column: [-0.48, 0.48, 0, 0.03, 1.35, 2.05], field: [-0.48, 0.48, 0, 0.03, 1.35, 2.05] }, frame, { hung: 0.48 }),
  confTable: def('Meeting table', { long: [-0.8, 0.8, -3, 3, 0, 0.755] }, table, { foot: [1.6, 0.8, 6], top: TOP }), confRug: def('Rug', { grey: [-2.3, 2.3, -3.75, 3.75, 0, 0.005] }, rug, { foot: [4.6, 0.1, 7.5] }),
  confChair: def('Meeting chair', { plain: [-0.29, 0.29, -0.35, 0.28, 0, 1.02], navy: [-0.32, 0.32, -0.39, 0.28, 0, 1.1], tan: [-0.32, 0.32, -0.39, 0.28, 0, 1.1] }, chair),
  confThing: def('On the meeting table', { papers: [-0.17, 0.2, -0.2, 0.18, 0, 0.01], folder: [-0.13, 0.13, -0.17, 0.17, 0, 0.02], plan: [-0.36, 0.36, -0.25, 0.25, 0, 0], glass: [-0.04, 0.04, -0.04, 0.04, 0, 0.11], jug: [-0.11, 0.07, -0.07, 0.07, 0, 0.25], laptop: [-0.16, 0.16, -0.18, 0.11, 0, 0.21], phone: [-0.1, 0.15, -0.14, 0.14, 0, 0.05] }, thing),
  confSide: def('Side table', { doors: [-0.92, 0.92, 0, 0.5, 0, SIDE] }, side, { foot: [1.9, 0.9, 0.5], top: SIDE }), confCoffee: def('Coffee things', { maker: [-0.13, 0.13, -0.17, 0.16, 0, 0.43], cups: [-0.2, 0.2, -0.13, 0.13, 0, 0.18], bowl: [-0.16, 0.16, -0.16, 0.16, 0, 0.17] }, coffee),
  confPlant: def('Office plant', { fig: [-0.35, 0.32, -0.33, 0.3, 0, 1.74], blade: [-0.34, 0.35, -0.16, 0.16, 0, 1.27] }, plant), confBag: def('Bag', { pack: [-0.16, 0.16, -0.12, 0.15, 0, 0.51], case: [-0.2, 0.2, -0.05, 0.06, 0, 0.35] }, bag),
  confShelf: def('Low bookcase', { binders: [-0.82, 0.82, 0, 0.38, 0, 1.1] }, shelf, { top: 1.1 }), confModel: def('Small model of the machine', { column: [-0.16, 0.16, -0.12, 0.12, 0, 0.47] }, model),
};
