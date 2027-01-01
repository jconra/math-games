// THE ISLAND'S BOULDERS, drawn (Mathozoic Island, slice 2): the land file's own, in the island's own rock (labs/erosion/rocklook.js: as pale or dark as the
// cliffs of that part of the island, and with the dials), sitting in the ground. Their shapes, places and breaking are rock.js's sums.
// The game's maker's standing rule holds: nothing pops. A stone comes up out of the ground while it is still tiny on the screen (the dial `boulders`: at how
// many pixels), and goes from one fineness to the next by sliding every corner to where the coarser one has it (rock.js shapes), so on the frame it changes
// over the two are the same. All by its own height on the screen, worked out alike here and in the shader; a turn of the dial slides too.
//   const B = makeBoulders({ L, land, group, flora, store, heightAt, bits })
// Slice 6: the stones of a place where ore is dug (ore.js) are a set of their own, `only` theirs, that wears a seam more (`ore`: orework.js oreLook). They do not split.
//   B.update(dt, camera);  B.near(x, z, r) -> { boulders, pieces };  B.split(n) -> the handle or null;  B.clear(n, secs);  B.setSeen({ px, fine });  B.seat(ground)
import * as THREE from 'three';
import { wetThing } from './wet.js?v=3';
import { shapes, shapeSteps, SHAPES, LEVELS, stoneSteps, footOf, rimOf, breakSteps, Tumble } from './rock.js?v=4';
import { rockId } from './gather.js?v=6';
import { colours, SHADE_GLSL } from '../erosion/rocklook.js?v=1';
import { noiseOf, GROUND_STEPS } from './land.js?v=7';
import { drawnHeight } from './jungle.js?v=11';
import { drain } from './steps.js?v=2';

const LEVEL_PX = [0, 32, 100, 330], BAND = 1.5;          // (a stone this many pixels long is drawn at each fineness; it slides to the coarser between that and BAND times it)
const RISE = 1.7;          // (up out of the ground from the dial's pixels to RISE times them)
const BIG = 2, CLOSER = 3;          // (a site's great stones keep their finest shape further off, so the groove dug in them never comes at a jump)
const EASE_DIAL = 1.2, TAKE = 1.8, MOST = 14, CRACK = 5;          // (seconds: a dial's turn, the pieces taken away; the most pieces a stone breaks into; milliseconds of a frame for working out how it breaks)
export const piecesOf = (size) => Math.min(12, Math.round(4.5 + size * 0.55));
const lin = (h, k = 1) => new THREE.Vector3(...[1, 3, 5].map((o) => Math.pow(parseInt(h.slice(o, o + 2), 16) / 255, 2.2) * k)), glsl = (v) => `vec3(${v.toArray().map((x) => x.toFixed(4)).join(', ')})`;
const PALE = colours('dino'), HARD = lin(PALE.hard), SOFT = lin(PALE.soft), FRESH = lin('#a39d8c'), MOSS = lin('#3c4722'), EARTH = lin('#4a4130'), LICHEN = lin('#8e8f78');

