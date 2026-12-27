// THE STATION PEOPLE'S OWN SMALL MOVES, laid over whatever clip they play (the crew kit has no talking clip, and turns
// only the eyes): the head turned toward whoever they look at, and, when two talk (the game's maker, 2026-11-16: "It
// would be cool if they have talking animations, not moving lips, but moving their arms and hands around a bit and
// nodding, leaning one way and then the other"), the one speaking moves their hands as they talk, now one, now both,
// palms turning up, with small beats; the one listening nods now and then; both shift their weight, leaning one way
// and then the other.
//
//   const M = addMoves(c)          (a crew kit person)
//   M.look = point | null          the head turns toward a point in the world (most of the way: the eyes do the rest)
//   M.talk = null | 'speak' | 'listen'     in a talk: speaking, or listening
//   M.sitting = true               (sitting: no arms, a smaller lean)
//   M.bed = null | { hips, feet, pole, ahead, legs, flat, hands, fingers, elbows, arms, chin } (the world's; each of
//                                  feet, hands, fingers, elbows a [left, right])
//                                  ON A BED (the scanner's patient getting on, lying, getting off: src/onbed.js says
//                                  where, people.js puts it in the world): the person moved so the middle of their hip
//                                  joints is at `hips`; each leg bent (two bones) so its foot's root is at its place,
//                                  the knee toward `pole`; each foot flat (`flat`: on what it stands on, toes `ahead`)
//                                  or following its shin; each hand reaching for its place (`arms` of the way), its
//                                  elbow toward `elbows`, laid flat, palm down, its fingers along `fingers`; the chin
//                                  brought down `chin` (rad); `legs` how much of the legs is worn over the clip's (0: the
//                                  clip's own legs)
//                                  CROUCHED (PETS 5, bending down to a pet: src/pets/petreach.js): a bed pose with
//                                  `crouch: true` is worn over the clip by `k` (0..1) (`out`: each knee's way out
//                                  to its own side, one number or [left, right]): the whole body above the feet
//                                  leaned forward `lean` rad about the hip joints' middle (the person's own left as the
//                                  axis) and sideways `roll` rad (their forward as the axis), the hips moved from where the clip has them toward `hips` by k, each foot from
//                                  where the clip has it toward `feet` by `footK` (1: planted where they stood; easing
//                                  to 0 as they walk off, so the legs go back to the clip's steps), the legs bent to them
//                                  (`legs`), the back rounded (`curl`), then the hands as on a bed (`armsLR`)
//   M.bow = radians                bowed over the work the hands are on (taken low in the back: atwork.js REACH)
//   M.holdShort                    (read) how far past the arm's whole length the farther hand's place of M.hold was
//                                  this frame, m (above 0: out of reach, the arm straight and the hand short of it;
//                                  people.js counts it as an alarm, alarms.outOfReach)
//   M.body                         the person's own measures, taken once standing: { a thigh, b shin (hip, knee, the
//                                  foot's root, m), w half the hips' width, hs the hip joints' height, u upper arm, f
//                                  forearm, t the trunk (the hip joints' middle to the head's bone) }
//   M.hipAt                        where the clips put the hip joints' middle from the root (the world's measure, along
//                                  the root's own axes), taken each frame a bed pose is laid on: people.js places the
//                                  root by it
//
// HOW: each turn is laid on after the clips have set the bones and before the rest of the crew kit's frame (the feet,
// the arms out, the eyes: so the eyes aim from where the head has turned), by wrapping the person's clip player's own
// update. The crew kit's clip player puts these bones back as the clips left them before each update, so nothing builds
// up from one frame to the next. Every turn is about an axis of the person's own (x their left, y up, z ahead), so it
// means the same on every outfit's skeleton. Nothing moves the hips, nor the legs (the feet stay planted) but someone
// getting on or off a bed, or lying on it (M.bed): there the legs and the hands are aimed in the world, each bone turned
// the shortest way from where the clip has it (hip and knee bending about the leg's own hinge, as the clip's do).
import * as THREE from 'three';
import { twoBone, footWay } from './onbed.js';
import { REACH } from './atwork.js';
import { STANCE, nextStance } from './finemoves.js';
export { STANCE };

const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _a = new THREE.Vector3(), _p = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4();
const rnd = (a, b) => a + Math.random() * (b - a);
const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
// THE SIZES (radians): the head's turn toward what it looks at, at most, and how much of it the neck takes; the lean;
// a nod; the arms' gestures (the upper arm forward and out, the elbow bent, the palm turned up); a beat
export const MOVES = { turn: 0.85, up: 0.3, neck: 0.4, lean: 0.08, nod: 0.24, beat: 0.12, rate: 5, wave: 0.1 };
// THE STANCE AT REST (M.stand, 0 to 1: how much of it is worn; the game's maker, 2026-11-26, of two crew members
// standing: "They seem kind of awkward just standing there"). Someone standing about puts their weight on one leg: the
// hips go across over that foot (`shift`, m) and a little down (`drop`), the hip over it rises (`roll`, radians) and
// the shoulders tip the other way (`chest`); the other knee eases, its foot a little ahead (`free`, m). Both feet stay
// where the clip puts them (each leg bent to its own foot). Now and then (every `every` seconds, each person their own)
// the weight goes over onto the other leg, taking `ease` seconds; now and then (`even` of the times) both legs a while
// (its numbers and its timing: src/finemoves.js STANCE, nextStance)
// (a speaker's gestures: [upper arm forward, upper arm out, elbow bent, palm up] for the left and the right arm)
const GESTURES = [
  { L: [0, 0, 0, 0], R: [0.22, 0.05, 1.15, 1.1], w: 3 },          // the right hand explains
  { L: [0.22, 0.05, 1.15, 1.1], R: [0, 0, 0, 0], w: 2 },          // the left hand explains
  { L: [0.2, 0.18, 0.95, 1.3], R: [0.2, 0.18, 0.95, 1.3], w: 2 }, // both hands open, palms up
  { L: [0, 0, 0.2, 0], R: [0.12, 0, 0.75, 0.4], w: 2 },           // a small one
  { L: [0, 0, 0, 0], R: [0, 0, 0, 0], w: 2 },                     // hands down a moment
];
const pickGesture = () => { const s = GESTURES.reduce((a, g) => a + g.w, 0); let r = Math.random() * s; for (const g of GESTURES) { r -= g.w; if (r <= 0) return g; } return GESTURES[0]; };
// (a listener's: now and then the hands together in front, never a hand held up palm up as the speaker's are: two
// critics, 2026-11-26, saw both talkers offering the same open hand at the same moment)
const LISTEN = [
  { L: [0.06, 0.02, 0.5, 0], R: [0.06, 0.02, 0.5, 0] },           // the hands loosely together, low in front
];

