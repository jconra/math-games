// YOUR PARTNER COMES WITH YOU, once the door has been opened: a few steps off, to one side of you where there is room, along your own
// tracks where there is not (through the door, round a trunk); never in step with you. Plain numbers in the ground's plane, no page
// (tests/follow.test.mjs): it says where to walk to and how fast; main.js walks them there as it walks you, stopped by the same things.
//   const F = makeFollow({ side })     side: +1 or -1, which side of you they like
//   F.step(dt, { you: { x, z, heading, speed }, me: { x, z }, slim, clear(ax, az, bx, bz) }) -> null (stand) or { x, z, v } to walk toward
// go: metres from you at which they set off, stop: at which they stand; beside, behind: their place by you as you walk (level with you, a
// little ahead for they always trail it a little: behind you they would be at the camera's elbow, at the picture's edge); slim: the same two on a screen held upright; room: they
// never come nearer than this; crumb: metres between your tracks kept; run: past this far off they run
export const FOLLOW = { go: 3.3, stop: 2.1, beside: 1.9, behind: -0.3, slim: [1.15, -1.0], room: 1.0, crumb: 0.35, crumbs: 400, run: 7, walk: 1.45, most: 4.7 };
export function makeFollow({ side = 1 } = {}) {
  const F = { going: false, tracks: [], side, v: 0, lost: 0 };
  F.forget = () => { F.tracks.length = 0; F.going = false; F.v = 0; };
  F.step = (dt, { you, me, slim = false, clear = () => true }) => {
    const T = F.tracks, last = T[T.length - 1];
    if (!last || Math.hypot(last[0] - you.x, last[1] - you.z) > FOLLOW.crumb) { T.push([you.x, you.z]); if (T.length > FOLLOW.crumbs) T.shift(); }
    const d = Math.hypot(you.x - me.x, you.z - me.z), seen = clear(me.x, me.z, you.x, you.z);
    if (F.going ? d < FOLLOW.stop && seen && you.speed < 0.3 : d > FOLLOW.go || !seen && d > 1.6) F.going = !F.going;
    if (!F.going) { F.v = 0; return null; }
    // their own place by you, if they can walk straight to it; else you, if in sight; else the last of your tracks they can walk to
    const s = Math.sin(you.heading), c = Math.cos(you.heading), [aside, back] = slim ? FOLLOW.slim : [FOLLOW.beside, FOLLOW.behind], spot = (k) => [you.x - s * back + c * aside * k, you.z - c * back - s * aside * k];
    let to = null; for (const k of [F.side, -F.side]) { const q = spot(k); if (clear(me.x, me.z, q[0], q[1]) && clear(q[0], q[1], you.x, you.z)) { to = q; if (k !== F.side) F.side = k; break; } }
    let direct = !!to;
    if (!to && seen && d > FOLLOW.stop) to = [you.x, you.z];
    if (!to) { for (let i = T.length - 1; i >= 0; i--) if (clear(me.x, me.z, T[i][0], T[i][1])) { to = T[i]; T.splice(0, Math.max(0, i - 1)); break; } if (!to) { F.lost += dt; to = T[0] || [you.x, you.z]; } else F.lost = 0; } else F.lost = 0;
    const left = Math.hypot(to[0] - me.x, to[1] - me.z);
    if (direct && left < 0.3 && you.speed < 0.3) { F.going = false; F.v = 0; return null; }
    if (d < FOLLOW.room && !direct) { F.v = 0; return null; }
    // (as fast as you, and a little faster the further off they are; easing to a stop at their place)
    const want = Math.min(FOLLOW.most, direct ? Math.max(you.speed + (left - 0.5) * 0.7, Math.min(1.1, left * 1.6)) : Math.max(FOLLOW.walk, you.speed * 0.9 + Math.max(0, d - FOLLOW.go) * 0.5));
    F.v += Math.max(-7 * dt, Math.min(4 * dt, Math.max(0, want) - F.v));
    return { x: to[0], z: to[1], v: F.v };
  };
  return F;
}
// NEVER IN STEP: two people walking beside each other at one speed fall into step, or out of it, by chance and stay there. `a` and `b`: how
// far each is through their walking clip, 0 to 1 (two steps to a clip). -> how much faster than the ground the follower's legs go just now
// (1: as fast), so that their feet come to land between yours: at most 5 in 100, which no eye sees as a slide
export function offStep(a, b, most = 0.05) {
  const between = (((b - a) * 2) % 1 + 1) % 1, off = between - 0.5;        // (0: together; 0.5: between each other's steps)
  return 1 - Math.max(-1, Math.min(1, off * 5)) * most * (Math.abs(off) < 0.12 ? 0 : 1);
}
