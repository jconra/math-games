// HUNTING (Adventure and Scary): a small animal you brought down lies as if asleep, and one press sends it up the beam as food. Which ones: rules_weapons.js HUNT; how much meat: rules_danger.js DANGER.meat, by its weight.
//   const H = makeHunt(G, { had })     H.mine(id) it was you who struck it     H.here(p, out, by), H.sign(t, S), H.use(t)  as gather.js's `more`     H.step(dt), H.plain(), H.list
import { HUNT } from './rules_weapons.js?v=1';
import { DANGER } from './rules_danger.js?v=1';
export const meatOf = (kg, M = DANGER.meat) => Math.max(1, Math.min(kg > M.big ? 99 : M.most, Math.ceil(kg / M.kg)));
export function makeHunt(G, { had = [] } = {}) {
  const { isle, carry, sounds, me } = G, list = (Array.isArray(had) ? had : []).filter((b) => b && b.kg).map((b) => ({ ...b })), by = new Map(); let t = 0;
  isle.minds.on((e) => { if (e.what !== 'falls' || !by.has(e.id) || e.kg > HUNT.heaviest) return; list.push({ id: e.id, x: e.x, z: e.z, kg: e.kg, left: HUNT.lies, name: by.get(e.id), wait: 1.2 }); G.saved(); });
  return {
    list, mine(id) { const a = isle.minds.of(id); by.set(id, a?.name || ''); }, plain: () => list.filter((b) => !b.gone).map(({ id, x, z, kg, left, name }) => ({ id, x: +x.toFixed(2), z: +z.toFixed(2), kg, left: Math.round(left), name })),
    here(p, out, more) { for (const b of list) if (!b.gone && !(b.wait > 0) && Math.hypot(b.x - p.x, b.z - p.z) < HUNT.reach + 0.6) out.push({ kind: 'body', id: 'body' + b.id, use: true, by: more, body: b, x: b.x, z: b.z, y: isle.heightAt(b.x, b.z), r: 0.35, reach: HUNT.reach }); },
    sign(t2, S) { const n = meatOf(t2.body.kg); S.text = `Take the meat\n${n} ${n === 1 ? 'piece' : 'pieces'}`; return S; },
    use(t2) { const b = t2.body, n = meatOf(b.kg), y = isle.heightAt(b.x, b.z) + 0.25; if (!carry.fits('meat', 1)) { carry.room(); return; } const got = carry.take('meat', n, [{ x: b.x, y, z: b.z }], { spread: [0.8, 0.3, 0.8] }); if (!got.took) return; b.gone = true; isle.minds.clear?.(b.x, b.z); sounds.play('taken', { at: me.pos }); G.saved(); },
    step(dt) { t += dt; for (let i = list.length - 1; i >= 0; i--) { const b = list[i]; if (b.wait > 0) b.wait -= dt; b.left -= dt; if (b.gone || b.left <= 0) list.splice(i, 1); } },
  };
}
