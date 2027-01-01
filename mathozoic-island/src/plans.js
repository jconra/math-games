// THE PLAN OF YOUR FENCES: the lines you have drawn, which bay of each is its gate, what is built of them, what the rest takes, and what comes next. Plain sums over
// the island's own fences (isle.fence, labs/dino/fencing.js), no page (tests/plans.test.mjs). base.js shows it from above, build.js on foot.
//   const P = makePlans({ fence, lab, near, saved })      fence: isle.fence; lab: { x, z, r, door: [x, z] }; near(): [x, z] where you are; saved: P.plain() of another day
//   A RUN  { points: [[x, z], ...], closed, look: what it is made of (labs/dino/fence.js LOOKS), gates: [[bay, how many bays wide], ...], off: Set of the bays no longer wanted,
//          to: Map bay -> look: a piece that stands and is to be made of something better, id: the island's run once something of it stands, else null, paid: its question is answered for the load
//          in hand, asked: what has been asked of it already; pieces: what the island says of each, and `bay`, `bays` (a gate two pieces wide is one piece over two bays: fence.js) }
//   P.runs, P.now (the run being drawn, or null)
//   from above:  P.point(p), P.click(p, { touch }) -> what it did: 'post' | 'ring' | 'end' | null, and P.said: 'small' (its gate had to be a small one), 'none' (no side long enough for any) or ''
//                P.undo(), P.clear(), P.canUndo, P.canClear        P.look, P.choose(look): what is still light, and what is drawn from now on, is of this
//                P.gate(run, n, at) -> true: the gate is there now, two pieces wide where there is room, toward `at`        P.down(run, n) -> { back: { wood: 4, ... }, pieces, at }: the built side that piece is in comes down
//                P.better(run, n, look) -> the pieces of that side that are to be made of it where they stand (asked again: no longer)
//                P.at(p, built) -> { run, piece }: the piece under the pointer
//   on foot:     P.next(at) -> { run, piece } the nearest piece that can go up        P.after({ run, piece }) the one after it, along the line        P.build(run, n) -> { back } or false
//                P.cost(run, n) -> { id, n }: what that piece takes, now        P.owes(run) -> { wood: 12, ... }: what is still to come into it
//   P.look(), P.need(), P.light(), P.plain()
// WHAT A FENCE TAKES is rules_things.js FENCES, by its tier: so much for each piece, and twice that for a gate two pieces wide. A NEW TIER is a line there, a look in labs/dino/fence.js and a word in
// TIERS below, and is there to be chosen. A fence of rails (an old save's) goes by the Hologram UI Lab's own sum (labs/holo-ui/logic.js fence: a log makes two posts, or three rails), over all of a run
// that stands: a piece costs what that sum goes up by when it is added. Building it all takes to the log what the plan said, and taking it down gives the same back.
// A RING NEVER CLOSES WITHOUT A GATE: after every change the ground is looked over (pens.js pockets), and ground that nobody could walk out of gets a gate, two pieces wide where two in line are free
// (else one, and it is said), in the place nearest to the lab's door. A gate drawn is a way through whether it stands yet or not, so nothing built from such a plan can shut anybody in.
import { sides, long, postsAlong, BAY } from '../../labs/holo-ui/logic.js?v=9';
import { GATE } from '../../labs/dino/fence.js?v=7';
import { pockets, gateFor, GATE_LEAST } from './pens.js?v=2';
import { FENCES, WORTH } from './rules_things.js?v=10';

