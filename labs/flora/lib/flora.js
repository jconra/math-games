// THE FLORA LIBRARY for three.js: any plant from a recipe, drawn with one material and one painted atlas per style.
//
//   const flora = new Flora({ plants: ['oak', 'cycad', 'tuftTall'] });      // paints the leaf pictures those plants use
//   scene.add(flora.plant('oak', { quality: 'normal', seed: 7 }));           // one plant (a Mesh); or flora.field(...)
//   flora.update(clock.elapsedTime);                                          // each frame: the wind
//
//   new Flora({ style: 'real' | 'low', plants: [ids] | null (all), scale: 1 | 0.5 (the atlas's size), coverage: true })
//   flora.plant(id | recipe, { seed, growth, quality | triangles, shadow })   -> THREE.Mesh (its .userData.plant: the numbers)
//   flora.field(id | recipe, count, { seed, quality | triangles, shadow })     -> THREE.InstancedMesh with .place(i, x, y, z, turn, size)
//   flora.setSun(direction, colour), flora.setSky(sky, ground), flora.setWind(dirX, dirZ, strength), flora.lessons.*
//   new Flora({ landLight: true }), flora.setLand({ map, world })               each copy's sun by the slope it stands on (landlight.js)
//   flora.memory() -> bytes of texture
//
// What a game gets without asking: leaves that are truly see-through between (cut-out, edges smoothed where the screen
// is multisampled), small copies of the pictures that keep thin needles and blades, normals that point out of the crown
// instead of along each card, the inside and underside darker, light through the leaves when you look toward the sun, a
// soft shadow on the ground shaped like the plant, cards that fade when seen edge-on, wind, and a different tint per copy.
import * as THREE from 'three';
import { packCells, BARK, BARKS, BARK_SLOTS, BARK_FULL, BARK_FINE, BARK_WRAP_U, barkIndex } from './cells.js?v=50';
import { paintBark, paintBarkFine, paintGround } from './paint.js?v=50';
import { atlasArt, barkArt, suits } from './art.js?v=1';
import { mipChain } from './mips.js?v=46';
import { MOSS_GLSL, MOSS_BODY, MOSS_COLOURS, MOSS_START, mossAmounts, kindMoss } from './moss.js?v=3';
// (the film's tint: its colour as a multiplier, its lightness lifted so it greens the bark and darkens it a little)
const linMul = (hex) => [1, 3, 5].map((i) => (0.45 + 1.6 * Math.pow(parseInt(hex.slice(i, i + 2), 16) / 255, 2.2)).toFixed(4)).join(', ');
import { growPlant, cellsOf, DUST_GLSL, fxTwo } from './grow.js?v=50';
import { RECIPE, RECIPES, outOfBloom } from './recipes.js?v=49';
import { onSupport } from './support.js?v=46';
import { WIND_ALL_GLSL, SWAY_GLSL, WIND_WAVES, WIND_START } from './wind.js?v=46';
import { fxShaders, fxNumbers, Visitors, shutPose, SHY_SHADOW } from './fantasy.js?v=50';
import { RISE_GLSL, riseVec, riseAt } from './rise.js?v=1';
import { LAND_K, LAND_VERT, LAND_FRAG } from './landlight.js?v=1';
export { riseVec, riseAt };

// A COPY'S OWN LOOK (FLORA MAKER): each placed copy of a field or stand may carry a leaf tint, a flower tint and a
// dustiness, all in the one draw call. They ride in the copy's aVary (a field already has every attribute WebGL allows:
// none can be added), packed into whole numbers a float holds exactly: x = 2^23 + shade (8 bits) + warmth (8) * 256 +
// dust (6) * 65536; y = green shift (5) + 32 * (leaf amount (3) + 8 * leaf colour (5 bits a channel)); z = flower amount
// (3) + 8 * flower colour (6 bits a channel). A copy with no look keeps aVary exactly as before (packLook).
// A tint takes the part to its colour keeping its own light and dark: the lighter of the part's two colours becomes the
// tint, the darker the tint as much darker. Leaves and sepals (part 0, not wood) take the leaf tint and the dust; petals
// (parts 1, 4) the flower tint; the middle, fruit and wood keep their own.
// FLORA FANTASY 1: a fantasy plant's wind numbers as plain floats, its corner's code (grow.js FX) above its part-and-glow
// byte in the first (a whole number a float holds exactly), the rest as the library's own shader reads them
const FX_DISC = 8192, FX_HOVER_BITS = 64 * 15, VIS_SLOTS = 4 * 9;
// (FLORA FANTASY 2: a second code, grow.js FX2, rides in the second number beside the leaf's flutter, as 2 x code + flutter)
function fxWind(p) { const w = p.wind, f = new Float32Array(w.length), c2 = p.fx2; for (let i = 0; i < w.length; i += 4) { f[i] = w[i] + 256 * p.fx[i / 4]; f[i + 1] = c2 ? w[i + 1] / 255 + 2 * c2[i / 4] : w[i + 1] / 255; f[i + 2] = w[i + 2] / 255; f[i + 3] = w[i + 3] / 255; } return new THREE.BufferAttribute(f, 4); }
const LUM = '0.2126, 0.7152, 0.0722';
const LOOK_GLSL = `
${DUST_GLSL()}
#ifdef USE_INSTANCING
vec3 floraRecol(vec3 c, vec3 ref, vec3 T, float k) { return mix(c, T * min(dot(c, vec3(${LUM})) / max(dot(ref, vec3(${LUM})), 0.0005), 1.25), k); }
void floraLook(vec4 v, float part, float bark) {
  float X = v.x - 8388608.0, d6 = floor(X / 65536.0); X -= d6 * 65536.0; float w8 = floor(X / 256.0), s8 = X - w8 * 256.0;
  float lp = floor(v.y / 32.0), g5 = v.y - lp * 32.0, la = lp - 8.0 * floor(lp / 8.0), lc = floor(lp / 8.0);
  vec3 lt = vec3(lc - 32.0 * floor(lc / 32.0), floor(lc / 32.0) - 32.0 * floor(lc / 1024.0), floor(lc / 1024.0)) / 31.0;
  float fa = v.z - 8.0 * floor(v.z / 8.0), fc = floor(v.z / 8.0);
  vec3 ft = vec3(fc - 64.0 * floor(fc / 64.0), floor(fc / 64.0) - 64.0 * floor(fc / 4096.0), floor(fc / 4096.0)) / 63.0;
  vVary = vec4(s8 / 255.0 - 0.5, g5 / 31.0 - 0.5, w8 / 255.0 - 0.5, v.w);
  float green = (1.0 - step(0.5, part)) * (1.0 - bark), petals = 1.0 - step(0.5, abs(part - 1.0)), petalsC = 1.0 - step(0.5, abs(part - 4.0));
  float kl = la / 7.0 * green, kf = fa / 7.0;
  if (kl > 0.0) { vec3 T = pow(lt, vec3(2.2)); vec3 a = floraRecol(vA, vB, T, kl); vB = floraRecol(vB, vB, T, kl); vA = a; }
  if (kf > 0.0 && petals > 0.5) { vec3 T = pow(ft, vec3(2.2)); vec3 a = floraRecol(vA, vB, T, kf); vB = floraRecol(vB, vB, T, kf); vA = a; }
  if (kf > 0.0 && petalsC > 0.5) vC = mix(vC, pow(ft, vec3(2.2)), kf);
  if (abs(part - 5.0) < 0.5) { if (la > 0.0) vA = mix(vA, pow(lt, vec3(2.2)), la / 7.0); if (fa > 0.0) vB = mix(vB, pow(ft, vec3(2.2)), fa / 7.0); }          // (a cap's top, FLORA ANSWERS: its look's own two colours, the cap's and its flecks')
  if (d6 > 0.0 && green > 0.5) { float d = d6 / 63.0; vA = floraDust(vA, d); vB = floraDust(vB, d); vC = floraDust(vC, d); }
}
#endif`;
const LOOK_FLAG = 8388608;
const toBytes = (c) => (Array.isArray(c) ? c : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);
// a copy's three shade numbers (x shade, y green shift, z warmth) and its look { leaf, flower (colours), dust 0..1,
// leafAmount, flowerAmount (0..1, else 1) } into V[o..o+2]
// (FLORA ANSWERS, look.cap: { a, b }: a cap's own colour and its flecks' (a mushroom's cap, grow.js PART_CAP), carried in
// the leaf and the flower colours, which a cap's corners read as its two)
export function packLook(V, o, x, y, z, look) {
  if (look && look.cap) look = { ...look, leaf: look.cap.a, flower: look.cap.b };
  const has = look && (look.leaf || look.flower || look.dust > 0);
  if (!has) { V[o] = x; V[o + 1] = y; V[o + 2] = z; return; }
  const q = (v, n) => Math.max(0, Math.min(n, Math.round((v + 0.5) * n))), cl = (v) => Math.max(0, Math.min(1, v));
  const L = look.leaf ? toBytes(look.leaf).map((v) => Math.round(cl(v / 255) * 31)) : null, F = look.flower ? toBytes(look.flower).map((v) => Math.round(cl(v / 255) * 63)) : null;
  const la = L ? Math.round(cl(look.leafAmount ?? 1) * 7) : 0, fa = F ? Math.round(cl(look.flowerAmount ?? 1) * 7) : 0;
  V[o] = LOOK_FLAG + q(x, 255) + 256 * q(z, 255) + 65536 * Math.round(cl(look.dust ?? 0) * 63);
  V[o + 1] = q(y, 31) + 32 * (la + 8 * (L ? L[0] + 32 * L[1] + 1024 * L[2] : 0));
  V[o + 2] = fa + 8 * (F ? F[0] + 64 * F[1] + 4096 * F[2] : 0);
}
// the look a copy gets when its place() is given none: a recipe's `looks` ([{ share, leaf, flower, dust }]: the violet,
// some purple, some yellow), picked by the copy's tint number; else none
function lookFor(recipe, tint, look) {
  if (typeof look === 'string') return (recipe.looks || []).find((l) => l.name === look);          // (a look asked for by its name, FLORA ANSWERS: place(i, x, y, z, turn, size, tint, 'violet'))
  if (look !== undefined || !recipe.looks || !recipe.looks.length) return look;
  const v = Math.sin((tint + 7.3) * 91.3) * 43758.5453; let u = v - Math.floor(v);
  const tot = recipe.looks.reduce((t, l) => t + (l.share ?? 1), 0); u *= tot;
  for (const l of recipe.looks) { if (u < (l.share ?? 1)) return l; u -= l.share ?? 1; }
  return recipe.looks[recipe.looks.length - 1];
}

