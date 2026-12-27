// THE THROWING NET: four ropes, by hand. Held and thrown as the spear is (weapons.js: aim, let go); it opens in the air, comes down over an animal, its middle on the back and its rim on the ground, and the animal goes
// down under it and tugs. How long, and what it does meanwhile, is the island's own to say (labs/ecosystem-rt/tame.js, "under a net"); how a net falls and lies is netsum.js's; this throws it, draws it, and brings it back.
// One that runs from you eats out of your hand under it; nobody is hurt by it. A bigger one shakes it off. It is never lost and never doubled: from the frame it leaves the pack it is one of `list`, and out of `list` on the
// frame it is on its way into the pack; a page shut meanwhile has it lying where it was, or would have come down.
//   const N = makeNets(G, had, { K })           had: [[x, z] ...] the nets that lay about when the game was saved
//   N.throw({ from, at, d, per })               points, metres      N.says(a) -> the word under the sight for that animal, or ''
//   N.step(dt), N.plain(held)                   held: the net just thrown is still counted in the pack      N.more: its signs (gather.js)
import * as THREE from 'three';
import { makeNet, NET } from './netsum.js?v=1';
import { launch, step as fly, speedFor } from './flight.js?v=2';
import { ropeStuff } from './rope.js?v=1';
import { NETTED } from './quality.js?v=16';
import { count } from '../../labs/holo-ui/logic.js?v=9';

const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), V = new THREE.Vector3(), Q = new THREE.Quaternion(), ease = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };
// STAND-INS: seconds the last of its way takes, to over the middle of the back, and so many metres above it; metres its middle may be to a side of an animal and still come down over it, and how near it falls beside one that then has it over it; seconds a big one takes to shake it off; how near you stand to take it up
const OVER = { side: 0.75, beside: 1.5, high: 1.5, comes: 0.26, clear: 0.42, shakes: 1.6, reach: 1.5, off: 2.2, seen: 70, deep: 0.8 };

// THE ROPES OF IT AS THEY ARE DRAWN: three-sided, all in one mesh, laid afresh while it moves
function netMesh(N) {
  const E = N.edges.length / 2, g = new THREE.BufferGeometry(), p = new Float32Array(E * 18), n = new Float32Array(E * 18), uv = new Float32Array(E * 12), idx = []; for (let e = 0; e < E; e++) { const b = e * 6; for (let k = 0; k < 3; k++) { const l = (k + 1) % 3; idx.push(b + k, b + l, b + 3 + k, b + 3 + k, b + l, b + 3 + l); } for (let k = 0; k < 6; k++) { uv[(b + k) * 2] = (k > 2 ? 2 * N.r / (N.n - 1) : 0) / 0.085; uv[(b + k) * 2 + 1] = (k % 3) / 3; } }
  const dyn = (a) => new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage); g.setAttribute('position', dyn(p)); g.setAttribute('normal', dyn(n)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), N.r * 1.7); const m = new THREE.Mesh(g, ropeStuff()); m.castShadow = m.receiveShadow = true; m.name = 'net'; const C = [1, -0.5, -0.5], S = [0, 0.866, -0.866];
  m.lay = () => {
    const P = N.p; for (let e = 0; e < E; e++) {
      const a = N.edges[e * 2] * 3, b = N.edges[e * 2 + 1] * 3, r = e < N.rim ? NET.rim : NET.thick; let dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]; const l = Math.hypot(dx, dy, dz) || 1e-6; dx /= l; dy /= l; dz /= l; let ux, uy, uz; if (Math.abs(dy) < 0.9) { ux = -dy * dx; uy = 1 - dy * dy; uz = -dy * dz; } else { ux = 1 - dx * dx; uy = -dx * dy; uz = -dx * dz; } const w = Math.hypot(ux, uy, uz) || 1; ux /= w; uy /= w; uz /= w; const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux;
      for (let k = 0; k < 3; k++) { const x = ux * C[k] + vx * S[k], y = uy * C[k] + vy * S[k], z = uz * C[k] + vz * S[k]; for (const [o, c, s] of [[0, a, -1], [9, b, 1]]) { const j = e * 18 + o + k * 3; p[j] = P[c] + x * r + dx * s * r * 0.6; p[j + 1] = P[c + 1] + y * r + dy * s * r * 0.6; p[j + 2] = P[c + 2] + z * r + dz * s * r * 0.6; n[j] = x; n[j + 1] = y; n[j + 2] = z; } }
    } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; const q = N.middle(); g.boundingSphere.center.set(q[0], q[1], q[2]);
  }; m.gone = () => { m.removeFromParent(); g.dispose(); }; return m;
}

