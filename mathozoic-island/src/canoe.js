// THE CANOE: the way over water too deep to wade, for one who has no big animal to ride yet. The game's maker made it himself: a hollowed log with two benches. Hollowed at the bank from logs (rules_things.js), it lies half on
// the land, half in the water. "Get in": you shove it off, step in and sit down on the back bench, your partner after you on the front one; then the walking keys paddle it: on, back, and round. The strokes are what moves it.
// "Get out" wherever a bank is one step away: you step out, pull it up, and it stays there, saved and on the map. Nothing in the water harms you in it, and it is never lost.
// The sums (how it floats, a stroke, stepping in) are canoesum.js's, what is seen of it canoelook.js's, the numbers rules_canoe.js's.
//   systems.js has it as `canoe`:   C.on: you are in it (or getting in or out)       C.aboard: your partner is       C.ashore: where the save puts you: the last bank it can lie at, while you are out on the water
// It is one of the stations' buildings (stations.js) that is moved about: while you are out in it, its place in the save is the last bank you passed.
import * as THREE from 'three';
import { STAND } from '../../pi-nebula/src/player.js';
import { setHold } from '../../pi-nebula/src/moves.js';
import { things, inside } from '../../labs/dino/walk.js?v=6';
import { headingOf } from '../../labs/dino/footprint.js?v=2';
import { BUILDINGS } from './rules_things.js?v=11';
import { CANOE as R } from './rules_canoe.js?v=3';
import { runs } from './riverspot.js?v=3';
import { sunOf } from './powersum.js?v=7';
import { footOn } from './glow.js?v=6';
import { gripOf } from './mategrip.js?v=4';
import { WAKE } from './quality.js?v=20';
import { makeDrops } from './drops.js?v=1';
import { hull, lid, load, makeWake, paddle } from './canoelook.js?v=6';
import * as C from './canoesum.js?v=4';

