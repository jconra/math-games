// THE SAVES: an island for each player, side by side (the game's maker: "one save per player name"), kept in the browser by shared/players.js under a key of this game's own. Plain
// data and the tidy-up of it, no page (tests/save.test.mjs, tests/players.test.mjs).
//   const B = openSave({ rules, fresh, you, id })     rules: rules.js; fresh: a new game, always a player of its own beside the others: nobody's island is ever written over;
//                                          id: whose game (B.games has them), else the one played last. B.player: the player as shared/players.js keeps them; B.island: what is
//                                          below, or null for a new game. It never throws: a save that can't be read is put by, and a new game begins
//   B.games                                everyone's games that can be gone back to, the last played first: [{ id, name, day, scare, me, partner }] (me, partner: cast.js tidyTwo's)
//   B.full                                 as many as are kept (rules.js save.games): a new one waits till one is given up. Nothing already kept is ever dropped for being too many
//   B.giveUp(id)                           that game is gone, for good -> true if the browser really did
//   B.write(island)                        keep it -> true if the browser really did
//   const S = makeSaver({ save, times, say })   when: S.start(back) from here on (back: it is a saved game gone on with), S.touch() something changed, S.tick(dt, moved) each frame, S.now() (leaving the page)
// WHAT IS KEPT. The player's own top level is shared: name, look, and `levels`, `skill` and `start`, THE MATH'S OWN (the gathering round's: how well
// each kind of question goes, mathwood-valley/src/math/gathering.js; kept here as they are, never read). And player.island:
//   v       the form of it: 1. An older one is brought up to date by `tidy`, a newer one is read as far as it is understood and never thrown away
//   inv     [[id, n], ...] in the order of the slots       hand   a tool's id or null       left   what the left hand has (a torch) or null       vital   { health, drink, food }
//   at      { x, y, z, heading, yaw, own }: where you stand and look, own: through your own eyes; metres in the world, radians
//   place   which of the landing places the lab stood at (place.js): at another one you begin at the door instead
//   day, hour     which day of yours it is, from 1, and the island's hour, 0 to 24            math   questions on or off
//   begun   [{ id, swings, chops, done, b, side }, ...] the trees and stones whose question is answered and which stand yet, and how many blows are in them (gather.js)
//   lying   [{ id, n, x, z, turn }, ...] what you have put down                               door   the control room's door: open or shut
//   scare   how scary it is: 'friendly', 'adventure', 'scary', or null from before there was a choice      more    { <a system's name>: what it keeps } (systems.js)
//   world   THE ISLAND'S OWN (the island's round): whatever isle.saved() gives, felled trees, picked bushes and so on, handed back as it was to
//           makeIsland({ saved }). This file keeps it and knows nothing of what is in it
import { makeStore } from '../../shared/players.js';
import { ITEMS } from './goods.js?v=13';
import { CAST, tidyTwo } from './cast.js?v=8';

export const KEY = 'mathozoic.players', FORM = 1, SCARES = ['friendly', 'adventure', 'scary'];
const num = (v, d, a = -Infinity, b = Infinity) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(b, Math.max(a, v)) : d), whole = (v, d, a, b) => Math.round(num(v, d, a, b)), obj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
// (an id this build doesn't know, from a newer one or by damage, is left out; of two entries of a kind, one stack)
const things = (list, fill = []) => { const out = []; if (!Array.isArray(list)) return fill; for (const q of list) { const [id, n] = Array.isArray(q) ? q : obj(q) ? [q.id, q.n] : []; if (typeof id !== 'string' || !Object.hasOwn(ITEMS, id) || !(num(n, 0) >= 1)) continue; const was = out.find((o) => o[0] === id); if (was) was[1] += Math.floor(n); else out.push([id, Math.floor(n)]); } return out; };
// (a tree or a stone begun: its question's chops, the blows it takes and those done, fewer than all of them; where you stood for it and which side the cut is on, radians)
const some = (v, a, b) => { const n = num(v, null); return n == null ? null : Math.min(b, Math.max(a, n)); };
const started = (q) => { const swings = some(q.swings, 1, 99), chops = some(q.chops, 1, 1e6); return { id: q.id, swings, chops, done: whole(q.done, 0, 0, (swings || 99) - 1), b: some(q.b, -99, 99), side: some(q.side, -99, 99) }; };
// any save's island made into one this build can open; null: there is nothing in it to go back to
export function tidy(s, rules) {
  if (!obj(s)) return null; const p = s.at; if (!obj(p) || ![p.x, p.y, p.z].every((v) => num(v, null) != null)) return null;
  const V = obj(s.vital) ? s.vital : {}, N = rules.numbers, inv = things(s.inv, rules.start.map((q) => [...q]));
  return { ...s, v: Math.max(FORM, whole(s.v, FORM, 0)), inv, hand: inv.some((q) => q[0] === s.hand) && ITEMS[s.hand].tool ? s.hand : null, left: inv.some((q) => q[0] === s.left) && ITEMS[s.left].left ? s.left : null, vital: Object.fromEntries(Object.keys(N).map((k) => [k, num(V[k], N[k], 0, 100)])),
    at: { x: p.x, y: p.y, z: p.z, heading: num(p.heading, 0), yaw: num(p.yaw, num(p.heading, 0)), own: p.own === true }, place: whole(s.place, 0, 0), day: whole(s.day, 1, 1), hour: num(s.hour, 8, 0, 24) % 24, math: s.math !== false, scare: SCARES.includes(s.scare) ? s.scare : null, more: obj(s.more) ? s.more : null, door: s.door !== false,
    lying: (Array.isArray(s.lying) ? s.lying : []).filter((q) => obj(q) && things([q]).length && num(q.x, null) != null && num(q.z, null) != null).map((q) => ({ id: q.id, n: Math.floor(q.n), x: q.x, z: q.z, turn: num(q.turn, 0) })), world: obj(s.world) ? s.world : null, begun: (Array.isArray(s.begun) ? s.begun : []).filter((q) => obj(q) && /^[a-z]\d+$/.test(q.id)).map(started) };
}
// (a store of the game's kind; the tests and the gathering round use the same)
export const playerStore = (rules, key = KEY) => makeStore({ key, version: 1, max: rules.save?.games ?? 6, game: 'Mathozoic Island', fix: (p) => { const s = tidy(p.island, rules); if (s) p.island = s; else if (p.island) { p.islandBroken = p.island; delete p.island; } return p; } });

