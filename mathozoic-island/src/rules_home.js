// THE WAY HOME'S OWN NUMBERS (home.js): plain data, no page. What each thing takes of the base's power is rules_things.js LAB's (the message 20, the way home 50, the desk 1). Every
// number here is a STAND-IN till the game's maker says, and so is every word in letters.js (what home answers, asks for and sends: the first answer is his to write). Decided are the two things he has said: the message home "needs power for the wormhole generator, not a big antenna; the radio desk is the
// console", and "I like the way everything is sliced around the sphere".
import { LAB } from './rules_things.js?v=10';
export const HOME = {
  // the power each thing takes: all the base makes goes into the machine while it is open, so it is what the base MAKES that has to be enough, whatever else is switched on
  power: { desk: LAB.radio.uses, message: LAB.message.uses, small: 5, way: LAB.home.uses },
  watts: 100,                                                // one power, for the older child's sums (rules_things.js)
  // THE DESK, in the plan's metres (labs/wormhole/plan.js): in the machine room, just outside the yellow line and beside the window, so that it is seen from the control room too; you look over
  // it at the machine, between two of its posts. size: metres a unit of the model (one unit is its
  // width); turn: the way whoever sits at it looks from is `turn` + half a turn; stand: how far from its middle you stand; mate: your partner, beside you; reach: from how far the sign shows
  desk: { at: [1.74, 4.11], turn: 0.4, size: 1.7, stand: 0.98, mate: [1.25, 0.75], reach: 1.9, half: [0.85, 0.42] },
  // HOW IT IS LOOKED AT: the eye over the desk, metres; page: how far before it and how high the light stands, metres a point of it; low: how high one looks; face: how high the head researcher stands beside a slide, or over it; cut: how high over his feet he begins to be seen (over a slide: at its upper edge, so that nothing of him lies on the words); fov: of the page, a slide, the crack; the second of each: a phone held upright
  view: { eye: 1.62, page: 1.25, high: 1.74, low: 1.56, s: 0.0021, sheet: [0.0019, 0.00172], face: [-0.02, 0.34], cut: [1.22, 1.455], fov: { page: [62, 70], slide: [58, 70], crack: [34, 58], way: [50, 74], tear: [22, 40], home: [60, 78] }, words: 2.2, secs: 0.9 },
  // the desk's own screens on it and on the two of you (labs/wormhole/onpeople.js SCREEN): how strong, how much more as it calls, and where: out from the desk's middle, to the right, up
  glow: { k: 2.6, call: 1.4, at: [0.12, 0, 1.3] },
  // the machine room's own door, on the side away from the control room, in the hall behind it. That hall is open at both ends, where the lab was cut: hall: how far out on either side somebody stands before an end of it, the line down its middle, and how far to a side of the door one waits
  door: { at: [0, -6], reach: 2.2, open: 0.5, hall: { out: 12.6, z: -8.1, by: 1.3 } },
  // an answer comes the next morning, from this hour on; where it is always day (Friendly: no evening is seen and nobody sleeps) after so many of the island's hours, 75 seconds each
  answers: { days: 1, from: 6, light: 4 },
  // THE CRACK, seconds: the light climbs; the tear opens; the letters go in, one after another; it holds; it snaps shut; the light sinks. most: how far the machine is charged (1 is the
  // experiment itself, and its flash: never again). tear: how high it is, metres (as wide as a hand); gift: something small comes back out of it
  crack: { climb: 4.2, opens: 0.55, first: 0.5, letter: 0.13, flies: 1.25, holds: 0.7, snap: 0.22, sinks: 1.6, most: 0.56, tear: 0.44, gift: 2.2 },
  // (their own crack, when something comes from home: shorter, no light climbs here but what comes over)
  theirs: { climb: 1.8, most: 0.3, first: 0.2, gift: 2.6 },
  // THE WAY HOME, seconds: the light climbs higher and slower; the ball of light grows from the gap, over you (over), and out past where the lab was cut; it holds; it stays. most: as above; high: the conference room's ceiling, metres; slide: how long each of the slides at home stands
  way: { shine: { reach: 13, power: 26, colour: [0.72, 0.86, 1], skip: 1.2 } /* (the light of home on the room by the island's night: lamps.js) */, climb: 6.5, most: 0.86, over: 1.05, grows: 4.2, holds: 1.2, high: 3.3, slide: 5.5,
    // JUST THROUGH IT the view stands in the room for so long before it goes behind you again: where from ([x, up, z], x to the side you came in on), and what it looks at; keep: how far from the skin the view behind you stays, on your own side of it; waits: the longest the blue stays up till home is ready to be seen, seconds
    first: { secs: 3, at: [5.2, 2.1, -12.75], look: [0.5, 1.25, -16.2] }, keep: 0.25, waits: 6 },
  // how long a message of your own may be, and a name for the base
  longest: 22, nameLongest: 18,
  // what is asked for: how near, metres
  jobs: { trex: { see: 90, near: 6 }, stone: { n: 3 }, leaf: { from: 30, to: 230, reach: 1.6 }, sea: { up: 1.1, near: 7 }, herd: { least: 3, see: 60, wide: 45 } },  // WHAT THEY SEND, near the lab's way out: spots: how far round from straight ahead of it (radians), how far from the lab's middle and how much room, metres. tree: how much of it stands the day it is
  // sown, in how many days it is grown, how high, and which of the island's leaves it may wear; ball: its radius; paint: its colour (linear); photo: where on the desk ([out, side, high], and how it is turned)
  gifts: {
    spots: { bell: { turn: 0.24, out: 15.2, wide: 0.7 }, flag: { turn: -0.36, out: 16.2, wide: 0.6 }, seeds: { turn: 0.72, out: 19.5, wide: 1.8 }, ball: { turn: -0.12, out: 17.5, wide: 0.4 }, board: { turn: -0.2, out: 14.6, wide: 0.7 } },
    tree: { first: 0.12, days: 6, high: 3.6, leaves: ['round', 'oval', 'leaf', 'bush2', 'bush', 'glossy', 'fig', 'broad'] }, ball: { r: 0.17 }, flag: { high: 4.6 }, paint: [0.10, 0.30, 0.42], photo: { at: [0.02, 0.56, 0.83], turn: 0.25 },
  },
};
