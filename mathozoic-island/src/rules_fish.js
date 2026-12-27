// FISHING, THE NUMBERS: plain data. All of it a STAND-IN until the game's maker says, but for what is his own: the food on Friendly is "Gathered, farmed, fished". What a fish weighs and how much it feeds
// you: rules_things.js GOODS.fish (2½ lb, 25: ten for each pound, so the sums on the card are true); how many fish there are, and how fast they come again, is the island's own simulation (labs/ecosystem-rt/fishing.js).
export const FISH = {
  speaks: 65,                    // your food under this, and an axe on you: your partner speaks of fishing at the first bank with fish; with a spear in your pack: whatever your food is
  look: 9,                       // how near a bank must be for its fish to be seen, metres
  use: 2.3,                      // how near you must be to where one stands to fish, metres
  out: 1.3,                      // how far out from your feet the spear goes into the water, metres
  deep: { least: 0.22, feet: 0.14 },     // water a fish can be in; and how deep you stand in it yourself at the most, metres
  step: 0.15,                    // water standing more than this higher or lower than the bank's is another water (over a fall, down a rapid): they do not go there
  high: 0.3,                     // a bank higher over the water than this is too high to reach down from
  under: 0.17,                   // how far under the surface the one lies that the spear goes to
  runs: 2.4, wades: 0.35,        // walking faster than this near them, or through water faster than that, and they are off
  off: [2.2, 4.5],               // seconds of quiet till each comes back, one sooner and one later
  rises: [2.5, 7],               // seconds from one of them touching the surface to the next
  hold: 2.2,                     // with the math off: seconds the key is held
  shown: 0.75,                   // how long the fish is looked at on the point before it goes up the light
  long: [0.42, 0.6],             // how long they are, metres
};
