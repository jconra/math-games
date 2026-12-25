// The order of the opening's steps and what each waits for (src/opening.js), and the talk (src/meeting.js).
import test from 'node:test'; import assert from 'node:assert/strict';
import { makeOpening, STEPS, TIMES } from '../src/opening.js';
import { makeMeeting, turnsTo, TALK, SEATED, LATE, GAP, LEAD } from '../src/meeting.js'; import { SOUNDS } from '../src/sounds.js'; import { COUNT, readAt } from '../../labs/wormhole/charge.js';

// (plays the opening at 30 frames a second with a world given by `see(t, O)`; gives [event, time] in order)
function play(see, secs, o = {}) { const O = makeOpening({ talkSecs: 5, ...o }), out = []; for (let i = 0; i < secs * 30; i++) { const t = i / 30; for (const e of O.update(1 / 30, see(t, O, out))) out.push([e, t]); } return { O, out, names: out.map((x) => x[0]) }; }
const flashAt = (out) => out.find((x) => x[0] === 'flash')?.[1];
const all = (t, O, out) => { const f = flashAt(out), since = f != null && t > f + 0.1 ? t - f - 0.1 : null, asked = out.find((x) => x[0] === 'to the door')?.[1]; return { heard: true, both: O.after('follow') && t > 8.5, youIn: true, ready: true, since, door: asked == null ? 0 : Math.max(0, Math.min(1, (t - asked - 2) / 1.5)) }; };

test('everything happens once, in this order', () => {
  const { names, O } = play(all, 60);
  assert.deepEqual(names, ['lets go', 'charge', 'flash', 'power fails', 'power is out', 'to the door', 'door pushed', 'where are we']); assert.equal(O.step, 'out');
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
test('the first line waits a short while for sound to be there, and not for ever; nothing waits after it has begun', () => {
  const M = makeMeeting(), o = { talkSecs: M.secs, lead: LEAD }, at = (heard) => Object.fromEntries(play((t, O, out) => ({ ...all(t, O, out), heard: heard(t) }), 60, o).out)['lets go'], near = (a, b) => assert.ok(Math.abs(a - b) < 0.1, a + ' not ' + b);
  near(at(() => true), M.secs); near(at((t) => t > 3), 3 + M.secs - LEAD); near(at(() => false), M.secs + TIMES.hear); near(at((t) => t < LEAD + 0.5), M.secs);
  // (it stands still just before the first line: no one's turn has begun)
  const O = makeOpening(o); for (let i = 0; i < 60; i++) O.update(1 / 30, { heard: false }); assert.equal(M.at(O.t), null); assert.ok(O.t > LEAD - 0.05);
  // (?quick: a second, and no line in it)
  const q = Object.fromEntries(play(all, 60, { talkSecs: 1, lead: LEAD }).out)['lets go']; near(q, 1); assert.equal(M.at(1), null);
});
test('your partner has said it all before they set off for the door', () => { for (const w of ['MAN', 'WOMAN']) assert.ok(TIMES.toDoor > { MAN: 2.43, WOMAN: 2.1 }[w] + 0.2); });
test('the door stays shut until it is pushed, and "Where are we?" comes when it stands open', () => {
  const shut = play((t, O, out) => ({ ...all(t, O, out), door: 0 }), 90); assert.equal(shut.O.step, 'door'); assert.ok(!shut.names.includes('where are we'));
  const { out } = play(all, 60), t = Object.fromEntries(out); assert.ok(t['where are we'] > t['door pushed'] + 1);
});

test('the talk: the four lines of the script and no more, in its order, by the people it names, and your partner turns to you last', () => {
  assert.deepEqual(TALK.map((b) => [b.who, b.says]), [['s1', 'Is everyone ready?'], ['s2', 'Capacitors are charged.'], ['s2', 'Cooling is holding.'], ['partner', "We're ready. Let's go."]]);
  for (const b of TALK) assert.ok(SOUNDS[b.line].voice, b.line); assert.equal(TALK.at(-1).to, 'you'); for (const b of TALK) assert.ok(b.secs > 0.9 && b.secs <= 2.05, 'as long as the takes are');
  const M = makeMeeting(); assert.ok(M.secs < 11, 'little talk: ' + M.secs); assert.equal(M.at(M.secs + 0.01), null); assert.equal(M.at(0), null); assert.equal(M.at(LEAD + 0.01).i, 0);
  for (let i = 1; i < 4; i++) { const quiet = M.beats[i].from - M.beats[i - 1].from - M.beats[i - 1].said; assert.ok(quiet > 0.8 && quiet < 1.1, 'about a second between them'); }
});
test('nobody looks at themselves, before the talk, in it or after it', () => {
  const M = makeMeeting(); for (let t = 0; t < M.secs + 1; t += 0.1) for (const id of [...SEATED, 'partner']) { const now = M.at(t); assert.notEqual(turnsTo(id, now, now && now.i ? M.beats[now.i - 1] : null).look, id, id + ' at ' + t.toFixed(1)); }
});
test('a turn lasts as long as its line, and a breath: the hands are still once it is said', () => {
  const M = makeMeeting({ lineSecs: (n) => (n === 'capacitors' ? 6.1 : null) }), b = M.beats[1]; assert.ok(b.recorded && !M.beats[0].recorded); assert.equal(b.secs, 6.1 + GAP); assert.equal(M.beats[2].from, b.from + b.secs);
  assert.equal(turnsTo('s2', M.at(b.from + 6), M.beats[0]).do, 'speak'); assert.equal(turnsTo('s2', M.at(b.from + 6.2), M.beats[0]).do, null);
});
test('the last three numbers show as they are said, and the line ends as the flash comes', () => {
  const n = (t) => +readAt(t).slice(-2); assert.equal(COUNT.secs, 3.81); for (const k of [3, 2, 1]) { const t = COUNT.secs - COUNT.at[k]; assert.equal(n(t + 0.02), k + 1, k + ' not before'); assert.equal(n(t - 0.001), k); } assert.equal(n(0), 0); assert.equal(n(5), 5); assert.ok(COUNT.secs < TIMES.charge);
});
test('no two turn to a new speaker together', () => {
  const v = Object.values(LATE).sort((a, b) => a - b); for (let i = 1; i < v.length; i++) assert.ok(v[i] - v[i - 1] > 0.015);
  const M = makeMeeting(), t = M.beats[3].from + 0.25, now = M.at(t), looks = ['s1', 's3', 'partner', 's4'].map((id) => turnsTo(id, now, M.beats[2]).look); assert.deepEqual(looks, ['partner', 'partner', 'you', 'partner']);
  assert.equal(turnsTo('s3', M.at(M.beats[1].from + 0.25), M.beats[0]).look, 's1'); assert.equal(turnsTo('s3', M.at(M.beats[1].from + 1), M.beats[0]).look, 's2'); assert.equal(turnsTo('s2', M.at(M.beats[1].from + 0.25), M.beats[0]).do, 'speak');
});
