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
//   flora.memory() -> bytes of texture
//
// What a game gets without asking: leaves that are truly see-through between (cut-out, edges smoothed where the screen
// is multisampled), small copies of the pictures that keep thin needles and blades, normals that point out of the crown
// instead of along each card, the inside and underside darker, light through the leaves when you look toward the sun, a
// soft shadow on the ground shaped like the plant, cards that fade when seen edge-on, wind, and a different tint per copy.
import * as THREE from 'three';
import { packCells, BARK, BARKS, BARK_SLOTS, BARK_FULL } from './cells.js?v=46';
import { paintAtlas, paintBark, paintGround } from './paint.js?v=46';
import { mipChain } from './mips.js?v=46';
import { growPlant, cellsOf, DUST_GLSL, fxTwo } from './grow.js?v=46';
import { RECIPE, RECIPES, outOfBloom } from './recipes.js?v=46';
import { onSupport } from './support.js?v=46';
import { WIND_ALL_GLSL, SWAY_GLSL, WIND_WAVES, WIND_START } from './wind.js?v=46';
import { fxShaders, fxNumbers, Visitors, shutPose, SHY_SHADOW } from './fantasy.js?v=46';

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

const VERT = /* glsl */`
attribute vec4 aColA; attribute vec4 aColB; attribute vec4 aColC; attribute vec4 aWind; attribute vec3 aCard; attribute vec3 aFace; attribute vec4 aBendA; attribute vec4 aBendB;
#ifdef USE_INSTANCING
attribute vec4 aVary;
#endif
uniform float uTime; uniform float uTurn;
${WIND_ALL_GLSL}
${SWAY_GLSL}
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary; varying vec2 vH;
#include <common>
#include <fog_pars_vertex>
${LOOK_GLSL}
void main() {
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix; vVary = aVary;
  #else
    vVary = vec4(0.0);
  #endif
  vec4 wp = m * vec4(position, 1.0);
  vec3 base = m[3].xyz; float sc = length(m[1].xyz);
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
  vW = wp.xyz; vN = normalize(mat3(m) * normal); vUv = uv;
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
  #include <fog_vertex>
}`;

