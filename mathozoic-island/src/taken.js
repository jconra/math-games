// THE SCARY START: who was left standing outside. The game's maker: "I was thinking that the other scientists in the lab would have been left outside of the sphere. But in the scary version it would be
// pretty spicy if there was a trex standing there with your boss in its mouth." Only on Scary, only as a new game's door opens for the first time, once; never from a save. It cannot hurt anybody.
// Here is what is plain numbers: when it is so, what happens when, where it stands and which way it goes (tests/taken.test.mjs). What is seen and heard of it: takenview.js.
//   happens({ scare, fresh, asked })     scare: how scary the island is; fresh: a new game; asked: a page for trying it (?at=out&scare=scary&boss=1)
//   tooLate({ pushed, asked })     it was ready only after the door had been pushed: then it is not begun
//   const T = makeTaken(); T.step(dt, { door, near }) -> what happens on this frame: 'rumbles', 'looks', 'goes'      door: how far it is open, 0..1; near: metres from you to it; T.step_: where it is up to
//   whereStands({ L, ground, planted, door }) -> { x, z, yaw, seen }      yaw: the way it faces, 0 along +z, as a body is drawn; door: { x, y, z, heading }: the middle of the doorway, the floor, the way out of it
//   wayOff({ L, ground, planted, door, from }) -> [[x, z, yaw], ...]      a step of WAY.step metres between each, from where it stands into the trees
//   makeSwing({ ... })     somebody hung up by the back of his coat: where his weight swings to, and how he turns
import { hiders, shareSeen, lightFrom, outlineOf } from '../../labs/dino/firstsight.js?v=4';

export const TAKEN = {
  who: 's1',          // (cast.js: the head researcher, who stood by his screen as you went off to the control room)
  model: 'Tyrannosaurus-Smart', form: 'Tyrannosaurus',
  // where it stands: its nose so far from the doorway, metres (best: the nearer to this the better): so near that its head, what hangs from it and its chest fill the doorway, whose edge may take its tail.
  // middle: straight ahead is a place so much of its length behind its nose, give or take `aside` degrees: then it walks the whole breadth of the doorway as it goes. frame: how far to the side the doorway's
  // edge is, a metre off. It is turned from side on by `like` if it can, its head the nearer end (its neck comes round some sixty degrees and no more: so it can look you in the face), and by at most `turned`.
  // room: the air a trunk leaves its sides
  from: 9, to: 12, best: 9.5, middle: 0.05, aside: 6, frame: 0.5, like: 28, turned: 56, room: 0.9, slope: 20,
  // how high it holds him till it goes, the lip over the ground, metres: air under his shoes, over the plants; no higher over the doorway's floor than `under`, or the top of the doorway takes its head. And the view as the door opens, through your own eyes, till you have gone so many steps (m) or it so many seconds; looks: a look round of your own, and it is not turned for you; closer: how much closer it comes meanwhile, in a wide picture and an upright one
  high: 4, under: 3.6, view: { pitch: 0.09, closer: [1.35, 1.12], looks: 14, steps: 1.3, after: 6 },
  // when, seconds from the door standing open: your partner says "Where are we?" first (1.9 s)
  open: 0.9, rumble: 1.7, look: 2.9, comes: 2.3, holds: 2, near: 7.8, hasty: 1.2, at: 5.5,          // (comes: how long its head takes to come round to you, slowly: what hangs from it swings enough as it is; near: walk up to within so many metres and it goes, hasty: after so short a look; at: so near, at once)
  // it goes: its own walk, metres a second, and how it comes up to it; and off at a run with somebody at its heels, or coming at it from no further than `rush` faster than `comesAt`; bolts: how it comes up to that
  walk: 3.1, starts: 1.5, run: 8.5, heels: 8, rush: 14, comesAt: 2.4, bolts: 5,
  // gone for good: when nothing of it has been in anybody's sight for `unseen` seconds, no nearer than `hid`; never before your eyes, however far it has to walk for that, but in the haze. far: as far as its way
  // is worked out before the door opens; after that a little further each time it comes to its end (wayOn)
  far: 95, hid: 34, unseen: 1.5, haze: 1500, quiet: 12,          // (quiet: the small map and the signs come back when it is out of sight, or so many seconds after it turned to go)
  // the animals round about, from the moment you land: those so near it run, and keep off so many seconds. (They have long run when the door opens: heads up, further off)
  // (the animals about it: how far off they still take fright, for how long, how near sends one off again, how soon again, and how far ahead of it none may stand; runs: so many seconds the island goes on for that while you are still in the dark, and then rests till the door is pushed)
  herd: { near: 55, secs: 75, close: 22, again: 18, ahead: 26, runs: 25 },
};
// WHERE AN ANIMAL TAKES FRIGHT FROM, as it is told to the simulation, which sends it straight away from there: a heavy one turns slowly, in a bow, and would come nearer first. So one that does not face
// the danger goes on the way it is facing, more or less; one that faces it must turn. q: { x, z, heading (yaw) }, X: { x, z }
export function frightFrom(q, X) {
  const dx = q.x - X.x, dz = q.z - X.z, d = Math.hypot(dx, dz) || 1, u = [dx / d, dz / d], h = [Math.sin(q.heading), Math.cos(q.heading)]; if (!Number.isFinite(q.heading) || u[0] * h[0] + u[1] * h[1] < -0.2) return { x: X.x, z: X.z };
  const w = [0.6 * h[0] + 0.4 * u[0], 0.6 * h[1] + 0.4 * u[1]], n = Math.hypot(...w); return { x: q.x - w[0] / n * 10, z: q.z - w[1] / n * 10 };
}
export const happens = ({ scare = null, fresh = false, asked = false } = {}) => scare === 'scary' && (fresh || asked);
// (made only after the door was pushed, on a slow machine: it would appear out of nothing before somebody who stands outside, so it is left out)
export const tooLate = ({ pushed = false, asked = false } = {}) => pushed && !asked;

