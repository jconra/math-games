// THE CANOE'S SUMS: how it lies on the water and on the land, how it goes by its strokes, where it can be put and where you can step out, the paddle's way through a stroke, and how somebody steps in.
// Plain arithmetic, no page, no three.js (tests/canoe.test.mjs).
//   Its own frame: x to its left, y up from its keel, z ahead, metres; `h` the way it heads (a three.js rotation.y), so x is (cos h, -sin h) and z is (sin h, cos h).
//   land: { over(x, z): the water's level or -1e9, ground(x, z), runs(x, z) -> { x, z, falls } | null, half }
import { CANOE as R } from './rules_canoe.js?v=3';
import { inside } from '../../labs/dino/walk.js?v=6';
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, mix = (a, b, k) => a + (b - a) * k, K = R.long;
// HIS CANOE, measured (its own lengths, times how long it is here): the rim at the middle, the benches' tops and where they are, the floor, and how the keel comes up to its ends
export const HULL = { rim: [0.079 * K, 0.131 * K], wide: 0.1 * K, half: 0.48 * K, bench: [-0.0895 * K, 0.11 * K], seat: 0.111 * K, floor: 0.0375 * K };
const KEEL = [[0, 0], [0.14, 0.004], [0.21, 0.007], [0.28, 0.011], [0.35, 0.02], [0.42, 0.035], [0.48, 0.066]];
export const keelAt = (z) => { const a = Math.abs(z) / K; for (let i = 1; i < KEEL.length; i++) if (a <= KEEL[i][0]) { const p = KEEL[i - 1], q = KEEL[i]; return mix(p[1], q[1], (a - p[0]) / (q[0] - p[0])) * K; } return KEEL[KEEL.length - 1][1] * K; };
// (the rim along it: [how far out, how high]; for the hands, and for the lid that keeps the lake out of it)
const RIM = [[0, 0.079, 0.131], [0.175, 0.0745, 0.13], [0.245, 0.0685, 0.129], [0.315, 0.062, 0.1295], [0.35, 0.0535, 0.134], [0.385, 0.0465, 0.14], [0.42, 0.03, 0.153], [0.455, 0.013, 0.179], [0.49, 0.003, 0.186]];
export const rimAt = (z) => { const a = Math.abs(z) / K; for (let i = 1; i < RIM.length; i++) if (a <= RIM[i][0]) { const p = RIM[i - 1], q = RIM[i], u = (a - p[0]) / (q[0] - p[0]); return [mix(p[1], q[1], u) * K, mix(p[2], q[2], u) * K]; } return [0, 0.186 * K]; };
export const place = (at, x, z) => { const c = Math.cos(at.h), s = Math.sin(at.h); return [at.x + x * c + z * s, at.z - x * s + z * c]; }, own = (at, X, Z) => { const c = Math.cos(at.h), s = Math.sin(at.h), dx = X - at.x, dz = Z - at.z; return [dx * c - dz * s, dx * s + dz * c]; };
export const wet = (land, x, z) => Math.max(0, land.over(x, z) - land.ground(x, z));

