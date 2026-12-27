// THE TORCH (defence.js joins it; its numbers rules_defence.js `torch`): a stick with its end wound with two vines, made by hand and held in the LEFT hand beside whatever the right one holds, for the first
// nights, before there is a lamp. Its number key takes it out, burning, and puts it away. While both hands work (axe, pick, bow, a page) it stands in the ground beside you and burns there; free again, you
// take it up, or, if you have walked off, it comes to your hand by itself. It lights what is near (labs/dino/lamps.js), hunters keep off it a little, rain makes it smaller and hiss, and it never burns down.
//   makeTorch(D) -> { step(dt), plain(), power }   power: its light as strong as this instead (null: as the rules say), for trying          D: defence.js's { G, lamps, dark() }
// What it does next, second by second, and its sums: torchsum.js, plain.
import * as THREE from 'three';
import { toolMesh } from '../../labs/holo-ui/figure.js?v=8';
import { TOOLS } from '../../labs/holo-ui/swing.js?v=3';
import { count } from '../../labs/holo-ui/logic.js?v=9';
import { makeFire, FIRE_U } from '../../shared/fire/fire.js';
import { FIRES } from './quality.js?v=18';
import { DEFENCE } from './rules_defence.js?v=3';
import { startOf, turn, inRain, flicker, atEdge } from './torchsum.js?v=1';

const F = DEFENCE.torch, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => { k = clamp(k); return k * k * (3 - 2 * k); }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), Y = V3(0, 1, 0);

const HEADUP = 0.47, FOOT = 0.075;          // (where on it the fire is, in its own units from its middle; how deep it stands)
// ── one torch: its stick, its fire, and where it is ──
function makeOne(scene, seed) {
  const T = TOOLS.torch, mesh = toolMesh('torch'), stubs = Array.from({ length: 7 }, (_, i) => { const a = i / 7 * Math.PI * 2, r = i ? 0.03 : 0; return { a: [Math.cos(a) * r, -0.075, Math.sin(a) * r], b: [Math.cos(a + 0.5) * r * 1.15, 0.045 + 0.02 * ((i * 3) % 3), Math.sin(a + 0.5) * r * 1.15], r: 0.0185 }; });
  mesh.visible = false; mesh.receiveShadow = true; scene.add(mesh);
  const fire = makeFire({ width: 0.62, logList: stubs, heart: [0, 0.03, 0], thick: 1, hot: 1.25, flames: 1.7, sparks: 0.35, bedR: 0.03, bedH: 0.002, sides: 5, quality: FIRES.value, state: 'cold', seed, patch: false }), wind = { value: new THREE.Vector2() };
  // (its flames blow back as you walk: a wind of its own, all else shared with every other fire)
  const M = fire.glow.material, own = M.clone(); own.uniforms = { ...M.uniforms, uWind: wind }; fire.glow.material = own; fire.group.visible = false; fire.glow.frustumCulled = fire.solid.frustumCulled = false; scene.add(fire.group);
  return { T, mesh, fire, wind, s: startOf(), p: V3(), q: Q4(), yr: T.carry, ground: { p: V3(), q: Q4(), x: 0, z: 0 }, from: null, sway: V3(), was: V3(), v: V3(), t: seed * 3.7, wet: 0, hiss: 1, burns: false, tip: V3(), lamp: V3(), fresh: true };
}
const basis = (e, h, q) => { const E = e.clone().addScaledVector(h, -e.dot(h)).normalize(); return q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(E, h, V3().crossVectors(E, h))); };

