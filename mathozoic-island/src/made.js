// HOW THE AXE YOU MADE LOOKS: the one drawn as it is made, in the pack, in the bar, in the hand and put down, so that it never changes shape when it is done. parts.js makes the
// lab's made axe and the game's `axe` one thing by name; here its looks go with the name: its model, its parts, how it is held. Asked for before anything of an axe is drawn (carry.js).
import { BUILD, HELD } from '../../labs/holo-ui/items.js?v=6';
import { TOOLS } from '../../labs/holo-ui/swing.js?v=3';
import { PIECES } from '../../labs/holo-ui/things.js?v=14';
import { SETS } from '../../labs/holo-ui/recipes.js?v=7';
import { CHOSEN, LOOKS } from './parts.js?v=12';
import './goodslook.js?v=16';

const look = LOOKS[CHOSEN.set];
PIECES.axe = PIECES[look]; PIECES.axe.forEach((_, i) => { BUILD['axe/' + i] = BUILD[look + '/' + i]; });
BUILD.axe = BUILD[look]; HELD.axe = HELD[look]; TOOLS.axe = TOOLS[look];
// (and the choices that are not played are out of the way)
for (const k in SETS) if (k !== CHOSEN.set) delete SETS[k];
export { look };
