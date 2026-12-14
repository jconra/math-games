// WHAT A VINE GROWS ON (FLORA VINES). A vine has no shape of its own: it takes the shape of what it climbs. A game hands
// a vine its support as plain numbers, and the vine's recipe grows along it:
//
//   import { wall, post, wires, pergola, hang, treeSupport, perch, onSupport } from './lib/support.js';
//   const ivyOnWall = onSupport(RECIPE.ivyClimbing, wall({ w: 5, h: 3 }));   // a recipe like any other
//   scene.add(flora.plant(ivyOnWall, { quality: 'normal' }));                  // planted at the wall's foot
//   flora.plant('ivyClimbing', { support: wall({ w: 5, h: 3 }) })             // the same, in one line
//
// Every support is in metres, in the vine's own frame: its foot (where it is planted) at the origin, y up. The game puts
// the vine where it puts the thing it climbs, with the same turn. No three.js here: the Flora Lab draws plain stand-ins
// of each (labs/flora/stands.js); a game draws its own wall, post or tree.
//
// A support is:
//   kind      'wall' | 'post' | 'tree' | 'wires' | 'pergola' | 'hang' | 'heap' (nothing to climb: a low heap on the ground)
//   parts     the solid things a stem lies on: { box: [x0, y0, z0, x1, y1, z1] } or a round rod { a: [x,y,z], b, r };
//             `ghost: true` a surface stems may lie across but nothing is drawn (a pergola's top, spanning the gaps
//             between its rafters; the heap's mound), `look` how the lab draws it ('stone', 'planks', 'wood', 'wire')
//   guides    named lines the main stems follow: { name: [{ pts: [[x,y,z]...], r }] }; r: the radius of the thing the
//             line runs down the middle of (a post's, a wire's: a stem twining round it keeps that far out), 0 on a face
//   feet      where stems start from the ground: [{ p, n }] (on the support's surface at its foot, n its outward way)
//   out       the way the vine faces when it has no surface (a hang: none)
// Everything is plain data, so a game can also build its own: a barn's wall is wall({ w: 9, h: 4 }), moved to the
// barn's side.

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], len = (a) => Math.hypot(a[0], a[1], a[2]), norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

