// THE GROWER: a recipe (plain data, recipes.js) in, a plant out, as plain arrays of numbers. Nothing here knows about
// three.js or a browser, so it runs in tests and in a worker as it is; flora.js wraps the arrays for drawing.
//
//   growPlant(recipe, { seed, growth, quality | triangles | detail, uv }) ->
//     { position, normal, uv, colA, colB, colC, wind, index, triangles, height, radius, crown, stats }
//
// One system for every plant:
//   AXES     a stem or trunk, and what grows off it, level by level (limbs, twigs, frond ribs, cactus arms), each a
//            bending line with a thickness, placed on its parent by a rule (a spiral, rings, pairs, a rosette at the top)
//   FOLIAGE  what the axes carry: clumps of leaf cards, conifer sprays, fronds, single leaves, rings of branchlets,
//            crossed tuft cards, flower heads, leaf-base armour on a trunk
//   GROWTH   0..1 from seed to full grown: the same plant (same seed, same limbs in the same places), smaller, with
//            fewer limbs and no fine levels yet
//   DETAIL   a quality tier or a triangle budget: the outline is kept and the fine detail goes first (fewer, bigger
//            cards; flat instead of cupped; fewer sides and bends on the wood; the thinnest twigs not drawn)
//   LIGHT    worked out here once per plant and stored per corner: a normal that points out of the crown (never along a
//            card), how dark it is inside and low down, how much light gets through from behind
// The limb, the leaf clump, the cupped card, the roof-shaped spray, the crown normal and the crown shade follow The Golden
// Line's tree generator (MIT, see ../NOTICE); the whorls with a height each, the forking sage and the sky-seen shading
// follow the game's maker's Montana trees.
import { hash, stream } from './rng.js?v=19';
import { BARK_SPAN, barkIndex, packCells, SPROUT_SHAPES } from './cells.js?v=19';
import { skyField } from './light.js?v=19';
import { flowerOf, carry, emitHead, FLOWER_CELLS, SHADE } from './flower.js?v=19';

