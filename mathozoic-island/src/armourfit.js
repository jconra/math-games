// THE DINOSAUR ARMOUR ON A BODY: the game's maker's own four pieces (assets/armour/, every triangle as he made it), put on any of the crew kit's people, field clothes or lab coat, man or woman.
//   const A = await loadArmour()              his models, and how roomy each is inside (inside.json: rigs/night/armour/tools/inside.mjs)
//   const D = dressing(c, A, { light })       c: a crew kit person.   D.wear(['helmet', 'chest', 'bracers', 'kilt'])   what is on, all at once; [] nothing      D.on  a Set of it
//   D.readying(list)                          the same, but only worked out and a few milliseconds at a time (a generator): D.wear after it takes no time at all
//   D.step(dt)                                each frame after c.update: the kilt's plates hang and swing
//   D.group('bracers')                        its meshes (first person: arms.js)       D.free()  off, and the person as they were
// STIFF PLATES STAY STIFF: helmet, chest plate and bracers each go with one bone; the kilt's belt with the hips, and each of its eight plates turns about its own upper edge and nowhere else.
// NOTHING COMES THROUGH: what lies under a plate is drawn in under it and handed to the plate's own bone, so in no pose does one move against the other; the plates of the kilt are lifted by the thighs,
// never cut by them (hang below). Hair goes while the helmet is on. All of it is worked out in the clothes' own rest pose, arms out, once for each body and set.
// All lengths are metres on the person; s: metres to one of the piece's own units, across, up and through.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

export const PIECES = ['helmet', 'chest', 'bracers', 'kilt'];
// where each sits, by body: from its bone, in the rest pose. (the kilt is a little shorter than he drew it alone: to the knee, as on the whole figure he sent with it)
// THE HELMET: DECIDED 2026-12-28 ("pushed up, so that you see who is in it, as now", and "It looks like it might be too big."): it was. Between his leather and the temples there was room for two fingers on
// each side, and it sat three centimetres too far forward. Now a sixth smaller, and set by each head's own eyes, since heads stand up to three centimetres higher or lower on their bone: eyes: how far
// above the middle of them the front teeth end (teeth: where that is in his model); p: as before, for a head without eyes of its own. rigs/round29/people/node/fit.mjs measures the room
export const FIT = {
  m: { helmet: { bone: 'Head', s: [0.37, 0.37, 0.37], p: [0, -0.066, -0.022], eyes: 0.003, teeth: 0.463 }, chest: { bone: 'Chest', s: [0.64, 0.6, 0.58], p: [0, -0.4, -0.015] }, bracers: { s: [0.36, 0.285, 0.36], up: 0.02 }, kilt: { bone: 'Hips', s: [0.74, 0.5, 0.74], p: [0, -0.31, 0] } },
  f: { helmet: { bone: 'Head', s: [0.355, 0.355, 0.355], p: [0, -0.065, -0.02], eyes: 0.003, teeth: 0.463 }, chest: { bone: 'Chest', s: [0.56, 0.5, 0.52], p: [0, -0.335, -0.015] }, bracers: { s: [0.33, 0.265, 0.33], up: 0.02 }, kilt: { bone: 'Hips', s: [0.68, 0.5, 0.68], p: [0, -0.4, 0] } },
};
const SNUG = 0.022, EARS = [0.12, 0.05, 0.03], NAPE = 0.05;          // (his own units: how far inside the leather the head is held; the ears, from so far back on, lie flat under it, so much further in; how far in the soft leather at the nape is drawn)
const GAP = { helmet: 0.012, chest: 0.012, belt: 0.01, kilt: 0.016, L: 0.006, R: 0.006 };          // (how far inside a plate the cloth is held)
// the kilt: how much of the way a plate follows straight down as you lean, how quickly it falls back and how soon it is still, how thick a leg is where it is lifted (over the measured cloth)
const HANG = { follows: 0.8, quick: 11, still: 0.5, spare: 0.012, hinge: 0.855, arms: 0.075, ahead: 0.3, over: 0.03, kick: 0.6, lifted: [0.75, 1.15], walled: [5, 0.1] };          // (arms: how much further out they hang beside it, radians; ahead: how far the plates beside the front one still look to the side; over: how much further than the thigh under it one can be turned; kick: how fast at most a thigh sends one on, radians a second: they are heavy, and lie on the thigh rather than fly off it; walled: c.walls 0 to 1, somebody sits between two walls (the canoe): how far the plates at the hips turn their face up, and how much nearer in they lie, metres; lifted: from how far a thigh is lifted its plates begin to lie along it, and do altogether)

