// THE FLOWER CLASS: a flower described by its parts, so a new flower is data, not code. No three.js here.
//
//   FLOWERS                 the named flowers (daisy, rose, lupine ...)
//   flowerOf(name | recipe) a flower recipe with every part filled in
//   randomFlower(seed)      a flower for another world: shape, colours and how it is carried picked at random
//   asPlant(flower)         the flower alone on its stalk, as a plant recipe (so every quality tier and triangle budget
//                           of the flora class works on a flower too)
//   carry(flower, end, R)   the heads one stem end carries: single, a spike, a cluster, a spray, a ball
//   emitHead(geo, T, flower, head, detail, uv)   one head into a plant's own geometry (so a bush and its hundreds of
//                           flowers are one draw call), from a few dozen triangles down to a two-triangle speck
//
// A flower recipe:
//   shape    'ring' (rays round a disc: daisy, sunflower; several rings make a pompom), 'cup' (a few broad petals),
//            'rose' (many petals in a spiral, tight in the middle), 'bell' (petals joined, hanging), 'trumpet' (a tube
//            flaring to a mouth)
//   size     the open flower's width in metres;  deep: a bell's or trumpet's length as a share of its width
//   petals, rings, petal ('ray' | 'round' | 'notch' | 'point': which petal picture), wide (petal width / length)
//   extra    more layers of petals inside (a columbine's white cup, a daffodil's trumpet): each { shape, ... } like a flower
//   centre   { kind: 'disc' | 'stamens' | 'none', size (share of the width), high }
//   sepals   how many green sepals behind (0: none);  bracts: rings of pointed green bracts behind a disc flower
//   colours  { tip, base (the throat), streak, centre, centre2, back }
//   stageVary how far each head's bloom differs from the plant's (0.3 when not given: some half open; small: all open
//            together, as a marsh marigold's open stars)
//   carry    { how: 'single' | 'spike' | 'cluster' | 'spray' | 'ball', n, len (share of the stem), radius, nod (radians
//            the head hangs over), flat }
// Every petal bends along its length (its profile) and the broad ones are cupped across; a head has a bud, an open and a
// faded form (stage 0..2), and behind it sepals or bracts, so its back reads as a flower too.
import { HEADS2 } from './cells.js?v=14';
const TAU = Math.PI * 2, GOLD = 2.399963;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
const side = (d) => norm(Math.abs(d[1]) > 0.95 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]));
export function rnd(seed) { let a = (seed * 2654435761 + 11) >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (lo, hi) => lo + (hi - lo) * f(); return f; }
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], unhex = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const p = hex(a), q = hex(b); return unhex([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]); };

// the petal pictures: six to the 'petals' cell (three across, two down), eight more to 'petals2' (four across, two down)
const PIC = { ray: [0, 0], round: [1, 0], notch: [2, 0], point: [0, 1], stamens: [1, 1], sepal: [2, 1] };
const PIC2 = { ruffle: [0, 0], spoon: [1, 0], lip: [2, 0], cupTop: [3, 0], roseTop: [0, 1], tepal: [1, 1], inner: [2, 1], pompomTop: [3, 1] };
const picRect = (uv, name) => { const two = PIC2[name], rect = two ? uv.petals2 : uv.petals, [i, j] = two || PIC[name] || PIC.round, nx = two ? 4 : 3, w = (rect[2] - rect[0]) / nx, h = (rect[3] - rect[1]) / 2, m = 0.05; return [rect[0] + (i + m) * w, rect[1] + (j + m) * h, rect[0] + (i + 1 - m) * w, rect[1] + (j + 1 - m) * h]; };
// whole heads from the side, seven columns to the 'heads' cell: [column, top, bottom] (shares of the cell's height)
const HEADS = { thistle: [0, 0, 1], lupine: [1, 0, 1], brush: [2, 0, 1], bells: [3, 0, 1], umbel: [4, 0, 0.5], bell: [4, 0.5, 1], ball: [5, 0, 0.5], tuft: [6, 0, 0.5], bulb: [6, 0.5, 1] };
const headRect = (uv, name) => { if (HEADS2[name]) { const [a, b, c, e] = HEADS2[name], r = uv.heads2; return [lerp(r[0], r[2], a + 0.01), lerp(r[1], r[3], c + 0.006), lerp(r[0], r[2], b - 0.01), lerp(r[1], r[3], e - 0.006)]; }          // (FLORA NEW 1: the second sheet of heads, `heads2`)
  const [i, t0, t1] = HEADS[name] || HEADS.ball, r = uv.heads, w = (r[2] - r[0]) / 7; return [r[0] + (i + 0.02) * w, lerp(r[1], r[3], t0 + 0.012), r[0] + (i + 0.98) * w, lerp(r[1], r[3], t1 - 0.012)]; };
export const FLOWER_CELLS = ['petals', 'petals2', 'heads', 'head', 'bloom', 'blossom', 'corymb', 'heads2'];
// A head is MODELLED (petal by petal) only when it is big on its plant and the detail is high (the Gaming tier, close);
// below this it is a card or two carrying a painted picture of the whole head. A flower with `card` is cards at every tier.
export const MODELLED_FROM = 0.72;          // (a flower's `modelFrom` sets its own: the columbine's heads are modelled from Normal up, so Normal shows the flower Gaming does: FLORA NEW 1)
// A flat or open head (ring, cup) drawn as one picture from above swings only this far towards the viewer when seen edge-on (the shader reads the
// length of its facing: 1 swings all the way, as a leaf card; 0.5 not at all). All the way, a daisy seen from the side was a
// big white disc where the modelled daisy above it is a thin ring of petals (FLORA LOD).
export const FACE_SWING = 0.62;
// NO GLOW: a head's shading is baked into its corners (a class default, so every flower has it). A real head is in its own
// shade at its heart, at the foot of its petals and underneath, and light does not shine through it as through a thin
// leaf: `heart` the light at a petal's foot (its tip is 1), `foot` at the bottom of a head drawn as crossed cards, `mouth`
// at the open lower end of a hanging bell, `through` how much of a leaf's light-through a head keeps. (grow.js reads
// `through` for every corner of a head, which it knows by its own kind, 4.)
export const SHADE = { heart: 0.42, foot: 0.48, mouth: 0.62, through: 0.3 };

// a head shape as layers of petals: how many, which picture, and the petal's profile (its angle from the flower's own
// axis along each length of it: 0 straight up the axis, 1.57 flat out, more: bent back)
const SHAPES = {
  ring: (f) => [{ n: f.petals ?? 21, rings: f.rings ?? 1, pic: f.petal || 'ray', prof: [1.42, 1.66], wide: f.wide ?? 0.36, cup: 0 }],
  cup: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'round', prof: [0.75, 1.25], wide: f.wide ?? 1.1, cup: 0.32 }],
  // a rose: outer petals that open flat and curl back at the lip, each ring inside it more upright, smaller and tighter
  rose: (f) => { const L = [], k = f.rings ?? 6; for (let i = 0; i < k; i++) { const u = i / (k - 1); L.push({ n: Math.round(lerp(f.petals ?? 7, 3, u)), rings: 1, pic: f.petal || 'round', prof: i < 2 ? [lerp(0.9, 0.06, u), lerp(1.3, 0.2, u), lerp(1.85, 0.3, u)] : [lerp(0.9, 0.06, u), lerp(1.5, 0.25, u)], len: lerp(1, 0.5, u), wide: lerp(1.1, 0.85, u), cup: 0.4, turn: i * GOLD, roll: 0.14, plain: i >= 2 }); } return L; },
  // a pompom: rings of ruffled petals from flat at the rim to upright at the heart, so the head is a ball
  pompom: (f) => { const L = [], k = f.rings ?? 6; for (let i = 0; i < k; i++) { const u = i / (k - 1); L.push({ n: Math.round(lerp(f.petals ?? 12, 4, u)), rings: 1, pic: f.petal || 'ruffle', prof: [lerp(1.45, 0.18, u), lerp(1.78, 0.45, u)], len: lerp(1, 0.74, u), wide: 0.8, cup: 0.3, turn: i * GOLD, roll: 0.4, plain: i >= 1 }); } return L; },
  // a goblet: broad spoon petals that go out, then up, then in (magnolia, tulip)
  goblet: (f) => [{ n: f.petals ?? 6, rings: 1, pic: f.petal || 'spoon', prof: [1.05, 0.4, 0.08], wide: 0.85, cup: 0.5 }, { n: 3, rings: 1, pic: f.petal || 'spoon', prof: [0.7, 0.2, 0.02], len: 0.88, wide: 0.8, cup: 0.5, turn: 0.52 }],
  bell: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'point', prof: [0.6, 0.1, 0.8], wide: 0.9, cup: 0, joined: true }],
  trumpet: (f) => [{ n: f.petals ?? 6, rings: 1, pic: f.petal || 'point', prof: [0.1, 0.32, 1.3], wide: 0.9, cup: 0, joined: true }],
};
const DEFAULT = { shape: 'ring', size: 0.05, sepals: 5, bracts: 0, centre: { kind: 'disc', size: 0.3, high: 0.35 }, colours: { tip: '#f4f1e6', base: '#e9e4cf', streak: '#c9b46a', centre: '#b8881a', centre2: '#e8c63a', back: '#4f7a34' }, carry: { how: 'single', n: 1, nod: 0.25 } };
export function flowerOf(x) {
  const f = typeof x === 'string' ? FLOWERS[x] : x; if (!f) throw new Error('Flower: no flower called "' + x + '"');
  const shape = f.shape || 'ring', centre = { ...DEFAULT.centre, ...(shape === 'ring' ? {} : { kind: 'stamens', size: 0.3 }), ...(shape === 'bell' || shape === 'trumpet' || shape === 'rose' || shape === 'pompom' ? { kind: 'none' } : {}), ...(f.centre || {}) };
  return { ...DEFAULT, ...f, shape, centre, colours: { ...DEFAULT.colours, ...(f.colours || {}) }, carry: { ...DEFAULT.carry, ...(f.carry || {}) }, name: f.name || (typeof x === 'string' ? x : 'flower') };
}

