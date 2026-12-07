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
//   carry    { how: 'single' | 'spike' | 'cluster' | 'spray' | 'ball', n, len (share of the stem), radius, nod (radians
//            the head hangs over), flat }
// Every petal bends along its length (its profile) and the broad ones are cupped across; a head has a bud, an open and a
// faded form (stage 0..2), and behind it sepals or bracts, so its back reads as a flower too.
const TAU = Math.PI * 2, GOLD = 2.399963;
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k], mad = (a, b, k) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (t) => t * t * (3 - 2 * t);
const side = (d) => norm(Math.abs(d[1]) > 0.95 ? cross(d, [1, 0, 0]) : cross(d, [0, 1, 0]));
export function rnd(seed) { let a = (seed * 2654435761 + 11) >>> 0; const f = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; f.range = (lo, hi) => lo + (hi - lo) * f(); return f; }
const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)], unhex = (c) => '#' + c.map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0')).join('');
const mixHex = (a, b, t) => { const p = hex(a), q = hex(b); return unhex([lerp(p[0], q[0], t), lerp(p[1], q[1], t), lerp(p[2], q[2], t)]); };

// the petal pictures, six to the 'petals' cell: three across, two down
const PIC = { ray: [0, 0], round: [1, 0], notch: [2, 0], point: [0, 1], stamens: [1, 1], sepal: [2, 1] };
const picRect = (rect, name) => { const [i, j] = PIC[name] || PIC.round, w = (rect[2] - rect[0]) / 3, h = (rect[3] - rect[1]) / 2, m = 0.05; return [rect[0] + (i + m) * w, rect[1] + (j + m) * h, rect[0] + (i + 1 - m) * w, rect[1] + (j + 1 - m) * h]; };
export const FLOWER_CELLS = ['petals', 'head', 'bloom'];

// a head shape as layers of petals: how many, which picture, and the petal's profile (its angle from the flower's own
// axis along each length of it: 0 straight up the axis, 1.57 flat out, more: bent back)
const SHAPES = {
  ring: (f) => [{ n: f.petals ?? 21, rings: f.rings ?? 1, pic: f.petal || 'ray', prof: [1.42, 1.66], wide: f.wide ?? 0.26, cup: 0 }],
  cup: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'round', prof: [0.55, 1.2], wide: f.wide ?? 1, cup: 0.32 }],
  rose: (f) => { const L = [], k = f.rings ?? 4; for (let i = 0; i < k; i++) { const u = i / (k - 1); L.push({ n: Math.round(lerp(f.petals ?? 6, 3, u)), rings: 1, pic: f.petal || 'round', prof: [lerp(0.85, 0.1, u), lerp(1.5, 0.32, u)], len: lerp(1, 0.55, u), wide: lerp(1, 0.8, u), cup: 0.4, turn: i * GOLD }); } return L; },
  bell: (f) => [{ n: f.petals ?? 5, rings: 1, pic: f.petal || 'point', prof: [0.6, 0.1, 0.8], wide: 0.9, cup: 0, joined: true }],
  trumpet: (f) => [{ n: f.petals ?? 6, rings: 1, pic: f.petal || 'point', prof: [0.1, 0.32, 1.3], wide: 0.9, cup: 0, joined: true }],
};
const DEFAULT = { shape: 'ring', size: 0.05, sepals: 5, bracts: 0, centre: { kind: 'disc', size: 0.3, high: 0.35 }, colours: { tip: '#f4f1e6', base: '#e9e4cf', streak: '#c9b46a', centre: '#b8881a', centre2: '#e8c63a', back: '#4f7a34' }, carry: { how: 'single', n: 1, nod: 0.25 } };
export function flowerOf(x) {
  const f = typeof x === 'string' ? FLOWERS[x] : x; if (!f) throw new Error('Flower: no flower called "' + x + '"');
  const shape = f.shape || 'ring', centre = { ...DEFAULT.centre, ...(shape === 'ring' ? {} : { kind: 'stamens', size: 0.3 }), ...(shape === 'bell' || shape === 'trumpet' ? { kind: 'none' } : {}), ...(f.centre || {}) };
  return { ...DEFAULT, ...f, shape, centre, colours: { ...DEFAULT.colours, ...(f.colours || {}) }, carry: { ...DEFAULT.carry, ...(f.carry || {}) }, name: f.name || (typeof x === 'string' ? x : 'flower') };
}

