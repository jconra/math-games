// Where a building may go, in words and on the grid: plain sums for placing.js, no page needed. reason(why): what the sign says of isle.build.can's reasons, the first of them.
import { widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { cells } from './batch.js?v=10';

export const WHY = { water: 'Too deep here', cliff: 'Too steep here', tree: 'A tree is in the way', boulder: 'A boulder is in the way', bush: 'A bush is in the way', fence: 'The fence is in the way', building: 'Too close to the next one', lab: 'Too close to the lab', edge: 'Too far out' };
export const reason = (why) => { const w = why[0]; return !w ? '' : w.say || WHY[w] || 'It cannot stand here'; };
// the middle of a footprint so that its edges lie on whole metres
export function snapped(w, d, turn, [x, z]) { const [a, b] = turn % 2 ? [d, w] : [w, d], on = (v, s) => (Math.round(s) % 2 ? Math.floor(v) + 0.5 : Math.round(v)); return [on(x, a), on(z, b)]; }
// a building's name under its figure, in so much room: whole, on one line or two, never under NAME high on the screen (names that touch, or that are smaller, cannot be read)
export const NAME = 9;
export function nameOn(name, room) { return { lines: wrap(name, NAME, room).slice(0, 2), size: NAME }; }
// THE BUILD PAGE'S SHAPE on a screen of W by H for n kinds, the longest list of what one takes being `deep` lines. It is drawn as large as it is said here and never shrunk: where not all of them fit
// it has LEAVES, and the last place of a leaf turns to the next. On an upright phone it lies along the foot, at most FOOT of the height; else at the right edge, as many columns as it takes, three at least
// Where that leaves fewer than three rows of them, what the picked one takes is said in BRIEF: side by side, not under each other.
//   -> { low, small, brief, w, h, cols, rows, leaves, per (kinds on a leaf), cell, high (of a row), pic, top, needs, line, bn (buttons in a row), bh (their height), foot, gap (to the screen's edge) }
export const TABS = 28, FOOT = 0.46;
export function pageOf(W, H, n, deep, brief = false) {
  const low = W < 700 && H > W, small = low || H < 560, top = small ? 10 : 30, line = small ? 17 : 19, needs = brief ? 32 : 31 + line * deep, high = small ? 64 : 72, pic = small ? 40 : 44, gap = small ? 12 : 26, bh = small ? 38 : 34;
  const wide = low ? Math.min(420, W - 24) : Math.min(430, W * (W < 760 ? 0.55 : 0.45)), most = Math.max(low ? 2 : 3, Math.floor((wide - 28) / (low ? 76 : 80))), room = low ? H * FOOT : H - TABS - 22;
  let Z = null; for (let cols = low ? most : 3; cols <= most; cols++) {
    const w = low ? wide : 28 + Math.min(88, Math.floor((wide - 28) / cols)) * cols, bn = w >= 320 || low ? 4 : 2, foot = 24 + (bn === 4 ? bh : 2 * bh + 6) + 14, fit = Math.max(1, Math.floor((room - top - needs - foot) / high)), all = Math.ceil(n / cols), rows = Math.min(fit, all), per = all <= fit ? cols * rows : Math.max(1, cols * rows - 1);
    Z = { low, small, brief, w, h: top + rows * high + needs + foot, cols, rows, per, leaves: Math.max(1, Math.ceil(n / per)), cell: (w - 28) / cols, high, pic, top, needs, line, bn, bh, foot, gap }; if (Z.leaves === 1) break;
  } return small && !brief && Z.rows < 3 && Z.leaves > 1 ? pageOf(W, H, n, deep, true) : Z;
}
// THE CRATE'S PAGE'S SHAPE: two boxes of n slots with a name under each, side by side, or one over the other on an upright phone, and the buttons under them. On a phone at its full size, its slots as
// tall as the screen lets them be; on a large screen drawn k times as large, as wide as the pack's own page   -> { tall, small, k, w, h, cols, cell, pic, row, head, bw, bh (a box), gap, foot, btn }
export function crateOf(W, H, n = 12) {
  const tall = W < 700 && H > W, small = tall || H < 560, cols = 4, rows = Math.ceil(n / cols), head = 38, tail = 22, gap = tall ? 8 : 10, btn = 40, foot = btn + (tall ? 30 : 12), wide = Math.min(W * 0.98, tall ? 420 : 740), high = H * 0.96;
  const cell = small ? Math.floor(tall ? (wide - 20) / 4 : (wide - gap - 40) / 8) : 86, free = high - gap - foot - (tall ? 2 : 1) * (head + tail), row = small ? Math.max(66, Math.min(80, Math.floor(free / (tall ? 2 * rows : rows)))) : 80, pic = row - 26, bw = 20 + cols * cell, bh = head + rows * row + tail, w = tall ? bw : 2 * bw + gap, h = (tall ? 2 * bh + gap : bh) + gap + foot;
  return { tall, small, k: Math.min(small ? 1 : 1.6, W * (small ? 0.99 : W < 1000 ? 0.96 : 0.8) / w, high / h), w, h, cols, cell, pic, row, head, bw, bh, gap, foot, btn };
}
// A STATION'S PAGE'S SHAPE on a low screen, a phone on its side: two halves side by side before your eyes, n things that can be made, `deep` rows of what one takes, `says(room)` lines of words under the
// figures (two lines have their place in any case, for a mouse that points at another thing). Null on any other screen: there the page stands beside you as station.js lays it   -> { k, w, h, col (a half), head, cells, u (a figure), lines, btn }
export function stationOf(W, H, n, deep, says) {
  if (H >= 560 || W <= H) return null; const w = Math.min(738, Math.floor(W * 0.97)), col = (w - 66) / 2, head = 48, btn = 42, C = cells(n, col, 54), text = Math.max(2, says(col)), most = H * 0.97, tail = (u) => 26 + u + 8 + text * 17 + 12, over = head + C.rows * (C.s + 10), u = Math.max(34, Math.min(48, most - over - tail(0), (col - 52 - 34 * deep) / (deep + 1)));
  const h = Math.ceil(Math.max(over + tail(u), head + 40 + (deep - 1) * 21 + 24 + 60 + btn + 18)); return { k: Math.min(1.25, most / h, W * 0.97 / w), w, h, col, head, cells: C, u, lines: text, btn };
}
