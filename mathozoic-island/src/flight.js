// WHAT FLIES: an arrow, a spear, a bullet, a bolt: its path, and what it meets on the way. Plain sums, no page (tests/weapons.test.mjs). A point is [x, y, z] in metres, y up.
//   speedFor(per, d)      how fast it flies along the level so that it falls just d / per metres in d metres: the card's sum ("the arrow falls 1 m every 20 m") and the arrow are one and the same
//   launch({ from, at, per, d, g, speed }) -> F    from a point toward another; d: how far off what it is meant for is. per 0: straight
//   step(F, dt, world) -> null, or what it met: { what: 'animal' | 'tree' | 'stone' | 'wall' | 'ground' | 'water', id, at, way, far }; F.p, F.v go on
//      world: { animals, trunks, boulders, walls } as isle.near gives them (walls: its fences and what is built), ground(x, z), water(x, z) -> depth, room(p, way, long) -> how far along it a building's own wall is
//   angleFor(d, speed, up)       degrees a bolt is raised so that it comes down `up` metres higher, d metres off; or null: out of reach
export const G = 9.8;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], len = (a) => Math.hypot(...a);
export const speedFor = (per, d) => Math.sqrt(G * Math.max(4, d) * per / 2);
export const fallAt = (per, d) => (per ? d / per : 0);
// (an animal that walks: how far on it is by the time the thing arrives, as [x, z] to aim past where it is now; never more than `most` metres, so a runner has to be led by eye)
export function lead(a, d, per, most = 2.2) { const v = a && a.speed > 0.15 && per ? Math.min(most, a.speed * d / speedFor(per, d)) : 0; return v ? [Math.sin(a.heading) * v, Math.cos(a.heading) * v] : [0, 0]; }
export function launch({ from, at, per = 0, d = 40, speed = 0, r = 0.02 }) {
  const w = sub(at, from), l = len(w) || 1, way = w.map((v) => v / l), flat = Math.max(0.2, Math.hypot(way[0], way[2])), v = per ? speedFor(per, d) / flat : speed || 380;
  return { p: [...from], v: way.map((q) => q * v), g: per || speed ? G : 0, r, far: 0, t: 0, from: [...from] };
}
// how high an animal's middle is over its feet, how thick it is (half), and how high it carries its head, all as shares of its length, measured on the models themselves (each kind's by the word of near() in
// labs/dino/island.js, which gives the body's own half length and width); a swimmer and a flyer in the air are where near() says they are
const BUILT = { horned: [0.34, 0.17, 0.32], clubtail: [0.31, 0.17, 0.3], plateback: [0.36, 0.2, 0.2], longneck: [0.2, 0.09, 0.45], runner: [0.43, 0.07, 0.7], raptor: [0.3, 0.05, 0.42], tyrant: [0.26, 0.075, 0.34], midhunter: [0.26, 0.065, 0.32], fisher: [0.3, 0.12, 0.35], duckbill: [0.3, 0.11, 0.38], domehead: [0.41, 0.12, 0.6], eggthief: [0.46, 0.1, 0.75], scavenger: [0.33, 0.07, 0.55], mammal: [0.26, 0.13, 0.4] }, OTHER = [0.28, 0.1, 0.4];
export function shapeOf(a) {
  const [up, fat, hd] = a.swims || a.air > 0.4 ? [0, 0.08, 0] : BUILT[a.kind] || OTHER, high = up * a.long, thick = Math.max(0.09, (fat * a.long + a.wide / 2) / 2), s = Math.sin(a.heading), c = Math.cos(a.heading), h = Math.max(0.05, a.half), y = a.y + high;
  const m = a.mouth || { x: a.x + s * a.long * 0.42, y: a.y + hd * a.long, z: a.z + c * a.long * 0.42 };
  return { mid: [a.x, y, a.z], high, thick, parts: [[[a.x - s * h, y, a.z - c * h], [a.x + s * h, y, a.z + c * h], thick], [[a.x + s * h, y, a.z + c * h], [m.x, m.y, m.z], Math.max(0.06, thick * 0.5)], [[a.x - s * h, y, a.z - c * h], [a.x - s * a.long * 0.36, y, a.z - c * a.long * 0.36], Math.max(0.05, thick * 0.42)]] };
}
// where two stretches a-b and c-d come nearest: [how far along the first (0..1), how far apart]
export function nearest(a, b, c, d) {
  const u = sub(b, a), v = sub(d, c), w = sub(a, c), A = dot(u, u), B = dot(u, v), C = dot(v, v), D = dot(u, w), E = dot(v, w), den = A * C - B * B; let s = den > 1e-9 ? clamp((B * E - C * D) / den, 0, 1) : 0, t = C > 1e-9 ? (B * s + E) / C : 0; if (t < 0 || t > 1) { t = clamp(t, 0, 1); s = A > 1e-9 ? clamp((B * t - D) / A, 0, 1) : 0; }
  return [s, len(sub(add(a, u, s), add(c, v, t)))];
}
// the first point of a-b inside a round thing of radius r about c-d: along a-b from 0 to 1, or null (stepped in from the nearest point, so it stops at its skin)
function meets(a, b, c, d, r) { const [s, far] = nearest(a, b, c, d); if (far > r) return null; const L = len(sub(b, a)), back = L > 1e-6 ? Math.sqrt(Math.max(0, r * r - far * far)) / L : 0; return Math.max(0, s - back); }
const post = (q, y0, top) => [[q.x, y0, q.z], [q.x, top, q.z]];
// something that stands: a trunk (round), or a length of wall (heading, half its length, r half its thickness)
function stands(a, b, q, y0, top, r) {
  if (q.half > 0.02 && q.heading != null) {
    const s = Math.sin(q.heading), c = Math.cos(q.heading), rel = (p) => { const x = p[0] - q.x, z = p[2] - q.z; return [x * c - z * s, p[1], x * s + z * c]; }, A = rel(a), B = rel(b), w = (q.r || 0.1) + r, l = q.half + r; let lo = 0, hi = 1;
    for (const [i, m, n] of [[0, -w, w], [1, y0, top], [2, -l, l]]) { const e = B[i] - A[i]; if (Math.abs(e) < 1e-9) { if (A[i] < m || A[i] > n) return null; } else { let u = (m - A[i]) / e, v = (n - A[i]) / e; if (u > v) [u, v] = [v, u]; lo = Math.max(lo, u); hi = Math.min(hi, v); if (lo > hi) return null; } } return lo;
  }
  const [p0, p1] = post(q, y0, top); return meets(a, b, p0, p1, (q.r || 0.1) + r);
}
export function step(F, dt, W) {
  const n = Math.max(1, Math.ceil(len(F.v) * dt / 2)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const a = F.p, b = [a[0] + F.v[0] * h, a[1] + F.v[1] * h - 0.5 * F.g * h * h, a[2] + F.v[2] * h], way = sub(b, a), l = len(way) || 1; let best = null; const see = (u, what, id, more) => { if (u != null && (!best || u < best.u)) best = { u, what, id, ...more }; };
    for (const q of W.animals || []) if (!q.not) for (const [c, d, r] of (q.shape ||= shapeOf(q)).parts) see(meets(a, b, c, d, r + F.r), 'animal', q.id, { animal: q });
    for (const q of W.trunks || []) see(stands(a, b, q, W.ground(q.x, q.z) - 0.3, W.ground(q.x, q.z) + q.height * 0.72, F.r), 'tree', q.id);
    for (const q of W.boulders || []) { const y = W.ground(q.x, q.z); see(stands(a, b, { x: q.x, z: q.z, r: q.r * 0.85 }, y - 0.3, q.top ?? y + q.height * 0.9, 0), 'stone', q.id); }
    for (const q of W.walls || []) if (!q.open) { const y = W.ground(q.x, q.z); see(stands(a, b, q, y - 0.4, q.top != null && q.top > y - 1 ? q.top : y + (q.height ?? q.top ?? 1.2), F.r), 'wall', q.id); }
    if (W.room) { const u = W.room(a, way.map((v) => v / l), l); if (u < l - 1e-6) see(u / l, 'wall', 'building'); }
    const gb = W.ground(b[0], b[2]); if (b[1] < gb + F.r) { const ga = W.ground(a[0], a[2]), da = a[1] - ga, db = b[1] - gb; see(da <= 0 ? 0 : clamp(da / Math.max(1e-6, da - db), 0, 1), 'ground', null); }
    const dw = W.water ? W.water(b[0], b[2]) : 0; if (dw > 0.05 && b[1] < gb + dw) see(clamp((a[1] - gb - dw) / Math.max(1e-6, a[1] - b[1]), 0, 1), 'water', null);
    const w1 = [F.v[0], F.v[1] - F.g * h, F.v[2]]; F.t += h; if (best) { const at = add(a, way, best.u); F.far += l * best.u; F.p = at; return { ...best, at, way: way.map((v) => v / l), far: F.far }; } F.p = b; F.v = w1; F.far += l;
  }
  return null;
}
export function angleFor(d, speed, up = 0) { const v2 = speed * speed, k = v2 * v2 - G * (G * d * d + 2 * up * v2); return k < 0 ? null : Math.atan((v2 - Math.sqrt(k)) / (G * d)) * 180 / Math.PI; }
// what is aimed at: of the animals, the one nearest the middle of the sight (eye, way: where the picture's middle looks), so far to a side of it at most. drop(d): how far above it the sight is meant to stand
// (one behind the lab or a hill is not: seen(a) says so, asked of the nearest first)
export function aimedAt(animals, eye, way, { cone = 0.075, look = 160, drop = () => 0, seen = null } = {}) {
  const L = []; for (const a of animals) {
    const S = (a.shape ||= shapeOf(a)), w = sub(S.mid, eye), d = len(w); if (d > look || d < 0.6 || dot(w, way) <= 0) continue; const flat = Math.hypot(w[0], w[2]) || 1e-6, side = Math.atan2(w[0], w[2]) - Math.atan2(way[0], way[2]), h = Math.abs(Math.atan2(Math.sin(side), Math.cos(side))), v = Math.atan2(way[1], Math.hypot(way[0], way[2])) - Math.atan2(w[1], flat), big = (S.thick + a.half * 0.6) / d, tall = S.thick / d, fall = Math.atan2(drop(d), d);
    const oh = Math.max(0, h - big) / cone, ov = (v > 0 ? Math.max(0, v - tall - fall * 1.4) : Math.max(0, -v - tall)) / cone, q = Math.hypot(oh, ov) + d * 1e-4; if (q < 1) L.push({ q, animal: a, d, mid: S.mid });
  } L.sort((a, b) => a.q - b.q); for (const { q, ...got } of L) if (!seen || seen(got.animal)) return got; return null;
}
// what hides an animal from an eye: 'building' (room: how far a way is free, main.js walls.reach) or 'ground' (a hill). Its back is looked for, so that one behind a hump is seen as long as any of it is
export function hidden(eye, a, { ground, room = null }) {
  const S = (a.shape ||= shapeOf(a)), to = [S.mid[0], S.mid[1] + S.thick * 0.7, S.mid[2]], way = sub(to, eye), l = len(way) || 1; if (room && room(eye, way.map((v) => v / l), l) < l - 0.3) return 'building';
  const n = Math.ceil(l / 2.5); for (let i = 1; i < n; i++) { const p = add(eye, way, i / n); if (p[1] < ground(p[0], p[2]) - 0.15) return 'ground'; } return null;
}