// a turn of a bone about an axis of the person's own frame (rq: the person's own turn in the world)
function turn(bone, axis, angle, rq) {
  if (!bone || !bone.parent || Math.abs(angle) < 1e-5) return;
  _a.copy(axis).applyQuaternion(rq).applyQuaternion(bone.parent.getWorldQuaternion(_pq).invert()).normalize();
  bone.quaternion.premultiply(_q.setFromAxisAngle(_a, angle));
}
// a turn of a bone about an axis given in the world
function turnWorld(bone, axis, angle) {
  if (!bone || !bone.parent || Math.abs(angle) < 1e-5) return;
  _a.copy(axis).applyQuaternion(bone.parent.getWorldQuaternion(_pq).invert()).normalize();
  bone.quaternion.premultiply(_q.setFromAxisAngle(_a, angle));
}

// HOLD INTO ONE RECORD: M.hold set from a hold of plain [x, y, z] arrays (src/atwork.js handsAt, wheelHold), copied into
// vectors kept on the person, so a hold laid each frame makes nothing new; null entries kept null
const _VK = ['hands', 'palms', 'fingers', 'elbows'];
export function setHold(M, H) {
  const R = M.holdRec || (M.holdRec = { keep: Object.fromEntries(_VK.map((k) => [k, [new THREE.Vector3(), new THREE.Vector3()]])), hands: [null, null], palms: [null, null], fingers: [null, null], elbows: [null, null], share: [1, 1], local: false });
  for (const k of _VK) {
    if (!H[k]) { if (k === 'hands') R.hands[0] = R.hands[1] = null; else R[k] = null; continue; }
    if (k !== 'hands' && !R[k]) R[k] = [null, null];
    for (const i of [0, 1]) R[k][i] = H[k][i] ? R.keep[k][i].fromArray(H[k][i]) : null;
  }
  R.local = !!H.local;
  if (H.share) { R.share = R.share || [1, 1]; R.share[0] = H.share[0]; R.share[1] = H.share[1]; } else R.share = null;
  M.hold = R;
  return R;
}

