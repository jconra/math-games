// THE NIGHTS, AND WHAT CAN HAPPEN TO YOU: every number of danger.js and what goes with it (nights.js, knock.js, leftpack.js, cot.js), plain data. How the animals themselves take people is the
// simulation's (labs/ecosystem-rt/mindrules.js). STAND-INS, all of it, but for what is marked as the game maker's own: "If health runs out, you wake in the lab's med bay, with some of what you
// carried dropped where you fell"; "raw materials only, left in a marked pack where you fell; tools are kept"; "circles the base in thunderstorms, tests the fence, and is not always the same one".
export const DANGER = {
  // ---- what a night brings (nights.js) ----
  nights: {
    // raptors: which share of the nights, each night by itself, with no pattern to it; how many come (the first time, and later), when they come and how many hours they stay (an hour of the island is 75 seconds)
    // DECIDED 2026-12-28 ("as now: about every second night"; "I hope its kind of random")
    raptors: { adventure: 0.5, scary: 0.8 },
    // MORE OF THEM ON SCARY ("if you switch it to scary then it should just be more scary. More thunderstorms, more hunters in the area", 2027-01-01). STAND-INS, the numbers: more: so many more in a pack of the later nights; pack: that share of the
    // storms the big one does not come alone, and how many raptors come too; visit: hunters about the base by day: that share of the days, from the second on, when they come and how many hours they stay, and who: one kind or the other, so many
    scary: { more: 1, pack: { share: 0.5, n: [2, 3] }, visit: { share: 0.6, from: [9, 14], long: [2, 3.2], who: [['raptor', [2, 3]], ['midhunter', [1, 2]]] } },
    // DECIDED 2026-12-28 ("Maybe it could be attracted to food"): that share so many times over with nothing that smells of meat about, and with so many kg of it or more, as it is at that hour; food counts within `far` metres of the lab, half as much where it lies
    // behind a closed wall and farther than `by` metres from it; a piece of meat or fish in the trough or put down is so many kg. STAND-INS, the numbers of this line
    smell: { none: 0.7, full: 1.5, kg: 12, at: 19, far: 60, by: 6, inside: 0.5, piece: 2 },
    n: { first: 2, then: [2, 4] }, from: [20.4, 21.6], long: [3.4, 4.8], dawn: 4.6,
    // DECIDED 2027-01-01 ("there needs to be a grace period of 3 days or something for people to build the fence. But the raptors should be able to come in the base and attack you"): so many days with no finished fence they only watch
    // from the trees and call; from then on they come in and attack, fence or none. Counted from the first day, or from the day the game was last Friendly. A finished fence they try from the first night on
    grace: 3,
    // in a thunderstorm on Scary the big one comes, once the storm is over you; the next big one is another, so often
    storm: { from: 0.55, other: 0.5 },
    // from how far off a pack is called before its hour (hours), so that it comes out of the trees about then
    ahead: 0.5,
  },
  // ---- a hit ----
  hit: { push: 1.1, secs: 0.42, stagger: 0.9, safe: 2.2, at: 0.42, tall: 1.75, within: 0.5 },          // (metres you are pushed back for each 1 the blow says; how long that takes; how long you are unsteady; after a blow nothing lands for so long; it lands when its mouth is so near your middle and no higher than so over your feet, or as its jaws close, or so many seconds after it is told of)
  low: { under: 34, slow: 0.72, edge: 0.55 },          // (health under this: the edges stay a little dark and you go slower)
  // ---- down, and awake again ----
  down: { knees: 0.7, side: 1.5, shut: 1.3, dark: 1.2, open: 2.2, wake: 50, hours: 3, food: 30 },          // (seconds down to your knees and on your side; the picture closing, dark, and open again; health on waking; hours gone by; food and water are never less than this then)
  // what is raw lies in the pack where you fell; tools, weapons, food and drink stay with you, and of the rest these too
  stays: ['arrow', 'round', 'dart', 'saddle', 'bigsaddle', 'bonehelmet', 'bonechest', 'bonebracers', 'bonekilt'], pack: { reach: 1.9, light: 26, tall: 0.52 },
  // where the cot stands in the control room (the lab's plan: under the window, its foot free of the way to the door), how it is turned, how long it is, how high on it you lie (shares of its height)
  cot: { at: [-0.8, 7.2], turn: Math.PI / 2, long: 1.88, lies: 1, beside: [-0.65, -0.15], lamp: { wall: -1.755, arm: 0.22, up: 1.14, k: 1.6, secs: 1.6, glass: [2.0, 1.66, 1.2] } },          // (its head end at the wall, clear of the console's cabinet; lamp: over the pillow: where the wall's face is, how far out it reaches, how high it hangs, how strong, how long it takes to come on, its glass; beside: across the room (the lab's plan), from where you stand at the cot to where you stand at the console, which the cot reaches in front of: there the console's sign goes first, `cotLast`)
  // your partner, hurt: under this they sit down; helped up they have so much
  mate: { harm: 0.8, helped: 60, health: 100, calls: 16, sinks: 0.5, seen: 0.95, kneels: { down: 1.1, up: 0.9, knee: 0.065, tilt: 0.14, sole: 0.09, toes: 0.15, point: 0.12, wide: 0.11, lift: 0.07, lean: 0.3, hand: { knee: [0, 0.07, 0.075], ribs: [-0.05, 0.27, 0.17] } } },          // (calls: seconds between two times they say so while you are not beside them; sinks: metres the marker over them comes down; seen: metres round them the leaves make way. kneels: seconds down and up; how high the knee on the ground is, how far the thigh over it leans back, how high the root of a foot stands flat and on its toes, how far those are pointed; metres to each side; how high a foot is lifted; how bent; the hand on the knee: aside, behind it, over it; the one on the ribs: aside, up from the hips, ahead)
  // so near the lab, metres, the word when one has seen you is to go in: nothing gets at you there
  homeward: 60,
  // ---- mending ---- (points an hour of the island, when food and water are over `fed`; asleep on the cot)
  mend: { hour: 5, fed: 35, asleep: 22 },
  // the cot: a press on it from this hour to that one passes the night, to this hour, if nothing hunts right at the lab: `near` metres from its middle (its wall is at 12.5), on Scary `scary`. What only watches from the trees keeps nobody awake: nothing gets at you in there
  sleep: { from: 19, till: 5, wakes: 6.4, near: 19, scary: 30 },
  // ---- the big one at the wall ----
  // WHAT A BLOW TAKES OF THE PIECE IT LANDS ON, of all there is of it (labs/dino/fence.js STRONG: 30 of logs, 120 of stone, 150 of iron). DECIDED 2026-12-28 ("B: now and then: a piece they have clawed at for a long time
  // gives way, and you mend it"; "if they get attacked too much and not repaired then they can fail"). STAND-IN: the numbers. claw: a bout of a raptor's claws (three seconds, two or three rakes); top: a leap that catches its
  // top; lean: the big one's weight, once (so logs give at the second, as they did before there was a health; stones at the eighth, more than it tries in a night); ram: something heavy run into it. Reckoned by runs of the
  // simulation (rounds of eight raptor nights, a ring of logs nobody ever mends, three sets of seeds): see README "What keeps the night off"
  wear: { claw: 3, top: 1, lean: 15, ram: 10 },
  // something at the wall, as it is seen from inside (clawed.js): a blow of its claws, its catch of the top in a leap, a big one's weight: [metres the logs' tops go, how high over the ground the splinters
  // fly, how many a side, puffs of dust a side, seconds it is leant on]; topple: how far the top of a piece that gives goes over, metres; looks: seconds your partner looks there; every: seconds between two
  // words about it; word: how long they stand; far: from how far off it is told; near: how near it is said to be behind you
  clawed: { rake: [0.1, 1.25, 9, 3, 0], top: [0.14, 2.2, 14, 4, 0], lean: [0.17, 1.6, 6, 4, 2.75], topple: 1.7, looks: 5, every: 22, word: 4, far: 70, near: 16 },
  // ONE FEELS ITS WAY ROUND THE FENCE (people.js, MIND.scout): a push: metres the logs' tops go, and how loud; found: it has found a way in, and calls: how long the words stand; peeks: so near you your partner says so, metres
  scout: { push: 0.035, k: 0.8, found: { word: 5, far: 90 }, peeks: 30 },
  // WHICH OF THEM COME, AND WHAT FOR (pack.js). STAND-INS. alone: on so many of the raptor nights, from that day on, it is one that only goes along the fence with you; glove: on so many, from that day on, one has an eye on your partner's work gloves;
  // turn: after you hurt one they come from the other side, so far round at least and at most (radians), and do not call; chase: metres: so near behind it, running at it, and it lets the glove fall; shy: seconds it then runs; notice: metres your partner knows their own glove at; step: how loud
  pack2: { alone: { share: 0.16, day: 3 }, glove: { share: 0.34, day: 2 }, turn: [2, 4.3], chase: 4.5, shy: 20, notice: 24, step: 0.9 },
  // FROGS (frogs.js) round the lab by night, each in its own place, silent while something that hunts is so near it and for so long after (seconds), or you are. n: how many; far: metres from the lab; every: seconds between two croaks; k: how loud, at
  // the least and the most; dark: so much of the night's air has to be there. A quiet side is a side where something stands
  frogs: { n: 13, far: [24, 50], every: [2.6, 8], k: [0.3, 0.55], hunter: 17, you: 6, after: [9, 20], dark: 0.55, rounds: [3, 7], rest: [5, 16] },
  step: { far: 70, shake: 0.03 },          // (how far its steps are felt, and how much the picture shivers, metres, right beside it)
  // hunting: what a small one gives, by its weight: one meat for so many kg, no more than `most`
  meat: { kg: 12, most: 4, big: 60 },
};
// how long the cot's sign waits behind another's (reach.js `last`), by where across the room you stand (the lab's plan): beside it hardly at all, before the console long enough for the console's own to go first
// (no longer than that: turned to the cot from there, it is the cot's. At 0.8 the first night's sign was 'Power' wherever one looked)
// does this hunter outside keep you from lying down? (one on its way home does not) L: the lab's middle; scare: the setting
export const keepsAwake = (m, L, scare) => m.ph !== 'leave' && Math.hypot(m.x - L.x, m.z - L.z) < (scare === 'scary' ? DANGER.sleep.scary : DANGER.sleep.near);
export const cotLast = (x, [a, b] = DANGER.cot.beside) => 0.2 + 0.25 * Math.max(0, Math.min(1, (x - a) / (b - a)));
