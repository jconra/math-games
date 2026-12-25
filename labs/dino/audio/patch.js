// MADE BY THE SOUND LAB, do not edit it here: tools/sync.mjs dino, from the Sound Lab at commit 7947ef9. Change the engine (engine.js) or a sound (sounds/dino.js) there and sync again.
// engine.js — the Sound Lab's modular patch engine, and only the engine: no sounds are written here. The sounds
// are plain data in sounds/, one file per project; patch.js puts the two together for the lab's pages, and
// tools/sync.mjs makes each game's copy from them (README: "Using the engine in a game").
// (Phase 1 foundation.)
//
// A *patch* is plain data: a set of typed nodes + cables between them. Every node
// maps to a real Web Audio node, so the wiring IS the synthesis — this is what will
// become the live, editable node graph, and the same playPatch() runtime drops into
// the game later (the game currently has no audio at all).
//
//   patch = {
//     name, dur,                       // dur = render/voice length in seconds
//     nodes: [ { id, type, ...params } ],
//     cables: [ { from, to, port } ],  // port omitted/'in' = audio; else a CV param
//   }
//
// Cable kinds:
//   • audio   — source.out → dest.in            (the signal path)
//   • CV/mod  — source.out → dest.params[port]   (envelope/LFO/S&H → a parameter)
//
// Node types (merged/orthogonal palette):
//   osc    — audio source; at low freq + `level` it doubles as an LFO (absorbs old lfo)
//   noise  — looping stepped random source (motor / sample&hold / white via high freq×steps)
//   filter — biquad ; gain — VCA *and* mixer/bus ; shaper — grit
//   env    — ADSR-ish CV (the "off switch") ; value — constant CV (a patchable knob)
//   send (reverb) ; out (→ destination)
//   clip   — a RECORDING played as a source (an animal's call, a voice): the patch names its file under clips/, it does
//            not hold it (see "RECORDINGS" below)
//
// Signature mirrors gunsynth's playShot(ctx, noise, dest, reverbInput, …) so the two
// can be A/B rendered against each other for fidelity.

// ── Shared buffers (same as gunsynth, so noise voices match) ──────────────────────
export function makeNoiseBuffer(ctx, seconds = 2) {
  const len = Math.floor(ctx.sampleRate * seconds);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  return buf;
}
export function makeImpulse(ctx, dur, decay) {
  const len = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
  }
  return buf;
}

const FLOOR = 0.0005;

// waveshaper curve for grit (identical to gunsynth's)
function distortionCurve(amount) {
  const n = 1024, curve = new Float32Array(n), k = amount * amount * 45;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = (3 + k) * x * 0.3490659 / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

// ════════════════════════════════════════════════════════════════════════════════
//  NODE BUILDERS — each returns { in, out, params, starts, at }
//    in     : audio input node (or null for sources / CV generators)
//    out    : audio/CV output node
//    params : { name: AudioParam } — the modulatable plugs a CV cable can target
//    starts : scheduled source nodes needing start()/stop()
//    at     : absolute start time for those sources
// ════════════════════════════════════════════════════════════════════════════════

// oscillator — audio source OR (at low freq + wired to a param) an LFO. `level` is the
// CUSTOM WAVES. An osc with wave 'custom' carries its own harmonic table on the node
// (n.harm = { real, imag }, the two arrays createPeriodicWave takes), chosen from a preset or
// drawn in the editor. The table travels inside the patch, so a patch that uses one plays
// anywhere patch.js does - the game included - with no wave library to ship alongside.
// PeriodicWaves are cached per context and table, since every voice of every note would
// otherwise build one. At most PW_KEEP tables a context, the least lately used let go first: the
// browser keeps about 0.6 MB for each one (its band-limited copies), so a game that makes new
// tables as it goes (Pi Nebula's Random button: a new table each press) would otherwise pile up
// memory without end (measured: 400 new tables, +229 MB in Chrome). A voice still playing a wave
// that was let go keeps it until it ends.
const _pwCache = new WeakMap(), PW_KEEP = 32;
function periodicWaveFor(ctx, harm) {
  let byKey = _pwCache.get(ctx); if (!byKey) { byKey = new Map(); _pwCache.set(ctx, byKey); }
  const key = harm.real.join(',') + '|' + harm.imag.join(',');
  let pw = byKey.get(key);
  if (pw) { byKey.delete(key); byKey.set(key, pw); return pw; }   // (the newest last)
  const n = Math.max(2, Math.min(harm.real.length, harm.imag.length));
  pw = ctx.createPeriodicWave(Float32Array.from(harm.real.slice(0, n)), Float32Array.from(harm.imag.slice(0, n)), { disableNormalization: false });
  byKey.set(key, pw);
  while (byKey.size > PW_KEEP) byKey.delete(byKey.keys().next().value);
  return pw;
}
// output depth, so a slow osc into a param modulates it; this absorbs the old lfo node.
function bOsc(ctx, n, t0) {
  const t = t0;                                                  // sources run from FIRE; timing lives on envelopes
  const out = ctx.createGain(); out.gain.value = n.level ?? 1;   // output level / mod depth
  const voices = n.voices || 1, starts = [];
  for (let i = 0; i < voices; i++) {
    const o = ctx.createOscillator();
    if (n.wave === 'custom' && n.harm && n.harm.imag) o.setPeriodicWave(periodicWaveFor(ctx, n.harm));
    else o.type = n.wave === 'custom' ? 'sine' : (n.wave || 'sine');
    o.frequency.setValueAtTime(n.freq ?? 440, t);              // pitch sweeps come from an ENV into the freq plug (× freqMod)
    o.detune.value = voices > 1 ? (i * 2 - 1) * (n.detune || 0) : (n.detune || 0);
    o.connect(out);
    starts.push(o);
  }
  // freq CV depth: a CV wired into the 'freq' plug (e.g. an ENV) is scaled to Hz by freqMod and
  // summed onto every voice's pitch — so an envelope can sweep pitch with a full ADSR contour.
  const freqMod = ctx.createGain(); freqMod.gain.value = n.freqMod ?? 0;
  starts.forEach(o => freqMod.connect(o.frequency));
  return { in: null, out, params: { freq: freqMod, detune: starts[0].detune, level: out.gain }, starts, at: t };
}

// noise — the one source node for all "random" needs, looping continuously.
//   `steps` random slots per cycle at `freq` Hz — one knob-set spans it all:
//   • white hiss            : crank freq×steps past the sample rate (~48k) → a fresh value every sample
//   • motor/engine texture  : steps≈24-32 at a low freq
//   • sample & hold         : steps=1 → one held random value per 1/freq sec
//   Use it as audio, or wire its output into a param as random CV modulation.
// `rate` = playbackRate (pitch/rev plug; CV in here revs it). `level` = output / mod depth.
// Building a noise buffer is a full pass over `loopLen` seconds of samples, and the sequencer asks
// for one on EVERY drum hit — at sixteenth-note speed that is a few hundred thousand samples a
// second spent purely on setup, before a note has sounded. Keep a small RING per
// (rate, freq, steps, loopLen) signature and draw from it at random.
//
// A ring rather than a single cache, deliberately. One shared buffer would make every shot from a
// gun identical, and per-shot noise variation is a good part of why the gunfire sounds alive; four
// gives successive hits different noise while the generation happens a handful of times instead of
// every time. Keyed on sampleRate too, since an offline render rig runs at its own rate.
const _noiseRing = new Map();
const NOISE_RING = 4;
function noiseBufFor(ctx, n) {
  const key = `${ctx.sampleRate}|${n.freq}|${n.steps}|${n.loopLen}`;
  let ring = _noiseRing.get(key);
  if (!ring) { ring = []; _noiseRing.set(key, ring); }
  if (ring.length < NOISE_RING) { const b = _buildNoiseBuf(ctx, n); ring.push(b); return b; }
  return ring[(Math.random() * ring.length) | 0];
}

function bNoise(ctx, n, t0) {
  const out = ctx.createGain(); out.gain.value = n.level ?? 1;
  const buf = noiseBufFor(ctx, n);
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  src.playbackRate.value = n.rate ?? 1;
  src.connect(out);
  return { in: null, out, params: { rate: src.playbackRate, level: out.gain }, starts: [src], at: t0 };   // runs from FIRE; envelopes do the timing
}

function _buildNoiseBuf(ctx, n) {
  const sr = ctx.sampleRate, f = Math.max(0.1, n.freq || 46);
  const steps = Math.max(1, Math.round(n.steps || 24));
  const period = sr / f;
  const cycles = Math.max(1, Math.round((n.loopLen || 1.2) * f));
  const len = Math.max(1, Math.round(cycles * period));
  const buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  const nb = new Float64Array(steps);
  for (let i = 0; i < steps; i++) nb[i] = Math.random() * 2 - 1;
  let phase = 0;
  for (let i = 0; i < len; i++) {
    phase++;
    if (phase >= period) { phase -= period; for (let k = 0; k < steps; k++) nb[k] = Math.random() * 2 - 1; }
    d[i] = nb[Math.min(steps - 1, Math.floor((phase / period) * steps))];
  }
  return buf;
}

// value — a constant control source. Patch its output into any param to set/offset it
// (AudioParam inputs SUM onto the param's own value), e.g. an idle pitch or a manual level.
function bValue(ctx, n, t0) {
  const cs = ctx.createConstantSource(); cs.offset.value = n.value ?? 0;
  return { in: null, out: cs, params: { value: cs.offset }, starts: [cs], at: t0 + (n.delay || 0) };
}

// math (multiply) — a CV utility. Scales the signal wired into its input by `mul` (itself CV-able),
// so ONE source can drive params at very different scales: an ENV that peaks near 1 can feed
// noise.rate directly AND, through a ×800 MULT, sweep an oscillator's frequency by ~800 Hz.
function bMath(ctx, n, t0) {
  const g = ctx.createGain(); g.gain.value = n.mul ?? 1;   // out = in × mul
  return { in: g, out: g, params: { mul: g.gain }, starts: [], at: t0 };
}

function bFilter(ctx, n, t0) {
  const t = t0 + (n.delay || 0);
  const f = ctx.createBiquadFilter();
  f.type = n.ftype || 'lowpass';
  f.Q.value = n.Q ?? 0.7;
  if (n.freqPeak != null) {                                  // 3-point sweep (roar)
    f.frequency.setValueAtTime(n.freq, t);
    f.frequency.linearRampToValueAtTime(n.freqPeak, t + (n.attack || 0.08));
    f.frequency.linearRampToValueAtTime(n.freqEnd, t + (n.dur || 0.6));
  } else if (n.freqEnd != null) {                            // 2-point glide
    f.frequency.setValueAtTime(n.freq, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, n.freqEnd), t + (n.glide || n.dur || 0.1));
  } else {
    f.frequency.value = n.freq;
  }
  return { in: f, out: f, params: { freq: f.frequency, Q: f.Q }, starts: [], at: t };
}

function bGain(ctx, n) {
  const g = ctx.createGain();
  g.gain.value = n.gain ?? 0;     // VCA: default 0 (driven by an env); attenuators set gain
  return { in: g, out: g, params: { gain: g.gain }, starts: [], at: 0 };
}

function bShaper(ctx, n) {
  const grit = n.grit || 0;
  if (grit <= 0) { const g = ctx.createGain(); return { in: g, out: g, params: {}, starts: [], at: 0 }; }
  const drive = ctx.createGain(); drive.gain.value = 1 + grit * grit * 14;
  const ws = ctx.createWaveShaper(); ws.curve = distortionCurve(grit); ws.oversample = '4x';
  const trim = ctx.createGain(); trim.gain.value = 1 / (1 + grit * 1.6);
  drive.connect(ws).connect(trim);
  return { in: drive, out: trim, params: {}, starts: [], at: 0 };
}

// delay / echo: dry passes straight through; a parallel delay line (with a feedback loop) adds the
// wet repeats. time/feedback/wet are live AudioParams (CV-able — modulate time for flange/pitch wob).
function bDelay(ctx, n) {
  const input = ctx.createGain(), out = ctx.createGain();
  const dl = ctx.createDelay(2.0);                                    // max 2s; param tops out at 1.5
  dl.delayTime.value = Math.min(2.0, Math.max(0, n.time ?? 0.3));
  const fb = ctx.createGain(); fb.gain.value = Math.min(0.95, Math.max(0, n.feedback ?? 0.4));   // cap < 1 so it can't run away
  const damp = ctx.createBiquadFilter(); damp.type = 'lowpass'; damp.frequency.value = n.tone ?? 4000;   // darkens each repeat (tape feel)
  const wet = ctx.createGain(); wet.gain.value = n.wet ?? 0.5;
  if ((n.dry ?? 1) > 0) input.connect(out);                          // dry passthrough (dry: 0 for an echo-only branch)
  input.connect(dl); dl.connect(wet).connect(out);                    // wet path
  dl.connect(damp).connect(fb).connect(dl);                          // feedback loop (lowpass-damped) → repeating echoes
  return { in: input, out, params: { time: dl.delayTime, feedback: fb.gain, tone: damp.frequency, wet: wet.gain }, starts: [], at: 0 };
}

