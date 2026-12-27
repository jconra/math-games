// THE CHAIRS ROUND THE TABLE: how someone gets up from each of them, where they step out to, and the way from there to the door. Plain numbers in the lab's plan (metres, x
// right, z down the page to the door), no page (tests/who.test.mjs); rising.js does it, main.js sends your partner along the way. Only the chairs somebody can be picked in.
//   GETS_UP[seat]   { out: [[x, z], ...] from just before the chair, past it and into the open floor beside the table; stand: [x, z], where you stop when it is you; faces: the
//                   way you then look (toward the two who speak: the head researcher by his screen and the woman who reports), as `heading` has it }
//   narrow(x, z)    the place on that way where one of you would shut the other in
//   wayFrom(seat)   the way your partner leads from there, corner by corner, to where the lab's own walk begins (places.js WAY, its third corner)
//   aroundTable(seats) -> [[x, z], ...]   THE TABLE WITH ALL ITS CHAIRS AS ONE SMOOTH SHAPE to walk along (stops.js W.round): the line drawn tight round them all, a person's half
//                   width off. seats: [{ at: [x, z], heading }] in the plan. The gaps between the chairs lead nowhere: someone who walked straight at their partner across the
//                   table went in between two of them, and stood there with the key held for good (12 of the 20 pairs)
export const TABLE = { x: [-0.67, 0.67], z: [-17.6, -11.6], y: 0.75 };
// before: metres from the middle of the chair to where they stand up, their knees clear of the table; lane: how far from the table's middle your partner walks, past you if you stand there
export const UP = { before: 0.2, lane: 3.15 };
export const GETS_UP = {
  7: { out: [[1.06, -16.05], [1.5, -15.83], [2.3, -15.6]], stand: [2.5, -14.85], faces: -2.35 },
  6: { out: [[1.06, -15.55], [1.5, -15.83], [2.3, -15.6]], stand: [2.5, -14.85], faces: -2.35 },
  5: { out: [[1.33, -13.4], [1.75, -13.08], [2.3, -13.05]], stand: [2.45, -13.2], faces: -2.6 },
  1: { out: [[-1.06, -14.15], [-1.5, -14.45], [-2.3, -14.4]], stand: [-2.5, -13.75], faces: 2.5 },
  2: { out: [[-1.38, -14.72], [-1.75, -14.45], [-2.3, -14.4]], stand: [-2.5, -13.75], faces: 2.5 },
};
// between the table's end and the door two people have no room to go round each other: picked on opposite sides you can meet there, and your partner squeezes past you (stops.js W.tight)
export const narrow = (x, z) => Math.abs(x) < 2.2 && z > TABLE.z[1] - 0.8 && z < -9.2;
export const wayFrom = (seat) => { const G = GETS_UP[seat], s = Math.sign(G.stand[0]), end = G.out.at(-1); return [end, [s * UP.lane, end[1] + 0.75], [s * (UP.lane - 0.1), -12.5], [s * 1.95, -11.35]]; };
// (a chair's own size, from its middle: half its width, its back and its front edge (labs/wormhole/rooms/conf.js confChair, the widest of them); off: how far from all of it someone's middle stays)
export const CHAIR = { half: 0.32, back: 0.39, front: 0.28 }, OFF = 0.36;
export function aroundTable(seats) {
  const P = [[TABLE.x[0], TABLE.z[0]], [TABLE.x[1], TABLE.z[0]], [TABLE.x[1], TABLE.z[1]], [TABLE.x[0], TABLE.z[1]]]; for (const { at, heading } of seats) { const s = Math.sin(heading), c = Math.cos(heading); for (const a of [-CHAIR.half, CHAIR.half]) for (const b of [-CHAIR.back, CHAIR.front]) P.push([at[0] + c * a + s * b, at[1] - s * a + c * b]); }
  // (each corner as a small ring of points, so that the line round them all is that far off everywhere, and round at its corners)
  const Q = P.flatMap(([x, z]) => Array.from({ length: 16 }, (_, i) => [x + Math.cos(i * Math.PI / 8) * OFF, z + Math.sin(i * Math.PI / 8) * OFF])).sort((a, b) => a[0] - b[0] || a[1] - b[1]), cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const half = (list) => { const H = []; for (const p of list) { while (H.length > 1 && cross(H.at(-2), H.at(-1), p) <= 1e-9) H.pop(); H.push(p); } H.pop(); return H; }; return [...half(Q), ...half([...Q].reverse())];
}
