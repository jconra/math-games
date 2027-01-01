// THE WATER (DINO SEA 1): one look for the sea, the rivers and the lakes.
// The game's maker, asked "The sea is a flat dark slab. Give the island a better sea?", 2026-12-21: "Yes: turquoise over the
// shallows, ripples, and the sky reflected (a large job)", and the same evening: "It looks like we should try to improve the
// quality of the water too".
//
// What it is made of, each part from what lies under it, round it or over it:
//   - COLOUR BY DEPTH (waterland.js throughWater). Everything under the sea, its floor and its swimmers, takes the water's colour by
//     how far down it lies, in light, before the tone curve: the red goes first, so pale sand turns turquoise, then blue.
//     The surface itself is a clear sheet with only its shine on it, where one looks down into it. Seen low along the
//     water it is solid and works the same colour out for itself from a picture of the sea's depth: real water bends light, so
//     from a boat one never sees far down through it (the old clear sheet showed the island's sides there, as pale smears).
//   - RIPPLES. One small picture of ripples (waterland.js rippleTile) read at a few sizes, each sliding at the speed such waves
//     go, less in a bay than on the open sea, less again on a river or a lake, a river's carried down its stream. They
//     only tilt the light: the surface stays flat, so a body breaks it where breath.js says it does. Far off, where a pixel holds
//     hundreds of them, the picture's smaller copies still know how rough they are: the mirror blurs, the sun's path widens.
//   - THE SKY MIRRORED, at every hour: the page's own dome (cloudSky.js, clouds, glow, stars) drawn each frame into a small round
//     picture, its smaller copies the blur for rough water. THE HILLS MIRRORED: a short walk along the mirrored
//     way over a picture of how high the island stands, trees and all (waterland.js topMap), hazed as air.js hazes the land.
//   - THE SUN'S GLINT, or the moon's, from how many of the ripples are tilted just right to flash it.
//   - THE EDGE. On sand: small waves running in, foam, and damp sand they leave behind (in the ground's shader, groundTex.js, from
//     the same sums). On rock: a dark wet line, a little broken foam. A lake's or a river's edge is where its depth runs out.
// Borrowed: colour lost by depth, the two-phase flow of the Erosion Lab's rivers (labs/erosion/water.js), and the look at sun
// and slopes after the Fishing Lab's lake; how much rough water mirrors is a sum published by Bruneton, Neyret and Holzschuch (2010).
//
//   const W = makeWater({ L, sky, forest, tier })     sky: cloudSky.js's uniforms
//   W.sea(geometry) / W.fresh(geometry)               the two sheets' materials
//   W.seen(material, floor)                           a material that may lie under the sea: a swimmer, or (floor true) the ground, which
//                                                     fades into the deep before the land file ends; a swimmer out there must not
//   W.update({ renderer, dt, under, dir, sun, hemi }) each frame before the drawing
//   W.stirUp(id, x, z, len, far), W.stirs.at(...), W.stirStep(dt)   where a sea animal comes up: stir.js, spray.js
//   W.setTier(t)      Potato: two ripples, the sky, no hills; Normal: three, the hills; Gaming: five, the hills finer
import * as THREE from 'three';
import { SKY_GLSL } from './stormsky.js?v=2';
import { makeStirs, MOST, STIR_GLSL } from './stir.js?v=2';
import { makeSpray } from './spray.js?v=2';
import { WET, WET_GLSL, RAIN_GLSL } from './wet.js?v=3';
import { depthMap, topMap, freshAttributes, whiteWater, rocksInWater, ROCKS, ROCK_WAYS, ROCK_ROWS, rippleTile, SEA_WATER, FRESH_WATER, BED, NEAR_LO, NEAR_HI, DEEPEST, SHORE, SLOPE, SLOPE2 } from './waterland.js?v=5';

const TIER_NO = { potato: 0, normal: 1, gaming: 2 }, TIERS = ['potato', 'normal', 'gaming'], MIRROR = [128, 256, 512];
const f = (v) => { const s = String(+(+v).toFixed(6)); return /[.e]/.test(s) ? s : s + '.0'; }, v3 = (a) => 'vec3(' + a.map(f).join(', ') + ')';

