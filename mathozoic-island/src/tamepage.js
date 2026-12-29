// YOUR ANIMALS' PAGE: "Animals" beside "Carrying", "Make" and "Plan" on what you carry. The one chosen stands on it as a figure of light, turning (its own model's lines), with its name, what it
// is, how fast it runs and what it carries, its food, water and health as plain numbers, what it is doing, and what it can be told; the others are a tap away. A name is changed here, from ready ones or typed (the keyboard comes up
// only when the box is tapped, as on the slides). What the animals do is tame.js's and the island's: this file only shows and asks.
//   const P = makeAnimalsPage(G, { S, order, acts })    P.open  P.show(on)  P.busy  P.keys()  P.step(dt)  P.draw(renderer)    acts: [(id) => null or { text, act, dull }], more it can be told
import { pounds } from '../../labs/dino/feedsum.js?v=3';
import * as THREE from 'three';
import { Panel, PAGES, makeCone } from '../../labs/holo-ui/holo.js?v=10';
import { spotOf } from '../../labs/holo-ui/unit.js?v=1';
import { drawFrame, drawTab, drawButton, INK, glow } from '../../labs/holo-ui/frame.js?v=1';
import { write, widthOf } from '../../labs/holo-ui/type.js?v=3';
import { fit } from '../../labs/holo-ui/inventory.js?v=18';
import { hang, lowTabs, lowButton, SMALL, tabRow, overTab } from '../../labs/holo-ui/low.js?v=4';
import { wireOf } from '../../labs/holo-ui/figure.js?v=8';
import { Body } from '../../labs/dino/bodies.js?v=21';
import { MOVE } from '../../pi-nebula/src/player.js';
import { TAME, runsOf, holdsOf, milesAnHour } from './rules_tame.js?v=9';

