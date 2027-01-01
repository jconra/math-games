// TREES THAT ARE FELLED, THEIR STUMPS, AND THE YOUNG TREES THAT GROW IN THEIR PLACE (Mathozoic Island, slice 2), drawn. The rules are gather.js's,
// the fall fall.js's, the cut cut.js's, the shader kinds.js's (gatherMaterial). The game's maker's standing rule holds all through: nothing
// switches on or off in view.
//   - the tree that stood is taken out of the forest (plants.js setDown) in the very frame its two halves are drawn in its place: the same
//     triangles, the same bark, size, turn and shade, so nothing is seen to change until it tips. If it was a flat picture by then (far
//     off), the picture hands over to them by the same fine dither a tree walked up to does, in the first moments, while it hardly leans;
//   - the stump is that tree's own foot. It weathers, and long after rots down into the ground, inside the young tree by then;
//   - the young tree comes up out of the stump's top as a shoot, and is the Flora Library's own plant of that kind at that age, grown off
//     the page's thread (growworker.js) in STEPS steps, a little bigger every moment between them. It goes over to its next step while
//     it is not looked at, or by the fine dither; standing small on the screen it is its kind's far picture at its own size;
//   - grown, it hands back to the forest's own tree, the same one that stood there before;
//   - what somebody PLANTED (gather.js `sown`, planted.js) grows by the very same steps, but out of the bare earth and with no stump, a bush as well as a tree;
//   - a tree an axe is at (cutOf(kind).open) is drawn as its two halves already, the upper one with the notch cut into it (notch.js): its floor is the
//     stump's own top, its roof goes over with the trunk. Healed (the notch cut to nothing), or as far off as a picture, it is the forest's again.
//   const G = makeFelled({ L, plants, group, renderer, store, heightAt, onTrouble })
//   G.cutOf(kind, spot.hi)  its shapes cut in two; hi: how many steps higher than on level ground (spotOf). G.upOf(spot)  metres from its foot to the cut
//   const O = G.cutOf(kind, hi).open(G.spotOf(n), b)     the tree n with an axe at it from bearing b (0 is +z, a quarter turn +x), or null. O.front: metres from the trunk's middle to its
//                                                    bark there; O.cut(depth, tall) the notch so deep, and so tall at the bark, metres; O.close() no notch any more
//   G.fell(n, way) -> the fall's handle or null; G.clear(n); G.update(dt, camera, frustum); G.near(x, z, r, out); G.ready() (all the young ones wanted grown)
import * as THREE from 'three';
import { DAYS, WOOD, STEPS, treeId, givesWood, growthAt, stepOf, stepGrowth, stumpDown, stumpGrey, sownUp } from './gather.js?v=6';
import { cutPlant, HIGHER, stepsUp } from './cut.js?v=3';
import { makeNotch } from './notch.js?v=2';
import { planFall } from './fall.js?v=1';
import { STILL } from './kinds.js?v=10';
import { TRUNK_SHARE } from './jungle.js?v=11';
import { sizeShare, woodOf } from '../flora/lib/grow.js?v=50';
import { makeBits } from './bits.js?v=1';

const CUT_UP = { fig: 0.85 }, cutAt = (k, hi = 0) => (CUT_UP[k] || 0.5) + hi * HIGHER;          // (metres up a tree of its kind's usual size: where it is cut through, a small tree lower; a fig over its spreading roots)
// (hi: steps higher, for one on a steep bank: cut.js stepsUp)
const FADE = 0.4, TAKE = 1.8, TURN_OVER = 2.6;          // (seconds: a far picture to the tree that falls; a fallen tree taken away; a young tree to its next step)
const PICTURE = [16, 21];          // (pixels tall on the screen: a young tree is its kind's far picture under the first, itself over the second)
const STUMP_PX = [1, 2.5];          // (a stump sinks away where it would stand this few pixels)
const CROWN_LIFT = { palm: 0.02, palmTall: 0.02 };          // (how much of a crown's half width holds the end of the trunk up: a palm's fronds, hardly)

