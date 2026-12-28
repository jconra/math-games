// PLACING A BUILDING, from above: the second page of the planning panel (base.js hang). What can be built here stands there in light with what it takes; one picked hangs from the pointer on the
// real ground, its true outline under it: green where it fits, broken blue and the reason in words where not. A click puts it down as light, as many as you like; R (or a tap on it) a quarter
// turn; nothing picked, a click lifts one that is still light and the next sets it down; Take away. Snap is the fence's own, edges on the grid's lines.
//   const P = makePlacing(S)        S: stations.js        P.on: this page is open       P.held: the one being moved       P.lit(b): the pointer is on it
//   base.js asks: P.tabs, P.page (its two panels), point, click, press, light, lay(W, H, plan), enter(), leave(), step(dt)
import * as THREE from 'three';
import { Panel } from '../../labs/holo-ui/holo.js?v=10';
import { drawFrame, drawButton, drawTab, drawSlot, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, fitted } from '../../labs/holo-ui/type.js?v=3';
import { BUILD } from '../../labs/holo-ui/items.js?v=6';
import { apart, headingOf } from '../../labs/dino/footprint.js?v=2';
import { BUILDINGS } from './rules_things.js?v=8';
import { a as an, word } from './say.js?v=7';
import { waits, inOrder } from './way.js?v=4';
import { lightOf, footOn } from './glow.js?v=6';
import { reason, snapped, nameOn, pageOf, TABS } from './spot.js?v=6';

const cap = (s) => s[0].toUpperCase() + s.slice(1), WIDE = 250, PARTS = [1.05, 0.9, 1.45, 0.9];          // (the four buttons in one row: each as wide as its word wants)