// one petal: a strip from the flower's middle outward, bent by its profile; a broad one is cupped across (three corners
// to a row). `o`: { r0, L, hw, prof, cup, joined, n, rect, cols, phase }
function petal(geo, c, D, S, U, a, o) {
  const dir = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))), tan = cross(D, dir), m = o.prof.length, across = o.cup > 0.1 && o.fine ? [-1, 0, 1] : [-1, 1], rows = [];
  let p = mad(c, dir, o.r0);
  for (let j = 0; j <= m; j++) {
    const th = o.prof[Math.min(m - 1, j)], thPrev = o.prof[Math.max(0, j - 1)], tm = (th + thPrev) / 2, inN = add(mul(D, Math.sin(tm)), mul(dir, -Math.cos(tm)));          // (the petal's inner face looks this way)
    if (j > 0) p = add(p, mul(add(mul(dir, Math.sin(thPrev)), mul(D, Math.cos(thPrev))), o.L / m));
    const rad = Math.hypot(...[0, 1, 2].map((q) => p[q] - c[q] - D[q] * ((p[0] - c[0]) * D[0] + (p[1] - c[1]) * D[1] + (p[2] - c[2]) * D[2]))), hw = o.joined ? Math.max(o.hw * 0.35, Math.PI * rad / o.n * 1.12) : o.hw, n = norm(add(add(mul(inN, 0.7), mul(D, 0.5)), mul(dir, 0.15))), row = [];
    for (const k of across) { const q = add(mad(p, tan, k * hw), mul(inN, Math.abs(k) * o.cup * hw * Math.sin(Math.PI * (0.15 + 0.7 * j / m)))); row.push(geo.vert(q, n, lerp(o.rect[0], o.rect[2], k * 0.5 + 0.5), lerp(o.rect[3], o.rect[1], j / m), o.cols[0], o.cols[1], o.cols[2], 0.72 + 0.28 * j / m, 1, 0, 0.12 + 0.2 * j / m, o.phase, 0, 1)); }
    rows.push(row);
  }
  for (let j = 0; j < m; j++) for (let k = 0; k + 1 < across.length; k++) { const q0 = rows[j][k], q1 = rows[j][k + 1], q2 = rows[j + 1][k + 1], q3 = rows[j + 1][k]; geo.tri(q0, q1, q2); geo.tri(q0, q2, q3); }
}

