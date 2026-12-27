// WHAT LIES LOOSE ON THE GROUND, drawn (Mathozoic Island, slice 4): loose.js's stones, sticks and vines, in looseshape.js's shapes, on the ground as this
// quality draws it. All of a kind in one draw: every shape of the kind is in one small picture of numbers (its corners), and each thing has only its place, its turn and
// which shape it is.
// The game's maker's standing rule holds: nothing pops. A thing comes up out of the ground as the small plants do (reach.js GRASS_RISE), each by its own distance from the eye, and is
// laid out before it can show and let go after it is sunk (GRASS_LAY, GRASS_STEP).
//   const W = makeLoosework({ L, land, group, flora, loose, store, heightAt, reach, fine, tier })
//   W.update(dt, camera);  W.near(x, z, r);  W.take(id, { secs });  W.shape(id);  W.setGlint(on);  W.setReach(m);  W.seat();  W.relay()
// Its shaders read the picture of corners by number (gl_VertexID, texelFetch): WebGL2, as three.js 0.158 asks for by itself.
import * as THREE from 'three';
import { wetThing } from './wet.js?v=2';
import { shapesOf, poseOf, shapeOf } from './looseshape.js?v=4';
import { KINDS3, laysOut } from './loose.js?v=4';
import { looseKind, numberOf } from './gather.js?v=5';
import { colours, SHADE_GLSL } from '../erosion/rocklook.js?v=1';
import { noiseOf } from './land.js?v=7';
import { GRASS_RISE, GRASS_LAY, GRASS_STEP } from './reach.js?v=2';

const TAKE = 0.35;          // (seconds a thing takes to go when it is taken and nobody says how long: 0 is at once)
// THE GLINT, as the hologram lab's (labs/holo-ui/ground.js, its numbers): a band of light over the thing itself every EVERY seconds, each in its own time, seen this many metres off
export const GLINT = { every: 2.6, far: 11, band: 0.85, px: [40, 26] };
const lin = (h) => new THREE.Vector3(...[1, 3, 5].map((o) => Math.pow(parseInt(h.slice(o, o + 2), 16) / 255, 2.2))), glsl = (v) => `vec3(${v.toArray().map((x) => x.toFixed(4)).join(', ')})`, C = (h) => glsl(lin(h));
const PALE = colours('dino');
// THE STICKS' BARK, by the tree each fell from (kinds.js: those trees' own two colours, weathered a little): its dark, its light
// (dead wood on the ground is paler than on the tree: each bark so far on the way to PALED)
const PALED = ['#5b5344', '#a59a84'], PALER = 0.45;
const BARK = { fig: ['#2f2c27', '#6b655a'], crown: ['#2f2c27', '#6b655a'], tall: ['#3b3931', '#8a8473'], tallDark: ['#1f1d1a', '#4b463d'], tallIvy: ['#241d17', '#5a4a3b'], palm: ['#3a3022', '#7a6a4c'], palmTall: ['#3a3022', '#7a6a4c'] }, WOODS = Object.keys(BARK);