// one petal: a strip from the flower's middle outward, bent by its profile; a broad one is cupped across (three corners
// to a row). `o`: { r0, L, hw, prof, cup, joined, n, rect, cols, phase, roll (the petal turned about its own length) }
function petal(geo, c, D, S, U, a, o) {
  const dir = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), m = o.prof.length, across = o.cup > 0.1 && o.fine ? [-1, 0, 1] : [-1, 1], rows = [];
  let tan = cross(D, dir); if (o.roll) tan = norm(add(mul(tan, Math.cos(o.roll)), mul(D, Math.sin(o.roll))));
  let p = mad(c, dir, o.r0);
  for (let j = 0; j <= m; j++) {
    const th = o.prof[Math.min(m - 1, j)], thPrev = o.prof[Math.max(0, j - 1)], tm = (th + thPrev) / 2, inN = add(mul(D, Math.sin(tm)), mul(dir, -Math.cos(tm)));          // (the petal's inner face looks this way)
    if (j > 0) p = add(p, mul(add(mul(dir, Math.sin(thPrev)), mul(D, Math.cos(thPrev))), o.L / m));
    const rad = Math.hypot(...[0, 1, 2].map((q) => p[q] - c[q] - D[q] * ((p[0] - c[0]) * D[0] + (p[1] - c[1]) * D[1] + (p[2] - c[2]) * D[2]))), hw = o.joined ? Math.max(o.hw * 0.35, Math.PI * rad / o.n * 1.12) : o.hw, n = norm(add(add(mul(inN, 0.7), mul(D, 0.5)), mul(dir, 0.15))), row = [];
    for (const k of across) { const q = add(mad(p, tan, k * hw), mul(inN, Math.abs(k) * o.cup * hw * Math.sin(Math.PI * (0.15 + 0.7 * j / m)))); row.push(geo.vert(q, n, lerp(o.rect[0], o.rect[2], k * 0.5 + 0.5), lerp(o.rect[3], o.rect[1], j / m), o.cols[0], o.cols[1], o.cols[2], SHADE.heart + (1 - SHADE.heart) * Math.pow(j / m, 0.8), 1, 0, 0.12 + 0.2 * j / m, o.phase, 0, 4)); }
    rows.push(row);
  }
  for (let j = 0; j < m; j++) for (let k = 0; k + 1 < across.length; k++) { const q0 = rows[j][k], q1 = rows[j][k + 1], q2 = rows[j + 1][k + 1], q3 = rows[j + 1][k]; geo.tri(q0, q1, q2); geo.tri(q0, q2, q3); }
}
// A HEAD AS CROSSED CARDS (as a grass tuft is crossed cards): n cards through the head's own axis, each carrying the
// painted picture of the whole head from the side; two triangles a card. Lit as a round body: each edge's normal leans
// out its own way. `down`: the picture hangs from p (a bell) instead of standing on it.
function crossed(geo, p, D, S, U, wide, tall, rect, cols, phase, n, turn, down) {
  for (let i = 0; i < n; i++) {
    const a = turn + i * Math.PI / n, r = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), ids = [];
    if (n === 1) { geo.card = mad(p, D, tall * 0.5); geo.face = cross(r, D); }          // (a lone card swings to face the viewer when it would be seen edge-on)
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) ids.push(geo.vert(add(mad(p, r, x * wide * 0.5), mul(D, y * tall)), norm(add(mul(r, x * 0.8), mul(D, down ? -0.5 : 0.6))), lerp(rect[0], rect[2], x * 0.5 + 0.5), lerp(rect[down ? 1 : 3], rect[down ? 3 : 1], y), cols[0], cols[1], cols[2], down ? lerp(1, SHADE.mouth, y) : SHADE.foot + (1 - SHADE.foot) * Math.pow(y, 0.75), 1, 0, 0.1 + 0.15 * y, phase, 0, 4));
    geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); geo.card = null;
  }
}
// a picture of the head from above on one card that faces the way the flower faces (a shallow cone when there are the
// triangles for it, so it still has a shape from the side); it swings to the viewer when seen edge-on
function facing(geo, c, D, S, U, half, rect, cols, phase, cone, swing = 1) {
  const ids = []; geo.card = c; geo.face = mul(D, swing);          // (a short face: the shader swings it only a little towards the viewer)
  const ao = cone ? 1 : (SHADE.heart + 1) / 2 + 0.04;          // (flat, with no middle corner to darken: the shade of a modelled head's petals on the whole, so it is not brighter than the head it stands for: FLORA LOD)
  for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(geo.vert(add(add(mad(c, S, x * half), mul(U, y * half)), mul(D, cone)), norm(add(D, mul(add(mul(S, x), mul(U, y)), 0.3))), lerp(rect[0], rect[2], x * 0.5 + 0.5), lerp(rect[1], rect[3], y * 0.5 + 0.5), cols[0], cols[1], cols[2], ao, 1, 0, 0.1, phase, 0, 4));
  if (!cone) { geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); }
  else { const mid = geo.vert(c, D, (rect[0] + rect[2]) / 2, (rect[1] + rect[3]) / 2, cols[0], cols[1], cols[2], SHADE.heart + 0.1, 1, 0, 0.05, phase, 0, 4); for (let i = 0; i < 4; i++) geo.tri(ids[i], ids[(i + 1) % 4], mid); }
  geo.card = null;
}

