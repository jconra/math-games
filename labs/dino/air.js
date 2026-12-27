// THE AIR AND THE DARK END (DINO VIEW 3): one haze and one shade for everything the Dino Lab draws.
//
// THE HAZE (the game's maker, 2026-12-21: "Yes (a small change; my pick)" to a blue haze that grows with distance). Before,
// three.js's fog began 900 m off and mixed in one flat colour, so the island's far peaks stood as dark and sharp as the near
// ones. In photographs of jungle islands (rigs/dino-view-3/hazem.py) the far land goes blue first and pale after: of the way
// from its own colour to the sky's at the horizon, land some kilometres off has gone a tenth in red, a fifth in green and a
// third in blue. So here:
//   - how much air lies between the eye and a spot decides it, by its true distance, the blue going first (HAZE.rgb);
//   - the air thins with height (HAZE.high metres to a third), so from high over the island it stays clear;
//   - its colour is the sky's own at the horizon that way, warm toward a low sun, through the same tone curve as the dome
//     (cloudSky.js skyAt), so at any hour far land and the far sea melt into the sky behind them with no line.
// It is written into three.js's own fog lines (ShaderChunk), which every material here already takes: whole trees, far tree
// pictures, grass, the ground, the sea and the fresh water, the animals and their flat pictures. One sum for all of them, so
// nothing takes it differently. Under the sea the old fog runs as it did (sea.js sets its colour and reach).
//
// THE SHADE (his words: "Dark green is good. Black is not. Maybe dial back shadows a bit?"). The film-like tone curve (ACES)
// has a toe: it presses the darkest tones to nothing, so ground and leaves that got a twentieth of the sun's light came out
// at a lightness of 1 to 4, where the photographs' shade is 12 to 16. The curve is kept, and what it takes from the dark end
// is given back in the shade's own colour (a deep green stays green): SHADE.lift times the light itself, fading out by the
// middle tones, so sunlit leaves, sand and sky do not change.
//
//   installAir(THREE)       once, before any material is made (main.js, first thing after three.js)
//   AIR                     the numbers every shader reads (plain objects, shared): set by setAir each frame
//   setAir({ DL, SUN, sea, under })   the day's light (daylight.js), the way to the sun, the sea's height, the eye under water
//   HAZE.amount, SHADE.depth          the two dials (the Clock window, "The light"): 0 .. 2, 1 as measured
//   hazeShares(way, eyeY)   the haze in [red, green, blue] along a way from the eye, the same sum in JavaScript (tests)
//   liftOf(v)               what the shade gives back to a tone v, the same sum (tests)
// (No three.js import: main.js hands it in, so the sums can be tested without a browser.)

import { installLamps } from './lamps.js?v=1';
// per: how much of the green the haze has taken after a kilometre of sea-level air (a share, small); rgb: the other colours'
// against it; bend: over 1, slow near and quicker further on; full, over: where even thin air is wholly sky (metres: the
// sea's edge)
export const HAZE = { amount: 1, per: 0.24, rgb: [0.5, 1, 1.75], bend: 1.6, high: 600, full: [9000, 24000] };
// lift: the share of a dark tone given back; to: the tone (on the curve's own scale) by which it has mostly faded
export const SHADE = { depth: 1, lift: 0.7, to: 0.1 };
// (what the shaders read, packed into one matrix, `all`, so a draw hands over one thing and not six: that was the whole cost
// of the haze. Its columns: k: haze per metre, how grey it is (0 but in rain), how thin the
// air is at the eye or 0 under the sea, the sea's height; away and
// toward: the sky at the horizon away from and toward the sun; glow: round the sun; sun: the way to it)
// LEAST: a share too small to see, taken off so near things have none at all and the shader can stop there
const LEAST = 0.004;
export const AIR = { all: new Float32Array([0, 0, 1, 0, 0.4, 0.55, 0.76, 0.46, 0.63, 0.82, 0, 0, 0, 0, 1, 0]), shade: { x: 0, y: 100 } };
const f = (v) => (Number.isInteger(v) ? v + '.0' : String(v));

