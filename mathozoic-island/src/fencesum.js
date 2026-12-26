// THE FENCE'S OWN QUESTION: one small ladder of sums, each about the very fence in front of the child, with that fence's own numbers. A stand-in, kept in this one file (and its
// row in rules.js, plan.ladder) so that a full ladder in the shared math can take its place. Plain arithmetic, no page (tests/fencesum.test.mjs); the pictures are fencepics.js's.
//   kindOf(R, grade)              which kind of sum: the hardest that is no harder than `grade` (the school guide's scale of mathwood-valley's levels: 0 kindergarten, 10 first grade ...)
//                                 and that this fence has numbers for: 'posts' | 'two' | 'all' | 'length' | 'logs'
//   ask(R, { grade, n, rand })    -> Q, as labs/holo-ui/ask.js shows one (mathwood-valley/src/math/gathering.js has the same shape); n: the piece you stand at
//   hides(runs, grade)            what the panel must not show till it is answered: Set of 'length' | 'posts' | 'logs'
// R: a run of plans.js. Lengths are asked only where they are whole metres (as the blue grid makes them); a fence drawn by hand is counted in its pieces, from post to post.
import { sides, long, postsAlong } from '../../labs/holo-ui/logic.js?v=7';
import { workOf } from '../../mathwood-valley/src/math/longwork.js';
import { used, MAKES } from './plans.js?v=1';
import { RULES } from './rules.js?v=7';

const range = (n) => Array.from({ length: n }, (_, i) => i), whole = (v) => Math.abs(v - Math.round(v)) < 0.011, add = (L) => L.reduce((a, b) => a + b, 0), COUNT = 'Count them again.';
// its sides, each with its length, its posts, and which pieces it has
export function sidesOf(R) { let k = 0; return sides(R.points, R.closed).filter((s) => long(s) >= 0.05).map((s) => { const m = postsAlong(s).length - 1, q = { long: long(s), pieces: m, posts: m + 1, from: k }; k += m; return q; }); }
const FITS = {
  posts: (S) => S.some((s) => s.posts >= 3 && s.posts <= 20), two: (S) => S.length > 1, all: (S) => S.length > 2 && S.length < 7,
  length: (S) => S.some((s) => whole(s.long) && Math.round(s.long) % 2 === 0 && s.long > 3), logs: (S) => add(S.map((s) => s.pieces)) > 1,
};
export function kindOf(R, grade, ladder = RULES.plan.ladder) { const S = sidesOf(R); let kind = null; for (const [at, k] of ladder) if (at <= grade && FITS[k](S)) kind = k; return kind || (S.length > 1 ? 'two' : 'posts'); }
export function hides(runs, grade) {
  const out = new Set(); for (const R of runs) { if (R.paid || R.points.length < 2 || !R.pieces.some((p) => !p.built && !p.off)) continue; const k = kindOf(R, grade), S = sidesOf(R); if (k === 'all' || (k === 'two' && S.length === 2)) out.add('length'); if (k === 'logs') out.add('logs'); if ((k === 'posts' || k === 'length') && S.length === 1) out.add('posts'); } return out;
}
// a sum to count when it is small, else on Mathwood's worked board (as gathering.js does it)
function added(a, b, say, last, unit = '') {
  const sum = `${a} + ${b} = ${last ? '?' : a + b + unit}`; if (a + b <= 20) return { say, sum, last, pic: { type: 'counters', mode: 'add', a, b, thing: 'block', last }, parts: 2 };
  const W = workOf({ op: 'add', a, b }); return { say, sum, last, pic: { type: 'board', sum: { op: 'add', a, b }, last }, parts: W.steps.length, says: W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : `${s.ask} ${s.answer}`)) };
}
function shared(n, by, say, unit) { const got = n / by; if (got <= 12) return { say, sum: `${n} ÷ ${by} = ${got}${unit}`, last: false, pic: { type: 'rows', rows: got, per: by, thing: 'block', find: 'rows' }, parts: got }; const W = workOf({ op: 'div', a: n, b: by }); return { say, sum: `${n} ÷ ${by} = ${got}${unit}`, last: false, pic: { type: 'board', sum: { op: 'div', a: n, b: by } }, parts: W.steps.length, says: W.steps.map((s) => `${s.ask} ${s.answer}`) }; }

