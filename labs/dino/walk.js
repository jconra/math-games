// A WALKER AMONG TRUNKS AND ANIMALS (Mathozoic Island, slice 1): where a step ends when things stand in the way: he slides along them and never
// goes in. Plain arithmetic, no page (tests/walk.test.mjs).
//   things(near)                   what island.js near() gives, as shapes to walk round
//   step(x, z, dx, dz, shapes, r)  a step of (dx, dz) metres from (x, z) by someone r metres round: [x, z] where it ends
// A shape is { x, z, r } (a trunk) or { x, z, r, heading, half } (an animal: a capsule along the way it faces; a tree lying felled, along its trunk).
// Slice 2 puts what can be gathered after them, each with `top`, the height of its top in the world: boulders, fallen trees, and stumps. A STUMP is
// knee high and he can see over it, so it must not feel like a wall nobody can see: it is less wide to his feet than it is drawn (STUMP), and
// `low`: one who walks right at it is never stopped dead, he is let round it (step below).
export const BODY = 0.3, STUMP = 0.6, EGGS_IN = 0.6;
// Slice 3 puts a built fence's pieces last, rounded bars from post to post with a `top` too; an open gate is its posts and its leaf.
export function things({ trunks = [], animals = [], boulders = [], pieces = [], fallen = [], stumps = [], fences = [], built = [], nests = [] }) {
  return [...trunks, ...animals.filter((a) => a.air < 2).map((a) => ({ x: a.x, z: a.z, r: a.wide / 2, heading: a.heading, half: a.half })),
    ...boulders, ...pieces, ...fallen.map((f) => ({ x: f.x, z: f.z, r: f.r, heading: f.heading, half: f.half, top: f.top })), ...stumps.map((s) => ({ x: s.x, z: s.z, r: s.r * STUMP, top: s.top, low: true })), ...fences, ...nests.map((n) => ({ x: n.x, z: n.z, r: n.r * EGGS_IN, top: n.y + 0.2 })) /* (nests.js: the middle of one, where its eggs lie; its rim is walked on) */, ...built];          // (built: built.js, what stands at the base, bars as a fence's are)
}
// (WHAT STANDS STILL THERE, for whoever looks for a way before they walk it: no animal; and of the fences only the posts and the leaves of a gate that stands open. The rest of a fence, and a gate that is shut, they know from its plan)
export const still = (near) => things({ ...near, animals: [], fences: (near.fences || []).filter((s) => s.gate && s.open) });
// (how far (x, z) is inside a shape grown by r, and which way out: [metres, x, z])
export function inside(s, x, z, r) {
  let cx = s.x, cz = s.z; if (s.half) { const ux = Math.sin(s.heading), uz = Math.cos(s.heading), t = Math.max(-s.half, Math.min(s.half, (x - cx) * ux + (z - cz) * uz)); cx += ux * t; cz += uz * t; }
  const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); return [s.r + r - d, d > 1e-6 ? dx / d : 1, d > 1e-6 ? dz / d : 0];
}
export function step(x, z, dx, dz, shapes, r = BODY) {
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1)), near = shapes.filter((s) => Math.hypot(s.x - x, s.z - z) < s.r + (s.half || 0) + r + Math.hypot(dx, dz) + 1);
  for (let k = 0; k < n; k++) {
    const x0 = x, z0 = z; x += dx / n; z += dz / n;
    // (pushed out of each in turn, a few times over; between two that leave no room the step is not taken)
    for (let q = 0; q < 6; q++) { let moved = false; for (const s of near) { const [m, ux, uz] = inside(s, x, z, r); if (m > 1e-9) { x += ux * m; z += uz * m; moved = true; if (s.low && !q) { const l = Math.hypot(dx, dz) / n, on = (x - x0) * dx + (z - z0) * dz; if (on < 0.6 * l * l * n) { const side = -uz * dx + ux * dz >= 0 ? 1 : -1; x -= uz * side * l * 0.75; z += ux * side * l * 0.75; } } } } if (!moved) break; }
    if (near.some((s) => inside(s, x, z, r)[0] > 0.01 && inside(s, x, z, r)[0] > inside(s, x0, z0, r)[0])) return [x0, z0];
  }
  return [x, z];
}
