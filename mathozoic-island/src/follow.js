// YOUR PARTNER COMES WITH YOU, once the door has been opened: a few steps off, to one side of you where there is room, along your own
// tracks where there is not (through the door, round a trunk); never in step with you. Plain numbers in the ground's plane, no page
// (tests/follow.test.mjs): it says where to walk to and how fast; main.js walks them there as it walks you, stopped by the same things.
//   const F = makeFollow({ side })     side: +1 or -1, which side of you they like
//   F.step(dt, { you: { x, z, heading, speed }, me: { x, z }, slim, clear(ax, az, bx, bz), sight }) -> null (stand) or { x, z, v } to walk toward
//       sight: { eye: [x, z], yaw } where the picture is seen from and the way it looks: standing, they do not stay in the middle of it, nor close
//       before it, but go to a place beside you
//   F.behind: how long they have been held up or far behind you (s); F.leap(dt, far, seen(x, z)) -> a place on your tracks to go on from, when they
//       are so far back that they will not come up with you by themselves, there and here out of sight (else null)
// go: metres from you at which they set off, stop: at which they stand; enough: near enough to you, while you stand, if there is no way nearer; beside, behind: their place by you as you walk (level with you, a
// little ahead for they always trail it a little: behind you they would be at the camera's elbow, at the picture's edge); slim: the same two on a screen held upright; room: they
// never come nearer than this; crumb: metres between your tracks kept; run: past this far off they run
// (most: as fast as they run; late: faster still when they are this far behind)
import { freeView, beside } from './roundus.js?v=1';
export const FOLLOW = { go: 3.3, stop: 2.1, enough: 4, beside: 1.9, behind: -0.3, slim: [1.15, -1.0], room: 1.0, crumb: 0.35, crumbs: 400, run: 7, walk: 1.45, most: 4.7, late: [6, 5.8] };
// FAR BEHIND: further off than this for so long, they are put back on your own tracks, so far behind you, where you do not see it. kept: the same nearer by, after so many seconds in all, when a fence is between you and they have found no way round or through it (through.js: a big animal lies in the gateway)
export const FAR = { off: 24, secs: 2.5, back: [11, 26], kept: 15 };
// IN THE WAY of what you see: from the eye, nearer than `near` and within `wide` radians of the way it looks, or nearer than `far` and in the middle
// of it; or between you and what you look at; or `close` to you, wherever you look (from there any way that comes no nearer will do,
// and if there is no place beside you any place `clear` of you). aside: where else, radians round you from the way you look, and how far off. after: how long
// you have stood before they go there (s), or, if they are right before the eye, `soon`
export const SIGHT = { near: 1.75, wide: 0.8, far: 3.0, mid: 0.24, you: [0.42, 2.6], aside: [1.15, 1.5, 0.95, 1.9, 2.3], off: [1.7, 2.1, 1.35], after: 0.9, soon: 0.3, close: 0.9, clear: [1.4, 1.15] };
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function inTheWay({ eye, yaw }, you, x, z, more = 1) {
  const de = Math.hypot(x - eye[0], z - eye[1]), ae = Math.abs(turn(Math.atan2(x - eye[0], z - eye[1]) - yaw)), dy = Math.hypot(x - you.x, z - you.z), ay = Math.abs(turn(Math.atan2(x - you.x, z - you.z) - yaw));
  return (de < SIGHT.near * more && ae < SIGHT.wide * more) || (de < SIGHT.far * more && ae < SIGHT.mid * more) || (dy < SIGHT.you[1] * more && ay < SIGHT.you[0] * more);
}
// (how near a straight walk from a to b passes someone)
const past = (a, b, p) => { const dx = b[0] - a.x, dz = b[1] - a.z, l = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l)); return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z); };
export function makeFollow({ side = 1 } = {}) {
  const F = { going: false, tracks: [], side, v: 0, lost: 0, stood: 0, aside: null, behind: 0, kept: 0 };
  // (your tracks, kept too while something else says where they walk)
  F.track = (you) => { const T = F.tracks, last = T[T.length - 1]; if (!last || Math.hypot(last[0] - you.x, last[1] - you.z) > FOLLOW.crumb) { T.push([you.x, you.z]); if (T.length > FOLLOW.crumbs) T.shift(); } };
  // (dry: may they be put down there: your tracks run over a lake too, by canoe or on an animal's back)
  F.leap = (dt, far, seen, dry = () => true, kept = false) => { F.behind = far > FAR.off ? F.behind + dt : 0; F.kept = kept && far > FAR.back[0] ? F.kept + dt : 0; if (F.behind < FAR.secs && F.kept < FAR.kept) return null; const T = F.tracks, you = T[T.length - 1]; for (let i = T.length - 1; i >= 0; i--) { const d = Math.hypot(T[i][0] - you[0], T[i][1] - you[1]); if (d > FAR.back[1]) break; if (d > FAR.back[0] && !seen(T[i][0], T[i][1]) && dry(T[i][0], T[i][1])) { F.behind = F.kept = 0; T.splice(0, i); return [...T[0]]; } } return null; };
  F.forget = () => { F.tracks.length = 0; F.going = false; F.v = 0; };
  // (by: the big animal you ride, or are getting up on: roundus.js; and whatever they mean to do, the way from the eye to you is kept free)
  F.step = (dt, o) => freeView(o.me, o.by ? beside(F, dt, o) : walk(dt, o), { ...o, keep: F });
  const walk = (dt, { you, me, slim = false, clear = () => true, sight = null }) => {
    const T = F.tracks; F.track(you);
    const d = Math.hypot(you.x - me.x, you.z - me.z), seen = clear(me.x, me.z, you.x, you.z);
    // (you stand, and they are in the way of what you see: to a place beside you, the nearest that is not)
    F.stood = you.speed < 0.3 ? F.stood + dt : 0; if (F.stood === 0) F.aside = null;
    if (sight && F.stood > (Math.hypot(me.x - sight.eye[0], me.z - sight.eye[1]) < SIGHT.near ? SIGHT.soon : SIGHT.after) && !F.aside && d < 4 && (d < SIGHT.close || inTheWay(sight, you, me.x, me.z))) {
      let best = Infinity; for (const a of SIGHT.aside) for (const s of [1, -1]) for (const r of SIGHT.off) { const x = you.x + Math.sin(sight.yaw + a * s) * r, z = you.z + Math.cos(sight.yaw + a * s) * r, l = Math.hypot(x - me.x, z - me.z); if (l < best && !inTheWay(sight, you, x, z, 1.15) && clear(me.x, me.z, x, z) && past(me, [x, z], you) > Math.min(0.85, d - 0.02)) { best = l; F.aside = [x, z]; } }
      // (nowhere beside you, on a steep bank or in a gap, and right up against you: anywhere at all that is further off, the nearest first)
      if (!F.aside && d < SIGHT.close) for (const r of SIGHT.clear) for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8, x = you.x + Math.sin(a) * r, z = you.z + Math.cos(a) * r, l = Math.hypot(x - me.x, z - me.z); if (l < best && past(me, [x, z], you) > d - 0.02 && clear(me.x, me.z, x, z)) { best = l; F.aside = [x, z]; } }
      if (!F.aside) F.stood = 0;                         // (nowhere just now: looked for again in a while)
    }
    if (F.aside) { const l = Math.hypot(F.aside[0] - me.x, F.aside[1] - me.z); if (l < 0.15) { F.aside = null; F.stood = 0; F.v = 0; F.going = false; return null; } F.v += Math.max(-7 * dt, Math.min(4 * dt, Math.min(1.35, 0.35 + l * 1.4) - F.v)); return { x: F.aside[0], z: F.aside[1], v: F.v }; }
    // (you stand: what lies between you, a felled trunk, a heap, does not set them off again. They would only go round and round to see over it)
    const still = you.speed < 0.3; if (F.going ? d < FOLLOW.stop && seen && still : d > FOLLOW.go || !seen && d > 1.6 && !still) { F.going = !F.going; const off = (me.x - you.x) * Math.cos(you.heading) - (me.z - you.z) * Math.sin(you.heading); if (F.going && Math.abs(off) > 0.5) F.side = Math.sign(off); }          // (setting off, on the side of you they are on: across to the other they would pass right before the view)
    if (!F.going) { F.v = 0; return null; }
    // their own place by you, if they can walk straight to it; else you, if in sight; else the last of your tracks they can walk to
    const s = Math.sin(you.heading), c = Math.cos(you.heading), [aside, back] = slim ? FOLLOW.slim : [FOLLOW.beside, FOLLOW.behind], spot = (k) => [you.x - s * back + c * aside * k, you.z - c * back - s * aside * k];
    let to = null; for (const k of [F.side, -F.side]) { const q = spot(k); if (clear(me.x, me.z, q[0], q[1]) && clear(q[0], q[1], you.x, you.z)) { to = q; if (k !== F.side) F.side = k; break; } }
    let direct = !!to;
    if (!to && seen && d > FOLLOW.stop) to = [you.x, you.z];
    if (!to) { for (let i = T.length - 1; i >= 0; i--) if (clear(me.x, me.z, T[i][0], T[i][1])) { to = T[i]; T.splice(0, Math.max(0, i - 1)); break; } if (!to) { F.lost += dt; to = T[0] || [you.x, you.z]; } else F.lost = 0; } else F.lost = 0;
    const left = Math.hypot(to[0] - me.x, to[1] - me.z);
    // (at their place; or as near to you as they get, on your tracks or with no way to you at all, and you stand: they stand too)
    if (still && (direct ? left < 0.3 : d < FOLLOW.enough && (left < 0.3 || F.lost > 0))) { F.going = false; F.v = 0; return null; }
    if (d < FOLLOW.room && !direct) { F.v = 0; return null; }
    // (as fast as you, and a little faster the further off they are; easing to a stop at their place)
    const want = Math.min(d > FOLLOW.late[0] && you.speed > 1 || d > 12 ? FOLLOW.late[1] : FOLLOW.most, direct ? Math.max(you.speed + (left - 0.5) * 0.7, Math.min(1.1, left * 1.6)) : Math.max(FOLLOW.walk, you.speed * 0.9 + Math.max(0, d - FOLLOW.go) * 0.5));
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
