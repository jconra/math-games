// A HUNTER OF YOURS IS FED FROM THE GROUND: you lay meat or fish down before it, step back, and it eats. (tame.js's part for what eats meat.)
// EGGS, DECIDED 2026-12-28 ("never a wild one: only one that hatched from an egg with you"): MEAT.wildWon is false, and at a wild one that sleeps of a dart there is only "It is asleep". With that rule on, a wild one is won as follows: asleep of a dart (weapons.js) it has meat or fish laid by its nose; it wakes, eats, looks at you and goes its way, and hunts you never again. Awake, one that
// knows you (or any on Friendly, where there are no darts) takes it from you: a small one from your hand, as a plant eater its berries (tame.js), a big one from the ground, a step before you. So many meals, by its
// size, and it is yours. What it does about all that is the island's (labs/ecosystem-rt/hunters.js, its numbers hunterrules.js MEAT); the sums while it eats are labs/dino/meatsum.js's; the numbers here: rules_tame.js HUNTER.
//   const H = makeHunter(G, S)     S: tame.js's own handle     H.food(n) -> { id, n }: what you carry for it, or null     H.big(o): it eats from the ground     H.start(id)     H.job, H.busy, H.before, H.mate ...
// EVERYTHING IS PAID FOR AS IT IS LAID DOWN, and lies there till it is eaten, whether you stay or go.
import * as THREE from 'three';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=9';
import { SHAPE, FILL } from '../../labs/holo-ui/askpics.js?v=6';
import { modelOf } from '../../labs/holo-ui/items.js?v=6';
import { meatFacts, askMeat } from '../../labs/dino/meatsum.js?v=6';
import { MEAT } from '../../labs/ecosystem-rt/hunterrules.js?v=2';
import { worn } from './kinds.js?v=6';
import { makeLift } from './lift.js?v=2';
import { sideOf } from './reach.js?v=20';
import { HUNTER as R, moreMeals, handfulsLeft } from './rules_tame.js?v=10';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), smooth = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), mix = (a, b, k) => a + (b - a) * k, NONE = { x: 0, y: 0, mag: 0 };
// to be counted on the card: a piece on its bone, a fish
SHAPE.meat = (g, x, y, s) => { const r = s * 0.27; g.moveTo(x + r * 0.7, y - r * 0.3); g.ellipse(x - r * 0.3, y - r * 0.3, r, r * 0.86, 0, 0, Math.PI * 2); g.moveTo(x + r * 0.45, y + r * 0.25); g.lineTo(x + r * 1.25, y + r * 1.0); g.lineTo(x + r * 1.0, y + r * 1.25); g.lineTo(x + r * 0.2, y + r * 0.5); };
SHAPE.fish = (g, x, y, s) => { const r = s * 0.34; g.moveTo(x + r, y); g.quadraticCurveTo(x + r * 0.2, y - r * 0.75, x - r * 0.62, y); g.lineTo(x - r * 1.15, y - r * 0.45); g.lineTo(x - r * 1.15, y + r * 0.45); g.lineTo(x - r * 0.62, y); g.quadraticCurveTo(x + r * 0.2, y + r * 0.75, x + r, y); };
FILL.meat = ['rgba(214, 74, 66, 0.92)', '#ffc4b4']; FILL.fish = ['rgba(120, 190, 226, 0.92)', '#d6f2ff'];
const tinted = (c) => { const w = worn('wood'), m = w.clone(); m.onBeforeCompile = w.onBeforeCompile; m.color.set(c); return m; }, LOOKS = {};
export const lookOf = (good) => { if (LOOKS[good] !== undefined) return LOOKS[good]; let g = null; try { g = modelOf(good); } catch (_) { g = null; } return (LOOKS[good] = g ? { geometry: g, material: tinted(R.look[good].colour), size: R.look[good].size, lies: R.look[good].lies } : null); };

