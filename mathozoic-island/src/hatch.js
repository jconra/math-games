// THE HATCHING: an egg that is ready rocks and cheeps in the incubator until you come. Then, in half a minute: it rocks; a crack runs out from one place, and on; a piece is pushed up and falls, and a snout comes out and sniffs; the
// top goes in pieces, and there it lies in the lower half, wet, its head up, and looks at you. You lift it out in both arms, it looks at you there, and you set it down at your feet; it tries its legs, sits down again, stands, shakes
// itself dry, and is yours. The body is the island's own from its first moment (labs/dino/nests.js hatch, taming.js lead), so nothing is ever changed for another.
//   const H = makeHatch(G, { I, L, babies, done(id) })      I: incubator.js; L: lift.js; babies: babies.js
//   H.ready(b, dt)    each frame, an egg whose days are over: it rocks by itself      H.begin(b)   you stand at it: it hatches      H.on, H.t, H.stage, H.held (you cannot walk off now), H.wait(on): you went away: it waits for you
//   H.step(dt)        after everybody has been moved      H.look()   what you look at      H.film(dt)  the camera's place, eased in and out
import * as THREE from 'three';
import { EGGS } from '../../labs/dino/eggkinds.js?v=1';
import { modelFor } from '../../labs/dino/models.js?v=4';
import { makeShell } from './shell.js?v=1';
import { lieOf } from './eggtime.js?v=1';
import { CUE, stageOf, rock } from './hatchcue.js?v=1';
import { INCUBATOR as R, BABY } from './rules_eggs.js?v=1';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function makeHatch(G, { I, L, babies, done }) {
  const { scene, isle, me, sounds, camera, partner, view } = G, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(1, 0, 0), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }); let J = null, cam = 0, token = 0; const old = [], calls = new Map();
  // the egg as it lay, now in pieces: the very same place and turn
  function shell(b) {
    const e = I.eggOf(b), E = EGGS[e.kind], q = isle.nests.egg(e.kind), at = I.bowl(b, new THREE.Vector3()), yaw = b.turn * Math.PI / 2, q0 = new THREE.Quaternion().setFromAxisAngle(Y, yaw).multiply(Q.setFromEuler(new THREE.Euler(lieOf(e.kind), e.roll || 0, 0, 'YXZ'))), back = q0.clone().invert(), out = V.set(Math.sin(yaw), 0, Math.cos(yaw)), up = new THREE.Vector3(0, 1, 0).applyQuaternion(back), front = out.clone().multiplyScalar(0.75).add(Y).applyQuaternion(back);
    const S = makeShell(q.geometry, q.material, { long: E.long, wide: E.wide, up: up.toArray(), front: front.toArray() }); S.group.position.copy(at); S.group.quaternion.copy(q0); scene.add(S.group); I.showEgg(b, false); return { S, at, q0, yaw, E, e };
  }
  const tray = (b) => (x, z) => { const y = b.y + R.high + R.rim, dx = x - b.x, dz = z - b.z; return Math.abs(dx) < 0.46 && Math.abs(dz) < 0.46 ? y : isle.heightAt(x, z); };
  // ready, and nobody at it: now and then it rocks, and cheeps
  function ready(b, dt) {
    if (J && J.b === b) return; const o = I.bits(b), e = I.eggOf(b); if (!o || !o.egg) return; const c = calls.get(b) || { t: 0, next: 0 }; calls.set(b, c); c.t += dt; if (c.t > c.next + 1.3) { c.next = c.t + 1.2 + Math.random() * 2.2; c.said = false; } const u = clamp((c.t - c.next) / 1.2, 0, 1), k = c.t > c.next ? Math.sin(u * Math.PI) : 0; o.egg.rotation.x = lieOf(e.kind) + Math.sin(c.t * 21) * 0.075 * k; o.egg.rotation.z = Math.sin(c.t * 17 + 1) * 0.06 * k; if (k > 0 && !c.said) { c.said = true; if (Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 30) play('baby', o.egg.getWorldPosition(V), { k: 0.4 }); }
  }
  function begin(b) { if (J) return; calls.delete(b); const s = shell(b), e = s.e; J = { b, ...s, t: 0, id: 0, wait: false, hits: new Set(), kind: e.kind, form: e.form, sex: e.sex ?? 1, token: e.token || `${e.kind}-${Date.now().toString(36)}-${++token}`, k: 0, h: s.yaw }; e.token = J.token; }
  // (it comes out: the island makes it, and from then on it is where this says)
  function born() { const p = I.front(J.b); isle.nests.hatch({ token: J.token, kind: J.kind, form: J.form, sex: J.sex, x: mix(J.b.x, p.x, 0.8), z: mix(J.b.z, p.z, 0.8), heading: J.yaw, who: 0 }); }
  function hatched(id) { const s1 = babies.first(J.kind); J.id = id; J.s1 = s1; J.s0 = s1 * babies.tight(J.kind); J.q = babies.hold(id, { x: J.at.x, y: J.at.y - 0.5, z: J.at.z, h: J.yaw, v: 0, off: true, mood: 'idle', play: { clip: 'Curl', t: 0, k: 1 } }, J.s0); babies.wet(id, 1); J.off = new THREE.Vector3(0, 0.1, 0.3); /* (its mouth from its place, for each of its own size) */ }
  const once = (at, k, f) => { if (J.t >= at && !J.hits.has(k)) { J.hits.add(k); f(); } }, len = (clip) => { const B = isle.bodies.get(J.id)?.body; return B?.M.clips[clip]?.duration || 2; };

  function step(dt) {
    for (let i = old.length; i--;) { const o = old[i]; o.S.step(dt); if ((o.t += dt) > 40) { o.S.fade((o.t - 40) / 2); if (o.t > 42) { o.S.dispose(); I.showEgg(o.b, true); old.splice(i, 1); } } else if (I.eggOf(o.b)) o.t = Math.max(o.t, 40); }
    film(dt); if (!J) return; const { S, at, E } = J, stage = stageOf(J.t); let t = J.t;
    // (you went away before it was out: it rests till you are back)
    if (J.wait && t < CUE.burst && t > 0.2) { S.step(dt); return; } if (t < CUE.burst || J.id) t = J.t = Math.min(J.t + dt, !J.id && J.t + dt > CUE.snout ? CUE.snout : 1e9);
    // it rocks, as something inside pushes
    const w = rock(t); S.group.quaternion.setFromAxisAngle(X.set(Math.cos(J.yaw), 0, -Math.sin(J.yaw)), w[0]).multiply(Q.setFromAxisAngle(W.set(Math.sin(J.yaw), 0, Math.cos(J.yaw)), w[1])).multiply(J.q0); S.group.position.copy(at); S.group.position.y += Math.abs(w[0]) * 0.03;
    for (const [i, c] of CUE.cheeps.entries()) once(c, 'cheep' + i, () => play('baby', at, { k: c < CUE.hole ? 0.4 : 1 }));
    // the crack: three times it runs on
    CUE.cracks.forEach(([a, k], i) => once(a, 'crack' + i, () => play('egg cracks', at, { k: 0.7 + 0.15 * i }))); { let k = 0; for (const [a, to] of CUE.cracks) k = Math.max(k, mix(k, to, smooth(part(t, a, a + 0.35)))); S.crack(k); }
    once(CUE.cracks[0][0] + 0.3, 'say', () => sounds.say?.('its hatching', { at: () => partner.pos })); once(CUE.born, 'born', born);
    // the first piece: pushed, pushed, and it goes
    if (t > CUE.push && t < CUE.hole) S.first(0.5 - 0.5 * Math.cos(part(t, CUE.push, CUE.hole) * Math.PI * 3)); once(CUE.hole, 'hole', () => { S.burst(scene, S.tops[0], tray(J.b), 1.2); play('egg cracks', at, { k: 1 }); });
    S.tops.slice(1).forEach((p, i, A) => once(CUE.burst + (i / A.length) * 0.7, 'top' + i, () => { S.burst(scene, p, tray(J.b)); if (i % 3 === 0) play('egg cracks', at, { k: 0.9 }); })); S.step(dt);
    if (J.q) body(dt, t); if (stage === 'done') end();
  }
  // where it is, how it lies, how big it is, moment by moment
  function body(dt, t) {
    const { q, at, b } = J, B = isle.bodies.get(J.id)?.body, lie = len('LieDown'), out = smooth(part(t, CUE.burst + 0.1, CUE.burst + 1.5)), size = mix(J.s0, J.s1, smooth(part(t, CUE.burst, CUE.burst + 2.6))) * (t < CUE.hole - 0.05 ? 0.03 : 1); /* (nothing of it may come through a whole shell) */ babies.size(J.id, size); J.long = babies.hatchLong(J.kind) * size; const low = J.long * E1(J.kind);
    if (t < CUE.lift) {
      // (in the shell: its snout goes to the hole, out of it, back a little, out again; the rest of it stays behind the shell)
      const m = B && isle.taming.mouth.at(B); if (m && J.was && Math.abs(J.was / size - 1) < 0.5) J.off.lerp(W.set(m[0] - B.o.position.x, m[1] - B.o.position.y, m[2] - B.o.position.z).divideScalar(J.was), 1 - Math.exp(-dt * 8)); J.was = size; const sn = smooth(part(t, CUE.snout, CUE.snout + 0.7)), nod = 0.012 * Math.sin((t - CUE.snout) * 5.2) * sn, hole = J.S.hole(V), dir = W.copy(hole).sub(at).normalize(), reach = mix(-0.055, 0.03, sn) * (J.E.wide / 0.16) + nod; hole.addScaledVector(dir, reach);
      const x1 = hole.x - J.off.x * size, y1 = hole.y - J.off.y * size, z1 = hole.z - J.off.z * size, y2 = b.y + R.high + R.rim - 0.035 - low * 0.05; q.x = mix(x1, at.x, out); q.y = mix(y1, y2, out); q.z = mix(z1, at.z, out); q.h = J.yaw;
      // (curled; then up on its elbows, looking about)
      const c = len('Curl'); q.play = out < 1 ? { clip: 'LieDown', t: lie * 0.96, k: Math.max(0.001, out), from: { clip: 'Curl', t: c * 0.5 + 0.1 * Math.sin(t * 2.1) } } : { clip: 'LieDown', t: lie * (0.93 + 0.05 * Math.sin(t * 1.7)), k: 1 }; q.off = true; return;
    }
    // your arms: under it, up to your chest, down to the ground before you
    const f = I.front(b), chest = L.chest(new THREE.Vector3(), 0.34, 1.12), sx = Math.cos(f.heading), sz = -Math.sin(f.heading), ground = W.set(me.pos.x + Math.sin(me.heading) * 0.36, 0, me.pos.z + Math.cos(me.heading) * 0.36); ground.y = isle.heightAt(ground.x, ground.z); const u1 = smooth(part(t, CUE.up, CUE.arms)), u2 = smooth(part(t, CUE.down, CUE.ground)), mid = low * 0.42;
    J.from ||= { x: q.x, y: q.y + mid, z: q.z }; const c = J.c ||= new THREE.Vector3(); c.set(mix(J.from.x, chest.x, u1), mix(J.from.y, chest.y, u1) + Math.sin(u1 * Math.PI) * 0.1, mix(J.from.z, chest.z, u1)); if (u2 > 0) { c.x = mix(chest.x, ground.x, u2); c.z = mix(chest.z, ground.z, u2); c.y = mix(chest.y, ground.y + mid + 0.01, u2); } J.carry = t < CUE.ground + 0.15;
    const held = t > CUE.up && t < CUE.ground, at2 = held ? L.mid(new THREE.Vector3()) : c, h = held ? smooth(Math.min(part(t, CUE.up, CUE.up + 0.3), 1 - part(t, CUE.ground - 0.3, CUE.ground))) : 0; const turnTo = Math.atan2(sx, sz); q.h = J.yaw + wrap(turnTo - J.yaw) * smooth(part(t, CUE.up + 0.2, CUE.arms)); q.x = mix(c.x, at2.x, h); q.y = mix(c.y, at2.y, h) - mid; q.z = mix(c.z, at2.z, h);
    if (t < CUE.ground) { q.play = { clip: 'LieDown', t: lie * (0.93 + 0.04 * Math.sin(t * 1.9)), k: 1 }; q.off = true; return; }
    // on the ground: it tries its legs (half up, down again, up), and shakes itself
    q.off = false; q.y = undefined; const [, ups] = CUE.legs.reduce(([a, v], [b2, w2]) => (t >= b2 ? [b2, w2] : [a, v]), [0, 1]), next = CUE.legs.find(([b2]) => b2 > t), prev = [...CUE.legs].reverse().find(([b2]) => b2 <= t) || [CUE.ground, 1], v = next ? mix(prev[1], next[1], smooth(part(t, prev[0], next[0]))) : ups; const shake = part(t, CUE.shake, CUE.shake + 1.5); babies.wet(J.id, mix(1, 0.55, shake));
    if (shake > 0 && shake < 1) q.play = { clip: 'Shake', t: len('Shake') * shake, k: smooth(Math.min(shake * 6, (1 - shake) * 6, 1)) }; else if (v > 0.02) q.play = { clip: 'LieDown', t: lie * 0.96 * v, k: next || v > 0.3 ? 1 : v / 0.3 }; else q.play = null; q.look = { x: me.pos.x, y: me.pos.y + 1.5, z: me.pos.z };
  }
  const E1 = (kind) => babies.lies(kind);
  function end() { const j = J; J = null; old.push({ S: j.S, b: j.b, t: 0 }); babies.free(j.id); done(j.id); }

  // ── how it is seen ── close by your shoulder while it is in the shell; from the side as you lift it down; then your own eyes' place again
  const eye = new THREE.Vector3(), to = new THREE.Vector3(), from = new THREE.Quaternion(), M = new THREE.Matrix4();
  function film(dt) {
    const on = J && !J.wait && J.t < CUE.end - 1.4; cam = clamp(cam + (on ? dt : -dt) / 1.4); if (cam <= 0 || !(J || eye.lengthSq())) return; if (J) {
      const f = I.front(J.b), sx = Math.cos(f.heading), sz = -Math.sin(f.heading), w = smooth(part(J.t, CUE.lift - 0.4, CUE.arms - 0.3)), tall = camera.aspect < 1 ? 1.35 : 1; if (view.own) { eye.set(mix(J.at.x + (me.pos.x - J.at.x) * 0.72, me.pos.x, w), mix(J.at.y + 0.42, me.pos.y + 1.6, w), mix(J.at.z + (me.pos.z - J.at.z) * 0.72, me.pos.z, w)); to.copy(J.at); if (J.q && w > 0) to.lerp(V.set(J.q.x, (J.q.y ?? isle.heightAt(J.q.x, J.q.z)) + 0.1, J.q.z), w); }
      else { const near = 0.62 * tall, far = 1.75 * tall; eye.set(J.at.x + (me.pos.x - J.at.x) * mix(0.62, 0.5, w) - sx * mix(near * 0.75, far, w), mix(J.at.y + 0.36 * tall, me.pos.y + 1.15, w), J.at.z + (me.pos.z - J.at.z) * mix(0.62, 0.5, w) - sz * mix(near * 0.75, far, w)); to.copy(J.at); to.y += 0.02; if (J.q && w > 0) { const y = J.q.y ?? isle.heightAt(J.q.x, J.q.z); to.lerp(V.set(mix(J.q.x, me.pos.x, 0.3), mix(y + 0.12, me.pos.y + 0.85, 0.45), mix(J.q.z, me.pos.z, 0.3)), w); } }
    }
    const k = smooth(cam); camera.updateMatrixWorld(); V.copy(camera.position).lerp(eye, k); from.copy(camera.quaternion); M.lookAt(V, to, Y); Q.setFromRotationMatrix(M); camera.position.copy(V); camera.quaternion.copy(from).slerp(Q, k); camera.updateMatrixWorld();
  }
  return {
    ready, begin, step, get on() { return !!J; }, get b() { return J && J.b; }, get job() { return J; }, get t() { return J ? J.t : 0; }, get stage() { return J ? stageOf(J.t) : ''; }, get held() { return !!J && J.t >= CUE.burst; }, get id() { return J ? J.id : 0; }, wait(on) { if (J) J.wait = on; },
    hatched(e) { if (J && String(e.token) === J.token) { hatched(e.id); return true; } return false; },
    // (your hands, before you are walked: under it from the moment you reach for it)
    hands(dt) { if (!J || !J.q || J.t < CUE.lift) return false; const low = J.long * E1(J.kind), reach = smooth(part(J.t, CUE.lift, CUE.up)), chest = L.chest(W, 0.34, 1.0), c = J.c && J.from ? J.c : V.set(J.q.x, J.q.y + low * 0.42, J.q.z); if (J.t > CUE.ground + 0.2) { L.off(dt); return true; } const p = J.t < CUE.up ? { x: mix(chest.x, c.x, reach), y: mix(chest.y, c.y, reach), z: mix(chest.z, c.z, reach) } : c; L.to(dt, p, { wide: Math.max(0.16, J.long * 0.36), thick: low * 0.3, look: V.set(J.q.x, (J.q.y ?? c.y) + low * 0.7, J.q.z) }); return true; },
    look: () => (J ? (J.q && J.t > CUE.burst ? W.set(J.q.x, (J.q.y ?? isle.heightAt(J.q.x, J.q.z)) + 0.12, J.q.z) : J.at) : null),
  };
}
