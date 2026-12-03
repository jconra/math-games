// tests for Pi Nebula's side of the feedback (src/feedback.js; the module itself is Mathwood's, tested there:
// mathwood-valley/tests/feedback.test.mjs and feedbackgame.test.mjs): what the confusing-question form sends about a
// card, the thumbs chip's words for every job and run, the page's game and version tag, the Grown-ups corner's line.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cardInfo, jobWords, runId, JOB_WORDS, SHARE_INTRO, THANKS, LOOK_CLASS, NO_NAMES } from '../src/feedback.js';
import { rateWords } from '../../mathwood-valley/src/ui/flag.js';
import { pageGame, tagOf } from '../../shared/gametag.js';
import { MISSIONS } from '../src/missions.js';
import * as E from '../src/jobs/engine.js';
import { JOB as galley } from '../src/jobs/galley.js';
import { JOB as medical } from '../src/jobs/medical.js';
import { JOB as smelter } from '../src/jobs/smelter.js';
import { JOB as crane } from '../src/jobs/crane.js';
import { JOB as arena } from '../src/jobs/arena.js';
import { JOB as dock } from '../src/jobs/dock.js';
import { JOB as cargo } from '../src/jobs/cargo.js';
import { JOB as antenna } from '../src/jobs/antenna.js';

const seeded = (s = 7) => () => ((s = (s * 16807) % 2147483647) / 2147483647);

test('a card as the confusing-question form sends it: what was asked, the choices, what was picked, the right answer, the kind of math, the level', () => {
  const crew = { name: 'Rig', credits: 0 };
  const q = E.deal(crew, galley, { rand: seeded(3) });
  const o = q.order, lv = E.level(crew, galley);
  const wrong = o.coins.findIndex((c) => !c.good), right = o.coins.findIndex((c) => c.good);
  E.answer(crew, galley, q, wrong, { ms: 4000 });
  const a = cardInfo(q, galley, lv);
  assert.equal(a.job, 'galley');
  assert.equal(a.text, `${o.story} ${o.ask}`);
  assert.deepEqual(a.choices, o.coins.map((c) => c.label));
  assert.deepEqual(a.picked, [o.coins[wrong].label]);
  assert.equal(a.right, o.coins[right].label);
  assert.equal(a.strand, o.own.strand); assert.equal(a.pct, o.own.at);
  assert.equal(a.step, `Level ${lv.i + 1} of ${lv.n}: ${lv.title}`);
  E.answer(crew, galley, q, right, { ms: 3000 });
  assert.deepEqual(cardInfo(q, galley, lv).picked, [o.coins[wrong].label, o.coins[right].label], 'answered: the right one last');
  // no names in it: the crew member is never named (the story's people are the station's own)
  assert.ok(!JSON.stringify(cardInfo(q, galley, lv)).includes('Rig'));
});

test('a pay slip sends its rows as the question; a card with no level of its own (the share of a run) says so; a tip goes as the hint', () => {
  const q = { job: 'smelter', level: { id: 'payout' }, picked: new Set(), done: false, order: { lines: [['Ore', '3 cans'], ['Price', '?']], ask: 'What is it worth?',
    coins: [{ big: '300', small: 'credits', label: '300 credits', good: true }, { rows: [['Iron', 2], ['Nickel', 1]], good: false }], own: { strand: 'money', at: 55 }, tip: 'Tip: 1/8 of 1000 is 125.' } };
  const a = cardInfo(q, smelter, null);
  assert.equal(a.text, 'Ore: 3 cans; Price: ? What is it worth?');
  assert.deepEqual(a.choices, ['300 credits', 'Iron 2, Nickel 1']);
  assert.equal(a.step, 'payout');
  assert.equal(a.hint, 'Tip: 1/8 of 1000 is 125.');
  assert.equal(cardInfo(null, galley), null);
});

test("the thumbs chip has words for every station job and every run; in this game's look and thanks", () => {
  const jobs = [galley, medical, smelter, crane, arena, dock, cargo, antenna];
  // (the station's jobs as jobs/index.js lists them: a job added there needs its words here)
  const listed = /export const JOBS = \[([^\]]+)\]/.exec(readFileSync(new URL('../src/jobs/index.js', import.meta.url), 'utf8'))[1].split(',').map((s) => s.trim());
  assert.deepEqual(listed, ['galley', 'medical', 'smelter', 'crane', 'arena', 'dock', 'cargo', 'antenna']);
  const W = jobWords(MISSIONS);
  for (const j of jobs) assert.ok(W[j.id] && W[j.id] === JOB_WORDS[j.id], j.id);
  assert.equal(W[runId('mining')], 'the mining run');
  assert.equal(W[runId('rescue')], 'the rescue run');
  assert.equal(W[runId('explore')], 'the exploring run');
  assert.equal(W[runId('supply')], 'the supply run');
  for (const id of Object.keys(MISSIONS)) assert.ok(W[runId(id)], id);
  // (the module puts this game's words and look on Mathwood's chip as it loads)
  assert.deepEqual(rateWords('galley'), { ask: 'Did you like the galley kitchen?', label: 'Rate the galley kitchen', thanks: THANKS });
  assert.equal(rateWords('roundup').ask, 'Did you like that job?', 'never a Mathwood job');
  assert.equal(LOOK_CLASS, 'pnfb');
  assert.equal(NO_NAMES, "Please don't put names in here.");
});

test("the page says Pi Nebula and its own build: game 'pi-nebula', version tag 'pi-nebula-v<N>'", () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const src = /<script type="module" src="(src\/main\.js\?v=\d+)">/.exec(html)[1];
  const doc = { querySelector: () => ({ src: `https://math-games.jconra.com/pi-nebula/${src}`, getAttribute: () => src }) };
  const g = pageGame(doc);
  assert.equal(g.game, 'pi-nebula');
  assert.equal(tagOf(g.game, g.build), 'pi-nebula-v' + /v=(\d+)/.exec(src)[1]);
});

test("the Grown-ups corner no longer says nothing is sent, and says what is and where it is switched off", () => {
  assert.ok(!/nothing is sent/i.test(SHARE_INTRO));
  assert.match(SHARE_INTRO, /no personal data is sent/);
  assert.match(SHARE_INTRO, /never names/);
  assert.match(SHARE_INTRO, /switched off under Tell us/);
  const title = readFileSync(new URL('../src/ui/title.js', import.meta.url), 'utf8');
  assert.match(title, /grownIntro: SHARE_INTRO/);
  assert.ok(!/nothing is sent anywhere/.test(title));
});
