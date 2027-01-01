// THE CRATE'S PAGE: what you carry beside what lies in the crate, as large as the pack's own page and before your eyes as that is, in the light that rises out of the crate. Every thing has its name
// under it and how many there are; a press moves all of it over, a drag some. An animal's pack (beastpack.js) is the same page. Its shape on a screen is a plain sum: spot.js crateOf.
//   const H = makeCratePage(A, buttons)   A: as crates.js hands it to its parts (scene, stage.emitter, inv, box, boxName, W, H, touch, changed())
//                                         buttons() -> [[act, words, off, key], ...], those under the slots; the x has the act 'shut'
//   H.P (the panel: regions { id: 'you:0' | 'crate:3', slot, key } or { act }), H.layout(), H.click(region), H.update(dt, camera), H.say(words, seconds)
import * as THREE from 'three';
import { Panel, PAGES, makeCone } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, drawSlot, drawButton, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, fitted } from '../../labs/holo-ui/type.js?v=4';
import { drawStore } from '../../labs/holo-ui/inventory.js?v=19';
import { ItemView } from '../../labs/holo-ui/items.js?v=6';
import { move, weight } from '../../labs/holo-ui/logic.js?v=9';
import { ITEMS } from './goods.js?v=12';
import { crateOf, nameOn } from './spot.js?v=11';

const D = 1.15, lbs = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1)), each = (lb) => (lb < 1 ? Math.round(1 / lb) + ' to a pound' : lbs(lb) + ' lb each');