// (the lift by the dial: 1 as measured; 0, the lightest, twice that; 2, as dark as the tone curve alone makes it)
export const liftNow = () => SHADE.lift * Math.max(0, 2 - SHADE.depth);
export function liftOf(v, lift = liftNow()) { return lift * v * Math.exp(-(v / SHADE.to) * (v / SHADE.to)); }
export function hazeShares(way, eyeY, sea = 0, amount = HAZE.amount) {
  const d = Math.hypot(way[0], way[1], way[2]), q = 1 / HAZE.high, h0 = Math.max(0, eyeY - sea), h1 = Math.max(0, h0 + way[1]), dh = (h1 - h0) * q;
  const thin = Math.abs(dh) > 0.01 ? (Math.exp(-h0 * q) - Math.exp(-h1 * q)) / dh : Math.exp(-h0 * q), od = Math.pow(d * thin * HAZE.per * amount / 1000, HAZE.bend);
  const s = Math.min(1, Math.max(0, (d - HAZE.full[0]) / (HAZE.full[1] - HAZE.full[0]))), far = amount > 0 ? s * s * (3 - 2 * s) : 0;
  return HAZE.rgb.map((c) => Math.max(0, (1 - Math.exp(-od * c) - LEAST) / (1 - LEAST), far));
}