// ---- small vector helpers on [x, y, z] ----
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const UP = [0, 1, 0];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mixH = (a, b, t) => { const p = rgb(a), q = rgb(b); return '#' + [0, 1, 2].map((i) => Math.round(lerp(p[i], q[i], t)).toString(16).padStart(2, '0')).join(''); };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, GOLDEN = 2.39996323;
const unit = (R) => { const z = R.range(-1, 1), a = R.range(0, TAU), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
const rng = (v, R) => (Array.isArray(v) ? R.range(v[0], v[1]) : v);
// a side vector square to `d`, level where it can be
const sideOf = (d) => { let s = cross(UP, d); if (len(s) < 1e-3) s = cross([1, 0, 0], d); return norm(s); };

// '#rrggbb' or [r, g, b] bytes -> bytes (the colours are kept as the screen shows them and turned to light in the shader)
export function rgb(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// DUSTY (FLORA MAKER): how sun and dust grey and pale a plant's green, 0 lush .. 1 dusty, in light (linear) colour: first
// toward its own grey (a little warm), then toward the pale grey-buff of dust. A recipe's `dust` is baked into its corners
// (growPlant); a copy's own dustiness (flora.field's place) runs the same sum in the shader (DUST_GLSL). Matched to
// photographs of the same plant lush and dusty (yucca, sagebrush; SM/FLORA_MAKER.md).
export const DUST = { grey: 0.62, pale: 0.4, warm: [1.04, 1, 0.88], col: [0.3, 0.29, 0.23] };
export function dustLinear(c, d) { const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; return c.map((v, i) => { const g = l * DUST.warm[i], v1 = v + (g - v) * d * DUST.grey; return v1 + (DUST.col[i] - v1) * d * DUST.pale; }); }
export const dustBytes = (b, d) => dustLinear(b.map((v) => Math.pow(v / 255, 2.2)), d).map((v) => clamp(Math.round(Math.pow(Math.max(0, v), 1 / 2.2) * 255), 0, 255));
export const DUST_GLSL = () => `vec3 floraDust(vec3 c, float d) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = mix(c, l * vec3(${DUST.warm.map((v) => v.toFixed(4)).join(', ')}), d * ${DUST.grey.toFixed(4)}); return mix(c, vec3(${DUST.col.map((v) => v.toFixed(4)).join(', ')}), d * ${DUST.pale.toFixed(4)}); }`;

// The quality tiers, as shares of the plant's full triangle count (a recipe may name its own counts in `quality`).
export const TIERS = { potato: 0.1, normal: 0.42, gaming: 1 };
export const COLOUR_VARY = 0.3;          // how far one copy of a plant may be lighter or darker than the next (growPlant's `vary` scales it; a recipe's `colourVary` sets its own)
export const MAP_TRIANGLES = 100;          // the Map tier (quality: 'map'): about this many triangles a tree, unless another number is asked
export const MAP_FILL = 0.4;          // (the Map form's big cards cover at least this share of the leaf cards' area at full detail)
export const BLOSSOM_GROW = { leaf: 3.6, bloom: 4.2 };          // (a tree in blossom thinned by the detail dial: how much bigger its kept leaf and blossom cards may grow, at most)

// ------------------------------------------------------------------ the mesh being filled (or only counted)
class Geo {
  constructor(counting) {
    this.counting = counting; this.n = 0; this.tris = 0; this.woodTris = 0; this.S = 1; this.parts = {}; this.at = 0;
    if (!counting) { this.pos = []; this.nor = []; this.uv = []; this.a = []; this.b = []; this.c = []; this.w = []; this.idx = []; this.mode = []; this.cc = []; this.cf = []; this.bw = []; this.th = []; }
    this.tag = 0; this.glow = 0; this.through = null;          // (FLORA MAKER: what the corners now made are, for a tint (flower.js PART), how much they glow, and a flower head's own light-through)
    this.bend = null; this.bendS = null;          // (the wind's chain: the link the corners now made hang from, and how far along it they are, if not by distance)
  }
  // p: position (before the plant's scale); n: normal; A/B/C: colours as bytes; ao, outer, root 0..1; flutter, phase 0..1;
  // bark: 1 for wood; mode: 0 lit already, 1 a leaf to be shaded by the sky it sees, 2 wood (shaded the same way), 3 a crown card, 4 a flower head (as 1, with little light through)
  vert(p, n, u, v, A, B, C, ao, outer, root, flutter, phase, bark, mode) {
    if (this.counting) return this.n++;
    const thr = mode === 4 ? this.through ?? SHADE.through : 1;
    if (mode === 4) outer *= thr;          // (mode 4: a flower head, shaded as a leaf by the sky it sees, but light hardly shines through it: its flower's own `shade.through`)
    const S = this.S;
    this.pos.push(p[0] * S, p[1] * S, p[2] * S); this.nor.push(n[0], n[1], n[2]); this.uv.push(u, v);
    // (a leaf card also carries its middle and the way it faces, so the shader can swing it to face the viewer when it would be seen edge-on)
    const cd = this.card; if (cd) { this.cc.push(cd[0] * S, cd[1] * S, cd[2] * S); this.cf.push(this.face[0], this.face[1], this.face[2]); } else { this.cc.push(p[0] * S, p[1] * S, p[2] * S); this.cf.push(0, 0, 0); }
    this.a.push(A[0], A[1], A[2], ao * 255); this.b.push(B[0], B[1], B[2], outer * 255); this.c.push(C[0], C[1], C[2], root * 255);
    this.w.push(this.tag * 32 + Math.round(clamp(this.glow, 0, 1) * 31), flutter * 255, phase * 255, bark ? 255 : this.noFade ? 128 : 0); this.mode.push(mode); this.th.push(thr);          // (the first: the part (flower.js PART) times 32, and its glow 0..31)          // (128: a card that keeps its edge-on parts: a frond, a single leaf)
    if (this.track && this.bend) { const L = this.track.get(this.bend) || []; L.push([this.n, this.bendS]); this.track.set(this.bend, L); }
    // (on a stem drawn as rings, as the drawn stem moves: a frond picture laid along it too)
    if (!this.noBend) { const b = this.bend && this.bend.rings ? hostBend(this.bend, p, this.bendS) : bendAt(this.bend, p, this.bendS); this.bw.push(b[0] * S, b[1] * S, b[2] * S, b[3] * S, b[4] * S, b[5] * S, b[6] * S); }
    return this.n++;
  }
  part(name) { this.parts[name] = (this.parts[name] || 0) + this.tris - this.at; this.at = this.tris; }          // (the triangles of each kind of part, for the rigs: stats.parts)
  tri(a, b, c, wood) { this.tris++; if (wood) this.woodTris++; if (!this.counting) this.idx.push(a, b, c); }
}

// ------------------------------------------------------------------ axes
const pointOn = (ax, t) => { const f = clamp(t, 0, 1) * (ax.pts.length - 1), i = Math.min(ax.pts.length - 2, Math.floor(f)); return lerp3(ax.pts[i], ax.pts[i + 1], f - i); };
const radiusOn = (ax, t) => { const f = clamp(t, 0, 1) * (ax.rad.length - 1), i = Math.min(ax.rad.length - 2, Math.floor(f)); return ax.rad[i] + (ax.rad[i + 1] - ax.rad[i]) * (f - i); };
const dirOn = (ax, t) => { const f = clamp(t, 0, 1) * (ax.pts.length - 1), i = Math.min(ax.pts.length - 2, Math.floor(f)); return norm(sub(ax.pts[i + 1], ax.pts[i])); };

// a bending limb from `start` heading `dir`, pulled toward `pull` and wandering a little at each step
function limb(R, start, dir, length, r0, r1, { segs = 4, pull = UP, strength = 0.18, wander = 0.14, bulge = 0, sag = 0, elbow = 0 }) {
  const pts = [start.slice()], rad = [r0];
  let d = norm(dir), p = start.slice();
  for (let i = 1; i <= segs; i++) {
    const f = i / segs, turn = elbow ? (f <= elbow ? 0.2 : 2.4) : 1;          // (an elbow: nearly level at first, then round and up, as a saguaro's arm)
    d = norm(add(add(d, mul(pull, strength * turn)), add(mul(unit(R), wander), [0, -sag * f, 0])));
    p = mad(p, d, length / segs);
    pts.push(p.slice()); rad.push((r0 + (r1 - r0) * f) * (1 + bulge * Math.sin(Math.PI * Math.min(1, f * 1.05))));
  }
  return { pts, rad };
}

// ------------------------------------------------------------------ the wind's chain (FLORA 7)
// Every plant moves as one connected thing. Each stem, branch and twig bends about where it leaves its parent, and
// everything it carries (its own branches, twigs, leaf clumps, flowers) moves with it, adding its own smaller bend on
// top: trunk, then branch, then twig, then leaf. Each corner of the mesh keeps the sum of its chain as seven numbers,
// which the shader turns into movement with the world's one wind (lib/wind.js):
//   W     how far it leans, in metres, for a lean of 1 (a metre sideways for every metre of height) of the wind there
//   A, B  the stems' own small sways in its chain, each with its own phase, added up: the shader moves it by
//         A sin(wt) + B cos(wt), which is every stem in the chain swaying at its own phase (sways of one speed add up
//         to one sway, so a chain of any length costs the same)
// A stem's bend grows with the square of the way along it (none at its foot, most at its tip), times its length and its
// stiffness. What a stem carries takes the bend of the place it sits on, so a joint never opens, however it moves.
export const BEND = { own: 0.55, rStiff: 0.006, leaf: 0.35, head: 0.22, blade: 1, brush: 0.3, frond: 0.3, fan: 0.4 };
// how far a stem bends for its thickness (metres through its middle): a thin flower stalk nearly as far as a grass blade
// (1), a shrub's stem a sixth of that, a tree's limb about a fiftieth, its trunk hardly at all
export const stiffness = (r) => 1 / (1 + Math.pow(Math.max(0, r) / BEND.rStiff, 1.2));
const NOBEND = [0, 0, 0, 0, 0, 0, 0];
// how fast a plant's stems sway of their own (radians a second): a grass tuft or a flower about once in two and a half
// seconds, a shrub a little slower, a tall tree once in ten (a long stem swings slowly)
export const swayBeat = (H) => clamp(2.4 / Math.sqrt(Math.max(0.5, H)), 0.6, 2.6);
function bendAt(N, q, s) {
  if (!N) return NOBEND;
  if (!N.k && !N.amp) return N.C;
  if (N.hang) {          // a hanging strand (WILLOW): it swings as a chain hung from its top, the tip most, and the swing runs down it as a ripple
    const u = s != null ? clamp(s, 0, 1.4) : clamp(len(sub(q, N.p)) / N.len, 0, 1.4), f = N.len * Math.pow(u, N.pow), C = N.C, o = N.amp * f, a = N.a - N.lag * u, oc = o * Math.cos(a), os = o * Math.sin(a), d = N.d;
    return [C[0] + N.k * f, C[1] + d[0] * oc, C[2] + d[1] * oc, C[3] + d[2] * oc, C[4] + d[0] * os, C[5] + d[1] * os, C[6] + d[2] * os];
  }
  const u = s != null ? clamp(s, 0, 1.4) : clamp(len(sub(q, N.p)) / N.len, 0, 1.4), f = N.len * u * u, C = N.C, o = N.amp * f, oc = o * N.c, os = o * N.s, d = N.d;
  return [C[0] + N.k * f, C[1] + d[0] * oc, C[2] + d[1] * oc, C[3] + d[2] * oc, C[4] + d[0] * os, C[5] + d[1] * os, C[6] + d[2] * os];
}
// a link of the chain, hung on `parent` where it is `s` along it (or nearest the point q): it bends from `p` over `length`
// with stiffness k (0: it only rides on its parent), and sways a little of its own, across `along`, at its own phase
// (a stem is drawn as straight pieces between its rings, and in the wind each piece stays straight: a part that sits
// between two rings takes the share of the two rings' moves that the drawn wood there has, so it stays on it)
function hostBend(N, q, s) {
  const R = N.rings; if (!R || s == null || R.length < 2) return bendAt(N, q, s);
  if (N.hang && s > R[R.length - 1] + 1e-6) return bendAt(N, q, s);          // (a hanging strand drawn as wood only near its top: below that its leaves follow the strand itself)
  let i = 0; while (i < R.length - 2 && R[i + 1] < s) i++;
  const a = bendAt(N, null, R[i]), b = bendAt(N, null, R[i + 1]), f = R[i + 1] > R[i] ? clamp((s - R[i]) / (R[i + 1] - R[i]), 0, 1) : 0;
  return a.map((v, k) => v + (b[k] - v) * f);
}
function bendNode(parent, s, q, p, length, k, along, phase) {
  const a = (phase ?? 0) * TAU, side = sideOf(along), b = cross(along, side), t = a * 3.7 + 1.3;
  return { C: parent ? hostBend(parent, q, s) : NOBEND, p, len: Math.max(1e-3, length), k, amp: k * BEND.own, d: norm(add(mul(side, Math.cos(t)), mul(b, Math.sin(t)))), c: Math.cos(a), s: Math.sin(a) };
}
const rides = (parent, s, q) => ({ C: hostBend(parent, q, s), k: 0, amp: 0 });          // (rides on its parent there, no bend of its own: a leaf clump on its twig's end)
const polyLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += len(sub(pts[i], pts[i - 1])); return L; };
// how far along an axis (0..1) the point nearest p is, and how far off it
function paramOn(A, p) {
  let best = 0, bd = Infinity; const n = A.pts.length - 1;
  for (let i = 0; i < n; i++) { const a = A.pts[i], ab = sub(A.pts[i + 1], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1), d = len(sub(p, mad(a, ab, t))); if (d < bd) { bd = d; best = (i + t) / n; } }
  return { t: best, d: bd };
}
// an axis's link: on the axis it grows from (or its `host`: a spur, an added twig) where it leaves it
function axisNode(sk, A) {
  if (A.bn) return A.bn;
  const P = A.host ? A.host.ax : A.parent && A.parent.pts ? A.parent : null, pn = P ? axisNode(sk, P) : null, at = A.host ? A.host.t : A.t;
  const r = A.rule.tube === false ? null : (A.rad[0] + A.rad[A.rad.length - 1]) / 2, k = (A.rule.bend ?? (r == null ? BEND.frond : stiffness(r))) * sk.windK;
  A.bn = bendNode(pn, at, null, A.pts[0], polyLen(A.pts), k, norm(sub(A.pts[A.pts.length - 1], A.pts[0])), A.phase);
  if (P) A.bn.host = { ax: P, t: at };
  A.bn.foot = A.pts[0]; A.bn.kind = A.tag;
  if (A.rule.hang) {          // (WILLOW: a hanging strand leans by more the further down it (a chain, not a rod: `leanPow`), swings `swing` times as
    // far as a stem of its thickness would, across the way its twig sends it (neighbours on one twig together), and the
    // swing reaches its tip `lag` (radians) after its top)
    const B = A.bn, a = A.phase * TAU;
    B.hang = true; B.pow = A.rule.leanPow ?? 1.25; B.lag = A.rule.lag ?? 2.2; B.a = a; B.amp = k * BEND.own * (A.rule.swing ?? 2); B.d = [Math.cos(a), 0, Math.sin(a)];
  }
  return A.bn;
}
// the wood nearest a point (the trunks only, if asked and there are any): { ax, t }
function nearestHost(sk, p, trunks) {
  const list = trunks && sk.trunks.length ? sk.trunks : sk.tubes; let best = null, bd = Infinity;
  for (const A of list) { const r = paramOn(A, p); if (r.d < bd) { bd = r.d; best = { ax: A, t: r.t }; } }
  return best;
}
const hostLink = (sk, h, foot) => { if (!h) return null; const N = rides(axisNode(sk, h.ax), h.t); N.host = h; N.foot = foot; N.kind = 'rides'; return N; };
// a leaf card's link: the leaf mass it belongs to rides on the twig (or limb) that carries it; a conifer's hanging
// curtain bends with its branch; the crown's shaded heart and a conifer's core ride on the trunk
function cardLink(sk, card) {
  if (card.ofSpray) return sprayLink(sk, card.ofSpray);
  const c = sk.centreOf.get(card.of || card.clump);
  const N = hostLink(sk, (c && c.host) || nearestHost(sk, card.clump || card.c), c ? c.p : card.clump || card.c);          // (the crown's shaded heart: on the wood nearest it)
  if (N) N.kind = c ? (c.host ? 'clump' : 'clump, by the wood nearest') : 'heart';
  return N;
}
// a conifer's branch spray: a branch of its own, from the trunk
function sprayLink(sk, s) {
  if (!s.bn) { const h = nearestHost(sk, s.base, true); s.bn = bendNode(h ? axisNode(sk, h.ax) : null, h ? h.t : 0, null, s.base, s.len, stiffness(0.012 + 0.012 * s.len) * sk.windK, s.dir, s.phase); s.bn.host = h; s.bn.foot = s.base; s.bn.kind = 'spray'; }
  return s.bn;
}
// a part with a bend of its own, on the axis it grows from (or the ground): a single leaf on its stalk, a grass blade, a
// flower head on its stem
const partLink = (sk, host, p, length, k, along, phase) => { const N = bendNode(host ? axisNode(sk, host.ax) : null, host ? host.t : 0, null, p, length, k * sk.windK, along, phase); N.host = host; N.foot = p; N.kind = 'part'; return N; };
// a flower head's link: on its own little stalk if it has one, else on the stem whose end carries it
function headLink(sk, b) {
  const A = b.hostAx, host = b.on ? { ax: b.on, t: 1 } : A ? { ax: A, t: paramOn(A, b.p).t } : nearestHost(sk, b.p);
  return partLink(sk, host, b.on ? b.on.pts[b.on.pts.length - 1] : b.via || b.root || b.p, Math.max(b.long || 0, b.size), BEND.head, b.d || UP, (b.key % 997) / 997);
}

// how much of a rule's count is there at this growth, and how far along the last ones are
function present(rule, level, g) {
  const at = rule.at ?? [0, 0.1, 0.3, 0.45][Math.min(3, level)], full = rule.full ?? Math.min(1, at + 0.6);
  return g >= 1 ? 1 : smooth(at, full, g);
}

// ------------------------------------------------------------------ GROWING UP (FLORA GROW)
// A young plant is not a shrunken grown one. Five rules, for every plant:
//   SIZE    a seedling is a seedling's size, whatever it grows into: a tree starts about 20 cm tall, not at a share of
//           its grown height (`seedling`, a share of the grown height, still sets it where a recipe gives one)
//   GIRTH   wood thickens faster than it lengthens (a stem's thickness goes as its length to the power `girth`, 1.5 for
//           woody plants, so a sapling is a thin whip and an old trunk stout; a saguaro, 0.35, is a fat stub when young)
//   REACH   a young tree's branches are short beside its stem (`youngReach`, the share of their grown length they start
//           at: 0.4 for a tree, 0.7 for a shrub), so it grows up as a narrow whip and spreads as it ages
//   FIRST LEAVES  a woody seedling carries single leaves of its own kind up its stem (or a tuft of needles at its tip),
//           life-size, before it has twigs for clumps; they give way to the clumps as the twigs come (`sprout`)
//   STARTING  the first stem from the ground and the first leaves are there from the start, so nothing is ever empty
const WOODY = new Set(['clumps', 'tiers', 'brush', 'heart', 'strands']);
export const isWoody = (recipe) => (recipe.foliage || []).some((f) => WOODY.has(f.type));
export function sizeShare(recipe, g) { const H = recipe.height || 1, s0 = recipe.seedling ?? Math.min(0.06, 0.13 / H), G = clamp(g, 0, 1); return lerp(s0, 1, smooth(0, 1, G)) * (recipe.seedling == null && H > 3 ? lerp(0.5, 1, smooth(0, 0.12, G)) : 1); }          // (a tree's first year: a hand high, not a knee)
const girthOf = (recipe) => recipe.girth ?? (isWoody(recipe) ? 1.5 : 1);
const reachOf = (recipe, g) => { const r0 = recipe.youngReach ?? (isWoody(recipe) ? (recipe.height > 3 ? 0.4 : 0.7) : 1); return r0 >= 1 ? 1 : lerp(r0, 1, Math.pow(smooth(0, 1, clamp(g, 0, 1)), 0.6)); };

// (BARE FLOWER STALKS: a stem that only carries flowers, no leaves of its own, comes up the year the plant first flowers,
// not before, so a rosette too young to flower never has a lone bare stalk standing out of it: FLORA NEW 1)
const tagsOf = (on) => (on == null ? [] : (Array.isArray(on) ? on : [on]).map((o) => (typeof o === 'string' ? o : o.tag)));
function bareStalk(recipe, tag) {
  const fl = recipe.flowers; if (!fl || !tag || !tagsOf(fl.on).includes(tag)) return false;
  return !(recipe.foliage || []).some((f) => tagsOf(f.on).includes(tag)) && !(recipe.axes || []).some((r) => r.on === tag && (recipe.foliage || []).some((f) => tagsOf(f.on).includes(r.tag)));
}
// (a hanging strand, a weeping willow's: its swing keeps step with its neighbours on the same twig, give or take a little,
// so a curtain swings together and never strand by strand: WILLOW)
// (WILLOW: the hanging strand, a real thin axis hung from a real twig with its leaves laid along it and swinging as a
// chain, is an idea from TreeGen Studio (ThreeJSTreeGen, MIT, github.com/SamG-Coder/ProcThreeTree), whose willow hangs its shoots as tubes from
// forks on arching limbs and sets single leaf blades along them; no code of theirs is copied here)
function hangPhase(rule, P, own, R) {
  if ((!rule.hang && rule.together == null) || !P) return own;          // (together: a branch's own sway this close to its parent's, as a share of a whole turn)
  const j = R.range(-1, 1) * (rule.together ?? 0.06);
  return ((P.phase + j) % 1 + 1) % 1;
}
function growAxes(recipe, seed, g) {
  const tags = new Map(), all = [], rel = sizeShare(recipe, g), thick = Math.pow(rel, girthOf(recipe) - 1), rMin = 0.0009 / rel, reach = reachOf(recipe, g);
  (recipe.axes || []).forEach((rule, ri) => {
    const level = rule.level ?? (rule.on ? 1 : 0), from = recipe.flowers ? recipe.flowers.from ?? 0.6 : 0, share = bareStalk(recipe, rule.tag) && g < 1 ? Math.min(present(rule, level, g), smooth(from, from + 0.12, g)) : present(rule, level, g), out = [];
    const parents = rule.on ? (tags.get(rule.on) || []) : [null];
    for (const P of parents) {
      const R0 = stream(hash(seed, 11, ri, P ? P.id : 0));
      const n = Math.round(rng(rule.n ?? 1, R0)), a0 = R0.range(0, TAU), per = rule.per || 1, groups = Math.ceil(n / per), turns = [];
      for (let w = 0; w < groups; w++) turns.push(R0.range(0, TAU));
      for (let k = 0; k < n; k++) {
        const R = stream(hash(seed, 13, ri, P ? P.id : 0, k)), order = n === 1 || k < (rule.min ?? 0) ? 0 : P ? R() : (k + 0.5 * R()) / n, first = !P && k === 0;          // (of several stems from the ground, the first is there from the start)
        if (order >= share && !(share > 0 && (n === 1 || first))) continue;          // (STARTING: the first stem from the ground is there from the start)
        if (share <= 0) continue;
        const cg = share >= 1 || n === 1 ? 1 : first && order >= share ? clamp(share / 0.3, 0.3, 1) : clamp((share - order) / 0.3, 0.3, 1);
        if (rule.prob != null && R() > rule.prob) continue;
        const f = rule.place === 'random' ? R() : n === 1 ? (rule.f ?? 0.5) : (k + (rule.even ? 0.5 : R.range(0.1, 0.9))) / n;
        const w = Math.floor(k / per), i = k % per;
        // where on the parent
        let t = 1, start = [0, 0, 0], pdir = UP;
        if (P) {
          const tr = rule.t ?? [1, 1], t0 = Array.isArray(tr) ? tr[0] : tr, t1 = Array.isArray(tr) ? tr[1] : tr;
          const lo = lerp(t0 * (rule.young ?? 1), t0, g);          // (a young plant's crown starts lower)
          t = rule.per ? lerp(lo, t1, (w + 0.5) / groups) + R.range(-1, 1) * (rule.tJitter ?? 0.5) * (t1 - lo) / groups : lerp(lo, t1, f);
          t = clamp(t, 0, 1); start = pointOn(P, t); pdir = dirOn(P, t);
        } else if (rule.ring) {
          const az = a0 + k * GOLDEN, d = rng(rule.ring, R) * Math.sqrt((k + 0.5) / n);
          start = [Math.cos(az) * d, 0, Math.sin(az) * d];
        }
        // which way it heads
        let az;
        if (rule.arrange === 'whorl') az = turns[w] + i / per * TAU + R.range(-1, 1) * (rule.azJitter ?? 0.35);
        else if (rule.arrange === 'opposite') az = a0 + Math.floor(k / 2) * (Math.PI / 2 + 0.3) + (k % 2) * Math.PI + R.range(-0.15, 0.15);
        else if (rule.arrange === 'alternate') az = a0 + k * Math.PI + R.range(-0.3, 0.3);
        else if (rule.arrange === 'random') az = R.range(0, TAU);
        else if (rule.arrange === 'ranks') az = (k % 2) * Math.PI + R.range(-0.14, 0.14);          // two ranks, left and right in the parent's own plane (use with frame: 'parent'), as the side fronds of bracken
        else az = a0 + k * GOLDEN + R.range(-1, 1) * (rule.azJitter ?? 0.35);
        if (rule.oppose && tags.get(rule.oppose) && tags.get(rule.oppose)[0]) az = tags.get(rule.oppose)[0].az + Math.PI;      // a second stem leaning the other way
        let dir;
        if (rule.el != null) {
          const el = rng(rule.el, R) + (rule.elRamp ? lerp(rule.elRamp[0], rule.elRamp[1], Math.pow(f, rule.elRamp[2] ?? 1)) : 0);
          dir = [Math.cos(az) * Math.cos(el), Math.sin(el), Math.sin(az) * Math.cos(el)];
          if (P && rule.frame === 'parent') {          // the angle measured from the parent's own direction, for limbs on leaning limbs
            const s = sideOf(pdir), b = cross(pdir, s);
            dir = norm(add(mul(pdir, Math.sin(el)), add(mul(s, Math.cos(az) * Math.cos(el)), mul(b, Math.sin(az) * Math.cos(el)))));
          }
        } else if (rule.spread != null) dir = norm(add(add(pdir, mul(unit(R), rule.spread)), [0, rule.lift ?? 0, 0]));
        else { const l = rng(rule.lean ?? 0, R); dir = [Math.cos(az) * l, 1, Math.sin(az) * l]; }
        if (P && rule.surface) start = mad(start, norm([dir[0], 0, dir[2]]), radiusOn(P, t) * rule.surface);
        if (!P && rule.out) { const o = norm([start[0], 0, start[2]]); dir = norm(add(dir, mul(o, rng(rule.out, R)))); }
        let length = rng(rule.len ?? 1, R) * cg * lerp(rule.youngLen ?? 1, 1, g);          // (youngLen: a trunk that is short on a young plant, as a palm's is)
        if (rule.lenRamp) length *= lerp(rule.lenRamp[0], rule.lenRamp[1], Math.pow(f, rule.lenRamp[2] ?? 1));
        if (rule.lenOf && P) length *= P.span;          // (lengths given as shares of the parent's own length)
        if (rule.lenProfile) length *= profileAt(rule.lenProfile, f);          // (the crown's outline: how long the limbs are from its foot to its tip)
        if (rule.clear != null) length = Math.min(length, Math.max(0.1, start[1] - rule.clear));          // (clear: a hanging strand stops this far above the ground, a weeping willow's: FLORA NEW 1)
        if (P && !rule.lenOf && !(n === 1 && (rule.t ?? 1) === 1)) length *= reach;
        if (!P && recipe.trunkLate) length *= lerp(0.06, 1, smooth(recipe.trunkLate[0], recipe.trunkLate[1], g));          // (a palm, a tree fern: years of fronds from the ground before the trunk rises)          // (REACH: a young tree's branches are short beside its stem; its leader, the stem's own going on, is not)
        // (GIRTH: thinner when young, but never under about a millimetre; a branch sized from its parent is thinned already)
        const own = !(rule.rOf != null && P), rRaw = own ? rng(rule.r0 ?? 0.05, R) : radiusOn(P, t) * rng(rule.rOf, R);
        const r0 = !own ? rRaw : thick >= 1 ? rRaw * thick : Math.min(rRaw, Math.max(rRaw * thick, rMin)), r1 = rule.r1 != null ? (thick === 1 ? rule.r1 : Math.max(rule.r1 * thick, Math.min(rule.r1, rMin * 0.6))) : r0 * 0.3;
        const pull = rule.pull === 'down' ? [0, -1, 0] : rule.pull === 'out' ? norm([dir[0], 0, dir[2]]) : rule.pull || UP;
        const L = limb(R, start, dir, length, r0 * (0.4 + 0.6 * cg), r1 * (0.4 + 0.6 * cg), { segs: rule.segs ?? 4, pull, strength: rng(rule.strength ?? 0.18, R), wander: rule.wander ?? 0.14, bulge: rule.bulge ?? 0, sag: rng(rule.sag ?? 0, R), elbow: rule.elbow ?? 0 });
        const ax = { ...L, span: length, lenK: lerp(rule.youngLen ?? 1, 1, g), level, tag: rule.tag, rule, id: (hash(ri, P ? P.id : 0, k) & 0x3fffffff) + 1, order, cg, parent: P, t, f, az, phase: hangPhase(rule, P, R(), R), R };     // (its id comes from where it grows, so it is the same limb at every growth)
        all.push(ax); out.push(ax);
      }
    }
    tags.set(rule.tag, (tags.get(rule.tag) || []).concat(out));
  });
  return { tags, all };
}

// ------------------------------------------------------------------ foliage rules -> things to draw
const inCrown = (p, crown) => [(p[0] - crown.c[0]) / crown.r[0], (p[1] - crown.c[1]) / crown.r[1], (p[2] - crown.c[2]) / crown.r[2]];

// A leafy mass at a twig's end: cards set round it, each turned to face out of the crown and out of its own mass, so
// from outside you look at leaves and never along a card; more of them on the side that is seen.
function clump(R, list, centre, radius, o, crown) {
  const col = [R.range(-1, 1), R.range(-1, 1)], oc = norm(inCrown(centre, crown)), n = Math.max(1, Math.round(o.count * (o.byRadius ? radius / o.byRadius : 1))), lump = o.lump !== false;
  for (let i = 0; i < n; i++) {
    let dir = unit(R);
    if (dot(dir, oc) < -0.3 && R() < 0.8) dir = mul(dir, -1);      // more of them on the side that is seen
    if (o.spray) {      // a burst of sprays out of a branch end (a pine): each card stands along its own ray, its foot at the middle
      const up = norm([dir[0], dir[1] * (o.flat ?? 0.7) + (o.upBias ?? 0.25), dir[2]]); let right = cross(up, unit(R)); if (dot(right, right) < 1e-4) right = sideOf(up);
      right = norm(right); const sz = o.size * R.range(0.8, 1.2) * radius / (o.byRadius || radius);
      list.push({ c: mad(centre, up, sz * 0.46), r: right, u: up, w: sz, h: sz, cell: R.pick(o.cells), clump: centre, col: [col[0] + R.range(-0.5, 0.5), col[1] + R.range(-0.5, 0.5)], order: R(), cup: 0, phase: R(), leaf: o.leaf, flip: R() < 0.5, lump: true, spray: true });
      continue;
    }
    // a lump: the cards lie on its surface, facing out of it, so the mass reads as a rounded lump with a top and an underside
    const q = o.q ? R.range(o.q[0], o.q[1]) : lump ? 0.7 + 0.3 * R() : 0.3 + 0.7 * Math.sqrt(R()), flat = o.flat ?? (lump ? 0.78 : 1);          // (q: how far out from the middle the cards sit; blossom sits close in, so every card reaches its twig)
    const c = [centre[0] + dir[0] * radius * q, centre[1] + dir[1] * radius * q * flat, centre[2] + dir[2] * radius * q];
    let face = lump ? add(dir, mul(unit(R), o.turn ?? 0.3)) : add(add(mul(oc, 0.8), mul(dir, 0.6)), mul(unit(R), o.turn ?? 0.45));
    face[1] += o.upBias ?? 0; face = norm(face);
    let up, right;
    if (o.hang || o.upright) {
      const tilt = o.upright ? 0.32 : 0.12;
      up = norm([R.range(-tilt, tilt), 1, R.range(-tilt, tilt)]);
      face[1] *= 0.25; face = norm(face); right = norm(cross(up, face));
    } else {
      right = cross(norm(mad(unit(R), UP, 1.2)), face); if (dot(right, right) < 1e-4) right = [1, 0, 0];
      right = norm(right); up = norm(cross(face, right));
    }
    const sz = o.size * R.range(0.82, 1.2), jc = [col[0] + R.range(-0.5, 0.5), col[1] + R.range(-0.5, 0.5)], rn = len(inCrown(c, crown));
    list.push({ c, r: right, u: up, w: sz, h: sz * (o.aspect ?? 1), cell: R.pick(o.cells), clump: centre, col: jc, order: R() * clamp(1.15 - 0.5 * rn, 0.5, 1.15), cup: o.cup ?? 0, phase: R(), leaf: o.leaf, flip: R() < 0.5, lump });
  }
}
// The dark layer behind a clump: one big shaded card between it and the crown's middle, facing out, so a gap between
// clumps shows shadowed leaves, never the ground or the sky.
function backing(R, list, c, r, rule, cr) {          // (of: the clump it backs, so it rides on the same twig)
  const mid = [cr.c[0], clamp(c[1], cr.c[1] - cr.r[1] * 0.8, cr.c[1] + cr.r[1] * 0.8), cr.c[2]], p = lerp3(mid, c, rule.backAt ?? 0.6);
  let out = sub(c, mid); out[1] *= 0.5; if (len(out) < 1e-3) out = [1, 0, 0];
  out = norm(add(norm(out), [0, 0.25, 0]));
  const right = sideOf(out); let up = norm(cross(out, right)); if (up[1] < 0) up = mul(up, -1);
  const s = r * (rule.backSize ?? 2.1);
  list.push({ c: p, r: right, u: up, w: s, h: s, cell: rule.backCell || 'dense', clump: mid, col: [R.range(-1, 1), R.range(-1, 0)], order: 0.03 + 0.03 * R(), cup: 0, ao: rule.backAo ?? 0.5, flutter: 0.2, phase: R(), flip: R() < 0.5, leaf: rule.leaf, of: c });
}
// Every clump grows from a twig, and every twig ends in leaves: a clump with no wood near it gets a thin twig from the
// nearest limb; a limb whose tip stands in empty air gets a clump of its own (unless its rule says `bare`).
function finishCrown(recipe, seed, ax, F, g = 1) {
  const cs = F.centres, tubes = ax.all.filter((A) => A.rule.tube !== false);
  if (!cs.length || !tubes.length) return;
  const first = cs.find((c) => c.rule.type === 'clumps');
  if (first && first.rule.leafTips !== false) for (const A of tubes) {
    if (A.level < 1 || A.rule.bare) continue;
    const tip = A.pts[A.pts.length - 1];
    if (cs.some((c) => len(sub(c.p, tip)) < c.r * 0.9)) continue;
    const R = stream(hash(seed, 47, A.id)), r = rng(first.rule.r ?? first.r, R) * 0.75 * (0.5 + 0.5 * A.cg);
    const n0 = F.cards.length; clump(R, F.cards, tip, r, { ...first.rule, count: Math.max(3, Math.round(first.rule.count * 0.7)) }, first.cr);
    if (g < 1 && A.level === 1) for (let i = n0; i < Math.min(n0 + 2, F.cards.length); i++) F.cards[i].order = Math.min(F.cards[i].order, 0.05);          // (young: a limb's tip keeps its leaves at every tier, as the limb is drawn at every tier)
    if (first.rule.backing !== false) backing(R, F.cards, tip, r, first.rule, first.cr);
    cs.push({ p: tip, r, rule: first.rule, cr: first.cr, key: A.id, own: true, host: { ax: A, t: 1 } });
  }
  // (a young tree's limb that has grown out before its side shoots have come leafs along its length, as a young tree's
  // do: never a bare rod out of a young crown, FLORA GROW. The grown tree is unchanged)
  if (first && first.rule.leafTips !== false && first.rule.youngLeaf !== false && g < 1) for (const A of tubes) {          // (youngLeaf: false, a shrub whose stems carry leaf masses along them already: FLORA NEW 1)
    if (A.level > 1 || A.rule.bare || (A.level === 0 && g >= 0.45)) continue;
    for (const t of A.level === 0 ? [0.55, 0.72, 0.88] : [0.42, 0.7]) {          // (and a sapling's own stem leafs along its top half, so it grows as one leafy build, never a bare stick that turns into a lollipop: FLORA NEW 1 critic)
      const p = pointOn(A, t), R = stream(hash(seed, 49, A.id, t * 100)), r = rng(first.rule.r ?? first.r, R) * (A.level === 0 ? 0.3 : 0.6) * (0.5 + 0.5 * A.cg);
      if (cs.some((c) => len(sub(c.p, p)) < Math.max(c.r, r) * 1.2)) continue;
      const n0 = F.cards.length; clump(R, F.cards, p, r, { ...first.rule, count: Math.max(3, Math.round(first.rule.count * 0.5)) }, first.cr);
      for (let i = n0; i < Math.min(n0 + 2, F.cards.length); i++) F.cards[i].order = Math.min(F.cards[i].order, 0.05);          // (two of its cards kept at every tier, as the limb is drawn at every tier)
      cs.push({ p, r, rule: first.rule, cr: first.cr, key: A.id + t, own: true, host: { ax: A, t } });
    }
  }
  for (const c of cs) {
    if (c.own || c.rule.twigs === false) continue;
    let A = null, at = 0, bd = Infinity;
    for (const B of tubes) for (let i = 0; i < B.pts.length; i++) { const d = len(sub(B.pts[i], c.p)); if (d < bd) { bd = d; A = B; at = i; } }
    if (bd < c.r * 0.4) { if (!c.host) c.host = { ax: A, t: at / (A.pts.length - 1) }; continue; }          // (the wood it sits on carries it in the wind)
    const a = A.pts[at], R = stream(hash(seed, 53, c.key)), rt = clamp(Math.min(A.rad[at] * 0.6, recipe.height * 0.0022 + bd * 0.012), 0.004, 0.05);
    const mid = add(lerp3(a, c.p, 0.5), [R.range(-0.08, 0.08) * bd, 0.1 * bd, R.range(-0.08, 0.08) * bd]);
    const twig = { pts: [a.slice(), mid, c.p.slice()], rad: [rt, rt * 0.7, rt * 0.4], lenK: 1, level: 3, tag: '_twig', rule: { tag: '_twig', sides: 3, wood: c.rule.twigWood || A.rule.wood }, id: (hash(71, c.key) & 0x3fffffff) + 1, order: R(), cg: 1, parent: A, t: at / (A.pts.length - 1), f: 0.5, az: 0, phase: R(), R };
    ax.all.push(twig); c.host = { ax: twig, t: 1 };          // (the leaf mass rides on the end of its own twig)
  }
}

// a young tree's crown: as tall, but only as broad as its branches reach (REACH)
// (and only as high as its wood: a sapling's crown is round its own stems, not where the grown tree's will be)
function youngCrown(cr, k, ax) {
  let top = 0; if (ax && k < 1) for (const A of ax.all) top = Math.max(top, A.pts[A.pts.length - 1][1]);
  const ky = ax && k < 1 && top > 0 ? clamp(top / (cr.c[1] + cr.r[1] * 0.85), 0.2, 1) : 1;
  return { ...cr, c: [cr.c[0] * k, cr.c[1] * ky, cr.c[2] * k], r: [cr.r[0] * k, cr.r[1] * ky, cr.r[2] * k] };
}
// FIRST LEAVES. What a woody plant's seedling carries before it has twigs: single leaves of its own shape up the top of each
// main stem (the `sprouts` picture, one column a shape), or for a conifer, a sage or a juniper a tuft of its own needles,
// sprigs or scales at the tip and down the stem. Life-size, so a 20 cm oak seedling has a few oak leaves 8 cm long, not a
// 20 cm oak tree. They give way to the clumps as the twigs come (gone by about half grown). A recipe's `sprout`:
// { col (the column of the sprouts picture), len (a leaf's length, metres), n (how many up a stem), cell (a tuft's picture
// instead of single leaves) }
const SPROUT_OF = { oak: [0, 0.09], oak2: [0, 0.09], beech: [1, 0.08], dense: [1, 0.07], bush: [1, 0.06], poplar: [2, 0.07], birch: [2, 0.05], bush2: [2, 0.05], round: [3, 0.055], narrow: [1, 0.08], roseLeaf: [4, 0.07],
  spruce: 'spruceTop', spruce2: 'spruceTop', pine: 'pine', pine2: 'pine', ponderosa: 'ponderosa', scale: 'scale', sage: 'sage',
  needles: 'needles', needlesShort: 'needlesShort', larch: 'needlesShort', cypress: 'cypress', sequoia: 'sequoia', leafBough: [4, 0.07] };          // (FLORA CONIFERS)
export const SPROUT_UNTIL = [0.15, 0.55];          // (growth over which the first leaves give way to the clumps)
function sproutOf(recipe) {
  if (!isWoody(recipe)) return null;
  const f = recipe.foliage.find((r) => WOODY.has(r.type)), cell = (f.cells && f.cells[0]) || f.cell, o = SPROUT_OF[cell] ?? [1, 0.07], s = recipe.sprout || {};
  return typeof o === 'string' && !s.col ? { cell: s.cell || o, n: s.n ?? 3, len: s.len } : { col: s.col ?? o[0], len: s.len ?? o[1], n: s.n ?? 9 };
}
function sprouts(recipe, seed, g, ax, F) {
  const sp = sproutOf(recipe), fade = 1 - smooth(SPROUT_UNTIL[0], SPROUT_UNTIL[1], g); if (!sp || fade <= 0) return;
  // (on the stems from the ground and on the leader each goes on into, so a seedling is never a bare stem above its leaves)
  const rel = sizeShare(recipe, g), leaf = recipe.leaf, ground = ax.all.filter((A) => A.rule.tube !== false && !(A.parent && A.parent.pts)).slice(0, 3);
  const onward = (A) => ax.all.find((B) => B.parent === A && B.rule.tube !== false && (B.rule.n ?? 1) === 1 && (B.rule.t ?? 1) === 1);
  const stems = []; for (const A of ground) { const B = onward(A); stems.push({ A, top: !B }); if (B) stems.push({ A: B, top: true, on: true }); }
  for (const { A, top, on } of stems) {
    A.sproutFade = fade;          // (a trunk drawn only partway up when grown is drawn to its tip while its first needles are on it, so they never float above it: FLORA NEW 1)
    const R = stream(hash(seed, 151, A.id)), Lm = A.span * rel, a0 = R.range(0, TAU);          // (Lm: the stem's length now, in metres)
    if (sp.cell) {          // a tuft of its own needles (or sprigs, or scales) at the tip, and smaller ones down the stem
      const n = Lm < 0.45 && sp.cell !== 'scale' ? 1 : Math.max(1, Math.round(sp.n * fade * clamp(Lm / 0.5, 1, 6))), step = Lm < 0.45 && sp.cell !== 'scale' ? 0.37 : Math.min(0.28, (top ? 0.8 : 0.75) / n);          // (a seedling conifer: three stars of needles down its short stem, not one on a bare wire: FLORA NEW 1)          // (more tufts down a taller stem, on the leader and the stem under it: a young pine is never a bare pole)
      for (let k = 0; k < n; k++) {
        const t = (top ? 1 : 0.97) - k * step, p = pointOn(A, t), d = norm(add(dirOn(A, Math.min(t, 0.999)), k ? mul(unit(R), 0.5) : [0, 0.4, 0])), hM = sp.len ?? clamp(Lm * (sp.cell === 'spruceTop' ? 0.4 : sp.cell === 'scale' ? (Lm < 0.45 ? 0.3 : 0.8) : 0.4), 0.03, Math.max(sp.cell === 'ponderosa' ? 0.2 : 0.12, Lm * 0.12)) * (k ? 0.7 : 1);
        const star = Lm < 0.45 && sp.cell !== 'scale', cell = star ? (sp.cell === 'sage' ? 'pine' : 'shoots') : sp.cell, h = (star ? clamp(Lm * 0.4, 0.025, 0.07) : hM) / rel,          /* (a seedling conifer: one stem and a whorl of fine needles fanning from its tip, the young-grass picture in the needles' green; not a sprig that reads as a leafy twig: FLORA NEW 1 critic) */ col = [R.range(-1, 1), R.range(-1, 1)], ph = R(), yaw = R.range(0, TAU), sink = star ? 0.45 : sp.cell === 'spruceTop' || sp.cell === 'scale' ? 0.7 : 0.1;          // (a conifer's first year: a star of needles on a short stem, not a little spire)
        for (let q = 0; q < 2; q++) F.crosses.push({ p, d: k || !top ? d : dirOn(A, 0.999), yaw: yaw + q * Math.PI / 2, w: h * (star ? 1.5 : sp.cell === 'spruceTop' ? 0.55 : 0.8), h, lean: 0, cell, order: 0.1 * k + 0.05 * R(), phase: ph, root: 0, col, sink, leaf, up: 0.3, off: 0, brush: true, ax: A, t, sprout: true });
      }
      if (Lm < 0.45 || (recipe.foliage || []).some((f) => f.type === 'tiers')) continue;          // (a fir's or spruce's own sprays clothe its young stem from the start; tufts of another picture on it read as lumps: FLORA NEW 1 critic)
      // (and whorls of needles all down its stem, the biggest lowest, a bushy young cone where the grown tree has a bare trunk)
      if (!on) { const nw = Math.round(clamp(Lm / 0.22, 3, 14) * fade);
        for (let w = 0; w < nw; w++) { const t = lerp(0.12, 0.82, (w + 0.5) / nw), hW = clamp(Lm * 0.36 * (1 - 0.7 * t), 0.06, 0.8) / rel, a1 = R.range(0, TAU);
          for (let j = 0; j < 4; j++) { const az = a1 + j * TAU / 4, d0 = dirOn(A, t), sd = sideOf(d0), bb = cross(d0, sd), out = norm(add(mul(sd, Math.cos(az)), mul(bb, Math.sin(az)))), dd = norm(add(mul(out, 0.85), [0, 0.35, 0]));
            F.crosses.push({ p: pointOn(A, t), d: dd, yaw: R.range(0, TAU), w: hW * 0.8, h: hW, lean: 0, cell: sp.cell, order: 0.12 + 0.4 * R(), phase: R(), root: 0, col: [R.range(-1, 1), R.range(-1, 1)], sink: 0.15, leaf, up: 0.3, off: 0, brush: true, ax: A, t, sprout: true });
          }
        }
      }
      // (a young conifer is needled to the ground: a tuft on the end of each of its first side branches, and one half way along)
      for (const B of ax.all.filter((X) => X.parent === A && X.level === 1 && X.rule.tube !== false).slice(0, 40)) {
        const RB = stream(hash(seed, 153, B.id)), Lb = B.span * rel; if (Lb < 0.04) continue;
        for (const t of Lb > 0.3 ? [1, 0.5] : [1]) {
          const hB = clamp(Lb * (t === 1 ? 0.9 : 0.7), 0.05, 0.5) / rel, yaw = RB.range(0, TAU), col = [RB.range(-1, 1), RB.range(-1, 1)], ph = RB();
          for (let q = 0; q < 2; q++) F.crosses.push({ p: pointOn(B, t), d: norm(add(dirOn(B, Math.min(t, 0.999)), [0, 0.25, 0])), yaw: yaw + q * Math.PI / 2, w: hB * 0.9, h: hB, lean: 0, cell: sp.cell === 'spruceTop' ? 'spruceTop' : sp.cell, order: 0.15 + 0.3 * RB(), phase: ph, root: 0, col, sink: 0.5, leaf, up: 0.3, off: 0, brush: true, ax: B, t, sprout: true });
        }
      }
      continue;
    }
    const n = Math.max(2, Math.round(sp.n * fade * clamp(Lm / 0.25, 0.5, 10))), lm = sp.len * lerp(0.65, 1, smooth(0, 0.25, g)) * clamp(Math.sqrt(Lm / 0.5), 1, 1.7);          // (more leaves up a taller stem, a sapling's a little bigger than a seedling's first ones)
    for (let k = 0; k < n; k++) {
      const f = (k + 0.5) / n, t = on ? lerp(0.05, 0.97, f) : lerp(Lm < 0.3 ? 0.1 : clamp(1 - 2.5 / Lm, 0.2, 0.8), top ? 0.97 : 1, f), az = a0 + k * GOLDEN;
      const d = dirOn(A, t), s = sideOf(d), b = cross(d, s), out = norm(add(mul(s, Math.cos(az)), mul(b, Math.sin(az)))), el = R.range(0.5, 0.9) + 0.25 * f;          // (held up and out, the newest at the tip more upright, so from the side a leaf shows its face, not its edge)
      const size = lm * (top && k >= n - 2 ? 0.7 : 1) * R.range(0.85, 1.1) / rel;          // (the newest two at the tip, smaller)
      F.leaves.push({ p: mad(pointOn(A, t), out, radiusOn(A, t) * 0.8), dir: norm(add(mul(out, Math.cos(el)), mul(d, Math.sin(el)))), w: size * 0.56, l: size, cell: 'sprouts', sub: [sp.col / SPROUT_SHAPES.length, 0, (sp.col + 1) / SPROUT_SHAPES.length, 1], droop: R.range(0.1, 0.3), order: R(), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf, twist: R.range(-0.7, 0.7), ax: A, t, sprout: true });
    }
  }
}
// SEED LEAVES: every plant that grows from a seed with leaves (not a grass, a conifer, a fern, a palm or a cactus) first
// shows a pair of round seed leaves low on its stem, as its photographs do; they go as its own leaves come (FLORA GROW)
export const SEED_LEAVES_UNTIL = [0.05, 0.2];
const GRASS_CELLS = new Set(['tuftShort', 'tuftTall', 'tuftDry', 'tuftSeed', 'tuftFeather', 'tuftBroad', 'tuftBunch', 'reed', 'rush']);          // (FLORA NEW 1: feather grass, broad-blade grass, bunchgrass, reeds and rushes grow as grasses do)
const seedLeafy = (recipe) => { const fo = recipe.foliage || []; if (recipe.noSeedLeaves || fo.some((f) => f.type === 'frond')) return false; const spr = sproutOf(recipe); if (spr && spr.cell) return false; const own = fo.some((f) => f.type === 'leaves' || f.type === 'clumps'), weed = fo.some((f) => f.type === 'cross' && !f.on && !f.cells.some((c) => GRASS_CELLS.has(c)) && f.cells.some((c) => c === 'weed')); return own || weed; };          // (a grass or a sedge comes up as blades; a herb, a weed or a broadleaf woody plant from a pair of seed leaves; a conifer's first leaves are its needles)
function seedLeaves(recipe, seed, g, ax, F) {
  const k = 1 - smooth(SEED_LEAVES_UNTIL[0], SEED_LEAVES_UNTIL[1], g); if (k <= 0 || !seedLeafy(recipe)) return;
  const A = ax.all.find((B) => B.rule.tube !== false && !(B.parent && B.parent.pts)), rel = sizeShare(recipe, g);          // (no stem at all, a low weed: the pair sits on the ground)
  const Lm = A ? A.span * rel : 0.03, R = stream(hash(seed, 157, A ? A.id : 3)), t = A ? clamp(0.035 / Math.max(Lm, 0.01), 0.15, 0.6) : 0, az = R.range(0, TAU);
  const d = A ? dirOn(A, t) : UP, sd = sideOf(d), b = cross(d, sd), size = 0.026 * lerp(0.6, 1, k) * (recipe.seedLeaf ?? 1) / rel, col = 3, at = A ? pointOn(A, t) : [0, 0.012 / rel, 0], r0 = A ? radiusOn(A, t) * 0.8 : 0;
  for (let i = 0; i < 2; i++) {
    const out = norm(add(mul(sd, Math.cos(az + i * Math.PI)), mul(b, Math.sin(az + i * Math.PI)))), el = A ? 0.75 : 0.6;          // (held up in a V, not lying flat on the ground)
    F.leaves.push({ p: mad(at, out, r0), dir: norm(add(mul(out, Math.cos(el)), mul(d, Math.sin(el)))), w: size * 0.62, l: size, cell: 'sprouts', sub: [col / SPROUT_SHAPES.length, 0, (col + 1) / SPROUT_SHAPES.length, 1], droop: 0.15, order: 0.01 * i, phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf: recipe.leaf, twist: 0, ax: A || null, t, sprout: true });
  }
}
function growFoliage(recipe, seed, g, ax) {
  const F = { cards: [], sprays: [], fronds: [], leaves: [], fans: [], crosses: [], faces: [], shingles: [], centres: [], flowers: [], blobs: [], cones: [], stars: [], strands: [] };
  const reach = reachOf(recipe, g), crown = recipe.crown ? youngCrown(recipe.crown, reach, ax) : null, woody = isWoody(recipe);
  (recipe.foliage || []).forEach((rule, ri) => {
    // (STARTING: every kind of leaf is there from the first, a few and small; a woody plant's leaf clumps come as its twigs
    // do, its first leaves standing in for them until then)
    const share = g >= 1 ? 1 : smooth(rule.at ?? (woody && (rule.type === 'clumps' || rule.type === 'heart' || rule.type === 'tiers' || rule.type === 'brush') ? 0.08 : 0), rule.full ?? 0.75, g);
    if (share <= 0) return;
    const R0 = stream(hash(seed, 17, ri));
    const on = (tag) => ax.tags.get(tag) || [];
    if (rule.type === 'clumps') {
      const cr = crown || { c: [0, recipe.height * 0.6, 0], r: [recipe.height * 0.4, recipe.height * 0.4, recipe.height * 0.4] };
      const centres = [];
      const inside = (p) => { if (!rule.inside) return p; const d = inCrown(p, cr), l = len(d); return l > rule.inside ? [cr.c[0] + d[0] / l * rule.inside * cr.r[0], cr.c[1] + d[1] / l * rule.inside * cr.r[1], cr.c[2] + d[2] / l * rule.inside * cr.r[2]] : p; };
      for (const [ai, at] of (rule.on || []).entries()) for (const A of on(at.tag)) {
        const R = stream(hash(seed, 19, ri, A.id, ai));
        const n = at.n ?? 1;
        for (let k = 0; k < n; k++) {
          if (at.prob != null && R() > at.prob) continue;
          const t = Array.isArray(at.t) ? (n > 1 ? lerp(at.t[0], at.t[1], (k + (at.even ? 0.5 : R())) / n) : R.range(at.t[0], at.t[1])) : at.t ?? 1;
          let p = pointOn(A, t);
          if (at.jitter) p = add(p, [R.range(-at.jitter, at.jitter), 0, R.range(-at.jitter, at.jitter)]);
          if (at.ring) { const a = k * GOLDEN + A.phase * TAU, d = rng(at.ring, R); p = add(p, [Math.cos(a) * d, 0, Math.sin(a) * d]); }
          if (at.up) p = add(p, [0, rng(at.up, R), 0]);
          centres.push({ p: inside(p), s: (at.s ?? 1) * (0.5 + 0.5 * A.cg), o: at, r: at.r != null ? rng(at.r, R) : undefined, key: hash(A.id, ai, k), host: { ax: A, t } });
        }
      }
      if (rule.shell) {          // masses over the whole crown, reaching low, so it reads as one body with a few deep gaps
        const s = rule.shell, a0 = R0.range(0, TAU), n = Math.round(s.n * share);
        for (let i = 0; i < n; i++) {
          const y = (s.top ?? 0.96) - (i + 0.5) / n * (s.span ?? 1.7), rr = Math.sqrt(Math.max(0, 1 - y * y)), az = i * GOLDEN + a0, q = rng(s.reach ?? [0.66, 0.86], R0);
          centres.push({ p: [cr.c[0] + Math.cos(az) * rr * cr.r[0] * q, cr.c[1] + y * cr.r[1] * q, cr.c[2] + Math.sin(az) * rr * cr.r[2] * q], s: 1, o: s, key: 100000 + i });
        }
      }
      if (rule.column) {         // masses up a profile turned round the stem (a poplar's flame, a juniper's egg)
        const s = { ...rule.column, radius: rule.column.radius * reach }, n = Math.round(s.n * share), a0 = R0.range(0, TAU);
        for (let i = 0; i < n; i++) {
          const f = (i + R0.range(0.1, 0.9)) / n, y = lerp(s.y[0], s.y[1], f), az = i * GOLDEN + a0 + R0.range(-0.5, 0.5), Rr = profileAt(s.profile, s.pf ? lerp(s.pf[0], s.pf[1], f) : f) * s.radius * (1 + (s.lumps ?? 0) * Math.sin(az * 2 + f * 5 + a0) + (s.lumps ?? 0) * 0.7 * Math.sin(az * 3 - f * 9 + a0 * 2));
          const off = Rr * rng(s.reach ?? [0.3, 0.7], R0);
          centres.push({ p: [Math.cos(az) * off, y, Math.sin(az) * off], s: 1, o: s, r: s.rBy ? clamp(Rr * s.rBy[0], s.rBy[1], s.rBy[2]) * R0.range(0.85, 1.15) : undefined, key: 200000 + i });
        }
      }
      const kept = [];
      for (const c of centres) {
        if (rule.apart && kept.some((q) => len(sub(q.p, c.p)) < rule.apart)) continue;
        kept.push(c);
        const R = stream(hash(seed, 23, ri, c.key)), r = (c.r ?? rng(rule.r, R)) * c.s * (rule.rScale ?? 1) * lerp(0.55, 1, share);          // (a young twig's clump: smaller and fewer leaves, filling out as it grows)
        clump(R, F.cards, c.p, r, { ...rule, count: Math.max(1, Math.round((c.o.count ?? rule.count) * (c.o.byS ? c.s : 1) * lerp(0.35, 1, share))), size: rule.size * (c.o.sizeBy ? Math.min(1.1, c.s + 0.1) : 1) * (c.o.size ?? 1) }, cr);
        if (rule.backing !== false && c.o.backing !== false && share > 0.3) backing(R, F.cards, c.p, r, { ...rule, backSize: (rule.backSize ?? 2.1) * lerp(0.5, 1, smooth(0.3, 1, share)) }, cr);          // (a young crown is open: no dark layer behind its first clumps)
        F.centres.push({ p: c.p, r, rule, cr, key: c.key, host: c.host || null });
      }
    } else if (rule.type === 'heart') {       // the shaded heart of the crown, so the sky only shows through at the ragged edge
      const cr = crown, n = Math.round(rule.n * smooth(0.6, 0.95, share));          // (a young crown is open: no shaded heart until it fills out, and its limbs reach where the heart is)
      for (let i = 0; i < n; i++) {
        const a = i * GOLDEN, c = [cr.c[0] + Math.cos(a) * cr.r[0] * 0.28, cr.c[1] + (i / Math.max(1, n - 1) - 0.5) * cr.r[1] * 0.9, cr.c[2] + Math.sin(a) * cr.r[2] * 0.28];
        let right = norm([Math.cos(a + 1.3), R0.range(-0.3, 0.3), Math.sin(a + 1.3)]); const up = norm([R0.range(-0.3, 0.3), 1, R0.range(-0.3, 0.3)]);
        right = norm(mad(right, up, -dot(right, up)));
        let order = 0.05 * R0();          // (kept at every tier; with `kept`, only that many, spread through, and the rest thin out and grow as the clumps' cards do)
        if (rule.kept && Math.floor((i + 1) * rule.kept / n) === Math.floor(i * rule.kept / n)) order = 0.07 + 0.9 * ((i * 0.6180339887) % 1);
        F.cards.push({ c, r: right, u: up, w: cr.r[0] * (rule.w ?? 0.62), h: cr.r[1] * (rule.h ?? 0.58), cell: rule.cell, clump: c, col: [R0.range(-1, 1), R0.range(-1, 1)], order, cup: 0.2, ao: rule.ao ?? 0.62, flutter: 0.3, phase: R0() });
      }
    } else if (rule.type === 'tiers') {       // a conifer: rings of roof-shaped sprays up the stem, each branch at its own height
      const cr = crown, H = rule.top, y0 = lerp(rule.y0 * 0.4, rule.y0, g), cells = rule.cells;
      let y = y0, index = 0;
      while (y < H - (rule.stop ?? 1.05)) {
        const f = (y - y0) / (H - y0), n = f > 0.82 ? rule.per - 1 : rule.per, a0 = R0.range(0, TAU);
        for (let i = 0; i < n; i++) {
          if (rule.gaps && R0() < rule.gaps && f < 0.7) continue;
          const az = a0 + i / n * TAU + R0.range(-0.35, 0.35), length = (rule.reach * Math.pow(1 - f, 0.8) + 0.46) * R0.range(0.72, 1.16), pitch = lerp((rule.pitch ?? [-0.2, 0.52])[0], (rule.pitch ?? [-0.2, 0.52])[1], f) + R0.range(-0.14, 0.14) * (rule.pitchVary ?? 1);
          const dir = [Math.cos(az) * Math.cos(pitch), Math.sin(pitch), Math.sin(az) * Math.cos(pitch)], base = [Math.cos(az) * 0.08, y + R0.range(-0.2, 0.2), Math.sin(az) * 0.08];
          const col = [R0.range(-1, 1), R0.range(-1, 1)], order = (index % 2 ? 0.5 : 0) + 0.5 * R0();
          const spray = { base, dir, len: length, width: (length * R0.range(0.62, 0.86) + 0.16) * (rule.wide ?? 1), droop: R0.range(0.1, 0.26) * (1 - f * 0.6) * (rule.droop ?? 1), lift: R0.range(0.04, 0.2) * (rule.lift ?? 1), roof: R0.range(0.14, 0.27) * (rule.roof ?? 1), cell: R0.pick(cells), col, order, phase: R0() }; F.sprays.push(spray);
          if (length > 0.9 && rule.curtain !== false) {          // a short hanging curtain fills the gap between the rings when seen from the side
            const mid = mad(base, dir, length * 0.55); mid[1] -= length * 0.16 + 0.12;
            F.cards.push({ c: mid, r: norm([dir[0], dir[1] * 0.4, dir[2]]), u: UP, w: length * 0.82, h: length * 0.4 + 0.2, cell: R0.pick(cells), clump: [0, mid[1], 0], col, order: 0.3 + 0.7 * R0(), cup: 0, ao: 0.72, phase: R0(), conifer: true, ofSpray: spray });
          }
          index++;
        }
        y += R0.range(rule.step[0], rule.step[1]) * (1 - f * 0.28) / lerp(0.3, 1, share);          // (a young tree has fewer rings)
      }
      for (const [h0, h1, w, count, ao] of rule.cores || []) for (let i = 0; i < count; i++) {
        const a = i / count * Math.PI + R0.range(-0.15, 0.15), c = [0, (h0 + h1) / 2, 0];
        F.cards.push({ c, r: [Math.cos(a), 0, Math.sin(a)], u: UP, w, h: h1 - h0, cell: rule.coreCell, clump: c, col: [R0.range(-1, 1), R0.range(-1, 1)], order: 0.02 * i, cup: 0, ao, flutter: 0.15, phase: R0(), conifer: true });
      }
    } else if (rule.type === 'brush') {       // needle shoots in a bunch at a twig's end, each shoot two crossed cards along it
      const cr = crown || { c: [0, recipe.height * 0.6, 0], r: [recipe.height * 0.4, recipe.height * 0.4, recipe.height * 0.4] };
      for (const [ai, at] of (rule.on || []).entries()) for (const A of on(at.tag)) {
        const R = stream(hash(seed, 59, ri, A.id, ai)), n = at.n ?? 1, X = rule.cross ?? 1;
        for (let k = 0; k < n; k++) {
          if (at.prob != null && R() > at.prob) continue;
          const t = Array.isArray(at.t) ? lerp(at.t[0], at.t[1], n > 1 ? (k + (at.even ? 0.5 : R())) / n : R()) : at.t ?? 1, p = pointOn(A, t), d0 = dirOn(A, Math.min(t, 0.999)), sz = (at.s ?? 1) * (0.5 + 0.5 * A.cg);
          const shoots = Math.max(1, Math.round((at.shoots ?? rule.shoots ?? 4) * share)), out = norm(add(mul(norm(inCrown(p, cr)), 0.7), [0, 0.5, 0]));
          for (let j = 0; j < shoots; j++) {
            const d = norm(add(add(mul(d0, j === 0 ? 1.5 : 0.7), mul(unit(R), j === 0 ? 0.2 : rule.spread ?? 0.8)), [0, rule.up ?? 0.5, 0])), L = rng(rule.len, R) * sz, a0 = R.range(0, TAU), col = [R.range(-1, 1), R.range(-1, 1)], cell = R.pick(rule.cells), order = j === 0 ? (rule.first ?? [0, 0.08])[0] + (rule.first ?? [0, 0.08])[1] * R() : 0.1 + 0.9 * R(), ph = R();          /* (first: where the first shoot of each spot falls in the order; a pine's crown keeps only some of them at the lowest tier: FLORA CONIFERS) */
            for (let q = 0; q < X; q++) F.crosses.push({ p, d, yaw: a0 + q * Math.PI / X, w: L * (rule.wide ?? 0.75), h: L, lean: 0, cell, order, phase: ph, root: 0, col, sink: rule.sink ?? 0.05, leaf: rule.leaf, up: 0, nrm: out, off: 0, brush: true, ax: A, t });
          }
          F.centres.push({ p, r: rng(rule.len, R) * 0.6, rule, cr, key: hash(A.id, ai, k), host: { ax: A, t } });
        }
      }
    } else if (rule.type === 'frond') {
      for (const A of on(rule.on)) F.fronds.push({ ax: A, cell: rule.cell, width: rng(rule.width, A.R) * (0.45 + 0.55 * A.cg), fold: rule.fold ?? 0.25, order: A.order, roll: A.R.range(-1, 1) * (rule.roll ?? 0.15), gloss: rule.gloss ?? 0, col: [A.R.range(-1, 1), A.R.range(-1, 1)], curl: rule.curl ?? 0, leaf: rule.leaf, from: rule.from ?? 0, solid: !!rule.solid });
    } else if (rule.type === 'strands') {      // WILLOW: a weeping willow's hanging strands, each a long narrow picture of its leaves hung down a real strand
      const last = new Map(); for (const tag of [].concat(rule.on)) for (const A of on(tag)) if (A.parent && (!last.get(A.parent) || last.get(A.parent).t < A.t)) last.set(A.parent, A);          // (the strand at the end of each twig or limb: kept at every tier, so no twig ends bare)
      for (const tag of [].concat(rule.on)) for (const A of on(tag)) {
        const R = stream(hash(seed, 31, ri, A.id)), top = A.pts[0], end = A.pts[A.pts.length - 1];
        let o = [top[0], 0, top[2]]; if (Math.hypot(o[0], o[2]) < 0.3) o = [end[0] - top[0] + 0.01, 0, end[2] - top[2]];          // (it faces out of the tree, give or take `turn`)
        const a = Math.atan2(o[2], o[0]) + R.range(-1, 1) * (rule.turn ?? 0.5);
        F.strands.push({ ax: A, cell: rule.cell, width: rng(rule.width, R) * (0.45 + 0.55 * A.cg), order: strandOrder(A, last.get(A.parent) === A),          // (those hung straight from a limb are kept longest: they need no twig drawn)
           col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, flip: R() < 0.5, out: [Math.cos(a), 0, Math.sin(a)] });
      }
    } else if (rule.type === 'leaves') {      // single leaves up an axis, each a card from its stalk
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 29, ri, A.id)), n0 = rng(rule.n, R), n = Math.max(Math.min(2, Math.round(n0)), Math.round(n0 * (woody ? share : Math.max(share, Math.pow(clamp(g / 0.5, 0, 1), 0.8))))), a0 = R.range(0, TAU);          // (STARTING: at least its first two leaves; a herb has all its leaves by half grown, so a young one is a rosette, not its seedling again: FLORA GROW)
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5) / n, t = lerp(rule.t[0], rule.t[1], f), az = rule.arrange === 'opposite' ? a0 + Math.floor(k / 2) * 1.9 + (k % 2) * Math.PI : a0 + k * GOLDEN;
          const el = rng(rule.el ?? [0.2, 0.6], R), d = dirOn(A, t), s = sideOf(d), b = cross(d, s);
          const out = norm(add(mul(s, Math.cos(az)), mul(b, Math.sin(az)))), dir = norm(add(mul(out, Math.cos(el)), mul(d, Math.sin(el))));
          const size = rng(rule.size, R) * (rule.sizeRamp ? lerp(rule.sizeRamp[0], rule.sizeRamp[1], f) : 1) * (0.5 + 0.5 * A.cg);
          F.leaves.push({ p: mad(pointOn(A, t), out, radiusOn(A, t) * 0.8), dir, w: size * (rule.aspect ?? 0.9), l: size, cell: R.pick(rule.cells), droop: rng(rule.droop ?? 0.3, R), order: R(), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], sub: rule.sub, leaf: rule.leaf, twist: R.range(-0.3, 0.3), ax: A, t });
        }
      }
    } else if (rule.type === 'pads') {        // leaves lying flat on the water round the plant's middle, each from its own stalk under the water (a water lily's; FLORA NEW 1)
      const n0 = rule.n ?? 9, young = smooth(0, 0.8, g), n = Math.max(1, Math.round(n0 * Math.max(share, Math.pow(young, 0.7)))), a0 = R0.range(0, TAU);          // (young: a few small pads close in, more and bigger as it grows)
      for (let k = 0; k < n; k++) {
        const R = stream(hash(seed, 167, ri, k)), q = Math.sqrt((k + R.range(0.2, 0.9)) / n0), az = a0 + k * GOLDEN + R.range(-0.35, 0.35), d = rng(rule.ring, R) * q * lerp(0.35, 1, young), size = rng(rule.size, R) * lerp(0.3, 1, young), turn = R.range(0, TAU), dir = [Math.cos(turn), 0, Math.sin(turn)];
        const c = [Math.cos(az) * d, (rule.y ?? 0.01) + R.range(0, 0.004), Math.sin(az) * d];
        F.leaves.push({ p: mad(c, dir, -size / 2), dir, w: size * (rule.aspect ?? 1), l: size, cell: rule.cell, droop: 0, order: R(), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, twist: 0, ax: null, t: 0, pad: true });
      }
    } else if (rule.type === 'fans') {        // rings of thin branchlets up a jointed stem, each ring a shallow funnel
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 31, ri, A.id)), n = Math.max(1, Math.round(rule.n * A.cg));
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5) / n, t = lerp(rule.t[0], rule.t[1], f);
          F.fans.push({ p: pointOn(A, t), d: dirOn(A, t), r: lerp(rule.radius[0], rule.radius[1], Math.pow(f, rule.pow ?? 1)) * (0.5 + 0.5 * A.cg) * R.range(0.88, 1.1), rise: rule.rise ?? 0.5, cell: rule.cell, order: R() * 0.8 + (k % 2 ? 0.2 : 0), phase: R(), turn: R.range(0, TAU), col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, ax: A, t });
        }
      }
    } else if (rule.type === 'cross') {       // crossed upright cards through one line: a grass tuft, a cone at a stem's tip
      const spots = rule.on ? on(rule.on).map((A) => ({ p: pointOn(A, rule.t ?? 1), d: rule.along ? dirOn(A, rule.t ?? 1) : UP, cg: A.cg, R: stream(hash(seed, 37, ri, A.id)), ax: A, t: rule.t ?? 1 })) : [{ p: [0, 0, 0], d: UP, cg: lerp(0.25, 1, g), R: R0 }];
      const grassy = !rule.on && rule.cells.some((c) => GRASS_CELLS.has(c)), weedy = !rule.on && !grassy && seedLeafy(recipe), adult = smooth(0.4, 0.85, g);          // (GROWING GRASS: FLORA GROW)
      if (weedy && g < 0.12) return;          // (a low weed is its two seed leaves first)
      for (const s of spots) {
        const R = s.R, n = grassy ? Math.max(1, Math.round((rule.n ?? 3) * lerp(0.34, 1, smooth(0.03, 0.5, g)))) : weedy ? Math.max(1, Math.round((rule.n ?? 3) * smooth(0.1, 0.45, g))) : rule.n ?? 3, a0 = R.range(0, TAU), cells = grassy ? Array.from({ length: n }, (_, k) => ((k + 0.5) / n <= adult ? rule.cells[k % rule.cells.length] : rule.young || 'shoots'))          /* (young: a grass's own young picture, so not every young grass is the same few blades: FLORA NEW 1) */ : rule.cells;          // (its grown tuft, seed heads and dead blades and all, comes one card at a time from half grown)
        for (let k = 0; k < n; k++) F.crosses.push({ p: s.p, d: s.d, yaw: a0 + k * Math.PI / n + R.range(-0.12, 0.12), w: rng(rule.w, R) * (0.4 + 0.6 * s.cg), h: rng(rule.h, R) * s.cg, lean: rng(rule.lean ?? 0.1, R), cell: cells[k % cells.length], order: k / n, phase: R(), sub: rule.sub, root: rule.root ?? 1, col: [R.range(-1, 1), R.range(-1, 1)], sink: rule.sink ?? 0, leaf: rule.leaf, up: rule.upNormals ?? 1, off: (rule.spread ?? (rule.on ? 0 : 0.11)) * rng(rule.w, R), ax: s.ax, t: s.t });
        // a ring of short dead blades leaning out round a tuft's foot, so its cards never meet the ground in a clean V
        const collar = rule.on ? 0 : Math.round((rule.collar ?? 5) * (grassy || weedy ? smooth(0.45, 0.85, g) : 1)), cw = rng(rule.w, R), ch = rng(rule.h, R) * s.cg;
        for (let k = 0; k < collar; k++) {
          const az = a0 + (k + R.range(0.15, 0.85)) / collar * TAU, out = [Math.cos(az), 0, Math.sin(az)], tilt = R.range(0.7, 1.05);
          F.crosses.push({ p: mad(s.p, out, cw * 0.07), d: norm(add(mul(UP, Math.cos(tilt)), mul(out, Math.sin(tilt)))), yaw: 0, w: cw * R.range(0.42, 0.6), h: Math.max(0.06, ch * R.range(0.26, 0.4)), lean: 0, cell: rule.collarCell || cells[k % cells.length], order: 2 + k, phase: R(), root: 1, col: [R.range(-1, 1), R.range(-1, 0.3)], sink: 0.12, leaf: rule.collarLeaf || { a: '#4f452c', b: '#8f7d54', c: '#a8956a', mute: 0 }, up: 1, off: 0, collar: true });
        }
      }
    } else if (rule.type === 'face') {        // a flower turned to face out: a cupped card, and one behind it
      for (const A of on(rule.on)) {
        if (A.cg < 0.999 && g < 1) continue;
        const R = stream(hash(seed, 41, ri, A.id)), d0 = dirOn(A, 1), az = rule.toward != null ? rule.toward : R.range(0, TAU), nod = rng(rule.nod ?? 0.5, R);
        const d = norm(add(mul(d0, Math.cos(nod)), mul([Math.cos(az), 0, Math.sin(az)], Math.sin(nod))));
        F.faces.push({ p: pointOn(A, 1), d, size: rng(rule.size, R) * share, cell: rule.cell, back: rule.back, phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, backLeaf: rule.backLeaf, cup: rule.cup ?? -0.12, ax: A, t: 1 });
      }
    } else if (rule.type === 'flower') {      // a flower with depth: a domed middle, a ring of petals that tilt and overlap, a green cup behind
      for (const A of on(rule.on)) {
        if (A.cg < 0.999 && g < 1) continue;
        const R = stream(hash(seed, 61, ri, A.id)), d0 = dirOn(A, 1), az = rule.toward != null ? rule.toward : R.range(0, TAU), nod = rng(rule.nod ?? 0.5, R);
        F.flowers.push({ p: pointOn(A, 1), d: norm(add(mul(d0, Math.cos(nod)), mul([Math.cos(az), 0, Math.sin(az)], Math.sin(nod)))), size: rng(rule.size, R) * share, petals: rule.petals ?? 13, rings: rule.rings ?? 1, disc: rule.disc ?? 0.36, petalCell: rule.petalCell || 'cone', discCell: rule.discCell || 'head', phase: R(), turn: R.range(0, TAU), leaf: rule.leaf, cup: rule.cupLeaf, ax: A, t: 1 });
      }
    } else if (rule.type === 'stars') {       // a low-poly conifer as tiers of folded stars (see emitStars)
      F.stars.push({ rule, key: hash(seed, 79, ri) });
    } else if (rule.type === 'blobs') {       // low-poly: each leaf mass one faceted lump
      for (const [ai, at] of (rule.on || []).entries()) for (const A of on(at.tag)) {
        const R = stream(hash(seed, 67, ri, A.id, ai)); let p = pointOn(A, at.t ?? 1); if (at.up) p = add(p, [0, at.up, 0]);
        F.blobs.push({ p, r: rng(rule.r, R) * (at.s ?? 1) * (0.5 + 0.5 * A.cg), flat: rule.flat ?? 0.8, key: hash(A.id, ai), leaf: rule.leaf, ax: A, t: at.t ?? 1 });
      }
    } else if (rule.type === 'cones') {       // low-poly conifer: faceted skirts stacked up the trunk, each over the top of the one below
      const n = Math.max(2, Math.round(rule.n * lerp(0.5, 1, share)));
      for (let i = 0; i < n; i++) { const f = i / (n - 1); F.cones.push({ y: lerp(rule.y[0], rule.y[1], f), r: lerp(rule.radius[0], rule.radius[1], f) * R0.range(0.92, 1.08), h: lerp(rule.h[0], rule.h[1], f), sides: rule.sides ?? 7, turn: R0.range(0, TAU), key: hash(seed, 73, i), leaf: rule.leaf }); }
    } else if (rule.type === 'armour') {      // old leaf bases round a trunk, placed by the golden angle, each a raised wedge
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 43, ri, A.id)), n = Math.round(rule.n * (0.25 + 0.75 * A.lenK)), a0 = R.range(0, TAU), yk = Math.sqrt(0.3 + 0.7 * A.lenK);          // (a young trunk: fewer, smaller bases)
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5) / n, t = lerp(rule.t[0], rule.t[1], f);
          F.shingles.push({ ax: A, t: clamp(t + R.range(-0.6, 0.6) / n, rule.t[0], rule.t[1]), az: a0 + k * GOLDEN + R.range(-0.3, 0.3), w: rng(rule.w, R) * yk * R.range(0.75, 1.3), h: rng(rule.h, R) * yk * R.range(0.75, 1.35) * (1 + (rule.topGrow ?? 0) * smooth(0.8, 1, f)), lift: rng(rule.lift, R) * yk * (1 + (rule.topLift ?? 0) * smooth(0.75, 1, f)), tilt: lerp(rule.tilt?.[0] ?? 0.5, rule.tilt?.[1] ?? 0.5, f) + R.range(-0.15, 0.2), order: R() * (0.4 + 0.6 * (k % 3) / 2), tone: R(), wood: rule.wood });
        }
      }
    }
  });
  sprouts(recipe, seed, g, ax, F); seedLeaves(recipe, seed, g, ax, F);
  if (recipe.nuts && g > 0.7) {          // (a grown palm's bunch of nuts under its crown, round the top of the trunk: FLORA GROW)
    const T0 = ax.all.find((A) => A.level === 0 && A.rule.tube !== false), nu = recipe.nuts, R = stream(hash(seed, 161));
    if (T0) { const n = Math.round((nu.n ?? 7) * smooth(0.7, 1, g)), t = 0.985, c = pointOn(T0, t), d = dirOn(T0, t), sd = sideOf(d), bb = cross(d, sd), r0 = radiusOn(T0, t);
      for (let i = 0; i < n; i++) { const az = i / n * TAU * 1.1 + R.range(-0.3, 0.3), out = norm(add(mul(sd, Math.cos(az)), mul(bb, Math.sin(az)))), r = nu.r * R.range(0.85, 1.1);
        F.blobs.push({ p: add(mad(c, out, r0 + r * 0.8), mul(d, -r * R.range(0.4, 1.6))), r, flat: 1.12, key: hash(seed, 163, i), fruit: true, leaf: { a: nu.a, b: nu.b, c: nu.a }, ax: T0, t }); } }
  }
  return F;
}
// a crown's outline as a share of its widest, at f from its foot (0) to its tip (1)
function profileAt(profile, f) {
  if (Array.isArray(profile)) { const x = clamp(f, 0, 1) * (profile.length - 1), i = Math.min(profile.length - 2, Math.floor(x)); return lerp(profile[i], profile[i + 1], x - i); }
  switch (profile) {
    case 'flame': return Math.pow(Math.max(0, Math.sin(Math.PI * Math.pow(f, 0.68))), 0.55);     // widest a third of the way up, drawn to a soft point
    case 'egg': return Math.pow(Math.max(0, 1 - Math.pow(f, 2.2)), 0.6) * Math.min(1, 0.55 + f * 3);
    case 'cone': return Math.max(0.04, 1 - f) * Math.min(1, 0.5 + f * 4);
    case 'round': return Math.sqrt(Math.max(0, 1 - Math.pow(2 * f - 1, 2)));
    default: return 1;
  }
}

