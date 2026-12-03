// WHICH ROOMS ARE SEEN, THROUGH THE OPENINGS AS A PERSON SEES (polish 1; kit/layout.js updateZones draws the station's
// rooms by it). Plain numbers, no three.js, so tests/seethrough.test.mjs tries it in node. The game's maker, 2026-12-02:
// "I thought that the hallways themselves would be able to cull the appropriate hangers because you can't see into the
// hanger until you get to the end of the hallway. For example the medic hanger wouldn't need to load until you were
// 60-80% of the way towards it and at that point the terminal and explorer hangers could be removed from the scene."
//
// The room the eye is in is seen, with the whole screen to see through. Through each of its openings that shows on what
// it may be seen through (its face nearer the eye), the room beyond is seen, and what may be seen of the rooms past that
// is the part of the screen seen through that opening (where its two faces' rectangles overlap, ZONE_MARGIN wider), cut
// by the part it was seen through. So a room is seen only
// once its opening really shows through the openings before it, and the rooms behind the eye are not. A shut door in an
// opening: nothing seen past it. An opening within `near` metres of the eye: the room beyond seen, and seen through as
// the room the eye is in (the opening is round the eye).
//   roomsSeen({ start, portals, eye, pm, shut, margin, near }) -> Set of room ids
//     start: the room the eye is in; portals: [{ a, b, box: [[x0, y0, z0], [x1, y1, z1]], door? }]; eye: { x, y, z };
//     pm: the camera's projection times its view, 16 numbers by columns (three.js's Matrix4 elements); shut(P): whether
//     a shut door is in that opening
//   screenRect(box, pm, margin) -> [x0, y0, x1, y1] in the screen's -1..1 both ways (of the part of the box in front of
//     the eye), null wholly behind the eye; holeRects(box, pm, eye, margin): the parts an opening shows (below)
// ZONE_MARGIN: how much wider than its opening's own rectangle the part seen through it is (the station file's openings
// lie a little inside the doorways' frames; and a room coming into view is drawn a moment before it shows, never after).
// ZONE_DEPTH: the most openings looked through one past another; ZONE_PASSES: the most times one room is looked out of
// (each with what it was seen through), so a room seen through two openings at once is looked out of through both.
export const ZONE_MARGIN = 0.03, ZONE_DEPTH = 8, ZONE_PASSES = 4;
export const SCREEN = [-1, -1, 1, 1];
// (the box's corners, and its twelve edges: each a pair of corners one coordinate apart)
const EDGES = [];
for (let i = 0; i < 8; i++) for (const b of [1, 2, 4]) if (!(i & b)) EDGES.push([i, i | b]);
// (how near in front of the eye a point is counted (metres): the part of a box nearer than this, or behind the eye, is
// cut off where its edges cross this, as the camera's own near plane cuts what it draws)
const NEAR = 0.05;
export function screenRect(box, pm, margin = ZONE_MARGIN) {
  const [lo, hi] = box, e = pm, P = [];
  for (let i = 0; i < 8; i++) {
    const x = i & 1 ? hi[0] : lo[0], y = i & 2 ? hi[1] : lo[1], z = i & 4 ? hi[2] : lo[2];
    P.push([e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[3] * x + e[7] * y + e[11] * z + e[15]]);
  }
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, any = false;
  const add = (cx, cy, w) => { const sx = cx / w, sy = cy / w; if (sx < x0) x0 = sx; if (sx > x1) x1 = sx; if (sy < y0) y0 = sy; if (sy > y1) y1 = sy; any = true; };
  for (const p of P) if (p[2] >= NEAR) add(p[0], p[1], p[2]);
  // (an opening partly behind the eye: only its part in front, cut where its edges cross the near plane; a doorway beside
  // her, its far edge a hand in front of her, lies far off the side of the screen, not over all of it)
  for (const [a, b] of EDGES) {
    const A = P[a], B = P[b];
    if ((A[2] >= NEAR) === (B[2] >= NEAR)) continue;
    const t = (NEAR - A[2]) / (B[2] - A[2]);
    add(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, NEAR);
  }
  if (!any) return null;
  return [x0 - margin, y0 - margin, x1 + margin, y1 + margin];
}
// THE PARTS OF THE SCREEN AN OPENING SHOWS: an opening is a hole through a wall, its box as deep as the wall is thick.
// The room just past it is drawn if the opening's face nearer the eye shows on what it is seen through (that room's own
// floor and frame may lie inside the box, seen through that face alone). The rooms further on are seen through both its
// faces (the near side and the far side), so what may be seen of them is where the two faces' rectangles overlap (not
// the rectangle of the whole box, which seen slantwise takes in the wall's thickness too). The wall's thickness is the
// box's narrower way across the floor (x or z: the station's openings are all in upright walls); a box as deep as it is
// wide could be either, and is taken whole, as is one whose wall the eye stands in line with. A face wholly behind the
// eye: the other face alone.
//   holeRects(box, pm, eye, margin) -> { near: [x0, y0, x1, y1] or null, hole: [x0, y0, x1, y1] or null }
export function holeRects(box, pm, eye, margin = ZONE_MARGIN) {
  const [lo, hi] = box, d = [0, 1, 2].map((i) => hi[i] - lo[i]), k = d[0] < d[2] ? 0 : d[2] < d[0] ? 2 : -1;
  const e = k < 0 ? 0 : k === 0 ? eye.x : eye.z;
  if (k < 0 || (e >= lo[k] && e <= hi[k])) { const r = screenRect(box, pm, margin); return { near: r, hole: r }; }
  // (the faces' own rectangles, and the margin given to what they show: given to each face before they were cut by each
  // other, two faces far down a hallway, seen edge on, overlapped by their margins alone, and the hangar past a doorway
  // in the hallway's far end was drawn from the hallway's other end)
  const face = (v) => { const a = lo.slice(), b = hi.slice(); a[k] = b[k] = v; return [a, b]; };
  const rLo = screenRect(face(lo[k]), pm, 0), rHi = screenRect(face(hi[k]), pm, 0), grow = (r) => r && [r[0] - margin, r[1] - margin, r[2] + margin, r[3] + margin];
  const near = e < lo[k] ? rLo : rHi;
  return { near: grow(near || rLo || rHi), hole: grow(rLo && rHi ? cut(rLo, rHi) : rLo || rHi) };
}
// (two rectangles' overlap, or null; whether one lies within another; a box's distance from a point)
export const cut = (a, b) => { const r = [Math.max(a[0], b[0]), Math.max(a[1], b[1]), Math.min(a[2], b[2]), Math.min(a[3], b[3])]; return r[0] < r[2] && r[1] < r[3] ? r : null; };
const within = (a, b) => a[0] >= b[0] && a[1] >= b[1] && a[2] <= b[2] && a[3] <= b[3];
const boxDist = ([lo, hi], p) => Math.hypot(Math.max(lo[0] - p.x, 0, p.x - hi[0]), Math.max(lo[1] - p.y, 0, p.y - hi[1]), Math.max(lo[2] - p.z, 0, p.z - hi[2]));
export function roomsSeen({ start, portals, eye, pm, shut = () => false, margin = ZONE_MARGIN, near = 0.8 }) {
  const seen = new Set([start]), looked = new Map([[start, [SCREEN]]]), queue = [[start, 0, SCREEN]];
  while (queue.length) {
    const [id, d, through] = queue.shift(); if (d >= ZONE_DEPTH) continue;
    for (const P of portals) {
      const other = P.a === id ? P.b : P.b === id ? P.a : null; if (!other) continue;
      if (shut(P)) continue;
      let next;
      if (boxDist(P.box, eye) < near) { next = through; seen.add(other); }
      else {
        // (the room just past it: its near face; the rooms further on: through both faces)
        const R = holeRects(P.box, pm, eye, margin);
        if (!R.near || !cut(R.near, through)) continue;
        seen.add(other);
        next = R.hole && cut(R.hole, through);
      }
      if (!next) continue;
      const was = looked.get(other) || [];
      if (was.length >= ZONE_PASSES || was.some((w) => within(next, w))) continue;
      was.push(next); looked.set(other, was); queue.push([other, d + 1, next]);
    }
  }
  return seen;
}