// (the leather at the nape is soft, and goes down inside the collar: its lowest hand's breadth is straight there and drawn up a little, instead of standing out through the back of the coat or showing under the throat. Nothing else of the helmet is touched)
function tuck(g) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const f = 1 - p.getY(i) / 0.14; if (f > 0 && p.getZ(i) < -0.15) { p.setZ(i, p.getZ(i) + NAPE * Math.min(1, f) * Math.min(1, (-0.15 - p.getZ(i)) / 0.1)); if (p.getY(i) < 0.11) p.setY(i, 0.11 + 0.2 * (p.getY(i) - 0.11)); } } p.needsUpdate = true; }
let asked = null;
export function loadArmour() {
  if (asked) return asked; const at = (f) => new URL('../assets/armour/' + f, import.meta.url).href, get = async () => {
    const [inside, ...G] = await Promise.all([fetch(at('inside.json?v=1')).then((r) => r.json()), ...PIECES.map((p) => new GLTFLoader().loadAsync(at(p + '.glb?v=1')))]), out = { inside, geo: {}, mat: {} };
    PIECES.forEach((p, i) => { const parts = {}; G[i].scene.updateMatrixWorld(true); G[i].scene.traverse((o) => { if (o.isMesh) { parts[o.name] = plain(o); out.mat[p] ||= o.material; } }); out.geo[p] = parts; if (p === 'helmet') Object.values(parts).forEach(tuck); const m = out.mat[p]; if (m.map) m.map.anisotropy = 4; m.roughness = 0.82; m.metalness = 0; m.side = THREE.DoubleSide; }); return out;
  }; asked = get(); asked.catch(() => { asked = null; }); return asked;
}
// (stored small: back to plain numbers in his own units)
export function plain(o) { const g = o.geometry.clone(), out = new THREE.BufferGeometry(), v = new THREE.Vector3(), N = new THREE.Matrix3().getNormalMatrix(o.matrixWorld), P = g.attributes.position, n = P.count, p = new Float32Array(n * 3), q = new Float32Array(n * 3), u = new Float32Array(n * 2); for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld).toArray(p, i * 3); v.fromBufferAttribute(g.attributes.normal, i).applyMatrix3(N).normalize().toArray(q, i * 3); u[i * 2] = g.attributes.uv.getX(i); u[i * 2 + 1] = g.attributes.uv.getY(i); } out.setAttribute('position', new THREE.BufferAttribute(p, 3)); out.setAttribute('normal', new THREE.BufferAttribute(q, 3)); out.setAttribute('uv', new THREE.BufferAttribute(u, 2)); out.setIndex(new THREE.BufferAttribute(Uint16Array.from(g.index.array), 1)); return out; }

// how far out from the middle of a piece a point may be (in its own units): inside.json's table read between its places -> [how far it may be, how much it is under the piece 0 to 1, how far it is], or null
const HIT = [0, 0, 0];
export function roomAt(T, x, y, z, out = HIT) {
  const ax = T.b[0] - T.a[0], ay = T.b[1] - T.a[1], az = T.b[2] - T.a[2], t = ((x - T.a[0]) * ax + (y - T.a[1]) * ay + (z - T.a[2]) * az) / (ax * ax + ay * ay + az * az); if (t < 0 || (t > 1 && !T.dome)) return null; const k = Math.min(1, t), dx = x - T.a[0] - ax * k, dy = y - T.a[1] - ay * k, dz = z - T.a[2] - az * k, flat = Math.hypot(dx, dz), far = t > 1 ? Math.hypot(dx, dy, dz) : flat; if (far < 1e-4) return null;
  const row = t <= 1 ? k * (T.rows - 1) : T.rows - 1 + Math.max(0, Math.atan2(dy, flat)) / (Math.PI / 2) * T.dome, col = ((Math.atan2(dx, dz) / (Math.PI * 2) + 1) % 1) * T.cols, r0 = Math.floor(row), c0 = Math.floor(col), R = T.rows + T.dome; let d = 0, w = 0, s = 0, all = 0;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const f = (i ? row - r0 : 1 - row + r0) * (j ? col - c0 : 1 - col + c0), q = Math.min(R - 1, r0 + i) * T.cols + (c0 + j) % T.cols; if (f <= 0) continue; all += f; s += f * +T.s[q]; if (T.d[q]) { d += f * T.d[q]; w += f; } }
  if (w < 0.25 * all) return null; out[0] = d / w / 1000; out[1] = s / all / 9; out[2] = far; return out;
}

