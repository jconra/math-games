// A WOOD FENCE ON THE ISLAND, the plain sums (Mathozoic Island, slice 3): which pieces a line of points makes, whether each can stand where it is, which
// are built, which gates are open, and all of it saved. No page, no three.js (tests/fence.test.mjs). What draws it: fencework.js. What keeps the
// simulation's animals out: labs/ecosystem-rt/fence.js. A page asks through island.js: isle.fence.
//
//   A RUN      { points: [[x, z], ...], closed, gates: [piece number, ...], look }: the very points the plan in light is drawn from
//              (labs/holo-ui/plan.js), and its posts stand where that light's do, for both ask the same sums (labs/holo-ui/logic.js sides, postsAlong)
//   A PIECE    what stands from one post to the next, with the posts at its two ends: { n, id: 'f1.12', a: [x, z], b: [x, z], gate, built, open }.
//              n counts along the run from its first point; the number in its id is its first bay's, which stays when a gate is moved. A post between two pieces is there as soon as either is
//   A BAY      2 m of the line at most, from one post's place to the next: what a piece is, but for A WIDE GATE, which is one piece over two of them ({ bay: its first, bays: 2 }), with no
//              post in the middle: two leaves, each hung on its own post, that meet there. In `gates` a number is a gate one bay wide (all there were at first, and every old save's),
//              [n, 2] a wide one that begins at bay n; where the side ends before its second bay it is a small one
//   LOOKS      what a run is made of. Everything else here only reads a look's tier and its two sizes: a new wall is one more line. A run has one look, and a piece of it may have another
//              (lookOf): a wall of logs is made one of stones a piece at a time, where it stands (remake)
//
//   piecesOf(run)            { posts, pieces } of a run                        canStand(piece, ground)   { ok, why, ids }
//   makeFences({ saved })    the store: lay, forget, build, takeDown, hurt, swing, runs, piece, solids, saved
import { sides, postsAlong, long } from '../holo-ui/logic.js?v=9';

