// THE HALLWAY: a square ring, so things stand by its outer walls or the block's. Coloured lines on the floor lead from the
// conference room's door to every other; over each door a sign sticks out, to be read from along the hall, and on the wall by it
// is the room's name, all three in that room's colour. Its windows look into the fabricator lab and the capacitor room. (A room's
// file: README.md. Its `room` is the plan's hall: { outer, inner } instead of { x, z }. The words and colours are in words.js.)
import { ROOM_SIGNS, POSTERS } from '../words.js?v=3';

export function furnish({ P, on, N, W, S, E }) {
  const wall = (piece, x, z, t, v, up, side = 0) => P(piece, x, z, t, v, { off: [side, up, 0] });
  return [
    P('hallLines', 0, 0, N, 'all'),
    // each door: the sign over it, the name beside it (R, L: which way the door is, as one faces the wall)
    ...[['conf', 0, -10, N, -3, 'R'], ['machine', 0, -6, S, 3, 'R'], ['cap', 14, 0, W, 3, 'R'], ['fab', -14, 0, E, 3, 'L'], ['store', 10, 10, N, 13, 'L'], ['closet', 4, 10, N, 7, 'L'], ['control', 0, 10, N, -3, 'R'], ['pump', -8, 10, N, -11, 'R']]
      .flatMap(([id, x, z, t, at, way]) => [P('hallFlag', x, z, t, id), t % 2 ? wall('hallName', x, at, t, id + ' ' + way, 1.62) : wall('hallName', at, z, t, id + ' ' + way, 1.62)]),
    // the north side, from the conference room's door: the noticeboard, the two lockers bolted to the wall, a ladder to the roof
    wall('hallNotices', 3, -10, N, 'cork', 1.6), wall('extinguisher', 5, -10, N, 'red', 0.85),
    P('cabinet', 6.72, -9.58, N, 'double'), P('cabinet', 8.0, -9.58, N, 'double'), P('hallBrace', 7.36, -10, N, 'pair'), wall('hallPoster', 11, -10, N, 'goggles', 1.62), P('crate', 12.4, -9.25, N, 'small'), wall('breaker', 13, -10, N, 'switches', 1.15),
    wall('screen', 5, -6, S, 'terminal', 1.35), wall('hallPoster', -3, -6, S, 'rail', 1.62), P('crate', -9.1, -9.15, N, 'long'), wall('jbox', -13, -10, N, 'plain', 1.2),
    // the corner the walk goes round: a seat, a water cooler, the clock and the way on, seen from the far end of the hall
    P('chair', 15.2, -9.34, N, 'bench'), P('hallCooler', 16.75, -9.55, N, 'bottle'), P('confPlant', 17.28, -5, E, 'fig 40'), wall('hallClock', 18, -9, E, 'round', 1.95), wall('hallGuide', 18, -7, E, 'east', 1.62),
    // the east side
    wall('extinguisher', 18, -1, E, 'red', 0.85), P('crate', 17.2, 3, E, 'cart'), P('planter', 17.3, 8, E, 'long'), wall('breaker', 14, 7, W, 'switches', 1.15), wall('hallGuide', 17, 14, S, 'south', 1.62),
    // the south side
    P('cabinet', 9.0, 13.58, S, 'double'), P('crate', 10.1, 13.25, S, 'small'), wall('hallPoster', -5, 10, N, 'lamps', 1.62, -0.34), wall('extinguisher', -5, 10, N, 'red', 0.85, 0.42), wall('screen', 1, 14, S, 'status', 1.35), P('cabinet', -9.0, 13.58, S, 'double'), wall('jbox', -13, 10, N, 'plain', 1.2),
    // the west side
    wall('hallGuide', -18, -7, W, 'west', 1.62), P('crate', -17.15, -3.0, W, 'long'), P('chair', -17.35, 4, W, 'bench'), P('crate', -17.2, 8.0, W, 'cart'),
    // the two ladders up to the roof hatches: each stands by the wall its hatch is nearest to (building.js HATCHES)
    ...LADDERS.flatMap(([x, z, t]) => [P('hallLadder', x, z, t, 'roof'), P('hallHatch', x, t === N ? z + REACH : z - REACH, t, 'shut')]),
  ];
}
// where the ladders are: x, the wall's line, which wall; and how far from that line the middle of the hatch over each is
export const LADDERS = [[-7, -10, 0], [5.3, 10, 0]], REACH = 1.1;

