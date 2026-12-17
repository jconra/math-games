// FANTASY (FLORA FANTASY 1): three things a plant can do that no real plant's recipe needed, each asked for in a
// recipe's `fx` (lib/grow.js FX, where each corner is marked) and drawn by a copy of the library's shader with these
// lines added. A plant that asks for none of them is drawn by the library's own shader, letter for letter as before, so
// it costs exactly what it did.
//
//   1. GLOW ON ANY PART: fronds (along their veins, more at their tips), fruit and pods lit from inside, bark, solid
//      shapes; strong at night, a little by day (flora.setGlow, as before); a glow may swell and fade slowly, every copy
//      and every part on its own beat. A game: nothing more than setGlow.
//   2. NOTICING A VISITOR: the game hands the library a few points each frame (flora.setVisitors([[x, y, z], ...]): the
//      player, an animal; up to four). A recipe says how it answers one that comes near: shy (it winds down into its
//      base at once and comes back slowly after the visitor has gone), look (its heads turn to the nearest and follow
//      it), reach (its tips lean and curl toward it). Worked out in the shader from those few numbers, so a field of
//      them costs what a field of still ones does, and each copy has its own delay (its own distance, its own speed of
//      coming back, its own lag in following).
//   3. FLOATING: a part, or a whole small plant, hovers over its base: bobbing, drifting a little in the one wind, on a
//      thread to its parent or free; its shadow on the ground follows it (a soft round card under it, laid where the
//      sun throws it).
// A flower whose petals close at night (fx.close) takes flora.setNight(0 day .. 1 night).
// FLORA FANTASY 2 adds three more, each only in the material of a recipe that asks (by its own #define, so the shader
// of every other plant, fantasy or not, is the one it was):
//   4. GLASS (fx.glass, FX_TWO): flat facets that each flash as the sun or the viewer moves, what is behind showing
//      through a little, tinted, more where the part is thin, a hard glint now and then; by night the moon's faint glint
//   5. A THIN SKIN (fx.skin, FX_TWO): the sun shows through it from behind (an umbrella's skin seen from below)
//   6. TUCK (fx.visit how 'tuck', FX_TUCK): small parts draw in toward their own foot when a visitor comes near (a
//      polyp into its branch), each at its own distance and coming out again at its own pace
// Hollow vessels and caps with an underside are shapes (lib/grow.js 'vessels', a dome's `underside`): they need nothing
// here but the glass of a vessel's liquid.
import { FX } from './grow.js?v=49';

export const VIS_MAX = 4, VIS_TRAIL = 6, VIS_STRIDE = 3 + VIS_TRAIL;          // (each visitor: now, a quick and a slow follower, and the path it walked)
export const VIS_STEP = 1.5;          // (seconds between the points kept of a visitor's path: six cover the nine seconds a shy plant takes to come back)
export const VIS_LAG = [0.25, 1.0];          // (the quick and the slow follower's delay, seconds: each copy follows somewhere between)

// what each `fx` setting is when a recipe does not say (a recipe's own fx.pulse, fx.visit, fx.float, fx.writhe, fx.close)
export const FX_DEFAULTS = {
  pulse: { beat: 6, depth: 0.5 },          // seconds from one swell to the next; how far it fades between (0 steady)
  visit: { near: 2.5, strength: 0.6, recover: 6, hold: 1, squash: 0.86, twist: 7, pull: 0.45, look: 1.4 },          // near: metres; strength: a reach's lean; recover: seconds to come back after the visitor has gone; hold: before it starts; squash, twist (radians at the top), pull: how a shy plant winds down; look: the farthest a head turns (radians)
  float: { bob: 0.05, drift: 0.04, wind: 0.5, beat: 4, shadow: 0.45, shadowSize: 1.6 },
  away: { every: 30, chance: 0.1, wind: 1.25, go: 9, grow: 8, far: 5, rise: 2.6 },          // (FLORA ANSWERS, fx.float.away: now and then a free part lets go: every: seconds in each of its turns; chance: that it goes in one, in still air; wind: how much likelier per unit of wind; go: seconds it takes to drift out of sight; grow: seconds a new one takes to swell; far, rise: metres it drifts down the wind and up)          // bob, drift: metres; wind: how far it drifts in the wind's lean; beat: seconds a bob
  writhe: { amount: 0, beat: 8 },          // how far the stems sway of their own in still air (times their own sway in a breeze), seconds a sway
  close: { angle: 1.25, hinge: 0.03 },          // how far the petals fold up at night (radians), where they hinge (metres from the head's middle)
  glassLook: { sharp: 90, flash: 5, twinkle: 3, clear: 1, skin: 1, ripple: 1 },          // (FLORA FANTASY 2) sharp: how tight a facet's flash is; flash: how bright; twinkle: the glint now and then; clear: how much shows through; skin: the sun through a thin skin; ripple: a liquid's
};
const KIND = { shy: 1, look: 2, reach: 3, tuck: 4 };
// the five numbers a recipe's fx gives its material (the uniforms below), from the recipe
export function fxNumbers(recipe) {
  const fx = recipe.fx || {}, P = { ...FX_DEFAULTS.pulse, ...fx.pulse }, V = { ...FX_DEFAULTS.visit, ...fx.visit }, F = { ...FX_DEFAULTS.float, ...fx.float }, W = { ...FX_DEFAULTS.writhe, ...fx.writhe }, C = { ...FX_DEFAULTS.close, ...fx.close };
  const TAU = Math.PI * 2;
  return {
    A: [TAU / P.beat, P.depth, W.amount, TAU / W.beat],
    B: [V.near, fx.visit ? KIND[fx.visit.how] || 0 : 0, V.strength, V.recover],
    C: [F.bob, F.drift, F.wind, TAU / F.beat],
    D: [V.squash, V.twist, V.pull, recipe.height || 1],
    E: [fx.close ? C.angle : 0, C.hinge, V.look, V.hold],
    H: [...(fx.glowLines || [0, 0]), fx.day ?? 1, 0],          // (day: the share of its night glow it keeps by day, with flora.setNight; 1: the library's own rule, setGlow alone)          // (glowLines: [from, to]: only the palest of its picture glows, its veins and ribs; else the library's own rule)
    K: (() => { const L = { ...FX_DEFAULTS.glassLook, ...fx.glassLook }; return [L.sharp, L.flash, L.twinkle, L.clear]; })(),
    L: (() => { const L = { ...FX_DEFAULTS.glassLook, ...fx.glassLook }; return [L.skin, L.ripple, 0, 0]; })(),
    M: (() => { const A = fx.float && fx.float.away ? { ...FX_DEFAULTS.away, ...fx.float.away } : null; return A ? [A.every, A.chance, A.wind, 1] : [30, 0, 0, 0]; })(),
    M2: (() => { const A = { ...FX_DEFAULTS.away, ...((fx.float && fx.float.away) || {}) }; return [A.go, A.grow, A.far, A.rise]; })(),
    G: fx.glowColour ? [...[1, 3, 5].map((i) => Math.pow(parseInt(fx.glowColour.slice(i, i + 2), 16) / 255, 2.2)), fx.glowMix ?? 0.85] : [0, 0, 0, 0],          // (glowColour: the colour it glows, whatever its own colours by day; glowMix how far)
  };
}

