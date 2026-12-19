// The Dino Lab's sound rules, checked without a browser:   nice -n 10 node --test labs/dino/tests/sound.test.mjs
// Which calls are heard, how loud by distance, left and right, never more than a few at once, a herd's calls staggered and
// thinned, only at the speeds that play, and the copy of the Sound Lab's engine this lab plays them with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { heardGain, panOf, chooseCalls, CALL_SOUNDS, HEAR, LIMITS, PATCH_FILE } from '../sound.js';
import { SPECIES } from '../../ecosystem-rt/species.js?v=21';
import * as E from '../audio/patch.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const DUCK = SPECIES.findIndex((s) => s.id === 'duckbill'), RAPTOR = SPECIES.findIndex((s) => s.id === 'raptor');
const kinds = SPECIES.map((s) => s.id);
const byCall = new Map(CALL_SOUNDS.map((c) => [kinds.indexOf(c.kind) + ':' + c.why, c.patch]));
const patchOf = (k, why) => byCall.get(k + ':' + why) || null;
// (a run's spot on the land as the lab places it: flat ground here, the camera's eye at the origin, 2 m up)
const place = (x, y) => ({ x, y: 0, z: y });
const eye = { x: 0, y: 2, z: 0 };
const calls = (...list) => Float32Array.from(list.flatMap((c) => [c.x, c.y, c.k ?? DUCK, c.why ?? 2, c.r ?? 1500]));
const rng = (seed = 7) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const opts = (over = {}) => ({ patchOf, place, eye, now: 100, recent: [], playing: 0, speed: 1, jumped: 0.5, rand: rng(), ...over });

test('only the duck-bills\' warning call plays: the kind is the simulation\'s kind number, why 2 a warning', () => {
  assert.equal(SPECIES[DUCK].id, 'duckbill');
  assert.equal(CALL_SOUNDS.length, 1);
  assert.deepEqual(CALL_SOUNDS[0], { kind: 'duckbill', why: 2, patch: 'DINO — DUCK-BILL WARNING' });
  const r = chooseCalls(calls({ x: 30, y: 0 }, { x: 0, y: 40, k: RAPTOR }, { x: 0, y: -40, why: 1 }, { x: -40, y: 0, why: 0 }), opts());
  assert.equal(r.play.length, 1);
  assert.equal(r.play[0].patch, 'DINO — DUCK-BILL WARNING');
  assert.equal(r.play[0].x, 30);
  assert.equal(r.dropped['other call'], 3);
});

test('louder the nearer the camera: full within HEAR.near, as near / distance beyond, nothing past where the call carries', () => {
  assert.equal(heardGain(0, 1500), 1);
  assert.equal(heardGain(HEAR.near, 1500), 1);
  assert.ok(Math.abs(heardGain(100, 1500) - HEAR.near / 100) < 1e-9);
  assert.ok(Math.abs(heardGain(400, 1500) - HEAR.near / 400) < 1e-9);
  assert.equal(heardGain(1500, 1500), 0);
  assert.equal(heardGain(2000, 1500), 0);
  let last = 2;
  for (let d = 0; d <= 1500; d += 5) { const g = heardGain(d, 1500); assert.ok(g <= last + 1e-12, 'never louder farther off, at ' + d + ' m'); last = g; }
  assert.ok(heardGain(0.6 * 1500, 1500) > 0.99 * HEAR.near / (0.6 * 1500), 'the fade begins only in the last ' + HEAR.edge * 100 + '% of the reach');
  assert.ok(heardGain(1400, 1500) < 0.1 * HEAR.near / 1400);
  const r = chooseCalls(calls({ x: 1600, y: 0 }, { x: 0, y: 1499.5 }, { x: 60, y: 0 }), opts());
  assert.equal(r.play.length, 1);
  assert.equal(r.dropped['too far'], 2);
});

test('left or right by where it is on the screen', () => {
  const right = { x: 1, y: 0, z: 0 };
  assert.equal(panOf(10, 0, 0, right), 1);
  assert.equal(panOf(-10, 0, 0, right), -1);
  assert.equal(panOf(0, 0, -10, right), 0);
  assert.ok(Math.abs(panOf(10, 0, -10, right) - Math.SQRT1_2) < 1e-9);
});

test('never more than LIMITS.most at once: the nearest play, the rest are let go', () => {
  const far = [];
  for (let i = 0; i < 6; i++) far.push({ x: 50 + i * 400, y: 0, r: 4000 });
  const r = chooseCalls(calls(...far), opts());
  assert.equal(r.play.length, LIMITS.most);
  assert.deepEqual(r.play.map((c) => c.x), [50, 450, 850]);
  assert.equal(r.dropped['most at once'], 6 - LIMITS.most);
  const r2 = chooseCalls(calls({ x: 40, y: 0 }), opts({ playing: LIMITS.most }));
  assert.equal(r2.play.length, 0);
});

