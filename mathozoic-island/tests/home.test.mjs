// THE WAY HOME, its plain half: how far the story has come, what the desk says, what is asked, what is counted. Nothing here has a page.
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { sideOf, sentTo, drawnAgain, lets, giants, callIt, pictureOf, isSea, across, frameOf, before, tidy, stepOf, cleanWords, contentOf, herdOf, tallest, treeSize, welcome, through } from '../src/homeplain.js'; import { HOME } from '../src/rules_home.js'; import { LAB } from '../src/rules_things.js';
import * as SUM from '../src/homesum.js'; import { READY, ANSWER, ALSO, JOBS, GIFTS, LAST, WELCOME, NAMES, STAYING } from '../src/letters.js'; import { has } from '../../labs/holo-ui/type.js'; import { ITEMS } from '../../labs/holo-ui/logic.js?v=9';
const G = [0, 1, 2, 3, 4, 5].map((g) => g * 10), rnd = (seed) => () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

test('the power each thing takes is the rules of the things\' own', () => { assert.equal(HOME.power.message, LAB.message.uses); assert.equal(HOME.power.way, LAB.home.uses); assert.equal(HOME.power.desk, LAB.radio.uses); assert.ok(HOME.power.small < HOME.power.message); });

test('a save made of anything at all can be gone on with', () => {
  for (const bad of [null, undefined, 7, 'x', [], { sent: 'yes', job: 'many', gifts: 'all', name: 5 }, { sent: {}, job: 99, read: true }, { job: 3, read: true }]) { const S = tidy(bad); assert.ok(S.job >= 0 && S.job <= JOBS.length); assert.ok(Array.isArray(S.gifts)); assert.equal(typeof S.name, 'string'); }
  assert.equal(tidy({ job: 3, read: true }).job, 0, 'nobody has asked for anything while nothing was sent'); const S = tidy({ sent: { id: 'ok', text: 'WE ARE OK', day: 4 }, read: true, job: 2, way: true, name: 'Fern Base', stays: true, gifts: ['paint', 3] }), T = tidy(JSON.parse(JSON.stringify(S))); assert.deepEqual(T, S); assert.deepEqual([...S.gifts].sort(), ['ball', 'paint', 'photo'], 'what home has sent by now is there, the picture that was lost with a page shut too');
});

test('the answer comes the next morning, not in the same hour and not in the night', () => {
  const S = tidy({ sent: { id: 'ok', text: 'WE ARE OK', day: 3 } }); assert.equal(stepOf(tidy(null), { day: 3, hour: 9 }), 'quiet'); assert.equal(stepOf(S, { day: 3, hour: 23 }), 'waiting'); assert.equal(stepOf(S, { day: 4, hour: HOME.answers.from - 1 }), 'waiting'); assert.equal(stepOf(S, { day: 4, hour: HOME.answers.from }), 'calling'); assert.equal(stepOf(S, { day: 5, hour: 1 }), 'calling');
  assert.equal(stepOf({ ...S, read: true }, { day: 3, hour: 9 }), 'job', 'read once, it is never waited for again'); assert.equal(stepOf({ ...S, read: true, job: JOBS.length }, { day: 9, hour: 9 }), 'free');
});

// (a child's game played through, 2026-12-27: on Friendly "Listen again in the morning", and no morning came: the sun never sets there and the bed is not offered)
test('where it is always day the answer comes the same day, after a while, and nobody is told to wait for a morning', () => {
  const S = tidy({ sent: { id: 'ok', text: 'WE ARE OK', day: 3, hour: 22.4 } }), at = (day, hour) => stepOf(S, { day, hour, light: true }), page = (light) => contentOf({ page: 'main', step: 'waiting', light, have: 20, sent: S.sent.text, letters: [] }).lines.join(' ');
  assert.equal(at(3, 23), 'waiting'); assert.equal(at(4, 1), 'waiting'); assert.equal(at(4, 2.5), 'calling'); assert.ok(HOME.answers.light * 75 <= 360, 'minutes of play, not half an hour'); assert.doesNotMatch(page(true), /morning|night|tomorrow/); assert.match(page(false), /morning/);
  assert.equal(stepOf(tidy({ sent: { id: 'ok', text: 'WE ARE OK', day: 3 } }), { day: 3, hour: 9, light: true }), 'calling', 'one sent before the hour was kept');
});

