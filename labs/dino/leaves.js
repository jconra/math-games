// DINO VIEW 2: the island's own leaf colours, laid over the Flora Library's recipes for the Dino Lab's plants only.
import { RECIPE } from '../flora/lib/recipes.js?v=49';          // (the same tag flora.js imports it by: one copy)
// THE ISLAND'S OWN LEAF COLOURS (DINO VIEW 2, the game's maker, 2026-12-21: "it doesn't quite look right. Maybe it needs
// darker greens for jungle leaves, and less pale/yellow colors"). The library's leaf colours are a European wood's, measured
// from photographs of those trees (recipes.js MEASURED): the beech's a pale yellow-olive (#d5d973 on its light side), the
// hazel's a bright lime (#a1e167). On the island, from the air, their sunlit leaves came out at a strength of colour about
// 40 and a hue about 111 (yellow-green), where real tropical island forest in photographs is 17 to 27 and 130 to 140.
// Here each kind the island grows has its two leaf colours (a: the shade side, b: the light side) moved in CIELAB by what
// moved its own sunlit leaves on the screen to the island's targets (rigs/dino-view-2/newleaves.py): about 65 percent of
// the strength, darker, the sunlit side a warm leaf green (hue on the screen 114 to 128, never the old yellow-olive), the
// shade side deeper and bluer (8 degrees more), as real canopy is. (A first try with every side blue-green, hue 124 to 138,
// read to a critic as "pale minty greens" and teal: real sunlit tops are warmer than their shade.) Kept varied, not one
// flat green: the oak dark, the beech a lighter fresher crown, the hazel underneath darker, the palms the lightest and
// yellowest crowns; each copy keeps its own shade. Only the Dino Lab's copies: the Flora Lab and every other page keep the library's colours.
export const ISLAND_LEAVES = {
  oak: { a: '#4c634a', b: '#a7c388' },
  beech: { a: '#618254', b: '#a0ab6e' },
  hazel: { a: '#2f442d', b: '#728d5a' },
  palm: { a: '#2a442b', b: '#788957' },
  palmTall: { a: '#28422a', b: '#6f8250' },
  treeFern: { a: '#324832', b: '#758961' },
  cycad: { a: '#2d442f', b: '#738755' },
  groundFern: { a: '#20371b', b: '#4c6230' },
  bracken: { a: '#344431', b: '#6f795c' },
  horsetail: { a: '#375435', b: '#748654' },
  // (DINO PLANTS 1: the jungle kinds, taken the same way: rigs/dino-plants-1/newleaves.py)
  fig: { a: '#364f34', b: '#788c58' },
  crown: { a: '#2c432d', b: '#6f8752' },
  tall: { a: '#2b432b', b: '#6a8450' },
  tallDark: { a: '#283d27', b: '#5f7c4c' },
  tallIvy: { a: '#304627', b: '#738649' },
  ivyClimbing: { a: '#2a4028', b: '#5b7449' },
  figBush: { a: '#354a30', b: '#788f5d' },
  banana: { a: '#294324', b: '#6a8148' },
  bamboo: { a: '#3a5133', b: '#7c8b5a' },
  elephantEar: { a: '#253e23', b: '#5e7647' },
  berry: { a: '#2c4a2c', b: '#6d8a55' },
  berryBare: { a: '#2c4a2c', b: '#6d8a55' },
  longGrass: { a: '#2c4024', b: '#5a6e3e', c: '#4d5e34' },
  tuftShort: { a: '#2f4528', b: '#5d7140', c: '#69753f' },
  tuftTall: { a: '#2c3f27', b: '#526639', c: '#66703f' },
  weedBroad: { a: '#1f2e1b', b: '#465232' },
};
// the island's recipes for these kinds: each a copy of the library's with its leaves' two colours replaced (the library's
// own objects untouched); a kind with no colours here is left out, so the library's own recipe is used; c, for the grasses, their
// seed heads and dry tips, straw-pale in the library
// (`varied`: the island's own variations of shape, kinds.js, taken in place of the library's recipe of that name)
export function islandRecipes(kinds, own = ISLAND_LEAVES, varied = {}) {
  const out = {};
  for (const k of kinds) { const r = varied[k] || RECIPE[k], c = own[k]; if (r && c && r.leaf) out[k] = { ...r, leaf: { ...r.leaf, a: c.a, b: c.b, ...(c.c ? { c: c.c } : {}) } }; }
  return out;
}
