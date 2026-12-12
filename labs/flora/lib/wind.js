// THE WIND: one breeze for every plant and every grass tuft in a scene, so they all lean the same way at the same place
// and time, and a gust is seen rolling across a field (FLORA 7). Nothing here knows about three.js: it is GLSL text and
// a few numbers, so the Flora library's shader, the Erosion Lab's plain-WebGL2 trees and grass, and the tests all use it.
//
// The waves are not new. WIND_GLSL below is Mathwood Valley's breeze (mathwood-valley/world/objects/wind.js), the Grass
// Lab's: two waves of different size and direction rolling across the ground, a spot's lean the sum of the two. It is
// copied here letter for letter (the labs take nothing from the games) and a test checks the two copies still match.
// FIELD_GLSL turns those same waves the way the wind blows and gives every spot a lean along it: a steady push from the
// wind's strength, more in a gust's crest, a little less in the lull behind it, and a small sway across.
//
//   uniforms: windTime (seconds), windAmp, windFreq, windSpeed, windShift (as Mathwood's), and
//             uWind = (x, z: the way it blows, a unit vector; strength: 0 calm, 1 a breeze, 2 a strong wind; gusts: 0 a
//             steady wind .. 1 strong gusts)
//   floraWind(xz) -> vec3(lean x, lean z, gust 0..1): lean in metres sideways per metre of height (bend weight), and how
//             much of a gust's crest is on that spot now (0 the lull, 1 the crest)
//
// How a plant takes it (lib/grow.js, "the wind's chain"): every corner carries how far it leans for a unit of wind (its
// chain of stems from the root out, each bending from where it leaves its parent), so the whole plant leans as one, and
// a small sway of its own per stem and a flutter per leaf, never strong enough to dance.

// (copied unchanged from mathwood-valley/world/objects/wind.js: keep the two the same)
export const WIND_GLSL = `
  uniform float windTime, windAmp, windFreq, windSpeed; uniform vec2 windShift;
  vec2 windAt(vec2 p) {
    p -= windShift;
    float ph  = p.x * windFreq + p.y * windFreq * 0.85 + windTime * windSpeed;
    float ph2 = p.x * windFreq * 0.42 - p.y * windFreq * 0.55 + windTime * windSpeed * 0.6;
    return windAmp * vec2(sin(ph) + 0.5 * sin(ph2), 0.8 * (cos(ph * 0.9) + 0.5 * sin(ph2)));
  }
`;
// Mathwood's numbers (its WIND.uniforms): the lean per metre of height at the strongest, how close the waves are (per
// metre: about 30 m from crest to crest), how fast they roll (a crest crosses about 7.6 m a second)
export const WIND_WAVES = { amp: 0.12, freq: 0.16, speed: 1.6 };
// the wind as the labs start it: from a little west of south-west, a breeze, gusty
export const WIND_START = { dir: [0.86, 0.51], strength: 1, gusts: 0.7 };
// how strongly each part answers (the shader's own numbers, here so the tests and the labs can quote them):
//   steady: the push in a lull at gusts 0 (a share of amp); gust: how much a crest adds over the steady push at gusts 1;
//   across: the sway across the wind; own: a stem's sway of its own against the lean; flutter: a leaf's turn on its stalk
export const WIND_FEEL = { steady: 0.8, gust: 0.85, across: 0.22, own: 0.5, flutter: 0.14 };
// (the idea of a leaf's phase set by where it stands, so neighbours move together, is from TreeGen Studio's wind (MIT))
// a leaf's turn (WILLOW): its beat (radians a second), how fast its moment changes along the wind (radians a metre: a
// ripple rolls downwind at FLUTTER_BEAT / FLUTTER_WAVE metres a second), and how far any one leaf is off its neighbours
export const FLUTTER_BEAT = 3.3, FLUTTER_WAVE = 0.5, FLUTTER_OWN = 1.3;

// (the waves' own way: their crests run against (1, 0.85); turned so they run with the wind)
const E = [0.7619, 0.6476];
export const FIELD_GLSL = `
  uniform vec4 uWind;
  vec3 floraWind(vec2 p) {
    vec2 d = uWind.xy, dp = vec2(-d.y, d.x), e = vec2(${E[0]}, ${E[1]}), ep = vec2(-e.y, e.x);
    vec2 w = windAt(-(e * dot(p, d) + ep * dot(p, dp))) / max(windAmp, 1e-5);
    float along = dot(w, e), across = dot(w, ep), gust = clamp(along * 0.3 + 0.5, 0.0, 1.0);
    float push = windAmp * uWind.z * (${WIND_FEEL.steady.toFixed(3)} + uWind.w * ${WIND_FEEL.gust.toFixed(3)} * (gust * 2.0 - 0.8));
    return vec3(d * push + dp * (windAmp * uWind.z * uWind.w * ${WIND_FEEL.across.toFixed(3)} * across), gust);
  }
`;
export const WIND_ALL_GLSL = WIND_GLSL + FIELD_GLSL;

