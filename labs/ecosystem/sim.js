// THE SIMULATION ITSELF: no page, no drawing, nothing but the rules, so the same file runs in the page's background
// worker, in the tests and in the batch runner. One step moves the clock on by one fortieth of a day.
// The same seed and settings always give the same run (the tests check it).
import { makeRng } from './rng.js';
import { makeWorld, TPD, TPY, lightAt, heatAt } from './world.js';
import { settingsWith } from './settings.js';

export const SAMPLE = 20;   // steps between the charts' samples: twice a day
const GROW = 8;             // plants regrow every this many steps: five times a day

export function makeSim(over) {
  const S = settingsWith(over), seed = S.seed | 0;
  const sim = {
    S, seed, tick: 0, rng: makeRng(Math.imul(seed, 2654435761) + 12345), world: makeWorld(seed, S.world),
    light: 1, heat: 0, animals: [],
    // what the charts draw: one sample every SAMPLE steps
    hist: { every: SAMPLE, perYear: TPY, n: 0, plants: [[], [], []] },
  };
  sim.sample = () => {
    const h = sim.hist;
    for (let l = 0; l < 3; l++) h.plants[l].push(Math.round(sim.world.share[l] * 1000) / 10);
    h.n++;
  };
  sim.step = () => {
    const t = sim.tick;
    sim.light = lightAt(t); sim.heat = heatAt(t, S.world.seasons);
    if (t % GROW === 0) sim.world.grow(t, GROW / TPD);
    if (t % SAMPLE === 0) sim.sample();
    sim.tick = t + 1;
  };
  return sim;
}