export function makeCratePage(A, buttons) {
  const P = new Panel({ w: 10, h: 10, draw, depth: false, order: 40 }), cone = makeCone({ depth: false, order: 38, soft: 0.8 }), flying = [], F = new THREE.Vector3(), W = new THREE.Vector3(); P.speed = 1.8; A.scene.add(P.group, cone.group); let Z = null, fresh = true, note = '', noteT = 0;
  function layout() { const q = crateOf(A.W, A.H); if (Z && Object.keys(q).every((k) => q[k] === Z[k])) return; Z = q; P.size(Z.w, Z.h); P.dirty = true; }
  const say = (t, s = 1.8) => { note = t; noteT = t ? s : 0; P.dirty = true; };

  function box(g, list, key, s, name, x, y, x1) {
    const { bw, bh, cell, pic, row } = Z, left = key === 'you'; drawFrame(g, x, y, bw, bh, { cut: left ? [16, 10, 10, 16] : [10, 16, 16, 10], steps: Z.tall ? {} : left ? { left: [[70, 150, 5]] } : { right: [[70, 150, 5]] }, lit: Z.tall ? [] : [left ? 'left0' : 'right0'], film: 0.78 });
    // (its name, and how much is in it of what it holds; the x beside that)
    const t = 'of ' + s.limit + ' lb', n = String(Math.round(weight(s))), rx = x + bw - (x1 ? 56 : 16), tw = widthOf(t, 11); write(g, t, rx, y + 25, 11, { align: 'right', colour: INK.soft }); write(g, n, rx - tw - 8, y + 25, 15, { align: 'right', colour: INK.hot, weight: 1.05 }); const room = rx - tw - 8 - widthOf(n, 15) - 14 - (x + 16); write(g, name, x + 16, y + 25, fitted(name, 14, room), { colour: INK.hot });
    if (x1) { const hot = P.hit('shut', x + bw - 48, y, 48, 38, { act: 'shut' }), cx = x + bw - 25, cy = y + 20; for (const m of [1, -1]) { g.beginPath(); g.moveTo(cx - 7, cy - 7 * m); g.lineTo(cx + 7, cy + 7 * m); glow(g, 1.8, hot ? '#ffffff' : INK.hot, 0.9); } }
    s.slots.forEach((q, i) => {
      const cx = x + 10 + (i % Z.cols + 0.5) * cell, sx = cx - pic / 2, sy = y + Z.head + Math.floor(i / Z.cols) * row, id = key + ':' + i, hot = q && P.hit(id, cx - cell / 2 + 1, sy, cell - 2, row - 2, { slot: i, key, tip: ITEMS[q.id].name }); drawSlot(g, sx, sy, pic, !q ? 'empty' : hot ? 'hot' : 'full'); if (!q) return; list.push({ key: id, id: q.id, x: cx, y: sy + pic * 0.46, z: 0 /* (nearer the eye it would stand beside its slot, out at the edge) */, size: pic * 0.84, hot });
      if (q.n > 1) { const t = String(q.n), w = widthOf(t, 12) + 9; g.fillStyle = 'rgba(4, 20, 42, 0.78)'; g.beginPath(); g.moveTo(sx + pic - w - 6, sy + pic - 2); g.lineTo(sx + pic - w + 1, sy + pic - 19); g.lineTo(sx + pic - 1, sy + pic - 19); g.lineTo(sx + pic - 1, sy + pic - 8); g.lineTo(sx + pic - 7, sy + pic - 2); g.fill(); write(g, t, sx + pic - 5, sy + pic - 5, 12, { align: 'right', colour: '#ffffff', weight: 1.15 }); }
      const T = nameOn(ITEMS[q.id].name, cell - 2); T.lines.forEach((v, j) => write(g, v, cx, sy + pic + 11 + j * 10.5, T.size, { align: 'center', colour: hot ? '#ffffff' : INK.text }));
    });
    drawStore(g, x + 14, y + bh - 17, bw - 28, 8, s, { ticks: false });
  }
  function draw(g) {
    if (!Z) return; const list = [], { w, tall } = Z, at = tall ? [0, Z.bh + Z.gap] : [Z.bw + Z.gap, 0]; box(g, list, 'you', A.inv, 'You carry', 0, 0, tall); box(g, list, 'crate', A.box, A.boxName || 'Crate', ...at, !tall);
    // (what a press does, or the thing the mouse is on; and the buttons)
    const y = Z.h - Z.foot, B = buttons(), hot = P.hot && P.hot.split(':'), q = hot && (hot[0] === 'you' ? A.inv : hot[0] === 'crate' ? A.box : null)?.slots[+hot[1]], tip = q ? `${ITEMS[q.id].name}: ${each(ITEMS[q.id].lb)}` : A.touch ? 'Tap: all of it.  Drag: some.' : 'Click: all of it.  Drag: some.', line = note || tip, size = note ? 13 : 11, ink = { colour: note ? '#ffffff' : INK.text };
    drawFrame(g, 0, y, w, Z.foot, { cut: [12, 12, 14, 14], inner: 0, grid: 0, film: 0.72, line: 1 }); const bw = B.map(([, t, , key]) => Math.max(96, widthOf(t, 13) + 34 + (key ? 24 : 0))), sum = bw.reduce((s, v) => s + v, 0) + 8 * (B.length - 1), k = Math.min(1, (w - 20) / sum), by = y + Z.foot - Z.btn - 6; let x = 10;
    B.forEach(([act, t, off, key], i) => { const v = bw[i] * k, h2 = !off && P.hit(act, x, by, v, Z.btn, { act }); drawButton(g, x, by, v, Z.btn, off ? 'off' : h2 ? 'hot' : ''); const s = fitted(t, 13, v - 20 - (key ? 20 : 0)); write(g, t, x + v / 2 - (key ? 10 : 0), by + Z.btn / 2 + 5, s, { align: 'center', colour: off ? INK.dim : INK.hot }); if (key) write(g, key, x + v - 13, by + Z.btn / 2 + 5, 12, { align: 'right', colour: off ? INK.dim : INK.soft }); x += v + 8; });
    if (tall) write(g, line, w / 2, y + 17, fitted(line, size, w - 24), { align: 'center', ...ink }); else { const room = w - 16 - x - 8; write(g, line, w - 16, y + Z.foot / 2 + 5, fitted(line, size, room), { align: 'right', ...ink }); }
    P.items(list);
  }

  // a stack pressed: over it goes, the thing itself flying to its new slot, or into the stack that was there
  function click(r) {
    if (r.slot == null) return; const mine = r.key === 'you', from = mine ? A.inv : A.box, to = mine ? A.box : A.inv, q = from.slots[r.slot]; if (!q) return; const n0 = q.n, m = move(from, to, r.slot);
    if (m.n) { const j = to.slots.findIndex((s) => s && s.id === m.id), other = mine ? 'crate:' : 'you:', v = P.views.get(r.id); if (v && !P.views.has(other + j) && !m.left) { P.views.delete(r.id); P.views.set(other + j, v); v.hot = false; } else if (v) { const f = new ItemView(m.id, { order: P.order + 2 }); f.size = v.size; f.group.position.copy(v.group.position); P.group.add(f.group); flying.push({ v: f, key: other + j, t: 0, from: v.group.position.clone() }); } }
    if (m.left) say(m.n ? 'Only ' + m.n + ' of ' + n0 + ' fit' : mine ? (A.boxName ? 'It can carry no more' : 'The crate is full') : 'Too heavy to carry more'); P.hot = null; P.dirty = true; A.changed();
  }
  PAGES.set('crate', () => P.want > 0);
  return { P, layout, click, say, get open() { return P.want > 0; }, get shape() { return Z; }, show(on) { if (on) { fresh = !P.group.visible; note = ''; noteT = 0; } P.show(on); P.dirty = true; },
    update(dt, camera) {
      if (noteT > 0 && (noteT -= dt) <= 0) { note = ''; P.dirty = true; }
      // (held up before the eyes, following a little late, as the pack's page is: k points of the screen to each of its own)
      if (P.group.visible && Z) { const s = Z.k * 2 * D * Math.tan(camera.fov * Math.PI / 360) / A.H, k = fresh ? 1 : 1 - Math.exp(-dt * 13); camera.getWorldDirection(F); W.copy(camera.position).addScaledVector(F, D); W.y += 0.005 * Math.sin(A.t * 1.3); P.group.position.lerp(W, k); P.group.quaternion.slerp(camera.quaternion, k); P.group.scale.setScalar(s); fresh = false; }
      P.update(dt); P.group.updateMatrixWorld(true); cone.set(A.stage.emitter, P, 0.012);
      for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], to = P.views.get(f.key); f.t += dt / 0.42; if (f.t >= 1 || !to) { P.group.remove(f.v.group); f.v.dispose(); flying.splice(i, 1); continue; } const k = f.t * f.t * (3 - 2 * f.t); f.v.group.position.lerpVectors(f.from, to.group.position, k); f.v.group.position.z += Math.sin(k * Math.PI) * 60; f.v.update(dt, 1 - 0.5 * k); }
    } };
}
