// YOUR PARTNER'S HANDS AT WORK: an axe of their own in a closed hand, the two-handed swing, the tree it fells, the stoop for a stone or into a bush. The parts are the ones you work with yourself (grip.js, bend.js, bite.js,
// reach.js); this puts them on the other of you. Who says what is done, and where: jobs.js.
//   const M = makeMateWork(G)      G: systems.js's      M.ready() -> a promise: their hands are measured (once, at the first job that needs an axe)
//   M.keys(), M.late(dt)           first thing each frame, and after everyone has moved: the tool in the hand either side of the body's own step
//   M.hold(id | null)              M.held
//   M.stand(tree, from), M.face(seam) -> { spot: [x, z, heading], ... } | null: where they stand for it         M.chop(tree, T, swings, { fallen(f) })       M.bent('pick', at, { dip, done, times })
//   M.step(dt, others) -> true     the body is taken up with it this frame, and has been stepped       M.stop()      M.busy       M.flat   how much their legs are laid on a slope (gather.js flat)
//   M.falls                        the trees on their way down or lying: { id, n, h, lies, at, gone(secs) }
import * as THREE from 'three';
import { STAND } from '../../pi-nebula/src/player.js';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { Grip } from '../../labs/holo-ui/grip.js?v=7';
import { toolMesh } from '../../labs/holo-ui/figure.js?v=8';
import { solidMaterial } from '../../labs/holo-ui/items.js?v=6';
import { CUT, WAYS } from '../../labs/holo-ui/swing.js?v=3';
import { inside, BODY } from '../../labs/dino/walk.js?v=6';
import { recipeOf } from './cast.js?v=8';
import { fallWay, woodOf, wrap } from './reach.js?v=19';
import { barkAt, middleOf, makeBite } from './bite.js?v=3';
import { contact, standAt } from './stand.js?v=3';
import { makeBend } from './bend.js?v=3';
import { turnTo } from './people.js?v=18';
import { heardTree } from './sounds.js?v=20';

