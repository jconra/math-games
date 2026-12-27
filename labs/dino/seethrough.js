// A BIG ANIMAL BESIDE A VIEW THAT FOLLOWS SOMEBODY: what of its body is where, by its bones as it was last drawn, and what the page makes of that. Plain numbers, no three.js (tests/seethrough.test.mjs).
//   partsOf(M)                  a model's body as boxes, one a bone, each in its bone's own frame, from its skin (once a model): [{ bone, lo, hi, front }]; front: its head and neck
//   const T = makeSeeThrough()
//   T.wear(M)                   as the model is loaded: its materials learn to be seen through
//   T.glasses(models, keyOf)    the same materials as glass, one for each kind of programme ([mesh, material, model]): to be made and drawn once as the island is, so that none is made in play (island.js firstLook)
//   T.update(dt, bodies, eye, him)      each frame: bodies [{ B, id, x, y, z, len, up, fed }] (bodies.js Body; up: he sits on it; fed: it eats from his hand, and is not to vanish before him: only from inside), eye { x, y, z }, him [x, y, z] his chest, or null: his own eyes.
//                               An animal between the two, or round the eye, is seen through: a share of it (SEEN.left) stays, softly there and softly back; and what is right before the eye goes, that no horn fills the picture
//   T.past(from, dir, want)     how much of `want` metres behind somebody's head the view may use, so that it does not stand in an animal: just before the one it would stand in. One that is wholly between is no matter: it is
//                               seen through; nor is one so close behind him (SEEN.least) that the view would be in his own neck: from inside it is seen through as well, and he stays in the picture
//   T.front(B)                  its head and neck as solid things: [{ x, z, r, heading, half, from, top }], from and top the heights of its lower and its upper side
export const SEEN = { left: 0.2, secs: 0.25, room: 0.16, keep: 0.14, inside: 0.22, stop: 0.55, near: [0.4, 0.95], over: 0.55, under: 0.45, off: 0.42, least: 1.25 };
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);

// ---- its body ----
export function partsOf(M) {
  if (M.boxes) return M.boxes; let mesh = null; M.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; }); if (!mesh) return (M.boxes = []);
  const S = mesh.skeleton, g = mesh.geometry.attributes, P = g.position, I = g.skinIndex, W = g.skinWeight, by = S.bones.map(() => [[], [], []]), b = mesh.bindMatrix.elements, get = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < P.count; i++) {
    let top = 0, tw = -1; for (const k of get) { const w = W[k](i); if (w > tw) { tw = w; top = I[k](i); } } const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), e = S.boneInverses[top].elements;
    const x = b[0] * px + b[4] * py + b[8] * pz + b[12], y = b[1] * px + b[5] * py + b[9] * pz + b[13], z = b[2] * px + b[6] * py + b[10] * pz + b[14]; for (let k = 0; k < 3; k++) by[top][k].push(e[k] * x + e[4 + k] * y + e[8 + k] * z + e[12 + k]);
  }
  // (a few stray points of the skin are left out of a box; on a head none, or its horns would be shorter)
  return (M.boxes = by.map((L, i) => { const n = L[0].length, front = /^(head|jaw|crest|neck_\d+)$/.test(S.bones[i].name); if (n < 12) return null; const q = front ? 0 : Math.floor(n * 0.02), lo = [], hi = []; for (const v of L) { v.sort((p, r) => p - r); lo.push(v[q]); hi.push(v[n - 1 - q]); } return { bone: S.bones[i].name, lo, hi, front }; }).filter(Boolean));
}
// a straight way from a to c (world) against a box that hangs on a bone (e: its matrix in the world, as sixteen numbers, evenly scaled), `room` metres wider all round: [where it goes in, where it comes out], shares of the way, or null
export function through(p, e, a, c, room = 0) {
  const s2 = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1, w = room / Math.sqrt(s2); let t0 = -Infinity, t1 = Infinity;
  for (let k = 0; k < 3; k++) {
    const i = k * 4, u = ((a[0] - e[12]) * e[i] + (a[1] - e[13]) * e[i + 1] + (a[2] - e[14]) * e[i + 2]) / s2, v = ((c[0] - e[12]) * e[i] + (c[1] - e[13]) * e[i + 1] + (c[2] - e[14]) * e[i + 2]) / s2 - u, lo = p.lo[k] - w, hi = p.hi[k] + w;
    if (Math.abs(v) < 1e-9) { if (u < lo || u > hi) return null; continue; } const m = (lo - u) / v, n = (hi - u) / v; t0 = Math.max(t0, Math.min(m, n)); t1 = Math.min(t1, Math.max(m, n)); if (t0 > t1) return null;
  }
  return [t0, t1];
}
// how far a point is from such a box, metres (0 in it)
export function farFrom(p, e, a) {
  const s2 = e[0] * e[0] + e[1] * e[1] + e[2] * e[2] || 1; let d = 0; for (let k = 0; k < 3; k++) { const i = k * 4, u = ((a[0] - e[12]) * e[i] + (a[1] - e[13]) * e[i + 1] + (a[2] - e[14]) * e[i + 2]) / s2, o = Math.max(p.lo[k] - u, u - p.hi[k], 0); d += o * o; } return Math.sqrt(d * s2);
}
// the box as something solid seen from above: a bar along the longer of its level sides
export function barOf(p, e) {
  const c = [e[12], e[13], e[14]], A = []; let high = 0; for (let k = 0; k < 3; k++) { const i = k * 4, m = (p.lo[k] + p.hi[k]) / 2, h = (p.hi[k] - p.lo[k]) / 2; for (let q = 0; q < 3; q++) c[q] += e[i + q] * m; A.push([e[i] * h, e[i + 2] * h]); high += Math.abs(e[i + 1]) * h; }
  A.sort((a, b) => Math.hypot(...b) - Math.hypot(...a)); const long = Math.hypot(...A[0]) || 1e-6, ux = A[0][0] / long, uz = A[0][1] / long; let r = 0, on = long; for (const [x, z] of A.slice(1)) { r = Math.max(r, Math.abs(x * uz - z * ux)); on = Math.max(on, Math.abs(x * ux + z * uz)); }
  r = Math.min(on, Math.max(0.06, r)); return { x: c[0], z: c[2], r, heading: Math.atan2(ux, uz), half: Math.max(0.01, on - r), from: c[1] - high, top: c[1] + high };
}

