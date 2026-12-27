// THE FIRST BUILDINGS' MODELS (stations.js): the crate, the workbench, the smelter, the trough, the still. Made of what they take: split boards, round logs, stones, rope; the smelter and the
// still are the game's maker's own models (assets/built/: light copies, every triangle as he made it), and so are the tools hanging behind the bench.
//   KINDS[id] = { tall, round, load(): what has to be fetched first, model(foot): an Object3D, y 0 the level it sits at, x across, z deep, its front toward +z }
//     foot: { ground(x, z): how far the ground there lies under that level (0 or less), seed }: legs and footing go down to it, nothing is dug away
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Maker, T, CELL as C, BUILD, lash, solidMaterial } from '../../labs/holo-ui/items.js?v=6';
import { makeTrough } from '../../labs/dino/trough.js?v=3';

const V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2, UP = V(0, 1, 0), DEEP = 0.22;          // (DEEP: how far a leg goes into the ground)
const rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
const along = (a, b) => new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()), V(1, 1, 1));
// a Maker's shape at its true size and place, lit like the island
export function real(m) { const g = m.build(1), s = g.userData.scale, c = g.userData.mid.clone(); g.scale(s, s, s); g.translate(c.x, c.y, c.z); g.computeBoundingSphere(); g.computeBoundingBox(); const o = new THREE.Mesh(g, worn(m.dark ? 'dark' : 'wood')); o.castShadow = o.receiveShadow = true; if (m.dark) o.userData.noLight = true; return o; }
// (split wood out in the weather, and field stones: the lab's fresh colours a little greyer; footing in the ground darker, and not drawn in the light)
const TINT = { wood: '#b4bccb', dark: '#8a8a86' }, tints = {}; export const worn = (k) => (tints[k] ||= (() => { const s = solidMaterial(), m = s.clone(); m.onBeforeCompile = s.onBeforeCompile; m.color.set(TINT[k]); return m; })());
// a split board along x, its middle at (x, y, z): long, wide (z), thick; its edges a little out of true, the grain along it, its ends sawn. turn: about y
export function plank(m, x, y, z, long, wide, thick, seed, { turn = 0, lean = 0, cell = C.wood } = {}) {
  const R = rnd(seed), j = (k) => (R() - 0.5) * k, end = (s) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([w, h]) => V(s * long / 2 + j(0.03), h * thick / 2 + j(h > 0 ? 0.004 : 0.014), w * wide / 2 + j(0.016))), a = end(-1), b = end(1), v = long * 1.1, u = R() * 0.5, w = Math.min(0.9, wide * 1.7), e = Math.max(0.08, thick * 1.5), uv = (k) => [[u, 0], [u, v], [u + k, v], [u + k, 0]];
  m.at(T(x, y, z, 0, turn, lean)); m.quad(a[2], b[2], b[3], a[3], cell, uv(w)); m.quad(a[0], b[0], b[1], a[1], cell, uv(w)); m.quad(a[1], b[1], b[2], a[2], cell, uv(e)); m.quad(a[3], b[3], b[0], a[0], cell, uv(e)); m.quad(b[1], b[0], b[3], b[2], C.rings, [[0.3, 0.45], [0.7, 0.45], [0.7, 0.55], [0.3, 0.55]]); m.quad(a[0], a[1], a[2], a[3], C.rings, [[0.3, 0.45], [0.7, 0.45], [0.7, 0.55], [0.3, 0.55]]); m.end();
}
// a round log from a to b, bark on it, its ends cut
export function round(m, a, b, r0, r1, seed, { ends = [true, true], cell = C.bark, eu = 3 } = {}) {
  const l = a.distanceTo(b), R = rnd(seed), p = R() * 6, n = 9, ring = (r, y) => Array.from({ length: n }, (_, i) => V(Math.cos(-i / n * TAU) * r, y, Math.sin(-i / n * TAU) * r)); m.at(along(a, b)); m.lathe([[r0, 0], [(r0 * 0.6 + r1 * 0.4) * 1.04, l * 0.4], [r1, l]], n, cell, { eu, ev: 2, u: 2, v: Math.max(1, l * 1.6), warp: (t, y) => 1 + 0.05 * Math.sin(t * 2 + p + y * 3) }); if (ends[1]) m.disc(ring(r1, l), V(0, 1, 0), C.rings, 1); if (ends[0]) m.disc(ring(r0, 0), V(0, -1, 0), C.rings, 1); m.end();
}
const under = (places, foot, o) => { const m = new Maker(); m.dark = true; return stones(m, places, foot, o) ? real(m) : null; };
// stones laid under it wherever the ground falls away: at each place, from the level down into the ground
export function stones(m, places, foot, { r = 0.13, top = 0.02 } = {}) { const R = rnd(foot.seed + 77); let k = 0; for (const [x, z] of places) { const deep = -foot.ground(x, z); if (deep < 0.035 && !places.always) continue; for (let y = top - r * 0.5; y > -deep - r * 0.4; y -= r * 1.05) { m.at(T(x + (R() - 0.5) * 0.05, y, z + (R() - 0.5) * 0.05, R() * 3, R() * 6, R() * 3)); m.lump(r * (0.92 + 0.25 * R()), 0, C.stone, foot.seed * 31 + k++, 0.18, [1.15, 0.82, 1]); m.end(); } } return k; }
const around = (r, n, off = 0) => Array.from({ length: n }, (_, i) => [Math.sin((i + off) / n * TAU) * r, Math.cos((i + off) / n * TAU) * r]);

