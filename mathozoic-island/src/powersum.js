// THE POWER SUMS: one budget for the whole base, what it makes against what it uses, and the power board's own questions about it. Whole numbers, 1 is 100 watts. Plain, no page (tests/power.test.mjs).
//   const B = makeBudget()
//   B.makes(id, { name, kind, makes })   something that makes power, or makes less of it now; makes 0: it stands and makes nothing. B.makes(id, null): gone
//   B.uses(id, { name, uses })           something that can be switched on. B.uses(id, null): gone
//   B.made, B.used, B.left               B.on(id): it runs now        B.wants(id): it is switched on, though it may be waiting for power
//   B.why(id)                            null: it can be switched on; 'on' | 'none' | n: it needs n more
//   B.want(id, yes)                      switched on or off: true if it was done. On: only if it fits, all at once
//   B.step() -> { id, on } or null       the next single thing that goes off or comes back, or null: all is as it can be
//   B.settle()                           all of it at once (a saved game)        B.plain(), B.load(kept)
// WHEN THERE IS TOO LITTLE things go off one at a time, the last one switched on first, and come back by themselves when there is enough, in the order they were switched on: the first that fits. What
// runs is never switched off to make room for what waits.
//   ask(B, id, { grade, seen, rand })    -> a question about this very board at the child's step (labs/holo-ui/ask.js's shape), or null: every one of them was asked today (seen: a Set, it is added to)
import { workOf } from '../../mathwood-valley/src/math/longwork.js';
import { POWER } from './rules_power.js?v=2';

// THE HAND CRANK'S SPRING, in seconds it still runs: wound so many seconds further (never over full), and after so many seconds gone by (never under nothing)
export const FULL = POWER.crank.minutes * 60, wound = (left, secs) => Math.min(FULL, Math.max(0, left || 0) + secs), ran = (left, dt) => Math.max(0, (left || 0) - dt);
// WHAT HOUR IT IS BY THE LIGHT, which in a friendly game is always day (scare.js): what the sun and the dark have to do with asks this, never the island's clock (isle.hour)
export const sunOf = (isle) => isle.sunHour ?? isle.hour ?? 12;
// HOW DARK IT IS outside, 0 day to 1 night, by that hour and by how open the sky is (1: clear; 0: a storm's clouds): when the lab's light shows on the ground round it (spill.js)
export const dark = (h, open = 1) => Math.max(Math.max(0, Math.min(1, 0.55 - Math.sin((h - 6) / 12 * Math.PI) * 2.4)), 0.8 * (1 - open));

export function makeBudget() {
  const makers = new Map(), users = new Map(); let order = [], out = new Set(), old = [];          // order: what is switched on, the first first; out: of those, what has no power; old: switched on in the save and not here yet
  const uses = (id) => users.get(id)?.uses ?? 0, sum = (L) => L.reduce((a, b) => a + b, 0), runs = () => order.filter((id) => !out.has(id));
  const B = {
    makers, users, get made() { return sum([...makers.values()].map((m) => m.makes)); }, get used() { return sum(runs().map(uses)); }, get left() { return Math.max(0, B.made - B.used); }, get order() { return [...order]; },
    makes(id, m) { if (m) makers.set(id, { id, makes: 0, ...makers.get(id), ...m }); else makers.delete(id); },
    uses(id, u) {
      if (!u) { users.delete(id); order = order.filter((q) => q !== id); out.delete(id); return; } const is = users.has(id); users.set(id, { id, uses: 0, ...users.get(id), ...u });
      // (switched on when the game was saved, and only now built again: in its old place, waiting till there is power for it)
      if (!is && old.includes(id)) { const at = old.indexOf(id), i = order.findIndex((q) => old.indexOf(q) > at); order.splice(i < 0 ? order.length : i, 0, id); out.add(id); }
    },
    on: (id) => order.includes(id) && !out.has(id), wants: (id) => order.includes(id),
    why(id) { return !users.has(id) ? 'none' : B.on(id) ? 'on' : uses(id) > B.left ? uses(id) - B.left : null; },
    want(id, yes = true) {
      if (!yes) { const is = order.includes(id); order = order.filter((q) => q !== id); out.delete(id); old = old.filter((q) => q !== id); return is; }
      if (B.why(id) != null) return false; order = order.filter((q) => q !== id); out.delete(id); order.push(id); return true;
    },
    step() {
      if (B.used > B.made) { const L = runs().filter((id) => uses(id) > 0), id = L[L.length - 1]; if (id == null) return null; out.add(id); return { id, on: false }; }
      const id = order.find((q) => out.has(q) && uses(q) <= B.left); if (id == null) return null; out.delete(id); return { id, on: true };
    },
    settle() { let n = 0; while (B.step() && n++ < 999); return n; },
    plain: () => ({ on: [...order, ...old.filter((id) => !order.includes(id) && !users.has(id))] }),
    load(kept) { old = Array.isArray(kept?.on) ? kept.on.filter((q) => typeof q === 'string') : []; for (const id of old) if (users.has(id) && !order.includes(id)) { order.push(id); out.add(id); } },
  };
  return B;
}
// HOW MUCH MORE POWER A THING NEEDS, or 0: beside all that is on already. What is sent from the radio desk (`desk`: the wormhole's two) has no switch, and all the base makes goes into it for that moment
// (rules_home.js): it lacks only what the base MAKES too little, whatever else is on
export const shortOf = (B, id) => { const u = B.users.get(id); if (u?.desk) return Math.max(0, u.uses - B.made); const w = B.why(id); return typeof w === 'number' ? w : 0; };

