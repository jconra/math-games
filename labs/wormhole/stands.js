// WHAT STANDS WHERE IT SHOULD NOT: the rules the tests ask of every room (tests/rooms.test.mjs), in plain numbers, no three.js.
// clashes(pieces): what hangs on a wall in the way of a post, a rib or a locker; crowded(room, pieces): what stands in a wall,
// a rib, a doorway or another thing, or hangs off its table.
import { PLAN } from './plan.js?v=5';
import { FOOT_OF } from './things.js?v=2';
import { ROOMS } from './rooms/index.js?v=10';

// WHAT HANGS ON A WALL must not stand in a post or a locker front: a plain panel has a post up its middle, a locker panel a
// cabinet, a metre-wide panel a post too, a rib stands every 2 m and a black post in each corner; the dark panel is flat. clashes(pieces): [what is in the way, the thing hung there]
const HUNG = { screen: 0.36, breaker: 0.2, jbox: 0.2, extinguisher: 0.14 }, INWAY = { plain: 0.06, locker: 0.8, rib: 0.1, corner: 0.36 };
// (a window from the hallway: nothing hangs over its glass; what is higher than its top may)
const inGlass = (w, o) => (w.piece === 'hallWindow' && o[1] < PLAN.pane.y[1] ? +w.variant / 2 - 0.1 : null);
export function clashes(pieces) {
  const out = [];
  for (const h of pieces) {
    const half = HUNG[h.piece] || +OWN[h.piece]?.hung || 0; if (half <= 0 || OWN[h.piece]?.hung === true) continue;
    const c = [1, 0, -1, 0][h.turn], s = [0, 1, 0, -1][h.turn], o = h.off || [0, 0, 0], at = [h.cell[0] + o[0] * c + o[2] * s, h.cell[1] - o[0] * s + o[2] * c], k = h.turn % 2;
    for (const w of pieces) {
      const room = w.piece === 'rib' ? INWAY.rib : w.piece === 'wall' || w.piece === 'labWall1' ? INWAY[w.variant] : w.piece === 'corner' && w.variant.startsWith('inside') ? INWAY.corner : inGlass(w, o);
      if (room == null || w.deck || (w.turn !== h.turn && w.piece !== 'corner') || Math.abs(w.cell[1 - k] - at[1 - k]) > 0.3) continue;
      if (Math.abs(w.cell[k] - at[k]) < half + room) out.push([w, h]);
    }
  }
  return out;
}
// A CEILING LAMP must lie wholly on flat ceiling, clear round its frame: not under a wall's slant or a rib's end, not across a beam,
// not behind the machine or what hangs from the ceiling. overLamps(pieces): a room's pieces, its ceiling's too: [the lamp, what is
// over it, how far over its margin in metres]. Each thing's own numbers: how far to each side of its middle it reaches along its
// wall, and how far out from the wall's line, up where the ceiling is (the kit's own lamp tiles are known too)
export const LAMP_CLEAR = 0.06;
const UP = { 'trim:cornice': [-1, 1, 0, 0.7], 'labTrim1:cornice': [-0.5, 0.5, 0, 0.7], 'rib:strip': [-0.13, 0.13, 0, 0.98], 'corner:inside': [0, 0.36, 0, 0.36], 'rib:plain': [-0.13, 0.13, 0, 0.98], 'corner:inside dark': [0, 0.36, 0, 0.36], 'beam:': [-1, 1, -0.11, 0.11], 'hallOver:lobby': [-0.62, 0.62, 0.728, 0.772], 'labMain:pump': [-5.35, 3.1, 1.1, 1.44] };
const HIGH = { 'trim:cornice': UP['trim:cornice'], 'rib:strip': UP['rib:strip'], 'corner:inside': UP['corner:inside'] };
// (what goes up to the machine room's ceiling: the machine's head, the legs that carry the copper bars, the cable tray's rods)
const TO_TOP = { wormhole: [[-2.05, 2.05, -2.05, 2.05], ...[3, 4.6].map((x) => [x - 0.05, x + 0.05, -0.39, 0.39])], labTray: [1.2, 3.1].map((z) => [-0.35, 0.35, z - 0.03, z + 0.03]) };
const lay = (p, [a, b, c, d]) => { const o = p.off || [0, 0, 0], C = [1, 0, -1, 0][p.turn], S = [0, 1, 0, -1][p.turn], Q = [[a, c], [b, d]].map(([x, z]) => [p.cell[0] + (x + o[0]) * C + (z + o[2]) * S, p.cell[1] - (x + o[0]) * S + (z + o[2]) * C]); return [Math.min(Q[0][0], Q[1][0]), Math.max(Q[0][0], Q[1][0]), Math.min(Q[0][1], Q[1][1]), Math.max(Q[0][1], Q[1][1])]; };
export function lampOf(p) { const v = p.variant || ''; if (!v.startsWith('light')) return null; const r = p.piece === 'ceiling' ? [-0.59, 0.59, -0.34, 0.34] : p.piece === 'ceilbig' ? [-0.62, 0.62, -0.62, 0.62] : ['labCeiling', 'labCeilbig'].includes(p.piece) ? v.split(' ').slice(1).map(Number) : null; return r && { p, high: /big$/.test(p.piece), at: lay(p, r) }; }
export function overLamps(pieces) {
  const out = [], over = (high) => pieces.flatMap((p) => { const k = p.piece + ':' + (p.piece === 'beam' ? '' : p.variant || ''), one = high ? (p.deck === 1 ? HIGH[k] : null) : UP[k]; return [...(one ? [one] : []), ...(high ? TO_TOP[p.piece] || [] : [])].map((r) => [p, lay(p, r)]); }), low = over(false), up = over(true);
  for (const L of pieces.map(lampOf)) if (L) for (const [p, b] of L.high ? up : low) { const a = L.at, m = LAMP_CLEAR, d = Math.min(b[1] - a[0], a[1] - b[0], b[3] - a[2], a[3] - b[2]) + m; if (d > 0.001) out.push([L.p, p, d]); }
  return out;
}
// AN UPRIGHT LIGHT on a wall's rib or in a corner must be seen whole, or nearly: not buried behind a locker or a shelf. hiddenLights(
// pieces): [the rib or corner that has one, how much of it is hidden, 0 to 1], asked by looking out from it a metre each way
const STRIP = { y: [0.78, 2.3], out: 0.42, corner: 0.27 }, WAYS = [[-40, 1], [-20, 2], [0, 3], [20, 2], [40, 1]].map(([a, n]) => [a * Math.PI / 180, n]), OPEN = new Set(['labPump', 'labCage', 'closetMop', 'confPlant']);   // (straight out counts most; between a pump's pipes, through mesh or leaves, past a mop, one sees)
export function hiddenLights(pieces) {
  const boxes = pieces.map((p) => { const b = isHung(p) || OPEN.has(p.piece) ? null : boxOf(p); return b && TOP_AT[p.piece] ? [...b.slice(0, 5), TOP_AT[p.piece]] : b; }).filter((b) => b && b[5] > STRIP.y[0]), out = [];
  for (const p of pieces) {
    const rib = p.piece === 'rib' && p.variant === 'strip', post = p.piece === 'corner' && p.variant === 'inside'; if (p.deck || !(rib || post)) continue;
    const face = p.turn * Math.PI / 2 + (post ? Math.PI / 4 : 0), d = rib ? STRIP.out : STRIP.corner * Math.SQRT2, x = p.cell[0] + Math.sin(face) * d, z = p.cell[1] + Math.cos(face) * d; let hit = 0, all = 0;
    for (const [w, n] of WAYS) for (let i = 0; i < 8; i++) { const y = STRIP.y[0] + (STRIP.y[1] - STRIP.y[0]) * (i + 0.5) / 8, sx = Math.sin(face + w), sz = Math.cos(face + w); all += n; for (let r = 0.01; r < 1; r += 0.03) { const X = x + sx * r, Z = z + sz * r; if (boxes.some((b) => X > b[0] && X < b[1] && Z > b[2] && Z < b[3] && y > b[4] && y < b[5])) { hit += n; break; } } }
    if (hit) out.push([p, hit / all]);
  }
  return out;
}
export const BURIED = 0.38;                               // (more of it hidden than this, and building.js leaves the light out)
// WHAT STANDS ON THE FLOOR, or on a table, must stand clear: not in a wall or a rib, not in another thing, its foot on the
// floor or wholly on the top it is said to stand on. boxOf(piece): [x0, x1, z0, z1, y0, y1] where it stands (things.js has
// each one's size, or the room's own file); crowded(room, pieces): what is wrong, in words, one line each (none: [])
const RIB = { deep: 0.4, half: 0.11 }, FACE = 0.22, TOPS = new Set(['table', 'labBench', 'desk', 'bench', 'crate']);
const kindName = (p) => p.piece + ':' + (p.variant || '').split(' ')[0];
// (the parts a room brings itself say their own: sizes by variant, top, hung, loose: README.md. hung: how far it reaches to each
// side of its middle, in metres, or true if it may cover posts)
const OWN = Object.assign({}, ...Object.values(ROOMS).map((r) => r.parts || {})), SIZES = { ...FOOT_OF }; for (const [k, d] of Object.entries(OWN)) for (const [v, f] of Object.entries(d.sizes || {})) SIZES[k + ':' + v] = f;
export const sizeOf = (p) => SIZES[kindName(p)] || null, isHung = (p) => !!HUNG[p.piece] || p.piece === 'labSign' || !!OWN[p.piece]?.hung;
// has it a size, or a reason to have none (it hangs, or lies loose where it likes: cables, the machine itself)?
export const sizeKnown = (p) => !!sizeOf(p) || isHung(p) || p.piece === 'wormhole' || !!OWN[p.piece]?.loose;
export function boxOf(p) {
  const f = sizeOf(p); if (!f) return null; let [x0, x1, z0, z1, y0, y1] = f; const t = p.turn, o = p.off || [0, 0, 0], c = [1, 0, -1, 0][t], s = [0, 1, 0, -1][t], cx = p.cell[0] + o[0] * c + o[2] * s, cz = p.cell[1] - o[0] * s + o[2] * c;
  // (turned on its spot by some degrees: the box round the turned box)
  const a = (+(p.variant || '').split(' ')[1] || 0) * Math.PI / 180; if (a) { const C = [[x0, z0], [x1, z0], [x0, z1], [x1, z1]].map(([x, z]) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)]); x0 = Math.min(...C.map((q) => q[0])); x1 = Math.max(...C.map((q) => q[0])); z0 = Math.min(...C.map((q) => q[1])); z1 = Math.max(...C.map((q) => q[1])); }
  const Q = [[x0, z0], [x1, z1]].map(([x, z]) => [cx + x * c + z * s, cz - x * s + z * c]); return [Math.min(Q[0][0], Q[1][0]), Math.max(Q[0][0], Q[1][0]), Math.min(Q[0][1], Q[1][1]), Math.max(Q[0][1], Q[1][1]), y0 + o[1], y1 + o[1]];
}
export function crowded(room, pieces) {
  const out = [], say = (p) => `${room.name}: ${kindName(p)} at ${p.cell}`, hit = (a, b, e = 0.005) => a[0] < b[1] - e && b[0] < a[1] - e && a[2] < b[3] - e && b[2] < a[3] - e && a[4] < b[5] - e && b[4] < a[5] - e;
  const things = pieces.filter(sizeOf).map((p) => ({ p, b: boxOf(p) }));
  for (const { p, b } of things) {
    if (isHung(p)) continue;
    if (room.outer ? b[0] < room.outer.x[0] + FACE || b[1] > room.outer.x[1] - FACE || b[2] < room.outer.z[0] + FACE || b[3] > room.outer.z[1] - FACE || (b[1] > room.inner.x[0] - FACE && b[0] < room.inner.x[1] + FACE && b[3] > room.inner.z[0] - FACE && b[2] < room.inner.z[1] + FACE) : b[0] < room.x[0] + FACE || b[1] > room.x[1] - FACE || b[2] < room.z[0] + FACE || b[3] > room.z[1] - FACE) out.push(say(p) + ' stands in a wall');
    if (b[5] > room.h - 0.35) out.push(say(p) + ' reaches the ceiling');
    for (const r of pieces) if (r.piece === 'rib' && !r.deck) { const along = r.turn % 2, deep = r.turn === 0 || r.turn === 1 ? RIB.deep : -RIB.deep, [x, z] = r.cell, q = along ? [Math.min(x, x + deep), Math.max(x, x + deep), z - RIB.half, z + RIB.half, 0, 3] : [x - RIB.half, x + RIB.half, Math.min(z, z + deep), Math.max(z, z + deep), 0, 3]; if (hit(b, q)) out.push(say(p) + ' stands in the rib at ' + r.cell); }
    if (b[4] > 0.02) { const top = things.find((t) => (TOPS.has(t.p.piece) || OWN[t.p.piece]?.top) && Math.abs(topOf(t.p) + (t.p.off?.[1] || 0) - b[4]) < 0.006 && b[0] >= t.b[0] - 0.01 && b[1] <= t.b[1] + 0.01 && b[2] >= t.b[2] - 0.01 && b[3] <= t.b[3] + 0.01) || twoTops(things, b); if (!top) out.push(say(p) + ` hangs in the air, or over an edge, ${b[4].toFixed(2)} m up`); }
    // (nothing in the way of a door)
    for (const d of PLAN.doors) { const h = d[2] === 'h', q = h ? [d[0] - 0.6, d[0] + 0.6, d[1] - 1, d[1] + 1, 0, 2.2] : [d[0] - 1, d[0] + 1, d[1] - 0.6, d[1] + 0.6, 0, 2.2]; if (hit(b, q)) out.push(say(p) + ' stands in the way of the door at ' + d.slice(0, 2)); }
  }
  // (nor within a step of a glass front's doors, on either side of them)
  for (const w of PLAN.fronts) if ([w.a, w.b].includes(room.id)) { const m = (w.from + w.to) / 2; for (const { p, b } of things) if (hit(b, [w.at - 1, w.at + 1, m - 1, m + 1, 0, 2.2])) out.push(say(p) + ' stands in the way of the glass doors at ' + [w.at, m]); }
  // (nor before the glass of a window from the hallway, as high as the glass, nearer than the depth of its sill)
  for (const w of PLAN.windows) if (w.room === room.id || room.outer) for (const { p, b } of things) { const [y0, y1] = PLAN.pane.y, a = [w.from, w.to], e = [w.at - 0.36, w.at + 0.36], q = w.ax === 'x' ? [...a, ...e, y0, y1] : [...e, ...a, y0, y1]; if (hit(b, q)) out.push(say(p) + ' stands in the window at ' + w.from + ' to ' + w.to); }
  // (a chair may be drawn up to its table or desk)
  const tucked = (a, b) => (a.piece === 'chair') !== (b.piece === 'chair') && [a, b].some((q) => ['table', 'desk', 'bench', 'labBench'].includes(q.piece));
  for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) if (hit(things[i].b, things[j].b) && !tucked(things[i].p, things[j].p) && !(onTop(things[i], things[j]) || onTop(things[j], things[i]))) out.push(say(things[i].p) + ' stands in ' + say(things[j].p).slice(room.name.length + 2));
  return out;
}
// (a desk's or a bench's own box goes higher than its top: a screen, a low back, what is packed on it)
const TOP_AT = { desk: 0.76, labBench: 0.92, bench: 0.92 };
function topOf(p) { return TOP_AT[p.piece] ?? OWN[p.piece]?.top ?? sizeOf(p)[5]; }
const onTop = (a, b) => TOP_AT[b.p.piece] != null && Math.abs(a.b[4] - topOf(b.p)) < 0.006;
function twoTops(things, b) { const T = things.filter((t) => t.p.piece === 'table' && Math.abs(topOf(t.p) - b[4]) < 0.006); return [[b[0], b[2]], [b[1], b[2]], [b[0], b[3]], [b[1], b[3]]].every(([x, z]) => T.some((t) => x >= t.b[0] - 0.01 && x <= t.b[1] + 0.01 && z >= t.b[2] - 0.01 && z <= t.b[3] + 0.01)); }