// ── HOW IT LIES ── its keel along it as a line: on the water by its draught, and lifted off that wherever the ground is higher
const ALONG = [-0.46, -0.36, -0.24, -0.12, 0, 0.12, 0.24, 0.36, 0.46].map((q) => q * K), I2 = (0.29 * K) ** 2;
//   -> { y: its keel's height at its middle, nose: how far its bow is tipped up, tips: over to its right side (its left side up), free: the share of it that floats, level }
export function lies(land, at) {
  const P = ALONG.map((z) => { const [x, w] = place(at, 0, z), lv = land.over(x, w); return { z, lv, g: land.ground(x, w) + 0.012 - keelAt(z) }; }), wets = P.filter((p) => p.lv > -1e8 && p.lv - p.g > 0.02);
  if (!wets.length) { let a = Math.max(...P.map((p) => p.g)), b = 0; return done(P, a, b, 0, null); } const mid = wets.reduce((s, p) => s + p.lv, 0) / wets.length, far = wets.reduce((m, p) => Math.max(m, Math.abs(p.z)), 0);
  let b = 0; { let n = 0, d = 0; const zm = wets.reduce((s, p) => s + p.z, 0) / wets.length; for (const p of wets) { n += (p.z - zm) * (p.lv - mid); d += (p.z - zm) ** 2; } b = far > 1 && d > 1 ? clamp(n / d, -0.2, 0.2) : 0; } const lv = (z) => mid + b * z, n0 = wets.length;
  let a = mid - R.draft, k = b; for (let i = 0; i < 60; i++) { let most = 0; for (const p of P) { const need = Math.max(p.g, p.lv - p.g > 0.02 ? lv(p.z) - R.draft - 0.17 : -1e9), v = need - (a + k * p.z); if (v > 1e-4) { const q = v / (1 + p.z * p.z / I2); a += q; k += q * p.z / I2; most = Math.max(most, v); } } if (most < 1e-3) break; }
  return done(P, a, k, P.filter((p) => p.g <= lv(p.z) - R.draft + 0.004).length / P.length, mid, n0);
  function done(P, a, k, free, level) { const s = (z) => { const [x0, z0] = place(at, 0.28, z), [x1, z1] = place(at, -0.28, z); return (land.ground(x0, z0) - land.ground(x1, z1)) / 0.56; }, dry = 1 - free, tips = dry > 0.3 ? clamp((s(-0.2 * K) + s(0) + s(0.2 * K)) / 3, -0.35, 0.35) * clamp((dry - 0.3) / 0.4) : 0; return { y: a, nose: clamp(Math.atan(k), -0.5, 0.5), tips: Math.atan(tips), free, level }; }
}
// how much of it is held by the ground: how far, metres, the ground stands over where its keel would float, at the worst place, at its middle, and in all (0: it floats free)
export function held(land, at) { let most = 0, all = 0, middle = 0, level = -1e9, lo = 1e9; for (const z of ALONG) { const [x, w] = place(at, 0, z), l = land.over(x, w); if (l > -1e8 && l - land.ground(x, w) > 0.02) { level = Math.max(level, l); lo = Math.min(lo, l); } } if (level < -1e8) return { most: 9, all: 99, middle: 9, drop: 0 };
  for (const z of ALONG) for (const s of [-0.3, 0, 0.3]) { const [x, w] = place(at, s * (1 - Math.abs(z) / K), z), l = land.over(x, w), base = (l > -1e8 && l > land.ground(x, w) ? l : level) - R.draft, up = Math.max(0, land.ground(x, w) + 0.012 - keelAt(z) - (s ? 0.05 : 0) - base); most = Math.max(most, up); all += up / 3; if (Math.abs(z) < 0.13 * K) middle = Math.max(middle, up); } return { most, all, middle, drop: level - lo }; }

