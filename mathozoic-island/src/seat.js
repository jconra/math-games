// SAT DOWN ON THE GROUND, knees up, hands round them: the one way of it for your partner by the fire (campfire.js) and for you (sit.js).
//   const S = makeSeat(P)     P: me or the partner     S.pose(heading, k, t)  k: 0 standing to 1 sat down, t: seconds, for the breath     S.up()  on their feet at once
import * as THREE from 'three';
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ss = (t) => { t = clamp(t); return t * t * (3 - 2 * t); };
export function makeSeat(P) {
  const two = () => [new THREE.Vector3(), new THREE.Vector3()], bed = { hips: new THREE.Vector3(), feet: two(), pole: new THREE.Vector3(), out: 0.3, ahead: new THREE.Vector3() }, hands = two(), HOLD = { hands: two(), palms: two(), fingers: two(), share: [0, 0] };
  function up() { P.moves.bed = null; P.moves.hold = null; P.low = 0; }
  // (on the ground, knees up, hands round them)
  function pose(h, k, t) {
    const M = P.moves; if (k <= 0) { up(); return; } const s = Math.sin(h), c = Math.cos(h), g = P.pos.y, put = (v, side, on, y) => v.set(P.pos.x + s * on + c * side, g + y, P.pos.z + c * on - s * side), breath = 0.006 * Math.sin(t * 1.3);
    put(bed.hips, 0, -0.16 * k, 0.9 + (0.15 - 0.9) * k + breath); put(bed.feet[0], 0.13, 0.42 * k, 0.085); put(bed.feet[1], -0.12, 0.36 * k, 0.085); bed.pole.set(s, 0.35, c); bed.ahead.set(s, 0, c); put(hands[0], 0.09, 0.3, 0.42); put(hands[1], -0.09, 0.27, 0.4);
    M.bed = { crouch: true, k: ss(k * 1.4), footK: 1, lean: 0.12 * k, roll: 0, hips: bed.hips, feet: bed.feet, pole: bed.pole, out: 0.1, ahead: bed.ahead, legs: ss(k * 1.4), hands: [null, null], arms: 0 }; P.low = k; HOLD.share[0] = HOLD.share[1] = ss((k - 0.6) / 0.4); for (const i of [0, 1]) { HOLD.hands[i].copy(hands[i]); HOLD.palms[i].set(i ? 0.6 * c : -0.6 * c, -0.5, i ? -0.6 * s : 0.6 * s).normalize(); HOLD.fingers[i].set(i ? 1 * c + s * 0.4 : -1 * c + s * 0.4, -0.1, i ? -s + c * 0.4 : s + c * 0.4).normalize(); } M.hold = HOLD.share[0] > 0 ? HOLD : null;
  }
  return { pose, up };
}