export function makeTorch(D) {
  const { G, lamps, had } = D, { scene, camera, isle, carry, me, partner, view, sounds, gather, ways } = G, floor = (x, z) => isle.heightAt(x, z), L = F.light, R = TOOLS.torch, mine = makeOne(scene, 5); let theirs = null, mate = false, mateLit = false, coming = false;
  if (had.torch && count(carry.inv, 'torch') && !carry.left) carry.hold('torch');
  const frame = (P) => { const h = P.heading + (P.side || 0), s = Math.sin(h), c = Math.cos(h); return { left: V3(c, 0, -s), on: V3(s, 0, c) }; };

  // ── where it goes ── as it is carried: the forearm held out ahead at the left side, the torch leaning a little ahead and out, and swinging a little behind what the body does
  function carried(o, P, grip, dt) {
    const { left, on } = frame(P), S = grip.size, sh = P.c.bones.UpperArmL.getWorldPosition(V3()), fast = clamp((P.speed || 0) / 5);
    const dx = (P.pos.x - o.was.x) / Math.max(dt, 1e-3), dz = (P.pos.z - o.was.z) / Math.max(dt, 1e-3); if (o.fresh || Math.hypot(dx, dz) > 12) o.v.set(0, 0, 0); else { o.v.x += (dx - o.v.x) * (1 - Math.exp(-dt * 8)); o.v.z += (dz - o.v.z) * (1 - Math.exp(-dt * 8)); } o.was.copy(P.pos); o.fresh = false;
    const k = 1 - Math.exp(-dt * 7); o.sway.x += (o.v.dot(on) - o.sway.x) * k; o.sway.z += (o.v.dot(left) - o.sway.z) * k; const lag = clamp((o.v.dot(on) - o.sway.x) * 0.1, -0.2, 0.2), side = clamp((o.v.dot(left) - o.sway.z) * 0.1, -0.2, 0.2);
    const palm = sh.clone().addScaledVector(left, (0.1 + 0.03 * fast) * S).addScaledVector(on, (0.3 + 0.03 * fast) * S).addScaledVector(Y, (-0.39 + 0.06 * fast) * S), h = V3().addScaledVector(Y, 1).addScaledVector(on, 0.36 - lag).addScaledVector(left, 0.17 - side).normalize(), q = basis(on, h, Q4());
    return { palm, q };
  }
  // (through your own eyes: at the picture's edge, its stick going out of the picture under it)
  function seen(o) { const A = atEdge(Math.tan(camera.fov * Math.PI / 360), camera.aspect), at = ([x, y, z]) => V3(x, y, -z).applyQuaternion(camera.quaternion).add(camera.position), f = at(A.flame), h = at(A.hand); const step = 0.012 * clamp((me.speed || 0) / 3); f.y += Math.sin(o.t * 8) * step; h.y += Math.sin(o.t * 8 - 0.5) * step; const way = f.clone().sub(h).normalize(), q = basis(V3(0, 0, -1).applyQuaternion(camera.quaternion), way, Q4()); return { p: f.addScaledVector(way, -HEADUP * R.k), q }; }
  // the place beside you it goes into the ground: at your left, where nothing stands, on dry and fairly level ground
  function spotBy(P) {
    if (P.pos.y - floor(P.pos.x, P.pos.z) > 0.4) return null;          // (up on the lookout there is no ground beside you: it is put out, and burns again in the hand)
    const { left, on } = frame(P), y = floor(P.pos.x, P.pos.z), S = ways.near(P.pos.x, P.pos.z); for (const [l, a] of [[0.44, 0.1], [0.46, -0.18], [0.36, -0.4], [0.4, 0.38], [0.6, -0.05]]) { const x = P.pos.x + left.x * l + on.x * a, z = P.pos.z + left.z * l + on.z * a, g = floor(x, z); if (Math.abs(g - y) > 0.35 || isle.waterDepthAt(x, z) > 0.04 || S.some((s) => Math.hypot(s.x - x, s.z - z) < (s.half || 0) + (s.r || 0) + 0.06)) continue; return { x, z, y: g, l, a }; } return null;
  }
  function plant(o, P, at) { const { left, on } = frame(P), h = V3(0, 1, 0).addScaledVector(left, 0.07).addScaledVector(on, 0.05).normalize(), G1 = o.ground; basis(on, h, G1.q); G1.p.set(at.x, at.y, at.z).addScaledVector(h, (0.5 - FOOT) * R.k); G1.x = at.x; G1.z = at.z; }

  // ── one of them, this frame ──
  function one(o, P, grip, now, dt, own) {
    const s = o.s; let at = null; if (s.how === 'hand' && now.busy) { at = now.may && now.plant !== false ? spotBy(P) : null; now.plant = !!at; } else now.plant = true; now.off = Math.hypot(o.ground.x - P.pos.x, o.ground.z - P.pos.z);
    const say = turn(s, now, dt); if (say === 'set' && at) plant(o, P, at); if (say === 'lit') o.fresh = true; if (say === 'out' && s.life > 0.3) sounds.play('torch out', { at: o.tip });
    // (just made: it is taken from where the hands had it)
    if (own && carry.S.from) { const f = carry.S.from; carry.S.from = null; o.from = { p: f.p, q: f.q, t: 0 }; Object.assign(s, { how: 'hand', g: 1, u: 0, share: 1, life: 0 }); o.fresh = true; }
    const there = s.g > 0; o.mesh.visible = false; if (!there) { dark(o, own); return; } o.t += dt;
    if (!grip.job) grip.now = { ...(grip.now || {}), body: { hip: 0, back: 0 } };
    const eyes = own && !view.bodyShown, inHand = s.u < 1 || s.share > 0, C = inHand ? carried(o, P, grip, dt) : null, u = ease(s.u), up = o.ground; let yr = R.carry + (R.set - R.carry) * clamp(s.u * 1.5);
    if (inHand) {
      const on = (p, q, y) => V3(0, y * R.k, 0).applyQuaternion(q).add(p); let hp, hq; if (eyes) { const w = seen(o); hp = w.p; hq = w.q; } else { hq = C.q; hp = C.palm.clone().sub(V3(0, R.carry * R.k, 0).applyQuaternion(hq)); }
      if (o.from) { const f = o.from; f.t += dt; const k = ease(f.t / 0.7); if (k >= 1) o.from = null; else { hp = f.p.clone().lerp(hp, k); hq = f.q.clone().slerp(hq, k); yr = R.low + (yr - R.low) * k; } }
      o.p.copy(hp).lerp(up.p, u); o.q.copy(hq).slerp(up.q, u); if (s.u > 0) o.p.y += Math.sin(u * Math.PI) * 0.06;
      if (!eyes && s.share > 0) { const B = P.c.bones, H = grip.hand.L; for (const n of ['UpperArmL', 'LowerArmL', 'WristL']) grip.keep(B[n]); for (const f of H.fingers) f.bones.forEach((b) => b && grip.keep(b)); H.thumb.bones.forEach((b) => b && grip.keep(b)); grip.reach('L', on(o.p, o.q, yr), o.q, R.thick(yr) * R.k, 0.55 + 0.45 * u, ease(s.share), dt); }
    } else { o.p.copy(up.p); o.q.copy(up.q); }
    // (it grows out of the hand, as a tool does; the hand is where it is held)
    const g = ease(s.g), hold = V3(0, (s.u > 0.5 && s.how === 'away' ? -0.5 : yr) * R.k, 0), size = Math.max(0.02, g) * (eyes ? 0.86 : 1); o.mesh.visible = true; o.mesh.quaternion.copy(o.q); o.mesh.scale.setScalar(size); o.mesh.position.copy(o.p).add(hold.clone().multiplyScalar(1 - size).applyQuaternion(o.q)); if (eyes) o.mesh.position.add(V3(0, (HEADUP * R.k - hold.y) * (1 - size), 0).applyQuaternion(o.q)); o.mesh.castShadow = !eyes || s.u >= 1;
    o.tip.set(0, HEADUP * R.k * size, 0).applyQuaternion(o.q).add(o.mesh.position); burn(o, P, s, size, dt, own, eyes && s.u < 1);
  }
  // ── its fire, and its light ──
  function burn(o, P, s, size, dt, own, eyes) {
    const W = isle.weather, rain = (W?.now?.rain || 0) * (P === me && G.indoors?.(me.pos) ? 0 : 1); o.wet += (rain - o.wet) * (1 - Math.exp(-dt / 1.6)); const r = inRain(o.wet), f = o.fire, on = s.life > 0; if (on !== o.burns) { o.burns = on; f.set(on ? 'burning' : 'cold'); if (on) sounds.play('torch lit', { at: o.tip }); }
    f.group.visible = on; f.group.position.copy(o.tip); f.group.quaternion.copy(o.q); f.group.scale.setScalar(size * (eyes ? 0.8 : 1)); f.glow.scale.setScalar(Math.max(0.02, ease(s.life) * r.flame * (1 + 0.5 * Math.max(0, Math.sin(s.life * Math.PI))))); f.update(camera);
    const w = s.u >= 1 ? 0 : 1, back = 0.42; o.wind.value.copy(FIRE_U.uWind.value); o.wind.value.x -= o.v.x * back * w; o.wind.value.y -= o.v.z * back * w; const wl = o.wind.value.length(); if (wl > 1.5) o.wind.value.multiplyScalar(1.5 / wl);
    // (through your own eyes the light is where your hand would have it, whichever way you look; else at the flame, a little to the side it is seen from: right over its own stick it would leave the side you see black)
    const k = ease(s.life) * flicker(o.t) * r.light * (0.1 + 0.9 * D.dark()); if (eyes) { const { left, on: a } = frame(me); o.lamp.copy(me.pos).setY(me.drawnY + 1.55).addScaledVector(left, 0.36).addScaledVector(a, 0.5); } else { const cx = camera.position.x - o.tip.x, cz = camera.position.z - o.tip.z, d = 0.22 / Math.max(0.5, Math.hypot(cx, cz)); o.lamp.set(o.tip.x + cx * d, o.tip.y + 0.08 * size, o.tip.z + cz * d); } const id = own ? 'torch' : 'torch2', p = o.lamp;
    if (k > 0.01) { lamps.put(id, { x: p.x, y: p.y, z: p.z, reach: L.reach, power: api.power ?? L.power, colour: L.colour, skip: 0.3 }).k = k; W?.lamp?.(id, { x: p.x, y: p.y, z: p.z, reach: 3.4, colour: { r: 1.0 * k, g: 0.46 * k, b: 0.15 * k } }); sounds.keep?.(id, 'torch burns', { at: o.tip, k: (own ? 1 : 0.7) * s.life, values: { speed: Math.max(s.u >= 1 ? 0 : clamp((P.speed || 0) / 5), W?.now?.storm > 0.5 ? 0.5 : 0) } }); } else lamps.take(id);
    // (a drop in it now and then, and it hisses)
    if (o.wet > 0.12 && s.life >= 1 && (o.hiss -= dt * (0.4 + 0.6 * o.wet)) <= 0) { o.hiss = F.rain.hiss[0] + Math.random() * (F.rain.hiss[1] - F.rain.hiss[0]); sounds.play('drop in fire', { at: o.tip }); }
    if (s.life > 0.4 && isle.minds) { if (o.mind == null) o.mind = isle.minds.add({ x: p.x, z: p.z, r: F.keeps.r, kind: 'torch', force: F.keeps.force }); else isle.minds.move(o.mind, { x: p.x, z: p.z }); } else unmind(o);
  }
  const unmind = (o) => { if (o.mind != null) { isle.minds.remove(o.mind); o.mind = null; } };
  function dark(o, own) { const id = own ? 'torch' : 'torch2'; if (o.fire.group.visible) o.fire.group.visible = false; if (o.burns) { o.burns = false; o.fire.set('cold'); } if (lamps.all.has(id)) { lamps.take(id); isle.weather?.lamp?.(id, null); } unmind(o); }

  // ── both hands ── what has your left hand just now, or both; and what takes your whole body, or puts you where no torch goes
  const deep = (P) => G.ways.deck?.at(P) == null /* (on a bridge the river is under its boards) */ && isle.waterDepthAt(P.pos.x, P.pos.z) > 1.1;
  const aimed = () => gather.more.some((m) => m.lifted !== undefined && m.arms), away = () => !!(G.indoors?.(me.pos) || G.of.tame?.mount?.on || G.of.danger?.busy || (me.moves.bed && !me.moves.bed.crouch) || deep(me));
  const both = () => !!(carry.grip.busy || aimed() || carry.open || gather.bend?.on || G.craft?.up || (me.moves.hold?.hands?.[0] && (me.moves.hold.share?.[0] ?? 1) > 0.02) || G.of.eggs?.arms || gather.more.some((m) => m.arms));
  // (the axe waits until the torch stands: grip.js waits)
  const first = () => mine.s.g > 0 && (mine.s.how === 'hand' || mine.s.how === 'set');
  // your partner: when there are two in the pack, yours is out and it is dark
  function partners(dt) {
    const k = D.dark(); mateLit = mateLit ? k > F.dusk[1] : k > F.dusk[0]; mate = mateLit && !!carry.left && mine.s.g > 0 && count(carry.inv, 'torch') >= F.mate; if (!mate && !theirs) return; const M = G.of.orders?.M; if (!M) return; if (!M.able) { if (!coming) { coming = true; M.ready().catch(() => { coming = false; }); } return; }
    theirs ||= makeOne(scene, 11); const p = partner, bed = p.moves.bed, busy = M.busy || !!M.held || (p.moves.hold?.hands?.[0] && (p.moves.hold.share?.[0] ?? 1) > 0.02) || !!(bed && (p.low || 0) > 0); one(theirs, p, M.grip, { want: mate, may: !G.indoors?.(p.pos) && !p.gone && !deep(p) && !(bed && !bed.crouch), busy, quick: false, plant: false }, dt, false);
  }
  const api = {
    power: null, mine, get theirs() { return theirs; }, get lit() { return mine.s.life > 0.5; },
    step(dt) { carry.grip.waits = first; one(mine, me, carry.grip, { want: !!carry.left, may: !away(), busy: both(), quick: aimed() }, dt, true); partners(dt); },
    above() { for (const o of [mine, theirs]) if (o) { o.mesh.visible = o.s.g > 0; } },
    plain: () => ({ torch: !!carry.left }),
  };
  return api;
}