const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), DEG = Math.PI / 180, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// WHAT HAPPENS WHEN. It waits for the door for as long as you like; from then on it all happens whether you stay in, shut the door again or look away
export function makeTaken(C = TAKEN) {
  const T = { state: 'waits', t: 0, look: 0, step(dt, { door = 0, near = 99 } = {}) {
    const out = [], close = near < C.near; if (T.state === 'waits') { if (door < C.open && !(close && door > 0.3)) return out; T.state = 'heard'; T.t = 0; }
    T.t += dt; if (T.state === 'heard' && !T.rumbled && (T.t >= C.rumble || close)) { T.rumbled = true; out.push('rumbles'); }
    if (T.state !== 'goes' && T.rumbled && near < C.at) { T.state = 'goes'; T.t = 0; out.push('goes'); }
    else if (T.state === 'heard' && (T.t >= C.look || (close && T.rumbled))) { T.state = 'looks'; T.t = 0; out.push('looks'); }
    else if (T.state === 'looks' && T.t >= (close ? C.hasty : C.comes + C.holds)) { T.state = 'goes'; T.t = 0; out.push('goes'); }
    T.look = T.state === 'looks' ? 1 : 0; return out;
  } }; return T;
}

// how fast it goes from one frame to the next. all: metres from you to its middle; comes: how fast you come at it, metres a second
export function paceOf(v, dt, { all = 99, comes = 0 } = {}, C = TAKEN) {
  const chased = all < C.heels || (all < C.rush && comes > C.comesAt), want = chased ? C.run : C.walk; return v + clamp(want - v, -3 * dt, dt * (chased ? C.bolts : C.walk / C.starts));
}
// WHEN IT IS GONE: G(dt, { d, seen }) -> let go of now? d: metres from where you look; seen: is any of it to be seen, past the ground and the trunks
export function makeGone(C = TAKEN) { let unseen = 0; return (dt, { d, seen }) => { unseen = d > C.hid && !seen ? unseen + dt : 0; return unseen > C.unseen || d > C.haze; }; }
// AS SOLID AS ANY OTHER ANIMAL, for you and for your partner (stops.js W.also): its body between its chest and the root of its tail, and he who hangs before it; its neck and its tail go over your head
export const SOLID = { r: 1.15, half: 3.2, him: 0.4 };
export const solidOf = (X, y = 0, him = null) => [{ x: X.x, z: X.z, r: SOLID.r, heading: X.yaw, half: SOLID.half, from: y, top: y + 4, face: true }, ...(him ? [{ x: him.x, z: him.z, r: SOLID.him, heading: 0, half: 0.01, from: y, top: him.y + 1, face: true }] : [])];
// how much closer the picture is, a frame on. flat: the pack or a page is open before you: they are made to fill the picture as it is, so it goes back at once
export function closerBy(now, want, dt, flat = false) { const to = flat ? 1 : want, n = now + (to - now) * (1 - Math.exp(-dt * (flat ? 10 : 1.5))); return to === 1 && n < 1.002 ? 1 : n; }
// DOES THE ISLAND STAND STILL? Till the door is pushed for the first time, as on every other setting, but for the short while the animals need to run off; and always while nobody looks at the page
export const islandRests = ({ pushed = false, hidden = false, covered = false, taken = false, ran = 0 } = {}, C = TAKEN) => hidden || covered || !(pushed || (taken && ran < C.herd.runs));

