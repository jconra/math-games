// THE WATER (PLANETS 3 ruling 8; the game's maker, 2026-11-30: "Others might have actual lakes and ponds"): the ponds of
// the Pond meadow, the lakes of the Lake meadow and of Earth's meadow, the oasis pools of the Oasis canyon. The land has
// them already (src/planet/features.js: each a shallow bowl under its level, at most 0.8 m deep, its level the lowest of
// the land round it so it can never spill; land.lakes, land.waterAt); this is their picture: ONE mesh for all of a
// world's water, one draw, a flat sheet at each one's level over its bowl.
//
//   const water = makeWater({ land, look, ground, quality })     null on a world with none
//   water.mesh (added to the scene), water.update(camera, dt), water.stats, water.dispose()
//
// The cheap trick: no second picture of the world, no reflection camera. It shows only where the ground is under its
// level (the heights picture the card has already: src/planet/ground.js), so its shore is the land's own and soft over
// the last few centimetres; it mirrors the world's own sky (overhead to horizon, its clouds on high), more of it the
// lower the angle, and a dark band of the far shore where the mirrored ray rises only a little; seen straight down it
// shows its bed through the shallows and its own colour where it is deep; slow ripples from the ground's grain picture
// that exists, a glint toward the sun where the land's light picture says the sun reaches, the haze as the ground takes it.
// Drawn round the camera at the land's copies (it repeats every 2 km, as the ground does), lowered by the planet's curve
// as the ground is; far off raised a little over the ground's coarser far copies, so a lake does not shrink from afar.
import * as THREE from 'three';
import { SKY_GLSL } from './cloudSky.js';
import { HAZE_GLSL, HEIGHT_GLSL } from './ground.js';

// sides of each sheet, and its rings (a ring each `ring` metres, so a big lake's sheet follows the planet's curve);
// ripples (`ripple` how strong, at two sizes in metres, sliding at `slide` m/s, gone by `rippleFar` metres); how much
// the sheet is raised far off (`lift` metres a metre past `liftFrom`); the far shore's band in the mirror (up to `shore`
// of the land's colour where the mirrored ray rises less than `shoreRise`); how clear the shallows are (`clear` at the
// shore, `deepAt` metres down it is its own colour)
export const WATER_LOOK = { sides: 36, ring: 28, ripple: 0.09, stretch: 2.5, sunIn: 0.3, mirror: 0.85, mirrorLeast: 0.12, skyDim: 0.62, sizes: [7.0, 2.3], slide: [0.05, 0.03], rippleFar: [40, 320], lift: 0.0015, liftFrom: 80,
  shore: 0.75, shoreRise: 0.06, clear: 0.55, deep: 0.92, deepAt: 0.35, edge: 0.15, glint: 300 };

const VERT = /* glsl */`
uniform vec3 uCam; uniform float uCurve;
attribute float aLevel;
varying vec3 vWorld; varying float vDist;
void main() {
  vec4 w = instanceMatrix * vec4(position, 1.0);
  vec2 dw = w.xz - uCam.xz; float d2 = dot(dw, dw), d = sqrt(d2);
  vWorld = vec3(w.x, aLevel, w.z); vDist = sqrt(d2 + (uCam.y - aLevel) * (uCam.y - aLevel));
  // (lowered by the planet's curve as the ground is; far off raised a little over the ground's coarser copies of its
  // heights, which average a bowl with its banks: where it is dry the sheet is not drawn at all, so nothing shows over land)
  float lift = max(0.0, d - ${WATER_LOOK.liftFrom.toFixed(1)}) * ${WATER_LOOK.lift.toFixed(5)};
  gl_Position = projectionMatrix * viewMatrix * vec4(w.x, aLevel + lift - d2 * uCurve, w.z, 1.0);
}`;

