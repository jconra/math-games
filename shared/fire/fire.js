// A FIRE WHOSE LOGS GLOW (shared by the games and the labs; it needs three.js and nothing else).
//
// The game's maker liked fires in another game where the logs themselves are the show: nearly black char with a net of
// cracks glowing orange to yellow, hottest toward the heart, a soft glow between the logs and hardly any flames. This is
// our own fire made that way, all in code (no model files, no photographs):
//   the logs    a few flat-sided prisms each (split firewood), one mesh with the bed of embers and ash under them. Their
//               skin is worked out per pixel from one small picture painted here once (a net of cracks round blocks of
//               char, a shade for each block, a soft noise): plain wood when the fire is laid cold, char spreading out
//               from the heart as it catches, the cracks glowing yellow-white deep in, then orange, then dull red toward
//               the cold ends, breathing slowly and unevenly; grey ash over the blocks as it dies, the cracks alone
//               glowing dim in the embers.
//   the glow    one more mesh, its light added to what is behind it: a soft glow between the logs, a few small flames
//               licking up (cards), a spark now and then, and the warm flicker on the ground round the fire (no real
//               light: a three.js light would make every lit thing in a big scene costlier).
// So a fire is two draws, and every fire on the page shares the same two materials (one shader each, built once).
//
// NOTHING ON THE PROCESSOR EACH FRAME: everything that moves is worked out on the graphics card from one shared clock.
// A fire's state is a "life" number that runs 0 (laid, cold) .. 1 (burning) .. 2 (embers), and each fire carries in its
// vertices only where its life started, where it is going and when: { from, to, start, seconds }. Changing state writes
// those four numbers once (one small upload); nothing is written while it burns. The page's clock: performance.now(), or
// the page's own (setFireClock) so a paused lab or a film can step it.
//
//   const F = makeFire({ width, logs, lay, lean, sides, hot, flames, sparks, seed, quality, ground, wood, state })
//     width     metres across the fire's logs (a small campfire 0.9, a hearth's 0.6, a big fire 1.8)
//     logs      how many; lay: 'tent' (leaning in to a point), 'star' (lying flat, their ends pushed together),
//               'cabin' (crossed in pairs, square), 'across' (laid side by side, as on a hearth's andirons),
//               'heap' (short pieces in a low pile: a bed of coals, for a furnace mouth or a smelter)
//     lean      degrees up from the ground for 'tent'; sides: faces round a log (4 squared .. 7 nearly round)
//     hot       how hot (0.3 .. 1.6: how far and how bright the glow reaches); flames: 0 none .. 2 lively; sparks 0 .. 2
//     quality   'potato' | 'normal' | 'gaming' (how many faces, flames and sparks; the shader's finer cracks)
//     ground    (x, z) -> the ground's height there, relative to the fire's foot, in the fire's own frame (for the
//               glow laid on it); default flat
//     logList   [{ a: [x, y, z], b: [x, y, z], r }]: lay these logs instead (a: the outer end, b: the end toward the heart)
//     heart     [x, y, z] the heart of the fire (default: worked out from the lay)
//     wood      [r, g, b] the cold wood's colour (0 .. 1, sRGB), bark [r, g, b]
//     state     where it starts: 'cold' | 'catching' | 'burning' | 'dying' | 'embers' (default 'burning')
//   F.group                  add it to the scene; move and turn it as any object (it can be scaled, too)
//   F.set(state, { catch, die })   change state: catching takes `catch` seconds to burn up (default 6), dying `die`
//                            seconds to embers (default 40); burning and embers then hold until told otherwise
//   F.light()                cold or embers -> catching; F.douse() -> dying
//   F.levels(out?)           what it is now (a few sums): { life, phase, heat, flames, char, ash } (0 .. 1 each but life)
//   F.update(camera?)        optional, each frame: hides the fire past F.far metres from the camera (default 160)
//   F.info                   { triangles, draws, logs, flames, sparks }
//   F.dispose()
//   FIRE_U                   the shared settings every fire reads: uBright (how bright the glow, 1 at dusk; more for
//                            daylight), uWind (vec2: which way and how hard the flames lean), uPatch (the ground glow's
//                            strength), uTime (the clock: set by itself before each draw)
//   setFireClock(fn)         seconds, for the whole page (default performance.now() / 1000)
//   fireLevels(life)         the same sums as F.levels for any life number
//   warmTouch(material)      lets a MeshStandard/Lambert/Phong material take the fires' warm light on its faces toward
//                            them (up to four fires: setWarmth(i, worldPosition, strength, reach)), for stones in a
//                            ring and what stands near; no real light
import * as THREE from 'three';

export const FIRE_STATES = ['cold', 'catching', 'burning', 'dying', 'embers'];
const LIFE = { cold: 0, catching: 1, burning: 1, dying: 2, embers: 2 };

// THE SIZES: a few ready-made fires. Settings any fire can take: a furnace mouth or a smelter would be a 'heap' with few
// flames and a high `hot` (none of those props built here).
export const FIRE_SIZES = {
  camp: { label: 'Small campfire', tip: 'A camp\'s cooking fire in a ring of stones: four split logs leaning in to a point, a little under a metre across.', s: { width: 0.9, logs: 4, lay: 'tent', lean: 38, sides: 5, hot: 1, flames: 1, sparks: 1 } },
  star: { label: 'Cowboy star fire', tip: 'Five logs lying flat on the ground with their ends pushed together in the middle, pushed in further as they burn: the trail\'s way to make a few logs last the night.', s: { width: 1.4, logs: 5, lay: 'star', lean: 0, sides: 6, hot: 0.9, flames: 0.7, sparks: 0.8 } },
  hearth: { label: 'Hearth fire', tip: 'Logs laid across a fireplace\'s andirons: two side by side and one across them, about 60 centimetres across.', s: { width: 0.6, logs: 3, lay: 'across', lean: 0, sides: 6, hot: 1, flames: 0.9, sparks: 0.6 } },
  big: { label: 'Big fire', tip: 'A bonfire: seven heavy logs leaning in, nearly two metres across, more flames and sparks.', s: { width: 1.8, logs: 7, lay: 'tent', lean: 46, sides: 5, hot: 1.25, flames: 1.4, sparks: 1.6 } },
  cabin: { label: 'Log-cabin lay', tip: 'Logs crossed in pairs, each pair on the last, square like a cabin\'s corner: burns evenly, a good bed of coals.', s: { width: 0.9, logs: 6, lay: 'cabin', lean: 0, sides: 4, hot: 1, flames: 0.9, sparks: 1 } },
  coals: { label: 'Bed of coals', tip: 'Short pieces in a low pile, hardly a flame: what a furnace mouth or a smelter\'s hearth would hold.', s: { width: 0.8, logs: 9, lay: 'heap', lean: 0, sides: 5, hot: 1.4, flames: 0.25, sparks: 0.5 } },
};
export const FIRE_DEFAULTS = { width: 0.9, logs: 4, lay: 'tent', lean: 38, sides: 5, hot: 1, flames: 1, sparks: 1, seed: 0, quality: 'normal' };
const QUAL = {
  potato: { rings: 2, flames: 0.6, sparks: 0.35, patch: 4, fine: 0 },
  normal: { rings: 4, flames: 1, sparks: 1, patch: 8, fine: 0 },
  gaming: { rings: 6, flames: 1.4, sparks: 1.6, patch: 10, fine: 1 },
};

