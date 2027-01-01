// EVERY QUESTION COUNTS IN THE SHARED LEVELS, so that a child's step here, in Mathwood Valley and in Pi Nebula is one: each first answer goes into the kinds of math all three games keep
// (mathwood-valley/src/math/skill.js record), whatever part of the game asked. Every card of the island is opened by the one ask.js of gather.js: so it is done here, in one place, and a new part has
// nothing to do for it. The questions at a tree, a stone, a bush and an ore are Mathwood's own and record themselves (gathering.js answer): they are let through, never counted twice. With the math
// off no card is opened, and nothing is counted.
//   counting(ask, { player, saved })  -> the same card; each answer picked on it is recorded, then given to whoever asked
//   mathOf(q)                         -> [{ strand, at }, { strand, at, weight: 0.5 } ...]: its kind of math, and how far up that kind it lies (strands.js: 0 kindergarten, 10 first grade ... 80
//                                     eighth), what it practises besides at half weight, as gathering.js has them; null: nothing in it is known
//   record(player, q, i, how, now)    -> the first answer to a question put in the shared levels: true if it was that
// WHERE THE KIND COMES FROM: q.math, [strand, at, [[strand, at], ...]], if whoever made the question says it (makesum.js); else OWN; else from the very sums its Help works, for they are the question's:
// one sum is its own kind, several of one kind are that kind at the hardest of them, and sums of two kinds, one after another, are a word problem with those kinds in it.
import { record as recordSkill } from '../../mathwood-valley/src/math/skill.js';
import { PLACE_OF } from '../../mathwood-valley/src/math/gathering.js?v=2';
import { heard } from './step.js?v=3';

// what the sums alone do not say: a part of a whole, a decimal, a table read, counting by tens. By who asks, and the question's name. (each laid beside strands.js's own scales)
export const OWN = { 'station:part': ['frac', 40, [['div', 25]]], 'power:part': ['frac', 44, [['div', 29]]], 'egg:tenth': ['frac', 30, [['div', 25]]], 'fish:feeds': ['number', 22], 'fish:reach': ['geo', 58, [['mul', 14]]], 'aim:part': ['dec', 45], 'aim:doseover': ['div', 45], 'aim:doseberries': ['dec', 45], 'aim:table': ['number', 14], 'aim:between': ['words', 40, [['add', 24]]], 'home:tens': ['number', 20], 'home:wheels': ['words', 40, [['sub', 19], ['div', 45]]], 'feed:share': ['ratio', 55, [['mul', 36]]], 'station:lasts': ['time', 48, [['div', 45]]], 'egg:hours': ['time', 48, [['long', 42]]] };

