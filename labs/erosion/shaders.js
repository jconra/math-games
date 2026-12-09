// THE EROSION LAB'S PASSES (GLSL for WebGL2). Every texture of land is RGBA32F, one texel a cell:
//   land  (rock height m, loose sediment m, filled surface m, sediment sent on m³ per unit time)
//   flow  (drainage area m², sediment carried m³ per unit time, this cell's sharing sum, its steepest drop)
//   rockf (the bands' wobble m: added to a height before the band table is read, the joints 0..1: 1 whole rock, lower
//          in a crack; colour noise)
// Heights are metres, sideways distances cells (x the cell size uCell, in metres, where a slope is wanted).
import { HEADER } from './gpu.js';

// NOISE: plain functions (no uniforms), also used by the view for detail finer than a cell
export const NOISE = `
// ---- noise: a hash, gradient noise, fractal sums, cracks ----
uvec2 pcg2d(uvec2 v) {
  v = v * 1664525u + 1013904223u; v.x += v.y * 1664525u; v.y += v.x * 1664525u; v = v ^ (v >> 16u);
  v.x += v.y * 1664525u; v.y += v.x * 1664525u; v = v ^ (v >> 16u); return v;
}
float hash1(ivec2 p, uint s) { return float(pcg2d(uvec2(p) ^ uvec2(s * 0x9E3779B9u, s * 0x85EBCA6Bu + 0x6A09E667u)).x) * (1.0 / 4294967295.0); }
vec2 grad2(ivec2 p, uint s) { float a = hash1(p, s) * 6.2831853; return vec2(cos(a), sin(a)); }
float gnoise(vec2 p, uint s) {
  ivec2 i = ivec2(floor(p)); vec2 f = p - floor(p); vec2 u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);
  float a = dot(grad2(i, s), f), b = dot(grad2(i + ivec2(1, 0), s), f - vec2(1, 0));
  float c = dot(grad2(i + ivec2(0, 1), s), f - vec2(0, 1)), d = dot(grad2(i + ivec2(1, 1), s), f - vec2(1, 1));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y) * 1.41;
}
const mat2 ROT = mat2(0.80, 0.60, -0.60, 0.80);
float fbm(vec2 p, uint s, int oct, float gain) {
  float a = 1.0, sum = 0.0, norm = 0.0;
  for (int i = 0; i < 14; i++) { if (i >= oct) break; sum += a * gnoise(p, s + uint(i) * 101u); norm += a; p = ROT * p * 2.03 + vec2(17.1, -9.3); a *= gain; }
  return sum / max(norm, 1e-6);
}
float ridged(vec2 p, uint s, int oct, float gain) {
  float a = 1.0, sum = 0.0, norm = 0.0, w = 1.0;
  for (int i = 0; i < 14; i++) { if (i >= oct) break; float n = 1.0 - abs(gnoise(p, s + 977u + uint(i) * 131u)); n *= n; sum += a * n * w; norm += a; w = clamp(n * 1.6, 0.0, 1.0); p = ROT * p * 2.03 + vec2(-5.7, 11.9); a *= gain; }
  return sum / max(norm, 1e-6);
}
// distance (in cells of the pattern) to the nearest crack of a Voronoi pattern of polygons
float crackDist(vec2 p, uint s) {
  ivec2 ip = ivec2(floor(p)); vec2 fp = p - floor(p); ivec2 mg = ivec2(0); vec2 mr = vec2(0); float md = 8.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 g = ivec2(i, j); vec2 o = 0.1 + 0.8 * vec2(hash1(ip + g, s), hash1(ip + g, s + 7u)); vec2 r = vec2(g) + o - fp; float d = dot(r, r);
    if (d < md) { md = d; mr = r; mg = g; }
  }
  md = 8.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    ivec2 g = mg + ivec2(i, j); vec2 o = 0.1 + 0.8 * vec2(hash1(ip + g, s), hash1(ip + g, s + 7u)); vec2 r = vec2(g) + o - fp;
    vec2 dd = r - mr; if (dot(dd, dd) > 1e-6) md = min(md, dot(0.5 * (mr + r), normalize(dd)));
  }
  return md;
}
`;

export const COMMON = HEADER + `
const ivec2 OFF[8] = ivec2[8](ivec2(1, 0), ivec2(-1, 0), ivec2(0, 1), ivec2(0, -1), ivec2(1, 1), ivec2(-1, 1), ivec2(1, -1), ivec2(-1, -1));
const float DIST[8] = float[8](1.0, 1.0, 1.0, 1.0, 1.41421356, 1.41421356, 1.41421356, 1.41421356);
uniform float uN;        // cells across
uniform float uCell;     // metres a cell
uniform float uL;        // metres across the land
int NI() { return int(uN); }
bool inside(ivec2 c) { return c.x >= 0 && c.y >= 0 && c.x < NI() && c.y < NI(); }
ivec2 clampC(ivec2 c) { return clamp(c, ivec2(0), ivec2(NI() - 1)); }
vec4 at(sampler2D s, ivec2 c) { return texelFetch(s, clampC(c), 0); }
// (a texture that may be a 1 x 1 stand-in: read inside its own size)
vec4 own(sampler2D s, ivec2 c) { return texelFetch(s, min(c, textureSize(s, 0) - 1), 0); }
// world position (m) of a cell's centre, the land's middle at 0
vec2 worldOf(vec2 frag) { return (frag / uN - 0.5) * uL; }
` + NOISE + `
// ---- the rock: how hard the ground is at a height in a cell (the band table, the cell's wobble and cracks) ----
uniform sampler2D uLutH;   // band table: hardness by height (r)
uniform vec2 uLutZ;        // its lowest height and 1 / its span
float hardAt(float z, vec4 rf) {
  float t = (z + rf.x - uLutZ.x) * uLutZ.y;
  return max(0.08, texture(uLutH, vec2(clamp(t, 0.0, 1.0), 0.5)).r * rf.y);
}
`;

// STAGE 1, BIG SHAPES: fractal and ridged noise, warped; a plateau option that pulls the land onto flat levels with
// steep risers between; an island option that sinks the edges under the sea. The noise is in metres, so the same land
// comes out at every size (finer sizes only add finer octaves).
const base = (inside, uniforms, profile) => COMMON + `
uniform uint uSeed; uniform float uHeight, uScale, uRough, uRidge, uWarp, uPlateau, uLevels, uHigh, uSteep, uIsland, uCoast, uDetail, uBumps, uBumpSize, uOutlets, uFloor,
  uForms, uFormSize, uFormCount, uFormSpread, uFormSpires, uFormFloor, uFormStand, uFormTall, uCellFull;${uniforms}
out vec4 o;
float flatPart = 0.0;   // (how much this cell is on a flat level rather than a riser)
float shape(vec2 w) {
  vec2 p = w / uScale;
  // octaves down to about two cells (finer can't be drawn), or fewer for a smoother land
  int oct = int(clamp(ceil(log2(uScale / (uCell * 2.0)) * uDetail), 1.0, 13.0));
  vec2 q = p + uWarp * vec2(fbm(p * 0.6 + 3.1, uSeed + 11u, 5, 0.5), fbm(p * 0.6 - 7.7, uSeed + 23u, 5, 0.5));
  float f = 0.5 + 0.75 * fbm(q, uSeed, oct, uRough);
  float r = ridged(q * 0.9, uSeed, oct, uRough) * 1.25 - 0.1;
  float h = mix(f, r, uRidge);
  if (uPlateau > 0.0) {
    // flat levels: the land between risers pulled flat, each riser as steep as uSteep; uHigh moves where they fall
    float x = h * uLevels + uHigh, k = floor(x), fr = x - k, wd = 0.5 * (1.0 - uSteep) + 0.015;
    float st = (k + smoothstep(0.5 - wd, 0.5 + wd, fr) - uHigh) / uLevels;
    h = mix(h, st, uPlateau);
    flatPart = uPlateau * smoothstep(wd * 0.9, wd * 1.8, abs(fr - 0.5));
  } else flatPart = 1.0;
  return h;
}
// SCATTERED FORMS: separate standing forms of unequal size on an open floor (buttes, mesas at one height, clusters of
// pillars, a few fins): on a grid of cells (2.4 x the biggest form's radius) each cell may hold one form, its radius
// from a steep power law (a few big, many small), stretched and turned on its own, its outline wobbled; a finer grid
// adds small spires. Their tops all at one height (the cap), the floor between them low and gently rolling.
// BY WIDTH (uFormStand): a form stands no taller than its width allows (uFormTall: the share of the full height a form
// one metre wide may stand), none is thinner than four of the finished land's cells, and its shape is the same at every
// size the rivers work at. (Before, a form was never thinner than one cell of the size being worked: on the rivers'
// coarse sizes a thin spire was a fat tower, and each finer size then held a ring of "detail" minus its whole height
// round the thinner spire: once the rivers had worn the fat copy the ring was a pit, the spire's own cells level ground:
// the spires that went DOWN into the ground. Kept, switched off, for the lands tuned with it.)
float forms(vec2 w) {
  float m = 0.0;
  float rmin = uFormStand > 0.5 ? 2.0 * uCellFull : uCell, wob = uFormStand > 0.5 ? 4.0 * uCellFull : 4.0 * uCell;
  for (int lv = 0; lv < 2; lv++) {
    float S = lv == 0 ? uFormSize * 2.4 : uFormSize * 0.55, keep = lv == 0 ? uFormCount : uFormSpires;
    if (keep <= 0.0) continue;
    vec2 g = floor(w / S);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 cell = g + vec2(float(i), float(j)); ivec2 ci = ivec2(cell) + ivec2(lv * 1013, lv * 733);
      if (hash1(ci, uSeed + 501u) > keep) continue;
      vec2 c = (cell + 0.15 + 0.7 * vec2(hash1(ci, uSeed + 502u), hash1(ci, uSeed + 503u))) * S;
      float r = (lv == 0 ? uFormSize : uFormSize * 0.12) * mix(1.0, pow(hash1(ci, uSeed + 504u), 1.0 + 3.0 * uFormSpread), 0.88);
      float rr = max(r, rmin), tall = 1.0;${inside}
      if (uFormStand > 0.5) {
        // (a form this size of grid cannot draw, under two cells across, is left for a finer size)
        if (rr < uCell) continue;
        tall = min(1.0, 2.0 * rr * uFormTall);
      }
      float a = hash1(ci, uSeed + 505u) * 6.2831853, ca = cos(a), sa = sin(a);
      vec2 d = w - c; d = vec2(ca * d.x + sa * d.y, -sa * d.x + ca * d.y);
      d.x /= 1.0 + 1.6 * hash1(ci, uSeed + 506u);
      float dist = length(d) / rr + 0.22 * fbm(w / max(r * 0.7, wob), uSeed + 507u + uint(lv), 3, 0.5);
${profile}
    }
  }
  return m;
}
void main() {
  vec2 w = worldOf(gl_FragCoord.xy);
  float h = shape(w) * uHeight;
  if (uForms > 0.5) {
    float m = forms(w), floorH = uFormFloor + 0.04 * fbm(w / (uFormSize * 1.5), uSeed + 520u, 4, 0.5);
    h = mix(floorH, 1.0 + 0.01 * fbm(w / 60.0, uSeed + 521u, 3, 0.5), m) * uHeight;
  }
  // CAP BUMPS: rounded billows on the flat levels (the cauliflower look of weathered cap rock), not on the risers
  if (uBumps > 0.0) {
    vec2 q = w / uBumpSize; float b = 0.0, a = 1.0, nrm = 0.0;
    for (int i = 0; i < 4; i++) { b += a * (1.0 - abs(gnoise(q, uSeed + 900u + uint(i) * 37u))); nrm += a; q = ROT * q * 2.13 + 4.7; a *= 0.45; }
    h += uBumps * (b / nrm - 0.62) * flatPart;
  }
  // OUTLETS: a few notches down to the floor at the map's edge, where the water leaves: the rivers cut canyons back from
  // them into the high ground (a tableland cut by canyons rather than mesas standing on a plain)
  for (int k = 0; k < 8; k++) {
    if (float(k) >= uOutlets) break;
    float along = hash1(ivec2(k, 3), uSeed + 4000u) * 4.0, side = floor(along), u = (fract(along) * 0.7 + 0.15) * uL - 0.5 * uL;
    vec2 P = side < 1.0 ? vec2(u, -0.5 * uL) : side < 2.0 ? vec2(0.5 * uL, u) : side < 3.0 ? vec2(u, 0.5 * uL) : vec2(-0.5 * uL, u);
    float d = length(w - P) / (uL * 0.07);
    h = mix(min(h, uFloor * uHeight), h, smoothstep(0.35, 1.0, d));
  }
  if (uIsland > 0.5) {
    float r = length(w) / (0.5 * uL * uCoast) + 0.35 * fbm(w / (uL * 0.22), uSeed + 333u, 4, 0.5);
    float m = 1.0 - smoothstep(0.72, 1.0, r);
    h = mix(-0.18 * uHeight, h + 0.02 * uHeight, m);
  }
  o = vec4(h, 0.0, h, 0.0);
}`;
export const BASE = base('', '', '      m = max(m, tall * (1.0 - smoothstep(0.92, 1.0, dist)));');
// BASE_WIDE, for forms by width with any of three extras (BASE itself is kept to the letter):
//   FORMS CLEAR OF THE EDGE (uFormInside): a form whose long side would reach the map's edge is left out, so the edge
//     never cuts through a butte.
//   SKIRTS (uFormSkirt: the share of its own height): each form stands on a cone sloping away from the foot of its
//     wall at the angle fallen rock lies at (uSkirtTan: that angle's tangent over the forms' full height), each form's
//     own skirt between three quarters and five quarters of the share, so no two spread alike. A cliff on a
//     skirt, as a real butte is: the hard rock above (set the cap rock to start at the skirts' top), the soft slope
//     below. One height per point cannot wear a sheer capped form back into this: the cap holds everything under it.
//   LEDGES (uFormLedge: the share of the form's width): a step part-way up one side of each form, at its own height
//     (45% to 82% of the form's) and facing its own way: a shoulder where plants can stand, and tops at mixed heights.
export const BASE_WIDE = base(' if (uFormInside > 0.5 && 0.5 * uL - max(abs(c.x), abs(c.y)) < rr * (1.0 + 1.6 * hash1(ci, uSeed + 506u)) * 1.15 + 2.0 * uCellFull) continue;',
  ' uniform float uFormInside, uFormSkirt, uSkirtTan, uFormLedge;',
  '      float sk = uFormSkirt * (0.75 + 0.5 * hash1(ci, uSeed + 508u)), led = 0.0;'
  + ' if (uFormLedge > 0.0) { float la = hash1(ci, uSeed + 511u) * 6.2831853; led = mix(0.45, 0.82, hash1(ci, uSeed + 509u)) * smoothstep(-0.25, 0.35, cos(atan(d.y, d.x) - la)) * (1.0 - smoothstep(0.92, 1.0, dist / (1.0 + uFormLedge * (0.6 + 0.8 * hash1(ci, uSeed + 510u))))); }'
  + ' m = max(m, tall * max(max(1.0 - smoothstep(0.92, 1.0, dist), led), clamp(sk - (dist - 0.96) * rr * uSkirtTan / tall, 0.0, sk)));');

