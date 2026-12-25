// THE WORMHOLE LAB'S PLAN, as numbers only (no three.js, so the tests read it as it is): plan B, the one the game's maker
// picked. Metres; x to the right, z down the page (toward the control room's side), y up, the floor at y = 0. Every wall
// is on the station kit's grid: 2 m panels, rooms 3 m high, storeys 4 m apart, the tall machine room 7 m.
export const PLAN = {
  // the cut: a sphere (its radius, its middle)
  sphere: { r: 13, x: 0, y: 3.5, z: 0 },
  rooms: [
    { id: 'machine', name: 'Machine room', x: [-6, 6], z: [-6, 6], h: 7 },
    { id: 'control', name: 'Control room', x: [-2, 2], z: [6, 10], h: 3 },
    { id: 'closet', name: 'Closet', x: [2, 6], z: [6, 10], h: 3 },
    { id: 'store', name: 'Store room', x: [6, 14], z: [6, 10], h: 3 },
    { id: 'pump', name: 'Pump room', x: [-14, -2], z: [6, 10], h: 3 },
    { id: 'fab', name: 'Fabricator lab', x: [-14, -6], z: [-6, 6], h: 3 },
    { id: 'cap', name: 'Capacitor room', x: [6, 14], z: [-6, 6], h: 3 },
    { id: 'conf', name: 'Conference room', x: [-6, 6], z: [-20, -10], h: 3 },
    // (for looks: the way in from the yard, wholly outside the ball. Nobody walks into it, so it has no door in the list below)
    { id: 'lobby', name: 'Lobby', x: [18, 24], z: [-10, -4], h: 3 },
  ],
  // the hallway: a square loop 4 m wide, between these two rectangles
  hall: { id: 'hall', name: 'Hallway', outer: { x: [-18, 18], z: [-10, 14] }, inner: { x: [-14, 14], z: [-6, 10] }, h: 3 },
  // doors [x, z, 'h' (in a wall along x) or 'v' (along z), the rooms it joins]
  doors: [
    [0, -10, 'h', 'conf', 'hall'], [0, 10, 'h', 'control', 'hall'], [4, 10, 'h', 'closet', 'hall'], [10, 10, 'h', 'store', 'hall'],
    [-8, 10, 'h', 'pump', 'hall'], [-14, 0, 'v', 'fab', 'hall'], [14, 0, 'v', 'cap', 'hall'], [0, -6, 'h', 'machine', 'hall'],
  ],
  // the hallway's windows into the rooms beside it: the room, the wall they are in ('x': along x, at that z; 'z': along z, at
  // that x), from, to; and how high up the glass is, in all of them
  windows: [{ room: 'fab', ax: 'x', at: -6, from: -12, to: -8 }, { room: 'cap', ax: 'z', at: 14, from: -4, to: -1 }], pane: { y: [1.0, 2.34], side: 0.28 },
  // the lobby's two glass fronts, each a pair of glass doors that stay shut with a pane at each side: between the hallway and it, and
  // between it and the yard. The two places it is between, its wall as a window's, how high the glass goes, how far in from its ends
  fronts: [{ a: 'hall', b: 'lobby', ax: 'z', at: 18, from: -10, to: -6 }, { a: 'lobby', b: 'out', ax: 'z', at: 24, from: -10, to: -6 }], front: { y: 2.3, side: 0.5 },
  // the control room's window onto the machine room: x from, to, and its wall
  window: { x: [-2, 2], z: 6, y: [0.98, 2.62] },
  // the walk: conference room, hallway, control room (the window: `look` seconds before the experiment, `dark` after it), then
  // out of the door, and at the end of `open`, still on the lab's floor, the turn to look back begins; still walking, slower and
  // slower, along a gentle bend by way of `by` to `to`, off the floor on the grass; then a while standing there (`stand` seconds)
  walk: { eye: 1.65, speed: 1.4, inside: [[2.6, -16], [2.6, -12.4], [0, -11], [0, -8], [16, -8], [16, 12], [0, 12], [0, 7.45]], look: 5, dark: 5, open: [[0, 7.45], [0, 11.45]], by: [0, 13.8], to: [-1.5, 16.4], stand: 3.4 },
};
export const ROOF = { low: 4, tall: 8 };                 // the roofs' tops
export const FOOT = [{ x: [-18.2, 18.2], z: [-10.2, 14.2] }, { x: [-6.2, 6.2], z: [-20.2, -10.2] }, { x: [18.2, 24.2], z: [-10.2, -3.8] }];   // the building's footprint, its outside walls counted
export const inFoot = (x, z) => FOOT.some((f) => x > f.x[0] && x < f.x[1] && z > f.z[0] && z < f.z[1]);

