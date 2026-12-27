// FEET: turning on the spot with steps, and which way of going the legs use at a speed. Plain numbers, no page (tests/steps.test.mjs); people.js
// puts the shoes where this says (Pi Nebula's own leg sums, moves.js M.bed `crouch`).
//   gait(v, was)          'Walk' or 'Run': a walk hurried past what its stride can do slides its shoes, so past there they jog, and are back to a
//                         walk only a good deal slower, so that it never flickers between the two
//   makeTurn()            someone standing turned toward a heading:
//     .start(heading, feet, home, air)   feet: [left, right], where their ankles are now, in their own frame [m to their left, m ahead]. home: where those are when they stand
//                         at rest, for somebody stopped in the middle of a stride (left out: they stand well as they are): a foot far from there, or `air` metres off
//                         the ground, is brought home by its first step, the one in the air first, turn or no turn; else that knee stays drawn up for as long as they turn
//     .step(dt, to) -> { heading, feet: [{ x, z, up, heading }, ...], busy }     the body's heading now, and each foot in the frame the turn began in
//                         (x: m to the left, z: ahead, as they stood; up: m off the floor; heading: its toes' way), as far round as `to`
// One foot at a time: the one on the side they turn to steps round first, the other comes after it, no foot more than `most` in one step. A small
// turn needs none: the body turns over its standing feet.
export const STEP = { most: 0.95, small: 0.26, secs: 0.34, up: 0.075, pause: 0.03, walk: 2.05, back: 1.75, astray: 0.09, air: 0.03 };
export const gait = (v, was = 'Walk') => (v > (was === 'Run' ? STEP.back : STEP.walk) ? 'Run' : 'Walk');
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ss = (t) => t * t * (3 - 2 * t);
export function makeTurn() {
  const T = { busy: false, heading: 0, from: 0, own: [[0.1, 0], [-0.1, 0]], foot: [0, 0], lift: null, wait: 0, out: null, twist: 0, home: null, astray: [0, 0], air: [0, 0] };
  // (a foot at its own place under a body that faces a (from the start), in the frame the turn began in: left is +x, ahead +z)
  const at = (i, a) => { const [l, f] = T.own[i], c = Math.cos(a), s = Math.sin(a); return [l * c + f * s, f * c - l * s]; };
  T.start = (heading, feet, home = null, air = [0, 0]) => { T.home = home; T.astray = [0, 1].map((i) => (home ? Math.hypot(feet[i][0] - home[i][0], feet[i][1] - home[i][1]) : 0)); T.air = home ? [...air] : [0, 0]; for (const i of [0, 1]) if (T.astray[i] < STEP.astray && T.air[i] < STEP.air) T.astray[i] = T.air[i] = 0; if (!(T.astray[0] + T.astray[1] + T.air[0] + T.air[1] > 0)) T.home = null; T.busy = true; T.from = T.heading = heading; T.own = feet.map((f) => [...f]); T.foot = [0, 0]; T.lift = null; T.wait = 0; T.twist = 0; T.out = null; };
  T.step = (dt, to) => {
    const want = wrap(to - T.from), full = T.body ?? 0; let goal = want; if (Math.abs(goal - T.twist) > Math.PI) goal += goal < T.twist ? 2 * Math.PI : -2 * Math.PI;      // (round the way already begun)
    if (!T.lift) {
      T.wait -= dt; const off = [goal - T.foot[0], goal - T.foot[1]], far = Math.max(Math.abs(off[0]), Math.abs(off[1]));
      // (brought home first: the one in the air, else the one farther off)
      const lost = T.home && (T.astray[0] || T.astray[1] || T.air[0] || T.air[1]) ? (Math.abs(T.air[0] - T.air[1]) > 0.01 ? (T.air[0] > T.air[1] ? 0 : 1) : T.astray[0] > T.astray[1] ? 0 : 1) : -1;
      if (T.wait <= 0 && lost >= 0) { const d = off[lost]; T.lift = { i: lost, t: 0, a: T.foot[lost], b: T.foot[lost] + Math.sign(d) * Math.min(Math.abs(d), STEP.most), own: [...T.own[lost]] }; T.astray[lost] = T.air[lost] = 0; T.stepped = true; }
      else if (T.wait <= 0 && far > (T.stepped ? 0.06 : STEP.small)) {
        // (turning left, the left foot first; then whichever is further behind)
        const lead = goal > (T.foot[0] + T.foot[1]) / 2 ? 0 : 1, i = Math.abs(T.foot[0] - T.foot[1]) < 0.02 ? lead : Math.abs(off[0]) > Math.abs(off[1]) ? 0 : 1, d = off[i]; T.lift = { i, t: 0, a: T.foot[i], b: T.foot[i] + Math.sign(d) * Math.min(Math.abs(d), STEP.most) }; T.stepped = true;
      }
    }
    if (T.lift) { const L = T.lift; L.t = Math.min(1, L.t + dt / STEP.secs); T.foot[L.i] = L.a + (L.b - L.a) * ss(L.t); if (L.own) T.own[L.i] = L.own.map((v, j) => v + (T.home[L.i][j] - v) * ss(L.t)); if (L.t >= 1) { T.lift = null; T.wait = STEP.pause; } }
    // (the body over its feet, and turned on a little further than they, to `small` at most, for a small turn that takes no step)
    const mid = (T.foot[0] + T.foot[1]) / 2, body = mid + Math.max(-STEP.small, Math.min(STEP.small, goal - mid)), d = body - T.twist; T.twist += Math.sign(d) * Math.min(Math.abs(d), 3.4 * dt, Math.abs(d) * (1 - Math.exp(-9 * dt)) + 0.02 * dt);
    T.heading = wrap(T.from + T.twist); T.busy = !!T.lift || T.astray[0] + T.astray[1] + T.air[0] + T.air[1] > 0 || Math.abs(goal - T.twist) > 0.03 || (T.stepped && Math.max(Math.abs(goal - T.foot[0]), Math.abs(goal - T.foot[1])) > 0.06);
    T.out = [0, 1].map((i) => { const up = T.lift && T.lift.i === i ? STEP.up * Math.sin(Math.PI * T.lift.t) : 0, [x, z] = at(i, T.foot[i]), k = T.lift && T.lift.i === i ? Math.sin(Math.PI * T.lift.t) * 0.02 : 0; return { x: x + (i ? -k : k) * Math.cos(T.foot[i]), z: z + (i ? k : -k) * Math.sin(T.foot[i]), up, heading: T.from + T.foot[i] }; });
    if (!T.busy) T.stepped = false; return { heading: T.heading, feet: T.out, busy: T.busy };
  };
  T.stop = () => { T.busy = false; T.stepped = false; T.lift = null; };
  return T;
}
