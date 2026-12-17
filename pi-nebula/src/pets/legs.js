// A PET'S LEGS ON THE FLOOR (PETS 2), the three.js half of src/pets/feet.js, for the game (src/pets/pets.js) and the Pets
// Lab alike: each leg's four bones (LF, RF, LH, RH: _thigh, _shin, _foot, _toes) and how low and high its paw goes in the
// walk; after each pose from the clips, the chest bent into the way the pet is turning (bend) and every paw the clip has
// down held where it was put down (plant): the thigh and shin turned as two stiff pieces to reach it (src/onbed.js
// twoBone, the knee or elbow kept bent the way the clip bends it, never straight), the paw turned as the clip has it.
//   B = { root, o, chest, legs: legsOf(o, mixer, walkClip) }   (o: the model, its skeleton; root: what is placed)
//   each frame after the pose: bend(B, radians); plant(B, floorY, dt, on, heading, turn)
import * as THREE from 'three';
import { twoBone } from '../onbed.js';
import { makeFoot, footStep } from './feet.js';

// a pet turning bends its body into the turn: the chest turned k seconds of its turn ahead of its hips, at most `most` radians
export const BEND = { k: 0.18, most: 0.3 };
// a held paw is let go (stepped across) before its leg would have to stand straighter than this share of thigh + shin
export const FEET_STRAIGHT = 0.96;
export const STRAIGHT_MORE = 0.015, STRAIGHT_MOST = 0.995;   // (... or this much straighter than its clip has it now, never quite straight)
export const LEGS = ['LF', 'RF', 'LH', 'RH'];
const _h = new THREE.Vector3(), _k = new THREE.Vector3(), _a = new THREE.Vector3(), _t = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion(), _qp = new THREE.Quaternion(), _qf = new THREE.Quaternion(), _m = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

