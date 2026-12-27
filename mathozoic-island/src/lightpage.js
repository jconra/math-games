// A PAGE OF LIGHT that hangs before your eyes, as "Animals" does (tamepage.js): its frame, its buttons, the figures of light that stand on it, a press, the mouse over it, up and away. The hatchery log and the incubator's page are two of them.
//   (P.low: on a phone on its side, a page with a tab: labs/holo-ui/low.js's { w, h, top }; then paint for that size)
//   const P = makePage(G, { wide: [w, h], tall: [w, h], paint(g, P), tab: ['tab:eggs', 'Eggs'], at: 1, read(), stood(dt), shown(on) })
//     paint draws it (P.w, P.h, P.tall; P.button(g, id, text, x, y, w, h, { does, on, dull }), P.tabs(g), P.ring(g, cx, cy, R)); tab: it joins the row of pages of what you carry, at that place in the row; read() a few times a second while it is up:
//     set P.dirty when what it shows has changed; stood(dt) each frame: put the figures (P.stand(figure, cx, cy, big, turn)); shown(on): it came up, or went
//   P.show(on), P.open, P.keys(), P.step(dt), P.draw(renderer)
import * as THREE from 'three';
import { Panel, PAGES, makeCone } from '../../labs/holo-ui/holo.js?v=10';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { drawFrame, drawTab, drawButton, INK, glow } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=3';
import { fit } from '../../labs/holo-ui/inventory.js?v=18';
import { hang, lowOf, lowTabs, tabRow, overTab } from '../../labs/holo-ui/low.js?v=4';