// BASE_TIERS, for forms by width that step down in tiers or differ in height (BASE and BASE_WIDE kept to the letter):
//   TIERS OF CLIFF (uFormTiers, 2 to 4): each form is a stack: its top as before, and under it one to three wider,
//     lower tiers, each a cliff of its own with a ledge above it (uFormLedge: how much wider each is, a share of the
//     form's width), each with a bite out of one side so no two ledges run alike: a broad base narrowing upward.
//   HEIGHTS DIFFER (uFormHeights): each form's own share of the height its width allows, down to about 40%.
//   Skirts and forms clear of the edge as in BASE_WIDE. Forms are looked for two grid cells away, not one: a tiered
//   base reaches further than a plain form.
const tiersSource = base(' if (uFormInside > 0.5 && 0.5 * uL - max(abs(c.x), abs(c.y)) < rr * (1.0 + 1.6 * hash1(ci, uSeed + 506u)) * (1.0 + (uFormTiers - 1.0) * uFormLedge * 1.5) * 1.1 + 2.0 * uCellFull) continue;',
  ' uniform float uFormInside, uFormSkirt, uSkirtTan, uFormLedge, uFormTiers, uFormHeights;',
  '      float sk = uFormSkirt * (0.75 + 0.5 * hash1(ci, uSeed + 508u)), own = 1.0 - uFormHeights * 0.62 * hash1(ci, uSeed + 512u);'
  + ' float prof = 1.0 - smoothstep(0.92, 1.0, dist), th = 1.0, tw = 1.0, ang = atan(d.y, d.x);'
  + ' for (int k = 1; k < 4; k++) { if (float(k) >= uFormTiers) break; ivec2 ck = ci + ivec2(k * 17, k * 29);'
  + ' th *= mix(0.5, 0.8, hash1(ck, uSeed + 513u)); tw += uFormLedge * (0.5 + hash1(ck, uSeed + 514u));'
  + ' prof = max(prof, th * smoothstep(-0.98, -0.5, cos(ang - hash1(ck, uSeed + 515u) * 6.2831853)) * (1.0 - smoothstep(0.92, 1.0, dist / tw))); }'
  + ' m = max(m, tall * own * max(prof, clamp(sk - (dist - 0.96) * rr * uSkirtTan / (tall * own), 0.0, sk)));');
const NEAR = 'for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {\n      vec2 cell = g + vec2(float(i), float(j)); ivec2 ci = ivec2(cell) + ivec2(lv * 1013, lv * 733);';
if (tiersSource.split(NEAR).length !== 2) throw new Error('the forms loop of the shapes pass was not found once');
export const BASE_TIERS = tiersSource.replace(NEAR, NEAR.replace('j = -1; j <= 1', 'j = -2; j <= 2').replace('i = -1; i <= 1', 'i = -2; i <= 2'));

// BASE_COAST, for an island with sea cliffs (uSeaCliff): the island's edge, a smooth fall to the sea bed in BASE, is
// drawn in to a narrow band, so the land keeps its height to the shore and drops there as a cliff as tall as the land
// behind it (low where a valley comes down: a beach); a finer wobble in the shoreline makes coves and headlands, and
// cuts a few stacks off the shore. (Its own program: BASE is kept to the letter.)
const COAST_U = 'uIsland, uCoast, uDetail,', COAST_M = 'float m = 1.0 - smoothstep(0.72, 1.0, r);';
if (BASE.split(COAST_U).length !== 2 || BASE.split(COAST_M).length !== 2) throw new Error('BASE_COAST: the shapes pass is not as expected');
export const BASE_COAST = BASE.replace(COAST_U, 'uIsland, uCoast, uSeaCliff, uDetail,').replace(COAST_M,
  `r += uSeaCliff * (0.14 * fbm(w / (uL * 0.05), uSeed + 334u, 4, 0.55) + 0.08 * fbm(w / (uL * 0.014), uSeed + 335u, 3, 0.5));
    float m = 1.0 - smoothstep(0.72, 1.0, r), wd = mix(0.36, 0.015, uSeaCliff), m0 = m; m = mix(m, smoothstep(0.36 - wd, 0.36 + wd, m), step(0.001, uSeaCliff));
    // (stacks: in the band of sea just off the shore, one square in three of a wide grid holds a stack as tall as the land)
    if (uSeaCliff > 0.0) { vec2 sg = w / (uL * 0.07); ivec2 si = ivec2(floor(sg));
      for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { ivec2 sc = si + ivec2(i, j); if (hash1(sc, uSeed + 341u) > 0.34) continue;
        vec2 ctr = (vec2(sc) + 0.25 + 0.5 * vec2(hash1(sc, uSeed + 342u), hash1(sc, uSeed + 343u))) * uL * 0.07; float rad = uL * (0.006 + 0.008 * hash1(sc, uSeed + 344u));
        float sd = length(w - ctr) / rad + 0.25 * fbm(w / (rad * 0.8), uSeed + 345u, 2, 0.5);
        m = max(m, uSeaCliff * (1.0 - smoothstep(0.75, 1.0, sd)) * smoothstep(0.03, 0.1, m0) * (1.0 - smoothstep(0.2, 0.3, m0))); } }`);

// BASE_BEACH, for an island with beaches (uBeaches: how many, 1 to 3; the dinosaur island): BASE_COAST with stretches
// of the coast where the land comes down low and gentle to the sea instead of ending in a cliff. Each beach is an arc of
// the coast (uBeachLong: its share of the whole coast), spread evenly round it from a way the seed sets, a little back in a bay;
// over it the ground is a strip of sand rising 3 in 100 (uBeachWide metres deep), then a coastal plain rising 8 in 100
// until it meets the land as it was (uBeachBack: how far it may reach in), and off shore a sea bed falling 8 in 100. The
// arc's ends blend into the cliffs either side: headlands. (Its own program: BASE and BASE_COAST are kept to the letter.)
const BEACH_U = 'uIsland, uCoast, uSeaCliff, uDetail,', BEACH_R = '    float r = length(w) / (0.5 * uL * uCoast) + 0.35 * fbm(w / (uL * 0.22), uSeed + 333u, 4, 0.5);', BEACH_H = '    h = mix(-0.18 * uHeight, h + 0.02 * uHeight, m);';
if (BASE_COAST.split(BEACH_U).length !== 2 || BASE_COAST.split(BEACH_R).length !== 2 || BASE_COAST.split(BEACH_H).length !== 2) throw new Error('BASE_BEACH: the coast pass is not as expected');
export const BASE_BEACH = BASE_COAST.replace(BEACH_U, 'uIsland, uCoast, uSeaCliff, uDetail, uBeaches, uBeachLong, uBeachWide, uBeachBack,').replace(BEACH_R, BEACH_R + `
    float bw = 0.0, ang = atan(w.y, w.x);
    for (int k = 0; k < 3; k++) { if (float(k) >= uBeaches) break;
      float a = 6.2831853 * (hash1(ivec2(0, 11), uSeed + 701u) + float(k) / min(3.0, uBeaches) + 0.12 * (hash1(ivec2(k, 11), uSeed + 701u) - 0.5)), hw = uBeachLong * 3.1415927 * (0.8 + 0.4 * hash1(ivec2(k, 12), uSeed + 702u));
      float d = abs(mod(ang - a + 3.1415927, 6.2831853) - 3.1415927); bw = max(bw, 1.0 - smoothstep(hw * 0.55, hw, d)); }
    r += 0.05 * bw;`).replace(BEACH_H, BEACH_H + `
    if (bw > 0.0) {
      float dIn = (0.887 - r) * 0.5 * uL * uCoast, top = uBeachWide * 0.03;
      float hb = dIn < 0.0 ? max(-0.18 * uHeight, dIn * 0.08) : dIn < uBeachWide ? dIn * 0.03 : min(h, top + (dIn - uBeachWide) * 0.08);
      hb = mix(hb, h, smoothstep(uBeachWide + uBeachBack * 0.7, uBeachWide + uBeachBack, dIn));
      h = mix(h, hb, bw);
    }`);

// BASE_BLOCKS, for forms that break along their joints (uFormBlock, metres: the size of a block). The land is cut into
// blocks with straight sides (the cells round scattered points), and every block takes the form's height at its own
// middle: so a form's outline runs along block sides and turns at corners instead of round a drum, its ledges and tiers
// are stepped block by block, and its top is broken, each block a little lower than the next (up to uFormBroken of the
// height). Hard edges in the land itself, as far as cells allow: a block must be several cells across to show.
const BLOCK_U = ' uniform float uFormInside, uFormSkirt, uSkirtTan, uFormLedge, uFormTiers, uFormHeights;';
const BLOCK_M = 'float m = forms(w), floorH';
if (BASE_TIERS.split(BLOCK_U).length !== 2 || BASE_TIERS.split(BLOCK_M).length !== 2) throw new Error('BASE_BLOCKS: the shapes pass is not as expected');
export const BASE_BLOCKS = BASE_TIERS.replace(BLOCK_U, BLOCK_U + ` uniform float uFormBlock, uFormBroken;
vec3 blockOf(vec2 w) {
  vec2 p = w / uFormBlock; ivec2 ip = ivec2(floor(p)); vec2 fp = p - floor(p), bs = p; float md = 8.0; ivec2 best = ip;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    ivec2 g = ivec2(i, j); vec2 site = vec2(g) + 0.15 + 0.7 * vec2(hash1(ip + g, uSeed + 531u), hash1(ip + g, uSeed + 532u)); vec2 r = site - fp; float d = dot(r, r);
    if (d < md) { md = d; best = ip + g; bs = vec2(ip) + site; }
  }
  return vec3(bs * uFormBlock, hash1(best, uSeed + 533u));
}`).replace(BLOCK_M, 'vec3 bk = blockOf(w); float m = forms(bk.xy) * (1.0 - uFormBroken * bk.z), floorH');

