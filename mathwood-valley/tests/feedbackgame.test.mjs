// tests for which game a post comes from (shared/gametag.js, read by src/feedback.js), and for the pieces moved so Pi
// Nebula can use this game's feedback module as it is: the answers' hook (F.recorded, which was main.js's own lines),
// the build read from the page, and the thumbs chip's words (src/ui/flag.js: Mathwood's unless another game hands its
// own). Mathwood's own behaviour is checked to be exactly as before, save the game's name now on every post.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GAMES, HOME_GAME, gameOf, buildOf, tagOf, pageGame } from '../../shared/gametag.js';
import { makeFeedback } from '../src/feedback.js';
import { rateWords, useLook, JOB_WORDS, notSent, NOT_SENT } from '../src/ui/flag.js';

const store = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k) }; };
function fetcher() {
  const calls = [];
  const f = (url, o) => { calls.push({ url, o, body: JSON.parse(o.body) }); return Promise.resolve({ ok: true, status: 200 }); };
  f.calls = calls;
  return f;
}
// a page with its main script, as the browser has it: the address as written, and as resolved
const page = (written, resolved) => ({ querySelector: (q) => (q === 'script[src*="main.js"]' ? { src: resolved, getAttribute: (k) => (k === 'src' ? written : null) } : null) });

test('the games: each page and lab says its own game; anything else is Mathwood\'s', () => {
  assert.deepEqual(GAMES.map((g) => g.id), ['mathwood', 'pi-nebula', 'mathozoic-island']);
  assert.equal(gameOf('https://math-games.jconra.com/pi-nebula/src/main.js?v=111'), 'pi-nebula');
  assert.equal(gameOf('http://127.0.0.1:8985/pi-nebula/labs/planet/main.js?v=33'), 'pi-nebula');
  assert.equal(gameOf('https://math-games.jconra.com/mathwood-valley/src/main.js?v=81'), 'mathwood');
  assert.equal(gameOf('http://127.0.0.1:8997/mathwood-valley/labs/windmill/main.js?v=29'), 'mathwood');
  assert.equal(gameOf('https://someone.itch.io/build/src/main.js?v=5'), HOME_GAME);
  assert.equal(gameOf('https://x.example/a.js?from=/pi-nebula/'), 'mathwood', 'the query is not the folder');
  assert.equal(gameOf(''), 'mathwood');
});

test("the build: read from the page's main.js?v=N as Mathwood always read it", () => {
  // (the lines that were in feedback.js before, for the same addresses)
  const old = (src) => { const m = /[?&]v=([\w.-]+)/.exec(src); return m ? 'v' + m[1] : 'dev'; };
  for (const src of ['src/main.js?v=81', 'main.js?v=29', 'src/main.js?v=1.2-b', 'src/main.js', 'src/main.js?x=1&v=7']) assert.equal(buildOf(src), old(src), src);
  assert.deepEqual(pageGame(page('src/main.js?v=81', 'https://math-games.jconra.com/mathwood-valley/src/main.js?v=81')), { game: 'mathwood', build: 'v81' });
  assert.deepEqual(pageGame(page('src/main.js?v=111', 'https://math-games.jconra.com/pi-nebula/src/main.js?v=111')), { game: 'pi-nebula', build: 'v111' });
  assert.deepEqual(pageGame(null), { game: 'mathwood', build: 'dev' });
  assert.deepEqual(pageGame({ querySelector: () => null }), { game: 'mathwood', build: 'dev' });
  // (a lab that loads its main.js from a line of script: its own address says which game)
  assert.deepEqual(pageGame({ querySelector: () => null, URL: 'https://math-games.jconra.com/pi-nebula/labs/engineering/' }), { game: 'pi-nebula', build: 'dev' });
  assert.deepEqual(pageGame({ querySelector: () => null, URL: 'https://math-games.jconra.com/mathwood-valley/labs/practice/' }), { game: 'mathwood', build: 'dev' });
  assert.equal(tagOf('pi-nebula', 'v111'), 'pi-nebula-v111');
  assert.equal(tagOf('mathwood', 'v81'), 'mathwood-v81');
  assert.ok(tagOf('pi-nebula', 'v' + '9'.repeat(60)).length <= 40, 'the server keeps 40 characters of it');
});

test('every post says which game sent it: in its data and its version tag, every kind', async () => {
  for (const game of ['pi-nebula', 'mathwood']) {
    const f = fetcher(), F = makeFeedback({ storage: store(), host: '127.0.0.1', fetch: f, version: 'v111', game });
    F.context = () => ({ rider: 2, tier: 'high', job: 'galley' });
    for (const kind of ['tell', 'rate', 'question', 'note']) F.send(kind, { text: 'x' });
    F.event('session', { device: 'computer' }); F.flush();
    assert.equal(f.calls.length, 5);
    for (const c of f.calls) {
      assert.equal(c.body.data.game, game, c.body.kind);
      assert.equal(c.body.ver, `${game}-v111`, c.body.kind);
    }
    assert.deepEqual(f.calls[0].body.data, { game, rider: 2, tier: 'high', text: 'x' });
    assert.equal(F.game, game); assert.equal(F.state().game, game); assert.equal(F.state().ver, `${game}-v111`);
  }
});

