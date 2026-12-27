// WHAT YOU CARRY, as light: the crate's hologram (your slots on one side, the crate's on the other) and your own from the
// emitter on your wrist (your figure with what you wear and hold, your slots, the thing you chose shown large, the tools).
// The layout follows the picture he liked; the words, the things in it and the lines are the lab's own. Upright screens get
// the same parts stacked in one panel. The crate is this lab's; your own serves this lab and the game (mathozoic-island/). What both take is
// `A`, what the page hands its parts; your own reads of it:
//   front (a scene drawn over the world), camera, H, t, drift, inv (logic.js store), vital { health, drink, food }
//   people.inHand (a tool's id or null), people.figure() (figure.js), wearing() (what you have on, two words; left out: field clothes), wristAt(v) (where the light rises from), row() (the ids behind the keys 1 to 5)
//   pick(id) (a tool taken in hand or put away), changed() (what is carried has changed), drop(id, n), go(tab) (a tab pressed)
//   touch (a thumb presses it: Use and Drop are drawn thumb high)
//   low (low.js lowOf: on a phone on its side the three parts lie side by side on one page, as wide as the screen and before your eyes; handed to layout(tall, low))
//   and, where a page has its own: tabs ([[id, word], ...]; one alone is only a title), gives ({ id: how much one feeds or waters you }),
//   share ([wide, high], how much of the view it may fill), gear (true: a small gear in the frame's upper corner; pressed it answers { gear: true } to `click`, which the page takes for itself)
import * as THREE from 'three';
import { Panel, makeCone } from './holo.js?v=10';
import { drawFrame, drawSlot, drawButton, drawTab, glow, INK } from './frame.js?v=1';
import { write, wrap, widthOf } from './type.js?v=3';
import { ITEMS, weight, segments, move, take, count, hungerWord, thirstWord } from './logic.js?v=9';
import { ItemView } from './items.js?v=6';
import { hang, lowTabs, near, packLow, SMALL, tabRow, overTab } from './low.js?v=4';

// one blue family: each kind of thing its own shade along the storage bar
export const SHADE = { wood: '#8adcff', stone: '#3f86de', ore: '#2b5bc2', hide: '#58bce8', rope: '#b4ecff', fibre: '#2d74c4', berries: '#77a9ff', skin: '#46cdea', spear: '#2c97d4', axe: '#93bdf6', ironaxe: '#5f8be6' };
const lbs = (v) => (Math.abs(v - Math.round(v)) < 0.05 ? String(Math.round(v)) : v.toFixed(1));

// the bar of what a store holds: a run of see-through pieces with 45 degree ends along a ruler. shown: { id: pounds } to
// draw instead of the store's own (while it grows); lit: the kind that is growing
export function drawStore(g, x, y, w, h, s, { shown = null, lit = null, ticks = true } = {}) {
  const list = shown ? segsOf(shown, s.limit) : segments(s), a = (q) => { g.beginPath(); q.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); g.closePath(); };
  a([[x, y + h], [x + h, y], [x + w, y], [x + w - h, y + h]]); g.fillStyle = 'rgba(20, 80, 140, 0.28)'; g.fill(); g.save(); g.globalAlpha *= 0.65; glow(g, 0.9, INK.dim, 0.5); g.restore();
  const L = w - h;
  for (const q of list) {
    const p0 = x + q.from * L, p1 = x + Math.min(1, q.to) * L, on = q.id === lit; if (p1 - p0 < 0.6) continue; const k = Math.min(1.6, (p1 - p0) * 0.2);
    a([[p0 + k, y + h - 1.5], [p0 + k + h - 3, y + 1.5], [p1 - k + h - 1.5, y + 1.5], [p1 - k + 1.5, y + h - 1.5]]);
    const G = g.createLinearGradient(0, y, 0, y + h), C = SHADE[q.id] || SHADE.wood; /* (one with no colour of its own yet: never a reason for the page to stop) */ G.addColorStop(0, C + (on ? 'ee' : 'b0')); G.addColorStop(0.5, C + (on ? 'a8' : '62')); G.addColorStop(1, C + (on ? 'd8' : '92')); g.fillStyle = G; g.fill(); if (on) glow(g, 1.1, '#e6f7ff', 1.1);
  }
  if (ticks) { g.save(); g.strokeStyle = INK.dim; g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 20; i++) { const tx = x + i / 20 * L; g.moveTo(tx, y + h + 3); g.lineTo(tx - (i % 5 ? 3 : 6), y + h + (i % 5 ? 6 : 9)); } g.stroke(); g.restore(); }
  return list;
}
export const segsOf = (shown, limit) => { const out = []; let at = 0; for (const id of Object.keys(SHADE).sort((a, b) => ORD.indexOf(a) - ORD.indexOf(b))) { const lb = shown[id] || 0; if (lb <= 0.001) continue; out.push({ id, lb, from: at / limit, to: (at + lb) / limit }); at += lb; } return out; };
const ORD = ['wood', 'stone', 'ore', 'hide', 'rope', 'fibre', 'berries', 'skin', 'spear', 'axe', 'ironaxe'];

