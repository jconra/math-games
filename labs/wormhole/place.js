// PUTTING THINGS IN PLACE, for the shell (building.js) and every room (rooms/*.js): plain data, no three.js.
//   P(piece, x, z, turn, variant, { off: [right, up, out] })   a piece at x, z in the plan's metres, its back to wall `turn`
//   on(h, piece, x, z, turn, variant)                          the same, standing on a top h metres up (TABLE, BENCH, BOX)
export const GRID = { cell: 1, step: 1, deck: 0, deckH: 4 };
// (a place that is not on the half metre: the nearest one, and the rest as the piece's nudge, in its own turned frame)
export function P(piece, x, z, turn, variant, more) {
  const cx = Math.round(x * 2) / 2, cz = Math.round(z * 2) / 2, dx = x - cx, dz = z - cz, c = [1, 0, -1, 0][turn], s = [0, 1, 0, -1][turn], o = more?.off || [0, 0, 0];
  const off = [o[0] + dx * c - dz * s, o[1], o[2] + dx * s + dz * c].map((v) => +v.toFixed(4));
  return { piece, cell: [cx, cz], turn, ...(variant ? { variant } : {}), ...(more || {}), ...(off.some((v) => v) ? { off } : {}) };
}
export const N = 0, W = 1, S = 2, E = 3;               // the wall a thing has its back to (up the page, left, down, right)
// (a thing standing on a top `h` metres up: a table 0.76, a workbench 0.92, a small crate 0.6)
export const on = (h, piece, x, z, turn, variant) => P(piece, x, z, turn, variant, { off: [0, h, 0] }), TABLE = 0.76, BENCH = 0.92, BOX = 0.6;
export const KIT = { P, on, N, W, S, E, TABLE, BENCH, BOX };   // what every room's furnish() is given
