// BOTH HANDS TO SOMETHING LOW, AND UP WITH IT: an egg out of its nest, into the incubator, a hatchling down to the ground, a hand held low for it to eat from, a hand along its back. You say where the middle of the thing is, each
// frame; how far you bend for it, at the knees and the waist, is worked out (pi-nebula/src/pets/petpose.js planPose: the least that brings the hands there, the weight over the feet), as for bend.js's one hand.
//   const L = makeLift(me)      L.to(dt, c, { wide, thick, hands, palms, look })   each frame before you are walked, while it goes on: c { x, y, z } the middle of what is held; wide: metres between the palms; thick: how far under
//     its middle they are; hands [1, 1]: left and right, or only one; palms 'under' (it lies on them) or 'over' (the hand on its back)
//   L.off(dt)    each frame while nothing is held: up again, the arms down       L.k   how far the arms are there, 0 to 1       L.low   bent down now: your feet stay where they are       L.mid(v)   between the palms, as they are drawn, in the world
import * as THREE from 'three';
import { setHold } from '../../pi-nebula/src/moves.js';
import { planPose } from '../../pi-nebula/src/pets/petpose.js';

const PALM = 0.075, OUT = 0.4, UPS = 0.45, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k);
export function makeLift(me) {
  const v = new THREE.Vector3(), w = new THREE.Vector3(), M4 = new THREE.Matrix4(), V = () => new THREE.Vector3(), M = me.moves; let k = 0, bed = 0, body = null, feet = null, A = null, plan = null, since = 9, last = null, looks = false, share = [0, 0]; const stoop = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), ahead: V() };
  function measures() { const B = me.c.bones; me.c.root.updateMatrixWorld(true); const inv = M4.copy(me.c.root.matrixWorld).invert(), hip = V().addVectors(B.UpperLegL.getWorldPosition(v), B.UpperLegR.getWorldPosition(w)).multiplyScalar(0.5).applyMatrix4(inv), s = B.UpperArmL.getWorldPosition(V()).applyMatrix4(inv); return { hs: hip.y, sh: s.y - hip.y, sx: Math.abs(s.x - hip.x), a: M.body.a, b: M.body.b, u: M.body.u, f: M.body.f, ft: 0.04 * (me.c.size || 1) }; }
  const ankles = () => ['L', 'R'].map((s) => { const L = me.c.bones['LowerLeg' + s]; L.updateWorldMatrix(true, false); const p = L.getWorldPosition(V()).addScaledVector(v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), M.body.b); p.y += me.drawnY - me.c.root.position.y; return p; });
  const wide = () => { const fx = Math.sin(me.heading), fz = Math.cos(me.heading); return [fx, fz, fz, -fx]; };          // (ahead of you, and to your left)
  function lay(dt) {
    const [fx, fz, lx, lz] = wide(), P = me.pos, y0 = me.drawnY, c = last.c, o = last.o, n = o.palms === 'over' ? -1 : 1, z = (c.x - P.x) * fx + (c.z - P.z) * fz - PALM, y = c.y - y0 - n * (o.thick + 0.02);
    // (how far to bend: asked ten times a second, and gone to smoothly)
    if ((since += dt) > 0.1 || !plan) { since = 0; body ||= measures(); const side = o.hands[0] && o.hands[1] ? body.sx : body.sx * 0.8, R = (body.u + body.f) * 0.9, up = Math.hypot(z, y - body.hs - body.sh) < R; plan = up ? { lean: 0, drop: 0, back: 0 } : planPose(body, { x: side, y, z: Math.max(0.1, z) }, 'cat'); }
    A ||= { lean: 0, drop: 0, back: 0 }; const s = 1 - Math.exp(-dt * 7); for (const q of ['lean', 'drop', 'back']) A[q] += ((k > 0.02 ? plan[q] : 0) - A[q]) * s; const low = plan.lean + plan.drop > 0.04; bed = clamp(bed + (low ? dt / 0.25 : -dt / 0.35));
    if (bed > 0) {
      if (!feet) feet = ankles(); const D = M.bed = stoop; /* (its own: the steps of a turn on the spot, people.js, are worn there too, and have no hips) */ D.k = ease(bed); D.footK = 1; D.legs = Math.min(1, bed * 4); D.lean = A.lean * 0.8; D.curl = A.lean * 0.25; D.roll = 0; D.hips.set(P.x - fx * A.back, y0 + body.hs - A.drop, P.z - fz * A.back); for (let i = 0; i < 2; i++) D.feet[i].copy(feet[i]); D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); D.out = [0.1, 0.35];
    } else if (feet) { if (M.bed === stoop) M.bed = null; feet = null; }
    const H = { hands: [null, null], palms: [null, null], fingers: [null, null], elbows: [null, null], share: [ease(share[0]), ease(share[1])] };
    for (const i of [0, 1]) if (share[i] > 0) { const q = i ? -1 : 1, two = o.hands[0] && o.hands[1], out = two ? q * o.wide / 2 : 0; H.hands[i] = [c.x + lx * out - fx * PALM, c.y - n * (o.thick + 0.02), c.z + lz * out - fz * PALM]; H.palms[i] = n > 0 ? [-lx * q * (two ? 0.75 : 0.1) + fx * 0.1, two ? 0.65 : 1, -lz * q * (two ? 0.75 : 0.1) + fz * 0.1] : [0, -1, 0]; H.fingers[i] = [fx * 0.9 - lx * q * 0.25, n > 0 ? 0.05 : -0.1, fz * 0.9 - lz * q * 0.25]; H.elbows[i] = [lx * q * 0.6 - fx * 0.45, -0.65, lz * q * 0.6 - fz * 0.45]; }
    setHold(M, H); M.look = last.look || null; looks = true;
  }
  return {
    get k() { return Math.max(...share); }, get low() { return bed > 0; }, get on() { return k > 0; },
    to(dt, c, { wide = 0.2, thick = 0.06, hands = [1, 1], palms = 'under', look = null } = {}) { k = clamp(k + dt / OUT); share = share.map((s, i) => clamp(s + (hands[i] ? dt / OUT : -dt / OUT))); last = { c: { x: c.x, y: c.y, z: c.z }, o: { wide, thick, hands, palms }, look: look === false ? null : (last?.look || V()).copy(look || c) }; lay(dt); },
    off(dt) { if (!k && !bed) return; k = clamp(k - dt / UPS); share = share.map((s) => clamp(s - dt / UPS)); plan = { lean: 0, drop: 0, back: 0 }; since = 0; last.look = null; lay(dt); if (k <= 0 && bed <= 0) { M.hold = null; if (M.bed === stoop) M.bed = null; feet = null; if (looks) { M.look = null; looks = false; } A = plan = null; } },
    mid(out = new THREE.Vector3()) { const B = me.c.bones, [fx, fz] = wide(), o = last ? last.o : { thick: 0.06, hands: [1, 1] }; B.WristL.getWorldPosition(v); B.WristR.getWorldPosition(w); if (o.hands[0] && o.hands[1]) out.addVectors(v, w).multiplyScalar(0.5); else out.copy(o.hands[0] ? v : w); out.x += fx * PALM; out.z += fz * PALM; out.y += (o.palms === 'over' ? -1 : 1) * (o.thick + 0.02); return out; },
    // before your chest, in both arms
    chest(out = new THREE.Vector3(), z = 0.33, y = 1.1) { const [fx, fz] = wide(), s = me.c.size || 1; return out.set(me.pos.x + fx * z * s, me.drawnY + y * s, me.pos.z + fz * z * s); },
  };
}
