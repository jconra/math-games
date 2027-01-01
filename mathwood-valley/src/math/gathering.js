// gathering.js: THE GATHERING QUESTIONS of Mathozoic Island: chop a tree, split a stone, pick berries (and, laid out for a
// later slice, mine ore). In that game gathering is ONE question: answer it and the tree falls. Pure sums, no page.
//
// They are asked the way every job of Mathwood Valley and Pi Nebula asks: each kind of gathering is a PLACE with a ladder
// of levels (src/levels/places.js addPlace: joined only when this file is loaded, so neither of the other games ever sees
// them), the level a player is on is src/levels/model.js's (levelFor, recordLevel: found the first time from their other
// math and their starting difficulty, then moved so that they get about 4 in 5 right), and every first answer is recorded
// in its kind of math too (src/math/skill.js record, at the level's own point on the school guide).
//
//   KINDS                         ['tree', 'stone', 'berries', 'ore']      PLACE_OF[kind]   its place (its .levels: the ladder)
//   deal(player, kind, { seed | rand, now })   -> Q, the question for this player now (changes player: save after). Its numbers
//                                    come from the player's level and the seed, never from how big the thing in the world is
//   answer(player, Q, i, { ms, helped, now }) -> { right, first, why, moved (-1, 0, +1 levels), level, step, into, count, pct }
//                                    the first pick of a question is the one that counts, as in the other games; right with Help was a little too hard: as much off the level as a miss, and the next one easier
//   make(kind, step, { rand, first, last })   -> Q at a step of the ladder (from 1), for nobody in particular
//   all(kind, step)               -> every set of numbers that step can deal (the tests go through them all)
//   fix(player)                   -> the player with their levels and skill filled in (a store's `fix`: shared/players.js)
//
//   Q = { kind, id, step, title, key, lines: [the story, the question], text (both), unit, right, answers: [4 numbers], whys: [a line
//         for each wrong answer: what was done to get it; null for the right one], chops (a tree: how many chops the question
//         counts; else null), pic, help: [Step], numbers, lv (deal: levelFor's answer) }
//   Step = { say, sum, pic, parts, says }   HELP, one step of the working: a line in plain words, the sum it does with this
//         question's own numbers ('2 + 2 = 4 inches'), its picture and how many parts that is built up in (says: a line for each
//         part, where they differ). Only the last step's sum is left open ('4 × 3 = ?'): the player picks the answer.
//   A pic is data only ({ type, ... }: labs/holo-ui/askpics.js draws it). A sum too big to count is Mathwood's own Work it out
//   ({ type: 'board', sum }: src/math/longwork.js workOf), a step of it a part.
//
// THE WORDS. The game's maker's own questions are steps here word for word (OWN lists them): a step's first question to a player
// is the one he wrote, and after it the same words with other numbers. The steps between and beyond are in the same voice.
// THE WRONG ANSWERS are what a child gets by a real slip: the radius used as the diameter, added instead of multiplied, a row
// missed; each says which, in one line.

import { addPlace, PLACE } from '../levels/places.js';
import { levelFor, recordLevel, skipLevel, levelsOf, stateOf } from '../levels/model.js';
import { record as recordSkill, skillOf } from './skill.js';
import { workOf, seeded } from './longwork.js';

const T = '×', D = '÷', M = '−';
const range = (a, b, by = 1) => { const out = []; for (let i = a; i <= b; i += by) out.push(i); return out; };
// every set of numbers: cross({ a: [..], b: [..] }) -> [{ a, b }, ...], those `ok` says yes to
const cross = (o, ok = () => true) => Object.entries(o).reduce((l, [k, v]) => l.flatMap((q) => v.map((x) => ({ ...q, [k]: x }))), [{}]).filter(ok);
// halves as they are read: 1.5 -> '1 1/2'
export const half = (v) => (Number.isInteger(v) ? String(v) : (Math.floor(v) ? Math.floor(v) + ' ' : '') + '1/2');

// ── the steps of Help ──────────────────────────────────────────────────────────────────────────────────────────────
// One sum, as something to count when it is small enough, else on Mathwood's worked board. last: its answer is left open.
// o: { say, thing: 'chop' | 'block' | 'berry', unit: the words after the answer, last }
const SIGN = { mul: T, div: D, add: '+', sub: M };
export const doSum = (op, a, b) => ({ mul: a * b, div: a / b, add: a + b, sub: a - b })[op];
function worked(op, a, b, o) {
  const got = doSum(op, a, b), last = !!o.last, base = { say: o.say, sum: `${a} ${SIGN[op]} ${b} = ${last ? '?' : got + (o.unit ? ' ' + o.unit : '')}`, last };
  if (op === 'mul' && a <= 12 && b <= 12) return { ...base, pic: { type: 'rows', rows: a, per: b, thing: o.thing, last }, parts: a };
  if (op === 'div' && b <= 12 && got <= 12) return { ...base, pic: { type: 'rows', rows: got, per: b, thing: o.thing, last, find: 'rows' }, parts: got };
  if (op === 'add' && got <= 20) return { ...base, pic: { type: 'counters', mode: 'add', a, b, thing: o.thing, last }, parts: 2 };
  if (op === 'sub' && a <= 20) return { ...base, pic: { type: 'counters', mode: 'take', a, b, thing: o.thing, last }, parts: 2 };
  return { ...base, pic: { type: 'board', sum: { op, a, b }, last }, parts: workOf({ op, a, b }).steps.length, says: boardSays(op, a, b, last) };
}
// the board's own words for each of its steps: what is asked and what it comes to; the last one's answer, when it is the question's
// own, is left to the player
function boardSays(op, a, b, last) {
  const W = workOf({ op, a, b }); return W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : / = \?$/.test(s.ask) ? s.ask.replace(/\?$/, s.answer) : `${s.ask} ${s.answer}`));
}
const show = (say, sum, pic, parts = 1) => ({ say, sum, pic, parts, last: false });

// ── the ladders ────────────────────────────────────────────────────────────────────────────────────────────────────
// S(id, title, grade, strand, also, numbers, ask): one step. grade: its point on the school guide of `strand` (strands.js: 0 = starting
// kindergarten, 10 first grade ... 80 eighth grade); also: [[strand, grade]] it practises too (half weight); numbers: every set it
// can deal, the first the one asked first; ask(n) -> { lines, right, unit, slips: [[wrong answer, why]], pic, help, chops }.
const S = (id, title, grade, strand, also, numbers, ask) => ({ id, title, grade, strand, also, numbers, ask });
const first = (own, list) => [own, ...list.filter((n) => Object.keys(own).some((k) => n[k] !== own[k]))];
// the slips every "so many of so many" has: added, a row short, a row over
const slipsOf = (rows, per, row, added) => [[rows + per, added], [rows * per - per, `One ${row} was missed.`], [rows * per + per, `That is one ${row} too many.`]];
const COUNT = 'Count them once more.';

