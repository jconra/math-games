// A page of light that is fitted to the screen must be drawn at its own size inside that: a panel (labs/holo-ui/holo.js) is a 500th of it unless told, and then the page is up, takes every press, and nobody sees it.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
const read = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
test('the pages that hang before your eyes are as big as they are fitted to be', () => {
  assert.match(read('../labs/holo-ui/holo.js'), /constructor\(\{ w, h, draw, s = 0\.002/, 'a panel is small unless told');
  for (const f of ['lightpage', 'tamepage', 'setpage']) { const t = read(`src/${f}.js`), made = t.split('\n').find((l) => /new Panel\(\{ w: 10, h: 10/.test(l)); assert.ok(made, f + ' makes its panel'); assert.match(t, /root\.scale\.setScalar\(s\)/, f + ' is fitted'); assert.ok(/new Panel\(\{ w: 10, h: 10, s: 1\b/.test(made) || /\b[NP]\.group\.scale\.setScalar\(1\)/.test(t), f + ' would be drawn 500 times too small'); }
});