test('a message of one\'s own is letters the light can write, and not too long', () => {
  assert.equal(cleanWords('hello mom'), 'HELLO MOM'); assert.equal(cleanWords('  Grüße, José'), 'GRUE, JOSE'.replace('GRUE', cleanWords('Grüße')) ); assert.ok(cleanWords('x'.repeat(80)).length <= HOME.longest); for (const c of cleanWords('We found 3 eggs! <b>&\u{1F995}')) assert.ok(has(c), c); assert.equal(cleanWords('\u{1F995}'), '');
  for (const r of [...READY.map((q) => q.text), ...JOBS.map((j) => j.word)]) { assert.equal(cleanWords(r), r); }
});

test('every slide is short enough for a child of six, and says nothing it cannot fill in', () => {
  const all = [...ANSWER.filter((s) => !s.also), ...Object.values(ALSO), ...JOBS.flatMap((j) => [j.ask, j.thanks]), ...LAST, ...WELCOME, ...STAYING]; for (const s of all) { assert.ok(s.big.length <= 26, s.big); assert.ok((s.lines || []).length <= 2); for (const l of s.lines || []) assert.ok(l.length <= 46, l); assert.ok((s.more || '').length <= 62, s.more); for (const m of [s.big, ...(s.lines || []), s.more || ''].join(' ').matchAll(/\{(\w+)\}/g)) assert.ok(['me', 'mate', 'base', 'days', 'way'].includes(m[1]), m[1]); }
  for (const r of READY) assert.ok(ALSO[r.id]); assert.ok(ALSO.own); assert.equal(new Set(JOBS.map((j) => j.gift)).size, JOBS.length); for (const j of JOBS) { assert.ok(GIFTS[j.gift]); assert.ok(j.does && j.there); } for (const n of NAMES) assert.ok(n.length <= HOME.nameLongest);
});

test('the desk\'s page: what can be done is offered, what cannot is not; never one choice only', () => {
  const at = (o) => contentOf({ page: 'main', have: 0, letters: [], ...o }); let C = at({ step: 'quiet', have: 14 }); assert.equal(C.options.length, 0); assert.deepEqual(C.nums.map((n) => n.n), [20, 14, 6]); C = at({ step: 'quiet', have: 20 }); assert.equal(C.options.length, READY.length + 1); assert.equal(C.nums.length, 2);
  C = at({ step: 'job', job: 'trex', have: 30, ready: false }); assert.ok(!C.options.some((o) => o.id === 'send')); C = at({ step: 'job', job: 'trex', have: 4, ready: true }); assert.ok(C.options.find((o) => o.id === 'send').off, 'not without the power'); C = at({ step: 'job', job: 'trex', have: 5, ready: true }); assert.ok(!C.options.find((o) => o.id === 'send').off);
  C = contentOf({ page: 'way', have: 49, letters: [] }); assert.ok(C.options.find((o) => o.id === 'open').off); assert.ok(!C.options.find((o) => o.id === 'stay').off, 'staying takes no power'); C = contentOf({ page: 'way', have: 50, letters: [] }); assert.ok(!C.options.find((o) => o.id === 'open').off);
  for (const step of ['quiet', 'waiting', 'job', 'free']) for (const page of ['main', 'way', 'letters', 'names']) for (const have of [0, 5, 20, 60]) for (const wayOpen of [false, true]) { const c = contentOf({ page, step, have, wayOpen, job: 'leaf', ready: true, sent: 'HI', name: '', letters: [{ id: 'first', text: 'a' }] }); assert.notEqual(c.options.length, 1, page + ' ' + step); }
});

