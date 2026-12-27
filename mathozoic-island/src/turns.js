// TAKING TURNS: a whole game played through (2026-12-27) asked the very same question eight times in twenty ropes, for each step of the child had one kind for a rope and a few sets of numbers. So what is
// asked is the hardest the child is ready for, but not always that one: it has every other turn, and the two kinds next below it share the rest; and of a kind's numbers those come that were asked least.
//   const T = makeTurns()                          kept by whoever asks, as long as the page is open
//   T.kind(who, kinds, grade, same) -> id          who: what it is about ('rope'); kinds: [[at, id, fits], ...], the easiest first (stationsum.js kindFor has the same); same: the very thing, if it has only
//                                                  one set of numbers (a fifth water wheel: ten logs again): about that one the kinds go round evenly. Counted as asked
//   T.one(who, list, key, rand) -> one of list     key(v): its name; by chance among those asked least. Counted as asked
// Plain, no page (tests/turns.test.mjs).

// under: how much easier than the hardest a kind may be to have a turn (the school guide's scale: ten to a year; when none is so near, the next below it has one); most: how many kinds take turns
export const TURNS = { under: 26, most: 3 };
export function makeTurns(R = TURNS) {
  const n = new Map(), was = new Map(), of = (k) => n.get(k) || 0, hit = (k) => n.set(k, of(k) + 1);
  return {
    kind(who, kinds, grade, same = '') {
      const L = kinds.filter(([at, , fits]) => at <= grade && fits); if (!L.length) return (kinds.find((k) => k[2]) || kinds[0])[1];
      const top = L[L.length - 1], near = L.filter((k) => k[0] >= top[0] - R.under).length, C = L.slice(-Math.min(R.most, Math.max(2, near))).reverse(); let best = null, least = Infinity;
      // (the hardest counts half, and none comes twice running: 1, 2, 1, 3, 1, 2 ...)
      C.forEach((k, i) => { const v = (of(`${who}:${k[1]}`) + (i ? 0.5 : 0)) / (i ? 1 : 2) + (same ? of(`${who}:${k[1]}:${same}`) : 0); if ((C.length < 2 || was.get(who) !== k[1]) && v < least - 1e-9) { least = v; best = k; } }); was.set(who, best[1]); hit(`${who}:${best[1]}`); if (same) hit(`${who}:${best[1]}:${same}`); return best[1];
    },
    one(who, list, key, rand = Math.random) { const k = (v) => `${who}=${key(v)}`, least = Math.min(...list.map((v) => of(k(v)))), L = list.filter((v) => of(k(v)) === least), v = L[Math.floor(rand() * L.length)]; hit(k(v)); return v; },
  };
}
