// THE OLD SKELETONS (Mathozoic Island): long dead, half sunk in the ground, the grass at their edges; one or another within a few minutes' walk of every place where a game begins (rules_armour.js BONES). The
// game's maker's own skeleton (assets/armour/bones.glb, his Skeleton.glb, every triangle as he made it), as long as an animal's, and round it single bones cut from the same one. A bone is picked up as a stone is
// (loose.js: its sign, the bending down, its lines going up the light); what is taken stays taken.
//   const B = makeOldBones(G, had)      B.step(dt)      B.plain()      B.near(x, z, r)  the bones that can be taken there      B.sites  where they lie, and how many are left
// Nothing is asked for, and nothing drawn, until you come within BONES.drawn of one.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { plain } from './armourfit.js?v=2';
import { BONES as B } from './rules_armour.js?v=1';

const TAU = Math.PI * 2, rnd = (s) => { let a = s >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// WHERE THE SINGLE BONES OF ONE LIE, plain sums: round it, an arm's length off its side, each kind in turn: [{ of, x, z, turn, size }]
const KIND = ['rib', 'blade', 'rib', 'hip'], SIZE = { rib: 0.78, blade: 0.62, hip: 0.5 };
export function bonesOf(i) {
  const [x, z, turn, , long] = B.sites[i], R = rnd(i * 131 + 7), out = [], c = Math.cos(turn), s = Math.sin(turn);
  for (let j = 0; j < B.each; j++) { const a = (j + 0.2 + 0.6 * R()) / B.each * TAU, u = Math.sin(a) * (long * 0.36 + 0.55 + 0.7 * R()), v = Math.cos(a) * (long * 0.5 + 0.5 + 0.7 * R()), of = KIND[(j + i) % 4]; out.push({ of, x: x + u * c + v * s, z: z - u * s + v * c, turn: R() * TAU, size: SIZE[of] * (0.85 + 0.3 * R()) }); } return out;
}
// what stands in your way of it: two round things along its back
export const solidsOf = (i) => { const [x, z, turn, way, long] = B.sites[i], w = long * 0.46; return [-1, 1].map((q, k) => ({ id: `bones ${i} ${k}`, x: x + Math.sin(turn) * q * long * 0.2, z: z + Math.cos(turn) * q * long * 0.2, turn: 0, w, d: w, tall: long * 0.62 * (1 - B.sinks[way]), round: true })); };

export function makeOldBones(G, had = null) {
  const { scene, isle, me, partner, carry, gather, sounds } = G, taken = new Map(Object.entries(had?.taken || {}).map(([i, L]) => [+i, new Set(L)])), known = new Set((had?.known || []).filter((i) => B.sites[i])), shown = new Map(), stands = new Set(); let geo = null, asked = false, mat = null, t = 0, marks = false;
  const gone = (i) => taken.get(i) || (taken.set(i, new Set()), taken.get(i)), left = (i) => B.each - gone(i).size;
  // (the bone's own picture, bleached by the sun: paler and greyer than he painted it, earth on it where it goes into the ground and a little green on what faces the sky)
  function look(m) {
    const M = new THREE.MeshStandardMaterial({ map: m.map, roughness: 0.95, metalness: 0, side: THREE.DoubleSide, color: 0xe2d9c6 }); M.name = 'old bones'; if (M.map) M.map.anisotropy = 4;
    M.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aUp; varying float vUp; varying vec3 vAt; varying float vSky;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = aUp; vAt = position; vSky = normal.y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
varying float vUp; varying vec3 vAt; varying float vSky;
float bH(vec3 p) { return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
float bN(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(bH(i), bH(i + vec3(1, 0, 0)), f.x), mix(bH(i + vec3(0, 1, 0)), bH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(bH(i + vec3(0, 0, 1)), bH(i + vec3(1, 0, 1)), f.x), mix(bH(i + vec3(0, 1, 1)), bH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }`).replace('#include <map_fragment>', `#include <map_fragment>
diffuseColor.rgb = min(vec3(0.8), mix(vec3(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1))), diffuseColor.rgb, 0.6) * vec3(2.7, 2.65, 2.5)); { float n = bN(vAt * 7.0) * 0.6 + bN(vAt * 23.0) * 0.4, soil = 1.0 - smoothstep(0.0, 0.34, vUp + (n - 0.5) * 0.3), moss = smoothstep(0.52, 0.72, n) * smoothstep(0.1, 0.8, vSky) * (1.0 - smoothstep(0.35, 1.5, vUp)); diffuseColor.rgb *= 0.86 + 0.24 * n; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.062, 0.04) * (0.7 + 0.7 * n), soil * 0.88); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.125, 0.045) * (0.7 + 0.7 * n), moss * 0.75); }`);
    }; M.customProgramCacheKey = () => 'old bones'; return M;
  }
  async function load() { asked = true; const { scene: S } = await new GLTFLoader().loadAsync(new URL('../assets/armour/bones.glb?v=1', import.meta.url).href), g = {}; S.updateMatrixWorld(true); let m = null; S.traverse((o) => { if (o.isMesh) { g[o.name] = plain(o); g[o.name].computeBoundingBox(); m ||= o.material; } }); mat = look(m); geo = g; }
  // ONE OF THEM as it lies: his skeleton along the ground, on its belly, its back or its side, and its single bones, each on its flattest side; all one mesh (steps: a little a frame)
  const X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), N = new THREE.Vector3(), M4 = new THREE.Matrix4(), H = (x, z) => isle.heightAt(x, z), axis = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)];
  function cageAt(i) {
    const [x, z, turn, way, long] = B.sites[i], a = Math.sin(turn), b = Math.cos(turn), l = long * 0.35, w = long * 0.2, R = rnd(i + 91); Y.set(a * 2 * l, H(x + a * l, z + b * l) - H(x - a * l, z - b * l), b * 2 * l).normalize(); X.set(b * 2 * w, H(x + b * w, z - a * w) - H(x - b * w, z + a * w), -a * 2 * w); N.crossVectors(Y, X).normalize(); if (N.y < 0) N.negate(); N.applyAxisAngle(Y, (R() - 0.5) * 0.4);
    const bb = geo.cage.boundingBox; let lo, thick; if (way === 0) { Z.copy(N).negate(); X.crossVectors(Y, Z); lo = -bb.max.z; thick = bb.max.z - bb.min.z; } else if (way === 1) { Z.copy(N); X.crossVectors(Y, Z); lo = bb.min.z; thick = bb.max.z - bb.min.z; } else { X.copy(N); Z.crossVectors(X, Y); lo = bb.min.x; thick = bb.max.x - bb.min.x; }
    const mean = (H(x, z) * 2 + H(x + a * l, z + b * l) + H(x - a * l, z - b * l)) / 4, up = -(lo + thick * B.sinks[way]) * long; M4.makeBasis(X, Y, Z).scale(new THREE.Vector3(long, long, long)); const mid = new THREE.Vector3(0, (bb.min.y + bb.max.y) / 2, 0).applyMatrix4(M4); return M4.clone().setPosition(x - mid.x + N.x * up, mean - mid.y + N.y * up, z - mid.z + N.z * up);
  }
  function boneAt(q) {
    const g = geo[q.of], bb = g.boundingBox, s = bb.getSize(new THREE.Vector3()).toArray(), o = [0, 1, 2].sort((a, b) => s[a] - s[b]), k = q.size / s[o[2]], e = 0.18; N.set(H(q.x - e, q.z) - H(q.x + e, q.z), 2 * e, H(q.x, q.z - e) - H(q.x, q.z + e)).normalize(); X.set(Math.sin(q.turn), 0, Math.cos(q.turn)).addScaledVector(N, -N.dot(X)).normalize(); Z.crossVectors(X, N);
    // (its thinnest way up, its longest along the ground)
    const c = []; c[o[0]] = N.clone(); c[o[2]] = X.clone(); c[o[1]] = Z.clone(); const D = new THREE.Matrix4().makeBasis(...c); if (D.determinant() < 0) { c[o[1]].negate(); D.makeBasis(...c); } const mid = bb.getCenter(new THREE.Vector3()), high = s[o[0]] * k; D.scale(new THREE.Vector3(k, k, k)); const at = mid.applyMatrix4(D); q.y = H(q.x, q.z) + high * 0.42; q.high = high; q.m = D.setPosition(q.x - at.x, q.y - at.y, q.z - at.z); return q;
  }
  function* building(i) {
    const [x, z] = B.sites[i], y = H(x, z), L = bonesOf(i).map(boneAt), parts = [[geo.cage, cageAt(i)], ...L.map((q) => [geo[q.of], q.m])], n = parts.reduce((s, [g]) => s + g.attributes.position.count, 0), P = new Float32Array(n * 3), Q = new Float32Array(n * 3), U = new Float32Array(n * 2), A = new Float32Array(n), I = [], v = new THREE.Vector3(), nm = new THREE.Matrix3(); let o = 0; yield;
    for (const [j, [g, m]] of parts.entries()) { nm.getNormalMatrix(m); const a = g.attributes, c = a.position.count, from = I.length; for (let k = 0; k < c; k++) { v.fromBufferAttribute(a.position, k).applyMatrix4(m); A[o + k] = v.y - H(v.x, v.z); P[(o + k) * 3] = v.x - x; P[(o + k) * 3 + 1] = v.y - y; P[(o + k) * 3 + 2] = v.z - z; v.fromBufferAttribute(a.normal, k).applyMatrix3(nm).normalize().toArray(Q, (o + k) * 3); U[(o + k) * 2] = a.uv.getX(k); U[(o + k) * 2 + 1] = a.uv.getY(k); if (k % 900 === 899) yield; } for (const k of g.index.array) I.push(k + o); o += c; if (j) { L[j - 1].from = from; L[j - 1].n = I.length - from; } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(Q, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setAttribute('aUp', new THREE.BufferAttribute(A, 1)); g.setIndex(I); g.computeBoundingSphere(); const mesh = new THREE.Mesh(g, mat); mesh.name = 'old bones ' + i; mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; return { mesh, L };
  }
  const hide = (S, j) => { const a = S.mesh.geometry.index, q = S.L[j]; a.array.fill(0, q.from, q.from + q.n); a.needsUpdate = true; };
  let making = null; const far = (i) => Math.hypot(B.sites[i][0] - me.pos.x, B.sites[i][1] - me.pos.z);
  function mark(i, quiet) { const M = carry.map; if (!M?.mark) return; const id = 'bones ' + i; if (left(i) > 0) M.mark(id, { x: B.sites[i][0], z: B.sites[i][1], kind: 'spot', name: 'Old bones', quiet }); else M.unmark(id); }
  // (what loose.js asks for as one is taken: where it lay, and its own lines)
  function lift(i, j) { const S = shown.get(i), q = S?.L[j]; if (!q || gone(i).has(j)) return null; gone(i).add(j); hide(S, j); const e = new THREE.EdgesGeometry(geo[q.of], 32), a = e.attributes.position, p = new Float32Array(a.count * 3), v = new THREE.Vector3(); for (let k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k).applyMatrix4(q.m); p[k * 3] = v.x - q.x; p[k * 3 + 1] = v.y - q.y; p[k * 3 + 2] = v.z - q.z; } e.dispose(); if (!left(i)) mark(i, true); return { kind: 'bone', at: [q.x, q.y, q.z], lines: p }; }
  const near = (x, z, r) => { const out = []; for (const [i, S] of shown) if (Math.hypot(B.sites[i][0] - x, B.sites[i][1] - z) < r + 6) S.L.forEach((q, j) => { if (!gone(i).has(j) && Math.hypot(q.x - x, q.z - z) < r) out.push({ i, j, ...q }); }); return out; };
  const loose = gather.more.find((m) => m.go && 'bend' in m);
  if (loose) gather.more.push({ busy: false, before: () => null, mate: () => null, update() {}, here(p, out) { for (const q of near(p.x, p.z, 3)) out.push({ kind: 'loose', what: 'bone', id: `bone ${q.i} ${q.j}`, got: () => lift(q.i, q.j), x: q.x, y: q.y, z: q.z, r: q.size * 0.4, high: Math.max(0.1, q.high), reach: B.reach, last: carry.fits('bone', 1) === 0 ? 1.2 : -0.15, use: true, by: loose }); } });
  return {
    near, known, left, get shown() { return shown; }, get sites() { return B.sites.map((s, i) => ({ x: s[0], z: s[1], left: left(i) })); }, plain: () => ({ known: [...known], taken: Object.fromEntries([...taken].filter(([, s]) => s.size).map(([i, s]) => [i, [...s]])) }),
    step(dt) {
      if (making) { const t0 = performance.now(); let q; do q = making.steps.next(); while (!q.done && performance.now() - t0 < 2.5); if (q.done) { const S = q.value; for (const j of gone(making.i)) hide(S, j); scene.add(S.mesh); shown.set(making.i, S); making = null; } }
      if ((t -= dt) > 0) return; t = 0.4; let next = -1; if (!marks && carry.map?.mark) { marks = true; for (const i of known) mark(i, true); }
      for (let i = 0; i < B.sites.length; i++) {
        const d = far(i), S = shown.get(i); if (S && d > B.drawn + 30) { scene.remove(S.mesh); S.mesh.geometry.dispose(); shown.delete(i); } else if (!S && d < B.drawn && (next < 0 || d < far(next))) next = i;
        if (d < B.drawn && !stands.has(i)) { stands.add(i); for (const q of solidsOf(i)) isle.build?.put(q); isle.loose?.bar?.((x, z, r) => Math.hypot(x - B.sites[i][0], z - B.sites[i][1]) < B.sites[i][4] * 0.5 + r); }
        if (d < B.known && !known.has(i)) { known.add(i); mark(i, false); G.saved(); if (known.size === 1 && Math.hypot(partner.pos.x - me.pos.x, partner.pos.z - me.pos.z) < 15) sounds.say?.('look at that', { at: partner.pos }); }
      }
      if (next >= 0 && !making) { if (!asked) load().catch((e) => { console.error(e); asked = false; t = 20; }); if (geo) making = { i: next, steps: building(next) }; }
    },
  };
}