const MAKE = {
  posts(S, at) {
    const s = S[at] && FITS.posts([S[at]]) ? S[at] : S.find((q) => FITS.posts([q])) || S[0], n = s.posts, pic = { type: 'fence', posts: n }; return { lines: ['This is one side of your fence:', 'how many posts?'], right: n, unit: 'posts', pic,
      slips: [[n - 1, 'Those are the gaps. There is a post at both ends.'], [n + 1, `One too many. ${COUNT}`], [n - 2, `Two were missed. ${COUNT}`], [n + 2, `Two too many. ${COUNT}`], [n * 3, 'Those are the rails and more. Count the posts.']], help: [{ say: 'Count every post, end to end.', sum: `1, 2, 3 ... = ?`, last: true, pic: { ...pic, last: true, high: 84 }, parts: n }] };
  },
  // (two sides that meet, the one you stand at one of them)
  two(S, at, R) {
    const j = at + 1 < S.length ? at + 1 : at - 1, m = S.every((s) => whole(s.long)), of = (s) => (m ? Math.round(s.long) : s.pieces), a = of(S[Math.min(at, j)]), b = of(S[Math.max(at, j)]), [hi, lo] = a >= b ? [a, b] : [b, a], u = m ? ' m' : '', pic = plan(S, R, [Math.min(at, j), Math.max(at, j)], of, u);
    return { lines: m ? [`One side is ${a} m long, the next is ${b} m:`, 'how long are the two together?'] : [`One side takes ${a} pieces, the next takes ${b}:`, 'how many pieces for the two?'], right: a + b, unit: m ? 'm' : 'pieces', pic,
      slips: [[a + b + 1, `One too many. ${COUNT}`], [a + b - 1, `One was missed. ${COUNT}`], [hi - lo, 'That takes them away. Put them together.'], [hi, 'That is only one side.'], [a + b + 2, `Two too many. ${COUNT}`], [a + b + 10, 'That is ten too many.']], help: [added(hi, lo, `Start at ${hi}. Go on ${lo} more.`, true)] };
  },
  all(S, at, R) {
    const m = S.every((s) => whole(s.long)), L = S.map((s) => (m ? Math.round(s.long) : s.pieces)), u = m ? ' m' : '', sum = add(L), n = L.length, list = L.slice(0, -1).map((v) => v + u).join(', ') + ' and ' + L[n - 1] + u, help = []; let so = L[0];
    for (let i = 1; i < n; i++) { const last = i === n - 1, pic = { ...plan(S, R, range(i + 1), (s) => (m ? Math.round(s.long) : s.pieces), u), last, high: 118 }; help.push({ say: i === 1 ? 'Go round it, a side at a time.' : last ? 'And the last side.' : 'Add the next side.', sum: `${so} + ${L[i]} = ${last ? '?' : so + L[i] + u}`, last, pic, parts: 1 }); so += L[i]; }
    return { lines: m ? [`The sides are ${list}:`, 'how long is the whole fence?'] : [`The sides take ${list} pieces:`, 'how many pieces in the whole fence?'], right: sum, unit: m ? 'm' : 'pieces', pic: plan(S, R, range(n), (s) => (m ? Math.round(s.long) : s.pieces), u),
      slips: [[sum - L[n - 1], 'The last side was left out.'], [sum - L[0], 'The first side was left out.'], [sum + 1, 'That is one too many. Add them again.'], [sum - 1, 'One was missed. Add them again.'], [sum + 10, 'That is ten too many.'], [L[0] + L[1], 'That is only two of the sides.']], help };
  },
  length(S, at) {
    const ok = (q) => q && FITS.length([q]), s = ok(S[at]) ? S[at] : S.find(ok), L = Math.round(s.long), n = L / 2 + 1, pic = { type: 'fence', posts: n, long: L }; return { lines: [`This side is ${L} m long, with a post every 2 m:`, 'how many posts?'], right: n, unit: 'posts', pic,
      slips: [[n - 1, 'Those are the gaps. There is a post at both ends.'], [L, 'Those are the metres. A post comes every 2 m.'], [n + 1, 'That is one too many.'], [L + 1, 'That is a post every metre.'], [n - 2, 'Two were missed.'], [2 * L, 'Share the length out, 2 m to a gap.']],
      help: [{ say: 'A gap every 2 m. How many gaps?', sum: `${L} ÷ 2 = ${n - 1} gaps`, last: false, pic: { type: 'fence', posts: n, long: L, gaps: true, high: 84 }, parts: n - 1 }, { say: 'A post at the start, and one after every gap.', sum: `${n - 1} + 1 = ?`, last: true, pic: { type: 'fence', posts: n, last: true, high: 84 }, parts: n }] };
  },
  logs(S, at, R) {
    const U = used(R.pieces, (p) => !p.off), P = U.posts, A = U.rails, a = Math.ceil(P / MAKES.posts), b = A / MAKES.rails, n = U.logs, odd = P % 2, help = [];
    help.push(odd ? { ...shared(P + 1, 2, `${P} posts, 2 from a log. The last log gives one to spare.`, ' logs'), sum: `${P + 1} ÷ 2 = ${a} logs` } : shared(P, 2, `${P} posts, 2 from a log.`, ' logs'), shared(A, 3, `${A} rails, 3 from a log.`, ' logs'), added(Math.max(a, b), Math.min(a, b), 'Put the logs for the posts and the rails together.', true));
    return { lines: [`Your fence takes ${P} posts and ${A} rails. A log makes 2 posts or 3 rails:`, 'how many logs?'], right: n, unit: 'logs', pic: { type: 'fence', posts: Math.min(P, 7), makes: true },
      slips: [[b, 'Those are the logs for the rails. The posts need some too.'], [a, 'Those are the logs for the posts. The rails need some too.'], [n + 1, 'That is one log too many.'], [n - 1, odd ? 'The odd post needs a log too.' : 'That is one log short.'], [P + A, 'One log makes more than one of them.'], [P + b, 'A log makes 2 posts, not 1.']], help };
  },
};
// the fence from above: its corners, each side's number, and which sides are spoken of
const plan = (S, R, lit, of, unit) => ({ type: 'plan', points: R.points.map((p) => [...p]), closed: R.closed, lit, says: S.map((s) => of(s) + unit) });

export function ask(R, { grade = 0, n = 0, rand = Math.random, kind = null } = {}) {
  const S = sidesOf(R), id = kind || kindOf(R, grade), at = Math.max(0, S.findIndex((s) => n >= s.from && n < s.from + s.pieces)), q = MAKE[id](S, at, R), seen = new Set([q.right]), four = [[q.right, null]];
  for (const [v, why] of [...q.slips, ...range(8).map((i) => [q.right + 3 + i, 'That is too many.'])]) { if (four.length > 3) break; if (!Number.isInteger(v) || v <= 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  return { kind: 'fence', id, title: 'Build the fence', lines: q.lines, text: q.lines.join(' '), unit: q.unit, right: q.right, answers: four.map((a) => a[0]), whys: four.map((a) => a[1]), chops: null, pic: q.pic, help: q.help };
}