// one shape drawn many times by a kind's gathered material: laid out anew whenever asked, never more copies than there are
class Batch {
  constructor(G, kind, geometry, { height, moss = null, mid = [0, 0, 1] }) { this.G = G; this.kind = kind; this.g = geometry; this.height = height; this.moss = moss; this.mid = mid; this.rise = [0, 0, 0, 1]; this.fell = null; this.cap = 0; this.n = 0; this.mesh = null; this.room(8); }
  room(cap) {
    const old = this.mesh, vary = new Float32Array(cap * 4); if (old) { vary.set(this.vary); this.G.group.remove(old); letGo(old); }
    // (its own list of copies on the same corners: what is on the graphics card stays there)
    const g = new THREE.BufferGeometry(); for (const k in this.g.attributes) if (k !== 'aVary') g.setAttribute(k, this.g.attributes[k]); g.setIndex(this.g.index); g.setAttribute('aVary', new THREE.InstancedBufferAttribute(vary, 4));
    const m = new THREE.InstancedMesh(g, this.G.flora.gatherMaterial(this.kind), cap); if (old) { m.instanceMatrix.array.set(old.instanceMatrix.array); }
    m.frustumCulled = false; m.count = this.n; m.name = 'gathered ' + this.kind; m.onBeforeRender = () => this.G.set(this); m.onAfterRender = this.G.still; this.vary = vary; this.cap = cap; this.mesh = m; this.G.group.add(m);
  }
  begin() { this.n = 0; }
  // M: 16 numbers; s: the spot (its seat and shade); w: the dither (flora.js: over 0 the whole one's share gone, under 0 its complement); age: 0 .. 1
  add(M, s, w = 0, age = 0) {
    if (this.n >= this.cap) this.room(this.cap * 2); const i = this.n++, A = this.mesh.instanceMatrix.array, o = i * 16; A.set(M, o); A[o + 3] = s.seat[0]; A[o + 7] = s.seat[1]; A[o + 11] = s.seat[2]; A[o + 15] = 1 + age;
    this.vary[i * 4] = s.look[0]; this.vary[i * 4 + 1] = s.look[1]; this.vary[i * 4 + 2] = s.look[2]; this.vary[i * 4 + 3] = w;
  }
  free() { this.G.group.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.dispose(); }          // (and its corners off the graphics card with it)
  end() { const m = this.mesh; m.count = this.n; m.visible = this.n > 0 && this.G.on; m.instanceMatrix.needsUpdate = true; m.geometry.attributes.aVary.needsUpdate = true; }
}
// (a mesh let go without its shape's corners, which others are drawn from)
function letGo(m) { const g = m.geometry; for (const k of Object.keys(g.attributes)) if (k !== 'aVary') g.deleteAttribute(k); g.index = null; g.dispose(); m.dispose(); }

