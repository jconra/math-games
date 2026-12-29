// THE FISH IN THE WATER, as a page asks for them (Mathozoic Island): isle.fish. How many there are is the run's own (labs/ecosystem-rt/fishing.js), which goes on in its worker: this asks it now and then and keeps what it last said.
//   isle.fish.at(x, z)        how many somebody may take there, by what the run last said: a whole number, or null while nothing is known yet (it is being asked)
//   isle.fish.take(x, z)      one of them out of that very water -> true if there was one
//   isle.fish.saved()         the water somebody has fished in and that has not filled again: [[x, z, kg], ...]        isle.fish.restore(list)   the same, as the game is opened again
//   isle.fish.sheet(x, z)     how high the water is DRAWN there (land.js waterArrays): by a bank its sheet runs on a little lower, by a fall much lower, than the water's own level is; the sea's height where none is seen
//                             (water.js draws a river only as far as its depth runs out, waterland.js freshAttributes. On Potato the ground by a stream is drawn lower than it is, and only that shore is to be trusted)
// POUND: what one fish weighs, kilograms. Places are the land's own metres
import { KEEP } from '../ecosystem-rt/fishing.js?v=2';
const SQUARE = 20, EVERY = 4, STALE = 45;          // (the run's own squares, metres; seconds between two askings after the same water; and after so many a save asks again)
export const FISH_KG = 2.5 * 0.4536, FULL = 0.68;          // (a square is left out of the save once it is as full as a square is that nobody fishes in)
export function makeFishing({ L, post, now = () => performance.now() / 1000 }) {
  const half = L.world / 2, K = new Map(), low = new Map(); let running = false, wait = [];
  const key = (x, z) => Math.floor((x + half) / SQUARE) + ',' + Math.floor((z + half) / SQUARE), send = (m) => { if (running) post({ type: 'fish', ...m }); else wait.push(m); };
  const some = (k) => Math.max(0, Math.floor((k.kg - k.room * KEEP) / FISH_KG + 1e-6));
  const n = L.n, corners = new Map(), wet = (k) => (L.kind[k] === 5 || L.kind[k] === 6) && Number.isFinite(L.water[k]);
  function corner(i, j) { const k = j * n + i; let y = corners.get(k); if (y !== undefined) return y; if (wet(k)) y = [L.water[k], Math.max(0.45, L.water[k] - L.height[k])]; else { let s = 0, m = 0; for (let b = Math.max(0, j - 1); b <= Math.min(n - 1, j + 1); b++) for (let a = Math.max(0, i - 1); a <= Math.min(n - 1, i + 1); a++) if (wet(b * n + a)) { s += L.water[b * n + a]; m++; } y = m ? s / m - 0.15 : null; if (m) y = [y, Math.max(-0.4, Math.min(y - L.height[k], 0.3))]; } if (corners.size > 4000) corners.clear(); corners.set(k, y); return y; }
  function sheet(x, z) {
    const fx = (x + half) / L.cell - 0.5, fz = (z + half) / L.cell - 0.5, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, sea = L.sea ?? 0; if (i < 0 || j < 0 || i >= n - 1 || j >= n - 1) return sea;
    const k = j * n + i; if (!wet(k) && !wet(k + 1) && !wet(k + n) && !wet(k + n + 1)) return sea;
    const a = corner(i, j), b = corner(i + 1, j), c = corner(i, j + 1), d = corner(i + 1, j + 1), across = wet(k) && wet(k + n + 1) && !wet(k + 1) && !wet(k + n);          // (its two triangles, folded as waterland.js joinStreams folds them)
    const mid = (q) => (across ? (v > u ? a[q] * (1 - v) + c[q] * (v - u) + d[q] * u : a[q] * (1 - u) + b[q] * (u - v) + d[q] * v) : u + v <= 1 ? a[q] + (b[q] - a[q]) * u + (c[q] - a[q]) * v : d[q] + (c[q] - d[q]) * (1 - u) + (b[q] - d[q]) * (1 - v)); return mid(1) > 0.03 ? Math.max(sea, mid(0)) : sea;
  }
  const api = {
    sheet,
    at(x, z) { const id = key(x, z), t = now(); let k = K.get(id); if (!k || t - k.asked > EVERY) { if (k) k.asked = t; else K.set(id, k = { asked: t, kg: null, room: 0, x, z }); send({ asks: [[k.x + half, k.z + half]] }); } return k.kg !== null ? some(k) : null; },          // (asked of one and the same place in a square ever after)
    take(x, z) { const k = K.get(key(x, z)); if (!k || k.kg === null || some(k) < 1) return false; k.kg -= FISH_KG; k.asked = now(); low.set(key(x, z), k); send({ take: [k.x + half, k.z + half, FISH_KG] }); return true; },
    // (it fills again by itself, also where nobody has been since: what was last heard of it a while ago is asked again, for the next save)
    saved: () => { const t = now(), old = [...low.values()].filter((k) => t - k.asked > STALE); if (old.length) { for (const k of old) k.asked = t; send({ asks: old.map((k) => [k.x + half, k.z + half]) }); } return [...low.values()].filter((k) => k.kg < k.room * FULL).map((k) => [Math.round(k.x), Math.round(k.z), Math.ceil(k.kg * 100 - 0.01) / 100]); },
    restore(list) { const good = (Array.isArray(list) ? list : []).filter((q) => Array.isArray(q) && q.length === 3 && q.every(Number.isFinite)); if (!good.length) return; for (const [x, z] of good) { const k = { asked: now(), kg: null, room: 0, x, z }; K.set(key(x, z), k); low.set(key(x, z), k); } send({ left: good.map(([x, z, kg]) => [x + half, z + half, kg]), asks: good.map(([x, z]) => [x + half, z + half]) }); },
  };
  return { api, told(list) { for (const [x, y, kg, room] of list || []) { const k = K.get(key(x - half, y - half)); if (k) { k.kg = Math.max(0, kg); k.room = room; if (low.has(key(x - half, y - half)) && kg >= room * FULL) low.delete(key(x - half, y - half)); } } }, began() { running = true; for (const m of wait) send(m); wait = []; } };
}
