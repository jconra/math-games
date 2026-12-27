// A HUNTER THAT IS FREE: one that could come to you. Not one the wall has shut in (it wants out, and is on the map: shutin.js), not one asleep of a dart, not one that is yours. Whoever asks "is there a hunter about?" asks here:
// the cot, the lookout, the campfire, the sensor tower, the sonic turret. Plain, no page (tests/shutin.test.mjs).
//   free(isle, isle.hunters(x, z, r)) -> those of them that are free          about(...) -> and not already on their way off
export const free = (isle, L) => (L || []).filter((m) => { if (m.mind === 'shut in') return false; const t = isle.tame?.of?.(m.id); return !(t && (t.tame || t.asleep)); });
export const about = (isle, L) => free(isle, L).filter((m) => m.mind !== 'leaving');
