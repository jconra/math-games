// THE GROUND'S TEXTURE (DINO GROUND 1: the game's maker asked "Can you give some ground texture to the dino lab?").
// The ground keeps land.js's colours as its average; this adds what the ground is made of near the eye, from the photo
// tiles in ground/ (Mathwood's, shrunk) and three painted in code (groundPaint.js: sand, rock in level beds, a noise):
//   soil and plains: short grass with dry grass through it (the three tufts' colours), broad uneven patches of bare earth
//   a wood's floor: leaf litter;  the beaches: fine sand, damp and darker at the water's edge, and on the sea floor under
//   the shallows, fading with depth;  river and lake edges: wet mud and pebbles;  scree and steep ground: stones and earth;
//   cliffs: rock in level beds, laid on from the sides so it never stretches down a face.
// Every tile holds how much each spot differs from the tile's own average (a "ratio"), so far off, where the tile is seen
// averaged by its smaller copies, the ground is exactly land.js's colour, with no line where the detail ends. Edges
// between kinds are broken by the tiles' own heights and a noise; each tile is read twice, turned and shifted, the two
// taking turns by a noise, so it never repeats in rows.
// By quality: Potato two look-ups of one packed tile (grain only); Normal the full mix, shaded by the tiles' heights;
// Gaming the same lit by the tiles' heights in the sun's light, and a finer grain under the feet.
//   const look = makeGroundLook({ renderer, tier, water }); look.dress(material); look.setTier(t); await look.ready
//   (water: DINO SEA 1, water.js's: the sea's floor and the sea's edge drawn from its sums; without it neither)
// `?ground=0` in the address leaves the ground plain (terrain.js does not dress it), to compare.
import * as THREE from 'three';
import { ratioTile, meadowTile, paintSand, paintStrata, paintNoise, packTiles, RATIO } from './groundPaint.js?v=1';
import { looks } from './land.js?v=7';
import { WET, WET_GLSL, RAIN_GLSL } from './wet.js?v=2';

// each tile's size on the ground in metres (the two copies are read at this and at 0.87 of it, turned)
export const TILE = { meadow: 2.6, dirt: 3.3, litter: 2.9, stone: 5.0, sand: 2.3, strataW: 11, strataH: 7, noise: 211, mid: 37, fine: 0.7, pebble: 1.3 };
// the colours of the kinds land.js has no colour for (sRGB): bare earth in the grass, mud at the water's edge, a wood's
// fallen leaves (each drawn toward near the eye only: far off the ground is land.js's colour)
export const COLOURS = { dirt: '#4a4130', mud: '#4d4331', litter: '#31331e', stone: '#4a4640' };
// how far the patches of bare earth and the mud's own colour reach (they fade into land.js's colour between these, metres)
// how strongly each photo tile's grain shows (1 as photographed; less is softer, more painted)
export const CONTRAST = { meadow: 0.6, dirt: 0.8, litter: 1.15 };
export const PATCH_NEAR = 140, PATCH_FAR = 460;
// the cliffs' rock grain is full up to the first, nearly gone by the second (metres)
export const CLIFF_NEAR = 45, CLIFF_FAR = 170;
const TIER_NO = { potato: 0, normal: 1, gaming: 2 };
// (a colour by its sRGB hex, held in the working, linear space, as land.js's vertex colours are)
const lin = (h) => { const c = [1, 3, 5].map((o) => Math.pow(parseInt(h.slice(o, o + 2), 16) / 255, 2.2)); return new THREE.Color().setRGB(c[0], c[1], c[2], THREE.LinearSRGBColorSpace); };

function dataTex(bytes, size, aniso) {
  const t = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.anisotropy = aniso; t.colorSpace = THREE.NoColorSpace; t.needsUpdate = true; return t;
}
async function pixels(url) {
  const img = new Image(); img.src = url; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  return { data: g.getImageData(0, 0, c.width, c.height).data, w: c.width };
}