// ---- a tree ----
const TREE = (() => {
  const trunk = (r, o = {}) => ({ type: 'trunk', r, d: 2 * r, unit: 'in', ...o }), T1 = 'How many chops does it take?';
  const sides = ({ a, b }) => ({ lines: [`It takes ${a} chops on one side and ${b} on the other.`, T1], right: a + b, unit: 'chops', chops: a + b,
    slips: [[a, 'That is only one side.'], [a + b + 1, `One too many. ${COUNT}`], [a + b - 1, `One was missed. ${COUNT}`], [a - b, 'That takes them away. Put them together.'], [a + b + 2, `Two too many. ${COUNT}`]],
    pic: { type: 'chops', a, b }, help: [show(`Count one side first: ${a} chops.`, `${a} chops`, { type: 'counters', mode: 'add', a, b: 0, thing: 'chop' }), worked('add', a, b, { say: 'Go on counting with the other side.', thing: 'chop', last: true })] });
  const chops = (per, d, o = {}) => worked('mul', d, per, { say: `${per} chops for every inch. ${d <= 12 && per <= 12 ? `A row for each inch: count by ${per}s.` : `${d} inches of them.`}`, thing: 'chop', unit: 'chops', ...o });
  const across = (lines) => ({ per, d }) => ({ lines: lines(per, d), right: per * d, unit: 'chops', chops: per * d,
    slips: [...slipsOf(d, per, 'inch', `That adds. It is ${per} chops for every inch.`), [d, `That is the inches. Each one takes ${per}.`], [2 * per * d, 'That is twice too many.']],
    pic: { type: 'trunk', d, unit: 'in', show: 'd' }, help: [show(`The tree is ${d} inches across. Mark every inch.`, `${d} inches`, { type: 'trunk', d, unit: 'in', show: 'd', ticks: true }), chops(per, d, { last: true })] });
  const plain = across((per, d) => [`It takes ${per} chops for every inch. The tree is ${d} inches across.`, T1]);
  const allAcross = (r) => show('The diameter goes all the way across: the radius twice.', `${r} + ${r} = ${2 * r} inches`, trunk(r, { show: 'both' }));
  // (the game's maker's own question)
  const radius = ({ per, r }) => ({ lines: [`It takes ${per} chops for every inch of diameter. The tree's radius is ${r} inches.`, T1], right: 2 * r * per, unit: 'chops', chops: 2 * r * per,
    slips: [[r * per, 'That is the radius: only halfway across.'], [2 * r + per, `That adds. It is ${per} chops for every inch.`], [2 * r * per - per, 'One inch was missed.'], [(r + 2) * per, 'The diameter is the radius twice.'], [2 * r * per + per, 'That is one inch too many.']],
    pic: trunk(r, { show: 'r' }), help: [show('The radius goes from the middle to the edge.', `radius: ${r} inches`, trunk(r, { show: 'r' })), allAcross(r), chops(per, 2 * r, { last: true })] });
  return [
    S('sides', 'Two sides', 0, 'add', [], [{ a: 2, b: 1 }, { a: 2, b: 2 }, { a: 3, b: 1 }, { a: 3, b: 2 }, { a: 4, b: 1 }], sides),
    S('sides10', 'Two sides, up to 10', 5, 'add', [], cross({ a: range(3, 7), b: range(2, 5) }, (n) => n.a >= n.b && n.a + n.b >= 6 && n.a + n.b <= 10), sides),
    S('left', 'How many more', 8, 'sub', [], first({ all: 9, done: 4 }, cross({ all: range(6, 10), done: range(2, 7) }, (n) => n.all - n.done >= 2)), ({ all: n, done }) => ({ lines: [`This tree takes ${n} chops. You have made ${done} chops so far.`, 'How many more chops does it take?'], right: n - done, unit: 'chops', chops: n - done,
      slips: [[n, `That is all of them. Take off the first ${done}.`], [done, 'That is how many come first. What is left?'], [n - done + 1, `One too many. ${COUNT}`], [n - done - 1, `One was missed. ${COUNT}`], [n + done, 'That adds them. They are part of it already.']],
      pic: { type: 'counters', mode: 'take', a: n, b: done, thing: 'chop', given: true }, help: [show(`All of them: ${n} chops.`, `${n} chops`, { type: 'counters', mode: 'take', a: n, b: 0, thing: 'chop' }), worked('sub', n, done, { say: `Cross out the first ${done}. Count the rest.`, thing: 'chop', last: true })] })),
    S('twos', '2 or 5 chops an inch', 14, 'mul', [], first({ per: 2, d: 3 }, cross({ per: [2, 5], d: range(2, 5) })), plain),
    S('across', '3 or 4 chops an inch', 23, 'mul', [], first({ per: 3, d: 4 }, cross({ per: [3, 4], d: range(3, 10) })), across((per, d) => [`The tree is ${d} inches across. It takes ${per} chops for every inch.`, T1])),
    S('thick', 'A thicker tree', 36, 'mul', [], first({ per: 6, d: 8 }, cross({ per: range(6, 9), d: range(6, 12) })), plain),
    S('radius', 'From the radius', 40, 'geo', [['mul', 24]], first({ per: 3, r: 2 }, cross({ per: [3, 2, 4, 5], r: range(2, 6) })), radius),
    S('radius2', 'From the radius, bigger numbers', 46, 'geo', [['mul', 45]], first({ per: 7, r: 4 }, cross({ per: range(6, 9), r: range(3, 6) })), radius),
    S('more', 'Some of it is done', 52, 'words', [['geo', 46]], first({ per: 4, r: 5, done: 15 }, cross({ per: range(3, 6), r: range(3, 6), done: range(10, 40, 5) }, (n) => { const all = 2 * n.r * n.per; return n.done >= all * 0.25 && n.done <= all * 0.7; })), ({ per, r, done }) => {
      const all = 2 * r * per; return { lines: [`It takes ${per} chops for every inch of diameter. The tree's radius is ${r} inches. You have made ${done} chops so far.`, 'How many more chops does it take?'], right: all - done, unit: 'chops', chops: all - done,
        slips: [[all, `That is all of them. Take off the first ${done}.`], [r * per > done ? r * per - done : NaN, 'That is the radius: only halfway across.'], [all + done, 'That adds them. They are part of it already.'], [all - done + per, 'That is one inch too many.'], [all - done - per, 'One inch was missed.']],
        pic: trunk(r, { show: 'r' }), help: [allAcross(r), chops(per, 2 * r), worked('sub', all, done, { say: `Take off the first ${done}.`, thing: 'chop', last: true })] }; }),
    S('feet', 'A radius in feet', 58, 'geo', [['long', 45]], first({ per: 3, ft: 1 }, cross({ per: [3, 2, 4, 5], ft: [1, 1.5, 2] })), ({ per, ft }) => {
      const r = 12 * ft, n = 2 * r * per; return { lines: [`It takes ${per} chops for every inch of diameter. The tree's radius is ${half(ft)} ${ft === 1 ? 'foot' : 'feet'}.`, T1], right: n, unit: 'chops', chops: n,
        slips: [[r * per, 'That is the radius: only halfway across.'], [2 * ft * per, 'Those are feet. It is chops for every inch.'], [20 * ft * per, 'A foot is 12 inches, not 10.'], [2 * r + per, `That adds. It is ${per} chops for every inch.`]],
        pic: { type: 'trunk', r: ft, d: 2 * ft, unit: 'ft', label: half(ft) + ' ft', show: 'r' }, help: [show('First the radius in inches. A foot is 12 inches.', ft === 1 ? '1 foot = 12 inches' : ft === 2 ? `2 ${T} 12 = 24 inches` : '12 + 6 = 18 inches', { type: 'ruler', ft }), allAcross(r), chops(per, 2 * r, { last: true })] }; }),
    S('round', 'From the way round', 66, 'geo', [['mul', 40]], first({ per: 4, d: 12 }, cross({ per: [2, 3, 4, 5], d: [8, 10, 12, 14, 15, 16, 20] })), ({ per, d }) => ({ lines: [`The distance around the tree is ${3 * d} inches. That is about 3 times its diameter. It takes ${per} chops for every inch of diameter.`, T1], right: d * per, unit: 'chops', chops: d * per,
      slips: [[3 * d * per, 'That uses the way round, not the diameter.'], [d % 2 ? NaN : (3 * d / 2) * per, 'The diameter is a third of it, not half.'], [d + per, `That adds. It is ${per} chops for every inch.`], [d * per - per, 'One inch was missed.'], [d, `That is the diameter. Each inch takes ${per}.`]],
      pic: { type: 'trunk', d, unit: 'in', show: 'round', label: 3 * d + ' in' }, help: [show('Lay the way round out straight: it is 3 diameters long.', `${3 * d} ${D} 3 = ${d} inches`, { type: 'bar', parts: 3, total: 3 * d, each: d, unit: 'in' }, 3), chops(per, d, { last: true })] })),
    S('area', 'By the area of the cut', 72, 'geo', [['pow', 58]], first({ per: 2, r: 4 }, cross({ per: [2, 3], r: range(2, 6) })), ({ per, r }) => ({ lines: [`It takes ${per} chops for every square inch of the cut. The tree's radius is ${r} inches. Use 3 for pi.`, 'About how many chops does it take?'], right: 3 * r * r * per, unit: 'chops', chops: 3 * r * r * per,
      slips: [[3 * 2 * r * per, `${r} squared is ${r} ${T} ${r}, not ${r} ${T} 2.`], [r * r * per, 'Pi was left out.'], [3 * r * r, `That is the area. Each square inch takes ${per}.`], [3 * 4 * r * r * per, 'That uses the diameter, not the radius.'], [3 * r * per, `The radius is squared: ${r} ${T} ${r}.`]],
      pic: trunk(r, { show: 'r' }), help: [show(`A circle's area is pi ${T} radius ${T} radius. Start with a square on the radius.`, `${r} ${T} ${r} = ${r * r} square inches`, { type: 'area', r, stage: 1 }), show('Use 3 for pi: 3 of those squares make the whole cut.', `3 ${T} ${r * r} = ${3 * r * r} square inches`, { type: 'area', r, stage: 2 }, 3), worked('mul', 3 * r * r, per, { say: `${per} chops for every square inch.`, thing: 'chop', last: true })] })),
    S('back', 'Back to the radius', 76, 'words', [['geo', 60], ['eq', 56]], first({ per: 3, r: 8, end: 6 }, cross({ per: range(3, 6), r: range(3, 9), end: range(4, 10, 2) })), ({ per, r, end }) => {
      const n = 2 * r * per + end; return { lines: [`It took ${n} chops to cut down this tree. That was ${per} chops for every inch of diameter, and then ${end} more at the end.`, "What is the tree's radius?"], right: r, unit: 'inches', chops: n,
        slips: [[2 * r, 'That is the diameter. The radius is half.'], [n / (2 * per), `The last ${end} chops come off first.`], [n / per, `The last ${end} chops come off first.`], [4 * r, 'Halve the diameter, do not double it.'], [r + end, `Take the last ${end} off the chops.`], [r + per, `Share the chops out, ${per} to an inch.`]],
        pic: { type: 'trunk', r, d: 2 * r, unit: 'in', show: 'r', label: '?' }, help: [worked('sub', n, end, { say: `Take off the last ${end} chops.`, thing: 'chop', unit: 'chops' }), worked('div', 2 * r * per, per, { say: `${per} chops an inch: how many ${per}s in ${2 * r * per}?`, thing: 'chop', unit: 'inches across' }), { say: 'That is all the way across. The radius is half of it.', sum: `${2 * r} ${D} 2 = ?`, last: true, pic: trunk(r, { show: 'half' }), parts: 1 }] }; }),
  ];
})();

