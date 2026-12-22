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
  palm: { a: '#385231', b: '#96a262' },
  treeFern: { a: '#324832', b: '#758961' },
  cycad: { a: '#385137', b: '#8c9f62' },
  groundFern: { a: '#28442b', b: '#607a4a' },
  bracken: { a: '#344431', b: '#6f795c' },
  horsetail: { a: '#375435', b: '#748654' },
};
// the island's recipes for these kinds: each a copy of the library's with its leaves' two colours replaced (the library's
// own objects untouched); a kind with no colours here is left out, so the library's own recipe is used
export function islandRecipes(kinds, own = ISLAND_LEAVES) {
  const out = {};
  for (const k of kinds) { const r = RECIPE[k], c = own[k]; if (r && c && r.leaf) out[k] = { ...r, leaf: { ...r.leaf, a: c.a, b: c.b } }; }
  return out;
}
