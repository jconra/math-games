// THE GROUND'S PICTURE: the land of src/planet/land.js drawn cheaply enough for a phone, however far it is seen.
//
// THE MESH is one small square grid drawn many times over in one draw (instanced), each copy a square patch of
// the ground: small patches close to the camera and bigger ones further off, every size twice the last (a patch
// is split in four when the camera is near enough). The grid's corners are lifted to the land's height on the
// graphics card, from the heights themselves (a float picture of them, with smaller copies for the far patches).
// Where one size of patch meets the next, every other corner of the smaller ones slides over onto its neighbour,
// so the two meet without a gap and nothing jumps as you fly (the "continuous distance-dependent level of detail"
// way, after Strugar 2010). The ground is curved down out of sight with distance (a planet's curve, drawn: the heights
// the game reads, land.heightAt, are not curved), so it ends at a horizon instead of an edge.
//
// THE LIGHT is worked out once, on the graphics card, into a picture laid over the whole ground (the light pass):
// how much of the sun each spot sees past the land toward the sun (the long shadows of a low sun), and how much of
// the sky it sees (darker in hollows and crater bowls). The sun does not move.
//
// THE COLOUR per pixel: the ground's own picture (which way it faces, how rocky and bright: land.NM), what grows on
// it, a fine grain so close up it is not smooth, the sun and the sky's light, and with air the haze, the colour of
// the sky behind (src/planet/cloudSky.js skyAt), so far hills melt into it.
//
//   const g = makeGround({ renderer, land, look, quality })    look: from src/planet/planet.js (colours, sun, air)
//   g.mesh (add it to the scene); g.update(camera) each frame (which patches, and where the camera is)
//   g.U (the shader's settings, shared with the cover's), g.stats { patches, tris, lightMs, bytes }
import * as THREE from 'three';
import { SKY_GLSL } from './cloudSky.js';
import { GRIT, gritData, CRACKS, crackData } from './grit.js';
import { lookOff, groundOf, GRAIN0 } from './kinds.js';
import { takesShadows, makeShadowPicture, SHADOW_PIC, SHADOW_READ_GLSL } from './groundshadow.js';

// the patches: the smallest is SIZE0 metres across; a patch of level L is SIZE0 * 2^L and is drawn while the camera is
// within RANGE times its size (a bigger one beyond). RANGE and MORPH keep every meeting of two sizes gap-free (see the
// note in select()); LEVELS is how many sizes, the biggest 8 km across.
const SIZE0 = 32, RANGE = 3.6, MORPH = 0.85, LEVELS = 9;
// a planet's curve: how far the ground drops below level at a distance d is d^2 / (2 * CURVE) (metres)
export const CURVE = 18000;

// the heights as a float picture, with its smaller copies (each sample of the next the mean of four), read exactly
function heightTexture(land) {
  const { N, H } = land, mips = [];
  let src = H, n = N;
  for (;;) {
    mips.push({ data: src, width: n, height: n });
    if (n === 1) break;
    const m = n / 2, dst = new Float32Array(m * m);
    for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const a = 2 * j * n + 2 * i; dst[j * m + i] = (src[a] + src[a + 1] + src[a + n] + src[a + n + 1]) * 0.25; }
    src = dst; n = m;
  }
  const t = new THREE.DataTexture(H, N, N, THREE.RedFormat, THREE.FloatType);
  t.mipmaps = mips; t.generateMipmaps = false;
  t.minFilter = THREE.NearestMipmapNearestFilter; t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
}
function byteTexture(data, N, aniso) {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
// a small picture of fine grain that repeats: x and z of a bumpy surface's facing (R, G), and two speckles (B, A)
function detailTexture(aniso) {
  const S = 256, data = new Uint8Array(S * S * 4), h = new Float32Array(S * S);
  // (gradient noise, made here so this file needs nothing else: three layers, repeating across the picture)
  const layer = (cells, seed) => {
    let s = seed; const R = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
    const g = Array.from({ length: cells * cells }, () => { const a = R() * 6.2832; return [Math.cos(a), Math.sin(a)]; });
    return (u, v) => {
      const x = u * cells, y = v * cells, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, w = (a) => ((a % cells) + cells) % cells;
      const d = (a, b, ox, oy) => { const q = g[w(j + b) * cells + w(i + a)]; return q[0] * (fx - ox) + q[1] * (fy - oy); };
      const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
      const top = d(0, 0, 0, 0) + (d(1, 0, 1, 0) - d(0, 0, 0, 0)) * sx, bot = d(0, 1, 0, 1) + (d(1, 1, 1, 1) - d(0, 1, 0, 1)) * sx;
      return top + (bot - top) * sy;
    };
  };
  const a = layer(8, 11), b = layer(16, 23), c = layer(32, 37), e = layer(64, 51), f = layer(24, 61);
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const u = i / S, v = j / S; h[j * S + i] = a(u, v) * 0.5 + b(u, v) * 0.3 + c(u, v) * 0.2 + e(u, v) * 0.1; }
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const k = j * S + i, dx = h[j * S + ((i + 1) % S)] - h[j * S + ((i + S - 1) % S)], dz = h[((j + 1) % S) * S + i] - h[((j + S - 1) % S) * S + i];
    const u = i / S, v = j / S;
    data[k * 4] = Math.max(0, Math.min(255, 128 - dx * 900)); data[k * 4 + 1] = Math.max(0, Math.min(255, 128 - dz * 900));
    data[k * 4 + 2] = Math.max(0, Math.min(255, 128 + h[k] * 300)); data[k * 4 + 3] = Math.max(0, Math.min(255, 128 + f(u, v) * 170 + e(u, v) * 90));
  }
  return byteTexture(data, S, aniso);
}