// THE SEASON OF A HEAD (FLORA GROW), stage 0 bud .. 1 open .. 2 over, with no step anywhere in it:
//   0 .. 0.6    a bud: a closed knob, green with the petals' colour showing at its tip, more as it swells
//   0.1 .. 0.62 opening: the open head grows out of the bud and takes its full colour (the knob is gone by 0.6)
//   1.05 .. 1.7 fading: the petals brown and drop, the head shrinks (from 1.3)
//   1.5 .. 2    over: what the flower leaves, its SEED HEAD (seedOf): a dark domed disc (daisies, sunflowers, which nod as
//               they ripen), a capsule or a hip (cups, bells, roses: red hips), a pale fluff (thistles), a spike of pods
//               (lupine), dry brown heads (yarrow) - never a bare stalk where a flower was
export const OPENS = [0.12, 0.8], RIPENS = [1.5, 1.92];          // (a plant in full flower, its heads 0.7 to 1.3, is exactly as it was before FLORA GROW)
const opening = (st) => smooth(clamp((st - OPENS[0]) / (OPENS[1] - OPENS[0]), 0, 1)), ripening = (st) => smooth(clamp((st - RIPENS[0]) / (RIPENS[1] - RIPENS[0]), 0, 1));
// a flower's seed head: { kind, a, b (its colours: shade and light), r, len (shares of the flower's radius), nod (how far it
// hangs when ripe, radians), w, h (a card head's width and height when ripe, as shares) }. A flower's own `seed` overrides.
export function seedOf(f) {
  let o;
  if (f.card && f.card.bulb) o = { kind: 'fluff', a: '#b8b0a2', b: '#f4f0e6' };
  else if (f.card && f.carry && f.carry.how === 'spike') o = { kind: 'pods', a: '#4a4a2a', b: '#8a8256', w: 0.6, h: 0.92 };
  else if (f.card) o = { kind: 'dry', a: '#4e3c26', b: '#8a7450', w: 0.9, h: 0.9 };
  else if (f.shape === 'ring') o = { kind: 'disc', a: '#24180c', b: '#5a4026', r: Math.max(0.42, (f.centre && f.centre.size) || 0.35), nod: f.size > 0.2 ? 0.9 : 0 };
  else if (f.shape === 'rose' || f.name === 'wildRose' || /rose/i.test(f.label || '')) o = { kind: 'hip', a: '#7a1006', b: '#d8301a', r: 0.46, len: 0.85 };          // (a hip as long as the flower was wide: seen from across the garden)
  else o = { kind: 'capsule', a: '#3e4a24', b: '#8a8450', r: 0.26, len: 0.75 };
  return { ...o, ...(f.seed || {}) };
}
// a small solid along D from p (a bud, a capsule, a hip, a seed disc's back): a ring of `sides` round, closed at both ends;
// cols: [foot, ring, tip], each three vertex colours; mid: where the ring is, as a share of the length
function knob(geo, p, D, S, U, r, length, cols, uvPt, phase, sides = 5, mid = 0.45, flat = 0, foot = true) {          // (foot false: a cone from the ring, half the triangles, for the low tiers)
  const V = (q, n, c, ao) => geo.vert(q, n, uvPt[0], uvPt[1], c[0], c[1], c[2], ao, 1, 0, 0.05, phase, 0, 4);
  const a0 = V(p, mul(D, -1), cols[0], 0.72), a1 = V(mad(p, D, length * (1 - flat)), D, cols[2], 1), ring = [];
  for (let i = 0; i < sides; i++) { const a = i / sides * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(V(add(mad(p, o, r), mul(D, length * mid)), norm(add(o, mul(D, 0.2))), cols[1], 0.9)); }
  for (let i = 0; i < sides; i++) { if (foot) geo.tri(a0, ring[(i + 1) % sides], ring[i]); geo.tri(a1, ring[i], ring[(i + 1) % sides]); }
}
// a round seed head: a cupped back, its widest ring a little forward, a low rounded face (cols: back, rim, face)
function dome(geo, p, D, S, U, r, L, cols, uvPt, phase, sides, low = false) {          // (low: two rings, for the low tiers)
  const V = (q, n, c, ao) => geo.vert(q, n, uvPt[0], uvPt[1], c[0], c[1], c[2], ao, 1, 0, 0.05, phase, 0, 4), rows = low ? [[0.05, 1, 1], [0.55, 0.72, 2]] : [[-0.3, 0.55, 0], [0.12, 1, 1], [0.6, 0.72, 2]], R = [], last = rows.length - 1;
  const back = V(mad(p, D, -L * 0.45), mul(D, -1), cols[0], 0.7), face = V(mad(p, D, L * 0.85), D, cols[2], 1);
  for (const [z, k, c] of rows) { const ring = []; for (let i = 0; i < sides; i++) { const a = i / sides * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(V(add(mad(p, o, r * k), mul(D, L * z)), norm(add(o, mul(D, z))), cols[c], 0.85 + 0.1 * c)); } R.push(ring); }
  for (let i = 0; i < sides; i++) { const j = (i + 1) % sides; geo.tri(back, R[0][j], R[0][i]); for (let q = 0; q < last; q++) { geo.tri(R[q][i], R[q][j], R[q + 1][i]); geo.tri(R[q][j], R[q + 1][j], R[q + 1][i]); } geo.tri(face, R[last][i], R[last][j]); }
}
// the green of a flower's sepals and buds: its own `sepal` colour, else its petal backs' if those are green, else a leaf green
const greenish = (h) => { const n = parseInt(h.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return g > r + 12 && g > b + 12; };
export const sepalOf = (C) => C.sepal || (C.back && greenish(C.back) ? C.back : '#4e7030');
// the bud of a flower drawn as pictures: a knob of green sepals, its tip the petals' colour, swelling until it opens
function budKnob(geo, f, h, D, S, U, st, cols, uv, phase, sides = 5) {
  const C = f.colours, k = clamp(st / 0.6, 0, 1), rad = h.size / 2, show = lerp(0.3, 0.85, k), rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)];
  const button = f.shape === 'ring' || f.shape === 'pompom', bk = 1 - smooth(clamp((st - 0.38) / 0.22, 0, 1)), r = rad * lerp(0.26, 0.38, k) * (button ? 1.15 : 1) * lerp(0.6, 1, bk);          // (a daisy's or a marigold's bud is a round button; a bell's or a cup's a closed drop)
  const len = (button ? r * 1.5 : rad * lerp(0.75, 1.05, k) * (f.shape === 'bell' || f.shape === 'trumpet' ? 1.25 : 1)) * lerp(0.3, 1, bk);          // (as it opens the knob sinks back into the head's foot)
  const green = sepalOf(C), tipC = C.tip, baseC = C.base || C.tip;
  knob(geo, mad(h.p, D, -len * 0.05), D, S, U, r, len, [cols(green, green, green), cols(mixHex(green, baseC, show * 0.5), mixHex(green, tipC, show * 0.6), green), cols(mixHex(green, baseC, show), mixHex(green, tipC, show), green)], pt, phase, sides, button ? 0.5 : sides < 5 ? 0.3 : 0.42, button ? 0.12 : 0, sides >= 5);
}
// what is left when a flower is over: drawn from `ripe` 0 (none) to 1 (all of it)
function seedForm(geo, f, h, D, S, U, ripe, cols, uv, phase, sd, sides = 5, foot = true) {
  const rad = h.size / 2, rect = picRect(uv, 'sepal'), pt = [(rect[0] + rect[2]) / 2, lerp(rect[3], rect[1], 0.45)], A = sd.a, B = sd.b, g = lerp(0.55, 1, ripe);
  if (sd.kind === 'disc') {          // a domed seed disc, its back a cup of dry bracts
    const low = sides < 5, rc = rad * sd.r * lerp(1, 1.12, ripe) * g, k = low ? 5 : Math.max(sides, h.size > 0.15 ? 8 : 6);          // (a round dome on a cupped back of dry bracts, from every side: never a flat brown shard: FLORA GROW)
    dome(geo, h.p, D, S, U, rc, rc * 0.8, [cols(mixHex(A, '#4a5a2a', 0.55), mixHex(B, '#6a7040', 0.55), A), cols(mixHex(A, B, 0.5), B, A), cols(A, mixHex(A, B, 0.6), A)], pt, phase, k, low);
  } else if (sd.kind === 'clock') {          // a dandelion clock: a ball of seed parachutes on fine threads, crossed cards of its picture, on top of its stalk (FLORA NEW 1)
    const r = rad * (sd.r ?? 1) * lerp(0.5, 1, ripe), n = sides < 5 ? 2 : 3;
    crossed(geo, mad(h.p, D, -r * 0.25), D, S, U, r * 2.2, r * 2.2, headRect(uv, 'clock'), cols(A, B, A), phase, n, phase * 3.1, false);
  } else if (sd.kind === 'hip' || sd.kind === 'capsule') {          // a plump hip or a capsule, standing on the head's foot
    const r = rad * sd.r * g, L = rad * sd.len * g * 2;
    knob(geo, mad(h.p, D, -L * 0.2), D, S, U, r, L, [cols(mixHex(A, '#3e5a24', 0.5), mixHex(B, '#6a8a3a', 0.5), A), cols(A, B, A), cols(mixHex(A, '#2a1a10', 0.4), A, A)], pt, phase, sides, sides < 5 ? 0.3 : 0.5, 0, sides >= 5);
  }
}

