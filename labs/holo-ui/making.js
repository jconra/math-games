// THE MAKING QUESTIONS, A DRAFT: one ladder in the form of gathering.js (mathwood-valley/src/math/gathering.js), from counting the
// parts of the first axe up to shares and ratios. Pure sums, no page. Kept here, in the lab, until the game's maker has said what is asked:
// it joins no place, records nothing, and no game asks for it.
//   LADDER -> [{ id, title, grade, strand, also, numbers(R, S), ask(n, R, S) }]    each step climbs on the school guide (strands.js)
//   R: the recipe that is on the screen, { id: 'vineaxe', of: [['stone', 1], ['stick', 1], ['vine', 2]] }; S: the spear beside it in
//   the list, for the steps that speak of two things. EVERY NUMBER ABOUT A THING IS ITS RECIPE'S OWN: the question says what the screen
//   shows. How many are spoken of ("how many would 3 axes take?") is the question's.
//   recipe(set, id) -> [R, S]      fits(step, R, S)   can this step be asked of this recipe?      all(step, R, S)  every set of numbers
//   make(step, R, S, { rand, last }) -> Q, just as gathering.js make gives it: lines, answers, whys, right, pic, help
//   (a step that a recipe has no numbers for is asked at the nearest step below that it has)
// The pictures: askpics.js's own, and the parts as small shapes of light (makepics.js).
import { SETS, ONE, MANY, some, total, units } from './recipes.js?v=6';
import { workOf } from '../../mathwood-valley/src/math/longwork.js';

const T = '×', D = '÷', M = '−', SIGN = { mul: T, div: D, add: '+', sub: M };
const range = (a, b, by = 1) => { const out = []; for (let i = a; i <= b; i += by) out.push(i); return out; };
const cap = (t) => t[0].toUpperCase() + t.slice(1), a = (w) => (/^[aeiou]/.test(w) ? 'an ' : 'a ') + w, and = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' and ' + l[l.length - 1]);
const doSum = (op, x, y) => ({ mul: x * y, div: x / y, add: x + y, sub: x - y })[op];
// (worked, boardSays, show: gathering.js's own, which it keeps to itself; when this ladder joins it these go)
function worked(op, x, y, o) {
  const got = doSum(op, x, y), last = !!o.last, base = { say: o.say, sum: `${x} ${SIGN[op]} ${y} = ${last ? '?' : got + (o.unit ? ' ' + o.unit : '')}`, last };
  if (op === 'mul' && x <= 12 && y <= 12) return { ...base, pic: { type: 'rows', rows: x, per: y, thing: o.thing, last }, parts: x };
  if (op === 'div' && y <= 12 && got <= 12) return { ...base, pic: { type: 'rows', rows: got, per: y, thing: o.thing, last, find: 'rows' }, parts: got };
  if (op === 'add' && got <= 20) return { ...base, pic: { type: 'counters', mode: 'add', a: x, b: y, thing: o.thing, last }, parts: 2 };
  if (op === 'sub' && x <= 20) return { ...base, pic: { type: 'counters', mode: 'take', a: x, b: y, thing: o.thing, last }, parts: 2 };
  return { ...base, pic: { type: 'board', sum: { op, a: x, b: y }, last }, parts: workOf({ op, a: x, b: y }).steps.length, says: boardSays(op, x, y, last) };
}
function boardSays(op, x, y, last) { const W = workOf({ op, a: x, b: y }); return W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : / = \?$/.test(s.ask) ? s.ask.replace(/\?$/, s.answer) : `${s.ask} ${s.answer}`)); }
const show = (say, sum, pic, parts = 1) => ({ say, sum, pic, parts, last: false });
const COUNT = 'Count them once more.';

