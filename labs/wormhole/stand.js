// WHERE THE LAB STANDS, AND THE PAGE IT STANDS IN. Everything about the lab is worked out in the plan's own metres (plan.js: the
// ball, the day coming in, the battery lamps, which rooms are drawn). All its meshes hang on one group, the lab's root, with no
// move of their own, so a corner's own numbers ARE its place in the plan wherever the root stands; only what the page hands a
// shader in the world's metres (the eye, the way a surface faces, the sun's shadow) has to be brought over, here:
//   uToPlan, uToWorld   from the world into the plan and back (cutEye, planDir, below)
//   uGain               THE PAGE'S EXPOSURE is the page's. The lab's own lights were set by eye at an exposure of EXPOSURE; at any
//                       other, everything of the lab is drawn that much brighter or darker, so it looks the same
//   uPage               the page's own lights (its sun, a torch) are in the page's measure: the same gain taken off them first
//   uSunIn              1: the page's sun reaches indoors (where its shadow map lets it); 0: it does not
//   uFillSky, uFillLow  the lab's own soft light indoors, from above and from below: not the page's, which would light the whole
//                       island or, taken from it, light the lab through its roof
// One lab a page: these are shared by all its materials.
import * as THREE from 'three';

export const EXPOSURE = 0.74;
export const STAND = {
  uToPlan: { value: new THREE.Matrix4() }, uToWorld: { value: new THREE.Matrix4() }, uGain: { value: 1 }, uPage: { value: 1 }, uSunIn: { value: 1 },
  uFillSky: { value: new THREE.Color() }, uFillLow: { value: new THREE.Color() },
};
export const STAND_GLSL = `#ifndef LAB_STAND
#define LAB_STAND
uniform mat4 uToPlan; uniform mat4 uToWorld; uniform float uGain; uniform float uPage; uniform float uSunIn; uniform vec3 uFillSky; uniform vec3 uFillLow;
#define cutEye ( uToPlan * vec4( cameraPosition, 1.0 ) ).xyz
vec3 planDir( vec3 d ) { return ( uToPlan * vec4( d, 0.0 ) ).xyz; }
#if defined( AIR_NOLIFT ) && ! defined( TONE_MAPPING )
float airDry;
#endif
#endif`;
export function standUniforms(sh) { Object.assign(sh.uniforms, STAND); }
// the root moved: told in the world's matrix
export function standAt(m) { STAND.uToWorld.value.copy(m); STAND.uToPlan.value.copy(m).invert(); }

// THE PAGE'S LIGHTS IN THE LAB'S MATERIALS: three.js's own lines, with the gain taken off each light, and indoors the lab's own
// soft light in place of the page's (three.js's sum for a sky light, on ours)
const RE = /vec3 irradiance = getAmbientLightIrradiance\( ambientLightColor \);[\s\S]*?#pragma unroll_loop_end\s*#endif/;
function lines(indoors) {
  const c = THREE.ShaderChunk.lights_fragment_begin; if (!RE.test(c) || !c.includes('getDirectionalLightInfo( directionalLight, directLight );')) throw new Error('stand.js: three.js\'s lines for its lights are not as expected');
  const s = c.replace('getDirectionalLightInfo( directionalLight, directLight );', `$& directLight.color *= uPage${indoors ? ' * uSunIn' : ''};`).replace('getPointLightInfo( pointLight, geometryPosition, directLight );', '$& directLight.color *= uPage;').replace('getSpotLightInfo( spotLight, geometryPosition, directLight );', '$& directLight.color *= uPage;');
  return s.replace(RE, (was) => (indoors ? 'vec3 irradiance = mix( uFillLow, uFillSky, 0.5 * dot( geometryNormal, normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ) ) + 0.5 );' : was + '\n\tirradiance *= uPage;'));
}
export function pageLights(sh, indoors) { sh.fragmentShader = sh.fragmentShader.replace('#include <lights_fragment_begin>', lines(indoors)); }
// (the finished light of a material that is not lit, a lamp's glass, a screen, a pane: held steady as the rest is)
const HELD = new WeakSet();
export function held(mat) {
  if (HELD.has(mat)) return mat; HELD.add(mat); const was = mat.onBeforeCompile, key = mat.customProgramCacheKey(); plain(mat);
  mat.onBeforeCompile = (sh, r) => { was(sh, r); standUniforms(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${STAND_GLSL}`).replace('#include <opaque_fragment>', 'outgoingLight *= uGain;\n#include <opaque_fragment>'); };
  mat.customProgramCacheKey = () => key + '|held'; mat.needsUpdate = true; return mat;
}
// (the island's tone curve gives the darkest tones back some light, labs/dino/air.js; the lab is dark on purpose, and keeps the
// curve as it is. On a page without it this says nothing. airDry, above: air.js's own word for it, which it has only where
// there is a tone curve; a room's picture of itself is taken without one)
export function plain(mat) { (mat.defines ||= {}).AIR_NOLIFT = ''; return mat; }
