// EACH WORLD'S OWN THING (PLANETS 3; the game's maker, 2026-11-30: "It would be cool if some had some rocks or shorter
// spire type things, like termite mounds. Others should have a bunch of dry lake/pond beds. Others might have actual
// lakes and ponds."). Which world gains what: src/planet/kinds.js MEADOW_WORLDS / CANYON_WORLDS `feature`. Plain
// numbers, no THREE: the land (src/planet/land.js), the cover (src/planet/cover.js) and the tests read the same.
//
//   boulderField(seed)(x, z)   0..1: how much of a boulder field a point is (a slow noise: fields with open ground
//                              between), on the boulder worlds
import { fbm, smooth, subSeed } from './noise.js';

// (the land's width, src/planet/land.js WIDTH: not imported, as land.js imports this)
const WIDTH = 2048;

// THE BOULDER FIELDS (meadow 2, canyon 3): where a slow noise is high, a field; how much rock is painted under one (so it
// shows from the air and far off); no field boulder nearer the landing place than where its mark has eased to `clear`
// (about 55 m from its middle, past the ramp's foot and the camera's own space; never on the wreck's, the pods' or the walks' marks)
export const BOULDERS = { cells: 6, from: 0.02, to: 0.3, paint: 0.5, clear: 0.55, lone: 0.004 };
export function boulderField(seed) {
  const f = fbm({ cells: BOULDERS.cells, n: 3, seed: subSeed(seed, 'boulder field') });
  return (x, z) => smooth(BOULDERS.from, BOULDERS.to, f((x + WIDTH / 2) / WIDTH, (z + WIDTH / 2) / WIDTH));
}
