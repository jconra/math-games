// THE FENCE'S OWN QUESTION: one small ladder of sums, each about the very fence in front of the child, with that fence's own numbers. A stand-in, kept in this one file (and its
// row in rules.js, plan.ladder) so that a full ladder in the shared math can take its place. Plain arithmetic, no page (tests/fencesum.test.mjs); the pictures are fencepics.js's.
// DECIDED 2026-12-26 ("A: all five, in this order"): count the posts, put two sides together, the whole length, the posts of a length, the logs of a length.
// EACH LOAD IS ASKED ABOUT WHAT IS STILL TO BE BUILT, so its numbers are new each time, and nothing is asked of a fence twice: every question has a key ('all:14,16,14'), which the run keeps (plans.js
// R.asked). When the kind a child is at has nothing new to ask of this fence an easier kind is asked, and when there is none the next piece just goes up.
//   ask(R, { grade, n, rand, wood })   -> Q, as labs/holo-ui/ask.js shows one (mathwood-valley/src/math/gathering.js has the same shape), or null: nothing new to ask. n: the piece you stand at; wood: what you have brought
//   kindOf(R, grade)                   which kind that is        hides(runs, grade)   what the panel must not show till it is answered: Set of 'length' | 'logs'
//   leftOf(R)                          what is still to build, stretch by stretch: [{ side, long, bays, pieces: [1, 1, 2] (how many bays each is), posts, ns }]
// R: a run of plans.js. Lengths are asked only where they are whole metres (as the blue grid makes them); a fence drawn by hand is counted in its pieces, from post to post.
import { sides, long, postsAlong } from '../../labs/holo-ui/logic.js?v=9';
import { workOf } from '../../mathwood-valley/src/math/longwork.js';
import { eachOf } from './plans.js?v=9';
import { RULES } from './rules.js?v=13';

const range = (n) => Array.from({ length: n }, (_, i) => i), whole = (v) => Math.abs(v - Math.round(v)) < 0.011, even = (v) => whole(v) && Math.round(v) % 2 === 0, add = (L) => L.reduce((a, b) => a + b, 0), AGAIN = 'Add them again.';
const NAME = { wood: ['log', 'logs'], rock: ['big stone', 'big stones'], iron: ['iron bar', 'iron bars'] }, plural = (n, [one, many]) => `${n} ${n === 1 ? one : many}`;
// (what is counted where two pieces meet)
const POST = { palisade: 'tall posts', stone: 'tall stones', iron: 'tall posts', rails: 'posts' }, postOf = (q) => POST[q.of] || 'posts', oneOf = (q) => postOf(q).replace(/s$/, '');
export const nameOf = (id, n = 2) => (NAME[id] || [id, id])[n === 1 ? 0 : 1];
// its sides, each with its length, its posts, and which bays it has
export function sidesOf(R) { let k = 0; return sides(R.points, R.closed).filter((s) => long(s) >= 0.05).map((s) => { const m = postsAlong(s).length - 1, q = { long: long(s), pieces: m, posts: m + 1, from: k }; k += m; return q; }); }
const toDo = (p) => (!p.built && !p.off) || !!p.to;
export function leftOf(R) {
  const S = sidesOf(R), out = []; S.forEach((s, side) => { let q = null; for (const p of R.pieces) { if (p.bay < s.from || p.bay >= s.from + s.pieces) continue; if (!toDo(p)) { q = null; continue; } if (!q) out.push(q = { side, long: 0, bays: 0, pieces: [], posts: 1, ns: [], of: p.to || p.look }); q.long += s.long * p.bays / s.pieces; q.bays += p.bays; q.pieces.push(p.bays); q.posts++; q.ns.push(p.n); } }); return out;
}
// a sum to count when it is small, else on Mathwood's worked board (as gathering.js does it)
function added(a, b, say, last, unit = '') {
  const sum = `${a} + ${b} = ${last ? '?' : a + b + unit}`; if (a + b <= 20) return { say, sum, last, pic: { type: 'counters', mode: 'add', a, b, thing: 'block', last }, parts: 2 };
  const W = workOf({ op: 'add', a, b }); return { say, sum, last, pic: { type: 'board', sum: { op: 'add', a, b }, last }, parts: W.steps.length, says: W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : `${s.ask} ${s.answer}`)) };
}
function board(op, a, b, say, sign, unit, last) { const W = workOf({ op, a, b }), got = op === 'mul' ? a * b : a / b; return { say, sum: `${a} ${sign} ${b} = ${last ? '?' : got + unit}`, last, pic: { type: 'board', sum: { op, a, b }, last }, parts: W.steps.length, says: W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : `${s.ask} ${s.answer}`)) }; }
function shared(n, by, say, unit, last = false) { const got = n / by; if (got <= 12) return { say, sum: `${n} ÷ ${by} = ${last ? '?' : got + unit}`, last, pic: { type: 'rows', rows: got, per: by, thing: 'block', find: 'rows', last }, parts: got }; return board('div', n, by, say, '÷', unit, last); }
function times(n, by, say, unit, last = true) { return n <= 12 ? { say, sum: `${n} × ${by} = ${last ? '?' : n * by + unit}`, last, pic: { type: 'rows', rows: n, per: by, thing: 'block', last }, parts: n } : board('mul', n, by, say, '×', unit, last); }