const { clamp, wrap, ease, mix, HULL, PADDLE } = C, NONE = { x: 0, y: 0, mag: 0 }, Q = Math.PI / 2, HANDS = [['L', 0], ['R', 1]];
export async function make(G) {
  const S = G.of.stations; if (!S) return {}; const { scene, camera, me, partner, view, ways, carry, gather, sounds, input, isle, lab } = G, had = G.had || {}, V3 = () => new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), Z = new THREE.Vector3(0, 0, 1);
  const land = { L: isle.L, over: isle.waterOver, ground: isle.heightAt, half: isle.L.world / 2, runs: (x, z) => runs(land, x, z) }, kept = new Map(), play = (n, at, k = 1) => sounds.play(n, { at, k }), headed = (b) => wrap(headingOf(b)), day = () => carry.needs?.day ?? 1;
  let A = null, told = !!had.told, zoom = 1, wake = null, eyed = false;          // (A: the trip: the canoe you are at or in)
  const pad = new THREE.Quaternion(), tiltOf = (q, l) => q.setFromAxisAngle(X, -l.nose).multiply(pad.setFromAxisAngle(Z, l.tips));

  // ── it as a building ──
  const model = (foot) => { const g = new THREE.Group(), tilt = new THREE.Group(), b = foot.b; tilt.add(hull()); g.add(tilt); if (b) tiltOf(tilt.quaternion, C.lies(land, { x: b.x, z: b.z, h: headed(b) })); g.userData.canoe = { tilt }; return g; };
  const at0 = (b) => ({ x: b.x, z: b.z, h: headed(b), v: 0, w: 0 }), solid = (b) => { isle.build.take(b.id); isle.build.put({ id: b.id, x: b.x, z: b.z, turn: b.turn, w: b.K.w, d: b.K.d, tall: b.K.tall }); };
  // (put down at a place and lying there: the building, its look, the map, and what stops you)
  function lay(b, at, stands = true) { b.x = at.x; b.z = at.z; b.turn = wrap(at.h) / Q; const l = C.lies(land, at); b.y = l.y; if (b.obj) { b.obj.position.set(at.x, l.y, at.z); b.obj.rotation.set(0, at.h, 0); tiltOf(b.obj.userData.canoe.tilt.quaternion, l); b.obj.updateMatrixWorld(true); } if (stands) { solid(b); carry.map?.mark?.(b.id, { x: b.x, z: b.z, kind: 'building', name: b.K.name, quiet: true }); } }
  const paddles = (b) => b.obj?.userData.canoe.pads, set = (o, q, z) => { const a = C.onIt(q, 0), y = V3().set(...q.down).negate(), f = V3().set(...q.flat); f.addScaledVector(y, -f.dot(y)).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V3().crossVectors(y, f), y, f)); o.position.set(a[0], a[1], a[2] + z); };
  S.kind('canoe', {
    tall: 0.95, load, model, allows: ['water', 'cliff'], reach: 1.6, beside: 0.8,
    can(q) { const at = { x: q.x, z: q.z, h: headed(q) }, m = C.moors(land, at); if (!m.ok) return m.say; if (!C.wide(land, ...C.place(at, 0, 5), kept)) return 'This water is too small for it'; return entry(at, q.id) ? null : 'No room beside it to get in'; }, snaps: (p) => near(p),
    seat(b) { const l = C.lies(land, { x: b.x, z: b.z, h: headed(b) }); return { y: l.y, low: 0.35 }; },
    at(b, obj) { const u = obj.userData.canoe; if (!u.pads) { u.pads = [paddle(1), paddle(2)]; u.tilt.add(...u.pads, lid()); } b.data.home ||= [+b.x.toFixed(2), +b.z.toFixed(2), +b.turn.toFixed(4)]; lay(b, at0(b)); for (const i of [0, 1]) set(u.pads[i], C.put(i ? 1 : -1), HULL.bench[i]); },
    may: () => !aloft(), use: (b) => begin(b), sign(b, T) { if (A) return false; T.text = 'Get in'; return T; }, gone(b) { if (A && A.b === b) drop(); }, empty: (b) => (A && A.b === b ? 'Get out first' : null),
    // (a game opened again puts the two of you down where there is room, and may do it in the canoe: out of it, beside it)
    step(b, dt) { if ((b.fresh = (b.fresh ?? 4) - dt) > 0 && !A) for (const P of [me, partner]) { const at = at0(b), [x, z] = C.own(at, P.pos.x, P.pos.z), s = x < 0 ? -1 : 1; if (Math.abs(x) > HULL.wide + 0.2 || Math.abs(z) > HULL.half + 0.15) continue; const p = [s, -s].map((k) => C.place(at, k * 1.15, clamp(z, -1.6, 1))).sort((a, c) => wet(a) - wet(c))[0]; P.place(V3().set(p[0], isle.heightAt(...p), p[1]), P.heading); } if (!A || A.b !== b) b.obj.visible = Math.hypot(b.x - camera.position.x, b.z - camera.position.z) < 500; },
  });

  // ── the places, while one is in your hand in the plan ── (as the water wheels' are found: wheels.js)
  let spots = [], marks = [], from = null, seek = null, stood = 0; const near = (p) => { let best = null, least = 6; for (const s of spots) { const d = Math.hypot(s.x - p[0], s.z - p[1]); if (d < least) { least = d; best = s; } } return best; };
  function clear() { for (const m of marks) m.dispose(); marks = []; spots = []; from = seek = null; }
  function look() { const t0 = performance.now(); while (seek && performance.now() - t0 < 3) { const q = seek.next(); if (q.done) { seek = null; return; } if (!q.value) continue; const s = q.value, [w, d] = BUILDINGS.canoe.foot, f = footOn({ x: s.x, z: s.z, turn: s.turn, w, d }, (a, b) => Math.max(isle.heightAt(a, b), land.over(a, b))); f.set({ k: 0.8, hue: 'fits' }); scene.add(f.group); spots.push(s); marks.push(f); } }
  function above() { const P = S.placing, id = P?.on && G.base.open ? (P.held?.kind || P.pick) : null; if (id !== 'canoe') { if (from) clear(); return; } const c = G.base.above.S, x = c?.x ?? me.pos.x, z = c?.z ?? me.pos.z; if (!from || stood !== S.recs.size || Math.hypot(x - from[0], z - from[1]) > 35) { clear(); from = [x, z]; stood = S.recs.size; seek = C.finds(land, x, z, R.looks, { kept, ways: R.ways, may: (q) => S.can('canoe', q.x, q.z, q.turn, P.held?.id).ok }); } look(); }

  // ── the way in ──
  const free = (x, z, own = A?.b.id) => !ways.near(x, z).some((s) => s.id !== own && inside(s, x, z, 0.3)[0] > 0) && ways.free(x, isle.heightAt(x, z), z, 0.3), spotAt = (s, z, at = A.at, out = C.BESIDE) => C.place(at, s * out, z), wet = (p) => C.wet(land, ...p);
  let shapes = [], bars = []; const lows = C.makeLow(), bridges = (at) => { const B = G.of.ropes?.bridge; if (!B?.list.length) return []; const l = C.lies(land, at); return B.low(at.x, at.z, HULL.half + 5, (l.level ?? l.y + R.draft) + R.under); }, round = (at = A.at, own = A?.b.id, anew = false) => { bars = lows.stops(bridges(at), at, anew); shapes = [...things(isle.near(at.x, at.z, HULL.half + 5)).filter((s) => s.id !== own), ...bars]; }, hits = (x, z, h) => C.deepIn(shapes, x, z, h);
  // how it is got into where it lies: which way it is shoved, how far, and on which side you stand by its back bench, before and after. null: no room on either side
  function entry(at, own, side = 1) { round(at, own, true); const e = C.landward(land, at), way = -e, far = e ? C.shove(land, at, way, true, (q) => hits(q.x, q.z, q.h) <= 0.02) : 0, then = { ...at, x: at.x + Math.sin(at.h) * far * way, z: at.z + Math.cos(at.h) * far * way }, s = [side, -side].find((s) => [at, then].every((q) => { const p = spotAt(s, HULL.bench[0], q); return wet(p) < 0.95 && free(...p, own); })); return s ? { way, far, s } : null; }
  // (up on a bridge or the lookout nobody gets into one that lies below: from the bank you do)
  const aloft = () => ways.deck?.at(me) != null;
  function begin(b) {
    if (A || aloft() || !b.obj || !b.obj.userData.canoe.pads) return false; if (G.of.eggs?.arms) { carry.word('Your arms are full'); return false; } A = { b, at: at0(b), state: 'go', t: 0, tool: carry.S?.hand || null, roll: 0, rollv: 0, nose: 0, y: b.y, clock: 0, stops: false, take: 0 }; const w = entry(A.at, b.id, C.own(A.at, me.pos.x, me.pos.z)[0] >= 0 ? 1 : -1); if (!w) { A = null; carry.word('No room to get in here'); return false; } A.way = w.way; A.far = w.far; A.s = w.s; if (A.tool) carry.hold(null); const d = Math.hypot(partner.pos.x - b.x, partner.pos.z - b.z); A.mate = d < R.comes && !G.of.orders?.now && !G.of.danger?.mate?.down ? { state: 'come', t: 0, s: 0, p: C.paddler(-1, R.mate), take: 0 } : null; if (A.mate) { A.mate.p.late = 0.4; grips(); } A.p = C.paddler(1); view.far = zoom; ready(); isle.build.take(b.id); /* (you walk close along it: it does not stand in your way meanwhile) */ return true;
  }
  let mateGrip = null; const grips = () => { if (!mateGrip) gripOf(G).then((g) => { mateGrip = g; }).catch((e) => { console.error(e); }); };
  // (let go of before you are in it: it stays where it has been shoved to)
  function drop() { if (!A) return; const a = A; A = null; undo(me); if (a.mate && a.mate.state !== 'come') undo(partner); if (a.b.obj && S.recs.get(a.b.id) === a.b) { lay(a.b, a.at); for (const i of [0, 1]) set(paddles(a.b)[i], C.put(i ? 1 : -1), HULL.bench[i]); } if (a.tool) after = [0.5, a.tool]; G.saved(); }
  const undo = (P) => { P.c.walls = 0; P.moves.bed = null; P.moves.hold = null; P.moves.look = null; P.moves.bow = 0; if (P === me) me.up = 0; }; let after = null;

  // ── somebody's pose in it ── from the canoe's own frame into the world, as it is tipped and rocks this very frame
  const F = new THREE.Matrix4(), FQ = new THREE.Quaternion(), F1 = V3().set(1, 1, 1), q0 = new THREE.Quaternion(), P0 = V3(), body = (P) => (P.boat ||= { bed: { crouch: true, k: 1, footK: 1, legs: 1, hips: V3(), feet: [V3(), V3()], pole: V3(), ahead: V3(), out: 0.4 }, hold: { hands: [V3(), V3()], palms: [V3(), V3()], fingers: [V3(), V3()], share: [0, 0] }, floor: 0 });
  function frame() { const l = A.lie; F.compose(P0.set(A.at.x, A.y, A.at.z), FQ.setFromAxisAngle(Y, A.at.h).multiply(tiltOf(q0, { nose: A.nose, tips: A.tips + A.roll })), F1); const o = A.b.obj; o.position.set(A.at.x, A.y, A.at.z); o.rotation.set(0, A.at.h, 0); o.userData.canoe.tilt.quaternion.copy(q0); o.updateMatrixWorld(true); return l; }
  const into = (v, a) => v.set(...a).applyMatrix4(F), dir = (v, a) => v.set(...a).applyQuaternion(FQ).normalize();
  // where they are as everything else of the game sees them: over their own hips, on the canoe's floor
  function stands(P, k, off) { const w = body(P), D = w.bed, x = D.hips.x, z = D.hips.z, g = isle.heightAt(x, z), hs = P.moves.body?.hs || 0.9; w.floor = mix(off ?? g, into(P0, [0, HULL.floor, C.own(A.at, x, z)[1]]).y, k); P.pos.set(x, w.floor, z); P.heading = A.at.h; P.speed = 0; P.want = 0; P.drawnY = w.floor; if (P === me) me.up = D.hips.y - w.floor - 0.86 - (hs - 0.86) * (1 - k) + R.lookOver * k * (1 - (view.k || 0)); P.moves.bed = D; }
  function sit(P, i, p, take) {
    const z = HULL.bench[i], w = body(P), D = w.bed, b = C.backOf(p), up = Math.sin(Math.PI * clamp(take)), fl = HULL.floor + C.SOLE; into(D.hips, [0, C.SIT, z]); [1, -1].forEach((s, n) => into(D.feet[n], [s * 0.13, fl, z + 0.55 + (n ? 0.03 : -0.02)])); dir(D.pole, [0, 0.9, 0.7]); dir(D.ahead, [0, 0, 1]); D.out = 0.35; D.k = D.footK = D.legs = 1; D.lean = b.lean + 0.42 * up - A.nose * 0.6; D.roll = b.roll - (A.roll + A.tips) * 0.55; D.twist = -b.twist; D.curl = 0.06 + 0.1 * up; P.moves.hold = null; P.c.walls = clamp(take * 3); /* (the hull stands on both sides of you: what hangs from your belt lies on your legs, armourfit.js) */ stands(P, 1); w.paddle = C.between(C.put(i ? 1 : -1), take < 1 ? C.atRest(p.side) : C.paddleOf(p), take); w.share = clamp(take * 3.2);
    if (take >= 1) w.paddle = C.paddleOf(p); set(paddles(A.b)[i], w.paddle, z);
    // (they look where they go; and at the water by the blade now and then)
    P.moves.look = null;
  }
  // stepping in or out: v 0 beside it to 1 sat down
  function steps(P, i, v, s, off) {
    const z = HULL.bench[i], w = body(P), D = w.bed, p = off.p, gy = isle.heightAt(p[0], p[1]) - A.y, hs = P.moves.body?.hs || 0.9, q = C.stepIn(v, { s, gy, z, hs }), e = 1 - ease(v / 0.3), H = w.hold; into(D.hips, q.hips); for (const n of [0, 1]) { into(D.feet[n], q.feet[n]); into(H.hands[n], q.rims[n] ? [q.rims[n][0], q.rims[n][1] + 0.02, q.rims[n][2]] : [0, 1, 0]); H.palms[n].set(0, -1, 0); dir(H.fingers[n], [-s * 0.5, -0.35, 0.8]); H.share[n] = q.hold[n]; }
    // (you begin, and end, where you stood, which is not quite where the plan has you)
    for (const o of [D.hips, ...D.feet]) { o.x += off.x * e; o.z += off.z * e; } dir(D.pole, [0, 0.55, 1]); dir(D.ahead, [0, 0, 1]); D.out = 0.25; D.k = D.legs = D.footK = off.wear; D.lean = q.lean; D.roll = q.roll; D.twist = 0; D.curl = 0.2 * Math.sin(Math.PI * v); P.moves.hold = H; stands(P, v, isle.heightAt(p[0], p[1])); w.paddle = null; P.moves.look = null;
  }
  // at the rim beside it, walking along with it: bent over, both hands on it, the legs the clip's own
  function shoving(P, k, way) { const w = body(P), D = w.bed, H = w.hold, hs = P.moves.body?.hs || 0.9, h = P.heading, z = C.own(A.at, P.pos.x, P.pos.z)[1]; D.hips.set(P.pos.x, P.drawnY + hs - 0.1 * k, P.pos.z); D.k = ease(k); D.footK = 0; D.legs = k > 0.02 ? 1 : 0; D.lean = 0.78; D.curl = 0.25 * k; D.roll = 0; D.twist = 0; D.out = 0.15; D.pole.set(Math.sin(h), 0, Math.cos(h)); D.ahead.copy(D.pole); P.moves.bed = D; const near = (A.s > 0) === (way > 0) ? 1 : 0; for (const n of [0, 1]) { const zz = z + way * (n === near ? 0.24 : 0.46), [x, y] = C.rimAt(zz); into(H.hands[n], [A.s * x, y + 0.035, zz]); H.palms[n].set(0, -1, 0); dir(H.fingers[n], [-A.s * 0.75, -0.3, way * 0.5]); H.share[n] = ease(k); } P.moves.hold = H; }

  // ── before you are walked ── (gather.js) the whole of the trip, one frame of it
  const lieNow = (dt, quick = 7) => { const l = A.lie = C.lies(land, A.at), k = A.y == null ? 1 : 1 - Math.exp(-dt * quick); A.y += (l.y - A.y) * k; A.nose += (l.nose - A.nose) * k; A.tips = (A.tips ?? l.tips) + (l.tips - (A.tips ?? l.tips)) * k; return l; };
  function rocks(dt, lean = 0) { const w = isle.weather?.now || {}, s = clamp(Math.max((w.wind || 0) * 0.8, w.s || 0)), a = mix(...R.rock, s) * A.lie.free, t = A.clock += dt; const to = lean + a * (Math.sin(t * 1.5) + 0.6 * Math.sin(t * 2.33 + 1)), d = Math.min(dt, 0.05); A.rollv += ((to - A.roll) * 16 - A.rollv * 2.6) * d; A.roll += A.rollv * d; A.heave = a * 0.9 * Math.sin(t * 1.17); A.y += (A.heave - (A.heaved || 0)); A.heaved = A.heave; A.nose += (a * 0.45 * Math.sin(t * 1.31 + 2)) * d; }
  function before(dt, o, push) {
    if (!A) return null; carry.numbers = false; A.t += dt; A.dt = dt; const T = A.at; if ((A.looked = (A.looked || 0) - dt) <= 0) { A.looked = 0.2; round(); } if (S.recs.get(A.b.id) !== A.b || !A.b.obj) { drop(); return null; }
    // (taken away out of it by something else, home by the light say: it lies at the last bank)
    if (A.was && Math.hypot(me.pos.x - A.was[0], me.pos.z - A.was[1]) > 6) { A.at = at0(A.b); A.was = null; drop(); return null; } if (A.was) { A.was[0] = me.pos.x; A.was[1] = me.pos.z; } else A.was = [me.pos.x, me.pos.z];
    if (A.state === 'go') return walkTo(dt, o, push); if (A.state === 'shove' || A.state === 'haul') return shove(dt, o, push); if (A.state === 'turn') { lieNow(dt); rocks(dt); frame(); const d = Math.abs(wrap(T.h - me.heading)); if (d < 0.12 || A.t > 2) { A.state = 'in'; A.t = 0; const p = spotAt(A.s, HULL.bench[0]); A.off = { p: [me.pos.x, me.pos.z], x: me.pos.x - p[0], z: me.pos.z - p[1], wear: 1 }; } return { ...o, move: NONE, run: false, yaw: T.h, face: T.h }; }
    const still = { ...o, move: NONE, run: false, yaw: T.h, clip: STAND };
    if (A.state === 'in') { const v = clamp(A.t / R.steps); lieNow(dt); if (v > 0.4 && !A.rocked) { A.rocked = true; A.rollv += -A.s * 0.32; } treads(A, v, 1, HULL.bench[0]); rocks(dt); frame(); A.off.wear = ease(A.t / 0.25); steps(me, 0, v, A.s, A.off); follow(dt); if (v >= 1) { A.state = 'on'; A.t = 0; hello(); } return still; }
    if (A.state === 'out') { const v = 1 - clamp(A.t / (R.steps * 0.92)); lieNow(dt); if (v < 0.72 && !A.rocked) { A.rocked = true; A.rollv += A.s * 0.3; } grounds(A, v, me); rocks(dt); frame(); A.off.wear = clamp(v / 0.08); steps(me, 0, v, A.s, A.off); set(paddles(A.b)[0], C.between(C.put(-1), C.atRest(A.p.side), clamp((v - 0.9) / 0.1)), HULL.bench[0]); if (v <= 0) landed(); return still; }
    if (A.state === 'wait') { lieNow(dt); rocks(dt); frame(); zoomTo(1, dt); return { ...o, move: NONE, run: false, yaw: me.heading }; }          // (you stand by it, your partner climbs out)
    // ── paddling ──
    const mv = o.move, can = !carry.open && !A.stops && A.take >= 1, x = Math.abs(mv.x) < 0.22 ? 0 : mv.x, y = Math.abs(mv.y) < 0.22 ? 0 : mv.y, m = Math.max(1e-6, Math.hypot(x, y)), k = Math.min(1, mv.mag * 1.25) * (x && y ? 1.25 : 1), want = can && mv.mag > 0.08 ? { go: clamp(y / m * k, -1, 1), turn: clamp(-x / m * k, -1, 1), hurry: o.run } : { go: 0, turn: 0, hurry: false }, M = A.mate, both = M && M.state === 'on' && M.take >= 1, waits = M && (M.state === 'come' || M.state === 'in');
    A.asks = Math.abs(want.go) + Math.abs(want.turn);
    // (your partner is still to come: it waits for them, unless you mean to go)
    if (waits && M.state === 'come') { A.pushT = want.go || want.turn ? (A.pushT || 0) + dt : 0; if (A.t > R.waits || (A.pushT > 1.4 && Math.hypot(partner.pos.x - T.x, partner.pos.z - T.z) > 5)) A.mate = null; } if (A.take < 1) A.take = Math.min(1, A.take + dt / 0.8); const now = waits ? { go: 0, turn: 0, hurry: false } : want;
    const u0 = [A.p.dips, M?.p.dips], list = [{ p: A.p, pull: C.strokes(A.p, dt, now), share: both ? R.both / 2 : 1 }]; if (both) list.push({ p: M.p, pull: C.strokes(M.p, dt, now), share: R.both / 2 }); if (M && M.state === 'on' && M.take < 1 && mateGrip) M.take = Math.min(1, M.take + dt / 0.8); /* (not before their hands can close: on a slow phone the paddle went by itself) */
    const f = C.force(list, now); if (A.stops) f.on -= T.v * 1.6; if (!waits) { const d = Math.min(dt, 0.1), n = Math.max(1, Math.ceil(d / 0.034)); for (let i = 0; i < n; i++) { if (bars.length) C.softly(T, d / n, bars); C.goes(T, d / n, f, land, hits); } if (bars.length && !A.low && now.go && C.roomTo(bars, T, Math.sign(now.go)) < 0.25) { A.low = true; carry.word('The bridge hangs too low for the canoe', 4); } /* (once each time you are out in it) */ } else T.v = T.w = 0; const l = lieNow(dt, 5); rocks(dt, list.reduce((s, q) => s - q.p.side * q.pull * R.leans, 0)); frame();
    sit(me, 0, A.p, A.take); wetted(u0); hums(); follow(dt); const own = isle.fog; void own; if (view.own && !eyed) view.pitch = -0.3; eyed = view.own;
    // the view goes round with it; and comes round behind it, when you leave it alone
    const turned = wrap(T.h - (A.h0 ?? T.h)); A.h0 = T.h; view.yaw += turned; if (performance.now() - (input.lookedAt || 0) > 1500 && (Math.abs(T.v) > 0.25 || Math.abs(T.w) > 0.1)) view.yaw += wrap(T.h - view.yaw) * (1 - Math.exp(-dt * (view.own ? 1.6 : 1.1)));
    if (A.stops && Math.abs(T.v) < 0.2) { A.stops = false; leave(); } shore(dt, l); return { ...still, yaw: T.h };
  }
  // EACH ON ITS FRAME: the blade goes in (a ring, a few drops), comes out again and drips, and knocks on the edge now and then; a foot set down in it, or on the bank
  const wash = () => (wake ||= makeWake(scene, () => WAKE.value)), wets = () => (drops ||= makeDrops(scene, { most: 40 })), blade = (P, i, m = PADDLE.blade) => { const a = C.onIt(body(P).paddle, m); return into(V3(), [a[0], a[1], a[2] + HULL.bench[i]]); };
  function wetted(u0) {
    for (const [i, p, P] of [[0, A.p, me], [1, A.mate?.p, partner]]) {
      if (!p || u0[i] == null) continue; const k = i ? 0.55 : 0.85, h = p.heard || (p.heard = { out: true, over: true, drip: 0, last: false });
      if (p.dips !== u0[i]) { const v = blade(P, i); v.y = land.over(v.x, v.z); play('paddle dips', v.clone(), k); wash().ring(v.x, v.y, v.z, 0.42); wets().burst([v.x, v.y, v.z], 5, { up: 1.1, out: 0.4, size: 0.008 }); h.out = false; }
      if (!h.out && (p.state !== 'stroke' || p.u >= C.OUT)) { h.out = true; h.drip = 0.55; play('paddle lifts', blade(P, i), k); h.last = !h.last && Math.random() < 0.2; if (h.last) play('paddle knocks', blade(P, i, 0.75), 0.6); }
      if (p.state !== 'over') h.over = false; else if (!h.over && p.k > 0.35) { h.over = true; if (Math.random() < 1 / 3) play('paddle knocks', blade(P, i, 0.9), 0.6); }
      if (h.drip > 0) { h.drip -= A.dt; if ((h.next = (h.next || 0) - A.dt) <= 0) { h.next = 0.08; const v = blade(P, i, PADDLE.blade + PADDLE.tip[0]), y = land.over(v.x, v.z); if (v.y > y + 0.05) wets().fall([v.x, v.y, v.z], 1, y); } }
    }
  }
  // (what is first drawn at the first stroke is made ready while you walk to it: no halt there)
  let made = false; function ready() { if (made || !G.renderer?.compileAsync) return; made = true; const g = new THREE.Group(); g.children = [...wash().meshes, wets().mesh]; G.renderer.compileAsync(g, camera, scene).catch((e) => console.warn('canoe: not made ready ahead', e)); }
  function treads(q, v, k, z) { for (const [n, at] of [[1, 0.4], [2, 0.76]]) if (v >= at && (q.trod || 0) < n) { q.trod = n; play('into canoe', into(V3(), [0, 0.1, z + 0.3]), k); } }
  function grounds(q, v, P) { for (const [n, at] of [[1, 0.48], [2, 0.1]]) if (v <= at && (q.trod || 0) < n) { q.trod = n; P.landed = true; } }
  // (the water along its hull, all the while; and its nose running up on a bank, once each time)
  function hums() { const T = A.at, v = Math.abs(T.v); sounds.keep('canoe runs', 'canoe runs', { at: V3().set(T.x, A.y + 0.2, T.z), values: { speed: clamp(v / 1.6) } }); if (A.lie.free > 0.95) A.up = false; else if (!A.up && (T.dry || 0) > 0.01) { A.up = true; if (A.vWas > 0.25) play('canoe lands', into(V3(), [0, 0.1, HULL.half * 0.95 * (T.v < 0 ? -1 : 1)]), Math.max(0.35, Math.min(1, A.vWas / 1.2))); } A.vWas = v; }
  const zoomTo = (f, dt) => { zoom += (f - zoom) * (1 - Math.exp(-dt * 1.6)); view.far = zoom; }, follow = (dt) => { zoomTo(A.state === 'out' ? 1 : R.far, dt); if (A.state === 'in') { const q = 1 - Math.exp(-dt * 1.8); view.yaw += wrap(A.at.h - view.yaw) * q; view.chase.pitch += (R.tilt - view.chase.pitch) * q; A.h0 = A.at.h; } };
  // you walk to beside its back bench: round its end first if you are on the other side
  function walkTo(dt, o, push) {
    if ((push && A.t > 0.3) || carry.open || input.tap('Escape')) { drop(); return null; } const T = A.at, to = spotAt(A.s, HULL.bench[0]), [lx, lz] = C.own(T, me.pos.x, me.pos.z), d = Math.hypot(to[0] - me.pos.x, to[1] - me.pos.z), side = lx * A.s > 0.7 || (d < 0.3 && lx * A.s > 0.6), end = HULL.half + 0.5; let p = to; if (!side) p = Math.abs(lz) < end - 0.1 && lx * A.s < 0.4 ? C.place(T, lx < 0 ? -1.05 : 1.05, (A.way < 0 ? 1 : -1) * end) : C.place(T, A.s * 1.05, Math.sign(lz || 1) * Math.min(Math.abs(lz), end));
    const face = A.far > 0 && A.way < 0 ? wrap(T.h + Math.PI) : T.h; if (d < 0.08 || (A.t > 6 && d < 0.6)) { if (Math.abs(wrap(face - me.heading)) > 0.12 && A.t < 9) return { ...o, move: NONE, run: false, yaw: face, face }; carry.map?.unmark?.(A.b.id); safe = { x: me.pos.x, z: me.pos.z, heading: me.heading }; hunt = null; shoreT = 2; A.t = 0; lieNow(0); if (A.far > 0) { A.state = 'shove'; A.go = { x: T.x, z: T.z, px: me.pos.x, pz: me.pos.z, k: 0, l: 0 }; } else A.state = 'turn'; return { ...o, move: NONE, run: false, yaw: face }; }
    if (A.t > 9) { drop(); carry.word('No way to it'); return null; } return { ...o, move: { x: 0, y: 1, mag: clamp(0.14 + d * 0.45, 0.14, 0.72) }, run: false, yaw: Math.atan2(p[0] - me.pos.x, p[1] - me.pos.z) };
  }
  // SHOVED OFF, and pulled up again: you walk beside it with both hands on its rim, and it goes just as far as you do
  function shove(dt, o, push) {
    const T = A.at, g = A.go, haul = A.state === 'haul', way = haul ? A.pull : A.way, h = way > 0 ? T.h : wrap(T.h + Math.PI), fx = Math.sin(h), fz = Math.cos(h), l = clamp((me.pos.x - g.px) * fx + (me.pos.z - g.pz) * fz, g.l, A.far); g.stuck = l > g.l + 0.15 * R.walks * dt ? 0 : (g.stuck || 0) + dt; g.l = l; const done = l >= A.far - 0.02 || (g.k >= 1 && g.stuck > 1) || A.t > 12; g.k = clamp(g.k + (done ? -dt : dt) / 0.45);
    T.x = g.x + fx * l; T.z = g.z + fz * l; lieNow(dt, 9); rocks(dt); frame(); A.b.obj.updateMatrixWorld(true); if (g.k > 0) shoving(me, g.k, way); else { undo(me); if (haul) { finish(); return null; } A.state = 'turn'; A.t = 0; return { ...o, move: NONE, run: false, yaw: h }; }
    const pace = (l - (g.was ?? l)) / Math.max(dt, 1e-3); g.was = l; if (l > 0.01 && !done && A.lie.free < 0.95) sounds.keep('canoe scrapes', 'canoe scrapes', { at: into(V3(), [0, 0, -HULL.half * 0.7 * (haul ? -way : way)]), values: { speed: clamp(pace / R.walks) } }); const off = (me.pos.x - g.px) * fz - (me.pos.z - g.pz) * fx; return { ...o, move: done || g.k < 0.6 ? NONE : { x: 0, y: 1, mag: R.walks / 1.6 / 1.25 }, run: false, yaw: wrap(h - clamp(off * 1.5, -0.4, 0.4)) };
  }
  // ── out of it ──
  const bank = () => C.stepOut(land, A.at, HULL.bench[0], free);
  function leave() { const q = bank(); if (!q) { carry.word(C.noBank(land, A.at)); return false; } A.state = 'out'; A.t = 0; A.rocked = false; A.trod = 0; A.s = q.s; A.at.v = A.at.w = 0; A.off = { p: [q.x, q.z], x: 0, z: 0, wear: 1 }; if (A.mate && A.mate.state === 'come') A.mate = null; return true; }
  function landed() { const p = A.off.p; undo(me); me.pos.set(p[0], isle.heightAt(...p), p[1]); me.heading = A.at.h; me.drawnY = me.pos.y; me.moves.standNow = 0; A.state = 'wait'; A.t = 0; }
  // (both out, it is pulled up till it lies half on the land)
  function haul() {
    const T = A.at; let best = null; for (const e of [1, -1]) { const d = C.shove(land, T, e, false, (q) => hits(q.x, q.z, q.h) <= 0.02), q = { ...T, x: T.x + Math.sin(T.h) * d * e, z: T.z + Math.cos(T.h) * d * e }, up = C.held(land, q).most; let ok = d > 0.25 && up > 0.15; for (let l = 0; ok && l <= d; l += 0.4) { const p = spotAt(A.s, HULL.bench[0], { ...T, x: T.x + Math.sin(T.h) * l * e, z: T.z + Math.cos(T.h) * l * e }); ok = wet(p) < 0.85 && free(...p); } if (ok && (!best || d < best[1])) best = [e, d]; }
    if (!best) { finish(); return; } A.state = 'haul'; A.t = 0; [A.pull, A.far] = best; A.go = { x: T.x, z: T.z, px: me.pos.x, pz: me.pos.z, k: 0, l: 0 };
  }
  function finish() { if (A.mate && A.mate.state === 'on' && !A.hauled) { A.hauled = true; A.state = 'wait'; A.t = 0; undo(me); return; } if (A.mate && ['on', 'in', 'out'].includes(A.mate.state)) undo(partner); const a = A; A = null; undo(me); lay(a.b, a.at); for (const i of [0, 1]) set(paddles(a.b)[i], C.put(i ? 1 : -1), HULL.bench[i]); a.b.data.day = day(); if (a.tool) after = [0.4, a.tool]; play('log set', V3().set(a.b.x, a.b.y, a.b.z), 0.4); G.saved(); }
  let drops = null, shoreT = 0, hunt = null, safe = null;
  // (every moment or so: the nearest bank it could lie at, for the save, so that a game shut out on the lake begins there again)
  function shore(dt) { if (hunt) { const t0 = performance.now(); while (performance.now() - t0 < 1.2) { const q = hunt.next(); if (q.done) { hunt = null; break; } if (q.value) { const b = A.b, v = q.value; for (const s of [1, -1]) { const p = C.place(v, s * 1.1, HULL.bench[0]); if (C.wet(land, ...p) < 0.6 && free(...p)) { safe = { x: p[0], z: p[1], heading: v.h }; b.x = v.x; b.z = v.z; b.turn = wrap(v.h) / Q; break; } } hunt = null; break; } } return; } if ((shoreT -= dt) > 0) return; shoreT = 2.5; hunt = C.finds(land, A.at.x, A.at.z, 60, { ways: 8, most: 1, kept }); }

  // ── your partner ── to beside the front bench, in after you, and out after you
  function mate(dt) {
    const M = A?.mate, P = partner; if (!A) return null; if (!M) return A.state === 'go' ? null : { to: null, v: 0, face: Math.atan2(A.at.x - P.pos.x, A.at.z - P.pos.z), look: Math.hypot(A.at.x - P.pos.x, A.at.z - P.pos.z) < 40 ? P0.set(A.at.x, A.y + 1.2, A.at.z).clone() : null }; M.t += dt; const T = A.at, z = HULL.bench[1];
    if (M.state === 'come') {
      // (on the bank by its landward end till you sit; then along its side to the front bench, on the shallower side. Never where you may not walk yourself: is it deep everywhere, they stay ashore)
      if (A.state === 'go') return null; const [lx, lz] = C.own(T, P.pos.x, P.pos.z), back = A.way < 0 ? 1 : -1, end = back * (HULL.half + 0.5), deep = (q) => { let m = 0; for (let i = 1; i <= 6; i++) m = Math.max(m, wet([P.pos.x + (q[0] - P.pos.x) * i / 6, P.pos.z + (q[1] - P.pos.z) * i / 6])); return m; };
      const cost = (s) => { let d = 0; for (const k of [0, 0.35, 0.7, 1]) d = Math.max(d, wet(C.place(T, s * 1, mix(z, end, k)))); return (d > R.mateDeep || !free(...spotAt(s, z)) ? 50 : d * 3) + (s * lx < 0 ? 0.3 : 0) + (s === A.s ? 0.1 : 0); }; if (!M.s || A.state === 'shove') { M.s = [1, -1].sort((a, b) => cost(a) - cost(b))[0]; }
      const ready = A.state === 'on' || (A.state === 'in' && A.t > R.steps * 0.6); if (ready && !M.sure) { M.sure = true; if (cost(M.s) >= 50) { A.mate = null; return null; } }
      if (!ready) { const w = [[A.s * -1.0, end + back * 0.35], [A.s * -1.2, end + back * 1.3], [0, end + back * 2]].map((q) => C.place(T, ...q)).sort((a, b) => Math.max(0.25, wet(a)) - Math.max(0.25, wet(b)))[0], d = Math.hypot(w[0] - P.pos.x, w[1] - P.pos.z), stay = d < 0.35 || (A.state !== 'shove' && wet([P.pos.x, P.pos.z]) < 0.25 && d < 2.5); return { to: stay ? null : w, v: stay ? 0 : Math.min(1.5, 0.3 + d * 0.8), face: Math.atan2(T.x - P.pos.x, T.z - P.pos.z), look: V3().set(T.x, A.y + 0.7, T.z) }; }
      const to = spotAt(M.s, z), d = Math.hypot(to[0] - P.pos.x, to[1] - P.pos.z); let p = to; if (lx * M.s < 0.7 && d > 0.3) p = C.place(T, (Math.abs(lz) < Math.abs(end) - 0.15 && lx * M.s < 0.3 ? -M.s : M.s) * 1.2, end); if (p !== to && deep(p) > R.mateDeep) p = C.place(T, 0, end + back * 1.6);
      if (d < 0.07 && P.speed < 0.15) { if (Math.abs(wrap(T.h - P.heading)) < 0.14 && !P.turning?.on) { M.state = 'in'; M.t = 0; const q = spotAt(M.s, z); M.off = { p: [P.pos.x, P.pos.z], x: P.pos.x - q[0], z: P.pos.z - q[1], wear: 1 }; } else return { to: null, v: 0, face: T.h, look: null }; } else return { to: d > 0.05 ? p : null, v: Math.min(1.9, 0.25 + d * 1.4), face: T.h, look: d > 1 ? null : V3().set(T.x, A.y + 0.7, T.z) };
    }
    if (M.state === 'in') { const v = clamp(M.t / (R.steps * 1.06)); M.off.wear = ease(M.t / 0.25); if (v > 0.4 && !M.rocked) { M.rocked = true; A.rollv += -M.s * 0.32; } treads(M, v, 0.7, z); steps(P, 1, v, M.s, M.off); if (v >= 1) { M.state = 'on'; M.take = 0; } return { to: null, v: 0, face: null, look: null }; }
    if (M.state === 'on') { if ((A.state === 'out' && A.t > R.steps * 0.45) || A.state === 'wait') { const q = C.stepOut(land, T, z, free) || deepOut(z, A.hauled ? 1.1 : R.mateDeep); if (q) { M.state = 'out'; M.t = 0; M.trod = 0; M.s = q.s; M.off = { p: [q.x, q.z], x: 0, z: 0, wear: 1 }; } } if (A.state !== 'on') { M.p.state = 'rest'; } sit(P, 1, M.p, M.take); return { to: null, v: 0, face: null, look: null }; }
    if (M.state === 'out') { const v = 1 - clamp(M.t / R.steps); grounds(M, v, P); M.off.wear = clamp(v / 0.08); steps(P, 1, v, M.s, M.off); set(paddles(A.b)[1], C.between(C.put(1), C.atRest(M.p.side), clamp((v - 0.9) / 0.1)), z); if (v <= 0) { undo(P); P.pos.set(M.off.p[0], isle.heightAt(...M.off.p), M.off.p[1]); P.drawnY = P.pos.y; P.moves.standNow = 0; M.state = 'off'; } return { to: null, v: 0, face: null, look: null }; }
    return { to: null, v: 0, face: Math.atan2(me.pos.x - P.pos.x, me.pos.z - P.pos.z), look: null };
  }
  // (the front bench over deeper water than yours: they get out all the same, up to the thighs; deeper than that, you pull it up first with them in it)
  function deepOut(z, most) { let b = null; for (const s of [1, -1]) { const p = spotAt(s, z), d = wet(p); if (d < most && free(...p) && (!b || d < b.deep)) b = { s, x: p[0], z: p[1], deep: d }; } return b; }

  // ── hands on the paddles ── last of all, once everybody has been drawn as they sit
  const mq = new THREE.Quaternion(), m4 = new THREE.Matrix4(), a1 = V3(), a2 = V3(), a3 = V3(), at = V3();
  function hold(P, grip, i, dt) { const w = P.boat; if (!w?.paddle || !grip || !w.share) return; const q = w.paddle; if (!grip.job) grip.now = { body: { hip: 0, back: 0 } }; grip.short = 0; w.gaps = []; const B = P.c.bones, r = PADDLE.r; dir(a2, q.down).negate(); dir(a1, [0, 0, 1]); a1.addScaledVector(a2, -a1.dot(a2)).normalize(); a3.crossVectors(a1, a2); mq.setFromRotationMatrix(m4.makeBasis(a1, a2, a3));
    for (const [n, k] of HANDS) { const p = C.onIt(q, q.on[k]); into(at, [p[0], p[1], p[2] + HULL.bench[i]]); for (const b of ['UpperArm', 'LowerArm', 'Wrist']) grip.keep(B[b + n]); for (const f of grip.hand[n].fingers) f.bones.forEach((b) => b && grip.keep(b)); grip.hand[n].thumb.bones.forEach((b) => b && grip.keep(b)); grip.reach(n, at, mq, r, 1, ease(w.share), dt); const wr = B['Wrist' + n]; w.gaps[k] = grip.centre(grip.hand[n], r).applyQuaternion(wr.getWorldQuaternion(q0)).add(wr.getWorldPosition(a1)).distanceTo(at); dir(a1, [0, 0, 1]); a1.addScaledVector(a2, -a1.dot(a2)).normalize(); } }

  function hello() { if (told) return; told = true; carry.tell(input.touch ? 'Your left thumb paddles' : 'W A S D paddle, Shift goes faster', { while: () => !!A && A.state === 'on' && !carry.open } /* (while you are in it: else it waited till you were out) */); }
  // (a floor of its own over the lake's bed, for who is in it: stops.js W.deck, beside the lookout's)
  const deck0 = ways.deck, inIt = (P) => !!A && P.moves.bed && P.boat && P.moves.bed === P.boat.bed && P.boat.bed.footK > 0 && (P === me ? ['in', 'on', 'out'].includes(A.state) : ['in', 'on', 'out'].includes(A.mate?.state)); ways.deck = { move: (p, x, z) => ((p === me.pos && inIt(me)) || (p === partner.pos && inIt(partner)) ? 0 : deck0?.move(p, x, z) ?? null), at: (P) => (inIt(P) ? P.boat.floor : deck0?.at(P) ?? null) };
  // LEFT FAR OFF: it lies where it was first built again
  let lookT = 3; const seen = V3(); function home(dt) { if ((lookT -= dt) > 0) return; lookT = 4; for (const b of S.all('canoe')) { if (A && A.b === b) continue; const d = Math.hypot(b.x - me.pos.x, b.z - me.pos.z), h = b.data.home; if (d < R.lost.far || !h) { b.data.day = day(); continue; } if (Math.hypot(b.x - h[0], b.z - h[1]) < 3 || day() - (b.data.day ?? day()) < R.lost.days) continue; seen.set(b.x, b.y + 0.5, b.z).project(camera); if (seen.z < 1 && Math.abs(seen.x) < 1.1 && d < 400) continue; if (Math.hypot(h[0] - me.pos.x, h[1] - me.pos.z) < 60) continue; b.data.day = day(); lay(b, { x: h[0], z: h[1], h: h[2] * Q }); G.saved(); } }
  const byIt = (p) => !A && S.all('canoe').some((b) => { const [x, z] = C.own(at0(b), p.x, p.z); return Math.hypot(Math.max(0, Math.abs(x) - HULL.wide), Math.max(0, Math.abs(z) - HULL.half)) < 1.6; });
  const more = { get busy() { return !!A; }, get lifted() { return !!A && !['go', 'shove', 'haul', 'turn', 'wait'].includes(A.state); }, get arms() { return !!A && A.state !== 'go'; }, here() {}, before, mate };
  gather.more.push(more); C.foremost(gather.more, () => Me.aboard || (!!A?.mate && A.mate.state === 'come' && !G.of.danger?.holds && !G.of.danger?.mate?.down) /* (called to it they leave the fire, but not a fight) */, mate); if (carry.own) C.keepsPack(carry.own, () => more.lifted, (t) => carry.word(t, 3));
  const Me = {
    more, land, byIt /* (its sign is the one there, before that of the fish: fish.js) */, spots: () => spots, get trip() { return A; }, get on() { return !!A && A.state !== 'go'; }, get aboard() { return !!A?.mate && A.mate.state !== 'come' && A.mate.state !== 'off'; }, get ashore() { return A && ['in', 'on', 'out'].includes(A.state) ? safe : null; }, begin, leave,
    keys() { if (!A || carry.open) return; if (A.state === 'on' && input.tap('KeyE')) { if (bank()) A.stops = true; else carry.word(C.noBank(land, A.at)); } else if (['in', 'out', 'shove', 'haul', 'turn', 'wait'].includes(A.state)) input.tap('KeyE'); },
    aside() { if (!A || !['go', 'shove', 'haul', 'turn', 'wait'].includes(A.state)) return false; if (A.state === 'wait' || A.state === 'haul') { if (Me.aboard) return false; finish(); } else drop(); return true; },
    above, step(dt) {
      if (from) clear(); if (after && (after[0] -= dt) <= 0) { const id = after[1]; after = null; if (!A && !carry.S?.hand) carry.hold(id); } home(dt);
      if (A && A.state === 'wait') { const m = A.mate?.state; if (!m || m === 'off' || m === 'come' || (m === 'on' && A.t > (A.hauled ? 6 : 1.2)) || A.t > 9) haul(); }
      if (A && A.state === 'on') { if (A.take > 0) hold(me, carry.grip, 0, dt); } if (A?.mate?.state === 'on') hold(partner, mateGrip, 1, dt);
      if (wake || (A && A.state === 'on')) { wake ||= makeWake(scene, () => WAKE.value); const T = A && A.state === 'on' ? A.at : null, lvl = T ? land.over(T.x, T.z) : 0; drops?.step(dt); wake.step(dt, T && Math.abs(T.v) > 0.3 && A.lie.free > 0.5 ? T : null, lvl, clamp(Math.sin((sunOf(isle) - 6) / 12 * Math.PI) * 2.2) * (0.4 + 0.6 * (isle.weather?.open ?? 1))); }
      if (!A) { if (zoom !== 1) { zoom += (1 - zoom) * (1 - Math.exp(-dt * 2)); view.far = zoom; if (Math.abs(zoom - 1) < 0.01) { zoom = 1; view.far = 0; } } return; }
      // (what E does, when it can be done and you have slowed; nothing else is in the picture)
      const T = A.at; A.held = A.state === 'on' && !A.bank && A.t > 3 && A.asks > 0.02 && Math.abs(T.v) < 0.15 && C.byBank(land, T) ? (A.held || 0) + dt : Math.min(A.held || 0, 0); if (A.held > 2.5) { A.held = -14; carry.word(C.noBank(land, T), 3); }          // (a thumb has no sign to tap there: said by itself)
      if ((A.bankT = (A.bankT || 0) - dt) <= 0) { A.bankT = 0.25; A.bank = A.state === 'on' && Math.abs(T.v) < 0.9 && A.t > 1 && !(A.mate && A.mate.state !== 'on') ? bank() : null; } const b = A.state === 'on' && !A.stops && !carry.open ? A.bank : null; /* (it hangs outwards on the bank's side, never over whoever paddles) */ const left = b && V3().setFromMatrixColumn(camera.matrixWorld, 0).dot(V3().set(b.x - me.pos.x, 0, b.z - me.pos.z)) < 0; gather.sign = b ? { key: input.touch ? 'Tap' : 'E', text: 'Get out', dull: false, up: 0, aside: left ? -30 - (gather.signPanel?.w || 150) : 30, at: V3().set(b.x, isle.heightAt(b.x, b.z) + b.deep + 0.9, b.z) } : null;
    },
    plain: () => (told ? { told } : null),
  };
  void lab; void setHold; return Me;
}
