// HOW YOU BEND TO SOMETHING WITH BOTH HANDS (lift.js), plain sums (tests/bendto.test.mjs): to a thing on the ground you go down at the knees, as to a cat (pi-nebula/src/pets/petpose.js planPose); to one as high as a table
// you lean at the waist and keep your legs nearly straight. The same sum, with a bent knee dearer the higher it is: between the two there is no jump.
//   bendTo(body, { x, y, z })  -> { lean, drop, back, ... }     y: over the feet, metres
import { planPose, REACH } from '../../pi-nebula/src/pets/petpose.js';
export const KNEES = { low: 0.35, high: 0.6, dear: 9 };
export function bendTo(body, T) { const k = Math.max(0, Math.min(1, (T.y - KNEES.low) / (KNEES.high - KNEES.low))); REACH.both = { ...REACH.cat, dropCost: REACH.cat.dropCost + (KNEES.dear - REACH.cat.dropCost) * k }; return planPose(body, T, 'both'); }
