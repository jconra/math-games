// THE ISLAND'S JUNGLE KINDS AS RECIPES (DINO PLANTS 1): the Flora Library's own plants, with the island's leaf colours
// (leaves.js) and a few small variations of shape, handed to the library as recipe overrides (the library's own objects are
// never touched). jungle.js says where each stands.
//   fig        the library's banyan: a wide low dome on a ribbed trunk with hanging air roots; slimmer, and without its prop
//              roots (on a slope they end in the air, and on the flat the animals would walk through them)
//   crown      the library's round-crowned tree, its trunk bare higher up
//   tall, tallDark, tallIvy   the same tree drawn out: a slim bare trunk two thirds of its height, a small high crown; three
//              barks and shapes, and the third with the library's climbing ivy up its trunk (`wears`)
//   palmTall   the library's coconut palm, straighter, taller, slimmer
//   figBush    the library's many-stemmed bush (its hazel's shape) in the fig's leaves
//   longGrass  the library's tall dark grass, a clump about a metre high
//   berry      the bush with berries (BERRY_LOOKS below); berryBare the very same bush with none: its berries left out, not a leaf moved
//   palm       the library's, its dead fronds a duller brown
//   treeFern, banana, bamboo, cycad, horsetail, groundFern, elephantEar: the library's as they are
import { wetPlant } from './wet.js?v=2';
import { Flora } from '../flora/lib/flora.js?v=55';
import { RECIPE } from '../flora/lib/recipes.js?v=49';          // (the same tag flora.js imports it by: one copy)
import { woodOf } from '../flora/lib/grow.js?v=50';
import { barkIndex } from '../flora/lib/cells.js?v=50';
import { treeSupport } from '../flora/lib/support.js?v=46';
import { mossAmounts } from '../flora/lib/moss.js?v=3';
import { morphBand } from './land.js?v=7';
import { STATIONS } from './fall.js?v=1';
import * as THREE from 'three';
import { SIGHTS } from './sight.js?v=1';
import { hugFoot } from './cut.js?v=3';

// (a palm's dead fronds a dull dark brown: the library's are a bright orange-brown, and there are thousands here)
const palmLeaves = RECIPE.palm.foliage.map((f) => (f.on === 'dead' ? { ...f, leaf: { a: '#3a3022', b: '#6a5a40', c: '#352b1e' } } : f));
// (the trunks: dark and wet, each kind's its own)
const WOOD = { ash: { bark: 'smooth', a: '#2f2c27', b: '#6b655a' }, brown: { bark: 'plates', a: '#241d17', b: '#5a4a3b' }, black: { bark: 'smooth', a: '#1f1d1a', b: '#4b463d' }, mottled: { bark: 'smooth', a: '#3b3931', b: '#8a8473' } };
// (their leaves: plain ovals, glossy, as a rainforest's mostly are; the library's round crown wears five-lobed ones)
const plain = (cells) => RECIPE.roundCrown.foliage.map((f) => ({ ...f, cells, spray: false }));
const crownTree = (id, wood) => ({ ...RECIPE.roundCrown, id, label: 'Jungle tree', wood, foliage: plain(['fig', 'dense']), crown: { c: [0, 10.4, 0], r: [8.0, 5.0, 8.0], outer: 0.45 },
  axes: RECIPE.roundCrown.axes.map((a, i) => (i === 1 ? { ...a, t: [0.4, 0.5] } : i === 2 ? { ...a, t: [0.52, 0.98] } : a)) });
// (the forest's tall ones: the same tree drawn out, a slim trunk bare for two thirds of its height, a small high crown.
// n: its limbs; r and high: the crown's half width and half height; from: where up the trunk it starts; lean: how far off
// upright. A wide flat one, an open one of a few big limbs, an umbrella: none a ball on a pole)
const tallTree = (id, wood, cells, { n = 13, r = 6.0, lean = 0.06, len = 17.5, girth = 0.36, high = 2.4, from = 0.72, el = [-0.05, 0.35] } = {}, more = {}) => ({ ...RECIPE.roundCrown, id, label: 'Tall jungle tree', height: 20, wood, foliage: plain(cells), crown: { c: [0, len - 0.4, 0], r: [r, high, r], outer: 0.45 },
  axes: RECIPE.roundCrown.axes.filter((a, i) => i !== 1).map((a) => (a.tag === 'trunk' ? { ...a, len, r0: girth, r1: 0.1, flare: 2.4, flareH: 1.6, lean: [lean * 0.4, lean], wander: 0.08 } : a.tag === 'limb' ? { ...a, n, t: [from, 0.98], el, len: [r * 0.6, r * 1.02], r0: 0.12 } : { ...a, n: 3 })), ...more });
