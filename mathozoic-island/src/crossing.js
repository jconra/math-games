// OVER A ROPE BRIDGE BEHIND YOU. DECIDED 2026-12-28 ("B: your small animals come over behind you, the big ones wait"). Who is small: up to labs/ecosystem-rt/tamerules.js `river.big` pounds' worth of weight, that one number.
// The island itself knows nothing of bridges. So the page walks a small one over: while you are on the bridge, or over it, each that goes with you walks to the foot of its steps by the island's own way and waits there for its
// turn; the first goes on when the boards before it are free, then the next, one at a time; on the other bank it goes along with you by itself again. One on a rope comes right behind you, and so does a baby at your heels.
// You turn round to one on the boards: it turns about and goes back before you. The walk is bridgesum.js makeOver; how the bridge gives under it is bridge.js's, `on`. A big one goes round by a ford, or waits: ecosystem-rt/tame.js waters.
//   makeCrossing(G, B) -> { step(dt), has(id): it is being walked over now, small(id), apart(p): you are over a bridge and that place is not, list }          B: { list, set(pos, r, s, t), off(pos), high(r, s), at(P): { r, s } | null }          bridge.js's own
import { place, own, makeOver, STEPS, OVER } from './bridgesum.js?v=2';
import { ROPES } from './rules_ropes.js?v=1';
const R = ROPES.bridge.over, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