let done = false;
export function installAir(THREE) {
  if (done) return; done = true;
  const C = THREE.ShaderChunk;
  // (the numbers, on every material that has a fog: the library's and the flat pictures' own shaders copy UniformsLib.fog;
  // plain objects, not vectors, so a copy of a material's uniforms still holds these very ones)
  const add = (u) => { u.airAll = { value: AIR.all }; u.airShade = { value: AIR.shade }; };
  add(THREE.UniformsLib.fog); for (const k of Object.keys(THREE.ShaderLib)) { const u = THREE.ShaderLib[k].uniforms; if (u && u.fogColor) add(u); }
  // the way from the eye to each point, in the world (the view's turn undone)
  C.fog_pars_vertex = '#ifdef USE_FOG\n  varying float vFogDepth; varying vec3 vAirWay;\n#endif';
  C.fog_vertex = '#ifdef USE_FOG\n  vFogDepth = - mvPosition.z; vAirWay = (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;\n#endif';
  C.fog_pars_fragment = `#ifdef USE_FOG
  uniform vec3 fogColor; uniform float fogNear; uniform float fogFar; varying float vFogDepth; varying vec3 vAirWay;
  uniform mat4 airAll;
  #define airK airAll[0]
  #define AIR_LEAST ${LEAST}
  #define AIR_THIN ${1 / HAZE.high}
  #define airAway airAll[1].xyz
  #define airToward vec3(airAll[1].w, airAll[2].xy)
  #define airGlow vec3(airAll[2].zw, airAll[3].x)
  #define airSun airAll[3].yzw
  // (how much of the sky's colour the air between has laid over a spot, in red, green and blue)
  vec3 airShares(vec3 way) {
    float d = length(way), h0 = max(cameraPosition.y - airK.w, 0.0), h1 = max(h0 + way.y, 0.0), dh = (h1 - h0) * AIR_THIN;
    float thin = abs(dh) > 0.01 ? (airK.z - exp(-h1 * AIR_THIN)) / dh : airK.z;          // (airK.z: exp(-h0 * AIR_THIN), from setAir)
    float od = pow(d * thin * airK.x + 1e-9, ${f(HAZE.bend)}), e = exp(-od * 0.25), e2 = e * e;
    // (e to the 2nd, 4th and 7th: HAZE.rgb, half, one and one and three quarters. airK.y: how grey it is: a rain's haze takes all three colours alike, weather.js)
    float far = airK.x > 0.0 ? smoothstep(${f(HAZE.full[0])}, ${f(HAZE.full[1])}, d) : 0.0;
    return max((1.0 - mix(vec3(e2, e2 * e2, e2 * e2 * e2 * e), vec3(e2 * e2), airK.y) - AIR_LEAST) / (1.0 - AIR_LEAST), vec3(far));
  }
  // (the sky at the horizon that way: cloudSky.js skyAt with no height to it)
  vec3 airColour(vec3 dir) {
    float l = length(airSun.xz), t = l < 1e-4 ? 0.0 : clamp(dot(dir.xz, airSun.xz / max(l, 1e-4)) * 0.5 + 0.5, 0.0, 1.0), sd = max(dot(dir, airSun), 0.0), s2 = sd * sd, s4 = s2 * s2, s16 = s4 * s4; s16 *= s16;
    return mix(airAway, airToward, t * t * t) + airGlow * (s4 * sd * 0.45 + s16 * s16 * s16 * 0.9);
  }
#endif`;
  // (laid over the finished colour in light, not in the screen's numbers: squared and rooted, near enough)
  C.fog_fragment = `#ifdef USE_FOG
  if (airK.z <= 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, smoothstep(fogNear, fogFar, vFogDepth));
  else {
    vec3 airF = airShares(vAirWay);
    if (airF.b > 0.0) {          // (near by there is none to lay: most of what is drawn stops here)
    vec3 airC = airColour(normalize(vAirWay));
    #if defined( TONE_MAPPING )
      airDry = 1.0;   // (the sky's colour as the dome draws it, whatever the spot itself takes)
      airC = toneMapping(airC);
    #endif
    airC = linearToOutputTexel(vec4(airC, 1.0)).rgb;
    #if ! defined( TONE_MAPPING )
      // (drawn into an off-screen picture, which holds the light itself and not the screen's numbers: mixed as it is)
      if (linearToOutputTexel(vec4(0.25)).r < 0.3) gl_FragColor.rgb = mix(gl_FragColor.rgb, airC, max(airF, 0.0)); else
    #endif
    gl_FragColor.rgb = sqrt(mix(gl_FragColor.rgb * gl_FragColor.rgb, airC * airC, max(airF, 0.0)));
    }
  }
#endif`;
  // the tone curve with its dark end given back
  const T = C.tonemapping_pars_fragment, was = 'color = ACESInputMat * color;\n\tcolor = RRTAndODTFit( color );\n\tcolor = ACESOutputMat * color;\n\treturn saturate( color );';
  if (!T.includes(was)) throw new Error('air.js: three.js\'s ACES lines are not as expected; the shade cannot be lifted');
  C.tonemapping_pars_fragment = T.replace('uniform float toneMappingExposure;', 'uniform float toneMappingExposure; uniform vec2 airShade; float airDry = 1.0;')
    .replace(was, 'float airV = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ) * airShade.y; vec3 airUp = color * ( airDry * airShade.x * exp( - airV * airV ) );\n\t' + was.replace('saturate( color )', 'saturate( color + airUp )'));
  // (nothing under the sea's surface is lifted: the sea floor goes over to the deep's own dark blue, and lifted it stood out
  // against it with an edge)
  // (only where there is a tone curve: three.js leaves it, and airDry with it, out of a material with toneMapped false and of
  // everything drawn into an off-screen picture)
  C.tonemapping_fragment = '#if defined( TONE_MAPPING )\n#ifdef AIR_NOLIFT\n  airDry = 0.0;\n#elif defined( USE_FOG )\n  airDry = smoothstep(airK.w - 2.0, airK.w, cameraPosition.y + vAirWay.y);\n#endif\n#endif\n' + C.tonemapping_fragment;
  installLamps(THREE);          // (and the light of lamps at night, written into the same lines: lamps.js)
}
// each frame, with the day's light
// thick: how many times as much haze there is, grey: how alike it takes the colours (rain: weather.js)
export function setAir({ DL, SUN, eyeY = 0, sea = 0, under = false, thick = 1, grey = 0 }) {
  const A = AIR.all, c = (i, a, k = 1) => { A[i] = a.r * k; A[i + 1] = a.g * k; A[i + 2] = a.b * k; };
  A[0] = HAZE.per * HAZE.amount * thick / 1000; A[1] = grey; A[2] = under ? 0 : Math.max(1e-30, Math.exp(-Math.max(0, eyeY - sea) / HAZE.high)); A[3] = sea;
  c(4, DL.horizon); c(7, DL.toward); c(10, DL.sun, DL.glow); A[13] = SUN.x; A[14] = SUN.y; A[15] = SUN.z;
  AIR.shade.x = liftNow(); AIR.shade.y = 1 / SHADE.to;
}
// the sea's and the fresh water's own sheets keep the tone curve as it is (their dark blue is a colour, not a shade)
export function noLift(material) { (material.defines ||= {}).AIR_NOLIFT = ''; return material; }
// a material with no fog in it (the sky's dome) takes the same tone curve
export function airOn(uniforms) { uniforms.airShade = { value: AIR.shade }; return uniforms; }