// A WAY UP ONTO THE HIGH MESA (stage 3's last pass, "Way up" in the Rivers window; way.js says what and why). On the
// rivers' finished land (r: rock, g: loose ground), a side valley laid along a path from its foot (uWayA, on the ground
// below) to its head (uWayB, inside the top), bending gently (uWayBend metres at its middle). Its floor climbs from
// uWayLo to uWayHi (steeper toward the head, as a stream's bed), uWayWide metres either side of the path at the head and
// wider toward the foot, where the rubble spreads in a fan. Where the land stands higher than the floor (the rim, the
// mesa) the valley is cut into it, loose ground first, then rock, its walls steep; out from the rim (uWayRim: where along
// the way, from its foot, it passes the rim) where the land lies lower, rubble (loose ground) is laid over it, falling
// away at its own slope at the sides (inside the rim, a gully crossing the floor is choked with rubble too). Everywhere
// else the land is left as it is.
export const WAY = COMMON + `
uniform sampler2D uLand; uniform vec2 uWayA, uWayB; uniform float uWayLo, uWayHi, uWayWide, uWayBend, uWayRim, uWayProfile, uWayWall, uWayFan, uWayWiden; uniform uint uSeed;
out vec4 o;
void main() {
  vec4 l = texelFetch(uLand, ivec2(gl_FragCoord.xy), 0); vec2 w = worldOf(gl_FragCoord.xy);
  float h = l.r + l.g;
  // (the path's nearest point: forty steps along it, then finer round the best)
  vec2 d = uWayB - uWayA, nr = normalize(vec2(-d.y, d.x));
  float bt = 0.0, bd = 1e9;
  for (int k = 0; k <= 40; k++) { float t = float(k) / 40.0; vec2 p = uWayA + d * t + nr * (uWayBend * sin(3.1415927 * t)); float e = length(w - p); if (e < bd) { bd = e; bt = t; } }
  float t0 = bt;
  for (int k = -8; k <= 8; k++) { float t = clamp(t0 + float(k) / 320.0, 0.0, 1.0); vec2 p = uWayA + d * t + nr * (uWayBend * sin(3.1415927 * t)); float e = length(w - p); if (e < bd) { bd = e; bt = t; } }
  float z = mix(uWayLo, uWayHi, pow(bt, uWayProfile)) + 1.2 * fbm(w / 35.0, uSeed + 802u, 3, 0.5);
  float hw = uWayWide * mix(uWayWiden, 1.0, bt) * (1.0 + 0.18 * fbm(vec2(bt * 9.0, 2.5), uSeed + 803u, 3, 0.5));
  float side = max(0.0, bd - hw);
  // (cut: the floor and its walls, from just past the foot on; rubble: the floor and the fan's slope, out from the rim only)
  float to = mix(h, min(h, z + side * uWayWall), smoothstep(0.0, 0.04, bt));
  // (and the rubble only beside the way, not round past its foot, where it would bury the ground it comes down to; inside
  // the rim only where a gully crosses the floor, which fallen rock has choked, its sides as steep as the walls)
  to = mix(to, max(to, z - side * mix(uWayFan, uWayWall, smoothstep(uWayRim, uWayRim + 0.05, bt))), smoothstep(0.0, 0.04, bt));
  float rock = l.r, loose = l.g;
  if (to < h) { float cut = h - to, e = min(loose, cut); loose -= e; rock -= cut - e; } else loose += to - h;
  o = vec4(rock, loose, l.b, l.a);
}`;

// THE TALLEST SPIKE (stage 1, after the shapes; see limitSpikes in cpu.js for the rule). REACH: the lowest (uLo 1) or
// highest of four cells, two from each of two textures (a cell off the land counts for nothing); with doubling steps it
// gives the lowest or highest of a whole run of cells along a direction in a few passes. SPIKE: the ground round each cell (the higher of the two openings) and what is left of the
// spike above it. HALVE: a size's land from the size twice as fine, each cell the mean of its four (the rivers' coarse
// sizes, when the spikes are limited: they must be the same land, not the uncut shapes).
export const REACH = COMMON + `
uniform sampler2D uSrc, uSrc2; uniform ivec2 uA, uB, uC, uD; uniform float uLo;
out vec4 o;
float val(sampler2D s, ivec2 p) { return inside(p) ? texelFetch(s, p, 0).r : (uLo > 0.5 ? 1e30 : -1e30); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); float a = val(uSrc, c + uA), b = val(uSrc, c + uB), e = val(uSrc2, c + uC), f = val(uSrc2, c + uD);
  o = vec4(uLo > 0.5 ? min(min(a, b), min(e, f)) : max(max(a, b), max(e, f)));
}`;
export const SPIKE = COMMON + `
uniform sampler2D uLand, uSq, uDi; uniform float uLimit;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  float h = texelFetch(uLand, c, 0).r, g = min(h, max(texelFetch(uSq, c, 0).r, texelFetch(uDi, c, 0).r)), t = h - g, hf = max(1e-6, uLimit * 0.5);
  float left = t <= hf ? max(0.0, t) : hf + hf * (1.0 - exp(-(t - hf) / hf));
  o = vec4(g + left, 0.0, g + left, 0.0);
}`;
export const HALVE = HEADER + `
uniform sampler2D uSrc; out vec4 o;
void main() { ivec2 c = ivec2(gl_FragCoord.xy) * 2; float h = 0.25 * (texelFetch(uSrc, c, 0).r + texelFetch(uSrc, c + ivec2(1, 0), 0).r + texelFetch(uSrc, c + ivec2(0, 1), 0).r + texelFetch(uSrc, c + ivec2(1, 1), 0).r); o = vec4(h, 0.0, h, 0.0); }`;

// NO SPIKES ON THE FINISHED LAND (see noSpikes in cpu.js). HEIGHT: a land's ground level, one number a cell, for the
// REACH passes. NOSPIKE: uC the land with its narrow gaps filled, uSq and uDi that with everything thin taken off; the
// land is lowered to what is left of the spike above them (loose ground first, then rock), never raised.
export const HEIGHT = HEADER + `uniform sampler2D uLand; out vec4 o; void main() { vec4 l = texelFetch(uLand, ivec2(gl_FragCoord.xy), 0); o = vec4(l.r + l.g); }`;
export const NOSPIKE = HEADER + `
uniform sampler2D uLand, uC, uSq, uDi; uniform float uLimit;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); float h = l.r + l.g, f = texelFetch(uC, c, 0).r;
  float g = min(f, max(texelFetch(uSq, c, 0).r, texelFetch(uDi, c, 0).r)), t = f - g;
  // (up to the limit: not a needle, left as it is; beyond, cut more and more, down to half the limit: a low stub)
  float left = t <= uLimit ? max(0.0, t) : uLimit - 0.5 * uLimit * smoothstep(0.0, 1.0, (t - uLimit) / max(uLimit, 1e-6));
  float over = max(0.0, h - (g + left)), es = min(l.g, over);
  o = vec4(l.r - (over - es), l.g - es, l.b * (l.g > 0.0 ? (l.g - es) / l.g : 0.0), l.a);
}`;

// STAGE 2, ROCK LAYERS (the part that varies over the land): the bands' wobble (they rise and fall a little, and may
// lean), and the cracks (joints) that split rock into columns; at a size too coarse to draw a crack, its average.
export const ROCKF = COMMON + `
uniform uint uSeed; uniform float uOn, uWobble, uWobbleSize, uDip, uDipDir, uJoints, uJointSize, uPatch, uPatchSize;
out vec4 o;
void main() {
  if (uOn < 0.5) { o = vec4(0.0, 1.0, 0.0, 0.0); return; }
  vec2 w = worldOf(gl_FragCoord.xy);
  float off = uWobble * fbm(w / uWobbleSize, uSeed + 200u, 4, 0.5) * 1.5 + uDip * dot(w, vec2(cos(uDipDir), sin(uDipDir)));
  float j = 1.0;
  if (uJoints > 0.0) {
    float d = crackDist(w / uJointSize, uSeed + 300u) * uJointSize;    // metres to the nearest crack
    float crack = 1.0 - smoothstep(0.0, max(uCell * 0.9, uJointSize * 0.14), d);
    float seen = smoothstep(1.5, 4.0, uJointSize / uCell);            // a crack narrower than a cell: its average
    j = 1.0 - uJoints * 0.8 * mix(0.25, crack, seen);
  }
  // (patchy hardness: the hard beds hard only in patches, soft between: tilted beds stand as a few separate fins)
  if (uPatch > 0.0) j *= mix(1.0, 0.1 + 0.9 * smoothstep(0.05, 0.3, fbm(w / uPatchSize, uSeed + 410u, 4, 0.5)), uPatch);
  o = vec4(off, j, fbm(w / 37.0, uSeed + 400u, 3, 0.5), 0.0);
}`;

// STAGE 3, RIVERS: each step two passes. FLOW: every cell's water (rain on it plus what its higher neighbours send) and
// the sediment carried with it, shared among the lower neighbours on the filled surface (the same rule as fillAndDrain).
export const FLOW = COMMON + `
uniform sampler2D uLand, uFlow; uniform float uP, uCellArea;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  float Wc = texelFetch(uLand, c, 0).b;
  // my own sharing: the steepest drop, and the sum of (drop / steepest)^p
  float s[8]; float mx = 0.0;
  for (int k = 0; k < 8; k++) { s[k] = 0.0; ivec2 j = c + OFF[k]; if (!inside(j)) continue; float dz = Wc - texelFetch(uLand, j, 0).b; if (dz > 0.0) { s[k] = dz / DIST[k]; mx = max(mx, s[k]); } }
  float sw = 0.0; if (mx > 0.0) for (int k = 0; k < 8; k++) if (s[k] > 0.0) sw += pow(s[k] / mx, uP);
  // what comes in: each higher neighbour's water and sediment, its share to me by its own sharing (last step's)
  float A = uCellArea, Qs = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k]; if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0); float dz = lj.b - Wc; if (dz <= 0.0) continue;
    vec4 fj = texelFetch(uFlow, j, 0); if (fj.b <= 0.0 || fj.a <= 0.0) continue;
    float wgt = pow(min(1.0, (dz / DIST[k]) / fj.a), uP) / fj.b;
    A += fj.r * wgt; Qs += max(0.0, fj.g + lj.a) * wgt;
  }
  // (never more water than falls on the whole land: a guard, should a flat ever pass water back and forth)
  o = vec4(min(A, uL * uL), min(Qs, 1e12), sw, mx);
}`;

// ERODE: stream power. Where water runs (not in a filled hollow), the bed is cut toward the steepest lower neighbour's
// level the faster the more water (area^m), the steeper (slope^(n-1) on top of the cut that slope already gives) and
// the softer the rock (the band table); worked out "semi-implicitly" (the new height a weighted mean of the old and the
// neighbour's), so no step can overshoot however big it is. The sediment carried settles back at a rate G x carried /
// area (Davy and Lague), so floors fill in and hollows silt up. A lake keeps its level until the hollows are filled
// again exactly (on the processor, every few dozen steps). The map's edge is where water leaves, at its own height
// (the base level: rivers cut down to it, the edge itself is not cut).
// THE BORDER WEARS DOWN (uEdgeWear): the outermost row never being cut, high ground there stood as a wall round the
// map while the land inside it wore away. With this on, an edge cell follows the ground just inside it down (never
// up). It follows that cell's WATER level, not its bed: a hollow inside the border fills to the level it spills at, and
// an edge that dropped to the hollow's bed would be a new, lower way out for the whole land (tried first: the lowest
// outlet of one land sank 350 m and every canyon cut down after it). So the lowest outlets stay where they are, the
// edge is still where water leaves, and nothing runs away. (UP keeps the same rule from one size to the next.)
const erode = (head, wear) => COMMON + `
uniform sampler2D uLand, uFlow, uRock; uniform float uDt, uK, uM, uNexp, uG, uGlake, uKsed, uEps, uL2, uSea, uIsland, uEdgeWear;${head}
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); int n = NI();
  vec4 lc = texelFetch(uLand, c, 0); float rock = lc.r, sed = lc.g, W = lc.b, h = rock + sed;
  vec4 fc = texelFetch(uFlow, c, 0); float A = fc.r, Qs = fc.g;
  bool edge = c.x == 0 || c.y == 0 || c.x == n - 1 || c.y == n - 1;
  bool sea = uIsland > 0.5 && h < uSea;
  float best = 0.0, Wr = W, minW = 1e30, maxH = -1e30;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k];
    if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0);
    float s = (W - lj.b) / (DIST[k] * uCell); if (s > best) { best = s; Wr = lj.b; }
    minW = min(minW, lj.b + uEps * DIST[k]); maxH = max(maxH, lj.r + lj.g);
  }
  bool lake = W > h + 1e-3 && !edge;
  float er = 0.0, es = 0.0, dep = 0.0;
  if (!lake && !sea && !edge && best > 0.0) {
    float an = pow(max(A, 1.0) / uL2, uM) * uN * uDt * uK * pow(best / 0.3, uNexp - 1.0);
    float kS = an * uKsed, kR = an / hardAt(rock, texelFetch(uRock, c, 0));${wear}
    float eS = h - (h + kS * Wr) / (1.0 + kS);                     // all of it through sediment
    if (sed >= eS) es = max(0.0, eS);
    else { es = sed; float f = 1.0 - sed / max(eS, 1e-9); er = max(0.0, (h - (h + kR * Wr) / (1.0 + kR)) * f); }
  }
  if (!sea) {
    dep = uDt * (lake ? uGlake : uG) * Qs / max(A, 1.0);
    float room = lake ? W - h : max(0.0, max(minW, h) - h + 0.02 * (maxH - h));
    dep = clamp(dep, 0.0, room + (es + er));
  }
  float sedN = sed - es + dep, rockN = rock - er, hN = rockN + sedN;
  // (a guard: silt laid down never builds a cell above its own old height or its highest neighbour (a filled level gone
  // wrong could otherwise pile it without end: the "spikes to the sky"), and a step that went wrong keeps the old land)
  float capH = max(h, maxH);
  if (hN > capH) { sedN = max(0.0, sedN - (hN - capH)); hN = rockN + sedN; }
  if (edge && uEdgeWear > 0.5) {
    vec4 li = texelFetch(uLand, clamp(c, ivec2(1), ivec2(n - 2)), 0); float inner = max(li.b, li.r + li.g);
    if (hN > inner) { float off = hN - inner, fromSed = min(sedN, off); sedN -= fromSed; rockN -= off - fromSed; hN = rockN + sedN; }
  }
  if (isnan(hN) || isinf(hN) || isnan(rockN) || isinf(rockN)) { rockN = rock; sedN = sed; hN = h; }
  // (a lake keeps its level until the next exact refill on the processor; running ground's surface is the ground)
  float WN = lake ? max(W, hN) : hN;
  if (sea) WN = max(hN, uSea);
  // sediment sent on: what was cut less what was laid down, as m³ per unit time
  float sent = (es + er - dep) * uCell * uCell / max(uDt, 1e-9);
  o = vec4(rockN, sedN, WN, sent);
}`;
export const ERODE = erode('', '');
// UNEVEN WEAR (Rivers): the same pass, but the rock's wear multiplied cell by cell by the WEAR map below, so some ground
// is cut faster than its neighbours. (ERODE itself is kept to the letter: a land made with even wear comes out the
// same to the last number.)
export const ERODE_UNEVEN = erode(' uniform sampler2D uWear;', ' kR *= texelFetch(uWear, c, 0).r;');
// WEAR: how readily each cell's rock wears, for uneven wear: a field in metres (the same at every size the rivers work
// at; a finer size only adds finer differences, down to about two cells), broad differences and fine ones together, so
// that gullies side by side do not grow alike. 1 on average-ish; at full strength between about a third and three.
export const WEAR = COMMON + `
uniform uint uSeed; uniform float uUneven;
out vec4 o;
void main() {
  vec2 w = worldOf(gl_FragCoord.xy);
  int oct = int(clamp(ceil(log2(400.0 / (uCell * 2.0))), 1.0, 10.0));
  float n = fbm(w / 400.0, uSeed + 7100u, oct, 0.72);
  o = vec4(exp(uUneven * 2.6 * n));
}`;