// ── the sphere's rule ──
// is a point kept (inside the ball)?
export const kept = (S, x, y, z) => (x - S.x) ** 2 + (y - S.y) ** 2 + (z - S.z) ** 2 <= S.r * S.r;
// how far out the cut is at a height: the radius of the circle the ball makes there (0: the ball does not reach it)
export const radiusAt = (S, y) => Math.sqrt(Math.max(0, S.r * S.r - (y - S.y) ** 2));
// a box against the ball: 1 wholly inside, -1 wholly outside, 0 cut
export function sideOf(S, x0, y0, z0, x1, y1, z1) {
  let near = 0, far = 0;
  for (const [a, b, c] of [[x0, x1, S.x], [y0, y1, S.y], [z0, z1, S.z]]) {
    const lo = a - c, hi = b - c, m = Math.max(Math.abs(lo), Math.abs(hi)), n = lo > 0 ? lo : hi < 0 ? -hi : 0;
    near += n * n; far += m * m;
  }
  const rr = S.r * S.r;
  return far < rr - 1e-4 ? 1 : near > rr ? -1 : 0;
}
// what share of a room's floor comes through
export function floorShare(S, room, n = 80) {
  let k = 0; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (kept(S, room.x[0] + (i + 0.5) / n * (room.x[1] - room.x[0]), 0, room.z[0] + (j + 0.5) / n * (room.z[1] - room.z[0]))) k++;
  return k / (n * n);
}
export const roomOf = (id) => PLAN.rooms.find((r) => r.id === id);
// is a room whole, with its walls, floor, ceiling and roof and `spare` metres to go?
export const whole = (S, room, spare = 0.5) => sideOf(S, room.x[0] - spare, -1, room.z[0] - spare, room.x[1] + spare, room.h + 1, room.z[1] + spare) === 1;

