// SOMEBODY HURT, KNEELING TILL HELP COMES (danger.js: your partner): one step ahead with the left foot, down on the right knee, the back nearly upright, so that they are seen over the ferns; the left hand on the knee, the
// right one held to the ribs, breathing hard. The legs are Pi Nebula's own for crouching (pi-nebula/src/moves.js M.bed), as bend.js has them; here with a pole for each leg and a foot that stands on its toes.
//   const H = makeHurtPose(P, floor);   H.update(dt, down)   each frame;   H.on, H.k (0 standing, 1 down)
import * as THREE from 'three';
import { setHold } from '../../pi-nebula/src/moves.js';
import { DANGER } from './rules_danger.js?v=11';

const ease = (k) => k * k * (3 - 2 * k), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), part = (k, a, b) => ease(clamp((k - a) / (b - a)));
// where everything is, kneeling: metres ahead of and over the ground they stand on, for a thigh a and a shin b (S: DANGER.mate.kneels). Plain sums (tests/hurtpose.test.mjs)
export function kneeling({ a, b }, S) {
  const hip = S.knee + a * Math.cos(S.tilt), knee = a * Math.sin(S.tilt), ankle = knee - Math.sqrt(Math.max(0, b * b - (S.toes - S.knee) ** 2)), over = S.sole + b, ahead = Math.sqrt(Math.max(0, a * a - (over - hip) ** 2));          // (the knee that is up stands over its foot)
  return { hip, back: [ankle, S.toes], down: [knee, S.knee], front: [ahead, S.sole], up: [ahead, over] };
}
export function makeHurtPose(P, floor = () => P.pos.y) {
  let k = 0, t = 0, F = null; const V = () => new THREE.Vector3(), v = V(), S = DANGER.mate.kneels;
  // (a crouch of its own: struck in the middle of a turn on the spot, what is worn there is the turn's, people.js, and that has no hips)
  const bed = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), poles: [V(), V()], flats: [1, 1], point: S.point, ahead: V() };
  // (the feet as they stood; how the ground lies where the two feet and the knee are to be)
  function measure() {
    P.c.root.updateMatrixWorld(true); const lie = (x, z) => clamp(floor(x, z) - P.drawnY, -0.3, 0.3) || 0, feet = ['L', 'R'].map((s) => { const L = P.c.bones['LowerLeg' + s]; L.updateWorldMatrix(true, false); const p = L.getWorldPosition(V()).addScaledVector(v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), P.moves.body.b); p.y += P.drawnY - P.c.root.position.y + lie(p.x, p.z); return p; });
    const B = P.c.bones, hs = V().addVectors(B.UpperLegL.getWorldPosition(V()), B.UpperLegR.getWorldPosition(V())).multiplyScalar(0.5).y - P.c.root.position.y, K = kneeling(P.moves.body, S), fx = Math.sin(P.heading), fz = Math.cos(P.heading), at = (ahead, side) => lie(P.pos.x + fx * ahead + fz * side, P.pos.z + fz * ahead - fx * side), knee = at(K.down[0], -S.wide);
    return { hs, K, feet, lies: [at(K.front[0], S.wide), Math.max(knee, at(K.back[0], -S.wide))], knee, x: P.pos.x, z: P.pos.z };
  }
  const H = {
    get on() { return !!F; }, get k() { return ease(k); },
    update(dt, down) {
      if (!down && !F) return; const M = P.moves; if (!F) F = measure(); const mx = P.pos.x - F.x, mz = P.pos.z - F.z; if (mx || mz) { for (const f of F.feet) { f.x += mx; f.z += mz; } F.x = P.pos.x; F.z = P.pos.z; }          // (moved while they kneel: their feet go with them, no leg is stretched)
      t += dt; k = clamp(k + (down ? dt / S.down : -dt / S.up)); if (!down && k <= 0) { if (M.bed === bed) M.bed = null; M.hold = null; F = null; return; }
      const e = part(k, 0.15, 1), fx = Math.sin(P.heading), fz = Math.cos(P.heading), lx = fz, lz = -fx, size = P.c.size || 1, breath = Math.sin(t * 2.3) * 0.5 + 0.5, D = M.bed = bed, y0 = P.drawnY, K = F.K, at = (out, ahead, side, up) => out.set(P.pos.x + fx * ahead + lx * side, y0 + up, P.pos.z + fz * ahead + lz * side), sink = F.knee * e;
      // (first the left foot a step ahead, then the right one back onto its toes as the knee goes down; each lifted a little on its way)
      const steps = [part(k, 0, 0.5), part(k, 0.12, 0.8)], to = [K.front, K.back]; for (const i of [0, 1]) { const q = steps[i]; at(v, to[i][0], (i ? -1 : 1) * S.wide, to[i][1] + F.lies[i]); D.feet[i].copy(F.feet[i]).lerp(v, q); D.feet[i].y += Math.sin(q * Math.PI) * S.lift; }
      const lean = S.lean + 0.045 * breath, hip = F.hs + (K.hip - F.hs) * e + sink - 0.008 * breath * e; at(D.hips, 0, 0, K.hip + sink - 0.008 * breath); D.k = e; D.footK = 1; D.legs = Math.min(1, k * 5); D.lean = lean * 0.7; D.curl = lean * 0.45 * e; D.roll = 0; D.out = [0.12, 0.05]; D.ahead.set(fx, 0, fz); D.pole.set(fx, 0, fz); D.poles[0].copy(D.pole); D.poles[1].set(fx * (1 - 0.6 * steps[1]), -steps[1], fz * (1 - 0.6 * steps[1])); D.flats[1] = 1 - steps[1];
      // (the left hand on the knee that is up; the right on the ribs)
      const h = part(k, 0.45, 1), u = S.hand, bent = (D.lean + lean * 0.45) * e, G = (ahead, side, up) => at(v, ahead, side, up).toArray(), rib = [u.ribs[1] * Math.sin(bent) + u.ribs[2] * size, u.ribs[0] * size, hip + u.ribs[1] * size * Math.cos(bent)];
      setHold(M, { hands: [G(K.up[0] - u.knee[1], S.wide + u.knee[0], K.up[1] + F.lies[0] + u.knee[2]), G(rib[0], rib[1], rib[2] + 0.006 * breath)], palms: [[0, -1, 0], [-fx, 0, -fz]], fingers: [[fx - lx * 0.25, -0.45, fz - lz * 0.25], [lx - fx * 0.15, -0.12, lz - fz * 0.15]], elbows: [[lx * 0.9 - fx * 0.2, -0.3, lz * 0.9 - fz * 0.2], [-lx * 0.8 - fx * 0.3, -0.5, -lz * 0.8 - fz * 0.3]], share: [h, h] });
    },
  };
  return H;
}
