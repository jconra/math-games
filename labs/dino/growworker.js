// A PLANT GROWN OFF THE PAGE'S OWN THREAD (Mathozoic Island, slice 2; felled.js): the Flora Library's own sums (labs/flora/lib/grow.js, plain
// JavaScript), 5 to 200 milliseconds a plant, so a young tree going on to its next step never holds a frame.
//   in  { id, recipe, worn (the recipe of the vine it wears, or null), seed, quality, growth, uv (the atlas's corners) }
//   out { id, grown, worn }: growPlant's own arrays, for kinds.js fromGrown
import { growPlant, woodOf } from '../flora/lib/grow.js?v=50';
import { treeSupport, onSupport } from '../flora/lib/support.js?v=46';
onmessage = ({ data: { id, recipe, worn, seed, quality, growth, uv } }) => {
  try {
    const how = { quality, seed, vary: 0, growth, uv }, grown = growPlant(recipe, how); let vine = null;
    if (worn) { const support = treeSupport(woodOf(recipe, { seed, growth }), { limbs: false }); vine = growPlant(onSupport(worn, support), { ...how, support }); }
    const hand = (p) => (p ? Object.values(p).filter((v) => ArrayBuffer.isView(v)).map((v) => v.buffer) : []);
    postMessage({ id, grown, worn: vine }, [...new Set([...hand(grown), ...hand(vine)])]);
  } catch (e) { postMessage({ id, trouble: String((e && e.message) || e) }); }
};
