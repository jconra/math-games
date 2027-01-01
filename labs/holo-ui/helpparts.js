// HELP, ONE PART AT A TIME: the parts a question's Help is gone through in with its arrows, and how each part's sum is done in the head. Pure, no page (tests/helpparts.test.mjs). The game's maker, 2027-01-01: "the user should be able to advance
// the help, instead of it just playing through each thing", "the 3 x 28 should also probably show the long multiplication", "the graphic on the bottom is nice to show what the problem looks like overall", and a button that says "28 is close to 30".
//   partsOf(q) -> [part]          q: a question (its help: mathwood-valley/src/math/gathering.js Step). A part is a Step as it was, or one put in: a sum with a multiplication in it that is not in the times tables (3 × 28 + 14)
//                                 has that worked on paper first, and goes on with what it came to (84 + 14). part.whole: the picture of the whole problem, to stand under a worked sum; part.head: how to do it in the head, or null
//   headWay(op, a, b, last) -> { says: [lines], sum } | null     op: mul, div, add, sub; last: its answer is the question's own, so the last little sum is left open. null: small enough to know, or there is no nicer way
import { workOf } from '../../mathwood-valley/src/math/longwork.js';

const T = '×', D = '÷', M = '−', OP = { [T]: 'mul', [D]: 'div', '+': 'add', [M]: 'sub' }, whole = Number.isInteger, tens = (v) => Math.round(v / 10) * 10;
const WHOLE = new Set(['bar', 'whole']), known = (a, b) => Math.max(a, b) <= 12;

export function headWay(op, a, b, last = false) {
  if (!whole(a) || !whole(b) || a < 1 || b < 1) return null; const end = (says, left, got) => ({ says, sum: `${left} = ${last ? '?' : got}` });
  if (op === 'mul') {
    const [n, m] = a <= b ? [a, b] : [b, a], all = n * m; if (n === 1 || m <= 5 || n === 10 && m === 10) return null;          // (n: the smaller)
    if (n === 10 || m === 10) { const k = n === 10 ? m : n; return end([`Ten times ${k}: put a 0 on the end of ${k}.`], `10 ${T} ${k}`, all); }
    if (m % 10 === 0 || n % 10 === 0) { const r = m % 10 === 0 ? m : n, o = m % 10 === 0 ? n : m, t = r / 10; return end([`${r} is ${t} tens. Do it without the 0 first: ${t} ${T} ${o} = ${t * o}.`, 'Then put the 0 back.'], `${t * o} ${T} 10`, all); }
    if (n === 2) return m <= 12 ? null : end([`Twice ${m}: the tens first, ${m - m % 10} + ${m - m % 10} = ${2 * (m - m % 10)}.`, `Then the ones, ${m % 10} + ${m % 10} = ${2 * (m % 10)}.`], `${2 * (m - m % 10)} + ${2 * (m % 10)}`, all);
    if (m > 12 && m % 10 >= 7 && n <= 12) { const r = tens(m), k = r - m; return end([`${m} is close to ${r}. So what is ${r} ${T} ${n}? ${r * n}.`, `That is ${k} too many, ${n} times: ${n * k} too many.`], `${r * n} ${M} ${n * k}`, all); }
    if (n === 9 || m === 9) { const o = n === 9 ? m : n; return end([`9 is close to 10. So what is 10 ${T} ${o}? ${10 * o}.`, `That is one ${o} too many.`], `${10 * o} ${M} ${o}`, all); }
    if (n === 5) return end([`5 is half of 10. 10 ${T} ${m} = ${10 * m}.`, 'So take half of that.'], `half of ${10 * m}`, all);
    if (n === 4) return end([`4 times is twice, and twice again. Twice ${m} is ${2 * m}.`], `${2 * m} + ${2 * m}`, all);
    if (m > 10) { const [x, y] = [m, n].sort((p, q) => (p % 10) - (q % 10)), big = n <= 12 ? m : x, o = big === m ? n : m, t = big - big % 10, r = big % 10; return end([`Split ${big} into ${t} and ${r}.`, `${o} ${T} ${t} = ${o * t}, and ${o} ${T} ${r} = ${o * r}.`], `${o * t} + ${o * r}`, all); }
    if (n >= 6) { const o = m === n ? n : m; return end([`Start from 5 times, which is easier: 5 ${T} ${o} = ${5 * o}.`, n === 6 ? `One more ${o} makes 6 times.` : `${n - 5} more ${o}s: ${(n - 5) * o}.`], `${5 * o} + ${(n - 5) * o}`, all); }
    return end([`Twice ${m} is ${2 * m}.`, `One more ${m} makes 3 times.`], `${2 * m} + ${m}`, all);
  }
  if (op === 'add') {
    const all = a + b, [x, y] = a >= b ? [a, b] : [b, a]; if (all <= 20) return null;
    const c = x % 10 >= 8 && y % 10 !== 0 ? x : y % 10 >= 8 && x % 10 !== 0 ? y : 0; if (c) { const o = c === x ? y : x, r = tens(c), k = r - c; return end([`${c} is close to ${r}. So what is ${r} + ${o}? ${r + o}.`, `That is ${k} too many.`], `${r + o} ${M} ${k}`, all); }
    const t = y - y % 10, r = y % 10; if (t && r) return end([`Add the tens of ${y} first: ${x} + ${t} = ${x + t}.`, `Then its ${r}.`], `${x + t} + ${r}`, all);
    if (r && x % 10 + r > 10) { const k = 10 - x % 10; return end([`Go up to the next ten first: ${x} + ${k} = ${x + k}.`, `${y - k} of the ${y} are left to add.`], `${x + k} + ${y - k}`, all); } return null;
  }
  if (op === 'sub') {
    const all = a - b; if (a <= 20 || all < 0) return null; const t = b - b % 10, r = b % 10;
    if (r >= 8 && b > 10) { const u = tens(b), k = u - b; if (a >= u) return end([`${b} is close to ${u}. So what is ${a} ${M} ${u}? ${a - u}.`, `That took ${k} too many, so put ${k} back.`], `${a - u} + ${k}`, all); }
    if (t && r) return end([`Take the tens of ${b} first: ${a} ${M} ${t} = ${a - t}.`, `Then its ${r}.`], `${a - t} ${M} ${r}`, all);
    if (r && a % 10 && a % 10 < r) { const k = a % 10; return end([`Go down to the ten first: ${a} ${M} ${k} = ${a - k}.`, `${r - k} more to take.`], `${a - k} ${M} ${r - k}`, all); } return null;
  }
  if (op === 'div') {
    const all = a / b; if (!whole(all) || b === 1 || a <= 20) return null; if (b === 10) return end([`There are 10 in every ten. Take the 0 off the end of ${a}.`], `${a} ${D} 10`, all);
    if (b === 2 && a > 20) { const t = a - a % 20; return t && t !== a ? end([`Half of ${t} is ${t / 2}.`, `Half of the other ${a - t} is ${(a - t) / 2}.`], `${t / 2} + ${(a - t) / 2}`, all) : null; }
    if (b === 4) return end([`A quarter is half, and half again. Half of ${a} is ${a / 2}.`], `half of ${a / 2}`, all); if (b === 5 && a > 50) return end([`How many tens are in ${a}? Two 5s make each ten.`, `So twice ${a}, and take the 0 off: ${2 * a}.`], `${2 * a} ${D} 10`, all);
    if (all > 10) { const t = all - all % 10 || all, r = all - t; return r ? end([`${t} ${T} ${b} = ${t * b}. That leaves ${a - t * b}.`, `${a - t * b} is ${r} more ${b}${r > 1 ? 's' : ''}.`], `${t} + ${r}`, all) : end([`Leave the 0 off ${a}: ${a / 10} ${D} ${b} = ${all / 10}.`, 'Then put the 0 back.'], `${all / 10} ${T} 10`, all); }
    return end([`Turn it round: what times ${b} makes ${a}?`, all > 5 ? `5 ${T} ${b} = ${5 * b}. Go on from there by ${b}s.` : `Count by ${b}s: ${Array.from({ length: Math.max(1, all - 1) }, (_, i) => (i + 1) * b).join(', ')} ...`], `${a} ${D} ${b}`, all);
  }
  return null;
}