// ── where it stands ──
const LONG = 0.47, HALF = 1.15;          // (its nose so much of its length ahead of its middle; half as wide as it is, metres)
const trunksOf = (H) => H.filter((p) => p.stem > 0.05);
// (how much air there is between a body and the nearest trunk: x, z its middle, u its way)
function airRound(trunks, x, z, ux, uz, half) { let air = 9; for (const p of trunks) { const dx = p.x - x, dz = p.z - z, l = clamp(dx * ux + dz * uz, -half, half), d = Math.hypot(dx - ux * l, dz - uz * l) - p.stem - HALF; if (d < air) air = d; } return air; }
export function whereStands({ L, ground, planted, door, C = TAKEN }) {
  const body = outlineOf(C.form), len = body.len, fx = Math.sin(door.heading), fz = Math.cos(door.heading), at = (f, s) => [door.x + fx * f + fz * s, door.z + fz * f - fx * s], H = hiders({ L, planted, door, far: C.to + len }), trunks = trunksOf(H);
  // (looked for from the doorway, and from where you stand to push it open. What hangs from its mouth counts most, then its head, then the rest of it)
  const eyes = [[...at(0, 0)], [...at(-1.4, 0)]].map(([x, z]) => [x, door.y + 1.6, z]), hung = { len: 1, points: [[0, 3.6], [0, 3], [0, 2.4]] }, head = { len, points: body.head }, rest = { len, points: body.points };
  const seen = (what, x, z, h) => eyes.reduce((s, e) => s + shareSeen(H, ground, e, what, x, z, h), 0) / eyes.length; let best = null, bs = -1e9;
  for (let d = C.from; d <= C.to + 1e-6; d += 0.25) for (let a = -C.aside; a <= C.aside; a += 1) for (const side of [-1, 1]) for (let t = 0; t <= C.turned; t += 7) {
    // (its nose as far as asked, and that place behind it straight ahead)
    const yaw = wrap(door.heading + side * (Math.PI / 2 + t * DEG)), ux = Math.sin(yaw), uz = Math.cos(yaw), aim = door.heading + a * DEG, back = C.middle * len, q = back * Math.cos(wrap(yaw - aim)), m = -q + Math.sqrt(Math.max(0, q * q - back * back + d * d)), nx = door.x + Math.sin(aim) * m + ux * back, nz = door.z + Math.cos(aim) * m + uz * back, x = nx - ux * LONG * len, z = nz - uz * LONG * len, c = L.cellAt(x, z); if (!L.walk[c]) continue;
    const air = airRound(trunks, x, z, ux, uz, len * 0.46), y = ground(x, z), g0 = ground(nx, nz), g1 = ground(x - ux * len * 0.4, z - uz * len * 0.4); let s = 0; s -= air < C.room ? (C.room - air) * 3 : 0; s -= Math.max(0, L.slope[c] - C.slope) * 0.05 + Math.max(0, Math.abs(g0 - y) - 0.9) + Math.max(0, Math.abs(g1 - y) - 1.2) * 0.6;
    s += 2.2 * seen(hung, nx, nz, 0) + 1.2 * seen(head, x, z, Math.PI / 2 - yaw) + 1.4 * seen(rest, x, z, Math.PI / 2 - yaw) - 0.05 * Math.abs(a) - 0.01 * Math.abs(t - C.like) - 0.14 * Math.abs(d - C.best);
    // (in the picture from the doorway: whatever is past its edge counts against it, what hangs before its nose the most, its tail not at all)
    const past = (l, k) => { const px = x + ux * l * len - door.x, pz = z + uz * l * len - door.z, f = px * fx + pz * fz + 0.9, w = Math.abs(px * fz - pz * fx); return k * Math.max(0, w / f / C.frame - 0.92); }; s -= past(LONG + 0.05, 4) + past(0.2, 2) + past(0, 0.5); if (s > bs) { bs = s; best = { x, z, yaw, nose: [nx, nz], d, a, t, air, score: s, seen: [seen(hung, nx, nz, 0), seen(head, x, z, Math.PI / 2 - yaw), seen(rest, x, z, Math.PI / 2 - yaw)] }; }
  } return best;
}

