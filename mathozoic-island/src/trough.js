// THE FEEDING TROUGH (stations.js joins it): berries poured in from what you carry or a crate at the base, and your plant eaters come to it by themselves when they are hungry; wild ones too, where no fence keeps them
// out. The eating is the simulation's (labs/ecosystem-rt/tame.js: seen from 70 metres), the berries that lie in it are drawn by the island (labs/dino/tamework.js), as many as there are. One trough only: the island knows one.
//   inIt(isle): how many lie in it          joinTrough(S, look)   look: how it looks and stands (kinds.js KINDS.trough), handed in, so that this file runs in a test with no page (tests/trough.test.mjs)
// MEAT AND FISH go into it too, for the hunters of yours: E puts in what there is the least of in it, of what you have (each lies there as a heap of its own: taming.js fill(n, good)); up to MEATS pieces of each.
// NOTHING IS LOST: what is poured is in it on the very step it leaves the pack (the light flies after, and only shows it); opened again, what was left in it is there; taken away, it comes back to you.
import { headingOf } from '../../labs/dino/footprint.js?v=3';
import { FARM as R } from './rules_farm.js?v=1';
import { pour } from './farmsum.js?v=12';

const MEATS = 12, GOODS = ['berries', 'meat', 'fish'];
export const inIt = (isle, good = 'berries') => isle.tame?.foods?.().find((f) => f.kind === 'trough' && (f.good || 'berries') === good)?.berries || 0;
export function joinTrough(S, look) {
  const { isle } = S.G, tame = () => isle.tame, at = (b) => [b.x, b.z], its = () => tame()?.foods?.().find((f) => f.kind === 'trough' && (f.good || 'berries') === 'berries') || null, stands = (b) => { const f = its(); return !!f && Math.hypot(f.x - b.x, f.z - b.z) <= 0.05; };
  // (what E would put in now: [good, how many], the berries first as long as there are no more of them in it than of the rest)
  const room = (good, n, has) => (good === 'berries' ? pour(n, has) : Math.max(0, Math.min(Math.floor(n), MEATS - has))), next = (b) => GOODS.map((g) => [g, room(g, S.stores.have(g, at(b)) || 0, inIt(isle, g)), inIt(isle, g) / (g === 'berries' ? R.trough : MEATS)]).filter((q) => q[1] > 0).sort((p, q) => p[2] - q[2])[0] || null;
  S.kind('trough', {
    ...look, can: (q, not) => ([...S.recs.values()].some((b) => b.kind === 'trough' && b.id !== not) ? 'You have a trough' : null), gone(b) { if (stands(b)) tame().trough(null); },          // (one still as light counts: the island knows one only)
    // (from then on the island draws it. Opened again it is there already, with what was left in it)
    at(b, obj) { const T = tame(); if (!T?.trough) return; if (!stands(b)) T.trough({ x: b.x, z: b.z, heading: headingOf(b) }); obj.visible = false; },
    empty(b) { const back = {}; if (stands(b)) for (const g of GOODS) { const n = inIt(isle, g); if (n) back[g] = n; } return back; },
    sign(b, Q) { const has = inIt(isle), q = next(b), n = q ? q[1] : 0; Q.dull = !n; if (q && q[0] !== 'berries') { const m = inIt(isle, q[0]); Q.text = 'Put in ' + q[0] + (m ? '\n' + m + ' in it' : ''); return Q; } Q.text = n ? 'Fill it' + (has ? '\n' + has + ' in it' : '\nIt is empty') : has >= R.trough ? 'Trough\nIt is full' : has ? 'Trough\n' + has + (has === 1 ? ' berry in it' : ' berries in it') : 'Trough\nNeeds berries'; return Q; },
    use(b) { if (!stands(b)) return; const q = next(b), n = q ? q[1] : 0, L = n ? S.spend({ [q[0]]: n }, at(b)) : null; if (!L) return; tame()?.fill?.(n, q[0]); S.saved(); S.fly(L, () => b.to((Math.random() - 0.5) * 2.4, 0.42, 0), { each: (id, k, p) => S.play('taken', p), done: () => S.play('part laid', b.to(0, 0.4, 0)) }); },
  });
}
