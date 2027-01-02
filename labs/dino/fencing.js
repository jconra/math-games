// THE ISLAND'S FENCES, as a page asks for them (Mathozoic Island, slice 3): isle.fence. The plain sums are fence.js's, the drawing fencework.js's (asked for
// only when a fence first is), and the simulation is told in its own words (labs/ecosystem-rt/fence.js). Points are [x, z] in the land's metres.
//
//   plan({ points, closed, gates, look })   what that line would make, nothing kept: { posts: [[x, y, z], ...], pieces: [...] }, each piece as below
//   lay(the same) -> a run's id ('f1')      the run is known from now on and nothing of it stands: nothing is drawn (the plan in light is the page's)
//   run(id)      { id, points, closed, look, posts, pieces: [{ id: 'f1.12', n, a, b (its two posts' feet, [x, y, z]), gate, built, open, ok, why, ids, stumps }] }
//                ok: can it stand there; why not: 'water', 'cliff', 'tree', 'boulder', 'building', 'lab', 'edge'; ids: the trees and boulders in the way, as isle.near() names
//                them, for a page to mark and to have felled or split; stumps: those a piece would stand over (they stop nothing)
//   runs()       the ids of the runs laid                          forget(id)       a run of which nothing stands is let go
//   build(ids)   those pieces go up: drawn, solid, saved           takeDown(ids)    those come down.   Both give back the ids that did
//   open(id, from)  a gate's leaf swings away from who stands at from ([x, z]; left out: to the right of the run)       shut(id)
//   regate(id, gates)   the gates of a run are these from now on, whatever of it stands (none of the pieces that change may): -> did it
//   remake(ids, look)   those pieces are of another look from now on: one that stands is made over where it stands (a wall of logs one of stones), one that does not goes up so
//   leaves(id)   how far a gate's leaves have swung this moment, radians (0 shut)        inWay(id, to, x, z, r)   is someone there in the way of its leaves, going from where they are to `to`
//                (0 shut, 1 or -1 open)        bodies = (piece) => [[x, z, r], ...]   whom a moving leaf stops before (a page sets it; left out: nobody)
//   wall(id)     a piece that stands: { a, b (its posts' feet), look, gate, tall, tops: [how high each of its two posts is drawn] }, or null        struck(id, { from: [x, z], k, hold, topple })   something out there strikes it (its logs shake, k metres at
//                their tops), leans on it for `hold` seconds, or has it over (topple: said just before it is taken down) -> { at: [x, y, z] the ground at its middle there, n: [x, z] the way the blow goes, look, gate, tall }
//   hurts()      every piece that stands and is hurt: { id, a, b ([x, y, z]), gate, look, left, of }
//   hurt(id, n, { wait })  claws or weight take n of a piece that stands (n under 0: it is mended by so much, seen from `wait` seconds on: known at once) -> { id, left, of }, or null: nothing changed. It is drawn so: torn, splintered, a log leaning, the more the less is left. At left 0
//                it is the page's to say struck(... topple) and takeDown. run().pieces and wall() have `left` and `of` too
//   prepare(look)   it is about to be planned or built: what its drawing needs is made ready
//   way(w)       (the lab) how the stones of a stone wall lie: stonework.js WAYS; left out: how they do
//   looks, look  what a fence can be made of, and the one it is when nobody says (fence.js LOOK)
// It builds what it is told: whether a piece that cannot stand may be asked for is the page's own rule.
import { LOOK, LOOKS, GATE, lookOf, strongOf, piecesOf, canStand, makeFences, solids, bars, turnOf, sweeps } from './fence.js?v=7';
import { BUILT, on as onDial } from './dials.js?v=7';

