// WHAT CAN BE MADE, OF WHAT, AND WHAT IS STILL WANTED: plain rules, no page and nothing drawn (tests/making.test.mjs). The recipes are the Hologram UI Lab's
// (labs/holo-ui/recipes.js); which of its choices the game plays by is rules.js `make`, and a word in the address tries another.
//   CHOSEN            { lies, pick, set, way, tells }: the letter of each choice, as the rules or the address have it
//   SETS (recipes.js) once this file is loaded: only what the game can make, and THE AXE YOU MAKE IS THE GAME'S `axe`. The lab has a name of its own for the axe of each set
//                     (vineaxe, wedgeaxe); here, in LOOKS and nowhere else, they are made one thing: the recipe is called `axe`, so what comes out of the making is the very
//                     `axe` that rules.js cuts, gather.js swings and the save keeps. How it looks goes with it: made.js
//   next(inv)         on the way to an axe: { make: the thing whose parts are all there (or null), lack: [[id, how many more], ...] }
//   wants(inv, set, id)   what is still wanted for it, in few words: '1 stone, 1 stick, 2 vines'; '1 more vine' once you have one
//   goesIn(inv, id)   is there room for the made thing once its parts are out of the pack
//   back(pack, took)  a pack ([[id, n], ...]) with the parts put back that a making under way has taken out: what the save keeps, so that a page shut in the middle loses nothing
import { SETS, canMake, counted, some, takeOut } from '../../labs/holo-ui/recipes.js?v=7';
import { ITEMS, count, room, store } from '../../labs/holo-ui/logic.js?v=9';
import { RULES } from './rules.js?v=13';
import { RECIPES } from './rules_things.js?v=12';
import './goods.js?v=13';

const M = RULES.make, Q = new URLSearchParams(globalThis.location?.search || ''), letter = (word, had, of = 'ABC') => { const v = (Q.get(word) || '').toUpperCase(); return v.length === 1 && of.includes(v) ? v : had; };
export const CHOSEN = { lies: letter('lies', M.lies), pick: letter('pick', M.pick, 'AB'), set: letter('made', M.set), way: letter('make', M.way), tells: letter('tells', M.tells) };
export const LOOKS = { A: 'vineaxe', B: 'wedgeaxe', C: 'vineaxe' };          // (the lab's name for the axe each set makes)
export const LOOSE = ['stone', 'stick', 'vine'];          // (what lies about: labs/dino/loose.js KINDS3)
for (const k in SETS) {
  const own = (id) => (id === LOOKS[k] ? 'axe' : id), S = SETS[k]; S.first = own(S.first);
  S.of = Object.fromEntries(Object.entries(S.of).map(([id, R]) => [own(id), R]).filter(([id]) => M.things.includes(id)));
  // (and what else the game makes by hand, from its own table: rules_things.js)
  for (const q of RECIPES) if (q.at === 'hand' && !S.of[q.id] && M.things.includes(q.id)) S.of[q.id] = Object.entries(q.of);
  S.of = Object.fromEntries(M.things.filter((id) => S.of[id]).map((id) => [id, S.of[id]]));          // (in the order rules.js names them: so they stand on the page)
}
if (M.sharp != null) { Object.assign(ITEMS.handaxe, { tool: 'axe', tier: 0 }); RULES.cuts.handaxe = M.sharp; }

export function next(inv, set = CHOSEN.set, id = 'axe') {
  const of = SETS[set].of, lack = []; let make = null; for (const [p, k] of of[id]) { const short = k - counted(inv, p); if (short <= 0) continue; if (!of[p]) { lack.push([p, short]); continue; } const sub = next(inv, set, p); make ||= sub.make; lack.push(...sub.lack); }
  return { make: make || (canMake(inv, of[id]) ? id : null), lack };
}
export function wants(inv, set = CHOSEN.set, id = 'axe') {
  return next(inv, set, id).lack.map(([id, n]) => (counted(inv, id) > 0 ? some(n, id).replace(' ', ' more ') : some(n, id))).join(', ');
}
export function goesIn(inv, id, set = CHOSEN.set) { const s = store(inv.limit, 0); s.slots = inv.slots.map((q) => q && { ...q }); for (const [p, n] of SETS[set].of[id]) for (let i = 0; i < n; i++) takeOut(s, p); return room(s, id) > 0; }
export function back(pack, took) { const out = pack.map((q) => [...q]); for (const id of took) { const q = out.find((o) => o[0] === id); if (q) q[1]++; else out.push([id, 1]); } return out; }
