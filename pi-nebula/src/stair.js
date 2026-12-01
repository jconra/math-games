// A SHIP'S STEEP STAIR, WALKED AS IT LOOKS (the Medic's crew-door airstair: kit/ships/medic-built.js crewPanel). The
// game's maker, 2026-11-30, asked whether people should be able to walk up it (nobody could): "Make it walkable as it
// looks now: the game lets people climb a ship's stair this steep (a change to how walking works, only for this stair)".
// No three.js here: the rule's numbers, tried in node (tests/stair.test.mjs).
//
// WHY NOBODY COULD (WALLS_1.md, part 2): the stair is 60 degrees steep, its first tread 0.40 m off the floor where a
// step may rise 0.36 (src/walls.js BODY.stepUp), its treads 0.25 apart and only 0.14 m from one to the next along the
// floor. A body is felt at a ring 0.28 m round its feet, at 0.6, 1.0 and 1.45 m up, and for anything low in the way 0.2 m
// round: on so steep a stair the treads ahead are always in her shins and knees, and there is a gap of 2 to 4 cm between
// one tread and the next where no tread is under her at all.
//
// THE RULE, FOR THIS STAIR ALONE (walls.add(key, { stair }) : src/walls.js):
//   - its treads are laid for walking (stairPlates below): each tread's own top, level, carried out over the gap to
//     the next tread down, so the feet are always on a tread's own height (never in a gap, never on air beside it);
//   - a step onto them may rise as much as its first tread does (STAIR.up), more than anywhere else;
//   - A BODY MEETS IT AS A SOLID STAIR, ITS TOP THE LAID TREADS, AND SLIM ALONG IT (stairBlocks below; in place of its
//     own voxels, which the camera still meets): across it a body is as wide as anywhere (her half width each side of
//     her middle), along it only her middle counts. So nobody stands in it or under it, nor walks into its side; but
//     going up it her shins do not meet the next tread 0.14 m ahead, as a body felt 0.28 m round would on so steep a
//     stair. (A person on a stair this steep leans into it; her feet are on one tread, her knees by the next.)
//   - on it a body is as slim as in the ship's cabin (STAIR.r: its doorway is the cabin's narrow door; at the hull's
//     skin under the doorway a body 0.28 m round met the sill with the next step down);
//   - its treads are never "something low in the way" (a bed's top, a table's) to anyone;
//   - WALKED UP AT A SLANT, EASED ONTO IT (stairEase): someone at its foot whose middle is past a tread's end, walking
//     up it, is moved across toward its middle as they go (each stride partly across, never faster than a stride: as
//     a person is eased into a narrow door's opening, src/slide.js NUDGE), so a walk aimed a little off its middle
//     goes up it instead of past its foot: walking up it head on within STAIR.ease.aim, or stopped by it within
//     STAIR.ease.up.
// Beside it there is no tread: past its edge the floor is the ground, too far down to step to except from its lowest
// tread, so nobody walks up thin air beside it.
//
//   stairPlates(tris, opts) -> { plates: [x0,y0,z0, ...] (triangles, two a tread, facing up), treads: [{ y, from, to,
//       c0, c1 }] (each tread's height, and where its plate runs along the stair and across it), down: [dx, dz] (the
//       way down the stair, along the floor) } or null (no stair found)
//       tris: the stair's own triangles where it stands down (flat [ax, ay, az, bx, by, bz, cx, cy, cz, ...], the
//       world's frame); opts.level: how near straight up a tread's top faces (its normal's y over its length); opts.near:
//       how close two levels are to be one tread (m); opts.back: how far its top plate is carried back up toward the
//       doorway's sill (m)
//   stairMeets(S, x, y, z, r) -> 0: a body with its feet at (x, y, z) (the stair's own frame), half width r, is not on
//       the stair nor in its way; 1: in its way; 2: on it (its feet on its treads) (S: stairPlates' result)
//   treadReach({ first, over, floorAt, stepUp, stepDown }, from, ahead) -> false: someone on the ground at its foot,
//       their feet at `from` ({ y }), would step from there onto its treads (a point `ahead` ([[x, z], ...], just ahead
//       along their way) over them: over(x, z)) and a step from their height lands on none (floorAt, the walls', with
//       the stair's lift): its lowest tread (its height `first`) out of a step's reach, the ground fallen away at its
//       foot. True otherwise (on its treads already, or not about to step onto them)
//   stepOff(F, out, p, dt) -> p moved off a stair's patch ([x0, z0, x1, z1], the stair's own frame; out: [ox, oz], the
//       way down the stair along the floor, away from the ship) at an easy pace: out past its nearer side, or past its
//       far end if that is nearer, never toward the ship (the hangar's own way off a ship's way in: src/boarding.js
//       standClear)
// THE NUMBERS: up, the most a step onto its treads may rise (its first tread is 0.40 off the floor; a little more for
// a planet's ground); level, near, back: stairPlates' below; on: how near its top a body's feet are on it (m); side:
// how far past its treads' ends its rails stand (m); r: a body's half width on it (src/boarding.js CABIN_WALLS.r);
// ease: how far past a tread's end (m) and how near its foot along it (m) someone walking up is eased onto it, and how
// near straight up it their step must be (the cosine: stopped by it, up; walking on, aim)
export const STAIR = { up: 0.45, level: 0.97, near: 0.015, back: 0.06, on: 0.03, side: 0.04, r: 0.15, ease: { past: 0.7, foot: 0.7, up: 0.35, aim: 0.85 } };