// THE STAND-INS of this slice that are the game's maker's to settle, each in this one place:
//   LOOK: which fence a run is made of when nobody says. DECIDED 2026-12-26 ("B: whole logs side by side, cut to points: nobody sees over it, not even you"). A fence of rails that stands
//   in an old save stays one: every save says what its runs are made of. tall: how high each stands, metres (rails: the plan in light's own posts); half: half its thickness;
//   gate: what its gate's leaves are made of, where that is not the wall itself
export const LOOK = 'palisade';
export const LOOKS = {
  rails: { tier: 'wood', name: 'Posts and three rails', tall: 1.25, half: 0.12 },
  palisade: { tier: 'wood', name: 'Pointed logs', tall: 2.3, half: 0.16 },
  wattle: { tier: 'wood', name: 'Woven branches', tall: 1.5, half: 0.09 },
  stone: { tier: 'stone', name: 'Big stones', tall: 2.0, half: 0.36, post: 0.27, gate: 'palisade' },
  iron: { tier: 'metal', name: 'Iron posts and bars', tall: 2.2, half: 0.08, post: 0.085, seen: true },          // (seen: you see out between its bars, and so does the view behind you)
};
export const lookOf = (p) => p.look || p.run.look;
//   STRONG: how much a piece can take before it gives way, by what it is made of (a gate by what its leaves are made of). What claws, weight and rams have taken of it is its `hurt`; mended, it has it back; never from use or
//   from time. DECIDED 2026-12-28 ("I think the fence sections should have a health, so if they get attacked too much and not repaired then they can fail."). STAND-IN: the three numbers: a piece of logs is three logs, ten for
//   each, as three big stones are forty each and two iron bars seventy-five; what a blow takes is the page's (mathozoic-island/src/rules_danger.js `wear`, with the nights it was reckoned by)
export const STRONG = { wood: 30, stone: 120, metal: 150 };
export const strongOf = (p) => { const l = LOOKS[lookOf(p)]; return STRONG[(p.gate && l.gate ? LOOKS[l.gate] : l).tier]; };
//   LOGS: when a piece of a wall of logs goes up: its first log, the last, its pole, the rope round that, seconds after the piece was asked for (a log is down `lands` after its own moment); how thick
//   one is, metres; and how many stand in a piece so long: the stout one at its first end and those up to the next. Nine in 2 metres: three logs, each cut in three (mathozoic-island/src/
//   rules_things.js FENCES; its tests hold the two together)
export const LOGS = { first: 0.04, last: 0.86, pole: 1.0, rope: 1.12, lands: 0.3, thick: 0.215, stout: 0.141 };
//   COURSES: a wall of stones goes up a course at a time, from the ground: how many, when each comes (seconds after the piece was asked for), and how long till it lies
export const COURSES = { n: 4, lands: 0.28, at: (i) => 0.04 + 0.27 * i };
export const logsIn = (l) => 1 + Math.max(1, Math.round((l - 2 * LOGS.stout) / LOGS.thick));
//   (the plan in light: how high its posts and its three rails are, labs/holo-ui/plan.js UP and RAILS. A fence as high has its rails just there. The top rail goes up with the posts,
//   and a taller fence has more rails under it, no further apart than the plan's, so nobody steps through a tall one either)
export const LIGHT = { tall: 1.25, rails: [0.35, 0.75, 1.12] };
export function railsFor(tall) {
  const k = tall / LIGHT.tall, [low, , top] = LIGHT.rails, gap = (top - low) / 2, n = Math.max(3, 1 + Math.ceil((top * k - low) / gap - 0.35)); if (n === 3) return LIGHT.rails.map((h) => h * k);
  return Array.from({ length: n }, (_, i) => low + (top * k - low) * i / (n - 1));
}
//   GATE: DECIDED 2026-12-26 ("B: two pieces wide: a Triceratops can walk through"): how many bays a new gate takes, and the least it may be from post to post for that, metres (the biggest
//   animals are 2.5 m wide to the way-finder, labs/ecosystem-rt/world.js CLS); wide: how far a leaf swings, radians; secs: about how long that takes
export const GATE = { post: 0.13, stout: 0.17, leaf: 0.05, wide: 1.62, secs: 1.1, bays: 2, least: 3 };
export const postOf = (p) => LOOKS[lookOf(p)]?.post || (p.bays > 1 ? GATE.stout : GATE.post);          // (how thick its two posts are, to a side: a wide one's carry more)
//   GROUND: where a piece cannot stand: water over the knee; ground that rises more than this for each metre along (a cliff: steeper than a person
//   climbs, mathozoic-island/src/stops.js OUT.steep); how near the lab's wall its middle line may come, however thick it is (a wall of stones ends IN that wall); and how far clear of a trunk or a boulder its middle line must be, on top of its own half thickness
export const GROUND = { knee: 0.5, steep: 1.15, clear: 0.05, lab: 0.15 };

const same = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.05;
export function piecesOf({ points = [], closed = false, gates = [] } = {}) {
  const posts = [], pieces = [], G = new Map((gates || []).map((g) => (Array.isArray(g) ? g : [g, 1]))); let bay = 0;
  for (const side of sides(points, closed)) {
    if (long(side) < 0.05) continue; const P = postsAlong(side), m = P.length - 1; if (!posts.length) posts.push(P[0]);
    for (let i = 0; i < m;) { const w = G.get(bay), bays = w > 1 && i + 2 <= m ? 2 : 1, a = posts.length - 1; posts.push(P[i + bays]); pieces.push({ n: pieces.length, bay, bays, pa: a, pb: a + 1, gate: w !== undefined }); i += bays; bay += bays; }
  }
  if (closed && points.length > 2 && pieces.length > 2 && same(posts[posts.length - 1], posts[0])) { posts.pop(); pieces[pieces.length - 1].pb = 0; }
  for (const p of pieces) { p.a = posts[p.pa]; p.b = posts[p.pb]; } return { posts, pieces };
}

