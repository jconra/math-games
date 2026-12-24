// THE LAB BUILDING, as a list of the station kit's pieces (plain data: kit/layout.js buildRoom makes it). Written from
// plan.js: each room's floor, ceiling, walls, trim, ribs and corner posts laid out by rule, its doors where the plan has
// them, and its furniture by hand. The grid has 1 m cells here (kit/grid.js: a room may bring its own), so a piece's cell
// is simply its place in the plan, in metres.
// Zones (each its own meshes): a room each and its ceiling ('ceil:' and the room), each doorway ('door:' and its room), the roof ('roof') and what stands on it
// ('top'), so all three can be lifted off to look in; the outside walls ('skin'); what is under the floor ('under').
import { PLAN, roomOf, sideOf } from './plan.js?v=2';
import { FOOT_OF } from './things.js?v=2';

export const GRID = { cell: 1, step: 1, deck: 0, deckH: 4 };
// (a place that is not on the half metre: the nearest one, and the rest as the piece's nudge, in its own turned frame)
function P(piece, x, z, turn, variant, more) {
  const cx = Math.round(x * 2) / 2, cz = Math.round(z * 2) / 2, dx = x - cx, dz = z - cz, c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn], o = more?.off || [0, 0, 0];
  const off = [o[0] + dx * c - dz * s, o[1], o[2] + dx * s + dz * c].map((v) => +v.toFixed(4));
  return { piece, cell: [cx, cz], turn, ...(variant ? { variant } : {}), ...(more || {}), ...(off.some((v) => v) ? { off } : {}) };
}
const MIX = ['plain', 'plain', 'dark', 'plain', 'locker', 'plain'];
let seed = 0;

// one face of a wall: along `ax` ('x' or 'z') from a to b at `at`, facing `turn`. doors: where along it a door stands (the
// door is drawn once, by the plan); gaps: [from, to] stretches left out (a window); mix: which panels it takes
function wallRun(out, ax, at, a, b, turn, { doors = [], gaps = [], tall = false, bare = [], mix = MIX, cornice = 'cornice' } = {}) {
  const put = (piece, s, variant, more) => out.push(ax === 'x' ? P(piece, s, at, turn, variant, more) : P(piece, at, s, turn, variant, more));
  const inGap = (s) => gaps.some(([g0, g1]) => s > g0 && s < g1), seg = [];
  for (let s = a; s < b - 0.01; s += 2) {
    const c = s + 1; if (inGap(c)) { seg.push([c, 2, 'gap']); continue; }
    const d = doors.find((q) => Math.abs(q - c) < 1.01);
    if (d == null) seg.push([c, 2, mix[seed++ % mix.length]]); else seg.push([d > c ? c - 0.5 : c + 0.5, 1, 'half']);
  }
  for (const [c, w, v] of seg) {
    const one = w === 1;
    if (v !== 'gap') { put(one ? 'labWall1' : 'wall', c, one ? 'plain' : v); put(one ? 'labTrim1' : 'trim', c, 'base'); }
    put('labCore', c, (v === 'gap' ? 'over 2' : one ? 'wall 1' : 'wall 2') + (tall ? ' tall' : ''));
    if (!tall) put(one ? 'labTrim1' : 'trim', c, cornice);
  }
  for (const d of doors) { put('labCore', d, 'over 2' + (tall ? ' tall' : '')); if (!tall) put('trim', d, cornice); }
  // (a tall room: the band between the storeys and a second storey of panels, right across over doors and windows)
  if (tall) for (let s = a + 1; s < b; s += 2) { put('filler', s, Math.abs(s) < 3 ? 'band' : 'ledge'); put('wall', s, 'plain', { deck: 1 }); put('trim', s, 'cornice', { deck: 1 }); }
  for (let s = a + 2; s < b - 0.01; s += 2) {
    if (!doors.some((d) => Math.abs(d - s) < 0.5) && !gaps.some(([g0, g1]) => s > g0 + 0.1 && s < g1 - 0.1) && !bare.some(([g0, g1]) => s > g0 && s < g1)) put('rib', s, 'strip');
    if (tall && !bare.some(([g0, g1]) => s > g0 && s < g1)) put('rib', s, 'strip', { deck: 1 });
  }
}
const doorsOn = (id, ax, at) => PLAN.doors.filter((d) => (d[3] === id || d[4] === id) && (ax === 'x' ? d[2] === 'h' && d[1] === at : d[2] === 'v' && d[0] === at)).map((d) => (ax === 'x' ? d[0] : d[1]));

