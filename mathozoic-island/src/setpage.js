// THE PAGE OF SETTINGS (a system: systems.js): from the cog in the upper right of the screen (menubutton.js), the small gear on what you carry, and by Escape when nothing else is open. The same light, lines and buttons as the pack's; every line
// is one press, done at once and kept (settings.js; how risky it is with the island itself, save.js; how fine the picture is with the governor, shared/quality.js). Nothing here asks "are you sure".
// What each of them does is main.js's (G.own, G.risky, G.toStart), the governor's, and toolbar.js's. No switch for the math questions: the game's maker wants that hidden.
//   G.of.settings     { open, show(on), page (its panel), bar (toolbar.js) }
// Where everything lies: setplaces.js. What the keys do: G.keys (keys.js), where any part of the game puts a line of its own.
import * as THREE from 'three';
import { Panel, PAGES, makeCone } from '../../labs/holo-ui/holo.js?v=10';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { drawFrame, drawTab, drawButton, outline, INK, glow } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { fit } from '../../labs/holo-ui/inventory.js?v=19';
import { hang, lowTabs } from '../../labs/holo-ui/low.js?v=5';
import { MEMORY, K } from './quality.js?v=20';
import { RISKS } from './scare.js?v=3';
import { drawSign } from './risksigns.js?v=1';
import { LOUD, MUSIC, TURN } from './settings.js?v=2';
import { makeToolbar } from './toolbar.js?v=7';
import { places, shares, lay } from './setplaces.js?v=4';

