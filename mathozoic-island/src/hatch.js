// THE HATCHING: an egg that is ready rocks and cheeps in the incubator until you come. Then: it rocks, and turns a little at each push; a crack runs out from one place, and on; a piece is pushed out and falls, then the others of the top half, a few at
// each push, and there it lies in the lower half, curled up in a ball as it was in the egg, wet, and breathes. Its head comes up out of the ball, and it looks at you. So it stays till you pick it up; in your hands it uncurls, and is set down at your feet
// standing; it wobbles, shakes itself, and is yours. The body is the island's own from its first moment (labs/dino/nests.js hatch, taming.js lead) and its own size all through: it fits in its egg curled up (curl.js), so nothing has to be hidden or grown.
//   const H = makeHatch(G, { I, L, babies, done(id) })      I: incubator.js; L: lift.js; babies: babies.js
//   H.ready(b, dt)    each frame, an egg whose days are over: it rocks by itself      H.begin(b)   you stand at it: it hatches      H.on, H.t, H.stage, H.held (you cannot walk off now), H.wait(on): you went away: it waits for you; H.leave(): you were taken away from it when it was out
//   H.asks   it lies there and waits to be picked up      H.lift()   you do      H.over(v)   where its sign hangs
//   H.filmed  the eye is out there, not in your head      H.heading  the way you are to stand; H.side  the side that is kept open      H.step(dt)        after everybody has been moved      H.look()   what you look at      H.film(dt)  the camera's place, eased in and out
import * as THREE from 'three';
import { EGGS } from '../../labs/dino/eggkinds.js?v=2';
import { modelFor } from '../../labs/dino/models.js?v=4';
import { CURL, curlOn, inEgg, bellyOf } from './curl.js?v=1';
import { makeShell } from './shell.js?v=3';
import { CUE, WAITS, stageOf, rock, turned, falls, looks } from './rules_hatch.js?v=1';
import { ghost } from './light.js?v=4';
import { pickSide, closeBy, places, along, inHands, nearer, roundYou, VIEW } from './hatchview.js?v=4';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, part = (t, a, b) => clamp((t - a) / (b - a)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (its parts uncurl one after another as it lies in your hands: when each begins and is done, shares of CUE.uncurls)
const UNCURLS = { head: [0, 0.5], body: [0.15, 0.75], tail: [0.2, 1], legs: [0.35, 1] };
export function makeHatch(G, { I, L, babies, done }) {
  const { scene, isle, me, sounds, camera, partner, view } = G, V = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }); let J = null, cam = 0, token = 0; const old = [], calls = new Map(), O = {}, eye = new THREE.Vector3();
  // the egg as it lay, now in pieces: the very same place and turn. (its first piece goes on the side toward the eye, and high: from there it is looked into)
  function shell(b) {
    const e = I.eggOf(b), E = EGGS[e.kind], q = isle.nests.egg(e.kind), at = I.bowl(b, new THREE.Vector3()), you = wrap(I.front(b).heading + Math.PI), ahead = I.ahead(b), shapes = G.ways.near(b.x, b.z), P = pickSide({ yaw: you, front: I.front(b), shapes, own: { x: b.x, z: b.z, r: 0.8 }, ahead }), tall = camera.aspect < 1 ? 1.35 : 1, { yaw, eyes } = closeBy({ at: at.toArray(), ahead, you, side: P.side, shapes, tall, size: nearer(E) });
    // (its baby's face toward the eye; the egg lies along the baby's ball: it has that far to turn, a quarter at most, as it rocks)
    const c = CURL[modelFor(e.kind, 0, e.form || 0)], sees = eyes[0] + wrap(eyes[1] - eyes[0]) * 0.6, h = wrap(sees - c.seen * Math.PI / 180), roll0 = e.roll || 0, far = wrap(2 * (h + c.along * Math.PI / 180 - b.turn * Math.PI / 2 - roll0)) / 2, roll1 = roll0 + far;
    const q1 = I.lies(b, roll1, [0, 0], O).q.clone().invert(), up = Y.clone().applyQuaternion(q1), front = V.set(Math.sin(sees), 0.9, Math.cos(sees)).applyQuaternion(q1), S = makeShell(q.geometry, q.material, { long: E.long, wide: E.wide, up: up.toArray(), front: front.toArray() }); scene.add(S.group); I.showEgg(b, false);
    return { S, at, yaw: sees, h, roll0, roll1, E, e, you, P, eyes, tall, falls: falls(S.tops.length - 1) };
  }
  // ready, and nobody at it: now and then it rocks, and cheeps
  function ready(b, dt) {
    if (J && J.b === b) return; const o = I.bits(b), e = I.eggOf(b); if (!o || !o.egg) return; const c = calls.get(b) || { t: 0, next: 0 }; calls.set(b, c); c.t += dt; if (c.t > c.next + 1.3) { c.next = c.t + 1.2 + Math.random() * 2.2; c.said = false; } const u = clamp((c.t - c.next) / 1.2, 0, 1), k = c.t > c.next ? Math.sin(u * Math.PI) : 0; I.tip(b, [Math.sin(c.t * 21) * 0.075 * k, Math.sin(c.t * 17 + 1) * 0.06 * k]); if (k > 0 && !c.said) { c.said = true; if (Math.hypot(b.x - me.pos.x, b.z - me.pos.z) < 30) play('baby', o.egg.getWorldPosition(V), { k: 0.4 }); }
  }
  function begin(b) { if (J) return; calls.delete(b); const s = shell(b), e = s.e; J = { b, ...s, lands: (x, z, r) => I.lands(b, x, z, r, s.E.wide), t: 0, sat: 0, id: 0, wait: false, go: false, hits: new Set(), kind: e.kind, form: e.form, sex: e.sex ?? 1, token: e.token || `${e.kind}-${Date.now().toString(36)}-${++token}` }; e.token = J.token; }
  // (it comes out: the island makes it, and from then on it is where this says)
  function born() { const p = I.front(J.b); isle.nests.hatch({ token: J.token, kind: J.kind, form: J.form, sex: J.sex, x: mix(J.b.x, p.x, 0.8), z: mix(J.b.z, p.z, 0.8), heading: J.h, who: 0 }); }
  function hatched(id) { J.id = id; J.k = babies.first(J.kind); J.q = babies.hold(id, { x: J.at.x, y: J.at.y - 3, z: J.at.z /* (under the ground, till it has been seen curled up once: its body is made on the way) */, h: J.h, v: 0, off: true, mood: 'idle', play: { clip: 'Idle', t: 0, k: 1 }, curl: { k: 1, up: 0, to: eye, breath: 0 }, laid: null }, J.k); const q = J.q; const j = J; q.laid = (B) => { if (q.curl || B.curls) curlOn(B, q.curl); j.laid = true; }; babies.wet(id, 1); }
  const once = (at, k, f) => { if (J.t >= at && !J.hits.has(k)) { J.hits.add(k); f(); } }, bodyOf = () => isle.bodies.get(J.id)?.body, len = (clip) => bodyOf()?.M.clips[clip]?.duration || 2;

  function step(dt) {
    for (let i = old.length; i--;) { const o = old[i]; o.S.step(dt); if ((o.t += dt) > 40) { o.S.fade((o.t - 40) / 2); if (o.t > 42) { o.S.dispose(); I.showEgg(o.b, true); old.splice(i, 1); } } else if (I.eggOf(o.b)) o.t = Math.max(o.t, 40); }
    film(dt); if (!J) return; const { S, at, b } = J;
    // (you went away before it was out: it rests till you are back)
    if (J.wait && J.t < CUE.burst && J.t > 0.2) { S.step(dt); return; } { const to = J.t + dt; J.t = !J.laid && to > CUE.hole - 0.1 ? Math.max(J.t, CUE.hole - 0.1) : !J.go && to >= CUE.waits ? CUE.waits : to; } const t = J.t; if (t >= CUE.waits && !J.go) { J.sat += dt; if (J.sat > WAITS.most) J.go = true; }
    // it rocks, as something inside pushes; and turns
    I.lies(b, mix(J.roll0, J.roll1, turned(t)), rock(t), O); S.group.position.copy(O.at); S.group.quaternion.copy(O.q); at.copy(O.at);
    for (const [i, c] of CUE.cheeps.entries()) once(c, 'cheep' + i, () => play('baby', at, { k: c < CUE.hole ? 0.4 : 1 }));
    // the crack: three times it runs on
    CUE.cracks.forEach(([a, k], i) => once(a, 'crack' + i, () => play('egg cracks', at, { k: 0.7 + 0.15 * i }))); { let k = 0; for (const [a, to] of CUE.cracks) k = Math.max(k, mix(k, to, smooth(part(t, a, a + 0.35)))); S.crack(k); }
    once(CUE.cracks[0][0] + 0.3, 'say', () => sounds.say?.('its hatching', { at: () => partner.pos })); once(CUE.born, 'born', born);
    // the first piece: pushed, pushed, and it goes; then the others, some at each push
    if (t > CUE.push && t < CUE.hole) S.first(0.5 - 0.5 * Math.cos(part(t, CUE.push, CUE.hole) * Math.PI * 3)); once(CUE.hole, 'hole', () => { S.burst(scene, S.tops[0], (x, z) => I.under(b, x, z), J.lands); play('egg cracks', at, { k: 1 }); });
    J.falls.forEach((w, i) => once(w, 'top' + i, () => { S.burst(scene, S.tops[i + 1], (x, z) => I.under(b, x, z), J.lands); if (!i || w - J.falls[i - 1] > 0.5) play('egg cracks', at, { k: 0.9 }); })); S.step(dt);
    if (J.q) body(dt, t); if (stageOf(t) === 'done') end();
  }
  // where it is and how it lies, moment by moment
  function body(dt, t) {
    const { q, at } = J, B = bodyOf(), s = B ? B.s : 0.2, model = B?.M.name, c = q.curl, inside = J.off ||= {}, breath = Math.sin(t * 2.3 + J.sat * 2.3) * smooth(part(t, CUE.hole - 1, CUE.hole)); if (!B || !CURL[model] || !J.laid) return; const held = bellyOf(B.M); J.s = s; J.long = s * B.M.len;
    if (t < CUE.up) {
      // (in its shell, all of it, the middle of its ball in the middle of the egg; at each push its head stirs, and then it comes up)
      inEgg(model, s, q.h, inside); q.x = at.x - inside.x; q.y = at.y - inside.y; q.z = at.z - inside.z; let stir = 0; for (const [w, k] of CUE.rocks.slice(CUE.turns)) stir = Math.max(stir, 0.55 * k * Math.sin(part(t, w, w + 1) * Math.PI)); c.k = 1; c.up = Math.max(stir, smooth(part(t, CUE.head, CUE.head + 1.3)) * (J.go ? 1 : looks(J.sat))); c.breath = breath; J.from = { x: at.x, y: at.y, z: at.z }; J.up0 = c.up; return;
    }
    // in your hands: up to your chest, and there it uncurls; you turn to the open side, and down with it to the ground before you, on to its feet
    const chest = L.chest(new THREE.Vector3(), 0.34, 1.12), g = J.g || W.set(me.pos.x + Math.sin(me.heading) * VIEW.spot, 0, me.pos.z + Math.cos(me.heading) * VIEW.spot); g.y = isle.heightAt(g.x, g.z); const u1 = smooth(part(t, CUE.up, CUE.arms)), u2 = smooth(part(t, CUE.down, CUE.ground)), all = part(t, ...CUE.uncurls), out = (n) => smooth(part(all, ...UNCURLS[n])), k = out('body');
    const m = J.c ||= new THREE.Vector3(); m.set(mix(J.from.x, chest.x, u1), mix(J.from.y, chest.y, u1) + Math.sin(u1 * Math.PI) * 0.08, mix(J.from.z, chest.z, u1)); if (u2 > 0) m.set(mix(chest.x, g.x, u2), mix(chest.y, g.y + held.y * s, u2), mix(chest.z, g.z, u2)); J.thick = mix(J.E.wide * 0.42, held.deep * s, k);
    const by = t < CUE.ground ? smooth(Math.min(part(t, CUE.up, CUE.up + 0.3), 1 - part(t, CUE.ground - 0.6, CUE.ground))) : 0, p = by ? V.copy(m).lerp(L.mid(new THREE.Vector3()), by) : V.copy(m); (J.is ||= new THREE.Vector3()).copy(p);
    // (it faces you, half toward the eye; and on the ground it stands so that it can look at either)
    const [ex, ez] = J.P.dir, eyeAt = Math.atan2(ex, ez), toYou = me.heading + Math.PI, inArms = toYou + wrap(eyeAt - toYou) * 0.45, down = eyeAt + wrap(J.P.heading + Math.PI - eyeAt) * 0.42; q.h = J.h + wrap(inArms - J.h) * u1; q.h += wrap(down - q.h) * u2;
    const mid = CURL[model].mid, hx = mix(mid[0], held.x, k) * s, hy = mix(mid[1], held.y, k) * s, hz = mix(mid[2], held.z, k) * s, sn = Math.sin(q.h), cs = Math.cos(q.h);
    if (all < 1) q.curl = { k: { head: 1 - out('head'), body: 1 - k, legs: 1 - out('legs'), tail: 1 - out('tail') }, up: J.up0, to: eye, breath }; else q.curl = null; q.look = all > 0.5 ? { x: me.pos.x, y: me.pos.y + 1.55, z: me.pos.z } : null; J.idle = (J.idle || 0) + dt;
    if (t < CUE.ground) { q.x = p.x - hx * cs - hz * sn; q.y = p.y - hy; q.z = p.z + hx * sn - hz * cs; q.off = true; q.play = { clip: 'Idle', t: J.idle % len('Idle'), k: 1 }; return; }
    // on the ground, on its own feet: they give a little, twice, and hold; and it shakes itself
    if (!J.g) { J.g = g.clone(); J.stood = { x: q.x, z: q.z }; } const lie = len('LieDown'), next = CUE.legs.find(([a]) => a > t), prev = [...CUE.legs].reverse().find(([a]) => a <= t) || CUE.legs[0], v = next ? mix(prev[1], next[1], smooth(part(t, prev[0], next[0]))) : 0, shake = part(t, CUE.shake, CUE.shake + 1.5); q.off = false; q.y = undefined; q.x = J.stood.x; q.z = J.stood.z; babies.wet(J.id, mix(1, 0.55, shake)); once(CUE.shake, 'shakes', () => play('shakes itself', V.set(q.x, isle.heightAt(q.x, q.z) + 0.2, q.z)));
    if (shake > 0 && shake < 1) q.play = { clip: 'Shake', t: len('Shake') * shake, k: smooth(Math.min(shake * 6, (1 - shake) * 6, 1)) }; else q.play = v > 0.004 ? { clip: 'LieDown', t: lie * 0.96 * v, k: Math.min(1, v / 0.12) } : null; q.look = { x: me.pos.x, y: me.pos.y + 1.1, z: me.pos.z };
  }
  function end(far = false) { const j = J; J = null; old.push({ S: j.S, b: j.b, t: 0 }); if (j.q) j.q.curl = null; if (j.id) babies.free(j.id); done(j.id, far); }

  // ── how it is seen ── close by your shoulder while it is in the shell; from the side as you lift it down; then your own eyes' place again
  const to = new THREE.Vector3(), from = new THREE.Quaternion(), M = new THREE.Matrix4();
  function film(dt) {
    const on = J && !J.wait && J.t < CUE.end - 1.2; cam = clamp(cam + (on ? dt : -dt) / 1.4); if (cam <= 0 || !(J || eye.lengthSq())) return; if (J) {
      const f = I.front(J.b), A = places(J.P, { at: [J.at.x, J.at.y, J.at.z], ground: isle.heightAt(f.x, f.z), tall: J.tall, eyes: J.eyes, size: nearer(J.E) }), w = along(J.t, CUE); eye.set(...A[0].eye); to.set(...A[0].to); w.forEach((k, i) => { eye.lerp(V.set(...A[i + 1].eye), k); to.lerp(V.set(...A[i + 1].to), k); }); { const out = w[1] * (1 - w[1]) * 1.6; eye.x += J.P.s[0] * out; eye.z += J.P.s[1] * out; /* (wide of your arm as it goes) */ }
      if (J.is && w[2] < 1) { const q = inHands(J.P, { at: J.is.toArray(), long: J.long || 0.3, tall: J.tall }), k = smooth(part(J.t, CUE.round + 0.3, CUE.uncurls[0] + 0.6)) * (1 - w[2]); eye.lerp(V.set(...q.eye), k); to.lerp(V.set(...q.to), k); }
      if (J.q && J.g) to.lerp(V.set(J.q.x, J.g.y + (J.long || 0.4) * 0.26, J.q.z), w[2]);
    }
    const k = smooth(cam); camera.updateMatrixWorld(); if (view.own) V.copy(camera.position).lerp(eye, k); else V.fromArray(roundYou({ x: me.pos.x, z: me.pos.z, heading: J ? J.you : me.heading }, camera.position.toArray(), eye.toArray(), k)); from.copy(camera.quaternion); M.lookAt(V, to, Y); Q.setFromRotationMatrix(M); camera.position.copy(V); camera.quaternion.copy(from).slerp(Q, k); camera.updateMatrixWorld();
    // (through your own eyes there is nothing of you to be seen but your arms: from out here you are whole again)
    if (view.own) { V.set(me.pos.x, me.drawnY + 1.5, me.pos.z); view.body = clamp((camera.position.distanceTo(V) - 0.4) / 0.22); ghost(me.c, view.body); }
  }
  return {
    ready, begin, step, get on() { return !!J; }, get b() { return J && J.b; }, get job() { return J; }, get t() { return J ? J.t : 0; }, get stage() { return J ? stageOf(J.t) : ''; }, get held() { return !!J && J.t >= CUE.burst; }, get id() { return J ? J.id : 0; }, wait(on) { if (J) J.wait = on; }, leave() { if (J) end(true); },
    get asks() { return !!J && J.t >= CUE.waits && !J.go; }, lift() { if (J && J.t >= CUE.waits) J.go = true; }, over(v) { return J ? v.set(J.at.x, J.at.y + J.E.wide * 0.8, J.at.z) : null; },
    hatched(e) { if (J && String(e.token) === J.token) { hatched(e.id); return true; } return false; },
    // (your hands, before you are walked: under it from the moment you reach for it)
    hands(dt) {
      if (!J || !J.q || J.t <= CUE.lift) return false; const t = J.t; if (t > CUE.shake - 0.4) { L.off(dt); return true; } const wide = Math.max(0.15, J.E.long * 0.72), thick = J.thick ?? J.E.wide * 0.42;
      // (down there with it, both hands open beside it, while it finds its feet)
      if (J.g) { const u = smooth(part(t, CUE.ground, CUE.ground + 0.7)), sx = Math.sin(me.heading), sz = Math.cos(me.heading), h = (J.c.y - J.g.y); L.to(dt, V.set(J.g.x - sx * 0.12 * u, J.g.y + mix(h, Math.max(0.06, h * 0.7), u), J.g.z - sz * 0.12 * u), { wide: mix(wide, Math.max(0.34, (J.long || 0.4) * 0.6), u), thick: mix(thick, 0.02, u), look: W.set(J.g.x, J.g.y + h, J.g.z) }); return true; }
      const reach = smooth(part(t, CUE.lift, CUE.up)), chest = L.chest(W, 0.34, 1.0), c = J.c || J.at, p = t < CUE.up ? { x: mix(chest.x, c.x, reach), y: mix(chest.y, c.y, reach), z: mix(chest.z, c.z, reach) } : c; L.to(dt, p, { wide, thick, look: V.copy(c) }); return true;
    },
    // which way you are to look: at the incubator, and from when it lies at your chest, to the open side; and that side (your partner stands on the other)
    get filmed() { return cam > 0.12; }, get heading() { return J ? (J.t > CUE.round ? J.P.heading : wrap(J.you + Math.PI)) : null; }, get side() { return J ? J.P.side : 0; },
    look: () => (J ? (J.c && J.t > CUE.up ? W.copy(J.c).setY(J.c.y + 0.08) : J.at) : null),
  };
}