const VERT_HEAD = `attribute vec4 groundMix;\nvarying vec4 vGMix; varying vec3 vGW; varying vec3 vGN;\n`;
const VERT_BODY = `vGMix = groundMix; vGW = (modelMatrix * vec4(transformed, 1.0)).xyz; vGN = mat3(modelMatrix) * objectNormal;\n`;
const FRAG_HEAD = `
varying vec4 vGMix; varying vec3 vGW; varying vec3 vGN;
uniform sampler2D tMeadow, tDirt, tLitter, tStone, tSand, tStrata, tNoise, tPack;
#ifndef ROCK_TONE
  #define ROCK_TONE 1.0   // (how much darker than the pale the rock is here: terrain.js)
#endif
uniform vec3 uSandCol, uDirtCol, uMudCol, uLitterCol, uStoneCol; uniform float uSeaY;
float gRelief = 0.0, gPool = 0.0, gSoak = 0.0;          // (gPool: a puddle here; gSoak: how wet: the rain, below)
${WET_GLSL}${RAIN_GLSL}vec2 gRot(vec2 p, float a) { float c = cos(a), s = sin(a); return vec2(c * p.x - s * p.y, s * p.x + c * p.y); }
// (a tile read twice, turned and shifted; the two take turns by a noise n, the taller of the two winning near the change)
vec4 gTwo(sampler2D t, vec2 p, float k, float n) {
  vec4 a = texture2D(t, p * k), b = texture2D(t, gRot(p, 2.1) * (k * 1.15) + vec2(0.41, 0.17));
  return mix(a, b, clamp((n - 0.5) * 6.0 + (b.a - a.a) * 1.5 + 0.5, 0.0, 1.0));
}
vec3 gR(vec4 t) { return t.rgb * ${RATIO.toFixed(1)}; }
vec3 gRc(vec4 t, float c) { return mix(vec3(1.0), t.rgb * ${RATIO.toFixed(1)}, c); }
float gL(vec4 t) { return dot(t.rgb, vec3(0.2126, 0.7152, 0.0722)) * ${RATIO.toFixed(1)}; }
#if GROUND_TIER == 2
// (three.js's bump from a height's screen slope, a copy: the ground lit by the tiles' heights)
vec3 gBump(vec3 surf_pos, vec3 surf_norm, float H, float faceDir) {
  vec3 sx = dFdx(surf_pos), sy = dFdy(surf_pos), r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * faceDir; vec2 dh = vec2(dFdx(H), dFdy(H));
  return normalize(abs(det) * surf_norm - sign(det) * (dh.x * r1 + dh.y * r2));
}
#endif
`;
const FRAG_COLOUR = `
{
#ifdef WATER_SHORE
  // (DINO SEA 1: under the sea the floor's own pale sand, rock and dark patches, the same the surface works out: water.js seaBed)
  { float d = uSeaY - vGW.y; if (d > 0.0) diffuseColor.rgb = mix(diffuseColor.rgb, seaBed(vGW.xz, vGMix.y, d), min(1.0, d * 1.6) * min(1.0, vGMix.x + vGMix.y)); }
#endif
  vec3 gBase = diffuseColor.rgb, gn = normalize(vGN), an = abs(gn);
  vec2 gp = vGW.xz;
  float gDist = length(vGW - cameraPosition), gAbove = vGW.y - uSeaY;
  // (a face steeper than about 45 degrees is a cliff face; gentler stony ground is scree)
  float steep = 1.0 - smoothstep(0.55, 0.78, gn.y);
  float wS = vGMix.x, wR = vGMix.y * (1.0 - steep), wC = vGMix.y * steep, wW = vGMix.z, wF = vGMix.w, wG = max(0.0, 1.0 - wS - vGMix.y - wW - wF);
#if GROUND_TIER == 0
  // POTATO: one tile with every kind's grain in its own channel, read once from above and once from the side
  vec4 P = texture2D(tPack, gp / ${TILE.meadow.toFixed(2)});
  float sideS = texture2D(tPack, (an.x > an.z ? vGW.zy : vGW.xy) / vec2(${TILE.strataW.toFixed(1)}, ${TILE.strataH.toFixed(1)})).a * ${RATIO.toFixed(1)};
  // (read once and never turned, the tile would show as a grid from high up: its grain fades out where it is too small to see)
  float pNear = 1.0 - smoothstep(25.0, 70.0, gDist);
  sideS = mix(1.0, sideS, 1.0 - 0.85 * smoothstep(${CLIFF_NEAR.toFixed(1)}, ${CLIFF_FAR.toFixed(1)}, gDist));   // (nor the cliffs')
  diffuseColor.rgb *= mix(1.0 - wC, (P.r * (wG + wW + wF) + P.g * wR + P.b * wS) * ${RATIO.toFixed(1)}, pNear) + sideS * wC;
#else
  vec4 gN = texture2D(tNoise, gp / ${TILE.noise.toFixed(1)}), gM = texture2D(tNoise, gRot(gp, 0.6) / ${TILE.mid.toFixed(1)} + 0.3);
  vec4 tG = gTwo(tMeadow, gp, ${(1 / TILE.meadow).toFixed(4)}, gM.g);
  vec4 tD = gTwo(tDirt, gp, ${(1 / TILE.dirt).toFixed(4)}, gM.b);
  vec4 tL = gTwo(tLitter, gp, ${(1 / TILE.litter).toFixed(4)}, gM.g);
  vec4 tS = gTwo(tStone, gp, ${(1 / TILE.stone).toFixed(4)}, gM.b);
  vec4 tA = gTwo(tSand, gRot(gp, 0.3), ${(1 / TILE.sand).toFixed(4)}, gM.a);
  // (the cliff's rock from the two sides, never from above: beds run level whichever way the face looks)
  vec2 gsz = vec2(${TILE.strataW.toFixed(1)}, ${TILE.strataH.toFixed(1)});
  vec4 tC = mix(texture2D(tStrata, vGW.zy / gsz), texture2D(tStrata, vGW.xy / gsz + vec2(0.5, 0.0)), smoothstep(0.3, 0.7, an.z / (an.x + an.z + 1e-4)));
  // (the rock tile is small: at full strength on a far mountain it showed as even rows and columns. Its grain fades with
  // distance, and the broad beds carry the look on; seen whole, the island is land.js's colours. DINO VIEW 3: these beds were
  // stretched noise, which on black rock nobody saw and on pale rock read as sideways smears)
  float cFine = 1.0 - 0.85 * smoothstep(${CLIFF_NEAR.toFixed(1)}, ${CLIFF_FAR.toFixed(1)}, gDist), gAlong = vGW.x + vGW.z;
  // (each bed a level 7 to 12 m thick, rising and dipping a little along the face, with a shade of its own and a dark seam at
  // its foot, broken here and there; soft by a pixel's width, so none shimmers)
  float bY = vGW.y / 9.5 + (texture2D(tNoise, vec2(gAlong / 700.0, 0.3)).r - 0.5) * 2.2 + (texture2D(tNoise, vec2(0.7, vGW.y / 160.0)).g - 0.5) * 1.6;
  float bI = floor(bY), bF = bY - bI, bW = 0.05 + gDist * 0.00022, bA = fract(sin(bI * 12.9898) * 43758.5453), bB = fract(sin((bI - 1.0) * 12.9898) * 43758.5453);
  float bN = texture2D(tNoise, vec2(gAlong / 120.0 + bI * 0.37, bI * 0.21)).b, bSeam = (1.0 - smoothstep(bW, bW * 2.4, bF)) * smoothstep(0.4, 0.56, bN);
  float cBroad = 1.0 + ((mix(bB, bA, smoothstep(0.0, bW, bF)) - 0.5) * 0.34 - bSeam * 0.34 * min(1.0, 0.1 / bW) + (bN - 0.5) * 0.25) * (1.0 - smoothstep(900.0, 2600.0, gDist));
  tC = mix(vec4(vec3(${(1 / 3).toFixed(4)}), 0.5), tC, cFine);
  // bare earth in broad uneven patches through the grass, fading out far off where land.js's colour takes over
  float gFar = 1.0 - smoothstep(${PATCH_NEAR.toFixed(1)}, ${PATCH_FAR.toFixed(1)}, gDist);
  float wD = wG * smoothstep(0.73, 0.8, gN.r * 0.7 + gM.r * 0.3) * gFar; wG -= wD;
  // the edges between kinds: each kind's share raised where its own tile stands high and by a noise, then only the
  // strongest near the top kept, so an edge is broken and crisp, never a smear and never the line of a cell
  float sG = wG * (0.55 + 0.9 * tG.a) * (0.7 + 0.6 * gM.r), sD = wD * (0.55 + 0.9 * (1.0 - tG.a)) * (0.7 + 0.6 * gN.g);
  float sF = wF * (0.55 + 0.9 * tL.a) * (0.7 + 0.6 * gM.a), sR = wR * (0.55 + 0.9 * tS.a) * (0.7 + 0.6 * gN.b);
  float sC = wC * (0.55 + 0.9 * tC.a), sS = wS * (0.55 + 0.9 * tA.a) * (0.7 + 0.6 * gM.b), sW = wW * (0.55 + 0.9 * tS.a) * (0.7 + 0.6 * gN.a);
  float sMax = max(max(max(sG, sD), max(sF, sR)), max(max(sC, sS), sW)) - 0.16;
  sG = max(sG - sMax, 0.0); sD = max(sD - sMax, 0.0); sF = max(sF - sMax, 0.0); sR = max(sR - sMax, 0.0); sC = max(sC - sMax, 0.0); sS = max(sS - sMax, 0.0); sW = max(sW - sMax, 0.0);
  float sSum = sG + sD + sF + sR + sC + sS + sW + 1e-5;
  // each kind's colour: land.js's colour times its tile's grain (sand, bare earth and mud have their own colours)
  float above = smoothstep(-1.5, 0.3, gAbove), damp = (1.0 - smoothstep(0.32, 0.4, gAbove - 0.3 * (gM.r - 0.4))) * above;   // (DINO SEA 1: a strip a few metres wide, its edge as uneven as the waves left it)
  vec3 cS = mix(gBase * mix(vec3(1.0), gR(tA), exp(-max(0.0, -gAbove) / 6.0)), uSandCol * mix(gR(tA), vec3(1.0), 0.85 * damp) * mix(vec3(1.0), vec3(0.5, 0.52, 0.58), damp), above);   // (wet sand: smooth, dark, a little of the sky in it)
  // (stones are rock-grey even on green ground, the earth between them the ground's own colour)
  float stoneTop = smoothstep(0.3, 0.5, tS.a);
  vec3 cR = mix(gBase * gR(tD) * 0.8, mix(gBase, uStoneCol * ROCK_TONE, 0.6 * gFar) * gR(tS), stoneTop);
  // (wet mud, dark and smooth, with pebbles standing out of it in drifts)
  vec4 tP = texture2D(tStone, gRot(gp, 0.9) / ${TILE.pebble.toFixed(2)});
  float peb = smoothstep(0.58, 0.72, tP.a * (0.55 + 0.6 * gM.g));
  vec3 cW = mix(mix(gBase, uMudCol, 0.85 * gFar) * mix(vec3(1.0), gR(tD), 0.6) * 0.8, mix(gBase, uStoneCol * ROCK_TONE, 0.85 * gFar) * gR(tP), peb);
  // (broad light and dark through the grass and the wood's floor, from the noise over the land: never a repeat)
  float gBroad = 0.86 + 0.28 * gM.r;
  vec3 gCol = (sG * gBroad * gBase * gRc(tG, ${CONTRAST.meadow.toFixed(2)}) + sD * uDirtCol * gRc(tD, ${CONTRAST.dirt.toFixed(2)}) + sF * gBroad * mix(gBase, uLitterCol, 0.85 * gFar) * gRc(tL, ${CONTRAST.litter.toFixed(2)}) + sR * cR + sC * gBase * mix(vec3(1.0), gR(tC) * cBroad, exp(min(0.0, gAbove) / 2.5)) + sS * cS + sW * cW) / sSum;
  float gH = (sG * tG.a + sD * tD.a + sF * tL.a + sR * tS.a + sC * tC.a + sS * tA.a + sW * mix(0.35, tP.a, peb)) / sSum;
  // (hollows a little darker, tops a little lighter: the heights average a half, so the average colour stays)
  gCol *= 0.82 + 0.36 * mix(gH, 0.5, 0.85 * damp * sS / sSum);   // (wet sand lies smooth)
#if GROUND_TIER == 2
  // GAMING: a finer grain under the feet, and the heights lit by the sun (in metres: stones and rock stand out most; the cliffs' 0.13 was 0.6 while the rock was too dark to see it: on pale rock that showed as black speckle, DINO VIEW 3)
  gCol *= mix(1.0, gL(texture2D(tDirt, gRot(gp, 1.3) / ${TILE.fine.toFixed(2)})), 0.3 * (1.0 - smoothstep(3.0, 18.0, gDist)) * (1.0 - sC / sSum));
  gRelief = (sG * 0.05 + sD * 0.03 + sF * 0.05 + sR * 0.16 + sC * 0.13 + sS * 0.02 + sW * 0.08) / sSum * gH * (1.0 - smoothstep(25.0, 110.0, gDist));
#endif
#ifdef WATER_SHORE
  if (wUnder < 0.5) gCol = mix(gBase, gCol, exp(min(0.0, gAbove) / 5.0));   // (seen from above, the small stones and beds are lost in the first few metres of water)
#endif
  diffuseColor.rgb = gCol;
#endif
  if (uFlash > 0.0) diffuseColor.rgb = flashed(diffuseColor.rgb);
  // RAIN (weather.js): the ground soaks it up and goes dark, rock least and bare earth most; and where it lies level, water stands in the hollows its own noise makes, more of it the wetter
  if (uWet.x > 0.0) {
    gSoak = uWet.x * smoothstep(-0.1, 0.3, gAbove); vec3 wetC = wetDark(diffuseColor.rgb, 0.46 - 0.12 * vGMix.y - 0.06 * wS); 
  #if GROUND_TIER > 0
    float lies = gN.g * 0.5 + gM.a * 0.42 + 0.16 * (1.0 - gH) + 0.05 * gM.r; gPool = smoothstep(0.955, 0.988, gn.y) * smoothstep(0.645, 0.7, lies + 0.1 * (gSoak - 1.0)) * smoothstep(0.45, 1.0, gSoak) * (1.0 - 0.85 * wS) * (1.0 - 0.6 * wF) * (1.0 - smoothstep(35.0, 110.0, gDist));
    wetC = mix(wetC, wetC * vec3(0.42, 0.4, 0.36), gPool); gRelief *= 1.0 - gPool;
  #endif
    diffuseColor.rgb = mix(diffuseColor.rgb, wetC, step(0.001, gSoak));
  }
#ifdef WATER_SHORE
  // (a river's or a lake's edge: its last metre dark and wet, seen from far off too)
  diffuseColor.rgb *= 1.0 - 0.5 * smoothstep(0.25, 0.75, vGMix.z);
  // THE EDGE OF THE SEA (DINO SEA 1): rock stained dark a little way up, uneven; on sand the thin water of a wave run up, and its foam
  float eSide = seaSide(gp);
  if (gAbove < 4.0 && gAbove > -0.6 && eSide > 0.0) {
    float eN = texture2D(wRip, gp / 21.0).b, eR = clamp(vGMix.y * 1.4 + wG * 0.7 + wF * 0.7, 0.0, 1.0), top = 0.55 + 1.3 * eN + min(1.4, gDist * 0.0016);
    diffuseColor.rgb *= 1.0 - 0.74 * eSide * eR * (1.0 - smoothstep(top * 0.7, top, gAbove));
  #if GROUND_TIER > 0
    float eS = swash(gp); diffuseColor.rgb *= 1.0 - 0.28 * eSide * (1.0 - eR) * (1.0 - smoothstep(eS - 0.03, eS + 0.02, gAbove)) * step(0.0, gAbove);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), gAbove > -0.03 ? eSide * shoreFoam(gp, gAbove, eR, min(gDist * 0.0004, 0.3)) : 0.0);
  #endif
  }
#endif
}
`;
const FRAG_NORMAL = `
#if GROUND_TIER == 2
  normal = gBump(-vViewPosition, normal, gRelief, faceDirection);
#endif
  if (gSoak > 0.0) {
    vec3 wV = normalize(vViewPosition), wN = normal; float rough = 1.0;
  #if GROUND_TIER > 0
    if (gPool > 0.0) { vec2 rg = uWet.y > 0.0 ? rainRings(vGW.xz, length(vViewPosition) * 0.0011 / max(0.1, abs(wV.y))) : vec2(0.0); if (uStep > 0.0) rg += uStep * 0.3 * vec2(sin(vGW.x * 43.0 + 11.0 * vGW.z + uWet.z * 47.0), sin(vGW.z * 39.0 - 9.0 * vGW.x - uWet.z * 43.0)); wN = normalize(mix(normal, (viewMatrix * vec4(normalize(vec3(-rg.x, 1.0, -rg.y)), 0.0)).xyz, gPool)); normal = wN; rough = 1.0 - gPool; }
  #endif
    totalEmissiveRadiance += gSoak * uWetSky * wetShine(dot(wN, wV), rough) * mix(0.95, 0.75, rough);
  }
#ifdef WATER_SHORE
  // (the light under water comes from all over the surface: seen from above, one steep side of the floor never shines out alone)
  if (wUnder < 0.5) normal = normalize(mix((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, normal, exp(min(0.0, vGW.y - uSeaY) / 2.0)));
#endif
`;

