// HOW AN ANIMAL STANDS ON A SLOPE: the sums. Plain JavaScript, no page and no three.js: tests/stand.test.mjs checks it.
//
// WHY. Every clip was made for flat ground, and the page set each body level at the ground's height under its middle. So on a
// rise the front of a long animal, its neck and its head were inside the hill, and on a fall they hung in the air: one animal in
// eleven had its head more than a hand's width in the ground, and as many their tail.
//
// WHAT IS HERE, for keepclear.js, which puts it on the rigs:
//   - leanOf: how a body leans along its length and across it, and how far it is set up or down, from the ground's height ahead,
//     behind, and to its two sides. A cliff's edge or foot counts only as steep as the ground on the other side of it, and the lean has a
//     most, reached softly.
//   - need: how far a point of the head or the tail is to be raised (or let down), from its height in the clip and its height over
//     the ground it is really over. Nothing on flat ground; begun well before it touches; for a mouth or a tail that is on the
//     ground in the clip, exactly as far as the ground there is higher or lower than the ground it stands on.
//   - reach: a neck or a tail as a row of joints seen from the side: the one bend that brings every point of it to where it
//     needs to be, shared among its joints.
//   - follow: a number that follows another smoothly: it neither jumps nor starts nor stops with a jerk.
export const DEG = Math.PI / 180;
export const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// (an animal's own number, 0..1, from its id: no two ease at the same pace, so a herd on one slope never moves as one)
export const own = (id, salt = 1) => { const x = Math.sin((id + 1) * 12.9898 + salt * 78.233) * 43758.5453; return x - Math.floor(x); };
// x up to a most, softly: as it is up to `from` of the most, then ever less, never past it
export function bound(x, most, from = 0.6) {
  const a = Math.abs(x), k = most * from; if (a <= k) return x;
  const y = k + (most - k) * Math.tanh((a - k) / (most - k)); return x < 0 ? -y : y;
}
// a number m = { x, v } that follows `to`, about tau seconds behind it: it sets off gently, comes in gently and never swings past a goal that
// stands still. Worked out exactly, so it is the same at any frame rate and never runs away on a long step. (A skip, or its first frame,
// dt Infinity: there at once; paused, dt 0: nothing moves)
export function follow(m, to, dt, tau) {
  if (dt === Infinity) { m.x = to; m.v = 0; return to; } if (!(dt > 0)) return m.x;
  const w = 2 / tau, d = m.x - to, k = m.v + w * d, e = Math.exp(-w * dt); m.x = to + (d + k * dt) * e; m.v = (m.v - w * k * dt) * e; return m.x;
}

// ---- the lean ----
// the most a body leans along its length and across it (radians)
export const MOST = { along: 32 * DEG, across: 20 * DEG };
// (what a slope counts for: fully up to WALK, the steepest a body walks on, less and less above it, nothing from CLIFF)
export const WALK = 0.9, CLIFF = 2;
export const counts = (slope) => 1 - smooth(WALK, CLIFF, Math.abs(slope));
// the slope (rise over run) to one side of a spot as a body stands to it, given the slope to the other side: as it is, but a cliff only as
// steep as the other side is. So on flat ground by a cliff's edge or its foot a body stands level, on a rise that ends in a cliff it comes
// level as it gets there, and in a narrow gully it stands on both its sides
export function tame(s, other) { const w = counts(s), a = Math.abs(s), b = Math.abs(other); return s * w + (1 - w) * (s < 0 ? -1 : 1) * (a < b ? a : b); }
// heights over the ground under the middle of its feet: hf and hh `d` metres ahead and behind, hl and hr `w` metres to its left and right (on
// four legs each the mean of its two feet there)
//   shares: { along, across, ends }: how much of the ground's slope the body takes on; and how much the spots ahead and behind are where its
//   feet are (four legs: 1; on two legs the feet are in the middle, and the spots only tell the slope); most: { along, across }
// -> out.pitch (radians, its front up +), out.roll (its left side up +), out.lift (metres the middle of its feet is set over the ground
//    there); and the ground's own slopes, out.along and out.side (rise over run, never over 1)
export function leanOf(out, hf, hh, d, hl, hr, w, shares, most = MOST) {
  const f = tame(hf / d, hh / d), h = tame(hh / d, hf / d), l = tame(hl / w, hr / w), r = tame(hr / w, hl / w);
  out.along = clamp((f - h) / 2, -1, 1); out.pitch = bound(Math.atan(out.along) * shares.along, most.along);
  out.side = clamp((l - r) / 2, -1, 1); out.roll = bound(Math.atan(out.side) * shares.across, most.across);
  // (in a hollow its feet stand higher than the ground between them, over a crest lower: evened out over its fore and hind feet)
  out.lift = shares.ends * clamp((f + h) / 2, -0.5, 0.9) * d;
  return out;
}