// WHO SOMEBODY IS AND WHO IS WITH THEM, their names, titles and looks (cast.js tidyTwo): as saved, in player.look { you, me, partner }; a save of before there was a choice has only `you`, 'man' or 'woman'
const twoOf = (p, rules, you = null) => tidyTwo(p.island ? p.look : null, you || (p.island && !obj(p.look?.me) ? (p.look?.you === 'woman' ? 'woman' : 'man') : null), rules.who);
export function openSave({ rules, fresh = false, you = null, key = KEY, id = null } = {}) {
  let store = null, player = null, all = []; try { store = playerStore(rules, key); all = store.load(); } catch (e) { console.warn('Mathozoic Island: the saves could not be opened; a new game begins', e); }
  // (whoever has no island, for it could not be read, is taken for the new game only if there is nobody else: their math goes on, and nobody gets another child's)
  const kept = all.filter((p) => p.island); player = (!fresh && (kept.find((p) => p.id === id) || kept[0])) || (kept.length ? null : all[0]) || null;
  try { player ||= store?.make('Player', {}); } catch (e) { console.warn('Mathozoic Island: a new player could not be made', e); }
  player ||= { id: 'here', name: 'Player', look: {} };      // (there is always one to play with, kept or not)
  const island = fresh ? null : player.island || null, card = (p) => { const w = twoOf(p, rules); return { id: p.id, name: w.me.name, day: p.island.day, scare: p.island.scare, me: w.me, partner: w.partner }; };
  const B = { store, island, games: kept.map(card), get full() { return B.games.length >= (store?.max ?? 6); }, get player() { return player; }, get works() { try { return !!store && store.works(); } catch (e) { return false; } },
    // (?you= asks for one of two bodies, whoever is saved. B.you: which of them you are)
    who: twoOf(island ? player : {}, rules, you), get you() { return CAST[B.who.me.id].body; },
    giveUp(gone) { if (!store || !B.games.some((g) => g.id === gone)) return false; const ok = store.remove(gone); B.games = B.games.filter((g) => g.id !== gone); return ok; },
    write(next) { try { if (!store) return false; player.name = B.who.me.name || player.name; player.look = { ...(obj(player.look) ? player.look : {}), you: B.you, me: { ...B.who.me }, partner: { ...B.who.partner } }; player.island = { ...next, v: Math.max(FORM, next.v || 0) }; player.last = Date.now(); return !!store.save(player); } catch (e) { console.warn('Mathozoic Island: not saved', e); return false; } } };
  return B;
}

// WHEN IT SAVES: a little after something changes (so ten berries are one save), now and then as you walk, and as the page is left. say(kept): told
// the first time, then no oftener than times.say; kept false: the browser is not keeping it, said once
export function makeSaver({ save, times, say = () => {} }) {
  let due = null, since = 0, quiet = Infinity, told = false, going = false;
  const S = { get on() { return going; }, saves: 0, start(back = false) { going = true; if (back) quiet = 0; else S.touch(); }, touch() { if (going && due == null) due = times.after; }, now() { if (!going) return false; due = null; since = 0; const kept = save(); S.saves++; if (kept ? quiet >= times.say : !told) { quiet = 0; if (!kept) told = true; say(kept); } return kept; },
    tick(dt, moved) { if (!going) return; quiet += dt; since += dt; if (due != null && (due -= dt) <= 0) S.now(); else if (moved && since >= times.walking) S.now(); } };
  return S;
}
