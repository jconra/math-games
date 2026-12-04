// THE EROSION LAB'S PASSES (GLSL for WebGL2). Every texture of land is RGBA32F, one texel a cell:
//   land  (rock height m, loose sediment m, filled surface m, sediment sent on m³ per unit time)
//   flow  (drainage area m², sediment carried m³ per unit time, this cell's sharing sum, its steepest drop)
//   rockf (the bands' wobble m: added to a height before the band table is read, the joints 0..1: 1 whole rock, lower
//          in a crack; colour noise)
// Heights are metres, sideways distances cells (x the cell size uCell, in metres, where a slope is wanted).
import { HEADER } from './gpu.js';

// NOISE: plain functions (no uniforms), also used by the view for detail finer than a cell
export const NOISE = `
// ---- noise: a hash, gradient noise, fractal sums, cracks ----
uvec2 pcg2d(uvec2 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v = v ^ (v >> 16u);
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v = v ^ (v >> 16u); return v;
}
float hash1(ivec2 p, uint s) { return float(pcg2d(uvec2(p) ^ uvec2(s * 0x9E3779B9u, s * 0x85EBCA6Bu + 0x6A09E667u)).x) * (1.0 / 4294967295.0); }
vec2 grad2(ivec2 p, uint s) { float a = hash1(p, s) * 6.2831853; return vec2(cos(a), sin(a)); }
float gnoise(vec2 p, uint s) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - floor(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(grad2(i, s), f), b = dot(grad2(i + ivec2(1, 0), s), f - vec2(1, 0));
  float c = dot(grad2(i + ivec2(0, 1), s), f - vec2(0, 1)), d = dot(grad2(i + ivec2(1, 1), s), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.41;
}
const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
float fbm(vec2 p, uint s, int oct, float gain) {
  float a = 1.0, sum = 0.0, norm = 0.0;
  for (int i = 0; i < 14; i++) { if (i >= oct) break; sum += a * gnoise(p, s + uint(i) * 101u); norm += a; p = ROT * p * 2.03 + vec2(17.1, -9.3); a *= gain; }
  return sum / max(norm, 1e-6);
}
float ridged(vec2 p, uint s, int oct, float gain) {
  float a = 1.0, sum = 0.0, norm = 0.0, w = 1.0;
  for (int i = 0; i < 14; i++) { if (i >= oct) break; float n = 1.0 - abs(gnoise(p, s + 977u + uint(i) * 131u)); n *= n; sum += a * n * w; norm += a; w = clamp(n * 1.6, 0.0, 1.0); p = ROT * p * 2.03 + vec2(-5.7, 11.9); a *= gain; }
  return sum / max(norm, 1e-6);
}
// distance (in cells of the pattern) to the nearest crack of a Voronoi pattern of polygons
float crackDist(vec2 p, uint s) {
  ivec2 ip = ivec2(floor(p)); vec2 fp = p - floor(p); ivec2 mg = ivec2(0); vec2 mr = vec2(0); float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 g = ivec2(i, j); vec2 o = 0.1 + 0.8 * vec2(hash1(ip + g, s), hash1(ip + g, s + 7u)); vec2 r = vec2(g) + o - fp; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    ivec2 g = mg + ivec2(i, j); vec2 o = 0.1 + 0.8 * vec2(hash1(ip + g, s), hash1(ip + g, s + 7u)); vec2 r = vec2(g) + o - fp;
    vec2 dd = r - mr; if (dot(dd, dd) > 1e-6) md = min(md, dot(0.5 * (mr + r), normalize(dd)));
  }
  return md;
}
`;