// ------------------------------------------------------------------ light, the Golden Line's way: the crown as one lump
// a normal that points out of the whole crown and out of its own clump, never along the card
function crownNormal(p, crown, clumpC, faceN, lump) {
  let out = mul(norm(inCrown(p, crown)), (crown.outer ?? 0.62) * (lump ? 0.7 : 1));
  if (clumpC) out = mad(out, norm(sub(p, clumpC)), lump ? 1.0 : 0.5);          // (a lump is lit as a lump: its own top bright, its own underside dark)
  const n = dot(faceN, out) < 0 ? mul(faceN, -1) : faceN;
  out = mad(out, n, lump ? 0.1 : 0.22); out[1] += 0.12;
  return norm(out);
}
// [how dark inside and low down, how far out toward the crown's edge]
function crownShade(p, crown, clumpC, lump) {
  const rn = len(inCrown(p, crown)), radial = smooth(0.22, 1.02, rn), height = smooth(crown.c[1] - crown.r[1], crown.c[1] + crown.r[1] * 0.6, p[1]);
  let ao = (0.2 + 0.8 * radial) * (0.55 + 0.45 * height);
  if (clumpC) { const ny = norm(sub(p, clumpC))[1]; ao *= lump ? 0.42 + 0.58 * smooth(-0.75, 0.45, ny) : 0.74 + 0.26 * (ny * 0.5 + 0.5); }
  return [Math.min(1, ao * 1.12), smooth(0.55, 1.0, rn)];
}