const VERT_HEAD = /* glsl */`
#define FLORA_VIS ${VIS_MAX}
uniform vec4 uVis[${VIS_MAX * VIS_STRIDE}]; uniform float uVisN; uniform float uNight; uniform vec3 uSunDir;
uniform vec4 uFxA; uniform vec4 uFxB; uniform vec4 uFxH; uniform vec4 uFxC; uniform vec4 uFxD; uniform vec4 uFxE; uniform vec4 uFxM; uniform vec4 uFxM2;
varying vec4 vFx;
#ifdef FX_TWO
  varying vec4 vFx2;
#endif
float fxBit(float c, float b) { return mod(floor(c / b), 2.0); }
float fxHash(vec2 p, float k) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + k * 37.719) * 43758.5453); }
// LETTING GO (FLORA ANSWERS): a free part's own turns (uFxM.x seconds each, its own offset); in a turn it may go (uFxM.y,
// more in the wind by uFxM.z); if it goes: x 1 while it drifts off, y how far through that (0..1), z the new one's growth
// (0..1, 1 once grown)
vec4 fxAway(float t, float ph, float h1, float h2, float wind) {
  float tt = t / uFxM.x + fract(ph * 3.7 + h1 * 1.3), id = floor(tt), st = (tt - id) * uFxM.x, t0 = 1.0 + 3.0 * fxHash(vec2(id, ph * 31.0), 9.0 + h2);
  float go = step(fxHash(vec2(id, ph * 31.0), 5.0 + h2 * 7.0), uFxM.y * (1.0 + uFxM.z * wind)), u = (st - t0) / uFxM2.x;
  if (go < 0.5 || u < 0.0) return vec4(0.0, 0.0, 1.0, 0.0);
  if (u <= 1.0) return vec4(1.0, u, 0.0, 0.0);
  return vec4(0.0, 1.0, clamp((st - t0 - uFxM2.x) / uFxM2.y, 0.0, 1.0), 0.0);
}
vec3 fxRot(vec3 v, vec3 k, float a) { float c = cos(a), s = sin(a); return v * c + cross(k, v) * s + k * dot(k, v) * (1.0 - c); }
// the nearest visitor as this copy sees it: somewhere between the quick and the slow follower (its own delay)
vec4 fxTarget(vec3 base, float lag) {
  vec4 best = vec4(0.0, 0.0, 0.0, 1e9);
  for (int v = 0; v < FLORA_VIS; v++) { if (float(v) >= uVisN) break;
    vec3 p = mix(uVis[v * ${VIS_STRIDE} + 1].xyz, uVis[v * ${VIS_STRIDE} + 2].xyz, lag); float d = length(p.xz - base.xz);
    if (d < best.w) best = vec4(p, d); }
  return best;
}
// how shut a shy copy is: 1 while a visitor is near; after it has gone, held a moment, then easing back to 0 over
// \`rec\` seconds (from the path each visitor walked: its points, each with the moment it was there)
float fxShut(vec3 base, float near, float rec, float hold) {
  float c = 0.0;
  for (int v = 0; v < FLORA_VIS; v++) { if (float(v) >= uVisN) break;
    vec4 a4 = uVis[v * ${VIS_STRIDE}]; vec3 a = a4.xyz; float ta = a4.w < 0.0 ? uTime : a4.w;          // (w: -1 a visitor here now; else the moment it went)
    if (a4.w < 0.0) c = max(c, 1.0 - smoothstep(near * 0.7, near, length(a.xz - base.xz)));
    for (int k = 0; k < ${VIS_TRAIL}; k++) { vec4 b = uVis[v * ${VIS_STRIDE} + 3 + k]; if (b.w < -0.5) break;
      vec2 ab = b.xz - a.xz; float s = clamp(dot(base.xz - a.xz, ab) / max(dot(ab, ab), 1e-6), 0.0, 1.0);
      float d = length(a.xz + ab * s - base.xz), age = uTime - mix(ta, b.w, s);
      c = max(c, (1.0 - smoothstep(near * 0.7, near, d)) * (1.0 - smoothstep(hold, hold + rec, age)));
      a = b.xyz; ta = b.w; }
  }
  return c;
}`;

