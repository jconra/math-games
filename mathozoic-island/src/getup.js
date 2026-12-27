// UP INTO A SADDLE AND DOWN AGAIN, as a person does it: from beside it, on its left or its right. A low one: both hands on the saddle, a foot up into place, a push, and the other leg swung over
// its back behind the saddle. A tall one: up a rope ladder that hangs from the saddle, foot and hand by turns, then the leg over. Getting down is the same, backwards. Plain arithmetic
// (tests/getup.test.mjs); mount.js puts it on you.
//   const L = planUp({ P, ground, wide, side, body, deck })     -> { secs, n, spot: [x, z] where you stand, rungs: [heights] ... }
//   poseUp(L, t, out) -> out     t seconds, 0 to L.secs: { hips, feet: [left, right], hands: [left, right], palms, fingers, turn, lean, chin, wear (0..1: from how you stood to this), on (0..1: how much of
//                                it goes with its back), out: [left, right] knees, pole }
// All of it in the seat's own frame, metres: x to the animal's left, y up from the seat's middle, z ahead. P: how you sit (mount.js poseOf). ground: how high the ground lies there (under 0).
// wide(d): how far out its side is, d metres under the seat. side: 1 its left, -1 its right. body: your own measures (pi-nebula/src/moves.js M.body). deck: a seat with a floor (the long-neck's)
export const GETUP = { wear: 0.2, first: 0.55, step: 0.4, swing: 0.95, spring: 1.2, one: 1.0, rung: 0.42, few: 2, wide: 0.64 }; // (few, wide: up to that high, metres, one or two loops to put a foot in, that far apart, and no ladder of many rungs)
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (t) => { t = clamp(t); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k, mix3 = (a, b, k) => [mix(a[0], b[0], k), mix(a[1], b[1], k), mix(a[2], b[2], k)], over = (v, a, b) => clamp((v - a) / (b - a));
// (a smooth way through some places, u 0..1)
function through(L, u) { const n = L.length - 1, f = clamp(u) * n, i = Math.min(n - 1, Math.floor(f)), t = f - i, a = L[Math.max(0, i - 1)], b = L[i], c = L[i + 1], d = L[Math.min(n, i + 2)]; return [0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t)); }

// rest: how high the ground lies when it stands level (its ladder's rungs are made for that; only the first step is longer or shorter on a slope)
export function planUp({ P, ground, rest = ground, wide, side = 1, body, deck = null }) {
  const leg = body.a + body.b, ankle = Math.max(0.04, body.hs - leg * 0.985), near = side > 0 ? 0 : 1, zs = P.hips[2], low = ground + ankle, foot = P.feet[near], top = deck ? [side * (deck.wide + 0.08), deck.y - 0.22, zs] : [side * Math.max(Math.abs(foot[0]), wide(Math.max(0, -foot[1])) - 0.02), foot[1], foot[2]], from = rest + ankle, high = top[1] - from;
  const n = high <= GETUP.one ? 1 : Math.max(2, high < GETUP.few ? Math.ceil((high - 0.05) / GETUP.wide) : Math.ceil((high - 0.15) / GETUP.rung)), rungs = Array.from({ length: n + 1 }, (_, j) => (j === 0 ? low : from + high * j / n)), side0 = (y) => Math.max(wide(Math.max(0, -y)), deck ? deck.wide + 0.1 : 0), L = { P, side, near, far: 1 - near, leg, zs, low, top, n, rungs, wide: side0, deck, stand: ground + body.hs, long: leg * 0.965, reach: leg * 0.992, arm: body.u + body.f + 0.05 };
  L.swing = n === 1 ? GETUP.spring : GETUP.swing; L.step = GETUP.step * Math.sqrt(Math.max(1, high / n / GETUP.rung)); L.climb = GETUP.first + (n - 1) * L.step; L.secs = L.climb + L.swing; L.spot = [side * (side0(L.stand - 0.1) + 0.3), zs];
  // (where a hand takes hold: the front of the saddle, its back, or the ladder's rope)
  L.back = [side * 0.1, P.hands[near][1] * 0.8, zs - 0.3]; L.holds = (y, front) => (y > 0.05 || n === 1 ? (deck ? [side * deck.wide, deck.y + 0.2, zs + (front ? 0.2 : -0.2)] : front ? P.hands[near] : L.back) : [side * (side0(Math.min(y, -0.2)) + 0.02), Math.min(y, -0.2), zs + (front ? 0.15 : -0.15)]);
  return L;
}