export const COMMON = HEADER + `
const ivec2 OFF[8] = ivec2[8](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1), ivec2(1, 1), ivec2(-1, 1), ivec2(1, -1), ivec2(-1, -1));
const float DIST[8] = float[8](1.0, 1.0, 1.0, 1.0, 1.41421356, 1.41421356, 1.41421356, 1.41421356);
uniform float uN;        // cells across
uniform float uCell;     // metres a cell
uniform float uL;        // metres across the land
int NI() { return int(uN); }
bool inside(ivec2 c) { return c.x >= 0 && c.y >= 0 && c.x < NI() && c.y < NI(); }
ivec2 clampC(ivec2 c) { return clamp(c, ivec2(0), ivec2(NI() - 1)); }
vec4 at(sampler2D s, ivec2 c) { return texelFetch(s, clampC(c), 0); }
// (a texture that may be a 1 x 1 stand-in: read inside its own size)
vec4 own(sampler2D s, ivec2 c) { return texelFetch(s, min(c, textureSize(s, 0) - 1), 0); }
// world position (m) of a cell's centre, the land's middle at 0
vec2 worldOf(vec2 frag) { return (frag / uN - 0.5) * uL; }
` + NOISE + `
// ---- the rock: how hard the ground is at a height in a cell (the band table, the cell's wobble and cracks) ----
uniform sampler2D uLutH;   // band table: hardness by height (r)
uniform vec2 uLutZ;        // its lowest height and 1 / its span
float hardAt(float z, vec4 rf) {
  float t = (z + rf.x - uLutZ.x) * uLutZ.y;
  return max(0.08, texture(uLutH, vec2(clamp(t, 0.0, 1.0), 0.5)).r * rf.y);
}
`;

// STAGE 1, BIG SHAPES: fractal and ridged noise, warped; a plateau option that pulls the land onto flat levels with
// steep risers between; an island option that sinks the edges under the sea. The noise is in metres, so the same land
// comes out at every size (finer sizes only add finer octaves).
export const BASE = COMMON + `
uniform uint uSeed; uniform float uHeight, uScale, uRough, uRidge, uWarp, uPlateau, uLevels, uHigh, uSteep, uIsland, uCoast, uDetail, uBumps, uBumpSize;
out vec4 o;
float flatPart = 0.0;   // (how much this cell is on a flat level rather than a riser)
float shape(vec2 w) {
  vec2 p = w / uScale;
  // octaves down to about two cells (finer can't be drawn), or fewer for a smoother land
  int oct = int(clamp(ceil(log2(uScale / (uCell * 2.0)) * uDetail), 1.0, 13.0));
  vec2 q = p + uWarp * vec2(fbm(p * 0.6 + 3.1, uSeed + 11u, 5, 0.5), fbm(p * 0.6 - 7.7, uSeed + 23u, 5, 0.5));
  float f = 0.5 + 0.75 * fbm(q, uSeed, oct, uRough);
  float r = ridged(q * 0.9, uSeed, oct, uRough) * 1.25 - 0.1;
  float h = mix(f, r, uRidge);
  if (uPlateau > 0.0) {
    // flat levels: the land between risers pulled flat, each riser as steep as uSteep; uHigh moves where they fall
    float x = h * uLevels + uHigh, k = floor(x), fr = x - k, wd = 0.5 * (1.0 - uSteep) + 0.015;
    float st = (k + smoothstep(0.5 - wd, 0.5 + wd, fr) - uHigh) / uLevels;
    h = mix(h, st, uPlateau);
    flatPart = uPlateau * smoothstep(wd * 0.9, wd * 1.8, abs(fr - 0.5));
  } else flatPart = 1.0;
  return h;
}
void main() {
  vec2 w = worldOf(gl_FragCoord.xy);
  float h = shape(w) * uHeight;
  // CAP BUMPS: rounded billows on the flat levels (the cauliflower look of weathered cap rock), not on the risers
  if (uBumps > 0.0) {
    vec2 q = w / uBumpSize; float b = 0.0, a = 1.0, nrm = 0.0;
    for (int i = 0; i < 4; i++) { b += a * (1.0 - abs(gnoise(q, uSeed + 900u + uint(i) * 37u))); nrm += a; q = ROT * q * 2.13 + 4.7; a *= 0.45; }
    h += uBumps * (b / nrm - 0.62) * flatPart;
  }
  if (uIsland > 0.5) {
    float r = length(w) / (0.5 * uL * uCoast) + 0.35 * fbm(w / (uL * 0.22), uSeed + 333u, 4, 0.5);
    float m = 1.0 - smoothstep(0.72, 1.0, r);
    h = mix(-0.18 * uHeight, h + 0.02 * uHeight, m);
  }
  o = vec4(h, 0.0, h, 0.0);
}`;