// his models: fetched once, one mesh each, 1 metre across as he made them
const files = new Map(); export const file = (name) => { if (!files.has(name)) files.set(name, new GLTFLoader().loadAsync(new URL(`../assets/built/${name}.glb?v=1`, import.meta.url).href).then((g) => { let o = null; g.scene.updateMatrixWorld(true); g.scene.traverse((q) => { if (q.isMesh) o = q; }); const geo = o.geometry.clone(); if (!(geo.attributes.position.array instanceof Float32Array)) for (const k of ['position', 'normal', 'uv']) { const A = geo.attributes[k]; if (!A) continue; const out = new Float32Array(A.count * A.itemSize); for (let i = 0; i < A.count; i++) for (let j = 0; j < A.itemSize; j++) out[i * A.itemSize + j] = A[['getX', 'getY', 'getZ'][j]](i); geo.setAttribute(k, new THREE.BufferAttribute(out, A.itemSize)); }
  geo.applyMatrix4(o.matrixWorld); geo.computeBoundingBox(); geo.computeBoundingSphere(); const mat = o.material; if (mat.map) mat.map.anisotropy = 4; mat.roughness = 0.92; geo.userData.kept = true; const F = { geo, mat, size: geo.boundingBox.getSize(V(0, 0, 0)) }; kept[name] = F; return F; })); return files.get(name); };
const kept = {}, his = (name, k) => { const F = kept[name], o = new THREE.Mesh(F.geo, F.mat); o.scale.setScalar(k); o.castShadow = o.receiveShadow = true; o.name = name; return o; }, group = (...L) => { const g = new THREE.Group(); g.add(...L.filter(Boolean)); return g; };