// envelope generator → CV (ConstantSource.offset shaped on trigger)
// envelope → CV (ConstantSource.offset shaped on trigger). One unified ADSR:
//   attack (lin/exp) → decay → sustain. sustain 0 = a one-shot that decays to TRUE 0
//   and lets the voice auto-stop; sustain > 0 holds until note-off (STOP), then release().
function bEnv(ctx, n, t0) {
  const t = t0 + (n.delay || 0);
  const cs = ctx.createConstantSource(); cs.offset.value = 0;
  const o = cs.offset, p = n.peak ?? 1, fl = Math.max(1e-4, n.floor ?? FLOOR);
  const atk = n.attack ?? 0.01, dec = n.decay ?? 0.2, sus = (n.sustain ?? 0) * p;
  const expOK = p > fl;                                     // exp ramps need a positive, above-floor target/start; peak≈0 ⇒ go linear
  let release = null;
  // attack
  if (atk <= 0) { o.setValueAtTime(p, t); }                 // instant
  else if (n.attackCurve === 'lin' || !expOK) { o.setValueAtTime(0, t); o.linearRampToValueAtTime(p, t + atk); }
  else { o.setValueAtTime(fl, t); o.exponentialRampToValueAtTime(p, t + atk); }
  // decay → sustain
  if (sus > fl) {                                           // held: decay to sustain, ring until STOP…
    expOK ? o.exponentialRampToValueAtTime(sus, t + atk + dec) : o.linearRampToValueAtTime(sus, t + atk + dec);
    release = (rt) => { try { o.cancelScheduledValues(rt); o.setTargetAtTime(0, rt, Math.max(0.005, (n.release ?? 0.3) / 3)); } catch (e) {} };
    // …unless a HOLD is set: sustain for `hold` seconds, then auto-release (a timed plateau —
    // lets a long steady sound like the elevator ride end itself, one-shot style).
    if ((n.hold ?? 0) > 0) {
      const rt = t + atk + dec + n.hold;
      o.setValueAtTime(sus, rt);
      o.setTargetAtTime(0, rt, Math.max(0.005, (n.release ?? 0.3) / 3));
    }
  } else {                                                  // one-shot: decay to TRUE 0 (VCA fully shuts, voice can auto-stop)
    if (expOK) o.exponentialRampToValueAtTime(fl, t + atk + dec);
    else o.setValueAtTime(0, t + atk + dec);
    o.linearRampToValueAtTime(0, t + atk + dec + 0.01);
  }
  return { in: null, out: cs, params: {}, starts: [cs], at: t0, release };
}

function bOut(ctx, n, dest) {
  const g = ctx.createGain(); g.gain.value = n.gain ?? 1;
  if (dest) g.connect(dest);
  return { in: g, out: g, params: { gain: g.gain }, starts: [], at: 0 };
}
function bSend(ctx, n, reverbInput) {
  const g = ctx.createGain(); g.gain.value = n.gain ?? 0;
  if (reverbInput) g.connect(reverbInput);
  return { in: g, out: g, params: { gain: g.gain }, starts: [], at: 0 };
}

// ════════════════════════════════════════════════════════════════════════════════
//  RECORDINGS — the clip node. A recording (an ElevenLabs call, a voice) played as a source, cabled like an
//  oscillator or the noise: into filters, gains, envelopes, sends, out. The patch stays plain data: the node NAMES
//  its recording, a file under clips/ by project ('dino/duckbill_warning.mp3'), and never holds it.
//    file  — the recording, as a path under clips/
//    speed — 1 as recorded; higher is higher and shorter (2: an octave up in half the time: a small animal, a baby),
//            lower is lower and longer (0.5: an octave down, twice as long: a big one). Its plug takes CV as the
//            noise's `rate` does (it is the recording's playbackRate)
//    level — output level (CV-able); start — seconds into the recording where it starts; delay — wait after FIRE
//  A recording has to be fetched and decoded before it can sound, and that takes a moment, so it is done ahead:
//    loadClip(ctx, file[, url])  fetch and decode it once (url: clips/<file> beside this file unless given: the lab's
//                                clips/, or the clips/ that tools/sync.mjs copies beside a game's copy). A promise of the
//                                decoded recording, or null if it could not be had; it never throws. Decoding is the
//                                browser's own, off the page's thread, so nothing waits on it.
//    loadPatchClips(ctx, patch)  every recording a patch names (a game calls it when its sound starts up)
//    setClip(file, audioBuffer)  hand one over already decoded (an offline render rig that decoded it itself)
//    clipBuffer(file), clipsOf(patch), setClipBase(url)
//  A patch played before its recording is in: that clip is silent this time, nothing throws, and its fetch is started
//  so it sounds the next time. A file that cannot be had is said once on the console and tried again after a wait.
//  patchAutoStopTime counts a clip's length at the speed it plays (its recording's own length, once it is in).
// ════════════════════════════════════════════════════════════════════════════════
const _clips = new Map();            // file -> { buf, wait (a promise while it loads), failedAt }
const CLIP_RETRY = 10;               // (s: a recording that could not be had is not asked for again for this long)
let _clipBase = null;
try { _clipBase = new URL('./clips/', import.meta.url).href; } catch (e) { /* no base (a copy read from a data: URL, in a check) */ }
export function setClipBase(url) { _clipBase = url; }
export function clipBuffer(file) { const c = _clips.get(file); return c && c.buf ? c.buf : null; }
export function setClip(file, buf) { _clips.set(file, { buf, wait: null, failedAt: 0 }); }
export function clipsOf(patch) { return [...new Set(patch.nodes.filter((n) => n.type === 'clip' && n.file && !n.disabled).map((n) => n.file))]; }
const _clipClock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000;
export function loadClip(ctx, file, url = null) {
  const c = _clips.get(file);
  if (c && c.buf) return Promise.resolve(c.buf);
  if (c && c.wait) return c.wait;
  if (c && c.failedAt && _clipClock() - c.failedAt < CLIP_RETRY) return Promise.resolve(null);
  const told = !!(c && c.told);
  const rec = { buf: null, wait: null, failedAt: 0, told };
  const fail = (why) => {
    rec.wait = null; rec.failedAt = _clipClock();
    if (!rec.told) { rec.told = true; console.error(`Sound Lab engine: the recording '${file}' could not be had (${why}); its clip stays silent until it can`); }
    return null;
  };
  let from = url;
  try { if (!from) from = new URL(file, _clipBase).href; } catch (e) { from = null; }
  if (!from || typeof fetch !== 'function') { _clips.set(file, rec); return Promise.resolve(fail(from ? 'no fetch here' : 'no clips/ folder to find it in')); }
  rec.wait = fetch(from)
    .then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error('HTTP ' + r.status))))
    // (the callback form too, for older Safari; whichever answers first)
    .then((ab) => new Promise((res, rej) => { try { const p = ctx.decodeAudioData(ab, res, () => rej(new Error('could not be decoded'))); if (p && p.then) p.then(res, rej); } catch (e) { rej(e); } }))
    .then((buf) => { rec.buf = buf; rec.wait = null; return buf; }, (e) => fail(e && e.message ? e.message : String(e)));
  _clips.set(file, rec);
  return rec.wait;
}
export function loadPatchClips(ctx, patch) { return Promise.all(clipsOf(patch).map((f) => loadClip(ctx, f))); }
function bClip(ctx, n, t0) {
  const out = ctx.createGain(); out.gain.value = n.level ?? 1;
  const buf = n.file ? clipBuffer(n.file) : null;
  if (!buf) { if (n.file) loadClip(ctx, n.file); return { in: null, out, params: { level: out.gain }, starts: [], at: t0 }; }   // (not in yet: silent this time)
  const src = ctx.createBufferSource(); src.buffer = buf;
  src.playbackRate.value = n.speed ?? 1;
  src.connect(out);
  return { in: null, out, params: { speed: src.playbackRate, level: out.gain }, starts: [src], at: t0 + (n.delay || 0), offset: Math.min(buf.duration, Math.max(0, n.start || 0)) };
}
// a clip's end, in seconds from FIRE, at the speed it plays (0 while its recording is not in: it is silent then)
function clipEndTime(n) {
  const buf = n.file ? clipBuffer(n.file) : null; if (!buf) return 0;
  return (n.delay || 0) + Math.max(0, buf.duration - Math.max(0, n.start || 0)) / Math.max(0.01, n.speed ?? 1);
}

// (noise/out/send are handled specially — they need the shared buffer / dest / reverb)
const BUILDERS = {
  osc: bOsc, filter: bFilter, gain: bGain, shaper: bShaper, delay: bDelay, env: bEnv, value: bValue, math: bMath, clip: bClip,
};

// ════════════════════════════════════════════════════════════════════════════════
//  AUTO-STOP DETERMINATION — the ENVELOPE is the off switch (see patchAutoStopTime):
//  any envelope present ⇒ the voice ends; no envelope ⇒ a deliberate drone (engines).
// ════════════════════════════════════════════════════════════════════════════════
function envEndTime(n) {
  if ((n.sustain ?? 0) > 0.001) {
    if ((n.hold ?? 0) > 0)                                  // timed plateau → ends after hold + release tail
      return (n.delay || 0) + (n.attack ?? 0.01) + (n.decay ?? 0.2) + n.hold + (n.release ?? 0.3) * 1.5;
    return Infinity;                                        // held → sustains until STOP
  }
  return (n.delay || 0) + (n.attack ?? 0.01) + (n.decay ?? 0.2) + 0.02;   // one-shot → ends after decay
}
// Seconds-from-now to auto-stop the voice, or null to run until STOP.
// THE RULE (the game's maker's, 2026-07-08): an ENVELOPE is the "off switch" — if the patch has any envelope,
// the voice ENDS; with none, it's a deliberate drone (the engines). Precisely:
//   • all envelopes one-shot / timed-hold → stop right after the LAST one finishes (its natural end),
//   • any HELD envelope (sustain > 0, no hold) → the voice lives for the patch's `dur`, then releases,
//   • no envelopes at all → null (runs until STOP).
//   • a CLIP (a recording) is an off switch too: it ends when its recording does, at the speed it plays; the voice
//     lasts until the later of that and its envelopes' ends (a held envelope: the later of `dur` and the clip's end).
// (Replaces the old graph analysis that only auto-stopped when EVERY audio path was gated by an
//  env-VCA — which read as "engine-brain": deleting one env could silently turn an SFX into a drone.)
export function patchAutoStopTime(patch) {
  let maxEnd = 0, hasEnv = false, hasHeld = false, hasClip = false, clipEnd = 0;
  for (const n of patch.nodes) {
    if (n.type === 'clip' && !n.disabled) { hasClip = true; clipEnd = Math.max(clipEnd, clipEndTime(n)); continue; }
    if (n.type !== 'env' || n.disabled) continue;
    hasEnv = true;
    const e = envEndTime(n);
    if (!isFinite(e)) hasHeld = true;                       // a held env (sustain>0, no timed hold)
    else maxEnd = Math.max(maxEnd, e);
  }
  if (!hasEnv && !hasClip) return null;                     // no envelopes and no recording → deliberate drone (engines)
  if (hasHeld) return Math.max(patch.dur || 3, clipEnd) + 0.2;   // held env → voice lasts `dur` (or to its clip's end), then release/stop
  return Math.max(maxEnd, clipEnd) + 0.2;                   // all one-shot → stop after the last envelope or recording
}
// A patch is "finite" (auto-stops) iff the rule above schedules an end.
export function patchIsFinite(patch) { return patchAutoStopTime(patch) != null; }