export function makePage(G, { wide = [712, 432], tall = [424, 640], paint, tab = null, at = 1, read = () => {}, stood = () => {}, shown = () => {}, cone: beam = true }) {
  const { carry, camera, sounds, input } = G, A = carry.A, scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root); let open = false, up = null, low = null, look = 0, fresh = true, last = null;
  const N = new Panel({ w: 10, h: 10, s: 1 /* (left out, a panel is a 500th of its size: the page was up, and nobody saw it) */, draw: (g) => paint(g, P), depth: false, order: 40, items: false }), cone = makeCone({ depth: false, order: 38, soft: 0.8 }); root.add(N.group); scene.add(cone.group); root.visible = false;
  if (tab) { A.tabs.splice(at, 0, tab); const name = tab[0].slice(4), click0 = carry.own.click; carry.own.click = (r) => { if (r.tab === name) { carry.show(false); show(true); return; } click0(r); }; }
  const pressed0 = carry.pressed; carry.pressed = (x, y, touch) => (open ? pressed(x, y, touch) : pressed0.call(carry, x, y, touch)); const isOpen = Object.getOwnPropertyDescriptor(carry, 'open').get; Object.defineProperty(carry, 'open', { configurable: true, get: () => open || isOpen.call(carry) });
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), F3 = new THREE.Vector3(), W3 = new THREE.Vector3(), at3 = new THREE.Vector3(), sized = () => { const t = A.W < 700 && A.H > A.W; /* (on a phone on its side: a page among the pack's has their size there, and paints by P.low; one by itself is as it is wide, as large as the screen lets it) */ low = !A.low ? null : tab ? A.low : lowOf(A.W, A.H, { w: wide[0], h: wide[1], top: 0 }); const [w, h] = low ? [low.w, low.h] : t ? tall : wide; up = t; if (N.w !== w || N.h !== h) { N.size(w, h, low?.lift || 0); N.dirty = true; } };
  function find(x, y, pad = 0) { ndc.set(x / A.W * 2 - 1, 1 - y / A.H * 2); ray.setFromCamera(ndc, camera); const m = N.meet(ray); return m ? { r: N.at(m.x, m.y, pad), on: m.x > 0 && m.y > 0 && m.x < N.w && m.y < N.h } : null; }
  function pressed(x, y, touch) { const h = find(x, y, touch ? 6 : 0); if (h && h.r) { const r = h.r; if (r.tab) { show(false); if (r.tab === 'inv') carry.show(true); else carry.own.click({ tab: r.tab }); } else r.does?.(); } else if (!h || !h.on) show(false); return true; }
  function show(on) { if (on === open) return; open = on; if (tab) carry.page = on; if (on) { if (carry.own.open) carry.show(false); sized(); read(); fresh = !root.visible; root.visible = true; } sounds.play(on ? 'inventory opens' : 'inventory shuts'); N.show(on); N.dirty = true; shown(on); }
  G.canvas.addEventListener('pointermove', (e) => { last = e.pointerType === 'touch' ? null : e; });
  PAGES.set(N, () => open);
  const P = {
    panel: N, find, show, get open() { return open; }, get up() { return root.visible; }, get w() { return N.w; }, get h() { return N.h; }, get tall() { return up; }, get low() { return low && low.top ? low : null; }, get touch() { return A.touch; }, set dirty(v) { if (v) N.dirty = true; }, frame(g, o = {}) { if (P.low) { drawFrame(g, 0, 0, N.w, N.h, { cut: [0, 14, 14, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72, ...o }); return; } drawFrame(g, 0, 0, N.w, N.h, { cut: [0, 14, 14, 14], steps: { right: [[60, 130, 5]], bottom: [[110, -110, 6]] }, lit: ['bottom0', 'right0'], ...o }); },
    tabs(g) { if (P.low) { lowTabs(g, N, low, A.tabs.map(([id, t]) => [id, t, { tab: id.slice(4) }]), tab[0], { shut: { does: () => show(false) } }); return; } const row = tabRow(A.tabs.map((q) => q[1]), N.w); A.tabs.forEach(([id, t], i) => { const { x, w, text } = row[i], on = !!tab && id === tab[0], up = overTab(A), hot = !on && N.hit(id, x, -24 - up, w - 12, 26 + up, { tab: id.slice(4) }); drawTab(g, x, -24, w, 24, on); write(g, t, text, -7, 12, { colour: on || hot ? INK.hot : INK.soft }); }); },
    button(g, id, t, x, y, w, h, o = {}) { const hot = !o.dull && N.hit(id, x, y, w, h, o); drawButton(g, x, y, w, h, o.dull ? 'off' : hot ? 'hot' : o.on ? 'on' : ''); const L = String(t).split('\n'), s = Math.min(o.size || 12, ...L.map((q) => 12 * (w - 16) / Math.max(1, widthOf(q, 12)))); L.forEach((q, i) => write(g, q, x + w / 2, y + h / 2 + 6 + (i - (L.length - 1) / 2) * 19, s, { align: 'center', colour: o.dull ? INK.dim : INK.hot })); },
    ring(g, cx, cy, R, k = 1) { g.save(); for (const [r, a, lw] of [[1, 1, 2], [0.86, 0.45, 0.8], [0.62, 0.7, 1.2], [1.16, 0.25, 0.8]]) { g.globalAlpha = a * k; g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.24, 0, 0, 7); glow(g, lw, INK.line, 1.1); } g.restore(); },
    // a figure of light (figure.js wireOf's group) on the page: its foot at (cx, cy), so many of the page's points for each of its own metres
    join(o) { o.userData.first.renderOrder = 41; o.userData.body.renderOrder = 42; N.group.add(o); }, stand(o, cx, cy, big, turn, { k = 1, tilt = 0.12 } = {}) { o.scale.setScalar(big); N.spot(cx, cy, 0, o.position); o.rotation.set(tilt, turn, 0); o.userData.u.uOpen.value = N.open; o.userData.u.uAlpha.value = k; o.visible = N.open > 0.3; }, get t() { return A.t; },
    keys() { if (open && (input.tap('Escape') | input.tap('KeyI') | input.tap('Tab') | (tab ? 0 : input.tap('KeyE')))) show(false); else if (open && tab && input.tap('KeyM')) { show(false); input.press('KeyM'); /* (the map in its place, not over it) */ } },
    step(dt) {
      if (!root.visible) return; if (open && !G.may()) show(false); if (!N.group.visible && !open) { root.visible = false; cone.set(W3, N); return; } sized(); if (open && (look -= dt) <= 0) { look = 0.3; read(); }
      const D = 1.15, s1 = fit(camera, D, up ? N.w + 20 : 250 + 372 + 262 + 40, up ? N.h + 40 : 480, ...(up ? [0.93, 0.8] : [0.8, 0.74])); camera.getWorldDirection(F3); W3.copy(camera.position).addScaledVector(F3, D); W3.y += 0.006 * Math.sin(A.t * 1.3) - (up ? 0 : 0.012); let s = s1; if (low) { W3.y += 0.012 - 0.003 * Math.sin(A.t * 1.3); s = hang(W3, camera, D, low, A.H); } const k = fresh ? 1 : 1 - Math.exp(-dt * 13); root.position.lerp(W3, k); root.quaternion.slerp(camera.quaternion, k); root.scale.setScalar(s); fresh = false; stood(dt);
      const h = open && last && !last.buttons ? find(...spotOf(last, G.canvas)) : null; N.setHot(h && h.r ? h.r.id : null); if (open) G.canvas.style.cursor = h && h.r ? 'pointer' : ''; N.update(dt); root.updateMatrixWorld(true); if (beam) cone.set(A.wristAt(at3), N, 0.012);
    },
    draw(r) { if (!root.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(scene, camera); r.autoClear = auto; },
  };
  return P;
}
