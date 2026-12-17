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
import { hash, stream } from './rng.js?v=46';
import { BARK_SPAN, BARK_TALL, BARK_BOLD, BARK_BOLD_GIRTH, BARK_STAGGER, BARK_WRAP_U, BARKS, barkIndex, packCells, SPROUT_SHAPES, HEADS3, HEADS4, HEADS5, HEADS6, HEADS7 } from './cells.js?v=50';
import { skyField } from './light.js?v=46';
import { flowerOf, carry, emitHead, headDir, FLOWER_CELLS, SHADE } from './flower.js?v=49';
import { nearest as supNearest, onto as supOnto } from './support.js?v=46';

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
// a fruit's colour as it ripens, green to ripe, through a fruit's own `mid` colour when it has one (a tomato goes green, orange,
// red: mixed straight, green and red make brown) (FLORA CROPS)
const ripen = (green, mid, ripe, t) => (mid ? (t < 0.5 ? mixH(green, mid, t * 2) : mixH(mid, ripe, t * 2 - 1)) : mixH(green, ripe, t));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const TAU = Math.PI * 2, GOLDEN = 2.39996323;
const unit = (R) => { const z = R.range(-1, 1), a = R.range(0, TAU), r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
const rng = (v, R) => (Array.isArray(v) ? R.range(v[0], v[1]) : v);
const fadeLeaf = (L, y) => { const [a, b] = fadeAt(L.fade, y); return { ...L, a, b }; };          // (a card's colours at its height, where its leaf fades up the plant: CHOLLA)
// a side vector square to `d`, level where it can be
const sideOf = (d) => { let s = cross(UP, d); if (len(s) < 1e-3) s = cross([1, 0, 0], d); return norm(s); };

// '#rrggbb' or [r, g, b] bytes -> bytes (the colours are kept as the screen shows them and turned to light in the shader)
export function rgb(c) {
  if (Array.isArray(c)) return c;
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// A FADE UP THE PLANT (CHOLLA): `fade: [[height, a, b], ...]` on a recipe's wood or leaf, its colours at a height, mixed
// softly from stop to stop, so a colour can pass through others on the way (a cholla's dark foot, through rusty brown, to
// its pale joints) with no band where one meets the next; the wood's and the joint cards' alike, so neither shows a join
export function fadeAt(stops, y) {
  if (y <= stops[0][0]) return [rgb(stops[0][1]), rgb(stops[0][2])];
  for (let i = 1; i < stops.length; i++) if (y <= stops[i][0]) { const [y0, a0, b0] = stops[i - 1], [y1, a1, b1] = stops[i], t = (y - y0) / (y1 - y0), k = t * t * (3 - 2 * t); return [mix3(rgb(a0), rgb(a1), k), mix3(rgb(b0), rgb(b1), k)]; }
  const L = stops[stops.length - 1]; return [rgb(L[1]), rgb(L[2])];
}
const fadeY = (y, k) => y / k + (1 - k) * 0.35;          // (a young plant's fade starts part way up, so its foot is only a little darker: young chollas are pale)
const fadeK = (sk) => (sk && sk.recipe.wood && sk.recipe.wood.blendGrows && sk.size ? Math.min(1, sk.size) : 1);          // (blendGrows: at the same share of a young plant's height)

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

// ------------------------------------------------------------------ FANTASY (FLORA FANTASY 1): what a part can do that no
// real plant's needed, each asked for in a recipe's `fx` and costing nothing to a plant that does not ask:
//   fx.glow:  [{ on: axis tag(s), what: 'wood' | 'frond' | 'dome' | 'leaves' | 'leaf' | 'cross' | 'head' (or a list; none:
//             any), amount 0..1, tips (more toward the part's tip: amount at its foot, amount + tips at its tip), tipPow,
//             pulse (true: it swells and fades slowly, each copy and each part on its own beat) }]
//   fx.pulse: { beat (seconds from one swell to the next), depth (0 steady .. 1 out between swells) }
//   fx.visit: { how: 'shy' | 'look' | 'reach', near (metres: a visitor closer than this is noticed), on (tags that answer;
//             none: all), ...how's own numbers (flora.js FX_DEFAULTS) }: the game hands flora.setVisitors() a few points
//   fx.hover: [{ on: tag(s), what, thread (a stalk to its parent: it follows the part more toward its tip), free (no stalk:
//             it drifts further) }], fx.float: { bob, drift, wind, beat }: parts that hover over their base; each leaves a
//             soft shadow on the ground under it that follows it (`shadow`: its darkness)
//   fx.writhe: { amount, beat }: every stem sways slowly of its own in still air, each on its own beat
//   fx.close:  { angle, hinge }: a flower's petals fold up over its middle at night (flora.setNight)
// Each corner carries a code of what it does, packed above its part-and-glow byte (flora.js reads it; a plant with no
// `fx` has no code and is drawn by the library's own shader, unchanged).
// (FLORA ANSWERS: a fifth part beside flower.js PART's, a cap's top, which a copy's look colours: look.cap, flora.js)
export const PART_CAP = 5;
export const FX = { pulse: 1, phase: 2, hover: 64, free: 1024, look: 2048, close: 4096, disc: 8192, visit: 16384, under: 32768 };
// FLORA FANTASY 2: a second code a corner, for what the first had no room for (flora.js packs it beside a leaf's flutter):
//   fx.glass: [{ on, what }]: the part is GLASSY: its flat facets each flash as the sun or the viewer moves, a little of
//             what is behind shows through it, tinted, more where it is thin, and a hard glint comes now and then
//             (fx.glassLook: { sharp, flash, twinkle, clear }); by night it catches the moon faintly
//   fx.skin:  [{ on, what }]: the part is a thin SKIN the sun shows through from behind (an umbrella's, a cap's rim)
//   liquid:   the still liquid in a vessel (a 'vessels' rule's `liquid`): it shines as glass does, with a slow ripple
// what: as for glow, and 'crystal' (a 'crystals' rule's faceted leaves), 'vessel', 'inside', 'lid' (a 'vessels' rule's
// outer wall with its rim, its inner wall, its lid), 'gills' (the underside of a dome with an `underside`)
export const FX2 = { glass: 1, skin: 2, liquid: 4 };
// does a recipe need the fantasy shader's second code (FLORA FANTASY 2)? Only these recipes get its lines (flora.js)
export const fxTwo = (recipe) => !!(recipe && recipe.fx && ((recipe.fx.glass && recipe.fx.glass.length) || (recipe.fx.skin && recipe.fx.skin.length) || (recipe.foliage || []).some((f) => f.type === 'vessels' && f.liquid)));
const fxHas = (r, kind, A) => (!r.what || [].concat(r.what).includes(kind)) && (!r.on || (!!A && [].concat(r.on).includes(A.tag)));
// set the corners about to be made: their glow (where an fx glow asks) and their code; `t` how far along the part (0 its
// foot, 1 its tip), `key` its own number (else its axis's), for its beat. Returns what to put back after (fxEnd).
function fxMark(geo, kind, A, t = 1, key) {
  const fx = geo.fxR; if (!fx) return null;          // (counting too: a shadow card is counted)
  const back = geo.fxBack || (geo.fxBack = { glow: geo.glow }); let code = 0;
  for (const r of fx.glow || []) if (fxHas(r, kind, A)) { geo.glow = clamp((r.amount ?? 0.6) + (r.tips ?? 0) * Math.pow(clamp(t, 0, 1), r.tipPow ?? 2), 0, 1); if (r.pulse) code |= FX.pulse; if (r.under) code |= FX.under; }
  for (const r of fx.hover || []) if (fxHas(r, kind, A)) { const w = r.thread && kind === 'wood' ? Math.pow(clamp(t, 0, 1), r.bend ?? 1) : 1; code |= Math.round(w * 15) * FX.hover; if (r.free) code |= FX.free; }
  const v = fx.visit; if (v) { if (v.how === 'look') { if (kind === 'head') code |= FX.look; } else if (fxHas(v, kind, A)) code |= FX.visit; }
  let code2 = 0; for (const r of fx.glass || []) if (fxHas(r, kind, A)) code2 |= FX2.glass; for (const r of fx.skin || []) if (fxHas(r, kind, A)) code2 |= FX2.skin; geo.fx2 = code2;          // (FLORA FANTASY 2)
  const k = fx.pulse && fx.pulse.together ? 0 : A && (code & (FX.hover * 15)) ? A.id : key ?? (A ? A.id : 0); code |= Math.floor(          // (pulse.together: the whole plant swells as one, each copy on its own beat)
              // (a floating part keeps its stem's beat, so all on one stem float as one)
    (((k * 0.6180339887) % 1) + 1) % 1 * 32) * FX.phase;
  geo.fx = code; return back;
}
function fxEnd(geo) { if (!geo.fxBack) return; geo.glow = geo.fxBack.glow; geo.fxBack = null; geo.fx = 0; geo.fx2 = 0; }
// a hovering part's soft shadow: a small round card flat on the ground under it (its corners' card point is the part's
// middle, so the shader lays it where the sun throws the part's shadow and moves it as the part moves)
function fxDisc(geo, centre, r, A, key) {
  const fx = geo.fxR; if (!fx || !(geo.fx & (FX.hover * 15))) return;
  const code = geo.fx, code2 = geo.fx2, was = [geo.card, geo.face, geo.bend], dark = fx.float?.shadow ?? 0.45, rr = r * (fx.float?.shadowSize ?? 1.6), y = 0.004 / (geo.S || 1), ids = [];
  geo.fx = (code & ~(FX.pulse | FX.look | FX.visit | FX.close | FX.under)) | FX.disc; geo.fx2 = 0; geo.card = centre; geo.face = [0, 0, 0]; geo.bend = null;
  const glow = geo.glow; geo.glow = dark;          // (the disc's darkness rides in its glow, which it has no other use for)
  for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(geo.vert([centre[0] + cx * rr, y, centre[2] + cz * rr], UP, (cx + 1) / 2, (cz + 1) / 2, [0, 0, 0], [0, 0, 0], [0, 0, 0], 1, 0, 0, 0, 0, 0, 0));
  geo.tri(ids[0], ids[2], ids[1]); geo.tri(ids[0], ids[3], ids[2]);
  geo.fx = code; geo.fx2 = code2; geo.glow = glow; [geo.card, geo.face, geo.bend] = was;
}

// ------------------------------------------------------------------ the mesh being filled (or only counted)
class Geo {
  constructor(counting) {
    this.counting = counting; this.n = 0; this.tris = 0; this.woodTris = 0; this.S = 1; this.parts = {}; this.at = 0;
    if (!counting) { this.pos = []; this.nor = []; this.uv = []; this.a = []; this.b = []; this.c = []; this.w = []; this.idx = []; this.mode = []; this.cc = []; this.cf = []; this.bw = []; this.th = []; this.fxs = []; this.fx2s = []; }
    this.fx = 0; this.fx2 = 0; this.fxPivot = null; this.fxAxis = null; this.fxClose = false;          // (FLORA FANTASY 1: what the corners now made do beyond a real plant (FX below); a head that turns: its foot and the way it faces)
    this.tag = 0; this.glow = 0; this.through = null;          // (FLORA MAKER: what the corners now made are, for a tint (flower.js PART), how much they glow, and a flower head's own light-through)
    this.bend = null; this.bendS = null;          // (the wind's chain: the link the corners now made hang from, and how far along it they are, if not by distance)
    this.wood = new Map(); this.joins = null;          // (FLORA JOINS: each stem as it is drawn, its rings and where along it they are; and, when checking, every part with the wood it grows from)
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
    const pv = this.fxPivot; if (pv) { this.cc.push(pv[0] * S, pv[1] * S, pv[2] * S); this.cf.push(this.fxAxis[0] * 0.48, this.fxAxis[1] * 0.48, this.fxAxis[2] * 0.48); } else {          // (a head that turns to a visitor turns about its foot, the way it faces kept short so it never swings to the viewer: FLORA FANTASY 1)
    const cd = this.card; if (cd) { this.cc.push(cd[0] * S, cd[1] * S, cd[2] * S); this.cf.push(this.face[0], this.face[1], this.face[2]); } else { this.cc.push(p[0] * S, p[1] * S, p[2] * S); this.cf.push(0, 0, 0); } }
    this.a.push(A[0], A[1], A[2], ao * 255); this.b.push(B[0], B[1], B[2], outer * 255); this.c.push(C[0], C[1], C[2], root * 255);
    this.w.push(this.tag * 32 + Math.round(clamp(this.glow, 0, 1) * 31), flutter * 255, phase * 255, bark ? 255 : this.noFade ? 128 : 0); this.mode.push(mode); this.th.push(thr); this.fxs.push(this.fx | (this.fxClose && (this.tag === 1 || this.tag === 2 || this.tag === 4) ? FX.close : 0)); this.fx2s.push(this.fx2);          // (the first: the part (flower.js PART) times 32, and its glow 0..31)          // (128: a card that keeps its edge-on parts: a frond, a single leaf)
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
// (sagPow: a HOOK, the bend gathered toward the tip: the stalk turns over, by `sag` radians in all, toward the way it leans
// (a stalk standing straight up, its own way at random), each piece by the share of the hook its stretch of f^sagPow
// gives, so it is straight below and arches over near its top: a bluebell's, a bleeding heart's spray: FLORA FLOWERS 2 FIX)
function limb(R, start, dir, length, r0, r1, { segs = 4, pull = UP, strength = 0.18, wander = 0.14, bulge = 0, sag = 0, elbow = 0, sagPow = 0 }) {
  const pts = [start.slice()], rad = [r0];
  let d = norm(dir), p = start.slice(), hk = null;
  if (sagPow) { let h = [d[0], 0, d[2]]; if (Math.hypot(h[0], h[2]) < 0.05) { const az = R() * TAU; h = [Math.cos(az), 0, Math.sin(az)]; } hk = norm(cross(UP, norm(h))); }
  for (let i = 1; i <= segs; i++) {
    const f = i / segs, turn = elbow ? (f <= elbow ? 0.2 : 2.4) : 1;          // (an elbow: nearly level at first, then round and up, as a saguaro's arm)
    d = norm(add(add(d, mul(pull, strength * turn)), add(mul(unit(R), wander), [0, hk ? 0 : -sag * f, 0])));
    if (hk) d = norm(about(hk, d, sag * (Math.pow(f, sagPow) - Math.pow((i - 1) / segs, sagPow))));
    p = mad(p, d, length / segs);
    pts.push(p.slice()); rad.push((r0 + (r1 - r0) * f) * (1 + bulge * Math.sin(Math.PI * Math.min(1, f * 1.05))));
  }
  return { pts, rad };
}

// ------------------------------------------------------------------ on a support (FLORA VINES)
// where a vine's k-th of n stems from the ground starts: spread along a wall's foot, or round a post's or trunk's foot on
// the vine's side (`arc`: how far round, radians each way; `footSpread`: metres each way along a wall)
function footOn(SUP, k, n, R, rule) {
  const F = SUP.feet[k % SUP.feet.length], f = n > 1 ? (k + 0.5) / n * 2 - 1 : 0, j = R.range(-0.4, 0.4) / Math.max(1, n);
  if (F.round) { const a0 = Math.atan2(F.n[2], F.n[0]), a = a0 + (f + j) * (rule.arc ?? 1.1); return [F.round.c[0] + Math.cos(a) * F.round.r, 0, F.round.c[2] + Math.sin(a) * F.round.r]; }
  const sp = F.spread || [0, 0]; return [F.p[0] + (f + j) * (rule.footSpread ?? sp[0]), F.p[1], F.p[2] + (f + j) * sp[1]];
}
const guideFor = (SUP, rule, k) => { const G = SUP.guides[rule.guide]; if (!G || !G.length) throw new Error('Flora: a ' + SUP.kind + ' has no "' + rule.guide + '" line to grow along'); return G[(k * (rule.guideStep ?? 1) + (rule.guideFrom ?? 0)) % G.length]; };          // (guideStep: every second line, a wisteria's limbs along every other rafter: FLORA VINES FIX)
// a stem along a guide line: from where it starts on it (the nearest point to `from`, or its start), `length` along it;
// `twine` { r, turns (a metre), phase }: wound round the line, `r` out from it (round a post or a wire: its radius and the
// stem's own; several stems a phase apart make a rope); `wander` metres of slow sway off the line; on a face, laid back onto
// it (`cling`). Each stem keeps which points of the line are held (`held`, a rope over a limb) as shares of its own length.
function followGuide(R, G, from, length, r0, r1, rule, k, n, SUP) {
  const gp = G.pts, cum = [0]; for (let i = 1; i < gp.length; i++) cum.push(cum[i - 1] + len(sub(gp[i], gp[i - 1])));
  const total = cum[cum.length - 1], at = (s) => { s = clamp(s, 0, total); let i = 0; while (i < gp.length - 2 && cum[i + 1] < s) i++; const f = (s - cum[i]) / ((cum[i + 1] - cum[i]) || 1); return [lerp3(gp[i], gp[i + 1], clamp(f, 0, 1)), norm(sub(gp[i + 1], gp[i]))]; };
  let s0 = 0; if (from) { let bd = Infinity; for (let i = 0; i + 1 < gp.length; i++) { const ab = sub(gp[i + 1], gp[i]), f = clamp(dot(sub(from, gp[i]), ab) / (dot(ab, ab) || 1), 0, 1), d = len(sub(from, mad(gp[i], ab, f))); if (d < bd) { bd = d; s0 = cum[i] + f * (cum[i + 1] - cum[i]); } } }
  const segs = rule.segs ?? 8, L = Math.max(1e-3, Math.min(length, total - s0)), tw = rule.twine || {}, ph = (tw.phase ?? 0) + (k / Math.max(1, n)) * TAU + R.range(-0.4, 0.4) * (tw.jitter ?? 1), turns = tw.turns ?? 0, wd = rule.wander ?? 0;
  const wf = [R.range(1.2, 2.6), R.range(1.2, 2.6), R.range(0, TAU), R.range(0, TAU)], pts = [], rad = [];
  const ss = []; for (let i = 0; i <= segs; i++) ss.push(s0 + L * i / segs);
  if (G.held && rule.corners !== false) for (let j = 1; j + 1 < gp.length; j++) if ((G.rings !== 'held' || G.held.some((h) => Math.abs(h - j) <= 2) || (G.ringAt && G.ringAt.includes(j))) && cum[j] > s0 + 0.02 && cum[j] < s0 + L - 0.02 && !ss.some((v) => Math.abs(v - cum[j]) < 0.04)) ss.push(cum[j]);          // (round a limb: a ring at each corner of the line too, so the rope keeps its way over it; `rings: 'held'`, only at its corners round a limb; a rule's `corners: false`, none: FLORA VINES FIX)
  ss.sort((p, q) => p - q);
  for (let i = 0; i < ss.length; i++) {
    const s = ss[i], [c, d] = at(s), r = lerp(r0, r1, (s - s0) / L), u = sideOf(d), v = cross(d, u), ring = G.r > 0 ? G.r + r : (tw.r ?? 0), a = ph + TAU * turns * (s - s0), fade = from && i === 0 ? 0 : Math.min(1, (s - s0) / 0.25 + (from ? 0 : 1));
    let q = add(c, add(mul(u, Math.cos(a) * ring), mul(v, Math.sin(a) * ring)));
    if (wd && !(G.r > 0)) q = add(q, mul(add(mul(u, Math.sin(s * wf[0] + wf[2])), mul(v, Math.sin(s * wf[1] + wf[3]) * 0.5)), wd * fade));
    if (i === 0 && from) q = from.slice();
    else if (rule.cling && !(G.r > 0)) q = supOnto(SUP, q, r).p;
    pts.push(q); rad.push(r);
  }
  const held = (G.held || []).map((j) => (cum[j] - s0) / L).filter((u) => u > 0.02 && u < 0.98);
  return { pts, rad, held: from ? held : [0, ...held] };
}
// a stem creeping over the support: each step as a limb's, then laid back onto the surface its own radius out, so it bends
// round a post, up a wall and over its top (pull 'out': away from the middle, as stems sprawl over a heap)
function creep(R, start, dir, length, r0, r1, o, rule, SUP, fromParent) {
  const o0 = supOnto(SUP, start, r0); let p = fromParent ? start.slice() : o0.p,          // (a side shoot starts on its parent stem, where it grows from)
  d = norm(dir), nPrev = o0.n; const pts = [p], rad = [r0], step = length / o.segs;
  for (let i = 1; i <= o.segs; i++) {
    const f = i / o.segs, r = lerp(r0, r1, f), pull = rule.pull === 'out' ? norm([p[0] + 1e-4, 0, p[2]]) : o.pull;
    d = norm(add(add(d, mul(pull, o.strength)), mul(unit(R), o.wander)));
    let o2 = supOnto(SUP, mad(p, d, step), r);
    if (supNearest(SUP, lerp3(p, o2.p, 0.5), true).d < -r) { const dt = sub(d, mul(o2.n, dot(d, o2.n))); if (len(dt) > 1e-4) o2 = supOnto(SUP, mad(p, norm(dt), step), r); }          // (a step that went into a thin wall came out on its far face: taken along the face instead)
    const q = o2.p, m = sub(q, p), l = len(m);
    if (rule.stayOn !== false && SUP.kind !== 'heap' && i > 1 && nPrev && dot(nPrev, o2.n) < 0.62) break;          // (on a heap there is no edge: it sprawls on over the ground)          // (an edge: the wall's top, a fork: it stops there rather than cut the corner)
    nPrev = o2.n;
    if (l > 1e-6) d = norm(m);
    p = q; pts.push(p); rad.push(r);
  }
  if (pts.length < 2) { pts.push(mad(p, d, step * 0.3)); rad.push(r1); }
  return { pts, rad };
}
// does a stem pass through the support's drawn parts (deeper than half its own thickness)?
function cutsSupport(SUP, pts, rad) {
  for (let i = 0; i < pts.length; i++) { const h = supNearest(SUP, pts[i], true); if (h.d < -0.5 * rad[i]) return true; if (i + 1 < pts.length) { const m = lerp3(pts[i], pts[i + 1], 0.5), hm = supNearest(SUP, m, true); if (hm.d < -0.5 * (rad[i] + rad[i + 1]) * 0.5) return true; } }
  return false;
}
function dodge(SUP, L, P, t) {
  if (!cutsSupport(SUP, L.pts, L.rad)) return { L, t };
  for (const dt of [0.03, -0.03, 0.06, -0.06, 0.1, -0.1, 0.15, -0.15]) {
    const t2 = clamp(t + dt, 0, 1), mv = sub(pointOn(P, t2), pointOn(P, t)), pts = L.pts.map((p) => add(p, mv));
    if (!cutsSupport(SUP, pts, L.rad)) return { L: { ...L, pts }, t: t2 };
  }
  return null;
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
    const u = s != null ? clamp(s, 0, 1.4) : clamp(len(sub(q, N.p)) / N.len, 0, 1.4), f = N.held ? N.len * heldSwing(N.held, u) : N.len * Math.pow(u, N.pow), C = N.C, o = N.amp * f, a = N.a - N.lag * u, oc = o * Math.cos(a), os = o * Math.sin(a), d = N.d;
    return [C[0] + N.k * f, C[1] + d[0] * oc, C[2] + d[1] * oc, C[3] + d[2] * oc, C[4] + d[0] * os, C[5] + d[1] * os, C[6] + d[2] * os];
  }
  const u = s != null ? clamp(s, 0, 1.4) : clamp(len(sub(q, N.p)) / N.len, 0, 1.4), f = N.len * u * u, C = N.C, o = N.amp * f, oc = o * N.c, os = o * N.s, d = N.d;
  return [C[0] + N.k * f, C[1] + d[0] * oc, C[2] + d[1] * oc, C[3] + d[2] * oc, C[4] + d[0] * os, C[5] + d[1] * os, C[6] + d[2] * os];
}
// a link of the chain, hung on `parent` where it is `s` along it (or nearest the point q): it bends from `p` over `length`
// with stiffness k (0: it only rides on its parent), and sways a little of its own, across `along`, at its own phase
// (a stem is drawn as straight pieces between its rings, and in the wind each piece stays straight: a part that sits
// between two rings takes the share of the two rings' moves that the drawn wood there has, so it stays on it)
// (FLORA VINES: a rope held at points along it, a liana over two limbs: still where it is held and at its foot, swinging
// most half way between, and its free end as a strand hung from the last hold)
function heldSwing(H, u) { let d = u; for (const h of H) d = Math.min(d, Math.abs(u - h)); const last = H.length ? H[H.length - 1] : 0, free = u > last ? Math.pow((u - last) / Math.max(0.05, 1 - last), 1.25) * 0.6 : 0; return Math.max(0.35 * Math.sin(Math.min(1, d * 4) * Math.PI / 2), free); }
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
// (the node as drawn: its foot rides on its host as the host is drawn at this detail, between the host's drawn rings,
// so in the wind the foot stays on the drawn wood; set again each time it is drawn, as the host's rings change with the
// detail: FLORA JOINS)
function nodeFor(geo, A) {
  const N = axisNode(geo.sk, A), h = N.host, H = h && h.ax.bn;
  if (H && H.rings && H.rings.length > 1) N.C = hostBend(H, null, h.t);
  return N;
}
function axisNode(sk, A) {
  if (A.bn) return A.bn;
  const P = A.host ? A.host.ax : A.parent && A.parent.pts ? A.parent : null, pn = P ? axisNode(sk, P) : null, at = A.host ? A.host.t : A.t;
  const r = A.rule.tube === false ? null : (A.rad[0] + A.rad[A.rad.length - 1]) / 2, k = (A.rule.bend ?? (r == null ? BEND.frond : stiffness(r))) * sk.windK;
  A.bn = bendNode(pn, at, null, A.pts[0], polyLen(A.pts), k, norm(sub(A.pts[A.pts.length - 1], A.pts[0])), A.phase);
  if (P) A.bn.host = { ax: P, t: at };
  A.bn.foot = A.pts[0]; A.bn.kind = A.tag;
  if (A.rule.sway != null && !A.rule.hang) A.bn.amp *= A.rule.sway;          // (sway: a stem's own sway this many times what its thickness gives, a weeping willow's long outer limbs, so the curtain rides on limbs that move: FLORA WILLOW 2)
  if (A.rule.hang) {          // (WILLOW: a hanging strand leans by more the further down it (a chain, not a rod: `leanPow`), swings `swing` times as
    // far as a stem of its thickness would, across the way its twig sends it (neighbours on one twig together), and the
    // swing reaches its tip `lag` (radians) after its top)
    const B = A.bn, a = A.phase * TAU;
    B.hang = true; if (A.held) B.held = A.held; B.pow = A.rule.leanPow ?? 1.25; B.lag = A.rule.lag ?? 2.2; B.a = a; B.amp = k * BEND.own * (A.rule.swing ?? 2); B.d = [Math.cos(a), 0, Math.sin(a)];
  }
  return A.bn;
}
// the wood nearest a point (the trunks only, if asked and there are any): { ax, t }
function nearestHost(sk, p, trunks) {
  const list = trunks && sk.trunks.length ? sk.trunks : sk.tubes; let best = null, bd = Infinity;
  for (const A of list) { const r = paramOn(A, p); if (r.d < bd) { bd = r.d; best = { ax: A, t: r.t }; } }
  return best;
}
const hostOf = (A) => A.host || (A.parent && A.parent.pts ? { ax: A.parent, t: A.t } : null);          // (the wood an axis grows from, and where along it: FLORA JOINS)
// (FLORA JOINS: where a stem is drawn, at t along it: its drawn rings, straight between them, as the wind bends it)
function drawnAt(w, t) { const T = w.ts; if (t <= T[0]) return w.pts[0]; for (let i = 0; i + 1 < T.length; i++) if (t <= T[i + 1] + 1e-9) { const f = T[i + 1] > T[i] ? (t - T[i]) / (T[i + 1] - T[i]) : 0; return lerp3(w.pts[i], w.pts[i + 1], clamp(f, 0, 1)); } return w.pts[w.pts.length - 1]; }
// how far the drawn stem is from the stem as grown, at t along it (a stem not drawn: the move its foot was given, fading
// out along it), and so how far a part grown there must move to sit on the stem as drawn
function shiftAt(geo, A, t) {
  if (!geo || !A || !A.pts) return null;
  const w = geo.wood.get(A); if (w) { const t1 = Math.min(t, w.ts[w.ts.length - 1]); return t1 < t - 1e-6 ? null : sub(drawnAt(w, t1), pointOn(A, t1)); }
  const f = footShift(geo, A); return f ? mul(f, (1 - t) * (1 - t)) : null;
}
function footShift(geo, A) {
  if (!geo.shift) geo.shift = new Map(); if (geo.shift.has(A)) return geo.shift.get(A);
  const h = hostOf(A); let d = h ? shiftAt(geo, h.ax, h.t) : null; if (d && len(d) < 1e-7) d = null;
  if (h && geo.wood.has(h.ax)) geo.shift.set(A, d); return d;          // (kept only once the host is drawn: asked before, the answer is a guess)
}
const moved = (geo, p, A, t) => { const d = shiftAt(geo, A, t); return d ? add(p, d) : p; };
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
function headLink(sk, b, off) {          // (off: how far the head was moved to sit on its stem as drawn, FLORA JOINS; its foot moves with it)
  const A = b.hostAx, host = b.on ? { ax: b.on, t: 1 } : A ? { ax: A, t: paramOn(A, b.p).t } : nearestHost(sk, b.p), foot = b.on ? b.on.pts[b.on.pts.length - 1] : b.via || b.root || b.p;
  return partLink(sk, host, off && !b.on ? add(foot, off) : foot, Math.max(b.long || 0, b.size), BEND.head, b.d || UP, (b.key % 997) / 997);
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
export const isWoody = (recipe) => (recipe.foliage || []).some((f) => WOODY.has(f.type) && f.woody !== false);          // (woody: false, strands up a plant that is no tree, an ocotillo's leafy canes: CHOLLA OCOTILLO)
export function sizeShare(recipe, g) { const H = recipe.height || 1, s0 = recipe.seedling ?? Math.min(0.06, 0.13 / H), G = clamp(g, 0, 1); return lerp(s0, 1, smooth(0, 1, G)) * (recipe.seedling == null && H > 3 ? lerp(0.5, 1, smooth(0, 0.12, G)) : 1); }          // (a tree's first year: a hand high, not a knee)
const girthOf = (recipe) => recipe.girth ?? (isWoody(recipe) ? 1.5 : 1);
const reachOf = (recipe, g) => { const r0 = recipe.youngReach ?? (isWoody(recipe) ? (recipe.height > 3 ? 0.4 : 0.7) : 1); return r0 >= 1 ? 1 : lerp(r0, 1, Math.pow(smooth(0, 1, clamp(g, 0, 1)), 0.6)); };

// (BARE FLOWER STALKS: a stem that only carries flowers, no leaves of its own, comes up the year the plant first flowers,
// not before, so a rosette too young to flower never has a lone bare stalk standing out of it: FLORA NEW 1)
const tagsOf = (on) => (on == null ? [] : (Array.isArray(on) ? on : [on]).map((o) => (typeof o === 'string' ? o : o.tag)));
function bareStalk(recipe, tag) {
  const fl = recipe.flowers; if (!fl || !tag || !tagsOf(fl.on).includes(tag)) return false;
  return !(recipe.foliage || []).some((f) => tagsOf(f.on).includes(tag)) && !(recipe.axes || []).some((r) => tagsOf(r.on).includes(tag) && (recipe.foliage || []).some((f) => tagsOf(f.on).includes(r.tag)));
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
// FLAT STEMS (FLORA DESERT): a stem drawn flattened, as a prickly pear's pad: `flat` is its thickness as a share of its width,
// `wide` the way its broad side lies across it. A first pad stands broadside to some way round; a pad on a pad lies near
// its parent's plane, turned about its own line by up to `twist` (radians), so a plant of pads is not one flat fan.
function wideOf(P, dir, az, rule, R) {
  let w = P && P.wide ? P.wide.slice() : [Math.cos(az + Math.PI / 2), 0, Math.sin(az + Math.PI / 2)];
  w = sub(w, mul(dir, dot(w, dir))); if (len(w) < 1e-4) w = sideOf(dir); w = norm(w);
  const tw = R.range(-1, 1) * (rule.twist ?? 0.5), c = Math.cos(tw), s = Math.sin(tw);
  return norm(add(mul(w, c), mul(cross(dir, w), s)));
}
function growAxes(recipe, seed, g) {
  const SUP = recipe.support || null;          // (FLORA VINES: what a vine grows on, lib/support.js)
  const tags = new Map(), all = [], rel = sizeShare(recipe, g), thick = Math.pow(rel, girthOf(recipe) - 1), rMin = 0.0009 / rel, reach = reachOf(recipe, g);
  (recipe.axes || []).forEach((rule, ri) => {
    const level = rule.level ?? (rule.on ? 1 : 0), from = recipe.flowers ? recipe.flowers.from ?? 0.6 : 0, share = bareStalk(recipe, rule.tag) && g < 1 ? Math.min(present(rule, level, g), smooth(from, from + 0.12, g)) : present(rule, level, g), out = [];
    let gk = 0;          // (FLORA VINES: which of the support's guide lines the next stem of this rule takes, counted over all its parents, so three trunks' arms take three lines)
    const parents = rule.on ? [].concat(rule.on).flatMap((o) => tags.get(o) || []) : [null];          // (on: a tag, or a list of them: side shoots on the limbs and on the leader alike, FLORA BROADLEAF 1)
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
          const tr = rule.t === 'guide' ? [1, 1] : rule.t ?? [1, 1], t0 = Array.isArray(tr) ? tr[0] : tr, t1 = Array.isArray(tr) ? tr[1] : tr;
          const lo = lerp(t0 * (rule.young ?? 1), t0, g);          // (a young plant's crown starts lower)
          t = rule.per ? lerp(lo, t1, (w + 0.5) / groups) + R.range(-1, 1) * (rule.tJitter ?? 0.5) * (t1 - lo) / groups : lerp(lo, t1, f);
          if (rule.t === 'guide' && SUP && rule.guide) t = paramOn(P, guideFor(SUP, rule, gk).pts[0]).t;          // (t 'guide': where its guide line starts, a rope's dropped stem: FLORA VINES)
          t = clamp(t, 0, 1); start = pointOn(P, t); pdir = dirOn(P, t);
        } else if (rule.row) {          // (row: stems from the ground along a line, a hedge's planting, `row` metres each side of the middle: FLORA SHRUBS)
          start = [lerp(-rule.row, rule.row, (k + 0.5) / n) + R.range(-0.4, 0.4) * rule.row / n, 0, R.range(-1, 1) * (rule.rowDeep ?? 0.05)];
        } else if (rule.ring) {
          const az = a0 + k * GOLDEN, d = rng(rule.ring, R) * Math.sqrt((k + 0.5) / n);
          start = [Math.cos(az) * d, 0, Math.sin(az) * d];
        }
        if (SUP && !P && (rule.climb || rule.guide)) start = footOn(SUP, k, n, R, rule);          // (FLORA VINES: a vine's stems start at its support's foot)
        // which way it heads
        let az;
        if (rule.arrange === 'whorl') az = turns[w] + i / per * TAU + R.range(-1, 1) * (rule.azJitter ?? 0.35);
        else if (rule.arrange === 'opposite') az = a0 + Math.floor(k / 2) * (Math.PI / 2 + 0.3) + (k % 2) * Math.PI + R.range(-0.15, 0.15);
        else if (rule.arrange === 'alternate') az = a0 + k * Math.PI + R.range(-0.3, 0.3);
        else if (rule.arrange === 'random') az = R.range(0, TAU);
        else if (rule.arrange === 'ranks') az = (k % 2) * Math.PI + R.range(-0.14, 0.14);          // two ranks, left and right in the parent's own plane (use with frame: 'parent'), as the side fronds of bracken
        else az = a0 + k * GOLDEN + R.range(-1, 1) * (rule.azJitter ?? 0.35);
        if (rule.oppose && tags.get(rule.oppose) && tags.get(rule.oppose)[0]) az = tags.get(rule.oppose)[0].az + Math.PI;      // a second stem leaning the other way
        if (P && rule.follow) { const pd = dirOn(P, t), hz = Math.hypot(pd[0], pd[2]); az = (hz > 0.12 ? Math.atan2(pd[2], pd[0]) : P.az) + R.range(-1, 1) * (rule.followJitter ?? 0.12); }          // (follow: it heads on the way its parent heads there, a leaf blade out from the end of its stalk: FLORA JUNGLE)
        if (P && rule.toMiddle) az = Math.atan2(-start[2], -start[0]);          // (toward the plant's middle: twine from a stake to the stem tied to it, a tomato's: FLORA CROPS)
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
        // (FLORA DESERT: a pad on a pad, a prickly pear's, grows out of its parent's rim in the parent's own flat plane, give or
        // take: `plane` 0..1, how far its way is pulled into that plane)
        if (P && rule.plane && P.wide) { const fn = norm(cross(P.wide, dirOn(P, t))); dir = norm(mad(dir, fn, -dot(dir, fn) * rule.plane)); }
        if (P && rule.surface) start = mad(start, norm([dir[0], 0, dir[2]]), radiusOn(P, t) * rule.surface);
        if (!P && rule.out) { const o = norm([start[0], 0, start[2]]); dir = norm(add(dir, mul(o, rng(rule.out, R)))); }
        if (SUP && rule.away) dir = norm(mad(dir, supNearest(SUP, start).n, rule.away));          // (away: a stem hanging from a vine on a wall set off from it first: FLORA VINES)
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
        const lo = { segs: rule.segs ?? 4, pull, strength: rng(rule.strength ?? 0.18, R), wander: rule.wander ?? 0.14, bulge: rule.bulge ?? 0, sag: rng(rule.sag ?? 0, R), elbow: rule.elbow ?? 0, sagPow: rule.sagPow }, yr = lerp(rule.youngR ?? 1, 1, g), ra = r0 * (0.4 + 0.6 * cg) * yr, rb = r1 * (0.4 + 0.6 * cg) * yr;          // (youngR: a vine's stems thinner when young, its size never changing: FLORA VINES)
        // (FLORA VINES: on a support, a stem follows one of its guide lines (`guide`: up a post, along a wire, over a
        // pergola, a rope's path), or creeps over its surface (`climb` from the ground, `cling` from a stem), each step laid
        // back onto it, so it touches the support all the way and never floats off it or cuts into it)
        let L = SUP && rule.guide ? followGuide(R, guideFor(SUP, rule, gk++), P ? start : null, length, ra, rb, rule, k, n, SUP) : SUP && (rule.climb || rule.cling) ? creep(R, start, dir, length, ra, rb, lo, rule, SUP, !!P) : limb(R, start, dir, length, ra, rb, lo);
        if (rule.helix) helixOf(L, rule.helix, R, length);          // (FLORA FANTASY 1: a stem wound into a spiral round its own line)
        if (rule.curl) curlOf(L, rule.curl, R);          // (FLORA FANTASY 1: its tip rolled over into a hook)
        if (SUP && rule.dodge && P) { const fix = dodge(SUP, L, P, t); if (!fix) continue; L = fix.L; t = fix.t; }
        else if (SUP && rule.dodge && cutsSupport(SUP, L.pts, L.rad)) continue;          // (a runner from the vine's foot that would go into the support is left out)          // (dodge: a stem hanging from the vine, a raceme, a bunch, moved along its parent until it hangs clear of the support, or left out)
        if (rule.outline) { const rr = r0 * (0.4 + 0.6 * cg); L.rad = L.rad.map((_, i) => rr * profileAt(rule.outline, i / (L.rad.length - 1))); }
        if (rule.ground) for (let i = 0; i < L.pts.length; i++) L.pts[i][1] = Math.max(L.pts[i][1], L.rad[i] ?? 0);
        else if (SUP) for (let i = 1; i < L.pts.length; i++) L.pts[i][1] = Math.max(L.pts[i][1], L.rad[i] ?? 0);          // (FLORA VINES: no vine's stem goes under the ground; one that droops to it lies along it)          // (FLORA GROUND: a runner on the ground wanders over it, never into it)          // (FLORA DESERT: a stem's own outline from foot to tip, as shares of r0: a pad's oval)
        const ax = { ...L, span: length, lenK: lerp(rule.youngLen ?? 1, 1, g), level, tag: rule.tag, rule, id: (hash(ri, P ? P.id : 0, k) & 0x3fffffff) + 1, order, cg, parent: P, t, f, az, phase: hangPhase(rule, P, R(), R), R };     // (its id comes from where it grows, so it is the same limb at every growth)
        if (rule.flat) ax.wide = wideOf(P, dir, az, rule, R);          // (FLORA DESERT: a flat stem's broad way, drawn from its own stream last, so nothing else of the plant changes)
        all.push(ax); out.push(ax);
      }
    }
    tags.set(rule.tag, (tags.get(rule.tag) || []).concat(out));
  });
  return { tags, all };
}

// A SPIRAL STEM (FLORA FANTASY 1): a stem's points wound round the line from its foot to its tip, `helix: { turns, r
// (metres round the line), taper (the radius at the tip, as a share), foot (how far up it takes to swing out from the
// line, as a share of its length), hand (1 or -1: which way it turns) }`; the stem is grown with more pieces (its `segs`)
// so the turns are round
// FLORA FANTASY 1: an axis's tip rolled over and under into a hook, as a tentacle's or a fiddlehead's: from `from` (a
// share of its length) each segment turns a little more than the one before, `turns` of a whole turn in all at the tip,
// about the line across the stem at that point, so the stem keeps its length and curls down and back toward its foot
function curlOf(L, c, R) {
  const P = L.pts, n = P.length - 1, k0 = Math.max(1, Math.floor(n * (c.from ?? 0.6))); if (k0 >= n) return;
  const D0 = norm(sub(P[k0], P[k0 - 1])), K = norm(cross(D0, UP).every((v) => Math.abs(v) < 1e-4) ? sideOf(D0) : cross(D0, UP)), total = (c.turns ?? 0.6) * TAU * R.range(0.8, 1.2);
  const segs = []; for (let i = k0; i < n; i++) segs.push(sub(P[i + 1], P[i]));
  const m = segs.length, rot = (v, a) => { const cs = Math.cos(a), sn = Math.sin(a); return add(add(mul(v, cs), mul(cross(K, v), sn)), mul(K, dot(K, v) * (1 - cs))); };
  let at = P[k0], sum = 0;
  for (let j = 0; j < m; j++) { const f = (j + 1) / m; sum = total * f * f; at = add(at, rot(segs[j], -sum)); P[k0 + j + 1] = at; }
}

function helixOf(L, h, R, length) {
  const P = L.pts, n = P.length - 1, D = norm(sub(P[n], P[0])), S = sideOf(D), Bv = cross(D, S), a0 = R.range(0, TAU), hand = h.hand ?? (R() < 0.5 ? 1 : -1);
  for (let i = 1; i <= n; i++) {
    const f = i / n, r = (h.r ?? 0.1) * lerp(1, h.taper ?? 0.4, f) * smooth(0, h.foot ?? 0.15, f) * Math.min(1, length / (h.full ?? length)), a = a0 + hand * (h.turns ?? 3) * TAU * f;
    P[i] = add(P[i], add(mul(S, Math.cos(a) * r), mul(Bv, Math.sin(a) * r)));
  }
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
  needles: 'needles', needlesShort: 'needlesShort', larch: 'needlesShort', cypress: 'cypress', sequoia: 'sequoia', leafBough: [4, 0.07],          // (FLORA CONIFERS)
  creosote: 'creosote', broom: 'broom',          // (FLORA DESERT: a young creosote or rabbitbrush is a little tuft of its own twigs, never a broad first leaf)
  spikes: 'spikes', tumble: 'tumble',
  maple: [4, 0.09], japMaple: [4, 0.05], baobab: [1, 0.07], olive: [5, 0.05], acacia: [1, 0.035],
  foxtail: 'foxtail', yew: 'yew' };          // (FLORA GROUND: a young bristlecone a tuft of its own bottle-brushes, a young yew of its own flat sprays)          // (FLORA BROADLEAF 1: a maple's first leaves toothed, an olive's narrow)          // (FLORA PALMS: a young Joshua tree or dragon tree is a burst of its own stiff leaves, a young tumbleweed a little tangle)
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
      const tiny = Lm < 0.45 && sp.cell !== 'scale' && sp.cell !== 'spikes' && sp.cell !== 'tumble', n = tiny ? 1 : Math.max(1, Math.round(sp.n * fade * clamp(Lm / 0.5, 1, 6))), step = tiny ? 0.37 : Math.min(0.28, (top ? 0.8 : 0.75) / n);          // (a seedling conifer: three stars of needles down its short stem, not one on a bare wire: FLORA NEW 1)          // (more tufts down a taller stem, on the leader and the stem under it: a young pine is never a bare pole)
      for (let k = 0; k < n; k++) {
        const t = (top ? 1 : 0.97) - k * step, p = pointOn(A, t), d = norm(add(dirOn(A, Math.min(t, 0.999)), k ? mul(unit(R), 0.5) : [0, 0.4, 0])), hM = sp.len ?? clamp(Lm * (sp.cell === 'spruceTop' ? 0.4 : sp.cell === 'scale' ? (Lm < 0.45 ? 0.3 : 0.8) : 0.4), 0.03, Math.max(sp.cell === 'ponderosa' ? 0.2 : 0.12, Lm * 0.12)) * (k ? 0.7 : 1);
        const burst = sp.cell === 'spikes' || sp.cell === 'tumble', star = Lm < 0.45 && sp.cell !== 'scale' && !burst, cell = star ? (sp.cell === 'sage' ? 'pine' : 'shoots') : sp.cell, h = (star ? clamp(Lm * 0.4, 0.025, 0.07) : burst ? clamp(Lm * 0.8, sp.cell === 'tumble' ? 0.04 : 0.12, hM) : hM) / rel,          /* (burst: a young Joshua or dragon tree, its own stiff leaves as tall as its little stem, never grass blades: FLORA PALMS) */          /* (a seedling conifer: one stem and a whorl of fine needles fanning from its tip, the young-grass picture in the needles' green; not a sprig that reads as a leafy twig: FLORA NEW 1 critic) */ col = [R.range(-1, 1), R.range(-1, 1)], ph = R(), yaw = R.range(0, TAU), sink = star ? 0.45 : sp.cell === 'spruceTop' || sp.cell === 'scale' ? 0.7 : 0.1;          // (a conifer's first year: a star of needles on a short stem, not a little spire)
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
const GRASS_CELLS = new Set(['tuftShort', 'tuftTall', 'tuftDry', 'tuftSeed', 'tuftFeather', 'tuftBroad', 'tuftBunch', 'reed', 'rush', 'wheat', 'rice']);          // (FLORA CROPS: wheat and rice come up as a grass does)          // (FLORA NEW 1: feather grass, broad-blade grass, bunchgrass, reeds and rushes grow as grasses do)
const seedLeafy = (recipe) => { const fo = recipe.foliage || []; if (recipe.noSeedLeaves || fo.some((f) => f.type === 'frond')) return false; const spr = sproutOf(recipe); if (spr && spr.cell) return false; const own = fo.some((f) => f.type === 'leaves' || f.type === 'clumps'), weed = fo.some((f) => f.type === 'cross' && !f.on && !f.cells.some((c) => GRASS_CELLS.has(c)) && f.cells.some((c) => c === 'weed')); return own || weed; };          // (a grass or a sedge comes up as blades; a herb, a weed or a broadleaf woody plant from a pair of seed leaves; a conifer's first leaves are its needles)
function seedLeaves(recipe, seed, g, ax, F) {
  const k = 1 - smooth(SEED_LEAVES_UNTIL[0], SEED_LEAVES_UNTIL[1], g); if (k <= 0 || !seedLeafy(recipe)) return;
  const A = ax.all.find((B) => B.rule.tube !== false && !(B.parent && B.parent.pts)), rel = sizeShare(recipe, g);          // (no stem at all, a low weed: the pair sits on the ground)
  const Lm = A ? A.span * rel : 0.03, R = stream(hash(seed, 157, A ? A.id : 3)), t = A ? clamp(0.035 / Math.max(Lm, 0.01), 0.15, 0.6) : 0, az = R.range(0, TAU);
  const d = A ? dirOn(A, t) : UP, sd = sideOf(d), b = cross(d, sd), size = 0.026 * lerp(0.6, 1, k) * (recipe.seedLeaf ?? 1) / rel, col = 3, at = A ? pointOn(A, t) : [0, 0.012 / rel, 0], r0 = A ? radiusOn(A, t) * 0.8 : 0;
  for (let i = 0; i < 2; i++) {
    const out = norm(add(mul(sd, Math.cos(az + i * Math.PI)), mul(b, Math.sin(az + i * Math.PI)))), el = A ? 0.75 : 0.6;          // (held up in a V, not lying flat on the ground)
    F.leaves.push({ p: mad(at, out, r0), dir: norm(add(mul(out, Math.cos(el)), mul(d, Math.sin(el)))), w: size * (recipe.seedLeafW ?? 0.62), l: size, cell: 'sprouts',          /* (seedLeafW: narrow grassy seed leaves, a carrot's: FLORA CROPS) */ sub: [col / SPROUT_SHAPES.length, 0, (col + 1) / SPROUT_SHAPES.length, 1], droop: 0.15, order: 0.01 * i, phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf: recipe.leaf, twist: 0, ax: A || null, t, sprout: true });
  }
}
// THE PITCHERS' VINE (FLORA ANSWERS; the game's maker: "It could probably use some more green leaves though, rather than
// just the one on the ground. Like maybe some vine that connects them with small leaves along the vine."): a 'vessels'
// rule's `vine: { tag, r, a, b, rise, climb }` lays stems from the rosette's heart along the ground to the foot of every pitcher,
// and from each pitcher's foot to the next one's round the ring, arching up between them on the outside of the ring;
// leaves along them come from a leaves rule on its tag after the vessels rule. Every stem ends in a pitcher's foot, and
// none goes through a pitcher's wall: each point is pushed out of any pitcher it would be inside (with room for its girth).
function pitcherVine(rule, V, ax, seed, ri) {
  const vn = rule.vine, tag = vn.tag || 'vine', r0 = vn.r ?? 0.012, R = stream(hash(seed, 223, ri)), made = [];
  const vr = { tag, r0, r1: r0 * 0.8, segs: 8, sides: 4, minSides: 3, allSegs: 0.4, keep: true, level: 1, flare: 1, roots: 0, bend: 0.002, wood: { bark: 'stem', a: vn.a || '#2e4a1e', b: vn.b || '#5a7a34' } };
  const slimOf = (v) => lerp(0.62, 1, v.open), radAt = (v, y) => { const P = v.prof, H = v.h, Rm = v.r * slimOf(v); if (y <= 0) return P[0][0] * Rm; for (let i = 0; i + 1 < P.length; i++) if (y <= P[i + 1][1] * H) { const f = (y - P[i][1] * H) / (((P[i + 1][1] - P[i][1]) * H) || 1); return lerp(P[i][0], P[i + 1][0], f) * Rm; } return P[P.length - 1][0] * Rm + v.lip.r * v.r * 2; };
  const clear = (q, rr) => {          // (a point out of every pitcher it is in: pushed straight out from that pitcher's middle line)
    for (let pass = 0; pass < 3; pass++) for (const v of V) { const rel = sub(q, v.p), y = dot(rel, v.U); if (y < -rr || y > v.h * (1 + v.lip.r * 2 * v.r / v.h) + rr) continue;
      const rad = sub(rel, mul(v.U, y)), d = len(rad), need = radAt(v, y) + rr * 1.6; if (d >= need) continue; const o = d > 1e-5 ? mul(rad, 1 / d) : norm([q[0] - v.p[0] || 1, 0, q[2] - v.p[2]]); q = add(add(v.p, mul(v.U, y)), mul(o, need)); }
    return q;
  };
  const footOf = (v, toward) => { const d = [toward[0] - v.p[0], 0, toward[2] - v.p[2]], l = Math.hypot(d[0], d[2]) || 1; return add(add(v.p, mul(v.U, v.h * 0.02)), mul([d[0] / l, 0, d[2] / l], radAt(v, v.h * 0.02) * 0.8)); };          // (a point just inside the foot's wall, on the side facing `toward`)
  const axis = (P, k) => { const n = P.length - 1, rad = P.map((_, i) => r0 * lerp(1, 0.8, i / n)); for (let i = 1; i < n; i++) { P[i] = clear(P[i], rad[i]); P[i][1] = Math.max(P[i][1], rad[i]); }
    const A = { pts: P, rad, span: polyLen(P), lenK: 1, level: 1, tag, rule: vr, id: (hash(ri, 229, k) & 0x3fffffff) + 1, order: 0, cg: 1, parent: null, t: 0, f: 0, az: 0, phase: R(), R: stream(hash(seed, 227, ri, k)) }; made.push(A); };
  const bez = (a, c1, c2, b, n) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, u = 1 - t; return [0, 1, 2].map((c) => u * u * u * a[c] + 3 * u * u * t * c1[c] + 3 * u * t * t * c2[c] + t * t * t * b[c]); });
  // (from the heart along the ground to each pitcher's foot, bowing a little to one side)
  V.forEach((v, k) => { const E = footOf(v, [0, 0, 0]), S = [E[0] * 0.06, r0, E[2] * 0.06], sd = norm([-E[2], 0, E[0]]), bow = R.range(-0.25, 0.25) * len(E);
    axis(bez(S, add(lerp3(S, E, 0.33), mul(sd, bow)), add(lerp3(S, E, 0.7), mul(sd, bow * 0.6)), E, 4), k); });
  // (and from each pitcher's foot to the next one's round the ring, arching up on the outside of the ring)
  const ring = V.slice().sort((a, b) => Math.atan2(a.p[2], a.p[0]) - Math.atan2(b.p[2], b.p[0]));
  if (ring.length > 1) ring.forEach((v, k) => { const w = ring[(k + 1) % ring.length]; if (ring.length === 2 && k === 1) return;
    const a = footOf(v, w.p), b = footOf(w, v.p), mid = lerp3(a, b, 0.5), o = norm([mid[0], 0, mid[2]]), up = (vn.rise ?? 0.35) * Math.min(v.h, w.h) * R.range(0.75, 1.15), outK = 0.25 * Math.min(v.h, w.h);
    axis(bez(a, add(lerp3(a, b, 0.2), add(mul(o, outK), [0, up, 0])), add(lerp3(a, b, 0.8), add(mul(o, outK), [0, up, 0])), b, 6), 100 + k); });
  // (climb: and from each pitcher's foot up its outside wall, a part turn round it, held against the wall all the way:
  // the critics, twice, "the vine never climbs up between the pitchers")
  const up = { ...vr, allSegs: 0, sides: 3 };          // (the climbing stems in fewer pieces at the cheaper tiers: held to the wall at every bend they keep)
  if (vn.climb) V.forEach((v, k) => { const top = vn.climb * v.h * R.range(0.8, 1.1), out = norm([v.p[0] || 1, 0, v.p[2]]), a0 = Math.atan2(out[2], out[0]) + R.range(-0.6, 0.6), turn = R.range(0.35, 0.6) * (R() < 0.5 ? -1 : 1) * TAU, n = 4;
    const P = Array.from({ length: n + 1 }, (_, i) => { const f = i / n, y = Math.max(v.h * 0.02, top * f), az = a0 + turn * f, d = radAt(v, y) + r0 * 1.7; return add(add(v.p, mul(v.U, y)), [Math.cos(az) * d, 0, Math.sin(az) * d]); });
    P[0] = footOf(v, add(v.p, [Math.cos(a0), 0, Math.sin(a0)])); axis(P, 200 + k); made[made.length - 1].rule = up; });
  for (const A of made) ax.all.push(A);
  ax.tags.set(tag, (ax.tags.get(tag) || []).concat(made));
}
// (FLORA NEAR) a tendril with no pitcher: a short curl at its leaf's tip, on along the leaf a little and then round and down
// in a loop, as a real pitcher plant's are (`bareCurl`: { len: its length as a share of the tendril's, turns })
function curlTendril(A, o) {
  const S = A.pts[0], L = A.span * (o.len ?? 0.35), n = A.pts.length - 1, D0 = norm(sub(A.pts[Math.min(1, n)], S)), hd = norm([D0[0], 0, D0[2]]), h = Math.hypot(hd[0], hd[2]) > 1e-3 ? hd : [1, 0, 0], side = norm(cross(UP, h)), turns = o.turns ?? 1.25, rc = L / (TAU * turns + 1);
  A.pts = A.pts.map((_, i) => { const t = i / n, a = t * turns * TAU, lead = Math.min(t * 4, 1) * rc; return add(S, add(add(mul(h, lead + Math.sin(a) * rc), mul(UP, -(1 - Math.cos(a)) * rc)), mul(side, t * rc * 0.4))); });
  A.span = polyLen(A.pts); A.segCap = o.segs ?? 3;
}
function growFoliage(recipe, seed, g, ax, bloom) {          // (bloom: the season, for a fruit that swells after the flowers: FLORA CROPS)
  const F = { cards: [], sprays: [], fronds: [], leaves: [], fans: [], crosses: [], faces: [], shingles: [], centres: [], flowers: [], blobs: [], cones: [], stars: [], strands: [], domes: [], bowls: [], crystals: [], vessels: [] };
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
      const inside = (p) => { if (!rule.inside) return p; const d = inCrown(p, cr), l = rule.box ? Math.max(Math.abs(d[0]), Math.abs(d[1]), Math.abs(d[2])) : len(d); if (rule.box) return d.map((v, i) => cr.c[i] + clamp(v, -rule.inside, rule.inside) * cr.r[i]);          // (box: clipped flat to a block, a hedge's, not round to the crown's ball: FLORA SHRUBS)
        return l > rule.inside ? [cr.c[0] + d[0] / l * rule.inside * cr.r[0], cr.c[1] + d[1] / l * rule.inside * cr.r[1], cr.c[2] + d[2] / l * rule.inside * cr.r[2]] : p; };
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
      let y = y0, index = 0, ring = 0;
      while (y < H - (rule.stop ?? 1.05)) {
        const f = (y - y0) / (H - y0), n = f > 0.82 ? rule.per - 1 : rule.per, a0 = R0.range(0, TAU);
        const whorl = rule.whorls ? (ring === 0 ? 0 : (ring * 0.6180339887) % 1) : null; ring++;          // (FLORA NEAR, `whorls`: the sprays thin a whole ring at a time, the rings kept spread evenly up the stem and the lowest always, so a cheap tier stays an even cone with a full skirt, not a few sprays here and there)
        for (let i = 0; i < n; i++) {
          if (rule.gaps && R0() < rule.gaps && f < 0.7) continue;
          const az = a0 + i / n * TAU + R0.range(-0.35, 0.35), length = (rule.reach * Math.pow(1 - f, 0.8) + 0.46) * R0.range(0.72, 1.16), pitch = lerp((rule.pitch ?? [-0.2, 0.52])[0], (rule.pitch ?? [-0.2, 0.52])[1], f) + R0.range(-0.14, 0.14) * (rule.pitchVary ?? 1);
          const dir = [Math.cos(az) * Math.cos(pitch), Math.sin(pitch), Math.sin(az) * Math.cos(pitch)], base = [Math.cos(az) * 0.08, y + R0.range(-0.2, 0.2), Math.sin(az) * 0.08];
          const col = [R0.range(-1, 1), R0.range(-1, 1)], order0 = (index % 2 ? 0.5 : 0) + 0.5 * R0(), order = whorl ?? order0;          // (the same draws either way: the sprays kept are where the other tiers have them)
          const spray = { base, dir, len: length, width: (length * R0.range(0.62, 0.86) + 0.16) * (rule.wide ?? 1), droop: R0.range(0.1, 0.26) * (1 - f * 0.6) * (rule.droop ?? 1), lift: R0.range(0.04, 0.2) * (rule.lift ?? 1), roof: R0.range(0.14, 0.27) * (rule.roof ?? 1), cell: R0.pick(cells), col, order, phase: R0(), ...(rule.tent ? { tent: true } : {}) }; F.sprays.push(spray);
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
      // (FLORA JUNGLE: `youngCell` a young leaf's own picture until `adultAt`, and on `youngShare` of the grown plant's leaves; `youngWide`:
      // a young blade as narrow as it is short (true), or part way (a power below 1), so a young monstera's is a heart, an elephant ear's an arrow)
      for (const A of on(rule.on)) F.fronds.push({ ax: A, cell: rule.youngCell && (g < (rule.adultAt ?? 0.55) || ((A.id * 0.6180339) % 1) < (rule.youngShare ?? 0)) ? rule.youngCell : rule.cell, width: rng(rule.width, A.R) * (0.45 + 0.55 * A.cg) * (rule.youngWide ? A.lenK ** (rule.youngWide === true ? 1 : rule.youngWide) : 1), fold: rule.fold ?? 0.25, order: rule.stalk && A.parent ? A.parent.order : A.order, roll: A.R.range(-1, 1) * (rule.roll ?? 0.15), gloss: rule.gloss ?? 0, col: [A.R.range(-1, 1), A.R.range(-1, 1)], curl: rule.curl ?? 0, leaf: rule.leaf, from: rule.from ?? 0, solid: !!rule.solid, ...(rule.stalk ? { stalk: true } : {}) });
    } else if (rule.type === 'strands') {      // WILLOW: a weeping willow's hanging strands, each a long narrow picture of its leaves hung down a real strand
      const last = new Map(); for (const tag of [].concat(rule.on)) for (const A of on(tag)) if (A.parent && (!last.get(A.parent) || last.get(A.parent).t < A.t)) last.set(A.parent, A);          // (the strand at the end of each twig or limb: kept at every tier, so no twig ends bare)
      for (const tag of [].concat(rule.on)) for (const A of on(tag)) {
        const R = stream(hash(seed, 31, ri, A.id)), top = A.pts[0], end = A.pts[A.pts.length - 1];
        let o = [top[0], 0, top[2]]; if (Math.hypot(o[0], o[2]) < 0.3) o = [end[0] - top[0] + 0.01, 0, end[2] - top[2]];          // (it faces out of the tree, give or take `turn`)
        const a = Math.atan2(o[2], o[0]) + R.range(-1, 1) * (rule.turn ?? 0.5);
        F.strands.push({ ax: A, cell: rule.cell, width: rng(rule.width, R) * (0.45 + 0.55 * A.cg), order: strandOrder(A, last.get(A.parent) === A),          // (those hung straight from a limb are kept longest: they need no twig drawn)
           col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, flip: R() < 0.5, out: [Math.cos(a), 0, Math.sin(a)], open: rule.woody === false });          // (open: strands up canes in the open, not in a curtain round a trunk, lit alike all over: CHOLLA OCOTILLO)
      }
    } else if (rule.type === 'leaves') {      // single leaves up an axis, each a card from its stalk
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 29, ri, A.id)), n0 = rng(rule.n, R), n = Math.max(Math.min(2, Math.round(n0)), Math.round(n0 * (woody ? share : Math.max(share, Math.pow(clamp(g / 0.5, 0, 1), 0.8))))), a0 = R.range(0, TAU);          // (STARTING: at least its first two leaves; a herb has all its leaves by half grown, so a young one is a rosette, not its seedling again: FLORA GROW)
        const fan = rule.arrange === 'fan', fans = fan ? Math.max(1, Math.round(rule.fans ?? 1)) : 1;          // (fan: FLORA FLOWERS 2, an iris's: the leaves in flat fans, each fan's leaves two-ranked in one upright plane, their faces in it, the middle ones tallest)
        for (let k = 0; k < n; k++) {
          const f = (k + 0.5) / n, t = lerp(rule.t[0], rule.t[1], f), gi = k % fans, m = Math.floor(k / fans), per = Math.ceil(n / fans), fa = a0 + gi * TAU / fans + (gi ? R.range(-0.5, 0.5) : 0), az = fan ? fa + (m % 2) * Math.PI + R.range(-0.08, 0.08) : rule.arrange === 'opposite' ? a0 + Math.floor(k / 2) * 1.9 + (k % 2) * Math.PI : a0 + k * GOLDEN;
          const mid = fan ? 1 - Math.min(1, m / Math.max(1, per - 1)) : 0, el = fan ? lerp(rule.el[0], rule.el[1], Math.min(1, mid * 1.2 + R.range(-0.1, 0.1))) : rng(rule.el ?? [0.2, 0.6], R), d = dirOn(A, t), s = sideOf(d), b = cross(d, s);
          let out = norm(add(mul(s, Math.cos(az)), mul(b, Math.sin(az)))); if (rule.rise) out = norm(add(out, [0, rule.rise, 0]));          // (rise: leaves along a runner on the ground turned up off it, never down into the soil: FLORA GROUND)
          let dir = norm(add(mul(out, Math.cos(el)), mul(d, Math.sin(el)))), N0 = null;
          // (FLORA VINES, face 'out': a leaf of a vine on a support stands out from it on its stalk, `el` off its surface, and
          // hangs down along it, turned up to `fan` radians either way, its face looking out of the support: ivy's shingles
          // on a wall, round a trunk; on a flat top, it lies looking up)
          if (rule.face === 'out' && recipe.support && !recipe.support.hanging) {
            const h = supNearest(recipe.support, pointOn(A, t)), n = recipe.support.kind === 'heap' ? norm(add(h.n, [0, 4, 0])) : h.n, dn =          /* (on a heap, the leaves lie looking up more than out, so none stands down into the ground at its edge) */ sub([0, -1, 0], mul(n, -n[1])), dl = len(dn), down = dl > 0.2 ? mul(dn, 1 / dl) : norm(sub(d, mul(n, dot(d, n)))), sd = cross(n, down), spin = R.range(-1, 1) * (rule.fan ?? 0.9) + (rule.tilt ?? 0);
            const along = add(mul(down, Math.cos(spin)), mul(sd, Math.sin(spin))); dir = norm(add(mul(n, Math.sin(el)), mul(along, Math.cos(el)))); N0 = n; out = n;
          }
          const size = rng(rule.size, R) * (rule.sizeRamp ? lerp(rule.sizeRamp[0], rule.sizeRamp[1], f) : 1) * (0.5 + 0.5 * A.cg) * (fan ? lerp(0.6, 1, mid) : 1);
          const foot = fan ? mad(pointOn(A, t), [Math.cos(fa), 0, Math.sin(fa)], fans > 1 ? Math.min(rule.spread ?? 0.05, radiusOn(A, t) * 0.8) : 0) : mad(pointOn(A, t), out, radiusOn(A, t) * 0.8);
          F.leaves.push({ p: foot, dir, w: size * (rule.aspect ?? 0.9), l: size, cell: R.pick(rule.cells), droop: rng(rule.droop ?? 0.3, R), order: R(), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], sub: rule.sub, leaf: rule.leaf, twist: fan ? Math.PI / 2 + R.range(-0.15, 0.15) : R.range(-0.3, 0.3), ax: A, t, ...(rule.arch ? { arch: rng(rule.arch, R) } : {}), ...(N0 ? { N0, twist: R.range(-0.2, 0.2) } : {}) });          // (arch: FLORA GROUND FIX, leafAt)
        }
      }
    } else if (rule.type === 'pads') {        // leaves lying flat on the water round the plant's middle, each from its own stalk under the water (a water lily's; FLORA NEW 1)
      const n0 = rule.n ?? 9, young = smooth(0, 0.8, g), n = Math.max(1, Math.round(n0 * Math.max(share, Math.pow(young, 0.7)))), a0 = R0.range(0, TAU);          // (young: a few small pads close in, more and bigger as it grows)
      for (let k = 0; k < n; k++) {
        const R = stream(hash(seed, 167, ri, k)), q = Math.sqrt((k + R.range(0.2, 0.9)) / n0), az = a0 + k * GOLDEN + R.range(-0.35, 0.35), d = rng(rule.ring, R) * q * lerp(0.35, 1, young), size = rng(rule.size, R) * lerp(0.3, 1, young), turn = R.range(0, TAU);
        const c = [Math.cos(az) * d, (rule.y ?? 0.01) + (rule.layer ? k * rule.layer : R.range(0, 0.004)), Math.sin(az) * d];          // (layer: each pad that far over the one before, so overlapping pads never fight for the same depth: duckweed's, FLORA JUNGLE)
        let dir = [Math.cos(turn), 0, Math.sin(turn)];
        if (rule.lift) { const tl = rng(rule.tilt ?? 0, R), up = rng(rule.lift, R) * lerp(0.4, 1, young) * (1 - 0.5 * q); dir = [dir[0] * Math.cos(tl), Math.sin(tl), dir[2] * Math.cos(tl)]; c[1] += up + Math.abs(Math.sin(tl)) * size * 0.5; }          // (lift, tilt: a carpet in layers, each patch held up off the ground and tipped a little, higher toward the middle: an ivy's, FLORA GROUND FIX)
        const lp = { p: mad(c, dir, -size / 2), dir, w: size * (rule.aspect ?? 1), l: size, cell: rule.cell, droop: 0, order: R(), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], leaf: rule.leaf, twist: 0, ax: null, t: 0, pad: true, ...(rule.thin ? { thin: true, order: (k + 0.5) / n } : {}) };
        if (rule.even) { lp.col = [0, 0]; lp.even = true; }          // (even: every pad the one colour, so a skin of them has no step in shade where they meet: duckweed's, FLORA JUNGLE FIX)
        F.leaves.push(lp);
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
        for (let k = 0; k < n; k++) F.crosses.push({ p: s.p, d: s.d, yaw: a0 + k * Math.PI / n + R.range(-0.12, 0.12), w: rng(rule.w, R) * (0.4 + 0.6 * s.cg), h: rng(rule.h, R) * s.cg, lean: rng(rule.lean ?? 0.1, R), cell: cells[k % cells.length], order: k / n + (rule.stagger && k ? R.range(0, 0.3) : 0), ...(rule.stagger ? { stagger: true } : {}), ...(rule.flat ? { flat: true } : {}), phase: R(), sub: rule.sub, root: rule.root ?? 1, col: [R.range(-1, 1), R.range(-1, 1)], sink: rule.sink ?? 0, leaf: rule.leaf, up: rule.upNormals ?? 1, off: (rule.spread ?? (rule.on ? 0 : 0.11)) * rng(rule.w, R), ax: s.ax, t: s.t, along: !!rule.along });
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
    } else if (rule.type === 'domes') {       // FLORA GROUND: solid domes, turned on a lathe: a mushroom's cap on its stalk's tip, a bracket on a trunk, moss mounds on the ground
      // (the cap's outline, `top`, from its rim (0) in to its middle, each point [radius, height] as shares of its size; a
      // young cap's own outline, `youngTop`, as it opens; `under`, the gills from the rim in to the stalk)
      const open = smooth(rule.openAt ?? 0.15, rule.openFull ?? 0.85, g), shape = (A, B) => (B ? A.map((q, i) => [lerp(B[i][0], q[0], open), lerp(B[i][1], q[1], open)]) : A);
      const top = shape(rule.top, rule.youngTop), under = rule.under ? shape(rule.under, rule.youngUnder) : null; let size = (R) => rng(rule.size, R) * lerp(rule.youngSize ?? 0.35, 1, smooth(0, 0.85, g));
      const base = { grown: smooth(0, 0.85, g), top, under, bark: rule.bark || 'cap', leaf: rule.leaf, ...(rule.part === 'cap' ? { part: 'cap' } : {}), gills: rule.gills, sides: rule.sides ?? [5, 12], arc: rule.arc ?? 1, thin: !!rule.thin, planar: !!rule.planar, wavy: rule.wavy ?? 0.06, ribs: rule.ribs || 0, ribDepth: rule.ribDepth ?? 0.08, fruit: !!rule.swell, ...(rule.underBark ? { underBark: rule.underBark } : {}), ...(rule.underside ? { underside: rule.underside, open } : {}), ...(rule.ribPow ? { ribPow: rule.ribPow } : {}), ...(rule.ribLift ? { ribLift: rule.ribLift } : {}), ...(rule.withAxis ? { withAxis: true } : {}), ...(rule.lobes ? { lobes: rule.lobes } : {}), ...(rule.ribShape ? { ribShape: rule.ribShape } : {}), ...(rule.ribSides ? { ribSides: rule.ribSides } : {}), ...(rule.rosette ? { rosette: rule.rosette } : {}) };          // (FLORA FANTASY 2 FIX: lobes, a round outline in a few soft lobes; ribShape 'point', an umbrella's skin pointed at each rib and dipping between, its sides a multiple of its ribs (ribSides); rosette, a polyp: a ring of short tentacles)          // (underBark: the underside in a bark of its own, a lantern's papery skin all round: FLORA FANTASY 1)          // (FLORA CROPS: ribs, a pumpkin's furrows round it)
      if (rule.swell) { const sw = smooth(rule.swell[0], rule.swell[1], bloom ?? 1); if (sw <= 0) return; const sz0 = size; size = (R) => sz0(R) * lerp(rule.swell[2] ?? 0.25, 1, sw); }
      if (rule.ripe) { const rf = smooth(1.3, 1.95, bloom ?? 1), L = rule.leaf || recipe.leaf; base.leaf = { ...L, a: mixH(L.a, rule.ripe.a, rf), b: mixH(L.b, rule.ripe.b, rf), mute: 0 }; base.gills = base.leaf; }          // (ripe: the fruit's colours ripening over the same span of the season as a plant's fruit, bloom 1.3 to 1.95: a pumpkin green to orange, FLORA CROPS)          // (swell: [bloom from, to, size at first]: a fruit set after the flowers, small, swelling to full size by the end of the season: a pumpkin, FLORA CROPS)          // (planar: its skin laid on from above, not round it, so a mound's top has no lines meeting in the middle: moss)
      if (rule.on && rule.side) {          // (brackets: half domes out of the side of a trunk, each facing out of it, a little tilted up)
        for (const A of on(rule.on)) { const R = stream(hash(seed, 181, ri, A.id)), n = Math.max(1, Math.round(rng(rule.n ?? 3, R) * lerp(0.4, 1, share)));
          for (let k = 0; k < n; k++) { const t = clamp(lerp(rule.t[0], rule.t[1], (k + R.range(0.1, 0.9)) / n), 0, 1), d0 = dirOn(A, t), sd = sideOf(d0), bb = cross(d0, sd), az = (rule.face ?? R.range(0, TAU)) + R.range(-1, 1) * (rule.spread ?? 1.2), out = norm(add(mul(sd, Math.cos(az)), mul(bb, Math.sin(az)))), sz = size(R);
            F.domes.push({ ...base, p: mad(pointOn(A, t), out, radiusOn(A, t) * 0.92), up: d0, out, r: sz, h: sz * rng(rule.squash ?? 1, R), turn: Math.atan2(out[2], out[0]), order: R(), key: hash(seed, 183, ri, A.id, k), ax: A, t }); } }
      } else if (rule.on && rule.along) {          // (FLORA FANTASY 2 FIX: several along each stalk, each facing out of it and a little up, its foot on the stalk's skin: a coral's polyps all along its upper branches)
        for (const A of [].concat(rule.on).flatMap((tg) => on(tg))) { const R = stream(hash(seed, 189, ri, A.id)), n = Math.max(0, Math.round(rng(rule.n ?? 2, R) * lerp(0.4, 1, share))), a0 = R.range(0, TAU);
          for (let k = 0; k < n; k++) { const t = clamp(lerp(rule.along[0], rule.along[1], (k + R.range(0.15, 0.85)) / n), 0, 1), d0 = dirOn(A, t), sd = sideOf(d0), bb = cross(d0, sd), az = a0 + k * GOLDEN + R.range(-0.4, 0.4), out = norm(add(mul(sd, Math.cos(az)), mul(bb, Math.sin(az)))), sz = size(R) * (0.7 + 0.3 * A.cg);
            F.domes.push({ ...base, p: mad(pointOn(A, t), out, radiusOn(A, t) * (rule.seat ?? 0.8)), up: norm(add(out, mul(UP, rule.lift ?? 0.6))), r: sz, h: sz * rng(rule.squash ?? 1, R), turn: R.range(0, TAU), order: R(), key: hash(seed, 189, ri, A.id, k), ax: A, t }); } }
      } else if (rule.on) {          // (a cap on the tip of each stalk, turned with it)
        for (const A of on(rule.on)) { const R = stream(hash(seed, 181, ri, A.id)), t = rule.t ?? 1, d0 = dirOn(A, t), sz = size(R) * (0.55 + 0.45 * A.cg);
          if (rule.hang) { const h = sz * rng(rule.squash ?? 1, R), topY = Math.max(...rule.top.map((q) => q[1])), p = pointOn(A, t);          // (hang: the fruit under its stalk's tip, its top at the tip, sitting on the ground: a pumpkin on its vine, FLORA CROPS)
            F.domes.push({ ...base, p: [p[0], Math.max(p[1] - h * topY * 0.94, h * -Math.min(0, ...(rule.under || rule.top).map((q) => q[1])) - h * (rule.sink ?? 0)), p[2]], hangTip: p, up: UP, r: sz, h, turn: R.range(0, TAU), order: R(), key: hash(seed, 183, ri, A.id), ax: A, t }); continue; }
          let own = null; if (rule.openVary) { const Rv = stream(hash(seed, 187, ri, A.id)), o2 = open * (1 - rule.openVary * Math.pow(Rv(), 1.4)), sh = (P, Q) => (Q ? P.map((q, i) => [lerp(Q[i][0], q[0], o2), lerp(Q[i][1], q[1], o2)]) : P); own = { top: sh(rule.top, rule.youngTop), under: rule.under ? sh(rule.under, rule.youngUnder) : null, open: o2 }; }          // (FLORA FANTASY 2: openVary, each its own way open: a few half-furled in a grove)
          F.domes.push({ ...base, ...(own || {}), p: mad(pointOn(A, t), d0, -sz * (rule.sink ?? 0.1)), up: norm(add(d0, mul(UP, rule.lift ?? 1))), r: sz, h: sz * rng(rule.squash ?? 1, R), turn: R.range(0, TAU), order: R(), key: hash(seed, 183, ri, A.id), ax: A, t }); }
      } else {          // (on the ground: mounds over a patch, the first in the middle, more and wider as it grows)
        const n = Math.max(1, Math.round(rng(rule.n ?? 1, R0) * lerp(0.25, 1, share))), a0 = R0.range(0, TAU);
        for (let k = 0; k < n; k++) { const R = stream(hash(seed, 185, ri, k)), az = a0 + k * GOLDEN + R.range(-0.4, 0.4), dd = rng(rule.ring ?? 0, R) * Math.sqrt((k + R.range(0.1, 0.9)) / n) * lerp(0.4, 1, share), sz = size(R) * (k === 0 ? 1 : R.range(0.6, 1));
          F.domes.push({ ...base, p: [Math.cos(az) * dd, -sz * (rule.sink ?? 0), Math.sin(az) * dd], up: norm([R.range(-1, 1) * (rule.tilt ?? 0), 1, R.range(-1, 1) * (rule.tilt ?? 0)]), r: sz * R.range(0.85, 1.15), h: sz * rng(rule.squash ?? 1, R), turn: R.range(0, TAU), order: k === 0 ? 0 : R(), key: hash(seed, 183, ri, k), ax: null, t: 0 }); }
      }
    } else if (rule.type === 'bowls') {       // FLORA JUNGLE: a round leaf held up on the tip of its stalk, the stalk under its middle and its rim higher than its middle, a shallow bowl with a wavy rim (a lotus leaf)
      const young = smooth(0, 0.85, g);
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 191, ri, A.id)), t = rule.t ?? 1, d0 = dirOn(A, t), h = norm([d0[0], 0.0001, d0[2]]), tl = rng(rule.tilt ?? 0.15, R), ta = R.range(0, TAU);
        const U = norm(add(add(UP, mul(h, Math.sin(rule.lean ?? 0.25))), mul([Math.cos(ta), 0, Math.sin(ta)], Math.sin(tl))));
        const r = rng(rule.size, R) * 0.5 * (0.5 + 0.5 * A.cg) * lerp(rule.youngSize ?? 0.45, 1, young);
        F.bowls.push({ p: pointOn(A, t), U, r, deep: rng(rule.deep ?? 0.25, R) * lerp(rule.youngDeep ?? 0.4, 1, young), wave: rng(rule.wave ?? 0.05, R), waves: rule.waves ?? 7, wph: R.range(0, TAU), turn: R.range(0, TAU), phase: R(), col: [R.range(-1, 1), R.range(-1, 1)], cell: rule.cell, leaf: rule.leaf, sides: rule.sides ?? [6, 14], ax: A, t });
      }
    } else if (rule.type === 'crystals') {    // FLORA FANTASY 2: faceted crystal leaves up an axis, the oldest (lowest) biggest and deepest in colour, the young ones at the tips small and clear
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 193, ri, A.id)), n0 = rng(rule.n, R), n = Math.max(1, Math.round(n0 * Math.max(share, Math.pow(clamp(g / 0.6, 0, 1), 0.8)))), a0 = R.range(0, TAU), ramp = rule.sizeRamp || [1, 0.4];
        for (let k = 0; k < n; k++) {
          const f0 = n > 1 ? (k + R.range(0.2, 0.8)) / n : R.range(0.6, 1), f = rule.tipLast && k === n - 1 ? 1 : f0, t = lerp(rule.t[0], rule.t[1], f),          /* (tipLast: the last at the axis's very end, so no stem ends bare past its crystals: FLORA FANTASY 2 FIX) */ az = a0 + k * GOLDEN + R.range(-0.3, 0.3), el = rng(rule.el ?? [0.3, 0.9], R), dd = dirOn(A, t), sd = sideOf(dd), bb = cross(dd, sd);
          const out = norm(add(mul(sd, Math.cos(az)), mul(bb, Math.sin(az)))), dir = norm(add(add(mul(out, Math.cos(el)), mul(dd, Math.sin(el))), [0, rule.rise ?? 0, 0])), age = clamp((1 - f) * lerp(0.55, 1, smooth(0, 1, g)), 0, 1);
          const l = rng(rule.size, R) * lerp(ramp[1], ramp[0], age) * (0.6 + 0.4 * A.cg);
          F.crystals.push({ p: mad(pointOn(A, t), out, radiusOn(A, t) * 0.5), dir, l, w: l * rng(rule.aspect ?? 0.35, R), flat: rng(rule.flat ?? 0.4, R), twist: R.range(0, TAU), age, sides: rule.sides ?? [4, 6], leaf: rule.leaf, waist: rule.waist ?? 0.22, column: rule.column, order: R(), phase: R(), key: hash(seed, 195, ri, A.id, k), ax: A, t });
          if (rule.cluster) {          // (FLORA FANTASY 2 FIX, cluster: [least, most] crystals from the same foot, the first the biggest, the others smaller and fanned out round it, as a quartz cluster grows)
            const main = F.crystals[F.crystals.length - 1], Rc = stream(hash(seed, 197, ri, A.id, k)), m = Math.round(rng(rule.cluster, Rc)), sx = sideOf(dir), sy = cross(dir, sx);
            if (k === n - 1) main.order *= 0.4;          // (the cluster at the stem's tip kept longest, so no stem ends bare)
            for (let c = 1; c < m; c++) { const ca = Rc.range(0, TAU) + c * GOLDEN, sp = rng(rule.fan ?? [0.3, 0.6], Rc), d2 = norm(add(mul(dir, Math.cos(sp)), add(mul(sx, Math.cos(ca) * Math.sin(sp)), mul(sy, Math.sin(ca) * Math.sin(sp))))), l2 = l * rng(rule.smaller ?? [0.4, 0.75], Rc);
              F.crystals.push({ ...main, dir: d2, l: l2, w: l2 * rng(rule.aspect ?? 0.35, Rc), flat: rng(rule.flat ?? 0.4, Rc), twist: Rc.range(0, TAU), p: mad(main.p, d2, -l2 * 0.05), order: main.order, phase: Rc(),          /* (a cluster kept or left out whole as the detail drops) */ key: hash(seed, 198, ri, A.id, k, c) }); }
          }
        }
      }
    } else if (rule.type === 'vessels' && rule.on) {     // FLORA ANSWERS: a pitcher at the end of each tendril (a real pitcher plant's: the leaf's midrib runs on as a tendril, and the pitcher hangs from its end)
      const first = F.vessels.length;
      for (const A of on(rule.on)) {
        const R = stream(hash(seed, 211, ri, A.id)); if (rule.prob != null && R() > rule.prob) { if (rule.bareCurl) curlTendril(A, rule.bareCurl); continue; }          // (FLORA NEAR, `bareCurl`: a tendril that carries no pitcher is a short curl at its leaf's tip, as a real one's is, not a thread hanging down past the pitchers)
        const age = clamp(A.cg * smooth(0, 0.85, g) * R.range(0.85, 1.15), 0, 1), size = rng(rule.size, R) * lerp(rule.youngSize ?? 0.3, 1, age), r = size * rng(rule.mouth ?? 0.3, R) * lerp(0.75, 1, age), open = smooth(rule.openAt ?? 0.55, rule.openFull ?? 0.85, age);
        const prof = rule.profile || [[0.3, 0], [0.62, 0.1], [0.84, 0.3], [0.86, 0.55], [0.74, 0.78], [0.82, 0.92], [1, 1]], belly = r * Math.max(...prof.map((q) => q[0])) * lerp(0.62, 1, open);
        const S = A.pts[0], T = A.pts[A.pts.length - 1], hz = [T[0] - S[0], 0, T[2] - S[2]], hl = Math.hypot(hz[0], hz[2]), out = hl > 1e-3 ? mul(hz, 1 / hl) : norm([S[0] || 1, 0, S[2]]);
        const L = A.span, lean = rng(rule.lean ?? [0, 0.1], R), U = norm(add(UP, mul(out, Math.sin(lean))));
        if (rule.hangOnly && S[1] - (rule.hangOnly + L * 0.12) < size * 0.5) { if (rule.bareCurl) curlTendril(A, rule.bareCurl); continue; }          // (FLORA NEAR: a leaf whose tip lies too low to hang a pitcher clear of the ground carries none)
        // (where it hangs: out beyond the tendril's drop by its own belly, so the tendril comes down behind it and turns up
        // into its foot from below; one that would reach the ground stands on it, the tendril along the ground to its back)
        let p = mad(mad(S, out, belly + 0.012 + L * 0.15), [0, -1, 0], L * 0.6); const ground = !rule.hangOnly && p[1] < size * 0.35 + 0.01;
        if (ground) p = [p[0], -size * (rule.sink ?? 0.02), p[2]];
        if (rule.hangOnly) p[1] = Math.max(p[1], rule.hangOnly + L * 0.12);          // (FLORA NEAR, `hangOnly`: every pitcher hangs from its tendril, its foot this far clear of the ground and the tendril's curl under it clear too; none stands on the ground, so nothing under a pitcher reads as a stem down to the ground)
        const footR = prof[0][0] * r * lerp(0.62, 1, open), n = A.pts.length - 1, E = ground ? mad(add(p, mul(U, size * 0.03)), out, -footR * 0.7) : add(p, mul(U, size * 0.02));
        const C1 = mad(mad(S, [0, -1, 0], L * 0.45), out, L * 0.05), C2 = ground ? mad(E, out, -L * 0.3) : rule.hangOnly ? mad(mad(E, out, -L * 0.12), U, -L * 0.12) : (rule.fromBack ? mad(mad(E, out, -L * 0.3), U, -L * 0.08) : mad(E, U, -L * 0.3));          // (hangOnly: down behind the pitcher, under its foot and up into it from below, a curl the size of the foot)          // (fromBack: the tendril into the foot from behind, nothing seen under the pitcher)
        if (rule.hangOnly) { A.pts0 = A.pts; A.span0 = A.span; }
        A.pts = A.pts.map((_, i) => { const t = i / n, u = 1 - t, q = [0, 1, 2].map((c) => u * u * u * S[c] + 3 * u * u * t * C1[c] + 3 * u * t * t * C2[c] + t * t * t * E[c]); q[1] = Math.max(q[1], (A.rad[i] ?? 0.002) + 0.001); return q; });
        A.span = polyLen(A.pts);
        F.vessels.push({ p, U, back: mul(out, -1), h: size, r, prof, wall: rule.wall ?? 0.07, lip: { r: 0.08, ribs: 18, ...(rule.lip || {}) }, sides: rule.sides ?? [7, 20], leaf: rule.leaf, inside: rule.inside || {}, liquid: rule.liquid || null, lid: rule.lid ? { size: 0.8, open: 1.15, cup: 0.12, ...rule.lid } : null, floor: rule.floor ?? 0.18,
          open, age, order: R(), phase: R(), key: hash(seed, 213, ri, A.id), col: [R.range(-1, 1), R.range(-1, 1)], bark: rule.bark || 'flesh', foot: rule.foot, wings: ground ? rule.wings : rule.upperWings ?? null, full: Math.max(...[].concat(rule.size)), host: A, slant: rule.slant || null, skin: rule.skin || null });
      }
      // (FLORA NEAR, with `hangOnly`: a pitcher whose tendril runs under another pitcher or through it is not grown, its
      // tendril a bare curl, so no thread is ever seen under a pitcher that is not its own; the later one gives way)
      if (rule.hangOnly) for (let i = F.vessels.length - 1; i > first; i--) {
        const B = F.vessels[i], under = (T, P) => { const belly = P.r * Math.max(...P.prof.map((q) => q[0])); return T.host.pts.some((q) => q[1] < P.p[1] + P.h && Math.hypot(q[0] - P.p[0], q[2] - P.p[2]) < belly * 0.75); };
        const hit = F.vessels.slice(first, i).some((Av) => under(B, Av) || under(Av, B));
        if (hit) { F.vessels.splice(i, 1); B.host.pts = B.host.pts0; B.host.span = B.host.span0; if (rule.bareCurl) curlTendril(B.host, rule.bareCurl); }
      }
    } else if (rule.type === 'vessels') {     // FLORA FANTASY 2: hollow vessels standing round the plant's middle (pitchers): a wall with an inside, a rolled rim, liquid part-way down, a lid held over the mouth
      const n0 = rng(rule.n ?? 3, R0), n = Math.max(1, Math.round(n0 * Math.max(share, smooth(0, 0.6, g)))), a0 = R0.range(0, TAU), big = Math.round(rng(rule.big ?? n0, R0));          // (big: how many are full grown; the rest still growing beside them)
      for (let k = 0; k < n; k++) {
        const R = stream(hash(seed, 197, ri, k)), az = a0 + k * GOLDEN * (rule.spread ?? 1) + R.range(-0.25, 0.25), dd = rng(rule.ring ?? [0.3, 0.5], R) * lerp(0.5, 1, share), small = k >= big;
        const age = clamp((small ? R.range(0.25, 0.65) : R.range(0.9, 1)) * smooth(0, 0.85, g) + (g >= 1 ? 0 : 0), 0, 1), size = rng(rule.size, R) * lerp(rule.youngSize ?? 0.3, 1, age), out = [Math.cos(az), 0, Math.sin(az)];
        const lean = rng(rule.lean ?? [0.05, 0.15], R), U = norm(add(UP, mul(out, Math.sin(lean)))), open = smooth(rule.openAt ?? 0.55, rule.openFull ?? 0.85, age);
        F.vessels.push({ p: [out[0] * dd, -size * (rule.sink ?? 0.02), out[2] * dd], U, back: mul(out, -1), h: size, r: size * rng(rule.mouth ?? 0.3, R) * lerp(0.75, 1, age), prof: rule.profile || [[0.3, 0], [0.62, 0.1], [0.84, 0.3], [0.86, 0.55], [0.74, 0.78], [0.82, 0.92], [1, 1]],
          wall: rule.wall ?? 0.07, lip: { r: 0.08, ribs: 18, ...(rule.lip || {}) }, sides: rule.sides ?? [7, 20], leaf: rule.leaf, inside: rule.inside || {}, liquid: rule.liquid || null, lid: rule.lid ? { size: 0.8, open: 1.15, cup: 0.12, ...rule.lid } : null, floor: rule.floor ?? 0.18,
          open, age, order: k === 0 ? 0 : R(), phase: R(), key: hash(seed, 199, ri, k), col: [R.range(-1, 1), R.range(-1, 1)], bark: rule.bark || 'flesh', foot: rule.foot, wings: rule.wings, full: Math.max(...[].concat(rule.size)), slant: rule.slant || null, skin: rule.skin || null });
      }
      // (none inside another: each smaller one moved out from the bigger ones until their bellies only touch)
      const mine = F.vessels.slice(F.vessels.length - n).sort((a, b) => b.h - a.h), belly = (v) => v.r * Math.max(...v.prof.map((q) => q[0])) * lerp(0.62, 1, v.open) * 1.05 + v.r * 0.1;
      for (let pass = 0; pass < 3; pass++) for (let i = 1; i < mine.length; i++) for (let j = 0; j < i; j++) {
        const a = mine[i], b = mine[j], dx = a.p[0] - b.p[0], dz = a.p[2] - b.p[2], dd = Math.hypot(dx, dz) || 1e-3, need = belly(a) + belly(b);
        if (dd < need) { const k = (need - dd) / dd; a.p = [a.p[0] + dx * k, a.p[1], a.p[2] + dz * k]; }
      }
      if (rule.vine) pitcherVine(rule, mine, ax, seed, ri);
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
// (AUTUMN MIXED, FLORA BROADLEAF 1: a leaf with `mixes` (inAutumn, a recipe's `autumn.mix`) gives each leaf mass one of its
// colours, picked by where the mass stands, so the cards of one mass agree and the tree is patched red, orange and yellow
// as a sugar maple is; the top and the outside a little more often the first (red), as in the sun)
function mixedLeaf(L, at) {
  if (!L || !L.mixes || !at) return L;
  const h = Math.sin(at[0] * 12.9898 + at[1] * 78.233 + at[2] * 37.719) * 43758.5453, u = clamp(h - Math.floor(h) - 0.12 * Math.tanh(at[1] * 0.08 - 0.6), 0, 0.9999);
  const W = L.mixes.reduce((s, m) => s + m[2], 0); let q = u * W;
  for (const m of L.mixes) { if (q < m[2]) return { ...L, a: m[0], b: m[1] }; q -= m[2]; }
  const m = L.mixes[L.mixes.length - 1]; return { ...L, a: m[0], b: m[1] };
}
const subRect = (rect, sub) => (sub ? [lerp(rect[0], rect[2], sub[0]), lerp(rect[1], rect[3], sub[1]), lerp(rect[0], rect[2], sub[2]), lerp(rect[1], rect[3], sub[3])] : rect);

// (FLORA JOINS: the points a stem will be drawn through at this share of its pieces, as emitTube picks them, before its
// foot is moved onto its parent: so what it will cross can be known before it is drawn)
// (a neck is drawn in all its short pieces at the best tier, fewer step by step below, NECK.few from the `fine` share of a stem's pieces down, one in the far Map form: THE NECK)
const neckT = (i, n) => 1 - Math.pow(1 - i / n, NECK.tail);          // (the pieces shorter towards the head, so the last meets it nearly as the curve does)
const neckSegs = (geo, A, segShare) => {
  const m = A.pts.length - 1; let n = geo.isMap || segShare < NECK.least ? 1 : Math.min(m, Math.round(lerp(NECK.few, m, clamp((segShare - NECK.fine) / (1 - NECK.fine), 0, 1))));
  while (n < m && A.neckBase + A.neckTurn * 0.5 * Math.pow(1 / n, NECK.tail) > NECK.meet) n++;          // (more pieces only where the last would come at the head too far from behind)
  return n;
};
// BENT WHERE IT BENDS (FLORA WILLOW 2): a stem drawn in fewer pieces than it was grown in keeps, of its grown points,
// those where it turns most (the fewest-pieces line nearest the grown one: the least sum of squared distances of the
// grown points left out from the pieces drawn), not points evenly along it, which cut a long arching limb into a
// "coat-hanger" of a few straight pieces with sharp corners. A rule's `bendPlace: true`; only the weeping willow's great
// limbs have it. -> the drawn points' places along the stem (0..1, as pointOn counts), foot and tip always kept
function bentTs(A, n) {
  const P = A.pts, m = P.length - 1; if (n >= m || n < 1) return null;
  const memo = A.bentMemo || (A.bentMemo = new Map()); if (memo.has(n)) return memo.get(n);
  const err = (a, b) => { const ab = sub(P[b], P[a]), L = dot(ab, ab) || 1; let e = 0; for (let k = a + 1; k < b; k++) { const ap = sub(P[k], P[a]), d = mad(ap, ab, -clamp(dot(ap, ab) / L, 0, 1)); e += dot(d, d); } return e; };
  const best = [new Float64Array(m + 1).fill(Infinity)], from = [new Int32Array(m + 1).fill(-1)]; best[0][0] = 0;          // (best[j][i]: the least error drawing points 0..i in j pieces, the last ending at i)
  for (let j = 1; j <= n; j++) { best.push(new Float64Array(m + 1).fill(Infinity)); from.push(new Int32Array(m + 1).fill(-1)); for (let i = j; i <= m; i++) for (let a = j - 1; a < i; a++) { const e = best[j - 1][a] + err(a, i); if (e < best[j][i] - 1e-12) { best[j][i] = e; from[j][i] = a; } } }
  const ids = [m]; for (let j = n, i = m; j > 0; j--) { i = from[j][i]; ids.unshift(i); }
  const ts = ids.map((i) => i / m); memo.set(n, ts); return ts;
}
function drawnLine(geo, A, segShare) {
  const end = (geo.cutTo && geo.cutTo.get(A)) ?? A.drawTo ?? A.rule.tubeTo ?? 1, want = (A.pts.length - 1) * segsKept(A.rule, segShare, geo, A) * end, n = A.rule.neck && end >= 1 ? neckSegs(geo, A, segShare) : Math.max(1, A.level === 0 ? Math.round(want) : Math.floor(want + ((A.phase * 7.13 + 0.37) % 1)));
  if (n >= A.pts.length - 1 && end >= 1) { const out = A.pts.slice(); out.ts = A.pts.map((_, i) => i / (A.pts.length - 1)); return out; }
  if (A.rule.neck && end >= 1) { const out = []; out.ts = []; for (let i = 0; i <= n; i++) { const t = neckT(i, n); out.push(pointOn(A, t)); out.ts.push(t); } return out; }
  if (A.rule.bendPlace && end >= 1) { const ts = bentTs(A, n), out = ts.map((t) => pointOn(A, t)); out.ts = ts.slice(); return out; }          // (FLORA WILLOW 2: its points where it bends most)
  const tEnd = (geo.cutTo && geo.cutTo.get(A)) ?? A.drawTo ?? 1, out = []; out.ts = []; for (let i = 0; i <= n; i++) { out.push(pointOn(A, i / n * tEnd)); out.ts.push(i / n * tEnd); } return out;
}
// (and with its foot moved onto its parent as that will be drawn, as emitTube does it: lines, a Map of the lines so far)
function drawnLineMoved(geo, A, share, lines) {
  if (lines.has(A)) return lines.get(A);
  const L = drawnLine(geo, A, share(A)), P = A.parent && A.parent.pts && A.parent.rule.tube !== false ? A.parent : null; let out = L;
  if (P) { const Q = drawnLineMoved(geo, P, share, lines), t = Math.min(A.t, Q.ts[Q.ts.length - 1]); if (t >= A.t - 1e-6) { const sh = sub(drawnAt({ pts: Q, ts: Q.ts }, t), pointOn(P, t)); if (len(sh) > 1e-7) { out = L.map((p, i) => mad(p, sh, (1 - L.ts[i]) ** 2)); out.ts = L.ts; } } }
  lines.set(A, out); return out;
}
// THE BARK LAID TRUE (FLORA BARK 3). Round a stem the strip repeats a whole number of times (`wraps`), so it closes on
// itself without a seam; a stem that narrows up its length therefore shrinks the bark across it. Until this round the
// bark's length up the stem was set once, from the girth at the foot (with a trunk's flare, at that), so up a trunk the
// bark came out about twice as tall as wide (rigs/flora-bark3/stretch.mjs measured 1.5 to 2.4 on the big trees). Now each
// stretch of stem is laid as long as the bark is wide there (v grows by its length over the girth there, an integral up
// the grown stem), so a ridge or a plate keeps its shape from the foot to the tip, getting finer as the stem does, as a
// real tree's younger bark is. Worked out on the stem as GROWN, by how far along it each drawn ring is, so the bark
// stays put when the stem is drawn in fewer pieces (no swimming between quality levels). And a limb's bark is laid at
// the size its parent's is where it leaves it (its wraps from that), so there is no jump in size at a fork; a stem
// whose bark is another kind's than its parent's keeps its own size (BARK_SPAN). Only the UVs change: every position,
// normal, index and triangle count is as before. `tall` (BARK_TALL, or a recipe's wood.tall): a strip drawn this many
// times taller than wide, for a picture painted to be seen stretched.
const _barkLay = new WeakMap();
function barkFlare(A) { const rule = A.rule, flare = rule.flare ?? (A.level === 0 ? 1.7 : 1.25); return !A.parent && flare > 1 && A.pts[0][1] < 0.05 && A.rad[0] > 0.012 ? flare : 1; }
const barkGirthK = (rule) => rule.flat ? Math.PI * (1 + rule.flat) : TAU;          // (the girth for a radius: round, or a flat stem's ellipse as emitTube's)
function barkLay(A, recipe) {
  const src = A._src || A; let L = _barkLay.get(src); if (L && L.recipe === recipe) return L;
  const rule = src.rule, wood = { ...recipe.wood, ...(rule.wood || {}) }, bark = wood.bark || 'oak', K = barkGirthK(rule);
  // (FLORA BARK 4: a rough bark is laid at its bold size, BARK_BOLD, from the girth above the flare, and may wrap a big
  // trunk up to 15 times so an old giant's bark is the size of a young oak's; the other barks as before, from the girth
  // round the flare at the foot, up to 8 times)
  const bold = wood.bold === false ? 0 : wood.bold ?? BARK_BOLD[bark] ?? 0, most = bold ? 15 : 8, fl = bold ? 1 : barkFlare(src);
  const girth0 = rule.flat ? Math.PI * Math.max(src.rad[0] * fl, ...src.rad) * (1 + rule.flat) : TAU * src.rad[0] * fl;
  let wraps = clamp(Math.round(girth0 / (bold ? bold * Math.min(1, Math.sqrt(girth0 / (BARK_BOLD_GIRTH[bark] || 1e-9))) : BARK_SPAN[bark] || 1)), 1, most);
  const h = hostOf(src);
  if (h && h.ax.rad && h.ax.pts && h.ax.rule && h.ax.rule.tube !== false) {
    const H = barkLay(h.ax, recipe);
    if (H.bark === bark) { const sP = barkGirthK(h.ax.rule) * Math.max(radiusOn(h.ax, h.t), 1e-4) / H.wraps; wraps = clamp(Math.round(TAU * src.rad[0] * (rule.flat ? (1 + rule.flat) / 2 : 1) / sP), 1, most); }
  }
  const tall = wood.tall ?? BARK_TALL[bark] ?? 1, rMin = Math.max(1e-3, 0.12 * src.rad[0]), V = [0];
  for (let i = 1; i < src.pts.length; i++) V.push(V[i - 1] + barkRun(len(sub(src.pts[i], src.pts[i - 1])), src.rad[i - 1], src.rad[i], rMin) * wraps / (8 * tall * K));
  L = { wraps, V, tall, K, bark, recipe }; _barkLay.set(src, L); return L;
}
// ∫ ds / r along a straight piece whose radius goes linearly from r0 to r1 (never below rMin)
function barkRun(l, r0, r1, rMin) { const a = Math.max(r0, rMin), b = Math.max(r1, rMin); return Math.abs(b - a) < 1e-6 * a ? l / a : l * Math.log(b / a) / (b - a); }
// v at t along a grown stem (as pointOn counts t)
function barkV(L, t) { const n = L.V.length - 1, f = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)); return n < 1 ? 0 : L.V[i] + (L.V[i + 1] - L.V[i]) * (f - i); }
function emitTube(geo, ax, sides, segShare, recipe) {
  const rule = ax.rule, wood = { ...recipe.wood, ...(rule.wood || {}) }, bark = wood.bark || 'oak', bi = barkIndex(bark);
  let { pts, rad } = ax;
  const want = (pts.length - 1) * segsKept(rule, segShare, geo, ax) * ((geo.cutTo && geo.cutTo.get(ax)) ?? ax.drawTo ?? rule.tubeTo ?? 1), nseg = rule.neck && !(geo.cutTo && geo.cutTo.has(ax)) ? neckSegs(geo, ax, segShare) : Math.max(1, ax.level === 0 ? Math.round(want) : Math.floor(want + ((ax.phase * 7.13 + 0.37) % 1))), tEnd = geo.cutTo && geo.cutTo.has(ax) ? geo.cutTo.get(ax) : ax.drawTo != null ? ax.drawTo : rule.tubeTo != null ? rule.tubeTo : rule.stopAt != null ? lerp(rule.stopAt, 1, ax.sproutFade ?? 0) : 1;          // (stopAt: the trunk is drawn only this far up; above it the foliage hides where it would be)          // (tubeTo: a hanging strand is wood only this far down; its picture carries it on below, WILLOW)          // (allSegs: a twig drawn with all its bends at every tier, so what hangs from it sits on it: WILLOW)
  let ts = pts.map((_, i) => i / (pts.length - 1));          // (how far along the stem each drawn ring is, 0..1, as pointOn counts)
  if (nseg < pts.length - 1 || tEnd < 1) { const P = [], Rr = [], bt = rule.bendPlace && !rule.neck && tEnd >= 1 ? bentTs(ax, nseg) : null; ts = []; for (let i = 0; i <= nseg; i++) { const t = bt ? bt[i] : rule.neck && tEnd >= 1 ? neckT(i, nseg) : i / nseg * tEnd; P.push(pointOn(ax, t)); Rr.push(radiusOn(ax, t)); ts.push(t); } pts = P; rad = Rr; }
  // the root flare: a stem that stands on the ground widens into it over its bottom few hand-widths, with root bumps on a
  // thick one, and goes a little way under, so no trunk meets the ground like a pipe
  let flareRings = 0; const roots = rule.roots ?? (rule.ribs ? 0 : 5), flare = rule.flare ?? (ax.level === 0 ? 1.7 : 1.25);
  if (!ax.parent && flare > 1 && pts[0][1] < 0.05 && rad[0] > 0.012) {
    const r0 = rad[0], T0 = norm(sub(pts[1], pts[0])), first = len(sub(pts[1], pts[0])), hF = Math.min((rule.flareH ?? 3.6) * r0, first * 0.85), base = pts[0], steps = [[-0.14, 1], [0.16, 0.56], [0.5, 0.18]];
    pts = [...steps.map(([u]) => mad(base, T0, u * hF)), mad(base, T0, hF), ...pts.slice(1)];
    const k0 = hF / first * ts[1]; ts = [0, 0.16 * k0, 0.5 * k0, k0, ...ts.slice(1)];
    rad = [...steps.map(([, k]) => r0 * (1 + (flare - 1) * k)), lerp(r0, rad[1], hF / first), ...rad.slice(1)];
    flareRings = 3;
  }
  // WELDED (FLORA JOINS): a stem starts on its parent as the parent is DRAWN. A parent drawn in fewer straight pieces than
  // it was grown in cuts the corners of its own bends, and a stem grown on the bend then stood off it in the air (a marsh
  // marigold's side stems, an oak's twigs at Normal): its foot is moved onto the drawn parent, the move fading out along it
  // so its tip, and all it carries there, stays where it was grown
  const pts0 = pts, sh = footShift(geo, ax);
  if (sh) pts = pts.map((p, i) => mad(p, sh, (1 - ts[i]) * (1 - ts[i])));
  const ribs = rule.ribs ? Math.max(4, Math.round(rule.ribs * clamp(sides / 10, 0.4, 1))) : 0, around = ribs ? ribs * 2 : sides;
  const flat = rule.flat || 0, lay = barkLay(ax, recipe), wraps = ribs || lay.wraps;
  // (FLORA BARK 3: v at each ring from the stem as grown, so the bark is as long as it is wide all the way up (barkLay);
  // the flare's rings, which the grown stem has not got, laid down from the flare's top by their own drawn girth)
  const vRing = ts.map((t) => barkV(lay, t) * wraps / lay.wraps);
  for (let i = flareRings - 1; i >= 0; i--) vRing[i] = vRing[i + 1] - barkRun(len(sub(pts[i + 1], pts[i])), rad[i], rad[i + 1], 1e-3) * wraps / (8 * lay.tall * lay.K);
  let A0 = rgb(wood.a), B0 = rgb(wood.b), A1 = wood.a2 ? rgb(wood.a2) : null, B1 = wood.b2 ? rgb(wood.b2) : null; let C = [0, 0, 0];
  // (FLORA ANSWERS, a wood's `patch: { b }`: the far end of its light colour's range rides in the third colour, flagged by
  // its alpha (the shader: each copy its own place in the range, mixed further over the bark by a slow noise); a stem
  // with colours of its own, a limb's, keeps them plain)
  const patch = rule.wood && (rule.wood.a || rule.wood.b) ? rule.wood.patch : wood.patch, pRoot = patch ? 1 : 0;
  if (patch) C = rgb(patch.b);
  const blendK = wood.blendGrows && geo.sk && geo.sk.size ? Math.min(1, geo.sk.size) : 1;          // (blendGrows: the colours change at the same share of the plant's height young and old, a young cholla pale all over its few joints: FLORA DESERT)
  const yw = geo.youngWood || 0; let bI = bi;          // (YOUNG WOOD: a seedling's stem is green, a sapling's red-brown, and its own bark comes later, a birch's white last: FLORA GROW)
  if (yw > 0 && !rule.ribs && !wood.keepYoung) { const G = mix3(rgb('#4a6a2c'), rgb('#6a5236'), smooth(0.55, 0.9, 1 - yw)), H = mix3(rgb('#7a9a48'), rgb('#9a7a58'), smooth(0.55, 0.9, 1 - yw)); A0 = mix3(A0, G, yw); B0 = mix3(B0, H, yw); if (patch) C = mix3(C, H, yw); if (A1) { A1 = mix3(A1, G, yw); B1 = mix3(B1 || B0, H, yw); } if (yw > 0.45) bI = barkIndex('stem'); }
  let frame = null, length = 0; const rings = [], total = pts.reduce((s, p, i) => s + (i ? len(sub(p, pts[i - 1])) : 0), 0);
  // (FLORA BARK 4: how many copies round, carried in u for the shader, on a bark whose rows it breaks (cells.js BARK_STAGGER))
  const uW = wraps > 1 && !rule.plain && !rule.joints && BARK_STAGGER.includes(BARKS[bI]) ? BARK_WRAP_U * wraps : 0;
  if (!geo.counting && !geo.noBend) { geo.bend = nodeFor(geo, ax); geo.bend.rings = []; }          // (in the wind it bends from its foot, carried by what it grows on)
  for (let i = 0; i < pts.length; i++) {
    const T = norm(sub(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]));
    if (!frame) frame = flat && ax.wide ? ax.wide.slice() : Math.abs(T[0]) > 0.9 ? [0, 0, 1] : [1, 0, 0];          // (a flat stem's rings start along its broad way: FLORA DESERT)
    frame = norm(mad(frame, T, -dot(frame, T)));
    const side = norm(cross(T, frame));
    if (i > 0) length += len(sub(pts[i], pts[i - 1]));
    let A = A0, B = B0;
    if (A1) { const k = smooth(wood.blend[0], wood.blend[1], pts[i][1] / blendK); A = mix3(A0, A1, k); B = mix3(B0, B1 || B0, k); }
    if (wood.fade) [A, B] = fadeAt(wood.fade, fadeY(pts[i][1], blendK));
    const tt = length / total, ring = [], v = rule.plain ? 0.37 + tt * 0.012 : rule.joints ? (tt + 0.03 * Math.sin(tt * 11 + ax.phase * 20) + 0.014 * Math.sin(tt * 29 + ax.phase * 7)) * rule.joints / 8 : vRing[i];          // (joints at uneven gaps)
    geo.bendS = geo.bend && !geo.counting && !geo.noBend ? paramOn(ax, pts0[i]).t : tt * tEnd; if (geo.bend && geo.bend.rings && !geo.counting && !geo.noBend) geo.bend.rings.push(geo.bendS);          // (how far along the stem a ring is, counted as a joint on it is, so the two agree)
    fxMark(geo, 'wood', ax, tt * tEnd);          // (FLORA FANTASY 1: a stem's glow and what it does, ring by ring, so a glow can grow toward its tip)
    for (let k = 0; k <= around; k++) {
      const ang = k / around * TAU + (rule.spin ? rule.spin * tt * TAU : 0), dir = flat ? norm(add(mul(frame, Math.cos(ang) * flat), mul(side, Math.sin(ang)))) : add(mul(frame, Math.cos(ang)), mul(side, Math.sin(ang))), at = flat ? add(mul(frame, Math.cos(ang)), mul(side, Math.sin(ang) * flat)) : dir;          // (flat: an ellipse, its normal square to its rim)
      const rj = ribs ? Math.sin(k * 12.9898 + ax.phase * 78.233) * 43758.5453 : 0; let r = rad[i] * (ribs ? 1 - (rule.ribDepth ?? 0.16) * (k % 2 ? 0 : 0.7 + 0.6 * (rj - Math.floor(rj))) : 1);          // (ribs of uneven depth)
      if (rule.knobs && i > 0) { const kn = Math.sin(((k % around) + 1) * 12.9898 + (i + 1) * 78.233 + ax.phase * 437.585) * 43758.5453; r *= 1 + rule.knobs * ((kn - Math.floor(kn)) * 2 - 1); }          // (FLORA FANTASY 2 FIX, knobs: a lumpy stem, each corner of each ring a little in or out, a stony coral's knobbly branches)
      if (i < flareRings && roots && around >= 7) r *= 1 + [0.75, 0.34, 0.1][i] * Math.pow(Math.max(0, Math.cos(roots * 0.5 * (ang + ax.phase * TAU))), 3) * (0.6 + 0.4 * Math.sin(ang * 3.1 + ax.phase * 9));          // (root bumps)
      ring.push(geo.vert(mad(pts[i], at, r), dir, uW + bI * 16 + k / around * wraps, v + (ribs ? 0.05 * Math.sin(k * 2.4 + ax.phase * 9) : 0), A, B, C, i < flareRings ? (rule.footShade || [0.5, 0.72, 0.9])[i] : 1, 0, pRoot, 0, ax.phase, 1, 2));          // (darker where it meets the soil)
    }
    rings.push(ring);
  }
  // (spin: turns of the stem's ribs and bark about it from foot to top, a twisted olive trunk: FLORA BROADLEAF 1)
  for (let i = 0; i < rings.length - 1; i++) for (let k = 0; k < around; k++) { const a = rings[i][k], b = rings[i][k + 1], c = rings[i + 1][k], d = rings[i + 1][k + 1]; geo.tri(a, b, c, true); geo.tri(b, d, c, true); }
  geo.wood.set(ax, { pts, rad, ts, sides: around, ribs: !!ribs, bend: geo.bend && geo.bend.rings ? geo.bend : null });
  if (geo.joins) { const h = hostOf(ax); if (h) geo.joins.push({ kind: ax.tag === '_spur' ? 'stalk' : 'stem', tag: ax.tag, ax, host: h, foot: pts[0], own: rad[0] }); }
  if (rule.cap) {          // a rounded top (a cactus arm, a cut stem): one more ring drawn in, then the tip
    const last = pts.length - 1, T = norm(sub(pts[last], pts[last - 1])), h = rad[last] * (rule.cap === true ? 0.7 : rule.cap), ring = rings[rings.length - 1], v = vRing[last];
    let side = norm(cross(T, frame)), mid = [], kc = A1 ? smooth(wood.blend[0], wood.blend[1], pts[last][1] / blendK) : 0, Ac = A1 ? mix3(A0, A1, kc) : A0, Bc = A1 ? mix3(B0, B1 || B0, kc) : B0; if (wood.fade) [Ac, Bc] = fadeAt(wood.fade, fadeY(pts[last][1], blendK));          // (the cap in the colours of the stem's top, where its colours change up its height: FLORA DESERT)
    for (let k = 0; k <= around; k++) {
      const ang = k / around * TAU, dir = add(mul(frame, Math.cos(ang)), mul(side, Math.sin(ang) * (flat || 1))), r = rad[last] * 0.68 * (ribs ? 1 - (rule.ribDepth ?? 0.16) * (k % 2 ? 0 : 1) : 1);
      mid.push(geo.vert(add(mad(pts[last], dir, r), mul(T, h * 0.62)), norm(add(flat ? norm(add(mul(frame, Math.cos(ang) * flat), mul(side, Math.sin(ang)))) : dir, T)), uW + bi * 16 + k / around * wraps, v + 0.01, Ac, Bc, C, 1, 0, 0, 0, ax.phase, 1, 2));
    }
    const top = geo.vert(mad(pts[last], T, h), T, uW + bi * 16 + 0.5, v + 0.02, Ac, Bc, C, 1, 0, 0, 0, ax.phase, 1, 2);
    if ((around <= 4 && rule.flat == null) || (rule.forkCone && geo.forked && geo.forked.has(ax))) for (let k = 0; k < around; k++) geo.tri(ring[k], ring[k + 1], top, true);          // (forkCone: a stem that forks at its tip closes it with one low cone, hidden by its forks: FLORA FANTASY 2 FIX)          // (a thin stem drawn in four sides or fewer: its cap one cone, a cholla's many joints at the cheap tiers: FLORA DESERT)
    else for (let k = 0; k < around; k++) { geo.tri(ring[k], ring[k + 1], mid[k], true); geo.tri(ring[k + 1], mid[k + 1], mid[k], true); geo.tri(mid[k], mid[k + 1], top, true); }
  }
  geo.bendS = null; fxEnd(geo);
}

function emitCard(geo, card, crown, scale, cupped, uv, leaf) {
  const cm = geo.sk && geo.sk.centreOf && geo.sk.centreOf.get(card.of || card.clump), off = cm && cm.host && !geo.isMap ? shiftAt(geo, cm.host.ax, cm.host.t) : null;          // (not in the Map form: its cards stand for the crown, not for twigs, and its wood is a line or two)          // (a leaf mass grown along a stem rides on the stem as drawn: FLORA JOINS)
  const sn = geo.snap && geo.snap.get(card.of || card.clump), off2 = sn ? (off ? add(off, sn) : sn) : off;
  const { r, u } = card, w = card.w * scale, h = card.h * scale, c0 = off2 ? add(card.c, off2) : card.c, c = card.keepTop ? mad(c0, u, (card.h - h) * 0.5) : c0, r0 = uv[card.cell],          // (keepTop: a card grown as the detail drops grows down from its top, so the plant keeps its height, a lavender's spikes: FLORA SHRUBS FIX)
   rect = card.flip ? [r0[2], r0[1], r0[0], r0[3]] : r0, faceN = norm(cross(r, u)), L0 = mixedLeaf(card.leaf || leaf, card.clump || card.c), [A, B, C] = tones(L0.fade ? fadeLeaf(L0, fadeY(c[1], fadeK(geo.sk))) : L0, card.col), ids = [];
  const addV = (cx, cy, lift) => {
    const p = add(add(mad(c, r, cx * w * 0.5), mul(u, cy * h * 0.5)), mul(faceN, lift));
    const n = card.conifer ? norm([p[0] * 0.75 / (len([p[0], 0, p[2]]) || 1), 0.62, p[2] * 0.75 / (len([p[0], 0, p[2]]) || 1)]) : crownNormal(p, crown, card.clump, faceN, card.lump);
    const [ao, outer] = crownShade(p, crown, card.clump, card.lump);
    return geo.vert(p, n, lerp(rect[0], rect[2], cx * 0.5 + 0.5), lerp(rect[1], rect[3], 0.5 - cy * 0.5), A, B, C, (card.bright != null ? lerp(card.bright, 1, ao) : ao) * (card.ao ?? 1), outer, 0, card.flutter ?? (0.55 + 0.45 * Math.abs(cx * cy)), card.phase, 0, 3);
  };
  geo.card = c; geo.face = faceN; if (!geo.counting && !geo.noBend) geo.bend = cardLink(geo.sk, card);
  if (geo.joins) geo.joins.push({ kind: card.fruit ? 'fruit' : card.blossom ? 'blossom' : 'leaves', card, w, h });
  fxMark(geo, 'leaves', cm && cm.host ? cm.host.ax : null, 1); const was = [geo.tag, geo.glow]; if (card.fruit) { geo.tag = 3; geo.glow = card.glow ?? 0; } else if (card.blossom) { geo.tag = 1; geo.glow = card.glow ?? 0; }          // (blossom by the cardful is flower, its fruit fruit: for a tint and a glow)
  for (const [cx, cy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(addV(cx, cy, 0));
  const cup = cupped ? (card.cup ?? 0) * Math.min(w, h) : 0;
  if (cup === 0) { geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); }
  else { const mid = addV(0, 0, cup); for (let i = 0; i < 4; i++) geo.tri(ids[i], ids[(i + 1) % 4], mid); }
  geo.card = null; geo.tag = was[0]; geo.glow = was[1]; fxEnd(geo);
}

// a conifer branch spray: a drooping roof-shaped strip from the trunk outwards
function emitSpray(geo, s0, crown, segments, widthScale, uv, leaf) {
  const s = seatSpray(geo, s0), rect = uv[s.cell], side = norm(cross(UP, s.dir)), rows = [], [A, B, C] = tones(leaf, s.col);
  if (!geo.counting && !geo.noBend) geo.bend = sprayLink(geo.sk, s);          // (in the wind: a branch of its own from the trunk; its needles ruffle about its spine)
  if (geo.joins) geo.joins.push({ kind: 'spray', host: nearestHost(geo.sk, s.base, true), foot: s.base });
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
  if (s.tent && segments === 1) { const a = rows[0][1]; geo.tri(a, rows[1][0], rows[1][1]); geo.tri(a, rows[1][1], rows[1][2]); return; }          // (FLORA NEAR, `tent`: a spray in one piece drawn as two triangles from its foot, a roof that narrows to the trunk, for half the cost of a whole roof: twice as many sprays at a cheap tier)
  for (let i = 0; i < segments; i++) for (let j = 0; j < 2; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], d = rows[i + 1][j + 1]; geo.tri(a, c, b); geo.tri(b, c, d); }
}

// (FLORA JOINS: a spray's foot is grown a set way out from the trunk's line, which a young or thin trunk does not reach;
// it is moved in, the whole spray with it, until it sits just inside the trunk as drawn there. Where the trunk is not
// drawn so high, it stays: the crown's core holds it, as before)
function seatSpray(geo, s) {
  const h = geo.wood.size && geo.sk ? nearestHost(geo.sk, s.base, true) : null, w = h && geo.wood.get(h.ax); if (!w || h.t > w.ts[w.ts.length - 1] + 1e-6) return s;
  const i = Math.max(0, w.ts.findIndex((t) => t >= h.t) - 1), j = Math.min(w.ts.length - 1, i + 1), f = w.ts[j] > w.ts[i] ? clamp((h.t - w.ts[i]) / (w.ts[j] - w.ts[i]), 0, 1) : 0;
  const c = drawnAt(w, h.t), r = lerp(w.rad[i], w.rad[j], f) * 0.6, v = sub(s.base, c), d = len(v); if (d <= r) return s;
  return { ...s, base: add(c, mul(v, r / d)) };
}

// a frond: its picture laid along the axis, folded up a little along the rib like a shallow V
function emitFrond(geo, fr, segShare, folded, uv, leaf, step) {
  const ax = fr.ax, rect = uv[fr.cell], n = Math.max(2, step ? step((ax.pts.length - 1) * segShare, ax.phase) : Math.round((ax.pts.length - 1) * segShare)), [A, B, C] = tones(fr.leaf || leaf, fr.col), rows = [];
  if (geo.flat) geo.flat.add(ax);          // (FLORA NEAR: a flat axis, `tube: false`, is drawn as its frond)
  if (geo.joins && hostOf(ax)) geo.joins.push({ kind: 'frond', host: fr.from > 0 && ax.rule.tube !== false && ax.pts ? { ax, t: fr.from } : hostOf(ax), foot: moved(geo, pointOn(ax, fr.from || 0), ax, fr.from || 0) });          // (a frond from part way along its own drawn stalk, a heliconia's, is joined to that stalk: FLORA JUNGLE)
  let ownRows = false; if (!geo.counting && !geo.noBend) { geo.bend = nodeFor(geo, ax); if (!geo.bend.rings) { geo.bend.rings = []; ownRows = true; } }          // (in the wind it bends along its rib; its leaflets ruffle about the rib; its rows are its rings, as a stem's, unless it is drawn along a stem that has its own)
  for (let i = 0; i <= n; i++) {
    const u01 = i / n, t = (fr.from || 0) + (1 - (fr.from || 0)) * u01, p = moved(geo, pointOn(ax, t), ax, t), T = dirOn(ax, Math.min(0.999, t));
    geo.bendS = t; geo.card = p; geo.face = [0, 0, 0]; if (ownRows) geo.bend.rings.push(t); fxMark(geo, 'frond', ax, u01);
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
  geo.bendS = null; geo.card = null; fxEnd(geo);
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
  if (!geo.counting && !geo.noBend) geo.bend = nodeFor(geo, ax);
  if (geo.flat) geo.flat.add(ax);
  if (geo.joins && hostOf(ax)) geo.joins.push({ kind: 'strand', host: hostOf(ax), foot: moved(geo, pointOn(ax, 0), ax, 0) });
  if (st.open) { emitOpenStrand(geo, st, ts, w, u0, u1, r0, A, B, C); return; }
  const nrm = norm(add(faceN, [0, 0.35, 0])), rows = [];
  for (const t of ts) {
    const p = moved(geo, pointOn(ax, t), ax, t); geo.bendS = t; geo.card = p; geo.face = faceN;
    // (shade: a strand deep inside the curtain, near the trunk, is darker, and a strand's tip lighter than its top, as a
    // real willow is bright at its outer curtain and dark and bluish within)
    const cr = geo.sk && geo.sk.crown, deep = st.open ? 0.85 : cr ? smooth(0.15, 0.95, Math.hypot(p[0] - cr.c[0], p[2] - cr.c[2]) / Math.max(0.1, cr.r[0])) : 1, ao = clamp(0.15 + 0.7 * deep + 0.15 * t, 0, 1);
    rows.push([-1, 1].map((j) => geo.vert(mad(p, S, j * w * 0.5), nrm, lerp(u0, u1, 0.5 + j * 0.5), lerp(r0[1], r0[3], t), A, B, C, ao, 1, 0, 0, ax.phase, 0, 1)));
  }
  geo.bendS = null; geo.card = null;
  for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1]; geo.tri(a[0], b[0], a[1]); geo.tri(a[1], b[0], b[1]); }
}
// A STRAND UP A CANE IN THE OPEN (CHOLLA OCOTILLO): an ocotillo's leafy cane leans out, and a strip swung to the viewer
// as a willow's hanging one is would swing off its cane; so two strips crossed along it instead, as a cholla's joint cards
// are, one square to the way it leans and one across that, each row on the cane as drawn, lit alike all over
function emitOpenStrand(geo, st, ts, w, u0, u1, r0, A, B, C) {
  const ax = st.ax, P = ts.map((t) => moved(geo, pointOn(ax, t), ax, t)), along = norm(sub(P[P.length - 1], P[0])), S1 = norm(cross(UP, st.out)), S2 = norm(cross(along, S1));
  for (const S of [S1, S2]) {
    const nrm = norm(add(cross(S, along), [0, 0.5, 0])), rows = [];
    ts.forEach((t, i) => { geo.bendS = t; geo.card = P[i]; geo.face = [0, 0, 0]; rows.push([-1, 1].map((j) => geo.vert(mad(P[i], S, j * w * 0.5), nrm, lerp(u0, u1, 0.5 + j * 0.5), lerp(r0[1], r0[3], t), A, B, C, 0.85 + 0.15 * t, 1, 0, 0, ax.phase, 0, 1))); });
    for (let i = 0; i < rows.length - 1; i++) { const a = rows[i], b = rows[i + 1]; geo.tri(a[0], b[0], a[1]); geo.tri(a[1], b[0], b[1]); }
  }
  geo.bendS = null; geo.card = null;
}

// where a leaf's midline is, t along it: out along its direction, drooping (a parabola); or, for an arching blade
// (`arch`, radians: a pampas grass blade that rises steeply and curls over, the bend gathering toward its tip: FLORA
// GROUND FIX), turned down in its own upright plane by arch * t * t
function leafAt(lf, t) {
  if (!lf.arch) return add(mad(lf.p, lf.dir, lf.l * t), [0, -lf.droop * lf.l * t * t, 0]);
  const d = lf.dir, hz = Math.hypot(d[0], d[2]), h = hz > 1e-6 ? [d[0] / hz, 0, d[2] / hz] : [1, 0, 0], e0 = Math.atan2(d[1], hz), n = 8;
  let x = 0, y = 0; for (let i = 0; i < n; i++) { const s = (i + 0.5) / n * t, th = e0 - lf.arch * s * s; x += Math.cos(th); y += Math.sin(th); }
  const k = lf.l * t / n; return [lf.p[0] + h[0] * x * k, Math.max(lf.p[1] + y * k, Math.min(lf.p[1], 0.02)), lf.p[2] + h[2] * x * k];          // (a tip that curls down to the ground lies on it, never under it)
}
// one leaf from its stalk: a card that droops along its length
function emitLeaf(geo, lf, bent, uv, leaf) {
  if (lf.ax && !lf.pad) { const q = moved(geo, lf.p, lf.ax, lf.t); if (q !== lf.p) lf = { ...lf, p: q }; }          // (on its stem as drawn: FLORA JOINS)
  const rect = subRect(uv[lf.cell], lf.sub), [A, B, C] = tones(lf.leaf || leaf, lf.col), d = lf.dir;
  let S = sideOf(d); let N = norm(cross(S, d)); if (N[1] < 0) { N = mul(N, -1); S = mul(S, -1); }
  if (lf.N0) { const c = cross(d, lf.N0); S = len(c) > 1e-4 ? norm(c) : sideOf(d); N = norm(cross(S, d)); if (dot(N, lf.N0) < 0) { N = mul(N, -1); S = mul(S, -1); } }          // (FLORA VINES: a leaf facing out of its support)
  const ct = Math.cos(lf.twist), st = Math.sin(lf.twist); S = add(mul(S, ct), mul(N, st)); N = norm(cross(S, d)); if (lf.N0 ? dot(N, lf.N0) < 0 : N[1] < 0) N = mul(N, -1);
  const steps = lf.arch ? (bent ? 4 : 2) : bent ? 2 : 1, rows = [], sg = lf.arch && dot(cross(S, d), N) < 0 ? -1 : 1;          // (an arching blade in two pieces at the least, so it always curls over)
  if (geo.joins && lf.ax) geo.joins.push({ kind: 'leaf', host: { ax: lf.ax, t: lf.t }, foot: lf.p, leaf: { ...lf, S, steps } });
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, lf.ax ? { ax: lf.ax, t: lf.t } : null, lf.p, lf.l, BEND.leaf, d, lf.phase); geo.card = lf.p; geo.face = [0, 0, 0]; }          // (in the wind: on its stem where it grows, bending a little on its stalk, fluttering about it)
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = leafAt(lf, t), row = [];
    geo.bendS = t; fxMark(geo, 'leaf', lf.ax, t);
    const nr = lf.arch ? norm(mul(cross(S, norm(sub(leafAt(lf, Math.min(1, t + 0.02)), leafAt(lf, Math.max(0, t - 0.02))))), sg)) : lf.even ? N : norm(add(N, mul(d, 0.3 * t)));          // (an even pad lies flat and is lit flat: FLORA JUNGLE FIX)
    for (const j of [-1, 1]) row.push(geo.vert(mad(p, S, j * lf.w * 0.5), nr, lerp(rect[0], rect[2], 0.5 + j * 0.5), lerp(rect[3], rect[1], t), A, B, C, 1, 1, 0, t, lf.phase, 0, 1));
    rows.push(row);
  }
  geo.bendS = null; geo.card = null; fxEnd(geo);
  for (let i = 0; i < steps; i++) { const a = rows[i][0], b = rows[i][1], c = rows[i + 1][0], e = rows[i + 1][1]; geo.tri(a, b, c); geo.tri(b, e, c); }
}

// a ring of branchlets as a shallow funnel round the stem
function emitFan(geo, fan, sides, uv, leaf) {
  if (fan.ax) { const q = moved(geo, fan.p, fan.ax, fan.t); if (q !== fan.p) fan = { ...fan, p: q }; }
  const rect = uv[fan.cell], [A, B, C] = tones(fan.leaf || leaf, fan.col), d = fan.d, S = sideOf(d), Bv = cross(d, S), cu = (rect[0] + rect[2]) / 2, cv = (rect[1] + rect[3]) / 2, ru = (rect[2] - rect[0]) / 2, rv = (rect[3] - rect[1]) / 2;
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, fan.ax ? { ax: fan.ax, t: fan.t } : null, fan.p, fan.r, BEND.fan, d, fan.phase); geo.card = fan.p; geo.face = [0, 0, 0]; }
  if (geo.joins && fan.ax) geo.joins.push({ kind: 'fan', host: { ax: fan.ax, t: fan.t }, foot: fan.p });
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
  const key = cr.of || cr.p, sn = cr.brush && geo.snap && geo.snap.get(key);
  if (cr.ax) { const q = moved(geo, cr.p, cr.ax, cr.t); if (q !== cr.p) cr = { ...cr, p: q }; }
  if (sn) cr = { ...cr, p: add(cr.p, sn) };          // (a needle tuft snapped in to the crown at the far tiers, FLORA JOINS)
  const rect = subRect(uv[cr.cell], cr.sub), [A, B, C] = tones(cr.leaf || leaf, cr.col), d = cr.d, S0 = sideOf(d), B0 = cross(d, S0);
  const right = add(mul(S0, Math.cos(cr.yaw)), mul(B0, Math.sin(cr.yaw))), fwd = cross(right, d), rows = [];
  if (cr.brush) { geo.card = mad(cr.p, d, cr.h * (0.5 - cr.sink)); geo.face = fwd; }          // (a needle tuft swings to face the viewer, like a leaf card)
  else { geo.card = cr.p; geo.face = [0, 0, 0]; }          // (a blade flutters about its foot)
  // (in the wind a blade bends from its foot; a needle shoot or a cone at a stem's end rides on the stem and bends a little)
  if (!geo.counting && !geo.noBend) { let host = cr.ax ? { ax: cr.ax, t: cr.t } : null; if (sn) { let bd = Infinity; for (const A of geo.wood.keys()) if (A.pts) { const r = paramOn(A, cr.p); if (r.d < bd) { bd = r.d; host = { ax: A, t: r.t }; } } }          // (a tuft snapped in rides on the wood it was snapped to)
    geo.bend = partLink(geo.sk, host, cr.p, cr.h, cr.brush ? BEND.brush : cr.ax ? BEND.head : BEND.blade, d, cr.phase); if (sn) geo.bend.snapped = true; }
  if (geo.joins && cr.ax) geo.joins.push({ kind: cr.brush ? 'needles' : 'cross', host: { ax: cr.ax, t: cr.t }, foot: cr.p, reachUp: cr.h * 0.5, tuft: cr.brush ? { key, centre: mad(cr.p, d, cr.h * (0.5 - cr.sink)), reach: 0.5 * Math.max(cr.w, cr.h) } : null });
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, p = add(mad(cr.p, d, cr.h * t - cr.sink * cr.h), mul(fwd, (cr.off || 0) + cr.lean * cr.h * t * t)), row = [];
    geo.bendS = Math.max(0, t - cr.sink); fxMark(geo, 'cross', cr.ax, t);
    const nn = cr.nrm || norm(add(mul(d, cr.up), mul(fwd, (1 - cr.up) * (1 + 0.25 * t))));          // (up: 1 = lit like the ground it stands on)
    for (const j of [-1, 1]) row.push(geo.vert(mad(p, right, j * cr.w * 0.5), nn, lerp(rect[0], rect[2], 0.5 + j * 0.5), lerp(rect[3], rect[1], t), A, B, C, 1, 1, cr.root, t * t, cr.phase, 0, 1));
    rows.push(row);
  }
  for (let i = 0; i < steps; i++) { const a = rows[i][0], b = rows[i][1], c = rows[i + 1][0], e = rows[i + 1][1]; geo.tri(a, b, c); geo.tri(b, e, c); }
  geo.card = null; geo.bendS = null; if (cr.order === 0) fxDisc(geo, mad(cr.p, d, cr.h * (0.5 - cr.sink)), cr.w * 0.45); fxEnd(geo);          // (a hovering head of crossed cards: one shadow, under its first card)
}

// a flower head: a slightly cupped card facing along `d`, and a second picture behind it
function emitFace(geo, fc, cupped, uv, leaf) {
  if (fc.ax) { const q = moved(geo, fc.p, fc.ax, fc.t); if (q !== fc.p) fc = { ...fc, p: q }; }
  const d = fc.d, S = sideOf(d), U = cross(d, S);
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, fc.ax ? { ax: fc.ax, t: fc.t } : null, fc.p, fc.size, BEND.head, d, fc.phase); geo.card = fc.p; geo.face = [0, 0, 0]; }          // (in the wind: on its stem's end, nodding a little)
  if (geo.joins && fc.ax) geo.joins.push({ kind: 'face', host: { ax: fc.ax, t: fc.t }, foot: fc.p, head: { p: fc.p, D: d, size: fc.size, depth: fc.size * 0.15 } });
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

// A BOWL LEAF (FLORA JUNGLE): a round leaf from above, its picture laid flat across it, the stalk under its middle; the
// middle lowest, the rim raised and waved, in one or two rings of a fan as the detail allows (a lotus leaf)
function emitBowl(geo, bw, d, uv, leaf) {
  if (bw.ax) { const q = moved(geo, bw.p, bw.ax, bw.t); if (q !== bw.p) bw = { ...bw, p: q }; }
  const U = bw.U; let S = sideOf(U); { const c = Math.cos(bw.turn), s = Math.sin(bw.turn), B0 = cross(U, S); S = norm(add(mul(S, c), mul(B0, s))); } const Bv = cross(U, S);
  const sides = Math.max(5, Math.round(lerp(bw.sides[0], bw.sides[1], d))), rings = d >= 0.25 ? 2 : 1, rect = uv[bw.cell], [A, B, C] = tones(bw.leaf || leaf, bw.col);
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, bw.ax ? { ax: bw.ax, t: bw.t } : null, bw.p, bw.r * 2, BEND.leaf, U, bw.phase); geo.card = bw.p; geo.face = [0, 0, 0]; }
  if (geo.joins && bw.ax) geo.joins.push({ kind: 'leaf', host: { ax: bw.ax, t: bw.t }, foot: bw.p });
  const at = (k, a) => { const f = k / rings, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), hgt = bw.deep * bw.r * Math.pow(f, 1.5) + (k === rings ? bw.wave * bw.r * Math.sin(bw.waves * a + bw.wph) : 0), slope = bw.deep * 1.5 * Math.sqrt(f);
    return geo.vert(add(mad(bw.p, o, bw.r * f), mul(U, hgt + 0.002)), norm(add(U, mul(o, -slope * 0.7))), lerp(rect[0], rect[2], 0.5 + 0.5 * f * Math.cos(a)), lerp(rect[1], rect[3], 0.5 + 0.5 * f * Math.sin(a)), A, B, C, 1, 1, 0, 0.1 + 0.6 * f, bw.phase, 0, 1); };
  const mid = geo.vert(add(bw.p, mul(U, 0.002)), U, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, A, B, C, 1, 1, 0, 0.1, bw.phase, 0, 1), R = [];
  for (let k = 1; k <= rings; k++) { const row = []; for (let j = 0; j < sides; j++) row.push(at(k, j / sides * TAU)); R.push(row); }
  for (let j = 0; j < sides; j++) geo.tri(mid, R[0][j], R[0][(j + 1) % sides]);
  for (let k = 1; k < rings; k++) for (let j = 0; j < sides; j++) { const a = R[k - 1][j], b = R[k - 1][(j + 1) % sides], c = R[k][j], e = R[k][(j + 1) % sides]; geo.tri(a, c, b); geo.tri(b, c, e); }
  geo.card = null;
}
// an old leaf base on a trunk: a wedge that stands out at its top, a sloping front and a cut end
function emitShingle(geo, sh, recipe, sides) {
  const ax = sh.ax, wood = { ...recipe.wood, ...(sh.wood || {}) }, bi = barkIndex(wood.scaleBark || 'fibre'), p0 = moved(geo, pointOn(ax, sh.t), ax, sh.t), d = dirOn(ax, sh.t), r = radiusOn(ax, sh.t);
  const S0 = sideOf(d), B0 = cross(d, S0), out = add(mul(S0, Math.cos(sh.az)), mul(B0, Math.sin(sh.az))), tan = cross(d, out);
  const k = 0.82 + 0.3 * sh.tone, A = rgb(wood.scaleA || wood.a).map((v) => clamp(v * k, 0, 255)), B = rgb(wood.scaleB || wood.b).map((v) => clamp(v * k, 0, 255)), cut = rgb(wood.cut || '#b89a6a').map((v) => clamp(v * k, 0, 255)), C = [0, 0, 0];
  const base = mad(p0, out, r * 0.94), hw = sh.w * 0.5, upv = add(mul(d, Math.cos(sh.tilt)), mul(out, Math.sin(sh.tilt)));
  // a diamond: its point low on the trunk, widest half-way up and standing off it, its top standing off most (the cut end, paler)
  const nf = norm(add(mul(out, 0.85), mul(d, -0.5))), u0 = bi * 16 + sh.tone * 0.5, v0 = sh.tone * 3, mixc = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
  const V = (p, n, u, v, a, b, ao) => geo.vert(p, n, u, v, a, b, C, ao, 0, 0, 0, 0.5, 1, 2);
  if (!geo.counting && !geo.noBend) { geo.bend = nodeFor(geo, ax); geo.bendS = sh.t; }          // (it rides on the trunk where it sits)
  const mid = mad(base, upv, sh.h * 0.5), a = V(mad(base, upv, -sh.h * 0.15), nf, u0 + 0.15, v0, A, B, 0.42), b = V(mad(mad(mid, tan, hw), out, sh.lift * 0.7), nf, u0 + 0.3, v0 + 0.03, A, B, 0.85);
  const c = V(mad(mad(base, upv, sh.h), out, sh.lift), nf, u0 + 0.15, v0 + 0.06, mixc(A, cut), mixc(B, cut), 1), e = V(mad(mad(mid, tan, -hw), out, sh.lift * 0.7), nf, u0, v0 + 0.03, A, B, 0.85);
  geo.tri(a, b, c, true); geo.tri(a, c, e, true); void sides; geo.bendS = null;
}
// a flower with depth (see the 'flower' rule): petals, each a small card tilted its own way; a raised middle; a green cup behind
function emitFlower(geo, fl, d, uv, leaf, recipe) {
  if (fl.ax) { const q = moved(geo, fl.p, fl.ax, fl.t); if (q !== fl.p) fl = { ...fl, p: q }; }
  const D = fl.d, S = sideOf(D), U = cross(D, S), R = fl.size / 2, rd = R * fl.disc, c = mad(fl.p, D, fl.size * 0.17),          // (the head stands forward of its stalk's end, on the cup, so the petals that tilt back clear the stalk)
  [A, B, C] = tones(fl.leaf || leaf, null);
  if (!geo.counting && !geo.noBend) geo.bend = partLink(geo.sk, fl.ax ? { ax: fl.ax, t: fl.t } : null, fl.p, fl.size, BEND.head, D, fl.phase);          // (in the wind: on its stem's end, nodding a little)
  if (geo.joins && fl.ax) geo.joins.push({ kind: 'face', host: { ax: fl.ax, t: fl.t }, foot: fl.p, head: { p: fl.p, D, size: fl.size, depth: fl.size * 0.3 } });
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
  if (b.ax) { const q = moved(geo, b.p, b.ax, b.t); if (q !== b.p) b = { ...b, p: q }; }
  if (!geo.counting && !geo.noBend) geo.bend = hostLink(geo.sk, b.ax ? { ax: b.ax, t: b.t } : nearestHost(geo.sk, b.p), b.p);          // (it rides on its branch's end)
  if (geo.joins && b.ax) geo.joins.push({ kind: b.fruit ? 'fruit' : 'blob', host: { ax: b.ax, t: b.t }, foot: b.p, own: b.r * Math.min(1, b.flat), ball: { p: b.p, r: b.r * Math.min(1, b.flat) } });
  const R = stream(b.key), V = ICO_V.map((v) => { const k = b.r * R.range(0.8, 1.2); return [b.p[0] + v[0] * k, b.p[1] + v[1] * k * b.flat, b.p[2] + v[2] * k]; });
  ICO_F.forEach((f, i) => facet(geo, [V[f[0]], V[f[1]], V[f[2]]], b.leaf || leaf, hash(b.key, i)));
}
// FLORA GROUND: a solid dome turned on a lathe round `up`: its top from the rim in to the middle, in its own bark strip (a cap's
// skin, moss), and under it the gills from the rim in to the stalk (the plain 'stem' strip, its lines run out from the
// middle as gills do); `arc` < 1 turns only that share of the way round, facing `out` (a bracket on a trunk). Fewer sides and
// rings as the detail drops. It rides on its stalk or trunk in the wind; on the ground it is still.
function emitDome(geo, dm, d, leaf) {
  if (dm.ax) { const q = moved(geo, dm.p, dm.ax, dm.t); if (q !== dm.p) dm = { ...dm, p: q }; }
  if (!geo.counting && !geo.noBend) geo.bend = dm.ax ? hostLink(geo.sk, { ax: dm.ax, t: dm.t }, dm.p) : null;
  if (geo.joins && dm.ax) geo.joins.push({ kind: 'cap', host: { ax: dm.ax, t: dm.t }, foot: dm.hangTip ? [dm.p[0], clamp(dm.hangTip[1], dm.p[1] - dm.h * 0.7, dm.p[1] + dm.h * 0.7), dm.p[2]] : dm.p,          /* (a hanging fruit: its stalk ends in it, on its axis, wherever the fruit came to rest: FLORA CROPS) */ own: dm.r * 0.5, ball: { p: mad(dm.p, dm.up, dm.h * 0.25), r: dm.r * 0.7 }, ballSkip: dm.ax });          // (its own stalk ends inside it, as it should; any other stem through it is a fault)
  const R = stream(dm.key), sides = dm.ribSides && dm.ribs ? dm.ribs * Math.max(1, Math.round(lerp(dm.ribSides[0], dm.ribSides[1], d * (dm.grown ?? 1)) + ((dm.key >>> 3) % 997) / 997 - 0.5)) : Math.max(dm.arc < 1 ? 3 : 4, Math.round(lerp(dm.sides[0], dm.sides[1], d * (dm.grown ?? 1)) * (dm.arc < 1 ? Math.max(0.5, dm.arc) : 1) + ((dm.key >>> 3) % 997) / 997 - 0.5)), U = dm.up;          // (ribSides: so many corners to each rib, a corner on every rib, FLORA FANTASY 2 FIX)          // (each its own step: the sides of many domes do not all step up at once, so a triangle budget is met closely; a young one, small, has fewer)
  let S = dm.out ? norm(sub(dm.out, mul(U, dot(dm.out, U)))) : sideOf(U); if (!dm.out) { const c = Math.cos(dm.turn), s = Math.sin(dm.turn), B0 = cross(U, S); S = norm(add(mul(S, c), mul(B0, s))); }
  const Bv = cross(U, S), a0 = dm.arc < 1 ? -dm.arc * Math.PI : 0, span = dm.arc * TAU, wob = Array.from({ length: sides + 1 }, (_, i) => (i === sides && dm.arc >= 1 ? 0 : R.range(-1, 1)));
  if (dm.arc >= 1) wob[sides] = wob[0];
  if (dm.lobes) { const L = Math.max(2, Math.round(rng(dm.lobes, R))), p1 = R.range(0, TAU), p2 = R.range(0, TAU), k2 = R.range(0.25, 0.5);          // (FLORA FANTASY 2 FIX, lobes: the outline in a few soft lobes, round between, never a ragged edge of one corner in, the next out)
    for (let j = 0; j <= sides; j++) { const a = a0 + j / sides * span; wob[j] = (Math.sin(L * a + p1) + k2 * Math.sin((L + 1) * a + p2)) / (1 + k2); } }
  const ribF = (a) => (dm.ribShape === 'point' ? Math.pow(Math.abs(Math.sin(a * dm.ribs / 2)), dm.ribPow ?? 1) : 1 - Math.pow(Math.abs(Math.sin(a * dm.ribs / 2)), dm.ribPow ?? 0.3));          // (how far in from the rib line the skin lies at angle a: 0 on a rib; 'point' (FLORA FANTASY 2 FIX) a sharp point on each rib and a round dip between)
  if (dm.rosette) { emitRosette(geo, dm, d, leaf, { R, S, Bv, U, sides }); return; }
  const dj = ((dm.key >>> 5) % 991) / 991, thin = (prof, under) => (under && d < 0.2 + 0.2 * dj ? [prof[0], prof[prof.length - 1]] : d >= 0.3 + 0.3 * dj || prof.length <= 3 ? prof : prof.filter((_, i) => i === 0 || i === prof.length - 1 || i % 2 === 0));          // (every other ring at the low tiers; the gills one ring)
  const ribUp = (a, q0) => dm.ribLift * dm.r * ribF(a) * q0 * q0;          // (FLORA FANTASY 2, ribLift: the rim between two ribs curls up, an umbrella's scallops)
  const surface = (prof, barkName, A, B, ao, down) => {
    const bi = barkIndex(barkName), circ = TAU * dm.r * dm.arc, wraps = clamp(Math.round(circ / (BARK_SPAN[barkName] || 1)), 1, 8), vSpan = 8 * circ / wraps, rows = [];
    let along = 0;
    prof.forEach((q, i) => {
      if (i > 0) along += Math.hypot((q[0] - prof[i - 1][0]) * dm.r, (q[1] - prof[i - 1][1]) * dm.h);
      const nb = prof[Math.min(prof.length - 1, i + 1)], pb = prof[Math.max(0, i - 1)], dr = (nb[0] - pb[0]) * dm.r, dh = (nb[1] - pb[1]) * dm.h, row = [];
      const nr = down ? -dh : dh, nu = down ? dr : -dr, nl = Math.hypot(nr, nu) || 1;
      for (let j = 0; j <= sides; j++) {
        const a = a0 + j / sides * span, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), rr = q[0] * dm.r * (1 + dm.wavy * wob[j] * q[0]) * (dm.ribs ? 1 - dm.ribDepth * ribF(a) * Math.min(1, q[0] * 1.3) : 1);
        const p = add(mad(dm.p, o, rr), dm.ribLift ? mul(U, q[1] * dm.h + ribUp(a, q[0])) : mul(U, q[1] * dm.h)), n = norm(add(mul(o, nr / nl + (down ? 0.7 : 0)), mul(U, nu / nl))), span0 = BARK_SPAN[barkName] || 1;
        const uu = dm.planar ? bi * 16 + 8 + clamp(Math.cos(a) * rr / span0, -7.5, 7.5) : bi * 16 + j / sides * wraps * dm.arc + 0.0001, vv = dm.planar ? Math.sin(a) * rr / span0 / 8 : along / vSpan;
        row.push(geo.vert(p, q[0] < 1e-4 ? (down ? mul(U, -1) : U) : n, uu, vv, A, B, [0, 0, 0], ao, 0, 0, 0, 0.5, 1, 2));
      }
      rows.push(row);
    });
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < sides; j++) {
      const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], e = rows[i + 1][j + 1], tip = prof[i + 1][0] < 1e-4;
      if (down) { geo.tri(a, c, b, true); if (!tip) geo.tri(b, c, e, true); } else { geo.tri(a, b, c, true); if (!tip) geo.tri(b, e, c, true); }
    }
  };
  const [A, B] = tones(dm.leaf || leaf, [R.range(-1, 1), 0]);
  fxMark(geo, 'dome', dm.ax, 1, dm.key);
  const tuck = geo.fxR && geo.fxR.visit && geo.fxR.visit.how === 'tuck' && fxHas(geo.fxR.visit, 'dome', dm.ax), card0 = geo.card, face0 = geo.face;
  if (tuck && !geo.counting) { geo.card = dm.p; geo.face = [0, 0, 0]; }          // (FLORA FANTASY 2: a tucking dome's corners know its foot, so it can draw in toward it)
  const loose = geo.fxR && geo.fxR.float && geo.fxR.float.away && (geo.fxR.hover || []).some((r) => r.free && fxHas(r, 'dome', dm.ax));
  if (loose && !geo.counting) { geo.card = dm.p; geo.face = [0, 0, 0]; }          // (FLORA ANSWERS: a free globe that can drift away knows its middle, so it can shrink to it as it goes and swell from it as a new one grows)
  const tag0 = geo.tag; if (dm.part === 'cap') geo.tag = PART_CAP;          // (FLORA ANSWERS, a domes rule's part 'cap': its top is a part of its own, that a copy's look may colour, a mushroom's cap)
  surface(thin(dm.top), dm.bark, A, B, 1, false);
  geo.tag = tag0;
  if (dm.under && dm.underside && dm.open >= 0.3) {          // (a closed button's gills are hidden: its plain underside until it opens)
    const [GA, GB] = tones(dm.gills || dm.leaf || leaf, [R.range(-1, 1), 0]); fxEnd(geo); fxMark(geo, 'gills', dm.ax, 1, dm.key); undersideOf(geo, dm, d, { S, Bv, U, sides, wob, a0, span, ribUp, ribF }, GA, GB, surface, thin); }
  else if (dm.under && !(dm.underside && dm.underside.noSkin)) { const [GA, GB] = tones(dm.gills || dm.leaf || leaf, [R.range(-1, 1), 0]); surface(thin(dm.under, true), dm.underBark || 'flesh', GA, GB, 0.8, true); }
  if ((tuck || loose) && !geo.counting) { geo.card = card0; geo.face = face0; }
  fxDisc(geo, mad(dm.p, dm.up, dm.h * 0.3), dm.r); fxEnd(geo);          // (FLORA FANTASY 1: a hovering dome's shadow under it)
}
// FLORA FANTASY 2 FIX: A POLYP, a domes rule's `rosette: { n: [least, most], mouth, width, reach }`: a small rosette of
// short tentacles round a low mouth, each tentacle a narrow tapering blade out from the mouth and curving up to a blunt
// tip, in the dome's colours (leaf.a at the foot, leaf.b at the tips). Marked as a dome, so a dome's glow and the tuck
// (fx.visit how 'tuck') work on it as on any dome. Fewer tentacles as the detail drops.
function emitRosette(geo, dm, d, leaf, F) {
  const { R, S, Bv, U } = F, ro = dm.rosette, nr = ro.n || [4, 8], [A, B] = tones(dm.leaf || leaf, [R.range(-1, 1), 0]), bi = barkIndex(dm.bark === 'cap' ? 'cap' : 'flesh');
  const n = Math.max(3, Math.round(lerp(nr[0], nr[1], d) + ((dm.key >>> 3) % 997) / 997 - 0.5)), mouth = ro.mouth ?? 0.3, w0 = (ro.width ?? 0.2) * dm.r, reach = ro.reach ?? 1;
  fxMark(geo, 'dome', dm.ax, 1, dm.key);
  const tuck = geo.fxR && geo.fxR.visit && geo.fxR.visit.how === 'tuck' && fxHas(geo.fxR.visit, 'dome', dm.ax), card0 = geo.card, face0 = geo.face;
  if (tuck && !geo.counting) { geo.card = dm.p; geo.face = [0, 0, 0]; }
  const at = (o, rr, hh) => add(mad(dm.p, o, rr * dm.r), mul(U, hh * dm.h)), V = (p, nn, A1, B1, v) => geo.vert(p, nn, bi * 16 + 0.3 + v * 0.2, v * 0.05, A1, B1, [0, 0, 0], 0.6 + 0.4 * v, 0, 0, 0, 0.5, 1, 2);
  const top = V(at(S, 0, 0.32), U, A, A, 0), ring = [];
  for (let i = 0; i < n; i++) { const a = dm.turn + i / n * TAU, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))); ring.push(V(at(o, mouth, 0.12), norm(add(U, o)), A, A, 0)); }
  for (let i = 0; i < n; i++) geo.tri(ring[i], ring[(i + 1) % n], top, true);
  for (let i = 0; i < n; i++) {
    const a = dm.turn + (i + 0.5) / n * TAU + R.range(-0.25, 0.25), o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), t = add(mul(S, -Math.sin(a)), mul(Bv, Math.cos(a))), k = reach * R.range(0.8, 1.15), nn = norm(add(mul(U, 0.8), mul(o, 0.45)));
    const b = at(o, mouth * 0.8, 0.14), m = at(o, lerp(mouth, 1, 0.55) * k, 0.5 * k), tp = V(at(o, 0.9 * k, 1.0 * k), nn, B, B, 1);
    const b0 = V(mad(b, t, -w0), nn, A, A, 0), b1 = V(mad(b, t, w0), nn, A, A, 0);
    if (d < (Array.isArray(ro.oneBelow) ? lerp(ro.oneBelow[0], ro.oneBelow[1], ((dm.key >>> 9) % 983) / 983) : ro.oneBelow ?? -1)) { geo.tri(b0, b1, tp, true); continue; }          // (oneBelow: below this detail each tentacle one tapering triangle; [from, to]: each polyp its own step, so a budget is met closely)
    const m0 = V(mad(m, t, -w0 * 0.6), nn, A, B, 0.6), m1 = V(mad(m, t, w0 * 0.6), nn, A, B, 0.6);
    geo.tri(b0, b1, m1, true); geo.tri(b0, m1, m0, true); geo.tri(m0, m1, tp, true);
  }
  if (tuck && !geo.counting) { geo.card = card0; geo.face = face0; }
  fxEnd(geo);
}
// FLORA FANTASY 2: A CAP WITH AN UNDERSIDE OF ITS OWN. A domes rule's `underside: { kind, n, depth, a, b, rib, width }`
// draws the cap's underside as its own surface, in its own colours, made to be seen from below by someone walking under
// a big one, and marked 'gills' so it can glow on its own (fx.glow [{ what: 'gills' }]) while the top does not:
//   'gills': n thin blades from the stalk out to the rim, hanging `depth` (a share of the cap's radius) at their deepest,
//            half-way out; their edges in the light colour (b), the clefts between in the dark (a), the edges glowing
//            most; fewer, coarser blades at the cheaper tiers
//   'pores': a close grid of pores, light rims round dark holes (a bolete's sponge)
//   'ribs':  the plain underside of a thin cap with n ribs standing below it from the stalk to the rim, an umbrella's
//            (the rule's own `ribs` set where; `ribDepth`, `ribPow` and `ribLift` scallop the rim between them)
// Its rim meets the top's rim exactly, at every tier.
function undersideOf(geo, dm, d, F, GA, GB, surface, thin) {
  const u = dm.underside, { S, Bv, U, sides, wob, a0, span, ribUp, ribF } = F, kind = u.kind || 'gills', bi = barkIndex(dm.underBark || 'flesh');
  const A = u.a ? rgb(u.a) : GA.map((v) => v * 0.55), B = u.b ? rgb(u.b) : GB, g0 = geo.glow;
  if (kind === 'ribs') {
    if (!u.noSkin) { geo.glow = g0 * (u.skinGlow ?? 1); surface(thin(dm.under, true), dm.underBark || 'flesh', GA, GB, 0.8, true); geo.glow = g0; }          // (noSkin: no skin of its own under the ribs, the top's thin skin seen from both sides; skinGlow: how much of the glow the skin between the ribs takes: FLORA FANTASY 2 FIX)          // (skinGlow: how much of the glow the skin between the ribs takes; 0, only the ribs glow: FLORA FANTASY 2 FIX)
    if (d < (u.from ?? 0)) { geo.glow = g0; return; }
    const n = u.n || dm.ribs || 8, prof = dm.under, M = d >= 0.45 ? prof.length : 2, P = M === prof.length ? prof : [prof[0], prof[prof.length - 1]], RC = u.rib ? rgb(u.rib) : A;
    // (a point of the skin's own ring at angle a: on the chord between its two corners, as the skin is drawn, so a rib ends at the rim and never past it)
    const skinAt = (q, a) => { const f = ((a - a0) / span) * sides, j = clamp(Math.floor(f), 0, sides - 1), w = f - j, pt = (jj) => { const b = a0 + jj / sides * span, ob = add(mul(S, Math.cos(b)), mul(Bv, Math.sin(b))), rr = q[0] * dm.r * (1 + dm.wavy * wob[jj] * q[0]) * (dm.ribs ? 1 - dm.ribDepth * ribF(b) * Math.min(1, q[0] * 1.3) : 1); return add(mad(dm.p, ob, rr), mul(U, q[1] * dm.h + (dm.ribLift ? ribUp(b, q[0]) : 0))); }; return lerp3(pt(j), pt(j + 1), w); };
    for (let k = 0; k < n; k++) {
      const a = a0 + (dm.ribShape === 'point' ? 2 * k : 2 * k + 1) * Math.PI / (dm.ribs || n), o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), t = add(mul(S, -Math.sin(a)), mul(Bv, Math.cos(a))), L = [], C = [], Rr = [];
      const PP = u.tips && !(d < (u.flatBelow ?? -1)) ? [[1 + u.tips * 0.3, P[0][1] - u.tips * 3.5 * dm.r / Math.max(1e-3, dm.h)], ...P] : P;          // (tips: each rib runs on past the rim, a thin point that hangs)
      PP.forEach((q, i) => {
        const c0 = q[0] > 1 ? mad(add(mad(skinAt([1, P[0][1]], a), o, (q[0] - 1) * dm.r), mul(U, (q[1] - P[0][1]) * dm.h)), U, 0) : mad(skinAt(q, a), U, -0.004 * dm.r), ek = q[0] > 1 ? 0.25 : u.tips && q[0] > 1 - 1e-6 ? 0.55 : 1, w = (u.width ?? 0.03) * dm.r * (ek < 1 ? ek : (0.5 + 0.5 * (1 - q[0])) * Math.min(1, (1 - q[0]) * 8)), hh = (u.depth ?? 0.04) * dm.r * (ek < 1 ? ek * 0.6 : (0.35 + 0.65 * (1 - q[0])) * Math.min(1, (1 - q[0]) * 5)), down = mul(U, -1);
        geo.glow = g0;
        L.push(geo.vert(mad(c0, t, -w), norm(add(down, mul(t, -0.6))), bi * 16 + 0.2, i * 0.3, RC, RC, [0, 0, 0], 0.7, 0, 0, 0, 0.5, 1, 2));
        C.push(geo.vert(mad(c0, U, -hh), down, bi * 16 + 0.25, i * 0.3, RC, RC, [0, 0, 0], 0.9, 0, 0, 0, 0.5, 1, 2));
        Rr.push(geo.vert(mad(c0, t, w), norm(add(down, mul(t, 0.6))), bi * 16 + 0.3, i * 0.3, RC, RC, [0, 0, 0], 0.7, 0, 0, 0, 0.5, 1, 2));
      });
      if (d < (u.flatBelow ?? -1)) for (let i = 0; i + 1 < PP.length; i++) { geo.tri(L[i], L[i + 1], Rr[i], true); geo.tri(Rr[i], L[i + 1], Rr[i + 1], true); }          // (flatBelow: below this detail each rib a flat strip, half the triangles: FLORA FANTASY 2 FIX)
      else for (let i = 0; i + 1 < PP.length; i++) { geo.tri(L[i], L[i + 1], C[i], true); geo.tri(C[i], L[i + 1], C[i + 1], true); geo.tri(C[i], C[i + 1], Rr[i], true); geo.tri(Rr[i], C[i + 1], Rr[i + 1], true); }
    }
    geo.glow = g0; return;
  }
  // (the underside's rings, as the top's would be: its own outline sampled at more rings for the blades' curve)
  const src = dm.under, dd = d + (((dm.key >>> 5) % 997) / 997 - 0.5) * d * (1 - d), M = dd >= 0.5 ? 5 : dd >= 0.3 ? 4 : dd >= 0.12 ? 3 : 2, prof = [];
  for (let i = 0; i < M; i++) { const f = i / (M - 1) * (src.length - 1), k = Math.min(src.length - 2, Math.floor(f)), w = f - k; prof.push([lerp(src[k][0], src[k + 1][0], w), lerp(src[k][1], src[k + 1][1], w)]); }
  const want = (u.n ?? 28) * (kind === 'gills' ? 2 : 1) * lerp(0.35, 1, d);
  // (the columns: every corner of the top's ring, and the rest spread along its sides, so the rims meet and the count
  // grows smoothly with the detail, not by a whole round of the ring at a time)
  let W = Math.max(sides, Math.round(want)); if (kind === 'gills' && W % 2) W++;
  const at0 = []; for (let j = 0; j < sides; j++) { const kj = Math.round(W * (j + 1) / sides) - Math.round(W * j / sides); for (let k = 0; k < kj; k++) at0.push([j, k / kj]); } at0.push([sides - 1, 1]);
  const cols = at0.length - 1, q1 = prof[prof.length - 1][0], circ = TAU * dm.r * dm.arc, wraps = clamp(Math.round(circ / (BARK_SPAN[dm.underBark || 'flesh'] || 1)), 1, 8), vSpan = 8 * circ / wraps, rows = [];
  let along = 0;
  prof.forEach((q, i) => {
    if (i > 0) along += Math.hypot((q[0] - prof[i - 1][0]) * dm.r, (q[1] - prof[i - 1][1]) * dm.h);
    const nb = prof[Math.min(prof.length - 1, i + 1)], pb = prof[Math.max(0, i - 1)], dr = (nb[0] - pb[0]) * dm.r, dh = (nb[1] - pb[1]) * dm.h, nl = Math.hypot(dh, dr) || 1;
    const base = [];          // (the ring as the top's: the same sum, so the rims meet)
    for (let j = 0; j <= sides; j++) {
      const a = a0 + j / sides * span, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), rr = q[0] * dm.r * (1 + dm.wavy * wob[j] * q[0]) * (dm.ribs ? 1 - dm.ribDepth * ribF(a) * Math.min(1, q[0] * 1.3) : 1);
      base.push([add(mad(dm.p, o, rr), mul(U, q[1] * dm.h + (dm.ribLift ? ribUp(a, q[0]) : 0))), norm(add(mul(o, -dh / nl + 0.7), mul(U, dr / nl)))]);
    }
    const s = clamp((1 - q[0]) / Math.max(1e-3, 1 - q1), 0, 1), env = kind === 'gills' ? Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * s)), 0.6) * (u.depth ?? 0.12) * dm.r : 0, row = [];
    for (let c = 0; c <= cols; c++) {
      const [j, f] = at0[c], P = lerp3(base[j][0], base[j + 1][0], f), N = norm(lerp3(base[j][1], base[j + 1][1], f)), edge = kind === 'gills' ? c % 2 === 0 : (c + i) % 2 === 0;
      const at = edge && env > 0 && q[0] > 1e-4 ? mad(P, U, -env) : P, uu = bi * 16 + c / cols * wraps * dm.arc + 0.0001;
      geo.glow = edge ? g0 : g0 * 0.05;
      row.push(geo.vert(at, q[0] < 1e-4 ? mul(U, -1) : N, uu, along / vSpan, edge ? B : A, edge ? B : A, [0, 0, 0], edge ? 0.9 : 0.45, 0, 0, 0, 0.5, 1, 2));
    }
    rows.push(row);
  });
  for (let i = 0; i + 1 < rows.length; i++) for (let c = 0; c < cols; c++) {
    const a = rows[i][c], b = rows[i][c + 1], e = rows[i + 1][c], g = rows[i + 1][c + 1], tip = prof[i + 1][0] < 1e-4;
    geo.tri(a, e, b, true); if (!tip) geo.tri(b, e, g, true);
  }
  geo.glow = g0;
}
// FLORA FANTASY 2: A CRYSTAL LEAF: a flat crystal from its foot on the stem, faceted: a short point into the stem, widest
// a little way out (`waist`), narrowing a little, then drawn to a point; its section a flattened polygon (4 to 6 sides by
// the detail), sharp at its two thin edges. Each corner carries how thin the crystal is there (its edges, its point), for
// the glass (fx.glass): light through it, tinted, more where it is thin. Old crystals deep in colour (leaf.a), young
// ones clear (leaf.b); leaf.c the colour of its flashes at the edges. Rigid: it rides on its stem in the wind.
function emitCrystal(geo, cr, d) {
  if (cr.ax) { const q = moved(geo, cr.p, cr.ax, cr.t); if (q !== cr.p) cr = { ...cr, p: q }; }
  const D = cr.dir; let X = sideOf(D); const Y0 = cross(D, X), c = Math.cos(cr.twist), s = Math.sin(cr.twist); X = norm(add(mul(X, c), mul(Y0, s))); const Y = cross(D, X);
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, cr.ax ? { ax: cr.ax, t: cr.t } : null, cr.p, cr.l, BEND.leaf * 0.12, D, cr.phase); geo.card = cr.p; geo.face = [0, 0, 0]; }
  if (geo.joins && cr.ax) geo.joins.push({ kind: 'leaf', host: { ax: cr.ax, t: cr.t }, foot: cr.p });
  const L = cr.leaf || {}, old = rgb(L.a || '#2a1a6a'), young = rgb(L.b || '#a8d8ff'), A = mix3(young, old, Math.pow(cr.age, 0.7)).map(Math.round), B = mix3(young, old, cr.age * 0.75).map(Math.round), C = rgb(L.c || '#ffffff');
  const e = ((cr.key >>> 3) % 997) / 997, sides = Math.max(3, Math.round(lerp(cr.sides[0], cr.sides[1], smooth(0.2, 0.8, d)) + e - 0.5)), mid = d >= (cr.column ? 0.04 + 0.2 * e : 0.3 + 0.4 * e),          // (each its own step: the crystals of a shrub do not all gain a side, or their middle, at once, so a triangle budget is met closely)
    clear = lerp(0.55, 0.12, cr.age), bi = barkIndex('flesh');
  const ring = (along, k, thinK) => { const c0 = mad(cr.p, D, cr.l * along), out = []; for (let j = 0; j < sides; j++) { const a = (j + 0.5 * (sides % 2)) / sides * TAU, ca = Math.cos(a), sa = Math.sin(a), q = add(mad(c0, X, ca * cr.w * 0.5 * k), mul(Y, sa * cr.w * 0.5 * k * cr.flat)), n = norm(add(mul(X, ca), mul(Y, sa / Math.max(0.2, cr.flat))));
    out.push(geo.vert(q, n, bi * 16 + j / sides, along, A, B, C, 1, 0, clamp(clear + thinK * Math.pow(Math.abs(ca), 4), 0, 1), 0, cr.phase, 1, 2)); } return out; };
  fxMark(geo, 'crystal', cr.ax, cr.t, cr.key);
  const foot = geo.vert(mad(cr.p, D, -cr.l * 0.04), mul(D, -1), bi * 16, 0, A, B, C, 0.8, 0, clear * 0.5, 0, cr.phase, 1, 2);
  const r1 = ring(cr.column && !mid ? 0.6 : cr.waist, 1, 0.35), r2 = mid ? ring(cr.waist + (1 - cr.waist) * (cr.column ?? 0.5), cr.column ? 0.94 : 0.82, 0.45) : null;          // (column: a straight prism to its point, as a quartz grows)
  const tip = geo.vert(mad(cr.p, D, cr.l), D, bi * 16 + 0.5, 1, A, B, C, 1, 0, 1, 0, cr.phase, 1, 2);
  for (let j = 0; j < sides; j++) { const j1 = (j + 1) % sides; geo.tri(foot, r1[j1], r1[j], true);
    if (r2) { geo.tri(r1[j], r1[j1], r2[j], true); geo.tri(r1[j1], r2[j1], r2[j], true); geo.tri(r2[j], r2[j1], tip, true); } else geo.tri(r1[j], r1[j1], tip, true); }
  fxEnd(geo); geo.card = null;
}
// FLORA FANTASY 2: A VESSEL, turned on a lathe round its own up (a pitcher): its outer wall from the foot up to the rim
// (`prof`: [radius as a share of the mouth's, height as a share of the vessel's] from the foot up), a rolled rim (lip,
// ribbed in light and dark), the inner wall back down to its floor, darkening with depth and veined, a floor, the liquid
// part-way down (`liquid`: its level, a share of the depth above the floor), and a lid held over the mouth on a hinge at
// the back of the rim (`lid`: its size, a share of the mouth; `open`, radians from shut; `cup`), its underside in the
// inside's colours. A young one is slimmer, its lid shut down on its mouth. Each mouth is told to the game: growPlant's
// `mouths` (its middle, which way is up, how wide, how deep, where the liquid stands), so something can fall in, sit in
// it or drink from it; the library does nothing to a visitor itself.
function emitVessel(geo, v, d0, leaf, uv) {
  const d = clamp(d0 + (((v.key >>> 3) % 997) / 997 - 0.5) * 0.3 - (1 - Math.sqrt(v.h / (v.full || v.h))) * 0.5, 0, 1);          // (each its own steps, the small ones a little behind: a pitcher's rings and sides do not all change at once)
  const U = v.U, Bk = norm(sub(v.back, mul(U, dot(v.back, U)))), T = cross(U, Bk), S = Bk, Bv = T, H = v.h, Rm = v.r, lw = v.lip.r * Rm, wall = v.wall * Rm, R = stream(v.key);
  const sides = Math.max(5, Math.round(lerp(v.sides[0], v.sides[1], d) * clamp(Math.sqrt(v.h / (v.full || v.h)), 0.45, 1))), bi = barkIndex(v.bark), [OA, OB] = tones(v.leaf || leaf, v.col), I = v.inside, inA = rgb(I.a || '#e8d0a0'), inB = rgb(I.b || '#3a0a10'), vein = rgb(I.vein || '#8a1020'), lipA = rgb(v.lip.a || '#6a1020'), lipB = rgb(v.lip.b || '#c8606a');
  if (!geo.counting && !geo.noBend) { geo.bend = partLink(geo.sk, v.host ? { ax: v.host, t: 1 } : null, v.p, H, BEND.leaf * 0.05, U, v.phase); geo.card = v.p; geo.face = [0, 0, 0]; }          // (FLORA ANSWERS: one on a tendril rides on it in the wind)
  const slim = lerp(0.62, 1, v.open), RT = v.prof[v.prof.length - 1][0] * Rm * slim, sl = v.slant ? v.slant.rise * Rm : 0, sl0 = v.slant ? (v.slant.from ?? 0.6) * H : 0;
  // (FLORA NEAR, `slant`: the mouth an oblique oval, its rim rising toward the back where the lid hinges, as a real pitcher's:
  // the wall's top leant over by a plane, fading out below `from`, so rim, inside and lid all follow; `rise` in mouth radii)
  const tilt = (r, y, a) => (sl ? smooth(sl0, H, y) * sl * (0.5 + 0.5 * r * Math.cos(a) / RT) : 0);
  const at = (r, y, a) => add(add(v.p, mul(U, y + tilt(r, y, a))), add(mul(S, Math.cos(a) * r), mul(Bv, Math.sin(a) * r)));
  const pick = (P, M) => (M >= P.length ? P : M <= 2 ? [P[0], P[P.length - 1]] : Array.from({ length: M }, (_, i) => P[Math.round(i * (P.length - 1) / (M - 1))]));          // (M of a profile's rings, its first and last kept)
  const prof = pick(v.prof, Math.round(lerp(4, v.prof.length, smooth(0, 0.75, d)))), circ = TAU * Rm, wraps = clamp(Math.round(circ / (BARK_SPAN[v.bark] || 1)), 1, 8), vSpan = 8 * circ / wraps;
  // (pic, FLORA NEAR 2: [u0, v0, u1, v1] of a leaf picture laid once round the surface and once up it, drawn as a leaf is,
  // its third colour (`colour`'s C) in the picture's lines: a trumpet's veins as lines, not a wash between corners)
  const lathe = (pts, colour, aoOf, nOf, down, pic) => {          // (pts: [r, y] from where the surface starts; colour(i, j) -> [A, B, C]; one ring a point)
    const rows = [], nf = geo.noFade; if (pic) geo.noFade = true;
    pts.forEach((q, i) => { const row = []; for (let j = 0; j <= sides; j++) { const a = j / sides * TAU, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), [ca, cb, cc] = colour(i, j), nn = nOf(i, o);
      row.push(pic ? geo.vert(at(q[0], q[1], a), nn, lerp(pic[0], pic[2], j / sides), lerp(pic[1], pic[3], clamp((q[1] - pic[4]) / Math.max(1e-6, H - pic[4]), 0, 1)), ca, cb, cc, aoOf(i), 0, 0, 0, v.phase, 0, 0)
        : geo.vert(at(q[0], q[1], a), nn, bi * 16 + j / sides * wraps + 0.0001, q[1] / vSpan, ca, cb, [0, 0, 0], aoOf(i), 0, 0, 0, v.phase, 1, 0)); } rows.push(row); });
    geo.noFade = nf;
    for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < sides; j++) { const a = rows[i][j], b = rows[i][j + 1], c = rows[i + 1][j], e = rows[i + 1][j + 1]; if (down) { geo.tri(a, c, b, true); geo.tri(b, c, e, true); } else { geo.tri(a, b, c, true); geo.tri(b, e, c, true); } }
    return rows;
  };
  const slope = (P, i) => { const nb = P[Math.min(P.length - 1, i + 1)], pb = P[Math.max(0, i - 1)]; return [nb[1] - pb[1], -(nb[0] - pb[0])]; };          // (out and up of the wall's own slope)
  // the outer wall, foot to rim
  fxMark(geo, 'vessel', null, 1, v.key);
  const OP = prof.map((q) => [q[0] * Rm * slim, q[1] * H]), FT = v.foot ? rgb(v.foot) : null, up01 = (i) => i / (OP.length - 1);
  // (FLORA NEAR, `skin`: the top of the wall another colour from `from` up, veined: every other column of corners toward
  // the vein colour and every other ring a little, a white-topped trumpet pitcher's net of red veins as seen from a step away)
  const SK = v.skin, skA = SK && rgb(SK.a), skB = SK && rgb(SK.b), skV = SK && rgb(SK.vein || '#8a1a1a');
  const outCol = (i, j) => { const base = FT ? [mix3(FT, OA, smooth(0, 0.7, up01(i))), mix3(FT.map((x) => x * 1.5), OB, smooth(0, 0.7, up01(i)))] : [OA, OB]; if (!SK) return base;
    const f = smooth(SK.from ?? 0.55, SK.full ?? 0.8, OP[i][1] / H), ve = f * (SK.veins ?? 0.6) * ((j % 2 ? 1 : 0.25) * 0.75 + (i % 2 ? 0.25 : 0)); return [mix3(mix3(base[0], skA, f), skV, ve), mix3(mix3(base[1], skB, f), skV, ve * 0.6)]; };
  const outAo = (i) => lerp(0.55, 1, i / (OP.length - 1)), outN = (i, o) => { const [sr, sy] = slope(OP, i), l = Math.hypot(sr, sy) || 1; return norm(add(mul(o, sr / l), mul(U, sy / l))); };
  // (skin.lines, FLORA NEAR 2: the game's maker saw the white-topped trumpet's veins blend into a pink wash; in the photos
  // they are distinct dark lines. The wall is drawn with a picture of veins (a leaf picture, `lines`, laid once round, and
  // up the skin from where it begins: below that its first row), the wall's colours as the leaf's two and the vein colour
  // as its third, the veins fading in as the skin does, so they are lines at every distance. No more triangles.)
  const linesUV = SK && SK.lines && uv && uv[SK.lines];
  if (linesUV) lathe(OP, (i, j) => { const base = FT ? [mix3(FT, OA, smooth(0, 0.7, up01(i))), mix3(FT.map((x) => x * 1.5), OB, smooth(0, 0.7, up01(i)))] : [OA, OB], f = smooth(SK.from ?? 0.55, SK.full ?? 0.8, OP[i][1] / H), B = mix3(base[1], skB, f);
    return [mix3(base[0], skA, f), B, mix3(mix3(base[0], [0, 0, 0], 0.35), skV, smooth(0, 0.6, f))]; }, outAo, outN, false, [...linesUV, (SK.from ?? 0.55) * H]);          // (the lines dark green where the wall is green, dark red up the white top, as in the photos)
  else lathe(OP, outCol, outAo, outN, false);
  // its wings: two fringed ridges down its front, as a pitcher's
  if (v.wings && d >= 0.2) for (let k = 0; k < (v.wings.n ?? 2); k++) {
    const aw = Math.PI + (k ? 1 : -1) * (v.wings.apart ?? 0.5), o = add(mul(S, Math.cos(aw)), mul(Bv, Math.sin(aw))), base = [], tipW = [];
    OP.forEach((q, i) => { if (i === 0 || i === OP.length - 1) return; const f = up01(i), w = (v.wings.w ?? 0.12) * Rm * Math.sin(Math.PI * Math.min(1, f * 1.1)) * (i % 2 ? 1 : 0.7);
      base.push(geo.vert(at(q[0] * 0.98, q[1], aw), o, bi * 16 + 0.5, q[1] / 2, OA, OB, [0, 0, 0], 0.8, 0, 0, 0, v.phase, 1, 0)); tipW.push(geo.vert(add(at(q[0], q[1], aw), mul(o, w)), o, bi * 16 + 0.6, q[1] / 2, OA, OB, [0, 0, 0], 0.9, 0, 0, 0, v.phase, 1, 0)); });
    for (let i = 0; i + 1 < base.length; i++) { geo.tri(base[i], base[i + 1], tipW[i + 1], true); geo.tri(base[i], tipW[i + 1], tipW[i], true); }
  }
  // the rim: a roll turned over from the outer wall's top to the inside, ribbed light and dark all round
  const Rr = OP[OP.length - 1][0], ribs = Math.max(3, Math.round(v.lip.ribs * lerp(0.4, 1, d))), lipN = Math.round(lerp(2, 5, smooth(0.05, 0.6, d))), LP = [];
  for (let k = 0; k < lipN; k++) { const ph = -Math.PI / 2 + k / (lipN - 1) * Math.PI * 1.5; LP.push([Rr + lw * Math.cos(ph), H + lw + lw * Math.sin(ph)]); }
  const ribOf = (j) => 0.5 + 0.5 * Math.cos(j / sides * TAU * ribs);
  fxEnd(geo); fxMark(geo, 'lip', null, 1, v.key);
  lathe(LP, (i, j) => { const k = ribOf(j); return [mix3(lipA, lipB, k * 0.8), mix3(lipA, lipB, 0.3 + k * 0.7)]; }, () => 1, (i, o) => { const ph = -Math.PI / 2 + i / (lipN - 1) * Math.PI * 1.5; return norm(add(mul(o, Math.cos(ph)), mul(U, Math.sin(ph)))); }, false);
  fxEnd(geo);
  // the inside: from the rim's inner edge down the wall to the floor, darker the deeper, veined
  fxMark(geo, 'inside', null, 1, v.key);
  const floorY = H * v.floor, depth = H + lw - floorY, inR = (y) => { for (let i = 0; i + 1 < OP.length; i++) if (y <= OP[i + 1][1]) { const f = (y - OP[i][1]) / ((OP[i + 1][1] - OP[i][1]) || 1); return Math.max(wall * 0.5, lerp(OP[i][0], OP[i + 1][0], f) - wall); } return Math.max(wall * 0.5, OP[OP.length - 1][0] - wall); };
  const IP = [[Rr - lw, H + lw]], inAll = OP.filter((q) => q[1] > floorY + 1e-6 && q[1] < H - 1e-6).reverse(), neck = inAll.reduce((m, q, i) => (i <= inAll.length / 2 && (m < 0 || q[0] < inAll[m][0]) ? i : m), -1), inN = Math.max(neck >= 0 ? 1 : 0, Math.round(inAll.length * smooth(0.1, 0.75, d))), inPts = inN >= inAll.length ? inAll : Array.from({ length: inN }, (_, i) => inAll[Math.round((i + 0.5) * inAll.length / inN - 0.5)]);
  if (neck >= 0 && inPts.length < inAll.length && !inPts.includes(inAll[neck])) { let best = 0; inPts.forEach((q, i) => { if (Math.abs(inAll.indexOf(q) - neck) < Math.abs(inAll.indexOf(inPts[best]) - neck)) best = i; }); inPts[best] = inAll[neck]; }          // (the inside always keeps the neck's ring, or a straight inner wall would come out through the waist)
  for (const q of inPts) IP.push([inR(q[1]), q[1]]); IP.push([inR(floorY), floorY]);
  const deepOf = (i) => clamp((H + lw - IP[i][1]) / depth, 0, 1);
  const inCol = (i, j) => { const k = deepOf(i), c = mix3(inA, inB, Math.pow(k, 0.6)).map((x) => x * (1 - 0.55 * k)), vv = (j % 2) * (1 - k * 0.7) * (I.veins ?? 0.6); const cv = mix3(c, vein, vv); return [cv, mix3(cv, inA, 0.25 * (1 - k))]; };
  const rowsIn = lathe(IP, inCol, (i) => lerp(1, 0.2, deepOf(i)), (i, o) => { const [sr, sy] = slope(IP, i), l = Math.hypot(sr, sy) || 1; return norm(add(mul(o, -sr / l), mul(U, -sy / l))); }, true);
  // the floor
  const fc = geo.vert(at(0, floorY, 0), U, bi * 16 + 0.5, 0.1, inB.map((x) => x * 0.35), inB.map((x) => x * 0.45), [0, 0, 0], 0.15, 0, 0, 0, v.phase, 1, 0), last = rowsIn[rowsIn.length - 1];
  for (let j = 0; j < sides; j++) geo.tri(fc, last[j + 1], last[j], true);
  fxEnd(geo);
  // the liquid, part-way up from the floor: a still disc that shines (fx: liquid)
  let liqY = null;
  if (v.liquid) {
    liqY = floorY + (v.liquid.level ?? 0.3) * (H - floorY) * lerp(0.4, 1, v.open); const rL = inR(liqY) * 0.985, LA = rgb(v.liquid.a || '#4a3a10'), LB = rgb(v.liquid.b || '#a08a30');
    fxMark(geo, 'liquid', null, 1, v.key); if (geo.fxR) geo.fx2 |= FX2.liquid | FX2.glass;
    const lc = geo.vert(at(0, liqY, 0), U, bi * 16 + 0.5, 0.2, LA, LB, [255, 255, 255], 0.9, 0, 0, 0, v.phase, 1, 0), lr = [];
    for (let j = 0; j < sides; j++) lr.push(geo.vert(at(rL, liqY, j / sides * TAU), U, bi * 16 + 0.5, 0.2, LA, LB, [255, 255, 255], 0.8, 0, 0.1, 0, v.phase, 1, 0));
    for (let j = 0; j < sides; j++) geo.tri(lc, lr[j], lr[(j + 1) % sides], true);
    fxEnd(geo);
  }
  // the lid: hinged at the back of the rim, held up over the mouth (shut down on it while young)
  if (v.lid) {
    const Ld = v.lid, RL = Ld.size * Rm, open = lerp(0.04, Ld.open, v.open), hinge = at(Rr + lw * 0.1, H + lw * 1.9, 0), fwd0 = mul(S, -1), fwd = norm(add(mul(fwd0, Math.cos(open)), mul(U, Math.sin(open)))), nrm = norm(cross(fwd, T)), rings = Math.round(lerp(1, 3, smooth(0.1, 0.6, d))), ls = Math.round(lerp(8, 14, smooth(0, 0.6, d)));
    const up = dot(nrm, U) < 0 ? mul(nrm, -1) : nrm, c0 = mad(hinge, fwd, RL), cupK = Ld.cup * RL, la = rgb(Ld.a || (v.leaf || {}).a || '#3a5a20'), lb = rgb(Ld.b || (v.leaf || {}).b || '#7a9a40');
    const lidUV = Ld.lines && Ld.vein && uv && uv[Ld.lines];          // (lines, FLORA NEAR 2: the hood's top veined by the picture, laid across it from its middle, as the wall's skin)
    const shell = (off, top) => { const pts = [top && lidUV ? geo.vert(mad(c0, up, off), up, lerp(lidUV[0], lidUV[2], 0.5), lerp(lidUV[1], lidUV[3], 0.5), la, lb, rgb(Ld.vein), 1, 0, 0, 0, v.phase, 0, 0) : geo.vert(mad(c0, up, off), top ? up : mul(up, -1), bi * 16 + 0.5, 0.5, top ? la : mix3(la, inA, 0.3), top ? lb : mix3(lb, vein, 0.3), [0, 0, 0], top ? 1 : 0.7, 0, 0, 0, v.phase, 1, 0)], R2 = [];
      for (let k = 1; k <= rings; k++) { const f = k / rings, row = []; for (let j = 0; j < ls; j++) { const a = j / ls * TAU, ex = Math.cos(a) * RL * f, ey = Math.sin(a) * RL * 0.88 * f, q = add(add(mad(c0, fwd, ex), mul(T, ey)), mul(up, off + cupK * f * f));
        const ca = top ? (Ld.vein && !lidUV ? mix3(la, rgb(Ld.vein), (j % 2) * (Ld.veins ?? 0.5)) : la) : mix3(mix3(la, inA, 0.3), vein, (j % 2) * 0.35), cb = top ? lb : mix3(lb, inA, 0.4);          /* (Ld.vein: the lid's top veined too, FLORA NEAR) */ row.push(top && lidUV ? geo.vert(q, up, lerp(lidUV[0], lidUV[2], 0.5 + 0.5 * Math.cos(a) * f), lerp(lidUV[1], lidUV[3], 0.5 + 0.5 * Math.sin(a) * f), ca, cb, rgb(Ld.vein), 1, 0, 0, 0, v.phase, 0, 0) : geo.vert(q, top ? up : mul(up, -1), bi * 16 + 0.5 + 0.3 * Math.cos(a) * f, 0.5 + 0.3 * Math.sin(a) * f, ca, cb, [0, 0, 0], top ? 1 : 0.7, 0, 0, 0, v.phase, 1, 0)); } R2.push(row); }
      for (let j = 0; j < ls; j++) { const j1 = (j + 1) % ls; if (top) geo.tri(pts[0], R2[0][j], R2[0][j1], true); else geo.tri(pts[0], R2[0][j1], R2[0][j], true); }
      for (let k = 0; k + 1 < R2.length; k++) for (let j = 0; j < ls; j++) { const j1 = (j + 1) % ls, a = R2[k][j], b = R2[k][j1], c = R2[k + 1][j], e = R2[k + 1][j1]; if (top) { geo.tri(a, c, b, true); geo.tri(b, c, e, true); } else { geo.tri(a, b, c, true); geo.tri(b, e, c, true); } } };
    fxMark(geo, 'lid', null, 1, v.key); { const nf = geo.noFade; if (lidUV) geo.noFade = true; shell(RL * 0.012, true); geo.noFade = nf; } shell(-RL * 0.012, false); fxEnd(geo);
    // its neck: the back of the rim carried up into the lid's back edge, a band across the back
    fxMark(geo, 'vessel', null, 1, v.key);
    const nk = Math.round(lerp(2, 5, smooth(0, 0.6, d))), span = Ld.neck ?? 0.5, bot = [], top = [];          // (FLORA NEAR: `neck`, how far round the rim's back the band reaches; and the band no longer crossed over itself: its two edges went round opposite ways, a bow tie)
    for (let k = 0; k < nk; k++) { const f = k / (nk - 1) * 2 - 1, a = f * span, o = add(mul(S, Math.cos(a)), mul(Bv, Math.sin(a))), lidA = Math.PI - f * (Ld.neck ?? 0.5) * 1.1, edge = add(add(mad(c0, fwd, Math.cos(lidA) * RL * 0.98), mul(T, Math.sin(lidA) * RL * 0.88 * 0.98)), mul(up, cupK * 0.96));
      bot.push(geo.vert(at((Rr + lw * 0.7), H + lw * 0.4, a), o, bi * 16 + 0.5 + f * 0.2, 0.5, OA, OB, [0, 0, 0], 0.9, 0, 0, 0, v.phase, 1, 0)); top.push(geo.vert(edge, norm(add(o, U)), bi * 16 + 0.5 + f * 0.2, 0.6, la, lb, [0, 0, 0], 0.9, 0, 0, 0, v.phase, 1, 0)); }
    for (let k = 0; k + 1 < nk; k++) { geo.tri(bot[k], bot[k + 1], top[k + 1], true); geo.tri(bot[k], top[k + 1], top[k], true); }
    fxEnd(geo);
  }
  geo.card = null; void R;
  if (!geo.counting) (geo.mouths || (geo.mouths = [])).push({ p: at(0, H + lw, 0), up: sl ? norm(sub(U, mul(S, 0.5 * sl / RT))) : U.slice(), r: Rr - lw, depth: H + lw - (liqY ?? floorY), liquid: liqY == null ? null : add(v.p, mul(U, liqY))[1] });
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
// (how much bigger the leaf cards kept at a lower detail are drawn, as so many are left out; a recipe's `floor.grow`
// [power, most] its own, FLORA NEAR: a crown that stays as full at a cheap tier as at the others)
const cardGrow = (recipe, keep) => { const G = recipe.floor && recipe.floor.grow; return G ? Math.min(G[1], Math.pow(keep, -G[0])) : Math.min(1.9, Math.pow(keep, -0.36)); };
// (the share of needle shoots kept at a detail, and how much bigger each is drawn; a recipe's `floor.shoots` [least share,
// power, most growth] its own, FLORA NEAR)
const crossKeep = (recipe, d) => { const S = recipe.floor && recipe.floor.shoots, k = lerp(S ? S[0] : 0.1, 1, Math.pow(d, 1.3)); return [k, S ? Math.min(S[2], Math.pow(k, -S[1])) : Math.min(1.5, Math.pow(k, -0.3))]; };
const fallen = (recipe, ph) => (recipe.leafDrop || 0) > 0 && ((ph * 5.31 + 0.17) % 1) < recipe.leafDrop;
function emitAll(geo, sk, d, uv) {
  const { recipe, ax, F, crown } = sk, leaf = recipe.leaf || {}, low = recipe.low;
  geo.detail = d;          // (FLORA FANTASY 2 FIX: for a stem's allSegs)
  if (recipe.fx) geo.fxR = recipe.fx;          // (FLORA FANTASY 1: what the plant does beyond a real one, for the marks below; set while counting too)
  geo.youngWood = isWoody(recipe) && !recipe.trunkLate && sk.g < 1 ? 1 - smooth(0.04, 0.42, sk.g ?? 1) : 0;
  const frac = (v) => v - Math.floor(v), step = (x, key) => Math.floor(x + frac(key * 7.13 + 0.37));          // (rounded up for some and down for others, so the count moves in small steps)
  const sidesFor = (A) => { const base = A.rule.sides ?? (A.level === 0 ? 10 : A.level === 1 ? 6 : A.rad[0] > 0.05 ? 4 : 3); if (A.rule.flat) return 2 * Math.max(2, Math.round(base * lerp(0.36, 1, d) / 2)); return A.level === 0 && !A.rule.stagger ?          // (stagger: stems from the ground that lose their sides one by one, not all at once, a liana's ropes: FLORA VINES)          // (a flat stem: an even number of sides, at least four, so its broad edges are always drawn: FLORA DESERT)
    Math.max(Math.min(base, A.rule.minSides ?? 5), Math.round(base * lerp(0.36, 1, d))) : Math.max(Math.min(base, A.rule.minSides ?? 3), step(base * lerp(0.36, 1, d), A.phase)); };          // (minSides: a round stem stays round at the cheap tiers, a cholla's joints: FLORA DESERT)
  const inBlossom = recipe.flowers && !Array.isArray(recipe.flowers) && recipe.flowers.leaves != null;          // (a tree in blossom: its cloud thins without shrinking, so it has the same shape and the same green at every tier)
  const cardFloor = recipe.floor?.cards ?? (low ? 0.2 : 0.035), keepCards0 = lerp(cardFloor, 1, Math.pow(d, 1.5)), keepBlooms0 = F.blooms && F.blooms.length > 3 ? lerp(0.3, 1, smooth(0, 0.6, d)) : 2;
  // (a weeping willow's strands: fewer and wider as the detail drops, and every wood they hang from drawn with them, so none
  // floats: WILLOW)
  const keepStr = Math.max(lerp(recipe.floor?.strands ?? 0.3, 1, smooth(0, 0.75, d)),          // (a recipe's `floor`: the share of its strands, leaves kept at the least detail, FLORA CONIFERS)
    smooth(0.3, 0.62, d)), needs = new Set();
  for (const st of F.strands) if (st.order < keepStr) for (let P = st.ax.parent; P && P.pts; P = P.parent) needs.add(P);
  // (FLORA NEAR: which fronds are drawn, decided here, before the wood. A frond whose leaf carries a pitcher is always drawn.
  // A stem that grows from a flat leaf (`tube: false`: nothing of it is drawn but its frond) is drawn only while that leaf
  // is, with all it carries, so no tendril, curl or pitcher hangs from a leaf that is not there)
  const keepFronds = lerp(recipe.floor?.fronds ?? 0.4, 1, smooth(0, 0.35, d)), holdsVessel = new Set(); for (const v of F.vessels) if (v.host && v.host.parent) holdsVessel.add(v.host.parent);
  const frondShown = (f) => !(f.order >= keepFronds && F.fronds.length > 5) || holdsVessel.has(f.ax), leafGone = new Set(); for (const f of F.fronds) if (!frondShown(f)) leafGone.add(f.ax); for (const f of F.fronds) if (frondShown(f)) leafGone.delete(f.ax);
  const offGone = (A) => { for (let P = A.parent; P; P = P.parent) if (leafGone.has(P)) return true; return false; };
  const ownStalk = new Map(); for (const f of F.fronds) if (f.stalk && f.ax.parent) ownStalk.set(f.ax.parent, !(f.order >= keepFronds && F.fronds.length > 5));          // (a frond's `stalk`: the stalk its blade grows from is drawn just while the blade is, so no stalk stands bare and no blade floats: FLORA JUNGLE FIX)
  // (which heads are drawn at this detail, as the heads below are: the stems that carry them are drawn with them)
  // (openFirst: at the lowest detail, where a closed bud is not drawn, a spike keeps as many heads as it would keep in all,
  // but only open ones, and every so many up the spike, so a foxglove's cheapest spire is a dozen open bells set evenly up it,
  // not a few here and there with closed buds unseen among them: FLORA FLOWERS 2 FIX)
  const spire = new Map(); if (d < 0.1) { const by = new Map(); for (const b of F.blooms || []) if (b.fl.openFirst) { const l = by.get(b.endKey) || []; l.push(b); by.set(b.endKey, l); }
    for (const l of by.values()) { const open = l.filter((b) => b.stage >= OPEN_AT).sort((p, q) => p.p[1] - q.p[1]), m = Math.min(open.length, Math.round(l.length * lerp(l[0].fl.thinTo ?? 0.3, 1, smooth(0, 0.6, d))));
      for (const b of l) spire.set(b, -1); open.forEach((b, i) => { if (Math.floor((i + 1) * m / open.length) > Math.floor(i * m / open.length)) spire.set(b, 2); }); } }
  const keepTo = (b, k) => spire.has(b) ? spire.get(b) : b.fl.thinTo != null ? lerp(b.fl.thinTo, 1, smooth(0, 0.6, d)) : k;
  const keepB = lerp(0.3, 1, smooth(0, 0.6, d)), keepL = lerp(0.25, 1, smooth(0, 0.6, d)), shownHead = (b) => !(b.order >= keepTo(b, keepB) && F.blooms.length > 3 && !b.fl.keepAll && !(b.bare && (keepB >= 0.55 || b.fl.card)));
  const headHosts = new Set(), shownOn = new Set(); for (const b of F.blooms) if (b.hostAx) { headHosts.add(b.hostAx); if (shownHead(b)) shownOn.add(b.hostAx); }
  for (const A of ax.all) if (A.pinched) headHosts.add(A);          // (a stem whose head was pinched off: as one whose head is left out)
  const draw = new Set(), keepLeaves0 = lerp(recipe.floor?.leaves ?? 0.25, 1, smooth(0, 0.6, d)), leafOn = new Set(); for (const l of F.leaves) if (!l.pad && l.ax && l.order < keepLeaves0 && !fallen(recipe, l.phase)) leafOn.add(l.ax);          // (a single leaf drawn: the stem it grows on is drawn, FLORA JOINS)
  for (const A of ax.all) {
    if (A.rule.tube === false) continue;
    if (A.rule.withLeaf && leafGone.size && offGone(A)) continue;          // (`withLeaf` on an axis rule: it goes with its leaf)
    if (ownStalk.has(A)) { if (ownStalk.get(A)) draw.add(A); continue; }
    const keep = A.level === 0 || A.rule.keep || needs.has(A) ? 1 : A.rule.keepFrom ? smooth(A.rule.keepFrom[0], A.rule.keepFrom[1], d) : A.rule.hang ? smooth(0.5, 0.85, d) : A.level === 1 ? smooth(0.05, 0.28, d) : smooth(0.3, 0.62, d);          // (a strand's own wood only near full detail: below that its picture is the strand)
    const carries = (A.flCard != null && (A.flCard < keepCards0 * 1.15 || A.flCard <= 0.06)) || (A.flHead != null && A.flHead < keepBlooms0) || shownOn.has(A) || leafOn.has(A);          // (shownOn: a head kept at every tier, `keepAll`, keeps its stalk: FLORA JOINS)          // (nothing floats: wood that carries a flower being drawn is drawn, at every tier)
    if (A.order * 0.999 >= keep && A.level > 0 && !carries) continue;
    if (A.flHead != null && !carries && !A.cardHead && keepBlooms0 < 0.55 && bareStalk(recipe, A.tag)) continue;          // (a stalk that only carries flowers goes with them, at the low tiers where they are left out: FLORA NEW 1)
    draw.add(A);
  }
  if (recipe.support) for (const A of ax.all) if (A.rule.tube === false && A.parent && A.parent.pts && ((A.flCard != null && (A.flCard < keepCards0 * 1.15 || A.flCard <= 0.06)) || (A.flHead != null && A.flHead < keepBlooms0) || shownOn.has(A))) for (let P = A.parent; P && P.pts && P.rule.tube !== false; P = P.parent) draw.add(P);          // (FLORA VINES: a chain or a bunch drawn with no stalk of its own hangs from its cane, so the cane is drawn)
  geo.pinchEnd = new Set();
  geo.forked = null; if (recipe.axes && recipe.axes.some((r) => r.forkCone)) { geo.forked = new Set(); for (const B of draw) if (B.parent && B.parent.pts && B.t > 0.98) geo.forked.add(B.parent); }          // (FLORA FANTASY 2 FIX: the stems that fork at their tip, whose tip the forks hide)
  // NO CUT STALKS (FLORA JOINS): a stem that carries flower heads, none of them drawn at this detail, is drawn only as far
  // as the last thing on it that is (a leaf, a side shoot), and not at all if nothing is: it ends in a leaf, as a shoot
  // not in flower does, never in a bare cut end in the air
  geo.cutTo = new Map();
  for (let pass = 0; pass < 3; pass++) for (const A of ax.all) {
    if (!draw.has(A) || !headHosts.has(A) || shownOn.has(A)) continue;
    let reach = 0;
    for (const B of ax.all) if (B.parent === A && draw.has(B)) reach = Math.max(reach, B.t);
    for (const l of F.leaves) if (l.ax === A && l.order < keepL) reach = Math.max(reach, l.t);
    for (const c of F.crosses) if (c.ax === A) reach = Math.max(reach, c.t);
    for (const c of F.centres) if (c.host && c.host.ax === A) reach = Math.max(reach, c.host.t);
    if (reach <= 0.02) { if (A.level > 0 || A.rule.keep) draw.delete(A); } else geo.cutTo.set(A, Math.min(reach, A.drawTo ?? 1));
  }
  for (const b of F.blooms) if (shownHead(b) && !geo.pinchEnd.has(b)) for (const st of b.links || []) if (st.host && st.host.ax && st.host.ax.pts && !st.neckOf) {          // (and far enough to carry every head's own little stalk drawn)
    const A = st.host.ax, end = geo.cutTo.get(A) ?? A.drawTo ?? 1; if (st.host.t > end) { if (A.drawTo == null && !geo.cutTo.has(A)) continue; geo.cutTo.set(A, Math.min(1, st.host.t + 0.01)); }
  }
  // NO LEAF MASS IN THE AIR (FLORA JOINS): at the lower tiers most twigs are not drawn and the crown's leaf masses hold
  // together by overlapping one another and the wood that is; a mass (or a group of them) that touches neither is an
  // island in the air, and its own twig is drawn for it
  if (F.cards.length) {
    const inL = leafShare(recipe, F), from = sk.g < 1 ? F.cards.map((c) => c.order).sort((a, b) => a - b)[Math.min(F.cards.length, 8) - 1] : 0, gr = cardGrow(recipe, keepCards0) * sk.leafBoost;
    const masses = new Map();
    for (const c of F.cards) {
      if (c.order >= keepCards0 * 1.15 && c.order > 0.06 && c.order > from) continue; if (!c.blossom && inL < 1 && (c.phase * 7.3) % 1 > inL) continue;
      if (!c.blossom && fallen(recipe, c.phase)) continue;          // (a fallen leaf is not drawn, so it holds no mass up: the few left late in the year are each held, FLORA BROADLEAF 1)
      const key = c.of || c.clump; if (!key) continue; const m = masses.get(key) || { c: key, key, reach: 0, host: (sk.centreOf.get(key) || {}).host || null }; m.reach = Math.max(m.reach, len(sub(c.c, key)) + 0.5 * Math.max(c.w, c.h) * (inBlossom || c.order <= 0.06 ? Math.min(1.12, gr) : gr)); masses.set(key, m);          // (as far as its cards reach as drawn; a tree in blossom's, a little short of it)
    }
    const M = [...masses.values()].filter((m) => m.host && m.host.ax.pts && m.host.ax.rule.tube !== false);
    // LEAF CLUMPS ONLY ON WOOD (FLORA NEAR 2: a birch's leaf clumps hung in the air at Potato, held only by touching other
    // clumps, out where the limbs and twigs they grow on were not drawn). Below Normal's least detail (ISLAND_SNAP_BELOW),
    // a mass of a clumps rule marked `onWood` (in a recipe's Potato form, tierForms: the birch, the baobab) whose twig is
    // not drawn is drawn only where it touches wood that is drawn, or a mass that does; one held only through two or more
    // others is left out (joinCheck counts them, hangLoose). Drawing a twig out to each instead cost more than the whole
    // tree may at Potato (a birch's twice its triangles)
    geo.noMass = new Set(); const hangs = d >= ISLAND_SNAP_BELOW ? [] : M.filter((m) => { const cm = sk.centreOf.get(m.key); return cm && cm.rule && cm.rule.onWood && !draw.has(m.host.ax); });
    if (M.length) {
      const all = new Map(), lines = new Map(), share = (A) => lerp(A.level === 0 ? 0.45 : 0.3, 1, d); for (const A of draw) lines.set(A, drawnLineMoved(geo, A, share, all));          // (the wood as it will be drawn, in fewer pieces at the lower tiers, each stem's foot on its parent as drawn)
      const dsegs = []; for (const P of lines.values()) for (let i = 0; i + 1 < P.length; i++) dsegs.push([P[i], P[i + 1]]);
      const shiftOf = (A, t) => { if (draw.has(A)) { const Q = drawnLineMoved(geo, A, share, all), t1 = Math.min(t, Q.ts[Q.ts.length - 1]); return t1 < t - 1e-6 ? null : sub(drawnAt({ pts: Q, ts: Q.ts }, t1), pointOn(A, t1)); } const P = A.parent && A.parent.pts && A.parent.rule.tube !== false ? A.parent : null, f = P ? shiftOf(P, A.t) : null; return f ? mul(f, (1 - t) * (1 - t)) : null; };          // (as shiftAt will find it once the wood is drawn)
      for (const m of M) { const off = shiftOf(m.host.ax, m.host.t); if (off) m.c = add(m.key, off); }          // (each mass where it will be drawn: moved with its twig, as emitCard moves it)
      const near = (m) => nearSegs(dsegs, m.c, JOIN_TOL.mass * m.reach).length > 0;
      if (hangs.length) {          // (the `onWood` masses with no twig drawn that touch neither drawn wood nor a mass that does: left out)
        const onWood = M.filter((m) => near(m));
        for (const m of hangs) if (!near(m) && !onWood.some((o) => o !== m && len(sub(o.c, m.c)) < JOIN_TOL.mass * (o.reach + m.reach))) geo.noMass.add(m.key);
        for (let i = M.length - 1; i >= 0; i--) if (geo.noMass.has(M[i].key)) M.splice(i, 1);
      }
      const spurDrawn = (A) => A.link && !(A.order >= keepCards0 * 1.15 && A.order > 0.06);          // (a blossom lump on its own spur: held by the spur, drawn whenever the lump is)
      const held = M.map((m) => spurDrawn(m.host.ax) || near(m)), queue = M.map((_, i) => i).filter((i) => held[i]);
      while (queue.length) { const a = M[queue.pop()]; for (let j = 0; j < M.length; j++) if (!held[j] && len(sub(M[j].c, a.c)) < JOIN_TOL.mass * (a.reach + M[j].reach)) { held[j] = true; queue.push(j); } }          // (held as the check holds them: only a true island moves)
      // (from Normal up its own twig is drawn out to it; below, where a twig costs more than the picture can spare, the mass
      // is moved in toward the nearest mass or wood that holds, until it just overlaps it: snapped, as the brief allows)
      if (d >= ISLAND_SNAP_BELOW) M.forEach((m, i) => { if (!held[i]) { draw.add(m.host.ax); if (m.host.t > (geo.cutTo.get(m.host.ax) ?? 2)) geo.cutTo.set(m.host.ax, Math.min(1, m.host.t + 0.01)); } });
      else {
        geo.snap = new Map(); const best = M.map(() => null), cand = (i, dd, dir, to) => { if (!best[i] || dd < best[i].dd) best[i] = { dd, dir, to }; };
        const toMass = (i, j, cj) => { const m = M[i], v = sub(cj, m.c); cand(i, len(v) - JOIN_TOL.mass * 0.9 * (m.reach + M[j].reach), norm(v), j); };
        M.forEach((m, i) => { if (held[i]) return; const c = m.c;          // (each island's nearest hold: wood drawn, or a mass that holds)
          for (const P of lines.values()) { for (let k = 0; k + 1 < P.length; k++) { const a = P[k], ab = sub(P[k + 1], a), t = clamp(dot(sub(c, a), ab) / (dot(ab, ab) || 1), 0, 1), v = sub(mad(a, ab, t), c); cand(i, len(v) - JOIN_TOL.mass * 0.9 * m.reach, norm(v)); } }
          M.forEach((o, j) => { if (held[j]) toMass(i, j, o.c); });
        });
        for (;;) {          // (the island nearest a hold goes first; then it holds, and the others may be drawn in to it)
          let i = -1; best.forEach((b, k) => { if (!held[k] && b && (i < 0 || b.dd < best[i].dd)) i = k; }); if (i < 0) break;
          const m = M[i], mv = mul(best[i].dir, Math.max(0, best[i].dd) + 0.02 * m.reach); geo.snap.set(m.key, mv); held[i] = true;
          const ci = add(m.c, mv); M.forEach((o, k) => { if (!held[k]) toMass(k, i, ci); });
        }
      }
    }
  }
  { const [keepX0, growX0] = crossKeep(recipe, d), kept = F.crosses.filter((c) => c.brush && c.ax && c.ax.pts && c.order < keepX0 && c.ax.rule.tube !== false && !fallen(recipe, c.phase));
    if (d >= ISLAND_SNAP_BELOW) { for (const c of kept) if (!draw.has(c.ax)) { draw.add(c.ax); if (c.t < 0.98) geo.cutTo.set(c.ax, Math.max(geo.cutTo.get(c.ax) ?? 0, Math.min(1, c.t + 0.02))); } }          // (a needle shoot drawn: the twig it sits on is drawn, as far as it: FLORA JOINS)
    else if (kept.some((c) => !draw.has(c.ax))) {          // (below, where twigs cost more than the picture can spare, the tufts make a crown as leaf masses do: held where they overlap one another out to wood that is drawn, and an island snapped in)
      const all = new Map(), share = (A) => lerp(A.level === 0 ? 0.45 : 0.3, 1, d), segs = []; for (const A of draw) { const P = drawnLineMoved(geo, A, share, all); for (let i = 0; i + 1 < P.length; i++) segs.push([P[i], P[i + 1]]); }
      const shiftOf = (A, t) => { if (draw.has(A)) { const Q = drawnLineMoved(geo, A, share, all), t1 = Math.min(t, Q.ts[Q.ts.length - 1]); return t1 < t - 1e-6 ? null : sub(drawnAt({ pts: Q, ts: Q.ts }, t1), pointOn(A, t1)); } const P = A.parent && A.parent.pts && A.parent.rule.tube !== false ? A.parent : null, f = P ? shiftOf(P, A.t) : null; return f ? mul(f, (1 - t) * (1 - t)) : null; };
      const tufts = new Map(); for (const c of kept) { if (tufts.has(c.p)) continue; const sh = shiftOf(c.ax, c.t), p = sh ? add(c.p, sh) : c.p, h = c.h * growX0; tufts.set(c.p, { key: c.p, c: mad(p, c.d, h * (0.5 - c.sink)), reach: 0.5 * Math.max(c.w, c.h) * growX0, on: draw.has(c.ax) }); }
      const M = [...tufts.values()], held = M.map((m) => m.on || nearSegs(segs, m.c, JOIN_TOL.mass * m.reach).length > 0), queue = M.map((_, i) => i).filter((i) => held[i]);
      while (queue.length) { const a = M[queue.pop()]; for (let j = 0; j < M.length; j++) if (!held[j] && len(sub(M[j].c, a.c)) < JOIN_TOL.mass * (a.reach + M[j].reach)) { held[j] = true; queue.push(j); } }
      if (held.includes(false)) {
        if (!geo.snap) geo.snap = new Map(); const best = M.map(() => null), cand = (i, dd, dir) => { if (!best[i] || dd < best[i].dd) best[i] = { dd, dir }; };
        M.forEach((m, i) => { if (held[i]) return; for (const [a, b] of segs) { const ab = sub(b, a), t = clamp(dot(sub(m.c, a), ab) / (dot(ab, ab) || 1), 0, 1), v = sub(mad(a, ab, t), m.c); cand(i, len(v) - JOIN_TOL.mass * 0.9 * m.reach, norm(v)); } M.forEach((o, j) => { if (held[j]) { const v = sub(o.c, m.c); cand(i, len(v) - JOIN_TOL.mass * 0.9 * (m.reach + o.reach), norm(v)); } }); });
        for (;;) { let i = -1; best.forEach((b, k) => { if (!held[k] && b && (i < 0 || b.dd < best[i].dd)) i = k; }); if (i < 0) break;
          const m = M[i], mv = mul(best[i].dir, Math.max(0, best[i].dd) + 0.02 * m.reach); geo.snap.set(m.key, mv); held[i] = true; const ci = add(m.c, mv);
          M.forEach((o, k) => { if (!held[k]) { const v = sub(ci, o.c); cand(k, len(v) - JOIN_TOL.mass * 0.9 * (o.reach + m.reach), norm(v)); } }); }
      }
    }
  }
  for (const A of [...draw]) for (let P = A.parent; P && P.pts; P = P.parent) if (P.rule.tube !== false) draw.add(P);          // (NOTHING STANDS IN THE AIR: a stem drawn, its parent is drawn, and so on down to the ground: FLORA JOINS)
  for (let pass = 0; pass < 4; pass++) for (const A of draw) { const P = A.parent; if (P && geo.cutTo.has(P) && geo.cutTo.get(P) < A.t) geo.cutTo.set(P, Math.min(1, A.t + 0.01)); }          // (and a stem cut short above is drawn on far enough to carry every stem drawn on it)
  // A HEAD ON ITS STALK'S END CROSSED AT THIS DETAIL (FLORA JOINS): drawn in fewer, straighter pieces a neighbouring stalk
  // can pass through a head it missed as grown. Where the stalks will be drawn is known before they are: a head that one
  // crosses even shrunk as far as heads are is left out here, and its stalk then goes as a stalk out of flower does
  { const ends = F.blooms.filter((b) => !b.on && b.hostAx && shownHead(b) && draw.has(b.hostAx));
    if (ends.length) {
      const lines = [], all = new Map(), share = (A) => lerp(A.level === 0 ? 0.45 : 0.3, 1, d); for (const A of draw) { const P = drawnLineMoved(geo, A, share, all); for (let i = 0; i + 1 < P.length; i++) lines.push([P[i], P[i + 1], A]); }          // (as emitTube will draw them)
      for (const b of ends) { const D = headDir(b.fl, b), mine = new Set([b.hostAx, ...(b.links || [])]), near = nearSegs(lines, b.p, headReach(b, headBody(b.fl, b.size, b.long)) * 1.2).filter((sg) => !mine.has(sg[2])); if (near.length && [1, ...HEAD_SQUEEZE].every((k) => headHit(b.p, D, b.size * k, headBody(b.fl, b.size * k, b.long), near, null))) geo.pinchEnd.add(b); }          // (a spike too: carried up its own stalk, but not through another's)
      for (const b of geo.pinchEnd) { const A = b.hostAx; if (F.blooms.some((o) => o.hostAx === A && o !== b && shownHead(o) && !geo.pinchEnd.has(o))) continue;          // (its stalk then ends at the last thing on it, a leaf or a side shoot, or goes)
        let reach = 0; for (const B of ax.all) if (B.parent === A && draw.has(B)) reach = Math.max(reach, B.t); for (const l of F.leaves) if (l.ax === A && l.order < keepL) reach = Math.max(reach, l.t);
        if (reach <= 0.02) { if (A.level > 0 || A.rule.keep) draw.delete(A); } else geo.cutTo.set(A, Math.min(reach, geo.cutTo.get(A) ?? A.drawTo ?? 1)); }
    }
  }
  for (const A of ax.all) {
    if (!draw.has(A)) continue;
    if (geo.drawn) geo.drawn.add(A);
    emitTube(geo, A, sidesFor(A), lerp(A.level === 0 ? 0.45 : 0.3, 1, d), recipe);
  }
  geo.part('wood');
  let segs0 = null; const drawnSegs = () => { if (!segs0) { segs0 = []; for (const [A, w] of geo.wood) for (let i = 0; i + 1 < w.pts.length; i++) segs0.push([w.pts[i], w.pts[i + 1], A]); for (const st of F.stalks) if (!(st.link && st.order >= keepCards0 * 1.15 && st.order > 0.06) && !(!st.link && headHosts.has(st) && !shownOn.has(st))) { const sh = footShift(geo, st), P = st.pts; for (let i = 0; i + 1 < P.length; i++) { const t0 = i / (P.length - 1), t1 = (i + 1) / (P.length - 1); segs0.push([sh ? mad(P[i], sh, (1 - t0) ** 2) : P[i], sh ? mad(P[i + 1], sh, (1 - t1) ** 2) : P[i + 1], st]); } }          /* (the spurs and stalks drawn after the leaves, as they will be) */ for (const b of F.blooms) for (const st of b.links || []) if (!geo.wood.has(st)) { const sh = footShift(geo, st), P = st.pts; for (let i = 0; i + 1 < P.length; i++) { const t0 = i / (P.length - 1), t1 = (i + 1) / (P.length - 1); segs0.push([sh ? mad(P[i], sh, (1 - t0) ** 2) : P[i], sh ? mad(P[i + 1], sh, (1 - t1) ** 2) : P[i + 1], st]); }
    const Q = drawnLine(geo, st, st.neckOf ? lerp(0.3, 1, d) : d > 0.5 ? 1 : 0.5); if (Q !== P) for (let i = 0; i + 1 < Q.length; i++) { const t0 = paramOn(st, Q[i]).t, t1 = paramOn(st, Q[i + 1]).t; segs0.push([sh ? mad(Q[i], sh, (1 - t0) ** 2) : Q[i], sh ? mad(Q[i + 1], sh, (1 - t1) ** 2) : Q[i + 1], st]); } } } return segs0; };          // (and as it will be drawn, in fewer pieces)          // (the drawn wood, and every head's own little stalk, drawn with its head)
  // cards: fewer and bigger as the detail drops, the outer ones kept longest; cupped only near full detail
  const keepCards = keepCards0, grow = cardGrow(recipe, keepCards) * sk.leafBoost, cupShare = smooth(0.55, 0.92, d);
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
    growLeaf = even(0, BLOSSOM_GROW.leaf); growBloom = even(1, (recipe.floor && recipe.floor.bloom) || BLOSSOM_GROW.bloom);          // (floor.bloom, FLORA NEAR 2: a recipe's own most for its blossom cards, where keeping all the area in fewer, bigger cards made a crown wider and spikier than the tree, a redbud's)
  }
  // (a young tree with only a few leaf clumps keeps at least eight cards at every tier, or its first limbs stand bare: FLORA GROW)
  const cardsFrom = sk.g < 1 && F.cards.length > 0 ? F.cards.map((c) => c.order).sort((a, b) => a - b)[Math.min(F.cards.length, 8) - 1] : 0;
  for (const c of F.cards) { if (c.order >= keepCards * 1.15 && c.order > 0.06 && c.order > cardsFrom) continue; if (!c.blossom && fallen(recipe, c.phase)) continue; if (geo.noMass && geo.noMass.has(c.of || c.clump)) continue; if (!c.blossom && inLeaf < 1 && (c.phase * 7.3) % 1 > inLeaf) continue; emitCard(geo, c, crown, inBlossom ? (c.blossom ? growBloom : growLeaf) : c.order <= 0.06 ? Math.min(1.12, grow) : c.spray ? growSpray : grow, c.order < cupShare * 1.15 && (c.cup ?? 0) !== 0, uv, leaf); }          // (noMass: a hanging clump whose twig is not drawn, above)
  geo.part('cards');
  if (F.strands.length) {
    // (how many pieces down a strand: from one straight piece at the lowest detail to a piece per bend of it at the most,
    // stepped strand by strand, so the cost climbs smoothly with the dial and the triangle budget can find its count)
    const wideStr = Math.min(1.9, Math.pow(keepStr, -0.5)), segF = lerp(1, 6.99, smooth(0.15, 1, d));
    F.strands.forEach((st, i) => { if (fallen(recipe, (st.col[0] + 1) * 0.37 + (st.col[1] + 1) * 0.29)) return; if (st.order < keepStr && geo.hung) geo.hung.push(st); if (st.order < keepStr) emitStrand(geo, st, Math.max(1, Math.min(Math.floor(segF + ((i * 0.618034) % 1)), st.ax.pts.length - 1)), wideStr, uv, leaf); });
    geo.part('strands');
  }
  const keepSprays = lerp(recipe.floor?.sprays ?? (low ? 0.85 : 0.3), 1, smooth(0, 0.55, d)), spraySegs = lerp(1, 3, smooth(0.3, 0.95, d));
  for (const s of F.sprays) { if (s.order >= keepSprays || fallen(recipe, s.phase)) continue; emitSpray(geo, s, crown, clamp(step(spraySegs, s.phase), 1, 3), lerp(1.45, 1, smooth(0.2, 0.8, d)), uv, leaf); }
  geo.noFade = true;
  const foldShare = smooth(0.25, 0.55, d);
  const wideF = F.fronds.length > 5 ? Math.min(1.5, Math.pow(keepFronds, -0.5)) : 1;          // (the fronds kept grow wider by as much as the others are left out)
  for (const f of F.fronds) { if (!frondShown(f)) continue; emitFrond(geo, wideF > 1.01 ? { ...f, width: f.width * wideF } : f, lerp(0.25, 1, d), f.order < foldShare, uv, leaf, step); }
  const keepLeaves = lerp(recipe.floor?.leaves ?? 0.25, 1, smooth(0, 0.6, d)), lw = Math.min(1.35, Math.pow(keepLeaves, -0.22)), ll = Math.min(1.12, Math.pow(keepLeaves, -0.08));          // (the leaves kept grow, wider more than longer, so the plant keeps its green and its spread: FLORA LOD)
  const bendShare = smooth(0.3, 0.8, d);
  let lsegs = null; const supIn = recipe.support ? supInside(recipe.support) : null;
  for (const l of F.leaves) {
    if (l.pad) { if (!l.thin) emitLeaf(geo, l, false, uv, leaf); else if (l.order < keepLeaves) emitLeaf(geo, lw > 1.01 ? { ...l, p: mad(l.p, l.dir, -l.l * (lw - 1) / 2), w: l.w * lw, l: l.l * lw } : l, false, uv, leaf); continue; } if (l.order >= keepLeaves || fallen(recipe, l.phase)) continue;          // (`thin` pads, a duckweed's skin: fewer and bigger at the lower tiers, as leaves are: FLORA JUNGLE)
    let L = lw > 1.01 ? { ...l, w: l.w * lw, l: l.l * ll } : l;
    if (geo.wood.size && !l.pad && !geo.counting) {          // (and clear of the stems as they are drawn at this detail, in fewer pieces and grown leaves: turned or cut as above: FLORA JOINS)
      if (!lsegs) lsegs = drawnSegs();          // (the wood as drawn, and the heads' own stalks and necks, drawn with them later)
      const sh = l.ax ? shiftAt(geo, l.ax, l.t) : null, D = sh ? { ...L, p: add(L.p, sh) } : { ...L };
      if (clearLeaf(D, lsegs, sh && l.ax ? add(pointOn(l.ax, l.t), sh) : null)) L = { ...D, p: sh ? sub(D.p, sh) : D.p };
    }
    if (supIn && !l.pad && l.ax && !geo.counting) {          // (FLORA VINES: a leaf grown bigger at a lower tier, or moved with its stem as drawn, that would now pass into the support is left out)
      const at = (x) => { const q = moved(geo, x.p, x.ax, x.t); return q === x.p ? x : { ...x, p: q }; };
      if (supIn(at(L))) continue;
    }
    emitLeaf(geo, L, frac(l.phase * 3.7) < bendShare, uv, leaf);
  }          // (a floating pad: every one at every tier, two triangles each, flat and round)
  const keepFans = lerp(0.2, 1, smooth(0, 0.7, d)), fanSides = lerp(3, 8, d);
  for (const f of F.fans) { if (f.order >= keepFans) continue; emitFan(geo, f, clamp(step(fanSides, f.phase), 3, 8), uv, leaf); }
  geo.noFade = false;
  const crossSteps = lerp(1, 3, smooth(0.42, 1, d));
  const [keepX, growX] = crossKeep(recipe, d);          // (needle shoots: fewer and bigger as the detail drops)
  for (const c of F.crosses) {
    if (c.brush) { if (c.order >= keepX || fallen(recipe, c.phase)) continue; emitCross(geo, growX > 1.01 ? { ...c, w: c.w * growX, h: c.h * growX, of: c.p } : c, 1, uv, leaf); continue; }
    if (c.along && c.ax && c.ax.pts && c.ax.rule.tube !== false && !draw.has(c.ax)) continue;          // (crossed cards on a stem that is not drawn at this detail go with it, a cholla's joint coat: FLORA DESERT)
    if (c.collar ? d < 0.42 : c.order > 0.5 && (c.stagger ? d < 0.6 * (c.order - 0.5) : d < 0.2) && F.crosses.length > 2) continue;          // (stagger: each head's last card goes at its own detail, so many heads do not all lose one at once: FLORA FANTASY 1)
    emitCross(geo, c, c.flat ? 1 : clamp(step(crossSteps, c.order * 0.31 + 0.2), 1, 3), uv, leaf);          // (flat: a card that never bends, one piece at every detail: a floating globe's, FLORA FANTASY 1)
  }
  geo.noFade = true;
  const cupFaces = smooth(0.25, 0.8, d);
  for (const f of F.faces) emitFace(geo, f, frac(f.phase * 3.1) < cupFaces, uv, leaf);
  for (const b of F.bowls) emitBowl(geo, b, d, uv, leaf);          // (every bowl leaf at every tier: few, and each one its stalk's whole reason; fewer sides as the detail drops)
  for (const f of F.flowers) emitFlower(geo, f, d, uv, leaf, recipe);
  for (const s of F.stars) emitStars(geo, s, d, uv, leaf, recipe.height);
  geo.part('foliage');
  // the flowers in the sockets: fewer of them as the detail drops, and each one simpler the smaller it is on its plant
  const keepBlooms = lerp(0.3, 1, smooth(0, 0.6, d)), T = { tones }, growB = F.blooms.length > 3 ? Math.min(1.5, Math.pow(keepBlooms, -0.4)) : 1,          // (the heads kept grow, a little less than the others are left out: a head drawn as a picture already shows more of itself than a modelled one)
    many = F.blooms.length > 36 ? clamp(36 / F.blooms.length, 0.1, 1) : 1;
  for (const b of F.blooms) { if (b.order >= keepTo(b, keepBlooms) && F.blooms.length > 3 && !b.fl.keepAll && !(b.bare && (keepBlooms >= 0.55 || b.fl.card))) continue; if (geo.pinchEnd.has(b)) continue;          // (a head on a stalk of its own stays from Normal up, as Gaming has it; lower, it goes with its stalk)          // (keepAll: a flower whose every head ends its own bare stalk, a dandelion's, keeps them all, never a bare stalk: FLORA NEW 1)
    const bd = d * clamp(b.size / (0.03 * recipe.height + 0.02), 0.25, 1); let g = growB; const off = !b.on && b.hostAx ? (recipe.support && b.hostAx.rule.tube === false ? footShift(geo, b.hostAx) : shiftAt(geo, b.hostAx, paramOn(b.hostAx, b.p).t)) : null, bp = off ? add(b.p, off) : b.p;          /* (FLORA VINES: a head on a stalk too short to draw moves with its cane as drawn) */ if (!geo.counting && !geo.noBend) geo.bend = headLink(sk, b, off); { const D = headDir(b.fl, b), mine = new Set(b.long ? [b.hostAx, ...(b.links || [])] : b.links || []),          /* (a spike is carried up its own stalk) */ segs = nearSegs(drawnSegs(), bp, headReach(b, headBody(b.fl, b.size, b.long)) * Math.max(1.2, growB * 1.2)).filter((sg) => !mine.has(sg[2])), at = (g) => headHit(bp, D, b.size * g, headBody(b.fl, b.size * g, b.long), segs, null); if (at(g)) { const g0 = g; for (const k of growB > 1.01 ? [growB * 0.67 + 0.33, growB * 0.34 + 0.66, 1, ...HEAD_SQUEEZE] : HEAD_SQUEEZE) { g = k; if (!at(g)) break; } if (at(g)) { if (b.on && !b.neck) continue; g = g0; } } }          // (still crossed at the smallest: a head on a little stalk of its own is left out with it, pinched off)          // (a head grown to stand for those left out grows only as far as no drawn stem then passes through it; one a stem drawn in fewer pieces now crosses is drawn a little smaller: FLORA JOINS)
    let hb = Math.abs(g - 1) > 0.01 ? { ...b, size: b.size * g } : b; if (off) hb = { ...hb, p: bp };
    const fxh = recipe.fx ? fxMark(geo, 'head', b.hostAx, 1, b.key) : null; if (fxh && ((recipe.fx.visit && recipe.fx.visit.how === 'look') || recipe.fx.close)) { geo.fxPivot = hb.p; geo.fxAxis = headDir(b.fl, hb); } if (fxh) { geo.fxClose = !!recipe.fx.close; geo.fxHead = geo.glow; }          // (FLORA FANTASY 1: a head that turns to a visitor, about its foot; its petals that close at night)
    emitHead(geo, T, b.fl, hb, b.order / keepBlooms > many ? Math.min(bd, 0.55) : bd, uv); if (fxh) { geo.fxPivot = null; geo.fxClose = false; geo.fxHead = 0; fxEnd(geo); } if (geo.joins) geo.joins.push(headJoin(hb, hb.size)); if (b.links) { geo.noFade = false; for (const st of b.links) emitTube(geo, st, st.neckOf ? sidesFor(st.neckOf) : 3, st.neckOf ? lerp(0.3, 1, d) : d > 0.5 ? 1 : st.lead && d < 0.1 ? 0.25 : 0.5, recipe)          /* (an arched lily stalk: one straight piece at the lowest detail, FLORA FLOWERS 2 FIX) */; geo.noFade = true; } }          // (of a great many heads only some are modelled petal by petal; the rest are cards)
  geo.noFade = false; geo.part('heads');
  for (const s of F.stalks) { if (s.link && s.order >= keepCards * 1.15 && s.order > 0.06) continue; if (!s.link && headHosts.has(s) && !shownOn.has(s)) continue; /* (a grass's own flower stalk goes with its heads: FLORA JOINS) */ emitTube(geo, s, 3, s.link && d <= 0.5 ? 0.5 : 1, recipe); }          // (a blossom spur is drawn whenever any card of its lump is)
  for (const b of F.blobs) { geo.tag = b.fruit ? 3 : 0; emitBlob(geo, b, leaf); } geo.tag = 0;          // (a palm's nuts are fruit, for a tint)
  for (const c of F.cones) emitCone(geo, c, leaf);
  if (F.domes.length) { geo.part('stalks and the rest');          // (domes count as the plant's foliage: a moss's mounds, a mushroom's caps)
    const keepD = lerp(0.3, 1, smooth(0, 0.6, d)), growD = Math.min(1.45, Math.pow(keepD, -0.35));          // (moss mounds: fewer and wider as the detail drops; a cap on a stalk, never left out)
    const pierced = (dm) => { const c = mad(dm.p, dm.up, dm.h * 0.25), r = dm.r * 0.7 * 0.6 + 0.004; return nearSegs(drawnSegs(), c, r).some((sg) => sg[2] !== dm.ax); };          // (FLORA FANTASY 1: a hanging fruit a drawn branch passes through is left off, a lantern's)
    for (const dm of F.domes) { if (dm.thin && dm.order >= keepD) continue; if (dm.withAxis && dm.ax && !draw.has(dm.ax)) continue; if ((dm.hangTip || dm.withAxis) && recipe.fx && pierced(dm)) continue; emitDome(geo, dm.thin && growD > 1.01 ? { ...dm, r: dm.r * growD } : dm, dm.underside ? clamp(d + (((dm.key >>> 7) % 997) / 997 - 0.5) * 1.2 * d * (1 - d), 0, 1) : d, leaf); }          /* (FLORA FANTASY 2: a cap with an underside of its own takes its own steps, so the few big caps of a plant do not all change at once) */ geo.bend = null; geo.part('foliage'); }
  if (F.crystals.length) { const keepC = lerp(recipe.floor?.crystals ?? 0.4, 1, smooth(0, 0.6, d)), growC = Math.min(1.3, Math.pow(keepC, -0.2));          // (FLORA FANTASY 2: fewer crystals as the detail drops, those kept a little bigger, the old big ones kept longest)
    for (const c of F.crystals) { if (c.order * (1.15 - 0.3 * c.age) >= keepC || (c.ax && !draw.has(c.ax))) continue; emitCrystal(geo, growC > 1.01 ? { ...c, l: c.l * growC, w: c.w * growC } : c, d); } geo.bend = null; geo.part('foliage'); }
  for (const v of F.vessels) { if (v.host && !draw.has(v.host)) continue; if (geo.vesselsDrawn) geo.vesselsDrawn.push(v); emitVessel(geo, v, d, leaf, uv); }          // (FLORA NEAR: a pitcher on a tendril only with its tendril)          // (FLORA FANTASY 2: every vessel at every tier: few, big, and each the plant's reason)
  if (F.vessels.length) { geo.bend = null; geo.part('vessels'); }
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
    if (sock.picked != null && (recipe.leafDrop ?? 0) >= sock.picked) return;          // (picked: gone once that share of its leaves has fallen, a vineyard's grapes picked before winter: FLORA VINES FIX)
    const fl = flowerOf(sock.flower), R = stream(hash(seed, 101, si)), k = (sock.size ?? 1), f = k === 1 ? fl : { ...fl, size: fl.size * k }, cloud = sock.as ? sock.as === 'cloud' : f.size < H * 0.03;
    if (cloud && stage >= 1.95 && !sock.fruit) return;          // (blossom over: the tree in leaf only; a flower of its own size leaves its seed head, FLORA GROW)
    const spent = f.card && f.fade && f.fade.cards && f.fade.shrink < 0.3 ? lerp(1, 0.1, smooth(1.55, 1.95, stage)) : 1;          // (a card head that withers away, a lilac's cone: going over, fewer and fewer, a tenth keep their dry heads, the rest's triangles back to the leaves, FLORA SHRUBS)
    const firstYear = smooth(sock.from ?? 0.6, Math.min(1, (sock.from ?? 0.6) + 0.18), g);          // (a plant's first flowering: a few heads, more each year, not all at once)
    let ends = ax.all.filter((A) => A.tag !== '_twig' || !sock.on).filter((A) => (sock.on ? sock.on.includes(A.tag) : A.rule.tube !== false && !ax.all.some((B) => B.parent === A)));
    if (!ax.all.some((A) => A.rule.tube !== false) && !(sock.on && (ends.length || (recipe.axes || []).some((r) => sock.on.includes(r.tag))))) {          // no stems at all (a grass tuft): it sends up its own flower stalks (unless it names stemless places of its own, as a water lily's on the water: FLORA NEW 1)
      const n = sock.stalks ?? 5, wood = { bark: 'fibre', a: '#4f7a34', b: '#8fb058' }; ends = [];
      for (let i = 0; i < n; i++) { const az = R.range(0, TAU), d0 = R.range(0.02, 0.1) * H, lean = R.range(0.05, 0.3), len = H * R.range(0.95, 1.4), L = limb(R, [Math.cos(az) * d0, 0, Math.sin(az) * d0], norm([Math.cos(az) * lean, 1, Math.sin(az) * lean]), len, 0.002 + len * 0.003, 0.0012, { segs: 3, pull: UP, strength: 0.1, wander: 0.08, bulge: 0, sag: 0, elbow: 0 });
        const A = { ...L, span: len, level: 1, tag: '_stalk', rule: { tag: '_stalk', flare: 1, roots: 0, wood, plain: true }, id: hash(seed, 103, si, i) & 0x3fffffff, order: R(), cg: 1, phase: R(), R }; F.stalks.push(A); ends.push(A); }
    }
    const cc = crown && crown.c ? crown.c : [0, H * 0.5, 0], cr = crown && crown.r ? crown : { c: cc, r: [H * 0.4, H * 0.4, H * 0.4] };
    const massAt = (p) => { let best = null; for (const c of leafMasses) if (c.r && len(sub(c.p, p)) < c.r * 0.7 && (!best || c.r > best.r)) best = c; return best; };
    const picked = (A) => { const tip = A.pts[A.pts.length - 1], o = (hash(A.id, 107, si) >>> 0) / 4294967296; return o < (sock.share ?? 1) * spent * lerp(0.25, 1, firstYear) && !(sock.where === 'top' && tip[1] < H * 0.62) && !(sock.where === 'outer' && crown && len(inCrown(tip, crown)) < 0.7); };
    // BLOSSOM BY THE CARDFUL. Where the flower is small on its plant (a cherry's on a cherry tree, any flower in a socket
    // on an oak) it is drawn as the leaf masses are: lumps of cards, each card a painted bunch of many flowers, at the tip
    // of every chosen twig and back along it, standing out at the surface of any leaf mass it grows in. So a tree in
    // blossom is a cloud of it, seen from across a field, in the plant's own draw call, thinned by the detail like leaves.
    if (cloud) {
      // (the season with no step: buds are few small cards, green-tinged, swelling and whitening as they open; then the
      // blossom thins as the petals fall, and the leaves come: FLORA GROW)
      const C = f.colours, ring = f.shape === 'ring', puff = (sock.puff ?? 0.05) * H, bud = 1 - smooth(0, 0.9, stage), open = stage < 1 ? lerp(0.4, 1, 1 - bud) : clamp(2 - stage, 0, 1);
      const rule = { type: 'blossom', count: Math.max(stage > 1.7 ? 1 : 2, Math.round((sock.count ?? 5) * open)), size: (sock.card ?? 0.075) * H * lerp(1, 0.55, bud) * (stage > 1 ? lerp(1, 0.75, clamp(stage - 1, 0, 1)) : 1), q: [0.25, 0.5], cells: [sock.cell || (ring ? 'corymb' : 'blossom')], leaf: { a: mixH(C.base, mixH(C.back, '#a8506a', 0.6), 0.6 * bud), b: mixH(C.tip, mixH(C.base, '#c87890', 0.5), 0.75 * bud), c: ring ? C.centre2 : C.centre2, mute: 0 }, flat: sock.flat ?? 0.9, turn: 0.4, cup: 0.12, twigs: false, ...(sock.upBias != null ? { upBias: sock.upBias } : {}), ...(sock.upright ? { upright: true } : {}) };          // (cell: a blossom picture of its own, a redbud's or a jacaranda's; upBias: blossom that faces up, a dogwood's: FLORA BROADLEAF 2)
      // FRUIT: as the blossom goes, bunches of fruit swell where it was, green and then their own colour (`flowers.fruit`:
      // { a, b (shade and light when ripe), card (a bunch's size, a share of the height), count (cards to a bunch) }: FLORA GROW;
      // c: the third colour when ripe, a tomato's green calyx or a cotton boll's brown husk, FLORA CROPS)
      const fr = sock.fruit, ripeF = fr ? smooth(1.3, 1.95, stage) : 0, fruitRule = fr && ripeF > 0 ? { type: 'blossom', count: Math.max(1, Math.round((fr.count ?? 2) * lerp(0.5, 1, ripeF))), size: (fr.card ?? 0.03) * H * lerp(0.6, 1, ripeF), q: [0.25, 0.5], cells: [fr.cell || 'corymb'], leaf: { a: ripen('#3e5a1c', fr.mid && fr.mid.a, fr.a, ripeF), b: ripen('#7a9a3a', fr.mid && fr.mid.b, fr.b, ripeF), c: mixH('#5a7a2a', fr.c || fr.a, ripeF), mute: 0 }, ...(sock.upright ? { upright: true } : {}) } : null;          // (upright: blossom and fruit cards stood up, a lavender's spikes and its spent stalks: FLORA SHRUBS FIX)
      for (const A of ends) {
        if (!picked(A)) continue;
        if (fruitRule) {          // (one bunch on each twig that flowered, set out on its leaf mass where it is seen)
          const Rf = stream(hash(seed, 139, A.id, si)), p0 = A.pts[A.pts.length - 1], m = massAt(p0); let p = p0;
          if (m) { const out = norm(add(norm(sub(m.p, cc)), mul(unit(Rf), 0.6))); p = [m.p[0] + out[0] * m.r * 0.85, m.p[1] + out[1] * m.r * 0.7 - m.r * 0.1, m.p[2] + out[2] * m.r * 0.85]; }
          const i0 = F.cards.length; clump(Rf, F.cards, p, puff * 0.8, fruitRule, cr);
          let firstF = 2; for (let i = i0; i < F.cards.length; i++) { F.cards[i].blossom = true; F.cards[i].fruit = true; F.cards[i].bright = 0.5; if (sock.upright) F.cards[i].keepTop = true; F.cards[i].order = 0.05 + 0.5 * F.cards[i].order; firstF = Math.min(firstF, F.cards[i].order); }
          let hostF = { ax: A, t: 1 }; if (m && len(sub(p, p0)) > puff * 0.3) { const sp = spur(p0, p, Math.max(0.003, H * 0.0012), A.rule.wood, hash(A.id, 143), firstF); sp.host = hostF; F.stalks.push(sp); hostF = { ax: sp, t: 1 }; }          // (set out on its leaf mass, it hangs from its twig on a stalk of its own, as the blossom lumps do: FLORA JOINS)
          F.centres.push({ p, r: puff * 0.8, rule: fruitRule, cr, key: hash(A.id, 141), own: true, blossom: true, host: hostF });
          if (stage >= Math.min(1.97, fr.over ?? 9)) continue;          // (the blossom all gone; `fruit.over`: gone by then where the berries replace it, an elder's plates: FLORA SHRUBS)
        }
        const Rq = stream(hash(seed, 127, A.id, si)), n = Math.max(1, Math.round((sock.along ?? 2) * lerp(1, 0.45, bud) * (stage > 1 ? lerp(1, 0.3, clamp(stage - 1, 0, 1)) : 1)));          // (buds: fewer lumps, tight and pink, before the cloud opens)
        for (let q = 0; q < n; q++) {
          const t = 1 - q * (sock.gap ?? 0.45) * Rq.range(0.7, 1.2), m0 = pointOn(A, Math.max(0.05, t)), sr = sock.surface && A.rad ? radiusOn(A, Math.max(0.05, t)) : 0;
          const p0 = sr > 0.004 ? (() => { const dd = dirOn(A, Math.max(0.05, t)), sd = sideOf(dd), bd = cross(dd, sd), az = Rq.range(0, TAU); return mad(m0, add(mul(sd, Math.cos(az)), mul(bd, Math.sin(az))), sr * 0.85); })() : m0, m = sock.onWood ? null : massAt(p0);          // (onWood: blossom on the bare wood itself, never set out on a leaf mass, a redbud's before its leaves: FLORA BROADLEAF 2)          // (surface: on a thick limb or the trunk the blossom sits on its bark, not inside it, a redbud's: FLORA BROADLEAF 2)
          let p = p0; if (m) { let out = norm(add(norm(sub(m.p, cc)), mul(unit(Rq), q ? 0.9 : 0.35))); const deep = sock.deep ? Rq.range(1 - sock.deep, 1) : 1; p = [m.p[0] + out[0] * m.r * 0.95 * deep, m.p[1] + out[1] * m.r * 0.8 * deep, m.p[2] + out[2] * m.r * 0.95 * deep]; }          // (deep: blossom set in among the leaves as well as on them, so green shows between)
          const r = puff * Rq.range(0.8, 1.25) * (q ? 0.85 : 1), i0 = F.cards.length;
          clump(Rq, F.cards, p, r, rule, cr);
          if (F.cards.length > i0) F.cards[i0].order = 0.061 + 0.2 * F.cards[i0].order;          // (one card of every lump is among the last to go, so a thinned tree is still in blossom all over, not here and there)
          let first = 2; for (let i = i0; i < F.cards.length; i++) { if (sr > 0.004 && !m) F.cards[i].onBark = true; if (sock.upright) F.cards[i].keepTop = true; F.cards[i].blossom = true; F.cards[i].bright = sock.bright ?? 0.62; F.cards[i].col = [F.cards[i].col[0] * 0.5, F.cards[i].col[1] * 0.6]; first = Math.min(first, F.cards[i].order); }
          let host = { ax: A, t: Math.max(0.05, t) };          // (in the wind it rides on its twig, or on the end of its spur)
          if (m) { const sp = spur(p0, p, Math.max(0.003, H * 0.0012), A.rule.wood, hash(A.id, 137, q), first); sp.host = host; F.stalks.push(sp); host = { ax: sp, t: 1 }; }
          for (let P = A; P && P.pts; P = P.parent) P.flCard = Math.min(P.flCard ?? 2, first);          // (the twig, and the wood it grows from, is drawn whenever its blossom is)          // (set out on a leaf mass, it is joined to its twig by a spur, drawn whenever any of its cards is)
          F.centres.push({ p, r, rule, cr, key: hash(A.id, 131, q), own: true, blossom: true, host });
        }
      }
      return;
    }
    const mine = F.blooms.length, stemSegs = []; for (const B of ax.all) if (B.rule.tube !== false) for (let i = 0; i + 1 < B.pts.length; i++) stemSegs.push([B.pts[i], B.pts[i + 1], B]);
    for (const A of ends) {
      if (!picked(A)) continue;
      const tip = A.pts[A.pts.length - 1], m = sock.clear === false ? null : massAt(tip), Rq = stream(hash(seed, 109, A.id, si)), per = sock.per ?? 1;
      const endR = A.rad ? A.rad[A.rad.length - 1] : 0, clear = endR > f.size * 0.3 ? mad(tip, dirOn(A, 0.999), endR * (A.rule.cap ? Math.min(1.05, (A.rule.cap === true ? 0.7 : A.rule.cap) * 0.85) : 1.05)) : tip;          // (on a rounded cap, just inside its top: FLORA DESERT)          // (a thick stem's flower sits on its end, clear of it, as a cactus's)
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
        const hs = carry(f, end, stage, stream(hash(seed, 109, A.id, si, q))), single = !off && q === 0 && per === 1 && hs.length === 1 && (f.carry.how || 'single') === 'single' && clear === tip && A.pts && A.span;
        if (sock.sizeK && recipe.support) for (const h of hs) h.size *= Array.isArray(sock.sizeK) ? lerp(sock.sizeK[0], sock.sizeK[1], (hash(h.key, 157) >>> 0) / 4294967296) : sock.sizeK;          // (FLORA VINES sizeK: the same flower bigger on one support, as a wisteria's chains are longest hung under a pergola; [a, b]: each its own size in that range, FLORA VINES FIX)
        if (sock.longK && recipe.support) for (const h of hs) if (h.long) h.long *= Array.isArray(sock.longK) ? lerp(sock.longK[0], sock.longK[1], Math.pow((hash(h.key, 151) >>> 0) / 4294967296, 0.8)) : sock.longK;          // (FLORA VINES FIX longK: a chain of cards that long times its own, each its own length within the range: an old wisteria's chains, long and uneven, hanging from a pergola)
        if (sock.hang && recipe.support) for (const h of hs) h.d = norm(add(mul(norm(h.d), 1 - sock.hang), [0, -sock.hang, 0]));          // (FLORA VINES hang: chains that hang straight down under their stem, as a wisteria's do, whichever way the stem runs)
        for (const h of hs) clearHead(h, f, A, stemSegs, off);
        if (single) hs[0].neck = neckFor(A, hs[0], f, F, ax);          // (a nodding head: the stem's top arches over into its back, FLORA JOINS)
        for (const h of hs) F.blooms.push({ ...h, fl: f, order: (hash(h.key, 113) >>> 0) / 4294967296, root: off ? tip : null, via: h.from ? (off ? end.p : h.from) : null, endKey: end.key, out: end.d, wood: A.rule.wood, axis: A, hostAx: A, bare: bareStalk(recipe, A.tag) });          // (bare: a head that ends a stalk of its own: it is never left out while its stalk is drawn, or the stalk stands bare)          // (its own place in the queue: as the detail drops, flowers go one by one, not a stem at a time)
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
        for (let k = 2; k <= 8 && cut === 1; k++) { const t = k / 8, pt = leafAt(lf, t); for (const [c, r] of balls) if (len(sub(pt, c)) < r + Math.min(lf.w * 0.25, r * 0.5)) { cut = (k - 1) / 8; break; } }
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
      b.axis = null; b.links = b.neck ? [b.neck] : [];
      // (in the wind each little stalk rides on what it grows from: the first on the stem, the next on the end of the first)
      const A = b.hostAx; let first = joined.get(b.endKey);
      if (b.root && A && A.pts) { const tr = paramOn(A, b.root).t; b.root = pointOn(A, tr); }          // (the first little stalk starts ON the stem, where the head stood before it was set out, never in the air beside it: FLORA JOINS)
      if (!first && b.via && b.root && len(sub(b.via, b.root)) > f.size * 0.1) { first = spur(b.root, b.via, stemR * 1.4, sock.stemWood || b.wood, b.key, 0); first.host = { ax: A, t: paramOn(A, b.root).t }; joined.set(b.endKey, first); b.links.push(first); }
      const from = b.via || b.root; if (from && len(sub(b.p, from)) > f.size * 0.06) { const sp = spur(from, b.p, stemR, sock.stemWood || b.wood, b.key + 1, 0); if (b.lead) Object.assign(sp, arcPts(from, b.p, b.lead, headDir(b.fl, b), stemR));          // (lead: a lily's flower stalk arches from the stem into the head's back, FLORA FLOWERS 2 FIX)
      sp.host = first && b.via ? { ax: first, t: 1 } : { ax: A, t: paramOn(A, from).t }; b.links.push(sp); }
      b.on = b.links.length ? b.links[b.links.length - 1] : first && b.via ? first : null;          // (the stalk whose end the head sits on)
      if (b.on && !b.neck && !b.long) {          // (a head on a little stalk of its own faces no further from the way that stalk runs than SPUR_TURN: else the stalk ran on into it, FLORA JOINS)
        const P = b.on.pts, u = norm(sub(P[P.length - 1], P[P.length - 2])), D = headDir(b.fl, b), a = Math.acos(clamp(dot(u, D), -1, 1));
        if (a > SPUR_TURN) { let k = cross(u, D); if (len(k) < 1e-4) k = sideOf(u); k = norm(k); b.d = add(add(mul(u, Math.cos(SPUR_TURN)), mul(cross(k, u), Math.sin(SPUR_TURN))), mul(k, dot(k, u) * (1 - Math.cos(SPUR_TURN)))); b.dFinal = true; }
      }
    }
  });
 if (recipe.support) F.blooms = F.blooms.filter((b) => { const D = headDir(b.fl, b), reach = b.long ?? b.size * (b.fl.card ? b.fl.card.h : 1); return b.p[1] + Math.min(0, D[1]) * reach > 0.01; });          // (FLORA VINES: a chain or a bunch that would hang into the ground, off a vine sprawled on it, is not grown; a chain of cards as long as it is drawn: FLORA VINES FIX)
  // (and no head's little stalk, nor any stem, through a neighbour head, of its own bunch or another's: a head still
  // crossed is stood further out along the way it faces, its own little stalk drawn out to it; FLORA JOINS)
  const stemSegs = []; for (const B of ax.all) if (B.rule.tube !== false) { const n = B.pts.length - 1; for (let i = 0; i < n; i++) stemSegs.push([B.pts[i], B.pts[i + 1], B]); if (!B.rule.whole) for (let m = 1; m <= Math.max(n - 1, 6); m++) if (m !== n) for (let i = 0; i < m; i++) stemSegs.push([pointOn(B, i / m), pointOn(B, (i + 1) / m), B]); }          // (as grown, and as drawn in fewer pieces at the lower tiers; `whole`: a stem always drawn in all its pieces, with `allSegs`, a wisteria's limb along a beam: FLORA VINES FIX)
  const leafCards = F.cards.filter((k) => !k.blossom), inLeafCard = (b, p) => { const c = mad(p, b.d, b.size * 0.2), r = b.size * 0.45; return leafCards.some((k) => { const v = sub(c, k.c), n = norm(cross(k.r, k.u)); return Math.abs(dot(v, n)) < r && Math.abs(dot(v, k.r)) < k.w * 0.42 && Math.abs(dot(v, k.u)) < k.h * 0.42; }); };          // (and not into a leaf card: the heads were stood clear of those first)
  for (let pass = 0; pass < 3; pass++) {
    const allSegs = stemSegs.slice(); for (const st of F.stalks) for (let i = 0; i + 1 < st.pts.length; i++) allSegs.push([st.pts[i], st.pts[i + 1], st]); for (const b of F.blooms) for (const st of b.links) allSegs.push([st.pts[0], st.pts[st.pts.length - 1], st]);
    let moved = 0;
    for (const b of F.blooms) {
      if (b.long || !b.on || b.neck) continue;
      const D = headDir(b.fl, b), body = headBody(b.fl, b.size, b.long), mine = new Set(b.links), segs = allSegs.filter((sg) => !mine.has(sg[2]));
      const near = nearSegs(segs, b.p, headReach(b, body) * 2.8); if (!headHit(b.p, D, b.size, body, near, null)) continue;
      const S0 = sideOf(D), B0 = cross(D, S0), ways = [D]; for (const a of [0.6, 1.2]) for (let k = 0; k < 8; k++) { const c = (k / 8) * TAU; ways.push(norm(add(mul(D, Math.cos(a)), mul(add(mul(S0, Math.cos(c)), mul(B0, Math.sin(c))), Math.sin(a))))); }
      let to = null; for (let k = 1; k <= 8 && !to; k++) for (const w of ways) { const p = mad(b.p, w, b.size * 0.2 * k); if (!headHit(p, D, b.size, body, near, null) && !inLeafCard(b, p)) { to = p; break; } }          // (the nearest clear place, out along its face first, then out and to a side)
      if (to) { b.p = to; const P = b.on.pts; P[P.length - 1] = to.slice(); b.on.span = len(sub(to, P[0])); if (b.on.lead) Object.assign(b.on, arcPts(P[0], to, b.on.lead, b.on.D, b.on.rad[0])); moved++; }
    }
    if (!moved) break;
  }
  // (a head still crossed where nothing clear was found, in a crowded bunch, is a little smaller, as the ones squeezed
  // in a crowded bunch are; one that no smaller size clears is pinched off, as a gardener would)
  {
    const allSegs = stemSegs.slice(); for (const st of F.stalks) for (let i = 0; i + 1 < st.pts.length; i++) allSegs.push([st.pts[i], st.pts[i + 1], st]); for (const b of F.blooms) for (const st of b.links) allSegs.push([st.pts[0], st.pts[st.pts.length - 1], st]);
    const gone = new Set();
    for (const b of F.blooms) {
      const mine = new Set(b.links), segs = allSegs.filter((sg) => !mine.has(sg[2]) && !gone.has(sg[2]) && !(b.long && sg[2] === b.hostAx)), D = headDir(b.fl, b);          // (a spike of flowers is carried up its own stem)
      const near = nearSegs(segs, b.p, headReach(b, headBody(b.fl, b.size, b.long)) * 1.2);
      if (!headHit(b.p, D, b.size, headBody(b.fl, b.size, b.long), near, null)) continue;
      const k = HEAD_SQUEEZE.find((k) => !headHit(b.p, D, b.size * k, headBody(b.fl, b.size * k, b.long), near, null));
      if (k) b.size *= k; else { gone.add(b); for (const st of b.links) gone.add(st); if (!b.on || b.neck) { const A = b.hostAx; if (A) A.pinched = true; } }          // (one that ends its stem itself goes the same way, and its stem with it, back to the last leaf on it, as a stem not in flower)
    }
    if (gone.size) F.blooms = F.blooms.filter((b) => !gone.has(b));
  }
  // (a head turned or stood out above that now sits in a leaf card: that card is left out, as the flower sockets do)
  if (F.cards.length) { const pinch = new Set(); for (const b of F.blooms) { const c = mad(b.p, b.d, b.long ? b.size * 0.5 : b.size * 0.2), r = b.size * 0.5; for (const k of F.cards) if (!k.blossom && !pinch.has(k)) { const v = sub(c, k.c), n = norm(cross(k.r, k.u)); if (Math.abs(dot(v, n)) < r * 0.8 && Math.abs(dot(v, k.r)) < k.w * 0.4 && Math.abs(dot(v, k.u)) < k.h * 0.4) pinch.add(k); } } if (pinch.size) F.cards = F.cards.filter((k) => !pinch.has(k)); }
}
// NO STEM THROUGH A LEAF (FLORA JOINS). A single leaf whose blade a stem passes through (a rosette's leaves and the
// flower stalks rising among them, a stalk's leaf and its neighbour stalk) is turned on its own stalk, a little either
// way and then more, until no stem crosses it; if no way round is clear it is turned the way the stem crosses latest and
// cut short before it, as a gardener would see it grow. Its foot stays where it grows.
export const LEAF_CLEAR = { turns: [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2, Math.PI], lift: [0, -0.3, 0.3, -0.6], from: 0.14, to: 0.92, across: 0.6, rosette: { turn: 0.5, lift: 0.3, cut: 0.75 } };
// (a leaf from the ground in a crowded rosette, a balsamroot's, that the stalks rising among its fellows pass through
// wherever it turns: it is turned or shortened only a little, by `rosette`; if that does not clear it, it is left as it grew
// (`behind`), and the stalk reads as standing behind it. Turning it right round or cutting it to a stub lost the rosette.)
function leafSide(lf) {
  const d = lf.dir; let S = sideOf(d); const N0 = norm(cross(S, d)); if (N0[1] < 0) S = mul(S, -1);
  const ct = Math.cos(lf.twist || 0), st = Math.sin(lf.twist || 0); S = add(mul(S, ct), mul(N0[1] < 0 ? mul(N0, -1) : N0, st));
  if (lf.N0) { const c = cross(d, lf.N0); S = len(c) > 1e-4 ? norm(c) : sideOf(d); let N = norm(cross(S, d)); if (dot(N, lf.N0) < 0) { N = mul(N, -1); S = mul(S, -1); } S = add(mul(S, ct), mul(N, st)); }          // (FLORA VINES: a leaf facing out of its support, as emitLeaf lays it)
  return S;
}
function leafHit(lf, segs) {
  const S = leafSide(lf);
  let first = 2;
  for (const n of [1, 2, 3, 4, 6]) {          // (the blade as drawn in one piece down it, or two, three, four or six: every tier's)
    const rows = []; for (let k = 0; k <= n; k++) { const t = k / n; rows.push(leafAt(lf, t)); }
    for (const [a, b] of segs) for (let i = 0; i < n; i++) { const x = crossQuad(a, b, rows[i], rows[i + 1], S, lf.w * 0.5); if (x) { const t = (i + x[0]) / n; if (t > LEAF_CLEAR.from && t < LEAF_CLEAR.to && Math.abs(x[1]) < LEAF_CLEAR.across) first = Math.min(first, t); } }
  }
  return first < 2 ? first : null;
}
// (FLORA VINES) no leaf of a vine passes into what it grows on: one that would is turned back off the surface, mirrored in
// it; if it still would, out along the surface's way; if it still would, it is left out
function supInside(SUP) {
  const solid = { ...SUP, parts: [...SUP.parts.filter((P) => !P.ghost && !(P.r != null && P.r < 0.01)), { ground: true }] };          // (the ground too: no leaf goes under it)
  return (lf) => { for (let i = 1; i <= 4; i++) if (supNearest(solid, leafAt(lf, i / 4)).d < -0.002) return true; const m = leafAt(lf, 0.5), S = leafSide(lf); for (const k of [-0.45, 0.45]) if (supNearest(solid, mad(m, S, lf.w * k)).d < -0.002) return true; return false; };
}
function clearSupport(F, SUP) {
  const solid = { ...SUP, parts: [...SUP.parts.filter((P) => !P.ghost && !(P.r != null && P.r < 0.01)), { ground: true }] };          // (the ground too: no leaf goes under it)
  const inside = (lf) => { for (let i = 1; i <= 4; i++) if (supNearest(solid, leafAt(lf, i / 4)).d < -0.002) return true; const m = leafAt(lf, 0.5), S = leafSide(lf); for (const k of [-0.45, 0.45]) if (supNearest(solid, mad(m, S, lf.w * k)).d < -0.002) return true; return false; };          // (down its middle and out to its two sides)
  F.leaves = F.leaves.filter((lf) => {
    if (lf.pad || !inside(lf)) return true;
    const n = supNearest(solid, leafAt(lf, 0.5)).n, d = lf.dir; lf.dir = norm(sub(d, mul(n, 2 * dot(d, n)))); if (!inside(lf)) return true;
    lf.dir = norm(add(lf.dir, mul(n, 1.2))); return !inside(lf);
  });
}
function clearLeaves(F, ax, vine) {
  if (!F.leaves.length) return;
  const segs = []; for (const A of ax.all) if (A.rule.tube !== false) { const n = A.pts.length - 1; for (let i = 0; i < n; i++) segs.push([A.pts[i], A.pts[i + 1]]); for (let m = 1; m < n; m++) for (let i = 0; i < m; i++) segs.push([pointOn(A, i / m), pointOn(A, (i + 1) / m)]); }          // (the stem as grown, and as drawn in fewer pieces at the lower tiers)
  if (!segs.length) return;
  for (const lf of F.leaves) if (!lf.pad) clearLeaf(lf, segs);
  if (vine) F.leaves = F.leaves.filter((lf) => lf.pad || leafHit(lf, nearSegs(segs, lf.p, lf.l * 1.3 + lf.w + (lf.droop || 0) * lf.l)) == null);          // (FLORA VINES: a vine's leaf that no turn or cut clears of its stems is left out: a carpet of stems on a wall leaves some no way out)
}
const about = (k, v, a) => add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));
// one leaf turned (and if need be cut) clear of the stems; `at` where its foot is (the stem as drawn), else where it grows
function clearLeaf(lf, segs0, at) {
  {
    const segs = nearSegs(segs0, at || lf.p, lf.l * 1.3 + lf.w + (lf.droop || 0) * lf.l);
    let hit = leafHit(lf, segs); if (hit == null) return false;
    const k = lf.ax ? dirOn(lf.ax, Math.min(0.999, lf.t)) : UP, base = at || (lf.ax ? pointOn(lf.ax, lf.t) : lf.p);
    const ros = !lf.ax || lf.ax.rule.tube === false, R = LEAF_CLEAR.rosette, was = { dir: lf.dir, p: lf.p, l: lf.l, w: lf.w, cut: lf.cut };
    let best = { hit, dir: lf.dir, p: lf.p };
    search: for (const e of LEAF_CLEAR.lift) for (const a of LEAF_CLEAR.turns) {          // (turned round its stem, and raised or lowered a little)
      if (ros && (Math.abs(a) > R.turn + 1e-6 || Math.abs(e) > R.lift + 1e-6)) continue;
      let dir = about(k, lf.dir, a), p = add(base, about(k, sub(lf.p, base), a));
      if (e) { let x = cross(k, dir); if (len(x) < 1e-4) x = sideOf(dir); dir = norm(about(norm(x), dir, -e)); }
      const h = leafHit({ ...lf, dir, p }, segs);
      if (h == null) { best = { hit: null, dir, p }; break search; }
      if (h > best.hit) best = { hit: h, dir, p };
    }
    lf.dir = best.dir; lf.p = best.p;
    for (let n = 0; n < 4 && best.hit != null; n++) { const cut = Math.max(ros ? R.cut : 0.15, best.hit - 0.05); if (ros && (lf.cut ?? 1) * cut < R.cut - 1e-6) break; lf.l *= cut; lf.w *= cut; lf.cut = (lf.cut ?? 1) * cut; best.hit = leafHit(lf, segs); }
    if (ros && best.hit != null) { Object.assign(lf, was); lf.behind = true; }          // (no way clear: the leaf smaller, its shape kept, short of the stem)
    return true;
  }
}
// THE NECK (FLORA JOINS). A head that faces well away from the way its stem grows (a sunflower nodding, a snowdrop's or a
// bluebell's hanging bell, a poppy's hooked bud) used to sit on the stem's straight end, and the stem went on through it.
// Now the stem's top arches over into the head's back: the stem is drawn up to past the last thing it carries, and from
// there a neck of the same wood curves gently, as a real stalk does, and runs into the head's back; the head sits on the
// neck's end, facing as it always did. The neck turns only part of the way (a blooming sunflower's 30 to 60 degrees over
// its top 20 to 30 cm), enough that it meets the back of the head within `enter` of the head's own axis, so the stem
// stays behind the face; a head that droops further, gone to seed, pulls the neck further over. It is drawn in short
// pieces, so no elbow shows (about 11 degrees a piece, at most seven, at the best tier, three or four at Normal, two at Potato and below). In the wind the neck is the stem's own
// top: it leans as far at its end as the stem's tip did.
export const NECK = { min: 0.6, r: 0.8, step: 0.2, most: 7, turn: 0.85, share: 0.5, enter: 1.0, few: 2, fine: 0.4, least: 0.33, tail: 1.6, meet: 1.2 };          // (from what turn (radians) between stem and head a neck is made; how gently it curves, its radius as a share of the head's size; at most this turn a piece; how far it turns at most of itself (the share of the whole turn), unless the head needs it nearer than `enter` (radians) from its axis; at most this many pieces; fewest pieces drawn, and from what share of a stem's pieces down only those; below `least` (the lowest detail, as the Map tier draws herbs) one piece; how much shorter the pieces grow towards the head; the steepest angle (radians) from the head's axis the last piece may meet it at)
function neckFor(A, h, f, F, ax) {
  const D = headDir(f, h), u0 = dirOn(A, 0.999), th = Math.acos(clamp(dot(u0, D), -1, 1));
  if (th < NECK.min) return null;
  let guard = 0;          // (past everything else the stem carries)
  for (const B of ax.all) if (B.parent === A) guard = Math.max(guard, B.t);
  for (const l of F.leaves) if (l.ax === A) guard = Math.max(guard, l.t);
  for (const l of [...F.fans, ...F.crosses, ...F.shingles]) if (l.ax === A) guard = Math.max(guard, l.t);
  for (const c of F.centres) if (c.host && c.host.ax === A) guard = Math.max(guard, c.host.t);
  const phi = Math.max(th - NECK.enter, Math.min(th * NECK.share, NECK.turn));          // (how far the neck turns: gently, the rest the angle at which it meets the head's back)
  const span = polyLen(A.pts), want = phi * Math.max(h.size * NECK.r, radiusOn(A, 1) * 6), t0 = clamp(1 - want / span, Math.min(0.97, guard + 0.03), 0.97);
  if (t0 >= 0.97 && want / span > 0.05) return null;
  const P0 = pointOn(A, t0), u = dirOn(A, t0), Lr = span * (1 - t0), th1 = Math.acos(clamp(dot(u, D), -1, 1)), th0 = Math.max(th1 - NECK.enter, Math.min(th1 * NECK.share, NECK.turn)), m = clamp(Math.ceil(th0 / NECK.step), 2, NECK.most);
  let k = cross(u, D); if (len(k) < 1e-4) k = sideOf(u); k = norm(k);
  const turn = (v, a) => add(add(mul(v, Math.cos(a)), mul(cross(k, v), Math.sin(a))), mul(k, dot(k, v) * (1 - Math.cos(a))));          // (v turned by a about k)
  const pts = [P0], rad = [radiusOn(A, t0)], r1 = radiusOn(A, 1);
  for (let j = 1; j <= m; j++) { pts.push(mad(pts[j - 1], turn(u, th0 * (j - 0.5) / m), Lr / m)); rad.push(lerp(rad[0], r1, j / m)); }
  A.drawTo = t0;
  const rA = (A.rad[0] + A.rad[A.rad.length - 1]) / 2, bend = (A.rule.bend ?? stiffness(rA)) * span * (1 - t0 * t0) / Math.max(1e-4, Lr);
  const neck = { pts, rad, span: Lr, level: A.level, tag: A.tag, rule: { ...A.rule, tubeTo: undefined, stopAt: undefined, cap: undefined, allSegs: false, neck: true, flare: 1, roots: 0, bend, hang: false }, id: (A.id * 7 + 1) & 0x3fffffff, order: A.order, cg: A.cg, phase: A.phase, parent: A, t: t0, host: { ax: A, t: t0 }, neckOf: A, R: A.R, neckBase: th1 - th0, neckTurn: th0 };
  h.p = pts[m].slice(); h.d = D; h.dFinal = true;
  return neck;
}
// a thin plain stalk between two points (a flower's own stalk, a blossom spur), as an axis the tube drawer takes
// a flower stalk that leaves its stem along `lead` and curves over into the back of a head facing D (a lily's): four
// pieces, so it is drawn in four at the best tier and two below, an arch at every tier (FLORA FLOWERS 2 FIX)
function arcPts(a, b, lead, D, r) {
  const k = len(sub(b, a)), e = mad(b, D, -k * 0.2), c1 = mad(a, lead, k * 0.55), c2 = mad(e, D, -k * 0.25), pts = [];          // (its last piece runs straight into the head's back: e, the curve's end, is a piece back from the head along the way it faces)
  for (let i = 0; i <= 3; i++) { const t = i / 3, u = 1 - t; pts.push([0, 1, 2].map((j) => u * u * u * a[j] + 3 * u * u * t * c1[j] + 3 * u * t * t * c2[j] + t * t * t * e[j])); }
  pts.push(b.slice());
  return { pts, rad: pts.map((_, i) => r * lerp(1, 0.7, i / 4)), span: polyLen(pts), lead, D };
}
function spur(a, b, r, wood, key, order) {
  const d = len(sub(b, a));          // (one straight length, three sides: six triangles)
  return { pts: [a.slice(), b.slice()], rad: [r, r * 0.7], span: d, level: 2, tag: '_spur', rule: { tag: '_spur', flare: 1, roots: 0, wood, plain: true }, id: key & 0x3fffffff, order, cg: 1, phase: ((key >>> 0) % 997) / 997, parent: true, link: true };
}
// For the tests and the lab: does anything float, does any leaf go through a flower?
//   -> { heads, floating (heads further from wood or a stalk's end than a fifth of their size), leavesThrough (single
//        leaves passing through a head), cardsThrough (heads sitting in a leaf card), blossomOff (blossom cards that do
//        not reach their twig or spur) }
export function flowerCheck(recipe, seed = 1, bloom) {
  const sk = skeleton(recipe, seed, 1, bloom), F = sk.F, tubes = sk.ax.all.filter((A) => A.rule.tube !== false).concat(F.stalks), near = (p) => { let bd = Infinity; for (const A of tubes) for (let i = 0; i + 1 < A.pts.length; i++) { const a = A.pts[i], ab = sub(A.pts[i + 1], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1), r = A.rule && A.rule.cap && A.rad ? lerp(A.rad[i], A.rad[i + 1], t) : 0; bd = Math.min(bd, Math.max(0, len(sub(p, mad(a, ab, t))) - r)); } return bd; };          // (from a capped stem's surface, not its middle: a cactus joint's flower sits on its rounded end, FLORA DESERT)
  let floating = 0, leavesThrough = 0, cardsThrough = 0, blossomOff = 0;
  const nearBark = (p) => { let bd = Infinity; for (const A of tubes) for (let i = 0; i + 1 < A.pts.length; i++) { const a = A.pts[i], ab = sub(A.pts[i + 1], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1), r = A.rad ? lerp(A.rad[i], A.rad[i + 1], t) : 0; bd = Math.min(bd, Math.max(0, len(sub(p, mad(a, ab, t))) - r)); } return bd; };          // (blossom set on the bark (`surface`) is measured from the bark, not the wood's middle: FLORA BROADLEAF 2)
  const sock = recipe.flowers && !Array.isArray(recipe.flowers) ? recipe.flowers : {}, inLeaf = sock.leaves != null ? lerp(sock.leaves, 1, clamp((F.bloom ?? 1) - 1, 0, 1)) : 1;
  for (const b of F.blooms) {
    const ends = (b.links || []).map((s) => s.pts[s.pts.length - 1]); if (!ends.some((e) => len(sub(e, b.p)) < 1e-6) && near(b.p) > Math.max(0.004, b.size * 0.2) + (b.fl.card ? b.size * 0.3 : 0)) floating++;
    const c = mad(b.p, b.d, b.long ? b.size * 0.5 : b.size * 0.2), r = b.size * 0.5;
    for (const lf of F.leaves) for (let k = 2; k <= 8; k++) { const t = k / 8, pt = leafAt(lf, t); if (len(sub(pt, c)) < r * 0.8) { leavesThrough++; break; } }
    for (const k of F.cards) { if (k.blossom || (inLeaf < 1 && (k.phase * 7.3) % 1 > inLeaf)) continue; const v = sub(c, k.c), n = norm(cross(k.r, k.u)); if (Math.abs(dot(v, n)) < r * 0.8 && Math.abs(dot(v, k.r)) < k.w * 0.4 && Math.abs(dot(v, k.u)) < k.h * 0.4) { cardsThrough++; break; } }
  }
  for (const k of F.cards) if (k.blossom && (len(sub(k.c, k.clump)) > k.w * 0.52 || (k.onBark ? nearBark(k.clump) : near(k.clump)) > 1e-4 + k.w * 0.02)) blossomOff++;
  return { heads: F.blooms.length, floating, leavesThrough, cardsThrough, blossomOff, blossomCards: F.cards.filter((k) => k.blossom).length, stalks: F.stalks.length + F.blooms.reduce((n, b) => n + (b.links ? b.links.length : 0), 0) };
}
// LEAVES BY THE SEASON (FLORA DESERT): a plant that leafs out after rain and drops its leaves in the dry, an ocotillo's:
// `leafSeason: [[bloom, share in leaf], ...]` along the flowers' season (bloom 0 bud .. 1 open .. 2 over), drawn as the
// share of its leaves fallen (`leafDrop`, the larch's), so the same leaves come and go at every tier
export function leafShareAt(recipe, bloom) {
  const L = recipe.leafSeason; if (!L) return 1; const b = bloom ?? 1;
  if (b <= L[0][0]) return L[0][1]; for (let i = 1; i < L.length; i++) if (b <= L[i][0]) return lerp(L[i - 1][1], L[i][1], (b - L[i - 1][0]) / (L[i][0] - L[i - 1][0])); return L[L.length - 1][1];
}
function skeleton(recipe, seed, growth, bloom) {
  if (recipe.leafSeason && recipe.leafDrop == null) recipe = { ...recipe, leafDrop: 1 - leafShareAt(recipe, bloom) };
  const g = clamp(growth, 0.02, 1), ax = growAxes(recipe, seed, g), F = growFoliage(recipe, seed, g, ax, bloom);
  if (recipe.support) clearSupport(F, recipe.support);
  clearLeaves(F, ax, !!recipe.support);
  if (recipe.support) clearSupport(F, recipe.support);          // (and again, as clearing a leaf off its stems may turn it into the wall)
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
  return { recipe, ax, F, crown, size, g, seed, leafBoost: Math.min(recipe.youngLeaves ?? (isWoody(recipe) ? 1.6 : 2.6), Math.pow(size / vary, -0.4)),          /* (youngLeaves: how much bigger a young plant's leaf masses may be; a creosote's leaves are tiny at every age: FLORA DESERT) */          // (FLORA GROW: a sapling's clumps no bigger than that, or it is a ball on a stick)          // (a young plant's leaves are not as small as it is)
    windK: recipe.wind?.sway ?? 1, tubes, trunks: tubes.filter((A) => !(A.parent && A.parent.pts)), centreOf: new Map(F.centres.map((c) => [c.p, c])) };
}

// For the tests and the lab: does every clump have wood to grow from, and every limb end its leaves?
//   -> { clumps, floating (clumps with no wood within reach), bareTips (limb or twig ends with no clump), twigs (added to reach clumps) }
// where a plant's flower heads are, in metres (for rigs that frame one head close): [{ p, d, size, stage }]
export function headsOf(recipe, seed = 1, bloom) { const sk = skeleton(recipe, seed, 1, bloom); return sk.F.blooms.map((b) => ({ p: mul(b.p, sk.size), d: b.d, size: b.size * sk.size, stage: b.stage })); }
// A plant's wood as grown, in metres: each stem's line and thickness along it ({ tag, level, pts, rad, flare }), so a vine
// can be handed the trunk and limbs of a library tree to climb or hang from (support.js treeSupport, perch: FLORA VINES)
export function partsOf(recipe, opts = {}) { return skeleton(recipe, opts.seed ?? 1, opts.growth ?? 1, opts.bloom).F; }          // (FLORA FANTASY 2 FIX: a plant's foliage as grown, before it is drawn: its domes, crystals, ... for the tests)
// (FLORA BARK 3, for the tests and rigs: each stem's bark as laid: its wraps, metres round per strip at its foot, the same
// on its parent where it leaves it, and how tall a strip is against its width along it, from the grown stem, the girth
// taken as its log mean over each piece as barkRun lays it)
export function barkScales(recipe, opts = {}) {
  const sk = skeleton(recipe, opts.seed ?? 1, opts.growth ?? 1, opts.bloom), S = sk.size;
  return sk.ax.all.filter((A) => A.rule.tube !== false && !A.rule.plain && !A.rule.joints && !A.rule.ribs).map((A) => {
    const L = barkLay(A, sk.recipe), h = hostOf(A), H = h && h.ax.rule && h.ax.rule.tube !== false && h.ax.rad ? barkLay(h.ax, sk.recipe) : null;
    const along = []; for (let i = 1; i < A.pts.length; i++) { const l = len(sub(A.pts[i], A.pts[i - 1])), r0 = Math.max(A.rad[i - 1], 1e-3), r1 = Math.max(A.rad[i], 1e-3), r = Math.abs(r1 - r0) < 1e-6 * r0 ? r0 : (r1 - r0) / Math.log(r1 / r0), dv = L.V[i] - L.V[i - 1]; if (dv > 0 && Math.min(r0, r1) > 0.12 * A.rad[0]) along.push(l / (8 * dv * L.tall) / (L.K * r / L.wraps)); }
    return { tag: A.tag, level: A.level, bark: L.bark, wraps: L.wraps, foot: L.K * A.rad[0] * S / L.wraps, parentAt: H ? barkGirthK(h.ax.rule) * radiusOn(h.ax, h.t) * S / H.wraps : null, parentBark: H ? H.bark : null, tall: along };
  });
}
export function woodOf(recipe, opts = {}) { const sk = skeleton(recipe, opts.seed ?? 1, opts.growth ?? 1, opts.bloom), S = sk.size; return sk.ax.all.filter((A) => A.rule.tube !== false).map((A) => ({ tag: A.tag, level: A.level, pts: A.pts.map((p) => mul(p, S)), rad: A.rad.map((r) => r * S), flare: !A.parent ? (A.rule.flare ?? (A.level === 0 ? 1.7 : 1.25)) : 1, flareH: (A.rule.flareH ?? 3.6) * A.rad[0] * S })); }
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
  recipe = tierOf(recipe, quality);          // (a tier's own changes, FLORA NEAR)
  const sk = skeleton(recipe, seed, growth, bloom), geo = new Geo(false); geo.S = sk.size; geo.sk = sk; geo.track = new Map();
  emitAll(geo, sk, TIERS[quality] ?? quality, ANY_UV);
  const S = sk.size, P = geo.pos, bw = geo.bw, gaps = []; let joints = 0, gap = 0, drift = 0, worst = null;
  for (const [N, verts] of geo.track) {
    if (!N.host || !N.foot) continue;
    const H = N.host.ax, fs = H.rule && H.rule.tube === false && sk.recipe && sk.recipe.support ? footShift(geo, H) : null, at = fs ? add(pointOn(H, N.host.t), fs) : moved(geo, pointOn(H, N.host.t), H, N.host.t), hn = axisNode(sk, H), wood = geo.track.get(hn);          // (FLORA VINES: a head on a stalk too short to draw moves with its cane as drawn, as it is emitted)          // (the wood where it is drawn: FLORA JOINS sits parts on that)
    joints++;
    const g = Math.max(0, len(sub(N.foot, at)) - radiusOn(H, N.host.t) * 1.2) * S;
    if (g > 0.005 && !N.snapped) gaps.push({ g: +g.toFixed(3), kind: N.kind, on: H.tag, at: +N.host.t.toFixed(2) });          // (a part snapped in at the far tiers is a mass of the crown: joinCheck holds it by overlap)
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
// the wood as drawn for these options (FLORA WILLOW 2, for the tests): [{ tag, pts (metres) }], the Map form's too
export function drawnWood(recipe, opts = {}) {
  recipe = tierOf(recipe, opts.quality);
  const sk = skeleton(recipe, opts.seed ?? 1, opts.growth ?? 1), { detail, asMap } = chooseDetail(sk, recipe, opts), geo = new Geo(true); geo.S = sk.size; geo.sk = sk;
  if (asMap) drawMap(geo, sk, asMap, ANY_UV); else emitAll(geo, sk, detail, ANY_UV);
  return [...geo.wood].map(([A, w]) => ({ tag: A.tag, pts: w.pts.map((p) => mul(p, sk.size)) }));
}
// a weeping willow's strands at a tier (WILLOW): how many are drawn, how many hang from wood that is not drawn (a strand
// floating in the air), the pictures they carry, and how far each swings at its top and at its tip in its own sway
export function strandCheck(recipe, quality = 'normal', seed = 1, growth = 1) {
  recipe = tierOf(recipe, quality);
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
// ------------------------------------------------------------------ FLORA JOINS: is every part on what carries it?
// The game's maker saw a marsh marigold's stems not quite touching and a sunflower's stalk going right through its
// head. joinCheck grows a plant as it would be drawn (any tier, budget, age, season, seed) and measures, for every part
// drawn (a stem on its stem, a stalk on a stem, a leaf on its stalk, a leaf mass on its twig, a strand on its twig, a
// spray on the trunk, a flower head on its stem's end, a fruit on its branch), how far its foot is from the drawn
// surface of the wood it grows from: at rest, and in a strong wind at four moments of the stems' own sway (each corner
// moved as the shader moves it). And whether any drawn stem or twig passes through a flower head, a single leaf's blade
// or a fruit, its own or a neighbour's. A stem drawn whose flower heads are all left out (a cut stalk) is counted too.
//   -> { detail, map, parts, gaps: [{ kind, tag, gap (metres), wind, undrawn }] (the worst first), over (parts whose gap
//        is over the tolerance), through: [{ what, by, depth }], bareStalks, worst }
export const ISLAND_SNAP_BELOW = 0.3;          // (below this detail a leaf mass left in the air is moved in to the crown, not given a twig)
export const JOIN_TOL = { abs: 0.0015, rel: 0.5, mass: 0.5, map: 1 };          // (a gap may be 1.5 mm, or half the stem's own thickness at the joint; a leaf mass needs wood within half its reach; the Map form's few big cards hold where their squares meet, as they read from afar as one crown)
const SWAY_AT = [0, Math.PI / 2, Math.PI, Math.PI * 1.5];
// (a head's body, for "does a stem pass through it": a drum from its base along the way it faces)
const headBody = (f, size, long) => { const k = f.card; return { depth: long ? long : k ? size * (k.h ?? 1) : f.shape === 'bell' || f.shape === 'trumpet' ? size * (f.deep ?? 1.2) : f.shape === 'goblet' ? size * 0.8 : f.shape === 'ring' ? size * 0.22 : size * 0.4, radius: (k ? size * (k.w ?? 1) : size) * (long ? 0.25 : 0.4) }; };          // (a spike of flowers carried up its stem: its middle; a neighbour's stalk may pass among its outer bracts, as in a real clump, never through its middle: FLORA JOINS)
function headJoin(b, size) {
  const f = b.fl, host = b.on ? { ax: b.on, t: 1 } : b.hostAx ? { ax: b.hostAx, t: paramOn(b.hostAx, b.p).t } : null, D = headDir(f, b);
  return { kind: 'head', tag: f.id || f.shape, host, foot: b.p, head: { p: b.p, D, size, ...headBody(f, size, b.long), spike: !!b.long, stem: b.hostAx, on: b.on, laid: !!b.laid } };
}
// (the pieces of stem that come within r of p: the only ones worth testing against a head or a leaf there)
function nearSegs(segs, p, r) {
  const out = [], r2 = r * r;
  for (const sg of segs) { const a = sg[0], b = sg[1], ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], ap = [p[0] - a[0], p[1] - a[1], p[2] - a[2]], L = ab[0] * ab[0] + ab[1] * ab[1] + ab[2] * ab[2], t = L > 0 ? clamp((ap[0] * ab[0] + ap[1] * ab[1] + ap[2] * ab[2]) / L, 0, 1) : 0, x = ap[0] - ab[0] * t, y = ap[1] - ab[1] * t, z = ap[2] - ab[2] * t; if (x * x + y * y + z * z <= r2) out.push(sg); }
  return out;
}
const headReach = (b, body) => body.depth + body.radius + b.size;          // (how far from a head's foot a stem can reach into it)
// how deep any of these stem pieces goes into a head's body (0: none)
function headHit(p, D, size, body, segs, skip) {
  const tau = size * 0.06, dp = body.depth, r2 = body.radius * body.radius, D0 = D[0], D1 = D[1], D2 = D[2]; let deep = 0;
  for (const sg of segs) {
    if (sg[2] === skip) continue;
    const a = sg[0], b = sg[1], ax = a[0] - p[0], ay = a[1] - p[1], az = a[2] - p[2], bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
    for (let k = 0; k <= 8; k++) {          // (nine points along the piece: as before, without making a vector for each)
      const f = k / 8, vx = ax + bx * f, vy = ay + by * f, vz = az + bz * f, along = vx * D0 + vy * D1 + vz * D2;
      if (along <= tau || along >= dp) continue;
      const cx = vx - D0 * along, cy = vy - D1 * along, cz = vz - D2 * along;
      if (cx * cx + cy * cy + cz * cz < r2) deep = Math.max(deep, Math.min(along, dp - along));
    }
  }
  return deep;
}
// NO STEM THROUGH A HEAD (FLORA JOINS): a head that a neighbour's stem would pass through (a crowded clump, a side shoot
// under its stalk's own head) is tilted, a little and then more, the nearest way that is clear; the neck then carries its
// stem round into it if the tilt is large
export const SPUR_TURN = 1.0;
export const OPEN_AT = 0.3;          // (from what stage a head counts as open, for `openFirst`: FLORA FLOWERS 2 FIX)
export const HEAD_SQUEEZE = [0.85, 0.7, 0.55];
export const HEAD_CLEAR = { tilts: [0.3, 0.6, 0.9, 1.2], around: 8 };
function clearHead(h, f, A, segs0, push) {
  const D = headDir(f, h), body = headBody(f, h.size, h.long), segs = nearSegs(segs0, h.p, headReach(h, body) * 2.6); if (h.long || !headHit(h.p, D, h.size, body, segs, push ? null : A)) return;
  const S0 = sideOf(D), B0 = cross(D, S0); let best = null;
  for (const a of HEAD_CLEAR.tilts) { for (let i = 0; i < HEAD_CLEAR.around; i++) { const az = (i + 0.5 * (h.key % 2)) / HEAD_CLEAR.around * TAU, d = norm(add(mul(D, Math.cos(a)), mul(add(mul(S0, Math.cos(az)), mul(B0, Math.sin(az))), Math.sin(a)))); const dd = headHit(h.p, d, h.size, body, segs, A); if (!best || dd < best.dd) best = { dd, d }; if (!dd) break; } if (best && !best.dd) break; }
  if (best) { h.d = best.d; h.dFinal = true; }
  if (best && best.dd && push) for (let k = 1; k <= 6; k++) { const p = mad(h.p, best.d, h.size * 0.2 * k); if (!headHit(p, best.d, h.size, body, segs, null)) { h.p = p; break; } }          // (a head set out on a leaf mass: stood further out on its own stalk, clear of the twigs)
}
// the share of a tube's segments drawn at a detail: the detail's own share, or all of them (`allSegs: true`), or at least
// the given share (`allSegs: 0.5`: a coiled stem keeps its turns round at every tier)
function segsKept(rule, segShare, geo, ax) { if (ax && ax.segCap) return Math.min(segsKept0(rule, segShare, geo, ax), ax.segCap / Math.max(1, ax.pts.length - 1)); return segsKept0(rule, segShare, geo, ax); }          // (FLORA NEAR: a bare curl drawn in at most `segCap` pieces: a speck needs no more)
function segsKept0(rule, segShare, geo, ax) { const a = rule.allSegs; if (Array.isArray(a)) return Math.max(segShare, lerp(a[0], a[1], smooth(0, (a[2] ?? 0.2) * (ax && ax.phase != null ? 0.5 + ax.phase : 1), geo && geo.detail != null ? geo.detail : 1)));          /* (each stem its own step, by its phase, so a budget is met closely) */ return a === true ? 1 : a ? Math.max(segShare, a) : segShare; }          // (allSegs [at the least detail, from `at` up, at]: a stem kept in more of its bends from a little above the least detail: FLORA FANTASY 2 FIX)
// (FLORA VINES) a vine's cheap tier: its fewer stems and leaves (`lowForms`, vines.js), with everything else the recipe on
// show has now (its season's colours, its flower, its dust)
// (FLORA NEAR) a recipe's own changes for one named tier (`tierForms: { potato: { foliage: [{ ...changes to rule 1 }],
// axes: [...], any other key } }`): foliage and axes are changed rule by rule (an empty slot keeps that rule as it is),
// every other key replaced. Only a plant grown at that tier by name gets them, so its other tiers stay exactly as they were.
function tierOf(recipe, q) {
  const T = q && recipe.tierForms && recipe.tierForms[q]; if (!T) return recipe;
  const by = (list, ch) => (ch ? list.map((r, i) => (ch[i] ? { ...r, ...ch[i] } : r)) : list);
  return { ...recipe, ...T, foliage: by(recipe.foliage || [], T.foliage), axes: by(recipe.axes || [], T.axes), tierForms: null, tierFormOf: q };
}
function lowOf(recipe, q) {
  recipe = tierOf(recipe, q);
  const L = recipe.lowForms && recipe.lowForms[q]; if (!L) return recipe;
  const fl = recipe.flowers && L.flowers && !Array.isArray(recipe.flowers) ? { ...recipe.flowers, on: L.flowers.on } : L.flowers ? recipe.flowers : null;
  return { ...recipe, axes: L.axes, foliage: L.foliage, flowers: fl, lowForms: null };
}
export function joinCheck(recipe, opts = {}) {
  recipe = lowOf(recipe, opts.quality);          // (FLORA VINES: a vine's own cheap tiers)
  const seed = opts.seed ?? 1, sk = skeleton(recipe, seed, opts.growth ?? 1, opts.bloom), { detail, asMap } = chooseDetail(sk, recipe, opts), S = sk.size;
  const geo = new Geo(false); geo.S = S; geo.sk = sk; geo.joins = []; geo.flat = new Set(); geo.vesselsDrawn = [];
  if (asMap) drawMap(geo, sk, asMap, ANY_UV); else emitAll(geo, sk, detail, ANY_UV);
  if (opts.test) {          // (the checker's own test: a join set out of place on purpose must be found)
    const J = geo.joins.find((j) => j.kind === 'stem' && j.host); if (J && opts.test.lift) J.foot = add(J.foot, [0, opts.test.lift, 0]);
    const H = geo.joins.find((j) => j.head && !j.head.spike); if (H && opts.test.pierce) { const h = H.head, D = norm(h.D), A = { tag: 'test', rule: {} }; geo.wood.set(A, { pts: [mad(h.p, D, -h.size), mad(h.p, D, h.size * 2)], rad: [0.002, 0.002], ts: [0, 1], sides: 3, ribs: false, bend: null }); }
  }
  const lean = opts.lean ?? 0.25, sway = opts.sway ?? 0.1;
  const states = [[0, 0, 0]].concat(opts.wind === false ? [] : SWAY_AT.map((ph) => [lean, sway, ph]));
  const move = (b, y, st) => { if (!st[0] && !st[1]) return [0, 0, 0]; const sn = Math.sin(st[2]) * st[1], cs = Math.cos(st[2]) * st[1], m = [b[0] * st[0] + b[1] * sn + b[4] * cs, b[2] * sn + b[5] * cs, b[3] * sn + b[6] * cs], up = Math.max(y, 0.05); if (opts.drop) m[1] -= Math.min((m[0] * m[0] + m[2] * m[2]) / (2 * up), 0.5 * up); return m; };          // (the shader's small drop that keeps a leaning stem's length is left out unless asked: it is not linear, so a part's foot and the straight piece of wood under it drop a little differently, up to two centimetres on a twelve-metre willow at the strongest lean; as FLORA 7's windJoints, the joint is measured by how the two lean and sway)
  const wood = [...geo.wood.entries()].map(([A, w]) => ({ A, ...w, inner: w.ribs ? 0.8 : Math.cos(Math.PI / Math.max(3, w.sides)), ringB: w.pts.map((_, i) => (w.bend && w.bend.rings ? bendAt(w.bend, null, w.bend.rings[i]) : NOBEND)) }));
  const byAx = new Map(wood.map((w) => [w.A, w]));
  // (how far a point is outside a drawn stem's surface, the stem moved as the state moves it; negative: inside)
  const outside = (w, q, st) => {
    let best = Infinity;
    const P = st[0] || st[1] ? w.pts.map((p, i) => add(p, move(w.ringB[i], p[1], st))) : w.pts;
    for (let i = 0; i + 1 < P.length; i++) { const a = P[i], ab = sub(P[i + 1], a), t = clamp(dot(sub(q, a), ab) / (dot(ab, ab) || 1), 0, 1), d = len(sub(q, mad(a, ab, t))) - lerp(w.rad[i], w.rad[i + 1], t) * w.inner; if (d < best) best = d; }
    return best;
  };
  const anyWood = (q, st) => { let best = Infinity; for (const w of wood) best = Math.min(best, outside(w, q, st)); return best; };
  const gaps = [], over = {}, clumps = new Map();
  // (a conifer's core: above where its trunk is drawn, its crossed core cards stand along the trunk's line, one over the
  // next; what sits on the trunk where they stand is held by them, as the trunk there is hidden in the crown)
  const core = new Map();
  for (const J of geo.joins) if ((J.kind === 'needles' || J.kind === 'cross') && J.host && J.reachUp) { const H = J.host.ax, l = core.get(H) || []; const dt = J.reachUp / Math.max(1e-6, H.span); l.push([J.host.t - dt, J.host.t + dt]); core.set(H, l); }
  const coreCards = geo.joins.filter((J) => J.kind === 'leaves' && J.card.conifer && !J.card.ofSpray && Math.abs(J.card.u[1]) > 0.95).map((J) => ({ c: J.card.c, hh: J.h * 0.5, hw: J.w * 0.5 }));          // (a conifer's tall core cards, standing on the trunk's line)
  const inCore = (q) => coreCards.some((k) => Math.abs(q[1] - k.c[1]) <= k.hh && Math.hypot(q[0] - k.c[0], q[2] - k.c[2]) <= k.hw * 0.5);
  const mapCards = asMap ? geo.joins.filter((J) => J.card).map((J) => { const sn = geo.snap && geo.snap.get(J.card.of || J.card.clump); return { c: sn ? add(J.card.c, sn) : J.card.c, r: 0.5 * Math.max(J.w, J.h) }; }) : [];          // (where drawn: snapped in, if it was)
  const onCards = (p, size) => mapCards.some((k) => len(sub(p, k.c)) < k.r + size * 0.3);
  const coreTo = new Map(); for (const [H, l] of core) { const w = byAx.get(H); if (!w) continue; let to = w.ts[w.ts.length - 1]; l.sort((a, b) => a[0] - b[0]); for (const [a, b] of l) if (a <= to + 1e-3) to = Math.max(to, b); coreTo.set(H, to); }
  for (const J of geo.joins) {
    if (J.kind === 'needles' && J.tuft && detail < ISLAND_SNAP_BELOW && !byAx.get(J.host.ax)) {          // (a needle tuft whose twig is not drawn, at the far tiers: a mass of the crown, as the leaf masses there)
      const c = clumps.get(J.tuft.key) || { kind: 'needles', centre: J.tuft.centre, reach: 0, host: null, key: J.tuft.key, tuft: true }; c.reach = Math.max(c.reach, J.tuft.reach); clumps.set(J.tuft.key, c); continue;
    }
    if (J.kind === 'leaves' || J.kind === 'blossom' || (J.kind === 'fruit' && J.card)) {          // (a leaf mass: gathered by its middle, measured once)
      const key = J.card.of || J.card.clump, c = clumps.get(key) || ((cm) => { const host = (cm || {}).host || null, off = host && !geo.isMap ? shiftAt(geo, host.ax, host.t) : null, sn = geo.snap && geo.snap.get(key); let centre = key; if (off) centre = add(centre, off); if (sn) centre = add(centre, sn); return { kind: J.kind, centre, reach: 0, host, key }; })(sk.centreOf.get(key)); c.reach = Math.max(c.reach, len(sub(J.card.c, key)) + 0.5 * Math.max(J.w, J.h)); clumps.set(key, c); continue;          // (where it is drawn: moved with its wood as drawn, and snapped in if it was)
    }
    if (J.kind === 'head' && !J.host) continue;
    if (J.host && J.host.ax.rule.floats) { gaps.push({ kind: J.kind, tag: J.tag || J.host.ax.tag, on: J.host.ax.tag, gap: 0, tol: JOIN_TOL.abs, wind: false, undrawn: true, floats: true }); continue; }          // (FLORA FANTASY 1: a part its recipe marks as floating free, on a stem that is not drawn (`floats`): meant to be in the air)
    if (J.host && J.host.ax.rule.tube === false && !(J.host.ax.parent && J.host.ax.parent.pts)) continue;          // (on a stem that is not drawn and stands on the ground, a rosette's heart: it springs from the soil)
    const H = J.host && J.host.ax, w = H ? byAx.get(H) : null;
    if (asMap && J.kind === 'head' && (!w || J.head.laid) && onCards(J.foot, J.head.size)) { gaps.push({ kind: J.kind, tag: J.tag, on: H ? H.tag : '', gap: 0, tol: JOIN_TOL.abs, wind: false, undrawn: true, laid: true }); continue; }          // (the Map form's flowers are laid on its crown's cards, as its leaves are: held if they are on them)
    if (w && J.host.t > w.ts[w.ts.length - 1] && coreCards.length && J.kind !== 'stem' && inCore(J.foot)) { gaps.push({ kind: J.kind, tag: J.tag || H.tag, on: H.tag, at: +J.host.t.toFixed(3), gap: 0, tol: JOIN_TOL.abs, wind: false, undrawn: false, core: true }); continue; }
    if (w && coreTo.has(H) && J.host.t > w.ts[w.ts.length - 1] && J.host.t <= coreTo.get(H) && len(sub(J.foot, pointOn(H, J.host.t))) < 0.05 * (H.span || 1) + (J.reachUp || 0)) { gaps.push({ kind: J.kind, tag: J.tag || H.tag, on: H.tag, at: +J.host.t.toFixed(3), gap: 0, tol: JOIN_TOL.abs, wind: false, undrawn: false, core: true }); continue; }
    let gap = 0, windy = false;
    for (const st of states) {
      const fb = st[0] || st[1] ? footBend(sk, J) : NOBEND, q = add(J.foot, move(fb, J.foot[1], st));
      const g = Math.max(0, (w ? outside(w, q, st) : anyWood(q, st)) - (J.own && J.ball ? J.own * 0.9 : 0));
      if (g > gap) { gap = g; windy = st !== states[0]; }
    }
    const rAt = w ? radiusAt(w, J.foot) : 0, rr = Math.min(rAt || Infinity, J.own && !J.ball ? J.own : Infinity), tol = Math.max(JOIN_TOL.abs, rr < Infinity ? JOIN_TOL.rel * rr * S : 0);
    gaps.push({ kind: J.kind, tag: J.tag || (H && H.tag) || '', on: H ? H.tag : '', at: J.host ? +J.host.t.toFixed(3) : null, drawnTo: w ? +w.ts[w.ts.length - 1].toFixed(3) : null, gap: gap * S, tol, wind: windy, undrawn: !w });
  }
  // (a leaf mass is on its wood if drawn wood reaches into it; where its twig is not drawn (the far tiers), it is still
  // held if it overlaps a mass that is, and so on through the crown: a mass is floating only if it and the masses it
  // touches make an island in the air, with no drawn wood in any of them)
  const C = [...clumps.values()], MT = asMap ? JOIN_TOL.map : JOIN_TOL.mass;
  for (const c of C) { c.gap = Infinity; const w = c.host ? byAx.get(c.host.ax) : null; for (const ww of wood) c.gap = Math.min(c.gap, outside(ww, c.centre, states[0]));          /* (its own twig, or any drawn wood it reaches into: a mass of leaves on a branch looks held, whichever twig it grew from) */ c.gap = Math.max(0, c.gap - MT * c.reach); c.own = !!w; }
  const held = C.map((c) => c.gap * S <= JOIN_TOL.abs || (!c.own && c.host == null && !c.tuft)), queue = C.map((_, i) => i).filter((i) => held[i]);
  while (queue.length) { const i = queue.pop(), a = C[i]; for (let j = 0; j < C.length; j++) if (!held[j] && len(sub(C[j].centre, a.centre)) < MT * (a.reach + C[j].reach)) { held[j] = true; queue.push(j); } }
  // (FLORA NEAR 2: a mass held only through two or more others, touching neither drawn wood nor a mass that does: far out
  // along a limb not drawn, the chain of masses holding it thins to nothing on screen and it reads as loose in the air.
  // `farMasses` counts them; `hangLoose` those of a hanging (`hang`) or `onWood` clumps rule: emitAll leaves out the onWood ones)
  const onW = C.map((c) => c.gap * S <= JOIN_TOL.abs), far = C.map((c, i) => held[i] && !onW[i] && c.host && !C.some((o, j) => onW[j] && j !== i && len(sub(o.centre, c.centre)) < MT * (o.reach + c.reach)));
  const farMasses = far.filter(Boolean).length, hangLoose = C.filter((c, i) => far[i] && !c.own && ((r) => r.hang || r.onWood)((sk.centreOf.get(c.key) || {}).rule || {})).length;
  C.forEach((c, i) => gaps.push({ kind: c.kind === 'leaves' ? 'leaf mass' : c.kind, tag: c.host ? c.host.ax.tag : '(laid on the crown)', on: c.host ? c.host.ax.tag : '', gap: held[i] ? 0 : c.gap * S, tol: JOIN_TOL.abs, wind: false, undrawn: !c.own, laid: !c.host, viaMasses: held[i] && c.gap * S > JOIN_TOL.abs }));
  for (const g of gaps) if (g.gap > g.tol && !g.laid) over[g.kind] = (over[g.kind] || 0) + 1;
  // THROUGH: drawn wood inside a head's body, across a single leaf's blade, inside a fruit
  const through = [], segs = []; for (const w of wood) for (let i = 0; i + 1 < w.pts.length; i++) segs.push({ A: w.A, a: w.pts[i], b: w.pts[i + 1], ra: w.rad[i], rb: w.rad[i + 1] });
  for (const J of geo.joins) {
    if (J.head) {
      const h = J.head, D = norm(h.D), tau = Math.max(h.size * 0.06, 0.002 / S); let deep = 0, by = null, own = false;
      for (const sg of segs) {
        if (h.spike && sg.A === h.stem) continue;          // (a spike of flowers is carried up its own stem)
        for (let k = 0; k <= 8; k++) { const u = k / 8, q = lerp3(sg.a, sg.b, u), r = lerp(sg.ra, sg.rb, u), v = sub(q, h.p), along = dot(v, D), across = len(mad(v, D, -along)); if (along > tau + r && along < h.depth && across < h.radius) { const d = Math.min(along - r, h.depth - along); if (d > deep) { deep = d; by = sg.A.tag; own = sg.A === h.stem || sg.A === h.on || sg.A.neckOf === h.stem; } } }
      }
      if (deep > 0) through.push({ what: 'head', tag: J.tag, sits: h.on ? h.on.tag : h.stem ? h.stem.tag + ' end' : '', by, own, depth: +(deep * S).toFixed(4), size: +(h.size * S).toFixed(3) });
    }
    if (J.leaf) {
      const lf = J.leaf, rows = []; for (let i = 0; i <= lf.steps; i++) { const t = i / lf.steps; rows.push(leafAt(lf, t)); }
      let hit = null;
      for (const sg of segs) { for (let i = 0; i < lf.steps && !hit; i++) { const x = crossQuad(sg.a, sg.b, rows[i], rows[i + 1], lf.S, lf.w * 0.5); if (x) { const t = (i + x[0]) / lf.steps; if (t > 0.14 && t < 0.92 && Math.abs(x[1]) < 0.55) hit = { by: sg.A.tag, t }; } } if (hit) break; }
      if (hit && !lf.behind) through.push({ what: 'leaf', tag: J.host.ax.tag, by: hit.by, depth: +hit.t.toFixed(2), cut: lf.cut ?? null });          // (a rosette leaf left as it grew, a stalk behind it: LEAF_CLEAR.rosette)
    }
    if (J.ball) {
      let deep = 0, by = null; for (const sg of segs) { if (J.ballSkip && sg.A === J.ballSkip) continue; for (let k = 0; k <= 8; k++) { const q = lerp3(sg.a, sg.b, k / 8), d = J.ball.r * 0.6 - len(sub(q, J.ball.p)); if (d > deep) { deep = d; by = sg.A.tag; } } }
      if (deep > 0) through.push({ what: 'fruit', tag: J.kind, by, depth: +(deep * S).toFixed(4) });
    }
  }
  // ON THE SUPPORT (FLORA VINES): a vine's stems that lie on its support touch it all the way (none floating off a wall,
  // none cutting through a post); nothing it carries (a hanging stem, a leaf, a flower head, a bunch) passes into it.
  // Thin wires and strings are left out: a bunch hangs through a vineyard's wire, as real ones do.
  const support = [], SUP = recipe.support;
  if (SUP) {
    const solid = { ...SUP, parts: SUP.parts.filter((P) => !P.ghost && !(P.r != null && P.r < 0.01)) };
    for (const w of wood) {
      const ru = w.A.rule || {}; if (!ru.climb && !ru.cling && !ru.guide && !ru.dodge) continue;
      const lies = (ru.climb || ru.cling || (ru.guide && !SUP.hanging)) && !ru.free;
      for (let i = 0; i < w.pts.length; i++) for (const p of i + 1 < w.pts.length ? [w.pts[i], lerp3(w.pts[i], w.pts[i + 1], 0.5)] : [w.pts[i]]) {
        if (i === 0 && w.A.parent && w.A.parent.pts) continue;          // (a side shoot's foot is on its parent stem, as the joins above check)
        const r = w.rad[Math.min(i, w.rad.length - 1)], h = supNearest(solid, p);
        if (h.d * S < -(0.5 * r * S + JOIN_TOL.abs)) support.push({ what: 'cuts', tag: w.A.tag, mm: +(-h.d * S * 1000).toFixed(1), at: p.map((v) => +(v * S).toFixed(2)), i, of: w.pts.length });
        if (lies) { const off = (supNearest(SUP, p).d - r) * S; if (off > JOIN_TOL.abs + JOIN_TOL.rel * r * S) support.push({ what: 'floats', tag: w.A.tag, mm: +(off * 1000).toFixed(1), at: p.map((v) => +(v * S).toFixed(2)), i, of: w.pts.length }); }
      }
    }
    for (const J of geo.joins) {
      if (J.leaf) { const lf = J.leaf; for (let i = 1; i <= lf.steps; i++) { const h = supNearest(solid, leafAt(lf, i / lf.steps)); if (h.d * S < -0.004) { support.push({ what: 'leaf in', tag: J.host.ax.tag, mm: +(-h.d * S * 1000).toFixed(1) }); break; } } }
      if (J.head) { const h = supNearest(solid, J.head.p); if (h.d < -J.head.size * 0.3) support.push({ what: 'head in', tag: J.tag || '', mm: +(-h.d * S * 1000).toFixed(1) }); }
    }
  }
  // a stem drawn that carries flower heads, none of them drawn: a cut stalk
  const hosts = new Set(sk.F.blooms.map((b) => b.hostAx).filter(Boolean)), shown = new Set(geo.joins.filter((J) => J.head && J.head.stem).map((J) => J.head.stem));
  const bareStalks = [...hosts].filter((A) => byAx.has(A) && !shown.has(A) && (!(isWoody(recipe) || (recipe.map && recipe.map.stems)) || bareStalk(recipe, A.tag)) &&          /* (a woody twig ending without its flower is a twig, as one out of flower is; so is a cactus's or an ocotillo's stem: FLORA DESERT) */ !(geo.cutTo && geo.cutTo.has(A)) && !(recipe.foliage || []).some((f) => f.type === 'face' || f.type === 'flower')).length;
  // OFF A LEAF THAT IS NOT THERE (FLORA NEAR): a flat axis (`tube: false`: a leaf's midrib, drawn only as its frond or its
  // leaves) carries what grows from it only while something of it is drawn. Any drawn stem, or pitcher, whose carrying
  // flat axis has nothing of its own in the mesh hangs from nothing; the joins above cannot see it, as they measure to
  // the axis, drawn or not. Told apart from `overAll`, so a plant with the fault is listed, not failed (offLeaf)
  const flatShown = new Set(geo.flat); for (const J of geo.joins) if (J.kind !== 'stem' && J.host && J.host.ax) flatShown.add(J.host.ax);
  const offLeafOf = (A) => { for (let P = A.parent; P; P = P.parent) if (P.rule && P.rule.tube === false && P.parent && !flatShown.has(P)) return P; return null; };
  const offLeaf = [];
  for (const w of wood) { const P = offLeafOf(w.A); if (P) offLeaf.push({ what: 'stem', tag: w.A.tag, on: P.tag }); }
  for (const v of geo.vesselsDrawn) if (v.host && (!byAx.has(v.host) || offLeafOf(v.host))) offLeaf.push({ what: 'pitcher', tag: v.host.tag, on: (offLeafOf(v.host) || v.host).tag });
  gaps.sort((a, b) => b.gap - a.gap);
  const real = gaps.filter((g) => !g.laid);
  return { detail, map: !!asMap, parts: gaps.length, gaps: real.slice(0, 8), support, over, viaMasses: gaps.filter((g) => g.viaMasses).length, farMasses, hangLoose, overAll: Object.values(over).reduce((a, b) => a + b, 0), worst: real[0] || null, through, bareStalks, offLeaf: offLeaf.length, offLeafParts: offLeaf.slice(0, 6), laid: gaps.filter((g) => g.laid).length, triangles: geo.tris };
}
// (the drawn stem's radius nearest a point)
function radiusAt(w, q) { let best = Infinity, r = 0; for (let i = 0; i + 1 < w.pts.length; i++) { const a = w.pts[i], ab = sub(w.pts[i + 1], a), t = clamp(dot(sub(q, a), ab) / (dot(ab, ab) || 1), 0, 1), d = len(sub(q, mad(a, ab, t))); if (d < best) { best = d; r = lerp(w.rad[i], w.rad[i + 1], t); } } return r; }
// (how a part's foot moves in the wind: its own link's bend where it starts)
function footBend(sk, J) {
  if (J.kind === 'stem' || J.kind === 'stalk' || J.kind === 'strand' || J.kind === 'frond') { const N = J.ax ? axisNode(sk, J.ax) : J.host ? rides(axisNode(sk, J.host.ax), J.host.t) : null; return N ? N.C : NOBEND; }
  if (J.kind === 'spray') return J.host ? hostBend(axisNode(sk, J.host.ax), null, J.host.t) : NOBEND;
  return J.host ? hostBend(axisNode(sk, J.host.ax), null, J.host.t) : NOBEND;
}
// (where a segment crosses a strip between two rows of a bent card: [along 0..1 between the rows, across -1..1], or null)
function crossQuad(a, b, r0, r1, S, hw) {
  {          // (first, cheaply: a piece wholly on one side of the strip's plane, or wholly beyond its ends or sides, cannot cross it)
    const ex = r1[0] - r0[0], ey = r1[1] - r0[1], ez = r1[2] - r0[2], nx = ey * S[2] - ez * S[1], ny = ez * S[0] - ex * S[2], nz = ex * S[1] - ey * S[0];
    const da = (a[0] - r0[0]) * nx + (a[1] - r0[1]) * ny + (a[2] - r0[2]) * nz, db = (b[0] - r0[0]) * nx + (b[1] - r0[1]) * ny + (b[2] - r0[2]) * nz;
    if ((da > 0 && db > 0) || (da < 0 && db < 0)) return null;
    const sa = (a[0] - r0[0]) * S[0] + (a[1] - r0[1]) * S[1] + (a[2] - r0[2]) * S[2], sb = (b[0] - r0[0]) * S[0] + (b[1] - r0[1]) * S[1] + (b[2] - r0[2]) * S[2];
    const hs = hw + Math.abs(ex * S[0] + ey * S[1] + ez * S[2]); if ((sa > hs && sb > hs) || (sa < -hs && sb < -hs)) return null;
  }
  const c = [mad(r0, S, -hw), mad(r0, S, hw), mad(r1, S, hw), mad(r1, S, -hw)];
  for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
    const e1 = sub(c[j], c[i]), e2 = sub(c[k], c[i]), dv = sub(b, a), p = cross(dv, e2), det = dot(e1, p); if (Math.abs(det) < 1e-12) continue;
    const tv = sub(a, c[i]), u = dot(tv, p) / det; if (u < 0 || u > 1) continue; const q = cross(tv, e1), v = dot(dv, q) / det; if (v < 0 || u + v > 1) continue; const s = dot(e2, q) / det; if (s < 0 || s > 1) continue;
    const x = mad(a, dv, s), rel = sub(x, r0), axis = sub(r1, r0), along = clamp(dot(rel, axis) / (dot(axis, axis) || 1), 0, 1), across = dot(sub(x, lerp3(r0, r1, along)), S) / hw;
    return [along, across];
  }
  return null;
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
const mapForm = (sk) => { const F = sk.F; return F.sprays.length > 0 || F.centres.length > 0 || F.fronds.length > 0 || F.strands.length > 0 || F.crosses.length + F.leaves.length + F.fans.length + F.faces.length + F.flowers.length + F.domes.length + (F.bowls ? F.bowls.length : 0) + (F.crystals ? F.crystals.length + F.vessels.length : 0) === 0 || !!(sk.recipe.map && sk.recipe.map.stems); };          // (map: { stems: true }: a plant of stems, as a cactus, keeps only them)
// THE MAP FORM, NOTHING IN THE AIR (FLORA JOINS): the Map form draws a few big cards where the crown's leaf masses are and
// only the trunk and great limbs; a card that then touches neither the wood nor a card that does (a light-green blob
// above an apple's crown, a pink one over a magnolia's) is moved in toward the nearest one that holds until it overlaps
// it. Found by drawing the form once without corners, then drawn with the cards so moved.
function drawMap(geo, sk, want, uv) {
  geo.isMap = true; const probe = new Geo(true); probe.S = geo.S; probe.sk = sk; probe.noBend = true; probe.joins = []; probe.isMap = true;
  emitMap(probe, sk, want, uv);
  const masses = new Map();
  for (const J of probe.joins) if (J.card && !J.card.conifer) { const key = J.card.of || J.card.clump; const m = masses.get(key) || { c: key, reach: 0 }; m.reach = Math.max(m.reach, len(sub(J.card.c, key)) + 0.5 * Math.max(J.w, J.h)); masses.set(key, m); }
  const M = [...masses.values()], segs = []; for (const [A, w] of probe.wood) for (let i = 0; i + 1 < w.pts.length; i++) segs.push([w.pts[i], w.pts[i + 1], w.rad[i], A, w.rad[i + 1]]);
  if (M.length && segs.length) geo.snap = snapIslands(M, segs);
  { const cards = probe.joins.filter((J) => J.card).map((J) => ({ c: J.card.c, r: 0.5 * Math.max(J.w, J.h), mv: geo.snap ? geo.snap.get(J.card.of || J.card.clump) : null }));          // (a flower laid on a card that was moved goes with it; one on no card is moved in onto the nearest: nothing in the air)
    if (cards.length) geo.headSnap = (p, size) => { let best = null, bd = Infinity; for (const k of cards) { const d = len(sub(p, k.c)) - k.r - size * 0.3; if (d < bd) { bd = d; best = k; } } if (!best) return null; const mv = best.mv || null; if (bd < 0) return mv; const q = mad(p, norm(sub(best.c, p)), bd + 0.1 * best.r); const v = sub(q, p); return mv ? add(v, mv) : v; }; }
  emitMap(geo, sk, want, uv);
}
// (masses { c, reach }: each held if drawn wood reaches into it (within half its reach) or it overlaps one held; those
// left over moved in, the nearest first, until they just overlap what holds: a Map of centre -> the move, or null)
function snapIslands(M, segs) {
  const T = JOIN_TOL.map, woodNear = (c, r, own) => { let best = null; for (const [a, b, r0, A, r1] of segs) { if (own && A !== own) continue; const ab = sub(b, a), t = clamp(dot(sub(c, a), ab) / (dot(ab, ab) || 1), 0, 1), v = sub(mad(a, ab, t), c), dd = len(v) - lerp(r0, r1, t) * 0.5 - T * r; if (!best || dd < best.dd) best = { dd, dir: norm(v) }; } return best; };          // (half the wood's radius: a three-sided stem's flat face is no nearer)
  const held = M.map((m) => { const w = woodNear(m.c, m.reach, m.own); return !!w && w.dd <= 0; }); const queue = M.map((_, i) => i).filter((i) => held[i]);
  while (queue.length) { const a = M[queue.pop()]; for (let j = 0; j < M.length; j++) if (!held[j] && len(sub(M[j].c, a.c)) < T * (a.reach + M[j].reach)) { held[j] = true; queue.push(j); } }
  if (!held.includes(false)) return null;
  const snap = new Map(), best = M.map((m, i) => (held[i] ? null : woodNear(m.c, m.reach * 0.9, m.own)));          // (held as the check holds them; moved in a little further than that, so they surely touch)
  const toMass = (i, j, cj) => { const v = sub(cj, M[i].c), dd = len(v) - T * 0.9 * (M[i].reach + M[j].reach); if (!best[i] || dd < best[i].dd) best[i] = { dd, dir: norm(v), to: j }; };
  M.forEach((m, i) => { if (!held[i]) M.forEach((o, j) => { if (held[j]) toMass(i, j, o.c); }); });
  for (;;) {
    let i = -1; best.forEach((b, k) => { if (!held[k] && b && (i < 0 || b.dd < best[i].dd)) i = k; }); if (i < 0) break;
    const m = M[i], mv = mul(best[i].dir, Math.max(0, best[i].dd) + 0.02 * m.reach); snap.set(m.c, mv); held[i] = true;
    const ci = add(m.c, mv); M.forEach((o, k) => { if (!held[k]) toMass(k, i, ci); });
  }
  return snap;
}
// (FLORA DESERT: the Map form of a plant of stems only, a cactus, has no crown cards to lay a head on whose own stub is not
// drawn: the head is set on the nearest drawn wood instead, just inside its surface, so it never floats)
function woodSnap(geo, p) {
  let best = null, bd = Infinity;
  for (const [A, w] of geo.wood) for (let j = 0; j + 1 < w.pts.length; j++) { const a = w.pts[j], ab = sub(w.pts[j + 1], a), t = clamp(dot(sub(p, a), ab) / (dot(ab, ab) || 1), 0, 1), q = mad(a, ab, t), r = lerp(w.rad[j], w.rad[j + 1], t), d = len(sub(p, q)) - r; if (d < bd) { bd = d; best = { q, r, A }; } }
  if (!best || bd <= -0.5 * best.r) return null;          // (already well inside it)
  const v = sub(mad(best.q, norm(sub(p, best.q)), best.r * 0.5), p); v.ax = best.A; return v;
}
function emitMap(geo, sk, want, uv) {
  const { recipe, ax, F, crown } = sk, leaf = recipe.leaf || {}, R = stream(hash(sk.seed, 97)), hint = recipe.map || {};
  const tubes = ax.all.filter((A) => A.rule.tube !== false && A.tag !== '_twig'), trunks = tubes.filter((A) => A.level === 0).sort((a, b) => b.rad[0] - a.rad[0]);
  const stars = F.sprays.length > 0 || !!hint.stars, cards = !stars && F.centres.length > 0, fronds = F.fronds.length > 0, bare = !!hint.stems || (!stars && !cards && !fronds && !F.strands.length);
  let reserve = 0, cardArea = 0;          // (reserve: triangles kept back for the flowers, drawn last; cardArea: of the crown's cards, to size the flowers by)
  const reach = (A) => len(sub(A.pts[A.pts.length - 1], A.pts[0])), left = () => want - geo.tris - reserve;
  const tube = (A, sides, segs, to) => { if (geo.sk && !geo.noBend) axisNode(geo.sk, A); const T = { ...A, _src: A, ...(to != null ? { drawTo: to } : {}), rule: { ...A.rule, flare: 1, roots: 0, ribs: 0, stopAt: undefined, ...(hint.dome ? { allSegs: undefined } : {}) } };          /* (map.dome: a limb kept in more pieces at the cheap tiers is drawn here in just the pieces asked, FLORA WILLOW 2) */ emitTube(geo, T, sides, segs / (A.pts.length - 1), recipe); if (geo.wood.has(T)) { geo.wood.set(A, geo.wood.get(T)); geo.wood.delete(T); } };          // (kept under the stem itself, so what hangs on it is welded to it as drawn: FLORA JOINS)
  // wood: the trunks first; then, where nothing else is to be drawn, the limbs
  // (a trunk that forks low is one length, and its biggest limbs follow it up into the crown; a tall trunk is two lengths)
  const weep = F.strands.length > 0 && !cards && isWoody(recipe), sleeves = F.strands.some((st) => st.open) && (recipe.leafDrop || 0) < 0.5, woodMax = bare ? want * (sleeves ? 0.6 : 1) : want * (stars ? 0.14 : weep ? (hint.dome ? 0.44 : 0.56) : F.fronds.some((f) => f.stalk) ? 0.45 : 0.28), tall = trunks.length > 0 && reach(trunks[0]) > recipe.height * 0.45;
  const tSides = bare ? (want >= 150 ? 6 : 4) : trunks.length <= 2 && !weep ? 4 : 3, tSegs = stars || weep ? 1 : trunks.length <= 2 && want >= 60 && (tall || bare) ? 2 : 1;
  trunks.forEach((A, i) => { if (i === 0 || geo.tris + 2 * tSides * tSegs <= woodMax) tube(A, tSides, Math.min(tSegs, A.pts.length - 1)); });
  // (a weeping willow: its trunk in one piece and as many of its great limbs as half the triangles allow, each in two
  // pieces so it keeps its arch, and its strands hung from those alone)
  const mapWood = new Set();
  const stub = (q) => q.span < recipe.height * 0.1 && F.blooms.some((b) => b.hostAx === q || b.on === q);          // (a flower's own short stub, a prickly pear's ovary or a barrel's crown bud: not wood for the Map form; its head, if drawn, is set on the wood: FLORA DESERT)
  let limbs = tubes.filter((q) => q.level > 0 && (bare || q.level === 1) && !(weep && q.rule.keep && q.tag !== 'limb') && !stub(q)).sort((a, b) => b.rad[0] * reach(b) - a.rad[0] * reach(a));
  { const own = new Set(F.fronds.filter((f) => f.stalk).map((f) => f.ax.parent)); if (own.size) { const a = limbs.filter((q) => own.has(q)), b = limbs.filter((q) => !own.has(q)); limbs = []; for (let i = 0; i < Math.max(a.length, b.length); i++) { if (a[i]) limbs.push(a[i]); if (b[i]) limbs.push(b[i]); } } }          // (a frond's own `stalk` taken turn about with the rest, so the blades kept stand on their stalks, never in the air, and the flowers keep theirs: FLORA JUNGLE FIX)
  if (weep && limbs.length > 2) {          // (the limbs taken all round the tree, each the farthest round from those taken, so its curtain is all round)
    const az = (A) => { const e = A.pts[A.pts.length - 1]; return Math.atan2(e[2], e[0]); }, gap = (a, b) => Math.abs(((a - b + 3 * Math.PI) % TAU) - Math.PI);
    const out = [limbs[0]], rest = limbs.slice(1);
    while (rest.length) { let bi = 0, bd = -1; rest.forEach((q, i) => { const d = Math.min(...out.map((o) => gap(az(o), az(q)))); if (d > bd) { bd = d; bi = i; } }); out.push(rest.splice(bi, 1)[0]); }
    limbs = out;
  }
  // (map.dome (FLORA WILLOW 2): a weeping tree whose great limbs grow up its leader: the leader drawn, in one piece, under
  // the first limb taken from it, so no limb stands in the air where the Map form draws no leader)
  const domeTo = new Map();          // (map.dome: how far along each limb is drawn)
  const under = (A) => { const L = []; for (let P = A.parent; P && P.pts && P.level > 0 && P.rule.tube !== false && !geo.wood.has(P); P = P.parent) L.push(P); return L; };
  if (hint.dome && weep) {          // (map.dome: the limbs that fit, and under them the leader drawn only as high as the highest of them, so no bare pole stands above the crown)
    const pick = [], need = new Map(); let cost = geo.tris;
    for (const A of limbs) { const fresh = under(A).filter((P) => !need.has(P)); if (cost + 6 + 6 * fresh.length > woodMax) break; cost += 6 + 6 * fresh.length; pick.push(A); let c = A; for (const P of under(A)) { need.set(P, Math.max(need.get(P) ?? 0, Math.min(1, c.t + 0.03))); c = P; } }
    for (const [P, to] of [...need].reverse()) tube(P, 3, 1, to);
    // (each limb drawn in one piece from its foot to the top of its arch, its highest point, and only the strands from
    // its outer half up to there hung on it: a straight piece out to its drooping end would cut the arch's corner and stick out of the
    // curtain as a spoke, while from afar the curtain falling from the arches' tops is the dome)
    for (const A of pick) { let hi = 0; A.pts.forEach((p, i) => { if (p[1] > A.pts[hi][1]) hi = i; }); const ta = clamp(hi / (A.pts.length - 1), 0.35, 1); domeTo.set(A, ta); tube(A, 3, 1, ta); mapWood.add(A); }
  } else
  for (const A of limbs) { const sides = bare && want >= 150 ? 4 : 3, segs = bare ? Math.min(sleeves ? 1 : hint.segs ?? (want >= 80 ? 4 : 2), A.pts.length - 1) : weep ? Math.min(2, A.pts.length - 1) : 1; if (geo.tris + 2 * sides * segs > woodMax) break; tube(A, sides, segs); mapWood.add(A); }          // (three sides a limb at the fewest triangles, and lengths enough for its bend, so a saguaro keeps its arms and their elbows: FLORA LOD; a recipe's map.segs: fewer lengths a limb, so a plant of many short straight parts, pads, joints or canes, keeps more of them: FLORA DESERT)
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
  if (sleeves) {          // an ocotillo's leafy canes (CHOLLA OCOTILLO): a pair of crossed strips, one piece, up each cane drawn, the longest first, a little wider
    const list = F.strands.filter((st) => st.open && mapWood.has(st.ax)).sort((a, b) => b.ax.span - a.ax.span), K = Math.min(list.length, Math.floor(left() / 4));
    for (let i = 0; i < K; i++) { if (fallen(recipe, (list[i].col[0] + 1) * 0.37 + (list[i].col[1] + 1) * 0.29)) continue; emitStrand(geo, list[i], 1, 1.3, uv, leaf); }
  }
  else if (F.strands.length && !cards) {          // a weeping willow (WILLOW): fewer strands, wider, the longest-reaching and the outermost first, each still hung on its wood
    let list = F.strands.filter((st) => mapWood.has(st.ax.parent) && (!domeTo.has(st.ax.parent) || (st.ax.t <= domeTo.get(st.ax.parent) + 0.02 && st.ax.t >= domeTo.get(st.ax.parent) * 0.45))).sort((a, b) => b.ax.t - a.ax.t); const K = clamp(Math.floor(left() / 2), Math.min(4, list.length), list.length), wide = hint.dome ? Math.min(3.4, Math.max(2.6, Math.sqrt(F.strands.length / K) * 0.7)) : Math.min(2.6, Math.max(2.2, Math.sqrt(F.strands.length / K) * 0.6));
    if (hint.dome) {          // (map.dome, FLORA WILLOW 2: from each limb drawn, strands spread evenly along it, its tip's first, not only those at the ends: so from afar the curtain is one dome from its top to its hem, not a few hanging bunches)
      const by = new Map(); for (const st of list) { const l = by.get(st.ax.parent) || []; l.push(st); by.set(st.ax.parent, l); }
      const L = [...by.values()], out = []; L.forEach((l, i) => { const m = Math.min(l.length, Math.floor(K / L.length) + (i < K % L.length ? 1 : 0)); for (let j = 0; j < m; j++) out.push(l[m > 1 ? Math.round(j * (l.length - 1) / (m - 1)) : 0]); });
      list = [...out, ...list.filter((st) => !out.includes(st))];
    }
    for (let i = 0; i < K; i++) { if (fallen(recipe, i * 0.618034)) continue; emitStrand(geo, list[i], left() - 2 >= 2 * (K - i) ? 2 : 1, wide, uv, leaf); }          // (only those on the limbs drawn, the outer ones first: the Map form draws no smaller wood)
  }
  if (fronds) {          // fewer fronds, wider, not folded
    // (those kept are spread evenly from the highest-reaching frond to the lowest, so the plant keeps its height and its skirt)
    const onDrawn = (f) => { const h = hostOf(f.ax); return !h || !h.ax.pts || h.ax.rule.tube === false || geo.wood.has(h.ax); };          // (only fronds on wood the Map form draws, or from the ground: none left in the air where their stalk is not drawn, FLORA JOINS)
    const tipY = (f) => f.ax.pts[f.ax.pts.length - 1][1], list = (F.fronds.some(onDrawn) ? F.fronds.filter(onDrawn) : F.fronds).sort((a, b) => tipY(b) - tipY(a)), segs = left() / list.length >= 6 ? 3 : 2, K = clamp(Math.floor(left() / (2 * segs)), Math.min(4, list.length), list.length), wide = Math.min(2.2, Math.sqrt(list.length / K));
    geo.noFade = true;
    for (let i = 0; i < K; i++) { const f = list[K > 1 ? Math.round(i * (list.length - 1) / (K - 1)) : 0]; emitFrond(geo, { ...f, width: f.width * wide }, segs / (f.ax.pts.length - 1), false, uv, leaf); }
    geo.noFade = false;
  }
  if (nHeads) {          // the flowers, last, in what is left: as big together, against the crown's cards, as at full detail
    reserve = 0; const n = Math.min(nHeads, Math.max(2, Math.floor(left() / 2)));
    const k = !bunch && lA > 0 && cardArea > 0 ? clamp(Math.sqrt(hA / lA * cardArea / Math.max(1e-6, heads.slice(0, n).reduce((t, b) => t + (b.size * 1.08) * (b.long ?? b.size * 1.08), 0))), 1, 2.4) : inLeaf < 1 ? 1.3 : 1;
    let wsegs = null; geo.noFade = true; for (let i = 0; i < n; i++) { const b0 = heads[i], sz = Math.max(b0.size * k, bunch ? 0 : recipe.height * 0.05), off = !(b0.on ? geo.wood.has(b0.on) : b0.hostAx && geo.wood.has(b0.hostAx)), mv = off ? (geo.headSnap ? geo.headSnap(b0.p, sz) : woodSnap(geo, b0.p)) : null,          /* (a head on wood the Map form draws stays on it) */ b = mv ? { ...b0, p: add(b0.p, mv), via: b0.via && add(b0.via, mv), root: b0.root && add(b0.root, mv), on: null, laid: true, ...(mv.ax ? { hostAx: mv.ax, laid: false } : {}) } : b0;
      if (!b.long) { if (!wsegs) { wsegs = []; for (const [A, w] of geo.wood) for (let j = 0; j + 1 < w.pts.length; j++) wsegs.push([w.pts[j], w.pts[j + 1], A]); } const body = headBody(b.fl, sz, false), near = nearSegs(wsegs, b.p, headReach({ size: sz }, body) * 1.2).filter((sg) => sg[2] !== b0.hostAx && sg[2] !== b0.on); if (near.length && headHit(b.p, headDir(b.fl, b), sz, body, near, null)) continue; }          // (a branch through it: left out, FLORA JOINS)
      if (!geo.noBend) geo.bend = headLink(sk, b); emitHead(geo, { tones }, b.fl, { ...b, size: sz }, 0, uv); if (geo.joins) geo.joins.push(headJoin(b, sz)); } geo.noFade = false;
  }
}

// the detail growPlant draws a plant at for these options, and whether as its Map form (asMap: the triangles asked of it)
function chooseDetail(sk, recipe, opts) {
  const full = countTriangles(sk, 1);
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
  return { detail, asMap, full };
}
let FULL_UV = null;
export function growPlant(recipe, opts = {}) {
  recipe = lowOf(recipe, opts.quality);          // (FLORA VINES: a vine's own cheap tiers, vines.js lowForm)
  const seed = opts.seed ?? 1, growth = opts.growth ?? 1, uv = opts.uv || (FULL_UV = FULL_UV || packCells().uv);
  const sk = skeleton(recipe, seed, growth, opts.bloom), { detail, asMap, full } = chooseDetail(sk, recipe, opts);
  const geo = new Geo(false); geo.S = sk.size; geo.sk = sk;
  if (asMap) drawMap(geo, sk, asMap, uv); else emitAll(geo, sk, detail, uv);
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
        geo.b[i * 4 + 3] = smooth(0.35, 0.9, out[0]) * 255 * (m === 4 ? geo.th[i] : L.through ?? 1);          // (light.through: how much light shines through the plant's leaves, less for a thick agave blade or a cholla's coat of spines: FLORA DESERT)
      }
    }
  }
  const nor = new Int8Array(n * 3); for (let i = 0; i < n * 3; i++) nor[i] = Math.round(clamp(geo.nor[i], -1, 1) * 127);
  const S = sk.size, cr = sk.crown;
  return {
    position: new Float32Array(pos), normal: nor, uv: new Float32Array(geo.uv), card: new Float32Array(geo.cc), face: new Int8Array(geo.cf.map((v) => Math.round(clamp(v, -1, 1) * 127))), colA: new Uint8Array(geo.a), colB: new Uint8Array(geo.b), colC: new Uint8Array(geo.c), wind: new Uint8Array(geo.w), bendA, bendB,
    ...(recipe.fx ? { fx: new Uint16Array(geo.fxs) } : {}),
    ...(recipe.fx && geo.fx2s.some((c) => c) ? { fx2: new Uint16Array(geo.fx2s) } : {}),          // (FLORA FANTASY 2: the second code, only where a corner has one)
    ...(geo.mouths ? { mouths: geo.mouths.map((m) => ({ ...m, p: mul(m.p, sk.size), r: m.r * sk.size, depth: m.depth * sk.size, liquid: m.liquid == null ? null : m.liquid * sk.size })) } : {}),          // (FLORA FANTASY 2: where each vessel's mouth is, how wide and how deep, for a game)          // (FLORA FANTASY 1: what each corner does beyond a real plant, only for a plant that asks: flora.js)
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
    for (const o of a.on ? [].concat(a.on) : []) if (!tags.has(o)) bad.push('Axis "' + a.tag + '" grows on "' + o + '", which is not an earlier axis.');
    const bark = (a.wood && a.wood.bark) || (recipe.wood && recipe.wood.bark);
    if (a.tube !== false) { if (!bark) bad.push('Axis "' + a.tag + '" has no bark.'); else try { barkIndex(bark); } catch (e) { bad.push(e.message + '.'); } }
    tags.add(a.tag);
  }
  const TYPES = ['clumps', 'heart', 'tiers', 'brush', 'frond', 'leaves', 'fans', 'cross', 'face', 'flower', 'stars', 'blobs', 'cones', 'armour', 'pads', 'strands', 'domes', 'bowls', 'crystals', 'vessels'];
  for (const [i, f] of (recipe.foliage || []).entries()) {
    if (!TYPES.includes(f.type)) { bad.push('Foliage ' + (i + 1) + ' has an unknown type "' + f.type + '".'); continue; }
    const used = [...(f.cells || []), f.cell, f.youngCell, f.coreCell, f.back && f.back.cell, f.type === 'clumps' && f.backing !== false ? f.backCell || 'dense' : null, f.type === 'flower' ? f.petalCell || 'cone' : null, f.type === 'flower' ? f.discCell || 'head' : null].filter(Boolean);
    for (const c of used) if (!cells[c]) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') uses a leaf picture "' + c + '" that does not exist.');
    if (f.type === 'vessels' && f.vine) tags.add(f.vine.tag || 'vine');          // (FLORA ANSWERS: a pitcher giant's vine, an axis its vessels make)
    const ons = f.type === 'clumps' || f.type === 'brush' || f.type === 'blobs' ? (f.on || []).map((o) => o.tag) : f.on ? [].concat(f.on) : [];
    for (const t of ons) if (!tags.has(t)) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') grows on "' + t + '", which is not an axis.');
    if ((f.type === 'heart' || f.type === 'tiers') && !recipe.crown) bad.push('Foliage ' + (i + 1) + ' (' + f.type + ') needs the recipe to give a crown.');
  }
  return bad;
}
// does a flower use a picture of the fifth heads sheet (FLORA FLOWERS 2): its card, its bell, its face from above, a petal
const usesHeads5 = (fl) => [fl.card && fl.card.pic, fl.bellPic, fl.top, fl.petal, ...(fl.layers || []).map((l) => l.pic), ...(fl.extra || []).flatMap((e) => (e.layers || []).map((l) => l.pic))].some((n) => n && HEADS5[n]);
// the leaf pictures a recipe uses (so a page can pack an atlas of only what it needs)
export function cellsOf(recipe) {
  const out = new Set();
  for (const f of recipe.foliage || []) for (const c of [...(f.cells || []), ...(f.mapCells || []), f.cell, f.youngCell, f.young, f.collarCell, f.coreCell, f.back && f.back.cell, f.type === 'clumps' && f.backing !== false ? f.backCell || 'dense' : null, f.type === 'flower' ? f.petalCell || 'cone' : null, f.type === 'flower' ? f.discCell || 'head' : null]) if (c) out.add(c);
  if ((recipe.foliage || []).some((f) => f.type === 'tiers') || (recipe.map && recipe.map.stars)) out.add('sprigs');
  const sp = sproutOf(recipe); if (sp) out.add(sp.cell || 'sprouts'); if (sp && sp.cell) { out.add('pine'); out.add('shoots'); } if (seedLeafy(recipe)) out.add('sprouts');
  if ((recipe.foliage || []).some((f) => f.type === 'cross' && !f.on && (f.cells || []).some((c) => GRASS_CELLS.has(c)))) out.add('shoots');          // (a young grass's own green blades)          // (a woody seedling's first leaves)
  if (recipe.flowers) for (const c of FLOWER_CELLS) out.add(c);
  if (recipe.flowers) for (const so of [].concat(recipe.flowers)) { const fl = so && so.flower ? flowerOf(so.flower) : null; if (fl && fl.card && HEADS3[fl.card.pic]) out.add('heads3'); if (fl && fl.card && HEADS4[fl.card.pic]) out.add('heads4'); if (fl && usesHeads5(fl)) out.add('heads5'); if (fl && fl.card && HEADS6[fl.card.pic]) out.add('heads6'); if (fl && fl.card && HEADS7[fl.card.pic]) out.add('heads7'); }          // (FLORA SHRUBS: the third heads sheet only where a flower uses it, so no other plant's atlas grows)
  if (recipe.flowers && recipe.flowers.fruit && recipe.flowers.fruit.cell) out.add(recipe.flowers.fruit.cell);
  for (const f of recipe.foliage || []) { if (f.skin && f.skin.lines) out.add(f.skin.lines); if (f.lid && f.lid.lines) out.add(f.lid.lines); }          // (a pitcher's vein picture: FLORA NEAR 2)
  if (recipe.flowers) for (const so of [].concat(recipe.flowers)) if (so && so.cell) out.add(so.cell);          // (a blossom picture of its own: FLORA BROADLEAF 2)          // (a fruit's own picture: FLORA CONIFERS)          // (the flower socket's pictures)          // (the Map tier of a conifer in tiers)
  return [...out];
}
