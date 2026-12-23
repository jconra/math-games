// THE EROSION LAB'S VIEW: the land drawn as a block (its top a grid of vertices lifted by the height texture, its four
// sides cut through the rock bands), lakes as flat water, a pale sky. Plain WebGL2 on the same context as the passes.
// The views (as his reference pictures' toolbar): Shaded, Albedo (colour alone), Height, Slope, Rivers (where water
// gathers), Light (the baked sun and sky alone). While a run is going the land is drawn "live" from whatever the
// current stage holds (its own quick colour and light), then with the baked colour and light when it is done.
import { HEADER } from './gpu.js';
import { NOISE, ROCK_TONE } from './shaders.js?v=13';
import { makeRiverWater } from './water.js?v=4';
import { GRASS_PATCH, GRASS_HUE, GRASS_MIX, grassRings, grassReach, GRASS_TINT_GOLD, GRASS_TINT_GREEN, GRASS_GROUND_GOLD, GRASS_GROUND_GREEN } from './grass.js?v=2';

export const VIEWS = ['Shaded', 'Albedo', 'Height', 'Slope', 'Rivers', 'Light'];

const LAND_VS = HEADER + `
uniform sampler2D uLand, uLake; uniform float uM, uL, uExag, uHmin, uHmax, uSnap; uniform mat4 uVP; uniform int uLakes;
out vec2 vUv; out float vH; out float vWater; out vec3 vPos;
float hAt(ivec2 c, int n) { c = clamp(c, ivec2(0), ivec2(n - 1)); vec4 l = texelFetch(uLand, c, 0); return l.r + l.g; }
float wAt(ivec2 c, int n) { ivec2 s = textureSize(uLake, 0); if (s.x != n) return -1e6; c = clamp(c, ivec2(0), ivec2(n - 1)); return texelFetch(uLake, c, 0).r; }
void main() {
  int M = int(uM), i = gl_VertexID % M, j = gl_VertexID / M;
  vec2 uv = vec2(float(i), float(j)) / (uM - 1.0);
  int n = textureSize(uLand, 0).x;
  vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q);
  float h = mix(mix(hAt(b, n), hAt(b + ivec2(1, 0), n), f.x), mix(hAt(b + ivec2(0, 1), n), hAt(b + ivec2(1, 1), n), f.x), f.y);
  // SQUARE RIMS (uSnap, with the land cut along joints): a corner of the mesh lies between four cells and took their
  // mean, so every wall was two cells of ramp with a crease half-way up it and every column tapered. Where the four
  // differ by a wall's height the corner takes the highest of them: a wall is one cell, straight up, its rim square.
  if (uSnap > 0.0) { float h0 = hAt(b, n), h1 = hAt(b + ivec2(1, 0), n), h2 = hAt(b + ivec2(0, 1), n), h3 = hAt(b + ivec2(1, 1), n), mx = max(max(h0, h1), max(h2, h3)), mn = min(min(h0, h1), min(h2, h3));
    h = mix(h, mx, uSnap * smoothstep(20.0, 45.0, mx - mn)); }
  float w = -1e6;
  if (uLakes == 1) w = max(max(wAt(b, n), wAt(b + ivec2(1, 0), n)), max(wAt(b + ivec2(0, 1), n), wAt(b + ivec2(1, 1), n)));
  float top = max(h, w);
  vUv = uv; vH = h; vWater = w - h;
  vPos = vec3((uv.x - 0.5) * uL, top * uExag, (uv.y - 0.5) * uL);
  gl_Position = uVP * vec4(vPos, 1.0);
}`;

