// WHAT KEEPS THE NIGHT OFF THE BASE: every number of the campfire, the floodlight, the sensor tower, the electric fence, the lookout and the sonic turret (defence.js), plain data. What each takes to build
// is rules_things.js's. STAND-INS, all of it, but for what is marked as the game maker's own words: "With your power sums right, the floodlights and the electric fence hold through the storm. Come up short
// and the lights drop out one section at a time."
export const DEFENCE = {
  // when lamps come on by themselves: how dark it is (powersum.js dark, 0 day to 1 night; a storm by day is dark too), and when they go off again
  dusk: { on: 0.35, off: 0.22 },
  // ---- the campfire ---- (an hour of the island is 75 seconds: the two logs it is built with burn from nine in the evening to nine in the morning)
  fire: {
    log: 6, most: 24, laid: 12, low: 6,                                   // hours a log burns; the most that will go on; what it begins with; from when on it asks for wood first
    light: { reach: 11, power: 85, colour: [1, 0.46, 0.14], up: 0.95 },    // how far its light falls (metres), how bright, its colour, how high over the ground it is
    keeps: 7,                                                              // hunters do not come nearer than so many metres
    roast: { secs: 5, times: 2, berries: 5 },                             // something on a stick over it: so long, and it feeds so many times as much; berries go on so many at once
    sits: { from: 18.6, to: 23.5, near: 9, seat: 1.45 },                    // your partner sits down at it between these hours while you are so near; how far from its middle
  },
  // ---- the torch ---- (in the left hand; metres and seconds. It does not burn down)
  // a wild animal inside a closed ring (shutin.js): looked for so often; said by your partner after so many seconds inside, and shown over them so long
  shut: { looks: 1, after: 40, says: 5 },
  torch: {
    light: { reach: 8.5, power: 27, colour: [1, 0.48, 0.16] },              // most of a campfire's light (34), going with you
    rain: { light: 0.68, flame: 0.56, hiss: [1.6, 4.2] },                    // so much of its light and of its flame are left in the hardest rain; seconds between two hisses then
    keeps: { r: 4.5, force: 0.5 },                                           // hunters keep so far off it, and only so much of the time (a campfire: 7, always)
    grows: 0.3, catches: 0.7, out: 0.22,                                     // seconds: out of the fist and back; until it burns full; until it is out
    sets: 0.42, quick: 0.2, reaches: 0.2, takes: 0.36,                       // seconds: put in the ground beside you, in a hurry (a bow is drawn), the hand down to it, up with it again
    leaves: 1.7, near: 1.05,                                                 // you are so far from it: it goes out there and comes with you; from so near your hand takes it up again
    mate: 2, dusk: [0.45, 0.3],                                              // so many in the pack, and your partner takes one too; how dark it is when they take it out, and when they put it by
  },
  // ---- the floodlight ----
  flood: {
    tall: 4.4, tilt: 0.4,                                                  // metres from the ground to its lamp; how far down it looks (radians: its middle meets the ground some ten metres out)
    light: { reach: 30, power: 500, colour: [1, 0.93, 0.8], half: 0.46, soft: 0.3 },
    pools: [[5.5, 4], [12.5, 7]],                                           // where hunters will not go: [metres out in front of it, how wide round there]
    beam: { long: 13, dry: 0.055, wet: 0.17 },                              // the light in the air itself: so far, so strong in clear air and in rain
  },
  // ---- the sensor tower ----
  tower: {
    size: 2.25, far: 40, looks: 0.5, sounds: 3, again: 150,                  // metres tall; it knows of a hunter within so many metres; asks every half second; the alarm goes for so long, five blasts (the game's maker: it "could get annoying if it goes on too long or too often"); not again for so long, unless more come and it has been quiet a while
    light: { reach: 30, power: 420, colour: [1, 0.72, 0.4], half: 0.13, soft: 0.1 }, sweep: 0.55,       // its own narrow lamp follows the nearest; how fast its head goes round (radians a second)
  },
  // ---- the electric fence ---- (ELECTRIC pieces to 1 power, 1 copper a piece: rules_things.js)
  wire: { high: [0.36, 0.68], over: 0.2, out: 0.12, away: 45, harm: 1, rests: 0.6, reach: 2.6, each: 0.18 },       // two wires on its outer face, as a share of its height, and one over the top of it (metres above), which you see from inside too; how far they stand off it; how long what it stung stays away (seconds); a sting is a fright, not a wound; seconds between two stings of a piece; how near you stand to put it up; seconds from one piece to the next
  // ---- the lookout ----
  lookout: { floor: 2.75, wide: 2.4, deep: 2.0, rail: 0.95, climb: 1.5, sees: 1 },
  // ---- the sonic turret ----
  turret: { size: 2.0, far: 26, wide: 0.5, every: 6, turns: 1.6, away: 60, push: 2.2, harm: 0, winds: 0.55 },
};
// which side of the lab something is on, as you go out at its door: 'front' | 'back' | 'left' | 'right'. at, lab: { x, z }; out: the way out of the door [x, z]
export function sideOfLab(at, lab, out) { const dx = at.x - lab.x, dz = at.z - lab.z, f = dx * out[0] + dz * out[1], r = -dx * out[1] + dz * out[0]; return Math.abs(f) >= Math.abs(r) ? (f >= 0 ? 'front' : 'back') : r >= 0 ? 'right' : 'left'; }
export const SIDES = { front: 'in front of the door', back: 'behind the lab', left: 'left of the door', right: 'right of the door' };
// hours gone by between two readings of the island's clock (0 to 24, it goes round)
export const passed = (from, to) => { const d = (((to - from) % 24) + 24) % 24; return d > 18 ? 0 : d; };
// on or off by the dark: was it on, how dark it is now
export const atDusk = (was, dark, D = DEFENCE.dusk) => (was ? dark > D.off : dark > D.on);
