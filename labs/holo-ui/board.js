// THE ICON BOARD: all ten things side by side, each a wireframe at rest. Point at one and it answers as it does in a slot.
import { Panel } from './holo.js?v=10';
import { drawFrame, drawSlot, INK } from './frame.js?v=1';
import { write } from './type.js?v=4';
import { TEN, ITEMS } from './logic.js?v=9';

export function makeBoard({ depth = false, order = 60 } = {}) {
  const S = 84, GAP = 6, P = new Panel({ w: 10, h: 10, draw, depth, order }); let held = null;                                  // (held: the thing lit without a pointer, or '*' for all ten, for pictures)
  const boxW = 5 * S + 4 * GAP + 36, boxH = 2 * S + GAP + 36;
  function draw(g) {
    const list = [], name = P.hot || held;
    drawFrame(g, 0, 0, boxW, boxH, { cut: [18, 10, 18, 10], steps: { top: [[-150, -24, 6]], bottom: [[60, 190, 6]], left: [[60, 130, 4]] }, lit: ['top0', 'bottom0'], film: 0.72 });
    TEN.forEach((id, j) => { const sx = 18 + (j % 5) * (S + GAP), sy = 18 + Math.floor(j / 5) * (S + GAP), hot = held === '*' || name === id; P.hit(id, sx, sy, S, S, { tip: ITEMS[id].name }); drawSlot(g, sx, sy, S, hot ? 'hot' : 'full'); list.push({ key: id, id, x: sx + S / 2, y: sy + S / 2 - 2, size: S * 0.86, hot }); });
    write(g, held === '*' ? 'Under the pointer' : name && ITEMS[name] ? ITEMS[name].name : 'Point at a thing', P.w / 2, P.h - 2, 13, { align: 'center', colour: name ? INK.hot : INK.soft });
    P.items(list);
  }
  P.size(boxW, boxH + 34); P.dirty = true;
  return { P, hold: (id) => { held = id; P.dirty = true; } };
}
