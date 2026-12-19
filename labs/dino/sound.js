// THE DINO LAB HEARD (DINO SOUND 1). The game's maker, 2026-12-18, asked whether the lab should play the duck-bills'
// warning call when one spots a hunter: "Yes: play the duck-bill warning I pick, louder the nearer the camera is".
// Only the duck-bills' warning plays here; the other sounds of the island come later by the same road:
//   1. the recording prepared into the Sound Lab's clips/dino/ (~/pw/space-math/rigs/dino-sound-1/make_clip.sh <key>)
//   2. a patch with a CLIP node naming it, written in the Sound Lab's sounds/dino.js
//   3. node tools/sync.mjs dino <this lab>/audio/patch.js   (the engine, the dino sounds, and the recordings beside it)
//   4. a line in CALL_SOUNDS below: which calls (kind, why) play which patch
// No sound is made or wired here: every sound is a Sound Lab patch played by this lab's copy of the Sound Lab's engine
// (audio/patch.js, made by tools/sync.mjs: never edit it).
//
// THE RULES (plain, no page: tests/sound.test.mjs checks each):
//   - which calls: the frame's `calls` (five numbers each: x, y, kind, why, how far it carries); a call plays when its kind
//     and why are in CALL_SOUNDS. The kind is the simulation's kind number (SPECIES index: 7 the duck-bills), not the
//     species inside it (the frame does not carry that); why 2 is a warning call.
//   - how loud: full within HEAR.near metres of the camera, then softer as one over the distance (as Mathwood's animals),
//     and faded out to nothing at the distance the call carries (its own r: a duck-bill's carries 0.7 to 2.3 km), so a
//     call is never heard from farther than it carries. Left or right by where it is on the screen (equal power).
//   - never the same twice, never in step: each call a little higher or lower (LIMITS.semi semitones, a few percent of
//     speed) and louder or softer (LIMITS.loud), and started a moment late (LIMITS.jitter).
//   - never a chorus: of the calls of one herd (within LIMITS.herdR metres of one another) within LIMITS.herdWin seconds,
//     only the nearest LIMITS.herdMost play, the second LIMITS.stagger seconds after the first; at most LIMITS.most at
//     once; one too quiet to hear (under HEAR.least) takes no place.
//   - at which speeds: calls play at 1x and 10x only (LIMITS.speeds). Measured on the island (SM/DINO_SOUND_1.md): at 1x
//     about 3 duck-bill warnings a real minute on average, up to 32 in the busiest; at 60x that is 3 a second, at 600x the
//     animals jump about: no calls. A frame that covers more than LIMITS.jump seconds of the run (a skip) plays none.
//
//   const S = makeDinoSound({ store })      S.heard(calls, { speed, jumped, now, place })   for each frame message
//   S.update(eye, right, now)               each drawn frame: the voices' loudness and side as the camera moves
//   S.on / S.volume / S.setOn(v) / S.setVolume(v)   (kept in this browser, localStorage 'dinolab.sound')
//   S.state()   for the rigs: { woken, played, dropped, log }    S.film(on)   record for a film instead of playing
export const PATCH_FILE = './audio/patch.js?v=1';
// which calls play which patch: [kind id (species.js), why (0 a male on his ground, 1 a male calling females, 2 a warning)]
export const CALL_SOUNDS = [{ kind: 'duckbill', why: 2, patch: 'DINO — DUCK-BILL WARNING' }];
// how a call is heard: full within `near` m; as near / distance beyond; faded to nothing over the last `edge` share of
// how far it carries; under `least` it is not played. `air`: the open air's echo a call keeps, louder in share far off.
export const HEAR = { near: 25, edge: 0.4, least: 0.01, air: 0.6 };
export const LIMITS = { most: 3, herdR: 300, herdWin: 4, herdMost: 2, stagger: [0.35, 0.8], jitter: 0.12, semi: 0.6, loud: [0.8, 1], speeds: [1, 10], jump: 10 };
const KEY = 'dinolab.sound';

