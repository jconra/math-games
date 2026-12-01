// THE GAME'S SOUND PLAYER (src/sound.js) in node, with a stand-in for the browser's Web Audio: a sound from a point in the
// world falls off as it always has (1.3) unless it says otherwise, and `top` puts the air's low-pass after its place
// (CRITTERS, round five: the planets' hens, sheep and cows, Mathwood's falloff and its air: src/planet/animalsounds.js).
//   node --test pi-nebula/tests/soundplay.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

// ── the stand-in: every node remembers where it is connected ──
const param = (v = 0) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime() {}, cancelScheduledValues() {} });
const made = [];
const node = (kind, extra = {}) => { const n = { kind, to: [], connect(m) { this.to.push(m); return m; }, disconnect() {}, ...extra }; made.push(n); return n; };
class FakeAC {
  constructor() { this.state = 'running'; this.currentTime = 0; this.destination = node('destination'); this.listener = {}; }
  resume() { return Promise.resolve(); }
  createGain() { return node('gain', { gain: param(1) }); }
  createBiquadFilter() { return node('filter', { type: 'lowpass', frequency: param(350), Q: param(1) }); }
  createPanner() { return node('panner', { positionX: param(), positionY: param(), positionZ: param() }); }
  createOscillator() { return node('osc', { frequency: param(440), type: 'sine', start() {}, stop() {} }); }
  createBufferSource() { return node('source', { buffer: null, playbackRate: param(1), start() {}, stop() {} }); }
  decodeAudioData(b, ok) { ok({ duration: 1.5 }); }
}
const listeners = [];
globalThis.window = { AudioContext: FakeAC };
globalThis.addEventListener = (ev, fn) => listeners.push([ev, fn]);
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) });
const { sound } = await import('../src/sound.js');
// (the first touch of the page)
listeners.find(([ev]) => ev === 'pointerdown')[1]();
await sound.load('cluck', 'x.ogg'); await new Promise((r) => setTimeout(r, 0));
const groupOf = (name) => made.find((n) => n.kind === 'gain' && sound.groups[name] === n);
// the chain a sound took from its own gain: [gain, panner?, filter?, group]
function chainFrom(g) { const out = [g]; let n = g; while (n.to.length && !Object.values(sound.groups).includes(n)) { n = n.to[0]; out.push(n); } return out; }

test('a sound from a point in the world: Mathwood\'s animals fall off as 1 / distance (rolloff 1) through a low-pass at `top`; every other sound as before', () => {
  assert.ok(sound.has('cluck') && sound.audible());
  let k = made.length;
  assert.ok(sound.play('cluck', { at: { x: 1, y: 2, z: 3 }, group: 'effects', near: 3, far: 10000, rolloff: 1, top: 4000, topQ: 0.5, volume: 0.4, rate: 1.02, delay: 0.02 }));
  const g = made.slice(k).find((n) => n.kind === 'gain'), ch = chainFrom(g);
  assert.deepEqual(ch.map((n) => n.kind), ['gain', 'panner', 'filter', 'gain']);
  assert.equal(ch[3], groupOf('effects'));
  const [, p, f] = ch;
  assert.deepEqual([p.distanceModel, p.panningModel, p.refDistance, p.maxDistance, p.rolloffFactor], ['inverse', 'equalpower', 3, 10000, 1]);
  assert.deepEqual([p.positionX.value, p.positionY.value, p.positionZ.value], [1, 2, 3]);
  assert.deepEqual([f.type, f.frequency.value, f.Q.value], ['lowpass', 4000, 0.5]);
  assert.equal(g.gain.value, 0.4);
  // (no top: no filter)
  k = made.length; sound.play('cluck', { at: { x: 0, y: 0, z: 0 }, group: 'effects', near: 3, far: 10000, rolloff: 1 });
  assert.deepEqual(chainFrom(made.slice(k).find((n) => n.kind === 'gain')).map((n) => n.kind), ['gain', 'panner', 'gain']);
  // every other sound as it was: 1.3, no filter (a voice from a head, the alarm)
  k = made.length; sound.play('cluck', { at: { x: 0, y: 0, z: 0 } });
  let c = chainFrom(made.slice(k).find((n) => n.kind === 'gain'));
  assert.deepEqual(c.map((n) => n.kind), ['gain', 'panner', 'gain']); assert.equal(c[1].rolloffFactor, 1.3); assert.equal(c[1].refDistance, 1.5); assert.equal(c[1].maxDistance, 28); assert.equal(c[2], groupOf('voices'));
  k = made.length; const al = sound.alarm({ at: { x: 0, y: 0, z: 0 } });
  const pan = made.slice(k).find((n) => n.kind === 'panner'); assert.equal(pan.rolloffFactor, 1.3); al.stop();
  // (plain, from everywhere: no panner, no filter)
  k = made.length; sound.play('cluck', {});
  assert.deepEqual(chainFrom(made.slice(k).find((n) => n.kind === 'gain')).map((n) => n.kind), ['gain', 'gain']);
});

test('muted (the HUD\'s button), or the volume right down: nothing plays', () => {
  sound.setMuted(true); assert.equal(sound.audible(), false); assert.equal(sound.play('cluck', { at: { x: 0, y: 0, z: 0 }, rolloff: 1 }), null);
  sound.setMuted(false); assert.ok(sound.play('cluck', {}));
  const v = sound.volume; sound.setVolume(0); assert.equal(sound.play('cluck', {}), null); sound.setVolume(v);
});
