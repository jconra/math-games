// THE ROBOT MINER'S OWN NUMBERS (miner.js, minersum.js, minerbody.js). What it takes and the power it uses: rules_things.js BUILDINGS.miner; how much a place holds: labs/dino/ore.js HOLDS.
// The game's maker: "I want them to be pretty efficient, especially if the robot miner is built, then I want it to be usable at a site for a long time." Every number is a STAND-IN until he says.
export const MINER = {
  secs: 60,            // seconds of play for one piece of ore: a place of 400 lasts it nearly seven hours of play
  bin: 60,             // so many lie in its box at the most; then it waits
  reach: 1.12,         // metres from the rock's face to its middle
  aside: 0.3,          // it stands so far to the right in its square, its box to the left
  size: 1.9,           // how many metres long it is (his model is one long)
  moves: 0.45,         // the groove this far along, it steps after it and takes its box with it
  site: 3.5, snap: 9,  // from above: so near a place where ore is dug it can stand; so near the pointer finds the spot by itself
  packs: 9,            // metres from its box: one of yours standing there gets what you cannot carry in its pack
  near: 70,            // farther off than this it is not moved
};