// ---- a stone ----
const STONE = (() => {
  const countOf = ({ n }) => ({ lines: ['The stone splits into these blocks.', 'How many blocks are there?'], right: n, unit: 'blocks',
    slips: [[n + 1, `One too many. ${COUNT}`], [n - 1, `One was missed. ${COUNT}`], [n + 2, `Two too many. ${COUNT}`], [n - 2, `Two were missed. ${COUNT}`]],
    pic: { type: 'blocks', n }, help: n <= 5 ? [show('Touch each block once and count.', range(1, n - 1).join(', ') + ', ?', { type: 'counters', mode: 'count', a: n, b: 0, thing: 'block', last: true }, n)]
      : [show('A full row is 5 blocks.', '5 blocks', { type: 'counters', mode: 'add', a: 5, b: 0, thing: 'block' }), worked('add', 5, n - 5, { say: 'Go on counting from 5.', thing: 'block', last: true })] });
  const rows = ({ rows: a, per: b }) => ({ lines: [`The stone splits into ${a} rows. Each row has ${b} blocks.`, 'How many blocks is that altogether?'], right: a * b, unit: 'blocks', slips: [...slipsOf(a, b, 'row', `That adds. There are ${b} in every row.`), [a * b - a, 'Each row is one block short.'], [2 * a * b, 'That is twice too many.']],
    pic: { type: 'slab', a: b, b: a, wl: String(b), hl: a + ' rows', cut: a * b <= 40 }, help: [worked('mul', a, b, { say: `${b} blocks in every row. Count by ${b}s.`, thing: 'block', last: true })] });
  // a slab w ft by h ft, cut into blocks bw by bh: a in a row, b rows (over: the feet left over each way)
  const cutUp = (w, h, bw, bh) => {
    const a = Math.floor(w / bw + 1e-9), b = Math.floor(h / bh + 1e-9), over = [w - a * bw, h - b * bh], base = { type: 'slab', a, b, wl: half(w) + ' ft', hl: half(h) + ' ft', asp: bw / bh, over: [over[0] / bw, over[1] / bh] }, some = (v) => (v ? `, ${half(v)} ft over` : ''), one = bw === 1 && bh === 1;
    return { a, b, pic: base, help: [show(one ? `Along the slab: ${w} squares of 1 ft.` : `Along the slab: how many ${half(bw)}s in ${half(w)}?`, one ? `${w} in a row` : `${half(w)} ${D} ${half(bw)} = ${a} in a row${some(over[0])}`, { ...base, stage: 'a', each: bw }, a),
      show(one ? `Down the slab: ${h} rows.` : `Down the slab: how many ${half(bh)}s in ${half(h)}?`, one ? `${h} rows` : `${half(h)} ${D} ${half(bh)} = ${b} rows${some(over[1])}`, { ...base, stage: 'b', each: bh }, b), worked('mul', b, a, { say: `${b} rows of ${a}. Count by ${a}s.`, thing: 'block', last: true })] }; };
  const both = (C, more) => [...more, [C.a + C.b, 'That adds the rows to the blocks.'], [C.a * C.b + C.a, 'That is one row too many.'], [C.a * C.b - C.a, 'One row was missed.']];
  return [
    S('count5', 'Counting, up to 5', 0, 'number', [], range(2, 5).map((n) => ({ n: 7 - n })), countOf),
    S('count10', 'Counting, up to 10', 7, 'number', [], first({ n: 8 }, range(6, 10).map((n) => ({ n }))), countOf),
    S('rows2', 'Rows of 2 or 5', 14, 'mul', [], first({ rows: 2, per: 5 }, cross({ rows: range(2, 5), per: range(2, 5) }, (n) => [n.rows, n.per].some((v) => v === 2 || v === 5))), rows),
    S('rows', '3 or 4 rows', 23, 'mul', [], first({ rows: 3, per: 4 }, cross({ rows: [3, 4], per: range(3, 10) })), rows),
    S('rowsBig', 'More rows, longer rows', 36, 'mul', [], first({ rows: 6, per: 8 }, cross({ rows: range(6, 9), per: range(6, 9) })), rows),
    S('ones', 'A slab in 1 ft squares', 40, 'geo', [['mul', 24]], first({ w: 5, h: 3 }, cross({ w: range(3, 9), h: range(2, 6) }, (n) => n.w > n.h)), ({ w, h }) => { const C = cutUp(w, h, 1, 1); return { lines: [`A stone slab is ${w} ft by ${h} ft. You cut it into 1 ft squares.`, 'How many squares do you get?'], right: w * h, unit: 'blocks',
      slips: [[w + h, 'That adds the two sides.'], [2 * (w + h), 'That is the way round the slab.'], [w * h - w, 'One row was missed.'], [w * h + w, 'That is one row too many.']], pic: C.pic, help: C.help }; }),
    S('squares', 'A slab in squares', 47, 'geo', [['div', 25], ['mul', 24]], first({ w: 6, h: 4, s: 2 }, cross({ s: [2, 3], a: range(3, 6), b: range(2, 4) }, (n) => n.a > n.b).map((n) => ({ w: n.a * n.s, h: n.b * n.s, s: n.s }))), ({ w, h, s }) => { const C = cutUp(w, h, s, s); return { lines: [`A stone slab is ${w} ft by ${h} ft. You cut it into ${s} ft squares.`, 'How many squares do you get?'], right: C.a * C.b, unit: 'blocks',
      slips: both(C, [[w * h / s, 'It is cut both ways, not one.'], [w * h, `That is 1 ft squares. These are ${s} ft.`]]), pic: C.pic, help: C.help }; }),
    S('oblong', 'Blocks longer than wide', 53, 'geo', [['div', 29]], first({ w: 12, h: 6, bw: 3, bh: 2 }, cross({ q: [[3, 2], [4, 2], [4, 3], [5, 2]], a: range(2, 6), b: range(2, 5) }, (n) => n.q[0] * n.a > n.q[1] * n.b && n.q[0] * n.a <= 24).map((n) => ({ w: n.q[0] * n.a, h: n.q[1] * n.b, bw: n.q[0], bh: n.q[1] }))), ({ w, h, bw, bh }) => { const C = cutUp(w, h, bw, bh); return { lines: [`A stone slab is ${w} ft by ${h} ft. You cut it into blocks that are ${bw} ft by ${bh} ft.`, 'How many blocks do you get?'], right: C.a * C.b, unit: 'blocks',
      slips: both(C, [[w * h / bw, `Cut it the other way too, every ${bh} ft.`], [w * h, 'That is the square feet, not the blocks.']]), pic: C.pic, help: C.help }; }),
    S('whole', 'Some stone left over', 58, 'geo', [['div', 45]], first({ w: 7, h: 5, s: 2 }, cross({ s: [2, 3], w: range(7, 17), h: range(5, 11) }, (n) => n.w > n.h && n.w % n.s && n.h % n.s && n.w / n.s < 7 && n.h > 2 * n.s)), ({ w, h, s }) => { const C = cutUp(w, h, s, s); return { lines: [`A stone slab is ${w} ft by ${h} ft. You cut as many ${s} ft squares from it as you can.`, 'How many whole squares do you get?'], right: C.a * C.b, unit: 'blocks',
      slips: both(C, [[Math.floor(w * h / (s * s)), 'The strips left over make no whole blocks.'], [(C.a + 1) * (C.b + 1), 'That counts the broken blocks too.']]), pic: C.pic, help: C.help }; }),
    S('cubes', 'A boulder in cubes', 63, 'geo', [['mul', 40]], first({ l: 6, w: 4, h: 4, s: 2 }, cross({ s: [2, 3], a: range(2, 5), b: range(2, 4), c: range(2, 4) }, (n) => n.a > n.b).map((n) => ({ l: n.a * n.s, w: n.b * n.s, h: n.c * n.s, s: n.s }))), ({ l, w, h, s }) => {
      const a = l / s, b = w / s, c = h / s, n = a * b * c, base = { type: 'cubes', a, b, c, ll: l + ' ft', wl: w + ' ft', hl: h + ' ft' }; return { lines: [`A boulder is ${l} ft long, ${w} ft wide and ${h} ft high. You cut it into ${s} ft cubes.`, 'How many cubes do you get?'], right: n, unit: 'blocks',
        slips: [[a * b, 'That is one layer.'], [l * w * h / s, 'It is cut three ways, not one.'], [a + b + c, 'That adds the three sides.'], [l * w * h, `That is 1 ft cubes. These are ${s} ft.`], [n - a * b, 'One layer was missed.']], pic: { ...base, stage: 'whole' },
        help: [show(`Along the front: how many ${s}s in ${l}?`, `${l} ${D} ${s} = ${a} in a row`, { ...base, stage: 'row' }, a), show(`The bottom layer goes ${w} ft back: ${b} rows.`, `${b} ${T} ${a} = ${a * b} in a layer`, { ...base, stage: 'layer' }, b), show(`Up the side: how many ${s}s in ${h}?`, `${h} ${D} ${s} = ${c} layers`, { ...base, stage: 'marks' }), { ...worked('mul', c, a * b, { say: `${c} layers, ${a * b} in each.`, last: true }), pic: { ...base, stage: 'all', last: true }, parts: c, says: null }] }; }),
    S('inches', 'Feet cut into inches', 67, 'geo', [['long', 36]], first({ w: 4, h: 3, s: 6 }, cross({ s: [6, 4], w: range(2, 6), h: range(1, 4) }, (n) => n.w > n.h && n.w * 12 / n.s <= 12 && n.h * 12 / n.s >= 3)), ({ w, h, s }) => {
      const p = 12 / s, a = w * p, b = h * p, base = { type: 'slab', a, b, wl: w + ' ft', hl: h + ' ft' }; return { lines: [`A stone slab is ${w} ft by ${h} ft. You cut it into ${s} inch squares.`, 'How many squares do you get?'], right: a * b, unit: 'blocks',
        slips: both({ a, b }, [[w * h * p, 'It is cut both ways, not one.'], [w * h, `That is 1 ft squares. These are ${s} inches.`]]), pic: base,
        help: [show(`A foot is 12 inches: how many ${s}s in 12?`, `12 ${D} ${s} = ${p} to a foot`, { type: 'ruler', ft: 1, every: s }, p), show(`Along the slab: ${w} ft, ${p} blocks to a foot.`, `${w} ${T} ${p} = ${a} in a row`, { ...base, stage: 'a' }, a), show(`Down the slab: ${h} ft, ${p} rows to a foot.`, `${h} ${T} ${p} = ${b} rows`, { ...base, stage: 'b' }, b), worked('mul', b, a, { say: `${b} rows of ${a}. Count by ${a}s.`, thing: 'block', last: true })] }; }),
    S('halves', 'Squares with a half in them', 71, 'geo', [['frac', 58]], first({ w: 6, h: 4.5, s: 1.5 }, cross({ s: [1.5, 2.5], a: range(3, 8), b: range(2, 5) }, (n) => n.a > n.b && n.a * n.s <= 12.5).map((n) => ({ w: n.a * n.s, h: n.b * n.s, s: n.s }))), ({ w, h, s }) => { const C = cutUp(w, h, s, s); return { lines: [`A stone slab is ${half(w)} ft by ${half(h)} ft. You cut it into ${half(s)} ft squares.`, 'How many squares do you get?'], right: C.a * C.b, unit: 'blocks',
      slips: both(C, [[w * h / s, 'It is cut both ways, not one.'], [Math.floor(w) * Math.floor(h), `That is 1 ft squares. These are ${half(s)} ft.`]]), pic: C.pic, help: C.help }; }),
    S('back', 'Back to the side', 76, 'geo', [['pow', 70]], first({ n: 6, s: 2 }, cross({ n: range(3, 10), s: range(2, 5) })), ({ n, s }) => ({ lines: [`You cut a square stone slab into ${s} ft squares. You get ${n * n} of them.`, 'How many feet long is each side of the slab?'], right: n * s, unit: 'ft',
      slips: [[n, `That is blocks along a side. Each is ${s} ft.`], [n * n * s / 4, 'It is a number times itself, not a quarter.'], [n * n / 2, 'It is a number times itself, not half.'], [n + s, `${n} blocks along a side, each ${s} ft long.`], [n * s + s, 'That is one block too many.'], [n * n * s, 'That is every block in one line.']],
      pic: { type: 'slab', a: n, b: n, wl: '?', hl: '?' }, help: [show(`As many rows as blocks in a row: what times itself is ${n * n}?`, `${n} ${T} ${n} = ${n * n}`, { type: 'slab', a: n, b: n, wl: String(n), hl: String(n), stage: 'b' }, n), worked('mul', n, s, { say: `${n} blocks along a side, ${s} ft each.`, thing: 'block', last: true })] })),
  ];
})();

