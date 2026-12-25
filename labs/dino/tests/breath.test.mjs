// DINO SOUND 4: the breath on the picture (breath.js, driver.js stepSwim, sound.js chooseMoments), checked without a browser:
//   nice -n 10 node --test labs/dino/tests/breath.test.mjs
// The breath is heard on the frame the drawn body breaks the water's surface, once each time it does (also when its Surface
// clip rises again, or it comes up again a few seconds later); started on that frame, never a moment late; the one breath of
// the recording. The shark never breathes; nothing plays at the fast speeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { topAt, topNow, makeBreaches, SURFACE, LEAST_W } from '../breath.js';
import { makeCrowd, ST } from '../driver.js';
import { chooseMoments, carryOf, LIMITS, HEAR, WHY_BREATH, WHY_HURT, SEA_BREATH, PATCHES } from '../sound.js';
import { SPECIES } from '../../ecosystem-rt/species.js?v=34';
import * as E from '../audio/patch.js';

// (a Surface clip shaped as the mosasaur's was measured on the page (rigs/dino-sound-4/film/breath_ds3/swim.json): under the water
// at its start, its back out from about 1.8 s to 5.2 s with two breaths, back under by 6 s; 7 s long, sampled 30 times a second)
const DUR = 7, FPS = 30;
const shape = (t) => (t < 1.8 ? -3.6 + 3.6 * (t / 1.8) ** 2 : t < 5.2 ? 0.2 + 1.1 * Math.abs(Math.sin((t - 1.8) * Math.PI / 1.7)) : 0.2 - 3.8 * Math.min(1, (t - 5.2) / 0.8));
const curve = { dt: 1 / FPS, dur: DUR, top: Float32Array.from({ length: DUR * FPS + 1 }, (_, i) => shape(i / FPS)) };

test('the clip\'s top between its samples, held at its ends', () => {
  assert.ok(Math.abs(topAt(curve, 1.0) - shape(1.0)) < 1e-6);
  assert.ok(Math.abs(topAt(curve, 1.0 + 0.5 / FPS) - (shape(1.0) + shape(1.0 + 1 / FPS)) / 2) < 1e-6);
  assert.equal(topAt(curve, -1), curve.top[0]); assert.equal(topAt(curve, 99), curve.top[curve.top.length - 1]);
});

test('how high the drawn body is over the water: only while its Surface clip is what it shows', () => {
  const pose = (clip, t, w) => ({ a: { clip, t, w } });
  assert.equal(topNow(curve, pose('Swim', 2, 1), -6, 1, 0), null);
  assert.equal(topNow(curve, pose(SURFACE, 2, LEAST_W - 0.01), -6, 1, 0), null, 'still fading in: the clip before still rules');
  assert.equal(topNow(null, pose(SURFACE, 2, 1), -6, 1, 0), null, 'a model with no Surface clip (the shark)');
  const y = -6.1, s = 2.5, sea = 0.3;
  assert.ok(Math.abs(topNow(curve, pose(SURFACE, 3, 1), y, s, sea) - (y + s * topAt(curve, 3) - sea)) < 1e-9);
});

test('a breach on the frame the top goes from under the water to over it, once each time', () => {
  const B = makeBreaches(), seq = [-1, -0.5, -0.01, 0, 0.2, 0.5, 0.1, -0.2, -0.1, 0.3, 0.4, null, 0.5, 0.6, -0.1, 0.2];
  const got = seq.map((v) => B.step(7, v));
  assert.deepEqual(got.map((x, i) => (x ? i : -1)).filter((i) => i >= 0), [4, 9, 15]);
  assert.equal(B.step(8, 0.5), false, 'first seen already out: no breach (it was not seen to come up)');
});

