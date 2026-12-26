// THE LAB'S LIT MATERIALS, as every room wears them: the kit's own, with the page's light, the day at the cut, the battery lamps and the charging
// machine put in. In a file of its own, away from the cut and from the kit's catalogue of pieces, so that one room can be shown long before the
// rest of the lab is asked for (oneroom.js) in the very same materials: three.js then makes their programs once for both.
import { daylight } from './daylight.js?v=2';
import { lamplight } from './emergency.js?v=4';
import { chargelight } from './charge.js?v=3';
import { U as KU } from '../../pi-nebula/kit/materials.js';
import { STAND_GLSL, standUniforms, pageLights, plain } from './stand.js?v=1';

// is the power out? (the lab turns the kit's saved light down to a trace of itself when it is: lab.js power)
export const OUT = { get value() { return KU.bakeGain.value < 0.5 ? 1 : 0; } };
// (a pixel that catches the sun in a chrome edge or a rivet is many times brighter than any lamp, and the bloom would make a
// blot of it: held to a lit white. Every lit material of the lab goes through this)
export const CALM = 'outgoingLight = min( max( outgoingLight, vec3( 0.0 ) ), vec3( 1.9 ) ) * uGain;\n#include <opaque_fragment>';
// day: this material is indoors, and takes the day that comes in at the cut (daylight.js), and with the power out the battery
// lamps' red (emergency.js)
export function calm(mat, day = false) {
  const was = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  plain(mat);
  mat.onBeforeCompile = (sh, r) => { was(sh, r); standUniforms(sh); if (day) { daylight(sh); lamplight(sh, OUT); chargelight(sh); } pageLights(sh, day); sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${STAND_GLSL}`).replace('#include <opaque_fragment>', CALM); }; mat.customProgramCacheKey = () => key + '|calm' + (day ? 'd' : ''); return mat;
}

// the yard's own light: the sun, the soft light of the sky and the ground (world.js, lab.js)
export const YARD = { sun: { colour: 0xfff0da, strength: 3.6, way: [0.5, 0.82, 0.58] }, fill: { sky: 0xdde2e8, low: 0x5d6065, on: 0.75, out: 0.6 } };
