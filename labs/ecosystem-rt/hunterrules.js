// THE NUMBERS OF WINNING OVER A MEAT EATER (hunters.js has the rules, and the page reads these too: labs/dino/minding.js, taming.js, feedsum.js). Plain data.
// ---- STAND-INS, every number of this file, and their one place. What the game's maker has said: "I think possibly any dinosaur could be tamed" ----
export const MEAT = {
  // MAY A WILD ONE BE WON? DECIDED 2026-12-28 ("never a wild one: only one that hatched from an egg with you"): no. A dart only puts it to sleep for a while, meat by its nose is nothing to it, and on Friendly too it takes none of you.
  // One that is yours already, from an egg or out of an older saved game, stays yours and eats what you lay down. true: all of that as it was (its rules are here still, and tested: tests/hunters.test.mjs)
  wildWon: false,
  // DARTS (how many it takes is labs/dino/darts.js's). slow: how much of its pace is gone when it is nearly asleep.  holds: seconds after the last dart till they begin to wear off; off: seconds from nearly asleep to wide awake again
  // stung: seconds it stands and looks when one hits it; goes: metres it walks off after it (fewer the drowsier it is); sleeps: seconds asleep; calm: seconds after it wakes by itself in which it minds nobody
  dart: { slow: 0.72, holds: 60, off: 120, stung: 1, goes: 12, sleeps: 120, calm: 120 },
  // what it eats: `meat` and `fish`; a piece is 2 pounds, and it eats one piece for every `share` pounds it weighs, at the least one. A piece fills no more than this share of all it can hold (a small one: its real worth else)
  goods: ['meat', 'fish'], piece: 0.9, share: 5000, fills: 0.12,
  // how many meals till it is yours, by its weight: so many at `kg`, no more than `most` (a raptor 3, the biggest 6)
  meals: { kg: 50, feeds: 3, power: 0.14, most: 6 },
  // laid by its nose while it sleeps, metres from its mouth; seconds it smells it before it gets up; seconds on its feet before it goes to it; looks: at you, when it has eaten; and so far it goes its way then, and lets be for so long
  // (steps: it does not get up while somebody is nearer than this to its nose, metres; but no longer than waits, seconds)
  nose: 4, smells: 1.6, steps: 2.4, waits: 8, rises: 3.4, looks: 4, away: 18, rest: 25,
  // awake, by hand up to this weight (kg), and laid on the ground before a heavier one: DECIDED 2026-12-28 ("with a meat eater it makes more sense to leave the food on the ground"): none by hand; how near you may stand to what lies there
  byHand: 0, apart: 1.1,
  // one of yours on guard: what it goes to meet, metres from it (its weight at least this share of theirs), from how near it roars, how long a roar is, and when its roar is out; how far that carries; seconds till it would again; how long they stay away
  guard: { sees: 70, weighs: 0.6, near: 9, roar: 3, out: 0.9, carries: 34, again: 22, off: 70, tries: 16 },
  // your other animals are afraid of a new one for so long, seconds; near: wild hunters keep this far from where one of yours is
  shy: 60, near: 24,
};
// what one weighs, as it is said: two figures and noughts (labs/dino/feedsum.js pounds: the same sum)
export function lbOf(kg) { const lb = kg * 2.20462, u = 10 ** Math.max(0, Math.floor(Math.log10(Math.max(1, lb))) - 1); return Math.round(lb / u) * u; }
export const piecesOf = (kg) => Math.max(1, Math.round(lbOf(kg) / MEAT.share));
export const mealsOf = (kg) => { const M = MEAT.meals; return Math.max(1, Math.min(M.most, Math.round(M.feeds * Math.pow(Math.max(0.05, kg / M.kg), M.power)))); };