// (the driver and the breach together, as the page does it each frame: a mosasaur that comes up for air, stays at the top a while
// as its Surface clip loops, goes down, and comes up again; the frames on which the picture's top crosses the water)
function film({ frames, surfFrom, surfTo, again }) {
  const crowd = makeCrowd({ info: () => ({ Swim: [1.4, 0.65], SwimFast: [0.8, 1.65], Idle: [5], Glide: [4, 0.52], TurnLeft: [1.4, 0.65], TurnRight: [1.4, 0.65], Bite: [1.5], Hit: [1], Die: [6], Surface: [DUR, 0.32], Dive: [3.5, 0.78] }) });
  const B = makeBreaches(), out = [], tops = [];
  for (let f = 0; f < frames; f++) {
    const surf = (f >= surfFrom && f < surfTo) || (again && f >= again[0] && f < again[1]);
    const p = crowd.step(1 / FPS, [{ id: 10000000, kind: 'mosasaur', model: 'Mosasaurus', state: surf ? ST.BREATHE : ST.WANDER, v: 0.4, x: 0, z: 0, s: 1, swim: true, turn: 0, surf, dive: false, hit: false, bite: false }]).get(10000000);
    const top = topNow(curve, p, -6, 2, -6);
    tops.push(top); if (B.step(10000000, top)) out.push(f);
  }
  return { out, tops };
}

test('the driver begins Surface from its start, under the water, so the rise is seen and the breach is in the clip', () => {
  for (let k = 0; k < 6; k++) {
    const crowd = makeCrowd({ info: () => ({ Swim: [1.4, 0.65], Idle: [5], Surface: [DUR, 0.32], Dive: [3.5, 0.78], Glide: [4, 0.5] }) });
    const id = 10000000 + k * 7919;
    for (let f = 0; f < 40 + k * 13; f++) crowd.step(1 / FPS, [{ id, kind: 'mosasaur', model: 'M', state: ST.WANDER, v: 0.5, x: 0, z: 0, s: 1, swim: true, turn: 0 }]);
    const p = crowd.step(1 / FPS, [{ id, kind: 'mosasaur', model: 'M', state: ST.BREATHE, v: 0.2, x: 0, z: 0, s: 1, swim: true, turn: 0, surf: true }]).get(id);
    assert.equal(p.a.clip, SURFACE);
    assert.ok(p.a.t < 0.1, 'Surface began at ' + p.a.t.toFixed(2) + ' s into its loop');
  }
});

test('a breath each time the picture breaks the surface: as its Surface clip rises again, and when it comes up again later', () => {
  // (up for 10 s: the clip's first rise, then its loop's second; down for 6 s; up again)
  const { out, tops } = film({ frames: 30 * 30, surfFrom: 30, surfTo: 330, again: [510, 900] });
  assert.equal(out.length, 4, 'breaches on frames ' + out.join(', '));
  for (const f of out) assert.ok(tops[f - 1] <= 0 && tops[f] > 0, 'frame ' + f + ': the top goes from ' + tops[f - 1] + ' to ' + tops[f]);
  // (and no breach while it is under the water)
  for (let f = 0; f < 900; f++) if (!out.includes(f) && tops[f] !== null && tops[f] > 0) assert.ok(tops[f - 1] !== null && tops[f - 1] > 0, 'out at ' + f + ' with no breach');
});

// (sound.js: the breath on its frame)
const kinds = SPECIES.map((s) => s.id), mosa = kinds.indexOf('mosasaur');
const patchOf = (k, why) => (why === WHY_BREATH && SEA_BREATH.kinds.includes(kinds[k]) ? SEA_BREATH.breath : why === WHY_HURT ? 'DINO — DUCK-BILL HURT' : null);
const mopts = (over = {}) => ({ patchOf, refOf: () => 0, place: (x, y) => ({ x, y: 0, z: 0 }), eye: { x: 0, y: 0, z: 0 }, now: 100, recent: [], playing: 0, speed: 1, jumped: 0, rand: () => 0.99, busy: new Map(), reachOf: (kg, why) => carryOf(kg, why === WHY_BREATH ? HEAR.breath : 1500), lenOf: () => 3.5, ...over });
const one = (id, x = 30, k = mosa) => Float32Array.from([x, 0, k, 10000, id]);

