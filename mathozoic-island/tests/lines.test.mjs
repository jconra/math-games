import { readFileSync } from 'node:fs';
// What your partner can say, and what goes on (src/sounds.js: LINES, say, keep). The sounds are played into a stand-in of the browser's audio that remembers what it was asked for.
import test from 'node:test'; import assert from 'node:assert/strict'; import { existsSync, statSync } from 'fs';
import { SOUNDS, LINES, LINE_NAMES, linePatch, makeSounds } from '../src/sounds.js'; import { HUSH } from '../src/rules_weather.js'; import { PATCH_PRESETS, clipsOf } from '../../labs/dino/audio/patch.js?v=15';

test('every line is there in both voices, one recording each, and each short name stands once', () => {
  assert.equal(new Set(LINE_NAMES).size, LINE_NAMES.length); assert.ok(LINE_NAMES.length >= 92); for (const g of ['danger', 'start', 'food', 'base', 'dinosaurs', 'night', 'leads', 'story', 'jobs', 'no words']) assert.ok(LINES[g], g); assert.equal(Object.keys(LINES)[0], 'danger', 'fetched first');
  for (const n of LINE_NAMES) for (const who of ['MAN', 'WOMAN']) { const P = PATCH_PRESETS[linePatch(n, who)]; assert.ok(P, who + ' ' + n); const [f] = clipsOf(P); assert.ok(f.startsWith('dino/' + who.toLowerCase() + '_'), f); const at = new URL('../../labs/dino/audio/clips/' + f, import.meta.url); assert.ok(existsSync(at) && statSync(at).size > 3000, f); assert.ok(P.nodes.find((q) => q.id === 'call').speed === 1, 'as recorded'); }
});

// the stand-in: every node and dial takes what it is given; a recording is a second long
const asked = [], fetched = [], open = new Set(), later = []; let clock = 0;
const param = (v = 0) => ({ value: v, to: [], setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {}, setTargetAtTime(x) { this.value = x; this.to.push(x); } });
const node = (kind) => new Proxy({ kind, connect: (d) => d, disconnect() {}, setPeriodicWave() {}, start() { asked.push(kind); }, stop() {} }, { get: (o, k) => (k in o ? o[k] : typeof k === 'string' && ['gain', 'offset', 'frequency', 'detune', 'playbackRate', 'Q', 'delayTime', 'pan'].includes(k) ? (o[k] = param()) : undefined), set: (o, k, v) => { o[k] = v; return true; } });
class FakeContext { constructor() { this.sampleRate = 8000; this.state = 'running'; this.destination = node('out'); } get currentTime() { return clock; } resume() { return Promise.resolve(); }
  createBuffer(c, n, sr) { const d = new Float32Array(n); return { duration: n / sr, length: n, getChannelData: () => d }; } decodeAudioData() { return Promise.resolve({ duration: 1, length: 8000, getChannelData: () => new Float32Array(8) }); } }
for (const k of ['Gain', 'ConstantSource', 'Oscillator', 'BufferSource', 'BiquadFilter', 'WaveShaper', 'Delay', 'StereoPanner', 'Convolver', 'PeriodicWave']) FakeContext.prototype['create' + k] = () => node(k);
const wait = (ms) => new Promise((go) => setTimeout(go, ms)), until = async (f, ms = 4000) => { for (let t = 0; t < ms; t += 10) { if (f()) return true; await wait(10); } return false; };