// One head. `T.tones(leafLike, null)` gives the three vertex colours the plant's own material draws with.
// h: { p (where the stalk ends), d (the way the flower faces), size, stage (0 bud .. 1 open .. 2 over), key }
export function emitHead(geo, T, f, h, d, uv) {
  d = Math.min(1, d * (0.78 + 0.44 * ((h.key % 97) / 97)));          // (each head a little ahead of or behind the others, so a plant's flowers do not all change form at one step of the dial)
  const R = rnd(h.key), D = norm(h.d), S = side(D), U = cross(D, S), size = h.size, st = h.stage ?? 1, C = f.colours, phase = R(), rad = size / 2;
  const fade = clamp(st - 1.05, 0, 1), brown = '#7a5c38', tip = mixHex(C.tip, brown, fade * 0.65), base = mixHex(C.base, brown, fade * 0.65);
  const cols = (a, b, c3) => T.tones({ a, b, c: c3, mute: 0 }, null), petalCols = cols(base, tip, C.streak), backCols = cols(mixHex(C.back, '#20301a', 0.35), C.back, C.back), cenCols = cols(C.centre, C.centre2, C.centre2);
  if (d < 0.06 || size * d < 0.004) {          // a speck: one card that turns to the viewer and still shows the flower's colour
    const w = size * (st < 0.4 ? 0.55 : 1.05) * 0.5, c = mad(h.p, D, size * 0.12), r = uv.bloom, sp = cols(C.centre, st > 1.6 ? brown : C.centre2, st < 0.4 ? C.back : tip), ids = [];
    geo.card = c; geo.face = D;
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) ids.push(geo.vert(add(mad(c, S, x * w), mul(U, y * w)), D, lerp(r[0], r[2], x * 0.5 + 0.5), lerp(r[1], r[3], y * 0.5 + 0.5), sp[0], sp[1], sp[2], 1, 1, 0, 0.1, phase, 0, 1));
    geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); geo.card = null; return;
  }
  const fine = d >= 0.6, open = smooth(clamp((st - 0.15) / 0.85, 0, 1)), cs = f.centre.kind === 'none' ? 0.1 : f.centre.size, r0 = rad * cs * 0.8, c = mad(h.p, D, size * (f.shape === 'ring' ? 0.12 : 0.04));
  const layers = (f.layers || (SHAPES[f.shape] || SHAPES.ring)(f)).map((l) => ({ ...l, f })); for (const e of f.extra || []) for (const l of (SHAPES[e.shape] || SHAPES.cup)(e)) layers.push({ ...l, f: { ...f, ...e }, own: e });
  if (st < 1.75) for (const l of layers) {
    const own = l.own, lc = own && own.colours ? cols(mixHex(own.colours.base || own.colours.tip, brown, fade * 0.65), mixHex(own.colours.tip, brown, fade * 0.65), own.colours.streak || C.streak) : petalCols, sizeK = own && own.size ? own.size / f.size : 1;
    for (let ring = 0; ring < (l.rings || 1); ring++) {
      const n0 = l.n, n = Math.max(Math.min(n0, 3), Math.round(n0 * lerp(0.12, 1, clamp(d / 0.75, 0, 1)))), grow = Math.pow(n0 / n, 0.8), bent = clamp((d - 0.4) / 0.5, 0, 1) * (n0 > 16 ? 0.5 : 1);          // (of many narrow rays, every other one keeps its bend)          // (fewer petals as the detail drops; and of those, fewer that keep their bend)
      const full = l.prof.map((t) => lerp(0.1, clamp(t - ring * 0.2, 0.05, 3), open) + fade * 0.7), flat = l.joined ? [full[0], full[full.length - 1]] : [(full[0] + full[full.length - 1]) / 2];
      const deep = (l.f.deep ?? (l.f.shape === 'bell' ? 1.1 : l.f.shape === 'trumpet' ? 1.5 : 0)) * size * sizeK, endS = Math.max(0.5, Math.sin(Math.min(1.57, full[full.length - 1])));
      const L = (deep || (rad * sizeK - r0) / endS) * (l.len ?? 1) * (1 - 0.15 * ring) * lerp(0.5, 1, open), hw = L * (l.wide ?? 0.5) * 0.5 * grow, rect = picRect(uv.petals, l.pic);
      for (let i = 0; i < n; i++) { if (st > 1.35 && R() < (st - 1.35) * 2) continue; petal(geo, c, D, S, U, (l.turn || 0) + h.key % 7 + (i + ring * 0.5 + R.range(-0.12, 0.12)) / n * TAU, { r0: l.joined ? Math.max(r0, hw * 0.3) : r0 * (1 - 0.25 * ring), L: L * R.range(0.92, 1.06), hw, prof: ((n0 > 16 ? (i % 2 ? 2 : 0) + 0.5 : i + 0.5) / (n0 > 16 ? 2 : n) < (n0 > 16 ? bent * 2 : bent) ? full : flat).map((t) => t + R.range(-0.07, 0.07)), cup: l.cup, joined: l.joined, n, rect, cols: lc, phase, fine: fine && d >= 0.85 && n <= 9 }); }
    }
  }
  if (f.centre.kind === 'disc') {          // the middle of a ring flower: a low dome, darker when the flower is over
    const k = Math.round(lerp(3, 8, clamp(d / 0.7, 0, 1))), rc = rad * cs, hr = uv.head, cu = (hr[0] + hr[2]) / 2, cv = (hr[1] + hr[3]) / 2, ru = (hr[2] - hr[0]) * 0.18, rv = (hr[3] - hr[1]) * 0.18, cc = st > 1.3 ? cols(mixHex(C.centre, '#2a1c10', 0.6), mixHex(C.centre2, '#4a3520', 0.6), C.centre) : cenCols;
    const top = geo.vert(mad(c, D, rc * (f.centre.high ?? 0.35)), D, cu, cv, cc[0], cc[1], cc[2], 1, 1, 0, 0.05, phase, 0, 1), ring = [];
    for (let i = 0; i < k; i++) { const a = i / k * TAU, o = add(mul(S, Math.cos(a)), mul(U, Math.sin(a))); ring.push(geo.vert(mad(c, o, rc), norm(add(D, mul(o, 0.8))), cu + Math.cos(a) * ru, cv + Math.sin(a) * rv, cc[0], cc[1], cc[2], 0.7, 1, 0, 0.05, phase, 0, 1)); }
    for (let i = 0; i < k; i++) geo.tri(top, ring[i], ring[(i + 1) % k]);
  } else if (f.centre.kind === 'stamens' && st > 0.5 && st < 1.7) {          // a tuft of stamens: a card across the flower's mouth, and (close up) one standing in it
    const w = rad * cs, r = picRect(uv.petals, 'stamens'), quad = (o, a1, a2, n) => { const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => geo.vert(add(mad(o, a1, x * w), mul(a2, y * w)), n, lerp(r[0], r[2], x * 0.5 + 0.5), lerp(r[1], r[3], y * 0.5 + 0.5), cenCols[0], cenCols[1], cenCols[2], 1, 1, 0, 0.1, phase, 0, 1)); geo.tri(ids[0], ids[1], ids[2]); geo.tri(ids[0], ids[2], ids[3]); };
    quad(mad(c, D, size * 0.1), S, U, D); if (fine) quad(mad(c, D, w * 0.8), S, D, U);
  }
  {          // the back: sepals under the petals (wrapped round a bud), or rings of pointed bracts behind a disc; they come in one by one with the detail
    const more = clamp((d - 0.22) / 0.55, 0, 1), back = (n, th, len, wide, turn) => { if (n < 3) return; const rect = picRect(uv.petals, 'sepal'), L = rad * len; for (let i = 0; i < n; i++) petal(geo, mad(h.p, D, size * 0.01), D, S, U, turn + i / n * TAU, { r0: rad * 0.06, L, hw: L * wide * 0.5, prof: [th + 0.08], cup: 0, n, rect, cols: backCols, phase }); };
    if (f.bracts) for (let b = 0; b < f.bracts; b++) back(Math.round(lerp(0, Math.min(10, Math.max(7, (f.petals ?? 13) * 0.5)), more)), lerp(0.5, 1.72 + b * 0.25, open), cs * 1.25 + 0.3 - b * 0.1, 0.5, b * 0.4);
    else if (f.sepals) back(Math.round(lerp(0, f.sepals, more)), lerp(0.14, 1.85, open), st < 0.5 ? 0.75 : 0.5, 0.55, 0.3);
  }
}

