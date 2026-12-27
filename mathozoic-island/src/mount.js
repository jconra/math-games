// RIDING ONE OF YOURS: a saddle on its back (the game's maker's own two: one for most, a wooden seat with a roof for a long-neck), you in it, and it goes where you push, as heavily as it is.
// Where it goes is worked out here (steps() below: its own pace, its own turning, never where it could not walk by itself: labs/ecosystem-rt/world.js canWalk; trunks, rocks, walls and fences
// stop it); the simulation is told (isle.tame.ride), and its body is drawn there with its own walk and run. You sit where the saddle is as its body moves THIS frame: your pose is made on a
// level seat by your own frame, and the whole of you is then put on the real one, so that nothing slides and nothing floats.
//   const M = makeMount(G, S)     S: tame.js's own handle        M.on the id you ride, or 0     M.put(id), M.off(id) a saddle on and off     M.up(id), M.down()
//   M.keys(), M.before(dt, o, push), M.step(dt)
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=7';
import { Body, MeshoptDecoder } from '../../labs/dino/bodies.js?v=19';
import { things, inside } from '../../labs/dino/walk.js?v=5';
import { STAND } from '../../pi-nebula/src/player.js';
import { SEATS, PACKS, RIDE, TAME } from './rules_tame.js?v=2';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), smooth = (t) => t * t * (3 - 2 * t), NONE = { x: 0, y: 0, mag: 0 };
// (seconds from the leather's first sound to your weight in it: DINO — INTO THE SADDLE)
const LANDS = 0.1;
// HIS SADDLES as they lie in their files: `front` the way they face, `seat` where you sit [x, y] (y up), `hold` where the hands go [x, y, half apart], `foot` where the feet are under the seat, `wide`
// the back it goes over, `kinds` the item in the pack
export const SADDLES = {
  saddle: { file: 'Saddle', front: -1, seat: [-0.03, 0.385], hold: [-0.4, 0.61, 0.1], wide: 0.56, sinks: 0.27, size: [0.95, 1.35] },
  bigsaddle: { file: 'LongNeckSaddle', front: 1, seat: [0.13, 0.575], deck: 0.505, wide: 0.54, sinks: 0.36, size: [2, 8] },
};
// ITS FEET, BY ITS BACK as it is drawn (y: how high, metres): true on the frame it has sunk and turns up again, which is when feet have come down and taken its weight. By this it is heard to
// tread, at a walk and at a run, whatever its size and its clip. What is less than a third of its usual rise and fall is no step (a wobble at the top of one), nor is a second within 0.16 s
export function treads(S, y, dt) {
  S.since = (S.since ?? 1) + dt; if (S.low == null) { S.low = S.high = y; S.down = true; S.usual = 0; return false; } S.usual *= Math.exp(-dt * 0.35);
  if (!S.down) { if (y > S.high) S.high = y; else if (y < S.high - Math.max(0.002, S.usual * 0.08)) { S.down = true; S.low = y; } return false; }
  if (y < S.low) S.low = y; const fell = S.high - S.low; if (y < S.low + Math.max(0.002, S.usual * 0.05)) return false; S.down = false; S.high = y;
  if (fell < Math.max(0.008, S.usual * 0.33) || S.since < 0.16) return false; S.usual = Math.max(S.usual, Math.min(fell, 0.5)); S.since = 0; return true;
}
// ONE STEP OF IT: at { x, z, h, v }, the way it is pushed (a heading, or null) and how hard (0..1), what it is { walk, top, turn, kg, half, r }, and what is round it. Plain arithmetic
// (tests/mount.test.mjs). can(x, z): could it stand there; shapes: what stands in its way, as walk.js has them.
export function steps(at, dt, { to = null, push = 0, run = false }, A, { can, slope = () => 0, shapes = [] }) {
  const slow = Math.cbrt(Math.max(1, A.kg / 1000)), want = to == null ? 0 : (run ? Math.max(A.walk, A.top * RIDE.run) : A.walk) * push, turn = A.turn * RIDE.turn;
  // (it finds its own way round a trunk or a rock before it, as it does when it is wild: the nearest way to yours that is free as far as it looks, on the side it has begun on)
  if (to == null) { at.off = 0; at.soon = 0; } else if ((at.soon = (at.soon || 0) - dt) <= 0) { at.soon = 0.12; const far = A.half + A.r + RIDE.looks[0] + at.v * RIDE.looks[1], n = Math.ceil(far / (A.r * 0.8)), s = at.off < 0 ? -1 : 1, free = (h) => { const sx = Math.sin(h), cz = Math.cos(h); for (let i = 1; i <= n; i++) { const l = far * i / n, x = at.x + sx * l, z = at.z + cz * l; for (const q of shapes) if (inside(q, x, z, A.r + 0.08)[0] > 0 && !(l < A.half + A.r && inside(q, at.x, at.z, A.r + A.half)[0] <= 0)) return false; } return true; }; let off = 0; if (!free(to)) { off = null; at.jam = at.v < 0.2 ? (at.jam || 0) + 1 : 0; for (let k = at.jam > 8 ? 4 : 1; k <= 9 && off == null; k++) for (const m of at.jam > 8 ? [-s, s] : [s, -s]) if (free(to + m * k * 0.3)) { off = m * k * 0.3; break; } } at.off = off ?? at.off ?? 0; }
  const d = to == null ? 0 : wrap(to + (at.off || 0) - at.h);
  // (far round to go: it slows, and turns nearly on the spot; and up or down a slope it is slower, as it is by itself)
  const goal = want * (Math.abs(d) > 1.2 ? 0.25 : 1) * Math.max(0.35, 1 - slope(at.x, at.z) / 45); at.v += clamp(goal - at.v, -RIDE.stop / slow * dt, RIDE.gain / slow * dt); if (at.v < 0.02 && !want) at.v = 0;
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

export function makeMount(G, S) {
  const { isle, me, carry, gather, input, view, ways, sounds, floor, camera } = G, T = isle.tame, L = isle.L, V = new THREE.Vector3(), play = (n, at) => sounds.play(n, { at });
  // ── the ground it can walk: the same squares the simulation has ──
  const cellAt = (x, z) => { const i = Math.floor((x + L.world / 2) / L.cell), j = Math.floor((z + L.world / 2) / L.cell); return i < 0 || j < 0 || i >= L.n || j >= L.n ? -1 : j * L.n + i; }, lab = G.lab;
  const canOf = (A) => (x, z) => { const f = cellAt(x, z); if (f < 0 || L.kind[f] === 0 || L.kind[f] === 6 || L.slope[f] > (A.kg > 1000 ? 35 : A.kg > 100 ? 38 : 42)) return false; return Math.hypot(x - lab.x, z - lab.z) > lab.r + 1 + A.r + A.half * 0.5; }, slopeAt = (x, z) => { const f = cellAt(x, z); return f < 0 ? 0 : L.slope[f]; };
  // (a trunk it bends aside and a rock it steps over are not in its way: physics.js trunkPass, rockPass, at the numbers the simulation runs with)
  const round = (id, x, z, A) => { const n = isle.near(x, z, A.half + A.r + 6), k = Math.cbrt(A.kg / 1000); n.animals = n.animals.filter((a) => a.id !== id && a.long > 2); n.trunks = n.trunks.filter((t) => t.r > 0.05 * k); n.boulders = n.boulders.filter((b) => b.height > k); n.stumps = n.stumps.filter((s) => (s.height ?? 0.5) > 0.5 * k); n.fallen = n.fallen.filter((f) => f.r * 2 > k); n.pieces = []; return things(n); };

  // ── the saddles ── fetched the first time one is asked for; where one goes on each model is worked out once from its skin, standing at rest
  const loads = {}, load = (item) => (loads[item] ||= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL(`../models/${SADDLES[item].file}.glb`, import.meta.url).href).then((g) => { const o = g.scene; o.traverse((q) => { if (q.isMesh) { q.castShadow = true; q.frustumCulled = false; } }); return o; }).catch((e) => { delete loads[item]; throw e; }));
  // (a place on its back: `at` along it, going with `bone`; rim: past what stands up along its middle, plates or a sail. -> { of: the place seen from the bone, seat: from the model, wide(down): how
  // far its side is from the middle there, so much under the top }, in the model's own measure)
  const places = new Map(), skins = new Map(); function placeOf(M, at, boneName, rim = 0) {
    const key = M.name + at + boneName; if (places.has(key)) return places.get(key); let K = skins.get(M.name);
    if (!K) { const B = new Body(M, 1), pts = [], bones = {}, v = new THREE.Vector3(); B.pose({ a: { clip: 'Idle', t: 0.4, w: 1 } }); B.o.updateMatrixWorld(true); let z0 = 1e9, z1 = -1e9; for (const o of B.meshes) { const q = o.geometry.attributes.position; for (let i = 0; i < q.count; i++) { v.fromBufferAttribute(q, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld); pts.push([v.x, v.y, v.z]); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } } B.o.traverse((o) => { if (o.isBone) bones[o.name] = o.matrixWorld.clone().invert(); }); B.dispose(); skins.set(M.name, K = { pts, bones, z0, long: z1 - z0 }); }
    // (the top of its back at a place along it, and the middle of it there: tails and necks swing)
    const { long } = K, slice = (z) => { let l = K.pts.filter((p) => Math.abs(p[2] - z) < long * 0.025); const low = Math.min(...l.map((p) => p[1])), high = Math.max(...l.map((p) => p[1])), body = l.filter((p) => p[1] > low + (high - low) * 0.3 && p[1] < low + (high - low) * 0.75), mid = body.length ? (Math.max(...body.map((p) => p[0])) + Math.min(...body.map((p) => p[0]))) / 2 : 0; if (rim) l = l.filter((p) => Math.abs(p[0] - mid) > rim * long); return { l, mid, top: Math.max(...l.map((p) => p[1])) }; }, z = K.z0 + long * at, a = slice(z), f = slice(z + long * 0.05), b = slice(z - long * 0.05), bone = K.bones[boneName]; let F = null;
    if (bone && a.l.length && f.l.length && b.l.length) { const tilt = Math.atan2(f.top - b.top, long * 0.1), seat = new THREE.Matrix4().makeRotationX(-tilt * 0.8).setPosition(a.mid, (a.top + (f.top + b.top) / 2) / 2, z), wide = (down) => { let m = 0; for (const p of a.l) if (p[1] > a.top - down) m = Math.max(m, Math.abs(p[0] - a.mid)); return m; }; F = { of: bone.clone().multiply(seat), seat, bone: boneName, wide, z }; }
    places.set(key, F); return F;
  }
  const fitOf = (M) => { const Q = SEATS[M.name], F = Q && placeOf(M, Q.at, Q.bone); return F ? (F.item ||= Q.big ? 'bigsaddle' : 'saddle', F.size ||= Q.size || 1, F) : null; }, backOf = (M) => { const [at, bone, rim] = PACKS[M.name] || PACKS.other; return placeOf(M, at, bone, rim); };
  const worn = new Map();          // id -> { body, group, item }
  function wear(id, item) {
    const B = S.bodyOf(id), w = worn.get(id); if (w && (w.body !== B || w.item !== item || !item)) { w.group.removeFromParent(); worn.delete(id); } if (!item || !B || worn.has(id)) return; const F = fitOf(B.M); if (!F) return; let bone = null; B.o.traverse((o) => { if (o.isBone && o.name === F.bone) bone = o; }); const group = new THREE.Group(), W = SADDLES[item], w2 = { body: B, item, group, F, bone };
    // (as big as its back is wide where the flaps end; and no bigger than you can sit in)
    const k = clamp(2 * F.wide(W.sinks * W.size[0] * 1.2 / B.s) * B.s / W.wide * F.size, ...W.size); w2.k = k; group.matrixAutoUpdate = false; group.matrix.copy(F.of).multiply(new THREE.Matrix4().makeScale(1 / B.s, 1 / B.s, 1 / B.s)); bone.add(group); worn.set(id, w2);
    const fresh = !!w?.fresh; load(item).then((o) => { const m = o.clone(), g = new THREE.Group(); m.scale.setScalar(k); m.rotation.y = W.front > 0 ? -Math.PI / 2 : Math.PI / 2; m.position.y = -W.sinks * k; g.add(m); group.add(g); g.scale.setScalar(0.01); w2.grow = g; w2.t = fresh ? 0 : 1; }).catch((e) => { console.error(e); G.oops?.('The saddle could not be loaded: ' + (e.message || e)); });
    if (w) w.fresh = false;
  }

  // ── on and off ──
  let R = null, zoom = 1; const saddleOf = (id) => T.note(id).saddle || null, holds = (item) => count(carry.inv, item) > 0, modelOf = (id) => isle.models?.get(T.of(id)?.model) || S.bodyOf(id)?.M || null;
  function why(id) { const m = T.of(id), M = modelOf(id); if (!M) return 'far'; const F = fitOf(M); if (!F) return 'none'; if ((m.kg || 0) < RIDE.least) return 'small'; if (m.hurt) return 'hurt'; return ''; }
  const needs = (id) => { const M = modelOf(id), F = M && fitOf(M); return F ? F.item : null; };
  function put(id) { const item = needs(id); if (!item || saddleOf(id) || !holds(item)) return false; for (let i = 0; i < carry.inv.slots.length; i++) { const q = carry.inv.slots[i]; if (q && q.id === item) { takeOut(carry.inv, i, 1); break; } } carry.A.changed(); T.note(id, { saddle: item }); worn.set(id, { body: null, group: new THREE.Group(), fresh: true }); wear(id, item); play('saddle on', S.over?.(id)); G.saved(); return true; }
  function off(id) { const item = saddleOf(id); if (!item || R?.id === id) return false; if (carry.fits(item, 1) < 1) { carry.room(); return false; } T.note(id, { saddle: null }); wear(id, null); carry.give(item, 1); carry.A.changed(); play('saddle on', S.over?.(id)); G.saved(); return true; }

  // what your seat is, metres, in the frame of the seat's own middle (z ahead): hips, feet, hands
  function poseOf(w) {
    const W = SADDLES[w.item], k = w.k, y = (W.seat[1] - W.sinks) * k, fz = W.front * W.seat[0] * k, body = me.moves.body || { a: 0.45, b: 0.45, w: 0.09 }, leg = body.a + body.b;
    if (W.deck) { const dy = (W.deck - W.sinks) * k; return { hips: [0, y + 0.1, fz], feet: [[0.13, dy + 0.09, fz + body.a * 0.95], [-0.13, dy + 0.09, fz + body.a * 0.95]], pole: [0, 0.9, 1], out: 0, ahead: [0, 0, 1], hands: [[0.17, y + 0.22, fz + 0.32], [-0.17, y + 0.22, fz + 0.32]], palms: [0, -1, 0], flat: 1 }; }
    // (astride: the knees out over the flaps, the shins down its sides, clear of its skin)
    const down = Math.min(leg * 0.62, 0.58), wide = (d) => Math.max(w.F.wide(d / w.body.s) * w.body.s, (0.2 + 0.46 * d / k * 0.9) * k * 0.72) + 0.07, fx = Math.min(wide(down), leg * 0.78);
    return { hips: [0, y + 0.035, fz], feet: [[fx, y + 0.09 - down, fz + 0.2], [-fx, y + 0.09 - down, fz + 0.2]], pole: [0, 0.4, 1], out: 0.9, ahead: [0, 0, 1], hands: [[W.hold[2] * k, (W.hold[1] - W.sinks) * k, Math.abs(W.hold[0]) * k], [-W.hold[2] * k, (W.hold[1] - W.sinks) * k, Math.abs(W.hold[0]) * k]], palms: [0, -1, 0], flat: 0.7 };
  }
  // up into the saddle, from beside it
  function up(id) {
    if (R || !saddleOf(id) || why(id)) return false; wear(id, saddleOf(id)); const w = worn.get(id), m = T.of(id), a = isle.near(m.x, m.z, 1).animals.find((q) => q.id === id); if (!w || !w.body || !a) return false; if (gather.job) gather.letGo(); if (carry.hand) { R = null; carry.hold(null); }
    const A = { walk: m.walk || 1.3, top: m.top || 5, turn: m.turn || 0.6, kg: m.kg || 1000, half: a.half, r: a.wide / 2, long: a.long };
    R = { id, w, A, at: { x: a.x, z: a.z, h: a.heading, v: 0, w: 0 }, can: canOf(A), t: 0, state: 'up', from: { x: me.pos.x, z: me.pos.z, h: me.heading }, pose: poseOf(w), shapes: [], looked: 0, still: 0, k: 0, room: w.F.seat.elements }; S.last = id; ways.skip = id; zoom = view.far || 1; T.ride(id, () => R && { x: R.at.x, z: R.at.z, h: R.at.h, v: R.at.v }, (B) => settle(B)); T.order(id, 'follow', { who: 0 }); /* (from now on: a game shut in the saddle finds it beside you, not on its way back to where it was told to stay) */ G.saved(); return true;
  }
  // and down beside it, on ground you can stand on
  function spot() { const { at, A } = R; let best = null, bd = 1e9; for (const r of [A.r + 0.55, A.r + 1, A.r + 1.8]) for (const s of [1, -1]) for (const f of [0, 0.25, -0.3, 0.6]) { const x = at.x + Math.cos(at.h) * r * s + Math.sin(at.h) * A.half * f, z = at.z - Math.sin(at.h) * r * s + Math.cos(at.h) * A.half * f, d = r + Math.abs(f) * 0.5 + (s < 0 ? 0.1 : 0); if (d >= bd || isle.waterDepthAt(x, z) > 0.9 || ways.near(x, z).some((q) => inside(q, x, z, 0.32)[0] > 0) || !ways.free(x, floor(x, z), z, 0.3)) continue; bd = d; best = { x, z }; } return best; }
  function down() { if (!R || R.state === 'down') return false; const to = spot(); if (!to) { carry.word('No room to get down here'); return false; } R.state = 'down'; R.t = 0; R.to = { ...to, h: R.at.h }; R.at.v = 0; return true; }
  function done() { const r = R; R = null; ways.skip = 0; me.moves.bed = null; me.moves.hold = null; me.moves.bow = 0; me.place(new THREE.Vector3(r.to.x, floor(r.to.x, r.to.z), r.to.z), r.to.h); T.ride(0); T.order(r.id, 'follow', { who: 0 }); G.saved(); }

  // ── before you are walked ── (gather.js) where it goes, and where you sit on it: level, by its own going; settle() puts you on it as it is drawn
  const D = { hips: new THREE.Vector3(), feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), ahead: new THREE.Vector3(), legs: 1, flat: 1 }, HOLD = { hands: [new THREE.Vector3(), new THREE.Vector3()], palms: [new THREE.Vector3(), new THREE.Vector3()], fingers: [new THREE.Vector3(), new THREE.Vector3()], share: [1, 1] }, F0 = new THREE.Matrix4(), F1 = new THREE.Matrix4(), M4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p0 = new THREE.Vector3(), s0 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  // (the seat's middle over the ground, level: from the model at rest; ahead and aside where it has been of late as it is drawn, so that your eyes are over your own hips)
  const seatAt = (o) => { const e = R.w.F.seat.elements, s = R.w.body.s, x = R.by ? R.by[0] : e[12] * s, y = e[13] * s, z = R.by ? R.by[1] : e[14] * s, h = R.at.h; return o.set(R.at.x + Math.cos(h) * x + Math.sin(h) * z, isle.heightAt(R.at.x, R.at.z) + y, R.at.z - Math.sin(h) * x + Math.cos(h) * z); };
  function before(dt, o, push) {
    if (!R) return null; const m = T.of(R.id), B = S.bodyOf(R.id) || (m && m.tame && (R.lost = (R.lost || 0) + dt) < 4 ? R.w.body : null); if (S.bodyOf(R.id)) R.lost = 0; if (!m || !m.tame || !B) { if (R.state !== 'down') { R.to = { x: me.pos.x, z: me.pos.z, h: me.heading }; } done(); return null; } if (B !== R.w.body) { wear(R.id, saddleOf(R.id)); R.w = worn.get(R.id) || R.w; }
    R.t += dt; R.fresh = true; const riding = R.state === 'on'; if (riding && m.hurt && !R.told) { R.told = true; carry.word((S.nameOf(R.id) || 'It') + ' is badly hurt'); down(); }
    if ((R.looked -= dt) <= 0) { R.looked = 0.12; R.shapes = round(R.id, R.at.x, R.at.z, R.A); }
    const mv = o.move, go = riding && mv.mag > 0.08 && !carry.open, f = o.yaw, to = go ? Math.atan2(Math.sin(f) * mv.y - Math.cos(f) * mv.x, Math.cos(f) * mv.y + Math.sin(f) * mv.x) : null; steps(R.at, dt, { to, push: go ? Math.min(1, mv.mag * 1.25) : 0, run: o.run }, R.A, { can: R.can, slope: slopeAt, shapes: R.shapes });
    R.still = R.at.v < 0.15 && Math.abs(R.at.w || 0) < 0.05 ? R.still + dt : 0; if (R.tip && treads(R.treads ||= {}, R.tip.dy, dt) && R.at.v > 0.3) { play('riding', me.pos); if (R.A.kg > 1500) play('heavy step', V.set(R.at.x, isle.heightAt(R.at.x, R.at.z), R.at.z).clone()); }
    // (how far up into the saddle, or down from it, you are)
    const u = R.state === 'up' ? clamp(R.t / RIDE.up) : R.state === 'down' ? 1 - clamp(R.t / RIDE.down) : 1, k = R.k = smooth(u); if (R.state === 'up' && u >= 1) { R.state = 'on'; hello(); } if (R.state === 'down' && u <= 0) { done(); return null; }
    seatAt(p0); if (R.state === 'up' && !R.landed && R.t >= RIDE.up - LANDS) { R.landed = true; play('mounts', p0.clone()); } const g = R.state === 'down' ? R.to : R.from, hop = Math.sin(k * Math.PI) * 0.35 * (1 - k * 0.5); R.lift = k; const P = R.pose, h = R.at.h, face = k >= 1 ? h : wrap(g.h + wrap(h - g.h) * k), x = g.x + (p0.x - g.x) * k, z = g.z + (p0.z - g.z) * k, gy = floor(g.x, g.z);
    // (your feet's height as the game knows it is the ground's; `up` is how far over it you are drawn)
    me.pos.set(x, floor(x, z), z); me.heading = face; me.speed = 0; me.want = 0; me.drawnY = me.pos.y; const hipsY = k >= 1 ? p0.y + P.hips[1] : gy + (me.moves.body?.hs || 0.9) + (p0.y + P.hips[1] - gy - (me.moves.body?.hs || 0.9)) * k + hop; me.up = hipsY - 0.86 - me.pos.y + (R.tip ? (R.tip.slow + (R.tip.dy - R.tip.slow) * 0.5) * k : 0);
    F0.compose(V.set(x, hipsY - P.hips[1], z), q0.setFromAxisAngle(Y, face), s0.set(1, 1, 1)); const put3 = (v, a) => v.set(...a).applyMatrix4(F0); put3(D.hips, P.hips); for (const i of [0, 1]) { put3(D.feet[i], P.feet[i]); put3(HOLD.hands[i], P.hands[i]); HOLD.palms[i].set(...P.palms); HOLD.fingers[i].set(0, -0.25, 1).applyQuaternion(q0); } D.ahead.set(...P.ahead).applyQuaternion(q0); D.poles = P.out; D.pole.set(...P.pole).applyQuaternion(q0); D.legs = smooth(clamp((k - 0.35) / 0.5)); D.flat = P.flat; const hk = smooth(clamp((k - 0.6) / 0.4)); HOLD.share[0] = HOLD.share[1] = hk;
    // (the knees out to each side: M.bed has one way for both, a crouch has a side for each; so it is worn as a crouch with no lean)
    const tip = R.tip || (R.tip = { pitch: 0, roll: 0, dy: 0, slow: 0, lag: 0, v: 0 });
    // (you keep upright over a back that tips and rolls, and give at the waist: your shoulders come after your hips on each of its steps, as on a spring)
    { const D0 = Math.min(dt, 0.05); tip.slow += (tip.dy - tip.slow) * (1 - Math.exp(-D0 * 1.2)); const want = clamp((tip.dy - tip.slow) * RIDE.give.lean, -RIDE.give.most, RIDE.give.most); tip.v += ((want - tip.lag) * RIDE.give.spring - tip.v * RIDE.give.damp) * D0; tip.lag += tip.v * D0; }
    me.moves.bed = { crouch: true, k: 1, footK: 1, lean: (RIDE.give.sits + (R.at.v > R.A.walk * 1.5 ? RIDE.give.runs : 0) - tip.pitch * 0.85 + tip.lag) * k, roll: -tip.roll * 0.8 * k, hips: D.hips, feet: D.feet, pole: D.pole, out: P.out, ahead: D.ahead, legs: D.legs, hands: [null, null], arms: 0 }; me.moves.hold = hk > 0 ? HOLD : null; me.moves.look = null;
    // (through your own eyes: a little down at first, so that you see what you sit on and your hands)
    if (view.own && !R.own) view.pitch = R.pose.flat === 1 ? RIDE.eyes[1] : RIDE.eyes[0]; R.own = view.own;
    // (getting on, your view comes round to where it looks, a little from above)
    if (R.state === 'up') { const q = 1 - Math.exp(-dt * 3.5); view.yaw += wrap(h - view.yaw) * q; view.chase.pitch += (RIDE.tilt - view.chase.pitch) * q; }
    // (your eyes: farther back behind something this long, coming round behind it as it turns, when you leave them alone)
    const far = (RIDE.back[0] + RIDE.back[1] * R.A.long) / 2.6; zoom += ((R.state === 'down' ? 1 : far) - zoom) * (1 - Math.exp(-dt * 2)); view.far = zoom; if (!view.own && R.at.v > 0.4 && performance.now() - (input.lookedAt || 0) > 1500 && go && Math.abs(mv.x) < 0.3) view.yaw += wrap(h - view.yaw) * (1 - Math.exp(-dt * 1.2));
    return { ...o, move: NONE, run: false, yaw: face, clip: STAND };
  }
  // (its body is posed for this very picture: the seat as it is now, and you on it. Going up and coming down, so much of it as you are up)
  function settle(B) {
    if (!R || !R.w || R.w.body !== B) return; const w = R.w, r = me.c.root; B.o.updateMatrixWorld(true); F1.multiplyMatrices(w.bone.matrixWorld, w.F.of).decompose(p0, q0, s0); s0.set(1, 1, 1); const e = F0.elements, k = R.k, qa = new THREE.Quaternion().setFromRotationMatrix(M4.extractRotation(F0));
    // (how its back tips just now, for the next pose of yours: nose down, and over to one side; and how far it is over where it stands at rest)
    { const q = qa.clone().invert().multiply(q0), f = V.set(0, 0, 1).applyQuaternion(q).y, x = V.set(1, 0, 0).applyQuaternion(q).y; if (R.tip) { R.tip.pitch = -Math.asin(clamp(f, -1, 1)); R.tip.roll = Math.asin(clamp(x, -1, 1)); R.tip.dy = p0.y - e[13]; }
      const h = R.at.h, dx = p0.x - R.at.x, dz = p0.z - R.at.z, a = Math.cos(h) * dx - Math.sin(h) * dz, b = Math.sin(h) * dx + Math.cos(h) * dz; if (!R.by) R.by = [a, b]; else if (R.fresh) { R.by[0] += (a - R.by[0]) * 0.08; R.by[1] += (b - R.by[1]) * 0.08; } }
    if (k < 1) { p0.lerpVectors(V.set(e[12], e[13], e[14]), p0, R.state === 'on' ? 1 : smooth(clamp((k - 0.7) / 0.3))); q0.slerpQuaternions(qa, q0.clone(), smooth(clamp((k - 0.7) / 0.3))); }
    // (once for a pose of yours: drawn a second time with none in between, it is from the same pose again)
    const was = R.was || (R.was = { p: new THREE.Vector3(), q: new THREE.Quaternion() }); if (R.fresh) { R.fresh = false; was.p.copy(r.position); was.q.copy(r.quaternion); } else { r.position.copy(was.p); r.quaternion.copy(was.q); }
    F1.compose(p0, q0, s0); M4.copy(F0).invert().premultiply(F1); r.updateMatrix(); r.matrix.premultiply(M4); r.matrix.decompose(r.position, r.quaternion, r.scale); r.updateMatrixWorld(true); R.sat = [p0.x, p0.y, p0.z];
  }
  let told = !!G.had?.rode; function hello() { if (told) return; told = true; carry.tell(input.touch ? 'Tap the sign to get down' : 'Shift to run, E to get down'); }

  // ── what is offered at its side ── (tame.js: a second sign)
  S.seconds.push((id) => { const w = why(id), item = needs(id); if (w === 'none' || w === 'small' || w === 'far') return null; if (saddleOf(id)) return w === 'hurt' ? null : { text: 'Ride', act: () => up(id) }; return item && holds(item) ? { text: 'Put the saddle on', act: () => put(id) } : null; });
  S.acts.push((id, m) => { const w = why(id), item = needs(id); if (w === 'none' || w === 'small') return null; const by = m.x != null && Math.hypot(m.x - me.pos.x, m.z - me.pos.z) < 9; if (saddleOf(id)) return { text: 'Take saddle off' + (R?.id === id ? ' (get down first)' : by ? '' : ' (too far)'), dull: !by || R?.id === id, act: () => off(id) }; return { text: holds(item) ? 'Put saddle on' + (by ? '' : ' (too far)') : 'Needs a saddle', dull: !holds(item) || !by, act: () => put(id) }; });

  const M = {
    get on() { return R ? R.id : 0; }, get ride() { return R; }, /* (your hands on the saddle seen through your own eyes: while you look about the way it faces) */ get hands() { return !!R && R.k > 0.8 && Math.abs(wrap(view.yaw - R.at.h)) < 0.9; }, put, take: off, up, down, why, needs, saddleOf, fitOf, backOf, worn, before, get told() { return told; },
    keys() { if (R && !carry.open && R.state === 'on' && input.tap('KeyE')) down(); },
    step(dt) {
      // (each of yours that has a saddle wears it, on whatever body it is drawn with just now)
      for (const m of S.mine()) { const s = saddleOf(m.id), w = worn.get(m.id), B = S.bodyOf(m.id); if ((s && B && (!w || w.body !== B)) || (w && !s)) wear(m.id, s); if (w && w.grow && w.t < 1.001) { w.t = Math.min(1.01, w.t + dt / 0.5); const k = smooth(clamp(w.t)); w.grow.scale.setScalar(Math.max(0.01, k)); } } for (const [id, w] of worn) if (w.body && w.body !== S.bodyOf(id)) { w.group.removeFromParent(); worn.delete(id); }
      if (!R) { me.up = 0; if (zoom !== 1 || view.far) { zoom += (1 - zoom) * (1 - Math.exp(-dt * 2)); view.far = zoom; if (Math.abs(zoom - 1) < 0.01) { zoom = 1; view.far = 0; } } return; }
      // (standing still, how to get down again; walking, nothing in the picture)
      const e = R.still > 0.6 && R.state === 'on' && !carry.open, at = seatAt(V).clone(); at.y -= 0.35; gather.sign = e ? { key: input.touch ? 'Tap' : 'E', text: 'Get down', dull: false, up: 0, aside: 44 + (view.own ? 0 : 30 * R.A.r), at } : null;
    },
  };
  void TAME; void camera; return M;
}
