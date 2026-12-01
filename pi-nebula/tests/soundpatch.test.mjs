// THE GAME'S SOUND PLAYER (src/sound.js) PLAYING A SOUND LAB PATCH FROM A POINT (SOUNDS 2), in node, with a stand-in
// for the browser's Web Audio that the Sound Lab's engine can build a whole patch on: a patch played from a point falls
// off as it always has (1.3) unless it says how fast (rolloff: the ship's engine heard from its engineering room, the
// doors, the footsteps), and is moved with its place.
//   node --test pi-nebula/tests/soundpatch.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';

// ── the stand-in: every node remembers where it is connected; every parameter takes every call ──
const param = (v = 0) => ({ value: v, setTargetAtTime(x) { this.value = x; }, setValueAtTime(x) { this.value = x; }, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {}, cancelScheduledValues() {} });
const made = [];
const node = (kind, extra = {}) => { const n = { kind, to: [], connect(m) { this.to.push(m); return m; }, disconnect() {}, start() {}, stop() {}, ...extra }; made.push(n); return n; };
class FakeAC {
  constructor() { this.state = 'running'; this.currentTime = 0; this.sampleRate = 8000; this.destination = node('destination'); this.listener = {}; }
  resume() { return Promise.resolve(); }
  createGain() { return node('gain', { gain: param(1) }); }
  createBiquadFilter() { return node('filter', { type: 'lowpass', frequency: param(350), Q: param(1) }); }
  createPanner() { return node('panner', { positionX: param(), positionY: param(), positionZ: param() }); }
  createOscillator() { return node('osc', { frequency: param(440), detune: param(0), type: 'sine', setPeriodicWave() {} }); }
  createConstantSource() { return node('const', { offset: param(0) }); }
  createBufferSource() { return node('source', { buffer: null, loop: false, playbackRate: param(1) }); }
  createBuffer(ch, len) { const d = new Float32Array(len); return { getChannelData: () => d, duration: len / 8000 }; }
  createWaveShaper() { return node('shaper', { curve: null }); }
  createDelay() { return node('delay', { delayTime: param(0) }); }
  decodeAudioData(b, ok) { ok({ duration: 1.5 }); }
}
const listeners = [];
globalThis.window = { AudioContext: FakeAC };
globalThis.addEventListener = (ev, fn) => listeners.push([ev, fn]);
globalThis.fetch = async () => ({ ok: true, arrayBuffer: async () => new ArrayBuffer(4) });
const { sound } = await import('../src/sound.js');
const { SOUNDS, ENGINE, DOOR } = await import('../src/sounds.js');
listeners.find(([ev]) => ev === 'pointerdown')[1]();
// (the engine comes in at the first touch: asked once, then again once it is in)
sound.patch(SOUNDS.door, {}); await new Promise((r) => setTimeout(r, 50));
const groupOf = (name) => made.find((n) => n.kind === 'gain' && sound.groups[name] === n);

test('a Sound Lab patch from a point: its own falloff when it gives one, 1.3 when not; moved with its place', () => {
  assert.ok(sound.audible());
  let k = made.length;
  const h = sound.patch(SOUNDS.engine, { at: { x: 1, y: 2, z: 3 }, near: ENGINE.here.near, far: ENGINE.here.far, rolloff: ENGINE.here.rolloff, volume: 0.86, values: { rpm: 0 } });
  assert.ok(h, 'played');
  const p = made.slice(k).find((n) => n.kind === 'panner');
  assert.deepEqual([p.distanceModel, p.panningModel, p.refDistance, p.maxDistance, p.rolloffFactor], ['inverse', 'equalpower', ENGINE.here.near, ENGINE.here.far, ENGINE.here.rolloff]);
  assert.ok(p.to.includes(groupOf('effects')), 'into the effects group');
  h.move({ x: 4, y: 5, z: 6 }); assert.deepEqual([p.positionX.value, p.positionY.value, p.positionZ.value], [4, 5, 6]);
  h.stop(0.1);
  // a door's air at its own falloff; a patch that says none, as ever
  k = made.length; sound.patch(SOUNDS.door, { at: { x: 0, y: 0, z: 0 }, near: DOOR.near, far: DOOR.far, rolloff: DOOR.rolloff });
  assert.equal(made.slice(k).find((n) => n.kind === 'panner').rolloffFactor, DOOR.rolloff);
  k = made.length; sound.patch(SOUNDS.chime, { at: { x: 0, y: 0, z: 0 } });
  const q = made.slice(k).find((n) => n.kind === 'panner'); assert.equal(q.rolloffFactor, 1.3); assert.equal(q.refDistance, 1.5);
  // and from everywhere, no panner at all
  k = made.length; sound.patch(SOUNDS.chime, {}); assert.equal(made.slice(k).filter((n) => n.kind === 'panner').length, 0);
});