// ---- what is seen of it ----
// (glass: a copy of its material that lets what is behind it through, evenly, with no net of dots; drawn after all that is solid, its shape alone first, so that its far side and its bones do not show through its near one)
const THINS = '{ diffuseColor.a *= uSeen.x * ( 1.0 - uSeen.y * ( 1.0 - smoothstep( ' + SEEN.near[0].toFixed(2) + ', ' + SEEN.near[1].toFixed(2) + ', vViewPosition.z ) ) ); }\n';
function wearOn(m) {
  if (!m || !m.isMaterial || m.userData.seen) return; m.userData.seen = [1, 0]; const prev = m.onBeforeCompile, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey'), key = m.customProgramCacheKey;
  // (each copy of the material has numbers of its own: `userData` is copied with it)
  m.onBeforeCompile = function (sh, r) { if (prev) prev.call(this, sh, r); sh.uniforms.uSeen = { value: (this || m).userData.seen }; const at = sh.fragmentShader.includes('#include <opaque_fragment>') ? '#include <opaque_fragment>' : '#include <output_fragment>'; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec2 uSeen;').replace(at, THINS + at); };
  const k0 = 'seen|' + (own ? key.call(m) : String(prev)); m.customProgramCacheKey = () => k0; m.needsUpdate = true;
}
function glassOf(own, shape = false) { const m = own.clone(); m.onBeforeCompile = own.onBeforeCompile; m.customProgramCacheKey = own.customProgramCacheKey; m.transparent = true; m.side = 0; m.depthWrite = shape; m.colorWrite = !shape; return m; }          // (side 0: three.js FrontSide: from inside it there is nothing of its skin to look through)
const LATE = 5;          // (after the water, before the marks of light)
export function makeSeeThrough() {
  const kept = new WeakMap(), on = new Map(); let all = [], was = false;
  const partsIn = (B) => { let K = kept.get(B); if (!K) { const bones = new Map(); B.o.traverse((o) => { if (o.isBone) bones.set(o.name, o); }); K = partsOf(B.M).map((p) => ({ p, b: bones.get(p.bone) })).filter((q) => q.b); kept.set(B, K); } return K; };
  const off = (S) => { for (const w of S.mats) { if (w.mesh.material === w.mine) w.mesh.material = w.own; w.mesh.renderOrder = w.order; w.shape.removeFromParent(); w.shape.material.dispose(); w.mine.dispose(); } S.mats = []; };
  function show(S) {
    const left = 1 - (1 - SEEN.left) * S.k * S.k * (3 - 2 * S.k); if (left >= 1 && S.n <= 0) { if (S.mats.length) off(S); return; }
    if (!S.mats.length) for (const mesh of S.B.meshes) { const own = mesh.material; if (!own || !own.userData.seen) continue; const mine = glassOf(own), shape = mesh.clone(false); shape.material = glassOf(own, true); shape.castShadow = false; shape.renderOrder = LATE; S.mats.push({ mesh, own, mine, shape, order: mesh.renderOrder }); mesh.parent.add(shape); mesh.material = mine; mesh.renderOrder = LATE + 0.1; }
    for (const { own, mine } of S.mats) { mine.userData.seen[0] = left; mine.userData.seen[1] = S.n; if (own.color) mine.color.copy(own.color); if (own.roughness !== undefined) mine.roughness = own.roughness; }          // (its hide wet in the rain, as the others')
  }
  const T = {
    wear(M) { M.scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) wearOn(m); }); },
    glasses(models, keyOf) { const seen = new Set(), out = []; for (const M of models) M.scene.traverse((o) => { if (!o.isMesh || !o.material.userData?.seen) return; const k = keyOf(o.material); if (seen.has(k)) return; seen.add(k); out.push([o, glassOf(o.material), M]); }); return out; },
    update(dt, bodies, eye, him) {
      all = bodies; const e = [eye.x, eye.y, eye.z], step = Math.max(0, dt) / SEEN.secs, held = new Set(), to = him ? [[0, 0], [SEEN.over, 0], [-SEEN.under, 0]].map(([h]) => { const d = [him[0] - e[0], him[1] + h - e[1], him[2] - e[2]], l = Math.hypot(...d) || 1, k = Math.max(0, l - SEEN.stop) / l; return [e[0] + d[0] * k, e[1] + d[1] * k, e[2] + d[2] * k]; }) : [];
      for (const a of bodies) {
        const reach = him ? Math.hypot(him[0] - e[0], him[2] - e[2]) : 0; if (Math.hypot(a.x - e[0], a.z - e[2]) > a.len * 0.75 + reach + 1.5) continue; let S = on.get(a.B), far = Infinity, hides = false; const more = S && S.hides ? SEEN.keep : 0;
        for (const { p, b } of partsIn(a.B)) { const m = b.matrixWorld.elements; far = Math.min(far, farFrom(p, m, e)); if (!hides && him && !a.up && !a.fed) for (const c of to) { const g = through(p, m, e, c, SEEN.room + more); if (g && g[1] > 0 && g[0] < 1) { hides = true; break; } } }
        const inIt = far < SEEN.inside + more, near = far < SEEN.near[1] + 0.3; if (!hides && !inIt && !near) continue; if (!S) on.set(a.B, S = { B: a.B, k: 0, n: 0, mats: [], hides: false }); held.add(S); S.hides = hides || inIt; S.k = clamp(S.k + (S.hides ? step : -step), 0, 1); S.n = clamp(S.n + (near ? step : -step), 0, 1); show(S);
      }
      for (const S of on.values()) if (!held.has(S)) { S.hides = false; S.k = Math.max(0, S.k - step); S.n = Math.max(0, S.n - step); show(S); if (S.k <= 0 && S.n <= 0) on.delete(S.B); }
      return on;
    },
    past(from, dir, want) {
      let W = want, stands = false; const a = [from.x, from.y, from.z], c = [a[0] + dir.x, a[1] + dir.y, a[2] + dir.z];
      for (const q of all) {
        if (q.up || Math.hypot(q.x - a[0], q.z - a[2]) > q.len * 0.75 + want + 1) continue; const L = []; for (const { p, b } of partsIn(q.B)) { const g = through(p, b.matrixWorld.elements, a, c, SEEN.off); if (g && g[1] > 0 && g[0] < want + 0.5) L.push(g); } L.sort((p, r) => p[0] - r[0]);
        // (its parts one after another along the way, as one where they touch: the view stands before the one it would be in, or beyond all of it)
        let g0 = null, g1 = 0; const see = () => { if (g0 !== null && W > g0 && W < g1 + (was ? SEEN.keep : 0) && g0 > SEEN.least - (was ? SEEN.keep : 0)) { W = g0; stands = true; } }; for (const [p, r] of L) { if (g0 !== null && p <= g1) { g1 = Math.max(g1, r); continue; } see(); g0 = p; g1 = r; } see();
      }
      was = stands; return Math.min(want, W);
    },
    front(B) { return partsIn(B).filter((q) => q.p.front).map((q) => barOf(q.p, q.b.matrixWorld.elements)); },
    get seen() { return on; },
  };
  return T;
}