// what lies under the sea, as it looks through the water over it (waterland.js throughWater; from under the surface the light
// only fades on its way down, and the fog does the distance)
export const THROUGH_GLSL = `
uniform vec3 wLight; uniform float wSeaY, wUnder, wHalf;
// (how much of the floor still shows at a depth; none at the edge of the land file, where the floor itself ends)
float wShown(float d, vec2 p) { vec2 e = abs(p); return (1.0 - smoothstep(${f(SEA_WATER.gone[0])}, ${f(SEA_WATER.gone[1])}, d)) * (1.0 - smoothstep(wHalf - 260.0, wHalf - 20.0, max(e.x, e.y))); }
vec3 throughWater(vec3 c, float d, vec2 p) {
  if (d <= 0.0) return c;
  if (wUnder > 0.5) return mix(${v3(SEA_WATER.deep)} * wLight * 0.5, c, exp(-${v3([0.055, 0.03, 0.024])} * d));
  vec3 t = exp(-${v3(SEA_WATER.k)} * (${f(SEA_WATER.way)} * d * d / (d + ${f(SEA_WATER.thin)}))) * wShown(d, p);
  return c * t + ${v3(SEA_WATER.deep)} * wLight * (1.0 - t);
}`;
// the sea's floor and its edge, the same sums for the sheet and for the ground under it
export const SHORE_GLSL = `
uniform sampler2D wRip, wBed; uniform float wTime;
// (how much of the sea's edge a spot of ground is: none inland)
float seaSide(vec2 p) { return smoothstep(0.0, ${f(SHORE * 0.5)}, texture2D(wBed, p / (2.0 * wHalf) + 0.5).a); }
// the floor's own colour: pale sand, rock where it is rocky, dark patches of weed and coral from a couple of metres down
vec3 seaBed(vec2 p, float rock, float d) {
  float a = texture2D(wRip, p / 173.0 + 0.2).b, b = texture2D(wRip, vec2(p.y, -p.x) / 47.0).b;
  float e = texture2D(wRip, p / 13.0).b, w = 0.035 + 0.007 * min(d, 14.0), weed = smoothstep(0.6 - w, 0.6 + w, a * 0.55 + b * 0.3 + e * 0.15 + rock * 0.12) * (0.75 + 0.5 * e) * smoothstep(1.4, 5.0, d);   // (ragged edges, softer the deeper they lie)
  return mix(mix(mix(${v3(BED.wet)}, ${v3(BED.sand)}, smoothstep(0.1, 2.2, d)) * (0.88 + 0.24 * b), ${v3(BED.rock)} * (0.7 + 0.6 * b), rock), ${v3(BED.weed)}, weed * 0.62);
}
// how high the small waves have run up the beach just here, just now (metres over the still sea)
float swash(vec2 p) { float n = texture2D(wRip, p / 83.0).b; return 0.05 + 0.12 * sin(wTime * 0.75 + n * 14.0) + 0.05 * sin(wTime * 1.7 + n * 31.0); }
// foam at a height over the still sea (under 0 in the water), on sand and on rock
float shoreFoam(vec2 p, float h, float rock, float px) {
  float lace = texture2D(wRip, p / 4.1 + wTime * vec2(0.013, -0.01)).b * 0.5 + texture2D(wRip, p.yx / 1.23 - wTime * 0.02).b * 0.5, n = texture2D(wRip, p / 83.0).b, big = texture2D(wRip, p / 29.0 + 0.4).b;
  float s = swash(p), soft = 0.03 + px;
  // (the wave's own rim, and a second and third small wave on their way in, each breaking as it comes into the shallows)
  float rim = smoothstep(s - 0.34 - soft - px * 2.0, s - 0.02, h) * (1.0 - smoothstep(s, s + soft, h));
  float ph = fract(wTime * 0.075 + n * 2.2), at = -mix(1.3, 0.12, ph), wave = (1.0 - smoothstep(0.0, 0.16 + 0.1 * ph + px * 1.5, abs(h - at))) * smoothstep(0.0, 0.35, ph) * (1.0 - smoothstep(0.8, 1.0, ph)) * smoothstep(0.42, 0.6, big);
  float beach = max(rim * (0.35 + 0.65 * rim), wave * (0.65 + min(px * 2.0, 0.35)));
  float rocks = smoothstep(-0.75, -0.05, h) * (1.0 - smoothstep(0.0, 0.3 + 0.3 * n, h)) * smoothstep(0.5, 0.68, big + 0.13 * sin(wTime * 0.9 + n * 17.0)) * 0.75 * (1.0 - smoothstep(0.1, 0.26, px));
  float k = mix(beach, rocks, smoothstep(0.35, 0.7, rock));
  float far = smoothstep(0.05, 0.3, px);   // (from far off the lace is smaller than a pixel: an even, thinner white)
  return min(1.0, k * 1.5) * mix(smoothstep(0.62 - 0.36 * k, 0.71 - 0.34 * k, lace), 0.8, far) * mix(0.6 + 0.6 * smoothstep(0.3, 0.6, texture2D(wRip, p / 0.41).b), 0.92, far) * 0.92;
}
// the floor below a cliff, from above: the land's big triangles show as hard folds there, so steep rock is lost in the deep's own colour within
// a few metres. On the floor and not on the sheet: whatever swims in front of it is still seen
vec3 cliffFoot(vec3 c, vec3 at) {
  float d = wSeaY - at.y; if (d < 0.5 || wUnder > 0.5) return c;
  // (a cliff's foot has rock or the deep on every side; a pit in a bay has sand by it, and keeps its colour)
  vec2 uv = at.xz / (2.0 * wHalf) + 0.5, o = vec2(20.0, 0.0) / (2.0 * wHalf);
  float all = min(min(texture2D(wBed, uv + o.xy).b, texture2D(wBed, uv - o.xy).b), min(texture2D(wBed, uv + o.yx).b, texture2D(wBed, uv - o.yx).b));
  float wall = smoothstep(0.3, 0.75, all) * (1.0 - smoothstep(110.0, 260.0, distance(cameraPosition, at)));   // (far off the folds are too small to see)
  return mix(${v3(SEA_WATER.deep)} * wLight, c, exp((0.5 - d) * 0.5 * wall));
}`;

const VERT = `
#ifdef FRESH
attribute float wDepth, wChurn; attribute vec3 wFlow; varying float vDepth, vChurn; varying vec3 vFlow;
#endif
varying vec3 vP;
#include <common>
#include <fog_pars_vertex>
void main() {
  vP = (modelMatrix * vec4(position, 1.0)).xyz;
#ifdef FRESH
  vDepth = wDepth; vFlow = wFlow; vChurn = wChurn;
#endif
  vec4 mvPosition = viewMatrix * vec4(vP, 1.0); gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAG = `
varying vec3 vP;
#ifdef FRESH
varying float vDepth, vChurn; varying vec3 vFlow; uniform sampler2D wRockAt, wRocks, wFoam;
#endif
uniform sampler2D wSky, wTop; uniform vec3 wDir, wSun, wLand; uniform float wTopMost, wSkySize;
#include <common>
#include <fog_pars_fragment>
${THROUGH_GLSL}
${SHORE_GLSL}
${WET_GLSL}${RAIN_GLSL}
#ifdef FRESH
// WHITE WATER ON A ROCK (waterland.js rocksInWater): piled up where the river runs at it, thin round its sides, two trails from its shoulders and
// a broken patch behind it. id: the rock's number. -> 0 to 1
#define ROCK_ROW(id, r) texture2D(wRocks, vec2((id + 0.5) / 256.0, (r + 0.5) / ${f(ROCK_ROWS)}))
float rim(float id, float k) { k = mod(k, ${f(ROCK_WAYS)}); vec4 v = ROCK_ROW(id, 1.0 + floor(k / 4.0)); k = mod(k, 4.0); return k < 0.5 ? v.x : k < 1.5 ? v.y : k < 2.5 ? v.z : v.w; }
float onRock(float id, vec2 p) {
  if (id < 0.5) return 0.0; vec4 A = ROCK_ROW(id, 0.0); if (A.w <= 0.0) return 0.0; vec4 B = ROCK_ROW(id, 5.0);
  vec2 q = p - A.xy, f = vec2(cos(A.z), sin(A.z)); float l = length(q), t = (atan(q.y, q.x) / 6.28318 + 1.0) * ${f(ROCK_WAYS)}, d = l - mix(rim(id, floor(t)), rim(id, floor(t) + 1.0), fract(t)), face = -dot(q / max(l, 0.01), f), wob = texture2D(wFoam, p / 6.0 - wTime * 0.07 * f).r - 0.5;
  float wide = 0.6 + (0.3 + 1.5 * smoothstep(-0.2, 0.8, face)) * min(1.0, 0.4 + B.z * 0.2), ring = 1.0 - smoothstep(0.15 * wide, wide, d + wob * 0.9);
  float a = dot(q, f) - B.y * 0.6, c = abs(dot(q, vec2(-f.y, f.x))), far = 2.0 + 1.5 * B.z, on = smoothstep(-0.3 * B.z, 0.2 * B.z, a) * (1.0 - smoothstep(0.2 * far, far + B.y * 0.4, a));
  float trail = 1.0 - smoothstep(0.2, 0.9 + 0.1 * max(a, 0.0), abs(c - B.x * 0.95 + wob * 0.9)), back = (1.0 - smoothstep(0.5 * B.x, B.x, c)) * 0.5;
  return A.w * max(ring * (0.65 + 0.35 * smoothstep(-0.3, 0.6, face)), on * max(trail * 0.7, back));
}
#else
${STIR_GLSL}
#endif
#if __VERSION__ >= 300
  #define AT_LOD(t, uv, l) textureLod(t, uv, l)
#else
  #define AT_LOD(t, uv, l) texture2D(t, uv)
#endif
// (one size of ripples: the tile's slopes at a spot, added to g, their roughness lost to the pixel to v; turned by a, L metres
// across, going w metres a second, m how steep; px a pixel's length there: a tile only a few pixels long goes over to plain roughness,
// or its rows would show)
void ripples(vec2 p, float a, float L, float w, float m, float px, inout vec2 g, inout float v) {
  float c = cos(a), s = sin(a); vec2 q = vec2(c * p.x + s * p.y, -s * p.x + c * p.y);
  vec4 t = texture2D(wRip, (q - vec2(0.91, 0.41) * w * wTime) / L);
  float on = 1.0 - smoothstep(0.08, 0.4, px / L); vec2 k = (t.rg - 0.5) * ${f(2 * SLOPE)} * on; v += m * m * max(0.0, t.a * ${f(SLOPE2)} - dot(k, k)); g += m * vec2(c * k.x - s * k.y, s * k.x + c * k.y);
}
// the sky in a direction, blurred by how rough the water is (rough: its usual slope)
vec3 skyIn(vec3 r, float rough) { r = normalize(vec3(r.x, max(r.y, 0.0), r.z)); vec2 u = r.xz / (1.0 + r.y) * 0.485 + 0.5;
  return AT_LOD(wSky, u, max(0.0, log2(rough * wSkySize * 0.55 + 1e-4))).rgb; }
#if WATER_TIER > 0
#ifdef FRESH
  #define HILL_SOFT 0.03
  #define HILL_AT 70.0
#else
  #define HILL_SOFT 0.014
  #define HILL_AT 300.0