// ── the words of a recipe ──
const name = (R, n = 1) => { const w = ONE[R.id] || R.id; return n === 1 ? w : w === 'sharp stone' ? 'sharp stones' : MANY[w] || w + 's'; };
const list = (R) => and(R.of.map(([id, n]) => some(n, id)));
const takes = (R) => `${cap(a(name(R)))} takes ${list(R)}.`;
// the part there is most of, the one the questions about several are asked about; and how many of it one thing takes
const most = (R) => R.of.reduce((b, q) => (q[1] > b[1] ? q : b)), of = (R, id) => R.of.find((q) => q[0] === id)?.[1] || 0;
const kits = (R, rows, o = {}) => ({ type: 'kits', of: R.of, rows, last: true, high: Math.max(62, Math.min(158, rows * 17)), ...o });
const kit = (R, o = {}) => ({ type: 'parts', of: R.of, ...o });
// (adding the kinds up, one after another: 1 + 1 = 2, 2 + 2 = ?)
const adding = (R, last) => { let run = R.of[0][1]; return R.of.slice(1).map(([id, n], i) => { const was = run; run += n; const end = last && i === R.of.length - 2; return { say: i ? `Then the ${n > 1 ? some(n, id) : ONE[id] || id}.` : `The ${R.of[0][1] > 1 ? some(R.of[0][1], R.of[0][0]) : ONE[R.of[0][0]] || R.of[0][0]} and the ${n > 1 ? some(n, id) : ONE[id] || id}.`, sum: `${was} + ${n} = ${end ? '?' : run + ' parts'}`, last: end, pic: { type: 'tally', of: R.of, upto: run, from: was, last: end }, parts: n }; }); };
const wrongs = (n, more = []) => [...more, [n - 1, `One was missed. ${COUNT}`], [n + 1, `One too many. ${COUNT}`], [n + 2, `Two too many. ${COUNT}`]];

const S = (id, title, grade, strand, also, numbers, ask) => ({ id, title, grade, strand, also, numbers, ask });
const batch = ({ n }, R) => { const [id, per] = most(R), right = n * per, w = some(2, id).slice(2); return { lines: [`${cap(a(name(R)))} takes ${some(per, id)}.`, `How many ${w} would ${n} ${name(R, n)} take?`], right, unit: w,
  slips: [[n + per, `That adds. It is ${per} for every ${name(R)}.`], [right - per, `One ${name(R)} was missed.`], [right + per, `That is one ${name(R)} too many.`], [n, `That is one each. ${cap(a(name(R)))} takes ${per}.`], [right + 1, `One too many. Count by ${per}s.`], [right - 1, `One short. Count by ${per}s.`]],
  pic: kit(R, { mark: id }), help: [worked('mul', n, per, { say: `${per} ${w} for every ${name(R)}. A row for each: count by ${per}s.`, thing: id, last: true })] }; };
const isMany = (R) => R.of.length > 1;
// (two of its kinds together: else whoever is still counting gets the one same sum for every axe they make)
const pairs = (R) => (R.of.length < 3 ? [] : R.of.flatMap((_, i) => range(i + 1, R.of.length - 1).map((j) => ({ i, j }))));