// ------------------------------------------------------------------ drawing the things, at a level of detail
// the colours of a leaf part with its own small shift (so no two clumps are one flat colour)
function tones(leaf, col) {
  const m = leaf.mute ?? 0.14, soft = (c) => { const g = 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2]; return [c[0] + (g - c[0]) * m, c[1] + (g - c[1]) * m, c[2] + (g - c[2]) * m]; };
  const A = soft(rgb(leaf.a)), B = soft(rgb(leaf.b)), C = rgb(leaf.c || '#3a2a1c'), sh = 0.3 * (col ? col[0] : 0), k = 0.97 * (1 + 0.13 * (col ? col[1] : 0));
  const cl = (v) => clamp(Math.round(v), 0, 255), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]];
  return [[cl((A[0] + d[0] * sh) * k), cl((A[1] + d[1] * sh) * k), cl((A[2] + d[2] * sh) * k)], [cl((B[0] + d[0] * sh) * k), cl((B[1] + d[1] * sh) * k), cl((B[2] + d[2] * sh) * k)], C];
}
const subRect = (rect, sub) => (sub ? [lerp(rect[0], rect[2], sub[0]), lerp(rect[1], rect[3], sub[1]), lerp(rect[0], rect[2], sub[2]), lerp(rect[1], rect[3], sub[3])] : rect);

function emitTube(geo, ax, sides, segShare, recipe) {
  const rule = ax.rule, wood = { ...recipe.wood, ...(rule.wood || {}) }, bark = wood.bark || 'oak', bi = barkIndex(bark);
  let { pts, rad } = ax;
  const want = (pts.length - 1) * (rule.allSegs ? 1 : segShare) * (rule.tubeTo ?? 1), nseg = Math.max(1, ax.level === 0 ? Math.round(want) : Math.floor(want + ((ax.phase * 7.13 + 0.37) % 1))), tEnd = rule.tubeTo != null ? rule.tubeTo : rule.stopAt != null ? lerp(rule.stopAt, 1, ax.sproutFade ?? 0) : 1;          // (stopAt: the trunk is drawn only this far up; above it the foliage hides where it would be)          // (tubeTo: a hanging strand is wood only this far down; its picture carries it on below, WILLOW)          // (allSegs: a twig drawn with all its bends at every tier, so what hangs from it sits on it: WILLOW)
  if (nseg < pts.length - 1 || tEnd < 1) { const P = [], Rr = []; for (let i = 0; i <= nseg; i++) { const t = i / nseg * tEnd; P.push(pointOn(ax, t)); Rr.push(radiusOn(ax, t)); } pts = P; rad = Rr; }
  // the root flare: a stem that stands on the ground widens into it over its bottom few hand-widths, with root bumps on a
  // thick one, and goes a little way under, so no trunk meets the ground like a pipe
  let flareRings = 0; const roots = rule.roots ?? (rule.ribs ? 0 : 5), flare = rule.flare ?? (ax.level === 0 ? 1.7 : 1.25);
  if (!ax.parent && flare > 1 && pts[0][1] < 0.05 && rad[0] > 0.012) {
    const r0 = rad[0], T0 = norm(sub(pts[1], pts[0])), first = len(sub(pts[1], pts[0])), hF = Math.min((rule.flareH ?? 3.6) * r0, first * 0.85), base = pts[0], steps = [[-0.14, 1], [0.16, 0.56], [0.5, 0.18]];
    pts = [...steps.map(([u]) => mad(base, T0, u * hF)), mad(base, T0, hF), ...pts.slice(1)];
    rad = [...steps.map(([, k]) => r0 * (1 + (flare - 1) * k)), lerp(r0, rad[1], hF / first), ...rad.slice(1)];
    flareRings = 3;
  }
  const ribs = rule.ribs ? Math.max(4, Math.round(rule.ribs * clamp(sides / 10, 0.4, 1))) : 0, around = ribs ? ribs * 2 : sides;
  const girth = TAU * rad[0], wraps = ribs || clamp(Math.round(girth / (BARK_SPAN[bark] || 1)), 1, 8), vSpan = 8 * girth / wraps;
  let A0 = rgb(wood.a), B0 = rgb(wood.b), A1 = wood.a2 ? rgb(wood.a2) : null, B1 = wood.b2 ? rgb(wood.b2) : null; const C = [0, 0, 0];
  const yw = geo.youngWood || 0; let bI = bi;          // (YOUNG WOOD: a seedling's stem is green, a sapling's red-brown, and its own bark comes later, a birch's white last: FLORA GROW)
  if (yw > 0 && !rule.ribs && !wood.keepYoung) { const G = mix3(rgb('#4a6a2c'), rgb('#6a5236'), smooth(0.55, 0.9, 1 - yw)), H = mix3(rgb('#7a9a48'), rgb('#9a7a58'), smooth(0.55, 0.9, 1 - yw)); A0 = mix3(A0, G, yw); B0 = mix3(B0, H, yw); if (A1) { A1 = mix3(A1, G, yw); B1 = mix3(B1 || B0, H, yw); } if (yw > 0.45) bI = barkIndex('stem'); }
  let frame = null, length = 0; const rings = [], total = pts.reduce((s, p, i) => s + (i ? len(sub(p, pts[i - 1])) : 0), 0);
  if (!geo.counting && !geo.noBend) { geo.bend = axisNode(geo.sk, ax); geo.bend.rings = []; }          // (in the wind it bends from its foot, carried by what it grows on)
  for (let i = 0; i < pts.length; i++) {
    const T = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
    if (!frame) frame = Math.abs(T[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];
    frame = norm(mad(frame, T, -dot(frame, T)));
    const side = norm(cross(T, frame));
    if (i > 0) length += len(sub(pts[i], pts[i - 1]));
    let A = A0, B = B0;
    if (A1) { const k = smooth(wood.blend[0], wood.blend[1], pts[i][1]); A = mix3(A0, A1, k); B = mix3(B0, B1 || B0, k); }
    const tt = length / total, ring = [], v = rule.plain ? 0.37 + tt * 0.012 : rule.joints ? (tt + 0.03 * Math.sin(tt * 11 + ax.phase * 20) + 0.014 * Math.sin(tt * 29 + ax.phase * 7)) * rule.joints / 8 : length / vSpan;          // (joints at uneven gaps)
    geo.bendS = geo.bend && !geo.counting && !geo.noBend ? paramOn(ax, pts[i]).t : tt * tEnd; if (geo.bend && geo.bend.rings && !geo.counting && !geo.noBend) geo.bend.rings.push(geo.bendS);          // (how far along the stem a ring is, counted as a joint on it is, so the two agree)
    for (let k = 0; k <= around; k++) {
      const ang = k / around * TAU, dir = add(mul(frame, Math.cos(ang)), mul(side, Math.sin(ang)));
      const rj = ribs ? Math.sin(k * 12.9898 + ax.phase * 78.233) * 43758.5453 : 0; let r = rad[i] * (ribs ? 1 - (rule.ribDepth ?? 0.16) * (k % 2 ? 0 : 0.7 + 0.6 * (rj - Math.floor(rj))) : 1);          // (ribs of uneven depth)
      if (i < flareRings && roots && around >= 7) r *= 1 + [0.75, 0.34, 0.1][i] * Math.pow(Math.max(0, Math.cos(roots * 0.5 * (ang + ax.phase * TAU))), 3) * (0.6 + 0.4 * Math.sin(ang * 3.1 + ax.phase * 9));          // (root bumps)
      ring.push(geo.vert(mad(pts[i], dir, r), dir, bI * 16 + k / around * wraps, v + (ribs ? 0.05 * Math.sin(k * 2.4 + ax.phase * 9) : 0), A, B, C, i < flareRings ? [0.5, 0.72, 0.9][i] : 1, 0, 0, 0, ax.phase, 1, 2));          // (darker where it meets the soil)
    }
    rings.push(ring);
  }
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < around; k++) { const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k], d = rings[i + 1][k + 1]; geo.tri(a, b, c, true); geo.tri(b, d, c, true); }
  if (rule.cap) {          // a rounded top (a cactus arm, a cut stem): one more ring drawn in, then the tip
    const last = pts.length - 1, T = norm(sub(pts[last], pts[last - 1])), h = rad[last] * (rule.cap === true ? 0.7 : rule.cap), ring = rings[rings.length - 1], v = length / vSpan;
    const side = norm(cross(T, frame)), mid = [];
    for (let k = 0; k <= around; k++) {
      const ang = k / around * TAU, dir = add(mul(frame, Math.cos(ang)), mul(side, Math.sin(ang))), r = rad[last] * 0.68 * (ribs ? 1 - (rule.ribDepth ?? 0.16) * (k % 2 ? 0 : 1) : 1);
      mid.push(geo.vert(add(mad(pts[last], dir, r), mul(T, h * 0.62)), norm(add(dir, T)), bi * 16 + k / around * wraps, v + 0.01, A0, B0, C, 1, 0, 0, 0, ax.phase, 1, 2));
    }
    const top = geo.vert(mad(pts[last], T, h), T, bi * 16 + 0.5, v + 0.02, A0, B0, C, 1, 0, 0, 0, ax.phase, 1, 2);
    for (let k = 0; k < around; k++) { geo.tri(ring[k], ring[k + 1], mid[k], true); geo.tri(ring[k + 1], mid[k + 1], mid[k], true); geo.tri(mid[k], mid[k + 1], top, true); }
  }
  geo.bendS = null;
}

function emitCard(geo, card, crown, scale, cupped, uv, leaf) {
  const { c, r, u } = card, w = card.w * scale, h = card.h * scale, r0 = uv[card.cell], rect = card.flip ? [r0[2], r0[1], r0[0], r0[3]] : r0, faceN = norm(cross(r, u)), [A, B, C] = tones(card.leaf || leaf, card.col), ids = [];
  const addV = (cx, cy, lift) => {
    const p = add(add(mad(c, r, cx * w * 0.5), mul(u, cy * h * 0.5)), mul(faceN, lift));
    const n = card.conifer ? norm([p[0] * 0.75 / (len([p[0], 0, p[2]]) || 1), 0.62, p[2] * 0.75 / (len([p[0], 0, p[2]]) || 1)]) : crownNormal(p, crown, card.clump, faceN, card.lump);
    const [ao, outer] = crownShade(p, crown, card.clump, card.lump);
    return geo.vert(p, n, lerp(rect[0], rect[2], cx * 0.5 + 0.5), lerp(rect[1], rect[3], 0.5 - cy * 0.5), A, B, C, (card.bright != null ? lerp(card.bright, 1, ao) : ao) * (card.ao ?? 1), outer, 0, card.flutter ?? (0.55 + 0.45 * Math.abs(cx * cy)), card.phase, 0, 3);
  };
  geo.card = c; geo.face = faceN; if (!geo.counting && !geo.noBend) geo.bend = cardLink(geo.sk, card);
  const was = [geo.tag, geo.glow]; if (card.fruit) { geo.tag = 3; geo.glow = card.glow ?? 0; } else if (card.blossom) { geo.tag = 1; geo.glow = card.glow ?? 0; }          // (blossom by the cardful is flower, its fruit fruit: for a tint and a glow)
  for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(addV(cx, cy, 0));
  const cup = cupped ? (card.cup ?? 0) * Math.min(w, h) : 0;
  if (cup === 0) { geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); }
  else { const mid = addV(0, 0, cup); for (let i = 0; i < 4; i++) geo.tri(ids[i], ids[(i + 1) % 4], mid); }
  geo.card = null; geo.tag = was[0]; geo.glow = was[1];
}

// a conifer branch spray: a drooping roof-shaped strip from the trunk outwards
function emitSpray(geo, s, crown, segments, widthScale, uv, leaf) {
  const rect = uv[s.cell], side = norm(cross(UP, s.dir)), rows = [], [A, B, C] = tones(leaf, s.col);
  if (!geo.counting && !geo.noBend) geo.bend = sprayLink(geo.sk, s);          // (in the wind: a branch of its own from the trunk; its needles ruffle about its spine)
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, p = mad(s.base, s.dir, s.len * t), row = [];
    p[1] += s.len * (-s.droop * Math.sin(t * Math.PI * 0.62) + s.lift * t * t * t);     // branches sag, then lift again at the growing tip
    geo.bendS = t; geo.card = p; geo.face = [0, 0, 0];
    for (let j = -1; j <= 1; j++) {
      const q = mad(p, side, j * s.width * 0.5 * widthScale); q[1] -= Math.abs(j) * s.width * s.roof * widthScale;
      const outward = norm([q[0], 0, q[2]]), n = norm(add(add(mul(outward, 0.75), mul(UP, 0.62)), mul(side, j * 0.5)));
      const rn = Math.hypot(q[0] / crown.r[0], q[2] / crown.r[2]), taper = 1 - clamp((q[1] - crown.c[1] + crown.r[1]) / (crown.r[1] * 2), 0, 1);
      const radial = smooth(0.05, 0.85, rn / Math.max(0.18, taper)), height = smooth(0, crown.r[1] * 1.4, q[1]);
      const ao = (0.24 + 0.76 * (0.35 * radial + 0.65 * t)) * (0.6 + 0.4 * height) * (j === 0 ? 0.86 : 1);
      row.push(geo.vert(q, n, lerp(rect[0], rect[2], t), lerp(rect[1], rect[3], 0.5 + j * 0.5), A, B, C, ao, smooth(0.5, 1, t), 0, t * 0.7, s.phase, 0, 0));
    }
    rows.push(row);
  }
  geo.bendS = null; geo.card = null;
  for (let i = 0; i < segments; i++) for (let j = 0; j < 2; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; geo.tri(a, c, b); geo.tri(b, c, d); }
}

// a frond: its picture laid along the axis, folded up a little along the rib like a shallow V
function emitFrond(geo, fr, segShare, folded, uv, leaf, step) {
  const ax = fr.ax, rect = uv[fr.cell], n = Math.max(2, step ? step((ax.pts.length - 1) * segShare, ax.phase) : Math.round((ax.pts.length - 1) * segShare)), [A, B, C] = tones(fr.leaf || leaf, fr.col), rows = [];
  let ownRows = false; if (!geo.counting && !geo.noBend) { geo.bend = axisNode(geo.sk, ax); if (!geo.bend.rings) { geo.bend.rings = []; ownRows = true; } }          // (in the wind it bends along its rib; its leaflets ruffle about the rib; its rows are its rings, as a stem's, unless it is drawn along a stem that has its own)
  for (let i = 0; i <= n; i++) {
    const u01 = i / n, t = (fr.from || 0) + (1 - (fr.from || 0)) * u01, p = pointOn(ax, t), T = dirOn(ax, Math.min(0.999, t));
    geo.bendS = t; geo.card = p; geo.face = [0, 0, 0]; if (ownRows) geo.bend.rings.push(t);
    let S = sideOf(T), N = norm(cross(S, T)); if (N[1] < 0) { N = mul(N, -1); S = mul(S, -1); }
    const ca = Math.cos(fr.roll * (0.4 + t)), sa = Math.sin(fr.roll * (0.4 + t)), S2 = add(mul(S, ca), mul(N, sa)), N2 = add(mul(N, ca), mul(S, -sa));
    const hw = fr.width * 0.5 * (fr.solid ? Math.pow(Math.sin(Math.PI * (0.06 + 0.94 * u01)), 0.6) : 1), fold = folded ? fr.fold : 0, cf = Math.cos(fold), sf = Math.sin(fold), row = [];
    const out = norm([p[0] - ax.pts[0][0], 0.001, p[2] - ax.pts[0][2]]);
    for (const j of folded ? [-1, 0, 1] : [-1, 1]) {
      const q = j === 0 ? p : add(mad(p, S2, j * hw * cf), mul(N2, hw * sf));
      const nn = norm(add(add(mul(N2, 0.75), mul(S2, -j * 0.3 * (folded ? 1 : 0))), mul(out, 0.25)));
      row.push(fr.solid ? geo.vert(q, nn, barkIndex('stem') * 16 + 0.5, 0.3, j === 0 ? B : A, j === 0 ? B : A, C, 1, 0, 0, 0.25 + 0.75 * t * t, ax.phase, 1, 2)
        : geo.vert(q, nn, lerp(rect[0], rect[2], u01), lerp(rect[1], rect[3], 0.5 + j * 0.5), A, B, C, 1, 1, 0, 0.25 + 0.75 * t * t, ax.phase, 0, 1));
    }
    rows.push(row);
  }
  geo.bendS = null; geo.card = null;
  const m = folded ? 2 : 1;
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; geo.tri(a, c, b); geo.tri(b, c, d); }
}

