// MOSS AND LICHEN ON BARK (FLORA BARK 2): worked out per pixel by the plant shader, as Mathwood's weathering shader puts
// moss on its buildings (mathwood-valley/labs/materials/weather.js: its "moss likes it here" scores for facing up, low
// near the damp ground, the shady side and the tucked-in places, broken into patches by noise, then a soft level that the
// amount slides; the idea and the maths copied here, the file not imported). On a trunk:
//   LOW   near the foot and on the roots (the damp ground), higher up the trunk the damper the place;
//   UP    on the upper side of a leaning trunk or limb, where rain and litter lie;
//   SHADE on the tree's own shady side (each tree's own: its far picture is drawn from the same side);
//   FIRST IN THE FURROWS: the moss fills the bark's low places first (the height in the bark sheet, FLORA BARK) and,
//         the more there is, climbs over the ridges until it covers them; its own cushions stand up in small lumps.
// LICHEN is the other way round: crusty islands, pale grey-green, grey and now and then yellow-orange, with a raised rim,
// on the lit and open parts (the ridges, the sunny side, limbs and twigs as well as the trunk), more on old trees.
//
// HOW MUCH: a kind says how mossy and how lichened it usually is (MOSSY below, or a recipe's own `moss: { moss, lichen }`),
// 0 none (a desert plant, a flower stalk) to 1 all over; and one DAMP number for a whole forest: 0 dry (no moss at all),
// 1 as the kind usually is, 2 a damp wood, 3 a rainforest. Damp raises a kind's moss as 1 - (1 - moss)^damp, so a kind
// with none never gets any and a mossy one is covered first. The Flora Lab's Light window has sliders for both and a
// switch; a game: new Flora({ damp, moss, lichen }) or flora.setMoss({ damp, moss, lichen, on }).

// [moss, lichen] by recipe id; a kind not listed takes its bark's line in BY_BARK, else none. Desert plants take none.
export const MOSSY = {
  oak: [0.32, 0.32], liveOak: [0.55, 0.4], beech: [0.3, 0.32], hazel: [0.35, 0.35], willow: [0.34, 0.2], cottonwood: [0.2, 0.22],
  poplar: [0.16, 0.22], sequoia: [0.15, 0.18], sugarMaple: [0.28, 0.3], japaneseMaple: [0.1, 0.12], japaneseMapleGreen: [0.1, 0.12],
  roundCrown: [0.25, 0.25], olive: [0.05, 0.35], baobab: [0, 0.12], umbrellaAcacia: [0, 0.12], eucalyptus: [0.04, 0.05],
  banyan: [0.3, 0.2], mangrove: [0.2, 0.1], birch: [0.08, 0.16], aspen: [0.07, 0.16], cherry: [0.14, 0.25], apple: [0.22, 0.42],
  magnolia: [0.1, 0.2], dogwood: [0.14, 0.2], dogwoodPink: [0.14, 0.2], redbud: [0.1, 0.18], jacaranda: [0.05, 0.1],
  spruce: [0.28, 0.4], fir: [0.28, 0.4], scotsPine: [0.14, 0.3], ponderosa: [0.05, 0.2], cedar: [0.3, 0.2], larch: [0.2, 0.3],
  pinyon: [0, 0.15], juniper: [0.02, 0.2], cypress: [0.15, 0.1], bristlecone: [0, 0.1], monkeyPuzzle: [0.15, 0.15], yew: [0.3, 0.2],
  treeFern: [0.45, 0.1], cycad: [0.22, 0.14], palm: [0.08, 0.06], fanPalm: [0.04, 0.05],
  elderberry: [0.16, 0.2], rhododendron: [0.2, 0.2], holly: [0.1, 0.1], lilac: [0.1, 0.15], lilacWhite: [0.1, 0.15],
  wildRose: [0.05, 0.05], liana: [0.3, 0.05], wisteria: [0.08, 0.1], wisteriaWhite: [0.08, 0.1], grapevine: [0.05, 0.1],
};
const NONE = [0, 0];
// the family that never has any, whatever its bark
const DRY_FAMILIES = new Set(['Desert']);
// how high, in metres above its foot, the moss reaches on its own at a damp of 1, and how much higher a rainforest takes it
export const MOSS_LOW = { reach: 0.55, damp: 0.9 };
// The colours, sRGB: moss in its light and dark (W1's moss green, a little deeper), yellow-green patches; lichen pale
// grey-green, grey, a little yellow-orange (Xanthoria), and the green film of algae round the moss
export const MOSS_COLOURS = { moss: '#66822e', mossDark: '#2a3a17', mossYellow: '#97a744', lichen: '#a8b090', lichenGrey: '#a6a89c', lichenOrange: '#a88448', film: '#4e5a3a' };

