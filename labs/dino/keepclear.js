// AN ANIMAL FOLLOWS THE GROUND IT STANDS ON, and keeps its head and tail out of it: the rig's part (the sums are stand.js's).
//
//   const stance = makeStance({ L, ground, bed })   L: the land; ground(x, z): the height of the ground as it is DRAWN there (island.js
//                                             heightAt: its own triangles, with a clearing in it); bed(x, z, hip): how high an animal stands at a
//                                             spot: on that ground, or, where the water is deep for its legs, floating low in it
//   each frame, for each land animal drawn as a rig, after its pose is put on (bodies.js Body.pose):
//     stance.hold(B, a, yaw, p, now)          a: { id, x, y, z, v, fly }, y by the land's own height, L.heightAt (the drawn ground's coarser
//                                             triangles run up to a metre from it on steep ground: a body is set on what is drawn);
//                                             p: the driver's answer, now: the run's time in seconds (so nothing
//                                             moves while it is paused, and one long out of sight stands right at once when seen again)
//     stance.hold(B, a, yaw, p, now, look)    look: { x, y, z, up } what it looks at (notice.js), up how far its head has come up, 0 to 1; null: nothing
//   and for one that lies dead:  stance.dead(B, now, t)   t: how far through its Death clip it is, 0 to 1
//
// Three things, in this order, all from about ten lookups of the ground an animal:
//   1. THE BODY leans along its length and a little across it with the ground under its feet and is set so its feet are on it, eased
//      over a third of a second or so, each animal at its own pace, looking as far ahead as it will have walked by then. A two-legged
//      animal's legs lean with the slope and its back only part of the way (BACK), turned at the hips. Lying down, it lies along the slope.
//   2. THE HEAD AND NECK, and 3. THE TAIL: where the ground there is higher than the ground it stands on, bent up at their own joints,
//      a share each, just enough to clear it; where it is lower and the clip has the mouth (or the tail) on the ground, let down to it.
// And before 2, for one that looks at something: ITS NECK AND HEAD TURN TO IT, a share at each joint, and rise a little; its body stays as it is. With nothing
// to look at any more they come back the same way. Then 2 has the last word: a head that looks round on a slope is still kept out of the hill.
// The clip is never lost: before the next pose the bones are given back exactly what the clip gave them (three.js writes only the
// bones whose value has changed since it last wrote them).
import * as THREE from 'three';
import { leanOf, reach, bound, onGround, own, follow, clamp, smooth, DEG, MOST } from './stand.js?v=1';

// how much of the slope a body takes on, along and across: on four legs, on two, lying down; and how much of it a two-legged animal's back keeps
// (`ends`: leanOf's) and the most it leans lying down
export const LEAN = { four: { along: 1, across: 0.85, ends: 1 }, two: { along: 0.85, across: 0.5, ends: 0.3 }, lying: { along: 1, across: 1, ends: 0.6 } };
// (lying down, the ground is looked at as far out as the body lies, as shares of its length: not where its feet would be)
export const LIE = { along: 0.2, across: 0.12 };
export const LAID = { along: 32 * DEG, across: 30 * DEG };
export const BACK = 0.45;
// the pace the lean follows the ground at (seconds; a longer animal slower); the head's and tail's bend, up quickly, back down gently; and how
// long a mouth that comes down to eat or drink takes to count as there for the ground
export const PACE = { lean: 0.2, perMetre: 0.008, up: 0.07, back: 0.22, near: 0.35 };
// the most a joint bends, up and down, and the most a whole neck or tail does (radians)
export const BEND = { neck: { up: 21 * DEG, down: 11 * DEG, most: 60 * DEG, least: 30 * DEG }, tail: { up: 9 * DEG, down: 6 * DEG, most: 55 * DEG, least: 35 * DEG } };
export const SETTLE = 0.6;     // how fast a standing animal is set to the ground's new height when the ground is drawn anew under it (metres a second)
export const JUMP = { by: 1.5, speed: 25 };     // farther from one picture to the next than so many metres and this speed: it has not walked there, it was set down there, and stands as the ground there is at once
export const HELP = 25 * DEG;   // the most the body turns to help a neck or a tail that cannot bend far enough
// how far a neck turns to look, radians: at most so much a joint, the head's own twice that, and all together; the same up and down; how much it rises as it
// looks; and how long it takes to come round (seconds: from + a metre of its length, at most)
export const TURN = { joint: 16 * DEG, head: 2, most: 100 * DEG, up: 30 * DEG, down: 40 * DEG, rise: 9 * DEG, pace: { from: 0.3, perMetre: 0.028, most: 0.75 }, behind: 25 * DEG };
export const AIR = 0.14;      // the air kept under a head or a tail held up, as a share of the hips' height (at least 5 cm, at most 45)

