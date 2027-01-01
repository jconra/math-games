// WHAT IS IN FRONT OF YOU, WHAT IT GIVES, AND WHICH WAY A TREE GOES OVER: the rules of gathering, plain arithmetic with no page
// (tests/gather.test.mjs). Every number nobody has decided is in rules.js.
//   inFront({ me, yaw, things, shapes, was })   the one thing to use now, or null: the nearest that is in reach and in view, not through another; the one
//                                               there was a moment ago is kept until another is clearly nearer, so the sign never flickers between two
//        things: [{ kind, id, x, z, r, heading, half }]  (r: half its width, as labs/dino/walk.js has its shapes); shapes: what stands in the way
//   woodOf(r), rocksOf(size), stonesOf(pieces), berriesOf(height)   what a tree, a boulder (big stones and a few small ones), a bush gives, by its own size and never by the answer
//   toolFor(thing), rocky(thing)                 the kind of tool it takes: an axe for a tree, a pick for a boulder and for a place where ore is dug (rules.js splits), null for a bush; is it one of those two
//   restOf(gain, left, me)                       where the berries of a bush lie that found no room in the pack
//   axeAt(tree)                                 may an axe be put to it: one that gives wood, and none that you planted yourself (the plan takes that away)
//   tooThick(tree, axe)                         is that trunk too thick for this axe (its id in labs/holo-ui/logic.js ITEMS)
//   swingsBy(kind, size)                        how many swings with the math off (with it on the question's own count: labs/holo-ui/logic.js swingsFor)
//   swingsWith(n, tool)                         how many of n swings it takes with this tool: an iron one half of them
//   fallWay({ ... })                            the way a tree is sent over: away from you, never on anyone, clear of the lab, the animals and other trunks if it can
//   watchFrom({ ... })                          where your partner stands to watch: out of its way, out of your view of it, near where they are now
//   offBoots(piece, at)                        a rolling piece of stone is stopped at someone's boots
import { inside } from '../../labs/dino/walk.js?v=6';
import { RULES } from './rules.js?v=13';
import { ITEMS } from '../../labs/holo-ui/logic.js?v=9';
import './goods.js?v=13';
import { isSown } from '../../labs/dino/gather.js?v=6';

// what of a bush's berries found no room: a heap between you and the bush, or null -> { n, x, z }
export const restOf = (f, left, me) => (f.bush && left > 0 ? { n: left, x: me.x + (f.places[0][0] - me.x) * 0.5, z: me.z + (f.places[0][2] - me.z) * 0.5 } : null);
export const axeAt = (t) => !!t.wood && !isSown(+t.id.slice(1));
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), share = (v, [a], [b]) => clamp((v - a) / (b - a)), between = (v, from, to) => Math.round(from[1] + (to[1] - from[1]) * share(v, from, to));
export const woodOf = (r, R = RULES.wood) => between(r, R.thin, R.thick);
export const stonesOf = (pieces, R = RULES.stone) => Math.max(1, Math.round(pieces * R.each));
export const rocksOf = (size, R = RULES.stone.rocks) => between(size, R.small, R.big);
// (a number that hangs in branches all alike, so that its question is one short sum: berrysum.js)
const EVEN = [8, 9, 10, 12, 14, 15, 16, 18, 20, 21, 24];
export const berriesOf = (height, R = RULES.berries) => { const n = between(height, R.small, R.big); return EVEN.reduce((a, b) => (Math.abs(b - n) < Math.abs(a - n) ? b : a)); };
export const rocky = (t) => t.kind === 'stone' || t.kind === 'site', toolFor = (t) => (t.tool ? t.tool : t.kind === 'tree' ? 'axe' : rocky(t) ? RULES.splits : null);
// a tree too thick for the best axe you carry (rules.js cuts); with no axe at all that is what stands in the way, not the tree
export const tooThick = (t, axe) => t.kind === 'tree' && !!axe && t.r > (RULES.cuts[axe] ?? Infinity);
export const swingsBy = (kind, size, R = RULES.swings) => between(size, R[kind].small, R[kind].big);
export const swingsWith = (n, tool, R = RULES.swings) => (ITEMS[tool]?.tier >= 2 ? Math.max(1, Math.ceil(n * R.iron - 1e-9)) : n);

