// RIDING ONE OF YOURS: a saddle on its back (the game's maker's own two: one for most, a wooden seat with a roof for a long-neck), you in it, and it goes where you push, as heavily as it is.
// Where it goes is worked out here (steps() below: its own pace, its own turning, never where it could not walk by itself: labs/ecosystem-rt/world.js canWalk; trunks, rocks, walls and fences
// stop it); the simulation is told (isle.tame.ride), and its body is drawn there with its own walk and run. You sit where the saddle is as its body moves THIS frame: your pose is made on a
// level seat by your own frame, and the whole of you is then put on the real one, so that nothing slides and nothing floats.
//   const M = makeMount(G, S)     S: tame.js's own handle        M.on the id you ride, or 0     M.put(id), M.off(id) a saddle on and off     M.up(id), M.down()
//   M.keys(), M.before(dt, o, push), M.step(dt)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=9';
import { Body, MeshoptDecoder } from '../../labs/dino/bodies.js?v=22';
import { things, inside } from '../../labs/dino/walk.js?v=6';
import { STAND, MOVE } from '../../pi-nebula/src/player.js';
import { SEATS, PACKS, RIDE, TAME, runsOf } from './rules_tame.js?v=10';
import { makeTread } from './tread.js?v=1';
import { planUp, poseUp, ladderOf, landings } from './getup.js?v=2';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (t) => t * t * (3 - 2 * t), NONE = { x: 0, y: 0, mag: 0 };
// (the leather is heard so long before you are all the way down: your weight is in it a tenth of a second into the sound, DINO — INTO THE SADDLE, and you come down softly, the last three
// centimetres, which the saddle gives, taking the last 0.08 s: getup.js)
const LANDS = 0.18;
// HIS SADDLES as they lie in their files: `front` the way they face, `seat` where you sit [x, y] (y up), `hold` where the hands go [x, y, half apart], `foot` where the feet are under the seat, `wide`
// the back it goes over, `kinds` the item in the pack; `arch` how far to its left the middle of its arch lies from the middle of its file, share of its size: the arch goes over the middle of the
// back, and the seat stands that much to the right of it; `girth` how far under the top, metres, the back's width is measured for its size;
// `size` the least and the most: a long-neck's is never so small that your head would be in its roof
export const SADDLES = {
  saddle: { file: 'Saddle', front: -1, seat: [-0.03, 0.385], hold: [-0.4, 0.61, 0.1], wide: 0.56, sinks: 0.27, size: [0.95, 1.35] },
  bigsaddle: { file: 'LongNeckSaddle', front: 1, seat: [0.13, 0.575], deck: 0.505, wide: 0.54, sinks: 0.44, girth: 0.864, arch: 0.147, size: [3.2, 8] },
};
// ONE STEP OF IT: at { x, z, h, v }, the way it is pushed (a heading, or null) and how hard (0..1), what it is { walk, run, turn, kg, half, r } (walk, run: metres a second), and what is round it. Plain arithmetic
// (tests/mount.test.mjs). can(x, z): could it stand there; shapes: what stands in its way, as walk.js has them.
// what a slope of so many degrees leaves of its speed: the heavier it is the less (RIDE.hill)
export const upHill = (deg, kg) => { const H = RIDE.hill, k = clamp(Math.cbrt(Math.max(1, kg) / 1000 / H.tonnes), H.light, 1); return Math.max(0.3, 1 - Math.max(0, deg - H.from) / H.over * k); };
export function steps(at, dt, { to = null, push = 0, run = false }, A, { can, slope = () => 0, shapes = [], wet = () => 0 }) {
  const slow = Math.cbrt(Math.max(1, A.kg / 1000)), want = to == null ? 0 : (run ? A.run : A.walk) * push, turn = A.turn * RIDE.turn;
  // (it finds its own way round a trunk or a rock before it, as it does when it is wild: the nearest way to yours that is free as far as it looks, on the side it has begun on)
  if (to == null) { at.off = 0; at.soon = 0; } else if ((at.soon = (at.soon || 0) - dt) <= 0) { at.soon = 0.12; const far = A.half + A.r + RIDE.looks[0] + at.v * RIDE.looks[1], n = Math.ceil(far / (A.r * 0.8)), s = at.off < 0 ? -1 : 1, free = (h) => { const sx = Math.sin(h), cz = Math.cos(h); for (let i = 1; i <= n; i++) { const l = far * i / n, x = at.x + sx * l, z = at.z + cz * l; for (const q of shapes) if (inside(q, x, z, A.r + 0.08)[0] > 0 && !(l < A.half + A.r && inside(q, at.x, at.z, A.r + A.half)[0] <= 0)) return false; } return true; }; let off = 0; if (!free(to)) { off = null; at.jam = at.v < 0.2 ? (at.jam || 0) + 1 : 0; for (let k = at.jam > 8 ? 4 : 1; k <= 9 && off == null; k++) for (const m of at.jam > 8 ? [-s, s] : [s, -s]) if (free(to + m * k * 0.3)) { off = m * k * 0.3; break; } } at.off = off ?? at.off ?? 0; }
  const d = to == null ? 0 : wrap(to + (at.off || 0) - at.h);
  // (far round to go: it slows, and turns nearly on the spot; and up or down a slope a run is slower, a heavy one's most, but never slower than its walk under you, which a slope does not hold back, as it does not yours)
  // (in the river it wades or swims: wet(x, z), 0 on land, 1 with its belly in it, and then it goes no faster than A.wades)
  const want1 = want - Math.max(0, want - (A.wades ?? Infinity)) * wet(at.x, at.z), goal = Math.max(want1 * upHill(slope(at.x, at.z), A.kg), Math.min(want1, A.walk * push)) * (Math.abs(d) > 1.2 ? 0.25 : 1); at.v += clamp(goal - at.v, -RIDE.stop / slow * dt, RIDE.gain / slow * dt); if (at.v < 0.02 && !want) at.v = 0;
  // (the turn eases in and out: a body this heavy does not jerk round)
  const spin = clamp(d * 2.5, -turn, turn) * (at.v > 0.1 || want > 0 ? 1 : 0); at.w = (at.w || 0) + clamp(spin - (at.w || 0), -turn * 3 * dt, turn * 3 * dt); const h = wrap(at.h + at.w * dt);
  // (its body as three rounds along it, from its shoulders to its hips: half leaves neck and tail out, which go between trees as they do when it is wild)
  const reach = A.half, rounds = (x, z, hh) => [-1, 0, 1].map((k) => [x + Math.sin(hh) * reach * k, z + Math.cos(hh) * reach * k]), deep = (x, z, hh) => { let m = 0; for (const [px, pz] of rounds(x, z, hh)) for (const s of shapes) m = Math.max(m, inside(s, px, pz, A.r)[0]); return m; }, was = deep(at.x, at.z, at.h);
  const ok = (x, z, hh) => (can(x, z) || !can(at.x, at.z)) && deep(x, z, hh) <= Math.max(0.02, was + 1e-6);
  // (where it cannot turn on the spot it steps aside as it turns, or backs away from what is before it)
  if (ok(at.x, at.z, h)) at.h = h; else { const l = Math.max(Math.abs(at.w), 0.15) * dt * reach * 1.2; let got = false; for (const [f, s] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) { const x = at.x + (Math.sin(at.h) * f + Math.cos(at.h) * s) * l, z = at.z + (Math.cos(at.h) * f - Math.sin(at.h) * s) * l; if (ok(x, z, h)) { at.x = x; at.z = z; at.h = h; got = true; break; } } if (!got) at.w = 0; }
  const l = at.v * dt; if (l > 1e-6) {
    let got = 0; for (const a of [0, 0.45, -0.45, 0.95, -0.95]) { const k = Math.cos(a), x = at.x + Math.sin(at.h + a) * l * k, z = at.z + Math.cos(at.h + a) * l * k; if (ok(x, z, at.h)) { at.x = x; at.z = z; got = k; break; } }
    if (!got) at.v = Math.min(at.v, 0.05) * 0.5; else if (got < 1) at.v = Math.min(at.v, Math.max(0.6, at.v * (1 - 1.5 * dt)));
  }
  return at;
}