test('one herd calling at once: only the nearest LIMITS.herdMost, the second a stagger after the first; then quiet for LIMITS.herdWin', () => {
  const recent = [];
  const r = chooseCalls(calls({ x: 60, y: 0 }, { x: 40, y: 10 }, { x: 80, y: -20 }, { x: 50, y: 30 }), opts({ recent }));
  assert.equal(r.play.length, LIMITS.herdMost);
  assert.deepEqual(r.play.map((c) => c.x), [40, 50]);
  assert.ok(r.play[0].delay <= LIMITS.jitter, 'the first starts within a moment');
  assert.ok(r.play[1].delay - r.play[0].delay >= LIMITS.stagger[0] - 1e-9, 'never two of a herd together');
  assert.ok(r.play[1].delay <= r.play[0].delay + LIMITS.stagger[1] + LIMITS.jitter);
  assert.equal(r.dropped.herd, 2);
  const again = chooseCalls(calls({ x: 45, y: 5 }), opts({ recent, now: 100 + LIMITS.herdWin - 0.5 }));
  assert.equal(again.play.length, 0, 'the same herd a moment later: let go');
  const other = chooseCalls(calls({ x: 45 + LIMITS.herdR + 100, y: 5 }), opts({ recent, now: 101 }));
  assert.equal(other.play.length, 1, 'another herd is heard');
  const later = chooseCalls(calls({ x: 45, y: 5 }), opts({ recent, now: 100 + LIMITS.herdWin + 1.5 }));
  assert.equal(later.play.length, 1, 'the herd again once its moment has passed');
});

test('never the same twice: each call a little higher or lower and louder or softer, within the limits', () => {
  const far = [];
  for (let i = 0; i < 3; i++) far.push({ x: 30 + i * 500, y: 0 });
  const semis = new Set(), louds = new Set();
  for (let s = 1; s < 8; s++) for (const c of chooseCalls(calls(...far), opts({ rand: rng(s * 31) })).play) {
    assert.ok(Math.abs(c.semi) <= LIMITS.semi);
    assert.ok(c.loud >= LIMITS.loud[0] && c.loud <= LIMITS.loud[1]);
    semis.add(c.semi.toFixed(4)); louds.add(c.loud.toFixed(4));
  }
  assert.ok(semis.size > 15 && louds.size > 15);
  assert.ok(Math.pow(2, LIMITS.semi / 12) < 1.04, 'a few percent of speed, not a different animal');
});

test('only at the speeds that play (1x and 10x), and never for a frame that skipped ahead', () => {
  assert.deepEqual(LIMITS.speeds, [1, 10]);
  for (const speed of [60, 600, 0]) {
    const r = chooseCalls(calls({ x: 30, y: 0 }), opts({ speed }));
    assert.equal(r.play.length, 0, 'at ' + speed);
    assert.equal(r.dropped.speed, 1);
  }
  assert.equal(chooseCalls(calls({ x: 30, y: 0 }), opts({ speed: 10 })).play.length, 1);
  const r = chooseCalls(calls({ x: 30, y: 0 }), opts({ jumped: LIMITS.jump + 1 }));
  assert.equal(r.play.length, 0);
  assert.equal(r.dropped.jump, 1);
});

test('the lab\'s copy of the Sound Lab\'s engine: made by tools/sync.mjs, with the patch and its recording beside it', () => {
  const text = fs.readFileSync(here('../audio/patch.js'), 'utf8');
  assert.match(text.split('\n')[0], /^\/\/ MADE BY THE SOUND LAB, do not edit it here: tools\/sync\.mjs dino, from the Sound Lab at commit [0-9a-f]{7}\./);
  assert.equal(PATCH_FILE, './audio/patch.js?v=1');
  for (const c of CALL_SOUNDS) {
    const P = E.PATCH_PRESETS[c.patch];
    assert.ok(P, c.patch);
    for (const f of E.clipsOf(P)) assert.ok(fs.statSync(here('../audio/clips/' + f)).size > 10000, f);
  }
});

test('the engine plays a recording: its length at its speed, voicePatch turns its speed, silent and no throw before it is in', async () => {
  const P = E.PATCH_PRESETS['DINO — DUCK-BILL WARNING'];
  assert.deepEqual(E.clipsOf(P), ['dino/duckbill_warning.mp3']);
  assert.equal(E.patchIsFinite(P), true);
  assert.equal(E.patchAutoStopTime(P), 0.2);
  const f0 = globalThis.fetch;
  globalThis.fetch = () => Promise.reject(new Error('no network in the test'));
  const e0 = console.error, said = [];
  console.error = (...a) => said.push(a.join(' '));
  let built = 0;
  const node = () => ({ connect: (d) => d, disconnect() {}, gain: { value: 1 }, start() { built++; }, stop() {} });
  const fake = { currentTime: 0, sampleRate: 44100, startRendering() {}, createGain: node, createBufferSource: () => ({ ...node(), playbackRate: { value: 1 } }), decodeAudioData: () => Promise.reject(new Error('x')) };
  try {
    assert.doesNotThrow(() => E.playPatch(fake, null, node(), node(), P));
    assert.equal(built, 0, 'nothing plays before the recording is in');
    assert.equal(await E.loadClip(fake, 'dino/duckbill_warning.mp3'), null);
    assert.equal(said.length, 1, 'said once');
  } finally { globalThis.fetch = f0; console.error = e0; }
  E.setClip('dino/duckbill_warning.mp3', { duration: 3.3 });
  assert.ok(Math.abs(E.patchAutoStopTime(P) - 3.5) < 1e-9);
  const faster = E.voicePatch(P, { semi: 12 });
  assert.equal(faster.nodes.find((n) => n.type === 'clip').speed, 2);
  assert.ok(Math.abs(E.patchAutoStopTime(faster) - (3.3 / 2 + 0.2)) < 1e-9);
  const late = { ...P, nodes: P.nodes.map((n) => (n.type === 'clip' ? { ...n, start: 1.3, delay: 0.5, speed: 0.5 } : n)) };
  assert.ok(Math.abs(E.patchAutoStopTime(late) - (0.5 + 2 / 0.5 + 0.2)) < 1e-9);
  built = 0;
  E.playPatch(fake, null, node(), node(), P);
  assert.equal(built, 1, 'once it is in, it plays');
});
