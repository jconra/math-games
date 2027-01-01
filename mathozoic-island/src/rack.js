// THE DRYING RACK (a system, systems.js): poles tied with rope, by hand. DECIDED 2026-12-28 ("maybe we should have a meat drying rack, but it might attract predators"). Raw meat and fish are hung up on it, one press and one
// question a batch (racksum.js), each piece cut into three strips; they are seen to dry, by the island's own hours, and taken down feed you more than the piece did. AS LONG AS ANYTHING HANGS THERE IT SMELLS (isle.smell): hungry
// meat eaters in reach of their noses come and eat of it, strip by strip, wherever they can get at it; raptors come at night more often (nights.js), go to it first, and try the wall beside it.
// NOTHING IS LOST: what is hung up is written down on the very step it leaves the pack; what is taken down is off the rack before it flies. The numbers: rules_rack.js. How it looks: rackwork.js.
//   G.of.rack.all() -> [{ id, x, z, strips }]        b.data.on: a place for each strip, null or [kind, hours it has hung]
import * as THREE from 'three';
import { sideOf } from './reach.js?v=21';
import { headingOf } from '../../labs/dino/footprint.js?v=2';
import { passed } from './rules_defence.js?v=4';
import { many } from './say.js?v=11';
import { RACK, HOLDS } from './rules_rack.js?v=1';
import { KINDS, none, hung, dries, doing, hang, takeDry, back, askRack } from './racksum.js?v=4';
import { rackModel, makeStrips, spot } from './rackwork.js?v=1';

