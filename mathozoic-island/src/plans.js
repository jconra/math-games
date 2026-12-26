// THE PLAN OF YOUR FENCES: the lines you have drawn, which bay of each is its gate, what is built of them, what the rest takes, and what comes next. Plain sums over
// the island's own fences (isle.fence, labs/dino/fencing.js), no page (tests/plans.test.mjs). base.js shows it from above, build.js on foot.
//   const P = makePlans({ fence, lab, near, saved })      fence: isle.fence; lab: { x, z, r, door: [x, z] }; near(): [x, z] where you are; saved: P.plain() of another day
//   A RUN  { points: [[x, z], ...], closed, gates: [n], off: Set of the pieces no longer wanted, id: the island's run once something of it stands, else null, swaps: Map n -> another run
//          of the island's, one piece long, where a bay became a gate (or a gate a bay) after building had begun; pieces: what the island says of each, with `cost` }
//   P.runs, P.now (the run being drawn, or null)
//   from above:  P.point(p), P.click(p, { touch }) -> what it did: 'post' | 'ring' | 'end' | null        P.undo(), P.clear(), P.canUndo, P.canClear
//                P.gate(run, n) -> true: that bay is the gate now        P.down(run, n) -> { logs, pieces, at }: the built side that piece is in comes down
//                P.at(p, built) -> { run, piece }: the piece under the pointer
//   on foot:     P.next(at) -> { run, piece } the nearest piece that can go up        P.after({ run, piece }) the one after it, along the line        P.build(run, n)
//   P.look(), P.need(), P.light(), P.plain()
// WHAT A FENCE TAKES is the Hologram UI Lab's own sum (labs/holo-ui/logic.js fence: a log makes two posts, or three rails), over all of a run that stands: so a piece costs what
// that sum goes up by when it is added, building it all takes to the log what the plan said, and taking it down gives the same back.
// A RING NEVER CLOSES WITHOUT A GATE: after every change the ground is looked over (pens.js pockets), and ground that nobody could walk out of gets a gate in the bay nearest to
// the lab's door. A gate drawn is a way through whether it stands yet or not, so nothing built from such a plan can shut anybody in.
import { sides, long, postsAlong, BAY } from '../../labs/holo-ui/logic.js?v=7';
import { pockets, gateFor, GATE_LEAST } from './pens.js?v=1';

export const MAKES = { posts: 2, rails: 3, bay: 3 };          // (of a log; and the rails of one bay: logic.js fence, held together by a test)
export const REACH = { first: 0.7, touch: 1.1, post: 0.7, least: 0.3, corners: 40, runs: 24, wall: [11, 14.5], on: 1.1 };      // (metres: how near the first post closes a ring, by touch; how near another post is taken; the shortest side; where round the lab's middle a post goes to its wall; how near a bay the pointer is on it)
const same = (p, q, d = 0.05) => Math.hypot(p[0] - q[0], p[1] - q[1]) < d, flat = (p) => [p[0], p[p.length - 1]];
export function used(pieces, has) { const posts = new Set(); let n = 0; for (const p of pieces) if (has(p)) { n++; posts.add(p.pa); posts.add(p.pb); } const rails = n * MAKES.bay; return { posts: posts.size, rails, logs: Math.ceil(posts.size / MAKES.posts + rails / MAKES.rails - 1e-9), pieces: n }; }