// THE LINES ON THE FLOOR, from the conference room's door to every other: the points each goes through. They run by the block's
// wall, the one that turns off first nearest to it, so none crosses another
const AT = { machine: [0], cap: [0.1, 0.58], store: [0.21, 0.7], closet: [0.32, 0.82], control: [0.43, 0.94], fab: [-0.1, 0.58], pump: [-0.21, 0.7] }, DOOR = 0.47;
export const LINES = Object.fromEntries(Object.entries(AT).map(([id, [x, d]]) => {
  const from = [x, -9.6]; if (id === 'machine') return [id, [from, [0, -6 - DOOR]]];
  const s = Math.sign(x), side = 14 + d, start = [from, [x, -6 - d], [s * side, -6 - d]], end = { store: 10, closet: 4, control: 0, pump: -8 }[id];
  return [id, end == null ? [...start, [s * side, 0], [s * (14 + DOOR), 0]] : [...start, [s * side, 10 + d], [end, 10 + d], [end, 10 + DOOR]]];
}));

// ── the parts only the hallway has ──
const STEEL = { c: '#8d9095', r: 0.35, m: 0.7, w: 0.5 }, PLATE = { c: '#25282c', r: 0.45, m: 0.3, w: 0.4 }, WATER = { c: '#7fb4cf', r: 0.12, m: 0, w: 0 }, GLASS = { c: '#9cc7bd', r: 0.15, m: 0, w: 0 }, WADDING = { c: '#8f8266', r: 0.95, m: 0, w: 0.3 }, PALE = '#ffffff', o0 = { r: 0, cell: 1.5 };
// flat shapes of paint: outlines [x, y, z], each wound to face along `n`
function flat(p, { THREE }, polys, c, n) {
  const sw = p.decal('solid', 1, 1, [0, 0, 0]).attributes.uv; p.parts.pop(); const u = (sw.getX(0) + sw.getX(1) + sw.getX(2)) / 3, v = (sw.getY(0) + sw.getY(1) + sw.getY(2)) / 3, at = [], nm = [], uv = [], ix = [];
  for (const q of polys) { const b = at.length / 3, e = [0, 1, 2].map((k) => q[1][k] - q[0][k]), f = [0, 1, 2].map((k) => q[2][k] - q[0][k]), face = (e[1] * f[2] - e[2] * f[1]) * n[0] + (e[2] * f[0] - e[0] * f[2]) * n[1] + (e[0] * f[1] - e[1] * f[0]) * n[2]; for (const c3 of face < 0 ? [...q].reverse() : q) { at.push(...c3); nm.push(...n); uv.push(u, v); } for (let k = 1; k < q.length - 1; k++) ix.push(b, b + k, b + k + 1); }
  const g = new THREE.BufferGeometry(); for (const [k, a, s] of [['position', at, 3], ['normal', nm, 3], ['uv', uv, 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(a), s)); g.setIndex(ix); return p.add('decal', g, c);
}
// the painted lines, each ending in an arrow head at its door. A corner every metre and a half, to carry the light
function lines(p, v, T) {
  const w = 0.036, y = 0.004;
  for (const [id, pts] of Object.entries(LINES)) {
    const Q = [];
    pts.slice(1).forEach(([bx, bz], i) => {
      const [ax, az] = pts[i], L = Math.hypot(bx - ax, bz - az), d = [(bx - ax) / L, (bz - az) / L], last = i === pts.length - 2, a0 = i ? w : 0, b0 = last ? -0.12 : -w, n = Math.max(1, Math.ceil((L + b0 - a0) / 1.5)), c = (s, q) => [ax + d[0] * s - d[1] * q, y, az + d[1] * s + d[0] * q];
      for (let k = 0; k < n; k++) { const s0 = a0 + (L + b0 - a0) * k / n, s1 = a0 + (L + b0 - a0) * (k + 1) / n; Q.push([c(s0, -w), c(s1, -w), c(s1, w), c(s0, w)]); }
      if (last) Q.push([c(L - 0.12, -0.1), c(L + 0.03, 0), c(L - 0.12, 0.1)]); else Q.push([[bx - w, y, bz - w], [bx + w, y, bz - w], [bx + w, y, bz + w], [bx - w, y, bz + w]]);
    });
    flat(p, T, Q, ROOM_SIGNS[id].c, [0, 1, 0]);
  }
}
// A WINDOW FROM THE HALLWAY INTO A ROOM, an edge piece as wide as its variant says, drawn once from each side: the wall under it
// and over it, a dark rounded frame, a sill, a pane. After the control room's window (parts.js), but its glass has an edge: a
// box as large as the pane and as thick, of which nothing is drawn (two specks in its corners), so that the ball finds it there and
// draws where it cuts through it (cut.js: a solid box)
const Y = [1.0, 2.34], SIDE = 0.28;
function pane(p, v, { rrect, rectLoop, solid, THREE }) {
  const H = +v / 2, X = H - SIDE, o = { r: 0.014, cell: 1.2 }, z0 = 0.07, z1 = 0.22, [y0, y1] = Y;
  for (const s of [-1, 1]) { const a = s > 0 ? X : -H + 0.01, b = s > 0 ? H - 0.01 : -X; p.slab('white', a, b, 0.15, 1.205, z0, z1, o); p.slab('band', a, b, 1.22, 1.52, z0, z1 - 0.03, o); p.slab('white', a, b, 1.535, 3, z0, z1, o); p.slab('dark', s > 0 ? X : -H, s > 0 ? H : -X, 0, 3, 0.03, z0, o0); }
  const n = Math.round(X); for (let k = 0; k < n; k++) { const a = -X + 2 * X * k / n + 0.007, b = -X + 2 * X * (k + 1) / n - 0.007; p.slab('white', a, b, 0.15, y0 - 0.02, z0, z1, o); p.slab('white', a, b, y1 + 0.02, 3, z0, z1, o); }
  for (const [a, b] of [[0, y0], [y1, 3]]) p.slab('dark', -X, X, a, b, 0.03, z0, o0); p.slab('black', -H, H, 0, 0.15, 0.04, 0.25, { r: 0.012, cell: 1.5 });
  // (the wall's wadding: under the pane, beside it, and over it up to the roof)
  for (const [a, b, c, d] of [[-H, H, 0, y0 - 0.03], [-H, H, y1 + 0.03, 3.7], [-H, -X, y0 - 0.03, y1 + 0.03], [X, H, y0 - 0.03, y1 + 0.03]]) solid(p.slab(WADDING, a, b, c, d, -0.001, 0.031, o0));
  p.sweep('black', rrect(0.12, 0.3, 0.03, 3, 0, 0), rectLoop(2 * X, y1 - y0, 0.2, { cx: 0, cy: (y0 + y1) / 2, z: 0.13 }), { closed: true });
  p.slab('black', -X - 0.02, X + 0.02, y0 - 0.1, y0 - 0.055, 0.2, 0.34, { r: 0.012, cell: 1.5 }); p.slab('orange', -X - 0.02, X + 0.02, y0 - 0.092, y0 - 0.063, 0.34, 0.344, o0);
  p.glass(2 * X, y1 - y0, [0, (y0 + y1) / 2, 0.02]);
  { const e = 0.0015, a = [-X + 0.062, y0 + 0.062, 0.013], b = [X - 0.062, y1 - 0.062, 0.023], g = new THREE.BufferGeometry(), at = [...a, a[0] + e, a[1], a[2], a[0], a[1] + e, a[2], ...b, b[0] - e, b[1], b[2], b[0], b[1] - e, b[2]]; g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(at), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 18 }, (_, i) => (i % 3 === 2 ? 1 : 0))), 3)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(12), 2)); g.setIndex([0, 1, 2, 3, 4, 5]); solid(p.add('solid', g, GLASS)); }
}
// a sign sticking out over a door: a plate with the room's name on both sides, on two rods from the ceiling and an arm from the wall
function flag(p, id) {
  const z0 = 0.5, z1 = 1.7, y0 = 2.2, y1 = 2.65, t = 0.022, m = [(y0 + y1) / 2, (z0 + z1) / 2]; p.slab(PLATE, -t, t, y0 - 0.012, y1 + 0.012, z0 - 0.012, z1 + 0.012, { r: 0.006, cell: 1.5 });
  for (const s of [-1, 1]) p.decal('name:' + id, z1 - z0, y1 - y0, [s * (t + 0.002), m[0], m[1]], [0, s * Math.PI / 2, 0], PALE);
  for (const z of [0.95, 1.5]) p.slab('black', -0.012, 0.012, y1, 3.0, z - 0.012, z + 0.012, o0); p.slab('black', -0.015, 0.015, 2.36, 2.42, 0.2, z0, o0);
}
// a room's name on the wall beside its door: a wide plate, a block in the room's colour at the end toward the door, an arrow on it
function name(p, v) {
  const [id, way] = v.split(' '), s = way === 'L' ? -1 : 1, H = 0.24, L = 0.8, e = 0.32; p.slab(PLATE, -L, L, -H - 0.012, H + 0.012, 0, 0.03, { r: 0.006, cell: 1.5 });
  const a = s > 0 ? -L + 0.01 : -L + e, b = s > 0 ? L - e : L - 0.01; p.decal('name:' + id, b - a, 2 * H, [(a + b) / 2, 0, 0.032], null, PALE);
  p.slab({ c: ROOM_SIGNS[id].c, r: 0.5, m: 0, w: 0.3 }, s > 0 ? L - e + 0.01 : -L + 0.01, s > 0 ? L - 0.01 : -L + e - 0.01, -H, H, 0.03, 0.036, o0); p.decal('arrow', 0.34, 0.12, [s * (L - e / 2) + s * 0.022, 0, 0.038], s > 0 ? null : [0, 0, Math.PI], '#17191b');
}
// where the ways part: the rooms on ahead, one under another, each with its colour and an arrow
const GUIDES = { east: ['R', 'cap', 'store', 'closet', 'control'], south: ['R', 'store', 'closet', 'control', 'pump'], west: ['L', 'fab', 'pump'] }, SHORT = { cap: 'CAPACITORS', store: 'STORE ROOM', closet: 'CLOSET', control: 'CONTROL ROOM', pump: 'PUMP ROOM', fab: 'FABRICATORS' };
function guide(p, v) {
  const [way, ...ids] = GUIDES[v], h = 0.24, L = 0.72, top = ids.length * h / 2, s = way === 'L' ? -1 : 1; p.slab(PLATE, -L, L, -top - 0.02, top + 0.02, 0, 0.03, { r: 0.006, cell: 1.5 });
  ids.forEach((id, i) => { const y = top - (i + 0.5) * h; p.slab({ c: ROOM_SIGNS[id].c, r: 0.5, m: 0, w: 0.3 }, s > 0 ? L - 0.36 : -L + 0.02, s > 0 ? L - 0.02 : -L + 0.36, y - h / 2 + 0.012, y + h / 2 - 0.012, 0.03, 0.036, o0); p.decal('arrow', 0.38, 0.12, [s * (L - 0.165), y, 0.038], s > 0 ? null : [0, 0, Math.PI], '#17191b'); p.decal('label:' + SHORT[id], 0.94, 0.225, [-s * 0.2, y, 0.032], null, '#efeee8'); });
}
const framed = (p, pic, w, h, surf) => { const e = 0.03; for (const q of [[-w - e, w + e, h, h + e], [-w - e, w + e, -h - e, -h], [-w - e, -w, -h, h], [w, w + e, -h, h]]) p.slab(surf, ...q, 0, 0.046, o0); p.slab('dark', -w, w, -h, h, 0, 0.03, o0); p.decal(pic, 2 * w, 2 * h, [0, 0, 0.032], null, PALE); };
// the clock: a black rim, its face, the hands at nine minutes past ten
function clockFace(p, v, { THREE, PI }) {
  p.lathe('black', [[0.001, 0], [0.24, 0], [0.24, 0.05], [0.215, 0.05], [0.215, 0.028], [0.001, 0.028]], 28, [0, 0, 0], [Math.PI / 2, 0, 0]);
  const q = p.decal('clock', 1, 1, [0, 0, 0]).attributes.uv; p.parts.pop(); const lo = [Math.min(...q.array.filter((_, i) => i % 2 === 0)), Math.min(...q.array.filter((_, i) => i % 2))], hi = [Math.max(...q.array.filter((_, i) => i % 2 === 0)), Math.max(...q.array.filter((_, i) => i % 2))], g = new THREE.CircleGeometry(0.216, 28), u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, lo[0] + (hi[0] - lo[0]) * u.getX(i), lo[1] + (hi[1] - lo[1]) * u.getY(i)); g.translate(0, 0, 0.03); p.add('decal', g, PALE);
  for (const [turn, len, w, z, c] of [[(10 + 9 / 60) / 12, 0.115, 0.011, 0.036, 'black'], [9 / 60, 0.17, 0.008, 0.04, 'black'], [35 / 60, 0.18, 0.003, 0.043, 'orange']]) { const a = turn * 2 * PI, r = len / 2 - 0.02; p.box(c, [w * 2, len + 0.04, 0.003], [Math.sin(a) * r, Math.cos(a) * r, z], [0, 0, -a], o0); } p.cyl('black', 0.014, 0.02, [0, 0, 0.038], [PI / 2, 0, 0], 10);
}
// A LADDER UP TO THE ROOF HATCH, off the wall on brackets: its back to the wall, z = 0 the wall's line
function ladder(p, v, { PI }) {
  const z = 0.63, w = 0.22, top = 2.82; for (const s of [-1, 1]) { p.slab(STEEL, s * w - 0.016, s * w + 0.016, 0, top, z - 0.032, z + 0.032, { r: 0.006, cell: 1.5 }); p.slab('black', s * w - 0.05, s * w + 0.05, 0, 0.012, z - 0.07, z + 0.07, o0); for (const y of [0.55, 2.2]) p.slab('black', s * w - 0.012, s * w + 0.012, y - 0.02, y + 0.02, 0.21, z - 0.03, o0); }
  for (const y of [0.55, 2.2]) p.slab('black', -w - 0.05, w + 0.05, y - 0.05, y + 0.05, 0.21, 0.23, o0); for (let k = 0; k < 9; k++) p.cyl(k === 8 ? 'orange' : 'rail', 0.016, 2 * w, [0, 0.3 + k * 0.3, z], [0, 0, PI / 2], 8);
}
// THE HATCH ITSELF, in the ceiling: a frame round it, its lid with a handle, two hinges and the word ROOF; the thickness of it goes up
// through the ceiling to the floor of the stairs' well, where the same hatch is seen from above (parts.js hut). Its middle at 0, 0
function hatch(p, v, { solid, PI }) {
  const r = 0.36, f = 0.45, y = 3.0; for (const q of [[-f, f, -f, -r], [-f, f, r, f], [-f, -r, -r, r], [r, f, -r, r]]) p.slab('orange', q[0], q[1], y - 0.035, y, q[2], q[3], o0);
  p.slab('white2', -r + 0.008, r - 0.008, y - 0.022, y, -r + 0.008, r - 0.008, { r: 0.006, cell: 1.5 }); solid(p.slab(WADDING, -r, r, y + 0.06, 3.17, -r, r, o0)); for (const s of [-1, 1]) for (const [a, b, c, d] of [[s * f - 0.012, s * f + 0.012, -f, f], [-f, f, s * f - 0.012, s * f + 0.012]]) p.slab('gun', a, b, y + 0.06, 3.17, c, d, o0);
  p.slab('black', -0.13, 0.13, y - 0.07, y - 0.05, 0.22, 0.245, o0); for (const x of [-0.12, 0.12]) p.slab('black', x - 0.01, x + 0.01, y - 0.06, y - 0.02, 0.22, 0.245, o0); for (const x of [-0.2, 0.2]) p.slab('black', x - 0.05, x + 0.05, y - 0.045, y - 0.02, -r - 0.05, -r + 0.05, o0);
  p.decal('label:ROOF', 0.52, 0.13, [0, y - 0.024, 0.02], [PI / 2, 0, 0], '#26292d');
}
// what holds the two lockers to the wall: a rail along it, arms to the lockers' backs, a strap over each top with its bolt at the front,
// and a steel foot at each corner bolted to the floor. x = 0 midway between the two, z = 0 the wall's line; they stand 0.42 to 1.02 m off it
function brace(p, v, { PI }) {
  const top = 2.05, back = 0.42, front = 1.02; p.slab('black', -1.2, 1.2, 1.8, 1.9, 0.21, 0.26, o0);
  for (const m of [-0.64, 0.64]) {
    for (const s of [-1, 1]) {
      const x = m + s * 0.4; p.slab(STEEL, x - 0.03, x + 0.03, 1.82, 1.88, 0.26, back, o0); p.slab(STEEL, x - 0.03, x + 0.03, 1.88, top + 0.008, back - 0.008, back, o0); p.slab(STEEL, x - 0.03, x + 0.03, top, top + 0.008, back, front + 0.008, o0); p.slab(STEEL, x - 0.03, x + 0.03, top - 0.12, top, front, front + 0.008, o0); p.cyl('orange', 0.014, 0.012, [x, top - 0.075, front + 0.013], [PI / 2, 0, 0], 6);
      p.slab(STEEL, x - 0.05, x + 0.05, 0, 0.008, front, front + 0.1, o0); p.slab(STEEL, x - 0.05, x + 0.05, 0, 0.13, front, front + 0.008, o0); p.cyl('orange', 0.016, 0.014, [x, 0.014, front + 0.055], null, 6); p.cyl('orange', 0.013, 0.012, [x, 0.095, front + 0.013], [PI / 2, 0, 0], 6);
    }
  }
}
// a water cooler: a white column, a dark bay with two taps and a tray, a bottle on top, a tube of cups at its side. Its middle at z = 0
function cooler(p, v, { PI }) {
  const w = 0.17; p.slab('white2', -w, w, 0.03, 0.72, -w, w, { r: 0.02 }); p.slab('black', -w + 0.02, w - 0.02, 0, 0.03, -w + 0.02, w - 0.02, o0); p.slab('white2', -w, w, 0.72, 1.0, -w, 0.04, { r: 0.012 }); for (const s of [-1, 1]) p.slab('white2', s > 0 ? w - 0.03 : -w, s > 0 ? w : -w + 0.03, 0.72, 1.0, 0.03, w, { r: 0.006 }); p.slab('white2', -w, w, 0.96, 1.04, -w, w, { r: 0.012 });
  p.slab('dark', -w + 0.03, w - 0.03, 0.735, 0.96, 0.04, 0.05, o0); p.slab('black', -w + 0.035, w - 0.035, 0.72, 0.735, 0.05, w + 0.02, o0); for (const [x, c] of [[-0.06, WATER], [0.06, 'red']]) { p.cyl('chrome', 0.012, 0.05, [x, 0.9, 0.09], null, 8); p.slab(c, x - 0.015, x + 0.015, 0.925, 0.94, 0.05, 0.12, o0); }
  p.lathe('black', [[0.001, 1.04], [0.075, 1.04], [0.075, 1.07], [0.001, 1.07]], 14); p.lathe(WATER, [[0.05, 1.07], [0.062, 1.11], [0.135, 1.17], [0.14, 1.2], [0.14, 1.27], [0.132, 1.28], [0.132, 1.3], [0.14, 1.31], [0.14, 1.42], [0.125, 1.46], [0.001, 1.47]], 18);
  p.cyl('grey', 0.04, 0.32, [w + 0.045, 0.8, 0.02], null, 12); p.cyl('white2', 0.034, 0.05, [w + 0.045, 0.62, 0.02], null, 12); p.slab('grey2', -0.09, 0.09, 0.3, 0.5, w, w + 0.004, o0);
}
const IDS = Object.keys(ROOM_SIGNS);
export const parts = {
  hallLines: { name: 'Lines on the floor', variants: ['all'], foot: [30, 0.01, 20], loose: true, build: lines },
  hallWindow: { name: 'Window from the hallway', at: 'edge', variants: ['4', '3'], foot: [4, 3, 0.4], loose: true, build: pane },
  hallFlag: { name: 'Sign over a door', variants: IDS, foot: [0.1, 0.5, 1.2], hung: true, build: flag },
  hallName: { name: 'Room name on the wall', at: 'wall', variants: IDS.flatMap((id) => [id + ' L', id + ' R']), foot: [1.6, 0.5, 0.05], hung: 0.8, build: name },
  hallGuide: { name: 'Way board', at: 'wall', variants: Object.keys(GUIDES), foot: [1.5, 1, 0.05], hung: 0.74, build: guide },
  hallNotices: { name: 'Noticeboard', at: 'wall', variants: ['cork'], foot: [1.5, 1.1, 0.05], hung: 0.8, build: (p) => framed(p, 'notices', 0.77, 0.513, 'rail') },
  hallPoster: { name: 'Safety poster', at: 'wall', variants: Object.keys(POSTERS), foot: [0.7, 1, 0.04], hung: 0.34, build: (p, v) => framed(p, 'poster:' + v, 0.31, 0.465, 'black') },
  hallClock: { name: 'Clock', at: 'wall', variants: ['round'], foot: [0.5, 0.5, 0.05], hung: 0.24, build: clockFace },
  hallLadder: { name: 'Ladder to the roof', variants: ['roof'], foot: [0.6, 2.9, 0.7], hung: true, build: ladder },
  hallHatch: { name: 'Roof hatch', variants: ['shut'], foot: [0.9, 3.2, 0.9], hung: true, build: hatch },
  hallBrace: { name: 'Locker brackets', variants: ['pair'], foot: [2.4, 2.1, 1.1], hung: true, build: brace },
  hallCooler: { name: 'Water cooler', variants: ['bottle'], foot: [0.45, 1.5, 0.4], sizes: { bottle: [-0.17, 0.25, -0.17, 0.19, 0, 1.47] }, build: cooler },
};
