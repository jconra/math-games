// YOUR ANIMALS, IN THE GAME: every number of tame.js and what goes with it (tamepage.js, mount.js, pack.js), plain data. What the animal itself does about people is the simulation's
// (labs/ecosystem-rt/tamerules.js). All of it is a STAND-IN till the game's maker says, but for what is marked as his.
export const TAME = {
  // how long it takes till one trusts you: by its size, a small one 3 handfuls, a Triceratops 8
  way: 'size',
  // how near its mouth the sign comes up (metres): for berries, for one of yours, and for why it will not eat just now
  near: { feed: 8, yours: 3.6, why: 4.5 },
  // how far from its nose you stop to hold the berries out: while it does not know you, and when it trusts you
  stand: [3.4, 1.7],
  // seconds: the ring with the math off; from a mouthful to the question, and to the next handful; how long you walk up to it at most
  ring: 1.2, ask: 0.9, next: 1.0, walk: 9,
  // the moment it trusts you, seconds: in all, and when its nose is at you
  moment: 5.2, nose: [0.5, 3.6],
  // one of yours that is hungry or hurt can be fed again: under these its second sign says so
  hungry: { food: 65, health: 90 },
  // names ready to be tapped (the first one free is offered by itself), and the most letters in one
  names: ['Clover', 'Pebble', 'Juniper', 'Biscuit', 'Thunder', 'Fern', 'Acorn', 'Bramble', 'Maple', 'Boulder', 'Pickle', 'Tumble', 'Sunny', 'Moss', 'Nugget', 'Willow', 'Rocky', 'Hazel', 'Copper', 'Dusty'], longest: 12,
  // the marker over one of yours: from so far off its name goes and only the tick is left (over.js has that), and dim nearer than this
  marker: { dim: 7, most: 6 },
  // going with you: farther behind than this, and out of your sight for so many seconds, it has caught up when you look again (as your partner does); where: so far behind you
  behind: { far: 55, secs: 12, at: [16, 26] },
};
