// THE PAGE OF SETTINGS (a system: systems.js): from the small gear in the corner of what you carry, and by Escape when nothing else is open. The same light, lines and buttons as the pack's; every line
// is one press, done at once and kept (settings.js; how risky it is with the island itself, save.js; how fine the picture is with the governor, shared/quality.js). Nothing here asks "are you sure".
// What each of them does is main.js's (G.own, G.risky, G.toStart), the governor's, and toolbar.js's. No switch for the math questions: the game's maker wants that hidden.
//   G.of.settings     { open, show(on), page (its panel), bar (toolbar.js) }
import * as THREE from 'three';
import { Panel, makeCone } from '../../labs/holo-ui/holo.js?v=5';
import { drawFrame, drawTab, drawButton, outline, INK, glow } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=3';
import { fit } from '../../labs/holo-ui/inventory.js?v=9';
import { MEMORY, K } from './quality.js?v=11';
import { SLIDES } from './slides.js?v=4';
import { drawSign } from './risksigns.js?v=1';
import { LOUD, TURN } from './settings.js?v=1';
import { makeToolbar } from './toolbar.js?v=1';

export const WIDE = [712, 432], TALL = [424, 640];
export const PICTURES = [[null, 'By itself'], ['potato', 'Fast'], ['normal', 'Normal'], ['gaming', 'Best']], RISKS = SLIDES.find((s) => s.sets === 'scare').choices;
// what the keys do, and the thumbs: this game's own, and no more
export const KEYS = [['W A S D', 'walk'], ['Shift', 'run'], ['Drag', 'look round'], ['Wheel', 'near or far'], ['V', 'your own eyes'], ['E', 'use a thing'], ['I', 'your pack'], ['C', 'make'], ['M', 'map'], ['P', 'plan a fence'], ['1 to 5', 'tools'], ['Esc', 'this page']];
export const THUMBS = [['Left thumb', 'walk, farther out: run'], ['Right thumb', 'look round'], ['Two fingers', 'near or far'], ['Tap a sign', 'do what it says']];
// WHERE EVERYTHING LIES, for a wide window and an upright one; touch: thumb high. -> { x, y, w, h } by name (tests/settings.test.mjs: nothing over anything else, a thumb can hit each)
export function places(tall, touch) {
  const [w, h] = tall ? TALL : WIDE, bh = touch ? 46 : 34, x = tall ? 18 : 22, W = tall ? w - 36 : 350, pitch = bh + (touch ? 31 : 30), y0 = tall ? 38 : 40, at = (i, a = 0, b = 1) => ({ x: x + a * W, y: y0 + i * pitch, w: (b - a) * W, h: bh }), R = tall ? { x, w: W } : { x: 398, w: w - 398 - 22 };
  const risky = { x: R.x, y: tall ? y0 + 4 * pitch : y0, w: R.w, h: tall ? 84 : 96 }, go = { x, y: h - 18 - bh, w: W, h: bh }, down = risky.y + risky.h + (tall ? 38 : 54), foot = tall ? go.y - 8 : h - 18;
  return { size: [w, h], sound: at(0), picture: at(1), look: at(2, 0, 0.6), over: at(2, 0.63, 1), bar: at(3), risky, said: { x: R.x, y: risky.y + risky.h + 18, w: R.w, h: 14 }, keys: { x: R.x, y: down, w: R.w, h: foot - down }, go, shut: { x: w - (touch ? 48 : 40), y: 0, w: touch ? 48 : 40, h: touch ? 38 : 34 } };
}