const FRAG = /* glsl */`
#ifndef FLORA_BARK_DEPTH
  #define FLORA_BARK_DEPTH 0
#endif
uniform sampler2D uAtlas; uniform sampler2D uBark;
uniform vec4 uBarkK;        // BARK DEPTH (FLORA BARK): how much the furrows darken, how deep the relief, (spare), (spare)
uniform float uBarkFull[${BARK_SLOTS}];          // (each strip's size round a stem, in metres, from which it shows its full relief: a twig is smooth)
#ifdef FLORA_PAGE2
  uniform sampler2D uAtlas2;          // (the atlas's second page: a card whose corners have u from 1 to 2 is on it; FLORA GROUND)
#endif
uniform vec3 uSunDir; uniform vec3 uSunCol; uniform vec3 uSkyCol; uniform vec3 uGroundCol; uniform vec3 uSoil;
uniform vec4 uLessons;      // crown normals, darker inside, light through leaves, a tint per copy
uniform vec4 uMore;         // self-shade, edge-on fade, cut-off, (spare)
uniform vec3 uTint; uniform float uFlat; uniform float uGlow;
varying vec3 vA; varying vec3 vB; varying vec3 vC; varying vec4 vData; varying vec2 vUv; varying vec3 vN; varying vec3 vW; varying vec4 vVary; varying vec2 vH;
#include <common>
#include <fog_pars_fragment>
#ifndef FLORA_FX
// a smooth value noise that repeats once round a strip (cells: how many across it), for TRUNK COLOUR IN PATCHES
float floraPatchH(vec2 c, float n) { c.x = mod(c.x, n); return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float floraPatch(vec2 q, float n) {
  vec2 p = vec2(q.x * n, q.y * n), i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(floraPatchH(i, n), floraPatchH(i + vec2(1.0, 0.0), n), f.x), mix(floraPatchH(i + vec2(0.0, 1.0), n), floraPatchH(i + vec2(1.0, 1.0), n), f.x), f.y);
}
#endif
void main() {
  float bark = step(0.75, vData.w), fade = uMore.y * (1.0 - step(0.25, vData.w));
  vec4 t; vec3 wB = vB;
  #if FLORA_BARK_DEPTH > 0
    float bShade = 1.0, bSun = 1.0; vec3 bSlope = vec3(0.0);
  #endif
  if (bark > 0.5) {          // the bark strip: repeats round the trunk and along it
    float strip = floor(vUv.x / 16.0); vec2 q = vec2(vUv.x - strip * 16.0, vUv.y);
    vec2 uvb = vec2((strip + 0.03 + 0.94 * fract(q.x)) / ${BARK_SLOTS}.0, q.y);
    #if __VERSION__ >= 300
      vec2 bgx = dFdx(vec2(q.x / ${BARK_SLOTS}.0, q.y)), bgy = dFdy(vec2(q.x / ${BARK_SLOTS}.0, q.y));
      t = textureGrad(uBark, uvb, bgx, bgy);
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
        float ex = max(1.0 / ${BARK.w}.0, max(abs(bgx.x), abs(bgy.x))) * (fract(q.x) > 0.5 ? -1.0 : 1.0), ey = max(1.0 / ${BARK.h}.0, max(abs(bgx.y), abs(bgy.y)));
        float hx = textureGrad(uBark, uvb + vec2(ex, 0.0), bgx, bgy).b, hy = textureGrad(uBark, uvb + vec2(0.0, ey), bgx, bgy).b;
        vec2 dH = vec2((hx - t.b) / ex * (0.94 / ${BARK_SLOTS}.0), (hy - t.b) / ey);          // (per unit of q: a strip across, a sheet along)
        bSlope = (dH.x * gU + dH.y * gV) * (uBarkK.y * mPer * thin);
        #if FLORA_BARK_DEPTH >= 3
          // GAMING, close up only (faded out by the time a texel is two screen pixels): the furrows shade themselves (four
          // reads stepping toward the sun over the height; TreeGen's bark shader walks toward its key light the same way,
          // MIT, rigs/treegen-trial/ptt/src/bark-shader.js)
          float fp = max(length(bgx * vec2(${BARK.w}.0, ${BARK.h}.0)), length(bgy * vec2(${BARK.w}.0, ${BARK.h}.0))), close = (1.0 - smoothstep(0.6, 2.0, fp)) * thin;
          if (close > 0.0) {
            vec3 L = normalize(uSunDir), Lp = L - bN * dot(L, bN); float lp = length(Lp), up = dot(L, bN);
            if (up > 0.0 && lp > 0.001) {
              vec2 dq = vec2(dot(Lp, gU), dot(Lp, gV)) / lp; float tanE = up / lp, dm = uBarkK.y * mPer, blocked = 0.0;
              for (int i = 1; i <= 4; i++) {
                float sM = float(i * i) * 0.0065 * mPer; vec2 qs = q + dq * sM;
                float hs = textureGrad(uBark, vec2((strip + 0.03 + 0.94 * fract(qs.x)) / ${BARK_SLOTS}.0, qs.y), bgx, bgy).b;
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
    #endif
    #ifndef FLORA_FX
      if (vData.y > 1.5) {          // TRUNK COLOUR IN PATCHES (FLORA ANSWERS): the light colour drawn toward the range's far end by this copy's own share and a slow noise in patches a hand to a forearm across (two sizes), so a trunk changes colour gradually, not plate by plate
        vec2 pq = vec2(q.x, q.y * 8.0 + vData.z * 37.0);          // (round the stem a strip is about as wide as it is an eighth tall: square patches)
        float pn = 0.62 * floraPatch(pq, 2.0) + 0.38 * floraPatch(pq + vec2(0.37, 5.3), 4.0);
        wB = mix(vB, vC, clamp(vData.z + (pn - 0.5) * 1.5, 0.0, 1.0));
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
  #if FLORA_BARK_DEPTH > 0
    barkCol *= bShade;
  #endif
  vec3 alb = mix(leafCol, barkCol, bark) * mix(0.5, 1.0, ao) * (1.0 + vary.x) * mix(vec3(1.0), vec3(1.12, 1.0, 0.82), vary.z);
  float root = vData.z * (1.0 - bark);
  float low = 1.0 - clamp(vH.x / 0.22, 0.0, 1.0);
  alb *= 1.0 - 0.3 * root * low * low;                                           // a tuft is darker in its bottom hand's-breadth
  vec3 sky = mix(uGroundCol, uSkyCol, N.y * 0.5 + 0.5) * (ao * 0.7 + 0.3);
  float toSun = clamp(dot(-V, uSunDir), 0.0, 1.0);
  float through = (pow(toSun, 3.0) + clamp(-ndl * 0.7 + 0.3, 0.0, 1.0) * 0.22) * (vData.y * 0.65 + 0.35) * 0.42 + pow(toSun, 5.0) * vData.y * 0.25;
  vec3 col = alb * (uSunCol * diff + sky) + alb * vec3(1.5, 1.2, 0.42) * uSunCol * through * (1.0 - bark) * uLessons.z * ao;
  col = mix(col, uSoil * 0.5, root * (1.0 - smoothstep(0.0, 0.07, vH.x)) * 0.9);
  if (vH.y > 0.0) col += mix(mix(vA, vB, clamp(t.g, 0.0, 1.0)), vC, smoothstep(0.3, 0.7, t.b)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, t.r)) * vH.y * uGlow * 2.5 * (1.0 - bark);          // GLOW (FLORA MAKER): the part's own colours, of themselves, brightest along a leaf's light veins (a recipe's glow, a flower's glow)          // a tuft's feet are sunk and dark, down in the thatch (never a pale line)                             // and takes the ground's own colour at the very foot, so no card shows a straight bottom edge
  #ifdef FLORA_BAKE
    #if FLORA_BAKE == 1
      gl_FragColor = vec4(alb, a);
    #else
      gl_FragColor = vec4(Nc * 0.5 + 0.5, a);
    #endif
  #else
  gl_FragColor = vec4(col * uTint, a);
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
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`;
const STEP_TINT = [new THREE.Color(1, 1, 1), new THREE.Color(0.75, 0.95, 1.5), new THREE.Color(1.6, 1.05, 0.6)], WHITE = new THREE.Color(1, 1, 1);

