// EVERYTHING GETS WET (weather.js): one set of numbers that every shader of the island's reads, and the few lines each wears. Dry (uWet.x 0) they do nothing at all.
//   WET                        the shared uniforms: uWet (how wet 0 .. 1, how hard it rains 0 .. 1, a clock, how much sun there is to glint in it), uWetSky (the light of the sky low down: what a
//                              wet thing mirrors), uFlash (how bright the lightning is this moment), uStep (how much standing water shivers: something heavy has put its foot down, 0 .. 1)
//   WET_GLSL                   wetDark(colour, how much it soaks up): water in the pores: darker, its colour deeper; wetShine(N, V, up): the sky in its skin, most where one looks along it
//   RAIN_GLSL                  rainRings(p, px): the tilt of the rings the drops make on standing water at a spot, metres; px a pixel's length there
//   wetPlant(material)         a plant of the Flora Library's or its far picture (kinds.js _seated)      wetThing(material, soaks)   a MeshLambert or MeshStandard material
// (The ground has lines of its own, groundTex.js; the sea, the rivers and the lakes theirs, water.js.)
import { GUST_GLSL } from './weatherrules.js?v=3';
// (four numbers and a colour, as plain as a uniform may be: no three.js is asked for here, so what wears this can be tested without it)
const four = () => ({ x: 0, y: 0, z: 0, w: 0, set(x, y, z, w) { this.x = x; this.y = y; this.z = z; this.w = w; return this; } });
const three = () => ({ r: 0, g: 0, b: 0, set(r, g, b) { this.r = r; this.g = g; this.b = b; return this; }, copy(c) { return this.set(c.r, c.g, c.b); }, add(c) { return this.set(this.r + c.r, this.g + c.g, this.b + c.b); }, multiplyScalar(k) { return this.set(this.r * k, this.g * k, this.b * k); } });
export const WET = { uWet: { value: four() }, uWetSky: { value: three() }, uFlash: { value: 0 }, uStep: { value: 0 } }, STORM = { uStorm: { value: four() } };
export const WET_GLSL = `
#ifndef WET_ON
#define WET_ON
uniform vec4 uWet; uniform vec3 uWetSky; uniform float uFlash, uStep;
vec3 flashed(vec3 c) { return mix(c, dot(c, vec3(0.2126, 0.7152, 0.0722)) * vec3(0.9, 1.0, 1.14), 0.62 * uFlash); }          // (lightning takes the colour out of things)
vec3 wetDark(vec3 c, float soaks) { float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return max(mix(vec3(l), c, 1.0 + 0.22 * uWet.x), 0.0) * (1.0 - soaks * uWet.x); }
// (rough: 1 a rough thing with water in its pores: a dull gleam at the most; 0 still water)
float wetShine(float nv, float rough) { float f = 1.0 - clamp(nv, 0.0, 1.0), f2 = f * f; return mix(0.03 + 0.62 * f2 * f2 * f, 0.022 + 0.1 * f2 * f * smoothstep(0.0, 0.3, nv), rough); }
#endif
`;
export const RAIN_GLSL = `
vec2 rainRings(vec2 p, float px) {
  vec2 g = vec2(0.0); if (px > 0.12) return g; float on = 1.0 - smoothstep(0.03, 0.12, px);
  for (int k = 0; k < 3; k++) {
    float w = 0.34 + 0.13 * float(k); vec2 q = p / w + float(k) * vec2(17.3, 5.9), i = floor(q);
    vec3 h = fract(sin(vec3(dot(i, vec2(127.1, 311.7)), dot(i, vec2(269.5, 183.3)), dot(i, vec2(419.2, 371.9)))) * 43758.5453); float T = uWet.z * (1.5 + 0.5 * h.y) + h.z * 7.0, n = floor(T), a = T - n;
    vec2 o = fract(sin(vec2(n * 12.99 + h.x * 78.2, n * 39.35 + h.y * 11.1)) * 4375.85) * 0.5 - 0.25; if (fract(h.x * 7.7 + n * 0.618) > 0.25 + 0.75 * uWet.y) continue;
    vec2 r = (q - i - 0.5 - o) * w; float l = length(r), e = (l - 0.02 - 0.16 * a) / (0.014 + 0.02 * a); g += r / max(l, 0.004) * cos(e * 1.9) * exp(-e * e) * (1.0 - a) * (1.0 - smoothstep(0.35 * w, 0.5 * w, l));
  }
  return g * (0.34 * on);
}
`;
const only = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('wet.js: this is drawn another way now (' + a + ')'); return s.replace(a, () => b); };
// A PLANT: leaves a little darker and deeper, bark a good deal, and the sky (or a low sun after the rain) in their skin. The last thing done to its light, so whole tree and far picture take the same.
// And the storm's gusts in its wind: broad fronts in place of the breeze's even waves, as far as there is a storm
const LAST = 'gl_FragColor = vec4(col * uTint, a);', LEAN = 'gust = clamp(along * 0.3 + 0.5, 0.0, 1.0);';
export function wetPlant(m) {
  const pic = !m.fragmentShader.includes('uniform vec3 uSoil');
  m.fragmentShader = only(only(m.fragmentShader, LAST, `if (uWet.x > 0.0) { float wood = ${pic ? '1.0 - leaf' : 'bark'}, nv = abs(dot(N, V)); col = wetDark(col, mix(0.2, 0.42, wood)); vec3 H = normalize(V + uSunDir); float up = 0.35 + 0.65 * clamp(N.y, 0.0, 1.0);
    col += uWet.x * (uWetSky * mix(0.62, 0.9, wood) * wetShine(nv, mix(0.93, 1.0, wood)) * up * (0.25 + 0.75 * ao) + uSunCol * uWet.w * (0.07 * pow(max(dot(N, H), 0.0), 60.0)) * ao); }
  if (uFlash > 0.0) col = flashed(col); ` + LAST), '#include <common>', '#include <common>\n' + WET_GLSL);
  if (m.vertexShader.includes(LEAN)) { m.vertexShader = only(only(m.vertexShader, LEAN, LEAN + ' if (uStorm.x > 0.0) gust = mix(gust, stormGust(p, d), uStorm.x);'), 'vec3 floraWind(vec2 p) {', GUST_GLSL + 'vec3 floraWind(vec2 p) {'); m.uniforms.uStorm = STORM.uStorm; }
  m.uniforms.uWet = WET.uWet; m.uniforms.uWetSky = WET.uWetSky; m.uniforms.uFlash = WET.uFlash; return m;
}
// A THING with one of three.js's own materials (a boulder, a log, a post): soaks: how much darker it is wet, all over
export function wetLines(sh, soaks = 0.4) {
  Object.assign(sh.uniforms, WET); if (!sh.fragmentShader.includes('WET_ON')) sh.fragmentShader = only(sh.fragmentShader, '#include <common>', '#include <common>\n' + WET_GLSL);
  sh.fragmentShader = only(sh.fragmentShader, '#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (uFlash > 0.0) diffuseColor.rgb = flashed(diffuseColor.rgb);
  if (uWet.x > 0.0) { diffuseColor.rgb = wetDark(diffuseColor.rgb, ${soaks.toFixed(2)}); vec3 wV = normalize(vViewPosition), wN = normalize(normal); float wUp = 0.3 + 0.7 * clamp(dot(wN, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), 0.0, 1.0);
    totalEmissiveRadiance += uWet.x * uWetSky * wetShine(dot(wN, wV), 0.8) * wUp; }`);
}
export function wetThing(m, soaks = 0.4) {
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey, own = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey');
  m.onBeforeCompile = (sh, r) => { if (prev) prev(sh, r); wetLines(sh, soaks); }; m.customProgramCacheKey = () => 'wet' + soaks + '|' + (own ? key.call(m) : String(prev)); m.needsUpdate = true; return m;
}