// (the faces: on ground steeper than about 35°, the rock bands are drawn from each pixel's own height, so a cliff shows
// its stripes however few cells it spans; the cracks between columns drawn as fine as the pixels; and the light turned
// up on the top of a hard band and down under it, so the bands read as ledges)
const landFS = (albedo, more = '') => HEADER + NOISE + `
uniform sampler2D uLand, uAlb, uNrm, uLgt, uArea, uWet, uLutC, uLutH, uRockf, uContact; uniform vec2 uLutZ;
uniform int uMode, uBaked, uFaces, uContactOn; uniform float uL, uExag, uHmin, uHmax, uCellArea, uJoints, uJointSize, uFaceBands, uBlocks, uExposure, uCapZ, uMist, uMistTop, uWarm, uSoftLines, uSideTex, uSat; uniform uint uRockSeed; uniform vec3 uSun, uEye, uSky, uHaze, uSunCol;${more}
uniform sampler2D uSand, uRiv; uniform float uSandOn, uSandSea, uRiverOn, uRivOn;
in vec2 vUv; in float vH; in float vWater; in vec3 vPos;
out vec4 o;
` + ROCK_TONE + `
// (green that lies over the rock, laid on after the faces have taken their bands' colour: how much, and what colour)
float gMoss = 0.0; vec3 gMossC = vec3(0.0);
// (a pattern laid on from the three sides, blended by which way the surface faces: w the three weights, summing to 1)
float tri(vec3 p, vec3 w, float f, uint s) { return w.x * gnoise(p.zy * f, uRockSeed + s) + w.y * gnoise(p.xz * f, uRockSeed + s + 7u) + w.z * gnoise(p.xy * f, uRockSeed + s + 13u); }
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 ramp(float t) {   // height: low green, tan, brown, pale top
  t = clamp(t, 0.0, 1.0);
  vec3 a = vec3(0.16, 0.36, 0.22), b = vec3(0.62, 0.60, 0.36), c = vec3(0.55, 0.36, 0.22), d = vec3(0.93, 0.90, 0.86);
  return t < 0.33 ? mix(a, b, t / 0.33) : t < 0.66 ? mix(b, c, (t - 0.33) / 0.33) : mix(c, d, (t - 0.66) / 0.34);
}
void main() {
  int n = textureSize(uLand, 0).x;
  vec3 nrm; float sun = 1.0, sky = 1.0; vec3 alb;
  // the ground's normal: baked, or from the heights as they are now
  if (uBaked == 1) {
    nrm = normalize(texture(uNrm, vUv).xyz * 2.0 - 1.0); vec2 L = texture(uLgt, vUv).rg; sun = L.r; sky = L.g;
${albedo}
  } else {
    vec2 q = vUv * float(n) - 0.5; ivec2 c = clamp(ivec2(floor(q + 0.5)), ivec2(1), ivec2(n - 2));
    vec4 a = texelFetch(uLand, c + ivec2(1, 0), 0), b = texelFetch(uLand, c - ivec2(1, 0), 0), d = texelFetch(uLand, c + ivec2(0, 1), 0), e = texelFetch(uLand, c - ivec2(0, 1), 0);
    float cell = uL / float(n);
    nrm = normalize(vec3(-((a.r + a.g) - (b.r + b.g)) * uExag, 2.0 * cell, -((d.r + d.g) - (e.r + e.g)) * uExag));
    vec4 l = texelFetch(uLand, c, 0);
    alb = texture(uLutC, vec2(clamp((l.r - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb;
    alb = mix(alb, vec3(0.80, 0.68, 0.52), smoothstep(0.2, 2.0, l.g) * 0.6);
    sky = 0.6 + 0.4 * nrm.y;
  }
  // (the land's world position, for detail finer than a cell)
  vec2 wxz = vPos.xz; float hz = vPos.y / uExag, camD = length(uEye - vPos);
  vec3 P3 = vec3(wxz.x, hz, wxz.y);
  float fp = length(fwidth(P3));   // (how many metres one pixel spans here)
  // SIDE TEXTURE (uSideTex): how steep this pixel's own triangle is. Where the triangles are bigger than a pixel, a steep
  // triangle is a face even where the smoothed normal says it is gentler, so no cell's colour (a pale cap, a green
  // floor) is stretched down a cliff; and the rock's patterns are laid on from the side by which way the rock faces
  // (pn), never a pattern seen from above pulled down a face.
  float ny = nrm.y; vec3 pn = nrm;
  if (uSideTex > 0.5) {
    vec3 gN = cross(dFdx(vPos), dFdy(vPos)); float gL = length(gN);
    if (gL > 1e-12) {
      gN /= gL; if (gN.y < 0.0) gN = -gN;
      float trust = 1.0 - smoothstep(0.35, 1.2, length(fwidth(wxz)) * float(n) / uL);
      ny = min(ny, mix(ny, gN.y, trust));
      pn = normalize(mix(nrm, gN, trust * smoothstep(0.0, 0.15, nrm.y - gN.y)));
    }
  }
  if (uFaces == 1 && uBaked == 1) {
    // FACES (steeper than ~45°): the colour is always the band at this pixel's own height (a cliff never takes the colour
    // of the cell at its top: no pale drips over cap rims); Face stripes sets how strongly the bands differ from their
    // neighbours (0: one even face colour)
    float face = smoothstep(0.72, 0.5, ny);
    vec2 q = vUv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
    float off = mix(mix(texelFetch(uRockf, clamp(b, ivec2(0), hi), 0).r, texelFetch(uRockf, clamp(b + ivec2(1, 0), ivec2(0), hi), 0).r, f.x),
                    mix(texelFetch(uRockf, clamp(b + ivec2(0, 1), ivec2(0), hi), 0).r, texelFetch(uRockf, clamp(b + ivec2(1, 1), ivec2(0), hi), 0).r, f.x), f.y);
    float z = hz + off, t = (z - uLutZ.x) * uLutZ.y, m1 = uLutZ.y;
    if (face > 0.0) {
      vec3 band = vec3(0.0), even = vec3(0.0);
      // (with the side texture: the band averaged over the height one pixel spans, so thin beds don't flicker, ring or
      // make moire at a distance)
      if (uSideTex > 0.5) { float dt = fwidth(t); for (int k = -2; k <= 2; k++) band += texture(uLutC, vec2(clamp(t + float(k) * 0.25 * dt, 0.0, 1.0), 0.5)).rgb / 5.0; }
      else band = texture(uLutC, vec2(clamp(t, 0.0, 1.0), 0.5)).rgb;
      for (int k = -3; k <= 3; k++) even += texture(uLutC, vec2(clamp(t + float(k) * 4.0 * m1, 0.0, 1.0), 0.5)).rgb / 7.0;
      vec3 faceC = mix(even, band, uFaceBands) * rockTone(texture(uLgt, vUv).b);
      // grain and fluting: fine streaks down the face (vertical grooves), finer speckle; from the side, each faded out
      // where a pixel is too big to show it
      float flute, speck;
      if (uSideTex > 0.5) {
        vec3 tw = pow(abs(pn), vec3(4.0)); float sxz = max(tw.x + tw.z, 1e-5);
        flute = (tw.x * gnoise(vec2(P3.z * 0.45, hz * 0.06), uRockSeed + 41u) + tw.z * gnoise(vec2(P3.x * 0.45, hz * 0.06), uRockSeed + 42u)) / sxz;
        speck = (tw.x * gnoise(P3.zy * 0.9, uRockSeed + 43u) + tw.z * gnoise(P3.xy * 0.9, uRockSeed + 44u)) / sxz;
        flute *= 1.0 - smoothstep(0.8, 2.0, fp); speck *= 1.0 - smoothstep(0.4, 1.0, fp);
      } else {
        flute = gnoise(vec2((wxz.x + wxz.y) * 0.45, z * 0.06), uRockSeed + 41u); speck = gnoise(vec2(wxz.x - wxz.y, z) * 0.9, uRockSeed + 43u);
      }
      // (uSoftLines, round 2: lighter fluting, and the lips only at real steps in hardness)
      faceC *= 1.0 + (uSoftLines > 0.5 ? 0.05 : 0.10) * flute + (uSoftLines > 0.5 ? 0.07 : 0.06) * speck;
      float hd = texture(uLutH, vec2(t, 0.5)).r, above = texture(uLutH, vec2(t + 1.2 * m1, 0.5)).r, below = texture(uLutH, vec2(t - 1.2 * m1, 0.5)).r;
      // a hard band's top a ledge (lit from above); right under a hard band a dark lip (the shade under its edge)
      float l0 = uSoftLines > 0.5 ? 0.8 : 0.4, l1 = uSoftLines > 0.5 ? 2.5 : 1.8;
      float lip = smoothstep(l0, l1, above - hd), ledge = smoothstep(l0, l1, hd - below);
      nrm = normalize(nrm + vec3(0.0, (ledge - lip) * 0.5 * face * uFaceBands, 0.0));
      sky *= 1.0 - (uSoftLines > 0.5 ? 0.35 : 0.55) * face * lip * max(uFaceBands, 0.3); sun *= 1.0 - (uSoftLines > 0.5 ? 0.25 : 0.35) * face * lip * max(uFaceBands, 0.3);
      // (under the cap rock: a band in its shade, as if the cap hung out over it; the overhang itself is round two's)
      float underCap = uCapZ > 0.0 ? smoothstep(uCapZ - 9.0, uCapZ - 5.0, hz) * (1.0 - smoothstep(uCapZ - 1.0, uCapZ + 0.5, hz)) : 0.0;
      sky *= 1.0 - 0.6 * face * underCap; sun *= 1.0 - 0.6 * face * underCap;
      if (uJoints > 0.0) {
        float d = crackDist(wxz / uJointSize, uRockSeed + 300u) * uJointSize;
        // (on the steepest faces of hard bands: the slots between upright columns)
        float crack = (1.0 - smoothstep(0.0, uJointSize * 0.1, d)) * smoothstep(0.45, 0.25, ny) * smoothstep(0.8, 2.0, hd);
        faceC *= 1.0 - uJoints * 0.55 * crack;
        sky *= 1.0 - uJoints * 0.6 * crack;
      }
      alb = mix(alb, faceC, face);
    }
    // BARE ROCK, CLOSE: joints splitting it into rounded blocks (dark cracks, the blocks' edges shaded) and grain, faded
    // out with distance so they don't shimmer
    float near = 1.0 - smoothstep(uL * 0.04, uL * 0.16, camD);
    if (near > 0.0 && uBlocks > 0.0) {
      vec4 lc = texelFetch(uLand, clamp(ivec2(floor(q + 0.5)), ivec2(0), hi), 0);
      float bare = 1.0 - smoothstep(0.3, 1.5, lc.g);
      float d;
      if (uSideTex > 0.5) {
        // (from above on the flat, from the side on a face, upright there; the lines wander a little, so the blocks are
        // irregular, not tiles)
        vec3 bw = pow(abs(pn), vec3(8.0)); bw /= bw.x + bw.y + bw.z;
        vec2 pa = vec2(P3.z, hz * 1.6) / uBlocks, pb = P3.xz / uBlocks, pc = vec2(P3.x, hz * 1.6) / uBlocks;
        d = 0.0; float ws = 1e-5;
        if (bw.x > 0.02) { pa += 0.22 * vec2(gnoise(pa * 1.7, uRockSeed + 73u), gnoise(pa * 1.7, uRockSeed + 74u)); d += bw.x * crackDist(pa, uRockSeed + 335u); ws += bw.x; }
        if (bw.y > 0.02) { pb += 0.22 * vec2(gnoise(pb * 1.7, uRockSeed + 71u), gnoise(pb * 1.7, uRockSeed + 72u)); d += bw.y * crackDist(pb, uRockSeed + 333u); ws += bw.y; }
        if (bw.z > 0.02) { pc += 0.22 * vec2(gnoise(pc * 1.7, uRockSeed + 75u), gnoise(pc * 1.7, uRockSeed + 76u)); d += bw.z * crackDist(pc, uRockSeed + 336u); ws += bw.z; }
        d /= ws;
      } else {
        // (seen from above on the flat; on a face, laid along the face and up it, so the blocks stand upright there)
        vec2 tng = normalize(vec2(-nrm.z, nrm.x) + 1e-5);
        float steepK = smoothstep(0.75, 0.45, nrm.y);
        vec2 pf = wxz / uBlocks, pv = vec2(dot(wxz, tng), hz * 1.6) / uBlocks;
        pf += 0.22 * vec2(gnoise(pf * 1.7, uRockSeed + 71u), gnoise(pf * 1.7, uRockSeed + 72u)); pv += 0.22 * vec2(gnoise(pv * 1.7, uRockSeed + 73u), gnoise(pv * 1.7, uRockSeed + 74u));
        d = mix(crackDist(pf, uRockSeed + 333u), crackDist(pv, uRockSeed + 335u), steepK);
      }
      float edge = smoothstep(0.0, 0.25, d), crack = 1.0 - smoothstep(0.0, 0.03, d);
      // (on rock that stands up: outcrops and faces, not flat ground, where it read as dried mud)
      float k = near * bare * smoothstep(0.93, 0.8, ny);
      sky *= mix(1.0, mix(0.6, 1.0, edge), k); alb *= mix(1.0, 1.0 - 0.3 * crack, k);
      if (uSideTex > 0.5) {
        // (grain at three sizes from the side, and sand finer still close up, each faded where a pixel can't show it;
        // the normal tipped across the surface, whichever way it faces)
        vec3 tw = pow(abs(pn), vec3(4.0)); tw /= tw.x + tw.y + tw.z;
        float g1 = tri(P3, tw, 0.7, 51u), g2 = tri(P3, tw, 2.3, 52u), g3 = tri(P3, tw, 6.0, 53u) * (1.0 - smoothstep(0.08, 0.25, fp));
        float g4 = fp < 0.1 ? tri(P3, tw, 15.0, 54u) * (1.0 - smoothstep(0.03, 0.1, fp)) : 0.0;
        vec3 T1 = normalize(cross(pn, abs(pn.y) < 0.95 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))), T2 = cross(pn, T1);
        nrm = normalize(nrm + near * (T1 * (g1 * 0.12 + g2 * 0.07 + g3 * 0.05) + T2 * (g2 * 0.12 - g1 * 0.05 - g3 * 0.04 + g4 * 0.05)));
        alb *= 1.0 + near * (0.07 * g1 + 0.06 * g2 + 0.06 * g3 + 0.08 * g4);
      } else {
        float sl = uSoftLines > 0.5 ? 1.0 : 0.0;
        float g1 = gnoise(wxz * 0.7, uRockSeed + 51u), g2 = gnoise(wxz * 2.3, uRockSeed + 52u), g3 = sl * gnoise(vec2(wxz.x + hz, wxz.y - hz) * 6.0, uRockSeed + 53u);
        nrm = normalize(nrm + near * vec3(g1 * 0.12 + g2 * mix(0.05, 0.07, sl) + g3 * 0.05, 0.0, g2 * 0.12 - g1 * 0.05 - g3 * 0.04));
        alb *= 1.0 + near * (0.07 * g1 + mix(0.05, 0.06, sl) * g2 + 0.06 * g3);
      }
    }
  }
  // SAND (the beaches, Lakes: "Sand"): from the air the colour stage's sand; close up, the lab's own sand mottle (the
  // colour start's ground near the camera) with pale shell bits and wind ripples about 25 cm apart, darker and smooth
  // where the sea wets it; each faded where a pixel is too big for it
  if (uSandOn > 0.5 && uBaked == 1) {
    float sd = texture(uSand, vUv).r * smoothstep(0.8, 0.95, ny);
    if (sd > 0.01) {
      float k = sd * (1.0 - smoothstep(0.3, 1.2, fp)), wetS = 1.0 - smoothstep(uSandSea + 0.05, uSandSea + 0.45, hz);
      float g1 = gnoise(P3.xz / 0.45, 631u), g2 = gnoise(P3.xz / 1.7, 632u), g3 = gnoise(P3.xz / 6.0, 633u), st = gnoise(P3.xz / 0.13, 634u) + 0.5 * gnoise(P3.xz / 0.05, 635u);
      vec2 rd = vec2(0.8, 0.6); float rip = sin((dot(P3.xz, rd) / 0.25 + 1.6 * gnoise(P3.xz / 2.5, 636u)) * 6.2831853) * (1.0 - smoothstep(0.02, 0.07, fp)) * (1.0 - wetS);
      alb *= 1.0 + k * (0.05 * g1 + 0.06 * g2 + 0.05 * g3 + 0.12 * smoothstep(0.6, 0.85, st) * (1.0 - smoothstep(0.03, 0.12, fp)));
      alb *= 1.0 - 0.2 * wetS * sd;
      nrm = normalize(nrm + k * vec3(g1 * 0.05 + g2 * 0.04 + rd.x * rip * 0.09, 0.0, g2 * 0.05 - g1 * 0.03 + rd.y * rip * 0.09));
    }
  }
  // RIVER BEDS AND WET BANKS (round two, Lakes: "Rivers as water"; the water itself is drawn over this as its own
  // surface, water.js): under the river's water its bed, dark gravel and mud; out of it the ground wet and dark a little
  // way up the bank, raggedly, as far as splashes and the water's rise reach
  if (uRivOn > 0.5 && uBaked == 1) {
    vec2 q = vUv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); float ws = 0.0, wl = 0.0;
    for (int k = 0; k < 4; k++) { ivec2 o2 = ivec2(k & 1, k >> 1); float r = texelFetch(uRiv, clamp(b + o2, ivec2(0), ivec2(n - 1)), 0).r;
      float w = max((o2.x == 1 ? f.x : 1.0 - f.x) * (o2.y == 1 ? f.y : 1.0 - f.y), 1e-3); if (r > -500.0) { ws += w; wl += w * r; } }
    if (ws > 0.0) {
      float above = hz - wl / ws, rag = 0.5 + 0.5 * gnoise(P3.xz / 1.7, 871u);
      float bedK = 1.0 - smoothstep(-0.08, 0.02, above), wetK = (1.0 - smoothstep(0.05, 0.35 + 0.5 * rag, above)) * (1.0 - bedK);
      alb = mix(alb, alb * vec3(0.52, 0.50, 0.46), wetK * 0.9);
      alb = mix(alb, mix(vec3(0.19, 0.17, 0.13), vec3(0.25, 0.22, 0.17), smoothstep(-0.4, 0.4, gnoise(P3.xz / 0.9, 872u))), bedK * 0.85);
    }
  }
  if (gMoss > 0.0) alb = mix(alb, gMossC, gMoss);
  // (the boulders' contact shade on the ground under and round them)
  if (uContactOn == 1 && uBaked == 1) { float cs = texture(uContact, vUv).r; sky *= 1.0 - 0.9 * cs; sun *= 1.0 - 0.5 * cs; }
  // (the sky's light deepened: narrow gullies and slots go dark; with the warm light (round 2) brown, not black)
  sky = pow(clamp(sky, 0.0, 1.0), uWarm > 0.5 ? 1.4 : 1.7);
  float slope = sqrt(max(0.0, 1.0 - nrm.y * nrm.y)) / max(nrm.y, 0.05) / uExag;   // as built (not exaggerated)
  float diff = max(dot(nrm, normalize(uSun)), 0.0);
  vec3 col;
  if (uMode == 1) col = alb;
  else if (uMode == 5) col = tone(vec3(1.0, 0.97, 0.92) * diff * sun * 1.6 + vec3(0.55, 0.62, 0.72) * sky * 0.55);
  else {
    vec3 base = lin(alb);
    if (uMode == 2) {
      float t = (vH - uHmin) / max(uHmax - uHmin, 1.0);
      base = lin(ramp(t));
      float lines = abs(fract(vH / 25.0 + 0.5) - 0.5) / fwidth(vH / 25.0);
      base *= mix(0.72, 1.0, smoothstep(0.0, 1.2, lines));
    } else if (uMode == 3) {
      float deg = degrees(atan(slope));
      base = lin(deg < 20.0 ? mix(vec3(0.25, 0.55, 0.3), vec3(0.85, 0.82, 0.35), deg / 20.0) : deg < 45.0 ? mix(vec3(0.85, 0.82, 0.35), vec3(0.85, 0.35, 0.2), (deg - 20.0) / 25.0) : mix(vec3(0.85, 0.35, 0.2), vec3(0.35, 0.08, 0.12), clamp((deg - 45.0) / 30.0, 0.0, 1.0)));
    } else if (uMode == 4) {
      float A = uBaked == 1 ? texture(uArea, vUv).r : uCellArea;
      float r = smoothstep(2.0, 10.0, log(max(A, uCellArea) / uCellArea));
      float w = uBaked == 1 ? smoothstep(1.0, 30.0, texture(uWet, vUv).r) : 0.0;
      base = mix(vec3(0.05, 0.055, 0.06), vec3(0.15, 0.55, 1.0), r);
      base = mix(base, vec3(0.5, 0.85, 1.0), w * (1.0 - r) * 0.8);
    }
    // (warm sun, blue sky fill, and a little warm light thrown back from the ground into the shade (uWarm, round 2); or
    // round 1's whiter sun and greyer sky)
    vec3 lit = uWarm > 0.5 ? base * (uSunCol * diff * sun * 1.3 + vec3(0.46, 0.56, 0.80) * sky * 0.40 + vec3(0.22, 0.14, 0.08) * (0.35 + 0.65 * sky) * 0.35) * uExposure
                           : base * (uSunCol * diff * sun * 1.25 + vec3(0.50, 0.58, 0.74) * sky * 0.36) * uExposure;
    if (uMode == 4) lit = base * (0.35 + 0.65 * (diff * sun * 0.7 + sky * 0.5)) + base * step(0.5, base.b) * 0.3;
    col = tone(lit);
  }
  // water: deeper bluer, a glint of sun
  if (vWater > 0.0 && uMode != 2 && uMode != 3) {
    float d = vWater;
    vec3 shallow = vec3(0.30, 0.55, 0.62), deep = vec3(0.05, 0.20, 0.38);
    // (with the rivers drawn as their own water, round two: a pond or lake over the sea's level is fresh water, the
    // rivers' dark green-brown, so no lake reads as an inlet of the sea)
    if (uRivOn > 0.5 && vH + vWater > uSandSea + 0.3) { shallow = vec3(0.20, 0.30, 0.25); deep = vec3(0.04, 0.11, 0.11); }
    vec3 wc = mix(shallow, deep, smoothstep(0.0, 12.0, d));
    vec3 v = normalize(uEye - vPos), hv = normalize(v + normalize(uSun));
    float spec = pow(max(hv.y, 0.0), 120.0) * 0.8;
    float fres = 0.04 + 0.5 * pow(1.0 - max(v.y, 0.0), 5.0);
    vec3 w = mix(wc, uSky, fres) + spec;
    col = mix(col, w, smoothstep(0.0, 1.2, d));
  }
  // RIVERS PAINTED (Lakes: "Rivers as water"): running water drawn over the river's bed, following the ground down the
  // slopes (never a flat sheet raised over it): stream water darker and browner than the lakes', the sky in it at a low
  // angle, the sun's glint off fine ripples, soft at the banks; white where it falls down a steep face
  // (with the rivers drawn as their own water, round two, only the falls down steep faces are still painted on the rock
  // as well, white with streaks: up close the rough rock stands in front of the falling water's own sheet)
  if (uRiverOn > 0.5 && uBaked == 1 && uMode != 2 && uMode != 3) {
    float rv = smoothstep(0.2, 0.7, texture(uSand, vUv).g) * (uRivOn > 0.5 ? smoothstep(0.7, 0.45, ny) : 1.0);
    if (uRivOn > 0.5) rv *= 0.75 + 0.25 * gnoise(vec2((P3.x + P3.z) * 0.6, P3.y * 0.15), 643u);
    if (rv > 0.0) {
      vec3 v = normalize(uEye - vPos), rn = normalize(vec3(gnoise(P3.xz / 1.3, 641u) * 0.08, 1.0, gnoise(P3.xz / 1.3 + 9.1, 642u) * 0.08) * (1.0 - smoothstep(0.1, 0.6, fp)) + vec3(0.0, 1e-3, 0.0));
      vec3 hv = normalize(v + normalize(uSun)); float spec = pow(max(dot(hv, rn), 0.0), 90.0) * 0.6 * sun;
      float fres = 0.04 + 0.45 * pow(1.0 - max(dot(v, rn), 0.0), 5.0);
      vec3 w = mix(vec3(0.17, 0.29, 0.29) * (0.55 + 0.45 * sky), uSky, fres) + spec;
      w = mix(w, vec3(0.80, 0.85, 0.86) * (0.5 + 0.5 * sky), smoothstep(0.75, 0.45, ny) * 0.8);
      col = mix(col, w, rv);
    }
  }
  // haze with distance: far ground paler and bluer, its colour washed out
  // (with the warm light the haze starts nearer and is lavender; round 1's starts further out)
  float dist = length(uEye - vPos), hzF = 1.0 - exp(-max(0.0, dist - uL * (uWarm > 0.5 ? 0.4 : 0.9)) / (uL * (uWarm > 0.5 ? 2.0 : 2.5)));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.35 * hzF);
  col = mix(col, uHaze, (uWarm > 0.5 ? 0.7 : 0.75) * hzF);
  // mist lying in the low ground (between pillars, in the valleys), thicker the more of it the eye looks through
  if (uMist > 0.0) {
    float m = uMist * (1.0 - smoothstep(uHmin + (uMistTop - uHmin) * 0.3, uMistTop, hz)) * (0.6 + 0.4 * gnoise(wxz / (uL * 0.05), 7u));
    col = mix(col, vec3(0.86, 0.88, 0.92), clamp(m * (1.0 - exp(-dist / (uL * 0.25))), 0.0, 0.85));
  }
  // (colour strength, Light: 1 as it is, lower greyer, higher richer; the Shaded view only)
  if (uSat != 1.0 && uMode == 0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;
const LAND_FS = landFS('    alb = texture(uAlb, vUv).rgb;');
// SOFT COLOUR EDGES: the land's colour is worked out a cell at a time, so where two colours meet (pale cap against red
// wall, green against sand, a band's end) the edge ran along the cells in saw-teeth and stair-steps. Here the colour is
// looked up a little to one side, by up to three quarters of a cell, the side wandering smoothly every couple of cells:
// the edge becomes an uneven natural line. (LAND_FS itself is kept to the letter, for the lands made before this.)
const LAND_FS_SOFT = landFS('    { vec2 q = vPos.xz * float(n) / (uL * 1.9); alb = texture(uAlb, vUv + vec2(gnoise(q, 9101u), gnoise(q + 37.7, 9102u)) * (0.75 / float(n))).rgb; }');
// HARD EDGES (Light): on steep bare faces the smooth shading between cells is traded for each face's own slope, so the
// land's blocks, steps and corners show as flat faces meeting at edges instead of rounded folds. No lines are drawn.
// (Programs of their own: LAND_FS and LAND_FS_SOFT are kept to the letter.)
// BED STEPS (with hard edges): on those faces the rock's beds show as bevels, each bed's lip catching the light and the
// face under the next turned down into shade; every column (a square of the joints' size) has its beds at its own
// heights and thickness, so they break at the joints like square-cut blocks. Shading only: nothing is drawn as a line.
const HARD = `
    { vec3 nS = nrm, gF = cross(dFdx(vPos), dFdy(vPos)); float gFl = length(gF);
      if (gFl > 1e-12) { gF /= gFl; if (dot(gF, uEye - vPos) < 0.0) gF = -gF; float steep = smoothstep(0.25, 0.7, 1.0 - gF.y);
        nrm = normalize(mix(nrm, gF, uHard * steep));
        // THE LIGHT ON A WALL (uWallLight, with square rims): the baked sun and sky are one number a cell, and a wall one
        // cell wide read them from its foot cell to the cell on its top, with a kink half-way: a seam round every wall at
        // mid-height, and a bright upper half. A wall takes the light of the open ground at its foot instead.
        if (uWallLight > 0.0) { float wl = uWallLight * smoothstep(0.6, 0.9, 1.0 - gF.y);
          if (wl > 0.0) { vec2 L2 = texture(uLgt, vUv + normalize(gF.xz + 1e-6) * (0.75 / float(n))).rg; sun = mix(sun, L2.r, wl); sky = mix(sky, L2.g, wl); } }
        // (yy: the height in metres; face: on a cliff, by the land's own smooth slope there)
        float yy = vPos.y / max(uExag, 1e-3), face = 1.0 - smoothstep(0.45, 0.62, nS.y);
        float bedF = uBed > 0.0 ? fract(yy / uBed) : 0.0, bedK = uBed > 0.0 ? floor(yy / uBed) : 0.0, bedOwn = 1.0, moss = 0.0;
        // (how much green lies over the rock here: read first, because under it the beds and stains are hidden)
        vec3 mN = vec3(0.0);
        vec3 mW = pow(abs(nS), vec3(4.0)), mP = vec3(vPos.x, yy, vPos.z); mW /= mW.x + mW.y + mW.z;
        if (uMoss > 0.0) { mN = vec3(tri(mP, mW, 1.0 / 5.3, 961u), tri(mP, mW, 1.0 / 1.7, 962u), tri(mP, mW, 1.0 / 23.0, 963u));
          float cv = texture(uCover, vUv + vec2(mN.x, tri(mP, mW, 1.0 / 5.3, 964u)) * (1.2 / float(n))).r;
          moss = uMoss * smoothstep(0.46, 0.56, cv + 0.16 * mN.x + 0.12 * mN.y + 0.06 * tri(mP, mW, 1.0 / 0.6, 966u)) * smoothstep(0.1, 0.3, 1.0 - nS.y); }
        if (uBed > 0.0) {
          // (each column's beds at its own heights; or, with the rough rock, the land's level beds, where its ledges are)
          ivec2 bq = ivec2(floor(vPos.xz / max(uBedBlock, 1.0))); float bt = uRoughOn > 0.5 ? uBed : uBed * (0.7 + 0.6 * hash1(bq, 734u));
          float fy = yy / bt + (uRoughOn > 0.5 ? 0.0 : hash1(bq, 733u)), f = fract(fy), fk = floor(fy);
          // ("Uneven beds", with the rough rock: beds of unequal thickness, the same ones its ledges are cut at)
          if (uBedUneven > 0.0 && uRoughOn > 0.5) { vec2 bd = bedAt(yy, bt, uBedUneven); fk = bd.x; f = bd.y; bedF = f; bedK = fk; }
          // (each bed joint its own strength: some sharp ledges, many faint)
          float own = 0.2 + 0.8 * pow(hash1(bq + ivec2(int(fk) * 7, int(fk) * 13), 735u), 2.0);
          bedOwn = uBedUneven > 0.0 ? mix(1.0, 0.25 + 1.2 * own, uBedUneven) : 1.0;
          float up = smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.06, 0.16, f)), dn = smoothstep(0.86, 0.94, f) * (1.0 - smoothstep(0.94, 1.0, f));
          // (with the rough rock the ledges are real and uneven: the shaded joints only faint, so they do not rule the face in stripes)
          nrm = normalize(nrm + vec3(0.0, (up - dn) * (uRoughOn > 0.5 ? 0.2 : 0.55) * own * uHard * steep * (1.0 - moss), 0.0));
        }
        // LEDGES ON SLOPES ("Ledges on slopes"): a slope too gentle to be a face (a butte's skirt) shaded as a stack of thin
        // beds, each a level tread and a short riser: beds of uneven thickness, a few strong and most faint, each broken
        // along its length, fading where a pixel is too big to show them. Shading only; fainter under loose rock.
        if (uSlopeBeds > 0.0) { float sx = 1.0 - nS.y, sl = smoothstep(0.035, 0.09, sx) * (1.0 - smoothstep(0.3, 0.5, sx));
          if (sl > 0.0) { float tb = max(uBed, 2.0) * 0.75; vec2 bd = bedAt(yy, tb, 1.0);
            float ownS = hash1(ivec2(int(bd.x), 3), 951u); ownS = 0.2 + 0.8 * ownS * ownS;
            float alongN = smoothstep(-0.3, 0.2, gnoise(vPos.xz / 60.0 + bd.x * 1.7, 952u));
            float looseS = texelFetch(uLand, clamp(ivec2(vUv * float(n)), ivec2(0), ivec2(n - 1)), 0).g;
            float vis = sl * uSlopeBeds * ownS * alongN * (1.0 - smoothstep(0.3, 0.8, fwidth(yy) / tb)) * mix(1.0, 0.5, smoothstep(0.5, 2.5, looseS));
            float riser = smoothstep(0.6, 0.7, bd.y) * (1.0 - smoothstep(0.95, 1.0, bd.y));
            vec3 outw = normalize(vec3(nS.x, 0.0, nS.z) + 1e-5);
            nrm = normalize(mix(nrm, mix(vec3(0.0, 1.0, 0.0), outw, riser), vis * mix(0.3, 0.8, riser)));
            alb *= 1.0 + vis * mix(0.06, -0.09, riser); } }
        // ROUGH SCREE: a slope of loose rock shaded as lumps and blocks of mixed sizes, lighter and darker, dust between
        if (uScree > 0.0) { float loose = texelFetch(uLand, clamp(ivec2(vUv * float(n)), ivec2(0), ivec2(n - 1)), 0).g;
          float sc = uScree * smoothstep(0.3, 1.2, loose) * smoothstep(0.3, 0.45, 1.0 - nS.y) * (1.0 - smoothstep(0.62, 0.8, 1.0 - nS.y));
          if (sc > 0.0) { vec2 p = vPos.xz;
            vec2 lump = 0.55 * vec2(gnoise(p / 1.6, 931u), gnoise(p / 1.6 + 9.1, 932u)) + 0.8 * vec2(gnoise(p / 4.7, 933u), gnoise(p / 4.7 + 5.3, 934u)) + 0.5 * vec2(gnoise(p / 11.0, 935u), gnoise(p / 11.0 + 2.9, 936u));
            nrm = normalize(nrm + vec3(lump.x, 0.0, lump.y) * 0.75 * sc);
            alb *= 1.0 + sc * (0.22 * gnoise(p / 1.1, 937u) + 0.18 * gnoise(p / 5.0, 938u)); } }
        // THE WET FOOT of a sea cliff: darker rock up to uWetFoot metres over the sea
        if (uWetFoot > 0.0) alb *= mix(0.5, 1.0, smoothstep(uSea + 0.25 * uWetFoot, uSea + uWetFoot, yy));
        // RUN-OFF STREAKS: pale stripes down a cliff where water runs, some faces more than others
        // (pale ones start under a ledge and fade down its bed and the next, each ledge with its own; dark wet ones run
        // further; and the rock is stained dark where the land's water gathers on a face: down the gullies)
        if (uStreaks > 0.0) { vec2 tg = normalize(vec2(-nS.z, nS.x) + 1e-5); float al = dot(vPos.xz, tg), dn = 1.0 - bedF;
          float some = 0.35 + 0.65 * smoothstep(-0.2, 0.4, gnoise(vec2(al / 11.0, yy / 45.0), 912u));
          float pale = smoothstep(0.12, 0.5, gnoise(vec2(al / 1.9, bedK * 3.1), 911u)) * exp(-dn * 1.8) + 0.5 * smoothstep(0.2, 0.55, gnoise(vec2(al / 1.9, (bedK + 1.0) * 3.1), 911u)) * exp(-(dn + 1.0) * 1.3);
          float dark = smoothstep(0.22, 0.6, gnoise(vec2(al / 3.4, yy / 70.0), 913u)) * (0.5 + 0.5 * smoothstep(-0.1, 0.4, gnoise(vec2(al / 23.0, yy / 31.0), 914u)));
          float wetG = smoothstep(3.2, 6.0, log(max(texture(uArea, vUv).r, uCellArea) / uCellArea));
          alb = mix(alb, alb * 1.45 + 0.07, 0.55 * uStreaks * pale * some * face);
          alb *= 1.0 - uStreaks * face * max(0.38 * dark, 0.5 * wetG); }
        // PLANTS ON THE ROCK: grass on every flat step of a cliff, moss on its damp shaded faces and low by the sea, green
        // hanging under the bed joints
        if (uPlants > 0.0) {
          float pn = gnoise(vPos.xz / 3.1 + yy / 4.3, 921u);
          float ledge = face * smoothstep(0.55, 0.85, gF.y);
          float damp = face * smoothstep(0.45, 0.9, 0.55 * (1.0 - sun) + 0.75 * (1.0 - sky) + 0.3 * pn + (uWetFoot > 0.0 ? 0.35 * (1.0 - smoothstep(uSea, uSea + 6.0 * uWetFoot, yy)) : 0.0));
          float hang = uBed > 0.0 ? face * smoothstep(0.62, 0.96, fract(yy / uBed)) * smoothstep(0.1, 0.45, gnoise(vec2(dot(vPos.xz, vec2(0.7, 0.71)) / 2.3, floor(yy / uBed)), 922u)) : 0.0;
          // (and bush over every face a bush can hold on to: all of it up to about 60 degrees, in patches and down the
          // gullies to about 78, none on the sheer rock; so a cliff is mostly green and grey only where it is steepest)
          float cover = face * smoothstep(0.14, 0.37, nS.y + 0.12 * pn + 0.1 * gnoise(vPos.xz / 17.0, 923u));
          alb = mix(alb, uGreen * (0.75 + 0.5 * pn), uPlants * max(max(ledge, cover), 0.6 * max(damp * 0.8, hang)));
        }
        // GREEN UNDER THE PATCHES (uMoss): where the forest's patches lie on steep ground (the cover map), the rock itself
        // is green: moss, fern and bush as colour, darker in the hollows and lighter on the bumps, with a ragged edge; the
        // shading roughened a little, so it is not a painted sheet.
        if (moss > 0.0) {
          // (clumps: rounded heads of bush and fern a few metres across, dark between them; each stretch its own tone)
          float head = smoothstep(-0.3, 0.3, 0.65 * tri(mP, mW, 1.0 / 3.4, 967u) + 0.35 * tri(mP, mW, 1.0 / 1.3, 968u));
          vec3 mc = mix(uGreen * vec3(0.7, 0.7, 0.55), uGreen * vec3(1.0, 0.88, 0.6), 0.5 + 0.5 * mN.z) * (0.5 + 0.4 * head + 0.15 * mN.y);
          alb = mix(alb, mc, moss * 0.94); gMoss = moss * 0.94; gMossC = mc;
          nrm = normalize(nrm + moss * 0.35 * vec3(mN.y, 0.0, tri(mP, mW, 1.0 / 1.7, 965u)));
          sky *= 1.0 - 0.45 * moss * (1.0 - head);
        }
        // CONTRAST ("Contrast", Light): rock that reads as rock and not as dough. Where little sky is seen (clefts, the
        // foot of a wall, under a ledge) the fill light is cut hard; the sun's shadow is harder edged; a face turned from
        // the sun is darkened and one that catches it brightened, so every cleft and ledge reads; dark stains under ledges.
        if (uContrast > 0.0) {
          float lit = max(dot(gF, normalize(uSun)), 0.0);
          sky *= mix(1.0, 0.2 + 0.8 * sky * sky, uContrast);
          sun = mix(sun, smoothstep(0.25, 0.75, sun), uContrast);
          alb *= 1.0 + uContrast * steep * (0.32 * pow(lit, 3.0) - 0.3 * (1.0 - lit));
          if (uBed > 0.0) alb *= 1.0 - 0.24 * uContrast * steep * smoothstep(0.55, 0.98, bedF) * (0.5 + 0.5 * gnoise(vec2(dot(vPos.xz, vec2(0.6, 0.8)) / 3.0, bedK), 941u)) * bedOwn * (1.0 - moss);
        }
      } }`;
// (BEDS OF UNEVEN THICKNESS, "Uneven beds": bed k's foot lies at t * (k + u * a wobble of k), so no two beds are alike
// and they never cross; bedAt gives the bed a height is in and how far up it. The rough rock's strips are cut at the
// same feet: bedFoot below, in JS. At u = 0 every bed is t thick, as before.)
const HARD_U = ` uniform float uHard, uBed, uBedBlock, uRoughOn, uWetFoot, uSea, uStreaks, uPlants, uScree, uContrast, uBedUneven, uSlopeBeds, uMoss, uWallLight; uniform vec3 uGreen; uniform sampler2D uCover;
float bedFootG(float k, float t, float u) { return t * (k + u * (0.3 * sin(k * 2.399963) + 0.15 * sin(k * 0.731 + 1.0))); }
vec2 bedAt(float y, float t, float u) { float k = floor(y / t); if (y < bedFootG(k, t, u)) k -= 1.0; else if (y >= bedFootG(k + 1.0, t, u)) k += 1.0; float a = bedFootG(k, t, u), b = bedFootG(k + 1.0, t, u); return vec2(k, (y - a) / max(b - a, 1e-3)); }`;
export const bedFoot = (k, t, u) => t * (k + u * (0.3 * Math.sin(k * 2.399963) + 0.15 * Math.sin(k * 0.731 + 1.0)));
const ALB_HARD = '    alb = texture(uAlb, vUv).rgb;', ALB_SOFT = '    { vec2 q = vPos.xz * float(n) / (uL * 1.9); alb = texture(uAlb, vUv + vec2(gnoise(q, 9101u), gnoise(q + 37.7, 9102u)) * (0.75 / float(n))).rgb; }';
const LAND_FS_FACET = landFS(ALB_HARD + HARD, HARD_U), LAND_FS_SOFT_FACET = landFS(ALB_SOFT + HARD, HARD_U);

// EROSION 4, "Buttes in colour": the land drawn under the Sky Lab's sky, with sharper light, haze to the horizon and
// scrub on the flats. A program of its own, made from LAND_FS_SOFT_FACET by replacing a few of its lines (the programs
// above are kept to the letter, so every other start is drawn exactly as before). What it changes:
//  - SUN SHADOWS ("Sharp shadows"): the sun's shadow worked out for every pixel, marching from the pixel toward the sun
//    over the land's heights, instead of the baked one (a number a cell, its edge blurred by 3% of the distance). Its
//    edge is as soft as the real sun's disc makes it (about 1% of the distance to what casts it), so a butte's shadow
//    has a crisp edge across the floor and a sunlit face meets its shaded neighbour at a clean line.
//  - DEEP SHADE ("Deep shade"): the sky's fill cut in hollows, read from the heights round each pixel at two sizes:
//    clefts, gullies, the foot of a wall go dark; rims and ribs keep their light. No line is drawn.
//  - WARM BOUNCE ("Warm bounce"): sunlight thrown back up from the red floor into faces turned away from the sky (the
//    shaded walls), in the floor's own colour.
//  - THE SKY'S LIGHT: the sun's colour and the fill's colour from the Sky Lab's light numbers, the clouds' shadows on the
//    land from the sky's own shadow map.
//  - HAZE ("Far haze"): far land fades toward the colour of the sky just over the horizon behind it (64 directions),
//    a little darker and bluer, as far buttes and mesas are; the more the further.
//  - SCRUB ON THE FLATS ("Scrub", Colour): dark junipers and grey-green sage as dots of their own size on the gentle ground,
//    each with its shadow away from the sun, thickest where things grow (the colour stage's green), a few everywhere;
//    where a pixel is bigger than a bush they become the tint they would add up to.
const C4_U = `
uniform sampler2D uHgt, uHorizon, uCloudSh; uniform float uSunShadow, uDeepShade, uBounce, uFarHaze, uScrub, uCloudShOn, uTopY, uStepMax, uScrubNear; uniform vec3 uFillCol, uFloorAlb;
uniform float uGrass, uGrassR, uGrassBare, uGrassPatch; uniform vec3 uGrassGold, uGrassGreen; float gGrass = 0.0; vec3 gGrassC = vec3(0.0);${GRASS_PATCH}${GRASS_HUE}
vec3 farColour(vec3 d) { return texture(uHorizon, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, 0.5)).rgb * vec3(0.78, 0.85, 0.98); }
float sunMarch(vec3 p, vec3 nr) {
  vec3 s = normalize(uSun); float cell = uL / float(textureSize(uHgt, 0).x);
  vec3 o0 = p + nr * (0.3 * cell); float t = 0.6 * cell, lit = 1.0;
  for (int i = 0; i < 120; i++) {
    vec3 q = o0 + s * t; vec2 uv = q.xz / uL + 0.5;
    if (uv.x < 0.0 || uv.y < 0.0 || uv.x > 1.0 || uv.y > 1.0 || q.y > uTopY) break;
    float h = texture(uHgt, uv).r * uExag;
    lit = min(lit, clamp(0.5 + (q.y - h) / (t * 0.0093 + 0.2 * cell), 0.0, 1.0));
    if (lit <= 0.0) break;
    // (steps no longer than uStepMax cells, so a spire four cells wide still casts its whole shadow)
    t += clamp(t * 0.1, 0.5 * cell, uStepMax * cell);
  }
  return lit;
}
// (the clouds' shadow: the sky's map is 125 m a pixel, so it is read softened over a few of them)
float cloudShade(vec2 xz) { vec2 q = xz / 24000.0 + 0.5; float s = 0.0; for (int k = 0; k < 7; k++) { float a = float(k) * 0.8975979; s += texture(uCloudSh, q + (k == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * 0.0105)).r; } return s / 7.0; }
float cavityAt(vec2 xz, float h) {
  float cell = uL / float(textureSize(uHgt, 0).x), s1 = 0.0, s2 = 0.0;
  for (int k = 0; k < 8; k++) { float a = float(k) * 0.7853982 + 0.39; vec2 d = vec2(cos(a), sin(a));
    s1 += texture(uHgt, (xz + d * 2.5 * cell) / uL + 0.5).r; s2 += texture(uHgt, (xz + d * 7.0 * cell) / uL + 0.5).r; }
  return clamp(0.6 * (s1 / 8.0 - h) / (2.5 * cell) + 0.4 * (s2 / 8.0 - h) / (7.0 * cell), -1.0, 1.0);
}
// (one bush to a square of 7 m at most: which squares hold one by the density, where in it, how big; the nearest found)
vec4 scrubAt(vec2 xz, float dens, float fpx) {
  const float SQ = 7.0; vec2 g = floor(xz / SQ); float best = 9.0, rr = 1.0, kind = 0.0; vec2 bp = vec2(0.0);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 c = ivec2(g) + ivec2(i, j);
    if (hash1(c, 611u) > dens) continue;
    float r = 0.6 + 2.4 * hash1(c, 614u) * hash1(c, 616u); vec2 pt = (vec2(c) + 0.15 + 0.7 * vec2(hash1(c, 612u), hash1(c, 613u))) * SQ;
    float d = length(xz - pt) / r; if (d < best) { best = d; rr = r; kind = hash1(c, 615u); bp = pt; } }
  vec2 sd = normalize(uSun.xz + 1e-5); float sl = clamp(0.5 / max(uSun.y, 0.2), 0.6, 1.6);
  float sh = 9.0; if (best < 9.0) { vec2 v = (xz - bp) / rr; float al = dot(v, sd); vec2 pr = v - sd * clamp(al, -sl, 0.0); sh = length(pr); }
  float bl = max(fpx / rr, 0.04);
  float dot1 = 1.0 - smoothstep(1.0 - 2.0 * bl - 0.25, 1.0 + bl, best), shd = (1.0 - smoothstep(0.5 - bl, 1.1 + bl, sh)) * (1.0 - dot1);
  // (far: the tint they add up to; a bush covers pi r^2 of a square's 49 m^2, r^2 about 1.6 on average)
  float far = smoothstep(1.6, 5.0, fpx), cov = dens * 0.22;
  return vec4(mix(dot1, cov, far), mix(shd, cov * 0.8, far), kind, 0.0);
}`;
const C4_SCRUB = `
  if (uScrub > 0.0 && uBaked == 1) {
    float vg = texture(uAlb, vUv).a, gentle = smoothstep(0.78, 0.92, ny);
    // (the ground close by: sand mottled at a few sizes and small dark stones, faded where a pixel is too big for them)
    if (gentle > 0.0 && fp < 0.6) { float k = gentle * (1.0 - smoothstep(0.15, 0.6, fp));
      float g1 = gnoise(P3.xz / 0.45, 631u), g2 = gnoise(P3.xz / 1.7, 632u), g3 = gnoise(P3.xz / 6.0, 633u), st = gnoise(P3.xz / 0.13, 634u) + 0.5 * gnoise(P3.xz / 0.05, 635u);
      alb *= 1.0 + k * (0.07 * g1 + 0.08 * g2 + 0.07 * g3) - k * 0.12 * smoothstep(0.55, 0.75, st) * (1.0 - smoothstep(0.03, 0.12, fp));
      nrm = normalize(nrm + k * vec3(g1 * 0.1 + g2 * 0.06, 0.0, g2 * 0.1 - g1 * 0.05)); }
    if (gentle > 0.0) { float dens = uScrub * (0.2 + 0.8 * smoothstep(0.02, 0.5, vg));
      vec4 sc = scrubAt(P3.xz, dens, fp) * smoothstep(uScrubNear * 0.45, uScrubNear * 0.85, camD);
      vec3 bush = sc.z < 0.45 ? vec3(0.17, 0.21, 0.12) * (0.85 + 0.3 * sc.z) : vec3(0.36, 0.39, 0.27) * (0.8 + 0.4 * sc.z);
      alb *= 1.0 - 0.45 * sc.y * gentle;
      alb = mix(alb, mix(bush, vec3(0.36, 0.38, 0.26), smoothstep(1.6, 5.0, fp) * 0.5), sc.x * gentle); } }