// STAGE 2, ROCK LAYERS (the part that varies over the land): the bands' wobble (they rise and fall a little, and may
// lean), and the cracks (joints) that split rock into columns; at a size too coarse to draw a crack, its average.
export const ROCKF = COMMON + `
uniform uint uSeed; uniform float uOn, uWobble, uWobbleSize, uDip, uDipDir, uJoints, uJointSize;
out vec4 o;
void main() {
  if (uOn < 0.5) { o = vec4(0.0, 1.0, 0.0, 0.0); return; }
  vec2 w = worldOf(gl_FragCoord.xy);
  float off = uWobble * fbm(w / uWobbleSize, uSeed + 200u, 4, 0.5) * 1.5 + uDip * dot(w, vec2(cos(uDipDir), sin(uDipDir)));
  float j = 1.0;
  if (uJoints > 0.0) {
    float d = crackDist(w / uJointSize, uSeed + 300u) * uJointSize;    // metres to the nearest crack
    float crack = 1.0 - smoothstep(0.0, max(uCell * 0.9, uJointSize * 0.14), d);
    float seen = smoothstep(1.5, 4.0, uJointSize / uCell);            // a crack narrower than a cell: its average
    j = 1.0 - uJoints * 0.8 * mix(0.25, crack, seen);
  }
  o = vec4(off, j, fbm(w / 37.0, uSeed + 400u, 3, 0.5), 0.0);
}`;

// STAGE 3, RIVERS: each step two passes. FLOW: every cell's water (rain on it plus what its higher neighbours send) and
// the sediment carried with it, shared among the lower neighbours on the filled surface (the same rule as fillAndDrain).
export const FLOW = COMMON + `
uniform sampler2D uLand, uFlow; uniform float uP, uCellArea;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  float Wc = texelFetch(uLand, c, 0).b;
  // my own sharing: the steepest drop, and the sum of (drop / steepest)^p
  float s[8]; float mx = 0.0;
  for (int k = 0; k < 8; k++) { s[k] = 0.0; ivec2 j = c + OFF[k]; if (!inside(j)) continue; float dz = Wc - texelFetch(uLand, j, 0).b; if (dz > 0.0) { s[k] = dz / DIST[k]; mx = max(mx, s[k]); } }
  float sw = 0.0; if (mx > 0.0) for (int k = 0; k < 8; k++) if (s[k] > 0.0) sw += pow(s[k] / mx, uP);
  // what comes in: each higher neighbour's water and sediment, its share to me by its own sharing (last step's)
  float A = uCellArea, Qs = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k]; if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0); float dz = lj.b - Wc; if (dz <= 0.0) continue;
    vec4 fj = texelFetch(uFlow, j, 0); if (fj.b <= 0.0 || fj.a <= 0.0) continue;
    float wgt = pow(min(1.0, (dz / DIST[k]) / fj.a), uP) / fj.b;
    A += fj.r * wgt; Qs += max(0.0, fj.g + lj.a) * wgt;
  }
  // (never more water than falls on the whole land: a guard, should a flat ever pass water back and forth)
  o = vec4(min(A, uL * uL), min(Qs, 1e12), sw, mx);
}`;

