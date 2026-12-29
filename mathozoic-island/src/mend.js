// MENDING THE WALL (a system, systems.js): a piece that was clawed at, leant on or run into has less of it left (what a blow takes: clawed.js; how much there is: labs/dino/fence.js STRONG), it shows on it, and at it there is a
// sign: how much is left, and what mending it takes. One press (a question first, with the math on: mendsum.js), the logs go over, and it is whole. DECIDED 2026-12-28 ("I think the fence sections should have a health, so if
// they get attacked too much and not repaired then they can fail"). It is only ever claws and weight that wear it, never use and never time, and there is no line that fills or empties: a number.
// Your partner mends as well: when told to build, and by themselves while nothing else is asked of them (jobs.js, orders.js).
//   G.of.mend.all() -> [{ id, look, gate, left, of, ... }]  the pieces that are hurt now         more: gather.js's (here, sign, use ...)
import * as THREE from 'three';
import { sideOf } from './reach.js?v=15';
import { mendOf, askMend } from './mendsum.js?v=1';
import { many } from './say.js?v=7';

// STAND-IN: reach: how near you stand to it, metres; ring: how long it is held with the math off, seconds
export const MEND = { reach: 1.7, ring: 1.1 };
const NONE = { x: 0, y: 0, mag: 0 }, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), LANDS = { wood: 'log set', rock: 'stone laid', iron: 'part laid' };
export const signOf = (w, m, ready) => `${ready ? `Mend: ${many(m.id, m.n)}` : `Needs ${many(m.id, m.n)}`}\n${w.gate ? 'gate' : 'wall'} ${w.left} of ${w.of}`;
export async function make(G) {
  const S = G.of.stations, { isle, gather, me, view, carry, sounds, input } = G, F = isle.fence; if (!S || !F.hurts) return {};
  let J = null, L = [], look = 0, ring = 0, hum = null, over = 0; const V3 = (x, y, z) => new THREE.Vector3(x, y, z), at0 = () => [me.pos.x, me.pos.z], ready = (m) => S.stores.times({ [m.id]: m.n }, at0()) >= 1, read = () => { L = F.hurts(); look = 0.5; }, now = (id) => { const w = F.wall(id); return w && w.left < w.of ? w : null; };
  // (a gate has its own sign, Open or Shut, at its leaves: this one's is at its posts, whichever you stand at)
  const post = (w, q) => (q && Math.hypot(w.b[0] - q.x, w.b[2] - q.z) < Math.hypot(w.a[0] - q.x, w.a[2] - q.z) ? w.b : w.a), shape = (w, q) => (w.gate ? { x: post(w, q)[0], z: post(w, q)[2], r: 0.2, heading: 0, half: 0 } : { x: (w.a[0] + w.b[0]) / 2, z: (w.a[2] + w.b[2]) / 2, r: 0.2, heading: Math.atan2(w.b[0] - w.a[0], w.b[2] - w.a[2]), half: Math.max(0, Math.hypot(w.b[0] - w.a[0], w.b[2] - w.a[2]) / 2 - 0.1) });
  const hush = () => { hum?.h?.stop?.(0.05); hum = null; }, end = () => { if (!J) return; if (J.state === 'ask') gather.ask.shut(); else if (J.state === 'hold') { gather.ask.ringOff(); hush(); } J = null; };
  // paid and written down in one: the piece is whole from now on, and seen to be when its logs are there
  function work(id) {
    const w = now(id), m = w && mendOf(w); J = null; if (!w || !ready(m)) return false; const paid = S.spend({ [m.id]: m.n }, at0()); if (!paid) return false; J = { state: 'work', t: 0.7, id };
    const lerp = (k, h) => V3(w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k + h, w.a[2] + (w.b[2] - w.a[2]) * k), last = S.fly(paid, (i) => lerp(clamp((i + 0.5) / Math.max(1, m.n), 0.12, 0.88), 0.9 + 0.3 * (i % 2)), { each: (_, __, at) => sounds.play(LANDS[m.id] || 'part laid', { at }) }) || 0;
    F.hurt(id, -m.gone, { wait: Math.max(0.2, last - 0.4) }); read(); G.saved(); return true;
  }
  const more = {
    get busy() { return !!J; }, stop() { end(); }, mate: () => null, update() {},
    here(q, out) { if (J) return; for (const w of L) { const s = shape(w, q), d = Math.hypot(s.x - q.x, s.z - q.z); if (d > 5) continue; const m = mendOf(w), ok = ready(m); out.push({ kind: 'mend', id: 'mend' + w.id, ...s, reach: MEND.reach, past: String(w.id).split('.')[0] + '.', last: !ok ? 1.5 : w.gate ? -0.35 : 0.35, use: true, hold: !gather.math && ok, by: more, w, m, ready: ok }); } },
    sign(t, Q) { const [gap, ux, uz] = sideOf(t, me.pos.x, me.pos.z), d = Math.max(0, gap), x = me.pos.x + ux * d, z = me.pos.z + uz * d; Q.at = view.own && d < 0.9 ? V3(me.pos.x + Math.sin(view.yaw) * 1.3, me.pos.y + 1.4, me.pos.z + Math.cos(view.yaw) * 1.3) : V3(x, isle.heightAt(x, z) + 1.35, z); Q.text = signOf(t.w, t.m, t.ready); if (!t.ready) { Q.dull = true; return Q; } if (!gather.math && input.touch) Q.key = 'Hold'; return Q; },
    use(t) {
      if (J || !t.ready || carry.beam.busy) return; const w = now(t.w.id), m = w && mendOf(w); if (!w || !ready(m)) return; const at = V3(me.pos.x + (t.x - me.pos.x) * 0.5, isle.heightAt(t.x, t.z), me.pos.z + (t.z - me.pos.z) * 0.5); J = { state: 'ask', id: w.id, x: t.x, z: t.z };
      if (gather.math) { const q = J.q = askMend({ ...m, left: w.left, of: w.of, gate: w.gate, have: S.stores.have(m.id, at0()) }, { grade: G.grade(), turns: G.turns }); sounds.play('card opens'); gather.ask.open({ at, up: 1.35, wide: 0.7, who: () => (view.own ? null : me.pos), to: { x: me.pos.x, z: me.pos.z }, q, pick: (i, how) => sounds.play(how.right ? 'right' : 'wrong'), left: () => { sounds.play('card shuts'); if (J && J.q === q) J = null; }, done: () => { sounds.play('card shuts'); if (J && J.q === q) work(J.id); } }); }
      else { J.state = 'hold'; ring = 0; gather.ask.count({ at, wide: 0, ringUp: () => (view.own ? 1.3 : 1.9) }); gather.ask.fill(0, { ticks: 12, number: null, word: '' }); hum = sounds.play('ring fills'); }
    },
    before(dt, o, push) {
      if (!J) return null; if (J.state === 'work') return null;
      if (J.state === 'ask') { if (push || carry.open) { gather.ask.shut(); J = null; return o; } if (gather.ask.isOpen) return { ...o, move: NONE, run: false }; if (J?.state === 'ask') J = null; return o; }
      const h = gather.held; if (push || carry.open || (!h && ring <= 0)) { gather.ask.ringOff(); hush(); J = null; return o; } if (h) hum ||= sounds.play('ring fills') || { h: null }; else hush(); ring = clamp(ring + (h ? dt / MEND.ring : -dt * 1.6)); gather.ask.fill(ring, { ticks: 12, number: null, word: '' });
      if (ring >= 1) { hush(); sounds.play('ring full'); over = 0.35; work(J.id); } return { ...o, move: NONE, run: false };
    },
  };
  gather.more.push(more); read();
  return { more, all: () => F.hurts(), get job() { return J; },
    aside() { if (!J || J.state === 'work') return false; end(); return true; },
    step(dt) { if ((look -= dt) <= 0) read(); if (over > 0 && (over -= dt) <= 0) gather.ask.ringOff(); if (J?.state === 'work' && (J.t -= dt) <= 0) J = null; } };
}