const VERT = `
#ifdef ROCK_PIECES
attribute vec2 rockC; uniform mat4 rockPieces[${MOST}]; uniform vec3 rockAt[${MOST}]; uniform mat3 rockTurn; uniform vec4 rockOI, rockOS; uniform vec3 rockOG; uniform float rockOY;
#else
attribute vec3 cPos, cNor; attribute vec4 rockI, rockS; attribute vec3 rockG;
#endif
uniform vec3 rockEye; uniform float rockFpx, rockFrom, rockFine; uniform vec2 rockBand, rockSeat[3], rockK;
varying vec3 vRP, vRN, vRT; varying vec4 vRI, vRW;
${SHADE_GLSL}
#ifdef ROCK_ORE
#define ROCK_NEAR (rockI.x > ${BIG.toFixed(1)} ? ${CLOSER.toFixed(1)} : 1.0)
#else
#define ROCK_NEAR 1.0
#endif
mat4 rockM; float rockMorph = 0.0, rockDown = 0.0;
// (rockI: its size, how deep it goes to be out of sight, its own number, the broad noise there. rockS: how much lower the ground is drawn there at each coarser
// step, and how mossy. rockG: the ground's height at its middle, and its slope)
void rockSet() {
#ifdef ROCK_PIECES
  rockM = rockPieces[int(rockC.y + 0.5)];
#else
  mat4 m = instanceMatrix; vec3 c = m[3].xyz; float far = distance(c.xz, rockEye.xz), px = rockI.x * rockFpx / max(1.0, distance(c, rockEye));
  rockMorph = 1.0 - smoothstep(rockBand.x * rockFine, rockBand.y * rockFine, px * ROCK_NEAR);
  rockDown = rockS.x * smoothstep(rockSeat[0].x, rockSeat[0].y, far) + rockS.y * smoothstep(rockSeat[1].x, rockSeat[1].y, far) + rockS.z * smoothstep(rockSeat[2].x, rockSeat[2].y, far);
  m[3].y += rockDown - (1.0 - smoothstep(rockFrom, rockFrom * ${RISE.toFixed(2)}, px)) * rockI.y; rockM = m;
#endif
}
`;
const LOOK_VERT = `
#ifdef ROCK_PIECES
{ vec3 own = position + rockAt[int(rockC.y + 0.5)]; vRP = rockTurn * own; vRN = rockTurn * normal; vRI = vec4(rockOI.z, rockOS.w, own.y + rockOY - rockOG.x - dot(rockOG.yz, own.xz), rockC.x); vRT = 1.0 - (1.0 - pow(rockShade(rockOI.w, rockK), vec3(2.2))); vRW = vec4((modelMatrix * vec4(transformed, 1.0)).xyz, normal.y); }
#else
{ vec3 len = vec3(length(rockM[0].xyz), length(rockM[1].xyz), length(rockM[2].xyz)); vRP = transformed * len; vRN = objectNormal / len; vec4 w = rockM * vec4(transformed, 1.0); vec2 e = w.xz - rockM[3].xz;
  vRI = vec4(rockI.z, rockS.w, w.y - rockDown - rockG.x - dot(rockG.yz, e), 0.0); vRT = pow(rockShade(rockI.w, rockK), vec3(2.2)); vRW = vec4((modelMatrix * w).xyz, normalize(mat3(rockM) * (objectNormal / (len * len))).y); }
#endif
`;
const FRAG = `
varying vec3 vRP, vRN, vRT; varying vec4 vRI, vRW; uniform sampler2D tStrata, tNoise, tDirt; uniform float rockGone;
vec2 rockRelief = vec2(0.0); float oreRaw = 0.0;
#define ROCK_SZ vec2(7.0, 4.4)
float rockDots(vec2 p) { vec2 q = floor(mod(p, 4.0)); float a = mod(q.x + 2.0 * mod(q.y, 2.0), 4.0), b = mod(floor(q.x / 2.0) + 2.0 * floor(q.y / 2.0), 4.0); return (mod(a * 3.0 + q.y * 1.5, 4.0) * 4.0 + b + 0.5) / 16.0; }
#if ROCK_TIER > 0
// (how high the stone's face stands at a place, and from it how the light meets it: read again one dot over and one dot up, so every dot has a slope of its own)
float rockHigh(vec3 p, float side, float top) { return mix(mix(texture2D(tStrata, p.zy / ROCK_SZ, 1.0).a, texture2D(tStrata, p.xy / ROCK_SZ + vec2(0.5, 0.0), 1.0).a, side), texture2D(tDirt, p.xz / 2.3, 1.0).a, top) * 0.02 + texture2D(tNoise, (p.zx + p.y * vec2(-0.6, 0.8)) / 5.3).r * 0.05; }
vec3 rockBump(vec3 pos, vec3 n, vec2 dh, float face) { vec3 sx = dFdx(pos), sy = dFdy(pos), r1 = cross(sy, n), r2 = cross(n, sx); float det = dot(sx, r1) * face; return normalize(abs(det) * n - sign(det) * (dh.x * r1 + dh.y * r2)); }
#endif
`;
// (the rock: the cliffs' own beds laid on from the stone's sides and its top, in the stone's own frame, so they turn with it; weathered grey, moss on what looks up
// where it is damp, its foot dark with earth. A fresh break is pale and clean)
const FRAG_COLOUR = `
if (rockGone > 0.0 && rockDots(gl_FragCoord.xy) < rockGone) discard;
{
  vec3 rn = normalize(vRN), an = abs(rn), p = vRP + vRI.x * vec3(37.0, 11.0, 53.0); float far = length(vRW.xyz - cameraPosition), near1 = 1.0 - smoothstep(30.0, 130.0, far), cut = vRI.w;
  float side = smoothstep(0.3, 0.7, an.z / (an.x + an.z + 1e-4)), top = smoothstep(0.55, 0.85, an.y); vec2 sz = ROCK_SZ;
  vec4 tC = mix(texture2D(tStrata, p.zy / sz), texture2D(tStrata, p.xy / sz + vec2(0.5, 0.0)), side), tT = texture2D(tDirt, p.xz / 2.3), nA = texture2D(tNoise, (p.xz + p.y * vec2(0.7, -0.4)) / 23.0), nB = texture2D(tNoise, (p.zx + p.y * vec2(-0.6, 0.8)) / 5.3);
  float gC = dot(tC.rgb, vec3(1.0)), gT = mix(1.0, dot(tT.rgb, vec3(1.0)), 0.55), grain = mix(gC, gT, top);
  vec3 col = vec3(0.74, 0.715, 0.665) * mix(${glsl(SOFT)}, ${glsl(HARD)}, clamp(0.55 + 1.6 * (nA.r - 0.5) + 0.5 * (nB.g - 0.5), 0.0, 1.0)) * vRT * mix(1.0, grain, 0.35 + 0.55 * near1) * (0.84 + 0.32 * nB.r);
  // (lichen in patches, dark where the rain runs down it)
  col = mix(col, ${glsl(LICHEN)} * (0.7 + 0.6 * nB.b) * mix(vec3(1.0), vRT, 0.6), 0.5 * smoothstep(0.56, 0.66, nB.b * 0.6 + nA.g * 0.4) * (1.0 - cut)); col *= 1.0 - 0.3 * (1.0 - top) * smoothstep(0.52, 0.7, texture2D(tNoise, vec2((p.x + p.z) / 2.6, p.y / 31.0)).b) * (1.0 - cut);
  float moss = smoothstep(0.50, 0.66, 0.42 * vRW.w + 0.30 * nB.r + 0.30 * nA.b + 0.12 * (1.0 - gC) - 0.4 * (1.0 - vRI.y)) * vRI.y * (1.0 - cut);
  col = mix(col, ${glsl(MOSS)} * (0.55 + 0.9 * nB.g) * (0.6 + 0.4 * gT), 0.9 * moss);
  float foot = 1.0 - smoothstep(0.03, 0.18 + 0.4 * nB.r, vRI.z); col = mix(col, ${glsl(EARTH)} * gT, 0.62 * foot * (1.0 - cut)); col *= mix(0.5, 1.0, smoothstep(-0.05, 0.32, vRI.z + 1.0 * cut));
  col = mix(col, ${glsl(FRESH)} * mix(vec3(1.0), vRT, 0.75) * mix(1.0, texture2D(tDirt, (p.xy + p.zz * vec2(0.6, 0.8)) / 1.4).g * 3.0, 0.5) * (0.72 + 0.28 * gC) * (0.7 + 0.6 * nB.g), cut);
  //ORE
  diffuseColor.rgb = col;
#if ROCK_TIER > 0
  float h0 = rockHigh(p, side, top); rockRelief = vec2(rockHigh(p + dFdx(p), side, top) - h0, rockHigh(p + dFdy(p), side, top) - h0) * (1.0 - smoothstep(6.0, 26.0, far)) * (1.0 - 0.6 * moss);
#endif
}
`;
const one = (s, a, b) => { if (s.split(a).length !== 2) throw new Error('boulders.js: three.js writes its shader another way now (' + a + ')'); return s.replace(a, b); };
// (a material of three.js's own, its corners put where the stone is: for the look, and for the sun's shadow)
function dress(m, U, { pieces = false, depth = false, tier = () => 1, ore = null } = {}) {
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); sh.vertexShader = one(one(sh.vertexShader, '#include <common>', '#include <common>\n' + VERT + '#define instanceMatrix rockM\n'), 'void main() {', 'void main() {\nrockSet();');
    sh.vertexShader = one(sh.vertexShader, '#include <begin_vertex>', pieces ? 'vec3 transformed = (rockM * vec4(position, 1.0)).xyz;' : 'vec3 transformed = mix(position, cPos, rockMorph);' + (ore ? '\n' + ore.place : ''));
    if (ore) sh.vertexShader = one(sh.vertexShader, 'mat4 rockM;', ore.vert + '\nmat4 rockM;');
    if (depth) { sh.fragmentShader = one(one(sh.fragmentShader, '#include <common>', '#include <common>\n' + FRAG.replace(/#if ROCK_TIER[\s\S]*#endif/, '')), '#include <map_fragment>', '#include <map_fragment>\nif (rockGone > 0.0 && rockDots(gl_FragCoord.xy) < rockGone) discard;'); sh.vertexShader = one(sh.vertexShader, 'rockSet();', 'rockSet(); vRP = vRN = vRT = vec3(0.0); vRI = vRW = vec4(0.0);'); return; }
    sh.vertexShader = one(one(sh.vertexShader, '#include <beginnormal_vertex>', pieces ? 'vec3 objectNormal = mat3(rockM) * normal;' : 'vec3 objectNormal = normalize(mix(normal, cNor, rockMorph));'), '#include <project_vertex>', LOOK_VERT + '#include <project_vertex>');
    sh.fragmentShader = one(one(one(sh.fragmentShader, '#include <common>', '#include <common>\n#define ROCK_TIER ' + tier() + '\n' + (ore ? ore.frag : '') + FRAG), '#include <color_fragment>', '#include <color_fragment>\n' + (ore ? FRAG_COLOUR.replace('//ORE', ore.colour) : FRAG_COLOUR)), '#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n#if ROCK_TIER > 0\nnormal = rockBump(-vViewPosition, normal, rockRelief, faceDirection);\n#endif\n#ifdef ROCK_ORE\nif (oreRaw > 0.0) normal = normalize(mix(normal, normalize(cross(dFdx(-vViewPosition), dFdy(-vViewPosition))), 0.8 * oreRaw));\n#endif');
  };
  if (pieces) m.defines = { ...(m.defines || {}), ROCK_PIECES: 1 }; if (ore) m.defines = { ...(m.defines || {}), ROCK_ORE: 1 }; m.customProgramCacheKey = () => 'boulder' + (ore ? 'O' : '') + (pieces ? 'P' : '') + (depth ? 'D' : tier()); return m;
}

export const makeBoulders = (o) => drain(boulderSteps(o));
// (the island's stones and those of its ore sites, asked and told as one)
export function* stonesSteps(o, ore) {
  if (!ore) return yield* boulderSteps(o); yield* ore.steps(); const of = o.L.siteOf, a = yield* boulderSteps({ ...o, only: (n) => !of.has(n) }), b = yield* boulderSteps({ ...o, only: (n) => of.has(n), ore }), two = {};
  for (const k of ['seat', 'setSeen', 'setTier', 'show']) two[k] = (v) => { a[k](v); b[k](v); };
  return Object.assign(Object.create(a), two, { ore, siteStones: b, update(dt, camera) { ore.update(dt); a.update(dt, camera); b.update(dt, camera); }, near(x, z, r) { const p = a.near(x, z, r); p.boulders.push(...b.near(x, z, r).boulders); return p; } });
}
export function* boulderSteps({ L, land, group, flora, store, heightAt, bits = () => null, seen = { px: 6, fine: 1 }, tier = 'normal', ground = 'normal', only = null, ore = null }) {
  yield* shapeSteps(); const S = shapes(), all = yield* stoneSteps(L), list = only ? all.filter((s) => only(s.n)) : all, noise = noiseOf(L), byN = new Map(); let T = tier === 'potato' ? 0 : 1; yield;
  const look = land.look ? land.look.uniforms : null, blank = () => { const t = new THREE.DataTexture(new Uint8Array([85, 85, 85, 128]), 1, 1); t.needsUpdate = true; return { value: t }; }, tex = look || { tStrata: blank(), tNoise: blank(), tDirt: blank() };
  const U = { rockEye: { value: new THREE.Vector3() }, rockFpx: { value: 600 }, rockFrom: { value: seen.px }, rockFine: { value: seen.fine }, rockSeat: flora && flora._seats ? flora._seats : { value: [0, 1, 2].map(() => new THREE.Vector2(1e8, 1e9)) }, rockK: { value: new THREE.Vector2(1, 0.5) }, tStrata: tex.tStrata, tNoise: tex.tNoise, tDirt: tex.tDirt, rockGone: { value: 0 } };
  const lit = (own, pieces) => { const m = dress(new THREE.MeshLambertMaterial(), { ...U, ...(ore ? ore.uniforms : {}), ...own }, { pieces, ore: pieces ? null : ore, tier: () => T }); if (!pieces) m.userData.program = ore ? 'ore' : 'boulders'; wetThing(m, 0.36); land.water.seen(m); return m; }, shade = (own, pieces) => dress(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), { ...U, ...(ore ? ore.uniforms : {}), ...own }, { pieces, ore: pieces ? null : ore, depth: true });
  const bands = LEVEL_PX.map((p, l) => ({ oreFull: { value: l === LEVELS - 1 ? 1 : 0 }, rockBand: { value: new THREE.Vector2(p || -2, p ? p * BAND : -1) } })), mats = bands.map((b) => lit(b, false)), deeps = bands.map((b) => shade(b, false));
  // ---- the stones ----
  const N = list.length, X = new Float32Array(N * 4), at = new Int8Array(N).fill(-1), I = new Float32Array(N * 4), G = new Float32Array(N * 3), seats = new Float32Array(N * 4), base = new Float32Array(N), per = S.map(() => []);
  list.forEach((s, i) => { byN.set(s.n, i); per[s.shape].push(i); const u = noise(s.x, s.z, s.ground[0]), h = s.ground[0] - L.sea, k = L.cellAt(s.x, s.z), e = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }; X.set([s.M[12], s.M[13], s.M[14], s.size], i * 4); I.set([s.size, s.deep, s.seed, u], i * 4); G.set(s.ground, i * 3); base[i] = s.M[13];
    seats[i * 4 + 3] = e(1.5, 9, h) * (1 - 0.75 * e(70, 230, h)) * (0.55 + 0.45 * ((s.seed * 71.3) % 1)) * (k >= 0 && L.kind[k] === 1 ? 0.2 : 1); });
  const cutting = new Map(), gone = (i) => !ore && store.isSplit(list[i].n) && !cutting.has(list[i].n);
  // (each on the ground as this quality draws it, and how much lower that is drawn further off: as the plants, plants.js)
  function seat(t) { const Y = (GROUND_STEPS[t] || GROUND_STEPS.normal).map((s) => drawnHeight(L, s[1])); for (let i = 0; i < N; i++) { const s = list[i]; let was = Y[0](s.x, s.z); s.M[13] = X[i * 4 + 1] = base[i] + (was - s.ground[0]) * 0.8; for (let q = 0; q < 3; q++) { const y = q + 1 < Y.length ? Y[q + 1](s.x, s.z) : was; seats[i * 4 + q] = y - was; was = y; } } dirty.fill(1); }
  const dirty = new Uint8Array(SHAPES * LEVELS).fill(1), meshes = [], holder = new THREE.Group(); holder.name = 'boulders'; group.add(holder); let on = true;
  for (let q = 0; q < SHAPES; q++) for (let l = 0; l < LEVELS; l++) {
    const W = S[q].levels[l], g = new THREE.BufferGeometry(), cap = Math.max(1, per[q].length), put = (k, a, n, inst) => g.setAttribute(k, inst ? new THREE.InstancedBufferAttribute(a, n) : new THREE.BufferAttribute(a, n));
    put('position', W.pos, 3); put('normal', W.nor, 3); put('cPos', W.cpos, 3); put('cNor', W.cnor, 3); g.setIndex(new THREE.BufferAttribute(W.idx, 1)); put('rockI', new Float32Array(cap * 4), 4, true); put('rockS', new Float32Array(cap * 4), 4, true); put('rockG', new Float32Array(cap * 3), 3, true); if (ore) put('oreN', new Float32Array(cap), 1, true);
    const m = new THREE.InstancedMesh(g, mats[l], cap); m.customDepthMaterial = deeps[l]; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.count = 0; m.visible = false; m.name = (ore ? 'ore ' : 'boulders ') + q + '.' + l; m.userData.look = 'boulders'; holder.add(m); meshes.push(m);
  }
  seat(ground); yield;
  let want = { ...seen }, stats = { drawn: 0, tris: 0, stones: N };
  const pxOf = (i, e, f) => X[i * 4 + 3] * f / Math.max(1, Math.hypot(X[i * 4] - e.x, X[i * 4 + 1] - e.y, X[i * 4 + 2] - e.z));
  function levelOf(px, more = 1) { if (px <= U.rockFrom.value) return -1; px *= more; const f = U.rockFine.value; let l = LEVELS - 1; while (l > 0 && px < LEVEL_PX[l] * f) l--; return l; }
  function fill(q, l) {
    const m = meshes[q * LEVELS + l], A = m.geometry.attributes, M = m.instanceMatrix.array; let n = 0;
    for (const i of per[q]) if (at[i] === l) { M.set(list[i].M, n * 16); for (let k = 0; k < 4; k++) { A.rockI.array[n * 4 + k] = I[i * 4 + k]; A.rockS.array[n * 4 + k] = seats[i * 4 + k]; } for (let k = 0; k < 3; k++) A.rockG.array[n * 3 + k] = G[i * 3 + k]; if (ore) A.oreN.array[n] = ore.of(list[i].n); n++; }
    m.count = n; m.visible = n > 0; if (n) for (const a of [m.instanceMatrix, A.rockI, A.rockS, A.rockG, ...(ore ? [A.oreN] : [])]) a.needsUpdate = true;
  }
  function update(dt, camera) {
    const e = camera.position, f = flora ? flora.renderer ? fpxOf(camera) : 600 : 600; U.rockEye.value.copy(e); U.rockFpx.value = f; if (land.rock) U.rockK.value.set(land.rock.tone, land.rock.vary);
    // (a turn of the dial: slid to, so nothing jumps)
    for (const [u, k] of [[U.rockFrom, 'px'], [U.rockFine, 'fine']]) if (u.value !== want[k]) { const t = Math.min(1, dt / EASE_DIAL * 2.5); u.value += (want[k] - u.value) * t; if (Math.abs(u.value - want[k]) < 0.01) u.value = want[k]; }
    for (let i = 0; i < N; i++) { const l = gone(i) ? -1 : levelOf(pxOf(i, e, f), ore && X[i * 4 + 3] > BIG ? CLOSER : 1); if (l !== at[i]) { const q = list[i].shape * LEVELS; if (at[i] >= 0) dirty[q + at[i]] = 1; if (l >= 0) dirty[q + l] = 1; at[i] = l; } }
    let drawn = 0, tris = 0; for (let k = 0; k < meshes.length; k++) { if (dirty[k]) { fill(Math.floor(k / LEVELS), k % LEVELS); dirty[k] = 0; } drawn += meshes[k].count; tris += meshes[k].count * meshes[k].geometry.index.count / 3; } stats.drawn = drawn; stats.tris = tris;
    for (const b of [...cutting.values()]) crack(b, CRACK); for (const b of [...broken.values()]) stepBreak(b, dt);
  }
  const V2 = new THREE.Vector2(), fpxOf = (camera) => flora.renderer.getDrawingBufferSize(V2).y / (2 * Math.tan((camera.isPerspectiveCamera ? camera.fov : 50) * Math.PI / 360));
  // ---- one splits ----
  const broken = new Map(), pool = [], M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), P3 = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1);
  // (what draws a broken stone: one mesh for all its pieces, used again when they are gone)
  function rig() {
    let r = pool.find((p) => !p.used); if (r) return r; const own = { rockPieces: { value: Array.from({ length: MOST }, () => new THREE.Matrix4()) }, rockAt: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, rockTurn: { value: new THREE.Matrix3() }, rockOI: { value: new THREE.Vector4() }, rockOS: { value: new THREE.Vector4() }, rockOG: { value: new THREE.Vector3() }, rockOY: { value: 0 }, rockGone: { value: 0 }, rockBand: { value: new THREE.Vector2(-2, -1) } };
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(9), 3)); g.setAttribute('rockC', new THREE.BufferAttribute(new Float32Array(6), 2));
    r = { used: false, own, mesh: new THREE.Mesh(g, lit(own, true)) }; r.mesh.customDepthMaterial = shade(own, true); r.mesh.frustumCulled = false; r.mesh.castShadow = r.mesh.receiveShadow = true; r.mesh.visible = false; r.mesh.name = 'broken boulder'; holder.add(r.mesh); pool.push(r); return r;
  }
  // (the stone as it is drawn now, in metres from its middle, the world's way round)
  function* meshNow(i) {
    const s = list[i], l = Math.max(1, at[i]), W = S[s.shape].levels[l], band = LEVEL_PX[l] * U.rockFine.value, t = Math.max(0, Math.min(1, (pxOf(i, U.rockEye.value, U.rockFpx.value) - band) / (band * (BAND - 1)))), k = 1 - t * t * (3 - 2 * t), M = s.M, n = W.idx.length, p = new Float32Array(n * 3), nr = new Float32Array(n * 3), len = [0, 4, 8].map((o) => M[o] ** 2 + M[o + 1] ** 2 + M[o + 2] ** 2);
    for (let v = 0; v < n; v++) { if (v % 1500 === 1499) yield; const o = W.idx[v] * 3, q = [0, 1, 2].map((c) => W.pos[o + c] + (W.cpos[o + c] - W.pos[o + c]) * k), e = [0, 1, 2].map((c) => (W.nor[o + c] + (W.cnor[o + c] - W.nor[o + c]) * k) / len[c]); let h = 0; for (let c = 0; c < 3; c++) { p[v * 3 + c] = M[c] * q[0] + M[4 + c] * q[1] + M[8 + c] * q[2]; nr[v * 3 + c] = M[c] * e[0] + M[4 + c] * e[1] + M[8 + c] * e[2]; h += nr[v * 3 + c] ** 2; } h = Math.sqrt(h) || 1; for (let c = 0; c < 3; c++) nr[v * 3 + c] /= h; }
    return { p, n: nr };
  }
  // (worked out a few milliseconds a frame, `cutting`: the stone stands as it was for those few frames; in what is saved it is split from the call on)
  function split(n) {
    const i = byN.get(n); if (i === undefined || ore || store.isSplit(n)) return null; const s = list[i], h = { id: rockId(n), x: s.x, z: s.z, size: s.size, height: s.top - s.ground[0], state: 'breaking', pieces: null }, b = { n, i, s, h, T: null, going: -1, goes: TAKE, t: 0, puffed: false };
    h.down = new Promise((go) => { b.onDown = go; }); h.gone = new Promise((go) => { b.onGone = go; }); b.steps = breaking(b); store.split(n); cutting.set(n, b); return h;
  }
  const crack = (b, ms) => { const t0 = performance.now(); while (!b.steps.next().done) if (performance.now() - t0 > ms) return; cutting.delete(b.n); broken.set(b.n, b); if (!ore) land.water?.rockGone(b.n); place(b); dust(b, 1); };
  function* breaking(b) {
    const { n, i, s } = b, y = s.M[13], [gy, gx, gz] = s.ground, l = Math.hypot(gx, 1, gz), sink = Math.max(0.05, Math.min(0.5, 0.05 * s.size)), under = Math.max(heightAt(s.x, s.z), gy) - y, whole = yield* meshNow(i); yield;
    const P = (yield* breakSteps(whole, { pieces: piecesOf(s.size), seed: n + 1, foot: { n: [gx / l, -1 / l, gz / l], d: (sink - under) / l } })).slice(0, MOST); yield;
    // (the ground round it, read once: a square lattice the pieces fall on)
    const R = s.size * 2.2 + 1, K = 28, H = new Float32Array((K + 1) ** 2); for (let b = 0; b <= K; b++) for (let a = 0; a <= K; a++) H[b * (K + 1) + a] = heightAt(s.x + (a / K * 2 - 1) * R, s.z + (b / K * 2 - 1) * R) - y;
    const floor = (x, z) => { const u = Math.max(0, Math.min(K - 1e-3, (x / R + 1) / 2 * K)), v = Math.max(0, Math.min(K - 1e-3, (z / R + 1) / 2 * K)), a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, o = b * (K + 1) + a; return (H[o] * (1 - f) + H[o + 1] * f) * (1 - g) + (H[o + K + 1] * (1 - f) + H[o + K + 2] * f) * g; };
    yield; const r = rig(), T1 = new Tumble(P, { ground: floor, size: s.size, seed: n + 3 }), g = new THREE.BufferGeometry(); yield; let V = 0; for (const p of P) V += p.mesh.p.length / 3; const pos = new Float32Array(V * 3), nor = new Float32Array(V * 3), c = new Float32Array(V * 2); let o = 0;
    P.forEach((p, k) => { pos.set(p.mesh.p, o * 3); nor.set(p.mesh.n, o * 3); for (let v = 0; v < p.mesh.cut.length; v++) { c[(o + v) * 2] = p.mesh.cut[v]; c[(o + v) * 2 + 1] = k; } o += p.mesh.cut.length; r.own.rockAt.value[k].set(...p.at); });
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('rockC', new THREE.BufferAttribute(c, 2)); r.mesh.geometry.dispose(); r.mesh.geometry = g; r.used = true;
    const M = s.M, len = [0, 4, 8].map((q) => Math.hypot(M[q], M[q + 1], M[q + 2])); r.own.rockTurn.value.set(M[0] / len[0], M[1] / len[0], M[2] / len[0], M[4] / len[1], M[5] / len[1], M[6] / len[1], M[8] / len[2], M[9] / len[2], M[10] / len[2]);
    r.own.rockOI.value.fromArray(I, i * 4); r.own.rockOS.value.fromArray(seats, i * 4); r.own.rockOG.value.fromArray(G, i * 3); r.own.rockOY.value = base[i]; r.own.rockGone.value = 0;
    b.T = T1; b.r = r; b.y = y;
  }
  const grey = (i) => { const k = 0.55 + 0.4 * I[i * 4 + 3]; return [0.62 * k + 0.1, 0.6 * k + 0.1, 0.55 * k + 0.08]; };
  function dust(b, k) { const B = bits(); if (!B) return; const s = b.s, r = s.size * 0.34; B.puff({ at: [s.x, s.ground[0] + (k === 1 ? s.size * 0.12 : 0.05), s.z], r, n: Math.round((k === 1 ? 26 : 16) * Math.min(2, 0.6 + s.size / 6)), colour: grey(b.i), chips: k === 1 ? Math.round(30 * Math.min(2, 0.6 + s.size / 6)) : 0, chip: grey(b.i).map((v) => v * 1.25), ground: s.ground[0], push: Math.min(2.2, 0.8 + s.size * 0.12) }); }
  function place(b) { b.T.pieces.forEach((p, k) => { b.r.own.rockPieces.value[k].compose(P3.set(b.s.x + p.at[0], b.y + p.at[1] - (b.sink || 0) * p.r, b.s.z + p.at[2]), Q.set(...p.q), ONE); }); b.r.own.rockGone.value = Math.max(0, b.going); b.r.mesh.visible = on; }
  // (where the pieces lie: what a walker goes round, and what the game takes)
  const lying = (b) => b.T.pieces.map((p) => { let lo = 1e9, top = -1e9, r = 0; for (const c of p.world || p.corners) { top = Math.max(top, c[1]); lo = Math.min(lo, c[1]); r += Math.hypot(c[0], c[2]) / p.corners.length; } return { x: b.s.x + p.at[0], y: b.y + p.at[1], z: b.s.z + p.at[2], r: r * 0.85, top: b.y + p.at[1] + top, height: top - lo }; });
  function stepBreak(b, dt) {
    b.t += dt; b.T.step(dt); if (!b.puffed && b.t > 0.4) { b.puffed = true; dust(b, 2); } if (b.T.state === 'down' && b.h.state === 'breaking') { b.h.state = 'down'; b.h.pieces = lying(b); b.onDown(b.h.pieces); }
    if (b.going >= 0) { b.going += dt / b.goes; b.sink = 0.35 * b.going * b.going; if (b.going >= 1) { b.h.state = 'gone'; b.onDown(b.h.pieces ||= lying(b)); b.onGone(b.h); b.r.used = false; b.r.mesh.visible = false; broken.delete(b.n); return; } } place(b);
  }
  function clear(n, secs = TAKE) { if (cutting.has(n)) crack(cutting.get(n), 1e9); const b = broken.get(n); if (!b) return null; if (b.going < 0) { b.going = 0; b.goes = Math.max(0.1, secs); b.h.pieces ||= lying(b); b.h.state = 'going'; } return b.h.gone; }
  // ---- what is near ----
  function near(x, z, r) {
    const boulders = [], pieces = []; for (let i = 0; i < N; i++) { const dx = X[i * 4] - x, dz = X[i * 4 + 2] - z, far = r + X[i * 4 + 3] * 0.6; if (dx * dx + dz * dz > far * far || gone(i)) continue; const f = footOf(list[i], L); if (Math.hypot(f.x - x, f.z - z) < r + f.r + f.half) boulders.push({ id: rockId(list[i].n), ...f, size: list[i].size, ...(ore ? { site: L.siteOf.get(list[i].n).id } : {}) }); }
    for (const b of broken.values()) if (b.going < 0 && Math.hypot(b.s.x - x, b.s.z - z) < r + b.s.size * 3) for (const p of b.h.pieces || (b.t > 0.7 ? lying(b) : [])) if (Math.hypot(p.x - x, p.z - z) < r + p.r) pieces.push({ id: rockId(b.n), x: p.x, z: p.z, r: p.r, top: p.top, height: p.height, low: p.height < 0.45 }); return { boulders, pieces };
  }
  // (the pieces' own program made ready with the first look: one stands by, unseen)
  if (!ore) rig();
  // (the ones that stand in a river, for its water to break on: water.js)
  if (!ore && land.water?.rocks) { const feet = []; list.forEach((s, i) => { if (gone(i)) return; const R = s.size * 0.6 + 4; let y = 0, m = 0; for (let b = -R; b <= R; b += L.cell * 0.9) for (let a = -R; a <= R; a += L.cell * 0.9) { const k = L.cellAt(s.x + a, s.z + b); if (k >= 0 && L.kind[k] === 5 && isFinite(L.water[k])) { y += L.water[k]; m++; } } if (!m) return;
    const f = footOf(s, L), rim = rimOf(s, f.x, f.z, y / m + 0.15); if (rim) feet.push({ n: s.n, x: f.x, z: f.z, rim }); }); land.water.rocks(feet); }
  return { update, near, split, clear, seat, list, stats, meshes, broken, holder, setSeen(v) { want = { ...v }; }, setTier(t) { const k = t === 'potato' ? 0 : 1; if (k === T) return; T = k; for (const m of [...mats, ...pool.map((p) => p.mesh.material)]) m.needsUpdate = true; }, show(v) { on = v; holder.visible = v; }, mats, get material() { return mats[0]; } };
}
