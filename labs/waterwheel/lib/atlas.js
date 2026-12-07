// THE ATLAS'S LAYOUT: where each painted picture sits on the one 1024 x 1024 sheet the wheel and its stand share
// (one material for both). Plain numbers, so the geometry can be built (and tested) without painting anything; paint.js
// paints the sheet to this layout.
//   px: [x, y, w, h] on the canvas (y down);  uv: [u0, v0, u1, v1] for three.js (v up, the canvas flipped on upload)
//   len, wid: how many metres of wood (or stone) the whole slot stands for, along and across
export const SIZE = 1024;
const slot = (x, y, w, h, len, wid, inset = 3) => ({
  px: [x, y, w, h], len, wid,
  uv: [(x + inset) / SIZE, 1 - (y + h - inset) / SIZE, (x + w - inset) / SIZE, 1 - (y + inset) / SIZE],
});

// boards: two columns of eight rows, 512 x 64 each (Mathwood's windmill boards, painted by its wood.js)
//   0..7 sawn boards (pine, a little varied), 8..11 heavy timbers (darker oak), 12..15 rough split planks (greyer, rougher)
export const BOARDS = [];
for (let i = 0; i < 16; i++) BOARDS.push(slot((i % 2) * 512, Math.floor(i / 2) * 64, 512, 64, 2.6, 0.32));
export const BOARD_SETS = { sawn: [0, 1, 2, 3, 4, 5, 6, 7], timber: [8, 9, 10, 11], rough: [12, 13, 14, 15] };
// the board tints [r, g, b] for each slot
export const BOARD_TINTS = [
  [168, 124, 80], [160, 118, 76], [174, 132, 88], [156, 112, 72], [166, 126, 84], [150, 110, 74], [170, 128, 82], [162, 120, 78],
  [128, 92, 60], [120, 86, 56], [134, 98, 64], [124, 90, 60],
  [140, 118, 92], [132, 112, 88], [146, 122, 96], [128, 106, 84],
];
// end grain (rings), 128 x 128, standing for 0.5 m across
export const ENDS = [0, 1, 2, 3].map((i) => slot(i * 128, 512, 128, 128, 0.5, 0.5, 4));
export const IRON = slot(512, 512, 128, 128, 0.4, 0.4, 6);
export const ROPE = slot(640, 512, 128, 128, 0.3, 0.3, 6);      // the twist runs along u
export const BARK = slot(768, 512, 256, 128, 1.6, 0.8, 4);       // furrows along u (along the pole)
export const STONE = slot(0, 640, 512, 384, 3.2, 2.4, 4);        // laid courses: u across the wall, v up it
export const MUD = slot(512, 640, 256, 192, 1, 1, 6);            // not used by the wheel: the lab's bank