// which strands go first as the detail drops: those hung straight from a limb are kept longest (they need no twig drawn),
// then the one at the end of each twig (no twig ends bare), then the rest
const strandOrder = (A, end) => (A.parent && A.parent.level <= 1 ? (end ? 0 : 0.3 * A.order) : end ? 0.32 + 0.1 * A.order : 0.42 + 0.58 * A.order);
// A WEEPING WILLOW'S STRAND (WILLOW): a long narrow strip hung down the strand itself, row for row on it, carrying the
// picture of its leaves (the `willow` cell, a strand from top to tip), so every leaf hangs from the strand and the strand
// from its twig. Level, square to the way it faces (out of the tree); it swings to face the viewer as a leaf card does,
// about the strand. No flutter of its own: it moves as the strand does (the wind's chain: it swings from its top, the tip
// most). `n` pieces: 1 straight; 2 or 3 with a bend just below the twig, where the strand turns down; more, even.
function emitStrand(geo, st, n, wide, uv, leaf) {
  const ax = st.ax, r0 = uv[st.cell], [A, B, C] = tones(st.leaf || leaf, st.col), w = st.width * wide, faceN = st.out, S = norm(cross(UP, faceN));
  const u0 = st.flip ? r0[2] : r0[0], u1 = st.flip ? r0[0] : r0[2];
  const ts = n === 1 ? [0, 1] : n === 2 ? [0, 0.18, 1] : n === 3 ? [0, 0.18, 0.5, 1] : Array.from({ length: n + 1 }, (_, i) => i / n);
  if (!geo.counting && !geo.noBend) geo.bend = axisNode(geo.sk, ax);
  const nrm = norm(add(faceN, [0, 0.35, 0])), rows = [];
  for (const t of ts) {
    const p = pointOn(ax, t); geo.bendS = t; geo.card = p; geo.face = faceN;
    // (shade: a strand deep inside the curtain, near the trunk, is darker, and a strand's tip lighter than its top, as a
    // real willow is bright at its outer curtain and dark and bluish within)
    const cr = geo.sk && geo.sk.crown, deep = cr ? smooth(0.15, 0.95, Math.hypot(p[0] - cr.c[0], p[2] - cr.c[2]) / Math.max(0.1, cr.r[0])) : 1, ao = clamp(0.15 + 0.7 * deep + 0.15 * t, 0, 1);
    rows.push([-1, 1].map((j) => geo.vert(mad(p, S, j * w * 0.5), nrm, lerp(u0, u1, 0.5 + j * 0.5), lerp(r0[1], r0[3], t), A, B, C, ao, 1, 0, 0, ax.phase, 0, 1)));
  }
  geo.bendS = null; geo.card = null;
  for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1]; geo.tri(a[0], b[0], a[1]); geo.tri(a[1], b[0], b[1]); }
}

// one leaf from its stalk: a card that droops along its length
function emitLeaf(geo, lf, bent, uv, leaf) {
  const rect = subRect(uv[lf.cell], lf.sub), [A, B, C] = tones(lf.leaf || leaf, lf.col), d = lf.dir;
  let S = sideOf(d); let N = norm(cross(S, d)); if (N[1] < 0) { N = mul(N, -1); S = mul(S, -1); }
  const ct = Math.cos(lf.twist), st = Math.sin(lf.twist); S = add(mul(S, ct), mul(N, st)); N = norm(cross(S, d)); if (N[1] < 0) N = mul(N, -1);
  const steps = bent ? 2 : 1, rows = [];
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, lf.ax ? { ax: lf.ax, t: lf.t } : null, lf.p, lf.l, BEND.leaf, d, lf.phase); geo.card = lf.p; geo.face = [0, 0, 0]; }          // (in the wind: on its stem where it grows, bending a little on its stalk, fluttering about it)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = add(mad(lf.p, d, lf.l * t), [0, -lf.droop * lf.l * t * t, 0]), row = [];
    geo.bendS = t;
    for (const j of [-1, 1]) row.push(geo.vert(mad(p, S, j * lf.w * 0.5), norm(add(N, mul(d, 0.3 * t))), lerp(rect[0], rect[2], 0.5 + j * 0.5), lerp(rect[3], rect[1], t), A, B, C, 1, 1, 0, t, lf.phase, 0, 1));
    rows.push(row);
  }
  geo.bendS = null; geo.card = null;
  for (let i = 0; i < steps; i++) { const a = rows[i][0], b = rows[i][1], c = rows[i + 1][0], e = rows[i + 1][1]; geo.tri(a, b, c); geo.tri(b, e, c); }
}

// a ring of branchlets as a shallow funnel round the stem
function emitFan(geo, fan, sides, uv, leaf) {
  const rect = uv[fan.cell], [A, B, C] = tones(fan.leaf || leaf, fan.col), d = fan.d, S = sideOf(d), Bv = cross(d, S), cu = (rect[0] + rect[2]) / 2, cv = (rect[1] + rect[3]) / 2, ru = (rect[2] - rect[0]) / 2, rv = (rect[3] - rect[1]) / 2;
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, fan.ax ? { ax: fan.ax, t: fan.t } : null, fan.p, fan.r, BEND.fan, d, fan.phase); geo.card = fan.p; geo.face = [0, 0, 0]; }
  const centre = geo.vert(fan.p, d, cu, cv, A, B, C, 1, 1, 0, 0, fan.phase, 0, 1), ids = [];
  for (let k = 0; k < sides; k++) {
    const a = fan.turn + k / sides * TAU, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), p = add(mad(fan.p, o, fan.r), mul(d, fan.r * fan.rise));
    ids.push(geo.vert(p, norm(add(mul(o, 0.6), mul(d, 0.8))), cu + Math.cos(a - fan.turn) * ru, cv + Math.sin(a - fan.turn) * rv, A, B, C, 1, 1, 0, 0.8, fan.phase, 0, 1));
  }
  for (let k = 0; k < sides; k++) geo.tri(centre, ids[k], ids[(k + 1) % sides]);
  geo.card = null;
}

// an upright card through a line, its picture's stalk at the bottom middle (one of a grass tuft's three)
function emitCross(geo, cr, steps, uv, leaf) {
  const rect = subRect(uv[cr.cell], cr.sub), [A, B, C] = tones(cr.leaf || leaf, cr.col), d = cr.d, S0 = sideOf(d), B0 = cross(d, S0);
  const right = add(mul(S0, Math.cos(cr.yaw)), mul(B0, Math.sin(cr.yaw))), fwd = cross(right, d), rows = [];
  if (cr.brush) { geo.card = mad(cr.p, d, cr.h * (0.5 - cr.sink)); geo.face = fwd; }          // (a needle tuft swings to face the viewer, like a leaf card)
  else { geo.card = cr.p; geo.face = [0, 0, 0]; }          // (a blade flutters about its foot)
  // (in the wind a blade bends from its foot; a needle shoot or a cone at a stem's end rides on the stem and bends a little)
  if (!geo.counting && !geo.noBend) geo.bend = partLink(geo.sk, cr.ax ? { ax: cr.ax, t: cr.t } : null, cr.p, cr.h, cr.brush ? BEND.brush : cr.ax ? BEND.head : BEND.blade, d, cr.phase);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = add(mad(cr.p, d, cr.h * t - cr.sink * cr.h), mul(fwd, (cr.off || 0) + cr.lean * cr.h * t * t)), row = [];
    geo.bendS = Math.max(0, t - cr.sink);
    const nn = cr.nrm || norm(add(mul(d, cr.up), mul(fwd, (1 - cr.up) * (1 + 0.25 * t))));          // (up: 1 = lit like the ground it stands on)
    for (const j of [-1, 1]) row.push(geo.vert(mad(p, right, j * cr.w * 0.5), nn, lerp(rect[0], rect[2], 0.5 + j * 0.5), lerp(rect[3], rect[1], t), A, B, C, 1, 1, cr.root, t * t, cr.phase, 0, 1));
    rows.push(row);
  }
  for (let i = 0; i < steps; i++) { const a = rows[i][0], b = rows[i][1], c = rows[i + 1][0], e = rows[i + 1][1]; geo.tri(a, b, c); geo.tri(b, e, c); }
  geo.card = null; geo.bendS = null;
}

// a flower head: a slightly cupped card facing along `d`, and a second picture behind it
function emitFace(geo, fc, cupped, uv, leaf) {
  const d = fc.d, S = sideOf(d), U = cross(d, S);
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, fc.ax ? { ax: fc.ax, t: fc.t } : null, fc.p, fc.size, BEND.head, d, fc.phase); geo.card = fc.p; geo.face = [0, 0, 0]; }          // (in the wind: on its stem's end, nodding a little)
  const one = (cell, size, back, tonesOf, cup) => {
    const rect = uv[cell], [A, B, C] = tones(tonesOf, fc.col), c = mad(fc.p, d, back), ids = [];
    for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(geo.vert(add(mad(c, S, cx * size * 0.5), mul(U, cy * size * 0.5)), norm(add(d, mul(add(mul(S, cx), mul(U, cy)), 0.25))), lerp(rect[0], rect[2], cx * 0.5 + 0.5), lerp(rect[1], rect[3], 0.5 - cy * 0.5), A, B, C, 1, 1, 0, 0.3, fc.phase, 0, 1));
    if (!cupped) { geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); return; }
    const mid = geo.vert(mad(c, d, cup * size), d, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, A, B, C, 1, 1, 0, 0.1, fc.phase, 0, 1);
    for (let i = 0; i < 4; i++) geo.tri(ids[i], ids[(i + 1) % 4], mid);
  };
  if (fc.back) one(fc.back.cell, fc.size * (fc.back.size ?? 0.8), -fc.size * 0.035, fc.backLeaf || leaf, -0.1);
  one(fc.cell, fc.size, 0, fc.leaf || leaf, fc.cup);
  geo.card = null;
}

// an old leaf base on a trunk: a wedge that stands out at its top, a sloping front and a cut end
function emitShingle(geo, sh, recipe, sides) {
  const ax = sh.ax, wood = { ...recipe.wood, ...(sh.wood || {}) }, bi = barkIndex(wood.scaleBark || 'fibre'), p0 = pointOn(ax, sh.t), d = dirOn(ax, sh.t), r = radiusOn(ax, sh.t);
  const S0 = sideOf(d), B0 = cross(d, S0), out = add(mul(S0, Math.cos(sh.az)), mul(B0, Math.sin(sh.az))), tan = cross(d, out);
  const k = 0.82 + 0.3 * sh.tone, A = rgb(wood.scaleA || wood.a).map((v) => clamp(v * k, 0, 255)), B = rgb(wood.scaleB || wood.b).map((v) => clamp(v * k, 0, 255)), cut = rgb(wood.cut || '#b89a6a').map((v) => clamp(v * k, 0, 255)), C = [0, 0, 0];
  const base = mad(p0, out, r * 0.94), hw = sh.w * 0.5, upv = add(mul(d, Math.cos(sh.tilt)), mul(out, Math.sin(sh.tilt)));
  // a diamond: its point low on the trunk, widest half-way up and standing off it, its top standing off most (the cut end, paler)
  const nf = norm(add(mul(out, 0.85), mul(d, -0.5))), u0 = bi * 16 + sh.tone * 0.5, v0 = sh.tone * 3, mixc = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const V = (p, n, u, v, a, b, ao) => geo.vert(p, n, u, v, a, b, C, ao, 0, 0, 0, 0.5, 1, 2);
  if (!geo.counting && !geo.noBend) { geo.bend = axisNode(geo.sk, ax); geo.bendS = sh.t; }          // (it rides on the trunk where it sits)
  const mid = mad(base, upv, sh.h * 0.5), a = V(mad(base, upv, -sh.h * 0.15), nf, u0 + 0.15, v0, A, B, 0.42), b = V(mad(mad(mid, tan, hw), out, sh.lift * 0.7), nf, u0 + 0.3, v0 + 0.03, A, B, 0.85);
  const c = V(mad(mad(base, upv, sh.h), out, sh.lift), nf, u0 + 0.15, v0 + 0.06, mixc(A, cut), mixc(B, cut), 1), e = V(mad(mad(mid, tan, -hw), out, sh.lift * 0.7), nf, u0, v0 + 0.03, A, B, 0.85);
  geo.tri(a, b, c, true); geo.tri(a, c, e, true); void sides; geo.bendS = null;
}
// a flower with depth (see the 'flower' rule): petals, each a small card tilted its own way; a raised middle; a green cup behind
function emitFlower(geo, fl, d, uv, leaf, recipe) {
  const D = fl.d, S = sideOf(D), U = cross(D, S), R = fl.size / 2, rd = R * fl.disc, c = mad(fl.p, D, fl.size * 0.17),          // (the head stands forward of its stalk's end, on the cup, so the petals that tilt back clear the stalk)
  [A, B, C] = tones(fl.leaf || leaf, null);
  if (!geo.counting && !geo.noBend) geo.bend = partLink(geo.sk, fl.ax ? { ax: fl.ax, t: fl.t } : null, fl.p, fl.size, BEND.head, D, fl.phase);          // (in the wind: on its stem's end, nodding a little)
  const n = Math.max(5, Math.round(fl.petals * lerp(0.5, 1, d))), pr = uv[fl.petalCell], px = [lerp(pr[0], pr[2], 0.03), pr[1], lerp(pr[0], pr[2], 0.47), pr[3]], dr = uv[fl.discCell], dirAt = (a) => add(mul(S, Math.cos(a)), mul(U, Math.sin(a)));
  for (let i = 0; i < n * fl.rings; i++) {
    const ring = Math.floor(i / n), a = fl.turn + (i + ring * 0.5) / n * TAU, o = dirAt(a), t = cross(D, o), back = (i % 2 ? 0.16 : -0.04) + ring * 0.2 + 0.1 * Math.sin(i * 2.3 + fl.phase * 9), hw = Math.PI * R / n * (fl.rings > 1 ? 1.05 : 1.5), nn = norm(add(D, mul(o, 0.35)));
    const b0 = mad(c, o, rd * 0.75), tip = add(mad(c, o, R * (1 - 0.08 * ring)), mul(D, -R * back)), v = (p, u, vv) => geo.vert(p, nn, lerp(px[0], px[2], u), lerp(px[3], px[1], vv), A, B, C, 1, 1, 0, 0.3, fl.phase, 0, 1);
    const q0 = v(mad(b0, t, -hw * 0.6), 0, 0), q1 = v(mad(b0, t, hw * 0.6), 1, 0), q2 = v(mad(tip, t, hw), 1, 1), q3 = v(mad(tip, t, -hw), 0, 1);
    geo.tri(q0, q1, q2); geo.tri(q0, q2, q3);
  }
  const k = 6, cu = (dr[0] + dr[2]) / 2, cv = (dr[1] + dr[3]) / 2, ru = (dr[2] - dr[0]) * 0.19, rv = (dr[3] - dr[1]) * 0.19, top = geo.vert(mad(c, D, fl.size * 0.1), D, cu, cv, A, B, C, 1, 1, 0, 0.1, fl.phase, 0, 1), ring = [];
  for (let i = 0; i < k; i++) { const a = i / k * TAU, o = dirAt(a); ring.push(geo.vert(mad(c, o, rd), norm(add(D, mul(o, 0.7))), cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, A, B, C, 0.75, 1, 0, 0.1, fl.phase, 0, 1)); }
  for (let i = 0; i < k; i++) geo.tri(top, ring[i], ring[(i + 1) % k]);
  if (d > 0.25) {          // the cup of green bracts behind, a solid faceted cone from the stalk's end
    const bi = barkIndex('stem'), cup = fl.cup || recipe.wood || {}, G1 = rgb(cup.a || '#3f6a2a'), G2 = rgb(cup.b || '#6fa238'), Z = [0, 0, 0], apex = geo.vert(mad(fl.p, D, -fl.size * 0.03), mul(D, -1), bi * 16 + 0.5, 0.3, G1, G1, Z, 0.55, 0, 0, 0, fl.phase, 1, 2), rr = [];
    for (let i = 0; i < k; i++) { const o = dirAt(i / k * TAU); rr.push(geo.vert(add(mad(c, o, rd * 1.22), mul(D, -fl.size * 0.02)), norm(add(mul(D, -0.6), o)), bi * 16 + 0.5, 0.3, i % 2 ? G1 : G2, G2, Z, 0.9, 0, 0, 0, fl.phase, 1, 2)); }
    for (let i = 0; i < k; i++) geo.tri(apex, rr[(i + 1) % k], rr[i], true);
  }
}
// A low-poly pine as tiers of folded stars. The layout and the folds follow the star pine on the game's maker's map
// pages (its makeLowPine): each tier a star of drooping points with a pleated notch between each pair, the stars spaced
// by their reach so each hangs over the one below and the trunk shows only at the bare foot. Drawn with our own sprig
// picture, whose bottom edge cuts every outer edge into sprig points; dark at the trunk and in the notches, light at the tips.
function emitStars(geo, st, d, uv, leaf, H) {
  const o = st.rule, R0 = stream(st.key), T = Math.max(3, Math.round((o.tiers ?? 8) * lerp(0.6, 1, d))), tiers = [], rect = uv[o.cell || 'sprigs'], NS = 4;
  for (let k = 0; k < T; k++) { const t = k / (T - 1), R = H * lerp(o.topSpread ?? 0.05, o.spread ?? 0.23, Math.pow(1 - t, 1.15)); tiers.push({ t, R, drop: R * lerp(o.droop ?? 1.1, o.droopTop ?? 2.0, t * t), n: Math.max(3, Math.round(lerp(o.sides ?? 8, o.sidesTop ?? 5, t))) }); }
  const y0 = H * (o.bare ?? 0.14) + tiers[0].drop, gaps = []; for (let k = 0; k < T - 1; k++) gaps.push(tiers[k].R + tiers[k + 1].R);
  const sum = gaps.reduce((a, b) => a + b, 0); let y = y0; tiers.forEach((s, k) => { s.y = y; if (k < T - 1) y += (H - y0) * gaps[k] / sum; });
  const J = o.jitter ?? 0.16, notch = o.notch ?? 0.7, facet = o.facet ?? 0.4, out = o.out ?? 1.2;
  for (const s of tiers) {
    const k = s.n, spin = R0.range(0, TAU), sz = 1 + R0.range(-1, 1) * (o.vary ?? 0.1), R = s.R * sz, drop = s.drop * sz, ta = R0.range(0, TAU), tl = (o.tilt ?? 0.05) * R0.range(0.4, 1), tierK = lerp(0.8, 1.12, s.t), phase = R0();
    const [A, B, C] = tones(o.leaf || leaf, [R0.range(-1, 1), R0.range(-1, 1)]);
    const tip = (p) => [p[0], p[1] + (p[0] * Math.sin(ta) - p[2] * Math.cos(ta)) * tl, p[2]];          // (each star tipped a little off level)
    const mid = { p: [0, s.y, 0], f: 0, k: 0.16 * tierK }, tips = [], notches = [];
    if (!geo.counting && !geo.noBend) { const h = nearestHost(geo.sk, mid.p, true); geo.bend = partLink(geo.sk, h, mid.p, R, stiffness(0.012 + 0.012 * R), [1, 0, 0], phase); geo.card = mid.p; geo.face = [0, 0, 0]; }          // (in the wind each star bends from the trunk as a ring of branches)
    for (let i = 0; i < k; i++) { const ang = spin + (i + R0.range(-0.5, 0.5) * J * 0.8) / k * TAU, ln = R * (1 + R0.range(-0.5, 0.5) * 1.5 * J), hang = drop * (ln / R) * (1 + R0.range(-0.5, 0.5) * J); tips.push({ p: tip([Math.cos(ang) * ln, s.y - hang, Math.sin(ang) * ln]), f: 1, k: tierK * (1 + R0.range(-0.5, 0.5) * 0.25), ang }); }
    for (let i = 0; i < k; i++) { let a0 = tips[i].ang, a1 = tips[(i + 1) % k].ang; if (a1 < a0) a1 += TAU; const ang = lerp(a0, a1, 0.5 + R0.range(-0.5, 0.5) * J * 0.5), rn = R * notch * (1 + R0.range(-0.5, 0.5) * J), f = rn / R; notches.push({ p: tip([Math.cos(ang) * rn, s.y - drop * f - (o.pleat ?? 0.06) * R * R0.range(0.7, 1.3), Math.sin(ang) * rn]), f, k: 0.3 * tierK }); }
    const sprig = Math.max(0.2, R * (o.sprig ?? 0.22)), count = (p, q) => Math.min(NS, Math.max(0, Math.round(len(sub(p.p, q.p)) / sprig - 0.5)) + 0.5);
    const face = (vs, us) => {
      let fn = norm(cross(sub(vs[1].p, vs[0].p), sub(vs[2].p, vs[0].p))); if (fn[1] < 0) { vs = [vs[0], vs[2], vs[1]]; us = [us[0], us[2], us[1]]; fn = mul(fn, -1); }
      const ids = vs.map((v, i) => { const h = Math.hypot(v.p[0], v.p[2]), L = norm([h > 1e-6 ? v.p[0] / h * out * v.f : 0, 1, h > 1e-6 ? v.p[2] / h * out * v.f : 0]), n = norm(add(mul(fn, facet), mul(L, 1 - facet)));
        return geo.vert(v.p, n, lerp(rect[0], rect[2], us[i][0] / NS), lerp(rect[1], rect[3], us[i][1]), A, B, C, clamp(v.k, 0, 1.2), v.f, 0, 0.12 * v.f, phase, 0, 1); });
      geo.tri(ids[0], ids[1], ids[2]);
    };
    for (let i = 0; i < k; i++) { const nA = notches[(i + k - 1) % k], nB = notches[i], eA = count(nA, tips[i]), eB = count(tips[i], nB); face([mid, nA, tips[i]], [[eA / 2, 0.02], [0, 0.98], [eA, 0.98]]); face([mid, tips[i], nB], [[eB / 2, 0.02], [0, 0.98], [eB, 0.98]]); }
  }
  geo.card = null;
}
// low-poly: a leaf mass as one faceted lump (a twenty-sided ball, pulled about), each face its own flat tone
const ICO_V = (() => { const t = (1 + Math.sqrt(5)) / 2; return [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm); })();
const ICO_F = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
function facet(geo, P, leaf, key, lift) {          // one flat face, lighter the more it looks up
  const n = norm(cross(sub(P[1], P[0]), sub(P[2], P[0]))), R = stream(key), k = (0.72 + 0.4 * Math.max(0, n[1]) + (lift || 0)) * R.range(0.92, 1.08), [A, B] = tones(leaf, [R.range(-1, 1), 0]);
  const col = mix3(A, B, 0.35 + 0.4 * Math.max(0, n[1])).map((v) => clamp(v * k, 0, 255)), bi = barkIndex('stem'), ids = P.map((p) => geo.vert(p, n, bi * 16 + 0.5, 0.3, col, col, [0, 0, 0], 1, 0, 0, 0, 0.5, 1, 2));
  geo.tri(ids[0], ids[1], ids[2], true);
}
function emitBlob(geo, b, leaf) {
  if (!geo.counting && !geo.noBend) geo.bend = hostLink(geo.sk, b.ax ? { ax: b.ax, t: b.t } : nearestHost(geo.sk, b.p), b.p);          // (it rides on its branch's end)
  const R = stream(b.key), V = ICO_V.map((v) => { const k = b.r * R.range(0.8, 1.2); return [b.p[0] + v[0] * k, b.p[1] + v[1] * k * b.flat, b.p[2] + v[2] * k]; });
  ICO_F.forEach((f, i) => facet(geo, [V[f[0]], V[f[1]], V[f[2]]], b.leaf || leaf, hash(b.key, i)));
}
function emitCone(geo, c, leaf) {
  if (!geo.counting && !geo.noBend) { const h = nearestHost(geo.sk, [0, c.y, 0], true); geo.bend = partLink(geo.sk, h, [0, c.y, 0], c.r, stiffness(0.012 + 0.012 * c.r), [1, 0, 0], (c.key % 997) / 997); }          // (a skirt bends from the trunk)
  const R = stream(c.key), apex = [R.range(-0.05, 0.05) * c.r, c.y + c.h, R.range(-0.05, 0.05) * c.r], ring = [];
  for (let i = 0; i < c.sides; i++) { const a = c.turn + i / c.sides * TAU, r = c.r * R.range(0.84, 1.14); ring.push([Math.cos(a) * r, c.y - c.h * R.range(0.0, 0.14), Math.sin(a) * r]); }
  for (let i = 0; i < c.sides; i++) facet(geo, [apex, ring[(i + 1) % c.sides], ring[i]], c.leaf || leaf, hash(c.key, i));
}
// the share of a flowering tree's leaf cards shown while it is in flower (`flowers.leaves`, rising to all of them as the
// flowers go). Every tier and every triangle budget keeps it, the Map tier too, so the balance of green and blossom is
// the same at any cost (FLORA 6: the Map tier drew every leaf mass green, so a magnolia was all leaves at a low budget
// and all flowers from about a thousand triangles up).
function leafShare(recipe, F) {
  if (!F.cards.some((c) => c.blossom) && !(F.blooms && F.blooms.length)) return 1;          // (a tree too young to flower is in full leaf, not a tenth of it: FLORA GROW)
  return recipe.flowers && !Array.isArray(recipe.flowers) && recipe.flowers.leaves != null ? lerp(recipe.flowers.leaves, 1, clamp((F.bloom ?? 1) - 1, 0, 1)) : 1;
}
// Everything drawn at detail d (0..1). Counting only, when geo.counting.
// LEAF FALL (FLORA CONIFERS): a recipe's `leafDrop` (0..1, set by inAutumn in recipes.js from its `leaf.autumn.drop`) is the
// share of its leaves or needles already fallen; each card, strand, tuft or leaf goes at its own moment, so a tree thins
// evenly, the same ones gone at every tier
const fallen = (recipe, ph) => (recipe.leafDrop || 0) > 0 && ((ph * 5.31 + 0.17) % 1) < recipe.leafDrop;
function emitAll(geo, sk, d, uv) {
  const { recipe, ax, F, crown } = sk, leaf = recipe.leaf || {}, low = recipe.low;
  geo.youngWood = isWoody(recipe) && !recipe.trunkLate && sk.g < 1 ? 1 - smooth(0.04, 0.42, sk.g ?? 1) : 0;
  const frac = (v) => v - Math.floor(v), step = (x, key) => Math.floor(x + frac(key * 7.13 + 0.37));          // (rounded up for some and down for others, so the count moves in small steps)
  const sidesFor = (A) => { const base = A.rule.sides ?? (A.level === 0 ? 10 : A.level === 1 ? 6 : A.rad[0] > 0.05 ? 4 : 3); return A.level === 0 ? Math.max(Math.min(base, 5), Math.round(base * lerp(0.36, 1, d))) : Math.max(3, step(base * lerp(0.36, 1, d), A.phase)); };
  const inBlossom = recipe.flowers && !Array.isArray(recipe.flowers) && recipe.flowers.leaves != null;          // (a tree in blossom: its cloud thins without shrinking, so it has the same shape and the same green at every tier)
  const cardFloor = recipe.floor?.cards ?? (low ? 0.2 : 0.035), keepCards0 = lerp(cardFloor, 1, Math.pow(d, 1.5)), keepBlooms0 = F.blooms && F.blooms.length > 3 ? lerp(0.3, 1, smooth(0, 0.6, d)) : 2;
  // (a weeping willow's strands: fewer and wider as the detail drops, and every wood they hang from drawn with them, so none
  // floats: WILLOW)
  const keepStr = Math.max(lerp(recipe.floor?.strands ?? 0.3, 1, smooth(0, 0.75, d)),          // (a recipe's `floor`: the share of its strands, leaves kept at the least detail, FLORA CONIFERS)
    smooth(0.3, 0.62, d)), needs = new Set();
  for (const st of F.strands) if (st.order < keepStr) for (let P = st.ax.parent; P && P.pts; P = P.parent) needs.add(P);
  for (const A of ax.all) {
    if (A.rule.tube === false) continue;
    const keep = A.level === 0 || A.rule.keep || needs.has(A) ? 1 : A.rule.hang ? smooth(0.5, 0.85, d) : A.level === 1 ? smooth(0.05, 0.28, d) : smooth(0.3, 0.62, d);          // (a strand's own wood only near full detail: below that its picture is the strand)
    const carries = (A.flCard != null && (A.flCard < keepCards0 * 1.15 || A.flCard <= 0.06)) || (A.flHead != null && A.flHead < keepBlooms0);          // (nothing floats: wood that carries a flower being drawn is drawn, at every tier)
    if (A.order * 0.999 >= keep && A.level > 0 && !carries) continue;
    if (A.flHead != null && !carries && !A.cardHead && keepBlooms0 < 0.55 && bareStalk(recipe, A.tag)) continue;          // (a stalk that only carries flowers goes with them, at the low tiers where they are left out: FLORA NEW 1)
    if (geo.drawn) geo.drawn.add(A);
    emitTube(geo, A, sidesFor(A), lerp(A.level === 0 ? 0.45 : 0.3, 1, d), recipe);
  }
  geo.part('wood');
  // cards: fewer and bigger as the detail drops, the outer ones kept longest; cupped only near full detail
  const keepCards = keepCards0, grow = Math.min(1.9, Math.pow(keepCards, -0.36)) * sk.leafBoost, cupShare = smooth(0.55, 0.92, d);
  const inLeaf = leafShare(recipe, F);          // (a tree in blossom carries few leaves; they come as the flowers go)
  // A tree in blossom: its green and its blossom each keep the area they have at full detail, the cards kept growing by
  // just as much as the others are left out (FLORA LOD: the potato cherry was bare branches with a few white flecks, the
  // potato magnolia pink with hardly a leaf, and its Normal tier greener than its top tier)
  let growLeaf = grow, growBloom = grow;
  const growSpray = Math.min(2.5, Math.pow(keepCards, -0.5)) * sk.leafBoost;          // (a pine's spray cards, thinned, grow by as much as the others are left out: its crown was half as broad at Potato: FLORA LOD)
  if (inBlossom) {
    const all = [0, 0], kept = [0, 0];
    for (const c of F.cards) { if (!c.blossom && inLeaf < 1 && (c.phase * 7.3) % 1 > inLeaf) continue; const k = c.blossom ? 1 : 0, a = c.w * c.h; all[k] += a; if (c.order < keepCards * 1.15 || c.order <= 0.06) kept[k] += a; }
    const even = (k, cap) => (kept[k] > 0 ? clamp(Math.sqrt(all[k] / kept[k]), 1, cap) : 1) * sk.leafBoost;
    growLeaf = even(0, BLOSSOM_GROW.leaf); growBloom = even(1, BLOSSOM_GROW.bloom);
  }
  // (a young tree with only a few leaf clumps keeps at least eight cards at every tier, or its first limbs stand bare: FLORA GROW)
  const cardsFrom = sk.g < 1 && F.cards.length > 0 ? F.cards.map((c) => c.order).sort((a, b) => a - b)[Math.min(F.cards.length, 8) - 1] : 0;
  for (const c of F.cards) { if (c.order >= keepCards * 1.15 && c.order > 0.06 && c.order > cardsFrom) continue; if (!c.blossom && fallen(recipe, c.phase)) continue; if (!c.blossom && inLeaf < 1 && (c.phase * 7.3) % 1 > inLeaf) continue; emitCard(geo, c, crown, inBlossom ? (c.blossom ? growBloom : growLeaf) : c.order <= 0.06 ? Math.min(1.12, grow) : c.spray ? growSpray : grow, c.order < cupShare * 1.15 && (c.cup ?? 0) !== 0, uv, leaf); }
  geo.part('cards');
  if (F.strands.length) {
    // (how many pieces down a strand: from one straight piece at the lowest detail to a piece per bend of it at the most,
    // stepped strand by strand, so the cost climbs smoothly with the dial and the triangle budget can find its count)
    const wideStr = Math.min(1.9, Math.pow(keepStr, -0.5)), segF = lerp(1, 6.99, smooth(0.15, 1, d));
    F.strands.forEach((st, i) => { if (fallen(recipe, (st.col[0] + 1) * 0.37 + (st.col[1] + 1) * 0.29)) return; if (st.order < keepStr && geo.hung) geo.hung.push(st); if (st.order < keepStr) emitStrand(geo, st, Math.max(1, Math.min(Math.floor(segF + ((i * 0.618034) % 1)), st.ax.pts.length - 1)), wideStr, uv, leaf); });
    geo.part('strands');
  }
  const keepSprays = lerp(low ? 0.85 : 0.3, 1, smooth(0, 0.55, d)), spraySegs = lerp(1, 3, smooth(0.3, 0.95, d));
  for (const s of F.sprays) { if (s.order >= keepSprays || fallen(recipe, s.phase)) continue; emitSpray(geo, s, crown, clamp(step(spraySegs, s.phase), 1, 3), lerp(1.45, 1, smooth(0.2, 0.8, d)), uv, leaf); }
  geo.noFade = true;
  const keepFronds = lerp(0.4, 1, smooth(0, 0.35, d)), foldShare = smooth(0.25, 0.55, d);
  const wideF = F.fronds.length > 5 ? Math.min(1.5, Math.pow(keepFronds, -0.5)) : 1;          // (the fronds kept grow wider by as much as the others are left out)
  for (const f of F.fronds) { if (f.order >= keepFronds && F.fronds.length > 5) continue; emitFrond(geo, wideF > 1.01 ? { ...f, width: f.width * wideF } : f, lerp(0.25, 1, d), f.order < foldShare, uv, leaf, step); }
  const keepLeaves = lerp(recipe.floor?.leaves ?? 0.25, 1, smooth(0, 0.6, d)), lw = Math.min(1.35, Math.pow(keepLeaves, -0.22)), ll = Math.min(1.12, Math.pow(keepLeaves, -0.08));          // (the leaves kept grow, wider more than longer, so the plant keeps its green and its spread: FLORA LOD)
  const bendShare = smooth(0.3, 0.8, d);
  for (const l of F.leaves) { if (l.pad) { emitLeaf(geo, l, false, uv, leaf); continue; } if (l.order >= keepLeaves || fallen(recipe, l.phase)) continue; emitLeaf(geo, lw > 1.01 ? { ...l, w: l.w * lw, l: l.l * ll } : l, frac(l.phase * 3.7) < bendShare, uv, leaf); }          // (a floating pad: every one at every tier, two triangles each, flat and round)
  const keepFans = lerp(0.2, 1, smooth(0, 0.7, d)), fanSides = lerp(3, 8, d);
  for (const f of F.fans) { if (f.order >= keepFans) continue; emitFan(geo, f, clamp(step(fanSides, f.phase), 3, 8), uv, leaf); }
  geo.noFade = false;
  const crossSteps = lerp(1, 3, smooth(0.42, 1, d));
  const keepX = lerp(0.1, 1, Math.pow(d, 1.3)), growX = Math.min(1.5, Math.pow(keepX, -0.3));          // (needle shoots: fewer and bigger as the detail drops)
  for (const c of F.crosses) {
    if (c.brush) { if (c.order >= keepX || fallen(recipe, c.phase)) continue; emitCross(geo, growX > 1.01 ? { ...c, w: c.w * growX, h: c.h * growX } : c, 1, uv, leaf); continue; }
    if (c.collar ? d < 0.42 : c.order > 0.5 && d < 0.2 && F.crosses.length > 2) continue;
    emitCross(geo, c, clamp(step(crossSteps, c.order * 0.31 + 0.2), 1, 3), uv, leaf);
  }
  geo.noFade = true;
  const cupFaces = smooth(0.25, 0.8, d);
  for (const f of F.faces) emitFace(geo, f, frac(f.phase * 3.1) < cupFaces, uv, leaf);
  for (const f of F.flowers) emitFlower(geo, f, d, uv, leaf, recipe);
  for (const s of F.stars) emitStars(geo, s, d, uv, leaf, recipe.height);
  geo.part('foliage');
  // the flowers in the sockets: fewer of them as the detail drops, and each one simpler the smaller it is on its plant
  const keepBlooms = lerp(0.3, 1, smooth(0, 0.6, d)), T = { tones }, growB = F.blooms.length > 3 ? Math.min(1.5, Math.pow(keepBlooms, -0.4)) : 1,          // (the heads kept grow, a little less than the others are left out: a head drawn as a picture already shows more of itself than a modelled one)
    many = F.blooms.length > 36 ? clamp(36 / F.blooms.length, 0.1, 1) : 1;
  for (const b of F.blooms) { if (b.order >= keepBlooms && F.blooms.length > 3 && !b.fl.keepAll && !(b.bare && (keepBlooms >= 0.55 || b.fl.card))) continue;          // (a head on a stalk of its own stays from Normal up, as Gaming has it; lower, it goes with its stalk)          // (keepAll: a flower whose every head ends its own bare stalk, a dandelion's, keeps them all, never a bare stalk: FLORA NEW 1)
    const bd = d * clamp(b.size / (0.03 * recipe.height + 0.02), 0.25, 1); if (!geo.counting && !geo.noBend) geo.bend = headLink(sk, b); emitHead(geo, T, b.fl, growB > 1.01 ? { ...b, size: b.size * growB } : b, b.order / keepBlooms > many ? Math.min(bd, 0.55) : bd, uv); if (b.links) { geo.noFade = false; for (const st of b.links) emitTube(geo, st, 3, d > 0.5 ? 1 : 0.5, recipe); geo.noFade = true; } }          // (of a great many heads only some are modelled petal by petal; the rest are cards)
  geo.noFade = false; geo.part('heads');
  for (const s of F.stalks) { if (s.link && s.order >= keepCards * 1.15 && s.order > 0.06) continue; emitTube(geo, s, 3, s.link && d <= 0.5 ? 0.5 : 1, recipe); }          // (a blossom spur is drawn whenever any card of its lump is)
  for (const b of F.blobs) { geo.tag = b.fruit ? 3 : 0; emitBlob(geo, b, leaf); } geo.tag = 0;          // (a palm's nuts are fruit, for a tint)
  for (const c of F.cones) emitCone(geo, c, leaf);
  const keepSh = smooth(0.15, 0.9, d);
  const cheekShare = smooth(0.4, 0.85, d);
  for (const s of F.shingles) { if (s.order >= keepSh) continue; emitShingle(geo, s, recipe, frac(s.tone * 5.3) < cheekShare); }
  geo.part('stalks and the rest');
}