// THE PLANT'S MOVES IN THE WIND (FLORA 7), as one GLSL function every page that draws the library's arrays can use (the
// Erosion Lab's plain-WebGL2 trees and grass too): the world's one wind at the plant's foot (lib/wind.js) leans the whole
// plant along its chain of stems (aBendA.w: how far this corner leans for a unit of lean), every stem in the chain sways
// a little of its own (aBendA.xyz, aBendB.xyz, at the plant's own beat aBendB.w), and a leaf turns a little on its stalk
// or about its middle (aWind.y: how much, aWind.z: its own phase; card: where it turns about; face: the way it faces).
// Everything is in the plant's own frame: toWorld turns and sizes it. What leans over comes down a little, so a stem
// keeps its length.
export const SWAY_GLSL = `
vec3 floraSway(vec3 wp, vec3 base, mat3 toWorld, float sc, vec4 bendA, vec4 bendB, vec4 wind, vec3 card, vec3 face, vec3 nrm, float t) {
  vec3 wf = floraWind(base.xz);
  vec3 move = vec3(wf.x, 0.0, wf.y) * bendA.w * sc;
  float own = uWind.z * windAmp * ${WIND_FEEL.own.toFixed(3)} * (0.45 + 0.55 * wf.z), ph = t * bendB.w + dot(base.xz, vec2(0.71, 0.37));
  move += (toWorld * bendA.xyz * sin(ph) + toWorld * bendB.xyz * cos(ph)) * own;
  move += (toWorld * bendA.xyz * sin(ph * 2.31 + 1.7) + toWorld * bendB.xyz * cos(ph * 2.31 + 1.7)) * own * 0.3;          // (a second, quicker beat of the same sways, so no stem swings like a clock)
  vec3 cw = (toWorld * card) + base, fd = dot(face, face) > 0.04 ? face : nrm;
  // (WILLOW: a leaf's turn keeps step with its neighbours: its beat is set by where it stands along the wind, so a ripple
  // rolls downwind through a crown, give or take a little of its own; before, every leaf turned at a beat and a moment of
  // its own, and a crown looked to bounce at random)
  float fl = wind.y * 2.0 * ${WIND_FEEL.flutter.toFixed(3)} * uWind.z * (0.35 + 0.65 * wf.z) * sin(t * ${FLUTTER_BEAT.toFixed(3)} - dot(cw.xz, uWind.xy) * ${FLUTTER_WAVE.toFixed(3)} - cw.y * 0.2 + wind.z * ${FLUTTER_OWN.toFixed(3)} + ph * 0.5);
  move += normalize(toWorld * fd) * fl * length(wp - cw);
  float up = max((wp.y - base.y), 0.05 * sc);
  move.y -= min(dot(move.xz, move.xz) / (2.0 * up), 0.5 * up);
  return move;
}`;

// The same in JavaScript, for the tests and for anything on the main thread that wants to know the wind at a spot.
export function windAt(p, t, W = WIND_WAVES, shift = [0, 0]) {
  const x = p[0] - shift[0], z = p[1] - shift[1], ph = x * W.freq + z * W.freq * 0.85 + t * W.speed, ph2 = x * W.freq * 0.42 - z * W.freq * 0.55 + t * W.speed * 0.6;
  return [W.amp * (Math.sin(ph) + 0.5 * Math.sin(ph2)), W.amp * 0.8 * (Math.cos(ph * 0.9) + 0.5 * Math.sin(ph2))];
}
export function floraWind(p, t, { dir = WIND_START.dir, strength = WIND_START.strength, gusts = WIND_START.gusts } = {}, W = WIND_WAVES) {
  const l = Math.hypot(dir[0], dir[1]) || 1, d = [dir[0] / l, dir[1] / l], dp = [-d[1], d[0]], ep = [-E[1], E[0]];
  const a = p[0] * d[0] + p[1] * d[1], b = p[0] * dp[0] + p[1] * dp[1], w = windAt([-(E[0] * a + ep[0] * b), -(E[1] * a + ep[1] * b)], t, W).map((v) => v / W.amp);
  const along = w[0] * E[0] + w[1] * E[1], across = w[0] * ep[0] + w[1] * ep[1], gust = Math.min(1, Math.max(0, along * 0.3 + 0.5));
  const push = W.amp * strength * (WIND_FEEL.steady + gusts * WIND_FEEL.gust * (gust * 2 - 0.8)), side = W.amp * strength * gusts * WIND_FEEL.across * across;
  return [d[0] * push + dp[0] * side, d[1] * push + dp[1] * side, gust];
}