// a set of slots: `key` names them (you:0 ...); the thing in each goes on `list` for the panel to stand there
function slots(g, P, list, key, s, x, y, cols, S, gap, o = {}) {
  s.slots.forEach((q, i) => {
    const sx = x + (i % cols) * (S + gap), sy = y + Math.floor(i / cols) * (S + gap), id = key + ':' + i, hot = q && P.hit(id, sx, sy, S, S, { slot: i, key, tip: q && ITEMS[q.id].name });
    drawSlot(g, sx, sy, S, !q ? 'empty' : hot ? 'hot' : o.chosen === i ? 'on' : 'full'); if (!q) return;
    list.push({ key: id, id: q.id, x: sx + S / 2, y: sy + S * 0.47, size: S * 0.84, hot: hot || o.chosen === i });
    if (q.n > 1) { const t = String(q.n), z = Math.max(o.least || 0, S * 0.165); g.fillStyle = 'rgba(4, 20, 42, 0.62)'; g.beginPath(); const w = widthOf(t, z) + 9; g.moveTo(sx + S - w - 5, sy + S - 3); g.lineTo(sx + S - w + 2, sy + S - z - 9); g.lineTo(sx + S - 2, sy + S - z - 9); g.lineTo(sx + S - 2, sy + S - S * 0.13); g.lineTo(sx + S - S * 0.13 + 1, sy + S - 3); g.fill(); write(g, t, sx + S - 6, sy + S - 7, z, { align: 'right', colour: INK.hot, weight: 1.1 }); }
  });
}
function heft(g, x, y, w, s, label) {
  const lb = weight(s), t = String(Math.round(lb)) /* (whole pounds, as on the bar at the top: beam.js) */, a = write(g, t, x, y, 17, { colour: INK.hot, weight: 1.05 }); write(g, 'of ' + s.limit + ' lb', x + a + 9, y, 11, { colour: INK.soft }); if (label) write(g, label, x + w, y, 11, { align: 'right', colour: INK.dim });
  drawStore(g, x, y + 9, w, 9, s, { ticks: false });
}
// health, drink and food: the number large, its share as a thin run of ticks under it; when food or drink is low the word says so in place of its name
// (the game's maker, of where "Hungry" shows while there is no camp: "Let's just have it on the inventory screen for now")
const named = (V) => [['Health', V.health], [thirstWord(V.drink) || 'Drink', V.drink], [hungerWord(V.food) || 'Food', V.food]];
export function vitals(g, x, y, w, V, small) {
  const names = named(V), W = w / 3;
  names.forEach(([n, v], i) => {
    const px = x + i * W, low = v < 40, a = write(g, String(Math.round(v)), px, y + 17, small ? 15 : 17, { colour: low ? '#ffffff' : INK.hot, weight: low ? 1.5 : 1.05 }); write(g, n, px + a + 8, y + 17, small ? 10 : 11, { colour: low ? INK.hot : INK.soft });
    g.save(); const N = small ? 14 : 20, L = W - 18; for (let k = 0; k < N; k++) { const tx = px + 3 + k / N * L, on = (k + 0.5) / N * 100 < v; g.globalAlpha = on ? 1 : 0.28; g.strokeStyle = on ? (low ? '#ffffff' : '#6ec8ff') : INK.dim; g.lineWidth = on ? 2.2 : 1; g.beginPath(); g.moveTo(tx, y + 31); g.lineTo(tx + 5, y + 26); g.stroke(); } g.restore();
  });
}

// how big a panel may be: metres a pixel so that w x h pixels fill at most these shares of the view, `d` metres off
export function fit(camera, d, w, h, sw, sh) { const H = 2 * d * Math.tan(camera.fov * Math.PI / 360); return Math.min(H * camera.aspect * sw / w, H * sh / h); }
const FACE = new THREE.Vector3(), V1 = new THREE.Vector3();
export const faceYaw = (p, camera) => { FACE.subVectors(camera.position, p); return Math.atan2(FACE.x, FACE.z); };

