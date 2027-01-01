// YOUR BABIES: every animal that hatched with you, till it has grown. The page walks each at your heels (heel.js, labs/dino/taming.js lead): beside you, off for a look and after you with little runs, never through anybody's legs, into
// the lab with you, lying down against you when you stand long; to you at a run when something that hunts is near. You crouch to feed it from your hand and to stroke it; one that eats meat has it tossed to it, and runs for it (toss.js). Its growing is the simulation's own, by its food; the page only
// makes a newborn small enough to have been in its egg, and lets it out to its true size over its first day. Grown past a baby's size it goes with you as any animal of yours does (tame.js).
//   const B = makeBabies(G, { S, L, home() })      S: tame.js's; L: lift.js's
//   B.hold(id, q, size)  hatch.js has it: it is where q says      B.size(id, k)      B.wet(id, k)      B.free(id)  at your heels from now on      B.list      B.get(id)      B.first(kind)   how small it is as it hatches, a share of the island's own
//   B.feed(id), B.toss(id), B.stroke(id), B.wants(r): 'berries', 'meat' or '' (it is not hungry), B.job, B.before(dt, o, push), B.hands(dt), B.step(dt), B.plain()
import * as THREE from 'three';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=9';
import { pounds } from '../../labs/dino/feedsum.js?v=4';
import { EGGS } from '../../labs/dino/eggkinds.js?v=2';
import { makeHeel, atLab, doorSpot } from './heel.js?v=4';
import { makeTread } from './tread.js?v=1';
import { askBaby } from './eggsum.js?v=4';
import { TOSS, swing, landsAt, inAir, dropped, bites, spread } from './toss.js?v=1';
import { lookOf } from './hunter.js?v=14';
import { makeCoat } from './coat.js?v=3';
import { makeAges } from './hatchery.js?v=2';
import { BABY, SIZES } from './rules_eggs.js?v=4';
import { calm } from './free.js?v=2';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 };
export const isBaby = (m) => !!m && /Baby$/.test(m.model || 'Baby');
export function makeBabies(G, { S, L, had = {}, last = {} }) {
  const { isle, me, partner, camera, carry, gather, sounds, ways, view, input, scene } = G, T = isle.tame, ask = gather.ask, K = new Map(), V = new THREE.Vector3(), W = new THREE.Vector3(), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }), ages = makeAges(had), trail = []; let J = null, looked = 0, afraid = false, spoke = 0;
  /* (small enough for its egg: by its own body once that is made, for no two of a kind are the same size, and a Coelophysis is longer than a Deinonychus; till then by its kind) */ const first = (kind, r) => Math.min(1, EGGS[kind].born / (r?.full || SIZES[kind].long)), small = (r, k) => { r.k = k; T.small(r.id, k); }, mouthOf = (id) => S.mouthOf(id), berries = () => count(carry.inv, 'berries');
  function start(id, q) { const card = T.of(id), kind = card?.kind || q.kind, egg = String(card?.egg ?? ''), had1 = ages.of(egg), r = { id, kind, egg, q, held: false, H: makeHeel({ x: q.x, z: q.z, h: q.h || 0, size: { long: 0.5, wide: 0.15 }, top: 5 }), pos: new THREE.Vector3(q.x, 0, q.z), age: had1?.age ?? BABY.fills, was: had1?.was || 0, far: 0, feet: 0, wet: 0, coat: makeCoat() }; K.set(id, r); T.lead(id, () => r.q); return r; }
  const sized = (r) => { const k = r.age >= BABY.fills ? 1 : mix(first(r.kind, r), 1, smooth(r.age / BABY.fills)); small(r, k); return k; };
  function measured(r) { const b = isle.bodies.get(r.id)?.body; if (r.full || !b || !r.k || (r.seen = (r.seen || 0) + 1) < 15) return; r.full = b.s * b.M.len / r.k; if (r.held) small(r, first(r.kind, r)); }
  // where it goes home to: before the lab's door
  const home = () => ({ x: G.lab.x + G.lab.out[0] * 17, z: G.lab.z + G.lab.out[1] * 17, heading: G.lab.heading, speed: 0 }), sees = (x, y, z) => { V.set(x, y, z).project(camera); return V.z < 1 && Math.abs(V.x) < 1.05 && Math.abs(V.y) < 1.1; };
  // (indoors, and at its door: the walls stop it as they stop you)
  const nearLab = (x, z) => Math.hypot(x - G.lab.x, z - G.lab.z) < 15.5, bar = (r) => (x0, z0, x, z) => { r.pos.set(x0, r.pos.y, z0); ways.move(r.pos, x - x0, z - z0, 0.13); return [r.pos.x, r.pos.z]; };

  function step(dt) {
    // (whoever hatched with you and is a baby still: at your heels, now and when the game is opened again)
    if ((looked -= dt) <= 0) {
      looked = 0.4; const L0 = T.list(); for (const m of L0) { if (!m.egg || !m.tame) continue; const r = K.get(m.id); if (!r && m.x != null && isBaby(m)) start(m.id, { x: m.x, z: m.z, h: 0, v: 0, mood: 'idle' }); else if (r && !r.held && m.model && !isBaby(m)) { cleared(r); r.coat.off(); ages.drop(r.egg); K.delete(m.id); T.lead(m.id); T.small(m.id, 1); grown?.(m); } }
      for (const r of K.values()) { const m = T.of(r.id); if (!m || !m.tame) { cleared(r); r.coat.off(); K.delete(r.id); T.lead(r.id); continue; } if (!T.led(r.id)) T.lead(r.id, () => r.q); const a = isle.near(r.q.x, r.q.z, 2, 'animals').animals.find((q) => q.id === r.id); r.H.size = { long: a ? a.long : 0.6, wide: a ? a.wide : 0.18 }; r.long = a ? a.long : 0.6; r.hungry = (m.meal || 0) >= BABY.hungry; }
      afraid = isle.near(me.pos.x, me.pos.z, BABY.afraid, 'animals').animals.some((a) => a.meat && !a.led && !a.young && a.long > 1.6 && !calm(isle, a.id));
      // (a hungry one says so, once in a while; and your partner)
      spoke -= 0.4; const h = [...K.values()].find((r) => r.hungry && !r.held && Math.hypot(r.q.x - me.pos.x, r.q.z - me.pos.z) < 6); if (h && spoke <= 0 && !J && !ask.isOpen) { spoke = 75; play('baby', V.set(h.q.x, h.q.y ?? isle.heightAt(h.q.x, h.q.z), h.q.z)); if (EGGS[h.kind].meat ? raw() : berries()) sounds.say?.('its hungry', { at: () => partner.pos }); }
    }
    const l = trail[trail.length - 1]; if (!l || Math.hypot(l[0] - me.pos.x, l[1] - me.pos.z) > 0.7) { trail.push([me.pos.x, me.pos.z, me.pos.y]); if (trail.length > 14) trail.shift(); }
    let i = 0; for (const r of K.values()) { r.age += dt; measured(r); const tint = BABY.coats[r.kind]; if (r.wet > 0 || r.coated || tint) { r.coat.wear(isle.bodies.get(r.id)?.body, r.wet, tint); r.coated = r.wet > 0; if (!r.held) r.wet = Math.max(0, r.wet - dt / BABY.dries); } if (r.held) continue; sized(r); walk(r, dt, i++); if (r.meal) eating(r, dt); else if (r.rises) { /* (and comes up again) */ const p = r.q.play; if (p?.clip !== 'Eat') r.rises = 0; else { r.rises = Math.max(0, r.rises - dt); r.q.play = r.rises ? eats(r, p.t + dt, r.rises / TOSS.down) : null; } }
      // (its little feet, each as it comes down)
      for (const k of (r.tread ||= makeTread())(isle.bodies.get(r.id)?.body)) if (r.q.v > 0.15 && Math.hypot(r.q.x - me.pos.x, r.q.z - me.pos.z) < 10) play('little feet', V.set(r.q.x, r.q.y ?? isle.heightAt(r.q.x, r.q.z), r.q.z), { k: 0.8 * k }); }
    // (the one nearest to you is seen among the ferns: gather.js asks for it, `lies`)
    { let far = 1e9; shown.y = -1e6; for (const r of K.values()) { const d = Math.hypot(r.q.x - me.pos.x, r.q.z - me.pos.z); if (d < far && d < 9) { far = d; shown.x = r.q.x; shown.z = r.q.z; shown.y = r.q.y ?? isle.heightAt(r.q.x, r.q.z); } } }
    hand(dt);
  }
  function walk(r, dt, n) {
    const m = T.of(r.id), busy = J && J.id === r.id, to = r.meal ? toMeal(r) : null, still = busy && J.what === 'toss' && !to, stay = m?.order === 'stay' && !to, goes = m?.order === 'home' && !to, waits = !stay && !busy && !to && atLab(G.lab, me.pos), you = to ? { x: to[0], z: to[1], heading: r.H.at.h, speed: 0 } : waits ? doorSpot(G.lab, n) : goes ? home() : { x: me.pos.x, z: me.pos.z, heading: me.heading, speed: me.speed }, mate = { x: partner.pos.x, z: partner.pos.z, heading: partner.heading, speed: partner.speed }, people = [{ x: me.pos.x, z: me.pos.z, heading: me.heading, speed: me.speed }, mate], H = r.H, at = H.at;
    if (n && !busy && !waits && !to) { you.heading += n % 2 ? 0.9 : -0.9; } for (const o of K.values()) if (o !== r) people.push({ x: o.q.x, z: o.q.z, heading: o.q.h, speed: 0 });
    const d = Math.hypot(at.x - you.x, at.z - you.z), inLab = nearLab(at.x, at.z), shapes = [...ways.near(at.x, at.z), { x: G.lab.x, z: G.lab.z, r: G.lab.r }];
    // (it does not come in: whoever was in there when the game was left stands at the door. And it is glad as you come out: a cheep, and right up to you)
    if (atLab({ ...G.lab, r: G.lab.r - 1.2 }, at)) { const w = doorSpot(G.lab, n); H.leap(w.x, w.z, w.heading + Math.PI); r.pos.set(w.x, G.floor(w.x, w.z), w.z); }
    if (waits) r.waited = (r.waited || 0) + dt; else { if (r.waited > 6 && d < 14) { r.glad = 3; play('baby', V.set(at.x, r.pos.y + 0.3, at.z)); } r.waited = 0; } r.glad = Math.max(0, (r.glad || 0) - dt);
    // (the first steps: slow, and it sits down now and then)
    r.feet = Math.max(0, r.feet - dt); H.top = r.feet > 0 ? 0.7 : 5; const sits = r.feet > 0 && Math.sin(r.feet * 0.8) > 0.93;
    const o = H.step(dt, { you, people, shapes, stay: (stay && !busy) || sits || still, call: !to && !still && (busy || (!waits && ((afraid && !stay) || r.glad > 0))), waits: waits || !!to, bar: inLab ? bar(r) : null }); const q = r.q; q.x = o.x; q.z = o.z; q.h = o.h; q.v = r.feet > 0 ? Math.min(o.v, 0.8) : o.v; q.mood = afraid ? 'idle' : o.mood; q.off = false;
    // (on the lab's floor, on the ground, or its back out of the water)
    if (inLab) q.y = r.pos.y = G.floor(q.x, q.z); else { const h = isle.heightAt(q.x, q.z), w = isle.waterDepthAt(q.x, q.z), up = Math.max(0, w - (r.long || 0.5) * 0.2); q.y = up > 0 ? h + up : undefined; r.pos.set(q.x, h, q.z); }
    q.look = !busy && !to && (waits ? Math.hypot(at.x - me.pos.x, at.z - me.pos.z) < 6 : d < 3 && you.speed < 0.3) && q.mood !== 'rest' ? { x: me.pos.x, y: me.pos.y + 1.45, z: me.pos.z } : null; if (!busy) q.play = null;
    // (held up by a door, a fence, deep water, or left far behind: when you do not see it, it is where you were a moment ago)
    const lost = !stay && !goes && (d > BABY.far || (d > 4.5 && at.made < 0.3)) /* (what it made, not what it wants: held by a wall it wants 5 and makes nothing) */; r.far = lost ? r.far + dt : 0; if (r.far > (d > BABY.far ? 1.5 : 5) && trail.length > 4) { const t = (waits ? [[you.x, you.z, me.pos.y]] : trail).find((p) => (waits || (Math.hypot(p[0] - me.pos.x, p[1] - me.pos.z) > 1.3 && !atLab(G.lab, { x: p[0], z: p[1] }))) && !sees(p[0], p[2] + 0.2, p[1])) || (!waits && d > BABY.far && !atLab(G.lab, { x: me.pos.x - Math.sin(view.yaw) * 5, z: me.pos.z - Math.cos(view.yaw) * 5 }) && [me.pos.x - Math.sin(view.yaw) * 5, me.pos.z - Math.cos(view.yaw) * 5]); if (t && !sees(at.x, isle.heightAt(at.x, at.z) + 0.2, at.z)) { H.leap(t[0], t[1], me.heading); r.pos.set(t[0], me.pos.y, t[1]); r.far = 0; } }
  }

  // ── fed from your hand, and stroked ── it comes right up before you, and you go down to it
  function begin(what, id) { if (J || !K.has(id) || K.get(id).meal) return; J = { what, id, state: 'come', t: 0, k: 0, tool: carry.hand, asked: false }; if (carry.hand) carry.hold(null); if (what === 'feed') { J.n = Math.min(BABY.handful, T.of(id).meal || 0, berries()); if (!J.n) { J = null; return; } J.wants = T.of(id).meal; } if (what === 'toss') picks(); }
  function end() { if (!J) return; const j = J, r = K.get(j.id); J = null; if (r && !r.meal && !r.rises) r.q.play = null; if (ask.isOpen) ask.shut(); if (!r?.meal) T.nudge(j.id, null, 0); for (const b of [...(j.balls || []), ...(j.bits || [])]) b.removeFromParent(); if (j.tool && !carry.hand && count(carry.inv, j.tool)) carry.hold(j.tool); }
  const low = new THREE.Vector3(), shown = { x: 0, y: -1e6, z: 0 }, ball = { g: null, m: null };
  // (the berries that lie in the hand)
  function balls(n) { ball.g ||= new THREE.SphereGeometry(0.0085, 8, 6); ball.m ||= new THREE.MeshStandardMaterial({ color: '#3a2f78', roughness: 0.5 }); return Array.from({ length: n }, (_, i) => { const b = new THREE.Mesh(ball.g, ball.m); b.userData.at = [((i % 3) - 1) * 0.017 + (i > 2 ? 0.008 : 0), 0.014, (Math.floor(i / 3) - 0.4) * 0.018]; b.visible = false; scene.add(b); return b; }); }
  function hand(dt) {
    if (!J) return; const r = K.get(J.id); if (!r) { end(); return; } const long = r.long || 0.5, q = r.q; J.t += dt; if (J.what === 'toss') { tossing(r); return; }
    if (J.state === 'come') { const at = r.H.at, d = Math.hypot(at.x - me.pos.x, at.z - me.pos.z); if ((d < 0.75 + long * 0.6 && at.v < 0.15 && J.t > 0.5) || J.t > 4) { J.state = 'down'; J.t = 0; if (J.what === 'feed') J.balls = balls(J.n); } return; }
    if (J.what === 'feed') {
      // its nose is put to what lies in your hand
      if (J.state === 'down' && L.k > 0.95 && J.t > 0.7) { J.state = 'eat'; J.t = 0; T.nudge(J.id, () => { const p = L.mid(W); return { x: p.x, y: p.y + 0.02, z: p.z }; }, 60); play('chews', q.y == null ? V.set(q.x, isle.heightAt(q.x, q.z), q.z) : V.set(q.x, q.y, q.z), { k: 0.5 }); }
      const left = J.state === 'eat' ? Math.ceil(J.n * (1 - clamp((J.t - 0.7) / (BABY.eats - 0.9)))) : J.n; if (J.balls) { const p = L.mid(low), f = [Math.sin(me.heading), Math.cos(me.heading)]; J.balls.forEach((b, i) => { b.visible = i < left && L.k > 0.5; const [x, y, z] = b.userData.at; b.position.set(p.x + f[1] * x + f[0] * z, p.y + y, p.z - f[0] * x + f[1] * z); }); }
      if (J.state === 'eat' && !J.asked && gather.math && J.t > 1.6) { J.asked = true; question(r); return; }
      if (J.state === 'eat' && !ask.isOpen && J.t > BABY.eats) { fed(); J.state = 'up'; J.t = 0; T.nudge(J.id, null, 0); }
    } else {
      if (J.state === 'down' && L.k > 0.9) { J.state = 'stroke'; J.t = 0; play('baby', V.set(q.x, isle.heightAt(q.x, q.z) + 0.2, q.z), { k: 0.8 }); }
      if (J.state === 'stroke') { const B = S.bodyOf(J.id), clip = B?.M.clips.RubLeft ? 'RubLeft' : 'Idle', n = B?.M.clips[clip].duration || 3; r.q.play = { clip, t: J.t % n, k: smooth(Math.min(J.t / 0.5, (BABY.strokes - J.t) / 0.5)) }; if (J.t > BABY.strokes) { J.state = 'up'; J.t = 0; r.q.play = null; } }
    }
    if (J && J.state === 'up' && J.t > 0.55) end();
  }
  // (so many of them out of your pack: how many there were)
  function spent(good, n) { let l = n; carry.inv.slots.forEach((q, i) => { if (l > 0 && q && q.id === good) l -= takeOut(carry.inv, i, l)?.n || 0; }); if (l < n) carry.A.changed(); return n - Math.max(0, l); }
  function fed() { const id = J.id, m = T.of(id), got = spent('berries', J.n); if (!got) return; /* (counted as they are eaten: your partner may have had some meanwhile) */ isle.nests.feed(id, got); const r = K.get(id); r.was = m?.kg ? pounds(m.kg) : r.was; carry.word('−' + got + (got === 1 ? ' berry' : ' berries')); G.saved(); }
  // ── MEAT, TOSSED TO IT ── (toss.js) turned to where it will come down, up with it and away; the little one runs for it and eats it off the ground. PAID FOR AND EATEN as it leaves your hand, whatever you do then; you stay only for the sum
  const raw = (n = 1) => S.hunter?.food(n) || null, open = (x, z) => ways.free(x, G.floor(x, z), z, 0.2) && !(isle.waterDepthAt(x, z) > 0.03) && !atLab(G.lab, { x, z });
  function picks() {
    const r = K.get(J.id), wants = Math.min(TOSS.most, T.of(J.id)?.meal || 0), f = wants && raw(wants), F = [Math.sin(me.heading), Math.cos(me.heading)]; if (!f) { J = null; return; } J.good = f.id; J.n = Math.min(wants, f.n); J.wants = T.of(J.id).meal; J.spot = landsAt({ you: { x: me.pos.x, z: me.pos.z, heading: me.heading }, baby: r.H.at, long: r.long || 0.5, free: open }) || { x: me.pos.x + F[0] * 1.1, z: me.pos.z + F[1] * 1.1 };
    const K2 = lookOf(J.good); J.size = clamp((r.long || 0.5) * TOSS.piece[0] / 0.5, TOSS.piece[1], TOSS.piece[2]); J.bits = Array.from({ length: J.n }, () => { const b = K2 ? new THREE.Mesh(K2.geometry, K2.material) : new THREE.Object3D(); b.scale.setScalar(J.size); b.userData.lies = J.size * (K2?.lies || 0.2) * 0.5; b.castShadow = true; b.visible = false; scene.add(b); return b; });
  }
  const inHand = (i, n, p) => { const [x, z] = spread(i, n); return [p.x + x * 0.35, p.y + 0.02 + i * 0.03, p.z + z * 0.35]; };
  function tossing(r) {
    if (J.state === 'come') { const yaw = Math.atan2(J.spot.x - me.pos.x, J.spot.z - me.pos.z); if ((Math.abs(wrap(yaw - me.heading)) < 0.2 && !me.turning?.on && J.t > 0.15) || J.t > 1.8) { J.state = 'toss'; J.t = 0; } return; }
    if (J.state === 'toss') {
      if (!J.let) { const p = L.mid(low); J.bits.forEach((b, i) => { b.visible = L.k > 0.5; b.position.set(...inHand(i, J.n, p)); b.rotation.set(0, me.heading + i, 0); }); }
      if (!J.let && J.t > TOSS.lets) { J.let = true; const n = spent(J.good, J.n), bits = J.bits; J.bits = null; bits.slice(n).forEach((b) => b.removeFromParent()); if (!n) { end(); return; } const m = T.of(J.id), y = G.floor(J.spot.x, J.spot.z); r.was = m?.kg ? pounds(m.kg) : r.was; J.n = n;
        r.meal = { good: J.good, size: J.size, spot: J.spot, bits: bits.slice(0, n), t: 0, state: 'fly', from: bits.slice(0, n).map((b) => b.position.toArray()), to: bits.slice(0, n).map((b, i) => { const [x, z] = spread(i, n), at = [J.spot.x + x, 0, J.spot.z + z]; at[1] = G.floor(at[0], at[2]) + b.userData.lies; return at; }), y, down: 0, bite: -1 }; isle.nests.feed(J.id, n); carry.word('−' + n + ' ' + S.hunter.name(J.good)); G.saved(); }
      if (J.t > TOSS.ends) { if (!gather.math || !r.meal) end(); else { J.state = 'watch'; J.t = 0; } } return;
    }
    if (J.state === 'watch' && !J.asked) { if (!r.meal || J.t > TOSS.waits + 4) end(); else if (r.meal.state === 'eat' && r.meal.t > 0.9) { J.asked = true; question(r); } } else if (J.state === 'watch' && !ask.isOpen) end();
  }
  // (where its middle is to be, so that its mouth is at them: along the way it comes)
  function toMeal(r) { const M = r.meal, at = r.H.at, dx = M.spot.x - at.x, dz = M.spot.z - at.z, d = Math.hypot(dx, dz), long = r.long || 0.5; if (!M.dir || d > long) M.dir = d > 0.05 ? [dx / d, dz / d] : [Math.sin(at.h), Math.cos(at.h)]; const k = long * TOSS.nose(S.bodyOf(r.id)?.M.name); return [M.spot.x - M.dir[0] * k, M.spot.z - M.dir[1] * k]; }
  const eats = (r, t, k) => ({ clip: 'Eat', t: t % (S.bodyOf(r.id)?.M.clips.Eat?.duration || 3), k: smooth(k) });
  function eating(r, dt) {
    const M = r.meal, n = M.bits.length; M.t += dt;
    if (M.state === 'fly') { let all = true; M.bits.forEach((b, i) => { const s = M.t - i * TOSS.after, k = s / TOSS.air; b.position.set(...inAir(M.from[i], M.to[i], k)); if (k >= 1) { b.position.y += dropped(s - TOSS.air); b.rotation.x = 0; if (i >= M.down) { M.down = i + 1; play('part laid', V.set(...M.to[i]), { k: 0.45 }); } } else b.rotation.x = Math.max(0, k) * Math.PI * 2; if (s < TOSS.air + 0.2) all = false; }); if (all) { M.state = 'go'; M.t = 0; } return; }
    if (M.state === 'go') { const [x, z] = toMeal(r), at = r.H.at; if ((Math.hypot(at.x - x, at.z - z) < 0.22 && at.v < 0.12) || M.t > TOSS.waits) { M.state = 'eat'; M.t = 0; const D = (b) => Math.hypot(b.position.x - at.x, b.position.z - at.z); M.bits.sort((a, b) => D(b) - D(a)) /* (the nearest is eaten first) */; T.nudge(r.id, () => ({ x: M.spot.x, y: M.y + 0.03, z: M.spot.z }), 60); } return; }
    // (its head goes down to them as it does to eat, its nose the last of the way; then piece by piece)
    r.q.play = eats(r, M.t, M.t / TOSS.down);
    const [lie, left] = bites(M.t - 0.6, n); M.bits.forEach((b, i) => { b.visible = i < lie && left > 0.02; b.scale.setScalar(M.size * (i === lie - 1 ? 0.35 + 0.65 * left : 1)); }); if (M.t > 0.6 && lie && lie !== M.bite) { M.bite = lie; play('chews', V.set(r.q.x, r.q.y ?? isle.heightAt(r.q.x, r.q.z), r.q.z), { k: 0.5 }); } if (!lie) { r.rises = TOSS.down; cleared(r); }
  }
  function cleared(r) { const M = r.meal; if (!M) return; r.meal = null; T.nudge(r.id, null, 0); for (const b of M.bits) b.removeFromParent(); }
  // about this very baby, while it eats
  function question(r) { const m = T.of(J.id), lb = Math.max(2, m.kg ? pounds(m.kg) : 20), F = { name: m.called || m.name, wants: Math.max(2, Math.min(20, J.wants)), given: J.n, lb, was: r.was && r.was < lb ? r.was : 0, meals: 2, food: J.good || 'berries' }, q = askBaby(F, { grade: G.grade(), last: last.baby }), j = J; last.baby = q.id; play('card opens'); ask.open({ at: V.set(r.q.x, isle.heightAt(r.q.x, r.q.z), r.q.z).clone(), up: 1.3, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J === j) end(); }, done: () => { play('card shuts'); if (J === j) { j.t = Math.max(j.t, BABY.eats - 0.8); } } }); }

  const B = {
    first, list: K, get: (id) => K.get(id), get job() { return J; }, get afraid() { return afraid; }, get shown() { return shown; }, feed: (id) => begin('feed', id), toss: (id) => begin('toss', id), wants: (r) => (!r.hungry ? '' : EGGS[r.kind].meat ? 'meat' : 'berries'), stroke: (id) => begin('stroke', id), end, step, grown: null,
    hold(id, q, k) { const r = K.get(id) || start(id, q); r.q = q; r.held = true; r.age = 0; small(r, k); T.lead(id, () => r.q); return q; }, size(id, k) { const r = K.get(id); if (r) small(r, k); else T.small(id, k); }, wet(id, k) { const r = K.get(id); if (r) r.wet = k; }, free(id) { const r = K.get(id); if (!r) return; r.held = false; r.age = 0; r.feet = BABY.feet; r.H.leap(r.q.x, r.q.z, r.q.h); r.pos.set(r.q.x, isle.heightAt(r.q.x, r.q.z), r.q.z); r.q.play = null; r.q.off = false; r.q.y = undefined; r.was = 0; },
    // before you are walked: you stand, turned to it, while you are at it
    before(dt, o, push) { if (!J) return null; if (push || carry.open || input.tap('Escape')) { end(); return null; } const r = K.get(J.id); if (!r) return null; const at = J.what === 'toss' ? J.spot : r.q, yaw = Math.atan2(at.x - me.pos.x, at.z - me.pos.z), off = Math.abs(wrap(yaw - me.heading)), turn = J.what === 'toss' ? J.state === 'come' && off > 0.15 : J.state === 'come' && J.t < 0.6 && off > 0.5; look(dt, yaw); return { ...o, move: NONE, run: false, yaw: me.heading, face: turn || me.turning?.on ? yaw : null }; },
    // your hands: the left held low under its nose; the right along its back
    hands(dt) {
      if (J && J.what === 'toss') { if (J.state === 'watch' || J.t > TOSS.ends - 0.3) return false; const [a, s, u] = swing(J.state === 'toss' ? J.t : 0), k = me.c.size || 1, fx = Math.sin(me.heading), fz = Math.cos(me.heading); L.to(dt, low.set(me.pos.x + (fx * a + fz * s) * k, me.drawnY + u * k, me.pos.z + (fz * a - fx * s) * k), { thick: 0.03, hands: [0, 1], look: W.set(J.spot.x, isle.heightAt(J.spot.x, J.spot.z) + 0.3, J.spot.z) }); return true; }
      if (!J || J.state === 'come' || J.state === 'up') return false; const r = K.get(J.id), q = r.q, y = q.y ?? isle.heightAt(q.x, q.z), fx = Math.sin(me.heading), fz = Math.cos(me.heading), long = r.long || 0.5, tall = long * SIZES[r.kind].tall;
      if (J.what === 'feed') { L.to(dt, low.set(me.pos.x + fx * 0.5 + fz * 0.03, y + Math.max(0.1, tall * 0.62), me.pos.z + fz * 0.5 - fx * 0.03), { thick: 0.02, hands: [1, 0], look: W.set(q.x, y + tall * 0.8, q.z) }); return true; }
      const b = S.bodyOf(J.id), mouth = isle.taming.mouth; let c = V.set(q.x, y + tall, q.z); if (b) { const a = [q.x + Math.sin(q.h) * long * 0.3, y + tall * 1.6, q.z + Math.cos(q.h) * long * 0.3], e = [q.x, y + tall * 1.5, q.z]; J.skin ||= [mouth.skin(b, a), mouth.skin(b, e)]; const A = mouth.spot(b, J.skin[0]), C = mouth.spot(b, J.skin[1]); if (A && C) { const w = 0.5 - 0.5 * Math.cos(J.t * 2.6); c = V.set(mix(A[0], C[0], w), mix(A[1], C[1], w) + 0.03 * (1 - 0.6 * smooth(J.state === 'stroke' ? J.t * 2 : 0)), mix(A[2], C[2], w)); } }
      L.to(dt, c, { thick: 0.015, hands: [0, 1], palms: 'over', look: W.set(q.x, y + tall * 0.7, q.z) }); return true;
    },
    plain: () => ages.plain([...K.values()].map((r) => ({ egg: r.egg ||= String(T.of(r.id)?.egg ?? ''), age: Math.round(Math.min(r.age, BABY.fills)), was: r.was }))),
  };
  const grown = (m) => B.grown?.(m);
  function look(dt, yaw) { if (performance.now() - input.lookedAt < 900) return; const k = 1 - Math.exp(-dt * 2.2), d = wrap(yaw - view.yaw), keep = 0.7; if (view.own) { view.yaw += d * k; view.pitch += ((J?.what === 'toss' ? -0.5 : -0.85) - view.pitch) * k; } else if (Math.abs(d) > keep) view.yaw += (d - Math.sign(d) * keep) * k; }
  return B;
}
