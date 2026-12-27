// THE LOOKOUT (defence.js joins it; its numbers rules_defence.js `lookout`): a platform of logs on four braced legs, higher than the pointed logs of a wall, with a rail round it and a ladder up its front.
// Walk to the ladder and you are on your way up; walk about up there, see over the wall and shoot over it; walk to the ladder again and you climb down. On a night when something hunts your partner climbs up
// and keeps watch, if you are down below. No key and nothing on the screen but one sign at its foot.
//   makeLookout(D) -> { step(dt), mate(dt), high(P): metres over the ground someone stands, or 0, up(P): the lookout they are on }
// How somebody can stand up there: stops.js W.deck, the one floor of this game that is not the ground's or the lab's: deck.move(pos, dx, dz) -> metres gone, or null: not mine; deck.at(P) -> its height, or null.
import * as THREE from 'three';
import { Maker, T, CELL as C, lash } from '../../labs/holo-ui/items.js?v=5';
import { real, round, plank, stones } from './kinds.js?v=2';
import { DEFENCE } from './rules_defence.js?v=1';
import { toOwn, toWorld, headingOf } from '../../labs/dino/footprint.js?v=1';

const K = DEFENCE.lookout, V3 = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), NONE = { x: 0, y: 0, mag: 0 };
// the ladder: its foot out in front, its top in the gap of the rail; a rung every so many metres
export const LADDER = { foot: K.deep / 2 + 0.62, top: K.deep / 2 + 0.06, wide: 0.46, rung: 0.29 };
// where someone climbing is, k from 0 (on the ground) to 1 (up): [z in front of its middle, height]          the last of it is a step in onto the boards
export function climbAt(k) { const u = clamp(k / 0.86), s = clamp((k - 0.86) / 0.14), y = K.floor * u; return [(LADDER.foot + 0.3) + (LADDER.top + 0.3 - LADDER.foot - 0.3) * u + (K.deep / 2 - 0.45 - LADDER.top - 0.3) * ss(s), y]; }
// kept on the boards: a place up there, in the lookout's own plan -> [x, z, wants down]
export function onBoards(x, z, inset = 0.34) { const hw = K.wide / 2 - inset, hd = K.deep / 2 - inset; return [clamp(x, -hw, hw), clamp(z, -hd, hd), z > hd + 1e-6 && Math.abs(x) < LADDER.wide * 0.75]; }