// ---------------------------------------------------------------- the supports
// A WALL: a flat upright face `w` wide and `h` tall, its face `gap` behind the vine's foot (the wall runs along x, its
// face looking toward +z), `t` thick. look: 'stone' (a field-stone wall) or 'planks' (a plank wall, a shed's side).
export function wall({ w = 4, h = 2.6, t = 0.4, gap = 0.08, look = 'stone' } = {}) {
  const z = -gap;
  return { kind: 'wall', w, h, look, parts: [{ box: [-w / 2, 0, z - t, w / 2, h, z], look }],
    guides: { up: [{ pts: [[0, 0, z], [0, h, z]], r: 0 }],
      arms: [0.36, 0.62, 0.86].flatMap((f) => [-1, 1].map((s) => ({ pts: [[0, h * f, z], [s * w * 0.46, h * f + 0.06 * h * (1 - f), z]], r: 0 }))) },
    feet: [{ p: [0, 0, z], n: [0, 0, 1], spread: [w * 0.12, 0] }], face: [0, 0, 1] };
}
// A POST: a round upright `r` thick and `h` tall, standing `gap` behind the vine's foot (a fence post, a pole, a stake)
export function post({ r = 0.07, h = 2.2, gap = 0.04, look = 'wood' } = {}) {
  const c = [0, 0, -(r + gap)];
  return { kind: 'post', r, h, look, parts: [{ a: [c[0], -0.02, c[2]], b: [c[0], h, c[2]], r, look, flat: true }],
    guides: { up: [{ pts: [c, [c[0], h, c[2]]], r }] }, feet: [{ p: [0, 0, c[2] + r], n: [0, 0, 1], round: { c, r } }] };
}
// WIRES (or rails) ALONG A ROW: `heights` of the lines, `len` of the row this vine has (it is planted in the middle of
// it), `posts` at each end (a vineyard row's posts, a fence's), `rail` the lines are wooden rails this thick, not wire;
// `strings`: upright strings from the top line to the ground this far apart (a bean frame, a morning glory's), `stake`:
// a stake up the vine's own trunk to the lowest line (a vineyard's)
export function wires({ len: L = 2.4, heights = [0.8, 1.15, 1.5], posts = true, postR = 0.05, rail = 0, wire = 0.003, strings = 0, stake = false, look, atPost = false } = {}) {
  const r = rail || wire, top = heights[heights.length - 1], parts = [], ends = posts ? L / 2 : L / 2 + 0.3;
  // (atPost: the vine planted at a post's foot, the row running on from it along +x: a fence's, which it climbs up and along)
  const x0 = atPost ? L / 2 : 0, z = atPost ? -(postR + 0.04) : 0, X = (x) => x + x0;
  for (const y of heights) parts.push({ a: [X(-ends - (atPost ? 0.3 : 0)), y, z], b: [X(ends + (atPost ? 0.3 : 0)), y, z], r, look: rail ? 'wood' : 'wire' });
  if (posts) for (const x of [-L / 2, L / 2]) parts.push({ a: [X(x), -0.02, atPost ? z : -(postR - r)], b: [X(x), top + 0.12, atPost ? z : -(postR - r)], r: postR, look: 'wood', flat: true });
  if (stake) parts.push({ a: [0, -0.02, -0.022], b: [0, heights[0] + 0.03, -0.022], r: 0.014, look: 'wood', flat: true });
  const ups = [];
  if (strings) for (let x = -L / 2 + strings / 2; x < L / 2; x += strings) { const s = { a: [x, -0.02, 0], b: [x, top, 0], r: 0.0025, look: 'string' }; parts.push(s); ups.push({ pts: [[x, 0, 0], [x, top, 0]], r: 0.0025 }); }
  return { kind: 'wires', len: L, heights, look: look || (rail ? 'fence' : strings ? 'strings' : 'vineyard'), parts, atPost,
    guides: { trunk: [{ pts: stake ? [[0, 0, -0.022], [0, heights[0], -0.022]] : [[0, 0, 0], [0, heights[0], 0]], r: stake ? 0.014 : 0 }],
      cordon: [-1, 1].map((s) => ({ pts: [[0, heights[0], 0], [s * L * 0.5, heights[0], 0]], r })),
      up: [{ pts: [[0, 0, z], [0, top + 0.1, z]], r: atPost ? postR : 0 }],
      lines: atPost ? heights.map((y) => ({ pts: [[postR + 0.03, y, z], [L - postR - 0.03, y, z]], r }))
        : heights.flatMap((y) => [-1, 1].map((s) => ({ pts: [[s * 0.05, 0, 0.03], [s * 0.12, y, 0], [s * L * 0.5, y, 0]], r }))),          // (from the foot up to a line, then along it)
      strings: ups.length ? ups : [{ pts: [[0, 0, 0], [0, top, 0]], r: 0 }] },
    feet: [atPost ? { p: [0, 0, z + postR], n: [0, 0, 1], round: { c: [0, 0, z], r: postR } } : { p: [0, 0, 0], n: [0, 0, 1] }] };
}
// A PERGOLA: four posts and a flat wooden top of two beams and rafters across them, `w` along x and `d` deep (into -z),
// `h` tall to the rafters' top. The vine is planted at the front left post's foot; it climbs that post and spreads over
// the top. (The top's surface spans the gaps between the rafters as a `ghost`, so a stem can lie across them.)
export function pergola({ w = 3, d = 2.4, h = 2.4, postR = 0.075, beam = [0.08, 0.18], rafter = [0.05, 0.12], every = 0.4 } = {}) {
  const z0 = -(postR + 0.05), x0 = 0, parts = [], yb = h - rafter[1], yt = h;
  for (const [x, z] of [[x0, z0], [x0 + w, z0], [x0, z0 - d], [x0 + w, z0 - d]]) parts.push({ a: [x, -0.02, z], b: [x, yb, z], r: postR, look: 'wood', flat: true });
  for (const z of [z0, z0 - d]) parts.push({ box: [x0 - 0.3, yb - beam[1], z - beam[0] / 2, x0 + w + 0.3, yb, z + beam[0] / 2], look: 'wood' });
  const n = Math.max(2, Math.round((w + 0.4) / every)), side = x0 - 0.2 + (w + 0.4) * Math.ceil(0.2 * n / (w + 0.4) + 1e-6) / n - rafter[0] / 2;          // (side: the near side of the first rafter past the vine's post, which its stems go up over the beam)
  for (let i = 0; i <= n; i++) { const x = x0 - 0.2 + (w + 0.4) * i / n; parts.push({ box: [x - rafter[0] / 2, yb, z0 - d - 0.35, x + rafter[0] / 2, yt, z0 + 0.35], look: 'wood' }); }
  parts.push({ box: [x0 - 0.2, yt - 0.02, z0 - d - 0.35, x0 + w + 0.2, yt, z0 + 0.35], ghost: true });
  return { kind: 'pergola', w, d, h, z0, parts, top: yt,
    guides: { up: [{ pts: [[x0, 0, z0], [x0, yb - beam[1], z0]], r: postR }],
      over: [0, 1, 2, 3, 4, 5].map((i) => { const zf = z0 + beam[0] / 2 + 0.02, xs = side - 0.022, up = [[x0, yb - beam[1], zf], [xs, yb - 0.03, zf], [xs, yb + 0.05, zf], [xs, yt + 0.03, zf]], a = (i + 0.5) / 6 * Math.PI / 2, reach = Math.min(w / Math.max(1e-3, Math.cos(a)), d / Math.max(1e-3, Math.sin(a))) * 0.97;          // (up the beam's face between two rafters, then out over the top in a fan, from along the front to back along the side)
        return { pts: [...up, [x0 + Math.cos(a) * reach * 0.5, yt + 0.03, z0 - Math.sin(a) * reach * 0.5], [x0 + Math.cos(a) * reach, yt + 0.03, z0 - Math.sin(a) * reach]], r: 0 }; }),
      ...frameLines({ x0, z0, w, d, yb, yt, beam, rafter, xs: Array.from({ length: n + 1 }, (_, i) => x0 - 0.2 + (w + 0.4) * i / n), side }) },
    feet: [{ p: [x0, 0, z0 + postR], n: [0, 0, 1], round: { c: [x0, 0, z0], r: postR } }] };
}
// THE WHOLE FRAME OF A PERGOLA, for a vine that covers it (FLORA VINES FIX: an old wisteria's or a pergola grape's wood runs
// along every beam and rafter): `beams`, along the outer face of the front beam from the planted post to its far end, and
// up through the gap beside the post, back over the top and down to the outer face of the back beam and along it;
// `rafters`, one up through the gap beside each rafter from the front beam's face and back along its top to its far end
// (each starts where the front beam's line passes it, so a stem along the beam sends one up each rafter: t 'guide')
function frameLines({ x0, z0, w, d, yb, yt, beam, rafter, xs, side }) {
  const fy = yb - beam[1] + 0.035, zf = z0 + beam[0] / 2, zb = z0 - d - beam[0] / 2, top = yt + 0.02, gap = side - 0.03, far = x0 + w + 0.26, back = z0 - d - 0.33;
  return {
    beams: [{ pts: [[x0 + 0.02, fy, zf], [x0 + 0.4, fy, zf], [far, fy, zf]], r: 0, held: [] },
      { pts: [[x0 + 0.02, fy, zf], [gap, yb - 0.02, zf], [gap, top, zf - 0.05], [gap, top, zb + 0.06], [gap, yb - 0.02, zb], [gap + 0.3, fy, zb], [far, fy, zb]], r: 0, held: [] }],          // (held: a ring at each corner of the line, so a stem keeps its way round the beam's edge)
    rafters: xs.filter((x) => x > side && x < far).map((x) => { const o = x + rafter[0] / 2 + 0.035, s = x + rafter[0] / 2 + 0.02;
      return { pts: [[o, fy, zf], [o, yb - 0.02, zf], [s, top, zf - 0.1], [s, top, (zf + zb) / 2], [s, top, back]], r: 0, held: [] }; }),
  };
}
// A HANG: rope stems up from the vine's foot to `a` (a point up high: the top of a limb), looping down by `sag` and up
// again to `b`, then hanging free from there toward the ground. `over`: the limbs the rope lies over at a and b, as
// round rods ({ a, b, r }: perch() gives them), so the rope rests on them and never passes through. Without b: up to a and
// hanging from it.
export function hang({ a, b = null, sag = 0.3, over = [], drop = null, lift = 0.2, more = [], climb = null, ropes = [] } = {}) {
  const parts = [...over.map((o) => ({ ...o, look: o.look || 'limb', hidden: true })), ...more.map((o) => ({ ...o, hidden: true }))], guides = {};
  const A = add(a, [0, lift, 0]), B = b ? add(b, [0, lift, 0]) : null;          // (the line the ropes wind round, lifted off the limb by about a rope's thickness, so the ropes lie on it)
  // (round a limb: the rope comes up beside it on the side it comes from, over its top, and down the side it goes on to,
  // never through it)
  const wrap = (H, limb, from, to) => {
    if (!limb) return [H];
    const ax = norm(sub(limb.b, limb.a)), R0 = (limb.r || 0) + lift + 0.02, C = add(H, [0, -R0, 0]), U = norm(sub([0, 1, 0], mul(ax, ax[1]))), X = norm([ax[1] * U[2] - ax[2] * U[1], ax[2] * U[0] - ax[0] * U[2], ax[0] * U[1] - ax[1] * U[0]]);          // (U: the limb's own up, square to it; X: across it)
    const side = (q) => (dot(sub(q, C), X) >= 0 ? X : mul(X, -1)), si = side(from), so = side(to), k = Math.SQRT1_2, top = add(C, mul(U, R0));
    return [add(C, add(mul(si, R0 * 1.05), mul(U, -R0 * 0.35))), add(C, add(mul(si, R0 * k), mul(U, R0 * k))), top, add(C, add(mul(so, R0 * k), mul(U, R0 * k))), add(C, add(mul(so, R0 * 1.05), mul(U, -R0 * 0.35)))];
  };
  const path = climb ? climb.map((p) => p.slice()) : [[0, 0, 0], [A[0] * 0.15, A[1] * 0.35, A[2] * 0.15], [A[0] * 0.55, A[1] * 0.72, A[2] * 0.55]], held = [];          // (climb: its own way up from the foot, wound round a trunk: FLORA VINES FIX)
  const dnOf = (P) => (drop == null ? Math.min(1.2, P[1] * 0.25) : Math.max(0.5, P[1] - drop));
  if (B) {
    const span = len(sub(B, A)), dip = Math.min(sag * span, Math.max(0.3, climb ? (A[1] + B[1]) / 2 - 2.3 : Math.min(A[1], B[1]) - 1.8)), n = 10,          /* (an old liana's (climb): its loop sags to just over head height whatever the height of its two limbs: FLORA VINES FIX) */          /* (the loop's lowest point head-high or more, never on the ground) */ mid = []; for (let i = 2; i <= n - 2; i++) { const t = i / n, p = lerp3(A, B, t); p[1] -= dip * 4 * t * (1 - t); mid.push(p); }
    const out = norm([B[0] - A[0], 0, B[2] - A[2]]), dn = dnOf(B), down = [[B[0] + out[0] * 0.3, (B[1] + dn) * 0.5, B[2] + out[2] * 0.3], [B[0] + out[0] * 0.35, dn, B[2] + out[2] * 0.35]];
    const wa = wrap(A, over[0], path[path.length - 1], mid[0]); held.push(path.length + (over[0] ? 2 : 0)); path.push(...wa, ...mid);
    const wb = wrap(B, over[1], mid[mid.length - 1], down[0]); held.push(path.length + (over[1] ? 2 : 0)); path.push(...wb, ...down);
  } else {
    const dn = dnOf(A), down = [[A[0] + 0.3, (A[1] + dn) * 0.5, A[2]], [A[0] + 0.35, dn, A[2]]], wa = wrap(A, over[0], path[path.length - 1], down[0]);
    held.push(path.length + (over[0] ? 2 : 0)); path.push(...wa, ...down);
  }
  // (anywhere else the line passes into a limb or a trunk, it is pushed out of it, a rope's thickness clear)
  const solid = { parts: parts.filter((P) => P.r == null || P.r >= 0.01) }, clear = lift + 0.02;
  const near = (i, n0) => (i < n0 ? 0.15 : clear);          // (wound round a trunk, a rope lies close on its bark)
  for (let i = 1; i < path.length; i++) { if (held.includes(i)) continue; const c = near(i, climb ? climb.length : 0); for (let n = 0; n < 6; n++) { const h = nearest(solid, path[i]); if (!h || h.d >= c) break; path[i] = add(h.q, mul(h.n, c)); } }
  guides.rope = [{ pts: path, r: 0, held, ...(climb ? { rings: 'held', ringAt: climb.map((_, i) => i).filter((i) => i % 2 === 0) } : {}) }];          // (held: the points where the rope lies on a limb, which do not swing)
  // (more ropes: hanging free from points along the loop, as the liana's own long dropped stems)
  const hangs = []; if (B) for (const t of [0.3, 0.55, 0.78]) { const p = lerp3(A, B, t); p[1] -= Math.min(sag * len(sub(B, A)), Math.max(0.3, Math.min(A[1], B[1]) - 1.8)) * 4 * t * (1 - t); const sw = (t - 0.5) * 0.5; hangs.push({ pts: [p, [p[0] + sw * 0.4, p[1] * 0.6, p[2] + sw * 0.3], [p[0] + sw, 0.12, p[2] + sw * 0.6]], r: 0 }); }          // (down to the ground in a slight curve, as hanging lianas root where they touch)
  guides.drops = hangs.length ? hangs : [{ pts: [A, [A[0], Math.max(0.3, A[1] - 3), A[2]]], r: 0 }];
  // MORE ROPES (FLORA VINES FIX): an old liana is several ropes of different thickness: more loops between the trees, ropes
  // fallen from a limb straight to the ground and lying on it in a coil. Each `ropes` entry is a line of its own, under its
  // `name` in the guides: { name, from (its foot on the ground, or `climb`: its way up), a, b (the high points; without b
  // it falls from a), over: [the limb at a, at b], sag, coil (metres across, a coil on the ground at its end, or none) },
  // lying over its limbs and pushed clear of the trees as the first is
  for (const Q of ropes) {
    const qA = add(Q.a, [0, lift, 0]), qB = Q.b ? add(Q.b, [0, lift, 0]) : null, f = Q.from || [0, 0, 0], ov = Q.over || [];
    const pts = Q.climb ? Q.climb.map((p) => p.slice()) : Q.from ? [f.slice(), [lerp(f[0], qA[0], 0.15), qA[1] * 0.35, lerp(f[2], qA[2], 0.15)], [lerp(f[0], qA[0], 0.55), qA[1] * 0.72, lerp(f[2], qA[2], 0.55)]] : [], hold = [];          // (no foot: it hangs from its limb, its end tucked in over the limb's far side)
    let end = qA;
    if (qB) {
      const span = len(sub(qB, qA)), dip = Math.min((Q.sag ?? sag) * span, Math.max(0.3, (qA[1] + qB[1]) / 2 - 2.4)), mid = []; for (let i = 2; i <= 8; i++) { const t = i / 10, p = lerp3(qA, qB, t); p[1] -= dip * 4 * t * (1 - t); mid.push(p); }
      const wa = wrap(qA, ov[0], pts[pts.length - 1], mid[0]); hold.push(pts.length + (ov[0] ? 2 : 0)); pts.push(...wa, ...mid); end = qB;
      const out = norm([qB[0] - qA[0], 0, qB[2] - qA[2]]), nx = [qB[0] + out[0] * 0.4, qB[1] * 0.6, qB[2] + out[2] * 0.4];
      const wb = wrap(qB, ov[1], mid[mid.length - 1], nx); hold.push(pts.length + (ov[1] ? 2 : 0)); pts.push(...wb);
    } else { const o2 = Q.out || [0.3, 0], wa = wrap(qA, ov[0], pts.length ? pts[pts.length - 1] : add(qA, [-o2[0], -1, -o2[1]]), add(qA, [o2[0], -1, o2[1]])); const k0 = pts.length ? 0 : 1; hold.push(pts.length + (ov[0] ? 2 : 0) - k0); pts.push(...wa.slice(k0)); }
    // (down from its last limb to the ground, a little out from it, and there a loose coil lying on the ground)
    const o = Q.out ? norm([Q.out[0], 0, Q.out[1]]) : norm([end[0] - (Q.b ? Q.a[0] : f[0]), 0, end[2] - (Q.b ? Q.a[2] : f[2])]), last = pts[pts.length - 1], foot = [last[0] + o[0] * 0.35, 0.09, last[2] + o[2] * 0.35];
    pts.push([lerp(last[0], foot[0], 0.5), lerp(last[1], 0.09, 0.45), lerp(last[2], foot[2], 0.5)], [lerp(last[0], foot[0], 0.9), lerp(last[1], 0.09, 0.85), lerp(last[2], foot[2], 0.9)], foot);
    if (Q.coil) { hold.push(pts.length - 1); const c = Q.coil / 2, side = [-o[2], 0, o[0]], C = add(foot, mul(o, c)); for (let i = 1; i <= 9; i++) { const a = Math.PI + i / 9 * Math.PI * 1.7; if (i === 1 || i === 9) hold.push(pts.length); pts.push([C[0] + (o[0] * Math.cos(a) + side[0] * Math.sin(a)) * c * (1 - i * 0.03), 0.09, C[2] + (o[2] * Math.cos(a) + side[2] * Math.sin(a)) * c * (1 - i * 0.03)]); } }
    else hold.push(pts.length - 1);
    for (let i = 1; i < pts.length; i++) { if (hold.includes(i)) continue; const c = near(i, Q.climb ? Q.climb.length : 0); for (let n = 0; n < 6; n++) { const h = nearest(solid, pts[i]); if (!h || h.d >= c) break; pts[i] = add(h.q, mul(h.n, c)); } }
    (guides[Q.name] ||= []).push({ pts, r: 0, held: hold, rings: 'held', ...(Q.climb ? { ringAt: Q.climb.map((_, i) => i).filter((i) => i % 2 === 0) } : {}) });          // (ringAt: round a trunk too a ring at every other one of its points, so no straight piece cuts into the bark)
  }
  return { kind: 'hang', a, b, sag, parts, guides, feet: [{ p: [0, 0, 0], n: [0, 1, 0] }], hanging: true };
}
// TWO LIBRARY TREES A ROPE LOOPS BETWEEN (a liana's): `woodA`, `woodB` from grow.js woodOf(); tree A stands just behind
// the vine's foot, tree B `gap` metres on along +x. -> { support (a hang over a limb of each, the trunks and great limbs
// of both in it so nothing is grown through them), trees: [{ at: [x, 0, z] }, { at }] (where to plant the two trees) }
export function betweenTrees(woodA, woodB, { gap = 9, sag = 0.5, drop = null, at = 0.55, minY = 3, more: many = true } = {}) {
  const tA = treeSupport(woodA), tB = treeSupport(woodB), pa = perch(woodA, [0.5, 1], { at, minY }), pb = perch(woodB, [-0.5, 1], { at, minY });
  const out = norm([pa.p[0] - tA.foot[0], 0, pa.p[2] - tA.foot[2]]), atA = [-(tA.foot[0] + out[0] * (tA.trunkR + 0.12)), 0, -(tA.foot[2] + out[2] * (tA.trunkR + 0.12))], atB = [atA[0] + gap, 0, atA[2]];          // (the vine's foot beside tree A's trunk, on the side its limb reaches out to)
  const mv = (o, at) => ({ ...o, a: add(o.a, at), b: add(o.b, at) });
  const more = [...tA.parts.map((o) => mv(o, atA)), ...tB.parts.map((o) => mv(o, atB))];
  if (!many) return { support: hang({ a: add(pa.p, atA), b: add(pb.p, atB), over: [mv(pa.over, atA), mv(pb.over, atB)], sag, drop, more }), trees: [{ at: atA }, { at: atB }] };
  // (FLORA VINES FIX, `more`: an old liana's other ropes: the first winds once round tree A's trunk on its way up; a second
  // loop the other way, from tree B's foot over one of its limbs and across to another of A's, deeper; and two ropes
  // fallen straight from high limbs of each tree to the ground, lying there in a coil)
  const cA = add(tA.foot, atA), cB = add(tB.foot, atB), up = Math.min(pa.p[1] * 0.7, (tA.fork ?? 3) * 0.9);
  const climb = windUp(woodA, atA, [0, 0, 0], up, 0.7, 0.15, add(pa.p, atA)), pa2 = perch(woodA, [0.9, -0.6], { at: 0.72, minY }), pb2 = perch(woodB, [-0.9, -0.6], { at: 0.4, minY }), fa = perch(woodA, [-0.7, -0.7], { at: 0.78, minY: minY + 1 }), fb = perch(woodB, [0.6, 0.8], { at: 0.82, minY: minY + 1 });
  const footB = add(cB, mul(norm([-0.3, 0, -1]), tB.trunkR + 0.14));
  const ropes = [
    { name: 'loops', from: footB, climb: windUp(woodB, atB, footB, Math.min(pb2.p[1] * 0.65, (tB.fork ?? 3) * 0.85), -0.5, 0.12, add(pb2.p, atB)), a: add(pb2.p, atB), b: add(pa2.p, atA), over: [mv(pb2.over, atB), mv(pa2.over, atA)], sag: Math.max(0.5, sag) * 1.4, coil: 0 },
    { name: 'falls', a: add(fa.p, atA), over: [mv(fa.over, atA)], out: [-0.6, -0.5], coil: 0.9 },
    { name: 'falls', a: add(fb.p, atB), over: [mv(fb.over, atB)], out: [0.5, 0.6], coil: 0.7 },
  ];
  return { support: hang({ a: add(pa.p, atA), b: add(pb.p, atB), over: [mv(pa.over, atA), mv(pb.over, atB)], sag, drop, more, climb, ropes }), trees: [{ at: atA }, { at: atB }] };
}
// a rope's way up a library tree's trunk, wound round it `turns` times (less than 0: the other way), from `from` on the
// ground beside it to `top` metres up, `off` metres out from its bark (the trunk's own radius at each height, its root
// flare at its foot); in the vine's frame, the tree planted at `at`
function windUp(wood, at, from, top, turns, off, toward = null) {          // (toward: it ends on the side of the trunk facing that point, where it leaves for its limb, so its way up there does not cross the trunk)
  const trunk = wood.filter((A) => A.level === 0).sort((p, q) => q.rad[0] - p.rad[0])[0], P = trunk.pts.map((p) => add(p, at)), c0 = P[0];
  const rAt = (y) => { let i = 0; while (i < P.length - 2 && P[i + 1][1] < y) i++; const f = clamp((y - P[i][1]) / ((P[i + 1][1] - P[i][1]) || 1), 0, 1); return { c: lerp3(P[i], P[i + 1], f), r: lerp(trunk.rad[i], trunk.rad[i + 1], f) }; };
  const a0 = Math.atan2(from[2] - c0[2], from[0] - c0[0]), pts = [[from[0], Math.max(from[1], 0.03), from[2]], [from[0], 0.3, from[2]]];          // (straight up out of the ground first, so its foot is not a ring lying on its side, half under the ground)
  let sweep = turns * TAU; if (toward) { const d = Math.atan2(toward[2] - c0[2], toward[0] - c0[0]) - a0; let best = Infinity; for (let k = -3; k <= 3; k++) { const w = d + k * TAU; if (Math.sign(w) === Math.sign(turns) && Math.abs(w - sweep) < Math.abs(best - sweep)) best = w; } if (best < Infinity) sweep = best; }
  const n = Math.max(8, Math.round(Math.abs(sweep) / TAU * 12));
  for (let i = 1; i <= n; i++) { const t = i / n, y = lerp(0.45, top, Math.pow(t, 0.55)), { c, r } = rAt(y), a = a0 + sweep * t; pts.push([c[0] + Math.cos(a) * (r + off), y, c[2] + Math.sin(a) * (r + off)]); }
  return pts;
}
// NOTHING TO CLIMB: a low heap on the ground, a mound `r` wide and `h` high the stems sprawl over
export function heap({ r = 0.8, h = 0.35 } = {}) {
  return { kind: 'heap', r, h, parts: [{ dome: [r, h], ghost: true }, { ground: true, ghost: true }], guides: {}, feet: [{ p: [0, 0, 0], n: [0, 1, 0] }], pullOut: true };
}
export const HEAP = heap();
// A TREE: the trunk and its great limbs as round rods, from a library tree as grown (grow.js `woodOf`). The vine is
// planted at the trunk's foot on its +z side.
export function treeSupport(wood, { limbs = true, upTo = Infinity } = {}) {
  const parts = [], trunk = wood.filter((A) => A.level === 0).sort((p, q) => q.rad[0] - p.rad[0])[0];
  if (!trunk) throw new Error('Flora: that tree has no trunk to climb');
  for (const A of wood) if (A.level === 0 || (limbs && A.level === 1 && A.rad[0] > 0.04)) for (let i = 0; i + 1 < A.pts.length; i++) if (A.pts[i][1] < upTo) parts.push({ a: A.pts[i], b: A.pts[i + 1], r: A.rad[i], r1: A.rad[i + 1], look: 'tree', hidden: true });
  if (trunk.flare > 1) { const T = norm(sub(trunk.pts[1], trunk.pts[0])), b = add(trunk.pts[0], mul(T, trunk.flareH)); parts.push({ a: add(trunk.pts[0], [0, -0.05, 0]), b, r: trunk.rad[0] * (1 + (trunk.flare - 1) * 1.6), r1: trunk.rad[0] * 1.08, look: 'tree', hidden: true }); }          // (its root flare and root bumps)
  const c = trunk.pts[0], r = trunk.rad[0] * (1 + (trunk.flare - 1) * 1.6);
  const starts = wood.filter((A) => A.level === 1 && A.rad[0] > 0.04).map((A) => A.pts[0][1]), fork = starts.length ? Math.min(...starts) : trunk.pts[trunk.pts.length - 1][1];          // (fork: where the first great limb leaves the trunk)
  return { kind: 'tree', parts, guides: { up: [{ pts: trunk.pts, r: trunk.rad[1] }] }, feet: [{ p: [c[0], 0, c[2] + r], n: [0, 0, 1], round: { c, r } }], trunkR: r, foot: c, fork };
}
// A good place up in a library tree for a rope to hang from: on top of a great limb, about `at` of the way out along it,
// the limb as near the way `toward` (x, z) as any, and near level, so a rope lies over it. -> { p (on top of the limb), over: { a, b, r } (the limb's piece) }
export function perch(wood, toward = [1, 0], { at = 0.45, minY = 2 } = {}) {
  const tw = norm([toward[0], 0, toward[1]]); let best = null, bs = -Infinity;
  for (const A of wood) { if (A.level !== 1) continue; const n = A.pts.length - 1, i = clamp(Math.round(at * n), 1, n - 1), p = A.pts[i]; if (p[1] < minY) continue;
    const out = norm([p[0], 0, p[2]]), dl = norm(sub(A.pts[i + 1], A.pts[i - 1])), s = dot(out, tw) * 2 + A.rad[0] * 4 - Math.abs(p[1] - 4) * 0.05 - Math.abs(dl[1]) * 3; if (s > bs) { bs = s; best = { A, i }; } }
  if (!best) { if (minY > 0) return perch(wood, toward, { at, minY: 0 }); throw new Error('Flora: no limb to hang from'); }
  const { A, i } = best, a = A.pts[i - 1], b = A.pts[i + 1], r = A.rad[i];
  return { p: add(A.pts[i], [0, r + 0.02, 0]), over: { a, b, r: Math.max(A.rad[i - 1], A.rad[i + 1], r) } };
}
// the same support moved: by `by` (x, y, z) and turned `turn` radians about the upright (so a perch found in one tree's
// frame can be handed to a vine planted elsewhere)
export function moved(p, by = [0, 0, 0], turn = 0) { const c = Math.cos(turn), s = Math.sin(turn); return [p[0] * c - p[2] * s + by[0], p[1] + by[1], p[0] * s + p[2] * c + by[2]]; }