`;
// EROSION 5 ("Grass"): the ground under and beyond the grass tufts drawn grassy, by the same rule for thick and thin
// as the tufts (grass.js): near, under the tufts, a thin patchy olive wash (the short grass and crust between them);
// past the tufts' reach, the colour all of them add up to, olive-sage with dry golden patches, so the floor seen from
// up high reads as grass and not as red sand with dark dots. Its light (C4_LIT): grass stands up, so a low sun lights it
// as it lights a wall, much more than the flat sand, which is why grass in the sun shows bright yellow in his photo.
const C4_GRASS = `
  if (uGrass > 0.0 && uBaked == 1) {
    float vgG = texture(uAlb, vUv).a, gg = smoothstep(0.88, 0.96, ny) * grassThick(P3.xz, vgG, uGrassBare, fp) / 1.5;
    float farG = max(smoothstep(uGrassR * 0.3, uGrassR * 0.9, camD), smoothstep(0.03, 0.3, fp)), fine = mix(0.4 + 1.2 * grassN(P3.xz / 0.9 + 3.1), 1.0, smoothstep(0.05, 0.4, fp));
    // (far off, seen from low down, the blades hide more of the sand between them: the share of grass seen grows as the
    // eye looks along the ground)
    float g1 = min(1.0, gg * 1.3);
    // ("Grass colour: patches": short grass hides less of the sand between the tufts, seen along the ground)
    float gS = 0.0; if (uGrassPatch > 0.5) { gS = grassShort(P3.xz); g1 *= 1.0 - 0.25 * gS; }
    float vc = max(abs(dot(normalize(uEye - vPos), nrm)), 0.12), gFar = 1.0 - pow(1.0 - 0.85 * g1, 0.5 / vc + 0.5);
    float cov = clamp(uGrass * mix(0.3 * fine * g1, gFar, farG), 0.0, 0.9);
    // (sage-olive, drier and more golden in broad stretches, flecked close by)
    vec3 gc = mix(vec3(0.42, 0.40, 0.29), vec3(0.58, 0.48, 0.29), clamp(0.6 * smoothstep(0.3, 0.8, grassN(P3.xz / 40.0 + 9.7)) + 0.5 * (grassN(P3.xz / 3.0) - 0.5) * (1.0 - smoothstep(0.4, 2.0, fp)), 0.0, 1.0));
    // (or green on the low wetter ground and gold on the dry, by the very rule the tufts use, flecked close by; the short
    // patches a little paler, their seed heads and the sand between)
    if (uGrassPatch > 0.5) gc = mix(uGrassGold, uGrassGreen, grassGreen(P3.xz, grassWetAt(uAlb, P3.xz, uL))) * (1.0 + 0.45 * (grassN(P3.xz / 3.0) - 0.5) * (1.0 - smoothstep(0.4, 2.0, fp))) * (1.0 + 0.06 * gS);
    alb = mix(alb, gc, cov); gGrass = cov; gGrassC = gc; }