// ── THE CRATE'S ──
export function makeCrate(A) {
  const P = new Panel({ w: 10, h: 10, draw, curve: 0.05 }), cone = makeCone(); P.speed = 1.5; A.scene.add(P.group, cone.group); let tall = null, boxW, boxH, S, cols, note = '', noteT = 0; const flying = [];
  function layout(t) { if (t === tall) return; tall = t; cols = t ? 6 : 4; S = t ? 62 : 78; boxW = cols * S + (cols - 1) * 5 + 32; boxH = 42 + (12 / cols) * (S + 5) + 46; if (t) P.size(boxW, 2 * boxH + 16 + 62); else P.size(boxW * 2 + 34, boxH + 74); P.dirty = true; }
  function draw(g) {
    const list = [], bx = tall ? 0 : boxW + 34, by = tall ? boxH + 16 : 0;
    drawFrame(g, 0, 0, boxW, boxH, { cut: [16, 10, 10, 16], steps: { top: [[18, 128, 7]], left: [[70, 150, 5]], bottom: [[-120, -26, -6]] }, lit: ['top0', 'left0'] }); drawFrame(g, bx, by, boxW, boxH, { cut: [10, 16, 16, 10], steps: { top: [[-128, -18, 7]], right: [[70, 150, 5]], bottom: [[26, 120, -6]] }, lit: ['top0', 'right0'] });
    write(g, 'You carry', 18, 28, 13, { colour: INK.hot }); write(g, A.boxName || 'Crate', bx + boxW - 18, by + 28, 13, { colour: INK.hot, align: 'right' });
    slots(g, P, list, 'you', A.inv, 16, 40, cols, S, 5); slots(g, P, list, 'crate', A.box, bx + 16, by + 40, cols, S, 5);
    heft(g, 18, boxH - 32, boxW - 36, A.inv); heft(g, bx + 18, by + boxH - 32, boxW - 36, A.box);
    if (!tall) { g.beginPath(); g.moveTo(boxW + 5, boxH / 2 - 34); g.lineTo(boxW + 17, boxH / 2 - 22); g.lineTo(boxW + 17, boxH / 2 + 22); g.lineTo(boxW + 29, boxH / 2 + 34); glow(g, 1, INK.line, 0.6); }
    const y = tall ? 2 * boxH + 26 : boxH + 16; drawFrame(g, tall ? 0 : 60, y, tall ? boxW : P.w - 120, 52, { cut: [12, 12, 20, 20], steps: { bottom: [[60, -60, 5]] }, lit: ['bottom0'], inner: 0 });
    const hot = P.hot && P.hot.split(':'), q = hot && (hot[0] === 'you' ? A.inv : A.box).slots[+hot[1]], w = tall ? boxW - 32 : P.w - 170, vx = tall ? 18 : 88;
    if (noteT > 0) write(g, note, P.w / 2, y + 32, 13, { align: 'center', colour: '#ffffff' }); else if (q) { const I = ITEMS[q.id], a = write(g, I.name, vx, y + 32, 14, { colour: INK.hot }); write(g, lbs(I.lb) === '0.3' ? '4 to a pound' : I.lb < 1 ? Math.round(1 / I.lb) + ' to a pound' : I.lb + ' lb each', vx + a + 16, y + 32, 11, { colour: INK.soft }); write(g, hot[0] === 'you' ? (tall ? 'Tap: ' : 'Click: ') + (A.boxName ? 'into its pack' : 'into the crate') : (tall ? 'Tap: take it' : 'Click: take it'), vx + w, y + 32, 11, { align: 'right', colour: INK.text }); } else vitals(g, vx, y + 8, w, A.vital, tall);
    P.items(list);
  }
  function click(r) {
    if (r.slot == null) return; const mine = r.key === 'you', from = mine ? A.inv : A.box, to = mine ? A.box : A.inv, q = from.slots[r.slot]; if (!q) return; const n0 = q.n, m = move(from, to, r.slot);
    if (m.n) { const j = to.slots.findIndex((s) => s && s.id === m.id), other = mine ? 'crate:' : 'you:', v = P.views.get(r.id); // (the thing itself flies across: to its new slot, or into the stack that was there)
      if (v && !P.views.has(other + j) && !m.left) { P.views.delete(r.id); P.views.set(other + j, v); v.hot = false; } else if (v) { const f = new ItemView(m.id, { order: P.order + 2 }); f.size = v.size; f.group.position.copy(v.group.position); P.group.add(f.group); flying.push({ v: f, key: other + j, t: 0, from: v.group.position.clone() }); } }
    if (m.left) { note = m.n ? 'Only ' + m.n + ' of ' + n0 + ' fit' : (mine ? (A.boxName ? 'It can carry no more' : 'The crate is full') : 'Too heavy: ' + lbs(weight(A.inv)) + ' of ' + A.inv.limit + ' lb'); noteT = 1.8; } P.hot = null; P.dirty = true; A.changed();
  }
  const up = new THREE.Vector3(); let yaw = null;
  return { P, layout, click, get open() { return P.want > 0; },
    update(dt, camera) {
      if (noteT > 0 && (noteT -= dt) <= 0) P.dirty = true;
      if (P.group.visible) {
        const e = A.stage.emitter, d = camera.position.distanceTo(up.set(e.x, e.y + 0.7, e.z)), s = Math.min(0.0034, fit(camera, d, P.w, P.h, tall ? 0.9 : A.beside() ? 0.62 : A.eyes() ? 0.66 : 0.86, tall ? 0.74 : 0.7)); if (!P.group.userData.s || P.open < 0.05) P.group.userData.s = s; P.group.userData.s += (s - P.group.userData.s) * (1 - Math.exp(-dt * 4)); P.group.scale.setScalar(P.group.userData.s);
        const y = faceYaw(e, camera); if (yaw == null || P.open < 0.05) yaw = y; yaw += Math.atan2(Math.sin(y - yaw), Math.cos(y - yaw)) * (1 - Math.exp(-dt * 5)); P.group.rotation.set(-0.06, yaw, 0, 'YXZ'); P.group.position.set(e.x, e.y + 0.2 + P.h / 2 * P.group.userData.s + 0.008 * A.drift * Math.sin(A.t * 1.1), e.z);
        // (kept whole on the screen: it leans over from the crate rather than run off the edge; on a phone it is drawn over whoever stands before it)
        up.copy(P.group.position).applyMatrix4(camera.matrixWorldInverse); if (up.z < -0.5) { const hh = -up.z * Math.tan(camera.fov * Math.PI / 360), hw = hh * camera.aspect, S = P.group.userData.s, lx = Math.max(0, hw - (P.w / 2 + 14) * S * (A.eyes() ? 1.25 : 1)), ty = hh * (1 - 2 * ((A.top || 0) + (tall ? 58 : 8)) / A.H) - (P.h / 2 + 10) * S; if (Math.abs(up.x) < hw * 1.5) { const left = A.beside() && !tall ? (P.w / 2 + 10) * S - hw * 0.38 : -lx, dx = Math.max(-0.85, Math.min(0.85, Math.max(left, Math.min(lx, up.x)) - up.x)), dy = Math.min(0, ty - up.y); P.group.position.addScaledVector(V1.set(1, 0, 0).applyQuaternion(camera.quaternion), dx).addScaledVector(V1.set(0, 1, 0).applyQuaternion(camera.quaternion), dy); } }
        P.mat.depthTest = !tall; for (const v of P.views.values()) v.solid.material.depthTest = true;
      }
      P.update(dt); cone.set(A.stage.emitter, P, 0.06); A.stage.lens.material.emissiveIntensity = 1.2 + 2.4 * P.open;
      for (let i = flying.length - 1; i >= 0; i--) { const f = flying[i], to = P.views.get(f.key); f.t += dt / 0.42; if (f.t >= 1 || !to) { P.group.remove(f.v.group); f.v.dispose(); flying.splice(i, 1); continue; } const k = f.t * f.t * (3 - 2 * f.t); f.v.group.position.lerpVectors(f.from, to.group.position, k); f.v.group.position.z += Math.sin(k * Math.PI) * 60; f.v.update(dt, 1 - 0.5 * k); }
    } };
}

