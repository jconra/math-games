// A TOOL IN A CLOSED HAND, AND THE TWO-HANDED SWING, on a crew kit person (either skeleton): the hands' own joints closed
// round the handle, the arms bent so the hands are where the handle is, the back, the hips and the planted legs under them.
// The sums are swing.js; the arms' and legs' bending is the crew kit's own (pi-nebula/src/onbed.js twoBone).
//   const G = new Grip(c, { ground, tools })   c: a crew kit person, made just now (not yet moved: the hand is measured as built)
//                                    ground(x, z): the land's height; tools: a group in the scene, for the tool's mesh
//   G.hold(id | null, mesh)          the tool wanted in the right hand: the hand closes on it as it grows out of the fist, and
//                                    opens again as it goes
//   G.chop(tree, n)                  fell a tree: { x, z, y, radius (m) } in n blows, from where they stand (standFor)
//   G.stop()                         let go: a blow on its way lands, one still being drawn is eased back; G.busy till done
//   before(dt), after(dt)            either side of the person's own update, each frame -> before gives how many blows landed
//   G.edge(v), G.gap()               where the edge is; how far each palm is from the handle's middle line (m; for the tests)
// WHO LEADS: carried, the arm leads (the clip's own swing, a little stiller with a weight in the hand) and the tool goes with
// the fist. In a swing the axe leads and the hands follow it. `w` eases from one to the other; the right hand never leaves
// the handle on the way.
import * as THREE from 'three';
import { twoBone } from '../../pi-nebula/src/onbed.js';
import { TOOLS, CUT, wayOf, plan, poseAt, progress, standFor, handleAt, wrapFinger, ease } from './swing.js?v=3';

const LOW = 0.57;                                  // (metres over the ground: the arms reach a notch this high with the hips where swing.js has them)
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), arr = (v) => [v.x, v.y, v.z], damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);
const X = new THREE.Vector3(1, 0, 0), Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1), SIDES = [['L', 1], ['R', -1]], FINGER = ['Index', 'Middle', 'Ring', 'Pinky'];
// THE HAND (metres): the flesh between the knuckles' line and the handle, a finger's own flesh, a thumb's; how far the
// handle's middle lies back from the knuckles toward the wrist; the slant it lies across the palm at, carried (radians)
export const HAND = { palm: 0.012, finger: 0.0085, thumb: 0.0095, back: 0.012, slant: 0.32, tip: 0.02 };
// CARRIED (degrees from straight down: [out, ahead] for the upper arm and the forearm), and how much of the clip's own arm
// swing is stilled by it: standing, walking, running (the way out from the body is held whatever the clip does, so the
// tool passes the thigh; wider: a women's outfit's hips)
export const CARRY = { axe: { upper: [13, 1], lower: [13, 9] }, ironaxe: { upper: [13, 1], lower: [13, 9] }, spear: { upper: [13, -6], lower: [14, 38] },
  // (a pick as an axe is; a bow by its grip, its string down; a rifle level at its balance; the gauss gun by its own grip, its muzzle low before the feet)
  net: { upper: [16, -2], lower: [16, 6] }, machete: { upper: [14, -4], lower: [15, 22] }, pick: { upper: [14, 0], lower: [14, 8] }, ironpick: { upper: [14, 0], lower: [14, 8] }, bow: { upper: [14, -3], lower: [15, 16] }, rifle: { upper: [13, -5], lower: [14, 30] }, gauss: { upper: [13, -12], lower: [12, 48] }, wider: { m: 0, f: 4 }, still: { stand: 1, walk: 0.5, run: 0.72 } };
const _q = Q4(), _pq = Q4(), _a = V3(), _b = V3(), _c = V3(), _m = new THREE.Matrix4(), _n = new THREE.Matrix4();
// a bone turned about its own joint so that `from` lies along `to` (the world's ways)
function aim(bone, from, to) { _q.setFromUnitVectors(_a.copy(from).normalize(), _b.copy(to).normalize()); spin(bone, _q); }
function spin(bone, q) { bone.parent.getWorldQuaternion(_pq); bone.quaternion.premultiply(_pq).premultiply(q).premultiply(_pq.invert()); bone.updateWorldMatrix(false, true); }
function about(bone, axis, angle) { if (Math.abs(angle) > 1e-6) spin(bone, _q.setFromAxisAngle(axis, angle)); }
function face(bone, q) { bone.parent.getWorldQuaternion(_pq); bone.quaternion.copy(_pq.invert().multiply(q)); bone.updateWorldMatrix(false, true); }
const basis = (x, y, z, q = Q4()) => q.setFromRotationMatrix(_m.makeBasis(x, y, z));
const signed = (a, b, n) => Math.atan2(_c.crossVectors(a, b).dot(n), a.dot(b));