// ERODE: stream power. Where water runs (not in a filled hollow), the bed is cut toward the steepest lower neighbour's
// level the faster the more water (area^m), the steeper (slope^(n-1) on top of the cut that slope already gives) and
// the softer the rock (the band table); worked out "semi-implicitly" (the new height a weighted mean of the old and the
// neighbour's), so no step can overshoot however big it is. The sediment carried settles back at a rate G x carried /
// area (Davy and Lague), so floors fill in and hollows silt up. A lake keeps its level until the hollows are filled
// again exactly (on the processor, every few dozen steps). The map's edge is where water leaves, at its own height
// (the base level: rivers cut down to it, the edge itself is not cut).
export const ERODE = COMMON + `
uniform sampler2D uLand, uFlow, uRock; uniform float uDt, uK, uM, uNexp, uG, uGlake, uKsed, uEps, uL2, uSea, uIsland;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int n = NI();
  vec4 lc = texelFetch(uLand, c, 0); float rock = lc.r, sed = lc.g, W = lc.b, h = rock + sed;
  vec4 fc = texelFetch(uFlow, c, 0); float A = fc.r, Qs = fc.g;
  bool edge = c.x == 0 || c.y == 0 || c.x == n - 1 || c.y == n - 1;
  bool sea = uIsland > 0.5 && h < uSea;
  float best = 0.0, Wr = W, minW = 1e30, maxH = -1e30;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k];
    if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0);
    float s = (W - lj.b) / (DIST[k] * uCell); if (s > best) { best = s; Wr = lj.b; }
    minW = min(minW, lj.b + uEps * DIST[k]); maxH = max(maxH, lj.r + lj.g);
  }
  bool lake = W > h + 1e-3 && !edge;
  float er = 0.0, es = 0.0, dep = 0.0;
  if (!lake && !sea && !edge && best > 0.0) {
    float an = pow(max(A, 1.0) / uL2, uM) * uN * uDt * uK * pow(best / 0.3, uNexp - 1.0);
    float kS = an * uKsed, kR = an / hardAt(rock, texelFetch(uRock, c, 0));
    float eS = h - (h + kS * Wr) / (1.0 + kS);                     // all of it through sediment
    if (sed >= eS) es = max(0.0, eS);
    else { es = sed; float f = 1.0 - sed / max(eS, 1e-9); er = max(0.0, (h - (h + kR * Wr) / (1.0 + kR)) * f); }
  }
  if (!sea) {
    dep = uDt * (lake ? uGlake : uG) * Qs / max(A, 1.0);
    float room = lake ? W - h : max(0.0, max(minW, h) - h + 0.02 * (maxH - h));
    dep = clamp(dep, 0.0, room + (es + er));
  }
  float sedN = sed - es + dep, rockN = rock - er, hN = rockN + sedN;
  // (a lake keeps its level until the next exact refill on the processor; running ground's surface is the ground)
  float WN = lake ? max(W, hN) : hN;
  if (sea) WN = max(hN, uSea);
  // sediment sent on: what was cut less what was laid down, as m³ per unit time
  float sent = (es + er - dep) * uCell * uCell / max(uDt, 1e-9);
  o = vec4(rockN, sedN, WN, sent);
}`;

// UP: a size's land onto the next size up (twice the cells): its heights smoothly (bicubic: no steps at the old cells'
// edges), plus the finer detail of the big shapes that the coarser size could not hold (that size's own shapes less the
// coarser one's), so the land keeps its small bumps where the rivers have not been.
export const UP = COMMON + `
uniform sampler2D uLand, uBaseF, uBaseC; uniform float uNc;
layout(location = 0) out vec4 o;
vec4 tap(sampler2D s, ivec2 c) { return texelFetch(s, clamp(c, ivec2(0), ivec2(int(uNc) - 1)), 0); }
vec4 cubic(float x) { float x2 = x * x, x3 = x2 * x; return vec4(-0.5 * x3 + x2 - 0.5 * x, 1.5 * x3 - 2.5 * x2 + 1.0, -1.5 * x3 + 2.0 * x2 + 0.5 * x, 0.5 * x3 - 0.5 * x2); }
vec4 bicubic(sampler2D s, vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q); vec4 wx = cubic(f.x), wy = cubic(f.y); vec4 sum = vec4(0.0);
  for (int b = 0; b < 4; b++) { vec4 row = wx.x * tap(s, i + ivec2(-1, b - 1)) + wx.y * tap(s, i + ivec2(0, b - 1)) + wx.z * tap(s, i + ivec2(1, b - 1)) + wx.w * tap(s, i + ivec2(2, b - 1)); sum += wy[b] * row; }
  return sum;
}
void main() {
  vec2 p = gl_FragCoord.xy * (uNc / uN);
  vec4 l = bicubic(uLand, p);
  float detail = texelFetch(uBaseF, ivec2(gl_FragCoord.xy), 0).r - bicubic(uBaseC, p).r;
  float rock = l.r + detail, sed = max(0.0, l.g);
  o = vec4(rock, sed, rock + sed, l.a * 0.25);
}`;

