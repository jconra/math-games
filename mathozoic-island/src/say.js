// HOW THINGS ARE SAID WHEN THEY ARE COUNTED: "6 logs", "12 iron ore", "2 iron bars". For signs, pages and questions. Plain words, no page.
//   many(id, n) -> '6 logs'      word(id, n) -> 'logs'      much(id) -> 'how many logs' | 'how much iron ore'      list({ id: n }) -> '6 logs, 4 stones and 2 ropes'      a(name) -> 'a workbench'
import { ITEMS } from './goods.js?v=6';
const WORDS = { bone: ['bone', 'bones'], bonebracers: ['bone bracers'], wood: ['log', 'logs'], stone: ['stone', 'stones'], rock: ['big stone', 'big stones'], ore: ['iron ore'], copperore: ['copper ore'], sulfur: ['sulfur'], iron: ['iron bar', 'iron bars'], copper: ['copper bar', 'copper bars'], board: ['board', 'boards'], stick: ['stick', 'sticks'], vine: ['vine', 'vines'], rope: ['rope', 'ropes'], berries: ['berry', 'berries'], fig: ['fig', 'figs'], fibre: ['fibre'], round: ['cartridge', 'cartridges'], arrow: ['arrow', 'arrows'], dart: ['sleeping dart', 'sleeping darts'], drink: ['drink', 'drinks'] };
const of = (id) => WORDS[id] || ((n) => [n, n + 's'])((ITEMS[id]?.name || id).toLowerCase());
export const word = (id, n = 2) => { const w = of(id); return n === 1 || w.length < 2 ? w[0] : w[1]; }, many = (id, n) => n + ' ' + word(id, n), much = (id) => (of(id).length < 2 ? 'how much ' : 'how many ') + word(id, 2);
export const a = (name) => (/^[aeiou]/i.test(name) ? 'an ' : 'a ') + name;
export function list(what, join = ' and ') { const L = Object.entries(what).filter(([, n]) => n > 0).map(([id, n]) => many(id, n)); return L.length < 2 ? L[0] || '' : L.slice(0, -1).join(', ') + join + L[L.length - 1]; }