export class Grip {
  constructor(c, { ground = () => 0, tools }) {
    this.c = c; this.B = c.bones; this.ground = ground; this.tools = tools; this.id = null; this.want = null; this.g = 0; this.job = null; this.w = 0; this.left = 0; this.still = 1; this.meshes = {}; this.tool = V3(); this.toolQ = Q4(); this.kept = []; this.head = [0, 0]; this.gaps = [0, 0]; this.short = 0; this.over = { L: 0, R: 0 };
    c.root.updateMatrixWorld(true); const at = (n) => this.B[n].getWorldPosition(V3()), B = this.B; this.hand = {}; this.arm = {};
    // (the hand as it is built: its knuckles, each finger's bones, the ways across and out of the palm, in the wrist's own turn)
    for (const [s] of SIDES) {
      const wq = B['Wrist' + s].getWorldQuaternion(Q4()), inv = wq.clone().invert(), w0 = at('Wrist' + s), loc = (n) => at(n).sub(w0).applyQuaternion(inv), rel = (n) => inv.clone().multiply(B[n].getWorldQuaternion(Q4()));
      const kn = FINGER.map((f) => loc(f + '2' + s)), mid = kn.reduce((q, v) => q.add(v), V3()).multiplyScalar(0.25), y = loc('Middle4' + s).sub(loc('Middle2' + s)).normalize(), a = kn[0].clone().sub(kn[3]); a.addScaledVector(y, -a.dot(y)).normalize(); const p = V3().crossVectors(a, y); if (p.dot(loc('Thumb3' + s).sub(mid)) < 0) p.negate();
      const fingers = FINGER.map((f, i) => { const j = [2, 3, 4].map((k) => loc(f + k + s)), d = V3().subVectors(kn[i], mid); return { bones: [1, 2, 3, 4].map((k) => B[f + k + s]), rest: [1, 2, 3, 4].map((k) => rel(f + k + s)), L: [j[0].distanceTo(j[1]), j[1].distanceTo(j[2]), HAND.tip], y: d.dot(y), a: d.dot(a), d: d.dot(p) }; });
      const tj = [1, 2, 3].map((k) => loc('Thumb' + k + s)), td = tj[0].clone().sub(mid), thumb = { bones: [1, 2, 3].map((k) => B['Thumb' + k + s]), rest: [1, 2, 3].map((k) => rel('Thumb' + k + s)), dir: [tj[1].clone().sub(tj[0]).normalize(), tj[2].clone().sub(tj[1]).normalize(), tj[2].clone().sub(tj[1]).normalize()], L: [tj[0].distanceTo(tj[1]), tj[1].distanceTo(tj[2]), 0.024], y: td.dot(y), a: td.dot(a), d: td.dot(p) };
      this.hand[s] = { mid, y, a, p, bend: V3().crossVectors(y, p), fingers, thumb, turn: { la: B['LowerArm' + s].quaternion.clone(), wr: B['Wrist' + s].quaternion.clone() } };
      this.arm[s] = { u: at('UpperArm' + s).distanceTo(at('LowerArm' + s)), f: at('LowerArm' + s).distanceTo(w0) };
    }
    const hl = at('UpperLegL'), hr = at('UpperLegR'); this.leg = { a: hl.distanceTo(at('LowerLegL')), b: c.moveBody?.b ?? at('LowerLegL').distanceTo(at('FootL')) }; this.hips = (hl.y + hr.y) / 2 - c.root.position.y; this.size = (at('UpperArmL').y - c.root.position.y) / 1.413; this.span = (this.arm.R.u + this.arm.R.f) / 0.543; this.sole = at('FootL').y - c.root.position.y;
    // (the back, the hips and the legs are laid on after the clip and the kit's own small moves, before the feet)
    const own = c.person.update; c.person.update = (dt) => { this.restore(); own(dt); if (this.w > 0) this.body(); };
  }
  keep(b) { this.kept.push([b, b.position.clone(), b.quaternion.clone()]); }
  // (every bone turned here is put back before the next frame's clip, which writes only what it changes)
  restore() { for (let i = this.kept.length; i--;) { const [b, p, q] = this.kept[i]; b.position.copy(p); b.quaternion.copy(q); } this.kept.length = 0; }
  get held() { return this.id; } get busy() { return !!this.job; }
  hold(id, make) { this.want = id; if (id && !this.meshes[id]) { const m = this.meshes[id] = make(id); m.visible = false; this.tools.add(m); } }