// ---- berries ----
const BERRIES = (() => {
  const bushes = ({ rows: a, per: b }) => ({ lines: [`There are ${a} bushes. Each bush has ${b} berries.`, 'How many berries do they have altogether?'], right: a * b, unit: 'berries', slips: [...slipsOf(a, b, 'bush', `That adds. There are ${b} on every bush.`), [a * b - a, 'Each bush is one berry short.'], [2 * a * b, 'That is twice too many.']],
    pic: { type: 'bushes', n: a, each: b }, help: [worked('mul', a, b, { say: `${b} berries on every bush. A row for each bush: count by ${b}s.`, thing: 'berry', last: true })] });
  const picked = (a, b) => worked('mul', a, b, { say: `First all the berries: ${a} bushes, ${b} on each.`, thing: 'berry', unit: 'berries' });
  const eats = ({ n, each, eat }) => { const all = n * each; return { lines: [`There are ${n} bushes. Each bush has ${each} berries. A triceratops eats ${eat} of the berries.`, 'How many berries are left?'], right: all - eat, unit: 'berries',
    slips: [[all, `That is before the triceratops eats ${eat}.`], [n + each > eat ? n + each - eat : NaN, `That adds. There are ${each} on every bush.`], [all + eat, 'It eats them. Take them off.'], [all - each - eat, 'One bush was missed.'], [all - eat + 10, 'That is ten too many.'], [all - eat - 10, 'That is ten too few.'], [all - eat + each, 'That is one bush too many.']],
    pic: { type: 'sum', top: `${n} ${T} ${each} ${M} ${eat}`, head: true }, help: [picked(n, each), worked('sub', all, eat, { say: `The triceratops eats ${eat}. Take them off.`, thing: 'berry', last: true })] }; };
  return [
    S('two', 'Two bushes to count', 0, 'words', [], [{ a: 2, b: 1 }, { a: 2, b: 2 }, { a: 3, b: 1 }, { a: 3, b: 2 }, { a: 4, b: 1 }], ({ a, b }) => ({ lines: [`One bush has ${a} berries. Another bush has ${b}.`, 'How many berries is that altogether?'], right: a + b, unit: 'berries',
      slips: [[a, 'That is only one bush.'], [a + b + 1, `One too many. ${COUNT}`], [a + b - 1, `One was missed. ${COUNT}`], [a - b, 'That takes them away. Put them together.'], [a + b + 2, `Two too many. ${COUNT}`]],
      pic: { type: 'bushes', groups: [a, b] }, help: [show(`Count one bush first: ${a} berries.`, `${a} berries`, { type: 'counters', mode: 'add', a, b: 0, thing: 'berry' }), worked('add', a, b, { say: 'Go on counting with the other bush.', thing: 'berry', last: true })] })),
    S('ate', 'Some are eaten', 6, 'words', [['sub', 5]], first({ all: 7, eat: 2 }, cross({ all: range(5, 10), eat: range(2, 6) }, (n) => n.all - n.eat >= 2)), ({ all: n, eat }) => ({ lines: [`You pick ${n} berries. A bird eats ${eat} of them.`, 'How many berries do you have left?'], right: n - eat, unit: 'berries',
      slips: [[n, 'That is before the bird eats any.'], [n + eat, 'The bird eats them. Take them off.'], [eat, 'That is what the bird eats.'], [n - eat + 1, `One too many. ${COUNT}`], [n - eat - 1, `One was missed. ${COUNT}`]],
      pic: { type: 'counters', mode: 'take', a: n, b: 0, thing: 'berry', given: true }, help: [show(`All of them: ${n} berries.`, `${n} berries`, { type: 'counters', mode: 'take', a: n, b: 0, thing: 'berry' }), worked('sub', n, eat, { say: `Cross out the ${eat} the bird eats. Count the rest.`, thing: 'berry', last: true })] })),
    S('bushes', 'Bushes of 2 or 5', 14, 'mul', [['words', 16]], first({ rows: 2, per: 5 }, cross({ rows: range(2, 5), per: range(2, 5) }, (n) => [n.rows, n.per].some((v) => v === 2 || v === 5))), bushes),
    S('bushes3', '3 or 4 bushes', 23, 'mul', [['words', 20]], first({ rows: 4, per: 6 }, cross({ rows: [3, 4], per: range(3, 10) })), bushes),
    S('bushesBig', 'More bushes, fuller bushes', 36, 'mul', [], first({ rows: 7, per: 8 }, cross({ rows: range(6, 9), per: range(6, 9) })), bushes),
    S('eats', 'The triceratops eats some', 43, 'words', [['mul', 27], ['sub', 24]], first({ n: 4, each: 6, eat: 10 }, cross({ n: range(3, 7), each: range(4, 9), eat: range(6, 30, 2) }, (q) => q.n * q.each - q.eat >= 4 && q.eat >= q.n * q.each * 0.25 && q.n !== q.each)), eats),
    S('eatsBig', 'Bigger bushes', 50, 'words', [['long', 42], ['sub', 30]], first({ n: 4, each: 18, eat: 60 }, cross({ n: range(3, 6), each: range(13, 25), eat: range(20, 90, 10) }, (q) => q.each % 10 && q.n * q.each - q.eat >= 6 && q.eat >= q.n * q.each * 0.35)), eats),
    S('share', 'Shared into baskets', 55, 'words', [['long', 40]], first({ n: 5, each: 16, k: 4 }, cross({ n: range(3, 8), each: range(12, 24), k: range(3, 6) }, (q) => q.k !== q.n && (q.n * q.each) % q.k === 0 && q.each % 10)), ({ n, each, k }) => { const all = n * each; return { lines: [`There are ${n} bushes. Each bush has ${each} berries. You share all the berries evenly into ${k} baskets.`, 'How many berries go in each basket?'], right: all / k, unit: 'berries',
      slips: [[all, `That is all of them. Share them into ${k}.`], [each / k, 'That shares out only one bush.'], [each, 'That is one bush, not one basket.'], [all - k, `Share them into ${k}. Do not take ${k} off.`], [all / k + k, `Go through the ${k} baskets again.`], [all / k - 1, 'That is one short in every basket.']],
      pic: { type: 'sum', top: `${n} ${T} ${each}`, under: String(k) }, help: [picked(n, each), worked('div', all, k, { say: `Share the ${all} into ${k} baskets.`, thing: 'berry', last: true })] }; }),
    S('kinds', 'Two kinds of bush', 60, 'words', [['long', 42]], first({ n: 4, each: 18, m: 3, more: 25, eat: 60 }, cross({ n: range(3, 5), each: [12, 14, 16, 18], m: range(2, 4), more: [15, 25, 22], eat: range(40, 90, 10) }, (q) => q.n !== q.m && q.n * q.each + q.m * q.more - q.eat >= 20)), ({ n, each, m, more, eat }) => { const a = n * each, b = m * more; return { lines: [`There are ${n} bushes. Each bush has ${each} berries. ${m} other bushes have ${more} berries each. A triceratops eats ${eat} of the berries.`, 'How many berries are left?'], right: a + b - eat, unit: 'berries',
      slips: [[a + b, `That is before the triceratops eats ${eat}.`], [a - eat, `The other ${m} bushes count too.`], [a + more - eat, `There are ${m} of the other bushes.`], [a + b + eat, 'It eats them. Take them off.'], [a + b - eat + 10, 'That is ten too many.']],
      pic: { type: 'sum', top: `(${n} ${T} ${each}) + (${m} ${T} ${more}) ${M} ${eat}`, head: true }, help: [worked('mul', n, each, { say: `The first ${n} bushes, ${each} on each.`, thing: 'berry', unit: 'berries' }), worked('mul', m, more, { say: `The other ${m} bushes, ${more} on each.`, thing: 'berry', unit: 'berries' }), worked('add', a, b, { say: 'All of them together.', thing: 'berry', unit: 'berries' }), worked('sub', a + b, eat, { say: `The triceratops eats ${eat}. Take them off.`, thing: 'berry', last: true })] }; }),
    S('part', 'It eats a fraction of them', 64, 'words', [['frac', 40]], first({ n: 6, each: 24, p: 2, q: 3 }, cross({ n: range(3, 8), each: range(12, 25), f: [[1, 3], [2, 3], [1, 4], [3, 4], [2, 5], [3, 5]] }, (o) => (o.n * o.each) % o.f[1] === 0 && o.each % 10).map((o) => ({ n: o.n, each: o.each, p: o.f[0], q: o.f[1] }))), ({ n, each, p, q }) => { const all = n * each, one = all / q, left = q - p, bar = { type: 'bar', parts: q, total: all, each: one, gone: p, unit: '' }, are = p === 1 ? 'part is' : 'parts are'; return { lines: [`There are ${n} bushes. Each bush has ${each} berries. A triceratops eats ${p}/${q} of all the berries.`, 'How many berries are left?'], right: one * left, unit: 'berries',
      slips: [[one * p, 'That is what it eats, not what is left.'], [left > 1 ? one : NaN, `That is only 1/${q}, and ${left}/${q} are left.`], [all, 'That is before the triceratops eats.'], [all - q, `It eats ${p}/${q} of them, not ${q}.`], [each * left / q, 'That is only one bush.'], [all - p, `It eats ${p}/${q} of them, not ${p}.`]],
      pic: { type: 'sum', top: `(${n} ${T} ${each}) ${M} ${p}/${q} of them`, head: true }, help: [picked(n, each), ...(left === 1 ? [{ ...worked('div', all, q, { say: `Cut them into ${q} equal parts. ${p} ${are} eaten, 1 is left.`, last: true }), pic: { ...bar, last: true }, parts: q, says: null }]
        : [show(`Cut them into ${q} equal parts.`, `${all} ${D} ${q} = ${one} in a part`, { ...bar, gone: 0 }, q), { ...worked('mul', left, one, { say: `${p} ${are} eaten. ${left} parts are left.`, last: true }), pic: { ...bar, last: true }, parts: 1, says: null }])] }; }),
    S('percent', 'It eats a percent of them', 69, 'words', [['pct', 62]], first({ n: 5, each: 40, pct: 35 }, cross({ n: range(2, 8), each: [20, 25, 30, 40, 50, 60], pct: [15, 20, 30, 35, 40, 45, 55, 60, 65, 70] }, (o) => (o.n * o.each) % 20 === 0 && o.n * o.each >= 100)), ({ n, each, pct }) => { const all = n * each, ten = all / 10, keep = 100 - pct, tens = Math.floor(keep / 10), five = keep % 10 === 5, right = all * keep / 100, bar = { type: 'bar', parts: 10, total: all, each: ten, gone: pct / 10, percent: true, unit: '' };
      return { lines: [`There are ${n} bushes. Each bush has ${each} berries. A triceratops eats ${pct}% of all the berries.`, 'How many berries are left?'], right, unit: 'berries',
        slips: [[all - right, 'That is what it eats, not what is left.'], [all - pct, `${pct}% is ${pct} in every 100, not ${pct}.`], [all, 'That is before the triceratops eats.'], [five ? tens * ten : NaN, 'The last 5% is missing.'], [all - ten, 'That takes off only 10%.'], [each * keep / 100, 'That is only one bush.']],
        pic: { type: 'sum', top: `(${n} ${T} ${each}) ${M} ${pct}% of them`, head: true }, help: [picked(n, each), show('10% is one of ten equal parts.', `${all} ${D} 10 = ${ten}`, { ...bar, gone: 0 }, 10), show(`It eats ${pct}%. The rest is left.`, `100% ${M} ${pct}% = ${keep}%`, bar),
          { say: five ? `${keep}% is ${tens} of the parts and half a part.` : `${keep}% is ${tens} of the parts.`, sum: five ? `${tens} ${T} ${ten} + ${ten / 2} = ?` : `${tens} ${T} ${ten} = ?`, last: true, pic: { ...bar, last: true }, parts: 1 }] }; }),
    S('back', 'Back to one bush', 76, 'words', [['eq', 56]], first({ n: 4, each: 18, eat: 60 }, cross({ n: range(3, 8), each: range(12, 25), eat: range(20, 90, 10) }, (q) => q.each % 10 && q.n * q.each - q.eat >= 6 && q.eat >= q.n * q.each * 0.3)), ({ n, each, eat }) => { const all = n * each, left = all - eat; return { lines: [`A triceratops ate ${eat} berries from ${n} nearby bushes. There are still ${left} berries left. Each bush started with the same number of berries.`, 'How many berries did each bush start with?'], right: each, unit: 'berries',
      slips: [[all, 'That is all the bushes together.'], [eat / n, `The ${left} that are left count too.`], [left / n, `The ${eat} that it ate count too.`], [Math.abs(eat - left) / n, 'Put the eaten ones back: add them.'], [each + n, `Go through the ${n} bushes again.`], [all - n, `Share them between ${n}, not take ${n} off.`], [each - 1, 'That is one short on every bush.']],
      pic: { type: 'sum', top: `${eat} + ${left}`, under: String(n), head: true }, help: [worked('add', eat, left, { say: 'Put the eaten ones back with the ones left.', thing: 'berry', unit: 'berries' }), worked('div', all, n, { say: `The same on every bush: share the ${all} between ${n}.`, thing: 'berry', last: true })] }; }),
  ];
})();

