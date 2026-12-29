// THE DRYING RACK, its numbers (rack.js, racksum.js). Plain data. DECIDED 2026-12-28 ("maybe we should have a meat drying rack, but it might attract predators"); how much and how long: STAND-INS.
// What a piece gives and what a dried strip feeds: rules_things.js (RECIPES 'dried', 'driedfish'; GOODS). How far off it is smelt is the simulation's own (labs/ecosystem-rt/behaviour.js); how much oftener raptors come for it: rules_danger.js nights.smell
export const RACK = {
  // strips it holds: four on each of three poles [height, before or behind its middle], metres; how long a strip hangs, metres; hours of the island till it is dry (an hour is 75 seconds); kg of smell a strip has, and what a hunter eats at a bite
  poles: [[1.52, 0], [1.0, 0.24], [1.0, -0.24]], each: 4, wide: 1.36, long: 0.36, hours: 1.5, kg: 1,
  // how near you stand to it (metres); how long it is held with the math off, seconds
  reach: 1.8, ring: 1.1,
  // seconds: a strip unrolls over its pole; one is bitten off
  hangs: 0.45, bitten: 0.3,
};
export const HOLDS = RACK.poles.length * RACK.each;