const BLOW = { low: 0.4, high: 1.2 }, WOOD = [0.8, 0.62, 0.4], BARK = [0.34, 0.25, 0.16], NONE = { x: 0, y: 0, mag: 0 }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), numberOf = (id) => +String(id).slice(1);
export function makeMateWork(G) {
  const { scene, people, partner, me, ways, sounds, isle, lab } = G, floor = (x, z) => isle.heightAt(x, z), play = (n, at, size) => sounds.play(n, { at, values: size == null ? null : { size } }), tools = new THREE.Group(), E = new THREE.Vector3(), V = new THREE.Vector3(); tools.name = 'partner\'s tools'; scene.add(tools);
  let grip = null, coming = null, J = null, last = 1 / 60, hits = 0, seed = 5; const falls = [], bend = makeBend(partner, floor), bites = [];
  // (their hands as built, from another of the same person who is never seen: grip.js measures a hand as it is made, carry.js does the same for yours)
  async function measured() {
    const c = partner.c, bare = await makeCrew(people.lib, recipeOf(partner.id, people.two?.partner || {}), { far: true }), kept = []; for (const [k, b] of Object.entries(c.bones)) { const from = bare.bones[k]; if (!b || !from) continue; kept.push([b, b.position.clone(), b.quaternion.clone()]); b.position.copy(from.position); b.quaternion.copy(from.quaternion); }
    const g = new Grip(c, { ground: floor, tools }); for (const [b, p, q] of kept) { b.position.copy(p); b.quaternion.copy(q); } c.root.updateMatrixWorld(true); bare.dispose(); grip = g; return g;
  }
  const crownOf = (t) => { const s = isle.felled.spotOf(numberOf(t.id)), r = isle.plants.flora.recipeOf(s.kind); return { r: Math.min(r.crown?.r?.[0] ?? 3, 9) * s.size, from: t.height * (/^palm/.test(s.kind) ? 0.78 : /^tall/.test(s.kind) ? 0.62 : 0.4) }; };
  // where the axe goes in from a bearing, as your own (gather.js aimAt)
  function aim(t, b) {
    const s = isle.felled.spotOf(numberOf(t.id)); if (!s) return null; const C = isle.felled.cutOf(s.kind, s.hi), m = middleOf(C, s), y = m[1], T = { x: m[0], z: m[2], y, radius: C.face.r * s.size, s, C }; let spot = null; for (let i = 0; i < 3; i++) { spot = grip.spot(b, T); T.side = contact(spot[2]); const g = floor(spot[0], spot[1]); T.high = clamp(y, g + BLOW.low, g + BLOW.high); T.radius = Math.max(0.05, barkAt(C, s, T.side, T.high)); }
    T.miss = Math.abs(T.high - y); T.y = T.high - CUT; T.b = b; T.spot = grip.spot(b, T); return T;
  }
  const solid = (x, z, r) => { const N = isle.near(x, z, r + 3); return [...N.trunks, ...N.boulders, ...N.fallen, ...(N.fences || []), ...(N.built || [])]; };
  const M = {
    falls, tools, bend, get grip() { return grip; }, ready: () => (coming ||= measured().catch((e) => { coming = null; throw e; })), get able() { return !!grip; }, get busy() { return !!J || bend.on || !!grip?.busy; }, get job() { return J; }, get held() { return grip?.want || null; }, get flat() { return 1 - Math.max(grip?.w || 0, bend.k); },
    hold(id) { if (!grip || grip.want === id) return; grip.hold(id, (k) => toolMesh(k, solidMaterial())); if (id) play('to hand', partner.c.bones.WristR.getWorldPosition(new THREE.Vector3())); },
    // (room for them there, by what stands still, the water, the slope, and you)
    stand(t, from) {
      const own = Math.atan2(from[0] - t.x, from[1] - t.z), S = solid(t.x, t.z, 2.5); for (const k of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3.1]) {
        const T = aim(t, own + k); if (!T || T.miss > 0.12) continue; const [x, z] = T.spot; if (S.some((s) => !(Math.abs(s.x - t.x) < 0.01 && Math.abs(s.z - t.z) < 0.01) && inside(s, x, z, BODY + 0.05)[0] > 0) || isle.waterDepthAt(x, z) > 0.4 || Math.abs(floor(x, z) - floor(t.x, t.z)) > 0.9 + 0.3 * t.r || Math.hypot(me.pos.x - x, me.pos.z - z) < 1.1) continue; return T; } return null;
    },
    // (at a seam in the rock, ore.js's thing: an arm and a pick from its face)
    face(t) { return standAt({ x: t.x, z: t.z, way: WAYS.pick, face: t.face, high: t.high, foot: floor, clear: (x, z) => !solid(x, z, 2.5).some((s) => inside(s, x, z, BODY + 0.02)[0] > 0) && isle.waterDepthAt(x, z) < 0.5 && Math.abs(floor(x, z) - floor(t.x, t.z)) < 0.9 + 0.3 * t.r && Math.hypot(me.pos.x - x, me.pos.z - z) > 1, from: [partner.pos.x, partner.pos.z], reach: grip.span, blow: BLOW, looks: t.looks ?? null, at: t.seam ?? null }); },
    chop(t, T, swings, { fallen = null } = {}) { J = { t, T, swings, done: 0, from: null, fallen, bite: null, seed: (seed += 7) }; swing(); },
    bent(how, at, { dip = null, done = null, times = 1 } = {}) { bend.start(how, at, { times }); M.on = { dip, done, face: Math.atan2(at.x - partner.pos.x, at.z - partner.pos.z), dipped: false }; }, on: null,
    stop() { if (J) { J.bite?.to(0); J = null; } grip?.stop(); if (bend.on) bend.stop(); M.on = null; },
    keys() { hits = grip ? grip.before(last) : 0; },
    late(dt) { last = dt; grip?.after(dt, partner.speed); for (let i = bites.length; i--;) { const b = bites[i]; b.update(dt); if (b.done) { b.dispose(); bites.splice(i, 1); } } for (let i = falls.length; i--;) if (down(falls[i], dt)) falls.splice(i, 1); },
    step(dt, others) {
      if (bend.on) { const said = bend.update(dt), o = M.on; if (o && said === 'dip' && !o.dipped) { o.dipped = true; o.dip?.(partner.c.bones.WristL.getWorldPosition(new THREE.Vector3())); } if (o && bend.on) partner.heading = turnTo(partner.heading, o.face, 5 * dt); if (!bend.on) { M.on = null; o?.done?.(); } still(dt, others); people.heed(partner, null); return true; }
      if (J && grip) {
        if (hits) { J.done = Math.min(J.swings, J.done + hits); hits = 0; blow(); } if (J.done >= J.swings) { const j = J; J = null; fell(j); } else if (!grip.busy) swing(); }
      if (!grip?.busy) return false; const g = grip.job, F = J?.from || M.was; if (F && g && !g.out) { const k = ease(clamp(grip.w)); partner.pos.x = F[0] + (g.stand[0] - F[0]) * k; partner.pos.z = F[1] + (g.stand[1] - F[1]) * k; partner.pos.y = floor(partner.pos.x, partner.pos.z); partner.heading = wrap(F[2] + wrap(g.stand[2] - F[2]) * k); } still(dt, others); people.heed(partner, null); return true;
    },
    crownOf, woodOf: (t) => woodOf(t.r), solid,
  };
  const still = (dt, others) => { people.letGo(dt, partner); partner.update(dt, { move: NONE, run: false, yaw: partner.heading, others, clip: STAND, clipSpeed: 1 }); people.pace(partner); };
  function swing() { const T = J.T; J.from = M.was = [partner.pos.x, partner.pos.z, partner.heading]; grip.chop({ x: T.x, y: T.y, z: T.z, radius: T.radius }, J.swings - J.done, J.seed + J.done, T.b); if (T.C && !J.bite) { J.bite = makeBite(scene, { C: T.C, s: T.s, b: T.side, y: T.high }); bites.push(J.bite); } }
  function blow() { const e = grip.edge(E); if (J.t.blow) { J.t.blow(e, J.done / J.swings); return; } J.bite?.to(J.done / J.swings); play('chop', e.clone()); isle.felled?.bits.puff({ at: [e.x, e.y, e.z], r: 0.07, n: 0, chips: 11, chip: Math.random() < 0.7 ? WOOD : BARK, ground: floor(e.x, e.z), push: 0.45 }); }
  // (never on you, never on the lab, and rather not on an animal, a fence or what stands at the base)
  function wayFor(t, spot) { const N = isle.near(t.x, t.z, t.height + 4), keep = [...(N.fences || []), ...(N.built || [])].map((s) => ({ x: s.x, z: s.z, r: s.r + (s.half || 0) })); return fallWay({ tree: t, crown: crownOf(t), you: spot, look: null, people: [me.pos], lab: { x: lab.x, z: lab.z, r: lab.r + 0.5 }, animals: [...N.animals.filter((a) => a.air < 3).map((a) => ({ x: a.x, z: a.z, r: a.half + a.wide / 2 })), ...keep], shapes: [...N.trunks, ...N.boulders], height: floor }); }
  function fell(j) { if (j.t.blow) { j.fallen?.(j.T); return; } const t = j.t, w = wayFor(t, j.T.spot), h = isle.fell(t.id, w.way); if (!h) { j.bite?.gone(0); j.fallen?.(null); return; } const at = new THREE.Vector3(t.x, floor(t.x, t.z) + 1.2, t.z), f = { id: t.id, t, h, n: woodOf(t.r), big: heardTree(t.height), at, bite: j.bite, way: w.way, safe: w.safe, landed: false, gone(secs) { if (f.clearing) return; f.clearing = secs; isle.clearFallen(t.id, secs); } }; f.cracks = play('cracks', at, f.big); falls.push(f); j.fallen?.(f); G.saved(); }
  function down(f, dt) {
    const F = isle.felled.falls.get(numberOf(f.id)), h = f.h; if (F && f.bite) f.bite.fall(F.F.matrix()); if (h.state === 'gone') { f.bite?.gone(0); f.over = true; return true; }
    if (!f.landed && h.state !== 'falling') { f.landed = true; const m = F ? F.F.at([f.t.x, floor(f.t.x, f.t.z) + f.t.height * 0.5, f.t.z]) : f.at.toArray(); f.cracks?.h?.stop?.(0.06); play('lands', new THREE.Vector3(...m), f.big); } if (h.lies && !f.lies) f.lies = h.lies; if (f.clearing) { f.k = (f.k || 0) + dt / f.clearing; f.bite?.gone(1 - clamp(f.k * 1.6)); } return false;
  }
  // (where they look while it goes over)
  M.top = (f) => { const F = isle.felled.falls.get(numberOf(f.id))?.F, y = floor(f.t.x, f.t.z); if (!F) return V.set(f.t.x, y + 1, f.t.z); const p = F.at([f.t.x, y + f.t.height * 0.55, f.t.z]); return V.set(...p); };
  return M;
}