// which way to look so that the animal beside you is before you and not between: straight at it, or up to so far round from that (radians). -> the way nearest to where you look now, turned to by the shorter way
export const viewFrom = (yaw, h, side, most = RIDE.beside) => { const at = h - side * Math.PI / 2, d = wrap(yaw - at); return yaw + clamp(d, -most, most) - d; };

export function makeMount(G, S) {
  const { isle, me, carry, gather, input, view, ways, sounds, floor, camera } = G, T = isle.tame, L = isle.L, V = new THREE.Vector3(), play = (n, at, k = 1) => sounds.play(n, { at, k });
  // ── the ground it can walk: the same squares the simulation has ──
  const cellAt = (x, z) => { const i = Math.floor((x + L.world / 2) / L.cell), j = Math.floor((z + L.world / 2) / L.cell); return i < 0 || j < 0 || i >= L.n || j >= L.n ? -1 : j * L.n + i; }, lab = G.lab;
  const canOf = (A) => (x, z) => { const f = cellAt(x, z); if (f < 0 || L.kind[f] === 0 || L.kind[f] === 6 || L.slope[f] > (A.kg > 1000 ? 35 : A.kg > 100 ? 38 : 42)) return false; return Math.hypot(x - lab.x, z - lab.z) > lab.r + 1 + A.r + A.half * 0.5; }, slopeAt = (x, z) => { const f = cellAt(x, z); return f < 0 ? 0 : L.slope[f]; };
  // (a trunk it bends aside and a rock it steps over are not in its way: physics.js trunkPass, rockPass, at the numbers the simulation runs with)
  const round = (id, x, z, A) => { const n = isle.near(x, z, A.half + A.r + 6), k = Math.cbrt(A.kg / 1000); n.animals = n.animals.filter((a) => a.id !== id && a.long > 2); n.trunks = n.trunks.filter((t) => t.r > 0.05 * k); n.boulders = n.boulders.filter((b) => b.height > k); n.stumps = n.stumps.filter((s) => (s.height ?? 0.5) > 0.5 * k); n.fallen = n.fallen.filter((f) => f.r * 2 > k); n.pieces = []; const B = G.of?.ropes?.bridge; return B?.solid ? things(n).concat(B.solid(x, z)) : things(n); };

  // ── the saddles ── fetched the first time one is asked for; where one goes on each model is worked out once from its skin, standing at rest
  const loads = {}, load = (item) => (loads[item] ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`../models/${SADDLES[item].file}.glb`, import.meta.url).href).then(async (g) => { const o = g.scene; o.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.frustumCulled = false; } }); await isle.hangs?.(o, new THREE.Mesh(BAR, ROPE), new THREE.Mesh(BAR, RUNG)); return o; }).catch((e) => { delete loads[item]; throw e; }));
  // (a place on its back: `at` along it, going with `bone`; rim: past what stands up along its middle, plates or a sail. -> { of: the place seen from the bone, seat: from the model, wide(down): how
  // far its side is from the middle there, so much under the top }, in the model's own measure)
  const places = new Map(), skins = new Map(); function placeOf(M, at, boneName, rim = 0, tip = 0, low = 0) {          // (tip: so much farther forward than its back slopes there, radians; low: so much deeper, share of its length)
    const key = M.name + at + boneName + tip + low; if (places.has(key)) return places.get(key); let K = skins.get(M.name);
    if (!K) { const B = new Body(M, 1), pts = [], bones = {}, v = new THREE.Vector3(); B.pose({ a: { clip: 'Idle', t: 0.4, w: 1 } }); B.o.updateMatrixWorld(true); let z0 = 1e9, z1 = -1e9; for (const o of B.meshes) { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); pts.push([v.x, v.y, v.z]); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } } B.o.traverse((o) => { if (o.isBone) bones[o.name] = o.matrixWorld.clone().invert(); }); B.dispose(); skins.set(M.name, K = { pts, bones, z0, long: z1 - z0 }); }
    // (the top of its back at a place along it, and the middle of it there: tails and necks swing)
    const { long } = K, slice = (z) => { let l = K.pts.filter((p) => Math.abs(p[2] - z) < long * 0.025); const low = Math.min(...l.map((p) => p[1])), high = Math.max(...l.map((p) => p[1])), body = l.filter((p) => p[1] > low + (high - low) * 0.3 && p[1] < low + (high - low) * 0.75), mid = body.length ? (Math.max(...body.map((p) => p[0])) + Math.min(...body.map((p) => p[0]))) / 2 : 0; if (rim) l = l.filter((p) => Math.abs(p[0] - mid) > rim * long); return { l, mid, top: Math.max(...l.map((p) => p[1])) }; }, z = K.z0 + long * at, a = slice(z), f = slice(z + long * 0.05), b = slice(z - long * 0.05), bone = K.bones[boneName]; let F = null;
    if (bone && a.l.length && f.l.length && b.l.length) { const tilt = Math.atan2(f.top - b.top, long * 0.1), seat = new THREE.Matrix4().makeRotationX(-tilt * 0.8 + tip).setPosition(a.mid, (a.top + (f.top + b.top) / 2) / 2 - low * long, z), wide = (down) => { let m = 0; for (const p of a.l) if (p[1] > a.top - down) m = Math.max(m, Math.abs(p[0] - a.mid)); return m; }; F = { of: bone.clone().multiply(seat), seat, bone: boneName, wide, z }; }
    places.set(key, F); return F;
  }
  const fitOf = (M) => { const Q = SEATS[M.name], F = Q && placeOf(M, Q.at, Q.bone, 0, Q.tip, Q.low); return F ? (F.item ||= Q.big ? 'bigsaddle' : 'saddle', F.size ||= Q.size || 1, F) : null; }, backOf = (M) => { const [at, bone, rim] = PACKS[M.name] || PACKS.other; return placeOf(M, at, bone, rim); };
  const worn = new Map();          // id -> { body, group, item }
  function wear(id, item) {
    const B = S.bodyOf(id), w = worn.get(id); if (w && (w.body !== B || w.item !== item || !item)) { w.group.removeFromParent(); worn.delete(id); } if (!item || !B || worn.has(id)) return; const F = fitOf(B.M); if (!F) return; let bone = null; B.o.traverse((o) => { if (o.isBone && o.name === F.bone) bone = o; }); const group = new THREE.Group(), W = SADDLES[item], w2 = { body: B, item, group, F, bone, side: {} };
    // (as big as its back is wide where the flaps end; and no bigger than you can sit in)
    const k = clamp(2 * F.wide((W.girth || W.sinks * W.size[0] * 1.2) / B.s) * B.s / W.wide * F.size, ...W.size); w2.k = k; if (W.arch) { const by = new THREE.Matrix4().makeTranslation(-W.arch * k / B.s, 0, 0); w2.F = { ...F, of: F.of.clone().multiply(by), seat: F.seat.clone().multiply(by) }; } group.userData.sat = true; /* (seen through with its animal, but not while somebody sits on it: seethrough.js) */ group.matrixAutoUpdate = false; group.matrix.copy(w2.F.of).multiply(new THREE.Matrix4().makeScale(1 / B.s, 1 / B.s, 1 / B.s)); bone.add(group); worn.set(id, w2);
    const fresh = !!w?.fresh; load(item).then((o) => { const m = o.clone(), g = new THREE.Group(); m.scale.setScalar(k); m.rotation.y = W.front > 0 ? -Math.PI / 2 : Math.PI / 2; m.position.y = -W.sinks * k; g.add(m); group.add(g); g.scale.setScalar(0.01); w2.grow = g; w2.t = fresh ? 0 : 1; }).catch((e) => { console.error(e); G.oops?.('The saddle could not be loaded: ' + (e.message || e)); });
    if (w) w.fresh = false; const D = ladderFor(w2); if (D) { group.add(D); D.visible = false; w2.ladder = D; w2.let = 0; }
  }
  // (how far out its side is under the seat, 1 its left, -1 its right, the saddle's flaps over it: looked up, five centimetres at a time)
  function sideOf(w, side) { if (w.side[side]) return w.side[side]; const W = SADDLES[w.item], k = w.k, off = side * (W.arch || 0) * k, L = Array.from({ length: 140 }, (_, i) => { const d = i * 0.05; return Math.max(w.F.wide(d / w.body.s) * w.body.s + off, (0.2 + 0.41 * Math.min(d / k, 0.6)) * k * 0.72 + Math.max(0, off)) + 0.07; }); return (w.side[side] = (d) => { const f = clamp(d / 0.05, 0, 138.99), i = Math.floor(f); return L[i] + (L[i + 1] - L[i]) * (f - i); }); }
  const bodyMe = () => me.moves.body || { a: 0.41, b: 0.47, hs: 0.87, u: 0.31, f: 0.27, w: 0.09 }, planOf = (w, side, ground) => { const W = SADDLES[w.item]; return planUp({ P: poseOf(w), ground, rest: -w.F.seat.elements[13] * w.body.s, wide: sideOf(w, side), side, body: bodyMe(), deck: W.deck ? { wide: W.wide * w.k / 2, y: (W.deck - W.sinks) * w.k } : null }); };
  // (a rope ladder on each side of one too tall to step up on: it hangs level, whatever way its back slopes. Let down as you come to get up or start down, drawn up again once you sit or stand)
  const ROPE = new THREE.MeshStandardMaterial({ color: '#8b7450', roughness: 1 }), RUNG = new THREE.MeshStandardMaterial({ color: '#6a4a2d', roughness: 0.9 }), BAR = new THREE.CylinderGeometry(0.019, 0.019, 0.37, 7).rotateX(Math.PI / 2);
  function ladderFor(w) { const g = new THREE.Group(); for (const side of [1, -1]) { const D = ladderOf(planOf(w, side, -w.F.seat.elements[13] * w.body.s)); if (!D) return null; for (const z of [0.15, -0.15]) { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(D.ropes.map((p) => new THREE.Vector3(p[0], p[1], p[2] + z))), D.ropes.length * 2, 0.013, 5), ROPE); m.castShadow = true; m.frustumCulled = false; g.add(m); } for (const p of D.rungs) { const m = new THREE.Mesh(BAR, RUNG); m.position.set(...p); m.castShadow = true; m.frustumCulled = false; g.add(m); } } g.quaternion.setFromRotationMatrix(w.F.seat).invert(); return g; }

  // ── on and off ──
  let R = null, zoom = 1; const saddleOf = (id) => T.note(id).saddle || null, holds = (item) => count(carry.inv, item) > 0, modelOf = (id) => isle.models?.get(T.of(id)?.model) || S.bodyOf(id)?.M || null;
  function why(id) { const m = T.of(id), M = modelOf(id); if (!M) return 'far'; const F = fitOf(M); if (!F) return 'none'; if ((m.kg || 0) < RIDE.least) return 'small'; if (m.hurt) return 'hurt'; return ''; }
  const needs = (id) => { const M = modelOf(id), F = M && fitOf(M); return F ? F.item : null; };
  // YOUR VIEW STANDS ON YOUR SIDE OF IT: beside an animal with the eye beyond it, it is between you and your own picture. So the view comes round, no farther than it has to, till you are before it (not while you look about
  // yourself). As you come to get on, as you get down, and as its saddle goes on. h: the way it faces; side: 1 its left, -1 its right
  const outside = (dt, h, side, rate = 3) => { if (view.own || performance.now() - (input.lookedAt || 0) < 900) return; view.yaw += (viewFrom(view.yaw, h, side) - view.yaw) * (1 - Math.exp(-dt * rate)); }; let by = null;
  function put(id) { const item = needs(id); if (!item || saddleOf(id) || !holds(item)) return false; by = { id, t: 1.6 }; for (let i = 0; i < carry.inv.slots.length; i++) { const q = carry.inv.slots[i]; if (q && q.id === item) { takeOut(carry.inv, i, 1); break; } } carry.A.changed(); T.note(id, { saddle: item }); worn.set(id, { body: null, group: new THREE.Group(), fresh: true }); wear(id, item); play('saddle on', S.over?.(id)); G.saved(); return true; }
  function off(id) { const item = saddleOf(id); if (!item || R?.id === id) return false; if (carry.fits(item, 1) < 1) { carry.room(); return false; } T.note(id, { saddle: null }); wear(id, null); carry.give(item, 1); carry.A.changed(); play('saddle on', S.over?.(id)); G.saved(); return true; }

  // what your seat is, metres, in the frame of the seat's own middle (z ahead): hips, feet, hands
  function poseOf(w) {
    const W = SADDLES[w.item], k = w.k, y = (W.seat[1] - W.sinks) * k, fz = W.front * W.seat[0] * k, body = me.moves.body || { a: 0.45, b: 0.45, w: 0.09 }, leg = body.a + body.b;
    if (W.deck) { const dy = (W.deck - W.sinks) * k; return { hips: [0, y + 0.1, fz], feet: [[0.13, dy + 0.09, fz + body.a * 0.95], [-0.13, dy + 0.09, fz + body.a * 0.95]], pole: [0, 0.9, 1], out: 0, ahead: [0, 0, 1], hands: [[0.17, y + 0.22, fz + 0.32], [-0.17, y + 0.22, fz + 0.32]], palms: [0, -1, 0], flat: 1 }; }
    // (astride: the knees out over the flaps, the shins down its sides, clear of its skin)
    const down = Math.min(leg * 0.62, 0.58), wide = (d) => Math.max(w.F.wide(d / w.body.s) * w.body.s, (0.2 + 0.46 * d / k * 0.9) * k * 0.72) + 0.07, fx = Math.min(wide(down), leg * 0.78);
    return { hips: [0, y + 0.035, fz], feet: [[fx, y + 0.09 - down, fz + 0.2], [-fx, y + 0.09 - down, fz + 0.2]], pole: [0, 0.4, 1], out: 0.9, ahead: [0, 0, 1], /* (your palms on its front: the wrist, which is what is put somewhere, a hand's length behind that and a little over it) */ hands: [1, -1].map((q) => [q * W.hold[2] * k, (W.hold[1] - W.sinks) * k + 0.05, Math.abs(W.hold[0]) * k - 0.09]), palms: [0, -1, 0], fall: 0.55, flat: 0.7 };
  }
  // up into the saddle, from beside it
  function up(id) {
    if (R || !saddleOf(id) || why(id)) return false; wear(id, saddleOf(id)); const w = worn.get(id), m = T.of(id), a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === id); if (!w || !w.body || !a) return false; if (gather.job) gather.letGo(); if (carry.hand) { R = null; carry.hold(null); }
    const A = { walk: Math.max(m.walk || 0, MOVE.walk), run: runsOf(m, MOVE), wades: Math.max(m.walk || 0, MOVE.run), turn: m.turn || 0.6, kg: m.kg || 1000, half: a.half, r: a.wide / 2, long: a.long }, fast = A.run;          // (how fast it runs: by its kind, the one table in rules_tame.js; and never slower than you walk)
    R = { id, w, A, fast, at: { x: a.x, z: a.z, h: a.heading, v: 0, w: 0 }, can: canOf(A), t: 0, state: 'go', pose: poseOf(w), shapes: [], looked: 0, still: 0, k: 0 }; const L = beside(); if (!L) { R = null; carry.word('No room to get up here'); return false; } R.plan = L;
    S.last = id; ways.skip = id; zoom = 1; T.ride(id, () => R && { x: R.at.x, z: R.at.z, h: R.at.h, v: R.at.v }, (B) => settle(B)); T.order(id, 'follow', { who: 0 }); /* (from now on: a game shut in the saddle finds it beside you, not on its way back to where it was told to stay) */ G.saved(); return true;
  }
  // ── beside it ── where you stand to get up and where you come down: by the saddle, on the side you are on if there is room, or else the other; a little farther out or along where something is in the way
  const local = (x, z) => { const h = R.at.h, dx = x - p0.x, dz = z - p0.z; return [Math.cos(h) * dx - Math.sin(h) * dz, Math.sin(h) * dx + Math.cos(h) * dz]; }, world = (x, z) => { const h = R.at.h; return [p0.x + Math.cos(h) * x + Math.sin(h) * z, p0.z - Math.sin(h) * x + Math.cos(h) * z]; };
  const roomAt = (x, z) => !(isle.waterDepthAt(x, z) > 0.9) && !ways.near(x, z).some((q) => inside(q, x, z, 0.32)[0] > 0) && ways.free(x, floor(x, z), z, 0.3);
  function beside() {
    seatAt(p0); const on = R.state === 'on' ? 1 : local(me.pos.x, me.pos.z)[0] >= 0 ? 1 : -1, skip = ways.skip; ways.skip = R.id; let got = null;
    for (const side of [on, -on]) { let L = planOf(R.w, side, isle.heightAt(R.at.x, R.at.z) - p0.y), [x, z] = world(...L.spot); L = planOf(R.w, side, floor(x, z) - p0.y); for (const out of [0, 0.3, 0.6]) for (const along of [0, 0.35, -0.35]) if (!got) { const [px, pz] = world(L.spot[0] + side * out, L.spot[1] + along); if (roomAt(px, pz)) got = Object.assign(L, { to: [px, pz], off: [out * side, along] }); } if (got) break; }
    ways.skip = skip; return got;
  }
  // down: it comes to a stand first
  function down() { if (!R || R.state === 'down') return false; if (R.state === 'go') { leave(); return true; } if (R.state === 'up') return false; if (R.at.v > 0.2) { R.stops = true; return true; } const L = beside(); if (!L) { R.stops = false; carry.word('No room to get down here'); return false; } R.stops = false; R.state = 'down'; R.t = 0; R.plan = L; const h = wrap(R.at.h - L.side * Math.PI / 2); R.to = { x: L.to[0], z: L.to[1], h }; R.at.v = 0; return true; }
  function leave() { R = null; ways.skip = 0; me.moves.bed = null; me.moves.hold = null; T.ride(0); }
  function done() { const r = R; R = null; ways.skip = 0; me.moves.bed = null; me.moves.hold = null; me.moves.bow = 0; me.place(new THREE.Vector3(r.to.x, floor(r.to.x, r.to.z), r.to.z), r.to.h); T.ride(0); const by = Math.hypot(r.at.x - lab.x, r.at.z - lab.z) < T.rules.home.r + T.rules.home.sees; T.order(r.id, by ? 'home' : 'follow', by ? { x: lab.x, z: lab.z } : { who: 0 }); /* (got down from at the lab, it is at home there; anywhere else it waits for you) */ G.saved(); }

  // ── before you are walked ── (gather.js) where it goes, and where you sit on it: level, by its own going; settle() puts you on it as it is drawn
  const D = { hips: new THREE.Vector3(), feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), ahead: new THREE.Vector3(), legs: 1, flat: 1 }, HOLD = { hands: [new THREE.Vector3(), new THREE.Vector3()], palms: [new THREE.Vector3(), new THREE.Vector3()], fingers: [new THREE.Vector3(), new THREE.Vector3()], share: [1, 1] }, F0 = new THREE.Matrix4(), F1 = new THREE.Matrix4(), M4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // (the seat's middle over the ground, level: from the model at rest; ahead and aside where it has been of late as it is drawn, so that your eyes are over your own hips)
  const seatAt = (o) => { const e = R.w.F.seat.elements, s = R.w.body.s, x = R.by ? R.by[0] : e[12] * s, y = e[13] * s, z = R.by ? R.by[1] : e[14] * s, h = R.at.h; return o.set(R.at.x + Math.cos(h) * x + Math.sin(h) * z, isle.heightAt(R.at.x, R.at.z) + y, R.at.z - Math.sin(h) * x + Math.cos(h) * z); };
  const higher = (dt, on) => { const to = on ? Math.max(RIDE.lift[0] + RIDE.lift[1] * R.A.long, (me.up || 0) + RIDE.lift[2] - Math.sin(RIDE.tilt) * (RIDE.back[0] + RIDE.back[1] * R.A.long)) : 0; view.lift = (view.lift || 0) + (to - (view.lift || 0)) * (1 - Math.exp(-dt * 2)); if (!on && view.lift < 0.005) view.lift = 0; };
  const farOf = () => (RIDE.back[0] + RIDE.back[1] * R.A.long) / 2.6;
  function before(dt, o, push) {
    if (!R) return null; const m = T.of(R.id), B = S.bodyOf(R.id) || (m && m.tame && (R.lost = (R.lost || 0) + dt) < 4 ? R.w.body : null); if (S.bodyOf(R.id)) R.lost = 0; if (!m || !m.tame || !B) { if (R.state === 'go') { leave(); return null; } if (R.state !== 'down') { R.to = { x: me.pos.x, z: me.pos.z, h: me.heading }; } done(); return null; } if (B !== R.w.body) { wear(R.id, saddleOf(R.id)); R.w = worn.get(R.id) || R.w; }
    R.t += dt; R.fresh = true; R.A.run = m.hurt ? R.A.walk : R.fast; const riding = R.state === 'on'; if (riding && m.hurt && !R.told) { R.told = true; carry.word((S.nameOf(R.id) || 'It') + ' is badly hurt'); down(); }
    if ((R.looked -= dt) <= 0) { R.looked = 0.12; R.shapes = round(R.id, R.at.x, R.at.z, R.A); }
    const mv = o.move, go = riding && !R.stops && mv.mag > 0.08 && !carry.open, f = o.yaw, to = go ? Math.atan2(Math.sin(f) * mv.y - Math.cos(f) * mv.x, Math.cos(f) * mv.y + Math.sin(f) * mv.x) : null; steps(R.at, dt, { to, push: go ? Math.min(1, mv.mag * 1.25) : 0, run: o.run }, R.A, { can: R.can, slope: slopeAt, shapes: R.shapes, wet: (x, z) => clamp(((isle.waterDepthAt(x, z) || 0) / R.A.long - RIDE.water[0]) / (RIDE.water[1] - RIDE.water[0])) });
    R.still = R.at.v < 0.15 && Math.abs(R.at.w || 0) < 0.05 ? R.still + dt : 0;
    if (R.state === 'go') return walkTo(dt, o); if (R.state !== 'on') return climb(dt, o); if (R.stops && R.at.v <= 0.2) { down(); if (R.state !== 'on') return climb(0, o); }
    seatAt(p0); const k = R.k = 1, P = R.pose, h = R.at.h, face = h, x = p0.x, z = p0.z;
    // (your feet's height as the game knows it is the ground's; `up` is how far over it you are drawn)
    me.pos.set(x, floor(x, z), z); me.heading = face; me.speed = 0; me.want = 0; me.drawnY = me.pos.y; const hipsY = p0.y + P.hips[1]; me.up = hipsY - 0.86 - me.pos.y + (R.tip ? (R.tip.slow + (R.tip.dy - R.tip.slow) * 0.5) * k : 0);
    F0.compose(V.set(x, hipsY - P.hips[1], z), q0.setFromAxisAngle(Y, face), s0.set(1, 1, 1)); const put3 = (v, a) => v.set(...a).applyMatrix4(F0); put3(D.hips, P.hips); for (const i of [0, 1]) { put3(D.feet[i], P.feet[i]); put3(HOLD.hands[i], P.hands[i]); HOLD.palms[i].set(...P.palms); HOLD.fingers[i].set(0, -(P.fall || 0.25), 1).applyQuaternion(q0); } D.ahead.set(...P.ahead).applyQuaternion(q0); D.poles = P.out; D.pole.set(...P.pole).applyQuaternion(q0); D.legs = 1; HOLD.share[0] = HOLD.share[1] = 1;
    // (the knees out to each side: M.bed has one way for both, a crouch has a side for each; so it is worn as a crouch with no lean)
    const tip = R.tip || (R.tip = { pitch: 0, roll: 0, dy: 0, slow: 0, lag: 0, v: 0 });
    // (you keep upright over a back that tips and rolls, and give at the waist: your shoulders come after your hips on each of its steps, as on a spring)
    { const D0 = Math.min(dt, 0.05); tip.slow += (tip.dy - tip.slow) * (1 - Math.exp(-D0 * 1.2)); const want = clamp((tip.dy - tip.slow) * RIDE.give.lean, -RIDE.give.most, RIDE.give.most); tip.v += ((want - tip.lag) * RIDE.give.spring - tip.v * RIDE.give.damp) * D0; tip.lag += tip.v * D0; }
    me.moves.bed = { crouch: true, k: 1, footK: 1, lean: (RIDE.give.sits + (R.at.v > R.A.walk * 1.5 ? RIDE.give.runs : 0) - tip.pitch * 0.85 + tip.lag) * k, roll: -tip.roll * 0.8 * k, hips: D.hips, feet: D.feet, pole: D.pole, out: P.out, ahead: D.ahead, legs: D.legs, hands: [null, null], arms: 0 }; me.moves.hold = HOLD; me.moves.look = null;
    // (through your own eyes: a little down at first, so that you see what you sit on and your hands)
    if (view.own && !R.own) view.pitch = R.pose.flat === 1 ? RIDE.eyes[1] : RIDE.eyes[0]; R.own = view.own;
    // (your eyes: farther back behind something this long, coming round behind it as it turns, when you leave them alone)
    zoom += (farOf() - zoom) * (1 - Math.exp(-dt * 2)); view.far = zoom; higher(dt, 1); if (!view.own && R.at.v > 0.4 && performance.now() - (input.lookedAt || 0) > 1500 && go && Math.abs(mv.x) < 0.3) view.yaw += wrap(h - view.yaw) * (1 - Math.exp(-dt * 1.2));
    return { ...o, move: NONE, run: false, yaw: face, clip: STAND };
  }
  // you walk to its side by the saddle: round its head or its tail first if you are there
  function walkTo(dt, o) {
    outside(dt, R.at.h, R.plan.side); zoom += (farOf() - zoom) * (1 - Math.exp(-dt * 1.6)); view.far = zoom; seatAt(p0); const L = R.plan, s = L.side, [lx, lz] = local(me.pos.x, me.pos.z), clear = Math.abs(L.spot[0]) - 0.12, d = Math.hypot(L.to[0] - me.pos.x, L.to[1] - me.pos.z), [tx, tz] = lx * s >= clear || Math.abs(lz - L.spot[1]) < 0.3 ? L.to : world(s * (Math.abs(L.spot[0]) + 0.2), lz), dx = tx - me.pos.x, dz = tz - me.pos.z;
    if (d < 0.14 || (R.t > 3.5 && d < 0.8)) { R.state = 'up'; R.t = 0; R.from = { x: me.pos.x - L.to[0] + (L.to[0] - world(...L.spot)[0]), z: me.pos.z - L.to[1] + (L.to[1] - world(...L.spot)[1]), h: me.heading }; return climb(0, o); }
    if (R.t > Math.max(5, R.A.long)) /* (from the nose of the longest it is ten steps) */ { leave(); carry.word('No way to its side'); return null; }
    return { ...o, move: { x: 0, y: 1, mag: clamp(0.22 + Math.hypot(dx, dz) * 0.4, 0.22, 0.7) }, run: false, yaw: Math.atan2(dx, dz) };
  }
  // up into the saddle, or down from it (getup.js): made on the ground beside it, and the more of you is on its back the more you go with it
  function climb(dt, o) {
    const L = R.plan, up1 = R.state === 'up', t = up1 ? R.t : L.secs - R.t * 1.08, Q = R.out = poseUp(L, t, R.out), P = R.pose, h = R.at.h; if (up1 && t >= L.secs) { R.state = 'on'; R.k = 1; hello(); } if (!up1 && t <= 0) { done(); return null; }
    seatAt(p0); if (up1 && !R.landed && t >= L.secs - LANDS) { R.landed = true; play('mounts', p0.clone()); } F0.compose(p0, q0.setFromAxisAngle(Y, h), s0.set(1, 1, 1)); const put3 = (v, a) => v.set(...a).applyMatrix4(F0), dir = (v, a) => v.set(...a).applyQuaternion(q0).normalize();
    // (you begin, and end, where you stood, which is not quite where the plan has you)
    const e = 1 - smooth(clamp(t / 0.45)), ex = up1 ? R.from.x : R.to.x - world(...L.spot)[0], ez = up1 ? R.from.z : R.to.z - world(...L.spot)[1], shift = (v) => { v.x += ex * e; v.z += ez * e; return v; }, turned = wrap(h + Q.turn + (up1 ? wrap(R.from.h - h + L.side * Math.PI / 2) * e : 0));
    shift(put3(D.hips, Q.hips)); for (const i of [0, 1]) { shift(put3(D.feet[i], Q.feet[i])); put3(HOLD.hands[i], Q.hands[i]); dir(HOLD.palms[i], Q.palms[i]); dir(HOLD.fingers[i], Q.fingers[i]); } R.k = Q.on;
    // (each foot is heard as it lands: on a rung or a loop that hangs in ropes, or on the ground (feet.js). Up onto a low one it is your hands taking hold, in the same moment)
    if (R.heard?.up !== up1) R.heard = { up: up1, L: landings(L, up1), i: 0 }; for (const H = R.heard; H.i < H.L.length && (up1 ? t >= H.L[H.i].t : t <= H.L[H.i].t); H.i++) { const q = H.L[H.i]; if (!q.rung) me.landed = true; else if (L.n < 2) play('to hand', D.feet[q.foot].clone()); else play('rope rung', D.feet[q.foot].clone()); }
    const c = Q.knees, sn = Math.sin(turned), cs = Math.cos(turned); D.ahead.set(sn, 0, cs); D.pole.set(sn * (P.pole[2] * (1 - c) + 0.35 * c), P.pole[1] * (1 - c) + 0.35 * c, cs * (P.pole[2] * (1 - c) + 0.35 * c)); D.legs = 1; HOLD.share[0] = HOLD.share[1] = smooth(clamp(t / 0.3));
    const hs = me.moves.body?.hs || 0.86; me.pos.set(D.hips.x, floor(D.hips.x, D.hips.z), D.hips.z); me.heading = turned; me.speed = 0; me.want = 0; me.drawnY = me.pos.y; me.up = Math.max(0, D.hips.y - me.pos.y - hs + (hs - 0.86) * smooth(clamp(t / 0.6)));
    me.moves.bed = { crouch: true, k: Q.wear, footK: Q.wear, lean: Q.lean + RIDE.give.sits * Q.on, roll: 0, hips: D.hips, feet: D.feet, pole: D.pole, out: P.out * (1 - c) + 1.15 * c, ahead: D.ahead, legs: 1, hands: [null, null], arms: 0, chin: Q.chin }; me.moves.hold = HOLD; me.moves.look = null; R.tip = null;
    // (your view comes round to where it looks, a little from above; and goes back to its old place as you come down)
    // (not while you are still on the ladder: its body would be between you and yourself)
    if (up1) { const q = (1 - Math.exp(-dt * 3.2)) * smooth(clamp((t / L.secs - 0.45) / 0.3)); view.yaw += wrap(h - view.yaw) * q; view.chase.pitch += (RIDE.tilt - view.chase.pitch) * q; if (t / L.secs < 0.45) outside(dt, h, L.side); } else outside(dt, h, L.side, 2.4); /* (and stays as far off till you are most of the way down) */ const off = up1 || t / L.secs > 0.35; zoom += ((off ? farOf() : 1) - zoom) * (1 - Math.exp(-dt * 1.6)); view.far = zoom; higher(dt, off ? 1 : 0);
    return { ...o, move: NONE, run: false, yaw: turned, clip: STAND };
  }
  // (its body is posed for this very picture: the seat as it is now, and you on it. Going up and coming down, so much of it as you are up)
  function settle(B) {
    if (!R || !R.w || R.w.body !== B || R.state === 'go') return;
    // (its feet as they come down, just now, as it is drawn: a big one's are heard, its fore feet less; and the saddle gives with every hind one)
    for (const k of (R.tread ||= makeTread())(B)) if (R.at.v > 0.2) { if (R.A.kg > 1500) play('heavy step', V.set(R.at.x, isle.heightAt(R.at.x, R.at.z), R.at.z).clone(), k); if (k === 1) play('riding', me.pos); }
    const w = R.w, r = me.c.root; B.o.updateMatrixWorld(true); F1.multiplyMatrices(w.bone.matrixWorld, w.F.of).decompose(p0, q0, s0); s0.set(1, 1, 1); const e = F0.elements, k = R.k, qa = new THREE.Quaternion().setFromRotationMatrix(M4.extractRotation(F0));
    // (how its back tips just now, for the next pose of yours: nose down, and over to one side; and how far it is over where it stands at rest)
    { const q = qa.clone().invert().multiply(q0), f = V.set(0, 0, 1).applyQuaternion(q).y, x = V.set(1, 0, 0).applyQuaternion(q).y; if (R.tip) { R.tip.pitch = -Math.asin(clamp(f, -1, 1)); R.tip.roll = Math.asin(clamp(x, -1, 1)); R.tip.dy = p0.y - e[13]; }
      const h = R.at.h, dx = p0.x - R.at.x, dz = p0.z - R.at.z, a = Math.cos(h) * dx - Math.sin(h) * dz, b = Math.sin(h) * dx + Math.cos(h) * dz; if (!R.by) R.by = [a, b]; else if (R.fresh) { R.by[0] += (a - R.by[0]) * 0.08; R.by[1] += (b - R.by[1]) * 0.08; } }
    if (k < 1) { p0.lerpVectors(V.set(e[12], e[13], e[14]), p0, k); q0.slerpQuaternions(qa, q0.clone(), k); }
    // (once for a pose of yours: drawn a second time with none in between, it is from the same pose again)
    const was = R.was || (R.was = { p: new THREE.Vector3(), q: new THREE.Quaternion() }); if (R.fresh) { R.fresh = false; was.p.copy(r.position); was.q.copy(r.quaternion); } else { r.position.copy(was.p); r.quaternion.copy(was.q); }
    F1.compose(p0, q0, s0); M4.copy(F0).invert().premultiply(F1); r.updateMatrix(); r.matrix.premultiply(M4); r.matrix.decompose(r.position, r.quaternion, r.scale); r.updateMatrixWorld(true); R.sat = [p0.x, p0.y, p0.z];
  }
  let told = !!G.had?.rode; function hello() { if (told) return; told = true; carry.tell(input.touch ? 'Stand still to get down' : 'Shift to run, E to get down', { while: () => !!R && R.state === 'on' && !gather.ask?.isOpen }); }

  // ── what is offered at its side ── (tame.js: a second sign)
  S.seconds.push((id) => { const w = why(id), item = needs(id); if (w === 'none' || w === 'small' || w === 'far') return null; if (saddleOf(id)) return w === 'hurt' ? null : { text: 'Ride', act: () => up(id) }; return item && holds(item) ? { text: 'Put the saddle on', act: () => put(id) } : null; });
  S.acts.push((id, m) => { const w = why(id), item = needs(id); if (w === 'none' || w === 'small') return null; const by = m.x != null && Math.hypot(m.x - me.pos.x, m.z - me.pos.z) < 9; if (saddleOf(id)) return { text: 'Take saddle off' + (R?.id === id ? ' (get down first)' : by ? '' : ' (too far)'), dull: !by || R?.id === id, act: () => off(id) }; return { text: holds(item) ? 'Put saddle on' + (by ? '' : ' (too far)') : 'Needs a saddle', dull: !holds(item) || !by, act: () => put(id) }; });

  const M = {
    get on() { return R ? R.id : 0; }, get ride() { return R; }, /* (your hands on the saddle seen through your own eyes: while you look about the way it faces) */ get hands() { return !!R && R.k > 0.8 && Math.abs(wrap(view.yaw - R.at.h)) < 0.9; }, put, take: off, up, down, why, needs, saddleOf, fitOf, backOf, worn, before, get told() { return told; },
    keys() { if (R && !carry.open && R.state === 'on' && input.tap('KeyE')) down(); },
    step(dt) {
      // (each of yours that has a saddle wears it, on whatever body it is drawn with just now)
      for (const m of S.mine()) { const s = saddleOf(m.id), w = worn.get(m.id), B = S.bodyOf(m.id); if ((s && B && (!w || w.body !== B)) || (w && !s)) wear(m.id, s); if (w && w.grow && w.t < 1.001) { w.t = Math.min(1.01, w.t + dt / 0.5); const k = smooth(clamp(w.t)); w.grow.scale.setScalar(Math.max(0.01, k)); } if (w && w.ladder) { const on = !!R && R.w === w && (R.state === 'go' || R.state === 'down' || (R.state === 'up' && R.t < R.plan.climb + 0.5)); if (on !== !!w.down) { w.down = on; if (on ? w.let < 0.5 : w.let > 0.5) sounds.play(on ? 'ladder down' : 'ladder up', { at: w.ladder.getWorldPosition(new THREE.Vector3()) }); } w.let = clamp(w.let + (on ? dt / 0.35 : -dt / 0.5)); w.ladder.visible = w.let > 0.01; w.ladder.scale.y = Math.max(0.01, smooth(w.let)); } } for (const [id, w] of worn) if (w.body && w.body !== S.bodyOf(id)) { w.group.removeFromParent(); worn.delete(id); }
      if (by && !R && me.speed < 0.3 && (by.t -= dt) > 0) { const a = isle.near(me.pos.x, me.pos.z, 8, 'animals').animals.find((q) => q.id === by.id); if (a) { const dx = me.pos.x - a.x, dz = me.pos.z - a.z; outside(dt, a.heading, Math.cos(a.heading) * dx - Math.sin(a.heading) * dz >= 0 ? 1 : -1); } } else by = null;
      if (!R) { me.up = 0; if (view.lift) higher(dt, 0); if (zoom !== 1 || view.far) { zoom += (1 - zoom) * (1 - Math.exp(-dt * 2)); view.far = zoom; if (Math.abs(zoom - 1) < 0.01) { zoom = 1; view.far = 0; } } return; }
      // (standing still, how to get down again; walking, nothing in the picture)
      const e = R.still > 0.6 && R.state === 'on' && !carry.open, at = seatAt(V).clone(); at.y -= 0.35; gather.sign = e ? { key: input.touch ? 'Tap' : 'E', text: 'Get down', dull: false, up: 0, aside: 44 + (view.own ? 0 : 30 * R.A.r), at } : null;
    },
  };
  void TAME; void camera; return M;
}
