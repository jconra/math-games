// THE LAB BUILDING, as a list of the station kit's pieces (plain data: kit/layout.js buildRoom makes it). Written from
// plan.js: each room's floor, ceiling, walls, trim, ribs and corner posts laid out by rule, its doors where the plan has
// them. This file is the SHELL only; what stands in a room is that room's own file (rooms/*.js, README.md). The grid has 1 m
// cells here (kit/grid.js: a room may bring its own), so a piece's cell is simply its place in the plan, in metres (place.js).
// Zones (each its own meshes): a room each and its ceiling ('ceil:' and the room), each doorway ('door:' and its room), the roof ('roof') and what stands on it
// ('top'), so all three can be lifted off to look in; the outside walls ('skin'); the lobby's front, its canopy and its path ('front',
// seen from indoors too, through the glass); what is under the floor ('under').
import { PLAN, roomOf, sideOf } from './plan.js?v=5';
import { P, KIT, GRID } from './place.js?v=1';
import { ROOMS } from './rooms/index.js?v=10';
import { clashes, hiddenLights, BURIED } from './stands.js?v=10';
import { fit, underHead } from './ceilings.js?v=1';
const panesOn = (id, ax, at) => [...PLAN.windows.filter((w) => id === 'hall' || w.room === id), ...PLAN.fronts.filter((w) => w.a === id || w.b === id)].filter((w) => w.ax === ax && w.at === at).map((w) => [w.from, w.to]);

const MIX = ['plain', 'plain', 'dark', 'plain', 'locker', 'plain'];
// (the hallway has no blank dark panels: they looked like screens switched off. One stands only behind what hangs there: clashes, below)
const HALL_MIX = ['plain', 'plain', 'plain', 'locker', 'plain', 'plain', 'plain'];
let seed = 0;

// one face of a wall: along `ax` ('x' or 'z') from a to b at `at`, facing `turn`. doors: where along it a door stands (the
// door is drawn once, by the plan); gaps: [from, to] stretches left out (a window); panes: the same for the hallway's windows, which
// bring their own wall below and above (rooms/hall.js hallWindow); mix: which panels it takes
// (the machine room's ledge has a light strip under its lip: at a corner the north and south walls' run to the outer edge of the other's
// and stop, the east and west walls' begin there, so that the two make a corner and not a cross. Where it is lit, in the piece's own frame)
const ledgeEnds = (ax, turn, first, last) => { const e = ax === 'x' ? -0.37 : -0.29, flip = turn === 1 || turn === 2, [l, r] = flip ? [last, first] : [first, last]; return `lit ${l ? e : -0.98} ${r ? -e : 0.98}`; };
function wallRun(out, ax, at, a, b, turn, { doors = [], gaps = [], panes = [], tall = false, bare = [], mix = MIX, cornice = 'cornice' } = {}) {
  const put = (piece, s, variant, more) => out.push(ax === 'x' ? P(piece, s, at, turn, variant, more) : P(piece, at, s, turn, variant, more));
  const inGap = (s) => gaps.some(([g0, g1]) => s > g0 && s < g1), inPane = (s) => panes.some(([g0, g1]) => s > g0 && s < g1), seg = [];
  for (let s = a; s < b - 0.01; s += 2) {
    const c = s + 1; if (inGap(c)) { seg.push([c, 2, 'gap']); continue; }
    // (a window takes its panel from the row all the same, so that no wall further on changes for it)
    if (inPane(c)) { seg.push([c, 2, 'pane']); seed++; continue; }
    const d = doors.find((q) => Math.abs(q - c) < 1.01);
    if (d == null) seg.push([c, 2, mix[seed++ % mix.length]]); else { const h = d > c ? c - 0.5 : c + 0.5; seg.push([h, 1, inPane(h) ? 'pane' : 'half']); }
  }
  for (const [c, w, v] of seg) {
    const one = w === 1; if (v === 'pane') { put(one ? 'labTrim1' : 'trim', c, cornice); continue; }
    if (v !== 'gap') { put(one ? 'labWall1' : 'wall', c, one ? 'plain' : v); put(one ? 'labTrim1' : 'trim', c, 'base'); }
    put('labCore', c, (v === 'gap' ? 'over 2' : one ? 'wall 1' : 'wall 2') + (tall ? ' tall' : ''));
    if (!tall) put(one ? 'labTrim1' : 'trim', c, cornice);
  }
  for (const d of doors) { put('labCore', d, 'over 2' + (tall ? ' tall' : '')); if (!tall) put('trim', d, cornice); }
  // (a tall room: the band between the storeys and a second storey of panels, right across over doors and windows)
  if (tall) for (let s = a + 1; s < b; s += 2) { if (Math.abs(s) < 3) put('filler', s, 'band'); else put('labLedge', s, ledgeEnds(ax, turn, s === a + 1, s > b - 1.5)); put('wall', s, 'plain', { deck: 1 }); put('trim', s, 'cornice', { deck: 1 }); }
  for (let s = a + 2; s < b - 0.01; s += 2) {
    if (!doors.some((d) => Math.abs(d - s) < 0.5) && ![...gaps, ...panes].some(([g0, g1]) => s > g0 + 0.1 && s < g1 - 0.1) && !bare.some(([g0, g1]) => s > g0 && s < g1)) put('rib', s, 'strip');
    if (tall && !bare.some(([g0, g1]) => s > g0 && s < g1)) put('rib', s, 'strip', { deck: 1 });
  }
}
const lamp = (x, z, r, edge) => P('labCeiling', x, z, 0, 'light ' + fit(x, z, r, false, edge).join(' '));
const doorsOn = (id, ax, at) => PLAN.doors.filter((d) => (d[3] === id || d[4] === id) && (ax === 'x' ? d[2] === 'h' && d[1] === at : d[2] === 'v' && d[0] === at)).map((d) => (ax === 'x' ? d[0] : d[1]));