// a kind's usual [moss, lichen]
export function kindMoss(recipe) {
  if (!recipe) return NONE;
  if (recipe.moss) return [recipe.moss.moss ?? 0, recipe.moss.lichen ?? 0];
  if (DRY_FAMILIES.has(recipe.family)) return NONE;
  return MOSSY[recipe.id] || NONE;
}
// what a copy of this kind gets in a forest of this damp, with the overall sliders (moss, lichen: 1 as set) and age
// (growth 0..1: a young tree has less, the lichen most of all) -> [moss amount, lichen amount, moss reach in metres]
export function mossAmounts(recipe, { damp = 1, moss = 1, lichen = 1, on = true } = {}, growth = 1) {
  const [m, l] = kindMoss(recipe);
  if (!on || (!m && !l)) return [0, 0, 0];
  const d = Math.max(0, damp), age = Math.max(0, Math.min(1, growth)), old = 0.35 + 0.65 * smooth01((age - 0.2) / 0.7);
  const A = m > 0 && d > 0 ? Math.min(1, (1 - Math.pow(1 - Math.min(m, 0.999), d)) * Math.max(0, moss) * (0.6 + 0.4 * old)) : 0;
  const L = l > 0 ? Math.min(1, l * Math.max(0, lichen) * Math.min(1.3, 0.55 + 0.45 * d) * old) : 0;
  return [A, L, MOSS_LOW.reach * (0.5 + d * 0.5) + MOSS_LOW.damp * Math.max(0, d - 1)];
}
function smooth01(t) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
export const MOSS_START = { damp: 1, moss: 1, lichen: 1, on: true };

