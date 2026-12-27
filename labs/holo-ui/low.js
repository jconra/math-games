// THE PACK'S PAGES ON A PHONE ON ITS SIDE. The pages of the pack (what you carry, Make, your animals, the eggs, the settings) stand before your eyes as large as a wide window lets them; on a low screen that was
// two thirds of their size: words 6 to 8 points high, tabs of 16. There each has a shape of its own, as wide as the screen and as high, and this says how large it is, how it hangs and what its tabs are.
//   lowOf(W, H) -> null on every other screen (the page is as it ever was), or { k, w, h, top, lift }      k: screen points to one of the page's; w, h: its size in its own; top: how high its tabs stand over it; lift: Panel.size's third, the room they need there
//                 (with { top: 0, high } a page that has no tabs and may be so high; with { w, h } one of a fixed size)
//   hang(at, camera, d, Z, H) -> its scale, `d` metres before the eyes; `at` (its middle) is moved so that page and tabs together are in the middle
//   lowTabs(g, P, Z, [[id, word, what a press gives], ...], on, { shut, gear })      the tabs, each for a thumb, and at the end the gear and an x, for beside such a page there is no room to tap it away
//   lowButton(g, P, id, words, x, y, w, h, what a press gives)
//   packLow(Z, slots, tools)      where the three parts of what you carry lie
//   tabRow(words, room) -> [{ x, w, text }]      the tabs of a page on every OTHER screen: each as wide as its word and some air; where the page is not that wide for all of them they sit closer, so that the last one is whole, before the cut corner
// No word on such a page is under SMALL (tests/low.test.mjs): 9 points on any phone. What is pressed is THUMB at least: 44.
import { drawButton, glow, INK } from './frame.js?v=1';
import { write, widthOf, wrap } from './type.js?v=3';

export const TAB = 46, HIGH = 318, LEAST = 286 /* (a page with the browser's own bar over it is lower, and its parts closer, before they are smaller) */, SMALL = 10.5, THUMB = 46, EDGE = 8 /* (how far the lit bar at its foot hangs under it) */;
export function lowOf(W, H, { w = 0, h = 0, top = TAB, high = HIGH } = {}) {
  if (H >= 560 || W <= H) return null; if (!h) h = Math.max(LEAST, Math.min(high, Math.floor(H * 0.97 / 0.958) - top - EDGE)); const k = Math.min(1.3, H * 0.97 / (h + top + EDGE)); if (w) return { k: Math.min(k, W * 0.97 / w), w, h, top, lift: 0 };
  const wide = Math.max(640, Math.min(920, Math.floor(W * 0.97 / k))); return { k: Math.min(k, W * 0.97 / wide), w: wide, h, top, lift: Math.max(0, top - 24) };
}
let U = null;
export function hang(at, camera, d, Z, H) { U ||= at.clone(); const s = 2 * d * Math.tan(camera.fov * Math.PI / 360) * Z.k / H; at.addScaledVector(U.set(0, 1, 0).applyQuaternion(camera.quaternion), (EDGE - Z.top) / 2 * s); return s; }

// words in so much room: as large as they go on one line or two, three if it must be; a long word that has no room is broken in even pieces. Never under SMALL but for the last words that would else be lost (10)
export function lowWords(t, room) {
  if (t.includes('\n')) return { size: 12, lines: t.split('\n') }; if (widthOf(t, 12) <= room) return { size: 12, lines: [t] };
  const broken = (q, s) => { for (let n = 1; n < 5; n++) { const m = Math.ceil(q.length / n), L = Array.from({ length: n }, (_, i) => q.slice(i * m, (i + 1) * m) + (i < n - 1 ? '-' : '')); if (L.every((p) => widthOf(p, s) <= room)) return L; } return [q]; };
  for (const [most, least, whole] of [[2, SMALL, true], [3, SMALL, true], [2, SMALL, false], [3, SMALL, false], [3, 10, false]]) for (const size of [12, 11.5, 11, SMALL, 10]) { if (size < least) break; const L = t.split(' ').map((q) => broken(q, size)); if (whole && L.some((q) => q.length > 1)) continue; const lines = wrap(L.flat().join(' '), size, room); if (lines.length <= most && lines.every((q) => widthOf(q, size) <= room)) return { size, lines }; }
  return { size: 10, lines: wrap(t, 10, room).slice(0, 3) };
}
// the things on such a page stand close before it: it is wide, and at its sides what stands out of it is seen beside its slot
export const near = (list) => { for (const q of list) q.z ??= q.size * 0.1; return list; };
// a button on such a page: its words on two lines where one line of them would be small
export function lowButton(g, P, id, t, x, y, w, h, o = {}) {
  const hot = !o.dull && P.hit(id, x, y, w, h, o); drawButton(g, x, y, w, h, o.dull ? 'off' : hot ? 'hot' : o.on ? 'on' : ''); const { size, lines } = lowWords(String(t), w - 10), step = lines.length > 2 ? 14 : 17;
  lines.forEach((q, i) => write(g, q, x + w / 2, y + h / 2 + 5 + (i - (lines.length - 1) / 2) * step, size, { align: 'center', colour: o.dull ? INK.dim : o.on ? '#ffffff' : INK.hot, weight: o.on ? 1.35 : 1 })); if (o.on) { g.fillStyle = '#ffffff'; g.fillRect(x + 12, y + h - 4, w - 24, 2); }
}