// ── A STEP OF IT ── at { x, z, h, v ahead, w turning, sx, sz carried }, push { on: m/s^2 ahead, by: rad/s^2 round }; hits(x, z, h): how deep it would be in something solid. Never into the dry, always back out of it
export function goes(at, dt, push, land, hits = () => 0) {
  const was = held(land, at), steep = Math.max(R.steep, was.drop + 1e-4), hit = hits(at.x, at.z, at.h), dry = clamp(was.all / 0.7), ok = (x, z, h) => { const q = held(land, { x, z, h }), t = hits(x, z, h); if (t > Math.max(0.02, hit + 1e-6)) return false; const more = Math.max(0, (at.strain || 0) - 0.5); if (at.strain > 0 && q.all <= at.base + at.strain && q.middle < Math.max(0.24 + more * 0.3, was.middle + 0.004) && q.most < Math.max(0.55 + more * 0.3, was.most + 0.004) && q.drop < steep + more * 0.3) return true; return (q.middle < 0.05 && q.most < 0.42 && q.drop < steep) || (q.all < was.all - 1e-6 && q.middle < Math.max(0.24, was.middle + 0.002)) || (q.all <= was.all + 1e-6 && was.middle >= 0.05 && q.middle <= was.middle + 1e-6); };
  const drag = R.glide + 3.2 * dry; at.v += (push.on * (dry > 0 ? Math.max(1, 1 + dry) : 1) - drag * at.v) * dt; at.w += (push.by * (1 - 0.45 * dry) - (1.7 + 3 * dry) * at.w) * dt;
  // (an end of it on the bank: whoever turns it, or paddles back, pushes off from there; and held at both ends it is worked loose, a little more each time the paddle is leant on, never further up the bank)
  const tries = Math.abs(push.on) > 0.02 || Math.abs(push.by) > 0.02, e0 = dry > 0.02 && tries ? landward(land, at) : 0; if (e0 && Math.abs(push.by) > 0.02 && Math.abs(push.on) < 0.35) at.v -= e0 * 1.5 * clamp(dry * 4, 0.35, 1) * clamp(Math.abs(push.by) * 2) * dt;
  if (dry < 0.02) at.strain = 0; else if (tries && (push.on * e0 < 0.02 || Math.abs(push.by) > 0.3)) { if (!(at.strain > 0)) { at.strain = 0; at.base = was.all; } at.base = was.all < at.base ? was.all : at.base + (was.all - at.base) * Math.min(1, dt); at.strain = Math.min(1.8, at.strain + 0.8 * dt); } else if (tries) at.strain = 0;
  // (the river, and at the edge of the island's water the waves, take it along)
  const f = land.runs?.(at.x, at.z), c = f && dry < 0.5 ? Math.min(R.river[0], R.river[1] * Math.sqrt(f.falls)) * (1 - dry) : 0, half = land.half ?? 1e9, out = (p) => { const d = half - Math.abs(p); return d < R.edge[0] ? -Math.sign(p) * R.waves * clamp((R.edge[0] - d) / (R.edge[0] - R.edge[1])) ** 1.5 : 0; }, ex = out(at.x), ez = out(at.z), e = 1 - Math.exp(-dt * 1.2);
  at.sx = (at.sx || 0) + ((f ? f.x * c : 0) + ex - (at.sx || 0)) * e; at.sz = (at.sz || 0) + ((f ? f.z * c : 0) + ez - (at.sz || 0)) * e; if (ex || ez) at.w += wrap(Math.atan2(ex, ez) - at.h) * 0.25 * clamp(Math.hypot(ex, ez) / R.waves) * dt;
  const h = wrap(at.h + at.w * dt); if (Math.abs(at.w) > 1e-6) { if (ok(at.x, at.z, h)) at.h = h; else { let got = false; const l = Math.max(Math.abs(at.w), 0.2) * dt * K * 0.4; for (const [a, s] of [[0, 1], [0, -1], [-1, 0], [1, 0]]) { const [x, z] = place(at, s * l, a * l); if (ok(x, z, h)) { at.x = x; at.z = z; at.h = h; got = true; break; } } if (!got) at.w = 0; } }
  const go = (dx, dz) => { if (Math.hypot(dx, dz) < 1e-7) return 1; for (const a of [0, 0.5, -0.5, 1, -1]) { const k = Math.cos(a), c1 = Math.cos(a), s1 = Math.sin(a), x = at.x + (dx * c1 + dz * s1) * k, z = at.z + (dz * c1 - dx * s1) * k; if (ok(x, z, at.h)) { at.x = x; at.z = z; return k; } } return 0; };
  const l = at.v * dt, k = go(Math.sin(at.h) * l, Math.cos(at.h) * l); if (k < 1) at.v *= k ? 1 - (1 - k) * Math.min(1, 4 * dt) : 0.3; if (!go(at.sx * dt, at.sz * dt)) at.sx = at.sz = 0; at.dry = dry; return at;
}

// ── WHAT IT RUNS INTO ── shapes as labs/dino/walk.js has them: how deep it would be in one of them, lying at x, z and heading h
export const deepIn = (shapes, x, z, h) => { let m = 0; for (const l of [-1, -0.5, 0, 0.5, 1]) { const [a, c] = place({ x, z, h }, 0, l * (HULL.half - 0.35)); for (const s of shapes) m = Math.max(m, inside(s, a, c, 0.36)[0]); } return m; };
// A ROPE BRIDGE THAT HANGS TOO LOW stops it. But one it lies under when it is got into (hung over it, or an old game) lets it go, either way, and stops it again from when it is out of it. stops(low, at, anew: got into just now) -> those of them that stop it
export function makeLow() { const met = new Set(), lets = new Set(); return { stops(low, at, anew = false) { if (anew) { met.clear(); lets.clear(); } for (const s of low) { const under = deepIn([s], at.x, at.z, at.h) > 0.02; if (!met.has(s.id)) { met.add(s.id); if (under) lets.add(s.id); } else if (!under) lets.delete(s.id); } return low.filter((s) => !lets.has(s.id)); } }; }
// how far it can go on (dir 1) or back (-1) before it meets one, metres, 9: far; and it is slowed as it comes near, not knocked to a stop: only as far as it goes toward it, not along it
export function roomTo(shapes, at, dir) { for (let d = 0.1; d < 2.95; d += 0.1) if (deepIn(shapes, ...place(at, 0, d * dir), at.h) > 0.02) return d - 0.1; return 9; }
export function softly(at, dt, shapes) { for (const s of shapes) { const v = Math.abs(at.v), on = Math.abs(Math.sin(at.h - s.heading)), most = v > 0.1 ? (0.08 + 1.1 * roomTo([s], at, Math.sign(at.v))) / Math.max(0.1, on) : 1; if (v > most) at.v -= Math.sign(at.v) * (v - most) * Math.min(1, 25 * dt); } }

