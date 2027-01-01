// HOW MANY SLEEPING DARTS AN ANIMAL NEEDS: one rule for whoever shoots them (mathozoic-island/src/weapons.js), for the sum on the card (aimsum.js) and for the animal they work on (minding.js drowse). Pure, no page.
//   dartsFor(kg) -> 1, 2 ... by its weight as it is said to the child (feedsum.js pounds): one dart for every DART.lb pounds of it, the last bit of it counted as a whole one
import { pounds } from './feedsum.js?v=6';

// STAND-IN: pounds one dart is enough for (2,000 is one ton, as a ton is counted in America). A raptor takes 1, one of the middle hunters 1 to 3, a T. rex 8 or 9
export const DART = { lb: 2000 };
export const dartsFor = (kg) => Math.max(1, Math.ceil(pounds(kg) / DART.lb));