test('the questions: right among the answers, no two alike, at every step, and the numbers are the world\'s', () => {
  for (const g of G) for (let s = 1; s < 40; s++) {
    const r = rnd(s * 97), qs = [SUM.more({ have: 14, need: 20, grade: g }, r), SUM.more({ have: 1, need: 20, grade: g }, r), SUM.left({ have: 26, need: 20, grade: g }, r), SUM.left({ have: 20, need: 20, grade: g }, r), SUM.way({ have: 50, need: 50, grade: g }, r), SUM.way({ have: 88, need: 50, grade: g }, r), SUM.job('trex', { long: 11.4 }, g, r), SUM.job('stone', { n: 3, lb: ITEMS.stone.lb }, g, r), SUM.job('leaf', { tall: 31 }, g, r), SUM.job('sea', { high: 12 }, g, r), SUM.job('herd', { n: 7, name: 'Triceratops' }, g, r)];
    for (const q of qs) { assert.ok(q && q.answers.includes(q.right), JSON.stringify(q)); assert.equal(new Set(q.answers).size, q.answers.length, JSON.stringify(q)); assert.ok(q.answers.length >= 3); for (const a of q.answers) assert.ok(Number.isFinite(+String(a).replace(/[^\d.-]/g, '')) && +String(a).replace(/[^\d.-]/g, '') >= 0, JSON.stringify(q)); assert.ok(!/undefined|NaN|\{/.test(JSON.stringify([q.lines, q.title]))); }
  }
  assert.equal(+SUM.more({ have: 14, need: 20, grade: 10 }, rnd(3)).right, 6);
});

test('a herd is three or more of one kind, together, and none of them a hunter', () => {
  const a = (kind, name, x, z = 0) => ({ kind, name, x, z, air: 0 }); assert.equal(herdOf([a('horned', 'Triceratops', 0), a('horned', 'Triceratops', 5)]), null); assert.equal(herdOf([a('raptor', 'Deinonychus', 0), a('raptor', 'Deinonychus', 2), a('raptor', 'Deinonychus', 4)]), null);
  const h = herdOf([a('horned', 'Triceratops', 0), a('horned', 'Triceratops', 5), a('horned', 'Triceratops', 9), a('horned', 'Triceratops', 400), a('runner', 'Gallimimus', 1)]); assert.equal(h.name, 'Triceratops'); assert.equal(h.list.length, 3);
});

test('the tallest tree is one that can be walked to: not in the yard, not too far', () => { const t = (id, x, height) => ({ id, x, z: 0, height, kind: 'tall' }); assert.equal(tallest([t(1, 10, 40), t(2, 60, 25), t(3, 90, 31), t(4, 900, 60)], { x: 0, z: 0 }).id, 3); assert.equal(tallest([t(3, 90, 31), t(2, 60, 25)], { x: 0, z: 0 }, (q) => q.id !== 3).id, 2); });

test('the tree from home grows a little every day and is then grown', () => { let was = 0; for (let d = 0; d <= HOME.gifts.tree.days; d++) { const s = treeSize(d); assert.ok(s > was); was = s; } assert.equal(was, 1); assert.equal(treeSize(500), 1); assert.ok(treeSize(-3) > 0); });

test('at home: how many days it was, your animals by their names, and nothing said of what there is not', () => { assert.ok(welcome({ days: 1 }).some((s) => s.big.startsWith('1 day '))); const all = welcome({ days: 12, pets: ['Rex', 'Pip'], picture: true }); assert.ok(all.some((s) => s.big.startsWith('12 days'))); assert.deepEqual(all.find((s) => s.id === 'pets').lines, ['Rex', 'Pip']); assert.ok(all.some((s) => s.picture)); const few = welcome({ days: 3 }); assert.ok(!few.some((s) => s.id === 'pets' || s.id === 'built')); assert.ok(/stays open/.test(few.at(-1).big), 'the choice is there both ways'); });

test('one goes through the skin only from the side one is on', () => { assert.ok(through([2, -12.7], [2, -12.3], -12.5, 1)); assert.ok(!through([2, -12.3], [2, -12.7], -12.5, 1)); assert.ok(through([2, -12.3], [2, -12.7], -12.5, -1)); assert.ok(!through([9, -12.7], [9, -12.3], -12.5, 1), 'not beside the room'); });

test('the machine runs small: never as far as the experiment\'s flash, whoever asks', () => {
  for (const k of [HOME.crack.most, HOME.theirs.most, HOME.way.most]) assert.ok(k > 0 && k < 0.95, String(k)); assert.ok(HOME.theirs.most < HOME.crack.most && HOME.crack.most < HOME.way.most, 'what comes from home lights the least, the way home the most');
  const lab = readFileSync(new URL('../../labs/wormhole/lab.js', import.meta.url), 'utf8'), m = lab.match(/crack\(k = null[^\n]*Math\.min\(([\d.]+), k\)/); assert.ok(m && +m[1] < 1, 'lab.crack holds it short of the flash itself');
});

test('what is kept of a picture is small enough for the save', () => { const S = tidy({ base: 'x'.repeat(1e6), pic: 'y'.repeat(1e6) }); assert.ok(S.base.length + S.pic.length <= 100000); assert.equal(tidy({ base: 5 }).base, ''); });

test('the view stays on your own side of the skin: at home it never goes back into the ball, on the island never out of it, and where there is room nothing holds it', () => {
  const c = [0, 3.5, 0], r = 13, far = (p) => Math.hypot(p[0] - c[0], p[1] - c[1], p[2] - c[2]), at = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
  for (let x = -5; x <= 5; x += 0.5) for (let back = 0.5; back <= 4; back += 0.5) {
    const z = -Math.sqrt(r * r - x * x - (1.6 - 3.5) ** 2), home = [x, 1.6, z - 0.9], isle = [x, 1.6, z + 0.9];
    const h = at(home, [x, 1.9, home[2] + back], sideOf(home, [x, 1.9, home[2] + back], c, r, -1, 0.25)), i = at(isle, [x, 1.9, isle[2] - back], sideOf(isle, [x, 1.9, isle[2] - back], c, r, 1, 0.25));
    assert.ok(far(h) >= r + 0.249, `home ${x} ${back}: ${far(h)}`); assert.ok(far(i) <= r - 0.249, `island ${x} ${back}: ${far(i)}`);
  }
  assert.equal(sideOf([0, 1.6, -16], [0, 1.9, -18], c, r, -1, 0.25), 1); assert.equal(sideOf([0, 1.6, -9], [0, 1.9, -7], c, r, 1, 0.25), 1); assert.equal(sideOf([2, 1.6, -11], [2, 1.6, -11], c, r, 1, 0.25), 1);
});

test('what home asks for and what it sent is used where it is: only the desk opens the desk\'s page', () => {
  const src = readFileSync(new URL('../src/home.js', import.meta.url), 'utf8'), use = src.slice(src.indexOf('  function use(t) {'), src.indexOf('// ── words of your own ──')), first = use.split('\n')[1]; assert.match(first, /t\.job \|\| t\.gift\) return jobs\.use\(t\)/); assert.ok(use.indexOf('jobs.use(t)') < use.indexOf('page()'), 'before anything of the desk');
  // (and every kind of thing the jobs and the gifts put before you says which of the two it is)
  for (const f of ['homejobs.js', 'homegifts.js']) for (const m of readFileSync(new URL('../src/' + f, import.meta.url), 'utf8').matchAll(/out\.push\(\{([^}]*)\}/g)) assert.match(m[1], /\b(job|gift): /, f);
});

test('a phone turned at the desk: only what is up is drawn again, and nothing over a question or while the machine runs', () => {
  assert.deepEqual(['slides', 'page', 'ask', 'crack', 'way', undefined].map(drawnAgain), ['slide', 'page', null, null, null, null]);
  const src = readFileSync(new URL('../src/home.js', import.meta.url), 'utf8'), over = src.slice(src.indexOf('const over = () =>'), src.indexOf('let face = null')); assert.match(over, /drawnAgain\(J\?\.kind\)/); assert.ok(!/was\.(slide|content)/.test(over), 'by what is up, not by what the last page still remembers');
});

test('a page shut in the middle of it loses nothing: the picture, each thing they sent, the message, the name board', () => {
  const S = tidy({ sent: { id: 'ok', text: 'WE ARE OK', day: 2 }, read: true, job: 0, gifts: [] }); assert.deepEqual(S.gifts, ['photo']); assert.deepEqual(sentTo({ read: false, job: 0, gifts: [] }), []); assert.deepEqual(sentTo({ read: true, job: 5, gifts: ['ball'] }).sort(), ['photo', ...JOBS.map((j) => j.gift)].sort());
  const src = readFileSync(new URL('../src/home.js', import.meta.url), 'utf8'), say = src.slice(src.indexOf('const say = '), src.indexOf('function named')), read = src.slice(src.indexOf('read = () => {'), src.indexOf('again = (id)')), rise = src.slice(src.indexOf('function rise()'), src.indexOf('function page('));
  assert.ok(say.indexOf('send(id, text)') < say.indexOf('crack('), 'the message is written down before it flies'); assert.ok(read.indexOf('sentTo(S)') > 0 && read.indexOf('sentTo(S)') < read.indexOf('G.saved()'), 'the picture is written down with the answer read'); assert.match(rise, /S\.stays && !jobs\.gifts\.made\.board/);
});

test('the machine that ran as the page was shut does not go on taking power', async () => {
  const { makeBudget } = await import('../src/powersum.js'), run = () => { const B = makeBudget(); B.makes('w', { kind: 'wheel', name: 'Wheel', makes: 22 }); B.uses('lamps', { name: 'Lab lights', uses: 1 }); B.uses('message', { name: 'A message', uses: 20 }); return B; }, A = run(); A.want('lamps', true); A.want('message', true); const kept = JSON.parse(JSON.stringify(A.plain())), C = run(); C.load(kept); C.settle(); assert.ok(C.on('message'), 'the save has it on'); for (const id of ['message', 'home']) C.want(id, false); assert.ok(!C.on('message') && C.on('lamps')); assert.equal(C.left, 21);
  const src = readFileSync(new URL('../src/home.js', import.meta.url), 'utf8'), made = src.slice(src.indexOf('const room = makeRoom('), src.indexOf('const home = {')); assert.match(made, /for \(const id of \['message', 'home'\]\) G\.of\.power\?\.want\?\.\(id, false\)/);
});

test('the lab put back to the island has its lamps as the power board has them, each time', () => {
  const src = readFileSync(new URL('../src/homeroom.js', import.meta.url), 'utf8'); assert.equal((src.match(/lab\.setAfter\(/g) || []).length, 1, 'in one place only'); assert.match(src, /function before\(yes\) \{ lab\.setAfter\(!yes\); if \(!yes && G\.of\.power\?\.on\('lamps'\)\) lab\.power\(true, \{ now: true \}\); \}/);
});

test('P puts the desk away, and waits for what cannot be: the machine running, the step through, home', () => {
  assert.equal(lets(), 'none'); for (const kind of ['page', 'slides', 'ask']) assert.equal(lets({ kind }), 'shut'); for (const q of [{ kind: 'crack' }, { kind: 'way' }, { inside: true }, { crossing: true }, { kind: 'page', inside: true }]) assert.equal(lets(q), 'hold');
});

test('no rain at home: the weather is not asked for while the lab is as it was before', () => {
  const src = readFileSync(new URL('../src/weather.js', import.meta.url), 'utf8'), at = src.indexOf('if (G.building?.S.after === false)'); assert.ok(at > 0 && at < src.indexOf("sounds.keep('weather roof'") && at < src.indexOf("sounds.keep('weather rain'") && at > src.indexOf('W.put(s, q)'));
});

test('home asks for a hunter that lives here: a T. rex or the other giant, young ones too, and else the largest there are', () => {
  const T = { kind: 'tyrant', name: 'Tyrannosaurus rex', young: true }, G = { kind: 'tyrant', name: 'Giganotosaurus' }, A = { kind: 'midhunter', name: 'Allosaurus' }, R = { kind: 'runner', name: 'Gallimimus' }; assert.deepEqual(giants([R, A, G, T]), [G, T]); assert.deepEqual(giants([R, A]), [A]); assert.deepEqual(giants([R]), []);
  assert.equal(callIt('Tyrannosaurus rex'), 'T. rex'); assert.equal(callIt('Allosaurus'), 'Allosaurus'); assert.equal(pictureOf(null), null); assert.equal(pictureOf(null, false), 'A picture of a big hunter'); assert.equal(pictureOf('Allosaurus'), 'A picture of an Allosaurus'); assert.equal(pictureOf('Tyrannosaurus rex'), 'A picture of a T. rex'); assert.equal(pictureOf('T. rex'), 'A picture of a T. rex', 'and by the name it is called by');
  assert.equal(contentOf({ page: 'main', step: 'job', job: 'trex', does: 'A picture of an Allosaurus', have: 30 }).big, 'A picture of an Allosaurus'); assert.equal(contentOf({ page: 'main', step: 'job', job: 'trex', does: null, have: 30 }).big, 'A picture of a T. rex');
  for (const grade of [15, 25, 35]) { const own = SUM.job('trex', { long: 11.4, name: 'Allosaurus' }, grade, () => 0.5), small = SUM.job('trex', { long: 2.1, name: 'T. rex' }, grade, () => 0.5); assert.match(own.lines.join(' '), /This Allosaurus is/); assert.match(small.lines.join(' '), /A grown T\. rex is 12 meters/); assert.ok(small.right > 0); }
});

test('the sea is measured at the sea: not at a river, a lake, or where it is dry', () => {
  assert.ok(isSea({ fresh: false, kind: 'sea', depth: 0.6 })); for (const w of [null, undefined, { fresh: true, kind: 'river', depth: 2 }, { fresh: false, kind: 'sea', depth: 0.01 }]) assert.ok(!isSea(w));
});

test('nobody steps into an empty room: the blue stays till home is ready, and never for long', () => {
  assert.ok(!across({ t: 0.3, to: 'home', warm: true })); assert.ok(across({ t: 0.5, to: 'home', warm: true })); assert.ok(!across({ t: 3, to: 'home', warm: false })); assert.ok(across({ t: HOME.way.waits + 0.1, to: 'home', warm: false })); assert.ok(across({ t: 0.5, to: 'isle', warm: false }));
});

test('the picture of a beast is as wide as the beast, near or far, on a wide screen and an upright one', () => {
  for (const [long, d] of [[12, 25], [12, 60], [6, 30]]) for (const part of [1, 0.29]) { const half = Math.tan(frameOf(long, d, part) / 2 * Math.PI / 180) * d * part * 1.6; if (frameOf(long, d, part) < 75) assert.ok(half * 2 > long * 1.1 && half * 2 < long * 1.6, `${long} m at ${d} m: ${(half * 2).toFixed(1)} m wide`); } assert.ok(frameOf(12, 7) <= 75);
});

test('a game saved at home finds the way open again: that its skin is made is not that it is lit', () => {
  const src = readFileSync(new URL('../src/homeroom.js', import.meta.url), 'utf8'); assert.match(src, /if \(S\.way && !opened\) M\.open\(false\)/); assert.match(src, /open\(fresh\) \{ make\(\); opened = S\.way = true;/);
});

test('a trunk before the beast is seen to be before it, one beside or behind it is not', () => {
  assert.equal(before([{ x: 0.2, z: 10, r: 0.3 }], [0, 0], [0, 20], 1), 1); assert.equal(before([{ x: 3, z: 10, r: 0.3 }, { x: 0, z: 24, r: 0.3 }, { x: 0, z: -2, r: 0.3 }], [0, 0], [0, 20], 1), 0);
});

test('the can of paint finds the fences: by the calls the island gives, and by the line of their own shader it is put into', () => {
  const src = readFileSync(new URL('../src/homegifts.js', import.meta.url), 'utf8'), isle = readFileSync(new URL('../../labs/dino/island.js', import.meta.url), 'utf8'), api = readFileSync(new URL('../../labs/dino/fencing.js', import.meta.url), 'utf8'), work = readFileSync(new URL('../../labs/dino/fencework.js', import.meta.url), 'utf8');
  assert.ok(!/isle\.fencing/.test(src), 'the island has no such name'); assert.match(src, /isle\.fence\?\.runs\(\)\.length/); assert.match(isle, /fence: fencing\.api/); assert.match(api, /runs: \(\) => \[/); const line = src.match(/const a = '([^']+)';/)[1]; assert.ok(work.includes(line)); assert.match(src, /userData\?\.program === 'fence'/, 'by the name the fence gives itself: its key is another once the rain is put into it'); assert.match(work, /userData\.program = 'fence'/);
});

test('"Write your own" by thumb: the box keeps the keys, though the tap\'s own mouse press comes after it', () => {
  const src = readFileSync(new URL('../src/home.js', import.meta.url), 'utf8'), down = src.slice(src.indexOf("canvas.addEventListener('pointerdown'"), src.indexOf("// ── with everyone else's ──")); assert.match(down, /press\(h\.r\.opt\); if \(typing != null\) e\.preventDefault\(\)/); assert.match(down, /e\.preventDefault\(\); box\.focus/);
});