const VERT = `
uniform highp sampler2D lShapes; uniform vec3 lEye; uniform vec2 lRise; uniform float lClock, lGlint;
attribute vec4 lAt, lTurn, lWhat, lHow; attribute vec3 lFoot; attribute vec2 lGoing;
// (lAt: its place and size. lTurn: its turn. lWhat: its shape, its own number, how wet, how mossy. lHow: how far down it is out of sight, its rock's noise or its wood, its beat, spare.
// lFoot: the ground under it, over its place, and how it slopes. lGoing: when it was taken, over how long)
varying vec3 vLP, vLN, vLW; varying vec4 vLU, vLI; varying vec2 vLF;
#ifdef LOOSE_STONE
${SHADE_GLSL}
varying vec3 vLT;
#endif
#ifdef LOOSE_STICK
uniform vec3 lWoodA[${WOODS.length}], lWoodB[${WOODS.length}]; varying vec3 vLA, vLB;
#endif
vec3 lPos, lNor;
vec3 lSpin(vec4 q, vec3 v) { return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }
void looseSet() {
  int s = int(lWhat.x + 0.5) * 3; vec4 a = texelFetch(lShapes, ivec2(gl_VertexID, s), 0), b = texelFetch(lShapes, ivec2(gl_VertexID, s + 1), 0), c = texelFetch(lShapes, ivec2(gl_VertexID, s + 2), 0);
  vec3 own = a.xyz * lAt.w, w = lSpin(lTurn, own); float up = 1.0 - smoothstep(lRise.x, lRise.y, distance(lAt.xyz, lEye)); lNor = lSpin(lTurn, b.xyz); lPos = lAt.xyz + w; lPos.y -= (1.0 - up) * lHow.x;
  vLP = own; vLN = b.xyz; vLU = vec4(c.xy, b.w, a.w); vLI = vec4(lWhat.yzw, lGoing.y >= 0.0 && lGoing.x > 0.0 ? clamp((lClock - lGoing.x) / max(0.001, lGoing.y), 0.0, 1.0) : 0.0);
  vLW = lPos; vLF = vec2(w.y - lFoot.x - dot(lFoot.yz, w.xz), -9.0);
#ifdef LOOSE_GLINT
  { float d = distance(lAt.xyz, lEye), t = fract(lClock / ${GLINT.every.toFixed(2)} + lHow.z) * ${GLINT.every.toFixed(2)}, at = -0.3 + 1.6 * t / ${GLINT.band.toFixed(2)}; vLF.y = step(d, lGlint) * step(t, ${(GLINT.band * 1.15).toFixed(3)}) > 0.0 ? (dot(a.xyz, vec3(0.7990, 0.4495, 0.3995)) + 0.5 - at) * 5.0 : -9.0; }
#endif
#ifdef LOOSE_STONE
  vLT = pow(rockShade(lHow.y, vec2(1.0, 0.5)), vec3(2.2));
#endif
#ifdef LOOSE_STICK
  { int k = int(lHow.y + 0.5); vLA = lWoodA[k]; vLB = lWoodB[k]; }
#endif
}
`;
const FRAG = `
varying vec3 vLP, vLN, vLW; varying vec4 vLU, vLI; varying vec2 vLF; uniform vec3 lEyeF; uniform float lGlintF;
#ifdef LOOSE_STONE
uniform sampler2D tStrata, tNoise, tDirt; varying vec3 vLT;
#endif
#ifdef LOOSE_STICK
varying vec3 vLA, vLB;
#endif
vec2 lRelief = vec2(0.0); float lGloss = 0.0;
float lDots(vec2 p) { vec2 q = floor(mod(p, 4.0)); float a = mod(q.x + 2.0 * mod(q.y, 2.0), 4.0), b = mod(floor(q.x / 2.0) + 2.0 * floor(q.y / 2.0), 4.0); return (mod(a * 3.0 + q.y * 1.5, 4.0) * 4.0 + b + 0.5) / 16.0; }
#ifndef LOOSE_DEPTH
float lH(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float lN(vec3 p) { vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(lH(i), lH(i + vec3(1, 0, 0)), f.x), mix(lH(i + vec3(0, 1, 0)), lH(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(lH(i + vec3(0, 0, 1)), lH(i + vec3(1, 0, 1)), f.x), mix(lH(i + vec3(0, 1, 1)), lH(i + vec3(1, 1, 1)), f.x), f.y), f.z); }
vec3 lBump(vec3 pos, vec3 n, vec2 dh, float face) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * face; return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }
#ifdef LOOSE_STONE
// (the boulders' own rock, boulders.js, its beds and its grain read seven times as fine: what a stone a hand long shows of them; and small pits over it)
#define L_SZ (vec2(7.0, 4.4) / 7.0)
float lHigh(vec3 p, float side, float top) { return mix(mix(texture2D(tStrata, p.zy / L_SZ, 0.5).a, texture2D(tStrata, p.xy / L_SZ + vec2(0.5, 0.0), 0.5).a, side), texture2D(tDirt, p.xz / 0.42, 0.5).a, top) * 0.0046 + lN(p * 31.0) * 0.0024 + lN(p * 110.0) * 0.0005; }
vec3 looseColour() {
  vec3 an = abs(normalize(vLN)), p = vLP + vLI.x * vec3(3.7, 1.1, 5.3); float far = distance(vLW, lEyeF), side = smoothstep(0.3, 0.7, an.z / (an.x + an.z + 1e-4)), top = smoothstep(0.55, 0.85, an.y);
  vec4 tC = mix(texture2D(tStrata, p.zy / L_SZ), texture2D(tStrata, p.xy / L_SZ + vec2(0.5, 0.0)), side), tT = texture2D(tDirt, p.xz / 0.42), nB = texture2D(tNoise, (p.zx + p.y * vec2(-0.6, 0.8)) / 0.9);
  float grain = mix(dot(tC.rgb, vec3(1.0)), mix(1.0, dot(tT.rgb, vec3(1.0)), 0.6), top), n1 = lN(p * 11.0 + 3.0), n2 = lN(p * 47.0), own = fract(vLI.x * 13.7);
  // (each its own grey: one browner, one bluer, a pale vein through one in a few)
  vec3 col = vec3(0.74, 0.715, 0.665) * mix(${C(PALE.soft)}, ${C(PALE.hard)}, clamp(0.15 + 0.7 * own + 0.8 * (n1 - 0.5), 0.0, 1.0)) * vLT * mix(vec3(1.06, 0.98, 0.86), vec3(0.93, 0.99, 1.07), fract(vLI.x * 29.3)) * (1.0 + 0.35 * fract(vLI.x * 41.9)); col *= mix(1.0, grain, 0.85) * (0.84 + 0.32 * n2) * (0.8 + 0.4 * lN(p * 23.0 + 9.0));
  col *= 1.0 - 0.35 * smoothstep(0.66, 0.8, lN(p * 90.0)) * (1.0 - smoothstep(2.0, 6.0, far)); { float v = abs(dot(p, normalize(vec3(fract(vLI.x * 7.1) - 0.5, fract(vLI.x * 3.3) - 0.2, 0.6))) + 0.02 * n1 - 0.02); col = mix(col, ${C('#b9b4a6')}, step(0.78, fract(vLI.x * 5.7)) * 0.7 * (1.0 - smoothstep(0.0015, 0.004 + fwidth(v), v))); }
  float moss = smoothstep(0.56, 0.72, 0.62 * lN(p * 9.0 + 20.0) + 0.16 * n2 + 0.2 * normalize(vLN).y + 0.3 * vLI.z - 0.06) * smoothstep(0.15, 0.55, vLI.z); col = mix(col, ${C('#3c4722')} * (0.5 + 1.0 * n2), 0.85 * moss);
#if LOOSE_TIER > 0
  if (far < 9.0) { float h0 = lHigh(p, side, top); lRelief = vec2(lHigh(p + dFdx(p), side, top) - h0, lHigh(p + dFdy(p), side, top) - h0) * (1.0 - smoothstep(4.0, 9.0, far)); }
#endif
  return col;
}
#endif
#ifdef LOOSE_STICK
float lGrain(vec3 p) { return lN(vec3(p.x * 9.0, p.yz * 150.0)) * 0.6 + lN(vec3(p.x * 34.0, p.yz * 330.0)) * 0.4; }
vec3 looseColour() {
  vec3 p = vLP + vLI.x * vec3(5.1, 2.3, 7.7); float far = distance(vLW, lEyeF), near = 1.0 - smoothstep(5.0, 12.0, far), g = mix(0.5, lGrain(p), near), n1 = lN(vec3(p.x * 6.5, p.yz * 34.0)), n2 = lN(p * vec3(21.0, 60.0, 60.0)); vec3 col;
  if (vLU.z > 1.5) { float r = vLU.y; col = mix(${C('#66583f')}, ${C('#a8946f')}, 0.35 + 0.65 * lN(vec3(vLU.x * 26.0, r * 3.0, vLI.x * 40.0))) * mix(0.45, 1.0, r); }
  else {
    // (its bark, cracked along it; where that has come away, the grey wood under it)
    float off = smoothstep(0.5, 0.56, n1 * 0.75 + n2 * 0.25 + 0.16 * (fract(vLI.x * 17.0) - 0.5)); vec3 bark = mix(vLA, vLB, 0.25 + 0.75 * n2) * (0.62 + 0.76 * g), bare = mix(${C('#7a7260')}, ${C('#aca48e')}, g) * (0.85 + 0.3 * n2); col = mix(bark, bare, off); col *= 1.0 - 0.45 * near * smoothstep(0.02, 0.0, abs(off - 0.35) - 0.2) * step(0.01, off) * step(off, 0.99);
#if LOOSE_TIER > 0
    if (far < 6.0) { vec3 q = p + dFdx(p), r = p + dFdy(p); lRelief = vec2(lGrain(q) - g, lGrain(r) - g) * 0.0016 * (1.0 - smoothstep(3.0, 6.0, far)); }
#endif
  }
  float moss = smoothstep(0.45, 0.7, 0.5 * lN(p * vec3(14.0, 40.0, 40.0)) + 0.5 * vLI.z) * smoothstep(0.1, 0.5, vLI.z); return mix(col, ${C('#3f4a24')} * (0.6 + 0.8 * g), 0.75 * moss);
}
#endif
#ifdef LOOSE_VINE
vec3 looseColour() {
  vec3 p = vLP + vLI.x * vec3(5.1, 2.3, 7.7); if (vLU.z < 3.5) { float n = lN(vec3(vLU.y * 26.0, vLU.x * 5.0, vLI.x * 60.0)), f = lN(p * vec3(150.0)); return mix(${C('#453b24')}, ${C('#8b8450')}, 0.2 + 0.7 * n) * (0.7 + 0.5 * f); }
  // (a leaf: dark and glossy, its veins pale, from its stalk out to each lobe; one here and there yellowed or brown)
  float k = floor(vLU.y / 2.0) / 15.0, own = fract(k * 7.3 + vLI.x * 9.1); vec2 q = vec2(vLU.x - 0.5, (vLU.y - floor(vLU.y / 2.0) * 2.0 - 0.05) / 0.9); float a = atan(q.x, q.y + 0.02), r = length(q), ray = min(min(abs(a), abs(abs(a) - 0.78)), abs(abs(a) - 1.45)) * r, vein = 1.0 - smoothstep(0.008, 0.022 + fwidth(ray), ray);
  vec3 old = own < 0.1 ? ${C('#7a6a2c')} : own < 0.18 ? ${C('#574026')} : vec3(-1.0), col = mix(${C('#233a1f')}, ${C('#4f7038')}, 0.2 + 0.5 * own + 0.25 * lN(vec3(q * 9.0, own * 30.0))); if (old.x >= 0.0) col = old * (0.75 + 0.5 * lN(vec3(q * 7.0, 3.0))); col = mix(col, ${C('#8a9a5e')}, 0.3 * vein); lGloss = 0.35; return col * (0.86 + 0.28 * smoothstep(0.0, 0.3, abs(q.x)));
}
#endif
#endif
`;
// (the look: earth on what stands in the ground, dark where it is damp, dark and shining where water has it)
const COLOUR = `
if (vLI.w > 0.0 && lDots(gl_FragCoord.xy) < vLI.w) discard;
{ vec3 col = looseColour(); float n = lN(vLW * 37.0), foot = 1.0 - smoothstep(0.002 * LOOSE_LOW, (0.016 + 0.03 * n) * LOOSE_LOW, vLF.x); col = mix(col, ${C('#4a4130')} * (0.55 + 0.7 * n), 0.7 * foot); col *= mix(0.42, 1.0, smoothstep(-0.012, 0.05 * LOOSE_LOW, vLF.x)) * vLU.w; col *= mix(1.0, 0.45, vLI.y); lGloss = max(lGloss * (0.4 + vLI.y), smoothstep(0.45, 1.0, vLI.y)); diffuseColor.rgb = col; }
`;
// (the shine of a wet stone or a leaf: a little of the sky, most where it is seen flat on; and the glint)
const SHINE = `
#if LOOSE_TIER > 0
{ vec3 v = normalize(vViewPosition); float f = pow(1.0 - clamp(dot(normal, v), 0.0, 1.0), 4.0); gl_FragColor.rgb += lGloss * (0.03 + 0.4 * f) * hemisphereLights[0].skyColor * 0.35; }
#endif
`;
// (over the finished colour, so it is the hologram's own blue whatever the hour and the eye's exposure)
const BAND = `
#ifdef LOOSE_GLINT
if (vLF.y > -8.0) { float b = exp(-vLF.y * vLF.y), rim = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 2.0), k = (b * (0.75 + rim) + rim * 0.22 * smoothstep(0.0, 0.3, b + 0.2)) * 1.5 * clamp((lGlintF - distance(vLW, lEyeF)) / 2.0, 0.0, 1.0); gl_FragColor.rgb = gl_FragColor.rgb * (1.0 - 0.25 * min(k, 1.0)) + mix(vec3(0.2, 0.62, 1.0), vec3(0.85, 0.97, 1.0), b) * k; }
#endif
`;
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('loosework.js: three.js writes its shader another way now (' + a + ')'); return s.replace(a, () => b); };
function dress(m, kind, U, { depth = false, tier = () => 1, glint = () => false } = {}) {
  const D = () => `#define LOOSE_${kind.toUpperCase()}\n#define LOOSE_LOW ${{ stone: '1.0', stick: '0.42', vine: '0.3' }[kind]}\n#define LOOSE_TIER ${tier()}\n` + (depth ? '#define LOOSE_DEPTH\n' : glint() ? '#define LOOSE_GLINT\n' : '');
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); const V = sh.vertexShader, F = sh.fragmentShader; let v = one(one(one(V, '#include <common>', '#include <common>\n' + D() + VERT), 'void main() {', 'void main() {\nlooseSet();'), '#include <begin_vertex>', 'vec3 transformed = lPos;'), f = one(F, '#include <common>', '#include <common>\n' + D() + FRAG);
    if (depth) f = one(f, '#include <map_fragment>', '#include <map_fragment>\nif (vLI.w > 0.0 && lDots(gl_FragCoord.xy) < vLI.w) discard;');
    else { v = one(v, '#include <beginnormal_vertex>', 'vec3 objectNormal = lNor;'); f = one(one(one(f, '#include <color_fragment>', '#include <color_fragment>\n' + COLOUR), '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#if LOOSE_TIER > 0\nnormal = lBump(-vViewPosition, normal, lRelief, faceDirection);\n#endif'), '#include <opaque_fragment>', '#include <opaque_fragment>\n' + SHINE); f = one(f, '#include <dithering_fragment>', '#include <dithering_fragment>\n' + BAND); }
    sh.vertexShader = v; sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'loose ' + kind + (depth ? 'D' : tier() + (glint() ? 'g' : '')); return m;
}
// (every shape of a kind in one picture of numbers: three rows a shape, a dot a corner: its place and how open it is; which way it faces and what part it is; what is drawn on it)
function picture(S) {
  const n = S.n, A = new Float32Array(n * S.list.length * 3 * 4); S.list.forEach((w, s) => { for (let i = 0; i < n; i++) { const o = (s * 3 * n + i) * 4, a = o + n * 4, b = a + n * 4; for (let c = 0; c < 3; c++) { A[o + c] = w.pos[i * 3 + c]; A[a + c] = w.nor[i * 3 + c]; } A[o + 3] = w.ao[i]; A[a + 3] = w.part[i]; A[b] = w.uv[i * 2]; A[b + 1] = w.uv[i * 2 + 1]; } });
  const t = new THREE.DataTexture(A, n, S.list.length * 3, THREE.RGBAFormat, THREE.FloatType); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
// THE SPARK that stands over a thing as the band goes by, so it is found over the ferns and the grass: a small star of so many dots, all of them in one draw. It is tried against what is
// before it as if it stood THROUGH metres nearer: leaves close over the thing do not hide it, an animal, a trunk or a wall farther before it does
const THROUGH = 2;
const sparkMaterial = (U) => new THREE.ShaderMaterial({ uniforms: { lEye: U.lEye, lClock: U.lClock, lGlint: U.lGlint, lPx: { value: 0.001 } }, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, toneMapped: false, fog: false,
  vertexShader: `attribute vec4 sAt; attribute float sBeat; uniform vec3 lEye; uniform float lClock, lGlint, lPx; varying vec2 vU; varying float vK;
void main() { float d = distance(sAt.xyz, lEye), t = fract(lClock / ${GLINT.every.toFixed(2)} + sBeat) * ${GLINT.every.toFixed(2)}, q = (t - 0.5) * 4.2, s = exp(-q * q); vK = s * clamp((lGlint - d) / 2.0, 0.0, 1.0); vU = position.xy * 2.0; vec4 e = viewMatrix * vec4(sAt.xyz + vec3(0.0, 0.1 + sAt.w * 0.16, 0.0), 1.0);
  float a = 0.5 * (t - 0.5), z = vK > 0.02 ? -e.z * lPx * (${GLINT.px[0].toFixed(1)} + ${GLINT.px[1].toFixed(1)} * clamp(1.0 - d / 8.0, 0.0, 1.0)) * (0.55 + 0.45 * s) : 0.0; e.xy += mat2(cos(a), sin(a), -sin(a), cos(a)) * position.xy * z; gl_Position = projectionMatrix * e;
  float far = length(e.xyz); vec4 n = projectionMatrix * vec4(e.xyz * (1.0 - min(${THROUGH.toFixed(1)}, 0.6 * far) / max(far, 0.001)), 1.0); gl_Position.z = n.z / n.w * gl_Position.w; }`,
  fragmentShader: `varying vec2 vU; varying float vK; void main() { vec2 a = abs(vU); float d = length(vU), core = exp(-d * d * 60.0), arm = exp(-a.y * 42.0) * pow(max(0.0, 1.0 - a.x), 3.0) + exp(-a.x * 42.0) * pow(max(0.0, 1.0 - a.y), 3.0), halo = exp(-d * d * 7.0) * 0.16 * smoothstep(1.0, 0.7, d), k = (core * 1.2 + arm * 0.9 + halo) * vK; gl_FragColor = vec4(mix(vec3(0.25, 0.66, 1.0), vec3(1.0), clamp(core + arm * 0.5, 0.0, 1.0)) * k, k * 0.35); }` });
// THE SHADE UNDER A THING where it meets the ground, which no sun's shadow gives it in a wood: a soft dark patch on the ground, all of them in one draw
const shadeMaterial = (U) => new THREE.ShaderMaterial({ uniforms: { lEye: U.lEye, lRise: U.lRise }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, toneMapped: false, fog: false,
  vertexShader: `attribute vec4 sAt, sHow; attribute vec2 sSlope; uniform vec3 lEye; uniform vec2 lRise; varying vec2 vU; varying float vK; void main() { vU = position.xy * 2.0; vec2 p = position.xy * sHow.xy, w = vec2(p.x * sHow.z + p.y * sHow.w, -p.x * sHow.w + p.y * sHow.z); float d = distance(sAt.xyz, lEye); vK = sAt.w * (1.0 - smoothstep(lRise.x * 0.7, lRise.y * 0.8, d)); gl_Position = projectionMatrix * viewMatrix * vec4(sAt.x + w.x, sAt.y + 0.006 + dot(sSlope, w), sAt.z + w.y, 1.0); }`,
  fragmentShader: `varying vec2 vU; varying float vK; void main() { float d = length(vU), a = vK * (1.0 - smoothstep(0.25, 1.0, d)); if (a < 0.004) discard; gl_FragColor = vec4(0.0, 0.0, 0.0, a); }` });
const SHADE = { stone: [1.75, 1.5, 0.75], stick: [1.15, 0.24, 0.6], vine: [0, 0, 0.34] };          // (how long and how wide its patch is, against the thing's own length, and how dark; a vine's goes under its coil: looseshape.js heart)
class Shades {
  constructor(U, holder) { this.material = shadeMaterial(U); this.holder = holder; this.mesh = null; this.room = 0; }
  fill(list) {
    const n = list.length; if (!this.mesh || n > this.room) { const g = new THREE.InstancedBufferGeometry(), room = (this.room = Math.max(64, Math.ceil(n * 1.5))); g.setIndex([0, 2, 1, 0, 3, 2]); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); for (const [k, w] of [['sAt', 4], ['sHow', 4], ['sSlope', 2]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
      if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { const m = (this.mesh = new THREE.Mesh(g, this.material)); m.name = 'loose shade'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = -1; m.userData.look = 'loose'; this.holder.add(m); } }
    const g = this.mesh.geometry, A = g.attributes; list.forEach(({ t, pose: O }, i) => { let [l, w, k] = SHADE[t.kind], x = 0, z = 0; const c = Math.cos(t.turn), s = Math.sin(t.turn); if (!l) { const H = shapesOf(t.kind, 1).list[t.shape]; l = w = H.round * 2.7; x = (H.heart[0] * c + H.heart[1] * s) * t.size; z = (H.heart[1] * c - H.heart[0] * s) * t.size; } A.sAt.array.set([t.x + x, O.ground[0] + O.ground[1] * x + O.ground[2] * z, t.z + z, k], i * 4); A.sHow.array.set([t.size * l, t.size * w, c, s], i * 4); A.sSlope.array.set([O.ground[1], O.ground[2]], i * 2); }); for (const k of ['sAt', 'sHow', 'sSlope']) A[k].needsUpdate = true; g.instanceCount = n; this.mesh.visible = n > 0;
  }
}
class Sparks {
  constructor(U, holder) { this.material = sparkMaterial(U); this.holder = holder; this.mesh = null; this.room = 0; }
  fill(list, on) {
    if (!on) { if (this.mesh) this.mesh.visible = false; return; } const n = list.length; if (!this.mesh || n > this.room) { const g = new THREE.InstancedBufferGeometry(), room = (this.room = Math.max(32, Math.ceil(n * 1.5))); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); for (const [k, w] of [['sAt', 4], ['sBeat', 1]]) { const a = new THREE.InstancedBufferAttribute(new Float32Array(room * w), w); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); }
      if (this.mesh) { this.mesh.geometry.dispose(); this.mesh.geometry = g; } else { const m = (this.mesh = new THREE.Mesh(g, this.material)); m.name = 'loose sparks'; m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 64; m.userData.look = 'loose'; this.holder.add(m); } }
    const g = this.mesh.geometry; list.forEach(({ t, pose }, i) => { g.attributes.sAt.array.set([t.x, pose.y, t.z, t.size], i * 4); g.attributes.sBeat.array[i] = beatOf(t); }); g.attributes.sAt.needsUpdate = g.attributes.sBeat.needsUpdate = true; g.instanceCount = n; this.mesh.visible = n > 0;
  }
}
const beatOf = (t) => (t.seed * 7.13 + (t.n % 997) * 0.618) % 1;          // (each in its own time: no two go together)
// ---- a kind's one draw ----
const PARTS = { lAt: 4, lTurn: 4, lWhat: 4, lHow: 4, lFoot: 3, lGoing: 2 };
class Heap {
  constructor(kind, U, holder, { fine, tier, glint }) {
    this.kind = kind; this.room = 0; this.count = 0; this.list = []; this.holder = holder; this.own = { ...U, lShapes: { value: null } }; this.mesh = null; this.fine = -1;
    const m = (this.material = dress(new THREE.MeshLambertMaterial({ side: kind === 'vine' ? THREE.DoubleSide : THREE.FrontSide }), kind, this.own, { tier, glint })); m.userData.program = 'loose ' + kind; wetThing(m, 0.36); this.deep = dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), kind, this.own, { depth: true, tier }); this.setFine(fine);
  }
  setFine(f) { if (f === this.fine) return; this.fine = f; const S = (this.shapes = shapesOf(this.kind, f)); if (this.own.lShapes.value) this.own.lShapes.value.dispose(); this.own.lShapes.value = picture(S); this.make(Math.max(32, this.room)); }
  make(room) {
    const g = new THREE.InstancedBufferGeometry(), S = this.shapes, old = this.mesh; g.setIndex(new THREE.BufferAttribute(S.idx, 1)); g.setAttribute('position', new THREE.BufferAttribute(S.list[0].pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(S.list[0].nor, 3));
    for (const k in PARTS) { const a = new Float32Array(room * PARTS[k]); if (old && old.geometry.attributes[k].array.length <= a.length) a.set(old.geometry.attributes[k].array); const at = new THREE.InstancedBufferAttribute(a, PARTS[k]); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, at); }
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6); g.instanceCount = this.count; if (old) { old.geometry.dispose(); old.geometry = g; } else { const m = (this.mesh = new THREE.Mesh(g, this.material)); m.name = 'loose ' + this.kind; m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = this.deep; m.visible = false; m.userData.look = 'loose'; this.holder.add(m); } this.room = room;
  }
  // (what is to be drawn: [{ t (the thing), pose, going }])
  fill(list, how) { if (list.length > this.room) this.make(Math.ceil(list.length * 1.5)); const A = this.mesh.geometry.attributes; list.forEach((r, i) => { const { t, pose: O } = r; A.lAt.array.set([t.x, O.y, t.z, t.size], i * 4); A.lTurn.array.set(O.q, i * 4); A.lWhat.array.set([t.shape, t.seed, t.wet, t.moss], i * 4); A.lHow.array.set([O.drop, how(t), beatOf(t), 0], i * 4); A.lFoot.array.set([O.ground[0] - O.y, O.ground[1], O.ground[2]], i * 3); A.lGoing.array.set(r.going || [0, -1], i * 2); }); this.list = list; this.count = this.mesh.geometry.instanceCount = list.length; this.mesh.visible = list.length > 0; for (const k in PARTS) A[k].needsUpdate = true; }
  get tris() { return this.count * this.shapes.idx.length / 3; }
  dispose() { this.holder.remove(this.mesh); this.mesh.geometry.dispose(); this.material.dispose(); this.deep.dispose(); this.own.lShapes.value.dispose(); }
}

