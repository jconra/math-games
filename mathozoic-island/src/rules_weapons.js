// THE WEAPONS: every number of theirs, plain data. All of it a STAND-IN until the game's maker says, but for what is his own: spear, axe, bow, rifle, gauss gun, each better than the last; none wears out; the gauss gun "once you
// get power"; "I think it could be possible to kill it. Maybe you would need a ballista."; hunting and aiming on Adventure and Scary only.
// harm: in the points of labs/ecosystem-rt/mindrules.js (a raptor has 40, a Triceratops about 420, a T. rex about 550; under 0.7 of it one runs, under 0.35 it limps off for good).
//   per       what flies falls 1 m in so many metres: the sum on the card, and the very path it flies (flight.js). 0: it does not fall
//   reach     metres it can be shot, and still does something;  sure: as far as it is worth trying (the easier questions speak of it)
//   darts     it takes sleeping darts too, instead of its own ammunition: no harm in them (labs/dino/darts.js how many an animal needs)
//   ammo      what one shot takes out of the pack, or null: `charge`: so many shots in it, filled at the power board
export const WEAPONS = {
  spear: { name: 'Spear', way: 'spear', harm: 15, per: 5, reach: 26, sure: 15, thick: 0.03, ammo: null, thrown: true, sound: 'spear', lands: 'arrow lands', zoom: 0.86 },
  // (no weapon at all, and there on Friendly too: held, aimed and thrown as the spear is. aimed: it goes where you look, its fall is thought of by itself. net.js)
  net: { name: 'Throwing net', way: 'spear', harm: 0, per: 3.4, reach: 13, sure: 9, thick: 0.12, ammo: null, thrown: true, net: true, aimed: true, sound: 'spear', zoom: 0.92 },
  bow: { name: 'Bow', way: 'bow', harm: 20, per: 20, reach: 110, sure: 60, thick: 0.02, ammo: 'arrow', darts: 'dart', sticks: 'arrow', sound: 'bow', lands: 'arrow lands', zoom: 0.8 },
  rifle: { name: 'Rifle', way: 'rifle', harm: 62, per: 100, reach: 300, sure: 200, thick: 0.02, ammo: 'round', darts: 'shortdart', sound: 'rifle', zoom: 0.55 },
  gauss: { name: 'Gauss gun', way: 'gauss', harm: 112, per: 0, reach: 400, sure: 300, thick: 0.05, ammo: null, charge: 12, sound: 'gauss', zoom: 0.55 },
};
// a stab with both hands: harm, how far before your middle its point comes (metres), and how far to either side it still meets something
export const STAB = { harm: 15, long: 2.35, wide: 0.55 };
// THE MACHETE (clear.js; wield.js 'slash'), no more than one hand's: harm, how near an animal's side must be, metres, and how far to a side of you. What a cut clears: `ahead` metres before you, `ring` metres round; `stems` blows for a
// clump of bamboo, a banana, a tree fern. STAND-INS
export const MACHETE = { harm: 20, long: 1.9, turn: 0.95, ahead: 1.15, ring: 1.05, stems: 2, tells: 3, held: 0.25 };
// A STUMP chopped out of the ground with any axe: so many swings for one this thick (its radius, metres), an iron axe half of them (rules.js swings.iron)
export const STUMP = { small: [0.12, 3], big: [0.7, 6] };
// two hits send a T. rex limping off for good, three bring it down
// the gauss gun at the power board ("the gauss gun needs the base's power"): how near you stand, metres; how much power the base must have to spare; seconds for each shot
export const GAUSS = { near: 2.6, needs: 1, each: 0.55 };          // STAND-INS
export const BALLISTA = { harm: 195, push: 1.5, per: 0, speed: 46, reach: 150, thick: 0.08, reload: 3.4, low: -4, high: 26, turn: 0.7, raise: 0.3, view: [0.45, 0.4] };          // (view: so far further to the side of you and higher the camera stands meanwhile, metres: you are not in front of what you aim at)
export const AIM = {
  sight: 'A',                                  // STAND-IN (?sight=): 'A' a dot, marks a metre apart under it, how far it is; 'B' a ring, nothing written; 'C' the way it will fly in dots of light
  walk: 1.15,                                  // (metres a second on foot while you aim)
  far: 0.62,                                   // (how near behind you the camera comes: a share of its distance on foot)
  cone: 0.075, look: 160,                      // (what you aim at: the animal nearest the middle of the sight, so far to a side of it at most (radians) and so far off (metres))
  every: 75, calm: 0.9,                        // (seconds from one question to the next at the least; and it is asked once the sight has been on one that has not seen you for so long)
  ahead: 2.2,                                  // STAND-IN (metres: an arrow or a spear goes so far at most before one that walks, to where it will be; a faster one has to be led by eye)
  dose: 12,                                    // (seconds from any question to the one about how many darts, which is asked once for each animal, at its first sight with darts in)
  threat: 16, lost: 3,                         // (metres: one that means you, nearer than this, puts the card away; seconds the right answer waits for the animal to come back into the sight)
  frees: 9,                                    // (seconds the weapon stays up by itself after the card, so that the answer can be used)
  touch: 0.2,                                  // (a thumb held on the button so long takes aim; let go before that: a stab, or nothing)
  tells: 3,                                    // (how often "hold the right button" is said when a weapon is taken in hand)
};
// what lies about: how many arrows stay where they stuck (a dial: quality.js), how near one is picked up, how long an arrow's line of light is
export const STUCK = { most: [6, 14, 30], reach: 1.7, glint: 7 };
export const TRAIL = [0, 0.5, 1];
// how far off a shot is heard by animals and frightens them (metres)
export const LOUD = { rifle: 60, dart: 25, gauss: 25, ballista: 30 };
// the ballista's own table of angles, painted on its side: how high it is raised for so many metres (round numbers of its true flight, flight.js angleFor)
export const TABLE = { from: 20, step: 20, to: 120 };
// the throwing net over an animal (net.js). STAND-INS, metres and seconds: `comes` the last of its way takes, to over the middle of the back, `clear` above it; `side` its middle may be to a side of an animal and still come down over it, not higher than
// `high` over its back; `beside` how near it falls beside one that then has it over it; `shakes` a big one takes to shake it off; `reach` you take it up from the ground, `off` from an animal; `seen` how far off it still moves; `deep` water you pull it in from
export const OVER = { side: 0.75, beside: 1.9, high: 1.5, comes: 0.26, clear: 0.42, shakes: 1.6, reach: 1.5, off: 2.2, seen: 70, deep: 0.8 };