// THE RISE (DINO VIEW 1): lib/rise.js (a plant grown up from its root as it comes into reach, sunk back as it leaves)
const VERT = /* glsl */`
attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aColC; attribute vec4 aWind; attribute vec3 aCard; attribute vec3 aFace; attribute vec4 aBendA; attribute vec4 aBendB;
#ifdef USE_INSTANCING
attribute vec4 aVary;
#endif
uniform float uTime; uniform float uTurn;
uniform vec4 uRise;          // (DINO VIEW 1: a copy's rise from the ground by its distance, RISE_GLSL; y 0: off)
#ifdef FLORA_BAKE_ALL
  // (FLORA FAR: every view of a picture in one draw, a copy a view: its way from the plant's middle, and which view it is,
  // carried in the copy's aVary, as a field has every attribute WebGL allows already)
  #define aBakeView aVary
  uniform vec4 uBakeBall; varying vec3 vBakeCam; varying vec2 vBakeQ; vec3 bakeCam;
  #define cameraPosition bakeCam
  // (FLORA NEAR 3: each view framed to the plant as that view sees it, not to the ball round it: across, the plant's own
  // reach (uBakeBox.x); up and down, how far it reaches from its middle seen from that height (uBakeH, at 0, 1/8 ... 8/8 of
  // the way from level to straight above), so a wide low tree fills its picture's squares instead of half of them)
  uniform vec4 uBakeBox; uniform float uBakeH[9];
  float bakeH(float s) { float x = asin(clamp(s, 0.0, 1.0)) / 1.5707963 * 8.0, b = uBakeH[8]; for (int i = 0; i < 8; i++) if (x >= float(i) && x < float(i + 1)) b = mix(uBakeH[i], uBakeH[i + 1], x - float(i)); return b; }
#endif
${WIND_ALL_GLSL}
${SWAY_GLSL}
${RISE_GLSL}${LAND_VERT}
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary; varying vec2 vH;
varying float vBkW;          // (FLORA BARK 4: how many copies of the bark strip round this stem, 0 where the rows are not broken)
#ifdef FLORA_MOSS
  varying float vMossSide;          // (FLORA BARK 2: -1 the plant's sunny side .. 1 its shady side, in the plant's own frame, so its far picture has its moss on the same side)
#endif
#include <common>
#include <fog_pars_vertex>
${LOOK_GLSL}
void main() {
  #ifdef FLORA_BAKE_ALL
    bakeCam = vec3(0.0, uBakeBall.y, 0.0) + aBakeView.xyz * uBakeBall.x * 2.0; vBakeCam = bakeCam;
  #endif
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix; vVary = aVary;
  #else
    vVary = vec4(0.0);
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vec3 base = m[3].xyz; float sc = length(m[1].xyz);
  #ifdef FLORA_LAND
    vLand = floraLand(base.xz);          // (DINO VIEW 3: the sun's strength on the slope it stands on)
  #endif
  if (dot(aFace, aFace) > 0.25 && uTurn > 0.0) {          // a leaf card: seen edge-on it would be a streak, so it swings about its middle to face the viewer
    vec3 cw = (m * vec4(aCard, 1.0)).xyz, nw = normalize(mat3(m) * aFace), vw = normalize(cameraPosition - cw);
    float f = dot(nw, vw), k = clamp((length(aFace) - 0.5) * 2.0, 0.0, 1.0); if (f < 0.0) { nw = -nw; f = -f; }          // (k: how far it may swing; a flower head's face, a short aFace, only a little, so it shows as much of itself as the modelled head it stands for)
    vec3 nt = normalize(mix(nw, vw, uTurn * k * (1.0 - smoothstep(0.3, 0.8, f)))), ax = cross(nw, nt), off = wp.xyz - cw;
    float sn = length(ax), cs = dot(nw, nt);
    if (sn > 0.0001) { ax /= sn; wp.xyz = cw + off * cs + cross(ax, off) * sn + ax * dot(ax, off) * (1.0 - cs); }
  }
  vH.x = (wp.y - base.y) / sc;          // how far above its own foot (for a tuft's roots)
  // the wind: the world's one wind leans the whole plant along its chain of stems; each stem sways a little of its own
  // and each leaf turns a little on its stalk (SWAY_GLSL)
  if (uWind.z > 0.0) wp.xyz += floraSway(wp.xyz, base, mat3(m), sc, aBendA, aBendB, aWind, aCard, aFace, normal, uTime);
  #ifndef FLORA_BAKE
    if (uRise.y > 0.0) wp.xyz = base + (wp.xyz - base) * floraRise(distance(cameraPosition, base), sc);          // (DINO VIEW 1: grown up from its root as it comes into reach, sunk back as it leaves)
  #endif
  vW = wp.xyz; vN = normalize(mat3(m) * normal); vBkW = floor(uv.x / ${BARK_WRAP_U}.0); vUv = vec2(uv.x - vBkW * ${BARK_WRAP_U}.0, uv.y);          // (FLORA BARK 4: a stem's u carries its count of copies round it, cells.js BARK_STAGGER)
  #ifdef FLORA_MOSS
    vMossSide = clamp(-normal.z / max(length(normal.xz), 0.3), -1.0, 1.0);          // (its own north, -z, the shady side; a surface facing up is neither)
  #endif
  vA = pow(aColA.rgb, vec3(2.2)); vB = pow(aColB.rgb, vec3(2.2)); vC = pow(aColC.rgb, vec3(2.2));
  vData = vec4(aColA.a, aColB.a, aColC.a, aWind.w);
  #ifndef FLORA_FX
    // TRUNK COLOUR IN PATCHES (FLORA ANSWERS): a wood with \`patch\` (grow.js) carries the far end of its colour range in its
    // third colour and a flag in that colour's alpha (no other wood has one). Each copy takes its own place in the range,
    // from where it stands (so a field, a stand and a lone plant alike, with nothing packed per copy); the fragment
    // shader mixes it further by a slow noise over the bark. (vData.y, a leaf's outer, is no use to wood: it carries the flag.)
    if (aWind.w > 0.9 && aColC.a > 0.5) {
      vData.y = 2.0; vData.z = fract(sin(dot(base.xz, vec2(12.9898, 78.233)) + 4.1) * 43758.5453);
      #ifdef FLORA_BAKE
        vData.z = 0.5;          // (a stand-in card: the middle of the range, as most copies are near it)
      #endif
    }
  #endif
  float pv = floor(aWind.x * 255.0 + 0.5), part = floor(pv / 32.0); vH.y = (pv - part * 32.0) / 31.0;          // (which part this corner is, and how much it glows: grow.js)
  #ifdef USE_INSTANCING
    if (aVary.x > 8000000.0) floraLook(aVary, part, step(0.9, aWind.w));          // (this copy's own leaf tint, flower tint and dustiness)
  #endif
  vec4 mvPosition = viewMatrix * wp;
  gl_Position = projectionMatrix * mvPosition;
  #ifdef FLORA_BAKE_ALL
  {          // (this copy's view, seen square-on from its way, into its own square of the picture)
    vec3 d = aBakeView.xyz, c = vec3(0.0, uBakeBall.y, 0.0), x = normalize(cross(vec3(0.0, 1.0, 0.0), d)), y = cross(d, x), rel = wp.xyz - c;
    vec2 p = vec2(dot(rel, x) / uBakeBox.x, dot(rel, y) / bakeH(d.y)); vBakeQ = p;
    float G = uBakeBall.z, cj = floor((aBakeView.w + 0.5) / G), ci = aBakeView.w - cj * G;
    gl_Position = vec4((ci + p.x * 0.5 + 0.5) / G * 2.0 - 1.0, (cj + p.y * 0.5 + 0.5) / G * 2.0 - 1.0, clamp(-dot(rel, d) / (uBakeBall.x * 2.5), -1.0, 1.0), 1.0);
    vVary = vec4(0.0);          // (the plant as grown: no copy's own shade)
  }
  #endif
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
#ifndef FLORA_BARK_DEPTH
  #define FLORA_BARK_DEPTH 0
#endif
// NO LEVEL ROWS (FLORA BARK 4): on Normal and Gaming (and the far pictures baked there, uRows), each copy of the bark strip
// round a stem is read slid up or down by its own amount, so the same marks no longer sit at one height all the way round.
// Across a narrow band at each join both copies are read and whichever bark stands higher there is kept (the left's
// preferred on its side, the right's on its), so the join wanders along ridges and furrows instead of running up the trunk
// as a line, and the band's middle itself meanders a little; no seam, no blend of two barks. Potato and WebGL1 compile
// none of it.
#if (FLORA_BARK_DEPTH >= 2 || defined(FLORA_BAKE)) && __VERSION__ >= 300
  #define FLORA_ROWS 1
  #define FLORA_ROW_BAND 0.1          // (half the band, in strip widths)
  #define FLORA_ROW_SOFT 0.08          // (heights this close are blended, not cut)
  #define FLORA_ROW_GAIN 0.4          // (how far the heights may pull the join across the band)
  #define FLORA_ROW_WIG 0.03          // (how far the band's middle wanders, in strip widths)
  uniform float uRows; varying float vBkW;
  float floraRowsW = 1.0;          // (the noises that repeat round a strip repeat once round the whole stem instead)
  float floraRowOff(float c) { return fract(c * 0.6180339887 + 0.137); }          // (a copy's own slide, as a share of the strip's height: neighbours always far apart)
  // (the right-hand copy's share where two copies meet: s, its share before the heights choose, 0 at the band's left edge
  // to 1 at its right; the heights pull the join toward whichever stands higher, never past the band's edges)
  float floraRowW(float ha, float hb, float s) { float d = clamp((hb - ha) * FLORA_ROW_GAIN, -0.9, 0.9), a = 1.0 - s, b = s + d, m = max(a, b) - FLORA_ROW_SOFT, wa = max(a - m, 0.0), wb = max(b - m, 0.0); return wb / max(wa + wb, 1e-4); }
#else
  #define floraRowsW 1.0
#endif
uniform sampler2D uAtlas; uniform sampler2D uBark;
uniform vec4 uBarkK;        // BARK DEPTH (FLORA BARK): how much the furrows darken, how deep the relief, (spare), (spare)
uniform float uBarkFull[${BARK_SLOTS}];          // (each strip's size round a stem, in metres, from which it shows its full relief: a twig is smooth)
#ifdef FLORA_PAGE2
  uniform sampler2D uAtlas2;          // (the atlas's second page: a card whose corners have u from 1 to 2 is on it; FLORA GROUND)
#endif
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGroundCol; uniform vec3 uSoil;${LAND_FRAG}
uniform vec4 uLessons;      // crown normals, darker inside, light through leaves, a tint per copy
uniform vec4 uMore;         // self-shade, edge-on fade, cut-off, (spare)
uniform vec3 uTint; uniform float uFlat; uniform float uGlow;
#ifdef FLORA_BAKE_ALL
  varying vec3 vBakeCam; varying vec2 vBakeQ;
  #define cameraPosition vBakeCam
#endif
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary; varying vec2 vH;
#include <common>
#include <fog_pars_fragment>
// (FLORA BARK 2: the bark's read; with no fine strip these are exactly the shared sheet's numbers, as before)
#if defined(FLORA_FINE) && __VERSION__ >= 300
  uniform sampler2D uBarkFine; uniform vec4 uFineK;          // (the kind's own strips: which one, the shared strip it stands for, how many across its sheet, how warm its furrows and how grey its ridge tops)
  #define floraBarkRead(uv, gx, gy) (bkF ? textureGrad(uBarkFine, uv, gx, gy) : textureGrad(uBark, uv, gx, gy))
#else
  #define floraBarkRead(uv, gx, gy) textureGrad(uBark, uv, gx, gy)
  #define bkN ${BARK_SLOTS}.0
  #define bkS strip
  #define bkTW ${BARK.w}.0
  #define bkTH ${BARK.h}.0
#endif
#ifndef FLORA_FX
// a smooth value noise that repeats once round a strip (cells: how many across it), for TRUNK COLOUR IN PATCHES
float floraPatchH(vec2 c, float n) { c.x = mod(c.x, n * floraRowsW); return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float floraPatch(vec2 q, float n) {
  vec2 p = vec2(q.x * n, q.y * n), i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(floraPatchH(i, n), floraPatchH(i + vec2(1.0, 0.0), n), f.x), mix(floraPatchH(i + vec2(0.0, 1.0), n), floraPatchH(i + vec2(1.0, 1.0), n), f.x), f.y);
}
#endif
${MOSS_GLSL}
void main() {
  float bark = step(0.75, vData.w), fade = uMore.y * (1.0 - step(0.25, vData.w));
  vec4 t; vec3 wB = vB;
  #if FLORA_BARK_DEPTH > 0
    float bShade = 1.0, bSun = 1.0; vec3 bSlope = vec3(0.0);
  #endif
  #if defined(FLORA_FINE) && __VERSION__ >= 300
    float bkWarm = 0.0, bkHt = 0.5;          // (the oak's own strip: how warm its furrows, and the height read here, kept for the colour below)
  #endif
  #ifdef FLORA_MOSS
    vec4 bMoss = vec4(0.0); vec3 bMossC = vec3(0.0), bLichC = vec3(0.0); float mCovOut = 0.0;          // (mCovOut: how far into a mossy patch: the bare bark among it darkened)          // (FLORA BARK 2: moss, lichen, its rim, the relief buried; their colours)
  #endif
  if (bark > 0.5) {          // the bark strip: repeats round the trunk and along it
    float strip = floor(vUv.x / 16.0); vec2 q = vec2(vUv.x - strip * 16.0, vUv.y);
    #if defined(FLORA_FINE) && __VERSION__ >= 300
      // FLORA BARK 2: a kind with a finer strip of its own (the oak's) reads it from its own sheet in place of the shared
      // strip: which strip of that sheet, how many across it, its size in texels
      bool bkF = abs(strip - uFineK.y) < 0.5; float bkN = ${BARK_SLOTS}.0, bkS = strip, bkTW = ${BARK.w}.0, bkTH = ${BARK.h}.0;
      if (bkF) { bkN = uFineK.z; bkS = uFineK.x; bkTW = ${BARK_FINE.strip}.0 * uFineK.z; bkTH = ${BARK_FINE.h}.0; bkWarm = uFineK.w; }
    #endif
    vec2 uvb = vec2((bkS + 0.03 + 0.94 * fract(q.x)) / bkN, q.y);
    #if __VERSION__ >= 300
      vec2 bgx = dFdx(vec2(q.x / bkN, q.y)), bgy = dFdy(vec2(q.x / bkN, q.y));
      #ifdef FLORA_ROWS
        // (the nearest join round the stem and the copies either side of it, the same pair seen from both sides, the last
        // copy's right-hand neighbour the first; rS: the right one's share before the heights choose, -1 away from a join;
        // uvb reads the left one there, uvR the right one; rOff, rOffR: their slides)
        float rS = -1.0, rW = 0.0, rOff = 0.0, rOffR = 0.0; vec2 uvR = uvb;
        if (uRows > 0.5 && vBkW > 1.5) {
          floraRowsW = vBkW;
          float jn = floor(q.x + 0.5), jm = mod(jn, vBkW), yw = q.y * 8.0, wig = FLORA_ROW_WIG * (sin(yw * 1.7 + jm * 2.3) + 0.5 * sin(yw * 4.1 + jm * 5.1));
          float s = clamp(0.5 + (q.x - jn - wig) / (2.0 * FLORA_ROW_BAND), 0.0, 1.0);
          rOffR = floraRowOff(jm); rOff = s >= 1.0 ? rOffR : floraRowOff(mod(jn - 1.0 + vBkW, vBkW));
          uvR.y += rOffR; uvb.y += rOff; if (s > 0.0 && s < 1.0) rS = s;
        }
        t = floraBarkRead(uvb, bgx, bgy);
        if (rS >= 0.0) { vec4 tR = floraBarkRead(uvR, bgx, bgy); rW = floraRowW(t.b, tR.b, rS); t = mix(t, tR, rW); }
      #else
        t = floraBarkRead(uvb, bgx, bgy);
      #endif
      #if defined(FLORA_FINE)
        bkHt = t.b;
      #endif
    #else
      t = texture2D(uBark, uvb);
    #endif
    #if FLORA_BARK_DEPTH > 0
      // BARK DEPTH (FLORA BARK): blue is the bark's height, alpha how open it is (0.5 on the whole). How big a strip is
      // here, in metres round the stem, from how fast the texture runs against the surface (no vertex value needed);
      // below the strip's own full size the relief fades, so a twig is smooth.
      vec3 bpx = dFdx(vW), bpy = dFdy(vW), bN = normalize(vN), br1 = cross(bpy, bN), br2 = cross(bN, bpx);
      float bdet = dot(bpx, br1); bdet = abs(bdet) < 1e-12 ? 1e-12 : bdet;
      vec2 bqx = dFdx(q), bqy = dFdy(q);
      vec3 gU = (bqx.x * br1 + bqy.x * br2) / bdet, gV = (bqx.y * br1 + bqy.y * br2) / bdet;          // (how fast q.x and q.y change along the bark, a metre)
      float mPer = 1.0 / max(length(gU), 1e-4), full = 0.3;
      for (int i = 0; i < ${BARK_SLOTS}; i++) if (float(i) == strip) full = uBarkFull[i];
      float thin = smoothstep(0.3 * full, full, mPer);
      bShade = 1.0 + uBarkK.x * (2.0 * t.a - 1.0) * thin;          // (the furrows darker, the ridges a little lighter: on the whole as before)
      #if FLORA_BARK_DEPTH >= 2 && __VERSION__ >= 300
        // the slope of the height, from two more reads a step across and a step along (the step: this pixel's own
        // footprint, at least a texel, toward the middle of the strip so it never reads past its edge)
        float ex = max(1.0 / bkTW, max(abs(bgx.x), abs(bgy.x))) * (fract(q.x) > 0.5 ? -1.0 : 1.0), ey = max(1.0 / bkTH, max(abs(bgx.y), abs(bgy.y)));
        float hx = floraBarkRead(uvb + vec2(ex, 0.0), bgx, bgy).b, hy = floraBarkRead(uvb + vec2(0.0, ey), bgx, bgy).b;
        #ifdef FLORA_ROWS
          if (rS >= 0.0) { float hxR = floraBarkRead(uvR + vec2(ex, 0.0), bgx, bgy).b, hyR = floraBarkRead(uvR + vec2(0.0, ey), bgx, bgy).b; hx = mix(hx, hxR, floraRowW(hx, hxR, rS)); hy = mix(hy, hyR, floraRowW(hy, hyR, rS)); }
        #endif
        vec2 dH = vec2((hx - t.b) / ex * (0.94 / bkN), (hy - t.b) / ey);          // (per unit of q: a strip across, a sheet along)
        bSlope = (dH.x * gU + dH.y * gV) * (uBarkK.y * mPer * thin);
        #if defined(FLORA_FINE)
          bSlope *= 1.0 + 0.5 * bkWarm;          // (the oak's own strip: deeper relief, its plates standing out as in the photographs)
        #endif
        #if FLORA_BARK_DEPTH >= 3
          // GAMING, close up only (faded out by the time a texel is two screen pixels): the furrows shade themselves (four
          // reads stepping toward the sun over the height; TreeGen's bark shader walks toward its key light the same way,
          // MIT, rigs/treegen-trial/ptt/src/bark-shader.js)
          float fp = max(length(bgx * vec2(bkTW, bkTH)), length(bgy * vec2(bkTW, bkTH))), close = (1.0 - smoothstep(0.6, 2.0, fp)) * thin;
          if (close > 0.0) {
            vec3 L = normalize(uSunDir), Lp = L - bN * dot(L, bN); float lp = length(Lp), up = dot(L, bN);
            if (up > 0.0 && lp > 0.001) {
              vec2 dq = vec2(dot(Lp, gU), dot(Lp, gV)) / lp; float tanE = up / lp, dm = uBarkK.y * mPer, blocked = 0.0;
              for (int i = 1; i <= 4; i++) {
                float sM = float(i * i) * 0.0065 * mPer; vec2 qs = q + dq * sM;
                #ifdef FLORA_ROWS
                  qs.y += rW > 0.5 ? rOffR : rOff;          // (the furrows of whichever bark shows here)
                #endif
                float hs = floraBarkRead(vec2((bkS + 0.03 + 0.94 * fract(qs.x)) / bkN, qs.y), bgx, bgy).b;
                blocked = max(blocked, ((hs - t.b) * dm - sM * tanE) / (dm * 0.12));
              }
              bSun = 1.0 - 0.8 * close * smoothstep(0.0, 1.0, blocked);
            }
          }
        #endif
        float bl = length(bSlope); if (bl > 2.5) bSlope *= 2.5 / bl;
        // (a surface tilted every which way catches less light on the whole than a flat one: given back here, so a trunk
        // at ten metres is as bright as before, within a few per cent; measured, rigs/flora-bark/c10.py)
        bShade *= 1.0 + 0.18 * min(dot(bSlope, bSlope), 1.5);
      #endif
      ${MOSS_BODY}
    #endif
    #ifndef FLORA_FX
      if (vData.y > 1.5) {          // TRUNK COLOUR IN PATCHES (FLORA ANSWERS): the light colour drawn toward the range's far end by this copy's own share and a slow noise in patches a hand to a forearm across (two sizes), so a trunk changes colour gradually, not plate by plate
        vec2 pq = vec2(q.x, q.y * 8.0 + vData.z * 37.0);          // (round the stem a strip is about as wide as it is an eighth tall: square patches)
        float pn = 0.62 * floraPatch(pq, 2.0) + 0.38 * floraPatch(pq + vec2(0.37, 5.3), 4.0);
        wB = mix(vB, vC, clamp(vData.z + (pn - 0.5) * 2.4, 0.0, 1.0));
        t.g = mix(t.g, 0.83, 0.55 * smoothstep(0.5, 0.7, t.g));          // (each plate's own colour mostly given up to the patches; its cracks kept)
      }
    #endif
    t.a = 1.0; t.b = 0.0;
  } else {
    #ifdef FLORA_PAGE2
      // (a card is all on one page, so a triangle never mixes the two; the slopes are taken once, outside the choice)
      vec2 gx = dFdx(vUv), gy = dFdy(vUv);
      #if __VERSION__ >= 300
        t = vUv.x >= 1.0 ? textureGrad(uAtlas2, vUv - vec2(1.0, 0.0), gx, gy) : textureGrad(uAtlas, vUv, gx, gy);
      #else
        t = vUv.x >= 1.0 ? texture2D(uAtlas2, vUv - vec2(1.0, 0.0)) : texture2D(uAtlas, vUv);
      #endif
    #else
      t = texture2D(uAtlas, vUv);
    #endif
  }
  vec3 V = normalize(cameraPosition - vW);
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW)));
  float facing = abs(dot(fn, V));
  if (dot(fn, V) < 0.0) fn = -fn;
  float a = t.a;
  #ifdef FLORA_COVERAGE
    a = clamp((a - uMore.z) / max(fwidth(a), 0.0001) + 0.5, 0.0, 1.0);
    a *= mix(1.0, smoothstep(0.08, 0.14, facing), fade);     // a card seen edge-on is gone, not shown as a line (a narrow band: solid or gone, never left half see-through)
    if (a < 0.02) discard;
  #elif defined(FLORA_BAKE_ALL) && defined(FLORA_BAKE_DITHER)
    // (FLORA NEAR 3: a far tree's own picture, each leaf drawn as much of a pixel as it covers on screen, as the tree's own
    // edges are, by a fixed pattern over the 2 x 2 pixels each picture pixel is shrunk from, not cut out hard: a thin
    // strand's or a leaf's ragged edge, partly covering its pixels, stays as see-through in the picture as on the tree)
    a = clamp((a - uMore.z) / max(fwidth(a), 0.0001) + 0.5, 0.0, 1.0) * mix(1.0, smoothstep(0.08, 0.14, facing), fade);
    vec2 bq = mod(floor(gl_FragCoord.xy), 2.0);
    if (a <= (bq.x > 0.5 ? (bq.y > 0.5 ? 0.125 : 0.625) : (bq.y > 0.5 ? 0.875 : 0.375))) discard;
    a = 1.0;
  #else
    a *= mix(1.0, step(0.1, facing), fade);
    if (a < uMore.z) discard;
    a = 1.0;
  #endif
  if (abs(vVary.w) > 0.001) {          // this copy is handing over to its simpler self: a fine dither, the other one taking the pixels this one leaves
    float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if ((vVary.w > 0.0 ? n : 1.0 - n) < abs(vVary.w)) discard;
  }
  vec3 Nc = normalize(vN);
  vec3 N = normalize(mix(fn, Nc, uLessons.x * (1.0 - uFlat)));          // (the low-poly style: every face lit flat, by its own facing)
  #if FLORA_BARK_DEPTH >= 2
    if (bark > 0.5) N = normalize(N - bSlope * (1.0 - uFlat));          // (the bark's own relief tilts the light)
  #endif
  float ndl = dot(N, uSunDir);
  float ao = mix(1.0, vData.x, uLessons.y);
  float diff = clamp((ndl + 0.3) / 1.3, 0.0, 1.0);
  diff *= mix(1.0, smoothstep(-0.75, 0.25, dot(Nc, uSunDir)), uMore.x);          // the far side of the crown is in the crown's own shade
  #if FLORA_BARK_DEPTH >= 3
    diff *= mix(1.0, bSun, bark);          // (a furrow in its own shadow)
  #endif
  vec4 vary = vVary * uLessons.w;
  vec3 leafCol = mix(vA, vB, clamp(t.g + vary.y, 0.0, 1.0)) * (t.r * 1.55 + 0.14);
  leafCol = mix(leafCol, vC * (t.r * 1.4 + 0.2), smoothstep(0.3, 0.7, t.b));
  vec3 barkCol = mix(vA, wB, t.g) * (t.r * 1.25 + 0.22);
  #if defined(FLORA_FINE) && __VERSION__ >= 300
    // (FLORA BARK 2: the oak's own strip: its furrows a warm red-brown, the tops of its ridges greyer, as in the photographs)
    if (bkWarm > 0.0) { float hb = smoothstep(0.1, 0.45, bkHt), gl = dot(barkCol, vec3(0.3, 0.5, 0.2)); barkCol = mix(barkCol, mix(barkCol * vec3(1.22, 0.95, 0.8) * mix(0.6, 1.0, smoothstep(0.02, 0.2, bkHt)), mix(barkCol, vec3(gl), 0.35), hb), bkWarm); }          // (the floors of the deepest cracks near black)
  #endif
  #if FLORA_BARK_DEPTH > 0
    barkCol *= bShade;
  #endif
  #ifdef FLORA_MOSS
    // FLORA BARK 2: a green film of algae round the moss, the lichen's crust (its rim paler, raised), the moss over all
    barkCol *= mix(vec3(1.0), vec3(${linMul(MOSS_COLOURS.film)}) * 0.55, max(bMoss.w, mCovOut) * 0.9 * (1.0 - bMoss.x));          // (the bark among the moss darker and greener, never pale slabs)
    barkCol = mix(barkCol, bLichC * (1.0 - 0.12 * bMoss.z), clamp(bMoss.y * 0.85, 0.0, 1.0));          // (a solid crust, its raised edge a little darker where it stands off the bark: no pale outline)
    barkCol = mix(barkCol, bMossC, bMoss.x);
  #endif
  vec3 alb = mix(leafCol, barkCol, bark) * mix(0.5, 1.0, ao) * (1.0 + vary.x) * mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);
  float root = vData.z * (1.0 - bark);
  float low = 1.0 - clamp(vH.x / 0.22, 0.0, 1.0);
  alb *= 1.0 - 0.3 * root * low * low;                                           // a tuft is darker in its bottom hand's-breadth
  vec3 sky = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * (ao * 0.7 + 0.3);
  float toSun = clamp(dot(-V, uSunDir), 0.0, 1.0);
  float through = (pow(toSun, 3.0) + clamp(-ndl * 0.7 + 0.3, 0.0, 1.0) * 0.22) * (vData.y * 0.65 + 0.35) * 0.42 + pow(toSun, 5.0) * vData.y * 0.25;
  vec3 col = alb * (SUN_COL * diff + sky) + alb * vec3(1.5, 1.2, 0.42) * SUN_COL * through * (1.0 - bark) * uLessons.z * ao;
  col = mix(col, uSoil * 0.5, root * (1.0 - smoothstep(0.0, 0.07, vH.x)) * 0.9);
  if (vH.y > 0.0) col += mix(mix(vA, vB, clamp(t.g, 0.0, 1.0)), vC, smoothstep(0.3, 0.7, t.b)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, t.r)) * vH.y * uGlow * 2.5 * (1.0 - bark);          // GLOW (FLORA MAKER): the part's own colours, of themselves, brightest along a leaf's light veins (a recipe's glow, a flower's glow)          // a tuft's feet are sunk and dark, down in the thatch (never a pale line)                             // and takes the ground's own colour at the very foot, so no card shows a straight bottom edge
  #ifdef FLORA_BAKE
    #ifdef FLORA_BAKE_ALL
      if (max(abs(vBakeQ.x), abs(vBakeQ.y)) > 1.0) discard;          // (nothing into the next view's square)
    #endif
    #if FLORA_BAKE == 1
      gl_FragColor = vec4(alb, a);
    #elif FLORA_BAKE == 3
      gl_FragColor = vec4(alb * a, a);          // (FLORA FAR: the tree's own picture, each picture weighted by how much of the pixel it covers)
    #elif FLORA_BAKE == 4
      gl_FragColor = vec4((Nc * 0.5 + 0.5) * a, a);
    #elif FLORA_BAKE == 5
      gl_FragColor = vec4(vec3(ao, (1.0 - bark) * (vData.y * 0.65 + 0.35), 1.0 - bark) * a, a);          // (its inner shade, its light through, leaf or wood)
    #elif FLORA_BAKE == 6
      gl_FragColor = vec4(max(col, vec3(0.0)) * a, a);          // (its glow alone: baked with every light at nothing)
    #else
      gl_FragColor = vec4(Nc * 0.5 + 0.5, a);
    #endif
  #else
  gl_FragColor = vec4(col * uTint, a);
  #define LAMP_ALB (alb * uTint)
  #define LAMP_N normalize(N + Nc * 1.4 * bark)          /* (a lamp close by, low down, would make black bars of the bark's whole relief) */
  #define LAMP_SOFT (1.0 - bark)
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
  #endif
}`;