// ── the walk, one from its start to its end: where the eye is `t` seconds into it, which way it looks, what it is doing, and
// whether the experiment has happened yet. It happens in front of the window, under a short white flash ──
const lens = (pts) => { let s = 0; const out = [0]; for (let i = 1; i < pts.length; i++) out.push(s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); return out; };
function along(pts, d) {
  const L = lens(pts); d = Math.max(0, Math.min(L[L.length - 1], d));
  for (let i = 1; i < pts.length; i++) if (d <= L[i] || i === pts.length - 1) { const k = (d - L[i - 1]) / (L[i] - L[i - 1]); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * k, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * k]; }
}
// (corners walked round, not turned on the spot: the point is the middle of a short stretch of the path)
function smooth(pts, d, w = 0.9) { const T = lens(pts).at(-1); let x = 0, z = 0; const n = 8, ww = Math.min(w, d, T - d); for (let i = 0; i <= n; i++) { const p = along(pts, d + ww * (2 * i / n - 1)); x += p[0] / (n + 1); z += p[1] / (n + 1); } return [x, z]; }
const ease = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
export const TURN = 4.8;                                   // seconds to turn round, at the window and again out in the open
// THE FLASH, seconds from the moment itself: up, held white (the building is swapped for what is left of it under it), and gone
export const FLASH = { up: 0.07, hold: 0.08, down: 0.45 };
const GO = 0.9;                                           // seconds to get up to walking speed, and to stop
// how far along a stretch L metres long at time t, setting off from a stand and stopping at its end; and how long it takes
const took = (L) => L / PLAN.walk.speed + GO;
function gone(t, L) { const v = PLAN.walk.speed, T = took(L); t = Math.max(0, Math.min(T, t)); return t < GO ? v * t * t / (2 * GO) : t > T - GO ? L - v * (T - t) ** 2 / (2 * GO) : v * (t - GO / 2); }
// out of the door: how far at time t, setting off from a stand; how long until the turn begins; and how long from there it goes on
// walking, slower and slower (so that there is no jolt between the two: the bend begins at the walk's own speed)
const off = (t) => { const v = PLAN.walk.speed; return t < GO ? v * t * t / (2 * GO) : v * (t - GO / 2); }, offFor = (L) => L / PLAN.walk.speed + GO / 2;
const slowing = () => { const W = PLAN.walk, a = W.open.at(-1); return 4 * Math.hypot(W.by[0] - a[0], W.by[1] - a[1]) / W.speed; };
// when it comes to the window, when the experiment happens, when it turns from the window, sets off for the door, begins to turn
// and look back as it comes out into the open, and ends
export function walkTimes() {
  const W = PLAN.walk, window = took(lens(W.inside).at(-1)), swap = window + W.look, turn = swap + W.dark, door = turn + TURN, back = door + offFor(lens(W.open).at(-1));
  return { window, swap, turn, door, back, end: back + TURN + W.stand };
}
// how white the flash is, 0 to 1: `d` seconds after the moment itself (before it: less than 0); and at a time along the walk
export function whiteAt(d) { const F = FLASH; return d < -F.up || d > F.hold + F.down ? 0 : d < 0 ? 1 + d / F.up : d < F.hold ? 1 : (1 - (d - F.hold) / F.down) ** 2; }
export const flashAt = (t) => whiteAt(t - walkTimes().swap);
const LOOK = { walk: -0.04, window: 0.09, back: 0.08 };    // how far up (+) or down the head is tipped
export function walkAt(t) {
  const W = PLAN.walk, T = walkTimes(), after = t >= T.swap, L = lens(W.inside).at(-1), Lo = lens(W.open).at(-1);
  const bob = (d, all) => Math.sin(d / 0.72 * Math.PI) * 0.012 * Math.min(1, d / 0.8, (all - d) / 0.8);
  if (t < T.window) {
    const d = gone(t, L), [x, z] = smooth(W.inside, d), p = smooth(W.inside, Math.min(d + 1.9, L));
    let dx = p[0] - x, dz = p[1] - z; if (Math.hypot(dx, dz) < 0.35) { dx = 0; dz = -1; }
    return { pos: [x, W.eye + bob(d, L), z], yaw: Math.atan2(-dx, -dz), pitch: LOOK.walk, after, stage: z < -10 ? 'the conference room' : z > 6.4 && z < 10 && Math.abs(x) < 2 ? 'the control room' : 'the hallway' };
  }
  const end = W.inside.at(-1), tip = (a, b, k) => a + (b - a) * ease(k);
  if (t < T.turn) return { pos: [end[0], W.eye, end[1]], yaw: 0, pitch: tip(LOOK.walk, LOOK.window, (t - T.window) / 1.6), after, stage: 'at the window' };
  if (t < T.door) return { pos: [end[0], W.eye, end[1]], yaw: -Math.PI * ease((t - T.turn) / TURN), pitch: tip(LOOK.window, LOOK.walk, (t - T.turn) / TURN), after, stage: 'turning to the door' };
  if (t < T.back) { const d = off(t - T.door), [x, z] = along(W.open, d); return { pos: [x, W.eye + bob(d, Lo + 3), z], yaw: -Math.PI, pitch: LOOK.walk, after, stage: 'out of the door' }; }
  // (out into the open: round to look back at the lab, the last few steps taken on the way)
  const a = W.open.at(-1), q = Math.min(1, (t - T.back) / slowing()), u = 1 - (1 - q) ** 2, [x, z] = [0, 1].map((i) => a[i] * (1 - u) ** 2 + 2 * W.by[i] * u * (1 - u) + W.to[i] * u * u), k = ease((t - T.back) / TURN), round = Math.PI + Math.atan2(PLAN.sphere.x - W.to[0], W.to[1] - PLAN.sphere.z);   // (round as far as the ball's middle)
  return { pos: [x, W.eye + bob(Lo + 3 * u, Lo + 3), z], yaw: -Math.PI - round * k, pitch: LOOK.walk + (LOOK.back - LOOK.walk) * k, after, stage: 'in the open, looking back' };
}
