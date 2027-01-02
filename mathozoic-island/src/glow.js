// A BUILDING AS LIGHT, AND LIGHT THAT TURNS INTO THE THING. The wire figure is drawn from the very model that will stand there, so what hangs from the pointer is what you get.
//   lightOf(object) -> F      F.group, a copy of the object's shapes in lines of light. F.set({ k: how bright, hue: 'plan' | 'fits' | 'barred', fill: 0..1 how much of it is there already
//                             (brighter up to that height), top: world height under which the thing itself stands by now (its lines go) })      F.dispose()
//   rising(object) -> R       the object's own materials, drawn only up to R.top (a world height) with a bright edge there; R.done() gives them back as they were
//   footOn(shape, ground) -> F      the footprint's outline laid on the real ground, F.set as above, F.lay(b) for another place
// Lines: labs/holo-ui/items.js models carry their own (aBary: the lines a person would draw). A model from a file is given them here: only the edges where its faces turn.
import * as THREE from 'three';
import { HU, LIGHT } from '../../labs/holo-ui/holo.js?v=10';
import { corners } from '../../labs/dino/footprint.js?v=3';

const HUES = { plan: [[0.1, 0.42, 1.0], [0.42, 0.8, 1.0]], fits: [[0.06, 0.62, 0.36], [0.5, 1.0, 0.72]], barred: [[0.2, 0.24, 1.0], [0.42, 0.5, 1.0]] }, TURNS = 0.86;
// a shape's lines: each corner told which of its triangle's three sides are drawn. Sides between two faces that hardly turn are left out
export function lined(geo) {
  if (geo.userData.lined) return geo.userData.lined; if (geo.getAttribute('aBary')) return (geo.userData.lined = geo);
  const g = geo.index ? geo.toNonIndexed() : geo.clone(), P = g.attributes.position, n = P.count / 3, N = new Float32Array(n * 3), B = new Float32Array(P.count * 3), sides = new Map(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), key = (v) => Math.round(v.x * 900) + ',' + Math.round(v.y * 900) + ',' + Math.round(v.z * 900);
  for (let t = 0; t < n; t++) { a.fromBufferAttribute(P, t * 3); b.fromBufferAttribute(P, t * 3 + 1); c.fromBufferAttribute(P, t * 3 + 2); const k = [key(a), key(b), key(c)], f = b.clone().sub(a).cross(c.clone().sub(a)).normalize(); N.set([f.x, f.y, f.z], t * 3); for (let s = 0; s < 3; s++) { const p = k[(s + 1) % 3], q = k[(s + 2) % 3], id = p < q ? p + '|' + q : q + '|' + p; if (!sides.has(id)) sides.set(id, []); sides.get(id).push(t * 3 + s); } }
  // (side s lies opposite corner s; left out, that corner's number is 1 at all three corners)
  for (let t = 0; t < n; t++) for (let i = 0; i < 3; i++) B[(t * 3 + i) * 3 + i] = 1;
  for (const L of sides.values()) { if (L.length !== 2) continue; const [p, q] = L.map((e) => Math.floor(e / 3)), d = N[p * 3] * N[q * 3] + N[p * 3 + 1] * N[q * 3 + 1] + N[p * 3 + 2] * N[q * 3 + 2]; if (d > TURNS) for (const e of L) { const t = Math.floor(e / 3), s = e % 3; for (let i = 0; i < 3; i++) B[(t * 3 + i) * 3 + s] = 1; } }
  g.setAttribute('aBary', new THREE.BufferAttribute(B, 3)); return (geo.userData.lined = g);
}
const VERT = `attribute vec3 aBary; varying vec3 vB, vN, vE; varying float vY;
void main() { vB = aBary; vec4 w = modelMatrix * vec4( position, 1.0 ); vY = w.y; vN = normalMatrix * normal; vec4 e = viewMatrix * w; vE = -e.xyz; gl_Position = projectionMatrix * e; }`;
const FRAG = `varying vec3 vB, vN, vE; varying float vY; uniform float uTime, uK, uTop, uFill, uLow, uHigh, uBroken; uniform vec3 uDeep, uPale;
void main() {
  if ( vY < uTop ) discard; vec3 w = vB / max( fwidth( vB ), vec3( 1e-5 ) ); float q = min( min( w.x, w.y ), w.z ), wide = max( fwidth( vB.x ), max( fwidth( vB.y ), fwidth( vB.z ) ) ), line = ( 1.0 - smoothstep( 0.45, 1.5, q ) ) * ( 1.0 - 0.8 * smoothstep( 0.12, 0.6, wide ) ), rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.0 );
  float h = ( vY - uLow ) / max( 0.01, uHigh - uLow ), there = uFill > 0.001 ? 1.0 - smoothstep( uFill - 0.02, uFill + 0.02, h ) : 0.0, run = exp( -pow( ( fract( uTime * 0.22 ) * 1.5 - 0.2 - h ) * 7.0, 2.0 ) ), front = exp( -max( 0.0, vY - uTop ) * 16.0 ) * step( -900.0, uTop );
  if ( uBroken > 0.5 && fract( ( vY + dot( vE, vec3( 0.7, 0.0, 0.0 ) ) ) * 9.0 ) > 0.62 ) line = 0.0;
  float k = ( line * ( 0.62 + 0.3 * there ) + rim * 0.12 + 0.035 + there * 0.14 + run * ( 0.08 + line * 0.3 ) ) * uK + front * ( 0.35 + line );
  gl_FragColor = vec4( mix( uDeep, uPale, clamp( line + there * 0.25 + front, 0.0, 1.0 ) ) * k, clamp( k * 0.4, 0.0, 0.6 ) );
}`;
const uniforms = () => ({ uTime: HU.uTime, uK: { value: 1 }, uTop: { value: -1000 }, uFill: { value: 0 }, uLow: { value: 0 }, uHigh: { value: 1 }, uBroken: { value: 0 }, uDeep: { value: new THREE.Vector3(...HUES.plan[0]) }, uPale: { value: new THREE.Vector3(...HUES.plan[1]) } });
function setter(u, group) { return ({ k, hue, fill, top }) => { if (k != null) { u.uK.value = k; group.visible = k > 0.004; } if (hue) { u.uDeep.value.set(...HUES[hue][0]); u.uPale.value.set(...HUES[hue][1]); u.uBroken.value = hue === 'barred' ? 1 : 0; } if (fill != null) u.uFill.value = fill; if (top != null) u.uTop.value = top; }; }

