// WHERE A NAME LIES in the view from above (base.js): outside the yard you build in, beside its place, with a thin line to it, and never on another. Plain sums in the picture's own points
// (x right, y up from its middle), for no page. A name whose yard is so large in the picture that the line would be a long one stays where it was: there is room in it then.
//   aside(item, yards, room, put, most) -> [x, y, line], or null where there is no room at all
//     item: { at: [x, y] where it would lie, from: [x, y] its place, w, h: half its width and height }      yards: [[[x, y], ...], ...] each a ring      room: { left, right, top, foot }
//     put: [[x, y, w, h], ...] the names that lie already      most: how long a line may be      line: is one wanted
//   edgeOf(at, w, h, from) -> [dx, dy]   from a name's middle to its edge, on the side where its place is
const inside = (P, x, y) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) c = !c; return c; };
// (a side of a yard through a box: what is left of it between the box's edges, cut one after another)
const cuts = (a, b, x, y, w, h) => { let t0 = 0, t1 = 1; const dx = b[0] - a[0], dy = b[1] - a[1]; for (const [p, q] of [[-dx, a[0] - x + w], [dx, x + w - a[0]], [-dy, a[1] - y + h], [dy, y + h - a[1]]]) { if (Math.abs(p) < 1e-9) { if (q < 0) return false; continue; } const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); if (t0 > t1) return false; } return true; };
export const onYard = (P, x, y, w, h) => inside(P, x, y) || P.some((p, i) => cuts(p, P[(i + 1) % P.length], x, y, w, h));
const TURNS = [0, 0.3, -0.3, 0.6, -0.6, 1, -1, 1.5, -1.5, 2.1, -2.1, 3], LINES = [0, 30, -30, 60, -60, 90], STEP = 10, CLEAR = 4, TURN = 26;
const large = (P, most) => { const X = P.map((p) => p[0]), Z = P.map((p) => p[1]); return Math.min(Math.max(...X) - Math.min(...X), Math.max(...Z) - Math.min(...Z)) > most * 1.6; };
export function aside({ at, from, w, h }, rings, room, put, most) {
  const yards = rings.filter((P) => !large(P, most));          // (a wall round everything is no yard to keep clear: a pen in it is)
  const taken = (x, y) => put.some((q) => Math.abs(q[0] - x) < q[2] + w && Math.abs(q[1] - y) < q[3] + h), fits = (x, y) => x - w > room.left && x + w < room.right && y + h < room.top && y - h > room.foot, on = (x, y) => yards.find((P) => onYard(P, x, y, w + CLEAR, h + CLEAR));
  const near = (free) => { const dy = LINES.find((d) => !taken(at[0], at[1] + d) && (!free || !on(at[0], at[1] + d))); return dy === undefined ? null : [at[0], at[1] + dy, false]; };
  const Y = on(...at), as = !Y && near(true); if (as) return as; if (!yards.length) return near(false);
  const P0 = Y || yards[0], X = P0.map((p) => p[0]), Z = P0.map((p) => p[1]), c = [(Math.min(...X) + Math.max(...X)) / 2, (Math.min(...Z) + Math.max(...Z)) / 2], a0 = Math.hypot(from[0] - c[0], from[1] - c[1]) < 6 ? Math.PI / 2 : Math.atan2(from[1] - c[1], from[0] - c[0]); let best = null, least = most;
  // (straight out from the yard's middle first; a turn from that costs a little)
  for (const t of TURNS) for (let r = STEP; r + Math.abs(t) * TURN < least; r += STEP) { const x = from[0] + Math.cos(a0 + t) * (r + w * Math.abs(Math.cos(a0 + t))), y = from[1] + Math.sin(a0 + t) * (r + h * Math.abs(Math.sin(a0 + t))); if (!fits(x, y) || taken(x, y) || on(x, y)) continue; best = [x, y, true]; least = r + Math.abs(t) * TURN; break; }
  return best || (Y ? near(false) : null);
}
export function edgeOf(at, w, h, from) { const dx = from[0] - at[0], dy = from[1] - at[1], k = Math.min(w / Math.max(1e-6, Math.abs(dx)), h / Math.max(1e-6, Math.abs(dy)), 1); return [dx * k, dy * k]; }