// ── STROKES ── one paddler's: which side, where in the stroke (u, 0 to 1), how many on this side; state: 'rest' | 'lift' | 'stroke' | 'over' | 'lay'
// (dipped, pulled, out: shares of a stroke)
export const DIP = 0.2, OUT = 0.62; const pulls = (u) => (u > DIP && u < OUT ? Math.sin(Math.PI * (u - DIP) / (OUT - DIP)) : 0), MEAN = (OUT - DIP) * 2 / Math.PI;
export const paddler = (side = 1, every = R.stroke) => ({ side, every, state: 'rest', u: 0, n: 0, dir: 1, k: 1, still: 9, dips: 0 });
//   want { go: -1..1, turn: -1 right .. 1 left, hurry }      -> how hard it pulls just now, 0 to 1 (its way is p.dir)
export function strokes(p, dt, want) {
  const on = Math.abs(want.go) > 0.08 || Math.abs(want.turn) > 0.08, outer = want.turn > 0.25 ? -1 : want.turn < -0.25 ? 1 : 0, hard = Math.max(Math.abs(want.go), Math.abs(want.turn)); p.still = on ? 0 : p.still + dt;
  const begin = () => { p.state = 'stroke'; p.u = 0; p.dir = want.go < -0.08 ? -1 : 1; p.dipped = false; };
  if (p.state === 'rest') { if (on && !(p.late > 0)) { p.state = 'lift'; p.k = 0; if (outer) p.side = outer * (want.go < -0.08 ? -1 : 1); } else if (on) p.late -= dt; return 0; }
  if (p.state === 'lift') { p.k += dt / R.lifts; if (p.k >= 1) { p.n = 0; begin(); } return 0; } if (p.state === 'lay') { p.k += dt / R.rests; if (p.k >= 1) { p.state = 'rest'; p.k = 1; } return 0; }
  if (p.state === 'over') { p.k += dt / (R.over / (want.hurry ? 1.15 : 1)); if (p.k >= 1) { p.side = -p.side; p.n = 0; if (on) begin(); else { p.state = 'lay'; p.k = 0; } } return 0; }
  const T = p.every / ((want.hurry ? R.hurry : 1) * (0.75 + 0.25 * clamp(hard))); p.u += dt / T; if (!p.dipped && p.u > DIP) { p.dipped = true; p.dips++; }
  if (p.u >= 1) { p.n++; const side = outer ? outer * (want.go < -0.08 ? -1 : 1) : 0; if (!on) { p.state = 'lay'; p.k = 0; p.u = 0; } else if ((side && side !== p.side) || (!side && p.n >= R.three)) { p.state = 'over'; p.k = 0; p.u = 0; } else begin(); return 0; }
  return pulls(p.u) * (0.5 + 0.5 * clamp(hard));
}
// what the strokes do to it: [{ p, pull, share }] -> { on, by } for goes(). (on: so that the speed they come to is rules_canoe.js's; by: the outer paddle turns it)
export function force(list, want) { let on = 0, by = 0; for (const { p, pull, share } of list) { const a = pull / MEAN * share, go = p.dir * (Math.abs(want.go) > 0.08 ? 1 : 0.12); on += a * R.glide * R.alone * go * (p.dir < 0 ? R.back : 1) * (want.hurry ? R.hurry : 1); by += -p.side * p.dir * a * (Math.abs(want.turn) > 0.08 ? 1.7 * R.turn * Math.max(0.35, Math.abs(want.turn)) * 0.75 : 0.07); } return { on, by }; }

