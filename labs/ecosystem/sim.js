// THE SIMULATION ITSELF: no page, no drawing, nothing but the rules, so the same file runs in the page's background
// worker, in the tests and in the batch runner. One step moves the clock on by one fortieth of a day.
// The same seed and settings always give the same run (the tests check it).
import { makeRng } from './rng.js';
import { makeWorld, TPD, TPY, lightAt, heatAt } from './world.js';
import { settingsWith } from './settings.js';
import { tableWith } from './costs.js';
import { SPECIES, genesOf } from './species.js';
import { populate, fitGenes, pack, STRIDE } from './animals.js';

export const SAMPLE = 20;   // steps between the charts' samples: twice a day
const GROW = 8;             // plants regrow every this many steps: five times a day

export function makeSim(over) {
  const S = settingsWith(over), seed = S.seed | 0;
  const sim = {
    S, seed, tick: 0, rng: makeRng(Math.imul(seed, 2654435761) + 12345), world: makeWorld(seed, S.world), T: tableWith(S.costs),
    light: 1, heat: 0, animals: [], nextId: 1,
    // every species there has been in this run: the ones it started with, and any that split off later
    lines: [],
    // what the charts draw: one sample every SAMPLE steps
    hist: { every: SAMPLE, perYear: TPY, n: 0, plants: [[], [], []], pop: [] },
  };
  sim.addLine = (k, parent, name, base) => {
    const id = sim.lines.length;
    sim.lines.push({ id, k, name: name || SPECIES[k].name, parent, born: sim.tick, ended: -1, n: 0, base: base || genesOf(SPECIES[k]) });
    sim.hist.pop.push({ from: sim.hist.n, data: [] });
    return id;
  };
  // (the cost table changed: every body is worked out again)
  sim.refit = () => { for (const a of sim.animals) fitGenes(sim, a); };
  sim.sample = () => {
    const h = sim.hist, L = sim.lines;
    for (let l = 0; l < 3; l++) h.plants[l].push(Math.round(sim.world.share[l] * 1000) / 10);
    for (const ln of L) ln.n = 0;
    for (const a of sim.animals) L[a.lin].n++;
    for (const ln of L) {
      if (ln.ended >= 0) continue;
      h.pop[ln.id].data.push(ln.n);
      if (ln.n === 0 && sim.tick > ln.born) ln.ended = sim.tick;
    }
    h.n++;
  };
  sim.pack = () => { const out = new Float32Array(sim.animals.length * STRIDE); pack(sim, out); return out; };
  sim.step = () => {
    const t = sim.tick;
    sim.light = lightAt(t); sim.heat = heatAt(t, S.world.seasons);
    if (t % GROW === 0) sim.world.grow(t, GROW / TPD);
    if (t % SAMPLE === 0) sim.sample();
    sim.tick = t + 1;
  };
  populate(sim);
  return sim;
}