// UP: a size's land onto the next size up (twice the cells): its heights smoothly (bicubic: no steps at the old cells'
// edges), plus the finer detail of the big shapes that the coarser size could not hold (that size's own shapes less the
// coarser one's), so the land keeps its small bumps where the rivers have not been.
export const UP = COMMON + `
uniform sampler2D uLand, uBaseF, uBaseC; uniform float uNc, uGuard, uEdgeWear;
layout(location = 0) out vec4 o;
vec4 tap(sampler2D s, ivec2 c) { return texelFetch(s, clamp(c, ivec2(0), ivec2(int(uNc) - 1)), 0); }
vec4 cubic(float x) { float x2 = x * x, x3 = x2 * x; return vec4(-0.5 * x3 + x2 - 0.5 * x, 1.5 * x3 - 2.5 * x2 + 1.0, -1.5 * x3 + 2.0 * x2 + 0.5 * x, 0.5 * x3 - 0.5 * x2); }
vec4 bicubic(sampler2D s, vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q); vec4 wx = cubic(f.x), wy = cubic(f.y); vec4 sum = vec4(0.0);
  for (int b = 0; b < 4; b++) { vec4 row = wx.x * tap(s, i + ivec2(-1, b - 1)) + wx.y * tap(s, i + ivec2(0, b - 1)) + wx.z * tap(s, i + ivec2(1, b - 1)) + wx.w * tap(s, i + ivec2(2, b - 1)); sum += wy[b] * row; }
  return sum;
}
void main() {
  vec2 p = gl_FragCoord.xy * (uNc / uN);
  vec4 l = bicubic(uLand, p);
  float fine = texelFetch(uBaseF, ivec2(gl_FragCoord.xy), 0).r, detail = fine - bicubic(uBaseC, p).r;
  float rock = l.r + detail, sed = max(0.0, l.g);
  // (with forms by width: what the coarser size wore off is taken from a cell only down to the coarser land's own level.
  // Ground already lower than that (the floor at a cliff's foot, beside a worn form) is left as it is, to within 2 m:
  // no moat round a butte, no pit round a spire)
  if (uGuard > 0.5) rock = max(rock, min(fine, l.r) - 2.0);
  // (the wearing border: what the coarser size took off its edge is taken off a finer edge cell only down to the coarser
  // size's water level there; an edge cell already lower than that, a narrow way out the coarser size could not see,
  // stays at its own height. Otherwise each finer size would open a new, lower outlet)
  ivec2 fc = ivec2(gl_FragCoord.xy); int nf = NI();
  if (uEdgeWear > 0.5 && (fc.x == 0 || fc.y == 0 || fc.x == nf - 1 || fc.y == nf - 1)) {
    vec4 lc = tap(uLand, ivec2(floor(p)));
    float keep = min(fine, max(lc.b, lc.r + lc.g));
    if (rock + sed < keep) rock = keep - sed;
  }
  o = vec4(rock, sed, rock + sed, l.a * 0.25);
}`;