// THE SUMS from a life number (the same in the shaders, LEVELS_GLSL): how much heat in the cracks, how big the flames,
// how much of the wood has charred, how much ash lies over it
export const EMBER = 0.42;   // the embers' heat, against the burning fire's 1
export function fireLevels(L, out = {}) {
  const ss = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  out.life = L;
  out.heat = L < 1 ? ss(0.05, 1, L) : L < 2 ? 1 + (EMBER - 1) * ss(1, 2, L) : EMBER * (1 - ss(2, 3, L));
  out.flames = L < 1 ? ss(0.03, 0.45, L) * (1 + 0.45 * Math.sin(Math.min(1, L) * Math.PI)) : 1 - ss(1, 1.65, L);
  out.char = Math.min(1, Math.max(0, L * 1.4));
  out.ash = ss(1.15, 2, L);
  return out;
}
const LEVELS_GLSL = `
  vec4 fireLev(float L) {   // x heat, y flames, z char, w ash (as fireLevels)
    float heat = L < 1.0 ? smoothstep(0.05, 1.0, L) : (L < 2.0 ? mix(1.0, ${EMBER.toFixed(3)}, smoothstep(1.0, 2.0, L)) : ${EMBER.toFixed(3)} * (1.0 - smoothstep(2.0, 3.0, L)));
    float fl = L < 1.0 ? smoothstep(0.03, 0.45, L) * (1.0 + 0.45 * sin(min(1.0, L) * 3.14159)) : 1.0 - smoothstep(1.0, 1.65, L);
    return vec4(heat, fl, clamp(L * 1.4, 0.0, 1.0), smoothstep(1.15, 2.0, L));
  }
  float fireLife(vec4 a) { return mix(a.x, a.y, clamp((uTime - a.z) / max(a.w, 1e-3), 0.0, 1.0)); }
  float fh1(float n) { return fract(sin(n) * 43758.5453); }
  float fvn(float x) { float i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f); return mix(fh1(i), fh1(i + 1.0), f); }
  // a slow, uneven breath (0 .. 1): three noises at speeds that never line up, each fire from its own place in them
  float fireBreath(float t, float s) { return 0.55 * fvn(t * 0.42 + s) + 0.3 * fvn(t * 1.13 + s * 1.7) + 0.15 * fvn(t * 3.7 + s * 2.3); }
`;

// ── THE SHARED SETTINGS AND CLOCK ────────────────────────────────────────────────────────────────────────────────
export const FIRE_U = {
  uTime: { value: 0 }, uBright: { value: 1 }, uWind: { value: new THREE.Vector2(0, 0) }, uPatch: { value: 0.14 }, uCrack: { value: null },
};
let clock = () => performance.now() / 1000, stamp = -1;
export function setFireClock(fn) { clock = fn || (() => performance.now() / 1000); }
export const fireNow = () => clock();
function tickClock() { const t = clock(); if (t !== stamp) { stamp = t; FIRE_U.uTime.value = t; } }