`;
const C4_LIGHT = `
  if (uBaked == 1 && uMode == 0) {
    // (not under water deeper than the water's own edge (EROSION 7): the water drawn over it hides it, and round an island
    // most of the view is sea)
    if (uSunShadow > 0.0 && vWater < 1.2) sun = mix(sun, sunMarch(vPos, nrm), uSunShadow);
    if (uCloudShOn > 0.0) sun *= mix(1.0, cloudShade(P3.xz), uCloudShOn);
    if (uDeepShade > 0.0) { float cv = cavityAt(P3.xz, hz); sky *= 1.0 - uDeepShade * 0.8 * smoothstep(0.03, 0.55, cv); }
  }
  float diff = max(dot(nrm, normalize(uSun)), 0.0);`;
const C4_LIT = `    vec3 lit = base * (uSunCol * diff * sun * 1.3 + uFillCol * sky * 0.40 + vec3(0.22, 0.14, 0.08) * (0.35 + 0.65 * sky) * 0.35 * (1.0 - uBounce)
      + uFloorAlb * uSunCol * max(normalize(uSun).y, 0.0) * 1.3 * (0.35 + 0.65 * sky) * 0.5 * (1.0 - nrm.y) * uBounce * 2.6) * uExposure;
    if (gGrass > 0.0) { vec3 sg = normalize(uSun); lit += lin(gGrassC) * gGrass * uSunCol * sun * 1.3 * max(0.0, 0.5 * length(sg.xz) + 0.25 * sg.y - diff) * uExposure; }
    if (false)`;
const C4_HAZE = `  float dist = length(uEye - vPos), hzF = 1.0 - exp(-max(0.0, dist - uL * (uWarm > 0.5 ? 0.4 : 0.9)) / (uL * (uWarm > 0.5 ? 2.0 : 2.5)));
  if (uFarHaze > 0.0) { hzF = 1.0 - exp(-dist / mix(60000.0, 7000.0, uFarHaze)); col = mix(col, farColour(vPos - uEye), hzF); }
  else { col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.35 * hzF); col = mix(col, uHaze, (uWarm > 0.5 ? 0.7 : 0.75) * hzF); }`;
function c4(src) {
  const rep = (a, b) => { if (src.split(a).length !== 2) throw new Error('Buttes in colour: a line to replace is not there once: ' + a.slice(0, 60)); src = src.replace(a, b); };
  rep('  if (gMoss > 0.0) alb = mix(alb, gMossC, gMoss);', '  if (gMoss > 0.0) alb = mix(alb, gMossC, gMoss);' + C4_SCRUB + C4_GRASS);
  rep('  float diff = max(dot(nrm, normalize(uSun)), 0.0);', C4_LIGHT);
  rep('    vec3 lit = uWarm > 0.5 ? base', C4_LIT + '\n    lit = uWarm > 0.5 ? base');
  rep(`  float dist = length(uEye - vPos), hzF = 1.0 - exp(-max(0.0, dist - uL * (uWarm > 0.5 ? 0.4 : 0.9)) / (uL * (uWarm > 0.5 ? 2.0 : 2.5)));
  col = mix(col, vec3(dot(col, vec3(0.3, 0.55, 0.15))), 0.35 * hzF);
  col = mix(col, uHaze, (uWarm > 0.5 ? 0.7 : 0.75) * hzF);`, C4_HAZE);
  return src;
}
// (the sun's march on a phone, EROSION 7: steps of at most 2 cells of its 512, about 31 m; at 4 (62 m) a thin column's
// long shadow came out as a few loose dark squares on the floor)
const CLOUD_SH = 0.45;   // (how dark the clouds' shadows are on the land: a share of the sun they take)
const GRASS_BARE = 0.4, GRASS_TINT = [0.36, 0.3, 0.18], GRASS_AMOUNT = 1.5;
// ("Grass colour: lush", EROSION 7: the same green and gold patches for a wet green land, the islands: the green end a
// fresh green, the dry end a green-gold, both a little darker, as grass under a jungle's shade and rain is; the tufts' and
// the ground's ends as GRASS_TINT_* and GRASS_GROUND_* in grass.js)
export const GRASS_LUSH = { tint: { gold: [0.34, 0.33, 0.13], green: [0.2, 0.3, 0.1] }, ground: { gold: [0.42, 0.42, 0.2], green: [0.22, 0.34, 0.14] } };   // (the grass's share on dry sand; the tufts' colour drawn down to the dry olive of his photo)
export const LAND_FS_COLOUR = c4(landFS(ALB_SOFT + HARD, HARD_U + C4_U));
// THE SKY BEHIND (with "Sky"): the baked picture of the Sky Lab's sky, looked up by each pixel's direction; under the
// horizon a band of far mesas and plain in the haze's blue, their tops flat, at uneven heights, standing on the line
// where the far plain meets the sky (lowered by how high the eye is over the plain).
const SKYBG_FS = HEADER + NOISE + `
uniform sampler2D uSkyEq, uHorizon; uniform mat4 uInv; uniform vec2 uRes; uniform float uMesas, uDip; out vec4 o;
void main() {
  vec4 w = uInv * vec4(gl_FragCoord.xy / uRes * 2.0 - 1.0, 1.0, 1.0); vec3 d = normalize(w.xyz / w.w);
  float u = atan(d.z, d.x) / 6.2831853 + 0.5, e = degrees(asin(clamp(d.y, -1.0, 1.0)));
  vec3 c = texture(uSkyEq, vec2(u, 0.5 - e / 180.0)).rgb;
  if (uMesas > 0.0) {
    float az = u * 360.0, n1 = gnoise(vec2(az / 9.0, 1.3), 811u), n2 = gnoise(vec2(az / 3.1, 4.7), 812u), n3 = gnoise(vec2(az / 23.0, 2.1), 813u);
    float top = 0.06 + 0.22 * smoothstep(-0.4, 0.5, n3 + 0.3 * n2) + 0.55 * smoothstep(0.18, 0.24, n1 + 0.25 * n3) * (0.6 + 0.4 * n3) + 0.3 * smoothstep(0.32, 0.36, n2) - uDip;
    float px = 0.7 * fwidth(e) + 0.003, m = 1.0 - smoothstep(top - px, top + px, e);
    vec3 hz = texture(uHorizon, vec2(u, 0.5)).rgb * vec3(0.78, 0.85, 0.98);
    c = mix(c, hz * (0.97 + 0.03 * n2), m * uMesas);
  }
  o = vec4(c, 1.0);
}`;
// THE FAR PLAIN (with "Far plain"): flat ground from the edge of the land out to 80 km at the height of the land's own
// edge, in the floor's colour with broad patches of scrub and bare sand, lit by the same sun and sky, fading into the
// haze; the block's sides end at it.
const FAR_VS = HEADER + `
uniform sampler2D uLand; uniform float uL, uR, uY, uM, uExag, uSeaOn; uniform int uSide, uPart; uniform mat4 uVP; out vec3 vP;
void main() {
  // (one side of the land: a strip whose inner edge is the land's own outermost row, point for point, so the plain meets
  // the land with no step and no gap; its outer edge the same side of a square 2 x uR across, at the plain's height)
  int i = gl_VertexID / 2, outer = gl_VertexID % 2; float t = float(i) / (uM - 1.0);
  vec2 uv = uSide == 0 ? vec2(t, 0.0) : uSide == 1 ? vec2(1.0, t) : uSide == 2 ? vec2(1.0 - t, 1.0) : vec2(0.0, 1.0 - t);
  vec2 inner = (uv - 0.5) * uL;
  int n = textureSize(uLand, 0).x; vec4 l = texelFetch(uLand, clamp(ivec2(uv * float(n)), ivec2(0), ivec2(n - 1)), 0);
  vec2 dir = uSide == 0 ? vec2(0.0, -1.0) : uSide == 1 ? vec2(1.0, 0.0) : uSide == 2 ? vec2(0.0, 1.0) : vec2(-1.0, 0.0);
  vec2 far = (uv - 0.5) * 2.0 * uR; far = dir * uR + (far - dir * dot(far, dir));
  // (round an island, EROSION 7: the sea's own level, which the land's water is drawn at, over the sea's bed at the edge)
  float h = uSeaOn > 0.5 ? max((l.r + l.g) * uExag, uY) : (l.r + l.g) * uExag;
  // (EROSION 7: where the land's edge stands high (a mesa or a tableland at the border) the plain does not slope from it
  // over 80 km, which from low down stood up as a dark wall the height of the rock: it comes down at 30 degrees, as a
  // slope of scree would, to the plain's height within a short way of the edge (uPart 0), and the plain runs on flat
  // from there (uPart 1). The foot is pushed out the same way at a corner from both sides, so the two meet.)
  vec2 foot = inner + (uv - 0.5) * 2.0 * abs(h - uY) * 1.73;
  vP = uPart == 0 ? (outer == 1 ? vec3(foot.x, uY, foot.y) : vec3(inner.x, h, inner.y)) : (outer == 1 ? vec3(far.x, uY, far.y) : vec3(foot.x, uY, foot.y));
  gl_Position = uVP * vec4(vP, 1.0);
}`;
export const FAR_FS = HEADER + NOISE + `
uniform sampler2D uHorizon, uCloudSh; uniform vec3 uSun, uEye, uSunCol, uFillCol, uFloorAlb, uSky; uniform float uExposure, uFarHaze, uCloudShOn, uSat, uScrub, uGrass, uGrassPatch, uSeaOn; in vec3 vP; out vec4 o;
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
vec3 farColour(vec3 d) { return texture(uHorizon, vec2(atan(d.z, d.x) / 6.2831853 + 0.5, 0.5)).rgb * vec3(0.78, 0.85, 0.98); }
void main() {
  float p1 = gnoise(vP.xz / 2300.0, 821u), p2 = gnoise(vP.xz / 610.0, 822u), p3 = gnoise(vP.xz / 170.0, 823u);
  vec3 a = pow(uFloorAlb, vec3(1.0 / 2.2)) * (0.8 + 0.25 * p1 + 0.15 * p2 + 0.08 * p3);
  // (with "Grass": the plain grassy too, as the land's floor is, in broad stretches; lit as standing grass is)
  float gw = clamp(uGrass * (0.3 + 0.4 * smoothstep(-0.2, 0.4, p1 + 0.5 * p2)), 0.0, 0.7);
  // ("Grass colour: patches": green and gold there too, in broad drifts)
  vec3 gcF = uGrassPatch > 0.5 ? mix(vec3(0.52, 0.45, 0.28), vec3(0.38, 0.41, 0.26), smoothstep(-0.25, 0.25, p2 + 0.5 * p3 - 0.2 * p1)) : vec3(0.42, 0.42, 0.30);
  a = mix(a, gcF, gw);
  a = mix(a, vec3(0.30, 0.31, 0.21), clamp(uScrub * (0.18 + 0.3 * smoothstep(-0.1, 0.5, p1 + 0.4 * p2)), 0.0, 0.6));
  vec3 base = pow(a, vec3(2.2)); vec3 s = normalize(uSun);
  float cs = 0.0; for (int k = 0; k < 7; k++) { float a = float(k) * 0.8975979; cs += texture(uCloudSh, vP.xz / 24000.0 + 0.5 + (k == 0 ? vec2(0.0) : vec2(cos(a), sin(a)) * 0.0105)).r; }
  cs = mix(1.0, cs / 7.0, uCloudShOn);
  // (lit by its own slope, EROSION 7: flat on the plain as before, the scree slope down from a high edge lit and shaded
  // as the ground is, not one flat grey)
  vec3 fn = normalize(cross(dFdx(vP), dFdy(vP))); if (fn.y < 0.0) fn = -fn; float sd = max(dot(fn, s), 0.0);
  vec3 col = tone(base * (uSunCol * (sd + gw * max(0.0, 0.5 * length(s.xz) + 0.25 * s.y - s.y)) * cs * 1.3 + uFillCol * (0.25 + 0.15 * fn.y) + vec3(0.22, 0.14, 0.08) * 0.35 * 0.3) * uExposure);
  // (THE SEA round an island, EROSION 7: deep water in the colours the land's own sea is drawn in, the sky in it at a
  // low angle, the sun's glint, so it runs on from the island's water with no seam, out to the horizon)
  if (uSeaOn > 0.5) { vec3 v = normalize(uEye - vP), hv = normalize(v + s);
    float ripple = 0.5 + 0.5 * gnoise(vP.xz / 9.0, 824u), spec = pow(max(hv.y, 0.0), 120.0) * 0.8 * (0.6 + 0.8 * ripple), fres = 0.04 + 0.5 * pow(1.0 - max(v.y, 0.0), 5.0);
    col = mix(vec3(0.05, 0.20, 0.38), uSky, fres) + spec; }
  float dist = length(uEye - vP), hzF = 1.0 - exp(-dist / mix(60000.0, 7000.0, uFarHaze));
  col = mix(col, farColour(vP - uEye), hzF);
  if (uSat != 1.0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;
// THE ROUGH ROCK ("Rough rock", Light): real relief on steep faces, which a height map drawn at its cells cannot hold.
// Over every steep triangle of the land's mesh near the camera a finer mesh is drawn: the triangle cut into level strips
// (cliffStrips below), and each of their points pushed OUT along the face's own direction by a rock shape made from what
// the land knows there: its level beds (each bed of each column stands proud by its own amount, some one with the bed
// under it, a fifth of them fallen away: ledges with square lips, the bed under cut back, so real small overhangs), its
// columns between the joints (each set in or out: corners), and a cleft where two columns meet that wanders, widens and
// pinches up the face. Nothing is pushed in, so the land's own mesh is always behind it: no holes. The push is by where
// a point is in the world, so nothing swims; it fades to nothing at the far edge of its reach, where the bed shading
// (the same beds) carries the look.
const CLIFF_VS = HEADER + NOISE + `
layout(location = 0) in vec4 iB0; layout(location = 1) in vec4 iB1; layout(location = 2) in vec4 iT0; layout(location = 3) in vec4 iT1;
uniform sampler2D uNrm, uCover; uniform float uL, uExag, uRough, uBedBlock, uNear, uFineH, uMoss; uniform vec3 uEye; uniform mat4 uVP;
out vec2 vUv; out float vH; out float vWater; out vec3 vPos;
float proud(ivec2 col, float k) {
  int ki = int(floor(k + 0.5)); if (hash1(col, 748u) < 0.4) ki = ki - (ki & 1);          // (some columns in beds twice as thick)
  if (hash1(col + ivec2(ki * 7, ki * 13), 741u) < 0.45) ki -= 1;
  return hash1(col + ivec2(ki * 7, ki * 13), 742u) < 0.22 ? 0.0 : 0.3 + 0.7 * hash1(col + ivec2(ki * 5, ki * 11), 743u);
}
void main() {
  // (a strip's four points: x, y, z in metres, and the bed each belongs to; between two beds, how far across the joint)
  vec4 P = gl_VertexID == 0 ? iB0 : gl_VertexID == 1 ? iB1 : gl_VertexID == 2 ? iT0 : iT1;
  vec2 uv = P.xz / uL + 0.5; vec3 n = normalize(texture(uNrm, uv).xyz * 2.0 - 1.0);
  float hl = length(n.xz), wS = 1.0 - smoothstep(0.45, 0.62, n.y), wD = 1.0 - smoothstep(0.7 * uNear, uNear, distance(uEye, vec3(P.x, P.y * uExag, P.z)));
  vec2 o = hl > 1e-4 ? n.xz / hl : vec2(0.0); float d = 0.0;
  if (wS * wD > 0.0 && hl > 1e-4) {
    vec2 pw = P.xz + 0.9 * vec2(gnoise(vec2(P.y / 7.0, 3.1), 745u), gnoise(vec2(P.y / 7.0, 7.7), 746u));
    vec2 q = pw / uBedBlock; ivec2 col = ivec2(floor(q)); vec2 fq = fract(q);
    float e = min(min(fq.x, 1.0 - fq.x), min(fq.y, 1.0 - fq.y)) * uBedBlock;
    float cw = 1.2 * max(0.0, 0.2 + 0.9 * gnoise(vec2(P.y / 12.0, float(col.x * 31 + col.y * 17)), 747u));
    float cleft = cw > 0.02 ? smoothstep(0.0, max(cw, uFineH), e) : 1.0;
    float k0 = floor(P.w), kf = P.w - k0;
    d = uRough * cleft * (0.35 + 0.65 * hash1(col, 744u)) * mix(proud(col, k0), proud(col, k0 + 1.0), kf);
    // (under the green of a forest patch the ledges are hidden: the rock lies nearly flat there)
    if (uMoss > 0.0) d *= 1.0 - 0.85 * uMoss * smoothstep(0.4, 0.62, textureLod(uCover, uv, 0.0).r);
  }
  // (always clear of the land's own sheet behind it, which showed through as a second surface where the two lay together)
  vec3 W = P.xyz + vec3(o.x, 0.0, o.y) * (d * wS * wD + 0.35 * wS * wD + 0.03 * wS);
  vUv = uv; vH = P.y; vWater = -1.0;
  vPos = vec3(W.x, W.y * uExag, W.z);
  gl_Position = uVP * vec4(vPos, 1.0);
}`;
// THE STRIPS of one tile of the land's mesh (T cells a side from cell i0, j0): every steep triangle (cut first into 4^P
// smaller ones) sliced by level planes: just under and just over every bed joint (so a ledge's lip is square), and rows
// between. Every point of a strip lies on an edge of its triangle at a level, or is a corner: two triangles that share
// an edge put the same points on it, so the strips meet without a gap. 16 numbers a strip: its two lower points and its
// two upper, each x, y, z and its bed (a whole number inside a bed; in the 2*D metres of a joint, the way across it).
export function cliffStrips(hgt, n, m, L, i0, j0, T, bed, P = 0, mids = [0.5], steepest = 0.74, floor = -1e9, snap = 0, uneven = 0) {
  const out = [], D = Math.min(0.08, bed * 0.02), W = T + 1, vh = new Float32Array(W * W);
  const H = (x, y) => hgt[Math.max(0, Math.min(n - 1, y)) * n + Math.max(0, Math.min(n - 1, x))];
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const qx = (i0 + i) / (m - 1) * n - 0.5, qy = (j0 + j) / (m - 1) * n - 0.5, bx = Math.floor(qx), by = Math.floor(qy), fx = qx - bx, fy = qy - by;
    vh[j * W + i] = (H(bx, by) * (1 - fx) + H(bx + 1, by) * fx) * (1 - fy) + (H(bx, by + 1) * (1 - fx) + H(bx + 1, by + 1) * fx) * fy;
    // (square rims, as the land's own mesh takes them: see uSnap in LAND_VS)
    if (snap > 0) { const h0 = H(bx, by), h1 = H(bx + 1, by), h2 = H(bx, by + 1), h3 = H(bx + 1, by + 1), mx = Math.max(h0, h1, h2, h3), d = mx - Math.min(h0, h1, h2, h3), t = Math.min(1, Math.max(0, (d - 20) / 25)); vh[j * W + i] += (mx - vh[j * W + i]) * snap * t * t * (3 - 2 * t); }
  }
  // ("Uneven beds": the beds' feet at bedFoot(k), no two alike; 0: every bed `bed` thick, worked out as it always was)
  const foot = (k) => bedFoot(k, bed, uneven);
  const bedIn = (y) => { let k = Math.floor(y / bed); if (y < foot(k)) k--; else if (y >= foot(k + 1)) k++; return k; };
  const bedOf = !uneven ? (y) => { const k = Math.round(y / bed), dy = y - k * bed; return Math.abs(dy) <= D ? k - 1 + (dy + D) / (2 * D) : Math.floor(y / bed); }
    : (y) => { const k = bedIn(y), d0 = y - foot(k), d1 = y - foot(k + 1); return d0 <= D ? k - 1 + (d0 + D) / (2 * D) : -d1 <= D ? k + (d1 + D) / (2 * D) : k; };
  const pt = (i, j) => { const y = vh[j * W + i]; return [((i0 + i) / (m - 1) - 0.5) * L, y, ((j0 + j) / (m - 1) - 0.5) * L, bedOf(y)]; };
  const mid = (a, b) => { const y = (a[1] + b[1]) / 2; return [(a[0] + b[0]) / 2, y, (a[2] + b[2]) / 2, bedOf(y)]; };
  const at = (a, b, y, w) => { const t = (y - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t, w]; };
  const put = (a, b, c, d) => { out.push(a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3], c[0], c[1], c[2], c[3], d[0], d[1], d[2], d[3]); };
  const slice = (A, B, C) => {
    let v0 = A, v1 = B, v2 = C, t;
    if (v0[1] > v1[1]) { t = v0; v0 = v1; v1 = t; } if (v1[1] > v2[1]) { t = v1; v1 = v2; v2 = t; } if (v0[1] > v1[1]) { t = v0; v0 = v1; v1 = t; }
    if (v2[1] - v0[1] < 1e-4) return;
    const lv = [];
    if (!uneven) for (let k = Math.floor(v0[1] / bed) - 1; k * bed - D < v2[1]; k++) {
      const base = k * bed, add = (y, w) => { if (y > v0[1] + 1e-5 && y < v2[1] - 1e-5) lv.push([y, w]); };
      add(base - D, k - 1); add(base + D, k); for (const f of mids) add(base + f * bed, k);
    }
    else for (let k = Math.floor(v0[1] / bed) - 2; foot(k) - D < v2[1]; k++) {
      const base = foot(k), th = foot(k + 1) - base, add = (y, w) => { if (y > v0[1] + 1e-5 && y < v2[1] - 1e-5) lv.push([y, w]); };
      add(base - D, k - 1); add(base + D, k); for (const f of mids) { if (base + f * th < foot(k + 1) - D) add(base + f * th, k); }
    }
    const long = (y, w) => at(v0, v2, y, w), short = (y, w) => (y <= v1[1] ? (v1[1] - v0[1] > 1e-6 ? at(v0, v1, y, w) : v1) : (v2[1] - v1[1] > 1e-6 ? at(v1, v2, y, w) : v1));
    let la = v0, sa = v0, ya = v0[1];
    for (let s = 0; s <= lv.length; s++) {
      const end = s === lv.length, yb = end ? v2[1] : lv[s][0], lb = end ? v2 : long(yb, lv[s][1]), sb = end ? v2 : short(yb, lv[s][1]);
      // (the strip that holds the triangle's middle corner: a three-cornered piece up to it, then the rest)
      if (ya < v1[1] - 1e-6 && yb > v1[1] + 1e-6) { put(la, sa, v1, v1); put(la, v1, lb, sb); } else put(la, sa, lb, sb);
      la = lb; sa = sb; ya = yb;
    }
  };
  const sub = (A, B, C, p) => { if (!p) return slice(A, B, C); const ab = mid(A, B), bc = mid(B, C), ca = mid(C, A); sub(A, ab, ca, p - 1); sub(ab, B, bc, p - 1); sub(ca, bc, C, p - 1); sub(ab, bc, ca, p - 1); };
  const tri = (A, B, C) => {
    if (Math.max(A[1], B[1], C[1]) < floor) return;
    const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], wx = C[0] - A[0], wy = C[1] - A[1], wz = C[2] - A[2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, len = Math.hypot(nx, ny, nz);
    if (len > 0 && Math.abs(ny) / len < steepest) sub(A, B, C, P);
  };
  for (let j = 0; j < T; j++) for (let i = 0; i < T; i++) {
    if (i0 + i >= m - 1 || j0 + j >= m - 1) continue;
    const a = pt(i, j), b = pt(i + 1, j), c = pt(i, j + 1), d = pt(i + 1, j + 1);
    tri(a, c, b); tri(b, c, d);
  }
  return new Float32Array(out);
}
// (how fine: the triangles first cut in 4^P, the rows inside a bed, how far from the camera it reaches, the most strips kept)
export const ROUGH_FINE = { coarse: { P: 0, mids: [], near: 500, most: 500000 }, normal: { P: 0, mids: [0.5], near: 800, most: 1200000 }, fine: { P: 1, mids: [0.25, 0.5, 0.75], near: 900, most: 2400000 } };