// ------------------------------------------------------------------ the plant
// The skeleton: everything the seed and the growth decide. The detail decides only how it is drawn.
// THE FLOWER SOCKET. Any recipe can carry flowers at the ends of its stems, branches or twigs:
//   flowers: { flower: 'daisy' | { ...a flower recipe (lib/flower.js)... }, share: 0.5 (of the ends), where: 'all' |
//              'outer' (the crown's outer shell) | 'top', on: ['twig', ...] (which axes' ends; by default every end that
//              nothing grows from), size (a scale), from: 0.6 (the plant's growth at which it first flowers),
//              stalks: 5 (a plant with no stems, as a grass tuft, sends up this many flower stalks) }
// or a list of them. `bloom` (0 bud, 1 open, 2 over; growPlant's `bloom`) is the season of the flowers; each head is a
// little ahead or behind, so a plant shows a few stages at once.
function growBlooms(recipe, seed, g, ax, F, crown, bloom) {
  F.blooms = []; F.stalks = [];
  const socks = recipe.flowers ? [].concat(recipe.flowers) : [], H = recipe.height || 1, leafMasses = F.centres.slice();
  socks.forEach((sock, si) => {
    const stage = bloom ?? sock.stage ?? 1; F.bloom = stage;
    if (!sock || !sock.flower || g < (sock.from ?? 0.6)) return;
    const fl = flowerOf(sock.flower), R = stream(hash(seed, 101, si)), k = (sock.size ?? 1), f = k === 1 ? fl : { ...fl, size: fl.size * k }, cloud = sock.as ? sock.as === 'cloud' : f.size < H * 0.03;
    if (cloud && stage >= 1.95 && !sock.fruit) return;          // (blossom over: the tree in leaf only; a flower of its own size leaves its seed head, FLORA GROW)
    const firstYear = smooth(sock.from ?? 0.6, Math.min(1, (sock.from ?? 0.6) + 0.18), g);          // (a plant's first flowering: a few heads, more each year, not all at once)
    let ends = ax.all.filter((A) => A.tag !== '_twig' || !sock.on).filter((A) => (sock.on ? sock.on.includes(A.tag) : A.rule.tube !== false && !ax.all.some((B) => B.parent === A)));
    if (!ax.all.some((A) => A.rule.tube !== false) && !(sock.on && (ends.length || (recipe.axes || []).some((r) => sock.on.includes(r.tag))))) {          // no stems at all (a grass tuft): it sends up its own flower stalks (unless it names stemless places of its own, as a water lily's on the water: FLORA NEW 1)
      const n = sock.stalks ?? 5, wood = { bark: 'fibre', a: '#4f7a34', b: '#8fb058' }; ends = [];
      for (let i = 0; i < n; i++) { const az = R.range(0, TAU), d0 = R.range(0.02, 0.1) * H, lean = R.range(0.05, 0.3), len = H * R.range(0.95, 1.4), L = limb(R, [Math.cos(az) * d0, 0, Math.sin(az) * d0], norm([Math.cos(az) * lean, 1, Math.sin(az) * lean]), len, 0.002 + len * 0.003, 0.0012, { segs: 3, pull: UP, strength: 0.1, wander: 0.08, bulge: 0, sag: 0, elbow: 0 });
        const A = { ...L, span: len, level: 1, tag: '_stalk', rule: { tag: '_stalk', flare: 1, roots: 0, wood, plain: true }, id: hash(seed, 103, si, i) & 0x3fffffff, order: R(), cg: 1, phase: R(), R }; F.stalks.push(A); ends.push(A); }
    }
    const cc = crown && crown.c ? crown.c : [0, H * 0.5, 0], cr = crown && crown.r ? crown : { c: cc, r: [H * 0.4, H * 0.4, H * 0.4] };
    const massAt = (p) => { let best = null; for (const c of leafMasses) if (c.r && len(sub(c.p, p)) < c.r * 0.7 && (!best || c.r > best.r)) best = c; return best; };
    const picked = (A) => { const tip = A.pts[A.pts.length - 1], o = (hash(A.id, 107, si) >>> 0) / 4294967296; return o < (sock.share ?? 1) * lerp(0.25, 1, firstYear) && !(sock.where === 'top' && tip[1] < H * 0.62) && !(sock.where === 'outer' && crown && len(inCrown(tip, crown)) < 0.7); };
    // BLOSSOM BY THE CARDFUL. Where the flower is small on its plant (a cherry's on a cherry tree, any flower in a socket
    // on an oak) it is drawn as the leaf masses are: lumps of cards, each card a painted bunch of many flowers, at the tip
    // of every chosen twig and back along it, standing out at the surface of any leaf mass it grows in. So a tree in
    // blossom is a cloud of it, seen from across a field, in the plant's own draw call, thinned by the detail like leaves.
    if (cloud) {
      // (the season with no step: buds are few small cards, green-tinged, swelling and whitening as they open; then the
      // blossom thins as the petals fall, and the leaves come: FLORA GROW)
      const C = f.colours, ring = f.shape === 'ring', puff = (sock.puff ?? 0.05) * H, bud = 1 - smooth(0, 0.9, stage), open = stage < 1 ? lerp(0.4, 1, 1 - bud) : clamp(2 - stage, 0, 1);
      const rule = { type: 'blossom', count: Math.max(stage > 1.7 ? 1 : 2, Math.round((sock.count ?? 5) * open)), size: (sock.card ?? 0.075) * H * lerp(1, 0.55, bud) * (stage > 1 ? lerp(1, 0.75, clamp(stage - 1, 0, 1)) : 1), q: [0.25, 0.5], cells: [ring ? 'corymb' : 'blossom'], leaf: { a: mixH(C.base, mixH(C.back, '#a8506a', 0.6), 0.6 * bud), b: mixH(C.tip, mixH(C.base, '#c87890', 0.5), 0.75 * bud), c: ring ? C.centre2 : C.centre2, mute: 0 }, flat: 0.9, turn: 0.4, cup: 0.12, twigs: false };
      // FRUIT: as the blossom goes, bunches of fruit swell where it was, green and then their own colour (`flowers.fruit`:
      // { a, b (shade and light when ripe), card (a bunch's size, a share of the height), count (cards to a bunch) }: FLORA GROW)
      const fr = sock.fruit, ripeF = fr ? smooth(1.3, 1.95, stage) : 0, fruitRule = fr && ripeF > 0 ? { type: 'blossom', count: Math.max(1, Math.round((fr.count ?? 2) * lerp(0.5, 1, ripeF))), size: (fr.card ?? 0.03) * H * lerp(0.6, 1, ripeF), q: [0.25, 0.5], cells: [fr.cell || 'corymb'], leaf: { a: mixH('#3e5a1c', fr.a, ripeF), b: mixH('#7a9a3a', fr.b, ripeF), c: mixH('#5a7a2a', fr.a, ripeF), mute: 0 } } : null;
      for (const A of ends) {
        if (!picked(A)) continue;
        if (fruitRule) {          // (one bunch on each twig that flowered, set out on its leaf mass where it is seen)
          const Rf = stream(hash(seed, 139, A.id, si)), p0 = A.pts[A.pts.length - 1], m = massAt(p0); let p = p0;
          if (m) { const out = norm(add(norm(sub(m.p, cc)), mul(unit(Rf), 0.6))); p = [m.p[0] + out[0] * m.r * 0.85, m.p[1] + out[1] * m.r * 0.7 - m.r * 0.1, m.p[2] + out[2] * m.r * 0.85]; }
          const i0 = F.cards.length; clump(Rf, F.cards, p, puff * 0.8, fruitRule, cr);
          for (let i = i0; i < F.cards.length; i++) { F.cards[i].blossom = true; F.cards[i].fruit = true; F.cards[i].bright = 0.5; F.cards[i].order = 0.05 + 0.5 * F.cards[i].order; }
          F.centres.push({ p, r: puff * 0.8, rule: fruitRule, cr, key: hash(A.id, 141), own: true, blossom: true, host: { ax: A, t: 1 } });
          if (stage >= 1.97) continue;          // (the blossom all gone)
        }
        const Rq = stream(hash(seed, 127, A.id, si)), n = Math.max(1, Math.round((sock.along ?? 2) * lerp(1, 0.45, bud) * (stage > 1 ? lerp(1, 0.3, clamp(stage - 1, 0, 1)) : 1)));          // (buds: fewer lumps, tight and pink, before the cloud opens)
        for (let q = 0; q < n; q++) {
          const t = 1 - q * (sock.gap ?? 0.45) * Rq.range(0.7, 1.2), p0 = pointOn(A, Math.max(0.05, t)), m = massAt(p0);
          let p = p0; if (m) { let out = norm(add(norm(sub(m.p, cc)), mul(unit(Rq), q ? 0.9 : 0.35))); const deep = sock.deep ? Rq.range(1 - sock.deep, 1) : 1; p = [m.p[0] + out[0] * m.r * 0.95 * deep, m.p[1] + out[1] * m.r * 0.8 * deep, m.p[2] + out[2] * m.r * 0.95 * deep]; }          // (deep: blossom set in among the leaves as well as on them, so green shows between)
          const r = puff * Rq.range(0.8, 1.25) * (q ? 0.85 : 1), i0 = F.cards.length;
          clump(Rq, F.cards, p, r, rule, cr);
          if (F.cards.length > i0) F.cards[i0].order = 0.061 + 0.2 * F.cards[i0].order;          // (one card of every lump is among the last to go, so a thinned tree is still in blossom all over, not here and there)
          let first = 2; for (let i = i0; i < F.cards.length; i++) { F.cards[i].blossom = true; F.cards[i].bright = sock.bright ?? 0.62; F.cards[i].col = [F.cards[i].col[0] * 0.5, F.cards[i].col[1] * 0.6]; first = Math.min(first, F.cards[i].order); }
          let host = { ax: A, t: Math.max(0.05, t) };          // (in the wind it rides on its twig, or on the end of its spur)
          if (m) { const sp = spur(p0, p, Math.max(0.003, H * 0.0012), A.rule.wood, hash(A.id, 137, q), first); sp.host = host; F.stalks.push(sp); host = { ax: sp, t: 1 }; }
          for (let P = A; P && P.pts; P = P.parent) P.flCard = Math.min(P.flCard ?? 2, first);          // (the twig, and the wood it grows from, is drawn whenever its blossom is)          // (set out on a leaf mass, it is joined to its twig by a spur, drawn whenever any of its cards is)
          F.centres.push({ p, r, rule, cr, key: hash(A.id, 131, q), own: true, blossom: true, host });
        }
      }
      return;
    }
    const mine = F.blooms.length;
    for (const A of ends) {
      if (!picked(A)) continue;
      const tip = A.pts[A.pts.length - 1], m = sock.clear === false ? null : massAt(tip), Rq = stream(hash(seed, 109, A.id, si)), per = sock.per ?? 1;
      const endR = A.rad ? A.rad[A.rad.length - 1] : 0, clear = endR > f.size * 0.3 ? mad(tip, dirOn(A, 0.999), endR * 1.05) : tip;          // (a thick stem's flower sits on its end, clear of it, as a cactus's)
      for (let q = 0; q < per; q++) {
        let end, off = false;
        if (m) {          // (where the end sits inside a mass of leaves, its flowers are set on the outside of the mass, where they are seen: a bunch of them round the tip's own side of it)
          let out = norm(add(norm(sub(tip, cc)), mul(unit(Rq), q ? (sock.bunch ?? 0.8) : 0.25))); if (out[1] < -0.2) out = norm([out[0], -0.2, out[2]]);
          const p = [m.p[0] + out[0] * m.r * (sock.out ?? 0.95), m.p[1] + out[1] * m.r * (sock.out ?? 0.95) * 0.85, m.p[2] + out[2] * m.r * (sock.out ?? 0.95)]; off = true;
          end = { p, d: out, at: () => p, dirAt: () => out, len: A.span, r: 0.004, key: (A.id * 13 + q * 977) >>> 0 };
        } else {
          const j = q ? mul(unit(Rq), f.size * (sock.bunch ?? 0.8)) : [0, 0, 0], p = add(clear, j), d0 = dirOn(A, 0.999), dq = q ? norm(add(d0, mul(unit(Rq), 0.6))) : d0; off = q > 0;
          end = { p, d: dq, at: (t) => add(pointOn(A, t), j), dirAt: (t) => dirOn(A, Math.min(0.999, t)), len: A.span, r: A.rad ? A.rad[A.rad.length - 1] : 0.004, key: (A.id * 13 + q * 977) >>> 0 };
        }
        // (root: the wood this head grows from; via: the point its own little stalk leaves from, where the carry sets it off the stem)
        for (const h of carry(f, end, stage, stream(hash(seed, 109, A.id, si, q)))) F.blooms.push({ ...h, fl: f, order: (hash(h.key, 113) >>> 0) / 4294967296, root: off ? tip : null, via: h.from ? (off ? end.p : h.from) : null, endKey: end.key, out: end.d, wood: A.rule.wood, axis: A, hostAx: A, bare: bareStalk(recipe, A.tag) });          // (bare: a head that ends a stalk of its own: it is never left out while its stalk is drawn, or the stalk stands bare)          // (its own place in the queue: as the detail drops, flowers go one by one, not a stem at a time)
      }
    }
    // NOTHING FLOATS, AND NO LEAF GOES THROUGH A FLOWER. Every head stands clear of the leaves (a leaf card it would sit
    // in pushes it further out; a single leaf that would pass through it is cut short, or left out), and every head
    // that stands off its stem is joined to it by its own thin stalk, drawn whenever the head is.
    const mineB = F.blooms.slice(mine), inLeaf = sock.leaves != null ? lerp(sock.leaves, 1, clamp(stage - 1, 0, 1)) : 1, shown = F.cards.filter((c) => !c.blossom && (inLeaf >= 1 || (c.phase * 7.3) % 1 <= inLeaf));
    const ball = (b, t) => mad(b.p, b.d, b.long ? t : b.size * 0.2), inCard = (c, r) => shown.some((k) => { const v = sub(c, k.c), n = norm(cross(k.r, k.u)); return Math.abs(dot(v, n)) < r && Math.abs(dot(v, k.r)) < k.w * 0.42 && Math.abs(dot(v, k.u)) < k.h * 0.42; });
    if (shown.length && sock.clear !== false) {
      const gone = new Set();
      for (const b of mineB) {
        const dir = b.out || b.d; for (let i = 0; i < 6 && inCard(ball(b, 0), b.size * 0.45); i++) { b.p = mad(b.p, dir, b.size * 0.22); if (!b.root) b.root = b.via || sub(b.p, mul(dir, b.size * 0.22 * (i + 1))); }
        // (still in a leaf card after standing out a head's width and more: that card is left out, as a gardener would pinch off the leaf)
        const c = ball(b, 0), r = b.size * 0.45; for (const k of shown) { if (gone.has(k)) continue; const v = sub(c, k.c), n = norm(cross(k.r, k.u)); if (Math.abs(dot(v, n)) < r && Math.abs(dot(v, k.r)) < k.w * 0.42 && Math.abs(dot(v, k.u)) < k.h * 0.42) gone.add(k); }
      }
      if (gone.size) F.cards = F.cards.filter((k) => !gone.has(k));
    }
    if (F.leaves.length && sock.clear !== false) {
      const balls = []; for (const b of mineB) { const r = b.size * 0.5; if (b.long) for (let t = r * 0.6; t < b.long; t += r) balls.push([ball(b, t), r * 0.8]); else balls.push([ball(b, 0), r]); }
      for (const lf of F.leaves) {
        let cut = 1;
        for (let k = 2; k <= 8 && cut === 1; k++) { const t = k / 8, pt = add(mad(lf.p, lf.dir, lf.l * t), [0, -lf.droop * lf.l * t * t, 0]); for (const [c, r] of balls) if (len(sub(pt, c)) < r + Math.min(lf.w * 0.25, r * 0.5)) { cut = (k - 1) / 8; break; } }
        if (cut < 1) { if (cut < 0.34) lf.gone = true; else { lf.l *= cut * 0.94; lf.w *= Math.max(0.6, cut); } }
      }
      F.leaves = F.leaves.filter((lf) => !lf.gone);
    }
    // THE HEADS GO EVENLY. As the detail drops, the heads are left out in an order that keeps those still drawn spread over
    // the whole plant: the highest first, then each time the one farthest (seen from above) from those
    // already taken (FLORA LOD: a lupine thinned at random kept three spikes side by side, and the plant lost its breadth)
    if (mineB.length > 3) {
      const n = mineB.length, far = new Float64Array(n).fill(Infinity), taken = new Uint8Array(n), flat = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2]); let cur = 0;
      for (let i = 1; i < n; i++) if (mineB[i].p[1] > mineB[cur].p[1]) cur = i;
      for (let k = 0; k < n; k++) {
        taken[cur] = 1; mineB[cur].order = (k + 0.5) / n; let next = -1;
        for (let i = 0; i < n; i++) { if (taken[i]) continue; far[i] = Math.min(far[i], flat(mineB[i].p, mineB[cur].p)); if (next < 0 || far[i] > far[next]) next = i; }
        if (next < 0) break; cur = next;
      }
    }
    const stemR = Math.max(0.0012, f.size * 0.022), joined = new Map();
    for (const b of mineB) {
      if (b.bare && b.fl.card && b.axis) b.axis.cardHead = true;          // (its head a card, kept at every tier, and so its stalk)
      for (let P = b.axis; P && P.pts; P = P.parent) P.flHead = Math.min(P.flHead ?? 2, b.order);          // (the stem a head grows from is drawn whenever the head is)
      b.axis = null; b.links = [];
      // (in the wind each little stalk rides on what it grows from: the first on the stem, the next on the end of the first)
      const A = b.hostAx; let first = joined.get(b.endKey);
      if (!first && b.via && b.root && len(sub(b.via, b.root)) > f.size * 0.1) { first = spur(b.root, b.via, stemR * 1.4, sock.stemWood || b.wood, b.key, 0); first.host = { ax: A, t: paramOn(A, b.root).t }; joined.set(b.endKey, first); b.links.push(first); }
      const from = b.via || b.root; if (from && len(sub(b.p, from)) > f.size * 0.06) { const sp = spur(from, b.p, stemR, sock.stemWood || b.wood, b.key + 1, 0); sp.host = first && b.via ? { ax: first, t: 1 } : { ax: A, t: paramOn(A, from).t }; b.links.push(sp); }
      b.on = b.links.length ? b.links[b.links.length - 1] : first && b.via ? first : null;          // (the stalk whose end the head sits on)
    }
  });
}
// a thin plain stalk between two points (a flower's own stalk, a blossom spur), as an axis the tube drawer takes
function spur(a, b, r, wood, key, order) {
  const d = len(sub(b, a));          // (one straight length, three sides: six triangles)
  return { pts: [a.slice(), b.slice()], rad: [r, r * 0.7], span: d, level: 2, tag: '_spur', rule: { tag: '_spur', flare: 1, roots: 0, wood, plain: true }, id: key & 0x3fffffff, order, cg: 1, phase: ((key >>> 0) % 997) / 997, parent: true, link: true };
}
// For the tests and the lab: does anything float, does any leaf go through a flower?
//   -> { heads, floating (heads further from wood or a stalk's end than a fifth of their size), leavesThrough (single
//        leaves passing through a head), cardsThrough (heads sitting in a leaf card), blossomOff (blossom cards that do
//        not reach their twig or spur) }
export function flowerCheck(recipe, seed = 1, bloom) {
  const sk = skeleton(recipe, seed, 1, bloom), F = sk.F, tubes = sk.ax.all.filter((A) => A.rule.tube !== false).concat(F.stalks), near = (p) => { let bd = Infinity; for (const A of tubes) for (let i = 0; i + 1 < A.pts.length; i++) { const a = A.pts[i], ab = sub(A.pts[i + 1], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1); bd = Math.min(bd, len(sub(p, mad(a, ab, t)))); } return bd; };
  let floating = 0, leavesThrough = 0, cardsThrough = 0, blossomOff = 0;
  const sock = recipe.flowers && !Array.isArray(recipe.flowers) ? recipe.flowers : {}, inLeaf = sock.leaves != null ? lerp(sock.leaves, 1, clamp((F.bloom ?? 1) - 1, 0, 1)) : 1;
  for (const b of F.blooms) {
    const ends = (b.links || []).map((s) => s.pts[s.pts.length - 1]); if (!ends.some((e) => len(sub(e, b.p)) < 1e-6) && near(b.p) > Math.max(0.004, b.size * 0.2) + (b.fl.card ? b.size * 0.3 : 0)) floating++;
    const c = mad(b.p, b.d, b.long ? b.size * 0.5 : b.size * 0.2), r = b.size * 0.5;
    for (const lf of F.leaves) for (let k = 2; k <= 8; k++) { const t = k / 8, pt = add(mad(lf.p, lf.dir, lf.l * t), [0, -lf.droop * lf.l * t * t, 0]); if (len(sub(pt, c)) < r * 0.8) { leavesThrough++; break; } }
    for (const k of F.cards) { if (k.blossom || (inLeaf < 1 && (k.phase * 7.3) % 1 > inLeaf)) continue; const v = sub(c, k.c), n = norm(cross(k.r, k.u)); if (Math.abs(dot(v, n)) < r * 0.8 && Math.abs(dot(v, k.r)) < k.w * 0.4 && Math.abs(dot(v, k.u)) < k.h * 0.4) { cardsThrough++; break; } }
  }
  for (const k of F.cards) if (k.blossom && (len(sub(k.c, k.clump)) > k.w * 0.52 || near(k.clump) > 1e-4 + k.w * 0.02)) blossomOff++;
  return { heads: F.blooms.length, floating, leavesThrough, cardsThrough, blossomOff, blossomCards: F.cards.filter((k) => k.blossom).length, stalks: F.stalks.length + F.blooms.reduce((n, b) => n + (b.links ? b.links.length : 0), 0) };
}
function skeleton(recipe, seed, growth, bloom) {
  const g = clamp(growth, 0.02, 1), ax = growAxes(recipe, seed, g), F = growFoliage(recipe, seed, g, ax);
  finishCrown(recipe, seed, ax, F, g);
  let crown = recipe.crown ? youngCrown(recipe.crown, reachOf(recipe, g), ax) : null;
  if (!crown) {          // no crown given: the box round the leaves
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], see = (p) => { for (let i = 0; i < 3; i++) { lo[i] = Math.min(lo[i], p[i]); hi[i] = Math.max(hi[i], p[i]); } };
    for (const c of F.cards) see(c.c);
    for (const A of ax.all) { see(A.pts[0]); see(A.pts[A.pts.length - 1]); }
    if (lo[0] > hi[0]) { see([0, 0, 0]); see([0, 1, 0]); }
    crown = { c: [(lo[0] + hi[0]) / 2, (lo[1] + hi[1]) / 2, (lo[2] + hi[2]) / 2], r: [Math.max(0.2, (hi[0] - lo[0]) * 0.55), Math.max(0.2, (hi[1] - lo[1]) * 0.55), Math.max(0.2, (hi[2] - lo[2]) * 0.55)] };
  }
  // size: a seedling is small; no two grown plants quite the same height
  const R = stream(hash(seed, 3)), vary = 1 + R.range(-1, 1) * (recipe.vary ?? 0.12), size = vary * sizeShare(recipe, g);
  growBlooms(recipe, seed, g, ax, F, crown, bloom);
  // (for the wind's chain: the plant's bendiness, its wood, and which leaf mass is where)
  const tubes = ax.all.filter((A) => A.rule.tube !== false);
  return { recipe, ax, F, crown, size, g, seed, leafBoost: Math.min(isWoody(recipe) ? 1.6 : 2.6, Math.pow(size / vary, -0.4)),          // (FLORA GROW: a sapling's clumps no bigger than that, or it is a ball on a stick)          // (a young plant's leaves are not as small as it is)
    windK: recipe.wind?.sway ?? 1, tubes, trunks: tubes.filter((A) => !(A.parent && A.parent.pts)), centreOf: new Map(F.centres.map((c) => [c.p, c])) };
}

