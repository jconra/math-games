// THE LEAD ROPE (ropes.js joins it; its numbers rules_ropes.js `lead`): with a rope in the pack a third sign at one of yours says "Lead". The loop goes round its neck, the other end stays in your left hand, and it walks
// close behind you at your own pace, wherever you get through. Beside a trunk, a fence's post or a leg of the lookout: "Tie up"; there it stays, about its post as far as the rope lets it, and eats what grows. At the knot:
// "Untie", and it is on the rope in your hand again; beside it: "Take the rope off", and the rope is back in the pack. No question: nothing is counted, and nothing used up.
// The game's maker: "Like we have the Lasso in Mathwood. We might be able to borrow some code there for a lead rope." (mathwood-valley/src/lasso.js: a rope as a tube along places that are laid afresh every frame.)
//   makeLead(G) -> { step(dt), above(), plain(), aside(), busy, on: id -> what is on a rope, start(id), tie(post), untie(id), off(id) }
// What is on a rope is written the moment the key is pressed; the hands that do it are only seen after. It is kept with the animal's own notes (labs/dino/taming.js note), which go with it from one opening of the game to
// the next, for its number does not.
import * as THREE from 'three';
import { count, take as takeOut } from '../../labs/holo-ui/logic.js?v=9';
import { inside } from '../../labs/dino/walk.js?v=6';
import { toWorld } from '../../labs/dino/footprint.js?v=3';
import { atLab, doorSpot } from './heel.js?v=4';
import { makeStrand, makeLed, makeTether } from './ropesum.js?v=2';
import { makeTube, ropeStuff, loopOf } from './rope.js?v=3';
import { ROPES } from './rules_ropes.js?v=2';
import { calm } from './free.js?v=2';
import { ROPED } from './quality.js?v=20';