// ── THE PICTURE: painted once. A tileable 256 x 256 sheet: R how far in from the nearest crack (0 on it, 1 in the middle
// of a block), G the block's own shade, B a soft noise (wood grain, the flames' licks), A finer cracks (half the size) ──
let crackTex = null;
function rngOf(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function cells(G, jitter, seed) {
  const r = rngOf(seed), P = new Float32Array(G * G * 3);
  for (let j = 0; j < G; j++) for (let i = 0; i < G; i++) { const k = (j * G + i) * 3; P[k] = i + 0.5 + (r() - 0.5) * jitter; P[k + 1] = j + 0.5 + (r() - 0.5) * jitter; P[k + 2] = r(); }
  // (the edge's distance to the nearest border between two cells: Inigo Quilez's way, exact for straight borders)
  return (x, y) => {
    const ci = Math.floor(x), cj = Math.floor(y); let bd = 1e9, bx = 0, by = 0, bv = 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      const ii = ci + di, jj = cj + dj, wi = ((ii % G) + G) % G, wj = ((jj % G) + G) % G, k = (wj * G + wi) * 3;
      const px = P[k] + (ii - wi), py = P[k + 1] + (jj - wj), d = (px - x) ** 2 + (py - y) ** 2;
      if (d < bd) { bd = d; bx = px; by = py; bv = P[k + 2]; }
    }
    let e = 1e9;
    for (let dj = -2; dj <= 2; dj++) for (let di = -2; di <= 2; di++) {
      const ii = ci + di, jj = cj + dj, wi = ((ii % G) + G) % G, wj = ((jj % G) + G) % G, k = (wj * G + wi) * 3;
      const px = P[k] + (ii - wi), py = P[k + 1] + (jj - wj);
      const dx = px - bx, dy = py - by, L = Math.hypot(dx, dy); if (L < 1e-5) continue;
      const d = ((bx + px) / 2 - x) * dx / L + ((by + py) / 2 - y) * dy / L;
      if (d < e) e = d;
    }
    return [e, bv];
  };
}
export function crackTexture() {
  if (crackTex) return crackTex;
  const N = 256, G1 = 8, G2 = 16, A = cells(G1, 0.85, 11), B = cells(G2, 0.9, 23), d = new Uint8Array(N * N * 4);
  // a tileable value noise in three octaves
  const vr = rngOf(5), V = [8, 16, 32].map((g) => { const a = new Float32Array(g * g); for (let i = 0; i < a.length; i++) a[i] = vr(); return { g, a }; });
  const vn = (x, y, { g, a }) => { const X = x * g, Y = y * g, i = Math.floor(X), j = Math.floor(Y), fx = X - i, fy = Y - j, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
    const at = (p, q) => a[(((q % g) + g) % g) * g + (((p % g) + g) % g)]; return (at(i, j) * (1 - sx) + at(i + 1, j) * sx) * (1 - sy) + (at(i, j + 1) * (1 - sx) + at(i + 1, j + 1) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = (x + 0.5) / N, v = (y + 0.5) / N, [e1, s1] = A(u * G1, v * G1), [e2] = B(u * G2, v * G2), k = (y * N + x) * 4;
    d[k] = Math.min(255, Math.round(Math.min(1, e1 / 0.42) * 255));
    d[k + 1] = Math.round(s1 * 255);
    d[k + 2] = Math.round(Math.min(1, Math.max(0, 0.55 * vn(u, v, V[0]) + 0.3 * vn(u, v, V[1]) + 0.15 * vn(u, v, V[2]))) * 255);
    d[k + 3] = Math.min(255, Math.round(Math.min(1, e2 / 0.42) * 255));
  }
  crackTex = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  crackTex.wrapS = crackTex.wrapT = THREE.RepeatWrapping; crackTex.magFilter = THREE.LinearFilter; crackTex.minFilter = THREE.LinearMipmapLinearFilter;
  crackTex.generateMipmaps = true; crackTex.needsUpdate = true; crackTex.name = 'fire-cracks';
  FIRE_U.uCrack.value = crackTex;
  return crackTex;
}

// ── THE LOGS' MATERIAL (shared by every fire): three's standard material, its colour and glow worked out per pixel ──
const mats = {};
function logMaterial(quality) {
  const key = 'logs-' + (QUAL[quality] ? quality : 'normal');
  if (mats[key]) return mats[key];
  crackTexture();
  const fine = QUAL[quality] ? QUAL[quality].fine : 0;
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  m.name = 'fire-logs';
  m.onBeforeCompile = (sh) => {
    for (const k of ['uTime', 'uBright', 'uCrack']) sh.uniforms[k] = FIRE_U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        attribute vec4 aLife; attribute vec4 aFire; attribute vec3 aInfo; attribute vec3 aWood;
        varying vec4 vLev; varying vec2 vFUv; varying vec3 vInfo; varying float vBreath; varying vec3 vWood; varying float vHotMul;
        ${LEVELS_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float L = fireLife(aLife); vLev = fireLev(L);
          vFUv = uv; vInfo = aInfo; vWood = aWood; vHotMul = aFire.x;
          // (each part of the fire breathes from its own place in the noise: slow waves crawl over the logs)
          vBreath = fireBreath(uTime, aFire.z * 17.0 + dot(position, vec3(1.7, 2.3, 1.1)) / max(aFire.w, 0.2) * 0.9);
          // (burnt down: the logs sink and draw in toward the middle as the ash comes)
          if (aInfo.y < 1.5 || aInfo.y > 2.5) { transformed.y *= 1.0 - 0.45 * vLev.w; transformed.xz *= 1.0 - 0.08 * vLev.w; } }`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uBright; uniform sampler2D uCrack;
        varying vec4 vLev; varying vec2 vFUv; varying vec3 vInfo; varying float vBreath; varying vec3 vWood; varying float vHotMul;
        // the glow's colour by how hot (0 .. 1.3): dull red, orange, yellow, nearly white
        vec3 fireRamp(float h) {
          vec3 c = mix(vec3(0.4, 0.02, 0.0), vec3(1.0, 0.2, 0.01), smoothstep(0.0, 0.5, h));
          c = mix(c, vec3(1.0, 0.5, 0.08), smoothstep(0.45, 0.9, h));
          return mix(c, vec3(1.0, 0.82, 0.45), smoothstep(0.9, 1.35, h));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fireGlow = vec3(0.0);
        { float kind = vInfo.y, seed = vInfo.z;
          bool cap = kind > 0.5 && kind < 1.5, bed = kind > 1.5 && kind < 2.5, bark = kind > 2.5;
          // (the blocks a little longer along the grain than across; their borders wobble: the picture is looked up
          // through a soft noise)
          vec2 uvA = vFUv * (bed ? vec2(0.5) : vec2(0.21, 0.33));
          vec2 wob = vec2(texture2D(uCrack, vFUv * 0.07 + seed * 1.3).b, texture2D(uCrack, vFUv * 0.07 + seed * 2.1 + 0.37).b) - 0.5;
          vec2 wob2 = vec2(texture2D(uCrack, vFUv * 0.31 + seed * 0.7).b, texture2D(uCrack, vFUv * 0.31 + seed * 1.9 + 0.61).b) - 0.5;
          vec2 q = uvA + wob * 0.24 + wob2 * 0.07 + vec2(seed * 7.13, seed * 3.71);
          vec4 T = texture2D(uCrack, q);
          float edge = T.r, block = T.g;
          // (finer cracks splitting the bigger blocks, the more so where it's hot: two sizes, so it never reads as a net)
          float fineE = texture2D(uCrack, q * 1.37 + vec2(0.31, 0.17)).a;
          if (cap) { float rr = length(vFUv); edge = min(edge, abs(fract(rr * 2.2 + block * 0.3) - 0.5) * 2.6 + 0.12); }
          float wv = 0.45 + 1.1 * texture2D(uCrack, q * 0.45 + 0.11).b;   // (some cracks wider than others)
          // how hot here: the fire's heat, how near the heart, its breath, hotter and cooler patches drifting slowly
          // over the wood, each block's own flutter
          float flutter = 0.72 + 0.28 * sin(uTime * (0.5 + block * 1.2) + block * 41.0);
          float patchy = texture2D(uCrack, vFUv * 0.045 + vec2(seed * 5.1 + uTime * 0.006, seed * 2.7 - uTime * 0.004)).b;
          float h = vLev.x * vInfo.x * vHotMul * (0.62 + 0.62 * vBreath) * (0.45 + 1.15 * patchy * patchy * 1.6);
          // the char spreads out from the heart as it catches (a front along the logs), the ash comes over it as it dies
          float charred = smoothstep(0.0, 0.25, vLev.z * 1.25 - (1.0 - vInfo.x) * 0.9);
          float lit = smoothstep(0.0, 0.3, vLev.z * 1.3 - (1.0 - vInfo.x) * 1.05);
          h *= lit;
          float g, hc;
          if (bed) {
            // the bed: coals (some blocks) glowing through, grey ash and dark between them
            float coal = smoothstep(0.7, 0.85, block + (vInfo.x - 0.45) * 0.6 + wob.x * 0.6) * smoothstep(0.12, 0.45, vInfo.x), inner = smoothstep(0.05, 0.5, edge) * smoothstep(0.1, 0.4, fineE);
            g = coal * inner * smoothstep(0.03, 0.35, h) * flutter * (0.55 + 0.45 * wv);
            hc = h * (0.4 + 0.5 * inner) * (0.7 + 0.3 * block);
          } else {
            edge = min(edge, mix(1.0, 0.35 + 0.65 * fineE, smoothstep(0.25, 0.8, h)));
            // the cracks open wider where it's hotter, with a soft bleed of light round them; deep in the heart the
            // blocks glow right through
            float w = (0.05 + 0.24 * clamp(h, 0.0, 1.2)) * wv;
            float crack = 1.0 - smoothstep(w * 0.3, w, edge);
            float bleed = exp(-edge * (12.0 - 8.5 * clamp(h, 0.0, 1.0))) * smoothstep(0.25, 0.95, h);
            float through = smoothstep(0.75, 1.3, h * (0.65 + 0.7 * block));
            g = clamp(crack * smoothstep(0.02, 0.18, h) * flutter + bleed * 0.75 + through * 0.6, 0.0, 1.0);
            hc = h * (0.45 + 0.4 * crack) + through * 0.15;
          }
          fireGlow = fireRamp(hc) * g * (0.5 + 2.4 * clamp(hc, 0.0, 1.3)) * uBright;
          // the colour: wood (cold) -> char (nearly black, a shade a block) -> ash (grey) over the blocks
          float grain = texture2D(uCrack, vec2(vFUv.x * 0.04 + seed, vFUv.y * 0.9)).b;
          vec3 wood = vWood * (0.75 + 0.5 * grain);
          if (bark) wood = vWood * 0.42 * (0.7 + 0.6 * texture2D(uCrack, vec2(vFUv.x * 0.08, vFUv.y * 0.6) + seed).b) * (0.8 + 0.4 * step(0.12, edge));
          if (cap) wood = vWood * 1.18 * (0.85 + 0.3 * fract(length(vFUv) * 3.0));
          vec3 charC = vec3(0.022, 0.019, 0.017) * (0.65 + 0.7 * block) * (0.55 + 0.45 * smoothstep(0.0, 0.3, edge));
          vec3 ashC = vec3(0.42, 0.4, 0.38) * (0.75 + 0.35 * block);
          vec3 c = mix(wood, charC, charred);
          float ash = vLev.w * smoothstep(0.08, 0.3, edge) * (0.85 + 0.15 * block);
          if (bed) { c = mix(vec3(0.2, 0.19, 0.18) * (0.6 + 0.6 * block), vec3(0.035, 0.03, 0.028), smoothstep(0.25, 0.85, vInfo.x)); ash = max(ash * 0.7, (1.0 - vInfo.x) * 0.45); }
          c = mix(c, ashC, clamp(ash, 0.0, 1.0));
          diffuseColor.rgb = c * (1.0 - g * 0.85);
          // (the fire lights its own wood: the faces toward the heart warm, the ash on embers a dull orange-grey)
          fireGlow += diffuseColor.rgb * vec3(1.0, 0.45, 0.16) * vLev.x * (0.15 + 0.85 * vInfo.x) * (0.8 + 0.4 * vBreath) * 1.3 * uBright;
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance = fireGlow;`);
  };
  m.customProgramCacheKey = () => key;
  mats[key] = m;
  return m;
}

