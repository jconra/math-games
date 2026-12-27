// YOUR PARTNER IS NEVER LEFT BEHIND, and never walks on the spot: what follow.js wants of them, carried out. Held up (they mean to walk and get
// nowhere) they stand, look for another way round (round.js) and go by it; so far back that they will not come up with you, they go on from a
// place on your own tracks behind you, where nobody sees it (follow.js leap). Plain numbers, no page (tests/comes.test.mjs).
//   const C = makeComes({ follow, clear })      follow: a makeFollow
//   C.step(dt, { you, me, slim, sight, inView(x, z), turning (they are stepping round where they stand), dry(x, z) (no water there to stand in), kept (a fence is between you and there is no way: through.js) }) -> { x, z, v } to walk toward, null (stand), or { leap: [x, z] } (put down there)
import { makeRound } from './round.js?v=1';
// held: seconds of meaning to walk and hardly moving (under `share` of the way they should have come) before it is taken for that; to and fro:
// moving, but in `span` seconds got no further than `gain` of the way they walked (up a bank, slid back, up again), with you a way off; rest: seconds
// before a new way is looked for where none was found; v: how fast they go round, at least
export const COMES = { held: 0.5, share: 0.3, span: 2.4, gain: 0.3, rest: 1.5, v: 1.5, reach: 13 };
export function makeComes({ follow, clear }) {
  const C = { way: null, i: 0, held: 0, v: 0, rest: 0, from: null, stuck: false, marks: [], far: 0, round: makeRound({ clear }), ways: 0, leaps: 0 }, len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const fresh = () => { C.from = null; C.held = 0; C.v = 0; C.marks.length = 0; C.far = 0; };
  C.forget = () => { C.way = null; C.round.on = false; fresh(); C.rest = 0; };
  C.step = (dt, { you, me, slim, sight = null, inView = () => true, turning = false, by = null, dry, kept = false }) => {
    const m = [me.x, me.z], far = len(m, [you.x, you.z]), f = follow.step(dt, { you, me, slim, clear, sight, by }), leap = follow.leap(dt, far, inView, dry, kept);
    if (leap && !inView(me.x, me.z)) { C.forget(); C.leaps++; return { leap }; }
    C.rest = Math.max(0, C.rest - dt);
    if (C.round.on) { const w = C.round.work(); if (w === null) return null; if (w === false) { C.rest = COMES.rest; return null; } C.way = w; C.i = 0; C.ways++; fresh(); }
    let go = f; if (C.way) {
      while (C.i < C.way.length && len(m, C.way[C.i]) < 0.16) C.i++;
      // (round it, or come up with you: as ever. Not sooner: what they were held by is what their eyes took for clear)
      if (C.i >= C.way.length || far < 2.4) { C.way = null; fresh(); } else go = { x: C.way[C.i][0], z: C.way[C.i][1], v: Math.max(COMES.v, Math.min(4.4, f ? f.v : 0)) };
    }
    if (!go || C.rest > 0 && !C.way && C.stuck) { if (!go) C.stuck = false; fresh(); return C.rest > 0 && C.stuck ? null : go; }
    // (what they meant to do since the last picture, and did)
    const meant = turning ? 0 : C.v * dt, came = C.from ? len(m, C.from) : meant; C.from = m; C.v = Math.min(go.v, Math.hypot(go.x - m[0], go.z - m[1]) / Math.max(dt, 1e-3)); C.held = meant > 0.004 && came < meant * COMES.share ? C.held + dt : Math.max(0, C.held - 2 * dt); C.stuck = false;
    let astray = false; if (meant > 0) { C.far += meant; C.t = (C.t || 0) + dt; if (!C.marks.length || C.t - C.marks[C.marks.length - 1][0] > 0.3) C.marks.push([C.t, m, C.far]); while (C.marks.length > 1 && C.t - C.marks[1][0] >= COMES.span) C.marks.shift(); const M = C.marks[0]; astray = far > 4 && C.t - M[0] >= COMES.span && C.far - M[2] > 1.6 && len(m, M[1]) < (C.far - M[2]) * COMES.gain; }
    if (C.held > COMES.held || astray) { fresh(); {
      // (held up: a way round to the furthest of your tracks that can be reached, or to you)
      if (C.way && C.i === 0) C.round.bars.push(C.way[0]); else C.round.bars.length = 0; if (C.round.bars.length > 6) C.round.bars.length = 0;
      C.stuck = true; C.way = null; const T = follow.tracks; let goal = null; for (let i = T.length - 1; i >= 0 && !goal; i--) if (len(T[i], m) < COMES.reach && len(T[i], m) > 1.2 && len(T[i], [you.x, you.z]) > 1.2) goal = T[i]; if (!goal && far < COMES.reach && far > 1.5) goal = [you.x + (m[0] - you.x) / far * 1.2, you.z + (m[1] - you.z) / far * 1.2];
      if (goal) C.round.begin(m, goal); else C.rest = COMES.rest; return null; } }
    return go;
  };
  return C;
}
