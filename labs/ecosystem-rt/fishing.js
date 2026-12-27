// FISH TAKEN BY PEOPLE: the water's fish as somebody on its bank may ask after them, and take them. The fish are the run's own (world.js, its layer FISH: so many kilograms in each square of water, eaten by
// the long-snouted fishers, growing back by themselves); a run nobody fishes in is the same run, number for number.
//   tellFish(sim, { asks: [[x, y], ...] })              -> [[x, y, kg, room], ...] of the square of water at each place, or the nearest beside it; kg -1: no water there
//   tellFish(sim, { take: [x, y, kg] })                 so much out of the square there, never under what is left for the animals
//   tellFish(sim, { left: [[x, y, kg], ...] })          a game opened again: no more than so much is in the square there (what had been taken stays taken)
// KEEP: people leave the half of what the water can hold, so that no fisher goes hungry for them, and so that it grows back soon (it grows fastest half full)
import { FISH, CELL } from './world.js?v=37';
export const KEEP = 0.5;          // STAND-IN
export function squareAt(w, x, y) {
  const cx = Math.floor(x / CELL), cy = Math.floor(y / CELL); let best = -1, least = Infinity;
  for (let j = cy - 1; j <= cy + 1; j++) for (let i = cx - 1; i <= cx + 1; i++) { if (i < 0 || j < 0 || i >= w.W || j >= w.H || !(w.cap[FISH][j * w.W + i] > 0)) continue; const d = Math.hypot(Math.max(0, Math.abs(x - (i + 0.5) * CELL) - CELL / 2), Math.max(0, Math.abs(y - (j + 0.5) * CELL) - CELL / 2)); if (d < least) { least = d; best = j * w.W + i; } }
  return best;
}
export function tellFish(sim, m) {
  const w = sim.world, amt = w.amt[FISH], cap = w.cap[FISH];
  for (const [x, y, kg] of m.left || []) { const c = squareAt(w, x, y); if (c >= 0 && kg >= 0 && amt[c] > kg) amt[c] = kg; }
  if (m.take) { const [x, y, kg] = m.take, c = squareAt(w, x, y); if (c >= 0 && kg > 0) amt[c] = Math.min(amt[c], Math.max(cap[c] * KEEP, amt[c] - kg)); }
  const at = [...(m.asks || []), ...(m.take ? [m.take] : [])];
  return at.map(([x, y]) => { const c = squareAt(w, x, y); return [x, y, c >= 0 ? amt[c] : -1, c >= 0 ? cap[c] : 0]; });
}
