// THE CRATES: 200 pounds each. Come up to one and its hologram rises out of it (the Hologram UI Lab's: labs/holo-ui/inventory.js makeCrate): what is in it beside what you carry. A press moves a
// stack over, a drag moves some of it, "Put all" (E) lets it have the raw things, and one press takes out what the next planned building still wants. What is made or built at the base comes out
// of every crate that counts there by itself (stations.js crates), and then the light leaves the crate you see it leave.
//   joinCrates(S)      S: stations.js. It makes the kind 'crate', S.boxes() (each { b, box }: its building and its store), S.changed(crate), S.lit(crate), and S.crate, the hologram: open, shut, up
//   in the save: b.data.box [[id, n], ...]
import * as THREE from 'three';
import { makeCrate } from '../../labs/holo-ui/inventory.js?v=7';
import { Panel } from '../../labs/holo-ui/holo.js?v=4';
import { drawFrame, drawButton, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write } from '../../labs/holo-ui/type.js?v=2';
import { store, add, take as takeSlot, weight, count } from '../../labs/holo-ui/logic.js?v=7';
import { ITEMS } from './goods.js?v=1';
import { BUILDINGS, FROM } from './rules_things.js?v=1';
import { KINDS } from './kinds.js?v=1';
import { wants, takeOut } from './stores.js?v=1';
import { many } from './say.js?v=1';

const HOLDS = BUILDINGS.crate.holds || 200, SLOTS = 12, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// the raw things: what comes out of the ground, off a tree, out of the smelter or the saw, not a tool and not food for the way
export const raw = (id) => (!!FROM[id] && id !== 'berries') || ['iron', 'copper', 'board', 'rope', 'fibre', 'hide'].includes(id);
export const boxOf = (data) => store(HOLDS, SLOTS, data.box || []), listOf = (box) => box.slots.filter(Boolean).map((q) => [q.id, q.n]);
// all the raw things of one store into another: { id: n } that went
export function putAll(from, to) { const out = {}; for (const id of new Set(from.slots.filter((q) => q && raw(q.id)).map((q) => q.id))) { const m = add(to, id, count(from, id)); if (m) { takeOut(from, id, m); out[id] = m; } } return out; }
// what the nearest planned building still wants, out of a crate into what you carry, as much as there is and as much as you can lift: { id: n }
export function takeFor(want, from, to) { const out = {}; for (const [id, n] of Object.entries(want)) { const k = Math.min(Math.max(0, n - count(to, id)), count(from, id)), m = k ? add(to, id, k) : 0; if (m) { takeOut(from, id, m); out[id] = m; } } return out; }

