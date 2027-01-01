// HANDS THAT MAKE THINGS: the lab's person (people.js, a crew kit person on either skeleton) down on one knee at the parts laid before them, joining them
// with both hands and standing up with the thing in the right one; bending down to a thing on the ground; and standing with the wrist's light held out
// before them. The back, the hips and the legs are Pi Nebula's own crouch (pi-nebula/src/moves.js M.bed, as it bends down to a pet), the arms and the
// closed fingers grip.js's own reach. Nothing here says what is made or when: make.js does.
//   const K = makeHands(A, { heightAt, heard })      heightAt(x, z): the page's ground; heard(what, at): 'part laid', 'stone set', 'vine wound', 'made', each at its own moment
//   K.before(dt), K.after(dt)          either side of the people's own update, each frame
//   K.stoop(at, touch, up)             go down to a point on the ground with the left hand; touch() as it is there, up() once standing
//   K.kneel({ id, recipe })            down on one knee, the parts from the pack before them (a missing one a faint wire)      K.rise(cancel)
//   K.work(t) -> [i, ...]              the work at t seconds of K.secs: which parts have just gone in                 K.take()  up, with it in the hand
//   K.hold(on), K.air                  the left wrist held out (make.js's way C); K.grasp(q, p, id)  the right hand to a thing in the air and down with it
//   K.joint(v), K.ready, K.busy, K.kind
// THE PLACES are metres in the person's own way of standing (left, up, ahead), for one of the men's height; the woman's are as much smaller as she is.
import * as THREE from 'three';
import { modelOf, solidMaterial, ItemView } from './items.js?v=6';
import { TOOLS, handleAt } from './swing.js?v=3';
import { Assembly, pieceGeo } from './things.js?v=15';
import { toolMesh } from './figure.js?v=8';
import { units, there } from './recipes.js?v=7';
import { setHold } from '../../pi-nebula/src/moves.js';
import { planPose, REACH } from '../../pi-nebula/src/pets/petpose.js';

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q4 = () => new THREE.Quaternion(), clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = (k) => k * k * (3 - 2 * k), mix = (a, b, k) => a + (b - a) * k, Y = V3(0, 1, 0), TAU = Math.PI * 2;
const seg = (t, a, b) => ease(clamp((t - a) / Math.max(1e-4, b - a)));
const basis = (e, h) => { const y = h.clone().normalize(), x = e.clone().addScaledVector(y, -e.dot(y)).normalize(); return Q4().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V3().crossVectors(x, y))); };
// (right down to the ground: deeper than to a pet)
REACH.ground ||= { lean: [0, 1.22], drop: [0, 0.62], dropCost: 0.75, roll: [0, 0.12], rollCost: 3 };
// KNEELING: the hips and the lean at the work and right down at the ground, where each foot goes (left ahead, right behind on its toes)
export const KNEEL = { down: 0.8, up: 0.75, hips: [[0, 0.5, 0.02], [0, 0.31, -0.01]], lean: [0.34, 1.18], curl: [0.2, 0.42], feet: [[0.155, 0, 0.3], [-0.11, 0.075, -0.4]], toes: 0.95 };
// where each part lies before them, by what it is; and the work: the head's joint, the way the handle goes and the way the blade faces, at the work,
// on the ground, held up to be taken, and held out of the way beside the left knee (`by`) while the body bends down for the vines
export const LIES = { stone: [[-0.27, 0.065, 0.36], [-0.05, 0.065, 0.42]], stick: [[-0.02, 0.035, 0.49], [-0.02, 0.035, 0.57]], vine: [[-0.44, 0.05, 0.26], [-0.52, 0.05, -0.04], [-0.54, 0.05, 0.5]], handaxe: [[-0.27, 0.05, 0.36]] };
export const AT = { joint: [-0.17, 0.73, 0.46], h: [-0.8, 0.3, 0.45], e: [0.1, 0.55, 0.8], up: { joint: [-0.1, 0.84, 0.42], h: [-0.12, 0.96, 0.16], e: [0.1, -0.15, 1] }, by: { joint: [0.42, 0.5, 0.85], h: [0.1, 0.25, 1], e: [0.77, 0.55, 0.24] }, low: { h: [-1, 0.02, 0.06], e: [0, 0.15, 1] } };
// HOW EACH THING IS PUT TOGETHER, told by the thing itself (heights are on its handle, in its own units: swing.js TOOLS). low: where the left hand has it; joint: the height that is at the work; seat: the height the stone goes on
// at, off: how far out, and up, it comes from; wind: for each vine, [the height it is wound at, how wide the hand goes round it]; slide: [from which vine on, the height that is at the work by then, how far the left hand goes
// along it]; turn: the thing is turned end for end for that; up: the height that is at the work as it is held up. A second stone goes on across from the first, fetched as the vines are. (lies: its own places on the ground)
// coil: no handle and no stone: a ring of turns in the left hand, [how far its middle is from the hand, metres], the right hand laying them on
export const HOW = {
  axe: { low: -0.24, joint: 0.33, seat: 0.33, off: [0.1, 0.03], wind: [[0.33, 0.155], [0.2, 0.115]], up: 0.33 },
  spear: { low: 0.02, joint: 0.48, seat: 0.5, off: [0.02, 0.1], wind: [[0.48, 0.11], [0, 0.11], [-0.11, 0.11]], slide: [1, 0.1, 0.24], up: -0.06 },
  pick: { low: -0.24, joint: 0.35, seat: 0.35, off: [0.14, 0.02], wind: [[0.35, 0.16], [-0.33, 0.115]], slide: [1, -0.33, 0.36], turn: { h: [0.8, 0.3, 0.45], e: [-0.35, 0.93, 0] }, up: 0.2 },
  // (a torch: no stone. The right hand takes both vines up as the left takes the stick, and the left keeps what is made: `left`)
  torch: { low: -0.24, joint: 0.4, seat: 0.4, off: [0, 0], wind: [[0.41, 0.115], [0.34, 0.11]], up: 0.18, left: true },
  // (a net: the same work as a rope, with four ropes: two up in each hand, laid round into a ring and knotted into one another as they go)
  net: { low: 0, joint: 0, coil: 0.15, lies: { rope: [[0.17, 0.05, 0.42], [-0.18, 0.05, 0.42], [0.08, 0.05, 0.62], [-0.4, 0.05, 0.54]] }, at: { joint: [0.02, 0.8, 0.44], h: [0.05, 0.95, 0.3], e: [-0.8, -0.05, 0.6] }, up: 0 },
  rope: { low: 0, joint: 0, coil: 0.15, lies: { vine: [[0.15, 0.05, 0.42], [-0.16, 0.05, 0.42], [0.06, 0.05, 0.56], [-0.34, 0.05, 0.5]] }, at: { joint: [0.02, 0.8, 0.44], h: [0.05, 0.95, 0.3], e: [-0.8, -0.05, 0.6] }, up: 0 },
};
export const howOf = (id) => HOW[id] || HOW.axe;
const CUT = { value: 1 };