const E = new THREE.Euler(), M = () => new THREE.Matrix4(), V = () => new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
export function dressing(c, A, { light = () => {} } = {}) {
  const suit = c.meshes.suit, S = suit.skeleton, at = {}; S.bones.forEach((b, i) => { at[b.name] = { i, b, inv: S.boneInverses[i], bind: S.boneInverses[i].clone().invert() }; });
  c.root.updateMatrixWorld(true); const k = V().setFromMatrixScale(M().multiplyMatrices(at.Hips.b.matrixWorld, at.Hips.inv)).y, F = FIT[c.body] || FIT.m, on = new Set(), made = {}, shapes = new Map(), base = { geo: suit.geometry, cast: suit.castShadow };
  const pos = (n) => V().setFromMatrixPosition(at[n].bind).multiplyScalar(k), scaleOf = M().makeScale(1 / k, 1 / k, 1 / k);
  // (how high this head's eyes are over its bone, metres, whichever way it is held now)
  let eyes; const eyesAt = () => { if (eyes !== undefined) return eyes; const o = [].concat(c.meshes.eyes || [])[0], v = V(), n = o ? o.geometry.attributes.position.count : 0; let y = 0; if (n) { c.root.updateMatrixWorld(true); const to = at.Head.bind.clone().multiply(at.Head.b.matrixWorld.clone().invert()).multiply(o.matrixWorld); for (let i = 0; i < n; i++) { if (o.isSkinnedMesh) o.getVertexPosition(i, v); else v.fromBufferAttribute(o.geometry.attributes.position, i); y += v.applyMatrix4(to).y; } } return (eyes = n ? (y / n) * k - pos('Head').y : null); };
  // from a piece's own units to the rest pose, metres
  function place(piece, part) {
    const f = F[piece]; if (piece !== 'bracers') { const b = pos(f.bone), p = V().set(...f.p), e = f.eyes === undefined ? null : eyesAt(); if (e !== null) p.y = e + f.eyes - f.teeth * f.s[1]; return M().compose(b.add(p), new THREE.Quaternion(), V().set(...f.s)); }
    // (a bracer's own middle line laid along the arm, wrist to elbow, its spikes to the outer side: up, with the arms out)
    const L = A.inside[part], side = part === 'L' ? 1 : -1, el = pos('LowerArm' + part), wr = pos('Wrist' + part), y = el.clone().sub(wr).normalize(), x = V().set(0, side, 0), z = V().crossVectors(x, y).normalize(); x.crossVectors(y, z); const R = M().makeBasis(x, y, z), m = M().makeScale(...f.s);
    const mid = V().set((L.a[0] + L.b[0]) / 2, 0.5, (L.a[2] + L.b[2]) / 2); return M().makeTranslation(...wr.clone().lerp(el, 0.5).addScaledVector(y, f.up).toArray()).multiply(R).multiply(m).multiply(M().makeTranslation(-mid.x, -mid.y, -mid.z));
  }
  const boneOf = (piece, part) => (piece === 'bracers' ? 'LowerArm' + part : F[piece].bone), mats = {};
  const matOf = (piece) => { if (mats[piece]) return mats[piece]; const m = A.mat[piece].clone(); m.name = 'armour ' + piece; light(m); return (mats[piece] = m); };
  const mesh = (g, piece, name, skinned) => { const m = skinned ? new THREE.SkinnedMesh(g, matOf(piece)) : new THREE.Mesh(g, matOf(piece)); m.name = 'armour ' + name; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; return m; };
  function make(piece) {
    if (made[piece]) return made[piece]; const list = [];
    if (piece === 'kilt') list.push(kilt()); else for (const [part, g] of Object.entries(A.geo[piece])) { const n = boneOf(piece, part), m = mesh(g, piece, piece + ' ' + part); at[n].inv.clone().multiply(scaleOf).multiply(place(piece, part)).decompose(m.position, m.quaternion, m.scale); m.userData.on = at[n].b; m.userData.ownArm = piece === 'bracers'; list.push(m); }
    return (made[piece] = list);
  }

  // ── the kilt ── one mesh on nine bones of its own under the hips: the belt's, and one for each plate, at the middle of its upper edge
  const plates = [];
  function kilt() {
    const G = A.geo.kilt, P0 = place('kilt'), names = Object.keys(G), verts = names.reduce((a, n) => a + G[n].attributes.position.count, 0), P = new Float32Array(verts * 3), N = new Float32Array(verts * 3), U = new Float32Array(verts * 2), I = [], si = new Uint16Array(verts * 4), sw = new Float32Array(verts * 4), bones = [], inv = []; let o = 0; const v = V(), nm = new THREE.Matrix3().getNormalMatrix(P0), hips = new THREE.Bone(); hips.name = 'kilt belt'; at.Hips.inv.clone().multiply(scaleOf).decompose(hips.position, hips.quaternion, hips.scale); bones.push(hips); inv.push(M());
    for (const n of names) {
      const g = G[n], a = g.attributes, m = a.position.count, plate = n !== 'belt', at0 = o; for (let i = 0; i < m; i++) { v.fromBufferAttribute(a.position, i).applyMatrix4(P0).toArray(P, (o + i) * 3); v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize().toArray(N, (o + i) * 3); U[(o + i) * 2] = a.uv.getX(i); U[(o + i) * 2 + 1] = a.uv.getY(i); sw[(o + i) * 4] = 1; si[(o + i) * 4] = plate ? bones.length : 0; } for (const i of g.index.array) I.push(i + o); o += m;
      if (!plate) continue; const y = V().set(0, HANG.hinge, 0).applyMatrix4(P0).y; let X = 0, Z = 0, q = 0, low = 9; for (let i = 0; i < m; i++) { const h = P[(at0 + i) * 3 + 1]; low = Math.min(low, h); if (Math.abs(h - y) < 0.03) { X += P[(at0 + i) * 3]; Z += P[(at0 + i) * 3 + 2]; q++; } } const c0 = V().setFromMatrixPosition(P0), hx = X / q, hz = Z / q, out = V().set(hx - c0.x, 0, hz - c0.z).normalize(); if (out.z > 0.3 && Math.abs(out.x) > 0.2) { out.x *= HANG.ahead; out.normalize(); }          // (the two beside the front one go up with the thigh, forward, not out to the side)
      // (of its inner side, a few places down its length and across it: what a leg would come up against, [across, down, out] from the hinge)
      const side = V().set(out.z, 0, -out.x), cell = new Map(); for (let i = 0; i < m; i++) { v.set(P[(at0 + i) * 3] - hx, P[(at0 + i) * 3 + 1] - y, P[(at0 + i) * 3 + 2] - hz); const s = v.dot(side), d = -v.y, u = v.dot(out); if (d < 0.05) continue; const key = Math.round(s / 0.07) + ',' + Math.round(d / 0.08), w = cell.get(key); if (!w || u < w[2]) cell.set(key, [s, d, u]); }
      const b = new THREE.Bone(); b.name = 'kilt ' + n; b.position.set(hx, y, hz); hips.add(b); bones.push(b); inv.push(M().makeTranslation(-hx, -y, -hz)); plates.push({ b, at: V().set(hx, y, hz), out, side, touch: [...cell.values()].filter((q) => q[1] > 0.1), a: 0, v: 0, back: out.z < -0.3, lap: out.z > 0.9, leg: hx > 0 ? 0 : 1, name: n });
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4)); g.setIndex(I);
    const m = mesh(g, 'kilt', 'kilt', true); m.bind(new THREE.Skeleton(bones, inv), M()); m.userData.hips = hips; return m;
  }
  // how thick each leg is under it, from its own cloth: metres from the bone, at the hip, half way and at the knee, as far out as nine in ten of it
  let legs = null; const thick = () => { if (legs) return legs; const coat = whole(skirtSteps()), g = base.geo, p = g.attributes.position, si = g.attributes.skinIndex, sw = g.attributes.skinWeight, v = V(), out = []; for (const s of ['L', 'R']) { const a = pos('UpperLeg' + s), b = pos('LowerLeg' + s), d = b.clone().sub(a), l2 = d.lengthSq(), bins = [[], [], []], own = at['UpperLeg' + s].i; for (let i = 0; i < p.count; i++) { let w = 0; for (let j = 0; j < 4; j++) if (si.getComponent(i, j) === own) w += sw.getComponent(i, j); if (w < 0.5 || coat?.[i]) continue; v.fromBufferAttribute(p, i).multiplyScalar(k).sub(a); const t = v.dot(d) / l2; if (t < 0.05 || t > 1) continue; bins[Math.min(2, Math.floor(t * 3))].push(v.addScaledVector(d, -t).length()); } out.push(bins.map((q) => { q.sort((x, y) => x - y); return Math.min(0.125, q[Math.floor(q.length * 0.85)] || 0.09); })); } return (legs = out); };

  // ── the cloth under the plates ── one shape of the clothes for each set of pieces
  const COVERS = { helmet: [['helmet', 'helmet', null]], chest: [['chest', 'chest', 'Chest']], bracers: [['L', 'bracers', 'LowerArmL'], ['R', 'bracers', 'LowerArmR']], kilt: [['kilt', 'kilt', null], ['belt', 'kilt', 'Hips']] };
  const keyOf = (set) => PIECES.filter((p) => set.has(p) && COVERS[p]).join(), whole = (steps) => { for (;;) { const q = steps.next(); if (q.done) return q.value; } }, under = (set) => whole(underSteps(set));
  // (a coat of its own over the trousers, the lab coats: which of the clothes' points are its skirt, a piece that reaches from the neck down past the hips and ends there. Under the kilt it is tucked up behind the belt,
  // or it would show white between the plates and under them. null: none)
  let skirt; const beltAt = () => { const g = A.geo.kilt.belt; g.computeBoundingBox(); return V().set(0, (g.boundingBox.min.y + g.boundingBox.max.y) / 2, 0).applyMatrix4(place('kilt')).y / k; };
  function* skirtSteps() {
    if (skirt !== undefined) return skirt; const g = base.geo, p = g.attributes.position, n = p.count, id = new Int32Array(n), seen = new Map(), par = [], find = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; }, y1 = beltAt();
    for (let i = 0; i < n; i++) { const key = Math.round(p.getX(i) * 2000) * 67108864 + Math.round(p.getY(i) * 2000) * 8192 + Math.round(p.getZ(i) * 2000); let q = seen.get(key); if (q === undefined) { seen.set(key, (q = par.length)); par.push(q); } id[i] = q; if (i % 2000 === 1999) yield; }
    const ix = g.index, s0 = g.drawRange.start, end = Math.min(ix ? ix.count : n, s0 + g.drawRange.count), at3 = (i) => find(id[ix ? ix.getX(i) : i]); for (let i = s0; i < end; i += 3) { const a = at3(i), b = at3(i + 1); par[a] = b; par[at3(i + 2)] = find(b); if (i % 9000 === s0 % 9000) yield; }
    const low = new Map(), high = new Map(); for (let i = 0; i < n; i++) { const q = find(id[i]), y = p.getY(i); if (!(low.get(q) <= y)) low.set(q, y); if (!(high.get(q) >= y)) high.set(q, y); } yield; const knee = pos('LowerLegL').y / k, neck = pos('Neck').y / k - 0.1, mark = new Uint8Array(n); let any = false; for (let i = 0; i < n; i++) { const q = find(id[i]); if (low.get(q) > knee && low.get(q) < y1 - 0.05 && high.get(q) > neck && p.getY(i) < y1) { mark[i] = 1; any = true; } } return (skirt = any ? mark : null);
  }
  function* underSteps(set) {
    const key = keyOf(set); if (!key) return base.geo; if (shapes.has(key)) return shapes.get(key); const g0 = base.geo, g = new THREE.BufferGeometry(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); for (const n in g0.morphAttributes) g.morphAttributes[n] = g0.morphAttributes[n]; g.morphTargetsRelative = g0.morphTargetsRelative; g.setIndex(g0.index); for (const q of g0.groups) g.addGroup(q.start, q.count, q.materialIndex); g.setDrawRange(g0.drawRange.start, g0.drawRange.count); Object.assign(g.userData, g0.userData);
    const n = g0.attributes.position.count, P = new Float32Array(n * 3), I = new Uint16Array(n * 4), W = new Float32Array(n * 4), a = g0.attributes, v = V(), q = V(), arm = S.bones.map((b) => /^(LowerArm|Wrist|Index|Middle|Ring|Pinky|Thumb)/.test(b.name)), leg = S.bones.map((b) => /^(UpperLeg|LowerLeg|Foot|PT)/.test(b.name)); for (let i = 0; i < n; i++) { v.fromBufferAttribute(a.position, i).toArray(P, i * 3); for (let j = 0; j < 4; j++) { I[i * 4 + j] = a.skinIndex.getComponent(i, j); W[i * 4 + j] = a.skinWeight.getComponent(i, j); } if (i % 6000 === 5999) yield; }
    if (set.has('kilt')) { const up = yield* skirtSteps(), y1 = beltAt(); if (up) for (let i = 0; i < n; i++) if (up[i]) { P[i * 3 + 1] = y1 + (P[i * 3 + 1] - y1) * 0.06; give(I, W, i, at.Hips.i, 1); } }
    for (const piece of PIECES) if (set.has(piece)) for (const [table, , bone] of COVERS[piece] || []) {
      const T = A.inside[table], to = place(piece, table), back = to.clone().invert(), gap = GAP[table], own = bone ? at[bone].i : -1, isArm = piece === 'bracers', wide = V().setFromMatrixScale(to);
      for (let i = 0; i < n; i++) {
        if (i % 2500 === 2499) yield; let armed = 0, legged = 0; for (let j = 0; j < 4; j++) { const w = W[i * 4 + j]; if (arm[I[i * 4 + j]]) armed += w; if (leg[I[i * 4 + j]]) legged += w; } if (isArm ? armed < 0.3 : armed > 0.5) continue; if (isArm && (P[i * 3] > 0) !== (table === 'L')) continue;
        v.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]).multiplyScalar(k); q.copy(v).applyMatrix4(back); const r = roomAt(T, q.x, q.y, q.z); if (!r) continue; const most = Math.max(0.03, r[0] - gap / Math.min(wide.x, wide.z)), cover = r[1];
        if (r[2] > most) { const t = Math.max(0, Math.min(1, ((q.x - T.a[0]) * (T.b[0] - T.a[0]) + (q.y - T.a[1]) * (T.b[1] - T.a[1]) + (q.z - T.a[2]) * (T.b[2] - T.a[2])) / ((T.b[0] - T.a[0]) ** 2 + (T.b[1] - T.a[1]) ** 2 + (T.b[2] - T.a[2]) ** 2))), f = most / r[2], cx = T.a[0] + (T.b[0] - T.a[0]) * t, cy = T.a[1] + (T.b[1] - T.a[1]) * t, cz = T.a[2] + (T.b[2] - T.a[2]) * t; q.set(cx + (q.x - cx) * f, cy + (q.y - cy) * f, cz + (q.z - cz) * f).applyMatrix4(to).multiplyScalar(1 / k).toArray(P, i * 3); }
        if (own < 0 || cover <= 0) continue; give(I, W, i, own, Math.min(1, cover * 1.15));
      }
    }
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(I, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(W, 4)); g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; shapes.set(key, g); return g;
  }
  // (so much of a point given to one bone, what it had made smaller by as much; the least of its four makes way)
  function give(I, W, i, own, f) { let j = -1, least = 9, slot = 0; for (let q = 0; q < 4; q++) { W[i * 4 + q] *= 1 - f; if (I[i * 4 + q] === own && j < 0) j = q; if (W[i * 4 + q] < least) { least = W[i * 4 + q]; slot = q; } } if (j < 0) { j = slot; I[i * 4 + j] = own; W[i * 4 + j] = 0; } W[i * 4 + j] += f; let s = 0; for (let q = 0; q < 4; q++) s += W[i * 4 + q]; for (let q = 0; q < 4; q++) W[i * 4 + q] /= s; }

  // the head under the helmet: only where bone and leather lie on it, and never the face, nor the throat, which goes on down into the collar
  let skull = null; function under2() {
    const o = c.meshes.head; if (!o) return; if (!on.has('helmet')) { if (skull && o.geometry === skull.g) o.geometry = skull.g0; return; } if (skull && skull.g === o.geometry) return; whole(skullSteps()); o.geometry = skull.g;
  }
  function* skullSteps() {
    const o = c.meshes.head; if (!o || (skull && (skull.g0 === o.geometry || skull.g === o.geometry))) return; const g0 = o.geometry, g = new THREE.BufferGeometry(), i0 = o.skeleton.bones.findIndex((b) => b.name === 'Head'), ofHead = o.skeleton.bones.map((b) => /^(Head|EarL|EarR)$/.test(b.name)), T = A.inside.helmet, to = o.skeleton.boneInverses[i0].clone().invert().multiply(at.Head.inv).multiply(scaleOf).multiply(place('helmet')), back = to.clone().invert(), v = V(), q = V(); for (const n in g0.attributes) g.setAttribute(n, g0.attributes[n]); for (const n in g0.morphAttributes) g.morphAttributes[n] = g0.morphAttributes[n]; g.morphTargetsRelative = g0.morphTargetsRelative; g.setIndex(g0.index); for (const u of g0.groups) g.addGroup(u.start, u.count, u.materialIndex); g.setDrawRange(g0.drawRange.start, g0.drawRange.count); Object.assign(g.userData, g0.userData);
    const n = g0.attributes.position.count, P = new Float32Array(n * 3); for (let i = 0; i < n; i++) { if (i % 4000 === 3999) yield; v.fromBufferAttribute(g0.attributes.position, i).toArray(P, i * 3); q.copy(v).applyMatrix4(back); const r = roomAt(T, q.x, q.y, q.z), low = q.y < 0.3 && q.z < -0.19; if (!r) continue; const ear = Math.max(0, Math.min(1, (EARS[0] - q.z) / (EARS[0] - EARS[1]))), lies = low ? 1 : Math.max(ear, Math.min(1, (r[1] - 0.3) / 0.6)); if (lies <= 0) continue; const t = Math.max(0, Math.min(1, (q.y - T.a[1]) / (T.b[1] - T.a[1]))), cx = T.a[0], cy = T.a[1] + (T.b[1] - T.a[1]) * t, cz = T.a[2] + (T.b[2] - T.a[2]) * t, nape = q.z < cz - 0.06, most = Math.max(0.05, r[0] - SNUG - EARS[2] * ear), flat = Math.max(0, Math.min(1, (0.3 - q.y) / 0.06)); if (r[2] <= most && !(nape && flat && q.z < -0.19)) continue;
      let own = nape ? 1 : 0; if (!nape) for (let j = 0; j < 4; j++) if (ofHead[g0.attributes.skinIndex.getComponent(i, j)]) own += g0.attributes.skinWeight.getComponent(i, j); const f = 1 + (Math.min(1, most / r[2]) - 1) * lies * Math.max(0, Math.min(1, (own - 0.35) / 0.4)); q.set(cx + (q.x - cx) * f, cy + (q.y - cy) * f, cz + (q.z - cz) * f); if (nape && q.z < -0.19) q.z += (-0.19 - q.z) * flat; q.applyMatrix4(to).toArray(P, i * 3); }          // (flat: the leather comes in to the neck there)
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.boundingSphere = g0.boundingSphere; g.boundingBox = g0.boundingBox; skull = { g0, g };
  }
  function* readying(list) { const want = new Set(PIECES.filter((p) => list.includes(p))); for (const p of want) { make(p); yield; } if (want.has('kilt') && !p0) { yield* skirtSteps(); thick(); yield; p0 = true; near(); yield; } yield* underSteps(want); if (want.has('helmet')) yield* skullSteps(); if (want.has('bracers')) yield* underSteps(new Set(['bracers'])); }
  // (your own hands and arms, arms.js, take the clothes as they are while f() runs: drawn in under the bracers only. The chest plate is not seen there, and the cloth drawn in under it leaves a jagged end at the shoulder)
  function sleeves(f) { const g = suit.geometry; suit.geometry = under(new Set(on.has('bracers') ? ['bracers'] : [])); try { f(); } finally { suit.geometry = g; } }

  const hairs = () => [].concat(c.meshes.hair || []);
  function wear(list) {
    const want = new Set(PIECES.filter((p) => list.includes(p))); if (want.size === on.size && [...want].every((p) => on.has(p))) return false;
    for (const p of PIECES) { if (want.has(p) === on.has(p)) continue; if (want.has(p)) { for (const m of make(p)) { if (p === 'kilt') { at.Hips.b.add(m.userData.hips); c.root.add(m); } else m.userData.on.add(m); m.visible = true; } on.add(p); } else { for (const m of made[p]) { m.removeFromParent(); m.userData.hips?.removeFromParent(); } on.delete(p); } }
    for (const h of hairs()) h.visible = !on.has('helmet'); suit.geometry = under(on); under2(); c.armsMore = on.has('kilt') ? HANG.arms : 0; c.root.updateMatrixWorld(true); if (on.has('kilt')) { for (const p of plates) { p.a = 0; p.v = 0; } step(0, true); } return true;
  }

  // ── how the kilt hangs ── each plate falls toward straight down, swings a little, and is never where a leg is
  let wall = 0; const H = M(), Hi = M(), down = V(), A0 = [V(), V()], B0 = [V(), V()], w = V(), pt = V(), seg = V(), up2 = [0, 0], stoop = [0, 0], lifted = (cos) => { const u = Math.max(0, Math.min(1, (Math.acos(Math.max(-1, Math.min(1, cos))) - HANG.lifted[0]) / (HANG.lifted[1] - HANG.lifted[0]))); return u * u * (3 - 2 * u); }, dn = V(), UP = V().set(0, 1, 0), b0 = M(), b1 = M(), qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), XY = [V().set(1, 0, 0), V().set(-1, 0, 0), V().set(0, 0, 1)], Qt = () => new THREE.Quaternion(), leg2 = [Qt(), Qt()], lap = Qt(), rest2 = ['L', 'R'].map((s) => pos('LowerLeg' + s).sub(pos('UpperLeg' + s)).normalize()); let p0 = false;
  function step(dt, now = false) {
    if (!on.has('kilt')) return; wall = Math.max(0, Math.min(1, c.walls || 0)); const hips = at.Hips.b; hips.updateWorldMatrix(true, false); H.multiplyMatrices(hips.matrixWorld, made.kilt[0].userData.hips.matrix); Hi.copy(H).invert(); down.set(0, -1, 0).transformDirection(Hi); if (!p0) { p0 = true; near(); }
    ['L', 'R'].forEach((s, i) => { const u = at['UpperLeg' + s].b, l = at['LowerLeg' + s].b; u.updateWorldMatrix(true, false); l.updateWorldMatrix(true, false); A0[i].setFromMatrixPosition(u.matrixWorld).applyMatrix4(Hi); B0[i].setFromMatrixPosition(l.matrixWorld).applyMatrix4(Hi); });
    // (how upright the hips are: lying on your back the plates behind lie flat, they don't fall through the bed)
    const upright = Math.max(0, Math.min(1, (-down.y - 0.35) / 0.4));
    // (sat down, or astride an animal: the plates before and beside a thigh lie along it, wherever it points, and those behind are under you. up2: how far each thigh is lifted, 0 to 1; stoop: the same, but nothing while it still hangs straight down: bent over
    // something you stand on straight legs, only your hips are tipped, and the plates behind stay on your seat)
    for (let i = 0; i < 2; i++) { seg.copy(B0[i]).sub(A0[i]).normalize(); up2[i] = seg.z > -0.2 ? lifted(-seg.y) : 0; stoop[i] = Math.min(up2[i], lifted(seg.dot(down))); leg2[i].setFromUnitVectors(rest2[i], seg); } const sits = Math.min(up2[0], up2[1]), seat = Math.min(stoop[0], stoop[1]); lap.slerpQuaternions(leg2[0], leg2[1], 0.5);
    for (const p of plates) {
      const lean = Math.atan2(down.dot(p.out), Math.max(0.2, -down.y)); let to = Math.max(-0.03, Math.min(1, lean * HANG.follows * upright)); if (p.back && seat > 0) to = to + (-1.15 - to) * seat;
      // (a plate lies along the thigh that lifts it, and never goes past it)
      let up = 0.3; for (let i = 0; i < 2; i++) { seg.copy(B0[i]).sub(A0[i]); up = Math.max(up, Math.atan2(seg.dot(p.out), Math.max(0.02, -seg.y)) + HANG.over); }
      if (now) { p.a = to; p.v = 0; } else for (let t = Math.min(0.1, dt); t > 1e-5; t -= 1 / 90) { const h = Math.min(t, 1 / 90); p.v += (HANG.quick * HANG.quick * (to - p.a) - 2 * HANG.still * HANG.quick * p.v) * h; p.a += p.v * h; }
      let a = p.back && seat > 0.5 ? p.a : clear(p, p.a, up); if (a > p.a) { if (p.v < 0) p.v = 0; if (!now && dt > 0) p.v = Math.min(HANG.kick, (a - p.a) / dt * 0.25); p.a = a; }
      p.b.quaternion.setFromAxisAngle(p.side, -p.a); if (!p.back) { const k = p.lap ? sits : up2[p.leg]; p.b.position.copy(p.at); if (k > 0) { const q = p.lap ? lap : along(p); p.b.quaternion.slerp(q, k); lift(p, q, k); if (!p.lap && wall) p.b.position.x -= Math.sign(p.at.x) * HANG.walled[1] * wall * k; } }
    }
  }
  // (down along its thigh, its face to where it looked before, turned up the more the thigh goes out to the side: astride, a plate at the hip comes to lie on top of the thigh, not behind it)
  const along = (p) => { const u = dn.set(0, 1, 0).applyQuaternion(leg2[p.leg]), n = w.copy(p.out).applyQuaternion(leg2[p.leg]); n.y += 2.5 * Math.abs(u.x) + HANG.walled[0] * wall; n.addScaledVector(u, -n.dot(u)).normalize(); b1.makeBasis(pt.crossVectors(u, n), u, n); b0.makeBasis(p.side, UP, p.out); return qa.setFromRotationMatrix(b1).multiply(qb.setFromRotationMatrix(b0).invert()); };
  // (and as far off the thigh as it hung before it: so much further out than its edge at the belt; those on top lie a little nearer)
  const lift = (p, q, k) => { const n = w.copy(Math.abs(p.out.x) > 0.75 ? XY[p.out.x > 0 ? 0 : 1] : XY[2]).applyQuaternion(q); let t = 0; for (const i of p.lap ? [0, 1] : [p.leg]) { pt.copy(p.at).sub(A0[i]); const d = pt.dot(n); pt.applyQuaternion(q); t += (pt.dot(n) - d) / (p.lap ? 2 : 1); } p.b.position.addScaledVector(n, Math.max(-0.02, t) * (Math.abs(p.out.x) > 0.75 ? 1 : 0.55) * k); };
  // (how near each of its places is to each leg as he made it, standing straight: nearer than that is a leg pushing at it)
  const near = () => { for (const p of plates) for (const q of p.touch) for (const [i, s] of [[0, 'L'], [1, 'R']]) { const a = pos('UpperLeg' + s), b = pos('LowerLeg' + s).sub(a); pt.copy(p.at).addScaledVector(p.side, q[0]).addScaledVector(p.out, q[2]); pt.y -= q[1]; const t = Math.max(0, Math.min(1.12, w.copy(pt).sub(a).dot(b) / b.lengthSq())); q[3 + i] = Math.min(thick()[i][Math.min(2, Math.floor(t * 3))] + HANG.spare, w.addScaledVector(b, -t).length() - 0.004); } };
  // (the least it has to be turned out from there for none of its places to lie in a leg)
  // (deep: metres the worst of its places lies in a leg, turned out by a)
  const deep = (p, a) => { let worst = 0; const ca = Math.cos(a), sa = Math.sin(a); for (const q of p.touch) { const [s, d, u] = q; const dn = d * ca - u * sa, o = d * sa + u * ca; pt.copy(p.at).addScaledVector(p.side, s).addScaledVector(p.out, o); pt.y -= dn; for (let i = 0; i < 2; i++) { seg.copy(B0[i]).sub(A0[i]); const t = Math.max(0, Math.min(1.12, w.copy(pt).sub(A0[i]).dot(seg) / seg.lengthSq())), r = q[3 + i], l2 = w.addScaledVector(seg, -t).lengthSq(); if (l2 < r * r) worst = Math.max(worst, r - Math.sqrt(l2)); } } return worst; };
  // (where a leg can not be cleared at all, high up at the hinge: where the least of it is in it)
  function clear(p, a, most) { let was = deep(p, a); if (was <= 0) return a; let hi = a, best = a, least = was; while (hi < most) { hi += 0.09; const d = deep(p, hi); if (d <= 0) { let lo = hi - 0.09; for (let i = 0; i < 4; i++) { const m = (lo + hi) / 2; if (deep(p, m) > 0) lo = m; else hi = m; } return hi; } if (d < least - 0.0015) { least = d; best = hi; } } return best; }

  return { c, on, wear, readying, sleeves, step, plates, thick, place, k, group: (p) => (on.has(p) ? made[p] : []), mats, base, free() { wear([]); for (const g of shapes.values()) if (g !== base.geo) { g.dispose(); } for (const m of Object.values(mats)) m.dispose(); for (const m of made.kilt || []) m.geometry.dispose(); } };
}
