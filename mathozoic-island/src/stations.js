// WHAT STANDS AT THE BASE: crates, workbench, smelter, trough ... placed from above as light (placing.js), built on foot at the light, drawing on every crate at the base, and used. One of
// systems.js's. A NEW KIND OF BUILDING is a row in rules_things.js BUILDINGS and one call, from its own system's make(G):
//   G.of.stations.kind('crank', { tall, round, load(), model(foot), at(b, obj), step(b, dt), sign(b, S), use(b), gone(b), empty(b), can(b) })          README.md, "Adding a building"
//     model(foot)    its look, an Object3D: y 0 the level it sits at, x across, z deep, its front toward +z. foot.ground(x, z): how far the ground lies under that (0 or less), foot.seed
//     load()         what has to be fetched before model() can be called, a promise          tall, round: how high it is; round: animals and people go round it as round a drum
//     at(b, obj)     it stands: just built, or there when the game is opened: lamps, fires, what it does from now on          step(b, dt)    each frame while it stands
//     sign(b, S)     what its sign says: S.text, S.dull, S.key; false: no sign now          use(b)    E at it (or a tap)          both left out: nothing to use
//     seat(b)        { y, low }: the level it sits at, where that is not the ground's (a water wheel: the river's)          allows: ['water', 'cliff']  what else would keep it from standing there and does not
//     snaps(p)       while it hangs from the pointer: the good place near there, { x, z, turn }, or null (a water wheel: along the river)
//     gone(b)        it is taken down          empty(b)    why it cannot be yet, in words ("Empty it first"), or what else comes back with it: { id: n }          can(b)    why it cannot be placed there
//     own: true      its light is worked at by whoever's it is (farm.js: planted, not built): no sign of the stations' at it. S.spent(b): that light is gone, nothing comes back
//   b: { id, kind, x, z, turn, y (the level it sits at), low, obj, built, data }          b.data is the kind's own, plain and small: it is in the save          b.to(x, y, z) -> a place of its own in the world
//   S.all(kind) what stands of a kind      S.stores.have/take/put(…, at) yours and the crates'      S.fly(list, to) things going over as light      S.give(id, n, from, at) up the beam, else crates, else the ground
//   S.page.open(b, …)  the page of light every station shares (station.js)      S.draws()  power in use now, S.power()  the units free (?power=5 for trying, else the power system's)
// A BUILDING'S LIFE: light with its footprint on the ground -> what it takes goes in, in as many loads as it needs, each counted at once -> everyone steps off, it rises out of the light -> it stands.
import * as THREE from 'three';
import { ItemView } from '../../labs/holo-ui/items.js?v=6';
import { add, count } from '../../labs/holo-ui/logic.js?v=9';
import { known, programs } from '../../labs/dino/gpuwait.js?v=1';
import { apart, toOwn, toWorld, headingOf } from '../../labs/dino/footprint.js?v=2';
import { inside } from '../../labs/dino/walk.js?v=6';
import { BUILDINGS, LAB } from './rules_things.js?v=11';
import { STATIONS as R } from './rules_stations.js?v=3';
import { makeStores, makeNear, load, wants } from './stores.js?v=11';
import { pockets } from './pens.js?v=2';
import { sideOf } from './reach.js?v=20';
import { askBuild, holds, moved } from './stationsum.js?v=12';
import { list as said, word, many } from './say.js?v=11';
import { met } from './way.js?v=8';
import { lightOf, rising, footOn } from './glow.js?v=6';
import { makePlacing } from './placing.js?v=15';
import { makeStation } from './station.js?v=18';
import { joinWorks } from './works.js?v=20';
import { joinCrates } from './crates.js?v=17';
import { KINDS } from './kinds.js?v=6';
import { going, sleptOn } from './batch.js?v=12';
import { joinTrough } from './trough.js?v=11';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), sum = (o) => Object.values(o).reduce((s, n) => s + n, 0), NONE = { x: 0, y: 0, mag: 0 }, CLEAR = 0.62, LANDS = { wood: 'log set', board: 'log set', stick: 'log set', stone: 'stone laid', rock: 'stone laid', rope: 'vine wound', vine: 'vine wound' };
// WHAT ELSE STANDS THERE, for one that is to be placed: every station's own footprint, standing or still light (but `not`, the one being moved), and whatever solid is none of theirs: an old skeleton (oldbones.js)
export const besides = (recs, solid, foot, not = null) => [...[...recs.values()].filter((b) => b.K && b.id !== not).map((b) => foot(b.K, b)), ...solid.filter((b) => !recs.has(b.id))];
export async function make(G) {
  const { scene, camera, renderer, isle, carry, gather, sounds, me, partner, view, ways, input, lab } = G, kinds = new Map(), recs = new Map(), V = new THREE.Vector3(), play = (n, v) => sounds.play(n, v ? { at: v } : {}), floor = (x, z) => isle.heightAt(x, z), mine = () => [me.pos.x, me.pos.z]; let next = 1, J = null, S = null, news = null;
  const saved = () => G.saved(), oops = (what, e) => { console.error(e); G.oops?.(`${what}: ${e.message || e}`); };

  // ── what there is to build with ── yours, then the crates that count at a place: all inside the same fence, or with none round it those near by
  let yards = [], yardsAt = -9; const door = [lab.x + lab.out[0] * 16, lab.z + lab.out[1] * 16], placeOf = (at) => (Math.hypot(at[0] - lab.x, at[1] - lab.z) < lab.r + 0.5 ? door : at);
  function yardOf(at) { const now = performance.now() / 1000; if (now - yardsAt > 2) { yardsAt = now; const L = G.base.plans.all().filter((p) => p.built); yards = L.length ? pockets({ walls: L.filter((p) => !p.gate).map((p) => [p.a, p.b]), gates: L.filter((p) => p.gate).map((p) => [p.a, p.b]), lab: { x: lab.x, z: lab.z, r: lab.r } }) : []; } return yards.find((y) => y.has(at[0], at[1])) || null; }
  function crates(at0) { const at = placeOf(at0), y = yardOf(at), d = (c) => Math.hypot(c.b.x - at[0], c.b.z - at[1]); return S.boxes().filter((c) => (y ? y.has(c.b.x, c.b.z) : d(c) < R.noFence)).sort((a, b) => d(a) - d(b)); }
  const stores = makeStores({ yours: carry.inv, crates });

  // ── the kinds, and what is built of them ──
  const foot = (K, b) => ({ id: b.id, x: b.x, z: b.z, turn: b.turn || 0, w: K.w, d: K.d, tall: K.tall || 1, round: !!K.round });
  // (WEAPONS: `solid` [wide, deep] in a kind: what stands in one's way, where that is less than the ground it takes: a ballista is stepped up to between its feet)
  const solid = (K, b) => (K.solid ? { ...foot(K, b), w: K.solid[0], d: K.solid[1] } : foot(K, b));
  let tries = null;          // (?built=, below: a kind that a later system brings stands there from then on)
  function kind(id, spec = {}) { const B = { ...BUILDINGS[id], ...spec }, K = { ...B, id, w: B.foot[0], d: B.foot[1], tall: B.tall || 1 }; kinds.set(id, K); for (const b of recs.values()) if (b.kind === id) join(b, K); tries?.(id); return K; }
  // (on the map; and nothing that lies loose is laid out, or comes back, where one stands)
  const mark = (b, quiet = false) => carry.map?.mark?.(b.id, { x: b.x, z: b.z, kind: b.kind === 'crate' ? 'crate' : 'building', name: b.K.name, quiet });
  isle.loose?.bar?.((x, z, r) => { for (const b of recs.values()) if (b.built && b.K && apart(b, x, z) < (r || 0)) return true; return false; });
  function join(b, K) { b.K = K; Object.assign(b, { w: K.w, d: K.d, tall: K.tall, round: !!K.round }); if (b.built) { if (!isle.build.get(b.id)) isle.build.put(solid(K, b)); mark(b, true); } }
  function rec(q) { if (BUILDINGS[q.kind]?.made && !q.built) { q.paid = true; if (Object.keys(q.put || {}).some((id) => id !== q.kind)) q.put = { [q.kind]: 1 }; /* (a save from before it was made at the fabricator: metal was in it already) */ } const b = { id: q.id, kind: q.kind, x: q.x, z: q.z, turn: q.turn || 0, put: q.put || {}, paid: !!q.paid, built: !!q.built, data: q.data || {}, obj: null, light: null, mark: null, y: 0, low: 0, seen: 0, air: 0, to(x, y, z, v = new THREE.Vector3()) { const p = toWorld(b, x, z); return v.set(p[0], b.y + y, p[1]); } }; b.seen = sum(b.put); recs.set(b.id, b); const K = kinds.get(b.kind); if (K) join(b, K); return b; }
  const full = (b) => !Object.keys(wants(b.K.of, b.put)).length, all = (k) => [...recs.values()].filter((b) => b.built && b.kind === k);

  // ── how it looks ── made the first time you are near, or above it. The light is drawn from the very thing that will stand there
  const seat = (K, b) => { if (typeof K.seat === 'function') return K.seat(b); const s = isle.build.seat(foot(K, b)); return K.seat === 'middle' ? { y: floor(b.x, b.z), low: 0.1 } : s; }, seatOf = (b) => { const s = seat(b.K, b); b.y = s.y; b.low = s.low; };
  const make1 = (K, b) => K.model({ ground: (x, z) => { const p = toWorld(b, x, z); return Math.min(0, floor(p[0], p[1]) - b.y); }, seed: (+String(b.id).slice(1) || 7) * 13 + 5, b }), lay = (o, b) => { o.position.set(b.x, b.y, b.z); o.rotation.y = headingOf(b); o.updateMatrixWorld(true); };
  const drop = (o) => { if (!o) return; o.removeFromParent(); o.traverse((q) => { if (q.isMesh && !q.geometry.userData.kept) q.geometry.dispose(); }); };
  // (what it is drawn by is made ready before it is drawn: first seen and first needed in one frame, a base of a saved game held the picture up for more than half a second)
  let unseen = 0; function shown(o) { if (!renderer?.compileAsync || !o.visible) return; const list = [], frame = () => new Promise((go) => requestAnimationFrame(go)); o.traverse((q) => { if (q.material) list.push(q); }); o.visible = false; unseen++; programs(renderer, list, camera, scene).then(() => known(renderer, frame)).catch((e) => console.warn('a building, not made ready ahead', e)).finally(() => { o.visible = true; unseen--; }); }
  // (its model did not come, as when a phone is between two masts: it is tried again after a while, and said once, when it has failed twice)
  async function dress(b) {
    if (b.dressing || b.obj || !b.K) return; b.dressing = true; const K = b.K; try { await K.load?.(); if (recs.get(b.id) !== b) return; seatOf(b); b.obj = make1(K, b); b.obj.name = b.kind; lay(b.obj, b); b.high = Math.max(K.tall, new THREE.Box3().setFromObject(b.obj).max.y - b.y); /* (as high as it really is: it rises to its very top) */ if (b.built) { scene.add(b.obj); K.at?.(b, b.obj); shown(b.obj); } else { b.light = lightOf(b.obj); lay(b.light.group, b); b.light.seat(b.y - b.low, b.high + b.low); b.mark = footOn(foot(K, b), floor); scene.add(b.light.group, b.mark.group); } b.failed = 0; } catch (e) { b.failed = (b.failed || 0) + 1; b.again = performance.now() + (b.failed > 1 ? 10000 : 3000); if (b.failed === 2) oops('A ' + K.name.toLowerCase() + ' could not be drawn', e); else console.warn(b.kind, 'could not be drawn', e); } finally { b.dressing = false; }
  }
  function undress(b) { b.light?.dispose(); b.mark?.dispose(); b.up?.done(); drop(b.obj); b.obj = b.light = b.mark = b.up = null; }
  const near = (b, r) => Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < r;

  // ── placed, moved, taken away ── (placing.js, from above)
  const others = (not) => besides(recs, isle.build.list(), foot, not);
  // why it cannot stand there: the island's reasons, a fence drawn across it, and the kind's own; [] if it can
  function can(k, x, z, turn, not = null) { const K = kinds.get(k), b = { id: not || 'new', x, z, turn }, q = foot(K, b), r = isle.build.can(q, others(not)), why = r.why.filter((w) => !K.allows?.includes(w)).map((w) => (w === 'building' && r.ids.some((id) => String(id).startsWith('bones ')) && !r.ids.some((id) => recs.has(id)) ? { say: 'Old bones lie there' } : w)); for (const p of G.base.plans.all()) if (!p.off && !why.includes('fence')) { const n = Math.ceil(Math.hypot(p.b[0] - p.a[0], p.b[1] - p.a[1]) / 0.25); for (let i = 0; i <= n; i++) if (apart(q, p.a[0] + (p.b[0] - p.a[0]) * i / n, p.a[1] + (p.b[1] - p.a[1]) * i / n) < 0.25) { why.push('fence'); break; } } const own = K.can?.(q, not); if (own) why.push({ say: own }); if (G.of.ropes?.bridge?.meets(q)) why.push({ say: 'The rope bridge is there' }); for (const p of isle.planted?.near(x, z, 3) || []) if (apart(q, p.x, p.z) < (p.what === 'bush' ? 0.7 : 0.9)) { why.push({ say: `A ${p.what} grows there` }); break; } return { ok: !why.length, why, ids: r.ids || [] }; }
  function place(k, x, z, turn) { if (!can(k, x, z, turn).ok) return null; const b = rec({ id: 'b' + next++, kind: k, x, z, turn }); dress(b); saved(); return b; }
  function move(b, x, z, turn) { if (b.built || !can(b.kind, x, z, turn, b.id).ok) return false; undress(b); moved(b, { x, z, turn }); dress(b); saved(); return true; }
  // (light: what is in it comes back. Built: all it took, and what lies in it; or the reason why not yet, in words)
  function away(b) {
    let back = b.built ? Object.fromEntries(Object.entries(b.K.of).map(([id, n]) => [id, Math.floor(n * R.back)])) : { ...b.put }; if (b.built) { const e = b.K.empty?.(b); if (typeof e === 'string') return e; for (const [id, n] of Object.entries(e || {})) back[id] = (back[id] || 0) + n; delete b.data.out; delete b.data.q; /* (given once: hands still at work on it have nothing more to give) */ } if (J && J.b === b) stop(); if (S.page?.at === b) S.page.stop(); deals.delete(b.id);
    recs.delete(b.id); if (b.built) { b.K.gone?.(b); isle.build.take(b.id); carry.map?.unmark?.(b.id); play('piece down', b.to(0, 0.5, 0)); } const spots = Array.from({ length: 5 }, (_, i) => b.to((i - 2) * b.w * 0.2, b.tall * 0.4, 0).toArray()); undress(b); for (const [id, n] of Object.entries(back)) if (n > 0) give(id, n, spots, [b.x, b.z]); saved(); return null;
  }

  // ── things going over as light ── [{ id, n, from: a crate | null | a place }]; to(i): where each goes. So many figures at the most, however many things
  const air = [], soon = [];
  function fly(list, to, { each = null, done = null, after = 0 } = {}) {
    const total = list.reduce((s, q) => s + q.n, 0), k = Math.max(1, total / R.most); let i = 0, last = after; for (const q of list) { let left = q.n; while (left > 0.001) { const n = Math.min(left, k); left -= n; const v = new ItemView(q.id, { order: 67 }); v.group.visible = false; v.dim = 2; scene.add(v.group); air.push({ v, id: q.id, n, t: -(after + i * R.every), src: q.from, from: null, to: to(i, q.id), each }); last = after + i * R.every + R.fly; i++; } }
    if (done) air.push({ t: -last, done }); return last;
  }
  const fromOf = (s) => (!s ? carry.A.wristAt(new THREE.Vector3()).clone() : s.isVector3 ? s.clone() : Array.isArray(s) ? new THREE.Vector3(...s) : s.b.to(0, 0.85, 0));
  function flights(dt) { for (let i = air.length; i--;) { const l = air[i]; l.t += dt; if (l.done) { if (l.t >= 0) { air.splice(i, 1); l.done(); } continue; } if (l.t <= 0) continue; if (!l.from) { l.from = fromOf(l.src); if (l.src && l.src.b) S.lit?.(l.src); } const k = l.t / R.fly, g = l.v.group; if (k >= 1) { air.splice(i, 1); g.removeFromParent(); l.v.dispose(); l.each?.(l.id, l.n, l.to); continue; } const e = k * k * (3 - 2 * k); g.visible = true; g.position.lerpVectors(l.from, l.to, e); g.position.y += Math.sin(k * Math.PI) * 0.55; l.v.size = (0.2 + 0.4 * Math.sin(Math.min(1, k * 1.2) * Math.PI / 2)) * clamp(camera.position.distanceTo(g.position) / 1.6, 0.12, 1); /* (small before your own eyes) */ l.v.turn += dt * 5; l.v.update(dt, Math.min(1, k * 6) * Math.min(1, (1 - k) * 5)); } }
  // what is made or comes back: up the beam into what you carry; what has no room into the crates here; what has none there lies on the ground
  function give(id, n, spots, at, o = {}) {
    const L = spots[0]?.length ? spots : [spots], { taken, left } = carry.take(id, n, L, { spread: [0.6, 0.25, 0.6], secs: Math.min(2.4, 0.4 + n * 0.12), ...o }); let rest = left ?? 0; for (const c of rest ? crates(at) : []) { const m = add(c.box, id, rest); if (m) { fly([{ id, n: m, from: L[0] }], () => c.b.to(0, 0.8, 0)); S.changed(c); } if (!(rest -= m)) break; }
    if (rest) { const a = Math.atan2(me.pos.x - at[0], me.pos.z - at[1]), d = 1.1; carry.ground.put(id, rest, me.pos.x + Math.sin(a) * d, me.pos.z + Math.cos(a) * d); } return { taken, rest };
  }
  // paid out of what you carry and the crates, and seen to go: the places it came from, or null and nothing is touched
  function spend(of, at) { const L = stores.take(of, at); if (!L) return null; carry.A.changed(); const own = {}; for (const q of L) if (q.from) S.changed(q.from); else own[q.id] = (own[q.id] || 0) + q.n; Object.entries(own).slice(0, 3).forEach(([id, n], i) => soon.push([i * 1.1, () => carry.beam.flash('−' + many(id, n))])); return L; }

  // ── on foot ── at the light: what it takes goes over, load by load
  const deals = new Map(), capsule = (b) => { const w = b.w / 2, d = b.d / 2, r = Math.min(w, d); return { x: b.x, z: b.z, r, half: Math.max(w, d) - r, heading: headingOf(b) + (w > d ? Math.PI / 2 : 0) }; };
  const dealt = (b) => { if (!deals.has(b.id) || !holds(deals.get(b.id), (id) => stores.have(id, [b.x, b.z]))) deals.set(b.id, askBuild({ name: b.K.name, of: b.K.of, have: (id) => stores.have(id, [b.x, b.z]) }, { grade: G.grade(), turns: G.turns })); return deals.get(b.id); };
  const more = {
    get busy() { return !!J || !!S.page?.on; }, get page() { return !!S.crate?.up || (!!S.page?.up && (carry.A.W < 700 || !!carry.A.touch)); }, get arms() { return S.page?.job?.state === 'work'; }, use(t) { if (t.b.built) { t.b.K.use?.(t.b); return; } begin(t.b); }, stop: () => stop(),
    here(p, out) { if (J || S.page?.on) return; for (const b of [...recs.values(), ...S.fixed]) { if (!b.K || (b.K.own && !b.built) || Math.hypot(b.x - p.x, b.z - p.z) > 6) continue; if (b.built) { if (b.K.use && !b.up && b.K.may?.(b) !== false) out.push({ kind: 'station', id: b.id, ...capsule(b), reach: b.K.reach || R.reach, beside: b.K.beside, last: 0, use: true, by: more, b }); } else { const ready = Object.keys(load(b.K.of, b.put, stores, [b.x, b.z])).length > 0; out.push({ kind: 'raise', id: b.id, ...capsule(b), reach: R.reach, last: ready ? 0.1 : 1.3, use: true, hold: !gather.math && ready, by: more, b, ready }); } } },
    sign(t, T) {
      const b = t.b, K = b.K, [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, gap); T.at = ahead(me.pos.x + ux * d, me.pos.z + uz * d, 1.4); if (b.built) { T.text = K.name; return K.sign ? K.sign(b, T) === false ? null : T : T; } const name = K.name.toLowerCase(); if (full(b)) { T.text = beast(b) ? 'An animal is in the way' : 'Step back a little'; T.dull = true; return T; }
      // (while its question is still to come the sign keeps the numbers to itself)
      const lacks = stores.lacks(wants(K.of, b.put), [b.x, b.z]), hush = gather.math && !b.paid && t.ready, L = Object.entries(lacks).map(([id, n]) => (hush ? 'more ' + word(id) : n + (b.put[id] || stores.have(id, [b.x, b.z]) ? ' more ' : ' ') + word(id, n))), short = L.length ? '\nneeds ' + (L.length > 1 ? L.slice(0, -1).join(', ') + ' and ' + L[L.length - 1] : L[0]) : '';
      if (!t.ready) { T.text = K.name + short; T.dull = true; return T; } const saw = noSaw(b); if (saw) { T.text = K.name + '\n' + saw; T.dull = true; return T; } if (!gather.math && input.touch) T.key = 'Hold'; T.text = (gather.math || input.touch ? 'Build the ' : 'Hold to build the ') + name + short; return T;
    },
    before(dt, o, push) { const p = S.page?.before(dt, o, push); if (p) return p; return before(dt, o, push); }, mate: (dt) => mate(dt),
  };
  const ahead = (x, z, y) => { const h = (a, b) => (G.indoors(me.pos) ? me.pos.y : floor(a, b)), at = new THREE.Vector3(x, h(x, z) + y, z); if (!view.own || Math.hypot(x - me.pos.x, z - me.pos.z) > 0.9) return at; return at.set(me.pos.x + Math.sin(view.yaw) * 1.3, h(me.pos.x, me.pos.z) + y, me.pos.z + Math.cos(view.yaw) * 1.3); }, beast = (b) => isle.build.beast(foot(b.K, b));
  // (what is built of cut logs wants the saw, with a cut left in it: why it cannot be yet, or null. What was begun before is finished without)
  const noSaw = (b) => (b.K.saw && !sum(b.put) ? G.of.saw?.why([b.x, b.z]) || null : null);
  let ring = 0, over = 0, hum = null; const hush = () => { hum?.h?.stop?.(0.05); hum = null; };
  function begin(b) {
    if (J || full(b) || noSaw(b) || carry.beam.busy || !Object.keys(load(b.K.of, b.put, stores, [b.x, b.z])).length) return; J = { b, state: 'ask', t: 0 }; const t = capsule(b), [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), k = Math.max(0, gap) + 0.25, at = new THREE.Vector3(me.pos.x + ux * k, 0, me.pos.z + uz * k); at.y = floor(at.x, at.z); ready(b);
    if (gather.math && !b.paid) { const q = J.q = dealt(b); play('card opens'); gather.ask.open({ at, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J && J.q === q) J = null; }, done: () => { play('card shuts'); if (!J || J.q !== q) return; deals.delete(b.id); b.paid = true; bring(); } }); }
    else if (gather.math) bring(); else { J.state = 'hold'; ring = 0; gather.ask.count({ at, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = play('ring fills'); }
  }
  // (its shaders are made while the question is up, so that it rises with no hitch)
  function ready(b) { if (!b.obj || b.up) return; b.up = rising(b.obj); renderer.compileAsync(b.obj, camera, scene).catch(() => {}); }
  function bring() { const b = J.b, L = load(b.K.of, b.put, stores, [b.x, b.z]), got = Object.keys(L).length ? spend(L, [b.x, b.z]) : null; if (!got) { J = null; return; } for (const [id, n] of Object.entries(L)) b.put[id] = (b.put[id] || 0) + n; saved(); const h = b.high, tot = sum(b.K.of); b.air++; J.state = 'bring'; J.t = 0; fly(got, () => b.to((Math.random() - 0.5) * b.w * 0.7, h * clamp(b.seen / tot + 0.1, 0.1, 0.85), (Math.random() - 0.5) * b.d * 0.7), { each: (id, n, at) => { b.seen = Math.min(sum(b.put), b.seen + n); play(LANDS[id] || 'part laid', at); }, done: () => { b.air--; b.seen = sum(b.put); if (J && J.b === b) { J.t = 0; J.state = full(b) ? 'clear' : 'last'; } } }); }
  function stop() { if (over > 0) { over = 0; gather.ask.ringOff(); } if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } J = null; }
  // (the nearest way off its ground, `far` clear of it)
  function outOf(b, x, z, far) { if (apart(b, x, z) >= far) return null; const [ox, oz] = toOwn(b, x, z), a = b.w / 2 + far - Math.abs(ox), c = b.d / 2 + far - Math.abs(oz); return a < c ? toWorld(b, ox + (ox < 0 ? -a : a), oz) : toWorld(b, ox, oz + (oz < 0 ? -c : c)); }
  function before(dt, o, push) {
    if (!J) return null; const b = J.b; if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J && J.state === 'ask') J = null; return o; }
    if (J.state === 'hold') { const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / R.hold : -dt * 1.6), 0, 1); gather.ask.fill(ring, { ticks: 12, number: null, word: '' }); if (ring >= 1) { hush(); play('ring full'); over = 0.35; bring(); } return { ...o, move: NONE, run: false }; }
    if (push || carry.open) { J = null; return o; } const s = full(b) && !b.built && outOf(b, me.pos.x, me.pos.z, CLEAR); if (s) return { ...o, move: { x: 0, y: 1, mag: 0.5 }, run: false, yaw: Math.atan2(s[0] - me.pos.x, s[1] - me.pos.z) };
    const yaw = Math.atan2(b.x - me.pos.x, b.z - me.pos.z); look(dt, b, yaw); return { ...o, move: NONE, run: false, yaw, face: me.speed < 0.2 && Math.abs(wrap(yaw - me.heading)) > 0.3 ? yaw : me.turning?.on ? yaw : null };
  }
  // (the view goes round to it by itself, slowly, unless you look about yourself)
  function look(dt, b, yaw) { if (performance.now() - input.lookedAt < 1400) return; const k = 1 - Math.exp(-dt * 1.7), d = wrap(yaw - view.yaw); if (view.own || Math.abs(d) > 0.35) view.yaw += (view.own ? d : d - Math.sign(d) * 0.35) * k; if (view.own) view.pitch += (clamp(Math.atan2(b.y + b.tall * 0.5 - me.pos.y - 1.62, Math.hypot(b.x - me.pos.x, b.z - me.pos.z)), -0.9, 0.3) - view.pitch) * k; }
  // your partner: off its ground, clear of you and of the picture, watching
  const inEye = (b, x, z) => { if (view.own) return false; const [ax, az] = [camera.position.x, camera.position.z], ex = b.x - ax, ez = b.z - az, l = ex * ex + ez * ez || 1, k = ((x - ax) * ex + (z - az) * ez) / l; return k > -0.3 && k < 1 && Math.hypot(x - ax - ex * clamp(k, 0, 1), z - az - ez * clamp(k, 0, 1)) < 1.1; };
  let spot = null, spotFor = null; const wet = (x, z) => isle.waterDepthAt(x, z) > 0.6;
  function mate() { const b = J && J.state !== 'ask' && J.state !== 'hold' ? J.b : [...recs.values()].find((q) => !q.built && q.K && full(q) && apart(q, partner.pos.x, partner.pos.z) < CLEAR), g = b ? watch(b) : S.page?.mate?.() || null; if (!g) spotFor = null; return g; }
  function watch(b) {
    if (spotFor !== b) { spotFor = b; spot = null; const sh = ways.near(b.x, b.z), good = (x, z) => apart(b, x, z) > CLEAR + 0.1 && sh.every((s) => inside(s, x, z, 0.4)[0] <= 0) && Math.hypot(x - me.pos.x, z - me.pos.z) > 1.1 && !wet(x, z) && !inEye(b, x, z); if (!good(partner.pos.x, partner.pos.z) || !near({ x: partner.pos.x, z: partner.pos.z }, 7)) { let best = 1e9; const dir = Math.atan2(b.x - me.pos.x, b.z - me.pos.z); for (const a of [1.3, -1.3, 1.8, -1.8, 2.4, -2.4, 0.8, -0.8, 3]) for (const r of [1.5, 2.2, 3]) { const x = me.pos.x + Math.sin(dir + a) * r, z = me.pos.z + Math.cos(dir + a) * r; if (!good(x, z)) continue; const d = Math.hypot(x - partner.pos.x, z - partner.pos.z); if (d < best) { best = d; spot = [x, z]; } } } }
    const at = b.to(0, b.tall * 0.5, 0), face = Math.atan2(b.x - partner.pos.x, b.z - partner.pos.z); if (spot) { const d = Math.hypot(spot[0] - partner.pos.x, spot[1] - partner.pos.z); if (d > 0.25) return { to: spot, v: Math.min(2.2, 0.5 + d * 1.3), face, look: d > 1 ? null : at }; } return { to: null, v: 0, face, look: at };
  }

  // ── each frame ──
  function raise(b) { ready(b); b.built = true; if (b.K.saw) G.of.saw?.spend(); if (b.kind === 'bench' && all('bench').length === 1) news = 'bench'; b.paid = false; isle.build.put(solid(b.K, b)); mark(b); b.rise = grows ? 0.6 : 0; b.up.top = b.y - b.low - 0.05; scene.add(b.obj); play('thing rises', b.to(0, 0.5, 0)); saved(); }
  // (?raise=B, to choose by: it stands already as high as what has been brought, light above that, and goes the rest of the way when all is in)
  const grows = G.address?.get('raise') === 'B';
  function one(b, dt, high) {
    if (!b.K) return; if (!b.obj) { if ((high || near(b, 90) || going(b.data)) && !(b.again > performance.now())) dress(b); return; } const K = b.K;
    if (b.up && b.built) { b.rise = Math.min(1, b.rise + dt / R.rise); const e = b.rise * b.rise * (3 - 2 * b.rise), top = b.y - b.low - 0.05 + (b.high + b.low + 0.15) * e; b.up.top = top; b.light?.set({ top, k: 1.2 * (1 - 0.7 * b.rise) }); b.mark?.set({ k: 1 - b.rise }); if (b.rise >= 1) { b.up.done(); b.up = null; b.light?.dispose(); b.mark?.dispose(); b.light = b.mark = null; K.at?.(b, b.obj); if (J && J.b === b) { J.state = 'last'; J.t = 0; } } return; }
    if (b.built) { if (!high) K.step?.(b, dt); return; } const tot = sum(K.of); b.fill = (b.fill || 0) + (b.seen / tot - (b.fill || 0)) * (1 - Math.exp(-dt * 6)); const lit = placing.lit(b); b.light.set({ k: lit ? 1.6 : high ? 1.15 : 0.95, fill: b.fill, hue: 'plan' }); b.mark.set({ k: lit ? 1.4 : 0.9 }); if (grows && b.seen) { if (!b.up) ready(b); if (!b.obj.parent) scene.add(b.obj); const k = b.fill * 1.18, e = 0.648 * k; b.up.top = b.y - b.low - 0.05 + (b.high + b.low + 0.15) * Math.min(e, 0.648); b.light.set({ top: b.up.top }); } b.light.group.visible = b.mark.group.visible = placing.held !== b && near(b, high ? 400 : 70);
    // (all of it is in: everyone steps off its ground first. Opened again like this, it goes up at once)
    if (!high && full(b) && !b.air && apart(b, me.pos.x, me.pos.z) > 0.42 && apart(b, partner.pos.x, partner.pos.z) > 0.42 && !beast(b)) raise(b);
  }
  // what this island has given you so far (once in your hands, a crate, or something that stands): what the Build page shows bright (way.js)
  const had = new Set(G.had?.met || []); let counted = 0, clock = null; const note = (L) => { for (const q of L) if (q) { const id = q.id || q; if (BUILDINGS[id]?.made && !had.has(id)) news = 'made'; had.add(id); } }, tally = () => { note(carry.inv.slots); for (const c of S.boxes()) note(c.box.slots); for (const b of recs.values()) if (b.built && b.K) note(Object.keys(b.K.of || {})); };
  // THE KEY FOR THE PLAN, told once there are logs enough in your pack for a first crate, or your partner has spoken of building (S.tells(), orders.js), and once more some minutes later; never again when you have been up there
  const plan = { told: 0, wait: 3, seen: !!(G.had?.list || []).length }; function planKey(dt) {
    if (plan.told >= 2 || plan.seen) return; if (G.base.open || recs.size || G.base.plans.runs.length) { plan.seen = true; return; } if (count(carry.inv, 'wood') < BUILDINGS.crate.of.wood && !plan.asked) return;
    if ((plan.wait -= dt) > 0 || carry.telling || carry.open || carry.beam.busy || sounds.saying || gather.busy || !G.may() || G.indoors(me.pos)) return; plan.told++; plan.asked = false; plan.wait = 240; carry.tell(input.touch ? 'Tap the bag, then Plan' : 'Press P to build');
  }
  // (there is something new to build or to place: said once, when nothing else is being read: the workbench stands; the fabricator has power for the first time; the first of each thing made there is in your hands)
  function tellNews() { if (S.fab && !had.has('fabricator') && G.of.power?.on?.('fabricator')) { had.add('fabricator'); news ||= 'fab'; } if (!news || carry.telling || carry.open || G.base.open || carry.beam.busy || gather.busy || S.page?.on) return; const t = input.touch; carry.tell(news === 'made' ? (t ? 'Tap the bag, then Plan, to place it' : 'Press P to place it') : news === 'bench' ? 'New things to build' + (t ? '' : '. Press P') : 'The fabricator can make new things'); news = null; }
  function step(dt, high = false) { if ((counted -= dt) <= 0) { counted = 0.5; tally(); if (!high) { planKey(0.5); tellNews(); } } flights(dt); for (let i = soon.length; i--;) if ((soon[i][0] -= dt) <= 0) soon.splice(i, 1)[0][1](); if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J && J.state === 'last' && (J.t += dt) > 0.35) J = null; for (const b of recs.values()) one(b, dt, high); if (!high) for (const b of S.fixed) b.K.step?.(b, dt); }

  S = {
    G, R, kind, kinds, recs, stores, all, can, place, move, away, fly, give, spend, crates, foot, full, dress, yard: (x, z) => yardOf([x, z]), spent(b) { recs.delete(b.id); undress(b); saved(); }, make1, lay, seatOf: seat, page: null, has: (id) => all(id).length > 0 || !!LAB[id], got() { tally(); return met(had, S.has); }, boxes: () => [], changed() {}, get job() { return J; }, get busy() { return !!S.page?.on; }, get stands() { return !unseen && ![...recs.values()].some((b) => b.built && !b.obj && near(b, 90)); }, saved, play, oops, more,
    // POWER: the units free now. Another system's (G.of.power.left()); ?power=5 for trying; none: 0
    power() { const t = G.address?.get('power'); const w = G.of.power?.left?.(); return w ?? (t == null ? 0 : Math.max(0, +t - S.draws())); }, draws: (b = null) => [...recs.values(), ...S.fixed].reduce((t, q) => t + ((!b || q === b) && q.built && q.K?.uses && q.data.runs ? q.K.uses : 0), 0), fixed: [], kept: G.had, watch,
    // (has it power: switched on at the power board, power.js; without that system, as many units free as it uses)
    powered(b) { const W = G.of.power; return !b.K.uses || (W?.on ? W.on(b.fixed ? b.kind : b.id) : S.power() >= b.K.uses || S.draws(b) > 0); },
    // the lab's circular saw (saw.js): null you have none here (on you or in a crate), else is there a cut left in its battery
    cordless(b) { return stores.have('circsaw', [b.x, b.z]) ? (G.of.saw?.left ?? 1) >= 1 : null; },
    // (and why not, in a few words)
    whyOff(b) { const W = G.of.power, n = W?.short?.(b.fixed ? b.kind : b.id) || 0; return n ? `Needs ${n} more power` : W?.wants ? 'Switch it on at the power board' : 'Needs power'; },
    // (S.slept: the seconds more than dt that went by on the island in this frame while your eyes were shut: whatever works by itself adds them to its own)
    slept: 0, keys() { S.page?.keys?.(); S.crate?.keys(); }, step(dt) { const h = isle.hour ?? null; S.slept = G.of.danger?.holds ? sleptOn(clock, h, dt) : 0; clock = h; step(dt); S.page?.step?.(dt); S.crate?.step(dt); }, above(dt) { placing.step(dt); step(dt, true); S.page?.above(dt); S.crate?.above(dt); },
    // (your partner has just spoken of building something: the key for it comes after the words, if you have never used it)
    tells() { if (!plan.seen) { plan.asked = true; plan.wait = Math.min(plan.wait, 1); } },
    // P: the page, its question, a crate's hologram, a building being put up
    aside() { const was = !!J || !!S.page?.on || !!S.crate?.up; stop(); S.page?.stop(); S.crate?.away(); return was; }, draw(r) { S.crate?.draw(r); S.page?.draw?.(r); },
    plain: () => ({ next, ...(had.size ? { met: [...had] } : {}), ...Object.fromEntries(S.fixed.filter((b) => Object.keys(b.data).length).map((b) => [b.id, b.data])), list: [...recs.values()].map((b) => ({ id: b.id, kind: b.kind, x: +b.x.toFixed(3), z: +b.z.toFixed(3), turn: b.turn, ...(sum(b.put) && !b.built ? { put: b.put } : {}), ...(b.paid ? { paid: 1 } : {}), ...(b.built ? { built: 1 } : {}), ...(Object.keys(b.data).length ? { data: b.data } : {}) })) }),
  };
  const placing = S.placing = makePlacing(S);
  // the first kinds
  joinCrates(S); S.page = makeStation(S); joinWorks(S);
  joinTrough(S, KINDS.trough);
  // (what was saved: buildings the island knows and this does not are taken down, and the other way round put up: the two are saved together, but a page may be shut between)
  if (G.had) { next = G.had.next || 1; for (const q of G.had.list || []) rec(q); } for (const q of isle.build.list()) { const b = recs.get(q.id); if (!b || !b.built) isle.build.take(q.id); }
  // (for trying: ?built=bench:4:21,crate:0:21:1 stands there from the start; right of the lab's middle, out from it toward the door's side, quarter turns; `bench*` only as light)
  tries = (only = null) => { for (const t of (G.address?.get('built') || '').split(',').filter(Boolean)) { const [k, r, f, q] = t.split(':'), id = k.replace('*', ''), K = kinds.get(id); if (!K || (only && id !== only)) continue; const x = lab.x + lab.out[0] * +f - lab.out[1] * +r, z = lab.z + lab.out[1] * +f + lab.out[0] * +r, w = can(id, x, z, +q || 0); if (!w.ok) console.warn(`?built: ${t} cannot stand there: ${w.why.map((v) => v.say || v)}`); rec({ id: 'b' + next++, kind: id, x, z, turn: +q || 0, built: !k.endsWith('*') }); } }; tries();
  // (and what is made by hand, C, takes from the crates too, your own first)
  Object.defineProperty(carry.inv, 'near', { configurable: true, value: makeNear({ crates, at: () => [me.pos.x, me.pos.z], changed: (c) => S.changed(c), sent: (c, id) => fly([{ id, n: 1, from: c }], () => new THREE.Vector3(me.pos.x, me.pos.y + 0.6, me.pos.z)) }) });
  G.base.hang?.(placing); G.base.stores = { ...stores, crates, changed: (c) => S.changed(c) }; gather.more.push(more); return S;
}
