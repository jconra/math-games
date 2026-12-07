// THE VARIETIES: each plant as plain data, read by the grower (grow.js). Lengths are metres on the full-grown plant;
// angles are radians (`el`: how far a limb points above level). A recipe has
//   axes     the stem or trunk and what grows off it, each rule with a `tag`; a rule `on` another grows on every axis
//            of that tag (n of them, between t[0] and t[1] along it, turned round it by the golden angle unless `arrange`
//            says rings ('whorl' with `per`), pairs ('opposite') or 'random')
//   foliage  what the axes carry: 'clumps' of leaf cards (at axis ends, over the crown as a `shell`, up a `column`),
//            'heart' (the shaded middle), 'tiers' (a conifer's rings of sprays), 'frond', 'leaves', 'fans' (rings of
//            branchlets), 'cross' (crossed cards: a grass tuft), 'face' (a flower head), 'armour' (old leaf bases)
//   crown    the leafy part as a rough ball (middle and three half-sizes): its light is worked out from this
//   wood     the bark picture and its two colours;  leaf: the leaf's two colours (darker, lighter) and a third
//            (twigs, or petals, or seed heads)
// The spruce, Scots pine, oak, beech, Lombardy poplar, birch, hazel bush and bracken are The Golden Line's trees (MIT,
// see ../NOTICE) carried into this format: their limbs, clumps, crowns and colours, number for number.

// a colour given as light (0..1, linear) -> the bytes the screen shows; k brightens (The Golden Line's colours are for a
// much stronger sun than these plants are lit by)
const L = (r, g, b, k = 2.3) => [r, g, b].map((v) => Math.round(255 * Math.pow(Math.min(1, v * k), 1 / 2.2)));
const mixL = (p, q, t, k) => L(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, k);
const TWIG = L(0.075, 0.05, 0.03, 2.2);

const oakLike = (o) => ({
  crown: { c: [0, o.cy, 0], r: o.r },
  wood: { bark: 'oak', a: L(...o.bark, 1.6), b: L(...o.bark, 3.0) },
  leaf: { a: o.a, b: o.b, c: TWIG, autumn: o.autumn },
  axes: [
    { tag: 'trunk', len: o.fork, r0: o.t0, r1: o.t1, flare: 1.55, segs: 4, strength: 0.4, wander: 0.05, lean: [0, 0.12], young: 0.5 },
    { tag: 'limb', on: 'trunk', n: o.limbs, place: 'random', t: [0.78, 1], el: o.el, len: o.len, r0: 0.2, r1: 0.07, segs: 4, strength: 0.16, wander: 0.2, level: 1 },
    { tag: 'sub', on: 'limb', n: 3, even: true, t: [0.3, 1.02], spread: 0.8, lift: 0.35, len: [1.4, 2.4], rOf: 0.66, r1: 0.025, segs: 3, strength: 0.18, wander: 0.22, level: 2 },
    { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0, 0.2], len: o.leader, r0: 0.25, r1: 0.05, segs: 5, strength: 0.25, wander: 0.14, level: 1, keep: true, at: 0 },
  ],
  foliage: [
    { type: 'clumps', on: [{ tag: 'limb', t: 1 }, { tag: 'sub', t: 1 }, { tag: 'leader', t: 1 }, { tag: 'leader', t: 0.6, jitter: 1.5, up: 0.4 }], shell: { n: o.fill, reach: [0.66, 0.86] }, inside: 0.86, apart: 1.0,
      r: [1.08 * o.rk, 1.6 * o.rk], count: 14, byRadius: 1.25, size: o.size, cells: o.cells },
    { type: 'heart', n: 9, cell: 'dense' },
  ],
});