export function addMoves(c) {
  const B = c.bones, person = c.person;
  const M = {
    look: null, talk: null, sitting: false, stand: 0, lean: 0, hold: null,
    // (now: what is worn this moment; each eased toward what is wanted)
    yaw: 0, pitch: 0, sway: 0, swayT: Math.random() * 20, swayEvery: rnd(3, 5), nod: 0, nodT: rnd(1, 3), nodLeft: 0,
    // (THE STANCE: how much is worn; which leg the weight is on, +1 their left, -1 their right, 0 both; when it changes)
    standNow: 0, side: 0, sideWant: Math.random() < 0.5 ? 1 : -1, sideNext: rnd(0.5, STANCE.every[1]), leanNow: 0, bow: 0, bowNow: 0, holdNow: 0, short: 0, holdShort: 0,
    arms: { L: [0, 0, 0, 0], R: [0, 0, 0, 0] }, want: { L: [0, 0, 0, 0], R: [0, 0, 0, 0] }, nextGesture: 0, beatT: 0, t: 0,
  };
  const orig = person.update.bind(person);
  person.update = (dt) => { orig(dt); lay(dt); };

  const _h = new THREE.Vector3(), _k = new THREE.Vector3(), _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3();
  // the person's own measures, standing as they are made (the crew kit has just put each foot at its shin's end): the
  // thigh and the shin (the crew kit's foot rule: the foot's root along the shin's own line), the hips' width, the hip
  // joints' height, the arm's two bones (in the world's measure: a person's size is in them)
  {
    c.root.updateMatrixWorld(true);
    const at = (n, v) => (B[n] ? B[n].getWorldPosition(v) : null), d = (p, q) => (at(p, _v1) && at(q, _v2) ? _v1.distanceTo(_v2) : 0);
    const hl = at('UpperLegL', new THREE.Vector3()), hr = at('UpperLegR', new THREE.Vector3());
    M.body = { a: d('UpperLegL', 'LowerLegL') || 0.41, b: d('LowerLegL', 'FootL') || 0.47, w: hl && hr ? hl.distanceTo(hr) / 2 : 0.12,
      hs: hl && hr ? (hl.y + hr.y) / 2 - c.root.position.y : 0.87, u: d('UpperArmL', 'LowerArmL') || 0.31, f: d('LowerArmL', 'WristL') || 0.27,
      t: hl && hr && B.Head ? B.Head.getWorldPosition(_v1).distanceTo(_v2.addVectors(hl, hr).multiplyScalar(0.5)) : 0.62 };
    M.hipAt = new THREE.Vector3(0, M.body.hs, 0);
    // (each hand's palm: the wrist's own axis, x or z either way, that points in toward the body standing, as the calm
    // standing pose holds the palms to the thighs; the fingers run along its +y)
    M.palm = {};
    const rq0 = c.root.getWorldQuaternion(new THREE.Quaternion()), wq = new THREE.Quaternion();
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      if (!B['Wrist' + s]) continue;
      B['Wrist' + s].getWorldQuaternion(wq);
      const inward = new THREE.Vector3(-sg, 0, 0).applyQuaternion(rq0);
      let best = null, bd = -2;
      for (const ax of [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]]) { const d = new THREE.Vector3(...ax).applyQuaternion(wq).dot(inward); if (d > bd) { bd = d; best = ax; } }
      M.palm[s] = new THREE.Vector3(...best);
    }
  }
  const still = () => !M.look && !M.talk && !M.bed && !M.stand && M.standNow < 0.002 && !M.lean && Math.abs(M.leanNow) < 0.002 && !M.bow && Math.abs(M.bowNow) < 0.002 && !M.hold && M.holdNow < 0.002
    && Math.abs(M.yaw) < 0.002 && Math.abs(M.pitch) < 0.002 && Math.abs(M.sway) < 1e-4 && M.nodLeft <= 0
    && M.arms.L.every((v) => v < 0.002) && M.arms.R.every((v) => v < 0.002);

  // ── ON A BED (M.bed): the whole person moved so the hip joints' middle is where it is wanted, then the legs, the feet
  // and (last, after the body above the hips has moved) the hands, each worn over the clip's by its own amount ──
  const _iq = new THREE.Quaternion(), _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion(), _m4 = new THREE.Matrix4();
  const _tx = new THREE.Vector3(), _ty = new THREE.Vector3(), _tz = new THREE.Vector3(), _mid = new THREE.Vector3(), _pole = new THREE.Vector3();
  // (a bone turned in the world about its own joint, so `from` comes to lie along `to`: k of the way)
  function aim(bone, from, to, k) {
    if (!bone || !bone.parent || from.lengthSq() < 1e-12 || to.lengthSq() < 1e-12) return;
    _qa.setFromUnitVectors(from.normalize(), to.normalize());
    _qb.identity().slerp(_qa, Math.min(1, k));
    bone.parent.getWorldQuaternion(_pq);
    _q.copy(_pq).invert().multiply(_qb).multiply(_pq);
    bone.quaternion.premultiply(_q);
  }
  const arr = (v) => [v.x, v.y, v.z];
  function onBed(D) {
    const ul = B.UpperLegL, ur = B.UpperLegR; if (!ul || !ur) return;
    // (where the clips put the hip joints' middle: measured for people.js, then the whole person moved onto `hips`)
    _mid.addVectors(ul.getWorldPosition(_v1), ur.getWorldPosition(_v2)).multiplyScalar(0.5);
    M.hipAt.copy(_mid).sub(c.root.position).applyQuaternion(_iq.copy(_rq).invert());
    c.root.position.add(_v1.copy(D.hips).sub(_mid)); c.root.updateMatrixWorld(true);
    if (!(D.legs > 0.001)) return;
    for (const [i, s, sg] of [[0, 'L', 1], [1, 'R', -1]]) {
      const U = B['UpperLeg' + s], L = B['LowerLeg' + s], F = B['Foot' + s]; if (!U || !L) continue;
      const hip = U.getWorldPosition(_h), knee0 = L.getWorldPosition(_k);
      const ik = twoBone(arr(hip), arr(D.feet[i]), arr(D.pole), M.body.a, M.body.b);
      // the thigh, hip to knee, turned onto the knee's place
      aim(U, _v1.subVectors(knee0, hip), _v2.set(ik.mid[0] - hip.x, ik.mid[1] - hip.y, ik.mid[2] - hip.z), D.legs);
      U.updateWorldMatrix(false, true);
      // the shin along its own +y (where the crew kit puts the foot) turned onto the foot's place
      const kn = L.getWorldPosition(_k);
      L.updateWorldMatrix(true, false);
      aim(L, _v1.setFromMatrixColumn(L.matrixWorld, 1), _v2.set(ik.end[0] - kn.x, ik.end[1] - kn.y, ik.end[2] - kn.z), D.legs);
      L.updateWorldMatrix(false, true);
      // the foot (the crew's feet hang from the root, not the shins: turned here; the crew kit then puts it at the
      // shin's end): its own +y to the toes, its +z down out of the sole
      if (F && F.parent) {
        // (up on the toes, pointed, or turned out at rest: the move's own; their left, for which way is out)
        _ty.set(sg, 0, 0).applyQuaternion(_rq);
        const fw = footWay(arr(_v1.setFromMatrixColumn(L.matrixWorld, 1)), arr(D.pole), arr(D.ahead), D.flat, { point: D.point, pitch: D.pitch || 0, out: arr(_ty), roll: D.roll || 0 });
        _ty.fromArray(fw.toe); _tz.fromArray(fw.up).negate(); _tx.crossVectors(_ty, _tz);
        _qa.setFromRotationMatrix(_m4.makeBasis(_tx, _ty, _tz));
        F.getWorldQuaternion(_qb).slerp(_qa, Math.min(1, D.legs));
        F.parent.getWorldQuaternion(_pq); F.quaternion.copy(_pq.invert().multiply(_qb));
      }
    }
    c.root.updateMatrixWorld(true);
  }
  // ── CROUCHED (M.bed with crouch: true; PETS 5): bent down over the feet, worn over the clip by D.k ──
  const _cmid = new THREE.Vector3(), _cank = [new THREE.Vector3(), new THREE.Vector3()], _cft = [new THREE.Vector3(), new THREE.Vector3()], _cax = new THREE.Vector3(), _cq = new THREE.Quaternion(), _cq0 = new THREE.Quaternion();
  function crouch(D) {
    const ul = B.UpperLegL, ur = B.UpperLegR; if (!ul || !ur) return;
    const k = Math.max(0, Math.min(1, D.k ?? 1)), fk = Math.max(0, Math.min(1, D.footK ?? 1));
    // (where the clip has the hip joints' middle and each foot's root: the crew kit's rule, along the shin, its length)
    _cmid.addVectors(ul.getWorldPosition(_v1), ur.getWorldPosition(_v2)).multiplyScalar(0.5);
    M.hipAt.copy(_cmid).sub(c.root.position).applyQuaternion(_iq.copy(_rq).invert());
    for (const [i, s] of [[0, 'L'], [1, 'R']]) { const L = B['LowerLeg' + s]; L.updateWorldMatrix(true, false); L.getWorldPosition(_cank[i]).addScaledVector(_v1.setFromMatrixColumn(L.matrixWorld, 1).normalize(), M.body.b); }
    // (leaned forward about the hips' middle: about the person's own left, through that point)
    const lean = (D.lean || 0) * k; _cq0.copy(_rq);
    if (Math.abs(lean) > 1e-5) {
      _cax.set(1, 0, 0).applyQuaternion(_rq); _cq.setFromAxisAngle(_cax, lean);
      c.root.position.sub(_cmid).applyQuaternion(_cq).add(_cmid); c.root.quaternion.premultiply(_cq); c.root.updateMatrixWorld(true);
      c.root.getWorldQuaternion(_rq);
    }
    // (and leaned sideways `roll` rad about the person's forward, through the same point)
    const roll = (D.roll || 0) * k;
    if (Math.abs(roll) > 1e-5) {
      _cax.set(0, 0, 1).applyQuaternion(_cq0); _cq.setFromAxisAngle(_cax, roll);   // (the forward of the person as they stood)
      c.root.position.sub(_cmid).applyQuaternion(_cq).add(_cmid); c.root.quaternion.premultiply(_cq); c.root.updateMatrixWorld(true);
      c.root.getWorldQuaternion(_rq);
    }
    // (the hips toward where they go, by k)
    if (!D.hipsStay) c.root.position.addScaledVector(_v1.subVectors(D.hips, _cmid), k);   // (hipsStay: where the clip has them)
    c.root.updateMatrixWorld(true);
    for (const i of [0, 1]) _cft[i].copy(_cank[i]).lerp(D.feet[i], fk);
    const legs = D.legs ?? 1; if (!(legs > 0.001)) return;
    for (const [i, s, sg] of [[0, 'L', 1], [1, 'R', -1]]) {
      const U = B['UpperLeg' + s], L = B['LowerLeg' + s], F = B['Foot' + s]; if (!U || !L) continue;
      const hip = U.getWorldPosition(_h), knee0 = L.getWorldPosition(_k);
      // (each knee ahead and a little out over its own foot; a pole of its own for each leg, and how flat each foot is, where somebody kneels: mathozoic-island/src/hurtpose.js)
      const pole = D.poles ? D.poles[i] : D.pole, flat = D.flats ? D.flats[i] : 1;
      _pole.copy(pole).addScaledVector(_tx.set(sg, 0, 0).applyQuaternion(_rq).setY(0).normalize(), Array.isArray(D.out) ? D.out[i] : (D.out ?? 0.25));
      const ik = twoBone(arr(hip), arr(_cft[i]), arr(_pole), M.body.a, M.body.b);
      aim(U, _v1.subVectors(knee0, hip), _v2.set(ik.mid[0] - hip.x, ik.mid[1] - hip.y, ik.mid[2] - hip.z), legs);
      U.updateWorldMatrix(false, true);
      const kn = L.getWorldPosition(_k); L.updateWorldMatrix(true, false);
      aim(L, _v1.setFromMatrixColumn(L.matrixWorld, 1), _v2.set(ik.end[0] - kn.x, ik.end[1] - kn.y, ik.end[2] - kn.z), legs);
      L.updateWorldMatrix(false, true);
      // (the foot flat on the floor, toes the way the person faces, turned out a little as the clip has it)
      if (F && F.parent) {
        _ty.set(sg, 0, 0).applyQuaternion(_rq);
        const fw = footWay(arr(_v1.setFromMatrixColumn(L.matrixWorld, 1)), arr(pole), arr(D.ahead), flat, { out: arr(_ty), roll: 0, ...(flat < 1 ? { point: D.point ?? 0.1 } : {}) });
        _ty.fromArray(fw.toe); _tz.fromArray(fw.up).negate(); _tx.crossVectors(_ty, _tz);
        _qa.setFromRotationMatrix(_m4.makeBasis(_tx, _ty, _tz));
        F.getWorldQuaternion(_qb).slerp(_qa, Math.min(1, legs * fk));
        F.parent.getWorldQuaternion(_pq); F.quaternion.copy(_pq.invert().multiply(_qb));
      }
    }
    c.root.updateMatrixWorld(true);
  }
  function handsOn(D) {
    // each hand onto its place on the bed, the elbow behind and out to its side, as someone leans on their hands
    c.root.updateMatrixWorld(true);
    _tx.set(1, 0, 0).applyQuaternion(_rq);      // (their left)
    for (const [i, s, sg] of [[0, 'L', 1], [1, 'R', -1]]) {
      const ua = B['UpperArm' + s], la = B['LowerArm' + s], wr = B['Wrist' + s]; if (!ua || !la || !wr || !D.hands[i]) continue;
      const sh = ua.getWorldPosition(_h).clone(), el0 = la.getWorldPosition(_k);
      if (D.elbows) _pole.copy(D.elbows[i]); else _pole.copy(D.ahead).multiplyScalar(-1).addScaledVector(_tx, sg * 0.7).add(_ty.set(0, -0.25, 0));
      const ik = twoBone(arr(sh), arr(D.hands[i]), arr(_pole), M.body.u, M.body.f);
      // (each arm's own share, when one hand goes to the bed a moment before the other)
      const share = D.armsLR ? D.armsLR[i] : D.arms;
      if (!(share > 0.001)) continue;
      // (OUT OF REACH: how far past the arm's whole length its place is, m, the worse arm; people.js counts it, loud)
      if (share > 0.5) M.short = Math.max(M.short, sh.distanceTo(D.hands[i]) - (M.body.u + M.body.f));
      aim(ua, _v1.subVectors(el0, sh), _v2.set(ik.mid[0] - sh.x, ik.mid[1] - sh.y, ik.mid[2] - sh.z), share);
      ua.updateWorldMatrix(false, true);
      const el = la.getWorldPosition(_k).clone(), w0 = wr.getWorldPosition(_v1);
      aim(la, _v2.subVectors(w0, el), _v1.set(ik.end[0] - el.x, ik.end[1] - el.y, ik.end[2] - el.z), share);
      la.updateWorldMatrix(false, true);
      // the hand flat on the bed: its palm down, the fingers ahead and a little out (pointed out past a narrow bed's
      // edge, the fingers curled down over it)
      const palm = M.palm && M.palm[s]; if (!palm) continue;
      // (a hand laid flat on a top: palm down, the fingers ahead; D.palms: each palm's own way, against a face or round
      // a rim, the fingers along D.fingers as given)
      const pd = D.palms && D.palms[i];
      if (D.fingers) { _hf.copy(D.fingers[i]); if (!pd) _hf.setY(0); _hf.normalize(); } else _hf.copy(D.ahead).addScaledVector(_tx, sg * 0.3).setY(0).normalize();
      if (pd) { _hd.copy(pd).addScaledVector(_hf, -_hf.dot(pd)).normalize(); } else _hd.set(0, -1, 0).addScaledVector(_hf, -_hf.y).normalize();
      _ma.makeBasis(_ha.set(0, 1, 0), palm, _hb.crossVectors(_ha, palm));
      _mb.makeBasis(_hf, _hd, _hc.crossVectors(_hf, _hd));
      _qa.setFromRotationMatrix(_mb.multiply(_ma.transpose()));
      wr.getWorldQuaternion(_qb).slerp(_qa, Math.min(1, share));
      wr.parent.getWorldQuaternion(_pq); wr.quaternion.copy(_pq.invert().multiply(_qb));
      wr.updateWorldMatrix(false, true);
    }
  }
  const _hf = new THREE.Vector3(), _hd = new THREE.Vector3(), _ha = new THREE.Vector3(), _hb = new THREE.Vector3(), _hc = new THREE.Vector3(), _ma = new THREE.Matrix4(), _mb = new THREE.Matrix4();
  // ── HANDS ON THE WORK (M.hold: { hands: [left, right] world points or null, elbows, fingers (world ways, each a pair, or
  // left out: the elbows behind and out, the fingers ahead), share: [left, right] how much of each }): as on a bed, each
  // hand reached to its place, laid flat, palm down; `k` of the way ──
  // (D.local: the hands' places given in the person's own frame from their root (x their left, y up, z ahead), so they
  // go with the person wherever the root is put after the game's own update: a seat on a moving machine)
  const _hold = { hands: [null, null], elbows: null, fingers: null, palms: null, ahead: new THREE.Vector3(), arms: 1, armsLR: null }, _lh = [new THREE.Vector3(), new THREE.Vector3()], _rp = new THREE.Vector3();
  const _lv = [[new THREE.Vector3(), new THREE.Vector3()], [new THREE.Vector3(), new THREE.Vector3()], [new THREE.Vector3(), new THREE.Vector3()]];
  function holdOn(D, k) {
    _hold.hands = D.hands; _hold.elbows = D.elbows || null; _hold.fingers = D.fingers || null; _hold.palms = D.palms || null;
    if (D.local) {
      // (each place and way given in the person's own frame: into the world)
      c.root.getWorldPosition(_rp); _hold.hands = D.hands.map((h, i) => (h ? _lh[i].copy(h).applyQuaternion(_rq).add(_rp) : null));
      if (D.elbows) _hold.elbows = D.elbows.map((v, i) => _lv[0][i].copy(v).applyQuaternion(_rq));
      if (D.fingers) _hold.fingers = D.fingers.map((v, i) => _lv[1][i].copy(v).applyQuaternion(_rq));
      if (D.palms) _hold.palms = D.palms.map((v, i) => _lv[2][i].copy(v).applyQuaternion(_rq));
    }
    _hold.ahead.set(0, 0, 1).applyQuaternion(_rq); _hold.arms = k; _hold.armsLR = D.share ? [D.share[0] * k, D.share[1] * k] : null;
    M.short = 0; handsOn(_hold); M.holdShort = M.short;
  }
  // ── THE STANCE AT REST (STANCE, above): the weight over one leg, both feet where the clip has them ──
  const _feet = [new THREE.Vector3(), new THREE.Vector3()], _fw = new THREE.Vector3(), _lf = new THREE.Vector3(), _dn = new THREE.Vector3(0, -1, 0);
  function stance(dt) {
    // (when the weight goes over: now and then, each their own; from both legs to one, from one to the other or to both)
    M.sideNext -= dt;
    if (M.sideNext <= 0) {
      const n = nextStance(M.sideWant, !!M.talk); M.sideWant = n.want; M.sideNext = n.after;
      M.sideFrom = M.side; M.sideU = 0;
    }
    M.sideU = Math.min(1, (M.sideU ?? 1) + dt / STANCE.ease);
    M.side = (M.sideFrom ?? M.sideWant) + (M.sideWant - (M.sideFrom ?? M.sideWant)) * M.sideU * M.sideU * (3 - 2 * M.sideU);
    const w = M.side * M.standNow, aw = Math.abs(w), H = B.Hips;
    if (aw < 1e-3 || !H || !H.parent || !B.UpperLegL || !B.UpperLegR || !B.LowerLegL || !B.LowerLegR) return;
    _fw.set(0, 0, 1).applyQuaternion(_rq); _lf.set(1, 0, 0).applyQuaternion(_rq);
    // each foot's root as the clip leaves it (the crew kit puts the foot at its shin's end: along the shin, its length)
    for (const [i, s] of [[0, 'L'], [1, 'R']]) {
      const L = B['LowerLeg' + s]; L.updateWorldMatrix(true, false);
      L.getWorldPosition(_feet[i]).addScaledVector(_v1.setFromMatrixColumn(L.matrixWorld, 1).normalize(), M.body.b);
    }
    // (the free leg's foot a little ahead: weight on the left (w > 0), the right foot)
    _feet[w > 0 ? 1 : 0].addScaledVector(_fw, STANCE.free * aw);
    // the hips across over the weight leg and a little down, the hip over it up; the body above turned back upright and
    // on past it, so the shoulders tip the other way
    H.getWorldPosition(_v2).addScaledVector(_lf, w * STANCE.shift).addScaledVector(_dn, STANCE.drop * aw);
    H.parent.updateWorldMatrix(true, false); H.position.copy(H.parent.worldToLocal(_v2));
    turn(H, Z, w * STANCE.roll, _rq);
    H.updateWorldMatrix(false, true);
    turn(B.Abdomen, Z, -w * STANCE.roll * 0.6, _rq); turn(B.Chest, Z, -w * (STANCE.roll * 0.4 + STANCE.chest), _rq);
    // each leg bent so its foot stays where it was, the knee ahead
    for (const [i, s, sg] of [[0, 'L', 1], [1, 'R', -1]]) {
      const U = B['UpperLeg' + s], L = B['LowerLeg' + s];
      const hip = U.getWorldPosition(_h), knee0 = L.getWorldPosition(_k);
      _pole.copy(_fw).addScaledVector(_lf, sg * 0.12);
      const ik = twoBone(arr(hip), arr(_feet[i]), arr(_pole), M.body.a, M.body.b);
      aim(U, _v1.subVectors(knee0, hip), _v2.set(ik.mid[0] - hip.x, ik.mid[1] - hip.y, ik.mid[2] - hip.z), 1);
      U.updateWorldMatrix(false, true);
      const kn = L.getWorldPosition(_k); L.updateWorldMatrix(true, false);
      aim(L, _v1.setFromMatrixColumn(L.matrixWorld, 1), _v2.set(ik.end[0] - kn.x, ik.end[1] - kn.y, ik.end[2] - kn.z), 1);
      L.updateWorldMatrix(false, true);
    }
  }
  function lay(dt) {
    M.t += dt;
    if (still()) { M.yaw = M.pitch = M.sway = 0; M.lastTalk = M.talk; return; }      // (nothing to lay on: costs nothing)
    c.root.updateMatrixWorld(true);
    c.root.getWorldQuaternion(_rq);
    // (on a bed: the person put where they are, first, the legs bent to their places)
    if (M.bed) { if (M.bed.crouch) crouch(M.bed); else onBed(M.bed); }
    // (standing at rest: the weight over one leg, THE STANCE; eased in and out as they come to stand and set off)
    // (M.snap: just come into view: worn at once, never eased in where the player sees it)
    if (M.snap) { M.snap = false; M.standNow = M.stand ? 1 : 0; M.leanNow = M.lean || 0; M.bowNow = M.bow || 0; M.holdNow = M.hold ? 1 : 0; }
    M.standNow = damp(M.standNow, M.stand ? 1 : 0, 5, dt);
    if (M.standNow > 0.002 && !M.bed) stance(dt); else if (M.standNow <= 0.002) M.standNow = 0;
    // (leaning in over the work, or forward as they sit down and get up: M.lean, radians; eased)
    M.leanNow = damp(M.leanNow, M.lean || 0, 6, dt); if (Math.abs(M.leanNow) < 0.002 && !M.lean) M.leanNow = 0;
    if (M.leanNow) { turn(B.Abdomen, X, M.leanNow * 0.45, _rq); turn(B.Chest, X, M.leanNow * 0.55, _rq); }
    // (bowed over the work their hands are on: M.bow, radians, taken low in the back, at the abdomen most (atwork.js
    // REACH, as the reach of each hold is worked out), so the shoulders come down and forward to it)
    M.bowNow = damp(M.bowNow, M.bow || 0, 5, dt); if (Math.abs(M.bowNow) < 0.002 && !M.bow) M.bowNow = 0;
    // (the neck and head turned back up by most of the bow, so the eyes stay on the way ahead or the work and the head
    // never hangs: two critics, r3, saw both forklift drivers with the head dropped to the chest)
    if (M.bowNow) { turn(B.Abdomen, X, M.bowNow * REACH.abdomen, _rq); turn(B.Chest, X, M.bowNow * REACH.chest, _rq); if (B.Neck) turn(B.Neck, X, -M.bowNow * 0.4, _rq); if (B.Head) turn(B.Head, X, -M.bowNow * 0.4, _rq); }
    // the head toward what it looks at (yaw and a little pitch, in the person's own frame), the neck taking its share
    let wy = 0, wp = 0;
    if (M.look && B.Head) {
      _w.copy(M.look); _m.copy(c.root.matrixWorld).invert(); _w.applyMatrix4(_m);
      B.Head.getWorldPosition(_p).applyMatrix4(_m);
      const dx = _w.x - _p.x, dy = _w.y - _p.y, dz = _w.z - _p.z;
      wy = Math.max(-MOVES.turn, Math.min(MOVES.turn, Math.atan2(dx, dz)));
      // (behind them: no wrenching round; the body turns instead, people.js)
      if (dz < -0.2 && Math.abs(dx) < Math.abs(dz)) wy = 0;
      wp = Math.max(-MOVES.up, Math.min(MOVES.up, -Math.atan2(dy, Math.hypot(dx, dz))));
    }
    // (on a bed's move that asks for it: the head turned for a look round at the bed, whatever is looked at)
    if (M.bed && M.bed.turn) wy = M.bed.turn;
    const k = Math.min(1, dt * MOVES.rate);
    M.yaw += (wy - M.yaw) * k; M.pitch += (wp - M.pitch) * k * 0.8;
    // in a talk: a slow lean one way and then the other; nods (the listener's now and then, the speaker's on a beat)
    const talking = !!M.talk;
    M.swayT += dt;
    const swayWant = talking ? Math.sin(M.swayT / M.swayEvery * Math.PI * 2) * MOVES.lean * (M.sitting ? 0.5 : 1) : 0;
    M.sway = damp(M.sway, swayWant, 2, dt);
    M.nodT -= dt;
    if (talking && M.nodT <= 0) { M.nodLeft = 0.55; M.nodT = M.talk === 'listen' ? rnd(0.9, 2.2) : rnd(1.6, 3.5); M.nodSize = M.talk === 'listen' ? rnd(0.7, 1) : rnd(0.35, 0.6); }
    let nod = 0;
    if (M.nodLeft > 0) { M.nodLeft -= dt; const u = 1 - Math.max(0, M.nodLeft) / 0.55; nod = Math.sin(u * Math.PI) * MOVES.nod * (M.nodSize || 1); }
    // the speaker's hands: a new gesture every second or so, eased into, small beats while in it; the listener's now and
    // then a small one (a hand up a little, the hands together), back down after a moment
    const speaking = M.talk === 'speak' && !M.sitting, listening = M.talk === 'listen' && !M.sitting;
    // (the turn passing: a new speaker's hands start at once; a new listener's go down at once, a small move later.
    // Held over, a speaker's last gesture went on through the other's line and their own line began with hands down)
    if (M.talk !== M.lastTalk) {
      M.lastTalk = M.talk;
      if (speaking) M.nextGesture = M.t;
      else { M.want.L = GESTURES[4].L; M.want.R = GESTURES[4].R; M.listenG = false; M.nextGesture = M.t + rnd(1.5, 4); }
    }
    if (speaking) { if (M.t > M.nextGesture) { const g = pickGesture(); M.want.L = g.L; M.want.R = g.R; M.nextGesture = M.t + rnd(0.6, 1.3); } }
    else if (listening) {
      if (M.t > M.nextGesture) {
        const g = M.listenG ? null : LISTEN[Math.floor(Math.random() * LISTEN.length)];
        M.listenG = !!g; M.want.L = g ? g.L : GESTURES[4].L; M.want.R = g ? g.R : GESTURES[4].R;
        M.nextGesture = M.t + (g ? rnd(1.4, 2.6) : rnd(3, 7));
      }
    } else { M.want.L = GESTURES[4].L; M.want.R = GESTURES[4].R; M.listenG = false; }
    M.beatT += dt;
    const beat = speaking ? Math.max(0, Math.sin(M.beatT * 7.5)) * MOVES.beat : 0;
    // (a listener's hands come down quickly when the other starts: never both talking with their hands at once)
    for (const s of ['L', 'R']) for (let i = 0; i < 4; i++) M.arms[s][i] = damp(M.arms[s][i], M.want[s][i], M.talk === 'speak' ? 4.5 : 10, dt);
    // ── laid on: top down, so each bone turns from where its parent now is ──
    if (Math.abs(M.sway) > 1e-4) { turn(B.Abdomen, Z, M.sway * 0.5, _rq); turn(B.Chest, Z, M.sway * 0.5, _rq); }
    // (on a bed, lying back or sitting up: the upper back rounded forward, more of it in the chest)
    const curl = M.bed && M.bed.curl ? M.bed.curl : 0;
    if (curl) { turn(B.Abdomen, X, curl * 0.4, _rq); turn(B.Chest, X, curl * 0.6, _rq); }
    // (and the chest turned a little with the head, for the look round at the bed)
    const twist = M.bed && M.bed.twist ? M.bed.twist : 0;
    if (twist) { turn(B.Abdomen, Y, twist * 0.4, _rq); turn(B.Chest, Y, twist * 0.6, _rq); }
    turn(B.Neck, Y, M.yaw * MOVES.neck, _rq); turn(B.Head, Y, M.yaw * (1 - MOVES.neck), _rq);
    // (on a bed, leaning back: the chin brought down, the neck taking half)
    const chin = M.bed && M.bed.chin ? M.bed.chin : 0;
    if (chin) turn(B.Neck, X, chin * 0.5, _rq);
    turn(B.Head, X, M.pitch + nod + chin * 0.5, _rq);
    for (const [s, sg] of [['L', 1], ['R', -1]]) {
      let [fwd, out, bend, palm] = M.arms[s];
      if (fwd + out + bend + palm < 0.003) continue;
      // (a raised hand never held still: it moves about as they talk, each arm at its own pace)
      const wv = MOVES.wave * Math.min(1, bend * 1.5);
      fwd += Math.sin(M.t * 2.3 + (s === 'L' ? 0 : 1.7)) * wv * 0.8; out += Math.sin(M.t * 1.7 + (s === 'L' ? 2.1 : 0.4)) * wv * 0.6; palm += Math.sin(M.t * 2.9 + (s === 'L' ? 0.9 : 2.6)) * wv * 2;
      const ua = B['UpperArm' + s], la = B['LowerArm' + s], wr = B['Wrist' + s];
      turn(ua, X, -fwd, _rq); turn(ua, Z, out * sg, _rq);
      turn(la, X, -(bend + (s === 'R' ? beat : beat * 0.6) * Math.min(1, bend * 2)), _rq);
      // (the palm turned up, about the forearm's own line as it now lies: the turn shared, half the forearm's along its
      // length and half the wrist's, as kit/crew.js THE WRISTS A PERSON'S shares a clip's, so a sleeve's cuff, which
      // rides the forearm and the wrist together, is never twisted the whole way at the wrist (2026-11-17))
      if (la && wr && palm > 0.003) {
        la.updateWorldMatrix(true, false); wr.updateWorldMatrix(false, false);
        const a = la.getWorldPosition(_p), b = wr.getWorldPosition(_w), line = b.sub(a).normalize();
        turnWorld(la, line, -palm * sg * 0.5); la.updateWorldMatrix(false, true);
        turnWorld(wr, line, -palm * sg * 0.5);
      }
    }
    // (on a bed: the hands to their places, last, once everything above the hips is where it goes)
    if (M.bed && M.bed.hands && M.bed.arms > 0.001) handsOn(M.bed);
    // (HANDS ON THE WORK, M.hold: each hand to its place, last; eased on and off)
    M.holdNow = damp(M.holdNow, M.hold ? 1 : 0, 6, dt); if (M.holdNow < 0.002 && !M.hold) M.holdNow = 0;
    c.armsOutK = 1 - M.holdNow;      // (the crew kit's ARMS OUT let go while they hold: the hands are where they go)
    if (M.holdNow && (M.hold || M.lastHold)) { const D = M.hold || M.lastHold; M.lastHold = D; holdOn(D, M.holdNow); } else M.holdShort = 0;
    c.root.updateMatrixWorld(true);
  }
  return M;
}

