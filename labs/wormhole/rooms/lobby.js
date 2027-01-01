// THE LOBBY: the way in from the yard, for looks: seen through its glass on the walk, never walked into, and wholly outside the
// ball, so nothing of it is there afterwards. A clear way from the front doors to the hallway's, with a mat; the reception
// counter on one side under the lab's name; a sofa, a picture and a small model of the machine on the other. Its two glass fronts
// and what stands before its doors in the yard (the canopy, the path) are parts here too; building.js puts them in their places
// from plan.js `fronts`. (A room's file: README.md.)

const LEDGE = 1.08;                                       // (how high the counter's ledge is, where a visitor writes)
export function furnish({ P, on, N, W, S, E }) {
  return [
    P('lobbyFloor', 21, -7, N, 'stone'), P('lobbyMat', 22.55, -8, E, 'door', { off: [0, 0.008, 0] }),
    // the counter, its front to the way through; behind it a chair, and the lab's name on the wall
    P('lobbyCounter', 21.2, -6.0, S, 'long'), P('chair', 21.5, -4.98, S, 'desk'), P('lobbyName', 21, -4, S, 'wall'),
    on(LEDGE, 'lobbyThing', 22.2, -6.25, S, 'book -6'), on(LEDGE, 'lobbyThing', 21.72, -6.25, S, 'bell'), on(LEDGE, 'lobbyThing', 20.3, -6.25, S, 'badges'),
    // the waiting side: the sofa under a picture, the model in its glass case, a plant by the front glass
    P('lobbySofa', 20, -9.72, N, 'two'), P('lobbyPicture', 20, -10, N, 'machine', { off: [0, 1.62, 0] }), P('lobbyModel', 21.35, -9.42, N, 'case'), P('confPlant', 23.2, -9.38, N, 'blade 40'),
    P('lobbyBrollies', 23.42, -6.3, E, 'two'),
  ];
}
// (no ribs behind the lab's name, nor behind the sofa and its picture)
export const shell = { bare: { 0: [[19, 21]], 2: [[18.5, 23.5]] }, mix: ['plain'] };
export const views = {
  lobby: { label: 'Lobby', tip: 'The lobby inside the front doors: the reception counter and the lab\'s name. None of it came through.', from: (after) => (after ? [[21, 1.65, -8], [0, 3.2, 0], 60] : [[18.7, 1.65, -9.1], [22.6, 1.15, -5.2], 74]) },
  front: { label: 'Front doors', tip: 'The front doors from the yard, with their canopy and path. None of it came through.', from: (after) => (after ? [[36, 1.7, -2.5], [4, 2.6, -1], 46] : [[31.6, 1.7, -4.2], [22.5, 1.9, -7.4], 60]) },
  lot: { label: 'Car park', tip: 'The car park before the front doors, until the experiment. None of it came through.', from: (after) => (after ? [[36, 1.7, -2.5], [4, 2.6, -1], 46] : [[25.5, 1.75, -7.6], [45, 0.9, -9.5], 62]) },
};

