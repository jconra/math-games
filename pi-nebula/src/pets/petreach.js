// A HAND THAT REACHES DOWN TO THE PET (PETS 5). The game's maker, 2026-12-16: "Reach down: a hand on a big dog's back,
// and a bend down to a small dog or a cat." So when the player presses Pet (src/pets/pets.js, PETS 3's petting):
//   - a BIG DOG leaning on the legs and rubbing: the near hand comes down to its back and strokes it, the body bowed
//     only as far as the hand needs;
//   - a SMALL DOG up on the leg: a bow from the hips (the legs nearly straight, so the leg its paws are on stays where
//     it is), the hand on its head;
//   - a CAT rubbing along the leg: down into a crouch, hips back over the heels, the hand along its back as it goes by;
// and up again after. The crew kit's bones are stiff pieces turned only at their joints (src/moves.js M.bed crouch:
// the body leaned about the hips, the hips put down and back, each leg bent at the hip, knee and ankle to its own foot,
// which stays flat where it stood; the arm bent at the shoulder, elbow and wrist to the hand's place: M.hold). Balanced:
// the hips go back as far as the body leans over the feet (planPose: the middle of the weight over the feet). The hand
// rests on the pet's real drawn back (its skinned skin, read each frame where the hand is), never in it and never over
// it: each frame the lowest of the hand's own drawn points is measured against the fur under it and the hand's place
// moved by what is off (REACH.rest). Eased in and out (REACH.down, REACH.up); walking off lets go at once from wherever
// it is, the feet given back to the walk over REACH.off.
//
//   planPose(body, T, how) -> { lean, drop, back, reach }   pure (src/pets/petpose.js; tests/petreach.test.mjs): the pose that brings the
//       wrist within reach of T, in the person's own frame (x their left, y up, z ahead, from the root on the floor)
//   const R = makeReach()
//   R.start(me, pet, how)   R.stop(walking)   R.update(dt, me, pet)   R.state()
import * as THREE from 'three';
import { setHold } from '../moves.js';

import { REACH, planPose } from './petpose.js';
export { REACH, planPose, balance } from './petpose.js';
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (k) => k * k * (3 - 2 * k);