// A MOVE'S POSE ON A BED, OUT OF THE BED'S OWN FRAME INTO THE WORLD (src/onbed.js pose(): x across the bed, + the side
// it is got onto from; y up; z along it from its head end), for M.bed: the same sums as the scanner's patient's
// (people.js bedPoseOf) and the sleeper's (src/sleeper.js), here once for anyone else (src/rescued.js: the rescued
// getting out of a stasis pod, and onto the Medic's patient beds).
//   bedPose(M, p, frame, { mirror, D }) -> D
//     p       onbed.js pose(move, t, bed, M.body)
//     frame   a Matrix4: the bed's own frame in the world (a turn and a move: no scale)
//     mirror  the bed got onto from its other side (its -x): the very same moves the other way round, each left and
//             right swapped (a bed whose open side is on the lying person's left, where the scanner's is on their right)
//     D       the record to fill (M.bed's shape; made if none)
//   D.root, D.q: the person's root, placed from where the clips put the hip joints (M.hipAt) and turned as the pose says
//   (its heading and lean); D.heading: the way they face in the world (0 along +z)
const _bq = new THREE.Quaternion(), _bs = new THREE.Vector3(), _bp = new THREE.Vector3(), _be = new THREE.Euler();
export function bedPose(M, p, frame, { mirror = false, D = null } = {}) {
  const sx = mirror ? -1 : 1, sw = (a) => (a && mirror ? [a[1], a[0]] : a);
  frame.decompose(_bp, _bq, _bs);
  const P = (v, o) => o.set(v[0] * sx, v[1], v[2]).applyMatrix4(frame), W3 = (v, o) => o.set(v[0] * sx, v[1], v[2]).applyQuaternion(_bq);
  const V = () => new THREE.Vector3(), two = () => [V(), V()];
  D = D || {};
  if (!D.hips) Object.assign(D, { hips: V(), feet: two(), pole: V(), ahead: V(), hands: two(), fingersV: two(), elbowsV: two(), lookV: V(), root: V(), q: new THREE.Quaternion() });
  const feet = sw(p.feet), hands = sw(p.hands), fingers = sw(p.fingers), elbows = sw(p.elbows);
  P(p.hips, D.hips); P(feet[0], D.feet[0]); P(feet[1], D.feet[1]); W3(p.pole, D.pole);
  W3([Math.sin(p.heading), 0, Math.cos(p.heading)], D.ahead);
  if (hands) { P(hands[0], D.hands[0]); P(hands[1], D.hands[1]); }
  D.fingers = fingers ? fingers.map((f, i) => W3(f, D.fingersV[i])) : null;
  D.elbows = elbows ? elbows.map((f, i) => W3(f, D.elbowsV[i])) : null;
  D.legs = p.legs; D.flat = p.flat; D.arms = p.hands ? p.arms : 0; D.chin = p.chin || 0;
  D.point = p.point; D.pitch = p.pitch || 0; D.roll = p.roll || 0; D.curl = p.curl || 0;
  D.armsLR = p.hands && p.armsLR ? sw(p.armsLR) : null; D.turn = (p.turn || 0) * sx; D.twist = (p.twist || 0) * sx;
  D.look = p.look ? P(p.look, D.lookV) : null;
  D.heading = Math.atan2(D.ahead.x, D.ahead.z);
  D.q.setFromEuler(_be.set(-p.lean, D.heading, 0, 'YXZ'));
  D.root.copy(M.hipAt).applyQuaternion(D.q).negate().add(D.hips);
  return D;
}
