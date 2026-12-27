// A PERSON FELLING A TREE, THE SUMS (nothing drawn here, so the tests can run it): where the axe is at every moment of a
// swing, where the two hands are along its handle, how the body turns and leans under it, and when each blow lands. The AXE
// leads; grip.js lays the hands, the body and the legs on what this says.
//   Everything is in the chopper's own frame: x to their left, y up, z ahead, from the ground between their feet; metres.
//   A right-handed swing: the left hand holds the handle's end the whole time, the right slides from under the head down to
//   the left as the axe comes round. They stand side on, the trunk ahead of them and to their left.
//   standFor(radius, reach)     where the trunk's middle is from them: the edge meets the bark whatever its thickness
//   plan(n, seed)               when each of n blows is: [{ from, top, down, bite, high, ... }], no two the same
//   poseAt(plan, t, S)          the axe { at (the lower hand's place on the handle's line), h (butt to head), e (the way the
//                               edge faces) }, right (where the right hand is along the handle), and the body
//   progress(plan, t)           how many blows have landed, and how far into the next (the ring's ticks land with the edge)
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(...a);
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, square = (v, h) => norm(add(v, h, -dot(v, h)));
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)); export const ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

// ── the tools as they are held ── in the tool's own frame: its handle up y (the head's end +), its blade toward +x; `k`: metres
// for one of the model's units (items.js); mid: the handle's middle line [x, y] as the model bends it; edge: the middle of
// the cutting edge; low: the lower hand's middle; high: the upper hand's, just under the head; carry: where one hand holds
// it at its side (an axe just under its head, a spear at its balance); thick: its handle's radius there
const MID = [[0.03, -0.5], [-0.015, -0.25], [0.012, 0.05], [0, 0.47]];
export const TOOLS = {
  axe: { k: 0.72, mid: MID, edge: [0.23, 0.33], back: -0.13, high: 0.085, low: -0.41, carry: 0.1, thick: (y) => 0.025 - 0.003 * clamp((y + 0.5) / 0.97) },
  ironaxe: { k: 0.76, mid: MID, edge: [0.24, 0.33], back: -0.09, high: 0.085, low: -0.41, carry: 0.1, thick: (y) => 0.025 - 0.003 * clamp((y + 0.5) / 0.97) },
  spear: { k: 1.2, mid: [[0, -0.62], [0.012, -0.2], [-0.008, 0.2], [0, 0.45]], carry: -0.12, thick: () => 0.021 },
};
// the handle's middle line at a height along it (a smooth line through its four points), metres in the tool's own frame
export function handleAt(tool, y) {
  const P = tool.mid; let i = 0; while (i < P.length - 2 && y > P[i + 1][1]) i++; const [a, b] = [P[i], P[i + 1]], L = b[1] - a[1], u = clamp((y - a[1]) / L), s = (j) => (j <= 0 ? (P[1][0] - P[0][0]) / (P[1][1] - P[0][1]) : j >= P.length - 1 ? (P[j][0] - P[j - 1][0]) / (P[j][1] - P[j - 1][1]) : (P[j + 1][0] - P[j - 1][0]) / (P[j + 1][1] - P[j - 1][1])), u2 = u * u, u3 = u2 * u;
  return [((2 * u3 - 3 * u2 + 1) * a[0] + (u3 - 2 * u2 + u) * L * s(i) + (3 * u2 - 2 * u3) * b[0] + (u3 - u2) * L * s(i + 1)) * tool.k, y * tool.k];
}

