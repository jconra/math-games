// A WEAPON HELD UP AND AIMED, on a crew kit person: spear, bow, rifle and gauss gun. The hand at the side is the lab's (labs/holo-ui/grip.js); this takes over from there as the weapon comes up and gives it back as it
// goes down. The WEAPON leads: it lies along the way you aim, from your own shoulder, and the hands are where they belong on it; the back turns side-on, the head looks along it, the feet stand and step round.
//   const W = makeWield(grip)      W.aims  0 to 1: how much hips, back and arms are its own just now (slope.js then leaves them alone)
//   W.way = 'bow' | 'spear' | 'thrust' | 'rifle' | 'gauss' | null      wanted up, or down        W.look(yaw, pitch)      where you aim, each frame (a heading; up +)
//   W.k       how far up it is, 0 to 1             W.steady       it is up, and what it fires is ready
//   W.loose()  let go: the arrow, the shot, the spear; W.thrust() a stab with both hands            W.on(what)  told on the very frame: 'loose', 'reach' (a stab at its longest), 'bolt', 'nock', 'ready'
//   W.muzzle(v), W.along(v)      where what flies leaves from, and which way                          W.walks    true: the legs are the clip's (you walk), false: the feet are planted here, as on a level floor (slope.js, after it, lays them on the ground there is)
// The order each frame: the person's own update (this body() is laid on it), then grip.after(), which this wraps. Numbers: a stance is metres and radians in the frame of the aim, x to the LEFT, y up, z ahead.
import * as THREE from 'three';
import { twoBone } from '../../pi-nebula/src/onbed.js';
import { TOOLS, handleAt } from '../../labs/holo-ui/swing.js?v=3';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); }, wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), arr = (v) => [v.x, v.y, v.z], mix = (a, b, k) => a + (b - a) * k;
const Y = V3(0, 1, 0), _q = Q4(), _p = Q4(), _m = new THREE.Matrix4();
TOOLS.arrow ||= { k: 0.8, mid: [[0, -0.5], [0, -0.2], [0, 0.12], [0, 0.47]], edge: [0, 0.47], back: 0, high: 0.1, low: -0.4, carry: 0, thick: () => 0.012 };

// HOW EACH IS HELD. chest: how far the chest is turned from the aim (minus: to the right, the left shoulder ahead); root: how far the hips and legs are; low: metres the hips sink; feet: [left, right] { at, toe }; bend: how much of
// looking up or down is done by the back; up, down: seconds to bring it up and put it away; head: { tip: the head laid over to the right, on }: the cheek to the stock
export const STANCE = {
  bow: { chest: -1.12, root: -0.62, low: 0.02, feet: [{ at: [0.05, 0.2], toe: -0.45 }, { at: [-0.05, -0.2], toe: -1.25 }], bend: 0.62, up: 0.42, down: 0.36, head: { tip: 0.05, on: 0.02 } },
  spear: { chest: -0.95, root: -0.5, low: 0.05, feet: [{ at: [0.07, 0.27], toe: -0.15 }, { at: [-0.07, -0.25], toe: -1.0 }], bend: 0.6, up: 0.36, down: 0.34, head: { tip: 0, on: 0 } },
  thrust: { chest: -0.75, root: -0.42, low: 0.08, feet: [{ at: [0.1, 0.27], toe: -0.1 }, { at: [-0.1, -0.24], toe: -0.9 }], bend: 0.4, up: 0.2, down: 0.32, head: { tip: 0, on: 0 } },
  // (the machete, one hand: cocked over the right shoulder, across and down to the left; `turns`: how far the chest goes round with it)
  slash: { chest: -0.62, turns: 1.05, root: -0.3, low: 0.06, feet: [{ at: [0.11, 0.24], toe: 0 }, { at: [-0.11, -0.2], toe: -0.8 }], bend: 0.7, up: 0.18, down: 0.3, head: { tip: 0, on: 0 } },
  rifle: { chest: -0.72, root: -0.4, low: 0.02, feet: [{ at: [0.09, 0.19], toe: -0.2 }, { at: [-0.09, -0.17], toe: -0.95 }], bend: 0.7, up: 0.36, down: 0.36, head: { tip: 0.3, on: 0.13 } },
  gauss: { chest: -0.62, root: -0.36, low: 0.03, feet: [{ at: [0.1, 0.18], toe: -0.15 }, { at: [-0.1, -0.17], toe: -0.9 }], bend: 0.7, up: 0.38, down: 0.36, head: { tip: 0.26, on: 0.12 } },
};
STANCE.ballista = { chest: 0, root: 0, low: 0.07, feet: [{ at: [0.14, 0.13], toe: 0.12 }, { at: [-0.13, -0.2], toe: -0.35 }], bend: 0.35, up: 0.4, down: 0.34, head: { tip: 0, on: 0 } };
// what happens, in seconds from the moment it is let go (or the stab begins)
export const TIMES = { bow: { draw: 0.62, nock: 0.55, hold: 0.22 }, spear: { throw: 0.17, over: 0.5 }, thrust: { reach: 0.13, stay: 0.07, back: 0.36 }, slash: { back: 0.2, cut: 0.17, reach: 0.085, stay: 0.06, over: 0.3 }, rifle: { kick: 0.24, bolt: [0.34, 1.2] }, gauss: { hum: 0.4, kick: 0.26 } };
const BRACE = 0.262, TIP = 0.503;          // (the bow as he made it: its string's distance from the grip, and its ends, units of the model)

