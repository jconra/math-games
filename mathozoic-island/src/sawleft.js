// WHAT IS LEFT IN THE SAW'S BATTERY, and what is in the way of a cut (saw.js): plain, no page (tests/saw.test.mjs)
import { STATIONS } from './rules_stations.js?v=3';
const Q = STATIONS.saw;
export const cuts = (left) => Math.floor(left + 1e-6), filled = (left, dt) => Math.min(Q.holds, left + dt / Q.secs);
// what stands in the way, in words: inIt: it lies in a charger; here: on you or in a crate near by
export const whyNot = ({ got, here, inIt, left }) => (!got ? 'needs the saw from the lab' : inIt ? 'The saw is in the charger' : !here ? 'needs the saw' : cuts(left) < 1 ? "The saw's battery is empty" : null);