// ── THE PADDLE ── its place in the canoe, from the middle of whoever holds it (their bench): { at: the lower hand's place on it, down: the way from its grip to its blade, flat: the way its blade faces, on: [left, right] where each hand is, metres from its grip }
// (metres from the grip: the lower hand, the blade's middle; the blade's half length and half width; how thick it is)
export const PADDLE = { low: 0.6, blade: 1.3, tip: [0.215, 0.085], r: 0.0165, grip: 0.05 };
const D2 = Math.PI / 180, ways = (out, ahead, s) => { const o = out * D2, a = ahead * D2; return [s * Math.sin(o), -Math.cos(o) * Math.cos(a), Math.cos(o) * Math.sin(a)]; };
//        u     out   up    ahead  leaned out, ahead (degrees), feathered
const KEYS = [[0.06, 0.55, 0.82, 0.46, 50, 12, 0.8], [DIP, 0.50, 0.72, 0.485, 24, 20, 0], [0.3, 0.485, 0.685, 0.40, 19, 9, 0], [0.45, 0.48, 0.68, 0.22, 18, -9, 0], [OUT, 0.485, 0.705, 0.0, 24, -32, 0], [0.73, 0.55, 0.81, -0.02, 48, -38, 0.75], [0.89, 0.58, 0.86, 0.22, 58, -14, 1]];
function round(u) { u = ((u % 1) + 1) % 1; const n = KEYS.length, at = (i) => { const q = KEYS[((i % n) + n) % n], t = q[0] + Math.floor(i / n); return [t, q]; }; let i = 0; for (; i < n; i++) if (at(i + 1)[0] > (u < KEYS[0][0] ? u + 1 : u)) break; const v = u < KEYS[0][0] ? u + 1 : u, [t0, a] = at(i - 1), [t1, b] = at(i), [t2, c] = at(i + 1), [t3, d] = at(i + 2), s = (v - t1) / (t2 - t1), s2 = s * s, s3 = s2 * s; return [1, 2, 3, 4, 5, 6].map((k) => { const m1 = (c[k] - a[k]) / (t2 - t0) * (t2 - t1), m2 = (d[k] - b[k]) / (t3 - t1) * (t2 - t1); return (2 * s3 - 3 * s2 + 1) * b[k] + (s3 - 2 * s2 + s) * m1 + (-2 * s3 + 3 * s2) * c[k] + (s3 - s2) * m2; }); }
const norm = (v) => { const l = Math.hypot(...v) || 1; return v.map((q) => q / l); }, lerp = (a, b, k) => a.map((v, i) => mix(v, b[i], k)), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], facing = (d, k, s) => { const z = [0, 0, 1], q = norm(z.map((v, i) => v - d[i] * dot(z, d))), c = [d[1] * q[2] - d[2] * q[1], d[2] * q[0] - d[0] * q[2], d[0] * q[1] - d[1] * q[0]], a = k * 1.35 * s; return q.map((v, i) => v * Math.cos(a) + c[i] * Math.sin(a)); };
const hands = (s, low = PADDLE.low, top = PADDLE.grip) => (s > 0 ? [low, top] : [top, low]);
export const inStroke = (u, s) => { const [x, y, z, o, a, f] = round(u), d = ways(o, a, s); return { at: [s * x, y, z], down: d, flat: facing(d, clamp(f), s), on: hands(s) }; };
// (across your knees while you rest; and beside your knee, its blade down on the floor ahead, while nobody has it)
export const atRest = (s) => { const d = norm([s, -0.09, 0.05]); return { at: [s * 0.2, 0.835, 0.3], down: d, flat: [0, 1, 0.1], on: hands(s, PADDLE.low, 0.2) }; }, put = (s = -1) => ({ at: [s * 0.2, 0.47, 0.62], down: norm([0, -0.3, 1]), flat: [s, 0, 0], on: hands(s, PADDLE.low, 0.2) });
// (taken over your knees to the other side: up before your face, the hands changing places on the way)
export function over(k, s) { const a = inStroke(OUT + 0.11, s), b = inStroke(0.97, -s), e = ease(k), up = [0, 1.45, 0.17], du = norm([0, -0.86, 0.5]), q = (1 - e) * (1 - e), r = 2 * e * (1 - e) * 1.0, t = e * e, m = (A, U, B) => A.map((v, i) => v * q + U[i] * r + B[i] * t); const at = m(a.at, [0, 2 * up[1] - (a.at[1] + b.at[1]) / 2, 2 * up[2] - (a.at[2] + b.at[2]) / 2], b.at), down = norm(m(a.down, du.map((v, i) => 2 * v - (a.down[i] + b.down[i]) / 2), b.down)); const c = ease((k - 0.2) / 0.6), l = mix(PADDLE.low, PADDLE.grip, ease((k - 0.22) / 0.72)), h = mix(PADDLE.grip, PADDLE.low, ease((k - 0.04) / 0.62)); return { at, down, flat: facing(down, mix(0.8, 0.8, c), mix(s, -s, c)), on: s > 0 ? [l, h] : [h, l] }; }
export const between = (a, b, k) => { const e = ease(k), d = norm(lerp(a.down, b.down, e)); let f = lerp(a.flat, b.flat, e); f = norm(f.map((v, i) => v - d[i] * dot(f, d))); return { at: lerp(a.at, b.at, e), down: d, flat: f, on: lerp(a.on, b.on, e) }; };
// where a paddler has it just now
export function paddleOf(p) {
  const v = p.dir < 0 ? DIP + OUT - p.u : p.u; if (p.state === 'stroke') return inStroke(v, p.side); if (p.state === 'over') return over(p.k, p.side); if (p.state === 'lift') return between(atRest(p.from ?? p.side), inStroke(0, p.side), p.k); if (p.state === 'lay') return between(inStroke(p.dir < 0 ? DIP + OUT : 1, p.side), atRest(p.side), p.k); return atRest(p.side);
}
// (a place on it, so many metres from its grip)
export const onIt = (q, m) => q.at.map((v, i) => v + q.down[i] * (m - PADDLE.low));
// how the back goes with it: { lean, roll, twist }, twist > 0: the left shoulder ahead
export function backOf(p) { if (p.state !== 'stroke') { const k = p.state === 'over' ? 0.05 : 0; return { lean: 0.07 + k, roll: 0, twist: 0 }; } const v = p.dir < 0 ? DIP + OUT - p.u : p.u, a = Math.cos(2 * Math.PI * (v - 0.2)); return { lean: 0.13 + 0.1 * a, roll: -0.05 * p.side * pulls(p.u), twist: 0.26 * a * p.side }; }