function shellOf(r, out, ceil) {
  const [x0, x1] = r.x, [z0, z1] = r.z, tall = r.h > 4, id = r.id;
  const gap = (ax, at) => (ax === 'x' && at === PLAN.window.z && (id === 'machine' || id === 'control') ? [PLAN.window.x] : []);
  // (a room may ask for stretches of a wall without ribs, other panels, another floor, its lamps in other squares: its file's `shell`)
  const { bare = {}, mix = MIX, floor = () => 'deck', lamps } = ROOMS[id].shell || {};
  for (const [ax, at, a, b, t] of [['x', z0, x0, x1, 0], ['z', x0, z0, z1, 1], ['x', z1, x0, x1, 2], ['z', x1, z0, z1, 3]]) wallRun(out, ax, at, a, b, t, { doors: doorsOn(id, ax, at), gaps: gap(ax, at), panes: panesOn(id, ax, at), tall, bare: bare[t] || [], mix });
  for (const [x, z, t] of [[x0, z0, 0], [x0, z1, 1], [x1, z1, 2], [x1, z0, 3]]) { out.push(P('corner', x, z, t, 'inside')); if (tall) out.push(P('corner', x, z, t, 'inside', { deck: 1 })); }
  for (let x = x0 + 1, i = 0; x < x1; x += 2, i++) for (let z = z0 + 1, j = 0; z < z1; z += 2, j++) {
    out.push(P('floor', x, z, (i + j) % 2, floor(x, z)));
    // (each lamp where the ceiling of its square is flat and free: ceilings.js. None under the machine's head, which hid it)
    const lit = lamps ? lamps(x, z) : (i + j) % 2 === 0;
    if (tall) ceil.push(P('labCeilbig', x, z, 0, `${lit && !underHead(x, z) ? 'light' : 'coffer'} ${fit(x, z, r, true).join(' ')}`));
    else ceil.push(lit ? lamp(x, z, r) : P('ceiling', x, z, 0, 'panel'));
  }
  if (!tall) for (let x = x0 + 2; x < x1; x += 4) for (let z = z0 + 1; z < z1; z += 2) ceil.push(P('beam', x, z, 1));
}