export function poseUp(L, t, out = {}) {
  const { P, side: s, near, far, zs, rungs, n } = L, feet = out.feet || (out.feet = [null, null]), hands = out.hands || (out.hands = [null, null]), fingers = out.fingers || (out.fingers = [null, null]), palms = out.palms || (out.palms = [null, null]);
  t = clamp(t, 0, L.secs); const v = over(t, L.climb, L.secs), out2 = (y) => s * (L.wide(Math.min(y, -0.45)) + 0.1), at = (j, front) => (j <= 0 ? [L.spot[0] - s * 0.02, L.low, zs + (front ? 0.1 : -0.1)] : j >= n ? L.top : [s * (L.wide(rungs[j]) + 0.02), rungs[j], zs + (front ? 0.09 : -0.09)]);
  // ── the climb ── one step after another: the foot that comes next goes two rungs up, the hand across from it takes hold higher, and you push up on the other
  const j = t < GETUP.first ? 1 : Math.min(n, 2 + Math.floor((t - GETUP.first) / L.step)), u = t < GETUP.first ? t / GETUP.first : clamp((t - GETUP.first - (j - 2) * L.step) / L.step), hipAt = (q) => (q <= 0 ? L.stand : rungs[q - 1] + L.long);
  let y = mix(hipAt(j - 1), hipAt(j), ease(u)); const x0 = mix(L.spot[0], out2(L.stand - 0.1), ease(t / GETUP.first)); let x = j === 1 ? x0 : out2(y - 0.1), z = zs;
  for (const i of [0, 1]) { const front = i === near, mine = (q) => ((n - q) % 2 === 0) === front, up = (q) => { while (q > 0 && !mine(q)) q--; return Math.max(0, q); }, a = at(up(j - 1), front), b = at(up(j), front), w = ease(over(u, j === 1 ? 0.25 : 0.05, 0.8)), p = mix3(a, b, w); if (b !== a && up(j) !== up(j - 1)) { p[0] += s * 0.1 * Math.sin(w * Math.PI); } feet[i] = p; }
  // (the hands: at the first step both go up to where they hold; then by turns, each across from the foot that moves)
  for (const i of [0, 1]) { const front = i === near, mine = (q) => ((n - q) % 2 === 0) !== front, hold = (q) => { while (q > 1 && !mine(q)) q--; return L.holds(hipAt(q) + 0.42, front); }, hang = [L.spot[0], L.stand - 0.05, zs + (front ? 0.24 : -0.24)]; hands[i] = j === 1 ? mix3(hang, hold(1), ease(over(u, 0, 0.8))) : mix3(hold(j - 1), hold(j), ease(u)); }
  let turn = -s * Math.PI / 2, lean = (0.12 + (n > 1 ? 0.33 * ease(over(y, -1.2, -0.4)) : 0)) * ease(t / 0.4), knees = 1; const lean0 = lean;
  // ── the leg over ── up to stand in it, the other leg behind you and over its back, round to look ahead, and down into the seat
  if (v > 0) {
    const tall = L.top[1] + L.long * 0.97, rise = ease(over(v, 0, 0.42)), sit = ease(over(v, 0.55, 1)), in1 = ease(over(v, 0.3, 0.85)), sx = s * Math.max(Math.abs(L.top[0]) * 0.8, 0.2) + s * 0.06, y0 = hipAt(n), xw = out2(y0 - 0.1); y = mix(mix(y0, tall, rise), P.hips[1], sit); x = mix(mix(n === 1 ? out2(L.stand - 0.1) : xw, sx, rise), P.hips[0], in1); z = zs + 0.05 * Math.sin(v * Math.PI);
    const from = feet[far], hang = [s * Math.max(Math.abs(sx), L.wide(tall - L.reach * 0.97) + 0.03), tall - L.reach * 0.97, zs - 0.16], w = over(v, 0.08, 0.96), F = P.feet[far]; let p;
    if (L.deck) { const G = [s * L.deck.wide * 0.6, L.deck.y + 0.42, zs + 0.1]; p = through([from, hang, G, F], ease(w)); const q = ease(over(v, 0.45, 1)); feet[near] = through([L.top, [s * L.deck.wide * 0.8, L.deck.y + 0.38, zs + 0.15], P.feet[near]], q); }
    else { feet[near] = mix3(L.top, P.feet[near], ease(over(v, 0.45, 0.95))); p = through([from, hang, [s * 0.4, 0.3, zs - 0.68], [-s * 0.08, 0.46, zs - 0.62], [-s * 0.52, 0.12, zs - 0.3], F], w * w * (3 - 2 * w) * 0.5 + w * 0.5); }
    feet[far] = p; hands[near] = mix3(hands[near], P.hands[near], ease(over(v, 0, 0.3))); hands[far] = mix3(hands[far], P.hands[far], ease(over(v, 0.3, 0.7)));
    turn *= 1 - ease(over(v, 0.25, 0.9)); lean = lean0 * (1 - v) + 0.4 * Math.sin(Math.PI * clamp(v * 1.05)) ** 2 * (L.deck ? 0.5 : 1); knees = 1 - ease(over(v, 0.4, 1));
  }
  // (no leg longer than it is: what it cannot reach, hangs under you)
  out.hips = [x, y, z]; for (const i of [0, 1]) { const f = feet[i], w = x + (i === 0 ? 1 : -1) * 0.09 * Math.cos(turn), hz = z - (i === 0 ? 1 : -1) * 0.09 * Math.sin(turn), d = Math.hypot(f[0] - w, f[1] - y, f[2] - hz); if (d > L.reach) { const k = L.reach / d; feet[i] = [w + (f[0] - w) * k, y + (f[1] - y) * k, hz + (f[2] - hz) * k]; } }
  { const l = Math.sin(lean) * 0.48, h = [x + Math.sin(turn) * l, y + Math.cos(lean) * 0.48, z + Math.cos(turn) * l], far1 = L.arm; for (const i of [0, 1]) { const c = i === 0 ? 1 : -1, sh = [h[0] + c * 0.16 * Math.cos(turn), h[1], h[2] - c * 0.16 * Math.sin(turn)], q = hands[i], d = Math.hypot(q[0] - sh[0], q[1] - sh[1], q[2] - sh[2]); if (d > far1) hands[i] = mix3(sh, q, far1 / d); } }
  const rope = L.n > 1 && v <= 0; for (const i of [0, 1]) { const onRope = rope && hands[i][1] < 0; palms[i] = onRope ? [-s, 0, 0] : [0, -1, 0]; fingers[i] = onRope ? [-s * 0.3, 1, 0] : [Math.sin(turn), -(P.fall || 0.25), Math.cos(turn)]; }
  out.turn = turn; out.lean = lean; out.chin = -0.3 * ease(t / 0.4) * (1 - ease(v / 0.6)); out.knees = knees; out.wear = ease(t / GETUP.wear); out.on = ease(over(t, L.climb - 0.1, L.climb + L.swing * 0.6)); return out;
}
// WHEN A FOOT LANDS on the way, in the order it happens, so that it can be heard: -> [{ t, foot: 0 | 1, rung }]     t: seconds of poseUp (going down they count backwards). rung: 0 the ground, L.n its place at
// the saddle. Going up a foot is there at 0.8 of its step; going down it is where it set off from, at the step's beginning, and the first is the leg that was swung over
export function landings(L, up = true) {
  const out = [], at = (j, u) => (j === 1 ? GETUP.first * u : GETUP.first + (j - 2 + u) * L.step), foot = (j) => ((L.n - j) % 2 === 0 ? L.near : L.far);
  for (let j = 1; j <= L.n; j++) out.push(up ? { t: at(j, 0.8), foot: foot(j), rung: j } : { t: at(j, j === 1 ? 0.25 : 0.05), foot: foot(j), rung: Math.max(0, j - 2) });
  if (!up) { out.push({ t: L.climb + 0.04 * L.swing, foot: L.far, rung: L.n - 1 }); out.reverse(); } return out;
}
// THE LADDER of a tall one, as places along its two ropes and its rungs' heights: from the saddle's edge down its side, hanging free under its widest place. -> { ropes: [[x, y, z]], rungs: [[x, y, z]] } or null
export function ladderOf(L) { if (L.n < 2) return null; const end = L.rungs[1] - 0.16, ropes = [], N = Math.max(4, Math.round(-end / 0.12)); for (let i = 0; i <= N; i++) { const y = -0.02 + (end + 0.02) * i / N; ropes.push([L.side * Math.max(0.05, L.wide(y) - 0.045), y, L.zs]); } return { ropes, rungs: L.rungs.slice(1, L.n + (L.deck ? 1 : 0)).map((y) => [L.side * Math.max(0.05, L.wide(y) - 0.03), y - 0.09, L.zs]) }; }