function shellOf(r, out, ceil) {
  const [x0, x1] = r.x, [z0, z1] = r.z, tall = r.h > 4, id = r.id;
  const gap = (ax, at) => (ax === 'x' && at === PLAN.window.z && (id === 'machine' || id === 'control') ? [PLAN.window.x] : []);
  // (no ribs behind the conference room's big screen, nor where the machine's copper bars go through the wall)
  const bare = (t) => (id === 'conf' && t === 0 ? [[-2.3, 2.3]] : (id === 'machine' && t === 3) || (id === 'cap' && t === 1) ? [[-0.7, 0.7]] : []);
  for (const [ax, at, a, b, t] of [['x', z0, x0, x1, 0], ['z', x0, z0, z1, 1], ['x', z1, x0, x1, 2], ['z', x1, z0, z1, 3]]) wallRun(out, ax, at, a, b, t, { doors: doorsOn(id, ax, at), gaps: gap(ax, at), tall, bare: bare(t), mix: id === 'machine' || id === 'control' ? ['plain', 'dark', 'plain'] : MIX });
  for (const [x, z, t] of [[x0, z0, 0], [x0, z1, 1], [x1, z1, 2], [x1, z0, 3]]) { out.push(P('corner', x, z, t, 'inside')); if (tall) out.push(P('corner', x, z, t, 'inside', { deck: 1 })); }
  for (let x = x0 + 1, i = 0; x < x1; x += 2, i++) for (let z = z0 + 1, j = 0; z < z1; z += 2, j++) {
    out.push(P('floor', x, z, (i + j) % 2, id === 'pump' || id === 'closet' ? 'tread' : id === 'machine' && Math.hypot(x, z) < 3.2 ? 'tread' : 'deck'));
    if (tall) ceil.push(P('ceilbig', x, z, 0, (i + j) % 2 ? 'coffer' : 'light'));
    else ceil.push(P('ceiling', x, z, 0, (i + j) % 2 === 0 ? 'light' : 'panel'));
  }
  if (!tall) for (let x = x0 + 2; x < x1; x += 4) for (let z = z0 + 1; z < z1; z += 2) ceil.push(P('beam', x, z, 1));
}

function hallway(out, ceil) {
  const H = PLAN.hall, [X0, X1] = H.outer.x, [Z0, Z1] = H.outer.z, [x0, x1] = H.inner.x, [z0, z1] = H.inner.z;
  const o = (ax, at) => ({ doors: doorsOn('hall', ax, at) });
  wallRun(out, 'x', Z0, X0, X1, 0, o('x', Z0)); wallRun(out, 'x', Z1, X0, X1, 2, o('x', Z1)); wallRun(out, 'z', X0, Z0, Z1, 1, o('z', X0)); wallRun(out, 'z', X1, Z0, Z1, 3, o('z', X1));
  wallRun(out, 'x', z0, x0, x1, 2, o('x', z0)); wallRun(out, 'x', z1, x0, x1, 0, o('x', z1)); wallRun(out, 'z', x0, z0, z1, 3, o('z', x0)); wallRun(out, 'z', x1, z0, z1, 1, o('z', x1));
  for (const [x, z, t] of [[X0, Z0, 0], [X0, Z1, 1], [X1, Z1, 2], [X1, Z0, 3]]) out.push(P('corner', x, z, t, 'inside'));
  for (const [x, z, t] of [[x1, z1, 0], [x1, z0, 1], [x0, z0, 2], [x0, z1, 3]]) out.push(P('corner', x, z, t, 'outside'));
  // the floor: a walkway down the middle, a cross where it turns (the kit's junction does the same); a cable tray overhead
  for (let x = x0 + 1; x < x1; x += 2) for (const [z, t] of [[Z0 + 1, 2], [Z0 + 3, 0], [z1 + 1, 2], [z1 + 3, 0]]) { out.push(P('floor', x, z, t, 'walk')); ceil.push(P('ceiling', x, z, t, 'tray')); }
  for (let z = z0 + 1; z < z1; z += 2) for (const [x, t] of [[X0 + 1, 3], [X0 + 3, 1], [x1 + 1, 3], [x1 + 3, 1]]) { out.push(P('floor', x, z, t, 'walk')); ceil.push(P('ceiling', x, z, t, 'tray')); }
  for (const cx of [X0 + 2, X1 - 2]) for (const cz of [Z0 + 2, Z1 - 2]) for (const [dx, dz, t] of [[1, 1, 0], [-1, 1, 3], [-1, -1, 2], [1, -1, 1]]) { out.push(P('floor', cx + dx, cz + dz, t, 'walkL')); ceil.push(P('ceiling', cx + dx, cz + dz, t, 'light')); }
}