export function stairPlates(tris, { level = STAIR.level, near = STAIR.near, back = STAIR.back } = {}) {
  // the tread tops: every triangle that faces straight up, sorted by its height
  const tops = [];
  for (let o = 0; o + 8 < tris.length; o += 9) {
    const ax = tris[o], ay = tris[o + 1], az = tris[o + 2], bx = tris[o + 3], by = tris[o + 4], bz = tris[o + 5], cx = tris[o + 6], cy = tris[o + 7], cz = tris[o + 8];
    const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, len = Math.hypot(nx, ny, nz);
    if (len < 1e-12 || ny / len < level) continue;
    tops.push({ y: Math.max(ay, by, cy), pts: [ax, az, bx, bz, cx, cz] });
  }
  if (tops.length < 2) return null;
  tops.sort((a, b) => b.y - a.y);
  // (one tread: tops within `near` of the one above them, its yellow nosing a few millimetres over its top)
  const levels = [];
  for (const t of tops) { const L = levels[levels.length - 1]; if (L && L.y0 - t.y < near) L.list.push(t); else levels.push({ y0: t.y, list: [t] }); }
  if (levels.length < 2) return null;
  // its height: the most of its top's area lies at (the tread's top, not its nosing's strip); its middle along the floor
  for (const L of levels) {
    let best = null, ba = -1, sx = 0, sz = 0, n = 0;
    const byY = new Map();
    for (const t of L.list) {
      const [ax, az, bx, bz, cx, cz] = t.pts, a = Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2, k = Math.round(t.y * 1000);
      const q = byY.get(k) || { a: 0, y: t.y }; q.a += a; byY.set(k, q); sx += ax + bx + cx; sz += az + bz + cz; n += 3;
    }
    for (const q of byY.values()) if (q.a > ba) { ba = q.a; best = q.y; }
    L.y = best; L.mx = sx / n; L.mz = sz / n;
  }
  // the way down it, along the floor: from the highest tread's middle to the lowest's
  const hi = levels[0], lo = levels[levels.length - 1];
  let dx = lo.mx - hi.mx, dz = lo.mz - hi.mz; const dl = Math.hypot(dx, dz); if (dl < 1e-6) return null;
  dx /= dl; dz /= dl;
  const cxv = -dz, czv = dx;   // (across it)
  for (const L of levels) {
    let t0 = Infinity, t1 = -Infinity, c0 = Infinity, c1 = -Infinity;
    for (const t of L.list) for (let i = 0; i < 6; i += 2) { const x = t.pts[i], z = t.pts[i + 1], a = x * dx + z * dz, c = x * cxv + z * czv; if (a < t0) t0 = a; if (a > t1) t1 = a; if (c < c0) c0 = c; if (c > c1) c1 = c; }
    L.t0 = t0; L.t1 = t1; L.c0 = c0; L.c1 = c1;
  }
  // each tread's plate: from the nosing of the tread above it (the top one: from a little back up toward the sill) down
  // the stair to its own nosing, across its own width; at its own top's height
  const plates = [], treads = [];
  levels.forEach((L, i) => {
    const from = i ? Math.min(levels[i - 1].t1, L.t0) : L.t0 - back, to = L.t1;
    const P = (a, c) => [a * dx + c * cxv, L.y, a * dz + c * czv];
    const A = P(from, L.c0), B = P(to, L.c0), C = P(to, L.c1), D = P(from, L.c1);
    // (wound to face up)
    const up = (p, q, r) => ((q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2])) > 0;
    for (const [p, q, r] of [[A, B, C], [A, C, D]]) plates.push(...(up(p, q, r) ? [...p, ...q, ...r] : [...p, ...r, ...q]));
    treads.push({ y: L.y, from: +from.toFixed(4), to: +to.toFixed(4), c0: +L.c0.toFixed(4), c1: +L.c1.toFixed(4) });
  });
  return { plates, treads, down: [dx, dz] };
}