export function makeHunter(G, S) {
  const { isle, me, partner, view, carry, gather, sounds, input, scene, floor, ways } = G, T = isle.tame, ask = gather.ask, L = makeLift(me), V = new THREE.Vector3(), W = new THREE.Vector3(), play = (n, at) => sounds.play(n, { at }), held = []; let J = null, last = null, P = null, seen = false;
  T.looks?.(lookOf);
  // what you carry for one: of the two the one there is enough of, else the one there is most of
  const goods = () => R.goods.map((id) => ({ id, n: count(carry.inv, id) })).filter((q) => q.n > 0).sort((a, b) => b.n - a.n), food = (n = 1) => { const L2 = goods(); return L2.find((q) => q.n >= n) || L2[0] || null; }, nameFor = (id) => (id === 'fish' ? 'fish' : 'meat');
  const big = (o) => (T.of(o.id)?.asleep ? true : o.kg > R.byHand), mouthOf = S.mouthOf, bodyOf = S.bodyOf, inv = (n, id) => { let left = n; carry.inv.slots.forEach((q, i) => { if (left > 0 && q && q.id === id) left -= takeOut(carry.inv, i, left)?.n || 0; }); carry.A.changed(); return n - left; };

  // ---- what is here ---- (gather.js asks, ten times a second) one asleep; one that will take it
  function here(p, out) {
    if (J || S.busy || S.pack?.open) return; const any = goods().length > 0 && MEAT.wildWon; for (const o of T.offers(p.x, p.z, R.near + 3)) {
      if (o.eats !== 'meat' || o.tame) continue; const m = mouthOf(o.id), c = T.of(o.id); if (!m) continue; const off = Math.hypot(m[0] - p.x, m[2] - p.z), t = { id: 'hunter' + o.id, beast: o.id, hunter: true, o, x: m[0], z: m[2], r: 0.35, use: true, by: H };
      if (c?.asleep && o.why === 'sleeps') { if (off < R.lay) out.push({ ...t, kind: 'lay', reach: R.lay, last: 0.2, first: any }); /* (with food for it in your pack it comes before a stone or a stick at your feet, and only before those: it does not sleep long. And all along its body, however long it is: whichever end you come to, E walks you round to its nose) */ const a = isle.near(o.x ?? c.x, o.z ?? c.z, 4, 'animals').animals.find((q) => q.id === o.id); if (a) out.push({ ...t, kind: 'lay', x: a.x, z: a.z, r: a.wide / 2, heading: a.heading, half: a.long / 2, reach: R.beside, last: 1.7, first: any, body: true }); }
      else if (any && o.may && big(o) && off < R.near) out.push({ ...t, kind: 'offer', reach: R.near + 1, last: 1.5 });
    }
  }
  const over = (id, up) => S.over(id, up);
  function sign(t, Q) {
    Q.at = t.body ? sideAt(t) : over(t.beast, t.kind === 'lay' ? 0.75 : 0.3) || V.set(t.x, floor(t.x, t.z) + 1, t.z).clone(); Q.aside = 30; const need = t.o.meal || 1, f = food(need);
    if (t.kind === 'lay') { if (!MEAT.wildWon) { Q.text = 'It is asleep'; Q.dull = true; } else if (!f) { Q.text = 'It is asleep\nIt needs meat or fish'; Q.dull = true; } else Q.text = 'Lay ' + nameFor(f.id) + ' by its nose'; return Q; }
    Q.text = 'Offer ' + nameFor(f?.id) + (t.o.trust > 0 ? '\n' + moreMeals(handfulsLeft(t.o.trust, t.o.needs)) : ''); return Q;
  }
  // (at its body: over the part of it you stand before)
  const sideAt = (t) => { const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), x = me.pos.x + ux * (gap + 0.3), z = me.pos.z + uz * (gap + 0.3); return new THREE.Vector3(x, floor(x, z) + 1.3, z); };
  const use = (t) => { if (!J && MEAT.wildWon) start(t.beast); };

  // ---- the act ---- up to it, both hands to the ground, a few steps back; then it is its turn
  function start(id) {
    const o = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === id), m = T.of(id), f = food(o?.meal || 1); if (!o || !f || J) return false; J = { id, state: 'come', t: 0, asleep: !!m?.asleep, good: f.id, n: Math.min(o.meal || 1, f.n), tool: carry.hand, stuck: 0, meals: 0 }; if (carry.hand) carry.hold(null); show(); return true;
  }
  const show = () => { const K = lookOf(J.good); for (const q of held) q.visible = false; if (!K) return; for (let i = 0; i < J.n; i++) { const q = held[i] || (held[i] = new THREE.Mesh()); q.geometry = K.geometry; q.material = K.material; q.scale.setScalar(K.size); q.castShadow = true; q.frustumCulled = false; scene.add(q); } };
  function letGo(word = '') { if (!J) return; const j = J; J = null; for (const q of held) q.visible = false; if (ask.isOpen) ask.shut(); if (j.won) S.alone(j.id); else if (word) carry.word(word); if (j.tool && !carry.hand && count(carry.inv, j.tool)) carry.hold(j.tool); }
  // (where it is laid, and where you stand for that: before its nose, in line with it; one awake is met on your own way to it)
  function places() {
    const m = mouthOf(J.id), B = bodyOf(J.id)?.o.position; if (!m) return false; let dx, dz; if (J.asleep) { dx = m[0] - B.x; dz = m[2] - B.z; } else { dx = me.pos.x - m[0]; dz = me.pos.z - m[2]; } const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    const off = J.asleep ? R.nose : mix(...R.stand, S.trustOf(J.id)); J.dir = [dx, dz]; J.P = { x: m[0] + dx * off, z: m[2] + dz * off }; J.to = { x: J.P.x + dx * R.arm, z: J.P.z + dz * R.arm };
    // (a trunk or the wild's own flank there: a little round, at the same distance from the nose)
    if (J.asleep) for (const a of [0, 0.5, -0.5, 1, -1]) { const c = Math.cos(a), s = Math.sin(a), ex = dx * c - dz * s, ez = dx * s + dz * c, x = m[0] + ex * (off + R.arm), z = m[2] + ez * (off + R.arm); if (ways.free(x, floor(x, z), z, 0.3) && !(isle.waterDepthAt(x, z) > 0.4)) { J.dir = [ex, ez]; J.P = { x: m[0] + ex * off, z: m[2] + ez * off }; J.to = { x, z }; break; } }
    return true;
  }
  T.on((e) => {
    // (the last meal eaten with nobody at it any more: yours all the same. So near that it can find you; one won by a trough far off is told by its page)
    if (e.what === 'tame' && J?.id !== e.id && S.job?.id !== e.id) { if (T.offers(me.pos.x, me.pos.z, R.joins).find((q) => q.id === e.id)?.eats === 'meat') S.alone(e.id); return; }
    if (!J || e.id !== J.id) { if (e.what === 'wakes' && !e.meal && Math.hypot((T.of(e.id)?.x ?? 1e9) - me.pos.x, (T.of(e.id)?.z ?? 1e9) - me.pos.z) < 40) carry.word('It has woken up'); return; }
    if (e.what === 'ate') { J.meals++; J.ate = e.berries; J.left = null; J.soon = gather.math && !J.asked ? ['ask', R.ask] : ['next', R.next]; }
    else if (e.what === 'tame') J.won = true; else if (e.what === 'startled') letGo('You startled it'); else if (e.what === 'no way') letGo('It cannot get to it there');
  });
  function next() {
    if (!J) return; if (J.won) { J.state = 'meet'; J.t = 0; J.stuck = 0; return; }
    if (J.asleep) { const n = handfulsLeft(S.trustOf(J.id), J.needs || 1); J.state = 'looks'; J.t = 0; J.n0 = n; return; }
    const o = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === J.id), f = food(o?.meal || 1); if (!f) { letGo('No meat left'); return; } if (!o || o.wants < 1) { letGo('It is full'); return; } J.good = f.id; J.n = Math.min(o.meal || 1, f.n); J.state = 'come'; J.t = 0; J.stuck = 0; J.P = null; J.gap = null; J.away = false; J.laid = 0; J.asked = false; show();
  }
  function question() {
    const o = T.offers(me.pos.x, me.pos.z, 40).find((q) => q.id === J.id), j = J; if (!o) { next(); return; } const F = meatFacts(o, T.of(J.id), { ate: J.ate, have: count(carry.inv, J.good), good: J.good }), q = askMeat(F, { grade: G.grade(), last }); j.asked = true; if (!q) { next(); return; } last = q.id; j.state = 'ask'; play('card opens'); const m = mouthOf(j.id) || [me.pos.x, 0, me.pos.z];
    ask.open({ at: new THREE.Vector3(m[0], floor(m[0], m[2]), m[2]), up: 1.35, wide: 0.8, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => play(how.right ? 'right' : 'wrong'), left: () => { play('card shuts'); if (J === j && j.state === 'ask') letGo(); }, done: () => { play('card shuts'); if (J !== j) return; j.state = 'watch'; j.soon = ['next', 0.3]; G.saved(); } });
  }

  // ---- before you are walked ----
  function before(dt, o, push) {
    if (!J) { if (L.on || L.low) L.off(dt); return null; } if (carry.open || (push && (J.state !== 'come' || J.t > 0.25)) || !bodyOf(J.id)) { letGo(); return null; } J.t += dt; const m = mouthOf(J.id) || [me.pos.x, 1, me.pos.z], still = (yaw) => ({ ...o, move: NONE, run: false, yaw: me.heading, face: me.turning?.on || Math.abs(wrap(yaw - me.heading)) > 0.25 ? yaw : null }), to = (x, z) => Math.atan2(x - me.pos.x, z - me.pos.z);
    const walk = (x, z, most = 0.8) => { const d = Math.hypot(x - me.pos.x, z - me.pos.z), on = J.on ||= { x: me.pos.x, z: me.pos.z }; J.stuck = Math.hypot(me.pos.x - on.x, me.pos.z - on.z) > 0.08 ? (J.on = null, 0) : J.stuck + dt; return { ...o, move: { x: 0, y: 1, mag: clamp((0.4 + d * 0.9) / 2, 0.15, most) }, run: false, yaw: to(x, z) }; };
    if (J.state === 'come') {
      if (!J.P && !places()) return still(me.heading); if (!J.asleep) places(); const d = Math.hypot(J.to.x - me.pos.x, J.to.z - me.pos.z), ax = me.pos.x - m[0], az = me.pos.z - m[2], along = ax * J.dir[0] + az * J.dir[1], across = ax * -J.dir[1] + az * J.dir[0];
      // (one that is on its way somewhere walks as fast as you go after it: then you lay it down where you are, and it comes back to that)
      const gap = Math.hypot(ax, az), M = J.gap ||= { t: J.t, gap }; if (!J.asleep && J.t - M.t > R.gains[0]) { J.away = M.gap - gap < R.gains[1] && !(isle.waterDepthAt(me.pos.x, me.pos.z) > 0.3); J.gap = { t: J.t, gap }; }
      if (J.away || d < 0.16 || (!J.asleep && along < Math.hypot(J.to.x - m[0], J.to.z - m[2]) + 0.1) || (J.stuck > 0.8 && d < 1.1)) { J.state = 'lay'; J.t = 0; J.round = 0; const f = Math.hypot(J.P.x - me.pos.x, J.P.z - me.pos.z); if (f > R.arm + 0.35 || f < 0.4) J.P = { x: me.pos.x + Math.sin(to(m[0], m[2])) * R.arm, z: me.pos.z + Math.cos(to(m[0], m[2])) * R.arm }; return still(to(J.P.x, J.P.z)); }
      if (J.stuck > 2.5 || J.t > 20) { letGo('No way to its nose'); return null; }
      // (from behind it: round its head first)
      if (J.asleep && along < 0.6) { const side = J.side ||= across < 0 ? -1 : 1, a = isle.near(me.pos.x, me.pos.z, 12, 'animals').animals.find((q) => q.id === J.id), w = Math.max(1.7, (a ? a.wide / 2 : 0) + R.clear); J.stuck = Math.min(J.stuck, 1.5); if (along < -0.8 && across * side < w - 0.3) return walk(m[0] + J.dir[0] * (along + 0.8) - J.dir[1] * side * (w + 0.2), m[2] + J.dir[1] * (along + 0.8) + J.dir[0] * side * (w + 0.2)); return walk(m[0] + J.dir[0] * 1.2 - J.dir[1] * side * w, m[2] + J.dir[1] * 1.2 + J.dir[0] * side * w); } look(dt, m); return walk(J.to.x, J.to.z);
    }
    if (J.state === 'lay') {
      // (first round to it with your feet, the meat at your chest: the steps of a turn, people.js, have the legs, and you laid it down standing)
      if (!J.laid && !L.low && J.round < 2.5 && (me.turning?.on || Math.abs(wrap(to(J.P.x, J.P.z) - me.heading)) > 0.12)) { J.round += dt; J.t = Math.min(J.t, 0.25); }
      const e = smooth((J.t - 0.3) / 0.95), g = floor(J.P.x, J.P.z); L.chest(W); const c = { x: mix(W.x, J.P.x, e), y: mix(W.y, g + 0.13, e), z: mix(W.z, J.P.z, e) }; if (J.laid) L.off(dt); else L.to(dt, c, { wide: 0.22, thick: 0.08, look: W.set(J.P.x, g + 0.1, J.P.z) }); look(dt, m);
      if (!J.laid && J.t > 1.5) { const n = inv(J.n, J.good); if (!n) { letGo(); return null; } const a = L.mid(W); J.laid = 1; J.food = T.putDown({ x: J.asleep ? J.P.x : a.x, z: J.asleep ? J.P.z : a.z, berries: n, id: J.id, good: J.good }); J.needs = T.offers(me.pos.x, me.pos.z, 30).find((q) => q.id === J.id)?.needs || 1; for (const q of held) q.visible = false; play('part laid', new THREE.Vector3(J.P.x, g, J.P.z)); G.saved(); J.t = 1.5; }
      if (J.laid && J.t > 2.05) { J.state = 'back'; J.t = 0; J.stuck = 0; J.on = null; const far = (J.asleep ? R.back[0] : R.back[1]) + (bodyOf(J.id).s || 1) * 0.12, dir = Math.atan2(me.pos.x - m[0], me.pos.z - m[2]); J.B = null; for (const a of [0, 0.4, -0.4, 0.8, -0.8]) { const x = J.P.x + Math.sin(dir + a) * far, z = J.P.z + Math.cos(dir + a) * far; if (ways.free(x, floor(x, z), z, 0.35) && !(isle.waterDepthAt(x, z) > 0.4)) { J.B = { x, z }; break; } } J.B ||= { x: me.pos.x, z: me.pos.z }; }
      return { ...o, move: NONE, run: false, yaw: me.heading, face: L.low ? null : to(J.P.x, J.P.z) };
    }
    if (L.on || L.low) L.off(dt);
    if (J.state === 'back') { if (L.low) return still(me.heading); const d = Math.hypot(J.B.x - me.pos.x, J.B.z - me.pos.z); if (d < 0.25 || J.stuck > 0.6 || J.t > 6) { J.state = 'watch'; J.t = 0; return still(to(m[0], m[2])); } return walk(J.B.x, J.B.z, 0.7); }
    if (J.soon && (J.soon[1] -= dt) <= 0) { const w = J.soon[0]; J.soon = null; if (w === 'ask') question(); else next(); if (!J) return null; }
    // (it is yours: up to its head, and it puts its nose to your hand: tame.js has that moment)
    if (J.state === 'meet') { const d = Math.hypot(m[0] - me.pos.x, m[2] - me.pos.z); if (d < 1.5 || J.stuck > 0.8 || J.t > 8) { const id = J.id, tool = J.tool; J.tool = null; J.won = false; letGo(); S.trusts(id, tool); return S.before(0, o, false); } look(dt, m); return walk(m[0], m[2], 0.55); }
    // (it has eaten, and looks at you, and goes its way: told once what that means)
    if (J.state === 'looks' && J.t > R.looks) { const n = J.n0; letGo(); if (!seen) { seen = true; carry.tell('It knows you now, and will not hunt you'); } else carry.word(moreMeals(n) + ' till it is yours'); return null; }
    if (J.state === 'watch' && !J.meals && !J.soon && J.t > R.waits) { letGo(J.asleep ? '' : 'It does not come'); return null; }
    look(dt, m); return still(to(m[0], m[2]));
  }
  // (what you hold lies between your palms, as they are drawn)
  function step() { sleepers(); if (!J || !(J.state === 'come' || J.state === 'lay') || J.laid) { for (const q of held) q.visible = false; return; } if (J.state === 'come' && !(L.on)) return; const K = lookOf(J.good); if (!K) return; L.mid(W); for (let i = 0; i < J.n && i < held.length; i++) { const q = held[i]; q.visible = L.k > 0.5; q.position.set(W.x, W.y + K.size * K.lies * 0.5 + (i - (J.n - 1) / 2) * 0.05, W.z); q.rotation.set(0, me.heading + (i - 1) * 0.5, 0); } }
  function look(dt, m) { if (performance.now() - (input.lookedAt || 0) < 900) return; const k = 1 - Math.exp(-dt * 2.2), yaw = Math.atan2(m[0] - me.pos.x, m[2] - me.pos.z), d = wrap(yaw - view.yaw), keep = 0.5; if (view.own) { view.yaw += d * k; const far = Math.max(0.6, Math.hypot(m[0] - me.pos.x, m[2] - me.pos.z)), to = clamp(Math.atan2(m[1] - me.pos.y - 1.62, far), -0.9, 0.45); view.pitch += (to - view.pitch) * k; } else if (Math.abs(d) > keep) view.yaw += (d - Math.sign(d) * keep) * k; }
  // ---- what a big sleeper lets you hear ---- (any of them, of a dart or by itself) the brush and its weight as it lies down, and each breath as its head begins to rise: asked of its own clips, so they
  // are heard with what is seen
  const heard = new Map(), past = (a, b, t) => b >= t && (a < t || b < a);
  function sleepers() {
    for (const [id, rec] of isle.bodies) {
      const B = rec.body; if (!B?.o.visible) { heard.delete(id); continue; } let q = heard.get(id); const D = B.actions.get('LieDown'), Z = B.actions.get('Sleep'), down = D?.enabled && D.getEffectiveWeight() > 0.4 ? D.time : null, rest = Z?.enabled && Z.getEffectiveWeight() > 0.4 ? Z.time : null; if (down === null && rest === null) { if (q) heard.delete(id); continue; }
      if (!q) heard.set(id, q = { down, rest, kg: T.of(id)?.kg ?? isle.near(B.o.position.x, B.o.position.z, 3, 'animals').animals.find((a) => a.id === id)?.kg ?? 0 }); if (q.kg < R.heavy) continue; const k = clamp(0.6 + 0.4 * Math.log(q.kg / 1000) / Math.log(3), 0.2, 1);
      if (down !== null && q.down !== null && down > q.down && past(q.down, down, R.lands)) sounds.play('big one lies down', { at: B.o.position.clone(), k });
      if (rest !== null && q.rest !== null) for (const t of R.breathes) if (past(q.rest, rest, t)) { const m = mouthOf(id); sounds.play('breath asleep', { at: m ? new THREE.Vector3(...m) : B.o.position.clone(), k: Math.max(0.35, k) }); }
      q.down = down; q.rest = rest;
    }
  }
  // your partner keeps behind you, and watches it
  function mate() { if (!J) { P = null; return null; } const m = mouthOf(J.id); if (!m) return null; const at = V.set(...m), face = Math.atan2(m[0] - partner.pos.x, m[2] - partner.pos.z); if (!P && J.dir) { for (const s of [1, -1]) { const e = J.asleep ? R.back[0] + 1 : R.stand[0] + 2.5, x = m[0] + J.dir[0] * e - J.dir[1] * s * 1.6, z = m[2] + J.dir[1] * e + J.dir[0] * s * 1.6; if (ways.free(x, floor(x, z), z, 0.35) && !(isle.waterDepthAt(x, z) > 0.5)) { P = [x, z]; break; } } } if (P) { const d = Math.hypot(P[0] - partner.pos.x, P[1] - partner.pos.z); if (d > 0.4) return { to: P, v: Math.min(1.8, 0.4 + d), face, look: d > 1 ? null : at }; } return { to: null, v: 0, face, look: at }; }

  const H = { here, sign, use, before, mate, step, food, big, start, letGo, name: nameFor, get job() { return J; }, get busy() { return !!J; }, get arms() { return L.on; }, aside() { if (!J) return false; letGo(); return true; }, plain: () => ({ told: seen }), had(q) { seen = !!q?.told; } };
  gather.more.push(H); return H;
}
