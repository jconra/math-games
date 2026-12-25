// The order of the opening's steps and what each waits for (src/opening.js), and the talk (src/meeting.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeOpening, STEPS, TIMES } from '../src/opening.js';
import { makeMeeting, turnsTo, TALK, SEATED, LATE, GAP } from '../src/meeting.js';

// (plays the opening at 30 frames a second with a world given by `see(t, O)`; gives [event, time] in order)
function play(see, secs, o = {}) { const O = makeOpening({ talkSecs: 5, ...o }), out = []; for (let i = 0; i < secs * 30; i++) { const t = i / 30; for (const e of O.update(1 / 30, see(t, O, out))) out.push([e, t]); } return { O, out, names: out.map((x) => x[0]) }; }
const flashAt = (out) => out.find((x) => x[0] === 'flash')?.[1];
const all = (t, O, out) => { const f = flashAt(out), since = f != null && t > f + 0.1 ? t - f - 0.1 : null, asked = out.find((x) => x[0] === 'to the door')?.[1]; return { heard: true, both: O.after('follow') && t > 8.5, youIn: true, ready: true, since, door: asked == null ? 0 : Math.max(0, Math.min(1, (t - asked - 2) / 1.5)) }; };

test('everything happens once, in this order', () => {
  const { names, O } = play(all, 60);
  assert.deepEqual(names, ['lets go', 'charge', 'flash', 'power fails', 'what was that', 'to the door', 'door pushed', 'look at that']); assert.equal(O.step, 'out');
  assert.deepEqual(STEPS, ['talk', 'follow', 'window', 'charge', 'flash', 'dark', 'door', 'out']);
});
test('nothing asks for a button: with both of you at the window it begins by itself, and the flash is the charge\'s own five seconds after', () => {
  const { out } = play(all, 60), t = Object.fromEntries(out); assert.ok(t.charge > t['lets go']); assert.ok(Math.abs(t.flash - t.charge - TIMES.charge) < 0.1);
  assert.ok(t['power fails'] - t.flash > 0.28 && t['power fails'] - t.flash < 0.6);
});
test('the experiment waits for the island, and for both of you', () => {
  const no = play((t, O, out) => ({ ...all(t, O, out), ready: false }), 60); assert.deepEqual(no.names, ['lets go']); assert.equal(no.O.step, 'window');
  const late = play((t, O, out) => ({ ...all(t, O, out), ready: t > 30 }), 60), t = Object.fromEntries(late.out); assert.ok(t.charge > 30 && t.charge < 30 + TIMES.settle + 0.1);
  assert.deepEqual(play((t, O, out) => ({ ...all(t, O, out), both: false }), 60).names, ['lets go']);
});
test('you walk out while it charges: it stops, and begins again when you are back', () => {
  const away = (t) => t > 12 && t < 20, { names } = play((t, O, out) => ({ ...all(t, O, out), youIn: !away(t), both: O.after('follow') && t > 8.5 && !away(t) }), 60);
  assert.deepEqual(names.slice(0, 5), ['lets go', 'charge', 'charge stops', 'charge', 'flash']);
});
test('"Let\'s go." waits a while for the first touch of the page (nothing can be heard before it), but not for ever', () => {
  const t = Object.fromEntries(play((t, O, out) => ({ ...all(t, O, out), heard: t > 9 }), 60).out); assert.ok(t['lets go'] >= 9 && t['lets go'] < 9.1);
  const never = Object.fromEntries(play((t, O, out) => ({ ...all(t, O, out), heard: false }), 60).out); assert.ok(Math.abs(never['lets go'] - 5 - TIMES.hear) < 0.1);
});
test('the door stays shut until it is pushed, and "Look at that." comes when it stands open', () => {
  const shut = play((t, O, out) => ({ ...all(t, O, out), door: 0 }), 90); assert.equal(shut.O.step, 'door'); assert.ok(!shut.names.includes('look at that'));
  const { out } = play(all, 60), t = Object.fromEntries(out); assert.ok(t['look at that'] > t['door pushed'] + 1);
});

test('the talk: everyone speaks, everyone but your partner says they are ready, and your partner turns to you last', () => {
  const who = new Set(TALK.map((b) => b.who)); assert.deepEqual([...who].sort(), ['partner', ...SEATED].sort());
  assert.deepEqual(TALK.filter((b) => b.ready).map((b) => b.who).sort(), [...SEATED].sort()); assert.equal(TALK.at(-1).to, 'you'); assert.ok(TALK.every((b, i) => !i || b.who !== TALK[i - 1].who || b.to === 'you' || TALK[i - 1].ready !== b.ready));
  const M = makeMeeting(); assert.ok(M.secs > 15 && M.secs < 26, 'a short talk: ' + M.secs); assert.equal(M.at(M.secs + 0.01), null);
});
test('a line recorded later is dropped in by its name, and its beat lasts as long as it does', () => {
  const M = makeMeeting({ lineSecs: (n) => (n === 'DINO — TALK 2' ? 6.1 : null) }), b = M.beats[1]; assert.ok(b.recorded); assert.equal(b.secs, 6.1 + GAP); assert.equal(M.beats[2].from, b.from + b.secs); assert.equal(new Set(TALK.filter((x) => x.line).map((x) => x.line)).size, TALK.filter((x) => x.line).length);
});
test('no two turn to a new speaker together', () => {
  const v = Object.values(LATE).sort((a, b) => a - b); for (let i = 1; i < v.length; i++) assert.ok(v[i] - v[i - 1] > 0.015);
  const M = makeMeeting(), t = M.beats[1].from + 0.25, now = M.at(t), looks = ['s1', 's3', 'partner', 's4'].map((id) => turnsTo(id, now, M.beats[0]).look); assert.deepEqual(looks, ['partner', 'partner', 's2', 'partner']);
  assert.equal(turnsTo('s3', M.at(M.beats[1].from + 1), M.beats[0]).look, 's2'); assert.equal(turnsTo('s2', now, M.beats[0]).do, 'speak');
});