// reach: metres from the middle of you to its side; turn: how far round from where you look (radians) its nearer side may be; keep: how much nearer another must be to take
// the sign from the one that has it, and how much farther off that one may go before it is let go
// at: a loose thing (its `what`: loose.js, not somebody on a rope: lead.js) no farther from you than this lies at your feet, and has its sign whichever way you look
export const SEE = { reach: 1.4, turn: 1.05, keep: 0.3, more: 0.25, at: 0.4 };
// how far its side is from (x, z), and which way: [metres (under 0: inside it), the unit way toward it]
export function sideOf(t, x, z) { const [m, ox, oz] = inside(t, x, z, 0); return [-m, -ox, -oz]; }
const same = (a, b) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
const BY_HAND = new Set(['berries', 'fruit', 'loose', 'left', 'heap', 'water']);
export function inFront({ me, yaw, things, shapes = [], was = null, S = SEE }) {
  let best = null, least = Infinity, other = null, low = Infinity, first = false, own = null, close = Infinity;
  for (const t of things) {
    const on = was && was.kind === t.kind && was.id === t.id, [gap, ux, uz] = sideOf(t, me.x, me.z); if (gap > (t.reach ?? S.reach) + (on ? S.more : 0)) continue;
    // (how far round its nearer side is: a wide thing beside you is looked at sooner than a thin one. Water you stand in is all round you)
    const wide = Math.atan2(t.r, Math.max(0.2, gap + t.r)), off = gap < 0.05 && t.kind === 'water' ? 0 : Math.max(0, Math.abs(wrap(Math.atan2(ux, uz) - yaw)) - wide), by = gap < (t.beside || 0), feet = t.kind === 'loose' && t.what && gap < S.at + (on ? 0.1 : 0); if (off > S.turn + (on ? 0.2 : 0) && !by && !feet) continue;
    // (t.beside: so near to its side it has its sign whichever way you look: a canoe you have just stepped out of)
    // (t.past: the fence it is a piece of, 'f1.': what stands of it does not hide the piece beside it, whose nearest point is in the end of a thick wall: build.js)
    // (s.face: an animal's head or neck, stops.js. It stops you, and hides nothing: seen from the front, its own head is before all the rest of it)
    // (nor does the rest of an animal hide what of it you can use: its mouth from behind its hips; nor what is taken with your hands out of the bush it stands in. No axe is swung past one)
    if (gap > 0.3 && shapes.some((s) => !s.face && !(s.beast != null && BY_HAND.has(t.kind)) && !(t.beast != null && s.beast === t.beast) && !same(s, t) && !(t.past && String(s.id).startsWith(t.past)) && between2(s, me.x, me.z, me.x + ux * gap, me.z + uz * gap))) continue;
    const far = Math.max(0, gap) + 0.7 * (by ? Math.min(off, S.turn) : off) + (t.last || 0) - (on ? S.keep : 0) + (feet && !by && off > S.turn + (on ? 0.2 : 0) ? 9 : 0) /* (behind your heels: only when nothing before you has a sign) */; if (t.heels) { if (far < close) { close = far; own = t; } continue; } if (far < least) { least = far; best = t; }
    // (t.first: one that sleeps, and you have food for it: it comes before whatever lies loose about you, and before nothing else)
    if (t.first) first = true; if (far < low && !(t.kind === 'heap' || (t.kind === 'loose' && t.what))) { low = far; other = t; }
  }
  // (t.heels: one that goes about with you. You went to the bush, and your own animal came along: so much farther off it counts while there is something else here to use, and not only to be told of. Beside a full
  // bush a player had nothing but their Triceratops' four signs, and told it to stay instead of picking)
  const it = first ? other : best; return own && close + (it && (it.last || 0) < 1 ? own.heels : 0) < (first ? low : least) ? own : it;
}
// (does a line from a to b go through a shape? A tenth of a metre at a time: they are all near)
function between2(s, ax, az, bx, bz) { const l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 0.1)); for (let i = 1; i < n; i++) if (inside(s, ax + (bx - ax) * i / n, az + (bz - az) * i / n, 0)[0] > 0.02) return true; return false; }

