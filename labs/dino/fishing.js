// THE FISH IN THE WATER, as a page asks for them (Mathozoic Island): isle.fish. How many there are is the run's own (labs/ecosystem-rt/fishing.js), which goes on in its worker: this asks it now and then and keeps what it last said.
//   isle.fish.at(x, z)        how many somebody may take there, by what the run last said: a whole number, or null while nothing is known yet (it is being asked)
//   isle.fish.take(x, z)      one of them out of that very water -> true if there was one
//   isle.fish.saved()         the water somebody has fished in and that has not filled again: [[x, z, kg], ...]        isle.fish.restore(list)   the same, as the game is opened again
// POUND: what one fish weighs, kilograms. Places are the land's own metres
import { KEEP } from '../ecosystem-rt/fishing.js?v=1';
const SQUARE = 20, EVERY = 4;          // (the run's own squares, metres; seconds between two askings after the same water)
export const FISH_KG = 2.5 * 0.4536, FULL = 0.68;          // (a square is left out of the save once it is as full as a square is that nobody fishes in)
export function makeFishing({ L, post, now = () => performance.now() / 1000 }) {
  const half = L.world / 2, K = new Map(), low = new Map(); let running = false, wait = [];
  const key = (x, z) => Math.floor((x + half) / SQUARE) + ',' + Math.floor((z + half) / SQUARE), send = (m) => { if (running) post({ type: 'fish', ...m }); else wait.push(m); };
  const some = (k) => Math.max(0, Math.floor((k.kg - k.room * KEEP) / FISH_KG + 1e-6));
  const api = {
    at(x, z) { const id = key(x, z), t = now(); let k = K.get(id); if (!k || t - k.asked > EVERY) { if (k) k.asked = t; else K.set(id, k = { asked: t, kg: null, room: 0, x, z }); send({ asks: [[k.x + half, k.z + half]] }); } return k.kg !== null ? some(k) : null; },          // (asked of one and the same place in a square ever after)
    take(x, z) { const k = K.get(key(x, z)); if (!k || k.kg === null || some(k) < 1) return false; k.kg -= FISH_KG; k.asked = now(); low.set(key(x, z), k); send({ take: [k.x + half, k.z + half, FISH_KG] }); return true; },
    saved: () => [...low.values()].filter((k) => k.kg < k.room * FULL).map((k) => [Math.round(k.x), Math.round(k.z), Math.round(k.kg * 10) / 10]),
    restore(list) { const good = (Array.isArray(list) ? list : []).filter((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)); if (!good.length) return; for (const [x, z] of good) { const k = { asked: now(), kg: null, room: 0, x, z }; K.set(key(x, z), k); low.set(key(x, z), k); } send({ left: good.map(([x, z, kg]) => [x + half, z + half, kg]), asks: good.map(([x, z]) => [x + half, z + half]) }); },
  };
  return { api, told(list) { for (const [x, y, kg, room] of list || []) { const k = K.get(key(x - half, y - half)); if (k) { k.kg = Math.max(0, kg); k.room = room; if (low.has(key(x - half, y - half)) && kg >= room * FULL) low.delete(key(x - half, y - half)); } } }, began() { running = true; for (const m of wait) send(m); wait = []; } };
}
