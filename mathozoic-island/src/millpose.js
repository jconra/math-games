// WHERE THE SAWMILL'S LOG IS at a moment of its cutting, as plain sums (sawmill.js draws it; tests/sawmill.test.mjs). It follows from the seconds alone that the log has been at the saw: with no power
// the seconds stand still and so does everything, and a game opened again goes on where it was.
//   pose(t, secs) -> { i, x, load, board, slab, set, cuts }
//     i      the cut it is at: 0, 1, 2 (three boards from a log)           x      the log's middle along the bed: the blade stands at 0
//     load   0 to 1 on its way from the pile onto the carriage             cuts   the blade is in the wood now
//     board  0 to 1 the board just cut falling onto the stack, or null     slab   0 to 1 what is left at the end dropping off behind, or null
//     set    0 to 1 on the way back: the log is moved over by the next board
//   down(a, b)   how many down-strokes begin between two turns of the wheel (radians): the sound is asked for on these
export const CUTS = 3, LONG = 1.2, FAR = 0.72;          // (the log's length; how far to each side of the blade its middle goes)
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), ON = 0.26, OFF = 0.74;          // (of a cut's time: the first is on the carriage at ON; every one is through at OFF)
export function pose(t, secs) {
  const p = clamp(t / secs, 0, 0.999999) * CUTS, i = Math.floor(p), f = p - i, from = i ? 0 : ON, k = clamp((f - from) / (OFF - from)), back = clamp((f - OFF) / (1 - OFF)), last = i === CUTS - 1;
  const x = f < OFF ? -FAR + 2 * FAR * k : FAR - 2 * FAR * ease(back);
  return { i, x, load: i ? 1 : ease(clamp(f / ON)), board: f < OFF ? null : clamp(back / 0.7), slab: last && f >= OFF ? back : null, set: ease(back), cuts: f < OFF && Math.abs(x) < LONG / 2 && (i > 0 || f > ON) };
}
const turnOf = (a) => Math.floor((a - Math.PI / 2) / (Math.PI * 2));
export const down = (a, b) => Math.max(0, turnOf(b) - turnOf(a));
