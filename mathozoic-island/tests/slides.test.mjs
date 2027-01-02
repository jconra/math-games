// The slides' order and rules (src/deck.js, src/slides.js), what the last one waits for, and how little is asked for before the first picture.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeDeck, SHARE } from '../src/deck.js';
import { SLIDES, BACK } from '../src/slides.js';
import { STAGE } from '../src/stage.js';
import { first, fresh } from '../tools/first.mjs';
const had = { math: true, scare: 'adventure' }, deck = (o = {}) => makeDeck({ slides: SLIDES, had, ...o });

test('few slides: what the test is, then who you are and who goes with you, so that the people are there by then; and the one that waits last. None about the math, or how risky it is', () => {
  assert.deepEqual(SLIDES.map((s) => s.id), ['title', 'plan', 'you', 'partner', 'ready']); assert.equal(SLIDES[2].picks, 'me'); assert.equal(SLIDES[3].picks, 'partner'); assert.ok(SLIDES.at(-1).waits); assert.equal(SLIDES.filter((s) => s.waits).length, 1);
  assert.deepEqual(SLIDES.filter((s) => s.sets), []); assert.ok(!/math/i.test(JSON.stringify(SLIDES)));
});
test('a saved game has one slide to choose on, Continue lit, and goes by itself from the next once it can', () => {
  assert.equal(BACK.length, 2); assert.equal(BACK[0].big, 'Welcome back'); assert.deepEqual(BACK[0].choices.map((c) => c.big), ['Continue', 'New game']); assert.ok(BACK[1].waits && BACK[1].goes); const D = makeDeck({ slides: BACK, had: { go: 'on' } }); assert.equal(D.lit, 0); assert.equal(D.canBack, false); D.next(); assert.ok(D.last); assert.equal(D.next(), false); D.done(); assert.equal(D.next(), 'left');
});
test('no slide has a single button to press, and none says what goes wrong', () => {
  for (const s of SLIDES) if (s.choices) assert.ok(s.choices.length > 1, s.id); assert.ok(!/fail|jungle|island|dark|wrong/i.test(JSON.stringify(SLIDES))); assert.ok(!/dino|raptor|rex/i.test(JSON.stringify(SLIDES)));
});
test('every press does something: on, back, a choice taken goes on by itself', () => {
  const three = { id: 'three', sets: 'scare', choices: ['friendly', 'adventure', 'scary'].map((value) => ({ value })) }, D = deck({ slides: [...SLIDES.slice(0, 2), three, ...SLIDES.slice(2)] }); assert.equal(deck().chosen.scare, 'adventure'); assert.equal(D.back(), false); for (const id of ['plan', 'three']) { assert.equal(D.next(), true); assert.equal(D.slide.id, id); }
  assert.equal(D.lit, 1); assert.equal(D.pick(2), true); assert.equal(D.chosen.scare, 'scary'); assert.equal(D.slide.id, 'you'); D.back(); assert.equal(D.lit, 2); assert.ok(D.point(0)); assert.equal(D.point(0), false); D.fix('scare'); assert.equal(D.point(1), false); D.next(); assert.equal(D.slide.id, 'you'); D.next(); D.next(); assert.ok(D.last);
});
test('the last slide is not left before everything is made, and then on one press', () => {
  const D = deck(); while (!D.last) D.next(); assert.equal(D.next(), false); assert.ok(!D.left); D.mark('warm'); assert.equal(D.next(), false); D.done(); assert.equal(D.share, 1); assert.equal(D.next(), 'left'); assert.ok(D.left); assert.equal(D.next(), false); assert.equal(D.back(), false);
});
test('how far it is only ever goes up, and is not all of it until all is made', () => {
  const D = deck(); let was = 0; for (const k of Object.keys(SHARE)) { D.mark(k); assert.ok(D.share >= was, k); was = D.share; } D.mark('land'); assert.equal(D.share, was); assert.ok(was < 1); D.mark('nothing of the kind'); assert.equal(D.share, was);
});
test('the way back to the people is open until the last slide is left, everything made or not; somebody else picked then is a moment\'s work more (without the people, two who are made stand)', () => {
  const D = deck(); while (!D.last) D.next(); assert.ok(D.canBack); D.done(); assert.ok(D.canBack && D.back()); assert.equal(D.slide.id, 'partner'); assert.ok(D.back()); assert.equal(D.slide.id, 'you'); D.next(); D.next(); D.undone(); assert.equal(D.ready, false); assert.equal(D.next(), false); assert.ok(D.share < 1 && D.share > 0.9); D.done(); assert.equal(D.next(), 'left'); assert.equal(D.back(), false);
  const E = deck(); while (!E.last) E.next(); E.fix('me'); E.fix('partner'); assert.equal(E.canBack, false); assert.equal(E.back(), false); assert.ok(E.last);
});
test('without the slides the stage does nothing at all', async () => {
  assert.equal(STAGE.on, false); assert.equal(STAGE.renderer, null); assert.equal(STAGE.glide(0.1, {}), false); assert.equal(STAGE.math(), null); STAGE.mark('lab'); STAGE.ready(() => assert.fail()); assert.equal(STAGE.table, null); assert.equal(await STAGE.chosen(), null);
});
test('the first picture needs little: none of the island, of the rest of the lab, of the people, and not the kit\'s catalogue', () => {
  const F = first(); for (const f of F.files) assert.ok(!/ecosystem-rt|catalog\.js|\/crew|labs\/wormhole\/lab\.js|labs\/dino\/island\.js|src\/main\.js/.test(f), f);
  assert.ok(F.files.length <= 60, F.files.length + ' files'); assert.ok(F.bytes < 700e3, Math.round(F.bytes / 1000) + ' KB of code');
  const start = readFileSync(new URL('../src/start.js', import.meta.url), 'utf8'); assert.ok(start.indexOf("took('shown')") < start.lastIndexOf("import('./main.js")); assert.ok(start.indexOf("took('shown')") < start.lastIndexOf("import('./table.js")); assert.match(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /src="src\/start\.js\?v=\d+"/);
});
test('index.html has the rest of the code in one list, asked for together after the first picture; nothing twice', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'), has = JSON.parse(/<script type="application\/json" id="rest">(.*?)<\/script>/.exec(html)[1]), start = readFileSync(new URL('../src/start.js', import.meta.url), 'utf8');
  for (const f of ['src/main.js', 'src/table.js', 'src/sounds.js', '../labs/dino/island.js', '../labs/wormhole/lab.js', '../pi-nebula/kit/crew.js']) assert.ok(has.some((q) => q.split('?')[0] === f), f); assert.equal(new Set(has.map((q) => q.split('?')[0])).size, has.length);
  for (const f of first().files) assert.ok(!has.some((q) => 'mathozoic-island/' + q.split('?')[0] === f), f); assert.ok(start.indexOf("$('rest')") > 0 && start.indexOf("$('rest')") < start.lastIndexOf("import('./main.js"));
});
test('index.html names every file the first picture needs, with its number (node mathozoic-island/tools/tags.mjs writes it there)', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8'); assert.equal(fresh(html), html); assert.ok(html.indexOf('importmap') < html.indexOf('modulepreload'), 'a browser takes no import map once a script has been asked for');
});

