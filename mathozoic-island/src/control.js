// IN THE CONTROL ROOM: when you have come in to watch, and where your partner stands while you are both in there. Plain numbers in the
// lab's own plan (labs/wormhole/plan.js: the room is 4 m square, its door in the middle of its south wall), no page (tests/control.test.mjs).
//   within(p)            in the room, its doorway counted
//   clearOfDoor(p, was)  in it, and the door can shut behind you (was: you were already; a little more is let pass, so it never flickers)
//   makeWatcher()        .step(dt, { p, speed, window }) -> true once you have come in to watch, wherever you stand to do it: at the window at
//                        once; else as soon as you stop, or have been in a short while, walking about
//   makeInside({ spots, path })   your partner's place in the room with you: .step(dt, { me, you, look }) -> { to, v, done }. The nearest of `spots` that
//                        keeps an arm's length from you, is not before your eyes and can be walked to without pushing past you (path(from, to, you, metres clear of
//                        you) -> [[x, z], ...] or null, or { step(ms) -> done, way }: worked out a little at a time; tight: you stand right in their
//                        doorway, so that only the closer way past you is looked for); another as soon as you come and stand by that one. None to be had: they stay, and look again
export const ROOM = { half: 2.15, back: 5.8, out: 10.05, shuts: [9.46, 9.72] };
export const IN = { still: 0.4, slow: 0.25, most: 1.8, near: 1.35 };
export const within = ([x, z]) => Math.abs(x) < ROOM.half && z > ROOM.back && z < ROOM.out;
export const clearOfDoor = ([x, z], was = false) => Math.abs(x) < ROOM.half && z > ROOM.back && z < ROOM.shuts[was ? 1 : 0];
// STOPPED IN THE DOORWAY: neither in nor out, where the door cannot shut and the test would wait for ever. Someone who stands there a moment with your
// partner already in takes the last two steps in by themselves; any key or thumb is theirs again at once.
//   makeStepIn() .step(dt, { p, moving, wanted }) -> null, or [x, z] to walk to
export const DOORWAY = { from: 9.3, to: 10.8, wide: 0.95, after: 0.8, goal: 8.9, aside: 0.25 };
export function makeStepIn() {
  const S = { secs: 0, to: null };
  S.step = (dt, { p, moving = false, wanted = true }) => {
    const D = DOORWAY, there = Math.abs(p[0]) < D.wide && p[1] > (S.to ? D.goal + 0.08 : D.from) && p[1] < D.to; if (moving || !wanted || !there) { S.secs = 0; S.to = null; return null; }
    S.secs += dt; if (!S.to && S.secs > D.after) S.to = [Math.max(-D.aside, Math.min(D.aside, p[0])), D.goal]; return S.to;
  };
  return S;
}
// AFTER YOU: you mean to go through the door and your partner is in it (they follow you out, and you have turned round): they step out of it on their
// own side, and stand clear till you are through or want it no more.
//   makeAfterYou() .step(dt, { you, wish, her }) -> null, or [x, z] to go to (their own place: stand).  wish: the way you push to go, [x, z], or null
export const AFTER = { ahead: 2.2, wide: 1.2, frame: 0.62, deep: 1.15, side: [0.68, 1.25], stand: [9.38, 11.2], line: [9.42, 10.7], in: 0.2, keeps: 0.8, most: 5 };
export function makeAfterYou() {
  const G = { on: false, z: 0, x: 0, t: 0, idle: 0 };
  G.step = (dt, { you, wish, her }) => {
    const A = AFTER, out = you[1] > 10, toward = wish && (out ? wish[1] < -0.4 : wish[1] > 0.4) && Math.abs(you[0]) < A.wide && Math.abs(you[1] - 10) < A.ahead;
    if (!G.on) {
      if (!toward || Math.abs(her[0]) > A.frame || Math.abs(her[1] - 10) > A.deep) return null;
      // (which side of the door they step to: the one they stand on, when they are in its very middle the one you come from the other side of; and to whichever hand is further from you)
      G.on = true; G.t = G.idle = 0; G.z = Math.abs(her[1] - 10) < 0.12 ? (out ? 0 : 1) : her[1] > 10 ? 1 : 0; G.x = Math.sign(Math.abs(her[0] - you[0]) > 0.1 ? her[0] - you[0] : her[0] || 1) * A.side[G.z];
    }
    G.t += dt; G.idle = toward ? 0 : G.idle + dt; if (G.idle > A.keeps || G.t > A.most) { G.on = false; return null; }
    // (first straight out of the frame, then aside)
    const clear = G.z ? her[1] > A.line[1] - 0.05 : her[1] < A.line[0] + 0.05, to = clear ? [G.x, A.stand[G.z]] : [Math.max(-A.in, Math.min(A.in, her[0])), A.line[G.z] + (G.z ? 0.08 : -0.08)]; return Math.hypot(to[0] - her[0], to[1] - her[1]) < 0.1 ? [...her] : to;
  };
  G.forget = () => { G.on = false; };
  return G;
}
// THE TEST, WATCHED: how your partner stands through it, by the seconds still to the flash (null: held): what they look at ('you', 'clock' or
// 'machine'), and how far their hand is out to the control they press (0 to 1): it is down on it as the charge begins
export const TEST = { settle: 1.8, looks: [[5.75, 'you'], [5.05, 'hand'], [3.7, 'clock'], [2.5, 'machine'], [1.75, 'you'], [-9, 'machine']], out: [5.7, 5.05], back: [4.75, 4.15] };
const ramp = (a, b, t) => { const k = Math.max(0, Math.min(1, (a - t) / (a - b))); return k * k * (3 - 2 * k); };
export function through(toFlash) { if (toFlash == null) return { look: 'machine', press: 0 }; return { look: TEST.looks.find((q) => toFlash > q[0])[1], press: ramp(...TEST.out, toFlash) * (1 - ramp(...TEST.back, toFlash)) }; }
export function makeWatcher() {
  const W = { here: false, secs: 0, still: 0 };
  W.step = (dt, { p, speed = 0, window }) => {
    if (!clearOfDoor(p, W.here || W.secs > 0)) { W.here = false; W.secs = W.still = 0; return false; }
    W.secs += dt; W.still = speed < IN.slow ? W.still + dt : 0;
    if (!W.here) W.here = Math.hypot(p[0] - window[0], p[1] - window[1]) < IN.near || W.still > IN.still || W.secs > IN.most;
    return W.here;
  };
  return W;
}
// apart: middles, metres (an arm's length); passes: how near you their way may go, and how near where there is no
// other; eyes: within so many radians of the way you look they are in
// front of your eyes, `far` metres off or nearer; crowd: seconds you stand too near before they move; again: seconds between tries;
// squeeze: you have stepped into their way since it was found, or are about to (where you will be in `sees` seconds as you walk now, `reach`
// metres at most), and it now goes so much nearer you than it was allowed: they stop short of you, slowing over `slows` metres; hurry: the
// most they walk, metres a second, to be out of your path when they are before you in it; clear: how near you a way may come that is taken
// only where nobody is passed (to the door after the flash): more than the arm's length the two of you keep of each other anyway (stops.js
// OUT.apart, 0.84 m), so that a way they take is one they can walk. In that narrow room there is seldom one while you stand in the middle of
// it, and then they let you go first; waits: but stand still so many seconds and (A.by, main.js) they go by you as near as the first of
// `passes`, so that somebody shows you where the door is
export const INSIDE = { apart: 0.9, crowds: 0.75, passes: [0.6, 0.36], eyes: 0.45, far: 2.2, crowd: 0.5, again: 0.5, stuck: 1.1, speed: 1.3, ease: 0.9, ms: 3, squeeze: 0.1, slows: 0.5, sees: 0.5, reach: 1.2, hurry: 2.2, clear: 0.95, waits: 4 };
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
// (how far a point is from the stretch you are on: from where you are to where you will be, `to`)
const off2 = (q, a, b) => { const vx = b[0] - a[0], vz = b[1] - a[1], L = vx * vx + vz * vz, t = L > 1e-9 ? Math.max(0, Math.min(1, ((q[0] - a[0]) * vx + (q[1] - a[1]) * vz) / L)) : 0; return Math.hypot(q[0] - a[0] - vx * t, q[1] - a[1] - vz * t); };
// (the way W ahead of `me` from its i-th point, against the stretch you are on: least, how near you it comes; here, how near you they are now;
// first, how far along it is to where it first comes within the nearness they keep of you)
export function wayAhead(me, W, i, you, off, to = you) {
  const here = off2(me, you, to), keep = Math.max(off, INSIDE.crowds); let least = here, first = null, gone = 0, a = me;
  for (let k = i; k < W.length && gone < 3; k++) { const b = W[k], l = len(a, b), n = Math.max(1, Math.ceil(l / 0.05));
    for (let j = 1; j <= n; j++) { const q = [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n], d = off2(q, you, to); if (first == null && d < keep) first = gone + l * j / n; if (d < least) least = d; }
    gone += l; a = b; }
  return { least, here, first: first ?? gone };
}
// (passes: how near you their way may go, as INSIDE.passes; one number only, and they never squeeze past you. keeps: the whole of a way they
// take keeps that far from you, the stretch it sets out on too, or at least goes no nearer you than they stand now: a way that would is no
// way, and with one that has come to (you have moved) they stand rather than walk on into you)
export function makeInside({ spots, path, passes = INSIDE.passes, keeps = false }) {
  const A = { done: false, spot: null, way: null, i: 0, best: Infinity, held: 0, near: 0, wait: 0, seek: null, was: null, vel: [0, 0], off: 0, gives: false, by: false };
  const worth = (s, me, you, look) => {                    // (how good a place is: less is better; null: not to be stood in)
    const d = len(s, you); if (d < INSIDE.apart) return null; const a = Math.atan2(s[0] - you[0], s[1] - you[1]), off = Math.abs(Math.atan2(Math.sin(a - look), Math.cos(a - look)));
    return len(s, me) + (off < INSIDE.eyes && d < INSIDE.far ? 4 * (1 - off / INSIDE.eyes) + 1 : 0);
  };
  // (a way taken: true; none to be had: false; still looking: null, a few thousandths of a second a picture, for a place that cannot be reached
  // takes long to be sure of)
  const choose = (me, you, look, tight) => {
    if (A.seek && A.seek.tight !== tight) A.seek = null;
    if (!A.seek) { const by = spots.map((s) => [worth(s, me, you, look), s]).filter((q) => q[0] != null).sort((a, b) => a[0] - b[0]); A.seek = { k: 0, plan: null, tight, list: (tight ? passes.slice(1) : A.by ? [...passes, INSIDE.passes[0]] : passes).flatMap((off) => by.map(([, s]) => [off, s])) }; }
    const S = A.seek; for (; S.k < S.list.length; S.k++, S.plan = null) {
      const [off, s] = S.list[S.k]; let w = [s]; if (len(s, me) >= 0.12) { S.plan ||= path(me, s, you, off); w = S.plan; if (w && w.step) { if (!w.step(INSIDE.ms)) return null; w = w.way; } }
      if (keeps && w && w.length) { const R = wayAhead(me, w, 0, you, off); if (R.least < Math.min(off, R.here) - 0.02) w = null; }
      if (w && w.length) { A.way = w; A.spot = s; A.off = off; A.gives = false; A.i = 0; A.best = Infinity; A.held = A.near = 0; A.done = false; A.seek = null; return true; }
    }
    A.seek = null; return false;
  };
  A.forget = () => { A.spot = A.way = A.seek = A.was = null; A.vel[0] = A.vel[1] = 0; A.done = false; A.wait = 0; };
  A.step = (dt, { me, you, look = 0, tight = false }) => {
    const stay = { to: me, v: 0, done: A.done };
    // (how you are walking, over the last moment: where you will be is part of where you are)
    if (A.was && dt > 0) { const k = Math.min(1, dt / 0.12); for (const j of [0, 1]) A.vel[j] += (Math.max(-4, Math.min(4, (you[j] - A.was[j]) / dt)) - A.vel[j]) * k; } A.was = [you[0], you[1]];
    if (A.done) { A.near = len(me, you) < INSIDE.crowds ? A.near + dt : 0; if (A.near < INSIDE.crowd) return stay; A.way = null; A.near = 0; }
    // (you have come to stand where they were going, or they are held up: somewhere else)
    if (A.way && (len(A.spot, you) < INSIDE.crowds || A.held > INSIDE.stuck)) A.way = null;
    if (!A.way) { A.wait -= dt; if (A.wait > 0) return { ...stay, done: A.done }; const got = choose(me, you, look, tight); if (!got) { if (got === false) A.wait = INSIDE.again; return { ...stay, done: A.done }; } A.wait = 0; }
    const W = A.way; while (A.i < W.length - 1 && len(W[A.i], me) < 0.28) { A.i++; A.best = Infinity; }
    const p = W[A.i], d = len(p, me); let left = d; for (let i = A.i + 1; i < W.length; i++) left += len(W[i - 1], W[i]);
    if (A.i === W.length - 1 && d < 0.1) { A.done = true; A.held = 0; return { to: me, v: 0, done: true }; } if (d < A.best - 0.03) { A.best = d; A.held = 0; } else A.held += dt;
    // (you have stepped into their way since it was found, or are about to: they do not push past you. Going on would bring them nearer your path
    // than they may go, so they give way: they stop short and stand until the way is clear again; stood long, they look for another. But before you
    // in your path and going your way, they step on out of it, as fast as you come)
    const sp = Math.hypot(A.vel[0], A.vel[1]), f = sp > 0.05 ? Math.min(INSIDE.sees, INSIDE.reach / sp) : 0, R = wayAhead(me, W, A.i, you, A.off, [you[0] + A.vel[0] * f, you[1] + A.vel[1] * f]), ok = A.off - INSIDE.squeeze;
    const before = sp > 0.3 && d > 1e-6 && R.here < ok && ((p[0] - me[0]) * A.vel[0] + (p[1] - me[1]) * A.vel[1]) / (d * sp) > 0.3 && (me[0] - you[0]) * A.vel[0] + (me[1] - you[1]) * A.vel[1] > 0;
    if (R.least >= ok || before) A.gives = false; else if (R.least < R.here - 0.05 && (R.here >= ok || sp > 0.3 || keeps)) A.gives = true;   // (too near you already and you standing: they walk on, away; never nearer, where nobody is passed)
    const room = A.gives ? Math.max(0, Math.min(1, (R.first - 0.06) / INSIDE.slows)) : 1, pace = INSIDE.speed * Math.min(1, 0.25 + left / INSIDE.ease);
    return { to: p, v: room > 0.02 ? (before ? Math.max(pace, Math.min(sp + 0.2, INSIDE.hurry)) : pace * room) : 0, done: false };
  };
  return A;
}
