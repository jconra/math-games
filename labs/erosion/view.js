// THE EROSION LAB'S VIEW: the land drawn as a block (its top a grid of vertices lifted by the height texture, its four
// sides cut through the rock bands), lakes as flat water, a pale sky. Plain WebGL2 on the same context as the passes.
// The views (as his reference pictures' toolbar): Shaded, Albedo (colour alone), Height, Slope, Rivers (where water
// gathers), Light (the baked sun and sky alone). While a run is going the land is drawn "live" from whatever the
// current stage holds (its own quick colour and light), then with the baked colour and light when it is done.
import { HEADER } from './gpu.js';
import { NOISE } from './shaders.js?v=7';

export const VIEWS = ['Shaded', 'Albedo', 'Height', 'Slope', 'Rivers', 'Light'];

const LAND_VS = HEADER + `
uniform sampler2D uLand, uLake; uniform float uM, uL, uExag, uHmin, uHmax; uniform mat4 uVP; uniform int uLakes;
out vec2 vUv; out float vH; out float vWater; out vec3 vPos;
float hAt(ivec2 c, int n) { c = clamp(c, ivec2(0), ivec2(n - 1)); vec4 l = texelFetch(uLand, c, 0); return l.r + l.g; }
float wAt(ivec2 c, int n) { ivec2 s = textureSize(uLake, 0); if (s.x != n) return -1e6; c = clamp(c, ivec2(0), ivec2(n - 1)); return texelFetch(uLake, c, 0).r; }
void main() {
  int M = int(uM), i = gl_VertexID % M, j = gl_VertexID / M;
  vec2 uv = vec2(float(i), float(j)) / (uM - 1.0);
  int n = textureSize(uLand, 0).x;
  vec2 q = uv * float(n) - 0.5; ivec2 b = ivec2(floor(q)); vec2 f = q - floor(q);
  float h = mix(mix(hAt(b, n), hAt(b + ivec2(1, 0), n), f.x), mix(hAt(b + ivec2(0, 1), n), hAt(b + ivec2(1, 1), n), f.x), f.y);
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
in vec2 vUv; in float vH; in float vWater; in vec3 vPos;
out vec4 o;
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
      vec3 faceC = mix(even, band, uFaceBands);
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
    vec3 wc = mix(shallow, deep, smoothstep(0.0, 12.0, d));
    vec3 v = normalize(uEye - vPos), hv = normalize(v + normalize(uSun));
    float spec = pow(max(hv.y, 0.0), 120.0) * 0.8;
    float fres = 0.04 + 0.5 * pow(1.0 - max(v.y, 0.0), 5.0);
    vec3 w = mix(wc, uSky, fres) + spec;
    col = mix(col, w, smoothstep(0.0, 1.2, d));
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
    { vec3 gF = cross(dFdx(vPos), dFdy(vPos)); float gFl = length(gF);
      if (gFl > 1e-12) { gF /= gFl; if (gF.y < 0.0) gF = -gF; float steep = smoothstep(0.25, 0.7, 1.0 - gF.y);
        nrm = normalize(mix(nrm, gF, uHard * steep));
        if (uBed > 0.0) {
          ivec2 bq = ivec2(floor(vPos.xz / max(uBedBlock, 1.0))); float bt = uBed * (0.7 + 0.6 * hash1(bq, 734u));
          float fy = vPos.y / max(uExag, 1e-3) / bt + hash1(bq, 733u), f = fract(fy);
          // (each bed joint its own strength: some sharp ledges, many faint)
          float own = 0.2 + 0.8 * pow(hash1(bq + ivec2(int(floor(fy)) * 7, int(floor(fy)) * 13), 735u), 2.0);
          float up = smoothstep(0.0, 0.06, f) * (1.0 - smoothstep(0.06, 0.16, f)), dn = smoothstep(0.86, 0.94, f) * (1.0 - smoothstep(0.94, 1.0, f));
          nrm = normalize(nrm + vec3(0.0, (up - dn) * 0.55 * own * uHard * steep, 0.0));
        } } }`;