export function makePlacing(S) {
  const { G, kinds, recs } = S, { input, carry, isle } = G, base = G.base, heard = (n) => S.play(n); let on = false, pick = null, turn = 0, tool = null, at = null, held = null, hot = null, now = null, tall = false, Z = pageOf(1280, 720, 1, 1), leaf = 0, ghost = null, snap = false, said = '', saidT = 0;
  const click = () => (input.touch ? 'Tap' : 'Click'), needs = (K) => (K.after && !S.has(K.after) ? 'Needs ' + an((BUILDINGS[K.after]?.name || K.after).toLowerCase()) : null), over = (p) => { let best = null, least = 0.25; for (const b of recs.values()) { if (!b.K || b === held) continue; const d = apart(b, p[0], p[1]); if (d < least) { least = d; best = b; } } return best; }, dirty = () => { page.dirty = tabs.dirty = true; };
  const shown = () => [...kinds.values()].filter((K) => K.of && K.placed !== false);

  // ── the panel's page ──
  function sayOf() { if (saidT > 0) return said; const K = pick && kinds.get(pick); if (tool === 'away') return click() + ' what is to go'; if (held) return 'Now where it goes'; if (K) return needs(K) || (now && !now.ok ? reason(now.why) : at ? click() + ' to put it down' : waits(K, S.got(), S.has) || (K.goes ? `Now its place ${K.goes}` : 'Now where it goes')); if (hot) return hot.built ? hot.K.name : click() + ' to move it'; return [...recs.values()].some((b) => !b.built) ? 'Pick one, or ' + click().toLowerCase() + ' one to move it' : 'Pick what to build'; }
  const tabs = new Panel({ w: WIDE, h: 28, depth: false, order: 75, items: false, draw: (g, P) => { let x = 10; for (const [id, t] of [['fence', 'Fence'], ['build', 'Build']]) { const w = widthOf(t, 12) + 46, open = (id === 'build') === on, up = input.touch ? 14 : 0 /* (for a thumb: over them there is nothing) */, h = !open && P.hit('tab:' + id, x, -up, w - 12, 28 + up, { act: 'tab:' + id }); drawTab(g, x, 3, w, 25, open); write(g, t, x + 15, 20, 12, { colour: open || h ? INK.hot : INK.soft }); x += w - 13; } } });
  const page = new Panel({ s: 1, w: WIDE, h: 400, depth: false, order: 74, draw: (g, P) => {
    const w = P.w, h = P.h, got = S.got(), all = inOrder(shown(), got, S.has), n = Z.cols, c = Z.cell, H = Z.high, s = Z.pic, list = []; leaf = Math.min(leaf, Z.leaves - 1); const L = all.slice(leaf * Z.per, (leaf + 1) * Z.per); drawFrame(g, 0, 0, w, h, { cut: [0, 12, 18, 12], steps: { left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['left0', 'bottom0'], film: 0.72 }); if (!Z.small) write(g, 'Paused', w - 18, 22, 9, { align: 'right', colour: INK.soft });
    const y0 = Z.top, under = (t, x, y, colour) => { const T = nameOn(t, c - 4); T.lines.forEach((q, j) => write(g, q, x, y + s + 11 + j * 11, T.size, { align: 'center', colour })); }; L.forEach((K, i) => { const x = 14 + (i % n) * c, y = y0 + Math.floor(i / n) * H, dim = !!waits(K, got, S.has), h2 = P.hit('kind:' + K.id, x, y, c - 3, H - 3, { act: 'kind:' + K.id }), mineIt = pick === K.id, sx = x + (c - s) / 2 - 1; drawSlot(g, sx, y, s, mineIt || h2 ? (h2 ? 'hot' : 'on') : dim ? 'empty' : 'full'); list.push({ key: K.id, id: K.look || (BUILD[K.id] ? K.id : 'crate'), x: sx + s / 2, y: y + s * 0.5, size: s * 0.82, hot: mineIt || h2, dim: dim && !mineIt }); under(K.short || K.name, sx + s / 2, y, mineIt || h2 ? '#ffffff' : dim ? INK.dim : INK.text); });
    // (the last place of a leaf: on to the others, or back to the first)
    if (Z.leaves > 1) { const i = Z.cols * Z.rows - 1, x = 14 + (i % n) * c, y = y0 + Math.floor(i / n) * H, sx = x + (c - s) / 2 - 1, last = leaf === Z.leaves - 1, h2 = P.hit('leaf', x, y, c - 3, H - 3, { act: 'leaf' }), m = last ? -1 : 1; drawButton(g, sx, y, s, s, h2 ? 'hot' : ''); for (const o of [-5, 5]) { g.beginPath(); g.moveTo(sx + s / 2 + (o - 4) * m, y + s / 2 - 8); g.lineTo(sx + s / 2 + (o + 4) * m, y + s / 2); g.lineTo(sx + s / 2 + (o - 4) * m, y + s / 2 + 8); glow(g, 1.6, INK.hot, 0.6); } under(last ? 'Back' : 'More', sx + s / 2, y, INK.hot); }
    // (what the one picked takes, and what you have, yours and the crates' by the lab)
    const K = kinds.get(P.hot?.startsWith('kind:') ? P.hot.slice(5) : pick) || (hot && hot.K), y = y0 + Z.rows * H + (Z.brief ? 2 : 6) /* (clear of a name on two lines) */; if (K) { const R = Object.entries(K.of), put = hot && hot.K === K && !hot.built ? hot.put : {}, lacks = (id, m) => { const have = S.stores.have(id, S.placeAt(at)), left = m - (put[id] || 0); return { have, left, short: have < left }; }; if (Z.brief) { let x = 18; const gap = 14, T = R.map(([id, m]) => { const q = lacks(id, m); return { ...q, t: `${q.left} ${word(id, q.left)}`, u: 'have ' + q.have }; }), wide = T.reduce((v, q) => v + Math.max(widthOf(q.t, 10), widthOf(q.u, 9)), 0) + gap * (T.length - 1), z = Math.min(1, (w - 36) / wide); for (const q of T) { write(g, q.t, x, y + 13, 10 * z, { colour: INK.hot }); write(g, q.u, x, y + 27, 9 * z, { colour: q.short ? '#ffffff' : INK.soft, weight: q.short ? 1.35 : 1 }); x += (Math.max(widthOf(q.t, 10), widthOf(q.u, 9)) + gap) * z; } } else { write(g, K.name, 18, y + 14, 12, { colour: INK.hot }); const rx = w - 18; write(g, 'need', rx - 52, y + 14, 9, { align: 'right', colour: INK.soft }); write(g, 'have', rx, y + 14, 9, { align: 'right', colour: INK.soft }); R.forEach(([id, m], i) => { const yy = y + 34 + i * Z.line, { have, left, short } = lacks(id, m); write(g, cap(word(id, 2)), 18, yy, 11, { colour: INK.text }); write(g, String(left), rx - 52, yy, 12, { align: 'right', colour: INK.hot }); write(g, String(have), rx, yy, 12, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); if (short) { g.beginPath(); outline(rx - 26, yy - 13, 31, 16, { cut: [5, 0, 5, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, '#ffffff', 0.5); } }); } }
    { const t = sayOf(); write(g, t, 18, h - Z.foot + 15, fitted(t, 10.5, w - 36), { colour: saidT > 0 || (now && !now.ok) ? '#ffffff' : INK.text }); }
    const B = [['snap', 'Snap'], ['turn', 'Turn', pick || held ? '' : 'off'], ['away', 'Take away', tool === 'away' ? 'on' : recs.size || isle.planted?.any ? '' : 'off'], ['done', 'Done']], bn = Z.bn, bh = Z.bh, room = w - 36 - (bn - 1) * 6, part = (i) => (bn === 4 ? PARTS[i] / 4.3 : 0.5) * room; B.forEach(([id, t, st], i) => { const bw = part(i); let bx = 18; for (let q = i - (i % bn); q < i; q++) bx += part(q) + 6; const by = h - Z.foot + 24 + Math.floor(i / bn) * (bh + 6), ty = by + bh / 2 + 5, off = st === 'off', h2 = !off && P.hit(id, bx, by, bw, bh, { act: id }); drawButton(g, bx, by, bw, bh, off ? 'off' : h2 || st === 'on' ? 'hot' : ''); if (id === 'snap') { g.beginPath(); outline(bx + 9, by + bh / 2 - 6, 13, 13, { cut: [3, 0, 3, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, INK.hot, 0.5); if (base.plan.snapping()) { g.fillStyle = '#dff4ff'; g.fill(); } write(g, t, bx + 27, ty, fitted(t, 11, bw - 33), { colour: INK.hot }); } else { const T = t + (id === 'turn' && !input.touch ? '  R' : ''); write(g, T, bx + bw / 2, ty, fitted(T, 11, bw - 10), { align: 'center', colour: off ? INK.dim : INK.hot }); } });
    P.items(list); } }); page.speed = tabs.speed = 4; base.hud.add(tabs.group, page.group);
  const deep = () => Math.max(1, ...shown().map((K) => Object.keys(K.of).length));
  function lay(W, H, plan) {
    tall = W < 700; Z = pageOf(W, H, shown().length, deep()); const { w, h } = Z; if (Math.abs(page.h - h) > 0.5 || page.w !== w) page.size(w, h); const f = plan.panel, one = f.group.scale.x;
    // (the two tabs stand on the panel's top edge, whichever page is open: the fence's own page moves down by as much)
    if (tall) f.group.position.y = -H / 2 + f.h / 2 + 46; else f.group.position.y -= (28 * one); page.group.scale.setScalar(1); page.group.position.set(Z.low ? 0 : W / 2 - Z.gap - w / 2, Z.low ? -H / 2 + h / 2 + (H > 700 ? 46 : 20) : H / 2 - TABS - 12 - h / 2, 0);
    const P = on ? page : f, s = on ? 1 : one; tabs.group.scale.setScalar(s); tabs.group.position.set(P.group.position.x - (P.w - WIDE) / 2 * s, P.group.position.y + (P.h / 2 + 13) * s, 0); dirty();
  }

  // ── the one at the pointer ── the very thing's own lines, over its outline on the ground; and why it does not fit, at the foot of the screen, off the yard you build in
  const label = new Panel({ s: 1, w: 170, h: 26, depth: false, order: 74, items: false, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [8, 0, 8, 0], inner: 0, grid: 0, line: 1.1, film: 0.72 }); write(g, label.text || '', P.w / 2, 18, 11, { align: 'center', colour: '#ffffff' }); } }); label.speed = 8; base.hud.add(label.group);
  async function hang(id) { if (ghost && ghost.id === id) return; ghost?.drop(); ghost = null; if (!id) return; const K = kinds.get(id), M = ghost = { id, K, light: null, foot: null, drop() { M.gone = true; M.light?.dispose(); M.foot?.dispose(); } }; try { await K.load?.(); if (M.gone) return; const o = K.model({ ground: () => 0, seed: 7 }); M.light = lightOf(o); M.foot = footOn({ x: 0, z: 0, turn: 0, w: K.w, d: K.d }, (x, z) => isle.heightAt(x, z)); G.scene.add(M.light.group, M.foot.group); M.light.set({ k: 0 }); M.foot.set({ k: 0 }); M.key = ''; } catch (e) { S.oops('It could not be drawn', e); } }
  const showing = () => { const K = kinds.get(held ? held.kind : pick); return K && !needs(K) && tool !== 'away' && at ? K : null; };
  function look() { const K = showing(); now = K ? S.can(K.id, at[0], at[1], turn, held?.id) : null; base.above.bar(now && now.ids.length ? now.ids.map((id) => ({ id, kind: now.why[0], no: false })) : []); dirty(); }
  function putAt(p) { const K = kinds.get(held ? held.kind : pick); at = p && K && snap ? snapped(K.w, K.d, turn, p) : p; const o = p && K?.snaps?.(p); if (o) { at = [o.x, o.z]; turn = o.turn; } else if (K && !K.snaps && !held) turn = Math.round(turn) % 4; /* (the slant of a river's bank is not the next building's) */ }

  const P = {
    // (busy: something hangs from the pointer: no names over the yard then, base.js)
    tabs, page, get on() { return on; }, get busy() { return !!(pick || held); }, get held() { return held; }, lit: (b) => on && hot === b, get pick() { return pick; }, get turnNow() { return turn; }, get now() { return now; }, get low() { return Z.low; }, get leaf() { return leaf; },
    enter() { on = true; at = null; tool = null; leaf = 0; look(); }, leave() { on = false; at = null; pick = held = hot = tool = now = null; hang(null); label.show(false); base.above.bar([]); },
    // (snapped: the plan's own Snap, ticked or Shift held; what comes in is then on a corner of the grid already, and the footprint's edges go to its lines)
    point(p, s) { snap = !!s; hot = p && (tool === 'away' || (!pick && !held)) ? over(p) : null; putAt(p); look(); },
    click(p, touch) {
      const b = over(p); if (tool === 'away') { if (!b) { const q = isle.planted?.near(p[0], p[1], 0.3).sort((m, n) => Math.hypot(m.x - p[0], m.z - p[1]) - Math.hypot(n.x - p[0], n.z - p[1]))[0]; if (q && isle.planted.take(q.id)) { heard('piece down'); G.saved(); look(); } return; } const no = S.away(b); if (no) tell(no); else { heard('piece down'); tool = recs.size ? tool : null; hot = null; } look(); return; }
      if (held) { putAt(p); if (S.move(held, at[0], at[1], turn)) { heard('light set'); held = null; hang(null); at = null; } else why(held.kind, held.id); look(); return; }
      if (pick) { const K = kinds.get(pick); if (needs(K)) return; if (b && !b.built && touch) { turnIt(b); return; } putAt(p); if (S.place(pick, at[0], at[1], turn)) { heard('light set'); at = null; tell('It is planned here'); } else why(pick); look(); return; }
      if (b && !b.built) { held = b; turn = b.turn; hot = null; heard('lifts'); hang(b.kind); look(); }
    },
    press(id) {
      if (id === 'tab:build' || id === 'tab:fence') return id === 'tab:build'; if (id.startsWith('kind:')) { const k = id.slice(5); held = null; tool = null; pick = pick === k ? null : k; hang(pick && !needs(kinds.get(pick)) ? pick : null); at = null; look(); return; }
      if (id === 'leaf') { leaf = (leaf + 1) % Z.leaves; dirty(); } if (id === 'turn') P.turn(); if (id === 'away') { tool = tool === 'away' ? null : 'away'; pick = held = null; hang(null); look(); }
    },
    turn() { if (!(pick || held)) { if (hot && !hot.built) turnIt(hot); return; } turn = (turn + 1) % 4; heard('light set'); look(); }, 
    lay, step(dt) {
      if (saidT > 0 && (saidT -= dt) <= 0) page.dirty = true; tabs.show(base.open); page.show(on && base.open); if (base.open) base.plan.panel.show(!on); if (!base.open) { label.show(false); hang(null); } tabs.update(dt); page.update(dt);
      const K = on && base.open ? showing() : null; if (ghost && ghost.light) { const v = !!K && ghost.id === K.id; if (v) { const q = { id: 'new', x: at[0], z: at[1], turn, w: K.w, d: K.d }, key = [q.x, q.z, turn].join(); if (key !== ghost.key) { ghost.key = key; const s = S.seatOf(K, q); ghost.light.group.position.set(q.x, s.y, q.z); ghost.light.group.rotation.y = headingOf(q); ghost.light.seat(s.y, K.tall); ghost.foot.lay(q); ghost.y = s.y; } const hue = now && !now.ok ? 'barred' : 'fits'; ghost.light.set({ k: 1.35, hue }); ghost.foot.set({ k: 1.3, hue }); } else { ghost.light.set({ k: 0 }); ghost.foot.set({ k: 0 }); } }
      const t = K && now && !now.ok ? reason(now.why) : ''; if (t && t !== label.text) { label.text = t; label.size(widthOf(t, 11) + 30, 26); label.dirty = true; } label.show(!!t); if (t) { const { H } = carry.A, k = page.group.scale.x; label.group.position.set(tall ? 0 : -(WIDE * k + 26) / 2, tall ? tabs.group.position.y + 36 : -H / 2 + 46, 0); } label.update(dt);
    },
  };
  function turnIt(b) { const t = (b.turn + 1) % 4; if (S.can(b.kind, b.x, b.z, t, b.id).ok && S.move(b, b.x, b.z, t)) heard('light set'); else tell('No room to turn it'); look(); }
  function tell(t) { said = t; saidT = 2.4; page.dirty = true; }
  // (it cannot stand there: the reason stays on the page for a moment. A thumb is gone from the place as soon as it has tapped it, and takes the sign beside it along)
  // (put down, the next one hangs from the pointer again as soon as that moves: in the same place it would only be told that there is no room)
  function why(kind, not = null) { const q = S.can(kind, at[0], at[1], turn, not); tell(q.ok ? 'It does not fit there' : reason(q.why)); }
  // (what is by the lab counts for what you have, wherever the pointer is)
  S.placeAt = (p) => p || [G.lab.x, G.lab.z];
  addEventListener('keydown', (e) => { if (!on || !base.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'KeyR') return; e.preventDefault(); P.turn(); });
  return P;
}