// ---- how far a point needs to move ----
//   c: its height over a flat ground in the clip; h: its height over the ground it is really over, as the body stands now;
//   m: how much air it is to keep under it, if the clip has that much; near: 0..1, how much it belongs on the ground (`onGround`)
//   -> metres up (+) or down (-)
export function need(c, h, m, near) {
  const e = c - h; if (e <= 0) return e * near;
  const f = c < m ? c : m, b = f > 0 ? f : 0, d = f - h;
  const r = d <= -b ? 0 : d >= b ? d : (d + b) * (d + b) / (4 * b);
  return r < e ? r : e;
}
// how much a head or tail whose lowest point is c over a flat ground in the clip is there for the ground itself (eating, drinking, asleep)
export const onGround = (c, m) => 1 - smooth(0.25 * m, 1.6 * m, c);

// ---- a neck or a tail, from the side ----
// `n` joints at (ju, jy), u metres out from its root along the way it points, each taking its share w of the bend; `k` points at
// (pu, py), each carried by joints 0..pj; pc: the point's height in the clip; ground(u, i): the ground's height under point i
//   long: how long it is, stretched out. A point that a bend hardly lifts (at the root, or straight under it on a neck hanging down) counts for
//   little or nothing: it is the body's to clear.
//   -> the whole bend that would do it (radians, + up): the least that leaves no point lower than it needs to be. It may be more than the neck
//   can do (up, down: up to half as much again is worked out): `bound` keeps it to that, and the body does the rest (keepclear.js).
const cosA = new Float64Array(16), sinA = new Float64Array(16), nu = new Float64Array(16), ny = new Float64Array(16), sureOf = new Float64Array(64), bendOf = new Float64Array(64);
export function reach(n, ju, jy, w, k, pu, py, pj, pc, ground, m, near, up, down, long, from = 0) {
  let phi = from;
  for (let pass = 0; pass < 4; pass++) {
    // (where the joints are with this bend: each turns all that lies beyond it)
    let a = 0; nu[0] = ju[0]; ny[0] = jy[0];
    for (let i = 0; i < n; i++) {
      if (i) { const du = ju[i] - ju[i - 1], dy = jy[i] - jy[i - 1]; nu[i] = nu[i - 1] + du * cosA[i - 1] - dy * sinA[i - 1]; ny[i] = ny[i - 1] + du * sinA[i - 1] + dy * cosA[i - 1]; }
      a += w[i] * phi; cosA[i] = Math.cos(a); sinA[i] = Math.sin(a);
    }
    let sure = 0, want = -Infinity;
    for (let i = 0; i < k; i++) {
      const j = pj[i], du = pu[i] - ju[j], dy = py[i] - jy[j], u = nu[j] + du * cosA[j] - dy * sinA[j], y = ny[j] + du * sinA[j] + dy * cosA[j];
      // (how much a little more bend lifts it)
      let lever = 0; for (let q = 0; q <= j; q++) lever += w[q] * (u - nu[q]); const f = smooth(0.1, 0.3, lever / long); sureOf[i] = f; if (f <= 0) continue; if (f > sure) sure = f;
      const g = ground(u, i); bendOf[i] = phi + (need(pc[i], py[i] - g, m, near) - (y - py[i])) / lever;
    }
    if (!sure) return 0;
    for (let i = 0; i < k; i++) { const f = sureOf[i] / sure; if (f > 0) { const t = f * bendOf[i] - (1 - f) * down; if (t > want) want = t; } }
    const d = clamp(want * sure, -down * 1.5, up * 1.5) - phi; phi += clamp(d, -0.5, 0.5); if (Math.abs(d) < 2e-3) break;
  }
  return phi;
}