// the block's sides: a strip down from the land's edge, cut through the rock bands
const SIDE_VS = HEADER + `
uniform sampler2D uLand; uniform float uM, uL, uExag, uFloor; uniform int uSide; uniform mat4 uVP;
out float vZ; out vec3 vN; out float vTop;
void main() {
  int M = int(uM), k = gl_VertexID >> 1, top = 1 - (gl_VertexID & 1);
  float t = float(k) / (uM - 1.0);
  vec2 uv = uSide == 0 ? vec2(t, 0.0) : uSide == 1 ? vec2(1.0, t) : uSide == 2 ? vec2(1.0 - t, 1.0) : vec2(0.0, 1.0 - t);
  vN = uSide == 0 ? vec3(0, 0, -1) : uSide == 1 ? vec3(1, 0, 0) : uSide == 2 ? vec3(0, 0, 1) : vec3(-1, 0, 0);
  int n = textureSize(uLand, 0).x; ivec2 c = clamp(ivec2(uv * float(n)), ivec2(0), ivec2(n - 1));
  vec4 l = texelFetch(uLand, c, 0); float h = l.r + l.g;
  float y = top == 1 ? h : uFloor;
  vZ = y; vTop = h - y;
  gl_Position = uVP * vec4((uv.x - 0.5) * uL, y * uExag, (uv.y - 0.5) * uL, 1.0);
}`;
const SIDE_FS = HEADER + `
uniform sampler2D uLutC; uniform vec2 uLutZ; uniform vec3 uSun; uniform int uStrata; uniform float uSat;
in float vZ; in vec3 vN; in float vTop;
out vec4 o;
void main() {
  vec3 c = uStrata == 1 ? texture(uLutC, vec2(clamp((vZ - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb * 0.62 : vec3(0.36, 0.31, 0.27);
  c *= 0.92 + 0.08 * sin(vZ * 0.9);
  float l = 0.55 + 0.45 * max(dot(vN, normalize(uSun)), 0.0);
  vec3 col = c * l;
  // (colour strength, Light: 1 as it is, lower greyer, higher richer)
  if (uSat != 1.0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;
const SKY_FS = HEADER + `
uniform vec3 uTop, uLow; uniform float uH; out vec4 o;
void main() { float t = gl_FragCoord.y / uH; o = vec4(mix(uLow, uTop, smoothstep(0.0, 1.0, t)), 1.0); }`;

// THE BOULDERS: a small set of rock shapes made in code (ROCK_SHAPES of them: slabs and lumps), each
// drawn once for all its boulders (instanced: one draw a shape), every copy scaled, turned, tipped and tinted on its own,
// sat a little sunk into the ground, the colour of the band it broke off, lit by the baked sun and sky where it lies.
export const ROCK_SHAPES = 8;
const ROCK_VS = HEADER + `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 iA;     // x m, z m, size m, the height it broke off at m
layout(location = 2) in float iB;    // its random number
layout(location = 3) in vec3 aNrm;
uniform sampler2D uLand, uRockf, uLutC, uLgt; uniform vec2 uLutZ; uniform float uL, uExag, uBlocky; uniform mat4 uVP;
` + ROCK_TONE + `
out vec3 vW; out vec3 vCol; out vec2 vSky; out vec3 vN; out float vUp;
void main() {
  float sd = iB, size = iA.z;
  // (this copy's own proportions, turn about the up axis and a little tip)
  vec3 sc = vec3(0.85 + 0.3 * fract(sd * 0.37), 0.85 + 0.3 * fract(sd * 0.53), 0.85 + 0.3 * fract(sd * 0.71));
  // ("Broken blocks": each stands taller, tipped further, less of it buried; at 0 every number is as it was)
  sc.y *= 1.0 + uBlocky * (0.5 + 1.1 * fract(sd * 0.91));
  vec3 p = aPos * sc, nn = aNrm / sc;
  float a = sd * 6.2831, ca = cos(a), sa = sin(a);
  p = vec3(ca * p.x - sa * p.z, p.y, sa * p.x + ca * p.z); nn = vec3(ca * nn.x - sa * nn.z, nn.y, sa * nn.x + ca * nn.z);
  float t = (fract(sd * 2.31) - 0.5) * (0.4 + 0.5 * uBlocky), ct = cos(t), st = sin(t);
  p = vec3(p.x, ct * p.y - st * p.z, st * p.y + ct * p.z) * size * 0.5; nn = vec3(nn.x, ct * nn.y - st * nn.z, st * nn.y + ct * nn.z);
  vN = normalize(nn); vUp = aPos.y;
  vec2 uv = iA.xy / uL + 0.5;
  int n = textureSize(uLand, 0).x; vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
  vec4 l00 = texelFetch(uLand, clamp(b, ivec2(0), hi), 0), l10 = texelFetch(uLand, clamp(b + ivec2(1, 0), ivec2(0), hi), 0);
  vec4 l01 = texelFetch(uLand, clamp(b + ivec2(0, 1), ivec2(0), hi), 0), l11 = texelFetch(uLand, clamp(b + ivec2(1, 1), ivec2(0), hi), 0);
  float h = mix(mix(l00.r + l00.g, l10.r + l10.g, f.x), mix(l01.r + l01.g, l11.r + l11.g, f.x), f.y);
  float off = texelFetch(uRockf, clamp(b, ivec2(0), hi), 0).r;
  // (tinted on its own: lighter or darker, a little warmer or cooler)
  vec3 tint = vec3(1.0 + 0.05 * (fract(sd * 3.7) - 0.5), 1.0, 1.0 - 0.06 * (fract(sd * 3.7) - 0.5)) * (0.82 + 0.2 * fract(sd * 1.93));
  vCol = texture(uLutC, vec2(clamp((iA.w + off - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb * tint * rockTone(texture(uLgt, uv).b);
  vSky = texture(uLgt, uv).rg;
  vW = vec3(iA.x + p.x, h * uExag + p.y - size * (0.3 - 0.12 * uBlocky), iA.y + p.z);   // (a third of it buried)
  gl_Position = uVP * vec4(vW, 1.0);
}`;
const ROCK_FS = HEADER + `
uniform vec3 uSun, uEye, uSky; uniform float uL, uExposure, uFacet, uWarm, uSat, uBlocky;
in vec3 vW; in vec3 vCol; in vec2 vSky; in vec3 vN; in float vUp;
out vec4 o;
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
void main() {
  // (slabs broken along the bedding shaded by their facets, a lit top and dark sides; lumps smooth)
  vec3 fn = normalize(cross(dFdx(vW), dFdy(vW))); if (dot(fn, uEye - vW) < 0.0) fn = -fn;
  vec3 nrm = normalize(mix(normalize(vN), fn, uFacet));
  float diff = max(dot(nrm, normalize(uSun)), 0.0);
  // (darker toward the ground: the stone's own shade where it meets the rubble)
  vec3 base = pow(vCol * 0.82, vec3(2.2)) * mix(0.3 + 0.4 * uBlocky, 1.0, smoothstep(-0.6, 0.4, vUp)) * (1.0 + 0.5 * uBlocky);
  // (the warm light of round 2, or round 1's)
  vec3 col = uWarm > 0.5 ? tone(base * (vec3(1.0, 0.9, 0.78) * diff * vSky.r * 1.3 + vec3(0.46, 0.56, 0.80) * (0.55 + 0.45 * nrm.y) * pow(vSky.g, 1.4) * 0.40) * uExposure)
                         : tone(base * (vec3(1.0, 0.94, 0.84) * diff * vSky.r * 1.25 + vec3(0.50, 0.58, 0.74) * (0.55 + 0.45 * nrm.y) * pow(vSky.g, 1.7) * 0.36) * uExposure);
  float dist = length(uEye - vW), hzF = 1.0 - exp(-max(0.0, dist - uL * (uWarm > 0.5 ? 0.4 : 0.9)) / (uL * (uWarm > 0.5 ? 2.0 : 2.5)));
  col = uWarm > 0.5 ? mix(col, vec3(0.68, 0.70, 0.86), 0.7 * hzF) : mix(col, vec3(0.70, 0.77, 0.86), 0.75 * hzF);
  // (colour strength, Light: 1 as it is, lower greyer, higher richer)
  if (uSat != 1.0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;
// THE ROCK SHAPES: a ball of 162 corners (an icosahedron split twice), then made into stones of two kinds, as fallen rock
// is: SLABS broken along the bedding (flattened, cut flat top and bottom and across a few sides: tabular blocks with
// broken edges) and LUMPS weathered round (squashed and bulged a little, one or two shallow flats). Shaded smooth (each
// corner's normal the mean of its faces'), not as facets. Made once, the same every time.
export function rockShapes(count = ROCK_SHAPES) {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map((p) => { const l = Math.hypot(...p); return p.map((x) => x / l); });
  let f = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let pass = 0; pass < 2; pass++) {
    const mid = new Map(), m = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (!mid.has(k)) { const p = v[a].map((x, i) => (x + v[b][i]) / 2), l = Math.hypot(...p); v.push(p.map((x) => x / l)); mid.set(k, v.length - 1); } return mid.get(k); };
    f = f.flatMap(([a, b, c]) => { const ab = m(a, b), bc = m(b, c), ca = m(c, a); return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]]; });
  }
  const idx = new Uint16Array(f.flat());
  let seed = 11;
  const R = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const unitH = () => { const a = R() * Math.PI * 2, z = (R() - 0.5) * 0.5, r = Math.sqrt(1 - z * z); return [r * Math.cos(a), z, r * Math.sin(a)]; };
  const shapes = [];
  for (let s = 0; s < count; s++) {
    const kind = s % 2 === 0 ? 'slab' : 'lump';
    const stretch = kind === 'slab' ? [1.15 + 0.3 * R(), 0.38 + 0.18 * R(), 0.85 + 0.3 * R()] : [1.0 + 0.15 * R(), 0.62 + 0.2 * R(), 0.85 + 0.2 * R()];
    const cuts = [];
    if (kind === 'slab') {
      cuts.push([[0, 1, 0], 0.28 + 0.08 * R()], [[0, -1, 0], 0.26 + 0.08 * R()]);
      for (let k = 0; k < 3 + Math.floor(R() * 3); k++) cuts.push([unitH(), 0.62 + 0.25 * R()]);
    } else for (let k = 0; k < 2; k++) cuts.push([unitH(), 0.82 + 0.1 * R()]);
    const bulge = [R() * 6, R() * 6, R() * 6];
    const pos = v.map((p) => {
      const b = kind === 'lump' ? 1 + 0.12 * Math.sin(p[0] * 2.3 + bulge[0]) * Math.sin(p[1] * 2.1 + bulge[1]) * Math.sin(p[2] * 2.7 + bulge[2]) : 1;
      let q = p.map((x, i) => x * stretch[i] * b);
      for (const [n, d] of cuts) { const over = q[0] * n[0] + q[1] * n[1] + q[2] * n[2] - d; if (over > 0) q = q.map((x, i) => x - n[i] * over); }
      return q;
    });
    const big = Math.max(...pos.map((q) => Math.hypot(...q)));
    const P = pos.map((q) => q.map((x) => x / big)), nrm = P.map(() => [0, 0, 0]);
    for (const [a, b, c] of f) {
      const u = P[b].map((x, i) => x - P[a][i]), w = P[c].map((x, i) => x - P[a][i]);
      const fn = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
      for (const k of [a, b, c]) for (let i = 0; i < 3; i++) nrm[k][i] += fn[i];
    }
    shapes.push({ kind, pos: new Float32Array(P.flat()), nrm: new Float32Array(nrm.flatMap((n) => { const l = Math.hypot(...n) || 1; return n.map((x) => x / l); })), idx });
  }
  return shapes;
}

// THE TREES: a few tree shapes made in code (pines: two stacked cones; junipers: a squat lumpy crown; bushes), each
// drawn once for all its copies (instanced, one draw a shape), every copy sized, turned and tinted on its own, standing
// on the ground, dark green, lit by the baked sun and sky where it stands. The lab still needs nothing outside itself.
export const TREE_SHAPES = 3;
const TREE_VS = HEADER + `
layout(location = 0) in vec3 aPos;
layout(location = 1) in vec4 iA;     // x m, z m, height m, its random number
layout(location = 3) in vec3 aNrm;
uniform sampler2D uLand, uLgt; uniform float uL, uExag; uniform mat4 uVP;
out vec3 vW; out vec3 vN; out vec3 vCol; out vec2 vSky; out float vUp;
void main() {
  float sd = iA.w, hgt = iA.z;
  float a = sd * 6.2831, ca = cos(a), sa = sin(a), wd = 0.85 + 0.35 * fract(sd * 0.71);
  vec3 p = vec3(aPos.x * wd, aPos.y, aPos.z * wd), nn = vec3(aNrm.x / wd, aNrm.y, aNrm.z / wd);
  p = vec3(ca * p.x - sa * p.z, p.y, sa * p.x + ca * p.z); nn = vec3(ca * nn.x - sa * nn.z, nn.y, sa * nn.x + ca * nn.z);
  vN = normalize(nn); vUp = aPos.y;
  vec2 uv = iA.xy / uL + 0.5;
  int n = textureSize(uLand, 0).x; vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
  vec4 l00 = texelFetch(uLand, clamp(b, ivec2(0), hi), 0), l10 = texelFetch(uLand, clamp(b + ivec2(1, 0), ivec2(0), hi), 0);
  vec4 l01 = texelFetch(uLand, clamp(b + ivec2(0, 1), ivec2(0), hi), 0), l11 = texelFetch(uLand, clamp(b + ivec2(1, 1), ivec2(0), hi), 0);
  float h = mix(mix(l00.r + l00.g, l10.r + l10.g, f.x), mix(l01.r + l01.g, l11.r + l11.g, f.x), f.y);
  vCol = mix(vec3(0.07, 0.12, 0.06), vec3(0.14, 0.20, 0.09), fract(sd * 1.37)) * (0.85 + 0.3 * fract(sd * 2.71));
  vSky = texture(uLgt, uv).rg;
  vW = vec3(iA.x, h * uExag, iA.y) + p * hgt;
  gl_Position = uVP * vec4(vW, 1.0);
}`;
const TREE_FS = HEADER + `
uniform vec3 uSun, uEye, uSky, uHaze; uniform float uL, uExposure, uSat;
in vec3 vW; in vec3 vN; in vec3 vCol; in vec2 vSky; in float vUp;
out vec4 o;
vec3 tone(vec3 c) { c = c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14); return pow(clamp(c, 0.0, 1.0), vec3(1.0 / 2.2)); }
void main() {
  vec3 nrm = normalize(vN);
  float diff = max(dot(nrm, normalize(uSun)), 0.0);
  vec3 base = vCol * mix(0.45, 1.0, clamp(vUp * 1.4, 0.0, 1.0));   // (darker low in the crown)
  vec3 col = tone(base * (vec3(1.0, 0.9, 0.75) * diff * vSky.r * 1.3 + vec3(0.5, 0.58, 0.74) * pow(vSky.g, 1.3) * 0.45) * uExposure);
  float dist = length(uEye - vW), hzF = 1.0 - exp(-max(0.0, dist - uL * 0.4) / (uL * 2.0));
  col = mix(col, uHaze, 0.7 * hzF);
  // (colour strength, Light: 1 as it is, lower greyer, higher richer)
  if (uSat != 1.0) col = clamp(mix(vec3(dot(col, vec3(0.299, 0.587, 0.114))), col, uSat), 0.0, 1.0);
  o = vec4(col, 1.0);
}`;
export function treeShapes() {
  const shapes = [];
  const cone = (r0, y0, y1, seg, out) => { for (let k = 0; k < seg; k++) { const a0 = k / seg * Math.PI * 2, a1 = (k + 1) / seg * Math.PI * 2; out.push([[Math.cos(a0) * r0, y0, Math.sin(a0) * r0], [0, y1, 0], [Math.cos(a1) * r0, y0, Math.sin(a1) * r0]], [[Math.cos(a0) * r0, y0, Math.sin(a0) * r0], [Math.cos(a1) * r0, y0, Math.sin(a1) * r0], [0, y0, 0]]); } };
  // pine: two stacked cones over a short bare stem; juniper: a squat lumpy dome; bush: a low dome
  const pine = []; cone(0.36, 0.12, 0.72, 9, pine); cone(0.26, 0.45, 1.0, 9, pine);
  const dome = (rx, ry, y0, lump, seg = 10, ring = 5) => { const t = []; let sd = 3;
    const R = () => { sd = (sd * 1664525 + 1013904223) >>> 0; return sd / 4294967296; };
    const P = []; for (let i = 0; i <= ring; i++) { const row = []; const th = i / ring * Math.PI / 2; for (let k = 0; k < seg; k++) { const a = k / seg * Math.PI * 2, l = 1 + lump * (R() - 0.5); row.push([Math.cos(a) * Math.cos(th) * rx * l, y0 + Math.sin(th) * ry * l, Math.sin(a) * Math.cos(th) * rx * l]); } P.push(row); }
    for (let i = 0; i < ring; i++) for (let k = 0; k < seg; k++) { const a = P[i][k], b = P[i][(k + 1) % seg], c = P[i + 1][k], d = P[i + 1][(k + 1) % seg]; t.push([a, c, b], [b, c, d]); }
    return t; };
  for (const tris of [pine, dome(0.45, 0.75, 0.05, 0.35), dome(0.5, 0.45, 0.0, 0.3)]) {
    const pos = [], nrm = [];
    for (const [a, b, c] of tris) {
      const u = b.map((x, i) => x - a[i]), w = c.map((x, i) => x - a[i]);
      let n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; const l = Math.hypot(...n) || 1; n = n.map((x) => x / l);
      if (n[1] < -0.2) n = n.map((x) => -x);
      for (const p of [a, b, c]) { pos.push(...p); nrm.push(...n); }
    }
    shapes.push({ pos: new Float32Array(pos), nrm: new Float32Array(nrm), count: pos.length / 3 });
  }
  return shapes;
}

export function makeView(G) {
  const gl = G.gl;
  const landHard = G.prog(LAND_FS, LAND_VS), landSoft = G.prog(LAND_FS_SOFT, LAND_VS), landHardF = G.prog(LAND_FS_FACET, LAND_VS), landSoftF = G.prog(LAND_FS_SOFT_FACET, LAND_VS), cliffHard = G.prog(LAND_FS_FACET, CLIFF_VS), cliffSoft = G.prog(LAND_FS_SOFT_FACET, CLIFF_VS), side = G.prog(SIDE_FS, SIDE_VS), sky = G.prog(SKY_FS), rock = G.prog(ROCK_FS, ROCK_VS);
  // (the boulders' buffers: each shape's corners and faces, and its own list of copies, filled again when the list changes)
  const shapes = rockShapes().map((sh) => {
    const vao = gl.createVertexArray(), pos = gl.createBuffer(), idx = gl.createBuffer(), inst = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, sh.pos, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    const nb = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, sh.nrm, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(2, 1);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sh.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return { vao, inst, faces: sh.idx.length, count: 0 };
  });
  // (the trees' buffers: each shape's triangles, and its own list of copies)
  const tprog = G.prog(TREE_FS, TREE_VS);
  const tshapes = treeShapes().map((sh) => {
    const vao = gl.createVertexArray(), pos = gl.createBuffer(), nb = gl.createBuffer(), inst = gl.createBuffer();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, pos); gl.bufferData(gl.ARRAY_BUFFER, sh.pos, gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, nb); gl.bufferData(gl.ARRAY_BUFFER, sh.nrm, gl.STATIC_DRAW); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, inst); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 16, 0); gl.vertexAttribDivisor(1, 1);
    gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, null);
    return { vao, inst, verts: sh.count, count: 0 };
  });
  let treesOf = null;
  function trees(list) {
    if (list === treesOf) return;
    treesOf = list; const n = list ? list.length / 4 : 0, per = tshapes.map(() => []);
    for (let i = 0; i < n; i++) { const r = list[i * 4 + 3]; per[Math.floor(r) % tshapes.length].push(list[i * 4], list[i * 4 + 1], list[i * 4 + 2], r); }
    tshapes.forEach((sh, k) => { sh.count = per[k].length / 4; gl.bindBuffer(gl.ARRAY_BUFFER, sh.inst); gl.bufferData(gl.ARRAY_BUFFER, sh.count ? new Float32Array(per[k]) : new Float32Array(4), gl.DYNAMIC_DRAW); });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  let rocksOf = null, rockCount = 0;
  function boulders(list, blocky) {
    if (list === rocksOf) return;
    rocksOf = list; rockCount = list ? list.length / 5 : 0;
    // (each boulder to the shape its random number picks)
    const per = shapes.map(() => []);
    for (let i = 0; i < rockCount; i++) { const r = list[i * 5 + 4]; per[blocky ? (Math.floor(r) % (shapes.length >> 1)) * 2 : Math.floor(r) % shapes.length].push(list[i * 5], list[i * 5 + 1], list[i * 5 + 2], list[i * 5 + 3], r); }
    shapes.forEach((sh, k) => { sh.count = per[k].length / 5; gl.bindBuffer(gl.ARRAY_BUFFER, sh.inst); gl.bufferData(gl.ARRAY_BUFFER, sh.count ? new Float32Array(per[k]) : new Float32Array(5), gl.DYNAMIC_DRAW); });
    gl.bindBuffer(gl.ARRAY_BUFFER, null);
  }
  let M = 0, ibo = null, count = 0;
  function grid(m) {
    if (m === M) return;
    M = m; if (ibo) gl.deleteBuffer(ibo);
    const idx = new Uint32Array((m - 1) * (m - 1) * 6); let k = 0;
    for (let j = 0; j < m - 1; j++) for (let i = 0; i < m - 1; i++) {
      const a = j * m + i, b = a + 1, c = a + m, d = c + 1;
      idx[k++] = a; idx[k++] = c; idx[k++] = b; idx[k++] = b; idx[k++] = c; idx[k++] = d;
    }
    ibo = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
    count = idx.length;
  }
  // (the sky is drawn with its own small routine: the pass helper draws into textures only)
  function drawSky(w, h) {
    gl.useProgram(sky.p);
    gl.uniform3fv(sky.u.uTop.loc, [0.66, 0.75, 0.84]); gl.uniform3fv(sky.u.uLow.loc, [0.83, 0.87, 0.90]); gl.uniform1f(sky.u.uH.loc, h);
    gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function setU(P, U) {
    let unit = 0;
    for (const k in U) {
      const d = P.u[k]; if (!d) continue; const v = U[k];
      if (d.type === gl.SAMPLER_2D) { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, v.t); gl.uniform1i(d.loc, unit++); }
      else if (d.type === gl.FLOAT) gl.uniform1f(d.loc, v);
      else if (d.type === gl.INT) gl.uniform1i(d.loc, v);
      else if (d.type === gl.UNSIGNED_INT) gl.uniform1ui(d.loc, v >>> 0);
      else if (d.type === gl.FLOAT_VEC2) gl.uniform2fv(d.loc, v);
      else if (d.type === gl.FLOAT_VEC3) gl.uniform3fv(d.loc, v);
      else if (d.type === gl.FLOAT_VEC4) gl.uniform4fv(d.loc, v);
      else if (d.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(d.loc, false, v);
    }
  }
  // (the rough rock's tiles: id -> { count, buf, vao }; what they were cut for; how many strips are kept; the last frame's count)
  const cliffTiles = new Map(); let cliffKey = '', cliffKept = 0, roughStats = { on: false, tiles: 0, strips: 0, triangles: 0, pending: 0, kept: 0 };
  let floraMod = null, floraWait = false, floraStats = { on: false, loading: false, trees: 0, triangles: 0, calls: 0 };
  // ("Buttes in colour": its programs made the first time a land asks for them; the land's heights as a half-float
  // picture for the sun's shadow and the hollows; the Sky Lab's baked sky, fetched and made the first time it is asked)
  let C4 = null, hgtTex = null, hgtOf = -1, hgtN = 0, horTex = null, skyMod = null, skyWait = false, skyBake = null, skyKey = '', skyT = 0, skyStats = { on: false, loading: false, bakeMs: 0, bakes: 0 };
  const half = (a) => { const out = new Uint16Array(a.length), f = new Float32Array(1), u = new Uint32Array(f.buffer);
    for (let i = 0; i < a.length; i++) { f[0] = a[i]; const x = u[0], sg = (x >>> 16) & 0x8000, e = ((x >>> 23) & 0xff) - 127 + 15, m = x & 0x7fffff; out[i] = e <= 0 ? sg : e >= 31 ? sg | 0x7c00 : sg | (e << 10) | (m >>> 13); } return out; };
  function colourProgs() { if (!C4) C4 = { land: G.prog(LAND_FS_COLOUR, LAND_VS), cliff: G.prog(LAND_FS_COLOUR, CLIFF_VS), bg: G.prog(SKYBG_FS), far: G.prog(FAR_FS, FAR_VS) }; return C4; }
  function heights(d) {
    if (hgtTex && hgtOf === d.hgtV && hgtN === d.n) return hgtTex;
    if (!hgtTex) hgtTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, hgtTex); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, d.n, d.n, 0, gl.RED, gl.HALF_FLOAT, half(d.hgt)); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.bindTexture(gl.TEXTURE_2D, null); hgtOf = d.hgtV; hgtN = d.n; return hgtTex;
  }
  // (the sky baked again when its settings or the sun change, at most every 0.4 s while a slider is dragged; the light
  // numbers and the horizon's colours kept with it)
  function skyFor(o) {
    const c = o.colour; if (!c.sky) return null;
    if (!skyMod && !skyWait) { skyWait = true; import('./skyview.js?v=1').then((m) => { try { skyMod = m.makeSkyBake(gl, { width: o.phone ? 1024 : 2048 }); } catch (e) { console.error('The sky could not be made: ' + e.message); } skyWait = false; }).catch((e) => { skyWait = false; console.error('The sky could not be loaded: ' + e.message); }); }
    if (!skyMod) return null;
    const key = JSON.stringify([c.skyCloud, c.skyCloudSize, c.skyHaze, o.sunEl, o.sunAz]), now = performance.now();
    if (key !== skyKey && (!skyBake || now - skyT > 400)) {
      const r = skyMod.bake({ skyCloud: c.skyCloud, skyCloudSize: c.skyCloudSize, skyHaze: c.skyHaze, sunEl: o.sunEl, sunAz: o.sunAz });
      if (!horTex) horTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, horTex);
      const hb = new Uint8Array(r.horizon.length / 3 * 4); for (let k = 0; k < r.horizon.length / 3; k++) { for (let i = 0; i < 3; i++) hb[k * 4 + i] = Math.round(255 * r.horizon[k * 3 + i]); hb[k * 4 + 3] = 255; }
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, hb.length / 4, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, hb);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, null);
      // (the sun's and the fill's colour from the sky's light, at the brightness the lab's own light has)
      const L = r.light, mx = Math.max(...L.sunClear, 1e-6), lum = (v) => 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2], fl = Math.max(lum(L.fill), 1e-6);
      skyBake = { tex: r.tex, shadow: r.shadow, sunCol: L.sunClear.map((v) => v / mx), fillCol: L.fill.map((v) => v / fl * 0.556), light: L };
      skyKey = key; skyT = now; skyStats = { on: true, loading: false, bakeMs: r.ms, bakes: skyStats.bakes + 1 };
    }
    if (key !== skyKey) pendingSky = true;
    return skyBake;
  }
  let pendingSky = false, riverWater = null, waterStats = { on: false, drawn: 0 };
  function render(o) {
    const d = o.out; if (!d || !d.land) return;
    const n = d.n, m = Math.min(n, o.meshMax || 1024) + 1;
    grid(m);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    // ("Buttes in colour": its own programs, the land's heights, the sky)
    const c4 = o.colour && d.baked && d.hgt ? o.colour : null; pendingSky = false;
    const SK = c4 ? skyFor(o) : null; skyStats.on = !!(c4 && c4.sky); skyStats.loading = !!(c4 && c4.sky && !SK);
    if (c4) colourProgs();
    if (SK && o.mode === 0 && o.colour.invRot) {
      gl.useProgram(C4.bg.p);
      setU(C4.bg, { uSkyEq: { t: SK.tex }, uHorizon: { t: horTex }, uInv: o.colour.invRot, uRes: [o.w, o.h], uMesas: c4.horizon && c4.seaY == null ? 1 : 0, uDip: c4.dip || 0 });
      gl.bindVertexArray(G.vao); gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else drawSky(o.w, o.h);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const sun = o.sun, skyC = [0.74, 0.80, 0.86];
    // the land's top (its colour edges soft, or as the lands before that were drawn)
    const land = c4 ? C4.land : (o.hard || 0) > 0 ? (o.softEdges ? landSoftF : landHardF) : o.softEdges ? landSoft : landHard;
    gl.useProgram(land.p);
    const baked = d.baked ? 1 : 0, dummy = d.land;
    const roughOn = !!(d.baked && d.hgt && (o.rough || 0) > 0 && (o.hard || 0) > 0);
    const landU = { uVaryK: o.varyK, uWallLight: o.snap || 0, uMoss: d.cover ? o.moss || 0 : 0, uCover: d.cover || dummy, uSlopeBeds: o.slopeBeds || 0, uBedUneven: o.bedUneven || 0, uHard: o.hard || 0, uBed: o.bed || 0, uBedBlock: o.bedBlock || 16, uRoughOn: roughOn ? 1 : 0, uWetFoot: o.wetFoot || 0, uSea: o.sea ?? -1e6, uStreaks: o.streaks || 0, uContrast: o.contrast || 0, uScree: o.screeRough || 0, uPlants: o.plants || 0, uGreen: o.green || [0.25, 0.4, 0.18], uLand: d.land, uLake: d.lake || dummy, uAlb: d.alb || dummy, uNrm: d.nrm || dummy, uLgt: d.lgt || dummy, uArea: d.area || dummy, uWet: d.wet || dummy, uLutC: o.lutC,
      uLutH: o.lutH, uRockf: o.rockf || dummy, uFaces: o.faces && o.rockf ? 1 : 0, uJoints: o.joints, uJointSize: o.jointSize, uRockSeed: o.rockSeed >>> 0, uFaceBands: o.faceBands ?? 1,
      uBlocks: o.blocks || 0, uExposure: o.exposure ?? 1, uWarm: o.warm === false ? 0 : 1, uSoftLines: o.softLines === false ? 0 : 1, uSideTex: o.sideTex === false ? 0 : 1, uHaze: o.haze || [0.68, 0.70, 0.86], uSunCol: o.sunCol || [1, 0.93, 0.84], uCapZ: o.capZ || 0, uMist: o.mist || 0, uMistTop: o.mistTop || 0, uContact: d.contact || dummy, uContactOn: d.contact && o.showBoulders ? 1 : 0, uSat: o.sat ?? 1, uSand: d.sand || dummy, uSandOn: d.sand && d.baked && d.sandOn ? 1 : 0, uRiverOn: d.sand && d.baked && d.riverOn ? 1 : 0, uRiv: d.river || dummy, uRivOn: d.river && d.baked ? 1 : 0, uSandSea: o.sea ?? 0,
      uLutZ: o.lutZ, uSnap: o.snap || 0, uM: m, uL: o.L, uExag: o.exag, uHmin: o.hmin, uHmax: o.hmax, uVP: o.cam.vp, uMode: o.mode, uBaked: baked, uLakes: d.lake && d.baked ? 1 : 0,
      uCellArea: (o.L / n) ** 2, uSun: sun, uEye: o.cam.eye, uSky: skyC };
    if (c4) Object.assign(landU, { uHgt: { t: heights(d) }, uHorizon: { t: horTex || heights(d) }, uCloudSh: { t: SK ? SK.shadow : heights(d) }, uSunShadow: c4.sunShadow || 0, uDeepShade: c4.deepShade || 0, uBounce: c4.bounce || 0,
      uFarHaze: SK ? c4.farHaze || 0 : 0, uScrub: c4.scrub || 0, uCloudShOn: SK ? CLOUD_SH : 0, uStepMax: o.phone ? 2 : 1.8, uScrubNear: o.floraFar || 0, uTopY: (o.hmax ?? 1000) * o.exag * 1.02 + 2, uFillCol: SK ? SK.fillCol : [0.46, 0.56, 0.80], uFloorAlb: c4.floorAlb || [0.2, 0.08, 0.04],
      uSunCol: SK ? SK.sunCol : landU.uSunCol, uGrass: c4.grass && c4.grass !== 'off' ? 1 : 0, uGrassR: grassReach(c4.grass, o.phone), uGrassBare: GRASS_BARE,
      uGrassPatch: c4.grassColour === 'patches' || c4.grassColour === 'lush' ? 1 : 0, uGrassGold: c4.grassColour === 'lush' ? GRASS_LUSH.ground.gold : GRASS_GROUND_GOLD, uGrassGreen: c4.grassColour === 'lush' ? GRASS_LUSH.ground.green : GRASS_GROUND_GREEN });
    setU(land, landU);
    gl.bindVertexArray(G.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    // the rough rock: the strips of the tiles within reach of the camera, cut a few tiles a frame and kept
    roughStats = { on: roughOn, tiles: 0, strips: 0, triangles: 0, pending: 0, kept: cliffKept };
    if (roughOn) {
      const F = ROUGH_FINE[o.roughFine] || ROUGH_FINE.normal, bedH = o.bed > 0 ? o.bed : 6, key = [d.hgtV, n, m, bedH, o.roughFine, o.sea ?? '', o.snap || 0, o.bedUneven || 0].join('|');
      if (key !== cliffKey) { for (const t of cliffTiles.values()) { if (t.buf) { gl.deleteBuffer(t.buf); gl.deleteVertexArray(t.vao); } } cliffTiles.clear(); cliffKey = key; cliffKept = 0; }
      const T = 32, nt = Math.ceil((m - 1) / T), eye = o.cam.eye, span = T / (m - 1) * o.L, up = Math.max(0, eye[1] - (o.hmax ?? 0) * o.exag), want = [];
      for (let tj = 0; tj < nt; tj++) for (let ti = 0; ti < nt; ti++) {
        const cx = ((ti + 0.5) * T / (m - 1) - 0.5) * o.L, cz = ((tj + 0.5) * T / (m - 1) - 0.5) * o.L;
        const dist = Math.hypot(Math.max(0, Math.hypot(cx - eye[0], cz - eye[2]) - span * 0.71), up);
        if (dist < F.near) want.push([dist, tj * nt + ti, ti, tj]);
      }
      want.sort((a, b) => a[0] - b[0]);
      let built = 0; const draws = [], wanted = new Set(want.map((w) => w[1]));
      for (const [, id, ti, tj] of want) {
        let t = cliffTiles.get(id);
        if (!t) {
          // (over the most kept: the farther tiles go without, and are not waited for; else a few tiles a frame)
          if (cliffKept > F.most) { roughStats.left = (roughStats.left || 0) + 1; continue; }
          if (built >= (o.roughTiles ?? 4)) { roughStats.pending++; continue; }
          built++;
          const s = cliffStrips(d.hgt, n, m, o.L, ti * T, tj * T, T, bedH, F.P, F.mids, 0.74, o.sea != null && o.sea > -1e5 ? o.sea - 2 : -1e9, o.snap || 0, o.bedUneven || 0);
          t = { count: s.length / 16, buf: null, vao: null };
          if (t.count) {
            t.vao = gl.createVertexArray(); gl.bindVertexArray(t.vao); t.buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, t.buf); gl.bufferData(gl.ARRAY_BUFFER, s, gl.STATIC_DRAW);
            for (let a = 0; a < 4; a++) { gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 4, gl.FLOAT, false, 64, a * 16); gl.vertexAttribDivisor(a, 1); }
          }
          cliffTiles.set(id, t); cliffKept += t.count;
        }
        if (t.count) draws.push(t);
      }
      // (over the most kept: the tiles out of reach are let go)
      if (cliffKept > F.most) for (const [id, t] of cliffTiles) { if (wanted.has(id)) continue; if (t.buf) { gl.deleteBuffer(t.buf); gl.deleteVertexArray(t.vao); } cliffKept -= t.count; cliffTiles.delete(id); }
      if (draws.length) {
        const cp = c4 ? C4.cliff : o.softEdges ? cliffSoft : cliffHard;
        gl.useProgram(cp.p);
        setU(cp, { ...landU, uRough: o.rough, uNear: F.near, uFineH: o.L / (m - 1) / (1 << F.P) });
        gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(-2, -4);
        for (const t of draws) { gl.bindVertexArray(t.vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, t.count); roughStats.strips += t.count; }
        gl.disable(gl.POLYGON_OFFSET_FILL);
        roughStats.tiles = draws.length; roughStats.triangles = roughStats.strips * 2;
      }
      roughStats.kept = cliffKept;
      gl.bindVertexArray(G.vao);
    }
    // the four sides
    gl.useProgram(side.p);
    setU(side, { uLand: d.land, uLutC: o.lutC, uLutZ: o.lutZ, uM: m, uL: o.L, uExag: o.exag, uFloor: o.floor, uVP: o.cam.vp, uSun: sun, uStrata: o.strata ? 1 : 0, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
    const plain = !!(c4 && c4.horizon && SK && o.mode === 0);
    if (!plain) for (let s = 0; s < 4; s++) { gl.uniform1i(side.u.uSide.loc, s); gl.drawArrays(gl.TRIANGLE_STRIP, 0, m * 2); }
    if (plain) {
      gl.useProgram(C4.far.p);
      const seaOn = c4.seaY != null ? 1 : 0;
      setU(C4.far, { uLand: d.land, uM: m, uExag: o.exag, uHorizon: { t: horTex }, uCloudSh: { t: SK.shadow }, uL: o.L, uR: 80000, uY: (seaOn ? c4.seaY : c4.floorY ?? 0) * o.exag, uSeaOn: seaOn, uSky: skyC, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uSunCol: SK.sunCol, uFillCol: SK.fillCol, uFloorAlb: c4.floorAlb || [0.2, 0.08, 0.04],
        uExposure: o.exposure ?? 1, uFarHaze: c4.farHaze || 0, uCloudShOn: CLOUD_SH, uSat: o.sat ?? 1, uScrub: c4.scrub || 0, uGrass: c4.grass && c4.grass !== 'off' ? 1 : 0, uGrassPatch: c4.grassColour === 'patches' || c4.grassColour === 'lush' ? 1 : 0 });
      gl.bindVertexArray(G.vao); for (let part = 0; part < 2; part++) { gl.uniform1i(C4.far.u.uPart.loc, part); for (let s = 0; s < 4; s++) { gl.uniform1i(C4.far.u.uSide.loc, s); gl.drawArrays(gl.TRIANGLE_STRIP, 0, m * 2); } }
    }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
    // the boulders (with the baked land only: the shaded and albedo views)
    boulders(d.baked && d.boulders && o.showBoulders ? d.boulders : null, !!o.blocky);
    if (rockCount && (o.mode === 0 || o.mode === 1)) {
      gl.useProgram(rock.p);
      setU(rock, { uVaryK: o.varyK, uLand: d.land, uRockf: o.rockf || d.land, uLutC: o.lutC, uLgt: d.lgt, uLutZ: o.lutZ, uL: o.L, uExag: o.exag, uBlocky: o.blocky ? 1 : 0, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uSky: skyC, uExposure: o.exposure ?? 1, uWarm: o.warm === false ? 0 : 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
      // (slabs shaded by their facets, lumps nearly smooth (round 2); or all smooth, as round 1)
      shapes.forEach((sh, k) => { if (!sh.count) return; gl.uniform1f(rock.u.uFacet.loc, o.facets === false ? 0 : o.blocky ? 1 : k % 2 === 0 ? 0.85 : 0.15); gl.bindVertexArray(sh.vao); gl.drawElementsInstanced(gl.TRIANGLES, sh.faces, gl.UNSIGNED_SHORT, 0, sh.count); });
      gl.bindVertexArray(null);
    }
    // the trees (shaded and albedo views, the baked land only)
    // (the Flora Library's trees, when the land asks for them: the file that draws them is fetched the first time)
    const real = !!(o.flora && o.floraKinds && o.floraKinds.length && d.baked && d.trees && o.showTrees);
    if (real && !floraMod && !floraWait) { floraWait = true; import('./trees.js?v=52').then((m) => { floraMod = m.makeFlora(G); floraWait = false; }).catch((e) => { console.error('The real trees could not be loaded: ' + e.message); }); }
    floraStats = { on: real, loading: real && !floraMod, trees: 0, triangles: 0, calls: 0 };
    if (real && floraMod && (o.mode === 0 || o.mode === 1)) { floraMod.draw(d.trees, o.floraKinds, d, o, sun, setU);
      // ("Scrub", "Buttes in colour": the ground cover round the camera, laid out by the graphics card)
      if (c4 && c4.scrub > 0 && o.cover && o.cover.kinds.length) floraMod.cover(o.cover.kinds, o.cover.heights, d, o, sun, setU, { amount: c4.scrub, reach: o.phone ? 60 : 110 });
      // ("Grass", "Buttes in colour": the grass tufts in rings round the camera)
      if (c4 && c4.grass && c4.grass !== 'off' && floraMod.grass) floraMod.grass(GRASS_MIX.map((g) => g.id), GRASS_MIX.map((g) => g.share), GRASS_MIX.map((g) => g.h), d, o, sun, setU, { rings: grassRings(c4.grass, o.phone), bare: GRASS_BARE, tint: GRASS_TINT, amount: GRASS_AMOUNT,
        patches: c4.grassColour === 'lush' ? GRASS_LUSH.tint : c4.grassColour === 'patches' ? { gold: GRASS_TINT_GOLD, green: GRASS_TINT_GREEN } : null });
      floraStats = { on: true, loading: false, ...floraMod.stats() }; }
    trees(d.baked && d.trees && o.showTrees && !real ? d.trees : null);
    if (treesOf && treesOf.length && (o.mode === 0 || o.mode === 1)) {
      gl.useProgram(tprog.p);
      setU(tprog, { uLand: d.land, uLgt: d.lgt, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uSky: skyC, uHaze: o.haze || [0.68, 0.70, 0.86], uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
      for (const sh of tshapes) if (sh.count) { gl.bindVertexArray(sh.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, sh.verts, sh.count); }
      gl.bindVertexArray(null);
    }
    // the rivers' water (round two of the dinosaur island): its own surface over the land's grid, after everything solid
    waterStats = { on: !!(d.river && d.baked), drawn: 0 };
    if (d.river && d.baked) {
      if (!riverWater) riverWater = makeRiverWater(G, setU);
      gl.bindVertexArray(G.vao);
      waterStats.drawn = riverWater(d, o, m);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null); gl.bindVertexArray(null);
    }
    gl.disable(gl.DEPTH_TEST);
  }
  return { render, boulders, trees, water: () => waterStats, rough: () => roughStats, flora: () => floraStats, sky: () => ({ ...skyStats, pending: pendingSky || skyStats.loading }) };
}

// ---- small matrix helpers (column-major, as WebGL wants) ----
export function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return new Float32Array([f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0]);
}
export function lookDir(eye, yaw, pitch) {
  // forward from yaw (about the up axis, 0 = toward -z) and pitch (up positive)
  const cp = Math.cos(pitch), f = [Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp];
  const r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return new Float32Array([r[0], u[0], -f[0], 0, r[1], u[1], -f[1], 0, r[2], u[2], -f[2], 0, -dot(r, eye), -dot(u, eye), dot(f, eye), 1]);
}
// (the inverse of a 4 x 4 matrix, column-major: the sky behind is looked up by each pixel's direction)
export function invert(m) {
  const a = m, o = new Float32Array(16);
  const b00 = a[0] * a[5] - a[1] * a[4], b01 = a[0] * a[6] - a[2] * a[4], b02 = a[0] * a[7] - a[3] * a[4], b03 = a[1] * a[6] - a[2] * a[5], b04 = a[1] * a[7] - a[3] * a[5], b05 = a[2] * a[7] - a[3] * a[6];
  const b06 = a[8] * a[13] - a[9] * a[12], b07 = a[8] * a[14] - a[10] * a[12], b08 = a[8] * a[15] - a[11] * a[12], b09 = a[9] * a[14] - a[10] * a[13], b10 = a[9] * a[15] - a[11] * a[13], b11 = a[10] * a[15] - a[11] * a[14];
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06, k = 1 / (det || 1e-30);
  o[0] = (a[5] * b11 - a[6] * b10 + a[7] * b09) * k; o[1] = (a[2] * b10 - a[1] * b11 - a[3] * b09) * k; o[2] = (a[13] * b05 - a[14] * b04 + a[15] * b03) * k; o[3] = (a[10] * b04 - a[9] * b05 - a[11] * b03) * k;
  o[4] = (a[6] * b08 - a[4] * b11 - a[7] * b07) * k; o[5] = (a[0] * b11 - a[2] * b08 + a[3] * b07) * k; o[6] = (a[14] * b02 - a[12] * b05 - a[15] * b01) * k; o[7] = (a[8] * b05 - a[10] * b02 + a[11] * b01) * k;
  o[8] = (a[4] * b10 - a[5] * b08 + a[7] * b06) * k; o[9] = (a[1] * b08 - a[0] * b10 - a[3] * b06) * k; o[10] = (a[12] * b04 - a[13] * b02 + a[15] * b00) * k; o[11] = (a[9] * b02 - a[8] * b04 - a[11] * b00) * k;
  o[12] = (a[5] * b07 - a[4] * b09 - a[6] * b06) * k; o[13] = (a[0] * b09 - a[1] * b07 + a[2] * b06) * k; o[14] = (a[13] * b01 - a[12] * b03 - a[14] * b00) * k; o[15] = (a[8] * b03 - a[9] * b01 + a[10] * b00) * k;
  return o;
}
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