// ════════════════════════════════════════════════════════════════════════════════
//  playPatch — instantiate the whole patch as ONE live voice, triggered now at t0.
//  No scheduled stop: looping sources (noise, oscillators) run continuously and
//  one-shot sounds simply go silent when their envelopes close. Returns a handle
//  whose .stop() tears the voice down — the host stops the previous voice before
//  it fires/re-evaluates a new one, so engines replace instead of piling up.
//  (Offline render rigs ignore the handle; with no stop, sources just play the
//   full OfflineAudioContext length, which is what we want.)
// ════════════════════════════════════════════════════════════════════════════════
// ── PLAYING A PATCH AS A NOTE ────────────────────────────────────────────────
// A patch was authored as one sound at one pitch. Music needs the same patch at many pitches, at
// scheduled times, for varying lengths — so rather than teaching the runtime about notes, rewrite
// the patch DATA and let the existing runtime play it. A note is just a transposed patch.
//
//   semi — semitones from the patch's authored pitch. Scales oscillator frequencies and, with
//          them, the FILTER frequencies: a filter left at a fixed cutoff turns a low note muddy
//          and a high note thin, because the timbre stops moving with the pitch. Scaling both
//          transposes the whole voice, so it stays recognisably the same instrument.
//   len  — how long to hold the note, seconds. Applied to SUSTAINING envelopes only, as a timed
//          plateau (see envEndTime's `hold`). Percussive one-shot envelopes are left alone: a
//          drum's length is the drum, not the note, and stretching it would just detune the hit.
//   gain — velocity, into the OUT node.
//
// A CLIP (a recording) is transposed by its speed, as a tape is: higher and shorter, or lower and longer.
// NOISE is deliberately never transposed. It is what the drums are made of, and pitching a snare
// with the melody is not a thing anybody wants.
export function voicePatch(patch, { semi = 0, gain = 1, len = null } = {}) {
  const r = Math.pow(2, semi / 12);
  if (r === 1 && gain === 1 && len == null) return patch;
  // SCALE WHAT IS THERE; DO NOT INVENT WHAT IS NOT. Writing `(n.freqPeak ?? 0) * r` looks like a
  // harmless default and is not: it turns an ABSENT freqPeak into a PRESENT zero, and bFilter
  // chooses its behaviour by presence — `freqPeak != null` is true for 0, so a patch with a plain
  // static cutoff silently got the three-point sweep branch and ramped its cutoff to 0 Hz. A
  // lowpass collapsing to zero is degenerate, and when the ramp brought it back up the stored
  // energy came out all at once: BASS rendered at 116 peak against 0.13 for every other
  // instrument, ~900x. It looked like a Web Audio filter bug for exactly as long as it took to
  // print what this function actually returns.
  const scale = (n, keys) => {
    const o = { ...n };
    for (const k of keys) if (o[k] != null) o[k] = o[k] * r;
    return o;
  };
  const nodes = patch.nodes.map(n => {
    if (n.type === 'osc') return scale(n, ['freq', 'freqMod']);
    if (n.type === 'clip') return { ...n, speed: (n.speed ?? 1) * r };
    if (n.type === 'filter') return scale(n, ['freq', 'freqPeak', 'freqEnd']);
    if (n.type === 'out')
      return { ...n, gain: (n.gain ?? 1) * gain };
    if (n.type === 'env' && len != null && (n.sustain ?? 0) > 0.001)
      return { ...n, hold: Math.max(0.01, len - (n.attack ?? 0.01) - (n.decay ?? 0.2)) };
    return n;
  });
  return { ...patch, nodes };
}

export const rigSwitches = { offlineLifetimes: false };
// opts.at — absolute ctx time to start at, for SCHEDULED playback. Web Audio can place a note on
// the sample; a JS timer cannot, and a sequencer driven by timers audibly wobbles. Everything
// downstream already derives its timing from t0, so this is the only place it needs to know.
export function playPatch(ctx, noise, dest, reverbInput, patch, onEnded, opts = {}) {
  const t0 = opts.at != null ? opts.at : ctx.currentTime;
  const built = {};

  for (const node of patch.nodes) {
    const ty = node.type;
    if (node.disabled) {     // BYPASS: a unity gain — passes audio straight through (or stays silent if it's a source/CV)
      const g = ctx.createGain(); built[node.id] = { in: g, out: g, params: {}, starts: [], at: t0 }; continue;
    }
    if (ty === 'out')        built[node.id] = bOut(ctx, node, dest);
    else if (ty === 'send')  built[node.id] = bSend(ctx, node, reverbInput);
    else if (ty === 'noise') built[node.id] = bNoise(ctx, node, t0);
    else {
      const fn = BUILDERS[ty];
      built[node.id] = fn ? fn(ctx, node, t0) : null;
    }
  }

  // wire cables
  for (const c of patch.cables) {
    const s = built[c.from], d = built[c.to];
    if (!s || !d) continue;
    if (!c.port || c.port === 'in') { if (d.in) s.out.connect(d.in); }
    else if (d.params[c.port]) { s.out.connect(d.params[c.port]); }
  }

  // VALUE nodes SET their target param (a remote knob): zero the param's own base so the value node's
  // constant provides the absolute level via the sum. ENV/LFO/osc sources keep modulating additively.
  const _byId = {}; patch.nodes.forEach(n => _byId[n.id] = n);
  for (const c of patch.cables) {
    if (!c.port || c.port === 'in') continue;
    const src = _byId[c.from], d = built[c.to];
    if (!src || src.type !== 'value' || !d) continue;
    const tgt = d.params[c.port];
    if (tgt && typeof tgt.connect !== 'function' && 'value' in tgt) tgt.value = 0;   // AudioParam target → zero its base
  }

  // start every source — no stop scheduled (the voice runs until torn down)
  const sources = [];
  for (const id in built) {
    const b = built[id]; if (!b || !b.starts) continue;
    for (const src of b.starts) { try { if (b.offset) src.start(b.at ?? t0, b.offset); else src.start(b.at ?? t0); } catch (e) {} sources.push(src); }
  }

  // outputs to fade on teardown (out → dest, send → reverb) so stopping doesn't click
  const outs = patch.nodes.filter(n => n.type === 'out' || n.type === 'send')
    .map(n => built[n.id]).filter(Boolean);
  // ADSR envelopes release on note-off (STOP); collect their hooks + longest release time
  const releasers = [];
  for (const node of patch.nodes) { const b = built[node.id]; if (b && b.release) releasers.push({ fn: b.release, dur: node.release ?? 0.3 }); }
  let stopped = false;
  const handle = {
    stop(fade = 0.02) {
      if (stopped) return; stopped = true;
      if (handle._auto) { clearTimeout(handle._auto); handle._auto = null; }
      const t = ctx.currentTime;
      let rel = 0;
      releasers.forEach(r => { r.fn(t); rel = Math.max(rel, r.dur); });   // note-off: start the ADSR releases now
      const t2 = t + rel;                                                  // …and let them ring out before tearing down
      outs.forEach(o => { try { o.out.gain.setTargetAtTime(0, t2, fade); } catch (e) {} });
      const at = t2 + fade * 5 + 0.02;
      sources.forEach(src => { try { src.stop(at); } catch (e) {} });
      setTimeout(() => Object.values(built).forEach(b => { if (b && b.out) try { b.out.disconnect(); } catch (e) {} }), (rel + fade * 5 + 0.15) * 1000);
    },
    // live-set a VALUE node's output on the PLAYING voice (smooth glide) — lets a slider "rev" the
    // engine without rebuilding/restarting. No-op for non-value nodes (no params.value AudioParam).
    setValue(id, v) {
      const p = built[id] && built[id].params && built[id].params.value;
      if (p && typeof p.setTargetAtTime === 'function') { try { p.setTargetAtTime(v, ctx.currentTime, 0.05); } catch (e) {} }
    },
  };
  // (a rig's switch: an offline render ends each voice when a live one would end, so its cost means what it does live)
  if (rigSwitches.offlineLifetimes && typeof ctx.startRendering === 'function') {
    const autoT = patchAutoStopTime(patch);
    if (autoT != null) sources.forEach(src => { try { src.stop(t0 + autoT + 0.27); } catch (e) {} });
  }
  // finite (one-shot) patches tear themselves down after the last envelope — live ctx only
  // (offline render contexts have startRendering(); they must play the full render length)
  if (typeof ctx.startRendering !== 'function') {
    const autoT = patchAutoStopTime(patch);
    // Count the auto-stop from the note's OWN start, not from now — a note scheduled a beat ahead
    // would otherwise be torn down a beat early, and at speed that clips the front off every hit.
    if (autoT != null) handle._auto = setTimeout(() => { handle.stop(0.05); if (onEnded) onEnded(); },
                                                 Math.max(0, autoT + (t0 - ctx.currentTime)) * 1000);
  }
  return handle;
}

// expose builders/curve for the UI layer (live param tweaks, introspection)
export { BUILDERS, distortionCurve };