// One head. `T.tones(leafLike, shift)` gives the three vertex colours the plant's own material draws with.
// h: { p (where the stalk ends), d (the way the flower faces), size, stage (0 bud .. 1 open .. 2 over), key, long (a
// whole spike's length, when the head is a spike drawn as cards) }
export function emitHead(geo, T, f, h, d, uv) {
  d = Math.min(1, d * (0.78 + 0.44 * ((h.key % 97) / 97)));          // (each head a little ahead of or behind the others, so a plant's flowers do not all change form at one step of the dial)
  const R = rnd(h.key), st = h.stage ?? 1, C = f.colours, phase = R(), sd = seedOf(f), ripe = ripening(st), op = opening(st);
  let D = norm(h.d); if (sd.nod && ripe > 0) D = norm(add(D, [0, -sd.nod * ripe, 0]));          // (a ripening head nods, as a sunflower's does)
  const size = h.size * (f.card ? 1 : lerp(1, 0.8, smooth(clamp((st - 1.3) / 0.4, 0, 1)))), rad = size / 2;          // (a fading head shrinks as its petals fall)
  let S = side(D), U = cross(D, S);
  if (f.fixed) { const up = mad([0, 1, 0], D, -D[1]); if (Math.hypot(...up) > 0.05) { U = norm(up); S = cross(U, D); } }          // (a flower with a top and a bottom, as a violet: its own "up" is the world's)
  const fade = clamp((st - 1.1) / 0.5, 0, 1), brown = '#6e5232', tip = mixHex(C.tip, brown, fade * 0.85), base = mixHex(C.base, brown, fade * 0.85),          // (fading: browner by the fading stage, not only at the end: FLORA GROW)
       bud = st < 0.4, budK = 1 - smooth(clamp((st - 0.38) / 0.22, 0, 1));          // (budK: how much of a bud it still is: 1 to 0.38, as before FLORA GROW, then 0 by 0.6 with no step)
  const vary = f.vary ?? 0.5, shift = [R.range(-1, 1) * vary, R.range(-1, 1) * vary];          // (no two heads on a plant quite one colour: each a little deeper or paler)
  const cols = (a, b, c3) => T.tones({ a, b, c: c3, mute: 0 }, shift); let petalCols = cols(base, tip, C.streak); const backCols = cols(mixHex(C.back, '#20301a', 0.35), C.back, C.back), cenCols = cols(C.centre, C.centre2, C.centre2);
  if (f.card) {          // cards at every tier: the standard for small and busy heads
    // (a bud swells into the head: no step at 0.4; over, the head dries to its seed form: pods, dry heads, a fluff)
    const k = f.card, n = d < 0.1 ? 1 : d < 0.4 ? Math.min(2, k.n ?? 3) : (k.n ?? 3), grow = lerp(1, 0.62, budK) * lerp(1, sd.w ?? 1, ripe), tall = (h.long ?? size * (k.h ?? 1)) * (h.long ? 1 : lerp(1, 0.62, budK)) * lerp(1, sd.h ?? 1, ripe), wide = size * (k.w ?? 1) * grow * (h.long ? clamp(h.long / (size * (k.h ?? 4)), 0.6, 1.25) : 1);
    const gb = k.greenBud !== false ? budK : 0, G = sepalOf(C), rp = (c) => mixHex(c, c === tip ? sd.b : sd.a, ripe), sideCols = cols(rp(mixHex(base, G, gb * 0.75)), rp(mixHex(tip, G, gb * 0.65)), C.back), foot = mad(h.p, D, -tall * (k.foot ?? 0));
    if (k.bulb) {          // a head in two parts at sizes of their own: a spiny ball (`bulb`: w, h in flower sizes) and the tuft standing out of its neck; a bud is the ball alone
      const b = k.bulb, bw = size * b.w * lerp(1, 0.78, budK), bh = size * b.h * lerp(1, 0.82, budK), bf = mad(h.p, D, -bh * 0.06);
      crossed(geo, bf, D, S, U, bw, bh, headRect(uv, b.pic || 'bulb'), cols(base, tip, C.back), phase, Math.min(n, b.n ?? 3), phase * 3.1 + 0.5, false);
      const over = clamp((st - 1.05) / 0.25, 0, 1) * (1 - ripe), ow = (1 - 0.45 * over) * lerp(1, 1.35, ripe) * lerp(1, 0.25, budK), oc = (c) => mixHex(mixHex(c, '#5e4a48', over * 0.8), c === tip ? sd.b : sd.a, ripe);          // (a head going over: its tuft shrinks and dulls to purple-brown, not a small pink card low in the leaves; then it opens into its pale fluff of seeds)
      if (budK < 0.98) crossed(geo, mad(bf, D, bh * (b.neck ?? 0.78)), D, S, U, wide * ow, tall * ow, headRect(uv, k.pic), cols(oc(base), oc(tip), C.back), phase, n, phase * 3.1, false);
      return;
    }
    if (!(f.carry && f.carry.how === 'spike') && !f.cardBuds && d >= 0.1 && (budK > 0.3 || (sd.kind === 'dry' && ripe > 0.55))) {          // (a bud is a round green knob, not a small green card; what is left when it is over, a dry domed button, not a brown card: FLORA GROW)
      const hs = { ...h, size: size * (k.w ?? 1) * 0.85 }, sides6 = d < 0.4 ? 5 : 6;
      if (budK > 0.3) budKnob(geo, { ...f, shape: 'ring' }, hs, D, S, U, st, cols, uv, phase, sides6);
      else seedForm(geo, f, hs, D, S, U, ripe, cols, uv, phase, { kind: 'disc', a: sd.a, b: sd.b, r: 0.5 }, sides6, true);
      return;
    }
    crossed(geo, foot, D, S, U, wide, tall, headRect(uv, k.pic), sideCols, phase, n, phase * 3.1, false);
    if (k.top && d >= 0.1 && budK < 0.7) {          // a flat-topped head: its plate of packed florets across the top, a low dome
      const r = wide * (k.top.w ?? 1.0) * 0.5 * lerp(1, 0.5, budK), c = mad(foot, D, tall * (k.top.at ?? 0.82)), rect = uv[k.top.pic || 'corymb'], cu = (rect[0] + rect[2]) / 2, cv = (rect[1] + rect[3]) / 2, ru = (rect[2] - rect[0]) / 2, rv = (rect[3] - rect[1]) / 2, tc = cols(rp(mixHex(base, G, gb * 0.6)), rp(mixHex(tip, G, gb * 0.5)), C.centre2), m = d < 0.4 ? 4 : 6, ring = [];
      const top = geo.vert(mad(c, D, r * (k.top.dome ?? 0.22)), D, cu, cv, tc[0], tc[1], tc[2], 1, 1, 0, 0.1, phase, 0, 4);
      for (let i = 0; i < m; i++) { const a = i / m * TAU + phase, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(geo.vert(mad(c, o, r * 1.12), norm(add(D, mul(o, 0.6))), cu + Math.cos(a) * ru * 0.98, cv + Math.sin(a) * rv * 0.98, tc[0], tc[1], tc[2], 0.9, 1, 0, 0.15, phase, 0, 4)); }
      for (let i = 0; i < m; i++) geo.tri(top, ring[i], ring[(i + 1) % m]);
    }
    return;
  }
  if (d < (f.modelFrom ?? MODELLED_FROM) || f.modelled === false) {          // a painted picture of the whole head on a card or two (`modelled: false`: at every tier, where the cards look better than petals would)
    const disc = sd.kind === 'disc' && f.shape === 'ring', show = disc ? op * (1 - smooth(clamp((ripe - 0.2) / 0.5, 0, 1))) : op * (1 - Math.min(1, ripe * 1.4));          // (how much of the open head is there: none in a tight bud or when it is over, its petals gone from the seed head)
    const sides = d < 0.4 ? 4 : 6;          // (a bud or a seed head drawn with pictures: four or six sides)
    if (budK > 0.3 && d >= 0.1) budKnob(geo, f, { ...h, size }, D, S, U, st, (a, b, c3) => cols(a, b, c3), uv, phase, sides);
    if (ripe > 0 && d >= 0.1) seedForm(geo, f, { ...h, size }, D, S, U, ripe, (a, b, c3) => cols(a, b, c3), uv, phase, sd, sides, !disc);
    if (show < 0.12) return;          // (and the picture only once it shows: a head is never paid for twice for long)
    if (f.shape === 'bell' || f.shape === 'trumpet') { const tall = size * (f.deep ?? 1.2) * 1.25 * lerp(0.6, 1, show); crossed(geo, mad(h.p, D, -tall * 0.14), D, S, U, tall * 0.8 * lerp(0.5, 1, show), tall, headRect(uv, 'bell'), cols(base, tip, C.back), phase, d < 0.1 ? 1 : 2, phase * 3.1, true); return; }
    const ring = f.shape === 'ring', pic = f.top || (ring ? 'bloom' : f.shape === 'rose' ? 'roseTop' : f.shape === 'pompom' ? 'pompomTop' : 'cupTop'), rect = pic === 'bloom' ? uv.bloom : pic === 'head' ? uv.head : HEADS2[pic] ? headRect(uv, pic) : picRect(uv, pic);
    const gk = (1 - op) * 0.6, G = sepalOf(C), dry = disc ? ripe : 0, tc = pic === 'bloom' || pic === 'head' ? cols(mixHex(C.centre, sd.a, dry), mixHex(st > 1.6 ? brown : C.centre2, sd.b, dry), mixHex(mixHex(tip, G, gk), '#6a5434', dry)) : cols(mixHex(f.topBase || base, G, gk), mixHex(tip, G, gk), f.topThird || C.centre2);          // (topThird: the picture's third colour, where it is not the middle's: the columbine's white cup)          // (a ring flower going over: its middle darkens to seed, its petals shrivel brown)          // (opening: the colour comes as it opens)
    const half = size * (f.shape === 'cup' ? 0.46 : 0.54) * (f.topScale ?? 1) * lerp(0.35, 1, show) * lerp(1, 0.62, dry) * lerp(1, 0.72, fade), deep = f.topDeep ?? (f.shape === 'goblet' ? 0.5 : f.shape === 'pompom' ? -0.3 : ring ? 0.12 : 0.22);          // (topDeep: how deep its picture is bowed, a water lily's cup: FLORA NEW 1)
    // (a cup's picture is a little smaller than its size: the modelled cup holds its petals up, so it shows less of itself than a flat face would: FLORA LOD)
    const body = d >= 0.4 && f.shape === 'rose' && show > 0.5;          // (a rose's face sits on top of its body of petals from the side, so the side cards never cut across the face)
    facing(geo, mad(h.p, D, size * (body ? 0.5 : deep < 0 ? 0.18 : 0.05)), D, S, U, half, rect, tc, phase, d >= 0.16 ? size * deep : 0, ring || f.shape === 'cup' ? FACE_SWING : 1);          // (a flat or open head swings only a little; a goblet, a ball or a rose is round from every side, so its picture turns to the viewer)
    if (d >= 0.4 && f.shape === 'pompom' && show > 0.5) { crossed(geo, mad(h.p, D, -size * 0.12), D, S, U, size * 1.04 * show, size * 0.78 * show, picRect(uv, 'pompomTop'), tc, phase, 2, phase * 3.1, false); return; }          // (a pompom's body from the side is its own ruffled ball, not a fan of one petal)
    if (d >= 0.4 && show > 0.5 && (f.shape === 'goblet' || f.shape === 'pompom' || f.shape === 'rose')) crossed(geo, h.p, D, S, U, size * (f.shape === 'goblet' ? 0.8 : 1) * show, size * (f.shape === 'goblet' ? 0.9 : 0.5) * show, picRect(uv, f.shape === 'goblet' ? 'spoon' : f.shape === 'rose' ? 'round' : 'ruffle'), petalCols, phase, 2, phase * 3.1, false);          // (a tall or a ball head keeps a body from the side)
    return;
  }
  if (sd.kind === 'disc' && ripe > 0.55) { seedForm(geo, f, { ...h, size }, D, S, U, ripe, cols, uv, phase, sd, 8, true); return; }          // (a ring flower gone over, close to: its seed head, the petals fallen: FLORA GROW)
  if (budK > 0 && !f.card) { const G = sepalOf(C); petalCols = cols(mixHex(base, G, 0.65 * budK), mixHex(tip, G, 0.55 * budK), mixHex(C.streak || tip, G, budK)); }          // (a modelled bud is a small green-tinged knob, never a full-coloured closed cup)
  const fine = true, open = smooth(clamp((st - 0.15) / 0.85, 0, 1)), cs = f.centre.kind === 'none' ? 0.1 : f.centre.size, r0 = rad * cs * 0.8, c = mad(h.p, D, size * (f.shape === 'ring' ? 0.12 : 0.04));
  const layers = (f.layers || (SHAPES[f.shape] || SHAPES.ring)(f)).map((l) => ({ ...l, f })); for (const e of f.extra || []) for (const l of (e.layers || (SHAPES[e.shape] || SHAPES.cup)(e))) layers.push({ ...l, f: { ...f, ...e }, own: e });
  if (st < 1.75) for (const l of layers) {
    const own = l.own, lc = own && own.colours ? cols(mixHex(own.colours.base || own.colours.tip, brown, fade * 0.65), mixHex(own.colours.tip, brown, fade * 0.65), own.colours.streak || C.streak) : petalCols, sizeK = own && own.size ? own.size / f.size : 1;
    for (let ring = 0; ring < (l.rings || 1); ring++) {
      const n0 = l.at ? l.at.length : l.n, n = l.at ? n0 : Math.max(Math.min(n0, 3), Math.round(n0 * lerp(0.5, 1, clamp((d - MODELLED_FROM) / (1 - MODELLED_FROM) * 2, 0, 1)))), grow = Math.pow(n0 / n, 0.8);
      const full = l.prof.map((t) => lerp(0.1, clamp(t - ring * 0.2, 0.02, 3), open) + clamp(st - 1.05, 0, 1) * 0.7);          // (the petals fold back as they always did; only their colour fades sooner)
      const deep = (l.f.deep ?? (l.f.shape === 'bell' ? 1.1 : l.f.shape === 'trumpet' ? 1.5 : 0)) * size * sizeK, endS = Math.max(0.5, Math.sin(Math.min(1.57, Math.max(...full))));
      const L = (deep || (rad * sizeK - r0) / endS) * (l.len ?? 1) * (1 - 0.15 * ring) * lerp(0.5, 1, open), hw = L * (l.wide ?? 0.5) * 0.5 * grow, rect = picRect(uv, l.pic), cl = l.lift ? mad(c, D, l.lift * rad * sizeK) : c;
      for (let i = 0; i < n; i++) { if (st > 1.35 && R() < (st - 1.35) * 2) continue; const a = l.at ? l.at[i] : (l.turn || 0) + (f.fixed ? 0 : h.key % 7) + (i + ring * 0.5 + R.range(-0.12, 0.12)) / n * TAU;
        petal(geo, cl, D, S, U, a, { r0: l.joined ? Math.max(r0, hw * 0.3) : r0 * (l.r0 ?? 1) * (1 - 0.25 * ring), L: L * R.range(0.92, 1.06), hw: hw * (l.wides ? l.wides[i] : 1), prof: full.map((t) => t + R.range(-0.07, 0.07)), cup: l.cup, joined: l.joined, n, rect, cols: lc, phase, fine: fine && n <= 14 && !l.plain, roll: l.roll ? R.range(-1, 1) * l.roll : 0 }); }
    }
  }
  if (f.centre.kind === 'disc') {          // the middle of a ring flower: a dome, darker when the flower is over
    const k = 8, rc = rad * cs, hr = uv.head, cu = (hr[0] + hr[2]) / 2, cv = (hr[1] + hr[3]) / 2, ru = (hr[2] - hr[0]) * 0.18, rv = (hr[3] - hr[1]) * 0.18, cc = st > 1.3 ? cols(mixHex(C.centre, '#2a1c10', 0.6), mixHex(C.centre2, '#4a3520', 0.6), C.centre) : cenCols;
    const top = geo.vert(mad(c, D, rc * (f.centre.high ?? 0.35)), D, cu, cv, cc[0], cc[1], cc[2], 1, 1, 0, 0.05, phase, 0, 4), mid = [], ring = [];
    for (let i = 0; i < k; i++) { const a = i / k * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); mid.push(geo.vert(add(mad(c, o, rc * 0.62), mul(D, rc * (f.centre.high ?? 0.35) * 0.72)), norm(add(D, mul(o, 0.45))), cu + Math.cos(a) * ru * 0.62, cv + Math.sin(a) * rv * 0.62, cc[0], cc[1], cc[2], 0.9, 1, 0, 0.05, phase, 0, 4)); ring.push(geo.vert(mad(c, o, rc), norm(add(mul(D, 0.5), o)), cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, cc[0], cc[1], cc[2], 0.62, 1, 0, 0.05, phase, 0, 4)); }
    for (let i = 0; i < k; i++) { const j = (i + 1) % k; geo.tri(top, mid[i], mid[j]); geo.tri(mid[i], ring[i], ring[j]); geo.tri(mid[i], ring[j], mid[j]); }
  } else if (f.centre.kind === 'stamens' && st > 0.5 && st < 1.7) {          // a tuft of stamens: a card across the flower's mouth, and one standing in it
    const w = rad * cs, r = picRect(uv, 'stamens'), quad = (o, a1, a2, n) => { const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => geo.vert(add(mad(o, a1, x * w), mul(a2, y * w)), n, lerp(r[0], r[2], x * 0.5 + 0.5), lerp(r[1], r[3], y * 0.5 + 0.5), cenCols[0], cenCols[1], cenCols[2], 1, 1, 0, 0.1, phase, 0, 4)); geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); };
    quad(mad(c, D, size * (f.centre.lift ?? 0.1)), S, U, D); if (f.centre.flat !== true) quad(mad(c, D, w * 0.8), S, D, U);
  }
  if (f.spurs && st > 0.4) {          // spurs: thin tubes sweeping back from between the outer petals, each ending in a small knob (columbine)
    const n = f.spurs.n ?? 5, Ls = rad * (f.spurs.len ?? 1.3), sc = f.spurs.colours ? cols(f.spurs.colours.base, f.spurs.colours.tip, C.streak) : petalCols, rect = picRect(uv, 'sepal');
    for (let i = 0; i < n; i++) { const a = (h.key % 7) + (i + 0.5) / n * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), t = cross(D, o), pts = [mad(c, o, rad * 0.2), add(mad(c, o, rad * 0.34), mul(D, -Ls * 0.55)), add(mad(c, o, rad * 0.2), mul(D, -Ls))], ws = [rad * 0.13, rad * 0.07, rad * 0.1], rows = pts.map((q, j) => [-1, 1].map((x) => geo.vert(mad(q, t, x * ws[j]), norm(add(o, mul(D, -0.3))), lerp(rect[0], rect[2], 0.5 + x * 0.3), lerp(rect[3], rect[1], 0.25 + j * 0.3), sc[0], sc[1], sc[2], 0.8, 1, 0, 0.1, phase, 0, 4)));
      for (let j = 0; j < 2; j++) { geo.tri(rows[j][0], rows[j][1], rows[j + 1][1]); geo.tri(rows[j][0], rows[j + 1][1], rows[j + 1][0]); } }
  }
  if (ripe > 0 && sd.kind !== 'disc' && !f.cap) seedForm(geo, f, { ...h, size }, D, S, U, ripe, cols, uv, phase, sd);          // (over: its capsule or hip)
  if (f.cap) {          // a green cap behind the flower, where the seed will be (a snowdrop's, a rose's hip): a small solid of six faces
    const capCols = ripe > 0 ? cols(mixHex(mixHex(C.back, '#20301a', 0.35), sd.a, ripe), mixHex(C.back, sd.b, ripe), C.back) : backCols;          // (over: the cap swells into its capsule or hip)
    const cr = rad * (f.cap.r ?? 0.3) * lerp(1, 1.35, ripe), cl = rad * (f.cap.len ?? 0.6) * lerp(1, 1.2, ripe), rect = picRect(uv, 'sepal'), u0 = (rect[0] + rect[2]) / 2, v0 = lerp(rect[3], rect[1], 0.45), V = (q, n, ao) => geo.vert(q, n, u0, v0, capCols[0], capCols[1], capCols[2], ao, 1, 0, 0.05, phase, 0, 4);
    const a0 = V(mad(h.p, D, -cl), mul(D, -1), 0.7), a1 = V(mad(h.p, D, cl * 0.12), D, 1), ring = [0, 1, 2, 3, 4].map((i) => { const a = i / 5 * TAU + phase * 6, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); return V(add(mad(h.p, o, cr), mul(D, -cl * 0.4)), o, 0.9); });          // (five round: a plump bulb, not a three-sided diamond)
    for (let i = 0; i < 5; i++) { geo.tri(a0, ring[(i + 1) % 5], ring[i]); geo.tri(a1, ring[i], ring[(i + 1) % 5]); }
  }
  {          // the back: sepals under the petals (wrapped round a bud), or a short tight ring of bracts behind a disc, tucked under the rays
    const back = (n, th, len, wide, turn) => { if (n < 3) return; const rect = picRect(uv, 'sepal'), L = rad * len; for (let i = 0; i < n; i++) petal(geo, mad(h.p, D, size * 0.01), D, S, U, turn + i / n * TAU, { r0: rad * 0.06, L, hw: L * wide * 0.5, prof: [th + 0.08], cup: 0, n, rect, cols: backCols, phase }); };
    if (f.bracts) for (let b = 0; b < f.bracts; b++) back(Math.min(10, Math.max(7, Math.round((f.petals ?? 13) * 0.5))), lerp(0.5, 1.5 + b * 0.25, open), cs * 0.72 + 0.1 - b * 0.08, 0.62, b * 0.4);
    else if (f.sepals) back(f.sepals, lerp(0.14, 1.85, open), st < 0.5 ? 0.75 : 0.5, 0.55, 0.3);
  }
}