// THE LANE A TREE COMES DOWN IN: how far (x, z) is inside it (over 0: it would be hit). tree: { x, z, height, r }, crown: { r, from }: half its width, how high up it starts
export function inLane({ tree, crown, way: [dx, dz], x, z, r = 0 }) {
  const ox = x - tree.x, oz = z - tree.z, s = ox * dx + oz * dz, c = Math.abs(-ox * dz + oz * dx), end = tree.height * 1.05 + 0.6; if (s < -0.4 - r || s > end + r) return -1;
  const half = s < crown.from - 0.5 ? tree.r + 0.35 : crown.r * 0.9 + 0.3; return half + r - c;
}
// tree, crown: as above; you: [x, z]; look: the way you look (radians), or null (through your own eyes); people: [{ x, z }], never hit; lab: { x, z, r }; animals: [{ x, z, r }]; shapes: trunks and boulders
// near; height(x, z), wet(x, z): the land. -> { way: [dx, dz], off (radians from straight away from you), safe: nobody under it }
export function fallWay({ tree, crown, you, look = null, people = [], lab = null, animals = [], shapes = [], height = () => 0 }) {
  const away = Math.atan2(tree.x - you[0], tree.z - you[1]);
  // (seen from behind you, it goes to the side of the view that is open: straight away from the eye it would be foreshortened to nothing)
  const side = look == null ? 1 : Math.sign(wrap(away - look)) || -1; let best = null;
  for (let k = -20; k <= 20; k++) {
    const off = k * 0.1, a = away + off, way = [Math.sin(a), Math.cos(a)], lane = (q, r = q.r || 0) => inLane({ tree, crown, way, x: q.x, z: q.z, r }); let cost = Math.abs(off - side * 0.7) * 1.2, safe = true;
    for (const p of [...people, { x: you[0], z: you[1] }]) if (lane(p, 0.55) > 0) { safe = false; cost += 1000; }
    if (lab && lane(lab, lab.r) > 0) cost += 60 + 10 * lane(lab, lab.r);
    for (const b of animals) if (lane(b) > 0) cost += 25; for (const s of shapes) { if (same(s, tree)) continue; const ox = s.x - tree.x, oz = s.z - tree.z, on = ox * way[0] + oz * way[1], c = Math.abs(-ox * way[1] + oz * way[0]); if (on > 0 && on < tree.height && c < s.r + tree.r + 0.2) cost += 5; else if (lane(s) > 0) cost += 0.5; }
    // (up a steep rise it would hang in the slope)
    const rise = (height(tree.x + way[0] * tree.height * 0.6, tree.z + way[1] * tree.height * 0.6) - height(tree.x, tree.z)) / (tree.height * 0.6); cost += Math.max(0, rise - 0.12) * 12;
    if (!best || cost < best.cost) best = { way, off, safe, cost };
  }
  return best;
}
// piece: { at: [x, y, z], v, world: its corners round `at` } (labs/dino/rock.js Tumble), at: [x, z] someone's feet in the same frame. It is moved out to where it no longer
// touches them and loses the speed it had toward them; true if it had to be
export function offBoots(b, [x, z], room = 0.36) {
  const dx = b.at[0] - x, dz = b.at[2] - z, d = Math.hypot(dx, dz); if (d < 1e-6 || !b.world) return false; const ux = dx / d, uz = dz / d; let near = 0; for (const c of b.world) near = Math.min(near, c[0] * ux + c[2] * uz);
  const over = room - (d + near); if (over <= 0) return false; b.at[0] += ux * over; b.at[2] += uz * over; const v = b.v[0] * ux + b.v[2] * uz; if (v < 0) { b.v[0] -= ux * v; b.v[2] -= uz * v; } return true;
}
// which way round the thing to walk there: the shorter, unless that goes between the eye and you, the longer then. (Already before the eye: the shorter, out of it.) -> 1 or -1, the way bearings go
export function roundTo(t, now, spot, eye = null) {
  const by = ([x, z]) => Math.atan2(x - t.x, z - t.z), a = by(now), turn = wrap(by(spot) - a), s = turn < 0 ? -1 : 1; if (!eye || Math.hypot(eye[0] - t.x, eye[1] - t.z) < Math.hypot(now[0] - t.x, now[1] - t.z)) return s;
  const e = wrap(by(eye) - a) * s, at = e < 0 ? e + Math.PI * 2 : e; return Math.abs(e) > 0.5 && at < Math.abs(turn) + 0.3 ? -s : s;
}
// now: { x, z } where they stand; tree, crown, way: as above; you: [x, z]; eye: [x, z] the camera; ok(x, z): can someone stand there
export function watchFrom({ now, tree, crown, way, you, eye = null, ok = () => true }) {
  const clear = (x, z) => inLane({ tree, crown, way, x, z, r: 0.9 }) <= 0 && Math.hypot(x - you[0], z - you[1]) > 1.2 && Math.hypot(x - tree.x, z - tree.z) > tree.r + 1.5 && !(eye && hides(x, z)) && ok(x, z);
  // (between the eye and the tree, or just beside that line, where the question hangs; and close to the eye anywhere in the picture: a back there fills a corner of it)
  const hides = (x, z) => { const tx = tree.x - eye[0], tz = tree.z - eye[1], px = x - eye[0], pz = z - eye[1], d = Math.hypot(tx, tz), p = Math.hypot(px, pz); return p < d + 1 && Math.abs(wrap(Math.atan2(px, pz) - Math.atan2(tx, tz))) < 0.6 + 0.4 * Math.max(0, Math.min(1, 3.4 - p)); };
  if (clear(now.x, now.z) && Math.hypot(now.x - tree.x, now.z - tree.z) < 7) return [now.x, now.z]; const b0 = Math.atan2(you[0] - tree.x, you[1] - tree.z); let best = null, least = Infinity;
  for (const d of [2.6, 3.4, 4.4]) for (let k = 0; k < 24; k++) { const a = b0 + k / 24 * 6.2832, x = tree.x + Math.sin(a) * d, z = tree.z + Math.cos(a) * d; if (!clear(x, z)) continue; const far = Math.hypot(x - now.x, z - now.z) + 0.3 * d; if (far < least) { least = far; best = [x, z]; } }
  return best;
}