export function makeWield(grip, { on = () => {} } = {}) {
  const c = grip.c, B = grip.B, A = { yaw: 0, pitch: 0 }, W = { k: 0, way: null, cur: null, draw: 0, act: null, t: 0, walks: false, on, last: {}, lit: 0, arrow: null, kick: 0, nocked: 0, spent: false }; let was = null, plant = null, dt0 = 0.016;
  const own = c.person.update; c.person.update = (dt) => { dt0 = dt; own(dt); if (W.k > 0) body(dt); }; const carried = grip.after.bind(grip); grip.after = (dt, moving) => { carried(dt, moving); if (W.k > 0 && W.cur === 'ballista') held2(); else if (W.k > 0 && grip.id) hands(dt); else rest(); if (W.gone && grip.meshes[W.gone]) grip.meshes[W.gone].visible = false; };
  const at = (n, v = V3()) => B[n].getWorldPosition(v), keep = (n) => B[n] && grip.keep(B[n]);
  const spin = (b, q) => { b.parent.getWorldQuaternion(_p); b.quaternion.premultiply(_p).premultiply(q).premultiply(_p.invert()); b.updateWorldMatrix(false, true); }, about = (b, ax, a) => { if (b && Math.abs(a) > 1e-6) spin(b, _q.setFromAxisAngle(ax, a)); };
  const aim = (b, from, to) => spin(b, _q.setFromUnitVectors(from.clone().normalize(), to.clone().normalize())), face = (b, q) => { b.parent.getWorldQuaternion(_p); b.quaternion.copy(_p.invert().multiply(q)); b.updateWorldMatrix(false, true); };
  // the aim's own ways: F along it, L to the left, U up from it; and flat: the same without its rise
  const ways = (pitch = A.pitch) => { const s = Math.sin(A.yaw), co = Math.cos(A.yaw), F = V3(s * Math.cos(pitch), Math.sin(pitch), co * Math.cos(pitch)), L = V3(co, 0, -s); return { F, L, U: V3().crossVectors(F, L) }; };
  const st = () => STANCE[W.cur];

  // ── the clock ── before the person is updated (weapons.js): what is wanted, what is under way
  W.step = (dt) => {
    if (W.gone) { if (grip.id !== W.gone || grip.g <= 0.03) W.gone = false; else if (grip.want === W.gone) grip.g = Math.max(0, grip.g - dt * 2 / 0.3); }   // (thrown: the empty hand opens, and only then does the next one grow in it)
    if (W.way && W.k <= 0) { W.cur = W.way; W.act = null; W.draw = 0; W.nocked = 0; W.spent = false; W.lit = 0; plant = null; }
    if (W.cur && W.way && W.way !== W.cur && !W.act) { W.cur = W.way; } if (!W.cur) return; const S = st(), up = !!W.way || !!W.act; W.k = clamp(W.k + (up ? dt / S.up : -dt / S.down)); if (W.k <= 0) { W.cur = null; W.act = null; plant = null; return; }
    if (W.act) { const a = W.act, t0 = a.t; a.t += dt; const past = (q) => t0 < q && a.t >= q;
      if (a.id === 'bow') { W.draw = 0; if (a.t > TIMES.bow.hold) W.act = null; }
      else if (a.id === 'spear') { if (past(TIMES.spear.throw)) { W.spent = true; W.on('loose'); } if (a.t > TIMES.spear.over) W.act = null; }
      else if (a.id === 'thrust') { if (past(TIMES.thrust.reach)) W.on('reach'); if (a.t > TIMES.thrust.reach + TIMES.thrust.stay + TIMES.thrust.back) W.act = null; }
      else if (a.id === 'slash') { if (past(TIMES.slash.reach)) W.on('slash'); if (a.t > TIMES.slash.cut + TIMES.slash.stay + TIMES.slash.over) W.act = null; }
      else if (a.id === 'rifle') { if (past(TIMES.rifle.bolt[0])) W.on('bolt'); if (a.t > TIMES.rifle.bolt[1]) { W.act = null; W.on('ready'); } }
      else if (a.id === 'gauss') { W.lit = clamp(a.t / TIMES.gauss.hum) * (a.t > TIMES.gauss.hum ? Math.exp(-(a.t - TIMES.gauss.hum) * 9) : 1); if (past(TIMES.gauss.hum)) W.on('loose'); if (a.t > TIMES.gauss.hum + 0.5) { W.act = null; W.lit = 0; W.on('ready'); } } }
    // (an arrow taken out and laid on the string, and then drawn, only once the bow is up)
    if (W.cur === 'bow' && !W.act) { if (W.way && W.arrows !== 0) { const n0 = W.nocked; if (W.k > 0.45) W.nocked = clamp(W.nocked + dt / TIMES.bow.nock); if (n0 < 0.72 && W.nocked >= 0.72) W.on('nock'); if (W.nocked >= 1 && W.k >= 1) W.draw = clamp(W.draw + dt / TIMES.bow.draw); } else { W.draw = clamp(W.draw - dt / 0.3); if (W.draw <= 0) W.nocked = clamp(W.nocked - dt / 0.3); } }
  };
  Object.defineProperty(W, 'aims', { get: () => ease(W.k) }); Object.defineProperty(W, 'steady', { get: () => W.k >= 1 && !W.act && !!W.way && !W.spent && (W.cur !== 'bow' || W.draw >= 0.98) });
  W.look = (yaw, pitch) => { A.yaw = yaw; A.pitch = clamp(pitch, -0.9, 0.9); };
  W.loose = () => { if (!W.steady) return false; W.act = { id: W.cur, t: 0 }; if (W.cur === 'bow') { W.nocked = 0; W.on('loose'); } if (W.cur === 'rifle') W.on('loose'); return true; };
  W.thrust = () => { if (W.act) return false; if (W.cur && W.cur !== 'thrust' && W.k > 0.3) return false; W.cur = 'thrust'; W.act = { id: 'thrust', t: -0.16 }; if (W.k <= 0) { W.k = 0.01; plant = null; } return true; };
  W.slash = () => { if (W.act) return false; if (W.cur && W.cur !== 'slash' && W.k > 0.3) return false; W.cur = 'slash'; W.act = { id: 'slash', t: -TIMES.slash.back }; if (W.k <= 0) { W.k = 0.01; plant = null; } return true; };
  // (how far across it is: 0 cocked, 1 all the way over to the left; back the way it came, lower)
  const sweep = () => { const a = W.act; if (!a || a.id !== 'slash') return 0; const t = a.t, T = TIMES.slash; return t < 0 ? 0 : t < T.cut ? Math.pow(t / T.cut, 1.35) : t < T.cut + T.stay ? 1 : 1 - ease((t - T.cut - T.stay) / T.over); };
  // (how far into the stab: 0 drawn back, 1 at its longest; and its little draw before it)
  const stab = () => { const a = W.act; if (!a || a.id !== 'thrust') return 0; const t = a.t, T = TIMES.thrust; return t < 0 ? -0.25 * ease((t + 0.16) / 0.16) : t < T.reach ? mix(-0.25, 1, Math.pow(t / T.reach, 1.6)) : t < T.reach + T.stay ? 1 : 1 - ease((t - T.reach - T.stay) / T.back); };
  // (the throw: 0 cocked, 1 let go, on past it to 1.6 as the arm follows through)
  const toss = () => { const a = W.act; if (!a || a.id !== 'spear') return W.spent && W.cur === 'spear' ? 1.6 : 0; /* (thrown: the arm comes down from where the throw left it) */ const T = TIMES.spear; return a.t < T.throw ? Math.pow(a.t / T.throw, 1.7) : 1 + 0.6 * ease((a.t - T.throw) / (T.over - T.throw)); };
  const kick = () => { const a = W.act; if (!a) return 0; const t = a.id === 'rifle' ? a.t : a.id === 'gauss' ? a.t - TIMES.gauss.hum : -1, T = a.id === 'rifle' ? TIMES.rifle.kick : TIMES.gauss.kick; return t < 0 || t > T ? 0 : t < 0.035 ? t / 0.035 : 1 - ease((t - 0.035) / (T - 0.035)); };

  // ── the body ── turned side-on, the head along the aim, the feet planted
  function body(dt) {
    const S = st(); if (!S) return; const r = c.root, k = ease(W.k); r.updateMatrixWorld(true); const H = Math.atan2(...(() => { const f = V3(0, 0, 1).applyQuaternion(r.getWorldQuaternion(Q4())); return [f.x, f.z]; })());
    for (const n of ['Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR']) keep(n);
    const ankle = (s) => { const L = B['LowerLeg' + s]; return at('LowerLeg' + s).addScaledVector(V3().setFromMatrixColumn(L.matrixWorld, 1).normalize(), grip.leg.b); }, foot0 = ['L', 'R'].map(ankle), footQ = ['L', 'R'].map((s) => B['Foot' + s].getWorldQuaternion(Q4())); const { F, L, U } = ways(), flat = V3(F.x, 0, F.z).normalize(), th = stab(), to = toss(), kk = kick();
    // (the hips: down a little, into the stab or the throw, back with a shot)
    const legs = W.walks ? 0.25 : 1, sl = W.cur === 'slash' ? sweep() : 0, total = wrap(A.yaw + S.chest + (S.turns || 0) * sl + 0.55 * clamp(to) + 0.2 * clamp(th) - H) * k, hip = clamp(total * 0.3, -0.5, 0.5), rest = total - hip, mid = at('UpperLegL').add(at('UpperLegR')).multiplyScalar(0.5), b = B.Body, p = at('Body').sub(mid).applyAxisAngle(Y, hip).add(mid);
    const st0 = W.cur === 'ballista' ? W.stoop || 0 : 0; p.addScaledVector(Y, -(S.low + 0.14 * st0 + 0.06 * clamp(th) + 0.03 * clamp(to)) * k * legs).addScaledVector(flat, (0.13 * th + 0.1 * clamp(to, 0, 1.3) - 0.025 * kk + 0.06 * st0) * k * legs); about(b, Y, hip); b.position.copy(b.parent.worldToLocal(p)); b.updateWorldMatrix(false, true);
    // (up the back: the turn, then the rise of the aim, about the aim's own cross way; bent into the stock, or after the spear)
    const lean = (A.pitch * S.bend - 0.05 - 0.16 * sl - 0.2 * clamp(th) - 0.28 * clamp(to, 0, 1.4) + 0.05 * kk - 0.62 * st0) * k; for (const [n, turn, bend] of [['Hips', 0.12, 0.2], ['Abdomen', 0.28, 0.32], ['Torso', 0.3, 0.28], ['Chest', 0.3, 0.2]]) { about(B[n], Y, rest * turn); about(B[n], L, -lean * bend); }
    // (the head: its face along the aim, laid over to the stock)
    const hq = B.Head.getWorldQuaternion(Q4()), rq = r.getWorldQuaternion(Q4()), faceNow = V3(0, 0, 1).applyQuaternion(hq.clone().multiply(headRest.clone().invert())); const yawNow = Math.atan2(faceNow.x, faceNow.z), dy = clamp(wrap(A.yaw - yawNow), -1.35, 1.35) * k; about(B.Neck, Y, dy * 0.45); about(B.Head, Y, dy * 0.55);
    const f2 = V3(0, 0, 1).applyQuaternion(B.Head.getWorldQuaternion(Q4()).multiply(headRest.clone().invert())), dp = clamp(A.pitch - Math.asin(clamp(f2.y, -1, 1)), -0.6, 0.6) * k; about(B.Neck, L, -(dp * 0.4 + S.head.on * k)); about(B.Head, L, -dp * 0.6); about(B.Neck, F, S.head.tip * 0.45 * k); about(B.Head, F, S.head.tip * 0.55 * k); void rq; void U;
    // (THE FEET: each has its own place under the aim, planted in the world; one that is left behind steps over to it, one at a time)
    if (!plant) plant = { w: 0, f: [0, 1].map((i) => ({ p: foot0[i].clone(), toe: H, from: null, t: 1 })) }; plant.w = clamp(plant.w + (W.walks ? -dt / 0.16 : dt / 0.2)); const root = V3().setFromMatrixPosition(r.matrixWorld), y0 = root.y;
    const want = S.feet.map((q, i) => { const [x, z] = q.at.map((v) => v * grip.size), step = i === 0 ? 0.24 * clamp(th) + 0.1 * clamp(to) : 0; return { x: root.x + L.x * x + flat.x * (z + step), z: root.z + L.z * x + flat.z * (z + step), toe: A.yaw + q.toe }; });
    if (W.walks) { plant.f.forEach((q, i) => { q.p.copy(foot0[i]); q.toe = H; q.t = 1; }); }
    else plant.f.forEach((q, i) => {
      const T = want[i], far = Math.hypot(T.x - q.p.x, T.z - q.p.z), turned = Math.abs(wrap(T.toe - q.toe)), other = plant.f[1 - i]; if (q.t >= 1 && other.t > 0.55 && (far > (plant.settled ? 0.13 : 0.03) || turned > (plant.settled ? 0.42 : 0.1)) && W.way !== null | !!W.act) { q.from = { x: q.p.x, z: q.p.z, toe: q.toe }; q.t = 0; }
      if (q.t < 1) { q.t = Math.min(1, q.t + dt / (W.act && (W.act.id === 'thrust' || W.act.id === 'slash') ? 0.15 : 0.26)); const u = ease(q.t); q.p.x = mix(q.from.x, T.x, u); q.p.z = mix(q.from.z, T.z, u); q.toe = q.from.toe + wrap(T.toe - q.from.toe) * u; q.up = Math.sin(q.t * Math.PI) * 0.06; } else q.up = 0; q.p.y = y0 + grip.sole + q.up;
    }); if (plant.f.every((q) => q.t >= 1) && W.k >= 1) plant.settled = true; else if (W.k < 0.5) plant.settled = false;
    const w = ease(plant.w) * ease(W.k * 1.6); if (w > 0) ['L', 'R'].forEach((s, i) => {
      const q = plant.f[i], T = foot0[i].clone().lerp(q.p, w), hipP = at('UpperLeg' + s), toe = V3(Math.sin(q.toe), 0, Math.cos(q.toe)), pole = V3().addScaledVector(flat, 1 - w * 0.6).addScaledVector(toe, w).addScaledVector(L, (i ? -1 : 1) * 0.14), ik = twoBone(arr(hipP), arr(T), arr(pole), grip.leg.a, grip.leg.b), UL = B['UpperLeg' + s], LL = B['LowerLeg' + s];
      aim(UL, at('LowerLeg' + s).sub(hipP), V3().fromArray(ik.mid).sub(hipP)); const kn = at('LowerLeg' + s); aim(LL, V3().setFromMatrixColumn(LL.matrixWorld, 1), V3().fromArray(ik.end).sub(kn)); face(B['Foot' + s], footQ[i].clone().premultiply(_q.setFromAxisAngle(Y, wrap(q.toe - H) * w)));
    });
  }
  // (which way the head's bone lies while the face looks straight ahead: as it was bound to its skin, whatever the body is doing now)
  function headRestOf() { let q = null; c.root.traverse((o) => { if (q || !o.isSkinnedMesh) return; const i = o.skeleton.bones.indexOf(B.Head); if (i >= 0) q = Q4().setFromRotationMatrix(new THREE.Matrix4().extractRotation(new THREE.Matrix4().copy(o.skeleton.boneInverses[i]).invert())); }); return q || c.root.getWorldQuaternion(Q4()).invert().multiply(B.Head.getWorldQuaternion(Q4())); }
  const headRest = headRestOf(); W.headRest = headRest;

  // ── the hands ── the weapon's frame from the aim and the shoulder, then each arm to its own place on it
  const basis = (x, y) => Q4().setFromRotationMatrix(_m.makeBasis(x, y, V3().crossVectors(x, y)));
  // (stays: it is on the weapon already, and only turns into its hold)
  // a hand closed at P on something that runs along h (toward the thumb), the fingers going toward f, the elbow out toward `pole`; share: how much of it is there yet, from where the clip has the arm
  function reach(s, P, h, f, rad, pole, share, { slant = 0.2, shut = 1, back = 0, stays = false } = {}) {
    if (share <= 0) return; const H = grip.hand[s], R = grip.arm[s], ua = B['UpperArm' + s], la = B['LowerArm' + s], wr = B['Wrist' + s], sh = at('UpperArm' + s), el0 = at('LowerArm' + s), w0 = at('Wrist' + s), q0 = wr.getWorldQuaternion(Q4());
    const fl = f.clone().addScaledVector(h, -f.dot(h)).normalize(); let q = grip.handTurn(H, h, fl, slant), w; const turn = stays ? ease(share * 1.6) : share; if (turn < 1) q = q0.slerp(q, turn); w = P.clone().sub(grip.centre(H, rad).applyQuaternion(q)).addScaledVector(fl, -back); if (share < 1 && !stays) w = w0.lerp(w, share);
    const own = el0.clone().sub(sh).normalize(), pl = own.lerp(pole.clone().normalize(), Math.min(1, share * 1.2)), ik = twoBone(arr(sh), arr(w), arr(pl), R.u, R.f); aim(ua, at('LowerArm' + s).sub(sh), V3().fromArray(ik.mid).sub(sh)); const el = at('LowerArm' + s); aim(la, at('Wrist' + s).sub(el), V3().fromArray(ik.end).sub(el)); grip.wrist(s, q); if (shut > 0) grip.close(s, rad, slant, shut); W.last[s] = { p: w, q, over: sh.distanceTo(w) - R.u - R.f, gap: at('Wrist' + s).distanceTo(w) };
  }
  // (both hands on something that stands by itself, the ballista's grips: W.grips [left, right] { p, h, f, side } in the world)
  function held2() {
    for (const s of ['L', 'R']) { for (const n of ['UpperArm', 'LowerArm', 'Wrist']) if (!grip.kept.some((q) => q[0] === B[n + s])) keep(n + s); for (const f of grip.hand[s].fingers) f.bones.forEach((b) => b && grip.keep(b)); grip.hand[s].thumb.bones.forEach((b) => b && grip.keep(b)); }
    const L = W.grips; if (!L) return; W.lastGrips = L; ['L', 'R'].forEach((s, i) => { const g = L[i]; reach(s, g.p, g.h, g.f, 0.024, g.side.clone().multiplyScalar(0.7).addScaledVector(Y, -0.8), ease(W.k * 1.2), { slant: 0.15 }); });
  }
  function hands(dt) {
    const S = st(), id = grip.id, T = TOOLS[id], m = grip.meshes[id]; if (!S || !m) return; const k = ease(W.k), { F, L, U } = ways(), kk = kick(), th = stab(), to = toss(), R = L.clone().negate();
    for (const n of ['UpperArm', 'LowerArm', 'Wrist']) for (const s of ['L', 'R']) if (s === 'L' || !grip.kept.some((q) => q[0] === B[n + s])) keep(n + s); for (const s of ['L', 'R']) { for (const f of grip.hand[s].fingers) f.bones.forEach((b) => b && grip.keep(b)); grip.hand[s].thumb.bones.forEach((b) => b && grip.keep(b)); }
    const p0 = grip.tool.clone(), q0 = grip.toolQ.clone(), sR = at('UpperArmR'), sL = at('UpperArmL'), head = at('Head'), on = (y, x = null) => { const q = handleAt(T, y); return V3(x === null ? q[0] : x * T.k, q[1], 0).applyQuaternion(grip.toolQ).add(grip.tool); };
    // `put`: the weapon so that the point [x, y, z] of it (metres in its own frame) is at P, by k of the way from the side
    const put = (q1, own, P, kq = k) => { const q = q0.clone().slerp(q1, kq), c0 = own.clone().applyQuaternion(q0).add(p0), c1 = c0.lerp(P, k).addScaledVector(U, Math.sin(k * Math.PI) * 0.04).addScaledVector(F, Math.sin(k * Math.PI) * 0.07); grip.toolQ.copy(q); grip.tool.copy(c1).sub(own.clone().applyQuaternion(q)); m.quaternion.copy(q); m.position.copy(grip.tool); m.scale.setScalar(1); m.visible = c.root.visible; };
    m.visible = c.root.visible && !(W.spent && W.cur === 'spear');
    if (W.cur === 'rifle') {
      // (its butt in the shoulder's hollow; the right hand round the neck of the stock, the left under its wood; the bolt: up, back, home, down)
      const q1 = basis(U.clone().negate(), F), a = W.act, bt = a && a.id === 'rifle' ? clamp((a.t - TIMES.rifle.bolt[0]) / (TIMES.rifle.bolt[1] - TIMES.rifle.bolt[0])) : 0, dip = Math.sin(clamp(bt) * Math.PI) * 0.1; q1.premultiply(_q.setFromAxisAngle(L, -kk * 0.07 + dip * 0.5)); q1.premultiply(_q.setFromAxisAngle(F, 0.06));
      put(q1, V3(0.05 * T.k, -0.5 * T.k, 0), sR.clone().addScaledVector(F, 0.075 - 0.045 * kk).addScaledVector(L, 0.05).addScaledVector(U, 0.075 - dip * 0.4)); const e = V3(1, 0, 0).applyQuaternion(grip.toolQ), h = V3(0, 1, 0).applyQuaternion(grip.toolQ), z = V3(0, 0, 1).applyQuaternion(grip.toolQ);
      const neck = on(mix(T.carry, -0.225, k), mix(-0.012, 0.045, k)), grab = neck.clone(); let f = e.clone().multiplyScalar(-0.6).addScaledVector(z, -0.35).addScaledVector(h, 0.55), hh = h.clone().addScaledVector(e, -0.45).normalize(), shut = 1; if (bt > 0 && bt < 1) { const go = ease(bt / 0.16) * (1 - ease((bt - 0.84) / 0.16)), slide = ease((bt - 0.26) / 0.2) * (1 - ease((bt - 0.52) / 0.2)), up = ease((bt - 0.12) / 0.12) * (1 - ease((bt - 0.74) / 0.1)), knob = on(-0.17, -0.02).addScaledVector(z, 0.075).addScaledVector(h, -0.11 * slide).addScaledVector(e, -0.03 * up); grab.lerp(knob, go); hh.lerp(z.clone().negate().addScaledVector(h, 0.5).normalize(), go * 0.6).normalize(); f = f.lerp(h.clone().multiplyScalar(0.7).addScaledVector(e, -0.5), go); }
      reach('R', grab, hh, f, 0.026, R.clone().multiplyScalar(0.75).addScaledVector(Y, -0.8).addScaledVector(F, -0.25), k, { slant: 0.35, shut, stays: true }); reach('L', on(0.05, 0.022), h, e.clone().multiplyScalar(-0.75).addScaledVector(z, 0.5).addScaledVector(h, 0.1), 0.03, L.clone().multiplyScalar(0.25).addScaledVector(Y, -1), ease(W.k * 1.3 - 0.3), { slant: 0.12 });
    } else if (W.cur === 'gauss') {
      const q1 = basis(F, U); q1.premultiply(_q.setFromAxisAngle(L, -kk * 0.06)); put(q1, V3(-0.485 * T.k, 0.02, 0), sR.clone().addScaledVector(F, 0.07 - 0.05 * kk).addScaledVector(L, 0.05).addScaledVector(U, 0.075)); const e = V3(1, 0, 0).applyQuaternion(grip.toolQ), h = V3(0, 1, 0).applyQuaternion(grip.toolQ), z = V3(0, 0, 1).applyQuaternion(grip.toolQ);
      reach('R', on(mix(T.carry, -0.125, k)), h.clone().addScaledVector(e, 0.32).normalize(), e, 0.027, R.clone().multiplyScalar(0.7).addScaledVector(Y, -0.85).addScaledVector(F, -0.2), k, { slant: 0.2, stays: true }); reach('L', V3(0.15 * T.k, -0.045 * T.k, 0).applyQuaternion(grip.toolQ).add(grip.tool), e, h.clone().multiplyScalar(0.75).addScaledVector(z, 0.5).addScaledVector(e, 0.1), 0.036, L.clone().multiplyScalar(0.3).addScaledVector(Y, -1), ease(W.k * 1.3 - 0.3), { slant: 0.12 });
    } else if (W.cur === 'spear') {
      // (over the shoulder, held at its balance, the left arm out toward the mark; the arm goes over and past, and the hand opens)
      const cock = 1 - clamp(to), past = clamp(to - 1, 0, 0.6) / 0.6, tilt = -0.09 * cock, q1 = basis(L.clone(), F.clone().applyAxisAngle(L, tilt)); const P = sR.clone().addScaledVector(U, mix(0.2, 0.3, clamp(to)) - past * 0.62).addScaledVector(R, mix(0.13, 0.02, clamp(to)) - past * 0.2).addScaledVector(F, mix(-0.14, 0.42, clamp(to)) + past * 0.02); const yr = mix(T.carry, -0.04, k), hold = handleAt(T, yr); if (!W.spent) put(q1, V3(hold[0], hold[1], 0), P);
      const h = V3(0, 1, 0).applyQuaternion(W.spent ? q1 : grip.toolQ), grab = W.spent ? P : on(yr); reach('R', grab, h, U.clone().multiplyScalar(0.9).addScaledVector(L, 0.45).addScaledVector(F, W.spent ? 0.6 : 0.1), 0.026, R.clone().multiplyScalar(0.9).addScaledVector(U, -0.15).addScaledVector(F, -0.5 * cock), k, { slant: 0.12, shut: W.spent ? 0.25 : 1, stays: !W.spent });
      const far = (grip.arm.L.u + grip.arm.L.f) * (0.9 - 0.45 * clamp(to)), mark = sL.clone().addScaledVector(F, far).addScaledVector(U, 0.03 - 0.4 * clamp(to)).addScaledVector(L, 0.1 + 0.12 * clamp(to)); reach('L', mark, U.clone().addScaledVector(R, 0.6).normalize(), F, 0.05, L.clone().addScaledVector(Y, -0.8), k, { slant: 0, shut: 0.2 });
    } else if (W.cur === 'thrust') {
      const q1 = basis(L.clone().negate(), F.clone().applyAxisAngle(L, 0.05 - 0.05 * th)), yr = mix(T.carry, -0.46, k), hold = handleAt(T, yr), P = sR.clone().addScaledVector(U, -0.33 + 0.13 * clamp(th)).addScaledVector(R, 0.07 - 0.1 * clamp(th)).addScaledVector(F, -0.1 + 0.42 * th); put(q1, V3(hold[0], hold[1], 0), P); const h = V3(0, 1, 0).applyQuaternion(grip.toolQ);
      reach('R', on(yr), h, F.clone().multiplyScalar(0.2).addScaledVector(L, 0.5).addScaledVector(U, -0.7), 0.027, R.clone().multiplyScalar(0.55).addScaledVector(F, -0.8).addScaledVector(U, 0.1), k, { slant: 0.3, stays: true }); reach('L', on(-0.08 - 0.27 * clamp(th)), h, U.clone().addScaledVector(R, 0.6).addScaledVector(F, 0.1), 0.027, L.clone().multiplyScalar(0.8).addScaledVector(Y, -0.7), ease(W.k * 1.4 - 0.2), { slant: 0.3 });
    } else if (W.cur === 'slash') {
      // (where the fist is from the shoulder, and which way the blade points, at three moments of the way across: cocked, at the mark, over to the left. The edge goes first, whichever way that is)
      const s = sweep(), on3 = (a, b, c2, u) => { const q = [0, 1, 2].map((i) => (1 - u) * (1 - u) * a[i] + 2 * u * (1 - u) * (2 * b[i] - (a[i] + c2[i]) / 2) + u * u * c2[i]); return V3().addScaledVector(L, q[0]).addScaledVector(U, q[1]).addScaledVector(F, q[2]); };
      const fist = (u) => on3([-0.2, 0.2, -0.04], [0.1, -0.12, 0.5], [0.42, -0.3, 0.3], u), way = (u) => on3([-0.25, 0.85, -0.45], [-0.1, 0.1, 1.0], [0.9, -0.3, 0.3], u).normalize();
      const P = sR.clone().addScaledVector(fist(s), grip.size || 1), h1 = way(s), goes = way(Math.min(1, s + 0.06)).sub(way(Math.max(0, s - 0.06))), e1 = goes.addScaledVector(h1, -goes.dot(h1)).normalize(), yr = T.carry, hold = handleAt(T, yr); put(basis(e1, h1), V3(hold[0], hold[1], 0), P); const h = V3(0, 1, 0).applyQuaternion(grip.toolQ), e = V3(1, 0, 0).applyQuaternion(grip.toolQ);
      reach('R', on(yr), h, e, 0.02, R.clone().multiplyScalar(0.7).addScaledVector(Y, -0.7).addScaledVector(F, -0.3), k, { slant: 0.25, stays: true });
    } else if (W.cur === 'bow') bow({ m, T, k, F, L, U, R, sL, sR, head, p0, q0 });
  }
  // THE BOW: brought up in the right hand, taken by the left, which pushes it out along the aim; the right hand goes back over the shoulder for an arrow, lays it on the string and draws to the corner of the mouth
  function bow({ m, T, k, F, L, U, R, sL, sR, head, p0, q0 }) {
    const cant = 0.16, u = U.clone().applyAxisAngle(F, cant), q1 = basis(F.clone().negate(), u), over = ease(clamp((W.k - 0.18) / 0.34)), out = ease(clamp((W.k - 0.35) / 0.65)); void k;
    // (where it is: from the side up before the chest, there from the one hand to the other, then out)
    const chest = sL.clone().add(sR).multiplyScalar(0.5).addScaledVector(F, 0.36).addScaledVector(Y, -0.2), far = (grip.arm.L.u + grip.arm.L.f) * 0.955 + 0.07, cheek = head.clone().addScaledVector(F, 0.085).addScaledVector(R, 0.052).addScaledVector(U, 0.028);
    // (out so far along the arrow's own line, from the corner of the mouth, that the arm is all but straight: the arrow lies level with the aim, on the left of the bow, over the hand)
    const line = cheek.clone().addScaledVector(u, -0.03).addScaledVector(L, -0.026), off = line.clone().sub(sL), along = off.dot(F), end = line.addScaledVector(F, -along + Math.sqrt(Math.max(0.01, far * far - (off.lengthSq() - along * along)))), up = ease(W.k / 0.45), P = p0.clone().lerp(chest, up).lerp(end, out), q = q0.clone().slerp(q1, ease(W.k * 1.25));
    // (the arrow lies along the aim itself, whatever the hand has under it: it goes where you look)
    grip.toolQ.copy(q); grip.tool.copy(P); m.quaternion.copy(q); m.position.copy(P); m.scale.setScalar(1); m.visible = c.root.visible; const h = V3(0, 1, 0).applyQuaternion(q), e = V3(1, 0, 0).applyQuaternion(q);
    const grab = P.clone().addScaledVector(h, -0.035); reach('L', grab, h, e.clone().negate(), 0.034, L.clone().multiplyScalar(0.8).addScaledVector(Y, -0.6), ease(clamp(W.k / 0.4)), { slant: 0.14, shut: over });
    // the string: at rest, or to the corner of the mouth (the head's own joint is at the top of the neck)
    const d = ease(W.draw), n = W.nocked, rest = V3(BRACE * T.k, 0.02, 0).applyQuaternion(q).add(P) , N = rest.clone().lerp(cheek, d); shape(m, V3().copy(N).sub(P).applyQuaternion(q.clone().invert()), T);
    // the right hand: with the bow at first; back over the shoulder; to the string
    const back = sR.clone().addScaledVector(F, -0.09).addScaledVector(R, 0.03).addScaledVector(Y, 0.17), going = clamp(n / 0.42), coming = clamp((n - 0.42) / 0.58), idle = P.clone().lerp(rest, 0.8), ready = rest.clone().addScaledVector(e, 0.1).addScaledVector(R, 0.05); let hp, hh = h.clone(), ff = F.clone().addScaledVector(L, 0.35), hold = 1;
    if (W.act && W.act.id === 'bow') { const g = ease(W.act.t / 0.2); hp = cheek.clone().addScaledVector(F, -0.13 * g).addScaledVector(R, 0.05 * g); hold = 0.45; } else if (over < 1 && n <= 0) { hp = grabR(P, h, over, ready); hold = 1 - 0.4 * over; } else if (n >= 1) hp = N.clone(); else { const g = ease(going), w = ease(coming); hp = ready.clone().lerp(back, g * (1 - w)).lerp(rest, w); hp.addScaledVector(R, Math.sin((g * (1 - w) + w * (1 - w)) * Math.PI) * 0.12).addScaledVector(U, Math.sin(w * Math.PI) * 0.1); hh.lerp(U.clone().addScaledVector(F, -0.8).normalize(), Math.sin(clamp(n / 0.9) * Math.PI) * 0.6).normalize(); hold = 0.8; } void idle;
    const el = R.clone().multiplyScalar(mix(0.7, 0.62, d)).addScaledVector(F, -0.85 * d).addScaledVector(U, mix(-0.75, 0.26, d)); reach('R', hp, hh, ff, 0.006, el, 1, { slant: 0.05, shut: hold, back: 0.052 });
    // the arrow: in the hand from behind the shoulder, laid along the aim as it comes to the string
    const a = W.arrow; if (a) { a.visible = c.root.visible && n > 0.4 && !W.act; if (a.visible) { const w = ease((n - 0.5) / 0.5), way = V3(0, 1, 0).applyQuaternion(a.userData.q0 ||= Q4()), side = P.clone().addScaledVector(h, 0.03).addScaledVector(L, 0.026).sub(N), dir = U.clone().multiplyScalar(-0.95).addScaledVector(F, -0.3).normalize().lerp(side.normalize(), w).addScaledVector(R, Math.sin(w * Math.PI) * 0.8).normalize(); void way; feathers(a, W.own ? 1 - ease((W.draw - 0.35) / 0.5) : 1); a.quaternion.setFromUnitVectors(Y, dir); a.position.copy(hp).addScaledVector(dir, 0.5 * TOOLS.arrow.k * 0.98); } }
  }
  // (seen through your own eyes the feathers of a drawn arrow would stand before the eye, as broad as the bow; there they lie under it. So they fold down along the shaft as the string comes back. k: 1 as they are, 0 folded)
  function feathers(a, k) {
    const u = a.userData; if (u.fold === undefined) { if (k === 1) return; a.geometry = a.geometry.clone(); u.whole = a.geometry.attributes.position.array.slice(); u.fold = 1; const mid = (lo, hi) => { let n = 0, x = 0, z = 0; for (let i = 0; i < u.whole.length; i += 3) if (u.whole[i + 1] > lo && u.whole[i + 1] < hi) { n++; x += u.whole[i]; z += u.whole[i + 2]; } return n ? [x / n, z / n] : [0, 0]; }; u.line = [mid(-0.17, -0.09), mid(-1, -0.385)]; } if (Math.abs(u.fold - k) < 0.02 && (k > 0 && k < 1 || u.fold === k)) return; u.fold = k; const p = a.geometry.attributes.position, A = u.whole;
    /* (his arrow is a stick with a bend in it: its middle from before the feathers to its end; what is further from that than the wood is thick goes inside the wood; and the wood itself, a hand from the eye, is drawn thinner, or it looks like a beam) */ const [c, e] = u.line; for (let i = 0; i < A.length; i += 3) { if (A[i + 1] > -0.05) continue; const f = clamp((-0.15 - A[i + 1]) / 0.25), x = mix(c[0], e[0], f), z = mix(c[1], e[1], f), r = Math.hypot(A[i] - x, A[i + 2] - z), s = mix(r > 0.0155 && A[i + 1] < -0.17 ? 0.005 / r : 0.4, 1, k); p.array[i] = x + (A[i] - x) * s; p.array[i + 2] = z + (A[i + 2] - z) * s; } p.needsUpdate = true;
  }
  const grabR = (P, h, over, ready) => P.clone().addScaledVector(h, 0.05).lerp(ready, over);
  // the bow's own shape: its limbs drawn in, its string over the fingers. nock: in its own frame, metres
  function shape(m, nock, T) {
    const g = m.geometry, S = m.userData.bow ||= bend(m, T); if (!S) return; const pull = Math.max(0, nock.x - BRACE * T.k), key = Math.round(nock.x * 2000) + ',' + Math.round(nock.y * 2000) + ',' + Math.round(nock.z * 2000); if (key === S.key) return; S.key = key; const P = S.g.attributes.position, tip = (y) => { const a = Math.abs(y) / (TIP * T.k), w = Math.pow(clamp((a - 0.18) / 0.82, 0, 1.2), 1.7); return [pull * 0.3 * w, -Math.sign(y) * pull * 0.11 * w]; }; void g;
    for (let i = 0; i < S.at.length; i += 3) { const [dx, dy] = tip(S.at[i + 1]); P.array[i] = S.at[i] + dx; P.array[i + 1] = S.at[i + 1] + dy; } P.needsUpdate = true;
    for (const [s, q] of [[1, S.string[0]], [-1, S.string[1]]]) { const y = s * TIP * T.k, [dx, dy] = tip(y), a = V3(BRACE * T.k + dx, y + dy, 0), d = nock.clone().sub(a); q.position.copy(a).addScaledVector(d, 0.5); q.quaternion.setFromUnitVectors(Y, d.clone().normalize()); q.scale.set(1, d.length(), 1); }
  }
  // (his bow without the string it was made with, and a string of ours: two straight threads of the same cloth-brown picture)
  function bend(m, T) {
    const src = m.geometry, P = src.attributes.position; if (P.count < 100) return null; const g = src.clone(), I = src.index.array, x0 = BRACE * T.k; const thin = (i) => Math.abs(P.getZ(i)) < 0.0056 && Math.abs(P.getX(i) - 0.2535) < 0.0135 && Math.abs(P.getY(i)) < 0.51, keepT = []; void x0; for (let t = 0; t < I.length; t += 3) if (!(thin(I[t]) && thin(I[t + 1]) && thin(I[t + 2]) && Math.max(P.getY(I[t]), P.getY(I[t + 1]), P.getY(I[t + 2])) - Math.min(P.getY(I[t]), P.getY(I[t + 1]), P.getY(I[t + 2])) > 0.5)) keepT.push(I[t], I[t + 1], I[t + 2]);
    g.setIndex(keepT); m.geometry = g; const rod = new THREE.CylinderGeometry(0.0022, 0.0022, 1, 5), n = rod.attributes.position.count, one = [0, 0]; for (let i = 0; i < src.attributes.uv.count; i++) if (thin(i)) { one[0] = src.attributes.uv.getX(i); one[1] = src.attributes.uv.getY(i); break; } rod.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => one[i % 2]), 2)); if (src.attributes.aCell) rod.setAttribute('aCell', new THREE.BufferAttribute(new Float32Array(n).fill(src.attributes.aCell.getX(0)), 1));
    const string = [0, 1].map(() => { const q = new THREE.Mesh(rod, m.material); q.frustumCulled = false; m.add(q); return q; }); return { g, at: Float32Array.from(P.array), string, key: '' };
  }
  // (down at the side again: its string straight)
  function rest() { if (W.arrow) W.arrow.visible = false; const m = grip.meshes.bow; if (m && m.visible && grip.id === 'bow') shape(m, V3(BRACE * TOOLS.bow.k, 0, 0), TOOLS.bow); if (was) was = null; W.last = {}; }

  // where what flies leaves from, and its way
  W.muzzle = (v = V3()) => { const { F, L } = ways(); if (W.cur === 'rifle') return v.set(-0.05 * TOOLS.rifle.k, 0.5 * TOOLS.rifle.k, 0).applyQuaternion(grip.toolQ).add(grip.tool); if (W.cur === 'gauss') return v.set(0.49 * TOOLS.gauss.k, 0.03, 0).applyQuaternion(grip.toolQ).add(grip.tool); if (W.cur === 'bow') return v.copy(grip.tool).addScaledVector(L, 0.024).addScaledVector(F, 0.1); return v.copy(grip.tool).addScaledVector(F, 0.5); };
  W.along = (v = V3()) => v.copy(ways().F); W.aim = A; W.grip = grip; W.dispose = () => {}; W.bones = B; W.stab = stab; void dt0;
  return W;
}