// ── the swing ── the axe's poses for a person of the men's height (`size` 1), each { q, at, h }: q how far along the way
// (0 to 1), `at` the lower hand, `h` the handle's way from the butt to the head. The edge faces the way the head is going.
export const CUT = 0.58, DEPTH = 0.022;           // the notch's height over the ground; how far the edge goes in past the bark
export const BITE = { edge: [0.35, 0.81], h: norm([0.13, -0.29, 0.95]), e: norm([0.93, -0.30, -0.22]) };   // (edge: [x, z] at the bite)
export const DOWN = [{ q: 0, at: [-0.30, 1.29, 0.10], h: [-0.20, 0.62, -0.76] }, { q: 0.34, at: [-0.24, 1.21, 0.31], h: [-0.82, 0.56, 0.06] }, { q: 0.68, at: [-0.02, 0.97, 0.45], h: [-0.60, 0.05, 0.80] }];
export const BACK = [{ q: 0.16, at: [0.02, 0.83, 0.33], h: [-0.12, -0.14, 0.97] }, { q: 0.45, at: [-0.10, 0.94, 0.28], h: [-0.72, 0.10, 0.68] }, { q: 0.74, at: [-0.23, 1.12, 0.24], h: [-0.82, 0.55, -0.02] }];
// (the body: hips [left, up, ahead] from where they stand, their turn, the back's turn on top, the lean ahead and to the left)
export const BODY = { top: { hips: [-0.08, -0.05, -0.08], hip: -0.5, back: -0.82, lean: 0.05, side: -0.06 }, bite: { hips: [0.05, -0.10, 0.06], hip: 0.22, back: 0.34, lean: 0.46, side: 0.02 }, low: { hips: [0.0, -0.08, 0.0], hip: 0.0, back: 0.02, lean: 0.34, side: 0 } };
export const FEET = [{ at: [0.15, 0.17], toe: 0.14 }, { at: [-0.16, -0.15], toe: -0.62 }];   // (left, right: planted for the whole job)
export const PACE = { first: 0.78, back: 0.66, hang: 0.05, down: 0.30, stuck: 0.13 };
export const START = 0.2;                          // (the first draw-back begins this far along: the axe is not in the wood yet)

// ── THE PICK'S OWN BLOW ── not the axe's: face on to the rock, the left foot ahead, the pick up over the right shoulder, and down before them, the back and the knees going with it, its POINT first
// into the rock at the height it is dug. A tool says which way it is swung: TOOLS[id].way ('axe' where it says nothing)
const AXE = { BITE, DOWN, BACK, BODY, FEET, PACE, DEPTH };
const PICK = {
  DEPTH: 0.05, PACE: { first: 0.86, back: 0.8, hang: 0.07, down: 0.33, stuck: 0.17 }, FEET: [{ at: [0.13, 0.2], toe: 0.1 }, { at: [-0.15, -0.17], toe: -0.4 }],
  BITE: { edge: [0.0, 0.83], h: norm([0.05, 0.5, 0.86]), e: norm([0.0, -0.86, 0.5]) },
  DOWN: [{ q: 0, at: [-0.10, 1.40, 0.14], h: [-0.24, 0.40, -0.88] }, { q: 0.36, at: [-0.07, 1.40, 0.30], h: [-0.14, 0.97, -0.18] }, { q: 0.7, at: [-0.02, 1.10, 0.40], h: [-0.02, 0.86, 0.52] }],
  BACK: [{ q: 0.14, at: [0.0, 0.88, 0.33], h: [0.0, 0.62, 0.78] }, { q: 0.45, at: [-0.03, 1.12, 0.34], h: [-0.08, 0.92, 0.36] }, { q: 0.75, at: [-0.08, 1.33, 0.26], h: [-0.18, 0.92, -0.34] }],
  BODY: { top: { hips: [-0.02, -0.02, -0.05], hip: -0.2, back: -0.3, lean: -0.08, side: -0.03 }, bite: { hips: [0.02, -0.13, 0.03], hip: 0.03, back: 0.06, lean: 0.5, side: 0.0 }, low: { hips: [0.0, -0.08, 0.0], hip: 0.0, back: 0.0, lean: 0.34, side: 0 } },
};
export const WAYS = { axe: AXE, pick: PICK }, wayOf = (T) => WAYS[T?.way] || AXE;