const NONE = { x: 0, y: 0, mag: 0 }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, strips = (n) => `${n} ${n === 1 ? 'strip' : 'strips'}`;
export const signOf = (d) => (d.do === 'take' ? `Take down\n${Object.entries(d.gives).map(([id, n]) => many(id, n)).join(' and ')}` : d.do === 'hang' ? `Hang up ${many(d.id, d.n)}` : d.do === 'waits' ? `${strips(d.strips)}\ndry in ${d.mins} ${d.mins === 1 ? 'minute' : 'minutes'}` : 'Drying rack\nneeds meat or fish');
export async function make(G) {
  const S = G.of.stations, { isle, gather, me, view, carry, sounds, input } = G; if (!S) return {}; const all = () => S.all('rack').filter((b) => b.data.on), at0 = (b) => [b.x, b.z], V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  let J = null, ring = 0, hum = null, over = 0, clock = null, hours = 0;
  const now = (b) => doing(b.data.on, (id) => S.stores.have(id, at0(b))), hangsAt = (b, i, low = 0) => { const [x, y, z] = spot(i); return b.to(x, y - low, z); };
  // ---- what it smells of ---- told anew whenever something is hung up, taken down or eaten; `at`: the strip nearest to whoever stands there, the lowest of those
  const smells = (b) => { const n = hung(b.data.on); if (!isle.smell) return; if (!n && !b.smelt) return; b.smelt = true; isle.smell({ id: b.id, x: b.x, z: b.z, r: 0.45, piece: RACK.kg, s: n * RACK.kg, at: (x, z) => { const i = nearest(b, x, z); return i < 0 ? null : hangsAt(b, i, RACK.long * 0.8); } }); };
  const nearest = (b, x, z) => { let k = -1, bd = Infinity; b.data.on.forEach((q, i) => { if (!q) return; const p = hangsAt(b, i), d = Math.hypot(p.x - x, p.z - z) + 0.35 * (p.y - b.y); if (d < bd) { bd = d; k = i; } }); return k; };
  // (something eats of it: the strip nearest to its mouth is gone, written down at once, and seen to go)
  isle.minds?.on((e) => { if (e.what !== 'eats') return; const b = all().find((q) => q.id === e.smell); if (!b) return; const m = isle.minds.mouth(e.id) || b; let n = 0; while (hung(b.data.on) > e.left) { const i = nearest(b, m.x, m.z); if (i < 0) break; b.look[i].bite = { q: b.data.on[i], t: 0 }; b.data.on[i] = null; n++; } if (n) { sounds.play('eat', { at: V3(m.x, m.y ?? b.y + 1, m.z) }); S.saved(); } });

  S.kind('rack', { tall: 1.7, model: rackModel, reach: RACK.reach,
    at(b, obj) { const d = b.data; if (!Array.isArray(d.on) || d.on.length !== HOLDS) d.on = none(); b.look = d.on.map(() => ({ held: false, wait: 0, up: 1, bite: null })); b.strips = makeStrips(); obj.add(b.strips.group); b.t = Math.random() * 9; drawn(b, 0); smells(b); },
    step(b, dt) { if (b.strips) drawn(b, dt); },
    gone(b) { b.strips?.dispose(); if (b.smelt) isle.smell?.(null, b.id); }, empty: (b) => back(b.data.on || []) });
  // each frame it is near: strips that are new unroll, one bitten off goes, and they hang still or stir a little, less the drier they are
  function drawn(b, dt) {
    const far = Math.hypot(b.x - me.pos.x, b.z - me.pos.z), n = hung(b.data.on), busy = b.look.some((l) => l.held || l.wait > 0 || l.up < 1 || l.bite); b.t += dt; if (!busy && b.was === n && (far > 40 || (b.still = (b.still || 0) - dt) > 0)) return; b.still = far > 14 ? 0.5 : 0; b.was = n;
    const L = b.data.on.map((q, i) => { const l = b.look[i]; if (l.bite) { if ((l.bite.t += dt / RACK.bitten) >= 1) l.bite = null; else return l.bite.q; } return q; });
    b.strips.set(L, (i, q) => { const l = b.look[i]; if (l.bite) return { up: 1 - ss(l.bite.t), dry: q[1] / RACK.hours, sway: 0.5 * ss(l.bite.t) }; if (l.held) return { up: 0, dry: 0 }; if (l.wait > 0) { l.wait -= dt; return { up: 0, dry: 0 }; } if (l.up < 1) l.up = Math.min(1, l.up + dt / RACK.hangs); const dry = clamp(q[1] / RACK.hours); return { up: ss(l.up), dry: ss(dry), sway: (0.05 - 0.035 * dry) * Math.sin(b.t * 1.7 + i * 1.9) + 0.25 * (1 - ss(l.up)) }; });
  }

  // ---- one press at it ----
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; }, end = () => { if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } J = null; };
  // paid and written down in one: they hang there from now on, and are seen to when the light is there
  function hangUp(b) {
    J = null; const d = S.recs.get(b.id) === b ? now(b) : null; if (!d || d.do !== 'hang') return false; const paid = S.spend({ [d.id]: d.n }, at0(b)); if (!paid) return false; J = { state: 'work', t: 0.7 }; const at = hang(b.data.on, d.k, d.strips); for (const i of at) b.look[i] = { held: true, wait: 0, up: 0, bite: null };
    S.fly(paid, (i) => hangsAt(b, at[Math.min(at.length - 1, (i || 0) * d.per)], 0.1), { each: (_, n) => { const next = at.filter((i) => b.look[i].held).slice(0, Math.max(1, Math.round(n)) * d.per); next.forEach((i, k) => { b.look[i].held = false; b.look[i].wait = 0.12 * k; }); sounds.play('part laid', { at: hangsAt(b, next[0] ?? at[0]) }); }, done: () => { for (const i of at) b.look[i].held = false; } }); smells(b); S.saved(); return true;
  }
  function take(b) { const d = now(b); if (d.do !== 'take') return; J = { state: 'work', t: 0.7 }; const at = takeDry(b.data.on); smells(b); let i = 0; for (const [id, n] of Object.entries(d.gives)) { S.give(id, n, at.slice(i, i + n).map((k) => hangsAt(b, k, 0.15).toArray()), at0(b)); i += n; } S.saved(); }
  const more = {
    get busy() { return !!J; }, stop() { end(); }, mate: () => null, update() {},
    here(q, out) { if (J) return; for (const b of all()) { if (b.up || Math.hypot(b.x - q.x, b.z - q.z) > 5) continue; const d = now(b), ok = d.do === 'take' || d.do === 'hang'; out.push({ kind: 'rack', id: b.id, x: b.x, z: b.z, r: 0.4, half: 0.6, heading: headingOf(b) + Math.PI / 2, reach: RACK.reach, last: ok ? 0 : 1.2, use: true, hold: !gather.math && d.do === 'hang', by: more, b, d, ready: ok }); } },
    sign(t, Q) { const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, gap), x = me.pos.x + ux * d, z = me.pos.z + uz * d; Q.at = view.own && d < 0.9 ? V3(me.pos.x + Math.sin(view.yaw) * 1.3, me.pos.y + 1.4, me.pos.z + Math.cos(view.yaw) * 1.3) : V3(x, isle.heightAt(x, z) + 1.4, z); Q.text = signOf(t.d); if (!t.ready) { Q.dull = true; return Q; } if (t.d.do === 'hang' && !gather.math && input.touch) Q.key = 'Hold'; return Q; },
    use(t) {
      if (J || carry.beam.busy) return; const b = t.b, d = now(b); if (d.do === 'take') { take(b); return; } if (d.do !== 'hang') return; const at = V3(me.pos.x + (b.x - me.pos.x) * 0.5, isle.heightAt(b.x, b.z), me.pos.z + (b.z - me.pos.z) * 0.5); J = { state: 'ask', b };
      if (gather.math) { const q = J.q = askRack({ ...d, hung: hung(b.data.on), free: HOLDS - hung(b.data.on) }, { grade: G.grade(), turns: G.turns }); sounds.play('card opens'); gather.ask.open({ at, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (J && J.q === q) hangUp(b); } }); }
      else { J.state = 'hold'; ring = 0; gather.ask.count({ at, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); }
    },
    before(dt, o, push) {
      if (!J || J.state === 'work') return null;
      if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J?.state === 'ask') J = null; return o; }
      const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / RACK.ring : -dt * 1.6)); gather.ask.fill(ring, { ticks: 12, number: null, word: '' });
      if (ring >= 1) { hush(); sounds.play('ring full'); over = 0.35; hangUp(J.b); } return { ...o, move: NONE, run: false };
    },
  };
  gather.more.push(more);
  // ---- its hours: the island's own, slept through or not, seen from above or on foot ----
  function time() { const h = isle.hour ?? null; if (h == null) return; const d = clock == null ? 0 : passed(clock, h); clock = h; hours += d; if (d > 0) for (const b of all()) if (dries(b.data.on, d)) S.saved(); }
  return { more, all: () => all().map((b) => ({ id: b.id, x: b.x, z: b.z, strips: hung(b.data.on) })), get job() { return J; }, kinds: KINDS,
    aside() { if (!J || J.state === 'work') return false; end(); return true; }, above: time,
    step(dt) { time(); if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J?.state === 'work' && (J.t -= dt) <= 0) J = null; } };
}