  // ── the job: its clock ──
  chop(tree, n, seed = 1, bearing = null) {
    const T = TOOLS[this.want || this.id] || TOOLS.axe, r = this.c.root.position, S = { tool: T, size: this.size, reach: this.span, y: 0 }, [x, z, yaw] = this.spot(bearing ?? Math.atan2(r.x - tree.x, r.z - tree.z), tree);
    S.y = tree.y + CUT - this.ground(x, z);
    const c = Math.cos(yaw), s = Math.sin(yaw), feet = wayOf(T).FEET.map((f) => { const fx = x + (f.at[0] * c + f.at[1] * s) * this.size, fz = z + (-f.at[0] * s + f.at[1] * c) * this.size; return { p: new THREE.Vector3(fx, this.ground(fx, fz) + this.sole, fz), toe: f.toe }; });
    this.job = { tree, plan: plan(n, seed, wayOf(T)), S, t: 0, rate: 1, go: true, n: 0, stand: [x, z, yaw], from: null, feet }; return this.job;
  }
  // (where they come to stand for a tree, on this bearing from it (0 is +z, a quarter turn is +x): [x, z, the way they face],
  // turned so that the trunk is ahead and to their left)
  spot(bearing, tree, tool = this.want || this.id) { const [sx, sz] = standFor(tree.radius, this.span, wayOf(TOOLS[tool])), far = Math.hypot(sx, sz); return [tree.x + Math.sin(bearing) * far, tree.z + Math.cos(bearing) * far, bearing + Math.PI - Math.atan2(sx, sz)]; }
  stop() { if (this.job) this.job.go = false; }
  get into() { const J = this.job; return J && J.go ? progress(J.plan, J.t).into : 0; }
  before(dt) {
    // (the tool wanted, taken in or put away: the hand opens and closes; never while both hands are on it)
    const on = this.want && this.want === this.id; if (!this.job || on || !this.id || !this.job.t) { this.g = clamp(this.g + (on ? dt : -dt) / (this.quick || 0.3)); if (this.g <= 0 && this.id !== this.want) this.id = this.want; }
    const J = this.job; let hit = 0; if (J) {
      const P = J.plan, last = P[P.length - 1], s = P[Math.min(J.n, P.length - 1)], done = J.n >= P.length, falling = J.t >= s.down && J.t < s.bite;
      // (let go: a blow already coming down lands; one being drawn slows and is eased back; the last is pulled free first, and sooner when let go)
      const out = done ? J.t > last.bite + (J.go ? 0.42 : 0.16) : !J.go && !falling && !(J.n && J.t < P[J.n].from + 0.2); J.out = J.out || out; J.rate = damp(J.rate, J.out ? 0 : 1, 14, dt);
      if ((this.g >= 1 && !this.waits?.()) || J.t > 0) J.t += dt * J.rate;          /* (waits(): the left hand has something to put down first) */  J.k = clamp((J.k || 0) + (J.out ? -dt / 0.62 : J.t > 0 ? dt / 0.5 : 0)); this.w = ease(J.k); this.left = J.out ? ease(J.k * 1.5 - 0.5) : ease(J.k * 1.15);
      while (J.n < P.length && J.t >= P[J.n].bite) { J.n++; hit++; } if (J.out && J.k <= 0) { this.job = null; this.w = this.left = 0; }
    }
    this.c.armsOutK = this.w > 0 ? 1 - this.w : 1; return hit;
  }
  pose() { const J = this.job, P = J.plan, last = P[P.length - 1]; if (J.n < P.length || J.t <= last.bite + 0.12) return poseAt(P, J.t, J.S);
    // (after the last blow: pulled free the way every other blow is)
    const more = J.more ||= [...P, { ...last, from: last.bite + 0.13, top: last.bite + 0.13 + 0.7, down: 1e9, bite: 1e9 + 1 }]; return poseAt(more, J.t, J.S); }

