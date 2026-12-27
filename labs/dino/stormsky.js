// THE SKY IN A STORM: cloudSky.js's own sky (a copy kept letter for letter as its original is) with a few lines more: a storm's low torn clouds under the rest of it, dark in lumps, their rags
// drifting faster; and lightning inside the clouds: its light spreads round it through them, so their lumps show against it. Neither there in any other weather. Used just as cloudSky.js is:
// SKY_GLSL for whatever mirrors the sky (water.js), makeStormSky for the dome. weather.js sets them.
import * as THREE from 'three';
import { SKY_GLSL as SKY, makeCloudSky } from './cloudSky.js?v=1';
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('stormsky.js: cloudSky.js is written another way now (' + a.trim() + ')'); return s.replace(a, () => b); };
const HEAD = '  float skyDiscK = 1.0;\n', CLOUDS = '    col = mix(col, cl, c.x);\n';
export const SKY_GLSL = one(one(SKY, HEAD, HEAD + '  uniform vec4 stormLow, stormBolt; uniform vec3 stormBoltCol;          // (the low clouds: x how much, y their clock; lightning: the way to it, w how bright)\n'), CLOUDS, CLOUDS + `
    if (stormLow.x > 0.0 && dir.y > 0.005) {
      float k = stormLow.x * smoothstep(0.02, 0.2, dir.y), lump = 0.45;
      if (cloudOn > 0.5) { vec2 q = (from.xz - cloudShift + dir.xz * (700.0 - from.y) / max(dir.y, 0.03)) / 1900.0 + vec2(1.0, 0.4) * stormLow.y * 0.012; float w = skyF(q * 1.7 + 4.0); lump = smoothstep(0.36, 0.62, skyF(q + w * 0.9) * 0.72 + skyF(q * 3.1 + w * 1.3 + 9.0) * 0.28); }          // (the page's clouds off: an even grey)
      col *= 1.0 + k * (0.22 - 0.66 * lump); if (stormBolt.w > 0.0) { float b = max(dot(dir, stormBolt.xyz), 0.0), b2 = b * b, b4 = b2 * b2, b16 = b4 * b4; b16 *= b16; col += stormBoltCol * stormBolt.w * (b4 * 0.16 + b16 * 0.3 + b16 * b16 * b16 * 0.75) * (1.3 - 1.05 * lump); }
    }
`);
export function makeStormSky(how) {
  const S = makeCloudSky(how); Object.assign(S.uniforms, { stormLow: { value: new THREE.Vector4(0, 0, 0, 0) }, stormBolt: { value: new THREE.Vector4(0, 1, 0, 0) }, stormBoltCol: { value: new THREE.Color(0, 0, 0) } });
  const m = S.mesh.material; m.uniforms = S.uniforms; m.fragmentShader = one(m.fragmentShader, SKY, SKY_GLSL); return S;
}