// ---- ore (a later slice: laid out, not polished) ----
const ORE = (() => {
  const partOf = (lines) => ({ p, q, lb }) => { const one = lb / q, bar = { type: 'bar', parts: q, total: lb, each: one, lit: p, unit: 'lb' }; return { lines: lines(p, q, lb), right: one * p, unit: 'lb', slips: [[p > 1 ? one : NaN, `That is only 1/${q} of it.`], [lb - one * p, 'That is the part that is not iron.'], [lb, 'That is the whole rock.'], [lb - q, `Cut it into ${q} parts. Do not take ${q} off.`], [one * p + 1, 'That is one pound too many.'], [one * p + 2, 'That is two pounds too many.']],
    pic: { type: 'bar', parts: 1, total: lb, each: lb, unit: 'lb' }, help: p === 1 ? [{ ...worked('div', lb, q, { say: q === 2 ? 'Half: cut it into 2 equal parts.' : `Cut it into ${q} equal parts. 1 is iron.`, last: true }), pic: { ...bar, last: true }, parts: q, says: null }]
      : [show(`Cut it into ${q} equal parts.`, `${lb} ${D} ${q} = ${one} lb in a part`, { ...bar, lit: 0 }, q), { ...worked('mul', p, one, { say: `${p} of the parts are iron.`, last: true }), pic: { ...bar, last: true }, parts: 1, says: null }] }; };
  return [
    S('half', 'Half of it is iron', 22, 'frac', [], first({ p: 1, q: 2, lb: 10 }, range(3, 10).map((n) => ({ p: 1, q: 2, lb: 2 * n }))), partOf((p, q, lb) => [`The rock weighs ${lb} lb. Half of it is iron.`, 'How many pounds of iron are in it?'])),
    S('one', 'One part is iron', 30, 'frac', [], first({ p: 1, q: 4, lb: 20 }, cross({ q: [3, 4, 5], k: range(2, 9) }).map(({ q, k }) => ({ p: 1, q, lb: q * k }))), partOf((p, q, lb) => [`The rock weighs ${lb} lb. ${p}/${q} of it is iron.`, 'How many pounds of iron are in it?'])),
    S('parts', 'Several parts are iron', 40, 'frac', [['mul', 24]], first({ p: 3, q: 8, lb: 40 }, cross({ f: [[2, 3], [3, 4], [2, 5], [3, 5], [4, 5], [3, 8], [5, 8]], k: range(3, 9) }).map(({ f, k }) => ({ p: f[0], q: f[1], lb: f[1] * k }))), partOf((p, q, lb) => [`The rock weighs ${lb} lb. ${p}/${q} of it is iron.`, 'How many pounds of iron are in it?'])),
  ];
})();