// before the corner is placed: what it is, and a closing flower's petals folded up in the plant's own frame
const VERT_START = /* glsl */`
#ifdef FX_TWO
  float fxC2 = floor(aWind.y / 2.0 + 0.001); vec4 fxW = vec4(aWind.x, aWind.y - 2.0 * fxC2, aWind.zw);          // (FLORA FANTASY 2: the second code rides beside a leaf's flutter)
  vFx2 = vec4(fxBit(fxC2, 1.0), fxBit(fxC2, 2.0), fxBit(fxC2, 4.0), 0.0);
#else
  vec4 fxW = aWind;
#endif
  float fxC = floor(aWind.x / 256.0 + 0.001), fxPv = aWind.x - fxC * 256.0, fxPh = mod(floor(fxC / 2.0), 32.0) / 32.0;
  vec3 fxB0 = m[3].xyz; float fxH1 = fxHash(fxB0.xz, 1.0), fxH2 = fxHash(fxB0.xz, 2.0), fxH3 = fxHash(fxB0.xz, 3.0);
  vec3 fxPos = position, fxNrm = normal, fxK = vec3(0.0, 1.0, 0.0); float fxA = 0.0; vFx = vec4(0.0, fxBit(fxC, ${FX.under}.0), 0.0, 0.0);
  if (uNight > 0.0 && uFxE.x > 0.0 && fxBit(fxC, ${FX.close}.0) > 0.5) {          // CLOSING AT NIGHT: each petal folds up about its foot, over the middle
    vec3 ax = normalize(aFace), r = fxPos - aCard, rd = r - ax * dot(r, ax); float rl = length(rd);
    if (rl > 1e-5) { vec3 rh = rd / rl, k = normalize(cross(ax, rh)), hinge = aCard + rh * min(rl, uFxE.y); float a = -uNight * uFxE.x * (0.85 + 0.3 * fxH2);
      fxPos = hinge + fxRot(fxPos - hinge, k, a); fxNrm = fxRot(fxNrm, k, a); }
  }
  vec4 wp = m * vec4(fxPos, 1.0);`;

