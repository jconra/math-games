// YOUR PARTNER AT A JOB, from being told to being told otherwise: gathering, building, keeping watch, waiting. They walk there themselves (trek.js, going.js), work with their own hands (matework.js), and what they bring goes into a crate
// at the base, or to you while there is none. A thing is done where it is seen: the tree goes over, its logs go over to them as light, and over to the crate when they stand at it.
//   const J = makeJobs(G, { M, R, say, done })      G: systems.js's; M: matework.js; R: rules_orders.js ORDERS; say(line) aloud; done(how) the job is over by itself: 'enough' | 'full' | 'dark' | 'none' | 'built' | 'short'
//   J.start(kind, { of, want, at, n, left, mends })        kind: 'wait' | 'gather' | 'build' | 'watch'; mends: only the wall that is hurt, within so many metres of `at` (nobody asked them: orders.js helps); of: a row of R.gathers; want: how many are asked for (null: till told otherwise); at: where they were told
//   J.step(dt, others) -> true        they were walked, or worked, this frame; false: not theirs now (still inside the lab with the door shut: they follow you as ever)
//   J.stop()                          J.doing  the words over them          J.pack  what they carry: a store (labs/holo-ui/logic.js)          J.plain()
import { bestTool, store, add, count, room } from '../../labs/holo-ui/logic.js?v=9';
import { still as standing, inside, BODY } from '../../labs/dino/walk.js?v=6';
import { toWorld } from '../../labs/dino/footprint.js?v=3';
import { RULES } from './rules.js?v=13';
import { WORTH } from './rules_things.js?v=12';
import { calm } from './free.js?v=2';
import { takeOut, wants } from './stores.js?v=12';
import { tooThick, swingsBy, swingsWith, berriesOf } from './reach.js?v=22';
import { makeTrek } from './trek.js?v=1';
import { isDark } from './rules_orders.js?v=8';
import { choose, watchSpots, pour } from './jobrules.js?v=13';
import { mendOf } from './mendsum.js?v=7';
import { ORE_RULES } from './rules_ore.js?v=2';
import './goods.js?v=13';

