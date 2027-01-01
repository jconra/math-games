// WHAT A THING IS MADE OF, the plain sums (nothing drawn here, so the tests can run it): the parts of the first tools, as three
// sets to choose from; what you still lack; the parts taken out of the pack and the thing put in. One of the lab's "making"
// files (make.js says which is which). Nothing here is decided: SETS are the choices, side by side.
//   SETS.C.of.vineaxe -> [['stone', 1], ['stick', 1], ['vine', 2]]        its parts, in the order they go in
//   lack(store, recipe) -> [{ id, need, have, more }]                     canMake(store, recipe)
//   units(recipe) -> ['stone', 'stick', 'vine', 'vine']                   one by one, as they are shown and flown
//   takeOut(store, id) -> true if there was one, and one is gone          giveBack(store, list, from)
// A STORE MAY HAVE MORE BESIDE IT, store.near (the game's crates: mathozoic-island/src/stores.js makeNear): { have(id), take(id) -> a function that puts it back there, or null }. What is made counts that too,
// your own first: counted(store, id). takeOut then gives that function, and giveBack is handed what takeOut gave (from), part by part
// The new things join the lab's own tables (logic.js ITEMS, ORDER, HANDY), so the slots, the bar and the beam know them.
import { ITEMS, ORDER, HANDY, count, add, take } from './logic.js?v=9';

export const NEW = {
  stick: { name: 'Stick', lb: 0.5, does: 'A handle, or part of a spear.' },
  vine: { name: 'Vine', lb: 0.25, does: 'Binds a stone to a stick.' },
  handaxe: { name: 'Sharp stone', lb: 2, does: 'An edge that fits in your fist.', use: 'hold', tool: 'handaxe', tier: 1, one: true },
  wedgeaxe: { name: 'Stone axe', lb: 2.5, does: 'Fells a thin tree.', use: 'hold', tool: 'axe', tier: 1, one: true },
  vineaxe: { name: 'Stone axe', lb: 3, does: 'Fells a thin tree.', use: 'hold', tool: 'axe', tier: 1, one: true },
};
for (const [id, I] of Object.entries(NEW)) if (!ITEMS[id]) { ITEMS[id] = I; ORDER.splice(ORDER.indexOf(I.use ? 'axe' : 'ore'), 0, id); if (I.tool) HANDY.push(id); }

// (chips: the share of the stone's weight that is struck off to make a head: 4 lb of stone leaves 2 lb of head, which with a stick
// and two vines is the 3 lb an axe weighs)
export const CHIPS = 1 / 2;
export const SETS = {
  A: { name: 'A sharp stone, then a handle', line: 'Two stones make a sharp stone for your fist. Later it takes a stick and vines and is an axe.', first: 'handaxe', of: { handaxe: [['stone', 2]], vineaxe: [['handaxe', 1], ['stick', 1], ['vine', 2]], spear: [['stone', 1], ['stick', 2], ['vine', 3]] } },
  B: { name: 'A stone and a stick', line: 'The stone is wedged through the thick end of the stick.', first: 'wedgeaxe', of: { wedgeaxe: [['stone', 1], ['stick', 1]], spear: [['stone', 1], ['stick', 2]] } },
  C: { name: 'A stone, a stick and two vines', line: 'The vines bind the stone to the stick.', first: 'vineaxe', of: { vineaxe: [['stone', 1], ['stick', 1], ['vine', 2]], spear: [['stone', 1], ['stick', 2], ['vine', 3]] } },
};
export const units = (R) => R.flatMap(([id, n]) => Array(n).fill(id));
export const total = (R) => R.reduce((a, [, n]) => a + n, 0);
export const counted = (s, id) => count(s, id) + (s.near?.have(id) || 0);
export const lack = (s, R) => R.map(([id, need]) => { const have = Math.min(need, counted(s, id)); return { id, need, have, more: need - have }; });
export const canMake = (s, R) => lack(s, R).every((q) => !q.more);
// (which of its parts are there, one by one, in the order of units)
export const there = (s, R) => R.flatMap(([id, n]) => { const have = counted(s, id); return Array.from({ length: n }, (_, i) => i < have); });
export function takeOut(s, id) { const i = s.slots.findIndex((q) => q && q.id === id); return i >= 0 ? !!take(s, i, 1) : s.near?.take(id) || false; }
export const giveBack = (s, list, from = []) => list.forEach((id, i) => { if (typeof from[i] !== 'function' || !from[i]()) add(s, id, 1); });
// several of a thing in plain words
export const MANY = { stone: 'stones', stick: 'sticks', vine: 'vines', handaxe: 'sharp stones', part: 'parts', axe: 'axes', spear: 'spears', pick: 'picks', rope: 'ropes', net: 'nets', torch: 'torches' };
export const ONE = { handaxe: 'sharp stone', wedgeaxe: 'axe', vineaxe: 'axe', spear: 'spear' };
export const some = (n, id) => `${n} ${n === 1 ? ONE[id] || id : MANY[id] || id}`;
export { ITEMS };