export const RECIPES = [
  // ---------------------------------------------------------------- broadleaf trees
  { id: 'oak', label: 'English oak', family: 'Broadleaf trees', height: 12.6, from: 'The Golden Line',
    ...oakLike({ cy: 7.3, r: [6.1, 4.9, 5.9], fork: 2.5, t0: 0.45, t1: 0.34, limbs: 7, el: [0.14, 0.95], len: [3.6, 5.4], leader: 5.2, fill: 19, rk: 1.03, size: 1.16, cells: ['oak', 'oak', 'oak2'],
      bark: [0.105, 0.088, 0.066], a: mixL([0.028, 0.05, 0.008], [0.052, 0.067, 0.008], 0.3), b: mixL([0.092, 0.128, 0.018], [0.165, 0.172, 0.022], 0.3), autumn: { a: L(0.14, 0.055, 0.007), b: L(0.37, 0.16, 0.018) } }) },
  { id: 'beech', label: 'Beech', family: 'Broadleaf trees', height: 14.6, from: 'The Golden Line',
    ...oakLike({ cy: 8.3, r: [4.6, 6.1, 4.6], fork: 2.9, t0: 0.37, t1: 0.3, limbs: 6, el: [0.45, 1.15], len: [3.0, 4.6], leader: 7.6, fill: 23, rk: 0.95, size: 1.06, cells: ['beech', 'beech', 'oak2'],
      bark: [0.1, 0.08, 0.058], a: mixL([0.02, 0.046, 0.01], [0.044, 0.07, 0.01], 0.3), b: mixL([0.068, 0.116, 0.02], [0.135, 0.178, 0.025], 0.3), autumn: { a: L(0.22, 0.115, 0.009), b: L(0.52, 0.28, 0.02) } }) },
  { id: 'poplar', label: 'Lombardy poplar', family: 'Broadleaf trees', height: 19.5, from: 'The Golden Line',
    // a dense flame, widest a third of the way up, drawn to a soft point
    crown: { c: [0, 10.53, 0], r: [1.75, 9.36, 1.75], outer: 0.8 },
    wood: { bark: 'oak', a: L(0.15, 0.12, 0.085, 1.5), b: L(0.15, 0.12, 0.085, 2.8) },
    leaf: { a: mixL([0.033, 0.057, 0.012], [0.062, 0.074, 0.01], 0.3), b: mixL([0.105, 0.14, 0.025], [0.185, 0.185, 0.025], 0.3), c: TWIG, autumn: { a: L(0.26, 0.17, 0.009), b: L(0.56, 0.38, 0.02) } },
    axes: [
      { tag: 'trunk', len: 17.7, r0: 0.33, r1: 0.04, flare: 1.45, segs: 7, strength: 0.4, wander: 0.02 },
      { tag: 'inner', on: 'trunk', n: 18, place: 'random', arrange: 'random', t: [0.1, 0.78], lean: 0.36, len: [2.2, 4.2], r0: 0.085, r1: 0.018, segs: 3, strength: 0.3, wander: 0.07, level: 2 },
    ],
    foliage: [
      { type: 'clumps', column: { n: 74, y: [1.7, 18.8], profile: 'flame', pf: [0.043, 0.952], radius: 1.72, reach: [0.3, 0.7], rBy: [0.5, 0.36, 0.78] }, count: 8, size: 0.7, aspect: 1.45, upright: true, flat: 1.5, cells: ['poplar', 'poplar', 'beech'] },
      { type: 'clumps', on: [{ tag: 'trunk', t: 1, up: 1.45 }], r: 0.4, count: 8, size: 0.55, aspect: 1.7, upright: true, flat: 2.2, cells: ['poplar'] },
    ] },
  { id: 'birch', label: 'Silver birch', family: 'Broadleaf trees', height: 14.2, from: 'The Golden Line',
    // a birch rarely stands straight: the stem leans, kinks and thins quickly, and often has a lesser fellow
    crown: { c: [0, 9.4, 0], r: [3.35, 4.9, 3.35] },
    wood: { bark: 'birch', a: L(0.25, 0.23, 0.19, 2.6), b: L(0.075, 0.062, 0.048, 1.4) },
    leaf: { a: L(0.07, 0.092, 0.012, 2.2), b: L(0.195, 0.215, 0.03, 2.2), c: L(0.075, 0.05, 0.036, 2.2), autumn: { a: L(0.31, 0.185, 0.006, 2.4), b: L(0.69, 0.45, 0.015, 1.4) } },
    axes: [
      { tag: 'trunk', len: 12.6, r0: 0.19, r1: 0.018, flare: 1.45, segs: 9, strength: 0.13, wander: 0.17, lean: 0.34 },
      { tag: 'second', oppose: 'trunk', len: 8.8, r0: 0.12, r1: 0.018, segs: 6, strength: 0.2, wander: 0.14, lean: 0.34, level: 1, keep: true, at: 0.35 },
      { tag: 'limb', on: 'trunk', n: 20, t: [0.4, 0.96], el: [0.4, 0.95], len: [2.2, 3.5], lenRamp: [1, 0.483], r0: 0.06, r1: 0.012, segs: 4, pull: 'down', strength: 0.17, wander: 0.2, level: 2, wood: { a: L(0.075, 0.05, 0.036, 1.6), b: L(0.075, 0.05, 0.036, 2.6) } },
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'limb', t: 1, up: -0.35, r: [0.7, 0.98], count: 10 }, { tag: 'limb', t: 0.55, jitter: 0.4, up: -0.2, r: [0.55, 0.8], count: 6, prob: 0.75 },
        { tag: 'trunk', t: 1, up: 0.55, r: 0.85, count: 12 }, { tag: 'trunk', t: 0.89, jitter: 0.4, up: 0.1, r: 0.75, count: 9 }, { tag: 'second', t: 1, up: 0.2, r: 0.8, count: 11 }, { tag: 'second', t: 0.67, jitter: 0.5, up: 0.1, r: 0.7, count: 8 },
        { tag: 'trunk', n: 9, even: true, t: [0.48, 0.98], ring: [0.25, 0.75], up: [-0.3, 0.2], r: [0.55, 0.82], count: 7 }],     // leaf sprays hang round the upper stem, so it is only glimpsed through the crown
        r: [0.6, 0.9], count: 8, size: 0.82, aspect: 1.45, flat: 1.15, hang: true, cells: ['birch', 'birch', 'birch', 'bush2'] },
    ] },
  { id: 'aspen', label: 'Quaking aspen', family: 'Broadleaf trees', height: 13.5,
    // a slender straight pale trunk with dark eyes, a small high crown of round leaves that tremble
    crown: { c: [0, 9.6, 0], r: [2.5, 4.3, 2.5] },
    wood: { bark: 'birch', a: '#d6d6c2', b: '#1d1b18' },
    leaf: { a: '#48732a', b: '#8fb03e', c: '#5a4a34', autumn: { a: '#c9931a', b: '#f6d436' }, through: 0.6 },
    wind: { flutter: 2.2 },
    axes: [
      { tag: 'trunk', len: 12.8, r0: 0.15, r1: 0.022, flare: 1.3, segs: 9, strength: 0.3, wander: 0.035, lean: [0, 0.06] },
      { tag: 'limb', on: 'trunk', n: 22, t: [0.42, 0.97], young: 0.5, el: [0.45, 0.95], len: [1.7, 2.7], lenRamp: [1, 0.4, 1.3], r0: 0.045, r1: 0.01, segs: 4, strength: 0.14, wander: 0.2, level: 1 },
      { tag: 'sub', on: 'limb', n: 2, even: true, t: [0.4, 1.0], spread: 0.8, lift: 0.3, len: [0.6, 1.1], rOf: 0.6, r1: 0.006, segs: 3, strength: 0.14, wander: 0.2, level: 2 },
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'limb', t: 1 }, { tag: 'limb', t: 0.6, jitter: 0.3, prob: 0.7 }, { tag: 'sub', t: 1 }, { tag: 'trunk', t: 1, up: 0.3 }, { tag: 'trunk', t: 0.93, jitter: 0.4 }], shell: { n: 16, reach: [0.6, 0.85] }, inside: 0.9, apart: 0.55,
        r: [0.55, 0.85], count: 10, size: 0.74, flat: 1.1, cells: ['round', 'round', 'poplar'] },
    ] },
  { id: 'hazel', label: 'Hazel bush', family: 'Shrubs', height: 2.9, from: 'The Golden Line',
    crown: { c: [0, 1.13, 0], r: [1.65, 1.67, 1.65] },
    wood: { bark: 'oak', a: L(0.09, 0.065, 0.04, 1.6), b: L(0.09, 0.065, 0.04, 2.8) },
    leaf: { a: mixL([0.022, 0.039, 0.008], [0.046, 0.057, 0.008], 0.3), b: mixL([0.082, 0.11, 0.02], [0.14, 0.145, 0.022], 0.3), c: TWIG },
    axes: [{ tag: 'stem', n: 6, ring: 0.2, out: 0.55, len: [1.5, 2.3], r0: 0.06, r1: 0.012, segs: 3, strength: 0.1, wander: 0.22, level: 1, keep: true, at: 0 }],
    foliage: [{ type: 'clumps', shell: { n: 17, top: 0.9, span: 1.15, reach: [0.62, 0.86] }, r: [0.5, 0.78], count: 13, size: 0.64, flat: 0.85, cells: ['bush', 'bush', 'bush2'] }] },
  // ---------------------------------------------------------------- conifers
  { id: 'spruce', label: 'Norway spruce', family: 'Conifers', height: 16.7, from: 'The Golden Line',
    crown: { c: [0, 8.25, 0], r: [3.25, 8.25, 3.25] },
    wood: { bark: 'plates', a: L(0.12, 0.085, 0.062, 1.2), b: L(0.12, 0.085, 0.062, 3) },
    leaf: { a: mixL([0.011, 0.026, 0.017], [0.016, 0.032, 0.015], 0.3), b: mixL([0.034, 0.061, 0.031], [0.052, 0.076, 0.029], 0.3), c: TWIG },
    axes: [{ tag: 'trunk', len: 16.1, r0: 0.32, r1: 0.025, flare: 1.35, segs: 7, strength: 0.4, wander: 0.012 }],
    foliage: [{ type: 'tiers', y0: 1.25, top: 16.5, reach: 3.25, per: 5, step: [0.4, 0.56], cells: ['spruce', 'spruce2'], coreCell: 'spruceTop', cores: [[13.4, 16.75, 1.75, 3, 1], [1.65, 14.7, 3.74, 3, 0.45]] }] },
  { id: 'scotsPine', label: 'Scots pine', family: 'Conifers', height: 16.5, from: 'The Golden Line',
    // a grey plated butt, warm orange flaking bark above, a high open crown of needle brushes
    crown: { c: [0, 13.1, 0], r: [4.1, 5.0, 4.1], outer: 0.42 },
    wood: { bark: 'plates', a: L(0.11, 0.082, 0.064, 1.3), b: L(0.11, 0.082, 0.064, 3), a2: L(0.41, 0.147, 0.04, 1.3), b2: L(0.41, 0.147, 0.04, 2.6), blend: [3.6, 9.1] },
    leaf: { a: mixL([0.019, 0.038, 0.029], [0.027, 0.047, 0.025], 0.3), b: mixL([0.056, 0.083, 0.046], [0.081, 0.102, 0.041], 0.3), c: TWIG },
    axes: [
      { tag: 'trunk', len: 15.3, r0: 0.31, r1: 0.07, flare: 1.4, segs: 8, strength: 0.22, wander: 0.045, lean: [0, 0.07] },
      { tag: 'stub', on: 'trunk', n: 5, place: 'random', arrange: 'random', t: [0.3, 0.53], el: [-0.15, 0.25], len: [0.35, 1.1], r0: 0.045, r1: 0.012, segs: 2, strength: 0.02, wander: 0.25, level: 2, at: 0.6 },
      { tag: 'limb', on: 'trunk', n: 10, t: [0.562, 0.94], young: 0.45, el: [-0.02, 0.5], elRamp: [0, 0.35], len: [2.4, 4.1], lenRamp: [1, 0.45, 2], r0: 0.11, r1: 0.03, segs: 4, strength: 0.13, wander: 0.26, level: 1 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, up: 0.22, byS: true, sizeBy: true }, { tag: 'limb', t: 0.6, jitter: 0.5, up: 0.42, s: 0.78, prob: 0.75, byS: true, sizeBy: true },
      { tag: 'trunk', t: 1, up: 0.55, s: 1.08, byS: true, sizeBy: true }, { tag: 'trunk', t: 1, jitter: 1.1, up: -0.35, s: 0.85, byS: true, sizeBy: true }, { tag: 'trunk', t: 1, jitter: 1.2, up: -0.8, s: 0.8, byS: true, sizeBy: true }],
      r: [1.0, 1.38], count: 22, size: 1.02, flat: 0.46, upBias: 0.85, cells: ['pine', 'pine2'] }] },
  { id: 'ponderosa', label: 'Ponderosa pine', family: 'Conifers', height: 24,
    // tall and straight, big orange plates of bark with black cracks, the lower trunk bare with a few dead stubs, an open
    // crown of long-needled brushes on upturned branch ends
    crown: { c: [0, 16.2, 0], r: [5.6, 8.6, 5.6], outer: 0.45 },
    wood: { bark: 'plates', a: '#2b1c14', b: '#b9703c' },
    leaf: { a: '#27432a', b: '#69883f', c: '#3a3020' },
    axes: [
      { tag: 'trunk', len: 23, r0: 0.44, r1: 0.06, flare: 1.35, segs: 10, strength: 0.4, wander: 0.02, lean: [0, 0.03] },
      { tag: 'stub', on: 'trunk', n: 7, place: 'random', arrange: 'random', t: [0.2, 0.36], el: [-0.2, 0.2], len: [0.4, 1.3], r0: 0.05, r1: 0.012, segs: 2, strength: 0.0, wander: 0.2, level: 2, at: 0.6, wood: { bark: 'fibre', a: '#3a332c', b: '#6e665c' } },
      { tag: 'limb', on: 'trunk', n: 20, t: [0.42, 0.985], young: 0.4, el: [-0.3, 0.1], elRamp: [0, 0.9, 1.5], len: [4.6, 6.4], lenProfile: [0.8, 1, 0.98, 0.86, 0.7, 0.5, 0.3, 0.14], r0: 0.12, r1: 0.03, segs: 5, strength: 0.17, wander: 0.2, level: 1, wood: { a: '#33241b', b: '#7d5236' } },
      { tag: 'sub', on: 'limb', n: 2, even: true, t: [0.35, 1.0], spread: 0.75, lift: 0.45, len: [1.0, 1.9], rOf: 0.6, r1: 0.02, segs: 3, strength: 0.25, wander: 0.2, level: 2, wood: { a: '#33241b', b: '#7d5236' } },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, up: 0.25 }, { tag: 'limb', t: 0.7, jitter: 0.3, up: 0.3, s: 0.85, prob: 0.8 }, { tag: 'sub', t: 1, up: 0.2, s: 0.85 }, { tag: 'trunk', t: 1, up: 0.5 }, { tag: 'trunk', t: 0.97, jitter: 0.8, up: -0.2, s: 0.85 }],
      apart: 0.7, r: [0.95, 1.3], count: 12, size: 1.4, flat: 0.42, upBias: 0.9, cells: ['ponderosa', 'ponderosa', 'pine2'] }] },
  { id: 'juniper', label: 'Rocky Mountain juniper', family: 'Conifers', height: 4.6,
    // a dense ragged egg of cord-like scale leaves down nearly to the ground, shreddy red-brown bark glimpsed at the foot
    crown: { c: [0, 2.45, 0], r: [1.5, 2.35, 1.5], outer: 0.75 },
    wood: { bark: 'fibre', a: '#3b2a20', b: '#8a6248' },
    leaf: { a: '#2b4636', b: '#6f8d68', c: '#7f93b4' },
    light: { lump: 0.12 },
    axes: [
      { tag: 'trunk', len: 3.6, r0: 0.16, r1: 0.03, flare: 1.5, segs: 6, strength: 0.3, wander: 0.07, lean: [0, 0.08] },
      { tag: 'limb', on: 'trunk', n: 16, t: [0.08, 0.9], el: [0.5, 1.0], len: [0.8, 1.5], lenRamp: [1, 0.5], r0: 0.045, r1: 0.01, segs: 3, strength: 0.25, wander: 0.2, level: 2 },
    ],
    foliage: [
      { type: 'clumps', column: { n: 64, y: [0.35, 4.3], profile: 'egg', radius: 1.42, reach: [0.55, 0.92], rBy: [0.42, 0.3, 0.62], lumps: 0.16 }, count: 9, size: 0.66, aspect: 1.2, upright: true, flat: 1.25, cells: ['scale'] },
      { type: 'clumps', on: [{ tag: 'trunk', t: 1, up: 0.5 }], r: 0.3, count: 6, size: 0.5, aspect: 1.5, upright: true, flat: 1.8, cells: ['scale'] },
      { type: 'heart', n: 8, cell: 'scale', w: 0.9, h: 0.8, ao: 0.5 },
    ] },
  // ---------------------------------------------------------------- palms, ferns and cycads
  { id: 'cycad', label: 'Sago cycad', family: 'Palms, ferns and cycads', height: 1.9, seedling: 0.3,
    // a stout barrel armoured with a spiral of old leaf bases, a rosette of stiff comb-like fronds, the young ones upright
    wood: { bark: 'scales', a: '#2a1e15', b: '#6f553a', scaleA: '#2c2017', scaleB: '#7a5c3c', cut: '#8f7850', scaleBark: 'fibre' },
    leaf: { a: '#17401b', b: '#3f7a2a', c: '#3a2a1c', gloss: 0.5 },
    light: { lump: 0.22, mix: 0.4, dark: 0.75 },
    wind: { sway: 0.5, flutter: 0.5 },
    axes: [
      { tag: 'trunk', len: 0.8, youngLen: 0.12, r0: 0.18, r1: 0.15, bulge: 0.3, segs: 5, sides: 12, strength: 0.4, wander: 0.015, lean: [0, 0.05], cap: 0.5 },
      { tag: 'frond', on: 'trunk', n: 34, min: 5, t: [0.9, 1], surface: 0.85, el: [-0.05, 0.12], elRamp: [-0.1, 1.25, 1.7], len: [1.05, 1.3], lenRamp: [1, 0.8, 2], tube: false, segs: 9, strength: 0.0, sag: [0.05, 0.085], wander: 0.012, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'cycad', width: [0.38, 0.44], fold: 0.3, roll: 0.12 },
      { type: 'armour', on: 'trunk', n: 170, t: [0.02, 1.0], w: [0.075, 0.092], h: [0.06, 0.075], lift: [0.026, 0.036], tilt: [0.55, 0.15], topGrow: 0.6, topLift: 0.1 },
    ] },
  { id: 'groundFern', label: 'Lady fern', family: 'Palms, ferns and cycads', height: 0.95, seedling: 0.2,
    leaf: { a: '#2f6a22', b: '#86b83a', c: '#4a3a22', through: 0.7 },
    wood: { bark: 'fibre', a: '#3a2a1c', b: '#5a4630' },
    light: { lump: 0.25, mix: 0.45, dark: 0.8 },
    axes: [
      { tag: 'crown', len: 0.06, r0: 0.04, r1: 0.03, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'frond', on: 'crown', n: 18, min: 5, t: 1, el: [0.0, 0.2], elRamp: [0.25, 1.25], len: [0.8, 1.1], lenRamp: [1, 0.7, 2], tube: false, segs: 8, strength: 0, sag: [0.08, 0.13], wander: 0.03, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [{ type: 'frond', on: 'frond', cell: 'fern', width: [0.3, 0.36], fold: 0.22, roll: 0.3 }] },
  { id: 'treeFern', label: 'Tree fern', family: 'Palms, ferns and cycads', height: 4.6, seedling: 0.22,
    // a dark fibrous trunk rough with old stalk stubs, a wide umbrella of big lacy fronds, a skirt of dead brown ones
    wood: { bark: 'fibre', a: '#1e1611', b: '#5a4330', scaleA: '#241a13', scaleB: '#5e4631', cut: '#7a6044', scaleBark: 'fibre' },
    leaf: { a: '#2a6422', b: '#7fb43c', c: '#4a3a22', through: 0.7 },
    light: { lump: 0.2, mix: 0.45, dark: 0.8 },
    axes: [
      { tag: 'trunk', len: 3.2, youngLen: 0.08, r0: 0.2, r1: 0.15, flare: 1.25, segs: 6, sides: 10, strength: 0.3, wander: 0.03, lean: [0.02, 0.1], cap: 0.4 },
      { tag: 'frond', on: 'trunk', n: 22, min: 5, t: [0.96, 1], surface: 0.7, el: [0.0, 0.15], elRamp: [0.05, 1.25, 1.4], len: [2.5, 3.2], lenRamp: [1, 0.72, 2], tube: false, segs: 10, strength: 0, sag: [0.07, 0.11], wander: 0.02, level: 1, at: 0, full: 0.7 },
      { tag: 'dead', on: 'trunk', n: 7, t: [0.9, 0.97], el: [-0.9, -0.5], len: [1.1, 1.7], tube: false, segs: 6, strength: 0, sag: [0.1, 0.16], wander: 0.05, level: 1, at: 0.6 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'fern', width: [0.95, 1.15], fold: 0.2, roll: 0.25 },
      { type: 'frond', on: 'dead', cell: 'fern', width: [0.4, 0.55], fold: 0.5, roll: 0.5, leaf: { a: '#4a3320', b: '#8a6a3c', c: '#4a3a22' } },
      { type: 'armour', on: 'trunk', n: 70, t: [0.3, 1.0], w: [0.06, 0.08], h: [0.1, 0.16], lift: [0.03, 0.05], tilt: [0.2, 0.1], topGrow: 0.5, topLift: 0.4 },
    ] },
  { id: 'horsetail', label: 'Giant horsetail', family: 'Palms, ferns and cycads', height: 3.4, seedling: 0.12,
    // a clump of green jointed stems, a ring of thin branchlets at every joint, a spore cone on the tallest
    wood: { bark: 'stem', a: '#5c8a3a', b: '#2a2218' },
    leaf: { a: '#3f7a2c', b: '#8fbf4a', c: '#b89a5c' },
    light: { lump: 0.2, mix: 0.4, dark: 0.7 },
    wind: { sway: 1.6 },
    axes: [{ tag: 'stem', n: 9, ring: [0.3, 0.5], out: [0.02, 0.12], len: [2.0, 3.3], r0: [0.022, 0.03], r1: 0.008, segs: 7, sides: 6, strength: 0.25, wander: 0.03, joints: 20, keep: true, at: 0, full: 0.8 }],
    foliage: [
      { type: 'fans', on: 'stem', n: 19, t: [0.14, 0.97], radius: [0.4, 0.1], pow: 0.9, rise: 0.95, cell: 'whorl' },
      { type: 'cross', on: 'stem', t: 1, along: true, n: 2, cells: ['cone'], sub: [0.52, 0, 0.96, 1], w: 0.075, h: 0.2, lean: 0, root: 0, sink: 0.1, upNormals: 0.2, at: 0.75, leaf: { a: '#6b5a34', b: '#b89a5c', c: '#b89a5c' } },
    ] },
  { id: 'palm', label: 'Coconut palm', family: 'Palms, ferns and cycads', height: 9.5, seedling: 0.2,
    // a slender grey ringed trunk that leans and curves up, a swollen foot, a crown of long arching feather fronds
    wood: { bark: 'rings', a: '#8d7f6a', b: '#4a3f33', scaleA: '#4a3a28', scaleB: '#8a6d48', cut: '#a58a60', scaleBark: 'fibre' },
    leaf: { a: '#2a5a20', b: '#7fae35', c: '#4a3a22', gloss: 0.4, through: 0.5 },
    light: { lump: 0.25, mix: 0.4, dark: 0.7 },
    wind: { sway: 1.3 },
    axes: [
      { tag: 'trunk', len: 7.4, youngLen: 0.1, r0: 0.17, r1: 0.12, flare: 1.7, segs: 9, sides: 9, strength: 0.14, wander: 0.02, lean: [0.22, 0.4], cap: 0.6 },
      { tag: 'frond', on: 'trunk', n: 20, min: 5, t: [0.985, 1], surface: 0.7, el: [0.0, 0.15], elRamp: [-0.45, 1.3, 1.4], len: [3.5, 4.5], lenRamp: [1, 0.75, 2], tube: false, segs: 10, strength: 0, sag: [0.06, 0.1], wander: 0.02, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'palm', width: [1.35, 1.6], fold: 0.45, roll: 0.3 },
      { type: 'armour', on: 'trunk', n: 22, t: [0.9, 1.0], w: [0.1, 0.13], h: [0.22, 0.32], lift: [0.05, 0.08], tilt: [0.25, 0.2], topGrow: 0.2, topLift: 0.3 },
    ] },
  // ---------------------------------------------------------------- shrubs, cactus, flowers
  { id: 'sagebrush', label: 'Big sagebrush', family: 'Shrubs', height: 1.2, seedling: 0.15,
    // a few twisted stems from one root, near upright like a vase, forking; clumps of silver sprigs of every size with dark
    // gaps between them, down to the ground; a few long sprigs standing over the mass
    crown: { c: [0, 0.56, 0], r: [0.7, 0.56, 0.7] },
    wood: { bark: 'fibre', a: '#4a4038', b: '#93877a' },
    leaf: { a: '#4c5d55', b: '#a3b1a6', c: '#5b4e40' },
    axes: [
      { tag: 'stem', n: 6, ring: 0.04, out: [0.15, 0.6], len: [0.3, 0.46], r0: [0.02, 0.028], r1: 0.014, segs: 3, strength: 0.1, wander: 0.24, level: 1, keep: true, at: 0, sides: 4 },
      { tag: 'fork', on: 'stem', n: [2, 3], even: true, t: [0.9, 1.0], spread: 0.95, lift: 0.4, len: [0.24, 0.42], rOf: 0.7, r1: 0.008, segs: 3, strength: 0.08, wander: 0.26, level: 2, sides: 3 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.85, 1.0], spread: 0.9, lift: 0.35, len: [0.14, 0.26], rOf: 0.7, r1: 0.004, segs: 2, strength: 0.08, wander: 0.2, level: 3, sides: 3 },
      { tag: 'wild', on: 'stem', n: 1, prob: 0.5, t: 1, spread: 0.5, lift: 1.0, len: [0.55, 0.8], r0: 0.007, r1: 0.003, segs: 3, strength: 0.2, wander: 0.12, level: 3, sides: 3, keep: true },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'fork', t: 0.5, s: 0.85 }, { tag: 'stem', t: 0.9, s: 0.9 }, { tag: 'wild', n: 4, even: true, t: [0.45, 1.02], s: 0.42, count: 3, size: 0.6 }],
      shell: { n: 16, top: 0.3, span: 1.0, reach: [0.7, 0.98] }, apart: 0.15,
      r: [0.12, 0.2], count: 9, size: 0.26, flat: 0.85, upBias: 0.25, cup: 0, cells: ['sage'] }] },
  { id: 'saguaro', label: 'Saguaro cactus', family: 'Desert', height: 9.2, seedling: 0.08,
    // a tall ribbed column with a rounded top, a few arms that leave level and turn straight up, spines down every rib
    wood: { bark: 'cactus', a: '#5d8650', b: '#efe6bc' },
    leaf: { a: '#3b2a14', b: '#f0c83a', c: '#f6f1dc' },
    light: { dark: 0.5 },
    wind: { sway: 0.15 },
    axes: [
      { tag: 'trunk', len: 8.6, r0: 0.3, r1: 0.25, bulge: 0.14, segs: 10, ribs: 16, ribDepth: 0.17, strength: 0.5, wander: 0.008, lean: [0, 0.02], cap: 0.75 },
      { tag: 'arm', on: 'trunk', n: [2, 4], place: 'random', t: [0.36, 0.6], el: [-0.05, 0.12], len: [2.4, 4.2], rOf: 0.72, r1: 0.17, bulge: 0.1, segs: 9, ribs: 13, ribDepth: 0.17, strength: 0.42, wander: 0.01, cap: 0.75, level: 1, keep: true, at: 0.55, full: 0.95, sides: 10 },
    ],
    foliage: [
      { type: 'face', on: 'arm', cell: 'bloom', size: [0.2, 0.26], nod: [0.2, 0.6], at: 0.9, cup: 0.1 },
      { type: 'face', on: 'trunk', cell: 'bloom', size: [0.22, 0.28], nod: [0.3, 0.7], at: 0.9, cup: 0.1 },
    ] },
  { id: 'sunflower', label: 'Sunflower', family: 'Grass and flowers', height: 2.1, seedling: 0.08,
    // a tall rough stalk, big heart-shaped leaves that droop, one great nodding head: a seed disc ringed with petals
    wood: { bark: 'fibre', a: '#3f6a2a', b: '#7da048' },
    leaf: { a: '#2c5a20', b: '#659a34', c: '#3d5a22' },
    light: { lump: 0.3, mix: 0.3, dark: 0.55 },
    wind: { sway: 2.2 },
    axes: [{ tag: 'stalk', len: 1.9, r0: 0.026, r1: 0.016, segs: 7, sides: 6, strength: 0.3, wander: 0.03, lean: [0, 0.05] }],
    foliage: [
      { type: 'leaves', on: 'stalk', n: 20, t: [0.1, 0.92], cells: ['heart'], size: [0.36, 0.48], sizeRamp: [1.1, 0.55], aspect: 0.86, el: [0.05, 0.45], droop: [0.3, 0.6] },
      { type: 'face', on: 'stalk', cell: 'head', size: [0.4, 0.46], nod: [1.05, 1.3], toward: 1.07, at: 0.72, full: 0.95, cup: -0.06, leaf: { a: '#2e1b0e', b: '#a9781f', c: '#f5c310' }, back: { cell: 'bloom', size: 0.72 }, backLeaf: { a: '#3f6a2a', b: '#6fa238', c: '#4f8230' } },
    ] },
  // ---------------------------------------------------------------- grass tufts: three crossed cards each
  { id: 'tuftShort', label: 'Grass tuft, short', family: 'Grass and flowers', height: 0.3, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3d6a22', b: '#8fb03c', c: '#b9a15c' }, wind: { sway: 3, flutter: 1 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftShort'], w: [0.5, 0.6], h: [0.3, 0.36], lean: [0.1, 0.25], sink: 0.03 }] },
  { id: 'tuftTall', label: 'Grass tuft, tall', family: 'Grass and flowers', height: 0.75, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3a6a24', b: '#86ad3c', c: '#b9a15c' }, wind: { sway: 3, flutter: 1 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftTall'], w: [0.6, 0.7], h: [0.7, 0.82], lean: [0.1, 0.25], sink: 0.02 }] },
  { id: 'tuftDry', label: 'Grass tuft, dry', family: 'Grass and flowers', height: 0.7, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#7c7434', b: '#d1bd6c', c: '#d9c68a' }, wind: { sway: 3, flutter: 1 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftDry'], w: [0.58, 0.68], h: [0.66, 0.78], lean: [0.1, 0.25], sink: 0.02 }] },
  { id: 'tuftSeed', label: 'Grass tuft, gone to seed', family: 'Grass and flowers', height: 0.8, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#45702a', b: '#93b043', c: '#d6bd76' }, wind: { sway: 3, flutter: 1 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftSeed'], w: [0.62, 0.72], h: [0.74, 0.86], lean: [0.1, 0.22], sink: 0.02 }] },
  { id: 'tuftFlower', label: 'Grass tuft, flowering', family: 'Grass and flowers', height: 0.75, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3d6a22', b: '#8fb03c', c: '#f4f0e4' }, wind: { sway: 3, flutter: 1 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftFlower'], w: [0.62, 0.72], h: [0.7, 0.82], lean: [0.1, 0.22], sink: 0.02 }] },
  { id: 'weedBroad', label: 'Broad-leaf weed', family: 'Grass and flowers', height: 0.28, seedling: 0.3, vary: 0.25, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3f5f26', b: '#8da544', c: '#b9a15c' }, wind: { sway: 2, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['weed'], w: [0.6, 0.72], h: [0.26, 0.32], lean: [0.2, 0.4], sink: 0.02 }] },
  { id: 'grassWall', label: 'Tall dark grass', family: 'Grass and flowers', height: 1.45, seedling: 0.3, vary: 0.2, quality: { potato: 4, normal: 6, gaming: 18 }, light: { mix: 0.9, dark: 0.35 },
    // big cards of tall grass, dark: stood in rows it is the wall of rank grass along the edge of bushes and woods
    leaf: { a: '#1d3318', b: '#4f6a2c', c: '#8a7a4a' }, wind: { sway: 2.2, flutter: 0.8 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftTall'], w: [1.5, 1.8], h: [1.35, 1.6], lean: [0.04, 0.12], sink: 0.02 }] },
  { id: 'bracken', label: 'Bracken', family: 'Palms, ferns and cycads', height: 1.85, from: 'The Golden Line',
    crown: { c: [0, 0.735, 0], r: [1.85, 1.085, 1.85] },
    wood: { bark: 'oak', a: L(0.06, 0.042, 0.027, 1.6), b: L(0.06, 0.042, 0.027, 2.8) },
    leaf: { a: L(0.042, 0.056, 0.01), b: L(0.125, 0.135, 0.022), c: TWIG, autumn: { a: L(0.075, 0.048, 0.012), b: L(0.2, 0.13, 0.025) } },
    axes: [{ tag: 'stem', n: 6, ring: 0.2, out: 0.55, len: [0.95, 1.5], r0: 0.06, r1: 0.012, segs: 3, strength: 0.1, wander: 0.22, level: 1, keep: true, at: 0 }],
    foliage: [{ type: 'clumps', shell: { n: 15, top: 0.9, span: 1.15, reach: [0.62, 0.86] }, r: [0.5, 0.78], count: 13, size: 0.72, flat: 0.85, cells: ['bracken', 'bracken', 'bush2'] }] },
];
// ---------------------------------------------------------------- low-poly (RMRF's look): few big cards with bold pictures
// (drawn with the 'low' style's atlas: the same recipe format, a chunky six-sided trunk, a limb into each of a few lobes)
RECIPES.push(
  { id: 'oakLow', label: 'Leaf tree, low-poly', family: 'Low-poly', style: 'low', low: true, height: 7.2,
    crown: { c: [0, 5.0, 0], r: [3.1, 2.5, 3.1] },
    wood: { bark: 'oak', a: '#3a2a1e', b: '#7a5a3c' },
    leaf: { a: '#2c5a1c', b: '#74a834', c: '#4a3524' },
    quality: { potato: 90, normal: 160, gaming: 260 },
    axes: [
      { tag: 'trunk', len: 3.0, r0: 0.34, r1: 0.26, flare: 1.4, segs: 2, sides: 6, strength: 0.3, wander: 0.04, lean: [0, 0.1] },
      { tag: 'limb', on: 'trunk', n: 3, even: true, t: [0.9, 1], el: [0.5, 0.95], len: [1.5, 2.2], r0: 0.16, r1: 0.07, segs: 2, sides: 4, strength: 0.15, wander: 0.1, level: 1, keep: true },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, up: 0.2 }, { tag: 'trunk', t: 1, up: 1.9 }], apart: 0.8, r: [1.25, 1.6], count: 12, size: 2.3, cup: 0, cells: ['oak', 'dense', 'oak2'] }] },
  { id: 'pineLow', label: 'Pine, low-poly', family: 'Low-poly', style: 'low', low: true, height: 9.4,
    crown: { c: [0, 4.9, 0], r: [2.6, 4.7, 2.6] },
    wood: { bark: 'plates', a: '#2e2018', b: '#6b4a32' },
    leaf: { a: '#1f4a2a', b: '#4f8a3a', c: '#3a2a1c' },
    quality: { potato: 60, normal: 110, gaming: 190 },
    axes: [{ tag: 'trunk', len: 8.8, r0: 0.24, r1: 0.03, flare: 1.3, segs: 3, sides: 5, strength: 0.4, wander: 0.01 }],
    foliage: [{ type: 'tiers', y0: 1.5, top: 9.2, reach: 2.5, per: 4, step: [1.15, 1.45], stop: 1.6, cells: ['spruce', 'spruce2'], coreCell: 'spruceTop', cores: [[6.3, 9.5, 2.3, 2, 1], [1.7, 7.4, 3.6, 2, 0.6]] }] },
  { id: 'palmLow', label: 'Palm, low-poly', family: 'Low-poly', style: 'low', low: true, height: 7.4, seedling: 0.2,
    wood: { bark: 'rings', a: '#9a8468', b: '#4a3a2a' },
    leaf: { a: '#245a20', b: '#6fae35', c: '#4a3a22' },
    light: { lump: 0.25, mix: 0.4, dark: 0.7 },
    quality: { potato: 80, normal: 150, gaming: 260 },
    axes: [
      { tag: 'trunk', len: 5.8, youngLen: 0.1, r0: 0.2, r1: 0.14, flare: 1.5, segs: 4, sides: 6, strength: 0.14, wander: 0.02, lean: [0.2, 0.35] },
      { tag: 'frond', on: 'trunk', n: 9, min: 5, t: [0.98, 1], el: [0.0, 0.15], elRamp: [-0.4, 1.1, 1.3], len: [2.6, 3.2], tube: false, segs: 5, strength: 0, sag: [0.1, 0.16], wander: 0.02, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [{ type: 'frond', on: 'frond', cell: 'palm', width: [1.3, 1.5], fold: 0.6, roll: 0.3 }] },
);
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
export const FAMILIES = [...new Set(RECIPES.map((r) => r.family))];