// The heads one stem end carries. end: { p, d (unit), at(t) and dirAt(t) along the stem (t 0..1), len (the stem's length),
// r (its radius at the end), key }. Returns [{ p, d, size, stage, key }]; `stage` is the bloom's (0 bud, 1 open, 2 over).
export function carry(f, end, stage, R) {
  const c = f.carry, how = c.how || 'single', n = Math.max(1, Math.round(c.n ?? (how === 'single' ? 1 : 12))), heads = [], D = norm(end.d), S = side(D), U = cross(D, S);
  const one = (p, d, k, s, st, from) => heads.push({ p, d: norm(d), size: f.size * (s ?? 1) * R.range(0.88, 1.1), stage: clamp((st ?? stage) + (f.stageVary == null ? R.range(-0.3, 0.3) : R.range(-f.stageVary, f.stageVary)), 0, 2), key: (end.key * 31 + k * 7919 + 13) >>> 0, from });          // (from: where on its stem this head's own little stalk starts, for a head that stands off the stem)
  const nodded = (d, nod) => { const az = c.toward ?? R.range(0, TAU),          // (toward: the compass bearing a nodding head turns to, as a sunflower's)
    o = [Math.cos(az), 0, Math.sin(az)]; return nod > 1.2 ? norm(add(mul(d, Math.cos(nod)), mul(add(o, [0, -1.2, 0]), Math.sin(nod)))) : norm(add(mul(d, Math.cos(nod)), mul(o, Math.sin(nod)))); };
  if (f.card && (how === 'spike')) {          // a whole spike as one head of crossed cards along the top of its stem
    const share = Math.min(0.95, c.len ?? 0.4), p0 = end.at(1 - share), top = mad(end.p, D, f.size * 0.3), long = Math.hypot(top[0] - p0[0], top[1] - p0[1], top[2] - p0[2]);
    heads.push({ p: p0, d: norm([top[0] - p0[0], top[1] - p0[1], top[2] - p0[2]]), size: f.size * R.range(0.9, 1.1), long, stage: clamp(stage + R.range(-0.2, 0.2), 0, 2), key: (end.key * 31 + 13) >>> 0 }); return heads;
  }
  if (how === 'single') one(end.p, nodded(D, c.nod ?? 0.25), 0, 1, c.buds && R() < c.buds ? 0.06 : undefined);
  else if (how === 'spike' || how === 'spray') {          // up a stem, opening from the bottom (a spike); or along a twig, facing out (a spray)
    const share = Math.min(0.95, c.len ?? 0.4), per = how === 'spike' ? (c.per ?? 3) : 2;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, t = 1 - share + share * u, p = end.at(t), ad = end.dirAt(t), s = side(ad), b = cross(ad, s), az = how === 'spike' ? k * GOLD : (k % per) * Math.PI + R.range(-0.6, 0.6), out = add(mul(s, Math.cos(az)), mul(b, Math.sin(az)));
      const tilt = how === 'spike' ? (c.out ?? 1.1) : 0.9, d = nodded(norm(add(mul(ad, Math.cos(tilt)), mul(out, Math.sin(tilt)))), c.nod ?? 0);
      one(mad(p, out, (end.r || 0.004) + f.size * (how === 'spike' ? 0.25 : 0.4)), d, k, how === 'spike' ? lerp(1, 0.55, u * u) : 1, how === 'spike' ? stage + lerp(0.35, -0.75, u) : stage, p);
    }
  } else if (how === 'cluster') {          // a flat or domed head of many small flowers, all looking up and out
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.55, flat = c.flat ?? 0.35;
    for (let k = 0; k < n; k++) { const q = Math.sqrt((k + 0.5) / n), az = k * GOLD, o = add(mul(S, Math.cos(az)), mul(U, Math.sin(az))); one(add(mad(end.p, o, rr * q), mul(D, rr * (flat * (1 - q * q) + 0.15))), add(D, mul(o, q * (1 - flat) * 1.2)), k, 1, c.buds && R() < c.buds ? 0.06 : undefined, end.p); }
  } else {          // a ball: flowers all over a globe on the stem's end
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.4, mid = mad(end.p, D, rr);
    for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + 0.5) / n, q = Math.sqrt(1 - y * y), az = k * GOLD, o = norm(add(add(mul(S, Math.cos(az) * q), mul(U, Math.sin(az) * q)), mul(D, y))); one(mad(mid, o, rr), o, k, 1, undefined, end.p); }
  }
  return heads;
}