  // ── the body under the axe ── (the hips over the feet, the turn and the lean; the feet planted)
  body() {
    const B = this.B, r = this.c.root, k = this.w, J = this.job, a = this.now = this.pose(), D = a.body; r.updateMatrixWorld(true); const rq = r.getWorldQuaternion(Q4()), left = X.clone().applyQuaternion(rq), ahead = Z.clone().applyQuaternion(rq);
    for (const n of ['Body', 'Hips', 'Abdomen', 'Torso', 'Chest', 'Neck', 'Head', 'UpperLegL', 'UpperLegR', 'LowerLegL', 'LowerLegR', 'FootL', 'FootR']) if (B[n]) this.keep(B[n]);
    const foot0 = SIDES.map(([s]) => { const L = B['LowerLeg' + s]; return L.getWorldPosition(V3()).addScaledVector(V3().setFromMatrixColumn(L.matrixWorld, 1).normalize(), this.leg.b); }), footQ = SIDES.map(([s]) => B['Foot' + s].getWorldQuaternion(Q4()));
    // (the hips: moved, and turned about the middle between the two hip joints)
    const mid = B.UpperLegL.getWorldPosition(V3()).add(B.UpperLegR.getWorldPosition(V3())).multiplyScalar(0.5), b = B.Body, p = b.getWorldPosition(V3()).sub(mid).applyAxisAngle(Y, D.hip * k).add(mid), h = this.size; p.addScaledVector(left, D.hips[0] * k * h).addScaledVector(Y, D.hips[1] * k * h).addScaledVector(ahead, D.hips[2] * k * h);
    // (a notch lower than the arms go to, a small tree's or one on lower ground: the knees bend for it as the blow comes down)
    p.y -= clamp(LOW - J.S.y, 0, 0.32) * 1.12 * clamp((D.lean - 0.05) / 0.41) * k;
    about(b, Y, D.hip * k); b.position.copy(b.parent.worldToLocal(p)); b.updateWorldMatrix(false, true);
    // (the lean from the hips, the turn shared up the back)
    const lx = left.clone().applyAxisAngle(Y, D.hip * k), lz = ahead.clone().applyAxisAngle(Y, D.hip * k), lean = D.lean * (1 + 3 * (1 - this.span)), back = (n, part, turn) => { about(B[n], lx, lean * k * part); about(B[n], lz, -D.side * k * part); about(B[n], Y, D.back * k * turn); };
    back('Hips', 0.3, 0.1); back('Abdomen', 0.35, 0.3); back('Torso', 0.2, 0.3); back('Chest', 0.15, 0.3);
    // (the eyes on the notch: the neck and the head turned back to it)
    const hd = B.Head.getWorldPosition(V3()), t = J.tree, to = V3().set(t.x, t.y + CUT, t.z).sub(hd), yaw = Math.atan2(to.dot(left), to.dot(ahead)), turned = (D.hip + D.back) * k, dy = clamp(yaw - turned, -1.15, 1.15) * k, down = Math.atan2(-to.y, Math.hypot(to.x, to.z)), dp = clamp(down * 0.75 - lean, -0.45, 0.5) * k, side = X.clone().applyQuaternion(rq).applyAxisAngle(Y, yaw * k);
    about(B.Neck, Y, dy * 0.4); about(B.Head, Y, dy * 0.6); about(B.Neck, side, dp * 0.4); about(B.Head, side, dp * 0.6);
    // (the feet: a step each to where they are planted, the left first; then nothing moves them until the job is over)
    SIDES.forEach(([s, sg], i) => {
      const u = ease(clamp((J.k - (i ? 0.35 : 0)) / 0.65)), F = J.feet[i], q = foot0[i].lerp(F.p, u); q.y += Math.sin(u * Math.PI) * 0.055; const U = B['UpperLeg' + s], L = B['LowerLeg' + s], hip = U.getWorldPosition(V3()), toe = ahead.clone().applyAxisAngle(Y, F.toe * u), pole = toe.clone().addScaledVector(left, sg * 0.12), ik = twoBone(arr(hip), arr(q), arr(pole), this.leg.a, this.leg.b);
      aim(U, L.getWorldPosition(V3()).sub(hip), V3().fromArray(ik.mid).sub(hip)); const kn = L.getWorldPosition(V3()); aim(L, V3().setFromMatrixColumn(L.matrixWorld, 1), V3().fromArray(ik.end).sub(kn)); face(B['Foot' + s], footQ[i].premultiply(_q.setFromAxisAngle(Y, F.toe * u)));
    });
  }

