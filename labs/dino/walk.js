// A WALKER AMONG TRUNKS AND ANIMALS (Mathozoic Island, slice 1): where a step ends when things stand in the way: he slides along them and never
// goes in. Plain arithmetic, no page (tests/walk.test.mjs).
//   things(near)                   what island.js near() gives, as shapes to walk round
//   step(x, z, dx, dz, shapes, r)  a step of (dx, dz) metres from (x, z) by someone r metres round: [x, z] where it ends
// A shape is { x, z, r } (a trunk) or { x, z, r, heading, half } (an animal: a capsule along the way it faces).
export const BODY = 0.3;
export function things({ trunks = [], animals = [] }) { return [...trunks, ...animals.filter((a) => a.air < 2).map((a) => ({ x: a.x, z: a.z, r: a.wide / 2, heading: a.heading, half: a.half }))]; }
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
    for (let q = 0; q < 6; q++) { let moved = false; for (const s of near) { const [m, ux, uz] = inside(s, x, z, r); if (m > 1e-9) { x += ux * m; z += uz * m; moved = true; } } if (!moved) break; }
    if (near.some((s) => inside(s, x, z, r)[0] > 0.01 && inside(s, x, z, r)[0] > inside(s, x0, z0, r)[0])) return [x0, z0];
  }
  return [x, z];
}