export function makeCrossing(G, B) {
  const { isle, me, partner } = G, T = isle.tame, Q = new Map(), aside = new Map() /* who has stepped aside, and for whom */; let looked = 0, now = 0;
  const entry = (id, m) => (m && m.x != null ? isle.near(m.x, m.z, 1.5, 'animals').animals.find((a) => a.id === id) || null : null), baby = (id) => G.of.eggs?.babies?.list?.get(id) || null, rope = (id) => { const L = G.of.ropes?.lead?.on.get(id); return L && L.how === 'lead' ? L : null; };
  const past = (r, s) => (s < 0 ? -s : s > r.long ? s - r.long : 0), small = (m) => m.kg != null && m.kg <= T.rules.river.big;
  // which way you are going over it (from the bank you stepped on at), or have gone: 1, -1, or 0: you have nothing to do with it
  let going = null; function wayOf(r) { if (going) return going.r === r ? going.way : 0; const [ys, yt] = own(r, me.pos.x, me.pos.z); if (past(r, ys) > R.far || Math.abs(yt) > R.far || (ys > 0 && ys < r.long)) return 0; return ys >= r.long ? 1 : -1; }
  const height = (r) => (x, z) => { const [s, t] = own(r, x, z); return s > -STEPS && s < r.long + STEPS && Math.abs(t) < 1.8 ? B.high(r, s) : null; };

  function pick() {
    for (const m of T.list()) {
      if (!m.tame || m.order !== 'follow' || Q.has(m.id) || !small(m) || m.x == null || m.asleep || G.of.tame.S.mount?.on === m.id) continue; const lead = rope(m.id), kid = baby(m.id); if ((T.led(m.id) && !lead && !kid) || kid?.held || lead?.drops) continue;
      let best = null; for (const r of B.list) { if (!r.built || r.k < 1) continue; const [s, t] = own(r, m.x, m.z), w = wayOf(r); if (!w || Math.abs(t) > R.near || past(r, s) > R.near || (w > 0 ? s > r.long / 2 : s < r.long / 2)) continue; const d = Math.hypot(past(r, s), t); if (!best || d < best[0]) best = [d, r, w]; }
      if (best) { const a = entry(m.id, m); if (!a) continue; const c = { id: m.id, r: best[1], way: best[2], half: Math.max(0.2, a.long * R.body), wide: a.wide / 2, kg: m.kg, walk: Math.max(0.5, m.walk || 1.3), turn: m.turn || 0.8, W: null, asked: null, t: 0, n: best[0], lead, kid }; Q.set(m.id, c); }
    }
  }
  // (its place in the row before the steps, in line with them, the next behind the one before)
  function wait(c, i) { const L = row(c.r, c.way); let u = -STEPS - OVER.before; for (const o of L) { if (o === c) break; u -= o.half * 2 + R.apart; } u -= c.half; const [x, z] = place(c.r, c.way > 0 ? u : c.r.long - u, 0); return { x, z }; }
  const row = (r, way) => [...Q.values()].filter((c) => c.r === r && c.way === way && !c.W).sort((a, b) => a.n - b.n);
  function begin(c, a) {
    const L = c.lead, k = c.kid, from = L ? L.q : k ? k.q : { x: a.x, z: a.z, h: a.heading }; if (c.asked) { T.over(c.id); c.asked = null; } c.W = makeOver(c.r, { x: from.x, z: from.z, h: from.h, way: c.way, half: c.half, walk: c.walk, turn: c.turn });
    c.pos = { x: from.x, y: 0, z: from.z, beast: true, speed: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; } }; c.floor = height(c.r); if (k) { k.held = true; c.q = k.q; } else if (L) c.q = L.q; else { c.q = { x: from.x, z: from.z, h: from.h, v: 0, mood: 'idle', after() {} }; T.lead(c.id, () => c.q); } c.q.floor = c.floor;
  }
  const dirOf = (r) => Math.atan2(r.b[0] - r.a[0], r.b[2] - r.a[2]), turn = (c) => { c.way = -c.way; c.W.back(); };
  // (over it, or no longer to go over: it is the island's again, or the rope's, or at your heels)
  function done(c) {
    Q.delete(c.id); for (const [id, o] of aside) if (o === c) { aside.delete(id); T.over(id); } if (c.asked) T.over(c.id); if (!c.W) return; B.off(c.pos); const q = c.q; q.floor = undefined; q.y = undefined; q.look = null; if (c.kid) { c.kid.held = false; c.kid.H.leap(q.x, q.z, q.h); c.kid.pos.set(q.x, isle.heightAt(q.x, q.z), q.z); } else if (c.lead) { if (rope(c.id) === c.lead) c.lead.W.leap(q.x, q.z, q.h); } else T.lead(c.id);
  }
  // who is before it on the boards, as metres it may still go: people, and those of yours that went first
  function before(c) {
    const W = c.W.at, r = c.r; let room = Infinity; const see = (u, half) => { if (u > W.u + 0.05) room = Math.min(room, u - W.u - half - c.half); }; for (const P of [me, partner]) { const y = B.at(P); if (y && y.r === r) see(c.way > 0 ? y.s : r.long - y.s, 0.3 + R.gap); }
    for (const o of Q.values()) if (o !== c && o.r === r && o.W && (o.W.at.up || o.W.at.u > W.u)) see(o.way === c.way ? o.W.at.u : r.long - o.W.at.u, o.half + R.apart); return room;
  }
  // who stands in its way where it comes off, from the last boards to clear of the steps, as metres it may still go: it stops short of them; one of yours that only stands there with you steps aside for it
  function wayOff(c) {
    const W = c.W.at, r = c.r, end = r.long + STEPS, clear = end + c.half * 2 + R.clear + R.gap /* (as far as its nose comes) */; if (W.u < r.long - R.sees) return Infinity; let room = Infinity;
    const see = (x, z, h, half, wide) => { let hit = false; for (const k of half ? [-1, -0.5, 0, 0.5, 1] : [0]) { const [s, t] = own(r, x + Math.sin(h) * half * k, z + Math.cos(h) * half * k), u = c.way > 0 ? s : r.long - s; if (Math.abs(t) > c.wide + wide + 0.1 || u < W.u + 0.05 || u - wide > clear) continue; hit = true; room = Math.min(room, u - wide - R.gap - W.u - c.half); } return hit; };
    if (!B.at(me)) see(me.pos.x, me.pos.z, 0, 0, 0.3); /* (your partner steps aside without being asked) */
    const [ex, ez] = place(r, c.way > 0 ? end : -STEPS), wet = (q) => (isle.waterDepthAt(...q) || 0) > 0.1;
    for (const a of isle.near(ex, ez, c.half * 2 + 5, 'animals').animals) {
      if (a.id === c.id || Q.get(a.id)?.W || !see(a.x, a.z, a.heading, Math.max(0, (a.half || 0) - a.wide / 2), a.wide / 2)) continue; const m = T.of(a.id); if (!m?.tame || m.order !== 'follow' || T.led(a.id) || aside.has(a.id) || Q.has(a.id)) continue;
      const [, t] = own(r, a.x, a.z), off = c.wide + a.wide / 2 + (a.half || 1) + R.aside, spot = (k, on) => place(r, c.way > 0 ? end + on : -STEPS - on, k * off), k = t < 0 ? -1 : 1, to = [[k, 1], [-k, 1], [k, 4], [-k, 4]].map((q) => spot(...q)).find((q) => !wet(q)); if (to) { aside.set(a.id, c); T.over(a.id, { x: to[0], z: to[1] }); }
    }
    return room;
  }
  // (may it step on: nobody else of yours is on the boards, and your partner is not about to go first)
  function free(c) { for (const o of Q.values()) if (o !== c && o.r === c.r && o.W && o.W.at.up && !(o.lead || o.kid)) return false; if (c.lead) return true; const y = B.at(me); if (y && y.r === c.r && (c.way > 0 ? y.s : c.r.long - y.s) < (c.kid ? 0.6 : 2)) return false; const [ps, pt] = own(c.r, partner.pos.x, partner.pos.z), pu = c.way > 0 ? ps : c.r.long - ps; return !(pu < 0.5 && pu > -9 && Math.abs(pt) < 9 && c.t < R.mate); }
  function step(dt) {
    if (!T) return; now += dt; { const y = B.at(me); if (!y) going = null; else if (!going || going.r !== y.r) going = { r: y.r, way: y.s < y.r.long / 2 ? 1 : -1 }; } if ((looked -= dt) <= 0) { looked = 0.25; if (B.list.some((r) => r.built)) pick(); }
    for (const c of [...Q.values()]) {
      const m = T.of(c.id), up = c.W?.at.up; if (!m || !m.tame || !B.list.includes(c.r) || G.of.tame.S.mount?.on === c.id || (!up && (m.order !== 'follow' || (c.lead && rope(c.id) !== c.lead)))) { done(c); continue; } const a = c.W ? null : entry(c.id, m);
      // (you are back on its side: it need not go; on the boards it turns about, if you come at it, and again when you do not any more)
      { const y = B.at(me), w = wayOf(c.r); if (!up) { if (w && w !== c.way) { done(c); continue; } } else if (y && y.r === c.r) { const to = y.s > c.W.at.s ? 1 : -1, gap = Math.abs(y.s - c.W.at.s) - c.half, goes = me.speed > 0.2 ? Math.sign(Math.cos(me.heading - dirOf(c.r))) : 0; if (c.way === to ? goes === -to && gap < 1.4 : goes === to || (!goes && gap > 1.4)) turn(c); } else if (!y && w && w !== c.way) turn(c); }
      if (!c.W) {
        if (c.lead || c.kid) { begin(c, null); continue; } if (!a) { if ((c.gone = (c.gone || 0) + dt) > 3) done(c); continue; } { const [s, t] = own(c.r, a.x, a.z); if (past(c.r, s) > R.near + 15 || Math.abs(t) > R.near + 15 || (c.way > 0 ? s > c.r.long : s < 0)) { done(c); continue; } } /* (it ran off, or swam over by itself) */
        const to = wait(c), d = Math.hypot(a.x - to.x, a.z - to.z); c.t += d < 3 ? dt : 0; c.late = d > 8 ? (c.late || 0) + dt : 0; if (c.late > 6) { c.late = 0; c.n = 1000 + now; } /* (long on its way: nobody waits behind it) */ if (!c.asked || Math.hypot(c.asked.x - to.x, c.asked.z - to.z) > 0.5) T.over(c.id, c.asked = to);
        if (row(c.r, c.way)[0] === c && (d < R.there || (c.t > 4 && d < 3)) && free(c)) begin(c, a); continue;
      }
      if (up) c.on = true; const y = B.at(me), mine = c.lead || c.kid, gap = y && y.r === c.r ? Math.abs(y.s - c.W.at.s) : Math.hypot(me.pos.x - c.q.x, me.pos.z - c.q.z), pace = mine ? clamp(0.7 + (gap - c.half - 0.6) * 0.9, 0.6, Math.max(c.walk * 1.3, me.speed * 1.15 + 0.3)) : Math.min(R.pace, c.walk * 1.15); c.t += dt;
      const off = wayOff(c); if (c.on && !up && off < Infinity) c.ends = c.ends || 1e-6; /* (off the steps already: the island takes it round them) */ const W = c.W.step(dt, { ahead: c.ends ? 0 : Math.min(before(c), off), go: c.on || free(c), pace }), q = c.q; q.x = W.x; q.z = W.z; q.h = W.h; q.v = W.v; c.pos.speed = W.v; q.mood = 'idle';
      if (W.up) { B.set(c.pos, c.r, W.s, W.t, { kg: c.kg, half: c.half, wide: c.wide }); q.x = c.pos.x; q.z = c.pos.z; q.y = c.pos.y; } else { B.off(c.pos); c.pos.set(W.x, isle.heightAt(W.x, W.z), W.z); q.y = undefined; } if (c.kid) c.kid.pos.set(q.x, q.y ?? c.pos.y, q.z);
      // (the island has it again once it stands, and the simulation has it at that very place: let go in its walk it would be drawn back on the boards)
      if ((c.on && !W.up && c.lead) || (W.over && c.kid)) done(c); else if (W.over || c.ends) { c.ends = (c.ends || 1e-6) + (W.v < 0.02 ? dt : 0); if ((c.ends > R.stands[0] && T.behind(c.id) < R.stands[1]) || c.ends > R.stands[2]) done(c); }
    }
  }
  // (apart(p): a bridge's length of water is between you and that place: you went over, and it did not)
  return { step, list: Q, has: (id) => !!Q.get(id)?.W, small: (id) => { const m = T.of(id); return !!m && small(m); }, apart: (p) => !going && B.list.some((r) => { if (!r.built) return false; const w = wayOf(r), [s, t] = own(r, p.x, p.z); return !!w && Math.abs(t) < R.near && past(r, s) < R.near && (w > 0 ? s < 0 : s > r.long); }) };
}
