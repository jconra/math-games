// THE CANOE'S NUMBERS (canoe.js, canoesum.js). The game's maker, 2026-12-04: "I wasn't really thinking about having any water travel, but I suppose I could do a canoe." He made the canoe himself.
// Every number here is a STAND-IN, chosen to look right and tried out, unless words of his stand beside it. Metres, seconds, radians.
export const CANOE = {
  // his model is one long and 0.2 wide: this long two people sit a metre apart on his two benches, and the rim is where an arm goes over it
  long: 4.9, draft: 0.2,
  // WHERE IT CAN BE PUT, half on the land: from how far round the middle of the plan its places are marked, how far the water goes on before it, how high the land is that it lies on
  looks: 90, ways: 16 /* (headings tried at each place: by quarter turns a bank that runs aslant had none, and the near one at the lab was passed over for the far one) */, ahead: 5.4, deep: 0.3, up: 0.75, most: 10, wide: 700,          // (wide: so many square metres of water it must be able to get to: no puddle)
  // HOW FAST: one of you paddling, and what the other one adds; hurry: Shift. (Walking is 1.6, wading about half of that)
  alone: 1.62, both: 1.2, hurry: 1.3, turn: 0.62, back: 0.7, glide: 0.5,
  // A STROKE: seconds; strokes on one side before the other; how far behind yours your partner's comes; the paddle taken over to the other side
  stroke: 1.45, mate: 1.62, three: 3, over: 0.75, lifts: 0.5, rests: 0.6,
  // a river carries it: metres a second at the most, and for how steep it runs; steep: how much the water may fall along it and it still goes there
  river: [0.55, 2.4], steep: 0.5,
  // the island's edge: so far from it the waves begin to turn you back; and how hard at the last
  edge: [230, 90], waves: 2.6,
  // a rope bridge stops it where its boards hang lower than this over the water: over the heads of who sits in it, metres
  under: 1.5,
  // it rocks, calm and in a storm; it leans over with a stroke
  rock: [0.012, 0.055], leans: 0.03,
  // getting in and out: seconds; how deep the water may be beside the bench; how far your partner comes from; how long you wait for them; how far you shove it at the most
  steps: 2.5, wade: 0.62, comes: 22, waits: 11, shove: 2.6, walks: 0.62,
  // behind it: the view's distance beside walking, how far it looks down
  // (STAND-IN: nearer and higher than on foot, and the eye so much over your head, metres: one looks over the bow at where one is going)
  far: 1.4, tilt: 0.4, lookOver: 0.45,
  // your partner never goes in deeper than this to get to the front bench, metres: else they stay ashore
  mateDeep: 0.8,
  // LEFT FAR OFF: farther than this, and out of sight, for so many days, and it lies where it was first built again (it is never lost)
  lost: { far: 160, days: 1 },
};