export function joinCrates(S) {
  const { G, play } = S, { carry, camera, canvas, input, me, view, gather } = G, boxes = new Map(), front = new THREE.Scene(), lens = { material: { emissiveIntensity: 0 } }, emitter = new THREE.Vector3(); let cur = null, wait = 0, drag = null, mouse = null, note = '', noteT = 0, asked = false, put = null;
  S.boxes = () => [...boxes.values()].filter((c) => c.b.built); S.changed = (c) => { c.b.data.box = listOf(c.box); if (cur === c) H.P.dirty = bar.dirty = true; }; S.lit = (c) => { c.flash = 1; };
  const A = Object.create(carry.A, { scene: { value: front }, box: { get: () => (cur ? cur.box : EMPTY) }, stage: { value: { emitter, lens } }, vital: { value: carry.vital }, top: { value: 58 }, beside: { value: () => !view.own }, eyes: { value: () => view.own }, changed: { value: () => { carry.A.changed(); if (cur) S.changed(cur); S.saved(); play('piece down'); } } }), EMPTY = store(HOLDS, SLOTS), H = makeCrate(A);
  // the next planned building that this crate has something for: the nearest one
  function next() { let best = null, least = 1e9; for (const b of S.recs.values()) { if (b.built || !b.K) continue; const w = wants(b.K.of, b.put), d = Math.hypot(b.x - me.pos.x, b.z - me.pos.z); if (d < least && Object.entries(w).some(([id, n]) => count(carry.inv, id) < n && cur && count(cur.box, id))) { least = d; best = b; } } return best; }
  // (two buttons over it, and what is being dragged)
  const bar = new Panel({ w: 500, h: 46, depth: true, order: 21, items: false, draw: (g, P) => { const w = P.w; if (note) { drawFrame(g, w / 2 - 150, 4, 300, 38, { cut: [8, 0, 8, 0], inner: 0, grid: 0, film: 0.7 }); write(g, note, w / 2, 29, 13, { align: 'center', colour: '#ffffff' }); return; } const b = next(), some = carry.inv.slots.some((q) => q && raw(q.id)), two = b ? [['all', 'Put all'], ['next', 'Take for the ' + b.K.name.toLowerCase()]] : [['all', 'Put all']], bw = b ? [130, 270] : [150], tot = bw.reduce((s, v) => s + v, 0) + 12 * (two.length - 1); let x = w / 2 - tot / 2; two.forEach(([id, t], i) => { const off = id === 'all' && !some, hot = !off && P.hit(id, x, 4, bw[i], 38, { act: id }); drawFrame(g, x, 4, bw[i], 38, { cut: [9, 0, 9, 0], inner: 0, grid: 0, film: 0.72, line: 0.1 }); drawButton(g, x, 4, bw[i], 38, off ? 'off' : hot ? 'hot' : ''); write(g, t, x + bw[i] / 2, 29, 13, { align: 'center', colour: off ? INK.dim : INK.hot }); x += bw[i] + 12; }); } }); bar.speed = 3; front.add(bar.group);

  const saysNext = (t) => { note = t; noteT = 1.8; bar.dirty = true; };
  function open(c) { if (cur === c && H.P.want) return; cur = c; H.layout(carry.A.W < 700); H.P.dirty = bar.dirty = true; H.P.show(true); bar.show(true); play('crate opens', c.b.to(0, 0.8, 0)); }
  function shut() { asked = false; if (!H.P.want) return; H.P.show(false); bar.show(false); H.P.setHot(null); drag = null; if (cur) play('crate shuts', cur.b.to(0, 0.8, 0)); }
  function flew(out, into) { const L = Object.entries(out).map(([id, n]) => ({ id, n, from: into ? null : cur })); if (!L.length) return false; const c = cur; S.fly(L, () => (into ? c.b.to(0, 0.8, 0) : me.c.bones.WristL.getWorldPosition(new THREE.Vector3()))); A.changed(); return true; }
  function all() { if (!cur) return; const out = putAll(carry.inv, cur.box), some = Object.keys(out).length; if (some) flew(out, true); else saysNext(carry.inv.slots.some((q) => q && raw(q.id)) ? 'The crate is full' : 'Nothing to put in'); }
  function act(r) { if (r.act === 'all') all(); else if (r.act === 'next') { const b = next(); if (b && !flew(takeFor(wants(b.K.of, b.put), cur.box, carry.inv), false)) saysNext('Too heavy to carry more'); } else if (r.slot != null) H.click(r); }

  S.kind('crate', { ...KINDS.crate, reach: 1.7, lens: 0.83,
    at(b) { boxes.set(b.id, { b, box: boxOf(b.data), flash: 0 }); }, gone(b) { const c = boxes.get(b.id); if (cur === c) shut(); boxes.delete(b.id); }, empty: (b) => (weight(boxes.get(b.id)?.box || EMPTY) > 0 ? 'Empty the crate first' : null),
    sign(b, T) { const c = boxes.get(b.id); if (!c) return false; const phone = carry.A.W < 700; T.at = b.to(0, 0, 0).setY(b.y + 0.45).lerp(new THREE.Vector3(me.pos.x, b.y + 0.45, me.pos.z), 0.3); if (phone) { if (H.P.want) return false; T.text = 'Open the crate'; return; } if (!carry.inv.slots.some((q) => q && raw(q.id))) return false; T.text = 'Put all in'; },
    use(b) { const c = boxes.get(b.id); if (!c) return; if (carry.A.W < 700) { asked = true; open(c); return; } cur = c; all(); } });

  // ── the pointer ──
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), find = (x, y, pad = 0) => { if (!H.P.want) return null; ndc.set(x / carry.A.W * 2 - 1, 1 - y / carry.A.H * 2); ray.setFromCamera(ndc, camera); for (const P of [bar, H.P]) { const m = P.meet(ray); if (m && m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h) { const r = P.at(m.x, m.y, pad); if (r || P === H.P) return { P, r, m }; } } return null; }, spot = (e) => { const q = canvas.getBoundingClientRect(); return [e.clientX - q.left, e.clientY - q.top]; };
  canvas.addEventListener('pointerdown', (e) => { if (!H.P.want || S.page?.on || gather.ask.isOpen) return; const [x, y] = spot(e), t = e.pointerType !== 'mouse', h = find(x, y, t ? 6 : 0); if (!h) return; e.stopImmediatePropagation(); e.preventDefault(); if (t) input.touch = true; try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* gone already */ } drag = { id: e.pointerId, x, y, r: h.r, P: h.P, n: 0 }; }, true);
  // (dragged off its slot: the further the more, one for every fifth of the way over)
  canvas.addEventListener('pointermove', (e) => { mouse = e.pointerType === 'mouse' ? spot(e) : null; if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const [x, y] = spot(e), r = drag.r; if (!r || r.slot == null) return; const s = r.key === 'you' ? carry.inv : cur.box, q = s.slots[r.slot], d = Math.hypot(x - drag.x, y - drag.y); if (!q) return; const n = d < 14 ? 0 : clamp(1 + Math.floor((d - 14) / Math.max(7, 160 / q.n)), 1, q.n); if (n !== drag.n) { drag.n = n; note = n ? (r.key === 'you' ? 'Put in ' : 'Take ') + many(q.id, n) : ''; noteT = 9; bar.dirty = true; } }, true);
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(k, (e) => { if (!drag || e.pointerId !== drag.id) return; e.stopImmediatePropagation(); const d = drag; drag = null; if (k !== 'pointerup' || !d.r) { note = ''; bar.dirty = true; return; } if (d.n && d.r.slot != null) { note = ''; bar.dirty = true; some(d.r, d.n); return; } const [x, y] = spot(e), h = find(x, y, 6); if (h && h.r && h.r.id === d.r.id) act(h.r); }, true);
  function some(r, n) { const from = r.key === 'you' ? carry.inv : cur.box, to = r.key === 'you' ? cur.box : carry.inv, q = from.slots[r.slot]; if (!q) return; const m = add(to, q.id, n); if (m) { takeSlot(from, r.slot, m); A.changed(); } if (m < n) saysNext(r.key === 'you' ? 'The crate is full' : 'Too heavy to carry more'); }

  const X = new THREE.Vector3(); S.crate = {
    H, bar, open, shut, all, get up() { return !!H.P.want; }, get at() { return cur; }, put: () => put,
    step(dt) {
      const t = gather.near, c = t && t.kind === 'station' ? boxes.get(t.id) : null, busy = S.page?.on || S.job || gather.busy || gather.ask.isOpen || carry.open || G.base.up, tall = carry.A.W < 700; if (noteT > 0 && (noteT -= dt) <= 0) { note = ''; bar.dirty = true; }
      // (it rises when you have stood by it a moment, and goes as you walk on)
      if (cur && H.P.want && (busy || !boxes.has(cur.b.id) || Math.hypot(cur.b.x - me.pos.x, cur.b.z - me.pos.z) > (asked ? 3 : 2.6))) shut(); wait = c && !busy && !tall ? wait + dt : 0; if (wait > 0.3 && me.speed < 1.2 && !(H.P.want && cur === c)) open(c); if (H.P.want && input.tap('Escape')) shut();
      if (cur) { cur.b.to(0, 0.83, 0, emitter); H.layout(tall); if (mouse && !input.touch && H.P.want && !drag) { const h = find(...mouse); H.P.setHot(h && h.P === H.P && h.r ? h.r.id : null); bar.setHot(h && h.P === bar && h.r ? h.r.id : null); } H.update(dt, camera); const s = H.P.group.userData.s || 0.002; if (bar.w !== Math.min(500, H.P.w)) bar.size(Math.min(500, H.P.w), 46); bar.group.scale.setScalar(s); bar.group.rotation.copy(H.P.group.rotation); bar.group.position.copy(H.P.group.position).add(X.set(0, (H.P.h / 2 + 32) * s, 0).applyEuler(H.P.group.rotation)); bar.mat.depthTest = H.P.mat.depthTest; bar.update(dt); }
      for (const q of boxes.values()) if (q.flash > 0) q.flash = Math.max(0, q.flash - dt * 2);
    },
    draw(R) { if (!H.P.group.visible && !bar.group.visible) return; const auto = R.autoClear; R.autoClear = false; R.clearDepth(); R.render(front, camera); R.autoClear = auto; },
  };
}