const LADDERS = { tree: TREE, stone: STONE, berries: BERRIES, ore: ORE };
export const KINDS = Object.keys(LADDERS);
export const TITLES = { tree: 'Chop the tree', stone: 'Split the stone', berries: 'Pick the berries', ore: 'Mine the ore' };
// the game's maker's own questions (his tree question, and the ones in the design he approved): [kind, the step's id, the words]
export const OWN = [
  ['tree', 'radius', 'It takes 3 chops for every inch of diameter. The tree\'s radius is 2 inches. How many chops does it take?'],
  ['tree', 'across', 'The tree is 4 inches across. It takes 3 chops for every inch. How many chops does it take?'],
  ['stone', 'squares', 'A stone slab is 6 ft by 4 ft. You cut it into 2 ft squares. How many squares do you get?'],
  ['stone', 'rows', 'The stone splits into 3 rows. Each row has 4 blocks. How many blocks is that altogether?'],
  ['berries', 'eatsBig', 'There are 4 bushes. Each bush has 18 berries. A triceratops eats 60 of the berries. How many berries are left?'],
  ['berries', 'bushes', 'There are 2 bushes. Each bush has 5 berries. How many berries do they have altogether?'],
  ['ore', 'parts', 'The rock weighs 40 lb. 3/8 of it is iron. How many pounds of iron are in it?'],
  ['ore', 'half', 'The rock weighs 10 lb. Half of it is iron. How many pounds of iron are in it?'],
];