const SHADOW_VERT = /* glsl */`
varying vec2 vUv;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec4 mvPosition = viewMatrix * m * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const SHADOW_FRAG = /* glsl */`
uniform sampler2D uMap; uniform float uDark; uniform vec3 uTint; varying vec2 vUv;
#include <fog_pars_fragment>
void main() {
  float d = texture2D(uMap, vUv).r * uDark;
  gl_FragColor = vec4(uTint, d);
  #include <fog_fragment>
}`;

// THE STAND-IN for a far-away plant (an imposter): the plant drawn once from 64 directions over the upper half of a ball
// into one picture, then shown as a single card turned to the viewer with the views nearest his direction blended. Two
// pictures: its colour unlit, and its normals in the plant's own frame, so the card is lit by the same sun as the real
// plant whichever way its copy is turned. (The layout, an octahedron unfolded to a square, and the normals-in-its-own-frame
// are the game's maker's Terrain Lab and Montana imposters.)
const IMP_VERT = /* glsl */`
attribute vec4 aVary;
uniform vec4 uImp;          // the ball's radius, its middle's height, views along a side
varying vec2 vQ; varying vec4 vCell; varying vec2 vF; varying vec4 vVary; varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;
#include <common>
#include <fog_pars_vertex>
void main() {
  mat4 m = modelMatrix * instanceMatrix; float sc = length(m[1].xyz);
  vec3 r0 = m[0].xyz / sc, r1 = m[1].xyz / sc, r2 = m[2].xyz / sc;
  vec3 centre = (m * vec4(0.0, uImp.y, 0.0, 1.0)).xyz, dW = normalize(cameraPosition - centre);
  vec3 dL = vec3(dot(r0, dW), max(dot(r1, dW), 0.03), dot(r2, dW));          // the way to the viewer in the plant's own frame (never from below)
  dL /= abs(dL.x) + abs(dL.y) + abs(dL.z);
  vec2 g = (vec2(dL.x + dL.z, dL.z - dL.x) * 0.5 + 0.5) * uImp.z - 0.5, c0 = clamp(floor(g), 0.0, uImp.z - 1.0);
  vF = clamp(g - c0, 0.0, 1.0); vCell = vec4(c0, min(c0 + 1.0, uImp.z - 1.0));
  dL = normalize(dL); vec3 d = r0 * dL.x + r1 * dL.y + r2 * dL.z, x = normalize(cross(vec3(0.0, 1.0, 0.0), d)), y = cross(d, x);
  vec3 wp = centre + (x * position.x + y * position.y) * uImp.x * sc;
  vQ = position.xy * 0.5 + 0.5; vR0 = r0; vR1 = r1; vR2 = r2;
  if (aVary.x > 8000000.0) { float X = aVary.x - 8388608.0, d6 = floor(X / 65536.0); X -= d6 * 65536.0; float w8 = floor(X / 256.0); vVary = vec4((X - w8 * 256.0) / 255.0 - 0.5, d6 / 63.0, w8 / 255.0 - 0.5, aVary.w); }          // (a copy with a look: its shade, warmth and dustiness (y))
  else vVary = vec4(aVary.x, 0.0, aVary.z, aVary.w);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const IMP_FRAG = /* glsl */`
uniform sampler2D uCol; uniform sampler2D uNor; uniform vec4 uImp; uniform vec4 uLessons;
${DUST_GLSL()}
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGroundCol; uniform vec3 uTint;
varying vec2 vQ; varying vec4 vCell; varying vec2 vF; varying vec4 vVary; varying vec3 vR0; varying vec3 vR1; varying vec3 vR2;
#include <common>
#include <fog_pars_fragment>
vec4 four(sampler2D t) {
  return texture2D(t, (vCell.xy + vQ) / uImp.z) * (1.0 - vF.x) * (1.0 - vF.y) + texture2D(t, (vCell.zy + vQ) / uImp.z) * vF.x * (1.0 - vF.y)
       + texture2D(t, (vCell.xw + vQ) / uImp.z) * (1.0 - vF.x) * vF.y + texture2D(t, (vCell.zw + vQ) / uImp.z) * vF.x * vF.y;
}
void main() {
  vec4 c = four(uCol);
  if (c.a < 0.36) discard;
  if (abs(vVary.w) > 0.001) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if ((vVary.w > 0.0 ? n : 1.0 - n) < abs(vVary.w)) discard; }
  vec4 q = four(uNor);
  vec3 nl = normalize(q.rgb / max(q.a, 0.05) * 2.0 - 1.0), N = normalize(vR0 * nl.x + vR1 * nl.y + vR2 * nl.z);
  vec4 vary = vVary * uLessons.w;
  vec3 alb = c.rgb / max(c.a, 0.05) * (1.0 + vary.x) * mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);
  if (vVary.y > 0.0) alb = mix(alb, floraDust(alb, vVary.y), smoothstep(0.0, 0.04, alb.g - max(alb.r, alb.b) * 0.9));          // (a dusty copy far off: the green of its picture dusted, its flowers not)
  float ndl = dot(N, uSunDir), diff = clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * smoothstep(-0.75, 0.25, ndl);
  vec3 col = alb * (uSunCol * diff + mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * 0.85) * uTint;
  gl_FragColor = vec4(col, 1.0);
  #define LAMP_ALB (alb * uTint)
  #define LAMP_N N
  #define LAMP_SOFT 0.6
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const STEP_TINT = [new THREE.Color(1, 1, 1), new THREE.Color(0.75, 0.95, 1.5), new THREE.Color(1.6, 1.05, 0.6)], WHITE = new THREE.Color(1, 1, 1);


// THE TREE'S OWN PICTURE (FLORA FAR) for a far-away tree: the very form drawn near, drawn from views x views directions over
// the upper half of a ball (the octahedron unfolded to a square, as the stand-in above) into four pictures: its colour
// unlit; its normals in its own frame; its inner shade, light through and leaf-or-wood; and, only for a plant that glows,
// its glow. Each is weighted by how much of a pixel the tree covers, so its small copies stay true. The card is lit by the
// tree's own sums (the library's shader, line for line: sun, sky, inner shade, the crown's own shade, light through the
// leaves, glow at night, a copy's own shade and dust), so the hand-over does not show in colour; its edges are as soft as
// the tree's (alpha to coverage); and it leans in the world's one wind by the tree's own lean at each height (the mean of
// its corners' lean, in nine steps up the plant), the card in four bands, so a picture never stands still beside a
// swaying tree. Seen from above, it is the crown's top.
const PIC_VERT = /* glsl */`
attribute vec4 aVary;
uniform vec4 uImp;          // the ball's radius, its middle's height, views along a side, the plant's height
uniform float uBend[9];          // how far the plant leans for a unit of wind at 0, 1/8 ... 8/8 of its height (its own frame)
uniform float uTime;
uniform vec4 uBox; uniform float uH[9];          // (FLORA NEAR 3: each view's own frame, as it was baked: across, the plant's reach; up and down, by how high the view is)
varying vec2 vP; varying vec4 vHk;
${WIND_ALL_GLSL}
uniform vec4 uRise;
${RISE_GLSL}${LAND_VERT}
varying vec2 vQ; varying vec4 vCell; varying vec2 vF; varying vec4 vVary; varying float vDust; varying vec3 vR0; varying vec3 vR1; varying vec3 vR2; varying vec3 vW; varying float vBarkT; varying vec3 vCap;
#include <common>
#include <fog_pars_vertex>
float picH(vec2 c) { vec2 ab = (c + 0.5) / uImp.z * 2.0 - 1.0; float x = (ab.x - ab.y) * 0.5, z = (ab.x + ab.y) * 0.5, y = max(1.0 - abs(x) - abs(z), 0.0);
  float e = asin(clamp(y / length(vec3(x, y, z)), 0.0, 1.0)) / 1.5707963 * 8.0, b = uH[8]; for (int i = 0; i < 8; i++) if (e >= float(i) && e < float(i + 1)) b = mix(uH[i], uH[i + 1], e - float(i)); return b; }
float picBend(float h) { float x = clamp(h, 0.0, 1.0) * 8.0, b = uBend[8]; for (int i = 0; i < 8; i++) if (x >= float(i) && x < float(i + 1)) b = mix(uBend[i], uBend[i + 1], x - float(i)); return b; }
void main() {
  mat4 m = modelMatrix * instanceMatrix; float sc = length(m[1].xyz);
  vec3 r0 = m[0].xyz / sc, r1 = m[1].xyz / sc, r2 = m[2].xyz / sc, base = m[3].xyz;
  // (DINO VIEW 1: a copy wholly handed over (its share 1, or held by another draw) or sunk right down is not drawn at all:
  // its corners off the screen, so not one of its pixels is even looked at)
  float rise = uRise.y > 0.0 ? floraRise(distance(cameraPosition, base), sc) : 1.0;
  if (aVary.w >= 0.999 || rise <= 0.0) { gl_Position = vec4(0.0, 0.0, 2.0, 1.0); return; }
  #ifdef FLORA_LAND
    vLand = floraLand(base.xz);          // (DINO VIEW 3: as the whole tree's, from the same root)
  #endif
  vec3 centre = (m * vec4(0.0, uImp.y, 0.0, 1.0)).xyz, dW = normalize(cameraPosition - centre);
  vec3 dL = vec3(dot(r0, dW), max(dot(r1, dW), 0.03), dot(r2, dW));          // the way to the viewer in the plant's own frame (never from below)
  dL /= abs(dL.x) + abs(dL.y) + abs(dL.z);
  vec2 g = (vec2(dL.x + dL.z, dL.z - dL.x) * 0.5 + 0.5) * uImp.z - 0.5, c0 = clamp(floor(g), 0.0, uImp.z - 1.0);
  vF = clamp(g - c0, 0.0, 1.0); vCell = vec4(c0, min(c0 + 1.0, uImp.z - 1.0));
  dL = normalize(dL); vec3 d = r0 * dL.x + r1 * dL.y + r2 * dL.z, cx = cross(vec3(0.0, 1.0, 0.0), d), x = dot(cx, cx) > 1e-8 ? normalize(cx) : r0, y = cross(d, x);
  vHk = vec4(picH(vCell.xy), picH(vCell.zy), picH(vCell.xw), picH(vCell.zw));
  vP = position.xy * vec2(uBox.x, max(max(vHk.x, vHk.y), max(vHk.z, vHk.w)));          // (the card as wide as the plant's reach and as tall as the tallest of its four views)
  vec3 wp = centre + (x * vP.x + y * vP.y) * sc;
  if (uWind.z > 0.0) {          // the card leans as the tree does at that height (seen from above, as its crown's top does)
    float h = mix((wp.y - base.y) / max(uImp.w * sc, 1e-3), 0.8, smoothstep(0.45, 0.95, dW.y));
    vec3 wf = floraWind(base.xz), mv = vec3(wf.x, 0.0, wf.y) * picBend(h) * sc;
    float up = max(wp.y - base.y, 0.05 * sc);
    mv.y -= min(dot(mv.xz, mv.xz) / (2.0 * up), 0.5 * up);
    wp += mv;
  }
  wp = base + (wp - base) * rise;          // (DINO VIEW 1: risen as far as the whole tree would be, from the same root)
  vQ = position.xy * 0.5 + 0.5; vR0 = r0; vR1 = r1; vR2 = r2; vW = wp;
  vBarkT = fract(sin(dot(base.xz, vec2(12.9898, 78.233)) + 4.1) * 43758.5453);          // (FLORA ANSWERS: the copy's own bark tint, by the same sum as its whole tree's)
  vCap = vec3(-1.0); if (aVary.x > 8000000.0) { float lp = floor(aVary.y / 32.0), la = mod(lp, 8.0), lb = floor(lp / 8.0); if (la > 0.0) vCap = pow(vec3(mod(lb, 32.0), mod(floor(lb / 32.0), 32.0), floor(lb / 1024.0)) / 31.0, vec3(2.2)); }          // (and its look's cap colour, a mushroom's)
  if (aVary.x > 8000000.0) { float X = aVary.x - 8388608.0, d6 = floor(X / 65536.0); X -= d6 * 65536.0; float w8 = floor(X / 256.0), lp = floor(aVary.y / 32.0); vVary = vec4((X - w8 * 256.0) / 255.0 - 0.5, (aVary.y - lp * 32.0) / 31.0 - 0.5, w8 / 255.0 - 0.5, aVary.w); vDust = d6 / 63.0; }          // (a copy with a look: its shade, green, warmth and dustiness)
  else { vVary = aVary; vDust = 0.0; }
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const PIC_FRAG = /* glsl */`
uniform sampler2D uCol; uniform sampler2D uNor; uniform sampler2D uExt;
#ifdef PIC_GLOW
  uniform sampler2D uGlowT; uniform float uGlow;
#endif
uniform vec4 uImp; uniform vec4 uLessons; uniform vec4 uMore; uniform vec3 uLeafA; uniform vec3 uLeafB; uniform float uBias; uniform float uBlend; uniform float uEdge;
${DUST_GLSL()}
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGroundCol; uniform vec3 uTint;${LAND_FRAG}
varying vec2 vQ; varying vec4 vCell; varying vec2 vF; varying vec4 vVary; varying float vDust; varying vec3 vR0; varying vec3 vR1; varying vec3 vR2; varying vec3 vW; varying float vBarkT; varying vec3 vCap;
uniform vec4 uBox; varying vec2 vP; varying vec4 vHk;
uniform vec3 uBarkLo; uniform vec3 uBarkHi; uniform float uBarkOn; uniform vec3 uCapA; uniform float uCapOn;
#include <common>
#include <fog_pars_fragment>
vec4 tap(sampler2D t, vec2 cell, float h) {          // (one view, at this point of the card in that view's own frame; nothing outside it)
  vec2 q = vec2(vP.x / uBox.x, vP.y / h) * 0.5 + 0.5; float inside = step(0.0, q.y) * step(q.y, 1.0) * step(0.0, q.x) * step(q.x, 1.0);
  return texture2D(t, (cell + clamp(q, 0.004, 0.996)) / uImp.z, uBias) * inside;
}
vec4 four(sampler2D t, vec2 q) {          // (the four views round the viewer's way, each by how near it is: uBlend 1 evenly, less only near the middle between them)
  vec2 f = clamp((vF - 0.5) / uBlend + 0.5, 0.0, 1.0);
  return tap(t, vCell.xy, vHk.x) * (1.0 - f.x) * (1.0 - f.y) + tap(t, vCell.zy, vHk.y) * f.x * (1.0 - f.y)
       + tap(t, vCell.xw, vHk.z) * (1.0 - f.x) * f.y + tap(t, vCell.zw, vHk.w) * f.x * f.y;
}
void main() {
  vec2 q = clamp(vQ, 0.004, 0.996);
  vec4 c = four(uCol, q);
  float a = clamp((c.a - 0.5) * uEdge + 0.5, 0.0, 1.0);          // (uEdge: how sharp its edges, 1 as the picture has them)
  #ifdef FLORA_COVERAGE
    if (a < 0.02) discard;          // (its edges as soft as the tree's own: the share of the pixel it covers)
  #else
    if (a < 0.5) discard;
    a = 1.0;
  #endif
  if (abs(vVary.w) > 0.001) { float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); if ((vVary.w > 0.0 ? n : 1.0 - n) < abs(vVary.w)) discard; }
  vec4 nq = four(uNor, q), eq = four(uExt, q);
  vec3 nl = nq.rgb / max(nq.a, 0.02) * 2.0 - 1.0; nl = dot(nl, nl) > 1e-4 ? normalize(nl) : vec3(0.0, 1.0, 0.0);
  vec3 N = normalize(vR0 * nl.x + vR1 * nl.y + vR2 * nl.z), ex = eq.rgb / max(eq.a, 0.02);
  float ao = ex.x, T = ex.y, leaf = clamp(ex.z, 0.0, 1.0);
  vec4 vary = vVary * uLessons.w;
  vec3 alb = c.rgb / max(c.a, 0.02);
  alb = max(alb + (uLeafB - uLeafA) * vary.y * leaf * dot(alb, vec3(${LUM})) / max(dot(uLeafA + uLeafB, vec3(${LUM})) * 0.5, 0.002), vec3(0.0));          // (a copy's own green, as its leaves take it)
  alb *= (1.0 + vary.x) * mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);
  if (vDust > 0.0) alb = mix(alb, floraDust(alb, vDust), leaf);
  if (uBarkOn > 0.5) alb *= mix(vec3(1.0), mix(uBarkLo, uBarkHi, vBarkT), 1.0 - leaf);
  if (uCapOn > 0.5 && vCap.x >= 0.0) alb = mix(alb, vCap * dot(alb, vec3(${LUM})) / max(dot(uCapA, vec3(${LUM})), 0.004), smoothstep(0.5, 0.75, (alb.r - alb.b) / max(alb.r, 0.02)));          // (FLORA ANSWERS: a cap in the copy's own colour: its pixels found by their redness (a cap is drawn as a skin, not a leaf) and given the copy's cap colour at their own brightness; the pale stalk and gills stay)          // (FLORA ANSWERS: its wood in the copy's own tint, as near: baked at the middle of the range, moved to its end by the ratio)
  vec3 V = normalize(cameraPosition - vW);
  float ndl = dot(N, uSunDir), diff = clamp((ndl + 0.3) / 1.3, 0.0, 1.0) * mix(1.0, smoothstep(-0.75, 0.25, ndl), uMore.x);
  vec3 sky = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * (ao * 0.7 + 0.3);
  float toSun = clamp(dot(-V, uSunDir), 0.0, 1.0);
  float through = (pow(toSun, 3.0) + clamp(-ndl * 0.7 + 0.3, 0.0, 1.0) * 0.22) * T * 0.42 + pow(toSun, 5.0) * max(T - 0.35 * leaf, 0.0) / 0.65 * 0.25;
  vec3 col = alb * (SUN_COL * diff + sky) + alb * vec3(1.5, 1.2, 0.42) * SUN_COL * through * uLessons.z * ao;
  #ifdef PIC_GLOW
    vec4 gq = four(uGlowT, q); col += gq.rgb / max(gq.a, 0.02) * uGlow;
  #endif
  gl_FragColor = vec4(col * uTint, a);
  #define LAMP_ALB (alb * uTint)
  #define LAMP_N N
  #define LAMP_SOFT leaf
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;

// A STAND: many copies of one plant, each drawn by how far away it is (FLORA FAR, the game's maker's words: "I thought
// that they would get turned into an imposter once they got about that far away so that the shape/color and everything
// would match"): WHOLE near, then THE TREE'S OWN PICTURE (a card baked from the very form drawn near, so nothing changes
// shape at the hand-over), then not at all (the ground wears its colour: `stand.cover` is for the land's shader). The
// picture takes over where the tree on screen is no taller than the picture's own pixels show it (`far.px`, from the
// screen's height and the camera's angle), so a big screen keeps whole trees further out than a small one. Each
// hand-over is a fine dither over a band of distance, the two versions sharing the pixels.
//   flora.stand(id, count, { quality, far: 'potato' | 'normal' | 'gaming' | { views, cell, px }, gone, growth, bloom, seed })
//   stand.place(i, x, y, z, turn, size, tint); stand.placed();   each frame: stand.update(camera, scale)
//   stand.gone = 30: where nothing is drawn, in plant heights;  stand.steps = [a, b, c]: set steps instead (plant heights)
//   stand.on = false: every copy whole (to compare);  stand.force = 0 | 1 | 2: every copy whole, simple or picture;  stand.tint: steps in colour
// THE OLD WAY, kept (other code uses it, and the labs compare): `simple: 'potato' | 'map'` puts a middle step of the plant
// grown again with fewer pieces (whose limbs go other ways), and `far: 'old'` the small stand-in card of before (8 x 8
// views of 96 pixels, lit its own way); their steps default to [4.5, 11, 30].
const GROW_KEYS = ['growth', 'bloom', 'triangles', 'detail'];
// (a mesh of COUNT copies, none of them put anywhere yet: just as three.js makes it, which writes each copy's sixteen numbers through a matrix: a quarter of a second for an island's)
export function copies(g, mat, count) { const m = new THREE.InstancedMesh(g, mat, 0), a = new Float32Array(count * 16); for (let i = 0; i < a.length; i += 16) a[i] = a[i + 5] = a[i + 10] = a[i + 15] = 1; m.instanceMatrix = new THREE.InstancedBufferAttribute(a, 16); m.count = count; return m; }
class Stand {
  constructor(flora, id, count, opts = {}) {
    const seed = opts.seed ?? 1, vary = opts.vary ?? 0, grow = {}, quality = opts.quality || 'normal';
    for (const k of GROW_KEYS) if (opts[k] !== undefined) grow[k] = opts[k];
    const gN = flora.geometry(id, { ...grow, quality, seed, vary }), gM = opts.simple ? flora.geometry(id, { ...grow, quality: opts.simple, seed, vary }) : null;          // (vary 0: every copy gets its own shade from its tint below, not the one shade baked into the shared plant twice: FLORA GROW)
    this.flora = flora; this.count = count; this.plant = gN.userData.plant; this.H = this.plant.height; this.old = opts.far === 'old';
    this.steps = opts.steps || (gM || this.old ? [4.5, 11, 30] : null); this.gone = opts.gone ?? 30;
    this.on = true; this.force = null; this.tint = false; this.stats = { whole: 0, simple: 0, standIn: 0, gone: 0, triangles: 0 };
    this._rise = [0, 0, 0, 1]; this.rise = opts.rise || null;          // (DINO VIEW 1: the copies' rise, RISE_GLSL; worked out each update)
    const tinted = (mesh, k) => { mesh.onBeforeRender = (r, sc, cam, g, mat) => { flora.uniforms.uTint.value.copy(this.tint ? STEP_TINT[k] : WHITE); flora.uniforms.uRise.value.fromArray(this._rise); mat.uniformsNeedUpdate = true; }; mesh.onAfterRender = (r, sc, cam, g, mat) => { flora.uniforms.uTint.value.copy(WHITE); flora.uniforms.uRise.value.set(0, 0, 0, 1); mat.uniformsNeedUpdate = true; }; };
    this._tinted = tinted;
    const mk = (g, mat, k) => { g.setAttribute('aVary', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)); const m = copies(g, mat, count); m.frustumCulled = false; m.count = 0; tinted(m, k); m.userData.rise = this._rise; return m; };          // (userData.rise: the rise's numbers as drawn, for rigs that count what is drawn)
    const r = flora.recipeOf(id); this.recipe = r;
    this.far = this.old ? null : farOf(opts.far, quality);
    this.imposter = this.old ? flora._imposter(gN) : flora._picture(gN, this.far, r, pictureKey(flora, r, { ...grow, quality, seed, vary }));
    this.picture = this.imposter;
    this.whole = mk(gN, flora.materialOf(gN), 0); this.simple = gM ? mk(gM, flora.materialOf(gM), 1) : null;
    this.standIn = mk(this.old ? new THREE.PlaneGeometry(2, 2) : new THREE.PlaneGeometry(2, 2, 1, 4), this.imposter.material, 2);          // (the picture's card in four bands up its height, so it bends in the wind as the tree does)
    this.cardTriangles = this.old ? 2 : 8;
    // (the picture takes over where the tree on screen is this many pixels tall: as many as the picture has across the tree's height)
    this.handPx = this.old ? 0 : (this.far.px ?? FAR_TEXEL * this.far.cell * this.H / (2 * this.imposter.R));
    this.shadow = opts.shadow === false || r.shadow === false ? null : flora.shadowOf(gN, count); if (this.shadow) this.shadow.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(this.whole, this.standIn); if (this.simple) this.group.add(this.simple); if (this.shadow) this.group.add(this.shadow);
    this.M = new Float32Array(count * 16); this.V = new Float32Array(count * 3); this.P = new Float32Array(count * 4);
    const a = new THREE.Color().setRGB(...toRGB(r.leaf.a).map((v) => v / 255), THREE.SRGBColorSpace), b = new THREE.Color().setRGB(...toRGB(r.leaf.b).map((v) => v / 255), THREE.SRGBColorSpace);
    this.cover = a.lerp(b, 0.4).multiplyScalar(0.8);          // the colour its leaves show on the whole (for the land beyond the last step)
    this.simpleTriangles = gM ? gM.userData.plant.triangles : 0;
  }
  place(i, x, y, z, turn = 0, size = 1, tint = Math.random(), look) {
    _M.compose(_P.set(x, y, z), _Q.setFromAxisAngle(_Y, turn), _S.set(size, size, size)); this.M.set(_M.elements, i * 16);
    this.P[i * 4] = x; this.P[i * 4 + 1] = y; this.P[i * 4 + 2] = z; this.P[i * 4 + 3] = size;
    this.lookOf(this.V, i * 3, tint, look);
    if (this.shadow) this.shadow.setMatrixAt(i, _M.compose(_P.set(x, y, z), _ID, _S.set(size, 1, size)));
  }
  // a copy's own shade and look (three numbers into V at o) from its tint number
  lookOf(V, o, tint, look) {
    const h = (n) => { const v = Math.sin((tint + n) * 127.1) * 43758.5453; return v - Math.floor(v); };
    const cv = this.recipe.copyVary ?? 1; packLook(V, o, (h(1) - 0.5) * 0.3 * cv, (h(2) - 0.5) * 0.3 * cv, (h(3) - 0.5) * 0.6 * cv, lookFor(this.recipe, tint, look));          // (warmer or cooler about its own colour, not every copy warmer: FLORA GROW; and its own look, FLORA MAKER)
  }
  placed() { if (this.shadow) this.shadow.instanceMatrix.needsUpdate = true; this._at = null; }
  // where each step ends now, in plant heights: the steps set, or (the picture) where the tree on screen is handPx tall
  stepsFor(camera) {
    if (this.steps) return this.steps;
    const r = this.flora.renderer, h = r ? r.getDrawingBufferSize(_V2).y : 800, fov = camera && camera.isPerspectiveCamera ? camera.fov : 50;
    const s1 = h / (2 * Math.tan(fov * Math.PI / 360)) / Math.max(1, this.handPx);
    return [s1, s1, Math.max(this.gone, s1 * 1.6)];
  }
  // each copy into the step its distance calls for (and, inside a hand-over band, into both, each with its share of the dither)
  update(camera, scale = 1) {
    this.riseNow(camera);
    const L = [this.whole, this.simple, this.standIn], n = [0, 0, 0], [s1, s2, s3] = this.stepsFor(camera), band = 0.14, c = camera.position, M = this.M, V = this.V, P = this.P, mid = !!this.simple;
    // (sorted again only when the viewer has moved a step or a setting changed: the hand-over bands are metres wide)
    const key = s1 + s2 * 31 + s3 * 977 + scale * 7919 + (this.on ? 1 : 0) + (this.force == null ? 0 : (this.force + 2) * 13), was = this._at;
    if (was && was.key === key && Math.abs(was.x - c.x) + Math.abs(was.y - c.y) + Math.abs(was.z - c.z) < (this.stride ?? Math.min(0.6, this.H * 0.03 * scale))) return;          // (stride: how far the viewer may move, in metres, before the copies are sorted again; a map of many sets it wide)
    this._at = { key, x: c.x, y: c.y, z: c.z };
    const put = (k, i, fade) => { const m = L[k], o = n[k]++, A = m.instanceMatrix.array, a0 = o * 16, b0 = i * 16; for (let q = 0; q < 16; q++) A[a0 + q] = M[b0 + q]; const v = m.geometry.attributes.aVary.array; v[o * 4] = V[i * 3]; v[o * 4 + 1] = V[i * 3 + 1]; v[o * 4 + 2] = V[i * 3 + 2]; v[o * 4 + 3] = fade; };
    const force = this.force == null ? null : this.force === 1 && !mid ? 0 : this.force;          // (no middle step: "simple" shows it whole)
    let gone = 0;
    for (let i = 0; i < this.count; i++) {
      if (force != null) { put(force, i, 0); continue; }
      if (!this.on) { put(0, i, 0); continue; }
      const d = Math.hypot(P[i * 4] - c.x, P[i * 4 + 1] - c.y, P[i * 4 + 2] - c.z) / (this.H * P[i * 4 + 3] * scale);
      const f1 = Math.min(1, Math.max(0, (d - s1 * (1 - band)) / (2 * band * s1))), f3 = Math.min(1, Math.max(0, (d - s3 * 0.8) / (s3 * 0.2)));
      if (f1 < 1) put(0, i, f1);
      if (mid) {
        const f2 = Math.min(1, Math.max(0, (d - s2 * (1 - band)) / (2 * band * s2)));
        if (f1 > 0 && f2 < 1) put(1, i, f1 < 1 ? -(1 - f1) : f2);
        if (f2 > 0 && f3 < 1) put(2, i, f2 < 1 ? -(1 - f2) : f3);
      } else if (f1 > 0 && f3 < 1) put(2, i, f1 < 1 ? -(1 - f1) : f3);          // (whole hands straight to its own picture)
      if (f3 >= 1) gone++;
    }
    for (let k = 0; k < 3; k++) { if (!L[k]) continue; L[k].count = n[k]; L[k].instanceMatrix.needsUpdate = true; L[k].geometry.attributes.aVary.needsUpdate = true; }
    this.stats = { whole: n[0], simple: n[1], standIn: n[2], gone, triangles: n[0] * this.plant.triangles + n[1] * this.simpleTriangles + n[2] * this.cardTriangles, from: s1 * scale };
  }
  // (DINO VIEW 1) how many screen pixels a metre stands at one metre away: the screen's height over the view's
  fpx(camera) { const r = this.flora.renderer, h = r ? r.getDrawingBufferSize(_V2).y : 800, fov = camera && camera.isPerspectiveCamera ? camera.fov : 50; return h / (2 * Math.tan(fov * Math.PI / 360)); }
  // the rise's four numbers now (stand.rise: { from, to, by } as RISE_GLSL, or { px: [gone, whole] }: a copy sunk where it
  // would stand gone pixels tall on the screen and whole from whole pixels, each by its own height, so the last step, the
  // picture to nothing, happens too small to see)
  riseNow(camera) {
    const R = this.rise; if (!R) return riseVec(null, 0, this._rise);
    if (R.px) { const f = this.fpx(camera); return riseVec({ from: f / R.px[1], to: f / R.px[0], by: 'h' }, this.H, this._rise); }
    return riseVec(R, this.H, this._rise);
  }
  // A FIELD OF THIS STAND'S OWN PICTURE (DINO VIEW 1): copies drawn only as the picture, with the stand's own look for each
  // copy (the same place() numbers give the same copy) and its rise, placed once and never sorted again, so a whole land's
  // far trees cost the processor nothing a frame. hold(i, true): that copy not drawn here (the stand itself draws it, near
  // the eye); the picture shader leaves a held copy out before any of its pixels.
  // (the card is one band, not the stand's four: past where the stand hands its copies over a plant is a few tens of
  // pixels tall at most, its sway a straight lean, and a whole land's copies cost a few times fewer corners a frame)
  //   const far = stand.pictureField(n); far.place(i, x, y, z, turn, size, tint); far.placed(); far.hold(i, on); far.held()
  pictureField(count, { bands = 1 } = {}) {
    const g = new THREE.PlaneGeometry(2, 2, 1, bands), vary = new Float32Array(count * 4), m = copies(g, this.imposter.material, count), V = new Float32Array(3);
    g.setAttribute('aVary', new THREE.InstancedBufferAttribute(vary, 4)); m.frustumCulled = false; m.count = count; this._tinted(m, 2); m.userData.rise = this._rise;
    m.userData.vary = vary;          // (each copy's look and, last, 1 where it is held)
    m.place = (i, x, y, z, turn = 0, size = 1, tint = Math.random(), look) => {
      m.setMatrixAt(i, _M.compose(_P.set(x, y, z), _Q.setFromAxisAngle(_Y, turn), _S.set(size, size, size)));
      this.lookOf(V, 0, tint, look); vary[i * 4] = V[0]; vary[i * 4 + 1] = V[1]; vary[i * 4 + 2] = V[2];
    };
    m.placed = () => { m.instanceMatrix.needsUpdate = true; g.attributes.aVary.needsUpdate = true; };
    m.hold = (i, on) => { vary[i * 4 + 3] = on ? 1 : 0; };
    m.held = () => { g.attributes.aVary.needsUpdate = true; };
    m.disposeField = () => { g.dispose(); };
    return m;
  }
  dispose() {
    const f = this.flora; if (this.shadow) { const u = this.shadow.userData.flora; f._shadows.delete(this.shadow); u.tex.dispose(); if (u.tex2) u.tex2.dispose(); this.shadow.geometry.dispose(); this.shadow.material.dispose(); }          // (tex2: a shy plant's second shadow picture, of it wound down, left behind until FLORA NEAR 2)
    this.whole.geometry.dispose(); if (this.simple) this.simple.geometry.dispose(); this.standIn.geometry.dispose(); this.imposter.dispose();
  }
}
// THE PICTURE'S SIZE by quality (FLORA FAR; measured, SM/FLORA_FAR.md): views along a side of the half ball (views x views
// directions in all), each view's pixels across (cell), the shade pictures' size against the colour's (data), how evenly
// the four views nearest the viewer's way are mixed (blend: 1 evenly, 0.5 only across the middle half between two), how
// sharp its edges (edge), and px: how tall the tree stands on the screen, in pixels, where its picture takes over.
// Memory, the colour picture and two shade pictures with their small copies: Potato 10 MB a kind, Normal 18, Gaming 32.
// px (FLORA NEAR 2, the game's maker's choice: "Switch to the real tree from further away, so the picture is never soft"):
// measured as the blur of the tree that best matches its picture, in screen pixels, against the tree beside itself moved
// half a pixel (0.66): the picture's blur grows evenly with its size on screen, about 0.01 px for every pixel tall (it
// mixes neighbouring views, and its shading is drawn from half-size pictures), the same at every quality. At 150 to 180
// px it was 1.6 to 2.2 px, soft; at 100 it is about 1.1 (a fine willow's 1.6), which by eye is the tree. Before: Potato
// 160, Normal 180, Gaming 150 (SM/FLORA_NEAR2.md). A stand's own `handPx` may be set to move it (the Flora Lab's Distance window).
// FLORA NEAR 3 (the weeping willow soft and blotched far off): each view is framed to the tree as that view sees it
// (pictureBox), not to the ball round it, so a wide low tree fills its squares (the willow had half its square's height);
// the leaves are baked as see-through as the whole tree draws them (a fine dither of their coverage, `far.dither` false
// the old hard cut), so a thin curtain stays thin and does not bake solid; and edge 1.5, not 2, keeps that see-through
// rim (1 looked hazy). Memory the same: only how the same pixels are used changed.
export const FAR = {
  potato: { views: 12, cell: 96, data: 0.5, blend: 0.5, edge: 1.5, px: 100 },
  normal: { views: 12, cell: 128, data: 0.5, blend: 0.5, edge: 1.5, px: 100 },
  gaming: { views: 16, cell: 128, data: 0.5, blend: 0.5, edge: 1.5, px: 100 },
};
export const FAR_TEXEL = 1;
// THE FRAME OF EACH VIEW (FLORA NEAR 3): how far the plant reaches across (from its stem's line) and, seen from each height
// (level, 1/8 ... straight above), up and down from its middle, so each view of its picture is filled by the plant. Before,
// every view was framed to the ball round the whole plant, so a wide low tree, the weeping willow, filled half of its
// square from the side and its picture was soft at any size. A leaf card turns to face each view about its own middle, so
// its corners are counted as far as they could swing. A fantasy plant's parts may move of themselves: it keeps the ball.
export function pictureBox(g, R, cy) {
  const H = new Array(9).fill(R); if (g.userData && g.userData.fx) return { reach: R, H };
  const pos = g.attributes.position.array, card = g.attributes.aCard && g.attributes.aCard.array, face = g.attributes.aFace && g.attributes.aFace.array;
  const cs = [], sn = []; for (let k = 0; k <= 8; k++) { cs.push(Math.cos(k * Math.PI / 16)); sn.push(Math.sin(k * Math.PI / 16)); H[k] = 0; }
  let reach = 0;
  for (let v = 0, n = pos.length / 3; v < n; v++) {
    const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2]; let r, dy;
    if (face && card && face[v * 3] ** 2 + face[v * 3 + 1] ** 2 + face[v * 3 + 2] ** 2 > 0.25) { const cx = card[v * 3], cyy = card[v * 3 + 1], cz = card[v * 3 + 2], s = Math.hypot(x - cx, y - cyy, z - cz); r = Math.hypot(cx, cz) + s; dy = Math.abs(cyy - cy) + s; }
    else { r = Math.hypot(x, z); dy = Math.abs(y - cy); }
    if (r > reach) reach = r;
    for (let k = 0; k <= 8; k++) { const h = dy * cs[k] + r * sn[k]; if (h > H[k]) H[k] = h; }
  }
  return { reach: Math.min(R, reach * 1.03), H: H.map((h) => Math.min(R, h * 1.03)) };
}          // (a picture with no px of its own takes over where the tree is as tall on screen as the picture has pixels)
function farOf(far, quality) { if (far && typeof far === 'object') return { ...FAR.normal, ...far }; return FAR[far] || FAR[quality] || (quality === 'map' ? FAR.potato : FAR.normal); }
// (one picture for every stand of the same plant grown the same way: the Dino Lab makes a kind's stand again when it needs more room)
const _ids = new WeakMap(); let _idNext = 1;
function pictureKey(flora, recipe, opts) { if (!_ids.has(recipe)) _ids.set(recipe, _idNext++); return _ids.get(recipe) + '|' + JSON.stringify(opts) + '|' + flora.barkDepth; }
const _M = new THREE.Matrix4(), _V2 = new THREE.Vector2(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _ID = new THREE.Quaternion();
const toRGB = (c) => (Array.isArray(c) ? c : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);

export class Flora {
  constructor({ style = 'real', plants = null, scale = 1, coverage = true, anisotropy = 4, recipes = null, renderer = null, barkDepth = 2, damp = MOSS_START.damp, moss = MOSS_START.moss, lichen = MOSS_START.lichen, mossOn = MOSS_START.on, barkFine = true, landLight = false, art = null } = {}) {          // (art: { atlas, atlas2, bark }, its pictures made ahead somewhere else, art.js; one that is not the one asked for is made here)
    this.style = style; this.renderer = renderer; this.recipes = { ...RECIPE, ...(recipes || {}) };
    const ids = plants || Object.keys(this.recipes), names = new Set();
    for (const id of ids) for (const c of cellsOf(this.recipeOf(id))) names.add(c);
    if (!plants) this.layout = packCells(undefined, scale); else this.layout = packCells([...names], scale);
    const page = suits(art?.atlas, this.layout) ? art.atlas : atlasArt(style, this.layout), [paintMs, mipMs] = page.ms || [0, 0], t2 = performance.now();
    this.atlasCells = page.cells; this.atlasChain = page.chain;
    this.atlas = dataTexture(this.atlasChain, anisotropy, false);
    // (the second page, only when the pictures asked for do not fit on one: FLORA GROUND)
    this.atlas2 = null; this.atlasChain2 = null;
    if (this.layout.next) {
      const art2 = suits(art?.atlas2, this.layout.next) ? art.atlas2 : atlasArt(style, this.layout.next); this.atlasChain2 = art2.chain;
      this.atlas2 = dataTexture(this.atlasChain2, anisotropy, false); this.atlasCells = this.atlasCells.concat(art2.cells.map((c) => ({ ...c, page: 1 })));
    }
    this.pages = this.atlas2 ? 2 : 1;
    this.barkDepth = Math.max(0, Math.min(3, Math.round(barkDepth))); this._anis = anisotropy;
    this.barkChain = art?.bark || barkArt(style, { before: !this.barkDepth });
    this.bark = dataTexture(this.barkChain, anisotropy, true);
    this.times = { paint: paintMs, mips: mipMs, bark: performance.now() - t2 };
    this.uniforms = {
      uAtlas: { value: this.atlas }, uAtlas2: { value: this.atlas2 || this.atlas }, uBark: { value: this.bark }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(...WIND_START.dir, WIND_START.strength, WIND_START.gusts) },
      windTime: { value: 0 }, windAmp: { value: WIND_WAVES.amp }, windFreq: { value: WIND_WAVES.freq }, windSpeed: { value: WIND_WAVES.speed }, windShift: { value: new THREE.Vector2() },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.72, 0.53).normalize() }, uSunCol: { value: new THREE.Color(1.0, 0.95, 0.86).multiplyScalar(0.98) },
      uSkyCol: { value: new THREE.Color(0.36, 0.43, 0.55) }, uGroundCol: { value: new THREE.Color(0.2, 0.18, 0.13) }, uSoil: { value: new THREE.Color(0.1, 0.085, 0.055) },
      uTint: { value: new THREE.Color(1, 1, 1) }, uRise: { value: new THREE.Vector4(0, 0, 0, 1) }, uGlow: { value: 1 }, uRows: { value: this.barkDepth >= 2 ? 1 : 0 }, uBarkK: { value: new THREE.Vector4(0.4, 0.15, 0, 0) }, uBarkFull: { value: BARKS.map((b) => BARK_FULL[b] ?? 0.3).concat(new Array(BARK_SLOTS - BARKS.length).fill(0.3)) }, uTurn: { value: 0.9 }, uBakeBall: { value: new THREE.Vector4(1, 0, 8, 0) }, uBakeBox: { value: new THREE.Vector4(1, 0, 0, 0) }, uBakeH: { value: new Array(9).fill(1) }, uFlat: { value: 0 }, uLessons: { value: new THREE.Vector4(1, 1, 1, 1) }, uMore: { value: new THREE.Vector4(1, 1, 0.45, 0) },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    };
    // (DINO VIEW 3: the land's broad slopes under every copy, landlight.js; its lines compiled only when asked for)
    this.landDef = landLight ? { FLORA_LAND: 1 } : {}; if (landLight) { this.uniforms.uLandN = { value: null }; this.uniforms.uLandK = { value: new THREE.Vector4(...LAND_K) }; }
    this.coverage = coverage;
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, defines: { ...(coverage ? { FLORA_COVERAGE: 1 } : {}), ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), ...this.landDef, FLORA_BARK_DEPTH: this.barkDepth } });
    this.material.alphaToCoverage = !!coverage; this.material.extensions = { derivatives: true };
    // FLORA BARK 2: moss and lichen (lib/moss.js) and a kind's own finer bark strip, drawn by a material of the kind's own
    // (the library's shader with the kind's numbers); a kind with neither is drawn by the shared material, as before
    this.mossSet = { damp, moss, lichen, on: !!mossOn }; this.barkFine = !!barkFine; this._kindMats = new Map(); this._live = new Set();
    this._plantIds = plants; this.fine = null; this.uniforms.uBarkFine = { value: this.bark };
    this.fxUniforms = { uVis: { value: Array.from({ length: VIS_SLOTS }, () => new THREE.Vector4(1e6, 0, 1e6, -1)) }, uVisN: { value: 0 }, uNight: { value: 0 } }; this._fxMats = new Map(); this._visitors = null;          // (FLORA FANTASY 1: made only when a plant asks)
    this.shadowUniforms = { uDark: { value: 0.5 }, uTint: { value: new THREE.Color(0.03, 0.035, 0.05) } };
    this._shadows = new Set(); this._sunBaked = new THREE.Vector3();
    // the lighting lessons, each a switch (1 on, 0 off) a lab or a game can turn
    const L = this.uniforms.uLessons.value, M = this.uniforms.uMore.value, self = this;
    this.lessons = {
      get crownNormals() { return L.x; }, set crownNormals(v) { L.x = +v; }, get innerDark() { return L.y; }, set innerDark(v) { L.y = +v; },
      get lightThrough() { return L.z; }, set lightThrough(v) { L.z = +v; }, get tintPerCopy() { return L.w; }, set tintPerCopy(v) { L.w = +v; },
      get selfShade() { return M.x; }, set selfShade(v) { M.x = +v; }, get edgeFade() { return M.y; }, set edgeFade(v) { M.y = +v; }, get turnCards() { return self.uniforms.uTurn.value > 0 ? 1 : 0; }, set turnCards(v) { self.uniforms.uTurn.value = v ? 0.9 : 0; },
      get groundShadow() { return self.shadowUniforms.uDark.value > 0 ? 1 : 0; }, set groundShadow(v) { self.shadowUniforms.uDark.value = v ? 0.5 : 0; },
    };
  }
  recipeOf(id) { const r = typeof id === 'string' ? this.recipes[id] : id; if (!r) throw new Error('Flora: no plant called "' + id + '"'); return r; }
  // the plant as plain arrays (grow.js), with this atlas's picture corners
  grow(id, opts = {}) { return growPlant(this.onIts(id, opts), { ...opts, uv: this.layout.uv }); }
  // a vine on the support it is handed (`opts.support`, from support.js: a wall, a post, a tree, wires, a pergola, a hang), else as it is
  onIts(id, opts) { const r = this.recipeOf(id); return opts && opts.support && r.vine ? onSupport(r, opts.support) : r; }
  geometry(id, opts = {}) {
    const p = this.grow(id, opts), g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(p.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(p.normal, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(p.uv, 2));
    g.setAttribute('aCard', new THREE.BufferAttribute(p.card, 3)); g.setAttribute('aFace', new THREE.BufferAttribute(p.face, 3, true)); g.setAttribute('aColA', new THREE.BufferAttribute(p.colA, 4, true)); g.setAttribute('aColB', new THREE.BufferAttribute(p.colB, 4, true)); g.setAttribute('aColC', new THREE.BufferAttribute(p.colC, 4, true)); g.setAttribute('aWind', p.fx ? fxWind(p) : new THREE.BufferAttribute(p.wind, 4, true)); g.setAttribute('aBendA', new THREE.BufferAttribute(p.bendA, 4)); g.setAttribute('aBendB', new THREE.BufferAttribute(p.bendB, 4));
    g.setIndex(new THREE.BufferAttribute(p.index, 1));
    const r = Math.max(p.radius, p.height) * 1.1;
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, p.height / 2, 0), r); g.boundingBox = new THREE.Box3(new THREE.Vector3(-p.radius, p.floor, -p.radius), new THREE.Vector3(p.radius, p.height, p.radius));
    if (p.fx) { const r = this.recipeOf(id), skip = new Uint8Array(p.vertices); for (let i = 0; i < p.vertices; i++) skip[i] = p.fx[i] & (FX_HOVER_BITS | FX_DISC) ? 1 : 0; g.userData.fx = { recipe: r, windBytes: p.wind, noShadow: skip, codes: p.fx }; }          // (FLORA FANTASY 1: a plant that does more than a real one is drawn by the fantasy shader; its hovering parts cast their own moving shadows, not the baked one)
    g.userData.recipe = this.onIts(id, opts); g.userData.growth = opts.growth ?? 1;          // (FLORA BARK 2: which kind it is and how old, for its moss)
    g.userData.plant = { id: this.recipeOf(id).id, triangles: p.triangles, vertices: p.vertices, height: p.height, radius: p.radius, detail: p.detail, stats: p.stats, crown: p.crown, ...(p.mouths ? { mouths: p.mouths } : {}) };          // (FLORA FANTASY 2: a vessel's mouths, in the plant's own frame: mouthsOf() in fantasy.js puts them where a copy stands)
    return g;
  }
  plant(id, opts = {}) {
    const r0 = this.recipeOf(id), lk = typeof opts.look === 'string' ? (r0.looks || []).find((l) => l.name === opts.look) : opts.look;          // (FLORA ANSWERS: a lone plant in one of its looks, a mushroom's cap colour, its colours grown in)
    if (lk && lk.cap) id = { ...r0, leaf: { ...r0.leaf, a: lk.cap.a, b: lk.cap.b } };
    const g = this.geometry(id, opts), mesh = new THREE.Mesh(g, this.materialOf(g));
    mesh.userData.plant = g.userData.plant; mesh.frustumCulled = true;
    if (opts.shadow !== false && this.recipeOf(id).shadow !== false) { const s = this.shadowOf(g); if (s) mesh.add(s); }          // (and a lone one too: a duckweed patch's shadow card darkened it from above, FLORA JUNGLE FIX)
    return mesh;
  }
  // many copies of one plant in one draw call (and one more for their shadows): place each with .place()
  // `bloomShare` (or the recipe's own): of a flowering plant, only this share of the copies flower, the rest are the same
  // plant without its flowers (a yucca seldom has its stalk up): two draw calls, one handle, placed and freed as one
  field(id, count, opts = {}) {
    const r = this.onIts(id, opts), share = opts.bloomShare ?? r.bloomShare ?? 1;
    if (!r.flowers || share >= 1) return this._field(r, count, opts);
    const bloom = this._field(r, count, opts), bare = this._field(outOfBloom(r), count, opts), n = [0, 0], slot = new Int32Array(count).fill(-1), kind = new Uint8Array(count);
    bloom.add(bare); if (bloom.userData.shadow && bare.userData.shadow) bloom.userData.shadow.add(bare.userData.shadow);
    const placeA = bloom.place, placeB = bare.place, placedA = bloom.placed, inBloom = (i) => { const v = Math.sin((i + 0.5) * 91.7 + 3.1) * 43758.5453; return v - Math.floor(v) < share; };
    bloom.place = (i, ...a) => { if (slot[i] < 0) { kind[i] = inBloom(i) ? 0 : 1; slot[i] = n[kind[i]]++; } (kind[i] ? placeB : placeA)(slot[i], ...a); };
    bloom.placed = () => { bloom.count = n[0]; bare.count = n[1]; if (bloom.userData.shadow) bloom.userData.shadow.count = n[0]; if (bare.userData.shadow) bare.userData.shadow.count = n[1]; placedA(); bare.placed(); };
    bloom.userData.bloomShare = share; bloom.userData.inBloom = () => n[0];
    return bloom;
  }
  _field(id, count, opts = {}) {
    const g = this.geometry(id, { ...opts, vary: opts.vary ?? 0 }), mesh = new THREE.InstancedMesh(g, this.materialOf(g), count), vary = new Float32Array(count * 4);          // (the copies' shades come from their tints, not baked into the one shared plant: FLORA GROW)
    g.setAttribute('aVary', new THREE.InstancedBufferAttribute(vary, 4));
    mesh.userData.plant = g.userData.plant; mesh.frustumCulled = false;
    const sh = opts.shadow !== false && this.recipeOf(id).shadow !== false ? this.shadowOf(g, count) : null; if (sh) { sh.frustumCulled = false; mesh.userData.shadow = sh; }          // (a recipe's `shadow: false`: no soft shadow card under its copies, for a skin a few millimetres thick on the water, which the card darkened from above: FLORA JUNGLE)
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), P = new THREE.Vector3(), S = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), ID = new THREE.Quaternion();
    // turn: radians round the stem; size: 1 = the plant as grown; tint: a number 0..1 that picks this copy's own shade;
    // look (FLORA MAKER): this copy's own { leaf, flower (colours), dust (0 lush .. 1 dusty), leafAmount, flowerAmount }
    // (else the recipe's `looks`, picked by the tint), all still one draw call
    const rec = this.recipeOf(id);
    mesh.place = (i, x, y, z, turn = 0, size = 1, tint = Math.random(), look) => {
      mesh.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromAxisAngle(Y, turn), S.set(size, size, size)));
      const h = (n) => { const v = Math.sin((tint + n) * 127.1) * 43758.5453; return v - Math.floor(v); };
      const cv = rec.copyVary ?? 1; packLook(vary, i * 4, (h(1) - 0.5) * 0.56 * cv, (h(2) - 0.5) * 0.44 * cv, (h(3) - 0.5) * 0.6 * cv, lookFor(rec, tint, look)); vary[i * 4 + 3] = 0;          // (a recipe's `copyVary`: how far its copies differ in shade, 1 as every plant; a skin of duckweed laid as many copies, 0.1, so it is one even green: FLORA JUNGLE FIX)          // (warmer or cooler about its own colour, not every copy warmer: FLORA GROW)
      if (sh) sh.setMatrixAt(i, M.compose(P.set(x, y, z), ID, S.set(size, 1, size)));
    };
    mesh.placed = () => { mesh.instanceMatrix.needsUpdate = true; g.attributes.aVary.needsUpdate = true; if (sh) sh.instanceMatrix.needsUpdate = true; };
    return mesh;
  }
  // A soft shadow on the ground in the plant's own shape: its triangles dropped along the sun's rays onto a small picture
  // and blurred. No shadow map. Made again when the sun moves (setSun).
  shadowOf(geometry, count = 0) {
    const tex = new THREE.DataTexture(new Uint8Array(SH * SH * 4), SH, SH, THREE.RGBAFormat); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const plane = new THREE.PlaneGeometry(1, 1); plane.rotateX(-Math.PI / 2);
    const fxr = geometry.userData.fx ? geometry.userData.fx.recipe : null, shy = !!(fxr && fxr.fx.visit && fxr.fx.visit.how === 'shy');          // (FLORA ANSWERS: a shy plant's shadow winds down with it)
    const tex2 = shy ? new THREE.DataTexture(new Uint8Array(SH * SH * 4), SH, SH, THREE.RGBAFormat) : null; if (tex2) { tex2.minFilter = tex2.magFilter = THREE.LinearFilter; tex2.wrapS = tex2.wrapT = THREE.ClampToEdgeWrapping; }
    const shyU = shy ? (() => { const N = fxNumbers(fxr); return { uMap2: { value: tex2 }, uShutD: { value: new THREE.Vector2(1, 0) }, uShutK: { value: new THREE.Vector2(1, 1) }, uFxB: { value: new THREE.Vector4(...N.B) }, uFxE: { value: new THREE.Vector4(...N.E) }, uTime: this.uniforms.uTime, ...this.fxUniforms }; })() : {};
    const mat = new THREE.ShaderMaterial({ uniforms: { uMap: { value: tex }, ...this.shadowUniforms, ...shyU, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) }, vertexShader: shy ? SHY_SHADOW.vertex : SHADOW_VERT, fragmentShader: shy ? SHY_SHADOW.fragment : SHADOW_FRAG, transparent: true, depthWrite: false, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mat.uniforms.uDark = this.shadowUniforms.uDark; mat.uniforms.uTint = this.shadowUniforms.uTint;
    const mesh = count ? new THREE.InstancedMesh(plane, mat, count) : new THREE.Mesh(plane, mat);
    mesh.renderOrder = -1; mesh.userData.flora = { geometry, tex, plane, isShadow: true, ...(shy ? { shy: true, tex2 } : {}) };
    this._shadows.add(mesh); this._bakeShadow(mesh);
    mesh.addEventListener('removed', () => {});
    return mesh;
  }
  // (shut: FLORA ANSWERS, a shy plant's second picture, of it wound down: { pos (its corners so), tex, bounds (the card's
  // own), inv (a point on the ground as it is shut, back to where it lies on the open card) })
  _bakeShadow(mesh, shut) {
    const { geometry, plane } = mesh.userData.flora, tex = shut ? shut.tex : mesh.userData.flora.tex, L = this.uniforms.uSunDir.value, ly = Math.max(0.2, L.y), sx = -L.x / ly, sz = -L.z / ly;
    const fxg = geometry.userData.fx, skip = fxg ? fxg.noShadow : null, pos = shut ? shut.pos : geometry.attributes.position.array, idx = geometry.index.array, kind = fxg ? fxg.windBytes : geometry.attributes.aWind.array, uvs = geometry.attributes.uv.array, A = new Float32Array(SH * SH);
    const lv = this.atlasChain[Math.min(1, this.atlasChain.length - 1)], la = lv.data, lw = lv.width, lh = lv.height;      // (a small copy of the atlas: is this spot of the card leaf or sky?)
    const lv2 = this.atlasChain2 && this.atlasChain2[Math.min(1, this.atlasChain2.length - 1)];          // (and of its second page)
    let x0 = 1e9, z0 = 1e9, x1 = -1e9, z1 = -1e9;
    if (shut) [x0, z0, x1, z1] = shut.bounds; else {
    for (let i = 0; i < pos.length; i += 3) { if (skip && skip[i / 3]) continue; const y = Math.max(0, pos[i + 1]), x = pos[i] + sx * y, z = pos[i + 2] + sz * y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const pad = Math.max(x1 - x0, z1 - z0) * 0.1 + 0.05; x0 -= pad; z0 -= pad; x1 += pad; z1 += pad; }
    const w = x1 - x0, h = z1 - z0, px = Math.max(w, h) / SH, cell = px * px;
    for (let t = 0; t < idx.length; t += 3) {
      const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3, P = [];
      if (skip && (skip[idx[t]] || skip[idx[t + 1]] || skip[idx[t + 2]])) continue;          // (a hovering part's shadow is its own, and moves with it: FLORA FANTASY 1)
      for (const o of [a, b, c]) { const y = Math.max(0, pos[o + 1]); if (shut) { const g = shut.inv(pos[o] + sx * y, pos[o + 2] + sz * y); P.push((g[0] - x0) / w * SH, (g[1] - z0) / h * SH); } else P.push((pos[o] + sx * y - x0) / w * SH, (pos[o + 2] + sz * y - z0) / h * SH); }
      const area = Math.abs((P[2] - P[0]) * (P[5] - P[1]) - (P[4] - P[0]) * (P[3] - P[1])) * 0.5, wood = kind[idx[t] * 4 + 3] > 200;
      const ia = idx[t] * 2, ib = idx[t + 1] * 2, ic = idx[t + 2] * 2;
      const edge = Math.max(Math.hypot(P[2] - P[0], P[3] - P[1]), Math.hypot(P[4] - P[0], P[5] - P[1]), Math.hypot(P[4] - P[2], P[5] - P[3])), n = Math.min(56, Math.max(1, Math.ceil(edge / 0.85)));          // (a sample to every pixel of the shadow picture, so a tuft's shadow is blade-shaped streaks, not blobs)
      const each = Math.max(area, wood ? edge * 0.35 : 0) / (n * (n + 1) / 2);
      for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
        const u = (i + 1 / 3) / n, v = (j + 1 / 3) / n, x = P[0] + (P[2] - P[0]) * u + (P[4] - P[0]) * v - 0.5, y = P[1] + (P[3] - P[1]) * u + (P[5] - P[1]) * v - 0.5, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
        if (xi < 0 || yi < 0 || xi >= SH - 1 || yi >= SH - 1) continue;
        let k = 1;
        if (!wood) { const tu = uvs[ia] + (uvs[ib] - uvs[ia]) * u + (uvs[ic] - uvs[ia]) * v, tv = uvs[ia + 1] + (uvs[ib + 1] - uvs[ia + 1]) * u + (uvs[ic + 1] - uvs[ia + 1]) * v; k = lv2 && tu >= 1 ? lv2.data[(Math.min(lv2.height - 1, Math.max(0, Math.floor(tv * lv2.height))) * lv2.width + Math.min(lv2.width - 1, Math.max(0, Math.floor((tu - 1) * lv2.width)))) * 4 + 3] / 255 * 0.8 : la[(Math.min(lh - 1, Math.max(0, Math.floor(tv * lh))) * lw + Math.min(lw - 1, Math.max(0, Math.floor(tu * lw)))) * 4 + 3] / 255 * 0.8; if (k < 0.05) continue; }
        k *= each;
        A[yi * SH + xi] += k * (1 - fx) * (1 - fy); A[yi * SH + xi + 1] += k * fx * (1 - fy); A[(yi + 1) * SH + xi] += k * (1 - fx) * fy; A[(yi + 1) * SH + xi + 1] += k * fx * fy;
      }
    }
    const B = new Float32Array(SH * SH);
    for (let pass = 0; pass < 2; pass++) {
      for (let y = 0; y < SH; y++) for (let x = 0; x < SH; x++) B[y * SH + x] = (A[y * SH + Math.max(0, x - 1)] + A[y * SH + x] * 2 + A[y * SH + Math.min(SH - 1, x + 1)]) / 4;
      for (let y = 0; y < SH; y++) for (let x = 0; x < SH; x++) A[y * SH + x] = (B[Math.max(0, y - 1) * SH + x] + B[y * SH + x] * 2 + B[Math.min(SH - 1, y + 1) * SH + x]) / 4;
    }
    const d = tex.image.data;
    for (let i = 0; i < SH * SH; i++) { const v = Math.round(255 * (1 - Math.exp(-A[i] * 1.6))); d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    tex.needsUpdate = true;
    if (shut) return;
    const p = plane.attributes.position, uv = plane.attributes.uv, C = [[x0, z0, 0, 0], [x1, z0, 1, 0], [x0, z1, 0, 1], [x1, z1, 1, 1]];
    // (lifted a little off the ground so it never fights it; a plant under a hand high, a mushroom's, is lifted less, as
    // a stalk's foot seen through the lifted shadow showed as a dark band round it: FLORA GROUND)
    let top = 0; for (let i = 1; i < pos.length; i += 3) if (pos[i] > top) top = pos[i];
    const lift = Math.min(0.012, Math.max(0.002, top * 0.02));
    for (let i = 0; i < 4; i++) { p.setXYZ(i, C[i][0], lift, C[i][1]); uv.setXY(i, C[i][2], C[i][3]); }
    p.needsUpdate = true; uv.needsUpdate = true; plane.computeBoundingSphere(); plane.computeBoundingBox();
    void cell;
    if (mesh.userData.flora.shy) this._bakeShut(mesh, [x0, z0, x1, z1], sx, sz);
  }
  // A SHY PLANT'S SHADOW (FLORA ANSWERS: "the shadow needs to also shrink back when the plant shrinks"): its second
  // picture, of the plant wound down (shutPose, as the shader winds it), laid on the same card; the card then shrinks
  // toward the plant's foot as the plant does, along the sun's way by as much as the plant's shadow gets shorter and
  // across it by as much as it gets narrower, and the two pictures cross over as it ends, all in the shadow's own shader
  // from the same visitors the plant answers (lib/fantasy.js SHY_SHADOW)
  _bakeShut(mesh, bounds, sx, sz) {
    const F = mesh.userData.flora, g = F.geometry, fxg = g.userData.fx, pos = g.attributes.position.array, ps = shutPose(pos, fxg.codes, fxg.recipe);
    const dl = Math.hypot(sx, sz), d = dl > 1e-4 ? [sx / dl, sz / dl] : [1, 0], nn = [-d[1], d[0]];
    const reach = (P) => { let a = 0, c = 0; for (let i = 0; i < P.length; i += 3) { if (fxg.noShadow[i / 3]) continue; const y = Math.max(0, P[i + 1]), x = P[i] + sx * y, z = P[i + 2] + sz * y; a = Math.max(a, x * d[0] + z * d[1]); c = Math.max(c, Math.abs(x * nn[0] + z * nn[1])); } return [a, c]; };
    const o = reach(pos), w = reach(ps), ka = Math.min(1, Math.max(0.08, w[0] / Math.max(o[0], 1e-3))), kc = Math.min(1, Math.max(0.08, w[1] / Math.max(o[1], 1e-3)));
    const inv = (x, z) => { const a = (x * d[0] + z * d[1]) / ka, c = (x * nn[0] + z * nn[1]) / kc; return [d[0] * a + nn[0] * c, d[1] * a + nn[1] * c]; };
    this._bakeShadow(mesh, { pos: ps, tex: F.tex2, bounds, inv });
    const U = mesh.material.uniforms; U.uShutD.value.set(d[0], d[1]); U.uShutK.value.set(ka, kc);
  }
  // free a plant made by plant() or field()
  dispose(mesh) {
    const kids = [...mesh.children, mesh.userData.shadow, ...(mesh.userData.shadow ? mesh.userData.shadow.children : [])].filter(Boolean);
    for (const k of kids) if (k.userData.flora && k.userData.flora.isShadow) { this._shadows.delete(k); k.userData.flora.tex.dispose(); if (k.userData.flora.tex2) k.userData.flora.tex2.dispose(); k.geometry.dispose(); k.material.dispose(); }
    else if (k.isInstancedMesh && k.userData.plant) { this.dispose(k); k.dispose(); }          // (the copies out of flower, of a field with a bloom share)
    mesh.geometry.dispose();
  }
  // many copies of one plant drawn by distance: whole, simple, a stand-in card, then the ground's colour (see Stand)
  stand(id, count, opts = {}) { return new Stand(this, id, count, opts); }
  // THE RISE for a field (or one plant): each copy grown up from its root by its own distance from the eye (RISE_GLSL):
  // { from, to, by: 'm' | 'h' }, null for none. Call again to move it (a field laid out further, a quality changed).
  rise(mesh, rise) {
    const U = this.uniforms, H = (mesh.userData.plant || mesh.geometry.userData.plant || {}).height || 1;
    mesh.userData.rise = riseVec(rise, H, mesh.userData.rise || [0, 0, 0, 1]);
    if (!mesh.userData.riseHook) {
      mesh.userData.riseHook = true; const b = mesh.onBeforeRender, a = mesh.onAfterRender;
      mesh.onBeforeRender = function (r, sc, cam, g, mat, grp) { b.call(this, r, sc, cam, g, mat, grp); U.uRise.value.fromArray(mesh.userData.rise); mat.uniformsNeedUpdate = true; };
      mesh.onAfterRender = function (r, sc, cam, g, mat, grp) { a.call(this, r, sc, cam, g, mat, grp); U.uRise.value.set(0, 0, 0, 1); mat.uniformsNeedUpdate = true; };
    }
    for (const k of mesh.children) if (k.isInstancedMesh && k.userData.plant) this.rise(k, rise);          // (a field's copies out of flower ride along as its child)
    return mesh;
  }
  // the stand-in's two pictures for a plant's geometry: its colour unlit and its normals, from 8 x 8 directions
  _imposter(g) {
    const r = this.renderer; if (!r) throw new Error('Flora: give the renderer (new Flora({ renderer })) before asking for a stand: the stand-ins are drawn with it');
    if (!this._bake) this._bake = [1, 2].map((mode) => { const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: { FLORA_COVERAGE: 1, FLORA_BAKE: mode, ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } }); m.alphaToCoverage = true; m.extensions = { derivatives: true }; return m; });
    const P = g.userData.plant, G = 8, C = 96, size = G * C, R = Math.hypot(P.radius, P.height / 2) * 1.03, cy = P.height / 2;
    const mk = () => new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    const kind = g.userData.fx ? null : this.materialOf(g), bake = g.userData.fx ? [1, 2].map((mode) => this._fxMaterial(g.userData.fx.recipe, mode)) : kind.userData.kind ? [1, 2].map((mode) => this._kindBake(kind, mode, 'card')) : this._bake;
    const col = mk(), nor = mk(), scene = new THREE.Scene(), mesh = new THREE.Mesh(g, bake[0]), cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.01, R * 4);
    mesh.frustumCulled = false; scene.add(mesh);
    const oldT = r.getRenderTarget(), oldC = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha(), wind = this.uniforms.uWind.value.z;
    this.uniforms.uWind.value.z = 0;
    for (const [rt, mat] of [[col, bake[0]], [nor, bake[1]]]) {
      mesh.material = mat; rt.scissorTest = false; rt.viewport.set(0, 0, size, size); r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear();
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
        const a = (i + 0.5) / G * 2 - 1, b = (j + 0.5) / G * 2 - 1, x = (a - b) * 0.5, z = (a + b) * 0.5, y = 1 - Math.abs(x) - Math.abs(z), l = Math.hypot(x, y, z);
        cam.position.set(x / l * R * 2, cy + y / l * R * 2, z / l * R * 2); cam.up.set(0, 1, 0); cam.lookAt(0, cy, 0); cam.updateMatrixWorld();
        rt.viewport.set(i * C, j * C, C, C); rt.scissor.set(i * C, j * C, C, C); rt.scissorTest = true; r.setRenderTarget(rt); r.render(scene, cam);
      }
      rt.scissorTest = false; rt.viewport.set(0, 0, size, size);
    }
    r.setRenderTarget(oldT); r.setClearColor(oldC, oldA); this.uniforms.uWind.value.z = wind;
    const U = this.uniforms, material = new THREE.ShaderMaterial({ vertexShader: IMP_VERT, fragmentShader: IMP_FRAG, fog: true, side: THREE.DoubleSide,
      uniforms: { uCol: { value: col.texture }, uNor: { value: nor.texture }, uImp: { value: new THREE.Vector4(R, cy, G, 0) }, uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGroundCol: U.uGroundCol, uTint: U.uTint, uLessons: U.uLessons, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) } });
    return { material, colour: col, normal: nor, bytes: Math.round(size * size * 4 * 2 * 4 / 3), dispose() { col.dispose(); nor.dispose(); material.dispose(); } };
  }
  // (the material one of a plant's far pictures is drawn with: mode 3 its colours, 4 and 5 how it lies, 6 its glow)
  _farBake(g, far, mode) {
    if (g.userData.fx) return this._fxMaterial(g.userData.fx.recipe, mode);
    const kind = this.materialOf(g); if (kind.userData.kind) return this._kindBake(kind, mode, far.dither !== false);          // (FLORA BARK 2: a kind with moss or a fine strip of its own: its own bake, sharing its numbers)
    if (!this._bakes) this._bakes = new Map();
    const bk = mode + (far.dither === false ? '' : 'd'); if (!this._bakes.has(bk)) { const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: { FLORA_BAKE: mode, FLORA_BAKE_ALL: 1, ...(far.dither === false ? {} : { FLORA_BAKE_DITHER: 1 }), ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } }); m.extensions = { derivatives: true }; this._bakes.set(bk, m); }
    return this._bakes.get(bk);
  }
  // (THE PROGRAMS OF A PLANT'S FAR PICTURE ASKED FOR AHEAD: a promise, done when they are there. Drawn with straight away, each held the page up till it was made)
  bakesSoon(g, how, quality = 'normal') {
    const r = this.renderer, far = farOf(how, quality), asked = (this._bakesAsked ||= new Set()), waits = []; if (!r?.compileAsync) return Promise.resolve();
    const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), rt = (this._bakeDot ||= new THREE.WebGLRenderTarget(1, 1)), was = r.getRenderTarget(), box = (this._bakeBox ||= new THREE.BufferGeometry()); r.setRenderTarget(rt);
    for (const mode of [3, 4, 5]) { const m = this._farBake(g, far, mode); if (asked.has(m)) continue; asked.add(m); waits.push(r.compileAsync(new THREE.InstancedMesh(box, m, 1), cam, scene)); }
    r.setRenderTarget(was); return Promise.all(waits);
  }
  // THE TREE'S OWN PICTURE (FLORA FAR) for a plant's geometry: see PIC_VERT. far: { views, cell, data } (FAR); `key`: the
  // same plant grown the same way shares one picture (freed when its last stand is)
  _picture(g, far, recipe, key) {
    const r = this.renderer; if (!r) throw new Error('Flora: give the renderer (new Flora({ renderer })) before asking for a stand: the pictures are drawn with it');
    const k = key ? key + '|' + far.views + '|' + far.cell + '|' + far.data + (far.dither === false ? '|hard' : '') : null;
    if (!this._pics) this._pics = new Map();
    if (k && this._pics.has(k)) { const p = this._pics.get(k); p.refs++; return p; }
    const t0 = performance.now(), P = g.userData.plant, G = far.views, C = far.cell, Cd = Math.max(8, Math.round(C * (far.data ?? 0.5))), R = Math.hypot(P.radius, P.height / 2) * 1.03, cy = P.height / 2;
    const glows = !!g.userData.fx || (() => { const w = g.attributes.aWind.array; if (!(w instanceof Uint8Array)) return false; for (let i = 0; i < w.length; i += 4) if (w[i] & 31) return true; return false; })();
    const mk = (n) => new THREE.WebGLRenderTarget(G * n, G * n, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    const bakeOf = (mode) => this._farBake(g, far, mode);
    // (each picture drawn SS times bigger with the leaves cut out hard, then shrunk SS x SS pixels into one: every pixel the
    // share of it the tree covers, as a far tree's own pixels are on a smoothed screen)
    const SS = Math.max(1, Math.min(far.ss ?? 2, Math.floor((r.capabilities.maxTextureSize || 4096) / (G * C))));
    const passes = [[mk(C), 3, C], [mk(Cd), 4, Cd], [mk(Cd), 5, Cd]]; if (glows) passes.push([mk(C), 6, C]);          // (a glow at full size: its light lies along thin veins)
    // (every view in one draw: a copy of the plant a view, each drawn by the shader into its own square)
    const box = pictureBox(g, R, cy);
    // (FLORA BARK 2: the drawing kept, so the picture can be drawn again when the moss or the bark changes: redraw())
    const draw = () => {
      const gB = new THREE.BufferGeometry(), V = new Float32Array(G * G * 4);
      for (const n in g.attributes) gB.setAttribute(n, g.attributes[n]); gB.setIndex(g.index);
      for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const a = (i + 0.5) / G * 2 - 1, b = (j + 0.5) / G * 2 - 1, x = (a - b) * 0.5, z = (a + b) * 0.5, y = 1 - Math.abs(x) - Math.abs(z), l = Math.hypot(x, y, z), k = j * G + i; V.set([x / l, y / l, z / l, k], k * 4); }
      gB.setAttribute('aVary', new THREE.InstancedBufferAttribute(V, 4));
      const scene = new THREE.Scene(), mesh = new THREE.InstancedMesh(gB, bakeOf(3), G * G), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      mesh.frustumCulled = false; for (let k = 0; k < G * G; k++) mesh.setMatrixAt(k, _M.identity()); scene.add(mesh); this.uniforms.uBakeBall.value.set(R, cy, G, 0); this.uniforms.uBakeBox.value.set(box.reach, 0, 0, 0); this.uniforms.uBakeH.value = box.H;          // (gB shares the plant's own buffers: it is never disposed, or the plant's would go with it)
      if (!this._shrink) this._shrink = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { uSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uSS: { value: 2 } }, depthTest: false, depthWrite: false,
        vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
        fragmentShader: 'uniform sampler2D uSrc; uniform vec2 uTexel; uniform float uSS; varying vec2 vUv; void main() { vec4 s = vec4(0.0); for (int j = 0; j < 4; j++) for (int i = 0; i < 4; i++) if (float(i) < uSS && float(j) < uSS) s += texture2D(uSrc, vUv + (vec2(float(i), float(j)) - (uSS - 1.0) * 0.5) * uTexel); gl_FragColor = s / (uSS * uSS); }' }));
      const shrinkScene = new THREE.Scene(), shrinkCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); shrinkScene.add(this._shrink); this._shrink.frustumCulled = false;
      const U = this.uniforms, oldT = r.getRenderTarget(), oldC = r.getClearColor(new THREE.Color()), oldA = r.getClearAlpha(), wind = U.uWind.value.z, oldAuto = r.autoClear;
      const lights = [U.uSunCol, U.uSkyCol, U.uGroundCol, U.uSoil].map((u) => u.value.clone()), glow = U.uGlow.value;
      U.uWind.value.z = 0; r.autoClear = false;
      for (const [rt, mode, n] of passes) {
        if (mode === 6) { for (const u of [U.uSunCol, U.uSkyCol, U.uGroundCol, U.uSoil]) u.value.setRGB(0, 0, 0); U.uGlow.value = 1; }
        const big = SS > 1 ? new THREE.WebGLRenderTarget(G * n * SS, G * n * SS, { generateMipmaps: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true }) : rt, m = n * SS;
        mesh.material = bakeOf(mode); big.scissorTest = false; big.viewport.set(0, 0, G * m, G * m); r.setRenderTarget(big); r.setClearColor(0x000000, 0); r.clear(); r.render(scene, cam);
        if (big !== rt) {
          const sm = this._shrink.material; sm.uniforms.uSrc.value = big.texture; sm.uniforms.uTexel.value.set(1 / (G * m), 1 / (G * m)); sm.uniforms.uSS.value = SS;
          r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(shrinkScene, shrinkCam); big.dispose();
        }
      }
      shrinkScene.remove(this._shrink); mesh.dispose();
      lights.forEach((c, i) => [U.uSunCol, U.uSkyCol, U.uGroundCol, U.uSoil][i].value.copy(c)); U.uGlow.value = glow;
      r.setRenderTarget(oldT); r.setClearColor(oldC, oldA); r.autoClear = oldAuto; U.uWind.value.z = wind;
    };
    draw();
    // the tree's lean at nine heights: the mean of its corners' lean (aBendA.w) near each
    const pos = g.attributes.position.array, bend = g.attributes.aBendA.array, S = new Float64Array(9), W = new Float64Array(9);
    for (let v = 0; v < pos.length / 3; v++) { const h = Math.max(0, Math.min(1, pos[v * 3 + 1] / P.height)) * 8, i = Math.min(7, Math.floor(h)), f = h - i; S[i] += bend[v * 4 + 3] * (1 - f); W[i] += 1 - f; S[i + 1] += bend[v * 4 + 3] * f; W[i + 1] += f; }
    const B = []; for (let i = 0; i < 9; i++) B.push(W[i] > 0.5 ? S[i] / W[i] : NaN); B[0] = 0;
    for (let i = 1; i < 9; i++) if (Number.isNaN(B[i])) { let j = i + 1; while (j < 9 && Number.isNaN(B[j])) j++; B[i] = j < 9 ? B[i - 1] + (B[j] - B[i - 1]) / (j - i + 1) : B[i - 1]; }
    const lin = (hex) => { const c = new THREE.Color().setRGB(...toRGB(hex).map((v) => v / 255), THREE.SRGBColorSpace); return new THREE.Vector3(c.r, c.g, c.b); }, leaf = recipe && recipe.leaf ? recipe.leaf : { a: '#556b2f', b: '#8fa060' };
    // (FLORA ANSWERS: a bark that asks for a tint of each tree's own, the ponderosa's: the picture is baked at the middle
    // of its two pale colours, and each copy's wood moved toward its own end of them by their ratio to that middle)
    const barkTint = () => { const w = recipe && recipe.wood, pb = w && w.patch && w.patch.b; if (!pb || !w.b) return { uBarkLo: { value: new THREE.Vector3(1, 1, 1) }, uBarkHi: { value: new THREE.Vector3(1, 1, 1) }, uBarkOn: { value: 0 } };
      const lo = lin(w.b), hi = lin(pb), mid = lo.clone().add(hi).multiplyScalar(0.5); return { uBarkLo: { value: lo.divide(mid) }, uBarkHi: { value: hi.divide(mid) }, uBarkOn: { value: 1 } }; };
    // (and a plant whose cap takes a copy's look, a mushroom's: the cap colour the picture is baked with)
    const capTint = () => { const cr = recipe && recipe.looks && (recipe.foliage || []).find((f) => f.part === 'cap'), ca = cr && ((cr.leaf && cr.leaf.a) || (recipe.leaf && recipe.leaf.a));
      return ca ? { uCapA: { value: (() => { const c = toRGB(ca).map((v) => Math.pow(v / 255, 2.2)); return new THREE.Vector3(...c); })() }, uCapOn: { value: 1 } } : { uCapA: { value: new THREE.Vector3(1, 1, 1) }, uCapOn: { value: 0 } }; };
    const U = this.uniforms, T = passes.map((p) => p[0].texture), material = new THREE.ShaderMaterial({ vertexShader: PIC_VERT, fragmentShader: PIC_FRAG, fog: true, side: THREE.DoubleSide,
      defines: { ...(this.coverage ? { FLORA_COVERAGE: 1 } : {}), ...(glows ? { PIC_GLOW: 1 } : {}), ...this.landDef },
      uniforms: { uCol: { value: T[0] }, uNor: { value: T[1] }, uExt: { value: T[2] }, ...(glows ? { uGlowT: { value: T[3] }, uGlow: U.uGlow } : {}), uImp: { value: new THREE.Vector4(R, cy, G, P.height) }, uBend: { value: B }, uBox: { value: new THREE.Vector4(box.reach, 0, 0, 0) }, uH: { value: box.H }, uBias: { value: far.bias ?? 0 }, uBlend: { value: far.blend ?? 1 }, uEdge: { value: far.edge ?? 1 },
        uLeafA: { value: lin(leaf.a) }, uLeafB: { value: lin(leaf.b) }, ...barkTint(), ...capTint(), uSunDir: U.uSunDir, uSunCol: U.uSunCol, uSkyCol: U.uSkyCol, uGroundCol: U.uGroundCol, uTint: U.uTint, uRise: U.uRise, uLessons: U.uLessons, uMore: U.uMore, ...(this.landDef && this.landDef.FLORA_LAND ? { uLandN: U.uLandN, uLandK: U.uLandK } : {}),
        uTime: U.uTime, uWind: U.uWind, windTime: U.windTime, windAmp: U.windAmp, windFreq: U.windFreq, windSpeed: U.windSpeed, windShift: U.windShift, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) } });
    material.alphaToCoverage = !!this.coverage;
    const bytes = Math.round(passes.reduce((s, p) => s + (G * p[2]) ** 2 * 4, 0) * 4 / 3), self = this;
    const pic = { material, R, box, bend: B, glows, views: G, cell: C, bytes, ms: performance.now() - t0, refs: 1, targets: passes.map((p) => p[0]), redraw: draw,
      dispose() { if (--pic.refs > 0) return; if (k) self._pics.delete(k); self._live.delete(pic); for (const p of passes) p[0].dispose(); material.dispose(); } };
    this._live.add(pic);
    if (k) this._pics.set(k, pic);
    return pic;
  }
  // ---- FLORA BARK 2: moss and lichen, and a kind's own finer strip ----
  // MOSS AND LICHEN (lib/moss.js): damp 0 dry (none) .. 1 as each kind usually is .. 3 a rainforest; moss, lichen: the
  // overall amounts (1 as set, 0 none, 2 twice); on: the switch. Far pictures already made are drawn again.
  setMoss({ damp, moss, lichen, on } = {}) {
    const M = this.mossSet, was = JSON.stringify(M);
    if (damp != null) M.damp = Math.max(0, +damp); if (moss != null) M.moss = Math.max(0, +moss); if (lichen != null) M.lichen = Math.max(0, +lichen); if (on != null) M.on = !!on;
    if (JSON.stringify(M) === was) return;
    this._kindAll(); this._redraw();
  }
  // a kind's own finer strip in place of the shared one (the oak's, BARK_FINE in cells.js): on from Normal up, never at
  // the cheapest bark level (a phone pays nothing for it); off: every trunk on the shared sheet, as before
  setBarkFine(on) { on = !!on; if (on === this.barkFine) return; this.barkFine = on; const was = this._fineOn(); this._kindAll(); if (was !== this._fineOn()) this._redraw(); }
  _fineOn() { return this.barkFine && this.barkDepth >= 2 && !!(this.renderer ? this.renderer.capabilities.isWebGL2 : true); }
  // the finer strips' own sheet, painted the first time a kind that has one is drawn with it on. (FLORA BARK 3: the sheet
  // holds only the strips painted, side by side in the order they were first asked for (F.cols), so a page that shows
  // only oaks sends the graphics card one strip, not all four; each kind's place and the count kept in its uFineK)
  _fineSheet(slot) {
    const SW = BARK_FINE.strip, H = BARK_FINE.h;
    const F = this.fine || (this.fine = { tex: null, chain: null, rgba: new Uint8Array(0), cols: [], slots: 1, width: 0, height: H, painted: new Set(), ms: 0 });
    if (slot == null || F.painted.has(slot)) return F;
    const t0 = performance.now(), one = paintBarkFine(this.style, { names: [BARK_FINE.slots[slot]] }), n = F.cols.length + 1, W = SW * n, rgba = new Uint8Array(W * H * 4);
    for (let y = 0; y < H; y++) { if (n > 1) rgba.set(F.rgba.subarray(y * F.width * 4, (y + 1) * F.width * 4), y * W * 4); rgba.set(one.rgba.subarray(y * SW * 4, (y + 1) * SW * 4), (y * W + F.width) * 4); }
    F.rgba = rgba; F.width = W; F.cols.push(slot); F.slots = n; F.painted.add(slot);
    F.chain = mipChain(F.rgba, F.width, F.height, [], { keep: false, plain: true });
    if (F.tex) F.tex.dispose();
    F.tex = dataTexture(F.chain, this._anis, true); this.uniforms.uBarkFine.value = F.tex;
    for (const m of this._kindMats.values()) { const k = m.userData.kind, K = k.K.uFineK.value; if (K.x >= 0) K.set(F.cols.indexOf(k.fine), K.y, n, K.w); }          // (the kinds already drawn: the count across the sheet changed)
    F.ms += performance.now() - t0; this.times.fine = F.ms; return F;
  }
  _kindMaterial(recipe, growth = 1) {
    if (!recipe) return this.material;
    const [m, l] = kindMoss(recipe), fine = BARK_FINE.of[recipe.id] ?? -1;
    if (!m && !l && fine < 0) return this.material;
    const key = (recipe.id || '') + '|' + (recipe.moss ? JSON.stringify(recipe.moss) : '') + '|' + Math.round(Math.max(0, Math.min(1, growth)) * 20);
    let mat = this._kindMats.get(key); if (mat) return mat;
    const K = { uMossK: { value: new THREE.Vector4() }, uFineK: { value: new THREE.Vector4(-1, -1, 1, 0) } };
    mat = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, ...K }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, defines: { ...this.material.defines } });
    mat.alphaToCoverage = this.material.alphaToCoverage; mat.extensions = { derivatives: true };
    const wood = recipe.wood || {}; mat.userData.kind = { recipe, growth, fine, strip: fine >= 0 ? barkIndex(wood.bark || 'oak') : -1, K, bakes: new Map() };
    this._kindMats.set(key, mat); this._kindSync(mat); return mat;
  }
  // the bake materials of a kind (its far picture, 'card' the old stand-in card), sharing its numbers
  _kindBake(kind, mode, how) {
    const k = kind.userData.kind, key = mode + '|' + how; let m = k.bakes.get(key); if (m) return m;
    const defs = how === 'card' ? { FLORA_COVERAGE: 1, FLORA_BAKE: mode } : { FLORA_BAKE: mode, FLORA_BAKE_ALL: 1, ...(how ? { FLORA_BAKE_DITHER: 1 } : {}) };
    m = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, ...k.K }, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: { ...defs, ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } });
    if (how === 'card') m.alphaToCoverage = true; m.extensions = { derivatives: true }; m.userData.bake = true;
    k.bakes.set(key, m); this._kindSync(kind); return m;
  }
  // a kind's numbers and switches from the settings now: its moss and lichen, its fine strip; a kind whose moss and lichen
  // come to nothing loses the moss lines altogether (so it draws exactly as before, by the same program as the shared material)
  _kindSync(mat) {
    const k = mat.userData.kind, [A, L, reach] = mossAmounts(k.recipe, this.mossSet, k.growth), fineOn = k.fine >= 0 && this._fineOn();
    if (fineOn) this._fineSheet(k.fine);
    k.K.uMossK.value.set(A, L, reach, 0);
    k.K.uFineK.value.set(fineOn ? this.fine.cols.indexOf(k.fine) : -1, fineOn ? k.strip : -1, fineOn ? this.fine.slots : 1, fineOn ? (BARK_FINE.warm[k.fine] || 0) : 0);
    const want = { FLORA_MOSS: (A > 0 || L > 0) && this.barkDepth > 0, FLORA_FINE: fineOn };
    for (const m of [mat, ...k.bakes.values()]) {
      const depth = m.userData.bake ? Math.min(1, this.barkDepth) : this.barkDepth; let ch = m.defines.FLORA_BARK_DEPTH !== depth; m.defines.FLORA_BARK_DEPTH = depth;
      for (const d in want) { if (want[d] && !m.defines[d]) { m.defines[d] = 1; ch = true; } else if (!want[d] && m.defines[d]) { delete m.defines[d]; ch = true; } }
      if (ch) m.needsUpdate = true;
    }
  }
  _kindAll() { for (const m of this._kindMats.values()) this._kindSync(m); }
  // every far picture drawn again (after the moss or the bark changed), so a far tree matches the near one
  _redraw() { for (const p of this._live) if (p.redraw) p.redraw(); }
  setSun(dir, colour) {
    this.uniforms.uSunDir.value.copy(dir).normalize(); if (colour) this.uniforms.uSunCol.value.copy(colour);
    if (this._sunBaked.distanceTo(this.uniforms.uSunDir.value) > 0.01) { this._sunBaked.copy(this.uniforms.uSunDir.value); for (const s of this._shadows) this._bakeShadow(s); }
  }
  setSky(sky, ground, soil) { if (sky) this.uniforms.uSkyCol.value.copy(sky); if (ground) this.uniforms.uGroundCol.value.copy(ground); if (soil) this.uniforms.uSoil.value.copy(soil); }
  // (DINO VIEW 3: the land the copies stand on, landlight.js; only on a Flora made with landLight)
  setLand({ map, world }) { if (!this.uniforms.uLandN) return; this.uniforms.uLandN.value = map; this.uniforms.uLandK.value.x = map ? 1 / world : 0; }
  // The ground under a meadow, painted with the same blades as the tufts (repeats without a seam): colour it in a ground
  // shader as mix(A, B, green) * (red * 1.55 + 0.14) * groundLight(), with the meadow's own two leaf colours A and B.
  groundTexture(size = 1024) {
    if (!this._ground) { const g = paintGround(this.style, size), chain = mipChain(g.rgba, g.width, g.height, [], { keep: false }); this._ground = dataTexture(chain, 8, true); this._ground.wrapS = THREE.RepeatWrapping; this._ground.userData.mean = g.mean; this.groundChain = chain; }
    return this._ground;
  }
  // the light a level piece of ground gets (a tuft's cards get the same, so they never flash as they turn)
  groundLight() { const u = this.uniforms; return new THREE.Color().copy(u.uSunCol.value).multiplyScalar(Math.min(1, Math.max(0, (u.uSunDir.value.y + 0.3) / 1.3))).add(u.uSkyCol.value); }
  // the colour the painted ground shows on the whole with leaf colours a and b: tuft roots take it (setSky's soil)
  groundColour(a, b) { const m = this.groundTexture().userData.mean; return new THREE.Color().copy(a).lerp(b, m[1]).multiplyScalar(m[0] * 1.55 + 0.14).multiply(this.groundLight()); }
  // the world's wind for every plant this library draws: the way it blows (x, z), how hard (0 calm, 1 a breeze, 2 a strong
  // wind) and how gusty (0 steady, 1 strong gusts that roll across the land as waves); lib/wind.js
  setWind(x, z, strength, gusts = WIND_START.gusts) { const l = Math.hypot(x, z) || 1; this.uniforms.uWind.value.set(x / l, z / l, strength, gusts); }
  update(time) { this.uniforms.uTime.value = time; this.uniforms.windTime.value = time; if (this._visitors) { this._visitors.update(time); this.fxUniforms.uVisN.value = this._visitors.count.value; } }
  // FLORA FANTASY 1 (lib/fantasy.js): the few points a plant may notice (the player, an animal: up to four, [x, y, z] in
  // the world), handed over each frame before update(); and night (0 day .. 1 night) for flowers that close in the dark
  setVisitors(points) { this._vis().set(points); }
  setNight(k) { this.fxUniforms.uNight.value = Math.max(0, Math.min(1, +k || 0)); }
  _vis() { return this._visitors || (this._visitors = new Visitors(THREE), this.fxUniforms.uVis.value = this._visitors.uniform, this._visitors); }
  // the material a geometry is drawn with: the library's own, or (a plant with `fx`) the fantasy one made for its recipe
  materialOf(g) { return g.userData.fx ? this._fxMaterial(g.userData.fx.recipe) : this._kindMaterial(g.userData.recipe, g.userData.growth); }
  _fxMaterial(recipe, bake = 0) {
    const key = (recipe.id || '') + '|' + JSON.stringify(recipe.fx) + '|' + (recipe.height || 0) + '|' + bake;
    if (this._fxMats.has(key)) return this._fxMats.get(key);
    if (!this._fxGLSL) this._fxGLSL = fxShaders(VERT, FRAG);
    const N = fxNumbers(recipe), V4 = (a) => ({ value: new THREE.Vector4(...a) });
    const two = fxTwo(recipe) ? { FX_TWO: 1 } : {}, tuck = recipe.fx && recipe.fx.visit && recipe.fx.visit.how === 'tuck' ? { FX_TUCK: 1 } : {};          // (FLORA FANTASY 2: their lines only in the materials of the recipes that ask)
    const m = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, ...this.fxUniforms, uFxA: V4(N.A), uFxB: V4(N.B), uFxC: V4(N.C), uFxD: V4(N.D), uFxE: V4(N.E), uFxG: V4(N.G), uFxH: V4(N.H), uFxM: V4(N.M), uFxM2: V4(N.M2), ...(two.FX_TWO ? { uFxK: V4(N.K), uFxL: V4(N.L) } : {}) }, ...this._fxGLSL, side: THREE.DoubleSide, fog: !bake,
      defines: bake ? { FLORA_FX: 1, ...(bake < 3 ? { FLORA_COVERAGE: 1 } : { FLORA_BAKE_ALL: 1 }), FLORA_BAKE: bake, ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), ...two, ...tuck, FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } : { FLORA_FX: 1, ...(this.coverage ? { FLORA_COVERAGE: 1 } : {}), ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), ...two, ...tuck, FLORA_BARK_DEPTH: this.barkDepth } });
    m.alphaToCoverage = bake ? bake < 3 : !!this.coverage; m.extensions = { derivatives: true };          // (FLORA FAR's pictures, modes 3 to 6, are cut out hard and drawn bigger, then shrunk)
    this._fxMats.set(key, m); return m;
  }
  // how strongly the glowing parts glow (a recipe's `glow`, a flower's `glow`): 1 as set, 0 none (a game may raise it at night)
  setGlow(k) { this.uniforms.uGlow.value = k; }
  // BARK DEPTH (FLORA BARK), by the labs' quality tiers: 1 (Potato) the furrows shaded only, free; 2 (Normal) and the light
  // tilted by the bark's own relief, two more reads of the bark a bark pixel; 3 (Gaming) the same and, close up, the
  // furrows shading themselves. 0: the bark exactly as it was before FLORA BARK (its old painting, flat), for a lab to
  // show old against new. Changing to or from 0 paints the bark again; any change rebuilds the plant shaders once.
  setBarkDepth(n) {
    n = Math.max(0, Math.min(3, Math.round(+n || 0))); if (n === this.barkDepth) return;
    if (!n !== !this.barkDepth) {
      const bark = paintBark(this.style, { before: !n }); this.barkChain = mipChain(bark.rgba, bark.width, bark.height, [], { keep: false, plain: true });
      const old = this.bark; this.bark = dataTexture(this.barkChain, this._anis, true); this.uniforms.uBark.value = this.bark; old.dispose();
    }
    this.barkDepth = n; this.uniforms.uRows.value = n >= 2 ? 1 : 0;
    const mats = [this.material, ...this._fxMats.values()];
    for (const m of mats) { m.defines.FLORA_BARK_DEPTH = m.defines.FLORA_BAKE ? Math.min(1, n) : n; m.needsUpdate = true; }
    for (const m of this._bake || []) { m.defines.FLORA_BARK_DEPTH = Math.min(1, n); m.needsUpdate = true; }
    const fineWas = this._fineOn(); this._kindAll(); if (fineWas !== this._fineOn()) this._redraw();          // (FLORA BARK 2: the kinds' own materials, and their far pictures if the fine strips came or went)
  }
  // bytes of texture on the graphics card (every level of both pictures)
  // (atlas: both pages; size: the first page's, size2: the second's or null)
  memory() { const sum = (chain) => (chain ? chain.reduce((n, l) => n + l.width * l.height * 4, 0) : 0), atlas = sum(this.atlasChain) + sum(this.atlasChain2), fine = this.fine ? sum(this.fine.chain) : 0; return { atlas, bark: sum(this.barkChain), fine, total: atlas + sum(this.barkChain) + fine, size: [this.layout.width, this.layout.height], size2: this.layout.next ? [this.layout.next.width, this.layout.next.height] : null, pages: this.pages }; }
  // the small copies of the page a picture is on (0 the first, 1 the second)
  chainOf(page = 0) { return page ? this.atlasChain2 : this.atlasChain; }
}
const SH = 128;

function dataTexture(chain, anisotropy, repeat) {
  const tex = new THREE.DataTexture(chain[0].data, chain[0].width, chain[0].height, THREE.RGBAFormat, THREE.UnsignedByteType);
  tex.mipmaps = chain; tex.generateMipmaps = false; tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.anisotropy = anisotropy;
  tex.colorSpace = THREE.NoColorSpace; tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; tex.flipY = false; tex.unpackAlignment = 1;
  tex.needsUpdate = true;
  return tex;
}
export { RECIPES, RECIPE };