// ── STEPPING IN ── v 0 (standing beside its bench, a hand on the rim) to 1 (sat down). s: the side you stand on; gy: the ground there, from its keel; z: the bench; hs: how high your hips are over your feet, standing
// -> { hips, feet: [left, right], lean, roll, hold: [left, right] on the rim how much, rims: [left, right] places }
export const BESIDE = HULL.rim[0] + 0.38, SOLE = 0.085, SIT = HULL.seat + 0.1;
export function stepIn(v, { s, gy, z, hs = 0.9, x0 = s * BESIDE }) {
  const near = s > 0 ? 1 : 0, far = 1 - near, fl = HULL.floor + SOLE, g = gy + SOLE, rim = rimAt(z)[1], part = (a, b) => ease((v - a) / (b - a)), foot = (from, to, a, b) => { const k = clamp((v - a) / (b - a)), e = ease(k), hi = Math.max(rim + 0.17 + SOLE, Math.max(from[1], to[1])), up = k <= 0 ? from[1] : k >= 1 ? to[1] : k < 0.5 ? mix(from[1], hi, ease(k * 2.1)) : mix(hi, to[1], ease((k - 0.5) * 2)); const c = ease((k - 0.16) / 0.68); return [mix(from[0], to[0], c), up, mix(from[2], to[2], c) - 0.12 * Math.sin(Math.PI * e)]; };
  const side = (i) => (i ? -1 : 1), stood = (i) => [x0 + side(i) * 0.1, g, z + (i === near ? 0.05 : -0.04)], in1 = [side(near) * 0.1, fl, z + 0.34], in2 = [side(far) * 0.1, fl, z + 0.33], end = (i) => [side(i) * 0.13, fl, z + 0.55 + (i ? 0.03 : -0.02)], feet = [null, null];
  const n = foot(stood(near), in1, 0.1, 0.4), f = foot(stood(far), in2, 0.48, 0.76), s1 = part(0.77, 0.885), s2 = part(0.885, 1), lift = (k) => 0.05 * Math.sin(Math.PI * k); feet[near] = lerp(n, end(near), s1); feet[near][1] += lift(s1); feet[far] = lerp(f, end(far), s2); feet[far][1] += lift(s2);
  // (the hips: over the leg that stands, across as the weight goes over, then down onto the bench)
  const across = part(0.25, 0.6), down = part(0.74, 0.99), low = part(0.04, 0.26), stand = [x0, gy + hs - 0.13 * low, z], inside = [s * 0.05, HULL.floor + hs - 0.27, z + 0.12], hips = lerp(lerp(stand, inside, across), [0, SIT, z], down); hips[2] += 0.08 * Math.sin(Math.PI * down);
  // (and bent over as far as the hands need it that hold the rim; a hand that cannot reach it lets it be)
  const hold = [0, 0], rims = [null, null], bent = Math.sin(Math.PI * clamp(v / 0.96)); hold[near] = part(0.02, 0.14) * (1 - part(0.5, 0.62)); hold[far] = part(0.34, 0.5) * (1 - part(0.82, 0.94)); for (const [i, d] of [[near, 0.42], [far, 0.34]]) { const [rx, ry] = rimAt(z + d); rims[i] = [s * rx, ry + 0.02, z + d]; }
  const short = (i, lean) => { const q = [hips[0] + side(i) * 0.17, hips[1] + 0.47 * Math.cos(lean), hips[2] + 0.47 * Math.sin(lean)]; return Math.hypot(q[0] - rims[i][0], q[1] - rims[i][1] - 0.02, q[2] - rims[i][2]) - 0.65; };
  let lean = 0.3 * bent + 0.3 * Math.sin(Math.PI * down); for (const i of [0, 1]) if (hold[i] > 0) { let a = lean, b = 0.95; if (short(i, a) > 0) { if (short(i, b) > 0) a = b; else for (let k = 0; k < 12; k++) { const m = (a + b) / 2; if (short(i, m) > 0) a = m; else b = m; } lean += Math.max(0, a - lean) * hold[i]; } } for (const i of [0, 1]) hold[i] *= clamp(1 - (short(i, lean) - 0.02) / 0.1);
  return { hips, feet, lean, roll: 0, hold, rims };
}