// the ground underfoot's picture: made once, kept for every planet after
let gritKept = null;
// each world's turn and size of the grain: [cos, sin, size of the bigger layer, size of the finer], from its seed
// (times the world's own size: PLANETS 3)
const gritTurn = (seed, size = 1) => { const a = ((seed * 2654435761) >>> 0) / 4294967296 * Math.PI * 2, b = ((seed * 40503 + 17) % 1000) / 1000; return new THREE.Vector4(Math.cos(a), Math.sin(a), (0.75 + 0.6 * b) * size, (0.8 + 0.5 * ((seed * 7919) % 1000) / 1000) * size); };
const gritPicture = () => gritKept || (gritKept = gritData(GRIT.size));
// THE DRY BEDS' CRACKED MUD (PLANETS 3, src/planet/grit.js crackData): made once, kept; laid at three sizes: the net
// seen from a little way off and from the air on every level, the plates at her feet (20 to 40 cm) and a second size of
// them turned against the first (on high only), so it never repeats in a pattern you can see
// (the net's plates about 2 m across, coming in from 8 m off, its look-up wandered a few metres by a slow wave so its
// repeat every `net` metres does not show: the game's maker of the bed seen from 60 m up, 2026-12-01, "the cracked mud
// texture needs to be repeated more. The cracks are much to big in that screenshot"; they were 8 to 18 m)
// (and close by, the way the mud faces (the picture's B and A: src/planet/grit.js crackData) bends the bed's facing by
// `bend`, so the plates' lips catch the planet's own sun and the cracks read as sunk in: the game's maker, 2026-12-01, of a
// normal map for the cracked mud only, "Yes please"; no extra look-up, the picture 1.4 MB with its mips, was 0.7)
let cracksKept = null;
// the water's wet bank: how much darker (PLANETS 3 ruling 8)
export const WET_LOOK = { dark: 0.3 };
// HARD ROCK on the canyons (src/planet/shapes.js RAISED.cap): how much the rock is lit by the land's own facets, how
// much less of the grain's bumps it takes, and how steep it must be (its facing's up, from 0.8 at 37 degrees to 0.6 at 53
// degrees: all of it from there on)
export const HARD_LOOK = { facets: 0.85, bumps: 0.6, steep: [0.6, 0.8] };
export const BED_LOOK = { near: [3.4, 5.1], net: 24, nearFar: [12, 45], netK: 0.65, netFrom: [8, 40], netWander: 3, flat: 0.85, rim: 0.12, bend: 1.6 };
const crackPicture = () => cracksKept || (cracksKept = crackData(CRACKS.size));
function crackTexture(aniso) {
  const t = new THREE.DataTexture(crackPicture(), CRACKS.size, CRACKS.size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.needsUpdate = true;
  return t;
}
function maskTexture(MK, N) {
  const t = new THREE.DataTexture(MK, N, N, THREE.RedFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

// ── THE HAZE, shared with what stands on the ground (src/planet/cover.js) ───────────────────────────────────────
// thick near the ground and thinning with height (halving every uHazeH * 0.69 metres up), so far hills fade into the
// sky but the ground below stays clear from high up: how much of the sky's colour is between a point and the camera.
// Below the landing place's height it is no thicker than there (it grew without end downhill, and lay in the valleys as
// flat pools of the sky's colour that two critics read as spilled paint)
// how much bare rock (and on the meadows, bare earth: uBare) is mottled at every distance
const ROCK_MOTTLE = 0.8;
// how much of the sky's colour the farthest ground takes (with air: the moon has none)
export const HORIZON_HAZE = 0.75;
// (and over how far it comes in, in lengths of the way to the horizon: from HORIZON_FROM of it, a little at a time, the
// whole of it by HORIZON_FULL times it; at 0.45 of the way, hills a short walk off were washed out to flat pale cut-outs
// (round 3's critics); from 0.85 to 1.0 of it far slopes took the whole of it over 50 m, a pale band with a ruled edge)
export const HORIZON_FROM = 0.6, HORIZON_FULL = 3.0;
export const HAZE_GLSL = /* glsl */`
uniform float uHaze, uHazeH, uHazeBase;
float hazeAmt(vec3 eye, vec3 p) {
  float d = distance(eye, p), k = 1.0 / uHazeH, h0 = max(eye.y - uHazeBase, 0.0), dh = max(p.y - uHazeBase, 0.0) - h0;
  float od = abs(dh) < 1.0 ? exp(-k * h0) : (exp(-k * h0) - exp(-k * (h0 + dh))) / (k * dh);
  return 1.0 - exp(-uHaze * d * od);
}
// (the ground's own, not what stands on it: seen standing on it, the far land melts into the sky with distance rather
// than ending in a ruled line; gone by the time the eye is a few metres up, so from the ship the land is as it was, and
// the trees in the middle distance never fade to pale ghosts)
// (by distance alone, slowly: a mesa or a spire a few hundred metres off takes a little of it all over, the land past
// it more. Not by how high a point stands as she sees it: cut off a couple of degrees over the horizon, it washed far
// mesas, spires and slopes pale up to a ruler-straight line at one height across the whole screen)
float horizonAmt(vec3 eye, vec3 p) {
  float h0 = max(eye.y - uHazeBase, 0.0), edge = sqrt(2.0 * ${CURVE.toFixed(1)} * (h0 + 1.5));
  return ${HORIZON_HAZE.toFixed(2)} * smoothstep(${HORIZON_FROM.toFixed(2)}, ${HORIZON_FULL.toFixed(2)}, distance(eye, p) / edge) * (1.0 - smoothstep(4.0, 12.0, h0));
}
`;

// ── the heights, as both the mesh and the light pass read them ───────────────────────────────────────────────────
export const HEIGHT_GLSL = /* glsl */`
uniform highp sampler2D uH;
uniform float uN, uT, uP;
// the height at world (x, z), from the copy of the heights halved lod times, between its four nearest samples
float heightAt(vec2 w, float lod) {
  float s = exp2(lod);
  int n = int(uN) >> int(lod);
  vec2 q = ((w + 0.5 * uP) / uT - (s - 1.0) * 0.5) / s;
  vec2 f = floor(q); vec2 t = q - f; ivec2 i = ivec2(f), m = ivec2(n - 1); int l = int(lod);
  float a = texelFetch(uH, i & m, l).r, b = texelFetch(uH, (i + ivec2(1, 0)) & m, l).r;
  float c = texelFetch(uH, (i + ivec2(0, 1)) & m, l).r, d = texelFetch(uH, (i + ivec2(1, 1)) & m, l).r;
  return mix(mix(a, b, t.x), mix(c, d, t.x), t.y);
}`;

// ── THE LIGHT PASS ───────────────────────────────────────────────────────────────────────────────────────────────
const LIGHT_FRAG = /* glsl */`
${HEIGHT_GLSL}
uniform sampler2D uEX; uniform vec3 uSun; uniform float uLN, uMaxLod;
varying vec2 vUv;
void main() {
  // this texel's place on the ground
  vec2 w = (vUv * uLN - 0.5) * (uP / uLN) - 0.5 * uP + 0.5 * uT * (uN / uLN - 1.0);
  float h0 = heightAt(w, 0.0) + 0.25;
  // THE SUN: along the ground toward it, ever longer steps, the steepest rise of the land seen so far against the
  // sun's own height (its tangent): past it, in shadow; a soft edge either side
  vec2 dir = normalize(uSun.xz + vec2(1e-6)); float tanSun = uSun.y / max(length(uSun.xz), 1e-4), steepest = -1e9, d = uT * 0.75;
  for (int k = 0; k < 60; k++) {
    float lod = clamp(floor(log2(d / (uT * 6.0))), 0.0, uMaxLod);
    steepest = max(steepest, (heightAt(w + dir * d, lod) - h0) / d);
    d *= 1.13;
    if (d > 2200.0) break;
  }
  float sun = smoothstep(-0.06, 0.06, tanSun - steepest);
  // THE SKY: the land's horizon in eight directions, near and far; the more of the sky it hides, the darker
  float sky = 0.0;
  for (int a = 0; a < 8; a++) {
    float an = float(a) * 0.7854 + 0.39; vec2 r = vec2(cos(an), sin(an)); float st = 0.0, dd = 2.0;
    for (int k = 0; k < 7; k++) { st = max(st, (heightAt(w + r * dd, clamp(floor(log2(dd / (uT * 4.0))), 0.0, uMaxLod)) - h0 + 0.2) / dd); dd *= 2.1; }
    sky += 1.0 - st / sqrt(1.0 + st * st);
  }
  vec4 ex = texture2D(uEX, vUv);
  // (what grows, and how much the trees' crowns cover: land.EX)
  gl_FragColor = vec4(sun, sky / 8.0, ex.r, ex.b);
}`;
function lightPass(renderer, land, hTex, sunDir, size) {
  const t0 = performance.now(), { N } = land;
  const ex = byteTexture(land.EX, N, 1); ex.generateMipmaps = false; ex.minFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(size, size, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, generateMipmaps: true,
    minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
  const mat = new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: LIGHT_FRAG, depthTest: false, depthWrite: false,
    uniforms: { uH: { value: hTex }, uN: { value: N }, uT: { value: land.gap }, uP: { value: land.width }, uEX: { value: ex }, uSun: { value: sunDir.clone().normalize() }, uLN: { value: size }, uMaxLod: { value: Math.log2(N) - 1 } },
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(), cam = new THREE.Camera(); quad.frustumCulled = false; scene.add(quad);
  const was = renderer.getRenderTarget(), wasTone = renderer.toneMapping;
  renderer.setRenderTarget(rt); renderer.render(scene, cam); renderer.setRenderTarget(was);
  renderer.readRenderTargetPixels(rt, 0, 0, 1, 1, new Uint8Array(4));   // (waits for the card, for the timing)
  renderer.toneMapping = wasTone;
  mat.dispose(); quad.geometry.dispose(); ex.dispose();
  rt.texture.anisotropy = 4;
  return { tex: rt.texture, rt, ms: Math.round(performance.now() - t0) };
}

// ── THE GROUND'S SHADER ──────────────────────────────────────────────────────────────────────────────────────────
const GROUND_VERT = /* glsl */`
${HEIGHT_GLSL}
attribute vec4 aNode;                       // a patch: its corner (x, z), its size, its level
uniform vec3 uCam; uniform float uCamUp, uGrid, uRange0, uMorph, uMip0, uCurve;
varying vec2 vXZ; varying vec3 vWorld; varying float vDist;
void main() {
  vec2 g = position.xz;                     // this corner on the grid: 0 .. uGrid each way
  float cell = aNode.z / uGrid, lod = aNode.w;
  vec2 w0 = aNode.xy + g * cell, dc = w0 - uCam.xz;
  // how far toward the next size this corner has slid, by its distance (the camera's height above the ground counts)
  float range = uRange0 * exp2(lod), start = range * (0.5 + 0.5 * uMorph);
  float k = clamp((sqrt(dot(dc, dc) + uCamUp * uCamUp) - start) / (range - start), 0.0, 1.0);
  vec2 w = aNode.xy + (g - fract(g * 0.5) * 2.0 * k) * cell;
  float m0 = max(0.0, lod + uMip0), m1 = max(0.0, lod + 1.0 + uMip0);
  float h = heightAt(w, m0);
  if (m1 > m0) h = mix(h, heightAt(w, m1), k);
  vec2 dw = w - uCam.xz; float d2 = dot(dw, dw);
  vXZ = w; vWorld = vec3(w.x, h, w.y); vDist = sqrt(d2 + (uCam.y - h) * (uCam.y - h));
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, h - d2 * uCurve, w.y, 1.0);
}`;
const GROUND_FRAG = /* glsl */`
uniform sampler2D uNM, uL, uDetail, uEX, uShadow, uShadowSite, uShadowPeople, uGrit;
uniform vec4 uGritK, uGritTurn, uGrain; uniform float uGrainStretch, uGrainMottle;
#ifdef BASINS
uniform sampler2D uMK, uCracks; uniform vec3 uBed;
#endif
#ifdef WET
uniform sampler2D uMK;
#endif
const float SHADOW_SKY = ${SHADOW_PIC.sky.toFixed(2)};
const float SHADOW_SHADE = ${SHADOW_PIC.shade.toFixed(2)};
uniform vec4 uShadowBox, uShadowSiteBox, uShadowPeopleBox;
${SHADOW_READ_GLSL}
uniform float uN, uP;
uniform vec3 uSunDir, uSunCol, uAmbSky, uAmbGround, uDust, uRock, uBright, uDark, uGrass, uGrass2, uCanopy;
uniform float uAmbPow, uAir, uFine, uBands, uBandScale, uTreeFar, uBare;
varying vec2 vXZ; varying vec3 vWorld; varying float vDist;
#ifdef AIR
${SKY_GLSL}
${HAZE_GLSL}
#endif
void main() {
  vec2 uv = (vXZ + 0.5 * uP) / uP + 0.5 / uN;
  vec4 nm = texture2D(uNM, uv), L = texture2D(uL, uv);
  vec3 n = vec3(nm.r * 2.0 - 1.0, 0.0, nm.g * 2.0 - 1.0); n.y = sqrt(max(0.02, 1.0 - n.x * n.x - n.z * n.z));
  // the fine grain: bumps a few metres across fading out with distance, and finer ones close by
  // (EACH WORLD ITS OWN, PLANETS 3: the game's maker, "a couple of them have the same sand texture (different colors)":
  // its sizes, a stretch along a turn (long wind streaks, dunes from the air) and how strong its mottle is; the moon's
  // and Earth's as they were, uGrain (23, 4.3, cos 0, sin 0) and a stretch of 1)
  vec2 gq = vec2(uGrain.z * vXZ.x + uGrain.w * vXZ.y, uGrain.z * vXZ.y - uGrain.w * vXZ.x) / vec2(uGrainStretch, 1.0);
  vec4 d1 = texture2D(uDetail, gq / uGrain.x), d2 = texture2D(uDetail, gq / uGrain.y);
  // (laid on from above, so on steep faces it would smear downward: there it fades out)
  float flatK = smoothstep(0.45, 0.8, n.y);
  #ifdef HARD
  // HARD ROCK (the canyons' mesas, spires and cliffs; the game's maker, 2026-12-01: "They look pretty soft and I think they
  // should look more like hard rock"): the rock lit by the land's own facets, crisp at every edge, not smoothed over them
  // (src/planet/shapes.js RAISED.cap), and less of the grain's soft bumps on it; on its steep faces only (a gentle rocky
  // top lit by its facets showed the ground's triangles)
  float hardK = smoothstep(0.15, 0.85, nm.b) * (1.0 - smoothstep(${HARD_LOOK.steep[0].toFixed(2)}, ${HARD_LOOK.steep[1].toFixed(2)}, n.y)) * ${HARD_LOOK.facets.toFixed(2)};
  { vec3 fn = normalize(cross(dFdy(vWorld), dFdx(vWorld))); fn *= sign(fn.y); n = normalize(mix(n, fn, hardK)); }
  #else
  float hardK = 0.0;
  #endif
  // THE DRY BEDS (PLANETS 3, src/planet/features.js basinMark): how much of a bed this is, its flakes ragged over the bank
  float mk = 0.0, bedK = 0.0;
  #ifdef BASINS
  mk = texture2D(uMK, uv).r;
  bedK = smoothstep(0.5, 0.78, mk + (d2.b - 0.5) * 0.3);
  flatK *= 1.0 - ${BED_LOOK.flat.toFixed(2)} * bedK;      // (dead flat: none of the land's grain bumps on it)
  #endif
  float nearA = (1.0 - smoothstep(40.0, 420.0, vDist)) * flatK, nearB = (1.0 - smoothstep(6.0, 70.0, vDist)) * uFine * flatK;
  float rock = smoothstep(0.15, 0.85, nm.b), tone = nm.a * 2.0 - 1.0, grow = L.b, wood = L.a;
  // THE CLIFFS' BANDS (a kind with bands: the canyons): layers of rock by this point's own height, about 25 m from one
  // to the next, a little wavy (a slow wave from the grain's picture, read once across the whole ground), the finer
  // ones fading with distance
  // (a kind whose bands are only its mesas' (the meadows): how much of a mesa's rock this is, land.EX's last channel)
  #ifdef BANDS_RAISED
  float bandK = texture2D(uEX, uv).a;
  #else
  float bandK = 1.0;
  #endif
  if (uBands > 0.0 && bandK > 0.0) {
    float wave = (texture2D(uDetail, vXZ / uP).b - 0.5) * 5.1;
    tone = clamp(tone + uBands * bandK * rock * (sin(vWorld.y * 0.25 * uBandScale + wave) * 0.45 + sin(vWorld.y * 0.9) * 0.15 * (1.0 - smoothstep(250.0, 700.0, vDist))), -1.0, 1.0);
  }
  n = normalize(n + (vec3(d1.r - 0.5, 0.0, d1.g - 0.5) * (0.22 + 0.5 * rock) * nearA + vec3(d2.r - 0.5, 0.0, d2.g - 0.5) * (0.18 + 0.4 * rock) * nearB) * (1.0 - ${HARD_LOOK.bumps.toFixed(2)} * hardK));
  vec3 base = mix(uDust, uRock, rock);
  base = tone > 0.0 ? mix(base, uBright, tone) : mix(base, uDark, -tone);
  base = mix(base, mix(uGrass, uGrass2, smoothstep(0.3, 0.7, d1.b)), grow * (1.0 - rock));
  base *= 0.9 + 0.2 * mix(0.5, d2.a, nearA) * (0.6 + 0.4 * rock);
  // (bare earth and rock mottled at every distance, in patches a few tens of metres across: plain, the meadows' bare
  // earth lay in the land seen from the ship as flat pools of one colour, D's lilac pools, two critics: "spilled paint")
  base *= mix(1.0, (0.7 + 0.55 * d1.b) * (0.85 + 0.3 * d1.a), max(rock, uBare * (1.0 - grow)) * ${ROCK_MOTTLE.toFixed(2)} * uGrainMottle * (0.2 + 0.8 * flatK));   // (little on steep faces: laid on from above, it combed into streaks down the slopes)
  #ifdef BASINS
  if (bedK > 0.001) {
    // the cracked mud: the net everywhere, the plates close by (two sizes turned against each other on high), the
    // world's own bed colour with the picture's light and dark, a pale rim just inside its edge
    vec2 r2 = vec2(uGritTurn.x * -0.3518 - uGritTurn.y * 0.9361, uGritTurn.y * -0.3518 + uGritTurn.x * 0.9361);
    mat2 t1 = mat2(uGritTurn.x, uGritTurn.y, -uGritTurn.y, uGritTurn.x), t2 = mat2(r2.x, r2.y, -r2.y, r2.x);
    vec4 cn = texture2D(uCracks, t2 * (vXZ + ${BED_LOOK.netWander.toFixed(1)} * sin(vXZ.yx * 0.043 + vec2(1.7, 0.4))) / ${BED_LOOK.net.toFixed(1)} + 0.21);
    float nearC = 1.0 - smoothstep(${BED_LOOK.nearFar[0].toFixed(1)}, ${BED_LOOK.nearFar[1].toFixed(1)}, vDist);
    vec4 c1 = texture2D(uCracks, t1 * vXZ / ${BED_LOOK.near[0].toFixed(2)});
    float sh = c1.r, tn = c1.g;
    // (which way the mud faces, the picture's B and A, turned back from the picture's way into the ground's own x and z)
    vec2 cs = (c1.ba - 0.5) * t1;
    #ifdef CRACKS_FINE
    vec4 c2 = texture2D(uCracks, t2 * vXZ / ${BED_LOOK.near[1].toFixed(2)} + 0.37);
    float pick = smoothstep(0.35, 0.65, d1.a);
    sh = mix(sh, c2.r, pick); tn = mix(tn, c2.g, pick); cs = mix(cs, (c2.ba - 0.5) * t2, pick);
    #endif
    // THE PLATES' FACING (the game's maker, 2026-12-01, of a normal for the cracked mud: "Yes please"): the land's own facing
    // there (dead flat) bent by the mud's, close by as the plates' look is (nearC), so a plate's curled lip catches a low sun
    // and a crack reads as sunk in; lit by the planet's own sun below, as all the ground is
    n = normalize(n - vec3(cs.x, 0.0, cs.y) * ${BED_LOOK.bend.toFixed(2)} * nearC * bedK);
    sh = mix(${CRACKS.mean.toFixed(3)}, sh, nearC) / ${CRACKS.mean.toFixed(3)};
    // (the net only from a little way off: close by, under the plates, its soft lines read as wheel tracks)
    sh *= mix(1.0, cn.r / ${CRACKS.mean.toFixed(3)}, ${BED_LOOK.netK.toFixed(2)} * smoothstep(${BED_LOOK.netFrom[0].toFixed(1)}, ${BED_LOOK.netFrom[1].toFixed(1)}, vDist));
    float rim = 1.0 - smoothstep(0.8, 0.97, mk);
    vec3 bed = uBed * sh * (0.9 + 0.4 * (mix(0.5, tn, nearC) - 0.5) + 0.2 * (cn.g - 0.5)) * (1.0 + ${BED_LOOK.rim.toFixed(2)} * rim);
    base = mix(base, bed, bedK);
  }
  #endif
  #ifdef WET
  // THE WATER'S WET BANK AND BED (PLANETS 3 ruling 8, src/planet/water.js): the ground darker over the last metres of
  // the shore (the lakes' mark, src/planet/features.js basinMark: 0 three metres out, 0.75 at the water's edge) and under
  // the water, ragged a little by the grain
  float wetK = smoothstep(0.3, 0.75, texture2D(uMK, uv).r + (d2.b - 0.5) * 0.2);
  base *= 1.0 - ${WET_LOOK.dark.toFixed(2)} * wetK;
  #endif
  #ifdef GRIT
  // THE GROUND UNDERFOOT (src/planet/grit.js): small stones, cracks, tufts and ripples, each kind its own, near the eye
  // only; two sizes of it turned against each other, and how much of each comes and goes over the ground (d1, d2)
  float nearG = (1.0 - smoothstep(${(GRIT.far * 0.45).toFixed(1)}, ${GRIT.far.toFixed(1)}, vDist)) * flatK * (1.0 - bedK);
  #ifndef AIR
  nearG *= 0.1 + 0.9 * L.r;      // (the moon's shade stays nearly black: no grain picked out in it)
  #endif
  if (nearG > 0.001) {
    // (each world its own: the grain turned and sized by the seed, so no two worlds' ripples lie alike; the second layer
    // turned 110.6 degrees further, off a right angle, so the two layers' repeats never line up: the review)
    vec2 r2 = vec2(uGritTurn.x * -0.3518 - uGritTurn.y * 0.9361, uGritTurn.y * -0.3518 + uGritTurn.x * 0.9361);
    mat2 t1 = mat2(uGritTurn.x, uGritTurn.y, -uGritTurn.y, uGritTurn.x), t2 = mat2(r2.x, r2.y, -r2.y, r2.x);
    vec4 g1 = texture2D(uGrit, t1 * vXZ / (${GRIT.scales[0].toFixed(2)} * uGritTurn.z));
    #ifdef GRIT_LITE
    vec4 g2 = vec4(0.0, 0.0, 0.0, 0.5);       // (one layer, no stones: on a phone's screen they read as polka dots)
    #else
    vec4 g2 = texture2D(uGrit, t2 * vXZ / (${GRIT.scales[1].toFixed(2)} * uGritTurn.w) + 0.37);
    #endif
    float loose = (1.0 - rock) * (1.0 - grow), patchA = smoothstep(0.3, 0.7, d2.b), patchB = smoothstep(0.35, 0.65, d1.a);
    // the stones: a shade apart from the ground, lit from one side, more on the rocky ground
    float st = max(g1.r * (0.35 + 0.65 * patchA), g2.r * (0.5 + 0.5 * patchB)), stK = uGritK.x * min(1.0, 0.45 + rock + 0.4 * patchB) * nearG;
    #ifdef GRIT_LITE
    stK = 0.0;
    #endif
    vec3 stone = mix(uRock, uDust, 0.35) * (0.6 + 0.8 * st);
    base = mix(base, stone, stK * smoothstep(0.0, 0.08, st));
    // the cracks: on the hard ground, thin and dark
    base *= 1.0 - 0.45 * g1.g * uGritK.y * (0.3 + 0.7 * rock) * (1.0 - grow) * patchB * nearG;
    // the tufts: where something grows, blades lighter and darker than the grass round them
    float tf = max(g1.b, g2.b * 0.8) * uGritK.z * (0.25 + 0.75 * grow) * nearG;
    base = mix(base, mix(uGrass2 * 0.55, uGrass * 1.45, g2.a), tf * 0.8);
    // the ripples: in loose sand and dust, a long gentle side and a short steep one, darker in the trough
    base *= 1.0 + 0.22 * (g1.a - 0.5) * uGritK.w * loose * (0.5 + 0.5 * patchA) * nearG;
  }
  #endif
  // THE WOODS (src/planet/trees.js): the ground under the trees in their shade; and past where the trees are drawn,
  // their crowns' colour, so a far wood is still a wood
  base *= 1.0 - 0.3 * wood;
  // (mottled about as finely as the crowns are: their colour measured from above matched the trees' own within 5%)
  base = mix(base, uCanopy * (0.75 + 0.5 * d1.b), wood * smoothstep(uTreeFar * 0.8, uTreeFar, length(vXZ - cameraPosition.xz)));
  float ndl = max(dot(n, uSunDir), 0.0);
  // THE SHADOWS of what stands on the ground (src/planet/groundshadow.js): the sun's light taken away there, as behind a
  // hill, and some of the sky's too where the sun reaches (in the land's own shade there is no second shadow)
  // (three pictures: the near one round the camera, the site's for the big things at any distance, the people's beyond
  // the near one; each spot the darker; each cut sharp at its caster's outline, so a shadow keeps its shape)
  float sh = 0.0, wn = 0.0;
  { vec2 su = (vXZ - uShadowBox.xy) / uShadowBox.z; float e = max(abs(su.x), abs(su.y));
    if (e < 1.0 && uShadowBox.w > 0.0) { wn = 1.0 - smoothstep(0.85, 1.0, e); sh = shadowRead(uShadow, su * 0.5 + 0.5) * wn; } }
  { vec2 su = (vXZ - uShadowPeopleBox.xy) / uShadowPeopleBox.z; float e = max(abs(su.x), abs(su.y));
    if (e < 1.0 && uShadowPeopleBox.w > 0.0) sh += shadowRead(uShadowPeople, su * 0.5 + 0.5) * (1.0 - smoothstep(0.9, 1.0, e)) * (1.0 - wn); }
  { vec2 su = (vXZ - uShadowSiteBox.xy) / uShadowSiteBox.z; float e = max(abs(su.x), abs(su.y));
    if (e < 1.0 && uShadowSiteBox.w > 0.0) sh = max(sh, shadowRead(uShadowSite, su * 0.5 + 0.5) * (1.0 - smoothstep(0.9, 1.0, e))); }
  sh = min(1.0, sh);
  // (the sky's part only where the sun reaches: in the land's own shade a shadow takes nothing, no second shadow; but
  // with no air the shade's faint light is all there is, and a shadow takes most of it, so hers is seen on the moon)
  #ifdef AIR
  float skyTake = SHADOW_SKY * L.r;
  #else
  float skyTake = mix(SHADOW_SHADE, SHADOW_SKY, L.r);
  #endif
  vec3 col = base * (uSunCol * ndl * L.r * (1.0 - sh) + mix(uAmbGround, uAmbSky, n.y * 0.5 + 0.5) * uAmbPow * L.g * (1.0 - skyTake * sh));
  #ifdef AIR
  // the haze: the sky behind, more of it the further off and the lower down
  col = mix(col, skyAt(cameraPosition, normalize(vWorld - cameraPosition)), max(hazeAmt(cameraPosition, vWorld), horizonAmt(cameraPosition, vWorld)));
  #endif
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// the planet's ground tiers, by the game's own quality names (src/station.js QUALITY: low, medium, high; the same three
// steps the other games call potato, normal and gaming):
//   grid: corners along a patch's side; light: the light picture's size; fine: the closest grain
export const GROUND_QUALITY = {
  low: { grid: 16, light: 512, fine: 0, aniso: 1 },
  medium: { grid: 24, light: 1024, fine: 1, aniso: 4 },
  high: { grid: 32, light: 1024, fine: 1, aniso: 8 },
};

export function makeGround({ renderer, land, look, quality = 'medium', sky = null }) {
  const Q = GROUND_QUALITY[quality] || GROUND_QUALITY.medium, G = Q.grid, t0 = performance.now();
  const aniso = Math.min(Q.aniso, renderer.capabilities.getMaxAnisotropy());
  const hTex = heightTexture(land), nmTex = byteTexture(land.NM, land.N, aniso), detail = detailTexture(aniso);
  // (the mesas' own bands, on a kind whose bands are only its mesas': the raised land's mark in land.EX)
  const bandsRaised = land.kind.bands === 'raised', exTex = bandsRaised ? byteTexture(land.EX, land.N, aniso) : null;
  // (the world's own ground underfoot and grain: src/planet/kinds.js groundOf; none on the moon and the two Earth worlds)
  const own = land.kind.air ? groundOf(land.seed, land.kind) : null, grain = (own && own.grain) || GRAIN0;
  // (the ground underfoot: made only on the level that draws it)
  // (and on the medium level, a phone's, one layer of it with no stones, when GRIT.medium says so: PLANETS 3 ruling 3,
  // only if it costs a phone's frame no more than 0.2 ms; only on the alien worlds, with a ground of their own: the moon
  // and the Earth worlds stay as they were on a phone)
  const gritLite = !!(own && Q.fine && quality === 'medium' && (GRIT.medium || globalThis.PLANET_GRIT_MEDIUM) && !lookOff('grit') && !lookOff('gritMedium'));
  const gritOn = !!(Q.fine && (quality === 'high' || gritLite) && !lookOff('grit')), grit = gritOn ? byteTexture(gritPicture(), GRIT.size, aniso) : null;
  const sunDir = new THREE.Vector3(...look.sun).normalize();
  const light = lightPass(renderer, land, hTex, sunDir, Math.min(Q.light, land.N));
  // (the beds' mark and the cracked mud: only on a world with beds; the second builder's lakes share the mark)
  const basins = !!(land.MK && land.basins && land.basins.some((b) => b.type === 'bed')), wet = !!(land.MK && land.lakes && land.lakes.length);
  const mkTex = land.MK ? maskTexture(land.MK, land.N) : null, crTex = basins ? crackTexture(aniso) : null;
  const col = (c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  const U = {
    uH: { value: hTex }, uN: { value: land.N }, uT: { value: land.gap }, uP: { value: land.width },
    uNM: { value: nmTex }, uL: { value: light.tex }, uDetail: { value: detail },
    uCam: { value: new THREE.Vector3() }, uCamUp: { value: 0 }, uGrid: { value: G }, uRange0: { value: SIZE0 * RANGE }, uMorph: { value: MORPH },
    // (which copy of the heights a level reads: its corners' gap against the samples' gap)
    uMip0: { value: Math.round(Math.log2(SIZE0 / G / land.gap)) }, uCurve: { value: 0.5 / CURVE },
    uSunDir: { value: sunDir }, uSunCol: { value: col(look.sunColor).multiplyScalar(look.sunPower) },
    uAmbSky: { value: col(look.ambient.sky) }, uAmbGround: { value: col(look.ambient.ground) }, uAmbPow: { value: look.ambient.power },
    uDust: { value: col(look.dust) }, uRock: { value: col(look.rock) }, uBright: { value: col(look.bright) }, uDark: { value: col(look.dark) },
    uGrass: { value: col(look.grass || look.dust) }, uGrass2: { value: col(look.grass2 || look.dust) },
    uAir: { value: look.air ? 1 : 0 }, uBare: { value: land.kind.id === 'meadow' ? 1 : 0 }, uFine: { value: Q.fine }, uBands: { value: land.kind.bands ? land.kind.bandsK || 1 : 0 }, uBandScale: { value: land.kind.bandScale || 1 }, uEX: { value: exTex },
    // (the woods' colour from afar and how far the trees themselves are drawn: set by src/planet/trees.js)
    uCanopy: { value: new THREE.Color(0, 0, 0) }, uTreeFar: { value: 1e9 },
    // (the ground underfoot, src/planet/grit.js: the kind's own stones, cracks, tufts and ripples)
    // (each world its own, PLANETS 3: src/planet/kinds.js MEADOW_WORLDS' ground; Earth's and the moon's the kind's)
    uGrit: { value: grit }, uGritK: { value: new THREE.Vector4(...((own && own.grit) || GRIT.kinds[land.kind.id] || GRIT.kinds.moon)) }, uGritTurn: { value: gritTurn(land.seed, own ? own.size : 1) },
    uMK: { value: mkTex }, uCracks: { value: crTex }, uBed: { value: col(look.bed || look.dust) },
    uGrain: { value: new THREE.Vector4(grain[0], grain[1], Math.cos(grain[3] * Math.PI / 180), Math.sin(grain[3] * Math.PI / 180)) }, uGrainStretch: { value: grain[2] }, uGrainMottle: { value: grain[4] },
    // (the haze as thick as the air says at the landing place's height, thinning above it)
    uHaze: { value: look.air ? look.air.haze : 0 }, uHazeH: { value: look.air ? look.air.thin || 450 : 450 }, uHazeBase: { value: land.landing.y },
  };
  // THE SHADOW PICTURE of what stands on the ground (src/planet/groundshadow.js)
  const shadows = makeShadowPicture({ renderer, ground: { U }, sunDir, quality });
  // (the light picture's sun read back once, for the people on foot: in the land's shade the sun is off them too)
  const LN = light.rt.width, sunPx = new Uint8Array(LN * LN * 4);
  try { renderer.readRenderTargetPixels(light.rt, 0, 0, LN, LN, sunPx); } catch (e) { sunPx.fill(255); }
  const sunAt = (x, z) => { const P = land.width, u = (x + 0.5 * P) / P + 0.5 / land.N, v = (z + 0.5 * P) / P + 0.5 / land.N, i = ((Math.floor(u * LN) % LN) + LN) % LN, j = ((Math.floor(v * LN) % LN) + LN) % LN; return sunPx[(j * LN + i) * 4] / 255; };
  sunAt.airless = !look.air;      // (src/planet/inside.js: the people's floor of light is the airless worlds')
  Object.assign(U, shadows.U);
  // (with air, the sky's own settings are shared, so the haze is the sky's colour exactly)
  if (look.air && sky && sky.uniforms) Object.assign(U, sky.uniforms);
  // (its spots of the picture marked as ground: the shadows are drawn there and only there, src/planet/groundshadow.js)
  const material = takesShadows(new THREE.ShaderMaterial({ vertexShader: GROUND_VERT, fragmentShader: GROUND_FRAG, uniforms: U, defines: { ...(look.air ? { AIR: 1 } : {}), ...(gritOn ? { GRIT: 1 } : {}), ...(gritLite ? { GRIT_LITE: 1 } : {}), ...(basins ? { BASINS: 1, ...(quality === 'high' ? { CRACKS_FINE: 1 } : {}) } : {}), ...(bandsRaised ? { BANDS_RAISED: 1 } : {}), ...(wet && !basins ? { WET: 1 } : {}), ...(land.kind.id === 'canyon' ? { HARD: 1 } : {}) } }));

  // the grid: (G + 1)^2 corners, x and z in grid steps
  const pos = new Float32Array((G + 1) * (G + 1) * 3), idx = [];
  for (let j = 0; j <= G; j++) for (let i = 0; i <= G; i++) { const k = (j * (G + 1) + i) * 3; pos[k] = i; pos[k + 2] = j; }
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) {
    const a = j * (G + 1) + i, b = a + 1, c = a + G + 1, d = c + 1;
    // (the square's diagonal alternates, so the slid corners fold the same way the bigger patch's do)
    if ((i + j) % 2 === 0) idx.push(a, c, b, b, c, d); else idx.push(a, c, d, a, d, b);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setIndex(idx);
  const MAX = 1200, nodes = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); nodes.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aNode', nodes); geo.instanceCount = 0;
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e9);
  const mesh = new THREE.Mesh(geo, material); mesh.frustumCulled = false; mesh.name = 'planet:ground';

  const stats = { patches: 0, tris: 0, lightMs: light.ms, buildMs: 0, grid: G, light: light.rt.width,
    bytes: { heights: land.N * land.N * 4 * 4 / 3, ground: land.N * land.N * 4 * 4 / 3, light: light.rt.width ** 2 * 4 * 4 / 3, grain: 256 * 256 * 4 * 4 / 3 } };

  // ── which patches to draw, each frame ──────────────────────────────────────────────────────────────────────────
  // A patch of level L is split in four while the camera is within RANGE times its size of it (distance counting the
  // camera's height above the ground); every corner slides fully onto the bigger patch's grid by RANGE times its size,
  // beginning at MORPH of the way out from the last size's reach. With RANGE 3.6 a patch is never beside one more
  // than one size bigger, and a bigger patch's corners along the line where it meets a smaller one never slide (they
  // are nearer than its own sliding begins), so the meeting has no gaps.
  const frustum = new THREE.Frustum(), M4 = new THREE.Matrix4(), box = new THREE.Box3();
  const span = land.maxH - land.minH;
  function select(camera, camUp) {
    const cx = camera.position.x, cz = camera.position.z, up2 = camUp * camUp, arr = nodes.array;
    M4.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse); frustum.setFromProjectionMatrix(M4);
    // how far the ground can be seen: to the horizon over the curve, and the highest land beyond it
    const seeFar = Math.min(16000, Math.sqrt(2 * CURVE * (Math.max(camUp, 2) + span)) + Math.sqrt(2 * CURVE * span) + 400);
    let n = 0, tris = 0;
    const dist = (x0, z0, s) => { const dx = Math.max(x0 - cx, 0, cx - x0 - s), dz = Math.max(z0 - cz, 0, cz - z0 - s); return Math.sqrt(dx * dx + dz * dz + up2); };
    const visit = (x0, z0, L) => {
      const s = SIZE0 * 2 ** L, d = dist(x0, z0, s);
      if (d > seeFar) return;
      // (its box, dropped by the curve as far as its far side)
      const far = Math.hypot(Math.max(Math.abs(x0 - cx), Math.abs(x0 + s - cx)), Math.max(Math.abs(z0 - cz), Math.abs(z0 + s - cz)));
      box.min.set(x0, land.minH - far * far * 0.5 / CURVE - 1, z0); box.max.set(x0 + s, land.maxH + 1, z0 + s);
      if (!frustum.intersectsBox(box)) return;
      if (L > 0 && d < SIZE0 * 2 ** (L - 1) * RANGE) { const h = s / 2; visit(x0, z0, L - 1); visit(x0 + h, z0, L - 1); visit(x0, z0 + h, L - 1); visit(x0 + h, z0 + h, L - 1); return; }
      if (n >= MAX) return;
      arr[n * 4] = x0; arr[n * 4 + 1] = z0; arr[n * 4 + 2] = s; arr[n * 4 + 3] = L; n++;
    };
    const top = LEVELS - 1, S = SIZE0 * 2 ** top, r = Math.ceil(seeFar / S);
    const bx = Math.floor(cx / S) * S, bz = Math.floor(cz / S) * S;
    for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) visit(bx + i * S, bz + j * S, top);
    geo.instanceCount = n; nodes.updateRange.offset = 0; nodes.updateRange.count = n * 4; nodes.needsUpdate = true;
    tris = n * G * G * 2;
    stats.patches = n; stats.tris = tris;
  }

  const update = (camera) => {
    const up = Math.max(0.5, camera.position.y - land.heightAt(camera.position.x, camera.position.z));
    U.uCam.value.copy(camera.position); U.uCamUp.value = up;
    select(camera, up);
  };
  stats.buildMs = Math.round(performance.now() - t0);
  return {
    mesh, U, stats, update, light, shadows, sunAt,
    dispose() { shadows.dispose(); if (grit) grit.dispose(); geo.dispose(); material.dispose(); hTex.dispose(); nmTex.dispose(); detail.dispose(); if (exTex) exTex.dispose(); if (mkTex) mkTex.dispose(); if (crTex) crTex.dispose(); light.rt.dispose(); },
  };
}
