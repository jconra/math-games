// THE CRATES: 200 pounds each. "Open the crate" (E, or a thumb on its sign) and its page rises out of it before your eyes (cratepage.js): what is in it beside what you carry. A press moves a
// stack over, a drag moves some of it, "Put all" (E again) lets it have the raw things, and one press takes out what the next planned building still wants. Esc, its x, a press beside it or a few
// steps shut it. What is made or built at the base comes out of every crate that counts there by itself (stations.js crates), and then the light leaves the crate you see it leave.
//   joinCrates(S)      S: stations.js. It makes the kind 'crate', S.boxes() (each { b, box }: its building and its store), S.changed(crate), S.lit(crate), and S.crate, its page: open, shut, up
//   S.crate.guest(c)   the same page for a store that is no crate's: an animal's pack (beastpack.js). c: { b, box } as a crate's, and guest: true, reach (metres), name(), changed()
//   in the save: b.data.box [[id, n], ...]
import * as THREE from 'three';
import { makeCratePage } from './cratepage.js?v=1';
import { store, weight, count } from '../../labs/holo-ui/logic.js?v=9';
import { ITEMS } from './goods.js?v=5';
import { KINDS } from './kinds.js?v=3';
import { wants } from './stores.js?v=4';
import { HOLDS, SLOTS, raw, boxOf, listOf, putAll, takeFor, some as over } from './batch.js?v=4';
import { many } from './say.js?v=4';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function joinCrates(S) {
  const { G, play } = S, { carry, camera, canvas, input, me, view, gather } = G, boxes = new Map(), front = new THREE.Scene(), emitter = new THREE.Vector3(); let cur = null, drag = null, mouse = null, put = null, stood = null;
  S.boxes = () => [...boxes.values()].filter((c) => c.b.built); S.changed = (c) => { c.b.data.box = listOf(c.box); c.changed?.(); if (cur === c) H.P.dirty = true; }; S.lit = (c) => { c.flash = 1; };
  const A = Object.create(carry.A, { scene: { value: front }, box: { get: () => (cur ? cur.box : EMPTY) }, boxName: { get: () => cur?.name?.() || '' }, stage: { value: { emitter } }, changed: { value: () => { carry.A.changed(); if (cur) S.changed(cur); S.saved(); play('piece down'); } } }), EMPTY = store(HOLDS, SLOTS), H = makeCratePage(A, () => { const b = next(), raws = carry.inv.slots.some((q) => q && raw(q.id)); return [['all', 'Put all', !raws, carry.A.touch ? '' : 'E'], ...(b ? [['next', 'Take for the ' + b.K.name.toLowerCase(), false]] : [])]; });
  // the next planned building that this crate has something for: the nearest one
  function next() { let best = null, least = 1e9; for (const b of S.recs.values()) { if (b.built || !b.K) continue; const w = wants(b.K.of, b.put), d = Math.hypot(b.x - me.pos.x, b.z - me.pos.z); if (d < least && Object.entries(w).some(([id, n]) => count(carry.inv, id) < n && cur && count(cur.box, id))) { least = d; best = b; } } return best; }
  const noMore = () => (cur?.guest ? 'It can carry no more' : 'The crate is full'), saysNext = (t) => H.say(t);
  function open(c) { if (cur === c && H.P.want) return; if (carry.own.open) carry.show(false); cur = c; stood = [me.pos.x, me.pos.z]; H.layout(); H.show(true); play('crate opens', c.b.to(0, 0.8, 0)); }
  function shut() { if (!H.P.want) return; H.show(false); H.P.setHot(null); drag = null; canvas.style.cursor = ''; if (cur) play('crate shuts', cur.b.to(0, 0.8, 0)); }
  function flew(out, into) { const L = Object.entries(out).map(([id, n]) => ({ id, n, from: into ? null : cur })); if (!L.length) return false; const c = cur; S.fly(L, () => (into ? c.b.to(0, 0.8, 0) : me.c.bones.WristL.getWorldPosition(new THREE.Vector3()))); A.changed(); return true; }
  function all() { if (!cur) return; const out = putAll(carry.inv, cur.box), some = Object.keys(out).length; if (some) flew(out, true); else saysNext(carry.inv.slots.some((q) => q && raw(q.id)) ? noMore() : 'Nothing to put in'); }
  function act(r) { if (r.act === 'shut') shut(); else if (r.act === 'all') all(); else if (r.act === 'next') { const b = next(); if (b && !flew(takeFor(wants(b.K.of, b.put), cur.box, carry.inv, carry.fits), false)) saysNext('Too heavy to carry more'); } else if (r.slot != null) { const q = r.key !== 'you' && carry.beam.busy && cur.box.slots[r.slot]; if (q) some(r, q.n); else H.click(r); } }          // (while things are still on their way up the beam, their room is promised)

  S.kind('crate', { ...KINDS.crate, reach: 1.7, lens: 0.83,
    at(b) { boxes.set(b.id, { b, box: boxOf(b.data), flash: 0 }); }, gone(b) { const c = boxes.get(b.id); if (cur === c) shut(); boxes.delete(b.id); }, empty: (b) => (weight(boxes.get(b.id)?.box || EMPTY) > 0 ? 'Empty the crate first' : null),
    sign(b, T) { const c = boxes.get(b.id); if (!c || H.P.want) return false; T.at = b.to(0, 0, 0).setY(b.y + 0.45).lerp(new THREE.Vector3(me.pos.x, b.y + 0.45, me.pos.z), 0.3); T.text = 'Open the crate'; },
    use(b) { const c = boxes.get(b.id); if (c) open(c); } });

  // ── the pointer ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), find = (x, y, pad = 0) => { if (!H.P.want) return null; ndc.set(x / carry.A.W * 2 - 1, 1 - y / carry.A.H * 2); ray.setFromCamera(ndc, camera); const P = H.P, m = P.meet(ray); return m && m.x > -pad && m.y > -pad && m.x < P.w + pad && m.y < P.h + pad ? { r: P.at(m.x, m.y, pad) } : null; }, spot = (e) => { const q = canvas.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  canvas.addEventListener('pointerdown', (e) => { if (!H.P.want || S.page?.on || gather.ask.isOpen) return; const [x, y] = spot(e), t = e.pointerType !== 'mouse', h = find(x, y, t ? 6 : 0); e.stopImmediatePropagation(); e.preventDefault(); if (t) input.touch = true; if (!h) { if (H.P.open > 0.6) shut(); return; } try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } drag = { id: e.pointerId, x, y, r: h.r, n: 0 }; }, true);
  // (dragged off its slot: the further the more, one for every fifth of the way over)
  canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' ? spot(e) : null; if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const [x, y] = spot(e), r = drag.r; if (!r || r.slot == null) return; const s = r.key === 'you' ? carry.inv : cur.box, q = s.slots[r.slot], d = Math.hypot(x - drag.x, y - drag.y); if (!q) return; const n = d < 14 ? 0 : clamp(1 + Math.floor((d - 14) / Math.max(7, 160 / q.n)), 1, q.n); if (n !== drag.n) { drag.n = n; H.say(n ? (r.key === 'you' ? 'Put in ' : 'Take ') + many(q.id, n) : '', 9); } }, true);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, (e) => { if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const d = drag; drag = null; if (k !== 'pointerup' || !d.r) { if (d.n) H.say(''); return; } if (d.n && d.r.slot != null) { H.say(''); some(d.r, d.n); return; } const [x, y] = spot(e), h = find(x, y, 6); if (h && h.r && h.r.id === d.r.id) act(h.r); }, true);
  function some(r, n) { const from = r.key === 'you' ? carry.inv : cur.box, to = r.key === 'you' ? cur.box : carry.inv, q = from.slots[r.slot]; if (!q) return; const m = over(from, r.slot, n, to, to === carry.inv ? carry.fits : undefined); if (m) A.changed(); if (m < n) saysNext(r.key === 'you' ? noMore() : 'Too heavy to carry more'); }

  S.crate = {
    H, open, shut, all, guest(c) { open(c); }, away() { shut(); }, above(dt) { if (H.P.group.visible) H.update(dt, camera); },
    // (before the page of settings has its turn at Escape; an animal's pack has its own keys: beastpack.js)
    keys() { if (!H.P.want || gather.ask.isOpen) return; if (input.tap('Escape')) { shut(); return; } if (!cur?.guest && (input.tap('KeyE') | input.tap('Enter'))) all(); }, get up() { return !!H.P.want; }, get at() { return cur; }, put: () => put,
    step(dt) {
      const busy = S.page?.on || S.job || gather.busy || gather.ask.isOpen || carry.open || G.base.up; if (!cur) return;
      // (a few steps away from where you opened it and it goes)
      if (H.P.want && (busy || !(cur.guest || boxes.has(cur.b.id)) || Math.hypot(stood[0] - me.pos.x, stood[1] - me.pos.z) > 0.7 || (cur.guest && Math.hypot(cur.b.x - me.pos.x, cur.b.z - me.pos.z) > cur.reach))) shut();
      if (H.P.group.visible) { cur.b.to(0, 0.83, 0, emitter); H.layout(); if (mouse && !input.touch && H.P.want && !drag) { const h = find(...mouse); H.P.setHot(h && h.r ? h.r.id : null); canvas.style.cursor = h && h.r ? 'pointer' : ''; } H.update(dt, camera); }
      for (const q of boxes.values()) if (q.flash > 0) q.flash = Math.max(0, q.flash - dt * 2);
    },
    draw(R) { if (!H.P.group.visible) return; const auto = R.autoClear; R.autoClear = false; R.clearDepth(); R.render(front, camera); R.autoClear = auto; },
  };
}
