// A BATCH, as plain sums, no page needed: what it takes, how many can be made, what a station that works by itself has done in so many seconds; and what goes over between you and a crate.
// station.js and works.js draw it, crates.js the crates.
//   sleptOn(was, now, dt) -> seconds the stations have worked on while you slept      undone(data) -> { id: n } what comes back of a batch not finished      some(from, slot, n, to, fit) -> how many went over
//   takes(r, n) -> { id: n }      most(r, stores, at, room)      works(data, dt, secs) -> [{ id, n }] done      coming(data), lying(data)      putAll(yours, box), takeFor(want, box, yours) -> { id: n } that went
import { add, count, store, take as takeSlot } from '../../labs/holo-ui/logic.js?v=9';
import { BUILDINGS, FROM, RECIPES } from './rules_things.js?v=11';
import { takeOut } from './stores.js?v=11';
import { ITEMS } from './goods.js?v=12';
import { many, list as said } from './say.js?v=11';
import { widthOf } from '../../labs/holo-ui/type.js?v=4';

// (the same thing may be made at two stations, a board at the bench and at the sawmill: `at` says whose)
export const recipe = (id, at = null) => RECIPES.find((r) => r.id === id && (!at || r.at === at));
// (WEAPONS: what is not offered in this game: on Friendly no bow, arrow, rifle, cartridge or gauss gun. weapons.js puts them in)
export const UNOFFERED = new Set();
export const rowsFor = (at) => RECIPES.filter((r) => r.at === at && !UNOFFERED.has(r.id));
// what the page says of a recipe: its name, what it makes of what (or what the thing is good for), what its fire takes, what it wants ('' when nothing). Each fits on one line of the page
const cap = (s) => s[0].toUpperCase() + s.slice(1);
export function saysOf(r) { const L = Object.entries(r.of); return { name: ITEMS[r.id]?.name || r.id, line: L.length === 1 ? `${cap(many(L[0][0], L[0][1]))} ${L[0][1] === 1 ? 'makes' : 'make'} ${many(r.id, r.gives)}` : ITEMS[r.id]?.does || '', fire: r.burns ? `${cap(many(r.burns[0], 1))} on the fire is enough for ${r.burns[1]}` : '' }; }
export const needsOf = (r, lacks) => { if (!Object.keys(lacks).length) return ''; const t = `Needs ${said(lacks, Object.keys(lacks).length > 2 ? ', ' : ' and ')}`; return widthOf(t, LEAST) > 274 ? t.replaceAll(' bars', '') : t; /* ("4 iron, 4 copper, 2 boards": on one line of the button) */ }, wantsOf = (r, lacks) => { if (!Object.keys(lacks).length) return ''; const t = `${ITEMS[r.id]?.name || r.id} needs ${said(lacks, ', ')}`; return widthOf(t, LEAST) > 308 ? `Needs ${said(lacks, ', ')}` : t; /* (on one line of the page) */ };
// the figures of what a station makes, in so much room however many there are: as large as they go (big at the most), in one row, and in two or more once they would be under 40 across
export function cells(n, room, big) { const most = Math.max(1, Math.min(n, Math.floor((room + 6) / 46))), cols = Math.ceil(n / Math.ceil(n / most)) /* (rows as even as they go, so that each is as large as it can be) */, gap = cols > 5 ? 6 : 8; return { cols, rows: Math.ceil(n / cols), gap, s: Math.min(big, Math.floor((room - gap * (cols - 1)) / cols)) }; }
// a line of words in so much room: its size, smaller if it must be, never under `least` (tests/batch.test.mjs measures every line there is)
export const LEAST = 8.5, sizeFor = (text, size, room, least = LEAST) => Math.max(least, Math.min(size, size * room / Math.max(1, widthOf(text, size))));
// what a batch of n takes, the fuel too (a log melts so many: one begun is one spent)
export function takes(r, n) { const T = Object.fromEntries(Object.entries(r.of).map(([id, m]) => [id, m * n])); if (r.burns) T[r.burns[0]] = (T[r.burns[0]] || 0) + Math.ceil(n * r.gives / r.burns[1]); return T; }
// how many times over it can be made: as the stores allow, and as there is room for in the station (room: things)
// how many the dial stands at when a page is opened first: four, or as many as there is enough for; of a thing you need only once (a tool, a thing to wear), one
export const startsAt = (r, can) => Math.min(ITEMS[r.id]?.one || ITEMS[r.id]?.use === 'wear' ? 1 : 4, Math.max(1, can));
export function most(r, stores, at, room = Infinity) { let lo = 0, hi = Math.min(99, Math.floor(room / r.gives)); while (lo < hi) { const m = (lo + hi + 1) >> 1; if (Object.keys(stores.lacks(takes(r, m), at)).length) hi = m - 1; else lo = m; } return lo; }
// the station by itself: dt seconds on. -> [{ id, n }] what was done in them
export function works(d, dt, secs, at = null) { const out = []; let left = dt; while (d.q?.length && left > 0) { const need = secs - (d.t || 0); if (left < need) { d.t = (d.t || 0) + left; break; } left -= need; d.t = 0; const q = d.q[0], r = recipe(q[0], at); if (r) { d.out = d.out || {}; d.out[r.id] = (d.out[r.id] || 0) + r.gives; out.push({ id: r.id, n: r.gives }); } if (--q[1] <= 0) d.q.shift(); } if (!d.q?.length) { delete d.q; delete d.t; } return out; }
// (the hours you lay asleep, or were down: the island's clock has run on ahead of yours, and what works by itself has worked on all the while. was, now: the island's hours. -> the seconds that are more than your own dt; an
// hour of the island is so many seconds: labs/ecosystem-rt's clock)
export const HOUR = 75, sleptOn = (was, now, dt) => { if (was == null || now == null) return 0; const d = (((now - was) % 24) + 24) % 24; return d > 18 ? 0 : Math.max(0, d * HOUR - dt); };
export const coming = (d, at = null) => (d.q || []).reduce((s, q) => s + q[1] * (recipe(q[0], at)?.gives || 1), 0), lying = (d) => Object.values(d.out || {}).reduce((s, n) => s + n, 0);
// how many of one thing a station holds: ready, and still to come
export const inIt = (d, id, at = null) => (d?.out?.[id] || 0) + coming({ q: (d?.q || []).filter((q) => q[0] === id) }, at);