// how near the line a-b comes to (x, z)
export function offLine(a, b, x, z) { const ex = b[0] - a[0], ez = b[1] - a[1], l = ex * ex + ez * ez, t = l > 1e-9 ? Math.max(0, Math.min(1, ((x - a[0]) * ex + (z - a[1]) * ez) / l)) : 0; return Math.hypot(x - a[0] - ex * t, z - a[1] - ez * t); }
// CAN IT STAND THERE? land: { heightAt(x, z), depthAt(x, z), around(x, z, r) -> { trunks, boulders, stumps } (lists of { id, x, z, r }), lab: { x, z, r } or null, half: how
// far the land goes from its middle }. -> { ok, why: ['water', 'cliff', 'tree', 'boulder', 'building', 'lab', 'edge'] (those that hold), ids: what stands in the way, as isle.near gives it,
// stumps: the ids of those it would stand over, which stop it from nothing }
export function canStand({ a, b }, land, look = LOOK) {
  const why = [], ids = [], stumps = [], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(l / 0.5)), half = (LOOKS[look] || LOOKS[LOOK]).half + GROUND.clear, at = (i) => [a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n], add = (w) => { if (!why.includes(w)) why.push(w); };
  let was = null; for (let i = 0; i <= n; i++) {
    const [x, z] = at(i); if (Math.max(Math.abs(x), Math.abs(z)) > land.half) return { ok: false, why: ['edge'], ids: [], stumps };
    if (land.depthAt(x, z) > GROUND.knee) add('water'); const h = land.heightAt(x, z);
    if (was !== null && Math.abs(h - was) > GROUND.steep * l / n) add('cliff'); was = h;
  }
  const { trunks = [], boulders = [], stumps: S = [], built = [] } = land.around((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, l / 2 + 1), off = (t) => offLine(a, b, t.x, t.z) < t.r + half;
  for (const [w, list] of [['tree', trunks], ['boulder', boulders]]) for (const t of list) if (off(t)) { add(w); if (t.id != null && !ids.includes(t.id)) ids.push(t.id); }
  // (what is built there: rounded bars, footprint.js)
  for (const t of built) { const hx = Math.sin(t.heading || 0) * (t.half || 0), hz = Math.cos(t.heading || 0) * (t.half || 0), m = Math.max(1, Math.ceil((t.half || 0) / 0.2)); for (let i = -m; i <= m; i++) if (offLine(a, b, t.x + hx * i / m, t.z + hz * i / m) < t.r + half) { add('building'); break; } }
  for (const t of S) if (off(t)) stumps.push(t.id); if (land.lab && offLine(a, b, land.lab.x, land.lab.z) < land.lab.r + GROUND.lab) add('lab');
  return { ok: !why.length, why, ids, stumps };
}

