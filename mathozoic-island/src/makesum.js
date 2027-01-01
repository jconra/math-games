// WHAT IS ASKED WHEN YOU MAKE SOMETHING: the Hologram UI Lab's draft ladder (labs/holo-ui/making.js, each step about the very thing being made), at the step the child is on, taking turns with the two below it (turns.js).
// This is the one place that asks, so that another ladder, or none, can take its place (rules.js make.asks). Plain, no page (tests/making.test.mjs); the pictures are makepics.js's.
//   stepFor(grade)          which step: the hardest that is no harder than `grade` (the school guide's scale of the step they are on, step.js: 0 kindergarten, 10 first grade ...)
//   const S = makeSum({ grade: () => number })
//   S.q(set, id)            the question for making that thing. One put away unanswered is the same when you come back
//   S.done(id), S.paid(id)  answered: it stays answered until the thing is made, whatever comes between (an animal, a walk)        S.made(id)  made: the next one is asked afresh
import { build, all, fits, recipe, LADDER } from '../../labs/holo-ui/making.js?v=10';
import { makeTurns } from './turns.js?v=1';

export const stepFor = (grade) => { let k = 1; LADDER.forEach((s, i) => { if (s.grade <= grade) k = i + 1; }); return k; };
export function makeSum({ grade = () => 0, rand = Math.random } = {}) {
  const dealt = new Map(), paid = new Set(), T = makeTurns(); let first = true;
  return {
    q(set, id) { let q = dealt.get(set + id); if (!q) { const [R, P] = recipe(set, id); const k = T.kind(id, LADDER.map((l, i) => [l.grade, i + 1, fits(i + 1, R, P)]), grade()), N = all(k, R, P), key = (v) => `${k}:${Object.values(v).join('.')}`; q = build(k, T.one(id, first ? N.slice(0, 1) : N, key, rand), R, P, rand); { const L = LADDER.find((l) => l.id === q.id); if (L) q.math = [L.strand, L.grade, L.also]; /* (what it counts as: counted.js) */ } dealt.set(set + id, q); first = false; } return q; },
    paid: (id) => paid.has(id), done(id) { paid.add(id); for (const k of [...dealt.keys()]) if (k.slice(1) === id) dealt.delete(k); }, made(id) { paid.delete(id); },
  };
}