// ── in the game: the person (the player: { c, moves, pos, heading, speed }) and the pet (pets.js: { body, kind, ... }) ──
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _m = new THREE.Matrix4(), _n = new THREE.Vector3(), _f = new THREE.Vector3();
const _q = new THREE.Quaternion();
// (a pet's points to rest a hand on, chosen once a model and a how, in the pet's own frame as it stands: the top of the
// back from the shoulders to the hips (each with how far along it is), or the top of the head)
const tops = new Map();
function topsOf(pet, how) {
  const key = pet.id + ':' + (how === 'paws' ? 'head' : 'back'); if (tops.has(key)) return tops.get(key);
  const B = pet.body; let mesh = null; B.o.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; });
  if (!mesh) { tops.set(key, null); return null; }
  B.root.updateMatrixWorld(true);
  const pos = mesh.geometry.attributes.position, si = mesh.geometry.attributes.skinIndex, sw = mesh.geometry.attributes.skinWeight, bones = mesh.skeleton.bones;
  const want = how === 'paws' ? /^(head|neck_3|neck_2)$/ : /^(chest|pelvis|root|neck_1)$/;
  const pts = [];
  for (let i = 0; i < pos.count; i++) {
    let w = 0; for (let k = 0; k < 4; k++) if (want.test(bones[si.getComponent(i, k)].name)) w += sw.getComponent(i, k);
    if (w < 0.6) continue;
    _v.fromBufferAttribute(pos, i); mesh.applyBoneTransform(i, _v); _v.applyMatrix4(mesh.matrixWorld); B.root.worldToLocal(_v);
    pts.push([i, _v.x, _v.y, _v.z]);
  }
  if (!pts.length) { tops.set(key, null); return null; }
  let out;
  if (how === 'paws') {
    // (the head's top: its highest fifth as it stands looking ahead)
    // (the top of the skull between the ears: the head's middle third across, its highest fifth)
    const half = Math.max(...pts.map((p) => Math.abs(p[1]))) || 1, mid = pts.filter((p) => Math.abs(p[1]) < half * 0.3);
    const L = mid.length >= 8 ? mid : pts;
    L.sort((a, b) => b[2] - a[2]); out = L.slice(0, Math.max(8, Math.floor(L.length / 5))).map((p) => ({ i: p[0], s: 0 }));
  } else {
    // (the back: in slices along the body, the points within a fifth of the body's width of its middle line and near the
    // slice's top)
    let z0 = Infinity, z1 = -Infinity; for (const p of pts) { z0 = Math.min(z0, p[3]); z1 = Math.max(z1, p[3]); }
    const n = 12, wide = pet.M.wide * pet.s * 0.22; out = [];
    for (let k = 0; k < n; k++) {
      const a = z1 - (z1 - z0) * (k + 0.5) / n, sl = pts.filter((p) => Math.abs(p[3] - a) < (z1 - z0) / n && Math.abs(p[1]) < wide);
      if (!sl.length) continue; const top = Math.max(...sl.map((p) => p[2]));
      for (const p of sl) if (p[2] > top - 0.015) out.push({ i: p[0], s: (k + 0.5) / n, k });
    }
  }
  const r = { mesh, pts: out, root: B.root }; tops.set(key, r); return r;
}
// (the top of the pet's drawn body this frame: each slice along the back, the mean of its highest three points, the
// world's (a head: one, the mean of its top); and every top point's place, for the hand's measure)
const _all = [];
function slicesOf(T) {
  const M = T.mesh, by = new Map();
  // (its bones' places as posed this frame, not as last drawn)
  T.root.updateMatrixWorld(true);
  _all.length = 0;
  for (const p of T.pts) {
    const v = new THREE.Vector3().fromBufferAttribute(M.geometry.attributes.position, p.i); M.applyBoneTransform(p.i, v); v.applyMatrix4(M.matrixWorld);
    _all.push(v); const k = p.k ?? 0; if (!by.has(k)) by.set(k, { s: p.s, v: [] }); by.get(k).v.push(v);
  }
  const out = [];
  for (const [, sl] of [...by].sort((a, b) => a[0] - b[0])) { sl.v.sort((a, b) => b.y - a.y); const m = new THREE.Vector3(); const n = Math.min(3, sl.v.length); for (let i = 0; i < n; i++) m.add(sl.v[i]); out.push({ s: sl.s, p: m.multiplyScalar(1 / n) }); }
  return out;
}