// in place of the wind's one line: the wind, then what the part does
const VERT_MOVE = /* glsl */`
  vec3 fxMove = uWind.z > 0.0 ? floraSway(wp.xyz, base, mat3(m), sc, aBendA, aBendB, fxW, aCard, aFace, normal, uTime) : vec3(0.0);
  float fxVisit = fxBit(fxC, ${FX.visit}.0);
  if (uVisN > 0.0 && uFxB.y > 1.5 && uFxB.y < 2.5 && fxBit(fxC, ${FX.look}.0) > 0.5) {          // LOOK: the head turns about its foot to the nearest visitor
    vec4 tg = fxTarget(base, fxH3); float w = 1.0 - smoothstep(uFxB.x * 0.75, uFxB.x, tg.w);
    if (w > 0.0) { vec3 cw = (m * vec4(aCard, 1.0)).xyz, f = normalize(mat3(m) * aFace), d = normalize(tg.xyz - cw), k = cross(f, d); float sn = length(k);
      if (sn > 1e-4) { k /= sn; float a = min(atan(sn, dot(f, d)), uFxE.z) * w; wp.xyz = cw + fxRot(wp.xyz - cw, k, a); fxK = k; fxA = a; } }
  }
  if (uVisN > 0.0 && fxVisit > 0.5 && uFxB.y > 0.5 && uFxB.y < 1.5) {          // SHY: it winds down into its base, coming back slowly
    float sh = fxShut(base, uFxB.x * (0.85 + 0.3 * fxH1) * (0.92 + 0.16 * fxPh), uFxB.w * (0.7 + 0.6 * fxH2), uFxE.w);
    if (sh > 0.0) { sh = sh * sh * (3.0 - 2.0 * sh); vec3 q = wp.xyz - base; float f = clamp(q.y / max(uFxD.w * sc, 1e-3), 0.0, 1.5), a = sh * uFxD.y * f, cs = cos(a), s2 = sin(a);
      q.xz = vec2(q.x * cs - q.z * s2, q.x * s2 + q.z * cs); q.xz *= 1.0 - sh * uFxD.z * min(f, 1.0); q.y *= 1.0 - sh * uFxD.x;
      wp.xyz = base + q; fxK = vec3(0.0, 1.0, 0.0); fxA = -a; fxMove *= 1.0 - 0.85 * sh; }
  }
#ifdef FX_TUCK
  if (uVisN > 0.0 && fxVisit > 0.5) {          // TUCK (FLORA FANTASY 2): the part draws in toward its own foot (a polyp into its branch), each at its own distance, coming out again at its own pace
    float sh = fxShut(base, uFxB.x * (0.8 + 0.4 * fxH1) * (0.85 + 0.3 * fxPh), uFxB.w * (0.6 + 0.8 * fract(fxPh * 5.3 + fxH2)), uFxE.w * (0.5 + fract(fxPh * 3.7)));
    if (sh > 0.0) { sh = sh * sh * (3.0 - 2.0 * sh); vec3 cw = (m * vec4(aCard, 1.0)).xyz; wp.xyz = cw + (wp.xyz - cw) * (1.0 - uFxD.x * sh); }
  }
#endif
  if (uVisN > 0.0 && fxVisit > 0.5 && uFxB.y > 2.5 && uFxB.y < 3.5) {          // REACH: the tips lean and curl toward it, along the plant's own chain of stems
    vec4 tg = fxTarget(base, fxH3); float w = 1.0 - smoothstep(uFxB.x * 0.55, uFxB.x, tg.w);
    if (w > 0.0) { vec3 d = tg.xyz - base; d.y = (tg.y - wp.y) * 0.6; d = normalize(d + vec3(0.0, 1e-4, 0.0));
      vec3 mv = d * uFxB.z * w * (0.8 + 0.4 * fxH1) * aBendA.w * sc; float up = max(wp.y - base.y, 0.05 * sc); mv.y -= min(dot(mv.xz, mv.xz) / (2.0 * up), 0.5 * up); fxMove += mv; }
  }
  if (uFxA.z > 0.0) {          // WRITHING: every stem sways slowly of its own, in still air too, each on its own beat
    float ph = uTime * uFxA.w * (0.8 + 0.4 * fxH1) + fxH2 * 6.2832; mat3 tw = mat3(m);
    fxMove += (tw * aBendA.xyz * sin(ph) + tw * aBendB.xyz * cos(ph)) * uFxA.z + (tw * aBendA.xyz * sin(ph * 1.73 + 1.1) + tw * aBendB.xyz * cos(ph * 1.73 + 1.1)) * uFxA.z * 0.4;
  }
  float fxHw = mod(floor(fxC / ${FX.hover}.0), 16.0) / 15.0;
  if (fxHw > 0.0) {          // FLOATING: it bobs and drifts over its base, further in the wind; a thread follows it more toward its tip
    float fr = fxBit(fxC, ${FX.free}.0), ph = (fxPh + fxH1) * 6.2832, r = uFxC.w * (0.85 + 0.3 * fract(fxPh * 7.0 + fxH2));
    vec3 wf = floraWind(base.xz), off = vec3(sin(uTime * r * 0.37 + ph * 1.3), 0.0, cos(uTime * r * 0.29 + ph * 0.7)) * uFxC.y * (1.0 + 1.5 * fr);
    off.y = sin(uTime * r + ph) * uFxC.x * (1.0 + 0.5 * fr); off.xz += wf.xy * uFxC.z * (1.0 + fr); off *= sc;
    float fxKs = 1.0;          // (how big the part is now: 1 as grown)
    if (fr > 0.5 && uFxM.w > 0.0) {          // LETTING GO (FLORA ANSWERS): now and then a free part drifts off down the wind, rising and fading out of sight, and a new one swells in its place; each part on its own turns, likelier in a strong wind (awayAt in JS)
      vec4 aw = fxAway(uTime, fxPh, fxH1, fxH2, uWind.z);
      if (aw.x > 0.5) { float u = aw.y, ue = u * u * (3.0 - 2.0 * u) * 0.35 + u * u * 0.65, sw = smoothstep(0.0, 0.5, uWind.z);
        vec2 rd = vec2(cos(fxH2 * 6.2832 + fxPh * 19.0), sin(fxH2 * 6.2832 + fxPh * 19.0)), wd = normalize(mix(rd, uWind.xy + 1e-4, sw));
        off += vec3(wd.x * uFxM2.z * (0.45 + 0.55 * min(uWind.z, 2.0)) * ue + sin(u * 9.0 + fxH1 * 6.0) * 0.12 * u, uFxM2.w * ue + 0.08 * sin(u * 7.0 + fxH2 * 5.0) * u, wd.y * uFxM2.z * (0.45 + 0.55 * min(uWind.z, 2.0)) * ue + cos(u * 8.0 + fxH2 * 6.0) * 0.12 * u) * sc;
        fxKs = 1.0 - smoothstep(0.55, 1.0, u); vFx.z = smoothstep(0.45, 0.95, u); }
      else if (aw.z < 1.0) fxKs = max(0.04, aw.z * aw.z * (3.0 - 2.0 * aw.z));
      if (fxKs < 1.0 && fxBit(fxC, ${FX.disc}.0) < 0.5) { vec3 cw0 = (m * vec4(aCard, 1.0)).xyz; wp.xyz = cw0 + (wp.xyz - cw0) * fxKs; }
    }
    if (fxBit(fxC, ${FX.disc}.0) > 0.5) {          // its shadow: laid under the part as it is now, a little toward where the sun throws it (straight down it reads as the part's own)
      vec3 g = (m * vec4(aCard, 1.0)).xyz + off * fxHw, L = normalize(mix(uSunDir, vec3(0.0, 1.0, 0.0), 0.65)); float ly = max(L.y, 0.5), hh = max(g.y - base.y, 0.0);
      vec3 mid = (m * vec4(aCard.x, fxPos.y, aCard.z, 1.0)).xyz;
      wp.xyz = vec3(g.x - L.x / ly * hh, mid.y, g.z - L.z / ly * hh) + (wp.xyz - mid) * fxKs; fxMove = vec3(0.0);
      vFx.x = mod(fxPv, 32.0) / 31.0 / (1.0 + hh / max(0.35 * uFxD.w * sc, 0.05)) * max(fxKs, 0.001); vFx.zw = sign(fxPos.xz - aCard.xz);          // (its corners: -1 or 1 across, so the middle of the card is 0)
    } else wp.xyz += off * fxHw;
  }
  wp.xyz += fxMove;`;

