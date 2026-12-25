// WHERE THE LAB LANDS on the island, and which way its control room's door then looks: one value in one place, so the answer to
// the open question (three places found by rule: labs/dino/clearing.js) is a change of this one line.
import { LANDING } from '../../labs/dino/clearing.js?v=1';
export const PLACE = 0;
// (radians about straight up: the control room's door looks along +z turned by this. At the first place: down a gentle slope, through palms,
// to open sky and a waterhole, and straight to where a herd of Stegosaurus feeds all day, the nearest 92 m off: walk straight on from the door
// and you come to them. Twelve ways were looked at; half faced a dark hillside)
export const HEADINGS = [2.07, 0, 0];
export function landing(which = PLACE) {
  const n = LANDING[which] ? which : PLACE, L = LANDING[n];
  return { n, x: L.x, y: L.y, z: L.z, heading: HEADINGS[n] || 0 };
}
