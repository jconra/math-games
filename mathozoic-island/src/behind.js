// HOW FAR BEHIND YOU THE VIEW MAY STAND, so that it never jumps into your head: plain numbers, no page (tests/behind.test.mjs).
//   pastThings(shapes, head, dir, want)     what of `want` metres is left past boulders, animals and people: { x, z, r, heading, half, top, thin }.
//       Something broad between you and the view brings it in before itself, begun while it is still to one side, so that it is no jump; something
//       thin passing between moves nothing, and neither does a person; but the view never stands inside one: there it comes in, only so far
//   pastWalls(reach, head, dir, want)       the same past the lab's walls: felt straight behind, close round that, and out to either side, where a
//       wall counts the less the further round it is: so as you turn, or walk by a corner, the view is already on its way
//   pastGround(height, head, dir, want)     the same past the land where it rises behind you
//   pastFence(walls, head, dir, want)       the same past a fence nobody sees over (labs/dino/fence.js bars, `wall`): the view stays on your side of it, however near you stand to it
//   riseBy(room)                            -> 0 to 1: with your back to such a fence there is no room behind you at all, so there the view goes up over your head instead of into it, and looks down a little
//   makeEase()                              .step(dt, to, nearer) -> metres: in and out as something with weight moves, never at once (nearer: how briskly in; BACK.soft where nothing solid asks for it)
export const BACK = { broad: 0.36, side: [0.08, 0.95], off: 0.32, thin: 0.42, ends: 0.55, least: 0.3, over: 0.3, margin: 0.24, spread: 0.26, round: [0.3, 0.62], per: 3.1, in: 17, out: 4.2, soft: 7 };
const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export function pastThings(shapes, head, dir, want) {
  const B = BACK, fl = Math.hypot(dir.x, dir.z); if (fl < 0.05) return want; const ux = dir.x / fl, uz = dir.z / fl, W = want * fl; let out = W;
  const round = (x, z, s) => {
    const dx = x - head.x, dz = z - head.z, a = dx * ux + dz * uz, r = s.r; if (a <= 0.05 || a - r > W + B.ends) return;
    let w = 1 - ss(...B.side, Math.abs(dx * uz - dz * ux) - r); if (w <= 0) return;
    if (s.top != null) w *= 1 - ss(0, 0.4, head.y + dir.y / fl * a - s.top);
    // (broad: before it. Thin, or a person: only if the view itself would stand in it)
    const wide = r >= B.broad && !s.thin; if (!wide) w *= ss(-B.ends, -0.1, a + r - W) * (1 - ss(B.thin, B.thin + 0.3, a - r - W)); else w *= 1 - ss(0.1, B.ends, a - r - W);
    out = Math.min(out, W + (Math.max(B.least, Math.min(W, a - r - (wide ? B.off : B.thin))) - W) * w);
  };
  for (const s of shapes) { round(s.x, s.z, s); if (s.half) { const hx = Math.sin(s.heading) * s.half, hz = Math.cos(s.heading) * s.half; round(s.x + hx, s.z + hz, s); round(s.x - hx, s.z - hz, s); round(s.x + hx / 2, s.z + hz / 2, s); round(s.x - hx / 2, s.z - hz / 2, s); } }
  return out / fl;
}
const o = { x: 0, y: 0, z: 0 }, d = { x: 0, y: 0, z: 0 };
export function pastWalls(reach, head, dir, want, solid = () => false, least = BACK.least) {
  const B = BACK, fl = Math.hypot(dir.x, dir.z) || 1, sx = -dir.z / fl, sz = dir.x / fl, len = want + B.margin; let t = reach(head, dir, len);
  for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { o.x = head.x + sx * a * B.spread; o.y = head.y + b * 0.14; o.z = head.z + sz * a * B.spread; if (!solid(o.x, o.y, o.z)) t = Math.min(t, reach(o, dir, len)); }
  for (const r of B.round) for (const s of [-1, 1]) { const c = Math.cos(r * s), n = Math.sin(r * s); d.x = dir.x * c + dir.z * n; d.y = dir.y; d.z = dir.z * c - dir.x * n; t = Math.min(t, reach(head, d, len) + r * B.per); }
  return Math.max(least, Math.min(want, t - B.margin));
}
// (how far a level line goes before a rounded bar: t, or len. A line that begins inside it is not counted; one that goes over its top is not stopped)
export function barTo(s, from, dir, len) {
  const ux = Math.sin(s.heading || 0), uz = Math.cos(s.heading || 0), px = from.x - s.x, pz = from.z - s.z, a = px * ux + pz * uz, c = px * uz - pz * ux, da = dir.x * ux + dir.z * uz, dc = dir.x * uz - dir.z * ux, H = s.half || 0, r = s.r; let t = Infinity;
  const e = Math.max(0, Math.abs(a) - H); if (e * e + c * c < r * r) return len; if (Math.abs(dc) > 1e-6) { const k = (Math.sign(c) * r - c) / dc; if (k > 0 && Math.abs(a + da * k) <= H) t = k; }
  const A = da * da + dc * dc; if (A > 1e-9) for (const m of [-H, H]) { const q = a - m, B = q * da + c * dc, D = B * B - A * (q * q + c * c - r * r); if (D < 0) continue; const k = (-B - Math.sqrt(D)) / A; if (k > 0) t = Math.min(t, k); } return t < len && (s.top == null || from.y + dir.y * t < s.top + 0.1) ? t : len;
}
export const FENCE = { least: 0.06, from: 1.5, full: 0.5, up: 1.0, tilt: 0.44 };       // (metres behind you: at the least; under which the view begins to rise, and has risen; how far up over where it was, and how much it looks down for that, radians)
export function pastFence(walls, head, dir, want) { if (!walls.length) return want; const l = pastWalls((o, d, len) => { let t = len; for (const s of walls) t = Math.min(t, barTo(s, o, d, t)); return t; }, head, dir, want, () => false, FENCE.least); return l; }
export const riseBy = (room) => 1 - ss(FENCE.full, FENCE.from, room);
export function pastGround(height, head, dir, want) {
  let was = 1; for (let i = 1, n = Math.ceil(want / 0.2); i <= n; i++) { const t = want * i / n, c = head.y + dir.y * t - BACK.over - height(head.x + dir.x * t, head.z + dir.z * t); if (c < 0) return Math.max(BACK.least, want * (i - 1 + Math.max(0, was) / (Math.max(0, was) - c)) / n); was = c; }
  return want;
}
export function makeEase(at = 2.6) { const E = { at, v: 0, set(v) { E.at = v; E.v = 0; }, step(dt, to, nearer = BACK.in) { const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n; for (let i = 0; i < n; i++) { const w = to < E.at ? nearer : BACK.out; E.v += (w * w * (to - E.at) - 2 * w * E.v) * h; E.at += E.v * h; } if (Math.abs(E.at - to) < 1e-4 && Math.abs(E.v) < 1e-3) { E.at = to; E.v = 0; } return E.at; } }; return E; }