export function makeLookout(D) {
  const { G, S } = D, { isle, me, partner, view, input, sounds, ways, carry } = G, on = new Map(), H = K.floor, HW = K.wide / 2, HD = K.deep / 2;
  const model = (foot) => {
    const m = new Maker(), s = foot.seed, g = (x, z) => foot.ground(x, z) - 0.28, L = [[-1, -1], [1, -1], [1, 1], [-1, 1]], low = ([i, j]) => [i * (HW + 0.1), j * (HD - 0.02)], hi = ([i, j], y) => { const [x, z] = low([i, j]), k = y / H; return [x + (i * (HW - 0.08) - x) * k, z + (j * (HD - 0.1) - z) * k]; };
    // four legs a little splayed, on up past the boards to carry the rail
    L.forEach((c, i) => { const [x, z] = low(c), [x1, z1] = hi(c, H + K.rail + 0.12); round(m, V3(x, g(x, z), z), V3(x1, H + K.rail + 0.12, z1), 0.105, 0.075, s + i, { ends: [false, true] }); });
    const at = (c, y) => { const [x, z] = hi(c, y); return V3(x, y, z); }, tie = (a, b, r, k) => round(m, a, b, r, r * 0.85, s + k), bind = (p, r = 0.11) => { m.at(T(p.x, p.y, p.z)); lash(m, 0, r, 4, C.cord, 0.028); m.end(); };
    // crossed poles on three of its sides, lashed where they meet the legs; bearers under the boards
    for (const [a, b, k] of [[0, 1, 10], [0, 3, 12], [1, 2, 14]]) { const out = V3((L[a][0] + L[b][0]) / 2, 0, (L[a][1] + L[b][1]) / 2).normalize().multiplyScalar(0.1); tie(at(L[a], 0.5).add(out), at(L[b], H - 0.45).add(out), 0.045, k); tie(at(L[b], 0.5).add(out.clone().multiplyScalar(1.7)), at(L[a], H - 0.45).add(out.clone().multiplyScalar(1.7)), 0.042, k + 1); } for (const c of L) { bind(at(c, 0.5)); bind(at(c, H - 0.45), 0.102); bind(at(c, H - 0.16), 0.1); bind(at(c, H + K.rail), 0.092); }
    for (const z of [-HD + 0.1, HD - 0.1]) tie(V3(-HW - 0.18, H - 0.15, z), V3(HW + 0.18, H - 0.15, z), 0.075, 20 + z); for (const x of [-HW + 0.42, 0, HW - 0.42]) tie(V3(x, H - 0.09, -HD - 0.06), V3(x, H - 0.09, HD + 0.06), 0.05, 30 + x);
    // the boards: split logs side by side
    const n = 9, w = (K.deep + 0.1) / n; for (let i = 0; i < n; i++) plank(m, 0.02 * ((i * 7) % 3 - 1), H - 0.028, -HD - 0.05 + w * (i + 0.5), K.wide + 0.12 + 0.05 * ((i * 5) % 3 - 1), w - 0.014, 0.05, s + 40 + i);
    // the rail: two poles high on three sides, and in front on either side of the ladder
    for (const y of [H + K.rail * 0.5, H + K.rail]) { tie(at(L[0], y), at(L[1], y), 0.042, 50 + y); tie(at(L[0], y), at(L[3], y), 0.04, 52 + y); tie(at(L[1], y), at(L[2], y), 0.04, 54 + y); for (const i of [2, 3]) { const p = at(L[i], y); tie(p, V3(Math.sign(p.x) * (LADDER.wide / 2 + 0.09), y, p.z), 0.036, 56 + y + i); } } for (const x of [-1, 1]) { tie(V3(x * (LADDER.wide / 2 + 0.09), H - 0.05, HD - 0.1), V3(x * (LADDER.wide / 2 + 0.09), H + K.rail + 0.05, HD - 0.1), 0.045, 60 + x); }
    // the ladder: two poles and its rungs, bound on
    const gz = foot.ground(0, LADDER.foot), rail = (x) => tie(V3(x, gz - 0.12, LADDER.foot), V3(x, H + 0.72, LADDER.top - 0.13), 0.04, 70 + x); rail(-LADDER.wide / 2); rail(LADDER.wide / 2); for (let y = LADDER.rung; y < H - 0.05; y += LADDER.rung) { const z = LADDER.foot + (LADDER.top - LADDER.foot) * y / H; tie(V3(-LADDER.wide / 2 - 0.07, y, z), V3(LADDER.wide / 2 + 0.07, y, z), 0.022, 80 + y * 9); for (const x of [-LADDER.wide / 2, LADDER.wide / 2]) { m.at(T(x, y, z)); lash(m, 0, 0.05, 2, C.cord, 0.03); m.end(); } }
    const o = real(m), d = new Maker(); d.dark = true; if (stones(d, L.map(low), foot, { r: 0.14 })) { const g2 = new THREE.Group(); g2.add(o, real(d)); return g2; } return o;
  };
  const face = (b) => headingOf(b) + Math.PI;          // (climbing one looks in at it)

  // ── who is on it ── R: { b, P, k, dir (1 up, -1 down, 0 on the boards), x, z }
  function place(R) { const [z, y] = climbAt(R.k), p = R.dir === 0 ? [R.x, R.z] : [R.x * (R.dir > 0 ? 1 - ss(R.k * 4) : ss((R.k - 0.86) / 0.14)), z], w = toWorld(R.b, p[0], p[1]), g = isle.heightAt(w[0], w[1]); R.y = R.dir === 0 ? R.b.y + H : Math.max(R.b.y + y, R.k < 0.12 ? g : -1e9); R.P.pos.set(w[0], R.y, w[1]); }
  function begin(P, b, dir) { let R = on.get(P); if (R) { if (R.dir === dir) return R; R.dir = dir; return R; } R = { P, b, k: dir > 0 ? 0 : 1, dir, x: 0, z: 0, t: 0 }; if (dir > 0) R.x = toOwn(b, P.pos.x, P.pos.z)[0]; on.set(P, R); R.was = P.pos.clone(); return R; }
  function leave(R) { on.delete(R.P); R.P.moves.bed = null; R.P.moves.hold = null; const w = toWorld(R.b, 0, LADDER.foot + 0.42); R.P.pos.set(w[0], isle.heightAt(w[0], w[1]), w[1]); }
  // hands and feet on the rungs, one after the other
  const bodyOf = (R) => (R.body ||= { feet: [V3(0, 0, 0), V3(0, 0, 0)], pole: V3(0, 0, 0), ahead: V3(0, 0, 0), hands: [V3(0, 0, 0), V3(0, 0, 0)], palms: [V3(0, 0, 0), V3(0, 0, 0)], fingers: [V3(0, 0, 0), V3(0, 0, 0)], share: [0, 0] });
  function pose(R, dt) {
    const M = R.P.moves; if (R.dir === 0) { M.bed = null; M.hold = null; return; } const Q = bodyOf(R), h = face(R.b), s = Math.sin(h), c = Math.cos(h), up = Math.min(R.y - R.b.y, H), n = up / LADDER.rung, k = Math.min(ss(R.k / 0.1), 1 - ss((R.k - 0.84) / 0.12));
    const rung = (j, side, over) => { const y = j * LADDER.rung, z = LADDER.foot + (LADDER.top - LADDER.foot) * y / H, w = toWorld(R.b, side * (LADDER.wide / 2 - 0.08) * -1, z + over); return V3(w[0], R.b.y + y, w[1]); };
    // (each limb rests on its rung and goes on two at a time, the left hand with the right foot)
    const limb = (off, at0, side, over) => { const u = n + off, j = Math.floor(u / 2) * 2, f = u / 2 - Math.floor(u / 2), go = ss((f - 0.5) / 0.5), a = rung(j - off + at0, side, over), b2 = rung(j + 2 - off + at0, side, over + 0.1 * Math.sin(go * Math.PI)); return a.lerp(b2, go); };
    // (at height 0 the feet are on the ground: the rung a foot rests on is the one just under its height)
    Q.feet[0].copy(limb(0, 0, 1, 0.09)); Q.feet[1].copy(limb(1, 0, -1, 0.09)); for (const v of Q.feet) v.y = Math.max(v.y + 0.09, isle.heightAt(v.x, v.z) + 0.085); const top = R.b.y + H + 0.7; Q.hands[0].copy(limb(1, 5, 1, 0.02)); Q.hands[1].copy(limb(0, 5, -1, 0.02)); for (const v of Q.hands) v.y = Math.min(v.y, top); Q.pole.set(s, 0.2, c); Q.ahead.set(s, 0, c);
    for (const i of [0, 1]) { Q.palms[i].set(s, -0.35, c).normalize(); Q.fingers[i].set(s * 0.5, 0.85, c * 0.5).normalize(); Q.share[i] = k; } M.bed = { crouch: true, hipsStay: true, k, footK: k, lean: 0.1, roll: 0, feet: Q.feet, pole: Q.pole, out: 0.22, ahead: Q.ahead, legs: k }; M.hold = k > 0.02 ? Q : null;
    const r = Math.floor(n); if (R.rung !== r) { if (R.rung != null) sounds.play('part laid', { at: R.P.pos.clone().setY(R.y + 0.4) }); R.rung = r; }
  }
  function goes(R, dt, stay = false) { if (R.dir) { if (!stay) R.k = clamp(R.k + R.dir * dt / K.climb / 1.35); if (R.dir > 0 && R.k >= 1) { R.dir = 0; R.x = 0; R.z = climbAt(1)[0]; R.rung = null; } else if (R.dir < 0 && R.k <= 0) { leave(R); return false; } } place(R); pose(R, dt); return true; }
  const deck = {
    move(pos, dx, dz) { for (const R of on.values()) if (R.P.pos === pos) { if (R.dir) return 0; const [x, z] = toOwn(R.b, pos.x + dx, pos.z + dz), [bx, bz, down] = onBoards(x, z), was = [R.x, R.z]; R.x = bx; R.z = bz; if (down && R.P === me) { R.push = (R.push || 0) + 1; } else R.push = 0; place(R); return Math.hypot(R.x - was[0], R.z - was[1]); } return null; },
    at(P) { const R = on.get(P); return R ? R.y : null; },
  }; ways.deck = deck;

  // ── you ── at its foot and going toward it: up. Up there and going out at the gap: down
  const spot = (b) => toWorld(b, 0, LADDER.foot + 0.42), wayOf = (o) => { const y = o.yaw ?? view.yaw, mx = o.move.x, my = o.move.y; return Math.atan2(Math.sin(y) * my - Math.cos(y) * mx, Math.cos(y) * my + Math.sin(y) * mx); }; let rest = 0;
  const more = {
    get busy() { return on.has(me) && on.get(me).dir !== 0; }, get lifted() { return on.has(me); },
    here(p, out) { if (on.has(me)) return; for (const b of S.all('lookout')) { if (b.up) continue; const [x, z] = spot(b); if (Math.hypot(x - p.x, z - p.z) < 3) out.push({ kind: 'ladder', id: 'ladder' + b.id, x: toWorld(b, 0, LADDER.foot)[0], z: toWorld(b, 0, LADDER.foot)[1], r: 0.15, reach: 1.5, last: 0.1, use: true, by: more, b }); } },
    sign(t, Q) { const w = toWorld(t.b, 0, LADDER.foot - 0.1); Q.at = V3(w[0], t.b.y + 1.55, w[1]); if (on.get(partner)?.b === t.b && on.get(partner).dir) { Q.text = 'Wait for the ladder'; Q.dull = true; return Q; } Q.text = 'Climb up'; return Q; }, use(t) { if (!on.has(me) && !(on.get(partner)?.b === t.b && on.get(partner).dir)) begin(me, t.b, 1); },
    before(dt, o, push) {
      const R = on.get(me); if (!R) {
        rest -= dt; if (rest > 0 || !(o.move.mag > 0.3) || carry.open) return null; const a = wayOf(o); for (const b of S.all('lookout')) { if (b.up) continue; const [x, z] = toOwn(b, me.pos.x, me.pos.z); if (Math.abs(x) < 0.42 && z > LADDER.foot - 0.1 && z < LADDER.foot + 0.75 && Math.abs(wrap(a - face(b))) < 0.75 && !(on.get(partner)?.b === b && on.get(partner).dir)) { begin(me, b, 1); break; } } if (!on.has(me)) return null;
      }
      const Q = on.get(me); if (!S.recs.has(Q.b.id)) { leave(Q); return null; }
      if (Q.dir) { const a = o.move.mag > 0.3 ? wayOf(o) : null, along = a == null ? 0 : Math.cos(wrap(a - face(Q.b))); /* (pull back on the ladder and you go the other way) */ if (along < -0.6 && Q.dir > 0 && Q.k < 0.8) Q.dir = -1; else if (along > 0.6 && Q.dir < 0 && Q.k > 0.15 && Q.t > 0.4) Q.dir = 1; Q.t += dt; if (!goes(Q, dt)) { rest = 0.8; return { ...o, move: NONE, run: false }; } return { ...o, move: NONE, run: false, yaw: face(Q.b), face: Math.abs(wrap(face(Q.b) - me.heading)) > 0.05 ? face(Q.b) : null }; }
      place(Q); if ((Q.push || 0) > 4) { Q.push = 0; Q.dir = -1; Q.k = 1; Q.t = 0; } return o;
    },
    mate: () => null,
  };
  G.gather.more.push(more);

  // ── your partner keeps watch ── on a night when something hunts, or while the tower's alarm goes, if you are on the ground near by; and whenever they are told to (told: jobs.js `watch`), wherever you are
  let ask = 0; const hunted = () => { const N = G.of.danger?.night; return (N?.on && N.kind !== 'quiet') || (isle.hunters?.(G.lab.x, G.lab.z, 60) || []).length > 0; };
  const moves = (R, dt) => { const wait = R.dir < 0 && Math.abs(wrap(face(R.b) - partner.heading)) > 0.4; if (wait) { place(R); return { to: null, v: 0, face: face(R.b), look: null }; } if (!goes(R, dt)) { watch = null; ask = 6; return null; } return { to: null, v: 0, face: face(R.b), look: null }; };
  // (wanted elsewhere while they are up there: down its ladder first; null: they are on the ground)
  function down(dt) { const R = on.get(partner); if (!R) return null; R.asked = 0; if (R.dir >= 0) { if (!R.dir) R.k = 1; R.dir = -1; } return moves(R, dt); }
  function mate(dt, told = false) {
    const R = on.get(partner); if (R) R.asked = 0; const far = !told && Math.hypot(me.pos.x - G.lab.x, me.pos.z - G.lab.z) > 45, hunts = told || hunted(); if (!R) {
      if ((ask -= dt) > 0 && !watch) return null; ask = 1; if (!hunts || far || G.of.danger?.mate?.down) { watch = null; return null; } const b = S.all('lookout').find((q) => !q.up && on.get(me)?.b !== q); if (!b) { watch = null; return null; } watch = b; const to = spot(b), d = Math.hypot(to[0] - partner.pos.x, to[1] - partner.pos.z); watchT += dt; if ((d > 60 || watchT > 40) && !told) { watch = null; watchT = 0; ask = 30; return null; } if (d > 0.25) return { to, v: Math.min(3.2, 0.6 + d), face: null, look: null }; watchT = 0; if (Math.abs(wrap(face(b) - partner.heading)) > 0.25) return { to: null, v: 0, face: face(b), look: null }; begin(partner, b, 1); if (!told) sounds.say?.('ill keep watch', { at: () => G.people.headOf(partner, V3(0, 0, 0)) }); return { to: null, v: 0, face: face(b), look: null };
    }
    if (!S.recs.has(R.b.id)) { leave(R); return null; } if (R.dir === 0 && (far || !hunts)) { R.calm = (R.calm || 0) + dt; if (far || R.calm > 12) { R.dir = -1; R.k = 1; } } else R.calm = 0;
    if (R.dir) return moves(R, dt);
    // (up there: at the rail, looking where something moves, or out all round)
    place(R); pose(R, dt); const L = isle.hunters?.(R.P.pos.x, R.P.pos.z, 60) || [], q = L[0]; R.turn = (R.turn || 0) - dt; if (q) R.face = Math.atan2(q.x - partner.pos.x, q.z - partner.pos.z); else if (R.turn <= 0) { R.turn = 5 + Math.random() * 5; R.face = Math.atan2(partner.pos.x - G.lab.x, partner.pos.z - G.lab.z) + (Math.random() - 0.5) * 2.4; }
    return { to: null, v: 0, face: R.face, look: q ? V3(q.x, isle.heightAt(q.x, q.z) + 0.8, q.z) : null };
  }
  let watch = null, watchT = 0;
  S.kind('lookout', { tall: H + K.rail + 0.15, model, gone(b) { for (const R of [...on.values()]) if (R.b === b) leave(R); }, empty: (b) => ([...on.values()].some((R) => R.b === b) ? 'Somebody is up there' : {}), legs: () => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [i * HW, j * HD]) });
  // (called away while they are up there: down the ladder first)
  return { step(dt) { const R = on.get(partner); if (R && (R.asked = (R.asked || 0) + dt) > 0.6) { if (R.dir >= 0) { R.dir = -1; R.k = Math.min(R.k, 1); } goes(R, dt); } }, mate, down, watch: (dt) => mate(dt, true), cannot() { watch = null; ask = 30; }, high: (P) => { const R = on.get(P); return R ? R.y - isle.heightAt(P.pos.x, P.pos.z) : 0; }, up: (P) => on.get(P)?.b || null, on, begin };
}