// STAGE 4, RAINDROPS. Each drop a texel of two textures: (x, y in cells; heading x, y) and (speed, water, sediment,
// steps lived; negative: gone). One step of every drop at once: it turns downhill (keeping some of its heading), moves
// a cell, and picks soil up where it can carry more (speed x water x slope) or lays it down where it can carry less or
// has run into a pit; it slows on the flat and dries as it goes. What it took or left is written beside it, to be
// splatted onto the land by points after.
export const DROP_INIT = COMMON + `
uniform uint uSeed; uniform float uP;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec2 r = vec2(hash1(c, uSeed), hash1(c, uSeed + 1u));
  // spread evenly: drop (i, j) of a P x P batch falls in its own patch of the land, somewhere in it
  vec2 pos = (vec2(c) + r) / uP * (uN - 3.0) + 1.5;
  o0 = vec4(pos, 0.0, 0.0); o1 = vec4(0.0, 1.0, 0.0, 0.0);
}`;
export const DROP_STEP = COMMON + `
uniform sampler2D uD0, uD1, uLand, uRock; uniform float uInertia, uCap, uErode, uDeposit, uEvap, uLife, uMinSlope, uGravity;
layout(location = 0) out vec4 o0; layout(location = 1) out vec4 o1; layout(location = 2) out vec4 oE;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
vec3 hgrad(vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q);
  float a = hAt(i), b = hAt(i + ivec2(1, 0)), c = hAt(i + ivec2(0, 1)), d = hAt(i + ivec2(1, 1));
  return vec3(mix(b - a, d - c, f.y), mix(c - a, d - b, f.x), mix(mix(a, b, f.x), mix(c, d, f.x), f.y));
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 d0 = texelFetch(uD0, c, 0), d1 = texelFetch(uD1, c, 0);
  oE = vec4(d0.xy, 0.0, 0.0);
  if (d1.w < 0.0) { o0 = d0; o1 = d1; return; }
  vec2 pos = d0.xy, dir = d0.zw; float speed = d1.x, water = d1.y, sed = d1.z, age = d1.w;
  vec3 g = hgrad(pos);
  dir = dir * uInertia - g.xy * (1.0 - uInertia);
  float len = length(dir);
  if (len < 1e-7) { float a = hash1(c, uint(age) + 91u) * 6.2831853; dir = vec2(cos(a), sin(a)); } else dir /= len;
  vec2 np = pos + dir;
  float fin = 0.0;
  if (np.x < 1.0 || np.y < 1.0 || np.x > uN - 1.0 || np.y > uN - 1.0) {
    // off the land: what it carries goes with it
    o0 = vec4(np, dir); o1 = vec4(0.0, 0.0, 0.0, -1.0); oE = vec4(pos, 0.0, water); return;
  }
  float hN = hgrad(np).z, dh = hN - g.z;                       // metres, this step
  float slope = -dh / uCell;
  // (metres of soil it can carry, the same at every size; steeper than 45° counts as 45°, or a drop over a cliff tears
  // the face out a cell at a time)
  float cap = max(min(slope, 1.0), uMinSlope) * speed * water * uCap * 0.04;
  float amt;
  if (sed > cap || dh > 0.0) {
    amt = dh > 0.0 ? min(dh, sed) : (sed - cap) * uDeposit;    // lay down (uphill: fill the pit it's in)
    // (no higher than about the ground round it: the rest it carries on)
    ivec2 cc = ivec2(floor(pos)); float avg = 0.0; for (int k = 0; k < 8; k++) avg += hAt(cc + OFF[k]) / 8.0;
    amt = min(amt, max(0.0, avg - hAt(cc)) + 0.02);
    sed -= amt;
  } else {
    vec4 l = at(uLand, ivec2(floor(pos)));
    float soft = l.g > 0.2 ? 1.0 : 1.0 / hardAt(l.r, at(uRock, ivec2(floor(pos))));
    // (over a face steeper than about 60° the water falls free instead of scouring it: the crumble works cliffs)
    float onFace = 1.0 - smoothstep(1.2, 3.0, slope);
    amt = -min((cap - sed) * uErode * min(soft, 2.0) * onFace, -dh);   // pick up (never deeper than the drop it just ran down)
    sed -= amt;
  }
  speed = sqrt(max(0.0, speed * speed + slope * uGravity)) * 0.98;   // faster downhill, slower up
  water *= 1.0 - uEvap; age += 1.0;
  if (age >= uLife || water < 0.02) { amt += sed; sed = 0.0; age = -1.0; }   // it dries: what it carries is left there
  o0 = vec4(np, dir); o1 = vec4(speed, water, sed, age);
  oE = vec4(pos, amt, water);
}`;
// SPLAT: the drops' soil onto the land, added up by blending (a texture of changes): each drop one point as wide as
// the brush, centred where it was, its soil taken or laid down spread over the brush (a cone; no blur after, the
// brush is all the smoothing there is), and the water that passed.
export const SPLAT_VS = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D;
uniform sampler2D uE, uLand; uniform float uP, uN, uBrush;
flat out float vAmt; flat out float vWater; flat out vec2 vPos; flat out float vNorm; flat out float vH;
void main() {
  int P = int(uP);
  vec4 e = texelFetch(uE, ivec2(gl_VertexID % P, gl_VertexID / P), 0);
  vPos = e.xy; vAmt = e.z; vWater = e.w;
  if (e.z == 0.0 && e.w == 0.0) { gl_Position = vec4(-9.0, -9.0, 0.0, 1.0); gl_PointSize = 1.0; vNorm = 1.0; vH = 0.0; return; }
  { int n = int(uN); vec2 q = e.xy - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q); ivec2 hi = ivec2(n - 1);
    vec4 a = texelFetch(uLand, clamp(i, ivec2(0), hi), 0), b = texelFetch(uLand, clamp(i + ivec2(1, 0), ivec2(0), hi), 0);
    vec4 c = texelFetch(uLand, clamp(i + ivec2(0, 1), ivec2(0), hi), 0), d = texelFetch(uLand, clamp(i + ivec2(1, 1), ivec2(0), hi), 0);
    vH = mix(mix(a.r + a.g, b.r + b.g, f.x), mix(c.r + c.g, d.r + d.g, f.x), f.y); }
  // (the brush's weights summed over exactly the cells this point covers where it sits, so every drop's soil is put
  // down whole wherever in its cell the drop is: a fixed sum left a pattern of dots on even slopes)
  float r = uBrush + 0.5, sum = 0.0;
  for (int j = -4; j <= 4; j++) for (int i = -4; i <= 4; i++) {
    vec2 cc = floor(e.xy) + vec2(float(i), float(j)) + 0.5, d = abs(cc - e.xy);
    if (d.x < r && d.y < r) sum += max(0.0, 1.0 - length(cc - e.xy) / r);
  }
  vNorm = max(sum, 1e-3);
  gl_PointSize = 2.0 * uBrush + 1.0;
  gl_Position = vec4(e.xy / uN * 2.0 - 1.0, 0.0, 1.0);
}`;
export const SPLAT_FS = `#version 300 es
precision highp float; precision highp sampler2D;
uniform float uBrush; uniform sampler2D uLand;
flat in float vAmt; flat in float vWater; flat in vec2 vPos; flat in float vNorm; flat in float vH;
out vec4 o;
void main() {
  float d = length(gl_FragCoord.xy - vPos), w = max(0.0, 1.0 - d / (uBrush + 0.5));
  // (the brush never reaches a cell standing above the drop: a drop at a cliff's foot does not wear the cliff from
  // below, nor heap soil on top of it)
  vec4 l = texelFetch(uLand, ivec2(gl_FragCoord.xy), 0);
  w *= 1.0 - smoothstep(0.3, 1.5, l.r + l.g - vH);
  if (w <= 0.0) discard;
  o = vec4(vAmt * w / vNorm, vWater * w / vNorm, 0.0, 0.0);
}`;
// APPLY: the changes onto the land. Taking comes off the loose sediment first, then the rock, never below the lowest
// neighbour (so the many drops of one step don't dig a pit); laying down adds sediment, no higher than about its
// neighbours' average. The water that passed is kept (where water ran: the green, and the Rivers view).
export const APPLY = COMMON + `
uniform sampler2D uLand, uDelta, uWet;
layout(location = 0) out vec4 o; layout(location = 1) out vec4 oW;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 d = texelFetch(uDelta, c, 0);
  float rock = l.r, sed = l.g, h = rock + sed, lo = 1e30, avg = 0.0;
  for (int k = 0; k < 8; k++) { vec4 lj = at(uLand, c + OFF[k]); lo = min(lo, lj.r + lj.g); avg += (lj.r + lj.g) / 8.0; }
  float ch = d.r;
  if (ch < 0.0) { float e = min(-ch, max(0.0, h - lo)); float es = min(sed, e); sed -= es; rock -= e - es; }
  // (laid down: filling up to about its neighbours' average, no higher: piling up to the highest neighbour, as this
  // first did, built spikes at every cliff's foot, a checkerboard of pits and heaps)
  else if (ch > 0.0) sed += min(ch, max(0.0, avg - h) + 0.02);
  // (from here on the land's third and fourth numbers are the fallen rock: how deep, and the height it fell from)
  o = vec4(rock, sed, 0.0, 0.0);
  oW = texelFetch(uWet, c, 0) + vec4(d.g, 0.0, 0.0, 0.0);
}`;

// KEEP_FALL (stage 6, after the water has run over the scree): the land as the water left it, with the fallen rock's own
// numbers kept from before (how deep, no deeper now than the loose ground that is left; the height it fell from).
export const KEEP_FALL = COMMON + `
uniform sampler2D uLand, uOld; out vec4 o;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); vec4 a = texelFetch(uLand, c, 0), b = texelFetch(uOld, c, 0); o = vec4(a.r, a.g, min(b.b, a.g), b.a); }`;

// STAGE 6, CRUMBLE (thermal erosion): wherever the ground between two cells is steeper than the higher cell's material
// will stand, some of the higher one slides down onto the lower one as loose rock. Hard rock stands nearly upright, soft
// rock at a gentler angle, loose rock gentler still, so the hard bands stay as steps and the soft ones lean back into
// ledges, and the fallen rock heaps at the cliffs' feet in fans and cones. Each pair is worked out the same way from both
// sides, so nothing is made or lost. THE FALLEN ROCK is followed as it goes: the land's third number is how deep the
// fallen rock lies (part of the loose ground), its fourth the height it broke off at (the band it came from; mixed as
// heaps from different heights mix), so the colour and the boulders can be the layer's.
export const CRUMBLE = COMMON + `
uniform sampler2D uLand, uRock; uniform float uTanHard, uTanSoft, uTanScree, uRate, uScreeDepth, uCreep;
out vec4 o;
float holds(vec4 l, vec4 rf) {
  if (l.g > uScreeDepth) return uTanScree;
  float hd = hardAt(l.r, rf);
  return mix(uTanSoft, uTanHard, smoothstep(0.8, 2.5, hd));
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 lc = texelFetch(uLand, c, 0); vec4 rc = texelFetch(uRock, c, 0);
  float h = lc.r + lc.g, tc = holds(lc, rc), out_ = 0.0, in_ = 0.0, talIn = 0.0, orgIn = 0.0;
  for (int k = 0; k < 8; k++) {
    ivec2 j = c + OFF[k]; if (!inside(j)) continue;
    vec4 lj = texelFetch(uLand, j, 0); float hj = lj.r + lj.g, d = DIST[k] * uCell, dh = h - hj;
    // (loose ground on loose ground also creeps a little, smoothing small steps in a talus slope)
    float creep = (lc.g > uScreeDepth && lj.g > uScreeDepth) ? uCreep * abs(dh) : 0.0;
    // (each pair's share held under 11% of the drop between them, the same from both sides: with eight neighbours a cell
    // can then never shed more than its drop, so nothing overshoots and rocks back and forth; a high Loose creep did,
    // a little further each step, into towers to the sky)
    if (dh > 0.0) out_ += min(uRate * max(0.0, dh - tc * d) + creep, 0.11 * dh);
    else {
      float f = min(uRate * max(0.0, -dh - holds(lj, texelFetch(uRock, j, 0)) * d) + creep, 0.11 * (-dh));
      in_ += f;
      // (what comes down: from loose ground its share of fallen rock, from bare rock all of it, broken off its top)
      if (lj.g > uScreeDepth) { float sh = clamp(lj.b / max(lj.g, 1e-4), 0.0, 1.0); talIn += f * sh; orgIn += f * sh * lj.a; }
      else { talIn += f; orgIn += f * lj.r; }
    }
  }
  float sed = lc.g, rock = lc.r, es = min(sed, out_), tal = lc.b;
  tal -= es * clamp(tal / max(sed, 1e-4), 0.0, 1.0);
  sed -= es; rock -= out_ - es; sed += in_;
  float talN = min(tal + talIn, sed), org = talN > 1e-4 ? (max(tal, 0.0) * lc.a + orgIn) / max(tal + talIn, 1e-4) : 0.0;
  o = vec4(rock, sed, max(talN, 0.0), org);
}`;

// (the fallen-rock numbers cleared: a land that skipped the raindrops still has the rivers' filled surface there)
export const CLEAN = HEADER + `uniform sampler2D uLand; out vec4 o; void main() { vec4 l = texelFetch(uLand, ivec2(gl_FragCoord.xy), 0); o = vec4(l.r, l.g, 0.0, 0.0); }`;

// STAGE 5, WEATHERING. Each round loosens rock where it is open to the weather (the loosened rock stays where it is,
// counted as fallen rock, for the crumbling after each round to carry down):
//   THIN ROCK WEARS FASTER: in 16 directions, how far the ground drops away within half the fin width; rock open on
//     many sides (a crest, a spur's end, a pinnacle) wears, and rock open on two opposite sides (a fin thinner than the
//     fin width) wears much faster, a share of its whole height above its foot each round, so it comes down.
//   FROST: water freezing in cracks breaks rock off: more in the stage-2 cracks, on steep open faces, in soft rock, and
//     (by how much colder it is up high) toward the top of the land.
// Harder rock wears more slowly in both.
export const WEATHER = COMMON + `
uniform sampler2D uLand, uRock; uniform float uWear, uFin, uFrost, uFrostHigh, uHmin, uHmax, uLower;
out vec4 o;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  // (hard rock wears far more slowly: a column of hard rock stands while a fin of soft rock comes down)
  // (written without pow of a quotient: on one graphics path pow(1.2 / hd, 1.5) came out as if it were hd to the 1.5)
  float h = l.r + l.g, hd = hardAt(l.r, rf), q = 1.2 / max(hd, 0.05), soft = clamp(q * sqrt(q), 0.05, 2.0);
  float loose = 0.0;
  if (uWear > 0.0) {
    float R = max(1.0, uFin * 0.5 / uCell), open[16], lowest = h;
    for (int k = 0; k < 16; k++) {
      float a = float(k) * 0.3926991; vec2 d = vec2(cos(a), sin(a));
      float hr = min(hAt(c + ivec2(round(d * R))), hAt(c + ivec2(round(d * R * 0.5))));
      open[k] = smoothstep(0.6, 1.4, (h - hr) / (R * uCell)); lowest = min(lowest, hr);
    }
    float frac = 0.0, thin = 0.0;
    for (int k = 0; k < 16; k++) frac += open[k] / 16.0;
    for (int k = 0; k < 8; k++) thin = max(thin, min(open[k], open[k + 8]));
    // (a share of its height above the ground round it: much for a thin fin, a little for an open crest)
    float share = uWear * (0.05 * frac * frac + 0.22 * thin) * soft;
    loose += clamp(share, 0.0, 0.6) * (h - lowest);
  }
  if (uFrost > 0.0) {
    float gx = hAt(c + ivec2(1, 0)) - hAt(c - ivec2(1, 0)), gz = hAt(c + ivec2(0, 1)) - hAt(c - ivec2(0, 1));
    float slope = length(vec2(gx, gz)) / (2.0 * uCell);
    // (mostly in the cracks, a little elsewhere and that unevenly, so faces break up rather than being planed down)
    float crack = 0.1 + clamp((1.0 - rf.y) * 1.8, 0.0, 1.0) * (0.8 + 0.4 * gnoise(worldOf(gl_FragCoord.xy) / max(uCell * 6.0, 12.0), 1500u));
    float up = clamp((h - uHmin) / max(uHmax - uHmin, 1.0), 0.0, 1.0);
    float cold = mix(1.0, 1.7 * smoothstep(0.1, 0.9, up), uFrostHigh);
    loose += uFrost * 1.2 * crack * smoothstep(0.6, 1.8, slope) * clamp(1.4 / hd, 0.3, 2.0) * cold;
  }
  loose = clamp(loose, 0.0, max(l.r - (uHmin - 50.0), 0.0));
  // (soft rock worn down and washed away: the whole surface lowered where the rock is soft, hardly where hard, so hard
  // beds turned on end stand up as fins)
  float inv = 1.0 / max(hd, 0.05), gone = uLower * min(1.0, inv * inv) * (l.g < 0.5 ? 1.0 : 0.3);   // (no pow: see above)
  l.r -= gone;
  // the loosened rock: off the rock, onto the loose ground, as fallen rock from about the middle of the slab
  float tal = l.b + loose, org = tal > 1e-4 ? (l.b * l.a + loose * (l.r - 0.5 * loose)) / tal : 0.0;
  o = vec4(l.r - loose, l.g + loose, tal, org);
}`;

// CAULIFLOWER: rounded billows on the rock (the weathered, bumpy relief of his pictures), bigger on hard rock, fading
// under deep loose ground and on faces steeper than about 60° (where a height map can only shift a cliff's edge about).
export const BILLOW = COMMON + `
uniform sampler2D uLand, uRock; uniform float uAmp, uSize; uniform uint uSeed;
out vec4 o;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  vec2 w = worldOf(gl_FragCoord.xy), q = w / uSize; float b = 0.0, a = 1.0, nrm = 0.0;
  for (int i = 0; i < 4; i++) { b += a * (1.0 - abs(gnoise(q, uSeed + 1200u + uint(i) * 53u))); nrm += a; q = ROT * q * 2.17 + 3.1; a *= 0.5; }
  float gx = hAt(c + ivec2(1, 0)) - hAt(c - ivec2(1, 0)), gz = hAt(c + ivec2(0, 1)) - hAt(c - ivec2(0, 1));
  float slope = length(vec2(gx, gz)) / (2.0 * uCell);
  float hardF = mix(0.5, 1.2, smoothstep(0.8, 2.5, hardAt(l.r, rf)));
  float add = uAmp * (b / nrm - 0.62) * hardF * (1.0 - smoothstep(0.5, 3.0, l.g)) * (1.0 - smoothstep(1.2, 2.5, slope));
  o = vec4(l.r + add, l.g, l.b, l.a);
}`;

// THE FALLEN-ROCK MAP (kept for later passes, and what the boulders are placed from): how deep the fallen rock lies (m),
// the height it broke off at (m), how hard that rock was, and how far the ground rises within ~6 cells (the cliff above).
export const FALL = COMMON + `
uniform sampler2D uLand, uRock;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g, up = 0.0;
  // (the cliff above: how far the ground rises within ~40 m, or 12 cells at the least)
  float reach = max(12.0, 40.0 / uCell);
  for (int k = 0; k < 8; k++) for (int r = 1; r <= 6; r++) { vec4 lj = at(uLand, c + ivec2(round(vec2(OFF[k]) * reach * float(r) / 6.0))); up = max(up, lj.r + lj.g - h); }
  // (fallen rock only counts where it can lie: on the apron, gentler than about 33°)
  vec4 a = at(uLand, c + ivec2(1, 0)), b = at(uLand, c - ivec2(1, 0)), d = at(uLand, c + ivec2(0, 1)), e = at(uLand, c - ivec2(0, 1));
  float slope = length(vec2(a.r + a.g - b.r - b.g, d.r + d.g - e.r - e.g)) / (2.0 * uCell);
  float lies = 1.0 - smoothstep(0.5, 0.68, slope);
  o = vec4(l.b * lies, l.a, l.b > 0.05 ? hardAt(l.a, rf) : 0.0, up);
}`;

// STAGE 8, COLOUR FROM THE LAND: the band table's colour for the rock showing (its height plus the wobble), on steep
// ground; flat tops paler (the cap, weathered); scree where loose rock lies on a slope; where much water gathers on
// flatter ground, green; lake beds darker. Off: one plain colour (so the Shaded view shows the land's shape alone).
export const COLOUR = COMMON + `
uniform sampler2D uLand, uRock, uLutC, uArea, uWet, uLake;
uniform float uOn, uGreen, uScreeAmt, uFlatPale, uNoise, uWetLo, uCellArea, uAreaOn, uDrops, uFloorDark, uSiltGreen, uClump, uTopGreen, uHlo, uHhi, uBench, uCapZ, uCapOnly;
uniform vec3 cScree, cSoil, cGrass, cPlain, cCap;
uniform uint uSeed;
out vec4 o;
float hOf(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
vec3 srgb2lin(vec3 c) { return pow(c, vec3(2.2)); }
float slope0() { ivec2 c = ivec2(gl_FragCoord.xy); return length(vec2(hOf(c + ivec2(1, 0)) - hOf(c - ivec2(1, 0)), hOf(c + ivec2(0, 1)) - hOf(c - ivec2(0, 1)))) / (2.0 * uCell); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g;
  vec2 g = vec2(hOf(c + ivec2(1, 0)) - hOf(c - ivec2(1, 0)), hOf(c + ivec2(0, 1)) - hOf(c - ivec2(0, 1))) / (2.0 * uCell);
  float slope = length(g);
  if (uOn < 0.5) { o = vec4(cPlain, 0.0); return; }
  vec2 w = worldOf(gl_FragCoord.xy);
  float veg = 0.0;
  float t = (l.r + rf.x - uLutZ.x) * uLutZ.y;
  // (the band's own colour on faces; on gentler slopes the bands' colour evened out over ±12 m, so a rounded hill is not
  // ringed with stripes)
  vec3 sharpC = texture(uLutC, vec2(clamp(t, 0.0, 1.0), 0.5)).rgb, evenC = vec3(0.0);
  for (int k = -3; k <= 3; k++) evenC += texture(uLutC, vec2(clamp(t + float(k) * 4.0 * uLutZ.y, 0.0, 1.0), 0.5)).rgb / 7.0;
  // (bands carried across gentle ground too, as rings and benches, where uBench is up: a layered wall's lower benches)
  vec3 rockC = mix(evenC, sharpC, max(smoothstep(0.9, 1.5, slope0()), uBench));
  // (a little noise, finer than the bands, so a face isn't flat paint)
  float nz = fbm(w / 9.0, uSeed + 500u, 3, 0.55), big = fbm(w / 160.0, uSeed + 600u, 4, 0.5);
  rockC *= 1.0 + uNoise * (0.22 * nz + 0.12 * big);
  float steep = smoothstep(0.35, 0.9, slope);
  // flat ground: hard rock (the cap, a hard band) bare and weathered pale, with soft blotches; soft rock weathered
  // into soil
  float blot = fbm(w / 55.0, uSeed + 700u, 4, 0.55), bumps = fbm(w / 14.0, uSeed + 800u, 3, 0.5);
  float hardness = smoothstep(0.9, 2.2, hardAt(l.r, rf));
  // (pale only on the cap rock itself (uCapOnly, round 2): other hard beds on the flat keep their own colour, so no
  // pale blotches all over; off, as round 1: every bare hard flat paled)
  float onCap = uCapZ > 0.0 ? smoothstep(uCapZ - 3.0, uCapZ + 1.0, l.r + rf.x) : 0.0;
  vec3 bare = mix(rockC, cCap, uFlatPale * (uCapOnly > 0.5 ? onCap : 1.0)) * (1.0 + uNoise * (0.16 * blot + 0.1 * bumps));
  vec3 flatC = mix(cSoil * (1.0 + uNoise * 0.2 * nz), bare, uCapOnly > 0.5 ? max(hardness, onCap) : hardness);
  vec3 col = mix(flatC, rockC, steep);
  // loose ground: the fallen rock (talus) the colour of the band it broke off, mixed with the scree colour; the rest
  // (mud the water laid down) soil, darker and mottled on the floors
  float tal = clamp(l.b, 0.0, l.g), silt = max(0.0, l.g - tal);
  float loose = smoothstep(0.4, 3.0, l.g) * uScreeAmt;
  vec3 fromC = texture(uLutC, vec2(clamp((l.a + rf.x - uLutZ.x) * uLutZ.y, 0.0, 1.0), 0.5)).rgb;
  // (fallen rock on a gentle slope is the apron: the scree colour, a little of the band it fell from)
  vec3 screeC = mix(mix(cScree, rockC, 0.25), fromC, 0.35 * smoothstep(0.3, 2.0, tal)) * (1.0 + uNoise * 0.25 * nz);
  float mottle = smoothstep(-0.35, 0.35, fbm(w / 90.0, uSeed + 900u, 4, 0.55)) * 0.65 + smoothstep(-0.3, 0.3, fbm(w / 24.0, uSeed + 950u, 3, 0.55)) * 0.35;
  vec3 soilC = cSoil * (1.0 + uNoise * 0.2 * nz) * mix(1.0, mix(0.62, 1.0, mottle), uFloorDark * smoothstep(0.3, 2.5, silt));
  col = mix(col, mix(soilC, screeC, max(smoothstep(0.12, 0.45, slope), smoothstep(0.5, 2.0, tal - silt))), loose);
  // green: where water gathers (drainage area, and the raindrops' trails) on gentle ground
  // (the most water gathered near here, not only in the channel itself: valley floors green across, not in lines)
  float A = uCellArea;
  if (uAreaOn > 0.5) {
    A = own(uArea, c).r;
    for (int k = 0; k < 8; k++) { A = max(A, own(uArea, clampC(c + OFF[k] * 3)).r * 0.8); A = max(A, own(uArea, clampC(c + OFF[k] * 8)).r * 0.6); A = max(A, own(uArea, clampC(c + OFF[k] * 18)).r * 0.35); }
  }
  float wet = smoothstep(uWetLo, uWetLo + 3.0, log(max(A, uCellArea) / uCellArea));
  wet = max(wet, smoothstep(20.0, 120.0, own(uWet, c).r / max(uDrops, 1.0)) * 0.5);
  // (and where the water's mud lies deep: the floors green across, patchy)
  wet = max(wet, uSiltGreen * smoothstep(0.5, 4.0, silt) * mix(0.35, 1.0, mottle));
  // GREEN POOLED ON THE FLOORS: only low in its surroundings (the floor of a valley, not a channel on a slope or a cap),
  // flat, wet; as clumps (trees, bushes) with paler ground between them, darker in the clumps' middles
  float lo = 1e9, hi = -1e9;
  for (int k = 0; k < 8; k++) { float hk = hOf(c + OFF[k] * 20); lo = min(lo, hk); hi = max(hi, hk); float hm = hOf(c + OFF[k] * 9); lo = min(lo, hm); hi = max(hi, hm); }
  // (low here and low in the whole land: a broad flat cap is not a floor)
  float low = (1.0 - smoothstep(0.2, 0.55, (h - lo) / max(hi - lo, 5.0))) * (1.0 - smoothstep(0.35, 0.6, (h - uHlo) / max(uHhi - uHlo, 1.0)));
  float cl = crackDist(w / max(uClump, 1.0), uSeed + 777u), clump = smoothstep(0.05, 0.3, cl) * smoothstep(-0.25, 0.35, fbm(w / max(uClump * 4.0, 4.0), uSeed + 780u, 3, 0.5));
  float green = uGreen * wet * low * (1.0 - smoothstep(0.08, 0.25, slope));
  vec3 grassC = cGrass * mix(1.0, mix(0.62, 1.05, mottle), uFloorDark) * mix(1.0, 0.72, smoothstep(0.15, 0.4, cl));
  col = mix(col, grassC, clamp(green * mix(0.35, 1.0, clump), 0.0, 1.0));
  // GREEN ON TOPS (moss, lichen, trees on pillar and mesa tops): flat high hard rock
  float topHard = smoothstep(0.9, 2.2, hardAt(l.r, rf)) * (1.0 - smoothstep(0.15, 0.45, slope)) * smoothstep(0.55, 0.85, (h - lo) / max(hi - lo, 5.0));
  col = mix(col, cGrass * mix(1.1, 0.75, smoothstep(0.1, 0.35, cl)), clamp(uTopGreen * topHard * mix(0.5, 1.0, clump), 0.0, 1.0));
  // (how much grows here, kept in the colour's fourth number for the trees: the floors' clumps and the green tops)
  veg = clamp(green * mix(0.3, 1.0, clump) + uTopGreen * topHard * clump, 0.0, 1.0);
  // lake beds
  float depth = own(uLake, c).r - h;
  if (depth > 0.0) { col = mix(col, col * vec3(0.55, 0.6, 0.55), smoothstep(0.0, 3.0, depth)); veg = 0.0; }
  o = vec4(clamp(col, 0.0, 1.0), veg);
}`;

// COLOUR_SAND (the dinosaur island's beaches, Lakes: "Sand"): COLOUR with sand laid over where the lakes stage found low
// gentle shore (uSand, 0..1, soft at its edges, on into the shallows), mottled a little; nothing grows on it. (Its own
// program: COLOUR is kept to the letter.)
const SAND_U = 'uniform vec3 cScree, cSoil, cGrass, cPlain, cCap;', SAND_AT = '  // lake beds\n';
if (COLOUR.split(SAND_U).length !== 2 || COLOUR.split(SAND_AT).length !== 2) throw new Error('COLOUR_SAND: the colour pass is not as expected');
export const COLOUR_SAND = COLOUR.replace(SAND_U, SAND_U + ' uniform sampler2D uSand; uniform vec3 cSand;').replace(SAND_AT, `  // sand on the beaches (paler where it is dry, a little mottled), nothing growing on it
  float sd = own(uSand, c).r;
  if (sd > 0.0) { col = mix(col, cSand * (1.0 + uNoise * (0.08 * nz + 0.06 * big)), sd); veg *= 1.0 - sd; }
` + SAND_AT);


// STAGE 9, THE LIGHT (worked out once, not each frame): the ground's normal, the sun's shadow (each cell looks toward
// the sun across the land) and how much of the sky each cell sees (ambient occlusion: the highest horizon in a ring of
// directions). Heights times the view's exaggeration, so the light matches what is drawn.
export const LIGHT = COMMON + `
uniform sampler2D uLand, uLake; uniform vec3 uSun; uniform float uExag, uAoRadius;
layout(location = 0) out vec4 oN; layout(location = 1) out vec4 oL;
float sh(ivec2 c) { c = clampC(c); vec4 l = texelFetch(uLand, c, 0); return max(l.r + l.g, own(uLake, c).r) * uExag; }
float shf(vec2 p) {
  vec2 q = p - 0.5; ivec2 i = ivec2(floor(q)); vec2 f = q - floor(q);
  return mix(mix(sh(i), sh(i + ivec2(1, 0)), f.x), mix(sh(i + ivec2(0, 1)), sh(i + ivec2(1, 1)), f.x), f.y);
}
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec2 p = gl_FragCoord.xy;
  float h = sh(c);
  vec3 nrm = normalize(vec3(-(sh(c + ivec2(1, 0)) - sh(c - ivec2(1, 0))), 2.0 * uCell, -(sh(c + ivec2(0, 1)) - sh(c - ivec2(0, 1)))));
  // the sun: march toward it, a soft edge from how near the ray passes over the ground
  vec2 sd = normalize(uSun.xz); float rise = uSun.y / length(uSun.xz);   // metres up per metre along
  float lit = 1.0, t = 1.0;
  for (int i = 0; i < 160; i++) {
    vec2 q = p + sd * t; if (q.x < 0.0 || q.y < 0.0 || q.x > uN || q.y > uN) break;
    float above = h + 1.0 + rise * t * uCell - shf(q);
    lit = min(lit, clamp(above / (t * uCell * 0.03) , 0.0, 1.0));
    if (lit <= 0.0) break;
    t += max(1.0, t * 0.04);
  }
  // the sky: 12 directions, each the highest horizon within uAoRadius metres
  float sky = 0.0;
  for (int k = 0; k < 12; k++) {
    float a = (float(k) + hash1(c, 9u) * 0.5) * 0.5235988; vec2 dd = vec2(cos(a), sin(a)); float hor = 0.0, r = 1.0;
    for (int i = 0; i < 14; i++) {
      vec2 q = p + dd * r; if (q.x < 0.0 || q.y < 0.0 || q.x > uN || q.y > uN) break;
      hor = max(hor, (shf(q) - h) / (r * uCell));
      r *= 1.45; if (r * uCell > uAoRadius) break;
    }
    sky += 1.0 - hor / sqrt(1.0 + hor * hor);
  }
  sky /= 12.0;
  oN = vec4(nrm * 0.5 + 0.5, 1.0);
  oL = vec4(lit, sky, 0.0, 1.0);
}`;

// UNDERCUT (kept for the round-two passes: arches, caves, overhanging lips): for each cliff, how far its soft layer
// wanted to wash back BEYOND what a height map can show. Down the face to the cell's steepest lower neighbour, from a
// hard top: the first run of soft rock under it. Left free, soft rock would stand at the crumble's soft angle, so that
// run would reach back (its thickness / tan(soft angle)); the height map's face only shows (its thickness x the face's
// run / the face's drop) of that. The rest is the undercut a lip of the hard rock above would hang out over.
//   (metres wanted back beyond the face, top of the soft run m, bottom of it m, the face's downhill direction radians)
export const UNDERCUT = COMMON + `
uniform sampler2D uLand, uRock; uniform float uTanSoft, uOn;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g, best = 0.0, bd = 0.0; int bk = 0;
  for (int k = 0; k < 8; k++) { ivec2 j = c + OFF[k]; if (!inside(j)) continue; vec4 lj = texelFetch(uLand, j, 0); float s = (h - lj.r - lj.g) / DIST[k]; if (s > best) { best = s; bk = k; bd = h - lj.r - lj.g; } }
  o = vec4(0.0, 0.0, 0.0, atan(float(OFF[bk].y), float(OFF[bk].x)));
  float run = DIST[bk] * uCell;
  if (uOn < 0.5 || l.g > 0.5 || bd < 2.0 || bd / run < 1.2 || hardAt(l.r, rf) < 1.6) return;   // a hard-topped face steeper than ~50°
  // down the face a metre at a time (at most 96): past the hard top, then the soft run under it
  float stepZ = max(0.5, bd / 96.0), top = -1.0, bot = -1.0;
  for (int i = 1; i <= 96; i++) {
    float z = l.r - float(i) * stepZ; if (z < l.r - bd) break;
    bool soft = hardAt(z, rf) < 1.0;
    if (top < 0.0) { if (soft) top = z + stepZ; }
    else if (!soft) { bot = z + stepZ; break; }
  }
  if (top < 0.0) return;
  if (bot < 0.0) bot = l.r - bd;
  float t = top - bot, beyond = max(0.0, t / max(uTanSoft, 0.05) - run * t / bd);
  o = vec4(beyond, top, bot, o.a);
}`;

// CHUTES (with the raindrops, stage 4): water pouring off every cap edge combs the steep faces into rounded ribs with
// narrow chutes between, running straight down the fall line to the foot of the slope. Each cell takes the pattern of
// the nearby points of a loose lattice, each point with its own downhill direction (the face's, over ~a rib spacing),
// its own spacing and phase; the profile across a rib is broad and rounded on top, narrow and sharp at the chute. Deeper
// on taller, steeper faces; none on the flat (caps, floors, aprons).
// CHUTE EVENNESS: two makes of the pass. CHUTES is the comb as it first was, every chute alike and evenly spaced (its
// text is kept to the letter, so a land made with it comes out the same to the last number). CHUTES_UNEVEN, for an
// evenness under 100%, is as real ribs are: stretches of a face carry a few big gullies (up to 2.4 times the spacing
// apart, deeper and wider) and others many fine ribs (down to half the spacing); within a stretch the spacing is
// stretched and squeezed, so the gullies bunch and spread; and each chute is its own size.
const chutes = (uniforms, comb) => COMMON + `
${uniforms}
out vec4 o;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
float hW(vec2 w) { return hAt(ivec2(floor((w / uL + 0.5) * uN))); }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0);
  vec2 w = worldOf(gl_FragCoord.xy);
  float R = uSpacing * 1.2;
  // the face here, over a rib spacing: its steepness and its height
  float gx = hW(w + vec2(R, 0.0)) - hW(w - vec2(R, 0.0)), gz = hW(w + vec2(0.0, R)) - hW(w - vec2(0.0, R));
  float slope = length(vec2(gx, gz)) / (2.0 * R);
  float faceAmt = smoothstep(0.45, 0.95, slope);
  if (faceAmt <= 0.0 || uDepth <= 0.0) { o = l; return; }
  float Lp = uSpacing * 2.5, cut = 0.0, wsum = 0.0;
  vec2 g = floor(w / Lp);
  for (int j = -1; j <= 2; j++) for (int i = -1; i <= 2; i++) {
    vec2 cell = g + vec2(float(i), float(j)), P = (cell + 0.5) * Lp;
    float dd = length(w - P) / (Lp * 1.4); if (dd >= 1.0) continue;
    float wt = (1.0 - dd * dd) * (1.0 - dd * dd);
    vec2 dg = vec2(hW(P + vec2(R, 0.0)) - hW(P - vec2(R, 0.0)), hW(P + vec2(0.0, R)) - hW(P - vec2(0.0, R)));
    if (length(dg) < 1e-3) continue;
    vec2 down = -normalize(dg), across = vec2(-down.y, down.x);
    ivec2 ci = ivec2(cell);
${comb}  }
  if (wsum <= 0.0) { o = l; return; }
  cut /= wsum;
  // (as deep as the face is tall over a few spacings, at most uDepth)
  float relief = max(0.0, max(hW(w - vec2(gx, gz) / max(length(vec2(gx, gz)), 1e-3) * R * 2.0) - (l.r + l.g), 0.0));
  float depth = min(uDepth, 0.45 * relief + 0.2 * uDepth) * faceAmt * cut;
  float es = min(l.g, depth);
  o = vec4(l.r - (depth - es), l.g - es, l.b * (l.g > 0.0 ? (l.g - es) / l.g : 0.0), l.a);
}`;
export const CHUTES = chutes('uniform sampler2D uLand; uniform float uSpacing, uDepth; uniform uint uSeed;', `    float S = uSpacing * (0.75 + 0.5 * hash1(ci, uSeed + 61u)), ph = hash1(ci, uSeed + 62u);
    float u = dot(w - P, across) / S + ph + 0.15 * gnoise((w - P) / (S * 3.0), uSeed + 63u);
    float sn = abs(sin(3.14159265 * u));
    float rib = pow(sn, 0.35);                       // 1 on the rounded crest, falling sharply into the chute
    cut += (1.0 - rib) * (0.7 + 0.6 * hash1(ci, uSeed + 64u)) * wt; wsum += wt;