export const MAKES = { posts: 2, rails: 3, bay: 3 };          // (rails: of a log; and the rails of one bay: logic.js fence, held together by a test)
export const REACH = { first: 0.7, touch: 1.1, post: 0.7, least: 0.3, corners: 40, runs: 24, wall: [11, 14.5], on: 1.1, asked: 40 };      // (metres: how near the first post closes a ring, by touch; how near another post is taken; the shortest side; where round the lab's middle a post goes to its wall; how near a bay the pointer is on it)
// what a player can choose to build of, in the panel's order: { look, tier (rules_things.js FENCES), word on its button, title of the panel }
export const TIERS = [{ look: 'palisade', tier: 'wood', word: 'Logs', title: 'Log wall' }, { look: 'stone', tier: 'stone', word: 'Stones', title: 'Stone wall' }, { look: 'iron', tier: 'metal', word: 'Iron', title: 'Iron fence' }];
// (how good a wall of it is, one over the other: a fence of rails is not on the list. `better`: what a side that stands can be made over into while you plan in `made`: that, or stone)
export const rankOf = (look) => TIERS.findIndex((t) => t.look === look), betterOf = (made) => (rankOf(made) > 0 ? made : 'stone');
export const tierOf = (look) => TIERS.find((t) => t.look === look) || { look, tier: 'wood', word: 'Rails', title: 'Rail fence' };
// (what one piece of a tier takes: { id, n })
export const eachOf = (look) => { const [id, n] = Object.entries(FENCES[tierOf(look).tier])[0]; return { id, n }; };
// (how many of a thing are to hand for a wall: a big stone, or three small ones for each that is missing: rules_things.js WORTH)
export const handy = (id, has) => has(id) + Object.entries(WORTH[id] || {}).reduce((s, [o, n]) => s + Math.floor(has(o) / n), 0);
const same = (p, q, d = 0.05) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d, flat = (p) => [p[0], p[p.length - 1]];
export function used(pieces, has) { const posts = new Set(); let n = 0; for (const p of pieces) if (has(p)) { n += p.bays || 1; posts.add(p.pa); posts.add(p.pb); } const rails = n * MAKES.bay; return { posts: posts.size, rails, logs: Math.ceil(posts.size / MAKES.posts + rails / MAKES.rails - 1e-9), pieces: n }; }
// what those pieces of a run have in them, or would take: { posts, rails, pieces (2 metres of it is one: a wide gate is two), length, of: { wood: n, rock: n } }
const add = (o, id, n) => { if (n) o[id] = (o[id] || 0) + n; return o; };
export function bill(pieces, has, look = (p) => p.look) {
  const L = pieces.filter(has), of = {}, S = { posts: used(L, () => true).posts, rails: 0, pieces: 0, length: 0, of }, rails = L.filter((p) => look(p) === 'rails'); for (const p of L) { S.pieces += p.bays; S.length += long([p.a, p.b]); if (look(p) !== 'rails') { const e = eachOf(look(p)); add(of, e.id, e.n * p.bays); } } if (rails.length) { const u = used(rails, () => true); S.rails = u.rails; add(of, 'wood', u.logs); } return S;
}