// STAGE 4, RAINDROPS. Each drop a texel of two textures: (x, y in cells; heading x, y) and (speed, water, sediment,
// steps lived; negative: gone). One step of every drop at once: it turns downhill (keeping some of its heading), moves
// a cell, and picks soil up where it can carry more (speed x water x slope) or lays it down where it can carry less or
// has run into a pit; it slows on the flat and dries as it goes. What it took or left is written beside it, to be
// splatted onto the land by points after.
export const DROP_INIT = COMMON + `
uniform uint uSeed; uniform float uP;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 r = vec2(hash1(c, uSeed), hash1(c, uSeed + 1u));
  // spread evenly: drop (i, j) of a P x P batch falls in its own patch of the land, somewhere in it
  vec2 pos = (vec2(c) + r) / uP * (uN - 3.0) + 1.5;
  o0 = vec4(pos, 0.0, 0.0); o1 = vec4(0.0, 1.0, 0.0, 0.0);
}`;
export const DROP_STEP = COMMON + `
uniform sampler2D uD0, uD1, uLand, uRock; uniform float uInertia, uCap, uErode, uDeposit, uEvap, uLife, uMinSlope, uGravity;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 oE;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
vec3 hgrad(vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q);
  float a = hAt(i), b = hAt(i + ivec2(1, 0)), c = hAt(i + ivec2(0, 1)), d = hAt(i + ivec2(1, 1));
  return vec3(mix(b - a, d - c, f.y), mix(c - a, d - b, f.x), mix(mix(a, b, f.x), mix(c, d, f.x), f.y));
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 d0 = texelFetch(uD0, c, 0), d1 = texelFetch(uD1, c, 0);
  oE = vec4(d0.xy, 0.0, 0.0);
  if (d1.w < 0.0) { o0 = d0; o1 = d1; return; }
  vec2 pos = d0.xy, dir = d0.zw; float speed = d1.x, water = d1.y, sed = d1.z, age = d1.w;
  vec3 g = hgrad(pos);
  dir = dir * uInertia - g.xy * (1.0 - uInertia);
  float len = length(dir);
  if (len < 1e-7) { float a = hash1(c, uint(age) + 91u) * 6.2831853; dir = vec2(cos(a), sin(a)); } else dir /= len;
  vec2 np = pos + dir;
  float fin = 0.0;
  if (np.x < 1.0 || np.y < 1.0 || np.x > uN - 1.0 || np.y > uN - 1.0) {
    // off the land: what it carries goes with it
    o0 = vec4(np, dir); o1 = vec4(0.0, 0.0, 0.0, -1.0); oE = vec4(pos, 0.0, water); return;
  }
  float hN = hgrad(np).z, dh = hN - g.z;                       // metres, this step
  float slope = -dh / uCell;
  float cap = max(slope, uMinSlope) * speed * water * uCap * 0.04;   // metres of soil it can carry (the same at every size)
  float amt;
  if (sed > cap || dh > 0.0) {
    amt = dh > 0.0 ? min(dh, sed) : (sed - cap) * uDeposit;    // lay down (uphill: fill the pit it's in)
    sed -= amt;
  } else {
    vec4 l = at(uLand, ivec2(floor(pos)));
    float soft = l.g > 0.2 ? 1.0 : 1.0 / hardAt(l.r, at(uRock, ivec2(floor(pos))));
    amt = -min((cap - sed) * uErode * min(soft, 2.0), -dh);   // pick up (never deeper than the drop it just ran down)
    sed -= amt;
  }
  speed = sqrt(max(0.0, speed * speed + slope * uGravity)) * 0.98;   // faster downhill, slower up
  water *= 1.0 - uEvap; age += 1.0;
  if (age >= uLife || water < 0.02) { amt += sed; sed = 0.0; age = -1.0; }   // it dries: what it carries is left there
  o0 = vec4(np, dir); o1 = vec4(speed, water, sed, age);
  oE = vec4(pos, amt, water);
}`;
// SPLAT: the drops' soil onto the land, added up by blending (a texture of changes): each drop one point as wide as
// the brush, centred where it was, its soil taken or laid down spread over the brush (a cone; no blur after, the
// brush is all the smoothing there is), and the water that passed.
export const SPLAT_VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uE; uniform float uP, uN, uBrush;
flat out float vAmt; flat out float vWater; flat out vec2 vPos; flat out float vNorm;
void main() {
  int P = int(uP);
  vec4 e = texelFetch(uE, ivec2(gl_VertexID % P, gl_VertexID / P), 0);
  vPos = e.xy; vAmt = e.z; vWater = e.w;
  if (e.z == 0.0 && e.w == 0.0) { gl_Position = vec4(-9.0, -9.0, 0.0, 1.0); gl_PointSize = 1.0; vNorm = 1.0; return; }
  // (the brush's weights summed over exactly the cells this point covers where it sits, so every drop's soil is put
  // down whole wherever in its cell the drop is: a fixed sum left a pattern of dots on even slopes)
  float r = uBrush + 0.5, sum = 0.0;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    vec2 cc = floor(e.xy) + vec2(float(i), float(j)) + 0.5, d = abs(cc - e.xy);
    if (d.x < r && d.y < r) sum += max(0.0, 1.0 - length(cc - e.xy) / r);
  }
  vNorm = max(sum, 1e-3);
  gl_PointSize = 2.0 * uBrush + 1.0;
  gl_Position = vec4(e.xy / uN * 2.0 - 1.0, 0.0, 1.0);
}`;
export const SPLAT_FS = `#version 300 es
precision highp float;
uniform float uBrush;
flat in float vAmt; flat in float vWater; flat in vec2 vPos; flat in float vNorm;
out vec4 o;
void main() {
  float d = length(gl_FragCoord.xy - vPos), w = max(0.0, 1.0 - d / (uBrush + 0.5));
  if (w <= 0.0) discard;
  o = vec4(vAmt * w / vNorm, vWater * w / vNorm, 0.0, 0.0);
}`;
// APPLY: the changes onto the land. Taking comes off the loose sediment first, then the rock, never below the lowest
// neighbour (so the many drops of one step don't dig a pit); laying down adds sediment, never above the highest
// neighbour. The water that passed is kept (where water ran: the green, and the Rivers view).
export const APPLY = COMMON + `
uniform sampler2D uLand, uDelta, uWet;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oW;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 d = texelFetch(uDelta, c, 0);
  float rock = l.r, sed = l.g, h = rock + sed, lo = 1e30, hi = -1e30;
  for (int k = 0; k < 8; k++) { vec4 lj = at(uLand, c + OFF[k]); lo = min(lo, lj.r + lj.g); hi = max(hi, lj.r + lj.g); }
  float ch = d.r;
  if (ch < 0.0) { float e = min(-ch, max(0.0, h - lo)); float es = min(sed, e); sed -= es; rock -= e - es; }
  else if (ch > 0.0) sed += min(ch, max(0.0, hi - h));
  o = vec4(rock, sed, rock + sed, 0.0);
  oW = texelFetch(uWet, c, 0) + vec4(d.g, 0.0, 0.0, 0.0);
}`;

// STAGE 5, CRUMBLE (thermal erosion): wherever the ground between two cells is steeper than the higher cell's material
// will stand, some of the higher one slides down onto the lower one as scree (loose sediment). Hard rock stands nearly
// upright, soft rock at a gentler angle, scree gentler still, so the hard bands stay as steps and the soft ones lean
// back into ledges, and the fallen rock heaps at the cliffs' feet. Each pair is worked out the same way from both sides,
// so nothing is made or lost.
export const CRUMBLE = COMMON + `
uniform sampler2D uLand, uRock; uniform float uTanHard, uTanSoft, uTanScree, uRate, uScreeDepth;
out vec4 o;
float holds(vec4 l, vec4 rf) {
  if (l.g > uScreeDepth) return uTanScree;
  float hd = hardAt(l.r, rf);
  return mix(uTanSoft, uTanHard, smoothstep(0.8, 2.5, hd));
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 lc = texelFetch(uLand, c, 0); vec4 rc = texelFetch(uRock, c, 0);
  float h = lc.r + lc.g, tc = holds(lc, rc), out_ = 0.0, in_ = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k]; if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0); float hj = lj.r + lj.g, d = DIST[k] * uCell, dh = h - hj;
    if (dh > 0.0) out_ += uRate * max(0.0, dh - tc * d);
    else in_ += uRate * max(0.0, -dh - holds(lj, texelFetch(uRock, j, 0)) * d);
  }
  float sed = lc.g, rock = lc.r, es = min(sed, out_);
  sed -= es; rock -= out_ - es; sed += in_;
  o = vec4(rock, sed, rock + sed, 0.0);
}`;

// STAGE 7, COLOUR FROM THE LAND: the band table's colour for the rock showing (its height plus the wobble), on steep
// ground; flat tops paler (the cap, weathered); scree where loose rock lies on a slope; where much water gathers on
// flatter ground, green; lake beds darker. Off: one plain colour (so the Shaded view shows the land's shape alone).
export const COLOUR = COMMON + `
uniform sampler2D uLand, uRock, uLutC, uArea, uWet, uLake;
uniform float uOn, uGreen, uScreeAmt, uFlatPale, uNoise, uWetLo, uCellArea, uAreaOn, uDrops;
uniform vec3 cScree, cSoil, cGrass, cPlain, cCap;
uniform uint uSeed;
out vec4 o;
float hOf(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
vec3 srgb2lin(vec3 c) { return pow(c, vec3(2.2)); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g;
  vec2 g = vec2(hOf(c + ivec2(1, 0)) - hOf(c - ivec2(1, 0)), hOf(c + ivec2(0, 1)) - hOf(c - ivec2(0, 1))) / (2.0 * uCell);
  float slope = length(g);
  if (uOn < 0.5) { o = vec4(cPlain, 1.0); return; }
  vec2 w = worldOf(gl_FragCoord.xy);
  float t = (l.r + rf.x - uLutZ.x) * uLutZ.y;
  vec3 rockC = texture(uLutC, vec2(clamp(t, 0.0, 1.0), 0.5)).rgb;
  // (a little noise, finer than the bands, so a face isn't flat paint)
  float nz = fbm(w / 9.0, uSeed + 500u, 3, 0.55), big = fbm(w / 160.0, uSeed + 600u, 4, 0.5);
  rockC *= 1.0 + uNoise * (0.22 * nz + 0.12 * big);
  float steep = smoothstep(0.35, 0.9, slope);
  // flat ground: hard rock (the cap, a hard band) bare and weathered pale, with soft blotches; soft rock weathered
  // into soil
  float blot = fbm(w / 55.0, uSeed + 700u, 4, 0.55), bumps = fbm(w / 14.0, uSeed + 800u, 3, 0.5);
  float hardness = smoothstep(0.9, 2.2, hardAt(l.r, rf));
  vec3 bare = mix(rockC, cCap, uFlatPale) * (1.0 + uNoise * (0.16 * blot + 0.1 * bumps));
  vec3 flatC = mix(cSoil * (1.0 + uNoise * 0.2 * nz), bare, hardness);
  vec3 col = mix(flatC, rockC, steep);
  // loose ground: scree on slopes, soil on the flat
  float loose = smoothstep(0.4, 3.0, l.g) * uScreeAmt;
  vec3 screeC = mix(cScree, rockC, 0.3) * (1.0 + uNoise * 0.25 * nz);
  vec3 soilC = cSoil * (1.0 + uNoise * 0.2 * nz);
  col = mix(col, mix(soilC, screeC, smoothstep(0.12, 0.45, slope)), loose);
  // green: where water gathers (drainage area, and the raindrops' trails) on gentle ground
  // (the most water gathered near here, not only in the channel itself: valley floors green across, not in lines)
  float A = uCellArea;
  if (uAreaOn > 0.5) {
    A = own(uArea, c).r;
    for (int k = 0; k < 8; k++) { A = max(A, own(uArea, clampC(c + OFF[k] * 3)).r * 0.8); A = max(A, own(uArea, clampC(c + OFF[k] * 8)).r * 0.6); A = max(A, own(uArea, clampC(c + OFF[k] * 18)).r * 0.35); }
  }
  float wet = smoothstep(uWetLo, uWetLo + 3.0, log(max(A, uCellArea) / uCellArea));
  wet = max(wet, smoothstep(20.0, 120.0, own(uWet, c).r / max(uDrops, 1.0)) * 0.5);
  float green = uGreen * wet * (1.0 - smoothstep(0.1, 0.32, slope)) * (0.6 + 0.4 * smoothstep(-0.2, 0.3, blot));
  col = mix(col, cGrass * (1.0 + uNoise * 0.25 * nz), clamp(green, 0.0, 1.0));
  // lake beds
  float depth = own(uLake, c).r - h;
  if (depth > 0.0) col = mix(col, col * vec3(0.55, 0.6, 0.55), smoothstep(0.0, 3.0, depth));
  o = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// STAGE 8, THE LIGHT (worked out once, not each frame): the ground's normal, the sun's shadow (each cell looks toward
// the sun across the land) and how much of the sky each cell sees (ambient occlusion: the highest horizon in a ring of
// directions). Heights times the view's exaggeration, so the light matches what is drawn.
export const LIGHT = COMMON + `
uniform sampler2D uLand, uLake; uniform vec3 uSun; uniform float uExag, uAoRadius;
layout(location = 0) out vec4 oN; layout(location = 1) out vec4 oL;
float sh(ivec2 c) { c = clampC(c); vec4 l = texelFetch(uLand, c, 0); return max(l.r + l.g, own(uLake, c).r) * uExag; }
float shf(vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q);
  return mix(mix(sh(i), sh(i + ivec2(1, 0)), f.x), mix(sh(i + ivec2(0, 1)), sh(i + ivec2(1, 1)), f.x), f.y);
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 p = gl_FragCoord.xy;
  float h = sh(c);
  vec3 nrm = normalize(vec3(-(sh(c + ivec2(1, 0)) - sh(c - ivec2(1, 0))), 2.0 * uCell, -(sh(c + ivec2(0, 1)) - sh(c - ivec2(0, 1)))));
  // the sun: march toward it, a soft edge from how near the ray passes over the ground
  vec2 sd = normalize(uSun.xz); float rise = uSun.y / length(uSun.xz);   // metres up per metre along
  float lit = 1.0, t = 1.0;
  for (int i = 0; i < 160; i++) {
    vec2 q = p + sd * t; if (q.x < 0.0 || q.y < 0.0 || q.x > uN || q.y > uN) break;
    float above = h + 1.0 + rise * t * uCell - shf(q);
    lit = min(lit, clamp(above / (t * uCell * 0.03) , 0.0, 1.0));
    if (lit <= 0.0) break;
    t += max(1.0, t * 0.04);
  }
  // the sky: 12 directions, each the highest horizon within uAoRadius metres
  float sky = 0.0;
  for (int k = 0; k < 12; k++) {
    float a = (float(k) + hash1(c, 9u) * 0.5) * 0.5235988; vec2 dd = vec2(cos(a), sin(a)); float hor = 0.0, r = 1.0;
    for (int i = 0; i < 14; i++) {
      vec2 q = p + dd * r; if (q.x < 0.0 || q.y < 0.0 || q.x > uN || q.y > uN) break;
      hor = max(hor, (shf(q) - h) / (r * uCell));
      r *= 1.45; if (r * uCell > uAoRadius) break;
    }
    sky += 1.0 - hor / sqrt(1.0 + hor * hor);
  }
  sky /= 12.0;
  oN = vec4(nrm * 0.5 + 0.5, 1.0);
  oL = vec4(lit, sky, 0.0, 1.0);
}`;

// UNDERCUT (kept for the round-two passes: arches, caves, overhanging lips): for each cliff, how far its soft layer
// wanted to wash back BEYOND what a height map can show. Down the face to the cell's steepest lower neighbour, from a
// hard top: the first run of soft rock under it. Left free, soft rock would stand at the crumble's soft angle, so that
// run would reach back (its thickness / tan(soft angle)); the height map's face only shows (its thickness x the face's
// run / the face's drop) of that. The rest is the undercut a lip of the hard rock above would hang out over.
//   (metres wanted back beyond the face, top of the soft run m, bottom of it m, the face's downhill direction radians)
export const UNDERCUT = COMMON + `
uniform sampler2D uLand, uRock; uniform float uTanSoft, uOn;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g, best = 0.0, bd = 0.0; int bk = 0;
  for (int k = 0; k < 8; k++) { ivec2 j = c + OFF[k]; if (!inside(j)) continue; vec4 lj = texelFetch(uLand, j, 0); float s = (h - lj.r - lj.g) / DIST[k]; if (s > best) { best = s; bk = k; bd = h - lj.r - lj.g; } }
  o = vec4(0.0, 0.0, 0.0, atan(float(OFF[bk].y), float(OFF[bk].x)));
  float run = DIST[bk] * uCell;
  if (uOn < 0.5 || l.g > 0.5 || bd < 2.0 || bd / run < 1.2 || hardAt(l.r, rf) < 1.6) return;   // a hard-topped face steeper than ~50°
  // down the face a metre at a time (at most 96): past the hard top, then the soft run under it
  float stepZ = max(0.5, bd / 96.0), top = -1.0, bot = -1.0;
  for (int i = 1; i <= 96; i++) {
    float z = l.r - float(i) * stepZ; if (z < l.r - bd) break;
    bool soft = hardAt(z, rf) < 1.0;
    if (top < 0.0) { if (soft) top = z + stepZ; }
    else if (!soft) { bot = z + stepZ; break; }
  }
  if (top < 0.0) return;
  if (bot < 0.0) bot = l.r - bd;
  float t = top - bot, beyond = max(0.0, t / max(uTanSoft, 0.05) - run * t / bd);
  o = vec4(beyond, top, bot, o.a);
}`;
