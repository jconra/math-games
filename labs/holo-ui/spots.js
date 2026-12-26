// WHERE THE LOOSE THINGS LIE in the lab's clearing (stones, sticks, vines), and how long it takes to find what a thing is made of there: plain
// numbers, no page (the tests run it). Some lie in the open, most among the ferns and the grass, as they would on the island.
export const LOOSE = [
  ['stone', 1.7, 1.9], ['stone', -3.4, 2.5], ['stone', 2.9, -1.7], ['stone', -0.9, -3.2], ['stone', 5.6, 2.2], ['stone', 0.6, -5.4], ['stone', -4.2, 4.6],
  ['stick', 2.6, 3.6], ['stick', -4.1, -4.6], ['stick', 2.3, -3.7], ['stick', 5.9, -4.3], ['stick', -6.1, 0.9],
  ['vine', -2.5, 3.9], ['vine', 4.3, -2.4], ['vine', 3.7, 3.9], ['vine', -3.5, -5.2], ['vine', 0.5, -4.1], ['vine', 6.4, 0.4], ['vine', -5.6, 3.3],
].map(([id, x, z], i) => ({ id, x, z, turn: (i * 2.4) % 6.28 }));
export const START = [-0.4, 4.4];                          // (stage.js SPOT.start)
export const WALK = 1.75, STOP = 1.1;                     // metres a second (walk.js); seconds to turn, stop and take one thing
// the nearest way round for a list of parts, from where you start: { secs, metres, stops: [LOOSE...] }
export function round(parts, from = START) {
  const left = LOOSE.slice(), need = parts.map(([id, n]) => [id, n]), stops = []; let [x, z] = from, m = 0;
  while (need.some((q) => q[1] > 0)) { let best = null, d = 1e9; for (const p of left) { if (!need.some((q) => q[0] === p.id && q[1] > 0)) continue; const k = Math.hypot(p.x - x, p.z - z); if (k < d) { d = k; best = p; } } if (!best) return null; m += Math.max(0, d - 1); x = best.x; z = best.z; stops.push(best); left.splice(left.indexOf(best), 1); need.find((q) => q[0] === best.id)[1]--; }
  return { secs: m / WALK + STOP * stops.length, metres: m, stops };
}
