// How scary it is (src/scare.js): the day that stays when it is Friendly; the briefing's three choices (src/slides.js) and what the save keeps of them.
import test from 'node:test'; import assert from 'node:assert/strict'; import { shownHour, DAY } from '../src/scare.js'; import { SLIDES } from '../src/slides.js'; import { RULES } from '../src/rules.js'; import { SCARES } from '../src/save.js'; import { ANIMALS } from '../src/risksigns.js'; import { STAGE } from '../src/stage.js';
test('Friendly: always day, never a jump of the sun, and no faster than the sun goes; the others have the hour itself', () => {
  let was = null; for (let i = 0; i <= 480; i++) { const h = (i / 10) % 24, s = shownHour('friendly', h); assert.ok(s >= 7.9 && s <= 16.1, `${h}: ${s}`); if (was != null) assert.ok(Math.abs(s - was) < 0.11, `${h}: from ${was} to ${s}`); was = s; for (const k of ['adventure', 'scary', null]) assert.equal(shownHour(k, h), h); }
  assert.equal(shownHour('friendly', DAY.from), 8);
});
test('the briefing has the three the save knows, each with a sign of its own and at most seven words; one of them is chosen to begin with', () => {
  const S = SLIDES.find((s) => s.sets === 'scare'); assert.deepEqual(S.choices.map((c) => c.value), SCARES); assert.ok(SCARES.includes(RULES.scare)); assert.equal(new Set(S.choices.map((c) => c.sign)).size, 3); for (const c of S.choices) assert.ok(c.small.join(' ').split(' ').length <= 7, c.big); assert.equal(STAGE.scare(), null);
  for (const [k, v] of Object.entries(ANIMALS)) { const n = v.split(' ').map(Number); assert.ok(n.length % 2 === 0 && n.every(Number.isFinite), k); const X = n.filter((_, i) => i % 2 === 0); assert.ok(Math.min(...X) >= 0 && Math.max(...X) <= 200); }
});
// (the long work of the island, done in pieces, waits while a page's picture is wanted for something else: labs/dino/steps.js)
test('work in pieces stands still while the page says so, and goes on after', async () => {
  const { WAITS, gently } = await import('../../labs/dino/steps.js'); let done = 0, busy = true; WAITS.while = () => busy; function* work() { for (let i = 0; i < 5; i++) { done++; yield; } return done; }
  const all = gently(work(), { ms: 0 }); await new Promise((r) => setTimeout(r, 160)); const stood = done; assert.ok(stood < 5, 'it went on: ' + stood); await new Promise((r) => setTimeout(r, 160)); assert.equal(done, stood); busy = false; assert.equal(await all, 5); WAITS.while = null;
});
// (a partner changed on the last slide: the map writes their name anew on every look, so it has to keep the new one: map.js says(), named())
test('the map keeps a changed partner\'s name', async () => {
  const src = (await import('node:fs')).readFileSync(new URL('../src/map.js', import.meta.url), 'utf8'); assert.match(src, /named: \(t\) => \{ name = t;/);
});