#endif
// THE HILLS: along the mirrored way, each look half as far again as the last: whatever stands over the line there covers what is behind
// it, nearest first, its edge as soft as the water is rough. Where the looks fall is shifted from spot to spot by the ripples, so
// their steps never show as bands. rgb the colour, a how much of the way is covered
vec4 hillsIn(vec3 p, vec3 r, float rough) {
  float A = 0.0, far = 0.0, t = 7.0 * (1.0 + HILL_STEP * 1.6 * texture2D(wRip, p.xz / 7.3 + wTime * 0.01).b); vec3 c = vec3(0.0); r.y = max(r.y, 0.0);
  for (int i = 0; i < HILL_LOOKS; i++) {
    vec3 q = p + r * t; vec4 m = AT_LOD(wTop, q.xz / (2.0 * wHalf) + 0.5, max(0.0, log2(t * HILL_STEP / 24.0)));
    float e = (m.a * m.a * wTopMost + wSeaY - q.y) / t, a = step(0.004, m.a) * smoothstep(-0.4, 0.8, e / (rough * 0.8 + HILL_SOFT + 1.6 / t)) * (1.0 - A);
    c += a * m.rgb * m.rgb; far += a * t; A += a;
    t *= 1.0 + HILL_STEP;
  }
  if (A < 0.004) return vec4(0.0); c /= A; float tb = far / A;
  // (leaves and ledges: broken light and dark by the way the mirror looks, so the ripples have something to break up)
  vec3 h = p + r * HILL_AT; 
  // (the sun on them: high up, on all of them a little; low, on those that stand across from it, the ones before it dark)
  float up = clamp(wDir.y, 0.0, 1.0); vec2 rh = r.xz / max(length(r.xz), 1e-3); vec3 on = wLand + wSun * 0.3183 * smoothstep(0.0, 0.06, up) * (0.45 * up + 0.62 * sqrt(1.0 - up * up) * clamp(0.42 - 0.58 * dot(rh, normalize(wDir.xz + 1e-4)), 0.0, 1.0));
  c *= on * (0.9 + 1.45 * mix(0.35, 1.0, smoothstep(0.03, 0.16, r.y)) * smoothstep(0.25, 0.8, AT_LOD(wRip, vec2(h.x + h.z, h.y * 1.7) / (0.8 * HILL_AT), 1.0).b)); float a = A;
#ifdef USE_FOG
  vec3 way = vAirWay + r * tb; c = mix(c, airColour(normalize(way)), clamp(airShares(way), 0.0, 1.0));
#endif
  return vec4(c, a);
}
#endif
void main() {
  vec3 way = cameraPosition - vP; float dist = length(way); vec3 V = way / dist; vec2 p = vP.xz; float px = dist * 0.0011 / max(0.08, abs(V.y));   // (px: a pixel's length on the water, near enough)
  vec2 g = vec2(0.0); float var = 0.0;
#ifdef FRESH
  float d = vDepth, rock = 0.5, open = 0.0;
  if (d < -0.03) discard;
  // (a river's ripples are carried down it for 1.6 s and fade as a second lot fades in, so nothing stretches; a lake's drift)
  float fl = length(vFlow.xy), st = vFlow.z, speed = (0.35 + 3.0 * sqrt(max(st, 0.0))) * smoothstep(0.05, 0.5, fl); vec2 fd = vFlow.xy / max(fl, 1e-3) * speed;
  float t0 = fract(wTime / 1.6), t1 = fract(wTime / 1.6 + 0.5), w0 = 1.0 - abs(2.0 * t0 - 1.0), k = 0.028 + 0.05 * smoothstep(0.05, 0.5, fl) + 0.3 * smoothstep(0.01, 0.2, st);
  float calm = 0.45 + 0.9 * texture2D(wRip, p / 131.0 + wTime * 0.002).b; k *= calm;
  { vec2 a = vec2(0.0), b = vec2(0.0); float va = 0.0, vb = 0.0; ripples(p - fd * 1.6 * t0, 0.7, 6.1, 0.3, k, px, a, va); ripples(p - fd * 1.6 * t1 + 3.7, 0.7, 6.1, 0.3, k, px, b, vb); g = mix(b, a, w0); var = mix(vb, va, w0); }
  #if WATER_TIER > 0
  ripples(p - fd * 0.5 * sin(wTime * 0.2), 2.5, 2.3, 0.22, k * 0.8, px, g, var);
  #endif
#else
  // (the sea: its floor under this spot; the edge of the land file is the deep)
  vec2 uv = p / (2.0 * wHalf) + 0.5; vec4 b = texture2D(wBed, uv); float hn = ${f(NEAR_LO)} + ${f(NEAR_HI - NEAR_LO)} * b.r, d = hn > ${f(NEAR_LO + 0.6)} ? -hn : max(-hn, ${f(DEEPEST)} * b.g * b.g), rock = b.b, off = clamp((b.a - ${f(SHORE)}) * ${f(1/(1-0.25))}, 0.0, 1.0);
  if (b.a < ${f(SHORE * 0.35)}) discard;   // (inland: a lake's bed may lie under the sea's level, and the sea is not there)
  float out_ = smoothstep(wHalf - 200.0, wHalf, max(abs(p.x), abs(p.y))), open = mix(off, 1.0, out_);
  // (gusts: broad patches of the sea rougher and smoother, so from high up it is never one even sheet)
  vec2 gp = p + 700.0 * vec2(texture2D(wRip, p / 9100.0).b, texture2D(wRip, p.yx / 7300.0 + 0.3).b);   // (pulled about, so they never stand in rows)
  float gust = mix(0.5, texture2D(wRip, gp / 1370.0 + wTime * vec2(0.0011, 0.0004)).b, 1.0 - smoothstep(8.0, 40.0, px)) * 0.6 + mix(0.5, texture2D(wRip, gp.yx / 417.0 - wTime * 0.002).b, 1.0 - smoothstep(4.0, 16.0, px)) * 0.4;
  float k = mix(0.5, 1.0, smoothstep(0.0, 0.8, open)) * (0.25 + 1.5 * smoothstep(0.3, 0.72, gust));
  // (the ripples' places pulled about a little by a broad noise, so the tile never shows as rows)
  vec2 still = p; p += 5.0 * vec2(texture2D(wRip, p / 337.0).b, texture2D(wRip, p.yx / 293.0 + 0.5).b);
  ripples(p, 0.0, 13.0, 1.6, 0.08 * k, px, g, var);
  ripples(p, 0.5, 61.0, 3.4, 0.05 * k * smoothstep(0.02, 0.4, open), px, g, var);
  #if WATER_TIER > 0
  ripples(p, -0.6, 4.3, 0.75, 0.1 * k, px, g, var); ripples(p, 0.9, 1.7, 0.45, 0.085 * k, px, g, var);
  #endif
  #if WATER_TIER > 1
  ripples(p, 1.9, 5.3, 0.9, 0.06 * k, px, g, var); ripples(p, 0.25, 173.0, 6.5, 0.022 * k * open, px, g, var);
  #endif
  p = still;
  float splash = 0.0, crest = 0.0;
  // (DINO VIEW 5: a ring from high up, and by night, was hardly to be seen: with next to nothing mirrored, or only a dark sky, all there is
  // of it is the light through its crests, so there is more of that there. By day from near the water, as it was)
  stirred(p, px, (1.0 + 4.0 * smoothstep(0.35, 0.85, V.y)) * (1.0 + 2.0 * (1.0 - smoothstep(0.25, 0.7, wLight.g))), g, splash, crest);
#endif
  // RAIN ON IT (weather.js): each drop's ring near by; further off, where they are smaller than a pixel, a rougher, duller water
  if (uWet.y > 0.0) { g += rainRings(vP.xz, px) * (2.6 * min(1.0, uWet.y * 1.5)); var += 0.006 * uWet.y * (0.35 + 0.65 * smoothstep(0.02, 0.12, px)); }
  #ifdef FRESH
  float flat_ = 0.5 * k; var += 0.0004;
  #else
  float flat_ = 0.1 * k;
  #endif
  var += 0.00035 + 0.002 * k * k; float rough = sqrt(var * 0.5);   // (var both ways together; rough one way)
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
#ifndef FRESH
  if (wUnder > 0.5) {
    // FROM UNDER THE WATER: straight up through it the sky, squeezed into a round window (water bends the light); past its edge the
    // surface is a mirror of the blue below it. The ripples break up the window's edge
    vec3 I = -V, r = refract(I, -N, 1.333); float in_ = dot(r, r) > 0.5 ? 1.0 : 0.0, cs = max(dot(I, N), 0.0), edge = in_ * smoothstep(0.655, 0.76, cs);
    vec3 up = skyIn(vec3(r.x, abs(r.y), r.z), rough), H = normalize(wDir * 1.333 - I); float s = pow(max(dot(normalize(vec3(r.x, abs(r.y), r.z)), wDir), 0.0), 90.0) * in_;
    gl_FragColor = vec4(up * ${v3([0.62, 0.95, 0.95])} + wSun * s * 0.6, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb = mix(fogColor * (0.96 + 0.9 * (g.x + g.y)), gl_FragColor.rgb, edge);
    #include <fog_fragment>
    return;
  }
#endif
  // HOW MUCH IT MIRRORS, and the way the mirror looks: a rough water seen low is seen by its near sides, which tilt to the eye
  float c = max(dot(V, N), 0.02), F = 0.02 + 0.98 * pow(1.0 - c, 5.0 * exp(-2.69 * rough)) / (1.0 + 22.7 * pow(rough, 1.5));
  vec3 R = reflect(-V, N); R.y = sqrt(R.y * R.y + flat_ * flat_) + 0.6 * rough * (1.0 - c);   // (flat_: never quite level, or a dark line runs round every mirrored thing)
  R = normalize(R);
  vec3 mir = skyIn(R, rough); float clear_ = 1.0;
#if WATER_TIER > 0
  { vec4 hl = hillsIn(vP, R, rough); mir = mix(mir, hl.rgb, hl.a); clear_ = 1.0 - hl.a; }
#endif
  // THE GLINT: how many of the ripples here are tilted just so
  vec3 H = normalize(V + wDir); vec2 hs = -H.xz / H.y - g; float s2 = var + 0.0002;
  float glint = exp(-dot(hs, hs) / s2) / (3.1416 * s2) * (0.02 + 0.98 * pow(1.0 - max(dot(V, H), 0.0), 5.0)) / (4.0 * max(V.y, 0.12) * H.y * H.y * H.y * H.y) * clear_ * smoothstep(0.0, 0.05, wDir.y);
  // (fresh water never turns white: from high up its ripples are smaller than a pixel and the sun's glitter runs together into one patch, so
  // it is only a sheen there, and on a narrow stream at any height)
#ifdef FRESH
  float bright = mix(6.0, 0.09, smoothstep(12.0, 80.0, dist)) * mix(0.04, 1.0, smoothstep(0.5, 1.1, d));
  vec3 shine = wSun * glint * bright / (glint + bright);
#else
  vec3 shine = wSun * min(glint, 6.0);
#endif
  // ITS OWN COLOUR, and how much of it is the sheet's to give: all where one looks low along it, none where one looks down into it
#ifdef FRESH
  vec3 T = exp(-${v3(FRESH_WATER.k)} * (${f(FRESH_WATER.way)} * max(d, 0.0))); float low = 1.0 - smoothstep(0.1, 0.4, V.y), own = max(max(1.0 - T.g, 0.7 * smoothstep(0.0, 0.2, d)), low * smoothstep(0.0, 0.25, d));
  vec3 body = ${v3(FRESH_WATER.deep)} * wLight * (1.0 + 0.5 * T); float white = 0.0;
  // WHITE WATER: how much of the water here is froth (steep, churned, at a rock, over a shallow edge), and its lace, drawn out along the stream and carried down it.
  // Where it falls down a face it is a white sheet, its streaks sliding down
  vec2 ids = texture2D(wRockAt, p / (2.0 * wHalf) + 0.5).rg * 255.0; float rocky = max(onRock(floor(ids.x + 0.5), p), onRock(floor(ids.y + 0.5), p));
  // (a rapid is white in patches that keep their places, with green tongues of smooth water between them)
  float patch_ = smoothstep(0.25, 0.75, texture2D(wFoam, p / 37.0).r), edgy = (1.0 - smoothstep(0.0, 0.3, d)) * smoothstep(0.05, 0.3, st) * 0.4;
  float froth = max(max(max(smoothstep(0.08, 0.7, st) * 0.85, vChurn * vChurn * 0.7) * (0.35 + 0.85 * patch_), edgy), rocky), fall = smoothstep(0.6, 1.25, st);
  float lump = 0.6;
  if (froth > 0.01) {
    // (looked up along the stream and across it, three looks drawn out down it, and thick froth is lumps, thin is a net)
    vec2 al = fl > 0.02 ? vFlow.xy / fl : vec2(1.0, 0.0), q0 = p - fd * 1.6 * t0, q1 = p - fd * 1.6 * t1 + 3.7; vec2 la = vec2(0.0), lb = la;
    for (int i = 0; i < 3; i++) { vec2 o = al * 0.32 * float(i); la += texture2D(wFoam, (q0 + o) / 4.1).rb; lb += texture2D(wFoam, (q1 + o) / 4.1).rb; }
    vec2 l2 = mix(lb, la, w0) / 3.0; lump = mix(clamp(0.5 + (l2.x - 0.45) * 2.0, 0.0, 1.0), 0.6, smoothstep(0.1, 0.6, px)); float lace = clamp(0.5 + (mix(l2.y, l2.x, 0.35 + 0.5 * froth) - 0.42) * 2.0, 0.0, 1.0), at = 1.12 - 0.95 * froth;
    white = mix(smoothstep(at - 0.25, at + 0.25, lace) * mix(0.6, 0.94, froth), froth * froth * 0.8, smoothstep(0.3, 1.2, px)) * smoothstep(0.0, 0.1, froth);
  }
  if (fall > 0.0) {
    float side = abs(vFlow.x - vFlow.y) > abs(vFlow.x + vFlow.y) ? vP.x + vP.z : vP.x - vP.z, s1 = texture2D(wFoam, vec2(side / 9.0, vP.y / 26.0 + wTime * 0.3)).g, s2 = texture2D(wFoam, vec2(side / 4.3 + 0.3, vP.y / 15.0 + wTime * 0.62)).g;
    float sh = clamp(0.5 + (s1 * 0.5 + s2 * 0.5 - 0.5) * 2.6, 0.0, 1.0); white = max(white, fall * (0.35 + 0.62 * sh)); lump = mix(lump, sh, fall);
  }
  float edge = smoothstep(-0.03, 0.05 + 0.4 * px * 0.05, d);
#else
  float far = smoothstep(35.0, 220.0, dist), low = 1.0 - smoothstep(mix(0.08, 0.3, far), mix(0.26, 0.62, far), V.y), own = low;
  float ds = d;
  #if WATER_TIER > 0
  // (close by, seen from the side, the shallows' own colour from the floor a few metres round, so a beach's drop-off is a soft change of
  // colour and never a line. Only in the first metres of depth: over deeper water it would hide the animals)
  float cover = 0.65 * (1.0 - smoothstep(0.2, 0.42, V.y)) * (1.0 - smoothstep(110.0, 260.0, dist)) * (1.0 - rock) * smoothstep(0.1, 1.2, d) * (1.0 - smoothstep(2.0, 4.0, d));
  if (cover > 0.0) { vec2 o = vec2(5.0, 0.0) / (2.0 * wHalf); ds = max(0.0, -(${f(NEAR_LO)} + ${f((NEAR_HI - NEAR_LO) / 4)} * (texture2D(wBed, uv + o.xy).r + texture2D(wBed, uv - o.xy).r + texture2D(wBed, uv + o.yx).r + texture2D(wBed, uv - o.yx).r)));
    ds = mix(d, ds, min(1.0, cover * 1.5)); own = max(own, cover); }
  #endif
  vec3 body = throughWater(seaBed(p, rock, ds) * wLight, max(ds, 0.0), p);
  shine += vec3(0.03, 0.12, 0.13) * wLight * crest * (1.0 - F);
  float white = WATER_TIER > 0 && d < 1.6 ? shoreFoam(p, -d, rock, min(px * 0.12, 0.3)) : 0.0; white = max(white, min(1.0, splash));
  float edge = smoothstep(-0.02, 0.06, d + white);
#endif
  vec3 foam = vec3(0.78, 0.8, 0.8) * wLight * 0.9;
#ifdef FRESH
  foam *= 0.5 + 0.6 * lump;   // (thick froth has its own light and dark)
#endif
  // (put together so that blended over what is drawn under it, own = 0 leaves the drawn floor and its swimmers in full)
  vec3 light = mir * F + shine; float a = 1.0 - (1.0 - F) * (1.0 - own);
  a = max(a, clamp(dot(shine, vec3(0.33)) * 0.8, 0.0, 1.0));
  vec3 col = (light + (1.0 - F) * own * body) / max(a, 1e-3);
  col = mix(col, foam, white); a = mix(a, 1.0, white);
  gl_FragColor = vec4(col, a * edge);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// (made: its three pictures if they are made already, a piece at a time: { top, bed, ripples }, waterland.js's topMap, depthMap and rippleTile)
export function makeWater({ L, sky, forest, tier = 'normal', made = null }) {
  let t = TIER_NO[tier] ?? 1, webgl2 = true; const mats = [];
  const stirs = makeStirs(TIERS[t]), stirA = () => Array.from({ length: MOST[TIERS[t]] }, () => new THREE.Vector4()), spray = makeSpray(TIERS[t]);
  const A = new Float32Array(MOST.gaming * 4), B = new Float32Array(MOST.gaming * 4);
  const tex = (data, n, wrap, aniso = 1) => { const x = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.UnsignedByteType); x.wrapS = x.wrapT = wrap ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; x.magFilter = THREE.LinearFilter; x.minFilter = THREE.LinearMipmapLinearFilter; x.generateMipmaps = true; x.anisotropy = aniso; x.colorSpace = THREE.NoColorSpace; x.needsUpdate = true; return x; };
  const T = made ? made.top : topMap(L, forest), bed = tex(made ? made.bed : depthMap(L), L.n, false); bed.minFilter = THREE.LinearFilter; bed.generateMipmaps = false;
  const U = {
    wLight: { value: new THREE.Color(1, 1, 1) }, wSeaY: { value: L.sea }, wUnder: { value: 0 }, wHalf: { value: L.world / 2 }, wTime: { value: 0 },
    wRip: { value: tex(made ? made.ripples : rippleTile(256), 256, true, 8) }, wBed: { value: bed }, wTop: { value: tex(T.data, T.size, false) }, wTopMost: { value: T.most },
    wSky: { value: null }, wSkySize: { value: 256 }, wDir: { value: new THREE.Vector3(0, 1, 0) }, wSun: { value: new THREE.Color(1, 1, 1) }, wLand: { value: new THREE.Color(1, 1, 1) },
    wRockAt: { value: null }, wRocks: { value: null }, wFoam: { value: null },          // (the rocks that stand in rivers: rocks(), below; the foam's picture: waterland.js foamSteps)
    wStirs: { value: 0 }, wStirA: { value: stirA() }, wStirB: { value: stirA() },
  };
  spray.light(U.wLight);
  const near2 = new Uint8Array(L.n * L.n * 2), rows = new Float32Array((ROCKS + 1) * ROCK_ROWS * 4); let rockNo = new Map();
  { const x = new THREE.DataTexture(near2, L.n, L.n, THREE.RGFormat, THREE.UnsignedByteType); x.unpackAlignment = 2; x.needsUpdate = true; U.wRockAt.value = x; const y = new THREE.DataTexture(rows, ROCKS + 1, ROCK_ROWS, THREE.RGBAFormat, THREE.FloatType); y.needsUpdate = true; U.wRocks.value = y; }
  // the sky, round: straight up in the middle, the horizon at the rim (cloudSky.js's own sum, with no sun's disc: the glint is that)
  const skyMat = new THREE.ShaderMaterial({ uniforms: { ...sky, wEye: { value: new THREE.Vector3() } }, depthTest: false, depthWrite: false, fog: false, toneMapped: false,
    vertexShader: 'varying vec2 vQ; void main() { vQ = position.xy; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: SKY_GLSL + 'varying vec2 vQ; uniform vec3 wEye; void main() { skyDiscK = 0.0; vec2 q = vQ / 0.97; float l = min(dot(q, q), 1.0); q *= dot(q, q) > 1.0 ? inversesqrt(dot(q, q)) : 1.0; gl_FragColor = vec4(min(skyAt(wEye, normalize(vec3(2.0 * q.x, 1.0 - l, 2.0 * q.y))), vec3(8.0)), 1.0); }' });
  const tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const skyMesh = new THREE.Mesh(tri, skyMat); skyMesh.frustumCulled = false; const skyScene = new THREE.Scene(), skyCam = new THREE.Camera(); skyScene.add(skyMesh);
  let rt = null, rtSize = 0;
  function mirror() {
    if (rtSize !== MIRROR[t]) { if (rt) rt.dispose(); rtSize = MIRROR[t]; rt = new THREE.WebGLRenderTarget(rtSize, rtSize, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, stencilBuffer: false }); U.wSky.value = rt.texture; U.wSkySize.value = rtSize; }
  }
  function mirrorSky(renderer, eye) {
    webgl2 = renderer.capabilities.isWebGL2;
    mirror();
    skyMat.uniforms.wEye.value.copy(eye); const was = renderer.getRenderTarget(), sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(rt); renderer.render(skyScene, skyCam); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = sh;
  }
  const defines = () => ({ WATER_TIER: t, WATER_STIRS: MOST[TIERS[t]], HILL_LOOKS: t > 1 ? 22 : 15, HILL_STEP: t > 1 ? '0.28' : '0.44' });
  function sheet(extra, more = {}) {
    const m = new THREE.ShaderMaterial({ uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...(THREE.UniformsLib.fog.airAll ? { airAll: THREE.UniformsLib.fog.airAll, airShade: THREE.UniformsLib.fog.airShade } : {}), ...U, ...WET }, defines: { ...defines(), ...extra }, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, fog: true, ...more });
    mats.push(m); return m;
  }
  // a material that may lie under the sea: its colour taken through the water over it, in light (before the tone curve)
  function seen(m, floor = false) {
    if (!m || m.userData.waterSeen) return; m.userData.waterSeen = true;
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey, own = prevKey !== THREE.Material.prototype.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      if (prev) prev(sh, r);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeaP;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeaP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeaP;' + (sh.fragmentShader.includes('uniform vec3 wLight') ? '' : THROUGH_GLSL))
        .replace('#include <opaque_fragment>', '#include <opaque_fragment>\ngl_FragColor.rgb = throughWater(gl_FragColor.rgb, wSeaY - vSeaP.y, ' + (floor ? 'vSeaP.xz' : 'vec2(0.0)') + ');' + (floor ? '\n#ifdef WATER_SHORE\ngl_FragColor.rgb = cliffFoot(gl_FragColor.rgb, vSeaP);\n#endif' : ''));
    };
    m.customProgramCacheKey = () => (floor ? 'water floor|' : 'water|') + (own ? prevKey.call(m) : ''); m.needsUpdate = true;
  }
  const c1 = new THREE.Color();
  return {
    uniforms: U, seen, glsl: THROUGH_GLSL + SHORE_GLSL,
    // (the program that sky is drawn by, asked for ahead: a long one, and the first picture stood still for it)
    ahead(renderer) { mirror(); const was = renderer.getRenderTarget(); renderer.setRenderTarget(rt); try { return renderer.compileAsync(skyScene, skyCam); } finally { renderer.setRenderTarget(was); } },
    sea: () => sheet({}, { side: THREE.DoubleSide }),
    fresh(geo, foam) { U.wFoam.value = tex(foam, Math.round(Math.sqrt(foam.length / 4)), true, 8); const a = freshAttributes(L, geo.attributes.position.array); geo.setAttribute('wDepth', new THREE.BufferAttribute(a.depth, 1)); geo.setAttribute('wFlow', new THREE.BufferAttribute(a.flow, 3)); geo.setAttribute('wChurn', new THREE.BufferAttribute(whiteWater(L, geo.attributes.position.array, a.flow), 1)); return sheet({ FRESH: '' }, { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); },
    // THE ROCKS that stand in a river (boulders.js, as it is made): feet: rock.js footOf's, each with its n; rockGone(n): that one was split
    rocks(feet) { const R = rocksInWater(L, feet); near2.set(R.at); rows.set(R.rows); U.wRockAt.value.needsUpdate = U.wRocks.value.needsUpdate = true; rockNo = R.no; return R.no.size; },
    rockGone(n) { const i = rockNo.get(n); if (!i) return; rows[i * 4 + 3] = 0; U.wRocks.value.needsUpdate = true; },
    // each frame: dir the way to the sun, or by night the moon; sun and hemi the page's lights (their colour and strength)
    // THE STIRRED WATER (stir.js): a swimmer comes up (the breath's own moment), is up, or a frame of the animals' clock has gone by
    stirs, spray,
    stirUp(id, x, z, len, far) { const k = stirs.up(id, x, z, len, far); if (k) spray.burst(x, L.sea, z, len, k); return k; },
    stirStep(dt) { stirs.step(dt); const n = stirs.fill(A, B); U.wStirs.value = n; for (let i = 0; i < n; i++) { U.wStirA.value[i].fromArray(A, i * 4); U.wStirB.value[i].fromArray(B, i * 4); } spray.step(dt); },
    update({ renderer, dt, eye, under = false, dir, sun, hemi }) {
      U.wTime.value = (U.wTime.value + dt) % 36000; U.wUnder.value = under ? 1 : 0; U.wDir.value.copy(dir);
      const up = Math.max(0, dir.y); U.wSun.value.copy(sun.color).multiplyScalar(sun.intensity);
      U.wLight.value.copy(sun.color).multiplyScalar(sun.intensity * up / Math.PI).add(c1.copy(hemi.color).multiplyScalar(hemi.intensity / Math.PI));
      // (the hills' sides, as the mirror sees them: the sky's light on all of it; the sun's part is worked out by the way one looks)
      U.wLand.value.copy(hemi.color).lerp(hemi.groundColor, 0.4).multiplyScalar(hemi.intensity / Math.PI);
      mirrorSky(renderer, eye);
    },
    // (the rock's tone or variance changed: the hills' picture made again)
    setRock(rock) { const m = topMap(L, forest, T.size, undefined, rock); U.wTop.value.image.data.set(m.data); U.wTop.value.needsUpdate = true; },
    deepColour: (out) => out.setRGB(...SEA_WATER.deep, THREE.LinearSRGBColorSpace).multiply(U.wLight.value),
    setTier(q) { t = TIER_NO[q] ?? 1; stirs.setMost(TIERS[t]); spray.setTier(TIERS[t]); U.wStirA.value = stirA(); U.wStirB.value = stirA(); this.stirStep(0); for (const m of mats) { Object.assign(m.defines, defines()); m.needsUpdate = true; } },
  };
}
