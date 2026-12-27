// MAKING, WAY A: ON THE SCREEN. "Make" is a page beside what you carry (its tab, or C): every thing that can be made as a wire in a slot, its parts under its
// name, each with its texture if it is in the pack and a faint wire if it is not, with "1 more vine" where that is so. The one that is chosen turns large at the
// side, part by part. Pressed (or E), the two side panels fold away, the wire comes to the middle and the question stands beside it; then the parts leave their
// slots and fly into it, each filling its own piece, the screen closes and it goes into the hand.
// It hangs its page on inventory.js's own panels by their drawing (own.panels[i].drawIt), and changes nothing in that file.
//   (a fabricator: the same page rising from the machine instead of the wrist, with more things on it)
import * as THREE from 'three';
import { drawFrame, drawSlot, drawTab, outline, glow, INK } from './frame.js?v=1';
import { write, wrap, widthOf } from './type.js?v=3';
import { ITEMS } from './logic.js?v=9';
import { ItemView } from './items.js?v=6';
import { Assembly } from './things.js?v=12';
import { there, units } from './recipes.js?v=6';
import { lowTabs, lowButton, near, tabRow, overTab } from './low.js?v=4';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), cap = (t) => t[0].toUpperCase() + t.slice(1);
export const TAB = ['tab:make', 'Make'], STEP = 0.42, FLIGHT = 0.6, FILL = 0.55;
export function makeScreen(X) {
  const { A } = X, spot = V3(), P = V3(), Q = V3(); let own = null, was = [], page = false, bench = false, big = null, slide = 0, flights = [], go = null; const at = {};
  // ── hung on the inventory ── (once it is there)
  function hang() {
    own = A.own; was = own.panels.map((p) => p.drawIt); own.panels.forEach((p, i) => { p.drawIt = (g, C) => (page ? [body, mid, side][i](g, C) : was[i](g, C)); });
    const click0 = own.click; own.click = (r) => { if (r.shut) { click0(r); return; } if (r.tab === 'make') { W.turn(true); return; } if (r.tab === 'inv') { W.turn(false); return; } if (page && r.make) { press(r.make); return; } if (page && r.go) { X.start(); return; } if (page && !r.tab) return; click0(r); };
    const show0 = own.show; own.show = (v) => { if (!v) { if (page && X.busy) X.cancel(); if (bench && !shutting) unbench(); up = false; } else { if (bench && !X.busy) unbench(); if (page !== want) turn(want); } show0(v); want = false; }; own.show0 = show0;
  }
  let up = false, want = false, shutting = false; const tall = () => A.tall, low = () => A.low || null /* (a phone on its side, a game's own to say: low.js) */, dirty = () => own && own.dirty();
  function turn(v) { page = v; if (v) { if (!X.chosen) X.choose(X.list.find((id) => X.can(id)) || X.list[0]); up = true; } else { up = false; } dirty(); }
  // (a thing pressed: made, if everything is there; else shown large, with what is missing)
  function press(id) { const same = X.chosen === id; X.choose(id); if (X.can(id)) X.start(); else if (same) nudge(); }
  const nudge = () => { if (big) big.asm.pieces.forEach((p, i) => { if (!big.asm.have[i]) big.asm.flash[i] = 1; }); };

  // ── the page ──
  const tabs = (g, C, x, y) => { const row = tabRow(A.tabs.map((s) => s[1]), C.w - x); A.tabs.forEach(([id, t], i) => { const { w, text } = row[i], q = x + row[i].x, on = id === TAB[0], up = overTab(A), hot = C.hit(id, q, y - 24 - up, w - 12, 26 + up, { tab: id.slice(4) }); drawTab(g, q, y - 24, w, 24, on); write(g, t, x + text, y - 7, 12, { colour: on || hot ? INK.hot : INK.soft }); }); };
  const body = (g, C) => was[0](g, C);
  function rows(g, C, list, x, y, w, room) {
    const L = X.list, h = Math.min(tall() ? 104 : 132, room / L.length), S = Math.min(h - 22, 96); L.forEach((id, i) => {
      const y0 = y + i * h, can = X.can(id), hot = C.hit('make:' + id, x, y0, w, h - 10, { make: id }), on = id === X.chosen, U = units(X.recipe(id).of), have = there(A.inv, X.recipe(id).of);
      if (on || hot) { g.save(); drawFrame(g, x, y0, w, h - 10, { cut: [14, 6, 14, 6], inner: 0, grid: 0, film: hot ? 0.75 : 0.5, line: hot ? 1.7 : 1.1 }); g.restore(); } drawSlot(g, x + 8, y0 + (h - 10 - S) / 2, S, hot ? 'hot' : on ? 'on' : 'full'); list.push({ key: 'thing' + i, id, x: x + 8 + S / 2, y: y0 + (h - 10) / 2 - S * 0.03, size: S * 0.88, hot: hot && can, dim: !can });
      // (its name on the first line, what is missing at the line's end, and the parts under both: a part drawn over a name and nobody could read it)
      const tx = x + S + 24, room = w - S - 38, low = h < 74, line = y0 + (low ? 17 : 23), t = write(g, cap(ITEMS[id].name), tx, line, 14, { colour: can ? INK.hot : INK.text }), all = can ? '' : X.lack(id), few = have.filter((q) => !q).length, lack = widthOf(all, 9.5) > room - t - 12 ? `${few} more part${few > 1 ? 's' : ''}` : all /* (each of them by its name only where there is room to read it: they are all named below, once it is pressed) */; if (lack) write(g, lack, tx + room, line, Math.min(10.5, 10.5 * (room - t - 12) / Math.max(1, widthOf(lack, 10.5))), { align: 'right', colour: INK.soft });
      const u = Math.min(tall() ? 44 : 50, (room - (U.length - 1) * 4) / U.length, h - (low ? 37 : 46)), uy = y0 + h - (low ? 13 : 16) - u; U.forEach((q, j) => { const ux = tx + j * (u + 4); at[id + j] = [ux + u / 2, uy + u * 0.47]; drawSlot(g, ux, uy, u, have[j] ? 'full' : 'empty'); list.push({ key: 'part' + i + ':' + j, id: q, x: ux + u / 2, y: uy + u * 0.47, size: u * 0.86, hot: have[j], dim: !have[j] }); }); });
    return y + L.length * h;
  }
  // the ring of light it turns over, and the sign: what pressing does, or what is missing
  const pool = (g, cx, cy, R) => { g.save(); for (const [r, a, lw] of [[1, 1, 2], [0.86, 0.45, 0.8], [0.62, 0.7, 1.2], [1.2, 0.25, 0.8]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.24, 0, 0, 7); glow(g, lw, INK.line, 1.1); } g.globalAlpha = 1; const G = g.createLinearGradient(0, cy, 0, cy - R * 1.6); G.addColorStop(0, 'rgba(80, 180, 250, 0.3)'); G.addColorStop(1, 'rgba(80, 180, 250, 0)'); g.fillStyle = G; g.beginPath(); g.moveTo(cx - R, cy); g.lineTo(cx - R * 0.8, cy - R * 1.6); g.lineTo(cx + R * 0.8, cy - R * 1.6); g.lineTo(cx + R, cy); g.ellipse(cx, cy, R, R * 0.24, 0, 0, Math.PI); g.fill(); g.restore(); };
  function signAt(g, C, x, y, w, h = 36) {
    // (what is missing is no button: the whole width is for its words, as many lines as they want, upward; and no line ends in the middle of a thing)
    if (!X.can()) { const L = (X.lack() || 'No room for it').split(', ').reduce((M, q) => { const s = M.length ? M[M.length - 1] + ', ' + q : q; if (M.length && widthOf(s + ',', 12.5) <= w - 26) M[M.length - 1] = s; else { if (M.length) M[M.length - 1] += ','; M.push(q); } return M; }, []), h1 = Math.max(h, L.length * 18 + 16), y0 = y + h - h1; drawFrame(g, x, y0, w, h1, { cut: [10, 10, 10, 10], inner: 0, grid: 0, film: 0.6, line: 1.1 }); L.forEach((q, i) => write(g, q, x + 13, y0 + h1 / 2 + 5 + (i - (L.length - 1) / 2) * 18, 12.5, { colour: INK.text })); return; }
    const t = cap(X.verb()), key = A.touch ? 'Tap' : 'E', kw = key.length > 1 ? widthOf(key, 12) + 20 : 36, S = Math.min(12.5, 12.5 * (w - kw - 22) / widthOf(t, 12.5)), hot = C.hit('go', x, y, w, h, { go: true }); drawFrame(g, x + kw - 10, y + 2, w - kw + 10, h - 4, { cut: [0, 10, 0, 10], inner: 0, grid: 0, film: hot ? 0.85 : 0.6, line: hot ? 1.8 : 1.2 });
    g.beginPath(); outline(x, y, kw, h, { cut: [10, 0, 10, 0] }).forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); g.fillStyle = hot ? 'rgba(110, 200, 255, 0.75)' : 'rgba(28, 104, 168, 0.8)'; g.fill(); glow(g, 1.5, '#bfe9ff', 1); write(g, key, x + kw / 2, y + h / 2 + 7, key.length > 1 ? 12 : 16, { align: 'center', colour: '#ffffff', weight: 1.2 }); write(g, t, x + kw + 11, y + h / 2 + 6, S, { colour: INK.hot });
  }
  const lies = {};                                       // (where the large one stands on a panel, for the frame: [panel, x, y, size])
  // on a phone on its side: every thing in a slot a thumb can hit, and the one chosen with its parts under them; at the right it turns over its ring, what it does and the sign
  function across(g, C) {
    const list = [], w = C.w, h = C.h, L = X.list, id = X.chosen, I = ITEMS[id], U = units(X.recipe(id).of), have = there(A.inv, X.recipe(id).of), W = Math.round(w * 0.6), S = Math.min(64, (W - 40 - 6 * (L.length - 1)) / L.length), cols = S >= 46 ? L.length : Math.ceil(L.length / 2), s = Math.floor(S >= 46 ? S : Math.min(60, (W - 40 - 6 * (cols - 1)) / cols)), rowsN = Math.ceil(L.length / cols);
    drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72 }); lowTabs(g, C, low(), A.tabs.map(([k, t]) => [k, t, { tab: k.slice(4) }]), TAB[0], { shut: { shut: true } }); g.save(); g.globalAlpha = 0.4; g.beginPath(); g.moveTo(W, 18); g.lineTo(W, h - 24); glow(g, 0.9, INK.dim, 0.4); g.restore();
    L.forEach((q, i) => { const x = 20 + (i % cols) * (s + 6), y = 20 + Math.floor(i / cols) * (s + 8), can = X.can(q), on = q === id, hot = C.hit('make:' + q, x, y, s, s, { make: q }); drawSlot(g, x, y, s, hot ? 'hot' : on ? 'on' : 'full'); list.push({ key: 'thing' + i, id: q, x: x + s / 2, y: y + s * 0.47, size: s * 0.86, hot: (hot || on) && can, dim: !can && !on }); });
    const y = 20 + rowsN * (s + 8) + 22; write(g, cap(I.name), 20, y, 16, { colour: INK.hot, weight: 1.05 });
    const u = Math.min(56, (W - 40 - 5 * (U.length - 1)) / U.length, h - y - 34), uy = y + 14; U.forEach((q, j) => { const ux = 20 + j * (u + 5); at[id + j] = [ux + u / 2, uy + u * 0.47]; drawSlot(g, ux, uy, u, have[j] ? 'full' : 'empty'); list.push({ key: 'part:' + j, id: q, x: ux + u / 2, y: uy + u * 0.47, size: u * 0.74, hot: have[j], dim: !have[j] }); });
    const x = W + 16, ww = w - x - 16, by = h - 64, does = wrap(I.does, 11.5, ww), foot = by - 16 - (does.length - 1) * 18, R = Math.min(78, (foot - 24) / 2.35), cy = foot - 26 - R * 0.25; pool(g, x + ww / 2, cy, R); lies.page = [x + ww / 2 - R * 0.06, cy - R * 0.95, R * 1.6, 0.1 /* (hardly before the page: at its edge what stands out of it looks further over) */]; does.forEach((q, i) => write(g, q, x, foot + i * 18, 11.5, { colour: INK.text })); if (X.can()) signAt(g, C, x, by, ww, 48); else lowButton(g, C, 'go', X.lack(), x, by, ww, 48, { dull: true }); C.items(near(list));
  }
  function mid(g, C) {
    if (low() && !bench) { across(g, C); return; } const list = [], w = C.w, h = C.h;
    if (bench) { drawFrame(g, 0, 0, w, h, { cut: [16, 14, 14, 14], steps: { right: [[60, 130, 5]], bottom: [[110, -110, 6]] }, lit: ['bottom0'] }); const id = X.chosen, U = units(X.recipe().of), n = U.length, u = Math.min(56, (w - 36 - (n - 1) * 6) / n), x0 = (w - n * (u + 6) + 6) / 2, uy = h - u - 22, R = tall() ? 62 : 92; write(g, cap(ITEMS[id].name), 20, 36, 16, { colour: INK.hot, weight: 1.05 }); const cy = tall() ? 118 : 178; pool(g, w / 2, cy + R * 0.98, R); lies.bench = [w / 2, cy, R * 1.9];
      U.forEach((q, j) => { const ux = x0 + j * (u + 6); at[id + j] = [ux + u / 2, uy + u * 0.47]; const left = X.job ? X.job.t > STEP * j + 0.12 : false; drawSlot(g, ux, uy, u, left ? 'empty' : 'full'); if (!left) list.push({ key: 'unit' + j, id: q, x: ux + u / 2, y: uy + u * 0.47, size: u * 0.86, hot: true }); }); C.items(list); return; }
    drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { right: [[60, 130, 5]], bottom: [[110, -110, 6]] }, lit: ['bottom0'] }); tabs(g, C, 0, 0);
    if (!tall()) { rows(g, C, list, 12, 18, w - 24, h - 30); C.items(list); return; }
    const y = rows(g, C, list, 12, 18, w - 24, 384), R = 74, cy = y + 118; pool(g, 110, cy + R * 0.96, R); lies.page = [110, cy, R * 1.8]; const I = ITEMS[X.chosen]; write(g, cap(I.name), 206, y + 40, 16, { colour: INK.hot }); wrap(I.does, 11.5, w - 226).forEach((t, i) => write(g, t, 206, y + 66 + i * 19, 11.5, { colour: INK.text })); signAt(g, C, 206, y + 168, w - 226); C.items(list);
  }
  function side(g, C) {
    const w = C.w, h = C.h, id = X.chosen, I = ITEMS[id]; drawFrame(g, 0, 0, w, h, { cut: [10, 22, 22, 10], steps: { top: [[-150, -60, 6]], right: [[90, 210, 6]], bottom: [[20, 110, 6]] }, lit: ['right0', 'top0'] }); write(g, cap(I.name), 20, 40, 18, { colour: INK.hot, weight: 1.05 }); wrap(I.does, 11.5, w - 40).forEach((t, i) => write(g, t, 20, 62 + i * 19, 11.5, { colour: INK.text }));
    pool(g, w / 2, 316, 84); lies.page = [w / 2, 222, 176]; signAt(g, C, 18, h - 58, w - 36); C.items([]);
  }

  // ── the large one ── in the inventory's own space, going from the side to the middle and then to the hand
  function show() { if (big && big.id === X.chosen) return; if (big) { big.asm.group.removeFromParent(); big.asm.dispose(); } const id = X.chosen, n = units(X.recipe().of).length; big = { id, asm: new Assembly(id, { order: 46, n }), alpha: 0, at: V3(), size: 1, turn: 0.4, fresh: true }; own.root.add(big.asm.group);
    // (how large it is in its own units: so that it fills the ring whatever it is)
    big.asm.update(0, 1); const b = new THREE.Box3(); big.asm.pieces.forEach((p) => { p.solid.geometry.computeBoundingSphere(); const c = p.group.position, r = p.size * 0.5; b.expandByPoint(P.copy(c).addScalar(r)); b.expandByPoint(P.copy(c).addScalar(-r)); }); big.mid = b.getCenter(V3()); big.tall = Math.max(b.max.y - b.min.y, 0.5); }
  const hide = () => { if (big) { big.asm.group.removeFromParent(); big.asm.dispose(); big = null; } for (const f of flights) if (f) { f.v.group.removeFromParent(); f.v.dispose(); } flights = []; };
  function unbench() { bench = false; const m = own.panels[1]; if (tall()) { m.size(424, 640); m.open = Math.min(m.open, 0.5); } dirty(); }
  const W = {
    get up() { return up && !go; }, get page() { return page; }, get ready() { return up && !!own && own.open; }, get secs() { return X.job ? STEP * (X.job.units.length - 1) + 0.12 + FLIGHT + FILL : 2; }, spot, card: { up: 0, wide: 0 }, ring: { up: 0, wide: 0 }, sign: null, choices: null, walksOff: false, get still() { return false; },
    turn, redo() { if (!own && A.own) hang(); if (!own) return; const i = A.tabs.findIndex((t) => t[0] === TAB[0]), on = A.making && A.making.on && A.making.way === 'A'; if (on && i < 0) A.tabs.splice(1, 0, TAB); if (!on && i >= 0) A.tabs.splice(i, 1); if (!on && page) { page = false; up = false; } hide(); dirty(); },
    open() { if (!own) hang(); want = true; own.show(true); page = true; up = true; dirty(); }, shut() { if (own && own.open) own.show(false); up = false; }, chose() { dirty(); }, nudge,
    // (the question: the two sides fold away, the large one comes to the middle, and the middle makes room)
    asking(on) { if (on) this.begin(); else { unbench(); if (!tall() && own.open) { own.panels[0].show(true); own.panels[2].show(true); } } },
    begin() { if (bench) return; bench = true; const [b, m, s] = own.panels; b.show(false); s.show(false); if (tall()) { m.size(424, 262); m.open = Math.min(m.open, 0.45); } dirty(); },
    press(code) { const L = X.list, i = L.indexOf(X.chosen), d = /^(ArrowDown|KeyS)$/.test(code) ? 1 : /^(ArrowUp|KeyW)$/.test(code) ? -1 : 0; if (!d) return false; X.choose(L[(i + d + L.length) % L.length]); return true; },
    undo() { if (big) big.asm.clear(); for (const f of flights) if (f) { f.v.group.removeFromParent(); f.v.dispose(); } flights = []; unbench(); if (!tall() && own.open) { own.panels[0].show(true); own.panels[2].show(true); } },
    run(t, dt) {
      const j = X.job, out = [], m = own.panels[1]; if (!big) return out; j.units.forEach((id, i) => {
        const u = (t - 0.12 - i * STEP) / FLIGHT; if (u <= 0) return; let f = flights[i]; if (f && f.in) return; if (!f) { f = flights[i] = { v: new ItemView(id, { order: 48 }) }; own.root.add(f.v.group); const [x, y] = at[j.id + i]; f.a = m.group.localToWorld(m.spot(x, y, 26, V3())); own.root.worldToLocal(f.a); f.v.dim = 1.9; m.dirty = true; }
        if (u >= 1) { f.in = true; f.v.group.removeFromParent(); big.asm.fill(i); out.push(i); return; } const e = ease(u); big.asm.pieces[i].group.getWorldPosition(Q); own.root.worldToLocal(Q); f.v.group.position.lerpVectors(f.a, Q, e); f.v.group.position.x += Math.sin(e * Math.PI) * 46 * (i % 2 ? 1 : -1); f.v.group.position.z += Math.sin(e * Math.PI) * 40; f.v.size = 50 + 62 * Math.sin(Math.min(1, e * 1.2) * 1.57); f.v.turn += dt * 4; f.v.update(dt, 1); });
      return out;
    },
    // the screen closes, and the thing goes from it to the hand
    finish(id) { const g = big; big = null; for (const f of flights) if (f && !f.in) f.v.group.removeFromParent(); for (const f of flights) f && f.v.dispose(); flights = []; if (g) { A.front.attach(g.asm.group); go = { id, asm: g.asm, t: 0, a: g.asm.group.position.clone(), q: g.asm.group.quaternion.clone(), s: g.asm.group.scale.x }; } shutting = true; own.show(false); shutting = false; own.panels[1].onShut = () => { own.panels[1].onShut = null; if (bench) { bench = false; if (tall()) own.panels[1].size(424, 640); dirty(); } }; if (!g) A.people.hold(id); },
    update(dt, camera) {
      if (!own) { if (A.own) hang(); return; }
      if (go) { go.t += dt / 0.5; const k = ease(clamp(go.t)), w = A.people.you.c.bones.WristR; if (go.t > 0.62 && !go.held) { go.held = true; A.people.hold(go.id); } w.getWorldPosition(P); go.asm.group.position.lerpVectors(go.a, P, k); go.asm.group.position.y += Math.sin(k * Math.PI) * 0.06; const s = go.s * (1 - k) + 0.35 * k; go.asm.size = s; go.asm.update(dt, clamp((1.25 - go.t) / 0.4)); if (go.t >= 1.25) { go.asm.group.removeFromParent(); go.asm.dispose(); go = null; } }
      if (page && (tall() || low())) for (const f of own.panels[1].group.children) if (f.userData.first) f.visible = false;      // (your own figure stands on this panel on a phone: not on this page of it)
      if (page && own.open && !go) show(); if (!own.root.visible || !page) { if (big && !own.root.visible) { hide(); page = false; bench = false; slide = 0; } spot.copy(A.camera.position); if (big && !page) { big.alpha = 0; big.asm.group.visible = false; } return; }
      const [, m, s] = own.panels; slide += ((bench && !tall() ? 1 : 0) - slide) * (1 - Math.exp(-dt * 7)); m.group.position.x = -196 * slide; m.group.position.y = tall() && bench ? -189 : 0;
      if (big && big.id !== X.chosen) hide(); if (big) {
        const C = bench || tall() || low() ? m : s, L = bench ? lies.bench : lies.page; if (L) { C.spot(L[0], L[1], L[2] * (L[3] ?? 0.3), P); P.applyEuler(C.group.rotation).add(C.group.position); big.asm.have = there(A.inv, X.recipe().of).map((h, i) => h || (X.job && i < X.job.took.length)); if (bench) big.asm.have.fill(true); const sz = L[2] / big.tall * (big.tall < 0.8 ? 0.8 : 1), f = big.fresh ? 1 : 1 - Math.exp(-dt * 9); big.fresh = false; big.goal = sz; big.size += (sz - big.size) * f; if (big.size > sz * 3) big.size = sz; big.turn += dt * 0.7; const G = big.asm.group; G.rotation.set(0.1, Math.sin(big.turn) * 0.6, big.id === 'handaxe' ? 0 : -0.5); Q.copy(big.mid).multiplyScalar(-big.size).applyEuler(G.rotation).add(P); big.at.lerp(P, f); if (f === 1) big.at.copy(P); G.position.copy(big.at).add(Q.sub(P)); big.asm.size = big.size; big.alpha = clamp(big.alpha + (own.open && C.open > 0.4 ? dt / 0.3 : -dt / 0.2)); big.asm.dim = 1.35; big.asm.update(dt, big.alpha); }
      }
      // (what the card and the ring hang at: the middle panel's right edge)
      m.group.updateWorldMatrix(true, false); m.group.localToWorld(m.spot(m.w - 6, m.h * 0.5, 0, spot));
    } };
  return W;
}
