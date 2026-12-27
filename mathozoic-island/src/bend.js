// BENDING DOWN: a hand to the water and up to the mouth, or into a berry bush and back, by you. The stoop is Pi Nebula's own for petting a small dog or a cat
// (pi-nebula/src/pets/petpose.js planPose: the least bending that brings the hand there, the weight kept over the feet; moves.js M.bed: the hips down and back, each leg
// bent at hip, knee and ankle over a foot that stays where it stood; M.hold: the arm bent at shoulder, elbow and wrist). The left hand does it: the tool stays in the right.
//   const B = makeBend(me)
//   B.start('drink' | 'pick', at, { times })   at: { x, y, z } the water's face, or the berries; times: how many times the hand goes there
//                    step: { to: [x, z, heading], sole } the last step there is taken as you bend: the page moves you by B.stepped (0 to 1, null: none), the feet are stepped here; sole: an ankle's height over the ground
//   B.update(dt)     each frame before you are walked; gives what has just happened: 'dip' (the hand is there), 'up' (it comes away), 'sip' (at the mouth), 'done' (up again), or null
//   B.stop()         walking off: up at once from wherever it is      B.finish()  up now, in its own time      B.on, B.k (how far down, 0 to 1)
import * as THREE from 'three';
import { setHold } from '../../pi-nebula/src/moves.js';
import { planPose } from '../../pi-nebula/src/pets/petpose.js';

