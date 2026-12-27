// The Dino Lab's sound rules, checked without a browser:   nice -n 10 node --test labs/dino/tests/sound.test.mjs
// Which calls are heard, how loud by distance, left and right, never more than a few at once, a herd's calls staggered and
// thinned, only at the speeds that play, and the copy of the Sound Lab's engine this lab plays them with.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { heardGain, panOf, chooseCalls, chooseMoments, pitchOf, groupMiddles, carryOf, CALL_SOUNDS, HURT_SOUNDS, SEA_BREATH, NO_HURT, GROUPS, PATCHES, HEAR, LIMITS, PITCH, PATCH_FILE, CALL_STRIDE, MOMENT_STRIDE, WHY_HURT, WHY_BREATH } from '../sound.js';
import { CALL_STRIDE as ENGINE_STRIDE } from '../../ecosystem-rt/engine.js?v=42';
import { SPECIES } from '../../ecosystem-rt/species.js?v=37';
import * as E from '../audio/patch.js';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const DUCK = SPECIES.findIndex((s) => s.id === 'duckbill'), RAPTOR = SPECIES.findIndex((s) => s.id === 'raptor'), SEA = SPECIES.findIndex((s) => s.id === 'mosasaur');
const kinds = SPECIES.map((s) => s.id);
const byCall = new Map(CALL_SOUNDS.map((c) => [kinds.indexOf(c.kind) + ':' + c.why, c.patch]));
// (DINO SOUND 3: the hurt cries and the breath, as the lab's player maps them)
for (const c of HURT_SOUNDS) byCall.set(kinds.indexOf(c.kind) + ':' + WHY_HURT, c.patch);
for (const k of SEA_BREATH.kinds) byCall.set(kinds.indexOf(k) + ':' + WHY_BREATH, SEA_BREATH.breath);
const patchOf = (k, why) => byCall.get(k + ':' + why) || null;
// (a run's spot on the land as the lab places it: flat ground here, the camera's eye at the origin, 2 m up)
const place = (x, y) => ({ x, y: 0, z: y });
const eye = { x: 0, y: 2, z: 0 };
const calls = (...list) => Float32Array.from(list.flatMap((c) => [c.x, c.y, c.k ?? DUCK, c.why ?? 2, c.r ?? 1500, c.kg ?? 0]));
const rng = (seed = 7) => { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; };
const LAND = SPECIES.map((sp, k) => (sp.sea ? -1 : k)).filter((k) => k >= 0);
const opts = (over = {}) => ({ patchOf, place, eye, now: 100, recent: [], playing: 0, speed: 1, jumped: 0.5, rand: rng(), ...over });

test('every land group\'s call and warning plays, each with its own patch; the sea animals have none', () => {
  // (why 2 a warning plays the group's warning; 0 a male on his ground, 1 a male calling females and 3 a female calling a male
  // all play its call)
  assert.equal(Object.keys(GROUPS).length, 8);
  assert.equal(PATCHES.length, 16 + 8 + 1, 'the calls and warnings, the 8 hurt cries and the breath');
  const kindsIn = Object.values(GROUPS).flatMap((g) => g.kinds);
  assert.deepEqual([...kindsIn].sort(), SPECIES.filter((sp) => !sp.sea).map((sp) => sp.id).sort(), 'every land kind is in one group');
  for (const sp of SPECIES) {
    const k = kinds.indexOf(sp.id), g = Object.values(GROUPS).find((q) => q.kinds.includes(sp.id));
    for (const why of [0, 1, 2, 3]) assert.equal(patchOf(k, why), sp.sea ? null : why === 2 ? g.warning : g.call, sp.id + ' why ' + why);
  }
  const r = chooseCalls(calls({ x: 30, y: 0 }, { x: 0, y: 400, k: RAPTOR, why: 0 }, { x: 0, y: -500, k: SEA, why: 1 }, { x: -700, y: 0, why: 3 }), opts());
  assert.deepEqual(r.play.map((c) => c.patch), ['DINO — DUCK-BILL WARNING', 'DINO — RAPTOR CALL', 'DINO — DUCK-BILL CALL']);
  assert.equal(r.dropped['other call'], 1);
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
  for (let i = 0; i < 6; i++) far.push({ x: 50 + i * 400, y: 0, r: 4000, k: LAND[i] });
  const r = chooseCalls(calls(...far), opts());
  assert.equal(r.play.length, LIMITS.most);
  assert.deepEqual(r.play.map((c) => c.x), [50, 450, 850]);
  assert.equal(r.dropped['most at once'], 6 - LIMITS.most);
  const r2 = chooseCalls(calls({ x: 40, y: 0 }), opts({ playing: LIMITS.most }));
  assert.equal(r2.play.length, 0);
});