function hallway(out, ceil) {
  const H = PLAN.hall, [X0, X1] = H.outer.x, [Z0, Z1] = H.outer.z, [x0, x1] = H.inner.x, [z0, z1] = H.inner.z;
  const o = (ax, at) => ({ doors: doorsOn('hall', ax, at), panes: panesOn('hall', ax, at), mix: HALL_MIX });
  wallRun(out, 'x', Z0, X0, X1, 0, o('x', Z0)); wallRun(out, 'x', Z1, X0, X1, 2, o('x', Z1)); wallRun(out, 'z', X0, Z0, Z1, 1, o('z', X0)); wallRun(out, 'z', X1, Z0, Z1, 3, o('z', X1));
  wallRun(out, 'x', z0, x0, x1, 2, o('x', z0)); wallRun(out, 'x', z1, x0, x1, 0, o('x', z1)); wallRun(out, 'z', x0, z0, z1, 3, o('z', x0)); wallRun(out, 'z', x1, z0, z1, 1, o('z', x1));
  for (const [x, z, t] of [[X0, Z0, 0], [X0, Z1, 1], [X1, Z1, 2], [X1, Z0, 3]]) out.push(P('corner', x, z, t, 'inside'));
  for (const [x, z, t] of [[x1, z1, 0], [x1, z0, 1], [x0, z0, 2], [x0, z1, 3]]) out.push(P('corner', x, z, t, 'outside'));
  // the floor: a walkway down the middle, a cross where it turns (the kit's junction does the same); a cable tray overhead
  for (let x = x0 + 1; x < x1; x += 2) for (const [z, t] of [[Z0 + 1, 2], [Z0 + 3, 0], [z1 + 1, 2], [z1 + 3, 0]]) { out.push(P('floor', x, z, t, 'walk')); ceil.push(P('ceiling', x, z, t, 'tray')); }
  for (let z = z0 + 1; z < z1; z += 2) for (const [x, t] of [[X0 + 1, 3], [X0 + 3, 1], [x1 + 1, 3], [x1 + 3, 1]]) { out.push(P('floor', x, z, t, 'walk')); ceil.push(P('ceiling', x, z, t, 'tray')); }
  // (the tray stops where the corner's lamps begin: a dark box on the ceiling takes its cables in at each end)
  for (const z of [Z0 + 2, Z1 - 2]) ceil.push(P('hallTrayEnd', x0, z, 1, 'box'), P('hallTrayEnd', x1, z, 3, 'box'));
  for (const x of [X0 + 2, X1 - 2]) ceil.push(P('hallTrayEnd', x, z0, 0, 'box'), P('hallTrayEnd', x, z1, 2, 'box'));
  for (const cx of [X0 + 2, X1 - 2]) for (const cz of [Z0 + 2, Z1 - 2]) for (const [dx, dz, t] of [[1, 1, 0], [-1, 1, 3], [-1, -1, 2], [1, -1, 1]]) { out.push(P('floor', cx + dx, cz + dz, t, 'walkL')); ceil.push(lamp(cx + dx, cz + dz, H.outer, 0.18)); }
}