// A STAND: many copies of one plant, each drawn by how far away it is: whole, then simple (its potato tier), then a
// stand-in card, then not at all (the ground wears its colour: `stand.cover` is for the land's shader). Each hand-over
// is a fine dither over a band of distance, the two versions sharing the pixels, so nothing pops.
//   stand.place(i, x, y, z, turn, size, tint); stand.placed();   each frame: stand.update(camera, scale)
//   stand.steps = [4.5, 11, 30]   where each step ends, in plant heights (scale stretches them all)
//   stand.on = false: every copy whole (to compare);  stand.force = 0 | 1 | 2: every copy at that step;  stand.tint: steps in colour
class Stand {
  constructor(flora, id, count, opts = {}) {
    const seed = opts.seed ?? 1, vary = opts.vary ?? 0, gN = flora.geometry(id, { quality: opts.quality || 'normal', seed, vary }), gM = flora.geometry(id, { quality: opts.simple || 'potato', seed, vary });          // (vary 0: every copy gets its own shade from its tint below, not the one shade baked into the shared plant twice: FLORA GROW)
    this.flora = flora; this.count = count; this.plant = gN.userData.plant; this.H = this.plant.height; this.steps = opts.steps || [4.5, 11, 30];
    this.on = true; this.force = null; this.tint = false; this.stats = { whole: 0, simple: 0, standIn: 0, gone: 0, triangles: 0 };
    const tinted = (mesh, k) => { mesh.onBeforeRender = (r, sc, cam, g, mat) => { flora.uniforms.uTint.value.copy(this.tint ? STEP_TINT[k] : WHITE); mat.uniformsNeedUpdate = true; }; mesh.onAfterRender = (r, sc, cam, g, mat) => { flora.uniforms.uTint.value.copy(WHITE); mat.uniformsNeedUpdate = true; }; };
    const mk = (g, mat, k) => { g.setAttribute('aVary', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4)); const m = new THREE.InstancedMesh(g, mat, count); m.frustumCulled = false; m.count = 0; tinted(m, k); return m; };
    this.imposter = flora._imposter(gN);
    this.whole = mk(gN, flora.materialOf(gN), 0); this.simple = mk(gM, flora.materialOf(gM), 1); this.standIn = mk(new THREE.PlaneGeometry(2, 2), this.imposter.material, 2);
    this.shadow = opts.shadow === false || flora.recipeOf(id).shadow === false ? null : flora.shadowOf(gN, count); if (this.shadow) this.shadow.frustumCulled = false;
    this.group = new THREE.Group(); this.group.add(this.whole, this.simple, this.standIn); if (this.shadow) this.group.add(this.shadow);
    this.M = new Float32Array(count * 16); this.V = new Float32Array(count * 3); this.P = new Float32Array(count * 4);
    const r = flora.recipeOf(id); this.recipe = r; const a = new THREE.Color().setRGB(...toRGB(r.leaf.a).map((v) => v / 255), THREE.SRGBColorSpace), b = new THREE.Color().setRGB(...toRGB(r.leaf.b).map((v) => v / 255), THREE.SRGBColorSpace);
    this.cover = a.lerp(b, 0.4).multiplyScalar(0.8);          // the colour its leaves show on the whole (for the land beyond the last step)
    this.simpleTriangles = gM.userData.plant.triangles;
  }
  place(i, x, y, z, turn = 0, size = 1, tint = Math.random(), look) {
    _M.compose(_P.set(x, y, z), _Q.setFromAxisAngle(_Y, turn), _S.set(size, size, size)); this.M.set(_M.elements, i * 16);
    this.P[i * 4] = x; this.P[i * 4 + 1] = y; this.P[i * 4 + 2] = z; this.P[i * 4 + 3] = size;
    const h = (n) => { const v = Math.sin((tint + n) * 127.1) * 43758.5453; return v - Math.floor(v); };
    const cv = this.recipe.copyVary ?? 1; packLook(this.V, i * 3, (h(1) - 0.5) * 0.3 * cv, (h(2) - 0.5) * 0.3 * cv, (h(3) - 0.5) * 0.6 * cv, lookFor(this.recipe, tint, look));          // (warmer or cooler about its own colour, not every copy warmer: FLORA GROW; and its own look, FLORA MAKER)
    if (this.shadow) this.shadow.setMatrixAt(i, _M.compose(_P.set(x, y, z), _ID, _S.set(size, 1, size)));
  }
  placed() { if (this.shadow) this.shadow.instanceMatrix.needsUpdate = true; this._at = null; }
  // each copy into the step its distance calls for (and, inside a hand-over band, into both, each with its share of the dither)
  update(camera, scale = 1) {
    const L = [this.whole, this.simple, this.standIn], n = [0, 0, 0], [s1, s2, s3] = this.steps, band = 0.14, c = camera.position, M = this.M, V = this.V, P = this.P;
    // (sorted again only when the viewer has moved a step or a setting changed: the hand-over bands are metres wide)
    const key = s1 + s2 * 31 + s3 * 977 + scale * 7919 + (this.on ? 1 : 0) + (this.force == null ? 0 : (this.force + 2) * 13), was = this._at;
    if (was && was.key === key && Math.abs(was.x - c.x) + Math.abs(was.y - c.y) + Math.abs(was.z - c.z) < (this.stride ?? Math.min(0.6, this.H * 0.03 * scale))) return;          // (stride: how far the viewer may move, in metres, before the copies are sorted again; a map of many sets it wide)
    this._at = { key, x: c.x, y: c.y, z: c.z };
    const put = (k, i, fade) => { const m = L[k], o = n[k]++, A = m.instanceMatrix.array, a0 = o * 16, b0 = i * 16; for (let q = 0; q < 16; q++) A[a0 + q] = M[b0 + q]; const v = m.geometry.attributes.aVary.array; v[o * 4] = V[i * 3]; v[o * 4 + 1] = V[i * 3 + 1]; v[o * 4 + 2] = V[i * 3 + 2]; v[o * 4 + 3] = fade; };
    let gone = 0;
    for (let i = 0; i < this.count; i++) {
      if (this.force != null) { put(this.force, i, 0); continue; }
      if (!this.on) { put(0, i, 0); continue; }
      const d = Math.hypot(P[i * 4] - c.x, P[i * 4 + 1] - c.y, P[i * 4 + 2] - c.z) / (this.H * P[i * 4 + 3] * scale);
      const f1 = Math.min(1, Math.max(0, (d - s1 * (1 - band)) / (2 * band * s1))), f2 = Math.min(1, Math.max(0, (d - s2 * (1 - band)) / (2 * band * s2))), f3 = Math.min(1, Math.max(0, (d - s3 * 0.8) / (s3 * 0.2)));
      if (f1 < 1) put(0, i, f1);
      if (f1 > 0 && f2 < 1) put(1, i, f1 < 1 ? -(1 - f1) : f2);
      if (f2 > 0 && f3 < 1) put(2, i, f2 < 1 ? -(1 - f2) : f3);
      if (f3 >= 1) gone++;
    }
    for (let k = 0; k < 3; k++) { L[k].count = n[k]; L[k].instanceMatrix.needsUpdate = true; L[k].geometry.attributes.aVary.needsUpdate = true; }
    this.stats = { whole: n[0], simple: n[1], standIn: n[2], gone, triangles: n[0] * this.plant.triangles + n[1] * this.simpleTriangles + n[2] * 2 };
  }
  dispose() {
    const f = this.flora; if (this.shadow) { f._shadows.delete(this.shadow); this.shadow.userData.flora.tex.dispose(); this.shadow.geometry.dispose(); this.shadow.material.dispose(); }
    this.whole.geometry.dispose(); this.simple.geometry.dispose(); this.standIn.geometry.dispose(); this.imposter.dispose();
  }
}
const _M = new THREE.Matrix4(), _Q = new THREE.Quaternion(), _P = new THREE.Vector3(), _S = new THREE.Vector3(), _Y = new THREE.Vector3(0, 1, 0), _ID = new THREE.Quaternion();
const toRGB = (c) => (Array.isArray(c) ? c : [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)]);