export function makeLoosework({ L, land, group, renderer, loose, store, heightAt, barred = () => false, reach = 26, fine = 1, tier = 'normal', glint = false, glintFar = GLINT.far }) {
  const holder = new THREE.Group(); holder.name = 'loose things'; group.add(holder); let T = tier === 'potato' ? 0 : 1, G = !!glint, on = true, R = reach, clock = 1, at = null, laid = []; const noise = noiseOf(L), going = new Map(), held = new Set(), poses = new Map();
  const blank = () => { const t = new THREE.DataTexture(new Uint8Array([85, 85, 85, 128]), 1, 1); t.needsUpdate = true; return { value: t }; }, look = land.look ? land.look.uniforms : { tStrata: blank(), tNoise: blank(), tDirt: blank() };
  const U = { lEye: { value: new THREE.Vector3() }, lRise: { value: new THREE.Vector2(R * GRASS_RISE[0], R * GRASS_RISE[1]) }, lClock: { value: clock }, lGlint: { value: glintFar }, tStrata: look.tStrata, tNoise: look.tNoise, tDirt: look.tDirt, lWoodA: { value: WOODS.map((k) => lin(BARK[k][0]).lerp(lin(PALED[0]), PALER)) }, lWoodB: { value: WOODS.map((k) => lin(BARK[k][1]).lerp(lin(PALED[1]), PALER)) } }; U.lEyeF = U.lEye; U.lGlintF = U.lGlint;
  const heaps = Object.fromEntries(KINDS3.map((k) => { const h = new Heap(k, U, holder, { fine, tier: () => T, glint: () => G }); land.water.seen(h.material); return [k, h]; })), sparks = new Sparks(U, holder), shades = new Shades(U, holder), V2 = new THREE.Vector2();
  const pose = (t) => { let p = poses.get(t.id); if (!p) poses.set(t.id, (p = poseOf(t, heightAt))); return p; }, gone = (t) => store.taken(t.kind, t.n) >= 0, how = { stone: (t) => noise(t.x, t.z, heightAt(t.x, t.z)), stick: (t) => Math.max(0, WOODS.indexOf(t.of)), vine: () => 0 };
  // LAID OUT ROUND THE EYE, before any of it can show. (back: one that was gone and is not any longer, where it would be seen come: kept back till nobody is by. barred: something built stands there now; what lay there already and is in sight stays till you have gone)
  function lay(e, fresh) {
    const list = { stone: [], stick: [], vine: [] }, far = R * GRASS_LAY, was = new Set(laid), here = new Set(laid.map((r) => r.t.id)); laid = []; if (poses.size > 6000) poses.clear();
    if (e.y - heightAt(e.x, e.z) < far) loose.each(e.x, e.z, far, (t) => { const b = going.get(t.id); if (!b && !laysOut(held, t.id, { gone: gone(t), here: here.has(t.id), barred: !here.has(t.id) && barred(t), near: Math.hypot(t.x - e.x, t.z - e.z) < R * GRASS_RISE[1] })) return; const r = b || { t, pose: pose(t), going: null }; list[t.kind].push(r); laid.push(r); });
    for (const k of KINDS3) heaps[k].fill(list[k], how[k]); shades.fill(laid.filter((r) => !r.going)); sparks.fill(G ? laid.filter((r) => !r.going && Math.hypot(r.t.x - e.x, r.t.z - e.z) < U.lGlint.value + R * GRASS_STEP + 1) : [], G); at = { x: e.x, z: e.z, y: e.y }; return was;
  }
  const W = {
    holder, loose, heaps, get at() { return at; }, get reach() { return R; }, get rise() { return U.lRise.value; }, get glint() { return G; }, get laid() { return laid; }, get clock() { return clock; },
    update(dt, camera) {
      const e = camera.position; clock += Math.max(0, Math.min(0.1, dt)); U.lClock.value = clock; U.lEye.value.copy(e); if (!on) return; if (G) sparks.material.uniforms.lPx.value = Math.tan((camera.fov || 50) * Math.PI / 360) * 2 / (renderer.getSize(V2).y || 720);
      for (const [id, r] of going) if (clock > r.going[0] + r.going[1] + 0.05) { going.delete(id); r.done(); at = null; } if (!at || Math.hypot(e.x - at.x, e.y - at.y, e.z - at.z) > R * GRASS_STEP) lay(e);
    },
    // what lies within r metres of a spot, nearest first: { id, kind, x, y, z, size, turn, shape, of, wet, high (its top over the ground) }
    near(x, z, r) { return loose.near(x, z, r, { taken: (kind, n) => store.taken(kind, n) >= 0 }).filter((t) => !held.has(t.id)).map((t) => { const p = pose(t); return { id: t.id, kind: t.kind, x: t.x, y: p.ground[0], z: t.z, size: t.size, turn: t.turn, shape: t.shape, of: t.of || null, wet: t.wet, high: p.high }; }); },
    // the thing itself, as it lies: looseshape.js shapeOf
    shape(id) { const t = loose.thing(id); return t && { id, kind: t.kind, size: t.size, ...shapeOf(t, heightAt, 1) }; },
    take(id, { secs = TAKE } = {}) {
      const kind = looseKind(id), t = kind && loose.thing(id); if (!t || gone(t) || held.has(id)) return null; const S = W.shape(id); store.take(kind, t.n); const r = laid.find((q) => q.t.id === id);
      const h = { ...S, x: t.x, z: t.z, turn: t.turn, of: t.of || null }; h.gone = new Promise((go) => { if (!r || !(secs > 0)) { at = null; go(h); return; } r.going = [clock, secs]; r.done = () => go(h); going.set(id, r); at = null; }); return h;
    },
    setGlint(v) { v = !!v; if (v === G) return; G = v; at = null; for (const k of KINDS3) heaps[k].material.needsUpdate = true; }, setGlintFar(m) { U.lGlint.value = m; at = null; },
    setReach(m) { if (m === R) return; R = m; U.lRise.value.set(R * GRASS_RISE[0], R * GRASS_RISE[1]); at = null; }, setFine(f) { for (const k of KINDS3) heaps[k].setFine(f); }, setTier(t) { const k = t === 'potato' ? 0 : 1; if (k === T) return; T = k; for (const q of KINDS3) heaps[q].material.needsUpdate = true; },
    // (the ground drawn at another fineness, or another table: everything seated and laid out anew)
    seat() { poses.clear(); at = null; }, relay() { at = null; }, show(v) { on = v; holder.visible = v; },
    get stats() { return { drawn: laid.length, tris: KINDS3.reduce((s, k) => s + heaps[k].tris, 0), draws: KINDS3.filter((k) => heaps[k].count).length + (laid.length ? 1 : 0) + (sparks.mesh && sparks.mesh.visible ? 1 : 0) }; },
    dispose() { for (const k of KINDS3) heaps[k].dispose(); if (sparks.mesh) sparks.mesh.geometry.dispose(); sparks.material.dispose(); if (shades.mesh) shades.mesh.geometry.dispose(); shades.material.dispose(); group.remove(holder); },
  };
  return W;
}