const wornOf = ({ id, leaf }) => ({ id, leaf });
export { Batch };
export function makeFelled({ L, plants, group, renderer, store, heightAt, onTrouble = () => {} }) {
  const flora = plants.flora, M4 = new THREE.Matrix4(), N4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), ball = new THREE.Sphere();
  const still = () => { flora.uniforms.uRise.value.set(0, 0, 0, 1); }, G = { group, flora, on: true, set, still, camera: null }, bits = makeBits({ flora }); group.add(bits.points);
  // ---- the numbers a mesh is drawn with, set as it is drawn (its kind's material is shared) ----
  function set(b) {
    const m = flora.gatherMaterial(b.kind), U = m.uniforms, f = b.fell; flora.uniforms.uTint.value.setRGB(1, 1, 1); flora.uniforms.uRise.value.fromArray(b.rise);
    if (f) { U.uFell.value.set(f.wind, f.ground, f.F.step1, f.F.s0); U.uFellAt.value.set(f.F.foot[0], f.F.foot[2], f.F.dx, f.F.dz); U.uFellLag.value.fromArray(f.lag); U.uFellG.value = f.high; } else { U.uFell.value.set(1, 0, 1, 0); U.uFellLag.value.set(0, 0, 0); U.uFellG.value = STILL; } U.uFellRipe.value = b.ripe ? 1 : 0; U.uFellMid.value.fromArray(b.mid);
    if (U.uMossK && m.userData.gather.uniforms.uMossK) { if (b.moss != null) U.uMossK.value.fromArray(flora.mossOf(b.kind, b.moss)); else U.uMossK.value.copy(m.userData.gather.uniforms.uMossK.value); }
    m.uniformsNeedUpdate = true;
  }
  // ---- the shapes: a kind's tree cut in two, by the plants' fineness now ----
  const cuts = new Map(), wood = new Map(), steps = new Map();
  const shape = ({ index, at }, like) => { const g = new THREE.BufferGeometry(); for (const k in at) g.setAttribute(k, new THREE.BufferAttribute(at[k].array, at[k].size, like.attributes[k].normalized)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g; };
  function cutOf(k, hi = 0) {
    const { quality, seed } = plants.form(k), key = k + '|' + quality + (hi ? '|' + hi : ''); if (cuts.has(key)) { const C = cuts.get(key); C.asked = performance.now(); return C; }
    const g = flora.geometry(k, { quality, seed }), at = {}; for (const n in g.attributes) at[n] = { array: g.attributes[n].array, size: g.attributes[n].itemSize };
    const up = cutAt(k, hi), c = cutPlant({ index: g.index.array, at }, up), height = g.userData.plant.height;
    const mid = [c.face.x, c.face.z, 1 / (c.face.r || 1)], C = { key, kind: k, hi, asked: performance.now(), mid, quality, up, face: c.face, height, parts: c.above, above: shape(c.above, g), stump: new Batch(G, k, shape(c.below, g), { height: up, mid }), whole: null, fallers: [], open: (s, b) => open(C, s, b) };
    C.free = () => { for (const b of [C.stump, C.whole, ...C.fallers]) if (b) { b.free(); used.delete(b); } cuts.delete(key); };
    C.wholeOf = () => (C.whole ||= new Batch(G, k, g, { height })); cuts.set(key, C); return C;
  }
  // (a kind's trunk as grown, in its own frame: where it lies when it is down)
  function trunkOf(k) { if (!wood.has(k)) { const all = woodOf(flora.recipeOf(k), { seed: plants.form(k).seed }), t = all.filter((a) => a.level === 0).sort((a, b) => b.rad[0] - a.rad[0])[0]; let from = 1e9; for (const a of all) if (a.level === 1) from = Math.min(from, a.pts[0][1]); wood.set(k, { pts: t.pts, rad: t.rad, crownFrom: Math.min(from, t.pts[t.pts.length - 1][1]) }); } return wood.get(k); }
  // ---- the young tree's steps, grown by the worker ----
  let worker = null, nextJob = 1; const jobs = new Map(); let idle = [];
  // (the plants' fineness turned: a step is grown anew, and drawn as it was until it is)
  function stepBatch(k, i) {
    const { quality, seed } = plants.form(k), key = k + '|' + i; let rec = steps.get(key); if (rec && rec.quality === quality) return rec.batch;
    if (!rec) steps.set(key, rec = { batch: null, growth: stepGrowth(i) }); rec.quality = quality;
    if (!worker) { worker = new Worker(new URL('./growworker.js?v=3', import.meta.url), { type: 'module' }); worker.onmessage = (e) => grownNow(e.data); worker.onerror = (e) => onTrouble('A young tree could not be grown: ' + (e.message || 'its worker did not start')); }
    const id = rec.id = nextJob++, r = flora.recipeOf(k); jobs.set(id, { k, rec }); worker.postMessage({ id, recipe: r, worn: r.wears ? wornOf(flora.recipeOf(r.wears)) : null, seed, quality, growth: rec.growth, uv: flora.layout.uv }); return rec.batch;
  }
  function grownNow(m) {
    const j = jobs.get(m.id); jobs.delete(m.id);
    if (m.trouble) onTrouble('A young tree could not be grown: ' + m.trouble); else if (j.rec.id === m.id) { const g = flora.fromGrown(j.k, { grown: m.grown, worn: m.worn, growth: j.rec.growth }); if (j.rec.batch) { used.delete(j.rec.batch); j.rec.batch.free(); } j.rec.batch = new Batch(G, j.k, g, { height: g.userData.plant.height, moss: j.rec.growth }); dirty = true; }
    if (!jobs.size) { const go = idle; idle = []; for (const f of go) f(); }
  }
  // ---- the kind's own far picture, for young trees far off and for a hand-over ----
  const pics = new Map(), noPic = (k) => { const p = pics.get(k); if (p) { group.remove(p.m); p.m.disposeField(); p.m.dispose(); pics.delete(k); } };
  function picOf(k) {
    const old = pics.get(k); if (old && old.n < old.cap) return old; const cap = old ? old.cap * 2 : 8, m = plants.kinds.get(k).s.pictureField(cap), n = old ? old.n : 0;
    if (old) { m.instanceMatrix.array.set(old.m.instanceMatrix.array); m.userData.vary.set(old.m.userData.vary); noPic(k); } m.count = 0; m.name = 'gathered far ' + k; group.add(m); const p = { m, cap, n }; pics.set(k, p); return p;
  }
  plants.onBuilt.push((k) => { noPic(k); dirty = true; });
  // ---- the places ----
  const spots = new Map(); let laid = -1, dirty = true;
  function spotOf(n) {
    let s = spots.get(n); if (s && s.laid === plants.laidOut) return s; const f = plants.spot(n); if (!f) { if (s) return plants.busy ? s : null; return null; }
    const V = [0, 0, 0]; plants.kinds.get(f.kind).s.lookOf(V, 0, f.tint); const was = s; s = { ...f, laid: plants.laidOut, hi: was && was.x === f.x && was.z === f.z && was.size === f.size && was.y === f.y ? was.hi : hiOf(f), look: V, step: was ? was.step : -1, from: -1, mix: 1, grow: was ? was.grow : 0 }; spots.set(n, s); return s;
  }
  // (how many steps higher than on level ground it is cut)
  function hiOf(f) { if (!givesWood(f.kind) || !(f.size > 0)) return 0; const r = trunkOf(f.kind).rad[0] * 1.2 * f.size; let top = -Infinity; for (let a = 0; a < 8; a++) top = Math.max(top, heightAt(f.x + Math.sin(a * Math.PI / 4) * r, f.z + Math.cos(a * Math.PI / 4) * r)); return stepsUp(top - f.y, f.size, cutAt(f.kind)); }
  const upOf = (s) => cutAt(s.kind, s.hi) * s.size;
  const placed = (s, size, drop = 0) => M4.compose(P3.set(s.x, s.y - drop, s.z), Q.setFromAxisAngle(UP, s.turn), S3.setScalar(size)).elements;
  // ---- a tree an axe is at ----
  const opened = new Map(), DEEP_TALL = 0.36; let dim = null;          // (the tallest a notch is, metres)
  const dimOf = () => (dim ||= Object.assign(new THREE.MeshBasicMaterial({ color: 0x0a0704, transparent: true, vertexColors: true, depthWrite: false, side: THREE.DoubleSide, fog: false }), { polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }));
  function open(C, s, b) {
    if (store.trees.has(s.n) || !(s.size > 0)) return null; if (opened.has(s.n)) return opened.get(s.n);
    const c = Math.cos(s.turn), k = Math.sin(s.turn), x = Math.sin(b), z = Math.cos(b), N = makeNotch(C.parts, { face: C.face, up: C.up, way: [x * c - z * k, x * k + z * c], top: DEEP_TALL / s.size });
    const g = new THREE.BufferGeometry(); for (const q in N.at) g.setAttribute(q, new THREE.BufferAttribute(N.at[q].array, N.at[q].size, C.above.attributes[q].normalized)); g.setIndex(new THREE.BufferAttribute(N.index, 1));
    // (the light the notch's floor does not get, under the trunk: a shade laid on it, gone as the trunk lifts off it)
    const shade = new THREE.Mesh(new THREE.BufferGeometry(), dimOf().clone()); shade.name = 'a notch in the shade'; shade.matrixAutoUpdate = false; shade.frustumCulled = false; shade.visible = false;
    const O = { n: s.n, C, s, b: null, N, shade, depth: 0, tall: 0, used: 0, away: false, out: false, falling: false, front: N.front * s.size, cut, close: () => { if (!O.falling && opened.get(O.n) === O) { cut(0, 0); O.free(); } }, free, stand, dimmed };
    // it goes over from the forest's own to the two halves, or back, in one and the same frame
    function stand(on) {
      if (on === O.out) return; O.out = on; plants.setDown(O.n, on); dirty = true; if (on && !O.b) { O.b = new Batch(G, C.kind, g, { height: C.height, mid: C.mid }); group.add(shade); O.b.mesh.geometry.setDrawRange(0, O.used); } O.b.begin(); if (on) O.b.add(placed(O.s, O.s.size), O.s); O.b.end(); shade.visible = on && G.on;
      if (on) { const S = C.stump; if (!used.has(S)) { S.begin(); used.add(S); } S.add(placed(O.s, O.s.size), O.s, 0, 0); S.end(); shade.matrix.copy(placedM()); shade.matrixWorldNeedsUpdate = true; }
    }
    const placedM = () => { placed(O.s, O.s.size); return M4; };
    function cut(depth, tall) {
      if (O.falling || opened.get(O.n) !== O) return; depth = Math.max(0, depth); if (depth === O.depth && tall === O.tall) return; O.depth = depth; O.tall = tall; if (!(depth > 0)) { stand(false); return; }
      const n = O.used = N.set(depth / O.s.size, Math.min(tall, DEEP_TALL) / O.s.size), part = (A, from, to) => { A.updateRange.offset = from; A.updateRange.count = to - from; A.needsUpdate = true; };
      for (const q in g.attributes) { const A = g.attributes[q]; part(A, N.from * A.itemSize, N.corners * A.itemSize); } part(g.index, N.fixed, n); if (O.b) O.b.mesh.geometry.setDrawRange(0, n); if (!O.away) stand(true);
      const T = N.floor(), P = new Float32Array(T.length), K = new Float32Array(T.length / 3 * 4); for (let i = 0; i < T.length / 3; i++) { P[i * 3] = T[i * 3]; P[i * 3 + 1] = C.up + 0.002; P[i * 3 + 2] = T[i * 3 + 1]; K.set([1, 1, 1, 0.1 + 0.68 * Math.pow(1 - T[i * 3 + 2], 1.1)], i * 4); }
      shade.geometry.dispose(); shade.geometry = new THREE.BufferGeometry(); shade.geometry.setAttribute('position', new THREE.BufferAttribute(P, 3)); shade.geometry.setAttribute('color', new THREE.BufferAttribute(K, 4));
    }
    function dimmed(k) { shade.material.opacity = k; shade.visible = k > 0.01 && G.on && O.out; }
    function free() { opened.delete(O.n); if (O.b) O.b.free(); g.dispose(); group.remove(shade); shade.geometry.dispose(); shade.material.dispose(); }
    opened.set(s.n, O); return O;
  }
  // (each time the plants are looked over: a far one is the forest's, picture and all; the land may have been planted anew under it)
  function lookAtOpened(camera) {
    for (const O of opened.values()) { const s = spotOf(O.n); if (!s) continue; O.away = plants.asPicture(s, camera) > 0; if (s !== O.s) { if (O.out) O.stand(false); O.s = s; } O.stand(O.depth > 0 && !O.away); }
  }
  // ---- felling ----
  const falls = new Map();
  function fell(n, way) {
    if (store.trees.has(n) || !way || !(Math.hypot(way[0], way[1]) > 0)) return null; const s = spotOf(n); if (!s || !givesWood(s.kind)) return null;
    const C = cutOf(s.kind, s.hi), T = trunkOf(s.kind), size = s.size, m = placed(s, size), world = (x, y, z) => { P3.set(x, y, z).applyMatrix4(M4); return [P3.x, P3.y, P3.z]; }, M = Float32Array.from(m);
    const cut = [...world(C.face.x, C.up, C.face.z), C.face.r * size], trunk = []; T.pts.forEach((p, i) => { if (p[1] > C.up) trunk.push([...world(...p), T.rad[i] * size]); }); if (!trunk.length) trunk.push([...world(...T.pts[T.pts.length - 1]), T.rad[T.rad.length - 1] * size]);
    const crownR = Math.min(flora.recipeOf(s.kind).crown?.r?.[0] ?? 3, 9) * size, F = planFall({ trunk, cut, way, ground: heightAt, height: s.height, crown: { r: crownR, from: T.crownFrom * size, lift: CROWN_LIFT[s.kind] ?? 0.1 } });
    // (one of its kind's falling shapes that is not in use, or one more)
    const O = opened.get(n) || null, mine = O && O.out; if (O && !mine) O.close(); let b = mine ? O.b : C.fallers.find((q) => !q.fell); if (!b) { b = new Batch(G, s.kind, C.above, { height: C.height, mid: C.mid }); C.fallers.push(b); }
    const far = G.camera ? plants.asPicture(s, G.camera) : 0, f = { n, s, b, F, M, size, crownR, wind: 1, ground: 1, lag: [0, 0, 0], high: Array.from({ length: F.high.length / 2 }, (_, i) => new THREE.Vector2(F.high[i * 2], F.high[i * 2 + 1])), far: mine ? 0 : far, open: mine ? O : null, t: 0, q: 0, qv: 0, going: -1, goes: TAKE };
    b.fell = f; if (mine) { O.falling = true; opened.delete(n); } falls.set(n, f); store.fell(n); plants.setDown(n, true); dirty = true;
    const h = { id: treeId(n), kind: s.kind, height: s.height, x: s.x, z: s.z, way: [F.dx, F.dz], state: 'falling', lies: null };
    h.hit = new Promise((go) => { f.onHit = go; }); h.down = new Promise((go) => { f.onDown = go; }); h.gone = new Promise((go) => { f.onGone = go; }); f.h = h; place(f); return h;
  }
  function place(f) { const w = f.going >= 0 ? Math.min(0.999, f.going) : f.far * Math.max(0, 1 - f.t / FADE); N4.fromArray(f.F.matrix()).multiply(M4.fromArray(f.M)); if (f.sink) N4.elements[13] -= f.sink; f.b.begin(); f.b.add(N4.elements, f.s, w); f.b.end(); f.b.mesh.visible = G.on && f.going < 0.999; }
  // the fallen tree is taken away: it thins out to nothing by the fine dither while it settles into the ground
  function clear(n, secs = TAKE) { const f = falls.get(n); if (!f) return null; if (f.going < 0) { f.going = 0; f.goes = Math.max(0.1, secs); if (f.h.state === 'falling') { f.F.end(); } f.h.state = 'going'; } return f.h.gone; }
  function stepFall(f, dt) {
    const F = f.F, was = F.state, w0 = F.speed; f.t += dt; F.step(dt);
    // (the limbs trail behind as it goes, and swing on past when it strikes: one spring for them all)
    const want = -F.speed * 0.75, steps = Math.max(1, Math.ceil(dt / 0.01)), d = dt / steps; for (let i = 0; i < steps; i++) { f.qv += ((want - f.q) * 34 - f.qv * 4.2) * d; f.q += f.qv * d; } const a = F.angle, tx = Math.cos(a), ty = -Math.sin(a); f.lag[0] = F.dx * tx * f.q; f.lag[1] = ty * f.q; f.lag[2] = F.dz * tx * f.q;
    f.wind = 0.15 + 0.85 * Math.max(0, 1 - a / 0.6); if (f.open) f.open.dimmed(Math.max(0, 1 - a / 0.35));
    if (was === 'falling' && F.state !== 'falling') { f.h.state = 'landing'; land(f); f.onHit(f.h); }
    if (F.state === 'down' && f.going < 0 && f.h.state !== 'down' && Math.abs(f.qv) < 0.6) { f.h.state = 'down'; f.h.lies = F.lies(); f.onDown(f.h.lies); }
    if (f.going >= 0) { f.going += dt / f.goes; f.sink = 0.5 * f.size * f.going * f.going; if (f.going >= 1) { f.h.state = 'gone'; if (!f.h.lies) f.h.lies = F.lies(); f.onDown(f.h.lies); f.onHit(f.h); f.onGone(f.h); f.b.fell = null; f.b.begin(); f.b.end(); if (f.open) f.open.free(); falls.delete(f.n); return; } }
    place(f);
  }
  // ITS STUMP TAKEN OUT (island.js clear.stump): it sinks into the ground in DIG seconds, whatever was coming up out of it with it, and nothing grows there again -> what it was, or null (no stump of that number)
  const DIG = 0.7, digs = new Map();
  function grub(n) { const s = store.trees.has(n) && !digs.has(n) && !(falls.has(n) && falls.get(n).going < 0 && falls.get(n).h.state !== 'down') ? spotOf(n) : null; if (!s) return null; const C = cutOf(s.kind, s.hi); if (falls.has(n)) clear(n); digs.set(n, 0); dirty = true; return { x: s.x, y: s.y, z: s.z, r: C.face.r * s.size, height: C.up * s.size, kind: s.kind }; }
  // leaves and dust thrown up where it strikes
  function land(f) { bits.thud({ F: f.F, s: f.s, crown: f.crownR, from: trunkOf(f.s.kind).crownFrom * f.size, leaf: flora.recipeOf(f.s.kind).leaf, speed: f.F.strike }); }
  // (NOTHING GROWS BACK WHERE A FENCE STANDS (the game's maker; `held`, set by island.js: is this spot one of those): there a stump stays a stump, and a young tree already up goes back into it, the way it
  // came, in a few seconds; with the fence gone it begins again from the stump)
  const HOLD = { at: null }, KEPT = DAYS.stump * 0.98, kept = new Set(); function keepDown(n, dt) { const age = store.age(n); if (age <= KEPT) return kept.add(n); const to = kept.has(n) ? KEPT : Math.max(KEPT, age - dt * DAYS.grown / 6); store.trees.set(n, store.now - to); if (to > KEPT) busyMix = true; else kept.add(n); }
  // (all that grows: what was felled, each on its stump, and what was planted and is not grown yet, with its record: gather.js)
  function* growing() { for (const [n] of store.trees) yield [n, null]; for (const r of store.sown.values()) if (!r.up) yield [r.n, r]; }
  // (a whole one of a kind, for the last hand-over to the forest's: the shape the tree was cut from, or for something planted the kind's own)
  const wholes = new Map(); function wholeOf(k, own) { if (!own) return cutOf(k).wholeOf(); const { quality, seed } = plants.form(k), had = wholes.get(k); if (had && had.quality === quality) return had.b; if (had) { used.delete(had.b); had.b.free(); } const g = flora.geometry(k, { quality, seed }), b = new Batch(G, k, g, { height: g.userData.plant.height }); wholes.set(k, { b, quality }); return b; }
  // ---- the stumps and the young trees, laid out again when the island's clock has moved a little, the eye has, or one is going over ----
  let at = [1e9, 0, 0], last = -1, busyMix = false; const used = new Set();
  function layout(dt, camera, frustum) {
    const e = camera.position, days = store.now, moved = Math.hypot(e.x - at[0], e.y - at[1], e.z - at[2]); if (laid !== plants.laidOut) { laid = plants.laidOut; dirty = true; } if (opened.size) lookAtOpened(camera);
    if (!dirty && !busyMix && !falls.size && moved < 0.5 && Math.abs(days - last) < 0.0003) return; dirty = false; at = [e.x, e.y, e.z]; last = days; busyMix = false;
    for (const b of used) b.begin(); for (const p of pics.values()) p.n = 0; const now = new Set(), S0 = plants.kinds.get(WOOD[0]).s, fpx = S0.fpx(camera), done = [];
    const add = (b, ...a) => { if (!now.has(b)) { now.add(b); if (!used.has(b)) { b.begin(); used.add(b); } } b.add(...a); };
    const pic = (s, share, w) => { const p = picOf(s.kind), i = p.n++, A = p.m.instanceMatrix.array; p.m.place(i, s.x, s.y, s.z, s.turn, s.size * share, s.tint); A[i * 16 + 3] = s.seat[0]; A[i * 16 + 7] = s.seat[1]; A[i * 16 + 11] = s.seat[2]; p.m.userData.vary[i * 4 + 3] = w; };
    for (const O of opened.values()) if (O.out) { O.C.stump.rise = [0, 0, 0, O.C.up]; add(O.C.stump, placed(O.s, O.s.size), O.s, 0, 0); }          // (its foot)
    for (const [n, own] of growing()) {
      const s = spotOf(n); if (!s) continue; const dig = digs.has(n) ? digs.get(n) + dt / DIG : 0; if (dig) { busyMix = true; if (dig >= 1) { digs.delete(n); store.grub(n); spots.delete(n); continue; } digs.set(n, dig); } if (!own && HOLD.at && HOLD.at(s.x, s.z)) keepDown(n, dt); const age = own ? store.now - own.at : store.age(n), g = own ? store.sprout(n) : growthAt(age), f = falls.get(n), r = flora.recipeOf(s.kind), d = Math.hypot(s.x - e.x, s.y + 1 - e.y, s.z - e.z);
      // the stump (while a far tree's picture is handing over, that much of it)
      if (!own) { const C = cutOf(s.kind, s.hi), sunk = stumpDown(g), hand = f && f.going < 0 ? f.far * Math.max(0, 1 - f.t / FADE) : 0; C.stump.rise = [fpx / STUMP_PX[1], fpx / STUMP_PX[0], 1, C.up];
      if (sunk < 1) add(C.stump, placed(s, s.size, Math.max(sunk, dig * dig) * (C.up * 1.15 + C.face.r * 0.3) * s.size), s, hand, stumpGrey(age)); if (hand > 0) { pic(s, 1, -(1 - hand)); busyMix = true; } }
      if (g <= 0) continue; if (f && f.going < 0) clear(n);          // (a fallen tree nobody took is gone when the shoot comes up)
      // the young tree: its height now, and the step it is drawn at
      const share = sizeShare(r, g), tall = share * s.height, out = own ? sownUp(age) : 1, drop = Math.max(1 - out, dig * dig) * (tall + 0.03); if (out < 1) busyMix = true; const px = tall * fpx / Math.max(1, d), asPic = Math.min(1, Math.max(0, (PICTURE[1] - px) / (PICTURE[1] - PICTURE[0])));
      ball.center.set(s.x, s.y + tall / 2, s.z); ball.radius = tall * 0.8 + 1; const seen = px > PICTURE[1] && frustum.intersectsSphere(ball), last = STEPS.length - 2;
      if (g >= 1) {
        // (grown: over to the very tree that stood here, then that one back into the forest)
        if (!seen || s.step < 0) { done.push(n); continue; }
        s.grow = Math.min(2, s.grow + dt / TURN_OVER); busyMix = true; const pf = plants.asPicture(s, camera), W = wholeOf(s.kind, own), b = stepBatch(s.kind, s.step);
        if (s.grow < 1) { if (b) add(b, placed(s, s.size / sizeShare(r, stepGrowth(s.step))), s, s.grow); add(W, placed(s, s.size), s, -(1 - s.grow)); }
        else { const k = pf * (s.grow - 1); add(W, placed(s, s.size), s, k); if (k > 0) pic(s, 1, -(1 - k)); if (s.grow >= 2 || pf === 0) done.push(n); } continue;
      }
      if (asPic < 1) {
        const want = stepOf(g), far = !seen || asPic > 0.5; if (want < last && g > STEPS[want] + 0.6 * (STEPS[want + 1] - STEPS[want])) stepBatch(s.kind, want + 1);          // (its next step grown in good time)
        if (s.from < 0 && s.step !== want) { const b = stepBatch(s.kind, want); if (b) { if (s.step < 0 || far) s.step = want; else if (g > STEPS[want] + 0.12 * (STEPS[want + 1] - STEPS[want]) || want < s.step) { s.from = s.step; s.step = want; s.mix = 0; } } }
        if (s.step >= 0) {
          const draw = (i, w) => { const b = stepBatch(s.kind, i); if (b) { add(b, placed(s, s.size * share / sizeShare(r, stepGrowth(i)), drop), s, w); } };
          if (s.from >= 0) { s.mix += dt / TURN_OVER; busyMix = true; if (s.mix >= 1 || far) s.from = -1; }
          if (s.from >= 0) { draw(s.from, s.mix); draw(s.step, -(1 - s.mix)); } else draw(s.step, asPic);
        }
      }
      if (asPic > 0) pic(s, share, asPic < 1 && s.step >= 0 ? -(1 - asPic) : 0);
    }
    for (const b of [...used]) { b.end(); if (!now.has(b)) used.delete(b); } for (const p of pics.values()) { p.m.count = p.n; p.m.visible = p.n > 0 && G.on; p.m.placed(); }
    if (cuts.size > WOOD.length) for (const [, C] of cuts) if ((C.quality !== plants.form(C.kind).quality || (C.hi && !now.has(C.stump) && performance.now() - C.asked > 120000)) && !C.fallers.some((b) => b.fell) && ![...opened.values()].some((O) => O.C === C)) C.free();          // (the shapes of a fineness gone by, and of a bank left long ago)
    for (const n of done) { spots.delete(n); if (store.trees.has(n)) { store.grown(n); plants.setDown(n, false); } else { store.grownUp(n); plants.grew(n); } dirty = true; }
  }
  function update(dt, camera, frustum) { G.camera = camera; G.on = plants.shown; for (const f of [...falls.values()]) stepFall(f, dt); layout(dt, camera, frustum); bits.step(dt, camera, renderer); }
  // ---- what a walker meets: young trees as trunks, stumps, and trees lying down ----
  function near(x, z, r, trunks, stumps, fallen) {
    for (const O of opened.values()) if (O.out) { const s = O.s, w = s.height * TRUNK_SHARE[s.kind]; if (Math.hypot(s.x - x, s.z - z) < r + w) trunks.push({ id: treeId(s.n), x: s.x, z: s.z, r: w, kind: s.kind, height: s.height, wood: true }); }          // (it stands, as the forest's do)
    for (const q of store.sown.values()) { if (q.up || q.kind === 'berry') continue; const tall = sizeShare(flora.recipeOf(q.kind), store.sprout(q.n)) * q.h, w = Math.max(0.03, tall * TRUNK_SHARE[q.kind]); if (tall > 1.2 && Math.hypot(q.x - x, q.z - z) < r + w) trunks.push({ id: treeId(q.n), x: q.x, z: q.z, r: w, kind: q.kind, height: tall, wood: false, young: true, grown: store.sprout(q.n) }); }
    for (const [n] of store.trees) {
      const s = spots.get(n); if (!s || digs.has(n)) continue; const d = Math.hypot(s.x - x, s.z - z); const f = falls.get(n);
      if (f && f.h.lies && f.going < 0) { const l = f.h.lies, mx = (l.from[0] + l.to[0]) / 2, mz = (l.from[2] + l.to[2]) / 2, half = Math.hypot(l.to[0] - l.from[0], l.to[2] - l.from[2]) / 2; if (Math.hypot(mx - x, mz - z) < r + half) fallen.push({ id: treeId(n), kind: s.kind, x: mx, z: mz, r: (l.r0 + l.r1) / 2, heading: Math.atan2(l.to[0] - l.from[0], l.to[2] - l.from[2]), half, from: l.from, to: l.to, top: Math.max(l.from[1] + l.r0, l.to[1] + l.r1) }); }
      if (d > r + 2) continue; const g = growthAt(store.age(n)), C = cutOf(s.kind, s.hi), down = stumpDown(g), tall = g > 0 ? sizeShare(flora.recipeOf(s.kind), g) * s.height : 0;
      if (down < 0.6) stumps.push({ id: treeId(n), kind: s.kind, x: s.x, z: s.z, r: C.face.r * s.size, height: C.up * s.size * (1 - down), top: s.y + C.up * s.size * (1 - down), low: true });
      if (tall > 1.2 && d < r + tall * TRUNK_SHARE[s.kind]) trunks.push({ id: treeId(n), x: s.x, z: s.z, r: Math.max(0.03, tall * TRUNK_SHARE[s.kind]), kind: s.kind, height: tall, wood: false, young: true, grown: g });
    }
  }
  // (what is down already when the island is made: out of the forest, and its young trees grown before the first look)
  for (const n of store.trees.keys()) plants.setDown(n, true); for (const n of store.gone) plants.setDown(n, true);
  function wants() { for (const [n, own] of growing()) { const s = spotOf(n); if (!s) continue; if (!own) cutOf(s.kind, s.hi); const g = own ? store.sprout(n) : growthAt(store.age(n)); if (g > 0) stepBatch(s.kind, stepOf(g)); } }
  const ready = () => (jobs.size ? new Promise((go) => idle.push(go)) : Promise.resolve());
  // a kind's shapes made ahead, and one copy of each program for the first look to make ready (steps.js; hidden: no copy is drawn until one is felled)
  function* ahead() {
    const none = { seat: [0, 0, 0], look: [0, 0, 0] }, O = new Float32Array(16); O[15] = 1;
    { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(12), 4)); const m = new THREE.Mesh(g, dimOf()); m.name = 'a notch in the shade'; m.visible = false; m.userData.look = 'felled 0'; group.add(m); }
    for (const k of WOOD) { const C = cutOf(k); trunkOf(k); yield; if (!C.fallers.length) C.fallers.push(new Batch(G, k, C.above, { height: C.height, mid: C.mid })); for (const b of [C.stump, C.fallers[0]]) { b.begin(); b.add(O, none); b.end(); b.mesh.visible = false; b.mesh.userData.look = 'felled ' + (WOOD.indexOf(k) % 3); } yield; }
  }
  return { G, sown() { dirty = true; }, step: stepBatch, set held(f) { HOLD.at = f; dirty = true; }, fell, grub, clear, update, near, ready, wants, ahead, falls, opened, store, bits, spotOf, cutOf, upOf, steps, get waiting() { return jobs.size; }, get batches() { return used; } };
}