const FRAG = /* glsl */`
${HEIGHT_GLSL}
uniform sampler2D uL, uDetail, uMK;
uniform vec3 uWater, uShore, uSunDir, uSunCol, uAmbSky, uAmbGround; uniform float uAmbPow, uTime;
varying vec3 vWorld; varying float vDist;
${SKY_GLSL}
${HAZE_GLSL}
#ifndef WATER_CLOUDS
// (on medium and low the sky's own colours mirrored with no clouds: the clouds are twenty noise reads a pixel)
vec3 mirrorSky(vec3 dir) { float up = pow(clamp(dir.y, 0.0, 1.0), 0.55); return mix(mix(skyHorizon, skyToward, skyTowardSun(dir) * (1.0 - up * 0.7)), skyZenith, up); }
#endif
void main() {
  // how deep it is here: its level over the ground (the heights as the ground has them); dry, nothing
  float depth = vWorld.y - heightAt(vWorld.xz, 0.0);
  if (depth <= 0.0) discard;
  // (and only where the beds' and lakes' mark says water may be, its nearest sample as land.waterAt reads it: past a
  // bank the land may lie under the level, and there it is dry land)
  if (texelFetch(uMK, ivec2(floor((vWorld.xz + 0.5 * uP) / uT + 0.5)) & ivec2(int(uN) - 1), 0).r == 0.0) discard;
  vec2 uv = (vWorld.xz + 0.5 * uP) / uP + 0.5 / uN;
  vec4 L = texture2D(uL, uv);
  // the ripples: the grain picture read at two sizes, sliding slowly two ways, fading with distance
  // (and calmer seen at a low angle, where a pixel covers many ripples: so the far water mirrors its far shore)
  vec3 v = normalize(vWorld - cameraPosition);
  float rk = ${WATER_LOOK.ripple.toFixed(3)} * (1.0 - smoothstep(${WATER_LOOK.rippleFar[0].toFixed(1)}, ${WATER_LOOK.rippleFar[1].toFixed(1)}, vDist)) * mix(0.2, 1.0, smoothstep(0.02, 0.25, -v.y));
  // (long ripples across the wind, stretched ${WATER_LOOK.stretch} times along it)
  vec2 q = vec2(vWorld.x * 0.8 + vWorld.z * 0.6, (vWorld.z * 0.8 - vWorld.x * 0.6) * ${WATER_LOOK.stretch.toFixed(2)});
  vec4 r1 = texture2D(uDetail, (q + vec2(${WATER_LOOK.slide[0].toFixed(3)}, ${WATER_LOOK.slide[1].toFixed(3)}) * uTime) / ${WATER_LOOK.sizes[0].toFixed(2)});
  vec4 r2 = texture2D(uDetail, (q - vec2(${WATER_LOOK.slide[1].toFixed(3)}, -${WATER_LOOK.slide[0].toFixed(3)}) * uTime) / ${WATER_LOOK.sizes[1].toFixed(2)} + 0.37);
  vec3 n = normalize(vec3((r1.r - 0.5 + (r2.r - 0.5) * 0.7) * rk, 1.0, (r1.g - 0.5 + (r2.g - 0.5) * 0.7) * rk));
  vec3 R = reflect(v, n); R.y = abs(R.y);
  // the mirror: the world's own sky, its far shore a dark band low in it
  #ifdef WATER_CLOUDS
  skyDiscK = 0.0;
  vec3 sky = skyAt(vWorld, R);
  #else
  vec3 sky = mirrorSky(R);
  #endif
  sky *= ${WATER_LOOK.skyDim.toFixed(2)};      // (a little darker than the sky itself, as water is)
  sky = mix(sky, uShore * (0.55 + 0.45 * L.g), ${WATER_LOOK.shore.toFixed(2)} * (1.0 - smoothstep(0.0, ${WATER_LOOK.shoreRise.toFixed(3)}, R.y)));
  // how much it mirrors (Schlick): looking across nearly all of it, straight down little
  float c = max(dot(-v, n), 0.0), F = (${WATER_LOOK.mirrorLeast.toFixed(2)} + (1.0 - ${WATER_LOOK.mirrorLeast.toFixed(2)}) * pow(1.0 - c, 5.0)) * ${WATER_LOOK.mirror.toFixed(2)};
  // its own colour, lit as the ground is (dimmed in the land's shade); clear in the shallows, so the bed shows
  vec3 body = uWater * (uSunCol * max(uSunDir.y, 0.0) * L.r * ${WATER_LOOK.sunIn.toFixed(2)} + mix(uAmbGround, uAmbSky, 0.8) * uAmbPow * L.g);
  float deep = smoothstep(0.05, ${WATER_LOOK.deepAt.toFixed(2)}, depth), op = mix(${WATER_LOOK.clear.toFixed(2)}, ${WATER_LOOK.deep.toFixed(2)}, deep);
  float a = F + (1.0 - F) * op;
  vec3 col = (F * sky + (1.0 - F) * op * body) / max(a, 1e-3);
  // the glint toward the sun, where the sun reaches
  col += uSunCol * pow(max(dot(R, uSunDir), 0.0), ${WATER_LOOK.glint.toFixed(1)}) * 3.0 * L.r / max(a, 0.3);
  // the haze, as the ground takes it
  col = mix(col, skyAt(cameraPosition, v), max(hazeAmt(cameraPosition, vWorld), horizonAmt(cameraPosition, vWorld)));
  // (its edge soft over the last few centimetres, so the shore is the land's own line, not the heights' 2 m steps)
  gl_FragColor = vec4(col, a * smoothstep(0.0, ${WATER_LOOK.edge.toFixed(2)}, depth));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// one sheet for each lake: a fan of rings out to past its most ragged shore, at its level
export function waterSheets(lakes) {
  const pos = [], lev = [], idx = [], S = WATER_LOOK.sides;
  for (const b of lakes) {
    const R = b.reach - b.edge + 2, rings = Math.max(1, Math.min(8, Math.ceil(R / WATER_LOOK.ring))), o = pos.length / 3;
    pos.push(b.x, 0, b.z); lev.push(b.level);
    for (let r = 1; r <= rings; r++) for (let s = 0; s < S; s++) { const a = s / S * Math.PI * 2, d = R * r / rings; pos.push(b.x + Math.cos(a) * d, 0, b.z + Math.sin(a) * d); lev.push(b.level); }
    for (let s = 0; s < S; s++) idx.push(o, o + 1 + (s + 1) % S, o + 1 + s);
    for (let r = 1; r < rings; r++) for (let s = 0; s < S; s++) {
      const a = o + 1 + (r - 1) * S + s, b2 = o + 1 + (r - 1) * S + (s + 1) % S, c = a + S, d = b2 + S;
      idx.push(a, b2, c, b2, d, c);
    }
  }
  return { pos: Float32Array.from(pos), lev: Float32Array.from(lev), idx };
}

export function makeWater({ land, look, ground, quality = 'medium' }) {
  const lakes = land.lakes || []; if (!lakes.length || !look.air) return null;
  const t0 = performance.now(), { pos, lev, idx } = waterSheets(lakes);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('aLevel', new THREE.BufferAttribute(lev, 1)); geo.setIndex(idx);
  const G = ground.U, col = (c) => new THREE.Color().setRGB(c[0], c[1], c[2], THREE.SRGBColorSpace);
  // (the far shore's colour in the mirror: the land's own, its grass on a meadow, its rock and sand on a canyon, darker)
  const shore = new THREE.Color().copy(col(look.grass || look.dust)).lerp(col(look.rock), 0.35).multiplyScalar(0.5);
  // (the ground's own uniforms, shared, so the heights, the light, the sky and the haze are the ground's exactly)
  const U = {};
  for (const k of ['uH', 'uN', 'uT', 'uP', 'uL', 'uDetail', 'uMK', 'uCam', 'uCurve', 'uHaze', 'uHazeH', 'uHazeBase', 'uSunDir', 'uSunCol', 'uAmbSky', 'uAmbGround', 'uAmbPow',
    'skyHorizon', 'skyZenith', 'cloudOn', 'cloudCover', 'cloudSoft', 'cloudScale', 'cloudHeight', 'cloudSpeed', 'skyTime', 'sunDirSky', 'skyToward', 'glowCol', 'sunDisc', 'cloudLit', 'cloudLitAway', 'moonDir', 'starAmt', 'moonAmt']) if (G[k]) U[k] = G[k];
  Object.assign(U, { uWater: { value: col(look.water || look.dark) }, uShore: { value: shore }, uTime: { value: 0 } });
  const material = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: U, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, defines: quality === 'high' ? { WATER_CLOUDS: 1 } : {} });
  // (drawn at the land's nine copies round the camera's: one draw)
  const mesh = new THREE.InstancedMesh(geo, material, 9); mesh.name = 'planet:water'; mesh.frustumCulled = false; mesh.renderOrder = 1;
  const P = land.width, M = new THREE.Matrix4();
  let tx = NaN, tz = NaN;
  const stats = { lakes: lakes.length, tris: idx.length / 3 * 9, draws: 1, buildMs: 0 };
  function update(camera, dt = 0) {
    U.uTime.value = (U.uTime.value + dt) % 10000;
    const ix = Math.round(camera.position.x / P), iz = Math.round(camera.position.z / P);
    if (ix === tx && iz === tz) return;
    tx = ix; tz = iz; let k = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) mesh.setMatrixAt(k++, M.makeTranslation((ix + i) * P, 0, (iz + j) * P));
    mesh.instanceMatrix.needsUpdate = true;
  }
  stats.buildMs = Math.round(performance.now() - t0);
  return { mesh, U, stats, update, dispose() { geo.dispose(); material.dispose(); mesh.dispose(); } };
}