// THE BERRY BUSH (slice 2; where they stand: jungle.js BERRY). Three were tried, each one of the library's own shrubs in the island's leaf colours
// (leaves.js) with berries hung on it: 1 the island's fig bush, red berries; 2 the library's blueberry; 3 its elderberry, dark purple berries. The first is
// the island's; ?berries=2 or 3 in the address shows another, to compare. (The library draws fruit as small flat pictures, made for apples on a tree some
// way off: on a bush at a walker's knees they read as flowers. So these are round, in hanging bunches: _bunches below.) `berries`: { a, b: a berry's dark and
// light side, r: half its width in metres on a bush as tall as the recipe's own, n: bunches at each fineness, of: berries in one }
const BERRY_LOOKS = {
  1: { ...RECIPE.hazel, id: 'berry', label: 'Berry bush', wood: { bark: 'smooth', a: '#3a352c', b: '#77705f' }, foliage: RECIPE.hazel.foliage.map((f) => ({ ...f, cells: ['fig', 'bush', 'fig'] })), flowers: null, berries: { a: '#7c0a10', b: '#e0301f', r: 0.075, n: [24, 28, 34], of: [4, 5, 7] } },
  2: { ...RECIPE.blueberry, id: 'berry', label: 'Berry bush', leaf: { ...RECIPE.blueberry.leaf, autumn: null }, flowers: null, berries: { a: '#1f2c66', b: '#6c86d8', r: 0.026, n: [24, 28, 34], of: [4, 5, 7] } },
  3: { ...RECIPE.elderberry, id: 'berry', label: 'Berry bush', leaf: { ...RECIPE.elderberry.leaf, autumn: null }, flowers: null, berries: { a: '#2c0a34', b: '#8a3596', r: 0.058, n: [20, 24, 30], of: [6, 8, 11] } },
};
// a berry: a ball of 20 faces (12 corners); the cheapest, 8 faces
const BALL = (() => { const t = (1 + Math.sqrt(5)) / 2, u = (p) => { const l = Math.hypot(...p); return p.map((v) => v / l); };
  return { fine: { v: [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(u), f: [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1] },
    plain: { v: [[0, 1, 0], [1, 0, 0], [0, 0, 1], [-1, 0, 0], [0, 0, -1], [0, -1, 0]], f: [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 1, 4, 5, 1, 2, 5, 2, 3, 5, 3, 4, 5, 4, 1] } }; })();
const hex = (h) => [1, 3, 5].map((o) => parseInt(h.slice(o, o + 2), 16));
const BERRY_Q = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('berries') : null, BERRY_LOOK = BERRY_LOOKS[BERRY_Q] ? BERRY_Q : 1;
export const VARIED = {
  fig: { ...RECIPE.banyan, id: 'fig', label: 'Spreading fig', wood: WOOD.ash,
    axes: RECIPE.banyan.axes.filter((a) => a.tag !== 'pillar').map((a) => (a.tag === 'trunk' ? { ...a, len: 5.4, r0: 0.8, r1: 0.62, flare: 1.9, flareH: 2.0, wander: 0.12 } : a.tag === 'limb' && a.keep && a.n === 7 ? { ...a, n: 5, even: false, el: [0.4, 0.95], len: [8, 12.5], rOf: 0.42, strength: 0.05, wander: 0.55 } : a.tag === 'aroot' ? { ...a, n: 2, len: [1.6, 4.5] } : a)),
    foliage: RECIPE.banyan.foliage.map((f) => (f.type === 'strands' ? { ...f, leaf: { a: '#2b261e', b: '#4d4537', c: '#231f19' } } : f)) },
  crown: crownTree('crown', WOOD.ash),
  tall: tallTree('tall', WOOD.mottled, ['beech', 'dense']),
  tallDark: tallTree('tallDark', WOOD.black, ['fig'], { n: 9, r: 7.4, lean: 0.14, len: 16.5, girth: 0.3, high: 3.2, from: 0.58, el: [0.1, 0.75] }),
  tallIvy: tallTree('tallIvy', WOOD.brown, ['beech', 'fig'], { n: 12, r: 7.2, lean: 0.08, len: 17, girth: 0.42, high: 2.0, from: 0.78, el: [0.05, 0.45] }, { wears: 'ivyClimbing' }),
  // (a coconut palm that stands: straighter, taller and slimmer than the library's leaning one, fewer dead fronds)
  palmTall: { ...RECIPE.palm, id: 'palmTall', label: 'Tall palm', height: 12.5, axes: RECIPE.palm.axes.map((a) => (a.tag === 'trunk' ? { ...a, len: 10.8, r0: 0.2, r1: 0.12, lean: [0.05, 0.16] } : a.tag === 'dead' ? { ...a, n: 3 } : a.tag === 'frond' ? { ...a, n: 26, len: [3.2, 4.8] } : a)), foliage: palmLeaves },
  palm: { ...RECIPE.palm, foliage: palmLeaves },
  figBush: { ...RECIPE.hazel, id: 'figBush', label: 'Fig bush', wood: { bark: 'smooth', a: '#3a352c', b: '#77705f' }, foliage: RECIPE.hazel.foliage.map((f) => ({ ...f, cells: ['fig', 'bush', 'fig'] })) },
  berry: BERRY_LOOKS[BERRY_LOOK], berryBare: { ...BERRY_LOOKS[BERRY_LOOK], bareOf: 'berry' },
  longGrass: { ...RECIPE.grassWall, id: 'longGrass', label: 'Long grass', height: 1.0, foliage: [{ ...RECIPE.grassWall.foliage[0], n: 4, w: [1.0, 1.3], h: [0.85, 1.1], lean: [0.08, 0.24] }] },
};

// A PLANT WEARING ANOTHER: a recipe's `wears` names a library vine; it is grown on this very tree's trunk (support.js) and
// joined into the tree's own mesh, so it is one draw, one far picture, and always on its tree.
//
// SEATED ON THE GROUND AS IT IS DRAWN: far off the ground is drawn coarser (land.js GROUND_STEPS), which takes metres off a
// peak and up to fifty off a sharp one, so a far plant on a crest hung in the air over it. Each copy carries how much
// lower the ground under it is at each coarser step (three numbers in its matrix's unused bottom row, `seats`), and its
// shader lets it down over the same distances the ground's own corners slide (land.js morphBand), whole plant and far
// picture alike, so it stays on the ground at every distance and never steps.
const SEAT_AT = 'm = modelMatrix * instanceMatrix;', SEAT_GLSL = `
uniform vec2 uSeat[3];
void floraSeat(inout mat4 m) { vec3 d = vec3(m[0].w, m[1].w, m[2].w); m[0].w = 0.0; m[1].w = 0.0; m[2].w = 0.0; float far = distance(m[3].xz, cameraPosition.xz);
  m[3].y += d.x * smoothstep(uSeat[0].x, uSeat[0].y, far) + d.y * smoothstep(uSeat[1].x, uSeat[1].y, far) + d.z * smoothstep(uSeat[2].x, uSeat[2].y, far); }
`;
// NO PLANT STANDS IN THE EYE (Mathozoic Island, slice 1; only when a page asks, setClear): a person walks through the ferns and a camera
// follows him through the bushes, so whatever comes too near the eye, or stands between it and the one it follows, makes way: a LEAF draws in
// smaller and smaller to its own middle, or to the stalk it hangs on, till it is gone (so there is no net of dots over the picture, as there was
// when leaves were thinned dot by dot). Wood has nowhere to draw in to: a trunk that stands between the two goes away whole, in a quarter of a
// second (setGone, sight.js; uGone: where it stands, how much of it is away), and a limb is cut away close to the eye and to that line only.
// uClear: the way from the eye to him (metres, in the world), and how near the eye is near; the room narrows to CLEAR_HIM round him, so what
// grows beside him stays. (vAirWay: the way from the eye to this point, air.js's own)
const CLEAR_HIM = 0.6, BERRY = 250;
const CLEAR_OFF = `
uniform vec4 uClear, uLies;
// (how far off the way from the eye to him a point is, as a share of the room there: under 1 is too near)
float floraOff(vec3 way) { vec3 to = uClear.xyz; float t = clamp(dot(way, to) / max(dot(to, to), 1e-6), 0.0, 1.0); return distance(way, to * t) / mix(uClear.w, min(uClear.w, ${CLEAR_HIM.toFixed(2)}), t); }
// (and for wood, whose room is 0.45 m by the eye and half that by him; with his own eyes 0.2, so the tree he stands at is whole)
float floraOffWood(vec3 way) { vec3 to = uClear.xyz; float t = clamp(dot(way, to) / max(dot(to, to), 1e-6), 0.0, 1.0); return distance(way, to * t) / (min(0.45, uClear.w - 0.9) * (1.0 - 0.5 * t)); }
`;
// (a leaf's size counts, not where each of its corners is: so both its sides draw in alike and its rib, which the wind has moved with the rest of it, stays straight)
// (vLeafQ: how much of its width a leaf has left there. A leaf is drawn in strips of two triangles, and a strip narrower at one end than the other
// has its picture's middle line jump between the two: so the picture's place goes to the card times that width and is divided by it again there)
const UV_AT = 'vec4 mvPosition = viewMatrix * wp;', UV_IN = 'varying vec2 vUv;', LEAF_AT = 'vW = wp.xyz; vN = normalize(mat3(m) * normal);', LEAF_GLSL = `
  #if !defined(FLORA_BAKE) && !defined(FLORA_BAKE_ALL)
  if (uClear.w > 0.0 && aWind.w < 0.56 && distance(base.xz, cameraPosition.xz) < 14.0) { vec3 mid = (m * vec4(aCard, 1.0)).xyz; if (uWind.z > 0.0) mid += floraSway(mid, base, mat3(m), sc, aBendA, aBendB, aWind, aCard, aFace, normal, uTime); vec3 out_ = wp.xyz - mid; vLeafQ = max(0.002, smoothstep(0.42, 1.0, floraOff(mid - cameraPosition) - 0.5 * length(out_) / uClear.w)); wp.xyz = mid + out_ * vLeafQ; }
  if (uLies.w > 0.0 && aWind.w < 0.56 && distance(base.xz, cameraPosition.xz) < 14.0) { vec3 mid = (m * vec4(aCard, 1.0)).xyz; if (uWind.z > 0.0) mid += floraSway(mid, base, mat3(m), sc, aBendA, aBendB, aWind, aCard, aFace, normal, uTime); vec3 out_ = wp.xyz - mid, way = mid - cameraPosition; float t = clamp(dot(way, uLies.xyz) / max(dot(uLies.xyz, uLies.xyz), 1e-6), 0.6, 1.0), k = max(0.002 / vLeafQ, smoothstep(0.6, 1.1, (distance(way, uLies.xyz * t) - 0.3 * length(out_)) / uLies.w)); vLeafQ *= k; wp.xyz = mid + out_ * k; }
  // (a berry goes with the leaves it hangs among, each to its own middle, or it would hang there by itself: its mark is BERRY / 255)
  if (uClear.w > 0.0 && aWind.w > 0.97 && aWind.w < 0.99 && distance(base.xz, cameraPosition.xz) < 14.0) { vec3 mid = (m * vec4(aCard, 1.0)).xyz; if (uWind.z > 0.0) mid += floraSway(mid, base, mat3(m), sc, aBendA, aBendB, aWind, aCard, aFace, normal, uTime); wp.xyz = mid + (wp.xyz - mid) * smoothstep(0.8, 1.5, floraOff(mid - cameraPosition)); }
  if (uClear.w > 0.0 && aWind.w > 0.9) for (int i = 0; i < ${SIGHTS}; i++) if (uGone[i].z > 0.0 && distance(base.xz, uGone[i].xy) < 0.05) vGone = uGone[i].z;
  #endif
  `;
const CLEAR_GLSL = CLEAR_OFF + `
void floraClear() { if (uClear.w <= 0.0) return; float d = floraOffWood(vAirWay), k = min(smoothstep(0.75, 1.0, d), 1.0 - GONE); if (k < 1.0 && fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453) >= k) discard; }
`;
// A PLANT THAT IS GATHERED (slice 2, felled.js): the kind's own shader, bark, moss and light with a few lines more, so a tree that falls, its
// stump and the young one in its place look exactly as the tree that stood there. Those lines:
//   - the plant's own height and its own way up are kept for its moss, so none grows on the trunk's side as it tips over;
//   - uFell: how much of the wind it takes (a tree lying down is not blown sideways), and whether the ground holds it up: `uFellG`, the ground's
//     height and its lean across at fall.js STATIONS places along the way it fell from uFellAt; whatever of the crown would be in the ground
//     lies pressed on it instead, spread to the sides, the wood less than the leaves;
//   - uFellLag: the limbs trail behind as it falls and swing on when it strikes (each corner by the wind's own weight on it);
//   - the cut face (cut.js CUT): sawn wood, its rings, its darker middle and its bark, greying with age. The age is a copy's own, 1 and over in
//     its matrix's last number (0 fresh .. 1 weathered). uFellMid: the face's middle in the plant's own frame and one over its mean half width;
//   - uFellRipe: berries on their own (berriesOf), as big and as ripe as that same number says, each growing where it hangs
const GATHER_VERT = `
uniform vec4 uFell, uFellAt; uniform float uFellRipe; uniform vec3 uFellLag; uniform vec2 uFellG[${STATIONS}]; uniform vec3 uFellMid; varying vec4 vFell; varying vec4 vFellQ; float fellDrop = 0.0;
vec3 floraFell(vec3 p, float lean) {
  p += uFellLag * lean; if (uFell.y <= 0.0) return p;
  vec2 d = uFellAt.zw, e = vec2(-d.y, d.x), o = p.xz - uFellAt.xy; float s = dot(o, d), c = dot(o, e), f = clamp((s - uFell.w) / uFell.z, 0.0, ${(STATIONS - 1).toFixed(1)} - 0.001), i0 = floor(f);
  vec2 g = vec2(0.0); for (int i = 0; i < ${STATIONS - 1}; i++) if (float(i) == i0) g = mix(uFellG[i], uFellG[i + 1], f - i0);
  float y = p.y - fellDrop - g.x - c * g.y, soft = aWind.w > 0.9 ? 0.1 : 0.55; if (y >= soft) return p;
  float up = soft * exp((y - soft) / soft) - y; up *= uFell.y; p.y += up; p.xz += e * (c / (abs(c) + 0.6) * min(up * 0.3, 1.8)); return p;
}
`, GATHER_FRAG = `
uniform float uFellPalm, uFellRipe; varying vec4 vFell; varying vec4 vFellQ;
float fellH(vec2 p) { p = mod(p, 512.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fellN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(fellH(i), fellH(i + vec2(1.0, 0.0)), f.x), mix(fellH(i + vec2(0.0, 1.0)), fellH(i + 1.0), f.x), f.y); }
vec3 fellHex(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
vec3 fellWood(vec2 q, vec2 p, float r, float age, vec3 barkC) {          // (r: 0 the middle .. 1 the bark, all along its outline)
  float t = mix(length(p), r, smoothstep(0.2, 0.9, r)), big = fellN(q * 2.3 + 40.0), wob = t + 0.09 * (big - 0.5) + 0.03 * (fellN(q * 7.0 + 9.0) - 0.5), px = max(length(vec2(dFdx(t), dFdy(t))), 1e-4);          // (its rings round its middle, and toward the bark more and more the shape of its outline)
  vec3 pale = fellHex(184.0, 150.0, 106.0), heart = fellHex(122.0, 90.0, 66.0), c = mix(heart, pale, smoothstep(0.3, 0.62, wob));
  if (uFellPalm > 0.5) {          // (a palm has no rings: dark bundles of fibre all through it, closest at its edge)
    vec2 g = q * 15.0, i = floor(g); float d = length(fract(g) - 0.5 - 0.3 * (vec2(fellH(i), fellH(i + 7.0)) - 0.5)); c = mix(pale * 0.86, heart * 0.42, (1.0 - smoothstep(0.16, 0.3, d)) * mix(0.35, 0.95, smoothstep(0.2, 0.95, r)) * (1.0 - smoothstep(0.02, 0.06, px)));
  } else {
    float k = wob * 15.0, w = px * 15.0, ring = smoothstep(0.45, 0.95, fract(k)) * smoothstep(1.0, 0.95, fract(k)); c *= 1.0 - 0.38 * ring * (1.0 - smoothstep(0.2, 0.6, w));
    float a = atan(q.y, q.x), sp = abs(fract(a / 6.2832 * 5.0 + 0.35 * big) - 0.5) * r; c *= 1.0 - 0.55 * (1.0 - smoothstep(0.004, 0.004 + 0.012 + px, sp)) * smoothstep(0.95, 0.3, r) * step(0.08, r);          // (a few splits from the middle)
  }
  c *= 0.86 + 0.28 * fellN(vec2(dot(q, vec2(0.8, 0.6)) * 34.0, dot(q, vec2(-0.6, 0.8)) * 3.0));          // (the saw's or the axe's marks, all one way)
  c = mix(c, mix(fellHex(112.0, 101.0, 86.0), fellHex(70.0, 66.0, 48.0), big) * (0.75 + 0.4 * fellN(q * 11.0)), 0.85 * age); c = mix(c, fellHex(66.0, 84.0, 38.0), smoothstep(0.55, 0.8, fellN(q * 4.0 + 3.0) + 0.45 * age - 0.25) * age * 0.8);
  return mix(c, barkC, smoothstep(0.92, 0.95, r + 0.03 * (big - 0.5)));
}
`;
export const STILL = Array.from({ length: STATIONS }, () => new THREE.Vector2());
const one = (s, a, b, n = 1) => { if (s.split(a).length !== n + 1) throw new Error('kinds.js: the library draws its plants another way now (a gathered one: ' + a + ')'); return s.split(a).join(b); };
export class IslandFlora extends Flora {
  // (asked for before any plant is made, else the lines are not there: { clear: true })
  constructor({ clear = false, ...how } = {}) { super(how); this._clear = clear ? { value: new THREE.Vector4(0, 0, 0, 0) } : null; this._lies = { value: new THREE.Vector4(0, 0, 0, 0) }; this._gone = { value: Array.from({ length: SIGHTS }, () => new THREE.Vector3()) }; }
  setGone(list) { for (let i = 0; i < SIGHTS; i++) this._gone.value[i].fromArray(list[i]); }
  // (what somebody put down among the plants, the nearest to the eye: the way there, and how much room it has, metres; 0: none. The leaves between make way as they do for him)
  setLies(x, y, z, near) { this._lies.value.set(x, y, z, near); }
  setClear(x, y, z, near) { if (this._clear) this._clear.value.set(x, y, z, near); }
  // the bands (metres from the eye) for a quality's ground steps: [[to, step], ...]
  setSeats(steps) { const U = this._seats || (this._seats = { value: [0, 1, 2].map(() => new THREE.Vector2(1e8, 1e9)) }); U.value.forEach((v, i) => { const b = steps[i] ? morphBand(steps, steps[i][1], 205, 177) : null; v.set(...(b || [1e8, 1e9])); }); }
  _seated(m) {
    if (m.userData.seated) return m; if (!this._seats) this.setSeats([]);
    if (m.vertexShader.split(SEAT_AT).length !== 2) throw new Error('kinds.js: the library places its copies another way now (' + SEAT_AT + ')');
    m.vertexShader = m.vertexShader.replace(SEAT_AT, SEAT_AT + ' floraSeat(m);').replace(/void main\(\) \{/, SEAT_GLSL + 'void main() {');
    if (this._clear) {
      if (m.fragmentShader.split('void main() {').length !== 2 || !m.fragmentShader.includes('#include <fog_pars_fragment>')) throw new Error('kinds.js: the library draws its plants another way now (a clear view, CLEAR_GLSL)');
      const stems = m.vertexShader.includes('attribute vec3 aCard');          // (a far picture has none)
      m.fragmentShader = m.fragmentShader.replace('void main() {', (stems ? 'varying float vGone;\n#define GONE vGone\n' : '#define GONE 0.0\n') + CLEAR_GLSL + 'void main() { floraClear();'); m.uniforms.uClear = this._clear;
      m.uniforms.uLies = this._lies; if (stems) { m.uniforms.uGone = this._gone; for (const [t, of] of [[m.vertexShader, UV_AT], [m.vertexShader, UV_IN], [m.fragmentShader, UV_IN]]) if (t.split(of).length !== 2) throw new Error('kinds.js: the library draws its leaves another way now (' + of + ')');
        m.fragmentShader = m.fragmentShader.replace(UV_IN, UV_IN + ' varying float vLeafQ;\n#define vUv (vUv / vLeafQ)\n'); m.vertexShader = m.vertexShader.replace(UV_AT, 'vUv *= vLeafQ; ' + UV_AT); if (m.vertexShader.split(LEAF_AT).length !== 2) throw new Error('kinds.js: the library puts its leaves another way now (' + LEAF_AT + ')'); m.vertexShader = m.vertexShader.replace(LEAF_AT, LEAF_GLSL + LEAF_AT).replace('void main() {', CLEAR_OFF + `uniform vec3 uGone[${SIGHTS}]; varying float vGone; varying float vLeafQ;\n` + 'void main() { vGone = 0.0; vLeafQ = 1.0;'); }
    }
    wetPlant(m);          // (rain on it, and the storm's gusts in its wind: wet.js)
    m.uniforms.uSeat = this._seats; m.userData.seated = true; m.needsUpdate = true; return m;
  }
  materialOf(g) { return this._seated(super.materialOf(g)); }
  _picture(...a) { const p = super._picture(...a); this._seated(p.material); return p; }
  // (each plant grown once: its corners are kept, and a stand made again, for more copies, gets them back in a new shape of its own)
  geometry(id, opts = {}) {
    if (id && this.recipes[id.id] === id) id = id.id;          // (a field asks by the recipe itself, not by its name: the grass was grown anew each time)
    if (opts.support || typeof id !== 'string') return this._grown(id, opts);
    // (no shade asked for is NO shade of its own, 0: each copy takes its shade from its tint, as the stands and fields ask. Left out, the library would colour the plant by its
    // seed; grown ahead that way (plants.js librarySteps) it was the one every stand was then handed: grey trunks in a new game, brown ones in the same game opened again)
    opts = { ...opts, vary: opts.vary ?? 0 }; delete opts.shadow;          // (a field without soft shadows is the same plant: it was grown a second time for that)
    const key = id + '|' + Object.keys(opts).filter((k) => opts[k] !== undefined && !(k === 'vary' && !opts[k])).sort().map((k) => k + '=' + opts[k]).join(','), kept = (this._kept ||= new Map());
    if (!kept.has(key)) { const g = this._grown(id, opts); kept.set(key, { index: g.index.array, at: Object.entries(g.attributes).map(([k, a]) => [k, a.array, a.itemSize, a.normalized]), data: g.userData, sphere: g.boundingSphere, box: g.boundingBox }); g.dispose(); }
    const o = kept.get(key), g = new THREE.BufferGeometry(); for (const [k, a, n, norm] of o.at) g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); g.setIndex(new THREE.BufferAttribute(o.index, 1));
    g.userData = { ...o.data }; g.boundingSphere = o.sphere.clone(); g.boundingBox = o.box.clone(); return g;
  }
  // (a plant grown somewhere else, growworker.js: `grown`, and what it wears, `worn`: made into a shape here as any other)
  grow(id, opts = {}) { return opts.grown || super.grow(id, opts); }
  fromGrown(id, { grown, worn, growth }) { const g = super.geometry(id, { grown, growth }), r = this.recipeOf(id); return worn ? this._join(g, super.geometry(r.wears, { grown: worn, growth })) : g; }
  // (GROWN AHEAD: a worker's (aheadworker.js `grow`), handed in under the kind and what it was asked for; taken once, geometry() keeps the shape)
  hand(id, { quality, seed }, got) { (this._handed ||= new Map()).set(id + '|' + quality + '|' + (seed ?? ''), got); }
  _grown(id, opts) {
    const r = this.recipeOf(id); if (r.bareOf) return this.berriesOf(this.geometry(r.bareOf, opts), false);
    const at = id + '|' + opts.quality + '|' + (opts.seed ?? ''), got = Object.keys(opts).every((k) => opts[k] === undefined || k === 'quality' || k === 'seed' || (k === 'vary' && !opts[k])) && this._handed?.get(at); if (got) this._handed.delete(at);
    const g = got ? this.fromGrown(id, got) : super.geometry(id, opts); if (got && r.wears) return g; if (r.berries) return this._bunches(g, r.berries, Math.max(0, ['potato', 'normal', 'gaming'].indexOf(opts.quality))); if (!r.wears) return g;
    const seed = opts.seed ?? 1, support = treeSupport(woodOf(r, { seed }), { limbs: false }), v = super.geometry(r.wears, { quality: opts.quality, seed, vary: 0, support }), A = g.attributes, B = v.attributes;
    hugFoot({ position: A.position.array, wind: A.aWind.array, index: g.index.array }, { position: B.position.array, card: B.aCard.array, wind: B.aWind.array }, support); return this._join(g, v);
  }
  // BERRIES HUNG ON A BUSH: bunches of round ones on the outside of its leaves, well spread (each hangs by one of its outer leaf cards, and rides the wind with
  // it, let out to where the leaves end that way, or the leaves before it would hide it), all of them last in its list of triangles (userData.berriesFrom). A berry's corners know its middle (aCard), so it can grow where it hangs
  _bunches(g, { a, b, r, n, of }, q) {
    const at = g.attributes, idx = g.index.array, w = at.aWind.array, C = at.aCard.array, B = BALL[q ? 'fine' : 'plain'], n0 = at.position.count, K = g.userData.plant.crown, tall = g.userData.plant.height, most = of[q], cards = [], seen = new Set();
    for (let i = 0; i < n0; i++) { if (w[i * 4 + 3] >= 64) continue; const c = [C[i * 3], C[i * 3 + 1], C[i * 3 + 2]], k = c.map((v) => v.toFixed(3)).join(); if (seen.has(k)) continue; seen.add(k); const e = c.map((v, j) => (v - K.c[j]) / K.r[j]); if (c[1] > 0.22 * tall && e[1] < 0.75) cards.push([i, c, Math.hypot(...e)]); }
    // (the outermost first, then each the furthest from those there are, the outer ones favoured)
    let seed = 7; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; }, list = []; let top = 0; for (const c of cards) top = Math.max(top, c[2]);
    while (list.length < Math.min(n[q], cards.length)) { let best = null, far = -1; for (const c of cards) { let d = tall; for (const o of list) d = Math.min(d, Math.hypot(c[1][0] - o[1][0], c[1][1] - o[1][1], c[1][2] - o[1][2])); const v = d * c[2] / top; if (v > far) { far = v; best = c; } } if (!(far > 0)) break; list.push(best); }
    const add = {}, skin = barkIndex('flesh') * 16 + 8, A0 = hex(a), B0 = hex(b), keep = Array.from(idx), from = keep.length; for (const k in at) add[k] = [];
    const P = at.position.array, wide = 0.06 * tall, out = (c) => { const e = c.map((v, j) => v - K.c[j]), l = Math.hypot(...e) || 1, u = e.map((v) => v / l); let far = l; for (let i = 0; i < n0; i++) { if (w[i * 4 + 3] >= 64) continue; const d = [P[i * 3] - K.c[0], P[i * 3 + 1] - K.c[1], P[i * 3 + 2] - K.c[2]], t = d[0] * u[0] + d[1] * u[1] + d[2] * u[2]; if (t > far && Math.hypot(d[0] - u[0] * t, d[1] - u[1] * t, d[2] - u[2] * t) < wide) far = t; } return K.c.map((v, j) => v + u[j] * (far - r)); };
    for (const [i, c0] of list) {
      const c = out(c0), m = Math.max(2, most - Math.floor(rnd() * 2)), put = []; for (let j = 0; j < m; j++) for (let t = 0; t < 14; t++) { const p = [(rnd() - 0.5) * 3.4 * r, -rnd() * 1.3 * r * Math.sqrt(m) - r, (rnd() - 0.5) * 3.4 * r]; if (put.every((q2) => Math.hypot(q2[0] - p[0], q2[1] - p[1], q2[2] - p[2]) > 1.7 * r)) { put.push(p); break; } }
      for (const p of put) {
        const s = r * (0.85 + 0.3 * rnd()), o = n0 + add.position.length / 3, tone = 0.8 + 0.3 * rnd(), mid = [c[0] + p[0], c[1] + p[1], c[2] + p[2]];
        for (const v of B.v) { add.position.push(mid[0] + v[0] * s, mid[1] + v[1] * s, mid[2] + v[2] * s); add.normal.push(...v.map((x) => (at.normal.normalized ? Math.round(x * 127) : x))); add.uv.push(skin + v[0] * 0.02, 0.31 + v[2] * 0.02); add.aCard.push(...mid); add.aFace.push(0, 0, 0);
          add.aColA.push(...A0.map((x) => x * tone), 235); add.aColB.push(...B0.map((x) => x * tone), 90); add.aColC.push(...B0, 0); add.aWind.push(0, w[i * 4 + 1], w[i * 4 + 2], BERRY); for (const k of ['aBendA', 'aBendB']) if (at[k]) for (let e = 0; e < at[k].itemSize; e++) add[k].push(at[k].array[i * at[k].itemSize + e]); }
        for (const f of B.f) keep.push(o + f);
      }
    }
    for (const k in at) { const z = at[k], m = add[k].length; if (m !== add.position.length / 3 * z.itemSize) throw new Error('kinds.js: a plant has a list the berries do not know: ' + k); const o = new z.array.constructor(z.array.length + m); o.set(z.array); o.set(add[k], z.array.length); g.setAttribute(k, new THREE.BufferAttribute(o, z.itemSize, z.normalized)); }
    g.setIndex(new THREE.BufferAttribute(new (n0 + add.position.length / 3 > 65535 ? Uint32Array : Uint16Array)(keep), 1)); g.userData.berriesFrom = from; g.userData.plant = { ...g.userData.plant, triangles: keep.length / 3, vertices: g.attributes.position.count, bunches: list.length }; return g;
  }
  // FRUIT ON A TREE'S OWN WOOD (planted.js): bunches of round ones on the trunk and the lower limbs of a kind as it is grown here, between `low` and `high` metres up (all in the kind's own metres): a shape of their own,
  // drawn over the tree by its gathered material as a bush's berries are (each corner knows its fruit's middle, so it grows where it hangs, and takes the wind with the bark it hangs on). -> parts shapes: [{ geometry, spots }], a
  // bunch in each in turn
  fruitOf(id, opts, { a, b, r, bunches, of, low, high }, parts = 1) {
    const g = this.geometry(id, opts), at = g.attributes, P = at.position.array, W = at.aWind.array, n0 = at.position.count, wood = woodOf(this.recipeOf(id), { seed: opts.seed }).filter((w) => w.level <= 2), sites = [], got = []; let seed = 11; const rnd = () => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed / 4294967296; };
    for (const w of wood) for (let i = 0; i + 1 < w.pts.length; i++) { const p = w.pts[i], q = w.pts[i + 1], long = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]), m = Math.max(1, Math.ceil(long / (r * 5))); for (let j = 0; j < m; j++) { const t = (j + 0.5) / m, c = p.map((v, e) => v + (q[e] - v) * t), R = w.rad[i] + (w.rad[i + 1] - w.rad[i]) * t; if (c[1] < low || c[1] > high || R < r * 0.9) continue; for (let k = 0; k < 3; k++) sites.push({ c, R, d: q.map((v, e) => (v - p[e]) / (long || 1)), a: rnd() * 6.2832 }); } }
    // (spread out: each the furthest from those there are; and each on the bark, at the side of the wood or under it)
    const spot = (s) => { const u = Math.abs(s.d[1]) > 0.8 ? [Math.cos(s.a), 0, Math.sin(s.a)] : (() => { const x = [s.d[2], 0, -s.d[0]], l = Math.hypot(...x) || 1; const k = Math.sin(s.a) < 0 ? -1 : 1, h = -0.25 - 0.5 * Math.abs(Math.cos(s.a)); const v = [x[0] / l * k, h, x[2] / l * k], z = Math.hypot(...v); return v.map((q) => q / z); })(); return { at: s.c.map((v, e) => v + u[e] * s.R * 0.96), u }; };
    const list = sites.map(spot); while (got.length < bunches && list.length) { let best = -1, far = -1; list.forEach((s, i) => { let d = got.length ? 1e9 : rnd(); for (const o of got) d = Math.min(d, Math.hypot(...s.at.map((v, e) => v - o.at[e]))); if (d > far) { far = d; best = i; } }); if (!(far > 0)) break; got.push(list.splice(best, 1)[0]); }
    const B = BALL.fine, A0 = hex(a), B0 = hex(b), skin = barkIndex('flesh') * 16 + 8, norm = at.normal.normalized, out = Array.from({ length: parts }, () => ({ add: Object.fromEntries(Object.keys(at).map((k) => [k, []])), idx: [], spots: [] }));
    got.forEach((s, n) => {
      const O = out[n % parts], add = O.add, put = []; O.spots.push(s.at); let near = 0, least = Infinity; for (let i = 0; i < n0; i++) { if (W[i * 4 + 3] < 64) continue; const d = (P[i * 3] - s.at[0]) ** 2 + (P[i * 3 + 1] - s.at[1]) ** 2 + (P[i * 3 + 2] - s.at[2]) ** 2; if (d < least) { least = d; near = i; } }
      for (let j = 0; j < of; j++) for (let t = 0; t < 16; t++) { const out1 = r * (0.7 + 1.6 * rnd()), p = [s.u[0] * out1 + (rnd() - 0.5) * 3.6 * r, s.u[1] * out1 - rnd() * 2.2 * r, s.u[2] * out1 + (rnd() - 0.5) * 3.6 * r]; if (put.every((q) => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) > 1.75 * r)) { put.push(p); break; } }
      for (const p of put) {
        const z = r * (0.8 + 0.35 * rnd()), o = add.position.length / 3, tone = 0.8 + 0.35 * rnd(), mid = s.at.map((v, e) => v + p[e]);
        // (a fig: a ball drawn out to a neck at its top)
        for (const v of B.v) { const neck = v[1] > 0 ? 1 - 0.42 * v[1] : 1; add.position.push(mid[0] + v[0] * z * neck, mid[1] + v[1] * z * (v[1] > 0 ? 1.35 : 0.95), mid[2] + v[2] * z * neck); add.normal.push(...v.map((x) => (norm ? Math.round(x * 127) : x))); add.uv.push(skin + v[0] * 0.02, 0.31 + v[2] * 0.02); add.aCard.push(...mid); add.aFace.push(0, 0, 0);
          add.aColA.push(...A0.map((x) => x * tone), 235); add.aColB.push(...B0.map((x) => x * tone), 90); add.aColC.push(...B0, 0); add.aWind.push(0, W[near * 4 + 1], W[near * 4 + 2], BERRY); for (const k of ['aBendA', 'aBendB']) if (at[k]) for (let e = 0; e < at[k].itemSize; e++) add[k].push(at[k].array[near * at[k].itemSize + e]); }
        for (const f of B.f) O.idx.push(o + f);
      }
    });
    return out.map(({ add, idx, spots }) => { const q = new THREE.BufferGeometry(); for (const k in at) { const m = add[k].length, z = at[k]; if (m !== add.position.length / 3 * z.itemSize) throw new Error('kinds.js: a plant has a list the fruit does not know: ' + k); q.setAttribute(k, new THREE.BufferAttribute(new z.array.constructor(add[k]), z.itemSize, z.normalized)); } q.setIndex(idx); q.userData = { ...g.userData }; return { geometry: q, spots }; });
  }
  // a bush's berries alone (only), or the bush without them: the same corners, other triangles
  berriesOf(g, only = true) { const i = g.index.array, f = g.userData.berriesFrom, o = only ? i.slice(f) : i.slice(0, f); g.setIndex(new THREE.BufferAttribute(o, 1)); g.userData.plant = { ...g.userData.plant, triangles: o.length / 3 }; return g; }
  _join(g, v) {
    const n = g.attributes.position.count, m = v.attributes.position.count;
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], b = v.attributes[k], o = new a.array.constructor(a.array.length + b.array.length); o.set(a.array); o.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); }
    const ia = g.index.array, ib = v.index.array, idx = new (n + m > 65535 ? Uint32Array : Uint16Array)(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + n;
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.plant.triangles += v.userData.plant.triangles; g.userData.plant.vertices += m; v.dispose(); return g;
  }
  // the material of a kind's gathered copies (GATHER_VERT above): one a kind, its numbers set by each mesh as it is drawn (felled.js)
  gatherMaterial(k) {
    const kept = (this._gather ||= new Map()); if (kept.has(k)) return kept.get(k);
    const base = this.materialOf({ userData: { recipe: this.recipeOf(k), growth: 1 } }); let v = base.vertexShader, f = base.fragmentShader;
    v = one(v, SEAT_AT + ' floraSeat(m);', SEAT_AT + ' float fellAge = m[3].w - 1.0; m[3].w = 1.0; fellDrop = m[3].y; floraSeat(m); fellDrop = m[3].y - fellDrop;');
    v = one(v, 'vec4 wp = m * vec4(position, 1.0);', 'vec4 wp = m * vec4(uFellRipe > 0.5 ? mix(aCard, position, 0.12 + 0.88 * fellAge) : position, 1.0);');
    v = one(v, 'vH.x = (wp.y - base.y) / sc;', 'vH.x = position.y; vFell = vec4(fellAge, normal.y, step(0.58, aWind.w) * step(aWind.w, 0.68), aColC.r); vFellQ = vec4(uv, (position.xz - uFellMid.xy) * uFellMid.z);');
    v = one(v, 'if (uWind.z > 0.0) wp.xyz += floraSway(', 'if (uWind.z > 0.0) wp.xyz += uFell.x * floraSway(');
    v = one(v, 'vW = wp.xyz; vN =', 'wp.xyz = floraFell(wp.xyz, aBendA.w * sc); vW = wp.xyz; vN =');
    v = one(v, 'void main() {', GATHER_VERT + 'void main() {');
    f = one(f, 'float a = t.a;', 'float a = vFell.z > 0.5 ? 1.0 : t.a;'); if (f.includes('bN.y')) f = one(f, 'bN.y', 'vFell.y', 2);
    f = one(f, 'mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);', 'mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z); if (uFellRipe > 0.5) alb = mix(vec3(0.17, 0.26, 0.05), alb, smoothstep(0.55, 0.97, vFell.x)); if (vFell.z > 0.5) alb = fellWood(vFellQ.xy, vFellQ.zw, vFell.w, clamp(vFell.x, 0.0, 1.0), mix(vA, vB, 0.4) * 0.8);');
    const m = new THREE.ShaderMaterial({ uniforms: { ...base.uniforms, ...(base.uniforms.uMossK ? { uMossK: { value: base.uniforms.uMossK.value.clone() } } : {}), uFell: { value: new THREE.Vector4(1, 0, 1, 0) }, uFellAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uFellLag: { value: new THREE.Vector3() }, uFellG: { value: STILL }, uFellPalm: { value: k.startsWith('palm') ? 1 : 0 }, uFellRipe: { value: 0 }, uFellMid: { value: new THREE.Vector3(0, 0, 1) } },
      vertexShader: v, fragmentShader: GATHER_FRAG + f, side: THREE.DoubleSide, fog: true, defines: { ...base.defines } });
    m.alphaToCoverage = base.alphaToCoverage; m.extensions = { derivatives: true }; m.userData.gather = base; kept.set(k, m); return m;
  }
  // how mossy a kind is at a growth (young trees have less)
  mossOf(k, growth) { const [A, l, reach] = mossAmounts(this.recipeOf(k), this.mossSet, growth); return [A, l, reach, 0]; }
  setBarkDepth(n) { super.setBarkDepth(n); if (this._gather) for (const m of this._gather.values()) { m.defines = { ...m.userData.gather.defines }; m.needsUpdate = true; } }
}
