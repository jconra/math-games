// WHAT SOMEBODY PLANTED ON THE ISLAND (Mathozoic Island): berry bushes and fruit trees near the base, isle.planted. The game's maker: "I think trees should slowly grow. We might even want to have the
// option of planting trees near the base to provide food"; "I like the idea of being able to farm berries or something that they like."
// Planted, a thing is one of the island's own plants, with a number of its own (gather.js SOWN): it comes up out of dug earth as a seedling and goes through the Flora Library's own shapes for its age (felled.js, as a
// young tree on a stump does), and once it is grown the forest draws it, near and far (plants.js grew). A bush then bears, is picked and ripens again as any bush (berries.js); a tree can be felled as any tree, and
// grows back. How long it all takes is gather.js DAYS, by the island's own clock, in the island's own save. What is here: the calls, the dug earth and the fruit on a tree.
//   put(what, x, z)   'bush' or 'tree', a seedling there from now on -> its id ('b1000003', 't1000004'), or null: no room for more         take(id)   dug up, gone for good
//   can(x, z)         is it ground a plant grows in: '' or why not, in words          near(x, z, r), list(), get(id)   what stands planted: { id, what, x, y, z, height, r, grown (0..1), ripe (0..1: its berries
//                     or its fruit), days (of the island's, till it bears) }            pick(id)   a tree's ripe fruit -> { id, x, y, z, height, places: [[x, y, z], ...] } where each bunch hung, or null (a bush: isle.pick)
// How the dug earth and the fruit are drawn is plantedwork.js; this file is plain data (tests/planted.test.mjs).
import { DAYS, isSown, bushId, treeId } from './gather.js?v=5';
import { hash01 } from './driver.js?v=10';

// THE FRUIT TREE is the island's spreading fig, kept small as an orchard's is (metres; the wild ones stand 11 to 19). A sycamore fig bears on its trunk and its big limbs, in bunches, not out among its leaves: so its
// fruit is where somebody on foot can reach it, and that is true of the real tree
export const TREE = { kind: 'fig', tall: [5, 5.8] }, BUSH = { tall: [1.35, 1.6] };
export const FRUIT = { a: '#5e1f2b', b: '#c4633c', r: 0.045, bunches: 16, of: 6, low: 0.9, high: 2.5 };          // (its dark and light side; half as wide, metres; so many bunches of so many; from so high to so high over the ground)
const mix = (a, b, k) => a + (b - a) * k, NOTHING = { changed() {}, beds() {}, places: () => [], going() {}, gone() {}, update() {}, dispose() {} };

export function makePlanted({ L, store, heightAt, plants, felled, work = NOTHING, onChange = () => {} }) {
  const api = {}, all = () => [...store.sown.values()], idOf = (r) => (r.kind === 'berry' ? bushId(r.n) : treeId(r.n)), recOf = (id) => (typeof id === 'string' ? store.sown.get(+id.slice(1)) : null), changed = () => { felled()?.sown(); work.changed(); onChange(); };
  const tell = (r) => { const bush = r.kind === 'berry', g = store.sprout(r.n), age = store.now - r.at, grown = bush ? DAYS.bush : DAYS.tree, more = bush ? DAYS.berries : DAYS.fruit, down = store.trees.has(r.n);
    const ripe = !r.up || down ? 0 : bush ? (store.laden(r.n) ? 1 : 0) : store.fruit(r.n), since = bush ? store.picked(r.n) : r.bare == null ? more : store.now - r.bare; return { id: idOf(r), n: r.n, what: bush ? 'bush' : 'tree', x: r.x, y: heightAt(r.x, r.z), z: r.z, height: r.h, r: bush ? r.h * 0.45 * Math.max(0.3, g) : 0.4, grown: g, down, ripe, days: ripe >= 1 ? 0 : Math.max(0, r.up ? more - Math.max(0, since) : grown - age + more) }; };


  Object.assign(api, {
    can(x, z) { const k = L.cellAt(x, z), K = k < 0 ? -1 : L.kind[k]; return K === 2 ? '' : K === 0 || K === 5 || K === 6 ? 'Too wet here' : K === 1 ? 'Nothing grows in sand' : 'Nothing grows on rock'; },
    put(what, x, z) {
      const P = plants(); if (!P) return null; const T = what === 'bush' ? BUSH : TREE, n = store.sow({ kind: what === 'bush' ? 'berry' : TREE.kind, x, z, h: mix(...T.tall, hash01(Math.round(x * 100), Math.round(z * 100), 73)) }), r = store.sown.get(n);
      if (!P.sow(r)) { store.unsow(n); return null; } changed(); return idOf(r);
    },
    take(id) { const r = recOf(id); if (!r) return false; plants()?.dug(r.n); store.unsow(r.n); work.gone(r.n); changed(); return true; },
    // (the dug earth: round each, or one bed under a whole row)
    beds: (yes) => work.beds(yes),
    // (for trying: as if it had been planted so many of the island's days ago)
    age(id, days) { const r = recOf(id); if (!r) return; r.at = store.now - days; if (r.up) { r.up = false; store.grownUp(r.n); } changed(); },          // (one that is grown already: its berries or its fruit are counted from then as well)
    near: (x, z, reach) => all().filter((r) => Math.hypot(r.x - x, r.z - z) < reach + 0.7).map(tell), list: () => all().map(tell), get: (id) => { const r = recOf(id); return r ? tell(r) : null; },
    pick(id, secs = 1.6) {
      const r = recOf(id); if (!r || r.kind === 'berry' || store.fruit(r.n) < 1) return null; const s = plants()?.spot(r.n); if (!s) return null; const places = work.places(s); store.pluck(r.n); work.going(r.n, secs); return { id, x: s.x, y: s.y, z: s.z, height: s.height, places };
    },
    get any() { return store.sown.size > 0; },
  });
  return { api, sown: all, isSown, update: (dt, camera) => work.update(dt, camera), dispose: () => work.dispose(), feet: () => all().map((r) => ({ x: r.x, z: r.z, turn: 0, w: r.kind === 'berry' ? 0.8 : 1.1, d: r.kind === 'berry' ? 0.8 : 1.1 })) };
}
