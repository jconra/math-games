// A PLANT GROWN OFF THE PAGE'S OWN THREAD (Mathozoic Island, slice 2; felled.js): the Flora Library's own sums (labs/flora/lib/grow.js, plain
// JavaScript), 5 to 200 milliseconds a plant, so a young tree going on to its next step never holds a frame.
//   in  { id, recipe, worn (the vine it wears: its id in the library and its leaves' colours, or null: a vine's recipe has a function in it, which
//         cannot be handed to a worker), seed, quality, growth, uv (the atlas's corners) }
//   out { id, grown, worn }: growPlant's own arrays, for kinds.js fromGrown
import { growOne } from './growone.js?v=1';
onmessage = ({ data: { id, recipe, worn, seed, quality, growth, uv } }) => {
  try {
    const { grown, worn: vine } = growOne({ recipe, worn, seed, quality, growth, uv });
    const hand = (p) => (p ? Object.values(p).filter((v) => ArrayBuffer.isView(v)).map((v) => v.buffer) : []);
    postMessage({ id, grown, worn: vine }, [...new Set([...hand(grown), ...hand(vine)])]);
  } catch (e) { postMessage({ id, trouble: String((e && e.message) || e) }); }
};