// ── the legs: each one's four bones, its length, and how low and high its paw goes in the walk (so a paw is known to
// be down when the clip has it near the bottom of its own step: src/pets/feet.js) ─────────────────────────────────
export function legsOf(o, mixer, clip) {
  const bone = (nm) => o.getObjectByName(nm) || null;
  const legs = LEGS.map((k) => ({ k, thigh: bone(k + '_thigh'), shin: bone(k + '_shin'), foot: bone(k + '_foot'), toes: bone(k + '_toes'), F: makeFoot(), lo: 0, hi: 0.05, leg: 0.2 })).filter((L) => L.thigh && L.shin && L.foot && L.toes && L.thigh.parent);
  if (!clip || !legs.length) return legs;
  const A = mixer.clipAction(clip); A.play(); A.enabled = true; A.setEffectiveWeight(1);
  for (const L of legs) { L.lo = Infinity; L.hi = -Infinity; }
  // (heights over what the model stands on: the model's parent, wherever it is placed)
  const base = o.parent ? (o.parent.updateMatrixWorld(true), o.parent.matrixWorld.elements[13]) : 0;
  for (let i = 0; i < 24; i++) {
    A.time = clip.duration * i / 24; mixer.update(0); o.updateMatrixWorld(true);
    for (const L of legs) { const y = _h.setFromMatrixPosition(L.toes.matrixWorld).y - base; L.lo = Math.min(L.lo, y); L.hi = Math.max(L.hi, y); }
  }
  for (const L of legs) L.leg = _h.setFromMatrixPosition(L.thigh.matrixWorld).distanceTo(_k.setFromMatrixPosition(L.shin.matrixWorld)) + _k.distanceTo(_a.setFromMatrixPosition(L.foot.matrixWorld)) + _a.distanceTo(_t.setFromMatrixPosition(L.toes.matrixWorld));
  A.stop(); A.enabled = false;
  return legs;
}
// (a bone turned in the world from pointing along u to along v: local = parent^-1 * turn * parent * local)
function turnWorld(bn, u, v) {
  _q.setFromUnitVectors(u, v); _qp.setFromRotationMatrix(_m.extractRotation(bn.parent.matrixWorld));
  bn.quaternion.premultiply(_qp.clone().invert().multiply(_q).multiply(_qp)); bn.updateMatrixWorld(true);
}
// A LEG TO A POINT: the paw's root (the toes' joint) brought to `at`, the thigh and shin turned as two stiff pieces (their
// lengths as they are; the knee or elbow out the way the clip bends it), the paw turned as the clip has it
function reach(L, at) {
  _h.setFromMatrixPosition(L.thigh.matrixWorld); _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld); _t.setFromMatrixPosition(L.toes.matrixWorld);
  _qf.setFromRotationMatrix(_m.extractRotation(L.foot.matrixWorld));
  const a = _h.distanceTo(_k), b = _k.distanceTo(_a);
  const want = [_a.x + at[0] - _t.x, _a.y + at[1] - _t.y, _a.z + at[2] - _t.z];
  const ik = twoBone([_h.x, _h.y, _h.z], want, [_k.x - _h.x, _k.y - _h.y, _k.z - _h.z], a, b);
  turnWorld(L.thigh, _u.subVectors(_k, _h).normalize(), _w.set(ik.mid[0] - _h.x, ik.mid[1] - _h.y, ik.mid[2] - _h.z).normalize());
  _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld);
  turnWorld(L.shin, _u.subVectors(_a, _k).normalize(), _w.set(ik.end[0] - _k.x, ik.end[1] - _k.y, ik.end[2] - _k.z).normalize());
  _qp.setFromRotationMatrix(_m.extractRotation(L.foot.parent.matrixWorld));
  L.foot.quaternion.copy(_qp.invert().multiply(_qf)); L.foot.updateMatrixWorld(true);
}
// (could the leg put its paw at p, the knee still bent? the hip to where the ankle would go, against thigh + shin. PETS 7:
// or no straighter than the clip itself has it, and STRAIGHT_MORE: many stand with a leg straighter than FEET_STRAIGHT, and
// a paw held just where the clip stands it was let go and stepped again five times a second, paddling on the spot)
function canReach(L, p, toe) {
  _h.setFromMatrixPosition(L.thigh.matrixWorld); _k.setFromMatrixPosition(L.shin.matrixWorld); _a.setFromMatrixPosition(L.foot.matrixWorld);
  const ax = _a.x + p[0] - toe[0], ay = _a.y + p[1] - toe[1], az = _a.z + p[2] - toe[2];
  const all = _h.distanceTo(_k) + _k.distanceTo(_a), own = _h.distanceTo(_a) / all;
  return Math.hypot(ax - _h.x, ay - _h.y, az - _h.z) < all * Math.max(FEET_STRAIGHT, Math.min(STRAIGHT_MOST, own + STRAIGHT_MORE));
}
// THE CLIP'S OWN POSE (PETS 7; the game's maker saw a dog's face fold into itself as it stood by him). The mixer writes a
// bone only when its clip's value has CHANGED, so in a clip that holds the neck still, whatever is added after the pose (the
// head turned toward the player, the chest bent into a turn, the legs reaching for held paws) was added again every frame on
// top of the last, the head winding right round through the neck. So the mixer is only ever moved on through moveClips(B, dt):
// every bone put back as the clip last left it, the mixer moved on, each bone's clip pose kept; what is to be added, after.
// (B: { o, mixer }, its bones with nothing added to them yet the first time.)
export function moveClips(B, dt = 0) {
  if (B.clipPose) for (const c of B.clipPose) { c.b.position.copy(c.p); c.b.quaternion.copy(c.q); }
  B.mixer.update(dt);
  if (!B.clipPose) { B.clipPose = []; B.o.traverse((b) => { if (b.isBone) B.clipPose.push({ b, p: b.position.clone(), q: b.quaternion.clone() }); }); }
  else for (const c of B.clipPose) { c.p.copy(c.b.position); c.q.copy(c.b.quaternion); }
}
// (the clips a pet stands still in, all four paws down; not Scratch, a hind leg up, nor Shake)
export const STANDS = new Set(['Idle', 'LookAround', 'Sniff']);
// THE PAWS HELD TO THE FLOOR while the clip has them down (src/pets/feet.js), after the clip's pose. Turning (`turn`,
// radians a second), the clip's steps are drawn shorter and the paws nearer under the body (SHORT): a small dog turning
// takes more, shorter steps with its paws under it, never the walk's long reach fore and aft
export const SHORT = { most: 0.4, at: 1.4, across: 0.5 };   // (at most 40% shorter, reached at 1.4 rad/s; across half that)
export function plant(B, floorY, dt, on, heading = null, turn = 0, stay = false) {
  B.root.updateMatrixWorld(true);
  const side = heading === null ? null : [Math.cos(heading), -Math.sin(heading)];
  const k = side ? SHORT.most * Math.min(1, Math.abs(turn) / SHORT.at) : 0;
  for (const L of B.legs) {
    _t.setFromMatrixPosition(L.toes.matrixWorld);
    const clip = [_t.x, _t.y, _t.z]; let toe = clip;
    if (k > 0.01) {
      // (the clip's paw drawn in toward the hip or shoulder over it: along the body by k, across by half that)
      _h.setFromMatrixPosition(L.thigh.matrixWorld);
      const dx = _t.x - _h.x, dz = _t.z - _h.z, al = dx * -side[1] + dz * side[0], ac = dx * side[0] + dz * side[1];
      const da = -al * k, dc = -ac * k * SHORT.across;
      toe = [_t.x + da * -side[1] + dc * side[0], _t.y, _t.z + da * side[0] + dc * side[1]];
    }
    const at = footStep(L.F, toe, { h: _t.y - floorY, lo: L.lo, hi: L.hi, leg: L.leg, dt, on, side, stay, reach: (p) => canReach(L, p, clip) });
    if (Math.abs(at[0] - clip[0]) + Math.abs(at[1] - clip[1]) + Math.abs(at[2] - clip[2]) > 5e-4) reach(L, at);
  }
}
// THE BODY BENT INTO A TURN: the chest (and with it the front legs, neck and head) turned toward the way it is turning
export function bend(B, k) {
  if (!B.chest || !B.chest.parent || Math.abs(k) < 0.004) return;
  B.root.updateMatrixWorld(true);
  _q.setFromAxisAngle(_up, k); _qp.setFromRotationMatrix(_m.extractRotation(B.chest.parent.matrixWorld));
  B.chest.quaternion.premultiply(_qp.clone().invert().multiply(_q).multiply(_qp)); B.chest.updateMatrixWorld(true);
}
// WHERE IN A CLIP EACH PAW LANDS (PETS 5: the paws heard as the drawn feet land, src/pets/petsounds.js): each named clip
// sampled `n` times round, and for each paw whose height in it ranges over more than `least` m, the shares of the clip
// where it comes down into the lowest FEET_LAND of its range (as src/pets/feet.js takes a paw to be down). -> { clip:
// [shares, sorted] } (no entry for a clip the model lacks)
export const FEET_LAND = 0.16;
export function landsOf(o, mixer, clips, names, { n = 64, least = 0.012 } = {}) {
  const out = {};
  const bone = (nm) => o.getObjectByName(nm) || null, toes = LEGS.map((k) => bone(k + '_toes')).filter(Boolean);
  const base = o.parent ? (o.parent.updateMatrixWorld(true), o.parent.matrixWorld.elements[13]) : 0;
  for (const name of names) {
    const clip = clips[name]; if (!clip || !toes.length) continue;
    const A = mixer.clipAction(clip), was = mixer._actions.filter((a) => a.enabled && a !== A).map((a) => [a, a.enabled]);
    for (const [a] of was) a.enabled = false;
    A.play(); A.enabled = true; A.setEffectiveWeight(1);
    const H = toes.map(() => new Float32Array(n));
    for (let i = 0; i < n; i++) { A.time = clip.duration * i / n; mixer.update(0); o.updateMatrixWorld(true); toes.forEach((t, j) => { H[j][i] = _h.setFromMatrixPosition(t.matrixWorld).y - base; }); }
    const at = [];
    for (const h of H) {
      let lo = Infinity, hi = -Infinity; for (const y of h) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
      if (hi - lo < least) continue;
      const line = lo + FEET_LAND * (hi - lo);
      for (let i = 0; i < n; i++) { const a = h[(i + n - 1) % n], b = h[i]; if (a >= line && b < line) at.push(((i - 1 + (a - line) / Math.max(1e-6, a - b)) / n + 1) % 1); }
    }
    A.stop(); A.enabled = false;
    for (const [a, e] of was) a.enabled = e;
    out[name] = at.sort((p, q) => p - q).map((x) => Math.round(x * 1e4) / 1e4);
  }
  return out;
}
