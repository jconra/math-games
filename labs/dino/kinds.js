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
import { morphBand } from './land.js?v=7';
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
  if (d < uClear.w && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > smoothstep(0.35, 1.0, d / uClear.w)) discard; }
`;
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
  _grown(id, opts) {
    const g = super.geometry(id, opts), r = this.recipeOf(id); if (!r.wears) return g;
    const seed = opts.seed ?? 1, v = super.geometry(r.wears, { quality: opts.quality, seed, vary: 0, support: treeSupport(woodOf(r, { seed }), { limbs: false }) }), n = g.attributes.position.count, m = v.attributes.position.count;
    for (const k of Object.keys(g.attributes)) { const a = g.attributes[k], b = v.attributes[k], o = new a.array.constructor(a.array.length + b.array.length); o.set(a.array); o.set(b.array, a.array.length); g.setAttribute(k, new THREE.BufferAttribute(o, a.itemSize, a.normalized)); }
    const ia = g.index.array, ib = v.index.array, idx = new (n + m > 65535 ? Uint32Array : Uint16Array)(ia.length + ib.length); idx.set(ia); for (let i = 0; i < ib.length; i++) idx[ia.length + i] = ib[i] + n;
    g.setIndex(new THREE.BufferAttribute(idx, 1)); g.userData.plant.triangles += v.userData.plant.triangles; g.userData.plant.vertices += m; v.dispose(); return g;
  }
}
