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
//   palm       the library's, its dead fronds a duller brown
//   treeFern, banana, bamboo, cycad, horsetail, groundFern, elephantEar: the library's as they are
import { Flora } from '../flora/lib/flora.js?v=55';
import { RECIPE } from '../flora/lib/recipes.js?v=49';          // (the same tag flora.js imports it by: one copy)
import { woodOf } from '../flora/lib/grow.js?v=50';
import { treeSupport } from '../flora/lib/support.js?v=46';
import { mossAmounts } from '../flora/lib/moss.js?v=3';
import { morphBand } from './land.js?v=7';
import { STATIONS } from './fall.js?v=1';
import * as THREE from 'three';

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
// follows him through the bushes, so whatever leaf or branch comes within a hand's reach of the eye, or of the line from the eye to the
// one it follows, thins out by a fine dither. uClear: the way from the eye to him (metres, in the world), and how near is near
// (vAirWay: the way from the eye to this point, air.js's own)
const CLEAR_GLSL = `
uniform vec4 uClear;
void floraClear() { if (uClear.w <= 0.0) return; vec3 to = uClear.xyz; float t = clamp(dot(vAirWay, to) / max(dot(to, to), 1e-6), 0.0, 1.0), d = distance(vAirWay, to * t);
  if (d < uClear.w && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.55, 1.0, d / uClear.w)) discard; }
`;
// A PLANT THAT IS GATHERED (slice 2, felled.js): the kind's own shader, bark, moss and light with a few lines more, so a tree that falls, its
// stump and the young one in its place look exactly as the tree that stood there. Those lines:
//   - the plant's own height and its own way up are kept for its moss, so none grows on the trunk's side as it tips over;
//   - uFell: how much of the wind it takes (a tree lying down is not blown sideways), and whether the ground holds it up: `uFellG`, the ground's
//     height and its lean across at fall.js STATIONS places along the way it fell from uFellAt; whatever of the crown would be in the ground
//     lies pressed on it instead, spread to the sides, the wood less than the leaves;
//   - uFellLag: the limbs trail behind as it falls and swing on when it strikes (each corner by the wind's own weight on it);
//   - the cut face (cut.js CUT): sawn wood, its rings, its darker middle and its bark, greying with age. The age is a copy's own, 1 and over in
//     its matrix's last number (0 fresh .. 1 weathered)
const GATHER_VERT = `
uniform vec4 uFell, uFellAt; uniform vec3 uFellLag; uniform vec2 uFellG[${STATIONS}]; varying vec4 vFell; varying vec2 vFellQ; float fellDrop = 0.0;
vec3 floraFell(vec3 p, float lean) {
  p += uFellLag * lean; if (uFell.y <= 0.0) return p;
  vec2 d = uFellAt.zw, e = vec2(-d.y, d.x), o = p.xz - uFellAt.xy; float s = dot(o, d), c = dot(o, e), f = clamp((s - uFell.w) / uFell.z, 0.0, ${(STATIONS - 1).toFixed(1)} - 0.001), i0 = floor(f);
  vec2 g = vec2(0.0); for (int i = 0; i < ${STATIONS - 1}; i++) if (float(i) == i0) g = mix(uFellG[i], uFellG[i + 1], f - i0);
  float y = p.y - fellDrop - g.x - c * g.y, soft = aWind.w > 0.9 ? 0.1 : 0.55; if (y >= soft) return p;
  float up = soft * exp((y - soft) / soft) - y; up *= uFell.y; p.y += up; p.xz += e * (c / (abs(c) + 0.6) * min(up * 0.3, 1.8)); return p;
}
`, GATHER_FRAG = `
uniform float uFellPalm; varying vec4 vFell; varying vec2 vFellQ;
float fellH(vec2 p) { p = mod(p, 512.0); vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float fellN(vec2 p) { vec2 i = floor(p), f = p - i; f *= f * (3.0 - 2.0 * f); return mix(mix(fellH(i), fellH(i + vec2(1.0, 0.0)), f.x), mix(fellH(i + vec2(0.0, 1.0)), fellH(i + 1.0), f.x), f.y); }
vec3 fellHex(float r, float g, float b) { return pow(vec3(r, g, b) / 255.0, vec3(2.2)); }
vec3 fellWood(vec2 q, float age, vec3 barkC) {
  float r = length(q), big = fellN(q * 2.3 + 40.0), wob = r + 0.09 * (big - 0.5) + 0.03 * (fellN(q * 7.0 + 9.0) - 0.5), px = max(length(vec2(dFdx(r), dFdy(r))), 1e-4);
  vec3 pale = fellHex(184.0, 150.0, 106.0), heart = fellHex(122.0, 90.0, 66.0), c = mix(heart, pale, smoothstep(0.3, 0.62, wob));
  if (uFellPalm > 0.5) {          // (a palm has no rings: dark bundles of fibre all through it, closest at its edge)
    vec2 g = q * 15.0, i = floor(g); float d = length(fract(g) - 0.5 - 0.3 * (vec2(fellH(i), fellH(i + 7.0)) - 0.5)); c = mix(pale * 0.86, heart * 0.42, (1.0 - smoothstep(0.16, 0.3, d)) * mix(0.35, 0.95, smoothstep(0.2, 0.95, r)) * (1.0 - smoothstep(0.02, 0.06, px)));
  } else {
    float k = wob * 15.0, w = px * 15.0, ring = smoothstep(0.45, 0.95, fract(k)) * smoothstep(1.0, 0.95, fract(k)); c *= 1.0 - 0.38 * ring * (1.0 - smoothstep(0.2, 0.6, w));
    float a = atan(q.y, q.x), sp = abs(fract(a / 6.2832 * 5.0 + 0.35 * big) - 0.5) * r; c *= 1.0 - 0.55 * (1.0 - smoothstep(0.004, 0.004 + 0.012 + px, sp)) * smoothstep(0.95, 0.3, r) * step(0.08, r);          // (a few splits from the middle)
  }
  c *= 0.86 + 0.28 * fellN(vec2(dot(q, vec2(0.8, 0.6)) * 34.0, dot(q, vec2(-0.6, 0.8)) * 3.0));          // (the saw's or the axe's marks, all one way)
  c = mix(c, mix(fellHex(112.0, 101.0, 86.0), fellHex(70.0, 66.0, 48.0), big) * (0.75 + 0.4 * fellN(q * 11.0)), 0.85 * age); c = mix(c, fellHex(66.0, 84.0, 38.0), smoothstep(0.55, 0.8, fellN(q * 4.0 + 3.0) + 0.45 * age - 0.25) * age * 0.8);
  return mix(c, barkC, smoothstep(0.9, 0.94, r + 0.05 * (big - 0.5)));
}
`;
export const STILL = Array.from({ length: STATIONS }, () => new THREE.Vector2());
const one = (s, a, b, n = 1) => { if (s.split(a).length !== n + 1) throw new Error('kinds.js: the library draws its plants another way now (a gathered one: ' + a + ')'); return s.split(a).join(b); };
export class IslandFlora extends Flora {
  // (asked for before any plant is made, else the lines are not there: { clear: true })
  constructor({ clear = false, ...how } = {}) { super(how); this._clear = clear ? { value: new THREE.Vector4(0, 0, 0, 0) } : null; }
  setClear(x, y, z, near) { if (this._clear) this._clear.value.set(x, y, z, near); }
  // the bands (metres from the eye) for a quality's ground steps: [[to, step], ...]
  setSeats(steps) { const U = this._seats || (this._seats = { value: [0, 1, 2].map(() => new THREE.Vector2(1e8, 1e9)) }); U.value.forEach((v, i) => { const b = steps[i] ? morphBand(steps, steps[i][1], 205, 177) : null; v.set(...(b || [1e8, 1e9])); }); }
  _seated(m) {
    if (m.userData.seated) return m; if (!this._seats) this.setSeats([]);
    if (m.vertexShader.split(SEAT_AT).length !== 2) throw new Error('kinds.js: the library places its copies another way now (' + SEAT_AT + ')');
    m.vertexShader = m.vertexShader.replace(SEAT_AT, SEAT_AT + ' floraSeat(m);').replace(/void main\(\) \{/, SEAT_GLSL + 'void main() {');
    if (this._clear) {
      if (m.fragmentShader.split('void main() {').length !== 2 || !m.fragmentShader.includes('#include <fog_pars_fragment>')) throw new Error('kinds.js: the library draws its plants another way now (a clear view, CLEAR_GLSL)');
      m.fragmentShader = m.fragmentShader.replace('void main() {', CLEAR_GLSL + 'void main() { floraClear();'); m.uniforms.uClear = this._clear;
    }
    m.uniforms.uSeat = this._seats; m.userData.seated = true; m.needsUpdate = true; return m;
  }
  materialOf(g) { return this._seated(super.materialOf(g)); }
  _picture(...a) { const p = super._picture(...a); this._seated(p.material); return p; }
  // (each plant grown once: its corners are kept, and a stand made again, for more copies, gets them back in a new shape of its own)
  geometry(id, opts = {}) {
    if (opts.support || typeof id !== 'string') return this._grown(id, opts);
    const key = id + '|' + Object.keys(opts).filter((k) => opts[k] !== undefined && !(k === 'vary' && !opts[k])).sort().map((k) => k + '=' + opts[k]).join(','), kept = (this._kept ||= new Map());
    if (!kept.has(key)) { const g = this._grown(id, opts); kept.set(key, { index: g.index.array, at: Object.entries(g.attributes).map(([k, a]) => [k, a.array, a.itemSize, a.normalized]), data: g.userData, sphere: g.boundingSphere, box: g.boundingBox }); g.dispose(); }
    const o = kept.get(key), g = new THREE.BufferGeometry(); for (const [k, a, n, norm] of o.at) g.setAttribute(k, new THREE.BufferAttribute(a, n, norm)); g.setIndex(new THREE.BufferAttribute(o.index, 1));
    g.userData = { ...o.data }; g.boundingSphere = o.sphere.clone(); g.boundingBox = o.box.clone(); return g;
  }
  // (a plant grown somewhere else, growworker.js: `grown`, and what it wears, `worn`: made into a shape here as any other)
  grow(id, opts = {}) { return opts.grown || super.grow(id, opts); }
  fromGrown(id, { grown, worn, growth }) { const g = super.geometry(id, { grown, growth }), r = this.recipeOf(id); return worn ? this._join(g, super.geometry(r.wears, { grown: worn, growth })) : g; }
  _grown(id, opts) {
    const g = super.geometry(id, opts), r = this.recipeOf(id); if (!r.wears) return g;
    const seed = opts.seed ?? 1; return this._join(g, super.geometry(r.wears, { quality: opts.quality, seed, vary: 0, support: treeSupport(woodOf(r, { seed }), { limbs: false }) }));
  }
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
    v = one(v, 'vH.x = (wp.y - base.y) / sc;', 'vH.x = position.y; vFell = vec4(fellAge, normal.y, step(0.58, aWind.w) * step(aWind.w, 0.68), 0.0); vFellQ = uv;');
    v = one(v, 'if (uWind.z > 0.0) wp.xyz += floraSway(', 'if (uWind.z > 0.0) wp.xyz += uFell.x * floraSway(');
    v = one(v, 'vW = wp.xyz; vN =', 'wp.xyz = floraFell(wp.xyz, aBendA.w * sc); vW = wp.xyz; vN =');
    v = one(v, 'void main() {', GATHER_VERT + 'void main() {');
    f = one(f, 'float a = t.a;', 'float a = vFell.z > 0.5 ? 1.0 : t.a;'); if (f.includes('bN.y')) f = one(f, 'bN.y', 'vFell.y', 2);
    f = one(f, 'mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);', 'mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z); if (vFell.z > 0.5) alb = fellWood(vFellQ, clamp(vFell.x, 0.0, 1.0), mix(vA, vB, 0.4) * 0.8);');
    const m = new THREE.ShaderMaterial({ uniforms: { ...base.uniforms, ...(base.uniforms.uMossK ? { uMossK: { value: base.uniforms.uMossK.value.clone() } } : {}), uFell: { value: new THREE.Vector4(1, 0, 1, 0) }, uFellAt: { value: new THREE.Vector4(0, 0, 1, 0) }, uFellLag: { value: new THREE.Vector3() }, uFellG: { value: STILL }, uFellPalm: { value: k.startsWith('palm') ? 1 : 0 } },
      vertexShader: v, fragmentShader: GATHER_FRAG + f, side: THREE.DoubleSide, fog: true, defines: { ...base.defines } });
    m.alphaToCoverage = base.alphaToCoverage; m.extensions = { derivatives: true }; m.userData.gather = base; kept.set(k, m); return m;
  }
  // how mossy a kind is at a growth (young trees have less)
  mossOf(k, growth) { const [A, l, reach] = mossAmounts(this.recipeOf(k), this.mossSet, growth); return [A, l, reach, 0]; }
  setBarkDepth(n) { super.setBarkDepth(n); if (this._gather) for (const m of this._gather.values()) { m.defines = { ...m.userData.gather.defines }; m.needsUpdate = true; } }
}
