// WHERE THE LAB LANDS on the island, and which way its control room's door then looks: one value in one place, so the answer to
// the open question (three places found by rule: labs/dino/clearing.js) is a change of this one line.
import { LANDING } from '../../labs/dino/clearing.js?v=1';
export const PLACE = 0;
// (radians about straight up: the control room's door looks along +z turned by this. At the first place: down a gentle slope, through palms,
// to open sky and a waterhole; twelve ways were looked at, half of them faced a dark hillside)
export const HEADINGS = [2.45, 0, 0];
export function landing(which = PLACE) {
  const n = LANDING[which] ? which : PLACE, L = LANDING[n];
  return { n, x: L.x, y: L.y, z: L.z, heading: HEADINGS[n] || 0 };
}
