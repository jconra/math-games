// WINDING A HANDLE, by you or anybody: both hands closed round its grip all the way round, the arms whole, the back and the hips going out over it and coming back, the feet planted one ahead of the other.
// The stoop is Pi Nebula's own (moves.js M.bed, as bend.js has it); the arms and the closed fingers are labs/holo-ui/grip.js's.
//   const W = makeWinding(P, grip, ground)      P: a person of the page's (pos, heading, c, moves, drawnY); grip: their Grip
//   W.begin()      they stand where they wind from, turned to it          W.stop()   let go, up again in its own time          W.on, W.k (0 to 1: how far into it), W.held: the hands are on the grip
//   W.before(dt, { u, v })     each frame before they are walked: where the grip is on its round, u: -1 far to 1 near, v: -1 low to 1 high
//   W.after(dt, at, along, r)  each frame after they are drawn: the grip's middle (the world), which way it lies, how thick it is (its half, metres) -> W.gaps: how far each fist is from it, metres
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), Y = new THREE.Vector3(0, 1, 0);
export const WIND = { into: 0.45, off: 0.4, apart: 0.098, sway: 0.12, near: { m: 0.08, f: 0.16 }, lean: [0.34, 0.28, 0.13], drop: 0.05, feet: [0.21, -0.1] };          // (seconds in and out; metres between the two fists; the hips out and back, and always so much nearer than where they stood, by whose arms they are; the back's lean, radians: its middle, with out and in, with low and high; the hips lower; the feet ahead and behind)
export function makeWinding(P, grip, ground = () => P.pos.y) {
  const V = () => new THREE.Vector3(), a = V(), b = V(), L = V(), F = V(), M = P.moves, mq = [new THREE.Quaternion(), new THREE.Quaternion()], m4 = new THREE.Matrix4(), at = V(), z = V(); let k = 0, want = 0, feet = null, hs = 0.95, near = WIND.near[P.c.body] ?? WIND.near.m; const bed = { crouch: true, hips: V(), feet: [V(), V()], pole: V(), ahead: V() };          // (its own: someone turning on the spot wears another, without the hips)
   const HANDS = [['R', 0], ['L', 1]];
  const W = {
    get on() { return k > 0 || want > 0; }, get k() { return k; }, get held() { return k >= 1; }, gaps: [0, 0], short: 0,
    begin() { want = 1; if (feet) return; const B = P.c.bones; P.c.root.updateMatrixWorld(true); hs = (B.UpperLegL.getWorldPosition(a).y + B.UpperLegR.getWorldPosition(b).y) / 2 - P.c.root.position.y; const fx = Math.sin(P.heading), fz = Math.cos(P.heading);
      feet = ['L', 'R'].map((s, i) => { const q = B['LowerLeg' + s]; q.updateWorldMatrix(true, false); const from = q.getWorldPosition(V()).addScaledVector(a.setFromMatrixColumn(q.matrixWorld, 1).normalize(), M.body.b); from.y += P.drawnY - P.c.root.position.y; const g = (v) => clamp(ground(v.x, v.z) - P.drawnY, -0.3, 0.3), to = from.clone(); to.x += fx * WIND.feet[i] + fz * (i ? -0.03 : 0.03); to.z += fz * WIND.feet[i] - fx * (i ? -0.03 : 0.03); return { from, to, up0: g(from), up1: g(to) }; }); },
    stop() { want = 0; }, drop() { want = k = 0; M.bed = null; M.look = null; feet = null; },
    before(dt, { u = 0, v = 0 } = {}, look = null) {
      if (!W.on) return; k = clamp(k + (want ? dt / WIND.into : -dt / WIND.off)); if (!want && k <= 0) { M.bed = null; M.look = null; feet = null; return; }
      const e = ease(k), fx = Math.sin(P.heading), fz = Math.cos(P.heading), D = (M.bed = bed), lean = WIND.lean[0] - WIND.lean[1] * u - WIND.lean[2] * v, out = WIND.sway * -u + near, y0 = P.drawnY;
      D.k = e; D.footK = 1; D.legs = Math.min(1, e * 4); D.lean = lean * 0.75; D.curl = lean * 0.3 * e; D.roll = 0; D.hips.set(P.pos.x + fx * out, y0 + hs - WIND.drop - 0.02 * Math.max(0, -v), P.pos.z + fz * out); D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); D.out = [0.12, 0.3];
      // (one foot goes to its place, then the other; they go back the same way)
      feet.forEach((f, i) => { const q = clamp(k * 2 - (i ? 1 : 0)); D.feet[i].lerpVectors(f.from, f.to, ease(q)); D.feet[i].y += f.up0 + (f.up1 - f.up0) * q + 0.045 * Math.sin(q * Math.PI); }); M.look = want && look ? look : null;
    },
    after(dt, p, along, r) {
      if (!W.on || !grip) return; const share = clamp((k - 0.35) / 0.65), G = grip, B = P.c.bones; if (share <= 0) return; if (!G.job) G.now = { body: { hip: 0, back: 0 } };
      // (each hand with its thumb toward the other: the grip's own way, from the little finger to the first)
      L.set(Math.cos(P.heading), 0, -Math.sin(P.heading)); const s = Math.sign(along.dot(L)) || 1; F.set(Math.sin(P.heading), 0, Math.cos(P.heading)); G.short = 0;
      for (const [n, i] of HANDS) {
        const y = a.copy(along).multiplyScalar(i ? -s : s).clone(), x = b.copy(F).addScaledVector(y, -F.dot(y)).normalize().clone(); z.crossVectors(x, y); mq[i].setFromRotationMatrix(m4.makeBasis(x, y, z)); at.copy(p).addScaledVector(along, (i ? s : -s) * WIND.apart / 2);
        for (const q of ['UpperArm', 'LowerArm', 'Wrist']) G.keep(B[q + n]); for (const f of G.hand[n].fingers) f.bones.forEach((q) => q && G.keep(q)); G.hand[n].thumb.bones.forEach((q) => q && G.keep(q)); G.reach(n, at, mq[i], r, 1, ease(share), dt);
        const wr = B['Wrist' + n]; W.gaps[i] = share < 1 ? null : G.centre(G.hand[n], r).applyQuaternion(wr.getWorldQuaternion(new THREE.Quaternion())).add(wr.getWorldPosition(V())).distanceTo(at);
      } W.short = G.short; if (share >= 1 && G.short > 0.002) near = Math.min(0.24, near + G.short * Math.min(1, dt * 9));          // (arms too short for it: nearer, and they stay so)
    },
  };
  return W;
}
