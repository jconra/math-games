// THE LIGHT OF THE LAND A PLANT STANDS ON, apart from three.js (plain JavaScript: tests and rigs read the same sums) and
// its shader lines. (DINO VIEW 3, the game's maker, 2026-12-21, of hills with no sunny side: "trees on a slope facing the
// sun bright, those facing away in shade".) A plant's own shader knows only its own leaves, so a wood on a hill was lit
// tree by tree, every tree alike whichever way the hill faced. With `landLight: true` a Flora takes a picture of the land's
// broad slopes (north up, each spot's slope smoothed over a hillside, not a rock) and gives each copy the sun's strength by
// how the land at its foot faces the sun: 1 on level ground, whatever the hour, brighter on a slope facing the sun, down
// to a share of it on one facing away. The same sum at the copy's root in the plant's shader and in its far picture's, so
// nothing changes where one hands over to the other, and the sums follow the sun (setSun), so the shade crosses the hills
// through the day. Only the sun's light: the sky lights both sides.
//   new Flora({ ..., landLight: true }); flora.setLand({ map, world })   map: a texture, r and g the land's normal across
//     (x, z) as 0.5 + 0.5 n, over a square `world` metres a side about (0, 0); left out, every copy is lit as on the level
//   landShare(nx, nz, sun, K): the same sum in JavaScript (sun: a unit way toward it, y up)
// (A plant of another world, one with `fx`, has shaders of its own and is lit as on the level.)
// K: [1 / world, the least height of the sun the shares are reckoned by (a low sun would else make every slope black or
// white), the darkest share, the brightest]
// LAND_GAIN: a little more than the land's own share, as a crown's sky light and its leaves' own sides wash part of it out
export const LAND_K = [0, 0.4, 0.22, 1.3], LAND_GAIN = 1.5;
export function landShare(nx, nz, sun, K = LAND_K) {
  const ny = Math.sqrt(Math.max(0, 1 - nx * nx - nz * nz)), d = nx * sun[0] + ny * sun[1] + nz * sun[2] - sun[1];
  return Math.max(K[2], Math.min(K[3], 1 + LAND_GAIN * d / Math.max(sun[1], K[1])));
}
export const LAND_VERT = /* glsl */`
#ifdef FLORA_LAND
uniform sampler2D uLandN; uniform vec4 uLandK; uniform vec3 uSunDir; varying float vLand;
float floraLand(vec2 p) {
  if (uLandK.x <= 0.0) return 1.0;
  vec2 n = texture2D(uLandN, p * uLandK.x + 0.5).rg * 2.0 - 1.0;
  float d = dot(vec3(n.x, sqrt(max(0.0, 1.0 - dot(n, n))), n.y), uSunDir) - uSunDir.y;
  return clamp(1.0 + ${LAND_GAIN} * d / max(uSunDir.y, uLandK.y), uLandK.z, uLandK.w);
}
#endif`;
export const LAND_FRAG = /* glsl */`
#ifdef FLORA_LAND
  varying float vLand;
  #define SUN_COL (uSunCol * vLand)
#else
  #define SUN_COL uSunCol
#endif`;
