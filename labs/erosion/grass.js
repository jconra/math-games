// THE GRASS OF "BUTTES IN COLOUR" (EROSION 5): what the tufts round the camera (trees.js grass()) and the ground's own
// grassy colour (view.js LAND_FS_COLOUR) share, kept here so the page can make the ground's program without loading the
// Flora Library, and so the grassy ground lies exactly under the tufts.
// GRASS_PATCH: where the grass is thick and where thin, written once for both.
export const GRASS_PATCH = `
float grassH(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
float grassN(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  return mix(mix(grassH(i), grassH(i + vec2(1.0, 0.0)), f.x), mix(grassH(i + vec2(0.0, 1.0)), grassH(i + vec2(1.0, 1.0)), f.x), f.y); }
// (how thick the grass is at a place, 0 to 1.5: veg is where things grow (the colour's fourth number), bare the share
// left on dry sand; in clumps with bare patches between. fpx: how many metres a pixel spans, so the small clumps are
// evened out where a pixel is too big to show them, and far ground is not a camouflage of blots)
float grassThick(vec2 xz, float veg, float bare, float fpx) { float pt = 0.6 * grassN(xz / 23.0) + 0.4 * mix(grassN(xz / 6.5 + 17.3), 0.5, smoothstep(0.5, 2.5, fpx));
  return mix(bare, 1.0, smoothstep(0.03, 0.4, veg)) * (0.3 + 0.7 * smoothstep(0.15, 0.7, pt)) * 1.5; }`;
// (how much grass each setting draws: the spacing in the first ring, metres, and how far out the last ring reaches.
// The rings: the first to 12% of the reach, the second to 36%, the third to all of it, each twice as widely spaced as
// the one inside it, its tufts a little bigger. On a phone the reach is 60% and the spacing 1.3 times wider.)
export const GRASS_LEVELS = { light: { sp: 0.9, reach: 150 }, normal: { sp: 0.6, reach: 260 }, full: { sp: 0.45, reach: 420 } };
export function grassRings(level, phone) {
  const G = GRASS_LEVELS[level]; if (!G) return [];
  const R = G.reach * (phone ? 0.6 : 1), sp = G.sp * (phone ? 1.3 : 1), at = [0, 0.12, 0.36, 1].map((f) => f * R);
  return [0, 1, 2].map((k) => ({ sp: sp * 2 ** k, r0: at[k], r1: at[k + 1], grow: [1, 1.15, 1.45][k], keepEnd: k < 2 ? 0.25 : 0, fadeAt: k < 2 ? at[k + 1] * 0.75 : at[k + 1] * 0.55 }));
}
// (the reach of the tufts at a setting, metres: where the ground's grassy colour takes over)
export const grassReach = (level, phone) => { const G = GRASS_LEVELS[level]; return G ? G.reach * (phone ? 0.6 : 1) : 0; };
// (the mix: the Flora Library's four grass tufts, each with its share of the tufts and its height range, metres)
export const GRASS_MIX = [{ id: 'tuftDry', share: 0.4, h: [0.3, 0.7] }, { id: 'tuftSeed', share: 0.25, h: [0.35, 0.8] }, { id: 'tuftShort', share: 0.2, h: [0.2, 0.4] }, { id: 'tuftTall', share: 0.15, h: [0.4, 0.75] }];
