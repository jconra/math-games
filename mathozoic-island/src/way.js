// THE WAY FROM THE FIRST CRATE TO THE LAST MACHINE, for the Build page: which building comes when, which of them you can mean to build now, and what the others wait for. Plain sums, nothing drawn.
//   met(had, stands)          every kind of thing this island has given you so far: what was once in your hands or a crate (had: a Set of ids), and what can be made of that where it is made
//   ready(K, got, stands)     true: what it is made of has all been met, and the machine that must stand first stands. The workbench is always ready: with it everything begins
//   waits(K, got, stands)     null, or what it still waits for, in a few words
//   inOrder(kinds, got, stands)   the ready ones first, then the others; each lot in the order of the way
import { BUILDINGS, RECIPES, FROM } from './rules_things.js?v=12';
import { a, word } from './say.js?v=12';

export const WAY = ['bench', 'crate', 'trough', 'fire', 'rack', 'crank', 'smelter', 'still', 'bush', 'sapling', 'canoe', 'lookout', 'wheel', 'sawmill', 'goodwheel', 'solar', 'charger', 'floodlight', 'alarm', 'ballista', 'turret', 'incubator', 'miner'];
// THE SECTIONS OF THE BUILD PAGE, each a bar with its name that opens onto what is in it (the game's maker, 2027-01-01: "a rectangle that just says Defenses and if you click on it then it opens up")
export const SECTIONS = [['camp', 'Camp', ['crate', 'fire', 'trough', 'rack', 'still', 'canoe']], ['tools', 'Tools', ['bench', 'smelter', 'sawmill', 'charger', 'incubator', 'miner']], ['power', 'Power', ['crank', 'wheel', 'goodwheel', 'solar']], ['defense', 'Defenses', ['lookout', 'ballista', 'floodlight', 'alarm', 'turret']], ['plants', 'Plants', ['bush', 'sapling']]];
// shown(kinds, stands, ready): what is on the page now: what wants a machine that does not stand yet is not there, nor what is made at the fabricator until one is made (ready(K): how many wait to be placed)
//   -> [{ id, name, list: [K, ...] }], no section empty
export function sections(kinds, stands, ready) { const L = [...kinds].filter((K) => K.of && K.placed !== false && (!K.after || stands(K.after)) && (!K.made || ready(K) > 0)), at = new Set(SECTIONS.flatMap((s) => s[2])); return SECTIONS.map(([id, name, ids]) => ({ id, name, list: [...ids.map((k) => L.find((K) => K.id === k)).filter(Boolean), ...(id === 'camp' ? L.filter((K) => !at.has(K.id)) : [])] })).filter((s) => s.list.length); }
const cap = (s) => s[0].toUpperCase() + s.slice(1), place = (id) => (BUILDINGS[id]?.name || id).toLowerCase();

export function met(had, stands) {
  const got = new Set(had); for (let more = true; more;) { more = false; for (const r of RECIPES) if (!got.has(r.id) && (r.at === 'hand' || stands(r.at)) && Object.keys(r.of).every((id) => got.has(id))) { got.add(r.id); more = true; } } return got;
}
// where a thing comes from: "Iron bars come from the smelter"
export function whence(id) {
  const r = RECIPES.find((q) => q.id === id), f = FROM[id], many = cap(word(id, 2)); if (r) return r.at === 'hand' ? `Make ${word(id, 1)} from ${word(Object.keys(r.of)[0], 2)}` : `${many} come from the ${place(r.at)}`;
  if (!f) return 'Needs ' + word(id, 2); return f.of === 'lab' ? 'It is on a table in the lab' : f.of === 'tree' ? `${many} come from trees, with an axe` : f.of === 'boulder' ? `${many}: a pick splits boulders` : f.of === 'bush' ? `${many} grow on bushes` : f.of === 'ground' ? `${many} lie on the ground` : `${many}: dig with a pick`;
}
export function waits(K, got, stands) { if (K.after && !stands(K.after)) return 'Needs ' + a(place(K.after)); if (K.id === WAY[0]) return null; const id = Object.keys(K.of).find((q) => !got.has(q)); return id ? whence(id) : null; }
export const ready = (K, got, stands) => !waits(K, got, stands);
export function inOrder(kinds, got, stands) { const at = (K) => { const i = WAY.indexOf(K.id); return (i < 0 ? WAY.length : i) + (ready(K, got, stands) ? 0 : 1000); }; return [...kinds].sort((p, q) => at(p) - at(q)); }