test('one herd calling at once: only the nearest LIMITS.herdMost, the second answering the first a breath later; then quiet for LIMITS.herdWin', () => {
  const recent = [];
  const r = chooseCalls(calls({ x: 60, y: 0 }, { x: 40, y: 10 }, { x: 80, y: -20 }, { x: 50, y: 30 }), opts({ recent }));
  assert.equal(r.play.length, LIMITS.herdMost);
  assert.deepEqual(r.play.map((c) => c.x), [40, 50]);
  assert.ok(r.play[0].delay <= LIMITS.jitter, 'the first starts within a moment');
  assert.ok(r.play[1].delay - r.play[0].delay >= LIMITS.breath - LIMITS.jitter - 1e-9, 'never two of a herd within a breath');
  assert.ok(r.play[1].delay <= r.play[0].delay + LIMITS.stagger[1] + LIMITS.jitter);
  assert.equal(r.dropped.herd, 2);
  const again = chooseCalls(calls({ x: 45, y: 5 }), opts({ recent, now: 100 + LIMITS.herdWin - 0.5 }));
  assert.equal(again.play.length, 0, 'the same herd a moment later: let go');
  const raptor = chooseCalls(calls({ x: 45, y: 5, k: RAPTOR }), opts({ recent, now: 101 }));
  assert.equal(raptor.play.length, 1, 'another kind in the same place is heard: a herd is of one kind');
  const later = chooseCalls(calls({ x: 45, y: 5 }), opts({ recent, now: 100 + LIMITS.herdWin + 1.5 }));
  assert.equal(later.play.length, 1, 'the herd again once its moment has passed');
});

test('the same kind never twice in a breath: another herd of a kind just heard waits for the breath, or is let go', () => {
  const recent = [];
  const a = chooseCalls(calls({ x: 40, y: 0 }), opts({ recent }));
  assert.equal(a.play.length, 1);
  const b = chooseCalls(calls({ x: 40 + LIMITS.herdR + 200, y: 0 }), opts({ recent, now: 100.4 }));
  assert.equal(b.play.length, 1);
  assert.ok(100.4 + b.play[0].delay >= 100 + a.play[0].delay + LIMITS.breath - 1e-9, 'it waits until a breath after the first');
  const c = chooseCalls(calls({ x: 40 + 2 * LIMITS.herdR + 400, y: 0 }, { x: -40 - LIMITS.herdR - 200, y: 0 }), opts({ recent, now: 100.5 }));
  for (const q of c.play) for (const p of recent.filter((x) => x.t < 100.5)) assert.ok(Math.abs(100.5 + q.delay - (p.t + p.delay)) >= LIMITS.breath - 1e-9);
  assert.ok((c.dropped['same kind in a breath'] || 0) >= 1, 'a third waiting past LIMITS.wait is let go');
});