const bare = (t) => String(t).replace(/(\d),(?=\d{3})/g, '$1'), SIMPLE = /^(\d+) ([×÷+−]) (\d+) = /, MIXED = /^(\d+) × (\d+) ([+−]) (\d+) = (.*)$/;
const paper = (a, b, last = false) => { const sum = { op: 'mul', a, b }; return { pic: { type: 'board', sum, last }, parts: workOf(sum).steps.length, says: workOf(sum).steps.map((s, i, L) => (last && i === L.length - 1 ? s.ask : / = \?$/.test(s.ask) ? s.ask.replace(/\?$/, s.answer) : `${s.ask} ${s.answer}`)) }; };
export function partsOf(q) {
  const H = q.help, out = [], big = H.map((s) => s.pic).filter((p) => WHOLE.has(p.type)).at(-1) || null;
  for (const s of H) {
    const t = bare(s.sum), x = MIXED.exec(t), e = !x && SIMPLE.exec(t), W = s.pic.type === 'board' ? null : WHOLE.has(s.pic.type) ? s.pic : null;
    if (x && !known(+x[1], +x[2]) && +x[2] > 1) { const [a, b, c] = [+x[1], +x[2], +x[4]], n = a * b; out.push({ say: `First ${a} ${T} ${b}.`, sum: `${a} ${T} ${b} = ${n}`, last: false, ...paper(a, b), whole: W || big, head: headWay('mul', a, b) }, { ...s, sum: `${n} ${x[3]} ${c} = ${x[5]}`, head: headWay(OP[x[3]], n, c, !!s.last) }); continue; }
    if (e) { const [a, b] = [+e[1], +e[3]], op = OP[e[2]]; if (W && op === 'mul' && !known(a, b)) out.push({ ...s, ...paper(a, b, !!s.last), whole: W, head: headWay(op, a, b, !!s.last) }); else out.push({ ...s, whole: s.pic.type === 'board' && H.length > 1 ? big : null, head: headWay(op, a, b, !!s.last) }); continue; }
    if (x) { const [a, b, c] = [+x[1], +x[2], +x[4]], n = a * b; out.push({ ...s, head: { says: [`The ${T} comes first: ${a} ${T} ${b} = ${n}.`, x[3] === '+' ? `Then add the ${c}.` : `Then take off the ${c}.`], sum: `${n} ${x[3]} ${c} = ${x[5]}` } }); continue; }
    out.push({ ...s, head: null });
  }
  return out;
}