// ── what stands in the rooms ──
const N = 0, W = 1, S = 2, E = 3;                      // the wall a thing has its back to (up the page, left, down, right)
// (a thing standing on a top `h` metres up: a table 0.76, a workbench 0.92, a small crate 0.6)
const on = (h, piece, x, z, turn, variant) => P(piece, x, z, turn, variant, { off: [0, h, 0] }), TABLE = 0.76, BENCH = 0.92, BOX = 0.6, STAND = 0.62;
const FURNITURE = {
  machine: [
    P('labConduit', -5.76, -3, W, 'four'), P('labConduit', -5.76, 3, W, 'four'), P('labConduit', 5.76, -3, E, 'four'), P('labConduit', 5.76, 3, E, 'four'),
    P('jbox', -6, -1, W, 'plain', { off: [0, 1.2, 0] }), P('jbox', 6, 5, E, 'plain', { off: [0, 1.2, 0] }), P('breaker', 3, -6, N, 'switches', { off: [0.4, 1.15, 0] }), P('extinguisher', -3, -6, N, 'red', { off: [-0.4, 0.85, 0] }),
    P('wormhole', 0, 0, 0, 'column'), P('labSign', 6, 1.42, E, 'COIL POWER', { off: [0, 1.95, 0.02] }), P('crate', -4.9, 4.9, W, 'small'), P('cabinet', 4.6, -5.58, N, 'double'), P('crate', -5.0, -5.1, N, 'cart'),
  ],
  control: [
    P('labConsole', 0, 6.42, N, 'window'), P('desk', -1.58, 8.52, W), P('chair', -0.62, 8.57, E, 'desk'), P('breaker', 2, 7, E, 'switches', { off: [0, 1.15, 0] }),
    P('screen', 2, 9, E, 'status', { off: [0, 1.35, 0] }), P('extinguisher', 1.5, 10, S, 'red', { off: [0, 0.85, 0.02] }), P('chair', 0.66, 7.85, E, 'stool'),
    P('labBench', 1.58, 8.3, E, 'drawers'), on(BENCH, 'labThing', 1.32, 8.78, E, 'scope 8'), on(BENCH, 'labThing', 1.22, 8.3, E, 'tablet -12'), on(BENCH, 'labThing', 1.24, 7.96, E, 'meter 8'), on(BENCH, 'labThing', 1.36, 7.55, E, 'cable'),
    on(TABLE, 'labThing', -1.2, 9.04, W, 'mug 40'), on(TABLE, 'labThing', -1.3, 8.05, W, 'clipboard -10'),
  ],
  closet: [
    P('labShelf', 4.2, 6.77, N, 'three'), P('cabinet', 2.42, 7.85, W, 'double'), P('cabinet', 2.42, 9.1, W, 'double'), P('cabinet', 5.58, 7.85, E, 'double'), P('crate', 5.2, 9.0, E, 'small'), on(BOX, 'crate', 5.2, 9.0, N, 'small'),
  ],
  store: [
    P('labShelf', 9.4, 6.77, N, 'three'), P('labShelf', 12.3, 9.23, S, 'three'), P('pallet', 12.4, 7.0, N, 'boxes'), P('crate', 13.0, 8.2, E, 'large'), P('cabinet', 6.42, 8.6, W, 'double'), P('cabinet', 6.42, 7.35, W, 'double'),
    P('crate', 7.8, 9.3, N, 'small'), on(1.1, 'crate', 13.0, 8.2, N, 'small'),
  ],
  pump: [
    P('labPump', -5.4, 6.95, N, 'pair'), P('labPump', -9.0, 6.95, N, 'pair'), P('labPump', -12.2, 6.95, N, 'pair'), P('jbox', -14, 9, W, 'plain', { off: [0, 1.2, 0] }), P('breaker', -3, 10, S, 'switches', { off: [0, 1.15, 0] }), P('crate', -2.9, 7.0, E, 'small'),
    P('labShelf', -11.4, 9.23, S, 'three'), P('cabinet', -5.2, 9.58, S, 'double'), P('crate', -6.5, 9.25, S, 'cart'), P('crate', -4.1, 9.2, S, 'small'),
  ],
  // the fabricator lab: his two Fabricators, each on its stand, and the console along the far wall, the ball going through
  // the first and its stand; his
  // LargeFabricator straight ahead of the door; his lab equipment on the long table and along the near wall by our cabinets
  fab: [
    P('labStand', -11.6, -5.16, N, 'steel'), on(STAND, 'makerFab', -11.6, -5.16, N, 'Fabricator'), P('labStand', -9.35, -5.16, N, 'steel'), on(STAND, 'makerFab', -9.35, -5.16, N, 'Fabricator'), P('makerLab', -7.25, -5.08, N, 'ComputerConsole'), P('makerLarge', -7.66, -0.4, E, 'LargeFabricator'),
    P('labShelf', -13.23, -2.95, W, 'three'), P('crate', -13.2, -5.2, W, 'small'), on(BOX, 'crate', -13.2, -5.2, N, 'small'),
    P('bench', -11.75, 3.0, N, 'packing'), P('table', -8.85, 3.0, N, 'long'), P('chair', -8.6, 2.15, S, 'stool'), P('chair', -11.0, 3.9, S, 'stool'),
    on(TABLE, 'makerLab', -9.5, 3.08, S, 'RobotArm -12'), on(TABLE, 'makerLab', -9.0, 3.05, S, 'Centrifuge'), on(TABLE, 'makerLab', -8.55, 3.0, S, 'PipetteStation 8'), on(TABLE, 'makerLab', -8.15, 3.05, S, 'Microscope 12'),
    P('labBench', -6.42, 3.2, E, 'drawers'), P('screen', -6, 3, E, 'terminal', { off: [0, 1.5, 0] }), P('chair', -7.42, 3.4, W, 'desk'),
    on(BENCH, 'labThing', -6.72, 2.62, E, 'supply 6'), on(BENCH, 'labThing', -6.68, 3.12, E, 'scope -5'), on(BENCH, 'labThing', -6.72, 3.66, E, 'solder'), on(BENCH, 'labThing', -6.86, 4.0, E, 'mug 150'), on(BENCH, 'labThing', -10.6, 3.05, N, 'meter 25'),
    P('makerLab', -7.55, 5.1, S, 'SpecimenTank'), P('makerLab', -8.7, 5.05, S, 'Freezer'), P('cabinet', -9.9, 5.58, S, 'double'), P('cabinet', -11.15, 5.58, S, 'double'), P('crate', -6.62, 5.35, S, 'small'), on(BOX, 'labThing', -6.62, 5.35, S, 'cable 30'),
    P('crate', -12.65, 5.0, S, 'large'), on(1.1, 'crate', -12.6, 5.1, W, 'small'),
  ],
  cap: [
    ...[-4.4, -3.2, -2.0, -0.8, 0.4, 1.6, 2.8, 4.0].map((z) => P('labCap', 6.39, z + 0.2, W, 'bank')),
    ...[-4.9, -3.7, -2.5, 2.5, 3.7, 4.9].map((z) => P('labCap', 12.45, z, E, 'bank')),
    P('breaker', 9, -6, N, 'switches', { off: [0, 1.15, 0] }), P('jbox', 11, -6, N, 'plain', { off: [0.3, 1.2, 0] }), P('extinguisher', 9.4, 6, S, 'red', { off: [0, 0.85, 0] }), P('labSign', 10.6, 6, S, 'HIGH VOLTAGE', { off: [0, 1.95, 0.02] }), P('labGland', 6.22, 0, W, 'three'),
    P('cabinet', 8.2, 5.58, S, 'double'), P('crate', 10.6, 5.2, S, 'cart'), P('crate', 8.0, -5.2, N, 'small'), on(BOX, 'crate', 8.0, -5.2, W, 'small'), P('labBench', 10.2, -5.58, N, 'drawers'), on(BENCH, 'labThing', 9.75, -5.3, N, 'supply'), on(BENCH, 'labThing', 10.3, -5.26, N, 'meter -30'), on(BENCH, 'labThing', 10.75, -5.22, N, 'clipboard 14'),
  ],
  conf: [
    // (the long table runs from near the door to the big screen, so the ball's edge goes straight across it, about a metre
    // in, and through the first chair on either side)
    ...[-12.7, -14.7, -16.7].flatMap((z) => [P('table', -0.45, z, 1, 'long'), P('table', 0.45, z, 1, 'long')]),
    ...[-12.4, -13.95, -15.5, -17.0].flatMap((z, i) => [P('chair', -1.3 - (i % 2) * 0.08, z, W, 'desk'), P('chair', 1.3 + ((i + 1) % 2) * 0.07, z - 0.04, E, 'desk')]),
    on(TABLE, 'labThing', -0.62, -12.7, W, 'tablet 6'), on(TABLE, 'labThing', -0.5, -12.25, W, 'mug 200'), on(TABLE, 'labThing', 0.62, -12.45, E, 'clipboard 12'), on(TABLE, 'labThing', 0.6, -12.05, E, 'mug 30'),
    on(TABLE, 'labThing', -0.62, -13.95, W, 'clipboard -7'), on(TABLE, 'labThing', 0.62, -14.05, E, 'tablet -10'), on(TABLE, 'labThing', 0.5, -13.6, E, 'mug 100'), on(TABLE, 'labThing', -0.6, -15.5, W, 'tablet'), on(TABLE, 'labThing', 0.6, -15.6, E, 'clipboard 5'), on(TABLE, 'labThing', -0.55, -16.6, W, 'mug 310'), on(TABLE, 'labThing', 0.0, -13.2, N, 'tubes 24'),
    P('labScreen', 0, -19.78, N, 'wall'), P('planter', -5.0, -19.1, N, 'tall'), P('planter', 5.0, -19.1, N, 'tall'),
    P('labBench', -5.58, -15.9, W, 'drawers'), on(BENCH, 'labThing', -5.26, -15.4, W, 'microscope 10'), on(BENCH, 'labThing', -5.26, -15.95, W, 'tubes -8'), on(BENCH, 'labThing', -5.2, -16.45, W, 'clipboard 8'),
    P('cabinet', 5.58, -14.4, E, 'double'), P('cabinet', 5.58, -15.65, E, 'double'),
    P('dispenser', 3.4, -10.42, S, 'drinks'), P('cabinet', 4.75, -10.42, S, 'double'), P('chair', -3.15, -10.75, S, 'bench'), P('planter', -4.9, -10.75, S, 'long'), P('screen', -6, -13, W, 'status', { off: [0, 1.35, 0] }),
  ],
  hall: [
    P('breaker', 3, -10, N, 'switches', { off: [0, 1.15, 0.02] }), P('extinguisher', -3, 10, N, 'red', { off: [0.4, 0.85, 0.02] }), P('jbox', 7, 10, N, 'plain', { off: [0.4, 1.2, 0] }), P('screen', -5, 10, N, 'status', { off: [0, 1.35, 0.02] }),
    P('screen', 5, -6, S, 'terminal', { off: [0, 1.35, 0.02] }), P('extinguisher', 18, -1, E, 'red', { off: [0, 0.85, 0.02] }), P('breaker', 14, 7, W, 'switches', { off: [0, 1.15, 0.02] }), P('jbox', -18, 3, W, 'plain', { off: [0, 1.2, 0] }),
    // (each room's name on the hallway's wall, beside its door)
    ...[[1.08, -10, N, 'CONFERENCE'], [1.08, 10, N, 'CONTROL ROOM'], [5.08, 10, N, 'CLOSET'], [11.08, 10, N, 'STORE ROOM'], [-6.92, 10, N, 'PUMP ROOM'], [-14, 1.08, E, 'FABRICATORS'], [14, 1.08, W, 'CAPACITORS'], [1.08, -6, S, 'MACHINE ROOM']].map(([x, z, t, w]) => P('labSign', x, z, t, w, { off: [0, 1.95, 0.03] })),
    P('chair', 17.35, 4, E, 'bench'), P('planter', 17.3, 8, E, 'long'), P('planter', -17.3, 2, W, 'long'), P('crate', -8.6, -9.15, N, 'long'),
    P('cabinet', 9.0, -9.58, N, 'double'), P('cabinet', 10.25, -9.58, N, 'double'), P('crate', 11.35, -9.25, N, 'small'), P('cabinet', -9.0, 13.58, S, 'double'), P('cabinet', 9.0, 13.58, S, 'double'), P('crate', 10.1, 13.25, S, 'small'), P('crate', -17.15, -5.0, W, 'long'), P('crate', -17.2, 8.0, W, 'cart'),
  ],
};

