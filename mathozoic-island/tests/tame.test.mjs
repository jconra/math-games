// Your animals, the plain rules of them (src/tame.js, src/rules_tame.js), with no page.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { TAME } from '../src/rules_tame.js?v=1'; import { factsOf, LADDER, FITS } from '../../labs/dino/feedsum.js?v=1'; import { cleanName } from '../src/cast.js?v=2';
// (tame.js stands on three.js, which node has not: its plain calls are read out of it)
const src = fs.readFileSync(new URL('../src/tame.js', import.meta.url), 'utf8'), pure = (name) => { const i = src.indexOf('export function ' + name) >= 0 ? src.indexOf('export function ' + name) : src.indexOf('export const ' + name); assert.ok(i >= 0, name); return src.slice(i, src.indexOf('\n', i)).replace('export ', ''); };
const { pickKind, handfulsLeft, moreWord, freeName } = new Function('LADDER', 'FITS', 'TAME', ['pickKind', 'handfulsLeft', 'moreWord', 'freeName'].map(pure).join('\n') + '\nreturn { pickKind, handfulsLeft, moreWord, freeName };')(LADDER, FITS, TAME);

test('the question for a handful: no harder than the child\'s step, never the same kind twice running, and not always one', () => {
  const o = { name: 'Triceratops', kg: 5480, day: 66, wants: 540 }; for (const grade of [0, 8, 20, 40, 70]) { let last = null; const seen = new Set(); for (let i = 0; i < 60; i++) { const F = factsOf(o, { fed: 6 * (1 + i % 8), feedings: 1 + i % 8, sitting: 6 }, { ate: 6, have: 42 }), k = pickKind(F, grade, last), at = LADDER.find((q) => q[1] === k)[0]; assert.ok(at <= grade, k + ' at ' + grade); assert.ok(FITS[k](F)); if (grade >= 8) assert.notEqual(k, last); last = k; seen.add(k); } if (grade >= 15) assert.ok(seen.size >= 2, grade + ': ' + [...seen]); }
});
test('how many more handfuls: counted down one by one, and never none while it does not trust you', () => {
  for (const needs of [3, 8, 12]) { let t = 0; for (let n = needs; n > 0; n--) { assert.equal(handfulsLeft(t, needs), n); t += 1 / needs; } assert.equal(handfulsLeft(1, needs), 0); } assert.equal(handfulsLeft(0.99, 8), 1); assert.equal(moreWord(1), '1 more handful'); assert.equal(moreWord(2), '2 more handfuls');
});
test('a name is offered by itself, never one that another of yours has', () => { const used = []; for (let i = 0; i < TAME.names.length + 3; i++) { const n = freeName(used, i * 7); assert.ok(!used.includes(n), n); assert.equal(cleanName(n), n); used.push(n); } assert.equal(new Set(TAME.names).size, TAME.names.length); assert.ok(TAME.names.every((n) => n.length <= TAME.longest)); });
