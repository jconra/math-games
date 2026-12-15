// BREEDING GROUNDS (round six). The game's maker: "I wonder if we could make a "breeding ground" mechanic, so that species
// would return to a certain area to mate and then go off on their own again." Each kind gets one place on each bank of the
// river, chosen from the land when a run starts (nothing random, so a run with the switch off is the same run):
//   - by water that lasts the year (the river and the lakes, not the ponds that dry up): a nest site has to be in reach of it;
//   - for the small (under 600 kg grown: runners, raptors, dome-heads) in cover: forest hides the nests and the young;
//   - for the big herds and the big hunter in the open, on good feeding, where a herd can see what comes;
//   - the hunters' places are chosen first, and the plant eaters keep theirs away from them.
// Ready males and females go there to meet and mate, the egg layers nest there together, and then they go off again.
// behaviour.js does the going; this file only picks the places.
import { CELL, LAND, LOW, SHRUB } from './world.js?v=15';
import { SPECIES } from './species.js?v=15';
import { adultMass } from './costs.js?v=15';

export const GROUND_R = 120;        // (how far from the middle of a breeding ground counts as being at it, in map units)
const SMALL = 600, KEEP_OFF = 500;  // (under this weight grown a kind looks for cover; plant eaters keep this far from the hunters' places)

export function placeBreeding(sim) {
  const w = sim.world, kinds = [...new Set(sim.lines.filter((l) => l.parent < 0).map((l) => l.k))];
  // (hunters first, then the rest; each kind in the order of the species list)
  kinds.sort((p, q) => (SPECIES[q].meat ? 1 : 0) - (SPECIES[p].meat ? 1 : 0) || p - q);
  const out = [];
  for (const k of kinds) {
    const sp = SPECIES[k], small = adultMass(sim.lines.find((l) => l.k === k).base, sim.T) < SMALL, meat = !!sp.meat;
    for (const bank of sim.S.world.river ? [0, 1] : [0]) {
      let best = -1, bs = -1e9;
      for (let y = 5; y < w.H - 5; y += 2) for (let x = 5; x < w.W - 5; x += 2) {
        const c = y * w.W + x; if (w.type[c] !== LAND || (sim.S.world.river && w.bank[c] !== bank)) continue;
        const d = w.dry.d[c]; if (d < 1.5 || d > 8) continue;
        const water = Math.exp(-Math.max(0, d - 2.5) / 2.5), forest = w.forest[c];
        const food = Math.min(1, (w.cap[LOW][c] / 130 + w.cap[SHRUB][c] / 700) / 1.6);
        const px = (x + 0.5) * CELL, py = (y + 0.5) * CELL;
        // (and near the middle of its bank, so that no animal of the kind lives too far from it)
        const mx = sim.S.world.river ? (bank ? 0.75 : 0.25) * w.width : 0.5 * w.width, mid = 1 - 0.5 * Math.min(1, Math.hypot((px - mx) / (w.width * 0.25), (py - w.height / 2) / (w.height / 2)));
        let s = water * (small ? 0.4 + 0.6 * forest : 0.4 + 0.6 * (1 - forest)) * (0.6 + 0.4 * food) * mid;
        // (away from the other kinds' places: plant eaters well away from the hunters', every kind a little from the rest)
        for (const o of out) { if (o.bank !== bank) continue; const dd = Math.hypot(o.x - px, o.y - py), far = !meat && SPECIES[o.k].meat ? KEEP_OFF : 200; if (dd < far) s -= 0.6 * (1 - dd / far); }
        if (s > bs) { bs = s; best = c; }
      }
      if (best >= 0) out.push({ k, bank, x: (best % w.W + 0.5) * CELL, y: (((best / w.W) | 0) + 0.5) * CELL, r: GROUND_R, males: 0, females: 0, nests: 0 });
    }
  }
  return out;
}

// (the breeding ground of its kind it goes to: the one on its own bank, or the nearer from a ford)
// (round eight, "Where the ground is": its own ground, where it remembers seeing the most mates (1) or where it was born (2), on
// a bank it can reach; else its kind's)
export function groundOf(sim, a) {
  const T = sim.T;
  if (T.groundsAdapt > 0) {
    const born = T.groundsAdapt >= 1.5, has = born ? a.bornX >= 0 : a.mgN > 0, bk = born ? a.bornB : a.mgB;
    if (has && (bk === a.bank || a.bank === 2 || bk === 2 || a.flies)) { const p = a.pg || (a.pg = { k: a.k, x: 0, y: 0, bank: 0, r: GROUND_R, own: 1 }); p.x = born ? a.bornX : a.mgX; p.y = born ? a.bornY : a.mgY; p.bank = bk; p.own = born ? 2 : 1; return p; }
  }
  const L = sim.breeding; let best = null, bd = 1e18;
  for (let i = 0; i < L.length; i++) { const g = L[i]; if (g.k !== a.k) continue; const d = (g.x - a.x) * (g.x - a.x) + (g.y - a.y) * (g.y - a.y) + (g.bank === a.bank || a.bank === 2 ? 0 : 1e12); if (d < bd) { bd = d; best = g; } }
  return best;
}

// (once a day: who is at each breeding ground, for the map and the log: grown males, grown females, nests)
export function breedingDay(sim) {
  const L = sim.breeding; if (!L || !L.length) return;
  for (const g of L) { g.males = 0; g.females = 0; g.nests = 0; }
  if (!(sim.T.breedGrounds > 0)) return;
  const r2 = GROUND_R * GROUND_R;
  for (const a of sim.animals) { if (a.grow < 1) continue; for (const g of L) if (g.k === a.k && (g.x - a.x) * (g.x - a.x) + (g.y - a.y) * (g.y - a.y) < r2) { if (a.sex) g.females++; else g.males++; } }
  for (const n of sim.nests) { if (!n.alive) continue; for (const g of L) if (g.k === n.k && (g.x - n.x) * (g.x - n.x) + (g.y - n.y) * (g.y - n.y) < r2) g.nests++; }
}