// ── and which way it goes: into the trees, past every trunk, never back past the door ──
export const WAY = { step: 1.5, turn: 0.27, steps: 66, wide: 70, room: 0.5 };          // (turn: at most so much a step: a big one goes round in five metres and a half)
// (by: { x, z, heading, far }: the wood it minds is looked for from there, not from the door)
export function wayOff({ L, ground, planted, door, from, W = WAY, C = TAKEN, by = null }) {
  const H = hiders({ L, planted, door: by || door, far: by ? by.far : C.far + 30 }), cell = 8, grid = new Map(), key = (i, j) => i * 4096 + j, eye = [door.x, door.y + 1.6, door.z], len = outlineOf(C.form).len; for (const p of trunksOf(H)) { const k = key(Math.floor(p.x / cell), Math.floor(p.z / cell)); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(p); }
  const cost = (x, z) => { const c = L.cellAt(x, z); if (!(c >= 0)) return 50; let r = L.walk[c] ? 0 : 6; if (L.water[c] === L.water[c] && L.water[c] > ground(x, z) + 0.7) r += 6; r += Math.max(0, L.slope[c] - 24) * 0.15; const i = Math.floor(x / cell), j = Math.floor(z / cell); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const p of grid.get(key(i + a, j + b)) || []) { const air = Math.hypot(p.x - x, p.z - z) - p.stem - HALF; if (air < W.room) r += air < -0.4 ? 9 : (W.room - air) * 2.5; } return r; };
  let beam = [{ x: from.x, z: from.z, h: from.yaw, w: 0, s: 0, was: null }];
  for (let n = 1; n <= W.steps; n++) {
    const next = []; for (const q of beam) for (const w of [-1, -0.5, 0, 0.5, 1]) {
      const turn = w * W.turn; if (Math.abs(w - q.w) > 1) continue; const h = q.h + turn, x = q.x + Math.sin(h) * W.step, z = q.z + Math.cos(h) * W.step, d = Math.hypot(x - door.x, z - door.z), out = Math.abs(wrap(h - Math.atan2(x - door.x, z - door.z)));
      // (away from the door, and behind the wood the sooner the better)
      let s = q.s + cost(x, z) + 0.12 * Math.abs(w - q.w) + 0.05 * Math.abs(w) + 0.55 * (1 - Math.cos(out)) + (d < 11 ? 5 : 0); if (n % 6 === 0) s += 0.9 * lightFrom(H, ground, ...eye, x, ground(x, z) + 2.6, z); next.push({ x, z, h, w, s, was: q });
    }
    next.sort((a, b) => a.s - b.s); const kept = [], seen = new Set(); for (const q of next) { const k = Math.round(q.x * 1.4) + ':' + Math.round(q.z * 1.4) + ':' + Math.round(q.h * 5); if (seen.has(k)) continue; seen.add(k); kept.push(q); if (kept.length >= W.wide) break; } beam = kept;
  }
  const way = []; for (let q = beam[0]; q; q = q.was) way.push([q.x, q.z, q.h]); way.reverse(); way.cost = beam[0].s; return way;
}
// a little further, when it comes to the end of its way and is still in sight: the same, from there, away from where you look (eye: { x, y, z }). The way itself grows
export function wayOn({ L, ground, planted, way, eye }) {
  const [x, z, h] = way[way.length - 1], on = wayOff({ L, ground, planted, door: { x: eye.x, y: eye.y - 1.6, z: eye.z, heading: h }, from: { x, z, yaw: h }, W: { ...WAY, steps: 16, wide: 20 }, by: { x: x - Math.sin(h) * 6, z: z - Math.cos(h) * 6, heading: h, far: 45 } });
  way.push(...on.slice(1)); return way;
}
// (a place so many metres along it, and the way it goes there; past its end: straight on)
export function along(way, s, step = WAY.step) {
  const n = way.length - 1, u = clamp(s / step, 0, n), i = Math.min(n - 1, Math.floor(u)), f = u - i, a = way[i], b = way[i + 1], over = Math.max(0, s - n * step), h = a[2] + (b[2] - a[2]) * f; return [a[0] + (b[0] - a[0]) * f + Math.sin(h) * over, a[1] + (b[1] - a[1]) * f + Math.cos(h) * over, h];
}

