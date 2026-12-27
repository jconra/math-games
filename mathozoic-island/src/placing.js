// PLACING A BUILDING, from above: the second page of the planning panel (base.js hang). What can be built here stands there in light with what it takes; one picked hangs from the pointer on the
// real ground, its true outline under it: green where it fits, broken blue and the reason in words where not. A click puts it down as light, as many as you like; R (or a tap on it) a quarter
// turn; nothing picked, a click lifts one that is still light and the next sets it down; Take away. Snap is the fence's own, edges on the grid's lines.
//   const P = makePlacing(S)        S: stations.js        P.on: this page is open       P.held: the one being moved       P.lit(b): the pointer is on it
//   base.js asks: P.tabs, P.page (its two panels), point, click, press, light, lay(W, H, plan), enter(), leave(), step(dt)
import * as THREE from 'three';
import { Panel } from '../../labs/holo-ui/holo.js?v=4';
import { drawFrame, drawButton, drawTab, drawSlot, outline, glow, INK } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf, wrap } from '../../labs/holo-ui/type.js?v=2';
import { BUILD } from '../../labs/holo-ui/items.js?v=4';
import { apart, headingOf } from '../../labs/dino/footprint.js?v=1';
import { BUILDINGS } from './rules_things.js?v=1';
import { a as an, word } from './say.js?v=1';
import { lightOf, footOn } from './glow.js?v=1';

export const WHY = { water: 'Too deep here', cliff: 'Too steep here', tree: 'A tree is in the way', boulder: 'A boulder is in the way', bush: 'A bush is in the way', fence: 'The fence is in the way', building: 'Too close to the next one', lab: 'Too close to the lab', edge: 'Too far out' };
export const reason = (why) => { const w = why[0]; return !w ? '' : w.say || WHY[w] || 'It cannot stand here'; };
// the middle of a footprint so that its edges lie on whole metres
export function snapped(w, d, turn, [x, z]) { const [a, b] = turn % 2 ? [d, w] : [w, d], on = (v, s) => (Math.round(s) % 2 ? Math.floor(v) + 0.5 : Math.round(v)); return [on(x, a), on(z, b)]; }
const cap = (s) => s[0].toUpperCase() + s.slice(1), WIDE = 250;