export const LADDER = [
  S('parts', 'Counting the parts', 3, 'add', [['number', 4]], (R) => (isMany(R) ? [{}, ...pairs(R)] : total(R.of) < 3 ? [{}] : range(1, R.of[0][1] - 1).reverse().map((k) => ({ k }))), ({ k, i, j }, R) => { const t = total(R.of);
    if (j) { const two = [R.of[i], R.of[j]], n = total(two), w = and(two.map(([id, c]) => 'the ' + (c > 1 ? some(c, id).replace(/^\d+ /, '') : ONE[id] || id))); return { lines: [takes(R), `How many parts are ${w} together?`], right: n, unit: 'parts', slips: [[t, `That is all of them. Count only ${w}.`], ...wrongs(n)], pic: kit(R, { mark: two.map((q) => q[0]) }), help: adding({ of: two }, true) }; }
    // (all of one kind, as a rope's vines are: some in the hand, how many more)
    if (k) { const [id, n] = R.of[0], w = some(2, id).slice(2); return { lines: [`${cap(a(name(R)))} takes ${some(n, id)}. You have ${k} in your hand.`, `How many more ${w} does it take?`], right: n - k, unit: w, slips: [[n, 'That is all of them. Some are in your hand.'], [k, 'That is how many are in your hand.'], ...wrongs(n - k)], pic: kit(R, { in: k, plain: true }),
      help: [{ say: `Leave out the ${k === 1 ? 'one that is' : k + ' that are'} in your hand. Count the rest.`, sum: `${n} ${M} ${k} = ?`, last: true, pic: { type: 'tally', of: R.of, upto: n, from: k, skip: k, last: true }, parts: n - k }] }; }
    if (!isMany(R)) { const [id, n] = R.of[0]; return { lines: [`${cap(a(name(R)))} takes one stone to shape and one to strike it with.`, 'How many stones is that?'], right: n, unit: 'stones', slips: wrongs(n), pic: kit(R, { plain: true }), help: [{ say: 'One to shape, then one more.', sum: '1 + 1 = ?', last: true, pic: { type: 'tally', of: R.of, upto: 2, from: 1, last: true }, parts: 1 }] }; }
    return { lines: [takes(R), 'How many parts is that?'], right: t, unit: 'parts', slips: wrongs(t, R.of.length !== t ? [[R.of.length, `That is how many kinds. ${cap(some(most(R)[1], most(R)[0]))} go in.`]] : []), pic: kit(R), help: adding(R, true) }; }),
  S('left', 'What is still to go in', 7, 'sub', [], (R) => (isMany(R) && total(R.of) > 2 ? range(1, R.of.length - 1).reverse().map((k) => ({ k })) : []), ({ k }, R) => { const t = total(R.of), got = R.of.slice(0, k), n = total(got), w = and(got.map(([id, c]) => (c > 1 ? some(c, id) : ONE[id] || id))); return { lines: [`${cap(a(name(R)))} takes ${t} parts. You put the ${w} in first.`, 'How many parts are still to go in?'], right: t - n, unit: 'parts',
    slips: [[t, 'That is all of them. Some are in.'], ...(n !== t - n ? [[n, n === 1 ? 'That is the one that is in.' : 'That is how many are in.']] : []), [t - n + 1, `One too many. ${COUNT}`], [t - n - 1, `One was missed. ${COUNT}`], [t + n, 'That adds the ones that are in.'], [t - n + 2, `Two too many. ${COUNT}`]],
    pic: kit(R, { in: n, plain: true }), help: [show(`All of them: ${t} parts.`, `${t} parts`, { type: 'tally', of: R.of, upto: t, from: 0 }, t), { say: `Leave out the ${n === 1 ? 'one that is' : n + ' that are'} in. Count the rest.`, sum: `${t} ${M} ${n} = ?`, last: true, pic: { type: 'tally', of: R.of, upto: t, from: n, skip: n, last: true }, parts: t - n }] }; }),
  S('batch', 'Enough for a few', 14, 'mul', [['words', 16]], (R) => (most(R)[1] > 1 ? [3, 2, 4, 5].map((n) => ({ n })) : []), batch),
  S('more', 'Enough for more', 18, 'mul', [['words', 18]], (R) => (most(R)[1] > 1 ? [6, 7, 8, 9, 10].map((n) => ({ n })) : []), batch),
  S('all', 'Every part of several', 23, 'mul', [['words', 20]], (R) => (isMany(R) ? [3, 2, 4, 5, 6, 7, 8].map((n) => ({ n })) : []), ({ n }, R) => { const t = total(R.of), right = n * t; return { lines: [takes(R), `How many parts would ${n} ${name(R, n)} take in all?`], right, unit: 'parts',
    slips: [[t, `That is one ${name(R)}. There are ${n}.`], [n + t, `That adds. Every ${name(R)} takes ${t}.`], [right - t, `One ${name(R)} was missed.`], [right + t, `That is one ${name(R)} too many.`], [n * R.of.length, `That counts the kinds. ${cap(a(name(R)))} takes ${t} parts.`], [right + 1, `One too many. Count by ${t}s.`]],
    pic: kit(R), help: [{ ...show(`First one ${name(R)}: count its parts.`, `${R.of.map((q) => q[1]).join(' + ')} = ${t} parts`, { type: 'tally', of: R.of, upto: t, from: 0 }, t) }, { say: `${n} ${name(R, n)}, ${t} parts in each. Count by ${t}s.`, sum: `${n} ${T} ${t} = ?`, last: true, pic: kits(R, n), parts: n }] }; }),
  S('share', 'How many they will make', 26, 'div', [['words', 26]], (R) => (most(R)[1] > 1 ? [6, 4, 5, 7, 8, 9, 11, 12].map((n) => ({ v: n * most(R)[1] })) : []), ({ v }, R) => { const [id, per] = most(R), w = some(2, id).slice(2), right = v / per; return { lines: [`${cap(a(name(R)))} takes ${some(per, id)}.`, `How many ${name(R, 2)} would ${v} ${w} be enough for?`], right, unit: name(R, 2),
    slips: [[v, `That is the ${w}. ${cap(a(name(R)))} takes ${per}.`], [v - per, `Share them out, ${per} at a time. Do not take ${per} off.`], [v * per, `That is ${w} for ${v} ${name(R, 2)}.`], [right + 1, `One ${name(R)} too many.`], [right - 1, `One ${name(R)} was missed.`]],
    pic: kit(R, { mark: id }), help: [worked('div', v, per, { say: `Put the ${w} in rows of ${per}, a row for each ${name(R)}.`, thing: id, last: true })] }; }),
  S('oneIn', 'One part in so many', 30, 'frac', [['div', 29]], (R) => { const t = total(R.of), one = R.of.find((q) => q[1] === 1); return one && t > 2 ? [5, 3, 4, 6, 7, 8].map((n) => ({ n: n * t })) : []; }, ({ n }, R) => { const t = total(R.of), [id] = R.of.find((q) => q[1] === 1), w = some(2, id).slice(2), right = n / t; return { lines: [`1/${t} of ${a(name(R))}'s parts ${id === 'handaxe' ? 'is a sharp stone' : 'is ' + id}. You lay out ${n} parts, just right for ${name(R, 2)}.`, `How many of them are ${w}?`], right, unit: w,
    slips: [[n - t, `Share them into ${t}s. Do not take ${t} off.`], [t, `That is the parts of one ${name(R)}.`], [n - right, `That is the parts that are not ${w}.`], [right + 1, `One ${name(R)} too many.`], [right - 1, `One ${name(R)} was missed.`]],
    pic: kit(R, { mark: id }), help: [{ say: `Every ${t} parts are one ${name(R)}, with one ${ONE[id] || id} in it.`, sum: `${n} ${D} ${t} = ?`, last: true, pic: kits(R, right, { mark: id, find: 'rows' }), parts: right }] }; }),
  // (two steps: what they all take, less what is there already)
  S('short', 'What is still missing', 34, 'words', [['mul', 24], ['sub', 24]], (R) => { const per = most(R)[1]; return per > 1 ? [[6, 2], [5, 3], [7, 3], [4, 2], [8, 5], [9, 4], [6, 4], [7, 2]].map(([n, k]) => ({ n, h: k * per - 1 })) : []; }, ({ n, h }, R) => { const [id, per] = most(R), w = some(2, id).slice(2), all = n * per, right = all - h; return { lines: [`${cap(a(name(R)))} takes ${some(per, id)}. You want ${n} ${name(R, n)} and have ${some(h, id)}.`, `How many more ${w} does that take?`], right, unit: w,
    slips: [[all, `You have ${h} of them already.`], [all + h, 'That adds the ones you have. Take them away.'], [right + per, `That is one ${name(R)} too many.`], [right - per, `One ${name(R)} was missed.`], [h, 'That is how many you have.'], [right + 1, `One too many. ${COUNT}`]],
    pic: kit(R, { mark: id }), help: [worked('mul', n, per, { say: `${n} ${name(R, n)}, ${some(per, id)} each.`, thing: id, unit: w }), worked('sub', all, h, { say: `Take away the ${h} you have.`, thing: id, last: true })] }; }),
  S('least', 'What runs out first', 38, 'words', [['div', 29]], (R) => { if (!isMany(R)) return []; const out = []; for (const n of [4, 3, 5, 6]) for (const d of [[3, 1, 0], [2, 3, 0], [0, 2, 3], [1, 0, 2]]) { const pile = R.of.map(([, c], i) => (n + (d[i] ?? 1)) * c + (d[i] && c > 1 ? 1 : 0)); if (Math.min(...pile.map((p, i) => Math.floor(p / R.of[i][1]))) === n && !pile.includes(n + 9)) out.push({ pile, n }); } return out; }, ({ pile, n }, R) => {
    const each = R.of.map(([id, c], i) => ({ id, c, p: pile[i], k: Math.floor(pile[i] / c) })), min = each.find((q) => q.k === n), rest = each.filter((q) => q !== min), step = (q, last) => ({ say: last ? `The ${some(2, q.id).slice(2)} run out first: they are enough for the fewest.` : `${cap(some(q.p, q.id))}, ${q.c} for each ${name(R)}${q.p > q.c * q.k ? `, ${q.p - q.c * q.k} left over` : ''}.`, sum: `${q.c * q.k} ${D} ${q.c} = ${last ? '?' : q.k + ' ' + name(R, q.k)}`, last, pic: { type: 'rows', rows: q.k, per: q.c, thing: q.id, last, find: 'rows' }, parts: q.k });
    return { lines: [takes(R), `How many ${name(R, 2)} could you make from ${and(each.map((q) => some(q.p, q.id)))}?`], right: n, unit: name(R, 2),
      slips: [...rest.filter((q) => q.k !== n).sort((x, y) => x.k - y.k).map((q) => [q.k, `The ${some(2, min.id).slice(2)} run out before that.`]), [pile.reduce((x, y) => x + y, 0), 'That is every part together.'], [n + 1, `The ${some(2, min.id).slice(2)} run out before that.`], [n - 1, 'There is enough for one more.'], [n + 2, `The ${some(2, min.id).slice(2)} run out before that.`]],
      pic: kit(R, { pile }), help: [...rest.map((q) => step(q, false)), step(min, true)] }; }),
  // (what does not come out even: the last few are not enough for one more)
  S('over', 'How many, with some left over', 45, 'div', [['sub', 24]], (R) => { const per = most(R)[1]; return per > 1 ? [6, 5, 7, 4, 8, 9].flatMap((n) => range(1, per - 1).map((r) => ({ n, r }))) : []; }, ({ n, r }, R) => { const [id, per] = most(R), w = some(2, id).slice(2), v = n * per + r; return { lines: [`${cap(a(name(R)))} takes ${some(per, id)}. You have ${some(v, id)}.`, `How many ${name(R, 2)} can you make?`], right: n, unit: name(R, 2),
    slips: [[n + 1, `The last ${r > 1 ? r + ' are' : 'one is'} not enough for one more.`], [n - 1, 'There is enough for one more.'], [v - per, `Share them out, ${per} at a time. Do not take ${per} off.`], [v, `That is the ${w}. ${cap(a(name(R)))} takes ${per}.`], [n + 2, `There are not so many ${w}.`]],
    pic: kit(R, { mark: id }), help: [worked('sub', v, r, { say: `${per} make one. The last ${r > 1 ? r + ' do' : 'one does'} not: leave ${r > 1 ? 'them' : 'it'} out.`, thing: id, unit: w }), worked('div', v - r, per, { say: `Put the rest in rows of ${per}, a row for each ${name(R)}.`, thing: id, last: true })] }; }),
  S('both', 'Two things at once', 48, 'words', [['mul', 24], ['add', 24]], (R, P) => (P && P.id !== R.id && P.of.some(([id, n]) => n > 1 && of(R, id)) ? [[4, 3], [2, 3], [3, 4], [5, 2], [6, 4], [5, 6], [7, 3], [3, 6], [4, 5], [8, 2], [2, 7], [6, 5], [7, 4], [3, 8]].map(([x, y]) => ({ x, y })) : []), ({ x, y }, R, P) => { const [id, q] = P.of.filter(([i]) => of(R, i)).reduce((b, c) => (c[1] > b[1] ? c : b)), p = of(R, id), w = some(2, id).slice(2), A = x * p, B = y * q; return { lines: [`${cap(a(name(R)))} takes ${some(p, id)}, ${a(name(P))} takes ${q}.`, `How many ${w} would ${x} ${name(R, x)} and ${y} ${name(P, y)} take?`], right: A + B, unit: w,
    slips: [[A, `The ${y} ${name(P, y)} take some too.`], [B, `The ${x} ${name(R, x)} take some too.`], [(x + y) * p, `${cap(a(name(P)))} takes ${q}, not ${p}.`], [(x + y) * q, `${cap(a(name(R)))} takes ${p}, not ${q}.`], [x + y, 'That is how many things you make.'], [A + B - 1, `One was missed. ${COUNT}`]],
    pic: { type: 'parts', of: R.of, name: name(R), mark: id, two: P.of, twoName: name(P) }, help: [worked('mul', x, p, { say: `The ${x} ${name(R, x)}, ${p} each.`, thing: id, unit: w }), worked('mul', y, q, { say: `The ${y} ${name(P, y)}, ${q} each.`, thing: id, unit: w }), worked('add', A, B, { say: 'Put the two together.', thing: id, last: true })] }; }),
  S('ratio', 'A pile that is just right', 56, 'ratio', [['div', 33], ['mul', 24]], (R) => (isMany(R) && most(R)[1] > 1 ? [7, 5, 6, 8, 9, 10].map((n) => ({ n: n * total(R.of) })) : []), ({ n }, R) => { const t = total(R.of), [id, per] = most(R), k = n / t, w = some(2, id).slice(2), right = k * per; return { lines: [takes(R) + ` A pile of ${n} parts is just right for ${name(R, 2)}.`, `How many of them are ${w}?`], right, unit: w,
    slips: [[k, `That is how many ${name(R, 2)}. Each takes ${some(per, id)}.`], [n - right, `That is the parts that are not ${w}.`], [n / R.of.length, `The kinds are not equal: ${per} parts in every ${t} are ${w}.`], [n - per, `Share them into ${t}s first.`], [right + per, `That is one ${name(R)} too many.`], [right - per, `One ${name(R)} was missed.`]],
    pic: kit(R, { mark: id }), help: [worked('div', n, t, { say: `${cap(a(name(R)))} is ${t} parts: how many ${t}s in ${n}?`, thing: 'part', unit: name(R, 2) }), worked('mul', k, per, { say: `${k} ${name(R, 2)}, ${some(per, id)} in each.`, thing: id, last: true })] }; }),
  S('back', 'From one kind to the whole pile', 62, 'ratio', [['mul', 36]], (R) => (isMany(R) && most(R)[1] > 1 ? [9, 6, 7, 8, 11, 12].map((n) => ({ v: n * most(R)[1] })) : []), ({ v }, R) => { const t = total(R.of), [id, per] = most(R), k = v / per, w = some(2, id).slice(2), right = k * t; return { lines: [takes(R) + ` A pile just right for ${name(R, 2)} has ${v} ${w} in it.`, 'How many parts are in the pile?'], right, unit: 'parts',
    slips: [[v * t, `Not every one of the ${w} is a whole ${name(R)}.`], [v + t, `Find how many ${name(R, 2)} the ${w} are for.`], [k, `That is how many ${name(R, 2)}. Each is ${t} parts.`], [right - v, `The ${w} are in the pile too.`], [right + t, `That is one ${name(R)} too many.`], [right - t, `One ${name(R)} was missed.`]],
    pic: kit(R, { mark: id }), help: [worked('div', v, per, { say: `${cap(some(per, id))} for each ${name(R)}: how many ${name(R, 2)}?`, thing: id, unit: name(R, 2) }), k <= 12 && t <= 8 ? { say: `${k} ${name(R, 2)}, ${t} parts in each.`, sum: `${k} ${T} ${t} = ?`, last: true, pic: kits(R, k), parts: k } : worked('mul', k, t, { say: `${k} ${name(R, 2)}, ${t} parts in each.`, thing: 'part', last: true })] }; }),
  S('mixed', 'Which are which', 75, 'words', [['eq', 62]], (R, P) => (P && P.id !== R.id && P.of.some(([id, n]) => of(R, id) && n === of(R, id) + 1) ? [[8, 3], [7, 2], [9, 4], [10, 7], [12, 5], [11, 3]].map(([n, s]) => ({ n, s })) : []), ({ n, s }, R, P) => { const [id, q] = P.of.filter(([i, c]) => of(R, i) && c === of(R, i) + 1).pop(), p = of(R, id), w = some(2, id).slice(2), v = (n - s) * p + s * q; return { lines: [`${cap(a(name(R)))} takes ${some(p, id)}, ${a(name(P))} takes ${q}. ${cap(name(R, 2))} and ${name(P, 2)}, ${n} together, take ${v} ${w}.`, `How many are ${name(P, 2)}?`], right: s, unit: name(P, 2),
    slips: [[n - s, `That is how many are ${name(R, 2)}.`], [v - n * p + 1, 'One too many.'], [Math.floor(v / q), `They are not all ${name(P, 2)}.`], [Math.floor(n / 2), 'They need not be half and half.'], [v - n, `Take off ${p} for each of the ${n}.`], [s + 2, 'Two too many.'], [s - 1, 'One was missed.']],
    pic: { type: 'parts', of: R.of, name: name(R), mark: id, two: P.of, twoName: name(P) }, help: [worked('mul', n, p, { say: `If all ${n} were ${name(R, 2)}, they would take:`, thing: id, unit: w }), worked('sub', v, n * p, { say: `${cap(a(name(P)))} takes one more, so each one over is ${a(name(P))}.`, thing: id, last: true })] }; }),
];
export const STEPS = LADDER.length;
export const recipe = (set, id) => { const of = SETS[set].of; return [{ id, of: of[id] }, of.spear && id !== 'spear' ? { id: 'spear', of: of.spear } : null]; };
const stepOf = (step) => LADDER[Math.max(1, Math.min(STEPS, Math.round(step))) - 1];
export const all = (step, R, P = null) => stepOf(step).numbers(R, P);
export const fits = (step, R, P = null) => all(step, R, P).length > 0;
export function build(step, n, R, P = null, rand = Math.random) {
  const s = stepOf(step), q = s.ask(n, R, P), seen = new Set([q.right]), four = [[q.right, null]];
  for (const [v, why] of q.slips) { if (four.length > 3) break; if (!Number.isInteger(v) || v <= 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = 4; four.length < 4; i++) if (!seen.has(q.right + i - 1)) { seen.add(q.right + i - 1); four.push([q.right + i - 1, `Too many. ${COUNT}`]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  return { kind: 'make', id: s.id, step: LADDER.indexOf(s) + 1, title: `Make ${a(name(R))}`, key: `make:${R.id}:${s.id}:${Object.values(n).join('.')}`, lines: q.lines, text: q.lines.join(' '), unit: q.unit, right: q.right, answers: four.map((v) => v[0]), whys: four.map((v) => v[1]), chops: null, pic: q.pic, help: q.help, numbers: n };
}
export function make(step, R, P = null, { rand = Math.random, last = null, first = false } = {}) {
  let k = Math.max(1, Math.min(STEPS, Math.round(step))); while (k > 1 && !fits(k, R, P)) k--;
  const list = all(k, R, P), left = list.filter((n) => `make:${R.id}:${stepOf(k).id}:${Object.values(n).join('.')}` !== last), from = left.length ? left : list; return build(k, first && from[0] === list[0] ? list[0] : from[Math.floor(rand() * from.length)], R, P, rand);
}
export { units };