  // ── the hands ── each frame after the person's own: the tool where it goes, then the arms and the fingers to it
  after(dt, moving = 0) {
    const g = ease(this.g), id = this.id; for (const k in this.meshes) this.meshes[k].visible = k === id && g > 0.02 && this.c.root.visible; if (!id || g <= 0) { this.still = moving > 2.6 ? CARRY.still.run : moving > 0.1 ? CARRY.still.walk : 1; return; }
    const T = TOOLS[id], r = this.c.root, B = this.B, rq = r.getWorldQuaternion(Q4()), left = X.clone().applyQuaternion(rq), ahead = Z.clone().applyQuaternion(rq), W = this.w, H = this.hand.R;
    for (const [s] of SIDES) { if (s === 'L' && !this.left) continue; for (const n of ['UpperArm', 'LowerArm', 'Wrist']) this.keep(B[n + s]); for (const f of this.hand[s].fingers) f.bones.forEach((b) => this.keep(b)); this.hand[s].thumb.bones.forEach((b) => this.keep(b)); }
    // CARRIED: the arm hung a little off the side, stiller than the clip's, the thumb ahead; the handle through the fist
    this.still = damp(this.still, moving > 2.6 ? CARRY.still.run : moving > 0.1 ? CARRY.still.walk : CARRY.still.stand, 7, dt); const C = CARRY[id], k = this.still * g, wide = CARRY.wider[this.c.body] || 0, out = (to, d) => to.addScaledVector(left, -g * (to.dot(left) + Math.sin((d[0] + wide) * Math.PI / 180))).normalize(), dir = ([, fwd]) => V3().addScaledVector(Y, -1).addScaledVector(ahead, Math.tan(fwd * Math.PI / 180)).normalize(), ua = B.UpperArmR, la = B.LowerArmR, wr = B.WristR;
    const d1 = la.getWorldPosition(V3()).sub(ua.getWorldPosition(V3())).normalize(), t1 = d1.clone().lerp(dir(C.upper), k); aim(ua, d1, out(t1, C.upper)); const d2 = wr.getWorldPosition(V3()).sub(la.getWorldPosition(V3())).normalize(); aim(la, d2, out(d2.clone().lerp(dir(C.lower), k), C.lower));
    const fore = wr.getWorldPosition(V3()).sub(la.getWorldPosition(V3())).normalize(), th = ahead.clone().addScaledVector(fore, -ahead.dot(fore)); if (th.lengthSq() < 0.05) th.copy(Y); th.normalize(); const qc = this.handTurn(H, th, fore, 0), q0 = wr.getWorldQuaternion(Q4()); this.wrist('R', q0.slerp(qc, 0.85 * g));
    const qh = wr.getWorldQuaternion(Q4()), wp = wr.getWorldPosition(V3()), rad = T.thick(T.carry) * T.k, slant = HAND.slant, [ha, hf] = this.ways(H, slant), h = ha.clone().applyQuaternion(qh), e = hf.clone().applyQuaternion(qh), P = this.centre(H, rad).applyQuaternion(qh).add(wp); let yr = T.carry; const mq = basis(e, h, V3().crossVectors(e, h));
    if (W > 0) {
      // THE AXE LEADS: from the carry to the swing by W, the right hand's own place on the handle followed all the way
      const a = this.now, sq = basis(V3(...a.e), V3(...a.h), V3().crossVectors(V3(...a.e), V3(...a.h))).premultiply(rq); yr = T.carry + (a.right - T.carry) * W; const lo = handleAt(T, T.low), hi = handleAt(T, yr), rp = r.getWorldPosition(V3()), sp = V3(...a.at).applyQuaternion(rq).add(rp).add(V3(hi[0] - lo[0], hi[1] - lo[1], 0).applyQuaternion(sq)); const far0 = P.distanceTo(ua.getWorldPosition(V3())); mq.slerp(sq, W); P.lerp(sp, W); const round = Math.sin(W * Math.PI) * 0.045; P.addScaledVector(ahead, round).addScaledVector(left, -round * 0.7);
      // (on the way from the one to the other the axe is never taken past the arm's own length; the arm hanging at the carry is its own measure)
      const sh = ua.getWorldPosition(V3()), long = (this.arm.R.u + this.arm.R.f) * 0.985 + 0.045, most = Math.max(long, far0 + (long - far0) * ease(W * 4)), far = P.distanceTo(sh); if (far > most) P.lerp(sh, (1 - most / far) * (1 - W ** 4));
    }
    const on = (y, o = V3()) => { const q = handleAt(T, y); return o.set(q[0], q[1], 0).applyQuaternion(mq).add(this.tool); }; this.toolQ.copy(mq); { const q = handleAt(T, yr); this.tool.copy(P).sub(V3(q[0], q[1], 0).applyQuaternion(mq)); }
    if (W > 0) { this.short = 0; this.reach('R', on(yr), mq, T.thick(yr) * T.k, W, 1, dt); if (this.left > 0) this.reach('L', on(T.low), mq, T.thick(T.low) * T.k, 1, this.left, dt); } else this.close('R', rad, slant, g);
    this.yr = yr; this.gaps = SIDES.map(([s]) => (s === 'L' && this.left < 1 ? null : this.gapOf(s, T)));
    const m = this.meshes[id], sc = Math.max(0.02, ease(this.g * 1.25 - 0.25)), gp = handleAt(T, yr); m.quaternion.copy(mq); m.scale.setScalar(sc); m.position.copy(this.tool).add(V3(gp[0] * (1 - sc), gp[1] * (1 - sc), 0).applyQuaternion(mq)); if (this.g < 0.2) m.visible = false;
  }
  // (the handle's own way through the fist, at a slant across the palm, and the way square to it toward the fingers)
  ways(H, t) { return [H.a.clone().multiplyScalar(Math.cos(t)).addScaledVector(H.y, Math.sin(t)), H.y.clone().multiplyScalar(Math.cos(t)).addScaledVector(H.a, -Math.sin(t))]; }
  centre(H, rad) { return H.mid.clone().addScaledVector(H.y, -HAND.back).addScaledVector(H.p, HAND.palm + rad); }
  // the hand's turn in the world so that the handle's way lies along `h` and the fingers go toward `f`
  handTurn(H, h, f, slant) { const [a, y] = this.ways(H, slant), F = f.clone().addScaledVector(h, -f.dot(h)).normalize(); _m.makeBasis(h, F, V3().crossVectors(h, F)); _n.makeBasis(a, y, V3().crossVectors(a, y)).transpose(); return Q4().setFromRotationMatrix(_m.multiply(_n)); }
  // the wrist put at a turn, the forearm taking most of what is a turn about its own length (a cuff is never wrung)
  wrist(s, q) { const la = this.B['LowerArm' + s], wr = this.B['Wrist' + s], R = this.hand[s].turn, line = wr.getWorldPosition(V3()).sub(la.getWorldPosition(V3())).normalize(), rest = la.getWorldQuaternion(Q4()).multiply(R.wr), d = q.clone().multiply(rest.invert()); let tw = 2 * Math.atan2(d.x * line.x + d.y * line.y + d.z * line.z, d.w); if (tw > Math.PI) tw -= 2 * Math.PI; if (tw < -Math.PI) tw += 2 * Math.PI; about(la, line, tw * 0.72); face(wr, q); }
  // a hand laid on the handle at a point of it: the arm bent to it, the elbow down and out
  reach(s, P, mq, rad, W, share, dt) {
    const B = this.B, H = this.hand[s], A = this.arm[s], sg = s === 'L' ? 1 : -1, r = this.c.root, rq = r.getWorldQuaternion(Q4()), ua = B['UpperArm' + s], la = B['LowerArm' + s], wr = B['Wrist' + s], sh = ua.getWorldPosition(V3()), el0 = la.getWorldPosition(V3()), w0 = wr.getWorldPosition(V3()), q0 = wr.getWorldQuaternion(Q4());
    const h = Y.clone().applyQuaternion(mq), e = X.clone().applyQuaternion(mq), chest = (this.now.body.hip + this.now.body.back), pole = V3(sg * 0.75, -0.75, -0.25).applyAxisAngle(Y, chest).applyQuaternion(rq).normalize(), own = el0.clone().sub(sh).normalize(); pole.lerp(own, 1 - W * share).normalize();
    // (the wrist kept as straight as the handle lets it: the slant across the palm takes part of the angle, then the wrist)
    let slant = HAND.slant, q = null, w = null, f = P.clone().sub(sh).normalize(); const c0 = this.centre(H, rad);
    for (let i = 0; i < 4; i++) {
      const F = f.clone().addScaledVector(h, -f.dot(h)).normalize(), lean = Math.asin(clamp(f.dot(h), -1, 1)), want = clamp(lean * 0.6, -0.1, 0.62); slant = HAND.slant + (want - HAND.slant) * W; const roll = signed(e, F, h); if (s === 'R' && W < 1) F.copy(e).applyAxisAngle(h, roll * W); q = this.handTurn(H, h, F, slant); w = P.clone().sub(c0.clone().applyQuaternion(q));
      const ik = twoBone(arr(sh), arr(w), arr(pole), A.u, A.f), over = sh.distanceTo(w) - (A.u + A.f); if (i === 3 && share > 0.99) { this.short = Math.max(this.short, over); this.over[s] = over; } f.copy(w).sub(V3().fromArray(ik.mid)).normalize();
    }
    // (a hand on its way to the handle, or away: from where the clip has it)
    if (share < 1) { w.lerp(w0, 1 - share); q = q0.clone().slerp(q, share); }
    const ik = twoBone(arr(sh), arr(w), arr(pole), A.u, A.f); aim(ua, el0.sub(sh), V3().fromArray(ik.mid).sub(sh)); const el = la.getWorldPosition(V3()); aim(la, wr.getWorldPosition(V3()).sub(el), V3().fromArray(ik.end).sub(el)); this.wrist(s, q); this.close(s, rad, slant, s === 'L' ? ease(share * 2 - 1) : 1);
  }
  // the fingers and the thumb closed round a handle this thick, lying across the palm at this slant (k of the way)
  close(s, rad, slant, k) {
    const H = this.hand[s], cd = HAND.palm + rad, tan = Math.tan(slant), rel = Q4(), was = Q4(), lay = (F, turns) => { was.identity(); F.bones.forEach((b, i) => { if (turns[i]) rel.copy(turns[i]).multiply(F.rest[i]); else rel.copy(F.rest[i]); if (!b) return; if (i === 0 && F.root) was.copy(F.root); const local = was.clone().invert().multiply(rel); b.quaternion.slerp(local, k); was.copy(rel); }); };
    for (const f of H.fingers) { const y = -HAND.back + f.a * tan - f.y, th = wrapFinger(f.L, [y, cd - f.d], rad + HAND.finger); lay(f, [null, ...th.map((a) => Q4().setFromAxisAngle(H.bend, a))]); }
    // (the thumb the other way round, over the handle's far side)
    const t = H.thumb, R = rad + HAND.thumb; let y = t.y, d = t.d, cy = -HAND.back + t.a * tan, prev = 9; const turns = t.L.map((l, i) => { const dy = cy - y, dd = cd - d, D = Math.hypot(dy, dd); let a = Math.atan2(dd, dy) + Math.asin(clamp(R / D)); a = Math.min(a, prev, 1.75); a = Math.max(a, prev - 1.2); prev = a; y += Math.cos(a) * l; d += Math.sin(a) * l; const to = H.y.clone().multiplyScalar(Math.cos(a)).addScaledVector(H.p, Math.sin(a)).addScaledVector(H.a, i ? 0.02 : 0.12).normalize(); return Q4().setFromUnitVectors(t.dir[i], to); }); lay(t, turns);
  }
  // how far the middle of a fist is from the handle's middle line (m)
  gapOf(s, T) { const wr = this.B['Wrist' + s], y = s === 'L' ? T.low : this.yr, P = this.centre(this.hand[s], T.thick(y) * T.k).applyQuaternion(wr.getWorldQuaternion(Q4())).add(wr.getWorldPosition(V3())).sub(this.tool).applyQuaternion(this.toolQ.clone().invert()), m = handleAt(T, P.y / T.k); return Math.hypot(P.x - m[0], P.z); }
  edge(v = V3()) { const T = TOOLS[this.id] || TOOLS.axe; return v.set(T.edge[0] * T.k, T.edge[1] * T.k, 0).applyQuaternion(this.toolQ).add(this.tool); }
}
