// SOMEONE FROM HOME, IN LIGHT: the head and shoulders of one of the people round the table (cast.js), made by the same crew kit and moving as they do, but thrown up as the holograms are:
// their edges bright, the rest a breath, thin lines running up. Drawn twice from the same bones: once for its depth only, so that nobody is seen through, then its light.
//   const F = await makeFace({ lib, id: 's1' })    F.group; F.show(on), F.place(feet, heading, cut) (cut: how high over the feet the light begins), F.step(dt, { look, speak }): look: a point of the world
import * as THREE from 'three';
import { makeCrew } from '../../pi-nebula/kit/crew.js';
import { HU, LIGHT } from '../../labs/holo-ui/holo.js?v=10';
import { recipeOf } from './cast.js?v=7';
import { stander } from './people.js?v=16';

const V = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN, vE; varying vec2 vU; varying float vY; uniform float uFoot;
void main() {
  vU = uv;
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4( transformed, 1.0 ), e = viewMatrix * w; vY = w.y - uFoot; vN = normalize( normalMatrix * objectNormal ); vE = - e.xyz; gl_Position = projectionMatrix * e;
}`;
// (lit from where you are, so that the eyes and the mouth are seen; and what is painted on them, against what most of that picture is: a brow, a lip, an eye stand out alike on any skin)
const F = `varying vec3 vN, vE; varying vec2 vU; varying float vY; uniform float uTime, uOpen, uCut, uSay, uHas; uniform vec2 uScan; uniform sampler2D uMap;
void main() { float in_ = vY - uCut; if ( in_ < 0.0 || in_ > uOpen * 0.75 ) discard; vec3 n = normalize( vN ), v = normalize( vE ); float f = abs( dot( n, v ) ), rim = pow( 1.0 - f, 1.7 ), lamp = max( 0.0, dot( n, normalize( vec3( -0.45, 0.75, 0.6 ) ) ) ), scan = 0.94 + 0.06 * sin( vY * 420.0 - uTime * 6.0 ), foot = smoothstep( 0.0, 0.13, in_ ), front = exp( - ( uOpen * 0.75 - in_ ) * 22.0 ) * step( uOpen, 0.995 );
  float own = 1.0; if ( uHas > 0.0 ) { own = clamp( pow( dot( texture2D( uMap, vU ).rgb, vec3( 0.3, 0.6, 0.1 ) ) / uHas, 0.8 ), 0.12, 1.3 ); }
  float k = ( 0.05 + 0.44 * pow( f, 1.4 ) * own + 0.34 * lamp * lamp * own + 0.7 * rim ) * scan * foot * ( 0.92 + 0.08 * sin( uTime * 39.0 ) * uSay ) + front; gl_FragColor = vec4( mix( vec3( 0.1, 0.42, 0.95 ), vec3( 0.74, 0.95, 1.0 ), clamp( k * 1.05, 0.0, 1.0 ) ) * k, 0.55 * foot * step( 0.01, uOpen ) ); }`;
// how light most of a picture is, 0 to 1 as a shader reads it (what is black in it lies between the pieces of the pattern, and is not counted); 0: it cannot be looked at
function mostOf(map) {
  try { const c = document.createElement('canvas'); c.width = c.height = 48; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(map.image, 0, 0, 48, 48); const d = g.getImageData(0, 0, 48, 48).data, L = []; for (let i = 0; i < d.length; i += 4) { const l = 0.3 * (d[i] / 255) ** 2.2 + 0.6 * (d[i + 1] / 255) ** 2.2 + 0.1 * (d[i + 2] / 255) ** 2.2; if (l > 0.004) L.push(l); } L.sort((a, b) => a - b); return L.length ? Math.max(0.01, L[Math.floor(L.length * 0.6)]) : 0; } catch { return 0; }
}
export async function makeFace({ lib, id = 's1' }) {
  const c = await makeCrew(lib, recipeOf(id), { far: true }); c.setFar?.(false); const u = { uFoot: { value: 0 }, uOpen: { value: 0 }, uCut: { value: 1.22 }, uSay: { value: 0 }, uTime: HU.uTime, uScan: HU.uScan }, lights = new Map(), none = { value: null }, lightOf = (map) => { let m = lights.get(map); if (!m) lights.set(map, m = new THREE.ShaderMaterial({ uniforms: { ...u, uMap: map ? { value: map } : none, uHas: { value: map ? mostOf(map) : 0 } }, vertexShader: V, fragmentShader: F, ...LIGHT, depthTest: true, depthFunc: THREE.LessEqualDepth })); return m; }, first = new THREE.ShaderMaterial({ uniforms: u, vertexShader: V, fragmentShader: 'varying float vY; uniform float uCut, uOpen; void main() { if ( vY < uCut || vY - uCut > uOpen * 0.75 ) discard; gl_FragColor = vec4( 0.0 ); }', colorWrite: false, transparent: true });
  const S = stander(c, { id }, { at: new THREE.Vector3(), heading: 0 }, 1, 0), meshes = []; c.root.traverse((o) => { if (o.isMesh) meshes.push(o); }); for (const o of meshes) { const two = o.clone(false), map = [].concat(o.material)[0]?.map || null; o.material = first; two.material = lightOf(map); o.renderOrder = 44; two.renderOrder = 45; o.frustumCulled = two.frustumCulled = false; o.castShadow = o.receiveShadow = two.castShadow = two.receiveShadow = false; if (two.isSkinnedMesh) two.bind(o.skeleton, o.bindMatrix); two.onBeforeRender = () => {}; o.parent.add(two); Object.defineProperty(two, 'visible', { get: () => o.visible, set() {} }); }
  const group = new THREE.Group(); group.add(c.root); group.visible = false; let want = 0;
  return { group, c, u, show(on) { want = on ? 1 : 0; if (on) group.visible = true; }, get open() { return u.uOpen.value; },
    // (their feet, in the world, and the way they face: never through the group, for the head and the eyes turn by places in the world)
    place(at, heading, cut = 1.22) { c.root.position.copy(at); c.root.rotation.set(0, heading, 0); u.uFoot.value = at.y; u.uCut.value = cut; },
    step(dt, { look = null, speak = false } = {}) { const o = u.uOpen.value; u.uOpen.value = o < want ? Math.min(1, o + dt / 0.6) : Math.max(want, o - dt / 0.3); group.visible = u.uOpen.value > 0; if (!group.visible) return; u.uSay.value = speak ? 1 : 0; S.step(dt, { look, do: speak ? 'speak' : null }); },
    dispose() { group.removeFromParent(); c.dispose?.(); for (const m of lights.values()) m.dispose(); first.dispose(); } };
}