// THE SAME SUMS IN PLAIN JS, for the tests (and to read): where moss grows on one point of bark.
//   low: metres above the foot; up: the surface's facing upward (normal y); shade: -1 sunny side .. 1 shady side;
//   height: the bark's own height there (0 furrow floor, 1 ridge top); noise: the patch noise 0..1; cushion 0..1
export function mossAt({ low, up, shade, height, noise = 0.5, streak = 0.5, cushion = 0.5, thin = 1 }, [A, , reach]) {
  if (A <= 0) return 0;
  const sLow = 1 - smoothJs(0, reach, low - reach * (0.5 * (1 - height) + 0.6 * (streak - 0.5))), sUp = smoothJs(0.05, 0.8, up), sShade = shade * 0.5 + 0.5;
  let s = Math.min(1, 0.6 * sLow + 0.6 * sUp + 0.32 * sShade);
  s *= 0.55 + 0.45 * thin;          // (thin twigs: less)
  s *= smoothJs(-0.55, -0.05, up);          // (never on the underside)
  const lo = Math.max(0.8 - 0.85 * A, 0.4), sc = s + (noise - 0.5) * 0.85 + (streak - 0.5) * 0.5, cov = smoothJs(lo, lo + 0.45, sc);
  const mH = (1 - height) * 0.65 + cushion * 0.35;
  return Math.max(0, Math.min(1, (cov * (0.95 + 0.35 * Math.max(smoothJs(0.8, 0.97, sLow), smoothJs(1.0, 1.4, sc))) - (1 - mH)) * 3.0));
}
function smoothJs(a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

// THE SHADER'S LINES (spliced into the plant shader of lib/flora.js under FLORA_MOSS, at FLORA_BARK_DEPTH 1 and up).
// In: t (the bark texel: b height, a how open), q (the strip's coordinates), bqx, bqy (their screen slopes), thin, bN
// (the surface's facing), vH.x (height above the foot), vMossSide (-1 sunny .. 1 shady, the plant's own). Out: bMoss
// (x moss cover, y lichen cover, z lichen rim, w how much the bark's own relief is buried), bMossC, bLichC (colours).
const lin = (hex) => [1, 3, 5].map((i) => Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2).toFixed(4)).join(', ');
export const MOSS_GLSL = /* glsl */`
#ifdef FLORA_MOSS
uniform vec4 uMossK;          // this plant: moss amount, lichen amount, how high the moss reaches (metres), (spare)
varying float vMossSide;
// (value noise round a strip, n cells across it, repeating once round it so no seam: as floraPatch, for any n; FLORA BARK 4:
// on Normal and Gaming once round the whole stem, floraRowsW strips, so the moss is not the same on every copy round it)
float floraMossH(vec2 p) { p = vec2(mod(p.x, 4096.0), mod(p.y, 4096.0)); vec3 p3 = fract(vec3(p.xyx) * 0.1031); p3 += dot(p3, p3.yzx + 33.33); return fract((p3.x + p3.y) * p3.z); }          // (a hash without sin, steady for big cell numbers)
float floraMossN(vec2 c, float n) { vec2 p = c * n, i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  float nW = n * floraRowsW; vec2 i1 = i + 1.0, a0 = vec2(mod(i.x, nW), i.y), a1 = vec2(mod(i1.x, nW), i.y), b0 = vec2(mod(i.x, nW), i1.y), b1 = vec2(mod(i1.x, nW), i1.y);
  return mix(mix(floraMossH(a0), floraMossH(a1), f.x), mix(floraMossH(b0), floraMossH(b1), f.x), f.y); }
// (cells round a strip, n across it, repeating once round it: the distance to the nearest cell's middle and its own number;
// the moss's cushions and the lichen's crusts, each a little body of its own, the same size up the trunk and across it)
vec2 floraMossCell(vec2 c, float n) { vec2 p = c * n, ip = floor(p), fp = p - ip; float f1 = 9.0, id = 0.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(float(i), float(j)), cl = ip + g; cl.x = mod(cl.x, n * floraRowsW);
    float d = length(g + 0.1 + 0.8 * vec2(floraMossH(cl), floraMossH(cl + 17.3)) - fp);
    if (d < f1) { f1 = d; id = floraMossH(cl + 41.7); }
  }
  return vec2(f1, id); }
#endif
`;
// (the body: inside the bark's branch, after its depth has been worked out)
export const MOSS_BODY = /* glsl */`
#ifdef FLORA_MOSS
  if (uMossK.x + uMossK.y > 0.0) {
    // the noise in the bark's own coordinates (stuck to the bark, so it never swims or slides in the wind). A strip is
    // laid as wide round the stem as an eighth of it is long, all the way up (FLORA BARK 3, grow.js barkLay; until then a
    // trunk's bark was drawn about twice as tall as wide and this was x 14.4), so the cushions and crusts come out round
    vec2 mq = vec2(q.x, q.y * 8.0), mdx = bqx * vec2(1.0, 8.0), mdy = bqy * vec2(1.0, 8.0);
    float mfp = max(length(mdx), length(mdy));          // (a pixel's size in strips: finer noise than a pixel fades to its mean, so nothing shimmers far off)
    float mBig = 0.62 * floraMossN(mq + 0.13, 3.0) + 0.38 * floraMossN(mq + vec2(0.37, 5.3), 7.0);
    vec2 mq0 = mq; mq += (mBig - 0.5) * vec2(0.05, 0.07);          // (the finer noise bent by the coarse, so no grid shows; the cushions and crusts read unbent, so they keep their round shape)
    #if FLORA_BARK_DEPTH >= 2
      float kC = 1.0 - smoothstep(0.03, 0.09, mfp), kL = 1.0 - smoothstep(0.012, 0.045, mfp);
      float kF = 1.0 - smoothstep(0.004, 0.012, mfp);
      // close up: CUSHIONS, little round clumps about 7 mm across (cells), each a dome, dark in the gaps between, with
      // lighter shoot tips on top (a finer noise, a millimetre or so); the same size up the trunk as round it
      vec2 mCl = kL > 0.0 ? floraMossCell(mq0 + vec2(0.2, 7.7), 110.0) : vec2(0.5, 0.5);
      float mVar = floraMossN(mq0 + vec2(0.6, 0.2), 9.0), mDome = mix(0.45, 1.0 - smoothstep(0.05, 0.85 + 0.5 * mVar, mCl.x * (0.7 + 0.6 * mCl.y)), 0.7) * (0.75 + 0.5 * mCl.y), mN4 = kF > 0.0 ? floraMossN(mq + vec2(0.13, 0.71), 640.0) : 0.5;
      float mCush = mix(0.5, 0.4 * floraMossN(mq + vec2(0.71, 1.9), 26.0) + 0.6 * mDome, kL);
      float mTip = smoothstep(0.55, 0.95, 0.65 * mDome + 0.35 * mix(0.5, mN4, kF)) * kL;          // (the shoot tips catching the light on each cushion)
    #else
      // (the cheapest level, a phone's, and the far pictures': the moss's and the lichen's shapes and colours, without
      // the fine cushions and crust that only show close up)
      float kC = 0.0, kL = 0.0, kF = 0.0, mTip = 0.0, mDome = 0.5, mCush = 0.5 + 0.5 * (floraMossN(mq + vec2(0.71, 1.9), 26.0) - 0.5) * (1.0 - smoothstep(0.012, 0.045, mfp));
    #endif
    // moss: where it likes it (W1's scores: up, low, shade; the furrows below), broken into patches, then the level
    float mStreak = floraMossN(vec2(mq.x, mq.y * 0.12) + vec2(0.31, 0.47), 14.0);          // (streaks up the trunk where the rain runs down it: the moss's top edge ragged, not a level line)
    // (how high it reaches: higher up the furrows and the wet streaks, so its top edge is tongues running up the bark)
    float mUp = smoothstep(0.05, 0.8, bN.y), mLow = 1.0 - smoothstep(0.0, uMossK.z, vH.x - uMossK.z * (0.5 * (1.0 - t.b) + 0.6 * (mStreak - 0.5))), mShade = vMossSide * 0.5 + 0.5;
    float mS = clamp(0.6 * mLow + 0.6 * mUp + 0.32 * mShade, 0.0, 1.0) * (0.55 + 0.45 * thin) * smoothstep(-0.55, -0.05, bN.y);
    // (however damp, the driest places keep their bark: the threshold never falls below 0.4, so the lit side up the trunk
    // stays bare in big uneven patches; and where it is only middling, the moss keeps to the furrows)
    float mLo = max(0.8 - 0.85 * uMossK.x, 0.4), mSc = mS + (mBig - 0.5) * 0.85 + (mStreak - 0.5) * 0.5, mCov = smoothstep(mLo, mLo + 0.45, mSc) * step(0.001, uMossK.x);
    float mH = (1.0 - t.b) * 0.65 + mCush * 0.35;          // (first in the furrows, then over the ridges; its cushions first at a patch's edge)
    float mo = clamp((mCov * (0.95 + 0.35 * max(smoothstep(0.8, 0.97, mLow), smoothstep(1.0, 1.4, mSc))) - (1.0 - mH)) * 3.0, 0.0, 1.0);          // (the ridge tops only buried at the very foot and on the tops of limbs)
    vec3 mc = mix(vec3(${lin(MOSS_COLOURS.mossDark)}), vec3(${lin(MOSS_COLOURS.moss)}), smoothstep(0.25, 0.8, mCush));
    mc = mix(mc, vec3(${lin(MOSS_COLOURS.mossYellow)}) * 1.3, mTip * 0.7);
    mc = mix(mc, mc * vec3(${lin(MOSS_COLOURS.mossYellow)}) / vec3(${lin(MOSS_COLOURS.moss)}), smoothstep(0.55, 0.8, floraMossN(mq + vec2(0.9, 3.1), 4.0)) * 0.7);          // (yellower patches)
    mc = mix(mc * vec3(1.08, 0.85, 0.6), mc, smoothstep(0.0, 0.7, mCov));          // (thin at a patch's edge: browner)
    mc = mix(mc, mc * vec3(1.12, 0.96, 0.6), (1.0 - mShade) * 0.45);          // (on the sunny side drier, browner)
    bMoss.x = mo; bMossC = mc; mCovOut = mCov;
    bMoss.w = smoothstep(mLo - 0.15, mLo + 0.4, mSc) * step(0.001, uMossK.x);          // (the film of green algae, wider than the moss, and the bark's relief buried under it)
    // lichen: crusty islands on the open, lit bark (ridges, the sunny side), less where the moss is (islands with a raised
    // rim: an idea after TreeGen's lichen, MIT, rigs/treegen-trial/ptt/src/bark-shader.js; our own code)
    float lIs = 0.5 * floraMossN(mq + vec2(0.55, 0.2), 14.0) + 0.38 * floraMossN(mq + vec2(0.1, 4.4), 37.0) + 0.06, lLace = 0.5, lGr = 0.5;          // (rosettes a centimetre to a few across)
    #if FLORA_BARK_DEPTH >= 2
      if (kL > 0.0) { lIs += 0.16 * kL * (floraMossN(mq, 90.0) - 0.5); lLace = mix(0.5, floraMossN(mq + vec2(0.66, 0.12), 70.0), kL); lGr = mix(0.5, 0.55 * floraMossN(mq + vec2(0.8, 0.3), 40.0) + 0.45 * floraMossN(mq + vec2(0.3, 0.9), 97.0), kL); }          // (close up: its lobed, lacy edge and its granular crust)
    #endif
    float lLit = clamp(0.5 - 0.5 * vMossSide + 0.35 * (t.a - 0.5), 0.0, 1.0), lRidge = smoothstep(0.36, 0.58, t.b);          // (on the faces of the ridges: it stops at a furrow)
    float lB = lIs + 0.22 * (lLit - 0.5) + 0.14 * (lLace - 0.5) - 0.08 * mCov - (0.78 - 0.45 * uMossK.y);          // (where the clusters are)
    float clus = smoothstep(-0.06, 0.06, lB) * lRidge * (1.0 - smoothstep(0.25, 0.6, mCov)) * step(0.001, uMossK.y);          // (none inside a mossy patch: the moss has the bark there)
    // each cluster made of small crusts (cells 1 to 2 cm, each its own size), solid, touching here and there; far off,
    // where a crust is smaller than a pixel, their share of the cluster instead (so it never shimmers)
    vec2 lCl = kL > 0.0 ? floraMossCell(mq0 + vec2(0.37, 0.91), 52.0) : vec2(0.5);
    float lr = 0.3 + 0.5 * lCl.y * lCl.y, lw = max(fwidth(lCl.x), 0.01), crust = 1.0 - smoothstep(lr - 0.08 - lw, lr + 0.06 + lw, lCl.x);          // (crusts of every size, soft at their edges)
    float colony = clus * mix(0.62, crust, kL), rim = clus * kC * (1.0 - smoothstep(0.0, 0.12 + lw, abs(lCl.x - lr)));
    float lKind = floraMossN(mq + vec2(0.4, 0.8), 2.0);
    vec3 lc = mix(vec3(${lin(MOSS_COLOURS.lichen)}), vec3(${lin(MOSS_COLOURS.lichenGrey)}), smoothstep(0.35, 0.65, lKind));
    lc = mix(lc, vec3(${lin(MOSS_COLOURS.lichenOrange)}), smoothstep(0.86, 0.93, floraMossN(mq + vec2(0.3, 2.2), 5.0)) * 0.6);
    lc *= (0.6 + 0.6 * lGr) * (0.86 + 0.28 * t.r) * mix(1.0, 0.85 + 0.3 * lCl.y, kL);          // (mottled inside, each crust its own shade; the bark's light under it a little)
    bMoss.y = colony * (1.0 - mo); bMoss.z = rim * (1.0 - mo); bLichC = lc;
    bShade = mix(bShade, 1.0, mo * 0.7);          // (moss in a furrow is not as shut in as the bare furrow was)
    #if FLORA_BARK_DEPTH >= 2 && __VERSION__ >= 300
      // its own relief: the cushions about a centimetre, the lichen's crust and rim a couple of millimetres; the bark's
      // relief half buried under the moss (it follows the bark: the plates still show through it) (a height in metres turned into a tilt, from its screen slopes as W1's moss bump)
      float mHt = mo * (0.3 + 0.7 * mCush) * 0.012 + (colony * 0.7 + rim * 0.6) * (1.0 - mo) * 0.0018;
      bSlope = bSlope * (1.0 - 0.5 * mo - 0.1 * bMoss.w * (1.0 - mo)) + (dFdx(mHt) * br1 + dFdy(mHt) * br2) / bdet * thin;
      #if FLORA_BARK_DEPTH >= 3
        bSun = mix(bSun, 1.0, mo * 0.6);
      #endif
    #endif
  }
#endif
`;
