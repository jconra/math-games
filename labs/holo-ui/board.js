// THE ICON BOARD: the same ten things in the three looks, side by side, to pick between (items.js setLook). Point at one and
// all three of it answer at once, each its own way.
import { Panel } from './holo.js?v=1';
import { drawFrame, drawSlot, INK } from './frame.js?v=1';
import { write } from './type.js?v=1';
import { TEN, ITEMS } from './logic.js?v=1';

export const LOOKS = { A: ['A', 'Wave of texture'], B: ['B', 'One spin round'], C: ['C', 'Spin with the wave'] };
export function makeBoard({ depth = false, order = 60 } = {}) {
  const S = 84, GAP = 6, P = new Panel({ w: 10, h: 10, draw, depth, order }); let tall = false, held = null;                    // (held: the thing lit without a pointer, or '*' for all ten, for pictures)
  const boxW = 5 * S + 4 * GAP + 36, boxH = 2 * S + GAP + 74;
  function layout(isTall) { tall = isTall; if (tall) P.size(boxW, 3 * boxH + 2 * 22); else P.size(3 * boxW + 2 * 26, boxH + 34); P.dirty = true; }
  function draw(g) {
    const list = [], name = P.hot ? P.hot.split(':')[1] : held;
    Object.entries(LOOKS).forEach(([k, [letter, label]], i) => {
      const x = tall ? 0 : i * (boxW + 26), y = tall ? i * (boxH + 22) : 0;
      drawFrame(g, x, y, boxW, boxH, { cut: [18, 10, 18, 10], steps: { top: [[-150, -24, 6]], bottom: [[60, 190, 6]], left: [[60, 130, 4]] }, lit: ['top0', 'bottom0'], film: 0.72 });
      write(g, letter, x + 20, y + 33, 18, { colour: INK.hot, weight: 1.15 }); write(g, label, x + 48, y + 32, 13, { colour: INK.soft });
      TEN.forEach((id, j) => { const sx = x + 18 + (j % 5) * (S + GAP), sy = y + 48 + Math.floor(j / 5) * (S + GAP), hot = held === '*' || name === id; P.hit(k + ':' + id, sx, sy, S, S, { tip: ITEMS[id].name }); drawSlot(g, sx, sy, S, hot ? 'hot' : 'full'); list.push({ key: k + id, id, x: sx + S / 2, y: sy + S / 2 - 2, size: S * 0.86, hot, look: k }); });
    });
    write(g, held === '*' ? 'Under the pointer' : name ? ITEMS[name].name : 'Point at a thing', P.w / 2, tall ? P.h + 22 : P.h - 2, 13, { align: 'center', colour: name ? INK.hot : INK.soft });
    P.items(list);
  }
  layout(false);
  return { P, layout, hold: (id) => { held = id; P.dirty = true; } };
}