export function makePlans({ fence, lab = null, near = () => [0, 0], saved = null }) {
  const runs = []; let now = null, cursor = null; const one = (points = []) => ({ points, closed: false, gates: [], off: new Set(), id: null, swaps: new Map(), paid: false, pieces: [] });

  // ── what the island says of it ──
  const planOf = (R) => ({ points: R.points, closed: R.closed, gates: R.gates });
  function look(R) {
    if (R.points.length < 2) { R.pieces = []; return R; } const base = R.id ? fence.run(R.id) : null, L = (base || fence.plan(planOf(R))).pieces, n = L.length, ring = R.closed && R.points.length > 2 && n > 2;
    R.pieces = L.map((p, i) => { const s = R.swaps.get(i), q = s ? fence.run(s).pieces[0] : p; return { n: i, id: q.id, a: flat(q.a), b: flat(q.b), pa: i, pb: ring && i === n - 1 ? 0 : i + 1, gate: q.gate, built: q.built, open: q.open, ok: q.ok || q.built, why: q.why, ids: q.ids, off: !q.built && R.off.has(i) }; }); return R;
  }
  const wanted = (p) => !p.off, built = (p) => p.built, left = (p) => !p.built && !p.off;
  const cost = (R, n) => used(R.pieces, (p) => p.built || p.n === n).logs - used(R.pieces, built).logs;

  // ── a gate for every ring ──
  const all = () => runs.flatMap((R) => R.pieces.filter(wanted).map((p) => ({ ...p, R })));
  function gates() {
    for (let i = 0; i < 8; i++) {
      const L = all(), out = pockets({ walls: L.filter((p) => !p.gate).map((p) => [p.a, p.b]), gates: L.filter((p) => p.gate).map((p) => [p.a, p.b]), lab: lab && { x: lab.x, z: lab.z, r: lab.r } }); if (!out.length) return true;
      const by = lab && lab.door ? lab.door : near(), p = out.map((k) => gateFor(k, L.filter((q) => !q.gate && !q.built), by)).find(Boolean); if (!p) return false; turn(p.R, p.n, true);
    } return false;
  }
  // (a bay made a gate, or a gate a bay. Nothing of the run stands yet: the line is only drawn anew. Else the island's run stays as it was laid, and that one piece is another run of its own)
  function turn(R, n, on) {
    if (!R.id) { R.gates = R.gates.filter((g) => g !== n); if (on) R.gates.push(n); look(R); return; }
    const p = R.pieces[n]; if (p.gate === on) return; const was = R.swaps.get(n); R.swaps.delete(n); if (was) fence.forget(was); const base = fence.run(R.id).pieces[n]; if (base.gate !== on) { const id = fence.lay({ points: [p.a, p.b], gates: on ? [0] : [] }); if (id) R.swaps.set(n, id); } look(R);
  }

  // ── drawing ──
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
  function click(p, { touch = false } = {}) {
    cursor = null; const A = aim(p, touch); if (!A.p) return null;
    if (!now) {
      // (at the open end of a line nothing of which stands yet: it goes on from there)
      const R = A.joins; if (R && !R.id && !R.closed && !R.off.size) { const P = R.points; if (same(P[0], A.p)) { P.reverse(); R.gates = []; } if (same(P[P.length - 1], A.p)) { now = R; look(R); return 'post'; } }
      if (runs.length >= REACH.runs) return null; now = one([A.p]); runs.push(now); return 'post';
    }
    const R = now, P = R.points; if (A.last) { if (P.length < 2) return null; now = null; return 'end'; }          // (the first post clicked twice is still the first post)
    if (A.first) { R.closed = true; look(R); if (!gates()) { R.closed = false; look(R); return null; } now = null; return 'ring'; }
    if (same(A.p, P[P.length - 1], REACH.least) || P.length >= REACH.corners) return null; P.push(A.p); look(R); if (!A.wall && !A.joins) return 'post';
    const n = R.gates.length; if (!gates()) { P.pop(); look(R); return null; } now = null; return R.gates.length > n || runs.some((q) => q !== R && q.gates.length) ? 'ring' : 'end';
  }
  function undo() {
    cursor = null; const R = now || runs.filter((r) => !r.id).pop(); if (!R) return false; if (!now) { now = R; if (R.closed) { R.closed = false; R.gates = []; look(R); return true; } } R.points.pop(); R.gates = []; if (R.points.length) { look(R); if (R.points.length > 1) gates(); } else drop(R); return true;
  }
  function clear() { cursor = null; for (const R of [...runs]) if (!R.id) drop(R); else for (const p of R.pieces) if (!p.built) R.off.add(p.n); now = null; for (const R of runs) look(R); }

  // ── the tools ──
  function at(p, want = () => true) { let best = null, least = REACH.on; for (const R of runs) for (const q of R.pieces) { if (q.off || !want(q)) continue; const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((p[0] - q.a[0]) * ex + (p[1] - q.a[1]) * ez) / l)), d = Math.hypot(p[0] - q.a[0] - ex * t, p[1] - q.a[1] - ez * t); if (d < least) { least = d; best = { run: R, piece: q }; } } return best; }
  // that bay is the gate: the one drawn before goes back to a bay, unless it stands already
  function gate(R, n) { const p = R.pieces[n]; if (!p || p.off || p.gate || p.built || long([p.a, p.b]) < GATE_LEAST) return false; const was = R.pieces.filter((q) => q.gate && !q.built).map((q) => q.n); for (const q of was) turn(R, q, false); turn(R, n, true); if (gates()) return true; turn(R, n, false); for (const q of was) turn(R, q, true); gates(); return false; }
  // (which pieces are of the same side, corner to corner)
  function side(R, n) { const S = sides(R.points, R.closed).filter((s) => long(s) >= 0.05); let k = 0; for (const s of S) { const m = postsAlong(s).length - 1; if (n < k + m) return Array.from({ length: m }, (_, i) => k + i); k += m; } return [n]; }
  function down(R, n) {
    const L = side(R, n).map((i) => R.pieces[i]).filter(built); if (!L.length) return { logs: 0, pieces: [], at: [] }; const was = used(R.pieces, built).logs; fence.takeDown(L.map((p) => p.id)); look(R); const logs = was - used(R.pieces, built).logs; R.paid = false;
    if (!R.pieces.some(built)) { R.gates = R.pieces.filter((p) => p.gate).map((p) => p.n); fence.forget(R.id); for (const id of R.swaps.values()) fence.forget(id); R.id = null; R.swaps.clear(); look(R); } return { logs, pieces: L.map((p) => p.n), at: L.map((p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2]) };
  }

  // ── on foot ──
  const far = (q, [x, z]) => { const ex = q.b[0] - q.a[0], ez = q.b[1] - q.a[1], l = ex * ex + ez * ez || 1, t = Math.max(0, Math.min(1, ((x - q.a[0]) * ex + (z - q.a[1]) * ez) / l)); return Math.hypot(x - q.a[0] - ex * t, z - q.a[1] - ez * t); };
  // the nearest piece still to build, one that can stand if there is one in reach: { run, piece, far }
  function next(p, reach = 2.4) { let best = null, least = Infinity; for (const R of runs) if (R !== now || R.points.length > 1) for (const q of R.pieces) if (left(q)) { const d = far(q, p); if (d > reach) continue; const w = d + (q.ok ? 0 : 10); if (w < least) { least = w; best = { run: R, piece: q, far: d }; } } return best; }
  // and the one after it: on along the line the way it goes, then back past where it began. dir: the way it is going (1 or -1), from: the number it began at
  function after({ run: R, piece, dir, from }) {
    const n = R.pieces.length, ring = R.pieces.length > 2 && R.pieces[n - 1].pb === 0, step = (i, d) => { const k = i + d; return ring ? (k + n) % n : k < 0 || k >= n ? -1 : k; }, ready = (i) => i >= 0 && left(R.pieces[i]) && R.pieces[i].ok;
    // (past pieces that stand already, but never over a gap: what is there cannot stand yet, and the line stops at it)
    const go = (i, d) => { for (let k = 0; k < n; k++) { i = step(i, d); if (i < 0) return -1; if (ready(i)) return i; if (!R.pieces[i].built) return -1; } return -1; };
    let i = go(piece.n, dir); if (i >= 0) return { run: R, piece: R.pieces[i], dir, from }; i = go(from, -dir); return i >= 0 ? { run: R, piece: R.pieces[i], dir: -dir, from: piece.n } : null;
  }
  function build(R, n) { if (!R.pieces[n] || !left(R.pieces[n]) || !R.pieces[n].ok) return false; if (!R.id) { R.id = fence.lay(planOf(R)); if (now === R) now = null; look(R); } const ok = fence.build([R.pieces[n].id]).length > 0; look(R); return ok; }

  // ── the sums ── everything planned, and of it what stands and what is still light
  function need(more = null) {
    const S = { length: 0, posts: 0, rails: 0, logs: 0, pieces: 0, built: { posts: 0, rails: 0, logs: 0, pieces: 0 }, left: { posts: 0, rails: 0, logs: 0, pieces: 0 }, barred: [] };
    for (const R of runs) { const P = R === now && more ? more : R, a = used(P.pieces, wanted), b = used(P.pieces, built); S.length += P.pieces.filter(wanted).reduce((s, p) => s + long([p.a, p.b]), 0); for (const k of ['posts', 'rails', 'logs', 'pieces']) { S[k] += a[k]; S.built[k] += b[k]; S.left[k] += a[k] - b[k]; } for (const p of P.pieces) if (left(p) && !p.ok) S.barred.push(p); }
    S.length = Math.round(S.length * 100) / 100; return S;
  }
  // what is to be seen of it in light (labs/holo-ui/plan.js light()): shades: { plan, next, barred, lit }. hot: { run, ns } the pieces the pointer is on
  let ghost = null; function point(p, touch = false) { cursor = p && now ? aim(p, touch) : p ? { ...aim(p, touch) } : null; if (cursor && !cursor.p) cursor = null; ghost = null; if (cursor && now && !cursor.last && now.points.length && long([now.points[now.points.length - 1], cursor.p]) >= REACH.least) { const s = [now.points[now.points.length - 1], cursor.p], q = fence.plan({ points: s }).pieces, m = now.pieces.length; ghost = { side: s, pieces: q.map((o, i) => ({ n: m + i, a: flat(o.a), b: flat(o.b), pa: m + i, pb: cursor.first && i === q.length - 1 ? 0 : m + i + 1, gate: false, built: false, ok: o.ok, why: o.why, ids: o.ids, off: false })) }; } return cursor; }
  function light(shade, hot = null) {
    const posts = [], bays = [], corners = [], S = [], stands = new Set(), key = (p) => p[0].toFixed(2) + ',' + p[1].toFixed(2); for (const R of runs) for (const p of R.pieces) if (p.built) { stands.add(key(p.a)); stands.add(key(p.b)); }
    const show = (p, k) => { for (const q of [p.a, p.b]) if (!stands.has(key(q))) posts.push([q[0], q[1], k]); bays.push([p.a, p.b, k, p.gate]); };
    for (const R of runs) {
      const lit = (p) => hot && hot.run === R && hot.ns.includes(p.n); for (const p of R.pieces) if (left(p)) show(p, lit(p) ? shade.lit : p.ok ? shade.plan : shade.barred); else if (p.built && lit(p)) bays.push([p.a, p.b, shade.lit, p.gate]);
      if (R.points.length < 2) { const p = R.points[0]; if (!stands.has(key(p))) posts.push([p[0], p[1], shade.plan]); corners.push(p); }
      let k = 0; for (const s of sides(R.points, R.closed)) { if (long(s) < 0.05) continue; const m = postsAlong(s).length - 1, L = R.pieces.slice(k, k + m); k += m; if (!L.some(wanted)) continue; S.push(s); if (L.some(left)) corners.push(...s); }
    }
    if (ghost && cursor) { for (const p of ghost.pieces) show(p, p.ok ? shade.next : shade.barred); S.push(ghost.side); corners.push(cursor.p); } else if (cursor) { posts.push([cursor.p[0], cursor.p[1], shade.next]); corners.push(cursor.p); }
    return { posts, bays, corners, sides: S };
  }

  // ── kept ── [{ p: points flat, c: closed, g: gates, o: pieces off, i: the island's run, s: [[n, its other run], ...], q: its question is answered }], n: which is being drawn
  const plain = () => ({ runs: runs.map((R) => ({ p: R.points.flat().map((v) => Math.round(v * 1000) / 1000), c: R.closed ? 1 : 0, g: R.pieces.filter((p) => p.gate).map((p) => p.n), o: [...R.off], i: R.id, s: [...R.swaps], q: R.paid ? 1 : 0 })), n: now ? runs.indexOf(now) : null });
  function open(s) {
    const known = new Set(fence.runs()), taken = new Set();
    for (const q of (s && Array.isArray(s.runs) ? s.runs : []).slice(0, REACH.runs)) {
      const R = one([]); if (!q || !Array.isArray(q.p)) continue; for (let i = 0; i + 1 < q.p.length && R.points.length < REACH.corners + 1; i += 2) if ([q.p[i], q.p[i + 1]].every((v) => Number.isFinite(v) && Math.abs(v) < 1e5)) R.points.push([q.p[i], q.p[i + 1]]); if (!R.points.length) continue;
      R.closed = !!q.c && R.points.length > 2; const list = (l) => (Array.isArray(l) ? l.filter((n) => Number.isInteger(n) && n >= 0) : []); R.off = new Set(list(q.o)); R.paid = !!q.q; const base = known.has(q.i) && !taken.has(q.i) ? fence.run(q.i) : null;
      // (the island's own is what stands: where the two do not agree the plan gives way)
      if (base && base.closed === R.closed && base.points.length === R.points.length && base.points.every((p, i) => same(p, R.points[i], 0.02))) { R.id = q.i; R.points = base.points.map((p) => [...p]); taken.add(q.i); for (const e of Array.isArray(q.s) ? q.s : []) if (Array.isArray(e) && known.has(e[1]) && !taken.has(e[1]) && base.pieces[e[0]] && fence.run(e[1]).pieces.length === 1) { R.swaps.set(e[0], e[1]); taken.add(e[1]); } } else R.gates = list(q.g);
      runs.push(look(R)); if (s.n === runs.length - 1 && !R.id && !R.closed) now = R;
    }
    // (and what the island has that no plan speaks of: it is there, so it is yours to go on with, to take down, and to go through)
    for (const id of known) if (!taken.has(id)) { const b = fence.run(id), R = one(b.points.map((p) => [...p])); R.closed = b.closed; R.id = id; if (b.pieces.some((p) => p.built)) runs.push(look(R)); else fence.forget(id); } gates();
  }
  open(saved);
  return { runs, get now() { return now; }, get cursor() { return cursor; }, get ghost() { return ghost; }, look() { for (const R of runs) look(R); }, point, click, undo, clear, at, gate, side, down, next, after, build, cost, need: () => need(ghost && now ? { pieces: [...now.pieces, ...ghost.pieces] } : null), light, plain, all,
    // (leaving the view from above: a line of one post is nothing)
    // (planning is shut: the line being drawn ends where its last post is; a click on that post goes on from it)
    leave() { cursor = ghost = null; const R = now; if (!R) return; if (R.points.length < 2) { drop(R); return; } now = null; while (R.points.length > 1 && !gates()) { R.points.pop(); look(R); } }, get canUndo() { return !!now || runs.some((R) => !R.id); }, get canClear() { return runs.some((R) => R.pieces.some(left) || R.points.length < 2); }, get any() { return runs.length > 0; } };
}
export { BAY };