// WHAT IT LIES ON: an animal as round pieces from bone to bone, as thick as its own skin is there: measured once for each model, as it stands, from the skin itself
const LINES = [['pelvis', 'chest'], ['chest', 'neck_1'], ['neck_1', 'neck_3'], ['neck_3', 'head'], ['pelvis', 'tail_2'], ['tail_2', 'tail_4'], ['tail_4', 'tail_7'], ['L_thigh', 'L_shin'], ['R_thigh', 'R_shin']], /* (these are only told apart from the rest: the lower legs, the arms and the jaw hold no net up) */ SMALL = ['L', 'R'].flatMap((s) => [[s + '_shin', s + '_foot'], [s + '_foot', s + '_toes'], ['arm_' + s + '_up', 'arm_' + s + '_lo'], ['arm_' + s + '_lo', 'arm_' + s + '_hand'], ['arm_' + s + '_lo', 'arm_' + s + '_lo']]).concat([['head', 'head'], ['tail_7', 'tail_8']]), thick = new Map(), boneOf = new WeakMap();
const bonesOf = (B) => { let m = boneOf.get(B); if (!m) { m = {}; B.o.traverse((o) => { if (o.isBone) m[o.name] = o; }); boneOf.set(B, m); } return m; };
function linesOf(B) {
  const b = bonesOf(B), name = B.M.name || B.M; let R = thick.get(name); const have = (R ? LINES : [...LINES, ...SMALL]).filter(([p, q]) => b[p] && b[q]), at = (o) => o.getWorldPosition(new THREE.Vector3()).toArray(), L = have.map(([p, q]) => ({ a: at(b[p]), b: at(b[q]), o: b[p], slim: /^(neck|tail)_/.test(p) }));
  if (!R) {
    const far = L.map(() => []), off = L.map(() => new THREE.Vector3()); for (const o of B.meshes) { const P = o.geometry.attributes.position; if (!o.isSkinnedMesh) continue; const every = Math.max(1, Math.floor(P.count / 1600)); for (let k = 0; k < P.count; k += every) { V.fromBufferAttribute(P, k); o.applyBoneTransform(k, V); V.applyMatrix4(o.matrixWorld); let best = Infinity, w = 0, by = null; L.forEach((c, i) => { const x = c.b[0] - c.a[0], y = c.b[1] - c.a[1], z = c.b[2] - c.a[2], l = x * x + y * y + z * z || 1, t = clamp(((V.x - c.a[0]) * x + (V.y - c.a[1]) * y + (V.z - c.a[2]) * z) / l), q = [V.x - c.a[0] - x * t, V.y - c.a[1] - y * t, V.z - c.a[2] - z * t], d = Math.hypot(...q); if (d < best) { best = d; w = i; by = q; } }); far[w].push(by); } }
    // (the middle of the body there, and not the bone, which lies along its back or its belly)
    L.forEach((c, i) => { for (const q of far[i]) for (let k = 0; k < 3; k++) off[i].setComponent(k, off[i].getComponent(k) + q[k] / far[i].length); });
    R = far.map((f, i) => { const d = f.map((q) => Math.hypot(q[0] - off[i].x, q[1] - off[i].y, q[2] - off[i].z)).sort((p, q) => p - q); return { r: (d[Math.floor(d.length * 0.93)] || 0.05) / B.s, off: off[i].divideScalar(B.s).applyQuaternion(L[i].o.getWorldQuaternion(new THREE.Quaternion()).invert()) }; }); L.length = R.length = LINES.filter(([p, q]) => b[p] && b[q]).length; thick.set(name, R);
  }
  L.forEach((c, i) => { c.ra = c.rb = R[i].r * B.s * (c.slim ? 0.84 : 1) + 0.02; V.copy(R[i].off).multiplyScalar(B.s).applyQuaternion(c.o.getWorldQuaternion(Q)); for (const e of [c.a, c.b]) { e[0] += V.x; e[1] += V.y; e[2] += V.z; } }); return L;
}