const HARD_U = ' uniform float uHard, uBed, uBedBlock;';
const ALB_HARD = '    alb = texture(uAlb, vUv).rgb;', ALB_SOFT = '    { vec2 q = vPos.xz * float(n) / (uL * 1.9); alb = texture(uAlb, vUv + vec2(gnoise(q, 9101u), gnoise(q + 37.7, 9102u)) * (0.75 / float(n))).rgb; }';
const LAND_FS_FACET = landFS(ALB_HARD + HARD, HARD_U), LAND_FS_SOFT_FACET = landFS(ALB_SOFT + HARD, HARD_U);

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
  vCol = texture(uLutC, vec2(clamp((iA.w + off - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb * tint;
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
  vec3 base = pow(vCol * 0.82, vec3(2.2)) * mix(0.3 + 0.3 * uBlocky, 1.0, smoothstep(-0.6, 0.4, vUp)) * (1.0 + 0.7 * uBlocky);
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
  const landHard = G.prog(LAND_FS, LAND_VS), landSoft = G.prog(LAND_FS_SOFT, LAND_VS), landHardF = G.prog(LAND_FS_FACET, LAND_VS), landSoftF = G.prog(LAND_FS_SOFT_FACET, LAND_VS), side = G.prog(SIDE_FS, SIDE_VS), sky = G.prog(SKY_FS), rock = G.prog(ROCK_FS, ROCK_VS);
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
      else if (d.type === gl.FLOAT_MAT4) gl.uniformMatrix4fv(d.loc, false, v);
    }
  }
  function render(o) {
    const d = o.out; if (!d || !d.land) return;
    const n = d.n, m = Math.min(n, o.meshMax || 1024) + 1;
    grid(m);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, o.w, o.h);
    gl.disable(gl.BLEND); gl.disable(gl.SCISSOR_TEST); gl.disable(gl.CULL_FACE);
    gl.disable(gl.DEPTH_TEST); gl.depthMask(false);
    drawSky(o.w, o.h);
    gl.enable(gl.DEPTH_TEST); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    const sun = o.sun, skyC = [0.74, 0.80, 0.86];
    // the land's top (its colour edges soft, or as the lands before that were drawn)
    const land = (o.hard || 0) > 0 ? (o.softEdges ? landSoftF : landHardF) : o.softEdges ? landSoft : landHard;
    gl.useProgram(land.p);
    const baked = d.baked ? 1 : 0, dummy = d.land;
    setU(land, { uHard: o.hard || 0, uBed: o.bed || 0, uBedBlock: o.bedBlock || 16, uLand: d.land, uLake: d.lake || dummy, uAlb: d.alb || dummy, uNrm: d.nrm || dummy, uLgt: d.lgt || dummy, uArea: d.area || dummy, uWet: d.wet || dummy, uLutC: o.lutC,
      uLutH: o.lutH, uRockf: o.rockf || dummy, uFaces: o.faces && o.rockf ? 1 : 0, uJoints: o.joints, uJointSize: o.jointSize, uRockSeed: o.rockSeed >>> 0, uFaceBands: o.faceBands ?? 1,
      uBlocks: o.blocks || 0, uExposure: o.exposure ?? 1, uWarm: o.warm === false ? 0 : 1, uSoftLines: o.softLines === false ? 0 : 1, uSideTex: o.sideTex === false ? 0 : 1, uHaze: o.haze || [0.68, 0.70, 0.86], uSunCol: o.sunCol || [1, 0.93, 0.84], uCapZ: o.capZ || 0, uMist: o.mist || 0, uMistTop: o.mistTop || 0, uContact: d.contact || dummy, uContactOn: d.contact && o.showBoulders ? 1 : 0, uSat: o.sat ?? 1,
      uLutZ: o.lutZ, uM: m, uL: o.L, uExag: o.exag, uHmin: o.hmin, uHmax: o.hmax, uVP: o.cam.vp, uMode: o.mode, uBaked: baked, uLakes: d.lake && d.baked ? 1 : 0,
      uCellArea: (o.L / n) ** 2, uSun: sun, uEye: o.cam.eye, uSky: skyC });
    gl.bindVertexArray(G.vao);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ibo);
    gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_INT, 0);
    // the four sides
    gl.useProgram(side.p);
    setU(side, { uLand: d.land, uLutC: o.lutC, uLutZ: o.lutZ, uM: m, uL: o.L, uExag: o.exag, uFloor: o.floor, uVP: o.cam.vp, uSun: sun, uStrata: o.strata ? 1 : 0, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
    for (let s = 0; s < 4; s++) { gl.uniform1i(side.u.uSide.loc, s); gl.drawArrays(gl.TRIANGLE_STRIP, 0, m * 2); }
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, null);
    gl.bindVertexArray(null);
    // the boulders (with the baked land only: the shaded and albedo views)
    boulders(d.baked && d.boulders && o.showBoulders ? d.boulders : null, !!o.blocky);
    if (rockCount && (o.mode === 0 || o.mode === 1)) {
      gl.useProgram(rock.p);
      setU(rock, { uLand: d.land, uRockf: o.rockf || d.land, uLutC: o.lutC, uLgt: d.lgt, uLutZ: o.lutZ, uL: o.L, uExag: o.exag, uBlocky: o.blocky ? 1 : 0, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uSky: skyC, uExposure: o.exposure ?? 1, uWarm: o.warm === false ? 0 : 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
      // (slabs shaded by their facets, lumps nearly smooth (round 2); or all smooth, as round 1)
      shapes.forEach((sh, k) => { if (!sh.count) return; gl.uniform1f(rock.u.uFacet.loc, o.facets === false ? 0 : o.blocky ? 1 : k % 2 === 0 ? 0.85 : 0.15); gl.bindVertexArray(sh.vao); gl.drawElementsInstanced(gl.TRIANGLES, sh.faces, gl.UNSIGNED_SHORT, 0, sh.count); });
      gl.bindVertexArray(null);
    }
    // the trees (shaded and albedo views, the baked land only)
    trees(d.baked && d.trees && o.showTrees ? d.trees : null);
    if (treesOf && treesOf.length && (o.mode === 0 || o.mode === 1)) {
      gl.useProgram(tprog.p);
      setU(tprog, { uLand: d.land, uLgt: d.lgt, uL: o.L, uExag: o.exag, uVP: o.cam.vp, uSun: sun, uEye: o.cam.eye, uSky: skyC, uHaze: o.haze || [0.68, 0.70, 0.86], uExposure: o.exposure ?? 1, uSat: o.mode === 0 ? o.sat ?? 1 : 1 });
      for (const sh of tshapes) if (sh.count) { gl.bindVertexArray(sh.vao); gl.drawArraysInstanced(gl.TRIANGLES, 0, sh.verts, sh.count); }
      gl.bindVertexArray(null);
    }
    gl.disable(gl.DEPTH_TEST);
  }
  return { render, boulders, trees };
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
export function mul(a, b) {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) { let s = 0; for (let k = 0; k < 4; k++) s += a[k * 4 + r] * b[c * 4 + k]; o[c * 4 + r] = s; }
  return o;
}
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
