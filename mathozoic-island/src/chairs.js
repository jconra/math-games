// THE CHAIRS ROUND THE TABLE: how someone gets up from each of them, where they step out to, and the way from there to the door. Plain numbers in the lab's plan (metres, x
// right, z down the page to the door), no page (tests/who.test.mjs); rising.js does it, main.js sends your partner along the way. Only the chairs somebody can be picked in.
//   GETS_UP[seat]   { out: [[x, z], ...] from just before the chair, past it and into the open floor beside the table; stand: [x, z], where you stop when it is you; faces: the
//                   way you then look (toward the table and the door), as `heading` has it }
//   narrow(x, z)    the place on that way where one of you would shut the other in
//   wayFrom(seat)   the way your partner leads from there, corner by corner, to where the lab's own walk begins (places.js WAY, its third corner)
export const TABLE = { x: [-0.67, 0.67], z: [-17.6, -11.6], y: 0.75 };
// before: metres from the middle of the chair to where they stand up, their knees clear of the table; lane: how far from the table's middle your partner walks, past you if you stand there
export const UP = { before: 0.2, lane: 3.15 };
export const GETS_UP = {
  7: { out: [[1.06, -16.05], [1.5, -15.83], [2.3, -15.6]], stand: [2.5, -14.85], faces: -0.95 },
  6: { out: [[1.06, -15.55], [1.5, -15.83], [2.3, -15.6]], stand: [2.5, -14.85], faces: -0.95 },
  5: { out: [[1.33, -13.4], [1.75, -13.08], [2.3, -13.05]], stand: [2.45, -13.2], faces: -0.95 },
  1: { out: [[-1.06, -14.15], [-1.5, -14.45], [-2.3, -14.4]], stand: [-2.5, -13.75], faces: 0.95 },
  2: { out: [[-1.38, -14.72], [-1.75, -14.45], [-2.3, -14.4]], stand: [-2.5, -13.75], faces: 0.95 },
};
// between the table's end and the door two people have no room to go round each other: picked on opposite sides you can meet there, and your partner squeezes past you (stops.js W.tight)
export const narrow = (x, z) => Math.abs(x) < 2.2 && z > TABLE.z[1] - 0.8 && z < -9.2;
export const wayFrom = (seat) => { const G = GETS_UP[seat], s = Math.sign(G.stand[0]), end = G.out.at(-1); return [end, [s * UP.lane, end[1] + 0.75], [s * (UP.lane - 0.1), -12.5], [s * 1.95, -11.35]]; };
