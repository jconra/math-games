// THE LAB'S LIT MATERIALS, as every room wears them: the kit's own, with the page's light, the day at the cut, the battery lamps and the charging
// machine put in. In a file of its own, away from the cut and from the kit's catalogue of pieces, so that one room can be shown long before the
// rest of the lab is asked for (oneroom.js) in the very same materials: three.js then makes their programs once for both.
import { daylight } from './daylight.js?v=2';
import { lamplight } from './emergency.js?v=4';
import { chargelight } from './charge.js?v=4';
import { U as KU } from '../../pi-nebula/kit/materials.js';
import { Color } from 'three';
import { STAND_GLSL, standUniforms, pageLights, plain } from './stand.js?v=1';
import { PLAN } from './plan.js?v=5';

// is the power out? (the lab turns the kit's saved light down to a trace of itself when it is: lab.js power)
export const OUT = { get value() { return KU.bakeGain.value < 0.5 ? 1 : 0; } };
// (a pixel that catches the sun in a chrome edge or a rivet is many times brighter than any lamp, and the bloom would make a
// blot of it: held to a lit white. Every lit material of the lab goes through this)
export const CALM = 'outgoingLight = min( max( outgoingLight, vec3( 0.0 ) ), vec3( 1.9 ) ) * uGain;\n#include <opaque_fragment>';
// ── A ROOM'S OWN LAMPS BACK ON AFTER THE EXPERIMENT (lab.js power) ── each room by itself, 0 dark to 1 as it was before it: the light its lamps left in the walls (light/<id>.bake),
// its soft light, what it mirrors, its lamps' glass and its screens; and its red battery lamps go out by as much. Which room a corner is in is asked in the vertex shader, so a pixel pays
// one number. Written here, with the materials, since no program may have to be made again when a lamp comes on. The rooms the ball took have none.
//   WAKE.uWake.value[ROOMS.indexOf('control')] = 1       uWakeSky, uWakeLow, uWakeEnv: the soft light and the mirrored one of a lit room, against a dark one's (lab.js lightIn)
export const ROOMS = ['control', 'machine', 'closet', 'fab', 'cap', 'store', 'pump', 'hall'];
const BOXES = ROOMS.flatMap((id) => { const r = PLAN.rooms.find((q) => q.id === id) || PLAN.hall.outer; return [...r.x, ...r.z]; }), NR = ROOMS.length;
export const WAKE = { uWake: { value: new Float32Array(NR) }, uWakeBox: { value: new Float32Array(BOXES) }, uWakeSky: { value: new Color() }, uWakeLow: { value: new Color() }, uWakeEnv: { value: 1 } };
export const WAKE_GLSL = `uniform float uWake[ ${NR} ]; uniform vec4 uWakeBox[ ${NR} ];
float wakeAt( vec3 p ) { for ( int i = 0; i < ${NR}; i ++ ) { vec4 b = uWakeBox[ i ]; if ( p.x > b.x && p.x < b.y && p.z > b.z && p.z < b.w ) return uWake[ i ]; } return 0.0; }`;
// what the lit materials' own lines become with it: the saved light, the soft light, the mirrored light
export const awake = (f) => f.replace(/\* uBakeGain/g, '* max( uBakeGain, vWake )').replace('mix( uFillLow, uFillSky,', 'mix( mix( uFillLow, uWakeLow, vWake ), mix( uFillSky, uWakeSky, vWake ),')
  .replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )\n  { float wakeE = mix( 1.0, uWakeEnv, vWake ); radiance *= wakeE; iblIrradiance *= wakeE; }\n#endif');
// (the maker's models: how much brighter their own screens are lit than out, things.js GLOW: a number here, so that a page's first picture need not ask for that file, tests/power.test.mjs; not on one the ball has cut through: it is dead, cut.js)
export const GLOWS = 141.667, MODEL_UP = `totalEmissiveRadiance *= mix( 1.0, ${GLOWS}, uOwn < 0.0 ? vWake : uOwn );`;
export const WAKE_HEAD = 'varying float vWake; uniform float uOwn; uniform vec3 uWakeSky; uniform vec3 uWakeLow; uniform float uWakeEnv;';
// (mat.userData.own: a machine with a switch of its own, 0 to 1, whatever its room's lamps do; under 0, as they are all born, it goes by them)
function waking(sh, mat) {
  Object.assign(sh.uniforms, WAKE); sh.uniforms.uOwn = mat.userData.own ||= { value: -1 }; sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying float vWake;\n${WAKE_GLSL}`).replace('vDayW = dayP.xyz; }', 'vDayW = dayP.xyz; vWake = wakeAt( vDayW ); }');
  sh.fragmentShader = awake(sh.fragmentShader).replace('#include <common>', `#include <common>\n${WAKE_HEAD}`).replace('outgoingLight += LAMPRED * ( lampE.x', 'outgoingLight += ( 1.0 - vWake ) * LAMPRED * ( lampE.x').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  ' + MODEL_UP);
}
// a glowing one (a lamp's glass, a screen), dark by its colour while the power is out: `up`, how many times brighter it is with its lamp lit. battery: it has the red lamps' glass in it too (cut.js)
export function wakes(mat, up, battery = false) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    was.call(mat, sh, r); Object.assign(sh.uniforms, WAKE); let v = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying float vWake;\n${WAKE_GLSL}`).replace('#include <project_vertex>', `#include <project_vertex>
{ vec4 wakeP = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  wakeP = instanceMatrix * wakeP;
#endif
  vWake = wakeAt( wakeP.xyz ); }`); if (battery) v = v.replace('lampOn = uOut;', 'lampOn = uOut * ( 1.0 - step( 0.5, wakeAt( lampW ) ) );');
    sh.vertexShader = v; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWake;').replace('#include <color_fragment>', `#include <color_fragment>\ndiffuseColor.rgb *= mix( 1.0, ${up.toFixed(3)}, vWake );`);
  };
  mat.customProgramCacheKey = () => key + '|wakes' + up.toFixed(1); mat.needsUpdate = true; return mat;
}
// day: this material is indoors, and takes the day that comes in at the cut (daylight.js), and with the power out the battery
// lamps' red (emergency.js)
export function calm(mat, day = false) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  plain(mat);
  mat.onBeforeCompile = (sh, r) => { was(sh, r); standUniforms(sh); if (day) { daylight(sh); lamplight(sh, OUT); chargelight(sh); } pageLights(sh, day); if (day) waking(sh, mat); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${STAND_GLSL}`).replace('#include <opaque_fragment>', CALM); }; mat.customProgramCacheKey = () => key + '|calm' + (day ? 'd' : ''); return mat;
}

// the yard's own light: the sun, the soft light of the sky and the ground (world.js, lab.js)
export const YARD = { sun: { colour: 0xfff0da, strength: 3.6, way: [0.5, 0.82, 0.58] }, fill: { sky: 0xdde2e8, low: 0x5d6065, on: 0.75, out: 0.6 } };
