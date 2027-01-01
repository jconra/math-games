// THE STATIONS' OWN NUMBERS (placing.js, stations.js, station.js, crates.js). What a building takes and what is made where is rules_things.js; here is only how near, how long and how many.
// Every number is a STAND-IN until the game's maker says.
export const STATIONS = {
  reach: 1.7,          // metres from a building's side at which its sign comes up
  noFence: 25,         // with no fence round it, a station draws from the crates within so many metres
  fly: 0.5, every: 0.11,          // seconds a thing takes on its way over as light, and between two of them
  most: 14,            // so many figures fly at once at the most (twenty logs are not twenty figures)
  rise: 1.9,           // seconds a building takes to go from light to the thing itself
  back: 1,             // of what a building took, the share you get when it is taken down
  hold: 1.1,           // math off: seconds the key is held
  bench: { blows: 4, every: 0.62, sawn: ['board'], strokes: 6, each: 0.5, cord: 2.3 },          // at the workbench: so many blows for a batch, however many it makes, and seconds between them; what is sawn by hand instead (a hand saw's strokes; or the lab's circular saw in one go, so many seconds)
  // the lab's circular saw, found there (saw.js): so many cuts in a full battery, one for a thing built of cut logs and one for a batch of boards; seconds a cut in the charger; where it lies, in the lab's plan, and how high its plate
  saw: { holds: 12, secs: 5, at: [-11.9, 2.95], up: 0.92, turn: 0.5 },
  smelter: { secs: 20, waits: 12 },          // seconds a bar; so many bars lie there waiting at the most, the ones on their way counted
  sawmill: { secs: 8, waits: 60 },           // seconds a log, three boards each; so many boards lie there at the most
  fabricator: { secs: 4, waits: 40 },        // seconds a printing (a printing may be ten cartridges)
  still: { secs: 45, waits: 6 },             // seconds for a drink of clean water, and how many it keeps
  shut: 3.2,           // metres from a station at which its page goes away by itself
};
