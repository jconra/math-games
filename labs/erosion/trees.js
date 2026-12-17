// THE EROSION LAB'S TREES: the Flora Library's own Map-tier plants (labs/flora/lib: about 100 triangles a tree, textured,
// from the same recipes as every other tier), drawn here in plain WebGL2. There is no second plant system: each kind's
// mesh is grown by the library's own growPlant(recipe, { quality: 'map' }) and its leaf and bark pictures are painted by
// the library's own paintAtlas and paintBark (with the library's coverage-keeping mip chain). The library's Flora class
// is NOT used: it wraps those same arrays in three.js geometry, textures and a three.js material, and this lab has no
// three.js. What is written again here, and only this: the upload of the arrays, and a short shader that reads them the
// way the library's does (leaf: the picture's red is light and dark, green mixes the two leaf colours, blue brings in the
// third; bark: its strip of the bark picture; the corner's own shade) and lights them with the lab's sun, sky, baked
// shadow and haze. Left out against the library's shader: cards turning to face the viewer, light through leaves.
// THE WIND (FLORA 7): the library's own, lib/wind.js: the world's one wind (the Grass Lab's and Mathwood's waves) leans
// every tree, bush and grass tuft here the same way at the same place, along each plant's chain of stems as the library
// grows it (its bendA and bendB arrays), each stem swaying a little of its own and each leaf turning a little on its
// stalk; the gusts roll across the land as waves. o.time is the clock; o.wind = { dir, strength, gusts } if a page
// wants another wind than the library's start (WIND_START).
//   const F = makeFlora(G);   F.draw(list, kinds, d, o, sun, sky)   list: 4 numbers a tree (x m, z m, height m, a number
//   whose whole part mod 16 is its kind, an index into kinds); F.stats() -> { trees, drawn, triangles, calls, ready }
import { growPlant, cellsOf } from '../flora/lib/grow.js?v=50';
import { packCells, BARKS, BARK_SLOTS, BARK_WRAP_U } from '../flora/lib/cells.js?v=50';
import { paintAtlas, paintBark } from '../flora/lib/paint.js?v=50';
import { mipChain } from '../flora/lib/mips.js?v=46';
import { RECIPE } from '../flora/lib/recipes.js?v=49';
import { GRASS_PATCH, GRASS_HUE, GRASS_SHORT } from './grass.js?v=2';
import { WIND_ALL_GLSL, SWAY_GLSL, WIND_WAVES, WIND_START } from '../flora/lib/wind.js?v=46';

// (how far the trees reach: all of them to `near`, thinning to one in five by `far`, none beyond; the kept ones drawn larger)
export const FLORA_REACH = { near: { near: 500, far: 1400 }, normal: { near: 900, far: 2600 }, far: { near: 1500, far: 5000 } };