`);
export const CHUTES_UNEVEN = chutes('uniform sampler2D uLand; uniform float uSpacing, uDepth; uniform uint uSeed; uniform float uEven;', `    float un = 1.0 - uEven, hs = hash1(ci, uSeed + 61u), wide = mix(0.75 + 0.5 * hs, 0.5 + 1.9 * hs * hs, un);
    float S = uSpacing * wide, ph = hash1(ci, uSeed + 62u), q = dot(w - P, across) / S, row = float(ci.x) * 7.31 + float(ci.y) * 3.17;
    float u = q + ph + 0.15 * gnoise((w - P) / (S * 3.0), uSeed + 63u)
      + un * (0.9 * gnoise(vec2(q * 0.31, row), uSeed + 65u) + 0.45 * gnoise(vec2(q * 0.83, row + 11.0), uSeed + 66u));
    // (the chute this point belongs to: its own size, a few big ones; a big one deeper and wider)
    float big = hash1(ivec2(int(floor(u + 0.5)), ci.x * 31 + ci.y * 17), uSeed + 67u); big *= big;
    float rib = pow(abs(sin(3.14159265 * u)), mix(0.35, 0.3 + 0.75 * big, un));
    cut += (1.0 - rib) * (0.7 + 0.6 * hash1(ci, uSeed + 64u)) * mix(1.0, 0.3 + 2.1 * big, un) * pow(wide / (0.75 + 0.5 * hs), 0.8) * wt; wsum += wt;
