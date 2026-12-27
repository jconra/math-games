// ONE PLANT GROWN, plain JavaScript for a worker: the Flora Library's own sums (labs/flora/lib/grow.js), and the vine it wears grown on it.
//   growOne({ recipe, worn (the vine: its id in the library and its leaves' colours, or null: a vine's recipe has a function in it, which cannot be
//   handed to a worker), seed, quality, growth, uv (the atlas's corners) }) -> { grown, worn }: growPlant's own arrays, for kinds.js fromGrown
import { growPlant, woodOf } from '../flora/lib/grow.js?v=50';
import { treeSupport, onSupport } from '../flora/lib/support.js?v=46';
import { RECIPE } from '../flora/lib/recipes.js?v=49';
import { hugFoot } from './cut.js?v=3';
export function growOne({ recipe, worn, seed, quality, growth, uv }) {
  const how = { quality, seed, vary: 0, growth, uv }, grown = growPlant(recipe, how); let vine = null;
  if (worn) { const support = treeSupport(woodOf(recipe, { seed, growth }), { limbs: false }); vine = growPlant(onSupport({ ...RECIPE[worn.id], leaf: worn.leaf }, support), { ...how, support }); hugFoot(grown, vine, support); }
  return { grown, worn: vine };
}