// the bench's two tools, each its own thing, for a hand to take up: the grip at its middle, the way it is held along x (the head, the blade toward +x)
export const REST = { hammer: [[-0.52, 0.925, -0.06], [0, 0.5, 0]], saw: [[0.4, 0.912, -0.05], [0, -0.25, 0]] };
export function hammer(s = 1) { const m = new Maker(); m.tube([V(-0.09, 0, 0), V(0.08, 0.004, 0.003), V(0.28, 0.008, 0)], 0.016, 7, C.handle, { v: 2, eu: 3 }); m.at(T(0.25, 0.016, 0)); m.lump(0.062, 1, C.flint, s + 3, 0.12, [0.72, 0.72, 1.35]); m.end(); m.at(T(0.25, 0.014, 0, 0, 0, Math.PI / 2)); lash(m, 0, 0.034, 3, C.cord, 0.018); m.end(); return real(m); }
export function saw(s = 1) { const m = new Maker(), L = [[0.05, 0.045], [0.49, 0.015], [0.49, -0.03], [0.05, -0.055]].map(([x, y]) => V(x, y, 0.0025)), B = L.map((p) => p.clone().setZ(-0.0025)); m.quad(L[3], L[2], L[1], L[0], C.steel); m.quad(B[0], B[1], B[2], B[3], C.steel); m.quad(L[0], L[1], B[1], B[0], C.steel); m.quad(B[3], B[2], L[2], L[3], C.steel); m.at(T(0, -0.005, 0, Math.PI / 2, 0, 0)); plank(m, 0, 0, 0, 0.13, 0.1, 0.026, s + 8, { cell: C.handle }); m.end(); return real(m); }
// THE HEAT IN HIS PICTURES: what is painted as fire (red and not blue) is as bright as `heat` says: 0 dead coals, 1 as he painted it, over 1 it lights up by itself. His shapes and his picture stay as they are
export function hearth(name, k) { const o = his(name, k), heat = { value: 0 }, m = o.material = o.material.clone(); m.onBeforeCompile = (sh) => { sh.uniforms.uHeat = heat; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uHeat;').replace('#include <map_fragment>', '#include <map_fragment>\nfloat fire = smoothstep( 0.12, 0.42, diffuseColor.r - 1.5 * diffuseColor.b - 0.25 * diffuseColor.g ) * smoothstep( 1.7, 2.6, diffuseColor.r / max( 0.02, diffuseColor.g ) ); vec3 burns = diffuseColor.rgb * fire; diffuseColor.rgb *= mix( 1.0, 0.14, fire * ( 1.0 - min( uHeat, 1.0 ) ) );').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += burns * 1.8 * uHeat;'); }; m.customProgramCacheKey = () => 'hearth'; o.userData.heat = heat; return o; }
// THE LAB'S CIRCULAR SAW, the game's maker's own model, as the hand has it: its grip at the middle, the way it cuts -z, its blade on the right, its plate `plate` under the grip and the blade's middle `ahead` of it. null until its file is there
export const CIRC = { k: 0.42, grip: [-0.24, 0.655], plate: 0.203, ahead: 0.2, right: 0.055 };
export function circSaw() { if (!kept.circsaw) { file('circsaw'); return null; } const o = his('circsaw', CIRC.k), g = group(o); o.rotation.y = Math.PI / 2; o.position.set(0, -CIRC.grip[1] * CIRC.k, CIRC.grip[0] * CIRC.k); return g; }
export const SMELT = 1.96, STILL = 1.45;          // (metres for one of his models' units)
export const KINDS = {
  crate: { tall: 0.8, model(foot) {
    const m = new Maker(), s = foot.seed; for (const x of [-0.33, 0.33]) plank(m, x, 0.05, 0, 0.78, 0.1, 0.1, s + 1 + x, { turn: Math.PI / 2, cell: C.handle }); 
    // four boards to a side, a hand's gap of light between them, nailed to a post in each corner; two sides' boards run past the others'
    for (let i = 0; i < 4; i++) { const y = 0.185 + i * 0.16; for (const z of [-0.36, 0.36]) plank(m, 0, y, z, 0.95, 0.032, 0.142, s + i * 9 + (z > 0 ? 3 : 0), { }); for (const x of [-0.445, 0.445]) plank(m, x, y, 0, 0.69, 0.03, 0.142, s + i * 9 + (x > 0 ? 5 : 7), { turn: Math.PI / 2 }); }
    for (const [x, z] of [[-0.4, -0.32], [0.4, -0.32], [-0.4, 0.32], [0.4, 0.32]]) { m.at(T(x, 0.43, z, 0, 0, Math.PI / 2)); plank(m, 0, 0, 0, 0.64, 0.06, 0.06, s + x * 7 + z, { cell: C.handle }); m.end(); } for (const z of [-0.27, -0.09, 0.09, 0.27]) plank(m, 0, 0.772, z, 0.99, 0.172, 0.03, s + 60 + z * 10); for (const x of [-0.3, 0.3]) plank(m, x, 0.8, 0, 0.7, 0.075, 0.028, s + 80 + x, { turn: Math.PI / 2, cell: C.handle });
    for (const x of [-1, 1]) { m.tube([V(x * 0.46, 0.6, -0.15), V(x * 0.52, 0.5, -0.1), V(x * 0.535, 0.46, 0), V(x * 0.52, 0.5, 0.1), V(x * 0.46, 0.6, 0.15)], 0.017, 6, C.rope, { v: 6, eu: 3 }); for (const z of [-0.15, 0.15]) { m.at(T(x * 0.468, 0.6, z)); m.lump(0.03, 0, C.rope, 5, 0.1); m.end(); } }
    // (what the hologram comes out of: a lens from the lab, let into the lid)
    m.lathe([[0.002, 0.787], [0.085, 0.787], [0.085, 0.808], [0.06, 0.82], [0.055, 0.812], [0.002, 0.812]], 16, C.dark, { eu: 4 }); m.disc(Array.from({ length: 16 }, (_, i) => V(Math.cos(-i / 16 * TAU) * 0.052, 0.814, Math.sin(-i / 16 * TAU) * 0.052)), UP, C.panel, 1); return group(real(m), under([[-0.33, -0.3], [0.33, -0.3], [-0.33, 0.3], [0.33, 0.3], [-0.33, 0], [0.33, 0]], foot, { r: 0.1 })); } },

  bench: { tall: 1.0, load: () => file('tools'), model(foot) {
    const m = new Maker(), s = foot.seed, g = (x, z) => foot.ground(x, z) - DEEP; [-0.285, 0.0, 0.285].forEach((z, i) => plank(m, (i - 1) * 0.02, 0.862 + 0.006 * (i % 2), z, 1.9 + 0.05 * (i % 2), 0.264, 0.076, s + i));
    for (const x of [-0.66, 0.66]) plank(m, x, 0.79, 0, 0.8, 0.1, 0.07, s + 9 + x, { turn: Math.PI / 2, cell: C.handle }); const leg = (x, z, i) => round(m, V(x * 1.1, g(x * 1.1, z * 1.12), z * 1.12), V(x, 0.79, z), 0.062, 0.054, s + 20 + i, { ends: [false, false] }); let i = 0; for (const x of [-0.68, 0.68]) for (const z of [-0.29, 0.29]) leg(x, z, i++);
    for (const z of [-0.32, 0.32]) round(m, V(-0.86, 0.27, z * 1.18), V(0.86, 0.255, z * 1.18), 0.034, 0.03, s + 30 + z); for (const x of [-0.72, 0.72]) for (const z of [-0.32, 0.32]) { m.at(T(x, 0.265, z * 1.06)); m.lathe([[0.074, -0.05], [0.082, -0.02], [0.076, 0], [0.083, 0.025], [0.074, 0.05]], 9, C.cord, { u: 5, v: 1, eu: 9, ev: 2 }); m.end(); } for (const z of [-0.14, 0.13]) plank(m, 0.02, 0.32, z, 1.5, 0.24, 0.03, s + 40 + z * 9);
    // behind it two posts and a pole, where the tools hang
    for (const x of [-0.8, 0.8]) round(m, V(x, g(x, -0.44), -0.44), V(x * 0.985, 1.74, -0.43), 0.042, 0.036, s + 50 + x); round(m, V(-0.94, 1.63, -0.385), V(0.94, 1.65, -0.385), 0.032, 0.028, s + 57); for (const x of [-0.79, 0.79]) { m.at(T(x, 1.64, -0.41, Math.PI / 2, 0, 0)); m.lathe([[0.045, -0.055], [0.053, -0.02], [0.047, 0], [0.054, 0.02], [0.045, 0.055]], 8, C.cord, { u: 5, v: 1, eu: 8, ev: 2 }); m.end(); }
    // (boards behind the tools, for them to hang on)
    [1.08, 1.27, 1.46].forEach((y, i) => { m.at(T(0.01 * i, y, -0.415, Math.PI / 2, 0, 0)); plank(m, 0, 0, 0, 1.68 - 0.05 * (i % 2), 0.15, 0.024, s + 70 + i); m.end(); });
    // a stone hammer and a hand saw on the top
    const o = real(m), h = hammer(s), w = saw(s); h.position.set(...REST.hammer[0]); h.rotation.set(...REST.hammer[1]); w.position.set(...REST.saw[0]); w.rotation.set(...REST.saw[1]); const t = his('tools', 0.8); t.position.set(-0.02, 0.86, -0.365); const all = group(o, t, h, w); all.userData.tools = { hammer: h, saw: w }; return all; } },

  smelter: { tall: 1.7, round: true, load: () => file('furnace'), model(foot) { const t = hearth('furnace', SMELT), g = group(t, under([...around(0.84, 16), ...around(0.6, 9, 0.5)], foot, { r: 0.15 })); g.userData.heat = t.userData.heat; return g; } },
  trough: { tall: 0.5, seat: 'middle', model() { return makeTrough(); } },
  still: { tall: 1.2, load: () => file('still'), model(foot) { const t = hearth('still', STILL), g = group(t, under([[-0.45, 0.12], [-0.2, 0.4], [-0.45, -0.3], [-0.1, -0.45], [0.18, -0.2], [0.12, 0.22], [0.52, 0.42], [0.42, 0.2], [0.35, 0.55]], foot, { r: 0.13 })); g.userData.heat = t.userData.heat; return g; } },
};
// (the files of these, asked for before anybody needs them; one that does not come says so when it is needed)
export const ahead = (list) => { for (const k of new Set(list.map((b) => b.kind))) KINDS[k]?.load?.().catch(() => {}); };
// (the still's small figure for the panel, as goodslook.js has the others')
BUILD.still ||= (m) => { m.lathe([[0.1, 0.24], [0.34, 0.34], [0.42, 0.58], [0.3, 0.86], [0.24, 0.92], [0.27, 0.97]], 12, C.rust, { u: 3, v: 2 }); m.lathe([[0.002, 1.02], [0.28, 0.97], [0.31, 0.9]], 12, C.hide, { u: 2, v: 1 }); for (const [x, z] of [[-0.2, 0.2], [0.24, 0.16], [0, -0.26]]) { m.at(T(x, 0.12, z)); m.lump(0.15, 0, C.stone, 3 + x * 9, 0.15, [1, 0.8, 1]); m.end(); } m.tube([V(0.05, 1.02, 0.1), V(0.24, 0.8, 0.44), V(0.36, 0.6, 0.64)], 0.035, 7, C.leaf, { v: 2, eu: 3 }); m.at(T(0.38, 0, 0.66)); m.lathe([[0.08, 0], [0.17, 0.16], [0.15, 0.32], [0.09, 0.4], [0.11, 0.44]], 10, C.rust, { u: 2, v: 1 }); m.end(); };
