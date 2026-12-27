// YOUR PARTNER SHOWS THE WAY: along the lab's own walk from the conference room to the control room (labs/wormhole/places.js), never
// further ahead than you can see, waiting and looking back if you stay behind. Plain numbers in the ground's plane, no page
// (tests/partner.test.mjs).
//   roundOff(points, r)      the walk with its corners rounded, so nobody turns on the spot: [[x, z], ...] every STEP metres
//   makeWay(points)          .long, .at(d) -> [x, z], .along(x, z) -> how far along the way the nearest point of it is
//   makeGuide(way, { on, doors })   (on: walked through its end with no stop, for makeArrive takes over there; doors: how far along the way
//                            each doorway is: nobody waits in one, or you could never get by) .step(dt, { me: [x, z], you: [x, z], sees(x, z) -> could you see someone standing there, pace })
//                            -> { to: [x, z] (a point just ahead of them on the way), v (how fast to walk to it), waits, done }
//                            They are walked there by the page as you are walked, stopped by the same walls and doors.
export const STEP = 0.1;
// speed: m/s, a walk, or up to `most` if you hurry; far: metres ahead of you (along the way) at which they stop, near: at which they go
// on; peek: how far ahead of them a place must be in your sight before they walk on to it; ahead: how far on the point they walk to is;
// ease: over how many metres they slow to their last place;
// door: metres before and after a doorway that are kept clear
// calm: hurried, they slow down again no quicker than this (m/s in a second), so that someone at their heels who goes by starts and stops does not
// set them walking and running by turns
export const LEAD = { speed: 1.5, most: 2.5, calm: 0.8, far: 5, near: 3.2, peek: 0.6, ahead: 0.5, ease: 0.9, door: [0.7, 1.5] };