export class Flora {
  constructor({ style = 'real', plants = null, scale = 1, coverage = true, anisotropy = 4, recipes = null, renderer = null, barkDepth = 2 } = {}) {
    this.style = style; this.renderer = renderer; this.recipes = { ...RECIPE, ...(recipes || {}) };
    const ids = plants || Object.keys(this.recipes), names = new Set();
    for (const id of ids) for (const c of cellsOf(this.recipeOf(id))) names.add(c);
    if (!plants) this.layout = packCells(undefined, scale); else this.layout = packCells([...names], scale);
    const t0 = performance.now();
    const art = paintAtlas(style, this.layout), t1 = performance.now();
    this.atlasCells = art.cells; this.atlasChain = mipChain(art.rgba, art.width, art.height, art.cells, { cutoff: 0.45 });
    const t2 = performance.now();
    this.atlas = dataTexture(this.atlasChain, anisotropy, false);
    // (the second page, only when the pictures asked for do not fit on one: FLORA GROUND)
    this.atlas2 = null; this.atlasChain2 = null;
    if (this.layout.next) {
      const art2 = paintAtlas(style, this.layout.next); this.atlasChain2 = mipChain(art2.rgba, art2.width, art2.height, art2.cells, { cutoff: 0.45 });
      this.atlas2 = dataTexture(this.atlasChain2, anisotropy, false); this.atlasCells = this.atlasCells.concat(art2.cells.map((c) => ({ ...c, page: 1 })));
    }
    this.pages = this.atlas2 ? 2 : 1;
    this.barkDepth = Math.max(0, Math.min(3, Math.round(barkDepth))); this._anis = anisotropy;
    const bark = paintBark(style, { before: !this.barkDepth }); this.barkChain = mipChain(bark.rgba, bark.width, bark.height, [], { keep: false, plain: true });
    this.bark = dataTexture(this.barkChain, anisotropy, true);
    this.times = { paint: t1 - t0, mips: t2 - t1, bark: performance.now() - t2 };
    this.uniforms = {
      uAtlas: { value: this.atlas }, uAtlas2: { value: this.atlas2 || this.atlas }, uBark: { value: this.bark }, uTime: { value: 0 }, uWind: { value: new THREE.Vector4(...WIND_START.dir, WIND_START.strength, WIND_START.gusts) },
      windTime: { value: 0 }, windAmp: { value: WIND_WAVES.amp }, windFreq: { value: WIND_WAVES.freq }, windSpeed: { value: WIND_WAVES.speed }, windShift: { value: new THREE.Vector2() },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.72, 0.53).normalize() }, uSunCol: { value: new THREE.Color(1.0, 0.95, 0.86).multiplyScalar(0.98) },
      uSkyCol: { value: new THREE.Color(0.36, 0.43, 0.55) }, uGroundCol: { value: new THREE.Color(0.2, 0.18, 0.13) }, uSoil: { value: new THREE.Color(0.1, 0.085, 0.055) },
      uTint: { value: new THREE.Color(1, 1, 1) }, uGlow: { value: 1 }, uBarkK: { value: new THREE.Vector4(0.4, 0.15, 0, 0) }, uBarkFull: { value: BARKS.map((b) => BARK_FULL[b] ?? 0.3).concat(new Array(BARK_SLOTS - BARKS.length).fill(0.3)) }, uTurn: { value: 0.9 }, uFlat: { value: 0 }, uLessons: { value: new THREE.Vector4(1, 1, 1, 1) }, uMore: { value: new THREE.Vector4(1, 1, 0.45, 0) },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
    };
    this.coverage = coverage;
    this.material = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, fog: true, defines: { ...(coverage ? { FLORA_COVERAGE: 1 } : {}), ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), FLORA_BARK_DEPTH: this.barkDepth } });
    this.material.alphaToCoverage = !!coverage; this.material.extensions = { derivatives: true };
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
  // the stand-in's two pictures for a plant's geometry: its colour unlit and its normals, from 8 x 8 directions
  _imposter(g) {
    const r = this.renderer; if (!r) throw new Error('Flora: give the renderer (new Flora({ renderer })) before asking for a stand: the stand-ins are drawn with it');
    if (!this._bake) this._bake = [1, 2].map((mode) => { const m = new THREE.ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, defines: { FLORA_COVERAGE: 1, FLORA_BAKE: mode, ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } }); m.alphaToCoverage = true; m.extensions = { derivatives: true }; return m; });
    const P = g.userData.plant, G = 8, C = 96, size = G * C, R = Math.hypot(P.radius, P.height / 2) * 1.03, cy = P.height / 2;
    const mk = () => new THREE.WebGLRenderTarget(size, size, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, depthBuffer: true });
    const bake = g.userData.fx ? [1, 2].map((mode) => this._fxMaterial(g.userData.fx.recipe, mode)) : this._bake;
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
  setSun(dir, colour) {
    this.uniforms.uSunDir.value.copy(dir).normalize(); if (colour) this.uniforms.uSunCol.value.copy(colour);
    if (this._sunBaked.distanceTo(this.uniforms.uSunDir.value) > 0.01) { this._sunBaked.copy(this.uniforms.uSunDir.value); for (const s of this._shadows) this._bakeShadow(s); }
  }
  setSky(sky, ground, soil) { if (sky) this.uniforms.uSkyCol.value.copy(sky); if (ground) this.uniforms.uGroundCol.value.copy(ground); if (soil) this.uniforms.uSoil.value.copy(soil); }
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
  materialOf(g) { return g.userData.fx ? this._fxMaterial(g.userData.fx.recipe) : this.material; }
  _fxMaterial(recipe, bake = 0) {
    const key = (recipe.id || '') + '|' + JSON.stringify(recipe.fx) + '|' + (recipe.height || 0) + '|' + bake;
    if (this._fxMats.has(key)) return this._fxMats.get(key);
    if (!this._fxGLSL) this._fxGLSL = fxShaders(VERT, FRAG);
    const N = fxNumbers(recipe), V4 = (a) => ({ value: new THREE.Vector4(...a) });
    const two = fxTwo(recipe) ? { FX_TWO: 1 } : {}, tuck = recipe.fx && recipe.fx.visit && recipe.fx.visit.how === 'tuck' ? { FX_TUCK: 1 } : {};          // (FLORA FANTASY 2: their lines only in the materials of the recipes that ask)
    const m = new THREE.ShaderMaterial({ uniforms: { ...this.uniforms, ...this.fxUniforms, uFxA: V4(N.A), uFxB: V4(N.B), uFxC: V4(N.C), uFxD: V4(N.D), uFxE: V4(N.E), uFxG: V4(N.G), uFxH: V4(N.H), uFxM: V4(N.M), uFxM2: V4(N.M2), ...(two.FX_TWO ? { uFxK: V4(N.K), uFxL: V4(N.L) } : {}) }, ...this._fxGLSL, side: THREE.DoubleSide, fog: !bake,
      defines: bake ? { FLORA_FX: 1, FLORA_COVERAGE: 1, FLORA_BAKE: bake, ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), ...two, ...tuck, FLORA_BARK_DEPTH: Math.min(1, this.barkDepth) } : { FLORA_FX: 1, ...(this.coverage ? { FLORA_COVERAGE: 1 } : {}), ...(this.atlas2 ? { FLORA_PAGE2: 1 } : {}), ...two, ...tuck, FLORA_BARK_DEPTH: this.barkDepth } });
    m.alphaToCoverage = bake ? true : !!this.coverage; m.extensions = { derivatives: true };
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
    this.barkDepth = n;
    const mats = [this.material, ...this._fxMats.values()];
    for (const m of mats) { m.defines.FLORA_BARK_DEPTH = m.defines.FLORA_BAKE ? Math.min(1, n) : n; m.needsUpdate = true; }
    for (const m of this._bake || []) { m.defines.FLORA_BARK_DEPTH = Math.min(1, n); m.needsUpdate = true; }
  }
  // bytes of texture on the graphics card (every level of both pictures)
  // (atlas: both pages; size: the first page's, size2: the second's or null)
  memory() { const sum = (chain) => (chain ? chain.reduce((n, l) => n + l.width * l.height * 4, 0) : 0), atlas = sum(this.atlasChain) + sum(this.atlasChain2); return { atlas, bark: sum(this.barkChain), total: atlas + sum(this.barkChain), size: [this.layout.width, this.layout.height], size2: this.layout.next ? [this.layout.next.width, this.layout.next.height] : null, pages: this.pages }; }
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