test('no line is fetched before you are out; then two at a time; one is said at a time, and one not in yet is null', async () => {
  const wakers = {}; let most = 0; globalThis.window = { AudioContext: FakeContext }; globalThis.addEventListener = (n, f) => { wakers[n] = f; };
  globalThis.fetch = (u) => { const f = String(u).split('/').pop(); fetched.push(f); if (LINE_NAMES.some((n) => f === 'woman_' + n.replace(/ /g, '_') + '.mp3')) { open.add(f); most = Math.max(most, open.size); } return new Promise((go) => later.push(() => { open.delete(f); go({ ok: true, arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)) }); })); };
  const S = makeSounds({ you: 'man' }), at = { x: 1, y: 2, z: 0 }, said = () => S.state().said.map((q) => q.patch), mine = () => fetched.filter((f) => LINE_NAMES.some((n) => f === 'woman_' + n.replace(/ /g, '_') + '.mp3')), camera = { matrixWorld: { elements: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] } };
  await S.engine; wakers.pointerdown(); assert.ok(await until(() => S.heard)); await wait(60); const opening = mine().length; assert.equal(S.say('look out', { at }), null, 'not in yet'); assert.equal(mine().length, opening, 'and nothing fetched for it: you are not out');
  S.air(1, 30); await wait(30); assert.ok(mine().includes('woman_look_out.mp3'), 'out: danger first'); let n = 0; while (later.length && n++ < 400) { later.shift()(); await wait(1); if (S.say('look out', { at: () => at })) break; }
  assert.ok(most <= 3 && most >= 1, 'at most two and the one asked for: ' + most); assert.equal(S.saying, 'look out'); assert.ok(said().includes('DINO — WOMAN LOOK OUT'));
  while (later.length) { later.shift()(); await wait(1); } const before = said().length; assert.equal(S.say('run', { at }), null, 'never over another line'); assert.equal(said().length, before);
  assert.ok(await until(() => S.saying === null, 3000), 'and it ends by itself'); for (let i = 0; i < 40 && !S.say('run', { at }); i++) { while (later.length) later.shift()(); await wait(20); } assert.equal(S.saying, 'run');
  const err = console.error; let told = 0; console.error = () => { told++; }; S.say('no such line'); S.say('no such line'); console.error = err; assert.equal(told, 1, 'a name that is not there is said once, loudly');
  // what goes on: comes in from silence, its loudness and its knob follow while it plays, and it goes when nobody asks for it any more
  const v = S.keep('w', 'wheel turns', { at, k: 1, values: { speed: 0.5 } }); assert.ok(v || !PATCH_PRESETS[SOUNDS['wheel turns'].patch]);
  if (v) { assert.equal(v.g.gain.value, 0, 'from silence'); S.update(camera); assert.ok(v.g.gain.value > 0.5); let turned = null; const set = v.h.setValue; v.h.setValue = (id, x) => { turned = [id, x]; set(id, x); }; S.keep('w', 'wheel turns', { at, k: 0.5, values: { speed: 0.9 } }); assert.deepEqual(turned, ['speed', 0.9]); turned = null; S.keep('w', 'wheel turns', { at, k: 0.5, values: { speed: 0.9 } }); assert.equal(turned, null, 'only when it changes'); await wait(400); S.update(camera); assert.ok(!S.state().said.slice(-1)[0] || S.state().live === 0 || !v.h.playing); }
  // a first way out into a storm: the rain hushes the open air to HUSH, and the lines are fetched all the same; as much of it heard on a dry day is a door ajar, and nothing is
  try { const R = makeSounds({ you: 'woman' }), his = () => fetched.filter((f) => f === 'man_look_out.mp3').length; await R.engine; wakers.pointerdown(); assert.ok(await until(() => R.heard)); await wait(30); R.air(HUSH, 30); await wait(30); assert.equal(his(), 0, 'a door ajar'); R.hush = HUSH; R.air(HUSH * 0.5, 30); await wait(30); assert.equal(his(), 0, 'a door ajar in the rain'); R.air(HUSH, 30); await wait(30); assert.equal(his(), 1, 'out in the rain');
  for (let i = 0; i < 400 && !R.say('look out', { at }); i++) { while (later.length) later.shift()(); await wait(2); } assert.equal(R.saying, 'look out', 'and it is said'); } finally { /* (also when it fails: what still waits to be out would keep it going) */
  setTimeout(() => process.exit(process.exitCode || 0), 100).unref?.(); }
});

test('the campfire crackles as Mathwood\'s do: the loop tuned by ear, made aside by a worker, and a fire that already burns goes over to it', () => {
  const src = readFileSync(new URL('../src/sounds.js', import.meta.url), 'utf8'), w = readFileSync(new URL('../src/fireloop.js', import.meta.url), 'utf8'); assert.ok(SOUNDS['campfire burns'].loop > 0); assert.ok(/mathwood-valley\/src\/audio\/nature\.js/.test(w) && /fireSamples\(e\.data\)/.test(w)); assert.ok(/fireloop\.js\?v=/.test(src) && /!q\.v\.looped && crackle\?\.buf/.test(src));
});
