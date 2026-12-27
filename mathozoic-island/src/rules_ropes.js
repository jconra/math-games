// THE ROPE THINGS, every number of them, plain data: the lead rope (lead.js) and the rope bridge (bridge.js). All of it is a STAND-IN till the game's maker says, but for what is marked as his:
// "Anything that is rope related I think is probably better built in code."
export const ROPES = {
  // the rope itself, metres: half as thick as it is, and as stiff as a rope is over so many pieces (quality.js `ropeFine` has how many)
  thick: 0.014,
  lead: {
    // how far its nose is behind you as you go, and how much longer the rope is than the way from your hand to its neck then
    nose: 1.5, slack: 0.9,
    // seconds: the loop laid over its neck, the rope tied to a post, and untied or taken off
    loop: 1.1, tie: 0.9, off: 0.7,
    // how near a trunk or a post you can tie it to, metres from its side to you; how thin and how thick it may be (half); how high the knot is
    reach: 1.5, thin: 0.05, wide: 1.1, high: 0.95,
    // tied, the rope is so long (the animal's own length besides, so many times)
    tied: [3.2, 0.35],
    // tied, it eats what grows there: so much of its hunger an hour of the island's, and it is never thirstier than this (dew and leaves)
    grazes: 0.09, wet: 0.5,
    // a hunter so near and it pulls away from it; so near to the knot and not to you, your partner lets it go, but not with the hunter nearer to the knot than this
    afraid: 22, mate: 16, brave: 8,
  },
  bridge: {
    // metres: the shortest and the longest there is, how wide between its foot ropes, how high the hand ropes, from board to board
    least: 6, most: 24, wide: 0.86, rail: 1.05, step: 1 / 3, board: 0.2,
    // how far it hangs in the middle, a share of its length; how high its ends may differ, a share of its length; how high over the water it hangs at the least
    sags: 0.045, tilts: 0.22, clear: 0.35,
    // a post's own height and thickness (half)
    post: [1.3, 0.085],
    // what it takes: logs for the posts, and for each so many metres boards and rope
    logs: 4, each: 2, boards: 3, rope: 1,
  },
};