export function makeReach() {
  let R = null;      // { me, pet, how, side, k, arm, feet, plan, out, t, off, stroke }
  const st = { k: 0, arm: 0, gap: null, gaps: [], lean: 0, drop: 0, back: 0, reach: 0, how: null };
  function measures(me) {
    const M = me.moves, B = me.c.bones; me.c.root.updateMatrixWorld(true);
    const inv = _m.copy(me.c.root.matrixWorld).invert();
    const hip = new THREE.Vector3().addVectors(B.UpperLegL.getWorldPosition(_v), B.UpperLegR.getWorldPosition(_w)).multiplyScalar(0.5).applyMatrix4(inv);
    const sL = B.UpperArmL.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv), sR = B.UpperArmR.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
    return { hs: hip.y, sh: (sL.y + sR.y) / 2 - hip.y, sxL: sL.x - hip.x, sxR: sR.x - hip.x, a: M.body.a, b: M.body.b, u: M.body.u, f: M.body.f, ft: 0.04 * (me.c.size || 1) };
  }
  function ankles(me) {
    const B = me.c.bones, out = [];
    for (const s of ['L', 'R']) { const L = B['LowerLeg' + s]; L.updateWorldMatrix(true, false); out.push(L.getWorldPosition(new THREE.Vector3()).addScaledVector(_v.setFromMatrixColumn(L.matrixWorld, 1).normalize(), me.moves.body.b)); }
    return out;
  }
  // the hand's own drawn points (the reaching side's), the crew kit's hand part: a share of them, measured each frame
  // (an outfit with hands of its own, an android's, has no hand part: then the outfit's points that ride that side's wrist
  // or its fingers, the bone carrying most of each)
  function handPts(me, side) {
    const ms = me.c.meshes || {}; let H = ms.hand && ms.hand.isSkinnedMesh ? ms.hand : null, own = null;
    if (!H && ms.suit && ms.suit.isSkinnedMesh) {
      const wr = me.c.bones && me.c.bones[side > 0 ? 'WristL' : 'WristR']; if (!wr) return null;
      const set = new Set(); wr.traverse((b) => set.add(b)); H = ms.suit;
      own = H.skeleton.bones.map((b) => set.has(b));
    }
    if (!H) return null;
    me.c.root.updateMatrixWorld(true); const inv = _m.copy(me.c.root.matrixWorld).invert(), pos = H.geometry.attributes.position, out = [];
    const si = H.geometry.attributes.skinIndex, sw = H.geometry.attributes.skinWeight;
    for (let i = 0; i < pos.count; i += own ? 1 : 3) {
      if (own) { let best = 0, bi = -1; for (let j = 0; j < 4; j++) { const w = sw.getComponent(i, j); if (w > best) { best = w; bi = si.getComponent(i, j); } } if (!own[bi]) continue; out.push(i); continue; }
      _v.fromBufferAttribute(pos, i); H.applyBoneTransform(i, _v); _v.applyMatrix4(H.matrixWorld).applyMatrix4(inv); if (_v.x * side > 0.05) out.push(i);
    }
    // (a share of them, no more than 400, measured each frame)
    const step = Math.max(1, Math.ceil(out.length / 400));
    return out.length ? { mesh: H, idx: out.filter((_, j) => j % step === 0) } : null;
  }
  return {
    get on() { return !!R; },
    // a petting begins (how: 'rub' | 'paws' | 'cat'); the near hand is the one on the pet's side
    start(me, pet, how) {
      if (!me || !me.c || !me.moves || !pet || !pet.body) return;
      const fx = Math.sin(me.heading), fz = Math.cos(me.heading), lx = fz, lz = -fx;
      const side = (pet.pos.x - me.pos.x) * lx + (pet.pos.z - me.pos.z) * lz >= 0 ? 1 : -1;   // (+1 their left)
      R = { me, pet, how, side, k: R ? R.k : 0, arm: R ? R.arm : 0, want: 1, body: measures(me), feet: ankles(me), plan: null, t: 0, lift: 0, top: topsOf(pet, how), hand: handPts(me, side), along: 0, at: me.pos.clone(), heading: me.heading };
      st.how = how; st.gaps = [];
    },
    // let go: standing up (or, walking off, at once: the feet given back to the walk)
    stop(walking = false) { if (R) { R.want = 0; if (walking && !R.walking) { R.k0 = Math.max(1e-3, R.k); R.ek0 = smooth(R.k); } R.walking = walking; } },
    update(dt, me, pet, live, armOk = true) {
      if (!R) return;
      const M = R.me.moves; if (!M) { R = null; return; }
      if (!me || me.c !== R.me.c || (live === false && R.want > 0)) R.want = 0;
      const down = R.want > 0;
      // (the body's ease: down over REACH.down, up over REACH.up, off at once walking)
      const rate = down ? 1 / REACH.down : 1 / (R.walking ? REACH.off : REACH.up);
      R.k = clamp(R.k + (down ? dt : -dt) * rate, 0, 1);
      R.t += dt;
      // (the hand: once the body is on its way down, and up first going back)
      R.arm = clamp(R.arm + (down && armOk && R.t > REACH.arm * 0.5 ? dt / REACH.arm : -dt / (R.walking ? REACH.off : REACH.arm)), 0, 1);
      if (R.k <= 0 && R.arm <= 0 && !down) { M.bed = null; M.hold = null; M.look = null; R = null; st.k = 0; st.arm = 0; return; }
      const P = R.pet, H = REACH[R.how] || REACH.rub, size = R.me.c.size || 1;
      const fx = Math.sin(R.heading), fz = Math.cos(R.heading), lx = fz, lz = -fx;
      // the place on the pet: the top of its drawn back (or head), stroked along it
      let contact = null;
      if (R.top && P.body && P.shown !== false) {
        R.along += dt;
        const sl = slicesOf(R.top);
        // (only the stretch of it the hand can reach: beside the person or a little ahead (REACH.ahead), and within
        // REACH.side of them to the side; the how's own stretch of it where that is in reach)
        const fr = (p) => { const dx = p.x - R.me.pos.x, dz = p.z - R.me.pos.z; return { z: dx * fx + dz * fz, x: Math.abs(dx * lx + dz * lz) }; };
        // (never the low end of it, where the back falls away to the tail: within REACH.low of the back's highest)
        const hi = Math.max(...sl.map((q) => q.p.y)), base = P.pos.y;
        let ok = sl.filter((q) => { const f = fr(q.p); return q.p.y - base >= (hi - base) * REACH.low && f.z > REACH.ahead[0] * size && f.z < REACH.ahead[1] * size && f.x < REACH.side * size; });
        const mine = ok.filter((q) => q.s >= H.along[0] - 0.05 && q.s <= H.along[1] + 0.05); if (mine.length) ok = mine;
        if (!ok.length && sl.length) { let b = sl[0], bd = Infinity; for (const q of sl) { const f = fr(q.p), d = Math.hypot(f.x, Math.max(0, REACH.ahead[0] * size - f.z, f.z - REACH.ahead[1] * size)); if (d < bd) { bd = d; b = q; } } ok = [b]; }
        st.nsl = sl.length; st.nok = ok.length;
        if (ok.length) {
          const u = 0.5 - 0.5 * Math.cos(Math.PI * 2 * R.along / REACH.stroke), x = u * (ok.length - 1), j = Math.min(ok.length - 2, Math.floor(x));
          const want = ok.length === 1 ? ok[0].p.clone() : ok[j].p.clone().lerp(ok[j + 1].p, x - j);
          // (the hand lies along the back: as high as the back is anywhere under it)
          for (const q of sl) if (Math.hypot(q.p.x - want.x, q.p.z - want.z) < REACH.palmLong * size && q.p.y > want.y) want.y = q.p.y;
          if (!R.contact) R.contact = want; else R.contact.lerp(want, Math.min(1, dt * 10));
          contact = R.contact.clone();
        }
      }
      if (!contact) contact = new THREE.Vector3(P.pos.x, P.pos.y + (P.tall || 0.3), P.pos.z);
      // the hand laid on it: the fingers along the way the person faces (a little out), the palm down; the wrist behind
      // and above the palm's middle; then raised or lowered by what the hand's last measure says is off
      _f.set(fx + lx * R.side * 0.35, 0, fz + lz * R.side * 0.35).normalize();
      const wrist = contact.clone().addScaledVector(_f, -REACH.palm[0] * size); wrist.y += REACH.palm[1] * size + R.lift;
      // the pose for it, in the person's own frame
      const root = R.me.c.root.position, rel = wrist.clone().sub(_v.set(R.me.pos.x, R.me.pos.y, R.me.pos.z));
      const T = { x: (rel.x * lx + rel.z * lz) * R.side, y: rel.y, z: rel.x * fx + rel.z * fz };
      const body = { ...R.body, sx: (R.side > 0 ? R.body.sxL : -R.body.sxR) };
      const plan = planPose(body, T, R.how);
      // (eased: the plan follows the pet's back smoothly)
      if (!R.plan) R.plan = { ...plan }; else for (const k of ['lean', 'drop', 'back', 'roll', 'away']) R.plan[k] += (plan[k] - R.plan[k]) * Math.min(1, dt * 6);
      // (walking off, up the faster at first: the hips come up before the walk has gone a step, never a low lunge)
      // (from wherever it was when the walk began, so never a jump)
      const ek = R.walking && !down && R.k0 ? R.ek0 * (R.k / R.k0) ** 3 : smooth(R.k);
      const away = -((H.aside || 0) * size + R.plan.away) * R.side;
      const hips = new THREE.Vector3(R.me.pos.x - fx * R.plan.back + lx * away, R.me.pos.y + R.body.hs - R.plan.drop, R.me.pos.z - fz * R.plan.back + lz * away);
      const D = M.bed && M.bed.crouch ? M.bed : (M.bed = { crouch: true, hips: new THREE.Vector3(), feet: [new THREE.Vector3(), new THREE.Vector3()], pole: new THREE.Vector3(), ahead: new THREE.Vector3() });
      D.k = ek; D.footK = R.walking ? 0 : 1; D.legs = Math.min(1, ek * 4); D.lean = R.plan.lean * 0.8; D.curl = R.plan.lean * 0.25 * ek;
      D.roll = -R.side * R.plan.roll;   // (about the person's forward: toward the pet's side)
      D.hips.copy(hips); D.feet[0].copy(R.feet[0]); D.feet[1].copy(R.feet[1]); D.hipsStay = !!H.hipsStay;
      D.pole.set(fx, 0, fz); D.ahead.set(fx, 0, fz); const kn = H.knees || [0.15, 0.15]; D.out = R.side > 0 ? [kn[0], kn[1]] : [kn[1], kn[0]];
      // the hand to its place (the reaching side only), its elbow out to the side and a little back
      const i = R.side > 0 ? 0 : 1, ea = smooth(R.arm);
      const hands = [null, null], palms = [null, null], fingers = [null, null], elbows = [null, null];
      // (the measure of how far the wrist drawn last frame was from where it was asked to be: + above it)
      { const wb = R.me.c.bones[R.side > 0 ? 'WristL' : 'WristR']; if (wb && R.lastWrist) { wb.getWorldPosition(_w); st.miss = +(_w.y - R.lastWrist.y).toFixed(3); st.missH = +Math.hypot(_w.x - R.lastWrist.x, _w.z - R.lastWrist.z).toFixed(3); } R.lastWrist = wrist.clone(); }
      hands[i] = wrist.toArray(); palms[i] = [0, -1, 0]; fingers[i] = _f.toArray(); elbows[i] = R.how === 'paws' ? [lx * R.side * 0.35 - fx * 0.2, -0.9, lz * R.side * 0.35 - fz * 0.2] : [lx * R.side * 0.8 - fx * 0.35, -0.2, lz * R.side * 0.8 - fz * 0.35];
      setHold(M, { hands, palms, fingers, elbows, share: i === 0 ? [ea, 0] : [0, ea] });
      // (looked at; the look bends the chest too, so it stays on the hand's height, but it is never nearer ahead of the
      // feet than 0.3 m: never straight down under the chin, the head rolled over)
      { const dz = (contact.x - R.me.pos.x) * fx + (contact.z - R.me.pos.z) * fz, need = 0.3 * size - dz; M.look = need > 0 ? contact.clone().add(_w.set(fx * need, 0, fz * need)) : contact; }
      // THE HAND'S MEASURE: its lowest drawn point against the fur under it (+ over, - in), and the place moved by it
      let gap = null;
      if (R.hand && ea > 0.98 && R.k > 0.98) {
        R.me.c.root.updateMatrixWorld(true);
        const pos = R.hand.mesh.geometry.attributes.position;
        for (const j of R.hand.idx) {
          _v.fromBufferAttribute(pos, j); R.hand.mesh.applyBoneTransform(j, _v); _v.applyMatrix4(R.hand.mesh.matrixWorld);
          let top = -Infinity; for (const q of _all) if (Math.abs(q.x - _v.x) < 0.025 && Math.abs(q.z - _v.z) < 0.025 && q.y > top) top = q.y;
          if (top > -Infinity) { const g = _v.y - top; if (gap === null || g < gap) gap = g; }
        }
        if (gap !== null) { R.lift = clamp(R.lift + (REACH.rest - gap) * Math.min(1, dt * (gap < 0 ? 14 : 8)), -REACH.lift, REACH.lift); st.gaps.push(+gap.toFixed(4)); if (st.gaps.length > 2000) st.gaps.shift(); }
      }
      Object.assign(st, { k: +R.k.toFixed(3), arm: +R.arm.toFixed(3), gap: gap === null ? null : +gap.toFixed(4), lean: +R.plan.lean.toFixed(3), drop: +R.plan.drop.toFixed(3), back: +R.plan.back.toFixed(3), reach: +plan.reach.toFixed(3), short: +(M.holdShort || 0).toFixed(3), lift: +R.lift.toFixed(3), T: [T.x, T.y, T.z].map((v) => +v.toFixed(3)), cy: +(contact.y - P.pos.y).toFixed(3), py: +P.pos.y.toFixed(3), sh: [+body.sx.toFixed(3), +body.hs.toFixed(3), +body.sh.toFixed(3), +(body.u + body.f).toFixed(3)] });
    },
    state: () => ({ ...st, gaps: undefined, on: !!R }),
    gaps: () => st.gaps.slice(),
  };
}