const VS = `#version 300 es
precision highp float;
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aNrm; layout(location = 2) in vec2 aUv;
layout(location = 3) in vec4 aColA; layout(location = 4) in vec4 aColB; layout(location = 5) in vec4 aColC; layout(location = 6) in vec4 aWind;
layout(location = 7) in vec4 iA;     // x m, z m, height m, its number
uniform sampler2D uLand, uLgt, uNrm; uniform float uL, uExag, uPerMetre, uNear, uFar, uDeep, uSit; uniform vec2 uBand; uniform mat4 uVP; uniform vec3 uEye, uSun;
layout(location = 8) in vec4 aBendA; layout(location = 9) in vec4 aBendB; layout(location = 10) in vec3 aCard;          // (the wind's chain and each leaf's middle, lib/grow.js)
${WIND_ALL_GLSL}
${SWAY_GLSL}
out vec3 vA; out vec3 vB; out vec3 vC; out vec4 vData; out vec2 vUv; out vec3 vN; out vec3 vW; out vec2 vSky; out float vSd; out float vTone; out float vUp;
void main() {
  float sd = fract(iA.w * 0.137) + fract(iA.w), a = sd * 6.2831, ca = cos(a), sa = sin(a);
  vec2 uv = iA.xy / uL + 0.5;
  int n = textureSize(uLand, 0).x; vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
  vec4 l00 = texelFetch(uLand, clamp(b, ivec2(0), hi), 0), l10 = texelFetch(uLand, clamp(b + ivec2(1, 0), ivec2(0), hi), 0);
  vec4 l01 = texelFetch(uLand, clamp(b + ivec2(0, 1), ivec2(0), hi), 0), l11 = texelFetch(uLand, clamp(b + ivec2(1, 1), ivec2(0), hi), 0);
  float h = mix(mix(l00.r + l00.g, l10.r + l10.g, f.x), mix(l01.r + l01.g, l11.r + l11.g, f.x), f.y);
  // (a tree on steep rock sits ON it: its foot set a little into the face and down, and it leans out from the face as
  // cliff trees do, the more the steeper)
  float cellM = uL / float(n); vec2 g = vec2((l10.r + l10.g + l11.r + l11.g) - (l00.r + l00.g + l01.r + l01.g), (l01.r + l01.g + l11.r + l11.g) - (l00.r + l00.g + l10.r + l10.g)) / (2.0 * cellM);
  float slope = length(g), steepF = smoothstep(0.7, 2.5, slope); vec2 outw = slope > 1e-4 ? -g / slope : vec2(0.0);
  // (uSit, "Clinging plants": the foot set further into the rock the bigger the plant, so no crown hangs clear of the face)
  float inF = uSit * 0.11 * iA.z * steepF;
  vec3 base = vec3(iA.x - outw.x * 0.7 * steepF - outw.x * inF, (h - 0.5 * steepF - uSit * 0.07 * iA.z * steepF) * uExag, iA.y - outw.y * 0.7 * steepF - outw.y * inF);
  // (by distance: every tree near, fewer and larger far, so the canopy stays closed; none beyond the reach)
  float dist = distance(uEye, base), keep = mix(1.0, 0.2, smoothstep(uNear, uFar, dist)) * step(dist, uFar * 1.05), mine = fract(iA.w * 7.31 + 0.37);
  if (mine > keep || dist < uBand.x || dist >= uBand.y) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float s = iA.z * uPerMetre * inversesqrt(max(keep, 0.2));
  vec3 p = vec3(ca * aPos.x - sa * aPos.z, aPos.y, sa * aPos.x + ca * aPos.z) * s;
  p.xz += outw * p.y * 0.42 * steepF;
  // (each patch of forest its own tone, each tree a little its own: old dark crowns, lighter new ones, the odd pale one)
  vec2 pc = floor(iA.xy / 95.0); float pt = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453);
  vTone = (0.62 + 0.42 * pt) * (0.8 + 0.4 * fract(iA.w * 3.17)) * (fract(iA.w * 11.3) < 0.04 ? 1.45 : 1.0);
  // (uDeep, "Deep greens": a whole patch darker on the side of the land turned from the sun, by the ground's own slope
  // under each tree, not card by card)
  if (uDeep > 0.0) { vec3 ln = normalize(texture(uNrm, uv).xyz * 2.0 - 1.0); vTone *= mix(1.0, mix(0.72, 1.0, smoothstep(-0.15, 0.6, dot(ln, normalize(uSun)))), uDeep); }
  vUp = clamp(aPos.y * uPerMetre, 0.0, 1.0);
  vN = normalize(vec3(ca * aNrm.x - sa * aNrm.z, aNrm.y, sa * aNrm.x + ca * aNrm.z));
  vA = pow(aColA.rgb, vec3(2.2)); vB = pow(aColB.rgb, vec3(2.2)); vC = pow(aColC.rgb, vec3(2.2)); vData = vec4(aColA.a, aColB.a, aColC.a, aWind.w);
  vUv = vec2(aUv.x - floor(aUv.x / ${BARK_WRAP_U}.0) * ${BARK_WRAP_U}.0, aUv.y); vSky = texture(uLgt, uv).rg; vSd = sd; vW = base + p;
  // (the wind: the world's one wind leans the plant along its chain of stems, each stem sways a little, each leaf turns)
  if (uWind.z > 0.0) { mat3 tw = mat3(ca, 0.0, sa, 0.0, 1.0, 0.0, -sa, 0.0, ca) * s; vW += floraSway(vW, base, tw, s, aBendA, aBendB, aWind, aCard, vec3(0.0), aNrm, windTime); }
  gl_Position = uVP * vec4(vW, 1.0);
}`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D uAtlas, uBark; uniform vec3 uSun, uEye, uHaze, uTint; uniform float uL, uExposure, uSat, uDeep;
in vec3 vA; in vec3 vB; in vec3 vC; in vec4 vData; in vec2 vUv; in vec3 vN; in vec3 vW; in vec2 vSky; in float vSd; in float vTone; in float vUp;
out vec4 o;
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
void main() {
  float bark = step(0.75, vData.w); vec4 t;
  if (bark > 0.5) { float strip = floor(vUv.x / 16.0); vec2 q = vec2(vUv.x - strip * 16.0, vUv.y); t = texture(uBark, vec2((strip + 0.03 + 0.94 * fract(q.x)) / ${BARK_SLOTS}.0, q.y)); }
  else { t = texture(uAtlas, vUv); if (t.a < 0.42) discard; }
  vec3 leaf = mix(vA, vB, clamp(t.g + 0.3 * (vSd - 0.5), 0.0, 1.0)) * (t.r * 1.55 + 0.14); leaf = mix(leaf, vC * (t.r * 1.4 + 0.2), smoothstep(0.3, 0.7, t.b));
  // (uDeep: deep greens, not lime: the pale leaf colour pulled most of the way to the dark one, less yellow, and each
  // crown darker low down and inside)
  if (uDeep > 0.0) { vec3 deepL = mix(vA, vB, clamp(t.g * 0.45 + 0.15 * (vSd - 0.5), 0.0, 1.0)) * (t.r * 1.1 + 0.1) * vec3(0.62, 0.84, 0.56); leaf = mix(leaf, mix(deepL, vC * (t.r * 1.0 + 0.12) * vec3(0.7, 0.85, 0.62), 0.3 * smoothstep(0.3, 0.7, t.b)), uDeep) * mix(1.0, mix(0.68, 1.0, vUp), uDeep); }
  // (FLORA BARK: the bark's furrows shaded by how open it is, alpha, 0.5 on the whole, so the trees are no darker overall;
  // its relief is left to the Flora Library's own shader, as these trees are seen from far off)
  // (FLORA ANSWERS: a bark marked for it, the ponderosa's, each tree its own tint between its two pale colours, the
  // library's red-brown and the orange it once was, as the game's maker asked: "a random value between the two colors")
  vec3 wB = (bark > 0.5 && vData.z > 0.5) ? mix(vB, vC, fract(vSd * 5.37 + 0.21)) : vB;
  vec3 base = mix(leaf * uTint * vTone, mix(vA, wB, t.g) * (t.r * 1.25 + 0.22) * (1.0 + 0.4 * (2.0 * t.a - 1.0)), bark) * mix(0.36, 1.0, vData.x * vData.x);
  vec3 nrm = normalize(vN); float ndl = dot(nrm, normalize(uSun)), diff = clamp(ndl * 0.75 + 0.25, 0.0, 1.0);
  // (canopy tops in the sun yellow-green, deep green in shade: the sun's warm light, the sky's cool)
  // (with deep greens the sun's light on a crown is less strong and less yellow, the sky's fill a little more)
  vec3 col = tone(base * (mix(vec3(1.0, 0.97, 0.86), vec3(0.94, 0.97, 0.9), uDeep) * diff * vSky.r * (1.25 - 0.2 * uDeep) + vec3(0.40, 0.55, 0.74) * (0.5 + 0.5 * nrm.y) * pow(vSky.g, 1.3) * (0.55 + 0.1 * uDeep)) * uExposure);
  float dist = length(uEye - vW), hzF = 1.0 - exp(-max(0.0, dist - uL * 0.4) / (uL * 2.0));
  col = mix(col, uHaze, 0.7 * hzF);
  if (uSat != 1.0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;

// GROUND COVER NEAR THE CAMERA ("Scrub", "Buttes in colour"): the list of plants holds a few hundred thousand at most, too
// few for the ground at a person's feet, where a dry country has a bush or a tuft every few metres. So round the camera
// the small kinds are also laid out by the graphics card alone: a square grid of spots fixed to the land (so nothing
// slides as the camera moves), each spot kept or not by how much grows there (the colour's fourth number) and by the
// slope, jittered, its kind and size from its own random number. No list is made or sent.
const COVER_VS = VS.replace('layout(location = 7) in vec4 iA;     // x m, z m, height m, its number',
  'uniform sampler2D uAlb; uniform float uSp, uGrid, uCover, uKind, uKinds, uHlo, uHhi, uSeedK;\nfloat hh1(vec2 p, float s) { return fract(sin(dot(p, vec2(127.1, 311.7)) + s * 17.13) * 43758.5453); }')
  .replace('void main() {\n', `void main() {
  vec2 cell = floor(uEye.xz / uSp) + vec2(float(gl_InstanceID % int(uGrid)), float(gl_InstanceID / int(uGrid))) - floor(uGrid * 0.5);
  vec2 wp = (cell + 0.15 + 0.7 * vec2(hh1(cell, 1.0), hh1(cell, 2.0))) * uSp, uvq = wp / uL + 0.5;
  float veg = texture(uAlb, uvq).a, pick = hh1(cell, 3.0), kd = floor(hh1(cell, 4.0) * uKinds);
  vec3 nq = normalize(texture(uNrm, uvq).xyz * 2.0 - 1.0);
  float want = uCover * (0.18 + 0.42 * min(1.0, veg * 1.8)) * smoothstep(0.86, 0.95, nq.y);
  if (pick > want || kd != uKind || uvq.x < 0.0 || uvq.y < 0.0 || uvq.x > 1.0 || uvq.y > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 iA = vec4(wp, mix(uHlo, uHhi, pow(hh1(cell, 5.0), 1.5)), uSeedK + floor(hh1(cell, 6.0) * 60.0) * 16.0 + hh1(cell, 7.0));
`);
// GRASS ROUND THE CAMERA ("Grass", "Buttes in colour"): the Flora Library's grass tufts (three crossed cards, 6 triangles
// each in its Potato tier) laid out by the graphics card alone, as the ground cover is, but much closer set and further
// out: rings round the camera, each twice as widely spaced as the one inside it, so there are many tufts at the feet and
// enough far off to show from above. Each kind has its own quarter of the spots (every other spot each way), so one
// spot holds at most one tuft and no spot is drawn twice. How many grow at a spot: thick where things grow (the
// colour's fourth number: the washes, the feet of the skirts, the low ground), thin on the red sand between, in clumps
// and bare patches, none on steep ground; each kind in patches of its own. A ring thins toward its outer edge to the
// next ring's count, and the last ring thins away to nothing, where the ground's own grassy colour (view.js) carries on.
const GRASS_VS = VS.replace('layout(location = 7) in vec4 iA;     // x m, z m, height m, its number',
  'uniform sampler2D uAlb; uniform float uSp, uGrid, uAmt, uKind, uShare, uHlo, uHhi, uR0, uR1, uFadeAt, uKeepEnd, uGrow, uBare, uPatch; uniform vec3 uTint, uTintGold, uTintGreen; flat out vec3 vTint;' + GRASS_PATCH + GRASS_HUE + '\nfloat hh1(vec2 p, float s) { return fract(sin(dot(p, vec2(127.1, 311.7)) + s * 17.13) * 43758.5453); }')
  .replace('void main() {\n', `void main() {
  int gN = int(uGrid), ki = int(uKind);
  vec2 cell = 2.0 * (floor(uEye.xz / (2.0 * uSp)) + vec2(float(gl_InstanceID % gN), float(gl_InstanceID / gN)) - floor(uGrid * 0.5)) + vec2(float(ki % 2), float(ki / 2));
  vec2 wp = (cell + 0.1 + 0.8 * vec2(hh1(cell, 1.0), hh1(cell, 2.0))) * uSp, uvq = wp / uL + 0.5;
  float hd = distance(wp, uEye.xz), pick = hh1(cell, 3.0);
  // (the cheap tests first: out of this ring, off the land, or a spot that could not hold a tuft however thick the grass)
  if (hd < uR0 || hd >= uR1 || pick > uAmt * uShare * 9.6 || uvq.x < 0.0 || uvq.y < 0.0 || uvq.x > 1.0 || uvq.y > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  // (and a spot outside the view, a tuft's size to spare, is let go before anything else is read)
  vec4 lq = texture(uLand, uvq); vec4 cq = uVP * vec4(wp.x, (lq.r + lq.g) * uExag + 0.4, wp.y, 1.0); float mq = cq.w + 2.5;
  if (cq.w < -1.5 || abs(cq.x) > mq || cq.y > mq || cq.y < -mq) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  float veg = texture(uAlb, uvq).a; vec3 nq = normalize(texture(uNrm, uvq).xyz * 2.0 - 1.0);
  // (each kind thicker in patches of its own; its share of the spots is 4 x its share of the mix)
  float want = uAmt * grassThick(wp, veg, uBare, 0.0) * smoothstep(0.88, 0.96, nq.y) * uShare * 4.0 * (0.4 + 1.2 * grassN(wp / 14.0 + uKind * 7.31));
  want *= mix(1.0, uKeepEnd, smoothstep(uFadeAt, uR1, hd));
  if (pick > want) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  vec4 iA = vec4(wp, mix(uHlo, uHhi, pow(hh1(cell, 5.0), 1.5)) * uGrow * (0.8 + 0.35 * min(1.0, veg * 2.0)), uKind + floor(hh1(cell, 6.0) * 60.0) * 16.0 + hh1(cell, 7.0));
  // ("Grass colour: patches", EROSION 6: each tuft takes the colour of its patch, green on the low wetter ground and
  // gold on the dry, and is shorter in the short patches; "even" keeps the one tint and the heights as before)
  vTint = uTint;
  if (uPatch > 0.5) { vTint = mix(uTintGold, uTintGreen, grassGreen(wp, grassWetAt(uAlb, wp, uL))) * (0.92 + 0.16 * hh1(cell, 8.0)); iA.z *= mix(1.0, ${GRASS_SHORT.toFixed(3)}, grassShort(wp)); }
`);
// (the grass's own fragment program: the tint comes from the tuft's patch, not one for all)
const GRASS_FS = FS.replace('uniform vec3 uSun, uEye, uHaze, uTint;', 'uniform vec3 uSun, uEye, uHaze; flat in vec3 vTint;').replace('leaf * uTint * vTone', 'leaf * vTint * vTone');
// (a kind's Map-tier mesh as the library grows it: plain arrays, about 100 triangles; no page needed, so the tests grow them too)
export function mapMesh(id, uv, seed = 1, quality = 'map') { const r = RECIPE[id]; return r ? growPlant(r, { seed, quality, uv, vary: 0 }) : null; }          // (vary 0: one shared plant for every copy, in its own measured colours, not one copy's shade for all: FLORA GROW)
// (nearer than this, metres, a tree is drawn in the library's fuller Potato tier, not as the Map tier's few big cards)
export const FLORA_CLOSE = 110;
// (and, with "Trees at arm's length: normal", nearer than this in its Normal tier)
export const FLORA_ARM = 34;

export function makeFlora(G) {
  const gl = G.gl; let prog = null, atlas = null, bark = null, layout = null; const meshes = new Map();
  let perKind = [], listOf = null, kindsOf = '', counts = { trees: 0, drawn: 0, triangles: 0, calls: 0, ready: false, paint_ms: 0 };
  function texFrom(chain, repeat) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    chain.forEach((m, k) => gl.texImage2D(gl.TEXTURE_2D, k, gl.RGBA, m.width, m.height, 0, gl.RGBA, gl.UNSIGNED_BYTE, m.data));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, chain.length - 1);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    return { t };
  }
  // (the pictures painted and the shader made the first time a land asks for these trees, not when the page opens)
  // (only the pictures of the kinds the land asks for are painted: the whole library's no longer fits a 4096 x 2048
  // atlas (FLORA NEW 1), and a land uses a few kinds. A kind that needs a picture not yet painted repaints the atlas
  // with it, and every kind's mesh is grown again on the new layout)
  const wanted = new Set();
  function paintCells() {
    const t0 = performance.now();
    layout = packCells([...wanted]);
    if (layout.next) throw new Error('Erosion Lab: the plant kinds asked for need a second atlas page, which this lab\'s tree shader does not read (labs/flora/lib/cells.js PAGE_ONE_LAST)');          // (a land asks for a few kinds; FLORA GROUND)
    if (atlas) gl.deleteTexture(atlas.t);
    const art = paintAtlas('real', layout); atlas = texFrom(mipChain(art.rgba, art.width, art.height, art.cells, { cutoff: 0.45 }), false);
    counts.paint_ms = Math.round(performance.now() - t0); counts.atlas = [layout.width, layout.height];
  }
  function want(kinds) {
    let more = false;
    for (const id of kinds) { const r = RECIPE[id]; if (r) for (const c of cellsOf(r)) if (!wanted.has(c)) { wanted.add(c); more = true; } }
    if (!more || !prog) return;
    paintCells();
    for (const m of meshes.values()) if (m) { gl.deleteVertexArray(m.vao); gl.deleteBuffer(m.inst); }
    meshes.clear(); listOf = null; perKind = [];
  }
  function ready() {
    if (prog) return;
    const t0 = performance.now();
    prog = G.prog(FS, VS); paintCells();
    const bk = paintBark('real'); bark = texFrom(mipChain(bk.rgba, bk.width, bk.height, [], { keep: false, plain: true }), true);          // (plain: the bark's alpha is how open it is, not see-through: FLORA BARK)
    counts.paint_ms = Math.round(performance.now() - t0);
  }
  // (the wind's numbers for a program in use: the clock, Mathwood's waves, and the way, strength and gusts; the vec4 set
  // here, as the page's setU sets no vec4)
  function windU(P, o) {
    const w = o.wind || WIND_START, l = Math.hypot(w.dir[0], w.dir[1]) || 1, U = P.u;
    if (U.windTime) gl.uniform1f(U.windTime.loc, o.time ?? performance.now() / 1000);
    if (U.windAmp) gl.uniform1f(U.windAmp.loc, WIND_WAVES.amp);
    if (U.windFreq) gl.uniform1f(U.windFreq.loc, WIND_WAVES.freq);
    if (U.windSpeed) gl.uniform1f(U.windSpeed.loc, WIND_WAVES.speed);
    if (U.windShift) gl.uniform2f(U.windShift.loc, 0, 0);
    if (U.uWind) gl.uniform4f(U.uWind.loc, w.dir[0] / l, w.dir[1] / l, w.strength ?? 1, w.gusts ?? WIND_START.gusts);
  }
  function meshOf(id, quality = 'map') {
    const key = quality === 'map' ? id : id + ':' + quality;
    if (meshes.has(key)) return meshes.get(key);
    const p = mapMesh(id, layout.uv, 1, quality); let m = null;
    if (p) {
      m = { id, tris: p.triangles, n: p.index.length, type: p.index instanceof Uint32Array ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, height: Math.max(0.01, p.height), vao: gl.createVertexArray(), inst: gl.createBuffer(), count: 0 };
      gl.bindVertexArray(m.vao);
      const buf = (loc, data, size, type, norm) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, size, type, norm, 0, 0); };
      buf(0, p.position, 3, gl.FLOAT, false); buf(1, p.normal, 3, p.normal instanceof Int8Array ? gl.BYTE : gl.FLOAT, p.normal instanceof Int8Array); buf(2, p.uv, 2, gl.FLOAT, false);
      buf(3, p.colA, 4, gl.UNSIGNED_BYTE, true); buf(4, p.colB, 4, gl.UNSIGNED_BYTE, true); buf(5, p.colC, 4, gl.UNSIGNED_BYTE, true); buf(6, p.wind, 4, gl.UNSIGNED_BYTE, true);
      buf(8, p.bendA, 4, gl.FLOAT, false); buf(9, p.bendB, 4, gl.FLOAT, false); buf(10, p.card, 3, gl.FLOAT, false);          // (the wind's chain and each leaf's middle)
      gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(4), gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(7); gl.vertexAttribPointer(7, 4, gl.FLOAT, false, 0, 0); gl.vertexAttribDivisor(7, 1);
      const ib = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, p.index, gl.STATIC_DRAW);
      gl.bindVertexArray(null);
    }
    meshes.set(key, m); return m;
  }
  // (each tree to its kind's own list of copies, when the list or the kinds change)
  function fill(list, kinds) {
    const key = kinds.join(','); if (list === listOf && key === kindsOf) return;
    listOf = list; kindsOf = key; const use = kinds.map((id) => meshOf(id)), per = use.map(() => []), n = list.length / 4;
    for (let i = 0; i < n; i++) { const k = Math.floor(list[i * 4 + 3]) % 16 % kinds.length; if (use[k]) per[k].push(list[i * 4], list[i * 4 + 1], list[i * 4 + 2], list[i * 4 + 3]); }
    for (const m of meshes.values()) if (m) m.count = 0;
    perKind = per.map((a) => new Float32Array(a));
    use.forEach((m, k) => { if (!m) return; m.count = per[k].length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, m.inst); gl.bufferData(gl.ARRAY_BUFFER, m.count ? new Float32Array(per[k]) : new Float32Array(4), gl.DYNAMIC_DRAW); });
    gl.bindBuffer(gl.ARRAY_BUFFER, null); counts.trees = n;
  }
  let coverProg = null;
  // (the ground cover round the camera: each of `kinds` in the Potato tier, a spot every `sp` metres out to `reach`)
  function cover(kinds, heights, d, o, sun, setU, { sp = 2.6, reach = 110, amount = 0.6 } = {}) {
    if (!kinds.length || !prog) return;
    want(kinds);
    if (!coverProg) coverProg = G.prog(FS, COVER_VS);
    gl.useProgram(coverProg.p); windU(coverProg, o);
    const grid = Math.ceil(2 * reach / sp);
    kinds.forEach((id, k) => {
      const f = meshOf(id, 'potato'); if (!f) return; const hh = heights[k] || [0.4, 0.9];
      setU(coverProg, { uLand: d.land, uLgt: d.lgt, uNrm: d.nrm || d.land, uAlb: d.alb || d.land, uAtlas: atlas, uBark: bark, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uHaze: o.haze || [0.68, 0.70, 0.86], uTint: o.floraTint || [1, 1, 1],
        uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1, uPerMetre: 1 / f.height, uNear: reach * 0.7, uFar: reach, uBand: [0, 1e9], uDeep: o.floraDeep || 0, uSit: 0,
        uSp: sp, uGrid: grid, uCover: amount, uKind: k, uKinds: kinds.length, uHlo: hh[0], uHhi: hh[1], uSeedK: k });
      gl.bindVertexArray(f.vao); gl.drawElementsInstanced(gl.TRIANGLES, f.n, f.type, 0, grid * grid);
      counts.calls++; counts.cover = (counts.cover || 0) + grid * grid; counts.coverTriangles = (counts.coverTriangles || 0) + grid * grid * f.tris;
    });
    gl.bindVertexArray(null);
  }
  let grassProg = null;
  // (the grass round the camera: `kinds` with their `shares` of the mix and heights, in `rings` from grassRings())
  function grass(kinds, shares, heights, d, o, sun, setU, { rings = [], amount = 1, bare = 0.12, tint = [1, 1, 1], patches = null } = {}) {
    counts.grass = 0; counts.grassTriangles = 0;
    if (!kinds.length || !rings.length || !prog) return;
    want(kinds);
    if (!grassProg) grassProg = G.prog(GRASS_FS, GRASS_VS);
    gl.useProgram(grassProg.p); windU(grassProg, o);
    for (const r of rings) {
      const grid = Math.ceil(r.r1 / r.sp) + 1;
      kinds.forEach((id, k) => {
        const f = meshOf(id, 'potato'); if (!f || !(shares[k] > 0)) return; const hh = heights[k] || [0.3, 0.7];
        setU(grassProg, { uLand: d.land, uLgt: d.lgt, uNrm: d.nrm || d.land, uAlb: d.alb || d.land, uAtlas: atlas, uBark: bark, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uHaze: o.haze || [0.68, 0.70, 0.86], uTint: tint,
          uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1, uPerMetre: 1 / f.height, uNear: 1e9, uFar: 1e9, uBand: [0, 1e9], uDeep: 0, uSit: 0,
          uSp: r.sp, uGrid: grid, uAmt: amount, uKind: k, uShare: shares[k], uHlo: hh[0], uHhi: hh[1], uR0: r.r0, uR1: r.r1, uFadeAt: r.fadeAt, uKeepEnd: r.keepEnd, uGrow: r.grow, uBare: bare,
          uPatch: patches ? 1 : 0, uTintGold: patches ? patches.gold : tint, uTintGreen: patches ? patches.green : tint });
        gl.bindVertexArray(f.vao); gl.drawElementsInstanced(gl.TRIANGLES, f.n, f.type, 0, grid * grid);
        counts.calls++; counts.grass += grid * grid; counts.grassTriangles += grid * grid * f.tris;
      });
    }
    gl.bindVertexArray(null);
  }
  function draw(list, kinds, d, o, sun, setU) {
    counts.drawn = 0; counts.triangles = 0; counts.calls = 0; counts.cover = 0; counts.coverTriangles = 0;
    if (!list || !list.length || !kinds || !kinds.length) return;
    want(kinds); ready(); fill(list, kinds); counts.ready = true;
    // (the reach grows with the land, so a big land keeps its trees when seen whole from the home view: the far limit is
    // at least 0.6, 1.6 or 2.5 land-widths for near, normal and far; without this an island 4 km wide showed no tree
    // at all from the air)
    const Rb = FLORA_REACH[o.floraReach] || FLORA_REACH.normal, widths = { near: 0.6, normal: 1.6, far: 2.5 }[o.floraReach] || 1.6;
    // ("Plants reach", "Buttes in colour": small desert plants drawn only to this many metres, all of them to half of it;
    // beyond, the land's own shading carries them as dots and tint)
    const far = o.floraFar > 0 ? o.floraFar : Math.max(Rb.far, widths * (o.L || 0)), R = o.floraFar > 0 ? { near: far * 0.5, far } : { near: far * Rb.near / Rb.far, far };
    gl.useProgram(prog.p); windU(prog, o);
    // (the few trees near the camera in the fuller tier: picked each frame from each kind's list by where the camera is)
    const eye = o.cam.eye, CL = FLORA_CLOSE; counts.close = 0; counts.arm = 0; counts.closeTriangles = 0;
    const more = { uNrm: d.nrm || d.land, uDeep: o.floraDeep || 0, uSit: o.floraSit ? 1 : 0 }, ARM = o.floraArm ? FLORA_ARM : 0;
    kinds.forEach((id, k) => {
      const all = perKind[k]; if (!all || !all.length) return; const near = [];
      for (let i = 0; i < all.length; i += 4) { const dx = all[i] - eye[0], dz = all[i + 1] - eye[2]; if (dx * dx + dz * dz < CL * CL) near.push(all[i], all[i + 1], all[i + 2], all[i + 3]); }
      if (!near.length) return;
      // (the bands by distance: the Normal tier to arm's length when asked, the Potato tier from there to FLORA_CLOSE)
      for (const [tier, lo, hi] of ARM ? [['normal', 0, ARM], ['potato', ARM, CL]] : [['potato', 0, CL]]) {
        const f = meshOf(id, tier); if (!f) continue;
        // (the Normal tier is given only the trees that can be within its reach: the shader draws each tree in one band)
        let list = near; if (tier === 'normal') { list = []; const b2 = (hi + 6) * (hi + 6); for (let i = 0; i < near.length; i += 4) { const dx = near[i] - eye[0], dz = near[i + 1] - eye[2]; if (dx * dx + dz * dz < b2) list.push(near[i], near[i + 1], near[i + 2], near[i + 3]); } if (!list.length) continue; }
        gl.bindBuffer(gl.ARRAY_BUFFER, f.inst); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(list), gl.DYNAMIC_DRAW);
        setU(prog, { uLand: d.land, uLgt: d.lgt, uAtlas: atlas, uBark: bark, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: eye, uHaze: o.haze || [0.68, 0.70, 0.86], uTint: o.floraTint || [1, 1, 1],
          uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1, uPerMetre: 1 / f.height, uNear: 1e9, uFar: 1e9, uBand: [lo, hi], ...more });
        gl.bindVertexArray(f.vao); gl.drawElementsInstanced(gl.TRIANGLES, f.n, f.type, 0, list.length / 4);
        counts.calls++; if (tier === 'potato') counts.close += list.length / 4; else counts.arm = (counts.arm || 0) + list.length / 4; counts.closeTriangles += list.length / 4 * f.tris;
      }
    });
    for (const id of kinds) {
      const m = meshes.get(id); if (!m || !m.count) continue;
      setU(prog, { uLand: d.land, uLgt: d.lgt, uAtlas: atlas, uBark: bark, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uHaze: o.haze || [0.68, 0.70, 0.86], uTint: o.floraTint || [1, 1, 1],
        uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1, uPerMetre: 1 / m.height, uNear: R.near, uFar: R.far, uBand: [CL, 1e9], ...more });
      gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, m.type, 0, m.count);
      counts.calls++; counts.drawn += m.count; counts.triangles += m.count * m.tris;
    }
    gl.bindVertexArray(null);
  }
  return { draw, cover, grass, stats: () => counts };
}