export function makeFencing({ L, saved = null, clearing = null, near, heightAt, waterDepthAt, post, draw, bare = null, onTrouble = () => {} }) {
  const F = makeFences({ saved }), told = new Map(), offs = []; let W = null, coming = null, running = false, built = [];
  // what is in the way of a piece: what stands there now; a tree lying felled counts as a row of rounds along it. A stump, and the young tree that grows
  // out of it, can be taken away by nobody: told apart, and in the way of nothing
  const around = (x, z, r) => { const n = near(x, z, r), along = (f) => { const out = [], m = Math.max(1, Math.ceil(f.half / 0.25)); for (let i = -m; i <= m; i++) out.push({ id: f.id, r: f.r, x: f.x + Math.sin(f.heading) * f.half * i / m, z: f.z + Math.cos(f.heading) * f.half * i / m }); return out; };
    return { trunks: [...n.trunks.filter((t) => !t.young), ...n.fallen.flatMap(along)], boulders: [...n.boulders, ...n.pieces.map((p) => ({ ...p, id: p.of || p.id }))], stumps: n.stumps, built: [...(n.built || []), ...api.also.flatMap((f) => f(x, z, r))] }; };
  const land = { heightAt, depthAt: waterDepthAt, lab: clearing && { x: clearing.x, z: clearing.z, r: clearing.r }, half: L.world / 2 - 2, around };
  const up = ([x, z]) => [x, heightAt(x, z), z], told1 = (p, look) => ({ id: p.id || null, n: p.n, bay: p.bay, bays: p.bays, a: up(p.a), b: up(p.b), gate: p.gate, look: p.look || look, built: !!p.built, open: !!p.open, ...(p.built ? { left: strongOf(p) - p.hurt, of: strongOf(p) } : {}), ...canStand(p, land, p.look || look) });
  // NOTHING GROWS WHERE IT STANDS: the strips of ground it covers, [ax, az, bx, bz, r], a gateway's as wide as its leaves swing (bare: island.js hands them to the plants); and is a spot one of those (covers)
  const strip = (p) => [...p.a, ...p.b, p.gate ? GATE.wide : LOOKS[lookOf(p)].half + 0.25], off = ([ax, az, bx, bz, r], x, z) => { const dx = bx - ax, dz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(x - ax - dx * t, z - az - dz * t) - r; };
  // (bare gives back false while there are no plants yet: asked again until there are)
  let bared = null; const clears = (atOnce = false) => { if (bare && bared !== built && bare(built.map(strip), atOnce) !== false) bared = built; };
  function refresh() { built = []; for (const r of F.runs.values()) for (const p of r.pieces) if (p.built) built.push(p); }
  // THE RUN IS TOLD what changed since it was last told: only once it has begun; what stands as it begins goes with its settings (S.world.fence)
  function tell() {
    if (!running) return; const now = new Map(built.flatMap((p) => solids(p)).map((s) => [s[0], s])), put = [], take = []; for (const [id, s] of now) { const was = told.get(id); if (!was || was.some((v, i) => v !== s[i])) { put.push(s); if (was) take.push(id); told.set(id, s); } }
    for (const id of [...told.keys()]) if (!now.has(id)) { take.push(id); told.delete(id); } if (put.length || take.length) post({ type: 'fence', put, take });
  }
  // (and which pieces are hurt, how much of the whole of each: a hunter goes back to where the wood gives. people.js)
  const hurtOnes = new Set(), worn = (L) => { if (!running) return; const M = L.filter((p) => p.hurt > 0 || hurtOnes.has(p.id)); if (!M.length) return; for (const p of M) if (p.hurt > 0) hurtOnes.add(p.id); else hurtOnes.delete(p.id); post({ type: 'mind', worn: M.map((p) => [p.id, p.hurt / strongOf(p)]) }); };
  // THE DRAWING, made when the first run is laid, so its shaders are ready before the first piece stands. As a saved island loads, a piece at a time with a breath between (`breathe`, `eye`:
  // island.js), then whatever was built or taken down meanwhile
  const prepare = (look) => { if (LOOKS[look]?.tier === 'stone') begin().then(() => W && W.prepare(look)).catch((e) => onTrouble('The stone wall could not be made: ' + (e.message || e))); };
  const begin = ({ breathe = null, eye = null } = {}) => (coming ||= (async () => {
    const w = await draw(); if (built.some((p) => lookOf(p) === 'stone')) await w.prepare('stone'); if (breathe) { for (const p of [...built]) { w.stand(p, { secs: 0 }); await breathe(); } if (eye) while (w.update(0, eye, 1) > 0) await breathe(); }
    for (const p of built) w.stand(p, { secs: 0 }); for (const p of [...w.recs.keys()]) if (!p.built) w.fall(p); W = w; W.held = (p, from, to) => !!api.bodies && api.bodies(p).some(([x, z, r]) => sweeps(p, from, to, x, z, r)); offs.push(onDial('fenceFine', (v, s) => W.setFine(s)), onDial('fenceFull', (v) => W.setFull(v))); return W; })().catch((e) => { onTrouble('The fence could not be drawn: ' + (e.message || e)); }));
  refresh(); if (built.length) for (const p of built) for (const s of solids(p)) told.set(s[0], s);
  const api = {
    looks: LOOKS, look: LOOK, also: [] /* (what a page itself has standing, that no fence goes through: each (x, z, r) -> shapes there; a rope bridge's ends) */,
    prepare, way(w) { if (w && W) W.setWay(w).catch((e) => onTrouble('The stone wall could not be made: ' + (e.message || e))); return W ? W.way : ''; }, plan(run) { if (run.look === 'stone') prepare(run.look); const { posts, pieces } = piecesOf(run); return { posts: posts.map(up), pieces: pieces.map((p) => told1(p, run.look || LOOK)) }; },
    lay(run) { const r = F.lay(run); if (!r) return null; begin(); return r.id; },
    run(id) { const r = F.runs.get(id); return r ? { id, points: r.points.map((p) => [...p]), closed: r.closed, look: r.look, posts: r.posts.map(up), pieces: r.pieces.map((p) => told1(p, r.look)) } : null; },
    runs: () => [...F.runs.keys()], forget: (id) => F.forget(id),
    build(ids, { secs } = {}) { const now = F.build([].concat(ids)); if (!now.length) return []; refresh(); tell(); if (W) for (const p of now) W.stand(p, secs === undefined ? {} : { secs }); else begin(); return now.map((p) => p.id); },
    takeDown(ids) { const now = F.takeDown([].concat(ids)); if (!now.length) return []; refresh(); tell(); worn(now); if (W) for (const p of now) W.fall(p); return now.map((p) => p.id); },
    regate(id, gates) { return F.regate(id, gates); },
    remake(ids, look) { const now = F.remake([].concat(ids), look), up = now.filter((p) => p.built); if (up.length) { refresh(); tell(); worn(up); if (W) for (const p of up) W.change(p); else begin(); } return now.map((p) => p.id); },
    open(id, from = null) { const p = F.piece(id); if (!p) return false; const side = from ? (p.b[0] - p.a[0]) * (from[1] - p.a[1]) - (p.b[1] - p.a[1]) * (from[0] - p.a[0]) : -1; return swing(id, side > 0 ? -1 : 1); },
    shut: (id) => swing(id, 0), bodies: null,
    wall(id) { const p = F.piece(String(id).replace(/[ablm]$/, '')); return p && p.built ? { id: p.id, a: up(p.a), b: up(p.b), look: lookOf(p), gate: !!p.gate, tall: LOOKS[lookOf(p)].tall, tops: W ? W.tops(p, lookOf(p), LOOKS[lookOf(p)].tall) : null, left: strongOf(p) - p.hurt, of: strongOf(p) } : null; },
    hurts: () => built.filter((p) => p.hurt > 0).map((p) => api.wall(p.id)),
    hurt(id, n, { wait = 0 } = {}) { const p = F.hurt(String(id).replace(/[ablm]$/, ''), n); if (!p) return null; worn([p]); if (W) W.wear(p, wait); return { id: p.id, left: strongOf(p) - p.hurt, of: strongOf(p) }; },
    struck(id, { from, k = 0.05, hold = 0, topple = 0 } = {}) {
      const w = api.wall(id); if (!w) return null; const [ax, ay, az] = w.a, dx = w.b[0] - ax, dz = w.b[2] - az, l = Math.hypot(dx, dz) || 1, F0 = from || [ax, az], u = Math.max(0.12, Math.min(0.88, ((F0[0] - ax) * dx + (F0[1] - az) * dz) / (l * l))), x = ax + dx * u, z = az + dz * u, side = (F0[0] - x) * -dz + (F0[1] - z) * dx > 0 ? -1 : 1, n = [-dz / l * side, dx / l * side];
      if (W) W.strike(topple ? { x: (ax + w.b[0]) / 2, z: (az + w.b[2]) / 2, nx: n[0], nz: n[1], k: topple, hold: 1.2, only: true } : { x, z, nx: n[0], nz: n[1], k, hold }); return { ...w, at: [x, heightAt(x, z), z], n };
    },
    leaves: (id) => { const p = F.piece(id); return !p ? 0 : W ? W.turn(p) : turnOf(p); }, inWay(id, to, x, z, r = 0.35) { const p = F.piece(id); return !!p && sweeps(p, W ? W.turn(p) : turnOf(p), (Math.sign(to) || 0) * GATE.wide, x, z, r); },
  };
  function swing(id, to) { const p = F.swing(id, to); if (!p) return false; tell(); if (W) W.swing(p); return true; }
  return {
    api, begin, ready: () => coming, get drawing() { return W; }, get any() { return built.length > 0; },
    // (what someone on foot meets: walk.js things; a leaf is where it is drawn, part of the way round as it swings)
    near(x, z, r) { const out = []; for (const p of built) if (Math.abs((p.a[0] + p.b[0]) / 2 - x) < r + 3.5 && Math.abs((p.a[1] + p.b[1]) / 2 - z) < r + 3.5) out.push(...bars(p, heightAt, W ? W.turn(p) : turnOf(p))); return out; },
    // (as a run begins: what stands, for its settings; told of the rest from the moment its world is there)
    starts() { running = false; told.clear(); const all = built.flatMap((p) => solids(p)); for (const s of all) told.set(s[0], s); return all.length ? all : null; }, began() { running = true; tell(); hurtOnes.clear(); worn(built.filter((p) => p.hurt)); },
    covers: (x, z, r = 0.6) => built.some((p) => off(strip(p), x, z) < r), clears,
    update(dt, eye) { clears(); if (W) W.update(dt, eye); }, lookOf, seat(t) { if (W) W.seat(t); }, setTier(t) { if (W) W.setTier(t); },
    saved: () => (F.runs.size ? { fences: F.saved() } : {}), dispose() { for (const off of offs) off(); if (W) W.dispose(); },
  };
}
