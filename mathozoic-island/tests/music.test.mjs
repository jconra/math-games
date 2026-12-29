// The music (src/music.js): which song when, how it comes and goes, and that no note is made twice, late or after its song has gone. The engine and the audio clock are stood in for here.
import test from 'node:test'; import assert from 'node:assert/strict'; import { makeMusic, MUSIC, isNight, danger } from '../src/music.js';
const F = MUSIC;
function rig(o = {}) {
  const ctx = { currentTime: 0, state: 'running' }, made = [], ends = [], param = () => ({ value: 0, cancelScheduledValues() {}, setValueAtTime(v) { this.value = v; }, linearRampToValueAtTime(v) { this.value = v; } });
  let wired = 0; const node = () => ({ gain: param(), pan: param(), threshold: param(), ratio: param(), attack: param(), release: param(), on: 0, connect() { if (!this.on) wired++; this.on = 1; }, disconnect() { if (this.on) wired--; this.on = 0; } });
  for (const k of ['createGain', 'createDynamicsCompressor', 'createConvolver', 'createStereoPanner']) ctx[k] = node;
  const engine = { makeImpulse: () => ({}), playPatch(c, _, g, w, patch, done, { at }) { const v = { id: patch.id, at, made: c.currentTime }; made.push(v); const q = { t: at + 0.5, done }; ends.push(q); return { stop() { q.t = 0; } }; } };
  const song = (id, dur, loop) => () => ({ dur, loop, room: 1, mix: { a: 1 }, notes: Array.from({ length: dur * 2 }, (_, i) => ({ part: 'a', i: 'x', at: i / 2, len: 0.4, m: 60, v: 0.5, id: id + i })).reverse() });
  const songs = { day: song('day', 30), night: song('night', 30), stalked: song('stalked', 20), chase: song('chase', 12, 11) };
  const M = makeMusic({ engine, ctx, dest: node(), songs, voices: (e) => [{ patch: { id: e.id }, at: 0 }], dice: () => 0.5, ...o });
  const run = (secs, now, dt = 1 / 30) => { for (let t = 0; t < secs - 1e-9; t += dt) { ctx.currentTime += dt; for (let i = ends.length; i--;) if (ends[i].t <= ctx.currentTime) ends.splice(i, 1)[0].done(); M.step(dt, now); } };
  return { M, ctx, made, run, get wired() { return wired; } };
}
const day = { hour: 12 }, night = { hour: 23 };
test('what is happening says which song: friendly has no hunters\' songs', () => {
  assert.equal(danger({}), null); assert.equal(danger({ stalked: true }), 'stalked'); assert.equal(danger({ stalked: true, chased: true }), 'chase'); assert.equal(danger({ chased: true, friendly: true }), null); assert.ok(isNight(23) && isNight(2) && !isNight(12) && !isNight(6));
});
test('a song of the day after a while, once through, then a long rest; and the night\'s in the night', () => {
  const R = rig(); R.run(F.first - 1, day); assert.equal(R.M.now, null); R.run(2, day); assert.equal(R.M.now, 'day'); R.run(32, day); assert.equal(R.M.now, null); assert.equal(R.made.length, 60, 'every note once'); assert.equal(new Set(R.made.map((n) => n.id)).size, 60);
  R.run(F.rest[0] - 5, night); assert.equal(R.M.now, null, 'it rests'); R.run(F.rest[1] - F.rest[0], night); assert.ok(R.M.stats.songs.includes('night')); assert.equal(R.M.stats.songs.length, 2);
});
test('on friendly it is always day, and so is the music', () => { const R = rig(); R.run(F.first + 1, { ...night, friendly: true, chased: true }); assert.equal(R.M.now, 'day'); });
test('notes are made before they sound, in their order, at their time', () => { const R = rig(); R.run(F.first + 25, day); let was = -1; for (const n of R.made) { assert.ok(n.at > n.made && n.at - n.made <= F.ahead + 1e-6, `${n.at - n.made}`); assert.ok(n.at > was); was = n.at; } for (let i = 1; i < R.made.length; i++) assert.ok(Math.abs(R.made[i].at - R.made[i - 1].at - 0.5) < 1e-6); });
test('a hunter after you: its song is there at once, goes round without a hole, and goes some seconds after the hunter', () => {
  const R = rig(); R.run(F.first + 5, day); R.run(0.1, { ...day, chased: true }); assert.equal(R.M.now, 'chase'); R.run(30, { ...day, chased: true }); const c = R.made.filter((n) => n.id.startsWith('chase')); assert.ok(c.length > 55); const firsts = c.filter((n) => n.id === 'chase0').map((n) => n.at); assert.ok(firsts.length >= 3); for (let i = 1; i < firsts.length; i++) assert.ok(Math.abs(firsts[i] - firsts[i - 1] - 11) < 1e-6);
  assert.equal(R.made.filter((n) => n.id.startsWith('day') && n.made > F.first + 5.2).length, 0, 'the day\'s has stopped'); R.run(F.stays.chase - 1, day); assert.equal(R.M.now, 'chase', 'not the moment it turns away'); R.run(2, day); assert.equal(R.M.now, null); const n = R.made.length; R.run(20, day); assert.equal(R.made.length, n);
});
test('one that comes and goes at the edge does not make the song stutter', () => { const R = rig(); for (let i = 0; i < 12; i++) { R.run(2, { ...day, stalked: true }); R.run(2, day); } assert.deepEqual(R.M.stats.songs, ['stalked']); for (let i = 0; i < 8; i++) { R.run(2, { ...day, chased: true }); R.run(2, { ...day, stalked: true }); } assert.deepEqual(R.M.stats.songs, ['stalked', 'chase']); });
test('turned off no notes are made; turned on again it goes on in its own time', () => { const R = rig(); R.run(F.first + 5, day); R.M.loud = 0; const n = R.made.length; R.run(60, { ...day, chased: true }); assert.equal(R.made.length, n); R.M.loud = 0.7; R.run(1, { ...day, chased: true }); assert.equal(R.M.now, 'chase'); });
test('asleep, or with the page hidden for a while: nothing, and never a pile of notes at once after it', () => {
  const R = rig(); R.run(F.first + 5, day); R.run(3, { ...day, hold: true }); assert.equal(R.M.now, null); const Q = rig(); Q.run(F.first + 5, day); Q.ctx.currentTime += 10; const n = Q.made.length; Q.run(0.05, day); assert.ok(Q.made.length - n <= 2, `${Q.made.length - n}`); assert.ok(Q.M.stats.late >= 18);
});
test('what a song was made of is taken down when it has gone', () => { const R = rig(); R.run(1, day); const w = R.wired; R.run(200, { ...day, chased: true }); R.run(F.stays.chase + F.fade.chase[1] + 2, day); assert.equal(R.M.now, null); assert.equal(R.M.voices, 0); assert.equal(R.wired, w); });
test('the governor can ask for fewer notes at once', () => { const R = rig(); R.M.most = 1; R.run(F.first + 20, day); assert.ok(R.M.voices <= 1); assert.ok(R.M.stats.left > 0 && R.made.length > 5); });
test('a note of a part its song does not mix is said loudly', () => { const R = rig({ songs: { day: () => ({ dur: 5, room: 1, mix: {}, notes: [{ part: 'a', at: 0, len: 1, m: 60, v: 1 }] }) } }); assert.throws(() => R.run(F.first + 1, day), /no part "a"/); });