const path = (g, pts, shut = true) => { g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(...p) : g.moveTo(...p))); if (shut) g.closePath(); };
export function lowTabs(g, P, Z, list, on, { shut = null, gear = null } = {}) {
  const ends = (shut ? 54 : 0) + (gear ? 50 : 0), gap = 6, long = list.map(([, t]) => widthOf(t, 13)), pad = Math.min(34, (Z.w - ends - 8 - gap * (list.length - 1) - long.reduce((a, b) => a + b, 0)) / list.length), y = -Z.top, h = Z.top; let x = 0;
  list.forEach(([id, t, give], i) => { const w = long[i] + pad, now = id === on, hot = !now && P.hit(id, x, y, w, h, give), a = [[x, y + h], [x, y + 9], [x + 9, y], [x + w - 13, y], [x + w, y + 13], [x + w, y + h]]; path(g, a); g.fillStyle = now ? 'rgba(38, 120, 185, 0.62)' : hot ? 'rgba(28, 92, 150, 0.6)' : 'rgba(5, 26, 52, 0.5)'; g.fill(); path(g, a, false); g.save(); if (!now) g.globalAlpha *= 0.55; glow(g, now ? 1.6 : 1, INK.line, now ? 1 : 0.5); g.restore(); write(g, t, x + w / 2 - 1, y + h / 2 + 5, 13, { align: 'center', colour: now || hot ? INK.hot : INK.soft }); x += w + gap; });
  if (shut) { const hot = P.hit('shut', Z.w - 54, y, 54, h, shut), cx = Z.w - 25, cy = y + h / 2; g.beginPath(); g.moveTo(cx - 8, cy - 8); g.lineTo(cx + 8, cy + 8); g.moveTo(cx + 8, cy - 8); g.lineTo(cx - 8, cy + 8); glow(g, 1.9, hot ? '#ffffff' : INK.hot, 0.9); }
  return Z.w - ends;                     // (where the gear begins, if the page has one: it draws it)
}
// (how far over such a tab a thumb may come down and still have pressed it: there is nothing over them, and beside the page a tap shuts it)
export const overTab = (A) => (A.touch ? 22 : 0);
export function tabRow(words, room = Infinity) {
  const long = words.map((t) => widthOf(t, 12)), air = Math.max(16, Math.min(32, (room - 28 - long.reduce((a, b) => a + b, 0)) / words.length)); let x = 0;
  return long.map((l) => { const q = { x, w: l + air + 14, text: x + 14 - (32 - air) * 0.35 }; x += l + air; return q; });
}
// what you carry: you on the left, L wide; the slots, their weight and the tools in the middle, M; the thing chosen on the right, R. Two rows of six slots, or three of four where six would be under a thumb
export function packLow({ w, h }, slots = 12, tools = 5) {
  const L = Math.max(180, Math.round(w * 0.235)), R = Math.round(w * 0.275), x = L + 14, W = w - L - R - 28, cols = (W - 25) / 6 >= THUMB ? 6 : 4, rows = Math.ceil(slots / cols), T = Math.floor(Math.min(cols === 6 ? 60 : 50, (W - 6 * (tools - 1)) / tools)), S = Math.floor(Math.min(62, (W - 5 * (cols - 1)) / cols, (h - 96 - T - 5 * (rows - 1)) / rows)), air = Math.min(12, (h - 96 - T - rows * S - 5 * (rows - 1)) / 3);
  const grid = 14 + air, heft = grid + rows * S + 5 * (rows - 1) + 26 + air * 0.5, row = heft + 42 + air; return { L, R, x, W, cols, rows, S, T, grid, heft, row, right: w - R };
}
