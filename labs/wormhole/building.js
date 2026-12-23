// THE LAB BUILDING, as a list of the station kit's pieces (plain data: kit/layout.js buildRoom makes it). Written from
// plan.js: each room's floor, ceiling, walls, trim, ribs and corner posts laid out by rule, its doors where the plan has
// them, and its furniture by hand. The grid has 1 m cells here (kit/grid.js: a room may bring its own), so a piece's cell
// is simply its place in the plan, in metres.
// Zones (each its own meshes): a room each and its ceiling ('ceil:' and the room), each doorway ('door:' and its room), the roof ('roof') and what stands on it
// ('top'), so all three can be lifted off to look in; the outside walls ('skin'); what is under the floor ('under').
import { PLAN, roomOf, sideOf } from './plan.js?v=2';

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
const FURNITURE = {
  machine: [
    P('labConduit', -5.76, -3, W, 'four'), P('labConduit', -5.76, 3, W, 'four'), P('labConduit', 5.76, -3, E, 'four'), P('labConduit', 5.76, 3, E, 'four'),
    P('jbox', -6, -1, W, 'plain', { off: [0, 1.2, 0] }), P('jbox', 6, 5, E, 'plain', { off: [0, 1.2, 0] }), P('breaker', 3, -6, N, 'switches', { off: [0.4, 1.15, 0] }), P('extinguisher', -3, -6, N, 'red', { off: [-0.4, 0.85, 0] }),
    P('wormhole', 0, 0, 0, 'column'), P('labSign', 6, 1.42, E, 'COIL POWER', { off: [0, 1.95, 0.02] }), P('crate', -4.9, 4.9, W, 'small'), P('cabinet', 4.6, -5.76, N, 'double'),
  ],
  control: [
    P('labConsole', 0, 6.42, N, 'window'), P('desk', -1.76, 8.52, W), P('chair', -1.0, 8.57, E, 'desk'), P('breaker', 2, 7, E, 'switches', { off: [0, 1.15, 0] }),
    P('screen', 2, 9, E, 'status', { off: [0, 1.35, 0] }), P('extinguisher', 1.5, 10, S, 'red', { off: [0, 0.85, 0.02] }), P('chair', 1.3, 8.6, E, 'stool'),
  ],
  closet: [P('cabinet', 2.24, 7.4, W, 'double'), P('cabinet', 2.24, 8.65, W, 'double'), P('cabinet', 5.76, 7.2, E, 'double'), P('crate', 5.0, 8.7, E, 'small'), P('crate', 3.6, 6.9, N, 'small')],
  store: [P('labShelf', 9.4, 6.5, N, 'three'), P('pallet', 12.4, 7.0, N, 'boxes'), P('crate', 13.1, 9.0, E, 'large'), P('cabinet', 6.24, 8.6, W, 'double'), P('crate', 7.2, 6.9, N, 'small')],
  pump: [P('labPump', -5.4, 6.95, N, 'pair'), P('labPump', -9.0, 6.95, N, 'pair'), P('labPump', -12.3, 6.95, N, 'pair'), P('jbox', -14, 9, W, 'plain', { off: [0, 1.2, 0] }), P('breaker', -3, 10, S, 'switches', { off: [0, 1.15, 0] }), P('crate', -2.9, 7.0, E, 'small')],
  fab: [
    P('labFab', -6.26, -4.3, E, 'closed'), P('labFab', -6.26, -1.5, E, 'closed'), P('labFab', -11.75, -5.74, N, 'closed'), P('labFab', -9.0, -5.74, N, 'closed'),
    P('bench', -11.6, 2.3, N, 'packing'), P('table', -8.0, 3.2, W, 'long'), P('chair', -8.75, 3.0, W, 'stool'), P('cabinet', -9.4, 5.74, S, 'double'), P('cabinet', -10.65, 5.74, S, 'double'),
    P('screen', -6, 1, E, 'terminal', { off: [0, 1.3, 0] }), P('crate', -7.1, 5.2, S, 'small'), P('chair', -11.0, 3.3, S, 'stool'),
  ],
  cap: [
    ...[-4.4, -3.2, -2.0, -0.8, 0.4, 1.6, 2.8, 4.0].map((z) => P('labCap', 6.3, z + 0.2, W, 'bank')),
    ...[-4.9, -3.7, -2.5, 2.5, 3.7, 4.9].map((z) => P('labCap', 12.45, z, E, 'bank')),
    P('breaker', 9, -6, N, 'switches', { off: [0, 1.15, 0] }), P('jbox', 11, -6, N, 'plain', { off: [0.3, 1.2, 0] }), P('extinguisher', 9.4, 6, S, 'red', { off: [0, 0.85, 0] }), P('labSign', 10.6, 6, S, 'HIGH VOLTAGE', { off: [0, 1.95, 0.02] }), P('labGland', 6.22, 0, W, 'three'),
  ],
  conf: [
    // (the long table runs from near the door to the big screen, so the ball's edge goes straight across it, about a metre
    // in, and through the first chair on either side)
    ...[-12.7, -14.7, -16.7].flatMap((z) => [P('table', -0.45, z, 1, 'long'), P('table', 0.45, z, 1, 'long')]),
    ...[-12.4, -13.95, -15.5, -17.0].flatMap((z, i) => [P('chair', -1.3 - (i % 2) * 0.08, z, W, 'desk'), P('chair', 1.3 + ((i + 1) % 2) * 0.07, z - 0.04, E, 'desk')]),
    P('labScreen', 0, -19.78, N, 'wall'), P('planter', -5.45, -19.2, N, 'tall'), P('planter', 5.0, -19.4, N, 'tall'),
    P('dispenser', 3.4, -10.26, S, 'drinks'), P('cabinet', 4.75, -10.26, S, 'double'), P('chair', -3.3, -10.75, S, 'bench'), P('planter', -5.1, -10.75, S, 'long'), P('screen', -6, -13, W, 'status', { off: [0, 1.35, 0] }),
  ],
  hall: [
    P('breaker', 3, -10, N, 'switches', { off: [0, 1.15, 0.02] }), P('extinguisher', -3, 10, N, 'red', { off: [0.4, 0.85, 0.02] }), P('jbox', 7, 10, N, 'plain', { off: [0.4, 1.2, 0] }), P('screen', -5, 10, N, 'status', { off: [0, 1.35, 0.02] }),
    P('screen', 5, -6, S, 'terminal', { off: [0, 1.35, 0.02] }), P('extinguisher', 18, -1, E, 'red', { off: [0, 0.85, 0.02] }), P('breaker', 14, 7, W, 'switches', { off: [0, 1.15, 0.02] }), P('jbox', -18, 3, W, 'plain', { off: [0, 1.2, 0] }),
    // (each room's name on the hallway's wall, beside its door)
    ...[[1.08, -10, N, 'CONFERENCE'], [1.08, 10, N, 'CONTROL ROOM'], [5.08, 10, N, 'CLOSET'], [11.08, 10, N, 'STORE ROOM'], [-6.92, 10, N, 'PUMP ROOM'], [-14, 1.08, E, 'FABRICATORS'], [14, 1.08, W, 'CAPACITORS'], [1.08, -6, S, 'MACHINE ROOM']].map(([x, z, t, w]) => P('labSign', x, z, t, w, { off: [0, 1.95, 0.03] })),
    P('chair', 17.5, 4, E, 'bench'), P('planter', 17.45, 8, E, 'long'), P('planter', -17.45, 2, W, 'long'), P('crate', -8.6, -9.2, N, 'long'),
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
