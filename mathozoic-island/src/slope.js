// FEET ON THE GROUND WHERE IT SLOPES: the walking and standing clips are made for a level floor, so on a bank one shoe is in the earth and the other
// over it. After someone's pose is made for the picture, each leg is bent (or the whole body let down a little) so that its shoe is as high over the
// ground under it as the clip has it over the floor, and the shoe lies along the slope. bend() is plain numbers (tests/slope.test.mjs).
//   const S = makeSlope({ THREE, height(x, z), tilt })      height: the ground as it is drawn;
//   S.off()                       first thing in a step: the legs back as the clips left them
//   S.on(dt, P, k)                last thing: P (a player.js person) stood on the ground, k 0 (as on a floor) to 1
// most: how far a shoe is raised or let down, metres; drop: the body, for the lower one; quick: how soon the body follows (1/s); jump: a shoe keeps
// to the ground as it swings (a runner's crosses a bank at 9 m/s: eased, it would be a hand's breadth in the earth) and only a true step in the
// ground is taken no faster than this, m/s; lean: how far a shoe tips, radians
export const SLOPE = { most: 0.55, drop: 0.3, quick: 16, jump: 9, lean: 0.8, flat: 0.13 };
// the knee of a leg of lengths a and b from hip h to ankle t, bent toward `pole` (arrays; the ankle brought in if it is out of reach)
export function bend(h, t, a, b, pole, out = {}) {
  let dx = t[0] - h[0], dy = t[1] - h[1], dz = t[2] - h[2], d = Math.hypot(dx, dy, dz) || 1e-6; const most = (a + b) * 0.998, least = Math.abs(a - b) + 0.03, r = Math.max(least, Math.min(most, d)); dx /= d; dy /= d; dz /= d;
  const along = (a * a - b * b + r * r) / (2 * r), up = Math.sqrt(Math.max(0, a * a - along * along)); let px = pole[0], py = pole[1], pz = pole[2]; const q = px * dx + py * dy + pz * dz; px -= dx * q; py -= dy * q; pz -= dz * q; const l = Math.hypot(px, py, pz) || 1;
  out.knee = [h[0] + dx * along + px / l * up, h[1] + dy * along + py / l * up, h[2] + dz * along + pz / l * up]; out.ankle = [h[0] + dx * r, h[1] + dy * r, h[2] + dz * r]; return out;
}
export function makeSlope({ THREE, height }) {
  const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), H = V(), K = V(), A = V(), T = V(), K2 = V(), F = V(), a = V(), b = V(), n = V(), up = new THREE.Vector3(0, 1, 0), dq = Q(), wq = Q(), pq = Q(), fq = Q(), tq = Q(), got = {}, worn = [];
  const legs = (P) => { if (P.legs?.of === P.c) return P.legs; const by = {}; P.c.root.traverse((o) => { if (o.isBone) by[o.name] = o; }); P.legs = { of: P.c, drop: 0, sides: ['L', 'R'].map((s) => ({ hip: by['UpperLeg' + s], knee: by['LowerLeg' + s], foot: by['Foot' + s], d: 0, keep: [Q(), Q(), Q()], at: V() })) }; return P.legs; };
  // (a bone turned by dq as the world sees it)
  const turned = (bone, q) => { bone.getWorldQuaternion(wq); bone.parent.getWorldQuaternion(pq); bone.quaternion.copy(pq.invert().multiply(q).multiply(wq)); bone.updateMatrixWorld(true); };
  return {
    off() { for (const L of worn.splice(0)) { for (const s of L.sides) if (s.hip) { s.hip.quaternion.copy(s.keep[0]); s.knee.quaternion.copy(s.keep[1]); s.foot.quaternion.copy(s.keep[2]); s.foot.position.copy(s.at); } } },
    on(dt, P, k = 1) {
      const L = legs(P), root = P.c.root; if (!L.sides[0].foot) return; const y0 = P.drawnY, e = 1 - Math.exp(-SLOPE.quick * dt); let low = 0, any = Math.abs(L.drop) > 0.002; root.updateMatrixWorld(true);
      for (const s of L.sides) { s.foot.getWorldPosition(A); const want = k > 0 ? Math.max(-SLOPE.most, Math.min(SLOPE.most, height(A.x, A.z) - y0)) * k : 0; s.d += Math.max(-SLOPE.jump * dt, Math.min(SLOPE.jump * dt, want - s.d)); low = Math.min(low, s.d); if (Math.abs(s.d) > 0.004) any = true; }
      L.drop += (Math.max(-SLOPE.drop, low * 0.8) - L.drop) * e; if (!any) return; worn.push(L); root.position.y += L.drop; root.updateMatrixWorld(true);
      for (const s of L.sides) {
        s.keep[0].copy(s.hip.quaternion); s.keep[1].copy(s.knee.quaternion); s.keep[2].copy(s.foot.quaternion); s.at.copy(s.foot.position); s.hip.getWorldPosition(H); s.knee.getWorldPosition(K); s.foot.getWorldPosition(A); s.foot.getWorldQuaternion(fq); T.copy(A); T.y += s.d - L.drop;
        // (the knee goes on bending the way it bends; a straight leg, the way they face)
        a.copy(H).add(A).multiplyScalar(0.5); a.subVectors(K, a); F.set(Math.sin(P.heading), 0, Math.cos(P.heading)); a.addScaledVector(F, 0.06);
        const shin = K.distanceTo(A), g = bend([H.x, H.y, H.z], [T.x, T.y, T.z], H.distanceTo(K), shin, [a.x, a.y, a.z], got); K2.fromArray(g.knee); T.fromArray(g.ankle);
        dq.setFromUnitVectors(a.subVectors(K, H).normalize(), b.subVectors(K2, H).normalize()); turned(s.hip, dq);
        // (these people's foot bone is no child of the shin: pi-nebula/kit/crew.js puts it at the shin's end each picture, and so is it here, along the shin's own axis)
        s.knee.getWorldPosition(K); a.setFromMatrixColumn(s.knee.matrixWorld, 1).normalize(); dq.setFromUnitVectors(a, b.subVectors(T, K).normalize()); turned(s.knee, dq); s.foot.position.copy(s.foot.parent.worldToLocal(A.copy(K).addScaledVector(b, shin))); s.foot.updateMatrixWorld(true);
        // (the shoe: as the clip holds it, laid along the slope the more the nearer it is to the ground)
        const h = 0.14; n.set(height(T.x - h, T.z) - height(T.x + h, T.z), 2 * h, height(T.x, T.z - h) - height(T.x, T.z + h)).normalize(); const off = T.y - (y0 + s.d), w = k * Math.max(0, Math.min(1, 1 - (off - SLOPE.flat) / 0.12)), ang = Math.min(SLOPE.lean, Math.acos(Math.min(1, n.y))); tq.identity(); if (ang > 1e-3 && w > 0) tq.setFromAxisAngle(a.crossVectors(up, n).normalize(), ang * w);
        s.foot.parent.getWorldQuaternion(pq); s.foot.quaternion.copy(pq.invert().multiply(tq.multiply(fq))); s.foot.updateMatrixWorld(true);
      }
    },
  };
}
