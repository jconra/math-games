// SOMEONE FROM HOME, IN LIGHT: the head and shoulders of one of the people round the table (cast.js), made by the same crew kit and moving as they do, but thrown up as the holograms are:
// their edges bright, the rest a breath, thin lines running up. Drawn twice from the same bones: once for its depth only, so that nobody is seen through, then its light.
//   const F = await makeFace({ lib, id: 's1' })    F.group; F.show(on), F.place(feet, heading), F.step(dt, { look, speak }): look: a point of the world
import * as THREE from 'three';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { HU, LIGHT } from '../../labs/holo-ui/holo.js?v=4';
import { recipeOf } from './cast.js?v=2';
import { stander } from './people.js?v=7';

const V = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vE; varying float vY; uniform float uFoot;
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4( transformed, 1.0 ), e = viewMatrix * w; vY = w.y - uFoot; vN = normalize( normalMatrix * objectNormal ); vE = - e.xyz; gl_Position = projectionMatrix * e;
}`;
const F = `varying vec3 vN, vE; varying float vY; uniform float uTime, uOpen, uCut, uSay; uniform vec2 uScan;
void main() { float in_ = vY - uCut; if ( in_ < 0.0 || in_ > uOpen * 0.75 ) discard; vec3 n = normalize( vN ), v = normalize( vE ); float f = abs( dot( n, v ) ), rim = pow( 1.0 - f, 1.7 ), lamp = max( 0.0, dot( n, normalize( vec3( -0.45, 0.75, 0.6 ) ) ) ), scan = 0.84 + 0.16 * sin( vY * 420.0 - uTime * 6.0 ), foot = smoothstep( 0.0, 0.13, in_ ), front = exp( - ( uOpen * 0.75 - in_ ) * 22.0 ) * step( uOpen, 0.995 );
  float k = ( 0.09 + 0.62 * lamp * lamp + 0.85 * rim ) * scan * foot * ( 0.92 + 0.08 * sin( uTime * 39.0 ) * uSay ) + front; gl_FragColor = vec4( mix( vec3( 0.1, 0.42, 0.95 ), vec3( 0.74, 0.95, 1.0 ), clamp( k * 1.05, 0.0, 1.0 ) ) * k, 0.55 * foot * step( 0.01, uOpen ) ); }`;
export async function makeFace({ lib, id = 's1' }) {
  const c = await makeCrew(lib, recipeOf(id), { far: true }); c.setFar?.(false); const u = { uFoot: { value: 0 }, uOpen: { value: 0 }, uCut: { value: 1.22 }, uSay: { value: 0 }, uTime: HU.uTime, uScan: HU.uScan }, light = new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: F, ...LIGHT, depthTest: true, depthFunc: THREE.LessEqualDepth }), first = new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying float vY; uniform float uCut, uOpen; void main() { if ( vY < uCut || vY - uCut > uOpen * 0.75 ) discard; gl_FragColor = vec4( 0.0 ); }', colorWrite: false, transparent: true });
  const S = stander(c, { id }, { at: new THREE.Vector3(), heading: 0 }, 1, 0), meshes = []; c.root.traverse((o) => { if (o.isMesh) meshes.push(o); }); for (const o of meshes) { const two = o.clone(false); o.material = first; two.material = light; o.renderOrder = 44; two.renderOrder = 45; o.frustumCulled = two.frustumCulled = false; o.castShadow = o.receiveShadow = two.castShadow = two.receiveShadow = false; if (two.isSkinnedMesh) two.bind(o.skeleton, o.bindMatrix); two.onBeforeRender = () => {}; o.parent.add(two); Object.defineProperty(two, 'visible', { get: () => o.visible, set() {} }); }
  const group = new THREE.Group(); group.add(c.root); group.visible = false; let want = 0;
  return { group, c, u, show(on) { want = on ? 1 : 0; if (on) group.visible = true; }, get open() { return u.uOpen.value; },
    // (their feet, in the world, and the way they face: never through the group, for the head and the eyes turn by places in the world)
    place(at, heading) { c.root.position.copy(at); c.root.rotation.set(0, heading, 0); u.uFoot.value = at.y; },
    step(dt, { look = null, speak = false } = {}) { const o = u.uOpen.value; u.uOpen.value = o < want ? Math.min(1, o + dt / 0.6) : Math.max(want, o - dt / 0.3); group.visible = u.uOpen.value > 0; if (!group.visible) return; u.uSay.value = speak ? 1 : 0; S.step(dt, { look, do: speak ? 'speak' : null }); },
    dispose() { group.removeFromParent(); c.dispose?.(); light.dispose(); first.dispose(); } };
}