`);

// SLOTS (with the weathering, stage 5): along the stage-2 cracks, near a cliff's rim (within `uReach` metres of where
// the ground drops away; or everywhere, for a stone forest), the rock is cut down into slots, so the band under the
// cap breaks into separate columns with dark gaps between them, or a plateau into free-standing pillars.
export const SLOTS = COMMON + `
uniform sampler2D uLand, uRock; uniform float uDepth, uReach, uEverywhere, uFloorH, uGone, uJointSize, uBelowH; uniform uint uRockSeed;
out vec4 o;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float crack = clamp((1.0 - rf.y) / 0.6, 0.0, 1.0);
  // (everywhere: some whole blocks between the cracks are cut down too, so the pillars stand apart with floors between)
  if (uEverywhere > 0.5 && uGone > 0.0) {
    vec2 p = worldOf(gl_FragCoord.xy) / uJointSize; ivec2 ip = ivec2(floor(p)); vec2 fp = p - floor(p); float md = 8.0; ivec2 best = ip;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      ivec2 g = ivec2(i, j); vec2 r = vec2(g) + 0.1 + 0.8 * vec2(hash1(ip + g, uRockSeed + 300u), hash1(ip + g, uRockSeed + 307u)) - fp; float d = dot(r, r);
      if (d < md) { md = d; best = ip + g; }
    }
    if (hash1(best, uRockSeed + 4321u) < uGone * (0.6 + 0.8 * clamp(0.5 + 0.5 * gnoise(vec2(best) * 0.15, uRockSeed + 99u), 0.0, 1.0))) crack = 1.0;
    // (the pillars left standing at different heights, each its own)
    else if (crack < 0.5) { float lower = uDepth * 0.4 * hash1(best, uRockSeed + 4322u); float es0 = min(l.g, lower); l.g -= es0; l.r -= lower - es0; }
  }
  if (crack <= 0.0 || uDepth <= 0.0) { o = l; return; }
  float h = l.r + l.g, R = max(1.0, uReach / uCell), drop = 0.0, lowest = h;
  for (int k = 0; k < 8; k++) for (int r = 1; r <= 4; r++) {
    float hr = hAt(c + ivec2(round(vec2(OFF[k]) * R * float(r) / 4.0)));
    drop = max(drop, (h - hr) / (R * uCell * float(r) / 4.0)); lowest = min(lowest, hr);
  }
  // (a rim: this cell on gentle ground at the top, with the ground falling away steeply within the reach; not every slope)
  float here = length(vec2(hAt(c + ivec2(1, 0)) - hAt(c - ivec2(1, 0)), hAt(c + ivec2(0, 1)) - hAt(c - ivec2(0, 1)))) / (2.0 * uCell);
  float rim = max(uEverywhere, smoothstep(1.0, 1.8, drop) * (1.0 - smoothstep(0.35, 0.7, here)));
  // (everywhere only below uBelowH: a field of hoodoos under an unbroken rim)
  if (uEverywhere > 0.5 && h > uBelowH) { o = l; return; }
  // (near a rim no deeper than the ground below the rim; everywhere, down to the floor of the land)
  float d = uEverywhere > 0.5 ? min(uDepth * crack, max(0.0, l.r - uFloorH)) : min(uDepth * crack * rim, max(0.0, h - lowest) * 0.9);
  float es = min(l.g, d);
  o = vec4(l.r - (d - es), l.g - es, l.b, l.a);
}`;
// SLOTS_TALL: the same, with tall and short stretches: a slow noise over the land (read at each block's middle, so a
// stone is lowered whole) says how much of every standing stone is left above the floor: stretches of tall stones,
// stretches of stumps, places where they are worn right down. (Its own program: the pass above stays as it is.)
const SLOT_STAND = '    else if (crack < 0.5) { float lower = uDepth * 0.4 * hash1(best, uRockSeed + 4322u); float es0 = min(l.g, lower); l.g -= es0; l.r -= lower - es0; }';
const SLOT_UNI = 'uniform float uDepth, uReach, uEverywhere, uFloorH, uGone, uJointSize, uBelowH;';
if (SLOTS.split(SLOT_STAND).length !== 2 || SLOTS.split(SLOT_UNI).length !== 2) throw new Error('SLOTS_TALL: the slots pass is not as expected');
export const SLOTS_TALL = SLOTS.replace(SLOT_UNI, SLOT_UNI + ' uniform float uTallVar, uTallSize;').replace(SLOT_STAND, `    else if (crack < 0.5) { float lower = uDepth * 0.4 * hash1(best, uRockSeed + 4322u);
      vec2 bw = (vec2(best) + 0.5) * uJointSize / uTallSize;
      float v = clamp(0.5 + 0.5 * (0.75 * gnoise(bw, uRockSeed + 771u) + 0.25 * gnoise(bw * 2.7, uRockSeed + 772u)), 0.0, 1.0);
      float keep = 1.0 - uTallVar * (1.0 - smoothstep(0.3, 0.7, v)), over = max(0.0, l.r + l.g - uFloorH);
      lower = max(lower, over - max(0.0, over - lower) * keep);
      float es0 = min(l.g, lower); l.g -= es0; l.r -= lower - es0; }`);


// SPIKES OFF (the last of the crumbling): a single cell standing above all eight of its neighbours (left by the
// weathering or the slots at a spur's end) is brought down to just above the highest of them.
export const DESPIKE = COMMON + `
uniform sampler2D uLand;
out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy);
  vec4 l = texelFetch(uLand, c, 0); float h = l.r + l.g, mx = -1e30, sum = 0.0;
  for (int k = 0; k < 8; k++) { vec4 lj = at(uLand, c + OFF[k]); float hj = lj.r + lj.g; mx = max(mx, hj); sum += hj; }
  float over = h - mx - 0.1 * uCell;
  if (over > 0.0) { float es = min(l.g, over); l.g -= es; l.r -= over - es; }
  o = l;
}`;

// JOINTS CUT THE CAP ROCK (stage 6, after the crumbling; "Cliffs break along joints"). A height map this coarse holds a
// butte's wall as a few cells of smooth sheet, and the rivers and the rain round what is left: play dough. Here the land
// itself is cut. Straight joints run right across the map in two directions at right angles (JOINT_GRID: lines at uneven
// spacing, so the blocks between them are of unequal width; each wide block split again into two or three), and the cap
// rock (everything above uBase) is made to follow them:
//   a block whose middle stands on the cap stands whole, flat on top at its own level, its sides straight down along
//     the joints: a wall of buttresses and square columns, some proud of their neighbours, with a square rim;
//   a block whose middle is off the cap falls: its rock comes down to the slope fallen rock lies at, rising from the
//     ground outside (uCone's first number), never below the cap's base, so the skirts under the cap are not touched;
//   some of the blocks at the wall's edge stand only part-way up: hard ledges, at one of two heights;
//   along some joints a cleft is cut, as deep as the wall at its mouth and climbing inward (uCone's second number);
//   here and there a small block just off the wall stands alone as a thumb, a gap all round it.
// CONE: for every cell the lowest of (ground somewhere near + a slope times the distance to it), for two slopes at once;
// one pass reaches one cell further. CONE_INIT starts it from the land's own height.
export const CONE_INIT = HEADER + `uniform sampler2D uLand; out vec4 o; void main() { vec4 l = texelFetch(uLand, ivec2(gl_FragCoord.xy), 0); o = vec4(l.r + l.g, l.r + l.g, 0.0, 0.0); }`;
export const CONE = COMMON + `
uniform sampler2D uSrc; uniform float uS1, uS2; out vec4 o;
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 v = texelFetch(uSrc, c, 0); float a = v.r, b = v.g;
  for (int k = 0; k < 8; k++) { ivec2 j = c + OFF[k]; if (!inside(j)) continue; vec4 q = texelFetch(uSrc, j, 0); float d = DIST[k] * uCell; a = min(a, q.r + uS1 * d); b = min(b, q.g + uS2 * d); }
  o = vec4(a, b, 0.0, 0.0);
}`;
// (the joints along one direction, in units of the block width: line i lies at i + 0.2 .. i + 0.8, so the blocks are 0.4
// to 1.6 wide; a block is split into one, two or three by its width, each split a little off the even place. Given a
// place u: the block's two sides (c.xy) and the part's two sides (f.xy), the block's number and the part's)
export const JOINT_GRID = `
float jointLine(int i, uint s) { return float(i) + 0.2 + 0.6 * hash1(ivec2(i, 77), s); }
void jointAxis(float u, uint s, out vec2 c, out vec2 f, out ivec2 id) {
  int i = int(floor(u - 0.5)); if (u < jointLine(i, s)) i--; else if (u >= jointLine(i + 1, s)) i++;
  c = vec2(jointLine(i, s), jointLine(i + 1, s)); float wd = c.y - c.x; int ns = wd < 0.75 ? 1 : wd < 1.25 ? 2 : 3, k = 0; f = c;
  for (int q = 1; q < 3; q++) { if (q >= ns) break; float b = c.x + wd * (float(q) + 0.3 * (hash1(ivec2(i, q), s + 3u) - 0.5)) / float(ns); if (u >= b) { f.x = b; k = q; } else { f.y = b; break; } }
  id = ivec2(i, i * 4 + k);
}`;
export const CUT = COMMON + JOINT_GRID + `
uniform sampler2D uLand, uRock, uCone; uniform float uW, uTurn, uBase, uTop, uClefts, uLedges, uThumbs, uBroken, uTanScree; uniform uint uSeed;
out vec4 o;
float hW(vec2 w) { vec4 l = at(uLand, ivec2(floor((w / uL + 0.5) * uN))); return l.r + l.g; }
vec2 gW(vec2 w) { return at(uCone, ivec2(floor((w / uL + 0.5) * uN))).rg; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 l = texelFetch(uLand, c, 0); float h0 = l.r + l.g;
  vec2 w = worldOf(gl_FragCoord.xy); float ca = cos(uTurn), sa = sin(uTurn);
  vec2 p = vec2(ca * w.x + sa * w.y, -sa * w.x + ca * w.y) / uW;
  vec2 cx, fx, cz, fz; ivec2 ix, iz; jointAxis(p.x, uSeed + 601u, cx, fx, ix); jointAxis(p.y, uSeed + 602u, cz, fz, iz);
#define UNTURN(q) (vec2(ca * (q).x - sa * (q).y, sa * (q).x + ca * (q).y) * uW)
  // (what stands: a block, or a part of one, whose middle is well up the cap rock; its top the highest of a few points on it)
  float thr = uBase + 0.3 * (uTop - uBase);
  vec2 cm = vec2(0.5 * (cx.x + cx.y), 0.5 * (cz.x + cz.y)), cw = vec2(cx.y - cx.x, cz.y - cz.x), fm = vec2(0.5 * (fx.x + fx.y), 0.5 * (fz.x + fz.y)), fw = vec2(fx.y - fx.x, fz.y - fz.x);
  float hc = hW(UNTURN(cm)), hf = hW(UNTURN(fm)), top = max(hc, hf);
  bool big = hc > thr, small = hf > thr;
  if (big) for (int k = 0; k < 8; k++) top = max(top, hW(UNTURN(cm + 0.3 * cw * vec2(OFF[k]))));
  else if (small) for (int k = 0; k < 4; k++) top = max(top, hW(UNTURN(fm + 0.25 * fw * vec2(OFF[k]))));
  ivec2 bid = big ? ivec2(ix.x, iz.x) : ivec2(ix.y, iz.y) + ivec2(5000, 0), pid = ivec2(ix.y, iz.y);
  vec2 cone = texelFetch(uCone, c, 0).rg;
  // (how far each side of this part is, in metres, and whether that side is a block's side too)
  vec2 ex = (p.x - fx.x < fx.y - p.x) ? vec2((p.x - fx.x) * uW, fx.x) : vec2((fx.y - p.x) * uW, fx.y);
  vec2 ez = (p.y - fz.x < fz.y - p.y) ? vec2((p.y - fz.x) * uW, fz.x) : vec2((fz.y - p.y) * uW, fz.y);
  float h = h0; bool stands = big || small;
  if (stands) {
    float cliff = max(top - uBase, 1.0);
    h = top - uBroken * cliff * hash1(bid, uSeed + 611u);
    // LEDGES: a part at the wall's edge (lower ground within reach of its middle) that stands only part-way up
    float reach = (gW(UNTURN(fm)).r - uBase) / max(uTanScree, 0.05);
    // (only on a whole standing block, never on a lone part: a spire keeps its full height; and by a slow noise more
    // than part by part, so the parts along a stretch of wall step down together into a bench, not one here and there)
    if (uLedges > 0.0 && big && reach < 0.6 * uW) {
      vec2 wf = UNTURN(fm);
      float pick = 0.2 * hash1(pid, uSeed + 612u) + 0.8 * (0.5 + 0.5 * gnoise(wf / (3.0 * uW), uSeed + 613u));
      if (pick < 0.3 + 0.35 * uLedges) {
        float lower = step(0.5 + 0.5 * gnoise(wf / (5.0 * uW), uSeed + 614u), 0.5);
        float share = mix(0.68, 0.36, lower) + 0.06 * gnoise(wf / (6.0 * uW), uSeed + 615u);
        h = uBase + cliff * share - 3.0 * hash1(pid, uSeed + 616u);
      }
    }
    // CLEFTS: along a joint, for a stretch of it, the rock cut down to a floor that is the ground outside at the mouth
    // and climbs inward; a block's side opens more often and deeper than a split inside a block
    if (uClefts > 0.0) {
      float wc = max(1.0 * uCell, 0.035 * uW);
      for (int a = 0; a < 2; a++) {
        vec2 e = a == 0 ? ex : ez; if (e.x >= wc * 1.6) continue;
        float along = a == 0 ? p.y : p.x; bool side = a == 0 ? (e.y == cx.x || e.y == cx.y) : (e.y == cz.x || e.y == cz.y);
        // (a cleft runs for a long stretch of its joint, four block widths: it ends where its floor has climbed to the top,
        // well inside a mesa, and a spire is cut right through or not at all, never left with a pocket in it)
        ivec2 line = ivec2(int(floor(e.y * 64.0)) + a * 7919, int(floor(along / 4.0 + hash1(ivec2(int(floor(e.y * 64.0)), a), uSeed + 621u))));
        float r = hash1(line, uSeed + 622u), open = uClefts * (side ? 0.8 : 0.3);
        if (r >= open) continue;
        float deep = (0.55 + 0.45 * hash1(line, uSeed + 623u)) * (1.0 - smoothstep(wc * (0.7 + 0.9 * hash1(line, uSeed + 624u)), wc * 1.6, e.x));
        h = min(h, mix(h, max(cone.g, uBase - 2.0), deep));
      }
    }
  } else {
    // (fallen: the cap rock here comes down to the slope fallen rock lies at, never under the cap's base)
    if (h0 > uBase) h = min(h0, max(cone.r, uBase));
    // THUMBS: a small part right beside standing rock left standing alone, a gap all round it
    if (uThumbs > 0.0 && hash1(pid, uSeed + 631u) < 0.4 * uThumbs) {
      float nb = 0.0;
      for (int k = 0; k < 4; k++) nb = max(nb, hW(UNTURN(fm + (0.5 * fw + 0.3) * vec2(OFF[k]))));
      vec2 hs = min(0.5 * fw * uW - 1.6 * uCell, vec2(0.2 * uW + 0.5 * uCell)), dd = abs(p - fm) * uW;
      if (nb > thr && min(hs.x, hs.y) >= 1.5 * uCell && dd.x < hs.x && dd.y < hs.y) { h = max(h, uBase + (nb - uBase) * (0.72 + 0.28 * hash1(pid, uSeed + 632u))); stands = true; }
    }
  }
  // (standing rock is bare; rock raised to a block's top is new rock, rock cut away is gone, loose ground first)
  if (stands) { o = vec4(h, 0.0, 0.0, 0.0); return; }
  float cut = max(0.0, h0 - h), es = min(l.g, cut);
  o = vec4(l.r - (cut - es), l.g - es, l.b * (l.g > 0.0 ? (l.g - es) / l.g : 0.0), l.a);
}`;
// THE SKIRT AFTER THE CUT (stage 6): the slope under the cap as a stack of thin ledges, and rubble at the wall's foot.
//   LEDGES (uStep, metres: about how thick): the rock of every slope below the cap's base is stepped along its beds:
//     each bed's lower part is taken back to a level tread and its upper part left as a riser, so only ever lowered;
//     the beds are of uneven thickness and each ledge has its own strength, a few strong and most faint. The bed is
//     read from the land smoothed over a few cells (SMOOTH), so a ledge is one line across a skirt's ribs and gullies.
//     None at the floor's own level.
//   RUBBLE (uRubble): fallen rock laid at the foot of standing rock, more under a taller wall, in uneven heaps; the
//     crumbling that follows lets it lie at its own angle, and the boulders are placed on it.
export const SMOOTH = COMMON + `
uniform sampler2D uSrc; out vec4 o;
void main() { ivec2 c = ivec2(gl_FragCoord.xy); float s = 4.0 * texelFetch(uSrc, c, 0).r;
  for (int k = 0; k < 4; k++) s += 2.0 * at(uSrc, c + OFF[k]).r; for (int k = 4; k < 8; k++) s += at(uSrc, c + OFF[k]).r;
  o = vec4(s / 16.0); }`;
export const SKIRT = COMMON + `
uniform sampler2D uLand, uRock, uSmooth; uniform float uBase, uStep, uRubble, uFloorZ, uRibs; uniform uint uSeed;
out vec4 o;
float hAt(ivec2 c) { vec4 l = at(uLand, c); return l.r + l.g; }
void main() {
  ivec2 c = ivec2(gl_FragCoord.xy); vec4 l = texelFetch(uLand, c, 0); vec4 rf = texelFetch(uRock, c, 0);
  float h = l.r + l.g; vec2 w = worldOf(gl_FragCoord.xy);
  float slope = length(vec2(hAt(c + ivec2(1, 0)) - hAt(c - ivec2(1, 0)), hAt(c + ivec2(0, 1)) - hAt(c - ivec2(0, 1)))) / (2.0 * uCell);
  if (uStep > 0.0 && h < uBase + 2.0) {
    // (which bed, and how far up it, is read from the land smoothed over a few cells (uSmooth), so a ledge runs on
    // across the ribs and gullies of a skirt as one line instead of stepping each rib by itself into a row of dents;
    // a tread keeps a little of its slope, so a gully still runs down across it; uFloorZ: the floor, where they fade out)
    float hs = texelFetch(uSmooth, c, 0).r, z = hs + rf.x, u = z / uStep + 0.35 * gnoise(vec2(z / (uStep * 2.7), 1.3), uSeed + 811u), k = floor(u), fr = u - k;
    float own = hash1(ivec2(int(k), 5), uSeed + 812u);
    float zone = smoothstep(uFloorZ + 0.4 * uStep, uFloorZ + 1.6 * uStep, hs) * (1.0 - smoothstep(uBase - 0.5 * uStep, uBase + 2.0, hs)), wgt = zone * mix(0.15, 1.0, own * own);
    // (the skirt's ribs and gullies kept, but at part of their depth (uRibs), so the ledges are bolder than the ribs they
    // cross and read as ledges; rock is added in a gully's bed and taken from a rib's crest)
    { float even = (1.0 - uRibs) * zone * smoothstep(0.15, 0.35, slope) * (hs - h); if (even > 0.0) l.r += even; else { float cut = -even, e0 = min(l.g, cut); l.b *= l.g > 0.0 ? (l.g - e0) / l.g : 0.0; l.g -= e0; l.r -= cut - e0; } h = l.r + l.g; }
    // (a tread keeps what loose ground is left on it; a riser is the bed's own rock, bare, so it stands)
    float dh = 0.8 * (fr - smoothstep(0.62, 0.9, fr)) * uStep * wgt, es = min(l.g, dh);
    l.b *= l.g > 0.0 ? (l.g - es) / l.g : 0.0; l.g -= es; l.r -= dh - es;
    if (fr > 0.62 && wgt > 0.3 && slope > 0.3) { l.r += l.g; l.g = 0.0; l.b = 0.0; }
    h = l.r + l.g;
  }
  if (uRubble > 0.0) {
    float up = 0.0;
    for (int k = 0; k < 8; k++) for (int r = 1; r <= 2; r++) up = max(up, hAt(c + OFF[k] * (r * 2)) - h);
    float heap = uRubble * smoothstep(18.0, 90.0, up) * (1.0 - smoothstep(1.4, 3.0, slope));
    if (heap > 0.0) { float n = 0.5 + 0.5 * gnoise(w / (uCell * 2.3), uSeed + 821u), add = heap * (1.0 + 5.0 * n * n);
      float tal = l.b + add; l.a = tal > 1e-4 ? (l.b * l.a + add * (h + 0.5 * up)) / tal : 0.0; l.g += add; l.b = tal; }
  }
  o = l;
}`;
