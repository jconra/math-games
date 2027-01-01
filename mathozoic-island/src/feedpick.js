// WHICH QUESTION for a handful or a meal: of those the animal has numbers for, the ones about as hard as each other. How hard one is comes from its own sum (counted.js mathOf), not from its kind: "316 − 6" and
// "66 × 7" were asked one after the other (the game's maker, 2027-01-01: "pretty inconsistent on difficulty"). Plain arithmetic, no page (tests/feedpick.test.mjs).
//   pickFeed(make, kinds, { grade, last, rand }) -> Q or null      make(kind) -> a question, or null where it has no numbers; kinds: all there are; last: the kind asked last
//   FEED   most: never harder than this on the school guide (it is done in the head); band: no easier than so much under the hardest that may be asked; small: one figure taken off, without and with a ten to break
import { mathOf } from './counted.js?v=4';
export const FEED = { most: 38, band: 7, small: [12, 20] };
// (one figure taken off a longer number, 316 − 6 or 292 − 6: little to work out, however long the number is)
const small = (q) => { const m = /^([\d,]+) − (\d) =/.exec(q.help.at(-1)?.sum || ''); return m && m[1].length > 1 ? FEED.small[+m[2] <= +m[1].at(-1) ? 0 : 1] : null; };
export function pickFeed(make, kinds, { grade = 0, last = null, rand = Math.random } = {}) {
  const all = kinds.map(make).filter(Boolean).map((q) => ({ q, at: small(q) ?? mathOf(q)[0]?.at ?? 0 })); if (!all.length) return null;
  const top = Math.min(FEED.most, grade), may = all.filter((a) => a.at <= top), L = may.length ? may : [all.reduce((a, b) => (b.at < a.at ? b : a))], hard = Math.max(...L.map((a) => a.at));
  let near = L.filter((a) => a.at >= hard - FEED.band); if (near.length > 1) near = near.filter((a) => a.q.id !== last); return near[Math.floor(rand() * near.length)].q;
}