// a lit thing cut off by a plane, its edge glowing: how one shape gives way to another, and how a winding grows
let base = null; function cutMaterial() {
  base ||= solidMaterial(); const m = new THREE.MeshStandardMaterial({ roughness: 0.86, metalness: 0 }), U = { uCut: { value: new THREE.Vector4(0, 1, 0, 9) }, uRound: { value: new THREE.Vector3(0, 0, 9) } }; m.userData.cut = U.uCut; m.userData.round = U.uRound;
  m.onBeforeCompile = (sh) => { base.onBeforeCompile(sh); sh.uniforms.uCut = U.uCut; sh.uniforms.uRound = U.uRound; sh.uniforms.uEdge = CUT; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;'); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc; uniform vec4 uCut; uniform vec3 uRound; uniform float uEdge;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  float over = dot( vLoc, uCut.xyz ) - uCut.w; if ( uRound.z < 8.0 ) over = ( fract( atan( vLoc.y, uRound.x - vLoc.x ) / 6.2832 + 1.0 ) - uRound.z ) * 0.94;\n  if ( over > 0.0 ) discard; totalEmissiveRadiance += vec3( 0.35, 0.8, 1.0 ) * exp( over * 90.0 ) * uEdge;'); };
  m.customProgramCacheKey = () => 'making cut 2'; return m;
}
class Real {                                              // a mesh shown up to a share of its length along one of its own ways
  constructor(geo, way = [0, 1, 0]) { this.mesh = new THREE.Mesh(geo, cutMaterial()); this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false; this.way = V3(...way).normalize(); const p = geo.attributes.position; let a = 1e9, b = -1e9; for (let i = 0; i < p.count; i++) { const d = p.getX(i) * this.way.x + p.getY(i) * this.way.y + p.getZ(i) * this.way.z; a = Math.min(a, d); b = Math.max(b, d); } this.from = a; this.to = b; this.show(0); }
  // k: how much of it, from its low end; back: the rest of it instead
  show(k, back = false) { const c = this.mesh.material.userData.cut.value, d = this.from + (this.to - this.from) * k; this.mesh.visible = back ? k < 0.999 : k > 0.001; if (back) c.set(-this.way.x, -this.way.y, -this.way.z, k <= 0 ? 9 : -d); else c.set(this.way.x, this.way.y, this.way.z, k >= 1 ? 9 : d); }
  // (a turn of rope, laid round a middle so far along x, from the side toward 0)
  round(k, middle) { this.mesh.visible = k > 0.001; this.mesh.material.userData.round.value.set(middle, 0, k >= 1 ? 9 : k); this.mesh.material.userData.cut.value.set(0, 1, 0, 9); }
  dispose() { this.mesh.removeFromParent(); this.mesh.material.dispose(); }
}

