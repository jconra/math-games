// THE GAME'S NEW THINGS PUT IN THE HOLOGRAM UI LAB'S OWN TABLES (logic.js ITEMS, ORDER, HANDY), as its recipes.js does with the stick and the vine: the slots, the bar, the save and the
// number keys then know them. Plain data, nothing drawn: how they look is goodslook.js. Asked for before a save is opened (save.js leaves out a thing nobody knows).
import { ITEMS, ORDER, HANDY } from '../../labs/holo-ui/logic.js?v=9';
import '../../labs/holo-ui/recipes.js?v=7';
import { GOODS } from './rules_things.js?v=12';

for (const [id, I] of Object.entries(GOODS)) {
  if (ITEMS[id]) continue; ITEMS[id] = I; ORDER.splice(I.use ? ORDER.length : ORDER.indexOf('berries'), 0, id); if (I.tool && !HANDY.includes(id)) HANDY.push(id);
}
export { ITEMS };