export function makeNets(G, had = [], { K }) {
  const { scene, me, isle, carry, gather, sounds } = G, T = isle.tame, list = [], heightAt = isle.heightAt, wetAt = (x, z) => Math.max(0, isle.waterDepthAt?.(x, z) || 0), ground = (x, z) => heightAt(x, z) + wetAt(x, z); let nr = 1, told = 0; const play = (n, at, o) => sounds.play(n, { at, ...o });
  const add = (o) => { const N = makeNet({ n: NETTED.value }), n = { k: nr++, s: 'lie', t: 0, still: 0, N, m: netMesh(N), x: 0, z: 0, id: 0, ...o }; scene.add(n.m); list.push(n); return n; }, gone = (n) => { const i = list.indexOf(n); if (i >= 0) list.splice(i, 1); n.m.gone(); };
  for (const q of Array.isArray(had) ? had : []) if (Array.isArray(q) && Number.isFinite(q[0]) && Number.isFinite(q[1])) { const n = add({ x: q[0], z: q[1] }); n.N.lay(q[0], q[1], ground); n.m.lay(); }
  const bodyOf = (id) => { const B = isle.bodies.get(id)?.body; return B && B.o.visible ? B : null; }, yours = (id) => !!T.of(id)?.tame, holds = (a) => T.holds({ ...a, swim: a.swims || a.air > 0.4 }), at = (n) => V.set(...n.N.middle()).clone(), beastOf = (id, n) => isle.near(n.x, n.z, 14, 'animals').animals.find((a) => a.id === id) || null;
  // (how far a place is from an animal's body, along the ground)
  const beside = (a, x, z) => { const s = Math.sin(a.heading), c = Math.cos(a.heading), l = clamp((x - a.x) * s + (z - a.z) * c, -a.half, a.half); return Math.hypot(x - a.x - s * l, z - a.z - c * l) - a.wide / 2; };
  const nearestTo = (x, z, r) => { let b = null, bd = r; for (const a of isle.near(x, z, r + 3, 'animals').animals) { if (yours(a.id) || a.led || a.kg < T.rules.net.least || list.some((n) => n.id === a.id && n.s === 'over')) continue; const d = beside(a, x, z); if (d < bd) { bd = d; b = a; } } return b; };

  // ---- thrown ----
  function thrown({ from, at: to, d, per }) { const F = launch({ from, at: to, per, d, r: 0.12 }), n = add({ s: 'fly', F, turn: 0, aim: [...to] }); n.x = to[0]; n.z = to[2]; n.N.open(F.p, F.v, 0, 0); n.m.lay(); play('net opens', V.set(...from).clone()); return n; }
  // over an animal: the island says whether it holds it
  function over(n, a) {
    n.id = a.id; n.air = n.t; n.t = 0; n.still = 0; n.down = { p: [...n.F.p], v: [...n.F.v], t: 0 }; const why = holds(a); if (why) { n.s = 'slide'; n.side = Math.sign((me.pos.x - a.x) * Math.cos(a.heading) - (me.pos.z - a.z) * Math.sin(a.heading)) || 1; n.why = why; if (why === 'big') carry.word('Too big for a net'); return; }
    n.s = 'over'; n.sure = n.held = false; n.meat = !!a.meat; n.name = a.name; T.net(a.id);
  }
  const falls = (n, v = n.F ? n.F.v.map((q) => q * 0.25) : [0, 0, 0]) => { n.s = 'fall'; n.t = 0; n.still = 0; n.N.let(v); };
  T.on((e) => {
    const n = e.what === 'netted' || e.what === 'net off' || e.what === 'no net' || e.what === 'lost' ? list.find((q) => q.id === e.id && q.s === 'over') : null; if (!n) return;
    if (e.what === 'netted') { n.sure = true; if (told < 3) { told++; const o = T.offers(n.x, n.z, 8).find((q) => q.id === n.id); carry.tell(n.meat ? 'It is held for a moment, and it cannot bite' : o && !o.eats && (o.may || o.why === 'net') ? (count(carry.inv, 'berries') ? 'It lies there for a while. Hold out berries to it' : 'It lies there for a while. With berries it would come to trust you') : 'It lies there for a while'); } }
    else { n.s = 'off'; n.t = 0; n.still = 0; if (e.what === 'net off' && e.why === 'free') carry.word('It has wriggled free'); }
  });

  // ---- each frame ----
  let caps = null; function capsOf(n) { const B = bodyOf(n.id); if (!B) return (n.caps = null); const L = linesOf(B); if (n.caps && n.caps.length === L.length) n.caps.forEach((c, i) => { c.a = L[i].a; c.b = L[i].b; }); else n.caps = L; return n.caps; }
  function step(dt) {
    if (!(dt > 0)) return;
    for (const n of [...list]) {
      n.t += dt; const N = n.N, far = Math.hypot(n.x - me.pos.x, n.z - me.pos.z); n.m.visible = far < OVER.seen * 1.6;
      if (n.s === 'fly') {
        const W = K.world(n.F, dt); for (const a of W.animals) if (yours(a.id)) a.not = true; const h = fly(n.F, dt, W), p = n.F.p; n.turn += dt * 2.6; N.open(p, n.F.v, n.t, n.turn); n.m.lay(); let a = h?.what === 'animal' ? h.animal : null; if (a && a.kg < T.rules.net.least) a = null;
        // (above one's back, or come down beside it, it is over it)
        if (!a && n.t > 0.12) for (const q of W.animals) if (!q.not && !(q.kg < T.rules.net.least) && beside(q, p[0], p[2]) < OVER.side - q.wide / 2 + 0.2 && p[1] - q.y < backOf(q) + OVER.high && (n.F.v[1] < 0 || h)) { a = q; break; } if (!a && h) a = nearestTo(p[0], p[2], OVER.beside);
        n.x = p[0]; n.z = p[2]; if (a) over(n, a); else if (h || n.t > 4) falls(n); else { n.x = n.aim[0]; n.z = n.aim[2]; } continue;
      }
      if (n.s === 'home') { const k = clamp(n.t / 0.45); me.c.bones.WristR.getWorldPosition(V); N.gather([V.x, V.y, V.z], ease(k)); n.m.lay(); if (k >= 1) gone(n); continue; }
      if (n.s === 'lie' && n.still > 0.5) continue; if (far > OVER.seen) { if (n.s !== 'over') { n.s = 'lie'; } else if (!T.under(n.id) && n.t > 3) { n.s = 'off'; n.t = 0; } continue; }
      const L = n.s === 'over' || n.s === 'slide' || n.s === 'off' ? capsOf(n) : null; let hold = null, push = null, tug = 0;
      // (the last of its way: over the middle of its back, also when that one has just begun to run; and there it is let go)
      if (n.down) { const D = n.down, k = (D.t += dt) / OVER.comes, c = L && L[0], w = ease(k), p = c ? c.a.map((v, i) => { const m = v * 0.45 + c.b[i] * 0.55 + (i === 1 ? c.ra + OVER.clear : 0), q = D.p[i] + D.v[i] * D.t; return q + (m - q) * (i === 1 ? ease(k * 1.9) : w); }) : D.p; if (c && k < 1) { n.turn += dt * 2.6; N.open(p, D.v, n.air + D.t, n.turn); n.m.lay(); n.x = p[0]; n.z = p[2]; continue; } n.down = null; N.let(D.v.map((v) => v * 0.4)); if (L) N.above(L); play('net lands', at(n)); }
      if (n.s === 'over') { if (L) hold = L[0].a.map((v, i) => (v * 0.45 + L[0].b[i] * 0.55)); if (T.under(n.id)) n.held = true; if (n.held ? !T.under(n.id) : n.t > 5) { n.s = 'off'; n.t = 0; } tug = T.tug(n.id); if (tug > 0.6 && !(n.tugged > 0)) { n.tugged = 0.5; play('net tugs', at(n)); play('rope tight', at(n), { k: 0.45 }); } n.tugged -= dt; }
      else if (n.s === 'slide' && L) { const a = beastOf(n.id, n), h = a ? a.heading : 0; if (n.t > OVER.shakes) push = [Math.cos(h) * 11 * n.side, -Math.sin(h) * 11 * n.side]; } else if (n.s === 'off') push = [0, 0];
      N.step(dt, { ground, caps: L || [], hold, push, tug: tug > 0.3 ? tug * 0.05 : 0 }); n.m.lay(); const q = N.middle(); n.x = q[0]; n.z = q[2];
      // (off the animal, it lies there till it is still)
      if (n.s === 'off' || n.s === 'slide') { const a = beastOf(n.id, n); if (!L || !a || beside(a, n.x, n.z) > N.r + 0.4 || (n.s === 'off' && n.t > 14)) { n.s = 'fall'; n.t = 0; n.caps = null; n.id = 0; G.saved(); } else if (n.s === 'slide' && n.t > 6 && q[1] - ground(n.x, n.z) < 0.25) { n.s = 'fall'; n.t = 0; n.id = 0; G.saved(); } }
      if (n.s === 'fall' && n.t > 0.8) { n.s = 'lie'; G.saved(); } if (n.s === 'lie') { n.still = N.v < 0.2 || n.t > 6 ? n.still + dt : 0; if (n.still > 0.3 && wetAt(n.x, n.z) > OVER.deep) take(n); /* (in deep water you pull it in) */ }
    }
  }
  const backOf = (a) => { const B = bodyOf(a.id), b = B && bonesOf(B); if (!b?.pelvis) return a.long * 0.35; b.pelvis.getWorldPosition(V); return V.y - a.y + a.wide * 0.3; };

  // ---- taken off, taken up ----
  function take(n) { if (!list.includes(n) || n.s === 'home' || n.s === 'fly') return false; if (n.s === 'over') { T.net(n.id, false); n.s = 'off'; n.t = 0; } if (!carry.take('net', 1, [at(n)]).took) return false; n.s = 'home'; n.t = 0; n.id = 0; n.N.take(); n.m.visible = true; play('taken', me.pos); G.saved(); N2.back?.(); return true; }
  const more = {
    here(p, out) { for (const n of list) { if (n.s === 'home' || n.s === 'fly' || n.s === 'slide' || Math.hypot(n.x - p.x, n.z - p.z) > 6) continue; if (n.s === 'over') { if (n.meat || !n.sure) continue; const a = beastOf(n.id, n); if (!a) continue; const o = count(carry.inv, 'berries') && T.offers(p.x, p.z, 6).find((q) => q.id === n.id); out.push({ kind: 'net', id: 'net' + n.k, use: true, by: more, n, x: a.x, z: a.z, r: a.wide / 2 + 0.3, heading: a.heading, half: a.half * 0.9, reach: OVER.off, last: T.of(n.id)?.tame ? -1 : o && o.may ? 2 : 0.3 }); } else out.push({ kind: 'net', id: 'net' + n.k, use: true, by: more, n, x: n.x, z: n.z, r: 0.5, reach: OVER.reach, last: 0.2 }); } },
    sign(t, S) { S.text = t.n.s === 'over' ? 'Take the net off' : 'Take the net'; S.at = at(t.n).add(V.set(0, 0.45, 0)); S.aside = 14; return S; },
    use(t) { take(t.n); }, mate: () => null, before: () => null,
  };

  const N2 = {
    list, more, throw: thrown, step, take, speed: speedFor,
    // (the word under the sight; and where to throw it: so high over the ground, a little over its back)
    says(a) { const w = holds(a); return w === 'big' ? 'Too big for a net' : w === 'no' ? 'Nets are for land animals' : ''; }, over: (a) => a.y + backOf(a) + 0.55,
    get out() { return list.length; }, plain(held = false) { const L = list.filter((n) => n.s !== 'home'); if (held) { const i = L.map((n) => n.s).lastIndexOf('fly'); if (i >= 0) L.splice(i, 1); else L.pop(); } return L.map((n) => [+n.x.toFixed(2), +n.z.toFixed(2)]); },
  }; void caps; return N2;
}
