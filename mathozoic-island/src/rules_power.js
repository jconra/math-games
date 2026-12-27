// POWER'S OWN NUMBERS (power.js, powerboard.js, crank.js, wheels.js, panels.js). What makes how much and what uses how much is rules_things.js (BUILDINGS makes, uses; LAB); here is only how long,
// how near and how bright. Every number is a STAND-IN until the game's maker says, unless his words stand beside it.
export const POWER = {
  drops: 0.75, comes: 1.3,     // too little: seconds from one thing going off to the next, and from one coming back to the next ("the lights drop out one section at a time": his words of the storm night)
  watts: 100, wattsFrom: 30,   // one on the board is so many watts; from this step of the school guide on the board and its question say watts (30: third grade)
  crank: { minutes: 6, wind: 9, turn: 1.4, slack: 0.05, axle: 1.0 },          // wound, it makes its 1 for so many real minutes; winding it full takes so many seconds, a turn of the handle so many; as it runs the handle creeps back so many turns a second; the axle so high over the ground
  // what a new game lets you see of the lab's own: the way home only once the message is on or has been sent (Home's own say, G.of.home, comes before this)
  board: { reach: 1.9 },      // metres from the desk at which its sign comes up
  wheel: { least: 0.006, steep: 1.0, deepest: 1.75, dips: 0.4, bank: 3, looks: 140 },          // where a water wheel can stand: the river falls at least so many metres in one (a wheel does not turn in still water), at most so many along the whole wheel; its bed so deep at the most and so deep at the least; dry land within so many metres of its end; how far round the plan's view places for it are looked for
  solar: { from: 6.2, to: 17.8 },          // the hours of the island's day between which a panel makes its power: the sun is up (it rises at 6 and sets at 18)
  sounds: 45,                  // metres within which a wheel or a crank is heard
};