// ════════════════════════════════════════════════════════════════════════════════
//  dino's sounds (the Sound Lab's sounds/dino.js)
// ════════════════════════════════════════════════════════════════════════════════
export const PATCH_PRESETS = {

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — the duck-bills (2026-12-18). The warning call a duck-bill gives when it notices a hunter, its herd running
  //  with it: the game's maker's pick (DS-28, take B of the second try). The recording as it is, only a touch of the
  //  open air's echo under it.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — DUCK-BILL WARNING': { group: 'CALLS', project: 'dino', name: 'Duck-bill warning', kind: 'perc', dur: 3.6, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/duckbill_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — every land group's call and warning (DINO SOUND 2, 2026-12-19). The game's maker: "Yes: every call and warning,
  //  each with the sound I picked" (DS-32). Built as the duck-bills' warning is: the recording as it is, a touch of the
  //  open air's echo under it. The call plays for a male calling on his ground or for females and for a female calling for
  //  a male; the warning when a herd animal notices a hunter. The Dino Lab plays a young or a small species' call faster
  //  (higher and shorter), the biggest a little slower, by `semi`.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — BIG HUNTER CALL': { group: 'CALLS', project: 'dino', name: 'Big hunter call', kind: 'perc', dur: 3.2, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/bighunter_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the big hunters (Tyrant, Mid hunter, Fisher): a deep boom, mouth closed; the game's maker's pick DS-1, take A)
  'DINO — BIG HUNTER WARNING': { group: 'CALLS', project: 'dino', name: 'Big hunter warning', kind: 'perc', dur: 2.9, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/bighunter_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the big hunters (Tyrant, Mid hunter, Fisher): a low growl; the game's maker's pick DS-2, take C)
  'DINO — RAPTOR CALL': { group: 'CALLS', project: 'dino', name: 'Raptor call', kind: 'perc', dur: 1.6, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/raptor_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the raptors: a sharp bark; the game's maker's pick DS-26, take B of the second try)
  'DINO — RAPTOR WARNING': { group: 'CALLS', project: 'dino', name: 'Raptor warning', kind: 'perc', dur: 2.5, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/raptor_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the raptors: a hiss; the game's maker's pick DS-27, take B of the second try)
  'DINO — LITTLE ONE CALL': { group: 'CALLS', project: 'dino', name: 'Little one call', kind: 'perc', dur: 1.3, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/little_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the little ones (Little scavenger, Egg thief, Small mammal): quick chirps; the game's maker's pick DS-7, take B)
  'DINO — LITTLE ONE WARNING': { group: 'CALLS', project: 'dino', name: 'Little one warning', kind: 'perc', dur: 1.6, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/little_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the little ones (Little scavenger, Egg thief, Small mammal): a chatter; the game's maker's pick DS-8, take C)
  'DINO — DUCK-BILL CALL': { group: 'CALLS', project: 'dino', name: 'Duck-bill call', kind: 'perc', dur: 3.6, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/duckbill_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the duck-bills: a long honk; the game's maker's pick DS-10, take B)
  'DINO — LONG-NECK CALL': { group: 'CALLS', project: 'dino', name: 'Long-neck call', kind: 'perc', dur: 4.2, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/longneck_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the long-necks: a long, very low rumble; the game's maker's pick DS-13, take A)
  'DINO — LONG-NECK WARNING': { group: 'CALLS', project: 'dino', name: 'Long-neck warning', kind: 'perc', dur: 1.8, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/longneck_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the long-necks: a deep snort; the game's maker's pick DS-14, take A)
  'DINO — HORNED CALL': { group: 'CALLS', project: 'dino', name: 'Horned and armoured call', kind: 'perc', dur: 1.4, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/horned_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the horned and armoured (Three-horn, Club-tail, Plate-back, Dome-head): a low grunt; the game's maker's pick DS-16, take C)
  'DINO — HORNED WARNING': { group: 'CALLS', project: 'dino', name: 'Horned and armoured warning', kind: 'perc', dur: 2.0, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/horned_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the horned and armoured (Three-horn, Club-tail, Plate-back, Dome-head): a snort and a huff; the game's maker's pick DS-17, take A)
  'DINO — RUNNER CALL': { group: 'CALLS', project: 'dino', name: 'Runner call', kind: 'perc', dur: 1.4, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/runner_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the runners: a hoot; the game's maker's pick DS-19, take A)
  'DINO — RUNNER WARNING': { group: 'CALLS', project: 'dino', name: 'Runner warning', kind: 'perc', dur: 1.6, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/runner_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the runners: a hiss; the game's maker's pick DS-20, take C)
  'DINO — FLYER CALL': { group: 'CALLS', project: 'dino', name: 'Flyer call', kind: 'perc', dur: 2.3, nodes: [
      { id: 'call', type: 'clip', name: 'call', file: 'dino/flyer_call.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the flyers: a screech; the game's maker's pick DS-22, take C)
  'DINO — FLYER WARNING': { group: 'CALLS', project: 'dino', name: 'Flyer warning', kind: 'perc', dur: 1.8, nodes: [
      { id: 'call', type: 'clip', name: 'warning', file: 'dino/flyer_warning.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the flyers: a clacking bill; the game's maker's pick DS-23, take A)

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — every land group's hurt cry and the sea animals' breath (DINO SOUND 3, 2026-12-20). The game's maker: "Yes: both
  //  next". Built as the calls are: the recording as it is, a touch of the open air's echo under it. A hurt cry plays when an
  //  animal is bitten or struck and lives; the breath when a mosasaur, plesiosaur or giant turtle comes up for air (never the
  //  shark). The Dino Lab pitches each by the animal's weight, as the calls.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — BIG HUNTER HURT': { group: 'HURT CRIES', project: 'dino', name: 'Big hunter hurt cry', kind: 'perc', dur: 2.5, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/bighunter_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the big hunters (Tyrant, Mid hunter, Fisher): a roar of pain; the game's maker's pick DS-3, take A)
  'DINO — RAPTOR HURT': { group: 'HURT CRIES', project: 'dino', name: 'Raptor hurt cry', kind: 'perc', dur: 1.8, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/raptor_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the raptors: a yelp; the game's maker's pick DS-6, take A)
  'DINO — LITTLE ONE HURT': { group: 'HURT CRIES', project: 'dino', name: 'Little one hurt cry', kind: 'perc', dur: 1.3, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/little_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the little ones (Little scavenger, Egg thief; the small mammal stays silent): one short, high squeal; the game's maker's pick DS-9, take C)
  'DINO — DUCK-BILL HURT': { group: 'HURT CRIES', project: 'dino', name: 'Duck-bill hurt cry', kind: 'perc', dur: 1.9, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/duckbill_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the duck-bills: a bawl; the game's maker's pick DS-12, take B)
  'DINO — LONG-NECK HURT': { group: 'HURT CRIES', project: 'dino', name: 'Long-neck hurt cry', kind: 'perc', dur: 3.6, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/longneck_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the long-necks: a long, deep groan; the game's maker's pick DS-15, take C)
  'DINO — HORNED HURT': { group: 'HURT CRIES', project: 'dino', name: 'Horned and armoured hurt cry', kind: 'perc', dur: 2.6, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/horned_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the horned and armoured (Three-horn, Club-tail, Plate-back, Dome-head): a rough bellow; the game's maker's pick DS-18, take C)
  'DINO — RUNNER HURT': { group: 'HURT CRIES', project: 'dino', name: 'Runner hurt cry', kind: 'perc', dur: 1.4, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/runner_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the runners: a squawk; the game's maker's pick DS-21, take B)
  'DINO — FLYER HURT': { group: 'HURT CRIES', project: 'dino', name: 'Flyer hurt cry', kind: 'perc', dur: 1.5, nodes: [
      { id: 'call', type: 'clip', name: 'hurt', file: 'dino/flyer_hurt.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.06, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },   // (the flyers: a cracked shriek; the game's maker's pick DS-24, take C)
  'DINO — SEA BREATH': { group: 'SEA', project: 'dino', name: 'Sea animal breath', kind: 'perc', dur: 1.6, nodes: [
      { id: 'call', type: 'clip', name: 'breath', file: 'dino/sea_breath.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'cut', type: 'env', name: 'one breath', peak: 1, attack: 0, decay: 0.01, sustain: 1, hold: 1.28, release: 0.25, x: 0, y: 160 },
      { id: 'vca', type: 'gain', name: 'one breath', gain: 0, x: 150, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.04, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.45, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'vca' },
      { from: 'cut', to: 'vca', port: 'gain' },
      { from: 'vca', to: 'out' },
      { from: 'vca', to: 'air' },
    ] },   // (the mosasaur, plesiosaur and giant turtle coming up for air: the game's maker's pick DS-25, take A. Half as loud as the
           // calls (output 0.45, about 6 dB under): a quiet sound, heard near the water. DINO SOUND 4: the take is two bursts, a
           // blow (0 to 1.5 s) and a brighter second one (1.6 to 2.6 s); he heard "2 parts". The envelope `cut` keeps the first,
           // its one clear breath: held 1.28 s, gone by about 1.5 s, before the second begins. The recording itself is unchanged.)

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE PEOPLE (SLICE 1, 2026-12-24): your partner's three lines in the opening, in both voices. Recordings: the
  //  chosen take of each line in the people's line bank (the game's maker heard both whole lists: "All fine"), made ready as
  //  the animals' calls are (rigs/slice-1/sound/make_voice.sh: silence off, -20 LUFS as the calls, so a voice beside you is as
  //  loud as a call from 25 m). As recorded: never turned up or down in pitch (no `semi`). Hardly any of the open air's echo
  //  (half a call's): the first two are said indoors.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — MAN LETS GO': { group: 'PEOPLE', project: 'dino', name: 'Man: "Let\'s go."', kind: 'perc', dur: 0.71, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_lets_go.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — MAN WHAT WAS THAT': { group: 'PEOPLE', project: 'dino', name: 'Man: "What was that?"', kind: 'perc', dur: 1.07, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_what_was_that.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — MAN LOOK AT THAT': { group: 'PEOPLE', project: 'dino', name: 'Man: "Look at that."', kind: 'perc', dur: 1.27, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/man_look_at_that.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN LETS GO': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Let\'s go."', kind: 'perc', dur: 0.65, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_lets_go.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN WHAT WAS THAT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "What was that?"', kind: 'perc', dur: 0.76, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_what_was_that.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  'DINO — WOMAN LOOK AT THAT': { group: 'PEOPLE', project: 'dino', name: 'Woman: "Look at that."', kind: 'perc', dur: 2.0, nodes: [
      { id: 'call', type: 'clip', name: 'voice', file: 'dino/woman_look_at_that.mp3', speed: 1, level: 1, start: 0, delay: 0, x: 0, y: 0 },
      { id: 'air', type: 'send', name: 'air', gain: 0.03, x: 300, y: 120 },
      { id: 'out', type: 'out', name: 'output', gain: 0.9, x: 300, y: 0 },
    ], cables: [
      { from: 'call', to: 'out' },
      { from: 'call', to: 'air' },
    ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — FOOTSTEPS (SLICE 1): Pi Nebula's own (sounds/pi-nebula.js 'STEP — ...', heard and kept by the game's maker), node for
  //  node, under the island's names: FLOOR is its METAL (the station's deck; here the lab's floor), EARTH its DIRT, GRASS, SAND, and
  //  WADING its SPLASH. One step each, a foot landing: played once for each foot as it lands, walking or running (a run
  //  1.25 times as loud). `tone` (-1 .. 1) is turned a little at random for every step (Pi Nebula: up to 0.6 either way) and
  //  each is played 0.8 to 1.05 as loud, so no two steps are the same. A change here is a change there: keep the two alike.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — STEP FLOOR': { group: 'STEPS', project: 'dino', name: 'Step: the lab\'s floor (metal deck)', kind: 'perc', dur: 0.3, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 170, Q: 0.9 },
    { id: 'th-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'heel', peak: 1.3, attack: 0.002, decay: 0.07, sustain: 0 },
    { id: 'kn-f', type: 'filter', name: 'knock', ftype: 'bandpass', freq: 650, Q: 1.2 },
    { id: 'kn-g', type: 'gain', name: 'knock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'heel knock', peak: 0.6, attack: 0.001, decay: 0.04, sustain: 0 },
    { id: 'k2-e', type: 'env', name: 'toe knock', peak: 0.3, attack: 0.001, decay: 0.035, sustain: 0, delay: 0.055 },
    { id: 'ri-f', type: 'filter', name: 'ring', ftype: 'bandpass', freq: 1400, Q: 4 },
    { id: 'ri-g', type: 'gain', name: 'ring', gain: 0 },
    { id: 'ri-e', type: 'env', name: 'ring', peak: 0.15, attack: 0.001, decay: 0.07, sustain: 0 },
    { id: 'muffle', type: 'filter', name: 'muffle', ftype: 'lowpass', freq: 1500, Q: 0.6 },
    { id: 't-kn', type: 'math', name: 'tone→knock', mul: 100 },
    { id: 't-ri', type: 'math', name: 'tone→ring', mul: 150 },
    { id: 'out', type: 'out', name: 'output', gain: 1.2 },
  ], cables: [
    { from: 'tone', to: 't-kn' }, { from: 't-kn', to: 'kn-f', port: 'freq' }, { from: 'tone', to: 't-ri' }, { from: 't-ri', to: 'ri-f', port: 'freq' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'muffle' },
    { from: 'n', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'k2-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'muffle' },
    { from: 'n', to: 'ri-f' }, { from: 'ri-f', to: 'ri-g' }, { from: 'ri-e', to: 'ri-g', port: 'gain' }, { from: 'ri-g', to: 'muffle' },
    { from: 'muffle', to: 'out' },
  ] },
  'DINO — STEP EARTH': { group: 'STEPS', project: 'dino', name: 'Step: earth', kind: 'perc', dur: 0.25, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 240, Q: 0.8 },
    { id: 'th-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'heel', peak: 1, attack: 0.002, decay: 0.06, sustain: 0 },
    { id: 't2-e', type: 'env', name: 'toe', peak: 0.45, attack: 0.002, decay: 0.05, sustain: 0, delay: 0.05 },
    { id: 'kn-f', type: 'filter', name: 'knock', ftype: 'bandpass', freq: 1000, Q: 1.1 },
    { id: 'kn-g', type: 'gain', name: 'knock', gain: 0 },
    { id: 'kn-e', type: 'env', name: 'knock', peak: 0.35, attack: 0.001, decay: 0.03, sustain: 0 },
    { id: 'gt-f', type: 'filter', name: 'grit', ftype: 'highpass', freq: 2800, Q: 0.7 },
    { id: 'gt-g', type: 'gain', name: 'grit', gain: 0 },
    { id: 'gt-e', type: 'env', name: 'grit', peak: 0.12, attack: 0.001, decay: 0.04, sustain: 0, delay: 0.004 },
    { id: 't-kn', type: 'math', name: 'tone→knock', mul: 150 },
    { id: 'muffle', type: 'filter', name: 'muffle', ftype: 'lowpass', freq: 1700, Q: 0.6 },
    { id: 'out', type: 'out', name: 'output', gain: 0.87 },
  ], cables: [
    { from: 'tone', to: 't-kn' }, { from: 't-kn', to: 'kn-f', port: 'freq' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 't2-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'muffle' },
    { from: 'n', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'kn-e', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'muffle' },
    { from: 'n', to: 'gt-f' }, { from: 'gt-f', to: 'gt-g' }, { from: 'gt-e', to: 'gt-g', port: 'gain' }, { from: 'gt-g', to: 'muffle' },
    { from: 'muffle', to: 'out' },
  ] },
  'DINO — STEP GRASS': { group: 'STEPS', project: 'dino', name: 'Step: grass', kind: 'perc', dur: 0.3, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'sw-f', type: 'filter', name: 'swish', ftype: 'bandpass', freq: 2400, Q: 0.5 },
    { id: 'sw-g', type: 'gain', name: 'swish', gain: 0 },
    { id: 'sw-e', type: 'env', name: 'swish', peak: 0.5, attack: 0.025, attackCurve: 'lin', decay: 0.16, sustain: 0 },
    { id: 'ru', type: 'noise', name: 'rustle', freq: 90, steps: 1, loopLen: 1, rate: 1, level: 0.35 },
    { id: 'ru-g', type: 'gain', name: 'rustle', gain: 0.65 },
    { id: 'th-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 160, Q: 0.7 },
    { id: 'th-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'thump', peak: 0.8, attack: 0.004, decay: 0.06, sustain: 0 },
    { id: 't-sw', type: 'math', name: 'tone→swish', mul: 400 },
    { id: 'muffle', type: 'filter', name: 'muffle', ftype: 'lowpass', freq: 1700, Q: 0.6 },
    { id: 'out', type: 'out', name: 'output', gain: 0.57 },
  ], cables: [
    { from: 'tone', to: 't-sw' }, { from: 't-sw', to: 'sw-f', port: 'freq' },
    { from: 'n', to: 'sw-f' }, { from: 'sw-f', to: 'sw-g' }, { from: 'sw-e', to: 'sw-g', port: 'gain' }, { from: 'sw-g', to: 'ru-g' }, { from: 'ru', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'muffle' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'muffle' },
    { from: 'muffle', to: 'out' },
  ] },
  'DINO — STEP SAND': { group: 'STEPS', project: 'dino', name: 'Step: sand', kind: 'perc', dur: 0.3, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crunch', ftype: 'bandpass', freq: 1600, Q: 0.6 },
    { id: 'cr-g', type: 'gain', name: 'crunch', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'crunch', peak: 0.7, attack: 0.012, decay: 0.13, sustain: 0 },
    { id: 'gr', type: 'noise', name: 'grains', freq: 180, steps: 1, loopLen: 1, rate: 1, level: 0.3 },
    { id: 'gr-g', type: 'gain', name: 'grains', gain: 0.7 },
    { id: 'th-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 180, Q: 0.7 },
    { id: 'th-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'thump', peak: 0.7, attack: 0.006, decay: 0.07, sustain: 0 },
    { id: 't-cr', type: 'math', name: 'tone→crunch', mul: 300 },
    { id: 'muffle', type: 'filter', name: 'muffle', ftype: 'lowpass', freq: 1700, Q: 0.6 },
    { id: 'out', type: 'out', name: 'output', gain: 0.66 },
  ], cables: [
    { from: 'tone', to: 't-cr' }, { from: 't-cr', to: 'cr-f', port: 'freq' },
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'gr-g' }, { from: 'gr', to: 'gr-g', port: 'gain' }, { from: 'gr-g', to: 'muffle' },
    { from: 'n', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'muffle' },
    { from: 'muffle', to: 'out' },
  ] },
  'DINO — STEP WADING': { group: 'STEPS', project: 'dino', name: 'Step: wading in shallow water', kind: 'perc', dur: 0.4, nodes: [
    { id: 'tone', type: 'value', name: 'tone', value: 0 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'sl-f', type: 'filter', name: 'slap', ftype: 'bandpass', freq: 650, Q: 0.8 },
    { id: 'sl-g', type: 'gain', name: 'slap', gain: 0 },
    { id: 'sl-e', type: 'env', name: 'slap', peak: 0.8, attack: 0.004, decay: 0.08, sustain: 0 },
    { id: 'sp-f', type: 'filter', name: 'spray', ftype: 'bandpass', freq: 2500, Q: 0.6 },
    { id: 'sp-g', type: 'gain', name: 'spray', gain: 0 },
    { id: 'sp-e', type: 'env', name: 'spray', peak: 0.4, attack: 0.015, decay: 0.22, sustain: 0, delay: 0.01 },
    { id: 'pl-f', type: 'filter', name: 'plop', ftype: 'lowpass', freq: 300, Q: 0.9 },
    { id: 'pl-g', type: 'gain', name: 'plop', gain: 0 },
    { id: 'pl-e', type: 'env', name: 'plop', peak: 0.5, attack: 0.003, decay: 0.07, sustain: 0 },
    { id: 't-sl', type: 'math', name: 'tone→slap', mul: 120 },
    { id: 't-sp', type: 'math', name: 'tone→spray', mul: 500 },
    { id: 'out', type: 'out', name: 'output', gain: 0.68 },
  ], cables: [
    { from: 'tone', to: 't-sl' }, { from: 't-sl', to: 'sl-f', port: 'freq' }, { from: 'tone', to: 't-sp' }, { from: 't-sp', to: 'sp-f', port: 'freq' },
    { from: 'n', to: 'sl-f' }, { from: 'sl-f', to: 'sl-g' }, { from: 'sl-e', to: 'sl-g', port: 'gain' }, { from: 'sl-g', to: 'out' },
    { from: 'n', to: 'sp-f' }, { from: 'sp-f', to: 'sp-g' }, { from: 'sp-e', to: 'sp-g', port: 'gain' }, { from: 'sp-g', to: 'out' },
    { from: 'n', to: 'pl-f' }, { from: 'pl-f', to: 'pl-g' }, { from: 'pl-e', to: 'pl-g', port: 'gain' }, { from: 'pl-g', to: 'out' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE LAB'S DOORS (SLICE 1). SLIDES is Pi Nebula's 'DOOR — AIR' node for node (the game's maker's "chhhuuhhh"): with the
  //  power on, once as a door starts to open and once as it starts to shut. The other two are new: the same door with the
  //  power out, a heavy panel pushed along its track by hand. No motor and no tone, noise only: a RUMBLE (rollers under a heavy
  //  panel, bumping over the track), a SCRAPE (the panel's edge dragging, its chatter uneven), a soft STOP (a thump and a dull
  //  knock). PUSHED OPEN: it sticks and gives (a dull knock at once), gets going over 0.35 s, slows from 1.3 s and is stopped at
  //  1.5 s. PULLED SHUT: quicker, stopped at 1.25 s, its stop lower and a little heavier (the panel home in its frame).
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — DOOR SLIDES': { group: 'DOORS', project: 'dino', name: 'Door slides open or shut (power on)', kind: 'perc', dur: 0.8, nodes: [
    { id: 'n', type: 'noise', name: 'air', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'ch-f', type: 'filter', name: 'ch', ftype: 'highpass', freq: 3500, Q: 0.7 },
    { id: 'ch-g', type: 'gain', name: 'ch', gain: 0 },
    { id: 'ch-e', type: 'env', name: 'ch', peak: 0.35, attack: 0.004, decay: 0.15, sustain: 0 },
    { id: 'hiss-f', type: 'filter', name: 'hiss', ftype: 'bandpass', freq: 2600, freqEnd: 500, glide: 0.7, Q: 1.1 },
    { id: 'hiss-g', type: 'gain', name: 'hiss', gain: 0 },
    { id: 'hiss-e', type: 'env', name: 'swell', peak: 1, attack: 0.07, attackCurve: 'lin', decay: 0.65, sustain: 0 },
    { id: 'puff-f', type: 'filter', name: 'breath', ftype: 'lowpass', freq: 900, Q: 0.6 },
    { id: 'puff-g', type: 'gain', name: 'breath', gain: 0 },
    { id: 'puff-e', type: 'env', name: 'breath', peak: 1, attack: 0.12, attackCurve: 'lin', decay: 0.6, sustain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.5 },
  ], cables: [
    { from: 'n', to: 'ch-f' }, { from: 'ch-f', to: 'ch-g' }, { from: 'ch-e', to: 'ch-g', port: 'gain' }, { from: 'ch-g', to: 'out' },
    { from: 'n', to: 'hiss-f' }, { from: 'hiss-f', to: 'hiss-g' }, { from: 'hiss-e', to: 'hiss-g', port: 'gain' }, { from: 'hiss-g', to: 'out' },
    { from: 'n', to: 'puff-f' }, { from: 'puff-f', to: 'puff-g' }, { from: 'puff-e', to: 'puff-g', port: 'gain' }, { from: 'puff-g', to: 'out' },
  ] },
  'DINO — DOOR PUSHED OPEN': { group: 'DOORS', project: 'dino', name: 'Door pushed open by hand (no power)', kind: 'perc', dur: 1.9, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 2.3, rate: 1, level: 1 },
    { id: 'ru-f', type: 'filter', name: 'rumble', ftype: 'bandpass', freq: 95, Q: 0.7 },
    { id: 'ru-g', type: 'gain', name: 'rumble', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'panel rolling', peak: 1.5, attack: 0.35, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 1, release: 0.3 },
    { id: 'bump', type: 'noise', name: 'track bumps', freq: 17, steps: 1, loopLen: 2.4, rate: 1, level: 0.45 },
    { id: 'bump-f', type: 'filter', name: 'bumps rounded', ftype: 'lowpass', freq: 30, Q: 0.5 },
    { id: 'bump-g', type: 'gain', name: 'bumps', gain: 0.6 },
    { id: 'sc-f', type: 'filter', name: 'scrape', ftype: 'bandpass', freq: 620, freqPeak: 1150, attack: 0.6, freqEnd: 560, dur: 1.5, Q: 0.9 },
    { id: 'sc-g', type: 'gain', name: 'scrape', gain: 0 },
    { id: 'sc-e', type: 'env', name: 'edge dragging', peak: 0.34, attack: 0.28, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 1.06, release: 0.27 },
    { id: 'chat', type: 'noise', name: 'chatter', freq: 46, steps: 1, loopLen: 2.1, rate: 1, level: 0.5 },
    { id: 'chat-g', type: 'gain', name: 'chatter', gain: 0.5 },
    { id: 'st-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 150, Q: 0.8 },
    { id: 'st-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'give', type: 'env', name: 'it gives', peak: 1.1, attack: 0.003, decay: 0.12, sustain: 0 },
    { id: 'stop', type: 'env', name: 'soft stop', peak: 3.8, attack: 0.006, decay: 0.2, sustain: 0, delay: 1.5 },
    { id: 'kn-f', type: 'filter', name: 'knock', ftype: 'bandpass', freq: 420, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'knock', gain: 0 },
    { id: 'give2', type: 'env', name: 'it gives', peak: 0.5, attack: 0.002, decay: 0.05, sustain: 0 },
    { id: 'stop2', type: 'env', name: 'soft stop', peak: 1.1, attack: 0.004, decay: 0.09, sustain: 0, delay: 1.5 },
    { id: 'dull', type: 'filter', name: 'heavy, dull', ftype: 'lowpass', freq: 2200, Q: 0.6 },
    { id: 'air', type: 'send', name: 'air', gain: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.85 },
  ], cables: [
    { from: 'n', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'bump-g' }, { from: 'bump', to: 'bump-f' }, { from: 'bump-f', to: 'bump-g', port: 'gain' }, { from: 'bump-g', to: 'dull' },
    { from: 'n', to: 'sc-f' }, { from: 'sc-f', to: 'sc-g' }, { from: 'sc-e', to: 'sc-g', port: 'gain' }, { from: 'sc-g', to: 'chat-g' }, { from: 'chat', to: 'chat-g', port: 'gain' }, { from: 'chat-g', to: 'dull' },
    { from: 'n', to: 'st-f' }, { from: 'st-f', to: 'st-g' }, { from: 'give', to: 'st-g', port: 'gain' }, { from: 'stop', to: 'st-g', port: 'gain' }, { from: 'st-g', to: 'dull' },
    { from: 'n', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'give2', to: 'kn-g', port: 'gain' }, { from: 'stop2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'dull' },
    { from: 'dull', to: 'out' }, { from: 'dull', to: 'air' },
  ] },
  'DINO — DOOR PULLED SHUT': { group: 'DOORS', project: 'dino', name: 'Door pulled shut by hand (no power)', kind: 'perc', dur: 1.7, nodes: [
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 2.3, rate: 1, level: 1 },
    { id: 'ru-f', type: 'filter', name: 'rumble', ftype: 'bandpass', freq: 95, Q: 0.7 },
    { id: 'ru-g', type: 'gain', name: 'rumble', gain: 0 },
    { id: 'ru-e', type: 'env', name: 'panel rolling', peak: 1.6, attack: 0.25, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 0.87, release: 0.27 },
    { id: 'bump', type: 'noise', name: 'track bumps', freq: 20, steps: 1, loopLen: 2.4, rate: 1, level: 0.45 },
    { id: 'bump-f', type: 'filter', name: 'bumps rounded', ftype: 'lowpass', freq: 34, Q: 0.5 },
    { id: 'bump-g', type: 'gain', name: 'bumps', gain: 0.6 },
    { id: 'sc-f', type: 'filter', name: 'scrape', ftype: 'bandpass', freq: 700, freqPeak: 1250, attack: 0.5, freqEnd: 760, dur: 1.25, Q: 0.9 },
    { id: 'sc-g', type: 'gain', name: 'scrape', gain: 0 },
    { id: 'sc-e', type: 'env', name: 'edge dragging', peak: 0.34, attack: 0.2, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 0.92, release: 0.24 },
    { id: 'chat', type: 'noise', name: 'chatter', freq: 53, steps: 1, loopLen: 2.1, rate: 1, level: 0.5 },
    { id: 'chat-g', type: 'gain', name: 'chatter', gain: 0.5 },
    { id: 'st-f', type: 'filter', name: 'thump', ftype: 'lowpass', freq: 125, Q: 0.8 },
    { id: 'st-g', type: 'gain', name: 'thump', gain: 0 },
    { id: 'give', type: 'env', name: 'it gives', peak: 0.7, attack: 0.004, decay: 0.1, sustain: 0 },
    { id: 'stop', type: 'env', name: 'soft stop', peak: 5, attack: 0.005, decay: 0.26, sustain: 0, delay: 1.25 },
    { id: 'kn-f', type: 'filter', name: 'knock', ftype: 'bandpass', freq: 340, Q: 0.9 },
    { id: 'kn-g', type: 'gain', name: 'knock', gain: 0 },
    { id: 'give2', type: 'env', name: 'it gives', peak: 0.35, attack: 0.002, decay: 0.05, sustain: 0 },
    { id: 'stop2', type: 'env', name: 'soft stop', peak: 1.4, attack: 0.003, decay: 0.11, sustain: 0, delay: 1.25 },
    { id: 'dull', type: 'filter', name: 'heavy, dull', ftype: 'lowpass', freq: 2200, Q: 0.6 },
    { id: 'air', type: 'send', name: 'air', gain: 0.08 },
    { id: 'out', type: 'out', name: 'output', gain: 0.85 },
  ], cables: [
    { from: 'n', to: 'ru-f' }, { from: 'ru-f', to: 'ru-g' }, { from: 'ru-e', to: 'ru-g', port: 'gain' }, { from: 'ru-g', to: 'bump-g' }, { from: 'bump', to: 'bump-f' }, { from: 'bump-f', to: 'bump-g', port: 'gain' }, { from: 'bump-g', to: 'dull' },
    { from: 'n', to: 'sc-f' }, { from: 'sc-f', to: 'sc-g' }, { from: 'sc-e', to: 'sc-g', port: 'gain' }, { from: 'sc-g', to: 'chat-g' }, { from: 'chat', to: 'chat-g', port: 'gain' }, { from: 'chat-g', to: 'dull' },
    { from: 'n', to: 'st-f' }, { from: 'st-f', to: 'st-g' }, { from: 'give', to: 'st-g', port: 'gain' }, { from: 'stop', to: 'st-g', port: 'gain' }, { from: 'st-g', to: 'dull' },
    { from: 'n', to: 'kn-f' }, { from: 'kn-f', to: 'kn-g' }, { from: 'give2', to: 'kn-g', port: 'gain' }, { from: 'stop2', to: 'kn-g', port: 'gain' }, { from: 'kn-g', to: 'dull' },
    { from: 'dull', to: 'out' }, { from: 'dull', to: 'air' },
  ] },

  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE EXPERIMENT (SLICE 1), heard at the control room's window. Three patches, each started on its own frame:
  //  CHARGE  the machine charging up: an electrical hum climbing an octave and thickening (a second and a third layer come in, the
  //          filter opens, its throb quickens from 5 to 26 a second), with rushing air rising over it. It climbs for 5 s, the
  //          lab's own wait at the window (labs/wormhole/plan.js `look`), then holds at the top until the game stops it (at the
  //          flash: stop(0.005), gone in a few hundredths of a second), so a flash that comes a little late leaves no hole. `dur`
  //          is only its last guard.
  //  FLASH   one hard crack of noise and a deep thump under it, everything shut off dead a third of a second in. No echo.
  //  POWER FAILS   the breaker lets go at once, everything that hummed runs down and stops (the hum falling and dulling over
  //          2.4 s, a heavier wheel slowing under it for 3.2, the air sinking away), four more relays letting go as it does;
  //          quiet by 3.5 s, inside the 5 s the walk waits in the dark.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — EXPERIMENT CHARGE': { group: 'EXPERIMENT', project: 'dino', name: 'Experiment: the machine charges up', kind: 'mech', dur: 12, nodes: [
    { id: 'rise', type: 'env', name: 'the climb (5 s)', peak: 1, attack: 5, attackCurve: 'lin', decay: 0.01, sustain: 1, release: 0.02 },
    { id: 'a-osc', type: 'osc', name: 'hum', wave: 'sawtooth', freq: 55, freqMod: 57, level: 1 },
    { id: 'a-g', type: 'gain', name: 'hum', gain: 0 },
    { id: 'a-e', type: 'env', name: 'hum, at once', peak: 0.42, floor: 0.06, attack: 5, decay: 0.01, sustain: 1, release: 0.02 },
    { id: 'b-osc', type: 'osc', name: 'second layer', wave: 'sawtooth', freq: 110.6, freqMod: 115, voices: 2, detune: 9, level: 0.6 },
    { id: 'b-g', type: 'gain', name: 'second layer', gain: 0 },
    { id: 'b-e', type: 'env', name: 'comes in from 1 s', peak: 0.42, floor: 0.01, attack: 4, decay: 0.01, sustain: 1, delay: 1, release: 0.02 },
    { id: 'c-osc', type: 'osc', name: 'buzz', wave: 'square', freq: 166, freqMod: 172, voices: 2, detune: 14, level: 0.6 },
    { id: 'c-g', type: 'gain', name: 'buzz', gain: 0 },
    { id: 'c-e', type: 'env', name: 'comes in from 2.5 s', peak: 0.3, floor: 0.01, attack: 2.5, decay: 0.01, sustain: 1, delay: 2.5, release: 0.02 },
    { id: 'th-osc', type: 'osc', name: 'throb', wave: 'sine', freq: 5, freqMod: 21, level: 0.28 },
    { id: 'throb', type: 'gain', name: 'throb', gain: 0.72 },
    { id: 'thick', type: 'shaper', name: 'thickens', grit: 0.25 },
    { id: 'op-m', type: 'math', name: 'climb→filter', mul: 2700 },
    { id: 'open', type: 'filter', name: 'opens', ftype: 'lowpass', freq: 450, Q: 0.8 },
    { id: 'n', type: 'noise', name: 'air', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'air-m', type: 'math', name: 'climb→air', mul: 2500 },
    { id: 'air-f', type: 'filter', name: 'air', ftype: 'bandpass', freq: 450, Q: 0.8 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-e', type: 'env', name: 'air, at once', peak: 0.26, floor: 0.025, attack: 5, decay: 0.01, sustain: 1, release: 0.02 },
    { id: 'hi-f', type: 'filter', name: 'fizz', ftype: 'highpass', freq: 4500, Q: 0.6 },
    { id: 'hi-g', type: 'gain', name: 'fizz', gain: 0 },
    { id: 'hi-e', type: 'env', name: 'the last 2 s', peak: 0.06, floor: 0.003, attack: 2, decay: 0.01, sustain: 1, delay: 3, release: 0.02 },
    { id: 'out', type: 'out', name: 'output', gain: 0.9 },
  ], cables: [
    { from: 'rise', to: 'a-osc', port: 'freq' }, { from: 'rise', to: 'b-osc', port: 'freq' }, { from: 'rise', to: 'c-osc', port: 'freq' }, { from: 'rise', to: 'th-osc', port: 'freq' },
    { from: 'a-osc', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'thick' },
    { from: 'b-osc', to: 'b-g' }, { from: 'b-e', to: 'b-g', port: 'gain' }, { from: 'b-g', to: 'thick' },
    { from: 'c-osc', to: 'c-g' }, { from: 'c-e', to: 'c-g', port: 'gain' }, { from: 'c-g', to: 'thick' },
    { from: 'thick', to: 'open' }, { from: 'rise', to: 'op-m' }, { from: 'op-m', to: 'open', port: 'freq' }, { from: 'open', to: 'throb' }, { from: 'th-osc', to: 'throb', port: 'gain' }, { from: 'throb', to: 'out' },
    { from: 'n', to: 'air-f' }, { from: 'rise', to: 'air-m' }, { from: 'air-m', to: 'air-f', port: 'freq' }, { from: 'air-f', to: 'air-g' }, { from: 'air-e', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'out' },
    { from: 'n', to: 'hi-f' }, { from: 'hi-f', to: 'hi-g' }, { from: 'hi-e', to: 'hi-g', port: 'gain' }, { from: 'hi-g', to: 'out' },
  ] },
  'DINO — EXPERIMENT FLASH': { group: 'EXPERIMENT', project: 'dino', name: 'Experiment: the flash (crack and thump, cut dead)', kind: 'perc', dur: 0.4, nodes: [
    { id: 'n', type: 'noise', name: 'crack', freq: 600, steps: 256, loopLen: 1, rate: 1, level: 1 },
    { id: 'cr-f', type: 'filter', name: 'crack', ftype: 'highpass', freq: 500, Q: 0.7 },
    { id: 'cr-g', type: 'gain', name: 'crack', gain: 0 },
    { id: 'cr-e', type: 'env', name: 'hard crack', peak: 1.6, floor: 0.003, attack: 0, decay: 0.24, sustain: 0 },
    { id: 'hard', type: 'shaper', name: 'hard', grit: 0.6 },
    { id: 'cr-l', type: 'gain', name: 'crack, how much', gain: 1.9 },
    { id: 'ln', type: 'noise', name: 'deep noise', freq: 110, steps: 2, loopLen: 1, rate: 1, level: 1 },
    { id: 'th-f', type: 'filter', name: 'deep thump', ftype: 'lowpass', freq: 90, Q: 1.1 },
    { id: 'th-g', type: 'gain', name: 'deep thump', gain: 0 },
    { id: 'th-e', type: 'env', name: 'deep thump', peak: 0.62, floor: 0.05, attack: 0.004, decay: 0.45, sustain: 0 },
    { id: 'cut', type: 'env', name: 'cut dead at 0.33 s', peak: 1, attack: 0, decay: 0.002, sustain: 1, hold: 0.33, release: 0.002 },
    { id: 'gate', type: 'gain', name: 'cut dead', gain: 0 },
    { id: 'out', type: 'out', name: 'output', gain: 0.68 },
  ], cables: [
    { from: 'n', to: 'cr-f' }, { from: 'cr-f', to: 'cr-g' }, { from: 'cr-e', to: 'cr-g', port: 'gain' }, { from: 'cr-g', to: 'hard' }, { from: 'hard', to: 'cr-l' }, { from: 'cr-l', to: 'gate' },
    { from: 'ln', to: 'th-f' }, { from: 'th-f', to: 'th-g' }, { from: 'th-e', to: 'th-g', port: 'gain' }, { from: 'th-g', to: 'gate' },
    { from: 'cut', to: 'gate', port: 'gain' }, { from: 'gate', to: 'out' },
  ] },
  'DINO — EXPERIMENT POWER FAILS': { group: 'EXPERIMENT', project: 'dino', name: 'Experiment: the power fails', kind: 'mech', dur: 3.5, nodes: [
    { id: 'down', type: 'env', name: 'running down (2.4 s)', peak: 1, attack: 2.4, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 0.2, release: 0.1 },
    { id: 'a-osc', type: 'osc', name: 'hum', wave: 'sawtooth', freq: 112, freqMod: -84, voices: 2, detune: 8, level: 0.5 },
    { id: 'b-osc', type: 'osc', name: 'its second layer', wave: 'sawtooth', freq: 225, freqMod: -170, level: 0.35 },
    { id: 'a-g', type: 'gain', name: 'hum', gain: 0 },
    { id: 'a-e', type: 'env', name: 'hum dies', peak: 0.95, attack: 0, decay: 2.4, sustain: 0, floor: 0.008 },
    { id: 'a-f', type: 'filter', name: 'dulls', ftype: 'lowpass', freq: 2000, freqEnd: 130, glide: 2.2, Q: 0.7 },
    { id: 'slow', type: 'env', name: 'wheel slowing (3.2 s)', peak: 1, attack: 3.2, attackCurve: 'lin', decay: 0.01, sustain: 1, hold: 0.05, release: 0.1 },
    { id: 'w-osc', type: 'osc', name: 'heavy wheel', wave: 'triangle', freq: 84, freqMod: -56, voices: 2, detune: 10, level: 0.5 },
    { id: 'w-lfo', type: 'osc', name: 'its turning', wave: 'sine', freq: 17, freqMod: -14.5, level: 0.45 },
    { id: 'w-n', type: 'noise', name: 'its bearing', freq: 90, steps: 8, loopLen: 2.3, rate: 1, level: 0.35 },
    { id: 'w-f', type: 'filter', name: 'wheel', ftype: 'lowpass', freq: 520, freqEnd: 170, glide: 3, Q: 0.7 },
    { id: 'w-t', type: 'gain', name: 'its turning', gain: 0.55 },
    { id: 'w-g', type: 'gain', name: 'wheel', gain: 0 },
    { id: 'w-e', type: 'env', name: 'wheel dies', peak: 0.5, attack: 0, decay: 3.3, sustain: 0, floor: 0.01 },
    { id: 'n', type: 'noise', name: 'noise', freq: 600, steps: 256, loopLen: 2.5, rate: 1, level: 1 },
    { id: 'air-f', type: 'filter', name: 'air sinks', ftype: 'bandpass', freq: 2600, freqEnd: 200, glide: 2.6, Q: 0.8 },
    { id: 'air-g', type: 'gain', name: 'air', gain: 0 },
    { id: 'air-e', type: 'env', name: 'air dies', peak: 0.26, attack: 0, decay: 2.9, sustain: 0, floor: 0.004 },
    { id: 'ck-f', type: 'filter', name: 'relay clack', ftype: 'bandpass', freq: 1500, Q: 0.9 },
    { id: 'ck-g', type: 'gain', name: 'relay clack', gain: 0 },
    { id: 'r1', type: 'env', name: 'the breaker', peak: 2.2, attack: 0.001, decay: 0.05, sustain: 0 },
    { id: 'r2', type: 'env', name: 'relay 2', peak: 1.7, attack: 0.001, decay: 0.03, sustain: 0, delay: 0.42 },
    { id: 'r3', type: 'env', name: 'relay 3', peak: 1.2, attack: 0.001, decay: 0.025, sustain: 0, delay: 0.55 },
    { id: 'r4', type: 'env', name: 'relay 4', peak: 1.1, attack: 0.001, decay: 0.03, sustain: 0, delay: 1.38 },
    { id: 'r5', type: 'env', name: 'the last relay', peak: 1.1, attack: 0.001, decay: 0.035, sustain: 0, delay: 2.75 },
    { id: 'tk-f', type: 'filter', name: 'relay thunk', ftype: 'lowpass', freq: 240, Q: 0.9 },
    { id: 'tk-g', type: 'gain', name: 'relay thunk', gain: 0 },
    { id: 't1', type: 'env', name: 'the breaker', peak: 1.5, attack: 0.002, decay: 0.14, sustain: 0 },
    { id: 't2', type: 'env', name: 'relay 2', peak: 1.6, attack: 0.002, decay: 0.06, sustain: 0, delay: 0.42 },
    { id: 't4', type: 'env', name: 'relay 4', peak: 1.2, attack: 0.002, decay: 0.07, sustain: 0, delay: 1.38 },
    { id: 't5', type: 'env', name: 'the last relay', peak: 1.6, attack: 0.002, decay: 0.09, sustain: 0, delay: 2.75 },
    { id: 'air', type: 'send', name: 'air', gain: 0.05 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.42 },
  ], cables: [
    { from: 'down', to: 'a-osc', port: 'freq' }, { from: 'down', to: 'b-osc', port: 'freq' }, { from: 'a-osc', to: 'a-g' }, { from: 'b-osc', to: 'a-g' }, { from: 'a-e', to: 'a-g', port: 'gain' }, { from: 'a-g', to: 'a-f' }, { from: 'a-f', to: 'sum' },
    { from: 'slow', to: 'w-osc', port: 'freq' }, { from: 'slow', to: 'w-lfo', port: 'freq' }, { from: 'w-osc', to: 'w-f' }, { from: 'w-n', to: 'w-f' }, { from: 'w-f', to: 'w-t' }, { from: 'w-lfo', to: 'w-t', port: 'gain' }, { from: 'w-t', to: 'w-g' }, { from: 'w-e', to: 'w-g', port: 'gain' }, { from: 'w-g', to: 'sum' },
    { from: 'n', to: 'air-f' }, { from: 'air-f', to: 'air-g' }, { from: 'air-e', to: 'air-g', port: 'gain' }, { from: 'air-g', to: 'sum' },
    { from: 'n', to: 'ck-f' }, { from: 'ck-f', to: 'ck-g' }, { from: 'r1', to: 'ck-g', port: 'gain' }, { from: 'r2', to: 'ck-g', port: 'gain' }, { from: 'r3', to: 'ck-g', port: 'gain' }, { from: 'r4', to: 'ck-g', port: 'gain' }, { from: 'r5', to: 'ck-g', port: 'gain' }, { from: 'ck-g', to: 'sum' },
    { from: 'n', to: 'tk-f' }, { from: 'tk-f', to: 'tk-g' }, { from: 't1', to: 'tk-g', port: 'gain' }, { from: 't2', to: 'tk-g', port: 'gain' }, { from: 't4', to: 'tk-g', port: 'gain' }, { from: 't5', to: 'tk-g', port: 'gain' }, { from: 'tk-g', to: 'sum' },
    { from: 'sum', to: 'out' }, { from: 'sum', to: 'air' },
  ] },
  // ════════════════════════════════════════════════════════════════════════════════
  //  DINO — THE ISLAND'S AIR (SLICE 1): two quiet beds that play until the game stops them (no envelope: a drone, as the
  //  engines). No birds, no music, no note: everything is filtered noise.
  //    DAY    wind in leaves (a low body, and the leaves' rustle over it, both rising and falling with slow gusts, the leaves
  //           shivering), and three far-off banks of insects, each swelling and fading on its own
  //    NIGHT  a little wind (the same, lower and duller), and night insects: a far, even trill under everything, two crickets
  //           that chirp each at its own wandering pace, a dry rasp now and then
  //  WITHOUT A HEARD LOOP: the noise comes from two long rolls (11.3 and 7.9 s) whose speed drifts a few hundredths up and down,
  //  so a roll never comes round at the same moment twice; the leaves' shiver is one roll's slow part times the other's, which
  //  repeats with neither; every swell is two or three slow waves of unlike lengths (14 to 60 s)
  //  added together, which do not line up again for hours. The chirps' pace is itself moved by slow waves: never in step.
  //  How a swell is made: slow oscs (level = how deep) into a gain's plug, over the gain's own middle. How a chirp is cut: the
  //  same slow osc opens and shuts three or four gains in a row (more of them: shorter chirps, longer gaps), soft-edged.
  // ════════════════════════════════════════════════════════════════════════════════
  'DINO — AIR DAY': { group: 'ISLAND AIR', project: 'dino', name: 'Island air, day (wind in leaves, insects)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.071, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.053, level: 0.04 },
    // the gusts
    { id: 'g1', type: 'osc', name: 'gust, slow', wave: 'sine', freq: 0.041, level: 0.32 },
    { id: 'g2', type: 'osc', name: 'gust, middling', wave: 'sine', freq: 0.067, level: -0.22 },
    { id: 'g3', type: 'osc', name: 'gust, quick', wave: 'sine', freq: 0.139, freqMod: 0.1, level: 0.16 },
    { id: 'gust', type: 'math', name: 'gusts', mul: 1 },
    // the wind's low body
    { id: 'wb-f', type: 'filter', name: 'wind body', ftype: 'lowpass', freq: 380, Q: 0.3 },
    { id: 'wb-h', type: 'filter', name: 'no rumble', ftype: 'highpass', freq: 110, Q: 0.5 },
    { id: 'wb-g', type: 'gain', name: 'wind body', gain: 1 },
    { id: 'wb-l', type: 'gain', name: 'how much', gain: 0.55 },
    // the leaves
    { id: 'lv-f', type: 'filter', name: 'leaves', ftype: 'bandpass', freq: 900, Q: 0.3 },
    { id: 'lv-g', type: 'gain', name: 'leaves', gain: 1 },
    { id: 'fl-f', type: 'filter', name: 'shiver, from roll one', ftype: 'lowpass', freq: 5, Q: 0.5 },
    { id: 'fl-m', type: 'math', name: 'shiver', mul: 45 },
    { id: 'fk-f', type: 'filter', name: 'shiver, from roll two', ftype: 'lowpass', freq: 5, Q: 0.5 },
    { id: 'fk-m', type: 'math', name: 'shiver', mul: 45 },
    { id: 'fl-x', type: 'gain', name: 'one times the other', gain: 0 },
    { id: 'lv-s', type: 'gain', name: 'shivering', gain: 0.8 },
    { id: 'lv-l', type: 'gain', name: 'how much', gain: 0.26 },
    { id: 'lb-f', type: 'filter', name: 'leaves, bright', ftype: 'bandpass', freq: 3300, Q: 0.5 },
    { id: 'lb-g', type: 'gain', name: 'bright, at a gust', gain: 0.55 },
    { id: 'lb-l', type: 'gain', name: 'how much', gain: 0.16 },
    // insects one: a far bank, a dry buzz
    { id: 'i1-f', type: 'filter', name: 'insects one', ftype: 'bandpass', freq: 4900, Q: 3.5 },
    { id: 'i1-b', type: 'osc', name: 'its buzz', wave: 'sawtooth', freq: 87, freqMod: 6, level: 0.5 },
    { id: 'i1-a', type: 'gain', name: 'buzzing', gain: 0.5 },
    { id: 'i1-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.031, level: 0.4 },
    { id: 'i1-s2', type: 'osc', name: 'swell', wave: 'sine', freq: 0.083, level: 0.22 },
    { id: 'i1-g', type: 'gain', name: 'swelling', gain: 0.66 },
    { id: 'i1-l', type: 'gain', name: 'how much', gain: 0.5 },
    // insects two: higher, a quick even pulse
    { id: 'i2-f', type: 'filter', name: 'insects two', ftype: 'bandpass', freq: 6900, Q: 4 },
    { id: 'i2-b', type: 'osc', name: 'its pulse', wave: 'triangle', freq: 14.3, freqMod: 1.6, level: 0.5 },
    { id: 'i2-a', type: 'gain', name: 'pulsing', gain: 0.5 },
    { id: 'i2-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.023, level: -0.45 },
    { id: 'i2-s2', type: 'osc', name: 'swell', wave: 'sine', freq: 0.059, level: 0.3 },
    { id: 'i2-g', type: 'gain', name: 'swelling', gain: 0.76 },
    { id: 'i2-l', type: 'gain', name: 'how much', gain: 0.42 },
    // insects three: nearer, a short dry buzz every second or two
    { id: 'i3-f', type: 'filter', name: 'insects three', ftype: 'bandpass', freq: 4100, Q: 2.4 },
    { id: 'i3-b', type: 'osc', name: 'its rasp', wave: 'sawtooth', freq: 43, level: 0.6 },
    { id: 'i3-a', type: 'gain', name: 'rasping', gain: 0.4 },
    { id: 'i3-c', type: 'osc', name: 'its pace', wave: 'sine', freq: 0.62, freqMod: 0.5, level: 0.5 },
    { id: 'i3-o1', type: 'gain', name: 'buzz, then not', gain: 0.5 },
    { id: 'i3-o2', type: 'gain', name: 'buzz, then not (x2)', gain: 0.5 },
    { id: 'i3-o3', type: 'gain', name: 'buzz, then not (x3)', gain: 0.5 },
    { id: 'i3-p', type: 'osc', name: 'a few together', wave: 'sine', freq: 0.097, level: 0.5 },
    { id: 'i3-p1', type: 'gain', name: 'a few, then a rest', gain: 0.5 },
    { id: 'i3-p2', type: 'gain', name: 'a few, then a rest (x2)', gain: 0.5 },
    { id: 'i3-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.019, level: 0.5 },
    { id: 'i3-g', type: 'gain', name: 'swelling', gain: 0.5 },
    { id: 'i3-l', type: 'gain', name: 'how much', gain: 0.62 },
    { id: 'air', type: 'send', name: 'air', gain: 0.015 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.05 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'g1', to: 'gust' }, { from: 'g2', to: 'gust' }, { from: 'g3', to: 'gust' }, { from: 'g1', to: 'g3', port: 'freq' },
    { from: 'n1', to: 'wb-f' }, { from: 'wb-f', to: 'wb-h' }, { from: 'wb-h', to: 'wb-g' }, { from: 'gust', to: 'wb-g', port: 'gain' }, { from: 'wb-g', to: 'wb-l' }, { from: 'wb-l', to: 'sum' },
    { from: 'n2', to: 'lv-f' }, { from: 'lv-f', to: 'lv-g' }, { from: 'gust', to: 'lv-g', port: 'gain' }, { from: 'n1', to: 'fl-f' }, { from: 'fl-f', to: 'fl-m' }, { from: 'fl-m', to: 'fl-x' }, { from: 'n2', to: 'fk-f' }, { from: 'fk-f', to: 'fk-m' }, { from: 'fk-m', to: 'fl-x', port: 'gain' }, { from: 'fl-x', to: 'lv-s', port: 'gain' }, { from: 'lv-g', to: 'lv-s' }, { from: 'lv-s', to: 'lv-l' }, { from: 'lv-l', to: 'sum' },
    { from: 'n2', to: 'lb-f' }, { from: 'lb-f', to: 'lb-g' }, { from: 'gust', to: 'lb-g', port: 'gain' }, { from: 'lb-g', to: 'lb-l' }, { from: 'lb-l', to: 'lv-s' },
    { from: 'n1', to: 'i1-f' }, { from: 'i1-f', to: 'i1-a' }, { from: 'i1-s2', to: 'i1-b', port: 'freq' }, { from: 'i1-b', to: 'i1-a', port: 'gain' }, { from: 'i1-a', to: 'i1-g' }, { from: 'i1-s1', to: 'i1-g', port: 'gain' }, { from: 'i1-s2', to: 'i1-g', port: 'gain' }, { from: 'i1-g', to: 'i1-l' }, { from: 'i1-l', to: 'sum' },
    { from: 'n2', to: 'i2-f' }, { from: 'i2-f', to: 'i2-a' }, { from: 'i2-s2', to: 'i2-b', port: 'freq' }, { from: 'i2-b', to: 'i2-a', port: 'gain' }, { from: 'i2-a', to: 'i2-g' }, { from: 'i2-s1', to: 'i2-g', port: 'gain' }, { from: 'i2-s2', to: 'i2-g', port: 'gain' }, { from: 'i2-g', to: 'i2-l' }, { from: 'i2-l', to: 'sum' },
    { from: 'n1', to: 'i3-f' }, { from: 'i3-f', to: 'i3-a' }, { from: 'i3-b', to: 'i3-a', port: 'gain' }, { from: 'g3', to: 'i3-c', port: 'freq' }, { from: 'i3-c', to: 'i3-o1', port: 'gain' }, { from: 'i3-c', to: 'i3-o2', port: 'gain' }, { from: 'i3-c', to: 'i3-o3', port: 'gain' }, { from: 'i3-a', to: 'i3-o1' }, { from: 'i3-o1', to: 'i3-o2' }, { from: 'i3-o2', to: 'i3-o3' }, { from: 'i3-o3', to: 'i3-p1' }, { from: 'i3-p', to: 'i3-p1', port: 'gain' }, { from: 'i3-p1', to: 'i3-p2' }, { from: 'i3-p', to: 'i3-p2', port: 'gain' }, { from: 'i3-p2', to: 'i3-g' }, { from: 'i3-s1', to: 'i3-g', port: 'gain' }, { from: 'i3-g', to: 'i3-l' }, { from: 'i3-l', to: 'sum' },
    { from: 'sum', to: 'out' }, { from: 'sum', to: 'air' },
  ] },
  'DINO — AIR NIGHT': { group: 'ISLAND AIR', project: 'dino', name: 'Island air, night (night insects, a little wind)', kind: 'engine', dur: 20, nodes: [
    { id: 'n1', type: 'noise', name: 'roll one', freq: 200, steps: 256, loopLen: 11.3, rate: 1, level: 1 },
    { id: 'n2', type: 'noise', name: 'roll two', freq: 200, steps: 256, loopLen: 7.9, rate: 1, level: 1 },
    { id: 'd1', type: 'osc', name: 'drift one', wave: 'sine', freq: 0.061, level: 0.03 },
    { id: 'd2', type: 'osc', name: 'drift two', wave: 'sine', freq: 0.047, level: 0.04 },
    // a little wind
    { id: 'g1', type: 'osc', name: 'gust, slow', wave: 'sine', freq: 0.033, level: 0.32 },
    { id: 'g2', type: 'osc', name: 'gust, middling', wave: 'sine', freq: 0.057, level: -0.24 },
    { id: 'g3', type: 'osc', name: 'gust, quick', wave: 'sine', freq: 0.113, level: 0.16 },
    { id: 'gust', type: 'math', name: 'gusts', mul: 1 },
    { id: 'wb-f', type: 'filter', name: 'wind body', ftype: 'lowpass', freq: 300, Q: 0.3 },
    { id: 'wb-h', type: 'filter', name: 'no rumble', ftype: 'highpass', freq: 110, Q: 0.5 },
    { id: 'wb-g', type: 'gain', name: 'wind body', gain: 1 },
    { id: 'wb-l', type: 'gain', name: 'how much', gain: 0.38 },
    { id: 'lv-f', type: 'filter', name: 'leaves', ftype: 'bandpass', freq: 1500, Q: 0.4 },
    { id: 'lv-g', type: 'gain', name: 'leaves', gain: 1 },
    { id: 'lv-l', type: 'gain', name: 'how much', gain: 0.08 },
    // the far trill, under everything
    { id: 't-f', type: 'filter', name: 'far trill', ftype: 'bandpass', freq: 4700, Q: 4 },
    { id: 't-b', type: 'osc', name: 'its pulse', wave: 'triangle', freq: 41, freqMod: 5, level: 0.4 },
    { id: 't-a', type: 'gain', name: 'pulsing', gain: 0.6 },
    { id: 't-s', type: 'osc', name: 'swell', wave: 'sine', freq: 0.043, level: 0.25 },
    { id: 't-g', type: 'gain', name: 'swelling', gain: 0.75 },
    { id: 't-l', type: 'gain', name: 'how much', gain: 0.34 },
    // cricket one
    { id: 'c1-f', type: 'filter', name: 'cricket one', ftype: 'bandpass', freq: 4150, Q: 6 },
    { id: 'c1-b', type: 'osc', name: 'its strokes', wave: 'triangle', freq: 29, level: 0.55 },
    { id: 'c1-a', type: 'gain', name: 'strokes', gain: 0.45 },
    { id: 'c1-w', type: 'osc', name: 'its pace wanders', wave: 'sine', freq: 0.21, freqMod: 0.3, level: 0.34 },
    { id: 'c1-c', type: 'osc', name: 'its chirps', wave: 'sine', freq: 1.9, freqMod: 1, level: 0.5 },
    { id: 'c1-o1', type: 'gain', name: 'chirp, then not', gain: 0.5 },
    { id: 'c1-o2', type: 'gain', name: 'chirp, then not (x2)', gain: 0.5 },
    { id: 'c1-o3', type: 'gain', name: 'chirp, then not (x3)', gain: 0.5 },
    { id: 'c1-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.027, level: 0.42 },
    { id: 'c1-s2', type: 'osc', name: 'swell', wave: 'sine', freq: 0.071, level: 0.2 },
    { id: 'c1-g', type: 'gain', name: 'swelling', gain: 0.62 },
    { id: 'c1-l', type: 'gain', name: 'how much', gain: 0.95 },
    // cricket two: lower, slower, further
    { id: 'c2-f', type: 'filter', name: 'cricket two', ftype: 'bandpass', freq: 3350, Q: 6 },
    { id: 'c2-b', type: 'osc', name: 'its strokes', wave: 'triangle', freq: 23, level: 0.55 },
    { id: 'c2-a', type: 'gain', name: 'strokes', gain: 0.45 },
    { id: 'c2-w', type: 'osc', name: 'its pace wanders', wave: 'sine', freq: 0.17, freqMod: 0.25, level: -0.3 },
    { id: 'c2-c', type: 'osc', name: 'its chirps', wave: 'sine', freq: 1.27, freqMod: 1, level: -0.5 },
    { id: 'c2-o1', type: 'gain', name: 'chirp, then not', gain: 0.5 },
    { id: 'c2-o2', type: 'gain', name: 'chirp, then not (x2)', gain: 0.5 },
    { id: 'c2-o3', type: 'gain', name: 'chirp, then not (x3)', gain: 0.5 },
    { id: 'c2-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.021, level: -0.4 },
    { id: 'c2-s2', type: 'osc', name: 'swell', wave: 'sine', freq: 0.063, level: 0.22 },
    { id: 'c2-g', type: 'gain', name: 'swelling', gain: 0.62 },
    { id: 'c2-l', type: 'gain', name: 'how much', gain: 0.75 },
    // the dry rasp, now and then
    { id: 'r-f', type: 'filter', name: 'dry rasp', ftype: 'bandpass', freq: 6600, Q: 1.8 },
    { id: 'r-b', type: 'osc', name: 'its teeth', wave: 'sawtooth', freq: 58, level: 0.55 },
    { id: 'r-a', type: 'gain', name: 'teeth', gain: 0.45 },
    { id: 'r-c', type: 'osc', name: 'its pace', wave: 'sine', freq: 0.83, freqMod: 0.6, level: 0.5 },
    { id: 'r-o1', type: 'gain', name: 'rasp, then not', gain: 0.5 },
    { id: 'r-o2', type: 'gain', name: 'rasp, then not (x2)', gain: 0.5 },
    { id: 'r-o3', type: 'gain', name: 'rasp, then not (x3)', gain: 0.5 },
    { id: 'r-o4', type: 'gain', name: 'rasp, then not (x4)', gain: 0.5 },
    { id: 'r-p', type: 'osc', name: 'a few together', wave: 'sine', freq: 0.077, level: 0.5 },
    { id: 'r-p1', type: 'gain', name: 'a few, then a rest', gain: 0.5 },
    { id: 'r-p2', type: 'gain', name: 'a few, then a rest (x2)', gain: 0.5 },
    { id: 'r-s1', type: 'osc', name: 'swell', wave: 'sine', freq: 0.017, level: 0.5 },
    { id: 'r-g', type: 'gain', name: 'swelling', gain: 0.5 },
    { id: 'r-l', type: 'gain', name: 'how much', gain: 0.5 },
    { id: 'air', type: 'send', name: 'air', gain: 0.025 },
    { id: 'sum', type: 'gain', name: 'all of it', gain: 1 },
    { id: 'out', type: 'out', name: 'output', gain: 0.07 },
  ], cables: [
    { from: 'd1', to: 'n1', port: 'rate' }, { from: 'd2', to: 'n2', port: 'rate' },
    { from: 'g1', to: 'gust' }, { from: 'g2', to: 'gust' }, { from: 'g3', to: 'gust' },
    { from: 'n1', to: 'wb-f' }, { from: 'wb-f', to: 'wb-h' }, { from: 'wb-h', to: 'wb-g' }, { from: 'gust', to: 'wb-g', port: 'gain' }, { from: 'wb-g', to: 'wb-l' }, { from: 'wb-l', to: 'sum' },
    { from: 'n2', to: 'lv-f' }, { from: 'lv-f', to: 'lv-g' }, { from: 'gust', to: 'lv-g', port: 'gain' }, { from: 'lv-g', to: 'lv-l' }, { from: 'lv-l', to: 'sum' },
    { from: 'n2', to: 't-f' }, { from: 't-f', to: 't-a' }, { from: 't-s', to: 't-b', port: 'freq' }, { from: 't-b', to: 't-a', port: 'gain' }, { from: 't-a', to: 't-g' }, { from: 't-s', to: 't-g', port: 'gain' }, { from: 't-g', to: 't-l' }, { from: 't-l', to: 'sum' },
    { from: 'n1', to: 'c1-f' }, { from: 'c1-f', to: 'c1-a' }, { from: 'c1-b', to: 'c1-a', port: 'gain' }, { from: 'c1-w', to: 'c1-c', port: 'freq' }, { from: 'c1-s2', to: 'c1-w', port: 'freq' }, { from: 'g2', to: 'c1-c', port: 'freq' }, { from: 'c1-c', to: 'c1-o1', port: 'gain' }, { from: 'c1-c', to: 'c1-o2', port: 'gain' }, { from: 'c1-c', to: 'c1-o3', port: 'gain' }, { from: 'c1-a', to: 'c1-o1' }, { from: 'c1-o1', to: 'c1-o2' }, { from: 'c1-o2', to: 'c1-o3' }, { from: 'c1-o3', to: 'c1-g' }, { from: 'c1-s1', to: 'c1-g', port: 'gain' }, { from: 'c1-s2', to: 'c1-g', port: 'gain' }, { from: 'c1-g', to: 'c1-l' }, { from: 'c1-l', to: 'sum' },
    { from: 'n2', to: 'c2-f' }, { from: 'c2-f', to: 'c2-a' }, { from: 'c2-b', to: 'c2-a', port: 'gain' }, { from: 'c2-w', to: 'c2-c', port: 'freq' }, { from: 'c2-s2', to: 'c2-w', port: 'freq' }, { from: 'g1', to: 'c2-c', port: 'freq' }, { from: 'c2-c', to: 'c2-o1', port: 'gain' }, { from: 'c2-c', to: 'c2-o2', port: 'gain' }, { from: 'c2-c', to: 'c2-o3', port: 'gain' }, { from: 'c2-a', to: 'c2-o1' }, { from: 'c2-o1', to: 'c2-o2' }, { from: 'c2-o2', to: 'c2-o3' }, { from: 'c2-o3', to: 'c2-g' }, { from: 'c2-s1', to: 'c2-g', port: 'gain' }, { from: 'c2-s2', to: 'c2-g', port: 'gain' }, { from: 'c2-g', to: 'c2-l' }, { from: 'c2-l', to: 'sum' },
    { from: 'n1', to: 'r-f' }, { from: 'r-f', to: 'r-a' }, { from: 'r-b', to: 'r-a', port: 'gain' }, { from: 'g3', to: 'r-c', port: 'freq' }, { from: 'r-c', to: 'r-o1', port: 'gain' }, { from: 'r-c', to: 'r-o2', port: 'gain' }, { from: 'r-c', to: 'r-o3', port: 'gain' }, { from: 'r-c', to: 'r-o4', port: 'gain' }, { from: 'r-a', to: 'r-o1' }, { from: 'r-o1', to: 'r-o2' }, { from: 'r-o2', to: 'r-o3' }, { from: 'r-o3', to: 'r-o4' }, { from: 'r-o4', to: 'r-p1' }, { from: 'r-p', to: 'r-p1', port: 'gain' }, { from: 'r-p1', to: 'r-p2' }, { from: 'r-p', to: 'r-p2', port: 'gain' }, { from: 'r-p2', to: 'r-g' }, { from: 'r-s1', to: 'r-g', port: 'gain' }, { from: 'r-g', to: 'r-l' }, { from: 'r-l', to: 'sum' },
    { from: 'sum', to: 'out' }, { from: 'sum', to: 'air' },
  ] },
};
