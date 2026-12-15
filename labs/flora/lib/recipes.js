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
//   wind     (FLORA 7) { sway, flutter }: how far it bends in the wind is worked out from what it is (each stem by its
//            thickness and length, lib/grow.js "the wind's chain": a grass blade far, a flower stalk some, a shrub little,
//            a tree's trunk hardly, its outer branches more); sway scales all of it (1: as its stems are), flutter how
//            much its leaves turn on their stalks (1: the usual, the sunflower's). Neither is ever enough to dance.
// The spruce, Scots pine, oak, beech, Lombardy poplar, birch, hazel bush and bracken are The Golden Line's trees (MIT,
// see ../NOTICE) carried into this format: their limbs, clumps, crowns and colours, number for number.

// a colour given as light (0..1, linear) -> the bytes the screen shows; k brightens (The Golden Line's colours are for a
// much stronger sun than these plants are lit by)
const L = (r, g, b, k = 2.3) => [r, g, b].map((v) => Math.round(255 * Math.pow(Math.min(1, v * k), 1 / 2.2)));
const mixL = (p, q, t, k) => L(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t, k);
const TWIG = L(0.075, 0.05, 0.03, 2.2);

// The oak's habit, measured from photographs of open-grown English oaks (reference/flora/MEASURES.md, kept outside the
// repository): wider than tall, the trunk a twentieth of the height through and bare for a quarter of it, forking into a
// few heavy crooked limbs; every limb splits and splits again, and every end carries a rounded lump of leaves, so the
// crown's outline is a dozen bulges with dark hollows between and the limbs show through the gaps.
const oakLike = (o) => ({
  crown: { c: [0, o.cy, 0], r: o.r },
  wood: { bark: o.bark || 'oak', a: o.barkA || '#352b24', b: o.barkB || '#77675a' },          // (bark: FLORA BROADLEAF 1, a beech's smooth)
  leaf: { a: o.a, b: o.b, c: TWIG, autumn: o.autumn },
  axes: [
    { tag: 'trunk', len: o.fork, r0: o.t0, r1: o.t1, flare: o.flare ?? 2.0, flareH: 3.4, segs: 4, strength: 0.4, wander: 0.05, lean: [0, 0.08], young: 0.5 },
    { tag: 'limb', on: 'trunk', n: o.limbs, place: 'random', t: [0.75, 1], el: o.el, len: o.len, r0: o.t1 * 0.6, r1: 0.1, segs: 6, strength: o.up ?? 0.1, wander: o.crook ?? 0.3, sag: o.sag ?? 0, level: 1, keep: true },          // (sag: limbs whose ends bow down, a beech's skirt: FLORA BROADLEAF 1)
    { tag: 'limb', on: 'trunk', n: o.risers ?? 3, place: 'random', t: [0.9, 1], el: o.riseEl || [0.8, 1.25], len: o.riseLen || [5.5, 7.5], r0: o.t1 * 0.6, r1: 0.09, segs: 6, strength: 0.15, wander: o.crook ?? 0.26, level: 1, keep: true },          // (and a few that go up, to carry the top of the crown)
    { tag: 'sub', on: 'limb', n: 5, even: true, t: [0.25, 1.0], spread: 0.95, lift: 0.3, len: o.sub || [2.0, 3.4], rOf: 0.6, r1: 0.035, segs: 4, strength: 0.15, wander: 0.28, level: 2 },
    { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.3, 1.0], spread: 1.0, lift: 0.25, len: [0.9, 1.7], rOf: 0.55, r1: 0.012, segs: 2, strength: 0.15, wander: 0.2, level: 3 },
    { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0, 0.25], len: o.leader, r0: o.t1 * 0.7, r1: 0.08, segs: 5, strength: 0.2, wander: 0.2, level: 1, keep: true, at: 0 },
    { tag: 'lsub', on: 'leader', n: 5, even: true, t: [0.4, 1.0], spread: 1.0, lift: 0.2, len: [1.6, 2.6], rOf: 0.6, r1: 0.03, segs: 3, strength: 0.15, wander: 0.25, level: 2 },
  ],
  foliage: [
    { type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.8 }, { tag: 'sub', t: 1 }, { tag: 'sub', t: 0.5, jitter: 0.3, s: 0.75, prob: 0.6 }, { tag: 'limb', t: 1, s: 1.15 }, { tag: 'limb', t: 0.7, jitter: 0.5, up: 0.5, s: 0.9 }, { tag: 'lsub', t: 1 }, { tag: 'leader', t: 1, s: 1.1 }], apart: o.apart ?? 1.0,
      r: [0.85 * o.rk, 1.25 * o.rk], count: 8, byRadius: 1.05, size: o.size, cells: o.cells, flat: o.flat, backSize: 1.7, backAt: 0.85, backAo: 0.45, backCell: o.inner },
    heartOf(o),
  ],
});
// The shaded heart, in cards the size of a clump's backing card (about 1.6 m, more on a bigger tree), as many as cover what
// twelve crown-sized cards did: a 4 m card stretched its painted leaves three times the size of the clumps' leaves, so
// the crown seemed to carry two kinds of leaf (the game's maker, of the oak).
const heartOf = (o) => {
  const side = 1.8 * o.rk, w = 0.62 * o.r[0], h = 0.58 * o.r[1];
  return { type: 'heart', n: Math.round(12 * w * h / (side * side)), kept: 12, w: side / o.r[0], h: side / o.r[1], cell: o.inner || 'dense' };          // (twelve of them at every tier, as before; the rest thin out with the detail)
};

// ---- three ways to build a flowering plant round the Flower class's socket (lib/flower.js)
const STEM = { bark: 'fibre', a: '#35601f', b: '#6f9a40' }, GREEN = { bark: 'fibre', a: '#3f5f26', b: '#7c9a48' };          // (GREEN: a flower's own short stalk on a bush or a tree)
// a herb: a full mound of its own leaves from the ground, and slender plain flower stalks that taper and stand only as
// far above the leaves as the real plant's do (a few small leaves of their own, side shoots for more heads)
const deeper = (hex, k) => '#' + [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
const herb = (o) => ({ id: o.id, label: o.label, family: 'Flowers', height: o.height, seedling: 0.25, vary: 0.2, ...(o.noSeedLeaves ? { noSeedLeaves: true } : {}), bloomShare: o.bloomShare, bloomAxes: o.bloomAxes, wood: o.wood || STEM, leaf: { ...o.leaf, a: deeper(o.leaf.a, 0.84), b: deeper(o.leaf.b, 0.76) }, wind: { sway: 1, flutter: 0.8 }, light: { mix: 0.6, dark: 0.62 }, quality: o.quality,          // (leaves a deep green with shade down in the mound, so the flowers stand out against them)
  axes: [
    { tag: 'crown', len: 0.012, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0 },
    { tag: 'stalk', n: o.stalks ?? 5, ring: o.ring ?? o.height * 0.12, out: o.out || [0.1, 0.55], len: o.stalk, r0: o.r0 ?? 0.003, r1: (o.r0 ?? 0.003) * 0.42, segs: o.segs ?? 5, sides: 4, plain: true, strength: o.strength ?? 0.2, wander: o.wander ?? 0.1, sag: o.sag ?? 0, ...(o.sagPow ? { sagPow: o.sagPow } : {}), ...(o.youngLen ? { youngLen: o.youngLen } : {}), level: 1, keep: true, at: o.stalkAt ?? 0.3, flare: 1, ...(o.allSegs ? { allSegs: true } : {}) },          // (allSegs: an arching stalk drawn bend for bend at every tier, so what hangs from it stays on it: FLORA FLOWERS 2)
    ...(o.sides ? [{ tag: 'side', on: 'stalk', n: o.sides, t: o.sideAt || [0.45, 0.88], spread: 0.8, lift: 0.5, len: o.sideLen, rOf: 0.65, r1: (o.r0 ?? 0.003) * 0.3, segs: 3, sides: 3, plain: true, strength: 0.3, wander: 0.12, level: 2, keep: true }] : []),
  ],
  foliage: [
    { type: 'leaves', on: 'crown', n: o.leaves ?? 9, at: 0, full: 0.6, t: [0, 1], cells: [o.cell || 'heart'], size: o.size, aspect: o.aspect ?? 0.7, el: o.el || [0.35, 1.1], droop: o.droop ?? 0.35, ...(o.fans ? { arrange: 'fan', fans: o.fans, spread: o.fanSpread } : {}) },          // (fans: an iris's leaves in flat fans: FLORA FLOWERS 2)
    ...(o.stemLeaves ? [{ type: 'leaves', on: 'stalk', n: o.stemLeaves, t: o.stemAt || [0.08, 0.7], cells: [o.stemCell || o.cell || 'lance'], size: o.stemSize || [o.size[0] * 0.45, o.size[1] * 0.5], aspect: o.stemAspect ?? o.aspect ?? 0.4, el: o.stemEl || [0.3, 0.9], droop: o.stemDroop ?? 0.25, ...(o.stemRamp ? { sizeRamp: o.stemRamp } : {}) }] : []),          // (stemRamp: stem leaves longer low down, shorter toward the top, a lily's: FLORA FLOWERS 2 FIX)
    ...(o.sideLeaves ? [{ type: 'leaves', on: 'side', n: o.sideLeaves, t: [0.1, 0.8], cells: [o.stemCell || o.cell || 'lance'], size: o.stemSize || [o.size[0] * 0.4, o.size[1] * 0.45], aspect: o.stemAspect ?? o.aspect ?? 0.4, el: [0.3, 0.9], droop: 0.25 }] : []),
  ],
  flowers: { flower: o.flower, on: o.sides ? ['side', 'stalk'] : ['stalk'], share: o.share ?? 1, from: 0.5, clear: o.clear, ...(o.as ? { as: o.as } : {}) } });          // (as: 'head', small heads on a tall plant drawn as heads, never blossom cards: FLORA FLOWERS 2)
// a flowering bush: many stems from one root that fork and fork again, leafy to the ground, flowers in bunches on the
// outside of its leaf masses
const bush = (o) => ({ id: o.id, label: o.label, family: 'Flowering trees and bushes', height: o.height, seedling: 0.15, quality: o.quality, wood: o.wood || { bark: 'oak', a: '#2e2720', b: '#6c5d4c' }, leaf: o.leaf,
  crown: { c: [0, o.height * 0.5, 0], r: [o.height * 0.5 * (o.spread ?? 1), o.height * 0.5, o.height * 0.5 * (o.spread ?? 1)] },
  axes: [
    { tag: 'stem', n: o.stems ?? 8, ring: o.height * 0.07, out: [0.45, 1.05], len: [o.height * 0.55, o.height * 0.8], r0: [o.height * 0.009, o.height * 0.013], r1: o.height * 0.004, segs: 4, strength: 0.12, wander: 0.2, sag: o.sag ?? 0, level: 1, keep: true, at: 0, flare: 1.2 },
    { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.3, 1.0], spread: 0.95, lift: 0.3, len: [o.height * 0.18, o.height * 0.32], rOf: 0.6, r1: o.height * 0.0025, segs: 3, strength: 0.1, wander: 0.22, level: 2 },
    { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.4, 1.0], spread: 1.0, lift: 0.2, len: [o.height * 0.09, o.height * 0.17], rOf: 0.6, r1: o.height * 0.0012, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
  ],
  foliage: [{ type: 'clumps', on: [{ tag: 'stem', n: 3, t: [0.06, 0.3], s: 1.05, ring: [o.height * 0.1, o.height * 0.28] }, { tag: 'twig', t: 1, s: 0.85 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.3, s: 0.8 }, { tag: 'fork', t: 0.4, s: 0.8, prob: 0.7 }], apart: 0.3 * o.height / 1.3, r: [o.height * 0.1, o.height * 0.145], count: 7, byRadius: o.height * 0.125, size: o.height * 0.14, flat: 0.85, cells: o.cells || ['bush', 'bush', 'bush2'], backSize: 1.7, backAo: 0.45 }],          // (and low on each stem, so the bush is leafy to the ground, not a ball on bare canes; FLORA 6: two more clumps low on every stem and some part way along the forks)
  flowers: { flower: o.flower, on: ['twig', 'fork', 'stem'], share: o.share ?? 0.5, where: o.where || 'all', per: o.per ?? 2, bunch: o.bunch ?? 0.8, out: 1.0, stemWood: GREEN } });
// a shrub grows up as a small shrub of its own shape, not the library's whip of a sapling (FLORA SHRUBS): its stems all come
// up from the ground early (all there by about a quarter grown), forks and twigs soon after, its leaf masses from the start,
// the branches at their grown share of the stem's length all along, and the young leaf masses hardly bigger than a grown
// plant's. A rule's own `at` / `full` still win.
const YOUNG_AT = [[0, 0.28], [0, 0.28], [0.03, 0.42], [0.06, 0.55]];
function shrubYoung(r) {
  return { youngReach: 0.9, youngLeaves: 1.15, noSeedLeaves: true, ...r,
    axes: r.axes.map((a) => { const lv = Math.min(3, a.level ?? (a.on ? 1 : 0)), [at, full] = YOUNG_AT[lv]; return { at, full, ...a }; }),
    foliage: (r.foliage || []).map((f) => ({ at: 0.0, full: 0.4, ...f })) };
}
// a small tree in blossom: a short trunk, rising limbs, many long thin twigs, and blossom by the cardful on every one of
// them (or, for a big flower like a magnolia's, the flowers themselves); few leaves while it flowers, small and fresh
const blossomTree = (o) => ({ id: o.id, label: o.label, family: 'Flowering trees and bushes', height: o.height, wood: o.wood, leaf: o.leaf, girth: o.girth ?? 2.0, sprout: o.sprout || { col: 1, len: 0.08 },          // (FLORA GROW: a young fruit tree is a thin whip, its first leaves oval ones)
  crown: { c: [0, o.height * (o.crownY ?? 0.62), 0], r: [o.height * 0.5 * (o.spread ?? 1), o.height * (o.crownH ?? 0.34), o.height * 0.5 * (o.spread ?? 1)] },          // (FLORA 6: broad and spreading, wider than tall, on a clear thick trunk that holds the crown above head height)
  axes: [
    { tag: 'trunk', len: o.height * (o.trunk ?? 0.34), r0: o.height * 0.034, r1: o.height * 0.025, flare: 1.7, segs: 4, strength: 0.25, wander: 0.08, lean: [0, 0.12] },
    { tag: 'limb', on: 'trunk', n: o.limbs ?? 8, place: 'random', t: [0.6, 1], el: o.el || [0.15, 0.8], len: o.limbLen ? o.limbLen.map((k) => o.height * k) : [o.height * 0.5, o.height * 0.72], r0: o.height * 0.017, r1: o.height * 0.005, segs: 5, strength: 0.1, wander: 0.26, level: 1, keep: true },
    { tag: 'limb', on: 'trunk', n: o.risers ?? 3, place: 'random', t: [0.85, 1], el: [0.95, 1.35], len: [o.height * 0.28, o.height * 0.4], r0: o.height * 0.012, r1: o.height * 0.004, segs: 4, strength: 0.12, wander: 0.24, level: 1, keep: true },          // (a few limbs up the middle, so the broad crown is a dome, not a bowl)
    { tag: 'sub', on: 'limb', n: 5, place: 'random', t: [0.25, 1.0], spread: 0.9, lift: 0.16, len: [o.height * 0.18, o.height * 0.32], rOf: 0.55, r1: o.height * 0.002, segs: 3, strength: 0.12, wander: 0.25, level: 2 },
    { tag: 'twig', on: 'sub', n: o.twigs ?? 3, even: true, t: [0.3, 1.0], spread: 0.95, lift: 0.25, len: [o.height * 0.08, o.height * 0.16], rOf: 0.6, r1: o.height * 0.001, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
  ],
  foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1 }, { tag: 'limb', t: 1, s: 1.1 }], apart: 0.4 * o.height / 5, r: [o.height * 0.06, o.height * 0.09], count: 6, byRadius: o.height * 0.08, size: o.height * 0.07, flat: 0.8, cells: o.cells || ['round', 'round', 'bush2'], backing: false }],
  flowers: { flower: o.flower, on: ['twig', 'sub', 'limb'], share: o.share ?? 1, leaves: o.leaves ?? 0.1, deep: o.deep ?? 0.35, along: o.along ?? 8, gap: o.gap ?? 0.12, count: o.count ?? 2, puff: o.puff ?? 0.02, card: o.card ?? 0.034, per: o.per ?? 2, bunch: o.bunch ?? 1.6, out: o.out, as: o.as, size: o.flowerSize ?? 1, stemWood: o.stemWood, fruit: o.fruit } });

// a flowering plant out of flower, for the copies of a field that are not (`bloomShare`): no flowers, and no stalks that
// only carry them (`bloomAxes`: a yucca's tall stalk goes with its bells), nor the leaves on those stalks
import { vineRecipes } from './vines.js?v=46';
export function outOfBloom(r) {
  const gone = new Set(r.bloomAxes || []), keep = (on) => !(typeof on === 'string' ? gone.has(on) : Array.isArray(on) && on.length && on.every((o) => gone.has(typeof o === 'string' ? o : o.tag)));
  return { ...r, flowers: null, ...(r.axes ? { axes: r.axes.filter((a) => !gone.has(a.tag) && !gone.has(a.on)) } : {}), foliage: (r.foliage || []).filter((f) => keep(f.on)) };          // (a plant of crossed cards alone has no axes: a grass tuft, wheat: FLORA CROPS)
}
// IVY'S PARTS (FLORA GROUND): trailing runners and the leaves along them, alternate, each on its own stalk turned up to the
// light. The ground ivy lays them flat; a climbing ivy can use the same parts with its runners turned up a trunk or a wall
// (`el` near upright, `pull` toward the surface) and its leaves facing out of it.
// (FLORA GROUND FIX: the leaves stand up off the runner on their stalks and level out (`droop`), the last of each runner
// smaller and lighter (`tip`: the new growth's colours); `mat` the carpet under them in layers, held up and tipped a
// little (`lift`, `tilt`), so it has depth from the side)
export function ivyParts(o) {
  const leaves = (on, n, t, size, more) => ({ type: 'leaves', on, n, t, cells: ['ivy'], size, aspect: 1, el: o.leafEl || [0.4, 0.75], droop: o.droop ?? 0.08, rise: o.rise, ...more });
  return {
    axes: [
      { tag: 'crown', len: 0.008, r0: 0.006, r1: 0.005, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'runner', n: o.n, ring: o.ring ?? 0.05, el: o.el, len: o.len, r0: o.r0 ?? 0.0028, r1: 0.0016, segs: 4, sides: 3, strength: o.strength ?? 0, pull: o.pull, wander: o.wander ?? 0.4, level: 1, keep: true, at: 0, full: 0.6, ground: o.ground },
      { tag: 'branch', on: 'runner', n: o.branches ?? [1.2, 2.4], place: 'random', t: [0.3, 0.8], spread: 0.9, lift: 0, len: [0.2, 0.35], lenOf: false, rOf: 0.75, r1: 0.0014, segs: 2, sides: 3, strength: 0, wander: 0.4, level: 2, ground: o.ground },
    ],
    foliage: [leaves('runner', o.tip ? Math.round(o.leaves * 0.72) : o.leaves, o.tip ? [0.04, 0.74] : [0.04, 1], o.size, { arrange: 'alternate', sizeRamp: [1, o.tip ? 0.8 : 0.6] }),
      ...(o.tip ? [leaves('runner', Math.round(o.leaves * 0.4), [0.74, 1], o.size.map((v) => v * 0.72), { arrange: 'alternate', sizeRamp: [1, 0.6], leaf: o.tip })] : []),
      leaves('branch', Math.round(o.leaves * 0.45), [0.1, 1], o.size, { sizeRamp: [1, 0.65] }),
      leaves('crown', 4, [0, 1], o.size, { el: o.crownEl || [0.6, 1.0], droop: 0.05, rise: undefined }),
      ...(o.mat ? [{ type: 'pads', n: o.mat.n, ring: o.mat.ring, size: o.mat.size, y: 0.012, cell: 'ivyMat', lift: o.mat.lift, tilt: o.mat.tilt }] : [])],          // (the carpet itself: patches of leaves over the ground, cheap, with the single leaves on the runners round and over them)
  };
}
// FLORA JUNGLE: the water and jungle plants' kinds, each with a variety (the recipes are in RECIPES, after the water lily
// and after the banana). Each from its photographs (reference/flora/<id>/).
// A LOTUS: round blue-green leaves held up on stalks well clear of the water, each a shallow bowl with a wavy rim and its
// stalk under its middle (`bowls`), a few young ones still floating flat; big pink cups of flowers on stalks of their own,
// higher still; then the flat-topped pods
// the piece of branch an orchid or a bromeliad sits on, in its variety `on a branch`: a stub of an old limb with a smaller
// limb forking off near its top, the plant in the fork
const BARKY = { bark: 'oak', a: '#4a3a2c', b: '#8a7a5e' }, BRANCH = [
  { tag: 'log', len: 0.56, r0: 0.075, r1: 0.06, flare: 1, roots: 0, segs: 2, sides: 8, strength: 0.5, wander: 0.04, lean: [0.08, 0.16], cap: 0.3, wood: BARKY },
  { tag: 'limb', on: 'log', n: 1, t: [0.78, 0.78], el: [0.4, 0.6], len: [0.45, 0.55], rOf: 0.72, r1: 0.032, segs: 2, sides: 7, strength: 0.2, wander: 0.05, level: 1, keep: true, wood: BARKY }];
// TRUMPET PITCHER (FLORA NEAR; the game's maker on pitcher plants: "There are real plants like that (maybe not so big), so it
// would be cool to have some modeled after the real plant"): Sarracenia of the bogs of the American south-east, after the
// photographs in reference/flora/pitcher (SOURCES.md). A clump of tall narrow upright trumpets straight out of wet ground
// from a rhizome, each a leaf rolled into a tube that widens to an oblique mouth rising at the back into a hood held over
// it, a single narrow wing down its front, younger shorter ones among them, and a few flat sword leaves round the foot.
// Two looks: the yellow trumpet (S. flava: yellow-green all over, faint red veins at the throat and under the hood) and the
// white-topped trumpet (S. leucophylla: a green foot turning red-brown up the tube, the top and the wavy hood white with a
// net of red veins). The giant fantasy pitcher is a different thing: a few huge magenta urns round a rosette.
// (FLORA NEAR 2, the game's maker's choice: "No pool: plain ground, and the game plants them where its land is wet". So no
// `water` (the pool the lab draws for a plant that stands in water, a lily's or a mangrove's): they stand on the ground,
// and, as the cattails, reeds and rushes, the family 'Water and waterside' tells a game they belong on wet ground.)
const sarraceniaOf = (o) => ({ id: o.id, label: o.label, family: 'Water and waterside', height: o.height, seedling: 0.25, vary: 0.12, noSeedLeaves: true, quality: { potato: 980, normal: 1320, gaming: 2600 },
  wood: { bark: 'smooth', a: '#3e4a1c', b: '#6a7a30' }, leaf: { ...o.leaf, gloss: 0.45, through: 0.35, mute: 0 }, light: { lump: 0.2, mix: 0.4, dark: 0.55 }, wind: { sway: 0.45, flutter: 0.25 },
  axes: [{ tag: 'crown', len: 0.02, r0: 0.035, r1: 0.03, segs: 1, tube: false, strength: 0.5, wander: 0 }],
  foliage: [
    { type: 'vessels', n: o.n, big: o.big, ring: [0.015, 0.075], spread: 0.6, size: o.size, mouth: o.mouth, lean: [0.03, 0.2], sides: [6, 14], wall: 0.07, floor: 0.12, youngSize: 0.35, openAt: 0.35, openFull: 0.7, foot: o.foot, bark: 'smooth',
      profile: [[0.12, 0], [0.14, 0.12], [0.17, 0.3], [0.23, 0.48], [0.34, 0.64], [0.52, 0.79], [0.76, 0.91], [0.95, 0.98], [1, 1]],
      lip: o.lip, inside: o.inside, lid: o.lid, wings: { n: 1, apart: 0, w: 0.22 }, slant: { rise: o.rise ?? 0.9, from: 0.74 }, skin: o.skin },
    { type: 'leaves', on: 'crown', n: o.swords, t: [0, 1], cells: ['strap'], size: [0.16, 0.3], aspect: 0.16, el: [0.95, 1.35], droop: 0.08, leaf: o.swordLeaf },
  ] });
const lotusOf = (o) => ({ id: o.id, label: o.label, family: 'Water and waterside', height: 1.5, seedling: 0.3, vary: 0.15, noSeedLeaves: true, water: { r: 1.7 }, quality: { potato: 270, normal: 600, gaming: 1060 },
  wood: { bark: 'fibre', a: '#4e6e34', b: '#8aa25a' }, leaf: { a: '#245a3c', b: '#72aa88', c: '#6a7a3a', through: 0.3 }, light: { mix: 0.35, dark: 0.3 }, wind: { sway: 0.8, flutter: 0.25 },
  axes: [
    { tag: 'crown', len: 0.01, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0 },
    { tag: 'stalk', n: 9, ring: 0.75, out: [0, 0.3], len: [0.5, 1.3], youngLen: 0.3, r0: 0.009, r1: 0.006, segs: 4, sides: 4, plain: true, strength: 0.35, wander: 0.08, level: 1, keep: true, at: 0.12, full: 0.75 },
    { tag: 'bloom', n: 3, ring: 0.5, out: [0, 0.15], len: [1.15, 1.5], r0: 0.008, r1: 0.006, segs: 4, sides: 4, plain: true, strength: 0.4, wander: 0.05, level: 1, keep: true, at: 0.45 },
  ],
  foliage: [
    { type: 'bowls', on: 'stalk', size: [0.42, 0.62], deep: [0.3, 0.42], wave: [0.05, 0.08], waves: 7, tilt: [0.05, 0.3], lean: 0.2, sides: [5, 14], youngSize: 0.5, cell: 'lotusLeaf' },
    { type: 'pads', n: 4, ring: [0.7, 1.3], size: [0.28, 0.4], y: 0.012, cell: 'lotusLeaf' },          // (young leaves still floating)
  ],
  flowers: { flower: o.flower, on: ['bloom'], share: 1, from: 0.55 } });
// A HELICONIA (lobster claw): a clump of upright green stems, each with long paddle leaves in two ranks on stalks, narrower
// than a banana's and torn less; from the top of a grown stem its chain of red-and-yellow boat bracts, hanging (`hang`) or
// standing up
const heliconiaOf = (o) => ({ id: o.id, label: o.label, family: 'Jungle and tropical', height: 2.6, seedling: 0.15, vary: 0.15, noSeedLeaves: true, quality: { potato: 300, normal: 620, gaming: 1080 },
  wood: { bark: 'flesh', a: '#4e7a34', b: '#7a8a4a', keepYoung: true }, leaf: { a: '#244e1c', b: '#6a9a3e', c: '#6a6a34', gloss: 0.35, through: 0.4 }, light: { lump: 0.25, mix: 0.4, dark: 0.6 }, wind: { sway: 0.9, flutter: 0.7 },
  axes: [
    { tag: 'stem', n: 5, min: 2, ring: 0.28, out: [0.03, 0.18], len: [1.3, 1.9], youngLen: 0.3, r0: 0.024, r1: 0.016, segs: 4, sides: 6, strength: 0.45, wander: 0.04, level: 1, keep: true, at: 0, full: 0.7 },
    { tag: 'leaf', on: 'stem', n: 4, min: 1, t: [0.3, 1], arrange: 'ranks', frame: 'parent', el: [0.85, 1.2], len: [1.0, 1.3], youngLen: 0.4, tube: false, segs: 6, strength: 0, sag: [0.1, 0.16], wander: 0.02, level: 2, at: 0, full: 0.4 },
    { tag: 'chain', on: 'stem', n: 1, t: [1, 1], el: o.hang ? [0.2, 0.5] : [1.3, 1.5], ...(o.hang ? { pull: 'down' } : {}), len: o.hang ? [0.38, 0.48] : [0.55, 0.7],          // (out past the leaves: hanging from an arching stalk, or held up over them)
      r0: 0.007, r1: 0.005, segs: 3, sides: 4, strength: o.hang ? 0.6 : 0.4, wander: 0.04, level: 2, keep: true, at: 0.55, full: 0.85 },
  ],
  foliage: [
    { type: 'frond', on: 'leaf', cell: 'bananaLeaf', width: [0.58, 0.68], youngWide: true, fold: 0.16, roll: 0.25 },
  ],
  flowers: { flower: o.hang ? 'heliconia' : 'heliconiaUp', on: ['chain'], share: 1, from: 0.55 } });
// A MOTH ORCHID: two to four thick, broad, glossy strap leaves low round its foot, and an arching stem of big flat flowers,
// the last few still buds; `branch`: the same plant on a mossy branch, its grey roots over the bark
const orchidOf = (o) => ({ id: o.id, label: o.label, family: 'Jungle and tropical', height: o.branch ? 0.75 : 0.42, seedling: 0.3, vary: 0.15, noSeedLeaves: true, quality: { potato: 236, normal: 1160 },
  wood: { bark: 'fibre', a: '#4a5a2a', b: '#7a7a4a' }, leaf: { a: '#224e1e', b: '#689a40', c: '#5a6a2a', gloss: 0.5 }, light: { mix: 0.5, dark: 0.5 }, wind: { sway: 0.6, flutter: 0.4 },
  axes: [
    ...(o.branch ? BRANCH : []),
    { tag: 'crown', ...(o.branch ? { on: 'log', n: 1, t: [0.86, 0.86], el: [1.2, 1.3], at: 0 } : {}), len: 0.02, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0, level: o.branch ? 1 : 0 },
    { tag: 'spike', on: 'crown', n: 1, t: [1, 1], el: [1.3, 1.45], len: [0.5, 0.6], r0: 0.0042, r1: 0.003, segs: 6, sides: 3, minSides: 3, plain: true, strength: 0, sag: [0.32, 0.42], wander: 0.05, level: o.branch ? 2 : 1, keep: true, at: 0.4, full: 0.8 },
    { tag: 'root', on: 'crown', n: 3, t: [0, 0.4], el: [-0.9, -0.4], len: [0.06, 0.11], r0: 0.003, r1: 0.002, segs: 2, sides: 3, minSides: 3, strength: 0.1, wander: 0.4, level: o.branch ? 2 : 1, wood: { bark: 'fibre', a: '#8a9a86', b: '#c4ccbc' } },
  ],
  foliage: [{ type: 'leaves', on: 'crown', n: 5, t: [0, 1], arrange: 'opposite', cells: ['paddle'], size: [0.18, 0.25], aspect: 0.5, el: [0.3, 0.6], droop: 0.3 }],
  flowers: { flower: o.flower, on: ['spike'], share: 1, from: 0.45 } });
// A BROMELIAD: a vase of stiff glossy strap leaves arching out from a tight heart, red at their feet; out of the heart a
// tall star of red bracts (out all year); `branch`: a smaller one in the fork of a mossy branch, its spike pink
const bromeliadOf = (o) => ({ id: o.id, label: o.label, family: 'Jungle and tropical', height: o.branch ? 0.7 : 0.36, seedling: 0.3, vary: 0.15, noSeedLeaves: true, quality: { potato: 199, normal: 399 },
  wood: { bark: 'fibre', a: '#4a5a2a', b: '#7a7a4a' }, leaf: { a: '#1e4a1c', b: '#6a9a3a', c: '#6e2a26', gloss: 0.45 }, light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.3, flutter: 0.2 },
  axes: [
    ...(o.branch ? BRANCH : []),
    { tag: 'crown', ...(o.branch ? { on: 'log', n: 1, t: [0.84, 0.84], el: [1.4, 1.5], at: 0 } : {}), len: 0.06, r0: 0.02, r1: 0.018, segs: 1, tube: false, strength: 0.5, wander: 0, level: o.branch ? 1 : 0 },
    { tag: 'spike', on: 'crown', n: 1, t: [0.5, 0.5], el: [1.45, 1.57], len: o.branch ? [0.11, 0.13] : [0.15, 0.18], r0: 0.006, r1: 0.005, segs: 2, sides: 4, plain: true, strength: 0.6, wander: 0.02, level: o.branch ? 2 : 1, keep: true, at: 0.55, full: 0.85 },
  ],
  foliage: [{ type: 'leaves', on: 'crown', n: o.branch ? 12 : 16, t: [0, 1], cells: ['bromeliad'], size: o.branch ? [0.22, 0.3] : [0.32, 0.42], aspect: 0.36, el: [0.4, 0.85], droop: 0.3, arch: [0.3, 0.5] }],
  flowers: { flower: o.flower, on: ['spike'], share: 1, from: 0.5 } });
export const RECIPES = [
  // ---------------------------------------------------------------- broadleaf trees
  // (FLORA BARK FIX: its bark grey-brown as the photographs in reference/flora/bark/oak are, not the pinkish-mauve it was,
  // #40342d / #9c8883)
  { id: 'oak', label: 'English oak', family: 'Broadleaf trees', height: 12.6, from: 'The Golden Line',
    ...oakLike({ cy: 7.9, r: [6.85, 4.7, 6.6], fork: 2.8, t0: 0.38, t1: 0.32, flare: 2.2, limbs: 5, el: [0.08, 0.55], len: [4.8, 6.4], risers: 4, riseEl: [0.75, 1.05], riseLen: [5.0, 5.8], leader: 4.6, rk: 1.0, size: 0.9, cells: ['oak', 'oak', 'oak2'], inner: 'oakDense', barkA: '#3e342a', barkB: '#9b8e7c',
      a: '#2a3a1e', b: '#5a7238', autumn: { a: L(0.14, 0.055, 0.007), b: L(0.37, 0.16, 0.018) } }) },
  { id: 'beech', label: 'Beech', family: 'Broadleaf trees', height: 14.6, quality: { potato: 674, normal: 2834, gaming: 6742 }, floor: { cards: 0.03 }, from: 'The Golden Line',
    // (measured) a full dome a little taller than wide, down nearly to the ground; a smooth pale grey trunk; leaves in level layers
    // (FLORA BROADLEAF 1: told apart from the oak and the hazel: its smooth silver-grey bark, a lower fork and limbs bowing
    // down so the dome skirts nearly to the ground; the oak is wide on crooked limbs over a bare trunk, the hazel a bush of stems)
    ...oakLike({ cy: 7.6, r: [6.5, 7.2, 6.5], fork: 1.6, t0: 0.33, t1: 0.29, flare: 1.8, limbs: 6, el: [0.1, 0.6], len: [5.4, 7.0], sag: [0.08, 0.2], bark: 'smooth', risers: 4, riseEl: [0.9, 1.15], riseLen: [7.4, 8.6], leader: 6.6, up: 0.14, crook: 0.2, rk: 1.0, size: 0.9, flat: 0.55,
      cells: ['beech', 'beech', 'dense'], barkA: '#66665f', barkB: '#a9a79f', a: '#3c4a20', b: '#748438', autumn: { a: L(0.22, 0.115, 0.009), b: L(0.52, 0.28, 0.02) } }) },
  { id: 'poplar', label: 'Lombardy poplar', family: 'Broadleaf trees', height: 19.5, from: 'The Golden Line',
    // (measured) a flame three times as tall as wide, widest a little over a quarter of the way up, leafy to the ground:
    // many limbs leave the trunk and turn straight up beside it, every one ending in upright sprays
    crown: { c: [0, 10.0, 0], r: [3.1, 9.6, 3.1], outer: 0.8 },
    wood: { bark: 'oak', a: '#2c2a22', b: '#6a675a' },
    leaf: { a: '#2c3a1e', b: '#5a6e34', c: TWIG, autumn: { a: L(0.26, 0.17, 0.009), b: L(0.56, 0.38, 0.02) } },
    axes: [
      { tag: 'trunk', len: 18.4, r0: 0.3, r1: 0.04, flare: 1.7, segs: 8, strength: 0.4, wander: 0.02 },
      { tag: 'limb', on: 'trunk', n: 30, place: 'random', t: [0.03, 0.9], el: [0.75, 1.1], len: [3.2, 5.4], lenProfile: [0.75, 1, 0.98, 0.9, 0.78, 0.62, 0.45, 0.28], r0: 0.07, r1: 0.015, segs: 4, strength: 0.5, wander: 0.07, level: 1 },
      { tag: 'sub', on: 'limb', n: 3, even: true, t: [0.35, 1.0], spread: 0.45, lift: 0.9, len: [0.9, 1.7], rOf: 0.6, r1: 0.008, segs: 2, strength: 0.4, wander: 0.08, level: 2 },
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'sub', t: 1 }, { tag: 'limb', t: 1, s: 1.1 }, { tag: 'limb', t: 0.6, jitter: 0.25, s: 0.9 }, { tag: 'trunk', t: 1, s: 0.9 }, { tag: 'trunk', n: 4, even: true, t: [0.86, 0.98], ring: [0.2, 0.5], s: 0.8 }], apart: 0.5,
        r: [0.5, 0.75], count: 7, byRadius: 0.62, size: 0.62, aspect: 1.35, upright: true, flat: 1.35, cells: ['poplar', 'poplar', 'beech'], backSize: 1.8, backAo: 0.42 },
    ] },
  { id: 'birch', label: 'Silver birch', family: 'Broadleaf trees', height: 14.2, from: 'The Golden Line',
    // (measured) twice as tall as wide, the crown a tall oval from a fifth of the way up; a white trunk that leans a little,
    // dark at the foot, with a lesser fellow; thin limbs whose ends hang, and fine twigs hanging from them with the leaves
    crown: { c: [0, 8.5, 0], r: [4.2, 5.6, 4.2] },
    wood: { bark: 'birch', a: '#cfccc2', b: '#2a2622' },
    leaf: { a: '#2f3c1c', b: '#667238', c: L(0.075, 0.05, 0.036, 2.2), autumn: { a: L(0.31, 0.185, 0.006, 2.4), b: L(0.69, 0.45, 0.015, 1.4) } },
    axes: [
      { tag: 'trunk', len: 13.0, r0: 0.18, r1: 0.02, flare: 1.6, segs: 9, strength: 0.14, wander: 0.14, lean: 0.26 },
      { tag: 'second', oppose: 'trunk', len: 9.0, r0: 0.12, r1: 0.018, segs: 6, strength: 0.2, wander: 0.14, lean: 0.3, level: 1, keep: true, at: 0.35 },
      { tag: 'limb', on: 'trunk', n: 22, place: 'random', t: [0.22, 0.97], el: [0.3, 0.9], len: [3.0, 4.6], lenRamp: [1, 0.4], r0: 0.055, r1: 0.012, segs: 5, pull: 'down', strength: 0.17, wander: 0.2, level: 1, wood: { bark: 'fibre', a: '#2c241e', b: '#5c4c40' } },
      { tag: 'limb', on: 'second', n: 9, place: 'random', t: [0.35, 0.97], el: [0.35, 0.95], len: [1.8, 2.8], lenRamp: [1, 0.5], r0: 0.045, r1: 0.01, segs: 5, pull: 'down', strength: 0.17, wander: 0.2, level: 1, wood: { bark: 'fibre', a: '#2c241e', b: '#5c4c40' } },
      { tag: 'drip', on: 'limb', n: 3, even: true, t: [0.45, 1.0], el: [-1.35, -0.9], arrange: 'random', len: [0.8, 1.7], r0: 0.012, r1: 0.004, segs: 3, pull: 'down', strength: 0.3, wander: 0.08, level: 3, wood: { bark: 'fibre', a: '#2c241e', b: '#5c4c40' } },
    ],
    foliage: [
      { type: 'clumps', twigWood: { bark: 'fibre', a: '#2c241e', b: '#5c4c40' }, on: [{ tag: 'drip', t: 1, s: 0.9 }, { tag: 'drip', t: 0.45, s: 0.8 }, { tag: 'limb', t: 1 }, { tag: 'limb', t: 0.6, s: 0.85, prob: 0.7 }, { tag: 'trunk', t: 1 }, { tag: 'second', t: 1 }], apart: 0.45,
        r: [0.5, 0.78], count: 9, byRadius: 0.62, size: 0.52, aspect: 1.3, flat: 1.25, hang: true, cells: ['birch', 'birch', 'poplar'], backSize: 1.6, backAo: 0.5 },
    ] },
  { id: 'aspen', label: 'Quaking aspen', family: 'Broadleaf trees', height: 13.5,
    // (measured) a slender pale trunk bare for half its height, dark eyes where branches fell; a small open crown of many
    // thin dark branches at uneven heights, each ending in a lump of round trembling leaves
    crown: { c: [0, 10.2, 0], r: [2.7, 3.5, 2.7] },
    wood: { bark: 'birch', a: '#c9c9b6', b: '#23211d' },
    leaf: { a: '#48732a', b: '#8fb03e', c: '#5a4a34', autumn: { a: '#8a6328', b: '#c9a04e' }, through: 0.6 },
    wind: { flutter: 1.4 },          // (quaking: its leaves tremble more than any other's, and still gently)
    axes: [
      { tag: 'trunk', len: 13.0, r0: 0.165, r1: 0.022, flare: 1.7, segs: 9, strength: 0.3, wander: 0.04, lean: [0, 0.07] },
      { tag: 'limb', on: 'trunk', n: 30, place: 'random', t: [0.48, 0.985], young: 0.5, el: [0.3, 0.95], len: [1.3, 2.9], lenRamp: [1, 0.45, 1.3], r0: 0.04, r1: 0.01, segs: 4, strength: 0.14, wander: 0.22, level: 1, wood: { bark: 'fibre', a: '#2b2a25', b: '#66645a' } },
      { tag: 'stub', on: 'trunk', n: 4, place: 'random', arrange: 'random', t: [0.3, 0.5], el: [0.1, 0.5], len: [0.3, 0.8], r0: 0.02, r1: 0.006, segs: 2, strength: 0.05, wander: 0.2, level: 2, bare: true, wood: { bark: 'fibre', a: '#2b2a25', b: '#66645a' } },
      { tag: 'sub', on: 'limb', n: 3, even: true, t: [0.35, 1.0], spread: 0.9, lift: 0.3, len: [0.5, 1.1], rOf: 0.6, r1: 0.006, segs: 3, strength: 0.14, wander: 0.2, level: 2, wood: { bark: 'fibre', a: '#2b2a25', b: '#66645a' } },
    ],
    foliage: [
      { type: 'clumps', twigWood: { bark: 'fibre', a: '#2b2a25', b: '#66645a' }, on: [{ tag: 'limb', t: 1 }, { tag: 'sub', t: 1, s: 0.9 }, { tag: 'trunk', t: 1 }], apart: 0.4,
        r: [0.42, 0.66], count: 7, byRadius: 0.55, size: 0.55, cells: ['round', 'round', 'poplar'], backSize: 1.5, backAo: 0.55 },
    ] },
  { id: 'hazel', label: 'Hazel bush', family: 'Shrubs', height: 4.0, quality: { potato: 428, normal: 1358, gaming: 3232 }, from: 'The Golden Line',
    // (measured) a round mass about as wide as tall, leafy nearly to the ground, on many stems that fan from one root and
    // fork inside the crown
    crown: { c: [0, 2.2, 0], r: [1.95, 1.9, 1.95] },
    wood: { bark: 'oak', a: '#2e2720', b: '#6c5d4c' },
    leaf: { a: '#324620', b: '#6e9040', c: TWIG },
    axes: [
      { tag: 'stem', n: 9, ring: 0.32, out: [0.55, 1.15], len: [2.2, 3.4], r0: [0.035, 0.055], r1: 0.016, segs: 3, strength: 0.12, wander: 0.2, sag: [0.04, 0.12], level: 1, keep: true, at: 0, flare: 1.3 },          // (FLORA BROADLEAF 1: many straight stems fanning out wide from one root and arching over, a vase of a bush, never a little round tree on a trunk)
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.3, 1.0], spread: 0.95, lift: 0.3, len: [0.7, 1.3], rOf: 0.6, r1: 0.008, segs: 3, strength: 0.1, wander: 0.22, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.4, 1.0], spread: 1.0, lift: 0.2, len: [0.35, 0.7], rOf: 0.6, r1: 0.004, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.85 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }], apart: 0.36, r: [0.4, 0.58], count: 7, byRadius: 0.5, size: 0.5, flat: 0.85, cells: ['bush', 'bush', 'bush2'], backSize: 1.7, backAo: 0.45 }] },
  // ---------------------------------------------------------------- conifers
  { id: 'spruce', label: 'Norway spruce', family: 'Conifers', height: 16.7, from: 'The Golden Line',
    crown: { c: [0, 8.25, 0], r: [3.25, 8.25, 3.25] },
    wood: { bark: 'plates', a: L(0.12, 0.085, 0.062, 1.2), b: L(0.12, 0.085, 0.062, 3) },
    leaf: { a: mixL([0.011, 0.026, 0.017], [0.016, 0.032, 0.015], 0.3), b: mixL([0.034, 0.061, 0.031], [0.052, 0.076, 0.029], 0.3), c: TWIG },
    axes: [{ tag: 'trunk', len: 16.1, r0: 0.32, r1: 0.025, flare: 1.35, segs: 7, strength: 0.4, wander: 0.012, stopAt: 0.42 }],
    foliage: [{ type: 'tiers', y0: 1.6, top: 16.5, reach: 3.25, per: 5, step: [0.4, 0.56], stop: 0.55, cells: ['spruce', 'spruce2'], coreCell: 'spruceTop', cores: [[14.0, 16.75, 1.2, 3, 1], [2.0, 14.7, 3.74, 3, 0.45]] }] },
  { id: 'scotsPine', youngReach: 0.7, label: 'Scots pine', family: 'Conifers', height: 16.5, from: 'The Golden Line',
    // (measured) a flat umbrella four fifths as wide as the tree is tall on a trunk bare for half its height: a grey plated
    // butt, warm orange flaking bark above, a few heavy crooked limbs sweeping out and up, the needles in level plates
    crown: { c: [0, 12.9, 0], r: [6.6, 4.0, 6.6], outer: 0.42 },
    wood: { bark: 'plates', a: '#33271f', b: '#7a6a5c', a2: '#55331f', b2: '#ad7248', blend: [2.5, 10] },
    leaf: { a: '#213a2c', b: '#5b7649', c: '#4a3626' },
    light: { lump: 0.2, mix: 0.35, dark: 0.7 },
    axes: [
      { tag: 'trunk', len: 15.0, r0: 0.42, r1: 0.09, flare: 1.6, segs: 9, strength: 0.2, wander: 0.07, lean: [0, 0.08] },
      { tag: 'stub', on: 'trunk', n: 4, place: 'random', arrange: 'random', t: [0.3, 0.5], el: [-0.15, 0.25], len: [0.3, 0.7], r0: 0.045, r1: 0.012, segs: 2, strength: 0.02, wander: 0.25, level: 2, at: 0.6, bare: true },
      { tag: 'limb', on: 'trunk', n: 11, place: 'random', t: [0.54, 0.95], young: 0.45, el: [0.1, 0.5], elRamp: [0, 0.3], len: [5.0, 7.0], lenRamp: [1, 0.5, 1.6], r0: 0.17, r1: 0.045, segs: 6, strength: 0.06, wander: 0.42, level: 1, wood: { a: '#3f2a1e', b: '#96684a' } },
      { tag: 'sub', on: 'limb', n: 5, place: 'random', t: [0.32, 1.0], spread: 0.95, lift: 0.2, len: [1.5, 2.9], rOf: 0.55, r1: 0.014, segs: 3, sides: 3, strength: 0.12, wander: 0.3, level: 2, wood: { a: '#3f2a1e', b: '#96684a' } },
    ],
    // (FLORA CONIFERS: the game's maker asked for the pines' crowns rebuilt as needles (his FL-9); every limb, side branch and the
    // leader's top ends in tufts of short shoots, each shoot a bottle-brush of short blue-green needles on its own twig, the
    // tufts turned up, sky between them. After TreeGen Studio's pine sprays (MIT): needles sit on real shoots, nothing floats)
    foliage: [{ type: 'brush', on: [{ tag: 'limb', t: 1, s: 1.2, shoots: 5 }, { tag: 'limb', n: 3, t: [0.4, 0.9], s: 1.0 }, { tag: 'sub', t: 1, s: 1.15, shoots: 5 }, { tag: 'sub', t: 0.55, s: 0.9 }, { tag: 'sub', t: 0.3, s: 0.8, prob: 0.6 }, { tag: 'trunk', t: 1, s: 1.25, shoots: 5 }, { tag: 'trunk', n: 2, t: [0.9, 0.98], s: 1.0 }],
      shoots: 4, len: [1.0, 1.4], spread: 0.75, up: 0.75, wide: 0.95, cross: 2, sink: 0.12, first: [0.04, 0.3], full: 0.35, cells: ['needlesShort'], mapCells: ['pine'] }] },
  // FIR, Mathwood's "pine" (FLORA NEW 1: the game's maker liked Mathwood's pine and asked for the library's to be like it,
  // and as dark): a tall narrow spire on a straight dark trunk bare at its foot; long thin limbs all the way up in loose
  // whorls, the low ones long and sloping down, shorter and rising toward the top; along each limb and its side twigs,
  // flat sprays of deep green needles, sky between them; a dense top
  { id: 'fir', label: 'Fir (Mathwood\'s pine)', family: 'Conifers', height: 22,
    crown: { c: [0, 12.6, 0], r: [4.6, 9.4, 4.6] },
    wood: { bark: 'plates', a: '#1a1410', b: '#4c4038' },
    leaf: { a: '#0e2a10', b: '#3e7628', c: '#2e2418' },
    axes: [{ tag: 'trunk', len: 21.4, r0: 0.34, r1: 0.025, flare: 1.4, segs: 8, strength: 0.4, wander: 0.012, stopAt: 0.55 }],
    // (rings of long drooping branch sprays, four or five to a ring, far apart, so sky and the trunk show between them;
    // only the very top is a dense spire)
    foliage: [{ type: 'tiers', y0: 5.0, top: 21.8, reach: 5.8, per: 5, step: [0.62, 0.9], stop: 0.6, gaps: 0.12, pitch: [-0.22, 0.3], droop: 1.15, wide: 0.85, curtain: false, cells: ['spruce', 'spruce2'], coreCell: 'spruceTop', cores: [[16.5, 22.0, 2.0, 2, 1], [7.0, 17.5, 2.6, 2, 0.35]] }] },
  // PONDEROSA PINE, rebuilt (FLORA CONIFERS) to the game's maker's illustration (reference/flora/ponderosa_his): a tall straight
  // trunk bare for nearly half its height, in big orange plates of bark; open, uneven tiers of limbs that leave the trunk a
  // little below level and turn up at their ends, each ending in long needle tufts; a rounded top. The old crown (spray
  // cards of curled boughs) is kept as its own tree, the round-crowned tree, as the game's maker suggested.
  { id: 'ponderosa', label: 'Ponderosa pine', family: 'Conifers', height: 26, quality: { potato: 660, normal: 2750 }, youngReach: 0.7,
    crown: { c: [0, 17.6, 0], r: [7.4, 8.4, 7.4], outer: 0.5 },
    // (FLORA BARK FIX: its bark back to the red-brown of his illustration: at 10 m it drew a strong orange, three times as
    // saturated as the trunk in his picture; it was #2e1a12 / #b4703f)
    // (FLORA ANSWERS, the game's maker: "it would be cool if they came in varying tints in a range in between those ... or
    // ... used a layer of noise to mix the colors over the trunk": each tree its own place between the red-brown above and
    // the bright orange it was (#b4703f), the two mixed over a trunk in patches a hand to a forearm across: `patch`)
    wood: { bark: 'plates', a: '#2c1b15', b: '#8b604b', patch: { b: '#b4703f' } },
    leaf: { a: '#1d3a22', b: '#6e9440', c: '#5a3a26' },
    light: { lump: 0.25, mix: 0.35, dark: 0.75 },
    axes: [
      { tag: 'trunk', len: 25.5, r0: 0.5, r1: 0.06, flare: 1.5, segs: 10, strength: 0.4, wander: 0.02, lean: [0, 0.03] },
      { tag: 'stub', on: 'trunk', n: 6, place: 'random', arrange: 'random', t: [0.2, 0.4], el: [-0.2, 0.2], len: [0.3, 0.8], r0: 0.05, r1: 0.012, segs: 2, strength: 0.0, wander: 0.2, level: 2, at: 0.6, bare: true, wood: { bark: 'fibre', a: '#3a332c', b: '#6e665c' } },
      // (the limbs in loose whorls, four or so to a tier, a tier every metre or two: below level at their foot, their ends
      // turning up; long low down, short toward the rounded top)
      { tag: 'limb', on: 'trunk', n: 28, arrange: 'whorl', per: 3, tJitter: 0.6, azJitter: 0.9, t: [0.4, 0.985], young: 0.4, el: [-0.3, 0.0], elRamp: [0, 0.75, 2], len: [5.6, 8.0], lenProfile: [0.9, 1, 1, 0.92, 0.8, 0.64, 0.46, 0.28], r0: 0.11, r1: 0.03, segs: 5, sides: 4, strength: 0.11, wander: 0.18, level: 1, wood: { a: '#3a2418', b: '#8a5a3a' } },
      { tag: 'sub', on: 'limb', n: 4, place: 'random', t: [0.3, 1.0], spread: 0.75, lift: 0.4, len: [0.9, 1.9], rOf: 0.6, r1: 0.015, segs: 2, sides: 3, strength: 0.3, wander: 0.2, level: 2, wood: { a: '#3a2418', b: '#8a5a3a' } },
    ],
    // (every limb and side branch ends in a bunch of upturned shoots, each an open foxtail of long needles in threes
    // (the `needles` picture: three shoots off a twig), so a tier reads as rounded pads of tufts with sky between)
    foliage: [{ type: 'brush', on: [{ tag: 'sub', t: 1 }, { tag: 'limb', t: 1, s: 1.25, shoots: 5 }, { tag: 'limb', n: 2, t: [0.45, 0.85], s: 1.0 }, { tag: 'trunk', t: 1, s: 1.3, shoots: 5 }],
      shoots: 4, len: [1.5, 2.0], spread: 0.4, up: 0.95, wide: 0.9, full: 0.35, cross: 2, sink: 0.15, first: [0.04, 0.3], cells: ['needles'], mapCells: ['ponderosa'] }] },
  { id: 'juniper', label: 'Rocky Mountain juniper', family: 'Conifers', height: 4.6,
    // a dense ragged egg of cord-like scale leaves down nearly to the ground, shreddy red-brown bark glimpsed at the foot
    crown: { c: [0, 2.45, 0], r: [1.5, 2.35, 1.5], outer: 0.75 },
    wood: { bark: 'fibre', a: '#2c2723', b: '#867c71' },
    leaf: { a: '#2b4636', b: '#6f8d68', c: '#7f93b4' },
    light: { lump: 0.12 },
    axes: [
      { tag: 'trunk', len: 3.6, r0: 0.16, r1: 0.03, flare: 1.5, segs: 6, strength: 0.3, wander: 0.07, lean: [0, 0.08] },
      { tag: 'limb', on: 'trunk', n: 16, t: [0.08, 0.9], el: [0.5, 1.0], len: [0.8, 1.5], lenRamp: [1, 0.5], r0: 0.045, r1: 0.01, segs: 3, strength: 0.25, wander: 0.2, level: 2 },
    ],
    foliage: [
      { type: 'clumps', column: { n: 68, y: [0.42, 4.3], profile: [0.66, 0.96, 1, 0.86, 0.7, 0.54, 0.4, 0.27, 0.15], radius: 1.5, reach: [0.42, 0.86], rBy: [0.42, 0.26, 0.62], lumps: 0.24 }, count: 9, size: 0.66, aspect: 1.2, upright: true, flat: 1.25, cells: ['scale'], backCell: 'scale', backAo: 0.42 },
      { type: 'clumps', on: [{ tag: 'trunk', t: 1, up: 0.5 }], r: 0.3, count: 6, size: 0.5, aspect: 1.5, upright: true, flat: 1.8, cells: ['scale'], backing: false },
      { type: 'heart', n: 8, cell: 'scale', w: 0.9, h: 0.8, ao: 0.5 },
    ] },
  // ---------------------------------------------------------------- more conifers (FLORA CONIFERS, from the game's maker's Plant list)
  // GIANT SEQUOIA: a huge red-brown trunk, fluted and buttressed at its foot, bare for a third of its height; short limbs
  // high up that droop and turn up at their ends, a few heavy elbowed ones; dense rounded clumps of cord-like scale
  // foliage, a narrow spire when young, rounder when old
  { id: 'sequoia', label: 'Giant sequoia', family: 'Conifers', height: 44, girth: 1.8, youngReach: 0.8, quality: { potato: 640 },
    crown: { c: [0, 29, 0], r: [7.0, 15.0, 7.0], outer: 0.6 },
    wood: { bark: 'oak', a: '#4a1e12', b: '#b4643c' },
    leaf: { a: '#24401e', b: '#88a258', c: '#5a3a26' },
    light: { lump: 0.18, mix: 0.4, dark: 0.75 },
    axes: [
      { tag: 'trunk', len: 43, r0: 2.3, r1: 0.14, flare: 1.7, flareH: 7, segs: 12, strength: 0.4, wander: 0.012, ribs: 12, ribDepth: 0.07, roots: 6, sides: 14 },
      { tag: 'limb', on: 'trunk', n: 40, place: 'random', t: [0.36, 0.985], young: 0.08, el: [-0.55, -0.2], elRamp: [0, 0.75, 1.6], len: [4.2, 6.0], lenProfile: [0.8, 1, 1, 0.95, 0.85, 0.68, 0.48, 0.26], r0: 0.16, r1: 0.04, segs: 4, sides: 4, strength: 0.16, wander: 0.18, level: 1, wood: { a: '#4a2418', b: '#9a5a3a' } },
      { tag: 'limb', on: 'trunk', n: 3, place: 'random', t: [0.45, 0.7], el: [-0.1, 0.25], len: [5.0, 6.5], r0: 0.38, r1: 0.08, segs: 5, sides: 5, strength: 0.18, elbow: 0.45, wander: 0.15, level: 1, keep: true, wood: { a: '#4a2418', b: '#9a5a3a' } },
      { tag: 'sub', on: 'limb', n: 3, place: 'random', t: [0.35, 1.0], spread: 0.8, lift: 0.4, len: [1.0, 1.9], rOf: 0.55, r1: 0.015, segs: 2, sides: 3, strength: 0.25, wander: 0.2, level: 2, wood: { a: '#4a2418', b: '#9a5a3a' } },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, s: 1.2 }, { tag: 'limb', t: 0.6, s: 0.9, prob: 0.7 }, { tag: 'sub', t: 1 }, { tag: 'trunk', t: 1, s: 1.4 }, { tag: 'trunk', n: 3, t: [0.9, 0.98], s: 1.1 }], apart: 0.9,
      r: [0.9, 1.3], count: 7, byRadius: 1.1, size: 1.7, flat: 0.8, upBias: 0.15, full: 0.3, cells: ['sequoia'], backCell: 'sequoia', backSize: 1.6, backAo: 0.45 }] },
  // ITALIAN CYPRESS: a narrow dark-green column four or five times as tall as wide, dense to the ground, pointed at the
  // top; its branches all turn straight up beside the trunk, so nothing shows but fine scale-leaf sprays
  { id: 'cypress', label: 'Italian cypress', family: 'Conifers', height: 16,
    crown: { c: [0, 8.2, 0], r: [1.3, 8.0, 1.3], outer: 0.8 },
    wood: { bark: 'fibre', a: '#2e2620', b: '#7a6e62' },
    leaf: { a: '#162e1a', b: '#557a40', c: '#2e2418' },
    light: { lump: 0.1, mix: 0.4, dark: 0.7 },
    axes: [
      { tag: 'trunk', len: 15.2, r0: 0.22, r1: 0.03, flare: 1.4, segs: 8, strength: 0.4, wander: 0.01 },
      { tag: 'limb', on: 'trunk', n: 30, t: [0.05, 0.94], el: [1.05, 1.35], len: [1.2, 2.4], lenRamp: [1, 0.45], r0: 0.035, r1: 0.008, segs: 3, strength: 0.3, wander: 0.1, level: 2 },
    ],
    foliage: [
      { type: 'clumps', column: { n: 130, y: [0.7, 15.9], profile: [0.62, 0.86, 0.97, 1, 0.97, 0.88, 0.74, 0.56, 0.37, 0.18, 0.04], radius: 1.25, reach: [0.25, 0.6], rBy: [0.44, 0.28, 0.5], lumps: 0.05 }, count: 8, size: 0.62, aspect: 1.5, upright: true, flat: 1.45, cells: ['cypress'], backCell: 'cypress', backAo: 0.4 },
      { type: 'clumps', on: [{ tag: 'trunk', t: 1, up: 0.1 }], r: 0.12, count: 3, size: 0.4, aspect: 2.2, upright: true, flat: 1.8, cells: ['cypress'], backing: false },
      { type: 'heart', n: 18, cell: 'cypress', w: 0.8, h: 0.3, ao: 0.55 },          // (short heart cards: a tall one, leaning, stood out of the narrow column as a dark sliver)
    ] },
  // CEDAR OF LEBANON: a massive trunk and great level limbs in wide flat tiers, the crown broader than tall when old, its
  // top flat; the needles in tufts on short spurs, so each tier is a flat blue-green plate seen from the side as a shelf
  // (its foliage is the spruce's needle sprays laid flat: a picture of its own, a spray with leafy edges, read as oak or holly)
  { id: 'cedar', label: 'Cedar of Lebanon', family: 'Conifers', height: 24, youngReach: 0.75, quality: { potato: 640 }, floor: { cards: 0.07 },
    crown: { c: [0, 13, 0], r: [8.5, 10.5, 8.5], outer: 0.5 },
    wood: { bark: 'plates', a: '#2a2622', b: '#6e665e' },
    leaf: { a: '#30503e', b: '#8aaa8c', c: '#3a2e24' },
    light: { lump: 0.25, mix: 0.4, dark: 0.75 },
    axes: [
      { tag: 'trunk', len: 23, r0: 0.8, r1: 0.06, flare: 1.8, segs: 9, strength: 0.3, wander: 0.04, lean: [0, 0.05] },
      { tag: 'limb', on: 'trunk', n: 18, arrange: 'whorl', per: 3, tJitter: 0.35, azJitter: 0.7, t: [0.12, 0.97], young: 0.2, el: [-0.04, 0.1], len: [8.0, 10.0], lenProfile: [1, 0.92, 0.8, 0.66, 0.5, 0.36, 0.22, 0.1], r0: 0.28, r1: 0.05, segs: 4, sides: 4, strength: 0.02, wander: 0.14, sag: [0.05, 0.15], level: 1, keep: true, wood: { a: '#2e2824', b: '#6a6058' } },
      { tag: 'sub', on: 'limb', n: 6, even: true, t: [0.2, 1.0], spread: 0.7, lift: 0.05, len: [1.6, 3.0], rOf: 0.5, r1: 0.012, segs: 2, sides: 3, strength: 0.02, wander: 0.15, level: 2, wood: { a: '#2e2824', b: '#6a6058' } },
    ],
    // (plates: flat lumps of cards turned up, so a tier is a level shelf from the side and a mat from above)
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, s: 1.2 }, { tag: 'limb', n: 3, t: [0.3, 0.9], s: 1.0 }, { tag: 'sub', t: 1 }, { tag: 'sub', t: 0.5, s: 0.85, prob: 0.6 }, { tag: 'trunk', t: 1, s: 0.7 }], apart: 1.0,
      r: [1.2, 1.7], count: 7, byRadius: 1.3, size: 1.9, flat: 0.16, upBias: 2.5, turn: 0.35, full: 0.35, cells: ['spruce', 'spruce2'], backCell: 'spruce', backSize: 1.1, backAo: 0.55 }] },
  // PINYON PINE: a short, round desert pine, often several trunks from the ground, crooked grey-brown limbs low down and a
  // dense dark-green crown of short stiff needles to near the ground
  { id: 'pinyon', label: 'Pinyon pine', family: 'Conifers', height: 6.5, girth: 1.6, youngReach: 0.85,
    crown: { c: [0, 3.3, 0], r: [3.8, 2.8, 3.8], outer: 0.6 },
    wood: { bark: 'plates', a: '#3e2e22', b: '#8a6c52' },
    leaf: { a: '#1c3020', b: '#5e7848', c: '#4a3626' },
    light: { lump: 0.22, mix: 0.4, dark: 0.75 },
    axes: [
      { tag: 'stem', n: [2, 3], ring: 0.2, out: [0.3, 0.6], len: [3.4, 4.6], r0: [0.2, 0.28], r1: 0.04, segs: 6, strength: 0.08, wander: 0.42, level: 0, keep: true, at: 0, flare: 1.4 },
      { tag: 'limb', on: 'stem', n: 8, place: 'random', t: [0.15, 1.0], young: 0.3, el: [-0.1, 0.4], len: [2.2, 3.4], lenRamp: [1, 0.5], r0: 0.06, r1: 0.014, segs: 4, sides: 4, strength: 0.15, wander: 0.3, level: 1 },
      { tag: 'sub', on: 'limb', n: 3, place: 'random', t: [0.35, 1.0], spread: 0.8, lift: 0.4, len: [0.5, 1.0], rOf: 0.6, r1: 0.008, segs: 2, sides: 3, strength: 0.25, wander: 0.25, level: 2 },
    ],
    foliage: [{ type: 'brush', on: [{ tag: 'sub', t: 1 }, { tag: 'sub', t: 0.5, s: 0.85, prob: 0.6 }, { tag: 'limb', t: 1, s: 1.15, shoots: 6 }, { tag: 'limb', n: 2, t: [0.4, 0.85], s: 0.95 }, { tag: 'stem', t: 1, s: 1.2, shoots: 6 }],
      shoots: 5, len: [0.75, 1.0], spread: 0.85, up: 0.6, wide: 0.95, cross: 2, sink: 0.12, first: [0.04, 0.3], full: 0.35, cells: ['needlesShort'], mapCells: ['pine'] }] },
  // EUROPEAN LARCH: a cone of level limbs on a straight trunk, their ends turning up and their side twigs hanging, each twig
  // set with soft rosettes of short bright needles; gold in autumn, and then the needles fall (the only conifer here that
  // loses them: `leaf.autumn.drop`, see inAutumn below)
  { id: 'larch', label: 'European larch', family: 'Conifers', height: 24, quality: { potato: 640, normal: 2700, gaming: 6400 }, floor: { strands: 0.12 },          // (its many strands held to what a broadleaf tree costs)
    crown: { c: [0, 12.5, 0], r: [7.0, 11.0, 7.0], outer: 0.6 },
    wood: { bark: 'plates', a: '#3a2218', b: '#8e5c44' },
    leaf: { a: '#3a6a24', b: '#b0d060', c: '#5a3a26', autumn: { turn: 0.5, a: '#b8720e', b: '#f8c838', drop: [0.55, 1] } },
    light: { lump: 0.15, mix: 0.4, dark: 0.7 },
    wind: { sway: 1, flutter: 0, beat: 1.4 },
    axes: [
      { tag: 'trunk', len: 23.5, r0: 0.4, r1: 0.03, flare: 1.5, segs: 10, strength: 0.4, wander: 0.03 },
      { tag: 'limb', on: 'trunk', n: 32, place: 'random', t: [0.16, 0.985], young: 0.4, el: [-0.4, -0.05], elRamp: [0, 0.8, 1.5], len: [5.6, 7.4], lenProfile: [1, 0.97, 0.9, 0.78, 0.64, 0.48, 0.32, 0.16], r0: 0.07, r1: 0.015, segs: 4, sides: 4, strength: 0.12, wander: 0.2, level: 1, wood: { a: '#3a2a20', b: '#7a6050' } },
      { tag: 'sub', on: 'limb', n: 3, place: 'random', t: [0.3, 0.9], spread: 0.8, lift: 0.25, len: [1.0, 2.0], rOf: 0.55, r1: 0.008, segs: 2, sides: 3, strength: 0.2, wander: 0.2, level: 2, wood: { a: '#3a2a20', b: '#7a6050' } },
      // (the hanging twigs, from along the limbs and their side branches, each set with its rosettes of soft needles)
      { tag: 'drip', on: 'limb', n: 8, even: true, t: [0.1, 1.02], spread: 0.35, lift: 0, pull: 'down', strength: 0.7, len: [1.4, 2.6], clear: 0.5, r0: 0.006, r1: 0.002, segs: 3, wander: 0.05, level: 3, at: 0.02, full: 0.45, min: 2, hang: true, tube: false, bend: 0.7, swing: 1.6 },
      { tag: 'drip', on: 'sub', n: 4, even: true, t: [0.2, 1.05], spread: 0.35, lift: 0, pull: 'down', strength: 0.7, len: [1.0, 1.8], clear: 0.5, r0: 0.005, r1: 0.002, segs: 3, wander: 0.05, level: 3, at: 0.15, full: 0.6, hang: true, tube: false, bend: 0.7, swing: 1.6 },
    ],
    map: { stars: { droop: 1.0, droopTop: 1.8 } },          // (far off, its soft cone as folded star tiers, as a fir's: its short strands, a few and wide, left it a bare pole)
    foliage: [{ type: 'strands', on: 'drip', cell: 'larch', width: [1.2, 1.6], turn: 0.8 }] },
  // ---------------------------------------------------------------- palms, ferns and cycads
  { id: 'cycad', label: 'Sago cycad', family: 'Palms, ferns and cycads', height: 1.9, seedling: 0.3, trunkLate: [0.15, 0.6],
    // a stout barrel armoured with a spiral of old leaf bases, a rosette of stiff comb-like fronds, the young ones upright
    wood: { bark: 'scales', a: '#2a1e15', b: '#6f553a', scaleA: '#2c2017', scaleB: '#7a5c3c', cut: '#8f7850', scaleBark: 'fibre' },
    leaf: { a: '#17401b', b: '#3f7a2a', c: '#3a2a1c', gloss: 0.5 },
    light: { lump: 0.22, mix: 0.4, dark: 0.75 },
    wind: { sway: 0.5, flutter: 0.4 },          // (stiff comb-like fronds)
    axes: [
      { tag: 'trunk', len: 0.8, youngLen: 0.12, r0: 0.18, r1: 0.15, bulge: 0.3, flare: 1.2, roots: 0, flareH: 1.2, segs: 5, sides: 12, strength: 0.4, wander: 0.015, lean: [0, 0.05], cap: 0.5 },
      { tag: 'frond', on: 'trunk', n: 34, min: 5, t: [0.965, 1], surface: 0.5, azJitter: 0.7, el: [-0.02, 0.22], elRamp: [-0.1, 1.25, 1.7], len: [1.05, 1.3], lenRamp: [1, 0.8, 2], tube: false, segs: 9, strength: 0.0, sag: [0.05, 0.085], wander: 0.012, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'cycad', width: [0.38, 0.44], fold: 0.3, roll: 0.12 },
      { type: 'armour', on: 'trunk', n: 170, t: [0.02, 1.0], w: [0.075, 0.092], h: [0.06, 0.075], lift: [0.026, 0.036], tilt: [0.55, 0.15], topGrow: 0.6, topLift: 0.1 },
    ] },
  { id: 'groundFern', label: 'Lady fern', family: 'Palms, ferns and cycads', height: 0.95, seedling: 0.2,
    leaf: { a: '#27551f', b: '#6c9a36', c: '#4a3a22', through: 0.7 },
    wood: { bark: 'fibre', a: '#3a2a1c', b: '#5a4630' },
    light: { lump: 0.25, mix: 0.45, dark: 0.8 },
    axes: [
      { tag: 'crown', len: 0.015, r0: 0.04, r1: 0.03, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'frond', on: 'crown', n: 19, min: 5, t: 1, azJitter: 0.8, el: [-0.05, 0.3], elRamp: [0.2, 1.2], len: [0.6, 1.15], lenRamp: [1, 0.7, 2], tube: false, segs: 8, strength: 0, sag: [0.09, 0.18], wander: 0.05, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [{ type: 'frond', on: 'frond', cell: 'fern', width: [0.3, 0.36], fold: 0.22, roll: 0.3 }] },
  { id: 'treeFern', label: 'Tree fern', family: 'Palms, ferns and cycads', height: 4.6, seedling: 0.22, trunkLate: [0.3, 0.8],
    // a dark fibrous trunk rough with old stalk stubs, a wide umbrella of big lacy fronds, a skirt of dead brown ones
    wood: { bark: 'fibre', a: '#1e1611', b: '#5a4330', scaleA: '#241a13', scaleB: '#5e4631', cut: '#7a6044', scaleBark: 'fibre' },
    leaf: { a: '#22501e', b: '#659436', c: '#4a3a22', through: 0.7 },
    light: { lump: 0.2, mix: 0.45, dark: 0.8 },
    axes: [
      { tag: 'trunk', len: 3.2, youngLen: 0.08, r0: 0.2, r1: 0.15, flare: 1.25, segs: 6, sides: 10, strength: 0.3, wander: 0.03, lean: [0.02, 0.1], cap: 0.4 },
      { tag: 'frond', on: 'trunk', n: 22, min: 5, t: [0.96, 1], surface: 0.7, azJitter: 0.6, el: [0.0, 0.2], elRamp: [0.0, 0.95, 1.3], len: [2.5, 3.2], lenRamp: [1, 0.72, 2], tube: false, segs: 10, strength: 0, sag: [0.09, 0.14], wander: 0.02, level: 1, at: 0, full: 0.7 },
      { tag: 'dead', on: 'trunk', n: 7, t: [0.9, 0.97], el: [-0.9, -0.5], len: [1.1, 1.7], tube: false, segs: 6, strength: 0, sag: [0.1, 0.16], wander: 0.05, level: 1, at: 0.6 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'fern', width: [0.95, 1.15], fold: 0.2, roll: 0.25 },
      { type: 'frond', on: 'dead', cell: 'fern', width: [0.4, 0.55], fold: 0.5, roll: 0.5, leaf: { a: '#4a3320', b: '#8a6a3c', c: '#4a3a22' } },
      { type: 'armour', on: 'trunk', n: 70, t: [0.3, 1.0], w: [0.06, 0.08], h: [0.1, 0.16], lift: [0.03, 0.05], tilt: [0.2, 0.1], topGrow: 0.5, topLift: 0.4 },
    ] },
  { id: 'horsetail', label: 'Giant horsetail', family: 'Palms, ferns and cycads', height: 3.4, seedling: 0.12, map: { stems: true },
    // a clump of green jointed stems, a ring of thin branchlets at every joint, a spore cone on the tallest
    wood: { bark: 'stem', a: '#6a9440', b: '#4a3a22' },
    leaf: { a: '#3f7a2c', b: '#8fbf4a', c: '#b89a5c' },
    light: { lump: 0.2, mix: 0.4, dark: 0.7 },
    wind: { sway: 1, flutter: 0.6 },
    axes: [{ tag: 'stem', n: 9, ring: [0.3, 0.5], out: [0.02, 0.2], len: [1.5, 3.4], r0: [0.022, 0.03], r1: 0.008, segs: 7, sides: 6, strength: 0.25, wander: 0.03, joints: 20, keep: true, at: 0, full: 0.8 }],
    foliage: [
      { type: 'fans', on: 'stem', n: 19, t: [0.16, 0.97], radius: [0.27, 0.08], pow: 0.9, rise: 0.62, cell: 'whorl' },
      { type: 'cross', on: 'stem', t: 1, along: true, n: 2, cells: ['cone'], sub: [0.52, 0, 0.96, 1], w: 0.075, h: 0.2, lean: 0, root: 0, sink: 0.1, upNormals: 0.2, at: 0.75, leaf: { a: '#4f4028', b: '#8a6e42', c: '#8a6e42' } },
    ] },
  { id: 'palm', label: 'Coconut palm', family: 'Palms, ferns and cycads', height: 9.5, quality: { normal: 673, gaming: 1607 }, nuts: { n: 8, r: 0.18, a: '#4e6a1c', b: '#a8a83a' }, seedling: 0.2, trunkLate: [0.3, 0.8],
    // a slender grey ringed trunk that leans and curves up, a swollen foot, a crown of long arching feather fronds
    wood: { bark: 'rings', a: '#8e7e68', b: '#bcad94', scaleA: '#4a3a28', scaleB: '#8a6d48', cut: '#a58a60', scaleBark: 'fibre' },
    leaf: { a: '#2a5a20', b: '#7fae35', c: '#4a3a22', gloss: 0.4, through: 0.35 },
    light: { lump: 0.25, mix: 0.4, dark: 0.7 },
    wind: { sway: 1, flutter: 0.7 },
    axes: [
      { tag: 'trunk', len: 7.4, youngLen: 0.1, r0: 0.22, r1: 0.13, flare: 1.9, flareH: 4.5, roots: 0, segs: 9, sides: 9, strength: 0.03, wander: 0.02, lean: [0.4, 0.62], cap: 0.6 },          // (FLORA PALMS: thicker at the foot, warmer, and leaning: a coconut palm almost always leans)
      { tag: 'frond', on: 'trunk', n: 28, min: 5, t: [0.985, 1], surface: 0.7, azJitter: 0.5, el: [0.0, 0.2], elRamp: [-0.5, 1.25, 1.3], len: [3.8, 5.4], lenRamp: [1, 0.8, 2], tube: false, segs: 10, strength: 0, sag: [0.15, 0.24], wander: 0.02, level: 1, at: 0, full: 0.7 },
      { tag: 'dead', on: 'trunk', n: 7, t: [0.95, 0.985], surface: 0.8, azJitter: 1.5, el: [-1.15, -0.7], len: [2.2, 3.0], tube: false, segs: 6, strength: 0, sag: [0.08, 0.14], wander: 0.04, level: 1, at: 0.6 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'palm', width: [1.2, 1.4], fold: 0.85, roll: 0.3 },
      { type: 'frond', on: 'dead', cell: 'palm', width: [0.8, 1.1], fold: 0.7, roll: 0.5, leaf: { a: '#57432a', b: '#9a7e4c', c: '#4a3a22' } },
      { type: 'armour', on: 'trunk', n: 22, t: [0.9, 1.0], w: [0.1, 0.13], h: [0.22, 0.32], lift: [0.05, 0.08], tilt: [0.25, 0.2], topGrow: 0.2, topLift: 0.3 },
    ] },
  // ---------------------------------------------------------------- shrubs, cactus, flowers
  { id: 'sagebrush', label: 'Big sagebrush', family: 'Shrubs', height: 1.2, seedling: 0.15,
    // a few twisted woody stems from one root, bare low down, forking and forking again out to the edge of the bush; a
    // sprig of silver leaves on every twig end and a darker layer behind them, so the gaps between the clumps are shadow.
    // (FLORA 7: every sprig on a twig of its own wood. Before, half the sprigs were set over a shell round the crown and
    // a straight stick drawn to each from the nearest stem, so sticks poked out of the bush and the sprigs looked
    // pinned on; now the stems fork once more and their twigs reach the edge, so the leaves are where the wood ends.)
    crown: { c: [0, 0.55, 0], r: [0.95, 0.5, 0.95] },
    wood: { bark: 'fibre', a: '#3d342c', b: '#857868' },
    leaf: { a: '#43534b', b: '#8f9f94', c: '#5b4e40', mute: 0 },
    wind: { sway: 1, flutter: 0.45 },          // (stiff little silver sprigs: they hardly flutter; FLORA 7)
    axes: [
      { tag: 'stem', n: 7, ring: 0.06, out: [0.6, 1.25], len: [0.34, 0.5], r0: [0.02, 0.028], r1: 0.014, segs: 3, strength: 0.1, wander: 0.24, level: 1, keep: true, at: 0, sides: 5 },
      { tag: 'fork', on: 'stem', n: 3, even: true, t: [0.45, 1.0], spread: 0.9, lift: 0.5, len: [0.32, 0.48], rOf: 0.7, r1: 0.007, segs: 3, strength: 0.08, wander: 0.26, level: 2, sides: 3, keep: true },
      { tag: 'twig', on: 'fork', n: [3, 4], even: true, t: [0.3, 1.0], spread: 1.0, lift: 0.35, len: [0.18, 0.32], rOf: 0.7, r1: 0.0035, segs: 2, strength: 0.08, wander: 0.2, level: 3, sides: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'twig', t: 0.5, prob: 0.4, s: 0.85 }], apart: 0.085, twigWood: { bark: 'fibre', a: '#5a5148', b: '#8f8576' },
      r: [0.1, 0.16], count: 9, size: 0.24, spray: true, flat: 0.8, upBias: 0.35, cells: ['sage'], backCell: 'sage', backSize: 1.9, backAo: 0.38 }] },          // (spray: each sprig's own painted stalk at its twig's end, the sprig reaching out from it; they were turned any way, so the stalks stuck out into the air)
  { id: 'saguaro', label: 'Saguaro cactus', family: 'Desert', height: 9.2, seedling: 0.012, girth: 0.35, map: { stems: true },
    // a tall ribbed column with a rounded top, a few arms that leave level and turn straight up, spines down every rib
    wood: { bark: 'cactus', a: '#5b7650', b: '#e3dab6' },
    leaf: { a: '#3b2a14', b: '#f0c83a', c: '#f6f1dc' },
    light: { dark: 0.5 },
    wind: { sway: 0.05, flutter: 0 },          // (a cactus hardly moves)
    axes: [
      { tag: 'trunk', len: 8.6, r0: 0.3, r1: 0.25, bulge: 0.14, flare: 1.14, flareH: 1.6, segs: 10, ribs: 16, ribDepth: 0.17, strength: 0.5, wander: 0.008, lean: [0, 0.02], cap: 0.75 },
      { tag: 'arm', on: 'trunk', n: [3, 5], place: 'random', t: [0.24, 0.44], surface: 0.9, el: [-0.04, 0.1], elbow: 0.14, len: [3.2, 5.4], rOf: [0.68, 0.86], r1: 0.2, bulge: 0.08, segs: 12, ribs: 13, ribDepth: 0.17, strength: 0.3, wander: 0.01, cap: 0.75, level: 1, keep: true, at: 0.55, full: 0.95, sides: 10 },
    ],
    foliage: [
      { type: 'face', on: 'arm', cell: 'bloom', size: [0.2, 0.26], nod: [0.2, 0.6], at: 0.9, cup: 0.1 },
      { type: 'face', on: 'trunk', cell: 'bloom', size: [0.22, 0.28], nod: [0.3, 0.7], at: 0.9, cup: 0.1 },
    ] },
  { id: 'sunflower', label: 'Sunflower', family: 'Grass and flowers', height: 2.1, seedling: 0.035,
    // a tall rough stalk, big heart-shaped leaves drooping from long stalks of their own, one great nodding head: a raised
    // seed disc in a ring of petals that tilt and overlap, a green cup of bracts behind
    wood: { bark: 'fibre', a: '#4c7434', b: '#8cad5a' },
    leaf: { a: '#2c5a1e', b: '#5f9430', c: '#3d5a22' },
    light: { lump: 0.3, mix: 0.3, dark: 0.55 },
    wind: { sway: 1, flutter: 1 },          // (FLORA 7: its leaves' gentle turning on their stalks is the look every plant's leaves now have)
    axes: [{ tag: 'stalk', len: 1.9, r0: 0.026, r1: 0.013, flare: 1.15, roots: 0, segs: 7, sides: 6, plain: true, strength: 0.3, wander: 0.03, lean: [0, 0.05] }],
    foliage: [
      { type: 'leaves', on: 'stalk', n: 26, t: [0.06, 0.84], cells: ['heart'], size: [0.5, 0.68], sizeRamp: [1.15, 0.7], aspect: 0.78, el: [0.1, 0.5], droop: [0.5, 0.95] },
    ],
    flowers: { flower: 'sunflower', on: ['stalk'], from: 0.72 } },          // (its head is the Flower class's: two rings of pointed rays, a broad seed disc, three rings of green bracts behind)
  // ---------------------------------------------------------------- grass tufts: three crossed cards each
  { id: 'tuftShort', label: 'Grass tuft, short', family: 'Grass and flowers', height: 0.3, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3d6a22', b: '#8fb03c', c: '#b9a15c' }, wind: { sway: 1, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftShort'], w: [0.5, 0.6], h: [0.3, 0.36], lean: [0.1, 0.25], sink: 0.07 }] },
  { id: 'tuftTall', label: 'Grass tuft, tall', family: 'Grass and flowers', height: 0.75, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3a6a24', b: '#86ad3c', c: '#b9a15c' }, wind: { sway: 1, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftTall'], w: [0.6, 0.7], h: [0.7, 0.82], lean: [0.1, 0.25], sink: 0.07 }] },
  { id: 'tuftDry', label: 'Grass tuft, dry', family: 'Grass and flowers', height: 0.7, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#7c7434', b: '#d1bd6c', c: '#d9c68a' }, wind: { sway: 1, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftDry'], w: [0.58, 0.68], h: [0.66, 0.78], lean: [0.1, 0.25], sink: 0.07 }] },
  { id: 'tuftSeed', label: 'Grass tuft, gone to seed', family: 'Grass and flowers', height: 0.8, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#45702a', b: '#93b043', c: '#d6bd76' }, wind: { sway: 1, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftSeed'], w: [0.62, 0.72], h: [0.74, 0.86], lean: [0.1, 0.22], sink: 0.07 }] },
  { id: 'tuftFlower', label: 'Daisies in grass', family: 'Grass and flowers', height: 0.8, seedling: 0.3, vary: 0.25, quality: { potato: 50, normal: 190, gaming: 2600 }, light: { mix: 0.9, dark: 0.3 },
    // oxeye daisies standing thick over a low grass tuft: many slender stalks, each head a domed yellow middle in a ring
    // of broad white rays (cards at the lower tiers, petal by petal close up)
    wood: { bark: 'fibre', a: '#3c6a26', b: '#74a044' },
    leaf: { a: '#2e5a1c', b: '#5e8c30', c: '#4a6a2a' }, wind: { sway: 1, flutter: 0.6 },          // (dark green under the daisies: no straw-coloured blades)
    axes: [{ tag: 'stalk', n: 18, ring: 0.13, out: [0.05, 0.5], len: [0.36, 0.62], r0: 0.0026, r1: 0.0012, segs: 3, sides: 3, plain: true, strength: 0.14, wander: 0.1, level: 1, keep: true, at: 0.3, flare: 1 }],
    foliage: [
      { type: 'cross', n: 3, cells: ['tuftShort'], w: [0.5, 0.6], h: [0.3, 0.38], lean: [0.1, 0.22], sink: 0.07 },
      { type: 'leaves', on: 'stalk', n: 4, t: [0.1, 0.7], cells: ['lance'], size: [0.06, 0.09], aspect: 0.3, el: [0.5, 1.0], droop: 0.2 },
    ],
    flowers: { flower: 'daisy', on: ['stalk'], from: 0.5 } },
  { id: 'weedBroad', label: 'Broad-leaf weed', family: 'Grass and flowers', height: 0.28, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3f5f26', b: '#8da544', c: '#b9a15c' }, wind: { sway: 0.7, flutter: 0.5 },
    foliage: [{ type: 'cross', n: 3, cells: ['weed'], w: [0.6, 0.72], h: [0.26, 0.32], lean: [0.2, 0.4], sink: 0.07, collar: 4, collarLeaf: { a: '#27381c', b: '#4d682e', c: '#6b5c3a' } }] },
  { id: 'grassWall', label: 'Tall dark grass', family: 'Grass and flowers', height: 1.45, seedling: 0.3, vary: 0.2, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.35 },
    // big cards of tall grass, dark: stood in rows it is the wall of rank grass along the edge of bushes and woods
    leaf: { a: '#1d3318', b: '#4f6a2c', c: '#8a7a4a' }, wind: { sway: 0.9, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftTall'], w: [1.5, 1.8], h: [1.35, 1.6], lean: [0.04, 0.12], sink: 0.07 }] },
  { id: 'bracken', label: 'Bracken', family: 'Palms, ferns and cycads', height: 1.5, seedling: 0.2,
    // (from its photographs) every frond is one green stalk rising from the ground at a lean, bare for its lower part, then
    // a broad triangle of side fronds in pairs, each a small fern of its own, shorter toward the tip; the whole arching
    // over and drooping at the tips; stalks of mixed heights over a patch
    wood: { bark: 'fibre', a: '#54622f', b: '#93994f' },
    leaf: { a: '#2b3c1c', b: '#586c3a', c: '#4a3a22', through: 0.6, autumn: { a: '#70441c', b: '#b07c30' } },
    light: { lump: 0.25, mix: 0.45, dark: 0.8 },
    quality: { potato: 200, normal: 650, gaming: 2000 },
    axes: [
      { tag: 'stalk', n: 11, min: 3, ring: 0.55, lean: [0.12, 0.6], len: [0.9, 1.9], r0: 0.012, r1: 0.004, segs: 8, sides: 3, strength: 0, sag: [0.14, 0.3], wander: 0.05, level: 1, keep: true, at: 0, flare: 1 },
      { tag: 'pinna', on: 'stalk', n: 14, per: 2, tJitter: 0.12, arrange: 'ranks', frame: 'parent', t: [0.36, 0.94], el: [0.22, 0.45], len: [0.36, 0.46], lenOf: true, lenRamp: [1, 0.24, 1.1], tube: false, segs: 5, strength: 0, sag: [0.1, 0.28], wander: 0.05, level: 2, at: 0 },
    ],
    foliage: [
      { type: 'frond', on: 'pinna', cell: 'fern', width: [0.24, 0.31], fold: 0.1, roll: 0.25 },
      { type: 'frond', on: 'stalk', cell: 'fern', from: 0.8, width: [0.2, 0.26], fold: 0.1, roll: 0.2 },
    ] },
  // ---------------------------------------------------------------- flowers: every one the Flower class in a socket
  // (each set against its photographs: how many heads, how far they stand above the leaves, the leaf's own shape and colour)
  herb({ id: 'lupine', label: 'Lupine', height: 0.95, leaf: { a: '#2c641c', b: '#58a634', c: '#3d5a22' }, stalks: 9, ring: 0.1, stalk: [0.66, 0.95], r0: 0.0055, wander: 0.05, cell: 'palmate', leaves: 20, size: [0.26, 0.36], aspect: 1, el: [0.6, 1.25], droop: 0.12, stemLeaves: 10, stemAt: [0.1, 0.5], stemCell: 'palmate', stemSize: [0.17, 0.24], stemAspect: 1, flower: 'lupine' }),
  herb({ id: 'paintbrush', label: 'Indian paintbrush', height: 0.42, leaf: { a: '#2f561c', b: '#5c8a36', c: '#5a4a2a' }, stalks: 16, ring: 0.05, stalk: [0.24, 0.38], r0: 0.0024, cell: 'lance', leaves: 12, size: [0.08, 0.12], aspect: 0.24, stemLeaves: 14, stemAt: [0.06, 0.8], stemSize: [0.06, 0.1], stemAspect: 0.22, flower: 'paintbrush' }),
  herb({ id: 'balsamroot', label: 'Arrowleaf balsamroot', height: 0.5, leaf: { a: '#5c6e56', b: '#a2b294', c: '#6a6a4a' }, wood: { bark: 'fibre', a: '#5a6a4a', b: '#98a884' }, stalks: 44, ring: 0.15, out: [0.1, 0.7], stalk: [0.24, 0.36], r0: 0.0034, cell: 'arrow', leaves: 34, size: [0.3, 0.42], aspect: 0.5, el: [0.55, 1.3], droop: 0.18, flower: 'balsamroot' }),
  herb({ id: 'yarrow', label: 'Yarrow', height: 0.62, leaf: { a: '#2c4a1a', b: '#567c2e', c: '#4a4a2a' }, stalks: 7, ring: 0.05, stalk: [0.42, 0.62], r0: 0.003, sides: 2, sideAt: [0.72, 0.9], sideLen: [0.07, 0.12], cell: 'feather', leaves: 22, size: [0.16, 0.24], aspect: 0.3, stemLeaves: 11, stemSize: [0.08, 0.13], stemAspect: 0.28, flower: 'yarrow' }),
  herb({ id: 'columbine', label: 'Columbine', height: 0.55, leaf: { a: '#27481f', b: '#56843e', c: '#4a4a2a' }, stalks: 6, stalk: [0.36, 0.55], r0: 0.0022, sides: 2, sideLen: [0.07, 0.12], cell: 'trefoil', leaves: 26, size: [0.18, 0.27], aspect: 1, el: [0.55, 1.2], droop: 0.15, stemLeaves: 2, stemAt: [0.2, 0.5], stemSize: [0.07, 0.1], stemAspect: 1, flower: 'columbine' }),
  // THE THISTLE (FLORA 7): version C of the four FLORA 6 offered, the game's maker's choice ("Id go for Thistle C"): the
  // same plant as before with the C head (flower.js thistleC: a big spiny ball, few heads open, dark purple inside); its
  // leaves are cut clear of the heads, as every other flower's are, and its rosette leaves lie lower (a long one stood up
  // into the sky like a stray strip: critic, FLORA 6). Versions A, B and D are gone from the plant list (their heads stay
  // in the Flowers window); the thistle as it was before is kept, hidden, as thistleEarlier.
  herb({ id: 'thistle', label: 'Thistle', height: 1.1, leaf: { a: '#2a4620', b: '#587a40', c: '#4a4a2a' }, stalks: 4, ring: 0.06, stalk: [0.8, 1.1], r0: 0.01, wander: 0.06, sides: 5, sideAt: [0.38, 0.95], sideLen: [0.16, 0.3], cell: 'spiny', leaves: 18, size: [0.36, 0.5], aspect: 0.4, el: [0.2, 0.6], stemLeaves: 16, stemAt: [0.05, 0.9], stemSize: [0.2, 0.32], stemAspect: 0.4, sideLeaves: 4, flower: 'thistleC' }),
  { ...herb({ id: 'thistleEarlier', label: 'Thistle (earlier)', height: 1.1, leaf: { a: '#2a4620', b: '#587a40', c: '#4a4a2a' }, stalks: 4, ring: 0.06, stalk: [0.8, 1.1], r0: 0.01, wander: 0.06, sides: 5, sideAt: [0.38, 0.95], sideLen: [0.16, 0.3], cell: 'spiny', leaves: 18, size: [0.36, 0.5], aspect: 0.4, el: [0.25, 0.9], stemLeaves: 16, stemAt: [0.05, 0.9], stemSize: [0.2, 0.32], stemAspect: 0.4, sideLeaves: 4, flower: 'thistle', clear: false }), hidden: true },          // (the thistle as it was before FLORA 7, kept exactly as it was but left out of the plant list (hidden): `clear: false` leaves its leaves uncut)
  herb({ id: 'yucca', label: 'Yucca', height: 1.45, leaf: { a: '#1e4624', b: '#5e9446', c: '#6a6a4a' }, wood: { bark: 'fibre', a: '#5a7040', b: '#93a56c' }, stalks: 1, ring: 0.01, out: [0, 0.05], stalk: [1.3, 1.5], r0: 0.014, wander: 0.03, cell: 'strap', leaves: 88, size: [0.6, 0.8], aspect: 0.13, el: [0.4, 1.45], droop: 0.04, flower: 'yucca', bloomShare: 0.2, bloomAxes: ['stalk'] }),          // (FLORA NEW 1: a rich green, broad stiff leaves in a full rosette (none lying flat), toward the game's maker's Tripo yucca and his own photographs of green yuccas; fewer of them, so it costs what it did)          // (leaves half the plant's height and a rosette nearly as wide as the plant is tall, as the photographs measure; in a field only one in five has its stalk up)
  // ALOE VERA (FLORA NEW 1: the game's maker asked for one beside the yucca, with deeper greens and broad thick leaves): a
  // stemless rosette of thick fleshy leaves, broad at the foot, channelled down the middle and tapering to a point, the
  // outer ones spreading and the inner ones upright; each leaf a solid V of green, not a picture; about one plant in
  // three with its tall stalk of hanging yellow tubes
  { id: 'aloe', label: 'Aloe vera', family: 'Desert', height: 0.62, seedling: 0.2, vary: 0.15, bloomShare: 0.35, bloomAxes: ['stalk'],
    wood: { bark: 'fibre', a: '#3c5a2c', b: '#7a9a56' }, leaf: { a: '#163a1e', b: '#467a3a', c: '#7a9a70', gloss: 0.3 },
    light: { lump: 0.15, mix: 0.4, dark: 0.6 }, wind: { sway: 0.2, flutter: 0 },          // (thick fleshy leaves: nearly still)
    axes: [
      { tag: 'base', len: 0.025, r0: 0.026, r1: 0.022, flare: 1, roots: 0, segs: 1, sides: 6, strength: 0.5, wander: 0, cap: 0.5 },
      { tag: 'blade', on: 'base', n: 15, min: 4, t: [0.2, 1], surface: 0.4, azJitter: 0.5, el: [0.5, 0.8], elRamp: [0, 0.85, 1.2], len: [0.44, 0.56], lenRamp: [1, 0.72, 1.5], tube: false, segs: 5, strength: 0.05, sag: [0.02, 0.05], wander: 0.02, level: 1, at: 0, full: 0.6 },
      { tag: 'stalk', on: 'base', n: 1, t: [1, 1], el: [1.45, 1.55], len: [0.8, 0.95], r0: 0.009, r1: 0.004, segs: 4, sides: 4, strength: 0.4, wander: 0.03, level: 1, keep: true, at: 0.72, full: 0.76,          // (the stalk only comes up on a plant old enough to flower)
        wood: { bark: 'fibre', a: '#5a6a3a', b: '#9aa66a' } },
    ],
    foliage: [{ type: 'frond', on: 'blade', cell: 'strap', width: [0.13, 0.16], fold: 0.7, roll: 0.05, solid: true }],
    flowers: { flower: 'aloe', on: ['stalk'], share: 1, from: 0.75 } },
  herb({ id: 'snowdrop', label: 'Snowdrops', height: 0.16, leaf: { a: '#3a5e48', b: '#6e9a7c', c: '#4a4a2a' }, stalks: 7, ring: 0.035, stalk: [0.1, 0.145], r0: 0.0011, sag: [0.3, 0.5], cell: 'strap', leaves: 14, size: [0.07, 0.11], aspect: 0.12, el: [0.95, 1.4], droop: 0.08, flower: 'snowdrop' }),
  // (FLORA MAKER: the game's maker's pick, "both: some of each" colour: in a field or a patch, half the copies are the purple
  // violet and half the yellow, by each copy's own flower tint; one draw call)
  { ...herb({ id: 'violet', label: 'Violets', height: 0.12, leaf: { a: '#2b5a20', b: '#58923c', c: '#3d5a22' }, stalks: 10, ring: 0.035, out: [0.1, 0.7], stalk: [0.07, 0.1], r0: 0.0009, sag: [0.25, 0.45], cell: 'cordate', leaves: 36, size: [0.036, 0.055], aspect: 0.95, el: [0.4, 1.0], droop: 0.2, flower: 'violet' }), looks: [{ share: 1 }, { share: 1, flower: '#ecc21a' }] },
  herb({ id: 'marshMarigold', label: 'Marsh marigold', height: 0.32, leaf: { a: '#2e6622', b: '#64ae3a', c: '#3d5a22' }, stalks: 13, ring: 0.07, out: [0.1, 0.7], stalk: [0.12, 0.18], r0: 0.003, sides: 1, sideAt: [0.6, 0.85], sideLen: [0.05, 0.08], cell: 'kidney', leaves: 28, size: [0.11, 0.17], aspect: 1.1, el: [0.4, 1.25], droop: 0.2, stemLeaves: 2, stemAt: [0.3, 0.7], stemSize: [0.05, 0.07], stemAspect: 1.1, flower: 'marshMarigold' }),
  // (a low dense mound of short divided leaves, the heads held just clear above it: no leaf as high as a head)
  herb({ id: 'marigold', label: 'Marigold bush', height: 0.36, leaf: { a: '#274f1e', b: '#4c8832', c: '#3d5a22' }, stalks: 12, ring: 0.075, out: [0.15, 0.95], stalk: [0.2, 0.27], r0: 0.004, sides: 1, sideAt: [0.5, 0.75], sideLen: [0.07, 0.1], cell: 'pinnate', leaves: 36, size: [0.085, 0.125], aspect: 0.5, el: [0.2, 1.0], droop: 0.25, stemLeaves: 9, stemAt: [0.08, 0.6], stemSize: [0.055, 0.085], stemAspect: 0.5, stemEl: [0.05, 0.5], flower: 'marigold', share: 0.8 }),
  bush({ id: 'roseBush', label: 'Rose bush', height: 1.3, leaf: { a: '#1d3a18', b: '#3f6c2e', c: TWIG }, cells: ['roseLeaf', 'roseLeaf', 'bush'], flower: 'rose', share: 0.45, per: 2, quality: { potato: 1164, normal: 2700 } }),          // (its roses are pictures at every tier now, so the tiers are held at the leaves they had when the top tier modelled them)
  bush({ id: 'wildRose', label: 'Wild rose', height: 1.6, spread: 1.15, sag: [0.05, 0.14], leaf: { a: '#2c4a1a', b: '#588030', c: TWIG }, cells: ['roseLeaf', 'bush', 'bush2'], wood: { bark: 'oak', a: '#3a2420', b: '#7a4a40' }, flower: 'wildRose', share: 0.8, per: 3 }),
  blossomTree({ id: 'cherry', label: 'Cherry in blossom', height: 7.4, spread: 1.15, trunk: 0.38, crownY: 0.66, crownH: 0.36, el: [0.55, 1.05], limbLen: [0.42, 0.6], limbs: 7, risers: 3, wood: { bark: 'birch', a: '#5e4238', b: '#2a1c18' }, leaf: { a: '#3c6024', b: '#679236', c: TWIG, autumn: { turn: 0.6, a: '#8a2a14', b: '#e0702c' } }, flower: 'cherry', fruit: { a: '#4a0410', b: '#c4182a', card: 0.028, count: 2 }, leaves: 0.2, puff: 0.024, card: 0.04 }),          // (dark bark with pale bands; white, with fresh green leaves showing among it; a tall clear trunk, the biggest of the three)
          // (FLORA BROADLEAF 2: told apart from the apple: taller, an upright oval crown on climbing limbs, glossy red-brown bark
          // banded across; the apple is low and wide on a short crooked trunk with grey scaly bark)
  blossomTree({ id: 'apple', label: 'Apple in blossom', height: 4.5, spread: 1.75, trunk: 0.32, crownY: 0.64, crownH: 0.28, el: [0.05, 0.55], limbLen: [0.55, 0.78], risers: 2, wood: { bark: 'plates', a: '#3e3630', b: '#86786a' }, leaf: { a: '#3e6626', b: '#6a9436', c: TWIG, autumn: { turn: 0.6, a: '#8a7a1c', b: '#d8b83a' } }, flower: 'apple', fruit: { a: '#6a1a10', b: '#c8342a', card: 0.05, count: 2 }, share: 1, along: 7, gap: 0.15, leaves: 0.3, stemWood: GREEN }),          // (pink and white among young leaves)
  blossomTree({ id: 'magnolia', label: 'Magnolia', height: 5.5, girth: 2.6, spread: 1.15, trunk: 0.1, limbs: 6, el: [0.75, 1.25], limbLen: [0.55, 0.78], crownY: 0.6, crownH: 0.4, risers: 2, wood: { bark: 'birch', a: '#56524b', b: '#3c3832' }, leaf: { a: '#2c5a20', b: '#5c8a38', c: TWIG }, cells: ['round', 'round', 'round'], flower: 'magnolia', share: 1, per: 1, out: 0.55, bunch: 1.0, twigs: 6, leaves: 0.35 }),          // (big pink goblets on grey branches, with the first green leaves showing: the game's maker, FLORA 6, "it seems like it should still have green leaves")
  // ---------------------------------------------------------------- FLORA NEW 1: Mathwood's missing plants and the water plants
  // (each set against its photographs, reference/flora-new1/<plant>/ with their sources, kept outside the repository)
  // CATTAILS: a dense fan of long flat strap leaves, upright and arching over at their tips, taller than the flower stalks
  // or as tall; two or three round stalks, each topped by the brown velvet spike and the thin spike above it
  { id: 'cattail', label: 'Cattails', family: 'Water and waterside', height: 2.0, seedling: 0.1, vary: 0.15, noSeedLeaves: true,          // (a monocot: it comes up as a few blades, never two round seed leaves)
    wood: { bark: 'fibre', a: '#4e6c30', b: '#8ea656' }, leaf: { a: '#2a4c20', b: '#74963e', c: '#8a7a4a' },
    wind: { sway: 1, flutter: 0.45 }, light: { mix: 0.6, dark: 0.55 },
    axes: [
      { tag: 'crown', len: 0.012, r0: 0.03, r1: 0.025, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'stalk', n: [3, 6], ring: 0.14, out: [0, 0.1], len: [1.45, 1.85], r0: 0.0075, r1: 0.005, segs: 5, sides: 4, plain: true, strength: 0.5, wander: 0.025, level: 1, keep: true, at: 0.45, flare: 1 },
    ],
    foliage: [{ type: 'leaves', on: 'crown', n: 64, at: 0, full: 0.6, t: [0, 1], cells: ['strap'], size: [1.4, 2.15], aspect: 0.05, el: [1.25, 1.52], droop: [0.08, 0.34] }],          // (FLORA NEW 1 critic: broad dense straps as tall as the spikes)
    flowers: { flower: 'cattail', on: ['stalk'], share: 1, from: 0.55, as: 'head' } },          // (a head of its own, though small on so tall a plant: never blossom cards)
  // REEDS (common reed) and RUSHES (soft rush): crossed cards as a grass tuft is, so a whole reed bed costs what a meadow does
  { id: 'reed', label: 'Reeds', family: 'Water and waterside', height: 2.5, seedling: 0.2, vary: 0.18, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.35 },
    leaf: { a: '#345a28', b: '#7c9a4c', c: '#8c7c5e' }, wind: { sway: 0.9, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['reed'], young: 'reed', w: [1.5, 1.8], h: [2.3, 2.7], lean: [0.03, 0.1], sink: 0.11, root: 0.3, collar: 0}] },
  { id: 'rush', label: 'Rushes', family: 'Water and waterside', height: 0.85, seedling: 0.25, vary: 0.2, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.35 },
    leaf: { a: '#2a3c22', b: '#64784a', c: '#8e8466' }, wind: { sway: 0.8, flutter: 0.4 },
    foliage: [{ type: 'cross', n: 3, cells: ['rush'], young: 'rush', w: [0.55, 0.65], h: [0.78, 0.92], lean: [0.03, 0.1], sink: 0.11, root: 0.3, collar: 0}] },
  // WATER LILY: round pads lying on the water round a middle, a few flowers among them facing up; it floats, so it never
  // leans in the wind, only bobs on the ripples (`float`); the lab shows it on a pool of water (`water`)
  { id: 'waterLily', label: 'Water lily', family: 'Water and waterside', height: 0.08, seedling: 0.4, vary: 0.12, noSeedLeaves: true, float: { bob: 0.25, wave: 1.4 }, water: { r: 1.35 },
    wood: { bark: 'fibre', a: '#4a5a2a', b: '#7a8a46' }, leaf: { a: '#2e5a20', b: '#7aa040', c: '#7a3a24' },
    wind: { sway: 0, flutter: 0 }, light: { mix: 0.2, dark: 0.15 },
    axes: [{ tag: 'bloom', n: 3, ring: 0.12, len: 0.02, r0: 0.004, r1: 0.003, segs: 1, sides: 3, plain: true, strength: 1, wander: 0, keep: true, at: 0 }],
    foliage: [{ type: 'pads', n: 16, ring: [0.72, 1.15], size: [0.22, 0.32], y: 0.012, cell: 'lilypad' }],
    flowers: { flower: 'waterLily', on: ['bloom'], share: 1, from: 0.6, clear: false } },          // (clear: false: it opens on the water among its pads, not lifted clear of them)
  // FLORA JUNGLE, the water plants. LOTUS (pink, and a white variety): see lotusOf
  lotusOf({ id: 'lotus', label: 'Lotus', flower: 'lotus' }),
  lotusOf({ id: 'lotusWhite', label: 'Lotus (white)', flower: 'lotusWhite' }),
  // DUCKWEED: a ragged skin of tiny round green fronds on still water, laid as overlapping patches flat on it (each patch a
  // picture of hundreds of fronds), thinning to open water at its edge; a young one a few small patches
  { id: 'duckweed', label: 'Duckweed', family: 'Water and waterside', height: 0.012, floor: { leaves: 0.5 }, quality: { potato: 24, normal: 40 }, seedling: 0.7,          // (seedling 0.7: it spreads more than it grows, and a young patch still floats over its pool's water)
    vary: 0.15, noSeedLeaves: true, float: { bob: 0.06, wave: 12 }, water: { r: 1.7 }, shadow: false, copyVary: 0.1, colourVary: 0.05,
    wood: { bark: 'fibre', a: '#4a6a2a', b: '#7a9a46' }, leaf: { a: '#3e6a22', b: '#86a83e', c: '#5a6a2a', gloss: 0.15 }, wind: { sway: 0, flutter: 0 }, light: { mix: 0, dark: 0, through: 0 },
    axes: [{ tag: 'crown', len: 0.01, r0: 0.004, r1: 0.003, segs: 1, tube: false, strength: 0.5, wander: 0 }],
    foliage: [{ type: 'pads', n: 20, ring: [1.25, 1.55], size: [0.85, 1.15], y: 0.008, layer: 0.0003, cell: 'duckweed', thin: true, even: true }] },
  // WATER HYACINTH: a floating rosette of glossy round leaves, each on a stalk swollen into a pale spongy float, and a short
  // spike of lilac flowers with a yellow eye from its heart; many together make a raft
  { id: 'waterHyacinth', label: 'Water hyacinth', family: 'Water and waterside', height: 0.42, seedling: 0.3, vary: 0.15, noSeedLeaves: true, float: { bob: 0.2, wave: 1.3 }, water: { r: 0.9 },
    wood: { bark: 'fibre', a: '#5a7a32', b: '#9ab050' }, leaf: { a: '#2e6222', b: '#88b84a', c: '#5a6a2a', gloss: 0.35 }, wind: { sway: 0.4, flutter: 0.3 }, light: { mix: 0.4, dark: 0.2 },
    axes: [
      { tag: 'crown', len: 0.02, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'spike', on: 'crown', n: 1, t: [1, 1], el: [1.4, 1.55], len: [0.2, 0.26], r0: 0.006, r1: 0.004, segs: 2, sides: 3, minSides: 3, plain: true, strength: 0.5, wander: 0.04, level: 1, keep: true, at: 0.5, full: 0.85 },
    ],
    foliage: [{ type: 'leaves', on: 'crown', n: 12, t: [0, 1], cells: ['hyacinthLeaf'], size: [0.2, 0.29], aspect: 0.5, el: [0.5, 1.0], droop: 0.12 }],
    flowers: { flower: 'waterHyacinth', on: ['spike'], share: 1, from: 0.55 } },
  // TRUMPET PITCHERS (FLORA NEAR), see sarraceniaOf: the yellow one and the white-topped one
  sarraceniaOf({ id: 'sarracenia', label: 'Trumpet pitcher (yellow)', height: 0.8, n: [9, 12], big: [6, 8], size: [0.62, 0.8], mouth: [0.05, 0.062], rise: 0.95, swords: 3,
    foot: '#56742a', leaf: { a: '#8c9a26', b: '#d2d24e', c: '#5a6a22' }, swordLeaf: { a: '#4a6a22', b: '#8aa23a', c: '#4a5a1e' },
    skin: { a: '#b8b42c', b: '#ecea72', vein: '#a04a1c', veins: 0.22, from: 0.72, full: 0.9 },
    lip: { r: 0.1, ribs: 8, a: '#8a8a1e', b: '#c8c452' }, inside: { a: '#d8d488', b: '#5a5414', vein: '#a0301a', veins: 0.45 },
    lid: { size: 1.3, open: 0.5, cup: 0.5, neck: 0.95, a: '#aca42a', b: '#e6e070', vein: '#a04a1c', veins: 0.2 } }),
  sarraceniaOf({ id: 'sarraceniaWhite', label: 'Trumpet pitcher (white-topped)', height: 0.85, n: [8, 11], big: [5, 7], size: [0.62, 0.85], mouth: [0.055, 0.068], rise: 1.05, swords: 6,
    foot: '#4e6a26', leaf: { a: '#4e6a24', b: '#7a8a34', c: '#5a3a1e' }, swordLeaf: { a: '#5a4a22', b: '#9a6a3a', c: '#4a3a1e' },
    skin: { a: '#ece8e0', b: '#fffcf4', vein: '#8a1a22', veins: 0.55, from: 0.66, full: 0.8, lines: 'pitcherVeins' },          // (lines: its veins as lines, a picture, not a pink wash between corners: FLORA NEAR 2)
    lip: { r: 0.1, ribs: 10, a: '#7a3424', b: '#e4d4c4' }, inside: { a: '#ece4d8', b: '#5a2414', vein: '#8a1a22', veins: 0.6 },
    lid: { size: 1.3, open: 0.7, cup: 0.42, neck: 1.0, a: '#e2d8cc', b: '#fffaf2', vein: '#8a1a22', veins: 0.7, lines: 'pitcherVeins' } }),
  // MANGROVE: a small tree standing in the water on arching stilt roots from low on its trunk, a dense rounded crown of
  // leathery oval leaves, and thin breathing roots poking up out of the water all round it
  { id: 'mangrove', label: 'Mangrove', family: 'Water and waterside', height: 6, quality: { potato: 640, normal: 2400, gaming: 4320 }, girth: 1.8, youngReach: 0.6, sprout: { col: 3, len: 0.05 }, water: { r: 3.6 },
    crown: { c: [0, 4.0, 0], r: [3.4, 1.9, 3.4], outer: 0.7 },
    wood: { bark: 'oak', a: '#4a4038', b: '#8a7a66', keepYoung: true }, leaf: { a: '#2a4e1e', b: '#78983a', c: TWIG, gloss: 0.4 }, light: { mix: 0.45, dark: 0.25 }, wind: { sway: 0.8, flutter: 0.8 },
    axes: [
      { tag: 'trunk', len: 2.2, r0: 0.15, r1: 0.11, flare: 1.1, flareH: 0.4, roots: 0, segs: 3, sides: 8, strength: 0.3, wander: 0.08, lean: [0, 0.1] },
      { tag: 'prop', on: 'trunk', n: 20, t: [0.1, 1], el: [0.0, 0.5], len: [2.6, 4.2], clear: -0.3, rOf: 0.55, r1: 0.05, segs: 4, sides: 5, minSides: 3, wood: { bark: 'smooth', a: '#6a5040', b: '#b8987a' }, pull: 'down', strength: [0.22, 0.38], wander: 0.06, level: 1, keep: true, bare: true, at: 0, full: 0.6 },          // (stilt roots arching out and down into the water)
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.1, 0.3], len: 1.6, rOf: 0.7, r1: 0.02, segs: 4, sides: 5, strength: 0.1, wander: 0.3, level: 1, keep: true, at: 0.22 },          // (a seedling first, a leafy stem with a small crown: its spreading branches after)
      { tag: 'stem', on: 'trunk', n: 5, even: true, t: [0.6, 1], el: [0.32, 0.72], len: [2.6, 3.2], rOf: 0.65, r1: 0.025, segs: 4, sides: 6, strength: 0.08, wander: 0.3, level: 1, keep: true, at: 0.06, full: 0.4 },
      { tag: 'sub', on: ['stem', 'leader'], n: 3, even: true, t: [0.3, 1.0], spread: 0.9, lift: 0.3, len: [1.2, 1.8], rOf: 0.55, r1: 0.01, segs: 3, sides: 4, strength: 0.08, wander: 0.3, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.25, 1.0], spread: 0.9, lift: 0.15, len: [0.45, 0.8], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.05, wander: 0.25, level: 3 },
      { tag: 'breath', n: 26, ring: [1.3, 3.0], len: [0.2, 0.4], r0: 0.018, r1: 0.008, segs: 1, sides: 3, minSides: 3, strength: 1, wander: 0.05, lean: [0, 0.15], level: 1, bare: true, at: 0.4, full: 0.9 },          // (breathing roots)
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'leader', t: 1, s: 1.1 }, { tag: 'stem', t: 0.55, s: 0.9 }, { tag: 'sub', t: 0.5, s: 0.95 }, { tag: 'stem', t: 0.3, s: 0.85 }], apart: 0.3, r: [0.68, 0.88], count: 8, byRadius: 0.5, size: 0.72, flat: 0.6, cells: ['fig', 'fig', 'dense'], backing: false }] },
  // DANDELION: a flat rosette of long toothed leaves, hollow pale stalks, each a yellow head, then its clock
  herb({ id: 'dandelion', label: 'Dandelion', height: 0.28, leaf: { a: '#2c561c', b: '#669832', c: '#5a4a2a' }, wood: { bark: 'fibre', a: '#6a7a3a', b: '#aab274' }, stalks: 5, ring: 0.03, out: [0.15, 0.7], stalk: [0.13, 0.27], r0: 0.0026, sag: [0.04, 0.12], cell: 'dandelion', leaves: 15, size: [0.13, 0.23], aspect: 0.3, el: [0.06, 0.42], droop: 0.18, flower: 'dandelion' }),
  // WILD STRAWBERRY: a low tuft of three-part toothed leaves on long stalks, small white flowers on thin stalks among them,
  // then red berries that hang
  herb({ id: 'wildStrawberry', label: 'Wild strawberry', height: 0.11, leaf: { a: '#346424', b: '#70a63e', c: '#3d5a22' }, stalks: 4, ring: 0.05, out: [0.3, 0.75], stalk: [0.05, 0.08], r0: 0.0012, sag: [0.3, 0.6], cell: 'strawberry', leaves: 13, size: [0.065, 0.09], aspect: 1, el: [0.75, 1.25], droop: 0.32, flower: 'wildStrawberry' }),
  // HOSTA: a mound of big broad blue-green leaves on long stalks arching out from one crown, tall bare stalks of lavender
  // trumpets above it in summer
  herb({ id: 'hosta', label: 'Hosta', height: 0.78, leaf: { a: '#2e5a24', b: '#82b058', c: '#4a4a2a' }, stalks: 4, ring: 0.05, out: [0.05, 0.3], stalk: [0.55, 0.78], r0: 0.0042, cell: 'hosta', leaves: 42, size: [0.32, 0.42], aspect: 0.8, el: [0.75, 1.3], droop: 0.22, flower: 'hosta', quality: { potato: 104 } }),          // (Potato keeps more of its leaves: a few big ones grown to cover read as folded paper, not a hosta's mound)
  // THREE MORE GRASSES, each its own picture on the grass tufts' three crossed cards
  { id: 'featherGrass', label: 'Feather grass', family: 'Grass and flowers', height: 0.62, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#4a5a2e', b: '#a2a468', c: '#b4ac86' }, wind: { sway: 1.15, flutter: 0.8 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftFeather'], w: [0.62, 0.74], h: [0.56, 0.68], lean: [0.1, 0.25], sink: 0.11, root: 0.3, collar: 4}] },
  { id: 'broadBlade', label: 'Broad-blade grass', family: 'Grass and flowers', height: 0.8, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#36582a', b: '#7e9e48', c: '#b0a070' }, wind: { sway: 1, flutter: 0.6 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftBroad'], w: [0.66, 0.78], h: [0.72, 0.86], lean: [0.1, 0.22], sink: 0.11, root: 0.3, collar: 4}] },
  { id: 'bunchgrass', label: 'Bunchgrass', family: 'Grass and flowers', height: 0.45, seedling: 0.3, vary: 0.25, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#3c5844', b: '#90a480', c: '#a08a68' }, wind: { sway: 1, flutter: 0.5 },
    foliage: [{ type: 'cross', n: 3, cells: ['tuftBunch'], w: [0.5, 0.58], h: [0.4, 0.48], lean: [0.06, 0.16], sink: 0.11, root: 0.3, collar: 4}] },
  // SNOWBERRY, Mathwood's "sprig shrub": a low thicket of thin arching red-brown stems from one root, small round
  // blue-green leaves in pairs all along them, tiny pink bells at the twig ends, then bunches of white berries
  { id: 'snowberry', label: 'Snowberry (sprig shrub)', family: 'Shrubs', height: 1.0, seedling: 0.15, quality: { potato: 640 }, floor: { cards: 0.05, leaves: 0.0 },          // (FLORA CONIFERS: its new leaves mostly left out at Potato, where a clump reads for them)
    crown: { c: [0, 0.55, 0], r: [0.62, 0.45, 0.62] },
    wood: { bark: 'fibre', a: '#4a3428', b: '#8a6a52' }, leaf: { a: '#365a2c', b: '#88b064', c: TWIG },
    wind: { sway: 1, flutter: 0.6 },
    axes: [
      { tag: 'stem', n: 10, ring: 0.1, out: [0.35, 0.95], len: [0.72, 1.05], r0: [0.006, 0.009], r1: 0.003, segs: 4, strength: 0.06, wander: 0.15, sag: [0.08, 0.2], level: 1, keep: true, at: 0, flare: 1.1, sides: 4 },
      { tag: 'twig', on: 'stem', n: 4, even: true, t: [0.12, 1.0], spread: 0.8, lift: 0.3, len: [0.13, 0.26], rOf: 0.6, r1: 0.0015, segs: 2, strength: 0.08, wander: 0.2, level: 2, sides: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'twig', t: 0.5, s: 0.8 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.7, s: 0.9 }, { tag: 'stem', t: 0.4, s: 0.85 }, { tag: 'stem', t: 0.15, s: 0.75 }], apart: 0.06, r: [0.07, 0.11], count: 4, size: 0.13, flat: 0.8, cells: ['bush', 'bush'], backSize: 1.6, backAo: 0.45, youngLeaf: false },
      // (FLORA CONIFERS: the game's maker found some branches "a bit naked": its small oval leaves in pairs all along its twigs
      // and the upper stems too, as the real shrub has them, so no stretch of stem stands bare)
      { type: 'leaves', on: 'twig', n: [4, 6], t: [0.15, 0.95], arrange: 'opposite', cells: ['sprouts'], sub: [1 / 6, 0, 2 / 6, 1], size: [0.035, 0.05], aspect: 0.62, el: [0.35, 0.8], droop: 0.25 },
      { type: 'leaves', on: 'stem', n: [10, 14], t: [0.08, 0.98], arrange: 'opposite', cells: ['sprouts'], sub: [1 / 6, 0, 2 / 6, 1], size: [0.035, 0.05], aspect: 0.62, el: [0.35, 0.8], droop: 0.25 }],          // (its leaves are along its stems already: a young one needs no extra leaf masses along them)
    flowers: { flower: 'snowberry', on: ['twig', 'stem'], share: 0.8, as: 'cloud', along: 2, gap: 0.3, count: 3, puff: 0.03, card: 0.06, fruit: { a: '#c8ccc4', b: '#fbfbf6', card: 0.1, count: 3, cell: 'berries' } } },          // (FLORA NEW 1 critic: bunches big enough to read)
  // WEEPING WILLOW: a short stout trunk forking into many great limbs that rise and arch out, and from all of them, along
  // their length and from the twigs off them, long thin strands hanging straight down nearly to the ground, a curtain of
  // narrow yellow-green leaves (WILLOW, after TreeGen Studio's willow (MIT): every leaf hangs on a strand, every strand on a
  // twig or a limb, and the strands swing in the wind as chains hung from their tops)
  { id: 'willow', label: 'Weeping willow', family: 'Broadleaf trees', height: 12, weeps: true, quality: { normal: 2150, potato: 650 },          // (Normal and Potato cost what the willow did before WILLOW; FLORA WILLOW 2: Potato a twelfth more, for its many smooth limbs)
    map: { dome: true },          // (far off, its curtain one dome from top to hem: its leader drawn under its limbs, strands spread along them, FLORA WILLOW 2)
    sprout: { col: 5, len: 0.05 }, seedLeaf: 0.5,          // (weeps: its strands hang to the ground, so its lowest leaves are the ends of its longest chains and swing the most)
    crown: { c: [0, 6.6, 0], r: [8.4, 5.4, 8.4], outer: 0.7 },
    wood: { bark: 'oak', a: '#4a443c', b: '#8e8476' },
    leaf: { a: '#486830', b: '#bac882', c: L(0.11, 0.09, 0.04, 2.2), mute: 0, autumn: { a: '#8a7a2a', b: '#d0c058' } },          // (FLORA WILLOW 2: a little greyer and less yellow, the silvery grey-green of the summer photographs: their foliage measured hue 81, saturation 0.33 to 0.43 against ours 70 to 73 and 0.46 to 0.52)
    light: { dark: 1 },
    wind: { sway: 1, flutter: 0, beat: 1.25 },          // (no leaf flutters on its own: the strands swing, about once in five seconds, as long pendulums do)
    axes: [
      { tag: 'trunk', len: 3.2, r0: 0.55, r1: 0.34, flare: 1.8, flareH: 2.4, segs: 4, strength: 0.3, wander: 0.08, lean: [0.1, 0.22], young: 0.5 },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: 5.8, r0: 0.27, r1: 0.06, segs: 6, strength: 0.2, wander: 0.16, level: 1, keep: true, at: 0, bend: 0.03 },
      // (FLORA WILLOW 2: the great limbs, many, all round and up the stem, each rising and bowing over in one smooth arc:
      // grown in many short pieces and drawn, at the cheaper tiers, in fewer pieces set where each bends most
      // (`bendPlace`), so no limb is a coat-hanger of straight pieces; the low ones long and spreading, the higher ones
      // shorter and steeper, so their ends make one dome. Many scaffold limbs arching all round and up the stem is TreeGen
      // Studio's willow's way (ThreeJSTreeGen, MIT); none of its code is copied here. They sway, slowly, and the curtain
      // rides on them)
      { tag: 'limb', on: 'leader', n: 14, even: true, t: [0.0, 0.84], el: [0.7, 0.9], elRamp: [0, 0.42], len: [9.0, 10.2], lenRamp: [1, 0.5], r0: 0.17, r1: 0.026, segs: 8, allSegs: 0.5, strength: 0.06, sag: [0.5, 0.66], wander: 0.06, level: 1, at: 0.1, full: 0.5, min: 2, keep: true, bend: 0.3, sway: 3, together: 0.2, sides: 4, bendPlace: true, wood: { a2: '#5c5638', b2: '#98906a', blend: [4.8, 8.6] } },          // (their thin high ends a paler olive-grey, as young willow wood is, so seen from above they sit in the leaves and are not dark ribs laid over them)
      // (twigs off them that reach out and arch over, so their strands hang over the limbs too; a young yellow-olive, not
      // bark-grey, so in summer they hide among the leaves; FLORA WILLOW 2: out and a little down, never up above the crown
      // as bare wires)
      { tag: 'sub', on: 'limb', n: 4, even: true, t: [0.34, 1.0], spread: 1.0, lift: -0.15, len: [1.6, 2.8], rOf: 0.5, r1: 0.012, segs: 1, strength: 0.05, wander: 0.2, level: 2, at: 0.15, together: 0.15, sides: 3, wood: { bark: 'fibre', a: '#5a5228', b: '#9a9058' } },
      { tag: 'sub', on: 'leader', n: 3, even: true, t: [0.8, 1.0], spread: 1.3, lift: -0.2, len: [1.4, 2.2], rOf: 0.55, r1: 0.012, segs: 1, strength: 0.05, wander: 0.2, level: 2, together: 0.15, sides: 3, wood: { bark: 'fibre', a: '#5a5228', b: '#9a9058' } },
      // (the strands: out a little from their twig, then hanging, long and thin; drawn as the picture of the strand with its
      // leaves, hung row by row down the strand's own line; from the twigs and from along the limbs themselves; FLORA WILLOW
      // 2: each first rises a little off the top of its limb and arches over it, so the curtain hides its limb, as a real
      // willow's shoots do, and lengths from short to near the ground, so the hem is ragged and light comes through; none
      // on the limbs of a seedling, whose own first leaves are on its stem)
      { tag: 'drip', on: 'sub', n: 7, t: [0.1, 1.08], spread: 0.3, lift: 0.3, pull: 'down', strength: 0.9, len: [1.6, 6.6], clear: 0.9, r0: 0.007, r1: 0.003, segs: 6, wander: 0.03, level: 3, at: 0.15, full: 0.6, hang: true, tube: false, bend: 0.8, swing: 3.2 },
      { tag: 'drip', on: 'limb', n: 8, t: [0.15, 1.04], spread: 0.3, lift: 0.55, pull: 'down', strength: 0.85, len: [1.8, 6.6], clear: 0.9, r0: 0.008, r1: 0.003, segs: 6, wander: 0.03, level: 3, at: 0.1, full: 0.45, min: 2, hang: true, tube: false, bend: 0.8, swing: 3.2 },
    ],
    foliage: [{ type: 'strands', on: 'drip', cell: 'willow', width: [0.85, 1.25], turn: 0.5 }] },
  // PLAINS COTTONWOOD: a huge spreading tree of river bottoms: a massive grey trunk deeply furrowed, forking low into a few
  // heavy limbs that rise and lean out, an open broad crown of big triangular leaves in loose lumps, sky between them
  { id: 'cottonwood', label: 'Cottonwood', family: 'Broadleaf trees', height: 21, sprout: { col: 3, len: 0.065 },
    ...oakLike({ cy: 14.0, r: [11.0, 6.0, 11.0], fork: 5.5, t0: 0.62, t1: 0.5, flare: 2.0, limbs: 4, el: [0.4, 0.8], len: [9.5, 12.0], risers: 2, riseEl: [1.0, 1.25], riseLen: [8.0, 10.0], leader: 7.0, up: 0.08, crook: 0.24, sub: [3.0, 4.6], rk: 1.25, size: 1.15, apart: 1.25,
      cells: ['poplar', 'poplar', 'beech'], barkA: '#3e3a36', barkB: '#8e877e', a: '#46682a', b: '#a2c058', autumn: { a: L(0.3, 0.2, 0.01), b: L(0.62, 0.48, 0.03) } }) },
  // THE ROUND-CROWNED TREE (FLORA CONIFERS): the ponderosa's old crown kept as a broadleaf, as the game's maker suggested
  // ("the current model looks more irregular and curled, which could be good for certain types of trees (deciduous)"):
  // the same limbs, side branches and bursts of curled boughs, now of broad five-lobed leaves (a maple's), on a short broad
  // trunk; a rounded, uneven crown with sky through it, the limbs showing between the bursts
  { id: 'roundCrown', label: 'Round-crowned tree', family: 'Broadleaf trees', height: 16, sprout: { col: 4, len: 0.07 }, quality: { potato: 560 },
    crown: { c: [0, 9.0, 0], r: [8.0, 5.4, 8.0], outer: 0.45 },
    wood: { bark: 'oak', a: '#2a2622', b: '#6a625a' },
    leaf: { a: '#2a4c1e', b: '#80aa44', c: TWIG, autumn: { turn: 0.7, a: '#c88a12', b: '#ffdc48' } },
    light: { lump: 0.2, mix: 0.35, dark: 0.7 },
    axes: [
      { tag: 'trunk', len: 11.5, r0: 0.66, r1: 0.12, flare: 1.8, segs: 8, strength: 0.3, wander: 0.05, lean: [0, 0.05] },
      { tag: 'limb', on: 'trunk', n: 4, place: 'random', t: [0.24, 0.32], el: [0.4, 0.7], len: [7.0, 8.5], r0: 0.3, r1: 0.06, segs: 5, sides: 5, strength: 0.12, wander: 0.2, level: 1, keep: true, at: 0.12 },          // (heavy limbs forking low off the trunk)
      { tag: 'limb', on: 'trunk', n: 20, place: 'random', t: [0.36, 0.97], young: 0.4, el: [-0.1, 0.3], elRamp: [0, 0.6, 2], len: [5.6, 7.4], lenProfile: [1, 1, 0.97, 0.88, 0.76, 0.6, 0.42, 0.25], r0: 0.17, r1: 0.04, segs: 5, sides: 4, strength: 0.07, wander: 0.3, level: 1 },
      { tag: 'sub', on: 'limb', n: 3, place: 'random', t: [0.45, 1.0], spread: 0.9, lift: 0.4, len: [1.4, 2.6], rOf: 0.6, r1: 0.02, segs: 2, sides: 3, strength: 0.25, wander: 0.25, level: 2 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'limb', t: 1, s: 1.15 }, { tag: 'limb', t: [0.6, 0.85], jitter: 0.3, up: 0.3, s: 0.9 }, { tag: 'sub', t: 1 }, { tag: 'trunk', t: 1, s: 1.15 }, { tag: 'trunk', t: 0.95, ring: [0.5, 1.0], s: 0.9 }], apart: 0.75,
      r: [0.8, 1.15], count: 7, byRadius: 1.0, size: 2.0, spray: true, flat: 0.6, upBias: 0.55, cells: ['leafBough'], backing: false }] },
  // FLORA MAKER: three new flowers and two plants for another world, from settings alone (flower.js FLOWERS: tulip,
  // tulipYellow, shastaDaisy, fieldPoppy, flytrap, moonbell; each plant the `herb` rule's settings)
  herb({ id: 'tulip', label: 'Tulips', quality: { potato: 48 }, height: 0.48, leaf: { a: '#4a6a52', b: '#9ab49a', c: '#4a5a3a' }, stalks: 5, ring: 0.05, out: [0, 0.18], stalk: [0.38, 0.46], r0: 0.0035, strength: 0.4, wander: 0.04, cell: 'strap', leaves: 6, size: [0.24, 0.3], aspect: 0.24, el: [0.75, 1.35], droop: 0.22, flower: 'tulip' }),
  herb({ id: 'tulipYellow', label: 'Tulips (yellow)', quality: { potato: 48 }, height: 0.44, leaf: { a: '#4a6a52', b: '#9ab49a', c: '#4a5a3a' }, stalks: 5, ring: 0.07, out: [0.05, 0.3], stalk: [0.34, 0.44], r0: 0.0035, strength: 0.4, wander: 0.07, cell: 'strap', leaves: 8, size: [0.22, 0.28], aspect: 0.24, el: [0.75, 1.35], droop: 0.22, flower: 'tulipYellow' }),
  herb({ id: 'shastaDaisy', label: 'Shasta daisy', height: 0.7, leaf: { a: '#244a1c', b: '#5a8a38', c: '#3d5a22' }, stalks: 9, ring: 0.08, out: [0.05, 0.4], stalk: [0.55, 0.7], r0: 0.0028, cell: 'dandelion', leaves: 16, size: [0.12, 0.17], aspect: 0.3, el: [0.4, 1.0], droop: 0.3, stemLeaves: 3, stemAt: [0.1, 0.5], stemSize: [0.06, 0.09], stemAspect: 0.2, flower: 'shastaDaisy' }),
  herb({ id: 'fieldPoppy', label: 'Field poppy', height: 0.6, leaf: { a: '#36561e', b: '#749a46', c: '#4a5a2a' }, stalks: 6, ring: 0.06, out: [0.1, 0.5], stalk: [0.42, 0.6], r0: 0.0022, wander: 0.14, cell: 'dandelion', leaves: 12, size: [0.12, 0.17], aspect: 0.32, el: [0.4, 1.0], droop: 0.3, stemLeaves: 3, stemAt: [0.1, 0.45], stemSize: [0.06, 0.09], stemAspect: 0.3, flower: 'fieldPoppy' }),
  { ...herb({ id: 'flytrap', label: 'Giant flytrap', height: 0.42, leaf: { a: '#3a6a22', b: '#8ab448', c: '#a8242a' }, stalks: 5, ring: 0.05, out: [0.9, 1.3], stalk: [0.24, 0.32], r0: 0.01, strength: 0.3, wander: 0.08, cell: 'lance', leaves: 14, size: [0.14, 0.2], aspect: 0.35, el: [0.15, 0.5], droop: 0.1, flower: 'flytrap' }), family: 'Fantasy' },
  { ...herb({ id: 'moonbell', label: 'Moonbell', height: 0.55, leaf: { a: '#1c3a3a', b: '#3e7a6e', c: '#8ef4ff' }, stalks: 5, ring: 0.06, out: [0.05, 0.4], stalk: [0.4, 0.55], r0: 0.0028, sag: [0.1, 0.25], cell: 'cordate', leaves: 16, size: [0.1, 0.15], aspect: 0.95, el: [0.4, 1.1], droop: 0.25, flower: 'moonbell' }), family: 'Fantasy', glow: { leaves: 0.45 } },
  // ---------------------------------------------------------------- FLORA FANTASY 1: plants of another world (SM/FLORA_FANTASY1.md)
  // Each uses the library's fantasy functions (lib/fantasy.js: a recipe's `fx`): glow on any part, noticing a visitor,
  // floating parts. Each its own design, kept apart from the flytrap and the moonbell and from each other.
  // EYE FLOWER: one big head on a stout bare stalk over a low rosette of broad dark leaves; ivory petals round a teal ring
  // and a big dark middle; the head turns to follow the nearest visitor, and folds shut at night
  { ...herb({ id: 'eyeFlower', label: 'Eye flower', height: 0.9, leaf: { a: '#1e3c30', b: '#44664c', c: '#5a2c4a' }, stalks: 1, ring: 0, out: [0, 0.06], stalk: [0.8, 0.86], r0: 0.06, strength: 0.75, wander: 0.03, sag: 0.03, cell: 'cordate', leaves: 8, size: [0.26, 0.34], aspect: 0.8, el: [0.55, 1.05], droop: 0.35, stemLeaves: 0, stemAt: [0.08, 0.3], stemSize: [0.16, 0.2], stemAspect: 0.7, stemCell: 'cordate', flower: 'eyeFlower', stalkAt: 0.45, quality: { potato: 150, normal: 210 } }), family: 'Fantasy', fx: { visit: { how: 'look', near: 3.5 }, close: { angle: 1.0, hinge: 0.06 }, glow: [{ what: 'head', amount: 0.5, pulse: true }], pulse: { beat: 8, depth: 0.3 }, glowMix: 0, day: 0.05 } },
  // GLOW FERN: a low clump of dark blue-green fronds, each widest at its foot, that by day is a plain dark fern; at night
  // its ribs, veins and frond tips glow blue-green, swelling and fading slowly, and under the fronds glow rows of spore dots
  { id: 'glowFern', label: 'Glow fern', family: 'Fantasy', height: 0.7, seedling: 0.2, vary: 0.15, quality: { potato: 125, normal: 260, gaming: 620 },
    leaf: { a: '#14241c', b: '#2e4636', c: '#3e5a4c', through: 0.6 },
    wood: { bark: 'fibre', a: '#1e2620', b: '#3a4638' },
    light: { lump: 0.25, mix: 0.45, dark: 0.8 },
    axes: [
      { tag: 'crown', len: 0.015, r0: 0.035, r1: 0.025, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'spore', on: 'crown', n: [2, 3], min: 1, t: 1, azJitter: 1, el: [1.25, 1.5], len: [0.55, 0.75], r0: 0.007, r1: 0.003, segs: 6, sides: 4, minSides: 3, strength: 0.25, wander: 0.12, sag: 0.25, level: 1, keep: true, at: 0.35, full: 0.95 },          // (a few tall spore stalks from the heart of the clump, each ending in a bead that glows)
      { tag: 'frond', on: 'crown', n: 15, min: 4, t: 1, azJitter: 0.8, el: [0.1, 0.5], elRamp: [0.2, 1.15], len: [0.6, 0.9], lenRamp: [1, 0.7, 2], tube: false, segs: 10, strength: 0, sag: [0.15, 0.26], wander: 0.05, level: 1, at: 0, full: 0.7 },
    ],
    foliage: [{ type: 'frond', on: 'frond', cell: 'glowFern', width: [0.4, 0.46], fold: 0.15, roll: 0.3 },
      { type: 'domes', on: 'spore', t: 1, size: [0.02, 0.026], squash: [1.1, 1.3], sink: 0.3, lift: 1, bark: 'flesh', leaf: { a: '#1e5a50', b: '#7ad8c4', mute: 0 }, sides: [5, 8], wavy: 0, youngSize: 0.5, openAt: 0, openFull: 0.01, top: [[1, 0], [0.85, 0.5], [0.45, 0.88], [0, 1]], under: [[1, 0], [0.8, -0.4], [0, -0.55]] }],
    fx: { glow: [{ what: 'frond', amount: 0.6, tips: 0.15, tipPow: 2.5, pulse: true, under: true }, { what: 'dome', on: 'spore', amount: 1, pulse: true }, { what: 'wood', on: 'spore', amount: 0, tips: 0.6, tipPow: 4, pulse: true }], pulse: { beat: 5, depth: 0.85, together: true }, glowColour: '#3ee6cc', glowMix: 0.85, glowLines: [0.66, 0.8], day: 0.05 } },
  // LANTERN TREE: a small crooked tree, its dark twisting limbs thinly leaved in dusky purple, hung all over with papery
  // orange lanterns, five-ribbed and pointed below (a Chinese lantern's husk grown to a tree's), each on its own thin
  // stalk, swinging in the wind; at night each lantern glows warm from inside, every one on its own slow beat
  { id: 'lanternTree', label: 'Lantern tree', family: 'Fantasy', height: 3.4, quality: { potato: 860, normal: 1700, gaming: 3800 }, girth: 2.2, youngReach: 0.6, sprout: { col: 3, len: 0.05 },
    crown: { c: [0, 2.3, 0], r: [2.2, 1.3, 2.2], outer: 0.7 },
    wood: { bark: 'oak', a: '#2a2224', b: '#544648' }, leaf: { a: '#2e1e36', b: '#6e5478', c: TWIG }, light: { mix: 0.45, dark: 0.2 }, wind: { sway: 1, flutter: 1 },
    axes: [
      { tag: 'trunk', len: 1.0, r0: 0.1, r1: 0.075, flare: 1.7, flareH: 2, segs: 6, sides: 8, strength: 0.15, wander: 0.6, lean: [0.2, 0.35] },
      { tag: 'stem', on: 'trunk', n: 3, even: true, t: [0.75, 1], el: [0.45, 0.8], len: [1.2, 1.5], rOf: 0.7, r1: 0.02, segs: 5, sides: 6, strength: 0.1, wander: 0.4, level: 1, keep: true, at: 0.05 },          // (a few twisting limbs from the top of a short leaning trunk)
      { tag: 'sub', on: 'stem', n: 3, even: true, t: [0.3, 1.0], spread: 1.0, lift: 0.05, len: [0.8, 1.3], rOf: 0.55, r1: 0.008, segs: 3, sides: 4, strength: 0.06, wander: 0.35, level: 2, keep: true },          // (kept at every tier: the lanterns hang from them)
      { tag: 'twig', on: 'sub', n: 2, even: true, t: [0.4, 1.0], spread: 0.9, lift: 0.1, len: [0.35, 0.6], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.05, wander: 0.3, level: 3 },
      { tag: 'lstalk', on: 'sub', n: 3, even: true, t: [0.3, 0.95], spread: 0.6, lift: 0, pull: 'down', strength: 1.4, len: [0.5, 0.75], r0: 0.004, r1: 0.003, segs: 3, sides: 3, wander: 0.04, level: 3, keep: true, at: 0.35, full: 0.8, clear: 0.6 },          // (each lantern's own thin stalk, hanging, limp, so the wind swings it)
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1 }], apart: 0.45, r: [0.18, 0.24], count: 2, byRadius: 0.4, size: 0.36, flat: 0.6, cells: ['round'], backing: false },          // (thin: the lanterns hang clear of it)
      { type: 'domes', on: 'lstalk', hang: true, t: 1, size: [0.085, 0.11], squash: [1.25, 1.45], sink: 0, ribs: 5, ribDepth: 0.2, bark: 'flesh', underBark: 'flesh', sides: [5, 9], wavy: 0.03, youngSize: 0.5, openAt: 0, openFull: 0.01,
        leaf: { a: '#d0682a', b: '#f4b266', mute: 0 }, gills: { a: '#d0682a', b: '#f4b266', mute: 0 },
        top: [[1, 0], [0.92, 0.3], [0.66, 0.56], [0.3, 0.7], [0, 0.72]], under: [[1, 0], [0.82, -0.36], [0.5, -0.68], [0.16, -0.9], [0, -0.95]] }],          // (a five-ribbed papery husk, round above and drawn to a point below)
    fx: { glow: [{ what: 'dome', amount: 0.85, pulse: true }], pulse: { beat: 5, depth: 0.35 }, glowColour: '#ffa040', glowMix: 0.6, day: 0.22, writhe: { amount: 0.9, beat: 5 } } },
  // TENTACLE VINE: a low clump of thick soft arms, dusky plum mottled paler, each tapering from a fat foot to a fine tip
  // that curls over into a hook; in still air every arm sways slowly on its own beat, and the arms lean and curl toward a
  // visitor who comes near; at night their tips glow faintly pink
  { id: 'tentacleVine', label: 'Tentacle vine', family: 'Fantasy', height: 0.8, seedling: 0.25, vary: 0.15, noSeedLeaves: true, quality: { potato: 460, normal: 650, gaming: 1000 },
    wood: { bark: 'smooth', a: '#3e1a2a', b: '#8a5468' }, leaf: { a: '#3e1a2a', b: '#8a5468', c: '#f0a8c8' }, wind: { sway: 1.4, flutter: 0 },
    axes: [
      { tag: 'crown', len: 0.03, r0: 0.05, r1: 0.045, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'arm', on: 'crown', n: [7, 9], min: 3, t: [0.3, 1], even: true, azJitter: 0.25, el: [0.35, 1.2], elRamp: [0.6, 1.0], len: [0.8, 1.2], lenRamp: [1, 0.75, 2], r0: 0.05, r1: 0.011, bulge: 0.25, segs: 24, allSegs: 0.3, sides: 6, minSides: 3, strength: 0.1, wander: 0.06, sag: [1.2, 2.0], sagPow: 1.5, curl: { from: 0.45, turns: 0.62 }, level: 1, keep: true, at: 0, full: 0.8 },          // (each tapering to a fine tip curled over into a hook, this way or that)
    ],
    foliage: [],
    fx: { glow: [{ what: 'wood', on: 'arm', amount: 0, tips: 0.9, tipPow: 7, pulse: true }], pulse: { beat: 9, depth: 0.4 }, glowColour: '#ff7ab4', glowMix: 0.85, day: 0.05, writhe: { amount: 2.4, beat: 9 }, visit: { how: 'reach', near: 3.5, strength: 3.5 } } },
  // SHY SPIRAL: from a squat scaly bulb, three to five tall stalks each wound into a slender spring, wine-red, frilled
  // along every turn with fine blue-grey leaflets and tipped with a copper bud (after a fern's crosier and a fan worm's
  // spiral plume, a plant's own: no ribbon, no single cone); when a visitor comes near, every spring winds down into the
  // bulb in a blink, and long after the visitor has gone it slowly winds back up
  { id: 'shySpiral', label: 'Shy spiral', family: 'Fantasy', height: 1.5, seedling: 0.25, vary: 0.12, noSeedLeaves: true, quality: { potato: 430, normal: 840, gaming: 1200 },
    wood: { bark: 'smooth', a: '#6a1a2a', b: '#c0484e' }, leaf: { a: '#1e4a52', b: '#6ac0b8', c: '#b890e0' }, wind: { sway: 1, flutter: 0.8 }, light: { mix: 0.5, dark: 0.5 },
    axes: [
      { tag: 'bulb', len: 0.02, r0: 0.03, r1: 0.03, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'coil', n: [2, 3], ring: 0.07, out: [0.12, 0.3], azJitter: 0.5, len: [1.05, 1.45], lenRamp: [1, 0.7, 2], r0: 0.017, r1: 0.007, segs: 40, allSegs: 0.5, sides: 4, minSides: 3, strength: 0.3, wander: 0.01, level: 1, keep: true, at: 0, full: 0.75, helix: { turns: 4.2, r: 0.085, taper: 0.5, foot: 0.12, full: 1.25 } },          // (each stalk a slender spring)
    ],
    foliage: [
      { type: 'leaves', on: 'coil', n: 22, t: [0.12, 0.94], cells: ['carrotLeaf'], size: [0.12, 0.16], aspect: 0.6, el: [0.2, 0.7], droop: 0.25 },          // (a frill of fine leaflets all along the turns)
      { type: 'domes', on: 'coil', t: 1, size: [0.026, 0.032], squash: [0.9, 1.05], sink: 0.4, lift: 1, bark: 'flesh', leaf: { a: '#6a3aa0', b: '#c8a0f0', mute: 0 }, sides: [5, 8], wavy: 0.02, youngSize: 0.6, openAt: 0, openFull: 0.01, top: [[1, 0], [0.8, 0.5], [0.4, 0.85], [0, 1]], under: [[1, 0], [0.5, -0.3], [0, -0.35]] },          // (a copper bud on each tip)
      { type: 'domes', n: 1, size: [0.17, 0.2], squash: [0.6, 0.72], sink: 0.15, bark: 'scales', leaf: { a: '#4a2a2a', b: '#8a6a5a', mute: 0 }, sides: [6, 11], wavy: 0.08, youngSize: 0.5, top: [[1, 0], [0.9, 0.4], [0.6, 0.8], [0, 1]] },          // (the squat scaly bulb the springs grow from and wind down into)
    ],
    fx: { visit: { how: 'shy', near: 2.6, recover: 10, hold: 3, squash: 0.92, twist: 9, pull: 0.7 }, glow: [{ what: 'dome', on: 'coil', amount: 0.9, pulse: true }, { what: 'leaves', on: 'coil', amount: 0.25, tips: 0.25, tipPow: 2, pulse: true }], pulse: { beat: 4, depth: 0.4 }, glowColour: '#b898ff', glowMix: 0.6, day: 0.06 } },
  // FLOATING PUFFBALL: a low rosette of round silver-grey leaves, and over it pale seed globes, soft balls of fine seeds
  // that glow faintly by day and more at night: some held on long threads from the heart of the rosette, some drifting
  // free; all bob and drift a little in the wind, each on its own beat, and each casts its own soft shadow that follows it
  { id: 'floatingPuffball', label: 'Floating puffball', family: 'Fantasy', height: 0.9, seedling: 0.25, vary: 0.15, noSeedLeaves: true, quality: { potato: 310, normal: 450, gaming: 650 },
    wood: { bark: 'flesh', a: '#b8b4a4', b: '#e6e2d6' }, leaf: { a: '#4a5a58', b: '#a8b4ac', c: '#e8eedc' }, wind: { sway: 1, flutter: 0.8 }, light: { mix: 0.5, dark: 0.5 },
    axes: [
      { tag: 'crown', len: 0.05, r0: 0.012, r1: 0.01, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'thread', on: 'crown', n: [2, 3], min: 1, t: 1, even: true, azJitter: 0.4, el: [1.0, 1.35], len: [0.45, 0.8], r0: 0.003, r1: 0.002, segs: 5, sides: 3, minSides: 3, strength: 0.4, wander: 0.08, level: 1, keep: true, at: 0.3, full: 0.85 },          // (fine threads up to the held globes)
      { tag: 'drift', on: 'crown', n: [3, 4], min: 1, t: 1, azJitter: 1, el: [0.9, 1.3], len: [0.55, 0.95], tube: false, floats: true, segs: 1, strength: 0.3, wander: 0.1, level: 1, at: 0.5, full: 0.9 },          // (free globes: no stalk at all)
    ],
    foliage: [
      { type: 'domes', n: 1, size: [0.065, 0.08], squash: [0.7, 0.8], sink: 0.3, bark: 'flesh', leaf: { a: '#5a4e6a', b: '#a296b4', mute: 0 }, sides: [7, 10], wavy: 0.06, youngSize: 0.5, top: [[1, 0], [0.9, 0.4], [0.6, 0.8], [0.2, 0.98], [0, 1]] },          // (the squat puffball body the threads come out of)
      { type: 'leaves', on: 'crown', n: 9, at: 0, full: 0.6, t: [0, 1], cells: ['cordate'], size: [0.16, 0.22], aspect: 0.95, el: [0.12, 0.45], droop: 0.25 },
      { type: 'domes', on: 'thread', t: 1, size: [0.045, 0.06], squash: [0.92, 1.05], sink: 0.5, bark: 'flesh', underBark: 'flesh', leaf: { a: '#9a88c8', b: '#e6defa', mute: 0 }, gills: { a: '#9a88c8', b: '#e6defa', mute: 0 }, sides: [8, 11], wavy: 0.02, youngSize: 0.5, openAt: 0, openFull: 0.01, top: [[1, 0], [0.92, 0.4], [0.7, 0.72], [0.38, 0.93], [0, 1]], under: [[1, 0], [0.92, -0.4], [0.7, -0.72], [0.38, -0.93], [0, -1]] },          // (each globe's soft round core, lit from inside)
      { type: 'cross', on: 'thread', t: 1, n: 3, cells: ['heads2'], sub: [80 / 512, 25.6 / 192, 208 / 512, 153.6 / 192], w: [0.12, 0.15], h: [0.12, 0.15], sink: 0.5, lean: 0, root: 0, spread: 0, stagger: true, flat: true, leaf: { a: '#a898c8', b: '#e4dcf4', c: '#d8d0ec', mute: 0 } },          // (its fuzz: three crossed cards of a ball of fine hairs round the core)
      { type: 'domes', on: 'drift', t: 1, size: [0.045, 0.06], squash: [0.92, 1.05], sink: 0.5, bark: 'flesh', underBark: 'flesh', leaf: { a: '#9a88c8', b: '#e6defa', mute: 0 }, gills: { a: '#9a88c8', b: '#e6defa', mute: 0 }, sides: [8, 11], wavy: 0.02, youngSize: 0.5, openAt: 0, openFull: 0.01, top: [[1, 0], [0.92, 0.4], [0.7, 0.72], [0.38, 0.93], [0, 1]], under: [[1, 0], [0.92, -0.4], [0.7, -0.72], [0.38, -0.93], [0, -1]] },          // (the free ones too)
      { type: 'cross', on: 'drift', t: 1, n: 3, cells: ['heads2'], sub: [80 / 512, 25.6 / 192, 208 / 512, 153.6 / 192], w: [0.12, 0.15], h: [0.12, 0.15], sink: 0.5, lean: 0, root: 0, spread: 0, stagger: true, flat: true, leaf: { a: '#a898c8', b: '#e4dcf4', c: '#d8d0ec', mute: 0 } },          // (and the free ones)
    ],
    fx: { glow: [{ what: 'dome', on: ['thread', 'drift'], amount: 0.9, pulse: true }, { what: 'cross', amount: 0.45, pulse: true }], pulse: { beat: 6, depth: 0.35 }, glowColour: '#c8b4ff', glowMix: 0.5, day: 0.12,
      hover: [{ on: 'thread', what: 'wood', thread: true, bend: 1.5 }, { on: 'thread', what: ['cross', 'dome'] }, { on: 'drift', what: ['cross', 'dome'], free: true }], float: { bob: 0.05, drift: 0.035, wind: 1.0, beat: 4.5, shadow: 0.22, shadowSize: 1.3,
        // (FLORA ANSWERS, the game's maker's choice: "Now and then a free one drifts away on the wind and a new one grows":
        // each free globe has its own turns of half a minute, and in about one turn in seventeen in still air (one in seven
        // in a breeze, one in four in a strong wind) it lets go, drifts off down the wind rising and fading out of sight,
        // and a new one swells in its place: a plant's three or four free globes give one every two or three minutes in still
        // air, about one a minute in a breeze; the ones on threads stay)
        away: { every: 30, chance: 0.06, wind: 1.5 } } } },
  // ---------------------------------------------------------------- FLORA FANTASY 2: the last five plants for other worlds (SM/FLORA_FANTASY2.md)
  // Each uses the round's three new functions (glassy facets, hollow vessels, caps with an underside: lib/grow.js FX2,
  // 'crystals', 'vessels', a dome's `underside`) with round one's (glow, noticing a visitor). Original designs, from real
  // crystals, pitcher plants, parasol and bracket fungi, stony corals and umbrella-shaped seed heads.
  // CRYSTAL SHRUB: a low shrub of dark wiry stems carrying clusters of crystals, two to four from one foot at each node,
  // one big and the others smaller fanned round it, most of them six-sided columns drawn to a point (as quartz grows);
  // the old clusters low on the stems big and deep violet, the young ones at the tips small and clear as ice; each facet
  // flashes as the sun or the viewer moves, and a glint now and then; at night they catch the moon and glow faintly from
  // inside (FLORA FANTASY 2 FIX: clusters, not single crystals, which read as darts from a distance)
  { id: 'crystalShrub', label: 'Crystal shrub', family: 'Fantasy', height: 1.1, seedling: 0.22, vary: 0.12, noSeedLeaves: true, quality: { potato: 560, normal: 1100, gaming: 2000 }, floor: { crystals: 0.22 },
    wood: { bark: 'smooth', a: '#2a2430', b: '#5e5466' }, leaf: { a: '#480c74', b: '#8cc0f0', c: '#d8f0ff' }, wind: { sway: 0.9, flutter: 0 }, light: { mix: 0.4, dark: 0.5 },
    axes: [
      { tag: 'stem', n: [5, 7], ring: 0.08, out: [0.75, 1.25], len: [0.75, 1.0], lenRamp: [1, 0.75, 1], r0: 0.017, r1: 0.006, segs: 4, sides: 5, minSides: 3, strength: 0.1, wander: 0.3, level: 0, keep: true },
      { tag: 'twig', on: 'stem', n: 2, place: 'random', t: [0.3, 0.85], el: [0.35, 0.75], len: [0.22, 0.4], rOf: 0.6, r1: 0.003, segs: 3, sides: 3, strength: 0.12, wander: 0.25, level: 1 },
    ],
    foliage: [
      { type: 'crystals', on: 'stem', n: 4, t: [0.25, 1], size: [0.2, 0.26], sizeRamp: [1, 0.45], aspect: [0.32, 0.42], flat: [0.85, 1], waist: 0.08, column: 0.8, el: [0.7, 1.2], rise: 0.35, sides: [5, 6], tipLast: true, cluster: [3, 4], fan: [0.3, 0.62], smaller: [0.4, 0.72] },
      { type: 'crystals', on: 'twig', n: 1, t: [0.7, 1], size: [0.15, 0.19], sizeRamp: [0.9, 0.45], aspect: [0.32, 0.42], flat: [0.85, 1], waist: 0.08, column: 0.8, el: [0.7, 1.2], rise: 0.35, sides: [5, 6], tipLast: true, cluster: [2, 3], fan: [0.3, 0.6], smaller: [0.4, 0.72] },
    ],
    fx: { glass: [{ what: 'crystal' }], glassLook: { sharp: 220, flash: 1.3, twinkle: 3, clear: 1 }, glow: [{ what: 'crystal', amount: 0.4, pulse: true }], pulse: { beat: 8, depth: 0.5 }, glowColour: '#8a7aff', glowMix: 0.6, day: 0, writhe: { amount: 1.5, beat: 7 } } },
  // PITCHER GIANT: a low rosette of dark straps with a few huge standing pitchers round it, each wider than a person at
  // the mouth, a ribbed rolled rim, open to the sky (no lid: FLORA ANSWERS), joined by a leafy vine, pale inside with dark veins that darken to the bottom,
  // and a pool of liquid down in it that glows faintly at night; smaller pitchers still growing beside the big ones, their
  // lids still shut (after the ground pitchers of real pitcher plants)
  { id: 'pitcherGiant', label: 'Pitcher giant', family: 'Fantasy', height: 2.2, seedling: 0.2, vary: 0.1, noSeedLeaves: true, quality: { potato: 1100, normal: 1500, gaming: 3200 },          // (potato 1100: the climbing vine and its leaves, FLORA ANSWERS)
    wood: { bark: 'flesh', a: '#2e3a26', b: '#5a6a44' }, leaf: { a: '#6a1a34', b: '#b05470', c: '#3a4a2a', mute: 0 }, wind: { sway: 0.5, flutter: 0.5 }, light: { mix: 0.45, dark: 0.5 },
    axes: [{ tag: 'crown', len: 0.05, r0: 0.08, r1: 0.06, segs: 1, tube: false, strength: 0.5, wander: 0 }],
    foliage: [
      { type: 'leaves', on: 'crown', n: 14, t: [0, 1], cells: ['strap'], size: [1.4, 1.9], aspect: 0.18, el: [0.35, 0.75], droop: 0.25, leaf: { a: '#1e3a2e', b: '#4c6c4a', c: '#3a4a2a' } },
      { type: 'vessels', n: [5, 6], big: 3, ring: [0.75, 1.05], size: [1.15, 1.35], mouth: [0.38, 0.42], lean: [0.08, 0.2], sides: [11, 24], wall: 0.07, floor: 0.16, youngSize: 0.3, foot: '#56702e', bark: 'smooth',
        profile: [[0.3, 0], [0.56, 0.07], [0.8, 0.24], [0.9, 0.44], [0.84, 0.64], [0.76, 0.8], [0.8, 0.92], [1, 1]],
        lip: { r: 0.09, ribs: 22, a: '#5a1626', b: '#ead09a' }, inside: { a: '#d6dea4', b: '#4a0a1a', vein: '#9a1a30', veins: 0.7 }, liquid: { level: 0.35, a: '#1a0c06', b: '#5a3214' },
        // (FLORA ANSWERS, the game's maker: no lids ("it would look fine with no lid"), and "some vine that connects them with
        // small leaves along the vine": a green vine from the rosette's heart along the ground to each pitcher's foot and
        // from foot to foot round the ring, arching up between them, as a real pitcher plant's pitchers hang from its leaves)
        vine: { tag: 'vine', r: 0.024, a: '#2a4a1e', b: '#5c7c36', rise: 0.42, climb: 0.55 } },          // (its straps a little higher and less drooped, so they pass over the vine and not into the ground)
      { type: 'leaves', on: 'vine', n: 12, t: [0.12, 0.95], cells: ['lance'], size: [0.11, 0.16], aspect: 0.42, el: [0.5, 1.0], droop: 0.1, rise: 0.6, leaf: { a: '#264a1e', b: '#5e8a3a', c: '#3a4a2a' } },
    ],
    fx: { glow: [{ what: 'liquid', amount: 0.7, pulse: true }, { what: 'lip', amount: 0.16, pulse: true }], pulse: { beat: 9, depth: 0.3 }, glowColour: '#40e0d0', glowMix: 0.85, day: 0, writhe: { amount: 2, beat: 9 } } },
  // MUSHROOM TREE: a pale, slightly wandering stalk as thick as a trunk, tall enough to walk under, flared at its foot,
  // under one great rust-brown cap, a broad fleshy dome with a round, softly lobed outline and a thick rim rolled under a
  // little, with one or two smaller caps like it on side stalks below; under each, fine cream gills from the stalk to the
  // rim that glow a soft blue-white at night (as real glowing fungi do; kept clear of a well-known game's violet-and-teal
  // mushroom marsh, and of the library's glowing limes); young, a closed round button that opens to the dome
  // (FLORA FANTASY 2 FIX: the grown cap was a thin flat plate with a ragged outline, and its gills glowed lime)
  { id: 'mushroomTree', label: 'Mushroom tree', family: 'Fantasy', height: 5.6, seedling: 0.12, vary: 0.1, noSeedLeaves: true, quality: { potato: 600, normal: 1100, gaming: 2700 },
    wood: { bark: 'flesh', a: '#b8ae9a', b: '#ece4d2' }, leaf: { a: '#6a2412', b: '#c06a2a', mute: 0 }, wind: { sway: 0.7, flutter: 0 }, light: { mix: 0.4, dark: 0.4 },
    axes: [
      { tag: 'stalk', len: 4.7, youngLen: 0.35, r0: 0.36, r1: 0.26, flare: 1.7, flareH: 2, segs: 6, sides: 14, minSides: 8, strength: 0.35, wander: 0.11, lean: [0.02, 0.08], keep: true },
      { tag: 'tier', on: 'stalk', n: [1, 2.4], t: [0.3, 0.5], el: [0.15, 0.35], len: [2.2, 2.7], rOf: 0.42, r1: 0.1, segs: 5, sides: 10, minSides: 6, strength: 0.18, wander: 0.05, level: 1, keep: true, at: 0.35, full: 0.9 },
    ],
    foliage: [
      { type: 'domes', on: 'stalk', size: [2.5, 2.9], squash: [0.44, 0.5], sink: 0.02, lift: 3, bark: 'cap', part: 'cap', sides: [22, 34], wavy: 0.07, lobes: [4, 6], openAt: 0.45, openFull: 0.9, youngSize: 0.32,
        top: [[0.88, 0.02], [0.98, 0.13], [0.95, 0.32], [0.8, 0.56], [0.56, 0.78], [0.28, 0.94], [0, 1.0]], youngTop: [[0.4, -1.1], [0.5, -0.8], [0.56, -0.4], [0.56, 0.1], [0.47, 0.55], [0.27, 0.86], [0, 0.95]],
        under: [[0.88, 0.02], [0.72, 0.08], [0.42, 0.13], [0.12, 0.17]], youngUnder: [[0.4, -1.1], [0.32, -1.11], [0.22, -1.12], [0.12, -1.14]], underBark: 'flesh', gills: { a: '#5a4c44', b: '#e8e0d0' },
        underside: { kind: 'gills', n: 72, depth: 0.04, a: '#4a3e38', b: '#ece6d8' } },
      { type: 'domes', on: 'tier', size: [0.95, 1.15], squash: [0.46, 0.54], sink: 0.03, lift: 3, bark: 'cap', part: 'cap', sides: [14, 22], wavy: 0.08, lobes: [3, 5], openAt: 0.45, openFull: 0.9, youngSize: 0.3,
        top: [[0.88, 0.02], [0.98, 0.13], [0.95, 0.32], [0.8, 0.56], [0.56, 0.78], [0.28, 0.94], [0, 1.0]], youngTop: [[0.4, -1.1], [0.5, -0.8], [0.56, -0.4], [0.56, 0.1], [0.47, 0.55], [0.27, 0.86], [0, 0.95]],
        under: [[0.88, 0.02], [0.72, 0.08], [0.42, 0.13], [0.14, 0.17]], youngUnder: [[0.4, -1.1], [0.32, -1.11], [0.22, -1.12], [0.14, -1.14]], underBark: 'flesh', gills: { a: '#5a4c44', b: '#e8e0d0' },
        underside: { kind: 'gills', n: 50, depth: 0.04, a: '#4a3e38', b: '#ece6d8' } },
    ],
    // (FLORA ANSWERS, the game's maker: "I like the idea of the giant mushrooms coming in a few colors. But for the sake of a
    // default, I think the red with orange flecks is cool." Most of a grove keeps the rust red above; a few copies take a
    // cap after a real toadstool family, made strange, each with its own flecks (a copy's look: place(..., 'violet'), or
    // flora.plant('mushroomTree', { look: 'violet' }); the glow under the cap is the same in all)
    looks: [{ name: 'rust', share: 6 },
      { name: 'umber', share: 1, cap: { a: '#3a2416', b: '#d0a050' } },          // (a panther cap's: deep umber, ochre warts)
      { name: 'verdigris', share: 1, cap: { a: '#1c5650', b: '#bfe8d0' } },          // (a verdigris agaric's: blue-green, pale mint scales)
      { name: 'violet', share: 1, cap: { a: '#3c1e58', b: '#e070b8' } },          // (an amethyst deceiver's: deep violet, its flecks made pink)
      { name: 'sulphur', share: 1, cap: { a: '#b48c1c', b: '#f4f0e4' } }],          // (a sulphur tuft's: ochre-yellow, its flecks made white)
    fx: { glow: [{ what: 'gills', amount: 0.32, pulse: true }], pulse: { beat: 10, depth: 0.25 }, glowColour: '#cbd0f4', glowMix: 0.85, day: 0.02, writhe: { amount: 3.5, beat: 11 } } },
  // CORAL BUSH: a leafless bush of stony branches from one fused, knobbly foot, forking by twos in curves, round and
  // lumpy, thicker at each fork and tapering to blunt rounded tips, its skin pitted all over; chalky pale low down and
  // bright toward the growing tips; small rosettes of short soft tentacles (polyps) all along the upper branches that
  // pull right in when a visitor comes near and come out again slowly, glowing at night. Two varieties: the red,
  // upright, with pale polyps; the blue, lower and wider, turquoise-tipped with golden polyps (after stony branching
  // corals and the soft polyps of living ones; FLORA FANTASY 2 FIX: the branches were straight pipes with elbows and
  // each tip carried one little cap)
  ...[['coralBush', 'Coral bush (red)', '#8a1c1e', '#a8282a', '#e0383a', '#f06a64', '#ff9c84', '#ffd8bc', '#ff8a6a', 0], ['coralBushBlue', 'Coral bush (blue)', '#1a7486', '#2490a0', '#22c4c8', '#6adcdc', '#ffc860', '#ffe8a8', '#ffc860', 1]].map(([id, label, deep, deep2, bright, bright2, polyp, polyp2, glow, wide]) => ({
    id, label, family: 'Fantasy', height: wide ? 1.0 : 1.25, seedling: 0.2, vary: 0.12, noSeedLeaves: true, quality: { potato: wide ? 560 : 440, normal: 1150, gaming: 2400 },
    wood: { bark: 'cap', a: '#a49a88', b: '#dcd4c2', blendGrows: true, keepYoung: true, fade: [[0, '#988e7c', '#ada391'], [wide ? 0.22 : 0.34, '#aca290', '#c2b8a4'], [wide ? 0.55 : 0.72, deep, deep2], [wide ? 0.85 : 1.0, bright, bright2]] }, leaf: { a: bright, b: polyp, mute: 0 }, wind: { sway: 0.25, flutter: 0 }, light: { mix: 0.4, dark: 0.45 },
    axes: [
      { tag: 'base', n: wide ? [4, 5] : [3, 4], ring: wide ? 0.08 : 0.05, out: wide ? [0.9, 1.3] : [0.5, 0.85], len: wide ? [0.28, 0.34] : [0.36, 0.42], r0: 0.048, r1: 0.04, outline: [1, 0.9, 0.86, 0.88, 0.98], flare: 1, segs: 3, sides: 8, minSides: 5, strength: wide ? 0.08 : 0.15, wander: 0.2, knobs: 0.12, level: 0, keep: true, cap: 0.5, forkCone: true },
      { tag: 'fork1', on: 'base', n: 2, t: 1, arrange: 'opposite', frame: 'parent', el: wide ? [0.7, 0.95] : [0.78, 1.02], len: wide ? [0.26, 0.32] : [0.3, 0.36], rOf: 0.92, r1: 0.03, outline: [1, 0.88, 0.82, 0.84, 0.94], segs: 3, allSegs: [0.34, 0.67, 0.15], sides: 7, minSides: 5, strength: wide ? 0.16 : 0.24, wander: 0.32, knobs: 0.2, level: 1, keep: true, cap: 0.8, forkCone: true },
      { tag: 'fork2', on: 'fork1', n: 2, t: 1, arrange: 'opposite', frame: 'parent', el: [0.72, 1.0], len: [0.13, 0.19], rOf: 0.94, r1: 0.025, outline: [1, 0.9, 0.86, 0.92], segs: 2, allSegs: [0.5, 1, 0.3], sides: 6, minSides: 5, strength: 0.3, wander: 0.32, knobs: 0.2, level: 1, keepFrom: wide ? [0.01, 0.18] : [0, 0.15], cap: 1, forkCone: true, at: 0.25, full: 0.7 },          // (all its forks drawn from a little above the least detail; its children level 2, only ever drawn where it is)
      { tag: 'fork3', on: 'fork2', n: [1, 2], t: 1, arrange: 'opposite', frame: 'parent', el: [0.75, 1.05], len: [0.07, 0.11], rOf: 0.92, r1: 0.02, outline: [1, 0.94, 0.96], segs: 1, sides: 6, minSides: 5, strength: 0.3, wander: 0.2, knobs: 0.12, level: 2, cap: 1, at: 0.5, full: 0.95 },
      { tag: 'finger', on: 'fork1', n: [1, 2], place: 'random', t: [0.3, 0.7], el: [0.6, 0.95], len: [0.08, 0.13], rOf: 0.75, r1: 0.02, outline: [1, 1.04, 0.96, 1], segs: 2, sides: 6, minSides: 5, strength: 0.35, wander: 0.2, knobs: 0.16, level: 2, cap: 1, at: 0.3, full: 0.85 },
    ],
    foliage: [
      { type: 'domes', n: 1, ring: 0, size: wide ? [0.16, 0.19] : [0.12, 0.14], squash: [0.5, 0.6], sink: 0.12, bark: 'cap', leaf: { a: '#988e7c', b: '#ada391', mute: 0 }, sides: [6, 12], wavy: 0.14, lobes: [3, 4], top: [[1, 0], [0.92, 0.35], [0.7, 0.7], [0.38, 0.92], [0, 1]] },          // (the fused foot the branches rise from)
      { type: 'domes', on: ['fork1', 'fork2', 'fork3', 'finger'], along: [0.4, 0.95], n: [1.5, wide ? 2.8 : 3], withAxis: true, thin: true, size: [0.034, 0.042], squash: [0.8, 1], lift: 0.8, seat: 0.85, bark: 'flesh', leaf: { a: polyp, b: polyp2, mute: 0 }, rosette: { n: [5, 8], mouth: 0.36, width: 0.34, reach: 0.9, oneBelow: [0.3, 0.8] }, top: [[1, 0], [0, 1]] },          // (polyps all along the upper branches)
      ...['fork2', 'fork3', 'finger'].map((on) => ({ type: 'domes', on, t: 1, withAxis: true, size: [0.038, 0.046], squash: [0.8, 1], sink: 0.2, lift: 1, bark: 'flesh', leaf: { a: polyp, b: polyp2, mute: 0 }, rosette: { n: [5, 8], mouth: 0.36, width: 0.34, reach: 0.9, oneBelow: [0.3, 0.8] }, top: [[1, 0], [0, 1]] })),          // (and one on each growing tip)
    ],
    fx: { visit: { how: 'tuck', on: ['fork1', 'fork2', 'fork3', 'finger'], what: 'dome', near: 1.8, recover: 7, hold: 1.5, squash: 0.95 }, glow: [{ what: 'dome', on: ['fork1', 'fork2', 'fork3', 'finger'], amount: 1, pulse: true }, { what: 'wood', on: ['fork3', 'finger'], amount: 0, tips: 0.3, tipPow: 3 }], pulse: { beat: 6, depth: 0.45 }, glowColour: glow, glowMix: 0.7, day: 0.03, writhe: { amount: 1.5, beat: 6 } } })),
  // SKY-REED: a grove of very tall thin stalks, many times a person's height and thin as a wrist, smooth and unjointed,
  // each topped by one drooping umbrella: a thin, smooth, pale apricot skin stretched between dark plum ribs, drawn to a
  // point at each rib and dipping in a round scallop between, sagging a little between the ribs, the sun showing through
  // it; the ribs run on past the rim as hanging points. At night the skin is dark and only the ribs and their points
  // glow, a warm frame under each umbrella (never a lampshade lit from inside); the stalks sway slowly in the wind; young,
  // the umbrella is a furled bud that opens, and in a grove some are still half furled
  // (FLORA FANTASY 2 FIX: the skin read as wood veneer, the outline as a plain polygon)
  { id: 'skyReed', label: 'Sky-reed', family: 'Fantasy', height: 7.6, seedling: 0.1, vary: 0.12, noSeedLeaves: true, quality: { potato: 520, normal: 800, gaming: 1380 },
    wood: { bark: 'smooth', a: '#56603e', b: '#a4ae7a' }, leaf: { a: '#f0cc9a', b: '#f2cf9e', mute: 0 }, wind: { sway: 2.4, flutter: 0 }, light: { mix: 0.4, dark: 0.3 },
    axes: [
      { tag: 'stalk', n: [4, 6], ring: 0.7, out: [0.06, 0.16], len: [5.4, 7.0], lenRamp: [1, 0.75, 1], youngLen: 0.25, r0: 0.045, r1: 0.028, flare: 1.3, segs: 9, sides: 6, minSides: 3, strength: 0.4, wander: 0.06, level: 0, keep: true },
    ],
    foliage: [
      { type: 'domes', on: 'stalk', t: 1, size: [1.0, 1.25], squash: [0.44, 0.52], sink: 0.08, lift: 0.4, bark: 'flesh', underBark: 'flesh', wavy: 0, openAt: 0.3, openFull: 0.85, openVary: 0.6, youngSize: 0.4,
        ribs: 7, ribSides: [2, 3], ribShape: 'point', ribDepth: 0.15, ribPow: 0.8, ribLift: 0.08,
        top: [[0.94, -1.0], [0.88, -0.56], [0.7, -0.16], [0.42, 0.09], [0, 0.2]], youngTop: [[0.16, -1.7], [0.2, -1.05], [0.18, -0.45], [0.11, 0.02], [0, 0.22]],
        under: [[0.94, -1.0], [0.86, -0.54], [0.64, -0.14], [0.34, 0.09], [0.04, 0.17]], youngUnder: [[0.16, -1.7], [0.17, -1.07], [0.15, -0.5], [0.09, 0.0], [0.04, 0.15]], gills: { a: '#e8c290', b: '#eac594' },
        underside: { kind: 'ribs', n: 7, depth: 0.04, width: 0.022, rib: '#4a1a26', from: 0, tips: 0.12, noSkin: true, flatBelow: 0.12 } },
    ],
    fx: { skin: [{ what: ['dome', 'gills'] }], glassLook: { skin: 1.2 }, glow: [{ what: 'gills', amount: 0.5, pulse: true }], pulse: { beat: 11, depth: 0.35 }, glowColour: '#ffc080', glowMix: 0.8, day: 0, writhe: { amount: 1.5, beat: 10 } } },
  // ---------------------------------------------------------------- FLORA DESERT: the desert plants from the Plant list
  // Each held against photographs (reference/flora/<id>/, kept outside the repository) and kept apart from the yucca (a
  // stemless rosette with a cream bell stalk), the aloe, the saguaro, the sagebrush and from each other (SM/FLORA_DESERT.md).
  // TRUNKED YUCCA (yucca cane, the game's maker's house plant): two to four bare grey-brown canes of different heights, a
  // few with a side branch, each topped with a green rosette of long glossy blade leaves arching out every way, and under
  // each rosette a skirt of dead straw leaves hanging down the cane; green and healthy, not dusty
  { id: 'yuccaCane', label: 'Trunked yucca (yucca cane)', family: 'Desert', height: 2.4, seedling: 0.12, vary: 0.12, noSeedLeaves: true, bloomShare: 0.25, bloomAxes: ['panicle'],
    wood: { bark: 'rings', a: '#86705a', b: '#c8b292', keepYoung: true }, leaf: { a: '#18421e', b: '#4f8e36', c: '#6a6a4a', gloss: 0.25 },
    light: { mix: 0.5, dark: 0.6 }, wind: { sway: 0.5, flutter: 0.35 },
    axes: [
      { tag: 'cane', n: [2, 4], ring: 0.1, out: [0.05, 0.3], len: [0.7, 2.0], r0: [0.07, 0.1], r1: 0.06, segs: 4, sides: 8, minSides: 6, strength: 0.35, wander: 0.07, flare: 1.35, flareH: 2, roots: 4, level: 0, keep: true },
      { tag: 'branch', on: 'cane', n: [0, 1.4], place: 'random', t: [0.4, 0.7], el: [0.45, 0.85], len: [0.3, 0.5], rOf: 0.75, r1: 0.035, segs: 3, sides: 6, strength: 0.5, wander: 0.05, level: 1, keep: true, at: 0.5 },
      { tag: 'panicle', on: 'cane', n: [0, 1.3], t: [1, 1], el: [1.45, 1.57], len: [1.3, 1.45], r0: 0.016, r1: 0.008, segs: 3, sides: 5, strength: 0.6, wander: 0.03, level: 1, keep: true, at: 0.9, full: 1, wood: { bark: 'fibre', a: '#5a7040', b: '#93a56c' } },          // (outdoors an old cane sends up a stalk of cream bells from its rosette; a houseplant hardly ever)
    ],
    foliage: [
      { type: 'leaves', on: 'cane', n: 50, t: [0.94, 1], cells: ['lance'], size: [0.46, 0.66], aspect: 0.12, el: [-0.55, 1.3], droop: 0.12 },
      { type: 'leaves', on: 'branch', n: 30, t: [0.93, 1], cells: ['lance'], size: [0.4, 0.58], aspect: 0.12, el: [-0.55, 1.3], droop: 0.12 },
      { type: 'leaves', on: 'cane', n: 34, t: [0.84, 0.93], cells: ['strap'], size: [0.38, 0.52], aspect: 0.09, el: [-1.35, -0.9], droop: 0, at: 0.25, leaf: { a: '#5e4a2e', b: '#b49a62', c: '#6a5a40' } },          // (the skirt of dead leaves)
      { type: 'leaves', on: 'branch', n: 14, t: [0.82, 0.92], cells: ['strap'], size: [0.3, 0.42], aspect: 0.08, el: [-1.3, -0.95], droop: 0, at: 0.25, leaf: { a: '#5e4a2e', b: '#b49a62', c: '#6a5a40' } },
    ],
    flowers: { flower: 'yucca', on: ['panicle'], share: 1, where: 'top', from: 0.9, size: 1.6 } },
  // RED YUCCA (Hesperaloe): a grass-like fountain of narrow arching grey-green leaves, and tall thin arching red stalks hung
  // loosely all along their upper half with coral-pink tubes
  { ...((h) => ({ ...h, foliage: [...h.foliage, { type: 'cross', n: 4, cells: ['rush'], w: [0.9, 1.0], h: [0.85, 0.95], lean: [0.2, 0.4], sink: 0.05, root: 0.4 }] }))(herb({ id: 'redYucca', label: 'Red yucca', height: 1.45, leaf: { a: '#4a6036', b: '#96aa74', c: '#6a6a4a' }, wood: { bark: 'fibre', a: '#7a3036', b: '#c06a64' }, stalks: 6, ring: 0.06, out: [0.2, 0.5], stalk: [1.2, 1.6], r0: 0.0065, sag: [0.18, 0.32], strength: 0.12, cell: 'strap', leaves: 80, size: [0.7, 1.05], aspect: 0.02, el: [0.8, 1.52], droop: 1.0, flower: 'redYucca', bloomShare: 0.6, bloomAxes: ['stalk'] })), family: 'Desert', noSeedLeaves: true, flowers: { flower: 'redYucca', on: ['stalk'], share: 1, from: 0.5, as: 'head' } },
  // PRICKLY PEAR: flat oval pads standing on pads, each in or near the plane of the one it grows from, three or four tiers
  // high; pale spines in tufts in a diamond grid over every pad (painted on its skin, the `pad` bark); waxy yellow cups
  // along the top rims in spring, red-purple fruit there after (each flower on its own short green ovary, the fruit to be)
  { id: 'pricklyPear', label: 'Prickly pear', family: 'Desert', height: 1.2, seedling: 0.18, girth: 1,          // (girth 1: a young pad has a grown pad's shape, only smaller)
    vary: 0.12, noSeedLeaves: true, map: { stems: true, segs: 2 },
    wood: { bark: 'pad', a: '#9aaa70', b: '#f6eed2', keepYoung: true }, leaf: { a: '#3b2a14', b: '#f0c83a', c: '#f6f1dc' },
    light: { dark: 0.3 }, wind: { sway: 0.04, flutter: 0 },          // (a cactus hardly moves)
    axes: [
      { tag: 'pad0', n: [2.5, 3.6], ring: 0.14, lean: [0.05, 0.35], out: [0.2, 0.55], len: [0.26, 0.32], r0: [0.14, 0.155], r1: 0.05, flat: 0.22, twist: 0.6, outline: [0.3, 0.66, 0.88, 0.98, 1, 0.88, 0.58], segs: 5, sides: 8, cap: 0.4, flare: 1, roots: 0, strength: 0.02, wander: 0.03, level: 0, keep: true },
      { tag: 'pad1', on: 'pad0', n: [1.2, 2.6], t: [0.72, 0.95], surface: 0.45, el: [0.2, 0.95], plane: 0.65, twist: 0.9, len: [0.22, 0.29], r0: [0.125, 0.14], r1: 0.045, flat: 0.22, outline: [0.3, 0.66, 0.88, 0.98, 1, 0.88, 0.58], segs: 5, sides: 8, cap: 0.4, strength: 0.03, wander: 0.04, level: 1, keep: true },
      { tag: 'pad2', on: 'pad1', n: [0.6, 2.2], t: [0.72, 0.95], surface: 0.45, el: [0.2, 0.95], plane: 0.65, twist: 0.9, len: [0.2, 0.27], r0: [0.11, 0.125], r1: 0.04, flat: 0.22, outline: [0.3, 0.66, 0.88, 0.98, 1, 0.88, 0.58], segs: 5, sides: 8, cap: 0.4, strength: 0.03, wander: 0.04, level: 2, keep: true },
      { tag: 'pad3', on: 'pad2', n: [0, 1.4], t: [0.75, 0.95], surface: 0.45, el: [0.25, 0.95], plane: 0.65, twist: 0.9, len: [0.17, 0.23], r0: [0.095, 0.11], r1: 0.035, flat: 0.22, outline: [0.3, 0.66, 0.88, 0.98, 1, 0.88, 0.58], segs: 5, sides: 8, cap: 0.4, strength: 0.03, wander: 0.04, level: 3, keep: true },
      { tag: 'rim', on: 'pad1', n: [0, 1.4], t: [0.93, 1], surface: 0.5, plane: 1, el: [0.6, 1.2], len: 0.06, r0: 0.009, r1: 0.007, segs: 1, sides: 5, strength: 0, wander: 0, level: 2, keep: true, wood: { bark: 'pad', a: '#5a8a40', b: '#e8dcb0' } },
      { tag: 'rim', on: 'pad2', n: [0.5, 2.2], t: [0.93, 1], surface: 0.5, plane: 1, el: [0.6, 1.2], len: 0.06, r0: 0.009, r1: 0.007, segs: 1, sides: 5, strength: 0, wander: 0, level: 3, keep: true, wood: { bark: 'pad', a: '#5a8a40', b: '#e8dcb0' } },
      { tag: 'rim', on: 'pad3', n: [0.5, 2.2], t: [0.93, 1], surface: 0.5, plane: 1, el: [0.6, 1.2], len: 0.06, r0: 0.009, r1: 0.007, segs: 1, sides: 5, strength: 0, wander: 0, level: 4, keep: true, wood: { bark: 'pad', a: '#5a8a40', b: '#e8dcb0' } },
    ],
    foliage: [],
    flowers: { flower: 'opuntia', on: ['rim'], share: 0.75, from: 0.55 } },
  // BARREL CACTUS: a squat round-topped barrel, a little taller than wide when old, leaning a little; twenty-odd deep ribs,
  // a cage of long hooked red-tan spines down every crest (the `barrel` bark); a ring of orange-red cups round the crown,
  // then a crown of yellow fruit
  { id: 'barrelCactus', label: 'Barrel cactus', family: 'Desert', height: 0.95, seedling: 0.08, girth: 0.7, vary: 0.15, noSeedLeaves: true, map: { stems: true },
    wood: { bark: 'barrel', a: '#86966a', b: '#dcae8a', keepYoung: true }, leaf: { a: '#3b2a14', b: '#f0c83a', c: '#f6f1dc' },
    light: { dark: 0.45 }, wind: { sway: 0.02, flutter: 0 },
    axes: [
      { tag: 'body', len: 0.62, r0: 0.31, r1: 0.1, outline: [0.9, 1.0, 1.04, 1.05, 1.04, 1.0, 0.9, 0.68], flare: 1, flareH: 0.6, segs: 8, ribs: 22, ribDepth: 0.2, sides: 11, strength: 0.4, wander: 0.01, lean: [0.04, 0.16], cap: 0.32 },
      { tag: 'crown', on: 'body', n: 13, t: [0.97, 0.99], surface: 0.62, el: [1.0, 1.2], len: 0.06, r0: 0.013, r1: 0.011, segs: 1, sides: 5, strength: 0, wander: 0, level: 1, keep: true, at: 0.6, wood: { bark: 'fibre', a: '#8a8a52', b: '#c8c09a' } },
    ],
    foliage: [],
    flowers: { flower: 'barrel', on: ['crown'], share: 0.9, from: 0.6 } },
  // TEDDY-BEAR CHOLLA: a short trunk, dark and shaggy below with old dead spines, carrying near its top a dense head of short
  // stubby branches made of joints; every joint wears a coat of pale gold-silver spines so thick it looks fuzzy and glows
  // against the light (spines painted on the skin, the `cholla` bark, and on crossed cards along each joint that stand
  // out past it: `chollaJoint`)
  { id: 'cholla', label: 'Teddy-bear cholla', family: 'Desert', height: 1.2, seedling: 0.1, girth: 1.2, youngReach: 1,          // (youngReach 1: a joint is a joint's size at any age)
    vary: 0.12, noSeedLeaves: true, map: { stems: true, segs: 1 },
    // (its colours fade up the plant, wood and joint cards alike, from a dark rusty brown at the very foot, through the rusty
    // orange-brown of old dead spines, to the pale joints: never black, and no band where one colour meets the next, as in the
    // game's maker's photographs; a young plant pale, its fade at the same share of its height: CHOLLA)
    wood: { bark: 'cholla', a: '#3c3024', b: '#6e5a40', fade: [[0, '#4a2c1a', '#82543a'], [0.22, '#6c4228', '#b07648'], [0.55, '#8c7448', '#d2ac76'], [0.95, '#a09c6c', '#ece0b0']], blendGrows: true, keepYoung: true },
    leaf: { a: '#a8965e', b: '#eed8a0', c: '#6a5a40', fade: [[0, '#563620', '#9a6640'], [0.22, '#74482a', '#bc824e'], [0.55, '#968050', '#dab47a'], [0.95, '#a8965e', '#eed8a0']] },
    light: { dark: 0.2, through: 0.55, cardDark: 0.2 }, wind: { sway: 0.03, flutter: 0 },
    axes: [
      { tag: 'trunk', len: 0.4, r0: 0.05, r1: 0.045, segs: 3, sides: 8, minSides: 6, strength: 0.35, wander: 0.1, lean: [0, 0.12], flare: 1.05, roots: 0, footShade: [0.82, 0.92, 0.97] },          // (footShade: only a little darker where it meets the soil, its colours already dark there, so no black band at the foot: CHOLLA)
      { tag: 'upper', on: 'trunk', n: 1, t: [1, 1], el: [1.42, 1.57], len: [0.42, 0.5], rOf: 0.92, r1: 0.04, segs: 3, sides: 8, minSides: 6, strength: 0.35, wander: 0.1, level: 1, keep: true, at: 0.3, full: 0.75 },          // (the trunk goes on up as the plant ages: a young cholla is a stub with a few joints)
      { tag: 'branch', on: 'trunk', n: [5, 6], place: 'random', t: [0.45, 1], at: 0, full: 0.3, el: [0.2, 1.1], len: [0.12, 0.16], rOf: 0.85, r1: 0.036, segs: 2, sides: 7, minSides: 4, strength: 0.25, wander: 0.2, level: 1, keep: true, cap: 0.7 },
      { tag: 'branch', on: 'upper', n: [6, 8], place: 'random', t: [0.1, 1], el: [0.2, 1.1], len: [0.12, 0.16], rOf: 0.85, r1: 0.036, segs: 2, sides: 7, minSides: 4, strength: 0.25, wander: 0.2, level: 1, keep: true, cap: 0.7 },
      { tag: 'j1', on: 'branch', n: [1.2, 2.5], t: [0.9, 1], spread: 1.0, lift: 0.4, len: [0.1, 0.14], rOf: 0.95, r1: 0.038, segs: 2, sides: 6, minSides: 4, strength: 0.2, wander: 0.15, level: 2, cap: 0.7, at: 0.05, full: 0.45 },
      { tag: 'j2', on: 'j1', n: [0.4, 1.7], t: [0.9, 1], spread: 1.0, lift: 0.35, len: [0.09, 0.12], rOf: 0.95, r1: 0.034, segs: 1, sides: 6, minSides: 4, strength: 0.2, wander: 0.15, level: 3, cap: 0.7, at: 0.15, full: 0.6 },
    ],
    foliage: [
      { type: 'cross', on: 'branch', t: 0, along: true, n: 2, w: [0.13, 0.14], h: [0.15, 0.18], lean: 0, root: 0, cells: ['chollaJoint'] },
      { type: 'cross', on: 'j1', t: 0, along: true, n: 2, w: [0.12, 0.13], h: [0.13, 0.16], lean: 0, root: 0, cells: ['chollaJoint'] },
      { type: 'cross', on: 'j2', t: 0, along: true, n: 2, w: [0.11, 0.12], h: [0.11, 0.14], lean: 0, root: 0, cells: ['chollaJoint'] },
    ],
    flowers: { flower: 'cholla', on: ['j2', 'j1'], share: 0.35, from: 0.6, as: 'head' } },
  // OCOTILLO: a vase of many long thin grey spiny whips straight up from one root, a little out at the top; bare most of
  // the year, a dense spike of scarlet tubes at every tip in spring; small green leaves all up the whips after rain, gone
  // again in the dry (`leafSeason`: in leaf from the spring rains through its flowering, the red tips over a leafy plant as
  // in the game's maker's photograph, bare through the dry early summer as the flowers fade, then in full leaf again after
  // the summer rains at the season's end). In leaf every cane is clothed nearly its whole length in small bright green
  // leaves close to it: a strip up each cane carrying their picture (the `ocotillo` cell, laid up the cane as a willow's
  // strand is down its own), so the dense leaves cost a few triangles a cane: CHOLLA OCOTILLO
  { id: 'ocotillo', label: 'Ocotillo', family: 'Desert', quality: { potato: 540 }, height: 4.6, seedling: 0.06, vary: 0.15, noSeedLeaves: true, map: { stems: true, segs: 2 },
    wood: { bark: 'fibre', a: '#5e5446', b: '#9a8e7a', keepYoung: true }, leaf: { a: '#2e6a1e', b: '#78b03e', c: '#4a4438' },          // (canes a darker grey-brown between the leaves)
    leafSeason: [[0, 1], [1.15, 1], [1.35, 0], [1.6, 0], [1.8, 1], [2, 1]], floor: { strands: 0.7 },
    light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.9, flutter: 0.5 },          // (long thin whips: they sway)
    axes: [
      { tag: 'cane', n: [15, 20], ring: 0.3, out: [0.35, 0.8], len: [2.6, 4.4], r0: [0.03, 0.042], r1: 0.012, segs: 5, sides: 5, strength: 0.05, wander: 0.14, sag: [0.02, 0.12], flare: 1.25, flareH: 3, roots: 0, level: 1, keep: true, at: 0, full: 0.15 },
    ],
    foliage: [{ type: 'strands', on: 'cane', cell: 'ocotillo', width: [0.32, 0.36], turn: 0.5, woody: false }],          // (woody: false: canes, not a tree's limbs, so it grows as before)
    flowers: { flower: 'ocotillo', on: ['cane'], share: 0.85, from: 0.5, as: 'head' } },
  // AGAVE (century plant): a wide rosette, twice as wide as tall, of thick blue-grey leaves, the outer ones spreading and
  // curving down, the inner ones upright; hooked brown teeth down both edges and a long dark spine at the tip (painted on
  // the `agave` leaf picture); an old plant sends up one giant pole, branched near the top into a candelabra of yellow
  // flower clusters (one plant in ten in a field)
  { id: 'agave', label: 'Agave (century plant)', towers: true, family: 'Desert', height: 1.4, seedling: 0.12, vary: 0.12, noSeedLeaves: true, bloomShare: 0.1, bloomAxes: ['pole', 'arm'],
    wood: { bark: 'fibre', a: '#5a6a40', b: '#a0aa70' }, leaf: { a: '#566e68', b: '#9aaea0', c: '#3c2a1c', gloss: 0.2 },
    light: { lump: 0.15, mix: 0.4, dark: 0.55, through: 0.4 }, wind: { sway: 0.15, flutter: 0 },          // (thick stiff leaves: nearly still)
    axes: [
      { tag: 'base', len: 0.05, r0: 0.08, r1: 0.07, flare: 1, roots: 0, segs: 1, sides: 8, strength: 0.5, wander: 0, cap: 0.5 },
      { tag: 'blade', on: 'base', n: 24, min: 6, t: [0.1, 1], surface: 0.55, azJitter: 0.4, el: [0.32, 0.62], elRamp: [0, 0.95, 1.2], len: [1.35, 1.6], lenRamp: [1, 0.62, 1.4], tube: false, segs: 4, strength: 0.12, sag: [0.03, 0.1], wander: 0.02, level: 1, at: 0, full: 0.6 },
      { tag: 'pole', on: 'base', n: 1, t: [1, 1], el: [1.5, 1.56], len: [5.0, 6.2], r0: 0.07, r1: 0.022, segs: 6, sides: 7, strength: 0.4, wander: 0.025, level: 1, keep: true, at: 0.94, full: 0.98 },
      { tag: 'arm', on: 'pole', n: [11, 15], t: [0.52, 0.96], el: [0.15, 0.45], len: [0.4, 0.65], lenRamp: [1, 0.45, 1], rOf: 0.45, r1: 0.012, segs: 3, sides: 4, strength: 0.55, wander: 0.05, level: 2, keep: true },
    ],
    foliage: [{ type: 'frond', on: 'blade', cell: 'agave', width: [0.55, 0.62], fold: 0.6, roll: 0.05 }],
    flowers: { flower: 'agave', on: ['arm'], share: 1, from: 0.95 } },
  // CREOSOTE BUSH: an open vase of many thin grey stems from the ground, forking near their ends, small dark olive leaves in
  // sparse bunches at the twig ends with much air between (no dark layer behind them: the sky shows through), small yellow
  // flowers scattered over it, then fuzzy white seed balls
  { id: 'creosote', label: 'Creosote bush', family: 'Desert', height: 1.8, seedling: 0.1, vary: 0.15, noSeedLeaves: true, youngLeaves: 1, quality: { potato: 550, normal: 1340, gaming: 3200 },
    crown: { c: [0, 1.15, 0], r: [0.95, 0.7, 0.95] },
    wood: { bark: 'fibre', a: '#3a3630', b: '#7e786c' }, leaf: { a: '#646e3a', b: '#b0b676', c: '#5a564a' },
    wind: { sway: 1, flutter: 0.45 },
    axes: [
      { tag: 'stem', n: 11, ring: 0.2, out: [0.45, 1.0], len: [1.15, 1.6], r0: [0.012, 0.018], r1: 0.005, segs: 4, sides: 4, strength: 0.08, wander: 0.12, level: 1, keep: true, at: 0, flare: 1.15 },
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.25, 1.0], spread: 0.6, lift: 0.6, len: [0.3, 0.5], rOf: 0.6, r1: 0.003, segs: 3, sides: 3, strength: 0.08, wander: 0.2, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.4, 1.0], spread: 0.8, lift: 0.4, len: [0.12, 0.22], rOf: 0.6, r1: 0.0015, segs: 2, sides: 3, strength: 0.08, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'fork', t: 0.5, prob: 0.5, s: 0.85 }, { tag: 'stem', t: 1 }, { tag: 'stem', t: 0.35, prob: 0.5, s: 0.8 }], apart: 0.13, r: [0.1, 0.15], count: 4, size: 0.26, spray: true, flat: 0.7, upBias: 0.5, cells: ['creosote'], backing: false }],
    flowers: { flower: 'creosote', on: ['twig', 'fork'], share: 0.3, as: 'cloud', along: 2, gap: 0.2, count: 2, puff: 0.018, card: 0.032, from: 0.5, fruit: { a: '#cbc4b4', b: '#fbf9f4', card: 0.045, count: 2, cell: 'berries' } } },
  // RABBITBRUSH: a rounded broom of many upright felted grey-green stems from the ground, thread-thin leaves, and in late
  // season flat golden heads at every twig's end, so many the bush turns yellow (drawn by the cardful)
  { id: 'rabbitbrush', label: 'Rabbitbrush', family: 'Desert', height: 1.1, seedling: 0.12, vary: 0.15, quality: { potato: 420, normal: 1340, gaming: 3200 },
    crown: { c: [0, 0.58, 0], r: [0.6, 0.5, 0.6] },
    wood: { bark: 'fibre', a: '#6e705e', b: '#b8bca4' }, leaf: { a: '#6e8060', b: '#c2ccaa', c: '#8a947a' }, youngLeaves: 1.1,
    wind: { sway: 1, flutter: 0.45 },
    axes: [
      { tag: 'stem', n: 12, ring: 0.12, out: [0.45, 1.0], len: [0.58, 0.85], r0: [0.008, 0.012], r1: 0.004, segs: 4, sides: 4, strength: 0.14, wander: 0.08, level: 1, keep: true, at: 0, flare: 1.15 },
      { tag: 'twig', on: 'stem', n: 3, even: true, t: [0.45, 1.0], spread: 0.4, lift: 0.8, len: [0.15, 0.28], rOf: 0.6, r1: 0.002, segs: 2, sides: 3, strength: 0.1, wander: 0.12, level: 2 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'stem', t: 1 }, { tag: 'stem', t: 0.6, prob: 0.7, s: 0.9 }, { tag: 'stem', t: 0.32, prob: 0.6, s: 0.8 }], apart: 0.08, r: [0.1, 0.14], count: 5, size: 0.22, spray: true, flat: 0.8, upBias: 0.8, cells: ['broom'], backCell: 'broom', backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'rabbitbrush', on: ['twig', 'stem'], share: 1, as: 'cloud', along: 2, gap: 0.2, count: 4, puff: 0.026, card: 0.04, from: 0.4, fruit: { a: '#bdb49a', b: '#f2ecd8', card: 0.06, count: 3, cell: 'corymb' } } },
  // ---------------------------------------------------------------- FLORA PALMS: the palms and odd trees from the Plant list
  // Each held against photographs (reference/flora/<id>/, kept outside the repository) and kept apart from the palm (the
  // coconut palm), the cycad, the tree fern, the trunked yucca, the yucca, the agave, the reeds and rushes, the sagebrush and
  // the creosote, and from each other (SM/FLORA_PALMS.md).
  // After TreeGen Studio's presets (MIT, rigs/treegen-trial): the dragon tree's fork in two again and again with a rosette at
  // each last tip and none along the limbs; the Joshua tree's crooked forks, each arm ending in its own ball; the fan palm's
  // round head of pleated fans over a skirt of dead ones; their starting colours (leaf, leaf tip, bark). Ideas only, no code.
  // JOSHUA TREE: a short trunk, grey-brown and corky low down, shaggy higher up with dead leaves hanging down it, forking into
  // thick crooked arms that fork again, every arm ending in a dense ball of stiff spiky blue-green leaves pointing every way,
  // dead leaves hanging under each ball; dense cream-green flower clusters at some arm ends in spring
  { id: 'joshuaTree', label: 'Joshua tree', family: 'Desert', height: 6, floor: { cards: 0.08, leaves: 0 }, sprout: { n: 3, len: 0.32 },          // (a young one a burst of its own stiff leaves, never broad first leaves)
    quality: { potato: 680, normal: 2300, gaming: 5500 }, seedling: 0.06, vary: 0.12, noSeedLeaves: true, youngReach: 0.7, bloomShare: 0.35,
    wood: { bark: 'fibre', a: '#776a58', b: '#ae9f84', keepYoung: true }, leaf: { a: '#36483a', b: '#8ea072', c: '#6a5a40', gloss: 0.15 },
    light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.12, flutter: 0.08 },          // (stiff: it barely moves)
    axes: [          // (each limb forks at its end, in two or three, after a flowering: one thick crooked limb a branch, never two side by side)
      { tag: 'trunk', len: 2.1, r0: 0.32, r1: 0.25, segs: 4, sides: 9, strength: 0.3, wander: 0.06, lean: [0, 0.12], flare: 1.4, flareH: 1.4, roots: 4, bare: true },
      { tag: 'arm', on: 'trunk', n: [3, 4], t: [1, 1], frame: 'parent', el: [0.25, 0.75], len: [0.95, 1.25], rOf: 0.82, r1: 0.13, segs: 3, sides: 7, minSides: 4, strength: 0.3, wander: 0.22, at: 0.22, full: 0.5, bare: true, level: 1, keep: true },
      { tag: 'arm2', on: 'arm', n: [2, 2.8], t: [1, 1], frame: 'parent', el: [0.35, 0.85], len: [0.65, 0.9], rOf: 0.82, r1: 0.1, segs: 3, sides: 6, minSides: 3, strength: 0.32, wander: 0.24, at: 0.3, full: 0.6, bare: true, level: 2, keep: true },
      { tag: 'arm3', on: 'arm2', n: [1.6, 2.4], t: [1, 1], frame: 'parent', el: [0.4, 0.9], len: [0.45, 0.65], rOf: 0.82, r1: 0.075, segs: 2, sides: 5, minSides: 3, strength: 0.32, wander: 0.24, at: 0.36, full: 0.68, level: 3, keep: true },
      { tag: 'arm4', on: 'arm3', n: [1.2, 2.4], t: [1, 1], frame: 'parent', el: [0.4, 0.9], len: [0.35, 0.5], rOf: 0.85, r1: 0.06, segs: 1, sides: 4, minSides: 3, strength: 0.32, wander: 0.2, at: 0.42, full: 0.78, level: 4, keep: true },
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'arm3', t: 1 }, { tag: 'arm4', t: 1 }], r: [0.11, 0.14], count: 12, size: 0.34, spray: true, flat: 0.25, upBias: 0.1, cells: ['spikes'], backing: false },          // (the leaf ball: a few sprays of stiff leaves round each arm's end, and single leaves for its spikes)
      { type: 'leaves', on: 'arm3', n: 14, t: [0.88, 1], cells: ['strap'], size: [0.22, 0.28], aspect: 0.07, el: [-1.0, 1.5], droop: 0.02 },
      { type: 'leaves', on: 'arm4', n: 14, t: [0.86, 1], cells: ['strap'], size: [0.22, 0.28], aspect: 0.07, el: [-1.0, 1.5], droop: 0.02 },
      { type: 'leaves', on: 'arm4', n: 10, t: [0.35, 0.82], cells: ['lance'], size: [0.2, 0.25], aspect: 0.09, el: [-1.45, -1.1], droop: 0, leaf: { a: '#5e4a32', b: '#a08a62', c: '#6a5a40' } },          // (a brown skirt of dead leaves under each ball)
      { type: 'leaves', on: 'arm3', n: 10, t: [0.3, 0.86], cells: ['lance'], size: [0.2, 0.25], aspect: 0.09, el: [-1.45, -1.1], droop: 0, leaf: { a: '#5e4a32', b: '#a08a62', c: '#6a5a40' } },
      { type: 'leaves', on: 'arm', n: 10, t: [0.4, 0.95], cells: ['lance'], size: [0.18, 0.24], aspect: 0.09, el: [-1.45, -1.1], droop: 0, leaf: { a: '#6a5a44', b: '#aa9a78', c: '#6a5a40' } },          // (the shaggy coat of dead leaves down the limbs and the trunk)
      { type: 'leaves', on: 'trunk', n: 24, t: [0.25, 1], cells: ['lance'], size: [0.2, 0.28], aspect: 0.09, el: [-1.45, -1.15], droop: 0, leaf: { a: '#6a5a44', b: '#aa9a78', c: '#6a5a40' } },
    ],
    flowers: { flower: 'joshua', on: ['arm3', 'arm4'], share: 0.35, where: 'top', from: 0.75, as: 'cloud', count: 2, card: 0.085, puff: 0.015, fruit: { a: '#56622c', b: '#a2aa5c', card: 0.035, count: 2, cell: 'berries' } } },          // (a dense cream cluster at an arm's end in spring, then a bunch of fat green fruit)
  // CALIFORNIA FAN PALM (Washingtonia filifera): a thick straight grey column, a round head of stiff fan leaves on long
  // stalks, and below it a thick skirt of dead leaves hanging down the trunk; not the coconut palm (`palm`: a slender
  // leaning trunk and long feather fronds)
  { id: 'fanPalm', label: 'California fan palm', family: 'Palms, ferns and cycads', height: 15, girth: 1.8, quality: { potato: 300, normal: 670, gaming: 1600 }, seedling: 0.1, trunkLate: [0.35, 0.85], vary: 0.12, noSeedLeaves: true,
    wood: { bark: 'rings', a: '#8e8070', b: '#bcae98', scaleA: '#4a3a28', scaleB: '#8a6d48', cut: '#a58a60', scaleBark: 'fibre' },
    leaf: { a: '#42603a', b: '#a6b47a', c: '#6a5a3a', gloss: 0.25, through: 0.45 },
    light: { lump: 0.25, mix: 0.4, dark: 0.7 }, wind: { sway: 0.7, flutter: 0.5 },
    axes: [
      { tag: 'trunk', len: 12.6, youngLen: 0.08, r0: 0.46, r1: 0.26, flare: 1.45, flareH: 1.6, roots: 0, segs: 6, sides: 10, strength: 0.5, wander: 0.008, lean: [0, 0.04], cap: 0.6 },
      { tag: 'frond', on: 'trunk', n: 56, min: 6, t: [0.95, 1], surface: 0.3, azJitter: 0.6, el: [-0.85, -0.65], elRamp: [-0.35, 2.15, 1.0], len: [3.6, 4.0], lenRamp: [1, 0.85, 2], tube: false, segs: 6, strength: 0, sag: [0.05, 0.1], wander: 0.02, level: 1, at: 0, full: 0.7 },
      { tag: 'dead', on: 'trunk', n: 96, t: [0.32, 0.97], surface: 1.0, el: [-1.54, -1.46], elRamp: [0, 0.3, 3], len: [2.7, 3.2], tube: false, segs: 2, strength: 0, sag: 0, wander: 0.01, level: 1, at: 0.55 },
    ],
    foliage: [
      { type: 'frond', on: 'frond', cell: 'fanLeaf', width: [2.0, 2.3], fold: 0.4, roll: 0.8 },
      { type: 'frond', on: 'dead', cell: 'fanLeaf', width: [1.6, 1.85], fold: 1.25, roll: 0.2, leaf: { a: '#8e7650', b: '#dcc490', c: '#5a4a32' } },
    ] },
  // DRAGON'S BLOOD TREE (Dracaena cinnabari): a thick pale trunk that forks and forks again, every fork in two, into a dense
  // upturned umbrella, flat on top; stiff sword leaves only in rosettes at the very ends of the last branches
  { id: 'dragonTree', label: "Dragon's blood tree", family: 'Desert', height: 7, sprout: { n: 1, len: 0.45 },
    quality: { potato: 660, normal: 2700, gaming: 6500 }, seedling: 0.06, vary: 0.1, noSeedLeaves: true, girth: 2, youngReach: 0.8,
    wood: { bark: 'oak', a: '#968a76', b: '#bcb09a', keepYoung: true, fade: [[0, '#948a78', '#c2b8a4'], [2.5, '#8e7e68', '#b8a68a'], [4.2, '#7a5a40', '#ac845a']] }, leaf: { a: '#36502a', b: '#86a64e', c: '#5a5a3a', gloss: 0.2 },
    light: { mix: 0.5, dark: 0.6 }, wind: { sway: 0.15, flutter: 0.15 },
    axes: [
      { tag: 'trunk', len: 2.3, r0: 0.5, r1: 0.4, bulge: 0.12, flare: 1.35, flareH: 1, roots: 0, segs: 4, sides: 10, strength: 0.5, wander: 0.03, lean: [0, 0.06] },
      { tag: 'b1', on: 'trunk', n: [5, 6.4], t: [1, 1], el: [0.08, 0.26], len: [1.75, 1.95], rOf: 0.55, r1: 0.17, segs: 4, sides: 8, minSides: 5, strength: 0.25, wander: 0.04, bare: true, at: 0.28, full: 0.55, level: 1, keep: true },
      { tag: 'b2', on: 'b1', n: 2, t: [1, 1], frame: 'parent', el: [0.8, 0.95], len: [0.95, 1.1], rOf: 0.72, r1: 0.12, segs: 3, sides: 7, minSides: 3, strength: 0.22, wander: 0.04, bare: true, at: 0.3, full: 0.6, level: 2, keep: true },
      { tag: 'b3', on: 'b2', n: 2, t: [1, 1], frame: 'parent', el: [0.8, 0.95], len: [0.6, 0.72], rOf: 0.72, r1: 0.085, segs: 1, sides: 6, minSides: 4, strength: 0.22, wander: 0.04, bare: true, at: 0.32, full: 0.62, level: 3 },
      { tag: 'b4', on: 'b3', n: 2, t: [1, 1], frame: 'parent', el: [0.8, 0.95], len: [0.45, 0.52], rOf: 0.72, r1: 0.05, segs: 1, sides: 5, minSides: 3, strength: 0.22, wander: 0.04, at: 0.34, full: 0.65, bare: true, level: 4 },
      { tag: 'b5', on: 'b4', n: 2, t: [1, 1], frame: 'parent', el: [0.8, 0.95], len: [0.3, 0.36], rOf: 0.72, r1: 0.035, segs: 1, sides: 4, minSides: 3, strength: 0.22, wander: 0.04, at: 0.36, full: 0.7, level: 5 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'b5', t: 1 }], r: [0.36, 0.44], count: 14, size: 1.05, spray: true, flat: 0.5, upBias: 0.65, cells: ['spikes'], backing: false }] },          // (each rosette a burst of sword leaves, mostly up)
  // BAMBOO: a clump of tall smooth green canes ringed at every joint, rising close together and arching out at the top,
  // thin side twigs from the upper joints with fans of long narrow leaves; a cane comes up at its full thickness and shoots
  // up in a season, so a young clump is a few short canes, not thin whips (girth 1)
  { id: 'bamboo', label: 'Bamboo', family: 'Palms, ferns and cycads', height: 10, floor: { cards: 0.07 }, quality: { potato: 680, normal: 2350, gaming: 5600 }, seedling: 0.08, vary: 0.12, noSeedLeaves: true, girth: 1, youngReach: 1, sprout: { col: 5, len: 0.12 },
    crown: { c: [0, 7, 0], r: [2.2, 3.2, 2.2] },
    wood: { bark: 'stem', a: '#7ca94c', b: '#5a5a32', keepYoung: true }, leaf: { a: '#49752f', b: '#93b559', c: '#626e36' },
    light: { mix: 0.4, dark: 0.35 }, wind: { sway: 1, flutter: 0.8 },
    axes: [
      { tag: 'culm', n: [20, 24], ring: 1.1, out: [0.06, 0.24], len: [7.5, 10], r0: [0.035, 0.06], r1: 0.016, segs: 4, sides: 6, minSides: 3, strength: 0.0, wander: 0.015, sag: [0.09, 0.17], joints: 28, keep: true, level: 1, at: 0, full: 0.85 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'culm', t: [0.5, 0.97], n: 7 }, { tag: 'culm', t: 1, s: 0.9 }], apart: 0.2, r: [0.25, 0.32], count: 4, size: 0.56, spray: true, flat: 0.3, upBias: -0.3, cells: ['bamboo'], backing: false, leafTips: false }] },
  // BANANA: a false trunk of rolled leaf bases, green-brown and streaked, a crown of huge paddle leaves arching out, the
  // older lower ones torn into strips along their veins and the oldest hanging dead and brown; a grown plant hangs one stalk
  // from its crown with a bunch of green bananas and the dark purple bud at its end
  { id: 'banana', label: 'Banana', family: 'Palms, ferns and cycads', height: 5, quality: { potato: 300, normal: 620 }, seedling: 0.12, trunkLate: [0.2, 0.7], vary: 0.12, noSeedLeaves: true, girth: 1,
    wood: { bark: 'stem', a: '#607e3e', b: '#6a5434', keepYoung: true }, leaf: { a: '#2c5823', b: '#7a9f45', c: '#727236', gloss: 0.3, through: 0.5 },
    light: { lump: 0.25, mix: 0.4, dark: 0.7 }, wind: { sway: 1, flutter: 0.9 },
    axes: [
      { tag: 'trunk', len: 2.9, youngLen: 0.15, r0: 0.3, r1: 0.2, flare: 1.3, flareH: 0.8, roots: 0, segs: 4, sides: 14, strength: 0.4, wander: 0.02, lean: [0, 0.06], cap: 0.5 },
      { tag: 'leaf', on: 'trunk', n: 14, min: 3, t: [0.97, 1], surface: 0.4, azJitter: 0.6, el: [0.55, 1.05], len: [2.7, 3.2], tube: false, segs: 7, strength: 0, sag: [0.14, 0.22], wander: 0.02, level: 1, at: 0, full: 0.6 },
      { tag: 'old', on: 'trunk', n: 4, t: [0.9, 0.96], surface: 0.5, el: [0.1, 0.35], len: [2.4, 2.8], tube: false, segs: 7, strength: 0, sag: [0.16, 0.22], wander: 0.03, level: 1, at: 0.3 },
      { tag: 'dead', on: 'trunk', n: 3, t: [0.72, 0.88], surface: 0.8, el: [-1.3, -1.0], len: [1.4, 1.9], tube: false, segs: 3, strength: 0, sag: 0.04, wander: 0.04, level: 1, at: 0.6 },
      { tag: 'sucker', n: 2, ring: [0.45, 0.6], len: 0.55, youngLen: 0.3, r0: 0.08, r1: 0.06, segs: 2, sides: 6, strength: 0.3, wander: 0.05, lean: [0.1, 0.25], level: 1, keep: true, at: 0.5, full: 0.9 },          // (young shoots round its foot)
      { tag: 'sleaf', on: 'sucker', n: 3, t: [0.95, 1], surface: 0.4, el: [0.7, 1.2], len: [0.8, 1.1], tube: false, segs: 4, strength: 0, sag: [0.08, 0.14], wander: 0.03, level: 2 },
      { tag: 'stalk', on: 'trunk', n: 1, t: [1, 1], el: [0.3, 0.45], len: [2.3, 2.5], r0: 0.055, r1: 0.04, segs: 6, sides: 6, pull: 'down', strength: 0.4, wander: 0.02, level: 1, keep: true, at: 0.8, full: 0.95 },
    ],
    foliage: [
      { type: 'frond', on: 'leaf', cell: 'bananaLeaf', width: [1.2, 1.35], fold: 0.1, roll: 0.3 },
      { type: 'frond', on: 'old', cell: 'bananaTorn', width: [1.2, 1.35], fold: 0.12, roll: 0.4 },
      { type: 'frond', on: 'dead', cell: 'bananaLeaf', width: [0.45, 0.55], fold: 1.1, roll: 0.5, leaf: { a: '#4a3a24', b: '#9a7a48', c: '#4a3a22' } },          // (dead leaves hang folded against the stem)
      { type: 'frond', on: 'sleaf', cell: 'bananaLeaf', width: [0.3, 0.36], fold: 0.2, roll: 0.4 },
      { type: 'cross', on: 'stalk', t: 0.6, along: true, n: 3, cells: ['banana'], sub: [0, 0, 0.5, 1], w: 1.25, h: 1.2, lean: 0, root: 0, sink: 0, upNormals: 0.3, leaf: { a: '#46681e', b: '#b0c85a', c: '#5a4a2a' } },
      { type: 'cross', on: 'stalk', t: 0.93, along: true, n: 2, cells: ['banana'], sub: [0.5, 0, 1, 1], w: 0.7, h: 0.85, lean: 0, root: 0, sink: 0, upNormals: 0.3, leaf: { a: '#4a0e22', b: '#a8284e', c: '#6a6a3a' } },
    ] },
  // ---------------------------------------------------------------- FLORA JUNGLE: the jungle plants
  // MONSTERA: a thick green stem sprawling over the ground, thick stalks rising from it, each holding out one huge glossy
  // dark heart-shaped leaf cut by slits and holes (a young plant's leaves whole hearts), brown aerial roots hanging down
  { id: 'monstera', label: 'Monstera', family: 'Jungle and tropical', height: 1.9, seedling: 0.15, vary: 0.15, noSeedLeaves: true, quality: { potato: 300, normal: 620 },
    wood: { bark: 'flesh', a: '#4a6a2a', b: '#7a8a4a', keepYoung: true }, leaf: { a: '#24501c', b: '#5e9038', c: '#5a6a2a', gloss: 0.6, through: 0.3 }, light: { lump: 0.25, mix: 0.4, dark: 0.6 }, wind: { sway: 0.6, flutter: 0.4 },
    axes: [
      { tag: 'stem', n: 3, min: 1, ring: 0.08, el: [0.75, 1.1], len: [0.3, 0.5], youngLen: 0.3, r0: 0.035, r1: 0.028, segs: 4, sides: 6, strength: 0.05, wander: 0.15, level: 1, keep: true, at: 0, flare: 1 },
      { tag: 'stalk', on: 'stem', n: 4, min: 2, t: [0.15, 1], el: [0.9, 1.35], len: [0.6, 1.0], youngLen: 0.45, r0: 0.014, r1: 0.01, segs: 3, sides: 4, strength: 0.2, sag: [0.12, 0.22], wander: 0.06, level: 1, keep: true, at: 0, full: 0.6 },
      { tag: 'blade', on: 'stalk', n: 1, t: [1, 1], follow: true, el: [-0.8, -0.25], len: [0.85, 1.1], youngLen: 0.3, tube: false, segs: 5, strength: 0, sag: [0.02, 0.06], wander: 0.02, level: 2, at: 0, full: 0.15 },
      { tag: 'aerial', on: 'stem', n: 3, t: [0.3, 0.95], el: [-1.45, -1.2], len: [0.25, 0.5], clear: 0.01, r0: 0.006, r1: 0.004, segs: 2, sides: 3, minSides: 3, strength: 0.5, pull: 'down', wander: 0.1, level: 2, bare: true, at: 0.5, wood: { bark: 'fibre', a: '#4a3a26', b: '#8a7454' } },
    ],
    foliage: [{ type: 'frond', on: 'blade', cell: 'monstera', youngCell: 'monsteraYoung', adultAt: 0.5, youngShare: 0.15, width: [0.88, 1.0], fold: 0.08, roll: 0.2 }] },
  // TROPICAL PITCHER PLANT (FLORA ANSWERS: the game's maker, "There are real plants like that ... it would be cool to have
  // some modeled after the real plant"), after Nepenthes x ventrata, the common climbing pitcher plant (photographs in
  // reference/flora/pitcher): a few thin stems that rise and arch over, glossy bright green lance leaves along them, the
  // midrib of each running on as a thin tendril that hangs down and turns up into the foot of a pitcher hanging below it;
  // the pitcher a hand long, a swollen green foot and a red-flushed upright neck to a ribbed red rim (the peristome), its
  // lid as big as its mouth held up over it from the back; a pitcher that reaches the ground stands on it, with two fringed
  // wings down its front, as the lower pitchers do; young pitchers small with their lids shut
  { id: 'pitcherPlant', label: 'Tropical pitcher plant', family: 'Jungle and tropical', height: 0.9, seedling: 0.2, vary: 0.15, noSeedLeaves: true, quality: { potato: 750, normal: 890, gaming: 1800 }, floor: { fronds: 0.8 },          // (FLORA NEAR FIX: most of its leaves kept at every tier, each tendril, curl and pitcher drawn only with its own leaf; Normal 890, not 900, so no young plant's budget lands above the grown one's)
    wood: { bark: 'smooth', a: '#3e4a1c', b: '#6a7a30', keepYoung: true }, leaf: { a: '#24501a', b: '#5e9a2c', c: '#4a6a22', gloss: 0.6, through: 0.3 }, light: { lump: 0.2, mix: 0.4, dark: 0.6 }, wind: { sway: 0.7, flutter: 0.4 },
    axes: [
      { tag: 'stem', n: [2, 3], min: 1, ring: 0.05, el: [1.0, 1.35], len: [0.6, 0.95], r0: 0.0065, r1: 0.004, segs: 6, sides: 5, minSides: 3, strength: 0.05, sag: [0.25, 0.5], wander: 0.08, level: 0, keep: true, flare: 1 },
      { tag: 'blade', on: 'stem', n: [5, 8], min: 2, t: [0.1, 1], arrange: 'alternate', el: [-0.1, 0.4], len: [0.26, 0.36], lenRamp: [1, 0.7, 1], tube: false, segs: 4, strength: 0, sag: [0.2, 0.35], wander: 0.04, level: 1, at: 0, full: 0.6 },
      { tag: 'tendril', on: 'blade', n: 1, t: [1, 1], withLeaf: true, follow: true, el: [-1.3, -0.9], len: [0.1, 0.17], r0: 0.0028, r1: 0.0022, segs: 6, sides: 3, minSides: 3, strength: 0.2, pull: 'down', wander: 0.02, level: 2, keep: true, at: 0.1, full: 0.7, wood: { bark: 'smooth', a: '#4a5a1e', b: '#7a8a34' } },
    ],
    foliage: [
      { type: 'frond', on: 'blade', cell: 'lance', width: [0.09, 0.11], fold: 0.15, roll: 0.15 },
      { type: 'vessels', on: 'tendril', prob: 0.45, size: [0.12, 0.17], mouth: [0.14, 0.16], lean: [0, 0.08], sides: [6, 12], wall: 0.05, floor: 0.55, fromBack: true, youngSize: 0.3, hangOnly: 0.03, bareCurl: { len: 0.35, turns: 1.25 }, slant: { rise: 1.3, from: 0.64 }, foot: '#8aa83a', bark: 'flesh', leaf: { a: '#b03a2c', b: '#e07a5c', mute: 0 },          // (FLORA NEAR: every pitcher hangs clear of the ground from its own tendril, which curls under its foot and up into it; a tendril with no pitcher is a short curl; the mouth an oblique oval rising at the back to the lid's hinge)
        profile: [[0.4, 0], [1.1, 0.03], [1.6, 0.09], [1.9, 0.17], [1.92, 0.26], [1.6, 0.36], [1.1, 0.48], [0.97, 0.6], [1.0, 0.78], [1.04, 0.92], [1, 1]],
        // (its foot colour at most aa a channel: the pale side of the foot is made half as bright again, kept within a byte;
        // its floor seen down the mouth at the top of the swollen foot, so the inside, drawn in fewer rings, never shows through the waist)
        lip: { r: 0.13, ribs: 26, a: '#5a1010', b: '#c8443a' }, inside: { a: '#d4b4a0', b: '#6a4a1a', vein: '#8a2a2a', veins: 0.3 }, lid: { size: 1.4, open: 0.8, cup: 0.2, a: '#7a8a2a', b: '#c0b45a' },
        wings: { n: 2, apart: 0.45, w: 0.1 }, upperWings: { n: 2, apart: 0.45, w: 0.1 } },
    ] },
  // BROMELIAD (a red guzmania), and a smaller pink one on a branch: see bromeliadOf
  bromeliadOf({ id: 'bromeliad', label: 'Bromeliad', flower: 'bromeliad' }),
  bromeliadOf({ id: 'bromeliadBranch', label: 'Bromeliad (on a branch)', flower: 'bromeliadPink', branch: true }),
  // HELICONIA (lobster claw), hanging and standing: see heliconiaOf
  heliconiaOf({ id: 'heliconia', label: 'Heliconia (hanging)', hang: true }),
  heliconiaOf({ id: 'heliconiaUp', label: 'Heliconia (upright)', hang: false }),
  // MOTH ORCHID, white and pink, and the white one on a branch: see orchidOf
  orchidOf({ id: 'orchid', label: 'Orchid', flower: 'orchid' }),
  orchidOf({ id: 'orchidPink', label: 'Orchid (pink)', flower: 'orchidPink' }),
  orchidOf({ id: 'orchidBranch', label: 'Orchid (on a branch)', flower: 'orchid', branch: true }),
  // ELEPHANT EAR (taro): tall stalks from one crown, as tall as a person, each hanging a huge matte arrow-shaped leaf point
  // down from its top, the stalk joined near the notch; pale veins
  { id: 'elephantEar', label: 'Elephant ear', family: 'Jungle and tropical', height: 1.9, seedling: 0.15, vary: 0.15, noSeedLeaves: true, quality: { potato: 300, normal: 620 },
    wood: { bark: 'flesh', a: '#5a7a3a', b: '#8a9a5a', keepYoung: true }, leaf: { a: '#305c26', b: '#86b058', c: '#6a6a3a', gloss: 0, through: 0.35 }, light: { lump: 0.2, mix: 0.45, dark: 0.55 }, wind: { sway: 0.8, flutter: 0.5 },
    axes: [
      { tag: 'crown', len: 0.05, r0: 0.05, r1: 0.04, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'stalk', n: 8, min: 2, ring: 0.16, out: [0.3, 0.8], len: [1.05, 1.7], youngLen: 0.3, r0: 0.022, r1: 0.011, segs: 4, sides: 4, strength: 0.25, sag: [0.04, 0.1], wander: 0.05, level: 1, keep: true, at: 0, full: 0.7 },
      { tag: 'blade', on: 'stalk', n: 1, t: [1, 1], follow: true, el: [-1.15, -0.75], len: [0.8, 1.05], youngLen: 0.4, tube: false, segs: 5, strength: 0, sag: [0.04, 0.08], wander: 0.02, level: 2, at: 0, full: 0.15 },
    ],
    foliage: [{ type: 'frond', on: 'blade', cell: 'elephantEar', width: [0.74, 0.84], youngWide: 0.6, fold: 0.14, roll: 0.18 }] },
  // BIRD OF PARADISE: a dense clump of big stiff upright grey-green paddle leaves on stout stalks, the blade as long as its
  // stalk, a young plant one fan of them (`fan`, two-ranked), the grown one more fans round it (`stalk`); crane-head
  // flowers on stiff stalks of their own among and just above the leaves, a level beak, an orange crest and a blue tongue
  // (all year): FLORA JUNGLE FIX
  { id: 'birdOfParadise', label: 'Bird of paradise', family: 'Jungle and tropical', height: 1.4, seedling: 0.15, vary: 0.15, noSeedLeaves: true, quality: { potato: 290, normal: 596, gaming: 650 },
    wood: { bark: 'flesh', a: '#4e6a44', b: '#8a9a7a', keepYoung: true }, leaf: { a: '#2a4e30', b: '#7a9e78', c: '#6a6a3a', gloss: 0.25 }, light: { lump: 0.2, mix: 0.45, dark: 0.5 }, wind: { sway: 0.4, flutter: 0.25 },
    axes: [
      { tag: 'fan', n: 6, min: 3, ring: 0.05, arrange: 'ranks', el: [1.12, 1.4], len: [0.32, 0.6], youngLen: 0.4, r0: 0.022, r1: 0.015, flare: 1, segs: 2, sides: 3, minSides: 3, strength: 0.7, sag: [0.01, 0.04], wander: 0.02, level: 1, at: 0, full: 0.5 },
      { tag: 'stalk', n: 12, min: 0, ring: 0.26, el: [0.88, 1.36], len: [0.26, 0.62], youngLen: 0.5, r0: 0.022, r1: 0.015, flare: 1, segs: 2, sides: 3, minSides: 3, strength: 0.7, sag: [0.01, 0.05], wander: 0.03, level: 1, at: 0.35, full: 0.85 },
      { tag: 'blade', on: ['fan', 'stalk'], n: 1, t: [1, 1], follow: true, el: [0.9, 1.34], len: [0.44, 0.58], youngLen: 0.55, tube: false, segs: 3, strength: 0.3, sag: [0.02, 0.05], wander: 0.02, level: 2, at: 0, full: 0.15 },
      { tag: 'scape', n: [3, 5], ring: 0.14, el: [1.28, 1.48], len: [0.95, 1.18], r0: 0.012, r1: 0.009, segs: 2, sides: 4, strength: 0.7, wander: 0.03, level: 1, keep: true, at: 0.55, full: 0.9 },
    ],
    foliage: [{ type: 'frond', on: 'blade', cell: 'paddle', width: [0.15, 0.19], youngWide: 0.5, fold: 0.2, roll: 0.15, stalk: true }],
    flowers: { flower: 'birdOfParadise', on: ['scape'], share: 1, from: 0.55 } },
  // TUMBLEWEED (Russian thistle): a round airy ball of thin wiry stems branching from one short root stem, set with tiny
  // spiny leaves; green in summer, dry straw-tan in autumn when it breaks off and rolls (the loose one, below)
  { id: 'tumbleweed', label: 'Tumbleweed', family: 'Desert', height: 0.75, quality: { potato: 550, normal: 1350, gaming: 3200 }, seedling: 0.1, vary: 0.15, noSeedLeaves: true,
    crown: { c: [0, 0.38, 0], r: [0.42, 0.38, 0.42] },
    wood: { bark: 'fibre', a: '#626f3e', b: '#9aa363', autumn: { a: '#9e8252', b: '#dcc08a' } }, leaf: { a: '#4e7334', b: '#8fae60', c: '#6a5a3a', autumn: { a: '#9a7c4a', b: '#e2c48a', turn: 0.6 } },
    light: { mix: 0.5, dark: 0.35, through: 0.5 }, wind: { sway: 0.5, flutter: 0.3 },
    axes: [
      { tag: 'main', len: 0.24, r0: 0.02, r1: 0.012, segs: 2, sides: 4, minSides: 3, strength: 0, wander: 0.05, flare: 1, roots: 0 },
      { tag: 'stem', on: 'main', n: 26, t: [0.55, 1], el: [-0.4, 1.3], len: [0.35, 0.39], rOf: 0.6, r1: 0.003, segs: 4, sides: 4, minSides: 3, strength: 0.12, wander: 0.15, level: 1, keep: true, at: 0 },
      { tag: 'fork', on: 'stem', n: 6, even: true, t: [0.2, 1], spread: 1.1, lift: 0.25, len: [0.16, 0.26], rOf: 0.6, r1: 0.0015, segs: 3, sides: 3, strength: 0.3, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'fork', n: 3, even: true, t: [0.3, 1], spread: 1.2, lift: 0.1, len: [0.07, 0.12], rOf: 0.6, r1: 0.001, segs: 2, sides: 3, strength: 0.2, wander: 0.3, bare: true, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'fork', t: 1 }, { tag: 'stem', t: 1 }], apart: 0.05, r: [0.06, 0.09], count: 1, size: 0.24, flat: 0.9, cells: ['tumble'], backing: false, leafTips: false }] },
  // ---------------------------------------------------------------- FLORA BROADLEAF 1: the broadleaf trees from the Plant list
  // Each held against photographs (reference/flora/<id>/, kept outside the repository) and kept apart from the oak, beech,
  // birch, aspen, poplar, cherry, apple, magnolia, willow, cottonwood and round-crowned tree, the dragon's blood tree and
  // the Joshua tree, and from each other (SM/FLORA_BROADLEAF1.md).
  // SUGAR MAPLE: a tall straight grey trunk carrying a dense oval to round crown of big five-lobed leaves on upswept limbs,
  // taller than wide (not the oak's wide crooked spread, nor the beech's dome to the ground); famous in autumn, red, orange and
  // yellow together on one tree, mass by mass
  { id: 'sugarMaple', label: 'Sugar maple', family: 'Broadleaf trees', height: 21, light: { mix: 0.45, dark: 0.3 }, quality: { potato: 680, normal: 2850, gaming: 6800 }, floor: { cards: 0.025 }, sprout: { col: 4, len: 0.09 },
    ...oakLike({ cy: 12.2, r: [6.8, 8.6, 6.8], fork: 3.6, t0: 0.6, t1: 0.44, flare: 1.9, limbs: 8, el: [0.45, 0.9], len: [6.0, 7.6], risers: 4, riseEl: [1.0, 1.3], riseLen: [7.4, 9.0], leader: 9.0, up: 0.16, crook: 0.18, sub: [2.4, 3.6], rk: 1.3, size: 1.1, apart: 1.1,
      cells: ['maple', 'maple'], inner: 'maple', barkA: '#4c443e', barkB: '#8c8074', a: '#5a8e3e', b: '#6c9842',
      autumn: { turn: 0.65, a: '#d8701a', b: '#ffa834', mix: [['#cc3418', '#ff5a2c', 0.36], ['#d8701a', '#ffa834', 0.4], ['#d4aa2a', '#ffe258', 0.24]] } }) },
  // JAPANESE MAPLE: a small tree on a short trunk dividing low into several sinuous stems, its branches spreading in level
  // layers into a wide open dome, fine star leaves cut nearly to the middle; the red-leaved one (a purple-red all summer,
  // scarlet in autumn) and the green one (gold and orange in autumn)
  // (the red one lower and wider, its layers drooping at their ends, an umbrella; the green one taller, a vase of level layers)
  ...[['japaneseMaple', 'Japanese maple (red)', { a: '#7e1c26', b: '#de4a48', c: '#4a2a22', autumn: { turn: 0.8, a: '#a8180e', b: '#ff5a2c' } }, { bark: 'smooth', a: '#4a3c38', b: '#7a6a62' },
       { h: 4.2, crown: [0, 2.4, 0, 3.4, 1.9], trunk: 1.3, lead: 0.55, stemEl: [0.45, 0.85], stemLen: [2.4, 3.0], tierEl: [-0.35, 0.0], sag: [0.3, 0.5], count: 9, apart: 0.3, twigs: 6 }],          // (the red one: a dense dome of drooping layers down nearly to the ground)
      ['japaneseMapleGreen', 'Japanese maple (green)', { a: '#5a8e3a', b: '#76983e', c: TWIG, autumn: { turn: 0.8, a: '#9a3a0a', b: '#ffa42a', mix: [['#9a3a0a', '#ffa42a', 0.5], ['#8a1a0c', '#f04a24', 0.25], ['#a07a12', '#f8cc3a', 0.25]] } }, { bark: 'smooth', a: '#4e4842', b: '#857c72' },
       { h: 6.0, crown: [0, 3.5, 0, 3.0, 2.6], stemEl: [0.75, 1.15], stemLen: [3.2, 4.2], tierEl: [-0.05, 0.3], sag: [0.02, 0.1], count: 7, apart: 0.36, twigs: 6, trunk: 1.0, lead: 0.8 }]].map(([id, label, leaf, wood, v]) => (
    { id, label, family: 'Broadleaf trees', height: v.h, girth: 1.8, youngReach: 0.6, sprout: { col: 4, len: 0.05 }, floor: { cards: 0.1 }, quality: { potato: 640, normal: 2400, gaming: 5600 },
      crown: { c: v.crown.slice(0, 3), r: [v.crown[3], v.crown[4], v.crown[3]], outer: 0.75 }, wood, leaf, light: { mix: 0.45, dark: 0.2, through: 0.6 }, wind: { sway: 1, flutter: 1.1 },
      axes: [
        { tag: 'trunk', len: v.trunk, r0: 0.16, r1: 0.12, flare: 1.6, flareH: 2, segs: 3, sides: 9, strength: 0.3, wander: 0.08, lean: [0, 0.1] },
        { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: v.stemLen[1] * v.lead, rOf: 0.7, r1: 0.025, segs: 5, sides: 6, strength: 0.1, wander: 0.25, level: 1, keep: true, at: 0 },          // (the sapling's own stem going on: a young one is a whip, never a stub)
        { tag: 'stem', on: 'trunk', n: [4, 5], t: [0.8, 1], el: v.stemEl, len: v.stemLen, rOf: 0.62, r1: 0.03, segs: 5, sides: 6, strength: 0.04, wander: 0.3, level: 1, keep: true, at: 0.05 },
        { tag: 'tier', on: ['stem', 'leader'], n: 5, even: true, t: [0.3, 1.0], el: v.tierEl, arrange: 'random', len: [1.1, 1.9], lenRamp: [1, 0.55], rOf: 0.55, r1: 0.008, segs: 4, sides: 4, strength: 0.0, sag: v.sag, wander: 0.3, level: 2 },          // (crooked, short enough that their leaves reach their ends)
        { tag: 'twig', on: 'tier', n: v.twigs, even: true, t: [0.25, 1.0], spread: 0.8, lift: 0.02, len: [0.4, 0.8], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.0, wander: 0.15, level: 3 },
      ],
      foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.85 }, { tag: 'tier', t: 1 }, { tag: 'leader', t: 1 }], apart: v.apart,          // (layers of fine leaves, the limbs showing between them)
        r: [0.32, 0.45], count: v.count, byRadius: 0.4, size: 0.44, flat: 0.32, upBias: 0.2, cells: ['japMaple'], backSize: 1.2, backAo: 0.2, backCell: 'japMaple' }] })),
  // OLIVE: a short gnarled grey trunk, twisted and fluted, split low into two or three that lean apart, carrying a rounded
  // open crown of small narrow leaves, grey-green above and silver beneath, the sky through it
  { id: 'olive', label: 'Olive', family: 'Broadleaf trees', height: 7, quality: { potato: 660, normal: 2800, gaming: 6700 }, girth: 2.1, youngReach: 0.6, sprout: { col: 1, len: 0.04 }, floor: { cards: 0.03 },
    crown: { c: [0.5, 4.2, 0], r: [4.8, 2.5, 4.4], outer: 0.6 },
    wood: { bark: 'oak', a: '#4a443c', b: '#8c8272' }, leaf: { a: '#6a765a', b: '#c4ccaa', c: TWIG }, light: { mix: 0.45, dark: 0.35 }, wind: { sway: 0.8, flutter: 1.1 },
    axes: [
      { tag: 'trunk', n: [2, 3], ring: 0.22, out: [0.2, 0.4], len: [1.8, 2.3], r0: [0.38, 0.46], r1: 0.2, ribs: 7, ribDepth: 0.42, spin: 0.3, flare: 2.8, flareH: 2.4, segs: 3, sides: 10, strength: 0.05, wander: 0.26, level: 0, keep: true, at: 0 },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.1, 0.3], len: 2.6, rOf: 0.65, r1: 0.03, segs: 4, sides: 6, strength: 0.1, wander: 0.3, level: 1, keep: true, at: 0 },          // (a sapling's stem going on)
      { tag: 'limb', on: 'trunk', n: [2, 3], t: [0.8, 1], el: [0.35, 0.85], len: [2.3, 3.2], rOf: 0.72, r1: 0.04, segs: 5, sides: 7, strength: 0.08, wander: 0.3, level: 1, keep: true, at: 0.05 },
      { tag: 'sub', on: ['limb', 'leader'], n: 5, even: true, t: [0.3, 1.0], spread: 0.95, lift: 0.25, len: [1.0, 1.7], rOf: 0.6, r1: 0.012, segs: 3, sides: 4, strength: 0.1, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.35, 1.0], spread: 1.0, lift: 0.1, len: [0.4, 0.8], rOf: 0.6, r1: 0.005, segs: 2, sides: 3, strength: 0.05, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.85 }, { tag: 'sub', t: 1 }, { tag: 'limb', t: 1, s: 1.1 }, { tag: 'leader', t: 1, s: 1.1 }], apart: 0.6, r: [0.6, 0.8], count: 5, byRadius: 0.55, size: 0.72, cells: ['olive'], backCell: 'olive', backSize: 1.4, backAo: 0.35 }] },          // (a dense rounded silvery mass, the sky through its edges only)
  // LIVE OAK (southern live oak): a short massive trunk, enormous long limbs that reach out level and bow down at their ends,
  // some nearly to the ground, under a low wide dark evergreen dome far wider than tall, small leathery leaves; Spanish moss
  // hanging in grey beards from the limbs
  // (TreeGen Studio, MIT, github.com/SamG-Coder/ProcThreeTree, gave two ideas used here, as WILLOW.md's LESSONS FROM TREEGEN
  // set out: a few scaffold limbs that set the crown's spread, and shoots hung as thin axes from real branches, here the
  // moss; no code of theirs is copied)
  { id: 'liveOak', label: 'Live oak', family: 'Broadleaf trees', height: 12, quality: { potato: 600, normal: 2540, gaming: 6050 }, floor: { cards: 0.02, strands: 0.04 }, girth: 2.3, sprout: { col: 3, len: 0.05 },
    crown: { c: [0, 8.6, 0], r: [12.5, 4.8, 12.5], outer: 0.6 },
    wood: { bark: 'oak', a: '#36312c', b: '#6e665c' }, leaf: { a: '#46642f', b: '#74904a', c: TWIG }, light: { mix: 0.5, dark: 0.35 }, wind: { sway: 0.6, flutter: 0.8 },
    axes: [
      { tag: 'trunk', len: 3.8, r0: 1.5, r1: 1.15, flare: 1.9, flareH: 2.4, segs: 3, sides: 12, strength: 0.3, wander: 0.06, lean: [0, 0.06] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: 4.6, rOf: 0.5, r1: 0.06, segs: 4, sides: 6, minSides: 4, strength: 0.15, wander: 0.3, level: 1, keep: true, at: 0 },          // (the sapling's stem going on; grown, the middle of the dome)
      { tag: 'limb', on: 'trunk', n: 7, even: true, t: [0.65, 1], el: [0.42, 0.68], len: [12.0, 14.0], rOf: 0.62, r1: 0.12, segs: 6, sides: 6, minSides: 4, strength: 0.05, sag: [0.1, 0.2], wander: 0.32, level: 1, keep: true, at: 0.05 },          // (all round, evenly: each rises, arcs out and droops at its end)
      { tag: 'limb', on: 'trunk', n: 3, t: [0.9, 1], el: [0.5, 0.8], len: [6.0, 7.0], rOf: 0.5, r1: 0.06, segs: 4, sides: 6, minSides: 4, strength: 0.08, wander: 0.22, level: 1, keep: true },          // (a couple up the middle to carry the top of the dome)
      { tag: 'sub', on: ['limb', 'leader'], n: 5, even: true, t: [0.25, 1.0], spread: 0.8, lift: 0.85, len: [3.0, 4.6], rOf: 0.55, r1: 0.025, segs: 3, sides: 4, strength: 0.15, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.35, 1.0], spread: 1.0, lift: 0.3, len: [1.0, 1.7], rOf: 0.55, r1: 0.01, segs: 2, sides: 3, strength: 0.1, wander: 0.2, level: 3 },
      { tag: 'moss', on: 'sub', n: 4, t: [0.1, 0.8], spread: 0.2, lift: 0, pull: 'down', strength: 1.0, len: [1.8, 3.4], clear: 0.4, r0: 0.006, r1: 0.003, segs: 3, wander: 0.04, level: 3, at: 0.5, full: 0.9, hang: true, tube: false, bend: 0.8, swing: 1.5 },
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.85 }, { tag: 'sub', t: 1 }, { tag: 'sub', t: 0.5, s: 0.8, prob: 0.6 }, { tag: 'limb', t: 1, s: 1.1 }, { tag: 'leader', t: 1, s: 1.1 }], apart: 1.5,
        r: [1.3, 1.8], count: 8, byRadius: 1.3, size: 1.2, flat: 0.6, cells: ['bush', 'bush', 'dense'], backSize: 1.7, backAt: 0.85, backAo: 0.45 },
      { type: 'strands', on: 'moss', cell: 'moss', width: [1.0, 1.4], turn: 0.6, leaf: { a: '#6e7664', b: '#b8bea6', c: '#4a4a3a' } },          // (soft grey-green beards hanging straight down from the branches, not a fringe along the limbs)
    ] },
  // BAOBAB: a huge bottle of a trunk, smooth grey-pink, carrying a small crown of short stubby branches like roots in the air;
  // bare most of the year (in leaf in the wet season: `leafSeason` along the season, bare again late in the year)
  { id: 'baobab', label: 'Baobab', family: 'Broadleaf trees', height: 15, floor: { cards: 0.12 }, girth: 2.2, youngReach: 0.6, sprout: { col: 4, len: 0.07 },
    crown: { c: [0, 11.0, 0], r: [8.0, 2.8, 8.0], outer: 0.5 },
    wood: { bark: 'smooth', a: '#76665e', b: '#b4a294' }, leaf: { a: '#4e7a32', b: '#72983f', c: TWIG, autumn: { turn: 0.5, a: '#7a6a20', b: '#d0b444', drop: [0.45, 0.9] } },
    light: { mix: 0.45, dark: 0.3 }, wind: { sway: 0.5, flutter: 1 },
    leafSeason: [[0, 0], [0.45, 0], [0.9, 1], [2, 1]],
    axes: [
      { tag: 'trunk', len: 8.6, r0: 2.0, outline: [1.1, 1.12, 1.08, 1.0, 0.9, 0.78, 0.7], cap: 0.6, flare: 1.25, flareH: 1, roots: 0, segs: 6, sides: 16, strength: 0.4, wander: 0.02, lean: [0, 0.03] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: 3.0, rOf: 0.35, r1: 0.1, segs: 3, sides: 8, minSides: 5, strength: 0.1, wander: 0.3, level: 1, keep: true, at: 0 },          // (a sapling's stem going on; grown, one more stub up the middle)
      { tag: 'b1', on: 'trunk', n: [10, 12], t: [0.8, 1], el: [-0.05, 0.4], len: [4.4, 5.8], rOf: 0.62, r1: 0.18, segs: 4, sides: 8, minSides: 5, strength: 0.06, wander: 0.4, level: 1, keep: true, at: 0.05 },          // (many short thick limbs all round the top, roots in the air, thick at the foot where the trunk is still swelling so it runs up into them)
      { tag: 'b2', on: ['b1', 'leader'], n: 3, even: true, t: [0.5, 1.0], spread: 0.95, lift: 0.15, len: [1.2, 2.0], rOf: 0.6, r1: 0.06, segs: 3, sides: 5, strength: 0.15, wander: 0.3, level: 2 },
      { tag: 'b3', on: 'b2', n: 3, even: true, t: [0.4, 1.0], spread: 1.0, lift: 0.3, len: [0.6, 1.1], rOf: 0.6, r1: 0.012, segs: 2, sides: 3, strength: 0.1, wander: 0.3, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'b3', t: 1 }, { tag: 'b2', t: 1, s: 1.1 }], apart: 0.55, r: [0.55, 0.75], count: 5, byRadius: 0.6, size: 0.75, cells: ['baobab'], backing: false }] },
  // UMBRELLA ACACIA (umbrella thorn): a thin trunk forking into a few slender limbs that climb and spread, each forking again,
  // into one flat wide top, a thin layer of fine feathery leaves with the sky through it; the savanna tree (not the dragon's
  // blood tree's thick trunk and dense upturned tufts, nor the Joshua tree's crooked arms)
  { id: 'umbrellaAcacia', label: 'Umbrella acacia', family: 'Broadleaf trees', height: 8, floor: { cards: 0.2 }, girth: 2.1, youngReach: 0.55, sprout: { col: 2, len: 0.03 },
    crown: { c: [0, 7.0, 0], r: [8.5, 0.4, 8.5], outer: 0.4 },
    wood: { bark: 'oak', a: '#2c2622', b: '#5e544a' }, leaf: { a: '#4e6e30', b: '#849848', c: TWIG }, light: { mix: 0.4, dark: 0.25, through: 0.6 }, wind: { sway: 0.7, flutter: 1 },
    axes: [
      { tag: 'trunk', len: 2.6, r0: 0.26, r1: 0.2, flare: 1.4, segs: 3, sides: 9, strength: 0.2, wander: 0.08, lean: [0.08, 0.22] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.1, 0.3], len: 3.0, rOf: 0.6, r1: 0.04, segs: 3, sides: 6, minSides: 4, strength: 0.05, wander: 0.3, level: 1, keep: true, at: 0 },          // (a sapling's stem going on; grown, one more limb up into the plate)
      { tag: 'b1', on: 'trunk', n: [3, 4], t: [0.6, 1], el: [0.45, 0.8], len: [3.8, 4.6], rOf: 0.7, r1: 0.08, segs: 4, sides: 7, minSides: 4, strength: 0.05, wander: 0.3, level: 1, keep: true, at: 0.05 },          // (several long limbs splitting low and fanning out into a vase)
      { tag: 'b2', on: ['b1', 'leader'], n: [2, 3], t: [0.8, 1], el: [0.0, 0.22], len: [3.4, 4.4], rOf: 0.7, r1: 0.04, segs: 3, sides: 5, strength: 0.0, wander: 0.12, level: 2, keep: true },
      { tag: 'b3', on: 'b2', n: 4, even: true, t: [0.4, 1], el: [-0.05, 0.15], arrange: 'random', len: [1.8, 2.8], rOf: 0.6, r1: 0.012, segs: 2, sides: 3, strength: 0.0, wander: 0.15, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'b3', t: 1 }, { tag: 'b3', t: 0.5, s: 0.85 }, { tag: 'b2', t: 1, s: 1.1 }], apart: 0.55, r: [0.55, 0.75], count: 7, byRadius: 0.6, size: 0.8, flat: 0.06, upBias: 2.0, cells: ['acacia'], backing: false }] },          // (a thin flat plate, the cards lying level)  // ---------------------------------------------------------------- FLORA BROADLEAF 2: the last five broadleaf trees from the Plant list
  // Each held against photographs (reference/flora/<id>/, kept outside the repository) and kept apart from every broadleaf
  // tree in the library and from each other (SM/FLORA_BROADLEAF2.md).
  // EUCALYPTUS (blue gum): a tall straight pale trunk, smooth, shedding its bark in long patches (cream, grey and tan in
  // streaks) and in ribbons that hang at the forks; a few long limbs climbing steeply into a high open crown with the sky
  // through it, the long narrow blue-green leaves hanging straight down in sparse curtains (not the birch's or the aspen's
  // fine twigs and small leaves, nor the poplar's dense flame)
  { id: 'eucalyptus', label: 'Eucalyptus (gum tree)', family: 'Broadleaf trees', height: 24, quality: { potato: 670, normal: 2800, gaming: 6700 }, girth: 1.7, youngReach: 0.6, sprout: { col: 5, len: 0.06 },
    crown: { c: [0, 21, 0], r: [7.0, 6.5, 7.0], outer: 0.5 },
    wood: { bark: 'gum', a: '#ece4d0', b: '#a8805e' }, leaf: { a: '#3e5c40', b: '#7e9a72', c: TWIG }, light: { mix: 0.45, dark: 0.25, through: 0.6 }, wind: { sway: 1, flutter: 1.2 },
    axes: [
      { tag: 'trunk', len: 13.5, r0: 0.56, r1: 0.4, flare: 1.7, flareH: 2.2, segs: 5, sides: 10, strength: 0.4, wander: 0.07, lean: [0.02, 0.1] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: 10.5, rOf: 0.7, r1: 0.05, segs: 5, sides: 7, strength: 0.2, wander: 0.18, level: 1, keep: true, at: 0 },
      { tag: 'limb', on: 'trunk', n: 5, place: 'random', t: [0.55, 1], el: [0.5, 1.0], len: [8, 11.5], rOf: 0.7, r1: 0.05, segs: 6, sides: 7, strength: 0.1, wander: 0.45, level: 1, keep: true, at: 0.05 },          // (a few long limbs climbing steeply out of the trunk, crooked)
      { tag: 'sub', on: ['limb', 'leader'], n: 3, even: true, t: [0.45, 1.0], spread: 0.9, lift: 0.15, len: [3.4, 5.0], rOf: 0.55, r1: 0.018, segs: 3, sides: 4, strength: 0.1, sag: [0.05, 0.15], wander: 0.35, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.35, 1.0], spread: 1.0, lift: 0.0, len: [1.2, 2.0], rOf: 0.55, r1: 0.006, segs: 2, sides: 3, strength: 0.1, sag: [0.15, 0.3], wander: 0.2, level: 3 },
      { tag: 'peel', on: ['limb', 'leader'], n: 2, t: [0.04, 0.22], spread: 0.15, lift: 0, pull: 'down', strength: 1.0, len: [1.4, 2.6], clear: 1, r0: 0.01, r1: 0.006, segs: 3, wander: 0.04, level: 2, at: 0.5, full: 0.9, hang: true, tube: false, bend: 0.6, swing: 1.0 },          // (ribbons of shed bark hanging at the forks)
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'sub', t: 1, s: 1.1 }, { tag: 'limb', t: 1, s: 1.15 }, { tag: 'leader', t: 1, s: 1.15 }], apart: 1.3, r: [1.1, 1.5], count: 4, byRadius: 1.1, size: 2.1, aspect: 1.2, hang: true, cells: ['gum'], backing: false },          // (sparse curtains of hanging leaves, the sky through them)
      { type: 'strands', on: 'peel', cell: 'peel', width: [0.28, 0.42], turn: 0.6, leaf: { a: '#d8ccb0', b: '#6e5038', c: '#4a3a2a' } },
    ] },
  // BANYAN FIG: one enormous spreading tree: a fluted main trunk, very long heavy limbs reaching out nearly level, aerial
  // roots hanging from them in curtains, the older ones grown down into the ground as pillars that hold the limbs up, under a
  // broad dark glossy dome (not the live oak's moss and drooping limbs without pillars, nor the baobab's bottle)
  { id: 'banyan', label: 'Banyan fig', family: 'Broadleaf trees', height: 16, quality: { potato: 600, normal: 2540, gaming: 6050 }, floor: { cards: 0.02, strands: 0.04 }, girth: 2.3, youngReach: 0.6, sprout: { col: 1, len: 0.06 },
    crown: { c: [0, 10.5, 0], r: [14, 5.5, 14], outer: 0.6 },
    wood: { bark: 'smooth', a: '#5e5a52', b: '#a29c90' }, leaf: { a: '#4e7038', b: '#82983e', c: TWIG }, light: { mix: 0.5, dark: 0.18 }, wind: { sway: 0.5, flutter: 0.8 },
    axes: [
      { tag: 'trunk', len: 4.6, r0: 1.35, r1: 1.0, ribs: 9, ribDepth: 0.35, flare: 2.2, flareH: 2.6, segs: 3, sides: 14, strength: 0.3, wander: 0.05, lean: [0, 0.05] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.05, 0.2], len: 6.5, rOf: 0.5, r1: 0.06, segs: 4, sides: 6, minSides: 4, strength: 0.15, wander: 0.3, level: 1, keep: true, at: 0 },
      { tag: 'limb', on: 'trunk', n: 7, even: true, t: [0.65, 1], el: [0.22, 0.5], len: [10, 13], rOf: 0.55, r1: 0.14, segs: 6, sides: 7, minSides: 4, strength: 0.1, sag: [0.0, 0.03], wander: 0.4, level: 1, keep: true, at: 0.05 },          // (heavy limbs all round, reaching out nearly level)
      { tag: 'limb', on: 'trunk', n: 2, t: [0.9, 1], el: [0.5, 0.8], len: [5.2, 6.6], rOf: 0.5, r1: 0.06, segs: 4, sides: 6, minSides: 4, strength: 0.08, wander: 0.22, level: 1, keep: true },
      { tag: 'sub', on: ['limb', 'leader'], n: 4, even: true, t: [0.2, 1.0], spread: 0.8, lift: 0.7, len: [3.4, 4.8], rOf: 0.55, r1: 0.025, segs: 3, sides: 4, strength: 0.15, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'sub', n: 2, even: true, t: [0.35, 1.0], spread: 1.0, lift: 0.3, len: [1.2, 2.0], rOf: 0.55, r1: 0.01, segs: 2, sides: 3, strength: 0.1, wander: 0.2, level: 3 },
      { tag: 'pillar', on: 'limb', n: [1, 2], t: [0.2, 0.9], el: [-1.57, -1.5], arrange: 'random', len: 30, clear: -0.25, r0: [0.16, 0.5], r1: 0.17, segs: 2, sides: 7, minSides: 3, pull: 'down', strength: 1.0, wander: 0.03, level: 2, keep: true, bare: true, at: 0.6, full: 0.95 },          // (old aerial roots grown down into the ground: pillars that hold the limbs up)
      { tag: 'aroot', on: ['limb', 'sub'], n: 5, t: [0.1, 1.0], spread: 0.15, lift: 0, pull: 'down', strength: 1.0, len: [2.5, 6.5], clear: 0.6, r0: 0.01, r1: 0.006, segs: 3, wander: 0.04, level: 2, at: 0.4, full: 0.9, hang: true, tube: false, bend: 0.6, swing: 0.8 },          // (young aerial roots hanging in curtains)
    ],
    foliage: [
      { type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1, s: 1.05 }, { tag: 'sub', t: 0.5, s: 0.85, prob: 0.5 }, { tag: 'limb', t: 1, s: 1.15 }, { tag: 'leader', t: 1, s: 1.15 }], apart: 1.6,
        r: [1.7, 2.2], count: 8, byRadius: 1.5, size: 1.4, flat: 0.6, cells: ['fig', 'fig', 'dense'], backSize: 1.7, backAt: 0.85, backAo: 0.45, backCell: 'fig' },
      { type: 'strands', on: 'aroot', cell: 'aerialRoots', width: [0.7, 1.1], turn: 0.6, leaf: { a: '#4e4236', b: '#8c7c64', c: '#3a3028' } },
    ] },
  // REDBUD (eastern redbud): a small spreading tree, its short dark trunk dividing low into crooked stems; in spring, before
  // a leaf shows, its bare twigs, its limbs and even its trunk are crowded with small bright magenta-pink flowers; then
  // round heart-shaped leaves, green all summer and yellow in autumn (not the cherry's or the apple's pale blossom with leaves)
  { id: 'redbud', label: 'Redbud', family: 'Flowering trees and bushes', height: 7, quality: { potato: 640, normal: 2400, gaming: 5600 }, girth: 1.8, youngReach: 0.6, sprout: { col: 3, len: 0.05 },
    crown: { c: [0, 4.3, 0], r: [4.8, 2.5, 4.8], outer: 0.7 },
    wood: { bark: 'oak', a: '#3a2e28', b: '#6a5a50' }, leaf: { a: '#527a36', b: '#8a9a48', c: TWIG, autumn: { turn: 0.55, a: '#c4a628', b: '#f4d84a' } }, light: { mix: 0.45, dark: 0.18 }, wind: { sway: 1, flutter: 1.1 },
    axes: [
      { tag: 'trunk', len: 1.1, r0: 0.19, r1: 0.15, flare: 1.6, flareH: 2, segs: 3, sides: 9, strength: 0.3, wander: 0.1, lean: [0, 0.12] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.1, 0.3], len: 4.0, rOf: 0.7, r1: 0.025, segs: 5, sides: 6, strength: 0.1, wander: 0.3, level: 1, keep: true, at: 0 },
      { tag: 'stem', on: 'trunk', n: 4, even: true, t: [0.8, 1], el: [0.55, 0.9], len: [3.6, 4.4], rOf: 0.66, r1: 0.03, segs: 5, sides: 6, strength: 0.06, wander: 0.32, level: 1, keep: true, at: 0.05 },          // (crooked stems spreading from low on the trunk into a wide vase)
      { tag: 'sub', on: ['stem', 'leader'], n: 3, even: true, t: [0.3, 1.0], spread: 0.9, lift: 0.2, len: [1.6, 2.4], rOf: 0.55, r1: 0.01, segs: 3, sides: 4, strength: 0.08, wander: 0.3, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.25, 1.0], spread: 0.9, lift: 0.1, len: [0.55, 1.0], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.05, wander: 0.25, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'leader', t: 1, s: 1.1 }], apart: 0.4, r: [0.45, 0.6], count: 7, byRadius: 0.5, size: 0.62, flat: 0.7, cells: ['redbud'], backing: false }],
    flowers: { flower: 'redbud', cell: 'redbudBloom', on: ['twig', 'sub', 'stem', 'leader', 'trunk'], share: 1, along: 7, gap: 0.14, count: 4, puff: 0.026, card: 0.058, surface: true, onWood: true, leaves: 0, fruit: { a: '#4a2e2a', b: '#7a5444', card: 0.05, count: 1, cell: 'pods' } } },          // (flat seed pods where the flowers were, hanging into the summer)
  // FLOWERING DOGWOOD: a small tree whose branches spread in flat, level tiers one above the next; in spring covered in
  // flowers of four broad white bracts, notched at the tips, that face up along the tiers, as the first leaves open; red
  // berries and deep red-purple leaves in autumn
  { id: 'dogwood', label: 'Flowering dogwood', family: 'Flowering trees and bushes', height: 6.5, quality: { potato: 640, normal: 2400, gaming: 5600 }, girth: 1.8, youngReach: 0.6, sprout: { col: 1, len: 0.05 }, floor: { cards: 0.08 },
    crown: { c: [0, 3.7, 0], r: [4.0, 2.7, 4.0], outer: 0.7 },
    wood: { bark: 'plates', a: '#3e3832', b: '#7e766c' }, leaf: { a: '#507a34', b: '#869a48', c: TWIG, autumn: { turn: 0.7, a: '#7a1a28', b: '#cc4040' } }, light: { mix: 0.45, dark: 0.18 }, wind: { sway: 1, flutter: 1 },
    axes: [
      { tag: 'trunk', len: 0.9, r0: 0.18, r1: 0.14, flare: 1.6, flareH: 2, segs: 3, sides: 9, strength: 0.3, wander: 0.08, lean: [0, 0.08] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.02, 0.1], len: 3.3, rOf: 0.75, r1: 0.03, segs: 5, sides: 6, strength: 0.3, wander: 0.12, level: 1, keep: true, at: 0 },
      { tag: 'stem', on: 'trunk', n: [3, 4], t: [0.8, 1], el: [0.62, 0.95], len: [3.0, 4.0], rOf: 0.62, r1: 0.03, segs: 5, sides: 6, strength: 0.05, wander: 0.22, level: 1, keep: true, at: 0.05 },          // (a few stems from low on the trunk, rising at a slant)
      { tag: 'tier', on: ['stem', 'leader'], n: 6, even: true, t: [0.2, 1.0], el: [-0.08, 0.1], arrange: 'random', len: [1.5, 2.3], lenRamp: [1, 0.55], rOf: 0.55, r1: 0.01, segs: 4, sides: 4, strength: 0.0, sag: [0.02, 0.05], wander: 0.1, level: 2 },          // (and off them, level branches in flat layers one above the next)
      { tag: 'twig', on: 'tier', n: 5, even: true, t: [0.2, 1.0], spread: 0.55, lift: 0.06, len: [0.45, 0.85], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.05, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'tier', t: 1 }, { tag: 'leader', t: 1 }], apart: 0.36, r: [0.36, 0.48], count: 7, byRadius: 0.45, size: 0.55, flat: 0.2, upBias: 0.6, cells: ['beech', 'beech', 'bush'], backSize: 1.2, backAo: 0.25, backCell: 'beech' }],          // (flat layers of leaves along the tiers, the sky between)
    flowers: { flower: 'dogwood', cell: 'dogwoodBloom', on: ['twig', 'tier'], share: 1, gap: 0.3, count: 2, along: 3, puff: 0.03, card: 0.075, upBias: 0.85, flat: 0.25, leaves: 0, onWood: true, fruit: { a: '#7a0a10', b: '#dc2228', card: 0.022, count: 2, cell: 'berries' } } },
  // JACARANDA: a wide open umbrella of a crown on a short, often leaning trunk forking into a few spreading limbs; fine
  // fern-like leaves; in bloom the whole crown violet-blue with clusters of trumpet flowers, a few leaves among them
  { id: 'jacaranda', label: 'Jacaranda', family: 'Flowering trees and bushes', height: 12, quality: { potato: 670, normal: 2800, gaming: 6700 }, girth: 1.9, youngReach: 0.6, sprout: { col: 5, len: 0.05 }, floor: { cards: 0.06 },
    crown: { c: [0, 9.6, 0], r: [9.0, 3.2, 9.0], outer: 0.6 },
    wood: { bark: 'oak', a: '#3a342e', b: '#7c7268' }, leaf: { a: '#3c5e2a', b: '#6e8c3e', c: TWIG }, light: { mix: 0.45, dark: 0.25, through: 0.6 }, wind: { sway: 0.9, flutter: 1.2 },
    axes: [
      { tag: 'trunk', len: 4.6, r0: 0.4, r1: 0.3, flare: 1.7, flareH: 2.2, segs: 4, sides: 9, strength: 0.25, wander: 0.08, lean: [0.06, 0.16] },
      { tag: 'leader', on: 'trunk', n: 1, t: 1, lean: [0.15, 0.35], len: 3.4, rOf: 0.65, r1: 0.04, segs: 4, sides: 6, strength: 0.1, wander: 0.3, level: 1, keep: true, at: 0 },
      { tag: 'limb', on: 'trunk', n: 5, even: true, t: [0.7, 1], el: [0.3, 0.62], len: [8.4, 10.4], rOf: 0.66, r1: 0.05, segs: 5, sides: 7, strength: 0.06, wander: 0.3, level: 1, keep: true, at: 0.05 },
      { tag: 'sub', on: ['limb', 'leader'], n: 5, even: true, t: [0.35, 1.0], spread: 0.9, lift: 0.18, len: [2.4, 3.4], rOf: 0.55, r1: 0.016, segs: 3, sides: 4, strength: 0.1, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'sub', n: 3, even: true, t: [0.35, 1.0], spread: 1.0, lift: 0.15, len: [0.9, 1.5], rOf: 0.55, r1: 0.006, segs: 2, sides: 3, strength: 0.08, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1, s: 0.9 }, { tag: 'sub', t: 1 }, { tag: 'limb', t: 1, s: 1.1 }, { tag: 'leader', t: 1, s: 1.1 }], apart: 0.7, r: [0.7, 0.95], count: 6, byRadius: 0.75, size: 1.0, flat: 0.6, cells: ['jacaranda'], backing: false }],
    flowers: { flower: 'jacaranda', cell: 'panicle', on: ['twig', 'sub', 'limb'], share: 1, along: 4, gap: 0.25, count: 5, puff: 0.034, card: 0.06, onWood: true, leaves: 0.06 } },
  // ---------------------------------------------------------------- FLORA SHRUBS: the shrubs and bushes from the Plant list
  // Each held against photographs (reference/flora/<id>/, kept outside the repository) and kept apart from the rose bush, wild
  // rose, hazel, snowberry, sagebrush, creosote, rabbitbrush and the small flowering trees, and from each other
  // (SM/FLORA_SHRUBS.md). A shrub is not a young tree: each grows up as a small shrub of its own shape (`shrubYoung`: its
  // stems all up from the ground early, its forks and leaves soon after, the branches at their grown proportion), never the
  // library's shared whip of a sapling. Pictures shared and tinted where two plants can share one; only `holly` and `box`
  // are new.
  // LILAC: a tall bush of many upright stems from the ground, grey bark, heart-shaped leaves in pairs; upright cones of
  // small lilac-purple flowers at the branch tips in spring, often two together
  shrubYoung({ id: 'lilac', label: 'Lilac', family: 'Flowering trees and bushes', height: 4.0, seedling: 0.1, quality: { potato: 1396, normal: 2900, gaming: 6900 },
    crown: { c: [0, 2.4, 0], r: [1.6, 1.7, 1.6] },
    wood: { bark: 'smooth', a: '#3e3a36', b: '#86807a' }, leaf: { a: '#4b7839', b: '#709647', c: TWIG }, wind: { sway: 1, flutter: 1 },
    axes: [
      { tag: 'stem', n: 10, ring: 0.4, out: [0.15, 0.6], len: [2.6, 3.5], r0: [0.035, 0.055], r1: 0.012, segs: 4, strength: 0.2, wander: 0.22, level: 1, keep: true, flare: 1.2 },
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.45, 1.0], spread: 0.6, lift: 0.6, len: [0.6, 1.1], rOf: 0.6, r1: 0.005, segs: 3, strength: 0.12, wander: 0.2, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.5, 1.0], spread: 0.7, lift: 0.5, len: [0.25, 0.45], rOf: 0.6, r1: 0.0025, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.55, s: 0.85 }, { tag: 'stem', t: 0.3, s: 0.85 }, { tag: 'stem', t: 0.15, s: 0.75, prob: 0.7 }], apart: 0.32, r: [0.3, 0.42], count: 7, size: 0.36, flat: 0.8, cells: ['redbud'], backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'lilac', as: 'heads', on: ['twig', 'fork', 'stem'], share: 0.85, per: 2, bunch: 0.6, out: 1.0, stemWood: GREEN, from: 0.35 } }),
  // HYDRANGEA: a rounded bush of many soft stems arching out from the ground, big broad toothed leaves in pairs, and a big
  // ball of flowers at the end of nearly every stem (blue, or pink), fading to papery tan in autumn and staying on
  shrubYoung({ id: 'hydrangea', label: 'Hydrangea', family: 'Flowering trees and bushes', height: 1.5, seedling: 0.18, quality: { potato: 1400, normal: 2900, gaming: 6900 },
    crown: { c: [0, 0.8, 0], r: [1.0, 0.72, 1.0] },
    wood: { bark: 'fibre', a: '#5a4a3a', b: '#9a8a6e' }, leaf: { a: '#3f6629', b: '#6c9643', c: TWIG }, wind: { sway: 1, flutter: 0.8 },
    axes: [
      { tag: 'stem', n: 16, ring: 0.25, out: [0.5, 1.1], len: [1.0, 1.4], r0: [0.012, 0.018], r1: 0.006, segs: 4, strength: 0.15, wander: 0.12, sag: [0.05, 0.15], level: 1, keep: true, flare: 1.1 },
      { tag: 'fork', on: 'stem', n: 3, even: true, t: [0.5, 1.0], spread: 0.7, lift: 0.4, len: [0.3, 0.5], rOf: 0.65, r1: 0.004, segs: 3, strength: 0.12, wander: 0.15, level: 2 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.6, s: 0.9 }, { tag: 'stem', t: 0.3, s: 0.8 }], apart: 0.2, r: [0.22, 0.3], count: 6, size: 0.32, flat: 0.8, cells: ['beech'], backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'hydrangea', on: ['stem', 'fork'], share: 1, per: 1, out: 1.0, stemWood: GREEN, from: 0.3 } }),
  // RHODODENDRON: a big dark evergreen dome on a few crooked grey stems; long leathery glossy leaves in whorls at the twig
  // ends; round trusses of pink (or red, or purple) trumpets standing on the whorls in late spring
  shrubYoung({ id: 'rhododendron', label: 'Rhododendron', family: 'Flowering trees and bushes', height: 2.8, seedling: 0.12, quality: { potato: 1400, normal: 2900, gaming: 6900 },
    crown: { c: [0, 1.5, 0], r: [1.5, 1.3, 1.5] },
    wood: { bark: 'smooth', a: '#4a3e36', b: '#8a7a6a' }, leaf: { a: '#30572a', b: '#6b9643', c: TWIG }, wind: { sway: 0.8, flutter: 0.5 },
    axes: [
      { tag: 'stem', n: 10, ring: 0.2, out: [0.45, 1.0], len: [1.6, 2.3], r0: [0.03, 0.045], r1: 0.012, segs: 4, strength: 0.12, wander: 0.3, level: 1, keep: true, flare: 1.2 },
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.35, 1.0], spread: 0.8, lift: 0.4, len: [0.6, 1.0], rOf: 0.6, r1: 0.008, segs: 3, strength: 0.12, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'fork', n: 3, even: true, t: [0.5, 1.0], spread: 0.9, lift: 0.4, len: [0.25, 0.4], rOf: 0.6, r1: 0.004, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.55, s: 0.9 }, { tag: 'stem', t: 0.3, s: 0.85 }], apart: 0.26, r: [0.28, 0.36], count: 8, size: 0.36, flat: 0.75, cells: ['fig', 'lance'], backSize: 1.8, backAo: 0.45 }],
    flowers: { flower: 'rhododendron', on: ['twig', 'fork'], share: 1, per: 1, out: 0.8, stemWood: GREEN, from: 0.35 } }),
  // HOLLY: a dense cone of a small tree, leafy to the ground, very dark glossy spiny leaves, smooth grey bark; tiny white
  // flowers in spring, bright red berries along the twigs into the winter
  shrubYoung({ id: 'holly', label: 'Holly', family: 'Shrubs', height: 6, seedling: 0.05, sprout: { col: 1, len: 0.05 }, quality: { potato: 430, normal: 1350, gaming: 3100 },
    crown: { c: [0, 3.1, 0], r: [1.8, 3.0, 1.8], outer: 0.8 },
    wood: { bark: 'smooth', a: '#55524c', b: '#9a958c' }, leaf: { a: '#3e6c2e', b: '#6e9844', c: TWIG }, light: { lump: 0.12 }, wind: { sway: 0.7, flutter: 0.35 },
    axes: [
      { tag: 'trunk', len: 5.5, r0: 0.13, r1: 0.025, flare: 1.4, segs: 6, strength: 0.4, wander: 0.05, lean: [0, 0.06] },
      { tag: 'limb', on: 'trunk', n: 26, t: [0.0, 0.95], el: [0.0, 0.45], len: [1.5, 2.1], lenRamp: [1, 0.08, 0.85], at: 0, full: 0.25, r0: 0.04, r1: 0.008, segs: 3, strength: 0.15, wander: 0.2, level: 2 },
      { tag: 'twig', on: 'limb', n: 3, even: true, t: [0.4, 1.0], spread: 0.8, lift: 0.3, len: [0.3, 0.55], rOf: 0.6, r1: 0.003, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [
      { type: 'clumps', column: { n: 42, y: [0.35, 5.85], profile: [0.92, 1, 0.9, 0.76, 0.62, 0.48, 0.34, 0.21, 0.08], radius: 1.9, reach: [0.45, 0.9], rBy: [0.4, 0.3, 0.58], lumps: 0.14 }, count: 8, size: 0.4, flat: 0.95, cells: ['holly'], backCell: 'holly', backSize: 1.7, backAo: 0.15 },
      { type: 'heart', n: 8, cell: 'holly', w: 0.8, h: 0.8, ao: 0.5 },
    ],
    flowers: { flower: 'holly', on: ['twig'], share: 0.6, as: 'cloud', onWood: true, along: 2, gap: 0.1, count: 2, puff: 0.008, card: 0.016, from: 0.4, fruit: { a: '#8a0a0e', b: '#f0302a', card: 0.03, count: 11, cell: 'berries' } } }),
  // BOXWOOD: a tight clipped ball of tiny glossy leaves, no sky through it; under the clipped skin a thicket of thin stems
  shrubYoung({ id: 'boxwood', label: 'Boxwood, clipped ball', family: 'Shrubs', height: 1.0, seedling: 0.2, quality: { potato: 568, normal: 1350, gaming: 3200 },
    crown: { c: [0, 0.52, 0], r: [0.55, 0.5, 0.55] },
    wood: { bark: 'fibre', a: '#4a3e32', b: '#8a7a64' }, leaf: { a: '#3e6a2a', b: '#70963e', c: TWIG }, wind: { sway: 0.25, flutter: 0.12 },
    axes: [
      { tag: 'stem', n: 10, ring: 0.08, out: [0.9, 1.7], len: [0.42, 0.58], r0: [0.012, 0.018], r1: 0.006, segs: 3, strength: 0.15, wander: 0.2, level: 1, keep: true, flare: 1.2 },
      { tag: 'fork', on: 'stem', n: 3, even: true, t: [0.35, 1.0], spread: 0.9, lift: 0.4, len: [0.2, 0.3], rOf: 0.6, r1: 0.004, segs: 2, strength: 0.1, wander: 0.2, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.4, 1.0], spread: 1.0, lift: 0.3, len: [0.12, 0.2], rOf: 0.6, r1: 0.002, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1 }], shell: { n: 18, reach: [0.76, 0.86], top: 0.94, span: 1.75 }, inside: 0.76, apart: 0.09, r: [0.18, 0.24], count: 7, size: 0.22, flat: 0.3, cells: ['box'], backCell: 'box', backSize: 2.1, backAo: 0.3 }] }),
  // LAVENDER: a tidy low dome: a cushion of fine narrow grey-green leaves on many short woody stems, and above it in summer
  // a haze of thin upright stalks, each ending in a small purple spike, all over the dome (FLORA SHRUBS FIX: the spikes
  // drawn many to a card, `lavSpikes`, as blossom, so the bush carries hundreds; after flowering the spent stalks stay a
  // while as a thin tan haze, its `fruit`, then go)
  shrubYoung({ id: 'lavender', label: 'Lavender', family: 'Flowering trees and bushes', height: 0.65, seedling: 0.25, sprout: { col: 5, len: 0.03, n: 14 }, quality: { potato: 564, normal: 1350, gaming: 1680 },
    crown: { c: [0, 0.22, 0], r: [0.46, 0.22, 0.46] },
    wood: { bark: 'fibre', a: '#4a4438', b: '#8a8270' }, leaf: { a: '#5a6c58', b: '#9aac8e', c: '#5a5a4a', autumn: { turn: 1, a: '#58685a', b: '#94a48a' } }, light: { cardDark: 0.3 }, wind: { sway: 1, flutter: 0.5 },
    axes: [
      { tag: 'stem', n: 12, ring: 0.06, out: [0.7, 1.45], len: [0.2, 0.27], r0: [0.006, 0.01], r1: 0.003, segs: 3, sides: 3, strength: 0.15, wander: 0.2, level: 1, keep: true, flare: 1.1 },
      { tag: 'shoot', on: 'stem', n: 4, even: true, t: [0.35, 1.0], spread: 0.4, lift: 1.2, len: [0.1, 0.16], rOf: 0.6, r1: 0.0015, segs: 2, sides: 3, strength: 0.2, wander: 0.15, level: 2 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'shoot', t: 0.5 }, { tag: 'stem', t: 0.75 }, { tag: 'stem', t: 0.45, s: 0.9 }], apart: 0.045, r: [0.05, 0.07], count: 8, size: 0.068, flat: 0.75, upBias: 0.3, cells: ['narrow'], backing: false }],
    flowers: { flower: 'lavender', cell: 'lavSpikes', as: 'cloud', on: ['shoot', 'stem'], share: 1, onWood: true, upright: true, leaves: 0.7, along: 1, gap: 0.1, count: 1, puff: 0.04, card: 0.4, from: 0.3,
      fruit: { a: '#5e5442', b: '#9a8a6a', card: 0.28, count: 1, cell: 'lavSpikes', over: 1.75, fall: 0.5 } } }),
  // HEATHER: a low spreading mat of wiry stems set with tiny scale-like leaves, covered in late summer in spikes of small
  // pink-purple bells; russet in winter
  shrubYoung({ id: 'heather', label: 'Heather', family: 'Flowering trees and bushes', height: 0.45, seedling: 0.25, youngLeaves: 1, quality: { potato: 568, normal: 1350, gaming: 3200 },
    crown: { c: [0, 0.2, 0], r: [0.7, 0.2, 0.7] },
    wood: { bark: 'fibre', a: '#3a3a26', b: '#5a5a3a' }, leaf: { a: '#426634', b: '#729848', c: '#4a3a2a', autumn: { turn: 1.0, a: '#3a3a1e', b: '#7a6a38' } }, wind: { sway: 1, flutter: 0.4 },
    axes: [
      { tag: 'stem', n: 11, ring: 0.12, out: [1.2, 1.9], len: [0.22, 0.32], r0: [0.005, 0.008], r1: 0.002, segs: 3, sides: 3, strength: 0.25, wander: 0.25, level: 1, keep: true, flare: 1.1 },
      { tag: 'shoot', on: 'stem', n: 5, even: true, t: [0.25, 1.0], el: [1.15, 1.5], len: [0.08, 0.14], rOf: 0.6, r1: 0.0015, segs: 2, sides: 3, strength: 0.15, wander: 0.15, level: 2 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'shoot', t: 1 }, { tag: 'stem', t: 1 }, { tag: 'stem', t: 0.5, s: 0.85 }], apart: 0.04, r: [0.06, 0.08], count: 6, size: 0.07, flat: 0.6, upBias: 0.6, cells: ['needlesShort'], backCell: 'broom', backSize: 1.6, backAo: 0.2 }],
    flowers: { flower: 'heather', cell: 'redbudBloom', as: 'cloud', on: ['shoot', 'stem'], share: 1, along: 3, gap: 0.05, count: 4, puff: 0.13, card: 0.24, onWood: true, upBias: 0.6, from: 0.3 } }),
  // GORSE: a dense spiny dark green bush of many stems, its shoots all spines, covered in spring in bright yellow pea flowers
  shrubYoung({ id: 'gorse', label: 'Gorse', family: 'Flowering trees and bushes', height: 2.0, seedling: 0.12, quality: { potato: 1436, normal: 2900, gaming: 6900 },
    crown: { c: [0, 1.0, 0], r: [1.1, 0.95, 1.1] },
    wood: { bark: 'fibre', a: '#3a3226', b: '#7a6a52' }, leaf: { a: '#34422a', b: '#6e7e4c', c: '#3a3a22' }, wind: { sway: 0.8, flutter: 0.4 },
    axes: [
      { tag: 'stem', n: 14, ring: 0.2, out: [0.35, 0.95], len: [1.2, 1.7], r0: [0.012, 0.02], r1: 0.005, segs: 4, sides: 4, strength: 0.12, wander: 0.25, level: 1, keep: true, flare: 1.1 },
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.3, 1.0], spread: 0.8, lift: 0.4, len: [0.35, 0.6], rOf: 0.6, r1: 0.003, segs: 3, sides: 3, strength: 0.1, wander: 0.22, level: 2 },
      { tag: 'twig', on: 'fork', n: 3, even: true, t: [0.3, 1.0], spread: 0.9, lift: 0.4, len: [0.15, 0.28], rOf: 0.6, r1: 0.0015, segs: 2, sides: 3, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1 }, { tag: 'fork', t: 0.5, s: 0.9 }, { tag: 'stem', t: 0.55, s: 0.9 }, { tag: 'stem', t: 0.3, s: 0.8 }], apart: 0.09, r: [0.14, 0.2], count: 6, size: 0.24, spray: true, flat: 0.8, upBias: 0.5, cells: ['broom'], backCell: 'broom', backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'gorse', cell: 'redbudBloom', as: 'cloud', on: ['fork', 'stem'], share: 1, leaves: 0.55, along: 4, gap: 0.1, count: 3, puff: 0.11, card: 0.2, onWood: true, from: 0.3 } }),
  // BLUEBERRY (highbush): a low twiggy bush of many thin upright red-brown stems, small oval leaves; hanging white bells in
  // spring, blue berries in summer, bright red leaves in autumn
  shrubYoung({ id: 'blueberry', label: 'Blueberry', family: 'Shrubs', height: 1.6, seedling: 0.15, quality: { potato: 564, normal: 1350, gaming: 3200 },
    crown: { c: [0, 0.85, 0], r: [0.8, 0.75, 0.8] },
    wood: { bark: 'fibre', a: '#4a2a20', b: '#8a5a40' }, leaf: { a: '#498239', b: '#6f9648', c: TWIG, autumn: { turn: 0.7, a: '#7a1410', b: '#d8402a' } }, wind: { sway: 1, flutter: 0.9 },
    axes: [
      { tag: 'stem', n: 10, ring: 0.15, out: [0.4, 0.95], len: [0.9, 1.3], r0: [0.01, 0.016], r1: 0.004, segs: 4, sides: 4, strength: 0.18, wander: 0.2, level: 1, keep: true, flare: 1.1 },
      { tag: 'fork', on: 'stem', n: 3, even: true, t: [0.35, 1.0], spread: 0.8, lift: 0.4, len: [0.3, 0.5], rOf: 0.6, r1: 0.003, segs: 3, sides: 3, strength: 0.1, wander: 0.22, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.4, 1.0], spread: 0.9, lift: 0.3, len: [0.14, 0.24], rOf: 0.6, r1: 0.0015, segs: 2, sides: 3, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1 }, { tag: 'stem', t: 0.45, s: 0.9 }, { tag: 'stem', t: 0.2, s: 0.8 }], apart: 0.12, r: [0.13, 0.18], count: 6, size: 0.17, flat: 0.8, cells: ['bush', 'bush'], backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'blueberry', as: 'cloud', on: ['fork', 'twig'], share: 0.6, onWood: true, along: 2, gap: 0.1, count: 2, puff: 0.02, card: 0.04, from: 0.3, fruit: { a: '#2a3a6a', b: '#8a9ad0', card: 0.05, count: 4, cell: 'berries', fall: 0.45 } } }),
  // ELDERBERRY: a tall loose bush of a few arching stems from the ground, corky grey bark, big compound leaves; wide flat
  // plates of tiny cream flowers facing the sky in early summer, then heavy hanging clusters of dark purple berries
  shrubYoung({ id: 'elderberry', label: 'Elderberry', family: 'Flowering trees and bushes', height: 4.0, seedling: 0.1, quality: { potato: 1412, normal: 2900, gaming: 6900 },
    crown: { c: [0, 2.4, 0], r: [1.9, 1.7, 1.9] },
    wood: { bark: 'oak', a: '#4a4036', b: '#8a7e6c' }, leaf: { a: '#2e5024', b: '#608941', c: TWIG, autumn: { turn: 0.8, a: '#7a6a24', b: '#d0b448', drop: [0.6, 1] } }, wind: { sway: 1, flutter: 1 },
    axes: [
      { tag: 'stem', n: 12, ring: 0.3, out: [0.35, 0.85], len: [2.8, 3.6], r0: [0.03, 0.05], r1: 0.012, segs: 4, strength: 0.1, wander: 0.2, sag: [0.06, 0.16], level: 1, keep: true, flare: 1.2 },
      { tag: 'fork', on: 'stem', n: 4, even: true, t: [0.35, 1.0], spread: 0.9, lift: 0.3, len: [0.8, 1.3], rOf: 0.6, r1: 0.006, segs: 3, strength: 0.1, wander: 0.2, level: 2 },
      { tag: 'twig', on: 'fork', n: 2, even: true, t: [0.5, 1.0], spread: 0.9, lift: 0.3, len: [0.3, 0.5], rOf: 0.6, r1: 0.003, segs: 2, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.5, s: 0.9 }, { tag: 'stem', t: 0.25, s: 0.85 }, { tag: 'stem', t: 0.1, s: 0.75 }], apart: 0.34, r: [0.32, 0.42], count: 6, size: 0.36, flat: 0.8, cells: ['roseLeaf', 'roseLeaf', 'bush'], backSize: 1.6, backAo: 0.45 }],
    flowers: { flower: 'elderberry', cell: 'corymb', as: 'cloud', on: ['twig', 'fork'], share: 0.8, leaves: 0.75, along: 1, gap: 0.2, count: 1, puff: 0.01, card: 0.12, upBias: 1, flat: 1, onWood: true, from: 0.35, fruit: { a: '#0c060c', b: '#3a1a3a', card: 0.1, count: 3, cell: 'berries', over: 1.6, fall: 0.6 } } }),
  // MANZANITA: a shrub of the dry West: a wide rounded dome, as wide as tall or wider, on many smooth, crooked, dark
  // red-mahogany stems forking from the ground, plain to see under the leaves and through their gaps; small stiff round
  // grey-green leaves, one kind all over; tiny pink urn flowers hanging in bunches in late winter, then small red-brown
  // berries (FLORA SHRUBS FIX: more stems, spread evenly round, the leaves only from a third of the way up, no darker
  // filler behind them, the flowers and berries in small hanging bunches)
  shrubYoung({ id: 'manzanita', label: 'Manzanita', family: 'Shrubs', height: 2.2, seedling: 0.12, sprout: { col: 3, len: 0.035, n: 10 }, youngLeaves: 0.8, quality: { potato: 440, normal: 1350, gaming: 3100 },
    crown: { c: [0, 1.35, 0], r: [1.45, 0.85, 1.45] },
    wood: { bark: 'smooth', a: '#4a1410', b: '#9a3a26' }, leaf: { a: '#99b187', b: '#b8caa1', c: '#6a2a1a' }, light: { cardDark: 0.35 }, wind: { sway: 0.7, flutter: 0.4 },
    axes: [
      { tag: 'stem', n: 8, even: true, ring: 0.22, out: [0.4, 1.0], len: [1.3, 1.75], r0: [0.045, 0.065], r1: 0.016, segs: 4, strength: 0.1, wander: 0.6, level: 1, keep: true, flare: 1.3 },
      { tag: 'fork', on: 'stem', n: 3, even: true, t: [0.45, 1.0], spread: 0.9, lift: 0.45, len: [0.45, 0.8], rOf: 0.65, r1: 0.008, segs: 3, strength: 0.06, wander: 0.5, level: 2 },
      { tag: 'twig', on: 'fork', n: 3, even: true, t: [0.4, 1.0], spread: 0.9, lift: 0.3, len: [0.2, 0.35], rOf: 0.6, r1: 0.003, segs: 2, strength: 0.08, wander: 0.3, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'fork', t: 1 }, { tag: 'fork', t: 0.55, s: 0.9 }, { tag: 'stem', t: 1, s: 1.1 }, { tag: 'stem', t: 0.72, s: 0.9 }], apart: 0.16, r: [0.24, 0.32], count: 7, size: 0.33, flat: 0.75, cells: ['round'], backing: false }],
    flowers: { flower: 'manzanita', cell: 'berries', as: 'cloud', on: ['fork', 'twig'], share: 0.7, along: 1, gap: 0.1, count: 2, puff: 0.018, card: 0.034, from: 0.35, fruit: { a: '#6a2414', b: '#c0583a', card: 0.05, count: 3, cell: 'berries' } } }),
  // ---------------------------------------------------------------- FLORA GROUND (the game's maker's list; each held
  // against its photographs, reference/flora/<plant>/, and checked by blind critics: rigs/flora-ground)
  // BRISTLECONE PINE: short, ancient, wind-twisted: a thick gnarled leaning trunk, most of it bare dead wood polished
  // pale golden and silver, a few living strips of dark red-brown bark running up it (the gum strip's long streaks, the
  // bark its second colour); dead bare limbs and snags; a few living limbs, each ending in long dense bottle-brushes of
  // short dark needles (foxtails). A young one is a small dense living pine; the dead wood comes with age.
  { id: 'bristlecone', label: 'Bristlecone pine', family: 'Conifers', height: 6.5, girth: 2.0, youngReach: 0.6, quality: { potato: 600, normal: 2400, gaming: 5600 },
    crown: { c: [0, 3.6, 0], r: [2.6, 1.9, 2.6], outer: 0.5 },
    wood: { bark: 'gum', a: '#e6cc9c', b: '#5a3220' }, leaf: { a: '#1e3622', b: '#4e6c46', c: '#5a3a26' },
    light: { lump: 0.2, mix: 0.4, dark: 0.6 }, wind: { sway: 0.4, flutter: 0.4 },
    axes: [
      { tag: 'trunk', len: 2.8, r0: 0.72, r1: 0.16, flare: 2.0, roots: 7, segs: 8, strength: 0.12, wander: 0.36, lean: [0.25, 0.45], elbow: 0.3, spin: 0.5, ribs: 9, ribDepth: 0.22 },
      { tag: 'spire', on: 'trunk', n: 1, t: [1, 1], el: [1.1, 1.45], len: [1.6, 2.4], rOf: 0.9, r1: 0.02, segs: 4, strength: 0.05, wander: 0.4, level: 1, at: 0.5, full: 0.9, bare: true, wood: { bark: 'smooth', a: '#d4bc90', b: '#9a8666' } },
      { tag: 'snag', on: ['trunk', 'spire'], n: 6, place: 'random', arrange: 'random', t: [0.3, 1.0], el: [0.2, 1.1], len: [1.4, 2.6], r0: 0.17, r1: 0.025, segs: 5, strength: 0.1, wander: 0.85, spin: 0.4, level: 2, at: 0.5, full: 0.9, bare: true, wood: { bark: 'smooth', a: '#dcc496', b: '#a89070' } },
      { tag: 'limb', on: 'trunk', n: 4, place: 'random', t: [0.3, 0.95], young: 0.1, at: 0, full: 0.12, el: [-0.05, 0.55], len: [1.8, 2.8], lenRamp: [1, 0.6], r0: 0.11, r1: 0.025, segs: 5, strength: 0.08, wander: 0.4, level: 1, wood: { bark: 'plates', a: '#3a2418', b: '#7a4e34' } },
      { tag: 'sub', on: 'limb', n: 5, at: 0.02, full: 0.25, place: 'random', t: [0.3, 1.0], spread: 0.9, lift: 0.35, len: [0.6, 1.2], rOf: 0.55, r1: 0.012, segs: 3, sides: 3, strength: 0.12, wander: 0.3, level: 2, wood: { bark: 'plates', a: '#3a2418', b: '#7a4e34' } },
      { tag: 'twig', on: 'sub', n: 3, place: 'random', t: [0.3, 1.0], spread: 0.9, lift: 0.4, len: [0.3, 0.5], rOf: 0.6, r1: 0.006, segs: 2, sides: 3, strength: 0.12, wander: 0.3, level: 3, wood: { bark: 'plates', a: '#3a2418', b: '#7a4e34' } },
    ],
    foliage: [{ type: 'brush', on: [{ tag: 'limb', t: 1, s: 0.9, shoots: 5 }, { tag: 'limb', n: 3, t: [0.4, 0.9], s: 0.75 }, { tag: 'sub', t: 1, s: 0.85, shoots: 5 }, { tag: 'sub', t: 0.5, s: 0.75 }, { tag: 'twig', t: 1, s: 0.75, shoots: 4 }],
      shoots: 4, len: [0.42, 0.58], spread: 0.45, up: 0.85, wide: 0.55, cross: 2, sink: 0.1, first: [0.04, 0.3], at: 0, full: 0.2, cells: ['foxtail'], mapCells: ['pine'] }] },
  // MONKEY PUZZLE: a straight trunk in grey rings of old leaf scars; neat whorls of long thick rope-like branches,
  // drooping then turning up at their ends, side ropes off them, every rope covered in overlapping stiff dark-green
  // triangular leaves (crossed strips of its own picture up each rope, the rope itself in scale bark beneath). Young: a
  // cone of whorls to the ground; old: a dome of them on a tall bare trunk.
  { id: 'monkeyPuzzle', label: 'Monkey puzzle', family: 'Conifers', height: 15, youngReach: 0.9, floor: { strands: 0.04 }, quality: { potato: 600, normal: 2500, gaming: 5800 },
    crown: { c: [0, 11, 0], r: [4.5, 4.0, 4.5], outer: 0.5 },
    wood: { bark: 'rings', a: '#6a5a4a', b: '#a08a72' }, leaf: { a: '#264a22', b: '#62883e', c: '#8a6a3c' },
    light: { mix: 0.5, dark: 0.5 }, wind: { sway: 0.5, flutter: 0.15 },
    axes: [
      { tag: 'trunk', len: 14.6, r0: 0.6, r1: 0.12, flare: 1.3, segs: 7, strength: 0.4, wander: 0.015 },
      { tag: 'limb', on: 'trunk', n: 48, per: 6, arrange: 'whorl', t: [0.64, 0.985], young: 0.0, tJitter: 0.15, at: 0, full: 0.35, el: [-0.3, -0.05], elRamp: [0, 0.6, 1.6], len: [5.6, 6.6], lenRamp: [1, 0.5, 2.6], r0: 0.11, r1: 0.08, segs: 5, sides: 5, strength: 0.16, wander: 0.04, level: 1, wood: { bark: 'scales', a: '#2a4426', b: '#5a7e3e' } },
      { tag: 'sub', on: 'limb', n: 3, place: 'random', t: [0.35, 0.95], spread: 0.6, lift: 0.3, len: [0.8, 1.5], rOf: 0.8, r1: 0.04, segs: 2, sides: 3, strength: 0.12, wander: 0.05, level: 2, wood: { bark: 'scales', a: '#2a4426', b: '#5a7e3e' } },
    ],
    foliage: [{ type: 'strands', on: ['limb', 'sub'], cell: 'araucaria', width: [0.32, 0.38], turn: 0.4, woody: false },
      { type: 'cross', on: 'trunk', t: 1, n: 3, w: [0.9, 1.0], h: [1.0, 1.2], lean: 0, root: 0, sink: 0.4, cells: ['araucaria'] }] },
  // YEW: a dense, very dark, wide evergreen, often of several stems from the ground with red-brown flaking bark; its twigs
  // carry flat sprays of soft needles in two rows, glossy dark above, paler under; a few small red berry cups in autumn
  shrubYoung({ id: 'yew', label: 'Yew', family: 'Conifers', height: 9, seedling: 0.06, girth: 1.6, youngReach: 1, quality: { potato: 620, normal: 1500, gaming: 3400 },
    crown: { c: [0, 5.6, 0], r: [4.4, 3.4, 4.4], outer: 0.7 },
    wood: { bark: 'fibre', a: '#5a2c1c', b: '#b06440' }, leaf: { a: '#244a26', b: '#5e8c46', c: '#4a2e1c' }, light: { lump: 0.15, dark: 0.25 }, wind: { sway: 0.6, flutter: 0.35 },
    axes: [
      { tag: 'stem', n: 3, at: 0, full: 0.05, ring: 0.3, out: [0.2, 0.5], len: [5.5, 7.5], r0: [0.32, 0.38], r1: 0.05, segs: 5, strength: 0.15, wander: 0.18, level: 1, keep: true, flare: 1.5, ribs: 9, ribDepth: 0.12 },
      { tag: 'limb', on: 'stem', n: 7, at: 0, full: 0.1, young: 0.15, place: 'random', t: [0.35, 1.0], spread: 0.9, lift: 0.15, len: [2.4, 3.6], lenRamp: [1, 0.55], rOf: 0.5, r1: 0.01, segs: 4, strength: 0.08, wander: 0.25, level: 2 },
      { tag: 'twig', on: 'limb', n: 3, at: 0, full: 0.3, even: true, t: [0.35, 1.0], spread: 0.9, lift: 0.2, len: [0.6, 1.0], rOf: 0.6, r1: 0.004, segs: 2, sides: 3, strength: 0.1, wander: 0.2, level: 3 },
    ],
    foliage: [{ type: 'clumps', on: [{ tag: 'twig', t: 1 }, { tag: 'limb', t: 1, s: 1.1 }, { tag: 'limb', t: 0.55, s: 0.95 }, { tag: 'stem', t: 1, s: 1.15 }, { tag: 'stem', t: 0.65, s: 1.0 }], apart: 0.55, r: [0.55, 0.75], count: 7, byRadius: 0.6, size: 0.85, flat: 0.75, cells: ['yew'], backCell: 'yew', backSize: 1.5, backAo: 0.55 },
      { type: 'heart', n: 10, cell: 'yew', w: 1.6, h: 1.4, ao: 0.65 }],
    flowers: { flower: 'yew', on: ['twig', 'limb'], share: 0.7, as: 'cloud', onWood: true, along: 3, gap: 0.12, count: 1, puff: 0.008, card: 0.014, from: 0.5, fruit: { a: '#a01812', b: '#ee4632', card: 0.02, count: 1, cell: 'berries' } } }),
  // PAMPAS GRASS: a big dense fountain of hundreds of long thin blades from one crown, rising steeply and arching over
  // until the outer ones' tips nearly reach the ground, the leaf mound itself as tall as a person; in late summer creamy
  // feather plumes rise from inside it on stalks standing only a little above, spread over the clump at different heights
  // and leaning outward; in winter the blades go part straw, the plumes still on (FLORA GROUND FIX: arching blades, `arch`)
  { id: 'pampas', label: 'Pampas grass', family: 'Grass and flowers', height: 3.0, floor: { leaves: 0.2, cards: 0.12 }, seedling: 0.12, vary: 0.15, noSeedLeaves: true,
    wood: { bark: 'fibre', a: '#8a8a5a', b: '#c4bc8a' }, leaf: { a: '#2e5222', b: '#7aa04e', c: '#b8a878', autumn: { turn: 1.6, a: '#5a5a2e', b: '#b0a468' } },
    wind: { sway: 1, flutter: 0.55 }, light: { mix: 0.6, dark: 0.5 },
    axes: [
      { tag: 'crown', len: 0.012, r0: 0.3, r1: 0.28, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'stalk', n: [16, 22], ring: 0.5, out: [0.25, 0.9], len: [1.4, 2.3], r0: 0.009, r1: 0.006, segs: 3, sides: 3, plain: true, strength: 0.3, wander: 0.03, level: 1, keep: true, at: 0.5, flare: 1 },
    ],
    foliage: [{ type: 'leaves', on: 'crown', at: 0, full: 0.6, t: [0, 1], cells: ['pampas'], size: [2.8, 3.5], aspect: 0.2, el: [1.3, 1.57], arch: [1.1, 2.4], droop: 0, n: 96 },          // (the tall middle of the fountain)
      { type: 'leaves', on: 'crown', n: 130, at: 0, full: 0.6, t: [0, 1], cells: ['pampas'], size: [2.6, 3.2], aspect: 0.14, el: [0.9, 1.3], arch: [2.9, 3.9], droop: 0 }],          // (its skirt: the outer blades curling over till their tips nearly reach the ground)
    flowers: { flower: 'pampas', on: ['stalk'], share: 1, from: 0.55, as: 'head' } },
  // BLUE FESCUE: a small neat round pincushion of fine steel-blue blades radiating from one point, and in summer a few
  // thin stalks above it with slim seed heads that soon go tan
  { id: 'blueFescue', label: 'Blue fescue', family: 'Grass and flowers', height: 0.32, seedling: 0.3, vary: 0.2, noSeedLeaves: true, quality: { potato: 50, normal: 120, gaming: 240 },
    wood: { bark: 'fibre', a: '#7a8a6a', b: '#b8b08a' }, leaf: { a: '#56707a', b: '#aec2c4', c: '#c4b080', mute: 0 },
    wind: { sway: 0.7, flutter: 0.4 }, light: { mix: 0.7, dark: 0.45 },
    axes: [
      { tag: 'crown', len: 0.01, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'stalk', n: [5, 9], ring: 0.03, out: [0.05, 0.35], len: [0.1, 0.14], r0: 0.0011, r1: 0.0008, segs: 3, sides: 3, plain: true, strength: 0.1, sag: [0.1, 0.25], wander: 0.08, level: 1, keep: true, at: 0.6, flare: 1 },
    ],
    foliage: [{ type: 'leaves', on: 'crown', n: 120, at: 0, full: 0.55, t: [0, 1], cells: ['fescue'], size: [0.17, 0.21], aspect: 0.55, el: [0.7, 1.57], droop: [0.06, 0.14] }],
    flowers: { flower: 'fescue', on: ['stalk'], share: 1, from: 0.6, as: 'head' } },
  // PAPYRUS: tall bare three-sided green stalks from the water's edge, each ending in a big round mop of fine green threads
  { id: 'papyrus', label: 'Papyrus', family: 'Water and waterside', height: 3.0, seedling: 0.12, vary: 0.15, noSeedLeaves: true,
    wood: { bark: 'stem', a: '#5a8e34', b: '#8cba52', a2: '#7aaa44', b2: '#b0d070', blend: [0.4, 2.4] }, leaf: { a: '#3a6a22', b: '#86b248', c: '#7a6a3a' },
    wind: { sway: 0.9, flutter: 0.5 }, light: { mix: 0.6, dark: 0.45 },
    axes: [
      { tag: 'crown', len: 0.012, r0: 0.04, r1: 0.03, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'stalk', n: [18, 24], ring: 0.3, out: [0.1, 0.6], len: [1.6, 2.9], lenRamp: [1, 0.8], r0: 0.024, r1: 0.011, segs: 3, sides: 3, minSides: 3, plain: true, strength: 0.4, wander: 0.02, sag: [0.0, 0.06], level: 1, keep: true, at: 0, full: 0.7, flare: 1.3 },
    ],
    foliage: [{ type: 'cross', on: 'stalk', t: 1, n: 3, w: [0.9, 1.05], h: [0.85, 1.0], lean: 0, root: 0, sink: 0.33, up: 0.4, cells: ['papyrus'] }] },
  // MOSS: a patch of soft cushions laid on the ground, bright to deep green, mounds overlapping into a carpet (solid domes
  // in a fuzz of their own, so it sits on anything it is laid on; cheap: a game lays many)
  { id: 'moss', label: 'Moss', family: 'Ground cover and mushrooms', height: 0.09, seedling: 0.4, vary: 0.2, noSeedLeaves: true,
    wood: { bark: 'moss', a: '#3a6620', b: '#649434' }, leaf: { a: '#3a6620', b: '#649434', mute: 0 }, wind: { sway: 0, flutter: 0 },
    axes: [{ tag: 'crown', len: 0.01, r0: 0.01, r1: 0.008, segs: 1, tube: false, strength: 0.5, wander: 0 }],
    foliage: [{ type: 'domes', n: [10, 12], ring: 0.26, size: [0.13, 0.2], squash: [0.32, 0.5], sink: 0, tilt: 0.04, bark: 'moss', thin: true, planar: true, wavy: 0.12, sides: [6, 9], youngSize: 0.6,
      top: [[1.3, -0.03], [1.06, 0.2], [0.72, 0.62], [0.36, 0.9], [0, 1]] }] },
  // CLOVER: a low carpet of three-part round leaves with a pale chevron, on creeping stems, and small round white flower
  // heads on their own stalks a little above the leaves; RED CLOVER taller, its heads a pinkish red
  { id: 'clover', label: 'White clover', family: 'Ground cover and mushrooms', height: 0.2, floor: { leaves: 0.12, cards: 0.12 }, seedling: 0.3, vary: 0.2, noSeedLeaves: true, quality: { potato: 120, normal: 300, gaming: 700 },
    wood: { bark: 'fibre', a: '#4a6a2a', b: '#8aa458' }, leaf: { a: '#2c5420', b: '#6a9a40', c: '#c8c8b0' }, wind: { sway: 0.5, flutter: 0.6 }, light: { mix: 0.6, dark: 0.5 },
    axes: [
      { tag: 'crown', len: 0.008, r0: 0.006, r1: 0.005, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'runner', n: [9, 11], ring: 0.05, el: [0.0, 0.06], len: [0.18, 0.3], r0: 0.0018, r1: 0.0012, segs: 3, sides: 3, strength: 0, wander: 0.35, level: 1, keep: true, at: 0, full: 0.6, ground: true },
      { tag: 'stalk', on: 'runner', n: [1, 2.4], place: 'random', t: [0.3, 1.0], el: [1.25, 1.5], len: [0.08, 0.12], r0: 0.0012, r1: 0.001, segs: 2, sides: 3, plain: true, strength: 0.2, wander: 0.06, level: 2, keep: true, at: 0.5 },
    ],
    foliage: [{ type: 'leaves', on: 'runner', n: 24, t: [0.05, 1], cells: ['clover'], size: [0.075, 0.095], aspect: 1, el: [0.1, 0.3], rise: 3, droop: 0.05 },
      { type: 'leaves', on: 'crown', n: 8, t: [0, 1], cells: ['clover'], size: [0.075, 0.095], aspect: 1, el: [0.6, 1.0], droop: 0.05 }],
    flowers: { flower: 'clover', on: ['stalk'], share: 1, from: 0.5, as: 'head' } },
  // IVY ON THE GROUND: a trailing carpet of dark glossy lobed leaves on thin runners. Its runners and leaves are `ivyParts`
  // (below), so a later climbing ivy can grow the same runners up a trunk or a wall (steep `el`, `pull` toward the surface)
  { id: 'ivy', label: 'Ivy (on the ground)', family: 'Ground cover and mushrooms', height: 0.2, floor: { leaves: 0.14, cards: 0.12 }, seedling: 0.25, vary: 0.2, noSeedLeaves: true, quality: { potato: 160, normal: 400, gaming: 900 },
    wood: { bark: 'fibre', a: '#4a3a26', b: '#76643e' }, leaf: { a: '#24442a', b: '#56824a', c: '#6a5a3a', mute: 0 }, wind: { sway: 0.3, flutter: 0.5 }, light: { mix: 0.5, dark: 0.3 },
    ...ivyParts({ n: [9, 11], len: [1.3, 1.9], el: [-0.02, 0.02], strength: 0.04, pull: 'down', wander: 0.25, leaves: 18, branches: [0.8, 1.6], size: [0.11, 0.14], leafEl: [0.5, 0.9], droop: 0.12, crownEl: [0.1, 0.3], ground: true, rise: 2.5,
      tip: { a: '#34603a', b: '#72a05c', c: '#6a5a3a', mute: 0 }, mat: { n: 53, ring: [0.1, 1.4], size: [0.45, 0.62], lift: [0.03, 0.12], tilt: [0.06, 0.32] } }) },
  // MUSHROOMS: a few kinds, each a small group on its own stalks (solid caps turned on a lathe, gills under them); a young
  // one a closed button, opening as it grows
  // the fly agaric: a red cap flecked with white warts on a white stalk swollen at its foot; a round red button when young
  { id: 'flyAgaric', label: 'Fly agaric', family: 'Ground cover and mushrooms', height: 0.2, seedling: 0.45, vary: 0.2, noSeedLeaves: true,
    wood: { bark: 'flesh', a: '#e2dccc', b: '#f6f2ea' }, leaf: { a: '#c0241a', b: '#f2ece0', mute: 0 }, wind: { sway: 0, flutter: 0 },
    axes: [{ tag: 'stipe', n: [2, 4], ring: 0.2, out: [0, 0.12], len: [0.08, 0.12], youngLen: 0.5, r0: 0.013, r1: 0.011, segs: 4, sides: 9, minSides: 7, strength: 0.4, wander: 0.04, level: 1, keep: true, at: 0, full: 0.5, flare: 1, outline: [1.45, 1.75, 1.1, 0.92, 0.86] }],          // (a slim white stalk swelling to a round bulb at its foot)
    foliage: [{ type: 'domes', on: 'stipe', t: 0.8, size: [0.02, 0.024], squash: [0.9, 1.1], sink: 0, lift: 2, bark: 'flesh', leaf: { a: '#eee8da', b: '#f6f2e8' }, openAt: 0.5, openFull: 0.9, youngSize: 0.3, sides: [5, 9], wavy: 0.15, top: [[0.9, -0.6], [0.82, -0.3], [0.62, 0]], youngTop: [[0.62, -0.05], [0.62, -0.02], [0.62, 0]] },          // (the hanging ring on the stalk, once the cap has opened)
      { type: 'domes', on: 'stipe', size: [0.05, 0.075], squash: [0.9, 1.1], sink: 0.05, lift: 0.6, bark: 'cap', sides: [6, 16], wavy: 0.03, youngSize: 0.55, gills: { a: '#e2dccc', b: '#f6f2e8' },
      top: [[1, 0], [0.97, 0.17], [0.87, 0.36], [0.66, 0.52], [0.36, 0.61], [0, 0.63]], youngTop: [[0.62, -0.3], [0.76, 0.05], [0.74, 0.38], [0.56, 0.64], [0.28, 0.79], [0, 0.82]],
      under: [[1, 0], [0.6, -0.05], [0.22, -0.06]], youngUnder: [[0.62, -0.3], [0.4, -0.28], [0.22, -0.26]] }] },
  // a bolete (penny bun): a fat round brown cap like a bun on a thick pale stalk, spongy yellowish pores under it
  { id: 'bolete', label: 'Bolete (brown cap)', family: 'Ground cover and mushrooms', height: 0.18, seedling: 0.45, vary: 0.2, noSeedLeaves: true,
    wood: { bark: 'flesh', a: '#cbb894', b: '#e6dac0' }, leaf: { a: '#6e4222', b: '#8a5a32', mute: 0 }, wind: { sway: 0, flutter: 0 },
    axes: [{ tag: 'stipe', n: [2, 3], ring: 0.16, out: [0, 0.15], len: [0.07, 0.11], r0: 0.034, r1: 0.024, segs: 4, sides: 9, minSides: 7, strength: 0.4, wander: 0.04, level: 1, keep: true, at: 0, full: 0.5, flare: 1, outline: [1.0, 1.32, 1.22, 0.98, 0.8] }],          // (a fat club, widest just above the ground, rounded at its foot)
    foliage: [{ type: 'domes', on: 'stipe', size: [0.06, 0.085], squash: [0.9, 1.1], sink: 0.05, lift: 0.8, bark: 'flesh', sides: [6, 16], wavy: 0.02, youngSize: 0.42, gills: { a: '#c8b874', b: '#e0d49a' },
      top: [[1, 0], [0.97, 0.2], [0.85, 0.4], [0.6, 0.56], [0.3, 0.64], [0, 0.66]], youngTop: [[0.7, -0.1], [0.78, 0.2], [0.72, 0.45], [0.52, 0.62], [0.26, 0.71], [0, 0.73]],
      under: [[1, 0], [0.7, -0.1], [0.3, -0.12]], youngUnder: [[0.7, -0.1], [0.5, -0.14], [0.3, -0.14]] }] },
  // a cluster of small pale mushrooms: thin stalks crowded from one spot, small cream bell caps
  { id: 'paleMushrooms', label: 'Small bonnet mushrooms', family: 'Ground cover and mushrooms', height: 0.1, seedling: 0.7, vary: 0.2, noSeedLeaves: true,
    wood: { bark: 'flesh', a: '#c4b8a2', b: '#e2dacb' }, leaf: { a: '#7a6248', b: '#ad9474', mute: 0 }, wind: { sway: 0, flutter: 0 },
    axes: [{ tag: 'stipe', n: [6, 9], ring: 0.03, out: [0.2, 0.55], len: [0.05, 0.095], youngLen: 0.45, r0: 0.0016, r1: 0.0014, segs: 3, sides: 4, minSides: 3, strength: 0.35, wander: 0.18, level: 1, keep: true, at: 0, full: 0.2, flare: 1 }],
    foliage: [{ type: 'domes', on: 'stipe', size: [0.008, 0.012], squash: [1.0, 1.3], sink: 0.1, lift: 0.8, bark: 'flesh', youngSize: 0.7, sides: [4, 9], wavy: 0.02, gills: { a: '#d4c8b4', b: '#ebe3d4' },
      top: [[1, 0], [0.9, 0.3], [0.7, 0.62], [0.42, 0.88], [0, 1.0]], youngTop: [[0.62, -0.25], [0.66, 0.22], [0.54, 0.6], [0.3, 0.86], [0, 0.96]],
      under: [[1, 0], [0.55, -0.02], [0.2, -0.02]], youngUnder: [[0.62, -0.25], [0.42, -0.2], [0.2, -0.15]] }] },
  // a shelf fungus: hard half-round brackets out of the side of an old stump (or any trunk: the same `domes` rule with
  // `side: true` on a trunk's tag), banded brown in rings, a pale rim, pale pores under
  { id: 'shelfFungus', label: 'Shelf fungus (on a stump)', family: 'Ground cover and mushrooms', height: 0.7, seedling: 0.5, vary: 0.15, noSeedLeaves: true,
    wood: { bark: 'plates', a: '#4a3c30', b: '#8a7660' }, leaf: { a: '#4a3626', b: '#e0b67a', mute: 0 }, wind: { sway: 0, flutter: 0 },
    axes: [{ tag: 'stump', len: 0.62, r0: 0.19, r1: 0.17, flare: 1.5, segs: 2, sides: 10, strength: 0.5, wander: 0.04, lean: [0, 0.08], cap: 0.12, footShade: [0.95, 1, 1] }],
    foliage: [{ type: 'domes', on: 'stump', side: true, n: [10, 14], t: [0.1, 0.72], spread: 1.0, size: [0.12, 0.18], squash: [0.3, 0.42], wavy: 0.2, arc: 0.5, bark: 'rings', youngSize: 0.5, openAt: 0, sides: [8, 16], gills: { a: '#d8ccb0', b: '#eee4cc' },
      top: [[1, 0], [0.92, 0.5], [0.62, 0.86], [0, 1]], under: [[1, 0], [0.6, -0.05], [0, -0.05]] }] },
  // ---------------------------------------------------------------- FLORA FLOWERS 2: the ten flowers still on the Plant list
  // (each set against its photographs, reference/flora/<id>/ with their sources, kept outside the repository; each grows
  // up as its own rosette or tuft of leaves before its flower stalks come)
  // FOXGLOVE: a rosette of big soft grey-green leaves (all it is in its first year), then one to three tall spires, each
  // hung down one side with purple-pink tubes that open from the bottom up
  herb({ id: 'foxglove', noSeedLeaves: true, quality: { potato: 92, normal: 330, gaming: 790 }, label: 'Foxglove', height: 1.35, leaf: { a: '#405c2c', b: '#8aa45c', c: '#4a5a3a' }, stalks: 1, ring: 0.02, out: [0, 0.12], stalk: [1.05, 1.35], r0: 0.0065, strength: 0.45, wander: 0.04, cell: 'lance', leaves: 16, size: [0.26, 0.36], aspect: 0.42, el: [0.08, 0.45], droop: 0.2, stemLeaves: 9, stemAt: [0.04, 0.42], stemSize: [0.09, 0.17], stemAspect: 0.38, stemEl: [0.3, 0.8], flower: 'foxglove', as: 'head' }),
  // LILIES: no rosette: one stem from the bulb, crowded with narrow leaves all the way up, a few big flowers at its top
  // (FLORA FLOWERS 2 FIX: from the first year a leafy shoot, no leaves on the ground; narrow glossy leaves crowded all the
  // way up, longer low down, shorter toward the top and in among the flowers; the flower stalks arch out from the top of it)
  herb({ id: 'tigerLily', noSeedLeaves: true, quality: { potato: 176, gaming: 1690 }, label: 'Tiger lily', height: 1.2, leaf: { a: '#38582a', b: '#729848', c: '#4a4a2a' }, stalks: 2, ring: 0.05, out: [0, 0.14], stalk: [0.95, 1.2], stalkAt: 0, youngLen: 0.35, r0: 0.006, strength: 0.4, wander: 0.04, cell: 'lance', leaves: 0, size: [0.08, 0.11], stemLeaves: 54, stemAt: [0.03, 0.9], stemCell: 'lance', stemSize: [0.11, 0.14], stemRamp: [1.2, 0.45], stemAspect: 0.13, stemEl: [0.45, 0.85], stemDroop: [0.2, 0.4], flower: 'tigerLily' }),
  herb({ id: 'regalLily', noSeedLeaves: true, quality: { potato: 142, gaming: 1690 }, label: 'Regal lily (white)', height: 1.25, leaf: { a: '#345226', b: '#6a8c40', c: '#4a4a2a' }, stalks: 2, ring: 0.05, out: [0, 0.14], stalk: [1.0, 1.25], stalkAt: 0, youngLen: 0.35, r0: 0.006, strength: 0.4, wander: 0.04, cell: 'lance', leaves: 0, size: [0.08, 0.11], stemLeaves: 38, stemAt: [0.03, 0.86], stemCell: 'lance', stemSize: [0.11, 0.15], stemRamp: [1.2, 0.45], stemAspect: 0.09, stemEl: [0.45, 0.85], stemDroop: [0.25, 0.45], flower: 'regalLily' }),
  // IRIS: flat fans of sword leaves, stems a little taller carrying the flowers (a second bud lower on each)
  herb({ id: 'iris', noSeedLeaves: true, label: 'Iris', height: 0.85, leaf: { a: '#3a5a36', b: '#7c9e68', c: '#4a5a3a' }, stalks: 3, ring: 0.07, out: [0, 0.12], stalk: [0.65, 0.85], r0: 0.0045, strength: 0.5, wander: 0.03, sides: 1, sideAt: [0.6, 0.75], sideLen: [0.05, 0.08], cell: 'strap', leaves: 21, size: [0.48, 0.66], aspect: 0.07, el: [1.0, 1.5], droop: 0.04, stemLeaves: 2, stemAt: [0.2, 0.5], stemCell: 'strap', stemSize: [0.12, 0.18], stemAspect: 0.08, stemEl: [1.1, 1.4], flower: 'iris', fans: 3, fanSpread: 0.07 }),
  { ...herb({ id: 'irisYellow', noSeedLeaves: true, label: 'Yellow flag iris', height: 1.05, leaf: { a: '#3a5e2c', b: '#80a654', c: '#4a5a3a' }, stalks: 3, ring: 0.08, out: [0, 0.12], stalk: [0.8, 1.05], r0: 0.005, strength: 0.5, wander: 0.03, sides: 2, sideAt: [0.6, 0.8], sideLen: [0.06, 0.1], cell: 'strap', leaves: 28, size: [0.6, 0.85], aspect: 0.06, el: [1.05, 1.5], droop: 0.05, stemLeaves: 2, stemAt: [0.2, 0.5], stemCell: 'strap', stemSize: [0.14, 0.2], stemAspect: 0.07, stemEl: [1.1, 1.4], flower: 'irisYellow', fans: 4, fanSpread: 0.08 }), family: 'Water and waterside' },
  // BLUEBELL: a low tuft of glossy strap leaves, the stalks arching over at their tips, every bell hung from one side
  herb({ id: 'bluebell', noSeedLeaves: true, allSegs: true, quality: { potato: 160, normal: 372, gaming: 1000 }, label: 'Bluebell', height: 0.36, leaf: { a: '#305c2a', b: '#66944a', c: '#4a5a3a', autumn: { a: '#8a7a3a', b: '#c8b45a', turn: 0.5, drop: [0.3, 0.6] } }, stalks: 4, ring: 0.025, out: [0, 0.16], stalk: [0.27, 0.36], r0: 0.0019, sag: [1.2, 1.4], sagPow: 4, strength: 0.3, wander: 0.05, cell: 'strap', leaves: 14, size: [0.24, 0.34], aspect: 0.08, el: [0.8, 1.3], droop: [0.2, 0.35], flower: 'bluebell', as: 'head' }),
  // FIREWEED: tall straight stems clothed in narrow willow-like leaves, ending in a long spike of magenta flowers
  herb({ id: 'fireweed', noSeedLeaves: true, quality: { potato: 100, normal: 330, gaming: 790 }, label: 'Fireweed', height: 1.45, leaf: { a: '#3e602e', b: '#7ea454', c: '#5a4a3a' }, stalks: 5, ring: 0.14, out: [0, 0.12], stalk: [1.15, 1.45], r0: 0.0055, strength: 0.45, wander: 0.04, cell: 'lance', leaves: 4, size: [0.1, 0.14], aspect: 0.18, el: [0.6, 1.0], droop: 0.2, stemLeaves: 30, stemAt: [0.04, 0.62], stemCell: 'lance', stemSize: [0.1, 0.15], stemAspect: 0.16, stemEl: [0.55, 1.0], flower: 'fireweed', as: 'head' }),
  // PURPLE CONEFLOWER: a few sturdy stems, each one big flower of drooping rays round a raised cone
  herb({ id: 'coneflower', noSeedLeaves: true, quality: { potato: 180, normal: 730, gaming: 1720 }, label: 'Purple coneflower', height: 0.9, leaf: { a: '#304e24', b: '#628440', c: '#4a4a2a' }, stalks: 7, sides: 1, sideAt: [0.45, 0.75], sideLen: [0.12, 0.22], ring: 0.07, out: [0.05, 0.4], stalk: [0.68, 0.9], r0: 0.0042, strength: 0.4, wander: 0.05, cell: 'lance', leaves: 14, size: [0.15, 0.22], aspect: 0.36, el: [0.4, 1.0], droop: 0.2, stemLeaves: 16, stemAt: [0.08, 0.6], stemSize: [0.08, 0.12], stemAspect: 0.3, flower: 'coneflower' }),
  // BLACK-EYED SUSAN: a bushy clump, many golden daisies with dark domes
  herb({ id: 'blackEyedSusan', noSeedLeaves: true, quality: { potato: 186, normal: 730, gaming: 1720 }, label: 'Black-eyed Susan', height: 0.55, leaf: { a: '#3a5c28', b: '#76a044', c: '#4a4a2a' }, stalks: 9, ring: 0.1, out: [0.1, 0.6], stalk: [0.36, 0.52], r0: 0.003, sides: 1, sideAt: [0.55, 0.85], sideLen: [0.08, 0.14], cell: 'lance', leaves: 24, size: [0.13, 0.2], aspect: 0.4, el: [0.35, 1.0], droop: 0.22, stemLeaves: 12, stemAt: [0.08, 0.7], stemSize: [0.08, 0.13], stemAspect: 0.32, flower: 'blackEyedSusan', share: 0.9 }),
  // BUTTERCUP: a low tuft of deeply cut leaves, thin branching stalks well above it, small glossy yellow cups
  herb({ id: 'buttercup', noSeedLeaves: true, label: 'Buttercup', height: 0.4, leaf: { a: '#305e22', b: '#64923c', c: '#3d5a22' }, stalks: 6, ring: 0.05, out: [0.1, 0.6], stalk: [0.26, 0.38], r0: 0.0016, sides: 4, sideAt: [0.35, 0.8], sideLen: [0.12, 0.22], wander: 0.12, cell: 'cutLeaf', leaves: 24, size: [0.11, 0.16], aspect: 1, el: [0.5, 1.1], droop: 0.3, stemLeaves: 6, stemAt: [0.3, 0.6], stemCell: 'cutLeaf', stemSize: [0.03, 0.05], stemAspect: 1, flower: 'buttercup', as: 'head' }),
  // BLEEDING HEART: a rounded clump of soft divided leaves, arching stems hung underneath with a row of pink hearts
  herb({ id: 'bleedingHeart', noSeedLeaves: true, allSegs: true, segs: 6, quality: { potato: 176, normal: 730, gaming: 1720 }, label: 'Bleeding heart', height: 0.75, leaf: { a: '#3e6234', b: '#8aae66', c: '#4a5a3a', autumn: { a: '#8a7a3a', b: '#c8b45a', turn: 0.5, drop: [0.3, 0.6] } }, wood: { bark: 'fibre', a: '#7a3a3a', b: '#b86a62' }, stalks: 4, ring: 0.06, out: [0.15, 0.28], stalk: [0.62, 0.75], r0: 0.0038, sag: [1.7, 2.0], sagPow: 1.8, strength: 0.05, wander: 0.05, cell: 'cutLeaf', leaves: 20, size: [0.36, 0.5], aspect: 1, el: [0.9, 1.35], droop: 0.18, stemLeaves: 10, stemAt: [0.08, 0.6], stemCell: 'cutLeaf', stemSize: [0.16, 0.24], stemAspect: 1, flower: 'bleedingHeart', as: 'head' }),          // (its arching stems a dull red, as in the photographs)
  // COSMOS: tall and airy, feathery thread leaves, open flowers on long thin stems (a field mixes pink, white and deep
  // magenta: each copy its own flower colour, as the violets are purple and yellow)
  { ...herb({ id: 'cosmos', noSeedLeaves: true, quality: { potato: 176, normal: 730, gaming: 1720 }, label: 'Cosmos', height: 1.2, leaf: { a: '#36622a', b: '#6a9a40', c: '#3d5a22' }, stalks: 6, ring: 0.08, out: [0.05, 0.45], stalk: [0.9, 1.2], r0: 0.0028, sides: 3, sideAt: [0.45, 0.9], sideLen: [0.14, 0.28], wander: 0.08, cell: 'threadLeaf', leaves: 20, size: [0.18, 0.26], aspect: 0.85, el: [0.4, 1.0], droop: 0.25, stemLeaves: 24, stemAt: [0.05, 0.7], stemCell: 'threadLeaf', stemSize: [0.15, 0.21], stemAspect: 0.85, sideLeaves: 3, flower: 'cosmos' }), looks: [{ share: 1 }, { share: 1, flower: '#f4f0ee' }, { share: 1, flower: '#b0186a' }] },
];
// THE TUMBLEWEED BLOWN LOOSE (FLORA PALMS): the same ball, dry straw-tan, broken off at its foot, so it lies on the ground on
// its own: a separate plant a game can set down anywhere (no rolling yet)
{ const tw = RECIPES.find((r) => r.id === 'tumbleweed');
  RECIPES.push({ ...tw, id: 'tumbleweedLoose', label: 'Tumbleweed, blown loose', wood: { ...tw.wood, a: tw.wood.autumn.a, b: tw.wood.autumn.b }, leaf: { ...tw.leaf, a: tw.leaf.autumn.a, b: tw.leaf.autumn.b },
    axes: tw.axes.map((a) => (a.tag === 'main' ? { ...a, len: 0.47, r0: 0.004, r1: 0.003, lean: [0, 0.1] } : a.tag === 'stem' ? { ...a, el: [-0.8, 1.5], strength: 0, len: [0.22, 0.27] } : a.tag === 'fork' ? { ...a, len: [0.12, 0.19] } : a)) }); }          // (a whole ball, tipped on its side, its stub of a stem lying low)
// (FLORA SHRUBS) the white lilac and the pink hydrangea: the same bushes with their other flower; and the boxwood clipped
// into a low hedge block instead of a ball: its stems planted along a row, its leaf masses clipped flat to a box
{ const li = RECIPES.find((r) => r.id === 'lilac'); RECIPES.push({ ...li, id: 'lilacWhite', label: 'Lilac (white)', flowers: { ...li.flowers, flower: 'lilacWhite' } }); }
{ const hy = RECIPES.find((r) => r.id === 'hydrangea'); RECIPES.push({ ...hy, id: 'hydrangeaPink', label: 'Hydrangea (pink)', flowers: { ...hy.flowers, flower: 'hydrangeaPink' } }); }
{ const bx = RECIPES.find((r) => r.id === 'boxwood');
  RECIPES.push({ ...bx, id: 'boxwoodHedge', label: 'Boxwood, clipped hedge', height: 0.85, quality: { ...bx.quality, potato: 556 }, crown: { c: [0, 0.42, 0], r: [1.3, 0.44, 0.38] },
    axes: bx.axes.map((a) => (a.tag === 'stem' ? { ...a, n: 10, ring: undefined, row: 1.15, rowDeep: 0.05, out: [0.05, 0.3], len: [0.42, 0.55] } : a)),
    foliage: bx.foliage.map((f) => ({ ...f, box: true, inside: 0.94 })) }); }
// RED CLOVER (FLORA GROUND): the white clover taller and looser, bigger leaves, its heads a pinkish red
{ const cl = RECIPES.find((r) => r.id === 'clover');
  RECIPES.push({ ...cl, id: 'cloverRed', label: 'Red clover', height: 0.3, leaf: { a: '#2a4e1e', b: '#64923c', c: '#c8c8b0' },
    axes: cl.axes.map((a) => (a.tag === 'runner' ? { ...a, el: [0.35, 0.9], len: [0.14, 0.24], strength: 0.1 } : a.tag === 'stalk' ? { ...a, len: [0.12, 0.2] } : a)),
    foliage: cl.foliage.map((f) => ({ ...f, size: [0.075, 0.095], aspect: 0.9 })), flowers: { ...cl.flowers, flower: 'cloverRed' } }); }
// THE WHITE FOXGLOVE (FLORA FLOWERS 2): the same plant with its white flowers
{ const fx = RECIPES.find((r) => r.id === 'foxglove'); RECIPES.push({ ...fx, id: 'foxgloveWhite', label: 'Foxglove (white)', flowers: { ...fx.flowers, flower: 'foxgloveWhite' } }); }
// THE PINK DOGWOOD (FLORA BROADLEAF 2): the same tree with pink bracts (the game's maker's list: "one variety pink")
{ const dw = RECIPES.find((r) => r.id === 'dogwood'); RECIPES.push({ ...dw, id: 'dogwoodPink', label: 'Flowering dogwood (pink)', flowers: { ...dw.flowers, flower: 'dogwoodPink' } }); }
// ---------------------------------------------------------------- CROPS (FLORA CROPS): eight field crops of the 1880s
// Each grows as the real crop does through its year: seedling rows, green growth, flower, ripe (`bloom` for fruit, the
// Autumn setting for the grain and the dying leaves), and what is left after its harvest (`harvest`, a part recipe laid
// over its own by `harvested`). `crop`: how a farmer spaces it, metres between plants along a row and between rows, and how
// many make the lab's field.
const STRAW = { a: '#7c6a3a', b: '#cdb47a', c: '#b89a5a', mute: 0 };          // (dry stalks and stubble)
const CROP_WOOD = { bark: 'fibre', a: '#4c6e2e', b: '#8aa85a' };
RECIPES.push(
  // WHEAT: a stool of upright stalks from one seed, blue-green, each carrying a bearded ear; the ears and then the whole
  // stalk ripen to gold. Three crossed cards, as cheap as a grass tuft. Harvest: a field of short pale stubble.
  { id: 'wheat', label: 'Wheat', family: 'Crops', height: 0.9, seedling: 0.3, vary: 0.1, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#263f1e', b: '#58783c', c: '#7a9458', autumn: { a: '#6e5e38', b: '#b8a068', c: '#b49458' } }, wind: { sway: 1, flutter: 0.5 },
    crop: { along: 0.24, apart: 0.3, field: 2000 },
    foliage: [{ type: 'cross', n: 3, cells: ['wheat'], young: 'cerealYoung', w: [0.42, 0.5], h: [0.84, 0.94], lean: [0.04, 0.1], sink: 0.05, root: 0.3, collar: 0 }],
    harvest: { height: 0.18, leaf: STRAW, foliage: [{ type: 'cross', n: 3, cells: ['stubble'], w: [0.42, 0.5], h: [0.15, 0.19], lean: 0.04, sink: 0.05, root: 0.3, collar: 0 }] } },
  // RICE: a fountain of bright green leaves from the flooded paddy, its grain heads (panicles) nodding over on thin stalks
  // as they fill and ripen to gold. Three crossed cards. Harvest: stubble in the drained paddy.
  { id: 'rice', label: 'Rice', family: 'Crops', height: 0.95, seedling: 0.3, vary: 0.1, quality: { potato: 6, normal: 16, gaming: 36 }, light: { mix: 0.9, dark: 0.3 },
    leaf: { a: '#284e20', b: '#64903c', c: '#6c843c', autumn: { turn: 1, a: '#6a663a', b: '#b8a462', c: '#c09a50' } }, wind: { sway: 1, flutter: 0.6 },
    water: { r: 0.45 }, crop: { along: 0.26, apart: 0.36, field: 2000 },
    foliage: [{ type: 'cross', n: 3, cells: ['rice'], young: 'cerealYoung', w: [0.5, 0.58], h: [0.88, 0.98], lean: [0.05, 0.12], sink: 0.05, root: 0.3, collar: 0 }],
    harvest: { height: 0.2, water: null, leaf: STRAW, foliage: [{ type: 'cross', n: 3, cells: ['stubble'], w: [0.46, 0.54], h: [0.17, 0.21], lean: 0.04, sink: 0.05, root: 0.3, collar: 0 }] } },
  // CORN (maize): one tall stalk, long arching strap leaves two-ranked up it, a branched tassel at the top, an ear or two
  // in their husks out of the leaf joints half way up, silk at their tips. Autumn dries it tan. Harvest: the ears picked,
  // the dry stalks left standing.
  { id: 'corn', label: 'Corn (maize)', family: 'Crops', height: 2.4, seedling: 0.06, vary: 0.1, noSeedLeaves: true, quality: { potato: 114, normal: 186, gaming: 480 },
    wood: { ...CROP_WOOD, a: '#4e7430', b: '#9ab664', autumn: { a: '#8a7650', b: '#d0bc8a' } },
    leaf: { a: '#3a6a28', b: '#80aa48', c: '#a8b878', autumn: { a: '#8a7448', b: '#d4be86', c: '#c4aa72' } },
    light: { lump: 0.3, mix: 0.4, dark: 0.5 }, wind: { sway: 0.8, flutter: 1 },
    crop: { along: 0.3, apart: 0.76, field: 400 },
    axes: [{ tag: 'stalk', len: 2.05, r0: 0.028, r1: 0.012, flare: 1.5, roots: 0, segs: 6, sides: 6, plain: true, strength: 0.35, wander: 0.025, lean: [0, 0.04], youngLen: 0.25 },
      { tag: 'ear', on: 'stalk', n: [1, 2], t: [0.4, 0.52], el: [0.8, 1.05], len: [0.3, 0.34], lenOf: false, r0: 0.045, r1: 0.018, segs: 2, sides: 6, plain: true, strength: 0.1, wander: 0.05, level: 1, keep: true, at: 0.72, full: 0.9, outline: [0.75, 1, 0.95, 0.75, 0.35], wood: { bark: 'fibre', a: '#7a9a48', b: '#ccd894', autumn: { a: '#9a8456', b: '#e0cc98' } } }],
    foliage: [
      { type: 'leaves', on: 'stalk', n: 14, t: [0.04, 0.86], arrange: 'alternate', cells: ['strap'], size: [1.2, 1.38], sizeRamp: [0.8, 0.85], aspect: 0.16, el: [0.55, 0.9], arch: [1.1, 1.6], droop: 0 },
      { type: 'cross', on: 'stalk', t: 1, along: true, n: 2, cells: ['cornBits'], sub: [0, 0, 0.5, 1], w: 0.2, h: 0.36, lean: 0, root: 0, sink: 0.04, upNormals: 0.3, at: 0.7, full: 0.8, leaf: { a: '#6a5c30', b: '#b8a462', c: '#9a7a46', mute: 0, autumn: { a: '#5a4428', b: '#9a7a4a', c: '#7a5a36' } } },
      { type: 'cross', on: 'ear', t: 1, along: true, n: 2, cells: ['cornBits'], sub: [0.5, 0, 1, 0.5], w: 0.07, h: 0.07, lean: 0, root: 0, sink: 0.1, upNormals: 0.3, leaf: { a: '#8a6a2a', b: '#d8bc68', c: '#a07c3a', mute: 0, autumn: { a: '#5a3e22', b: '#8a6a3a', c: '#6a4a2a' } } },
    ],
    harvest: { leaf: { a: '#86704a', b: '#d0ba86', c: '#c0a670', mute: 0 }, wood: { bark: 'fibre', a: '#8a7650', b: '#d0bc8a' },          // (the ears picked: the stalk, its leaves and its dry tassel left)
      axes: [{ tag: 'stalk', len: 2.05, r0: 0.028, r1: 0.012, flare: 1.5, roots: 0, segs: 6, sides: 6, plain: true, strength: 0.35, wander: 0.025, lean: [0.02, 0.08], youngLen: 0.25 }],          // (the ears picked by hand in the field: the dry stalks left standing, their leaves hanging, till they are cut for fodder)
      foliage: [{ type: 'leaves', on: 'stalk', n: 14, t: [0.04, 0.86], arrange: 'alternate', cells: ['strap'], size: [1.0, 1.2], sizeRamp: [0.8, 0.85], aspect: 0.13, el: [-0.1, 0.3], arch: [1.2, 1.8], droop: 0.4 },
        { type: 'cross', on: 'stalk', t: 1, along: true, n: 2, cells: ['cornBits'], sub: [0, 0, 0.5, 1], w: 0.2, h: 0.36, lean: 0, root: 0, sink: 0.04, upNormals: 0.3, leaf: { a: '#5a4428', b: '#9a7a4a', c: '#7a5a36', mute: 0 } }] } },
  // PUMPKIN: long vines running over the ground, big rough five-lobed leaves held up on their own stalks, golden trumpet
  // flowers, and the fruit set behind them, swelling green on the ground and ripening orange as the season goes (bloom
  // 1.3 to 1.95, as every fruit). Autumn: the leaves yellow and die back. Harvest: the vines dead, the pumpkins left lying.
  { id: 'pumpkin', label: 'Pumpkin', family: 'Crops', height: 0.8, seedling: 0.12, vary: 0.15, quality: { potato: 400, normal: 1000, gaming: 2000 },
    wood: { ...CROP_WOOD, a: '#4a6c2c', b: '#92aa62', autumn: { a: '#6a6040', b: '#a89a6a' } },
    leaf: { a: '#36622a', b: '#76a646', c: '#3d5a22', autumn: { turn: 0.7, a: '#6a6a34', b: '#b4a860', drop: [0.55, 1] } },
    light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.4, flutter: 0.8 },
    crop: { along: 1.6, apart: 2.4, field: 60 },
    axes: [
      { tag: 'crown', len: 0.01, r0: 0.012, r1: 0.01, segs: 1, tube: false, strength: 0.5, wander: 0 },
      { tag: 'vine', n: [3, 4], ring: 0.04, arrange: 'opposite', el: [-0.02, 0.02], len: [1.5, 2.1], r0: 0.011, r1: 0.006, segs: 6, sides: 4, strength: 0.05, pull: 'down', wander: 0.16, level: 1, keep: true, at: 0.05, full: 0.7, ground: true },
      { tag: 'branch', on: 'vine', n: [1, 2], place: 'random', t: [0.25, 0.6], el: [-0.02, 0.02], len: [0.7, 1.1], lenOf: false, r0: 0.007, r1: 0.005, segs: 4, sides: 3, strength: 0.05, pull: 'down', wander: 0.25, level: 2, keep: true, at: 0.35, full: 0.8, ground: true },
      { tag: 'fstalk', on: 'vine', n: 1, t: [0.4, 0.62], el: [-0.1, 0.05], pull: 'down', len: 0.28, lenOf: false, r0: 0.012, r1: 0.009, segs: 1, sides: 5, plain: true, strength: 0, wander: 0.05, level: 2, keep: true, at: 0.6, ground: true },
      { tag: 'fl', on: 'vine', n: [1, 2], place: 'random', t: [0.6, 0.95], el: [0.9, 1.2], len: 0.14, lenOf: false, r0: 0.004, r1: 0.003, segs: 2, sides: 3, plain: true, strength: 0.3, wander: 0.05, level: 2, keep: true, at: 0.6 },
    ],
    foliage: [
      { type: 'leaves', on: 'vine', n: 18, t: [0.03, 0.97], cells: ['pumpkinLeaf'], size: [0.72, 0.9], sizeRamp: [1, 0.7], aspect: 0.5, el: [0.0, 0.25], rise: 3, arch: [1.1, 1.5], droop: 0 },          // (each leaf one bent card, its long stalk painted on the lower part: up off the vine and over, the blade facing the sky)
      { type: 'leaves', on: 'branch', n: 7, t: [0.05, 0.97], cells: ['pumpkinLeaf'], size: [0.7, 0.9], sizeRamp: [1, 0.7], aspect: 0.5, el: [0.0, 0.25], rise: 3, arch: [1.1, 1.5], droop: 0 },
      { type: 'leaves', on: 'crown', n: 3, t: [0, 1], cells: ['pumpkinLeaf'], size: [0.5, 0.6], aspect: 0.5, el: [1.3, 1.5], arch: [1.4, 1.8], droop: 0 },
      { type: 'domes', on: 'fstalk', hang: true, t: 1, size: [0.2, 0.25], squash: [0.72, 0.86], sink: 0.02, ribs: 10, ribDepth: 0.09, bark: 'flesh', sides: [6, 12], wavy: 0.02, youngSize: 0.6, openAt: 0, openFull: 0.01, swell: [0.95, 1.6, 0.2],
        top: [[1, 0], [0.9, 0.42], [0.55, 0.78], [0.12, 0.8], [0, 0.74]], under: [[1, 0], [0.78, -0.5], [0, -0.74]],
        leaf: { a: '#36541e', b: '#7a9a48', mute: 0 }, ripe: { a: '#b05008', b: '#f2902a' } },
    ],
    flowers: { flower: 'squash', on: ['fl'], share: 1, from: 0.6 },
    harvest: { leaf: { ...STRAW, a: '#5a4e30', b: '#9a8858' }, wood: { bark: 'fibre', a: '#5e5236', b: '#9a8a62' }, flowers: null, foliage: [] } },          // (the pumpkins carted off: the dead vines left; late autumn before the harvest keeps them lying orange on the dead vines)
  // CABBAGE: a rosette of broad, wavy, blue-green outer leaves with pale ribs, cupped round a tight pale head. Harvest: the
  // head cut, the outer leaves left yellowing on the ground.
  { id: 'cabbage', label: 'Cabbage', family: 'Crops', height: 0.26, seedling: 0.15, vary: 0.12, quality: { potato: 80, normal: 140, gaming: 346 },
    wood: CROP_WOOD, leaf: { a: '#325840', b: '#729c7a', c: '#c8d8b0', autumn: { turn: 1, a: '#5a6a3a', b: '#a8a868' } },
    light: { mix: 0.5, dark: 0.5 }, wind: { sway: 0.2, flutter: 0.4 },
    crop: { along: 0.5, apart: 0.65, field: 200 },
    axes: [{ tag: 'crown', len: 0.05, r0: 0.02, r1: 0.016, segs: 1, tube: false, strength: 0.5, wander: 0 }],
    foliage: [
      { type: 'leaves', on: 'crown', n: 11, t: [0, 1], cells: ['cabbageLeaf'], size: [0.26, 0.34], sizeRamp: [1.1, 0.85], aspect: 0.95, el: [0.5, 0.85], droop: [0.12, 0.22] },          // (a bowl: the outer leaves up and out at 30-50 degrees)
      { type: 'leaves', on: 'crown', n: 5, t: [0.6, 1], cells: ['cabbageLeaf'], size: [0.17, 0.21], aspect: 0.95, el: [0.9, 1.15], droop: 0.1, arch: [0.8, 1.2], at: 0.45, full: 0.85 },          // (wrapper leaves, cupped low round the head, not standing up like petals)
      { type: 'domes', n: 1, ring: 0, size: [0.14, 0.16], squash: [0.82, 0.9], sink: -0.15, sides: [9, 18], wavy: 0.07, youngSize: 0.15, openAt: 0, openFull: 0.01, at: 0.4, swell: [0.3, 1.5, 0.6],          // (the head fills out through the summer)
        top: [[1, 0], [0.92, 0.45], [0.6, 0.86], [0, 1]], under: [[1, 0], [0.75, -0.35], [0, -0.5]], bark: 'smooth', leaf: { a: '#8aa874', b: '#c6d8a0', mute: 0 } },
    ],
    harvest: { leaf: { a: '#5e6c3a', b: '#b0ae6a', c: '#c8c48a' }, foliage: [
      { type: 'leaves', on: 'crown', n: 9, t: [0, 1], cells: ['cabbageLeaf'], size: [0.26, 0.34], aspect: 0.95, el: [-0.05, 0.2], droop: [0.3, 0.45] }] } },
  // TOMATO (staked, as in the 1880s): a sprawling stem tied with twine to a wooden stake, side shoots, cut leaves, bunches
  // of small yellow star flowers and trusses of round fruit ripening green to red (with green calyxes). Frost: the plant
  // dead and brown on its stake. Harvest: the stake and the dead vine.
  { id: 'tomato', label: 'Tomato (staked)', family: 'Crops', height: 1.4, seedling: 0.12, vary: 0.12, quality: { potato: 160, normal: 380, gaming: 900 }, map: { triangles: 150 },
    wood: { ...CROP_WOOD, a: '#4a6a2a', b: '#8aa458', autumn: { a: '#4a4030', b: '#7a6a4a' } },
    leaf: { a: '#284c1e', b: '#5a8636', c: '#3d5a22', autumn: { turn: 0.6, a: '#4a4228', b: '#867a4c', drop: [0.7, 1] } },
    light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.5, flutter: 0.8 },
    crop: { along: 0.6, apart: 1.1, field: 80 },
    axes: [
      { tag: 'stake', n: 1, ring: [0.07, 0.07], len: 1.5, r0: 0.016, r1: 0.014, segs: 1, sides: 4, strength: 1, wander: 0, lean: [0, 0.02], youngLen: 1, at: 0, full: 0.01, wood: { bark: 'oak', a: '#4a3c2c', b: '#8a7860' } },
      { tag: 'twine', on: 'stake', n: 3, even: true, t: [0.3, 0.85], el: [-0.05, 0.05], toMiddle: true, len: 0.042, lenOf: false, r0: 0.005, r1: 0.005, segs: 1, sides: 3, plain: true, strength: 0, wander: 0, level: 1, keep: true, at: 0.4, wood: { bark: 'fibre', a: '#9a8a68', b: '#d8ccaa' } },
      { tag: 'stem', len: 1.3, r0: 0.009, r1: 0.005, segs: 5, sides: 5, strength: 0.5, wander: 0.06, lean: [0, 0.05], youngLen: 0.35 },
      { tag: 'side', on: 'stem', n: [6, 8], t: [0.1, 0.9], spread: 0.7, lift: 0.15, len: [0.3, 0.5], lenOf: false, rOf: 0.6, r1: 0.003, segs: 3, sides: 4, strength: 0.05, wander: 0.18, sag: [0.1, 0.25], level: 2, keep: true },
    ],
    foliage: [
      { type: 'leaves', on: 'stem', n: 12, t: [0.05, 0.98], cells: ['tomatoLeaf'], size: [0.5, 0.62], sizeRamp: [1, 0.7], aspect: 0.8, el: [0.2, 0.6], droop: [0.3, 0.5] },
      { type: 'leaves', on: 'side', n: 5, t: [0.15, 1], cells: ['tomatoLeaf'], size: [0.42, 0.52], aspect: 0.8, el: [0.2, 0.6], droop: [0.3, 0.5] },
    ],
    flowers: { flower: 'tomato', on: ['side'], share: 0.5, as: 'cloud', along: 2, gap: 0.3, count: 2, puff: 0.02, card: 0.03, from: 0.5,
      fruit: { a: '#b02414', b: '#f04a2c', c: '#3e6a22', mid: { a: '#d07a20', b: '#f6b040' }, card: 0.14, count: 1, cell: 'tomatoTruss' } },
    harvest: { flowers: null, leaf: { a: '#3e3624', b: '#76684a', c: '#4a4028' }, wood: { bark: 'fibre', a: '#4a4030', b: '#7a6a4a' } } },
  // CARROT: a crown of fine feathery leaves on long stalks, the orange shoulder of the root just showing at the soil, in
  // close rows. Harvest: the roots pulled, nothing but the trodden tops left.
  { id: 'carrot', label: 'Carrot', family: 'Crops', height: 0.28, seedling: 0.2, vary: 0.15, seedLeafW: 0.2, seedLeaf: 1.3, quality: { potato: 46, normal: 90, gaming: 220 },
    wood: CROP_WOOD, leaf: { a: '#33602a', b: '#72a040', c: '#3d5a22', autumn: { turn: 0.55, a: '#6a6a30', b: '#a8a058' } },
    light: { mix: 0.6, dark: 0.5 }, wind: { sway: 0.8, flutter: 0.9 },
    crop: { along: 0.14, apart: 0.42, field: 600 },
    axes: [{ tag: 'crown', len: 0.01, r0: 0.008, r1: 0.006, segs: 1, tube: false, strength: 0.5, wander: 0 }],
    foliage: [
      { type: 'leaves', on: 'crown', n: 12, t: [0, 1], cells: ['carrotLeaf'], size: [0.24, 0.31], aspect: 0.55, el: [0.8, 1.3], droop: [0.15, 0.3], arch: [0.5, 0.9] },
      { type: 'domes', n: 1, ring: 0, size: [0.013, 0.016], squash: [1.4, 1.8], sink: 0.6, bark: 'flesh', sides: [5, 9], wavy: 0.08, youngSize: 0.3, openAt: 0, openFull: 0.01, at: 0.4,
        top: [[1, 0], [0.9, 0.5], [0.55, 0.85], [0, 0.95]], leaf: { a: '#b85a10', b: '#e8862a', mute: 0 } },
    ],
    harvest: { leaf: { a: '#4a5226', b: '#8a8a48', c: '#4a4a28' }, foliage: [
      { type: 'leaves', on: 'crown', n: 6, t: [0, 1], cells: ['carrotLeaf'], size: [0.26, 0.34], aspect: 0.6, el: [0.25, 0.5], droop: 0.6 }] } },
  // COTTON: a bushy plant about a metre tall, maple-like leaves, cream cup flowers that turn pink as they fade, then green
  // bolls that split open white (bloom 1.3 to 1.95). Autumn: the leaves redden and fall, a white field of open bolls on
  // bare brown stalks. Harvest: the bolls picked, the bare stalks left.
  { id: 'cotton', label: 'Cotton', family: 'Crops', height: 1.05, seedling: 0.12, vary: 0.12, quality: { potato: 200, normal: 460, gaming: 1100 }, map: { triangles: 150 },
    wood: { bark: 'fibre', a: '#4a5430', b: '#8a8a58', autumn: { a: '#4a3a2a', b: '#7a6248' } },
    leaf: { a: '#3a6630', b: '#7caa50', c: '#3d5a22', autumn: { turn: 0.6, a: '#5a3422', b: '#8e6036', drop: [0.55, 0.95] } },
    light: { mix: 0.5, dark: 0.55 }, wind: { sway: 0.4, flutter: 0.8 },
    crop: { along: 0.3, apart: 0.9, field: 300 },
    axes: [
      { tag: 'stem', len: 0.72, r0: 0.011, r1: 0.004, flare: 1.2, segs: 5, sides: 5, strength: 0.4, wander: 0.06, lean: [0, 0.05], youngLen: 0.3 },
      { tag: 'branch', on: 'stem', n: [10, 12], t: [0.04, 0.92], el: [0.4, 0.8], len: [0.26, 0.38], lenOf: false, lenRamp: [1.05, 0.5], rOf: 0.55, r1: 0.002, segs: 3, sides: 4, strength: 0.1, wander: 0.18, sag: [0.05, 0.15], level: 2, keep: true, at: 0.12, full: 0.55 },          // (branches early, so a young cotton is a small bush, not a bare stalk)
    ],
    foliage: [
      { type: 'leaves', on: 'stem', n: 12, t: [0.1, 1], cells: ['cottonLeaf'], size: [0.16, 0.2], sizeRamp: [1, 0.7], aspect: 1, el: [0.2, 0.6], droop: [0.2, 0.35] },
      { type: 'leaves', on: 'branch', n: 8, t: [0.05, 1], cells: ['cottonLeaf'], size: [0.14, 0.18], aspect: 1, el: [0.2, 0.6], droop: [0.2, 0.35] },
    ],
    flowers: { flower: 'cotton', on: ['branch'], share: 0.8, as: 'cloud', along: 2, gap: 0.3, count: 1, puff: 0.03, card: 0.045, from: 0.5,
      fruit: { a: '#d6d2c4', b: '#fbfaf4', c: '#5a3a1e', card: 0.09, count: 2, cell: 'cottonBoll' } },
    harvest: { flowers: null, foliage: [], leaf: { a: '#4a3a2a', b: '#7a6248', c: '#3d3020' }, wood: { bark: 'fibre', a: '#4a3a2a', b: '#7a6248' } } },
);
// (after the pumpkin harvest: the dead main vines and the pumpkins on them, the side runners and flower stalks gone to nothing)
{ const p = RECIPES.find((r) => r.id === 'pumpkin'); p.harvest.axes = p.axes.filter((A) => A.tag !== 'branch' && A.tag !== 'fl'); }
// THE VINES (FLORA VINES): climbing ivy, wisteria (and white), grapevine, jungle liana, morning glory; each grows on what it
// is handed (lib/support.js), here as it grows with nothing to climb (lib/vines.js)
RECIPES.push(...vineRecipes({ ivyParts }));
// (There are no separate low-poly plants: the cheapest form of every plant is its Map tier, quality: 'map', in grow.js.)
// Leaf colours measured against the reference photographs (kept outside the repository; reference/flora/MEASURES.md):
// each plant drawn alone, the middle colour of its leaves compared by number with the middle colour of the real plant's
// in its photograph, and the recipe's two leaf colours scaled until they agree. Written by the measuring rig.
// MEASURED-BEGIN
const MEASURED = {
  "beech": {"a": "#8aa551", "b": "#d5d973"},
  "birch": {"a": "#5c7140", "b": "#c8d781"},
  "bracken": {"a": "#36442a", "b": "#6f7a55"},
  "cycad": {"a": "#4a764d", "b": "#cbe178"},
  "grassWall": {"a": "#395d2c", "b": "#9bc151"},
  "groundFern": {"a": "#2d6a1e", "b": "#72b838"},
  "hazel": {"a": "#496f34", "b": "#a1e167"},
  "juniper": {"a": "#6f9a57", "b": "#c2c778"},
  "oak": {"a": "#53724a", "b": "#afdf8a"},
  "palm": {"a": "#1e3224", "b": "#56613d"},
  "ponderosa": {"a": "#526b5b", "b": "#ccd888"},
  "poplar": {"a": "#58634a", "b": "#b2bc83"},
  "sagebrush": {"a": "#515740", "b": "#aea980"},
  "scotsPine": {"a": "#3d534a", "b": "#a6a87b"},
  "spruce": {"a": "#44552f", "b": "#7d8448"},
  "treeFern": {"a": "#285534", "b": "#789e5d"},
  "tuftDry": {"a": "#6b663c", "b": "#b5a77b"},
  "tuftTall": {"a": "#213f1c", "b": "#4b662e"},
  "weedBroad": {"a": "#345021", "b": "#748b3c"}
};
// MEASURED-END
for (const r of RECIPES) if (MEASURED[r.id]) r.leaf = { ...r.leaf, ...MEASURED[r.id], mute: 0 };          // (a measured colour is used as measured)
// The pines and the spruce darker than their photographs (FLORA NEW 1): the game's maker found them too light and pale
// beside Mathwood's pine, and asked for them as dark as it; so their needles are set by eye against Mathwood's pine
// (rigs/flora-new1, the pair pictures), deeper and greener than measured. The measured colours above are kept as the
// measuring rig wrote them.
const DARKER = {
  spruce: { a: '#132a16', b: '#41702e' },
  scotsPine: { a: '#1e3426', b: '#6a8460' },          // (FLORA CONIFERS)          // (FLORA CONIFERS: blue-green, as the game's maker's list has it, beside the ponderosa's yellower green)
  ponderosa: { a: '#182a1a', b: '#5e7440' },
};
for (const r of RECIPES) if (DARKER[r.id]) r.leaf = { ...r.leaf, ...DARKER[r.id], mute: 0 };
// The coconut palm greener and yellower than its old measure (FLORA PALMS): that photograph was a dark palm under a grey sky;
// held now against green, healthy coconut palms in sun (reference/flora/palm/), as the game's maker asked for green ones.
const GREENER = { palm: { a: '#2e5024', b: '#819f4d' } };          // (then darker again, half way back: the game's maker found it a glowing lime, then asked for half that change, 2026-12-13)
for (const r of RECIPES) if (GREENER[r.id]) r.leaf = { ...r.leaf, ...GREENER[r.id], mute: 0 };
// THE POTATO FORMS SEEN UP CLOSE (FLORA NEAR): on a phone the Potato form is what is drawn near the viewer and what every far
// picture shows, so it has to read as the same tree as the Normal form from every side. A sweep of every tree and tall
// plant from eight sides (rigs/flora-near) ranked these as the furthest from their Normal form; each gets its own changes
// at Potato only (`tierForms`, grow.js), so its Normal, Gaming and Map forms stay exactly as they were.
//   spruce, fir: the sprays thinned a whole ring at a time, the lowest ring always kept (an even cone and an even skirt,
//     one top, not a few sprays here and there round a bare core); each spray two triangles from its foot, so twice as
//     many rings fit in the same triangles, a little wider
//   Scots pine, bristlecone: the limbs (the bristlecone's dead white spire and snags too) drawn at Potato, so the crown
//     keeps its spread and the needle tufts stay at the limb ends instead of being drawn in to the trunk; more tufts kept
//   birch, hazel, mangrove, bamboo, lantern tree: more of the leaf cards kept, each a little bigger, so the crown stays
//     as full and as wide as the Normal form's (the lantern tree's lanterns a side fewer to pay for its dark leaves)
// Each stays within its old Potato triangles except the birch (about +50), the bamboo (about +60) and the hazel at some
// seeds (a few): rigs/flora-near and the report FLORA_NEAR.md say what that costs on a phone.
const NEAR = {
  spruce: { foliage: [{ whorls: true, tent: true, wide: 1.3 }], floor: { sprays: 0.58 } },
  fir: { foliage: [{ whorls: true, tent: true, wide: 1.2 }], floor: { sprays: 0.6 } },
  scotsPine: { axes: [null, null, { keep: true }], floor: { shoots: [0.14, 0.45, 2.0] } },
  bristlecone: { axes: [null, { keep: true }, { keep: true }], floor: { shoots: [0.14, 0.45, 2.0] }, quality: { potato: 610, normal: 2400, gaming: 5600 } },          // (610: its kept limbs cost a young tree a few more triangles than the 600 it had, and no age may cost more than the grown tree)
  birch: { foliage: [{ onWood: true }], floor: { cards: 0.05, grow: [0.7, 4.0] } },          // (FLORA NEAR 2: its clumps only on wood drawn or touching a clump that is, onWood; fewer, bigger cards, so the crown stays as full)
  hazel: { floor: { cards: 0.055, grow: [0.5, 2.8] } },
  mangrove: { floor: { cards: 0.08, grow: [0.45, 2.6] } },
  bamboo: { floor: { cards: 0.12, grow: [0.45, 2.6] } },
  lanternTree: { foliage: [null, { sides: [4, 9] }], floor: { cards: 0.45, grow: [0.45, 2.4] } },
  // FLORA NEAR 2: the next six the game's maker chose to have fixed the same way (rigs/flora-near2, FLORA_NEAR2.md)
  //   redbud: its blossom kept as a cloud of more, smaller cards (floor.bloom, grow.js), not a few big crossed ones that
  //     made the crown half as wide again as the tree and spiky with the pictures' twigs
  //   Japanese maples, lilacs, rhododendron, cottonwood: more of the leaf cards kept, each a little bigger, so the crown
  //     is as full as the Normal form's, not stems and loose clumps with the sky between
  //   pinyon: more of its needle shoots kept, each a little bigger, a rounded bushy crown as its Normal form
  //   birch, baobab (the birch's loose clumps the game's maker saw; the baobab's found by the sweep for them): its clumps
  //     only on the wood drawn or touching a clump that is (onWood, grow.js), none left floating; the birch's cards fewer and
  //     bigger, the baobab's more, so each crown stays as full
  // Each stays within its old Potato triangles except the lilacs (up to about +170 at some seeds), the rhododendron (a few
  // dozen) and the cottonwood (about +120, it has no fixed number): FLORA_NEAR2.md says what that costs on a phone.
  redbud: { floor: { bloom: 3.0 } },
  japaneseMaple: { foliage: [{ onWood: true }], floor: { cards: 0.1, grow: [0.6, 3.6] } },          // (FLORA NEAR 3: its clumps only on wood drawn or touching a clump that is, as the birch's; bigger cards, so the crown is as full)
  japaneseMapleGreen: { foliage: [{ onWood: true }], floor: { cards: 0.11, grow: [0.75, 4.6] } },          // (FLORA NEAR 3: its clumps only on wood drawn or touching a clump that is, as the birch's; bigger cards, so the crown is as full)
  pinyon: { floor: { shoots: [0.1, 0.45, 2.0] } },
  lilac: { floor: { cards: 0.095, grow: [0.5, 2.6] } },          // (0.095: at 0.1 a young lilac cost two triangles more than the grown one)
  lilacWhite: { floor: { cards: 0.095, grow: [0.5, 2.6] } },
  rhododendron: { floor: { cards: 0.1, grow: [0.5, 2.6] } },
  cottonwood: { floor: { cards: 0.1, grow: [0.5, 2.6] } },
  // (FLORA NEAR 3: the baobab's small branches off its limbs, b2, drawn at Potato too (three-sided), so its leaf clumps sit
  // out on them as on its Normal form, as full and as wide, every clump on drawn wood; its limbs four-sided to pay for it, so it still costs no more than the oak: 610 to 670 triangles, not 460)
  baobab: { foliage: [{ onWood: true }], axes: [null, null, { sides: 4 }, { keep: true, sides: 3 }], floor: { cards: 0.12, grow: [0.5, 3.2] } },
  // FLORA NEAR 3: the weeping willow's twigs off its limbs (`sub` on `limb`) left out at Potato. There a twig kept only the
  // strand at its tip, so a twig reaching out past the curtain drew a hair-thin bare line with one strand hanging off its
  // end, apart from the tree (and in its far picture, where the line is lost, a pale streak in the air). Its strands now
  // hang from the limbs alone, as most of them did already, the triangles the same.
  willow: { axes: [null, null, null, { n: 0 }] },
};
for (const r of RECIPES) if (NEAR[r.id]) r.tierForms = { ...(r.tierForms || {}), potato: NEAR[r.id] };
export const RECIPE = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
// AUTUMN (FLORA CONIFERS): a plant in its autumn, `season` 0 (summer) .. 1 (late autumn): its leaves turned toward its autumn
// colours (`leaf.autumn.a`, `.b`), and, for a plant whose `leaf.autumn.drop` is [from, to], its leaves or needles falling
// over that span of the season (growPlant's `leafDrop`: the larch, the one conifer here that loses its needles; bare by 1).
// Plants with no autumn colours come back as they are. `autumn.mix: [[a, b, share], ...]`: colours mixed on one tree, each
// leaf mass turning to one of them (a sugar maple's red, orange and yellow together: FLORA BROADLEAF 1), the plant's own
// a and b standing for all of them where one colour is wanted (its far stand-in, a game's tint). `autumn.c`: the third
// colour turns too (a wheat's ears and a rice's grains ripening to gold: FLORA CROPS).
export function inAutumn(recipe, season) {
  const au = recipe.leaf && recipe.leaf.autumn; if (!au || !(season > 0)) return recipe;
  const hex = (c) => (Array.isArray(c) ? c : [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16))), mix = (a, b, t) => { const p = hex(a), q = hex(b); return p.map((v, i) => Math.round(v + (q[i] - v) * t)); };
  const t = Math.min(1, season / (au.turn ?? 1)), drop = au.drop ? Math.max(0, Math.min(1, (t - au.drop[0]) / (au.drop[1] - au.drop[0]))) : 0;
  const wa = recipe.wood && recipe.wood.autumn;          // (wood.autumn: wood that turns with the leaves, a tumbleweed's stems drying to straw: FLORA PALMS)
  const fr = recipe.flowers && !Array.isArray(recipe.flowers) && recipe.flowers.fruit, gone = fr && fr.fall != null && t >= fr.fall;          // (`fruit.fall`: the berries eaten or fallen by then in the autumn, a blueberry's: FLORA SHRUBS)
  const own = (recipe.foliage || []).some((f) => f.leaf && f.leaf.autumn);          // (a part with its own colours and its own autumn: a pumpkin's fruit green to orange, FLORA CROPS)
  return { ...recipe, ...(gone ? { flowers: { ...recipe.flowers, fruit: undefined } } : {}), ...(own ? { foliage: recipe.foliage.map((f) => (f.leaf && f.leaf.autumn ? { ...f, leaf: { ...f.leaf, a: mix(f.leaf.a, f.leaf.autumn.a, t), b: mix(f.leaf.b, f.leaf.autumn.b, t), ...(f.leaf.autumn.c ? { c: mix(f.leaf.c || f.leaf.b, f.leaf.autumn.c, t) } : {}) } } : f)) } : {}), wood: wa ? { ...recipe.wood, a: mix(recipe.wood.a, wa.a, t), b: mix(recipe.wood.b, wa.b, t) } : recipe.wood, leaf: { ...recipe.leaf, a: mix(recipe.leaf.a, au.a, t), b: mix(recipe.leaf.b, au.b, t), ...(au.c ? { c: mix(recipe.leaf.c || recipe.leaf.b, au.c, t) } : {}), ...(au.mix ? { mixes: au.mix.map(([a, b, w]) => [mix(recipe.leaf.a, a, t), mix(recipe.leaf.b, b, t), w ?? 1]) } : {}) }, leafDrop: au.drop ? Math.max(0, Math.min(1, (Math.min(1, season) - au.drop[0]) / (au.drop[1] - au.drop[0]))) : 0 };          // (`turn`: the season by which its colours have fully turned, 1 if not given; the fall goes by the season itself)
}
// HARVEST (FLORA CROPS): a crop after its harvest, its `harvest` a part recipe laid over its own (wheat and rice cut to
// stubble, corn's ears picked and its stalks left standing, pumpkins cut from the dead vines and left on bare ground). A
// plant with no harvest comes back as it is. A game shows a reaped field by growing its plants harvested.
export function harvested(recipe) { return recipe.harvest ? { ...recipe, ...recipe.harvest, harvest: null } : recipe; }
export const FAMILIES = [...new Set(RECIPES.map((r) => r.family))];
