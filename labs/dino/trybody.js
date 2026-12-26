// THE TRY PAGE'S PERSON, two things his body does while he feeds an animal (trytame.js), both copied from the game (labs take nothing from it), so that the films here show what it would show:
//   makeArms(c)   his own hands and arms seen through his own eyes (mathozoic-island/src/arms.js, whole): .show(on) each frame
//   makeBend(me)  he bends down and puts something on the ground (mathozoic-island/src/bend.js, the hand into a bush): .start('put', { x, y, z }, { times: 1 }), .update(dt) -> 'dip': it lies there; .on
// Pi Nebula's leg and arm sums do the bending (moves.js M.bed, M.hold; pets/petpose.js planPose).
import * as THREE from 'three';
import { setHold } from '../../pi-nebula/src/moves.js';
import { planPose } from '../../pi-nebula/src/pets/petpose.js';

const BELOW = /^(UpperArm|LowerArm|Wrist|Hand|Index|Middle|Ring|Pinky|Thumb)/;
// WHERE THE ARMS ARE CUT FROM THE COAT: the open ends closed with the same cloth, or looking down you see into two empty sleeves. all, own: triangles (indices) of the whole
// mesh and of the arms; key(i): one name for all the corners at the same place (a seam has two). -> the triangles that close them
function capsOf(all, own, key) {
  const edges = (I) => { const n = new Map(); for (let f = 0; f < I.length; f += 3) for (let j = 0; j < 3; j++) { const a = key(I[f + j]), b = key(I[f + (j + 1) % 3]); if (a === b) continue; const k = a < b ? a + '|' + b : b + '|' + a; n.set(k, (n.get(k) || 0) + 1); } return n; };
  const whole = edges(all), arm = edges(own), next = new Map(), at = new Map(); for (let f = 0; f < own.length; f += 3) for (let j = 0; j < 3; j++) { const i = own[f + j], q = own[f + (j + 1) % 3], a = key(i), b = key(q), k = a < b ? a + '|' + b : b + '|' + a; if (a !== b && arm.get(k) === 1 && whole.get(k) > 1) { next.set(b, a); at.set(a, i); at.set(b, q); } }
  const out = []; while (next.size) { const first = next.keys().next().value, loop = [first]; let v = next.get(first); next.delete(first); while (v != null && v !== first && loop.length < 4000) { loop.push(v); const n = next.get(v); next.delete(v); v = n; } if (loop.length < 6) continue; for (let i = 1; i + 1 < loop.length; i++) out.push(at.get(loop[0]), at.get(loop[i]), at.get(loop[i + 1])); }
  return out;
}
// (their own corners, a plain bit of cloth each: the picture of the cloth's one spot at the loop's first corner, or it would be smeared across the hole)
const GET = ['getX', 'getY', 'getZ', 'getW'];
function closing(g, caps) {
  const G = new THREE.BufferGeometry(), pick = (A, of) => { const n = A.itemSize, out = new THREE.BufferAttribute(new Float32Array(caps.length * n), n); for (let i = 0; i < caps.length; i++) for (let j = 0; j < n; j++) out.array[i * n + j] = A[GET[j]](of(i)); return out; };
  for (const k in g.attributes) { const one = /^(uv|color)/.test(k), A = pick(g.attributes[k], (i) => caps[one ? i - i % 3 : i]); G.setAttribute(k, k === 'skinIndex' ? new THREE.BufferAttribute(Uint16Array.from(A.array), 4) : A); } for (const k in g.morphAttributes) G.morphAttributes[k] = g.morphAttributes[k].map((A) => pick(A, (i) => caps[i])); G.morphTargetsRelative = g.morphTargetsRelative; return G;
}
export function makeArms(c) {
  const list = []; let shown = false;
  function make() {
    const found = []; c.root.traverse((o) => { if (o.isSkinnedMesh) found.push(o); });
    for (const o of found) {
      const g = o.geometry, S = g.attributes.skinIndex, W = g.attributes.skinWeight, names = o.skeleton.bones.map((b) => BELOW.test(b.name)), I = g.index ? g.index.array : null; if (!S || !W || !I) continue;
      const own = new Uint8Array(S.count); for (let i = 0; i < S.count; i++) { let k = 0; for (let j = 0; j < 4; j++) if (names[S.getComponent(i, j)]) k += W.getComponent(i, j); own[i] = k > 0.6 ? 1 : 0; }
      const parts = Array.isArray(o.material) && g.groups.length ? g.groups : [{ start: 0, count: I.length, materialIndex: 0 }];
      for (const p of parts) {
        const idx = []; for (let f = p.start; f < p.start + p.count; f += 3) if (own[I[f]] && own[I[f + 1]] && own[I[f + 2]]) idx.push(I[f], I[f + 1], I[f + 2]); if (idx.length < 30) continue;
        const P = g.attributes.position, key = (i) => Math.round(P.getX(i) * 1e4) + ',' + Math.round(P.getY(i) * 1e4) + ',' + Math.round(P.getZ(i) * 1e4), caps = capsOf(I, idx, key);
        const from = Array.isArray(o.material) ? o.material[p.materialIndex] : o.material, keep = from.userData; from.userData = {}; const m = from.clone(); from.userData = keep; m.side = THREE.DoubleSide; m.onBeforeCompile = (sh, r) => { from.onBeforeCompile.call(m, sh, r); if (sh.uniforms.uLabGone) sh.uniforms.uLabGone = { value: 0 }; };      // (you are dissolved, light.js ghost; your arms are not)
        m.customProgramCacheKey = from.customProgramCacheKey;
        const h = new THREE.BufferGeometry(); for (const k in g.attributes) h.setAttribute(k, g.attributes[k]); for (const k in g.morphAttributes) h.morphAttributes[k] = g.morphAttributes[k]; h.setIndex(idx);
        for (const G of caps.length ? [h, closing(g, caps)] : [h]) {
          const q = new THREE.SkinnedMesh(G, m); q.name = 'own arms'; q.bind(o.skeleton, o.bindMatrix); q.bindMode = o.bindMode; q.frustumCulled = false; q.castShadow = false; q.receiveShadow = o.receiveShadow; if (o.morphTargetInfluences) { q.morphTargetInfluences = o.morphTargetInfluences; q.morphTargetDictionary = o.morphTargetDictionary; } q.visible = false; o.parent.add(q); q.position.copy(o.position); q.quaternion.copy(o.quaternion); q.scale.copy(o.scale); list.push({ q, from });
        }
      }
    }
  }
  return {
    get shown() { return shown; }, list,
    // (made the first time, behind the loading notice; the light on them is what falls on the rest of you)
    make() { if (!list.length) make(); },
    show(on) { if (on && !list.length) make(); if (on) for (const { q, from } of list) { q.material.colorWrite = q.material.depthWrite = true; q.material.color?.copy(from.color); if ('envMapIntensity' in from) { q.material.envMapIntensity = from.envMapIntensity; q.material.envMap = from.envMap; } } if (on === shown) return; shown = on; for (const { q } of list) q.visible = on; },
  };
}