// The heads one stem end carries. end: { p, d (unit), at(t) and dirAt(t) along the stem (t 0..1), len (the stem's length),
// r (its radius at the end), key }. Returns [{ p, d, size, stage, key }]; `stage` is the bloom's (0 bud, 1 open, 2 over).
export function carry(f, end, stage, R) {
  const c = f.carry, how = c.how || 'single', n = Math.max(1, Math.round(c.n ?? (how === 'single' ? 1 : 12))), heads = [], D = norm(end.d), S = side(D), U = cross(D, S);
  const one = (p, d, k, s, st) => heads.push({ p, d: norm(d), size: f.size * (s ?? 1) * R.range(0.88, 1.1), stage: clamp((st ?? stage) + R.range(-0.3, 0.3), 0, 2), key: (end.key * 31 + k * 7919 + 13) >>> 0 });
  const nodded = (d, nod) => { const az = c.toward ?? R.range(0, TAU),          // (toward: the compass bearing a nodding head turns to, as a sunflower's)
    o = [Math.cos(az), 0, Math.sin(az)]; return nod > 1.2 ? norm(add(mul(d, Math.cos(nod)), mul(add(o, [0, -1.2, 0]), Math.sin(nod)))) : norm(add(mul(d, Math.cos(nod)), mul(o, Math.sin(nod)))); };
  if (how === 'single') one(end.p, nodded(D, c.nod ?? 0.25), 0);
  else if (how === 'spike' || how === 'spray') {          // up a stem, opening from the bottom (a spike); or along a twig, facing out (a spray)
    const share = Math.min(0.95, c.len ?? 0.4), per = how === 'spike' ? (c.per ?? 3) : 2;
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) / n, t = 1 - share + share * u, p = end.at(t), ad = end.dirAt(t), s = side(ad), b = cross(ad, s), az = how === 'spike' ? k * GOLD : (k % per) * Math.PI + R.range(-0.6, 0.6), out = add(mul(s, Math.cos(az)), mul(b, Math.sin(az)));
      const tilt = how === 'spike' ? (c.out ?? 1.1) : 0.9, d = nodded(norm(add(mul(ad, Math.cos(tilt)), mul(out, Math.sin(tilt)))), c.nod ?? 0);
      one(mad(p, out, (end.r || 0.004) + f.size * (how === 'spike' ? 0.25 : 0.4)), d, k, how === 'spike' ? lerp(1, 0.55, u * u) : 1, how === 'spike' ? stage + lerp(0.35, -0.75, u) : stage);
    }
  } else if (how === 'cluster') {          // a flat or domed head of many small flowers, all looking up and out
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.55, flat = c.flat ?? 0.35;
    for (let k = 0; k < n; k++) { const q = Math.sqrt((k + 0.5) / n), az = k * GOLD, o = add(mul(S, Math.cos(az)), mul(U, Math.sin(az))); one(add(mad(end.p, o, rr * q), mul(D, rr * (flat * (1 - q * q) + 0.15))), add(D, mul(o, q * (1 - flat) * 1.2)), k); }
  } else {          // a ball: flowers all over a globe on the stem's end
    const rr = c.radius ?? f.size * Math.sqrt(n) * 0.4, mid = mad(end.p, D, rr);
    for (let k = 0; k < n; k++) { const y = 1 - 2 * (k + 0.5) / n, q = Math.sqrt(1 - y * y), az = k * GOLD, o = norm(add(add(mul(S, Math.cos(az) * q), mul(U, Math.sin(az) * q)), mul(D, y))); one(mad(mid, o, rr), o, k); }
  }
  return heads;
}