// ---- the rules ----
// how loud a call `d` metres from the camera is, 0..1, for a call that carries `r` metres
export function heardGain(d, r, H = HEAR) {
  if (!(r > 0) || d >= r) return 0;
  const g = d <= H.near ? 1 : H.near / d;
  const e = (r - d) / (H.edge * r);
  return e >= 1 ? g : g * e * e * (3 - 2 * e);
}
// left (-1) to right (1): where the call is across the camera's view (`right`: the camera's right, a unit vector)
export function panOf(dx, dy, dz, right) {
  const d = Math.hypot(dx, dy, dz); if (d < 1e-6) return 0;
  return Math.max(-1, Math.min(1, (dx * right.x + dy * right.y + dz * right.z) / d));
}
// the calls of a frame that are to play, the nearest first, each with when (delay, s), how loud and how high
//   calls: Float32Array of five numbers a call; o: { patchOf(k, why) -> name or null, place(x, y) -> {x, y, z},
//   eye {x, y, z}, now (s), recent [{ t, x, y }] (calls started lately: kept and trimmed here), playing (how many now),
//   speed, jumped (s of the run this frame covers), rand }
// returns { play: [{ patch, x, y, at {x, y, z}, d, r, gain, delay, semi, loud }], dropped: { why: count } }
export function chooseCalls(calls, o, L = LIMITS) {
  const rand = o.rand || Math.random, dropped = {}, drop = (w, n = 1) => { dropped[w] = (dropped[w] || 0) + n; };
  const out = [], n = calls ? Math.floor(calls.length / 5) : 0;
  if (!n) return { play: out, dropped };
  if (!L.speeds.includes(o.speed)) { drop('speed', n); return { play: out, dropped }; }
  if (o.jumped > L.jump) { drop('jump', n); return { play: out, dropped }; }
  const cand = [];
  for (let i = 0; i < n; i++) {
    const x = calls[i * 5], y = calls[i * 5 + 1], k = calls[i * 5 + 2], why = calls[i * 5 + 3], r = calls[i * 5 + 4];
    const patch = o.patchOf(k, why); if (!patch) { drop('other call'); continue; }
    const at = o.place(x, y), d = Math.hypot(at.x - o.eye.x, at.y - o.eye.y, at.z - o.eye.z), gain = heardGain(d, r);
    if (gain < HEAR.least) { drop('too far'); continue; }
    cand.push({ patch, x, y, at, d, r, gain });
  }
  cand.sort((a, b) => a.d - b.d);
  const recent = o.recent; while (recent.length && o.now - recent[0].t > L.herdWin) recent.shift();
  let playing = o.playing;
  for (const c of cand) {
    if (playing >= L.most) { drop('most at once'); continue; }
    const herd = recent.filter((q) => Math.hypot(q.x - c.x, q.y - c.y) <= L.herdR);
    if (herd.length >= L.herdMost) { drop('herd'); continue; }
    // (the first of a herd now starts within a moment; a later one a stagger after the last of its herd started)
    const lastAt = herd.reduce((m, q) => Math.max(m, q.t + q.delay), -Infinity);
    const jitter = rand() * L.jitter, after = lastAt > -Infinity ? Math.max(0, lastAt - o.now) + L.stagger[0] + rand() * (L.stagger[1] - L.stagger[0]) : 0;
    const delay = after + jitter;
    const semi = (rand() * 2 - 1) * L.semi, loud = L.loud[0] + rand() * (L.loud[1] - L.loud[0]);
    out.push({ ...c, delay, semi, loud });
    recent.push({ t: o.now, x: c.x, y: c.y, delay });
    playing++;
  }
  return { play: out, dropped };
}