const TAB = ['tab:animals', 'Animals'], WIDE = [712, 432], TALL = [424, 640];
// ITS OWN MODEL AS LINES: a body of the model stood in its resting clip, its skin worked out once, corners closer than a fortieth of its length drawn together so that the lines are few enough
// to be read. -> { group, long, high }, `high` 1.6 or so long that it is `long` 2.4
export function wireBeast(M) {
  const B = new Body(M, 1), pos = [], v = new THREE.Vector3(); B.pose({ a: { clip: 'Idle', t: 0.4, w: 1 } }); B.o.updateMatrixWorld(true); const box = M.box, long = Math.max(box.max.x - box.min.x, box.max.z - box.min.z), high = box.max.y - box.min.y, k = Math.min(2.4 / long, 1.75 / high), cell = long * k / 46, near = (q) => Math.round(q / cell);
  for (const o of B.meshes) { const g = o.geometry, ix = g.index, at = g.attributes.position, n = at.count, all = new Float32Array(n * 3), of = new Int32Array(n), cells = new Map(), sum = []; for (let i = 0; i < n; i++) { v.fromBufferAttribute(at, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(o.matrixWorld).multiplyScalar(k); const key = near(v.x) + ',' + near(v.y) + ',' + near(v.z); let c = cells.get(key); if (c == null) { cells.set(key, c = sum.length); sum.push([0, 0, 0, 0]); } const s = sum[c]; s[0] += v.x; s[1] += v.y; s[2] += v.z; s[3]++; of[i] = c; }
    const seen = new Set(), count = ix ? ix.count : n; for (let i = 0; i < count; i += 3) { const T = [0, 1, 2].map((j) => of[ix ? ix.getX(i + j) : i + j]); if (T[0] === T[1] || T[1] === T[2] || T[0] === T[2]) continue; const key = [...T].sort((a, b) => a - b).join(); if (seen.has(key)) continue; seen.add(key); for (const c of T) { const s = sum[c]; pos.push(s[0] / s[3], s[1] / s[3], s[2] / s[3]); } } }
  B.dispose(); let low = Infinity; for (let i = 1; i < pos.length; i += 3) low = Math.min(low, pos[i]); for (let i = 1; i < pos.length; i += 3) pos[i] -= low; return { group: wireOf(pos), long: long * k, high: high * k };
}
// what it is doing, in a word or two
export const DOING = { come: 'Coming to you', look: 'Watching you', eat: 'Eating', chew: 'Eating', greet: 'Pleased to see you', startled: 'Startled', guard: 'Watching a hunter', meets: 'Going to meet a hunter', roars: 'Roaring at a hunter', stuck: 'Cannot get to you', bank: 'Waiting on the bank', fords: 'Looking for a ford', ride: 'Carrying you' };
export function doingOf(m, plain = '', roped = '') {
  if (m.asleep || plain === 'asleep') return 'Asleep'; const ph = m.led && m.ph === 'ride' ? '' : m.ph; /* (a baby at your heels is led by the same means, and carries nobody) */ if (ph === 'ride') return DOING.ride; if (m.hurt) return 'Hurt and resting'; if (m.bank) return DOING.bank; if (m.fords) return DOING.fords; if (DOING[ph]) return DOING[ph]; if (m.stuck) return m.order === 'home' && ph === 'home' ? 'Cannot get to the lab' : DOING.stuck;
  if (plain === 'eating') return 'Eating'; if (plain === 'drinking') return 'Drinking'; if (m.food < 25) return 'Hungry'; if (m.water < 25) return 'Thirsty'; if (roped) return roped === 'tied' ? 'Tied up' : 'On your rope'; return m.order === 'follow' ? 'Coming with you' : m.order === 'home' ? (ph === 'home' ? 'On its way to the lab' : 'At home by the lab') : 'Staying here';
}

// how fast it runs, and how much it carries, as it is now: [text, text] (rules_tame.js BEASTS)
export const canOf = (m, you = MOVE) => { const lb = holdsOf(m); return ['Runs ' + milesAnHour(runsOf(m, you)) + ' mph', lb ? 'Carries ' + String(lb).replace(/\B(?=(\d{3})+$)/g, ',') + ' pounds' : 'Carries nothing']; };

export function makeAnimalsPage(G, { S, order, acts = [] }) {
  const { carry, camera, isle, sounds, input } = G, A = carry.A, scene = new THREE.Scene(), root = new THREE.Group(); scene.add(root); let chosen = 0, tall = null, low = null, naming = false, from = 0, typing = null, box = null, open = false, list = [], look = 0, seen = '', fresh = true; const figures = new Map(); let fig = null;
  const P = new Panel({ w: 10, h: 10, draw: paint, depth: false, order: 40, items: false }), cone = makeCone({ depth: false, order: 38, soft: 0.8 }); root.add(P.group); scene.add(cone.group);
  A.tabs.splice(1, 0, TAB); const click0 = carry.own.click, pressed0 = carry.pressed; carry.own.click = (r) => { if (r.tab === 'animals') { carry.show(false); show(true); return; } click0(r); };
  carry.pressed = (x, y, touch) => (open ? pressed(x, y, touch) : pressed0.call(carry, x, y, touch)); const isOpen = Object.getOwnPropertyDescriptor(carry, 'open').get; Object.defineProperty(carry, 'open', { configurable: true, get: () => open || isOpen.call(carry) });

  const now = () => list.find((m) => m.id === chosen) || list[0] || null, titleOf = (m) => m.called || m.name, N = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
  function read() { list = S.mine(); if (!list.some((m) => m.id === chosen)) chosen = list[0]?.id || 0; const near = now() && isle.near(now().x, now().z, 2).animals.find((a) => a.id === chosen); for (const m of list) m.says = doingOf(m, m.id === chosen && near ? near.doing : '', S.roped?.(m.id)); const s = JSON.stringify([list.map((m) => [m.id, m.called, m.food, m.water, m.health, m.says, m.order, ...canOf(m)]), chosen, buttonsOf(now()).map((b) => [b.text, b.dull]), input.touch]); if (s !== seen) { seen = s; P.dirty = true; } }
  // what it can be told
  function buttonsOf(m) { if (!m) return []; const tied = S.roped?.(m.id) /* (its rope says where it goes) */, L = tied ? [] : [m.order === 'follow' ? { text: 'Stay', act: () => order(m.id, 'stay') } : { text: 'Come', act: () => order(m.id, 'follow') }]; if (!tied && m.order !== 'home') L.push({ text: 'Go to the lab', act: () => order(m.id, 'home') }); for (const f of acts) { const b = f(m.id, m); if (b) L.push(b); } return L; }

  // ── drawn ──
  const tabs = (g, x, y) => { const row = tabRow(A.tabs.map((q) => q[1]), P.w - x); A.tabs.forEach(([id, t], i) => { const { w, text } = row[i], at = x + row[i].x, on = id === TAB[0], up = overTab(A), hot = !on && P.hit(id, at, y - 24 - up, w - 12, 26 + up, { tab: id.slice(4) }); drawTab(g, at, y - 24, w, 24, on); write(g, t, x + text, y - 7, 12, { colour: on || hot ? INK.hot : INK.soft }); }); };
  const button = (g, id, t, x, y, w, h, o = {}) => { const hot = !o.dull && P.hit(id, x, y, w, h, o); drawButton(g, x, y, w, h, o.dull ? 'off' : hot ? 'hot' : o.on ? 'on' : ''); const s = Math.min(12, 12 * (w - 16) / Math.max(1, widthOf(t, 12))); write(g, t, x + w / 2, y + h / 2 + 6, s, { align: 'center', colour: o.dull ? INK.dim : o.on ? '#ffffff' : INK.hot, weight: o.on ? 1.35 : 1 }); if (o.on) { g.fillStyle = '#ffffff'; g.fillRect(x + 12, y + h - 5, w - 24, 2); } };          // (on: the one you are looking at)
  function ring(g, cx, cy, R) { g.save(); for (const [r, a, lw] of [[1, 1, 2], [0.86, 0.45, 0.8], [0.62, 0.7, 1.2], [1.16, 0.25, 0.8]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(cx, cy, R * r, R * r * 0.24, 0, 0, 7); glow(g, lw, INK.line, 1.1); } g.restore(); }
  // (how fast it runs and what it carries, side by side)
  const able = (g, m, x, y, W) => { const [a, b] = canOf(m), S = Math.min(12, 12 * (W - 16) / (widthOf(a, 12) + widthOf(b, 12))); write(g, a, x, y, S, { colour: INK.hot }); write(g, b, x + widthOf(a, S) + 16, y, S, { colour: INK.hot }); };
  const STANDS = { wide: [212, 330, 150], tall: [212, 262, 132] }, stand = () => (low ? [Math.round(low.w * 0.235), herd().y - 38, 114] : tall ? STANDS.tall : STANDS.wide);          // where its figure stands: the middle of its ring, and the ring's half width
  // (there the others stand under it, in rows: how many side by side, how wide, and where the first row begins)
  const herd = () => { const n = Math.min(list.length, 8), room = Math.round(low.w * 0.47) - 44, cols = n < 4 ? Math.max(2, n) : n === 4 ? 2 : (room - 24) / 4 >= 76 ? 4 : 3, rows = n > 1 ? Math.ceil(n / cols) : 0; return { n, cols, w: (room - 8 * (cols - 1)) / cols, y: low.h - 16 - rows * 54 + (rows ? 8 : 0) }; };
  // on a phone on its side: its figure and the others on the left, what it is and what it can be told on the right (labs/holo-ui/low.js)
  function across(g) {
    const w = P.w, h = P.h, m = now(), bh = 46; drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72 }); lowTabs(g, P, low, A.tabs.map(([id, t]) => [id, t, { tab: id.slice(4) }]), TAB[0], { shut: { does: () => show(false) } }); if (!m) { ['No animals yet.', 'Offer berries to a plant eater,', 'or meat to a hunter, till it trusts you.'].forEach((t, i) => write(g, t, w / 2, h / 2 - 24 + i * 28, i ? 13 : 16, { align: 'center', colour: i ? INK.text : INK.hot })); return; }
    const [cx, cy, R] = stand(), x = Math.round(w * 0.47), W = w - x - 18; ring(g, cx, cy, R); if (naming) { namesLow(g, m, x, W, bh); return; }
    const name = titleOf(m), bw0 = 88, S0 = Math.min(20, 20 * (W - bw0 - 14) / widthOf(name, 20)); write(g, name, x, 38, S0, { colour: INK.hot, weight: 1.05 }); lowButton(g, P, 'name', m.called ? 'Rename' : 'Name it', w - 18 - bw0, 12, bw0, bh, { does: () => { naming = true; from = 0; P.dirty = true; } }); const kind = 'A' + (/^[AEIOU]/i.test(m.name) ? 'n ' : ' ') + m.name + (m.kg ? ', about ' + N(pounds(m.kg)) + ' lb' : ''); write(g, kind, x, 73, Math.min(11.5, Math.max(SMALL - 0.5, 11.5 * W / widthOf(kind, 11.5))), { colour: INK.soft }); able(g, m, x, 90, W); write(g, m.says, x, 109, 13, { colour: INK.text });
    [['Food', m.food], ['Water', m.water], ['Health', m.health]].forEach(([n, v], i) => { const px = x + i * W / 3, lowly = v < 40, a = write(g, String(Math.round(v)), px, 141, 22, { colour: lowly ? '#ffffff' : INK.hot, weight: lowly ? 1.4 : 1 }); write(g, n, px + a + 8, 141, 11, { colour: INK.soft }); });
    const L = buttonsOf(m), rows = Math.max(2, Math.ceil(L.length / 3)), bw = (W - 16) / 3, y = h - 16 - rows * bh - (rows - 1) * 8; L.forEach((b, i) => lowButton(g, P, 'act' + i, b.text, x + (i % 3) * (bw + 8), y + Math.floor(i / 3) * (bh + 8), bw, bh, { does: b.act, dull: b.dull }));
    if (list.length > 1) { const { cols, w: tw, y: y0 } = herd(); list.slice(0, 8).forEach((q, i) => lowButton(g, P, 'one' + q.id, titleOf(q), 18 + (i % cols) * (tw + 8), y0 + Math.floor(i / cols) * (bh + 8), tw, bh, { on: q.id === chosen, does: () => { chosen = q.id; pickFigure(); read(); P.dirty = true; } })); }
  }
  // (the box to type in stands high up: the keyboard takes the lower half of such a screen)
  function namesLow(g, m, x, W, bh) {
    const all = S.names(m.id, 99), bw = (W - 16) / 3, wb = W - bw - 8, hot = P.hit('box', x, 14, wb, bh, { does: type }); drawFrame(g, x, 14, wb, bh, { cut: 8, inner: 0, grid: 0, film: hot || typing != null ? 0.85 : 0.5, line: typing != null ? 2 : 1.2 }); write(g, typing != null ? typing + '_' : 'Type a name', x + 14, 14 + bh / 2 + 6, 13, { colour: typing != null ? '#ffffff' : INK.soft }); lowButton(g, P, 'back', 'Back', x + wb + 8, 14, bw, bh, { does: () => { finish(false); naming = false; P.dirty = true; } });
    write(g, 'Call it', x, 88, 14, { colour: INK.hot }); for (let i = 0; i < Math.min(8, all.length); i++) { const n = all[(from + i) % all.length]; lowButton(g, P, 'n' + i, n, x + (i % 3) * (bw + 8), 102 + Math.floor(i / 3) * (bh + 8), bw, bh, { does: () => { S.name(m.id, n); naming = false; read(); P.dirty = true; } }); } lowButton(g, P, 'more', 'Other names', x + 2 * (bw + 8), 102 + 2 * (bh + 8), bw, bh, { does: () => { from += 8; P.dirty = true; } });
  }
  function paint(g) {
    if (low) { across(g); return; } const w = P.w, h = P.h, m = now(), T0 = tall; drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { right: [[60, 130, 5]], bottom: [[110, -110, 6]] }, lit: ['bottom0', 'right0'] }); tabs(g, 0, 0); if (!m) { ['No animals yet.', 'Offer berries to a plant eater,', 'or meat to a hunter, till it trusts you.'].forEach((t, i) => write(g, t, w / 2, h / 2 - 24 + i * 28, i ? 13 : 16, { align: 'center', colour: i ? INK.text : INK.hot })); return; }
    const [cx, cy, R] = T0 ? STANDS.tall : STANDS.wide; ring(g, cx, cy, R); const x = T0 ? 22 : 416, W = w - x - 22, bh = A.touch ? 46 : 34;
    if (naming) { names(g, m, x, T0 ? 318 : 34, W, bh); return; }
    // its name, and what it is
    let y = T0 ? 36 : 48; const name = titleOf(m), S0 = Math.min(22, 22 * (W - 102) / widthOf(name, 22)); write(g, name, x, y, S0, { colour: INK.hot, weight: 1.05 }); button(g, 'name', m.called ? 'Rename' : 'Name it', w - 22 - 84, y - 23, 84, A.touch ? 36 : 28, { does: () => { naming = true; from = 0; P.dirty = true; } }); const kind = 'A' + (/^[AEIOU]/i.test(m.name) ? 'n ' : ' ') + m.name + (m.kg ? ', about ' + N(pounds(m.kg)) + ' lb' : ''); write(g, kind, x, y + 23, Math.min(11.5, 11.5 * W / widthOf(kind, 11.5)), { colour: INK.soft }); able(g, m, x, y + 42, T0 ? 262 : W); write(g, m.says, x, y + (T0 ? 64 : 65), 13, { colour: INK.text });
    // plain numbers: food, water, health
    y = T0 ? 326 : 154; [['Food', m.food], ['Water', m.water], ['Health', m.health]].forEach(([n, v], i) => { const px = x + i * W / 3, low = v < 40; write(g, String(Math.round(v)), px, y, 24, { colour: low ? '#ffffff' : INK.hot, weight: low ? 1.4 : 1 }); write(g, n, px, y + 21, 10.5, { colour: INK.soft }); });
    // what it can be told
    y = T0 ? 366 : 196; const L = buttonsOf(m), cols = 2, bw = (W - 10 * (cols - 1)) / cols; L.forEach((b, i) => button(g, 'act' + i, b.text, x + (i % cols) * (bw + 10), y + Math.floor(i / cols) * (bh + 10), bw, bh, { does: b.act, dull: b.dull }));
    // the others
    if (list.length > 1) { const cols2 = T0 ? 3 : 4, gap = 8, X = T0 ? x : 22, WW = T0 ? W : w - 44, tw = (WW - gap * (cols2 - 1)) / cols2, rows = Math.ceil(Math.min(list.length, 8) / cols2), y0 = h - 20 - rows * (bh + gap); list.slice(0, 8).forEach((q, i) => button(g, 'one' + q.id, titleOf(q), X + (i % cols2) * (tw + gap), y0 + Math.floor(i / cols2) * (bh + gap), tw, bh, { on: q.id === chosen, does: () => { chosen = q.id; pickFigure(); read(); P.dirty = true; } })); }
  }
  // ready names to be tapped, others of them, or one typed
  function names(g, m, x, y, W, bh) {
    write(g, 'Call it', x, y + 4, 15, { colour: INK.hot }); const all = S.names(m.id, 99), L = []; for (let i = 0; i < Math.min(6, all.length); i++) L.push(all[(from + i) % all.length]); const bw = (W - 10) / 2, y0 = y + 20; L.forEach((n, i) => button(g, 'n' + i, n, x + (i % 2) * (bw + 10), y0 + Math.floor(i / 2) * (bh + 10), bw, bh, { does: () => { S.name(m.id, n); naming = false; read(); P.dirty = true; } }));
    let yy = y0 + 3 * (bh + 10); button(g, 'more', 'Other names', x, yy, bw, bh, { does: () => { from += 6; P.dirty = true; } }); button(g, 'back', 'Back', x + bw + 10, yy, bw, bh, { does: () => { finish(false); naming = false; P.dirty = true; } }); yy += bh + 18; const hot = P.hit('box', x, yy, W, bh, { does: type }); drawFrame(g, x, yy, W, bh, { cut: 8, inner: 0, grid: 0, film: hot || typing != null ? 0.85 : 0.5, line: typing != null ? 2 : 1.2 }); write(g, typing != null ? typing + '_' : 'Type a name', x + 14, yy + bh / 2 + 6, 13, { colour: typing != null ? '#ffffff' : INK.soft });
  }
  // (a field of the page's own, that nobody sees, takes the letters: picking.js has it so)
  function type() {
    if (!box) { box = document.createElement('input'); Object.assign(box, { type: 'text', autocomplete: 'off', spellcheck: false, maxLength: TAME.longest, enterKeyHint: 'done' }); Object.assign(box.style, { position: 'fixed', left: '8px', top: '8px', width: '1px', height: '1px', opacity: '0', border: '0', padding: '0', fontSize: '16px' }); box.setAttribute('aria-label', 'Name'); box.setAttribute('autocapitalize', 'words'); document.body.append(box); box.addEventListener('input', () => { typing = box.value; P.dirty = true; }); for (const k of ['keydown', 'keyup']) box.addEventListener(k, (e) => { e.stopPropagation(); if (k === 'keydown' && e.key === 'Enter') finish(true); else if (k === 'keydown' && e.key === 'Escape') finish(false); }); box.addEventListener('blur', () => { if (typing != null) finish(typing.trim() !== ''); }); }
    if (typing == null) { typing = ''; box.value = ''; } P.dirty = true; box.focus({ preventScroll: true });
  }
  function finish(keep) { if (typing == null) return; const s = typing; typing = null; box?.blur(); if (keep && now() && S.name(now().id, s)) naming = false; read(); P.dirty = true; }

  // ── its figure ──
  function pickFigure() {
    const m = now(); if (fig) { fig.group.visible = false; fig = null; } if (!m) return; const M = isle.models?.get(m.model) || S.bodyOf(m.id)?.M; if (!M) return; let F = figures.get(M.name); if (!F) { F = wireBeast(M); F.group.userData.first.renderOrder = 41; F.group.userData.body.renderOrder = 42; P.group.add(F.group); figures.set(M.name, F); } fig = F; F.group.visible = true;
  }
  function layout() { const t = A.W < 700 && A.H > A.W, Z = A.low || null, [w, h] = Z ? [Z.w, Z.h] : t ? TALL : WIDE; tall = t; low = Z; if (P.w !== w || P.h !== h) { P.size(w, h, Z?.lift || 0); P.dirty = true; } }

  // ── up and away ──
  PAGES.set('tamepage', () => open);
  function show(on, { id = 0, name = false } = {}) { if (on === open) return; open = on; carry.page = on; naming = on && name; from = 0; /* (name: straight to its name: a baby just hatched, eggs.js) */ if (on) { if (id) chosen = id; if (carry.own.open) carry.show(false); layout(); read(); pickFigure(); fresh = !root.visible; root.visible = true; } else finish(false); sounds.play(on ? 'inventory opens' : 'inventory shuts'); P.show(on); P.dirty = true; }
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), F3 = new THREE.Vector3(), W3 = new THREE.Vector3(), at3 = new THREE.Vector3(); let last = null;
  function find(x, y, pad = 0) { ndc.set(x / A.W * 2 - 1, 1 - y / A.H * 2); ray.setFromCamera(ndc, camera); const m = P.meet(ray); if (!m) return null; return { r: P.at(m.x, m.y, pad), on: m.x > 0 && m.y > 0 && m.x < P.w && m.y < P.h }; }
  function pressed(x, y, touch) { const h = find(x, y, touch ? 6 : 0); if (h && h.r) { const r = h.r; if (r.tab) { show(false); if (r.tab === 'inv') carry.show(true); else carry.own.click({ tab: r.tab }); } else r.does?.(); } else if (!h || !h.on) show(false); return true; }
  G.canvas.addEventListener('pointermove', (e) => { last = e.pointerType === 'touch' ? null : e; });
  root.visible = false;
  return {
    get open() { return open; }, get busy() { return open; }, show, panel: P, get chosen() { return chosen; }, find,
    keys() { if (!open) return; if (input.tap('Escape') | input.tap('KeyI') | input.tap('Tab')) { if (naming) { finish(false); naming = false; P.dirty = true; } else show(false); } else if (!naming && input.tap('KeyM')) { show(false); input.press('KeyM'); /* (the map in its place, not over it) */ } },
    step(dt) {
      if (!root.visible) return; if (open && !G.may()) show(false); if (!P.group.visible && !open) { root.visible = false; cone.set(W3, P); return; } layout(); if (open && (look -= dt) <= 0) { look = 0.3; read(); if (!fig) pickFigure(); }
      const D = 1.15, s1 = fit(camera, D, tall ? P.w + 20 : 250 + 372 + 262 + 40, tall ? P.h + 40 : 480, ...(tall ? [0.93, 0.8] : [0.8, 0.74])); camera.getWorldDirection(F3); W3.copy(camera.position).addScaledVector(F3, D); W3.y += 0.006 * Math.sin(A.t * 1.3) - (tall ? 0 : 0.012); let s = s1; if (low) { W3.y += 0.012 - 0.003 * Math.sin(A.t * 1.3); s = hang(W3, camera, D, low, A.H); } const k = fresh ? 1 : 1 - Math.exp(-dt * 13); root.position.lerp(W3, k); root.quaternion.slerp(camera.quaternion, k); root.scale.setScalar(s); P.group.scale.setScalar(1); fresh = false;
      if (fig) { const [cx, cy, R] = stand(), big = Math.min(2 * R * 0.98 / fig.long, (low ? cy - 34 : tall ? 140 : 250) / fig.high); fig.group.scale.setScalar(big); P.spot(cx, cy, 0, fig.group.position); fig.group.rotation.set(0.12, 0.9 + A.t * 0.3, 0); fig.group.userData.u.uOpen.value = P.open; fig.group.visible = P.open > 0.3; }
      const h = open && last && !last.buttons ? find(...spotOf(last, G.canvas)) : null; P.setHot(h && h.r ? h.r.id : null); if (open) G.canvas.style.cursor = h && h.r ? 'pointer' : ''; P.update(dt); root.updateMatrixWorld(true); cone.set(A.wristAt(at3), P, 0.012);
    },
    draw(r) { if (!root.visible) return; const auto = r.autoClear; r.autoClear = false; r.clearDepth(); r.render(scene, camera); r.autoClear = auto; },
  };
}