// ── HE HANGS BY THE BACK OF HIS COAT ──
// A weight on a line under the teeth, drawn after them wherever they go; and round that line he turns to and fro, back toward how the coat was taken (his back to the jaws). He works at it with his legs, which
// is what never lets him hang still. long: the line to where his weight is, for the time of a swing; back, down: his weight from where he is held, in his own way of standing: he hangs leaning forward by that
export const SWING = { long: 0.95, air: 1.5, back: 0.13, down: 0.52, twist: 3.4, turns: 0.7, kick: 1.6, wring: 0.95, wide: 0.2, stops: 60, chin: -0.1 };
export function makeSwing(C = SWING) {
  const b = [0, -C.long, 0], v = [0, 0, 0], p = { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, on: false }, S = { d: [0, -1, 0], yaw: 0, spin: 0, lean: Math.atan2(C.back, C.down), out: 0,
    // (h: where he is held, [x, y, z]; face: the way the jaws point; kicks: [ahead, across] how hard he works this moment, about -1..1, in the world)
    // (wide: swung out further than this, his coat and his arms take the go out of it; chin: he cannot swing back through the jaw that holds him, but comes up against it)
    step(dt, h, face, kicks = [0, 0], wring = 0) {
      if (!p.on) { Object.assign(p, { x: h[0], y: h[1], z: h[2], on: true }); S.yaw = face; } if (dt > 0) { p.vx = (h[0] - p.x) / dt; p.vy = (h[1] - p.y) / dt; p.vz = (h[2] - p.z) / dt; } const n = Math.max(1, Math.ceil(dt / 0.008)), e = dt / n, from = [p.x, p.y, p.z], fx = Math.sin(face), fz = Math.cos(face);
      for (let i = 1; i <= n && dt > 0; i++) {
        const q = [0, 1, 2].map((k) => from[k] + (h[k] - from[k]) * i / n);
        // (the weight stays where it is as the teeth move on, falls, and is drawn back onto its line)
        const at = [p.x + b[0], p.y + b[1], p.z + b[2]], air = C.air + C.stops * Math.max(0, Math.acos(clamp(-b[1] / C.long, -1, 1)) - C.wide), far = C.chin * C.long - (b[0] * fx + b[2] * fz), on1 = (v[0] - p.vx) * fx + (v[2] - p.vz) * fz, push = far > 0 ? far * 90 - Math.min(0, on1) * 9 : 0;
        v[0] += (kicks[0] * C.kick - (v[0] - p.vx) * air + push * fx) * e; v[1] += (-9.81 - (v[1] - p.vy) * air) * e; v[2] += (kicks[1] * C.kick - (v[2] - p.vz) * air + push * fz) * e; const to = at.map((a, k) => a + v[k] * e), r = to.map((a, k) => a - q[k]), l = Math.hypot(...r) || 1, on = r.map((a, k) => q[k] + a / l * C.long);
        for (const k of [0, 1, 2]) v[k] = (on[k] - at[k]) / e; p.x = q[0]; p.y = q[1]; p.z = q[2]; for (const k of [0, 1, 2]) b[k] = on[k] - q[k];
        S.spin += (C.twist * wrap(face - S.yaw) - C.turns * S.spin + wring * C.wring) * e; S.yaw += S.spin * e;
      }
      const l = Math.hypot(...b); S.d = b.map((a) => a / l); S.out = Math.acos(clamp(-S.d[1], -1, 1)); return S;
    } }; return S;
}
// HOW HE WORKS: his feet and his hands about him, in his own way of standing (left +, up +, ahead +), t seconds in; hard: 0..1 how hard he goes at it. B: his own measures (moves.js M.body)
// (grab: how often a hand goes up behind his neck, for how long, and where to, from its own shoulder's height)      -> { legs, arms, grab: how far each hand is up there, 0..1 }
export const WORKS = { legs: 1.75, arms: 0.95, thigh: [0.3, 0.62], knee: [0.5, 0.55], rest: 0.45, grab: { every: 5.2, secs: 2.1, at: [0.17, 0.25, -0.1] } };
export const hardAt = (t) => clamp(0.62 + 0.3 * Math.sin(t * 0.83 + 1) + 0.22 * Math.sin(t * 2.17), WORKS.rest, 1);
export function limbs(t, hard, B, C = WORKS) {
  // (kicking, not running: neither leg keeps time with the other, now one harder, now the other. And a hand goes up behind his neck for what holds him, one and then the other)
  const soft = (x) => { const s = clamp(x, 0, 1); return s * s * (3 - 2 * s); }, grab = [0, 1].map((i) => { const u = (((t / C.grab.every + i * 0.5) % 1) + 1) % 1 * C.grab.every; return soft(u / 0.45) * soft((C.grab.secs - u) / 0.45); });
  const legs = [0, 1].map((i) => { const u = t * 2 * Math.PI * C.legs * (i ? 0.79 : 1) + i * Math.PI, own = 0.72 + 0.28 * Math.sin(t * 1.9 + i * 2.4), th = C.thigh[0] + C.thigh[1] * hard * own * Math.sin(u), kn = C.knee[0] + C.knee[1] * hard * (1 + Math.cos(u + 0.5)), sg = i ? -1 : 1, out = 0.07 + 0.05 * Math.sin(u * 0.5 + i); return [sg * (B.w + out), -Math.cos(th) * B.a - Math.cos(th - kn) * B.b, Math.sin(th) * B.a + Math.sin(th - kn) * B.b]; });
  const arms = [0, 1].map((i) => { const u = t * 2 * Math.PI * C.arms + i * 2.6, sg = i ? -1 : 1, r = 0.1 + 0.13 * hard, row = [0.39 + 0.05 * Math.cos(u) * hard, 0.02 + r * Math.sin(u) * 1.25, 0.13 + r * Math.cos(u)], p = row.map((v, k) => v + (C.grab.at[k] - v) * grab[i]); p[0] = sg * (p[0] + 0.12 * Math.sin(Math.PI * grab[i])); return p; }); return { legs, arms, grab };
}