const V = new THREE.Vector3(), UP = [0, 1, 0];
// ---- each model's own measures, from its bones and skin as it was made (once a model) ----
// The points to keep clear: the skin that sticks out furthest downward, forward and to the sides of each bone of the head, neck and tail.
const D = 0.7071, FEEL = {
  head: [[0, -1, 0], [0, -D, D], [0, 0, 1], [0, -D, -D], [0, 0.6, 0.8], [0.6, -0.8, 0], [-0.6, -0.8, 0]], jaw: [[0, -1, 0], [0, -0.5, 0.86]], crest: [[0.6, -0.8, 0], [-0.6, -0.8, 0], [0, -1, 0]],
  neck: [[0.5, -0.86, 0], [-0.5, -0.86, 0]], tail: [[0.5, -0.86, 0], [-0.5, -0.86, 0]], tip: [[0, 0, -1]],
};
const kindOf = (n) => /^(head|jaw|crest)$/.test(n) ? n : /^neck_\d+$/.test(n) ? 'neck' : /^tail_\d+$/.test(n) ? 'tail' : '';
export function measureModel(M) {
  let mesh = null; M.scene.updateMatrixWorld(true); M.scene.traverse((o) => { if (o.isSkinnedMesh && !mesh) mesh = o; }); if (!mesh) return null;
  // (by the bones as the file has them standing: a packed model's skin is in numbers of its own, only its bones are in the model's size)
  const home = new THREE.Matrix4().copy(M.scene.matrixWorld).invert(), S = mesh.skeleton, B = S.bones, at = B.map((b) => new THREE.Matrix4().multiplyMatrices(home, b.matrixWorld)), place = at.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  const skin = at.map((m, i) => new THREE.Matrix4().multiplyMatrices(m, S.boneInverses[i]));
  const idx = new Map(B.map((b, i) => [b.name, i])), num = (n) => +n.split('_')[1];
  const neck = B.map((b) => b.name).filter((n) => /^neck_/.test(n)).sort((a, b) => num(a) - num(b)); if (idx.has('head')) neck.push('head');
  const tail = B.map((b) => b.name).filter((n) => /^tail_/.test(n)).sort((a, b) => num(a) - num(b));
  // (the feet as it was made: the balls of the feet's middle, ahead and behind, and how far apart they are; a turtle has none: its fins)
  const feet = B.map((b) => b.name).filter((n) => /_toes$/.test(n)), fore = feet.filter((n) => /F_toes$/.test(n)), hind = feet.filter((n) => /H_toes$/.test(n)), mid = (L, k) => L.reduce((s, n) => s + place[idx.get(n)][k], 0) / (L.length || 1);
  const four = fore.length > 0, legs = feet.length > 0, thighs = B.map((b) => b.name).filter((n) => /_thigh$/.test(n) && !/F_thigh$/.test(n)), box = M.box || new THREE.Box3().setFromObject(M.scene);
  const hip = thighs.length ? mid(thighs, 'y') : 0.3 * (box.max.y - box.min.y), len = box.max.z - box.min.z;
  // (mid: how far ahead of the rig's own point the middle of its feet is; half: from there to its front and its hind feet, or, on two legs, to where
  // the slope is looked at; w: to its left and right ones)
  const f = { hip, len, four: four || !legs, mid: four ? (mid(fore, 'z') + mid(hind, 'z')) / 2 : legs ? mid(feet, 'z') : 0, half: four ? (mid(fore, 'z') - mid(hind, 'z')) / 2 : legs ? 0.6 * hip : 0.25 * len,
    w: Math.max(0.12 * hip, legs ? feet.reduce((s, n) => s + Math.abs(place[idx.get(n)].x), 0) / feet.length : Math.min(0.3 * (box.max.x - box.min.x), 0.25 * len)) };
  // (the skin's furthest points, each in its own bone's frame)
  const g = mesh.geometry, P = g.attributes.position, SI = g.attributes.skinIndex, SW = g.attributes.skinWeight, best = new Map();
  for (let i = 0; i < P.count; i++) {
    let top = 0, tw = -1; for (let k = 0; k < 4; k++) { const w = SW.getComponent(i, k); if (w > tw) { tw = w; top = SI.getComponent(i, k); } }
    const name = B[top].name, kind = kindOf(name); if (!kind) continue; V.fromBufferAttribute(P, i).applyMatrix4(mesh.bindMatrix); const bx = V.x, by = V.y, bz = V.z; V.applyMatrix4(skin[top]);
    const dirs = name === tail[tail.length - 1] ? FEEL.tail.concat(FEEL.tip) : FEEL[kind];
    dirs.forEach((d, q) => { const s = V.x * d[0] + V.y * d[1] + V.z * d[2], key = name + ':' + q, b = best.get(key); if (!b || s > b[0]) best.set(key, [s, bx, by, bz, top]); });
  }
  const feel = [...best.values()].map(([, x, y, z, b]) => { const v = new THREE.Vector3(x, y, z).applyMatrix4(S.boneInverses[b]); return [B[b].name, v.x, v.y, v.z]; });
  const chain = (names, extra) => { const pts = feel.filter(([n]) => names.includes(n) || extra.includes(n)); return { names, pts: pts.map(([n, x, y, z]) => ({ bone: n, j: names.includes(n) ? names.indexOf(n) : names.length - 1, x, y, z })) }; };
  // (which way its face looks, in its head bone's own frame: as it was made, it looks straight ahead)
  const face = idx.has('head') ? new THREE.Vector3(0, 0, 1).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(at[idx.get('head')]).invert()).toArray() : null;
  return { ...f, neck: chain(neck, ['jaw', 'crest']), tail: chain(tail, []), hips: legs && !four ? thighs : [], face };
}