// ── its parts ──
const BRIGHT = { c: '#cf7a42', r: 0.42, m: 0.3, w: 0.3 }, o0 = { r: 0, cell: 1.5 }, STEEL = { c: '#8d9095', r: 0.35, m: 0.7, w: 0.5 }, SKIN = { c: '#a9abaa', r: 0.62, m: 0.05, w: 0.25 }, SKIN2 = { c: '#8b8f93', r: 0.6, m: 0.1, w: 0.25 }, FELT = { c: '#6a6f76', r: 0.95, m: 0, w: 0.2 }, FELT2 = { c: '#5b6067', r: 0.95, m: 0, w: 0.2 }, RUST = { c: '#c25a20', r: 0.92, m: 0, w: 0.15 }, PAPER = { c: '#e4e2da', r: 0.9, m: 0, w: 0.05 }, PAVER = { c: '#b3b0a6', r: 0.92, m: 0, w: 0.35 }, PAVER2 = { c: '#a29f96', r: 0.92, m: 0, w: 0.35 }, WADDING = { c: '#8f8266', r: 0.95, m: 0, w: 0.3 }, FROST = { c: '#d5dcdc', r: 0.6, m: 0, w: 0 };
// A GLASS FRONT, 4 m wide, one side of it (its other side is the same piece turned round, or the building's front): a pair of doors
// a metre wide each with tall steel handles, a pane at each side, dark frames, a row of pale marks across the glass at the height
// of a hand so that nobody walks into it. x along the wall, z = 0 the wall's middle
const GX = 1.5, GY = 2.3, LEAF = 0.96;
function glazing(p, d) {
  const f = (x0, x1, y0, y1, z = d, c = 'black') => p.slab(c, x0, x1, y0, y1, 0, z, o0);
  for (const s of [-1, 1]) {
    const q = (a, b, ...r) => f(s > 0 ? a : -b, s > 0 ? b : -a, ...r);
    q(GX - 0.07, GX, 0, GY); q(LEAF, LEAF + 0.08, 0, GY); q(LEAF + 0.08, GX - 0.07, 0, 0.09); q(LEAF + 0.08, GX - 0.07, GY - 0.07, GY);
    // (a leaf: its frame, a little thinner than the one it hangs in, and a deep rail at its foot)
    q(0.004, 0.06, 0.012, GY - 0.075, d * 0.7, 'gun'); q(LEAF - 0.06, LEAF - 0.004, 0.012, GY - 0.075, d * 0.7, 'gun'); q(0.06, LEAF - 0.06, 0.012, 0.2, d * 0.7, 'gun'); q(0.06, LEAF - 0.06, GY - 0.145, GY - 0.075, d * 0.7, 'gun');
    p.cyl('chrome', 0.017, 1.1, [s * 0.11, 1.15, d + 0.05], null, 8); for (const y of [0.72, 1.58]) p.slab('chrome', s * 0.11 - 0.012, s * 0.11 + 0.012, y - 0.012, y + 0.012, d * 0.7, d + 0.05, o0);
    p.glass(LEAF - 0.12, GY - 0.34, [s * LEAF / 2, (0.2 + GY - 0.145) / 2, 0.012]); p.glass(GX - LEAF - 0.15, GY - 0.16, [s * (LEAF + GX + 0.01) / 2, (0.09 + GY - 0.07) / 2, 0.012]);
    for (let k = 0; k < 6; k++) q(0.2 + k * 0.115, 0.25 + k * 0.115, 1.3, 1.35, 0.016, FROST); for (let k = 0; k < 3; k++) q(1.09 + k * 0.115, 1.14 + k * 0.115, 1.3, 1.35, 0.016, FROST);
  }
  f(-GX, GX, GY, GY + 0.1); p.slab('rail', -GX, GX, 0, 0.012, 0, 0.2, o0);
}
const DAY = [0.86, 0.94, 1];
// from indoors: the wall beside it and over it as every wall of the lab (rooms/hall.js pane), and the wadding in the wall
function inside(p, v, { solid }) {
  const o = { r: 0.014, cell: 1.2 }, z0 = 0.07, z1 = 0.22, top = GY + 0.1; glazing(p, 0.05);
  for (const s of [-1, 1]) { const a = s > 0 ? GX + 0.02 : -1.99, b = s > 0 ? 1.99 : -GX - 0.02; p.slab('white', a, b, 0.15, 1.205, z0, z1, o); p.slab('band', a, b, 1.22, 1.52, z0, z1 - 0.03, o); p.slab('white', a, b, 1.535, 3, z0, z1, o); p.slab('dark', s > 0 ? GX : -2, s > 0 ? 2 : -GX, 0, 3, 0.03, z0, o0); p.slab('black', s > 0 ? GX : -2, s > 0 ? 2 : -GX, 0, 0.15, 0.04, 0.25, { r: 0.012, cell: 1.5 }); p.slab('black', s > 0 ? GX - 0.03 : -GX - 0.05, s > 0 ? GX + 0.05 : -GX + 0.03, 0, top + 0.04, 0.05, 0.26, { r: 0.012, cell: 1.5 }); solid(p.slab(WADDING, s > 0 ? GX : -2, s > 0 ? 2 : -GX, 0, top, -0.001, 0.031, o0)); }
  // (the yard's daylight, coming in at the front doors)
  if (v === 'day') for (const x of [-1, 0, 1]) for (const y of [0.7, 1.7]) p.light([x, y, 0.3], 1.5, DAY, [0, -0.25, 0.97], 9);
  p.slab('white', -GX, GX, top + 0.04, 3, z0, z1, o); p.slab('dark', -GX, GX, top, 3, 0.03, z0, o0); p.slab('black', -GX - 0.05, GX + 0.05, top - 0.02, top + 0.06, 0.05, 0.26, { r: 0.012, cell: 1.5 }); solid(p.slab(WADDING, -2, 2, top, 3.7, -0.001, 0.031, o0));
}
// from the yard: the same glass in the building's outside wall, dark round the doors; over the canopy the lab's name
function front(p, v) {
  const o = { r: 0.01, cell: 1, loops: [] }, z0 = 0.05, z1 = 0.19, top = GY + 0.1; glazing(p, 0.06);
  for (const s of [-1, 1]) { const q = (c, a, b, y0, y1, w0, w1, e = o) => p.slab(c, s > 0 ? a : -b, s > 0 ? b : -a, y0, y1, w0, w1, e); q('dark', GX, 2, 0, top, 0.02, z0, o0); q('black', GX - 0.02, GX + 0.06, 0, top + 0.08, z0, z1 + 0.04); q({ c: '#86847e', r: 0.95, m: 0, w: 0.9 }, GX + 0.06, 2, -0.3, 0.34, 0.03, z1 + 0.02); q(SKIN, GX + 0.07, 1.988, 0.352, 1.538, z0, z1); q('band', GX + 0.06, 2, 1.55, 1.85, z0, z1 - 0.03); q(SKIN, GX + 0.07, 1.988, 1.862, 2.9, z0, z1); }
  p.slab('black', -GX - 0.06, GX + 0.06, top, top + 0.08, z0, z1 + 0.04, o); p.slab('dark', -2, 2, top, 4.02, 0.02, z0, o0); p.slab(SKIN, -1.988, 1.988, 2.92, 4.008, z0, z1, o); p.slab(SKIN, -GX - 0.05, GX + 0.05, top + 0.09, 2.9, z0, z1, o); p.slab(SKIN2, -2, 2, 4.02, 4.12, -0.12, z1 + 0.05, o);
  p.decal('labname', 3.2, 0.64, [0, 3.56, z1 + 0.004], null, '#24272b'); p.slab('orange', -1.49, 1.49, 3.23, 3.26, z1, z1 + 0.006, o0);
}
// THE CANOPY over the front doors: a thin dark roof on two posts with an orange edge, lamps in its underside
function canopy(p) {
  const L = 2.6, y = 2.66, h = 0.2, X = 1.9; p.slab('black', -X, X, y, y + h, 0.2, L, { r: 0.012, cell: 1, loops: [] }); p.slab('dark', -X + 0.04, X - 0.04, y - 0.012, y, 0.24, L - 0.04, o0); p.slab('orange', -X - 0.004, X + 0.004, y + 0.06, y + 0.1, L - 0.4, L + 0.006, o0);
  for (const s of [-1, 1]) { p.slab('black', s * 1.72 - 0.05, s * 1.72 + 0.05, 0, y, L - 0.3, L - 0.2, { r: 0.008, cell: 1.5 }); p.slab(STEEL, s * 1.72 - 0.11, s * 1.72 + 0.11, 0, 0.014, L - 0.36, L - 0.14, o0); }
  for (const x of [-1, 1]) for (const z of [0.8, 1.9]) { p.glowSlab('soft', x - 0.3, x + 0.3, y - 0.02, y - 0.012, z - 0.07, z + 0.07); p.light([x, y - 0.06, z], 1.1, [1, 0.97, 0.92], [0, -1, 0], 4); }
}
// THE PATH over the yard to them: pale stones two and two, a dark edge at each side, low lamps along it, two posts at its far end so
// that nothing drives up it. It runs along z, out from the building
function path(p) {
  const L = 8.2, W = 1.2, n = 7, a = 0.24, d = (L - a) / n;
  for (let k = 0; k < n; k++) for (const s of [-1, 1]) p.slab((k + (s > 0)) % 2 ? PAVER : PAVER2, s > 0 ? 0.008 : -W, s > 0 ? W : -0.008, -0.02, 0.03, a + k * d + 0.008, a + (k + 1) * d - 0.008, { r: 0, cell: 2 });
  for (const s of [-1, 1]) { p.slab('dark', s > 0 ? W + 0.01 : -W - 0.09, s > 0 ? W + 0.09 : -W - 0.01, -0.02, 0.045, a, L, { r: 0, cell: 3 }); for (const z of [3, 6.2]) { const x = s * (W + 0.3); p.slab('black', x - 0.06, x + 0.06, 0, 0.72, z - 0.06, z + 0.06, { r: 0.006, cell: 1.5 }); p.slab('black', x - 0.075, x + 0.075, 0.82, 0.85, z - 0.075, z + 0.075, o0); p.glowSlab('soft', x - 0.05, x + 0.05, 0.72, 0.82, z - 0.05, z + 0.05); } p.cyl(STEEL, 0.06, 0.8, [s * 0.65, 0.4, L - 0.3], null, 12); p.cyl('orange', 0.062, 0.08, [s * 0.65, 0.66, L - 0.3], null, 12); }
}
// the mat inside the front doors: dark ribs in a steel rim, an orange line at each end
function mat(p) { const X = 0.95, Z = 0.85, R = { c: '#34373b', r: 0.97, m: 0, w: 0.2 }; p.slab('rail', -X, X, 0, 0.008, -Z, Z, o0); p.slab(R, -X + 0.03, X - 0.03, 0, 0.012, -Z + 0.03, Z - 0.03, { r: 0, cell: 0.6 }); for (let k = 0; k < 9; k++) { const z = -Z + 0.17 + k * 0.17; p.slab('rubber', -X + 0.06, X - 0.06, 0.012, 0.0145, z - 0.035, z + 0.035, o0); } for (const s of [-1, 1]) p.slab('orange', -X + 0.03, X - 0.03, 0.012, 0.0135, s * (Z - 0.075) - 0.02, s * (Z - 0.075) + 0.02, o0); }
// THE RECEPTION COUNTER, 2.9 m long, its front toward +z: a white front of upright boards on a dark foot, a copper band, a dark ledge
// lit from under; behind it the desk with a screen, a phone and a pile of paper
function counter(p, v, { SCREEN_RECT, PI }) {
  const X = 1.42, F = 0.32; p.slab('black', -X + 0.05, X - 0.05, 0, 0.1, F - 0.12, F - 0.04, o0); p.slab('dark', -X, X, 0.1, 1.0, F - 0.05, F - 0.02, o0);
  for (let k = 0; k < 11; k++) { const w = 2 * X / 11, x = -X + k * w; p.slab('white2', x + 0.008, x + w - 0.008, 0.1, 0.99, F - 0.02, F, { r: 0.005, cell: 1 }); } p.slab(BRIGHT, -X, X, 0.3, 0.36, F, F + 0.006, { r: 0, cell: 1 });
  p.slab('black', -X - 0.03, X + 0.03, 1.035, LEDGE, 0.04, F + 0.1, { r: 0.012, cell: 1 }); p.glowSlab('soft', -X + 0.05, X - 0.05, 1.022, 1.032, F + 0.03, F + 0.06); p.slab('dark', -X, X, 0.99, 1.035, 0.08, F - 0.02, o0); for (const x of [-0.9, 0, 0.9]) p.light([x, 1.0, F + 0.09], 0.35, [1, 0.97, 0.92], [0, -1, 0.3], 1.8);
  p.slab('white', -X, X, 0.72, 0.76, -0.42, F - 0.05, { r: 0.008, cell: 1 }); for (const s of [-1, 1]) p.slab('white', s > 0 ? X - 0.04 : -X, s > 0 ? X : -X + 0.04, 0, 1.035, -0.4, F - 0.02, { r: 0.006, cell: 1 }); p.slab('white2', 0.5, X - 0.04, 0.08, 0.72, -0.36, 0.1, { r: 0.008, cell: 1 }); for (const y of [0.3, 0.52]) p.slab('black', 0.8, 1.05, y, y + 0.02, -0.375, -0.36, o0);
  p.slab('black', -0.28, 0.28, 0.775, 1.03, 0.0, 0.025, { r: 0.006, cell: 1 }); p.screen(SCREEN_RECT.status, 0.52, 0.24, [0, 0.902, -0.0015], [0, PI, 0], 1.0); p.slab('black', -0.1, 0.1, 0.76, 0.775, -0.08, 0.1, o0); p.slab('black', -0.2, 0.2, 0.76, 0.775, -0.32, -0.18, { r: 0.004 });
  p.slab(PAPER, 0.62, 0.86, 0.76, 0.8, -0.3, 0.02, o0); p.slab('black', -0.9, -0.7, 0.76, 0.81, -0.25, -0.05, { r: 0.006 }); p.slab('black', -0.89, -0.83, 0.81, 0.84, -0.26, -0.04, { r: 0.01 });
}
// THE WALL BEHIND THE COUNTER: dark boards from the skirting to the cornice, the lab's name on them in pale letters with a copper line
// under it, lit from a thin lamp over it. Its foot at y = 0, its back on the panels
function nameWall(p) {
  const X = 2.4, y0 = 0.17, y1 = 2.47, D = { c: '#2b2f34', r: 0.6, m: 0.1, w: 0.4 }; p.slab('black', -X, X, y0, y1, -0.1, 0.02, { r: 0, cell: 1.5 }); for (let k = 0; k < 8; k++) { const w = 2 * X / 8, x = -X + k * w; p.slab(D, x + 0.006, x + w - 0.006, y0, y1, 0.02, 0.04, { r: 0.005, cell: 1 }); }
  p.decal('labname', 3.8, 0.76, [0, 1.86, 0.0425], null, '#efeee8'); p.slab(BRIGHT, -1.78, 1.78, 1.49, 1.525, 0.04, 0.052, o0);
  p.slab('black', -2.1, 2.1, 2.4, 2.43, 0.04, 0.22, o0); p.glowSlab('soft', -2.05, 2.05, 2.392, 2.4, 0.14, 0.2); for (const x of [-1.5, -0.5, 0.5, 1.5]) p.light([x, 2.34, 0.3], 0.55, [1, 0.97, 0.92], [0, -1, -0.45], 2.6);
}
// the floor: pale stone laid in large squares over the lab's plates, so that the lobby is the light end of the hallway
function stone(p) { const n = 5, X = 2.76, w = 2 * X / n; for (let i = 0; i < n; i++) for (let k = 0; k < n; k++) p.slab((i * 3 + k * 2) % 4 === 1 ? { c: '#8f8f8a', r: 0.42, m: 0, w: 0.3 } : { c: '#a3a39d', r: 0.4, m: 0, w: 0.3 }, -X + i * w + 0.005, -X + (i + 1) * w - 0.005, 0, 0.008, -X + k * w + 0.005, -X + (k + 1) * w - 0.005, { r: 0, cell: 0.6 }); }
// a sofa for two: grey felt, black legs, one rust cushion. Its back at z = 0
function sofa(p, v, { PI }) {
  const X = 0.88; for (const s of [-1, 1]) { p.slab(FELT2, s > 0 ? X - 0.15 : -X, s > 0 ? X : -X + 0.15, 0.13, 0.6, 0, 0.76, { r: 0.03, cell: 1 }); for (const z of [0.08, 0.68]) p.slab('black', s * (X - 0.09) - 0.02, s * (X - 0.09) + 0.02, 0, 0.13, z - 0.02, z + 0.02, o0); p.slab(FELT, s > 0 ? 0.006 : -X + 0.155, s > 0 ? X - 0.155 : -0.006, 0.3, 0.45, 0.17, 0.77, { r: 0.035, cell: 1 }); p.box(FELT, [X - 0.17, 0.42, 0.14], [s * (X - 0.15) / 2, 0.63, 0.2], [-0.14, 0, 0], { r: 0.035, cell: 1 }); }
  p.slab(FELT2, -X + 0.15, X - 0.15, 0.13, 0.3, 0.02, 0.74, { r: 0.01, cell: 1 }); p.slab(FELT2, -X + 0.15, X - 0.15, 0.3, 0.78, 0, 0.14, { r: 0.03, cell: 1 }); p.box(RUST, [0.4, 0.38, 0.12], [0.44, 0.62, 0.36], [-0.3, 0.1, 0.12], { r: 0.04, cell: 1 });
}
// the picture over it: the machine as a sign has it, two stacks of copper coils narrowing to a pale spark, a thin ring round them (the ball)
function picture(p, v, { THREE, PI }) {
  const w = 0.7, h = 0.46, DARK = { c: '#22262b', r: 0.8, m: 0, w: 0.1 }; for (const q of [[-w - 0.03, w + 0.03, h, h + 0.03], [-w - 0.03, w + 0.03, -h - 0.03, -h], [-w - 0.03, -w, -h, h], [w, w + 0.03, -h, h]]) p.slab('rail', ...q, 0, 0.045, o0); p.slab(DARK, -w, w, -h, h, 0, 0.03, o0);
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const b = 0.09 + k * 0.03, y = s * (0.075 + k * 0.07); p.slab(BRIGHT, -b, b, y - 0.024, y + 0.024, 0.03, 0.036, o0); }
  p.add('solid', new THREE.RingGeometry(0.395, 0.408, 40).translate(0, 0, 0.032), { c: '#cfd5d8', r: 0.8, m: 0, w: 0 }); p.add('solid', new THREE.CircleGeometry(0.026, 12).translate(0, 0, 0.032), { c: '#eef6fa', r: 0.8, m: 0, w: 0 });
}
// THE MODEL OF THE MACHINE in its glass case, on a white stand: the column a fifteenth of its size
function model(p, v, { PI }) {
  const W = 0.27, y = 0.86, t = 0.62; p.slab('black', -W + 0.03, W - 0.03, 0, 0.07, -W + 0.03, W - 0.03, o0); p.slab('white2', -W, W, 0.07, y - 0.03, -W, W, { r: 0.012, cell: 1 }); p.slab('black', -W - 0.01, W + 0.01, y - 0.03, y, -W - 0.01, W + 0.01, { r: 0.006, cell: 1 }); p.decal('label:MACHINE ROOM', 0.44, 0.11, [0, 0.66, W + 0.002], null, '#26292d');
  p.cyl('white2', 0.17, 0.03, [0, y + 0.015, 0], null, 24); p.cyl('white2', 0.17, 0.02, [0, y + 0.54, 0], null, 24); for (let k = 0; k < 4; k++) { const a = PI / 4 + k * PI / 2; p.cyl('white2', 0.012, 0.5, [Math.cos(a) * 0.155, y + 0.28, Math.sin(a) * 0.155], null, 6); }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) { const r = 0.07 + k * 0.02, h = y + 0.285 + s * (0.05 + k * 0.052); p.lathe(BRIGHT, [0, 1, 2, 3, 4, 5, 6].map((i) => [r + 0.02 * Math.cos(-i * PI / 3), h + 0.02 * Math.sin(-i * PI / 3)]), 24); } p.glowSlab('soft', -0.014, 0.014, y + 0.271, y + 0.299, -0.014, 0.014); p.light([0, y + 0.29, 0.1], 0.12, [0.9, 0.95, 1], null, 1.2);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) p.slab('black', x * (W - 0.006) - 0.006, x * (W - 0.006) + 0.006, y, y + t, z * (W - 0.006) - 0.006, z * (W - 0.006) + 0.006, o0); p.slab('black', -W, W, y + t, y + t + 0.012, -W, W, o0);
  p.glass(2 * W - 0.02, t, [0, y + t / 2, W - 0.005]); for (const s of [-1, 1]) p.glass(2 * W - 0.02, t, [s * (W - 0.005), y + t / 2, 0], [0, s * PI / 2, 0]);
}
// two umbrellas in a stand, one black, one orange: the front doors are where one leaves them
function brollies(p, v, { PI }) {
  p.lathe('gun', [[0.001, 0], [0.13, 0], [0.13, 0.5], [0.118, 0.5], [0.118, 0.03], [0.001, 0.03]], 18);
  for (const [x, z, a, b, c] of [[0.03, 0.03, 0.09, -0.07, 'orange'], [-0.04, -0.03, -0.08, 0.1, 'rubber']]) { const from = p.parts.length; p.lathe(c, [[0.006, 0.06], [0.03, 0.2], [0.038, 0.62], [0.012, 0.68]], 8); p.cyl('chrome', 0.006, 0.12, [0, 0.73, 0], null, 6); p.cyl('black', 0.016, 0.12, [0, 0.83, 0], null, 8); for (const { geo } of p.parts.slice(from)) { geo.rotateX(b); geo.rotateZ(a); geo.translate(x, 0, z); } }
}
// what lies on the counter's ledge: the book visitors sign, with its pen; a bell; a rack of visitors' badges
const SMALL = {
  book(p) { p.slab('dark', -0.17, 0.17, 0, 0.008, -0.12, 0.12, o0); for (const s of [-1, 1]) { p.slab(PAPER, s > 0 ? 0.004 : -0.16, s > 0 ? 0.16 : -0.004, 0.008, 0.02, -0.11, 0.11, o0); for (let k = 0; k < 6; k++) p.slab({ c: '#59626b', r: 0.9, m: 0, w: 0 }, s * 0.082 - 0.06, s * 0.082 + 0.06 - ((k * 5 + s) % 3) * 0.018, 0.02, 0.0205, -0.085 + k * 0.03, -0.079 + k * 0.03, o0); } p.box('orange', [0.13, 0.009, 0.009], [0.08, 0.026, 0.06], [0, 0.4, 0], o0); },
  bell(p) { p.cyl('black', 0.05, 0.012, [0, 0.006, 0], null, 16); p.lathe('chrome', [[0.044, 0.014], [0.042, 0.03], [0.028, 0.048], [0.001, 0.054]], 16); p.cyl('chrome', 0.006, 0.016, [0, 0.06, 0], null, 8); },
  badges(p) { p.slab('black', -0.16, 0.16, 0, 0.012, -0.05, 0.05, o0); p.slab('black', -0.16, 0.16, 0.012, 0.18, -0.05, -0.04, o0); for (let k = 0; k < 6; k++) { const x = -0.104 + (k % 3) * 0.104, y = 0.055 + (k > 2) * 0.078; p.slab(PAPER, x - 0.043, x + 0.043, y - 0.032, y + 0.032, -0.04, -0.036, o0); p.slab('orange', x - 0.043, x + 0.043, y + 0.014, y + 0.032, -0.036, -0.035, o0); } },
};
function thing(p, v, { THREE, PI }) { const [k, deg] = v.split(' '); SMALL[k](p); if (+deg) { const m = new THREE.Matrix4().makeRotationY(+deg * PI / 180); for (const { geo } of p.parts) geo.applyMatrix4(m); } }
export const parts = {
  lobbyGlass: { name: 'Glass doors between two rooms', at: 'edge', variants: ['inside', 'day'], foot: [4, 3, 0.3], loose: true, build: inside },
  lobbyFront: { name: 'Front doors from outside', at: 'edge', variants: ['door'], foot: [4, 4.1, 0.3], loose: true, build: front },
  lobbyCanopy: { name: 'Canopy', variants: ['long'], foot: [3.8, 2.9, 2.6], loose: true, build: canopy },
  lobbyPath: { name: 'Path', variants: ['yard'], foot: [3, 0.9, 8.2], loose: true, build: path },
  lobbyMat: { name: 'Door mat', variants: ['door'], foot: [1.9, 0.02, 1.7], loose: true, build: mat },
  lobbyCounter: { name: 'Reception counter', variants: ['long'], foot: [2.9, 1.1, 0.9], sizes: { long: [-1.45, 1.45, -0.42, 0.42, 0, 1.08] }, top: LEDGE, build: counter },
  lobbyName: { name: 'The lab\'s name on the wall', at: 'wall', variants: ['wall'], foot: [4.8, 2.5, 0.2], hung: 2.4, build: nameWall },
  lobbyFloor: { name: 'Pale stone floor', variants: ['stone'], foot: [5.6, 0.01, 5.6], loose: true, build: stone },
  lobbySofa: { name: 'Sofa', variants: ['two'], foot: [1.8, 0.85, 0.8], sizes: { two: [-0.88, 0.88, 0, 0.77, 0, 0.84] }, build: sofa },
  lobbyPicture: { name: 'Picture of the machine', at: 'wall', variants: ['machine'], foot: [1.5, 1, 0.05], hung: 0.74, build: picture },
  lobbyModel: { name: 'Model of the machine in a case', variants: ['case'], foot: [0.6, 1.5, 0.6], sizes: { case: [-0.28, 0.28, -0.28, 0.28, 0, 1.49] }, build: model },
  lobbyBrollies: { name: 'Umbrella stand', variants: ['two'], foot: [0.3, 0.9, 0.3], sizes: { two: [-0.13, 0.13, -0.13, 0.13, 0, 0.89] }, build: brollies },
  lobbyThing: { name: 'On the counter', variants: Object.keys(SMALL), accepts: (v) => v.split(' ')[0] in SMALL, foot: [0.3, 0.2, 0.2], sizes: { book: [-0.17, 0.17, -0.12, 0.12, 0, 0.03], bell: [-0.05, 0.05, -0.05, 0.05, 0, 0.07], badges: [-0.16, 0.16, -0.05, 0.05, 0, 0.18] }, build: thing },
};
