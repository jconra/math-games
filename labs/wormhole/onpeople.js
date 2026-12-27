// THE LAB'S OWN LIGHT ON A PAGE'S PEOPLE (or anything else of the page's that is carried into the lab): the rooms are lit by sums in their own
// shader, not by lamps three.js knows of, so whoever stands in them has to be given the same sums, or they stay as grey as the page's sky makes them in
// a room that is deep red. Call once for each of their materials, before the first picture:
//   const L = { share: { value: 1 }, dark: { value: 0 }, gone: { value: 0 } };  labLit(material, L)
//   share: how much of the page's own light reaches them (1 outdoors, and before the experiment, when the page's lamps are the lab's; 0 deep in a
//          dark room), whatever the material makes of it, its highlights too
//   dark: 1 in a room of the lab after the experiment: the tone curve's lift of dark tones (../dino/air.js) let go, as in the rooms
//   gone: 0 there, 1 not there at all; between, dissolved dot by dot (a page's camera coming close behind them)
// It gives them the red battery lamps and the lamp over a bed (emergency.js), the day coming in at an open door (daylight.js) and the charging machine (charge.js), each
// where they stand, on the side it comes from, and in the dark the rooms' own faint soft light (stand.js uFillSky; ROOMS). No light is added to the page and no material is made again when any of it changes.
import * as THREE from 'three';
import { OUT } from './cut.js?v=15';
import { WAKE, WAKE_GLSL } from './calm.js?v=4';
import { DAY_GLSL, dayUniforms } from './daylight.js?v=2';
import { LAMP_GLSL, lampUniforms } from './emergency.js?v=5';
import { CHARGE_GLSL, chargeUniforms } from './charge.js?v=4';

// what comes back to them off the walls. x: the lamps' red, from the side away from them too; y: the rooms' soft light. The walls and the desks have
// that light painted on them and mirror the room besides, and people have neither: without y a coat by a white desk is a black shape. Set by
// measuring: a coat and a face are to the desk's top in the red room what they are to it with the lamps on
// (z: the same in a room whose lamps are on again, calm.js WAKE: from above more than from below, as the lamps are)
export const ROOMS = { value: new THREE.Vector3(0.8, 3, 3.4) };
// A SCREEN OR A LAMP OF ITS OWN beside them (Mathozoic Island's radio desk, home.js), in the plan: x, y, z and how strong. 0: none, and nothing is worked out for it
export const SCREEN = { value: new THREE.Vector4(0, 0, 0, 0) };
export function labLit(mat, { share, dark, gone }) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    was.call(mat, sh, r); dayUniforms(sh); lampUniforms(sh, OUT); chargeUniforms(sh); Object.assign(sh.uniforms, { uLabShare: share, uLabDark: dark, uLabGone: gone, uLabRooms: ROOMS, uLabScreen: SCREEN }, WAKE);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vLabAt; varying float vWake; uniform mat4 uToPlan;\n${WAKE_GLSL}`).replace('#include <project_vertex>', '#include <project_vertex>\nvLabAt = ( uToPlan * ( modelMatrix * vec4( transformed, 1.0 ) ) ).xyz; vWake = wakeAt( vLabAt );');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLabAt; uniform float uLabShare; uniform float uLabDark; uniform float uLabGone; uniform vec3 uLabRooms; uniform vec4 uLabScreen; varying float vWake; uniform vec3 uWakeSky; uniform vec3 uWakeLow;\n${DAY_GLSL}\n${LAMP_GLSL}\n${CHARGE_GLSL}`)
      .replace('void main() {', 'void main() {\n  if ( uLabGone > 0.0 && fract( 52.9829189 * fract( dot( floor( gl_FragCoord.xy ), vec2( 0.06711056, 0.00583715 ) ) ) ) < uLabGone ) discard;')
      .replace('#include <opaque_fragment>', `outgoingLight *= uLabShare;
{ vec3 labN = planDir( inverseTransformDirection( normal, viewMatrix ) ), labV = normalize( cutEye - vLabAt ), labE; vec2 labL = lampsOn( vLabAt, labN, labV ), labC = chargeOn( vLabAt, labN, labV ); labL.x += uLabRooms.x * lampsOn( vLabAt, - labN, labV ).x;
  labL *= 1.0 - vWake; labE = LAMPRED * labL.x + CHARGEBLUE * labC.x; if ( uLabDark > 0.0 ) labE += uLabDark * ( dayAt( vLabAt, labN ) * DAYLIGHT + mix( uLabRooms.y * mix( uFillLow, uFillSky, 0.5 * labN.y + 0.5 ), uLabRooms.z * mix( uWakeLow, uWakeSky, 0.5 * labN.y + 0.5 ), vWake ) );
  labE += bedOn( vLabAt, labN );
  if ( uLabScreen.w > 0.0 ) { vec3 labS = uLabScreen.xyz - vLabAt; float labD = dot( labS, labS ); labE += vec3( 0.55, 0.8, 1.0 ) * uLabScreen.w * max( 0.0, 0.75 * dot( labN, labS / sqrt( labD + 1e-4 ) ) + 0.25 ) / ( 0.3 + labD ); }
  // (a coat with no legs: near-black cloth gave the red room's little light back as nothing at all, and a white coat all of it. In the dark the darkest cloth gives back 5 in a hundred and white a quarter less)
  // (cloth only: on hair it made a knitted cap, on eyes a glow; not where the lamps are on again)
  vec3 labA = diffuseColor.rgb;
#ifdef CREW_SUIT
  float labB = luminance( labA );      // (the same grey laid under all three colours, and less the lighter the cloth: colour by colour it made hard blue stains of the black trim on a green jacket)
  labA = mix( labA, labA * ( 1.0 - 0.25 * smoothstep( 0.4, 0.8, labB ) ) + sqrt( labB * labB + 0.0025 ) - labB, uLabDark * ( 1.0 - vWake ) );
#endif
  outgoingLight += ( labE * BRDF_Lambert( labA ) + ( LAMPRED * labL.y + CHARGEBLUE * labC.y ) * 0.02 ) * uGain; }
#include <opaque_fragment>`);
    const t = THREE.ShaderChunk.tonemapping_fragment; if (t.includes('airDry')) sh.fragmentShader = sh.fragmentShader.replace('#include <tonemapping_fragment>', t.replace('gl_FragColor.rgb = toneMapping', 'airDry *= 1.0 - uLabDark; gl_FragColor.rgb = toneMapping'));
  };
  mat.customProgramCacheKey = () => key + '|lablit'; mat.needsUpdate = true; return mat;
}
