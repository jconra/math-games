// A WILD ANIMAL THAT IS INSIDE WHEN THE WALL CLOSES (defence.js joins it; its numbers rules_defence.js `shut`). What it does is the simulation's (labs/ecosystem-rt/people.js, SHUT IN): it walks along the wall and leaves by
// the first gate that is open. Here it is on the map while it is inside, and if it is not out after a while your partner says so, once for each. Plain, no page (tests/shutin.test.mjs).
//   makeShutIn({ G }) -> { step(dt), list }          list: the ones inside just now, isle.minds' own cards
import { DEFENCE } from './rules_defence.js?v=3';
const R = DEFENCE.shut;
// what is said over your partner: "A raptor is shut in" / "2 animals are shut in"
export const words = (L) => { const n = (L[0].name || 'animal').toLowerCase(); return L.length > 1 ? `${L.length} animals are shut in` : `${/^[aeiou]/.test(n) ? 'An' : 'A'} ${n} is shut in`; };
export function makeShutIn({ G }) {
  const { isle, carry } = G, since = new Map(), told = new Set(), last = new Map(), marks = new Set(); let look = 0, t = 0, L = [];
  const quiet = () => !(G.may?.() ?? true) || carry.open || G.of.danger?.busy || G.of.danger?.near || G.of.danger?.mate?.down;
  return {
    get list() { return L; },
    step(dt) {
      t += dt; if ((look -= dt) > 0) return; look = R.looks; const all = isle.minds?.list?.() || []; L = all.filter((m) => (m.ph === 'shut' || m.ph === 'out') && !isle.tame?.of?.(m.id)?.tame); /* (your own is at home there) */ const now = new Set(L.map((m) => m.id));
      for (const m of L) { if (!since.has(m.id)) since.set(m.id, t); last.set(m.id, m.ph); marks.add(m.id); carry.map?.mark?.('shut ' + m.id, { x: m.x, z: m.z, kind: 'tame' /* (the sign that is an animal; its name says the rest) */, name: (m.name || 'Animal') + ' shut in', quiet: true }); }
      for (const id of marks) if (!now.has(id)) { marks.delete(id); carry.map?.unmark?.('shut ' + id); }
      // (one that hunts, or runs from something, for a while is still inside, and has been spoken of: only one that was on its way out is spoken of again if it is shut in another time)
      for (const id of since.keys()) if (!now.has(id)) since.delete(id); for (const id of told) if (!now.has(id) && (last.get(id) === 'out' || all.some((m) => m.id === id && m.ph === 'leave'))) { told.delete(id); last.delete(id); }
      const long = L.filter((m) => m.ph === 'shut' && !told.has(m.id) && t - since.get(m.id) > R.after); if (!long.length || quiet()) return;
      // (said once: with the sound off the words over them are all there is of it, and count)
      const O = G.of.orders; if (!O?.calls || G.sounds?.saying) return; O.calls('check the map', { text: words(long), secs: R.says }); for (const m of long) told.add(m.id);
    },
  };
}