// ---- the store ----
const sound = (r) => r && Array.isArray(r.points) && r.points.length >= 2 && r.points.length <= 400 && r.points.every((p) => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]) && Math.abs(p[0]) < 1e5 && Math.abs(p[1]) < 1e5);
// (which of n pieces, as [from, how many, from, how many, ...])
const spans = (L) => { const out = []; for (const n of [...L].sort((a, b) => a - b)) { const k = out.length; if (k && out[k - 2] + out[k - 1] === n) out[k - 1]++; else out.push(n, 1); } return out; };
export function makeFences({ saved = null } = {}) {
  const runs = new Map(), byId = new Map(); let next = 1;
  function lay({ points, closed = false, gates = [], look = LOOK }, no = next) {
    if (!sound({ points })) return null; if (!LOOKS[look]) look = LOOK; const P = points.map((p) => [p[0], p[1]]), { posts, pieces } = piecesOf({ points: P, closed: !!closed, gates }); if (!pieces.length) return null;
    const run = { id: 'f' + no, no, points: P, closed: !!closed, look, posts, pieces }; next = Math.max(next, no + 1); runs.set(run.id, run);
    for (const p of pieces) fresh(run, p); return run;
  }
  const fresh = (run, p) => { p.id = run.id + '.' + p.bay; p.run = run; p.look = null; p.built = false; p.open = 0; p.hurt = 0; byId.set(p.id, p); return p; };
  const S = {
    runs, piece: (id) => byId.get(id) || null, lay,
    // (a run nothing of which stands any more, or yet)
    forget(id) { const r = runs.get(id); if (!r || r.pieces.some((p) => p.built)) return false; for (const p of r.pieces) byId.delete(p.id); runs.delete(id); return true; },
    build: (ids) => ids.map(S.piece).filter((p) => p && !p.built && (p.built = true)),
    takeDown: (ids) => ids.map(S.piece).filter((p) => p && p.built && !(p.built = false)).map((p) => { p.open = 0; p.hurt = 0; return p; }),
    // (so much is taken of a piece that stands, or given back where n is under 0: the piece, if that changed anything. At STRONG nothing is left of it: whether it falls then is the page's)
    hurt(id, n) { const p = S.piece(id); if (!p || !p.built) return null; const v = Math.max(0, Math.min(strongOf(p), p.hurt + n)); if (v === p.hurt) return null; p.hurt = v; return p; },
    // THE GATES OF A RUN MOVED after some of it stands: every piece that is the same bays and the same kind stays the very piece it was; the others are new, and must not have stood
    regate(id, gates) {
      const run = runs.get(id); if (!run) return false; const was = new Map(run.pieces.map((p) => [p.bay, p])), { posts, pieces } = piecesOf({ points: run.points, closed: run.closed, gates }), same = (p) => { const o = was.get(p.bay); return o && o.bays === p.bays && o.gate === p.gate ? o : null; }, kept = new Set(pieces.map(same).filter(Boolean)); if (run.pieces.some((p) => p.built && !kept.has(p))) return false;
      const look = (p) => was.get(p.bay)?.look || null; for (const p of run.pieces) if (!kept.has(p)) byId.delete(p.id); run.posts = posts; run.pieces = pieces.map((p) => { const o = same(p); if (o) return Object.assign(o, p); const l = look(p); return Object.assign(fresh(run, p), { look: l }); }); return true;
    },
    // (these pieces are made of something else from now on, whether they stand or not: -> those that were not already)
    remake: (ids, look) => (LOOKS[look] ? [...new Set(ids)].map(S.piece).filter((p) => p && lookOf(p) !== look).map((p) => { p.look = look === p.run.look ? null : look; p.hurt = 0; return p; }) : []),
    // (open: 0 shut, 1 swung to the one side, -1 to the other: +1 is to the right of someone who looks along the run from its first point)
    swing(id, open) { const p = S.piece(id); open = Math.sign(open) || 0; if (!p || !p.gate || !p.built || p.open === open) return null; p.open = open; return p; },
    // a run saved: its points, its look, its gates (g: those one bay wide; w: the wide ones, by their first bay), what of it is built, which gates stand open and to which side, and the
    // pieces of another look, look by look (l), and what is taken of those that are hurt (h: which, how much, ...; a save from before has none of it, and all its pieces are whole). (Plain data; a hundred metres is about 100 letters)
    saved: () => [...runs.values()].map((r) => { const wide = r.pieces.filter((p) => p.gate && p.bays > 1).map((p) => p.bay), other = {}; for (const p of r.pieces) if (p.look) (other[p.look] ||= []).push(p.bay); for (const k in other) other[k] = spans(other[k]);
      return { n: r.no, p: r.points.flat(), c: r.closed ? 1 : 0, k: r.look, g: r.pieces.filter((p) => p.gate && p.bays === 1).map((p) => p.bay), ...(wide.length ? { w: wide } : {}), b: spans(r.pieces.filter((p) => p.built).map((p) => p.bay)), o: r.pieces.filter((p) => p.open).flatMap((p) => [p.bay, p.open]), ...(Object.keys(other).length ? { l: other } : {}), ...(r.pieces.some((p) => p.built && p.hurt) ? { h: r.pieces.filter((p) => p.built && p.hurt).flatMap((p) => [p.bay, p.hurt]) } : {}) }; }),
  };
  // (what was saved, whatever it is: a save from before there were fences has nothing, and what makes no sense is left out)
  if (Array.isArray(saved)) for (const s of saved) {
    if (!s || !Number.isInteger(s.n) || s.n < 1 || runs.has('f' + s.n) || !Array.isArray(s.p)) continue; const pts = []; for (let i = 0; i + 1 < s.p.length; i += 2) pts.push([s.p[i], s.p[i + 1]]);
    const r = lay({ points: pts, closed: !!s.c, gates: [...(Array.isArray(s.g) ? s.g : []), ...(Array.isArray(s.w) ? s.w.map((n) => [n, 2]) : [])], look: s.k }, s.n); if (!r) continue; const at = new Map(r.pieces.map((p) => [p.bay, p])), most = r.pieces.at(-1).bay + 1, each = (L, f) => { if (Array.isArray(L)) for (let i = 0; i + 1 < L.length; i += 2) for (let n = L[i]; n < Math.min(L[i] + L[i + 1], most); n++) if (at.has(n)) f(at.get(n)); };
    each(s.b, (p) => { p.built = true; }); if (s.l && typeof s.l === 'object') for (const k in s.l) if (LOOKS[k] && k !== r.look) each(s.l[k], (p) => { p.look = k; });
    if (Array.isArray(s.o)) for (let i = 0; i + 1 < s.o.length; i += 2) { const p = at.get(s.o[i]); if (p && p.gate && p.built) p.open = Math.sign(s.o[i + 1]) || 0; }
    if (Array.isArray(s.h)) for (let i = 0; i + 1 < s.h.length; i += 2) { const p = at.get(s.h[i]), n = Math.round(s.h[i + 1]); if (p && p.built && n > 0) p.hurt = Math.min(strongOf(p) - 1, n); }
  }
  return S;
}

