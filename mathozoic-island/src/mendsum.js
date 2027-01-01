// MENDING A PIECE OF THE FENCE, its sums and its question (mend.js): what is gone of it, what one log gives back, how many it takes. The numbers are those of the very piece in front of the child. Plain, no page
// (tests/mend.test.mjs).
//   mendOf({ look, gate, left, of }) -> { id, per, n, gone }     what it is mended with ('wood' | 'rock' | 'iron'), how much one gives back, how many it takes, how much is gone
//   askMend({ id, per, n, gone, left, of, have }, { grade, rand, kind, turns }) -> Q, as labs/holo-ui/ask.js shows one
import { LOOKS } from '../../labs/dino/fence.js?v=7';
import { eachOf } from './plans.js?v=12';
import { nameOf } from './fencesum.js?v=19';
import { put, near, taken, shared, kindFor } from './stationsum.js?v=12';

// (a piece is as strong as what it was built of: a log is a third of thirty, so a whole piece is never cheaper to build again than to mend)
export function mendOf({ look, gate = false, left, of }) { const e = eachOf(gate && LOOKS[look]?.gate ? LOOKS[look].gate : look), per = Math.round(of / e.n), gone = of - left; return { id: e.id, per, n: Math.ceil(gone / per), gone }; }
const Cap = (s) => s[0].toUpperCase() + s.slice(1), some = (id, n) => `${n} ${nameOf(id, n)}`;
export function askMend({ id, per, n, gone, left, of, have = 0, gate = false }, { grade = 0, rand = Math.random, kind = null, turns = null } = {}) {
  const what = gate ? 'gate' : 'wall', K = [[0, 'count', gone <= 20], [0, 'logs', gone > 20], [10, 'after', have > n && have <= 20], [20, 'gone', true], [30, 'need', gone > per]], k = kind || kindFor(K, grade, turns, 'mend', `${gone}`), rest = gone % per;
  const Q = {
    count: () => ({ lines: [`Each block is a part of the ${what} that is gone.`, 'How many blocks are gone?'], right: gone, unit: 'blocks', pic: { type: 'blocks', n: gone }, slips: near(gone), help: [{ say: 'Touch each one as you count.', sum: '1, 2, 3 ... = ?', last: true, pic: { type: 'counters', mode: 'count', a: gone, b: 0, thing: 'block', last: true }, parts: gone }] }),
    logs: () => ({ lines: [`These are the ${nameOf(id)} you need to mend the ${what}.`, `How many ${nameOf(id)} do you need?`], right: n, unit: nameOf(id, n), pic: { type: 'blocks', n }, slips: near(n), help: [{ say: 'Touch each one as you count.', sum: '1, 2, 3 ... = ?', last: true, pic: { type: 'counters', mode: 'count', a: n, b: 0, thing: 'block', last: true }, parts: n }] }),
    after: () => ({ lines: [`You have ${some(id, have)}. Mending the ${what} takes ${n} of them.`, `How many ${nameOf(id)} do you have left?`], right: have - n, unit: 'left', pic: { type: 'counters', a: have, b: n, thing: 'block', given: true }, slips: [[have + n, `That puts them together. The ${what} takes them away.`], [n, 'Those are the ones it takes.'], ...near(have - n)], help: [taken(have, n, `Take ${n} away from ${have}.`, true)] }),
    gone: () => ({ lines: [`A new ${what} has a strength of ${of}. This one has ${left} left.`, 'How much strength has it lost?'], right: gone, unit: 'gone', pic: { type: 'whole', total: of, at: [[left, String(left), 'lit'], [gone, '?', '']] }, slips: [[left, 'That is what is left of it.'], [of + left, 'Take away what is left.'], [gone + 10, 'That is ten too many.'], [gone - 10, 'Ten were missed.'], [gone + 1, 'One too many. Count again.'], [gone - 1, 'One was missed. Count again.']], help: [taken(of, left, `Take the ${left} that are left away from ${of}.`, true)] }),
    need: () => ({ lines: [`The ${what} has lost ${gone} strength. ${Cap(some(id, 1))} gives back ${per}.`, `How many ${nameOf(id)} do you need?`], right: n, unit: nameOf(id, n), pic: { type: 'rows', rows: n, per: Math.min(per, 10), thing: 'block', find: 'rows', ...(per <= 10 ? { total: gone } : {}) }, slips: [[n - 1, `That mends only ${(n - 1) * per}. Something would still be gone.`], [n + 1, `That is one ${nameOf(id, 1)} too many.`], [gone - per, `Share it out, ${per} to a ${nameOf(id, 1)}.`], [n + 2, 'That is two too many.']],
      help: [rest ? { say: `${Cap(some(id, 1))} for every ${per}. The last ${per > 10 ? 'one' : 'row'} has only ${rest} to mend: it is needed too.`, sum: `${gone} ÷ ${per} → ?`, last: true, pic: { type: 'rows', rows: n, per: Math.min(per, 10), ...(per <= 10 ? { total: gone } : {}), thing: 'block', find: 'rows', last: true }, parts: n } : shared(gone, per, `${Cap(some(id, 1))} for every ${per}.`, true)] }),
  }; return { ...put(k, gate ? 'Mend the gate' : 'Mend the wall', Q[k](), rand), of: k };
}