export function makeHands(A, { heightAt, heard = () => {} }) {
  const you = A.people.you, G = you.grip, M = you.moves, c = you.c, B = c.bones, group = new THREE.Group(); group.name = 'made by hand'; A.scene.add(group);
  let P = null, W = null, given = null, lets = false, air = 0, airWant = 0; const S = G.size, hand = { L: { share: 0, p: V3(), q: Q4(), rad: 0.025, fist: 1 }, R: { share: 0, p: V3(), q: Q4(), rad: 0.025, fist: 1 } }, fist = { L: null, R: null }, close0 = G.close.bind(G); G.close = (s, rad, slant, k) => close0(s, rad, slant, fist[s] ?? k);
  // ── places ── (a point, or a way, in the person's own frame -> the world's)
  const frame = { x: 0, y: 0, z: 0, yaw: 0 }, way = ([l, u, a]) => V3(Math.cos(frame.yaw) * l + Math.sin(frame.yaw) * a, u, -Math.sin(frame.yaw) * l + Math.cos(frame.yaw) * a), at = (p, floor = false) => { const v = way(p).multiplyScalar(S); v.x += frame.x; v.z += frame.z; v.y = p[1] * S + (floor ? heightAt(v.x, v.z) : frame.y); return v; }, set = () => { frame.x = you.x; frame.z = you.z; frame.y = heightAt(you.x, you.z); frame.yaw = you.yaw; };
  const ankles = () => ['L', 'R'].map((s) => { const L = B['LowerLeg' + s]; L.updateWorldMatrix(true, false); return L.getWorldPosition(V3()).addScaledVector(V3().setFromMatrixColumn(L.matrixWorld, 1).normalize(), M.body.b); });

  // ── the body ──
  function posture(kind) { set(); c.root.updateMatrixWorld(true); P = { kind, k: 0, want: 1, r: 0, rWant: 0, feet0: ankles(), t: 0, lift: 0 }; for (const q of P.feet0) q.up = clamp(q.y - heightAt(q.x, q.z), 0.04 * S, 0.17 * S); }
  // (on ground that is not level each foot goes to the ground under it, and the hips go with the two of them)
  const lies = () => { let m = 0; for (const q of KNEEL.feet) { const v = at([q[0], 0, q[2]]); m += (heightAt(v.x, v.z) - frame.y) / 2; } return clamp(m, -0.14, 0.14); };
  function pose(dt) {
    const down = P.kind === 'kneel' ? KNEEL.down : 0.55, up = P.kind === 'kneel' ? KNEEL.up : 0.5; P.t += dt; P.k = clamp(P.k + (P.want ? dt / down : -dt / up)); if (!P.k && !P.want) { M.bed = null; M.look = null; const f = P.up; P = null; f?.(); return; }
    if (W && W.mode !== 'work' && W.mode !== 'made') P.r *= Math.exp(-dt * 7); const e = ease(P.k), D = M.bed && M.bed.crouch ? M.bed : (M.bed = { crouch: true, hips: V3(), feet: [V3(), V3()], pole: V3(), ahead: V3(), out: [0.1, 0.1] }), f = way([0, 0, 1]); D.k = e; D.footK = 1; D.legs = Math.min(1, e * 4); D.pole.copy(f); D.ahead.copy(f); D.roll = 0;
    if (P.kind === 'kneel') {
      const K = KNEEL, r = P.r, h = K.hips[0].map((v, i) => mix(v, K.hips[1][i], r)); D.hips.copy(at(h)); D.hips.y += (P.lies ??= lies()); D.lean = mix(K.lean[0], K.lean[1], r); D.curl = mix(K.curl[0], K.curl[1], r) * e; D.out = [0.22, 0.02];
      // (one foot and then the other: the left forward, the right back)
      K.feet.forEach((q, i) => { const u = i ? seg(P.k, 0.05, 0.62) : seg(P.k, 0.3, 0.85), to = at([q[0], 0, q[2]], true); to.y += P.feet0[i].up + q[1] * S; D.feet[i].copy(P.feet0[i]).lerp(to, u); D.feet[i].y += Math.sin(u * Math.PI) * 0.05; });
    } else {
      // (both feet where they stand, bent no more than the hand needs)
      const T = { x: P.to[0], y: P.to[1], z: P.to[2] }; P.plan ||= planPose({ hs: M.body.hs, sh: B.UpperArmL.getWorldPosition(V3()).y - frame.y - M.body.hs, sx: 0.17 * S, head: 0.25, a: M.body.a, b: M.body.b, u: M.body.u, f: M.body.f, ft: 0.04 * S }, T, 'ground'); const L = P.plan;
      D.hips.copy(at([0, 0, 0])).addScaledVector(f, -L.back); D.hips.y = frame.y + M.body.hs - L.drop; D.lean = L.lean * 0.86; D.curl = L.lean * 0.22 * e; D.roll = -L.roll; D.out = [0.12, 0.3]; P.feet0.forEach((q, i) => D.feet[i].copy(q));
    }
    P.lift = 1 - e;
  }
  const spin = (b, axis, a) => { const pq = b.parent.getWorldQuaternion(Q4()), q = Q4().setFromAxisAngle(axis, a); b.quaternion.premultiply(pq).premultiply(q).premultiply(pq.invert()); b.updateWorldMatrix(false, true); };

  // ── the parts, as real things ──
  const mesh = (geo, size = 1) => { const m = new THREE.Mesh(geo, solidMaterial()); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.scale.setScalar(size); group.add(m); return m; };
  function parts(id, recipe) {
    const U = units(recipe), T = TOOLS[id], seen = {}, have = there(A.inv, recipe), O = howOf(id); return U.map((u, i) => {
      const n = seen[u] = (seen[u] ?? -1) + 1, L0 = O.lies?.[u] || LIES[u], lies = L0[n % L0.length].slice(), p = { i, id: u, n, have: have[i], k: 0, gone: false, home: at(lies, true), q: basis(way([0.2, 0.1, 1]), way([0.1 + n * 0.3, 1, 0.1 * n])) };
      if (u === 'stick') { p.real = new Real(pieceGeo(id, i), [0, 1, 0]); p.real.show(1); p.q = basis(way(AT.low.e), way(AT.low.h)); group.add(p.real.mesh); p.k0 = T.k; }
      else { p.raw = new Real(modelOf(u), u === 'vine' ? [1, 0, 0] : [0.3, 1, 0.2]); p.raw.show(1); p.size = u === 'vine' ? 0.32 : u === 'handaxe' ? 0.19 : 0.2; group.add(p.raw.mesh); p.real = new Real(pieceGeo(id, i), u === 'vine' ? (!n && O.wind && O.wind[0][1] > 0.12 ? [1, 0.4, 0] : [0, 1, 0]) : id === 'handaxe' ? [0, 1, 0] : [n ? -1 : 1, 0.2, 0]); group.add(p.real.mesh); }
      // (its light: how it comes out of the pack, and what stands there when it is missing)
      p.wire = new ItemView(u, { order: 32 }); p.wire.size = u === 'stick' ? 0.8 : p.size; group.add(p.wire.group); return p; });
  }
  // where a part lies, or is held: its mesh put there (a stick is in the tool's own frame: its place is that of the hand on it)
  const put = (p, pos, q, k = 1) => { if (p.id === 'stick') { const T = W.T, y = W.low, m = p.real.mesh; m.quaternion.copy(q); m.scale.setScalar(k); m.position.copy(pos).sub(V3(0, y * T.k * k, 0).applyQuaternion(q)); } else { p.raw.mesh.position.copy(pos); p.raw.mesh.quaternion.copy(q); p.raw.mesh.scale.setScalar(p.size * k); } };
  function begin(id, recipe) {
    const T = TOOLS[id], U = units(recipe), stick = U.indexOf('stick') >= 0, how = howOf(id); W = { id, T, recipe, U, stick, how, coil: how.coil, low: how.low, parts: null, asm: new Assembly(id, { order: 30, n: U.length }), t: 0, went: new Set(), out: 0, alpha: 0, mode: 'lay', head: { p: V3(), q: Q4() } }; W.parts = parts(id, recipe); W.asm.size = T.k; W.asm.have = W.parts.map((p) => p.have); group.add(W.asm.group); W.line = line(W); W.secs = W.line.end; toolAt(0); W.strand = mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 1, 6)); W.strand.material = GREEN; W.strand.visible = false;
  }
  const GREEN = new THREE.MeshStandardMaterial({ color: 0x6d7a35, roughness: 0.9 });
  // THE WORK, second by second: when each hand goes down, comes up, joins, winds; what goes in when
  function line(w) {
    const L = { in: [] }, stones = w.parts.filter((p) => p.id === 'stone' || p.id === 'handaxe'), vines = w.parts.filter((p) => p.id === 'vine' || p.id === 'rope'); L.grab = 0.62; L.shut = 0.74; L.up = 1.34; L.dips = [];
    if (w.coil) { let t = L.up + 0.1; L.wind = vines.map((p) => { const q = { p, a: t, b: t + 0.92 }; t += 0.92; L.in.push([t - 0.1, p.i]); return q; }); L.turn = t + 0.1; L.end = t + 0.7; return L; }
    if (!w.stick) { L.hits = [1.62, 1.98, 2.34, 2.7, 3.06]; L.in.push([L.hits[1], 0], [L.hits[4], 1]); L.shape = [L.hits[0], L.hits[4]]; L.turn = 3.3; L.end = 3.85; return L; }
    for (const p of w.parts) if (p.id === 'stick') L.in.push([L.up, p.i]);
    if (!stones.length) { let t = L.up + 0.12; L.join = L.up; L.knock = []; L.shape = [L.up, L.up + 1]; L.down2 = 0; L.at2 = L.grab; L.shut2 = L.shut; L.up2 = L.up; L.wind = vines.map((p) => { const q = { p, a: t, b: t + 1.16 }; t += 1.16; L.in.push([t - 0.12, p.i]); return q; }); L.turn = t + 0.16; L.end = L.turn + 0.55; return L; }
    L.join = 1.66; L.in.push([L.join, stones[0].i]); L.knock = [1.86, 2.1]; L.shape = [1.66, 2.16]; let t = 2.24;
    // (the other stone: down for it, up, set across from the first and knocked home)
    if (stones[1]) { const d = L.two = { down: t, at: t + 0.52, shut: t + 0.62, up: t + 1.16, join: t + 1.46, knock: [t + 1.64, t + 1.88] }; d.shape = [d.join, d.join + 0.5]; L.dips.push(d); L.in.push([d.join, stones[1].i]); L.knock.push(...d.knock); t = d.join + 0.6; }
    if (vines.length) { L.down2 = t; L.at2 = t + 0.52; L.shut2 = t + 0.62; L.up2 = t + 1.12; L.dips.push({ down: L.down2, at: L.at2, shut: L.shut2, up: L.up2 }); t = L.up2; const each = vines.length > 2 ? 0.92 : 1.16; L.wind = vines.map((p, i) => { if (i && w.how.turn && i === w.how.slide[0]) t += 0.55; const q = { p, a: t, b: t + each }; t += each; L.in.push([t - 0.12, p.i]); return q; }); t += 0.16; }
    L.turn = t; L.end = t + 0.55; L.in.sort((a, b) => a[0] - b[0]); return L;
  }
  const aside = (t) => W.line.dips.reduce((k, d) => Math.max(k, seg(t, d.down - 0.06, d.down + 0.34) * (1 - seg(t, d.shut + 0.14, d.up + 0.1))), 0);
  const slid = (t) => { const O = W.how, w2 = O.slide && W.line.wind?.[O.slide[0]]; return !w2 ? 0 : O.turn ? seg(t, w2.a - 0.6, w2.a - 0.02) : seg(t, w2.a - 0.12, w2.a + 0.3); };
  // where the thing being made is: on the ground, at the work, held up to be taken (its frame's origin and turn)
  function toolAt(t) {
    const L = W.line, T = W.T, O = W.how, W0 = O.at || AT, up = W.stick ? seg(t, L.shut, L.up) : 1, turn = O.coil ? 0 : seg(t, L.turn, L.turn + 0.45), by = aside(t), h = [W0.h, AT.up.h], e = [W0.e, AT.up.e], s1 = slid(t), q = basis(way(e[0]), way(h[0])); if (O.turn) q.slerp(basis(way(O.turn.e), way(O.turn.h)), s1); q.slerp(basis(way(e[1]), way(h[1])), turn); const J = at(W0.joint).lerp(at(AT.up.joint), turn).add(way([0, -0.17, 0.05]).multiplyScalar(P ? P.r * up : 0)), y = O.coil ? 0 : W.stick ? mix(O.slide ? mix(O.joint, O.slide[1], s1) : O.joint, O.up, turn) : -0.05;   // (a spear is long: it goes up through the hands, first to where its two sticks are tied together, then to the place it is carried by)
    if (by > 0) { J.lerp(at(AT.by.joint), by); q.slerp(basis(way(AT.by.e), way(AT.by.h)), by); } J.y += W.rise || 0;
    const p = J.clone().sub(V3(0, y * T.k, 0).applyQuaternion(q));
    if (W.stick && up < 1) { const s = W.parts.find((o) => o.id === 'stick'), p0 = s.home.clone().sub(V3(0, W.low * T.k, 0).applyQuaternion(s.q)); p.lerp(p0, 1 - up); q.copy(s.q.clone().slerp(q, up)); p.y += Math.sin(up * Math.PI) * 0.03; } W.head.p.copy(p); W.head.q.copy(q); return W.head;
  }
  const onTool = (y, x = null) => { const T = W.T, m = handleAt(T, y); return V3(x ?? m[0], y * T.k, 0).applyQuaternion(W.head.q).add(W.head.p); };

  // ── one moment of the work ──
  function show(t, dt) {
    const L = W.line, w = W, T = w.T, H = hand, tool = toolAt(t), done = t >= L.end; const stones = w.parts.filter((p) => p.id === 'stone' || p.id === 'handaxe'), a = stones[0], b = stones[1], vines = w.parts.filter((p) => p.id === 'vine' || p.id === 'rope');
    const thumbLeft = way([1, 0.05, 0.1]), thumbUp = way([0.3, 0.94, 0.05]), fwd = way([0, -0.3, 1]), Qdown = basis(fwd, thumbLeft), Qup = basis(fwd, thumbUp), axis = V3(0, 1, 0).applyQuaternion(tool.q), blade = V3(1, 0, 0).applyQuaternion(tool.q);
    // (how far down the body goes: both hands to the ground first, the right again for the vines)
    P.rWant = Math.max(seg(t, 0, L.grab * 0.85) * (1 - seg(t, L.shut + 0.14, L.up + 0.12)), ...L.dips.map((d) => seg(t, d.down, d.at - 0.04) * (1 - seg(t, d.shut + 0.12, d.up + 0.12)) * 0.98)); P.r = P.rWant; toolAt(t);
    // the sticks go with the tool's own frame from the moment the left hand lifts them
    for (const p of w.parts) if (p.id === 'stick') { const m = p.real.mesh, side = p.n ? way([0, 0, 0.08 * S]).multiplyScalar(1 - seg(t, L.shut, L.up)) : V3(); m.position.copy(tool.p).add(side); m.quaternion.copy(tool.q); m.scale.setScalar(1); }
    // THE LEFT HAND: on the stick (or round the stone that is being struck)
    const Lh = H.L; Lh.share = seg(t, 0.02, L.grab) * (1 - seg(t, L.end - 0.12, L.end + 0.05)); Lh.fist = mix(0.25, 1, seg(t, L.grab - 0.06, L.shut)) * (1 - 0.8 * seg(t, L.end - 0.14, L.end)); if (w.how.left && t > L.grab) { Lh.share = 1; Lh.fist = seg(t, L.grab - 0.06, L.shut); }
    if (w.coil) { const u = seg(t, L.shut, L.up); Lh.rad = 0.03; Lh.p.copy(vines[0].home).add(V3(0, 0.02, 0)).lerp(onTool(0, 0), u); Lh.q.copy(basis(fwd, way([-1, 0.1, 0.1]))).slerp(tool.q, u); }
    else if (w.stick) { Lh.p.copy(onTool(w.low + Math.max((w.how.slide?.[2] || 0) * slid(t), 0.2 * seg(t, L.turn - 0.1, L.turn + 0.4)))); Lh.q.copy(tool.q); Lh.rad = T.thick(w.low) * T.k; }
    else { const u = seg(t, L.shut, L.up); Lh.rad = 0.045; const g = a.home.clone(); a.lies ||= at([0.13, 0.06, 0.52], true); g.copy(a.lies); Lh.p.copy(g).lerp(onTool(-0.14, 0), u); Lh.q.copy(basis(fwd, way([-1, 0.1, 0.1]))).slerp(tool.q, u); }
    // THE RIGHT HAND
    const Rh = H.R; Rh.share = seg(t, 0.02, L.grab); let p = V3(), q = Q4(), f = mix(0.25, 1, seg(t, L.grab - 0.06, L.shut)), rad = 0.042;
    if (w.coil) {
      // (a rope: two vines up in each hand; the right hand lays them round and round into a ring in the left, a turn for each, twisting as it goes)
      const u = seg(t, L.shut, L.up), c = w.coil, face = V3(0, 0, 1).applyQuaternion(tool.q), now = L.wind.find((z) => t >= z.a && t < z.b), v1 = now ? (t - now.a) / (now.b - now.a) : 0; if (now && w.wound !== now) { w.wound = now; heard('vine wound', onTool(0, c)); }
      const spot = (k, out = 1) => onTool(0, 0).addScaledVector(blade, c * (1 - Math.cos(k * TAU) * out)).addScaledVector(axis, Math.sin(k * TAU) * c * out), near = Math.pow(Math.cos(v1 * Math.PI), 4), side = face.clone().multiplyScalar(face.dot(way([0, 0, 1])) > 0 ? -1 : 1);
      p.copy(vines[1].home).add(V3(0, 0.02, 0)).lerp(spot(0, 1.35).addScaledVector(side, 0.07), u); if (t > L.up) p.copy(spot(v1, 1 + 0.35 * near)).addScaledVector(side, 0.02 + 0.05 * near); if (t > L.wind[3].b) p.copy(spot(0.5 * seg(t, L.wind[3].b, L.turn + 0.2)));
      const roll = Math.sin(v1 * TAU * 2) * 0.5; q.copy(Qdown).slerp(basis(blade.clone().negate(), axis.clone().addScaledVector(side, roll)), u); rad = 0.024; if (t < L.shut) f = mix(0.25, 1, seg(t, L.grab - 0.06, L.shut));
      vines.forEach((v, i) => { const wd = L.wind[i], k = clamp((t - wd.a) / (wd.b - wd.a - 0.06)), left = i % 2 === 0, by = left ? H.L.p : p, size = 1 - 0.8 * k; v.real.mesh.position.copy(tool.p); v.real.mesh.quaternion.copy(tool.q); v.real.round(k, c); v.hang ||= basis(way([0.2 + 0.2 * i, 0.98, 0.1]), way([0.25 - 0.4 * i, 0, 1])); const hung = by.clone().addScaledVector(Y, -0.12 * size).addScaledVector(way([0.012, 0, 0.02]), i > 1 ? 1 : -1); if (k >= 1) v.raw.show(0); else { put(v, v.home.clone().lerp(hung, u), v.q.clone().slerp(v.hang, ease(clamp(u * 1.3))), size); v.raw.show(1); } });
    } else if (w.stick) {
      const O = w.how, d2 = L.two && t >= L.two.down - 0.02 ? L.two : null, sd = d2 ? -1 : 1, seat = onTool(O.seat, 0.03 * T.k * sd), off = seat.clone().addScaledVector(blade, O.off[0] * sd).addScaledVector(axis, O.off[1]).addScaledVector(Y, 0.04), u = seg(t, L.shut, L.up), j = seg(t, L.up, L.join); let k = 0; if (t > L.up) P.r = P.rWant = Math.max(P.r, 0.13 * seg(t, L.up - 0.2, L.up + 0.2) * (1 - seg(t, L.turn, L.turn + 0.3))); for (const h of L.knock) k += Math.exp(-Math.pow((t - h + 0.09) / 0.05, 2)) * 0.075;
      if (!a) { p.copy(vines[0].home).add(V3(0, 0.02, 0)); q.copy(Qdown); } else {
      const stone = a.home.clone().lerp(off, u); stone.y += Math.sin(u * Math.PI) * 0.05; stone.lerp(seat, j); a.q1 ||= basis(blade.clone(), axis.clone()); const sq = a.q.clone().slerp(basis(blade, axis), Math.max(u * 0.7, j)), pushed = t > L.join ? seat : stone; put(a, pushed, sq);
      const c1 = seg(t, ...L.shape); a.raw.show(c1, true); a.real.show(c1); a.real.mesh.position.copy(tool.p); a.real.mesh.quaternion.copy(tool.q);
      p.copy(stone).addScaledVector(Y, 0.012); if (t > L.join) p.copy(seat).addScaledVector(blade, k + 0.03 * c1).addScaledVector(Y, 0.02 + k * 0.4); q.copy(Qdown).slerp(Qup, u); }
      // (the other stone lies where it was till the hand is down for it; then up, across to the far side of the handle, and knocked home there)
      if (b) {
        b.real.mesh.position.copy(tool.p); b.real.mesh.quaternion.copy(tool.q); if (!d2) { put(b, b.home, b.q); b.raw.show(1); }
        else { const down = seg(t, d2.down, d2.at), u2 = seg(t, d2.shut, d2.up), j2 = seg(t, d2.up, d2.join), first = onTool(O.seat, 0.03 * T.k).addScaledVector(blade, 0.03).addScaledVector(Y, 0.02), from = b.home.clone().lerp(off, u2); from.y += Math.sin(u2 * Math.PI) * 0.05; from.lerp(seat, j2); b.q1 ||= basis(blade.clone().negate(), axis.clone()); const c2 = seg(t, ...d2.shape); put(b, t > d2.join ? seat : from, b.q.clone().slerp(b.q1.copy(basis(blade.clone().negate(), axis)), Math.max(u2 * 0.7, j2))); b.raw.show(c2, true); b.real.show(c2); a.raw.show(0); a.real.show(1);
          if (t < d2.shut) { p.copy(first).lerp(b.home.clone().add(V3(0, 0.012, 0)), down); p.y += Math.sin(down * Math.PI) * 0.07; } else p.copy(from).addScaledVector(Y, 0.012); if (t > d2.join) p.copy(seat).addScaledVector(blade, -k - 0.03 * c2).addScaledVector(Y, 0.02 + k * 0.4); q.copy(Qup).slerp(Qdown, down).slerp(Qup, u2); f = t < d2.shut ? mix(mix(1, 0.2, seg(t, d2.down, d2.down + 0.2)), 1, seg(t, d2.at - 0.05, d2.shut)) : 1; }
      }
      if (L.down2) {
        const v0 = vines[0], d = seg(t, L.down2, L.at2), up2 = seg(t, L.shut2, L.up2), start = orbit(L.wind[0], 0), let0 = seg(t, L.down2, L.down2 + 0.2); f = t < L.down2 ? f : mix(mix(1, 0.2, let0), 1, seg(t, L.at2 - 0.05, L.shut2)); if (t > L.down2) { rad = 0.02; const from = p.clone(), low = v0.home.clone().add(V3(0, 0.02, 0)); p.copy(from).lerp(low, d); p.y += Math.sin(d * Math.PI) * 0.06; p.lerp(start, up2); q.copy(a ? Qup : Qdown).slerp(Qdown, d).slerp(basis(blade, axis.clone().negate()), up2); }
        const now = L.wind.find((z) => t >= z.a && t < z.b), last = L.wind[L.wind.length - 1]; if (now && w.wound !== now) { w.wound = now; heard('vine wound', onTool(0.33, 0)); } if (now) { const u = (t - now.a) / (now.b - now.a); p.copy(orbit(now, u)); q.copy(basis(blade, axis.clone().negate())); } else if (t >= last.b) { p.copy(orbit(last, 1)); q.copy(basis(blade, axis.clone().negate())); }
        vines.forEach((v, i) => {
          const wd = L.wind[i], near = t > L.shut2, size = 1 - seg(t, wd.a, wd.b - 0.1) * 0.75; v.real.mesh.position.copy(tool.p); v.real.mesh.quaternion.copy(tool.q); const u = clamp((t - wd.a) / (wd.b - wd.a - 0.12)); v.real.show(u);
          // (both lifted together: the one being wound in the hand, the next one over the wrist behind it)
          if (near && t < wd.b) { v.hang ||= basis(way([0.2 + 0.25 * i, 0.98, 0.1]), way([0.25 - 0.5 * i, 0, 1])); const hung = p.clone().addScaledVector(Y, -0.125 * size).addScaledVector(way([0.012, 0, 0.02]), i ? 1 : -1), g = v.home.clone().lerp(hung, up2); put(v, g, v.q.clone().slerp(v.hang, ease(clamp(up2 * 1.3))), size); v.raw.show(1); } else if (t >= wd.b) v.raw.show(0); else { put(v, v.home, v.q); v.raw.show(1); }
        });
        // (turned end for end between two vines: the hand stays by it, clear of what goes round)
        if (O.turn) { const z = L.wind[O.slide[0]], z0 = L.wind[O.slide[0] - 1]; if (t >= z0.b && t < z.a) { const g = seg(t, z0.b, z.a); p.copy(at(AT.joint)).add(way([-0.13, 0.05, -0.06]).multiplyScalar(S)).lerp(orbit(z, 0), Math.pow(g, 3)); p.lerp(orbit(z0, 1), Math.pow(1 - g, 4)); q.copy(basis(blade, axis.clone().negate())); } }
        // the strand from the hand to the place it winds on
        w.strand.visible = !!now; if (now) { const u = (t - now.a) / (now.b - now.a), to = orbit(now, u, 0.034), dir = p.clone().sub(to), len = dir.length(); w.strand.position.copy(p).add(to).multiplyScalar(0.5); w.strand.scale.set(1, Math.max(0.001, len), 1); w.strand.quaternion.setFromUnitVectors(Y, dir.normalize()); }
      }
    } else {
      // (two stones: the left holds one, the right strikes it with the other)
      const u = seg(t, L.shut, L.up), top = onTool(0.42, 0.12 * T.k).addScaledVector(Y, 0.035); let lift = 0.17; for (const h of L.hits) { const z = t - h; lift = Math.min(lift, z < 0 ? 0.17 * Math.pow(clamp(-z / 0.11), 1.6) : 0.17 * ease(clamp(z / 0.22))); } b.lies ||= b.home; const swing = top.clone().addScaledVector(Y, lift).addScaledVector(way([-1, 0, -0.1]), 0.05 + lift * 0.5); p.copy(b.lies = b.lies || b.home).lerp(swing, u); q.copy(Qdown).slerp(basis(fwd, way([0.55, 0.8, 0])), u); rad = 0.042;
      put(a, u > 0 ? H.L.p.clone().add(V3(0, 0.05, 0).applyQuaternion(tool.q).multiplyScalar(u)) : a.lies, a.q); put(b, u > 0 ? p.clone().addScaledVector(Y, -0.03 * u) : b.lies, b.q); const c1 = clamp((t - L.shape[0]) / (L.shape[1] - L.shape[0])); a.raw.show(ease(c1), true); a.raw.mesh.scale.multiplyScalar(1 - 0.12 * c1);
      for (const s of [a, b]) { s.real.mesh.position.copy(tool.p); s.real.mesh.quaternion.copy(tool.q); } a.real.show(clamp(c1 * 2.2)); b.real.show(clamp(c1 * 2.2 - 1.2)); b.raw.show(t >= L.hits[4] ? 0 : 1); if (t >= L.hits[4] - 0.02) f = 0.3;
    }
    // the thing is turned upright, and the right hand takes it where it will carry it
    if (w.how.left && t > L.turn) { f = mix(f, 0.2, seg(t, L.turn, L.turn + 0.15)); p.addScaledVector(way([-0.16, -0.14, -0.05]), seg(t, L.turn, L.end)); }
    const take = w.coil || w.how.left ? 0 : seg(t, L.turn, L.turn + 0.42); if (take > 0) { const hold = onTool(T.carry); p.lerp(hold, take); p.addScaledVector(way([-1, 0, 0]), Math.sin(take * Math.PI) * 0.06); q.slerp(tool.q, take); f = mix(mix(f, 0.2, seg(t, L.turn, L.turn + 0.15)), 1, seg(t, L.turn + 0.36, L.end)); rad = mix(rad, T.thick(T.carry) * T.k, take); }
    Rh.p.copy(p); Rh.q.copy(q); Rh.fist = f; Rh.rad = rad; M.look = aside(t) > 0.4 ? (L.two && t < L.down2 - 0.1 ? b : vines[0]).home.clone() : w.coil ? onTool(0, w.coil) : slid(t) > 0.5 ? onTool(w.how.wind[w.how.slide[0]][0], 0) : onTool(w.stick ? 0.3 : 0.2, 0); w.t = t; void dt;
    // what has gone in since
    const out = []; for (const [when, i] of L.in) if (t >= when && !w.went.has(i)) { w.went.add(i); w.asm.fill(i); w.asm.real[i] = true; out.push(i); } if (!w.coil && (!w.stick || L.knock)) for (const h of L.hits || L.knock) if (t >= h && (w.hit ?? -1) < h) { w.hit = h; const v = onTool(w.stick ? 0.36 : 0.45, 0.1 * T.k); heard('stone set', v); A.chop.chips.burst(v, V3(0, 0.25, 0), w.stick ? 4 : 9, [0x8d8f91, 0x5b646b, 0xa9abad]); }
    if (done && w.mode !== 'made') heard('made', onTool(w.coil ? 0 : 0.2, 0)); if (done) w.mode = 'made'; return out;
  }
  // where the hand is as it winds a vine: round the handle, wider past the stone, drawn in at the end
  function orbit(wd, u, r = null) {
    const T = W.T, L = W.line, k = W.how.wind[Math.min(L.wind.indexOf(wd), W.how.wind.length - 1)], turns = L.wind.length > 2 ? 2 : 3, th = -0.6 + u * turns * TAU, blade = V3(1, 0, 0).applyQuaternion(W.head.q), side = V3(0, 0, 1).applyQuaternion(W.head.q), last = L.wind[L.wind.length - 1] === wd, R = r ?? mix(k[1], last ? 0.045 : L.wind[L.wind.indexOf(wd) + 1] ? 0.125 : k[1], seg(u, 0.86, 1)), y = r == null ? k[0] : k[0] + 0.04 * (u - 0.5);
    return onTool(y, 0).addScaledVector(blade, Math.cos(th) * R).addScaledVector(side, -Math.sin(th) * R);
  }

  // ── the parts come out of the pack, and go back ──
  function layOut(dt) {
    const w = W; w.out = clamp(w.out + (w.mode === 'back' ? -dt / 0.5 : dt / 0.75)); w.parts.forEach((p) => {
      const u = clamp((w.out * 1.5 - p.i / w.parts.length * 0.5)), e = ease(u), from = at([0.02, 1.0, -0.14]).add(V3(0, P ? -0.42 * ease(P.k) : 0, 0)), q = p.home, y = Math.sin(e * Math.PI) * 0.34, on = p.have ? clamp((u - 0.86) / 0.14) : 0; if (on > 0 && !p.down && w.mode === 'lay') { p.down = true; heard('part laid', p.home); }
      if (p.id === 'stick') { put(p, p.home, p.q); p.real.mesh.visible = on > 0; p.real.mesh.scale.setScalar(Math.max(0.01, on)); if (p.n) p.real.mesh.position.add(way([0, 0, 0.08 * S])); } else { const home = !w.stick && !w.coil && !p.n ? (p.lies ||= at([0.13, 0.06, 0.52], true)) : p.home; put(p, home, p.q, Math.max(0.01, on)); p.raw.mesh.visible = on > 0; q.copy(q); if (W.coil) p.raw.show(1); }
      const g = p.wire.group.position, home = !w.stick && !w.coil && !p.n && p.lies ? p.lies : p.home; g.lerpVectors(from, home, p.have ? e : 1); g.y += p.have ? y : 0.03; p.wire.dim = p.have ? 2.1 : 0.75 + 0.35 * Math.sin(A.t * 3.2); p.wire.turn += p.have ? dt * 4 : 0; p.wire.update(dt, p.have ? clamp(u * 6) * (1 - on) : 0.9 * e);
    });
  }
  function clear() { if (!W) return; for (const p of W.parts) { p.real?.dispose(); p.raw?.dispose(); p.wire.group.removeFromParent(); p.wire.dispose(); } W.asm.group.removeFromParent(); W.asm.dispose(); W.strand.removeFromParent(); W.strand.geometry.dispose(); W = null; }

  // ── the thing handed over ── from where the hands had it to the way it is carried: the tool goes with the right hand
  function hand2(id, p, q, secs = 0.7) {
    A.people.hold(id); G.want = id; G.id = id; G.g = 1; if (!G.meshes[id]) { const m = G.meshes[id] = toolMesh(id); G.tools.add(m); } given = { id, t: 0, secs, p: p.clone(), q: q.clone(), up: hand.R.p.y, rel: null, from: P ? P.lift : 1 }; hand.R.share = 1; const m = G.meshes[id]; m.position.copy(p); m.quaternion.copy(q); m.scale.setScalar(1); m.visible = c.root.visible;
  }
  function giving(dt) {
    const g = given, T = TOOLS[g.id], H = G.hand.R, wr = B.WristR, m = G.meshes[g.id]; g.t += dt; const k = clamp(1 - g.t / g.secs), e = ease(k), wq = wr.getWorldQuaternion(Q4()), wp = wr.getWorldPosition(V3()), inv = wq.clone().invert();
    // (how the hand has it when it is carried, and how it had it when it took it; between the two as the arm comes down)
    const rad = T.thick(T.carry) * T.k, [ha, hf] = G.ways(H, 0.32), cq = basis(hf, ha), ce = G.centre(H, rad); if (!g.rel) g.rel = inv.clone().multiply(g.q); const rq = cq.clone().slerp(g.rel, e), mq = wq.clone().multiply(rq), hp = handleAt(T, T.carry); m.quaternion.copy(mq); m.position.copy(ce).applyQuaternion(wq).add(wp).sub(V3(hp[0], hp[1], 0).applyQuaternion(mq)); m.scale.setScalar(1); m.visible = c.root.visible; G.tool.copy(m.position); G.toolQ.copy(mq); if (!k) given = null;
  }

  const K = {
    hand, group, get kind() { return P ? P.kind : null; }, get busy() { return !!P || !!given; }, get ready() { return !!W && W.out >= 1 && (!P || P.k >= 1); }, get secs() { return W ? W.secs : 0; }, get W() { return W; }, get P() { return P; }, get given() { return given; }, frame, at, get asm() { return W && W.asm; },
    // (one of each stuff the work is drawn in, for a page that makes its programs ready ahead)
    sample() { const g = new THREE.Group(); g.add(new THREE.Mesh(modelOf('stone'), cutMaterial()), new THREE.Mesh(modelOf('stone'), GREEN), new THREE.Mesh(modelOf('stone'), solidMaterial())); for (const m of g.children) m.castShadow = m.receiveShadow = true; return g; },
    joint(v) { return W ? v.copy(at(AT.joint)) : v.copy(at([-0.3, 1.3, 0.5])); },
    stoop(to, touch, up) { posture('stoop'); const dx = to.x - frame.x, dz = to.z - frame.z, cs = Math.cos(frame.yaw), sn = Math.sin(frame.yaw); P.at = V3(to.x, to.y + 0.05, to.z); P.to = [dx * cs - dz * sn, P.at.y + 0.075 - frame.y, dx * sn + dz * cs - 0.05]; P.touch = touch; P.up = up; M.look = V3(to.x, to.y, to.z); },
    kneel({ id, recipe }) { posture('kneel'); begin(id, recipe); M.look = at(AT.joint); }, change({ id, recipe }) { clear(); begin(id, recipe); W.out = 0.35; },
    // (let go before anything was picked up: the hands come back, and it can be begun again)
    unwork() { if (!W || W.mode !== 'work') return; W.mode = 'lay'; W.went.clear(); W.hit = null; W.asm.clear(); M.look = at(AT.joint); },
    // (up again; put away in the middle of the work, each part goes back to the pack from where it has got to)
    rise() { if (!P) return; P.want = 0; if (!W) return; if (W.mode === 'work') { for (const p of W.parts) { if (p.id === 'stick') { p.home = onTool(W.low); p.q = W.head.q.clone(); p.n = 0; } else { const in1 = !p.raw.mesh.visible; p.home = p.lies = in1 ? at(AT.joint) : p.raw.mesh.position.clone(); p.q = p.raw.mesh.quaternion.clone(); p.real.show(0); p.raw.show(1); } p.wire.group.visible = true; } W.strand.visible = false; } W.mode = 'back'; }, off() { clear(); },
    work(t) { if (!W) return []; if (W.mode === 'lay') { W.mode = 'work'; for (const p of W.parts) { p.wire.group.visible = false; } } return show(t, 0); },
    // (a thing no hand holds, a rope: up into the light at your wrist, smaller as it goes, and you stand up)
    take() { const w = W; if (!w || !P) return; toolAt(w.line.end); if (w.coil) { hand.L.fade = hand.R.fade = 1; P.want = 0; w.mode = 'stow'; w.gone = 0; return; }
      // (kept in the left hand: whoever asked has it from here, where it is and how it is turned)
      if (w.how.left) { for (const p of w.parts) { p.real.mesh.visible = false; if (p.raw) p.raw.mesh.visible = false; } w.strand.visible = false; w.asm.group.visible = false; hand.L.share = 0; lets = true; P.want = 0; w.mode = 'given'; A.people.hold(w.id, { p: w.head.p.clone(), q: w.head.q.clone() }); return; }
      hand2(w.id, w.head.p, w.head.q, 0.85); for (const p of w.parts) { p.real.mesh.visible = false; if (p.raw) p.raw.mesh.visible = false; } w.asm.group.visible = false; hand.L.fade = 1; P.want = 0; w.mode = 'given'; },
    // ── way C ── the left wrist held out, its light on what is being made; the right hand up to it and down with it
    out(on) { airWant = on ? 1 : 0; if (on) set(); }, get airK() { return air; },
    grasp(id, p, q) { set(); G.id = null; hand.R.air = { id, p: p.clone(), q: q.clone(), t: 0 }; },
    before(dt) {
      // (moves.js leans the whole person, root and all, and people.js sets only their heading again: last frame's lean off first)
      you.root.rotation.set(0, you.yaw, 0);
      if (P) { if (P.kind === 'stoop') { P.armT = (P.armT || 0) + (P.want && P.k > 0.4 ? dt : 0); if (P.want && !P.did && hand.L.share >= 1) { P.did = true; P.stay = 0.1; P.touch?.(); } if (P.did && P.want && (P.stay -= dt) <= 0) P.want = 0; } pose(dt); }
      air = clamp(air + (airWant ? dt / 0.4 : -dt / 0.35)); if (air > 0) { const p = at([0.03, 1.12, 0.36]), f = way([-0.55, 0.12, 1]); setHold(M, { hands: [p.toArray(), null], palms: [way([-0.25, 0.9, -0.3]).toArray(), null], fingers: [f.normalize().toArray(), null], elbows: [way([0.7, -0.6, -0.2]).toArray(), null], share: [ease(air), 0] }); } else if (M.hold && !P) M.hold = null;
    },
    after(dt) {
      group.visible = true; G.now ||= { body: { hip: 0, back: 0 } }; if (!G.job) G.now = { body: { hip: 0, back: 0 } };
      if (P && P.kind === 'kneel') { const k = seg(P.k, 0.1, 0.8); if (k > 0) { G.keep(B.FootR); spin(B.FootR, way([1, 0, 0]), KNEEL.toes * k); } }
      const L = hand.L, R = hand.R;
      if (P && P.kind === 'stoop') { const u = P.want ? clamp((P.k - 0.45) / 0.55) : clamp((P.k - 0.35) / 0.4) * (P.did ? 1 : 0); L.share = P.want ? Math.max(L.share, ease(u)) : Math.min(L.share, ease(u)); if (P.want && P.k >= 1) L.share = 1; L.p.copy(P.at); L.q.copy(basis(way([0, -0.4, 1]), way([-1, 0.05, 0.1]))); L.rad = 0.05; L.fist = P.did ? 0.3 : 0.45; if (!P.want && P.k < 0.35) L.share = 0; }
      if (W) {
        if (W.mode === 'lay' || W.mode === 'back') { toolAt(W.line.up); layOut(dt); } if (W.mode === 'back' && W.out <= 0) { clear(); }
        else if (W.mode === 'stow') { const w = W, u = clamp((w.gone += dt / 0.6)), e = ease(u), to = B.WristL.getWorldPosition(V3()); for (const p of w.parts) if (p.real) { p.real.mesh.position.copy(w.head.p).lerp(to, e); p.real.mesh.scale.setScalar(1 - 0.92 * e); } L.share = Math.max(0, L.share - dt / 0.35); R.share = Math.max(0, R.share - dt / 0.35); if (u >= 1) clear(); } }
      if (W) { const w = W; w.alpha = clamp(w.alpha + (w.mode === 'back' || w.mode === 'given' ? -dt / 0.3 : (P && P.k > 0.45) ? dt / 0.5 : 0)); const wq = Q4(); if (w.mode !== 'given' && w.mode !== 'stow') { const cam = A.camera, e = V3(1, 0, 0).applyQuaternion(cam.quaternion).applyAxisAngle(Y, 0.3 * Math.sin(A.t * 0.9)), F = basis(e, V3(-0.45, 1, 0).applyQuaternion(cam.quaternion)), J = w.head, mid = at([AT.joint[0], AT.joint[1] + 0.17, AT.joint[2] + 0.14]).addScaledVector(V3(1, 0, 0).applyQuaternion(cam.quaternion), 0.17), sm = w.id === 'handaxe' || w.coil ? 0 : w.id === 'spear' ? 0.1 * w.T.k : -0.02 * w.T.k, f = mid.sub(V3(0, sm, 0).applyQuaternion(F)), u = w.mode === 'work' || w.mode === 'made' ? seg(w.t, w.line.shut, w.line.up) : 0, g = w.asm.group; if (w.mode === 'back') { /* (it goes out where it is) */ } else { g.position.copy(f).lerp(J.p, u); g.quaternion.copy(F).slerp(J.q, u); } } w.asm.dim = 1.7; w.asm.update(dt, w.alpha * (1 - 0.8 * clamp(P ? P.r * 1.4 : 0))); void wq; if (w.mode === 'given' && w.alpha <= 0) clear(); }
      if (R.air) { const a = R.air; a.t += dt; const u = ease(clamp(a.t / 0.42)); R.share = u; R.rad = TOOLS[a.id].thick(TOOLS[a.id].carry) * TOOLS[a.id].k; R.fist = mix(0.2, 1, seg(a.t, 0.3, 0.44)); const T = TOOLS[a.id], hp = handleAt(T, T.carry); R.p.copy(V3(hp[0], hp[1], 0).applyQuaternion(a.q).add(a.p)); R.q.copy(a.q); if (a.t >= 0.5) { R.air = null; a.then?.(); hand2(a.id, a.p, a.q, 0.6); airWant = 0; } }
      // the arms, last: from where the clip and the carry have them
      if (given) { const g = given, k = clamp(1 - (g.t + dt) / g.secs), rise = P ? (1 - ease(P.k)) * 0.4 * S : 0; R.share = ease(k); R.fist = 1; R.p.y = g.up + (P || g.rose ? rise : 0); g.rose = g.rose || !!P; if (L.share > 0 && W?.mode !== 'lay') L.share = Math.max(0, L.share - dt / 0.25); }
      if (lets) { L.share = 0; R.share = Math.max(0, R.share - dt / 0.35); if (!P || R.share <= 0) lets = false; }
      if (!P && !given && !R.air) { L.share = 0; R.share = 0; } if (W && (W.mode === 'back' || W.mode === 'lay')) { L.share = Math.max(0, L.share - dt / 0.25); R.share = Math.max(0, R.share - dt / 0.25); }
      for (const [s, h] of [['R', R], ['L', L]]) { if (h.share <= 0.001) continue; for (const n of ['UpperArm', 'LowerArm', 'Wrist']) G.keep(B[n + s]); for (const f of G.hand[s].fingers) f.bones.forEach((b) => b && G.keep(b)); G.hand[s].thumb.bones.forEach((b) => b && G.keep(b)); fist[s] = h.fist * (given && s === 'R' ? 1 : clamp(h.share * 1.5 - 0.5)); G.reach(s, h.p, h.q, h.rad, 1, h.share, dt); h.short = G.over[s]; fist[s] = null; }
      if (given) giving(dt);
    },
  };
  return K;
}
