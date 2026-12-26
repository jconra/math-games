// WHERE THE LAB LANDS on the island, and which way its control room's door then looks. The places, each with its door's way, are found by rule and kept in
// labs/dino/clearing.js LANDING (how: labs/dino/landing.js); nothing here reads the island.
import { LANDING } from '../../labs/dino/clearing.js?v=2';
// A NEW GAME LANDS AT ONE OF THEM PICKED AT RANDOM (the game's maker, asked where it should land: "Can it be random?"), by the game's own dice and not the
// island's own: its run is dealt the same wherever the lab stands. A saved game stays where it was made (save.js place); ?place=N asks for one
export const PICKS = LANDING.map((p, n) => n).filter((n) => !LANDING[n].lacks);
export const pick = (dice = Math.random) => PICKS[Math.min(PICKS.length - 1, Math.floor(dice() * PICKS.length))];
// which: a place's number, asked for or saved (one that is not there: the first). null: a new game's, picked once a page, so the slides' room and the island agree
let picked = null;
export function landing(which = null) {
  const n = which == null ? (picked ??= pick()) : LANDING[which] ? which : 0, L = LANDING[n];
  return { n, x: L.x, y: L.y, z: L.z, heading: L.heading };
}