// For the tests and the lab: does every clump have wood to grow from, and every limb end its leaves?
//   -> { clumps, floating (clumps with no wood within reach), bareTips (limb or twig ends with no clump), twigs (added to reach clumps) }
// where a plant's flower heads are, in metres (for rigs that frame one head close): [{ p, d, size, stage }]
export function headsOf(recipe, seed = 1, bloom) { const sk = skeleton(recipe, seed, 1, bloom); return sk.F.blooms.map((b) => ({ p: mul(b.p, sk.size), d: b.d, size: b.size * sk.size, stage: b.stage })); }
export function crownCheck(recipe, seed = 1) {
  const sk = skeleton(recipe, seed, 1), tubes = sk.ax.all.filter((A) => A.rule.tube !== false), cs = sk.F.centres.filter((c) => !c.blossom);          // (the leaf masses; blossom lumps are the flower socket's)
  let floating = 0, bareTips = 0;
  for (const c of cs) { let bd = Infinity; for (const A of tubes) for (const q of A.pts) bd = Math.min(bd, len(sub(q, c.p))); if (bd > c.r * 0.45) floating++; }
  if (cs.some((c) => c.rule.type === 'clumps')) for (const A of tubes) { if (A.level < 1 || A.rule.bare) continue; const tip = A.pts[A.pts.length - 1]; if (!cs.some((c) => len(sub(c.p, tip)) < c.r * 0.95)) bareTips++; }
  return { clumps: cs.length, floating, bareTips, twigs: sk.ax.all.filter((A) => A.tag === '_twig').length };
}
const ANY_UV = new Proxy({}, { get: () => [0, 0, 1, 1] });          // (counting needs no real picture corners)
// FLORA 7, the wind's chain checked: for every part that hangs on wood (a leaf, a sprig, a flower head, a branch on its
// limb), how far its foot is from the wood it hangs on (beyond that wood's own thickness), and how differently the two
// move there in the wind (the difference in lean, as a share of what the wood leans there). Both near nothing means no
// joint can open. In a strong wind (a lean of a quarter, stems swaying a tenth): { joints, gap (metres, the worst), drift
// (metres the two part, the worst), worst: what they were, gaps: the five worst gaps }
export function windJoints(recipe, seed = 1, quality = 'normal', growth = 1, bloom) {          // (growth, bloom: at any age and stage, FLORA GROW)
  const sk = skeleton(recipe, seed, growth, bloom), geo = new Geo(false); geo.S = sk.size; geo.sk = sk; geo.track = new Map();
  emitAll(geo, sk, TIERS[quality] ?? quality, ANY_UV);
  const S = sk.size, P = geo.pos, bw = geo.bw, gaps = []; let joints = 0, gap = 0, drift = 0, worst = null;
  for (const [N, verts] of geo.track) {
    if (!N.host || !N.foot) continue;
    const H = N.host.ax, at = pointOn(H, N.host.t), hn = axisNode(sk, H), wood = geo.track.get(hn);
    joints++;
    const g = Math.max(0, len(sub(N.foot, at)) - radiusOn(H, N.host.t) * 1.2) * S;
    if (g > 0.005) gaps.push({ g: +g.toFixed(3), kind: N.kind, on: H.tag, at: +N.host.t.toFixed(2) });
    if (g > gap) gap = g;
    if (!wood) continue;
    // (the wood between its two rings either side of the joint bends as a straight piece between them: its lean and
    // sways there against the part's own anchor)
    const t = N.host.t; let lo = null, hi = null;
    for (const [i, sv] of wood) { if (sv == null) continue; if (sv <= t + 1e-9 && (!lo || sv > lo[1])) lo = [i, sv]; if (sv >= t - 1e-9 && (!hi || sv < hi[1])) hi = [i, sv]; }
    if (!lo || !hi) continue;
    const f = hi[1] > lo[1] ? (t - lo[1]) / (hi[1] - lo[1]) : 0; let e = 0;
    const d = (k) => bw[lo[0] * 7 + k] + (bw[hi[0] * 7 + k] - bw[lo[0] * 7 + k]) * f - N.C[k] * S;
    e = Math.abs(d(0)) * 0.25 + Math.hypot(d(1), d(2), d(3)) * 0.1 + Math.hypot(d(4), d(5), d(6)) * 0.1;
    if (e > drift) { drift = e; worst = { kind: N.kind, on: H.tag, at: +t.toFixed(2) }; }
  }
  gaps.sort((a, b) => b.g - a.g);
  return { joints, gap, drift, worst, gaps: gaps.slice(0, 5) };
}
// a weeping willow's strands at a tier (WILLOW): how many are drawn, how many hang from wood that is not drawn (a strand
// floating in the air), the pictures they carry, and how far each swings at its top and at its tip in its own sway
export function strandCheck(recipe, quality = 'normal', seed = 1, growth = 1) {
  const sk = skeleton(recipe, seed, growth), geo = new Geo(true); geo.drawn = new Set(); geo.hung = [];
  emitAll(geo, sk, TIERS[quality] ?? quality, ANY_UV);
  let floating = 0, swingsMoreAtTop = 0; const cells = new Set();
  for (const st of geo.hung) {
    cells.add(st.cell);
    for (let P = st.ax.parent; P; P = P.parent) if (!geo.drawn.has(P)) { floating++; break; }
    const N = axisNode(sk, st.ax), top = bendAt(N, null, 0.05), tip = bendAt(N, null, 1), own = (b) => Math.hypot(b[1] - N.C[1], b[2] - N.C[2], b[3] - N.C[3], b[4] - N.C[4], b[5] - N.C[5], b[6] - N.C[6]);
    if (!(own(tip) > own(top) * 4)) swingsMoreAtTop++;
  }
  return { strands: geo.hung.length, floating, swingsMoreAtTop, cells: [...cells] };
}
export function countTriangles(sk, d) { const geo = new Geo(true); emitAll(geo, sk, d, ANY_UV); return geo.tris; }
function woodShare(sk, d) { const geo = new Geo(true); emitAll(geo, sk, d, ANY_UV); return geo.woodTris / Math.max(1, geo.tris); }

// the detail (0..1) at which the plant comes nearest to `target` triangles
function detailFor(sk, target) {
  const full = countTriangles(sk, 1), least = countTriangles(sk, 0);
  if (target >= full) return 1; if (target <= least) return 0;
  let lo = 0, hi = 1, best = 1, err = Infinity;
  for (let i = 0; i < 22; i++) {
    const mid = (lo + hi) / 2, n = countTriangles(sk, mid), e = Math.abs(n - target);
    if (e < err) { err = e; best = mid; }
    if (n > target) hi = mid; else lo = mid;
  }
  return best;
}