export const PICTURES = [[null, 'By itself'], ['potato', 'Fast'], ['normal', 'Normal'], ['gaming', 'Best']];
export async function make(G) {
  const { carry, camera, input, sounds, gather, own, governor } = G, A = carry.A, scene = new THREE.Scene(), root = new THREE.Group(), P = new Panel({ w: 10, h: 10, draw: paint, depth: false, order: 40, items: false }), cone = makeCone({ depth: false, order: 38, soft: 0.8 }), T = makeToolbar(G, own);
  root.add(P.group); scene.add(root, cone.group); root.visible = false; let open = false, tall = null, low = null, fresh = true, last = null, note = '', still = 1, was = '', tab = 'set', rolls = null, wants = 0;
  // (a page beside it: tellus.js "Tell us")
  const tell = () => G.of.tellus || null, go = (t) => { if (tab === t) return; if (tab === 'tell') tell()?.away(); tab = t; if (t === 'tell') tell()?.opened(A.touch); layout(); P.dirty = true; }, turned = (t) => () => { sounds.play('to hand'); go(t); }, sizeNow = () => (tab === 'tell' ? tell().size(tall, A.touch, low) : places(tall, A.touch, G.keys.lines(A.touch).length, low).size);
  // the gear on the pack (inventory.js A.gear), and what is pressed on this page while it is up
  A.gear = true; carry.own.dirty(); const click0 = carry.own.click, pressed0 = carry.pressed; carry.own.click = (r) => { if (r.gear) { carry.show(false); show(true); return; } click0(r); };
  carry.pressed = (x, y, touch) => (open ? pressed(x, y, touch) : (!carry.open && T.pressed(x, y)) || pressed0.call(carry, x, y, touch)); const isOpen = Object.getOwnPropertyDescriptor(carry, 'open').get; Object.defineProperty(carry, 'open', { configurable: true, get: () => open || isOpen.call(carry) });

  // ── what each line does ──
  const picks = () => MEMORY.savedTier(), picture = (tier) => { governor.pin(tier); if (tier) governor.set(K.START.scenery[tier], K.START.animals[tier], 'chosen by hand'); };
  const did = (fn, sound = 'to hand') => () => { fn(); note = ''; if (sound) sounds.play(sound); P.dirty = true; };
  const leave = () => { if (G.toStart()) return; note = 'This browser does not save'; P.dirty = true; };

  // ── drawn ──
  const label = (g, t, q) => write(g, t, q.x, q.y - 8, 11, { colour: INK.soft });
  const long = (t, px) => t.map((v) => widthOf(v, px));
  function button(g, id, t, x, y, w, h, on, does) { const hot = P.hit(id, x, y, w, h, { does }); drawButton(g, x, y, w, h, hot || on ? 'hot' : ''); if (on) { g.beginPath(); g.moveTo(x + 12, y + h - 3); g.lineTo(x + w - 12, y + h - 3); glow(g, 2.2, '#e6f7ff', 1); } write(g, t, x + w / 2, y + h / 2 + 5, Math.min(12, 12 * (w - 12) / Math.max(1, widthOf(t, 12))), { align: 'center', colour: on || hot ? '#ffffff' : INK.text }); }
  // (one press for each step: bars that rise, lit as far as it is now; the first of them may be a word)
  function steps(g, id, n, now, q, first, does) {
    const gap = 5, w = (q.w - gap * (n - 1)) / n; for (let i = 0; i < n; i++) { const x = q.x + i * (w + gap), hot = P.hit(id + i, x, q.y, w, q.h, { does: does(i) }), on = first ? i > 0 && i <= now : i <= now; if (first && !i) { drawButton(g, x, q.y, w, q.h, hot || now === 0 ? 'hot' : ''); write(g, first, x + w / 2, q.y + q.h / 2 + 5, 11, { align: 'center', colour: now === 0 || hot ? '#ffffff' : INK.text }); continue; }
      const k = (first ? i : i + 1) / (first ? n - 1 : n), hh = Math.max(9, (q.h - 4) * (0.22 + 0.78 * k)), y = q.y + q.h - hh, pts = outline(x, y, w, hh, { cut: [Math.min(8, hh * 0.4), 0, 0, 0] }); g.beginPath(); pts.forEach((p, j) => (j ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = on ? (hot ? 'rgba(130, 215, 255, 0.72)' : 'rgba(80, 180, 250, 0.52)') : hot ? 'rgba(80, 180, 250, 0.3)' : 'rgba(5, 26, 52, 0.45)'; g.fill(); g.save(); if (!on && !hot) g.globalAlpha *= 0.5; glow(g, i === now ? 1.7 : 1, i === now ? '#e6f7ff' : INK.line, on ? 0.8 : 0.4); g.restore(); }
  }
  // (on a phone on its side what the thumbs do has a tab of its own: beside all the rest its lines were 6 points high)
  function tabs(g) { if (low) { lowTabs(g, P, low, [['set', 'Settings'], ['keys', A.touch ? 'Thumbs' : 'Keys'], ...(tell() ? [['tell', tell().name]] : [])].map(([id, t]) => ['tab:' + id, t, { does: turned(id) }]), 'tab:' + tab, { shut: { does: () => show(false) } }); return; } let x = 0; for (const [id, t] of [['set', 'Settings'], ...(tell() ? [['tell', tell().name]] : [])]) { const wt = widthOf(t, 12) + 46, on = id === tab, up = A.touch ? 40 : 24, hot = !on && P.hit('tab:' + id, x, -up, wt - 12, up + 2, { does: turned(id) }); drawTab(g, x, -24, wt, 24, on); write(g, t, x + 14, -7, 12, { colour: on || hot ? INK.hot : INK.soft }); x += wt - 14; } }
  function paint(g) {
    const Q = places(tall, A.touch, G.keys.lines(A.touch).length, low), [w, h] = sizeNow(); if (low) drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72 }); else drawFrame(g, 0, 0, w, h, { cut: [0, 16, 16, 16], steps: { right: tall ? [[90, 200, 5]] : [[60, 150, 5]], bottom: [[110, -110, 6]], left: tall ? [[300, 420, 5]] : [] }, lit: ['bottom0', 'right0'] }); tabs(g);
    if (!low) { const q = Q.shut, hot = P.hit('shut', w - q.w, q.y, q.w, q.h, { does: () => show(false) }), cx = w - 22, cy = 19; g.beginPath(); g.moveTo(cx - 6, cy - 6); g.lineTo(cx + 6, cy + 6); g.moveTo(cx + 6, cy - 6); g.lineTo(cx - 6, cy + 6); glow(g, 1.4, hot ? '#ffffff' : INK.line, 0.8); }
    if (tab === 'tell') { tell().paint(g, P, { tall, touch: A.touch, button, low }); return; }
    if (tab === 'keys') { theKeys(g, Q.keys, A.touch ? 1 : 2); return; }
    label(g, 'Sound', Q.sound); steps(g, 'sound', LOUD.length, own.sound, Q.sound, 'Off', (i) => did(() => own.set('sound', i), 'beam lands'));
    label(g, 'Music', Q.music); steps(g, 'music', MUSIC.length, own.music, Q.music, 'Off', (i) => did(() => own.set('music', i)));
    label(g, 'Picture', Q.picture); { const q = Q.picture, now = picks(), B = shares(long(PICTURES.map((p) => p[1]), 12), q.w, 6, 60); PICTURES.forEach(([t, word], i) => button(g, 'pic' + i, word, q.x + B[i][0], q.y, B[i][1], q.h, t === now, did(() => picture(t)))); }
    label(g, 'Looking round, slow to quick', Q.look); steps(g, 'turn', TURN.length, own.turn, Q.look, null, (i) => did(() => own.set('turn', i))); if (low) wrap('Looking up and down', 11, Q.up.w).forEach((t, i, L) => write(g, t, Q.up.x, Q.up.y + Q.up.h / 2 + 5 + (i - (L.length - 1) / 2) * 17, 11, { colour: INK.soft })); button(g, 'over', own.over ? 'Up is down' : 'Up is up', Q.over.x, Q.over.y, Q.over.w, Q.over.h, own.over, did(() => own.set('over', !own.over)));
    label(g, 'The tools', Q.bar); { const q = Q.bar, bw = (q.w - 6) / 2; button(g, 'bar0', 'Only in the pack', q.x, q.y, bw, q.h, !own.bar, did(() => own.set('bar', false))); button(g, 'bar1', 'Always there', q.x + bw + 6, q.y, bw, q.h, own.bar, did(() => own.set('bar', true))); }
    // how risky it is: the three signs, and each is heard as it is chosen (the one before is let go)
    label(g, 'Difficulty', Q.risky); const now = G.scare(); { const q = Q.risky, B = shares(long(RISKS.map((c) => c.big), 10.5), q.w, 7, q.h * 0.88), size = Math.min(q.h * 0.6, (Math.min(...B.map((b) => b[1])) - 14) / 1.5); RISKS.forEach((c, i) => { const x = q.x + B[i][0], cw = B[i][1], on = c.value === now, hot = P.hit('risk' + i, x, q.y, cw, q.h, { does: did(() => { G.risky(c.value); sounds.stop(rolls, 0.6); rolls = sounds.play(`risk ${c.value}`); }, null) }); drawButton(g, x, q.y, cw, q.h, on || hot ? 'hot' : ''); g.save(); if (!on && !hot) g.globalAlpha *= 0.75; drawSign(g, c.sign, x + cw / 2, q.y + q.h * 0.4, size, on ? '#ffffff' : INK.text, 'rgba(6, 30, 58, 0.9)'); g.restore(); if (on) { g.beginPath(); g.moveTo(x + 14, q.y + q.h - 3); g.lineTo(x + cw - 14, q.y + q.h - 3); glow(g, 2.2, '#e6f7ff', 1); } write(g, c.big, x + cw / 2, q.y + q.h - 11, 10.5, { align: 'center', colour: on || hot ? '#ffffff' : INK.text }); });
      const c = RISKS.find((r) => r.value === now); if (c) wrap(c.small.join(' '), 10.5, Q.said.w).slice(0, 2).forEach((t, i) => write(g, t, Q.said.x, Q.said.y + i * 17, 10.5, { colour: INK.text })); }
    // the keys, or the thumbs
    if (!low) theKeys(g, Q.keys, A.touch ? 1 : 2);
    button(g, 'go', note || 'To the start (it is saved)', Q.go.x, Q.go.y, Q.go.w, Q.go.h, false, leave);
  }
  function theKeys(g, q, cols) {
    const L = G.keys.lines(A.touch), K = lay(L, q, cols, widthOf, ...(low ? [15, 36] : [])); L.forEach(([k, what], i) => { const { x, kx, y } = K.at[i]; write(g, k, x, y, K.size, { colour: INK.hot }); write(g, what, kx, y, K.size, { colour: INK.soft }); });
  }

  // ── up and away ── (as your animals' page: tamepage.js)
  function layout() { tall = A.W < 700 && A.H > A.W; if (!!low !== !!A.low) P.dirty = true; low = A.low || null; if (!low && tab === 'keys') tab = 'set'; const [w, h] = sizeNow(); if (P.w !== w || P.h !== h) { P.size(w, h, low?.lift || 0); P.dirty = true; } }
  PAGES.set('setpage', () => open);
  function show(on) { if (on === open) return; open = on; carry.page = on; note = ''; if (on) { tab = 'set'; if (carry.own.open) carry.show(false); layout(); fresh = !root.visible; root.visible = true; } else if (tab === 'tell') tell()?.away(); sounds.play(on ? 'inventory opens' : 'inventory shuts'); P.show(on); P.dirty = true; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), F3 = new THREE.Vector3(), W3 = new THREE.Vector3(), at3 = new THREE.Vector3();
  function find(x, y, pad = 0) { ndc.set(x / A.W * 2 - 1, 1 - y / A.H * 2); ray.setFromCamera(ndc, camera); const m = P.meet(ray); return m ? { r: P.at(m.x, m.y, pad), on: m.x > 0 && m.y > (low ? -low.top : -26) && m.x < P.w && m.y < P.h } : null; }
  function pressed(x, y, touch) { const h = find(x, y, touch ? 3 : 0); if (h && h.r) h.r.does?.(); else if (!h || !h.on) { if (tab === 'tell' && tell().writing) tell().away(); else show(false); } else if (tab === 'tell') tell().away(); return true; }
  G.canvas.addEventListener('pointermove', (e) => { last = e.pointerType === 'touch' ? null : e; });
  // (is anything else up that Escape is for? Then that; and for a moment after it has gone, the same press is not taken for this one)
  const others = () => isOpen.call(carry) || gather.ask.isOpen || gather.busy || gather.more.some((m) => m.page || m.busy) || Object.entries(G.of).some(([k, s]) => k !== 'settings' && s?.busy) || !!G.base?.up || !G.may();
  return {
    get open() { return open; }, get busy() { return open; }, /* (the cog: now, or as soon as what your hands are at is done) */ ask() { wants = 4; }, /* (no page of any kind is up: the cog may be seen) */ get clear() { return !open && !isOpen.call(carry) && !gather.ask.isOpen && !gather.more.some((m) => m.page) && !G.base?.up && G.may() && ![...PAGES.values()].some((f) => f()); }, aside() { const was = open; show(false); return was; }, show, page: P, bar: T, find,
    // (M with the page up: the map in its place, not over it)
    keys() { if (open) { if (input.tap('Escape') | input.tap('KeyI') | input.tap('Tab')) show(false); else if (input.tap('KeyM')) { show(false); input.press('KeyM'); } return; } if (others()) { still = 0; return; } if (input.tap('Escape') && still > 0.25) show(true); },
    step(dt) {
      still += dt; if (wants > 0) { if (open) wants = 0; else if (!others()) { wants = 0; show(true); } else wants -= dt; } T.step(dt, !open && !others()); if (!root.visible) return; if (open && !G.may()) show(false); if (!P.group.visible && !open) { root.visible = false; cone.set(W3, P); return; } layout(); const now = [G.scare(), own.sound, own.music, own.turn, own.over, own.bar, picks(), A.touch, G.keys.lines(A.touch)].join(); if (now !== was) { was = now; P.dirty = true; }
      const D = 1.15, s1 = fit(camera, D, tall ? P.w + 20 : 250 + 372 + 262 + 40, tall ? P.h + 40 : 480, ...(tall ? [0.93, 0.8] : [0.8, 0.74])); camera.getWorldDirection(F3); W3.copy(camera.position).addScaledVector(F3, D); W3.y += 0.006 * Math.sin(A.t * 1.3) - (tall ? 0 : 0.012); let s = s1; if (low) { W3.y += 0.012 - 0.003 * Math.sin(A.t * 1.3); s = hang(W3, camera, D, low, A.H); } const k = fresh ? 1 : 1 - Math.exp(-dt * 13); root.position.lerp(W3, k); root.quaternion.slerp(camera.quaternion, k); root.scale.setScalar(s); P.group.scale.setScalar(1); fresh = false;
      const h = open && last && !last.buttons ? find(...spotOf(last, G.canvas)) : null; P.setHot(h && h.r ? h.r.id : null); if (open) G.canvas.style.cursor = h && h.r ? 'pointer' : ''; P.update(dt); root.updateMatrixWorld(true); cone.set(A.wristAt(at3), P, 0.012);
    },
    draw(r) { T.draw(r); if (!root.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(scene, camera); r.autoClear = auto; },
  };
}