// after its glow is read: a glow that swells and fades, each copy and part on its own beat; a shadow card has none
const VERT_GLOW = /* glsl */`
  if (fxBit(fxC, ${FX.pulse}.0) > 0.5) vH.y *= 1.0 - uFxA.y * (0.5 + 0.5 * sin(uTime * uFxA.x * (0.85 + 0.3 * fxH2) + (fxPh + fxH1) * 6.2832));
  vH.y *= mix(uFxH.z, 1.0, uNight);
  if (vFx.x > 0.0) vH.y = 0.0;`;

// FLORA FANTASY 2: a thin skin lit through from behind; glass (and a vessel's liquid, glass with a slow ripple)
const FRAG_TWO = /* glsl */`#ifdef FX_TWO
  if (vFx2.y > 0.5) col += alb * uSunCol * (pow(toSun, 2.0) * 0.8 + clamp(-ndl, 0.0, 1.0) * 0.45) * uFxL.x * ao;          // a THIN SKIN: the sun shows through it from behind
  if (vFx2.x > 0.5) {          // GLASS: each flat facet flashes as the sun or the viewer moves; what is behind shows through, tinted, more where it is thin
    vec3 G = fn; float th = vData.z;
    if (vFx2.z > 0.5) G = normalize(G + vec3(sin(vW.x * 7.0 + uTime * 1.3) + sin(vW.z * 5.3 - uTime * 0.9), 0.0, sin(vW.z * 6.1 + uTime * 1.1) + sin(vW.x * 4.7 - uTime * 0.7)) * 0.03 * uFxL.y);          // (a liquid's slow ripple)
    float cv = clamp(dot(G, V), 0.0, 1.0), fr = 0.04 + 0.96 * pow(1.0 - cv, 4.0);
    float h = fract(sin(dot(floor(G * 17.0 + 0.5), vec3(12.9898, 78.233, 37.719))) * 43758.5453);          // (the facet's own number, from the way it faces)
    vec3 body = mix(vA, vB, th);
    vec3 Rf = reflect(-V, G), Tr = refract(-V, G, 0.67);
    vec3 envR = mix(uGroundCol, uSkyCol * 1.8, smoothstep(-0.25, 0.45, Rf.y)), envT = mix(uGroundCol, uSkyCol * 1.8, smoothstep(-0.25, 0.45, Tr.y));
    float nh = max(dot(G, normalize(uSunDir + V)), 0.0), spec = pow(nh, uFxK.x) * uFxK.y * smoothstep(0.55, 0.8, h) * (vFx2.z > 0.5 ? 0.25 : 1.0);          // (a liquid: a soft shine, never a white sheet)          // (only some facets can flash at all: a few bright faces, never the whole bush)
    float tw = pow(max(sin(uTime * (0.5 + 1.2 * h) + h * 61.0), 0.0), 48.0) * smoothstep(0.6, 0.95, nh) * uFxK.z;          // (a hard glint now and then)
    float back = pow(clamp(dot(-V, uSunDir), 0.0, 1.0), 3.0);
    vec3 tint = pow(body, vec3(mix(1.6, 0.6, th)));          // (light through it takes its colour: deep where it is thick, pale where it is thin)
    vec3 inner = min(tint * (envT * (0.15 + 0.45 * th) + uSunCol * (0.1 + 1.1 * back) * (0.3 + 0.6 * th)) * (0.55 + 0.9 * h) * uFxK.w, vec3(0.85));          // (and each facet a little brighter or darker within: the light bounced inside)
    col = body * (uSunCol * clamp(dot(G, uSunDir), 0.0, 1.0) * 0.4 + sky * 0.3) * ao * (0.7 + 0.6 * h) + inner + envR * fr * 0.45 + uSunCol * (spec + tw) * mix(vec3(1.0), vC, 0.35) * (0.25 + 0.75 * smoothstep(0.35, 0.9, th));          // (brightest at the thin edges: a glint runs along an edge, a face never goes flat white)
    alb = body;
  }
#endif
`;
const once = (s, a, b, what) => { const n = s.split(a).length - 1; if (n !== 1) throw new Error('Flora fantasy: the library\'s shader changed (' + what + ' found ' + n + ' times): update lib/fantasy.js'); return s.replace(a, b); };
// the library's two shaders with the fantasy lines in (made once; a loud error if the library's shader has moved under them)
export function fxShaders(VERT, FRAG) {
  let v = VERT;
  v = once(v, 'void main() {', VERT_HEAD + '\nvoid main() {', 'main');
  v = once(v, '  vec4 wp = m * vec4(position, 1.0);', VERT_START, 'the corner\'s place');
  v = once(v, '  if (uWind.z > 0.0) wp.xyz += floraSway(wp.xyz, base, mat3(m), sc, aBendA, aBendB, aWind, aCard, aFace, normal, uTime);', VERT_MOVE, 'the wind');
  v = once(v, 'vN = normalize(mat3(m) * normal);', 'vN = normalize(fxRot(mat3(m) * fxNrm, fxK, fxA));', 'the normal');
  v = once(v, 'float pv = floor(aWind.x * 255.0 + 0.5), part = floor(pv / 32.0); vH.y = (pv - part * 32.0) / 31.0;', 'float pv = fxPv, part = floor(pv / 32.0); vH.y = (pv - part * 32.0) / 31.0;' + VERT_GLOW, 'the glow');
  let f = FRAG;
  f = once(f, 'varying vec2 vH;\n#include <common>', 'varying vec2 vH; varying vec4 vFx; uniform vec4 uFxG; uniform vec4 uFxH;\n#ifdef FX_TWO\n  varying vec4 vFx2; uniform vec4 uFxK; uniform vec4 uFxL; uniform float uTime;\n#endif\n#include <common>', 'the varyings');
  f = once(f, '  col = mix(col, uSoil * 0.5, root * (1.0 - smoothstep(0.0, 0.07, vH.x)) * 0.9);\n', '  col = mix(col, uSoil * 0.5, root * (1.0 - smoothstep(0.0, 0.07, vH.x)) * 0.9);\n' + FRAG_TWO, 'the light');
  f = once(f, 'void main() {\n  float bark', `void main() {
  if (vFx.x > 0.0) {          // a floating part's shadow: soft and round, dark as its height lets it be
    float sa = vFx.x * (1.0 - smoothstep(0.0, 0.9, length(vFx.zw))); sa *= sa > 0.0 ? 1.0 : 0.0; if (sa < 0.02) discard;
    #ifndef FLORA_COVERAGE
      if (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) > sa) discard; sa = 1.0;          // (no smooth edges to fade with: a fine dither)
    #endif
    gl_FragColor = vec4(0.03, 0.035, 0.05, sa);
    #include <fog_fragment>
    return;
  }
  if (vFx.z > 0.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) < vFx.z) discard;          // (FLORA ANSWERS: a part drifting away fades out of sight)
  float bark`, 'main');
  f = once(f, '  vec3 V = normalize(cameraPosition - vW);\n', '  vec3 V = normalize(cameraPosition - vW);\n  if (vFx.y > 0.5) { float up = step(0.0, dot(vN, V)), dot3 = smoothstep(0.3, 0.7, t.b) * up; t.r = mix(t.r, 1.0, dot3); t.g = mix(t.g, 0.4, dot3); t.b *= 1.0 - up; }          // (spots in the third colour seen only from underneath: a fern\'s spore dots)\n', 'the view');
  f = once(f, 'if (vH.y > 0.0) col += mix(mix(vA, vB, clamp(t.g, 0.0, 1.0)), vC, smoothstep(0.3, 0.7, t.b)) * (0.35 + 0.65 * smoothstep(0.35, 0.7, t.r)) * vH.y * uGlow * 2.5 * (1.0 - bark);',
    'if (vH.y > 0.0) col += mix(mix(mix(vA, vB, clamp(t.g, 0.0, 1.0)), vC, smoothstep(0.3, 0.7, t.b) * (1.0 - bark)), uFxG.rgb, uFxG.w) * (uFxH.y > 0.0 && bark < 0.5 ? smoothstep(uFxH.x, uFxH.y, t.r) : 0.35 + 0.65 * smoothstep(0.35, 0.7, t.r)) * vH.y * uGlow * 2.5 * mix(1.0, 0.55 + 0.45 * facing, bark);          // (any part glows, wood and solid shapes too: lit from inside, brightest where it faces you)', 'the glow');
  return { vertexShader: v, fragmentShader: f };
}