// ------------------------------------------------------------------ the Map tier
// The cheapest form of a plant, for a map of a hundred thousand of them: about `want` triangles, grown from the same
// recipe and the same skeleton, so it keeps its species' outline, proportions and colour. Its trunk is a plain tube of a
// few sides. A crown of leaf masses becomes a few big cards of the plant's own leaf picture, one over each part of the
// crown and lit as one round crown (they still turn to face the viewer at the rim). A conifer in tiers becomes folded
// star tiers (emitStars). Fronds become fewer, wider, unfolded fronds. A plant of stems only (a cactus) keeps its stems.
// The bar for look and cost is the textured few-triangle trees of the game's maker's other projects: RMRF's leaf-card
// tree and frond palm, and the star pine of his map pages.
const mapForm = (sk) => { const F = sk.F; return F.sprays.length > 0 || F.centres.length > 0 || F.fronds.length > 0 || F.strands.length > 0 || F.crosses.length + F.leaves.length + F.fans.length + F.faces.length + F.flowers.length === 0 || !!(sk.recipe.map && sk.recipe.map.stems); };          // (map: { stems: true }: a plant of stems, as a cactus, keeps only them)
function emitMap(geo, sk, want, uv) {
  const { recipe, ax, F, crown } = sk, leaf = recipe.leaf || {}, R = stream(hash(sk.seed, 97)), hint = recipe.map || {};
  const tubes = ax.all.filter((A) => A.rule.tube !== false && A.tag !== '_twig'), trunks = tubes.filter((A) => A.level === 0).sort((a, b) => b.rad[0] - a.rad[0]);
  const stars = F.sprays.length > 0 || !!hint.stars, cards = !stars && F.centres.length > 0, fronds = F.fronds.length > 0, bare = !!hint.stems || (!stars && !cards && !fronds && !F.strands.length);
  let reserve = 0, cardArea = 0;          // (reserve: triangles kept back for the flowers, drawn last; cardArea: of the crown's cards, to size the flowers by)
  const reach = (A) => len(sub(A.pts[A.pts.length - 1], A.pts[0])), left = () => want - geo.tris - reserve;
  const tube = (A, sides, segs) => emitTube(geo, { ...A, rule: { ...A.rule, flare: 1, roots: 0, ribs: 0, stopAt: undefined } }, sides, segs / (A.pts.length - 1), recipe);
  // wood: the trunks first; then, where nothing else is to be drawn, the limbs
  // (a trunk that forks low is one length, and its biggest limbs follow it up into the crown; a tall trunk is two lengths)
  const weep = F.strands.length > 0 && !cards, woodMax = bare ? want : want * (stars ? 0.14 : weep ? 0.56 : 0.28), tall = trunks.length > 0 && reach(trunks[0]) > recipe.height * 0.45;
  const tSides = bare ? (want >= 150 ? 6 : 4) : trunks.length <= 2 && !weep ? 4 : 3, tSegs = stars || weep ? 1 : trunks.length <= 2 && want >= 60 && (tall || bare) ? 2 : 1;
  trunks.forEach((A, i) => { if (i === 0 || geo.tris + 2 * tSides * tSegs <= woodMax) tube(A, tSides, Math.min(tSegs, A.pts.length - 1)); });
  // (a weeping willow: its trunk in one piece and as many of its great limbs as half the triangles allow, each in two
  // pieces so it keeps its arch, and its strands hung from those alone)
  const mapWood = new Set();
  let limbs = tubes.filter((q) => q.level > 0 && (bare || q.level === 1) && !(weep && q.rule.keep && q.tag !== 'limb')).sort((a, b) => b.rad[0] * reach(b) - a.rad[0] * reach(a));
  if (weep && limbs.length > 2) {          // (the limbs taken all round the tree, each the farthest round from those taken, so its curtain is all round)
    const az = (A) => { const e = A.pts[A.pts.length - 1]; return Math.atan2(e[2], e[0]); }, gap = (a, b) => Math.abs(((a - b + 3 * Math.PI) % TAU) - Math.PI);
    const out = [limbs[0]], rest = limbs.slice(1);
    while (rest.length) { let bi = 0, bd = -1; rest.forEach((q, i) => { const d = Math.min(...out.map((o) => gap(az(o), az(q)))); if (d > bd) { bd = d; bi = i; } }); out.push(rest.splice(bi, 1)[0]); }
    limbs = out;
  }
  for (const A of limbs) { const sides = bare && want >= 150 ? 4 : 3, segs = bare ? Math.min(want >= 80 ? 4 : 2, A.pts.length - 1) : weep ? Math.min(2, A.pts.length - 1) : 1; if (geo.tris + 2 * sides * segs > woodMax) break; tube(A, sides, segs); mapWood.add(A); }          // (three sides a limb at the fewest triangles, and lengths enough for its bend, so a saguaro keeps its arms and their elbows: FLORA LOD)
  const inLeaf = leafShare(recipe, F), cloud = F.centres.filter((c) => c.blossom);          // (blossom by the cardful has its own masses among the leaf masses)
  // FLOWERS IN THE MAP FORM (FLORA LOD): a few heads, the evenly spread ones first, sized so the flowers cover the same share
  // of the plant as at full detail (a rose bush was all green at the Map tier). A tree in blossom with big heads (a
  // magnolia) shows its flowering masses as cards of a painted bunch of its flowers, as blossom by the cardful does, and
  // only a few heads besides (it lost two thirds of its crown at the Map tier: those masses were left out).
  const heads = F.blooms.slice().sort((a, b) => a.order - b.order), fl0 = heads.length ? heads[0].fl : null;
  const bunch = cloud.length ? cloud[0].rule : fl0 && inLeaf < 1 ? { cells: [fl0.shape === 'ring' ? 'corymb' : 'blossom'], leaf: { a: fl0.colours.base, b: fl0.colours.tip, c: fl0.colours.centre2, mute: 0 } } : null;
  const nHeads = heads.length ? Math.min(heads.length, Math.max(2, Math.floor(want * (bunch ? 0.06 : 0.16) / 2))) : 0;
  reserve = nHeads * 2;
  let hA = 0, lA = 0, bA = 0, bunchArea = 0; for (const b of F.blooms) hA += (b.size * 1.08) * (b.long ?? b.size * 1.08); for (const c of F.cards) { if (c.blossom) bA += c.w * c.h; else if (c.ao == null && (inLeaf >= 1 || (c.phase * 7.3) % 1 <= inLeaf)) lA += c.w * c.h; } for (const c of F.crosses) if (c.brush && !c.sprout && c.order < 1.5) lA += c.w * c.h;          // (a pine's needle tufts are its leaf cards: two crossed cards show about one: FLORA CONIFERS)          // (the heads', the blossom cards' and the leaf cards' areas at full detail)
  const greenShare = !bunch ? null : cloud.length ? Math.pow(inLeaf, 0.75) : lA / Math.max(1e-6, lA + 2.5 * hA);          // (the share of a tree in blossom's masses that stay green. Blossom by the cardful: set by eye against the full tree's colours, measured (its blossom pictures are lacy and sit among the leaves, so their area says little). Big heads: a bunch picture is lacy, less than half of it flowers, so two and a half times the heads' area)
  if (stars) {          // folded star tiers, as wide as the plant's crown
    const H = recipe.height, n = left(), big = n >= 90;
    geo.noFade = true;
    const leafy = 1 - (recipe.leafDrop || 0);          // (a larch in late autumn: its star tiers go as its needles fall, FLORA CONIFERS)
    if (leafy > 0.02) emitStars(geo, { rule: { cell: 'sprigs', tiers: clamp(Math.round(n * leafy / (big ? 11 : 9)), leafy < 0.3 ? 1 : 3, 10), sides: big ? 7 : 6, sidesTop: big ? 4 : 3, droop: 1.3, droopTop: 2.3, spread: crown && crown.r ? crown.r[0] / H * 1.3 : 0.25, bare: 0.08, ...(hint.stars || {}) }, key: hash(sk.seed, 79) }, 1, uv, leaf, H);
    geo.noFade = false;
  }
  if (cards) {          // one big card over each part of the crown: the highest mass first, then each time the one farthest from those taken
    const bare = (c) => !c.blossom && inLeaf < 1 && (hash(c.key, 151) >>> 0) / 4294967296 >= (greenShare ?? Math.pow(inLeaf, 1.5));          // (^1.5: at the tiers above, the blossom lumps stand over part of the green too)          // (this mass is in flower, not in leaf)
    // (a tree in blossom: its cards go over its leaf masses, the crown's own shape, a share of them green as at every other
    // tier and the rest blossom, or left out where its flowers are big heads drawn on their own)
    const masses = cloud.length || inLeaf < 1 ? F.centres.filter((c) => !c.blossom) : F.centres, gone = bunch ? [] : masses.filter(bare);
    const cs = masses.length ? (bunch ? masses : masses.filter((c) => !bare(c))) : F.centres, M = Math.min(cs.length, Math.max(4, Math.floor(left() / 2))), pick = [], dist = new Float32Array(cs.length).fill(Infinity);
    let cur = 0; for (let i = 1; i < cs.length; i++) if (cs[i].p[1] > cs[cur].p[1]) cur = i;
    for (let k = 0; k < M; k++) { pick.push(cur); let far = cur, fd = -1; for (let i = 0; i < cs.length; i++) { const dd = len(sub(cs[i].p, cs[cur].p)); if (dd < dist[i]) dist[i] = dd; if (dist[i] > fd) { fd = dist[i]; far = i; } } cur = far; }
    const cc = crown && crown.c ? crown.c : [0, recipe.height * 0.6, 0];
    const sizeOf = (ci) => { const c = cs[ci], o0 = bunch && bare(c) ? bunch : c.rule, o = o0.type === 'brush' ? { ...o0, spray: true } : o0; let near = Infinity; for (const cj of pick) if (cj !== ci) near = Math.min(near, len(sub(cs[cj].p, c.p))); for (const g of gone) near = Math.min(near, len(sub(g.p, c.p))); return Math.min(c.r * (o.spray ? 3.8 : 4.2), Math.max(c.r * (o.spray ? 2.8 : 2.3), near * (o.spray ? 1.7 : 1.4))) * (hint.cards ?? 1); };
    // (THE CROWN KEEPS ITS FILL: the big cards together cover at least MAP_FILL of the leaf cards' area at full detail, as
    // they do for the broadleaf trees (0.36 to 0.52). The pines and the sagebrush had a sixth to a quarter, and their Map
    // form was half as broad as the tree: FLORA LOD)
    const sizes = pick.map(sizeOf), fillNow = pick.reduce((t, ci, k) => t + (bunch && bare(cs[ci]) ? 0 : sizes[k] * sizes[k] * (cs[ci].rule.aspect ?? 1)), 0), fill = lA > 0 && fillNow > 0 ? clamp(Math.sqrt(MAP_FILL * lA / fillNow), 1, 1.7) : 1;
    pick.forEach((ci, k) => {
      const c = cs[ci], o0 = bunch && bare(c) ? bunch : c.rule, o = o0.type === 'brush' ? { ...o0, spray: true, cells: o0.mapCells || o0.cells } : o0, cells = o.cells || [o.cell];          // (a needle brush: its bough picture, stood up as a pine's spray: FLORA CONIFERS)
      if (o0 === c.rule && fallen(recipe, k * 0.618034 + 0.1)) return;
      const size = sizes[k] * fill, out = norm(sub(c.p, cc)); let up, right, face; if (o0 === c.rule) cardArea += size * size * (o.aspect ?? 1); else bunchArea += size * size * (o.aspect ?? 1);
      if (o.hang || o.upright || o.spray) { up = o.spray ? norm([out[0], Math.abs(out[1]) * 0.5 + 0.5, out[2]]) : UP; right = cross(up, norm([out[0] + R.range(-0.3, 0.3), 0.01, out[2] + R.range(-0.3, 0.3)])); if (dot(right, right) < 1e-4) right = sideOf(up); right = norm(right); }
      else { face = norm(add(out, mul(unit(R), 0.3))); right = cross(norm(mad(unit(R), UP, 1.2)), face); if (dot(right, right) < 1e-4) right = [1, 0, 0]; right = norm(right); up = norm(cross(face, right)); }
      emitCard(geo, { c: o.spray ? mad(c.p, up, size * 0.2) : c.p, r: right, u: up, w: size, h: size * (o.aspect ?? 1), cell: cells[k % cells.length], clump: cc, of: c.p, col: [R.range(-1, 1), R.range(-1, 1)], cup: 0, phase: R(), leaf: o.leaf, flip: R() < 0.5, lump: true, bright: o0 === c.rule ? undefined : (recipe.flowers.bright ?? 0.62), blossom: o0 !== c.rule }, crown, 1, false, uv, leaf);
    });
    if (cloud.length && left() > 8) {          // (triangles to spare: the blossom's own lumps, spread over the crown, as at the tiers above)
      const sz0 = cloud.reduce((t, c) => t + (c.r * 2.6) ** 2, 0) / cloud.length, room = Math.max(0, Math.floor((cardArea * (1 - greenShare) / Math.max(0.05, greenShare) - bunchArea) / sz0));          // (no more blossom than keeps the green's share of the crown as at full detail: a cherry at a thousand triangles was blossom with a fifth of its green)
      const n = Math.min(cloud.length, Math.floor(left() / 2), room), o = cloud[0].rule, cells = o.cells || [o.cell];
      for (let k = 0; k < n; k++) { const c = cloud[Math.floor(k * cloud.length / n)], out = norm(sub(c.p, cc)), face = norm(add(out, mul(unit(R), 0.4))); let right = cross(norm(mad(unit(R), UP, 1.2)), face); if (dot(right, right) < 1e-4) right = [1, 0, 0]; right = norm(right); const up = norm(cross(face, right)), size = c.r * 2.6;
        emitCard(geo, { c: c.p, r: right, u: up, w: size, h: size * (o.aspect ?? 1), cell: cells[k % cells.length], clump: cc, of: c.p, col: [R.range(-1, 1), R.range(-1, 1)], cup: 0, phase: R(), leaf: o.leaf, flip: R() < 0.5, lump: true, bright: recipe.flowers.bright ?? 0.62, blossom: true }, crown, 1, false, uv, leaf); }
    }
  }
  if (F.strands.length && !cards) {          // a weeping willow (WILLOW): fewer strands, wider, the longest-reaching and the outermost first, each still hung on its wood
    const list = F.strands.filter((st) => mapWood.has(st.ax.parent)).sort((a, b) => b.ax.t - a.ax.t), K = clamp(Math.floor(left() / 2), Math.min(4, list.length), list.length), wide = Math.min(2.6, Math.max(2.2, Math.sqrt(F.strands.length / K) * 0.6));
    for (let i = 0; i < K; i++) { if (fallen(recipe, i * 0.618034)) continue; emitStrand(geo, list[i], left() - 2 >= 2 * (K - i) ? 2 : 1, wide, uv, leaf); }          // (only those on the limbs drawn, the outer ones first: the Map form draws no smaller wood)
  }
  if (fronds) {          // fewer fronds, wider, not folded
    // (those kept are spread evenly from the highest-reaching frond to the lowest, so the plant keeps its height and its skirt)
    const tipY = (f) => f.ax.pts[f.ax.pts.length - 1][1], list = F.fronds.slice().sort((a, b) => tipY(b) - tipY(a)), segs = left() / list.length >= 6 ? 3 : 2, K = clamp(Math.floor(left() / (2 * segs)), Math.min(4, list.length), list.length), wide = Math.min(2.2, Math.sqrt(list.length / K));
    geo.noFade = true;
    for (let i = 0; i < K; i++) { const f = list[K > 1 ? Math.round(i * (list.length - 1) / (K - 1)) : 0]; emitFrond(geo, { ...f, width: f.width * wide }, segs / (f.ax.pts.length - 1), false, uv, leaf); }
    geo.noFade = false;
  }
  if (nHeads) {          // the flowers, last, in what is left: as big together, against the crown's cards, as at full detail
    reserve = 0; const n = Math.min(nHeads, Math.max(2, Math.floor(left() / 2)));
    const k = !bunch && lA > 0 && cardArea > 0 ? clamp(Math.sqrt(hA / lA * cardArea / Math.max(1e-6, heads.slice(0, n).reduce((t, b) => t + (b.size * 1.08) * (b.long ?? b.size * 1.08), 0))), 1, 2.4) : inLeaf < 1 ? 1.3 : 1;
    geo.noFade = true; for (let i = 0; i < n; i++) { const b = heads[i]; if (!geo.noBend) geo.bend = headLink(sk, b); emitHead(geo, { tones }, b.fl, { ...b, size: Math.max(b.size * k, bunch ? 0 : recipe.height * 0.05) }, 0, uv); } geo.noFade = false;
  }
}

let FULL_UV = null;
export function growPlant(recipe, opts = {}) {
  const seed = opts.seed ?? 1, growth = opts.growth ?? 1, uv = opts.uv || (FULL_UV = FULL_UV || packCells().uv);
  const sk = skeleton(recipe, seed, growth, opts.bloom), full = countTriangles(sk, 1);
  let detail, asMap = null, bare = false;          // (asMap: the triangles asked of the Map tier, when the plant is drawn that way)
  if (opts.detail != null) detail = clamp(opts.detail, 0, 1);
  // (the Map form also where the dial would strip the plant nearly bare: a few hundred triangles asked of a plant whose wood
  // would take most of them, as a ponderosa at 150, which drew a trunk and a few tufts: FLORA LOD)
  else if (opts.quality === 'map' || (opts.triangles != null && (opts.triangles < countTriangles(sk, 0) * 0.85 || (bare = opts.triangles < 400 && sk.F.centres.length > 0 && !sk.F.sprays.length && mapForm(sk) && opts.triangles < countTriangles(sk, 0.08) && woodShare(sk, 0.08) > 0.6)))) {          // the Map tier, by name or because fewer triangles are asked than the plant's own least
    const want = Math.max(12, opts.triangles ?? opts.mapTriangles ?? (recipe.map && recipe.map.triangles) ?? MAP_TRIANGLES); detail = 0;
    if (mapForm(sk) && (bare || countTriangles(sk, 0) > want * 1.1)) asMap = want;          // (a small plant that is already cheaper than that stays as its own least)
  }
  else if (opts.triangles != null) detail = detailFor(sk, opts.triangles);
  else { const q = opts.quality || 'normal', named = recipe.quality && recipe.quality[q]; detail = q === 'gaming' && !named ? 1 : detailFor(sk, named ?? full * (TIERS[q] ?? TIERS.normal));
    if (recipe.flowers && !named && q !== 'gaming') detail = Math.min(detail, q === 'potato' ? 0.2 : 0.5); }          // (below the top tier a flowering plant's heads are cards, never modelled petal by petal: the dial stops short of that)
  const geo = new Geo(false); geo.S = sk.size; geo.sk = sk;
  if (asMap) emitMap(geo, sk, asMap, uv); else emitAll(geo, sk, detail, uv);
  // ---- no two copies one colour: by its seed a plant is a little darker or lighter, and a little warmer or greyer. Its
  // wood (bark, old leaf bases) and its leaves and flowers each draw their own, so a stand of one kind is never one colour.
  // Seed 1, the one every lab, rig and stand grows when none is asked, is the plant in its own measured colours; the other
  // seeds vary round it. (FLORA GROW: seed 1 drew the palest, greyest copy there is, 1.35 times as light, and every stand
  // and field drew all its copies from it, so woods looked washed out and cream against the photographs.)
  const cv = (opts.vary ?? 1) * (recipe.colourVary ?? COLOUR_VARY) * (seed === 1 ? 0 : 1);
  if (cv > 0) {
    const Rc = stream(hash(seed, 211)), draw = (m) => ({ k: 1 + cv * m * Rc.range(-1, 1), w: cv * 0.35 * Rc.range(-1, 1), g: cv * 0.8 * Rc() * Rc() }), leafS = draw(1), barkS = draw(1.3);          // (bark differs more from tree to tree than leaves do)
    for (let i = 0; i < geo.n; i++) { const s = geo.w[i * 4 + 3] >= 200 ? barkS : leafS, o = i * 4; for (const arr of [geo.a, geo.b, geo.c]) { const pale = 1 - smooth(150, 225, Math.min(arr[o], arr[o + 1], arr[o + 2])), ch = [arr[o] * (1 + s.w * pale), arr[o + 1], arr[o + 2] * (1 - s.w * pale)], lum = 0.3 * ch[0] + 0.59 * ch[1] + 0.11 * ch[2]; for (let q = 0; q < 3; q++) arr[o + q] = clamp(Math.round((ch[q] + (lum - ch[q]) * s.g) * s.k), 0, 255); } }
  }
  // ---- DUSTY (FLORA MAKER): a recipe's `dust` 0 (lush) .. 1 (dusty) greys and pales its green parts as sun and dust do
  // (leaves, needles, fronds, tufts, a flower's sepals; never its flowers, fruit or wood): the same sum as a copy's own
  // dustiness in the shader (DUST_GLSL), baked into the corners' colours here
  const dust = clamp(recipe.dust ?? 0, 0, 1);
  if (dust > 0) for (let i = 0; i < geo.n; i++) { if (geo.w[i * 4 + 3] >= 200 || geo.w[i * 4] >= 32) continue; const o = i * 4; for (const arr of [geo.a, geo.b, geo.c]) { const d = dustBytes([arr[o], arr[o + 1], arr[o + 2]], dust); arr[o] = d[0]; arr[o + 1] = d[1]; arr[o + 2] = d[2]; } }
  // ---- bounds; the wind's chain (each corner's lean and sway, bendA, bendB) and each leaf's flutter (wind[1])
  const n = geo.n, pos = geo.pos; let H = 0.001, rad = 0.001, yMin = 0;
  for (let i = 0; i < n; i++) { H = Math.max(H, pos[i * 3 + 1]); yMin = Math.min(yMin, pos[i * 3 + 1]); rad = Math.max(rad, Math.hypot(pos[i * 3], pos[i * 3 + 2])); }
  const flutterK = recipe.wind?.flutter ?? 1, beat = recipe.wind?.beat ?? swayBeat(H),          // (a recipe's own beat: a weeping willow's strands swing as long pendulums, about once in five seconds, WILLOW)
    leafGlow = clamp(recipe.glow?.leaves ?? 0, 0, 1);
  const bendA = new Float32Array(n * 4), bendB = new Float32Array(n * 4), bw = geo.bw;
  for (let i = 0; i < n; i++) {
    if (leafGlow > 0 && geo.w[i * 4] === 0 && geo.w[i * 4 + 3] < 200) geo.w[i * 4] = Math.round(leafGlow * 31);          // (a recipe's `glow.leaves`: its leaves glow (most along their veins: the shader))
    geo.w[i * 4 + 1] = clamp(geo.w[i * 4 + 1] * flutterK * 0.5, 0, 255);
    bendA[i * 4] = bw[i * 7 + 1]; bendA[i * 4 + 1] = bw[i * 7 + 2]; bendA[i * 4 + 2] = bw[i * 7 + 3]; bendA[i * 4 + 3] = bw[i * 7];
    bendB[i * 4] = bw[i * 7 + 4]; bendB[i * 4 + 1] = bw[i * 7 + 5]; bendB[i * 4 + 2] = bw[i * 7 + 6]; bendB[i * 4 + 3] = beat;
  }
  // ---- FLOATING (FLORA NEW 1): a plant on the water (a water lily's pads and flowers) does not lean in the wind; it only
  // bobs on the ripples, a few millimetres up and down, a ripple rolling across it, so each pad rocks a little and a
  // flower rides on its pad (`float: { bob (metres per unit of the stems' own sway; 0.25 is about a centimetre in a
  // breeze), wave (metres from one ripple to the next) }`)
  if (recipe.float) {
    const b = recipe.float.bob ?? 0.25, kx = TAU / (recipe.float.wave ?? 1.4);
    for (let i = 0; i < n; i++) { const ph = (pos[i * 3] * 0.8 + pos[i * 3 + 2] * 0.6) * kx; bendA[i * 4] = 0; bendA[i * 4 + 1] = b * Math.cos(ph); bendA[i * 4 + 2] = 0; bendA[i * 4 + 3] = 0; bendB[i * 4] = 0; bendB[i * 4 + 1] = b * Math.sin(ph); bendB[i * 4 + 2] = 0; bendB[i * 4 + 3] = Math.min(beat, 1.3); geo.w[i * 4 + 1] = 0; }
  }
  // ---- light by the sky each corner sees (fronds, single leaves, tufts, and all the wood)
  const L = { lump: 0.3, mix: 0.5, dark: 0.85, tip: 0.5, woodDark: 0.8, ...(recipe.light || {}) };
  let needs = false; for (let i = 0; i < n && !needs; i++) needs = geo.mode[i] > 0;
  if (needs && opts.light !== false) {
    // (the sky each part sees is worked out from the plant at FULL detail, whatever is drawn: a thinned plant has fewer
    // leaves in the way, and lit by those alone it came out lighter at every step down, a balsamroot by a fifth: FLORA LOD)
    let src = geo; if (asMap || detail < 1) { src = new Geo(false); src.S = sk.size; src.sk = sk; src.noBend = true; emitAll(src, sk, 1, uv); }
    const pts = []; for (let i = 0; i < src.n; i++) if (src.mode[i] !== 2) pts.push(src.pos[i * 3], src.pos[i * 3 + 1], src.pos[i * 3 + 2]);
    if (pts.length >= 9) {
      const field = skyField(pts, Math.max(0.05, L.lump * Math.max(rad, H * 0.5)));
      const out = [0, 0, 0, 0];
      for (let i = 0; i < n; i++) {
        const m = geo.mode[i]; if (!m) continue;
        field.sample(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], out);
        const shut = 1 - smooth(0.02, 0.85, out[0]);
        if (m === 2) { geo.a[i * 4 + 3] = Math.min(geo.a[i * 4 + 3], (1 - L.dark * L.woodDark * shut) * 255); continue; }
        if (m === 3) { geo.a[i * 4 + 3] *= 1 - (L.cardDark ?? 0.5) * shut; continue; }          // (a crown card keeps its own normal and takes the darkness of the sky it cannot see)
        let nx = geo.nor[i * 3], ny = geo.nor[i * 3 + 1], nz = geo.nor[i * 3 + 2];
        if (nx * out[1] + ny * out[2] + nz * out[3] < 0) { nx = -nx; ny = -ny; nz = -nz; }
        const v = norm([lerp(nx, out[1], L.mix), lerp(ny, out[2], L.mix), lerp(nz, out[3], L.mix)]);
        geo.nor[i * 3] = v[0]; geo.nor[i * 3 + 1] = v[1]; geo.nor[i * 3 + 2] = v[2];
        geo.a[i * 4 + 3] = geo.a[i * 4 + 3] * (1 - L.dark * shut);
        geo.b[i * 4 + 3] = smooth(0.35, 0.9, out[0]) * 255 * (m === 4 ? geo.th[i] : 1);
      }
    }
  }
  const nor = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) nor[i] = Math.round(clamp(geo.nor[i], -1, 1) * 127);
  const S = sk.size, cr = sk.crown;
  return {
    position: new Float32Array(pos), normal: nor, uv: new Float32Array(geo.uv), card: new Float32Array(geo.cc), face: new Int8Array(geo.cf.map((v) => Math.round(clamp(v, -1, 1) * 127))), colA: new Uint8Array(geo.a), colB: new Uint8Array(geo.b), colC: new Uint8Array(geo.c), wind: new Uint8Array(geo.w), bendA, bendB,
    index: n > 65535 ? new Uint32Array(geo.idx) : new Uint16Array(geo.idx), triangles: geo.tris, vertices: n, height: H, radius: rad, floor: yMin,
    crown: { c: mul(cr.c, S), r: mul(cr.r, S) }, detail, growth, seed, size: S,
    stats: { full, parts: geo.parts, wood: geo.woodTris, leaf: geo.tris - geo.woodTris, cards: sk.F.cards.length, axes: sk.ax.all.length },
  };
}

// A recipe checked before it is grown: what is missing or misspelt, in plain words (an empty list: it is fine).
export function checkRecipe(recipe, cells = packCells().uv) {
  const bad = [], tags = new Set();
  if (!recipe || typeof recipe !== 'object') return ['The recipe is not an object.'];
  if (!recipe.id) bad.push('It has no id.');
  if (!(recipe.height > 0)) bad.push('It has no height (metres, full grown).');
  if (!Array.isArray(recipe.axes) && !Array.isArray(recipe.foliage)) bad.push('It has neither axes (stems) nor foliage.');
  for (const [i, a] of (recipe.axes || []).entries()) {
    if (!a.tag) bad.push('Axis ' + (i + 1) + ' has no tag (a name for what grows on it).');
    if (a.on && !tags.has(a.on)) bad.push('Axis "' + a.tag + '" grows on "' + a.on + '", which is not an earlier axis.');
    const bark = (a.wood && a.wood.bark) || (recipe.wood && recipe.wood.bark);
    if (a.tube !== false) { if (!bark) bad.push('Axis "' + a.tag + '" has no bark.'); else try { barkIndex(bark); } catch (e) { bad.push(e.message + '.'); } }
    tags.add(a.tag);
  }
  const TYPES = ['clumps', 'heart', 'tiers', 'brush', 'frond', 'leaves', 'fans', 'cross', 'face', 'flower', 'stars', 'blobs', 'cones', 'armour', 'pads', 'strands'];
  for (const [i, f] of (recipe.foliage || []).entries()) {
    if (!TYPES.includes(f.type)) { bad.push('Foliage ' + (i + 1) + ' has an unknown type "' + f.type + '".'); continue; }
    const used = [...(f.cells || []), f.cell, f.coreCell, f.back && f.back.cell, f.type === 'clumps' && f.backing !== false ? f.backCell || 'dense' : null, f.type === 'flower' ? f.petalCell || 'cone' : null, f.type === 'flower' ? f.discCell || 'head' : null].filter(Boolean);
    for (const c of used) if (!cells[c]) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') uses a leaf picture "' + c + '" that does not exist.');
    const ons = f.type === 'clumps' || f.type === 'brush' || f.type === 'blobs' ? (f.on || []).map((o) => o.tag) : f.on ? [].concat(f.on) : [];
    for (const t of ons) if (!tags.has(t)) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') grows on "' + t + '", which is not an axis.');
    if ((f.type === 'heart' || f.type === 'tiers') && !recipe.crown) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') needs the recipe to give a crown.');
  }
  return bad;
}
// the leaf pictures a recipe uses (so a page can pack an atlas of only what it needs)
export function cellsOf(recipe) {
  const out = new Set();
  for (const f of recipe.foliage || []) for (const c of [...(f.cells || []), ...(f.mapCells || []), f.cell, f.young, f.collarCell, f.coreCell, f.back && f.back.cell, f.type === 'clumps' && f.backing !== false ? f.backCell || 'dense' : null, f.type === 'flower' ? f.petalCell || 'cone' : null, f.type === 'flower' ? f.discCell || 'head' : null]) if (c) out.add(c);
  if ((recipe.foliage || []).some((f) => f.type === 'tiers') || (recipe.map && recipe.map.stars)) out.add('sprigs');
  const sp = sproutOf(recipe); if (sp) out.add(sp.cell || 'sprouts'); if (sp && sp.cell) { out.add('pine'); out.add('shoots'); } if (seedLeafy(recipe)) out.add('sprouts');
  if ((recipe.foliage || []).some((f) => f.type === 'cross' && !f.on && (f.cells || []).some((c) => GRASS_CELLS.has(c)))) out.add('shoots');          // (a young grass's own green blades)          // (a woody seedling's first leaves)
  if (recipe.flowers) for (const c of FLOWER_CELLS) out.add(c);
  if (recipe.flowers && recipe.flowers.fruit && recipe.flowers.fruit.cell) out.add(recipe.flowers.fruit.cell);          // (a fruit's own picture: FLORA CONIFERS)          // (the flower socket's pictures)          // (the Map tier of a conifer in tiers)
  return [...out];
}
