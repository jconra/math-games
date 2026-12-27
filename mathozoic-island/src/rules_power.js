// POWER'S OWN NUMBERS (power.js, powerboard.js, crank.js, wheels.js, panels.js). What makes how much and what uses how much is rules_things.js (BUILDINGS makes, uses; LAB); here is only how long,
// how near and how bright. Every number is a STAND-IN until the game's maker says, unless his words stand beside it.
export const POWER = {
  drops: 0.75, comes: 1.3,     // too little: seconds from one thing going off to the next, and from one coming back to the next ("the lights drop out one section at a time": his words of the storm night)
  watts: 100, wattsFrom: 30,   // one on the board is so many watts; from this step of the school guide on the board and its question say watts (30: third grade)
  crank: { minutes: 6, wind: 9, turn: 1.25 },          // wound, it makes its 1 for so many real minutes; winding it full takes so many seconds, a turn of the handle so many
  // what a new game lets you see of the lab's own: the way home only once the message is on or has been sent (Home's own say, G.of.home, comes before this)
  board: { reach: 1.9 },      // metres from the desk at which its sign comes up
  wheel: { near: 9, deep: 0.35, flow: 0.12 },          // a wheel stands at most so many metres from the water, where it is so deep (metres), and runs so fast (metres a second)
};
