// THE PERSON AS LIGHT, AND A TOOL AS IT IS HELD: the wireframe figure on what you carry (a crew kit person's own body as they
// stand, drawn as lines), and a tool's mesh for grip.js. Used by this lab (people.js) and by the game (mathozoic-island/), so nothing
// of a page's own is asked for here.
//   figureOf(c) -> a group 1.8 m tall, its feet at 0; c: a crew kit person made with { far: true } (their far triangles are the
//                  lines), as they stand just now. It takes some tens of milliseconds: make it once
//   wireOf(corners) -> the same group for any body, from its triangles' corners ([x, y, z, ...], standing on 0, no taller than 2)
//   toolMesh(id, material) -> 'axe', 'ironaxe' or 'spear' at its true size, its handle along y (Grip.hold's `make`)
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, toolModel, PX } from './items.js?v=6';
import { HU, LIGHT } from './holo.js?v=10';
import { hisTool, whenHis } from './histools.js?v=2';

// (the game's maker's own model of it where there is one and it has come, histools.js; one held before that changes as it comes)
export const toolMesh = (id, material = solidMaterial()) => { const m = new THREE.Mesh(hisTool(id) || toolModel(id), material); if (!hisTool(id)) whenHis(() => { if (hisTool(id)) m.geometry = hisTool(id); }); m.castShadow = true; m.frustumCulled = false; return m; };

// ── THE FIGURE: the person's own body as they stand, taken once, its far triangles for the lines, shown as a wireframe ──
const FV = `attribute vec3 aBary; varying vec3 vB, vN, vE; varying float vY; void main() { vB = aBary; vN = normalMatrix * normal; vec4 e = modelViewMatrix * vec4( position, 1.0 ); vE = -e.xyz; vY = position.y; gl_Position = projectionMatrix * e; }`;
const FF = `varying vec3 vB, vN, vE; varying float vY; uniform float uPx, uAlpha, uTime, uOpen; uniform vec2 uScan;
void main() {
  vec3 w = vB / max( fwidth( vB ), vec3( 1e-5 ) ); float q = min( min( w.x, w.y ), w.z ), big = 1.0 / max( max( max( fwidth( vB.x ), fwidth( vB.y ) ), fwidth( vB.z ) ), 1e-5 ), few = smoothstep( 1.0, 9.0, big ), line = ( 1.0 - smoothstep( uPx * 0.25, uPx * 0.25 + 0.95, q ) ) * mix( 0.14, 0.62, few );
  float rim = pow( 1.0 - abs( dot( normalize( vN ), normalize( vE ) ) ), 2.2 ), sweep = exp( -pow( ( vY - fract( uTime * 0.16 ) * 2.3 + 0.2 ) * 9.0, 2.0 ) ) * uScan.y;
  if ( vY > uOpen * 2.0 ) discard;
  float k = 0.05 + line * 0.75 + rim * 0.75 + sweep * ( 0.12 + line * 0.7 ); gl_FragColor = vec4( mix( vec3( 0.16, 0.55, 1.0 ), vec3( 0.7, 0.92, 1.0 ), clamp( rim + line * 0.4, 0.0, 1.0 ) ) * k, 0.18 + k * 0.3 ) * uAlpha;
}`;
export function figureOf(c) {
  c.setFar(true); c.root.updateMatrixWorld(true); const inv = c.root.matrixWorld.clone().invert(), pos = [], v = new THREE.Vector3();
  c.root.traverse((o) => { if (!o.isMesh || !o.visible) return; const g = o.geometry, ix = g.index, n = ix ? ix.count : g.attributes.position.count, m = inv.clone().multiply(o.matrixWorld), start = g.drawRange.start, end = Math.min(n, start + g.drawRange.count), at = g.attributes.position;
    const all = new Float32Array(at.count * 3); for (let i = 0; i < at.count; i++) { v.fromBufferAttribute(at, i); if (o.isSkinnedMesh) o.applyBoneTransform(i, v); v.applyMatrix4(m); v.toArray(all, i * 3); }
    for (let i = start; i < end; i++) { const k = (ix ? ix.getX(i) : i) * 3; pos.push(all[k], all[k + 1], all[k + 2]); } });
  c.setFar(false); return wireOf(pos);
}
// (the same light for any other body: its triangles, three corners each, standing on 0 and no taller than 2)
export function wireOf(pos) {
  let g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g = mergeVertices(g, 0.0015); g.computeVertexNormals(); g = g.toNonIndexed(); const n = g.attributes.position.count, b = new Float32Array(n * 3); for (let i = 0; i < n; i++) b[i * 3 + i % 3] = 1; g.setAttribute('aBary', new THREE.BufferAttribute(b, 3));
  const u = { uAlpha: { value: 1 }, uOpen: { value: 1 }, uPx: PX, uTime: HU.uTime, uScan: HU.uScan }, group = new THREE.Group(), first = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })), body = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: FV, fragmentShader: FF, ...LIGHT, depthFunc: THREE.LessEqualDepth }));
  first.renderOrder = 1; body.renderOrder = 2; first.frustumCulled = body.frustumCulled = false; group.add(first, body); group.userData = { u, first, body, triangles: n / 3 }; return group;
}