const LANDS = { wood: 'log set', stone: 'stone laid', rock: 'stone laid', ore: 'stone laid' }, len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), numberOf = (id) => +String(id).slice(1), rnd = (a, b) => a + Math.random() * (b - a);
export function makeJobs(G, { M, R, say, done }) {
  const { isle, people, partner, me, ways, carry, lab, sounds, gather, base } = G, floor = (x, z) => isle.heightAt(x, z), pos = () => [partner.pos.x, partner.pos.z], you = () => [me.pos.x, me.pos.z], S = () => G.of.stations, plans = () => base.plans, play = (n, at) => sounds.play(n, { at }), out = (d, side = 0) => [lab.x + lab.out[0] * d - lab.out[1] * side, lab.z + lab.out[1] * d + lab.out[0] * side], front = out(15.5);
  // (the hour the light stands at: Friendly, it is always day)
  const dark = () => isDark(isle.sunHour ?? isle.hour);
  // (a Vector3 of the page's own three.js, without asking for it here: so all of this runs in a test as well)
  const vec = (x = 0, y = 0, z = 0) => partner.pos.clone().set(x, y, z), pack = store(RULES.carry.pounds, 12), V = vec(), E = vec(); let J = null, looks = 0, threat = null, run = null, glance = { t: 0, at: vec(), kind: '' };

  // ── on their feet ──
  const still = (x, z, r) => standing(isle.near(x, z, r)), gateOf = (id) => isle.fence.run(String(id).split('.')[0])?.pieces.find((q) => q.id === id);
  // (a gate: opened if it is shut, gone through, and left as it was: through.js has the same for when they follow you)
  function through(piece, far) {
    const g = base.build?.gates, now = gateOf(piece.id), shut = !!now && !now.open, m = () => V.set((piece.a[0] + piece.b[0]) / 2, 0, (piece.a[1] + piece.b[1]) / 2).setY(floor(V.x, V.z) + 0.9).clone(); let t = 0; if (shut) { if (g) g.open(piece, pos()); else { isle.fence.open(piece.id, pos()); play('gate opens', m()); } plans().look(); }
    return { step(dt) { t += dt; const p = pos(), d = len(p, far); if (d < 0.35 || t > 7) { if (shut && d < 1.2) { if (g) g.shut(piece); else { isle.fence.shut(piece.id); play('gate shuts', m()); } plans().look(); } return null; } return t < (shut ? 0.55 : 0) ? { to: null, v: 0, face: Math.atan2(far[0] - p[0], far[1] - p[1]) } : { to: far, v: 1.7, face: null }; } };
  }
  const W = makeTrek({ land: { heightAt: floor, waterDepthAt: isle.waterDepthAt }, shapes: still, walls: () => plans().all().filter((p) => p.built && !p.gate), gates: () => plans().all().filter((p) => p.built && p.gate), clear: (ax, az, bx, bz) => ways.clear(ax, az, bx, bz), lab: { x: lab.x, z: lab.z, r: lab.r }, through });
  const walk = (dt, others, to, v, { face = null, look = null } = {}) => { people.walk(dt, partner, to, v, { face, others }); people.heed(partner, look); };
  // (on their way somewhere: 'there', 'lost', or neither yet)
  function go(dt, others, to, { near = 0.12, v = R.pace.out, face = null, look = null } = {}) { W.to(to, { near }); const g = W.step(dt, pos(), { v, turning: !!partner.turning?.on }), there = W.state === 'there'; walk(dt, others, g.to, g.v, { face: there ? face : g.face, look: there ? look : null }); return there && partner.speed < 0.2 ? 'there' : W.state === 'lost' ? 'lost' : ''; }
  // (standing about: a look at you, at an animal, away over the land, each for a while of its own)
  function idle(dt, others, face = null, talks = false) { if ((glance.t -= dt) <= 0) { const r = Math.random(), N = isle.near(partner.pos.x, partner.pos.z, 40, 'animals').animals, a = N[Math.floor(Math.random() * N.length)], h = partner.heading + rnd(-0.9, 0.9); glance = { t: rnd(2, 6), kind: a && r < 0.45 ? 'a' : r < 0.65 && len(you(), pos()) < 14 ? 'you' : 'away', a, at: vec(partner.pos.x + Math.sin(h) * 12, partner.pos.y + rnd(1, 2), partner.pos.z + Math.cos(h) * 12) }; } if (glance.kind === 'a') glance.at.set(glance.a.x, glance.a.y + 1, glance.a.z); walk(dt, others, null, 0, { face, look: talks || glance.kind === 'you' ? people.headOf(me, E) : glance.at }); }
  // still under the lab's roof: out by its door, if that is open: true while it lasts, null: they cannot
  // (out of the door; and from close under the wall outside, where the way's own search does not reach, straight away from it, or as nearly as there is room)
  function leaves(dt, others) { if (len(pos(), [lab.x, lab.z]) > lab.r - 0.15) return false; const p = G.planOf(partner.pos);
    if (!G.indoors(partner.pos) && !(Math.abs(p[0]) <= 1 && p[1] > 8 && p[1] < 10.6)) { const [x, z] = pos(), a = Math.atan2(x - lab.x, z - lab.z), r = lab.r + 1.3; for (const k of [0, 0.15, -0.15, 0.3, -0.3, 0.5, -0.5, 0.8, -0.8]) { const q = [lab.x + Math.sin(a + k) * r, lab.z + Math.cos(a + k) * r]; if (k !== 0.8 && k !== -0.8 && !ways.clear(x, z, ...q)) continue; walk(dt, others, q, 1.6); return true; } }
    if (Math.abs(p[0]) > 3 || p[1] < 4 || !G.door?.open) return null; const w = [[0, 8.4], [0, 11], [0, 14.6]].find(([, z]) => p[1] < z - 0.35) || [0, 15], q = G.worldOf([w[0], 0, w[1]]); walk(dt, others, [q.x, q.z], 1.6); return true; }

  // ── what is near: a hunter ── (friendly: there are none; one that is yours, asleep of your darts or shut in by the wall is none)
  const hunts = (a) => a.meat && a.air < 3 && !a.young && a.long > 1.4 && !calm(isle, a.id), afraid = () => G.scare() !== 'friendly';
  function hunter(r, p = pos()) { let best = null, least = r; for (const a of isle.near(p[0], p[1], r, 'animals').animals) if (hunts(a)) { const d = Math.hypot(a.x - p[0], a.z - p[1]) - a.half; if (d < least) { least = d; best = a; } } return best; }

  // ── where things go ── the nearest crate that counts at the base and has room; or null
  const crates = () => { const s = S(); return s ? s.crates(front).filter((c) => len([c.b.x, c.b.z], J?.at || front) < 90) : []; }, crateFor = (id, n = 1) => { let best = null, least = 1e9; for (const c of crates()) if (room(c.box, id) >= Math.min(n, 1)) { const d = len([c.b.x, c.b.z], pos()); if (d < least) { least = d; best = c; } } return best; }, crateWith = (id, n = 1) => crates().filter((c) => count(c.box, id) >= 1).sort((a, b) => (count(b.box, id) >= n) - (count(a.box, id) >= n) || len([a.b.x, a.b.z], pos()) - len([b.b.x, b.b.z], pos()))[0] || null;
  const free = (x, z, r = BODY + 0.08) => !still(x, z, 3).some((s) => inside(s, x, z, r)[0] > 0) && isle.waterDepthAt(x, z) < 0.4 && len([x, z], [lab.x, lab.z]) > lab.r + 0.6 && !plans().all().some((p) => !p.off && onLine(p, x, z, 0.55));
  const onLine = (p, x, z, r) => { const dx = p.b[0] - p.a[0], dz = p.b[1] - p.a[1], l = dx * dx + dz * dz || 1, t = clamp(((x - p.a[0]) * dx + (z - p.a[1]) * dz) / l, 0, 1); return Math.hypot(x - p.a[0] - dx * t, z - p.a[1] - dz * t) < r; };
  // a place to stand at a building: at one of its sides, the nearest that is free
  function beside(b, far = 0.62) { const p = pos(), w = b.w / 2 + far, d = b.d / 2 + far, L = [[0, d], [w, 0], [-w, 0], [0, -d], [w * 0.8, d * 0.8], [-w * 0.8, d * 0.8]].map(([x, z]) => toWorld(b, x, z)).filter(([x, z]) => free(x, z)).sort((q, r) => len(q, p) - len(r, p)); return L[0] || null; }
  const holds = (ids) => ids.reduce((n, id) => n + count(pack, id), 0), wrist = (s = 'R') => partner.c.bones['Wrist' + s].getWorldPosition(vec()), faceTo = (x, z) => Math.atan2(x - partner.pos.x, z - partner.pos.z), into = (id, n) => add(pack, id, n);
  // (all of it, more than was asked for as well: what their pack has no room for lies down beside them)
  const keep = (id, n) => { const m = into(id, n); if (n > m) carry.ground.put(id, n - m, partner.pos.x + Math.sin(partner.heading) * 0.8, partner.pos.z + Math.cos(partner.heading) * 0.8); return m; };

  // ── gathering ──
  const boxes = (tool) => (S()?.boxes() || []).map((c) => bestTool(c.box, tool)).find(Boolean), axe = () => bestTool(carry.inv, RULES.splits) || bestTool(carry.inv, 'axe') || boxes('axe'), pick = () => bestTool(carry.inv, 'pick') || boxes('pick') || 'pick';
  // (a seam as ore.js hands it to whoever stands before it)
  const seam = (id) => { const s = isle.site?.(id); if (!s) return null; const out = []; for (const m of gather.more || []) if (m.here) m.here({ x: s.x + Math.sin(s.heading) * 1.5, z: s.z + Math.cos(s.heading) * 1.5 }, out); return out.find((t) => t.kind === 'site' && t.id === id) || null; };
  // the nearest right one they may take: not one you are at or have begun, none in the way of a plan (its stump would stand there), none an animal is at, none that could not be got to
  function find() {
    const p = pos(), at = J.at, of = J.of.of, tool = axe(), mine = gather.job?.t?.id, begun = new Set((gather.begun?.() || []).filter((q) => q.done > 0).map((q) => q.id)), tooHigh = (t) => { const s = isle.felled?.spotOf(numberOf(t.id)); return !s || s.y + isle.felled.upOf(s) - floor(t.x, t.z) - 1.2 > 0.1; };
    for (const q of J.left) { const h = carry.ground.list.find((k) => k.id === q.id && !k.going && k.n > 0 && len([k.x, k.z], [q.x, q.z]) < 1); if (h && of.includes(h.id) && !J.bad.has('h' + h.x)) return { kind: 'heap', id: 'h' + h.x, x: h.x, z: h.z, h }; }
    // (ore: at the places you have found, however far they are, as long as there is any in them)
    if (J.of.id === 'ore') { const L = [...(G.of.ore?.found || [])].map((id) => isle.site(id)).filter((q) => q && q.left > 0 && q.id !== mine), A = L.length ? isle.near(p[0], p[1], 60, 'animals').animals.filter((a) => a.air < 2) : [], t = choose(L.map((q) => ({ id: q.id, x: q.x + Math.sin(q.heading), z: q.z + Math.cos(q.heading), r: 0.6 })), { from: p, home: at, far: R.mine, bad: J.bad, animals: A, room: R.room }), q = t && seam(t.id); return q ? { ...q, kind: 'site' } : null; }
    for (const r of [15, 32, 60]) {
      const N = isle.near(p[0], p[1], r), L = []; if (of[0] === 'wood') { for (const t of N.trunks) if (t.wood && !t.young && t.id !== mine && !begun.has(t.id)) L.push({ kind: 'tree', id: t.id, x: t.x, z: t.z, r: t.r, height: t.height, of: t.kind }); } else if (of[0] === 'berries') { for (const b of N.bushes) if (b.berries && b.id !== mine) L.push({ kind: 'bush', id: b.id, x: b.x, z: b.z, y: b.y, r: b.r, height: b.height }); } else for (const q of N.loose || []) if (of.includes(q.kind)) L.push({ kind: 'loose', id: q.id, x: q.x, z: q.z, y: q.y, r: 0.1, of: q.kind });
      const t = choose(L, { from: p, home: at, far: R.far, bad: J.bad, animals: N.animals.filter((a) => a.air < 2), room: R.room, keep: of[0] === 'berries' ? R.leaves : 0, base: front, ok: (t) => (t.kind !== 'tree' || (!tooThick(t, tool) && !tooHigh(t))) && !plans().all().some((q) => !q.built && !q.off && onLine(q, t.x, t.z, t.r + 0.5)) && (t.kind === 'tree' || len([t.x, t.z], you()) > 1.6) }); if (t) return t;
    } return null;
  }
  const most = () => R.load[J.of.of[0]] || 10, more = () => { const h = holds(J.of.of), left = J.want == null ? 1e9 : J.want - J.n - h; return Math.max(0, Math.min(most() - h, left, Math.max(...J.of.of.map((id) => room(pack, id))))); };
  // (what they have on them from something else, and this does not need; berries weigh little, and are for you)
  const spare = (ids) => pack.slots.filter((q) => q && q.id !== 'berries' && !ids.includes(q.id)), lays = (id, n) => { takeOut(pack, id, n); carry.ground.put(id, n, partner.pos.x + Math.sin(partner.heading) * 0.8, partner.pos.z + Math.cos(partner.heading) * 0.8); G.saved(); };
  // it goes to a crate with room first, else it is laid down beside them; then on with the job
  function sheds(dt, o) {
    const q = spare(J.keeps)[0]; if (!q) { Object.assign(J, { state: 'pick', t: 0.1, box: null, to: null }); return idle(dt, o); }
    if (!J.box || !crates().includes(J.box) || !room(J.box.box, q.id)) { J.box = crateFor(q.id); J.to = J.box && beside(J.box.b); if (!J.to) { J.box = null; lays(q.id, q.n); return idle(dt, o); } }
    const c = J.box, w = go(dt, o, J.to, { near: 0.2, v: R.pace.home, face: faceTo(c.b.x, c.b.z), look: V.set(c.b.x, floor(c.b.x, c.b.z) + 0.6, c.b.z) }); if (w === 'lost') { J.box = null; lays(q.id, q.n); return; } if (w === 'there' && !partner.turning?.on) { stow(c, J.keeps); J.t = 0.3; }
  }
  function stow(c, ids) { let last = 0; for (const q of [...spare(ids)]) { const { id } = q, m = pour(pack, c.box, id, q.n); if (!m) continue; last = Math.max(last, fly([{ id, n: m, from: wrist().toArray() }], () => c.b.to(rnd(-0.25, 0.25), 0.75, 0), { each: (_, __, at) => play(LANDS[id] || 'part laid', at) })); } if (last) { S().changed(c); G.saved(); } return last; }
  const G1 = {
    sheds,
    pick(dt, o) {
      if (!J.dusk && !J.over && Math.max(...J.of.of.map((id) => room(pack, id))) < most() - holds(J.of.of) && spare(J.of.of).length) { J.keeps = J.of.of; J.box = J.to = null; J.state = 'sheds'; return idle(dt, o); }
      if (J.dusk || J.over || !more()) { J.state = holds(J.of.of) ? 'home' : 'end'; idle(dt, o); return; } if ((J.t -= dt) > 0) { idle(dt, o); return; } const t = find(); if (!t) { J.none = true; J.state = holds(J.of.of) ? 'home' : 'end'; idle(dt, o); return; }
      J.thing = t; J.T = null; if (t.kind === 'tree') { if (!M.able) { idle(dt, o); return; } M.hold(axe() || 'axe'); J.T = M.stand(t, pos()); if (!J.T) { J.bad.add(t.id); J.t = 0.05; idle(dt, o); return; } J.to = J.T.spot; } else if (t.kind === 'site') { if (!M.able) { idle(dt, o); return; } M.hold(pick()); J.T = M.face(t); if (!J.T) { J.bad.add(t.id); J.t = 0.05; idle(dt, o); return; } J.to = J.T.spot; } else { M.hold(null); const a = Math.atan2(partner.pos.x - t.x, partner.pos.z - t.z), d = t.kind === 'bush' ? t.r * 0.72 + 0.36 : t.kind === 'heap' ? 0.75 : 0.42; J.to = null; for (const k of [0, 0.5, -0.5, 1, -1, 1.7, -1.7, 2.4, -2.4, 3.1]) { const x = t.x + Math.sin(a + k) * d, z = t.z + Math.cos(a + k) * d; if (free(x, z, BODY - 0.02)) { J.to = [x, z, a + k + Math.PI]; break; } } if (!J.to) { J.bad.add(t.id); J.t = 0.05; idle(dt, o); return; } }
      J.state = 'go'; idle(dt, o);
    },
    go(dt, o) {
      const t = J.thing; if (gather.job?.t?.id === t.id) { J.state = 'pick'; J.t = 0; return idle(dt, o); }
      const w = go(dt, o, J.to, { v: len(pos(), J.to) > 6 && !holds(J.of.of) ? R.pace.out : 1.6, face: J.to[2], look: J.T ? V.set(J.T.x, J.T.high, J.T.z) : null }); if (w === 'lost') { J.bad.add(t.id); J.state = 'pick'; J.t = 0.1; } if (w !== 'there' || partner.turning?.on || Math.abs(Math.atan2(Math.sin(J.to[2] - partner.heading), Math.cos(J.to[2] - partner.heading))) > 0.35) return;
      if (t.kind === 'tree') { if (!isle.near(t.x, t.z, 1).trunks.some((q) => q.id === t.id)) { J.state = 'pick'; J.t = 0.2; return; } J.state = 'work'; M.chop(t, J.T, swingsWith(swingsBy('tree', t.r), axe()) + R.swings, { fallen: (f) => { if (!f) { J.state = 'pick'; J.t = 0.3; return; } J.fall = f; J.state = 'falls'; J.t = 0; if (len(you(), [t.x, t.z]) < 13) say('look out'); } }); }
      // (the seam: the pick's blows; at the last so many lumps come away, and go over to them)
      else if (t.kind === 'site') { J.state = 'work'; M.chop(t, J.T, swingsWith(swingsBy('site', t.size || 0), pick()), { fallen: (T) => { const n = isle.dig(t.id, Math.min(ORE_RULES.each[pick()] || 4, Math.max(1, more()))), x = T.x + Math.sin(T.side) * (T.radius + 0.25), z = T.z + Math.cos(T.side) * (T.radius + 0.25); J.state = 'lumps'; J.t = 0.4; if (!n) return; play('ore loose', vec(x, T.high, z)); const m = into(t.gives, n); if (m) J.t = fly(Array.from({ length: m }, () => ({ id: t.gives, n: 1, from: [x + rnd(-0.2, 0.2), T.high - rnd(0, 0.3), z + rnd(-0.2, 0.2)] }))) + 0.4; if (n > m) carry.ground.put(t.gives, n - m, x + Math.sin(T.side) * 0.5, z + Math.cos(T.side) * 0.5); G.saved(); } }); }
      else if (t.kind === 'heap') { const n = Math.min(t.h.n, more()); J.state = 'work'; M.bent('pick', { x: t.x, y: floor(t.x, t.z) + 0.15, z: t.z }, { times: 1, dip: () => { const m = into(t.h.id, Math.min(n, t.h.n)); if (!m) return; carry.ground.less(t.h, m); fly([{ id: t.h.id, n: m, from: [t.x, floor(t.x, t.z) + 0.2, t.z] }]); G.saved(); }, done: () => { J.state = 'pick'; J.t = 0.4; if (!carry.ground.list.includes(t.h)) J.left = J.left.filter((q) => len([q.x, q.z], [t.x, t.z]) > 1); } }); }
      else if (t.kind === 'bush') { const b = J.to[2] + Math.PI, r = t.r * 0.62; J.state = 'work'; M.bent('pick', { x: t.x + Math.sin(b) * r, y: t.y + clamp(t.height * 0.6, 0.5, 1.05), z: t.z + Math.cos(b) * r }, { times: 2, dip: (hand) => { const q = isle.pick(t.id); if (!q) return; const n = keep('berries', berriesOf(q.height)); play('picked', hand); fly([{ id: 'berries', n, from: hand.toArray() }]); G.saved(); }, done: () => { J.state = 'pick'; J.t = 0.3; } }); }
      else { J.state = 'work'; M.bent('pick', { x: t.x, y: t.y + 0.04, z: t.z }, { times: 1, dip: (hand) => { const q = room(pack, t.of) > 0 ? isle.take(t.id, { secs: 0.25 }) : null; if (!q) return; play('taken', hand); into(q.kind, 1); fly([{ id: q.kind, n: 1, from: q.at }]); G.saved(); }, done: () => { J.state = 'pick'; J.t = 0.15; } }); }
    },
    work(dt, o) { idle(dt, o); },
    lumps(dt, o) { walk(dt, o, null, 0, { face: J.to[2] }); if ((J.t -= dt) <= 0) { J.state = 'pick'; J.t = 0.2; } },
    // (it goes over: they watch it; then its logs go over to them, as many as they can take, and what is left lies there for the next trip)
    falls(dt, o) {
      const f = J.fall; J.t += f.landed ? dt : 0; walk(dt, o, null, 0, { look: M.top(f) }); if (f.over) { J.state = 'pick'; return; } if (!f.lies || J.t < 0.7) return; const { from: a, to: b } = f.lies, n = Math.min(f.n, Math.max(more(), 0)), m = n ? into('wood', n) : 0, at = (k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k + 0.15, a[2] + (b[2] - a[2]) * k], rest = f.n - m, secs = Math.min(3.2, 0.5 + m * 0.2);
      const last = fly(Array.from({ length: m }, (_, i) => ({ id: 'wood', n: 1, from: at((i + 0.5) / m) }))); f.gone(Math.max(secs, last)); if (rest > 0) { const [x, , z] = at(0.12); J.rest = { n: rest, x, z, t: last }; } J.state = 'loads'; J.t = last + 0.3; G.saved();
    },
    loads(dt, o) { const f = J.fall; walk(dt, o, null, 0, { face: faceTo(f.t.x, f.t.z), look: M.top(f) }); if (J.rest && (J.rest.t -= dt) <= 0.4) { const q = J.rest; J.rest = null; const h = carry.ground.put('wood', q.n, q.x, q.z); J.left.push({ id: 'wood', x: h.x, z: h.z }); } if ((J.t -= dt) <= 0 && !J.rest) { J.state = 'pick'; J.t = 0.1; J.fall = null; } },
    // home with it: to a crate, or to you
    home(dt, o) {
      M.hold(null); if (!J.box || !crates().includes(J.box) || !room(J.box.box, J.of.of.find((id) => count(pack, id)) || J.of.of[0])) { J.box = crateFor(J.of.of.find((id) => count(pack, id)) || J.of.of[0]); J.to = J.box ? beside(J.box.b) : null; if (J.box && !J.to) J.box = null; } J.word = 'home';
      if (J.box) { const w = go(dt, o, J.to, { near: 0.2, v: R.pace.home, face: faceTo(J.box.b.x, J.box.b.z), look: V.set(J.box.b.x, floor(J.box.b.x, J.box.b.z) + 0.6, J.box.b.z) }); if (w === 'lost') { J.box = null; J.lostHome = (J.lostHome || 0) + 1; if (J.lostHome > 2) toYou(); } if (w === 'there' && !partner.turning?.on) puts(); return; }
      if (crates().length && !J.lostHome) { J.over = 'full'; }
      // (no crate, or none with room: to you; and while you are in the lab, to its door)
      const y = G.indoors(me.pos) ? front : you(), d = len(pos(), y); if (!J.to || !J.hand || len(J.hand, y) > 2.5) { J.hand = [...y]; J.to = y; } const w = d < 2 ? 'there' : go(dt, o, J.to, { near: 1.7, v: d > 9 ? 2.6 : R.pace.home, look: people.headOf(me, E) }); if (d < 2) walk(dt, o, null, 0, { face: faceTo(...y), look: people.headOf(me, E) }); if (w === 'lost' || (w === 'there' && partner.speed < 0.2)) toYou();
    },
    puts(dt, o) { const b = J.box?.b; walk(dt, o, null, 0, { face: b ? faceTo(b.x, b.z) : faceTo(...you()), look: b ? V.set(b.x, floor(b.x, b.z) + 0.6, b.z) : people.headOf(me, E) }); if ((J.t -= dt) > 0) return; J.word = null; J.state = J.want != null && J.n >= J.want ? 'end' : 'pick'; if (J.want != null && J.n >= J.want) J.over = 'enough'; J.t = 0.3; J.box = null; J.trips++; },
    end(dt, o) { idle(dt, o); const how = J.over || (J.dusk ? 'dark' : J.want != null && J.n >= J.want ? 'enough' : 'none'); J = null; M.hold(null); W.stop(); done(how); },
  };
  // (light from them, each piece landing where it goes)
  function fly(list, to = null, more = {}) { const s = S(); return s ? s.fly(list, to || (() => wrist()), more) : 0.6; }
  function puts() { const c = J.box; let last = 0; for (const id of J.of.of) { const m = pour(pack, c.box, id); if (!m) continue; J.n += m; last = Math.max(last, fly([{ id, n: m, from: wrist().toArray() }], () => c.b.to((Math.random() - 0.5) * 0.5, 0.75, 0), { after: last ? last - 0.3 : 0, each: (_, __, at) => play(LANDS[id] || 'part laid', at) })); } S().changed(c); G.saved(); if (holds(J.of.of)) { J.box = null; if (!crateFor(J.of.of.find((id) => count(pack, id)))) J.over = 'full'; else return; } J.state = 'puts'; J.t = last + 0.45; J.box = c; }
  // (up the beam into your pack, and what has no room there down beside you)
  function toYou() { const at = wrist().toArray(), y = G.indoors(me.pos) ? front : null; for (const id of J.of.of) { const n = count(pack, id); if (!n) continue; takeOut(pack, id, n); J.n += n; if (y) { const s = out(15.5, 1.4); carry.ground.put(id, n, s[0], s[1]); } else { const { left } = carry.take(id, n, [at], { spread: [0.2, 0.1, 0.2] }); if (left) { const a = partner.heading; carry.ground.put(id, left, partner.pos.x + Math.sin(a) * 0.8, partner.pos.z + Math.cos(a) * 0.8); } } } J.state = 'puts'; J.t = 1.4; J.box = null; J.hand = null; J.to = null; G.saved(); }

  // ── building ── what is planned, one piece after another, never where you are at it yourself; what it takes comes out of the crates
  const mid = (p) => [(p.a[0] + p.b[0]) / 2, (p.a[1] + p.b[1]) / 2], inCrates = (id) => crates().reduce((n, c) => n + count(c.box, id), 0), have = (id) => count(pack, id) + inCrates(id), todo = (q) => !q.off && (!q.built || !!q.to);
  // (what a piece takes: big stones, or where there are too few of them small ones for all of it)
  const costOf = (Q, n) => { const q = plans().cost(Q, n), c = typeof q === 'number' ? { id: 'wood', n: q } : q; if (have(c.id) < c.n) for (const [o, k] of Object.entries(WORTH[c.id] || {})) if (have(o) >= c.n * k) return { id: o, n: c.n * k }; return c; };
  // (what it takes as the plan has it now, whatever it is paid in; and is it still the piece they set off for, for the same)
  const price = (Q, n) => { const c = plans().cost(Q, n); return typeof c === 'number' ? 'wood:' + c : c.id + ':' + c.n; }, same = (P) => { const p = plans().runs.includes(P.Q) && P.Q.pieces[P.q.n]; return p && todo(p) && p.ok && price(P.Q, P.q.n) === P.price ? p : null; };
  // (a piece that stands and was clawed at or leant on: made whole before anything new is put up. mendsum.js mendOf says what it takes)
  const hurt = () => isle.fence.hurts?.() || [], mendable = (w) => ({ id: w.id, a: [w.a[0], w.a[2]], b: [w.b[0], w.b[2]], built: true, ok: true }), asWhole = (c) => { if (have(c.id) < c.n) for (const [o, k] of Object.entries(WORTH[c.id] || {})) if (have(o) >= c.n * k) return { id: o, n: c.n * k }; return { id: c.id, n: c.n }; };
  function nextMend(from = pos(), r = 1e9) { let best = null, least = 1e9; for (const w of hurt()) { if (J?.bad.has('m' + w.id) || gather.job?.id === w.id) continue; const q = mendable(w), m = mid(q), c = asWhole(mendOf(w)), d = len(m, from); if (have(c.id) < c.n || d > r || onLine(q, ...you(), 0.9)) continue; if (d < least) { least = d; best = { mends: w.id, q, m, c }; } } return best; }
  const whole = (P) => { const w = hurt().find((k) => k.id === P.mends); return w && asWhole(mendOf(w)).n <= P.c.n ? w : null; }, still1 = (P) => (P.mends ? (whole(P) ? P.q : null) : same(P)), nameOfP = (P) => (P.mends ? 'm' + P.mends : (P.q.id || P.Q.points[0] + '.' + P.q.n));
  function nextPiece() { let best = null, least = 1e9; const p = pos(), y = gather.busy ? you() : null; for (const Q of plans().runs) { if (Q === plans().now) continue; for (const q of Q.pieces) { if (!todo(q) || !q.ok || J.bad.has(q.id || Q.points[0] + '.' + q.n)) continue; const m = mid(q), c = costOf(Q, q.n); if (have(c.id) < c.n || (y && len(m, y) < R.build.clear) || onLine(q, ...you(), 0.9)) continue; const d = len(m, p); if (d < least) { least = d; best = { Q, q, m, c, price: price(Q, q.n) }; } } } return best; }
  function nextHouse() { const s = S(); let best = null, least = 1e9; if (!s) return null; for (const b of s.recs.values()) { if (b.built || !b.K || s.full(b) || J.bad.has(b.id) || s.job?.b === b) continue; const w = wants(b.K.of, b.put), some = Object.keys(w).filter((id) => have(id) > 0); if (!some.length) continue; const d = len([b.x, b.z], pos()); if (d < least) { least = d; best = { b, w: Object.fromEntries(some.map((id) => [id, Math.min(w[id], have(id))])) }; } } return best; }
  const B1 = {
    sheds,
    pick(dt, o) {
      idle(dt, o); if ((J.t -= dt) > 0) return; const P = nextMend(J.at, J.mends ?? 1e9) || (J.mends ? null : nextPiece()), H = J.mends ? null : nextHouse(); J.P = P; J.H = P ? null : H; if (!P && !H) { J.over = hurt().length || plans().all().some((p) => todo(p) && p.ok) || [...(S()?.recs.values() || [])].some((b) => !b.built && b.K && !S().full(b)) ? 'short' : 'built'; J.state = 'end'; return; }
      // (what it takes: as much of it as they carry at a time, for this piece and the ones after it)
      // They go with what they could get, and come again for the rest: a load of big stones leaves no room for a log, and the rope may lie in another crate
      const need = P ? { [P.c.id]: P.c.n } : H.w, ids = Object.keys(need), lack = ids.filter((id) => count(pack, id) < need[id]), id = lack.find((k) => (room(pack, k) > 0 || spare(ids).length) && crateWith(k)); J.keeps = ids;
      if (P ? !lack.length : !id && ids.some((k) => count(pack, k) > 0)) { J.state = P ? 'walks' : 'carries'; J.to = null; return; } J.box = id ? crateWith(id, need[id]) : null; J.to = J.box && beside(J.box.b); if (!J.to) { J.over = 'short'; J.state = 'end'; return; } J.get = P ? { [id]: Math.max(P.c.n, Math.min(R.load[id] || 10, have(id))) } : H.w; J.state = 'fetch';
    },
    fetch(dt, o) { if (!crates().includes(J.box)) { J.state = 'pick'; J.t = 0.1; return idle(dt, o); } const b = J.box.b, w = go(dt, o, J.to, { near: 0.2, v: len(pos(), J.to) > 7 ? R.pace.out : 1.6, face: faceTo(b.x, b.z), look: V.set(b.x, floor(b.x, b.z) + 0.6, b.z) }); if (w === 'lost') { J.over = 'short'; J.state = 'end'; return; } if (w !== 'there' || partner.turning?.on) return; const put = stow(J.box, J.keeps), L = []; for (const [id, n] of Object.entries(J.get)) { const m = takeOut(J.box.box, id, Math.min(n - count(pack, id), room(pack, id))); if (m > 0) { into(id, m); L.push({ id, n: m, from: J.box }); } } S().changed(J.box); G.saved(); if (!L.length) { if (spare(J.keeps).length) { J.box = J.to = null; J.state = 'sheds'; return; } J.state = 'pick'; J.t = 0.3; return; } play('crate opens', b.to(0, 0.8, 0)); J.t = Math.max(put, fly(L)) + 0.3; J.state = 'taken'; },
    taken(dt, o) { const b = J.box.b; walk(dt, o, null, 0, { face: faceTo(b.x, b.z) }); if ((J.t -= dt) <= 0) { J.state = 'pick'; J.t = 0; } },
    // to the light of the piece, on the side of the lab, an arm's length off its line; the logs go over, it stands, and on along the line
    walks(dt, o) {
      const { m, c } = J.P, p = still1(J.P); if (!p || count(pack, c.id) < c.n) { J.state = 'pick'; J.t = 0.1; return idle(dt, o); }
      if (!J.to) { const l = len(p.a, p.b) || 1, nx = -(p.b[1] - p.a[1]) / l, nz = (p.b[0] - p.a[0]) / l, s = (lab.x - m[0]) * nx + (lab.z - m[1]) * nz >= 0 ? 1 : -1; J.to = [1.15, 1.6, 2.1, -1.3].map((d) => [m[0] + nx * d * s, m[1] + nz * d * s]).find(([x, z]) => !still(x, z, 2).some((k) => inside(k, x, z, BODY + 0.05)[0] > 0) && isle.waterDepthAt(x, z) < 0.6) || null; if (!J.to) { J.bad.add(nameOfP(J.P)); J.state = 'pick'; J.t = 0.1; return idle(dt, o); } }
      const at = V.set(m[0], floor(...m) + 0.8, m[1]), w = go(dt, o, J.to, { near: 0.3, v: len(pos(), J.to) > 7 ? R.pace.out : 1.6, face: faceTo(...m), look: at }); if (w === 'lost') { J.bad.add(nameOfP(J.P)); J.state = 'pick'; J.t = 0.1; return; } if (w !== 'there' || partner.turning?.on) return; if (onLine(p, ...you(), 0.42) || beastOn(p)) { J.wait = (J.wait || 0) + dt; if (J.wait > 6) { J.bad.add(nameOfP(J.P)); J.wait = 0; J.state = 'pick'; } return; }
      J.wait = 0; takeOut(pack, c.id, c.n); const last = fly([{ id: c.id, n: c.n, from: wrist().toArray() }], () => vec(m[0] + rnd(-0.3, 0.3), floor(...m) + 0.7, m[1] + rnd(-0.3, 0.3))); J.t = last; J.state = 'lays'; J.piece = J.P.mends ? null : [J.P.Q, J.P.q.n];
    },
    lays(dt, o) {
      if (J.P.mends) return mends(dt, o); const [Q, n] = J.piece, q = J.laid ? Q.pieces[n] : same(J.P); if (!q) { if (!J.laid) keep(J.P.c.id, J.P.c.n); Object.assign(J, { laid: false, state: 'pick', t: 0.1 }); return idle(dt, o); } const m = mid(q); walk(dt, o, null, 0, { face: faceTo(...m), look: V.set(m[0], floor(...m) + 0.8, m[1]) }); if ((J.t -= dt) > 0) return; if (J.laid) { J.laid = false; J.state = 'pick'; J.t = 0; return; }
      const c = J.P.c, ok = plans().build(Q, n); if (!ok) { into(c.id, c.n); J.bad.add(q.id || Q.points[0] + '.' + n); } else { if (ok.back) for (const [id, k] of Object.entries(ok.back)) keep(id, k); const at = V.set(m[0], floor(...m) + 0.6, m[1]).clone(); for (const [t, n] of c.id === 'wood' ? [[0, 'log set'], [0.3, 'log set'], [0.6, 'log set'], [0.95, 'rail laid']] : [[0.1, 'stone laid'], [0.45, 'stone laid'], [0.8, 'stone laid']]) G1.soon.push([t, () => play(n, at)]); J.n++; base.plan?.build?.(); G.saved(); } J.laid = true; J.t = Math.max(0.1, R.build.piece - 0.5);
    },
    carries(dt, o) { const { b, w } = J.H; if (b.built || S().full(b) || (S().recs.size && S().recs.get(b.id) !== b)) { J.state = 'pick'; J.t = 0.1; return idle(dt, o); } if (!J.to) { J.to = beside(b, 0.95); if (!J.to) { J.bad.add(b.id); J.state = 'pick'; return idle(dt, o); } } const r = go(dt, o, J.to, { near: 0.25, face: faceTo(b.x, b.z), look: b.to(0, b.tall * 0.4, 0, V) }); if (r === 'lost') { J.bad.add(b.id); J.state = 'pick'; J.t = 0.1; return; } if (r !== 'there' || partner.turning?.on) return; const left = wants(b.K.of, b.put), L = []; for (const id of Object.keys(w)) { const n = Math.min(left[id] || 0, count(pack, id)); if (n > 0) { takeOut(pack, id, n); b.put[id] = (b.put[id] || 0) + n; L.push({ id, n, from: wrist().toArray() }); } } if (!L.length) { J.state = 'pick'; J.t = 0.2; return; } b.air++; J.t = fly(L, () => b.to(rnd(-0.35, 0.35) * b.w, b.tall * rnd(0.15, 0.7), rnd(-0.35, 0.35) * b.d), { each: (id, n, at) => { b.seen += n; play(LANDS[id] || 'part laid', at); }, done: () => { b.air--; b.seen = Object.values(b.put).reduce((s, n) => s + n, 0); } }) + 0.4; J.state = 'put'; J.n++; G.saved(); },
    put(dt, o) { const b = J.H.b; idle(dt, o, faceTo(b.x, b.z)); if ((J.t -= dt) <= 0) { J.state = 'back'; J.to = null; } },
    // (off its ground, or it cannot rise)
    back(dt, o) { const b = J.H.b, d = Math.max(b.w, b.d) / 2 + 1.3; if (!J.to) { const a = Math.atan2(partner.pos.x - b.x, partner.pos.z - b.z); J.to = [b.x + Math.sin(a) * d, b.z + Math.cos(a) * d]; } const w = go(dt, o, J.to, { near: 0.4, v: 1.4 }); if (w) { J.state = 'pick'; J.t = b.built || !S().full(b) ? 0.2 : 1.6; } },
    end(dt, o) { idle(dt, o); const how = J.over || 'built'; J = null; W.stop(); done(how); },
  };
  // (written down as the logs are there: whole from then on)
  function mends(dt, o) {
    const { m, c } = J.P; walk(dt, o, null, 0, { face: faceTo(...m), look: V.set(m[0], floor(...m) + 1, m[1]) }); if ((J.t -= dt) > 0) return; if (J.laid) { J.laid = false; J.state = 'pick'; J.t = 0; return; }
    const w = whole(J.P), at = V.set(m[0], floor(...m) + 0.9, m[1]).clone(); if (!w) { keep(c.id, c.n); J.state = 'pick'; J.t = 0.1; return; } isle.fence.hurt(w.id, w.left - w.of); play(LANDS[c.id] || 'part laid', at); if (c.n > 1) G1.soon.push([0.35, () => play(LANDS[c.id] || 'part laid', at)]); J.n++; J.laid = true; J.t = 1.4; G.saved();
  }
  G1.soon = []; const beastOn = (p) => { const m = mid(p); return isle.near(m[0], m[1], 4, 'animals').animals.some((a) => a.air < 2 && [-1, 0, 1].some((k) => onLine(p, a.x + Math.sin(a.heading) * a.half * k, a.z + Math.cos(a.heading) * a.half * k, a.wide / 2 + 0.2))); };

  // ── keeping watch ── at the gate, inside it, or where the land by the base lies highest; looking round, and calling what comes
  // (is there a lookout: up there, lookout.js)
  const high = (dt, o) => { const Q = G.of.defence?.lookout, g = Q?.watch(dt); if (!g) return false; if (g.to && !Q.up(partner)) { if (go(dt, o, g.to, { near: 0.2, v: len(pos(), g.to) > 7 ? R.pace.out : 1.6 }) === 'lost') Q.cannot(); } else { if (W.goal) W.stop(); walk(dt, o, g.to, g.v, { face: g.face, look: g.look }); } if ((J.look = (J.look || 0) - dt) <= 0) { J.look = 0.5; watchful(); } J.state = 'pick'; return true; };
  const T1 = {
    pick(dt, o) { if (high(dt, o)) return; idle(dt, o); const L = watchSpots({ lab, out: lab.out, gates: plans().all().filter((p) => p.gate && p.built), height: floor, free, from: R.watch.from, to: R.watch.to }); J.spots = L; J.k = 0; J.state = 'go'; },
    go(dt, o) { if (high(dt, o)) return; const s = J.spots[J.k]; if (!s) { J.spots = [[...pos(), partner.heading]]; J.k = 0; J.state = 'looks'; return idle(dt, o); } const w = go(dt, o, s, { near: 0.25, v: len(pos(), s) > 7 ? R.pace.out : 1.6, face: s[2] }); if (w === 'lost') J.k++; if (w === 'there') { J.state = 'looks'; J.t = 0; } },
    looks(dt, o) {
      if (high(dt, o)) return; const s = J.spots[J.k] || [...pos(), 0]; if (len(pos(), s) > 1.6) { J.state = 'go'; return idle(dt, o); }
      // (what is coming: their eyes stay on it; else round from one side to the other, now and then right about)
      const a = J.sees && len([J.sees.x, J.sees.z], pos()) < R.watch.sees ? J.sees : null; if (a) { walk(dt, o, null, 0, { face: Math.abs(Math.atan2(Math.sin(faceTo(a.x, a.z) - partner.heading), Math.cos(faceTo(a.x, a.z) - partner.heading))) > 0.7 || J.turns ? (J.turns = true, faceTo(a.x, a.z)) : null, look: V.set(a.x, a.y + 1, a.z) }); if (J.turns && Math.abs(Math.atan2(Math.sin(faceTo(a.x, a.z) - partner.heading), Math.cos(faceTo(a.x, a.z) - partner.heading))) < 0.12) J.turns = false; }
      else { if ((J.t -= dt) <= 0) { J.t = rnd(...R.watch.turn); J.side = -(J.side || (Math.random() < 0.5 ? 1 : -1)); J.face = s[2] + J.side * rnd(0.35, 1.15) + (Math.random() < 0.14 ? Math.PI : 0); J.up = rnd(0.4, 2); } const h = J.face + Math.sin(G1.t * 0.7) * 0.35; walk(dt, o, null, 0, { face: J.face, look: V.set(partner.pos.x + Math.sin(h) * 14, partner.pos.y + 1.5 + J.up, partner.pos.z + Math.cos(h) * 14) }); }
      if ((J.look = (J.look || 0) - dt) > 0) return; J.look = 0.5; watchful();
    },
  };
  const marks = new Map(), called = new Map();
  function watchful() {
    const p = pos(), r = dark() ? R.watch.dark : R.watch.sees, now = G1.t; let near = null, least = 1e9; if (afraid()) for (const a of isle.near(p[0], p[1], r, 'animals').animals) { if (!hunts(a)) continue; const d = len([a.x, a.z], front); if (d < least) { least = d; near = a; } }
    if (near) { const id = 'watch' + near.id, t = called.get(near.id) ?? -1e9; J.sees = near; carry.map?.mark?.(id, { x: near.x, z: near.z, kind: 'spot', name: near.name || 'A hunter', quiet: marks.has(near.id) }); marks.set(near.id, now); if (now - t > R.watch.again && say(least < 24 ? 'look out' : 'its watching us')) called.set(near.id, now); } else J.sees = null;
    for (const [k, t] of marks) if (now - t > 6) { marks.delete(k); carry.map?.unmark?.('watch' + k); if (now - (called.get(k) ?? -99) < 90 && !marks.size) say('its gone'); }
  }
  const W1 = { pick(dt, o) { J.state = 'stands'; idle(dt, o); }, stands(dt, o) { const d = len(pos(), J.at); J.goes = d > (J.goes ? 0.6 : 2.2); if (J.goes) { if ((J.rests = (J.rests || 0) - dt) > 0) return idle(dt, o); const w = go(dt, o, J.at, { near: 0.5, v: d > 7 ? R.pace.out : 1.5 }); if (w === 'lost') { /* (an animal lies before the gate: again in a while. Only when that has not helped do they stay where they are) */ if ((J.lost = (J.lost || 0) + 1) > 8) { J.at = pos(); J.lost = 0; } else { J.rests = 6; W.stop(); } } return; } J.lost = 0; if (W.goal) W.stop(); idle(dt, o); } };
  const KIND = { gather: G1, build: B1, watch: T1, wait: W1 }; G1.t = 0;

  // ── broken off in the middle of something ── nothing of it is lost: the logs on their way are theirs again, and a tree that is going over is still cut up, and lies there as a heap
  const lying = []; function heap(n, x, z) { const h = carry.ground.put('wood', n, x, z); if (J) J.left.push({ id: 'wood', x: h.x, z: h.z }); }
  function breaks() { M.stop(); W.stop(); if (!J) return; if (J.rest) { heap(J.rest.n, J.rest.x, J.rest.z); J.rest = null; } if (J.fall && J.state === 'falls') lying.push({ f: J.fall, t: 0, J }); if (J.state === 'lays' && !J.laid) into(J.P.c.id, J.P.c.n); Object.assign(J, { fall: null, thing: null, box: null, laid: false, to: null, state: 'pick', t: 0.2 }); }
  function lies(dt) { for (let i = lying.length; i--;) { const L = lying[i], f = L.f; if (f.over) { lying.splice(i, 1); continue; } if (!f.lies || (L.t += dt) < 0.8) continue; const { from: a, to: b } = f.lies, x = a[0] + (b[0] - a[0]) * 0.3, z = a[2] + (b[2] - a[2]) * 0.3; f.gone(1.2); if (L.J === J) heap(f.n, x, z); else carry.ground.put('wood', f.n, x, z); lying.splice(i, 1); G.saved(); } }

  // ── something hunts near them ── home, running; and back to it when it has been gone a while. Somebody told to wait runs as well: as soon as one is after them, has struck them, or is that near with no fence between. They stay in till it is
  // over (at night: till it is light), and then go back to the place where they were told to wait
  // (home: close by the lab's door, on its own ground, where nobody is hunted: people.js safe; else before the door)
  const homeAt = () => { const w = Math.atan2(lab.out[0], lab.out[1]), r = lab.r + 0.3; for (const k of [1.7, -1.7, 2.4, -2.4, 1.1, -1.1]) { const q = [lab.x + Math.sin(w + k / r) * r, lab.z + Math.cos(w + k / r) * r]; if (ways.clear(...out(15, -k), ...q)) return q; } return front; };
  const sheltered = () => G.indoors(partner.pos) || len(pos(), [lab.x, lab.z]) < lab.r + 0.55, after = () => (afraid() && isle.hunters ? isle.hunters(...pos(), R.flee.sees).find((m) => m.who === 1 && m.mind === 'stalking') : null) || null;
  const fenced = (a) => { const [x, z] = pos(), side = (p, q, u, v) => (q[0] - p[0]) * (v - p[1]) - (q[1] - p[1]) * (u - p[0]); return plans().all().some((p) => p.built && !p.off && !(p.gate && gateOf(p.id)?.open) && side(p.a, p.b, x, z) * side(p.a, p.b, a.x, a.z) < 0 && side([x, z], [a.x, a.z], ...p.a) * side([x, z], [a.x, a.z], ...p.b) <= 0); };
  // (no way home, and none to you: off, to where it is farthest from what is after them)
  const awayFrom = (a) => { const p = pos(); let best = null, most = -1; for (const d of [8, 4]) { for (let k = 0; k < 16; k++) { const w = k * Math.PI / 8, q = [p[0] + Math.sin(w) * d, p[1] + Math.cos(w) * d], l = len(q, [a.x, a.z]) - 0.3 * Math.max(0, len(q, front) - len(p, front)); if (l > most && isle.waterDepthAt(...q) < 0.5 && ways.clear(...p, ...q)) { most = l; best = q; } } if (best) break; } return best; };
  function flees(dt, others) {
    const waits = J?.kind === 'wait';
    if (!run) {
      if (!J || (looks -= dt) > 0 || (J.kind === 'watch' && (len(pos(), front) < 12 || G.of.defence?.lookout?.up(partner)))) return false; looks = 0.4;
      const hp = G.of.danger?.mate?.health ?? null, hit = J.hp != null && hp < J.hp - 0.5; J.hp = hp; if (!waits) threat = afraid() ? hunter(R.flee.at) : null; else if (J.hid) threat = null; else if (sheltered()) return false; else { threat = after() || (afraid() ? hunter(hit ? R.flee.off : R.flee.at) : null); if (threat && threat.who !== 1 && !hit && fenced(threat)) threat = null; }
      if (!threat && !J.hid) return false; breaks(); run = { t: 0, how: 'home', to: homeAt(), clear: 0, in: false, again: 0, night: dark(), cry: !threat ? null : hit ? ['im hurt', "I'm hurt!"] : !waits && len(you(), pos()) < 30 ? ['run'] : ['help me', 'Help me!'], cries: 8 }; J.hid = waits; looks = 0;
    }
    if ((looks -= dt) <= 0) { looks = 0.5; threat = (waits && after()) || hunter(R.flee.off) || (waits && afraid() ? hunter(R.flee.off, J.at) : null); run.clear = threat ? 0 : run.clear + 0.5; run.night ||= dark(); if (run.cry && (say(run.cry[0], { text: run.cry[1] }) || --run.cries <= 0)) run.cry = null; } if (M.busy && M.step(dt, others)) return true;
    const p = pos(), eyes = threat && V.set(threat.x, (threat.y ?? partner.pos.y) + 1, threat.z), stands = () => { if (W.goal) W.stop(); if (threat) walk(dt, others, null, 0, { face: faceTo(threat.x, threat.z), look: eyes }); else idle(dt, others); };
    if (run.how === 'away') { if ((run.again -= dt) <= 0) Object.assign(run, { how: 'home', to: homeAt(), in: false }); else { if (threat && (!run.off || len(p, run.off) < 0.6 || (run.turn -= dt) <= 0)) { run.off = awayFrom(threat); run.turn = 1.3; } if (threat && run.off) walk(dt, others, run.off, R.pace.flee); else stands(); } }
    else {
      if (run.how === 'you' && !run.to) run.to = you(); if (run.how === 'you' && len(run.to, you()) > 1.5) run.to = you(); const near = run.how === 'you' ? 2 : 0.1, d = len(p, run.to); run.in = d < near + (run.in ? 0.9 : 0.1); if (run.in) stands();
      else if (go(dt, others, run.to, { near, v: threat || d > 7 ? R.pace.flee : 2 }) === 'lost') { if (run.how === 'home' && d < 3) run.to = p; else if (run.how === 'home' && !G.indoors(me.pos)) Object.assign(run, { how: 'you', to: you() }); else Object.assign(run, { how: 'away', off: null, again: 8 }); }
    }
    if (run.clear >= R.flee.secs && !(waits && (dark() || (run.how === 'home' && !run.in))) || (!waits && run.in && (run.t += dt) > 40)) { const quiet = waits && run.night; run = null; looks = 2; if (J) { J.hid = false; J.goes = waits && len(p, J.at) > 2.2; } W.stop(); if (!quiet) say('that was close'); } return true;
  }

  const Jobs = {
    get job() { return J; }, pack, going: W, M, get running() { return !!run && !run.in; }, get home() { return homeAt(); }, get sees() { return J?.sees || null; }, hunter, crates, crateFor, beside, go, idle, front, find,
    get doing() { const D = R.doing; if (!J) return ''; if (run) return run.how === 'you' ? (run.in ? D.byyou : D.toyou) : run.how === 'away' ? D.away : J.kind === 'wait' && run.in ? (dark() ? D.night : D.in) : D.flee; if (J.kind === 'wait' && J.goes) return D.back; if (J.kind === 'gather') return J.word === 'home' && J.state === 'home' ? D.home : D[J.of.id] || 'Gathering'; if (J.kind === 'build' && (J.mends || J.P?.mends)) return D.mend; return D[J.kind] || ''; },
    start(kind, { of = null, want = null, at = null, n = 0, left = [], hid = false, mends = null } = {}) { Jobs.stop(); J = { kind, of, want, n, mends, left: [...left], at: at || (kind === 'wait' ? pos() : len(pos(), front) < 70 ? front : pos()), state: 'pick', t: 0.4, hid /* (they had run home from there: kept, for a page opened again in the night) */, bad: new Set(), trips: 0, dark0: dark(), dusk: false }; if (of?.tool) M.ready().catch((e) => { console.error(e); G.oops?.('Your partner has no tool: ' + e.message); J = null; }); },
    stop() { if (!J && !run) return; breaks(); M.hold(null); for (const k of marks.keys()) carry.map?.unmark?.('watch' + k); marks.clear(); J = null; run = null; },
    get mendable() { return hurt().length > 0; }, mendNear: (from, r) => !J && !!nextMend(from, r),
    // (somebody else has them for a while, on the way home and back: they go on with it after that)
    breaks,
    // (walked off the ground of something: they stay where they are now)
    moved() { if (run) run.to = pos(); else if (J?.kind === 'wait') J.at = pos(); else if (J?.kind === 'watch' && J.spots?.[J.k]) J.spots[J.k] = [...pos(), J.spots[J.k][2]]; },
    tick(dt) { G1.t += dt; if (lying.length) lies(dt); for (let i = G1.soon.length; i--;) if ((G1.soon[i][0] -= dt) <= 0) G1.soon.splice(i, 1)[0][1](); },
    step(dt, others) {
      if (!J) return M.busy ? M.step(dt, others) : false; const inside_ = J.kind === 'wait' ? false : leaves(dt, others); if (inside_ === null) return false; if (inside_) return true; if (flees(dt, others)) return true; if (M.busy && M.step(dt, others)) return true;
      if (J.kind === 'gather' && !J.dark0 && !J.dusk && dark()) { J.dusk = true; say('its getting dark'); } KIND[J.kind][J.state](dt, others); return true;
    },
    // (what is under way when the page is shut is not lost: the logs of a tree that goes over lie there as a heap, and those on their way into a piece of the fence are still theirs)
    plain() { const has = new Map(pack.slots.filter(Boolean).map((q) => [q.id, q.n])); if (J?.state === 'lays' && !J.laid) has.set(J.P.c.id, (has.get(J.P.c.id) || 0) + J.P.c.n); const put = (n, x, z) => ({ id: 'wood', n, x: +x.toFixed(2), z: +z.toFixed(2) }), due = [...(J?.rest ? [put(J.rest.n, J.rest.x, J.rest.z)] : []), ...[...(J?.fall && J.state === 'falls' ? [J.fall] : []), ...lying.map((L) => L.f)].filter((f) => !f.over).map((f) => put(f.n, f.lies ? f.lies.from[0] : f.t.x + 0.9, f.lies ? f.lies.from[2] : f.t.z))];
      return { pack: [...has], ...(due.length ? { lying: due } : {}), ...(J ? { job: { kind: J.kind, of: J.of?.id || null, want: J.want, n: J.n, at: J.at.map((v) => +v.toFixed(2)), ...(J.hid ? { hid: true } : {}), left: [...J.left, ...due].map((q) => ({ id: q.id, x: +q.x.toFixed(2), z: +q.z.toFixed(2) })) } } : {}) }; },
  };
  return Jobs;
}