// ── WHERE IT CAN LIE ── half on the land, its bow to the water: every place round (x, z), nearest first, one try after another (a place, or null). ways: how many headings are tried (4: quarter turns); may(q)
export function moors(land, q) {
  const at = { x: q.x, z: q.z, h: q.h }, p = (x, z) => place(at, x, z), d = (z, x = 0) => wet(land, ...p(x, z)), no = (say) => ({ ok: false, say }); let any = 0; for (const z of [0.2, 0.35, 0.46, 0.6, 0.8]) any = Math.max(any, d(z * K)); if (any < 0.05 && !(d(0) > 0.05)) return no('Needs the edge of deep water');
  const lv = land.over(...p(0, 0.44 * K)); if (d(0.46 * K) < 0.16) return no('Its bow must be in the water'); if (d(-0.46 * K) > 0.04) return no('Its back must be on the land'); for (let z = 0.62 * K; z <= 0.46 * K + R.ahead; z += 0.6) if (d(z) < R.deep) return no('Too little water before it');
  const g = (x, z) => land.ground(...p(x, z)); if (g(0, -0.46 * K) - lv > R.up) return no('The bank is too steep'); for (const z of [-0.4, -0.2, 0, 0.2]) if (Math.abs(g(0.45, z * K) - g(-0.45, z * K)) > 0.3) return no('The bank is too steep'); if (d(0) > 0.55 || d(0.12 * K, 0.8) > 0.75) return no('Too deep beside it to get in'); if (Math.abs(lies(land, at).nose) > 0.3) return no('The bank is too steep'); return { ok: true, say: null, level: lv };
}
// (is it water worth a canoe, and no puddle: squares it can float over, one after another from there, till there are enough of them. kept: what has been looked at)
export function wide(land, x, z, kept = new Map()) {
  const s = 1.5, key = (a, b) => a * 1e5 + b, floats = (X, Z) => { for (const [i, j] of [[0, 0], [0.8, 0], [-0.8, 0], [0, 0.8], [0, -0.8]]) if (wet(land, X + i, Z + j) < R.draft) return false; return true; }, A = Math.round(x / s), B = Math.round(z / s), Q = [[A, B]], seen = new Set([key(A, B)]); let ok = kept.get(key(A, B));
  for (let i = 0; ok === undefined && i < Q.length; i++) { const [a, b] = Q[i], l = land.over(a * s, b * s); if (Q.length * s * s >= R.wide) { ok = true; break; } for (const [m, n] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const k = key(a + m, b + n); if (seen.has(k)) continue; const X = (a + m) * s, Z = (b + n) * s; if (!floats(X, Z) || Math.abs(land.over(X, Z) - l) > 0.3) continue; seen.add(k); if (kept.has(k)) { ok = kept.get(k); break; } Q.push([a + m, b + n]); } }
  ok = !!ok; for (const [a, b] of Q) kept.set(key(a, b), ok); return ok;
}
export function* finds(land, x, z, r, { ways: n = 4, may = () => true, most = R.most, apart: gap = 7, kept = new Map() } = {}) {
  const c = land.L.cell, half = land.L.world / 2, N = land.L.n, i0 = Math.floor((x + half) / c), j0 = Math.floor((z + half) / c), m = Math.ceil(r / c), kind = (i, j) => land.L.kind[j * N + i], isWet = (k) => k === 0 || k === 5 || k === 6, L = [];
  for (let j = Math.max(1, j0 - m); j <= Math.min(N - 2, j0 + m); j++) for (let i = Math.max(1, i0 - m); i <= Math.min(N - 2, i0 + m); i++) { if (!isWet(kind(i, j)) || (isWet(kind(i - 1, j)) && isWet(kind(i + 1, j)) && isWet(kind(i, j - 1)) && isWet(kind(i, j + 1)))) continue; const X = (i + 0.5) * c - half, Z = (j + 0.5) * c - half, D = Math.hypot(X - x, Z - z); if (D <= r) L.push([D, X, Z]); } L.sort((a, b) => a[0] - b[0]); const got = [];
  for (const [D, X, Z] of L) { let best = null; if (!got.some((g) => Math.hypot(g.x - X, g.z - Z) < gap)) for (let k = 0; k < n && !best; k++) { const h = k / n * Math.PI * 2; for (let l = -1; l <= 4; l++) { const q = { x: X - Math.sin(h) * l * 1.1, z: Z - Math.cos(h) * l * 1.1, h, turn: n === 4 ? k : h / (Math.PI / 2) };          // (its turn before `may` is asked: without one the game judged every place as if it lay straight, and only one bank ever had any)
      if (moors(land, q).ok && wide(land, q.x + Math.sin(h) * 5, q.z + Math.cos(h) * 5, kept) && may(q)) { best = { ...q, far: D }; break; } } } if (best) { got.push(best); yield best; if (got.length >= most) return; } else yield null; }
}