// ---- small sums on turns (x, y, z, w) kept in flat arrays ----
function mul(o, i, a, j, b, k) { const x = a[j], y = a[j + 1], z = a[j + 2], w = a[j + 3], X = b[k], Y = b[k + 1], Z = b[k + 2], W = b[k + 3]; o[i] = x * W + w * X + y * Z - z * Y; o[i + 1] = y * W + w * Y + z * X - x * Z; o[i + 2] = z * W + w * Z + x * Y - y * X; o[i + 3] = w * W - x * X - y * Y - z * Z; }
const r3 = new Float64Array(3);
function turn(q, i, x, y, z) { const a = q[i], b = q[i + 1], c = q[i + 2], w = q[i + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); r3[0] = x + w * tx + b * tz - c * ty; r3[1] = y + w * ty + c * tx - a * tz; r3[2] = z + w * tz + a * ty - b * tx; return r3; }
const t4 = new Float64Array(4), u4 = new Float64Array(4), rq = new Float64Array(4), ZERO = new Float64Array(16);

// (each joint's share of a bend, all together 1: the same for every one but the head's own, which takes half as much; `sum` in whole joints)
export function joints(n, head) { const w = Array.from({ length: n }, (_, i) => (head && i === n - 1 ? 0.5 : 1)), sum = w.reduce((a, b) => a + b, 0); return { w: w.map((x) => x / sum), sum }; }