const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
export function roundOff(points, r = 0.8) {
  const out = [points[0]];
  const line = (a, b) => { const n = Math.max(1, Math.round(len(a, b) / STEP)); for (let i = 1; i <= n; i++) out.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); };
  let at = points[0];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i], a = points[i - 1], b = points[i + 1], k = Math.min(r, len(a, p) / 2, len(p, b) / 2); if (k < 0.05) { line(at, p); at = p; continue; }
    const u = [p[0] + (a[0] - p[0]) * k / len(a, p), p[1] + (a[1] - p[1]) * k / len(a, p)], v = [p[0] + (b[0] - p[0]) * k / len(p, b), p[1] + (b[1] - p[1]) * k / len(p, b)]; line(at, u);
    const n = Math.max(3, Math.round(k * 1.6 / STEP)); for (let j = 1; j <= n; j++) { const t = j / n, s = 1 - t; out.push([s * s * u[0] + 2 * s * t * p[0] + t * t * v[0], s * s * u[1] + 2 * s * t * p[1] + t * t * v[1]]); } at = v;
  }
  line(at, points[points.length - 1]); return out;
}
export function makeWay(points) {
  const at = [0]; for (let i = 1; i < points.length; i++) at.push(at[i - 1] + len(points[i - 1], points[i])); const long = at[at.length - 1];
  return { points, long,
    at(d) { d = Math.max(0, Math.min(long, d)); let i = 1; while (i < at.length - 1 && at[i] < d) i++; const u = (d - at[i - 1]) / Math.max(1e-9, at[i] - at[i - 1]), a = points[i - 1], b = points[i]; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u]; },
    along(x, z) { let best = Infinity, d = 0; for (let i = 1; i < points.length; i++) { const a = points[i - 1], b = points[i], l2 = (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2, u = l2 ? Math.max(0, Math.min(1, ((x - a[0]) * (b[0] - a[0]) + (z - a[1]) * (b[1] - a[1])) / l2)) : 0, q = Math.hypot(a[0] + (b[0] - a[0]) * u - x, a[1] + (b[1] - a[1]) * u - z); if (q < best) { best = q; d = at[i - 1] + (at[i] - at[i - 1]) * u; } } return d; } };
}
export function makeGuide(way, { on = false, doors = [] } = {}) {
  const G = { d: 0, pace: 0, waits: false, waited: 0, done: false };
  G.step = (dt, { me, you, sees = () => true, pace = 0 }) => {
    const d = G.d = way.along(me[0], me[1]), ahead = d - way.along(you[0], you[1]), end = way.at(way.long), left = Math.hypot(end[0] - me[0], end[1] - me[1]);
    if (d > way.long - 0.5 && left < (on ? 0.6 : 0.1)) G.done = true; if (G.done) { G.waits = false; return { to: end, v: 0, waits: false, done: true }; }
    // (you further along the way than they are: never waited for; a place you could not see them at: not walked to)
    const next = way.at(d + LEAD.peek), hidden = ahead > 1.2 && !sees(next[0], next[1]); const between = doors.some((k) => d > k - LEAD.door[0] && d < k + LEAD.door[1]);
    G.waits = !between && (hidden || ahead > (G.waits ? LEAD.near : LEAD.far)); G.waited = G.waits ? G.waited + dt : 0;
    G.pace = Math.max(Math.min(LEAD.most, pace), G.pace - LEAD.calm * dt);
    const v = G.waits ? 0 : Math.max(LEAD.speed, G.pace) * (on ? 1 : Math.min(1, 0.2 + left / LEAD.ease));
    return { to: left < LEAD.ahead ? end : way.at(d + LEAD.ahead), v, waits: G.waits, done: false };
  };
  return G;
}
// THE LAST FEW STEPS, to a place beside you at the window: the first of `spots` you are not standing in, by a way the walls give (path(from, to)
// -> [[x, z], ...] or null); held up a while (you in the way), another is tried, and after a few tries they stay where they are. Never walked
// through anyone, never stuck pushing at someone.
//   makeArrive({ spots, path, there })   .step(dt, { me, you }) -> { to, v, done }      (there(p): may they stay at p? Not in the doorway: they go on trying)
export const ARRIVE = { yours: 0.55, stuck: 1.1, tries: 4, speed: 1.3 };
export function makeArrive({ spots, path, there = () => true }) {
  const A = { done: false, tries: 0, way: null, i: 0, best: Infinity, held: 0, next: 0 };
  const choose = (me, you) => {
    for (let k = 0; k < spots.length; k++) { const s = spots[(A.next + k) % spots.length]; if (Math.hypot(s[0] - you[0], s[1] - you[1]) < ARRIVE.yours) continue; const w = path(me, s); if (!w || !w.length) continue; A.next = (A.next + k + 1) % spots.length; A.way = w; A.i = 0; A.best = Infinity; A.held = 0; return true; }
    return false;
  };
  A.step = (dt, { me, you }) => {
    const stay = { to: me, v: 0, done: true }; if (A.done) return stay;
    if (!A.way || A.held > ARRIVE.stuck) { if (A.tries++ >= ARRIVE.tries || !choose(me, you)) { A.way = null; A.held = 0; if (there(me)) { A.done = true; return stay; } A.tries = 0; return { to: me, v: 0, done: false }; } }
    const W = A.way; while (A.i < W.length - 1 && Math.hypot(W[A.i][0] - me[0], W[A.i][1] - me[1]) < 0.28) { A.i++; A.best = Infinity; }
    const p = W[A.i], d = Math.hypot(p[0] - me[0], p[1] - me[1]); let left = d; for (let i = A.i + 1; i < W.length; i++) left += len(W[i - 1], W[i]);
    if (A.i === W.length - 1 && d < 0.1) { A.done = true; return stay; } if (d < A.best - 0.03) { A.best = d; A.held = 0; } else A.held += dt;
    return { to: p, v: ARRIVE.speed * Math.min(1, 0.25 + left / LEAD.ease), done: false };
  };
  return A;
}
// HELD UP ON YOUR WAY TO THEM: you walk straight at your partner while they lead, and something is between you (the table, the wall beside a door): after a moment of getting
// nowhere you are walked round it, for as long as you go on pushing toward them, and no longer than it is in the way. Let the key go, or turn off, and it is yours again at once.
//   makeWayRound({ plan })     plan(from, to) -> { step(ms) -> done, way: [[x, z], ...] or null }
//   .step(dt, { p: [x, z], wish: the way you push, a unit, or null, to: where they are, goal: where to go for them, clear(a, b): could you walk straight there }) -> null, or the way to go, a unit
// far: metres you should have got in `after` seconds of walking; toward: radians off them that still count as going to them; near: this near them nothing is done; stuck: seconds without getting on
export const HELD = { after: 0.6, far: 0.35, toward: 0.9, near: 1.5, corner: 0.25, stuck: 1.5, ms: 2 };
export function makeWayRound({ plan }) {
  const R = { way: null, i: 0, seek: null, at: null, t: 0, best: Infinity, held: 0 }; R.forget = () => { R.way = R.seek = R.at = null; R.t = R.held = 0; };
  R.step = (dt, { p, wish, to, goal, clear = () => false }) => {
    const d = len(p, to); if (!wish || d < HELD.near || (wish[0] * (to[0] - p[0]) + wish[1] * (to[1] - p[1])) / d < Math.cos(HELD.toward)) { R.forget(); return null; }
    if (R.way) {
      while (R.i < R.way.length && len(p, R.way[R.i]) < HELD.corner) { R.i++; R.best = Infinity; } if (R.i >= R.way.length || clear(p, to)) { R.forget(); return null; }
      const q = R.way[R.i], l = len(p, q); if (l < R.best - 0.03) { R.best = l; R.held = 0; } else if ((R.held += dt) > HELD.stuck) { R.forget(); return null; } return [(q[0] - p[0]) / l, (q[1] - p[1]) / l];
    }
    R.t += dt; if (!R.at || len(p, R.at) > HELD.far) { R.at = [...p]; R.t = 0; R.seek = null; } if (R.t < HELD.after) return null;
    R.seek ||= plan(p, goal); if (R.seek.step(HELD.ms)) { const w = R.seek.way; R.forget(); if (w && w.length) { R.way = w; R.i = 0; R.best = Infinity; } } return null;
  };
  return R;
}