// the flower alone on a stalk with two leaves, as a plant recipe
export function asPlant(x, opts = {}) {
  const f = flowerOf(x), many = f.carry.how !== 'single', h = opts.height ?? Math.max(0.12, f.size * (many ? 9 : 5), (f.carry.radius || 0) * 7);
  return { id: 'flower-' + f.name, label: f.label || f.name, family: 'Flowers', height: h * 1.1, wood: { bark: 'fibre', a: '#4f7a34', b: '#8fb058' }, leaf: { a: '#2f5a22', b: '#6a9a3a', c: '#3d5a22' },
    axes: [{ tag: 'stalk', len: h, r0: Math.max(0.0025, f.size * 0.05), r1: Math.max(0.0015, f.size * 0.03), flare: 1, roots: 0, segs: 5, sides: 5, strength: 0.25, wander: 0.05, lean: [0.02, 0.12] }],
    foliage: [{ type: 'leaves', on: 'stalk', n: 4, t: [0.1, 0.55], cells: ['narrow'], size: [h * 0.28, h * 0.4], aspect: 0.3, el: [0.5, 1.0], droop: 0.3 }],
    flowers: { flower: f, on: ['stalk'], share: 1 } };
}

// a flower for another world
export function randomFlower(seed) {
  const R = rnd(seed), pick = (a) => a[Math.floor(R() * a.length)], hue = () => { const h = R() * 360, s = 0.55 + R() * 0.4, l = 0.45 + R() * 0.3, k = (n) => { const q = (n + h / 30) % 12; return l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(q - 3, 9 - q, 1)); }; return unhex([k(0) * 255, k(8) * 255, k(4) * 255]); };
  const shape = pick(['ring', 'ring', 'cup', 'rose', 'bell', 'trumpet']), how = pick(['single', 'single', 'spike', 'cluster', 'spray', 'ball']), tip = hue(), base = R() < 0.5 ? mixHex(tip, '#ffffff', 0.5) : hue();
  return { name: 'other-world-' + seed, shape, size: lerp(0.03, 0.22, R() * R()) * (how === 'single' ? 1.6 : 1), petals: shape === 'ring' ? 8 + Math.floor(R() * 26) : 3 + Math.floor(R() * 6), rings: shape === 'ring' ? 1 + Math.floor(R() * 3) : undefined, petal: pick(['ray', 'round', 'notch', 'point']), wide: shape === 'ring' ? 0.15 + R() * 0.3 : undefined,
    centre: shape === 'ring' ? { kind: 'disc', size: 0.2 + R() * 0.3, high: R() * 1.2 } : undefined, sepals: 3 + Math.floor(R() * 4), bracts: shape === 'ring' && R() < 0.5 ? 2 : 0,
    colours: { tip, base, streak: hue(), centre: hue(), centre2: hue(), back: mixHex('#4f7a34', hue(), R() * 0.5) }, carry: { how, n: how === 'single' ? 1 : 6 + Math.floor(R() * 30), len: 0.25 + R() * 0.4, nod: shape === 'bell' ? 2.4 : R() * 1.2 } };
}