// ── YOUR OWN ──
export function makeInventory(A) {
  const root = new THREE.Group(); A.front.add(root); const mk = (draw) => { const p = new Panel({ w: 10, h: 10, draw, depth: false, order: 40 }); root.add(p.group); return p; };
  const body = mk((g, P) => { P.items(person(g, P, 0, 0, P.w, P.h)); }), mid = mk((g, P) => (low ? across(g, P) : tall ? all(g, P) : middle(g, P))), side = mk((g, P) => P.items(detail(g, P, 0, 0, P.w, P.h))), cones = [makeCone({ depth: false, order: 38, soft: 0.8 })]; A.front.add(cones[0].group);
  let tall = null, low = null, chosen = 0, figure = null, choice = 'wood'; const dirty = () => { body.dirty = mid.dirty = side.dirty = true; };
  const pickOne = () => { if (!A.inv.slots[chosen]) { chosen = A.inv.slots.findIndex(Boolean); if (chosen < 0) chosen = 0; } choice = A.inv.slots[chosen]?.id || null; };
  function layout(t, Z = null) { if (t === tall && Z?.w === low?.w && Z?.h === low?.h) { low = Z; return; } const was = low; tall = t; low = Z; if (Z) mid.size(Z.w, Z.h, Z.lift); else if (t) mid.size(424, 640); else { body.size(250, 432); mid.size(372, 432); side.size(262, 432); } body.group.visible = side.group.visible = !t && !Z && root.visible; if (figure) (t || Z ? mid : body).group.add(figure); placeFigure(); dirty(); if (mid.want > 0 && !!was !== !!Z) for (const p of [body, side]) p.show(!t && !Z); }
  function placeFigure() { if (!figure) return; if (low) { const q = packLow(low, A.inv.slots.length); figure.scale.setScalar((low.h - 140) / 1.82); mid.spot(Math.min(66, q.L * 0.36), low.h - 92, 0, figure.position); return; } const P = tall ? mid : body, H = tall ? 172 : 300; figure.scale.setScalar(H / 1.82); P.spot(tall ? 60 : 88, tall ? 236 : 352, 0, figure.position); }
  // the figure, what they wear and what is in their hand, called out by thin lines with 45 degree bends
  function person(g, P, x, y, w, h) {
    const list = [], T = tall, fx = x + (T ? 60 : 88), by = y + (T ? 196 : 352); if (!T) { drawFrame(g, x, y, w, h, { cut: [22, 10, 10, 22], steps: { top: [[60, 150, 6]], left: [[90, 210, 6]], bottom: [[-110, -20, 6]] }, lit: ['left0', 'bottom0'] }); write(g, 'You', x + 20, y + 34, 13, { colour: INK.hot }); }
    g.save(); for (const [r, a] of [[T ? 52 : 74, 0.9], [T ? 42 : 60, 0.5], [T ? 28 : 40, 0.3]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(fx, by, r, r * 0.22, 0, 0, 7); glow(g, a > 0.8 ? 1.5 : 0.9, INK.line, 1); } g.restore();
    const call = (a, b, c, l1, l2) => { g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.save(); g.globalAlpha *= 0.8; glow(g, 0.9, INK.line, 0.5); g.restore(); g.beginPath(); g.arc(a[0], a[1], 2, 0, 7); g.fillStyle = INK.hot; g.fill(); write(g, l1, c[0], c[1] - 7, T ? 8 : 9, { align: 'right', colour: INK.soft }); write(g, l2, c[0], c[1] + (T ? 13 : 15), T ? Math.min(9, 9 * (w - 95) / widthOf(l2, 9)) : 10.5, { align: 'right', colour: INK.text }); };          // (upright it stands clear of the figure's arm)
    const rx = x + w - (T ? 1 : 18); if (T) { call([fx + 12, y + 74], [fx + 26, y + 60], [rx, y + 60], 'Wearing', A.wearing?.() || 'Field clothes'); } else { call([fx + 24, y + 128], [fx + 44, y + 108], [rx, y + 108], 'Wearing', A.wearing?.() || 'Field clothes'); }
    const S = T ? 50 : 66, sx = rx - S, sy = y + (T ? 104 : 208), id = A.people.inHand || A.people.inLeft; drawSlot(g, sx, sy, S, id ? 'on' : 'empty'); write(g, 'In hand', rx, sy - 8, T ? 8 : 9, { align: 'right', colour: INK.soft }); if (id) { list.push({ key: 'hand', id, x: sx + S / 2, y: sy + S * 0.47, size: S * 0.86, hot: true }); write(g, ITEMS[id].name, rx, sy + S + (T ? 15 : 18), T ? 9 : 10.5, { align: 'right', colour: INK.text }); } else write(g, 'Nothing', rx, sy + S + 16, T ? 9 : 10.5, { align: 'right', colour: INK.soft });
    if (!T) vitalsDown(g, x + 20, y + h - 40, w - 40); return list;
  }
  // (each a third of the width, as ever, while every word fits its third. A low word, "Very thirsty", is wider than a third: then each
  // takes the room its own word needs, and if all three still do not fit side by side the words are written a little smaller)
  const vitalsDown = (g, x, y, w) => {
    const L = named(A.vital), third = w / 3, gap = 10, wide = (s) => L.map(([n, v]) => Math.max(widthOf(n, s), widthOf(String(Math.round(v)), 16))); let s = 9, W = wide(s), at = [0, third, 2 * third];
    if (W.some((q) => q > third - 6)) { let sum = W[0] + W[1] + W[2]; if (sum + 2 * gap > w) { s = Math.max(7, s * (w - 2 * gap) / sum); W = wide(s); sum = W[0] + W[1] + W[2]; } const free = Math.max(0, w - sum - 2 * gap) / 2; at = [0, W[0] + gap + free, W[0] + W[1] + 2 * (gap + free)]; }
    L.forEach(([n, v], i) => { const px = x + at[i], low = v < 40; write(g, String(Math.round(v)), px, y + 8, 16, { colour: low ? '#ffffff' : INK.hot, weight: low ? 1.5 : 1 }); write(g, n, px, y + 25, s, { colour: low ? INK.hot : INK.soft }); });
  };
  // (on a phone on its side the words stay as large as they are: a low word, "Very thirsty", has no room beside the others there, and the three stand under each other)
  const vitalsLow = (g, x, y, w) => {
    const L = named(A.vital), num = (v) => String(Math.round(v)), R = L.map(([n, v]) => Math.max(widthOf(num(v), 16), widthOf(n, SMALL))), gap = (w - R[0] - R[1] - R[2]) / 2, rows = gap < 8; let px = x;
    L.forEach(([n, v], i) => { const low = v < 40, a = { colour: low ? '#ffffff' : INK.hot, weight: low ? 1.5 : 1 }, b = { colour: low ? INK.hot : INK.soft }; if (rows) { const py = y - 15 + i * 20; write(g, num(v), x + 34, py, 14, { ...a, align: 'right' }); write(g, n, x + 42, py, 11, b); } else { write(g, num(v), px, y + 8, 16, a); write(g, n, px, y + 25, SMALL, b); px += R[i] + gap; } });
  };
  const TABS = A.tabs || [['tab:inv', 'Carrying'], ['tab:map', 'Map'], ['tab:plan', 'Plan']];
  const tabs = (g, P, x, y) => { const row = tabRow(TABS.map((q) => q[1]), P.w - x); TABS.forEach(([id, t], i) => { const { w, text } = row[i], at = x + row[i].x, up = overTab(A), hot = TABS.length > 1 && P.hit(id, at, y - 24 - up, w - 12, 26 + up, { tab: id.slice(4) }); drawTab(g, at, y - 24, w, 24, !i); write(g, t, x + text, y - 7, 12, { colour: !i || hot ? INK.hot : INK.soft }); }); };
  function grid(g, P, list, x, y, w, cols, S) { slots(g, P, list, 'inv', A.inv, x, y, cols, S, 5, { chosen }); }
  function row(g, P, list, x, y, S) { const n = A.row().length; if (n > 5) S = Math.floor((5 * (S + 6)) / n) - 6;  /* (more than five: as wide together as five) */ write(g, 'Tools', x, y - 8, 10, { colour: INK.soft }); toolRow(g, P, list, x + (tall ? 0 : 0), y, S, A); }
  function middle(g, P) {
    const list = [], w = P.w, h = P.h; drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { right: [[60, 130, 5]], bottom: [[110, -110, 6]] }, lit: ['bottom0'] }); tabs(g, P, 0, 0);
    grid(g, P, list, 18, 20, w, 4, 80); heft(g, 20, 298, w - 40, A.inv); row(g, P, list, 26, 352, 58); P.items(list);
  }
  // a gear, in the lines' own light: a ring, its middle, and eight teeth
  function gear(g, P, x, y, r, w, h) { const hot = P.hit('gear', x - w / 2, y - h / 2, w, h, { gear: true, tip: 'Settings' }); g.save(); if (!hot) g.globalAlpha *= 0.8; g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i + 0.5) / 32 * 2 * Math.PI, q = i % 4 < 2 ? r : r * 0.74; g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); glow(g, 1.2, hot ? '#ffffff' : INK.line, 0.7); g.beginPath(); g.arc(x, y, r * 0.32, 0, 7); glow(g, 1.1, hot ? '#ffffff' : INK.line, 0.6); g.restore(); }
  function pool(g, cx, cy, R) {
    g.save(); for (const [r, a, lw] of [[1, 1, 2], [0.86, 0.45, 0.8], [0.62, 0.7, 1.2], [1.2, 0.25, 0.8]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(cx, cy + R * 0.86, R * r, R * r * 0.24, 0, 0, 7); glow(g, lw, INK.line, 1.1); } g.globalAlpha = 1; const G = g.createLinearGradient(0, cy + R * 0.9, 0, cy - R * 0.6); G.addColorStop(0, 'rgba(80, 180, 250, 0.32)'); G.addColorStop(1, 'rgba(80, 180, 250, 0)'); g.fillStyle = G; g.beginPath(); g.moveTo(cx - R, cy + R * 0.86); g.lineTo(cx - R * 0.8, cy - R * 0.6); g.lineTo(cx + R * 0.8, cy - R * 0.6); g.lineTo(cx + R, cy + R * 0.86); g.ellipse(cx, cy + R * 0.86, R, R * 0.24, 0, 0, Math.PI); g.fill(); g.restore();
  }
  // the two things that can be done with it
  function deeds(g, P, q, bx, by, bw, bh) {
    const I = ITEMS[q.id], can = I.use && !(I.use === 'food' && A.vital.food >= 99.5), word = I.use === 'hold' ? 'Hold' : I.use === 'wear' && A.worn?.has(q.id) ? 'Take off' : I.word || 'Use', held = I.use === 'hold' && (A.people.inHand === q.id || A.people.inLeft === q.id);
    const u = can && !held && P.hit('use', bx, by, bw, bh, { act: 'use' }), d = P.hit('drop', bx + bw + 10, by, bw, bh, { act: 'drop' }); drawButton(g, bx, by, bw, bh, !can || held ? 'off' : u ? 'hot' : ''); const say = held ? 'In hand' : word; write(g, say, bx + bw / 2, by + bh / 2 + 6, Math.min(12, 12 * (bw - 14) / widthOf(say, 12)), { align: 'center', colour: !can || held ? INK.dim : INK.hot }); drawButton(g, bx + bw + 10, by, bw, bh, d ? 'hot' : ''); write(g, 'Drop', bx + bw * 1.5 + 10, by + bh / 2 + 6, 12, { align: 'center', colour: INK.hot });
  }
  function detail(g, P, x, y, w, h) {
    const q = A.inv.slots[chosen], list = [], T = tall; if (!T) drawFrame(g, x, y, w, h, { cut: [10, 22, 22, 10], steps: { top: [[-150, -60, 6]], right: [[90, 210, 6]], bottom: [[20, 110, 6]] }, lit: ['right0', 'top0'] }); if (A.gear) T ? gear(g, P, P.w - 24, 20, 10, A.touch ? 58 : 48, A.touch ? 54 : 40) : gear(g, P, x + w - 30, y + 28, 10, 44, 40); if (!q) { write(g, 'Nothing chosen', x + 20, y + 40, 13, { colour: INK.dim }); return list; }
    const I = ITEMS[q.id], cx = T ? x + 58 : x + w / 2, cy = T ? y + 88 : y + 176, R = T ? 46 : 78, tx = T ? x + 122 : x + 20, name = T ? Math.min(15, 15 * (w - 128) / widthOf(I.name, 15)) : Math.min(18, 18 * (w - 40) / widthOf(I.name, 18)); write(g, I.name, tx, y + (T ? 24 : 40), name, { colour: INK.hot, weight: 1.05 }); write(g, q.n > 1 ? q.n + ' of them, ' + lbs(q.n * I.lb) + ' lb' : lbs(I.lb) + ' lb', tx, y + (T ? 42 : 62), T ? 9.5 : 11, { colour: INK.soft });
    // the ring of light it turns over
    pool(g, cx, cy, R);
    list.push({ key: 'big', id: q.id, x: cx, y: cy, z: R * 0.4, size: R * 1.75, hot: true, lively: 0.6 }); wrap(I.does, T ? 10 : 11.5, T ? w - 126 : w - 40).forEach((t, i) => write(g, t, tx, y + (T ? 64 + i * 16 : 288 + i * 19), T ? 10 : 11.5, { colour: INK.text }));
    const bx = T ? x + 14 : tx, bw = T ? (w - 40) / 2 : (w - 50) / 2, bh = A.touch ? (T ? 48 : 52) : 34, by = T ? y + 152 - (bh > 34 ? 4 : 0) : y + h - 22 - bh; deeds(g, P, q, bx, by, bw, bh); return list;
  }
  function all(g, P) {
    const w = P.w, list = []; drawFrame(g, 0, 0, w, P.h, { cut: [0, 16, 16, 16], steps: { right: [[80, 190, 5]], bottom: [[120, -120, 6]], left: [[260, 360, 5]] }, lit: ['right0', 'bottom0'] }); tabs(g, P, 0, 0);
    list.push(...person(g, P, 0, 40, 176, 200)); g.beginPath(); g.moveTo(184, 30); g.lineTo(184, 232); g.lineTo(174, 242); g.lineTo(18, 242); g.save(); g.globalAlpha = 0.4; glow(g, 0.9, INK.dim, 0.4); g.restore(); list.push(...detail(g, P, 176, 36, w - 184, 200));
    grid(g, P, list, 14, 258, w, 6, 62); heft(g, 18, 420, w - 36, A.inv); row(g, P, list, 18, 478, 58); vitals(g, 18, 566, w - 30, A.vital, true); P.items(list);
  }
  // ON A PHONE ON ITS SIDE: you, what you carry, and the thing chosen, side by side on the one page
  function across(g, P) {
    const { w, h } = P, q = packLow(low, A.inv.slots.length), list = []; drawFrame(g, 0, 0, w, h, { cut: [0, 14, 14, 14], steps: { bottom: [[110, -110, 6]] }, lit: ['bottom0'], film: 0.72 }); const end = lowTabs(g, P, low, TABS.map(([id, t]) => [id, t, { tab: id.slice(4) }]), TABS[0][0], { shut: { shut: true }, gear: A.gear }); if (A.gear) gear(g, P, end - 25, -low.top / 2, 12, 50, low.top);
    g.save(); g.globalAlpha = 0.4; g.beginPath(); for (const x of [q.L + 2, q.right - 2]) { g.moveTo(x, 18); g.lineTo(x, h - 24); } glow(g, 0.9, INK.dim, 0.4); g.restore();
    // you: the figure on its ring, what is worn and what is in the hand beside it, health, drink and food at the foot
    const fx = Math.min(66, q.L * 0.36), fy = h - 92, rx = q.L - 10, S = 54, id = A.people.inHand || A.people.inLeft; g.save(); for (const [r, a] of [[50, 0.9], [40, 0.5], [27, 0.3]]) { g.globalAlpha = a; g.beginPath(); g.ellipse(fx, fy, r, r * 0.22, 0, 0, 7); glow(g, a > 0.8 ? 1.5 : 0.9, INK.line, 1); } g.restore();
    const right = (t, y, colour) => write(g, t, rx, y, SMALL, { align: 'right', colour }); right('Wearing', 26, INK.soft); right(A.wearing?.() || 'Field clothes', 43, INK.text); right('In hand', 96, INK.soft); drawSlot(g, rx - S, 104, S, id ? 'on' : 'empty'); if (id) list.push({ key: 'hand', id, x: rx - S / 2, y: 104 + S * 0.47, size: S * 0.86, hot: true }); right(id ? ITEMS[id].name : 'Nothing', 176, id ? INK.text : INK.soft); vitalsLow(g, 16, h - 46, q.L - 26);
    // the slots, how heavy they are together, the tools
    slots(g, P, list, 'inv', A.inv, q.x, q.grid, q.cols, q.S, 5, { chosen, least: SMALL }); heft(g, q.x, q.heft, q.W, A.inv); write(g, 'Tools', q.x + q.W, q.heft, SMALL, { align: 'right', colour: INK.soft }); { const n = A.row().length; toolRow(g, P, list, q.x, q.row, n > 5 ? Math.floor(5 * (q.T + 6) / n) - 6 : q.T, A, SMALL); }
    // the thing chosen
    const it = A.inv.slots[chosen], x = q.right + 12, W = w - x - 14, bh = 48, by = h - 16 - bh; if (!it) { write(g, 'Nothing chosen', x, 36, 13, { colour: INK.dim }); P.items(near(list)); return; }
    const I = ITEMS[it.id], name = Math.min(17, 17 * W / widthOf(I.name, 17)), does = wrap(I.does, 11, W), foot = by - 12 - (does.length - 1) * 17, R = Math.max(26, Math.min(62, (foot - 22 - 58) / 2.05)), cy = 58 + R; write(g, I.name, x, 34, name, { colour: INK.hot, weight: 1.05 }); write(g, it.n > 1 ? it.n + ' of them, ' + lbs(it.n * I.lb) + ' lb' : lbs(I.lb) + ' lb', x, 53, SMALL, { colour: INK.soft }); pool(g, x + W / 2, cy, R); list.push({ key: 'big', id: it.id, x: x + W / 2 - R * 0.06, y: cy, z: R * 0.18, size: R * 1.6, hot: true, lively: 0.6 }); does.forEach((t, i) => write(g, t, x, foot + i * 17, 11, { colour: INK.text })); deeds(g, P, it, x, by, (W - 10) / 2, bh); P.items(near(list));
  }
  function click(r) {
    if (r.shut) { own.show(false); return; } if (r.tab) { A.go(r.tab); return; } if (r.key === 'inv') { chosen = r.slot; pickOne(); dirty(); return; } if (r.tool) { A.pick(r.tool); dirty(); return; }
    const q = A.inv.slots[chosen]; if (!q) return; const I = ITEMS[q.id];
    if (r.act === 'use') { if (I.use === 'hold') A.pick(q.id); else if (I.use === 'wear') A.wear?.(q.id); else { const gives = A.gives?.[q.id] ?? I.gives; if (I.use === 'food') { const n = Math.min(q.n, Math.ceil((99.5 - A.vital.food) / gives), 5); if (!(n > 0)) return; take(A.inv, chosen, n); A.vital.food = Math.min(100, A.vital.food + n * gives); } else if (I.use === 'drink') A.vital.drink = Math.min(100, A.vital.drink + gives); } }
    if (r.act === 'drop') { const t = take(A.inv, chosen); if (count(A.inv, t.id) === 0 && A.people.inHand === t.id) A.pick(null); A.drop(t.id, t.n); pickOne(); } A.changed(); dirty();
  }
  // (what is worn, a page's own to say: A.wearing() the words, A.worn a Set of ids, A.wear(id) on or off; the figure may be another from one picture to the next)
  const dressed = () => { figure?.removeFromParent(); figure = A.people.figure(); figure.userData.first.renderOrder = 41; figure.userData.body.renderOrder = 42; (tall || low ? mid : body).group.add(figure); placeFigure(); dirty(); };
  const F = new THREE.Vector3(), Q = new THREE.Quaternion(), W = new THREE.Vector3(); let fresh = true;
  const own = { root, panels: [body, mid, side], layout, click, dirty, choose: (id) => { const i = A.inv.slots.findIndex((q) => q && q.id === id); if (i >= 0) { chosen = i; pickOne(); dirty(); } }, get open() { return mid.want > 0; },
    show(on) { if (on) { pickOne(); fresh = !root.visible; root.visible = true; if (figure !== A.people.figure()) { figure?.removeFromParent(); figure = A.people.figure(); figure.userData.first.renderOrder = 41; figure.userData.body.renderOrder = 42; (tall || low ? mid : body).group.add(figure); placeFigure(); } dirty(); } mid.show(on); if (!(tall || low) || !on) { body.show(on); side.show(on); } },
    update(dt, camera) {
      if (!root.visible) return; if (figure !== A.people.figure()) dressed(); if (!mid.group.visible && mid.want === 0) { root.visible = false; cones[0].set(W, mid); return; }
      // (held up before the eyes, following a little late, as a thing in the air does)
      const D = 1.15, w = tall ? mid.w + 20 : 250 + 372 + 262 + 40, s1 = fit(camera, D, w, tall ? mid.h + 40 : 480, ...(A.share || (tall ? [0.93, 0.8] : [0.8, 0.74]))); camera.getWorldDirection(F); W.copy(camera.position).addScaledVector(F, D); W.y += 0.006 * A.drift * Math.sin(A.t * 1.3) - (tall ? 0.0 : 0.012); let s = s1; if (low) { W.y += 0.012 - 0.003 * A.drift * Math.sin(A.t * 1.3); s = hang(W, camera, D, low, A.H); } const k = fresh ? 1 : 1 - Math.exp(-dt * 13); root.position.lerp(W, k); Q.copy(camera.quaternion); root.quaternion.slerp(Q, k); root.scale.setScalar(s); fresh = false;
      for (const p of [body, mid, side]) p.group.scale.setScalar(1); if (!tall) { const a = 0.36; body.group.rotation.y = a; body.group.position.set(-(372 / 2 + 14 + Math.cos(a) * 125), 0, Math.sin(a) * 125); side.group.rotation.y = -a; side.group.position.set(372 / 2 + 14 + Math.cos(a) * 131, 0, Math.sin(a) * 131); }
      if (figure) { figure.rotation.y = 0.35 * Math.sin(A.t * 0.5); const P = tall || low ? mid : body; figure.userData.u.uOpen.value = P.open; figure.visible = P.open > 0.3; }
      for (const p of [body, mid, side]) p.update(dt); root.updateMatrixWorld(true); cones[0].set(A.wristAt(F), mid, 0.012);
    } };
  return own;
}
// (through your own eyes there is no wrist to be seen: the light comes from low on the left, where it would be)
export const ownWrist = (camera, v) => v.set(-0.28, -0.42, -0.6).applyQuaternion(camera.quaternion).add(camera.position);
// the row of tools, 1 to 5, the numbers over the slots
export function toolRow(g, P, list, x, y, S, A, z = 9) { A.row().forEach((id, i) => { const sx = x + i * (S + 6), hot = id && P.hit('tool:' + i, sx, y, S, S, { tool: id }), on = id && (A.people.inHand === id || A.people.inLeft === id); drawSlot(g, sx, y, S, !id ? 'empty' : hot ? 'hot' : on ? 'on' : 'full'); write(g, String(i + 1), sx + S - 4, y - 6, z, { align: 'right', colour: on ? INK.hot : INK.soft }); if (id) list.push({ key: 'tool' + i, id, x: sx + S / 2, y: y + S * 0.47, size: S * 0.84, hot: hot || on }); }); }