// ---------------------------------------------------------------- the nearest surface
// -> { q (the nearest point on the support's surface), n (its outward way there), d (how far p is outside it; less than
// 0 inside), part }. `solid`: only the parts that are drawn (not the ghost surfaces), for "does this cut through it".
export function nearest(S, p, solid = false) {
  let best = null;
  for (const P of S.parts) { if (solid && P.ghost) continue; const h = nearPart(P, p); if (h && (!best || h.d < best.d)) { best = h; best.part = P; } }
  return best || { q: p, n: [0, 1, 0], d: Infinity, part: null };
}
function nearPart(P, p) {
  if (P.box) {
    const [x0, y0, z0, x1, y1, z1] = P.box, q = [clamp(p[0], x0, x1), clamp(p[1], y0, y1), clamp(p[2], z0, z1)], v = sub(p, q), l = len(v);
    if (l > 1e-9) return { q, n: mul(v, 1 / l), d: l };
    const pen = [[p[0] - x0, [-1, 0, 0]], [x1 - p[0], [1, 0, 0]], [p[1] - y0, [0, -1, 0]], [y1 - p[1], [0, 1, 0]], [p[2] - z0, [0, 0, -1]], [z1 - p[2], [0, 0, 1]]].sort((a, b) => a[0] - b[0])[0];
    return { q: add(p, mul(pen[1], pen[0])), n: pen[1], d: -pen[0] };
  }
  if (P.a) {
    const ab = sub(P.b, P.a), t = clamp(dot(sub(p, P.a), ab) / (dot(ab, ab) || 1), 0, 1), c = add(P.a, mul(ab, t)), r = P.r1 != null ? lerp(P.r, P.r1, t) : P.r;
    let v = sub(p, c), l = len(v);
    if (P.flat && (t <= 0 || t >= 1)) { const axis = norm(ab), along = dot(sub(p, P.a), axis), across = sub(sub(p, P.a), mul(axis, along)), ra = len(across); if (t >= 1 && ra < r) return { q: add(P.b, across), n: axis, d: along - len(ab) }; }          // (a post's flat top)
    if (l < 1e-9) { v = Math.abs(ab[1]) > 0.9 * len(ab) ? [1, 0, 0] : [0, 1, 0]; l = 1; }
    const n = mul(v, 1 / l); return { q: add(c, mul(n, r)), n, d: l - r };
  }
  if (P.dome) {
    const [R, H] = P.dome, s = [p[0] / R, Math.max(0, p[1]) / H, p[2] / R], l = len(s) || 1e-9;
    const q = [p[0] / l, Math.max(0, p[1]) / l, p[2] / l], n = norm([q[0] / (R * R), q[1] / (H * H), q[2] / (R * R)]);
    return { q, n, d: (l - 1) * Math.min(R, H) };
  }
  if (P.ground) return { q: [p[0], 0, p[2]], n: [0, 1, 0], d: p[1] };
  return null;
}
// p moved onto the support's surface, `off` out from it (a stem's radius): -> { p, n }
export function onto(S, p, off = 0) {
  if (S.kind === 'pergola' && p[1] > S.top - 0.15 && p[0] > -0.2 && p[0] < S.w + 0.2 && p[2] < S.z0 + 0.35 && p[2] > S.z0 - S.d - 0.35) return { p: [p[0], S.top + off, p[2]], n: [0, 1, 0], d: p[1] - S.top };          // (over a pergola's top: laid on the rafters, never down the side of one into the gap between)
  const h = nearest(S, p); return { p: add(h.q, mul(h.n, off)), n: h.n, d: h.d };
}