const DOWN = 0.7, UP = 0.6, OFF = 0.22, TO = 0.45, THERE = 0.3, BACK = 0.45, AT = 0.12;          // (seconds: bending down, up, up at once; the hand going there, staying, coming back)
const ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function makeBend(me, floor = () => me.pos.y) {
  let R = null; const v = new THREE.Vector3(), w = new THREE.Vector3(), M4 = new THREE.Matrix4(), V = () => new THREE.Vector3();
  function measures() {
    const B = me.c.bones, M = me.moves; me.c.root.updateMatrixWorld(true); const inv = M4.copy(me.c.root.matrixWorld).invert(), hip = V().addVectors(B.UpperLegL.getWorldPosition(v), B.UpperLegR.getWorldPosition(w)).multiplyScalar(0.5).applyMatrix4(inv), s = B.UpperArmL.getWorldPosition(V()).applyMatrix4(inv), h = B.Head.getWorldPosition(V()).applyMatrix4(inv);
    return { hs: hip.y, sh: s.y - hip.y, sx: s.x - hip.x, head: h.y - s.y, a: M.body.a, b: M.body.b, u: M.body.u, f: M.body.f, ft: 0.04 * (me.c.size || 1) };
  }
  const ankles = () => ['L', 'R'].map((s) => { const L = me.c.bones['LowerLeg' + s]; L.updateWorldMatrix(true, false); const p = L.getWorldPosition(V()).addScaledVector(v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), me.moves.body.b); p.y += me.drawnY - me.c.root.position.y; p.up = clamp(floor(p.x, p.z) - me.drawnY, -0.4, 0.4); return p; });      // (up: the ground there over the ground you stand on)
  const B = {
    get on() { return !!R; }, get k() { return R ? ease(R.k) : 0; }, get how() { return R && R.how; },
    start(how, at, { times = 2 } = {}) { R = { how, at: V().copy(at), times, k: 0, arm: 0, t: 0, n: 0, part: 'to', body: measures(), feet: ankles(), up: false, off: false, mouth: 0, wrist: null }; },
    finish() { if (R) R.up = true; },
    stop() { if (R && !R.off) { R.up = R.off = true; R.k0 = Math.max(1e-3, R.k); R.e0 = ease(R.k); } },
    update(dt) {
      if (!R) return null; const M = me.moves; let said = null; R.t += dt; R.k = clamp(R.k + (R.up ? -dt / (R.off ? OFF : UP) : dt / DOWN)); R.arm = clamp(R.arm + (R.up ? -dt / (R.off ? OFF : 0.45) : R.k > 0.45 ? dt / 0.4 : 0));
      if (R.up && R.k <= 0 && R.arm <= 0) { M.bed = null; M.hold = null; M.look = null; R = null; return 'done'; }
      // the hand: there, back (to the mouth, or drawn out of the leaves), and again
      if (!R.up && R.arm >= 1) { R.p = (R.p || 0) + dt; const long = { to: R.n ? TO : 0.1, there: THERE, back: BACK, at: AT }[R.part]; if (R.p >= long) { R.p = 0; if (R.part === 'to') { R.part = 'there'; said = 'dip'; } else if (R.part === 'there') { R.part = 'back'; said = 'up'; } else if (R.part === 'back') { R.part = 'at'; said = 'side'; } else { R.n++; R.part = 'to'; if (R.n >= R.times) R.up = true; } } }
      const u = clamp((R.p || 0) / { to: R.n ? TO : 0.1, there: THERE, back: BACK, at: 1 }[R.part]); R.mouth = R.up ? R.mouth : R.part === 'to' ? (R.n ? 1 - ease(u) : 0) : R.part === 'there' ? 0 : R.part === 'back' ? ease(u) : 1;
      const fx = Math.sin(me.heading), fz = Math.cos(me.heading), lx = fz, lz = -fx, H = R.body, size = me.c.size || 1, m = R.mouth, P = me.pos, y0 = me.drawnY;
      // where the wrist goes: behind and over the place, the fingers toward it
      const reach = (p, out, up) => V().copy(p).add(w.set(-fx * out, up, -fz * out)), low = reach(R.at, 0.1, 0), T = { x: (low.x - P.x) * lx + (low.z - P.z) * lz, y: low.y - y0, z: (low.x - P.x) * fx + (low.z - P.z) * fz };
      R.plan ||= planPose({ ...H }, T, 'cat'); const A = R.plan, ek = R.off ? R.e0 * (R.k / R.k0) ** 3 : ease(R.k), rise = 0.1 * m;
      const D = M.bed && M.bed.crouch ? M.bed : (M.bed = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), ahead: V() }), lean = A.lean * (1 - rise);
      D.k = ek; D.footK = R.off ? 0 : 1; D.legs = Math.min(1, ek * 4); D.lean = lean * 0.8; D.curl = lean * 0.25 * ek; D.roll = -A.roll; const away = -(0.07 * size + A.away);
      D.hips.set(P.x - fx * A.back + lx * away, y0 + H.hs - A.drop * (1 - rise * 0.6), P.z - fz * A.back + lz * away); for (let i = 0; i < 2; i++) { D.feet[i].copy(R.feet[i]); D.feet[i].y += R.feet[i].up * ease(R.k); } D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); D.out = [0.1, 0.35];
      const side = V().set(P.x + fx * (T.z - 0.2) + lx * (H.sx + 0.04), low.y + 0.06, P.z + fz * (T.z - 0.2) + lz * (H.sx + 0.04));
      const wrist = low.clone().lerp(side, m); wrist.y += Math.sin(m * Math.PI) * 0.03; const ea = ease(R.arm), mix = (a, b) => V().copy(a).lerp(b, m).normalize().toArray();
      const palm = mix(w.set(-lx * 0.3, R.part === 'to' ? 0.8 - 1.6 * ease(clamp((R.arm - 0.6) / 0.4)) : -0.8, -lz * 0.3), v.set(0, 1, 0)), fingers = mix(w.set(fx, -0.1, fz), v.set(fx, 0.2, fz));
      setHold(M, { hands: [wrist.toArray(), null], palms: [palm, null], fingers: [fingers, null], elbows: [[lx * 0.75 - fx * 0.3, -0.45, lz * 0.75 - fz * 0.3], null], share: [ea, 0] });
      const need = 0.3 * size - T.z; M.look = R.up && R.k < 0.5 ? null : V().copy(R.at).add(w.set(fx * Math.max(0, need + 0.5 * m), 0.35 * m, fz * Math.max(0, need + 0.5 * m))); return said;
    },
  };
  return B;
}