// ---- what of a built piece is solid ----
// a gate's leaf hangs on its first post (a) and shuts on its second; a wide one's second leaf hangs on that, and the two meet in the middle. Where they are when they have swung `turn` radians (to the
// one side, or under 0 the other): [[the post it hangs on, its free end], ...]
export function leavesOf({ a, b, bays = 1 }, turn) {
  const k = bays > 1 ? 0.5 : 1, dx = (b[0] - a[0]) * k, dz = (b[1] - a[1]) * k, c = Math.cos(turn), s = Math.sin(turn), out = [[a, [a[0] + dx * c - dz * s, a[1] + dx * s + dz * c]]]; if (bays > 1) out.push([b, [b[0] - dx * c - dz * s, b[1] + dx * s - dz * c]]); return out;
}
export const leafEnd = (p, turn) => leavesOf(p, turn)[0][1];
export const turnOf = (p) => p.open * GATE.wide;
// for the simulation (labs/ecosystem-rt/fence.js): [id, ax, az, bx, bz, half thickness, an open gate's way through]
export function solids(p, turn = turnOf(p)) {
  const [ax, az] = p.a, [bx, bz] = p.b, h = LOOKS[lookOf(p)].half; if (!p.gate || !p.open) return [[p.id, ax, az, bx, bz, p.gate ? postOf(p) : h, false]];
  return [[p.id + 'a', ax, az, ax, az, postOf(p), false], [p.id + 'b', bx, bz, bx, bz, postOf(p), false], ...leavesOf(p, turn).map(([q, e], i) => [p.id + (i ? 'm' : 'l'), ...q, ...e, GATE.leaf, false]), [p.id, ax, az, bx, bz, 0, true]];
}
// for someone on foot (walk.js things): rounded bars, with the height of their tops. ground(x, z): the ground's height. wall: nobody sees over it, and so neither does the view behind you (it stays on your
// side of it: mathozoic-island/src/behind.js pastFence)
const SIGHT = 1.6;
export function bars(p, ground, turn = turnOf(p)) {
  const L = LOOKS[lookOf(p)], wall = L.tall > SIGHT && !L.seen, bar = (a, b, r, more) => { const dx = b[0] - a[0], dz = b[1] - a[1], half = Math.hypot(dx, dz) / 2; return { id: p.id, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, r, heading: Math.atan2(dx, dz), half, top: Math.max(ground(a[0], a[1]), ground(b[0], b[1])) + L.tall, ...(wall ? { wall } : {}), ...(L.seen ? { seen: true } : {}), ...more }; };
  if (!p.gate) return [bar(p.a, p.b, L.half)]; const g = { gate: true, open: p.open !== 0 }; if (!turn) return [bar(p.a, p.b, postOf(p), g)];
  return [bar(p.a, p.a, postOf(p), g), bar(p.b, p.b, postOf(p), g), ...leavesOf(p, turn).map(([q, e]) => bar(q, e, GATE.leaf, g))];
}
// WHERE A GATE'S LEAVES GO as they swing from `from` to `to` radians: is someone r metres round at (x, z) in their way (what it is waited for: mathozoic-island/src/gates.js)? The wood in the
// doorway itself counts at the end of a shutting, and nobody is asked to stand clear of a leaf that goes the other way
export function sweeps(p, from, to, x, z, r = 0.35) {
  const n = Math.max(1, Math.ceil(Math.abs(to - from) / 0.12)); for (let i = 0; i <= n; i++) for (const [q, e] of leavesOf(p, from + (to - from) * i / n)) if (offLine(q, e, x, z) < r + GATE.leaf) return true; return false;
}