test('one kind at most LIMITS.kindPerMin times a minute: a herd warning on and on is heard now and then, another kind still goes', () => {
  const recent = []; let played = 0, raptor = 0;
  for (let t = 0; t < 120; t += 1) {
    const far = (t % 2) * 700;
    const r = chooseCalls(calls({ x: 40 + far, y: 0 }, ...(t % 20 === 5 ? [{ x: 0, y: 60, k: RAPTOR, why: 0 }] : [])), opts({ recent, now: 1000 + t }));
    for (const c of r.play) { if (c.k === DUCK) played++; else raptor++; }
  }
  assert.ok(played <= 2 * LIMITS.kindPerMin && played >= 2 * LIMITS.kindPerMin - 2, 'duck-bills heard ' + played + ' times in two minutes');
  assert.equal(raptor, 6, 'every raptor call heard');
});

test('the nearest and the rarest first: a kind heard less lately goes before one heard often, as loud', () => {
  const recent = [];
  for (let i = 0; i < 6; i++) recent.push({ t: 60 + i * 5, x: 5000, y: 5000, k: DUCK, delay: 0 });
  const r = chooseCalls(calls({ x: 100, y: 0 }, { x: 0, y: 110, k: RAPTOR, why: 0 }, { x: -120, y: 0, k: SEA + 0 }), opts({ recent, playing: LIMITS.most - 1 }));
  assert.equal(r.play.length, 1);
  assert.equal(r.play[0].patch, 'DINO — RAPTOR CALL', 'the raptor, a little farther but not heard for a minute, goes first');
  const near = chooseCalls(calls({ x: 30, y: 0 }, { x: 0, y: 400, k: RAPTOR, why: 0 }), opts({ recent: recent.slice(0, 1), playing: LIMITS.most - 1 }));
  assert.equal(near.play[0].patch, 'DINO — DUCK-BILL WARNING', 'far nearer wins over a little rarer');
});

test('young ones higher, the biggest lower (DS-31): by the caller\'s weight against its group\'s middle, within bounds', () => {
  const mid = groupMiddles({ duckbill: [3800, 3600, 5600, 2200], scavenger: [3], eggthief: [36], mammal: [0.3], tyrant: [7210, 6800], midhunter: [1800, 2000, 1500, 680], fisher: [7400] });
  assert.ok(Math.abs(mid.duckbill - Math.sqrt(2200 * 5600)) < 1e-6);
  assert.equal(mid.scavenger, mid.eggthief, 'a group shares one middle');
  assert.ok(Math.abs(pitchOf(mid.duckbill, mid.duckbill)) < 1e-12, 'a middling grown one: as recorded');
  assert.ok(pitchOf(5600, mid.duckbill) < -0.8 && pitchOf(5600, mid.duckbill) > -2, 'an Edmontosaurus a little lower');
  assert.ok(pitchOf(2200, mid.duckbill) > 0.8, 'an Ouranosaurus a little higher');
  assert.ok(pitchOf(3, mid.scavenger) > pitchOf(36, mid.scavenger) + 3, 'a Compsognathus clearly higher than an Oviraptor');
  // (a hatchling: clearly higher and shorter, never past PITCH.high (a fifth up: half again as fast); the biggest never past PITCH.low)
  const hatch = pitchOf(10, mid.duckbill), half = pitchOf(3800 / 8, mid.duckbill);
  assert.ok(hatch > 6 && hatch <= PITCH.high, 'a hatchling ' + hatch.toFixed(2));
  assert.ok(half > 3 && half < hatch, 'a half-grown one in between ' + half.toFixed(2));
  assert.ok(pitchOf(0.001, 1e6) <= PITCH.high && pitchOf(1e9, 1) >= -PITCH.low);
  assert.ok(Math.pow(2, PITCH.high / 12) <= 1.5 + 1e-9 && Math.pow(2, -PITCH.low / 12) >= 0.8, 'never a chipmunk or a slowed tape');
  for (let kg = 1; kg < 1e5; kg *= 1.3) assert.ok(pitchOf(kg, 1000) > pitchOf(kg * 1.3, 1000), 'smooth: heavier is always lower');
  assert.equal(pitchOf(0, 1000), 0, 'a caller gone (weight 0): as recorded');
  // (in a frame: the sixth number is the caller's weight)
  const refOf = (k) => (k === DUCK ? mid.duckbill : 0);
  const r = chooseCalls(calls({ x: 30, y: 0, kg: 10 }, { x: 0, y: 900, kg: 5600 }), opts({ refOf }));
  assert.ok(r.play[0].size > 6 && Math.abs(r.play[0].semi - r.play[0].size) <= LIMITS.semi + 1e-9);
  assert.ok(r.play[1].size < -0.8);
  assert.equal(CALL_STRIDE, 6); assert.equal(ENGINE_STRIDE, CALL_STRIDE, 'the engine sends six numbers a call');
});

