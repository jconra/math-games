// THE FEEDING TROUGH (stations.js joins it): berries poured in from what you carry or a crate at the base, and your plant eaters come to it by themselves when they are hungry; wild ones too, where no fence keeps them
// out. The eating is the simulation's (labs/ecosystem-rt/tame.js: seen from 70 metres), the berries that lie in it are drawn by the island (labs/dino/tamework.js), as many as there are. One trough only: the island knows one.
//   inIt(isle): how many lie in it          joinTrough(S, look)   look: how it looks and stands (kinds.js KINDS.trough), handed in, so that this file runs in a test with no page (tests/trough.test.mjs)
// NOTHING IS LOST: what is poured is in it on the very step it leaves the pack (the light flies after, and only shows it); opened again, what was left in it is there; taken away, it comes back to you.
import { headingOf } from '../../labs/dino/footprint.js?v=1';
import { FARM as R } from './rules_farm.js?v=1';
import { pour } from './farmsum.js?v=4';

export const inIt = (isle) => isle.tame?.foods?.().find((f) => f.kind === 'trough')?.berries || 0;
export function joinTrough(S, look) {
  const { isle } = S.G, tame = () => isle.tame, at = (b) => [b.x, b.z], its = () => tame()?.foods?.().find((f) => f.kind === 'trough') || null, stands = (b) => { const f = its(); return !!f && Math.hypot(f.x - b.x, f.z - b.z) <= 0.05; };
  S.kind('trough', {
    ...look, can: (q, not) => ([...S.recs.values()].some((b) => b.kind === 'trough' && b.id !== not) ? 'You have a trough' : null), gone(b) { if (stands(b)) tame().trough(null); },          // (one still as light counts: the island knows one only)
    // (from then on the island draws it. Opened again it is there already, with what was left in it)
    at(b, obj) { const T = tame(); if (!T?.trough) return; if (!stands(b)) T.trough({ x: b.x, z: b.z, heading: headingOf(b) }); obj.visible = false; },
    empty(b) { const n = stands(b) ? inIt(isle) : 0; return n ? { berries: n } : {}; },
    sign(b, Q) { const has = inIt(isle), n = pour(S.stores.have('berries', at(b)), has); Q.dull = !n; Q.text = n ? 'Fill it' + (has ? '\n' + has + ' in it' : '\nIt is empty') : has >= R.trough ? 'Trough\nIt is full' : has ? 'Trough\n' + has + (has === 1 ? ' berry in it' : ' berries in it') : 'Trough\nNeeds berries'; return Q; },
    use(b) { if (!stands(b)) return; const n = pour(S.stores.have('berries', at(b)), inIt(isle)), L = n ? S.spend({ berries: n }, at(b)) : null; if (!L) return; tame()?.fill?.(n); S.saved(); S.fly(L, () => b.to((Math.random() - 0.5) * 2.4, 0.42, 0), { each: (id, k, p) => S.play('taken', p), done: () => S.play('part laid', b.to(0, 0.4, 0)) }); },
  });
}