const STEP = 0.5, DOWN = 0.7, UP = 0.6, OFF = 0.22, TO = 0.45, THERE = 0.22, BACK = 0.5, AT = 0.4;          // (seconds: bending down, up, up at once; the hand going there, staying, coming back, and staying at the mouth or the side)
const ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function makeBend(me, floor = () => me.pos.y) {
  let R = null; const v = new THREE.Vector3(), w = new THREE.Vector3(), M4 = new THREE.Matrix4(), V = () => new THREE.Vector3(), bed = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), ahead: V() };          // (a crouch of its own: a turn on the spot, people.js, may still be worn there, and has no hips)
  function measures() {
    const B = me.c.bones, M = me.moves; me.c.root.updateMatrixWorld(true); const inv = M4.copy(me.c.root.matrixWorld).invert(), hip = V().addVectors(B.UpperLegL.getWorldPosition(v), B.UpperLegR.getWorldPosition(w)).multiplyScalar(0.5).applyMatrix4(inv), s = B.UpperArmL.getWorldPosition(V()).applyMatrix4(inv), h = B.Head.getWorldPosition(V()).applyMatrix4(inv);
    return { hs: hip.y, sh: s.y - hip.y, sx: s.x - hip.x, head: h.y - s.y, a: M.body.a, b: M.body.b, u: M.body.u, f: M.body.f, ft: 0.04 * (me.c.size || 1) };
  }
  const ankles = () => ['L', 'R'].map((s) => { const L = me.c.bones['LowerLeg' + s]; L.updateWorldMatrix(true, false); const p = L.getWorldPosition(V()).addScaledVector(v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), me.moves.body.b); p.y += me.drawnY - me.c.root.position.y; p.up = clamp(floor(p.x, p.z) - me.drawnY, -0.4, 0.4); return p; });      // (up: the ground there over the ground you stand on)
  const B = {
    get on() { return !!R; }, get k() { return R ? ease(R.k) : 0; }, get how() { return R && R.how; }, get stepped() { return R && R.step && !R.off ? clamp(R.t / STEP) : null; },
    start(how, at, { times = 2, step = null } = {}) { R = { step, how, at: V().copy(at), times, k: 0, arm: 0, t: 0, n: 0, part: 'to', body: measures(), feet: ankles(), up: false, off: false, mouth: 0, wrist: null }; if (step) { const [x, z, h] = step.to, c = Math.cos(h), s = Math.sin(h), size = me.c.size || 1; R.go = [1, -1].map((g) => { const a = 0.1 * g * size, b = 0.05 * g * size, p = V().set(x + c * a + s * b, 0, z - s * a + c * b); p.y = floor(p.x, p.z) + step.sole; return p; }); R.was = R.feet.map((p) => p.clone()); } },
    finish() { if (R) R.up = true; },
    stop() { if (R && !R.off) { R.up = R.off = true; R.k0 = Math.max(1e-3, R.k); R.e0 = ease(R.k); } },
    update(dt) {
      if (!R) return null; const M = me.moves; let said = null; R.t += dt; R.k = clamp(R.k + (R.up ? -dt / (R.off ? OFF : UP) : dt / DOWN)); R.arm = clamp(R.arm + (R.up ? -dt / (R.off ? OFF : 0.45) : R.k > 0.45 ? dt / 0.4 : 0));
      if (R.up && R.k <= 0 && R.arm <= 0) { M.bed = null; M.hold = null; M.look = null; R = null; return 'done'; }
      // the hand: there, back (to the mouth, or drawn out of the leaves), and again
      const drink = R.how === 'drink'; if (!R.up && R.arm >= 1) { R.p = (R.p || 0) + dt; const long = { to: R.n ? TO : 0.1, there: THERE, back: BACK, at: drink ? AT : 0.12 }[R.part]; if (R.p >= long) { R.p = 0; if (R.part === 'to') { R.part = 'there'; said = 'dip'; } else if (R.part === 'there') { R.part = 'back'; said = 'up'; } else if (R.part === 'back') { R.part = 'at'; said = 'sip'; } else { R.n++; R.part = 'to'; if (R.n >= R.times) R.up = true; } } }
      const u = clamp((R.p || 0) / { to: R.n ? TO : 0.1, there: THERE, back: BACK, at: 1 }[R.part]); R.mouth = R.up ? R.mouth : R.part === 'to' ? (R.n ? 1 - ease(u) : 0) : R.part === 'there' ? 0 : R.part === 'back' ? ease(u) : 1;
      const fx = Math.sin(me.heading), fz = Math.cos(me.heading), lx = fz, lz = -fx, H = R.body, size = me.c.size || 1, m = R.mouth, P = me.pos, y0 = me.drawnY;
      // where the wrist goes: behind and over the place, the fingers toward it
      const reach = (p, out, up) => V().copy(p).add(w.set(-fx * out, up, -fz * out)), low = reach(R.at, drink ? 0.09 : 0.1, drink ? 0.05 : 0), T = { x: (low.x - P.x) * lx + (low.z - P.z) * lz, y: low.y - y0, z: (low.x - P.x) * fx + (low.z - P.z) * fz };
      if (!R.plan) { let Q = T; if (R.step) { const [x, z, h] = R.step.to, s = Math.sin(h), c = Math.cos(h), px = R.at.x - s * (drink ? 0.09 : 0.1), pz = R.at.z - c * (drink ? 0.09 : 0.1); Q = { x: (px - x) * c - (pz - z) * s, y: low.y - floor(x, z), z: (px - x) * s + (pz - z) * c }; } R.plan = planPose({ ...H }, Q, 'cat'); } const A = R.plan, ek = R.off ? R.e0 * (R.k / R.k0) ** 3 : ease(R.k), rise = drink ? 0.25 * m : 0.1 * m;
      const D = M.bed = bed, lean = A.lean * (1 - rise);
      D.k = ek; D.footK = R.off ? 0 : 1; D.legs = Math.min(1, ek * 4); D.lean = lean * 0.8; D.curl = lean * 0.25 * ek; D.roll = -A.roll; const away = -(0.07 * size + A.away);
      D.hips.set(P.x - fx * A.back + lx * away, y0 + H.hs - A.drop * (1 - rise * 0.6), P.z - fz * A.back + lz * away); if (R.step) for (let i = 0; i < 2; i++) { const u = ease(clamp((R.t / STEP - (i ? 0.35 : 0)) / 0.65)); R.feet[i].copy(R.was[i]).lerp(R.go[i], u); R.feet[i].y += Math.sin(u * Math.PI) * 0.055; R.feet[i].up = 0; }
      for (let i = 0; i < 2; i++) { D.feet[i].copy(R.feet[i]); D.feet[i].y += R.feet[i].up * ease(R.k); } D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); D.out = [0.1, 0.35];
      // (the mouth: ahead of where the bent back holds the head; the hand comes to it cupped, the palm up and toward the face)
      const top = H.sh + H.head * 0.9, hy = D.hips.y + top * Math.cos(lean), hz = -A.back + top * Math.sin(lean) + 0.12, mouth = V().set(P.x + fx * (hz + 0.04) + lx * 0.085, hy - 0.115, P.z + fz * (hz + 0.04) + lz * 0.085), side = V().set(P.x + fx * (T.z - 0.2) + lx * (H.sx + 0.04), low.y + 0.06, P.z + fz * (T.z - 0.2) + lz * (H.sx + 0.04));
      const wrist = low.clone().lerp(drink ? mouth : side, m); wrist.y += Math.sin(m * Math.PI) * 0.03; const ea = ease(R.arm), mix = (a, b) => V().copy(a).lerp(b, m).normalize().toArray();
      const palm = drink ? mix(w.set(fx * 0.25, 1, fz * 0.25), v.set(-fx * 0.75, 0.65, -fz * 0.75)) : mix(w.set(-lx * 0.4, 0.6, -lz * 0.4), v.set(0, 1, 0)), fingers = drink ? mix(w.set(fx, -0.55, fz), v.set(-lx + fx * 0.15, 0.15, -lz + fz * 0.15)) : mix(w.set(fx, 0.1, fz), v.set(fx, 0.2, fz));
      setHold(M, { hands: [wrist.toArray(), null], palms: [palm, null], fingers: [fingers, null], elbows: [[lx * 0.75 - fx * 0.3, -0.45, lz * 0.75 - fz * 0.3], null], share: [ea, 0] });
      const need = 0.3 * size - T.z; M.look = R.up && R.k < 0.5 ? null : V().copy(R.at).add(w.set(fx * Math.max(0, need + 0.5 * m), 0.35 * m, fz * Math.max(0, need + 0.5 * m))); return said;
    },
  };
  return B;
}