export function makeGroundLook({ renderer, tier = 'normal', base = new URL('./ground/', import.meta.url).href, sea = 0, water = null, breathe = async () => {} } = {}) {
  const grey = () => dataTex(new Uint8Array([85, 85, 85, 128]), 1, 1);   // (a stand-in until the tiles are made: the average, flat)
  const C = looks();
  const U = {
    tMeadow: { value: grey() }, tDirt: { value: grey() }, tLitter: { value: grey() }, tStone: { value: grey() }, tSand: { value: grey() }, tStrata: { value: grey() }, tNoise: { value: grey() }, tPack: { value: grey() },
    uSandCol: { value: new THREE.Color().setRGB(C.sand[0], C.sand[1], C.sand[2], THREE.LinearSRGBColorSpace) }, uDirtCol: { value: lin(COLOURS.dirt) }, uMudCol: { value: lin(COLOURS.mud) }, uLitterCol: { value: lin(COLOURS.litter) }, uStoneCol: { value: lin(COLOURS.stone) }, uSeaY: { value: sea },
  };
  let t = TIER_NO[tier] ?? 1; const mats = [];
  const aniso = () => Math.min(renderer.capabilities.getMaxAnisotropy(), t === 2 ? 8 : t === 1 ? 4 : 1);
  // (the tiles: the photo ones made into ratios, the painted ones painted, a packed one for Potato; ~0.3 s on a desktop)
  const ready = (async () => {
    const [med, dry, dirt, litter, stone] = await Promise.all(['grassMed', 'grassDry', 'dirt', 'forest', 'rocks'].map((f) => pixels(base + f + '.jpg')));
    const w = med.w, a = aniso();
    // (breathe: waits for a frame when this one has had enough (island.js), so the tiles are made one at a time)
    const tile = async (f) => { const v = f(); await breathe(); return v; };
    const mix = await tile(() => meadowTile(med.data, dry.data, w)), meadow = await tile(() => ratioTile(mix, w, w)), rd = await tile(() => ratioTile(dirt.data, w, w)), rl = await tile(() => ratioTile(litter.data, w, w)), rs = await tile(() => ratioTile(stone.data, w, w));
    const sand = await tile(() => paintSand(256)), strata = await tile(() => paintStrata(512)), noise = await tile(() => paintNoise(256));
    // (Potato's packed tile: meadow, stones, sand, and the rock's beds, each brightness in its own channel, at the meadow's size)
    const up = (src, from, to) => { const o = new Uint8Array(to * to * 4); for (let y = 0; y < to; y++) for (let x = 0; x < to; x++) { const s = ((y * from / to | 0) * from + (x * from / to | 0)) * 4; o.set(src.subarray(s, s + 4), (y * to + x) * 4); } return o; };
    const pack = await tile(() => packTiles(meadow, rs, up(sand, 256, w), up(strata, 512, w)));
    const set = (k, bytes, size) => { U[k].value.dispose(); U[k].value = dataTex(bytes, size, a); };
    set('tMeadow', meadow, w); set('tDirt', rd, w); set('tLitter', rl, w); set('tStone', rs, w); set('tSand', sand, 256); set('tStrata', strata, 512); set('tNoise', noise, 256); set('tPack', pack, w);
  })();
  function dress(m) {
    if (m.userData.groundLook) return; m.userData.groundLook = true; mats.push(m);
    const prev = m.onBeforeCompile, prevKey = m.customProgramCacheKey;
    m.onBeforeCompile = (sh, r) => {
      Object.assign(sh.uniforms, U, WET, water ? water.uniforms : null);
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + VERT_HEAD).replace('#include <project_vertex>', '#include <project_vertex>\n' + VERT_BODY);
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define GROUND_TIER ' + t + '\n' + (water ? '#define WATER_SHORE\n' + water.glsl : '') + FRAG_HEAD).replace('#include <color_fragment>', '#include <color_fragment>\n' + FRAG_COLOUR).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + FRAG_NORMAL);
      if (prev) prev(sh, r);       // (another look laid on this material, sea.js's, still holds)
    };
    m.customProgramCacheKey = () => 'ground' + t + (prevKey && prevKey !== THREE.Material.prototype.customProgramCacheKey ? '|' + prevKey.call(m) : '');
    m.extensions = { ...(m.extensions || {}), derivatives: true };
    m.needsUpdate = true;
  }
  return {
    dress, ready, uniforms: U,
    setTier(tt) { const n = TIER_NO[tt] ?? 1; if (n === t) return; t = n; const a = aniso(); for (const k in U) if (U[k].value && U[k].value.isTexture) { U[k].value.anisotropy = a; U[k].value.needsUpdate = true; } for (const m of mats) m.needsUpdate = true; },
  };
}
