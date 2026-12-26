// A HERD SET DOWN WHERE A PAGE ASKS as a run begins (Mathozoic Island, slice 1: dinosaurs in sight of the door as it opens). `world.first`
// { kind, spots: [[x, z, h], ...] } in a run's settings: the run's OWN family of that kind, the very animals it would have had, stands on
// those spots at sunrise instead of where the dice put it (x, z in metres from the island's middle; h the way each faces, 0 along +x, a
// quarter turn along +z). Nothing else is any different: no animal more or fewer, none held anywhere, and from the first tick on they
// feed, drink, rest and wander as every other animal does. Only plant eaters are set down. Draws no dice; with no `first` asked for (every page
// but the game) this is never called and a run is the same run (tests/firstherd.test.mjs).
// Who goes where: the biggest grown one on the first spot, a young one, if there is one, on the next, then the other grown ones, then
// the other young; one whose time is up before the next sunrise stays where the dice put it (a page's first sight is no deathbed). A spot taken by a trunk, a boulder or water for that body: the nearest free ground round it, to LOOK metres; else the next spot.
import { SPECIES } from './species.js?v=36';
import { inObstacle } from './physics.js?v=35';
import { endTick, failOn } from './animals.js?v=36';
import { TPD } from './world.js?v=35';

export const LOOK = 6;
export function setDownHerd(sim, first) {
  const k = SPECIES.findIndex((s) => s.id === first.kind), w = sim.world; if (k < 0 || SPECIES[k].meat || !w.island || !Array.isArray(first.spots)) return [];
  const fam = sim.animals.filter((a) => a.k === k && !(a.grow >= 1 && failOn(sim.T) && endTick(sim, a) - (sim.tick - a.born) < TPD)), size = (p, q) => q.len - p.len || p.id - q.id, grown = fam.filter((a) => a.grow >= 1).sort(size), young = fam.filter((a) => a.grow < 1).sort(size), order = [...grown.splice(0, 1), ...young.splice(0, 1), ...grown, ...young], down = [], half = w.width / 2;
  const free = (a, x, y, h) => w.canWalk(x, y, a) && w.onMain(x, y, a.m) && !(w.obstacles && sim.T.trees > 0 && inObstacle(w.obstacles, sim.T, x, y, h, a.bodyS, a.bodyR, a.m)) && !(w.clearing && Math.hypot(x - w.clearing.x, y - w.clearing.y) < w.clearing.r + a.bodyS + a.bodyR + 0.1)
    && down.every((b) => Math.hypot(b.x - x, b.y - y) > a.bodyS + a.bodyR + b.bodyS + b.bodyR);
  const place = (a, [sx, sz, h]) => {
    for (let r = 0; r <= LOOK; r += 1) for (let i = 0, n = r ? 8 : 1; i < n; i++) { const x = sx + half + Math.cos(i / n * 2 * Math.PI) * r, y = sz + half + Math.sin(i / n * 2 * Math.PI) * r; if (!free(a, x, y, h)) continue;
      a.x = a.x0 = a.homeX = x; a.y = a.y0 = a.homeY = y; a.h = h; a.vx = a.vy = 0; a.cell = w.cellAt(x, y); a.bank = w.bank[a.cell]; down.push(a); return true; }
    return false; };
  let i = 0; for (const a of order) while (i < first.spots.length && !place(a, first.spots[i++]));
  return down;
}
