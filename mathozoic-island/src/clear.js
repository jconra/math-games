// CLEARING THE GROUND FOR THE CAMP. The game's maker (2027-01-01): "a way to clear out stumps and bushes in the area you are developing for the camp. If you walk up to a stump I think it should give you an option to clear it out.
// For the bushes. I feel like we need something like a machete, that could also be used for fighting a dinosaur." What is cleared stays clear (isle.clear: labs/dino/island.js), and no question is asked for any of it.
//   a stump     the sign says "Clear the stump": any axe, a few blows low in its side (gather.js does the walk and the swings, as at a seam of ore), and it goes down into the ground
//   the rest    with the machete in hand the left button, or a tap on the round mark, swings it (weapons.js `slash`, wield.js): C.cut() is told on the frame the blade is there. Bushes, ferns and grass before you go down;
//               a clump of stems (bamboo, a banana, a tree fern) takes two blows
// Numbers: rules_weapons.js MACHETE and STUMP. systems.js has it as `clear`.
import { MACHETE, STUMP } from './rules_weapons.js?v=5';

const LEAF = [0.2, 0.34, 0.1], SOIL = [0.24, 0.17, 0.11], BARK = [0.36, 0.26, 0.17];
// how many swings of a stone axe a stump of this half width takes
export const blowsFor = (r, S = STUMP) => Math.round(S.small[1] + (S.big[1] - S.small[1]) * Math.max(0, Math.min(1, (r - S.small[0]) / (S.big[0] - S.small[0]))));
// of the clumps of stems near by, those a blow at (x, z) meets: none that gives wood, and no young tree out of a stump (that one goes with its stump)
export const stemsAt = (trunks, x, z, ring = MACHETE.ring) => trunks.filter((t) => !t.wood && !t.young && t.id && t.id[0] === 't' && Math.hypot(t.x - x, t.z - z) < ring + t.r);

export async function make(G) {
  const { isle, gather, sounds, me, floor } = G, bits = () => isle.felled?.bits, hits = new Map(), v3 = (x, y, z) => me.pos.clone().set(x, y, z);
  const thing = (s) => ({ kind: 'site', tool: 'axe', free: true, id: 'q' + s.id, x: s.x, z: s.z, r: s.r, high: s.height, height: s.height, seam: floor(s.x, s.z) + Math.min(0.42, s.height * 0.7), face: () => s.r, hold: true, last: 0.6, word: 'Clear the stump', swings: blowsFor(s.r), blow: (e) => blow(s, e), dug: () => out(s) });
  function blow(s, e) { sounds.play('chop', { at: e }); bits()?.puff({ at: [e.x, e.y, e.z], r: 0.07, n: 0, chips: 11, chip: BARK, ground: floor(e.x, e.z), push: 0.45 }); }
  function out(s) { const q = isle.clear.stump(s.id); if (!q) return; const at = [q.x, floor(q.x, q.z) + 0.1, q.z]; sounds.play('ore loose', { at: v3(...at) }); bits()?.puff({ at, r: q.r + 0.15, n: 12, colour: SOIL, chips: 18, chip: SOIL, ground: at[1] - 0.1, push: 0.7 }); G.saved(); }
  // the blade is there: what stands before you goes down -> was there anything
  function cut(yaw) {
    const x = me.pos.x + Math.sin(yaw) * MACHETE.ahead, z = me.pos.z + Math.cos(yaw) * MACHETE.ahead, y = floor(x, z), q = isle.clear.cut(x, z, MACHETE.ring); let did = q.n + q.tufts > 0;
    for (const t of stemsAt(isle.near(x, z, MACHETE.ring).trunks, x, z)) { did = true; const n = (hits.get(t.id) || 0) + 1; bits()?.puff({ at: [t.x, y + 0.8, t.z], r: t.r + 0.1, n: 0, chips: 14, chip: LEAF, ground: y, push: 0.5 }); if (n < MACHETE.stems) { hits.set(t.id, n); continue; } hits.delete(t.id); isle.clear.stems(t.id); bits()?.puff({ at: [t.x, y + t.height * 0.5, t.z], r: Math.max(0.5, t.height * 0.25), n: 4, colour: LEAF, chips: 40, chip: LEAF, ground: y, push: 0.5 }); }
    if (!did) return false; sounds.play('picked', { at: v3(x, y + 0.5, z) }); if (q.n || q.tufts) bits()?.puff({ at: [x, y + Math.max(0.25, Math.min(1, q.high * 0.5)), z], r: 0.6, n: 0, chips: Math.min(44, 8 + q.n * 7 + q.tufts), chip: LEAF, ground: y, push: 0.6 }); G.saved(); return true;
  }
  gather.more.push({ here(p, L) { for (const s of isle.near(p.x, p.z, 3).stumps || []) L.push(thing(s)); }, before: () => null, mate: () => null, update() {}, busy: false });
  return { cut };
}