// ---- the player ----
export function makeDinoSound({ store = KEY, kinds = [] } = {}) {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(store) || '{}') || {}; } catch (e) { /* no storage: the defaults */ }
  const S = { on: saved.on !== false, volume: Number.isFinite(+saved.volume) ? Math.max(0, Math.min(1, +saved.volume)) : 0.8, woken: false, ready: false, played: 0, dropped: {}, log: [], filming: false };
  const keep = () => { try { localStorage.setItem(store, JSON.stringify({ on: S.on, volume: S.volume })); } catch (e) { /* not kept */ } };
  const level = () => (S.on ? S.volume * S.volume : 0);   // (heard as louder in even steps)
  const kindNo = new Map(kinds.map((id, i) => [id, i]));
  const byCall = new Map(CALL_SOUNDS.map((c) => [kindNo.get(c.kind) + ':' + c.why, c.patch]));
  const patchOf = (k, why) => byCall.get(k + ':' + why) || null;
  const recent = [], voices = new Set();
  let ctx = null, master = null, revIn = null, E = null, eye = { x: 0, y: 1e9, z: 0 }, right = { x: 1, y: 0, z: 0 }, nextId = 1;
  // (the first touch of the page: a browser plays nothing before one. The engine and the recordings are fetched then,
  // decoded by the browser off this page's thread; a call before they are in is let go)
  async function wake() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume().catch(() => {}); return; }
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext); if (!AC) return;
    try { ctx = new AC(); } catch (e) { return; }
    S.woken = true;
    master = ctx.createGain(); master.gain.value = level(); master.connect(ctx.destination);
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    try {
      E = await import(PATCH_FILE);
      const rev = ctx.createConvolver(); rev.buffer = E.makeImpulse(ctx, 1.6, 3.2); rev.connect(master);
      revIn = ctx.createGain(); revIn.connect(rev);
      await Promise.all(CALL_SOUNDS.map((c) => E.PATCH_PRESETS[c.patch] ? E.loadPatchClips(ctx, E.PATCH_PRESETS[c.patch]) : console.error('Dino Lab sound: no Sound Lab patch \'' + c.patch + '\' in audio/patch.js (sync it from the Sound Lab: node tools/sync.mjs dino <this lab>/audio/patch.js)')));
      S.ready = true;
    } catch (e) { console.error('Dino Lab sound: the Sound Lab\'s engine (audio/patch.js) did not load, so nothing plays', e); }
  }
  if (typeof addEventListener === 'function') for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, wake, { capture: true, passive: true });
  // (one call's voice: its loudness and side as the camera moves, its echo in the air)
  function voice(c, t) {
    const P = E.PATCH_PRESETS[c.patch]; if (!P) return null;
    const v = { id: nextId++, c, ...wire(ctx, master, revIn) };
    place(v, true);
    v.h = E.playPatch(ctx, null, v.g, v.air, E.voicePatch(P, { semi: c.semi, gain: c.loud }), () => { voices.delete(v); setTimeout(() => { try { v.g.disconnect(); v.air.disconnect(); if (v.pan) v.pan.disconnect(); } catch (e) { /* gone */ } }, 300); }, { at: t });
    return v;
  }
  // (a voice's loudness and side from where the camera is now; the echo falls off more slowly than the call itself)
  function place(v, first) {
    const c = v.c, d = Math.hypot(c.at.x - eye.x, c.at.y - eye.y, c.at.z - eye.z), gn = heardGain(d, c.r), p = panOf(c.at.x - eye.x, c.at.y - eye.y, c.at.z - eye.z, right);
    v.gain = gn; v.side = p;
    if (!ctx || !v.g) return;
    const t = ctx.currentTime;
    if (first) { v.g.gain.value = gn; v.air.gain.value = Math.sqrt(gn) * HEAR.air; if (v.pan) v.pan.pan.value = p; return; }
    v.g.gain.setTargetAtTime(gn, t, 0.05); v.air.gain.setTargetAtTime(Math.sqrt(gn) * HEAR.air, t, 0.05); if (v.pan) v.pan.pan.setTargetAtTime(p, t, 0.05);
  }
  // a frame message's calls. `now`: the lab's clock in seconds (a film's own); `place(x, y)`: a spot of the run on the land
  S.heard = (calls, { speed, jumped = 0, now, place: where, rand = Math.random } = {}) => {
    if (!calls || !calls.length) return [];
    const live = S.filming ? [...voices].filter((v) => now < v.t + v.len).length : voices.size;
    const r = chooseCalls(calls, { patchOf, place: where, eye, now, recent, playing: live, speed, jumped, rand });
    for (const k in r.dropped) S.dropped[k] = (S.dropped[k] || 0) + r.dropped[k];
    for (const c of r.play) {
      S.log.push({ t: now, delay: c.delay, patch: c.patch, x: c.at.x, y: c.at.y, z: c.at.z, d: Math.round(c.d), r: Math.round(c.r), gain: +c.gain.toFixed(4), semi: +c.semi.toFixed(3), loud: +c.loud.toFixed(3) });
      if (S.log.length > 400) S.log.shift();
      if (S.filming) { const len = E && E.PATCH_PRESETS[c.patch] ? E.patchAutoStopTime(E.voicePatch(E.PATCH_PRESETS[c.patch], { semi: c.semi })) || 4 : 4; voices.add({ id: nextId++, c, t: now + c.delay, len }); S.played++; continue; }
      if (!ctx || ctx.state !== 'running' || !S.ready || !level()) { S.dropped['not heard yet'] = (S.dropped['not heard yet'] || 0) + 1; continue; }
      const v = voice(c, ctx.currentTime + c.delay); if (v) { voices.add(v); S.played++; }
    }
    return r.play;
  };
  // each drawn frame: where the ears are (the camera) and which way is right on the screen
  S.update = (e, rt, now) => {
    eye = { x: e.x, y: e.y, z: e.z }; right = { x: rt.x, y: rt.y, z: rt.z };
    if (S.filming) { for (const v of voices) if (now > v.t + v.len + 0.5) voices.delete(v); else place(v, false); return; }
    for (const v of voices) place(v, false);
  };
  S.setOn = (on) => { S.on = !!on; keep(); if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05); if (S.on) wake(); };
  S.setVolume = (x) => { S.volume = Math.max(0, Math.min(1, +x || 0)); keep(); if (master) master.gain.setTargetAtTime(level(), ctx.currentTime, 0.05); };
  S.playing = () => voices.size;
  S.state = () => ({ woken: S.woken, ready: S.ready, on: S.on, volume: S.volume, played: S.played, dropped: { ...S.dropped }, log: S.log.slice() });
  // FILMS (the rigs): nothing is played live; each call is kept on the film's own clock, with every film frame's loudness
  // and side of each call sounding then (filmFrame, after update), and renderFilm renders the film's whole sound with this
  // same engine and these same voices (their echo, loudness and side as here), offline
  let F = null;
  S.film = async (on) => {
    S.filming = !!on; voices.clear(); F = on ? { all: [], frames: [] } : null; if (!on) return;
    if (!E) E = await import(PATCH_FILE);
    // (the recordings in before the film starts, so each call's length is known: decoded by an offline context, no page sound)
    const oc = new OfflineAudioContext(1, 1, 44100);
    for (const c of CALL_SOUNDS) if (E.PATCH_PRESETS[c.patch]) await E.loadPatchClips(oc, E.PATCH_PRESETS[c.patch]);
  };
  const add0 = S.heard;
  S.heard = (calls, o) => { const before = new Set(voices); const r = add0(calls, o); if (F) for (const v of voices) if (!before.has(v)) F.all.push(v); return r; };
  S.filmFrames = () => (F ? F.frames : []);
  S.filmFrame = (now) => { if (F) F.frames.push({ t: now, v: [...voices].map((v) => [v.id, +(v.gain || 0).toFixed(5), +(v.side || 0).toFixed(4)]) }); };
  S.filmVoices = () => (F ? F.all.map((v) => ({ id: v.id, t: v.t, patch: v.c.patch, semi: v.c.semi, loud: v.c.loud, d: Math.round(v.c.d) })) : []);
  // the film's sound, from `t0` to `t1` (s of the film's clock), as two channels of 44.1 kHz samples. `frames`: which of
  // the recorded frames to take each voice's loudness and side from (a rig filming two views of one moment passes each
  // view's own)
  S.renderFilm = async (t0, t1, frames = null, sr = 44100) => {
    if (!F) return null;
    const oc = new OfflineAudioContext(2, Math.max(1, Math.ceil((t1 - t0) * sr)), sr);
    const m = oc.createGain(); m.gain.value = level() || 0.64; m.connect(oc.destination);
    const rev = oc.createConvolver(); rev.buffer = E.makeImpulse(oc, 1.6, 3.2); rev.connect(m); const ri = oc.createGain(); ri.connect(rev);
    for (const v of F.all) {
      const P = E.PATCH_PRESETS[v.c.patch]; if (!P) continue;
      await E.loadPatchClips(oc, P);
      const w = wire(oc, m, ri); w.g.gain.value = 0; w.air.gain.value = 0;
      // (each film frame's loudness and side, eased from one frame to the next as the page eases them)
      let first = true;
      for (const fr of frames || F.frames) {
        const q = fr.v.find((x) => x[0] === v.id); if (!q || fr.t < t0) continue;
        const at = fr.t - t0, set = first ? 'setValueAtTime' : 'linearRampToValueAtTime'; first = false;
        w.g.gain[set](q[1], at); w.air.gain[set](Math.sqrt(q[1]) * HEAR.air, at); if (w.pan) w.pan.pan[set](q[2], at);
      }
      if (v.t + v.len < t0) continue;
      E.playPatch(oc, null, w.g, w.air, E.voicePatch(P, { semi: v.c.semi, gain: v.c.loud }), null, { at: Math.max(0, v.t - t0) });
    }
    const b = await oc.startRendering();
    return [b.getChannelData(0), b.getChannelData(1)];
  };
  return S;
}
// (a voice's own nodes: its loudness, its side, its echo sent to the air)
function wire(ctx, master, revIn) {
  const g = ctx.createGain(), air = ctx.createGain(), pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  g.gain.value = 0; air.gain.value = 0;
  if (pan) { g.connect(pan); pan.connect(master); } else g.connect(master);
  air.connect(revIn);
  return { g, air, pan };
}