export function makePlacing(S) {
  const { G, kinds, recs } = S, { input, carry, isle } = G, base = G.base, heard = (n) => S.play(n); let on = false, pick = null, turn = 0, tool = null, at = null, held = null, hot = null, now = null, tall = false, ghost = null, snap = false, said = '', saidT = 0;
  const click = () => (input.touch ? 'Tap' : 'Click'), needs = (K) => (K.after && !S.has(K.after) ? 'Needs ' + an((BUILDINGS[K.after]?.name || K.after).toLowerCase()) : null), over = (p) => { let best = null, least = 0.25; for (const b of recs.values()) { if (!b.K || b === held) continue; const d = apart(b, p[0], p[1]); if (d < least) { least = d; best = b; } } return best; }, dirty = () => { page.dirty = tabs.dirty = true; };
  const shown = () => [...kinds.values()].filter((K) => K.of && K.placed !== false), order = Object.keys(BUILDINGS);

  // ── the panel's page ──
  const cols = () => { const n = shown().length; return tall ? Math.max(5, Math.min(7, Math.ceil(n / 2))) : n > 6 ? 4 : 3; }, cell = () => (tall ? (page.w - 30) / cols() : (WIDE - 28) / cols()), high = () => (tall ? 56 : cols() > 3 ? 62 : 78), lines = () => Math.ceil(shown().length / cols());
  function sayOf() { if (saidT > 0) return said; const K = pick && kinds.get(pick); if (tool === 'away') return click() + ' what is to go'; if (held) return 'Now where it goes'; if (K) return needs(K) || (now && !now.ok ? reason(now.why) : at ? click() + ' to put it down' : 'Now where it goes'); if (hot) return hot.built ? hot.K.name : click() + ' to move it'; return [...recs.values()].some((b) => !b.built) ? 'Pick one, or ' + click().toLowerCase() + ' one to move it' : 'Pick what to build'; }
  const tabs = new Panel({ w: WIDE, h: 28, depth: false, order: 75, items: false, draw: (g, P) => { let x = 10; for (const [id, t] of [['fence', 'Fence'], ['build', 'Build']]) { const w = widthOf(t, 12) + 46, open = (id === 'build') === on, h = !open && P.hit('tab:' + id, x, 0, w - 12, 28, { act: 'tab:' + id }); drawTab(g, x, 3, w, 25, open); write(g, t, x + 15, 20, 12, { colour: open || h ? INK.hot : INK.soft }); x += w - 13; } } });
  const page = new Panel({ s: 1, w: WIDE, h: 400, depth: false, order: 74, draw: (g, P) => {
    const w = P.w, h = P.h, L = shown().sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id)), n = cols(), c = cell(), H = high(), s = Math.min(c - 6, H - (tall ? 6 : 20)), list = []; drawFrame(g, 0, 0, w, h, { cut: [0, 12, 18, 12], steps: { left: [[h * 0.3, h * 0.55, 6]], bottom: [[-120, -24, 6]] }, lit: ['left0', 'bottom0'], film: 0.72 }); if (!tall) write(g, 'Paused', w - 18, 22, 9, { align: 'right', colour: INK.soft });
    const y0 = tall ? 10 : 30; L.forEach((K, i) => { const x = 14 + (i % n) * c, y = y0 + Math.floor(i / n) * H, dim = !!needs(K), h2 = P.hit('kind:' + K.id, x, y, c - 3, H - 3, { act: 'kind:' + K.id }), mineIt = pick === K.id, sx = x + (c - s) / 2 - 1; drawSlot(g, sx, y, s, mineIt || h2 ? (h2 ? 'hot' : 'on') : 'full'); list.push({ key: K.id, id: K.look || (BUILD[K.id] ? K.id : 'crate'), x: sx + s / 2, y: y + s * 0.5, size: s * 0.82, hot: mineIt || h2, dim: dim && !mineIt }); if (!tall) { const T = wrap(K.name, 8, c - 4); T.slice(0, 1).forEach((t) => write(g, T.length > 1 ? t + ' ..' : t, sx + s / 2, y + s + 12, 8, { align: 'center', colour: mineIt || h2 ? '#ffffff' : dim ? INK.dim : INK.text })); } });
    // (what the one picked takes, and what you have, yours and the crates' by the lab)
    const K = kinds.get(P.hot?.startsWith('kind:') ? P.hot.slice(5) : pick) || (hot && hot.K), y = y0 + lines() * H + 8; if (K) { const R = Object.entries(K.of), put = hot && hot.K === K && !hot.built ? hot.put : {}; write(g, K.name, 18, y + 12, tall ? 12 : 13, { colour: INK.hot }); const rx = w - 18; write(g, 'need', rx - 52, y + 12, 9, { align: 'right', colour: INK.soft }); write(g, 'have', rx, y + 12, 9, { align: 'right', colour: INK.soft }); R.forEach(([id, m], i) => { const yy = y + 33 + i * 19, have = S.stores.have(id, S.placeAt(at)), left = m - (put[id] || 0), short = have < left; write(g, cap(word(id, 2)), 18, yy, 11, { colour: INK.text }); write(g, String(left), rx - 52, yy, 12, { align: 'right', colour: INK.hot }); write(g, String(have), rx, yy, 12, { align: 'right', colour: short ? '#ffffff' : INK.soft, weight: short ? 1.35 : 1 }); if (short) { g.beginPath(); outline(rx - 26, yy - 14, 31, 18, { cut: [5, 0, 5, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, '#ffffff', 0.5); } }); }
    write(g, sayOf(), 18, h - (tall ? 58 : 100), 10.5, { colour: saidT > 0 || (now && !now.ok) ? '#ffffff' : INK.text });
    const B = [['snap', 'Snap'], ['turn', 'Turn', pick || held ? '' : 'off'], ['away', 'Take away', tool === 'away' ? 'on' : recs.size ? '' : 'off'], ['done', 'Done']], bn = tall ? 4 : 2, bw = (w - 36 - (bn - 1) * 7) / bn; B.forEach(([id, t, st], i) => { const bx = 18 + (i % bn) * (bw + 7), by = h - (tall ? 46 : 88) + Math.floor(i / bn) * 40, off = st === 'off', h2 = !off && P.hit(id, bx, by, bw, 34, { act: id }); drawButton(g, bx, by, bw, 34, off ? 'off' : h2 || st === 'on' ? 'hot' : ''); if (id === 'snap') { g.beginPath(); outline(bx + 10, by + 11, 13, 13, { cut: [3, 0, 3, 0] }).forEach((p, k) => (k ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); glow(g, 1, INK.hot, 0.5); if (base.plan.snapping()) { g.fillStyle = '#dff4ff'; g.fill(); } write(g, t, bx + 29, by + 22, tall ? 10 : 11.5, { colour: INK.hot }); } else write(g, t + (id === 'turn' && !input.touch ? '  R' : ''), bx + bw / 2, by + 22, tall ? 10 : 11.5, { align: 'center', colour: off ? INK.dim : INK.hot }); });
    P.items(list); } }); page.speed = tabs.speed = 4; base.hud.add(tabs.group, page.group);
  const deep = () => Math.max(1, ...shown().map((K) => Object.keys(K.of).length));
  function lay(W, H, plan) {
    tall = W < 700; const w = tall ? Math.min(420, W - 24) : WIDE, h = (tall ? 10 : 30) + lines() * high() + 26 + deep() * 19 + (tall ? 80 : 122); if (Math.abs(page.h - h) > 0.5 || page.w !== w) page.size(w, h); const f = plan.panel, k = tall ? 1 : Math.min(1, (H - 50) / (h + 12)), one = f.group.scale.x;
    // (the two tabs stand on the panel's top edge, whichever page is open: the fence's own page moves down by as much)
    if (tall) { page.group.position.set(0, -H / 2 + h / 2 + 46, 0); f.group.position.y = -H / 2 + f.h / 2 + 46; } else { f.group.position.y -= (28 * one); page.group.scale.setScalar(k); page.group.position.set(W / 2 - 26 - w * k / 2, H / 2 - 50 - h * k / 2, 0); }
    const P = on ? page : f, s = on ? k : one; tabs.group.scale.setScalar(s); tabs.group.position.set(P.group.position.x - (P.w - WIDE) / 2 * s, P.group.position.y + (P.h / 2 + 13) * s, 0); dirty();
  }

  // ── the one at the pointer ── the very thing's own lines, over its outline on the ground
  const label = new Panel({ w: 170, h: 26, depth: false, order: 36, items: false, draw: (g, P) => { drawFrame(g, 0, 0, P.w, P.h, { cut: [8, 0, 8, 0], inner: 0, grid: 0, line: 1.1, film: 0.72 }); write(g, label.text || '', P.w / 2, 18, 11, { align: 'center', colour: '#ffffff' }); } }); label.speed = 8; G.scene.add(label.group);
  async function hang(id) { if (ghost && ghost.id === id) return; ghost?.drop(); ghost = null; if (!id) return; const K = kinds.get(id), M = ghost = { id, K, light: null, foot: null, drop() { M.gone = true; M.light?.dispose(); M.foot?.dispose(); } }; try { await K.load?.(); if (M.gone) return; const o = K.model({ ground: () => 0, seed: 7 }); M.light = lightOf(o); M.foot = footOn({ x: 0, z: 0, turn: 0, w: K.w, d: K.d }, (x, z) => isle.heightAt(x, z)); G.scene.add(M.light.group, M.foot.group); M.light.set({ k: 0 }); M.foot.set({ k: 0 }); M.key = ''; } catch (e) { S.oops('It could not be drawn', e); } }
  const showing = () => { const K = kinds.get(held ? held.kind : pick); return K && !needs(K) && tool !== 'away' && at ? K : null; };
  function look() { const K = showing(); now = K ? S.can(K.id, at[0], at[1], turn, held?.id) : null; base.above.bar(now && now.ids.length ? now.ids.map((id) => ({ id, kind: now.why[0], no: false })) : []); dirty(); }
  function putAt(p) { const K = kinds.get(held ? held.kind : pick); at = p && K && snap ? snapped(K.w, K.d, turn, p) : p; const o = p && K?.snaps?.(p); if (o) { at = [o.x, o.z]; turn = o.turn; } }

  const P = {
    tabs, page, get on() { return on; }, get held() { return held; }, lit: (b) => on && hot === b, get pick() { return pick; }, get turnNow() { return turn; }, get now() { return now; },
    enter() { on = true; at = null; tool = null; look(); }, leave() { on = false; at = null; pick = held = hot = tool = now = null; hang(null); label.show(false); base.above.bar([]); },
    // (snapped: the plan's own Snap, ticked or Shift held; what comes in is then on a corner of the grid already, and the footprint's edges go to its lines)
    point(p, s) { snap = !!s; hot = p && (tool === 'away' || (!pick && !held)) ? over(p) : null; putAt(p); look(); },
    click(p, touch) {
      const b = over(p); if (tool === 'away') { if (!b) return; const no = S.away(b); if (no) tell(no); else { heard('piece down'); tool = recs.size ? tool : null; hot = null; } look(); return; }
      if (held) { putAt(p); if (S.move(held, at[0], at[1], turn)) { heard('post marked'); held = null; hang(null); at = null; } look(); return; }
      if (pick) { const K = kinds.get(pick); if (needs(K)) return; if (b && !b.built && touch) { turnIt(b); return; } putAt(p); if (S.place(pick, at[0], at[1], turn)) heard('post marked'); look(); return; }
      if (b && !b.built) { held = b; turn = b.turn; hot = null; heard('lifts'); hang(b.kind); look(); }
    },
    press(id) {
      if (id === 'tab:build' || id === 'tab:fence') return id === 'tab:build'; if (id.startsWith('kind:')) { const k = id.slice(5); held = null; tool = null; pick = pick === k ? null : k; hang(pick && !needs(kinds.get(pick)) ? pick : null); at = null; look(); return; }
      if (id === 'turn') P.turn(); if (id === 'away') { tool = tool === 'away' ? null : 'away'; pick = held = null; hang(null); look(); }
    },
    turn() { if (!(pick || held)) { if (hot && !hot.built) turnIt(hot); return; } turn = (turn + 1) % 4; look(); }, 
    lay, step(dt) {
      if (saidT > 0 && (saidT -= dt) <= 0) page.dirty = true; tabs.show(base.open); page.show(on && base.open); if (base.open) base.plan.panel.show(!on); if (!base.open) { label.show(false); hang(null); } tabs.update(dt); page.update(dt);
      const K = on && base.open ? showing() : null; if (ghost && ghost.light) { const v = !!K && ghost.id === K.id; if (v) { const q = { id: 'new', x: at[0], z: at[1], turn, w: K.w, d: K.d }, key = [q.x, q.z, turn].join(); if (key !== ghost.key) { ghost.key = key; const s = S.seatOf(K, q); ghost.light.group.position.set(q.x, s.y, q.z); ghost.light.group.rotation.y = headingOf(q); ghost.light.seat(s.y, K.tall); ghost.foot.lay(q); ghost.y = s.y; } const hue = now && !now.ok ? 'barred' : 'fits'; ghost.light.set({ k: 1.35, hue }); ghost.foot.set({ k: 1.3, hue }); } else { ghost.light.set({ k: 0 }); ghost.foot.set({ k: 0 }); } }
      const t = K && now && !now.ok ? reason(now.why) : ''; if (t && t !== label.text) { label.text = t; label.size(widthOf(t, 11) + 30, 26); label.dirty = true; } label.show(!!t); if (t) { const cam = G.camera, g = label.group, up = new THREE.Vector3(0, 1, 0).applyQuaternion(cam.quaternion); g.position.set(at[0], (ghost?.y ?? isle.heightAt(at[0], at[1])) + K.tall, at[1]); const s = 2 * cam.position.distanceTo(g.position) * Math.tan(cam.fov * Math.PI / 360) / carry.A.H; g.quaternion.copy(cam.quaternion); g.scale.setScalar(s); g.position.addScaledVector(up, 34 * s); } label.update(dt);
    },
  };
  function turnIt(b) { const t = (b.turn + 1) % 4; if (S.can(b.kind, b.x, b.z, t, b.id).ok && S.move(b, b.x, b.z, t)) heard('post marked'); else tell('No room to turn it'); look(); }
  function tell(t) { said = t; saidT = 2.4; page.dirty = true; }
  // (what is by the lab counts for what you have, wherever the pointer is)
  S.placeAt = (p) => p || [G.lab.x, G.lab.z];
  addEventListener('keydown', (e) => { if (!on || !base.open || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.code !== 'KeyR') return; e.preventDefault(); P.turn(); });
  return P;
}
