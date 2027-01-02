// Where a building may go, in words and on the grid: plain sums for placing.js, no page needed. reason(why): what the sign says of isle.build.can's reasons, the first of them.
import { widthOf, wrap } from '../../labs/holo-ui/type.js?v=4';
import { cells } from './batch.js?v=13';

export const WHY = { water: 'Too deep here', cliff: 'Too steep here', tree: 'A tree is in the way', boulder: 'A boulder is in the way', bush: 'A bush is in the way', fence: 'The fence is in the way', building: 'Too close to the next one', lab: 'Too close to the lab', edge: 'Too far out' };
export const reason = (why) => { const w = why[0]; return !w ? '' : w.say || WHY[w] || 'It cannot stand here'; };
// the middle of a footprint so that its edges lie on whole metres
export function snapped(w, d, turn, [x, z]) { const [a, b] = Math.round(turn) % 2 ? [d, w] : [w, d], on = (v, s) => (Math.round(s) % 2 ? Math.floor(v) + 0.5 : Math.round(v)); return [on(x, a), on(z, b)]; }
// a building's name under its figure, in so much room: whole, on one line or two, never under NAME high on the screen (names that touch, or that are smaller, cannot be read)
export const NAME = 9;
// (large: as much larger as it may be where there is room)
export const nameOn = (name, room, large = NAME) => { const size = Math.max(NAME, Math.min(large, large * (room - 0.5) / Math.max(1, widthOf(name, large)))); return { lines: wrap(name, size, room).slice(0, 2), size }; };
// THE BUILD PAGE'S SHAPE on a screen of W by H: counts: how many things are in each of its sections (way.js); deep: the longest list of what one takes, in lines. A section is a bar with its name; the open one
// has its things under it, two beside each other and large (the game's maker: "the items in this build menu are very tiny. I kind of wish there were just 2 columns"), three on a phone. Nothing is ever shrunk: where
// the bars and the things do not both fit (`one`) the open section has the page to itself, its bar leads back to the others, and on a phone what the picked one takes is said in BRIEF: side by side.
//   -> { low, small, one, brief, w, cols, cell, high (of a row), pic, top, bar (its height), step (bar to bar), bars (beside each other, all shut), needs, line, bn (buttons in a row), bh, foot, gap, h(rows) the page's height with so many rows open }
export const TABS = 28, FOOT = 0.46;
export function pageOf(W, H, counts, deep) {
  const low = W < 700 && H > W, small = low || H < 560, top = small ? 10 : 30, line = 19, needs = small ? 32 : 31 + line * deep, gap = small ? 12 : 26, bh = small ? 38 : 34, cols = small ? 3 : 2, bar = small ? 34 : 28, step = bar + 5;
  const w = Math.floor(low ? Math.min(420, W - 24) : small ? Math.min(430, W * (W < 760 ? 0.55 : 0.45)) : 300), bn = w >= 320 || low ? 4 : 2, foot = 24 + (bn === 4 ? bh : 2 * bh + 6) + 14, room = low ? H * FOOT : H - TABS - 22, free = room - top - needs - foot - 6, rows = Math.max(1, ...counts.map((n) => Math.ceil(n / cols)));
  const each = (free - counts.length * step) / rows, one = small || each < 84, high = Math.floor(Math.min(small ? 96 : 116, one ? (free - step) / rows : each)), bars = small ? 2 : 1, whole = top + needs + foot + 6;
  return { low, small, one, brief: small, w, cols, cell: (w - 28) / cols, high, pic: Math.min(high - 24, 90), top, bar, step, bars, needs, line, bn, bh, foot, gap, h: (n) => Math.ceil(whole + (one ? Math.max(step + rows * high, Math.ceil(counts.length / bars) * step) : counts.length * step + n * high)) };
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