export function makePlans({ fence, lab = null, near = () => [0, 0], saved = null }) {
  const runs = []; let now = null, cursor = null, made = TIERS[0].look, fresh = null, said = ''; const one = (points = []) => ({ points, closed: false, look: made, gates: [], off: new Set(), gone: new Set(), to: new Map(), id: null, paid: false, asked: [], pieces: [] });

  // ── what the island says of it ──
  const planOf = (R) => ({ points: R.points, closed: R.closed, gates: R.gates, look: R.look });
  function look(R) {
    if (R.points.length < 2) { R.pieces = []; return R; } const L = (R.id ? fence.run(R.id) : fence.plan(planOf(R))).pieces, n = L.length, ring = R.closed && R.points.length > 2 && n > 2;
    const stood = new Set(R.pieces.filter((p) => p.built).map((p) => p.bay)); for (const q of L) if (q.built) R.gone.delete(q.bay); else if (stood.has(q.bay)) R.gone.add(q.bay);          // (it stood, and nobody here took it down: broken out)
    R.pieces = L.map((q, i) => { const to = q.built && R.to.get(q.bay); return { n: i, bay: q.bay, bays: q.bays, id: q.id, a: flat(q.a), b: flat(q.b), pa: i, pb: ring && i === n - 1 ? 0 : i + 1, gate: q.gate, look: q.look, to: to && to !== q.look ? to : null, built: q.built, open: q.open, ok: q.ok || q.built, why: q.why, ids: q.ids, off: !q.built && R.off.has(q.bay), gone: R.gone.has(q.bay) }; }); return R;
  }
  // (still to do: a piece that is light, or one that stands and is to be made of something better)
  const wanted = (p) => !p.off, built = (p) => p.built, light1 = (p) => !p.built && !p.off, left = (p) => light1(p) || !!p.to;
  function cost(R, n) { const p = R.pieces[n], of = p.to || p.look; if (of === 'rails') { const rail = (q) => q.look === 'rails', u = (has) => used(R.pieces, (q) => rail(q) && has(q)).logs; return { id: 'wood', n: u((q) => q.built || q.n === n) - u(built) }; } const e = eachOf(of); return { id: e.id, n: e.n * p.bays }; }

  // ── a gate for every ring ──
  const all = () => runs.flatMap((R) => R.pieces.filter(wanted).map((p) => ({ ...p, R }))), free = (p) => p && !p.gate && !p.built && !p.off, dirOf = (p) => { const l = long([p.a, p.b]) || 1; return [(p.b[0] - p.a[0]) / l, (p.b[1] - p.a[1]) / l]; };
  // the places for a gate two pieces wide: two free pieces in line, long enough together. `more`: pieces that would be free, too
  function pairs(R, may = free) { const P = R.pieces, n = P.length, out = []; for (let i = 0; i < n; i++) { const p = P[i], q = P[i + 1]; if (!may(p) || !q || !may(q) || p.bays > 1 || q.bays > 1) continue; const d = dirOf(p), e = dirOf(q); if (d[0] * e[0] + d[1] * e[1] < 0.9999 || long([p.a, q.b]) < GATE.least) continue; out.push({ R, n: i, bay: p.bay, bays: 2, a: p.a, b: q.b, ok: p.ok && q.ok }); } return out; }
  function gates() {
    for (let i = 0; i < 8; i++) {
      const L = all(), out = pockets({ walls: L.filter((p) => !p.gate).map((p) => [p.a, p.b]), gates: L.filter((p) => p.gate).map((p) => [p.a, p.b]), lab: lab && { x: lab.x, z: lab.z, r: lab.r } }); if (!out.length) return true;
      const by = lab && lab.door ? lab.door : near(), wide = runs.flatMap((R) => pairs(R)), small = L.filter(free).map((p) => ({ ...p, bays: 1 })), best = (S) => out.map((k) => gateFor(k, S, by)).find(Boolean); let p = best(wide.filter((q) => q.ok)); if (!p) { p = best(small.filter((q) => q.ok)) || best(wide) || best(small); if (p && p.bays < 2) said = 'small'; } if (!p) { said = 'none'; return false; } R1(p.R, p.bay, p.bays);
    } return false;
  }
  // (its gates moved. Nothing of the run stands yet: the line is only drawn anew. Else the island moves them, and what stands stays as it is)
  const set = (R, L) => { R.gates = L; if (R.id) fence.regate(R.id, L); look(R); }, R1 = (R, bay, bays) => { R.off.delete(bay); if (bays > 1) R.off.delete(bay + 1); set(R, [...R.gates.filter(([b, k]) => b + k <= bay || b >= bay + bays), [bay, bays]]); };

  // ── drawing ──
  // (what is built from now on, and all that is still light: a wall half built goes on in the other)
  function choose(l) { if (!TIERS.some((t) => t.look === l)) return false; made = l; for (const R of runs) { if (!R.id) R.look = l; else fence.remake(R.pieces.filter(light1).map((p) => p.id), l); look(R); } return true; }
  const drop = (R) => { const i = runs.indexOf(R); if (i >= 0) runs.splice(i, 1); if (now === R) now = null; };
  // (at the lab: its wall takes a post that comes near it; on its roof there is no place for one)
  function wall(p) { if (!lab) return { p }; const dx = p[0] - lab.x, dz = p[1] - lab.z, d = Math.hypot(dx, dz); if (d > REACH.wall[1]) return { p }; if (d < REACH.wall[0]) return { p: null }; const r = lab.r + 0.18; return { p: [lab.x + dx / d * r, lab.z + dz / d * r], wall: true }; }
  // (a post already there, of any line but the end the pointer has just come from)
  function postAt(p, d) { let best = null, least = d; for (const R of runs) for (const q of R === now ? [] : ends(R)) { const e = Math.hypot(p[0] - q[0], p[1] - q[1]); if (e < least) { least = e; best = { p: q, R }; } } return best; }
  const ends = (R) => { const L = R.pieces.filter(wanted); return L.length ? [...new Map(L.flatMap((p) => [[p.pa, p.a], [p.pb, p.b]])).values()] : R.points; };
  // where a post would go if it were put down there: { p, first (the ring closes), last (the line ends there), wall, joins }
  function aim(p, touch = false) {
    const d = touch ? REACH.touch : REACH.first, P = now ? now.points : []; if (P.length > 2 && same(p, P[0], d)) return { p: P[0], first: true }; if (P.length && same(p, P[P.length - 1], touch ? 0.6 : 0.4)) return { p: P[P.length - 1], last: true };
    const o = postAt(p, touch ? REACH.touch : REACH.post); if (o) return { p: o.p, joins: o.R }; return wall(p);
  }
  const atWall = (p) => !!lab && Math.abs(Math.hypot(p[0] - lab.x, p[1] - lab.z) - lab.r - 0.18) < 0.03;
  function click(p, { touch = false } = {}) {
    cursor = null; said = ''; const A = aim(p, touch), done = fresh; fresh = null; if (!A.p) return null;
    if (!now) {
      // (a post at the lab's wall is the end of its line, and the first post of the line just finished is only clicked to say that it is whole: neither begins another)
      if (A.joins && (atWall(A.p) || (A.joins === done && same(A.p, done.points[0])))) return null;
      // (at the open end of a line nothing of which stands yet: it goes on from there)
      const R = A.joins; if (R && !R.id && !R.closed && !R.off.size) { const P = R.points; if (same(P[0], A.p)) { P.reverse(); R.gates = []; } if (same(P[P.length - 1], A.p)) { now = R; look(R); return 'post'; } }
      if (runs.length >= REACH.runs) return null; now = one([A.p]); runs.push(now); return 'post';
    }
    const R = now, P = R.points; if (A.last) { if (P.length < 2) return null; now = null; fresh = R; return 'end'; }          // (the first post clicked twice is still the first post)
    if (A.first) { R.closed = true; look(R); if (!gates()) { R.closed = false; look(R); return null; } now = null; fresh = R; return 'ring'; }
    if (same(A.p, P[P.length - 1], REACH.least) || P.length >= REACH.corners) return null; P.push(A.p); look(R); if (!A.wall && !A.joins) return 'post';
    const n = R.gates.length; if (!gates()) { P.pop(); look(R); return null; } now = null; fresh = R; return R.gates.length > n || runs.some((q) => q !== R && q.gates.length) ? 'ring' : 'end';
  }
  // (the line ends at its last post, as by a click on that post, wherever the pointer is: the right button. One post alone is let go)
  function end() { const R = now; if (!R) return null; cursor = ghost = null; said = ''; if (R.points.length < 2) { drop(R); return 'end'; } now = null; fresh = R; return 'end'; }
  // (what Clear took away comes back with Undo, till something else is done: one tap beside the gate's button wiped out 233 m that a player had drawn with seven)
  let wiped = null; const ends1 = (f) => (...a) => { const r = f(...a); if (r) wiped = null; return r; };
  function undo() {
    cursor = fresh = null; said = ''; if (wiped) { const W = wiped; wiped = null; runs.splice(0, runs.length, ...W.runs); for (const [R, off, to] of W.stand) { R.off = off; R.to = to; } now = W.now; for (const R of runs) look(R); return true; } const R = now || runs.filter((r) => !r.id).pop(); if (!R) return false; if (!now) { now = R; if (R.closed) { R.closed = false; R.gates = []; look(R); return true; } } R.points.pop(); R.gates = []; if (R.points.length) { look(R); if (R.points.length > 1) gates(); } else drop(R); return true;
  }
  const canClear = () => runs.some((R) => R.pieces.some(left) || R.points.length < 2);
  function clear() { if (!canClear()) return; cursor = fresh = null; said = ''; wiped = { now, runs: [...runs], stand: runs.filter((R) => R.id).map((R) => [R, new Set(R.off), new Map(R.to)]) }; for (const R of [...runs]) if (!R.id) drop(R); else { R.to.clear(); for (const p of R.pieces) if (!p.built) for (let k = 0; k < p.bays; k++) R.off.add(p.bay + k); } now = null; for (const R of runs) look(R); }

  // ── the tools ──
  function at(p, want = () => true) { let best = null, least = REACH.on; for (const R of runs) for (const q of R.pieces) { if (q.off || !want(q)) continue; const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((p[0] - q.a[0]) * ex + (p[1] - q.a[1]) * ez) / l)), d = Math.hypot(p[0] - q.a[0] - ex * t, p[1] - q.a[1] - ez * t); if (d < least) { least = d; best = { run: R, piece: q }; } } return best; }
  // the gate goes there: the ones drawn before go back to plain bays, unless they stand already. Where it would lie, two pieces wide (toward `to`, the pointer) or one: { bay, bays, ns } or null
  function gateAt(R, n, to = null) {
    const p = R.pieces[n]; if (!p || p.off || p.built || p.gate) return null; const L = pairs(R).filter((q) => q.n === n || q.n === n - 1); if (L.length) { const m = to || [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], off = (q) => Math.hypot((q.a[0] + q.b[0]) / 2 - m[0], (q.a[1] + q.b[1]) / 2 - m[1]) + (q.ok ? 0 : 100), q = L.sort((x, y) => off(x) - off(y))[0]; return { bay: q.bay, bays: 2, ns: [q.n, q.n + 1] }; }
    return long([p.a, p.b]) < GATE_LEAST ? null : { bay: p.bay, bays: 1, ns: [n] };
  }
  function gate(R, n, to = null) {
    const p = R.pieces[n]; if (!p || p.gate) return false; const was = R.gates, stand = new Set(R.pieces.filter((q) => q.gate && q.built).map((q) => q.bay)), at = p.bay; said = ''; set(R, was.filter(([b]) => stand.has(b))); const k = R.pieces.findIndex((q) => q.bay <= at && at < q.bay + q.bays), G = gateAt(R, k, to); if (G) { R1(R, G.bay, G.bays); if (gates()) { if (G.bays < 2) said = 'small'; return true; } } set(R, was); gates(); return false;
  }
  // (which pieces are of the same side, corner to corner)
  function side(R, n) { const S = sides(R.points, R.closed).filter((s) => long(s) >= 0.05), at = R.pieces[n] ? R.pieces[n].bay : -1; let k = 0; for (const s of S) { const m = postsAlong(s).length - 1; if (at < k + m) return R.pieces.filter((p) => p.bay >= k && p.bay < k + m).map((p) => p.n); k += m; } return [n]; }
  function better(R, n, l) { fence.prepare?.(l); const L = side(R, n).map((i) => R.pieces[i]).filter((p) => p.built && p.look !== l), off = L.length > 0 && L.every((p) => p.to === l); for (const p of L) if (off) R.to.delete(p.bay); else R.to.set(p.bay, l); look(R); if (L.length) R.paid = false; return off ? [] : L.map((p) => p.n); }
  function down(R, n) {
    const L = side(R, n).map((i) => R.pieces[i]).filter(built); if (!L.length) return { back: {}, pieces: [], at: [] }; const was = bill(R.pieces, built).of; for (const p of L) R.to.delete(p.bay); fence.takeDown(L.map((p) => p.id)); R.pieces = []; look(R); const is = bill(R.pieces, built).of, back = {}; for (const id in was) add(back, id, was[id] - (is[id] || 0)); R.paid = false;
    if (!R.pieces.some(built)) { const l = new Set(R.pieces.map((p) => p.look)); if (l.size === 1) R.look = [...l][0]; fence.forget(R.id); R.id = null; look(R); } return { back, pieces: L.map((p) => p.n), at: L.map((p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]) };
  }

  // ── on foot ──
  const far = (q, [x, z]) => { const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - q.a[0]) * ex + (z - q.a[1]) * ez) / l)); return Math.hypot(x - q.a[0] - ex * t, z - q.a[1] - ez * t); };
  // the nearest piece still to build, one that can stand if there is one in reach: { run, piece, far }
  function next(p, reach = 2.4) { let best = null, least = Infinity; for (const R of runs) if (R !== now || R.points.length > 1) for (const q of R.pieces) if (left(q)) { const d = far(q, p); if (d > reach) continue; const w = d + (q.ok ? 0 : 10); if (w < least) { least = w; best = { run: R, piece: q, far: d }; } } return best; }
  // where the wood came to its end: the piece that would have been next, though it is farther along the line than you reach, for as long as you stand where you stood. ran: { run, piece, x, z } (build.js)
  // (the pieces are made anew at every look: it is known again by its place in the line)
  function halted(ran, [x, z]) { if (!ran || !runs.includes(ran.run) || Math.hypot(ran.x - x, ran.z - z) > 1.6) return null; const piece = ran.run.pieces.find((q) => q.bay === ran.piece.bay); return piece && left(piece) && piece.ok ? { run: ran.run, piece, away: true } : null; }
  // WHICH PIECE THE KEY IS FOR, standing at p and looking along yaw: the nearest in reach; but where the wood came to its end, the piece it came to, unless you look at the other. (The view goes after
  // the work: when the wood ends you look on along the line, and what is nearest may be the end you began at, behind your shoulder, where its words are not seen)
  function here(p, yaw, ran, reach) {
    const N = next(p, reach), H = halted(ran, p); if (!N || !H || H.piece === N.piece) return N || H; const q = N.piece, ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], t = Math.max(0, Math.min(1, ((p[0] - q.a[0]) * ex + (p[1] - q.a[1]) * ez) / (ex * ex + ez * ez || 1))), a = Math.atan2(q.a[0] + ex * t - p[0], q.a[1] + ez * t - p[1]) - yaw;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.9 ? N : H;
  }
  // and the one after it: on along the line the way it goes, then back past where it began. dir: the way it is going (1 or -1), from: the number it began at
  function after({ run: R, piece, dir, from }) {
    const n = R.pieces.length, ring = R.pieces.length > 2 && R.pieces[n - 1].pb === 0, step = (i, d) => { const k = i + d; return ring ? (k + n) % n : k < 0 || k >= n ? -1 : k; }, ready = (i) => i >= 0 && left(R.pieces[i]) && R.pieces[i].ok;
    // (past pieces that stand already, but never over a gap: what is there cannot stand yet, and the line stops at it)
    const go = (i, d) => { for (let k = 0; k < n; k++) { i = step(i, d); if (i < 0) return -1; if (ready(i)) return i; if (!R.pieces[i].built) return -1; } return -1; };
    let i = go(piece.n, dir); if (i >= 0) return { run: R, piece: R.pieces[i], dir, from }; i = go(from, -dir); return i >= 0 ? { run: R, piece: R.pieces[i], dir: -dir, from: piece.n } : null;
  }
  // (a piece made better where it stands gives back what was in it)
  function build(R, n) {
    const p = R.pieces[n]; if (!p || !left(p) || !p.ok) return false; if (p.to) { const was = bill([p], () => true).of; if (!fence.remake([p.id], p.to).length) return false; R.to.delete(p.bay); look(R); return { back: was }; }
    if (!R.id) { R.id = fence.lay(planOf(R)); if (now === R) now = null; look(R); } const ok = fence.build([R.pieces[n].id]).length > 0; look(R); return ok ? { back: {} } : false;
  }

  // ── the sums ── everything planned, and of it what stands and what is still to do ({ length, posts, rails, pieces, of: { wood: n, rock: n }, logs: of.wood }), and what cannot stand
  const none = () => ({ length: 0, posts: 0, rails: 0, pieces: 0, of: {} }), KEYS = ['length', 'posts', 'rails', 'pieces'], into = (S, b, k = 1) => { for (const q of KEYS) S[q] += b[q] * k; for (const id in b.of) add(S.of, id, b.of[id] * k); };
  function need(more = null) {
    const S = { ...none(), built: none(), left: none(), barred: [], better: 0 };
    for (const R of runs) { const P = R === now && more ? more : R, a = bill(P.pieces, wanted), b = bill(P.pieces, built); into(S, a); into(S.built, b); into(S.left, a); into(S.left, b, -1); for (const p of P.pieces) { if (light1(p) && !p.ok) S.barred.push(p); if (p.to) { const c = eachOf(p.to); add(S.left.of, c.id, c.n * p.bays); S.left.pieces += p.bays; S.left.length += long([p.a, p.b]); S.better++; } } }
    for (const q of [S, S.built, S.left]) { q.length = Math.round(q.length * 100) / 100; q.logs = q.of.wood || 0; for (const id in q.of) if (!q.of[id]) delete q.of[id]; } return S;
  }
  // (what one run still takes: { wood: 12, rock: 3 })
  function owes(R) { const a = bill(R.pieces, wanted).of, b = bill(R.pieces, built).of, out = {}; for (const id in a) add(out, id, a[id] - (b[id] || 0)); for (const p of R.pieces) if (p.to) { const c = eachOf(p.to); add(out, c.id, c.n * p.bays); } return out; }
  // what is to be seen of it in light (labs/holo-ui/plan.js light()): shades: { plan, next, barred, lit, gone (it stood and was broken out) }. hot: { run, ns } the pieces the pointer is on
  let ghost = null; function point(p, touch = false) { cursor = p && now ? aim(p, touch) : p ? { ...aim(p, touch) } : null; if (cursor && !cursor.p) cursor = null; ghost = null; if (cursor && now && !cursor.last && now.points.length && long([now.points[now.points.length - 1], cursor.p]) >= REACH.least) { const s = [now.points[now.points.length - 1], cursor.p], q = fence.plan({ points: s, look: now.look }).pieces, m = now.pieces.length, m1 = m ? now.pieces[m - 1].bay + now.pieces[m - 1].bays : 0; ghost = { side: s, pieces: q.map((o, i) => ({ n: m + i, bay: m1 + i, bays: 1, look: o.look, to: null, a: flat(o.a), b: flat(o.b), pa: m + i, pb: cursor.first && i === q.length - 1 ? 0 : m + i + 1, gate: false, built: false, ok: o.ok, why: o.why, ids: o.ids, off: false })) }; } return cursor; }
  // bays: [a, b, shade, gate, look, bays]; posts: [x, z, shade, look]; stands: [a, b, gate, look, open] what is built already, for the view from above to show where it is
  function light(shade, hot = null) {
    const posts = [], bays = [], corners = [], S = [], up = [], stands = new Set(), key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2); for (const R of runs) for (const p of R.pieces) if (p.built) { stands.add(key(p.a)); stands.add(key(p.b)); up.push([p.a, p.b, p.gate, p.look, p.open]); }
    const show = (p, k, l = p.look) => { for (const q of [p.a, p.b]) if (p.gate || p.to || !stands.has(key(q))) posts.push([q[0], q[1], k, l]); bays.push([p.a, p.b, k, p.gate, l, p.bays]); };
    for (const R of runs) {
      const lit = (p) => hot && hot.run === R && hot.ns.includes(p.n); for (const p of R.pieces) if (light1(p)) show(p, lit(p) ? shade.lit : !p.ok ? shade.barred : p.gone ? shade.gone ?? shade.plan : shade.plan); else if (p.to) show(p, lit(p) ? shade.lit : shade.plan, p.to); else if (p.built && lit(p)) bays.push([p.a, p.b, shade.lit, p.gate, p.look, p.bays]);
      if (R.points.length < 2) { const p = R.points[0]; if (!stands.has(key(p))) posts.push([p[0], p[1], shade.plan, R.look]); corners.push(p); }
      let k = 0; for (const s of sides(R.points, R.closed)) { if (long(s) < 0.05) continue; const m = postsAlong(s).length - 1, L = R.pieces.filter((p) => p.bay >= k && p.bay < k + m); k += m; if (!L.some(wanted)) continue; S.push(s); if (L.some(left)) corners.push(...s); }
    }
    if (ghost && cursor) { for (const p of ghost.pieces) show(p, p.ok ? shade.next : shade.barred); S.push(ghost.side); corners.push(cursor.p); } else if (cursor) { posts.push([cursor.p[0], cursor.p[1], shade.next, made]); corners.push(cursor.p); }
    return { posts, bays, corners, sides: S, stands: up };
  }

  // ── kept ── [{ p: points flat, c: closed, k: its look, g: gates one bay wide, w: the wide ones, o: bays off, b: bays broken out, u: [bay, look, ...] to be made better, i: the island's run, q: its question is answered, a: what
  // was asked of it }], n: which is being drawn, t: what is chosen. (Another day's: no k is a fence of rails if it stands, and s: [[bay, a run of its own], ...] is a gate moved after building had begun)
  const plain = () => ({ runs: runs.map((R) => { const G = (k) => R.pieces.filter((p) => p.gate && p.bays === k).map((p) => p.bay), w = G(2); return { p: R.points.flat().map((v) => Math.round(v * 1000) / 1000), c: R.closed ? 1 : 0, k: R.look, g: G(1), ...(w.length ? { w } : {}), o: [...R.off], ...(R.to.size ? { u: [...R.to].flat() } : {}), i: R.id, q: R.paid ? 1 : 0, ...(R.gone.size ? { b: [...R.gone] } : {}), ...(R.asked.length ? { a: R.asked } : {}) }; }), n: now ? runs.indexOf(now) : null, t: made });
  function open(s) {
    const known = new Set(fence.runs()), taken = new Set(), looks = fence.looks || {}; if (s && TIERS.some((t) => t.look === s.t)) made = s.t;
    for (const q of (s && Array.isArray(s.runs) ? s.runs : []).slice(0, REACH.runs)) {
      const R = one([]); if (!q || !Array.isArray(q.p)) continue; for (let i = 0; i + 1 < q.p.length && R.points.length < REACH.corners + 1; i += 2) if ([q.p[i], q.p[i + 1]].every((v) => Number.isFinite(v) && Math.abs(v) < 1e5)) R.points.push([q.p[i], q.p[i + 1]]); if (!R.points.length) continue;
      R.closed = !!q.c && R.points.length > 2; const list = (l) => (Array.isArray(l) ? l.filter((n) => Number.isInteger(n) && n >= 0) : []); R.off = new Set(list(q.o)); R.gone = new Set(list(q.b)); R.paid = !!q.q; if (Array.isArray(q.a)) R.asked = q.a.filter((t) => typeof t === 'string').slice(-REACH.asked); if (looks[q.k]) R.look = q.k; const base = known.has(q.i) && !taken.has(q.i) ? fence.run(q.i) : null, wide = list(q.w).map((n) => [n, 2]); let G = [...list(q.g).map((n) => [n, 1]), ...wide];
      // (the island's own is what stands: where the two do not agree the plan gives way)
      if (base && base.closed === R.closed && base.points.length === R.points.length && base.points.every((p, i) => same(p, R.points[i], 0.02))) {
        R.id = q.i; R.points = base.points.map((p) => [...p]); R.look = base.look; taken.add(q.i); G = base.pieces.filter((p) => p.gate).map((p) => [p.bay, p.bays]); if (Array.isArray(q.u)) for (let i = 0; i + 1 < q.u.length; i += 2) if (Number.isInteger(q.u[i]) && looks[q.u[i + 1]]) R.to.set(q.u[i], q.u[i + 1]);
        // (an old save's gate moved after building had begun was a run of its own, one piece long: it goes into its own run, as it stood)
        for (const e of Array.isArray(q.s) ? q.s : []) { if (!Array.isArray(e) || !known.has(e[1]) || taken.has(e[1]) || !base.pieces[e[0]]) continue; const o = fence.run(e[1]).pieces; if (o.length !== 1) continue; taken.add(e[1]); G = G.filter(([b]) => b !== e[0]); if (o[0].gate) G.push([e[0], 1]); fence.regate(R.id, G); const id = R.id + '.' + e[0]; if (o[0].built) { fence.takeDown([o[0].id]); fence.build([id], { secs: 0 }); if (o[0].open) fence.open(id); } fence.forget(e[1]); }
      } else if (R.id === null && !looks[q.k]) R.look = made;
      R.gates = G; runs.push(look(R)); if (s.n === runs.length - 1 && !R.id && !R.closed) now = R;
    }
    // (and what the island has that no plan speaks of: it is there, so it is yours to go on with, to take down, and to go through)
    for (const id of known) if (!taken.has(id)) { const b = fence.run(id), R = one(b.points.map((p) => [...p])); R.closed = b.closed; R.look = b.look; R.id = id; R.gates = b.pieces.filter((p) => p.gate).map((p) => [p.bay, p.bays]); if (b.pieces.some((p) => p.built)) runs.push(look(R)); else fence.forget(id); } gates(); said = '';
  }
  open(saved);
  return { runs, get now() { return now; }, get made() { return made; }, get said() { return said; }, choose, better: ends1(better), gateAt, get cursor() { return cursor; }, get ghost() { return ghost; }, look() { for (const R of runs) look(R); }, point, click: ends1(click), end: ends1(end), undo, clear, at, gate: ends1(gate), side, down: ends1(down), next, halted, here, after, build: ends1(build), cost, owes, need: () => need(ghost && now ? { pieces: [...now.pieces, ...ghost.pieces] } : null), light, plain, all,
    // (leaving the view from above: a line of one post is nothing)
    // (planning is shut: the line being drawn ends where its last post is; a click on that post goes on from it)
    leave() { cursor = ghost = fresh = wiped = null; const R = now; if (!R) return; if (R.points.length < 2) { drop(R); return; } now = null; while (R.points.length > 1 && !gates()) { R.points.pop(); look(R); } }, get canUndo() { return !!wiped || !!now || runs.some((R) => !R.id); }, get canClear() { return canClear(); }, get any() { return runs.length > 0; } };
}
export { BAY };