// ── a question ─────────────────────────────────────────────────────────────────────────────────────────────────────
const stepOf = (kind, step) => { const L = LADDERS[kind], s = L && (typeof step === 'string' ? L.find((x) => x.id === step) : L[Math.max(1, Math.min(L.length, Math.round(step))) - 1]); if (!s) throw new Error(`gathering: no step ${step} of ${kind}`); return s; };
const keyOf = (kind, s, n) => `${kind}:${s.id}:${Object.values(n).join('.')}`;
export const all = (kind, step) => stepOf(kind, step).numbers;
export function build(kind, step, numbers, rand = Math.random) {
  const s = stepOf(kind, step), q = s.ask(numbers), seen = new Set([q.right]), four = [[q.right, null]];
  for (const [v, why] of q.slips) { if (four.length > 3) break; if (!Number.isInteger(v) || v <= 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  return { kind, id: s.id, step: LADDERS[kind].indexOf(s) + 1, title: TITLES[kind], key: keyOf(kind, s, numbers), lines: q.lines, text: q.lines.join(' '), unit: q.unit, right: q.right,
    answers: four.map((a) => a[0]), whys: four.map((a) => a[1]), chops: q.chops ?? null, pic: q.pic, help: q.help, numbers };
}
// first: the numbers the step was written with; last: the key of the question asked before, never dealt again at once
export function make(kind, step, { rand = Math.random, first: own = false, last = null } = {}) {
  const s = stepOf(kind, step); if (own && keyOf(kind, s, s.numbers[0]) !== last) return build(kind, step, s.numbers[0], rand);
  const list = s.numbers.filter((n) => keyOf(kind, s, n) !== last); return build(kind, step, list[Math.floor(rand() * list.length)], rand);
}

// ── the places on Mathwood's levels ────────────────────────────────────────────────────────────────────────────────
const ABOUT = { tree: ['Chopping trees', 'Trees', 'Times, radius and diameter'], stone: ['Splitting stone', 'Stone', 'Rows, area and cutting up'], berries: ['Picking berries', 'Berries', 'Times, then taking away'], ore: ['Mining ore', 'Ore', 'Parts of a whole'] };
export const PLACE_OF = Object.fromEntries(KINDS.map((kind) => {
  const [name, short, math] = ABOUT[kind], P = { id: 'island-' + kind, name, short, math, pic: kind, job: null, fastFrom: null, line: TITLES[kind] + ': one question, and it is done.',
    levels: LADDERS[kind].map((s, i) => ({ id: s.id, title: s.title, line: build(kind, i + 1, s.numbers[0], () => 0.5).text, grade: s.grade, strand: s.strand, count: 5, ...(s.grade < 20 ? { read: true } : {}), also: s.also.map(([strand, grade]) => ({ strand, grade, weight: 0.5 })), gen: { step: i + 1 } })),
    example: (L, rand) => { const q = make(kind, L.gen.step, { rand }); return { q: q.text, a: `${q.right} ${q.unit}` }; } };
  addPlace(P); return [kind, PLACE[P.id]];
}));

// ── for a player ───────────────────────────────────────────────────────────────────────────────────────────────────
// player: a saved player of any game (shared/players.js): their levels are kept in player.levels, their kinds of math in
// player.skill, and player.start ('easy' | 'medium' | 'hard') says where a new one begins, all as in the other two games
export function fix(player) { skillOf(player); levelsOf(player); return player; }
const before = new WeakMap();     // the last question each player was dealt, by kind (this visit only: not saved)
export function deal(player, kind, { seed = null, rand = seed == null ? Math.random : seeded(seed), now = Date.now() } = {}) {
  const P = PLACE_OF[kind], lv = levelFor(player, P.id, { now }), was = before.get(player) || {}, st = stateOf(player, P.id);
  const q = make(kind, lv.level.gen.step, { rand, last: was[kind] || null, first: !st.h.some((h) => h[1] === lv.id) });
  before.set(player, { ...was, [kind]: q.key }); q.lv = lv; return q;
}
export function answer(player, q, i, { ms = null, helped = false, now = Date.now() } = {}) {
  if (q.done || !(i in q.answers)) return null; const right = q.answers[i] === q.right, once = !q.missed, P = PLACE_OF[q.kind], L = P.levels.find((l) => l.id === q.id); let got = null;
  if (once) {          // (timed as a sit-down answer is; not once Help has been open: reading it is not slowness)
    const o = { right, ms: helped ? null : ms, sitDown: !helped && ms != null, size: q.help.length, now };
    got = right && helped ? (skipLevel(player, P.id, { now }), skipLevel(player, P.id, { now })) : recordLevel(player, P.id, { ...o, level: L.id }); recordSkill(player, [{ strand: L.strand, at: L.grade }, ...L.also.map((a) => ({ strand: a.strand, at: a.grade, weight: a.weight }))], o);
  }
  if (right) q.done = true; else q.missed = (q.missed || 0) + 1;
  const st = stateOf(player, P.id), at = P.levels.findIndex((l) => l.id === st.id);
  return { right, first: once, why: q.whys[i], moved: got ? got.moved : 0, level: P.levels[at], step: at + 1, into: st.into, count: P.levels[at].count, pct: got?.pct ?? null, finding: !st.placed };
}