// IN A STAIR'S WAY: across it (her middle less r to her middle plus r over its treads' width, its rails a little past
// them), and along it where her middle is (from the top tread's back to the lowest one's nosing), her feet more than
// STAIR.on under its top there. ON IT: her middle over a tread's plate and her feet within STAIR.on of its top. Its top
// along it: the tread whose plate her middle is over
export function stairMeets(S, x, y, z, r) {
  const [dx, dz] = S.down, a = x * dx + z * dz, c = x * -dz + z * dx, T = S.treads;
  if (!T.length || a < T[0].from || a > T[T.length - 1].to) return 0;
  for (let i = 0; i < T.length; i++) {
    const t = T[i]; if (a < t.from || a > t.to) continue;
    if (c + r < t.c0 - STAIR.side || c - r > t.c1 + STAIR.side) return 0;
    if (y < t.y - STAIR.on) return 1;
    return c >= t.c0 && c <= t.c1 && y <= t.y + STAIR.on ? 2 : 0;
  }
  return 0;
}

// ITS FIRST TREAD OUT OF REACH (src/rescued.js: walking along a way the walls are not asked, so someone whose next step
// is onto it would walk on at the ground's height in under it and into the ship's side): a step from their feet's
// height onto the nearest point ahead that is over its treads (the next step onto it; `ahead` nearest first) finds none
// (over: overTreads, a point of its own frame over a tread's plate, `inset` inside its ends: at an end's very edge the
// walls' floor may already be the ground)
export const overTreads = (S, x, z, inset = 0.02) => {
  const [dx, dz] = S.down, a = x * dx + z * dz, c = -x * dz + z * dx;
  return S.treads.some((t) => a >= t.from + inset && a <= t.to - inset && c >= t.c0 && c <= t.c1);
};
export function treadReach({ first, over, floorAt, stepUp, stepDown }, from, ahead) {
  if (from.y >= first - STAIR.on) return true;
  for (const [x, z] of ahead) {
    if (!over(x, z)) continue;
    const f = floorAt(x, z, from.y + stepUp, stepUp + stepDown, 1);
    return f !== null && f >= first - STAIR.on;
  }
  return true;
}
// OFF ITS PATCH (where it comes down, kept clear: someone standing there as it comes down, or beside it once it is down
// while others wait for the airlock it serves: src/planet/medicdown.js), as the hangar walks the player off a way in
// (src/boarding.js standClear): out past the patch's nearer side, or past its far end if that is nearer; never toward
// the ship. pace: m/s (standClear's)
export function stepOff(F, out, p, dt, pace = 1.4) {
  const [x0, z0, x1, z1] = F, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  const [ox, oz] = out, sx = -oz, sz = ox;
  const a = (p.x - cx) * sx + (p.z - cz) * sz, b = (p.x - cx) * ox + (p.z - cz) * oz;
  const side = Math.abs(sx) * hx + Math.abs(sz) * hz - Math.abs(a), end = Math.abs(ox) * hx + Math.abs(oz) * hz - b;
  const k = Math.min(pace * dt, Math.min(side, end) + 0.3), sg = a < 0 ? -1 : 1;
  if (side <= end) { p.x += sx * sg * k; p.z += sz * sg * k; } else { p.x += ox * k; p.z += oz * k; }
  return p;
}

// EASED ONTO IT: a body at (x, y, z) at its foot (on the floor there, within STAIR.ease.foot of its lowest tread's
// nosing, along it), its middle past a tread's end by up to STAIR.ease.past, stepping (sx, sz) up it (within the cone
// `cos`: STAIR.ease.up where its step was stopped, .aim where it was not) -> the way across toward its middle to move
// her ([ux, uz], a unit), or null
export function stairEase(S, x, y, z, sx, sz, cos = STAIR.ease.up) {
  const [dx, dz] = S.down, T = S.treads, L = T[T.length - 1]; if (!L) return null;
  const a = x * dx + z * dz, c = x * -dz + z * dx, st = Math.hypot(sx, sz);
  if (st < 1e-9 || -(sx * dx + sz * dz) < cos * st) return null;
  if (a < L.to - 0.05 || a > L.to + STAIR.ease.foot || y > L.y - STAIR.on) return null;
  const m = 0.03, past = c < L.c0 + m ? L.c0 + m - c : c > L.c1 - m ? c - (L.c1 - m) : 0;
  if (past <= 0 || past > STAIR.ease.past) return null;
  const sg = c < L.c0 + m ? 1 : -1;
  return [-dz * sg, dx * sg];
}