// A SHY PLANT'S SHADOW (FLORA ANSWERS: the game's maker, "It looks like the shadow needs to also shrink back when the
// plant shrinks"): the library's soft shadow card (flora.js shadowOf) for a plant that winds down. It carries two pictures,
// the plant open and the plant wound down (shutPose below, baked on the same card: flora.js _bakeShut); from the same
// visitors and the same sums as the plant's own (fxShut), the card shrinks toward the plant's foot, along the sun's way by
// as much as the plant's shadow gets shorter and across it as it gets narrower (uShutK at the full wind-down; uShutD the
// sun's way on the ground), and the open picture gives way to the wound-down one as it ends. A copy's own distance and
// pace come from where it stands, as its plant's do (the middle of its parts' spread).
const SHUT_SRC = VERT_HEAD.slice(VERT_HEAD.indexOf('// how shut a shy copy is'));
export const SHY_SHADOW = {
  vertex: /* glsl */`
#define FLORA_VIS ${VIS_MAX}
uniform vec4 uVis[${VIS_MAX * VIS_STRIDE}]; uniform float uVisN; uniform float uTime; uniform vec4 uFxB; uniform vec4 uFxE; uniform vec2 uShutD; uniform vec2 uShutK;
varying vec2 vUv; varying float vSh;
#include <fog_pars_vertex>
float fxHash(vec2 p, float k) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + k * 37.719) * 43758.5453); }
${SHUT_SRC}
void main() {
  vUv = uv;
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
    m = modelMatrix * instanceMatrix;
  #endif
  vec3 base = m[3].xyz, p = position; float sh = 0.0;
  if (uVisN > 0.0) { sh = fxShut(base, uFxB.x * (0.85 + 0.3 * fxHash(base.xz, 1.0)), uFxB.w * (0.7 + 0.6 * fxHash(base.xz, 2.0)), uFxE.w); sh = sh * sh * (3.0 - 2.0 * sh); }
  vec2 nn = vec2(-uShutD.y, uShutD.x); float a = dot(p.xz, uShutD), c = dot(p.xz, nn);
  p.xz = uShutD * a * mix(1.0, uShutK.x, sh) + nn * c * mix(1.0, uShutK.y, sh); vSh = sh;
  vec4 mvPosition = viewMatrix * m * vec4(p, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
  fragment: /* glsl */`
uniform sampler2D uMap; uniform sampler2D uMap2; uniform float uDark; uniform vec3 uTint; varying vec2 vUv; varying float vSh;
#include <fog_pars_fragment>
void main() {
  float d = mix(texture2D(uMap, vUv).r, texture2D(uMap2, vUv).r, smoothstep(0.35, 1.0, vSh)) * uDark;
  gl_FragColor = vec4(uTint, d);
  #include <fog_fragment>
}`,
};
// a shy plant wound all the way down (its corners in its own frame, as the shader winds a corner that notices a visitor
// with nobody but the visitor moving it): for its shadow's second picture
export function shutPose(pos, codes, recipe) {
  const V = { ...FX_DEFAULTS.visit, ...recipe.fx.visit }, H = recipe.height || 1, out = new Float32Array(pos);
  for (let i = 0; i < pos.length / 3; i++) {
    if (!(codes[i] & FX.visit)) continue;
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], f = Math.max(0, Math.min(1.5, y / H)), a = V.twist * f, c = Math.cos(a), s = Math.sin(a), k = 1 - V.pull * Math.min(f, 1);
    out[i * 3] = (x * c - z * s) * k; out[i * 3 + 1] = y * (1 - V.squash); out[i * 3 + 2] = (x * s + z * c) * k;
  }
  return out;
}

// THE VISITORS: the points the game hands the library each frame, each followed by a quick and a slow follower (a copy's
// own delay lies between), and the path each walked (a point every VIS_STEP seconds), so a shy plant knows how long ago
// a visitor passed it. A visitor that is no longer handed over keeps its path until a shy plant has come back from it.
export class Visitors {
  constructor(THREE) {
    this.uniform = Array.from({ length: VIS_MAX * VIS_STRIDE }, () => new THREE.Vector4(0, -1e4, 0, -1));
    this.count = { value: 0 }; this.st = []; this.t = null; this.points = [];
  }
  set(points) { this.points = (points || []).slice(0, VIS_MAX).map((p) => (Array.isArray(p) ? p : [p.x, p.y, p.z])); }
  update(time) {
    const dt = this.t == null ? 0 : Math.max(0, Math.min(0.5, time - this.t)); this.t = time;
    if (time < (this.lastT ?? -Infinity) - 0.001) for (const s of this.st) if (s) s.trail = [];          // (the clock went back: a lab's own clock reset; its paths no longer mean anything)
    this.lastT = time;
    for (let i = 0; i < VIS_MAX; i++) {
      const p = this.points[i]; let s = this.st[i];
      if (p) {
        if (!s || s.gone) s = this.st[i] = { now: p.slice(), fast: p.slice(), slow: p.slice(), trail: s && s.gone ? s.trail : [] };
        s.now = p.slice(); s.gone = false;
        const kf = 1 - Math.exp(-dt / VIS_LAG[0]), ks = 1 - Math.exp(-dt / VIS_LAG[1]);
        for (let c = 0; c < 3; c++) { s.fast[c] += (p[c] - s.fast[c]) * kf; s.slow[c] += (p[c] - s.slow[c]) * ks; }
        if (!s.trail.length || time - s.trail[0][3] >= VIS_STEP) { s.trail.unshift([p[0], p[1], p[2], time]); if (s.trail.length > VIS_TRAIL) s.trail.pop(); }
      } else if (s && !s.gone) { s.gone = true; s.since = time; s.fast = [1e6, 0, 1e6]; s.slow = [1e6, 0, 1e6]; }          // (it went from where it last was: its path from there still counts, nothing now)
      else if (s && s.gone && time - s.since > 20) this.st[i] = null;
    }
    let n = 0; for (let i = 0; i < VIS_MAX; i++) if (this.st[i]) n = i + 1;
    this.count.value = n;
    const U = this.uniform;
    for (let i = 0; i < VIS_MAX; i++) {
      const s = this.st[i], o = i * VIS_STRIDE;
      if (!s) { for (let k = 0; k < VIS_STRIDE; k++) U[o + k].set(1e6, 0, 1e6, -1); continue; }
      U[o].set(...s.now, s.gone ? s.since : -1); U[o + 1].set(...s.fast, 1); U[o + 2].set(...s.slow, 1);
      for (let k = 0; k < VIS_TRAIL; k++) { const q = s.trail[k]; if (q) U[o + 3 + k].set(q[0], q[1], q[2], q[3]); else U[o + 3 + k].set(0, 0, 0, -1); }
    }
  }
}

// FLORA FANTASY 2: where the mouths of a copy's vessels are in the world (a game: what could fall in, sit in it, drink
// from it). plant: a geometry's or mesh's userData.plant (its `mouths`, in its own frame); the copy as placed: x, y, z,
// turn (radians about up) and size, as flora.field's place(). Each: { p: [x, y, z] the middle of the mouth, up, r (how
// wide, metres), depth (rim down to the liquid or the floor), liquid (the height the liquid stands at, or null) }.
export function mouthsOf(plant, x = 0, y = 0, z = 0, turn = 0, size = 1) {
  const c = Math.cos(turn), s = Math.sin(turn), rot = (v) => [v[0] * c + v[2] * s, v[1], -v[0] * s + v[2] * c];          // (as three.js turns about up: a quaternion from the axis (0, 1, 0))
  return (plant && plant.mouths ? plant.mouths : []).map((m) => { const q = rot(m.p); return { p: [x + q[0] * size, y + q[1] * size, z + q[2] * size], up: rot(m.up), r: m.r * size, depth: m.depth * size, liquid: m.liquid == null ? null : y + m.liquid * size }; });
}

// THE SAME SUMS ON THE MAIN THREAD, for the tests and for a game that wants to know (is this plant shut now? is that
// globe drifting off?)
const hashG = (x, y, k) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); };
// LETTING GO (fxAway in the shader): a free part with its phase ph (0..1, its stem's), at a copy whose two hashes are h1, h2,
// in a wind of strength \`wind\`, at \`time\`: { going (drifting off now), u (how far through), grow (the new one, 0..1) }
export function awayAt(recipe, time, ph, h1, h2, wind = 0) {
  const N = fxNumbers(recipe), [every, chance, wk, on] = N.M, [go, grow] = N.M2;
  if (!on) return { going: false, u: 0, grow: 1 };
  const tt = time / every + ((ph * 3.7 + h1 * 1.3) % 1), id = Math.floor(tt), st = (tt - id) * every, t0 = 1 + 3 * hashG(id, ph * 31, 9 + h2);
  const leaves = hashG(id, ph * 31, 5 + h2 * 7) <= chance * (1 + wk * wind), u = (st - t0) / go;
  if (!leaves || u < 0) return { going: false, u: 0, grow: 1 };
  if (u <= 1) return { going: true, u, grow: 0 };
  return { going: false, u: 1, grow: Math.min(1, (st - t0 - go) / grow) };
}
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function shutAt(vis, base, time, { near = 2.5, recover = 6, hold = 1 } = {}) {
  let c = 0;
  for (const s of vis.st) {
    if (!s) continue; let a = s.now, ta = s.gone ? s.since : time;
    if (!s.gone) c = Math.max(c, 1 - smooth(near * 0.7, near, Math.hypot(a[0] - base[0], a[2] - base[2])));
    for (const b of s.trail) {
      const ab = [b[0] - a[0], b[2] - a[2]], L = ab[0] * ab[0] + ab[1] * ab[1], sx = Math.max(0, Math.min(1, ((base[0] - a[0]) * ab[0] + (base[2] - a[2]) * ab[1]) / Math.max(L, 1e-6)));
      const d = Math.hypot(a[0] + ab[0] * sx - base[0], a[2] + ab[1] * sx - base[2]), age = time - (ta + (b[3] - ta) * sx);
      c = Math.max(c, (1 - smooth(near * 0.7, near, d)) * (1 - smooth(hold, hold + recover, age))); a = b; ta = b[3];
    }
  }
  return c;
}