// is it at work by itself (a queue, or the still's log on the fire)? Then it goes on however far away you are, after a save is opened too
export const going = (d) => !!(d.q?.length || d.w);
// what is still to come when the station is taken down: the things for it, and the logs no part of which has burned (one begun is one spent). q: [id, how many are left, of how many]
export function undone(d, at = null) {
  const back = {}, put = (id, n) => { if (n > 0) back[id] = (back[id] || 0) + n; };
  (d.q || []).forEach(([id, left, of = left], i) => { const r = recipe(id, at); if (!r) return; for (const [k, m] of Object.entries(r.of)) put(k, m * left); if (r.burns) { const logs = (n) => Math.ceil(n * r.gives / r.burns[1]), lit = of - left + (i === 0 && d.t > 0 ? 1 : 0); put(r.burns[0], logs(of) - logs(lit)); } });
  return back;
}
// all that a station taken down has in it: what lies ready and what comes back
export function holding(d, at = null) { const all = undone(d, at); for (const [id, n] of Object.entries(d.out || {})) all[id] = (all[id] || 0) + n; return all; }

// how far a point `v` (from the shoulder) has to move along `b` (a unit way, back toward you) until an arm of length R reaches it. Under 0: it may go so much further the other way. Out of
// reach wherever it goes along b: to where it is nearest
export function pulled(v, b, R) { const a = v[0] * b[0] + v[1] * b[1] + v[2] * b[2], d = a * a - (v[0] ** 2 + v[1] ** 2 + v[2] ** 2) + R * R; return -a - Math.sqrt(Math.max(0, d)); }

// ── the crates ──
// (fit(id, n): how many of n there is room for. For what you carry it must be carry.fits, which counts what is still on its way up the beam: that room is promised)
const any = (id, n) => n;
export const HOLDS = BUILDINGS.crate.holds || 200, SLOTS = 12;
// the raw things: what comes out of the ground, off a tree, out of the smelter or the saw, not a tool and not food for the way
export const raw = (id) => (!!FROM[id] && !['berries', 'fig', 'meat', 'fish'].includes(id)) || ['iron', 'copper', 'board', 'rope', 'fibre', 'hide'].includes(id);
export const boxOf = (data) => store(HOLDS, SLOTS, data.box || []), listOf = (box) => box.slots.filter(Boolean).map((q) => [q.id, q.n]);
// all the raw things of one store into another: { id: n } that went
export function putAll(from, to) { const out = {}; for (const id of new Set(from.slots.filter((q) => q && raw(q.id)).map((q) => q.id))) { const m = add(to, id, count(from, id)); if (m) { takeOut(from, id, m); out[id] = m; } } return out; }
// what the nearest planned building still wants, out of a crate into what you carry, as much as there is and as much as you can lift: { id: n }
export function takeFor(want, from, to, fit = any) { const out = {}; for (const [id, n] of Object.entries(want)) { const k = Math.min(Math.max(0, n - count(to, id)), count(from, id)), m = k ? add(to, id, fit(id, k)) : 0; if (m) { takeOut(from, id, m); out[id] = m; } } return out; }
// n out of one slot of a store into another
export function some(from, slot, n, to, fit = any) { const q = from.slots[slot], m = q ? add(to, q.id, fit(q.id, Math.min(n, q.n))) : 0; if (m) takeSlot(from, slot, m); return m; }