// the flower alone on a stalk with two leaves, as a plant recipe
export function asPlant(x, opts = {}) {
  const f = flowerOf(x), many = f.carry.how !== 'single', h = opts.height ?? Math.max(0.12, f.size * (many ? 9 : 5), (f.carry.radius || 0) * 7);
  return { id: 'flower-' + f.name, label: f.label || f.name, family: 'Flowers', height: h * 1.1, wood: { bark: 'fibre', a: '#4f7a34', b: '#8fb058' }, leaf: { a: '#2f5a22', b: '#6a9a3a', c: '#3d5a22' },
    axes: [{ tag: 'stalk', len: h, r0: Math.max(0.002, f.size * 0.035), r1: Math.max(0.0012, f.size * 0.018), flare: 1, roots: 0, segs: 5, sides: 5, plain: true, strength: 0.25, wander: 0.05, lean: [0.02, 0.12] }],
    foliage: [{ type: 'leaves', on: 'stalk', n: 4, t: [0.1, 0.55], cells: ['lance'], size: [h * 0.28, h * 0.4], aspect: 0.3, el: [0.5, 1.0], droop: 0.3 }],
    flowers: { flower: f, on: ['stalk'], share: 1 } };
}

// a flower for another world
export function randomFlower(seed) {
  const R = rnd(seed), pick = (a) => a[Math.floor(R() * a.length)], hue = () => { const h = R() * 360, s = 0.55 + R() * 0.4, l = 0.45 + R() * 0.3, k = (n) => { const q = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return unhex([k(0) * 255, k(8) * 255, k(4) * 255]); };
  const shape = pick(['ring', 'ring', 'cup', 'rose', 'bell', 'trumpet', 'pompom', 'goblet']), how = pick(['single', 'single', 'spike', 'cluster', 'spray', 'ball']), tip = hue(), base = R() < 0.5 ? mixHex(tip, '#ffffff', 0.5) : hue();
  return { name: 'other-world-' + seed, shape, size: lerp(0.03, 0.22, R() * R()) * (how === 'single' ? 1.6 : 1), petals: shape === 'ring' ? 8 + Math.floor(R() * 26) : 3 + Math.floor(R() * 6), rings: shape === 'ring' ? 1 + Math.floor(R() * 3) : undefined, petal: pick(['ray', 'round', 'notch', 'point']), wide: shape === 'ring' ? 0.15 + R() * 0.3 : undefined,
    centre: shape === 'ring' ? { kind: 'disc', size: 0.2 + R() * 0.3, high: R() * 1.2 } : undefined, sepals: 3 + Math.floor(R() * 4), bracts: shape === 'ring' && R() < 0.5 ? 2 : 0,
    colours: { tip, base, streak: hue(), centre: hue(), centre2: hue(), back: mixHex('#4f7a34', hue(), R() * 0.5) }, carry: { how, n: how === 'single' ? 1 : 6 + Math.floor(R() * 30), len: 0.25 + R() * 0.4, nod: shape === 'bell' ? 2.4 : R() * 1.2 } };
}

// THE NAMED FLOWERS. Sizes in metres; colours from the reference photographs' notes (reference/flora/<id>/NOTES.md, kept
// outside the repository), deepened: a petal in sunlight is its own colour, never a glare. `card`: the head is crossed
// cards at every tier ({ pic, n cards, w and h in flower sizes, top: a plate of florets across it }).
const UPa = Math.PI / 2;
export const FLOWERS = {
  daisy: { label: 'Oxeye daisy', shape: 'ring', size: 0.075, petals: 21, wide: 0.62, carry: { how: 'single', nod: 0.6 }, centre: { kind: 'disc', size: 0.42, high: 0.7 }, bracts: 1, colours: { tip: '#f4f4ee', base: '#d9d8c8', centre: '#c08a04', centre2: '#f2b814', back: '#4a7430' } },
  sunflower: { label: 'Sunflower', shape: 'ring', size: 0.44, petals: 26, rings: 2, petal: 'point', wide: 0.36, top: 'head', centre: { kind: 'disc', size: 0.5, high: 0.16 }, bracts: 2, colours: { tip: '#e6bc00', base: '#d09600', centre: '#2e1705', centre2: '#9a5a10', back: '#466e2a' }, carry: { how: 'single', nod: 1.25, toward: 0.97 } },
  balsamroot: { label: 'Arrowleaf balsamroot', shape: 'ring', size: 0.115, petals: 15, petal: 'point', wide: 0.52, centre: { kind: 'disc', size: 0.3, high: 0.6 }, bracts: 2, colours: { tip: '#dc9e00', base: '#bc7c00', centre: '#5a3a08', centre2: '#7a4a06', back: '#a3ad88' }, carry: { how: 'single', nod: 0.45 } },
  marigold: { label: 'Marigold', shape: 'pompom', size: 0.06, modelled: false, seed: { kind: 'capsule', a: '#4a3a20', b: '#8a6a3a', r: 0.32, len: 0.55 }, petals: 12, rings: 6, vary: 0.9, sepals: 5, cap: { r: 0.34, len: 0.5 }, colours: { tip: '#d86400', base: '#b43204', streak: '#962606', centre2: '#f6a81c', back: '#48702c' }, carry: { how: 'single', nod: 0.3 } },
  thistle: { label: 'Thistle (earlier)', shape: 'ring', size: 0.12, cardBuds: true, card: { pic: 'thistle', n: 3, w: 1.05, h: 1.9, foot: 0.06 }, colours: { tip: '#e268e0', base: '#a012a0', back: '#5f7f3a' }, carry: { how: 'single', nod: 0.12, buds: 0.3 } },
  // the thistle in four versions for the game's maker to choose from (FLORA 6): each a bigger spiny ball, fewer open heads,
  // a deeper pink, dark purple strands at the foot of the tuft and inside it; A to D in steps: the inside darker, fewer
  // heads open, the ball bigger. The tuft and the ball are separate cards, so the ball is any size.
  ...Object.fromEntries([['A', '#c43cba', '#7a1278', 0.7, 0.5], ['B', '#bc32b2', '#5e0c5e', 0.8, 0.55], ['C', '#b42aa8', '#4a0848', 0.92, 0.75], ['D', '#a82098', '#360534', 1.05, 0.8]].map(([v, tip, base, ball, buds]) =>
    ['thistle' + v, { label: 'Thistle ' + v, shape: 'ring', size: 0.11, vary: 0.35, card: { pic: 'tuft', n: 3, w: 1.0, h: 0.78, bulb: { pic: 'bulb', w: ball, h: ball * 1.02, neck: 0.8 } }, colours: { tip, base, back: '#687c5a' }, carry: { how: 'single', nod: 0.12, buds } }])),
  rose: { label: 'Garden rose', shape: 'rose', size: 0.115, modelled: false, vary: 0.8, petals: 7, rings: 6, sepals: 5, cap: { r: 0.3, len: 0.45 }, colours: { tip: '#c0182e', base: '#6a061c', streak: '#520414', centre2: '#e8c63a', back: '#3f6a2c' } },
  wildRose: { label: 'Wild rose', shape: 'cup', size: 0.065, vary: 0.95, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [1.2, 1.5], wide: 1.22, cup: 0.18 }], centre: { kind: 'stamens', size: 0.44, flat: true }, colours: { tip: '#d646bc', base: '#eea6e2', streak: '#b0309a', centre: '#b88a12', centre2: '#f2c62c' } },
  cherry: { label: 'Cherry blossom', shape: 'cup', size: 0.045, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [1.15, 1.45], wide: 1.08, cup: 0.2 }], centre: { kind: 'stamens', size: 0.5 }, colours: { tip: '#ffffff', base: '#f3ecee', streak: '#e6c4d0', centre: '#8a7a30', centre2: '#e2c060' }, carry: { how: 'spray', n: 5, len: 0.6 } },
  apple: { label: 'Apple blossom', shape: 'cup', size: 0.05, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.85, 1.3], wide: 1.1, cup: 0.3 }], centre: { kind: 'stamens', size: 0.4 }, colours: { tip: '#fff8f8', base: '#f0b0c4', streak: '#c83a70', centre: '#a8963c', centre2: '#e0c84a' }, carry: { how: 'cluster', n: 5, flat: 0.5, buds: 0.3 } },
  magnolia: { label: 'Magnolia', shape: 'goblet', size: 0.27, petals: 6, centre: { kind: 'disc', size: 0.12, high: 1.8 }, sepals: 0, seed: { kind: 'capsule', a: '#5e1226', b: '#c8486a', r: 0.3, len: 0.9 }, colours: { tip: '#e8b6ca', base: '#a82a68', streak: '#a03068', centre: '#7e0325', centre2: '#d8b888', back: '#6a5a40', sepal: '#8a3a5c' }, carry: { how: 'single', nod: 0.12 } },          // (its buds pink goblets, its seed a knobbly red cone: FLORA GROW)
  marshMarigold: { label: 'Marsh marigold', shape: 'cup', size: 0.045, stageVary: 0.06, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.32, 1.52], wide: 1.2, cup: 0.22 }], centre: { kind: 'stamens', size: 0.3, flat: true }, sepals: 0, colours: { tip: '#e8c000', base: '#d8a400', streak: '#b88a00', centre: '#9a6000', centre2: '#e0a000' }, carry: { how: 'single', nod: 0.35, buds: 0.1 } },
  // a violet has a top and a bottom: two petals up, two to the sides, and a broad lip below with dark lines to a pale throat
  violet: { label: 'Violet', shape: 'cup', size: 0.028, fixed: true, top: 'cupTop', layers: [{ at: [UPa - 0.5, UPa + 0.5], pic: 'round', prof: [1.25, 1.42], wide: 0.95, cup: 0.2 }, { at: [UPa - 1.75, UPa + 1.75], pic: 'round', prof: [1.4, 1.52], wide: 0.86, len: 0.95, cup: 0.2 }, { at: [-UPa], pic: 'lip', prof: [1.5, 1.6], wide: 1.12, len: 1.08, cup: 0.2 }], centre: { kind: 'none' }, sepals: 0, colours: { tip: '#4630b4', base: '#6c58d6', streak: '#f4efcf', centre2: '#e8c63a', back: '#4a7030' }, carry: { how: 'single', nod: 1.45 } },
  // a columbine: five coloured sepals spread flat, five white petals in a cup inside them, five spurs sweeping back.
  // Where it is a picture (Normal and Potato) the picture is its own, with the white cup (FLORA NEW 1: it had been the
  // plain five-petal picture all in the sepals' colour, so at Normal the white middle was lost)
  columbine: { label: 'Columbine', shape: 'cup', size: 0.075, petal: 'point', layers: [{ n: 5, rings: 1, pic: 'point', prof: [1.3, 1.55], wide: 1.0, cup: 0.18 }], extra: [{ size: 0.042, layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.5, 0.3], wide: 1.0, cup: 0.35, turn: 0.63, r0: 0.6 }], colours: { tip: '#fbfbf2', base: '#e8ecd8', streak: '#c8ccb0' } }], spurs: { n: 5, len: 1.25 }, centre: { kind: 'stamens', size: 0.24, lift: 0.22 }, sepals: 0, top: 'columbineTop', topThird: '#f4f4ea', topBase: '#e2bc2c', topScale: 1.3, modelFrom: 0.4, colours: { tip: '#6a68cc', base: '#9494e0', streak: '#4a48b0', centre: '#d8a810', centre2: '#f6d040' }, carry: { how: 'single', nod: 0.85 } },
  lupine: { label: 'Lupine', shape: 'cup', size: 0.085, card: { pic: 'lupine', n: 3, w: 1.0, h: 3.4 }, colours: { tip: '#4a2cae', base: '#d4cef2', back: '#4c7a30' }, carry: { how: 'spike', len: 0.5 } },
  paintbrush: { label: 'Indian paintbrush', shape: 'cup', size: 0.06, card: { pic: 'brush', n: 3, w: 1.75, h: 1.6, greenBud: false }, colours: { tip: '#be2814', base: '#86200e', back: '#3c6022' }, carry: { how: 'spike', len: 0.2 } },
  yarrow: { label: 'Yarrow', shape: 'ring', size: 0.09, card: { pic: 'umbel', n: 2, w: 1, h: 0.62, foot: 0.75, top: { pic: 'corymb', w: 1.0, at: 0.8, dome: 0.2 } }, colours: { tip: '#f6f4ea', base: '#cfcab4', centre2: '#b89858', back: '#5a7a34' }, carry: { how: 'single', nod: 0.06 } },
  yucca: { label: 'Yucca', shape: 'bell', size: 0.3, card: { pic: 'raceme', n: 3, w: 1.5, h: 3.2 }, colours: { tip: '#f4eed2', base: '#d6cca4', back: '#64803e' }, carry: { how: 'spike', len: 0.62 } },          // (cream bells: FLORA NEW 1, the game's maker's photographs)
  // a snowdrop: a green cap, three long white petals hanging from it, a short green-marked cup inside
  snowdrop: { label: 'Snowdrop', shape: 'bell', size: 0.022, deep: 1.3, sepals: 0, cap: { r: 0.36, len: 0.55 }, layers: [{ n: 3, rings: 1, pic: 'tepal', prof: [0.5, 0.16, 0.22], wide: 0.46, cup: 0.5 }], extra: [{ size: 0.022, deep: 0.8, layers: [{ n: 3, rings: 1, pic: 'inner', prof: [0.22, 0.16], wide: 0.8, cup: 0.3, turn: 1.05 }] }], centre: { kind: 'none' }, colours: { tip: '#f2f6f4', base: '#b4c4c2', streak: '#3f8a20', back: '#447e30' }, carry: { how: 'single', nod: 2.75 } },
  bluebell: { label: 'Bluebell', shape: 'bell', size: 0.014, deep: 1.5, petals: 6, colours: { tip: '#4658c8', base: '#7484dc', streak: '#3a4aa8' }, carry: { how: 'spike', n: 9, len: 0.35, out: 1.3, nod: 2.2 } },
  lily: { label: 'Lily', shape: 'trumpet', size: 0.12, deep: 1.1, petals: 6, colours: { tip: '#fbf8ec', base: '#e0d8a0', streak: '#c8b450' }, centre: { kind: 'stamens', size: 0.3 }, carry: { how: 'single', nod: 1.2 } },
  poppy: { label: 'Poppy', shape: 'cup', size: 0.08, petals: 4, petal: 'round', centre: { kind: 'disc', size: 0.2, high: 1.0 }, sepals: 0, colours: { tip: '#e02a12', base: '#2a1210', streak: '#b81c0c', centre: '#5a6a30', centre2: '#c8c060' } },
  // FLORA NEW 1 (each from its photographs, reference/flora-new1/<plant>/):
  // a cattail: the fat velvety brown female spike, a bare gap, the thin male spike above (cards at every tier); a green
  // sheathed spike in bud; over, it bursts into pale cottony fluff, wider and paler
  cattail: { label: 'Cattail', shape: 'cup', size: 0.03, cardBuds: true, card: { pic: 'cattail', n: 3, w: 2.9, h: 13 }, seed: { kind: 'dry', a: '#8a7656', b: '#cfc2a4', w: 2.1, h: 1.0 }, colours: { tip: '#6e4626', base: '#3a2212', back: '#a88e5a', sepal: '#5e7a36' }, carry: { how: 'single', nod: 0.02 } },
  // a dandelion: a flat-domed head of many yellow strap florets in rings, deeper in the middle, green bracts curled back
  // under it; over, the clock: a white ball of seed parachutes
  dandelion: { label: 'Dandelion', shape: 'ring', size: 0.042, petals: 22, rings: 2, petal: 'ray', wide: 0.36, centre: { kind: 'disc', size: 0.2, high: 0.55 }, bracts: 2, seed: { kind: 'clock', a: '#c4beae', b: '#faf8f2', r: 1.35 }, colours: { tip: '#f2c400', base: '#e09a00', centre: '#c88400', centre2: '#eaa800', back: '#4a7228' }, carry: { how: 'single', nod: 0.22 } },
  // wild strawberry: small white five-petal flowers with a yellow-green middle, a few to a stalk; over, the red berry, hanging
  wildStrawberry: { label: 'Wild strawberry', shape: 'cup', size: 0.019, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.3, 1.52], wide: 1.05, cup: 0.15 }], centre: { kind: 'stamens', size: 0.44, flat: true }, sepals: 5, seed: { kind: 'hip', a: '#8a0c12', b: '#e2342a', r: 0.75, len: 1.0, nod: 2.7 }, colours: { tip: '#fbfbf4', base: '#eceedf', streak: '#d8dcc0', centre: '#b8a018', centre2: '#e8d040', back: '#4a7a30' }, carry: { how: 'cluster', n: 3, flat: 0.2, radius: 0.022, buds: 0.2 } },
  // hosta: pale lavender trumpets up a tall bare stalk, held out and nodding a little
  hosta: { label: 'Hosta', shape: 'trumpet', size: 0.032, deep: 1.4, petals: 6, centre: { kind: 'stamens', size: 0.3 }, card: { pic: 'raceme', n: 3, w: 3.2, h: 7.5 }, colours: { tip: '#c4b2e2', base: '#9682c6', streak: '#8a70b8', back: '#5a7a40' }, carry: { how: 'spike', n: 11, len: 0.38, out: 1.25, nod: 1.6 } },          // (FLORA NEW 1 critic: its trumpets hang out and down off one side of the stalk; at the card tiers a spike of bells)
  // snowberry (the sprig shrub): tiny pink bells in small bunches at the twig ends, then the white berries
  snowberry: { label: 'Snowberry', shape: 'bell', size: 0.007, deep: 1.1, petals: 5, colours: { tip: '#f6d2d6', base: '#e4a4b0', streak: '#c88090', centre2: '#e8d8a0', back: '#5a7a40' }, carry: { how: 'cluster', n: 4 } },
  // a water lily: many pointed white petals, the outer ones open and the inner ones standing up round a yellow middle of
  // stamens, four green sepals under it; facing up on the water. Over, it closes to a green pod (it sinks to ripen)
  waterLily: { label: 'Water lily', shape: 'cup', size: 0.16, topDeep: 0.5, top: 'bloom', petals: 18, petal: 'point', layers: [{ n: 9, rings: 1, pic: 'point', prof: [1.12, 1.4], wide: 0.42, cup: 0.45 }, { n: 9, rings: 1, pic: 'point', prof: [0.78, 1.02], len: 0.88, wide: 0.44, cup: 0.6, turn: 0.35 }, { n: 7, rings: 1, pic: 'point', prof: [0.42, 0.62], len: 0.68, wide: 0.46, cup: 0.75, turn: 0.7 }], centre: { kind: 'disc', size: 0.26, high: 0.5 }, sepals: 4, seed: { kind: 'capsule', a: '#33442a', b: '#66773a', r: 0.3, len: 0.42 }, colours: { tip: '#fbfaf4', base: '#ebe5d6', streak: '#ded2be', centre: '#d0960c', centre2: '#f0c02a', back: '#46582a' }, carry: { how: 'single', nod: 0 } },
  // aloe vera: narrow yellow tubes hanging down round the top of a tall bare stalk, the buds at the tip still green (FLORA NEW 1)
  aloe: { label: 'Aloe vera', shape: 'trumpet', size: 0.026, deep: 1.6, petals: 6, centre: { kind: 'none' }, card: { pic: 'raceme', n: 3, w: 2.8, h: 9 }, colours: { tip: '#f2d040', base: '#e08a20', streak: '#c86a18', back: '#5a7a3a' }, carry: { how: 'spike', n: 30, len: 0.32, out: 1.2, nod: 2.0 } },          // (FLORA NEW 1 critic: a dense spike of hanging tubes all round; at the card tiers a spike of them)
  allium: { label: 'Allium', shape: 'cup', size: 0.09, card: { pic: 'ball', n: 3, w: 1, h: 1.15, foot: 0.2 }, colours: { tip: '#9a4ec8', base: '#6a2a9a', back: '#5a7a34' }, carry: { how: 'single', nod: 0 } },
};