// ---- one animal's rig: the bones it bends, in order from the root, and what it keeps between frames ----
class Rig {
  constructor(B, F) {
    this.F = F; const byName = new Map(); B.o.traverse((o) => { if (o.isBone) byName.set(o.name, o); });
    // (every node from the rig's root down to a bone it needs, parents first)
    const need = new Set(['pelvis', ...F.neck.names, ...F.tail.names, ...F.neck.pts.map((p) => p.bone)]), nodes = [], no = new Map();
    const add = (o) => { if (o === B.o || no.has(o)) return; if (o.parent && o.parent !== B.o) add(o.parent); no.set(o, nodes.length); nodes.push(o); };
    for (const n of need) if (byName.has(n)) add(byName.get(n));
    this.nodes = nodes; this.up = nodes.map((o) => (no.has(o.parent) ? no.get(o.parent) : -1)); const at = (n) => (byName.has(n) ? no.get(byName.get(n)) : -1);
    this.q = new Float64Array(nodes.length * 4); this.p = new Float64Array(nodes.length * 3);
    this.pelvis = at('pelvis'); this.hips = F.hips.map((n) => byName.get(n)).filter(Boolean);
    const chain = (C, head) => ({ at: C.names.map(at), pts: C.pts.map((p) => ({ n: at(p.bone), j: p.j, x: p.x, y: p.y, z: p.z })), ...joints(C.names.length, head), phi: 0, ease: { x: 0, v: 0 }, near: 0, nears: { x: 0, v: 0 }, over: 0, ax: new Float64Array(3) });
    this.neck = chain(F.neck, true); this.tail = chain(F.tail, false);
    // (the bones this changes, and what the clip last gave each)
    this.mine = [...new Set([...this.neck.at, ...this.tail.at, this.hips.length ? this.pelvis : -1])].filter((i) => i >= 0).map((i) => nodes[i]).concat(this.hips); this.kept = new Float64Array(this.mine.length * 4);
    // (how long each is, stretched out)
    for (const X of [this.neck, this.tail]) { let l = 0; for (let i = 1; i < X.at.length; i++) l += nodes[X.at[i]].position.length(); X.long = l + X.pts.reduce((m, f) => (f.j === X.at.length - 1 && nodes[X.at[f.j]] === nodes[f.n] ? Math.max(m, Math.hypot(f.x, f.y, f.z)) : m), 0); }
    this.lean = { pitch: 0, roll: 0, lift: 0, along: 0, side: 0, help: 0 }; this.ease = {}; for (const q in this.lean) this.ease[q] = { x: 0, v: 0 }; this.back = 0; this.help = 0; this.bow = 0; this.bowed = { x: 0, v: 0 }; this.fresh = true; this.first = true; this.wait = 0; this.now = null; this.bent = false; this.afloat = 0; this.gap = 0; this.x = this.z = NaN;
    this.keep();
    // (from now on the clip's own values go back on before each new pose is worked out, and are kept again after it)
    const pose = B.pose; B.pose = (o) => { this.give(); pose.call(B, o); this.keep(); this.fresh = true; };
  }
  keep() { const K = this.kept; this.mine.forEach((b, i) => { const q = b.quaternion; K[i * 4] = q.x; K[i * 4 + 1] = q.y; K[i * 4 + 2] = q.z; K[i * 4 + 3] = q.w; }); this.bent = false; }
  give() { if (!this.bent) return; const K = this.kept; this.mine.forEach((b, i) => b.quaternion.set(K[i * 4], K[i * 4 + 1], K[i * 4 + 2], K[i * 4 + 3])); this.bent = false; }
  // where the clip has every bone it needs, in the rig's own frame (its feet's plane, in the model's own size)
  bones() {
    const { nodes, up, q, p } = this;
    for (let i = 0; i < nodes.length; i++) {
      const o = nodes[i], a = o.quaternion, b = o.position, u = up[i]; t4[0] = a.x; t4[1] = a.y; t4[2] = a.z; t4[3] = a.w;
      if (u < 0) { q.set(t4, i * 4); p[i * 3] = b.x; p[i * 3 + 1] = b.y; p[i * 3 + 2] = b.z; continue; }
      mul(q, i * 4, q, u * 4, t4, 0); const v = turn(q, u * 4, b.x, b.y, b.z); p[i * 3] = p[u * 3] + v[0]; p[i * 3 + 1] = p[u * 3 + 1] + v[1]; p[i * 3 + 2] = p[u * 3 + 2] + v[2];
    }
  }
}

const LIES = { Sleep: 1, Curl: 1, Death: 1 };
const cu = new Float64Array(16), cy = new Float64Array(16), fu = new Float64Array(64), fy = new Float64Array(64), fc = new Float64Array(64), fl = new Float64Array(64), fj = new Int32Array(64);

// what a mouth meets at a spot: the ground, or the water over it. The water's level is read between the land's squares, and counts only where
// most of the squares round the spot hold water (beside a stream on a ledge above it, it is not under water)
export const mouthGround = (L, ground = L.heightAt) => (x, z) => {
  const n = L.n, W = L.water, h = ground(x, z), fx = clamp((x + L.world / 2) / L.cell - 0.5, 0, n - 1.001), fz = clamp((z + L.world / 2) / L.cell - 0.5, 0, n - 1.001), i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, c = j * n + i;
  let s = 0, k = 0, w = W[c]; if (w === w) { const q = (1 - u) * (1 - v); s += q; k += q * w; } w = W[c + 1]; if (w === w) { const q = u * (1 - v); s += q; k += q * w; } w = W[c + n]; if (w === w) { const q = (1 - u) * v; s += q; k += q * w; } w = W[c + n + 1]; if (w === w) { const q = u * v; s += q; k += q * w; }
  const dry = h > L.sea ? h : L.sea; return s > 0.3 && k / s > dry ? dry + (k / s - dry) * smooth(0.3, 0.6, s) : dry;
};