test('no game given (as before): the posts exactly as they were', () => {
  const f = fetcher(), F = makeFeedback({ storage: store(), host: '127.0.0.1', fetch: f, version: 'v81' });
  F.context = () => ({ rider: 1, tier: 'gaming' });
  F.send('rate', { job: 'roundup', up: true }); F.event('fps', { fps: 60 }); F.flush();
  assert.equal(F.game, null);
  assert.deepEqual(f.calls[0].body.data, { rider: 1, tier: 'gaming', job: 'roundup', up: true });
  assert.equal(f.calls[0].body.ver, 'v81');
  assert.ok(!('game' in f.calls[1].body.data));
  assert.equal(f.calls[1].body.ver, 'v81');
});

test("the answers' hook (F.recorded) queues exactly what Mathwood's main.js did with each recorded answer", () => {
  // (the lines that were in mathwood-valley/src/main.js's onRecord before they moved into the module)
  const old = (FB, list, out, opts) => list.forEach((x, i) => { const r = out[x.strand] || {}; FB.answered({ strand: x.strand, at: x.at ?? r.before, right: !!opts.right, ms: i === 0 && opts.sitDown ? opts.ms : null,
    level: r.level, before: r.before, placed: r.placed, justPlaced: r.justPlaced, also: i > 0 }); });
  const answers = [
    [[{ strand: 'mul', at: 42 }], { mul: { level: 41, before: 40 } }, { right: true, sitDown: true, ms: 2310 }],
    [[{ strand: 'words', at: 30 }, { strand: 'mul', at: 44, weight: 0.5 }], { words: { level: 29, before: 31 }, mul: { level: 39.5, before: 41 } }, { right: false, sitDown: true, ms: 5000 }],
    [[{ strand: 'eq' }], { eq: { level: 50, before: 49, placed: true, justPlaced: true } }, { right: true }],
    [[{ strand: 'add', at: 10 }], {}, { right: true, sitDown: false, ms: 900 }],
  ];
  let t = 0;
  const make = () => { const F = makeFeedback({ storage: store(), host: '127.0.0.1', fetch: fetcher(), now: () => t }); F.context = () => ({ job: 'store' }); return F; };
  const A = make(), B = make();
  for (const [list, out, opts] of answers) { A.recorded(list, out, opts); old(B, list, out, opts); t += 700; }
  const strip = (q) => q.map(({ t: _t, ...e }) => e);
  assert.ok(A.queued().length >= 6);
  assert.deepEqual(strip(A.queued()), strip(B.queued()));
  assert.deepEqual(A.recent(), B.recent());
  assert.doesNotThrow(() => { A.recorded(null, null); A.recorded([{ strand: 'mul' }], null); });
});

test("the thumbs chip's words: Mathwood's own unless another game hands its own, and back", () => {
  assert.deepEqual(rateWords('roundup'), { ask: 'Did you like the round-up?', label: 'Rate the round-up', thanks: 'Thanks, partner!' });
  assert.deepEqual(rateWords('windmill'), { ask: `Did you like ${JOB_WORDS.windmill}?`, label: `Rate ${JOB_WORDS.windmill}`, thanks: 'Thanks, partner!' });
  assert.equal(rateWords('nothing-here').ask, 'Did you like that job?');
  useLook({ cls: 'pnfb', jobs: { galley: 'the galley kitchen' }, thanks: 'Thanks!' });
  assert.deepEqual(rateWords('galley'), { ask: 'Did you like the galley kitchen?', label: 'Rate the galley kitchen', thanks: 'Thanks!' });
  assert.equal(rateWords('roundup').ask, 'Did you like that job?', "another game's chip never names Mathwood's jobs");
  useLook(null);
  assert.deepEqual(rateWords('roundup'), { ask: 'Did you like the round-up?', label: 'Rate the round-up', thanks: 'Thanks, partner!' });
});
test('a note that did not go is not thanked for: with no connection it stays in its box, and that is said (both forms, and the card of the other game)', () => {
  const src = (f) => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
  assert.equal(notSent(true), false); assert.equal(notSent(undefined), false, 'nobody said it failed'); assert.match(NOT_SENT, /still here/);
  const help = src('src/ui/helpmenu.js'), i = help.indexOf('if (notSent(went))'), j = help.indexOf("area.value = ''; what.textContent = 'Sent, thank you!'"); assert.ok(i > 0 && j > i, 'asked before the box is emptied'); assert.match(help.slice(i, j), /NOT_SENT[^\n]*return;/);
  const card = src('../pi-nebula/src/jobs/panel.js'), k = card.indexOf('if (!flagReport('), l = card.indexOf("flagArea.value = ''; flagHeld = null;"); assert.ok(k > 0 && l > k); assert.match(card.slice(k, l), /NOT_SENT[^\n]*return;/);
});