const num = (t) => Number(String(t).replace(/,/g, '')), whole = Number.isInteger, bare = (v) => { while (v >= 10 && v % 10 === 0) v /= 10; return v; }, SIGN = { '+': 'add', '−': 'sub', '×': 'mul', '÷': 'div' };
// the tables, by the easier of the two numbers (3 × 7 is the threes'), and dividing by each number: strands.js's own points
const TABLE = { 1: 14, 2: 18, 5: 18, 10: 18, 3: 23, 4: 23, 9: 31, 11: 31, 6: 36, 8: 36, 7: 43, 12: 43 }, BY = { 1: 16, 2: 25, 5: 25, 10: 25, 3: 29, 4: 29, 6: 33, 9: 33, 11: 33, 7: 37, 8: 37, 12: 37 };
const POINT = {
  add(a, b) { const s = a + b, hi = Math.max(a, b), lo = Math.min(a, b); if (s <= 5 && lo <= 2) return 0; if (s < 10) return 5; if (s === 10) return 9; if (s <= 20) return hi < 10 && hi - lo <= 1 ? 12 : 15; if (s > 100) return 34; if (lo >= 10) return 30; return hi % 10 + lo >= 10 ? 24 : 19; },
  sub(a, b) { if (a <= 5 && b <= 2) return 0; if (a < 10) return 5; if (a === 10) return 9; if (a <= 20) return b < 10 && a % 10 < b ? 19 : 15; if (a > 100) return 34; return b < 10 || a - b < 10 ? 24 : 30; },
  // (as many tens or hundreds: the small table, and a little more)
  mul(a, b) { const x = Math.max(a, b), y = Math.min(a, b), X = bare(x), Y = bare(y); if (x <= 12) return x <= 5 && [x, y].some((v) => v === 2 || v === 5) ? 14 : Math.min(TABLE[x], TABLE[y]); if (X <= 12) return Math.max(30, Math.min(TABLE[X], TABLE[Y] ?? 99)); if (y <= 12 && y !== 11 && y !== 12) return x < 100 ? (x % 10) * y >= 10 ? 42 : 36 : 47; return x < 100 ? 49 : 54; },
  div(n, by, even = whole(n / by)) { const got = n / by; if (!even) return 45; if (by <= 12 && got <= 12) return got <= 5 && by <= 3 ? 16 : got <= 5 && by <= 5 ? 20 : BY[by]; if (got <= 12 && [20, 25, 50, 100].includes(by)) return 30; let k = by; for (let m = n; m % 10 === 0 && k % 10 === 0; m /= 10) k /= 10; /* (tens by tens: 7200 ÷ 40 is 720 ÷ 4) */ if (k < by && got <= 12) return Math.max(30, BY[k] ?? 33); return k > 12 ? 58 : 40; },
};
// (past the tables it is long work)
const LONG = { mul: (a, b) => bare(Math.max(a, b)) > 12, div: (n, by) => POINT.div(n, by) >= 40 && !(by <= 12 && n / by <= 12) && whole(n / by) };
// one line of Help: '7 × 4 = ?', '43 + ? = 50', '35 ÷ 20 → ?', '1, 2, 3 ... = ?', '10, 20, 30 ... = ?' -> { strand, at }, or null: it says something else
export function sumOf(step) {
  const t = String(step?.sum || ''), up = /^\d+(, \d+)* (\.\.\. = )?\?$|^\d+(, \d+)*, \?$|^1, 2, 3 \.\.\./.test(t); if (up) { if (/^10\b/.test(t)) return { strand: 'number', at: 20 }; const n = step.pic?.a || step.parts || 1; return { strand: 'number', at: n <= 5 ? 0 : n <= 10 ? 7 : 13 }; }
  const m = /^([\d.,]+) ([+−×÷]) ([\d.,]+|\?) ([=→])(?: ([\d.,]+))?/.exec(t); if (!m) return null; const op = SIGN[m[2]], a = num(m[1]);
  // (what is missing: counted on, or taken away)
  if (m[3] === '?') { const b = num(m[5]); return { strand: 'sub', at: b - a <= 10 ? 12 : Math.max(12, POINT.sub(b, a)) }; }
  const b = num(m[3]); if (!(a >= 0 && b >= 0) || (op === 'div' && !b)) return null; if (op === 'div' && m[4] === '→') return { strand: 'div', at: 45 }; return { strand: LONG[op]?.(a, b) ? 'long' : op, at: POINT[op](a, b) };
}
const said = ([strand, at, also = []]) => [{ strand, at }, ...also.map(([s, k]) => ({ strand: s, at: k, weight: 0.5 }))];
export function mathOf(q) {
  if (!q) return null; if (q.math) return said(q.math); const L = PLACE_OF[q.kind]?.levels.find((l) => l.id === q.id); if (L) return [{ strand: L.strand, at: L.grade }, ...L.also.map((a) => ({ strand: a.strand, at: a.grade, weight: a.weight }))];
  const own = OWN[`${q.kind}:${q.id}`]; if (own) return said(own); const best = new Map(); for (const s of (q.help || []).map(sumOf)) if (s && !(best.get(s.strand) >= s.at)) best.set(s.strand, s.at);
  const all = [...best].filter(([s]) => s !== 'number' || best.size === 1); if (!all.length) return null; if (all.length === 1) return [{ strand: all[0][0], at: all[0][1] }]; const top = Math.max(...all.map((s) => s[1])); return said(['words', Math.max(36, Math.min(56, top + 10)), all]);
}
// (is it one of Mathwood's gathering questions, which record themselves?)
export const itself = (q) => !!PLACE_OF[q?.kind]?.levels.some((l) => l.id === q.id);

export function record(player, q, i, { ms = null, helped = false } = {}, now = Date.now()) {
  if (!q || q.done || !(i in q.answers)) return false; const right = q.answers[i] === q.right, first = !q.missed, M = first && mathOf(q);
  // (timed as a sit-down answer is; not once Help has been open: reading it is not slowness)
  if (M) recordSkill(player, M, { right, ms: helped ? null : ms, sitDown: !helped && ms != null, size: Math.max(1, q.help?.length || 1), now }); if (right) q.done = true; else q.missed = (q.missed || 0) + 1; return !!M;
}
// (the first answer to any of them, Mathwood's own too, moves the game's one step: step.js)
export function counting(ask, { player, saved = () => {} }) {
  const open = ask.open; ask.open = (o) => open(o.q ? { ...o, pick(i, how) {
    const q = o.q, own = itself(q), first = !q.missed && !q.done && i in q.answers, M = first && mathOf(q), right = q.answers[i] === q.right; try { if (!own) record(player, q, i, how); } catch (e) { console.warn('an answer could not be counted', e); } o.pick?.(i, how); try { if (M) { heard(player, M[0].at, right, { helped: !!how?.helped }); saved(); } } catch (e) { console.warn('an answer could not be counted', e); }
  } } : o); return ask;
}