test('the number on the last slide goes on between one step and the next, at this machine\'s own pace, and never says a step is done before it is', () => {
  const D = deck(), all = [...new Set(Object.values(SHARE))].sort((a, b) => a - b); assert.ok(D.far(3) > 0.05 && D.far(3) < D.far(6) && D.far(600) < SHARE.land); let t = 1, was = D.far(1);
  for (const [k, v] of Object.entries(SHARE)) { D.mark(k, t); assert.ok(D.far(t) >= was); assert.equal(+D.far(t).toFixed(6), v); const next = all.find((x) => x > v) ?? 1; for (let i = 0; i < 400; i++) { const f = D.far(t + i / 10); assert.ok(f >= was && f < next, k); was = f; } t += 2; }
  // (twice as slow a machine: half as fast)
  const a = deck(), b = deck(); a.mark('land', 6); b.mark('land', 12); assert.ok(a.far(6.5) - 0.3 > 1.9 * (b.far(12.5) - 0.3)); D.done(); assert.equal(D.far(1), 1);
});
test('nothing outside is drawn before the land is there: a new game waits for it as a saved one does (on a slow line the lab, the people and the pack are ready first)', () => {
  const main = readFileSync(new URL('../src/main.js', import.meta.url), 'utf8'), a = main.indexOf('await leaves; await islandComing;'), b = main.indexOf('await lab.warmSoon(first'), c = main.indexOf('isle.nearFor('); assert.ok(a > 0 && b > a, 'waited for, then drawn'); assert.ok(c > 0, 'the light asks the island');
  assert.doesNotMatch(main.slice(a, b), /if \(OVER\) await islandComing/);
});
