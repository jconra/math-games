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
//     quality   'potato' | 'normal' | 'gaming' (how many pieces to a log, flames and sparks; potato's shader skips the fine cracks)
//     ground    (x, z) -> the ground's height there, relative to the fire's foot, in the fire's own frame (for the
//               glow laid on it); default flat. patch: false leaves the glow on the ground out (a fire indoors)
//     bedR      metres: the bed of ash and coals' reach (default from the lay); bedH its height in the middle (a mound)
//     thick     the logs' thickness, against the usual (1)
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
import { FIRE_STATES, FIRE_SIZES, FIRE_DEFAULTS, EMBER, fireLevels, layLogs, rngOf } from './life.js';

export { FIRE_STATES, FIRE_SIZES, FIRE_DEFAULTS, EMBER, fireLevels, layLogs };

const QUAL = {
  potato: { rings: 2, flames: 0.6, sparks: 0.35, patch: 4 },
  normal: { rings: 4, flames: 1, sparks: 1, patch: 8 },
  gaming: { rings: 6, flames: 1.4, sparks: 1.6, patch: 10 },
};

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
  const cheap = quality === 'potato';   // (potato: one look-up fewer for the wobble, none for the fine cracks or the drifting patches)
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0 });
  m.name = 'fire-logs';
  m.onBeforeCompile = (sh) => {
    for (const k of ['uTime', 'uBright', 'uCrack']) sh.uniforms[k] = FIRE_U[k];
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        uniform float uTime;
        attribute vec4 aLife; attribute vec4 aFire; attribute vec3 aInfo; attribute vec3 aWood; attribute vec3 aMid;
        varying vec4 vLev; varying vec2 vFUv; varying vec3 vInfo; varying float vBreath; varying vec3 vWood; varying float vHotMul; varying float vFar;
        ${LEVELS_GLSL}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float L = fireLife(aLife); vLev = fireLev(L);
          vFUv = uv; vInfo = aInfo; vWood = aWood; vHotMul = aFire.x;
          // (each part of the fire breathes from its own place in the noise: slow waves crawl over the logs)
          vBreath = fireBreath(uTime, aFire.z * 17.0 + dot(position, vec3(1.7, 2.3, 1.1)) / max(aFire.w, 0.2) * 0.9);
          // (burnt down: the logs sink and draw in toward the middle as the ash comes)
          // (burnt down: each log shrinks to a shorter, thinner piece round its own middle, and the pieces settle low and
          // in toward the middle, on the ash)
          if (aInfo.y < 1.5 || aInfo.y > 2.5) { float w = vLev.w; vec3 m = aMid, rel = (transformed - m) * (1.0 - 0.6 * w);
            rel.y *= 1.0 - 0.6 * w;   // (lying down flatter)
            transformed = vec3(m.x * (1.0 - 0.35 * w), m.y * (1.0 - 0.75 * w), m.z * (1.0 - 0.35 * w)) + rel; } }`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        // (further off, where the cracks would be smaller than a pixel or two, their light is spread over the wood instead)
        vFar = smoothstep(2.5, 11.0, -mvPosition.z / max(aFire.w, 0.2));`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform float uTime; uniform float uBright; uniform sampler2D uCrack;
        varying vec4 vLev; varying vec2 vFUv; varying vec3 vInfo; varying float vBreath; varying vec3 vWood; varying float vHotMul; varying float vFar;
        // the glow's colour by how hot (0 .. 1.3): dull red, orange, yellow, nearly white
        float fh1(float n) { return fract(sin(n) * 43758.5453); }
        vec3 fireRamp(float h) {
          // (deeply saturated: the tone mapping pales bright colours, so the hot end is held to orange and lets
          // brightness carry it toward yellow)
          vec3 c = mix(vec3(0.35, 0.015, 0.0), vec3(1.0, 0.13, 0.0), smoothstep(0.0, 0.5, h));
          c = mix(c, vec3(1.0, 0.3, 0.0), smoothstep(0.45, 0.95, h));
          return mix(c, vec3(1.0, 0.48, 0.03), smoothstep(1.0, 1.5, h));
        }`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 fireGlow = vec3(0.0);
        { float kind = vInfo.y, seed = vInfo.z;
          bool cap = kind > 0.5 && kind < 1.5, bed = kind > 1.5 && kind < 2.5, bark = kind > 2.5;
          // (the blocks a little longer along the grain than across; their borders wobble: the picture is looked up
          // through a soft noise)
          vec2 uvA = vFUv * (bed ? vec2(0.3) : vec2(0.15, 0.8));   // (logs: the blocks long along the grain, so most cracks run along it)
          vec2 wob = vec2(texture2D(uCrack, vFUv * 0.07 + seed * 1.3).b, texture2D(uCrack, vFUv * 0.07 + seed * 2.1 + 0.37).b) - 0.5;
          vec2 wob2 = ${cheap ? 'vec2(0.0)' : 'vec2(texture2D(uCrack, vFUv * 0.31 + seed * 0.7).b, texture2D(uCrack, vFUv * 0.31 + seed * 1.9 + 0.61).b) - 0.5'};
          vec2 q = uvA + (bed ? wob * 0.24 + wob2 * 0.07 : vec2(wob.x * 0.05, wob.y * 0.09) + wob2 * 0.025) + vec2(seed * 7.13, seed * 3.71);   // (logs: a light warp, so the blocks stay long along the grain)
          vec4 T = texture2D(uCrack, q);
          float edge = T.r, block = T.g;
          if (!bed && !cap) {
            // CHAR ON A LOG: alligator blocks, not cells. Long cracks run along the grain (strips round the log, their
            // lines wandering), each strip cut across at its own uneven spacing; now and then a cross crack is missing,
            // so some blocks run long. (vFUv is in the log's radius: x along it, y round it)
            float mw = ${cheap ? '0.0' : 'texture2D(uCrack, vFUv * vec2(0.09, 0.35) + seed * 3.3).b - 0.5'};
            float sv = vFUv.y * 3.3 + wob.x * 2.6 + mw * 1.6 + wob2.x * 0.5;
            float si = floor(sv), fs = fract(sv), hi = fh1(si * 7.31 + seed * 13.7);
            float k = 1.3 + 1.1 * hi, tu = vFUv.x * k + hi * 5.0 + wob.y * 0.9 + wob2.y * 0.5 + (fs - 0.5) * (hi - 0.5) * 1.4;
            float tj = floor(tu), ft = fract(tu), hj = fh1(si * 3.71 + tj * 11.3 + seed * 5.1);
            float eS = min(fs, 1.0 - fs), eT = min(ft, 1.0 - ft) * 3.3 / k * (hj < 0.28 ? 4.0 : 1.0);
            edge = mix(min(eS, eT) * 1.1, T.r, 0.3); block = mix(fh1(si * 1.7 + tj * 2.9 + seed), block, 0.4);
          }
          // (finer cracks splitting the bigger blocks, the more so where it's hot: two sizes, so it never reads as a net)
          float fineE = ${cheap ? '1.0' : 'texture2D(uCrack, q * 1.37 + vec2(0.31, 0.17)).a'};
          if (cap) { float rr = length(vFUv); edge = min(edge, abs(fract(rr * 2.2 + block * 0.3) - 0.5) * 2.6 + 0.12); }
          float wv = 0.45 + 1.1 * texture2D(uCrack, q * 0.45 + 0.11).b;   // (some cracks wider than others)
          // how hot here: the fire's heat, how near the heart, its breath, hotter and cooler patches drifting slowly
          // over the wood, each block's own flutter
          float flutter = 0.72 + 0.28 * sin(uTime * (0.5 + block * 1.2) + block * 41.0);
          float patchy = ${cheap ? '0.5 + 0.3 * sin(vFUv.x * 0.9 + seed * 20.0)' : 'texture2D(uCrack, vFUv * 0.045 + vec2(seed * 5.1 + uTime * 0.006, seed * 2.7 - uTime * 0.004)).b'};
          float h = vLev.x * vHotMul * vInfo.x * 2.1 * (0.78 + 0.44 * vBreath) * (0.55 + 0.9 * patchy);   // (about 1 by the heart, 0.3 halfway, 0 at the cold end)
          // the char spreads out from the heart as it catches (a front along the logs), the ash comes over it as it dies
          float charred = smoothstep(0.0, 0.25, vLev.z * 1.25 - (1.0 - vInfo.x) * 0.9);
          float lit = smoothstep(0.0, 0.3, vLev.z * 1.3 - (1.0 - vInfo.x) * 1.05);
          h *= lit;
          h *= mix(1.0, 0.45 + 1.1 * vBreath, vLev.w);   // (the embers breathe deeper)
          float g, hc;
          if (bed) {
            // the bed: coals (some blocks) glowing through, grey ash and dark between them
            float coal = smoothstep(0.8, 0.95, block + (vInfo.x - 0.45) * 0.6 + wob.x * 0.6) * smoothstep(0.12, 0.45, vInfo.x), inner = smoothstep(0.05, 0.5, edge) * smoothstep(0.1, 0.4, fineE);
            g = coal * inner * smoothstep(0.03, 0.35, h) * flutter * (0.55 + 0.45 * wv);
            hc = min(h * (0.3 + 0.4 * inner) * (0.7 + 0.3 * block), 0.7);   // (coals orange and red, never white)
            // (the rim of the bed ragged, frayed into the ground as scattered ash rather than a hard edge)
            if (T.b * 0.7 + wob.y + 0.35 > smoothstep(0.0, 0.3, vInfo.x) * 1.4) discard;
          } else {
            edge = min(edge, mix(1.0, 0.4 + 0.6 * fineE, smoothstep(0.3, 0.85, h)));
            // THREE BANDS OF HEAT along a log. Near the heart the cracks widen and run together: broad soft pools of
            // light with small dark islands of char left between. Halfway out they break into shorter cracks, uneven
            // in width. Toward the cold end only a few dull red threads survive, then black. And a soft light bleeds
            // onto the char beside every crack, so it looks lit from inside rather than drawn on.
            float pool = smoothstep(0.55, 1.0, h) * (1.0 - vLev.w);   // (no pools once it's embers: dull red in the gaps)
            float w = (0.012 + 0.1 * smoothstep(0.1, 0.6, h) + 1.4 * pool * (0.6 + 0.6 * block)) * wv;
            float crack = 1.0 - smoothstep(w * 0.3, w * 1.05, edge);
            crack = max(crack, (1.0 - smoothstep(0.0, 0.035 * wv, edge)) * smoothstep(0.08, 0.3, h) * 0.85);   // (a sharp hot line down each crack's middle)
            float brk = texture2D(uCrack, q * 2.3 + vec2(0.53, 0.19)).b;            // (which bits of a crack stay lit)
            crack *= smoothstep(0.66 - h * 0.6, 0.8 - h * 0.6, brk);
            float bleed = exp(-edge * mix(5.0, 2.2, pool)) * smoothstep(0.04, 0.7, h) * (0.6 + 0.4 * wv);
            g = clamp(crack * smoothstep(0.02, 0.15, h) * flutter + bleed * smoothstep(0.2, 0.5, h) * (0.3 + 0.3 * pool), 0.0, 1.0);
            g *= 1.0 - 0.8 * pool * smoothstep(0.4, 0.65, fineE) * smoothstep(0.42, 0.62, T.b);   // (small dark islands of char left in the pools)
            hc = h * (0.5 + 0.3 * crack) + pool * 0.08;
            hc = mix(hc, min(hc, 0.3) * (0.6 + 0.6 * vBreath), vLev.w);   // (embers: dull red, breathing)
            g = mix(g, clamp(smoothstep(0.05, 0.9, h) * 0.8, 0.0, 1.0), vFar);
            hc = mix(hc, h * 0.85, vFar);
          }
          fireGlow = fireRamp(hc) * g * (0.5 + 0.6 * clamp(hc, 0.0, 1.2)) * uBright;   // (kept under the point where the tone mapping washes it to cream)
          // the colour: wood (cold) -> char (nearly black, a shade a block) -> ash (grey) over the blocks
          float grain = texture2D(uCrack, vec2(vFUv.x * 0.04 + seed, vFUv.y * 0.9)).b;
          vec3 wood = vWood * (0.75 + 0.5 * grain);
          if (bark) wood = vWood * 0.42 * (0.7 + 0.6 * texture2D(uCrack, vec2(vFUv.x * 0.08, vFUv.y * 0.6) + seed).b) * (0.8 + 0.4 * step(0.12, edge));
          if (cap) wood = vWood * 1.18 * (0.85 + 0.3 * fract(length(vFUv) * 3.0));
          vec3 charC = vec3(0.022, 0.019, 0.017) * (0.65 + 0.7 * block) * (0.55 + 0.45 * smoothstep(0.0, 0.3, edge));
          vec3 ashC = vec3(0.3, 0.3, 0.295) * (0.7 + 0.45 * block);
          vec3 c = mix(wood, charC, charred);
          float ash = vLev.w * smoothstep(0.08, 0.3, edge) * (0.85 + 0.15 * block);
          if (bed) { c = mix(vec3(0.12, 0.115, 0.11) * (0.85 + 0.2 * block), vec3(0.05, 0.045, 0.042) * (0.7 + 0.6 * block), clamp(vInfo.x * 1.1, 0.0, 1.0) * 0.8); ash = max(vLev.w * (0.45 + 0.35 * T.b), (1.0 - clamp(vInfo.x * 1.4, 0.0, 1.0)) * 0.35); }   // (no hard edge: ash out to the rim, darker toward the middle)
          c = mix(c, ashC, clamp(ash, 0.0, 1.0));
          fireGlow += ashC * vec3(1.0, 0.42, 0.25) * ash * vLev.x * (0.25 + 0.75 * vInfo.x) * (0.6 + 0.5 * vBreath) * 0.55 * uBright;   // (the ash lit warm from the coals under it)
          diffuseColor.rgb = c * (1.0 - g * 0.85);
          // (the fire lights its own wood: the faces toward the heart warm, the ash on embers a dull orange-grey)
          fireGlow += diffuseColor.rgb * vec3(1.0, 0.45, 0.16) * vLev.x * (0.15 + 0.85 * vInfo.x) * (0.8 + 0.4 * vBreath) * (1.3 - 0.9 * vLev.w) * uBright;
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
          vT = aCard.z;
          mv = modelViewMatrix * vec4(p, 1.0);
          mv.xyz *= 1.0 - 0.0025;   // (only just: so it never washes over the foot of a stone or a log beside it)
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
          f *= 0.25 + 0.75 * smoothstep(vT * 0.45, vT * 0.95, sqrt(r2));   // (the bed of ash lights itself: none of this under it, so no hard line where the bed rises)
          col = vec3(1.0, 0.45, 0.16) * f * f * f * uPatch * vLev.x * vHot * (0.75 + 0.5 * vBreath);
        } else if (vKind < 1.5) {                    // the soft glow between the logs
          float f = exp(-r2 * 3.0) * max(0.0, 1.0 - r2);
          col = mix(vec3(1.0, 0.22, 0.03), vec3(1.0, 0.45, 0.1), f) * f * 0.1 * vLev.x * vHot * (0.7 + 0.5 * vBreath);
        } else if (vKind < 2.5) {                    // a flame: a tongue cut from rising noise, yellow at its root, red at its tips
          float y = vQ.y * 0.5 + 0.5, x = vQ.x;
          float n = texture2D(uCrack, vec2(x * 0.18 + vSeed, y * 0.3 - uTime * 0.55)).b * 0.6 + texture2D(uCrack, vec2(x * 0.37 + vSeed * 2.0, y * 0.62 - uTime * 1.15)).b * 0.4;
          float wdt = pow(1.0 - y, 0.75) * smoothstep(-0.05, 0.25, y) * 1.05;
          float d = wdt - abs(x) - (n - 0.45) * 1.25 * y - y * 0.18;
          float a = smoothstep(0.0, 0.22, d);
          float core = smoothstep(0.15, 0.55, d) * (1.0 - y);
          col = mix(vec3(0.85, 0.16, 0.02), vec3(1.0, 0.55, 0.1), smoothstep(0.0, 0.35, d));
          col = mix(col, vec3(1.0, 0.6, 0.22), core * 0.6);
          col *= a * (1.0 - 0.55 * y) * min(vT, 1.0) * 0.13;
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

// ── ONE FIRE ─────────────────────────────────────────────────────────────────────────────────────────────────────
const _v = new THREE.Vector3();
let fireN = 0;
export function makeFire(opts = {}) {
  const S = { ...FIRE_DEFAULTS, ...opts };
  const Q = QUAL[S.quality] || QUAL.normal, seed = S.seed || (Math.floor(Math.random() * 1e6) + 1 + ++fireN);
  const rnd = rngOf(seed * 7 + 3), W = S.width;
  const laid = S.logList ? { logs: S.logList, heart: S.heart || [0, W * 0.08, 0] } : layLogs(S, rnd);
  const heart = new THREE.Vector3(...(S.heart || laid.heart)), reach = W * 0.56 * (0.7 + 0.3 * S.hot);   // (a tent's feet just outside it: their ends go cold)
  const fireSeed = rngOf(seed)() * 100;
  const wood = (S.wood || [0.47, 0.35, 0.24]).map((c) => Math.pow(c, 2.2)), bark = (S.bark || [0.33, 0.27, 0.22]).map((c) => Math.pow(c, 2.2));

  // THE SOLID MESH: the logs and the bed of embers and ash
  const P = [], N = [], UV = [], INF = [], WD = [], MID = [];   // (MID: the middle of the log a corner belongs to, for the burnt-down pieces)
  const mid = [0, 0, 0];
  const hotAt = (p, n) => {
    const d = _v.set(p[0] - heart.x, p[1] - heart.y, p[2] - heart.z).length(), near = Math.pow(Math.max(0, 1 - d / reach), 1.35);
    _v.multiplyScalar(-1 / Math.max(d, 1e-4));   // (toward the heart)
    const face = n ? 0.78 + 0.22 * Math.max(0, n[0] * _v.x + n[1] * _v.y + n[2] * _v.z) + 0.12 * Math.max(0, -n[1]) : 1;
    return Math.min(1, near * face);
  };
  // (one triangle, wound so its front faces the way its normal says: three culls the back faces)
  const tri = (va, vb, vc, n) => { const [p0, p1, p2] = [va[0], vb[0], vc[0]]; const cx = (p1[1] - p0[1]) * (p2[2] - p0[2]) - (p1[2] - p0[2]) * (p2[1] - p0[1]), cy = (p1[2] - p0[2]) * (p2[0] - p0[0]) - (p1[0] - p0[0]) * (p2[2] - p0[2]), cz = (p1[0] - p0[0]) * (p2[1] - p0[1]) - (p1[1] - p0[1]) * (p2[0] - p0[0]);
    for (const v of (cx * n[0] + cy * n[1] + cz * n[2] < 0 ? [va, vc, vb] : [va, vb, vc])) vert(...v); };
  const vert = (p, n, uv, kind, s, col) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); UV.push(uv[0], uv[1]); INF.push(hotAt(p, kind === 2 ? null : n), kind, s); WD.push(col[0], col[1], col[2]); MID.push(mid[0], mid[1], mid[2]); };
  const sides = Math.max(3, Math.min(8, Math.round(S.sides))), rings = Q.rings;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), E1 = new THREE.Vector3(), E2 = new THREE.Vector3(), up = new THREE.Vector3();
  let logTris = 0;
  laid.logs.forEach((lg, li) => {
    A.fromArray(lg.a); B.fromArray(lg.b); D.subVectors(B, A); const len = D.length(); D.normalize();
    mid[0] = (A.x + B.x) / 2; mid[1] = (A.y + B.y) / 2; mid[2] = (A.z + B.z) / 2;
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
        // (each corner's normal straight out from the log's axis, half way to its face's: rounded, with a hint of the split faces)
        const rn = (c) => { _v.copy(c).sub(A); _v.addScaledVector(D, -_v.dot(D)).normalize(); return [(_v.x + fn.x) / 2, (_v.y + fn.y) / 2, (_v.z + fn.z) / 2].map((q, _i, arr) => q / Math.hypot(...arr)); };
        const V0 = [c0.toArray(), rn(c0), [ua, around], kind, s, col], V1 = [c1.toArray(), rn(c1), [ua, around + wf], kind, s, col], V2 = [c2.toArray(), rn(c2), [ub, around], kind, s, col], V3 = [c3.toArray(), rn(c3), [ub, around + wf], kind, s, col];
        tri(V0, V1, V3, n); tri(V0, V3, V2, n);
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
        tri(...[m, c0, c1].map((c) => [c.toArray(), n, c === m ? [0, 0] : uvOf(c), 1, s, wood]), n);
        logTris++;
      }
    }
    void li;
  });
  // the bed: a low round of ash and embers under the logs, a little higher in the middle
  const bedR = S.bedR || (S.lay === 'across' ? W * 0.4 : S.lay === 'heap' ? W * 0.42 : W * 0.38), segs = Q.rings >= 4 ? 14 : 9, bedRings = Q.rings >= 4 ? 3 : 2;
  const bedH = S.bedH || W * 0.035;
  const bedAt = (a, f) => { const wob = 1 + 0.08 * Math.sin(a * 3 + fireSeed) + 0.05 * Math.sin(a * 7 + fireSeed * 2); const rr = bedR * f * wob; return [Math.cos(a) * rr, 0.012 + bedH * (1 - Math.pow(f, S.bedH ? 3 : 2)), Math.sin(a) * rr]; };
  const bedUv = (p) => [p[0] / (W * 0.065), p[2] / (W * 0.065)];
  let bedTris = 0;
  for (let j = 0; j < bedRings; j++) for (let i = 0; i < segs; i++) {
    const a0 = i / segs * Math.PI * 2, a1 = (i + 1) / segs * Math.PI * 2, f0 = j / bedRings, f1 = (j + 1) / bedRings;
    const p00 = bedAt(a0, f0), p01 = bedAt(a1, f0), p10 = bedAt(a0, f1), p11 = bedAt(a1, f1), n = [0, 1, 0];
    const v = (p, rf) => { P.push(p[0], p[1], p[2]); N.push(n[0], n[1], n[2]); const u = bedUv(p); UV.push(u[0], u[1]); INF.push(Math.max(0, 1 - rf * 1.05), 2, 0.5); WD.push(wood[0], wood[1], wood[2]); MID.push(0, 0, 0); };
    if (j === 0) { v(p00, f0); v(p11, f1); v(p10, f1); bedTris++; }
    else { v(p00, f0); v(p11, f1); v(p10, f1); v(p00, f0); v(p01, f0); v(p11, f1); bedTris += 2; }
  }
  const nv = P.length / 3;
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  sg.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2)); sg.setAttribute('aInfo', new THREE.Float32BufferAttribute(INF, 3));
  sg.setAttribute('aWood', new THREE.Float32BufferAttribute(WD, 3)); sg.setAttribute('aMid', new THREE.Float32BufferAttribute(MID, 3));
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
  const ground = S.ground || (() => 0), PR = W * 2.3 + 0.4, pn = S.patch === false ? 0 : Q.patch;
  const patchStart = gv;
  if (pn) for (let j = 0; j <= pn; j++) for (let i = 0; i <= pn; i++) {
    const qx = -1 + 2 * i / pn, qz = -1 + 2 * j / pn, x = qx * PR, z = qz * PR;
    GP.push(x, ground(x, z) + 0.012, z); GC.push(qx, qz, bedR / PR, 0); GI.push(1, 0, 0);   // (z: the bed's share of it, left out)
  }
  for (let j = 0; j < pn; j++) for (let i = 0; i < pn; i++) { const k = patchStart + j * (pn + 1) + i; GIdx.push(k, k + pn + 1, k + 1, k + 1, k + pn + 1, k + pn + 2); }
  if (pn) gv += (pn + 1) * (pn + 1);
  // the glow between the logs (pulled toward the camera a little, so the logs in front don't cut it off hard)
  card(heart.toArray(), 1, 0, quad(0, 0, W * 0.5, W * 0.05));
  // the flames: a few, near the heart, low
  const nFl = S.flames > 0 ? Math.max(1, Math.round((1 + 2 * Math.min(S.flames, 2)) * Q.flames)) : 0;   // (three at the usual setting: small, low, behind the logs)
  for (let i = 0; i < nFl; i++) {
    const a = rnd() * Math.PI * 2, d = Math.sqrt(rnd()) * W * 0.13, h = W * (0.16 + rnd() * 0.2) * (0.7 + 0.3 * Math.min(S.flames, 2)), w = h * (0.3 + rnd() * 0.12);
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
            float f = max(0.0, 1.0 - L / P.w); wsum += uWarmC * f * f * (0.04 + 0.96 * max(0.0, dot(normalize(vWarmN), d / max(L, 1e-3)))) * uWarmK[i]; }
          totalEmissiveRadiance += wsum * diffuseColor.rgb * 2.2; }`);
  };
  const key = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.customProgramCacheKey = () => key() + '|warm';
  mat.needsUpdate = true;
  return mat;
}