const rnd = (s) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
export function plan(n, seed = 1, { PACE } = AXE) {
  const R = rnd(seed + 11), out = []; let t = 0;
  for (let i = 0; i < n; i++) { const v = 0.93 + 0.14 * R(), back = (i ? PACE.back : PACE.first) * v, down = PACE.down * (0.95 + 0.1 * R()), from = t, top = from + back, fall = top + PACE.hang * (0.6 + 0.9 * R()), bite = fall + down; out.push({ from, top, down: fall, bite, high: ((i % 2 ? 1 : -1) * (0.35 + 0.65 * R())) * 0.02, wide: (R() - 0.5) * 0.09, first: !i }); t = bite + PACE.stuck; }
  return out;
}
// (the first blow drawn quicker, k of its time, and all the others so much sooner: a page that wants it to land soon after the key)
export function quicken(plan, k = 0.8) { const f = plan[0], cut = (f.bite - f.from) * (1 - k); for (const q of ['top', 'down', 'bite']) f[q] = f.from + (f[q] - f.from) * k; for (const b of plan.slice(1)) for (const q of ['from', 'top', 'down', 'bite']) b[q] -= cut; return plan; }
// WHERE TO STAND SO THAT THE BLOW IS SEEN: the bearing from the trunk, given the bearing the view is from (`sight`) and theirs now
// (`from`). The axe comes round from their right, so the view should have them on its left, their right side to it: BESIDE is
// how far round from the view (radians), the nearest of it to where they are, so it is a sidestep. Then, one after another,
// what to try when a place is taken (`free(bearing)` says no); the last is where they are
export const BESIDE = [1.2, 1.65], turn = (a) => Math.atan2(Math.sin(a), Math.cos(a));
export function besideOf(sight, from, free = () => true) {
  const now = clamp(turn(sight - from), ...BESIDE); for (const k of [now, 1.4, 1.2, 1.65, 1.0, 1.9, 0.8, 2.2, -1.4, -1.0, -1.9]) if (free(sight - k)) return sight - k; return from;
}
export const secondsFor = (P) => P[P.length - 1].bite;
export function progress(P, t) { let n = 0; while (n < P.length && t >= P[n].bite - 1e-9) n++; const s = P[n]; return { n, into: s ? clamp((t - s.from) / (s.bite - s.from)) * 0.999 : 0 }; }

// the trunk's middle in the chopper's frame, for a trunk this thick at the notch
export function standFor(radius, reach = 1, { BITE, DEPTH } = AXE) { const e = norm([BITE.e[0], 0, BITE.e[2]]), r = radius - DEPTH; return [BITE.edge[0] * reach + e[0] * r, BITE.edge[1] * reach + e[2] * r]; }
// the axe at the bite, its edge's middle at `y` over the ground they stand on
export function biteAt(tool, y, reach = 1) { const { BITE } = wayOf(tool), { h, e } = BITE; return { at: lowerHand(tool, [BITE.edge[0] * reach, y, BITE.edge[1] * reach], h, e), h, e }; }
const lowerHand = (T, E, h, e) => add(add(E, h, -(T.edge[1] - T.low) * T.k), e, -(T.edge[0] * T.k - handleAt(T, T.low)[0]));

