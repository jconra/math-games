// FOOD AND WATER, by the island's own clock: they run down only as its hours pass, so not in the opening, not while the page is hidden, and not
// while the island waits. Plain arithmetic, no page (tests/carry.test.mjs).
//   const N = makeNeeds({ vital, aDay, day, on })   vital { health, drink, food }: changed in place; on(): told when a number to be read has changed
//   N.at(hour)          each frame the island's hour (0 to 24); gives how many hours have gone by since the last time
//   N.day               which day of yours it is, counted from 1; N.from(hour): begin counting here
//   N.drink(much)       as much as fits; gives how much that was
// (hours gone by between two readings of a clock that goes round: up to half a day on. A reading a little behind is the clock put right, not time)
export const gone = (a, b) => { const d = ((b - a + 36) % 24) - 12; return d > 0 ? d : 0; };
const whole = (v) => [v.health, v.drink, v.food].map(Math.round).join();
export function makeNeeds({ vital, aDay, day = 1, on = () => {} }) {
  let last = null, was = whole(vital); const said = () => { const w = whole(vital); if (w !== was) { was = w; on(); } };
  const N = {
    day, get hour() { return last; }, from(hour) { last = hour; },
    at(hour) { if (last == null) { last = hour; return 0; } const d = gone(last, hour); if (d && hour < last) N.day++; if (!d && gone(hour, last) < 0.5) return 0; last = hour; for (const k of ['food', 'drink']) vital[k] = Math.max(0, vital[k] - aDay[k] * d / 24); said(); return d; },
    drink(much) { const a = vital.drink; vital.drink = Math.min(100, a + much); said(); return vital.drink - a; },
  };
  return N;
}
// a push on the keys or the stick, made weaker by how hungry you are: slow is the lab's pace(food), 1 to 0.5. (player.js reads a push as
// min(1, 1.25 of it), so that is what is slowed; a push too small to move anyone stays one, and one that moved you still does)
export const slowed = (move, slow) => (slow >= 1 || move.mag < 0.08 ? move : { x: move.x, y: move.y, mag: Math.max(0.08, slow * Math.min(1, move.mag * 1.25) / 1.25) });
// a hungry run at its slowest is slower than the walking clip is made for, so its feet would slide: the running clip is kept, at the pace of the
// ground. Gives what player.js update takes besides, or nothing. stride: metres a second of the running clip as it was made
export const gait = (run, slow, speed, stride) => (run && slow < 1 && speed > 1.75 ? { clip: 'Run', clipSpeed: speed / stride } : null);