// the outside: walls facing out along the footprint's edge, posts at its corners; the roof; what is under the floor
function outside(skin, roof, under) {
  const run = (ax, at, a, b, t) => { for (let s = a + 1; s < b; s += 2) skin.push(ax === 'x' ? P('labSkin', s, at, t, 'low') : P('labSkin', at, s, t, 'low')); };
  const O = PLAN.hall.outer, C = roomOf('conf'), M = roomOf('machine');
  run('x', O.z[0], O.x[0], C.x[0], 2); run('x', O.z[0], C.x[1], O.x[1], 2); run('x', O.z[1], O.x[0], O.x[1], 0); run('z', O.x[0], O.z[0], O.z[1], 3); run('z', O.x[1], O.z[0], O.z[1], 1);
  run('x', C.z[0], C.x[0], C.x[1], 2); run('z', C.x[0], C.z[0], C.z[1], 3); run('z', C.x[1], C.z[0], C.z[1], 1);
  for (const [x, z] of [[O.x[0], O.z[0]], [O.x[1], O.z[0]], [O.x[0], O.z[1]], [O.x[1], O.z[1]], [C.x[0], C.z[0]], [C.x[1], C.z[0]]]) skin.push(P('labPost', x, z, 0, 'low'));
  for (let s = M.x[0] + 1; s < M.x[1]; s += 2) { skin.push(P('labSkin', s, M.z[0], 2, 'tall'), P('labSkin', s, M.z[1], 0, 'tall'), P('labSkin', M.x[0], s, 3, 'tall'), P('labSkin', M.x[1], s, 1, 'tall')); }
  for (const x of M.x) for (const z of M.z) skin.push(P('labPost', x, z, 0, 'tall'));
  const cells = []; for (let x = O.x[0] + 1; x < O.x[1]; x += 2) for (let z = O.z[0] + 1; z < O.z[1]; z += 2) cells.push([x, z]); for (let x = C.x[0] + 1; x < C.x[1]; x += 2) for (let z = C.z[0] + 1; z < C.z[1]; z += 2) cells.push([x, z]);
  // (what is inside the machine room's walls has the tall roof; ducts run along two lines over the low rooms)
  for (const [x, z] of cells) { const tall = Math.abs(x) < 6 && Math.abs(z) < 6; roof.push(P('labRoof', x, z, 0, tall ? 'tall' : [-7, 9].includes(z) && !tall ? 'duct' : 'low')); }
  const S = { ...PLAN.sphere, r: 24 };                    // (only what a ball could reach, wherever the sliders put it, is put in the ground)
  for (const [x, z] of cells) if (sideOf(S, x - 1, -1.6, z - 1, x + 1, 0, z + 1) >= 0) under.push(P('labUnder', x, z, 0, 'cell'));
  for (let x = -16; x <= 16; x += 4) for (let z = -16; z <= 12; z += 4) {
    if (z < -10 && Math.abs(x) > 5) continue;
    if (sideOf(S, x - 0.35, -5.2, z - 0.35, x + 0.35, -1.5, z + 0.35) >= 0) under.push(P('labUnder', x, z, 0, 'pile'));
  }
  for (const x of [-2, 2]) under.push(P('labUnder', x, 1, 0, 'drop'));
  for (let x = -12; x <= 12; x += 4) under.push(P('labUnder', x, 1, 0, 'main'));
}