// a smooth way through keys [{ q, v }], each a list of numbers
function along(keys, q) {
  let i = 0; while (i < keys.length - 2 && q > keys[i + 1].q) i++; const a = keys[i], b = keys[i + 1], L = b.q - a.q, u = clamp((q - a.q) / L), u2 = u * u, u3 = u2 * u;
  const slope = (j, n) => { const p = keys[Math.max(0, j - 1)], r = keys[Math.min(keys.length - 1, j + 1)]; return (r.v[n] - p.v[n]) / (r.q - p.q); };
  return a.v.map((_, n) => (2 * u3 - 3 * u2 + 1) * a.v[n] + (u3 - 2 * u2 + u) * L * slope(i, n) + (3 * u2 - 2 * u3) * b.v[n] + (u3 - u2) * L * slope(i + 1, n));
}
const mixBody = (A, B, k, kh = k, kb = k) => ({ hips: A.hips.map((v, i) => v + (B.hips[i] - v) * kh), hip: A.hip + (B.hip - A.hip) * kh, back: A.back + (B.back - A.back) * kb, lean: A.lean + (B.lean - A.lean) * kb, side: A.side + (B.side - A.side) * kb });
// S: { tool, size (the person's height against the men's), reach (their arms against the men's), y (the notch over the ground they stand on) }
export function poseAt(P, t, S) {
  const { DOWN, BACK, BODY } = wayOf(S.tool); const T = S.tool, k = S.size ?? 1, m = S.reach ?? 1; t = Math.max(0, t); let i = 0; while (i + 1 < P.length && t >= P[i + 1].from) i++; const s = P[i], biteOf = (j) => biteAt(T, (S.y ?? CUT) + (P[j]?.high || 0), m);
  const row = (list, wide = 0) => list.map((p) => { const h = norm(add(p.h, [wide, -wide * 0.6, 0])); return { q: p.q, at: [p.at[0] * m, p.at[1] * k, p.at[2] * m], h }; });
  // (the edge's way at each key: the way the head is going there)
  const faced = (list) => list.map((p, j) => ({ q: p.q, v: [...p.at, ...p.h, ...(p.e || square(sub(list[Math.min(list.length - 1, j + 1)].h, list[Math.max(0, j - 1)].h), p.h))] }));
  const read = (keys, q) => { const v = along(keys, q), h = norm(v.slice(3, 6)); return { at: v.slice(0, 3), h, e: square(v.slice(6, 9), h) }; };
  const downKeys = () => faced([...row(DOWN, s.wide), { q: 1, ...biteOf(i) }]);
  if (t >= s.down) {
    // round and into the wood: hips first, then the shoulders, the arms and the axe last, ever faster until it stops dead
    const u = clamp((t - s.down) / (s.bite - s.down)), q = u < 1 ? 0.1 * u + 0.9 * Math.pow(u, 2.1) : 1, a = read(downKeys(), q), after = t - s.bite; let body = mixBody(BODY.top, BODY.bite, q, ease(u * 1.4), ease(u * 1.15));
    if (after > 0) { const sh = Math.exp(-after * 26) * Math.sin(after * 150) * 0.022; a.h = norm(add(a.h, a.e, sh * 0.6)); a.e = square(a.e, a.h); const E = biteOf(i), edge = onAxe(T, E, [T.edge[0] * T.k, T.edge[1] * T.k]); a.at = lowerHand(T, edge, a.h, a.e); }
    return { ...a, right: T.high + (T.low + 0.14 - T.high) * ease(q / 0.8), body, i, u, phase: after > 0 ? 'stuck' : 'down' };
  }
  // back and up over the rear shoulder (after a blow: pulled free first)
  const u = clamp((t - s.from) / (s.top - s.from)), q = s.first ? START + (1 - START) * ease(u) : ease(Math.pow(u, 0.92)), b = biteOf(Math.max(0, i - 1)), top = row(DOWN, s.wide)[0], e1 = faced([...row(DOWN, s.wide), { q: 1, ...biteOf(i) }])[0].v.slice(6);
  const keys = [{ q: 0, ...b }, ...row(BACK), { ...top, q: 1, e: e1 }].map((p, j, L) => ({ q: p.q, v: [...p.at, ...p.h, ...(p.e || square(sub(L[j - 1].h, L[j + 1].h), p.h))] })), a = read(keys, q);
  const low = q < 0.35 ? mixBody(BODY.bite, BODY.low, ease(q / 0.35)) : mixBody(BODY.low, BODY.top, ease((q - 0.35) / 0.65)); return { ...a, right: T.low + 0.14 + (T.high - T.low - 0.14) * ease((q - 0.28) / 0.5), body: low, i, u, phase: 'back' };
}
// a point of the axe in the chopper's frame: `x` toward the blade, `y` up the handle, `z` across (the tool's own, metres)
export function onAxe(tool, a, [x, y, z = 0]) { const c = [a.h[1] * a.e[2] - a.h[2] * a.e[1], a.h[2] * a.e[0] - a.h[0] * a.e[2], a.h[0] * a.e[1] - a.h[1] * a.e[0]], low = handleAt(tool, tool.low); return add(add(add(a.at, a.e, x - low[0]), a.h, y - low[1]), c, -z); }

// ── a hand closed round a handle ── seen from the side: a finger's joints along its own line from the knuckle, `L` the length
// of each bone, the handle's middle [y (along the hand toward the fingers), d (out of the palm)] from the knuckle, `r` the
// handle's radius with the finger's own flesh. How far each joint bends in all (radians), so every bone lies along the handle
export function wrapFinger(L, [cy, cd], r) {
  let y = 0, d = 0, was = 0; const out = [];
  for (const l of L) { const dy = cy - y, dd = cd - d, D = Math.hypot(dy, dd); let a = Math.atan2(dd, dy) - Math.asin(clamp(r / D)); if (a < was) a += a < was - Math.PI ? Math.PI * 2 : 0; a = clamp(a, was + (out.length ? 0.55 : 0), was + 1.75); out.push(a); y += Math.cos(a) * l; d += Math.sin(a) * l; was = a; }
  return out;
}
