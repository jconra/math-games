// THE CAMPFIRE (defence.js joins it; its numbers rules_defence.js `fire`): a ring of field stones and logs whose insides glow (shared/fire/fire.js), before there is any power. It lights the ground, the wall and
// whoever stands by it (labs/dino/lamps.js), hunters keep out of its light, two logs burn the night through, food on a stick over it feeds you twice as much, and in the evening your partner sits down at it.
//   makeCampfire(D) -> { step(dt), mate(dt), fires(): those that burn }          D: defence.js's { G, S, lamps, dark(), hours }
import * as THREE from 'three';
import { Maker, T, CELL as C, modelOf } from '../../labs/holo-ui/items.js?v=6';
import { ITEMS } from '../../labs/holo-ui/logic.js?v=9';
import { makeFire } from '../../shared/fire/fire.js';
import { real, worn } from './kinds.js?v=6';
import { FIRES } from './quality.js?v=20';
import { makeSmoke } from './works.js?v=19';
import { DEFENCE } from './rules_defence.js?v=4';
import { BUILDINGS } from './rules_things.js?v=10';
import { free } from './free.js?v=2';
import { UNIT } from '../../labs/holo-ui/unit.js?v=1';

const F = DEFENCE.fire, V = new THREE.Vector3(), TAU = Math.PI * 2, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// (the kinds' one material in another tone: a copy of it keeps the way it reads its picture)
const tinted = (c) => { const w = worn('wood'), m = w.clone(); m.onBeforeCompile = w.onBeforeCompile; m.color.set(c); return m; }; let sooty = null;
export const RING = 0.52;
// what of what you carry goes over the fire, the best first: raw meat, then berries. -> [id, how many] or null
export const toRoast = (have, R = F.roast) => { for (const id of Object.keys(ITEMS)) if (ITEMS[id].use === 'food' && id !== 'berries' && !/^dried/.test(id) && have(id) > 0) return [id, 1]; const n = Math.min(R.berries, have('berries')); return n > 0 ? ['berries', n] : null; };
export const feeds = (id, n, R = F.roast) => Math.round((ITEMS[id].gives || 5) * n * R.times);
// what one press at it does now: 'light' | 'wood' | 'roast' | 'needs' (a log, and there is none) | 'burns' (nothing to do). d: its own { w: hours of wood, on }
export function doing(d, { wood = 0, food = null, hungry = true } = {}) { const w = d.w || 0; if (!d.on) return w > 0 ? 'light' : wood ? 'wood' : 'needs'; if (w < F.low && wood) return 'wood'; if (food && hungry) return 'roast'; if (w <= F.most - F.log && wood) return 'wood'; return 'burns'; }

// the logs still in it: what a fire taken down gives back of its wood, whatever it was built with
export const logsIn = (d) => Math.floor((d.w || 0) / F.log);

// a stone off a field: round where it has rolled, with a flat or two, no edge sharp
const BALL = new THREE.IcosahedronGeometry(1, 2).attributes.position;
function fieldStone(m, r, seed, sq) {
  let q = (seed * 7919 + 13) % 2147483647; const rnd = () => ((q = (q * 16807) % 2147483647) / 2147483647), W = Array.from({ length: 5 }, () => [new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), 0.72 + 0.2 * rnd()]), S = new THREE.Vector3(...sq), e = 0.02;
  const at = (v) => { const u = v.clone().normalize(); let k = 1 + 0.05 * Math.sin(u.x * 4 + seed) + 0.05 * Math.sin(u.z * 5 + seed * 2); for (const [n, d] of W) { const c = u.dot(n); if (c * k > d) k += (d / c - k) * 0.8; } return u.multiplyScalar(k * r).multiply(S); };
  const nor = (v) => { const u = v.clone().normalize(), a = new THREE.Vector3(Math.abs(u.y) > 0.9 ? 1 : 0, Math.abs(u.y) > 0.9 ? 0 : 1, 0).cross(u).normalize(), b = u.clone().cross(a), p = at(u); return at(u.clone().addScaledVector(a, e)).sub(p).cross(at(u.clone().addScaledVector(b, e)).sub(p)).normalize(); };
  for (let i = 0; i < BALL.count; i += 3) { const V3 = [0, 1, 2].map((j) => new THREE.Vector3().fromBufferAttribute(BALL, i + j)); m.tri(V3.map(at), V3.map((v) => [0.5 + 0.42 * v.x, 0.5 + 0.42 * (Math.abs(v.y) > 0.6 ? v.z : v.y)]), C.stone, [0, 0, 0], V3.map(nor)); }
}

