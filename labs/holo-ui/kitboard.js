// THE THREE RECIPES SIDE BY SIDE (recipes.js SETS): the parts of each first tool as they are picked up, and what they become. A picture of the choice, as
// board.js is of the ten things: ?board=make, or the Making window.
import { Panel } from './holo.js?v=10';
import { drawFrame, drawSlot, glow, INK } from './frame.js?v=1';
import { write } from './type.js?v=4';
import { ITEMS } from './logic.js?v=9';
import { SETS, units, some } from './recipes.js?v=7';
import './things.js?v=14';

const S = 92, G = 10, ROW = 176, W = 900;
export function makeKitBoard({ depth = false, order = 80 } = {}) {
  const P = new Panel({ w: W, h: 3 * ROW + 34, depth, order, draw });
  function draw(g) {
    const list = []; drawFrame(g, 0, 0, P.w, P.h, { cut: 22, steps: { top: [[60, 300, 7]], right: [[90, 230, 6]], bottom: [[-340, -60, 7]] }, lit: ['top0', 'right0', 'bottom0'] });
    Object.entries(SETS).forEach(([k, s], r) => {
      const y = 26 + r * ROW; write(g, k, 26, y + 22, 26, { colour: '#ffffff', weight: 1.2 }); write(g, s.name, 66, y + 20, 15, { colour: INK.hot });
      // (A is made in two goes, one after the other)
      let x = 66; const go = (id) => { const U = units(s.of[id]); U.forEach((u, i) => { drawSlot(g, x, y + 36, S, 'full'); list.push({ key: r + id + i, id: u, x: x + S / 2, y: y + 36 + S * 0.48, size: S * 0.88, hot: true }); write(g, some(1, u).slice(2), x + S / 2, y + 36 + S + 17, 10, { align: 'center', colour: INK.soft }); x += S + G; });
        g.beginPath(); g.moveTo(x + 2, y + 36 + S / 2 - 12); g.lineTo(x + 14, y + 36 + S / 2); g.lineTo(x + 2, y + 36 + S / 2 + 12); glow(g, 2, '#cfeeff', 1); x += 26; const B = S * 1.18; drawSlot(g, x, y + 36 - S * 0.09, B, 'on'); list.push({ key: r + id, id, x: x + B / 2, y: y + 36 - S * 0.09 + B * 0.48, size: B * 0.9, hot: true }); write(g, ITEMS[id].name, x + B / 2, y + 36 + S + 27, 11, { align: 'center', colour: INK.hot }); x += B + 26; };
      go(s.first); if (k === 'A') { x += 6; const U = units(s.of.vineaxe).slice(1), z = 58; write(g, 'later', x, y + 52, 11, { colour: INK.soft }); U.forEach((u, i) => { drawSlot(g, x, y + 62, z, 'full'); list.push({ key: 'l' + i, id: u, x: x + z / 2, y: y + 62 + z * 0.48, size: z * 0.88, hot: true }); x += z + 6; }); g.beginPath(); g.moveTo(x + 2, y + 82); g.lineTo(x + 11, y + 91); g.lineTo(x + 2, y + 100); glow(g, 1.6, '#cfeeff', 1); x += 20; drawSlot(g, x, y + 52, 78, 'on'); list.push({ key: 'lx', id: 'vineaxe', x: x + 39, y: y + 52 + 37, size: 70, hot: true }); }
    }); P.items(list);
  }
  return { P };
}