// ── the five kinds ── each gives what it can ask of this fence now, the likeliest first: [{ key, lines, right, unit, pic, slips, help }]. L: the stretches still to build, the one you stand at first
const pic = (q, more = {}) => ({ type: 'fence', posts: q.posts, pieces: q.pieces, look: q.of, ...more });
// the fence from above: its corners, each side's number, and which sides are spoken of
const above = (R, says) => { const S = sidesOf(R); return { type: 'plan', points: R.points.map((p) => [...p]), closed: R.closed, lit: range(S.length).filter((i) => says.has(i)), says: S.map((_, i) => says.get(i) || '') }; };
const COUNT = {
  posts(R, L, C) {
    return L.filter((q) => q.posts >= 3 && q.posts <= 20).map((q) => { const n = q.posts; return { key: `posts:${q.side}:${n}`, lines: [q.pieces.length === C.sides[q.side].pieces ? 'This is one side of your fence:' : 'This much of one side is still to build:', `how many ${postOf(q)}?`], right: n, unit: postOf(q).split(' ').pop(), pic: pic(q),
      slips: [[n - 1, 'Those are the gaps. Count both ends.'], [n + 1, 'One too many. Count again.'], [n - 2, 'Two were missed. Count again.'], [n + 2, 'Two too many. Count again.'], [n + 3, 'Count the tall ones only.']], help: [{ say: `Count every ${oneOf(q)}, end to end.`, sum: '1, 2, 3 ... = ?', last: true, pic: pic(q, { last: true, high: 84 }), parts: n }] }; });
  },
  // (two sides that are still to build; or, when only one is, what stands of the fence and what is to come)
  two(R, L, C) {
    const out = [], one = (key, lines, a, b, P, less) => { const [hi, lo] = a >= b ? [a, b] : [b, a]; out.push({ key, lines, right: a + b, unit: C.m ? 'm' : 'pieces', pic: P, slips: [[a + b + 1, `One too many. ${AGAIN}`], [a + b - 1, `One too few. ${AGAIN}`], [hi - lo, 'That takes them away. Put them together.'], [hi, less], [a + b + 2, `Two too many. ${AGAIN}`], [a + b + 10, 'That is ten too many.']], help: [added(hi, lo, `Start at ${hi}. Go on ${lo} more.`, true)] }); };
    const T = [...C.bySide]; for (let i = 0; i < T.length; i++) for (const j of [i + 1, i - 1, i + 2]) { if (!T[i] || !T[j] || out.length > 6) continue; const [x, y] = i < j ? [T[i], T[j]] : [T[j], T[i]], a = C.of(x[1]), b = C.of(y[1]), P = above(R, new Map([[x[0], a + C.u], [y[0], b + C.u]])); one(`two:${Math.min(a, b)}+${Math.max(a, b)}`, C.m ? [`One side is ${a} m long, another is ${b} m:`, 'how long are the two together?'] : [`One side takes ${a} pieces, post to post. Another takes ${b}:`, 'how many pieces for the two?'], a, b, P, 'That is only one side.'); }
    if (C.stands > 0 && C.left > 0) one(`grown:${C.stands}+${C.left}`, C.m ? [`${C.stands} m of your fence stands. ${C.left} m is still to build:`, 'how long will it be?'] : [`${C.stands} pieces of your fence stand. ${C.left} are still to build:`, 'how many pieces will it have?'], C.stands, C.left, { type: 'fence', part: [C.stands, C.left], u: C.u, look: L[0].of }, 'That is only one part of it.'); return out;
  },
  all(R, L, C) {
    const T = [...C.bySide]; if (T.length < 3 || T.length > 6) return []; const N = T.map(([, q]) => C.of(q)), sum = add(N), n = N.length, u = C.u, list = N.slice(0, -1).map((v) => v + u).join(', ') + ' and ' + N[n - 1] + u, upTo = (k) => above(R, new Map(T.slice(0, k).map(([i], j) => [i, N[j] + u]))), help = [], part = C.stands > 0; let so = N[0];
    for (let i = 1; i < n; i++) { const last = i === n - 1; help.push({ say: i === 1 ? 'Go round it, a side at a time.' : last ? 'And the last side.' : 'Add the next side.', sum: `${so} + ${N[i]} = ${last ? '?' : so + N[i] + u}`, last, pic: { ...upTo(i + 1), last, high: 118 }, parts: 1 }); so += N[i]; }
    return [{ key: `all:${N.join('+')}`, lines: C.m ? [part ? `Still to build: ${list}.` : `The sides are ${list}:`, part ? 'How long is that together?' : 'how long is the whole fence?'] : [part ? `Still to build: ${list} pieces, post to post.` : `The sides take ${list} pieces, post to post:`, part ? 'How many pieces together?' : 'how many pieces in the whole fence?'], right: sum, unit: C.m ? 'm' : 'pieces', pic: upTo(n),
      slips: [[sum - N[n - 1], 'The last side was left out.'], [sum - N[0], 'The first side was left out.'], [sum + 1, `One too many. ${AGAIN}`], [sum - 1, `One too few. ${AGAIN}`], [sum + 10, 'That is ten too many.'], [N[0] + N[1], 'That is only two of the sides.']], help }];
  },
  // (a side with a wide gate in it has no post in the gate's middle: not one to be reckoned so)
  length(R, L) {
    const out = [], plain = L.filter((q) => q.bays < 21 && even(q.long) && Math.round(q.long) === 2 * q.bays && q.pieces.every((b) => b === 1));
    for (const q of plain) if (q.bays > 1) { const M = Math.round(q.long), n = q.posts, P = (o) => pic(q, o); out.push({ key: `length:${M}`, lines: [`${M} m of one side is still to build, with a ${oneOf(q)} every 2 m:`, `how many ${postOf(q)}?`], right: n, unit: postOf(q).split(' ').pop(), pic: P({ long: M }),
      slips: [[n - 1, 'Those are the gaps. Count both ends.'], [M, 'Those are the meters. One is every 2 m.'], [n + 1, 'That is one too many.'], [M + 1, 'That is one every meter.'], [n - 2, 'Two were missed.'], [2 * M, 'Share the length out, 2 m to a gap.']],
      help: [{ say: 'A gap every 2 m. How many gaps?', sum: `${M} ÷ 2 = ${n - 1} gaps`, last: false, pic: P({ long: M, gaps: true, high: 84 }), parts: n - 1 }, { say: 'One at the start, and one after every gap.', sum: `${n - 1} + 1 = ?`, last: true, pic: P({ last: true, high: 84 }), parts: n }] }); }
    // (and the other way about)
    for (const q of plain) if (q.bays > 1) { const M = Math.round(q.long), n = q.bays; out.push({ key: `metres:${n}`, lines: [`${n} gaps of one side are still to build, 2 m each:`, 'how long is that?'], right: M, unit: 'm', pic: pic(q, { gaps: true }), slips: [[n, 'Those are the gaps. Each is 2 m long.'], [n + 2, 'That adds the 2. Each gap is 2 m.'], [M + 2, 'That is one gap too many.'], [M - 2, 'That is one gap too few.'], [2 * q.posts, 'Those are the posts. Count the gaps between them.']], help: [times(n, 2, `${n} gaps, 2 m each.`, ' m')] }); }
    return out;
  },
  logs(R, L, C) {
    const out = [], of = L[0].of; if (of === 'rails' || L.some((q) => q.of !== of)) return out; const { id, n: k } = eachOf(of), many = nameOf(id), takes = `Each 2 meters takes ${k} ${many}.`, P = { type: 'fence', posts: 2, pieces: [1], look: of, takes: k, id };
    const slips = (n, b) => [[b, `Those are the pieces. Each takes ${k} ${many}.`], [2 * b, 'Those are the meters.'], [n + k, 'That is for 2 meters too many.'], [n - k, 'That is for 2 meters too few.'], [2 * b * k, `That is ${k} for every meter. It is ${k} for 2.`], [b + k, `That adds them. It is ${k} for each piece.`]];
    if (C.m && even(C.left) && C.left > 2 && C.left === 2 * C.bays) { const M = C.left, b = M / 2, n = b * k; out.push({ key: `${id}:${M}`, all: true, lines: [`${M} meters are still to build. ${takes}`, `How many ${many} is that?`], right: n, unit: many, pic: P, slips: slips(n, b), help: [shared(M, 2, `${M} meters, 2 to a piece.`, ' pieces'), times(b, k, `${b} pieces, ${k} ${many} each.`, '')] }); }
    // (what this load will build)
    if (C.m) { const b = Math.min(C.bays, Math.floor(C.has / k)), w = b * k; if (b > 1) out.push({ key: `${id}>${w}`, lines: [takes, `How many meters will ${w} ${many} build?`], right: 2 * b, unit: 'm', pic: P, slips: [[b, `Those are the pieces. Each is 2 meters.`], [w, `Those are the ${many}.`], [2 * b + 2, 'That is one piece too many.'], [2 * b - 2, 'That is one piece too few.'], [4 * b + 2, 'That is more than they will build.']], help: [shared(w, k, `${w} ${many}, ${k} to a piece.`, ' pieces'), times(b, 2, `${b} pieces, 2 meters each.`, ' m')] }); }
    // (drawn by hand: its pieces are not 2 m, so they are counted, from post to post, on a side with no wide gate)
    for (const q of L) if (q.bays > 1 && q.pieces.every((b) => b === 1)) { const b = q.bays, n = b * k; if (C.m) continue; out.push({ key: `${id}:${b}p`, lines: [`One side has ${b} pieces still to build, post to post. Each takes ${k} ${many}.`, `How many ${many} for that side?`], right: n, unit: many, pic: { ...P, plain: true }, slips: slips(n, b).filter(([, t]) => !/meter/.test(t)).concat([[n + k, 'That is one piece too many.'], [n - k, 'That is one piece too few.']]), help: [times(b, k, `${b} pieces, ${k} ${many} each.`, '')] }); }
    return out;
  },
};
// what the kinds need to know of the whole of it: which side has how much still to do, in metres if they are all whole, else in pieces
function facts(R, L, wood) {
  const S = sidesOf(R), bySide = new Map(); for (const q of L) { const b = bySide.get(q.side) || { long: 0, bays: 0 }; b.long += q.long; b.bays += q.bays; bySide.set(q.side, b); } const m = [...bySide.values()].every((q) => whole(q.long)) && S.every((s) => whole(s.long)), of = (q) => (m ? Math.round(q.long) : q.bays), up = R.pieces.filter((p) => p.built && !p.to), left = add([...bySide.values()].map(of)), stood = add(up.map((p) => S.reduce((v, s) => (p.bay >= s.from && p.bay < s.from + s.pieces ? s.long * p.bays / s.pieces : v), 0)));
  return { sides: S, bySide, m, of, u: m ? ' m' : '', left, bays: add(L.map((q) => q.bays)), stands: m ? (whole(stood) ? Math.round(stood) : 0) : add(up.map((p) => p.bays)), has: wood };
}
// the next question for this fence: of the hardest kind the child is at that has something new to ask, else of an easier one
function pick(R, { grade = 0, n = 0, wood = 0, kind = null, ladder = RULES.plan.ladder } = {}) {
  let L = leftOf(R); if (!L.length) return null; const k = L.findIndex((q) => q.ns.includes(n)); if (k > 0) L = [L[k], ...L.filter((_, i) => i !== k)]; const C = facts(R, L, wood), done = new Set(R.asked || []);
  for (const id of kind ? [kind] : ladder.filter(([at]) => at <= grade).map((q) => q[1]).reverse()) { const q = COUNT[id](R, L, C).find((o) => !done.has(o.key)); if (q) return { ...q, id }; } if (kind) return null;
  // (a fence too short for what a beginner counts: the next kind up, never a big step)
  for (const [at, id] of ladder) { if (at <= grade || at > Math.max(grade, 8)) continue; const q = COUNT[id](R, L, C).find((o) => !done.has(o.key)); if (q) return { ...q, id }; } return null;
}
// WHAT IS MISSING, said on foot where the light stands (build.js): all this fence still wants, less what you carry; or, while the logs of it are the very thing a question will ask, only that there are too few.
// ("You need": the game's maker stood before "2 meters takes 3 logs" and could not tell what the problem was, 2027-01-01)
// cost: { id, n } of the next piece, owes: { id: how many } of the whole fence, have: how many of them you carry
export function lacksOf(R, { cost: { id, n }, owes = {}, have = 0, grade = 0, wood = 0, math = true }) { if (math && hides([R], grade, wood).has('logs')) return `You need more ${nameOf(id)} to build this`; const more = Math.max(1, (owes[id] || n) - have); return `You need ${more} more ${nameOf(id, more)} to finish it`; }
export const kindOf = (R, grade, o = {}) => pick(R, { grade, ...o })?.id || null;
export function hides(runs, grade, wood = 0) { const out = new Set(); for (const R of runs) { if (R.paid || R.points.length < 2) continue; const q = pick(R, { grade, wood }); if (!q) continue; if (q.unit === 'm') out.add('length'); if (q.id === 'logs' || q.id === 'length') out.add('logs'); if (q.id === 'logs' && q.unit === 'm') out.delete('logs'); } return out; }

export function ask(R, { grade = 0, n = 0, rand = Math.random, kind = null, wood = 0 } = {}) {
  const q = pick(R, { grade, n, wood, kind }); if (!q) return null; const seen = new Set([q.right]), four = [[q.right, null]];
  for (const [v, why] of [...q.slips, ...range(8).map((i) => [q.right + 3 + i, 'That is too many.'])]) { if (four.length > 3) break; if (!Number.isInteger(v) || v <= 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  return { kind: 'fence', id: q.id, key: q.key, title: 'Build the fence', lines: q.lines, text: q.lines.join(' '), unit: q.unit, right: q.right, answers: four.map((a) => a[0]), whys: four.map((a) => a[1]), chops: null, pic: q.pic, help: q.help };
}
export { plural };
