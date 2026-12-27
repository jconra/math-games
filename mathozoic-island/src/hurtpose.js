// SOMEBODY HURT, SITTING IT OUT (danger.js: your partner): down on the heels, both feet where they stood, the back bent, the forearms on the knees, breathing hard; till somebody helps them up. The legs are Pi Nebula's own for
// crouching (pi-nebula/src/moves.js M.bed), as bend.js has them.          const H = makeHurtPose(P, floor);   H.update(dt, down)   each frame;   H.on
import * as THREE from 'three';
import { setHold } from '../../pi-nebula/src/moves.js';
import { DANGER } from './rules_danger.js?v=1';

const ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export function makeHurtPose(P, floor = () => P.pos.y) {
  let k = 0, t = 0, F = null; const V = () => new THREE.Vector3(), v = V(), M4 = new THREE.Matrix4(), S = DANGER.mate.sits;
  // (a crouch of its own: struck in the middle of a turn on the spot, what is worn there is the turn's, people.js, and that has no hips)
  const bed = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), ahead: V() };
  function measure() {
    const B = P.c.bones; P.c.root.updateMatrixWorld(true); const inv = M4.copy(P.c.root.matrixWorld).invert(), hip = V().addVectors(B.UpperLegL.getWorldPosition(V()), B.UpperLegR.getWorldPosition(V())).multiplyScalar(0.5).applyMatrix4(inv);
    return { hs: hip.y, feet: ['L', 'R'].map((s) => { const L = P.c.bones['LowerLeg' + s]; L.updateWorldMatrix(true, false); const p = L.getWorldPosition(V()).addScaledVector(v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), P.moves.body.b); p.y += P.drawnY - P.c.root.position.y + clamp(floor(p.x, p.z) - P.drawnY, -0.4, 0.4); return p; }) };
  }
  return {
    get on() { return !!F; },
    update(dt, down) {
      if (!down && !F) return; const M = P.moves; if (!F) { F = measure(); F.x = P.pos.x; F.z = P.pos.z; } const mx = P.pos.x - F.x, mz = P.pos.z - F.z; if (mx || mz) { for (const f of F.feet) { f.x += mx; f.z += mz; } F.x = P.pos.x; F.z = P.pos.z; }          // (moved while they sit: their feet go with them, no leg is stretched)
      t += dt; k = clamp(k + (down ? dt / S.down : -dt / S.up)); if (!down && k <= 0) { if (M.bed === bed) M.bed = null; M.hold = null; F = null; return; }
      const e = ease(k), fx = Math.sin(P.heading), fz = Math.cos(P.heading), lx = fz, lz = -fx, size = P.c.size || 1, breath = Math.sin(t * 2.3) * 0.5 + 0.5, lean = S.lean + 0.05 * breath, D = M.bed = bed, y0 = P.drawnY;
      D.k = e; D.footK = 1; D.legs = Math.min(1, e * 4); D.lean = lean * 0.75; D.curl = lean * 0.3 * e; D.roll = 0; D.hips.set(P.pos.x - fx * S.back * size, y0 + F.hs * (S.high + 0.012 * breath), P.pos.z - fz * S.back * size); for (let i = 0; i < 2; i++) D.feet[i].copy(F.feet[i]); D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); D.out = [0.14, 0.3];
      const hand = (s) => { const a = S.hand; return [P.pos.x + fx * a[2] * size + lx * s * a[0] * size, y0 + (a[1] + 0.012 * breath) * size, P.pos.z + fz * a[2] * size + lz * s * a[0] * size]; }, h = ease(clamp(k * 1.6 - 0.6));
      setHold(M, { hands: [hand(1), hand(-1)], palms: [[0, -1, 0], [0, -1, 0]], fingers: [[fx - lx * 0.5, -0.5, fz - lz * 0.5], [fx + lx * 0.5, -0.5, fz + lz * 0.5]], elbows: [[lx * 0.8 - fx * 0.2, -0.2, lz * 0.8 - fz * 0.2], [-lx * 0.8 - fx * 0.2, -0.2, -lz * 0.8 - fz * 0.2]], share: [h, h] });
    },
  };
}