export function makeStance({ L, ground: ground0 = L.heightAt, bed: bed0 }) {
  // (one that stands on something else than the ground, taming.js lead `floor`: a hanging bridge's boards. For as long as it is held, that is its ground)
  let floor = null; const ground = (x, z) => (floor !== null ? floor(x, z) : null) ?? ground0(x, z), bed = (x, z, hip) => (floor !== null ? floor(x, z) : null) ?? bed0(x, z, hip), level = (x, z) => (floor !== null ? floor(x, z) : null) ?? L.heightAt(x, z);
  const models = new Map(), rigs = new WeakMap(), top = mouthGround(L, ground);
  const rigOf = (B) => { let R = rigs.get(B); if (R === undefined) { let F = models.get(B.M); if (F === undefined) models.set(B.M, F = measureModel(B.M)); rigs.set(B, R = F ? new Rig(B, F) : null); } return R; };
  // how much of it is lying down in the pose it is in, 0..1
  const lyingIn = (B, p) => { let w = 0; for (const c of [p.a, p.b]) if (c) w += c.w * (LIES[c.clip] || (c.clip === 'LieDown' && B.M.clips.LieDown ? smooth(0.3, 0.95, c.t / B.M.clips.LieDown.duration) : 0)); return clamp(w, 0, 1); };

  // 1. THE BODY
  const L1 = { pitch: 0, roll: 0, lift: 0, along: 0, side: 0 }, sh = { along: 0, across: 0, ends: 0 }, mo = { along: 0, across: 0 };
  function lean(R, B, a, yaw, dt, lying, down) {
    const F = R.F, s = B.s, pace = (PACE.lean + PACE.perMetre * F.len * s) * (0.8 + 0.4 * own(a.id)), T = R.first ? Infinity : dt, S = Math.sin(yaw), C = Math.cos(yaw);
    // (the ground where it will be by the time its lean has followed; `mid`, the middle of its feet)
    const on = a.v > 0.15 && T !== Infinity ? a.v * pace : 0, x0 = a.x + S * on, z0 = a.z + C * on, hip = F.hip * s, m = F.mid * s, d = (F.half + (LIE.along * F.len - F.half) * lying) * s, w = (F.w + (LIE.across * F.len - F.w) * lying) * s, x = x0 + S * m, z = z0 + C * m;
    const o = bed(x0, z0, hip), g = bed(x, z, hip), legs = F.four ? LEAN.four : LEAN.two; for (const q in sh) sh[q] = legs[q] + (LEAN.lying[q] - legs[q]) * lying; sh.along += (1 - sh.along) * R.bow; for (const q in mo) mo[q] = MOST[q] + (LAID[q] - MOST[q]) * lying;
    if (F.four) {
      const fl = bed(x + S * d + C * w, z + C * d - S * w, hip) - g, fr = bed(x + S * d - C * w, z + C * d + S * w, hip) - g, hl = bed(x - S * d + C * w, z - C * d - S * w, hip) - g, hr = bed(x - S * d - C * w, z - C * d + S * w, hip) - g;
      leanOf(L1, (fl + fr) / 2, (hl + hr) / 2, d, (fl + hl) / 2, (fr + hr) / 2, w, sh, mo);
    } else leanOf(L1, bed(x + S * d, z + C * d, hip) - g, bed(x - S * d, z - C * d, hip) - g, d, bed(x + C * w, z - S * w, hip) - g, bed(x - C * w, z + S * w, hip) - g, w, sh, mo);
    // (where the neck or the tail cannot bend as far as it would have to, the body helps: on four legs the whole of it, on two its back, at the hips)
    const M = R.lean, E = R.ease; M.help = follow(E.help, R.help * down, T, pace); if (F.four) L1.pitch = bound(L1.pitch + R.help, mo.along);
    // (lying, its belly is on the ground: on the top of a rise it is not let down into it. Then from its feet's middle to the rig's own point)
    if (lying > 0 && L1.lift < 0) L1.lift *= 1 - lying; L1.lift += g - o - Math.tan(L1.pitch) * m;
    for (const q in L1) M[q] = follow(E[q], q === 'along' || q === 'side' ? L1[q] : L1[q] * down, T, pace);
    // (a two-legged animal's back: turned at the hips to keep only BACK of the lean, the legs turned back to where they were; with its head down
    // at the ground it leans as the ground does)
    R.back = F.hips.length ? M.pitch * (1 - BACK) * (1 - lying) * (1 - R.bow) - M.help : 0;
    // (positive x: nose down; three.js's own angles: heading, then along, then across)
    B.o.rotation.order = 'YXZ'; B.o.rotation.set(-M.pitch, yaw, M.roll);
    // (from the land's own height to the ground's as it is drawn; one afloat stays at the water's height, unless the ground drawn there is higher)
    // (and not in a hop: the ground far off is drawn coarser, and changes under a standing animal as the eye comes near. By more than its
    // legs are long, the eye has jumped there: at once)
    const under0 = ground(a.x, a.z), wet = R.afloat = smooth(0.05, 0.3, (a.y - level(a.x, a.z)) / hip), gap = (under0 + wet * Math.max(0, a.y - under0) - a.y) * down, off = Math.abs(gap - R.gap), hop = T === Infinity || off > hip ? Infinity : (SETTLE + a.v + 4 * off) * dt;
    R.gap += clamp(gap - R.gap, -hop, hop); B.o.position.set(a.x, a.y + M.lift + R.gap, a.z);
  }

  // 2, 3. A NECK OR A TAIL: `line` how it is bent, on the pose the clip gives. ahead: +1 a neck, -1 a tail
  const g0 = new Float64Array(5), gu = new Float64Array(5); let gn = 0, gs = 0;
  const under = (u, i) => { let k = 1; while (k < gn - 1 && u > gu[k]) k++; const t = (u - gu[k - 1]) / (gu[k] - gu[k - 1]); return g0[k - 1] + (g0[k] - g0[k - 1]) * t + gs * fl[i]; };
  function limb(R, B, X, yaw, ahead, dt, meets, lim, id, down, falls) {
    const { q, p } = R, n = X.at.length, s = B.s, o = B.o; if (!n || !X.pts.length) return;
    rq[0] = o.quaternion.x; rq[1] = o.quaternion.y; rq[2] = o.quaternion.z; rq[3] = o.quaternion.w;
    // (a point of the rig's own frame out into the world, by way of the hips' turn)
    const cb = Math.cos(R.back), sb = Math.sin(R.back), py = p[R.pelvis * 3 + 1], pz = p[R.pelvis * 3 + 2];
    const out = (x, y, z) => { if (R.back) { const Y = y - py, Z = z - pz; y = py + Y * cb - Z * sb; z = pz + Y * sb + Z * cb; } const v = turn(rq, 0, x * s, y * s, z * s); v[0] += o.position.x; v[1] += o.position.y; v[2] += o.position.z; return v; };
    // (which way it points, over the ground, from its root to its end; one curled over itself still counts as mostly fore and aft)
    const i0 = X.at[0], iE = X.at[n - 1]; let v = out(p[i0 * 3], p[i0 * 3 + 1], p[i0 * 3 + 2]); const x0 = v[0], z0 = v[2]; v = out(p[iE * 3], p[iE * 3 + 1], p[iE * 3 + 2]);
    let dx = v[0] - x0, dz = v[2] - z0; const long = 0.3 * R.F.hip * s; dx += Math.sin(yaw) * ahead * long; dz += Math.cos(yaw) * ahead * long; const dl = Math.hypot(dx, dz) || 1; dx /= dl; dz /= dl;
    for (let i = 0; i < n; i++) { const k = X.at[i] * 3; v = out(p[k], p[k + 1], p[k + 2]); cu[i] = (v[0] - x0) * dx + (v[2] - z0) * dz; cy[i] = v[1]; }
    let far = 0, low = Infinity; const K = X.pts.length;
    for (let i = 0; i < K; i++) {
      const f = X.pts[i], b = f.n, w = turn(q, b * 4, f.x, f.y, f.z), a = p[b * 3] + w[0], y = p[b * 3 + 1] + w[1], c = p[b * 3 + 2] + w[2]; fc[i] = y * s; if (fc[i] < low) low = fc[i]; fj[i] = f.j;
      v = out(a, y, c); fu[i] = (v[0] - x0) * dx + (v[2] - z0) * dz; fy[i] = v[1]; fl[i] = (v[2] - z0) * dx - (v[0] - x0) * dz; if (fu[i] > far) far = fu[i];
    }
    // (the ground along that line, at its root, half way, at its end and a little beyond; and across that line, its slope under the body)
    gn = 4; for (let i = 0; i < gn; i++) { gu[i] = far * [0, 0.5, 1, 1.35][i]; g0[i] = meets(x0 + dx * gu[i], z0 + dz * gu[i]); }
    { const S = Math.sin(yaw), C = Math.cos(yaw); gs = R.lean.along * (dx * C - dz * S) - R.lean.side * (dx * S + dz * C); }
    const air = airOf(R, B); X.near = follow(X.nears, onGround(low, 2 * air) * falls, R.first ? Infinity : dt, PACE.near);
    const up = Math.min(lim.most, lim.up * X.sum), least = Math.min(lim.least, lim.down * X.sum), all = down * reach(n, cu, cy, X.w, K, fu, fy, fj, fc, under, air, X.near, up, least, X.long * s, X.phi);
    const want = all < 0 ? bound(all, least, 0.7) : bound(all, up, 0.7); X.over = Math.max(0, all - 0.85 * up);
    X.phi = follow(X.ease, want, R.first ? Infinity : dt, (want > X.phi ? PACE.up : PACE.back) * (0.8 + 0.4 * own(id, ahead + 3)));
    // (the axis it bends about, level and square to that line, in the rig's own frame before the hips' turn)
    t4[0] = -rq[0]; t4[1] = -rq[1]; t4[2] = -rq[2]; t4[3] = rq[3]; const w = turn(t4, 0, -dz, 0, dx); X.ax[0] = w[0]; X.ax[1] = R.back ? w[1] * cb + w[2] * sb : w[1]; X.ax[2] = R.back ? w[2] * cb - w[1] * sb : w[2];
  }
  // a bone turned by an angle about an axis given in the rig's frame (its parent's turn there: q[u])
  function twist(R, node, u, ax, ang) {
    if (u >= 0) { t4[0] = -R.q[u * 4]; t4[1] = -R.q[u * 4 + 1]; t4[2] = -R.q[u * 4 + 2]; t4[3] = R.q[u * 4 + 3]; ax = turn(t4, 0, ax[0], ax[1], ax[2]); }
    const h = ang / 2, k = Math.sin(h), Q = node.quaternion; t4[0] = ax[0] * k; t4[1] = ax[1] * k; t4[2] = ax[2] * k; t4[3] = Math.cos(h); u4[0] = Q.x; u4[1] = Q.y; u4[2] = Q.z; u4[3] = Q.w;
    const o = ZERO; mul(o, 0, t4, 0, u4, 0); Q.set(o[0], o[1], o[2], o[3]);
  }
  // LOOKING: the neck's joints turned from the clip's pose so that its face points at a spot. Joint i, and all beyond it, is turned in the rig's frame by g(i): up by
  // its share of the tilt, then round by its share of the turn; so its own bone takes what is new since the joint before it
  const g1 = new Float64Array(4), g2 = new Float64Array(4), d4 = new Float64Array(4), h4 = new Float64Array(4), k4 = new Float64Array(4);
  const roundUp = (o, round, up) => { const cy = Math.cos(round / 2), sy = Math.sin(round / 2), cx = Math.cos(up / 2), sx = -Math.sin(up / 2); o[0] = cy * sx; o[1] = sy * cx; o[2] = -sy * sx; o[3] = cy * cx; };
  function aim(R, B, look, dt) {
    const X = R.neck, F = R.F, n = X.at.length, q = R.q, o = B.o, iE = X.at[n - 1]; if (!F.face || iE < 0) return; let A = R.aim; if (!A) { if (!look) return; A = R.aim = { on: { x: 0, v: 0 }, at: { x: 0, v: 0 }, el: { x: 0, v: 0 }, round: 0, up: 0, side: 0, hx: null, hy: 0, hz: 0 }; }
    const f = turn(q, iE * 4, F.face[0], F.face[1], F.face[2]), r0 = Math.atan2(f[0], f[2]), u0 = Math.asin(clamp(f[1], -1, 1)), pace = Math.min(TURN.pace.most, TURN.pace.from + TURN.pace.perMetre * F.len * B.s) * (0.85 + 0.3 * own(R.a ? R.a.id : 0, 7));
    if (look) {
      // (from where its head was a moment ago, turned as it was, in its own frame)
      if (A.hx === null) { A.hx = R.p[iE * 3]; A.hy = R.p[iE * 3 + 1]; A.hz = R.p[iE * 3 + 2]; }
      const Q = o.quaternion; t4[0] = -Q.x; t4[1] = -Q.y; t4[2] = -Q.z; t4[3] = Q.w; const v = turn(t4, 0, look.x - o.position.x, look.y - o.position.y, look.z - o.position.z), x = v[0] - A.hx * B.s, y = v[1] - A.hy * B.s, z = v[2] - A.hz * B.s; let a = Math.atan2(x, z);
      // (someone who goes round behind it is watched over the same shoulder a little longer: its head does not swing from side to side)
      if (Math.abs(a) > Math.PI - TURN.behind && A.side && Math.sign(a) !== A.side) a = A.side * Math.PI; A.side = Math.sign(a);
      const T = A.on.x < 1e-3 ? Infinity : dt; follow(A.at, a, T, pace); follow(A.el, Math.atan2(y, Math.hypot(x, z)), T, pace);
    }
    follow(A.on, look ? smooth(0.15, 0.85, look.up) : 0, dt, pace); if (!look && A.on.x < 1e-3) { R.aim = null; return; }
    // (its clip goes on, and may sway its head about: that is taken off as it comes, or it would look away again and again. When it has looked enough, the turn it has then goes out)
    if (look) { A.round = bound(A.at.x - r0, Math.min(TURN.most, TURN.joint * (n - 1 + TURN.head)), 0.75); A.up = clamp(A.el.x - u0, -TURN.down, TURN.up); } const on = A.on.x, round = on * A.round, up = on * A.up, rise = on * TURN.rise;
    let s = 0; g1.fill(0); g1[3] = 1; const all = n - 1 + TURN.head;
    for (let i = 0; i < n; i++) {
      const head = i === n - 1; s += head ? TURN.head : 1; const u = R.up[X.at[i]], node = R.nodes[X.at[i]], b = node.quaternion;
      // (the neck rises, evenly; the head alone tips to look up or down)
      roundUp(g2, round * s / all, head ? up : rise * (i + 1) / Math.max(1, n - 1)); k4[0] = -g1[0]; k4[1] = -g1[1]; k4[2] = -g1[2]; k4[3] = g1[3]; mul(d4, 0, k4, 0, g2, 0); g1.set(g2);
      h4[0] = b.x; h4[1] = b.y; h4[2] = b.z; h4[3] = b.w; if (u >= 0) { mul(k4, 0, q, u * 4, h4, 0); mul(h4, 0, d4, 0, k4, 0); k4[0] = -q[u * 4]; k4[1] = -q[u * 4 + 1]; k4[2] = -q[u * 4 + 2]; k4[3] = q[u * 4 + 3]; mul(d4, 0, k4, 0, h4, 0); b.set(d4[0], d4[1], d4[2], d4[3]); } else { mul(k4, 0, d4, 0, h4, 0); b.set(k4[0], k4[1], k4[2], k4[3]); }
    }
    R.bent = true; R.bones(); A.hx = R.p[iE * 3]; A.hy = R.p[iE * 3 + 1]; A.hz = R.p[iE * 3 + 2];
  }
  const SIDE = [1, 0, 0];
  function bend(R, X) { if (Math.abs(X.phi) < 1e-4) return; for (let i = 0; i < X.at.length; i++) twist(R, R.nodes[X.at[i]], R.up[X.at[i]], X.ax, X.w[i] * X.phi); R.bent = true; }

  function set(R, B, a, yaw, now, lying, down, look = null) {
    let dt = R.now === null ? Infinity : now - R.now; if (dt < 0 || dt > 1 || Math.hypot(a.x - R.x, a.z - R.z) > JUMP.by + JUMP.speed * dt) { dt = Infinity; R.first = true; } R.now = now; R.x = a.x; R.z = a.z; R.wait += dt;
    // (the bends go on a pose once: a rig posed every few frames is bent as often)
    const fresh = R.fresh || dt === Infinity; if (fresh) { R.give(); R.bones(); R.bow = follow(R.bowed, onGround(lowest(R, R.neck) * B.s, 3 * airOf(R, B)), R.first ? Infinity : R.wait, PACE.near); }
    lean(R, B, a, yaw, dt, lying, down); if (!fresh) return; if (look || R.aim) aim(R, B, look, R.first ? Infinity : R.wait);
    limb(R, B, R.neck, yaw, 1, R.wait, top, BEND.neck, a.id, down, 1);
    // (afloat, its tail trails in the water: it does not reach down for the bed)
    limb(R, B, R.tail, yaw, -1, R.wait, ground, BEND.tail, a.id, down, 1 - R.afloat);
    R.help = clamp(0.9 * (R.lean.help + R.neck.over - R.tail.over), -HELP, HELP);
    if (Math.abs(R.back) > 1e-4) { twist(R, R.nodes[R.pelvis], R.up[R.pelvis], SIDE, R.back); for (const h of R.hips) twist(R, h, R.pelvis, SIDE, -R.back); R.bent = true; }
    bend(R, R.neck); bend(R, R.tail); R.fresh = false; R.first = false; R.wait = 0;
  }
  const airOf = (R, B) => clamp(AIR * R.F.hip * B.s, 0.05, 0.45);
  // (the lowest of a neck's or a tail's points in the clip, over a flat ground, in the model's own size)
  function lowest(R, X) { let l = Infinity; for (const f of X.pts) { const y = R.p[f.n * 3 + 1] + turn(R.q, f.n * 4, f.x, f.y, f.z)[1]; if (y < l) l = y; } return l; }
  return {
    hold(B, a, yaw, p, now, look = null) {
      const R = rigOf(B); if (!R) return; R.a = a; R.yaw = yaw;
      // (a flyer: as it stands on the ground; in the air, not at all)
      floor = a.led?.floor || null; set(R, B, a, yaw, now, p ? lyingIn(B, p) : 0, a.fly && p ? 1 - smooth(0, 1, p.alt || 0) : 1, look); floor = null;
    },
    // (dead: it lies along the slope where it fell, as its Death clip lays it down)
    dead(B, now, t) { const R = rigs.get(B); if (!R || !R.a) return; const still = { id: R.a.id, x: R.a.x, y: R.a.y, z: R.a.z, v: 0 }; set(R, B, still, R.yaw, now, smooth(0.2, 0.9, t), 1); },
    // (what it is doing with one, for the rigs that check it)
    of: (B) => rigs.get(B),
  };
}
