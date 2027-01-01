// THE SUMS OF THE WAY HOME: what the machine takes and what the base makes, and the small jobs for the people at home. Plain arithmetic, no page (tests/home.test.mjs); a question has the shape
// labs/holo-ui/ask.js shows (mathwood-valley/src/math/gathering.js Q), its pictures askpics.js's. grade: the school guide's scale (0 kindergarten, 10 first grade ... 50 fifth).
//   more({ have, need, grade })     too little yet: how much more?      left({ have, need, grade })   enough: how much is left, or how many coils light up
//   way({ have, need, grade })      the way home's own                  job(id, facts, grade)         the five jobs', from what was really found out there
//   short(have, need) -> how much is missing, 0 if nothing
import { workOf } from '../../mathwood-valley/src/math/longwork.js';
import { HOME } from './rules_home.js?v=12';

const SIGN = { mul: '×', div: '÷', add: '+', sub: '−' }, DO = { mul: (a, b) => a * b, div: (a, b) => a / b, add: (a, b) => a + b, sub: (a, b) => a - b };
export const short = (have, need) => Math.max(0, need - have);
// one sum as a step of Help: something to count when it is small, else Mathwood's worked board
export function step(op, a, b, say, last = true, unit = '') {
  const got = DO[op](a, b), base = { say, sum: `${a} ${SIGN[op]} ${b} = ${last ? '?' : got + unit}`, last }, thing = 'block';
  if (op === 'add' && got <= 20 && b > 0) return { ...base, pic: { type: 'counters', mode: 'add', a, b, thing, last }, parts: 2 };
  if (op === 'sub' && a <= 20 && b > 0 && got > 0) return { ...base, pic: { type: 'counters', mode: 'take', a, b, thing, last }, parts: 2 };
  if (op === 'mul' && a <= 12 && b <= 12) return { ...base, pic: { type: 'rows', rows: a, per: b, thing, last }, parts: a };
  if (op === 'div' && b <= 12 && got <= 12) return { ...base, pic: { type: 'rows', rows: got, per: b, thing, last, find: 'rows' }, parts: got };
  const W = workOf({ op, a, b }); return { ...base, pic: { type: 'board', sum: { op, a, b }, last }, parts: W.steps.length, says: W.steps.map((s, i) => (last && i === W.steps.length - 1 ? s.ask : `${s.ask} ${s.answer}`)) };
}
// the slips a child makes at each sum, with why each is wrong
const SLIPS = {
  add: (a, b, r) => [[Math.abs(a - b), 'That takes one from the other. Put them together.'], [r + 1, 'One too many. Count on again.'], [r - 1, 'One too few. Count on again.'], [r + 10, 'That is ten too many.'], [Math.max(a, b), 'That is only one of the two.']],
  sub: (a, b, r) => [[a + b, 'That puts them together. How far is it from one to the other?'], [r + 1, 'One too many. Count again.'], [r - 1, 'One too few. Count again.'], [r + 10, 'That is ten too many.'], [b, 'That is what there is already.'], [r + 2, 'Two too many. Count again.']],
  mul: (a, b, r) => [[a + b, 'That adds the two numbers. Every one of them counts.'], [r - b, 'One of them was left out.'], [r + b, 'That is one too many of them.'], [r + 10, 'That is ten too many.'], [r + 1, 'One too many. Count again.']],
  div: (a, b, r) => [[r + 1, 'That is one too many.'], [r - 1, 'That is one too few.'], [a - b, 'That takes it away once. Share it out.'], [r * 2, 'That is twice as many.'], [r + 2, 'That is two too many.'], [b, 'That is how many go into one.']],
};
export function ask({ id, title, lines, op, a, b, unit = '', right = DO[op](a, b), slips = [], help = null, pic = null }, rand = Math.random) {
  const seen = new Set([right]), four = [[right, null]]; for (const [v, why] of [...slips, ...SLIPS[op](a, b, DO[op](a, b)), ...[3, 4, 5, 6, 7].map((k) => [right + k, 'That is too many.'])]) { if (four.length > 3) break; if (!Number.isInteger(v) || v < 0 || seen.has(v)) continue; seen.add(v); four.push([v, why]); }
  for (let i = four.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [four[i], four[j]] = [four[j], four[i]]; }
  const H = help || [step(op, a, b, { add: `Start at ${a}. Go on ${b} more.`, sub: `Start with ${a}. Take ${b} away.`, mul: `${a} rows with ${b} in each.`, div: `How many rows of ${b} are in ${a}?` }[op])];
  return { kind: 'home', id, title, lines, text: lines.join(' '), unit, right, answers: four.map((q) => q[0]), whys: four.map((q) => q[1]), chops: null, pic: pic || H[H.length - 1].pic, help: H };
}
// ── what the base makes against what it takes ── (what: 'The message')
export function more({ have, need, grade = 0, what = 'The message', title = 'More power' }, rand) {
  const miss = short(have, need); if (!miss || !(have > 0)) return null;
  // (fourth grade on: in watts)
  if (grade >= 40) { const W = HOME.watts, a = need * W, b = have * W; return ask({ id: 'watts', title, lines: [`${what} needs ${a} watts. The base makes ${b} watts.`, 'How many more watts do you need?'], op: 'sub', a, b, unit: 'watts' }, rand); }
  // (second and third grade: how many more wheels)
  if (grade >= 20 && miss > 4) { const n = Math.ceil(miss / 4), over = miss % 4; return ask({ id: 'wheels', title, lines: [`${what} needs ${miss} more power. Each water wheel makes 4.`, 'How many more water wheels do you need?'], op: 'div', a: n * 4, b: 4, right: n, unit: 'wheels', pic: { type: 'whole', total: miss, at: [[4, 4, 'lit'], [miss - 4, '...', '']] }, slips: [[miss, 'That is the power. One wheel makes 4 of it.'], [n - 1, over ? `${n - 1} wheels make ${(n - 1) * 4}. That is not enough yet.` : 'That is one wheel too few.']], help: [step('sub', need, have, `It needs ${need}, and ${have} is there.`, false), over ? { ...step('mul', n, 4, `${n} wheels make ${n * 4}. ${n - 1} make only ${(n - 1) * 4}.`), sum: '? wheels' } : step('div', miss, 4, `How many fours are in ${miss}?`)] }, rand); }
  return ask({ id: 'more', title, lines: [`${what} needs ${need} power. The base makes ${have}.`, 'How much more power do you need?'], op: 'sub', a: need, b: have, help: [step('sub', need, have, `Start with ${need}. Take away the ${have} that is there.`)] }, rand);
}
// (the machine's own coils, six over the gap and six under it: labs/wormhole/charge.js COILS)
export function left({ have, need, grade = 0, what = 'The message', title = 'Send the message', coils = 6 }, rand) {
  const L = have - need; if (L < 0) return null;
  if (L === 0 || (grade < 10 && have > 20)) return grade < 20 ? ask({ id: 'coils', title, lines: [`${coils} coils light up over the gap. ${coils} more light up under it.`, 'How many coils light up?'], op: 'add', a: coils, b: coils, unit: 'coils' }, rand) : ask({ id: 'each', title, lines: [`${what} uses ${need} power. It uses 5 power each second.`, 'How many seconds does it last?'], op: 'div', a: need, b: 5, unit: 'seconds' }, rand);
  if (grade >= 40) { const W = HOME.watts; return ask({ id: 'leftwatts', title, lines: [`The base makes ${have * W} watts. ${what} uses ${need * W} watts.`, 'How many watts are left?'], op: 'sub', a: have * W, b: need * W, unit: 'watts' }, rand); }
  return ask({ id: 'left', title, lines: [`The base makes ${have} power. ${what} uses ${need}.`, 'How much power is left?'], op: 'sub', a: have, b: need }, rand);
}
export function way({ have, need, grade = 0 }, rand) {
  const title = 'Open the way home'; if (short(have, need)) return more({ have, need, grade: grade < 10 ? 10 : grade, what: 'The way home', title }, rand); const m = HOME.power.message, s = HOME.power.small;
  if (grade < 10) { const n = Math.floor(need / 10); return ask({ id: 'tens', title, lines: [`Count by tens to ${need}. 10, 20, 30 ...`, `How many tens are in ${need}?`], op: 'div', a: n * 10, b: 10, unit: 'tens', slips: [[need, 'That is the number itself. How many tens did you say?']] }, rand); }
  if (grade < 20) return ask({ id: 'bigger', title, lines: [`The way home needs ${need} power. The first message needed ${m}.`, 'How much more power does the way home need?'], op: 'sub', a: need, b: m }, rand);
  if (grade < 40) return ask({ id: 'messages', title, lines: [`A small message uses ${s} power. The way home uses ${need}.`, 'How many small messages could you send with that much power?'], op: 'div', a: need, b: s, unit: 'messages' }, rand);
  const watts = need * HOME.watts, n = Math.ceil(watts / 400), whole = watts % 400 === 0; return ask({ id: 'wheels4', title, lines: [`The way home needs ${watts} watts. Each water wheel makes 400 watts.`, 'How many water wheels do you need?'], op: 'div', a: n * 400, b: 400, right: n, unit: 'wheels', pic: { type: 'whole', total: watts, at: [[400, 400, 'lit'], [watts - 400, '...', '']] }, slips: whole ? [] : [[n - 1, `${n - 1} wheels make ${(n - 1) * 400}. That is not enough yet.`]], help: [{ ...step('mul', n, 400, `${n - 1} wheels make ${(n - 1) * 400}. One more?`, false), sum: `${n} × 400 = ${n * 400}` }, { ...step('div', n * 400, 400, `So how many wheels make ${n * 400}?`) }] }, rand);
}
// ── the five jobs ── facts: what was found out there. A number that is not there is asked about in another way, never made up
export function job(id, F = {}, grade = 0, rand = Math.random) {
  if (id === 'trex') {
    const own = F.long >= 6, it = own ? F.name || 'T. rex' : 'T. rex', L = own ? Math.round(F.long) : 12, you = 2, This = own ? 'This' : 'A grown', title = 'The ' + (F.name || 'T. rex'); if (grade < 10) return ask({ id, title, lines: [`It has 3 toes on one foot and 3 on the other.`, 'How many toes does it have?'], op: 'add', a: 3, b: 3, unit: 'toes' }, rand);
    if (grade < 20) return ask({ id, title, lines: [`${This} ${it} is ${L} meters long. Lying down, you are ${you} meters long.`, 'How many meters longer is the T. rex?'], op: 'sub', a: L, b: you, unit: 'meters' }, rand);
    if (grade < 50) { const e = L - L % 2; return ask({ id, title, lines: [`${This} ${it} is ${L % 2 ? 'a bit over ' : ''}${e} meters long. Lying down, you are ${you} meters long.`, 'How many of you, lying in a row, are as long as the T. rex?'], op: 'div', a: e, b: you }, rand); }
    return ask({ id, title: 'The T. rex', lines: [`A T. rex weighs 7200 kilograms. You weigh 40 kilograms.`, 'How many of you weigh as much as the T. rex?'], op: 'div', a: 7200, b: 40 }, rand);
  }
  if (id === 'stone') {
    const n = F.n || 3, lb = F.lb || 4; if (grade < 10) return ask({ id, title: 'Weigh the stones', lines: [`One stone weighs ${lb} pounds. Another one weighs ${lb} pounds too.`, 'How many pounds do the two stones weigh?'], op: 'add', a: lb, b: lb, unit: 'pounds' }, rand);
    if (grade < 50) return ask({ id, title: 'Weigh the stones', lines: [`There are ${n} stones. Each stone weighs ${lb} pounds.`, 'How many pounds do they weigh altogether?'], op: 'mul', a: n, b: lb, unit: 'pounds' }, rand);
    return ask({ id, title: 'Weigh the stones', lines: [`There are ${n} stones. Each stone weighs ${lb} pounds. A pound is 16 ounces.`, 'How many ounces do the stones weigh altogether?'], op: 'mul', a: n * lb, b: 16, unit: 'ounces', pic: { type: 'bar', parts: n, each: lb, total: '?', unit: '' }, help: [step('mul', n, lb, `${n} stones of ${lb} pounds.`, false, ' pounds'), step('mul', n * lb, 16, `16 ounces for each of the ${n * lb} pounds.`)] }, rand);
  }
  if (id === 'leaf') {
    const T = Math.max(12, Math.round(F.tall || 24)), you = 2; if (grade < 10) return ask({ id, title: 'The leaf', lines: ['The twig has 4 leaves on one side and 5 on the other.', 'How many leaves does it have?'], op: 'add', a: 4, b: 5, unit: 'leaves' }, rand);
    if (grade < 20) return ask({ id, title: 'The tallest tree', lines: [`The tree is ${T} meters tall. The lab is 8 meters tall.`, 'How many meters taller is the tree?'], op: 'sub', a: T, b: 8, unit: 'meters' }, rand);
    if (grade < 40) { const e = T - T % 2; return ask({ id, title: 'The tallest tree', lines: [`The tree is ${T % 2 ? 'a bit over ' : ''}${e} meters tall. You are ${you} meters tall.`, 'How many of you, standing on top of each other, are as tall as the tree?'], op: 'div', a: e, b: you }, rand); }
    return ask({ id, title: 'The tallest tree', lines: [`The tree is ${T} meters tall. A meter is 100 centimeters.`, 'How many centimeters tall is the tree?'], op: 'mul', a: T, b: 100, unit: 'centimeters' }, rand);
  }
  if (id === 'sea') {
    const H = Math.max(4, Math.round(F.high || 20)); if (grade < 10) return ask({ id, title: 'At the sea', lines: ['One wave comes up 3 steps. The next wave comes up 2 steps more.', 'How many steps does the next wave come up?'], op: 'add', a: 3, b: 2, unit: 'steps' }, rand);
    if (grade < 20) return ask({ id, title: 'At the sea', lines: [`The floor of the lab is ${H} meters above the sea. The roof is 8 meters above the floor.`, 'How many meters above the sea is the roof?'], op: 'add', a: H, b: 8, unit: 'meters' }, rand);
    if (grade < 40) return ask({ id, title: 'At the sea', lines: [`The lab is ${H} meters above the sea. Each meter is 5 stairs.`, 'How many stairs is it from the sea up to the lab?'], op: 'mul', a: H, b: 5, unit: 'stairs' }, rand);
    return ask({ id, title: 'At the sea', lines: [`The lab is ${H} meters above the sea. A meter is 100 centimeters.`, 'How many centimeters above the sea is the lab?'], op: 'mul', a: H, b: 100, unit: 'centimeters' }, rand);
  }
  if (id === 'herd') {
    const n = Math.max(2, Math.min(20, F.n || 5)), what = F.name || 'dinosaurs'; if (grade < 10) return ask({ id, title: 'The herd', lines: ['This is a herd by the lab.', `How many animals are in the herd?`], op: 'add', a: n - 1, b: 1, right: n, slips: [[n - 1, 'One was missed. Count again.'], [n + 1, 'One too many. Count again.'], [n + 2, 'Two too many. Count again.']], help: [step('add', n - 1, 1, `${n - 1} of them, and one more.`)] }, rand);
    if (grade < 20) return ask({ id, title: 'The herd', lines: [`You counted ${n} animals. Then 5 more come out of the trees.`, 'How many animals are there now?'], op: 'add', a: n, b: 5 }, rand);
    if (grade < 50) return ask({ id, title: 'The herd', lines: [`There are ${n} animals in the herd. Each one has 4 legs.`, 'How many legs do they have altogether?'], op: 'mul', a: n, b: 4, unit: 'legs' }, rand);
    return ask({ id, title: 'The herd', lines: [`There are ${n} animals in the herd. Each one eats 120 kilograms of leaves a day.`, 'How many kilograms of leaves does the herd eat in a day?'], op: 'mul', a: n, b: 120, unit: 'kilograms' }, rand);
  }
  return null;
}