export async function make(G) {
  const { carry, camera, input, sounds, gather, own, governor } = G, A = carry.A, scene = new THREE.Scene(), root = new THREE.Group(), P = new Panel({ w: 10, h: 10, draw: paint, depth: false, order: 40, items: false }), cone = makeCone({ depth: false, order: 38, soft: 0.8 }), T = makeToolbar(G, own);
  root.add(P.group); scene.add(root, cone.group); root.visible = false; let open = false, tall = null, fresh = true, last = null, note = '', still = 1, was = '';
  // the gear on the pack (inventory.js A.gear), and what is pressed on this page while it is up
  A.gear = true; carry.own.dirty(); const click0 = carry.own.click, pressed0 = carry.pressed; carry.own.click = (r) => { if (r.gear) { carry.show(false); show(true); return; } click0(r); };
  carry.pressed = (x, y, touch) => (open ? pressed(x, y, touch) : (!carry.open && T.pressed(x, y)) || pressed0.call(carry, x, y, touch)); const isOpen = Object.getOwnPropertyDescriptor(carry, 'open').get; Object.defineProperty(carry, 'open', { configurable: true, get: () => open || isOpen.call(carry) });

  // ── what each line does ──
  const picks = () => MEMORY.savedTier(), picture = (tier) => { governor.pin(tier); if (tier) governor.set(K.START.scenery[tier], K.START.animals[tier], 'chosen by hand'); };
  const did = (fn, sound = 'to hand') => () => { fn(); note = ''; if (sound) sounds.play(sound); P.dirty = true; };
  const leave = () => { if (G.toStart()) return; note = 'This browser does not save'; P.dirty = true; };

  // ── drawn ──
  const label = (g, t, q) => write(g, t, q.x, q.y - 8, 11, { colour: INK.soft });
  function button(g, id, t, x, y, w, h, on, does) { const hot = P.hit(id, x, y, w, h, { does }); drawButton(g, x, y, w, h, hot || on ? 'hot' : ''); if (on) { g.beginPath(); g.moveTo(x + 12, y + h - 3); g.lineTo(x + w - 12, y + h - 3); glow(g, 2.2, '#e6f7ff', 1); } write(g, t, x + w / 2, y + h / 2 + 5, Math.min(12, 12 * (w - 12) / Math.max(1, widthOf(t, 12))), { align: 'center', colour: on || hot ? '#ffffff' : INK.text }); }
  // (one press for each step: bars that rise, lit as far as it is now; the first of them may be a word)
  function steps(g, id, n, now, q, first, does) {
    const gap = 5, w = (q.w - gap * (n - 1)) / n; for (let i = 0; i < n; i++) { const x = q.x + i * (w + gap), hot = P.hit(id + i, x, q.y, w, q.h, { does: does(i) }), on = first ? i > 0 && i <= now : i <= now; if (first && !i) { drawButton(g, x, q.y, w, q.h, hot || now === 0 ? 'hot' : ''); write(g, first, x + w / 2, q.y + q.h / 2 + 5, 11, { align: 'center', colour: now === 0 || hot ? '#ffffff' : INK.text }); continue; }
      const k = (first ? i : i + 1) / (first ? n - 1 : n), hh = Math.max(9, (q.h - 4) * (0.22 + 0.78 * k)), y = q.y + q.h - hh, pts = outline(x, y, w, hh, { cut: [Math.min(8, hh * 0.4), 0, 0, 0] }); g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = on ? (hot ? 'rgba(130, 215, 255, 0.72)' : 'rgba(80, 180, 250, 0.52)') : hot ? 'rgba(80, 180, 250, 0.3)' : 'rgba(5, 26, 52, 0.45)'; g.fill(); g.save(); if (!on && !hot) g.globalAlpha *= 0.5; glow(g, i === now ? 1.7 : 1, i === now ? '#e6f7ff' : INK.line, on ? 0.8 : 0.4); g.restore(); }
  }
  function paint(g) {
    const Q = places(tall, A.touch), [w, h] = Q.size; drawFrame(g, 0, 0, w, h, { cut: [0, 16, 16, 16], steps: { right: tall ? [[90, 200, 5]] : [[60, 150, 5]], bottom: [[110, -110, 6]], left: tall ? [[300, 420, 5]] : [] }, lit: ['bottom0', 'right0'] }); drawTab(g, 0, -24, widthOf('Settings', 12) + 46, 24, true); write(g, 'Settings', 14, -7, 12, { colour: INK.hot });
    { const q = Q.shut, hot = P.hit('shut', q.x, q.y, q.w, q.h, { does: () => show(false) }), cx = w - 22, cy = 19; g.beginPath(); g.moveTo(cx - 6, cy - 6); g.lineTo(cx + 6, cy + 6); g.moveTo(cx + 6, cy - 6); g.lineTo(cx - 6, cy + 6); glow(g, 1.4, hot ? '#ffffff' : INK.line, 0.8); }
    label(g, 'Sound', Q.sound); steps(g, 'sound', LOUD.length, own.sound, Q.sound, 'Off', (i) => did(() => own.set('sound', i), 'beam lands'));
    label(g, 'Picture', Q.picture); { const q = Q.picture, now = picks(), gap = 6, bw = (q.w - gap * 3) / 4; PICTURES.forEach(([t, word], i) => button(g, 'pic' + i, word, q.x + i * (bw + gap), q.y, bw, q.h, t === now, did(() => picture(t)))); }
    label(g, 'Looking round, slow to quick', Q.look); steps(g, 'turn', TURN.length, own.turn, Q.look, null, (i) => did(() => own.set('turn', i))); button(g, 'over', own.over ? 'Up is down' : 'Up is up', Q.over.x, Q.over.y, Q.over.w, Q.over.h, own.over, did(() => own.set('over', !own.over)));
    label(g, 'The tools', Q.bar); { const q = Q.bar, bw = (q.w - 6) / 2; button(g, 'bar0', 'Only in the pack', q.x, q.y, bw, q.h, !own.bar, did(() => own.set('bar', false))); button(g, 'bar1', 'Always there', q.x + bw + 6, q.y, bw, q.h, own.bar, did(() => own.set('bar', true))); }
    // how risky it is: the three signs of the safety briefing
    label(g, 'How risky it is', Q.risky); const now = G.scare(); { const q = Q.risky, gap = 7, cw = (q.w - gap * 2) / 3; RISKS.forEach((c, i) => { const x = q.x + i * (cw + gap), on = c.value === now, hot = P.hit('risk' + i, x, q.y, cw, q.h, { does: did(() => G.risky(c.value)) }); drawButton(g, x, q.y, cw, q.h, on || hot ? 'hot' : ''); g.save(); if (!on && !hot) g.globalAlpha *= 0.75; drawSign(g, c.sign, x + cw / 2, q.y + q.h * 0.4, q.h * 0.6, on ? '#ffffff' : INK.text, 'rgba(6, 30, 58, 0.9)'); g.restore(); if (on) { g.beginPath(); g.moveTo(x + 14, q.y + q.h - 3); g.lineTo(x + cw - 14, q.y + q.h - 3); glow(g, 2.2, '#e6f7ff', 1); } write(g, c.big, x + cw / 2, q.y + q.h - 11, 11, { align: 'center', colour: on || hot ? '#ffffff' : INK.text }); });
      const c = RISKS.find((r) => r.value === now); if (c) wrap(c.small.join(' '), 10.5, Q.said.w).slice(0, 2).forEach((t, i) => write(g, t, Q.said.x, Q.said.y + i * 17, 10.5, { colour: INK.text })); }
    // the keys, or the thumbs: all of one size, the largest at which the longest line fits
    { const q = Q.keys, L = A.touch ? THUMBS : KEYS, cols = A.touch ? 1 : 2, rows = Math.ceil(L.length / cols), step = Math.min(24, q.h / rows), cw = (q.w - 12 * (cols - 1)) / cols, wide = (i, z) => Math.max(...L.map((l) => widthOf(l[i], z))); let s = Math.min(11.5, step * 0.6); s = Math.min(s, s * cw / (wide(0, s) + 10 + wide(1, s))); const kw = wide(0, s) + 10; L.forEach(([k, what], i) => { const x = q.x + Math.floor(i / rows) * (cw + 12), y = q.y + (i % rows) * step + s + 2; write(g, k, x, y, s, { colour: INK.hot }); write(g, what, x + kw, y, s, { colour: INK.soft }); }); }
    button(g, 'go', note || 'To the start (it is saved)', Q.go.x, Q.go.y, Q.go.w, Q.go.h, false, leave);
  }

  // ── up and away ── (as your animals' page: tamepage.js)
  function layout() { const t = A.W < 700 && A.H > A.W; if (t !== tall) { tall = t; P.size(...(t ? TALL : WIDE)); P.dirty = true; } }
  function show(on) { if (on === open) return; open = on; carry.page = on; note = ''; if (on) { if (carry.own.open) carry.show(false); layout(); fresh = !root.visible; root.visible = true; } sounds.play(on ? 'inventory opens' : 'inventory shuts'); P.show(on); P.dirty = true; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), F3 = new THREE.Vector3(), W3 = new THREE.Vector3(), at3 = new THREE.Vector3();
  function find(x, y, pad = 0) { ndc.set(x / A.W * 2 - 1, 1 - y / A.H * 2); ray.setFromCamera(ndc, camera); const m = P.meet(ray); return m ? { r: P.at(m.x, m.y, pad), on: m.x > 0 && m.y > -26 && m.x < P.w && m.y < P.h } : null; }
  function pressed(x, y, touch) { const h = find(x, y, touch ? 3 : 0); if (h && h.r) h.r.does?.(); else if (!h || !h.on) show(false); return true; }
  G.canvas.addEventListener('pointermove', (e) => { last = e.pointerType === 'touch' ? null : e; });
  // (is anything else up that Escape is for? Then that; and for a moment after it has gone, the same press is not taken for this one)
  const others = () => isOpen.call(carry) || gather.ask.isOpen || gather.busy || gather.more.some((m) => m.page || m.busy) || Object.entries(G.of).some(([k, s]) => k !== 'settings' && s?.busy) || !!G.base?.up || !G.may();
  return {
    get open() { return open; }, get busy() { return open; }, aside() { const was = open; show(false); return was; }, show, page: P, bar: T, find,
    keys() { if (open) { if (input.tap('Escape') | input.tap('KeyI') | input.tap('Tab')) show(false); return; } if (others()) { still = 0; return; } if (input.tap('Escape') && still > 0.25) show(true); },
    step(dt) {
      still += dt; T.step(dt, !open && !others()); if (!root.visible) return; if (open && !G.may()) show(false); if (!P.group.visible && !open) { root.visible = false; cone.set(W3, P); return; } layout(); const now = [G.scare(), own.sound, own.turn, own.over, own.bar, picks(), A.touch].join(); if (now !== was) { was = now; P.dirty = true; }
      const D = 1.15, s = fit(camera, D, tall ? P.w + 20 : 250 + 372 + 262 + 40, tall ? P.h + 40 : 480, ...(tall ? [0.93, 0.8] : [0.8, 0.74])); camera.getWorldDirection(F3); W3.copy(camera.position).addScaledVector(F3, D); W3.y += 0.006 * Math.sin(A.t * 1.3) - (tall ? 0 : 0.012); const k = fresh ? 1 : 1 - Math.exp(-dt * 13); root.position.lerp(W3, k); root.quaternion.slerp(camera.quaternion, k); root.scale.setScalar(s); P.group.scale.setScalar(1); fresh = false;
      const b = G.canvas.getBoundingClientRect(), h = open && last && !last.buttons ? find(last.clientX - b.left, last.clientY - b.top) : null; P.setHot(h && h.r ? h.r.id : null); if (open) G.canvas.style.cursor = h && h.r ? 'pointer' : ''; P.update(dt); root.updateMatrixWorld(true); cone.set(A.wristAt(at3), P, 0.012);
    },
    draw(r) { T.draw(r); if (!root.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(scene, camera); r.autoClear = auto; },
  };
}