const R = ROPES.lead, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, NONE = { x: 0, y: 0, mag: 0 }, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function makeLead(G, had = {}) {
  const { isle, me, partner, view, carry, gather, sounds, scene, ways, floor } = G, T = isle.tame, S = G.of.tame.S, on = new Map(), V = V3(), W = V3(), play = (n, at, o = {}) => sounds.play(n, { at: at?.clone ? at.clone() : at, ...o }); let J = null, owed = had.owed || 0, looked = 0, now = 0, told = 9, size = me.c.size || 1;
  const ropes = () => count(carry.inv, 'rope'), inHand = () => { for (const r of on.values()) if (r.how === 'lead') return r; return null; }, nameOf = (id) => T.of(id)?.called || 'It', entry = (id, m = T.of(id)) => (m && m.x != null ? isle.near(m.x, m.z, 1.5, 'animals').animals.find((a) => a.id === id) || null : null);
  const paid = () => { const i = carry.inv.slots.findIndex((q) => q && q.id === 'rope'); if (i < 0) return false; takeOut(carry.inv, i, 1); carry.A.changed(); return true; };
  const note = (r) => T.note(r.id, { rope: r ? { how: r.how, x: +r.q.x.toFixed(2), z: +r.q.z.toFixed(2), h: +r.q.h.toFixed(2), ...(r.knot ? { knot: r.knot } : {}) } : null });

  // ── one on a rope ──
  function put(id, how, at, knot = null) {
    const m = T.of(id), a = entry(id, m); if (!m || !m.tame || !a) return null; const A = { long: a.long, half: a.half, r: Math.max(0.12, a.wide / 2), walk: m.walk || 1.2, top: m.top || 5, turn: m.turn || 0.8 }, r = { id, how, A, knot, q: { x: at?.x ?? a.x, z: at?.z ?? a.z, h: at?.h ?? a.heading, v: 0, mood: 'idle' }, W: null, K: null, S: null, long: 0, acc: 0, drawn: -9, shapes: [], look: 0, k: 1, foe: null, pull: 0 };
    r.q.after = (B) => paint(r, B); on.set(id, r); walks(r); T.lead(id, () => r.q, { graze: how === 'tied' ? R.grazes : 0 }); return r;
  }
  function walks(r) { const A = { ...r.A, x: r.q.x, z: r.q.z, h: r.q.h }; if (r.how === 'lead') { r.K = null; r.W = makeLed({ ...A, nose: R.nose }); } else { r.W = null; r.K = makeTether({ ...A, knot: r.knot, reach: R.tied[0] + R.tied[1] * r.A.long }); } r.S = null; r.long = 0; }
  // (`pack`: the rope comes back to it; with no room there it is owed, and comes as soon as there is)
  // (the loop goes with the body it is round, when that is seen through: seethrough.js B.hung)
  function hung(r, B) { if (r.round === B) return; r.round?.hung?.delete(r.ring); r.round = B; if (B) (B.hung ||= new Set()).add(r.ring); }
  function let_(r, order = '') { on.delete(r.id); hung(r, null); T.lead(r.id); T.note(r.id, { rope: null }); r.tube?.dispose(); r.ring?.dispose(); r.post?.dispose(); if (order) T.order(r.id, order, order === 'follow' ? { who: 0 } : order === 'home' ? { x: G.lab.x, z: G.lab.z } : {}); if (carry.fits('rope', 1) >= 1) carry.give('rope', 1); else owed++; if (J && J.id === r.id) J = null; G.saved(); }

  // ── what the keys do ── each is so from the press on
  function start(id) { if (J || inHand() || T.led(id) || !ropes() || carry.open || gather.ask.isOpen) return false; const m = T.of(id); if (!m || !m.tame || m.hurt || !entry(id, m)) return false; if (gather.job) gather.letGo(); if (carry.hand) carry.hold(null); if (!paid()) return false; const r = put(id, 'lead'); if (!r) { carry.give('rope', 1); return false; } r.k = 0; T.order(id, 'follow', { who: 0 }); note(r); J = { id, what: 'loop', t: 0, long: R.loop }; play('knot tied', r.mid ? V.set(...r.mid) : S.over(id) || me.pos); G.saved(); return true; }
  function tie(post) { const r = inHand(); if (!r || J || post.taken) return false; r.how = 'tied'; r.knot = { x: +post.x.toFixed(2), z: +post.z.toFixed(2), r: +post.r.toFixed(3), y: +(floor(post.x, post.z) + Math.min(R.high, post.tall ?? 9)).toFixed(2) }; walks(r); r.post?.dispose(); r.post = null; T.lead(r.id, () => r.q, { graze: R.grazes }); T.order(r.id, 'stay', { x: r.q.x, z: r.q.z }); note(r); r.tight = true; J = { id: r.id, what: 'tie', t: 0, long: R.tie }; play('knot tied', V.set(r.knot.x, r.knot.y, r.knot.z)); G.saved(); return true; }
  function loosen(r) { r.how = 'lead'; r.knot = null; walks(r); r.post?.dispose(); r.post = null; T.lead(r.id, () => r.q, { graze: 0 }); T.order(r.id, 'follow', { who: 0 }); note(r); G.saved(); }
  function untie(id) { const r = on.get(id); if (!r || r.how !== 'tied' || J || inHand()) return false; const k = r.knot; loosen(r); r.tight = true; /* (it is heard coming taut only once it has hung slack again: not in the same moment as the knot) */ if (carry.hand) carry.hold(null); J = { id, what: 'untie', t: 0, long: R.off, at: [k.x, k.y, k.z] }; play('knot loosed', V.set(k.x, k.y, k.z)); G.saved(); return true; }
  function off(id) { const r = on.get(id); if (!r || J) return false; if (carry.fits('rope', 1) < 1) { carry.room(); return false; } play('knot loosed', r.mid ? V.set(...r.mid) : S.over(id) || me.pos); let_(r, r.how === 'lead' ? 'follow' : 'stay'); return true; }

  // ── what a rope can be tied to ── a trunk, a post of a fence, a leg of the lookout: { x, z, r, tall }
  function stand(p) {
    const N = isle.near(p.x, p.z, R.reach + 1.5), out = N.trunks.filter((t) => t.r >= R.thin && t.r <= R.wide).map((t) => ({ x: t.x, z: t.z, r: t.r }));
    for (const f of N.fences || []) { if (f.open || !f.half) continue; for (const s of [-1, 1]) out.push({ x: f.x + Math.sin(f.heading) * f.half * s, z: f.z + Math.cos(f.heading) * f.half * s, r: Math.min(0.08, f.r || 0.08), tall: 0.8 }); }
    for (const b of G.of.stations?.all?.('lookout') || []) if (!b.up && Math.hypot(b.x - p.x, b.z - p.z) < 5) for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [x, z] = toWorld(b, i * 1.32, j * 1.02); out.push({ x, z, r: 0.1 }); } return out;
  }
  function posts(p) {
    let best = null, least = R.reach; for (const q of stand(p)) { const d = Math.hypot(q.x - p.x, q.z - p.z) - q.r; if (d < least) { least = d; best = q; } } return best;
  }
  const more = {
    get busy() { return !!J; }, get arms() { return !!J; },
    here(p, out) {
      if (J || S.mount?.on || S.job || G.of.eggs?.arms) return; const mine = inHand();
      if (mine && !mine.drops) { const q = posts(p); if (q) out.push({ kind: 'tie', id: 'tie', x: q.x, z: q.z, r: q.r, reach: R.reach, last: -1.2, /* (with an animal in your hand a trunk is first of all what it can be tied to) */ use: true, by: more, post: q }); }
      for (const r of on.values()) {
        if (r.how === 'tied' && Math.hypot(r.knot.x - p.x, r.knot.z - p.z) - r.knot.r < R.reach) out.push({ kind: 'untie', id: 'knot' + r.id, x: r.knot.x, z: r.knot.z, r: r.knot.r, reach: R.reach, last: -1.2, use: true, by: more, r1: r });
        const d = Math.hypot(r.q.x - p.x, r.q.z - p.z); if (d < r.A.long / 2 + 2.2) out.push({ kind: 'loose', id: 'rope' + r.id, beast: r.id, x: r.q.x, z: r.q.z, r: r.A.r + 0.3, heading: r.q.h, half: r.A.half * 0.9, reach: 1.5, last: 1.4, use: true, by: more, r1: r });
      }
    },
    sign(t, Q) {
      if (t.kind === 'tie') { const m = inHand(); if (!m) return null; Q.at = V3(t.x, floor(t.x, t.z) + Math.min(R.high, t.post.tall ?? 9) + 0.3, t.z); Q.text = 'Tie up ' + nameOf(m.id); return Q; }
      const r = t.r1; if (!on.has(r.id)) return null; if (t.kind === 'untie') { Q.at = V3(r.knot.x, r.knot.y + 0.3, r.knot.z); Q.text = inHand() ? 'You have one on a rope' : 'Untie ' + nameOf(r.id); Q.dull = !!inHand(); return Q; }
      Q.at = S.over(r.id) || V3(r.q.x, floor(r.q.x, r.q.z) + 1.4, r.q.z); Q.aside = 30; Q.text = 'Take the rope off'; return Q;
    },
    use(t) { if (t.kind === 'tie') tie(t.post); else if (t.kind === 'untie') untie(t.r1.id); else off(t.r1.id); },
    // (your two hands at it: you stand, and look at it. Walk on, and they are done: the rope is where it is already)
    before(dt, o, push) {
      if (!J) return null; const r = on.get(J.id); J.t += dt; if (!r || J.t >= J.long || (push && J.t > 0.25) || carry.open) { if (r) r.k = 1; J = null; return null; } const p = J.what === 'loop' ? r.mid : J.what === 'tie' ? [r.knot.x, r.knot.y, r.knot.z] : J.at; const yaw = p ? Math.atan2(p[0] - me.pos.x, p[2] - me.pos.z) : me.heading; if (p) { AIM.set(...p); me.moves.look = AIM; }
      return { ...o, move: NONE, run: false, yaw, face: me.turning?.on || Math.abs(wrap(yaw - me.heading)) > 0.3 ? yaw : null };
    },
    update() {},
    // your partner: a hunter at one that is tied, and nobody at its knot: they go and let it go
    mate(dt = 1 / 60) {
      if (now < rescue.till) return null; let best = null; for (const r of on.values()) { if (r.how !== 'tied' || !r.foe) continue; const d = Math.hypot(r.knot.x - partner.pos.x, r.knot.z - partner.pos.z); if (d < R.mate && Math.hypot(r.foe.x - r.knot.x, r.foe.z - r.knot.z) > R.brave && Math.hypot(me.pos.x - r.knot.x, me.pos.z - r.knot.z) > 3 && (!best || d < best[0])) best = [d, r]; }
      if (!best) { rescue.t = 0; return null; } const [d, r] = best, face = Math.atan2(r.knot.x - partner.pos.x, r.knot.z - partner.pos.z), far = r.knot.r + 0.6; if (d < far + 0.35) { rescue.t += dt; if (rescue.t > R.off) { rescue.t = 0; play('knot loosed', V.set(r.knot.x, r.knot.y, r.knot.z)); let_(r, 'home'); carry.word(nameOf(r.id) + ' was let go'); rescue.till = now + 4; } return { to: null, v: 0, face, look: V3(r.knot.x, r.knot.y, r.knot.z) }; }
      return { to: [r.knot.x + (partner.pos.x - r.knot.x) / d * far, r.knot.z + (partner.pos.z - r.knot.z) / d * far], v: 3.6, face, look: null };
    },
  }; const AIM = V3(), rescue = { t: 0, till: -9 };
  gather.more.push(more);
  S.roped = (id) => on.get(id)?.how || '';          // ('lead', 'tied' or '': your animals' page tells one on a rope neither to come nor to stay)
  S.seconds.push((id) => (!J && ropes() && !inHand() && !T.led(id) && !T.of(id)?.hurt && !G.of.eggs?.arms && entry(id) ? { text: 'Lead', act: () => start(id), code: 'KeyL', letter: 'L' } : null));

  // ── your left hand ── held a little out and before you, the rope through it; drawn back as the rope comes taut. In your own frame, so that it goes with you; and only while nobody else has your hands
  const Q = { local: true, hands: [V3(), null], palms: [V3(), V3(0, -1, 0)], fingers: [V3(), V3(0, 0, 1)], elbows: [V3(0.55, -0.6, -0.6), V3(-0.55, -0.6, -0.6)], share: [0, 0] }, Q2 = { hands: [V3(), V3()], palms: [V3(), V3()], fingers: [V3(), V3()], elbows: [V3(), V3()], share: [0, 0] }, wristL = me.c.bones.WristL, wristR = me.c.bones.WristR; let held = 0, both = 0, wasQ = null, looks = false;
  function hands(dt) {
    const M = me.moves, r = inHand(), mine = !M.hold || M.hold === wasQ; both = clamp(both + (J ? dt : -dt) / 0.25); held = clamp(held + (r && !r.drops && (!J || J.what !== 'loop') ? dt : -dt) / 0.35); if (J) looks = true; else if (looks) { M.look = null; looks = false; }
    if (!mine) { wasQ = null; both = held = 0; return; } let q = null;
    if (both > 0.02 && J) {
      // (both on the work: as far toward it as your arms go)
      const s = on.get(J.id), p = J.what === 'loop' ? s?.mid : J.what === 'tie' ? s && [s.knot.x, s.knot.y, s.knot.z] : J.at; if (p) {
        const h = me.heading, f = [Math.sin(h), Math.cos(h)], y0 = me.drawnY + 1.36 * size, u = J.t / J.long, toss = J.what === 'loop' ? ss(u / 0.35) * (1 - ss((u - 0.75) / 0.25)) : ss(u / 0.3) * (1 - ss((u - 0.8) / 0.2)), dx = p[0] - me.pos.x, dy = clamp(p[1], me.drawnY + 0.75, me.drawnY + 1.7) - y0, dz = p[2] - me.pos.z, d = Math.hypot(dx, dy, dz) || 1, reach = Math.min(0.5 * size, d - 0.1), wob = J.what === 'loop' ? 0 : 0.03 * Math.sin(J.t * 17);
        for (const i of [0, 1]) { const side = (i ? -1 : 1) * (J.what === 'loop' ? 0.17 : 0.07 + (i ? wob : -wob)); Q2.hands[i].set(me.pos.x + dx / d * reach + f[1] * side, y0 + dy / d * reach + (i ? wob : -wob), me.pos.z + dz / d * reach - f[0] * side); Q2.palms[i].set(-f[1] * (i ? -1 : 1), -0.3, f[0] * (i ? -1 : 1)).normalize(); Q2.fingers[i].set(f[0], 0.15, f[1]).normalize(); Q2.elbows[i].set(f[1] * (i ? -1 : 1) * 0.5 - f[0] * 0.2, -0.8, -f[0] * (i ? -1 : 1) * 0.5 - f[1] * 0.2); Q2.share[i] = toss; } q = Q2; }
    } else if (held > 0.02 && r) { const k = ss(held), t = r.pull; Q.hands[0].set((0.27 + 0.05 * t) * size, (0.98 - 0.04 * t) * size, (0.13 - 0.3 * t) * size); Q.palms[0].set(-1, -0.2, 0).normalize(); Q.fingers[0].set(-0.1, -0.35, 0.95 - 1.5 * t).normalize(); Q.share[0] = k * 0.92; q = Q; }
    M.hold = q; wasQ = q;
  }
  const palm = (o) => { wristL.getWorldPosition(o); wristL.parent.getWorldPosition(W); return o.add(W.sub(o).normalize().multiplyScalar(-0.075)); };

  // ── each frame, before the picture ──
  // (how fast you go is measured where you are: in a saddle or carried you go as well)
  const last = V3(NaN); let pace = 0;
  let ready = false;
  function step(dt) {
    now += dt; if (dt > 0) { const v = last.x === last.x ? Math.hypot(me.pos.x - last.x, me.pos.z - last.z) / dt : 0; pace += ((v > 14 ? 0 : v) - pace) * Math.min(1, dt * 12); last.copy(me.pos); } if (owed && !J && carry.fits('rope', 1) >= 1) { owed--; carry.give('rope', 1); }
    if ((looked -= dt) <= 0) { looked = 0.5; census(); if (!ready && T.list().some((m) => m.tame)) { ready = true; isle.hangs?.(makeTube(ropeStuff(), { most: 3, sides: 3 })); } }          // (what draws a rope is made ready with the first animal that is yours, not with the first rope)
    if (S.mount?.on && on.has(S.mount.on)) let_(on.get(S.mount.on), 'follow');          // (you got up on it)
    for (const r of [...on.values()]) {
      r.acc += dt; if (r.k < 1 && !(J && J.id === r.id && J.what === 'loop')) r.k = 1;
      if ((r.look -= dt) <= 0) { r.look = 0.25; const near = Math.hypot(r.q.x - me.pos.x, r.q.z - me.pos.z) < 90; r.shapes = near ? ways.near(r.q.x, r.q.z).filter((s) => s.beast !== r.id && !(r.A.long > 3 && (s.low || (s.r < 0.12 && !s.half)))) : []; r.shapes.push({ x: G.lab.x, z: G.lab.z, r: G.lab.r }); }
      const folk = [{ x: partner.pos.x, z: partner.pos.z, r: 0.3 }, { x: me.pos.x, z: me.pos.z, r: 0.34 }], shapes = [...r.shapes, ...folk]; let s;
      const B = G.of.ropes?.bridge, over = B?.over; if (over?.has(r.id)) { r.drops = false; r.why = ''; r.high = 0; r.still = 0; if (now - r.drawn > 0.4) { r.tube?.show(false); r.ring?.show(false); } continue; }          // (crossing.js walks it over the boards behind you)
      if (r.how === 'lead') {
        // (into the lab, up a ladder, and with a big one over a bridge, you go without it: the end is let fall, and it waits; near it again you have the rope in your hand. Over the bridge without it, you have the rope with you, and it comes round to you as one does that follows you: by a ford)
        if (r.why && over && !B.stands(me) && over.apart(r.q)) { let_(r, 'follow'); continue; }
        const high = me.pos.y - isle.heightAt(me.pos.x, me.pos.z) > 0.7 && !S.mount?.on && !(over?.small(r.id) && B.stands(me)), in_ = G.indoors ? G.indoors(me.pos) : atLab(G.lab, me.pos), gap = Math.hypot(me.pos.x - r.q.x, me.pos.z - r.q.z) - r.W.keep, was = r.drops; r.high = high ? (r.high || 0) + dt : 0; r.why = in_ ? 'in' : r.high > 0.35 ? 'high' : gap > 9 ? 'far' : was && (gap > 2.2 || [...on.values()].some((q) => q !== r && q.how === 'lead' && !q.drops)) ? r.why : ''; r.drops = !!r.why;          /* (a step up on a stone is not a ladder) */ if (r.drops && !was && r.end) { r.drop = [me.pos.x, isle.heightAt(me.pos.x, me.pos.z) + 0.02, me.pos.z]; const d = Math.hypot(r.drop[0] - r.q.x, r.drop[2] - r.q.z), k = Math.min(1, (r.W.keep + 0.6) / d); r.drop = [r.q.x + (r.drop[0] - r.q.x) * k, 0, r.q.z + (r.drop[2] - r.q.z) * k]; r.drop[1] = isle.heightAt(r.drop[0], r.drop[2]) + 0.02; }
        if (gap > 40 && !in_) { let_(r, 'follow'); continue; }          // (carried off to your bed, or gone far without it: it finds you by itself, and the rope is with you)
        s = r.W.step(dt, { you: r.drops ? { x: r.q.x + Math.sin(r.q.h) * r.W.keep, z: r.q.z + Math.cos(r.q.h) * r.W.keep, speed: 0 } : { x: me.pos.x, z: me.pos.z, speed: pace }, shapes, wait: r.drops || (J && J.id === r.id) }); r.q.mood = s.v < 0.05 && pace < 0.2 && (r.still = (r.still || 0) + dt) > 6 ? 'graze' : 'idle'; if (s.v > 0.05 || pace > 0.2) r.still = 0;
      } else { s = r.K.step(dt, { shapes, can: (x, z) => isle.waterDepthAt(x, z) < 0.45, foe: r.foe }); r.q.mood = s.eats ? 'graze' : 'idle'; }
      const w = isle.waterDepthAt(s.x, s.z), up = Math.max(0, w - r.A.long * 0.2); r.q.x = s.x; r.q.z = s.z; r.q.h = s.h; r.q.v = Math.min(s.v, (s.made ?? s.v) + 0.35); r.up = (r.up || 0) + (up - (r.up || 0)) * Math.min(1, dt * 4); r.q.y = r.up > 0.01 ? isle.heightAt(s.x, s.z) + r.up : undefined;
      if (now - r.drawn > 0.4) { r.tube?.show(false); r.ring?.show(false); r.post?.show(false); }
    }
    hands(dt); if ((told -= dt) <= 0) { told = 6; for (const r of on.values()) note(r); }
  }
  // (twice a second: who died, who was on a rope when the game was shut, and what hunts one that is tied)
  function census() {
    for (const r of [...on.values()]) { const m = T.of(r.id); if (!m || !m.tame) { r.gone = (r.gone || 0) + 1; if (r.gone > 3) let_(r); continue; } r.gone = 0; r.foe = null;
      // (the tree it was tied to is cut, or that piece of fence is down: its rope is loose, and lies there till you come for it)
      if (r.how === 'tied' && now > 8 && Math.hypot(r.knot.x - me.pos.x, r.knot.z - me.pos.z) < 40) { r.none = stand(r.knot).some((q) => Math.hypot(q.x - r.knot.x, q.z - r.knot.z) < 0.4) ? 0 : (r.none || 0) + 1; if (r.none > 2) { r.none = 0; loosen(r); r.why = 'far'; r.drops = true; r.drop = [r.q.x + Math.sin(r.q.h) * (r.W.keep + 0.6), 0, r.q.z + Math.cos(r.q.h) * (r.W.keep + 0.6)]; r.drop[1] = isle.heightAt(r.drop[0], r.drop[2]) + 0.02; } }
      if (r.how === 'tied' && G.scare() !== 'friendly') for (const a of isle.near(r.q.x, r.q.z, R.afraid, 'animals').animals) if (a.meat && !a.young && a.long > 1.6 && a.id !== r.id && !a.led && !/rest|sleep/.test(a.doing || '') && !calm(isle, a.id) && (!r.foe || Math.hypot(a.x - r.q.x, a.z - r.q.z) < Math.hypot(r.foe.x - r.q.x, r.foe.z - r.q.z))) r.foe = { x: a.x, z: a.z }; }
    for (const m of T.list()) { const n = m.tame && !on.has(m.id) && m.x != null ? T.note(m.id).rope : null; if (!n || !m.model) continue; if (n.how === 'tied' && n.knot) put(m.id, 'tied', n, n.knot); else if (!inHand()) { const q = atLab(G.lab, me.pos) ? doorSpot(G.lab, 1) : { x: me.pos.x - Math.sin(me.heading) * 5, z: me.pos.z - Math.cos(me.heading) * 5 }; put(m.id, 'lead', { x: q.x, z: q.z, h: me.heading }); } }
  }

  // ── the rope as it is seen ── laid from its body as it is drawn this very frame (taming.js calls it once its pose is on)
  const M4 = new THREE.Matrix4(), ringAt = new Float64Array(27 * 3), bones = new WeakMap(); const boneOf = (B, n) => { let m = bones.get(B); if (!m) { m = {}; B.o.traverse((o) => { if (o.isBone) m[o.name] = o; }); bones.set(B, m); } return m[n]; };
  function paint(r, B) {
    const F = loopOf(B.M); if (!F) return; if (!r.ring) { r.ring = makeTube(ropeStuff(), { most: 24, sides: 5, thick: ROPES.thick * 1.15 }); scene.add(r.ring); } const n = ROPED.value; if (r.tube && r.tube.pieces !== n) { r.tube.dispose(); r.tube = null; r.S = null; } if (!r.tube) { r.tube = makeTube(ropeStuff(), { most: n + 2, sides: n > 16 ? 6 : 4, thick: ROPES.thick }); r.tube.pieces = n; scene.add(r.tube); } r.drawn = now;
    const bone = boneOf(B, F.bone), head = boneOf(B, F.head), hips = boneOf(B, 'pelvis') || bone, chest = boneOf(B, 'chest') || hips; bone.updateWorldMatrix(true, false); M4.copy(bone.matrixWorld); const N = F.ring.length, k = r.k = J && J.id === r.id && J.what === 'loop' ? ss((J.t / J.long - 0.3) / 0.5) : 1, mid = V.set(...F.mid).applyMatrix4(M4); r.mid = [mid.x, mid.y, mid.z]; let low = 0;
    // (the loop flies: from between your hands, small, to its neck, over its nose, and falls into its place)
    const from = k < 1 ? palm(V3()).add(wristR.getWorldPosition(W)).multiplyScalar(0.5) : null; let hx = 0, hy = 0, hz = 0; if (from && head) { head.getWorldPosition(W); hx = W.x - mid.x; hy = W.y - mid.y; hz = W.z - mid.z; }
    for (let i = 0; i < N; i++) { W.set(...F.ring[i]).applyMatrix4(M4); let x = W.x, y = W.y, z = W.z; const dx = x - r.mid[0], dy = y - r.mid[1], dz = z - r.mid[2], l = Math.hypot(dx, dy, dz) || 1, g = ROPES.thick * 0.8 / l; x += dx * g; y += dy * g; z += dz * g; if (from) { const a = i / N * 2 * Math.PI, over = Math.sin(k * Math.PI) * (1 - k * 0.4), wide = 1 + 0.9 * Math.sin(k * Math.PI); x = r.mid[0] + dx * wide + hx * over * 1.5; y = r.mid[1] + dy * wide + hy * over * 1.3 + over * 0.25; z = r.mid[2] + dz * wide + hz * over * 1.5; const u = Math.min(1, k * 1.6), px = from.x + Math.cos(a) * 0.16 * Math.cos(me.heading), py = from.y - 0.12 + Math.sin(a) * 0.17, pz = from.z - Math.cos(a) * 0.16 * Math.sin(me.heading); x = px + (x - px) * u; y = py + (y - py) * u; z = pz + (z - pz) * u; } ringAt[i * 3] = x; ringAt[i * 3 + 1] = y; ringAt[i * 3 + 2] = z; if (y < ringAt[low * 3 + 1] - 0.001) low = i; }
    r.ring.lay(ringAt, N, { closed: true }); hung(r, k < 1 ? null : B);
    // (the end in your hand, on the ground where you let it fall, or at the knot; and how long the rope is: as far as that is when it stands behind you, and some)
    const a = [ringAt[F.knot * 3], ringAt[F.knot * 3 + 1], ringAt[F.knot * 3 + 2]], untied = J && J.id === r.id && J.what !== 'loop' ? ss(J.t / J.long / 0.5) : 1; if (r.how === 'tied') { const dx = a[0] - r.knot.x, dz = a[2] - r.knot.z, d = Math.hypot(dx, dz) || 1; r.end = [r.knot.x + dx / d * (r.knot.r + 0.02), r.knot.y, r.knot.z + dz / d * (r.knot.r + 0.02)]; if (untied < 1) { palm(V); r.end = r.end.map((v, i) => V.getComponent(i) + (v - V.getComponent(i)) * untied); } } else if (r.drops && r.drop) r.end = r.drop; else { palm(V); r.end = [V.x, V.y, V.z]; if (untied < 1 && J.at) r.end = r.end.map((v, i) => J.at[i] + (v - J.at[i]) * untied); }
    if (!r.long) { const fwd = (r.mid[0] - r.q.x) * Math.sin(r.q.h) + (r.mid[2] - r.q.z) * Math.cos(r.q.h); r.long = r.how === 'tied' ? R.tied[0] + R.tied[1] * r.A.long + 0.1 : Math.max(1.5, Math.hypot(r.W.keep - fwd, a[1] - me.drawnY - 0.95) + R.slack); } if (!r.S) r.S = makeStrand({ n, long: r.long, tail: Math.max(2, Math.round(n * 0.12)) }); r.S.long = r.long;
    const body = me.pos, gx = me.drawnY, clear = [{ a: [body.x, gx + 0.2, body.z], b: [body.x, gx + 1.5, body.z], ra: 0.2, rb: 0.2 }]; hips.getWorldPosition(V); chest.getWorldPosition(W); clear.push({ a: [V.x, V.y, V.z], b: [W.x, W.y, W.z], ra: r.A.r * 0.85, rb: r.A.r * 0.75 }); if (head) { head.getWorldPosition(V); clear.push({ a: [...r.mid], b: [V.x, V.y, V.z], ra: F.r * B.s * 0.92, rb: F.r * B.s * 0.8 }); }
    if (k < 1) { if (!r.S.lain) { r.S.lay(a, r.end); r.S.lain = true; } } r.S.step(r.acc, a, r.end, { ground: isle.heightAt, clear }); { const p = r.S.pull; if (p > 0.8 && !r.tight) { r.tight = true; const i = (n >> 1) * 3; play('rope tight', V.set(r.S.p[i], r.S.p[i + 1], r.S.p[i + 2]), { k: clamp(0.5 + (p - (r.was ?? p)) / Math.max(0.01, r.acc) * 0.25, 0.5, 1) }); } else if (p < 0.4) r.tight = false; r.was = p; } r.acc = 0; r.pull += (r.S.pull - r.pull) * 0.15; r.tube.lay(r.S.p, n);
    if (r.how === 'tied' && !r.post) { r.post = makeTube(ropeStuff(), { most: 40, sides: 5, thick: ROPES.thick * 1.1 }); scene.add(r.post); const at = [], c = r.knot, m = 38; for (let i = 0; i < m; i++) { const w = i / (m - 1) * Math.PI * 4; at.push(c.x + Math.sin(w) * (c.r + 0.014), c.y + (i / (m - 1) - 0.5) * 0.05, c.z + Math.cos(w) * (c.r + 0.014)); } r.post.lay(at, m); } if (r.post) r.post.show(true);
  }

  return {
    on, start, tie, untie, off, get inHand() { return inHand(); }, posts, step, above() { for (const r of on.values()) r.q.v = 0; }, get busy() { return !!J; }, aside() { if (!J) return false; const r = on.get(J.id); if (r) r.k = 1; J = null; both = 0; return true; },
    plain: () => { for (const r of on.values()) note(r); return owed ? { owed } : {}; },
  };
}
