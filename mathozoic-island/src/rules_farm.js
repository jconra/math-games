// THE GARDEN'S OWN NUMBERS (farm.js, farmsum.js): what is planted, how close, and what it gives. What a plant takes is rules_things.js BUILDINGS (bush, sapling); how long it grows is the island's,
// labs/dino/gather.js DAYS (a bush bears an hour of play after it was planted and each half hour after that; a tree is grown in two hours). Every number is a STAND-IN until the game's maker says.
export const FARM = {
  minutes: 30,                         // minutes of play in one of the island's days
  gives: { bush: 24, tree: 12 },       // berries on a bush you planted, twice a wild one's: its earth is dug and it has the light to itself; figs on a tree
  row: 1.6,                            // metres from one bush to the next in a row: near one that is there the next goes to its place in the row by itself
  tree: 4,                             // metres between two fruit trees at the least, and a tree and a bush: 2
  one: { bush: 2.6, tree: 6.5 },       // planted in one go, after one question: all the lights that stand no farther than this from one another
  stand: 0.6, presses: 2,              // metres you stand from it; how often your hand goes to the ground
  hold: 1.1,                           // math off: seconds the key is held
  still: 1.4, says: 6, by: 24,         // with the berries for a bush on you, standing still so many seconds on open ground, inside your fence or so many metres from the lab's door: "Plant a bush", for so many seconds
  trough: 60,                          // berries the feeding trough holds, as many as are drawn in it (a horned one eats six at a mouthful)
  // what each kind likes best, { horned: 'fig' }: nobody has said yet, so berries are for all of them and nothing reads this line. The simulation counts its food in berries (labs/ecosystem-rt/tamerules.js)
  likes: {},
};