// ── STEPPING OUT ── beside your bench, on either side: { s, x, z, deep } where you stand, or null: no bank one step away. free(x, z): room for a body there. Never where there is no way on to the dry within a few steps
export function stepOut(land, at, z = HULL.bench[0], free = () => true) {
  let best = null; for (const s of [1, -1]) { const [x, w] = place(at, s * BESIDE, z), deep = wet(land, x, w); if (deep > R.wade || !free(x, w)) continue; let dry = 9; for (let a = 0; a < 12; a++) for (let l = 0.8; l < Math.min(dry, 5); l += 0.7) { const X = x + Math.sin(a / 12 * 6.283) * l, Z = w + Math.cos(a / 12 * 6.283) * l; const D = wet(land, X, Z); if (D > 0.95) break; if (D < 0.05) { dry = l; break; } } if (dry > 5) continue; const cost = deep * 2 + dry; if (!best || cost < best.cost) best = { s, x, z: w, deep, dry, cost }; } return best;
}
// how far it is shoved along itself till it can be got into, or pulled up till it lies half on the land: way 1 ahead, -1 back. -> metres (0: it lies well already), never more than rules_canoe.js's
export function shove(land, at, way, off = true, may = () => true) { const beside = (l) => { const q = { ...at, x: at.x + Math.sin(at.h) * l * way, z: at.z + Math.cos(at.h) * l * way }; return { q, H: held(land, q), deep: Math.min(...[1, -1].map((s) => wet(land, ...place(q, s * BESIDE, HULL.bench[0])))) }; }; let l = 0; for (; l < R.shove; l += 0.1) { const { q, H, deep } = beside(l + 0.1); if (!may(q)) break; if (off ? deep > 0.3 || H.all < 0.12 : H.middle > 0.1 || H.most > 0.55) break; } return l < 0.25 ? 0 : l; }
// which end lies on the land: 1 its bow, -1 its stern, 0 neither
export function landward(land, at) { const up = (z) => { const [x, w] = place(at, 0, z); return land.ground(x, w) - Math.max(land.over(x, w), -1e3); }, a = up(0.45 * K), b = up(-0.45 * K); return Math.max(a, b) < -R.draft - 0.1 ? 0 : a > b ? 1 : -1; }
// ── what the rest of the game may not do meanwhile (canoe.js) ──
// your partner sits in it, or is on the way to it: it says where they go before any other part is asked (the lookout sends them to its ladder, a fire has them sit by it: they hung in the air there and the canoe went on). more: gather.more
export const foremost = (more, has, mate) => { const m = { use() {}, here() {}, before: () => null, busy: false, mate: (dt) => (has() ? mate(dt) : null) }; more.unshift(m); return m; };
// nothing is let fall from the pack out there: it would sink to the bed, where nobody can wade. The refusal comes before anything leaves the pack. own: the pack (carry.own)
export const SINKS = 'It would sink: drop it on land', keepsPack = (own, out, say) => { const click = own.click; own.click = (r) => { if (r.act === 'drop' && out()) return say(SINKS); return click(r); }; };
// why you cannot get out here: a bank is right there, by an end or a side of it, but it is too steep or something stands there; or there is no bank at all
export const byBank = (land, at) => at.dry > 0.02 || [[0, HULL.half + 0.7], [0, -HULL.half - 0.7], [1.7, 0.8], [1.7, -0.8], [-1.7, 0.8], [-1.7, -0.8]].some((q) => wet(land, ...place(at, ...q)) < R.draft);
export const noBank = (land, at) => (byBank(land, at) ? 'No room to get out here: go along the bank' : 'Paddle to a bank to get out');