// the outside: walls facing out along the footprint's edge, posts at its corners; the roof; what is under the floor
function outside(skin, roof, under) {
  const run = (ax, at, a, b, t) => { for (let s = a + 1; s < b; s += 2) skin.push(ax === 'x' ? P('labSkin', s, at, t, 'low') : P('labSkin', at, s, t, 'low')); };
  const O = PLAN.hall.outer, C = roomOf('conf'), M = roomOf('machine'), L = roomOf('lobby');
  // (the lobby stands against the hallway's east side, its north wall in line with the hallway's; its front is a piece of its own)
  run('x', O.z[0], O.x[0], C.x[0], 2); run('x', O.z[0], C.x[1], L.x[1], 2); run('x', L.z[1], L.x[0], L.x[1], 0); run('z', L.x[1], PLAN.fronts[1].to, L.z[1], 1); run('x', O.z[1], O.x[0], O.x[1], 0); run('z', O.x[0], O.z[0], O.z[1], 3); run('z', O.x[1], L.z[1], O.z[1], 1);
  run('x', C.z[0], C.x[0], C.x[1], 2); run('z', C.x[0], C.z[0], C.z[1], 3); run('z', C.x[1], C.z[0], C.z[1], 1);
  for (const [x, z] of [[O.x[0], O.z[0]], [L.x[1], L.z[0]], [L.x[1], L.z[1]], [O.x[0], O.z[1]], [O.x[1], O.z[1]], [C.x[0], C.z[0]], [C.x[1], C.z[0]]]) skin.push(P('labPost', x, z, 0, 'low'));
  for (let s = M.x[0] + 1; s < M.x[1]; s += 2) { skin.push(P('labSkin', s, M.z[0], 2, 'tall'), P('labSkin', s, M.z[1], 0, 'tall'), P('labSkin', M.x[0], s, 3, 'tall'), P('labSkin', M.x[1], s, 1, 'tall')); }
  for (const x of M.x) for (const z of M.z) skin.push(P('labPost', x, z, 0, 'tall'));
  const cells = []; for (let x = O.x[0] + 1; x < O.x[1]; x += 2) for (let z = O.z[0] + 1; z < O.z[1]; z += 2) cells.push([x, z]); for (let x = C.x[0] + 1; x < C.x[1]; x += 2) for (let z = C.z[0] + 1; z < C.z[1]; z += 2) cells.push([x, z]); for (let x = L.x[0] + 1; x < L.x[1]; x += 2) for (let z = L.z[0] + 1; z < L.z[1]; z += 2) cells.push([x, z]);
  // (what is inside the machine room's walls has the tall roof; ducts run along two lines over the low rooms)
  for (const [x, z] of cells) { const tall = Math.abs(x) < 6 && Math.abs(z) < 6; roof.push(P('labRoof', x, z, 0, tall ? 'tall' : ([-7, 9].includes(z) && x < O.x[1] ? 'duct' : 'low') + holeIn(x, z))); }
  const S = { ...PLAN.sphere, r: 24 };                    // (only what a ball could reach, wherever the sliders put it, is put in the ground)
  for (const [x, z] of cells) if (sideOf(S, x - 1, -1.6, z - 1, x + 1, 0, z + 1) >= 0) under.push(P('labUnder', x, z, 0, 'cell'));
  for (let x = -16; x <= 16; x += 4) for (let z = -16; z <= 12; z += 4) {
    if (z < -10 && Math.abs(x) > 5) continue;
    if (sideOf(S, x - 0.35, -5.2, z - 0.35, x + 0.35, -1.5, z + 0.35) >= 0) under.push(P('labUnder', x, z, 0, 'pile'));
  }
  for (const x of [-2, 2]) under.push(P('labUnder', x, 1, 0, 'drop'));
  for (let x = -12; x <= 12; x += 4) under.push(P('labUnder', x, 1, 0, 'main'));
}