export function makeCampfire(D) {
  const { G, S, lamps } = D, { isle, carry, camera, me, partner, sounds } = G, all = () => S.all('fire'), at0 = (b) => [b.x, b.z]; let sits = null;
  const model = (foot) => {
    const m = new Maker(), n = 9, s = foot.seed; let r = s; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647);
    // nine stones round it, none like the next, each settled a little into the ground as it lies there
    for (let i = 0; i < n; i++) { const a = (i + (rnd() - 0.5) * 0.3) / n * TAU, k = 0.125 + 0.05 * rnd(), x = Math.sin(a) * RING, z = Math.cos(a) * RING; m.at(T(x, foot.ground(x, z) + k * 0.42, z, rnd() * 0.5, a + rnd(), rnd() * 0.5)); fieldStone(m, k, s * 7 + i, [1.25, 0.82, 0.98]); m.end(); }
    const o = real(m); o.material = sooty ||= tinted('#6e6252'); return o;
  };
  function begins(b, obj) {
    const d = b.data; if (d.w == null) { d.w = F.laid; d.on = 0; } const f = b.fire = makeFire({ width: 0.72, logs: 5, lay: 'tent', lean: 30, thick: 1.15, hot: 1.15, flames: 1.4, blaze: 2.6, sparks: 0.9, quality: FIRES.value, state: d.on ? 'burning' : 'cold', seed: b.obj ? 3 + (+b.id.slice(1) || 1) : 3, patch: false }); f.group.position.y = 0.02; const s = b.smoke = makeSmoke({ n: 44, high: 4.6, wide: 0.42, secs: 8, thick: 1.15, lit: 0.3, big: 1.7 }); s.group.position.y = 0.55; obj.add(f.group, s.group); b.k = d.on ? 1 : 0; b.lit = !!d.on; b.t = Math.random() * 9;
  }
  const px = () => G.carry.A.H * UNIT.k / Math.tan(camera.fov * Math.PI / 360) / 2;
  const crackle = (b) => sounds.keep?.(b.id + 'fire', 'campfire burns', { at: b.to(0, 0.3, 0), k: b.k });
  function step1(b, dt) {
    const d = b.data; b.t += dt; if (d.on) { d.w -= D.hours; if (d.w <= 0) { d.w = 0; d.on = 0; S.saved(); } } if (!!d.on !== b.lit) { b.lit = !!d.on; if (b.lit) b.fire.set('burning', { catch: 5 }); else b.fire.douse(); }
    b.k = clamp(b.k + (d.on ? dt / 4 : -dt / 18)); b.fire.update(camera); b.smoke?.step(dt, (d.on ? 0.3 + 0.7 * b.k : b.k * 0.6) * (FIRES.step ? 1 : 0.5), 1.15 - 0.75 * D.dark(), px()); if (b.k > 0.01) crackle(b);
    // its light: never quite still; less of it the less wood is left (and by day the sun outdoes it)
    const L = F.light, t = b.t, flick = 1 + 0.07 * Math.sin(t * 9.1) + 0.06 * Math.sin(t * 5.3 + 1) + 0.05 * Math.sin(t * 14.7 + 2), k = b.k * flick * (0.72 + 0.28 * clamp((d.w || 0) / F.low)) * (0.12 + 0.88 * D.dark());
    if (b.k > 0.01) { b.to(0, L.up, 0, V); const q = lamps.put(b.id, { x: V.x, y: V.y, z: V.z, reach: L.reach, power: L.power, colour: L.colour, skip: 0.75 }); q.k = k; isle.weather?.lamp?.(b.id, { x: V.x, y: V.y + 0.6, z: V.z, reach: 5, colour: { r: 1.1 * k, g: 0.5 * k, b: 0.16 * k } }); } else if (lamps.all.has(b.id)) { lamps.take(b.id); isle.weather?.lamp?.(b.id, null); }
    if (d.on && b.k > 0.3 && b.minds == null && isle.minds) b.minds = isle.minds.add({ x: b.x, z: b.z, r: F.keeps, kind: 'fire' }); else if (!d.on && b.minds != null) { isle.minds.remove(b.minds); b.minds = null; }
    if (b.roast) roasts(b, dt); else if (d.roast) { if (ITEMS[d.roast[0]]?.use === 'food') roast(b, d.roast, true); else delete d.roast; }
  }
  // food over it: on a green stick set in between two stones, turning; done, it goes up to you and is eaten
  // (it is written down in the fire's own data as it is paid for: a page shut meanwhile has it there again)
  function roast(b, [id, n], again = false) {
    const L = again ? [] : S.spend({ [id]: n }, at0(b)); if (!L) return; b.data.roast = [id, n]; const g = new THREE.Group(), a = Math.atan2(me.pos.x - b.x, me.pos.z - b.z) - (b.obj.rotation.y || 0), m = new Maker(); m.tube([new THREE.Vector3(0, 0.05, 0.62), new THREE.Vector3(0, 0.32, 0.3), new THREE.Vector3(0, 0.46, 0.0), new THREE.Vector3(0, 0.49, -0.12)], (t) => 0.014 - 0.006 * t, 6, C.bark, { v: 4, eu: 2 }); g.add(real(m)); g.rotation.y = a;
    const food = new THREE.Mesh(modelOf(id), tinted('#b4bccb')); food.scale.setScalar(id === 'berries' ? 0.2 : 0.3); food.position.set(0, 0.48, -0.03); food.castShadow = true; g.add(food); g.visible = false; b.obj.add(g); b.roast = { t: 0, id, n, g, food, on: false }; const hung = () => { if (b.roast) { b.roast.on = true; g.visible = true; } }; if (again) hung(); else { S.fly(L, () => b.to(0, 0.48, 0), { done: hung }); S.saved(); }
  }
  function roasts(b, dt) {
    const r = b.roast; if (!r.on) return; r.t += dt; r.food.rotation.y += dt * 0.9; const k = clamp(r.t / F.roast.secs); r.food.material.color.setRGB(0.71 - 0.3 * k, 0.74 - 0.42 * k, 0.8 - 0.55 * k); if (k < 1) return; const n = feeds(r.id, r.n), at = b.to(0, 0.5, 0); drop(b); delete b.data.roast;
    const near = Math.hypot(me.pos.x - b.x, me.pos.z - b.z) < 6; if (near) { const v = carry.vital; v.food = Math.min(100, v.food + n); S.fly([{ id: r.id, n: 1, from: at }], () => me.pos.clone().setY(me.pos.y + 1.45), { done: () => { carry.word('Food ' + Math.round(v.food)); carry.A.changed(); sounds.play('eat', {}); } }); S.saved(); G.saved(); } else S.give(r.id, r.n, [at.toArray()], at0(b));
  }
  const drop = (b) => { const r = b.roast; if (!r) return; b.roast = null; r.g.removeFromParent(); r.g.traverse((o) => { if (o.isMesh && o !== r.food && !o.geometry.userData.kept) o.geometry.dispose(); }); r.food.material.dispose(); };
  const now = (b) => { const at = at0(b); return doing(b.data, { wood: S.stores.have('wood', at), food: toRoast((id) => S.stores.have(id, at)), hungry: carry.vital.food < 95 }); };
  S.kind('fire', { tall: 0.35, round: true, seat: 'middle', model, at: begins, step: step1,
    sign(b, Q) {
      if (b.roast) { Q.text = 'It is roasting'; Q.dull = true; return; } const w = now(b), f = toRoast((id) => S.stores.have(id, at0(b))); if (w === 'light') Q.text = 'Light the fire'; else if (w === 'wood') Q.text = b.data.on ? 'Put a log on' : 'Lay a log'; else if (w === 'roast') Q.text = 'Roast ' + (f[0] === 'berries' ? 'the berries' : 'the ' + ITEMS[f[0]].name.toLowerCase()); else if (w === 'needs') { Q.text = 'Campfire\nneeds a log'; Q.dull = true; } else { Q.text = 'Campfire\nburns ' + (b.data.w >= 11 ? 'all night' : 'for ' + many2(Math.max(1, Math.round(b.data.w)))); Q.dull = true; }
    },
    use(b) {
      if (b.roast) return; const w = now(b), d = b.data; if (w === 'light') { d.on = 1; sounds.play('stone laid', { at: b.to(0, 0.2, 0) }); S.saved(); } else if (w === 'wood') { const L = S.spend({ wood: 1 }, at0(b)); if (L) { d.w = Math.min(F.most, (d.w || 0) + F.log); S.fly(L, () => b.to(0, 0.2, 0), { done: () => sounds.play('log set', { at: b.to(0, 0.2, 0) }) }); S.saved(); } } else if (w === 'roast') roast(b, toRoast((id) => S.stores.have(id, at0(b))));
    },
    gone(b) { b.fire?.dispose(); b.smoke?.dispose(); drop(b); lamps.take(b.id); isle.weather?.lamp?.(b.id, null); if (b.minds != null) isle.minds.remove(b.minds); b.minds = null; }, empty: (b) => (b.roast ? 'Something is roasting on it' : { wood: logsIn(b.data) - BUILDINGS.fire.of.wood }) });
  const many2 = (n) => `${n} more ${n === 1 ? 'hour' : 'hours'}`;

  // ── the evening ── your partner sits down at the fire while you are near it and nothing else is asked of them: on the side where they see you and the fire
  const evening = () => { const h = isle.sunHour ?? isle.hour ?? 12; /* (the light's: on Friendly it is day all night) */ return h > F.sits.from && h < F.sits.to; }, calm = () => !free(isle, isle.hunters?.(me.pos.x, me.pos.z, 45)).length;
  const bed = { hips: new THREE.Vector3(), feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), out: 0.3, ahead: new THREE.Vector3() }, hands = [new THREE.Vector3(), new THREE.Vector3()];
  function up() { if (!sits) return; partner.moves.bed = null; partner.moves.hold = null; partner.low = 0; sits = null; }
  let ask = 0; function mate(dt) {
    if (sits) sits.asked = true; else { if ((ask -= dt) > 0) return null; ask = 0.6; if (!evening() || me.speed > 0.6 || !calm()) return null; const b = all().find((q) => q.data.on && Math.hypot(q.x - me.pos.x, q.z - me.pos.z) < F.sits.near); if (!b) return null; const my = Math.atan2(me.pos.x - b.x, me.pos.z - b.z), r = F.sits.seat; let best = null, bd = 1e9; for (let i = 0; i < 12; i++) { const a = my + i / 12 * TAU, x = b.x + Math.sin(a) * r, z = b.z + Math.cos(a) * r, off = Math.abs(wrap(a - my)); if (off < 0.7 || G.ways.near(x, z).some((s) => Math.hypot(s.x - x, s.z - z) < (s.r || 0) + (s.half || 0) + 0.3 && Math.hypot(s.x - b.x, s.z - b.z) > 0.1)) continue; const d = Math.hypot(x - partner.pos.x, z - partner.pos.z) + Math.abs(off - 1.5) * 0.8; if (d < bd) { bd = d; best = [x, z]; } } if (!best) return null; sits = { b, at: best, k: 0, t: 0 }; }
    sits.asked = true; const { b, at } = sits, far = Math.hypot(b.x - me.pos.x, b.z - me.pos.z) > F.sits.near + 3; sits.t += dt; if (!b.data.on || far || !evening() || !calm() || !S.recs.has(b.id)) sits.leave = true;
    const face = Math.atan2(b.x - at[0], b.z - at[1]), d = Math.hypot(at[0] - partner.pos.x, at[1] - partner.pos.z), there = d < 0.12 || sits.k > 0; if (sits.leave && sits.k <= 0) { up(); return null; } if (!there) { if (sits.t > 25) { up(); ask = 20; return null; } return { to: at, v: Math.min(1.5, 0.35 + d * 1.2), face: null, look: null }; }
    sits.k = clamp(sits.k + (sits.leave ? -dt / 1.1 : Math.abs(wrap(face - partner.heading)) < 0.25 ? dt / 1.6 : 0)); pose(face, ss(sits.k)); if (!sits.said && sits.k >= 1) { sits.said = true; sounds.say?.('sigh', { at: G.people.headOf(partner, new THREE.Vector3()) }); }
    return { to: null, v: 0, face, look: sits.t % 14 < 5 ? me.pos.clone().setY(me.pos.y + 1.4) : b.to(0, 0.3, 0) };
  }
  // (on the ground, knees up, hands round them)
  function pose(h, k) {
    const M = partner.moves; if (k <= 0) { M.bed = null; M.hold = null; partner.low = 0; return; } const s = Math.sin(h), c = Math.cos(h), g = partner.pos.y, put = (v, side, on, y) => v.set(partner.pos.x + s * on + c * side, g + y, partner.pos.z + c * on - s * side), breath = 0.006 * Math.sin(sits.t * 1.3);
    put(bed.hips, 0, -0.16 * k, 0.9 + (0.15 - 0.9) * k + breath); put(bed.feet[0], 0.13, 0.42 * k, 0.085); put(bed.feet[1], -0.12, 0.36 * k, 0.085); bed.pole.set(s, 0.35, c); bed.ahead.set(s, 0, c); put(hands[0], 0.09, 0.3, 0.42); put(hands[1], -0.09, 0.27, 0.4);
    M.bed = { crouch: true, k: ss(k * 1.4), footK: 1, lean: 0.12 * k, roll: 0, hips: bed.hips, feet: bed.feet, pole: bed.pole, out: 0.1, ahead: bed.ahead, legs: ss(k * 1.4), hands: [null, null], arms: 0 }; partner.low = k; HOLD.share[0] = HOLD.share[1] = ss((k - 0.6) / 0.4); for (const i of [0, 1]) { HOLD.hands[i].copy(hands[i]); HOLD.palms[i].set(i ? 0.6 * c : -0.6 * c, -0.5, i ? -0.6 * s : 0.6 * s).normalize(); HOLD.fingers[i].set(i ? 1 * c + s * 0.4 : -1 * c + s * 0.4, -0.1, i ? -s + c * 0.4 : s + c * 0.4).normalize(); } M.hold = HOLD.share[0] > 0 ? HOLD : null;
  }
  const HOLD = { hands: [new THREE.Vector3(), new THREE.Vector3()], palms: [new THREE.Vector3(), new THREE.Vector3()], fingers: [new THREE.Vector3(), new THREE.Vector3()], share: [0, 0] };
  // (called away in the middle of it by something else: on their feet)
  // (dusk, and no fire burns: your partner says so, once an evening, if there is one laid here or the wood for one is to hand)
  let hint = 2, saidOn = null; const dusk = () => { const h = isle.hour ?? 12, day = G.carry.needs?.day ?? 0; if (h < 18.3 || h > 21.5 || saidOn === day || G.scare?.() === 'friendly' || Math.hypot(me.pos.x - G.lab.x, me.pos.z - G.lab.z) > 45 || carry.open || all().some((b) => b.data.on)) return; if (!all().length && S.stores.have('wood', [me.pos.x, me.pos.z]) < BUILDINGS.fire.of.wood) return; if (sounds.say?.('lets light a fire', { at: () => G.people.headOf(partner, new THREE.Vector3()) })) saidOn = day; };
  return { mate, step(dt) { if (sits && !sits.asked) up(); else if (sits) sits.asked = false; if ((hint -= dt) <= 0) { hint = 4; dusk(); } }, fires: () => all().filter((b) => b.data.on), get sits() { return sits; }, up };
}