// ── THE GLOW'S MATERIAL (shared): cards facing the camera, their light added; worked out wholly on the graphics card ──
function glowMaterial() {
  if (mats.glow) return mats.glow;
  crackTexture();
  const m = new THREE.ShaderMaterial({
    name: 'fire-glow', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: `
      uniform float uTime; uniform vec2 uWind;
      attribute vec4 aLife; attribute vec4 aFire; attribute vec3 aInfo; attribute vec4 aCard;
      varying vec2 vQ; varying float vKind; varying float vSeed; varying vec4 vLev; varying float vBreath; varying float vT; varying float vHot;
      #include <fog_pars_vertex>
      ${LEVELS_GLSL}
      void main() {
        float L = fireLife(aLife); vLev = fireLev(L);
        vKind = aInfo.y; vSeed = aInfo.z; vQ = aCard.xy; vHot = aFire.x; vT = 0.0;
        float S = aFire.w;
        vBreath = fireBreath(uTime * 1.6, aFire.z * 17.0 + aInfo.z * 3.0);
        vec3 p = position;
        float sc = length(modelMatrix[0].xyz);
        vec4 mv;
        if (aInfo.y < 0.5) {                         // the glow laid on the ground: as laid, nudged toward the camera
          mv = modelViewMatrix * vec4(p, 1.0);
          mv.xyz *= 1.0 - 0.004;
        } else if (aInfo.y < 1.5) {                  // the glow between the logs: a card facing the camera
          mv = modelViewMatrix * vec4(p, 1.0);
          float s = aCard.z * sc * (0.75 + 0.35 * vBreath) * (0.4 + 0.6 * vLev.x);
          mv.xy += aCard.xy * s; mv.z -= aCard.w * sc;
        } else if (aInfo.y < 2.5) {                  // a flame: a card standing up from its foot, turned to the camera round
                                                     // the upright, licking: its height breathes, the wind leans its top
          float life = vLev.y * aFire.y;
          float lick = 0.55 + 0.6 * fvn(uTime * 2.3 + aInfo.z * 9.0) + 0.25 * fvn(uTime * 5.1 + aInfo.z * 4.0);
          float hgt = aCard.w * sc * life * lick, wid = aCard.z * sc * (0.6 + 0.4 * min(life, 1.0));
          vec3 camR = normalize(vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]));
          float y = aCard.y * 0.5 + 0.5;
          vec3 w = (modelMatrix * vec4(p, 1.0)).xyz + camR * aCard.x * wid * (1.0 - 0.35 * y) + vec3(0.0, y * hgt, 0.0);
          w.xz += uWind * y * y * hgt * 0.9;
          mv = viewMatrix * vec4(w, 1.0);
          vT = life;
        } else {                                     // a spark: now and then one rises from the heart, drifts, winks out
          float per = 1.6 + 1.8 * fh1(aInfo.z * 7.7), c = uTime / per + aInfo.z * 13.0, k = floor(c), t = fract(c);
          float on = step(fh1(k * 1.37 + aInfo.z * 91.0), 0.38 * aFire.y) * vLev.x * (1.0 - vLev.w * 0.7);
          float rise = S * (0.9 + 0.8 * fh1(k + aInfo.z)) * t;
          vec3 drift = vec3(sin(t * 6.0 + k) * 0.08 + (fh1(k * 3.1) - 0.5) * 0.5 * t, 0.0, cos(t * 5.0 + k * 1.7) * 0.08 + (fh1(k * 5.3) - 0.5) * 0.5 * t) * S;
          vec3 w = (modelMatrix * vec4(p + vec3(0.0, rise * 1.6, 0.0) + drift, 1.0)).xyz;
          w.xz += uWind * t * t * S * sc * 1.2;
          mv = viewMatrix * vec4(w, 1.0);
          mv.xy += aCard.xy * aCard.z * sc * (1.0 - t * 0.6);
          vT = on * (1.0 - t) * smoothstep(0.0, 0.08, t);
        }
        gl_Position = projectionMatrix * mv;
        vec4 mvPosition = mv;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      uniform float uTime; uniform float uBright; uniform float uPatch; uniform sampler2D uCrack;
      varying vec2 vQ; varying float vKind; varying float vSeed; varying vec4 vLev; varying float vBreath; varying float vT; varying float vHot;
      #include <fog_pars_fragment>
      void main() {
        vec3 col = vec3(0.0);
        float r2 = dot(vQ, vQ);
        if (vKind < 0.5) {                           // the ground's warm flicker
          float f = 1.0 - smoothstep(0.0, 1.0, sqrt(r2));
          col = vec3(1.0, 0.45, 0.16) * f * f * f * uPatch * vLev.x * vHot * (0.75 + 0.5 * vBreath);
        } else if (vKind < 1.5) {                    // the soft glow between the logs
          float f = exp(-r2 * 3.0) * max(0.0, 1.0 - r2);
          col = mix(vec3(1.0, 0.32, 0.05), vec3(1.0, 0.66, 0.26), f) * f * 0.3 * vLev.x * vHot * (0.7 + 0.5 * vBreath);
        } else if (vKind < 2.5) {                    // a flame: a tongue cut from rising noise, yellow at its root, red at its tips
          float y = vQ.y * 0.5 + 0.5, x = vQ.x;
          float n = texture2D(uCrack, vec2(x * 0.18 + vSeed, y * 0.3 - uTime * 0.55)).b * 0.6 + texture2D(uCrack, vec2(x * 0.37 + vSeed * 2.0, y * 0.62 - uTime * 1.15)).b * 0.4;
          float wdt = pow(1.0 - y, 0.75) * smoothstep(-0.05, 0.25, y) * 1.05;
          float d = wdt - abs(x) - (n - 0.45) * 1.25 * y - y * 0.18;
          float a = smoothstep(0.0, 0.22, d);
          float core = smoothstep(0.15, 0.55, d) * (1.0 - y);
          col = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.55, 0.1), smoothstep(0.0, 0.35, d));
          col = mix(col, vec3(1.0, 0.85, 0.5), core);
          col *= a * (1.0 - 0.55 * y) * min(vT, 1.0) * 0.6;
        } else {                                     // a spark
          float f = exp(-r2 * 5.0);
          col = vec3(1.0, 0.62, 0.2) * f * vT * 2.2;
        }
        col *= uBright;
        #ifdef USE_FOG
          #ifdef FOG_EXP2
            float fogFactor = 1.0 - exp(-fogDensity * fogDensity * vFogDepth * vFogDepth);
          #else
            float fogFactor = smoothstep(fogNear, fogFar, vFogDepth);
          #endif
          col *= 1.0 - fogFactor;
        #endif
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  for (const k of ['uTime', 'uBright', 'uWind', 'uPatch', 'uCrack']) m.uniforms[k] = FIRE_U[k];
  mats.glow = m;
  return m;
}

// ── THE LOGS LAID: [{ a, b, r }] for each lay (a the outer end, b the end toward the heart), and where the heart is ──
function layLogs(S, rnd) {
  const W = S.width, n = Math.max(1, Math.round(S.logs)), out = [], jit = (k) => (rnd() - 0.5) * k;
  const r0 = Math.max(0.025, W * 0.085);
  let heart = [0, 0, 0];
  if (S.lay === 'star') {
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 + jit(0.35)) / n * Math.PI * 2, r = r0 * (0.9 + rnd() * 0.25), inR = W * 0.05 + rnd() * W * 0.04;
      out.push({ a: [Math.cos(a) * W * 0.5, r, Math.sin(a) * W * 0.5], b: [Math.cos(a) * inR, r * (1 + rnd() * 0.6), Math.sin(a) * inR], r });
    }
    heart = [0, r0 * 1.3, 0];
  } else if (S.lay === 'cabin') {
    const layers = Math.max(1, Math.ceil(n / 2)), half = W * 0.36;
    let y = r0; let k = 0;
    for (let l = 0; l < layers; l++) {
      const along = l % 2 === 0, r = r0 * (0.95 - l * 0.06);
      for (const s of [-1, 1]) {
        if (k++ >= n) break;
        const off = s * half * (1 - l * 0.08), len = W * 0.5 * (1 - l * 0.05);
        out.push(along ? { a: [-len, y, off + jit(0.02)], b: [len, y, off + jit(0.02)], r } : { a: [off + jit(0.02), y, -len], b: [off + jit(0.02), y, len], r });
      }
      y += r * 1.8;
    }
    heart = [0, r0 * 0.9, 0];
  } else if (S.lay === 'across') {
    // two side by side across the fire (as on andirons), the rest laid slantwise over them
    const len = W * 0.5;
    for (let i = 0; i < n; i++) {
      const r = r0 * (1.05 - i * 0.08) * (0.95 + rnd() * 0.1);
      if (i < 2) { const z = (i ? -1 : 1) * W * 0.17; out.push({ a: [-len, r + W * 0.02, z + jit(0.03)], b: [len, r + W * 0.02, z + jit(0.03)], r }); }
      else { const t = 0.5 + i * 0.2, y = r0 * 2.6 + (i - 2) * r0 * 1.7; out.push({ a: [-len * 0.85, y + jit(0.02), Math.sin(t) * W * 0.2], b: [len * 0.85, y + jit(0.02), -Math.sin(t) * W * 0.2], r }); }
    }
    heart = [0, r0 * 0.6, 0];
  } else if (S.lay === 'heap') {
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * W * 0.28, yaw = rnd() * Math.PI, len = W * (0.16 + rnd() * 0.14), r = r0 * (0.55 + rnd() * 0.5);
      const cx = Math.cos(a) * d, cz = Math.sin(a) * d, y = r + (1 - d / (W * 0.3)) * r0 * 1.3 * rnd();
      const dx = Math.cos(yaw) * len / 2, dz = Math.sin(yaw) * len / 2, tilt = jit(0.4) * r;
      out.push({ a: [cx - dx, y - tilt, cz - dz], b: [cx + dx, y + tilt, cz + dz], r });
    }
    heart = [0, r0 * 0.5, 0];
  } else {   // tent: leaning in to a point over the middle
    const lean = Math.max(15, Math.min(75, S.lean || 38)) * Math.PI / 180, foot = W * 0.46;
    let top = 0;
    for (let i = 0; i < n; i++) {
      const a = (i + 0.5 + jit(0.45)) / n * Math.PI * 2, r = r0 * (0.85 + rnd() * 0.35), f = foot * (0.88 + rnd() * 0.2), tipR = W * (0.02 + rnd() * 0.05);
      const l = lean * (0.9 + rnd() * 0.2), h = Math.tan(l) * (f - tipR);
      out.push({ a: [Math.cos(a) * f, r * 0.7, Math.sin(a) * f], b: [Math.cos(a + jit(0.5)) * tipR, h + r, Math.sin(a + jit(0.5)) * tipR], r });
      top = Math.max(top, h);
    }
    heart = [0, top * 0.32 + r0, 0];
  }
  return { logs: out, heart };
}

// ── ONE FIRE ─────────────────────────────────────────────────────────────────────────────────────────────────────
const _v = new THREE.Vector3();
let fireN = 0;
export function makeFire(opts = {}) {
  const S = { ...FIRE_DEFAULTS, ...opts };
  const Q = QUAL[S.quality] || QUAL.normal, seed = S.seed || (Math.floor(Math.random() * 1e6) + 1 + ++fireN);
  const rnd = rngOf(seed * 7 + 3), W = S.width;
  const laid = S.logList ? { logs: S.logList, heart: S.heart || [0, W * 0.08, 0] } : layLogs(S, rnd);
  const heart = new THREE.Vector3(...(S.heart || laid.heart)), reach = W * 0.72 * (0.7 + 0.3 * S.hot);
  const fireSeed = rngOf(seed)() * 100;
  const wood = (S.wood || [0.47, 0.35, 0.24]).map((c) => Math.pow(c, 2.2)), bark = (S.bark || [0.33, 0.27, 0.22]).map((c) => Math.pow(c, 2.2));

  // THE SOLID MESH: the logs and the bed of embers and ash
  const P = [], N = [], UV = [], INF = [], WD = [];
  const hotAt = (p, n) => {
    const d = _v.set(p[0] - heart.x, p[1] - heart.y, p[2] - heart.z).length(), near = Math.pow(Math.max(0, 1 - d / reach), 1.15);
    _v.multiplyScalar(-1 / Math.max(d, 1e-4));   // (toward the heart)
    const face = n ? 0.55 + 0.45 * Math.max(0, n[0] * _v.x + n[1] * _v.y + n[2] * _v.z) + 0.2 * Math.max(0, -n[1]) : 1;
    return Math.min(1, near * face);
  };
  const vert = (p, n, uv, kind, s, col) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(uv[0], uv[1]); INF.push(hotAt(p, kind === 2 ? null : n), kind, s); WD.push(col[0], col[1], col[2]); };
  const sides = Math.max(3, Math.min(8, Math.round(S.sides))), rings = Q.rings;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), up = new THREE.Vector3();
  let logTris = 0;
  laid.logs.forEach((lg, li) => {
    A.fromArray(lg.a); B.fromArray(lg.b); D.subVectors(B, A); const len = D.length(); D.normalize();
    up.set(0, 1, 0); if (Math.abs(D.y) > 0.9) up.set(1, 0, 0);
    E1.crossVectors(D, up).normalize(); E2.crossVectors(E1, D).normalize();
    const r = lg.r, roll = rnd() * Math.PI * 2, s = rnd(), taper = 0.82 + rnd() * 0.1;
    // (a split log: each corner its own distance out, so the faces are uneven; one face keeps its bark)
    const cr = [], ca = [];
    for (let k = 0; k < sides; k++) { ca.push(roll + (k + (rnd() - 0.5) * 0.35) / sides * Math.PI * 2); cr.push(r * (0.86 + rnd() * 0.28)); }
    const barkFace = Math.floor(rnd() * sides);
    const corner = (k, t, out) => { const rr = cr[k % sides] * (1 + (taper - 1) * t), a = ca[k % sides]; return out.copy(A).addScaledVector(D, len * t).addScaledVector(E1, Math.cos(a) * rr).addScaledVector(E2, Math.sin(a) * rr); };
    const c0 = new THREE.Vector3(), c1 = new THREE.Vector3(), c2 = new THREE.Vector3(), c3 = new THREE.Vector3(), fn = new THREE.Vector3(), t1 = new THREE.Vector3(), t2 = new THREE.Vector3();
    let around = 0;
    for (let k = 0; k < sides; k++) {
      corner(k, 0, c0); corner(k + 1, 0, c1); corner(k, 1, c2);
      t1.subVectors(c1, c0); t2.subVectors(c2, c0); fn.crossVectors(t1, t2).normalize();
      // (outward: away from the log's axis)
      _v.copy(c0).sub(A); if (fn.dot(_v) < 0) fn.negate();
      const wf = t1.length() / r, kind = k === barkFace ? 3 : 0, col = kind === 3 ? bark : wood;
      for (let i = 0; i < rings; i++) {
        const ta = i / rings, tb = (i + 1) / rings;
        corner(k, ta, c0); corner(k + 1, ta, c1); corner(k, tb, c2); corner(k + 1, tb, c3);
        const ua = ta * len / r, ub = tb * len / r, n = fn.toArray();
        vert(c0.toArray(), n, [ua, around], kind, s, col); vert(c1.toArray(), n, [ua, around + wf], kind, s, col); vert(c3.toArray(), n, [ub, around + wf], kind, s, col);
        vert(c0.toArray(), n, [ua, around], kind, s, col); vert(c3.toArray(), n, [ub, around + wf], kind, s, col); vert(c2.toArray(), n, [ub, around], kind, s, col);
        logTris += 2;
      }
      around += wf;
    }
    // the ends: end grain (rings), the one toward the heart glowing
    for (const t of [0, 1]) {
      const m = new THREE.Vector3().copy(A).addScaledVector(D, len * t), n = D.clone().multiplyScalar(t ? 1 : -1).toArray(), rr = r * (1 + (taper - 1) * t);
      for (let k = 0; k < sides; k++) {
        corner(k, t, c0); corner(k + 1, t, c1);
        const uvOf = (c) => { _v.copy(c).sub(m); return [_v.dot(E1) / rr * 1.2, _v.dot(E2) / rr * 1.2]; };
        const tri = t ? [m, c0, c1] : [m, c1, c0];
        for (const c of tri) vert(c.toArray(), n, c === m ? [0, 0] : uvOf(c), 1, s, wood);
        logTris++;
      }
    }
    void li;
  });
  // the bed: a low round of ash and embers under the logs, a little higher in the middle
  const bedR = S.lay === 'across' ? W * 0.4 : S.lay === 'heap' ? W * 0.42 : W * 0.38, segs = Q.rings >= 4 ? 14 : 9, bedRings = Q.rings >= 4 ? 3 : 2;
  const bedAt = (a, f) => { const wob = 1 + 0.08 * Math.sin(a * 3 + fireSeed) + 0.05 * Math.sin(a * 7 + fireSeed * 2); const rr = bedR * f * wob; return [Math.cos(a) * rr, 0.012 + W * 0.035 * (1 - f * f), Math.sin(a) * rr]; };
  const bedUv = (p) => [p[0] / (W * 0.065), p[2] / (W * 0.065)];
  let bedTris = 0;
  for (let j = 0; j < bedRings; j++) for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2, f0 = j / bedRings, f1 = (j + 1) / bedRings;
    const p00 = bedAt(a0, f0), p01 = bedAt(a1, f0), p10 = bedAt(a0, f1), p11 = bedAt(a1, f1), n = [0, 1, 0];
    const v = (p, rf) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); const u = bedUv(p); UV.push(u[0], u[1]); INF.push(Math.max(0, 1 - rf * 1.05), 2, 0.5); WD.push(wood[0], wood[1], wood[2]); };
    if (j === 0) { v(p00, f0); v(p11, f1); v(p10, f1); bedTris++; }
    else { v(p00, f0); v(p11, f1); v(p10, f1); v(p00, f0); v(p01, f0); v(p11, f1); bedTris += 2; }
  }
  const nv = P.length / 3;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); sg.setAttribute('aInfo', new THREE.Float32BufferAttribute(INF, 3));
  sg.setAttribute('aWood', new THREE.Float32BufferAttribute(WD, 3));
  const sLife = new THREE.Float32BufferAttribute(new Float32Array(nv * 4), 4); sLife.setUsage(THREE.DynamicDrawUsage); sg.setAttribute('aLife', sLife);
  const sFire = new Float32Array(nv * 4); for (let i = 0; i < nv; i++) sFire.set([S.hot, S.flames, fireSeed, W], i * 4);
  sg.setAttribute('aFire', new THREE.Float32BufferAttribute(sFire, 4));
  sg.computeBoundingSphere(); sg.boundingSphere.radius *= 1.1;
  const solid = new THREE.Mesh(sg, logMaterial(S.quality)); solid.name = 'fire-logs';
  solid.receiveShadow = true; solid.castShadow = S.quality === 'gaming';

  // THE GLOW MESH: the ground's flicker, the glow between the logs, the flames, the sparks
  const GP = [], GC = [], GI = [], GIdx = []; let gv = 0;
  const card = (p, kind, s, c4list) => { for (const c of c4list) { GP.push(p[0], p[1], p[2]); GC.push(...c); GI.push(1, kind, s); } GIdx.push(gv, gv + 1, gv + 2, gv, gv + 2, gv + 3); gv += 4; };
  const quad = (x, y, z, w) => [[-1, -1, x, y], [1, -1, x, y], [1, 1, x, y], [-1, 1, x, y]].map((q) => [q[0], q[1], z, w]);
  // the ground: a grid laid on the land round the fire
  const ground = S.ground || (() => 0), PR = W * 2.3 + 0.4, pn = Q.patch;
  const patchStart = gv;
  for (let j = 0; j <= pn; j++) for (let i = 0; i <= pn; i++) {
    const qx = -1 + 2 * i / pn, qz = -1 + 2 * j / pn, x = qx * PR, z = qz * PR;
    GP.push(x, ground(x, z) + 0.03, z); GC.push(qx, qz, 0, 0); GI.push(1, 0, 0);
  }
  for (let j = 0; j < pn; j++) for (let i = 0; i < pn; i++) { const k = patchStart + j * (pn + 1) + i; GIdx.push(k, k + pn + 1, k + 1, k + 1, k + pn + 1, k + pn + 2); }
  gv += (pn + 1) * (pn + 1);
  // the glow between the logs (pulled toward the camera a little, so the logs in front don't cut it off hard)
  card(heart.toArray(), 1, 0, quad(0, 0, W * 0.5, W * 0.05));
  // the flames: a few, near the heart, low
  const nFl = S.flames > 0 ? Math.max(1, Math.round((2 + 3 * Math.min(S.flames, 2)) * Q.flames)) : 0;
  for (let i = 0; i < nFl; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * W * 0.13, h = W * (0.28 + rnd() * 0.32) * (0.7 + 0.3 * Math.min(S.flames, 2)), w = h * (0.28 + rnd() * 0.12);
    const p = [heart.x + Math.cos(a) * d, Math.max(W * 0.03, heart.y - W * 0.06), heart.z + Math.sin(a) * d];
    card(p, 2, rnd(), quad(0, 0, w, h).map((c, k) => [[-1, 1, 1, -1][k], [-1, -1, 1, 1][k], w, h]));
  }
  // the sparks
  const nSp = Math.round(6 * S.sparks * Q.sparks);
  for (let i = 0; i < nSp; i++) {
    const a = rnd() * Math.PI * 2, d = rnd() * W * 0.12;
    card([heart.x + Math.cos(a) * d, heart.y + W * 0.05, heart.z + Math.sin(a) * d], 3, rnd(), quad(0, 0, Math.max(0.006, W * 0.009), 0).map((c, k) => [[-1, 1, 1, -1][k], [-1, -1, 1, 1][k], c[2], 0]));
  }
  const ngv = gv;
  const gg = new THREE.BufferGeometry();
  gg.setAttribute('position', new THREE.Float32BufferAttribute(GP, 3)); gg.setAttribute('aCard', new THREE.Float32BufferAttribute(GC, 4));
  gg.setAttribute('aInfo', new THREE.Float32BufferAttribute(GI, 3)); gg.setIndex(GIdx);
  const gLife = new THREE.Float32BufferAttribute(new Float32Array(ngv * 4), 4); gLife.setUsage(THREE.DynamicDrawUsage); gg.setAttribute('aLife', gLife);
  const gFire = new Float32Array(ngv * 4); for (let i = 0; i < ngv; i++) gFire.set([S.hot, S.flames, fireSeed, W], i * 4);
  gg.setAttribute('aFire', new THREE.Float32BufferAttribute(gFire, 4));
  gg.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, W * 0.6, 0), PR * 1.5 + W);
  const glow = new THREE.Mesh(gg, glowMaterial()); glow.name = 'fire-glow'; glow.renderOrder = 20;

  const group = new THREE.Group(); group.name = 'fire'; group.add(solid, glow);
  solid.onBeforeRender = tickClock; glow.onBeforeRender = tickClock;

  // THE STATE: a life number running from `from` to `to` between `start` and start + `secs`
  const ramp = { from: 1, to: 1, start: 0, secs: 1 };
  const lifeNow = (t = clock()) => ramp.from + (ramp.to - ramp.from) * Math.max(0, Math.min(1, (t - ramp.start) / Math.max(ramp.secs, 1e-3)));
  function write() {
    for (const at of [sLife, gLife]) { const a = at.array; for (let i = 0; i < a.length; i += 4) { a[i] = ramp.from; a[i + 1] = ramp.to; a[i + 2] = ramp.start; a[i + 3] = ramp.secs; } at.needsUpdate = true; }
  }
  const F = { group, solid, glow, far: 160, settings: S, heart };
  F.set = (state, { catch: tc = 6, die = 40, now = clock() } = {}) => {
    const L = lifeNow(now);
    if (state === 'cold') Object.assign(ramp, { from: 0, to: 0, start: now, secs: 1 });
    else if (state === 'catching') { const from = L >= 1.5 ? 0.25 : Math.min(L, 0.99); Object.assign(ramp, { from, to: 1, start: now, secs: tc * (1 - from) }); }
    else if (state === 'burning') Object.assign(ramp, { from: 1, to: 1, start: now, secs: 1 });
    else if (state === 'dying') { const from = Math.max(1, Math.min(L, 2)); Object.assign(ramp, { from, to: 2, start: now, secs: die * (2 - from) }); }
    else if (state === 'embers') Object.assign(ramp, { from: 2, to: 2, start: now, secs: 1 });
    else if (typeof state === 'number') Object.assign(ramp, { from: state, to: state, start: now, secs: 1 });
    write();
    return F;
  };
  F.light = (o) => F.set('catching', o);
  F.douse = (o) => F.set('dying', o);
  F.levels = (out = {}) => {
    const L = lifeNow(); fireLevels(L, out);
    out.phase = L <= 0.001 ? 'cold' : L < 1 ? (ramp.to > ramp.from ? 'catching' : 'dying') : L < 1.001 && ramp.to <= 1 ? 'burning' : L < 2 ? 'dying' : 'embers';
    return out;
  };
  Object.defineProperty(F, 'phase', { get: () => F.levels().phase });
  F.update = (camera) => {
    if (!camera) return;
    group.getWorldPosition(_v); const d = _v.distanceTo(camera.position), on = d < F.far;
    if (group.visible !== on) group.visible = on;
  };
  F.info = { triangles: logTris + bedTris + GIdx.length / 3, logTriangles: logTris + bedTris, glowTriangles: GIdx.length / 3, draws: 2, logs: laid.logs.length, flames: nFl, sparks: nSp, seed };
  F.dispose = () => { group.removeFromParent(); sg.dispose(); gg.dispose(); };
  F.set(S.state || 'burning');
  return F;
}

// ── THE FIRES' WARMTH ON WHAT STANDS NEAR (no real light): a material that takes it adds a warm glow on its faces toward
// a fire, falling off with distance. Up to four fires at a time (the nearest; the page sets them: setWarmth) ──
const WARM = { pos: { value: [0, 1, 2, 3].map(() => new THREE.Vector4(0, -1e4, 0, 0)) }, k: { value: new THREE.Vector4() }, col: { value: new THREE.Color(1.0, 0.42, 0.13) } };
export function setWarmth(i, p, strength, reach = 3) { WARM.pos.value[i].set(p.x, p.y, p.z, strength > 0 ? reach : 0); WARM.k.value.setComponent(i, strength); }
export function warmTouch(mat) {
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uWarmP = WARM.pos; sh.uniforms.uWarmK = WARM.k; sh.uniforms.uWarmC = WARM.col;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWarmW; varying vec3 vWarmN;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWarmW = (modelMatrix * vec4(transformed, 1.0)).xyz; vWarmN = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uWarmP[4]; uniform vec4 uWarmK; uniform vec3 uWarmC; varying vec3 vWarmW; varying vec3 vWarmN;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        { vec3 wsum = vec3(0.0);
          for (int i = 0; i < 4; i++) { vec4 P = uWarmP[i]; if (P.w <= 0.0) continue; vec3 d = P.xyz - vWarmW; float L = length(d);
            float f = max(0.0, 1.0 - L / P.w); wsum += uWarmC * f * f * (0.25 + 0.75 * max(0.0, dot(normalize(vWarmN), d / max(L, 1e-3)))) * uWarmK[i]; }
          totalEmissiveRadiance += wsum * diffuseColor.rgb * 2.2; }`);
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => key() + '|warm';
  mat.needsUpdate = true;
  return mat;
}