// ---------------------------------------------------------------- a vine's recipe on its support
// A vine recipe carries `onto(support)`: the axes, foliage and flowers it grows on that kind of support (and with none,
// on HEAP). This makes the recipe the grower draws: the vine's own, with the support in it.
export function onSupport(recipe, support) {
  if (!recipe.vine) return recipe;
  const S = support || HEAP, k = S.kind, kinds = recipe.vine.on || [];
  if (k !== 'heap' && !kinds.includes(k)) throw new Error('Flora: ' + recipe.id + ' does not grow on a ' + k + ' (it grows on: ' + kinds.join(', ') + ')');
  const top = k === 'heap' ? recipe.vine.heapH ?? 0.6 : k === 'hang' ? Math.max(S.a[1], S.b ? S.b[1] : 0) : k === 'tree' ? S.climbTo ?? Math.max(1.5, S.fork ?? 3) : k === 'wires' ? S.heights[S.heights.length - 1] : S.h ?? recipe.height;
  const r = { ...recipe, height: top, ...recipe.vine.grow(S), support: S, on: k };
  if (recipe.lowForms) r.lowForms = { potato: recipe.vine.grow(S, 'potato'), map: recipe.vine.grow(S, 'map') };          // (its cheap tiers: fewer stems and leaves, drawn bigger: vines.js lowForm)
  return r;          // (its height: what it grows on's, as high as it climbs)
}
// the supports a lab or a test shows a vine on, by name, each a plain example of its kind
export function exampleSupport(kind, opts = {}) {
  switch (kind) {
    case 'wall': return wall({ w: 4, h: 2.6, look: opts.look || 'stone' });
    case 'planks': return wall({ w: 4, h: 2.6, look: 'planks' });
    case 'post': return post({ h: opts.h || 2.2 });
    case 'wires': return wires({ len: 2.4, heights: [0.8, 1.15, 1.5], stake: true });
    case 'fence': return wires({ len: 2.4, heights: [0.45, 1.0], rail: 0.035, postR: 0.06, atPost: true });
    case 'strings': return wires({ len: 1.4, heights: [1.9], wire: 0.004, strings: 0.28, postR: 0.04 });
    case 'pergola': return pergola({});
    default: return HEAP;
  }
}
