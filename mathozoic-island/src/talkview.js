// WHO IS SPEAKING IS IN THE PICTURE: while the four lines are said round the table (meeting.js) the view from behind you turns a little, slowly and with weight, until whoever
// speaks is seen, and no further; where it already shows them it stays as it is. It is yours from your first look round: then it never turns by itself again. (The game's maker, of the
// view in the experiment: "the view is yours, and you look round if you want to".) Plain numbers in the lab's plan (x right, z down the page to the door), no page.
//   bearing(q, view)          where in the picture across a place is seen: -1 the left edge, 1 the right; null: behind the view      view: { at: [x, z] where you stand, h: the way it looks, back, side: how far behind you and to your right it stands, half: tan of half its width }
//   headingFor(who, view, from)   the way to look that shows them all, [[x, z, how much it matters], ...]: as little from `from` as will do (null: from nowhere)
//   const T = makeTalkView(); T.step(dt, who, view) -> by how much to turn, radians; T.stop(): never again; T.v: how fast it turns now
// room: how much of the picture's half is good to be seen in; you: half the width of your own back, metres, which nobody is to be hidden behind; pace: radians a second at most; weight: how long it takes to set off and to come to rest, seconds; near: so nearly there that it does not set off
export const TURNS = { room: 0.72, you: 0.34, pace: 0.85, weight: 0.42, near: 0.04 };
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export function bearing([x, z], { at, h, back, side, half }) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = -fz, rz = fx, dx = x - (at[0] - fx * back + rx * side), dz = z - (at[1] - fz * back + rz * side), f = dx * fx + dz * fz; return f < 0.3 ? null : (dx * rx + dz * rz) / f / half;
}
// how badly each is seen: beyond the good part of the picture, or behind your own back, which stands before the middle of it
function badly(who, view) {
  let sum = 0; const mine = view.back > 0.6 ? [(-view.side - TURNS.you) / view.back / view.half, (-view.side + TURNS.you) / view.back / view.half] : null;
  for (const [x, z, k = 1] of who) { const b = bearing([x, z], view); if (b === null) { sum += k * 6; continue; } const out = Math.max(0, Math.abs(b) - TURNS.room), hid = mine && Math.hypot(x - view.at[0], z - view.at[1]) > 0.5 ? Math.max(0, Math.min(b - mine[0], mine[1] - b)) : 0; sum += k * (Math.min(6, out * 4) + hid * 5); }
  return sum;
}
export function headingFor(who, view, from = null) {
  let best = null; for (let i = -90; i <= 90; i++) { const h = (from ?? 0) + i * Math.PI / 90, s = badly(who, { ...view, h }) + (from === null ? 0.05 * who.reduce((a, [x, z, k = 1]) => a + k * Math.abs(bearing([x, z], { ...view, h }) ?? 3), 0) : Math.abs(i) * 0.012); if (!best || s < best.s - 1e-9) best = { s, h }; } return wrap(best.h);
}
export function makeTalkView() {
  let to = null, key = '', done = false; const T = { v: 0, get to() { return to; }, get over() { return done; }, stop() { done = true; T.v = 0; }, step(dt, who, view) {
    if (done) return 0; const k = who?.length ? who.map((q) => q.slice(0, 2).map((v) => v.toFixed(1)).join()).join(';') + view.half.toFixed(2) : ''; if (k && k !== key) { key = k; to = headingFor(who, view, view.h); if (Math.abs(wrap(to - view.h)) < TURNS.near) to = view.h; }
    if (to === null) return 0; const off = wrap(to - view.h), W = TURNS.weight, want = clamp(off / W * 0.7, -TURNS.pace, TURNS.pace); T.v += (want - T.v) * (1 - Math.exp(-dt / (W * 0.45))); if (Math.abs(off) < 0.002 && Math.abs(T.v) < 0.01) { T.v = 0; return 0; } return T.v * dt;
  } }; return T;
}
