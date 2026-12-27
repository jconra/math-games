// HOW THE HANDS REST of those who sit at the table: each in a way of their own, in the lap or on the thighs, the fingers bent as a hand's are that holds nothing. (The table is out of
// everybody's reach: the chairs stand well back, and arms held out toward its edge hung in the air over the knees, all alike.) Plain numbers, no three.js (tests/resting.test.mjs).
//   RESTS[id]       { bow, hands: [left, right] }: bow: how far they lean in, radians; a hand: { at: the wrist, ahead of the middle of the chair, to their left, over its seat, metres; to: the way the
//                   fingers point; palm: the way the palm looks; elbow: the way the elbow goes out; bend: degrees at each joint of the first finger to the little one; thumb: [in beside the first finger,
//                   bent] degrees }, all in the same three ways (ahead, left, up). Measured on the bodies as they sit there, so that a hand lies on the cloth or on the other hand and in neither
//   restHold(R, at, f, out) -> a hold for moves.js setHold      at: the middle of the seat, { x, y, z } in the world; f: [sin, cos] of the way they face; out: a record of their own, written into
//   makeFingers(bones) -> { bend(hands, k, t) }                 bends the fingers from where the clip has them, k: [left, right], how much of it (after the clip, every frame); t: seconds: they are never quite still
export const RESTS = {
  // the left hand across the inside of one thigh, the right one flat down the other
  sam: { bow: 0, hands: [
    { at: [0.14, 0.115, 0.155], to: [0.76, -0.6, -0.12], palm: [0, 0.2, -1], elbow: [-0.5, 0.8, -0.3], bend: [18, 22, 26, 30], thumb: [4, 12] },
    { at: [0.15, -0.15, 0.164], to: [0.95, 0.2, -0.15], palm: [0, -0.15, -1], elbow: [-0.5, -0.7, -0.4], bend: [8, 11, 15, 19], thumb: [6, 8] }] },
  // the left wrist across the lap, the right hand laid over it
  mara: { bow: 0, hands: [
    { at: [0.15, 0.02, 0.125], to: [0.8, -0.6, 0.12], palm: [0, 0, -1], elbow: [-0.4, 0.6, -0.7], bend: [9, 12, 15, 19], thumb: [6, 10] },
    { at: [0.13, -0.11, 0.2], to: [0.4, 0.9, 0.15], palm: [0, 0, -1], elbow: [-0.4, -0.7, -0.6], bend: [16, 20, 24, 28], thumb: [8, 8] }] },
  // one hand on the thigh, the other on its edge beside it, half shut
  s5: { bow: 0, hands: [
    { at: [0.21, 0.07, 0.225], to: [0.95, -0.1, -0.05], palm: [0, 0, -1], elbow: [-0.2, 0.5, -0.85], bend: [11, 15, 19, 24], thumb: [6, 6] },
    { at: [0.17, -0.08, 0.225], to: [0.95, 0.16, -0.05], palm: [0, 0.75, -0.65], elbow: [-0.3, -0.6, -0.7], bend: [36, 41, 45, 48], thumb: [8, 16] }] },
  // the right hand laid over the left in the lap, the fingers crossed
  s4: { bow: 0, hands: [
    { at: [0.2, 0.065, 0.188], to: [0.4, -0.92, 0.18], palm: [0, 0, -1], elbow: [-0.2, 0.5, -0.85], bend: [6, 8, 11, 13], thumb: [8, 8] },
    { at: [0.235, -0.06, 0.254], to: [0.15, 0.97, 0], palm: [0, 0, -1], elbow: [-0.4, -0.7, -0.6], bend: [12, 15, 18, 21], thumb: [4, 10] }] },
  // folded before him, the elbows out over the arms of the chair
  s3: { bow: 0, hands: [
    { at: [0.17, 0.085, 0.201], to: [0.55, -0.8, -0.1], palm: [-0.5, 0, -0.85], elbow: [-0.2, 0.9, -0.3], bend: [34, 37, 40, 42], thumb: [6, 12] },
    { at: [0.2, -0.085, 0.231], to: [0.5, 0.85, 0.2], palm: [-0.6, 0, -0.8], elbow: [-0.2, -0.9, -0.3], bend: [14, 17, 20, 22], thumb: [8, 10] }] },
  // (she reports: leaning in, one hand hanging between her knees and the other holding it)
  s2: { bow: 0.3, hands: [
    { at: [0.27, 0.06, 0.165], to: [0.7, -0.7, 0.02], palm: [0, 0, -1], elbow: [-0.2, 0.5, -0.85], bend: [30, 34, 38, 42], thumb: [6, 10] },
    { at: [0.27, -0.075, 0.205], to: [0.45, 0.9, 0.1], palm: [0, 0, -1], elbow: [-0.4, -0.7, -0.6], bend: [17, 21, 25, 28], thumb: [6, 10] }] },
};
export function restHold(R, at, f, out) {
  if (!out.hands) for (const k of ['hands', 'fingers', 'palms', 'elbows']) out[k] = [[0, 0, 0], [0, 0, 0]];
  const way = ([a, b, y], q) => { q[0] = f[0] * a + f[1] * b; q[1] = y; q[2] = f[1] * a - f[0] * b; return q; };
  R.hands.forEach((h, i) => { const p = way(h.at, out.hands[i]); p[0] += at.x; p[1] += at.y; p[2] += at.z; way(h.to, out.fingers[i]); way(h.palm, out.palms[i]); way(h.elbow, out.elbows[i]); }); return out;
}
// (each joint's own axis is found once, from the hand as it is made, so any hand of the kit's takes it: along the finger, across it into the palm, the side the thumb is on)
export function makeFingers(B) {
  const RAD = Math.PI / 360, at = (n) => { const e = B[n].matrixWorld.elements; return [e[12], e[13], e[14]]; }, sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };
  const own = (n, w) => { const e = B[n].matrixWorld.elements; return unit([0, 4, 8].map((k) => { const c = [e[k], e[k + 1], e[k + 2]]; return dot(c, w) / (Math.hypot(...c) || 1); })); }, F = ['Index', 'Middle', 'Ring', 'Pinky'], SHARE = [0, 0, 1, 1.25, 0.7], joints = [];
  ['L', 'R'].forEach((s, i) => {
    if (F.some((f) => [2, 3, 4].some((k) => !B[f + k + s])) || [1, 2, 3].some((k) => !B['Thumb' + k + s])) return;
    const y = unit(sub(at('Middle4' + s), at('Middle2' + s))), a0 = sub(at('Index2' + s), at('Pinky2' + s)), a = unit(a0.map((v, j) => v - y[j] * dot(a0, y))); let p = unit(cross(a, y)); if (dot(p, sub(at('Thumb3' + s), at('Middle2' + s))) < 0) p = p.map((v) => -v);
    F.forEach((f, j) => { for (const k of [2, 3, 4]) { const d = unit(sub(at(f + Math.min(4, k + 1) + s), at(f + Math.min(3, k) + s))); joints.push({ bone: B[f + k + s], i, f: j, share: SHARE[k], ax: own(f + k + s, unit(cross(d, p))) }); } });
    const t = (k) => unit(sub(at('Thumb' + Math.min(3, k + 1) + s), at('Thumb' + Math.min(2, k) + s))); joints.push({ bone: B['Thumb1' + s], i, thumb: 0, share: 1, ax: own('Thumb1' + s, unit(cross(t(1), y))) }); for (const k of [2, 3]) joints.push({ bone: B['Thumb' + k + s], i, thumb: 1, share: 1, ax: own('Thumb' + k + s, unit(cross(t(k), p))) });
  });
  // (a clip's own joint is written by the mixer only when it has changed: what the clip had is kept, or a bend would be laid on the bend of the frame before)
  const q = joints[0]?.bone.quaternion.clone(); for (const J of joints) { J.clip = J.bone.quaternion.clone(); J.now = J.bone.quaternion.clone(); }
  return { joints, bend(hands, k, t = 0) { for (const J of joints) { const b = J.bone.quaternion, h = hands[J.i], deg = J.thumb == null ? h.bend[J.f] * (1 + 0.07 * Math.sin(t * (0.5 + J.f * 0.13) + J.i * 2 + J.f)) : h.thumb[J.thumb], w = deg * J.share * k[J.i] * RAD, s = Math.sin(w); if (!b.equals(J.now)) J.clip.copy(b); q.set(J.ax[0] * s, J.ax[1] * s, J.ax[2] * s, Math.cos(w)); J.now.copy(b.copy(J.clip).multiply(q)); } } };
}