// things on the roof, set where the ball passes through some of them. The two stair huts stand so that the hatch at the foot of their
// stairs is over the hallway, a ladder's width off a wall: the ladder up to it is in rooms/hall.js
const ON_TOP = [
  P('labTop', 1.0, -1.0, 0, 'mast'), P('labTop', 6.02, 10.39, 2, 'hut'), P('labTop', 11.4, 2.6, 1, 'air'), P('labTop', 11.4, -1.8, 1, 'air'), P('labTop', -8.0, 9.4, 0, 'tank'), P('labTop', -4.6, 9.4, 0, 'tank'),
  P('labTop', 0.0, 11.9, 0, 'air'), P('labTop', 2.1, 9.2, 0, 'duct'), P('labTop', -11.7, 3.5, 1, 'air'), P('labTop', -11.0, -2.0, 1, 'duct'), P('labTop', -7.72, -8.19, 0, 'hut'), P('labTop', 3.0, -10.6, 0, 'tank'), P('labTop', -3.0, -11.6, 0, 'air'),
];
// A TANK'S INSIDE, in its own frame (parts.js draws it): the water as wide as r, from its floor up to full
export const TANK = { r: 1.09, floor: 4.77, full: 6.3 }, TANKS = ON_TOP.filter((p) => p.variant === 'tank').map((p) => [p.cell[0] + (p.off?.[0] || 0), p.cell[1] + (p.off?.[2] || 0)]);
// how high water still stands in a tank at x, z that the ball S has cut: level, at the lowest place where the tank's side is gone
// (all of it run out: null). It is the side furthest from the ball's middle that goes first
export function waterLeft(S, x, z) {
  const far = Math.hypot(x - S.x, z - S.z) + TANK.r, half = Math.sqrt(Math.max(0, S.r * S.r - far * far)); if (TANK.floor < S.y - half || TANK.floor >= S.y + half) return null;
  return Math.min(TANK.full, S.y + half);
}
// A STAIR HUT'S WELL, in the hut's own frame: the hole in the roof its stairs go down through [x from, to, z from, to], how deep
// (just over the ceiling of the room below), how far forward each step goes, and where the middle of the hatch in its floor is (parts.js hut)
export const WELL = { at: [-0.75, 1.22, -1.22, -0.2], y: 3.2, go: 0.25, hatch: [0.72, -0.71] };
// (the huts face up or down the page: k = 1, or -1 for one turned right round)
const HUTS = ON_TOP.filter((p) => p.variant === 'hut').map((p) => { const k = p.turn === 2 ? -1 : 1; return [p.cell[0] + k * (p.off?.[0] || 0), p.cell[1] + k * (p.off?.[2] || 0), k]; });
// where the hatches are, in the plan
export const HATCHES = HUTS.map(([x, z, k]) => [x + k * WELL.hatch[0], z + k * WELL.hatch[1]]);
// (the hole in the roof cell at x, z, in the cell's own frame, as its variant says it: '' where there is none)
function holeIn(x, z) {
  for (const [hx, hz, k] of HUTS) { const [a, b, c, d] = k > 0 ? WELL.at : [-WELL.at[1], -WELL.at[0], -WELL.at[3], -WELL.at[2]], q = [hx + a - x, hx + b - x, hz + c - z, hz + d - z].map((v) => +Math.max(-1, Math.min(1, v)).toFixed(3)); if (q[1] - q[0] > 0.001 && q[3] - q[2] > 0.001) return ' ' + q.join(' '); }
  return '';
}
// a breaker's and a junction box's pipe (kit/wallkit.js): how high on the box it starts, how wide it bends into the wall, how long the kit
// makes it; and how high the middle of its socket is: on the white panel over a dark one
const PIPE = { breaker: [0.565, 0.055, 1.3], jbox: [0.43, 0.07, 1.2] };
export const SOCKET = 2.42;
// the whole building: { name, grid, rooms: [{ id, name, pieces, things (those of its pieces that its own file placed) }] }
export function building() {
  seed = 0; const things = Object.fromEntries([...PLAN.rooms, PLAN.hall].map((r) => [r.id, ROOMS[r.id].furnish(KIT, r)]));
  const zones = {}, z = (id) => (zones[id] ||= []);
  const shell = (r) => { shellOf(r, z(r.id), z('ceil:' + r.id)); z(r.id).push(...things[r.id]); }, last = roomOf('lobby');
  for (const r of PLAN.rooms) if (r !== last) shell(r);
  hallway(z('hall'), z('ceil:hall')); z('hall').push(...things.hall); shell(last);          // (the lobby last: the panels are dealt out in turn, and the other rooms keep theirs)
  // the control room's window: one big pane (parts.js), once from each side
  z('control').push(P('labWindow', 0, 6, 0, 'clear')); z('machine').push(P('labWindow', 0, 6, 2, 'clear'));
  // the hallway's windows, the same way
  for (const w of PLAN.windows) { const m = (w.from + w.to) / 2, R = roomOf(w.room), wide = String(w.to - w.from), low = R[w.ax === 'x' ? 'z' : 'x'][0] === w.at, t = w.ax === 'x' ? 0 : 1, [x, zz] = w.ax === 'x' ? [m, w.at] : [w.at, m]; z(w.room).push(P('hallWindow', x, zz, low ? t : t + 2, wide)); z('hall').push(P('hallWindow', x, zz, low ? t + 2 : t, wide)); }
  // the lobby's glass fronts: from each side, the outer one's far side being the building's own front (rooms/lobby.js)
  for (const w of PLAN.fronts) { const m = (w.from + w.to) / 2; z(w.a).push(P('lobbyGlass', w.at, m, 3, w.b === 'out' ? 'day' : 'inside')); if (w.b === 'out') z('front').push(P('lobbyFront', w.at, m, 1, 'door'), P('lobbyCanopy', w.at, m, 1, 'long'), P('lobbyPath', w.at, m, 1, 'yard')); else z(w.b).push(P('lobbyGlass', w.at, m, 1, 'inside')); }
  // (each doorway a zone of its own: it shows from both its rooms, whichever is drawn)
  for (const [x, zz, o, a] of PLAN.doors) z('door:' + a).push(P('wall', x, zz, o === 'h' ? 0 : 1, 'door'));
  // (an upright light behind a locker or a shelf, only its tip showing: the rib or the post stays, its light is left out)
  for (const list of Object.values(zones)) for (const [w, k] of hiddenLights(list)) if (k > BURIED) w.variant = w.piece === 'rib' ? 'plain' : 'inside dark';
  // (the pipe up from a switch box or a junction box ends in its socket on the wall, under the slant, not in the slant)
  for (const list of Object.values(zones)) for (const p of list) if (p.piece in PIPE) { const [from, bend] = PIPE[p.piece], len = SOCKET - (p.off?.[1] || 0) - from - bend; if (len < PIPE[p.piece][2]) p.variant = `${p.variant} ${len.toFixed(3)}`; }
  // (no service cabinet on a stretch of wall the plan's ball goes through: sliced lengthwise it hides how the wall is made)
  for (const list of Object.values(zones)) for (const w of list) if (w.piece === 'wall' && w.variant === 'locker') { const [x, zz] = w.cell, a = w.turn % 2 ? 0.45 : 1, b = w.turn % 2 ? 1 : 0.45; if (sideOf(PLAN.sphere, x - a, 0, zz - b, x + a, 3, zz + b) === 0) w.variant = 'plain'; }
  for (const list of Object.values(zones)) for (const [w] of clashes(list)) if (w.piece === 'wall') w.variant = 'dark';
  outside(z('skin'), z('roof'), z('under')); z('top').push(...ON_TOP);
  const name = Object.fromEntries([...PLAN.rooms, PLAN.hall].map((r) => [r.id, r.name]));
  return { name: 'The wormhole lab', grid: GRID, rooms: Object.entries(zones).map(([id, pieces]) => ({ id, name: name[id] || id, grid: GRID, pieces, ...(things[id] ? { things: things[id] } : {}), ...(['machine', 'control'].includes(id) || id.startsWith('ceil') ? {} : { coarse: true }), ...(id === 'machine' ? { sky: { i: 0.5, top: 7 } } : {}) })) };
}
