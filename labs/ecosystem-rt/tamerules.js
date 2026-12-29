// THE NUMBERS OF FEEDING A PLANT EATER UNTIL IT TRUSTS YOU (tame.js has the rules, and the page reads these too: labs/dino/taming.js). Plain data.
// ---- THE STAND-INS, every number of this file, and their one place: the game's maker has settled none of them yet, but what is marked as his ----
export const TAME = {
  // what it notices, metres: food in a hand, a heap on the ground, a trough
  see: { hand: 30, heap: 30, trough: 70 },
  // one feeding: so many berries, each so many kg; it wants none with its reserves above `full` (where a grazing one stops by itself)
  mouthful: 6, berry: 0.045, full: 0.985,
  // HOW LONG IT TAKES. sitting: so many feedings, one after another. days: one feeding a day counts, on so many days. size: more feedings the heavier it is
  way: 'sitting', ways: { sitting: { feeds: 5 }, days: { days: 3 }, size: { kg: 100, feeds: 2, power: 0.31, most: 12 } },
  // someone who runs at it (faster than `fast` m/s, within `near` metres) while it is thinking about food startles it: so much trust gone, `off` metres away, not again for `again` seconds.
  // hurt by a hunter with someone it was beginning to trust within `by` metres: so much gone. Trust does not fade by itself (`fade`, a day of the island's); a tame one stays tame
  scare: { fast: 2.6, near: 13, lose: 0.1, off: 9, again: 6 }, hurt: { by: 40, lose: 0.25 }, fade: 0,
  // food put down: it comes only while people are at least so far from the food, metres, with no trust and with all of it (a trough: `trough`)
  apart: { least: 7, tame: 1.5, trough: 6 },
  // seconds: the first look before it comes, a stop on the way, its mouth at the food, chewing, how long it waits for more
  look: [1.2, 3], stop: [1.5, 3.5], eat: 3, chew: [4, 6], ask: [9, 15],
  // the stops on its way, as shares of the way still to go, by its trust: none any more above `bold`
  stops: [0.55, 0.25], bold: 0.8, pace: [0.75, 1],
  // a trough: feedings at one visit, and seconds till it comes again
  visit: 3, again: [60, 120],
  // MOUTH: how far its mouth is from its middle as it feeds, as a share of its length; close: a food that much nearer still can be eaten where it stands, its head drawn in (nearer than that it waits for you to step back)
  mouth: 0.45, close: 0.12,
  // following: it sets off when you are `start` m past where it would stand, and stands its half length + `near` from you; the hardest it goes (1: a walk, 2: flat out)
  follow: { near: 2.4, start: 2.5, hard: 1.9, wakes: 14 },
  // LIVING BY THE LAB: DECIDED 2026-12-28 ("B: it lives by the lab, and comes to meet you when you are there"). Free within r metres of it, and inside a fence round it whenever its gate is open; the numbers are stand-ins.
  // You are back when you come within r + `sees` of it after `again` seconds away: then each comes to meet you, if it is no farther off than `greet`, the nearest first, `after` seconds apart; at a pace of its own (keen: how far
  // from its walk to its run), with `room` metres between two; and it looks at you `long` seconds. One asleep in the dark (light under `light`) stays asleep. pace: home it goes at its walk, and out of your sight so many times that
  home: { r: 26, sees: 20, again: 180, greet: 55, after: [1, 3.2], keen: [0.25, 0.6], room: 1.2, long: [5, 9], light: 0.35, pace: [1.05, 1.8] },
  // round people: so much room, metres, between its side and whoever it walks past
  round: 0.6,
  // OVER A RIVER: DECIDED 2026-12-28 ("your small animals come over behind you, the big ones wait", "Big ones could ford the river"; the numbers are stand-ins). One of more than `big` kg is too heavy for a rope bridge (a runner, a
  // dome head, a raptor and a young one of the big kinds are not) and does not swim after you: it wades where the river is no deeper than `legs` of its hip's height, goes round by such a place if the way is no longer than `most`
  // metres, and else waits on the bank, looking at you while you are within `look` metres. A lighter one comes over your bridge (mathozoic-island/src/crossing.js), or swims where there is none. again: seconds between two looks for a way
  river: { big: 600, legs: 0.55, most: 300, again: 3, look: 45, graze: 12 },
  // where it was told to stay: free within r metres. That place more than `away` metres from the lab, and nobody within `by` metres of it for `forgot` seconds of play: it walks home (STAND-IN: ten minutes)
  stay: { r: 7, away: 40, by: 60, forgot: 600 },
  // its own needs come first: it goes off to drink, or to graze, below the first, until the second (shares)
  thirst: [0.4, 0.95], hunger: [0.35, 0.5],
  // seconds it tries to turn to food before it comes all the same (a trunk may be beside it);   giving up on a place it cannot get to: with no step nearer for `after` seconds, for `rest` seconds, or till you have moved `moved` metres
  // patient: how long it waits, looking at you, at a hand still held out with nothing in it
  patient: 120, turns: 12, give: { after: 90, rest: 120, moved: 3 },
  // NOBODY DIES, nor does one that trusts you. age: it never gets older than this share of its life.  low: health under which it is badly hurt (it limps, and comes to you), and from which it is well again;  left: what a hunter leaves
  // it with where it would have killed a wild one.  mend: health back in a day on its feet (lying down twice that), and with each handful from you
  age: 0.5, low: { hurt: 0.3, well: 0.6, left: 0.12 }, mend: { day: 0.5, handful: 0.06 },
  // told to keep about the lab or to stay, it does not run from a hunter lighter than this share of its own weight
  guard: 0.35,
  // how far before its middle its mouth reaches to food on the ground or in a trough, a share of its length, where nobody has measured it for the food (measured from each kind's real model and its Eat clip); any other: `mouth`
  // A THROWING NET over it (for the little ones that run from you): seconds it lies there, and one that hunts people; pounds in kg it holds at the most, and at the least (a mouse slips through its meshes);
  // hand: how much farther than its mouth reaches a hand may be; looks: seconds it looks at the food first; off: metres it runs when it is free
  net: { secs: 20, hunter: 8, most: 600, least: 2, hand: 1.3, looks: [0.8, 1.6], off: 14 },
  mouths: { horned: 0.29, runner: 0.28, plateback: 0.26, clubtail: 0.36, duckbill: 0.3, domehead: 0.21 },
};