// ---- how it is said ----
const range = (n) => Array.from({ length: n }, (_, i) => i), whole = Number.isInteger, low = (s) => s[0].toLowerCase() + s.slice(1), AGAIN = 'Count them again.', many = (n, s) => `${n} ${low(s)}${n === 1 ? '' : 's'}`;
export const comma = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ','), inWatts = (grade) => grade >= POWER.wattsFrom;
// a number of the board's as it is shown: '3', or '300' watts
export const shown = (n, grade = 0) => (inWatts(grade) ? comma(n * POWER.watts) : String(n));
// what does not fit, plainly
export const needs = (n, grade = 0) => `Needs ${shown(n, grade)} more`;
// what makes power, alike ones together: [{ kind, name, n, each, makes }], the most first
export function alike(makers) { const by = new Map(); for (const m of makers.values ? makers.values() : makers) { const k = m.kind || m.id, g = by.get(k) || { kind: k, name: m.name, n: 0, all: 0, makes: 0, each: 0 }; g.all++; if (m.makes > 0) { g.n++; g.each = m.makes; } g.makes += m.makes; by.set(k, g); } return [...by.values()].sort((a, b) => b.makes - a.makes || a.name.localeCompare(b.name)); }

// ---- the steps of Help ---- (small ones to count, bigger ones on Mathwood's worked board; the last never says the answer)
const board = (op, x, y, say, last) => { const W = workOf({ op, a: x, b: y }), sign = { add: '+', sub: '−', mul: '×', div: '÷' }[op], got = { add: x + y, sub: x - y, mul: x * y, div: x / y }[op]; return { say, sum: `${comma(x)} ${sign} ${comma(y)} = ${last ? '?' : comma(got)}`, last, pic: { type: 'board', sum: { op, a: x, b: y }, last }, parts: W.steps.length, says: W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : `${s.ask} ${s.answer}`)) }; };
const added = (x, y, say, last) => (x + y <= 20 ? { say, sum: `${x} + ${y} = ${last ? '?' : x + y}`, last, pic: { type: 'counters', mode: 'add', a: x, b: y, thing: 'block', last }, parts: 2 } : board('add', Math.max(x, y), Math.min(x, y), say, last));
const taken = (x, y, say, last) => (x <= 20 ? { say, sum: `${x} − ${y} = ${last ? '?' : x - y}`, last, pic: { type: 'counters', mode: 'less', a: x, b: y, thing: 'block', last }, parts: 2 } : board('sub', x, y, say, last));
const rows = (n, per, say, last) => (n <= 12 && per <= 12 ? { say, sum: `${n} × ${per} = ${last ? '?' : n * per}`, last, pic: { type: 'rows', rows: n, per, thing: 'block', last }, parts: n } : board('mul', Math.max(n, per), Math.min(n, per), say, last));
const shared = (n, by, say, last) => (n / by <= 12 && by <= 12 ? { say, sum: `${n} ÷ ${by} = ${last ? '?' : n / by}`, last, pic: { type: 'rows', rows: n / by, per: by, thing: 'block', find: 'rows', last }, parts: n / by } : board('div', n, by, say, last));
// (hundreds are not counted out nor worked in columns: as many hundreds as the number on the board)
const hundreds = (n, say, last) => ({ say, sum: `${n} × ${POWER.watts} = ${last ? '?' : comma(n * POWER.watts)}`, last, pic: { type: 'watts', parts: Math.min(12, n), total: n * POWER.watts, each: POWER.watts, last }, parts: Math.min(12, n) });