test('never the same twice: each call a little higher or lower and louder or softer, within the limits', () => {
  const far = [];
  for (let i = 0; i < 3; i++) far.push({ x: 30 + i * 500, y: 0, k: LAND[i] });
  const semis = new Set(), louds = new Set();
  for (let s = 1; s < 8; s++) for (const c of chooseCalls(calls(...far), opts({ rand: rng(s * 31) })).play) {
    assert.ok(Math.abs(c.semi - c.size) <= LIMITS.semi);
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
  assert.match(PATCH_FILE, /^\.\/audio\/patch\.js\?v=\d+$/);          // (the number itself moves with every change of the file)
  assert.equal(CALL_SOUNDS.length, 15 * 4);
  for (const name of PATCHES) {
    const P = E.PATCH_PRESETS[name];
    assert.ok(P, name);
    assert.equal(E.clipsOf(P).length, 1, name);
    for (const f of E.clipsOf(P)) assert.ok(fs.statSync(here('../audio/clips/' + f)).size > 5000, f);   // (the shortest, the little ones' hurt cry: 1 s, 8 KB)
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

// ---------------------------------------------------------------- DINO SOUND 3: the hurt cries and the breath ----
const kindOf = (id) => kinds.indexOf(id);
// (a frame's moments: x, y, kind, kg, id)
const moments = (...list) => Float32Array.from(list.flatMap((m) => [m.x, m.y, m.k ?? DUCK, m.kg ?? 3000, m.id ?? 1]));
const mopts = (over = {}) => ({ ...opts(), busy: new Map(), reachOf: (kg, why) => carryOf(kg, why === WHY_BREATH ? HEAR.breath : 1500), lenOf: () => 2, ...over });

test('a hurt cry for every land group as its calls go (the small mammal silent), a breath only for the three that breathe air', () => {
  assert.equal(MOMENT_STRIDE, 5);
  for (const sp of SPECIES) {
    const g = Object.values(GROUPS).find((q) => q.kinds.includes(sp.id)), k = kindOf(sp.id);
    assert.equal(patchOf(k, WHY_HURT), sp.sea || NO_HURT.includes(sp.id) ? null : g.hurt, sp.id + ' hurt');
    assert.equal(patchOf(k, WHY_BREATH), ['mosasaur', 'plesio', 'turtle'].includes(sp.id) ? SEA_BREATH.breath : null, sp.id + ' breath');
  }
  assert.deepEqual(NO_HURT, ['mammal']);
  assert.equal(new Set(Object.values(GROUPS).map((g) => g.hurt)).size, 8);
  const r = chooseMoments(moments({ x: 30, y: 0, id: 1 }, { x: 0, y: 50, k: kindOf('mammal'), id: 2 }, { x: 0, y: -40, k: kindOf('shark'), id: 3 }), WHY_HURT, mopts());
  assert.deepEqual(r.play.map((c) => [c.patch, c.id]), [['DINO — DUCK-BILL HURT', 1]]);
  assert.equal(r.dropped['other call'], 2);
  const b = chooseMoments(moments({ x: 30, y: 0, k: kindOf('mosasaur'), kg: 10000, id: 4 }, { x: 0, y: 20, k: kindOf('shark'), id: 5 }), WHY_BREATH, mopts());
  assert.deepEqual(b.play.map((c) => [c.patch, c.id]), [['DINO — SEA BREATH', 4]]);
});

test('one animal\'s cry is not started again while its last one sounds, nor within LIMITS.cryEvery s, nor twice in one frame; then it may cry again', () => {
  const o = mopts({ lenOf: () => 2.5 });
  const a = chooseMoments(moments({ x: 30, y: 0, id: 9 }, { x: 31, y: 0, id: 9 }), WHY_HURT, o);
  assert.equal(a.play.length, 1); assert.equal(a.dropped['still sounding'], 1);
  const until = 100 + a.play[0].delay + Math.max(2.5, LIMITS.cryEvery);
  assert.ok(LIMITS.cryEvery >= 3 && LIMITS.cryEvery <= 8);
  for (const t of [100.5, 101.5, 100 + a.play[0].delay + 2.6, until - 0.05]) assert.equal(chooseMoments(moments({ x: 30, y: 0, id: 9 }), WHY_HURT, { ...o, now: t }).play.length, 0, 'at ' + t);
  const other = chooseMoments(moments({ x: 0, y: 900, id: 10 }), WHY_HURT, { ...o, now: 101 });
  assert.equal(other.play.length, 1, 'another of its kind, out of its herd, a breath later: heard');
  assert.equal(chooseMoments(moments({ x: 30, y: 0, id: 9 }), WHY_HURT, { ...o, now: until + 1.6 }).play.length, 1, 'once its cry is over');
  const long = mopts({ lenOf: () => LIMITS.cryEvery + 2 }), l1 = chooseMoments(moments({ x: 30, y: 0, id: 4 }), WHY_HURT, long);
  assert.equal(chooseMoments(moments({ x: 30, y: 0, id: 4 }), WHY_HURT, { ...long, now: 100 + l1.play[0].delay + LIMITS.cryEvery + 1 }).play.length, 0, 'a long cry is never cut across by its own next');
});

test('a hunt with many blows is no machine gun: a minute of a pack biting two duck-bills every half second', () => {
  const o = mopts({ lenOf: () => 1.7 }); const starts = [];
  for (let t = 0; t < 60; t += 0.5) {
    const r = chooseMoments(moments({ x: 40, y: 0, id: 1 }, { x: 44, y: 3, id: 2 }, ...(t % 2 === 0 ? [{ x: 42, y: -3, k: RAPTOR, kg: 60, id: 3 }] : [])), WHY_HURT, { ...o, now: 100 + t });
    for (const c of r.play) starts.push([100 + t + c.delay, c.k, c.id]);
  }
  const duck = starts.filter((s) => s[1] === DUCK), rap = starts.filter((s) => s[1] === RAPTOR);
  assert.ok(duck.length <= LIMITS.kindPerMin && rap.length <= LIMITS.kindPerMin, 'one kind\'s cries at most ' + LIMITS.kindPerMin + ' a minute: ' + duck.length + ', ' + rap.length);
  assert.ok(duck.length >= 4 && rap.length >= 4, 'but heard: ' + duck.length + ', ' + rap.length);
  starts.sort((a, b) => a[0] - b[0]);
  for (const s of starts) assert.ok(starts.filter((q) => q[0] <= s[0] && q[0] + 1.7 > s[0]).length <= 2, 'at most one of each kind sounding at a time');
  console.log('# a minute of blows: ' + duck.length + ' duck-bill cries and ' + rap.length + ' raptor cries, at ' + starts.map((q) => (q[0] - 100).toFixed(1)).join(' '));
  for (const id of [1, 2, 3]) { const s = starts.filter((q) => q[2] === id); for (let i = 1; i < s.length; i++) assert.ok(s[i][0] - s[i - 1][0] >= LIMITS.cryEvery - 1e-9, 'one animal at most once in ' + LIMITS.cryEvery + ' s'); }
  for (const s of duck) assert.ok(duck.filter((q) => q[0] >= s[0] && q[0] < s[0] + LIMITS.herdWin).length <= LIMITS.herdMost, 'of one fight, ' + LIMITS.herdMost + ' at most in ' + LIMITS.herdWin + ' s');
});

test('the cries are counted apart from the calls: a herd that warned all minute still cries when bitten, and the calls keep their 8', () => {
  const recent = []; let t = 0;
  for (; recent.filter((q) => q.k === DUCK).length < LIMITS.kindPerMin; t += 1) chooseCalls(calls({ x: 40 + (t % 2) * 700, y: 0 }), opts({ recent, now: 100 + t }));
  assert.ok(t < 40, 'the duck-bills\' warnings used their minute in ' + t + ' s');
  const before = chooseCalls(calls({ x: 40, y: 400 }), opts({ recent, now: 100 + t + 3 }));
  assert.equal(before.dropped['kind a minute'], 1, 'a warning more is let go');
  const r = chooseMoments(moments({ x: 300, y: 0, id: 7 }), WHY_HURT, mopts({ recent, now: 100 + t + 6 }));
  assert.equal(r.play.length, 1, 'a bitten duck-bill is still heard');
  const after = chooseCalls(calls({ x: -400, y: 0 }), opts({ recent, now: 100 + t + 9 }));
  assert.equal(after.dropped['kind a minute'], 1, 'and its cry did not give the warnings a place back');
});

test('the breath is a quiet sound of the water: heard near, not from inland; pitched by weight; at 1x and 10x only', () => {
  const mosa = kindOf('mosasaur'), turtle = kindOf('turtle');
  assert.ok(carryOf(10000, HEAR.breath) < 400, 'the biggest mosasaur\'s breath carries ' + Math.round(carryOf(10000, HEAR.breath)) + ' m');
  assert.ok(carryOf(3000, 1500) > 1500, 'a hurt duck-bill carries as far as its call');
  const near = chooseMoments(moments({ x: 60, y: 0, k: mosa, kg: 10000, id: 1 }), WHY_BREATH, mopts());
  assert.equal(near.play.length, 1);
  const inland = chooseMoments(moments({ x: 500, y: 0, k: mosa, kg: 10000, id: 2 }), WHY_BREATH, mopts());
  assert.equal(inland.play.length, 0); assert.equal(inland.dropped['too far'], 1);
  const mid = groupMiddles({ mosasaur: [10000], plesio: [350], turtle: [2200] });
  assert.ok(Math.abs(mid.mosasaur - Math.sqrt(350 * 10000)) < 1e-6 && mid.plesio === mid.turtle);
  const refOf = (k) => mid[kinds[k]] || 0;
  const r = chooseMoments(moments({ x: 10, y: 0, k: turtle, kg: 2, id: 5 }, { x: 0, y: 2000, k: mosa, kg: 10000, id: 6 }), WHY_BREATH, mopts({ refOf, reachOf: () => 5000 }));
  assert.ok(r.play[0].size > 6, 'a hatchling turtle higher: ' + r.play[0].size.toFixed(2));
  assert.ok(r.play[1].size < -2, 'the biggest mosasaur lower: ' + r.play[1].size.toFixed(2));
  for (const speed of [60, 600, 0]) assert.equal(chooseMoments(moments({ x: 10, y: 0, k: mosa, id: 7 }), WHY_BREATH, mopts({ speed })).play.length, 0, 'at ' + speed);
  assert.equal(chooseMoments(moments({ x: 10, y: 0, id: 8 }), WHY_HURT, mopts({ jumped: LIMITS.jump + 1 })).play.length, 0, 'not after a skip');
  assert.equal(chooseMoments(moments({ x: 10, y: 0, id: 8 }), WHY_HURT, mopts({ speed: 10 })).play.length, 1);
});