// THE NAMED FLOWERS. Sizes in metres; colours from the reference photographs' notes (reference/flora/<id>/NOTES.md, kept outside the repository).
export const FLOWERS = {
  daisy: { label: 'Oxeye daisy', shape: 'ring', size: 0.05, petals: 27, wide: 0.24, centre: { kind: 'disc', size: 0.34, high: 0.4 }, bracts: 2, colours: { tip: '#f4f4f0', base: '#e6e4dc', centre: '#b8890e', centre2: '#e8c63a' } },
  sunflower: { label: 'Sunflower', shape: 'ring', size: 0.3, petals: 30, rings: 2, petal: 'point', wide: 0.3, centre: { kind: 'disc', size: 0.46, high: 0.18 }, bracts: 3, colours: { tip: '#e6d101', base: '#e8b002', centre: '#6c3605', centre2: '#d17e02', back: '#4d7430' }, carry: { how: 'single', nod: 1.25, toward: 0.97 } },
  balsamroot: { label: 'Arrowleaf balsamroot', shape: 'ring', size: 0.1, petals: 17, petal: 'point', wide: 0.34, centre: { kind: 'disc', size: 0.3, high: 0.5 }, bracts: 2, colours: { tip: '#f1c005', base: '#d0a201', centre: '#513703', centre2: '#9b5c02', back: '#7f8f5c' }, carry: { how: 'single', nod: 0.5 } },
  marigold: { label: 'Marigold', shape: 'ring', size: 0.07, petals: 14, petal: 'notch', layers: [{ n: 13, rings: 1, pic: 'notch', prof: [1.45, 1.72], wide: 0.62, cup: 0 }, { n: 11, rings: 1, pic: 'notch', prof: [1.05, 1.35], len: 0.85, wide: 0.62, cup: 0, turn: 0.4 }, { n: 9, rings: 1, pic: 'notch', prof: [0.7, 0.95], len: 0.7, wide: 0.6, cup: 0, turn: 0.9 }, { n: 6, rings: 1, pic: 'notch', prof: [0.3, 0.5], len: 0.55, wide: 0.6, cup: 0, turn: 1.7 }], centre: { kind: 'disc', size: 0.16, high: 0.9 }, sepals: 0, bracts: 1, colours: { tip: '#e68201', base: '#e75b02', streak: '#b8380a', centre: '#d56904', centre2: '#f0a020', back: '#4c7030' }, carry: { how: 'single', nod: 0.3 } },
  thistle: { label: 'Thistle', shape: 'ring', size: 0.045, petals: 26, rings: 2, wide: 0.1, layers: [{ n: 26, rings: 2, pic: 'ray', prof: [0.2, 0.55], wide: 0.1, cup: 0 }], centre: { kind: 'none' }, bracts: 3, colours: { tip: '#dda2ed', base: '#dd43c5', back: '#839039' }, carry: { how: 'single', nod: 0.15 } },
  rose: { label: 'Garden rose', shape: 'rose', size: 0.09, petals: 8, rings: 5, colours: { tip: '#ed0256', base: '#b8083c', streak: '#7a0428', centre2: '#e8c63a' }, centre: { kind: 'none' } },
  wildRose: { label: 'Wild rose', shape: 'cup', size: 0.055, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [1.0, 1.45], wide: 1.05, cup: 0.2 }], centre: { kind: 'stamens', size: 0.36 }, colours: { tip: '#d78ac4', base: '#fdc0f0', streak: '#bb6baa', centre: '#b89428', centre2: '#dbba4b' } },
  cherry: { label: 'Cherry blossom', shape: 'cup', size: 0.035, petals: 5, petal: 'notch', layers: [{ n: 5, rings: 1, pic: 'notch', prof: [0.9, 1.35], wide: 1, cup: 0.25 }], centre: { kind: 'stamens', size: 0.4 }, colours: { tip: '#f6f5f7', base: '#f2e4ea', streak: '#e0a8bc', centre: '#736b36', centre2: '#d5b268' }, carry: { how: 'spray', n: 7, len: 0.7 } },
  apple: { label: 'Apple blossom', shape: 'cup', size: 0.04, petals: 5, petal: 'round', centre: { kind: 'stamens', size: 0.38 }, colours: { tip: '#f4f1ee', base: '#f0d6d8', streak: '#c98a96', centre: '#a8963c', centre2: '#c9b44a' }, carry: { how: 'cluster', n: 5, flat: 0.5 } },
  magnolia: { label: 'Magnolia', shape: 'cup', size: 0.15, petals: 9, petal: 'point', layers: [{ n: 6, rings: 1, pic: 'point', prof: [0.75, 1.25], wide: 0.62, cup: 0.35 }, { n: 3, rings: 1, pic: 'point', prof: [0.35, 0.7], len: 0.8, wide: 0.6, cup: 0.4, turn: 0.5 }], centre: { kind: 'disc', size: 0.14, high: 1.6 }, sepals: 3, colours: { tip: '#ead6da', base: '#b0607a', streak: '#926f6f', centre: '#7e0325', centre2: '#c8a878' } },
  marshMarigold: { label: 'Marsh marigold', shape: 'cup', size: 0.04, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [0.95, 1.4], wide: 0.95, cup: 0.25 }], centre: { kind: 'stamens', size: 0.42 }, sepals: 0, colours: { tip: '#daba01', base: '#e6ba01', streak: '#c89a02', centre: '#b88402', centre2: '#d79d02' } },
  violet: { label: 'Violet', shape: 'cup', size: 0.022, petals: 5, petal: 'round', layers: [{ n: 5, rings: 1, pic: 'round', prof: [1.2, 1.5], wide: 0.8, cup: 0.15 }], centre: { kind: 'stamens', size: 0.22 }, colours: { tip: '#5b2c86', base: '#b494f4', streak: '#3a1c6a', centre: '#b8b060', centre2: '#d7d384' }, carry: { how: 'single', nod: 1.1 } },
  columbine: { label: 'Columbine', shape: 'cup', size: 0.08, petal: 'point', layers: [{ n: 5, rings: 1, pic: 'point', prof: [1.25, 1.6], wide: 0.42, cup: 0.15 }], extra: [{ shape: 'cup', petals: 5, petal: 'round', size: 0.04, colours: { tip: '#9e9ed4', base: '#9194c2', streak: '#6a6cb0', centre: '#a8963c', centre2: '#c2af56' } }], centre: { kind: 'stamens', size: 0.2 }, sepals: 0, colours: { tip: '#6f8fd8', base: '#a9b8ea', streak: '#4a64b8', centre: '#d8b020', centre2: '#f2d860' }, carry: { how: 'single', nod: 0.9 } },
  lupine: { label: 'Lupine', shape: 'cup', size: 0.018, petals: 3, petal: 'round', layers: [{ n: 3, rings: 1, pic: 'round', prof: [0.5, 0.95], wide: 0.95, cup: 0.4 }], centre: { kind: 'none' }, sepals: 2, colours: { tip: '#967cce', base: '#e3e3e2', streak: '#6a50b0', back: '#5a7a4a' }, carry: { how: 'spike', n: 30, len: 0.45, out: 1.0 } },
  paintbrush: { label: 'Indian paintbrush', shape: 'cup', size: 0.032, petals: 4, petal: 'point', layers: [{ n: 4, rings: 1, pic: 'point', prof: [0.35, 0.7], wide: 0.45, cup: 0.2 }], centre: { kind: 'none' }, sepals: 2, colours: { tip: '#d8362e', base: '#c46532', streak: '#f0a020', back: '#5a7038' }, carry: { how: 'spike', n: 12, len: 0.28, out: 0.55 } },
  yarrow: { label: 'Yarrow', shape: 'ring', size: 0.007, petals: 5, petal: 'round', wide: 0.9, centre: { kind: 'disc', size: 0.4, high: 0.5 }, sepals: 0, colours: { tip: '#e9e9e4', base: '#e1e1df', centre: '#a89872', centre2: '#c7b595' }, carry: { how: 'cluster', n: 46, flat: 0.25, radius: 0.06 } },
  yucca: { label: 'Yucca', shape: 'bell', size: 0.04, deep: 1.1, petals: 6, colours: { tip: '#d2dab1', base: '#aab488', streak: '#8a9468', back: '#8a9a5a' }, carry: { how: 'spike', n: 26, len: 0.55, out: 1.2, nod: 1.9 } },
  snowdrop: { label: 'Snowdrop', shape: 'bell', size: 0.014, deep: 1.5, petals: 3, sepals: 0, layers: [{ n: 3, rings: 1, pic: 'point', prof: [0.5, 0.18, 0.4], wide: 0.75, cup: 0, joined: true }], colours: { tip: '#fbfbf8', base: '#f3fbfe', streak: '#4d7004', back: '#5c8a3c' }, carry: { how: 'single', nod: 2.5 } },
  bluebell: { label: 'Bluebell', shape: 'bell', size: 0.012, deep: 1.5, petals: 6, colours: { tip: '#5c6fd0', base: '#8a98e0', streak: '#3a4aa8' }, carry: { how: 'spike', n: 9, len: 0.35, out: 1.3, nod: 2.2 } },
  lily: { label: 'Lily', shape: 'trumpet', size: 0.11, deep: 1.1, petals: 6, colours: { tip: '#fbf8ec', base: '#e8e4b8', streak: '#c8b450' }, centre: { kind: 'stamens', size: 0.3 }, carry: { how: 'single', nod: 1.2 } },
  poppy: { label: 'Poppy', shape: 'cup', size: 0.07, petals: 4, petal: 'round', centre: { kind: 'disc', size: 0.2, high: 1.0 }, sepals: 0, colours: { tip: '#e8321a', base: '#2a1210', streak: '#b81c0c', centre: '#5a6a30', centre2: '#c8c060' } },
  allium: { label: 'Allium', shape: 'cup', size: 0.012, petals: 6, petal: 'point', centre: { kind: 'none' }, sepals: 0, colours: { tip: '#a060c8', base: '#c8a0e0', streak: '#7a3aa8' }, carry: { how: 'ball', n: 60, radius: 0.04 } },
};