test('the breath starts on its frame: no jitter, no waiting its turn (let go instead), and one animal may breathe again as soon as its breath is over', () => {
  const o = mopts(), a = chooseMoments(one(1), WHY_BREATH, o);
  assert.equal(a.play.length, 1); assert.equal(a.play[0].delay, 0, 'never a moment late');
  // (another mosasaur breaking the surface 0.5 s later, close by: it would have had to wait a breath; now it starts then or not at all)
  const b = chooseMoments(one(2, 35), WHY_BREATH, { ...o, now: 100.5 });
  for (const c of b.play) assert.equal(c.delay, 0);
  // (the same animal: not while its breath sounds; as soon as it is over (LIMITS.breathEvery), not LIMITS.cryEvery)
  assert.equal(chooseMoments(one(1), WHY_BREATH, { ...o, now: 100 + LIMITS.breathEvery - 0.1 }).play.length, 0);
  assert.equal(chooseMoments(one(1), WHY_BREATH, { ...o, now: 100 + LIMITS.breathEvery + 0.6, recent: [] }).play.length, 1);
  assert.ok(LIMITS.breathEvery < LIMITS.cryEvery);
  // (a hurt cry keeps its old rules: jittered, its 5 s)
  const h = mopts({ rand: () => 0.5 }), hc = chooseMoments(one(3, 30, kinds.indexOf('duckbill')), WHY_HURT, h);
  assert.ok(hc.play[0].delay > 0);
  assert.equal(chooseMoments(one(3, 30, kinds.indexOf('duckbill')), WHY_HURT, { ...h, now: 100 + LIMITS.breathEvery + 0.6, recent: [] }).play.length, 0);
});

test('never at the fast speeds, nor after a skip; never the shark', () => {
  for (const speed of [60, 600, 0]) assert.equal(chooseMoments(one(1), WHY_BREATH, mopts({ speed })).play.length, 0, speed + 'x');
  assert.equal(chooseMoments(one(1), WHY_BREATH, mopts({ jumped: LIMITS.jump + 1 })).play.length, 0);
  assert.equal(chooseMoments(one(1, 30, kinds.indexOf('shark')), WHY_BREATH, mopts()).play.length, 0);
});

test('the breath\'s patch plays one breath: the first of the take\'s two parts, gone before the second begins at 1.6 s', () => {
  const P = E.PATCH_PRESETS[SEA_BREATH.breath]; assert.ok(P && PATCHES.includes(SEA_BREATH.breath));
  const clip = P.nodes.find((n) => n.type === 'clip'); assert.equal(clip.file, 'dino/sea_breath.mp3'); assert.equal(clip.start || 0, 0);
  const env = P.nodes.find((n) => n.type === 'env' && P.cables.some((c) => c.from === n.id && c.port === 'gain'));
  assert.ok(env, 'an envelope on the breath\'s loudness');
  const vca = P.cables.find((c) => c.from === env.id).to;
  assert.ok(P.cables.some((c) => c.from === clip.id && c.to === vca) && !P.cables.some((c) => c.from === clip.id && c.to !== vca), 'every way out of the recording goes through it');
  const held = (env.attack || 0) + (env.decay || 0) + env.hold, gone = held + (env.release / 3) * 2.3;   // (the engine releases with setTargetAtTime, time constant release / 3: -20 dB after 2.3 of them)
  assert.ok(held > 1.1 && gone <= 1.6, 'held ' + held.toFixed(2) + ' s, down 20 dB by ' + gone.toFixed(2) + ' s');
});

test('the page hears the breath from the picture, not from the run\'s moment, and films it from its first frame', () => {
  const src = fs.readFileSync(new URL('../island.js', import.meta.url), 'utf8');
  assert.ok(!/sound\.moments\(m\.breaths/.test(src), 'the run\'s breaths still go to the sound');
  assert.ok(src.includes('curve = surfTops[a.model], p = pose.get(a.id), top = topNow(curve, p, a.y, a.scale, L.sea), up = breaches.step(a.id, top)'));
  assert.ok(src.includes('if (up) (br || (br = [])).push('));
  const i = src.indexOf("sound.moments(Float32Array.from(br), 'breath'"), j = src.indexOf('if (sound.filming) sound.filmFrame(soundNow());');
  assert.ok(i > 0 && j > i, 'the film\'s frame of loudness is taken after the breath is made');
  const snd = fs.readFileSync(new URL('../sound.js', import.meta.url), 'utf8');
  assert.ok(/place\(v, true\); voices\.add\(v\)/.test(snd), 'a filmed voice placed at once');
});