// things on the roof, set where the ball passes through some of them
const ON_TOP = [
  P('labTop', 1.0, -1.0, 0, 'mast'), P('labTop', 9.9, 7.6, 0, 'hut'), P('labTop', 11.4, 2.6, 1, 'air'), P('labTop', 11.4, -1.8, 1, 'air'), P('labTop', -8.0, 9.4, 0, 'tank'), P('labTop', -4.6, 9.4, 0, 'tank'),
  P('labTop', 0.0, 11.9, 0, 'air'), P('labTop', 3.8, 9.2, 0, 'duct'), P('labTop', -11.7, 3.5, 1, 'air'), P('labTop', -11.0, -2.0, 1, 'duct'), P('labTop', -9.0, -7.6, 0, 'hut'), P('labTop', 3.0, -10.6, 0, 'tank'), P('labTop', -3.0, -11.6, 0, 'air'),
];
// WHAT HANGS ON A WALL must not stand in a post or a locker front: a plain panel has a post up its middle, a locker panel a
// cabinet, and a rib stands every 2 m; the dark panel is flat. clashes(pieces): [what is in the way, the thing hung there]
const HUNG = { screen: 0.36, breaker: 0.2, jbox: 0.2, extinguisher: 0.14 }, INWAY = { plain: 0.06, locker: 0.8, rib: 0.1 };
export function clashes(pieces) {
  const out = [];
  for (const h of pieces) {
    if (!HUNG[h.piece]) continue;
    const c = [1, 0, -1, 0][h.turn], s = [0, 1, 0, -1][h.turn], o = h.off || [0, 0, 0], at = [h.cell[0] + o[0] * c + o[2] * s, h.cell[1] - o[0] * s + o[2] * c], k = h.turn % 2;
    for (const w of pieces) {
      const room = w.piece === 'rib' ? INWAY.rib : w.piece === 'wall' ? INWAY[w.variant] : null;
      if (room == null || w.deck || w.turn !== h.turn || Math.abs(w.cell[1 - k] - at[1 - k]) > 0.3) continue;
      if (Math.abs(w.cell[k] - at[k]) < HUNG[h.piece] + room) out.push([w, h]);
    }
  }
  return out;
}
// WHAT STANDS ON THE FLOOR, or on a table, must stand clear: not in a wall or a rib, not in another thing, its foot on the
// floor or wholly on the top it is said to stand on. boxOf(piece): [x0, x1, z0, z1, y0, y1] where it stands (things.js has
// each one's size); crowded(room, pieces, doors): what is wrong, in words, one line each (none: [])
const RIB = { deep: 0.4, half: 0.11 }, FACE = 0.22, TOPS = new Set(['table', 'labBench', 'labStand', 'desk', 'bench', 'crate']);
const kindName = (p) => p.piece + ':' + (p.variant || '').split(' ')[0];
export function boxOf(p) {
  const f = FOOT_OF[kindName(p)]; if (!f) return null; let [x0, x1, z0, z1, y0, y1] = f; const t = p.turn, o = p.off || [0, 0, 0], c = [1, 0, -1, 0][t], s = [0, 1, 0, -1][t], cx = p.cell[0] + o[0] * c + o[2] * s, cz = p.cell[1] - o[0] * s + o[2] * c;
  // (turned on its spot by some degrees: the box round the turned box)
  const a = (+(p.variant || '').split(' ')[1] || 0) * Math.PI / 180; if (a) { const C = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]); x0 = Math.min(...C.map((q) => q[0])); x1 = Math.max(...C.map((q) => q[0])); z0 = Math.min(...C.map((q) => q[1])); z1 = Math.max(...C.map((q) => q[1])); }
  const Q = [[x0, z0], [x1, z1]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]); return [Math.min(Q[0][0], Q[1][0]), Math.max(Q[0][0], Q[1][0]), Math.min(Q[0][1], Q[1][1]), Math.max(Q[0][1], Q[1][1]), y0 + o[1], y1 + o[1]];
}
export function crowded(room, pieces) {
  const out = [], say = (p) => `${kindName(p)} at ${p.cell}`, hit = (a, b, e = 0.005) => a[0] < b[1] - e && b[0] < a[1] - e && a[2] < b[3] - e && b[2] < a[3] - e && a[4] < b[5] - e && b[4] < a[5] - e;
  const hung = (p) => !!HUNG[p.piece] || p.piece === 'labSign' || p.piece === 'labGland' || p.piece === 'labScreen', things = pieces.filter((p) => FOOT_OF[kindName(p)]).map((p) => ({ p, b: boxOf(p) }));
  for (const { p, b } of things) {
    if (p.piece === 'labConduit' || hung(p)) continue;
    if (room.outer ? b[0] < room.outer.x[0] + FACE || b[1] > room.outer.x[1] - FACE || b[2] < room.outer.z[0] + FACE || b[3] > room.outer.z[1] - FACE || (b[1] > room.inner.x[0] - FACE && b[0] < room.inner.x[1] + FACE && b[3] > room.inner.z[0] - FACE && b[2] < room.inner.z[1] + FACE) : b[0] < room.x[0] + FACE || b[1] > room.x[1] - FACE || b[2] < room.z[0] + FACE || b[3] > room.z[1] - FACE) out.push(say(p) + ' stands in a wall');
    if (b[5] > room.h - 0.35) out.push(say(p) + ' reaches the ceiling');
    for (const r of pieces) if (r.piece === 'rib' && !r.deck) { const along = r.turn % 2, deep = r.turn === 0 || r.turn === 1 ? RIB.deep : -RIB.deep, [x, z] = r.cell, q = along ? [Math.min(x, x + deep), Math.max(x, x + deep), z - RIB.half, z + RIB.half, 0, 3] : [x - RIB.half, x + RIB.half, Math.min(z, z + deep), Math.max(z, z + deep), 0, 3]; if (hit(b, q)) out.push(say(p) + ' stands in the rib at ' + r.cell); }
    if (b[4] > 0.02) { const top = things.find((t) => TOPS.has(t.p.piece) && Math.abs(topOf(t.p) + (t.p.off?.[1] || 0) - b[4]) < 0.006 && b[0] >= t.b[0] - 0.01 && b[1] <= t.b[1] + 0.01 && b[2] >= t.b[2] - 0.01 && b[3] <= t.b[3] + 0.01) || twoTops(things, b); if (!top) out.push(say(p) + ` hangs in the air, or over an edge, ${b[4].toFixed(2)} m up`); }
    // (nothing in the way of a door)
    for (const d of PLAN.doors) { const h = d[2] === 'h', q = h ? [d[0] - 0.6, d[0] + 0.6, d[1] - 1, d[1] + 1, 0, 2.2] : [d[0] - 1, d[0] + 1, d[1] - 0.6, d[1] + 0.6, 0, 2.2]; if (hit(b, q)) out.push(say(p) + ' stands in the way of the door at ' + d.slice(0, 2)); }
  }
  // (a chair may be drawn up to its table or desk)
  const tucked = (a, b) => (a.piece === 'chair') !== (b.piece === 'chair') && [a, b].some((q) => ['table', 'desk', 'bench', 'labBench'].includes(q.piece));
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) if (hit(things[i].b, things[j].b) && !tucked(things[i].p, things[j].p) && !(onTop(things[i], things[j]) || onTop(things[j], things[i]))) out.push(say(things[i].p) + ' stands in ' + say(things[j].p));
  return out;
}
// (a desk's or a bench's own box goes higher than its top: a screen, a low back, what is packed on it)
const TOP_AT = { desk: 0.76, labBench: 0.92, bench: 0.92 };
function topOf(p) { return TOP_AT[p.piece] ?? FOOT_OF[kindName(p)][5]; }
const onTop = (a, b) => TOP_AT[b.p.piece] != null && Math.abs(a.b[4] - topOf(b.p)) < 0.006;
function twoTops(things, b) { const T = things.filter((t) => t.p.piece === 'table' && Math.abs(topOf(t.p) - b[4]) < 0.006); return [[b[0], b[2]], [b[1], b[2]], [b[0], b[3]], [b[1], b[3]]].every(([x, z]) => T.some((t) => x >= t.b[0] - 0.01 && x <= t.b[1] + 0.01 && z >= t.b[2] - 0.01 && z <= t.b[3] + 0.01)); }
// the whole building: { name, grid, rooms: [{ id, name, pieces }] }, and where each zone belongs
export function building() {
  seed = 0;
  const zones = {}, z = (id) => (zones[id] ||= []);
  for (const r of PLAN.rooms) { shellOf(r, z(r.id), z('ceil:' + r.id)); z(r.id).push(...(FURNITURE[r.id] || [])); }
  hallway(z('hall'), z('ceil:hall')); z('hall').push(...FURNITURE.hall);
  // the control room's window: one big pane (parts.js), once from each side
  z('control').push(P('labWindow', 0, 6, 0, 'clear')); z('machine').push(P('labWindow', 0, 6, 2, 'clear'));
  // (each doorway a zone of its own: it shows from both its rooms, whichever is drawn)
  for (const [x, zz, o, a] of PLAN.doors) z('door:' + a).push(P('wall', x, zz, o === 'h' ? 0 : 1, 'door'));
  // (no service cabinet on a stretch of wall the plan's ball goes through: sliced lengthwise it hides how the wall is made)
  for (const list of Object.values(zones)) for (const w of list) if (w.piece === 'wall' && w.variant === 'locker') { const [x, zz] = w.cell, a = w.turn % 2 ? 0.45 : 1, b = w.turn % 2 ? 1 : 0.45; if (sideOf(PLAN.sphere, x - a, 0, zz - b, x + a, 3, zz + b) === 0) w.variant = 'plain'; }
  for (const list of Object.values(zones)) for (const [w] of clashes(list)) if (w.piece === 'wall') w.variant = 'dark';
  outside(z('skin'), z('roof'), z('under')); z('top').push(...ON_TOP);
  const name = Object.fromEntries([...PLAN.rooms, PLAN.hall].map((r) => [r.id, r.name]));
  return { name: 'The wormhole lab', grid: GRID, rooms: Object.entries(zones).map(([id, pieces]) => ({ id, name: name[id] || id, grid: GRID, pieces, ...(['machine', 'control'].includes(id) || id.startsWith('ceil') ? {} : { coarse: true }), ...(id === 'machine' ? { sky: { i: 0.5, top: 7 } } : {}) })) };
}