export function lightOf(object, { order = 12, depth = true } = {}) {
  const u = uniforms(), group = new THREE.Group(), mat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, ...LIGHT, side: THREE.DoubleSide, depthTest: depth, extensions: { derivatives: true } }); object.updateMatrixWorld(true); const inv = object.matrixWorld.clone().invert(), M = new THREE.Matrix4();
  object.traverse((o) => { if (!o.isMesh || o.userData.noLight) return; const m = new THREE.Mesh(lined(o.geometry), mat); M.multiplyMatrices(inv, o.matrixWorld); M.decompose(m.position, m.quaternion, m.scale); m.renderOrder = order; group.add(m); });
  const F = { group, u, mat, set: setter(u, group), seat(y, tall) { u.uLow.value = y; u.uHigh.value = y + tall; }, dispose() { mat.dispose(); group.removeFromParent(); } }; return F;
}

// the thing itself, as much of it as has come: each of its materials once more, cut off at R.top
export function rising(object) {
  const top = { value: -1000 }, was = []; object.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; was.push([o, o.material, o.castShadow]); o.material = cut(o.material, top); });
  return { get top() { return top.value; }, set top(v) { top.value = v; }, done() { for (const [o, m, s] of was) { const r = o.material; o.material = m; o.castShadow = s; r.dispose(); } was.length = 0; } };
}
function cut(mat, top) {
  const m = mat.clone(), own = mat.onBeforeCompile, key = mat.customProgramCacheKey ? mat.customProgramCacheKey() : ''; m.onBeforeCompile = (sh, r) => { own?.call(mat, sh, r); sh.uniforms.uRiseTop = top; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vRiseY;').replace('#include <project_vertex>', '#include <project_vertex>\nvRiseY = ( modelMatrix * vec4( transformed, 1.0 ) ).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vRiseY; uniform float uRiseTop;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif ( vRiseY > uRiseTop ) discard;').replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb += vec3( 0.35, 0.75, 1.0 ) * exp( -( uRiseTop - vRiseY ) * 18.0 ) * 0.9;'); };
  m.customProgramCacheKey = () => key + '|rises'; return m;
}

// the outline on the ground: a band of light round the footprint, following every bump, and a faint sheet inside it
export function footOn(b, ground, { order = 11 } = {}) {
  const N = 10, u = uniforms(), g = new THREE.BufferGeometry(), P = new Float32Array(4 * (N + 1) * 2 * 3), E = new Float32Array(4 * (N + 1) * 2), I = [], IN = 0.07, m = 7, S = new Float32Array((m + 1) * (m + 1) * 3), J = [];
  for (let s = 0; s < 4; s++) for (let i = 0; i <= N; i++) { const v = (s * (N + 1) + i) * 2; E[v] = 0; E[v + 1] = 1; if (i < N) I.push(v, v + 1, v + 2, v + 2, v + 1, v + 3); } for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const v = j * (m + 1) + i; J.push(v, v + m + 1, v + 1, v + 1, v + m + 1, v + m + 2); }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aE', new THREE.BufferAttribute(E, 1)); g.setIndex(I); const sheet = new THREE.BufferGeometry(); sheet.setAttribute('position', new THREE.BufferAttribute(S, 3)); sheet.setIndex(J);
  const mat = new THREE.ShaderMaterial({ uniforms: u, ...LIGHT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: 'attribute float aE; varying float vE; void main() { vE = aE; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying float vE; uniform float uK; uniform vec3 uPale; void main() { float l = 1.0 - abs( vE - 0.5 ) * 2.0; gl_FragColor = vec4( uPale * ( 0.35 + 0.75 * l ) * uK, 0.35 * uK ); }' });
  const flat = new THREE.ShaderMaterial({ uniforms: u, ...LIGHT, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'uniform float uK; uniform vec3 uDeep; void main() { gl_FragColor = vec4( uDeep * 0.22 * uK, 0.16 * uK ); }' });
  const group = new THREE.Group(), A = new THREE.Mesh(g, mat), B = new THREE.Mesh(sheet, flat); A.renderOrder = order; B.renderOrder = order - 1; A.frustumCulled = B.frustumCulled = false; group.add(B, A);
  const F = { group, u, set: setter(u, group), lay(q) { const C = corners(q), D = corners(q, -IN); let k = 0; const y = (x, z) => ground(x, z) + 0.05; for (let s = 0; s < 4; s++) for (let i = 0; i <= N; i++) for (const L of [C, D]) { const a = L[s], c = L[(s + 1) % 4], x = a[0] + (c[0] - a[0]) * i / N, z = a[1] + (c[1] - a[1]) * i / N; P[k++] = x; P[k++] = y(x, z); P[k++] = z; } g.attributes.position.needsUpdate = true;
    k = 0; for (let j = 0; j <= m; j++) for (let i = 0; i <= m; i++) { const u0 = i / m, v0 = j / m, at = (e) => (C[0][e] * (1 - u0) + C[1][e] * u0) * (1 - v0) + (C[3][e] * (1 - u0) + C[2][e] * u0) * v0, x = at(0), z = at(1); S[k++] = x; S[k++] = y(x, z) - 0.015; S[k++] = z; } sheet.attributes.position.needsUpdate = true; }, dispose() { mat.dispose(); flat.dispose(); g.dispose(); sheet.dispose(); group.removeFromParent(); } };
  F.lay(b); return F;
}