const lowest = (a, b) => { let x = a, y = b; while (y) [x, y] = [y, x % y]; return [a / x, b / x]; };
// ---- the questions ---- K: [from which step, its name, whether this board has the numbers for it, what it is made of]
const near = (r) => [[r + 1, `One too many. ${AGAIN}`], [r - 1, `One was missed. ${AGAIN}`], [r + 2, 'That is two too many.'], [r - 2, 'Two were missed.']];
function kindsFor(B, id) {
  const u = B.users.get(id), n = u?.uses ?? 0, made = B.made, used = B.used, left = B.left, L = alike(B.makers).filter((g) => g.makes > 0), one = L[0], two = L[1], it = low(u?.name ?? ''), W = POWER.watts, group = L.find((g) => g.n > 1), big = [...B.users.values()].filter((q) => !B.on(q.id) && q.id !== id && q.uses > made).sort((a, b) => a.uses - b.uses)[0], each = L.find((g) => big && g.each > 1 && (big.uses - made) % g.each === 0), F = made ? lowest(used, made) : [0, 1];
  const plural = /s$/.test(it), the = 'The ' + it, need = plural ? 'need' : 'needs', its = plural ? 'they need' : 'it needs', from = one && (one.n > 1 ? `The ${one.n} ${low(one.name)}s make` : `The ${low(one.name)} makes`);
  // (what a small board is for, the next great thing on it: one hand crank and the lab's lights are the numbers 1 and 1, and nobody past kindergarten should count to one at the first light)
  const far = [...B.users.values()].filter((q) => !B.on(q.id) && q.id !== id && q.uses <= 20 && q.uses - made >= 5).sort((a, b) => b.uses - a.uses)[0], need1 = far && `"${far.name}" needs`, half = { type: 'whole', total: far?.uses, at: [[made, made, 'lit'], [far?.uses - made, '?', '']] };
  const toward = () => { const r = far.uses - made; return { lines: [`${need1} ${far.uses} power. You make ${made}.`, 'How much more power do you need?'], right: r, unit: 'more', pic: half, slips: [[far.uses + made, 'That puts them together. What you make is taken away.'], [far.uses, `That is all it needs. You make ${made} already.`], [r - 1, 'That is one short.'], [r + 1, 'That is one too many.'], [r - 2, 'That is two short.']], help: [taken(far.uses, made, `Take away the ${made} you make.`, true)] }; };
  return [
    [0, 'free', left >= 1 && left <= 12 && used > 0, () => ({ lines: ['The dim lamps show the power you are not using.', 'How many lamps are dim?'], right: left, unit: 'free', pic: { type: 'lamps', used, made, find: 'free' }, slips: [[used, 'Those are lit: they are in use.'], [made, 'That is all of them. Count the dim ones.'], ...near(left)], help: [{ say: 'Touch each dim lamp as you count.', sum: '1, 2, 3 ... = ?', last: true, pic: { type: 'counters', mode: 'count', a: left, b: 0, thing: 'block', last: true }, parts: left }] })],
    [0, 'needs', n >= 1 && n <= 12, () => ({ lines: [`These lamps show the power ${the.replace(/^The/, 'the')} ${need}.`, 'How many lamps are there?'], right: n, unit: 'lamps', pic: { type: 'blocks', n }, slips: near(n), help: [{ say: 'Touch each one as you count.', sum: '1, 2, 3 ... = ?', last: true, pic: { type: 'counters', mode: 'count', a: n, b: 0, thing: 'block', last: true }, parts: n }] })],
    [10, 'toward', !!far && made > 0, toward],
    [10, 'makes', !!two && L.length === 2 && made <= 20, () => ({ lines: [`${from} ${one.makes}. ${two.n > 1 ? `The ${two.n} ${low(two.name)}s make` : `The ${low(two.name)} makes`} ${two.makes}.`, 'How much power do you make altogether?'], right: made, unit: '', pic: { type: 'counters', mode: 'add', a: one.makes, b: two.makes, thing: 'block', given: true }, slips: [[one.makes - two.makes, 'That takes them away. Put them together.'], [one.makes, `That is only the ${low(one.name)}.`], ...near(made), [made + 10, 'That is ten too many.']], help: [added(one.makes, two.makes, `Start at ${one.makes}. Go on ${two.makes} more.`, true)] })],
    // ("The wheel makes 4. The fabricator needs 3. How much is left?")
    [10, 'left', used === 0 && L.length === 1 && made <= 20 && made > n, () => ({ lines: [`${from} ${made} power. ${the} ${need} ${n}.`, 'How much power is left?'], right: made - n, unit: 'left', pic: { type: 'counters', a: made, b: n, thing: 'block', given: true }, slips: [[made + n, 'That puts them together. What it uses is taken away.'], [n, 'That is what it uses.'], [made, 'That is all of it. Take away what it uses.'], ...near(made - n)], help: [taken(made, n, `Cross out the ${n} ${its}. Count the rest.`, true)] })],
    [10, 'then', (used > 0 || L.length > 1) && left > n && left <= 20, () => ({ lines: [`You have ${left} power you are not using. ${the} ${need} ${n}.`, 'How much power will be left?'], right: left - n, unit: 'left', pic: { type: 'counters', a: left, b: n, thing: 'block', given: true }, slips: [[left + n, 'That puts them together. What it uses is taken away.'], [n, 'That is what it uses.'], [made - n, 'Some of it is in use already. Start with what is free.'], ...near(left - n)], help: [taken(left, n, `Cross out the ${n} ${its}. Count the rest.`, true)] })],
    [15, 'toward', !!far && made > 0, toward],
    [20, 'all', used > 0 && made - used - n >= 0 && made > 9, () => ({ lines: [`You make ${made} power. You are using ${used} of it. ${the} ${need} ${n} more.`, 'How much power will be left?'], right: left - n, unit: 'left', pic: { type: 'lamps', used, made }, slips: [[made - n, 'What is in use already goes away too.'], [left, `That is free now. ${the} still ${need} ${n}.`], [used + n, 'That is what is in use then. How much is left?'], [left - n + 10, 'That is ten too many.'], ...near(left - n)], help: [added(used, n, 'All that is in use then.', false), taken(made, used + n, `Take it away from the ${made} you make.`, true)] })],
    [20, 'groups', !!group && group.each > 1 && group.n < 11, () => ({ lines: [`You have ${group.n} ${low(group.name)}s. Each one makes ${group.each} power.`, 'How much power do they make altogether?'], right: group.makes, unit: '', pic: { type: 'rows', rows: group.n, per: group.each, thing: 'block' }, slips: [[group.n + group.each, `That adds them. ${group.n} times ${group.each}.`], [group.makes - group.each, 'One was left out.'], [group.makes + group.each, 'That is one too many.'], ...near(group.makes)], help: [rows(group.n, group.each, `${group.n} rows, ${group.each} in each.`, true)] })],
    [30, 'towatts', !!far && made > 0, () => { const a = far.uses * W, b = made * W; return { lines: [`${need1} ${comma(a)} watts. You make ${comma(b)} watts.`, 'How many more watts do you need?'], right: a - b, unit: 'watts', pic: { type: 'whole', total: a, at: [[b, b, 'lit'], [a - b, '?', '']] }, slips: [[a + b, 'That puts them together. What you make is taken away.'], [a - made * 10, 'A lamp is a hundred watts, not ten.'], [a - b - W, 'That is a hundred short.'], [a - b + W, 'That is a hundred too many.']], help: [board('sub', a, b, 'Take away what you make.', true)] }; }],
    [30, 'watts', n > 1, () => ({ lines: [`Each lamp on the board is ${W} watts. ${the} ${need} ${n} lamps.`, 'How many watts is that altogether?'], right: n * W, unit: 'watts', pic: { type: 'blocks', n }, slips: [[n * 10, 'That is ten watts a lamp.'], [n + W, `That adds them. ${n} times ${W}.`], [(n + 1) * W, 'That is one lamp too many.'], [(n - 1) * W, 'One lamp was missed.']], help: [hundreds(n, `${W} watts, ${n} times.`, true)] })],
    // ("How many panels for the wormhole?")
    [30, 'more', !!big && !!each && (big.uses - made) / each.each <= 12 && (big.uses - made) / each.each > 1, () => { const miss = big.uses - made, r = miss / each.each; return { lines: [`"${big.name}" needs ${big.uses} power. You make ${made}. Each ${low(each.name)} makes ${each.each}.`, `How many more ${low(each.name)}s do you need?`], right: r, unit: 'more', pic: { type: 'whole', total: big.uses, at: [[made, made, 'lit'], [miss, '?', '']] }, slips: [[miss, `That is the power that is missing. Each makes ${each.each} of it.`], [Math.ceil(big.uses / each.each), 'You make some already.'], [r + 1, 'That is one too many.'], [r - 1, 'That is one short.'], [r + 2, 'That is two too many.']], help: [taken(big.uses, made, 'How much is missing?', false), shared(miss, each.each, `Each one makes ${each.each}. How many rows?`, true)] }; }],
    [40, 'wattsleft', made > n + used, () => ({ lines: [`You make ${comma(made * W)} watts. ${used ? `You are using ${comma(used * W)} of them. ` : ''}${the} ${need} ${comma(n * W)}${used ? ' more' : ''}.`, 'How many watts will be left?'], right: (left - n) * W, unit: 'watts', pic: { type: 'lamps', used, made }, slips: [[(made - n) * W, 'What is in use already goes away too.'], [left * W, `Those are free now. ${the} still ${need} ${comma(n * W)}.`], [(used + n) * W, 'Those are in use then. How many are left?'], [(left - n + 1) * W, 'That is a hundred too many.'], [(left - n) * 10, 'A lamp is a hundred watts, not ten.'], [(left - n + 2) * W, 'That is two hundred too many.']], help: [{ ...board('add', Math.max(used, n) * W, Math.min(used, n) * W, 'All that is in use then.', false) }, { ...board('sub', made * W, (used + n) * W, 'Take it away from what you make.', true) }] })],
    [50, 'part', used > 0 && F[1] > 1 && F[1] <= 10 && F[0] < F[1], () => { const [p, q] = F, a = made * W, one = a / q; return { lines: [`You make ${comma(a)} watts. You are using ${p}/${q} of them.`, 'How many watts are you not using?'], right: a - one * p, unit: 'watts', pic: { type: 'watts', parts: q, total: a, gone: p }, slips: [[one * p, 'Those are in use. How many are free?'], [one, `That is only 1/${q} of it.`], [a - p * W, `That takes ${p} lamps away. ${p}/${q} of it is more.`], [a - one * p + W, 'That is a hundred too many.'], [a - one * p + 2 * W, 'That is two hundred too many.'], [a, 'That is all of it.']], help: [{ say: `Cut it into ${q} equal parts.`, sum: `${comma(a)} ÷ ${q} = ${comma(one)}`, last: false, pic: { type: 'watts', parts: q, total: a, each: one, given: true }, parts: q }, q - p === 1 ? { ...board('sub', a, one * p, `${p} ${p === 1 ? 'part is' : 'parts are'} in use. Take ${p === 1 ? 'it' : 'them'} away.`, true) } : { ...board('mul', one, q - p, `${q - p} parts are free, ${comma(one)} in each.`, true) }] }; }],
  ];
}
// one question put together: four answers, the right one among them at a place of its own each time
function put(id, title, q, rand) {
  const seen = new Set([q.right]), four = [[q.right, null]]; for (const [v, why] of [...q.slips, ...range(12).map((i) => [q.right + (q.right % 100 === 0 && q.right ? 300 + 100 * i : 3 + i), 'That is too many.'])]) { if (four.length > 3) break; if (!whole(v) || v < 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  return { kind: 'power', id, title, lines: q.lines, text: q.lines.join(' '), unit: q.unit, right: q.right, answers: four.map((f) => f[0]), whys: four.map((f) => f[1]), chops: null, pic: q.pic, help: q.help };
}
export function ask(B, id, { grade = 0, seen = new Set(), rand = Math.random, kind = null } = {}) {
  if (!B.users.has(id)) return null; const K = kindsFor(B, id).filter((k) => (kind ? k[1] === kind : k[0] <= grade) && k[2]);
  // (the hardest she is ready for that was not asked today; one that is much too easy for her is not asked at all)
  const top = Math.max(0, ...K.map((k) => k[0])); for (const k of K.reverse()) { if (!kind && k[0] < top - 10) break; const q = k[3](), key = q.lines.join(' '); if (seen.has(key)) continue; seen.add(key); return put(k[1], 'Power', q, rand); } return null;
}
